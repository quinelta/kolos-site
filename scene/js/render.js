// Реалистичный рендер: HDR-кадр со сглаживанием, мягкое затенение в углах,
// дымка, свечение бликов и плёночная цветопередача. Разрешение само подстраивается под компьютер.
import * as THREE from '../vendor/three.module.js';

// Две тени от одного солнца: неподвижная сцена считается один раз, люди и машины — каждый кадр.
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(
  /(getDirectionalLightInfo\( directionalLight, directLight \);[\s\S]*?#endif)(\s*)(RE_Direct\([^;]*;)/, `$1
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1 && UNROLLED_LOOP_INDEX == 0
    directLight.color *= receiveShadow ? getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowIntensity, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ) : 1.0;
    #endif
    #if UNROLLED_LOOP_INDEX == 0
    $3
    #endif`);

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const AO = `
varying vec2 vUv; uniform sampler2D tDepth; uniform vec2 px; uniform mat4 P, invP;
vec3 pos(vec2 uv){ vec4 v = invP * vec4(vec3(uv, texture2D(tDepth, uv).x) * 2. - 1., 1.); return v.xyz / v.w; }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main(){
  float z = texture2D(tDepth, vUv).x; if (z > .99999) { gl_FragColor = vec4(1., 0., 0., 1.); return; }
  vec3 p = pos(vUv), r = pos(vUv + vec2(px.x, 0.)), l = pos(vUv - vec2(px.x, 0.)), u = pos(vUv + vec2(0., px.y)), d = pos(vUv - vec2(0., px.y));
  vec3 dx = abs(r.z - p.z) < abs(l.z - p.z) ? r - p : p - l, dy = abs(u.z - p.z) < abs(d.z - p.z) ? u - p : p - d;
  vec3 n = normalize(cross(dx, dy)); float D = -p.z, occ = 0., a0 = ign(gl_FragCoord.xy) * 6.283;
  for (int s = 0; s < 2; s++) { float R = s == 0 ? clamp(D * .012, .22, 1.2) : clamp(D * .05, 1.1, 5.);
    for (int i = 0; i < 8; i++) { float f = (float(i) + .5) / 8., a = a0 + float(i) * 2.4 + float(s) * 1.1;
      vec2 o = vec2(cos(a) * P[0][0], sin(a) * P[1][1]) * .5 * R * f / D; vec3 v = pos(vUv + o) - p; float q = dot(v, v);
      occ += max(0., dot(v, n) / sqrt(q + 1e-5) - .12) * (1. - smoothstep(R * R * .4, R * R * 2.2, q)) * (s == 0 ? 1. : .8); } }
  gl_FragColor = vec4(1. - clamp(occ / 16. * 1.9, 0., .82), D, 0., 1.); }`;
const BLUR = `
varying vec2 vUv; uniform sampler2D src; uniform vec2 dir;
void main(){ vec2 c = texture2D(src, vUv).xy; float s = c.x, w = 1.;
  for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 t = texture2D(src, vUv + dir * float(i)).xy; float k = exp(-float(i * i) * .12) * step(abs(t.y - c.y), .03 * c.y + .05); s += t.x * k; w += k; }
  gl_FragColor = vec4(s / w, c.y, 0., 1.); }`;
const BRIGHT = `varying vec2 vUv; uniform sampler2D src; void main(){ vec3 c = min(texture2D(src, vUv).rgb, vec3(12.)); if (!(c.r + c.g + c.b < 1e5)) c = vec3(0.); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(3., 8., l), 1.); }`;
const GAUSS = `varying vec2 vUv; uniform sampler2D src; uniform vec2 dir; void main(){ vec3 s = vec3(0.); float w = 0.; for (int i = -5; i <= 5; i++) { float k = exp(-float(i * i) * .09); s += texture2D(src, vUv + dir * float(i)).rgb * k; w += k; } gl_FragColor = vec4(s / w, 1.); }`;
const FINAL = `
varying vec2 vUv; uniform sampler2D tColor, tDepth, tAO, tBloom; uniform vec2 px, out1; uniform mat4 invV, invP; uniform vec3 eye, haze, sunDir; uniform float exposure, t, focus, blur;
vec3 agx(vec3 c){                                                  // AgX: блики не выгорают в чистый цвет
  c = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104) * c;
  c = clamp((log2(max(c, 1e-6)) + 12.47393) / 16.5, 0., 1.); vec3 a = c * c, b = a * a;
  c = 15.5*b*a - 40.14*b*c + 31.96*b - 6.868*a*c + .4298*a + .1191*c - .00232;
  c = pow(max(c, 0.), vec3(1.34)); float l = dot(c, vec3(.2126, .7152, .0722)); c = l + (c - l) * 1.3;     // чуть больше контраста и цвета
  c = mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116) * c;
  return clamp(c, 0., 1.); }
void main(){
  vec3 c = texture2D(tColor, vUv).rgb; if (!(c.r + c.g + c.b < 1e5)) c = vec3(0.); float z = texture2D(tDepth, vUv).x;
  if (z < .99999) {
    { float dz = -(invP * vec4(vec3(vUv, z) * 2. - 1., 1.)).z / (invP * vec4(vec3(vUv, z) * 2. - 1., 1.)).w, R = blur * smoothstep(1., 4., dz / focus);          // даль слегка не в фокусе, как на снимке
      if (R > .3) { vec3 s = c; float n = 1.; for (int i = 0; i < 12; i++) { float a = float(i) * 2.4, q = sqrt((float(i) + .5) / 12.) * R; vec2 o = vUv + vec2(cos(a), sin(a)) * q * px; if (textureLod(tDepth, o, 0.).x > z - (1. - z) * .5) { s += min(textureLod(tColor, o, 0.).rgb, vec3(8.)); n++; } } c = s / n; } }
    vec4 v = invP * vec4(vec3(vUv, z) * 2. - 1., 1.); v.xyz /= v.w; float d = length(v.xyz); vec3 w = mat3(invV) * v.xyz, r = normalize(w);
    float ao = texture2D(tAO, vUv).x; c *= mix(vec3(ao), vec3(1.), .12 + .5 * smoothstep(1.2, 4., max(c.r, max(c.g, c.b))));
    float h = eye.y + w.y, f = 1. - exp(-max(0., d - max(90., focus * 1.05)) * .00125 * exp(-max(h, 0.) * .005)); vec3 fc = haze * (1. + .55 * pow(max(dot(r, sunDir), 0.), 6.));
    c = mix(c, fc, f);
  }
  c += texture2D(tBloom, vUv).rgb * .22; vec2 q = vUv - .5; c *= 1. - dot(q, q) * .28;
  c = agx(c * exposure);
  float n = fract(sin(dot(gl_FragCoord.xy + fract(t) * 91., vec2(12.9898, 78.233))) * 43758.5453); gl_FragColor = vec4(c + (n - .5) * .012, 1.);
}`;
// Повышение резкости при увеличении до экрана
const UP = `varying vec2 vUv; uniform sampler2D src; uniform vec2 px; void main(){ vec3 c = texture2D(src, vUv).rgb, a = texture2D(src, vUv + vec2(px.x, 0.)).rgb + texture2D(src, vUv - vec2(px.x, 0.)).rgb + texture2D(src, vUv + vec2(0., px.y)).rgb + texture2D(src, vUv - vec2(0., px.y)).rgb;
  vec3 lo = min(c, a * .25), hi = max(c, a * .25); gl_FragColor = vec4(clamp(c + (c - a * .25) * .42, lo - .05, hi + .05), 1.); }`;

// Готовый снимок неподвижной сцены: цвет и глубина. Тень от людей и машин накладывается сверху
const KEEP = `varying vec2 vUv; uniform sampler2D lit, dim, dep; uniform highp sampler2DShadow sh; uniform mat4 shM, invVP; uniform vec2 shPx;
void main(){ float z = texture2D(dep, vUv).x; gl_FragDepth = z; vec3 a = texture2D(lit, vUv).rgb; float s = 1.;
  if (z < .99999) { vec4 w = invVP * vec4(vec3(vUv, z) * 2. - 1., 1.); w = shM * vec4(w.xyz / w.w, 1.); vec3 p = w.xyz / w.w; if (all(greaterThan(p.xy, vec2(0.))) && all(lessThan(p.xy, vec2(1.)))) { s = 0.; for (int i = 0; i < 4; i++) s += texture(sh, vec3(p.xy + (vec2(float(i & 1), float(i >> 1)) - .5) * 1.4 * shPx, p.z - .0002)); s *= .25; } }
  gl_FragColor = vec4(mix(texture2D(dim, vUv).rgb, a, s), 1.); }`;

export class Pipeline {
  constructor(canvas, { haze, sunDir, exposure = 1 }) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping;
    const rt = o => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.color = rt({ samples: 4, depthBuffer: true, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.ao = [rt({ minFilter: THREE.LinearFilter }), rt({})]; this.bloom = [rt({}), rt({})]; this.ldr = rt({ type: THREE.UnsignedByteType });
    const m = (fragmentShader, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, uniforms: Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])) }), V2 = () => new THREE.Vector2(), M4 = () => new THREE.Matrix4();
    this.m = { ao: m(AO, { tDepth: this.color.depthTexture, px: V2(), P: M4(), invP: M4() }), blur: m(BLUR, { src: null, dir: V2() }), bright: m(BRIGHT, { src: this.color.texture }), gauss: m(GAUSS, { src: null, dir: V2() }),
      final: m(FINAL, { tColor: this.color.texture, tDepth: this.color.depthTexture, tAO: this.ao[0].texture, tBloom: this.bloom[0].texture, px: V2(), out1: V2(), invV: M4(), invP: M4(), eye: new THREE.Vector3(), haze: new THREE.Color(haze), sunDir, exposure, t: 0, focus: 100, blur: 3 }), up: m(UP, { src: this.ldr.texture, px: V2() }) };
    const ms = () => rt({ samples: 4, depthBuffer: true, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }); this.lit = ms(); this.dim = rt({ samples: 4, depthBuffer: true });
    this.back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: KEEP, depthFunc: THREE.AlwaysDepth, uniforms: { lit: { value: this.lit.texture }, dim: { value: this.dim.texture }, dep: { value: this.lit.depthTexture }, sh: { value: null }, shM: { value: M4() }, invVP: { value: M4() }, shPx: { value: V2() } } })); this.back.frustumCulled = false; this.back.renderOrder = -1000; this.back.visible = false; this.key = [];
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m.final); this.quad.frustumCulled = false; this.qs = new THREE.Scene().add(this.quad); this.qc = new THREE.Camera();
  }
  resize(w, h, ow, oh) {
    this.renderer.setSize(ow, oh, false); this.color.setSize(w, h); this.ldr.setSize(w, h); this.lit.setSize(w, h); this.dim.setSize(w, h); this.key = []; this.w = w; this.h = h;
    const a = this.aw = Math.ceil(w / 2), b = this.ah = Math.ceil(h / 2); for (const t of this.ao) t.setSize(a, b); this.bw = Math.ceil(w / 5); this.bh = Math.ceil(h / 5); for (const t of this.bloom) t.setSize(this.bw, this.bh);
    this.m.ao.uniforms.px.value.set(1 / w, 1 / h); this.m.up.uniforms.px.value.set(1 / w, 1 / h);
  }
  pass(mat, target, set) { if (set) for (const k in set) { const u = mat.uniforms[k]; Array.isArray(set[k]) ? u.value.set(...set[k]) : u.value = set[k]; } this.quad.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this.qs, this.qc); }
  // Камера стоит — неподвижная часть берётся из снимка, каждый кадр рисуются только люди, машины и пар
  compose(scene, cam, { still, moving, sun, sun2 }) {
    const r = this.renderer, key = [...cam.matrixWorld.elements, ...cam.projectionMatrix.elements], u = this.back.material.uniforms, hide = list => { const on = list.filter(o => o.visible); for (const o of on) o.visible = false; return () => { for (const o of on) o.visible = true; }; };
    if (key.some((v, i) => v !== this.key[i])) { const back = hide(moving), I = sun.intensity; r.setRenderTarget(this.lit); r.render(scene, cam); sun.intensity = 0; r.setRenderTarget(this.dim); r.render(scene, cam); sun.intensity = I; back(); this.key = key; u.invVP.value.copy(cam.matrixWorld).multiply(cam.projectionMatrixInverse); }
    if (!this.back.parent) scene.add(this.back); const back = hide(still); u.sh.value = sun2.shadow.map.depthTexture ?? sun2.shadow.map.texture; u.shM.value = sun2.shadow.matrix; u.shPx.value.set(1 / sun2.shadow.mapSize.x, 1 / sun2.shadow.mapSize.y);
    this.back.visible = true; r.setRenderTarget(this.color); r.render(scene, cam); this.back.visible = false; back();
  }
  render(scene, cam, t = 0, split = null) {
    const r = this.renderer, m = this.m; if (split) this.compose(scene, cam, split); else { r.setRenderTarget(this.color); r.render(scene, cam); } this.triangles = r.info.render.triangles; this.calls = r.info.render.calls;
    m.ao.uniforms.P.value.copy(cam.projectionMatrix); m.ao.uniforms.invP.value.copy(cam.projectionMatrixInverse);
    this.pass(m.ao, this.ao[0]); this.pass(m.blur, this.ao[1], { src: this.ao[0].texture, dir: [1 / this.aw, 0] }); this.pass(m.blur, this.ao[0], { src: this.ao[1].texture, dir: [0, 1 / this.ah] });
    this.pass(m.bright, this.bloom[0]); this.pass(m.gauss, this.bloom[1], { src: this.bloom[0].texture, dir: [1.4 / this.bw, 0] }); this.pass(m.gauss, this.bloom[0], { src: this.bloom[1].texture, dir: [0, 1.4 / this.bh] });
    const f = m.final.uniforms; f.invP.value.copy(cam.projectionMatrixInverse); f.invV.value.copy(cam.matrixWorld); f.eye.value.copy(cam.position); f.t.value = t; f.focus.value = this.focus ?? 100; f.blur.value = this.h / 300; f.px.value.set(1 / this.w, 1 / this.h);
    this.pass(m.final, this.ldr); this.pass(m.up, null);
  }
}
