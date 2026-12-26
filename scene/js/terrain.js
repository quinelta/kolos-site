// Местность: рельеф, река, дороги, наделы и кварталы. Высота и русло считаются одинаково
// здесь и в шейдере, поэтому дома, деревья и мост стоят на своих местах.
import * as THREE from '../vendor/three.module.js';
import { texture } from './materials.js';

export const SIDE = -41, PLATEAU = 7, CITY = { x: SIDE, z: -214, w: 116, d: 88 };         // улица через мост и сетка кварталов
const S = (v, a, b) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const wave = (x, z) => .5 + .25 * Math.sin(x * .011 + z * .006 + 1.3) + .25 * Math.sin(x * -.005 + z * .014 + 4.1);
export const riverZ = x => -140 + 26 * Math.sin(x / 110 + .6) + 10 * Math.sin(x / 47);
export const roadZ = x => 25 + 34 * S(Math.abs(x), 130, 420);
export function height(x, z) {
  const dr = z - riverZ(x); let h = PLATEAU * S(-dr, 16, 40);
  h += S(-z, 540, 820) * (12 + 34 * wave(x, z)) + S(-z, 840, 1250) * 34 * wave(x * 1.4 + 300, z);
  h += S(Math.abs(x), 170, 420) * S(dr, 40, 90) * 9 * wave(x + 90, z);
  h += S(z, 260, 760) * (5 + 26 * wave(x * 1.3 - 200, z)) + S(z, 700, 1100) * 26;                       // и перед цехом местность уходит к холмам
  return h - 3.4 * (1 - S(Math.abs(dr), 9, 19));
}

const GLSL = `
uniform sampler2D tG, tW, tS, tA; float gDry, gSoil, gRoad;
uniform vec3 cGrass, cGrassD, cWheat, cStubble, cGreen, cSoil, cSand, cRoad, cPave, cMark;
float h1(float n){ return fract(sin(n * 127.1 + 3.7) * 4375.85453); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 4375.85453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
float bx(vec2 p, vec2 c, vec2 h){ vec2 q = abs(p - c) - h; return max(q.x, q.y); }
float ar(vec2 p, vec2 c, float r){ vec2 q = p - c; return min(q.x, q.y) < 0. ? 1e3 : abs(length(q) - r) - 2.1; }
float rz(float x){ return -140. + 26.*sin(x/110. + .6) + 10.*sin(x/47.); }
vec3 ground(vec2 p, float fw){
  #define IN(d) clamp(.5 - (d) / fw, 0., 1.)
  #define ROWS(t, per) (sin((t) * 6.2832 / (per)) * (1. - smoothstep(.2, .55, fw / (per))))
  float n = vn(p*.021)*.6 + vn(p*.07)*.4, n2 = vn(p*.6), dr = p.y - rz(p.x);
  vec3 g = mix(cGrass, cGrassD, smoothstep(.3, .75, n)*.75 + (n2-.5)*.22), c = g;
  // Наделы: колонки по 95 м, у каждой свой шаг, культура и направление рядов
  float cx = floor((p.x + 47.)/95.), sx = p.x + 47. - cx*95., rh = mix(44., 74., h1(cx)), zz = p.y + h1(cx + 7.)*60., cz = floor(zz/rh), sz = zz - cz*rh;
  float id = h2(vec2(cx, cz) + 3.), dirn = h2(vec2(cz, cx) + 9.), t = dirn < .5 ? p.x : p.y, ed = min(min(sx, 95.-sx), min(sz, rh-sz));
  gDry = 0.; gSoil = 0.; gRoad = 0.;
  vec3 crop = id < .3 ? cWheat : id < .52 ? cStubble : id < .74 ? cGreen : id < .87 ? cSoil : g;
  crop *= 1. + .055*ROWS(t, id < .3 ? 1.4 : 3.2) - .10*IN(abs(mod(t, 18.) - 9.) - .5)*step(id, .74) + (n - .5)*.16 + (n2 - .5)*.05;
  float fields = max(IN(34. - dr)*(1. - IN(bx(p, vec2(26., -3.), vec2(76., 34.)))), IN(p.y + 545.));
  float fi = fields*IN(3.4 - ed); c = mix(c, crop, fi); gDry = fi*step(id, .52); gSoil = fi*step(.74, id)*step(id, .87);
  float tr = fields*IN(abs(sx - 1.4) - .9)*.75; c = mix(c, cSand*.96, tr); gSoil = max(gSoil, tr);                                                            // полевая дорога
  float st0 = IN(bx(p, vec2(-72., -22.), vec2(26., 24.))); c = mix(c, cStubble*(1. + .10*ROWS(p.y, 1.7) + (n2 - .5)*.16 + (n - .5)*.2), st0); gDry = mix(gDry, 1., st0); gSoil = mix(gSoil, .25*vn(p*.3), st0);          // поле, где работает пресс
  // Кварталы за рекой
  vec2 q = vec2(p.x - ${CITY.x.toFixed(1)}, ${CITY.z.toFixed(1)} - p.y), cell = vec2(${CITY.w.toFixed(1)}, ${CITY.d.toFixed(1)}), m = mod(q, cell); m = min(m, cell - m);
  float town = IN(bx(p, vec2(-41., -345.), vec2(406., 176.)))*IN(dr + 38.), st = min(m.x, m.y);
  vec3 yard = mix(g, cPave, smoothstep(.42, .58, vn(p*.05 + 40.))*.75);
  yard = mix(yard, cPave, IN(st - 8.)); yard = mix(yard, cRoad, IN(st - 5.2)); yard = mix(yard, cMark, IN(st - .22)*step(.5, fract((m.x < m.y ? p.y : p.x)/9.))*.7);
  c = mix(c, yard, town); gDry *= 1. - town; gSoil *= 1. - town; gRoad = town*IN(st - 8.);
  // Берега
  c = mix(c, mix(cGrassD, cSand, .3), (1. - smoothstep(15., 30., abs(dr) + n*8.))*.7);
  float bk = IN(abs(dr) - 15.2 - n*5.); c = mix(c, cSand, bk); gSoil = max(gSoil, bk);
  c = mix(c, cPave, IN(abs(dr + 31. + sin(p.x*.05)*2.5) - 1.3));                                                         // набережная
  // Дороги: обочина, асфальт, разметка
  float rm = 25. + 34.*smoothstep(130., 420., abs(p.x)), a = abs(p.y - rm), s = max(abs(p.x + 41.), max(p.y - 25., 14. - abs(dr))), e = bx(p, vec2(-27., 18.), vec2(3.4, 7.));
  float f1 = bx(p, vec2(104., 14.), vec2(4., 14.)), f2 = bx(p, vec2(84., -46.), vec2(40., 22.)), ro = min(min(a - 3.6, s - 3.1), min(min(e, f1), f2));
  ro = min(ro, min(min(bx(p, vec2(-33., -26.6), vec2(8.6, 11.2)), bx(p, vec2(30., 20.), vec2(2.3, 5.5))), min(ar(p, vec2(-47.4, 18.7), 8.), min(ar(p, vec2(-35.4, 15.3), 8.), ar(p, vec2(-50.1, 15.8), 7.5)))));   // двор за складом, съезды
  c = mix(c, cPave, IN(bx(p, vec2(.25, 0.), vec2(34.4, 17.4))));
  float ob = IN(ro - 1.1)*.8; c = mix(c, cSand, ob); gSoil = max(gSoil, ob);
  float rd = IN(ro); c = mix(c, cRoad*(1. + (n2 - .5)*.1 + (n - .5)*.25), rd); gRoad = max(gRoad, rd); gSoil *= 1. - rd; gDry *= 1. - rd;
  c = mix(c, cMark, IN(abs(a - 3.1) - .09)*.8*IN(5. - abs(p.x + 27.)) + IN(a - .12)*step(.45, fract(p.x/7.)) + IN(abs(p.x + 41.) - .11)*step(.45, fract(p.y/7.))*IN(p.y - 20.)*IN(14. - abs(dr))*(1. - town));
  return c;
}
vec2 gx, gy;   // шаг точки на земле: с ним текстуру можно читать внутри условия и не тратить время на лишние
vec3 det(sampler2D t, vec2 p, float s, float k){ vec3 m = max(textureLod(t, vec2(.5), 10.).rgb, vec3(.02)), a = textureGrad(t, p/s, gx/s, gy/s).rgb/m, b = textureGrad(t, vec2(p.y, -p.x)/(s*5.3) + .37, vec2(gx.y, -gx.x)/(s*5.3), vec2(gy.y, -gy.x)/(s*5.3)).rgb/m; a *= mix(vec3(1.), b, .6); a = mix(vec3(dot(a, vec3(.33))), a, .35); return mix(vec3(1.), a, k); }
vec3 detail(vec2 p){ gx = dFdx(p); gy = dFdy(p); if (dot(gx, gx) + dot(gy, gy) > 36.) return vec3(1.); float so = clamp(gSoil, 0., 1.); vec3 d = vec3(1.);
  if (gRoad < .99) { if (gDry < .99 && so < .99) d = det(tG, p, 3.2, .9); if (gDry > .01 && so < .99) d = mix(d, det(tW, p, 2.6, .85), gDry); if (so > .01) d = mix(d, det(tS, p, 3., .85), so); }
  if (gRoad > .01) d = mix(d, det(tA, p, 4., .8), gRoad); return d; }`;

export function createTerrain(live) {
  // Сетка гуще у реки и ближе к цеху
  const xs = [], zs = [];
  for (let x = -1100; x <= 1100;) { xs.push(x); x += Math.abs(x) < 260 ? 7 : 26; }
  for (let z = 1150; z >= -1420;) { zs.push(z); z -= z > 200 ? 30 : z < -85 && z > -240 ? 3 : z < -500 ? 22 : 12; }
  const pos = new Float32Array(xs.length * zs.length * 3), idx = [], nx = xs.length; let o = 0;
  for (const z of zs) for (const x of xs) { pos[o++] = x; pos[o++] = height(x, z) - .02; pos[o++] = z; }
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; idx.push(a, a + 1, a + nx, a + 1, a + nx + 1, a + nx); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ roughness: .96, side: THREE.DoubleSide }), col = { cGrass: '#93975c', cGrassD: '#75824a', cWheat: '#d2b16a', cStubble: '#c9ad72', cGreen: '#8a9f55', cSoil: '#86694f', cSand: '#b5a284', cRoad: '#6d6e70', cPave: '#aeaaa1', cMark: '#ebe9e2' };
  const tex = Object.fromEntries(Object.entries({ tG: 'leafy_grass_col.webp', tW: 'withered_grass_col.webp', tS: 'farm_soil_col.webp', tA: 'asphalt_02_col.webp', nW: 'withered_grass_nor.webp', nA: 'asphalt_02_nor.webp' }).map(([k, f]) => [k, { value: texture(f, k[0] === 't') }]));
  mat.onBeforeCompile = s => {
    for (const [u, c] of Object.entries(col)) s.uniforms[u] = { value: new THREE.Color(c) };
    for (const [u, f] of Object.entries(tex)) s.uniforms[u] = f;
    s.vertexShader = 'varying vec2 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = position.xz;');
    s.fragmentShader = 'varying vec2 vW; uniform sampler2D nW, nA;\n' + GLSL + '\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = ground(vW, max(.02, length(fwidth(vW)) * .7)); vec3 dd = detail(vW); diffuseColor.rgb *= dd;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(.97, .8, gRoad);')
      .replace('#include <normal_fragment_maps>', `float nk = (1. - smoothstep(.01, .09, length(fwidth(vW)))) * mix(.9, .7, gRoad); vec2 nn = vec2(0.); if (nk > .01) nn = (gRoad > .5 ? textureGrad(nA, vW / 4., gx / 4., gy / 4.) : textureGrad(nW, vW / 2.6, gx / 2.6, gy / 2.6)).xy * 2. - 1.;
        normal = normalize(normal + (viewMatrix * vec4(nn.x * nk, 0., -nn.y * nk, 0.)).xyz);`);
  };
  const land = new THREE.Mesh(g, mat); land.renderOrder = 3; live.push({ mesh: land, update() {}, still: true });   // земля рисуется после зданий: закрытое ими не считается

  // Вода: мелкая рябь, в ней отражается небо
  const time = { value: 0 }, wm = new THREE.MeshStandardMaterial({ color: '#3f5552', roughness: .06, metalness: 0, envMapIntensity: 1.3 });
  wm.onBeforeCompile = s => {
    s.uniforms.time = time; s.vertexShader = 'varying vec2 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(position, 1.)).xz;');
    s.fragmentShader = `varying vec2 vW; uniform float time;
      float wv(vec2 p){ return sin(p.x*1.1 + time*.9 + sin(p.y*.7)*1.3) + sin(p.y*1.7 - time*1.1 + sin(p.x*.6)*1.7) + .5*sin((p.x + p.y)*3.1 + time*1.7) + .5*sin((p.x*.8 - p.y)*4.3 - time*1.4); }\n` + s.fragmentShader.replace('#include <normal_fragment_maps>', `vec2 e = vec2(.08, 0.); float k = .035 * (1. - smoothstep(.5, 3., length(fwidth(vW)))) + .004; vec3 wn = normalize(vec3((wv(vW) - wv(vW + e.xy)) * k / .08, 1., (wv(vW) - wv(vW + e.yx)) * k / .08)); normal = normalize((viewMatrix * vec4(wn, 0.)).xyz);`);
  };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(2200, 130).rotateX(-Math.PI / 2), wm); water.position.set(0, -1.5, -140);
  live.push({ mesh: water, update: t => { time.value = t; }, still: true });

  // Стерня на поле у пресса: рядки срезанных стеблей
  const sg = new THREE.BufferGeometry(), sp = [], sn = [];
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .05 + (i % 3) * .05, x = Math.cos(a) * r * 2.4, y = .11 + (i % 4) * .03, z = Math.sin(a) * r, w = .007, l = Math.cos(i * 3) * .05; sp.push(x - w, 0, z, x + w, 0, z, x + w + l, y, z + l, x - w, 0, z, x + w + l, y, z + l, x - w + l, y, z + l); sp.push(...sp.slice(-18, -9).reverse().flatMap((v, i, q) => i % 3 ? [] : [q[i + 2], q[i + 1], v]), ...sp.slice(-9).reverse().flatMap((v, i, q) => i % 3 ? [] : [q[i + 2], q[i + 1], v])); for (let j = 0; j < 12; j++) sn.push(0, 1, 0); }
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('normal', new THREE.Float32BufferAttribute(sn, 3));
  const R = i => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); }, N = 9000, im = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ roughness: .9 }), N), o3 = new THREE.Object3D(), cc = new THREE.Color();
  for (let i = 0; i < N; i++) { o3.position.set(-97 + R(i) * 50, 0, -45.6 + Math.floor(R(i + .5) * 28) * 1.7 + (R(i + .3) - .5) * .5); o3.rotation.y = R(i + .7) * 6; o3.scale.setScalar(1 + R(i + .9) * .8); o3.updateMatrix(); im.setMatrixAt(i, o3.matrix); im.setColorAt(i, cc.set('#e0c385').multiplyScalar(.7 + R(i + .2) * .45)); }
  live.push({ mesh: im, update() {}, still: true, near: [-72, 0, -22, 70] });
}
