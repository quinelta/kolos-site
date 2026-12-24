// Пиксельный рендер: сцена рисуется в пониженном разрешении, получает мягкое затенение
// в углах, тонкий контур и дизеринг, затем увеличивается до экрана с ровным пикселем любого размера.
import * as THREE from '../vendor/three.module.js';

const quadVS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

const finalFS = `
varying vec2 vUv;
uniform sampler2D tColor, tNormal, tDepth;
uniform vec2 px; uniform float near, far, levels, outlineAmount; uniform vec3 outline; uniform mat4 invP, P;
float depth(vec2 uv){ return texture2D(tDepth, uv).x; }
float dist(vec2 uv){ float z = depth(uv) * 2. - 1.; return 2.*near*far / (far + near - z*(far - near)); }
vec3 nrm(vec2 uv){ return texture2D(tNormal, uv).xyz * 2. - 1.; }
vec3 pos(vec2 uv){ vec4 v = invP * vec4(vec3(uv, depth(uv)) * 2. - 1., 1.); return v.xyz / v.w; }
float bayer(vec2 p){
  ivec2 i = ivec2(mod(p, 4.)); int n = i.x + i.y * 4;
  float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
  return (m[n] + .5) / 16. - .5;
}
vec3 toSRGB(vec3 c){ c = clamp(c, 0., 1.); return mix(c*12.92, 1.055*pow(c, vec3(1./2.4)) - .055, step(.0031308, c)); }
void main(){
  vec4 src = texture2D(tColor, vUv); vec3 c = src.rgb; float clear = src.a;             // alpha: сколько видно сквозь пар
  float d = dist(vUv), b = bayer(gl_FragCoord.xy); vec3 n = nrm(vUv); bool sky = depth(vUv) > .99999;
  float edge = 0., crease = 0., rim = 0.;
  for (int i = 0; i < 4; i++) {
    vec2 o = i == 0 ? vec2(1,0) : i == 1 ? vec2(-1,0) : i == 2 ? vec2(0,1) : vec2(0,-1);
    float dn = dist(vUv + o*px), dd = dn - d, far2 = abs(dist(vUv - o*px) - d);
    edge = max(edge, step(.0045*d + .12, -dd - far2 * 1.5));   // контур на дальней стороне границы: тонкие детали целы
    if (abs(dd) < .02*d && i % 2 == 0) {
      float k = 1. - dot(n, nrm(vUv + o*px));
      crease = max(crease, smoothstep(.25, .6, k));
      if (i == 2) rim = smoothstep(.25, .6, k);
    }
  }
  if (!sky) {                                                   // затенение в углах и у земли
    vec3 q = pos(vUv); float R = clamp(d * .013, .4, 5.), ao = 0., a0 = (b + .5) * 6.283;
    for (int i = 0; i < 12; i++) {
      float f = (float(i) + .5) / 12., a = a0 + float(i) * 2.4; vec2 u = vUv + vec2(cos(a) * P[0][0], sin(a) * P[1][1]) * .5 * R * sqrt(f) / d;
      vec3 v = pos(u) - q; float l = dot(v, v); ao += max(0., dot(v, n) - .02 * R - .0008 * d) / (l / R + .15 * R) * step(l, R * R * 4.);
    }
    ao = clamp(ao / 12. * 1.5, 0., .55) * clear;
    c *= mix(vec3(1.), vec3(.50, .56, .70), ao * 1.5);
  }
  float near01 = 1. - smoothstep(140., 460., d);                // вдали контур растворяется в дымке
  crease *= clear; rim *= clear; edge *= clear;
  c *= 1. - .14 * crease * (1. - rim) * near01;
  c *= 1. + .12 * rim * near01;
  c = mix(c, c * .42 + outline * .3, edge * outlineAmount * (sky ? .12 : near01));
  c = c / (1. + max(vec3(0.), c - .85) * .6);                   // мягкий потолок яркости
  vec3 s = floor(toSRGB(c) * levels + .5 + b * .8) / levels;
  gl_FragColor = vec4(s, 1.);
}`;

// Увеличение: пиксель остаётся ровным, даже если он не кратен точкам экрана
const upFS = `
varying vec2 vUv; uniform sampler2D src; uniform vec2 size, scale;
void main(){ vec2 p = vUv * size, f = fract(p) - .5, r = .5 - .5 / scale;
  gl_FragColor = texture2D(src, (floor(p) + (f - clamp(f, -r, r)) * scale + .5) / size); }`;

export class PixelPipeline {
  constructor(canvas, { outline, levels = 44 }) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // sRGB переводим сами, до дизеринга
    const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.HalfFloatType, ...o });
    this.color = rt();
    this.normal = rt({ depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.low = rt({ type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    this.normalMat = new THREE.MeshNormalMaterial({ flatShading: true, side: THREE.DoubleSide });
    const mat = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: quadVS, fragmentShader, depthTest: false, depthWrite: false, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])) });
    this.final = mat(finalFS, { tColor: this.color.texture, tNormal: this.normal.texture, tDepth: this.normal.depthTexture, px: new THREE.Vector2(), near: 1, far: 10,
      levels, outline: new THREE.Color(outline), outlineAmount: .62, invP: new THREE.Matrix4(), P: new THREE.Matrix4() });
    this.up = mat(upFS, { src: this.low.texture, size: new THREE.Vector2(), scale: new THREE.Vector2() });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.final); this.quad.frustumCulled = false;
    this.quadScene = new THREE.Scene().add(this.quad); this.quadCam = new THREE.Camera();
  }
  resize(w, h, outW, outH) {                                    // w×h — пиксели картинки, outW×outH — точки экрана
    this.renderer.setSize(outW, outH, false); this.final.uniforms.px.value.set(1 / w, 1 / h);
    for (const t of [this.color, this.normal, this.low]) t.setSize(w, h);
    this.up.uniforms.size.value.set(w, h); this.up.uniforms.scale.value.set(Math.max(1, outW / w), Math.max(1, outH / h));
  }
  pass(material, target) { this.quad.material = material; this.renderer.setRenderTarget(target); this.renderer.render(this.quadScene, this.quadCam); }
  render(scene, camera) {
    const r = this.renderer, u = this.final.uniforms;
    r.setRenderTarget(this.color); r.render(scene, camera);
    this.triangles = r.info.render.triangles;
    camera.layers.disable(1);                                   // небо, облака, пар и провода (слой 1) контуров не дают
    const bg = scene.background; scene.background = null; scene.overrideMaterial = this.normalMat;
    r.setRenderTarget(this.normal); r.render(scene, camera);
    scene.overrideMaterial = null; scene.background = bg; camera.layers.enable(1);
    u.near.value = camera.near; u.far.value = camera.far; u.P.value.copy(camera.projectionMatrix); u.invP.value.copy(camera.projectionMatrixInverse);
    this.pass(this.final, this.low); this.pass(this.up, null);
  }
}
