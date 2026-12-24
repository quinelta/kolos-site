// Местность: рельеф, река, дороги, наделы и кварталы. Высота и русло считаются одинаково
// здесь и в шейдере, поэтому дома, деревья и мост стоят на своих местах.
import * as THREE from '../vendor/three.module.js';

export const SIDE = -41, PLATEAU = 7, CITY = { x: SIDE, z: -214, w: 116, d: 88 };         // улица через мост и сетка кварталов
const S = (v, a, b) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const wave = (x, z) => .5 + .25 * Math.sin(x * .011 + z * .006 + 1.3) + .25 * Math.sin(x * -.005 + z * .014 + 4.1);
export const riverZ = x => -140 + 26 * Math.sin(x / 110 + .6) + 10 * Math.sin(x / 47);
export const roadZ = x => 25 + 34 * S(Math.abs(x), 130, 420);
export function height(x, z) {
  const dr = z - riverZ(x); let h = PLATEAU * S(-dr, 16, 40);
  h += S(-z, 540, 820) * (12 + 34 * wave(x, z)) + S(-z, 840, 1250) * 34 * wave(x * 1.4 + 300, z);
  h += S(Math.abs(x), 170, 420) * S(dr, 40, 90) * 9 * wave(x + 90, z);
  return h - 3.4 * (1 - S(Math.abs(dr), 9, 19));
}

const GLSL = `
uniform vec3 cGrass, cGrassD, cWheat, cStubble, cGreen, cSoil, cSand, cRoad, cPave, cMark;
float h1(float n){ return fract(sin(n * 127.1 + 3.7) * 4375.85453); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 4375.85453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
float bx(vec2 p, vec2 c, vec2 h){ vec2 q = abs(p - c) - h; return max(q.x, q.y); }
float rz(float x){ return -140. + 26.*sin(x/110. + .6) + 10.*sin(x/47.); }
vec3 ground(vec2 p, float fw){
  #define IN(d) clamp(.5 - (d) / fw, 0., 1.)
  #define ROWS(t, per) (sin((t) * 6.2832 / (per)) * (1. - smoothstep(.2, .55, fw / (per))))
  float n = vn(p*.021)*.6 + vn(p*.07)*.4, n2 = vn(p*.6), dr = p.y - rz(p.x);
  vec3 g = mix(cGrass, cGrassD, smoothstep(.3, .75, n)*.75 + (n2-.5)*.22), c = g;
  // Наделы: колонки по 95 м, у каждой свой шаг, культура и направление рядов
  float cx = floor((p.x + 47.)/95.), sx = p.x + 47. - cx*95., rh = mix(44., 74., h1(cx)), zz = p.y + h1(cx + 7.)*60., cz = floor(zz/rh), sz = zz - cz*rh;
  float id = h2(vec2(cx, cz) + 3.), dirn = h2(vec2(cz, cx) + 9.), t = dirn < .5 ? p.x : p.y, ed = min(min(sx, 95.-sx), min(sz, rh-sz));
  vec3 crop = id < .3 ? cWheat : id < .52 ? cStubble : id < .74 ? cGreen : id < .87 ? cSoil : g;
  crop *= 1. + .055*ROWS(t, id < .3 ? 1.4 : 3.2) - .10*IN(abs(mod(t, 18.) - 9.) - .5)*step(id, .74) + (n - .5)*.16 + (n2 - .5)*.05;
  float fields = max(IN(34. - dr)*(1. - IN(bx(p, vec2(26., -3.), vec2(76., 34.)))), IN(p.y + 545.));
  c = mix(c, crop, fields*IN(3.4 - ed));
  c = mix(c, cSand*.96, fields*IN(abs(sx - 1.4) - .9)*.75);                                                            // полевая дорога
  c = mix(c, cStubble*(1. + .06*ROWS(p.y, 1.7) + (n2 - .5)*.08), IN(bx(p, vec2(-72., -22.), vec2(26., 24.))));          // поле, где работает пресс
  // Кварталы за рекой
  vec2 q = vec2(p.x - ${CITY.x.toFixed(1)}, ${CITY.z.toFixed(1)} - p.y), cell = vec2(${CITY.w.toFixed(1)}, ${CITY.d.toFixed(1)}), m = mod(q, cell); m = min(m, cell - m);
  float town = IN(bx(p, vec2(-41., -345.), vec2(406., 176.)))*IN(dr + 38.), st = min(m.x, m.y);
  vec3 yard = mix(g, cPave, smoothstep(.42, .58, vn(p*.05 + 40.))*.75);
  yard = mix(yard, cPave, IN(st - 8.)); yard = mix(yard, cRoad, IN(st - 5.2)); yard = mix(yard, cMark, IN(st - .22)*step(.5, fract((m.x < m.y ? p.y : p.x)/9.))*.7);
  c = mix(c, yard, town);
  // Берега
  c = mix(c, mix(cGrassD, cSand, .3), (1. - smoothstep(15., 30., abs(dr) + n*8.))*.7);
  c = mix(c, cSand, IN(abs(dr) - 15.2 - n*5.));
  c = mix(c, cPave, IN(abs(dr + 31. + sin(p.x*.05)*2.5) - 1.3));                                                         // набережная
  // Дороги: обочина, асфальт, разметка
  float rm = 25. + 34.*smoothstep(130., 420., abs(p.x)), a = abs(p.y - rm), s = max(abs(p.x + 41.), max(p.y - 25., 14. - abs(dr))), e = bx(p, vec2(-27., 18.), vec2(3.4, 7.));
  float f1 = bx(p, vec2(104., 14.), vec2(4., 14.)), f2 = bx(p, vec2(84., -46.), vec2(40., 22.)), ro = min(min(a - 3.6, s - 3.1), min(min(e, f1), f2));
  c = mix(c, cSand, IN(ro - 1.1)*.8);
  c = mix(c, cRoad*(1. + (n2 - .5)*.05), IN(ro));
  c = mix(c, cMark, IN(abs(a - 3.1) - .09)*.8*IN(5. - abs(p.x + 27.)) + IN(a - .12)*step(.45, fract(p.x/7.)) + IN(abs(p.x + 41.) - .11)*step(.45, fract(p.y/7.))*IN(p.y - 20.)*IN(14. - abs(dr))*(1. - town));
  return c;
}`;

export function createTerrain(C, live) {
  // Сетка гуще у реки и ближе к цеху
  const xs = [], zs = [];
  for (let x = -1100; x <= 1100;) { xs.push(x); x += Math.abs(x) < 260 ? 7 : 26; }
  for (let z = 190; z >= -1420;) { zs.push(z); z -= z < -85 && z > -240 ? 3 : z < -500 ? 22 : 12; }
  const pos = new Float32Array(xs.length * zs.length * 3), idx = [], nx = xs.length; let o = 0;
  for (const z of zs) for (const x of xs) { pos[o++] = x; pos[o++] = height(x, z) - .02; pos[o++] = z; }
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; idx.push(a, a + 1, a + nx, a + 1, a + nx + 1, a + nx); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), col = { cGrass: 'grass', cGrassD: 'grassDark', cWheat: 'field', cStubble: 'stubble', cGreen: 'cropGreen', cSoil: 'soil', cSand: 'sand', cRoad: 'road', cPave: 'pavement', cMark: 'wall' };
  mat.onBeforeCompile = s => {
    for (const [u, c] of Object.entries(col)) s.uniforms[u] = { value: new THREE.Color(C[c]) };
    s.vertexShader = 'varying vec2 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = position.xz;');
    s.fragmentShader = 'varying vec2 vW;\n' + GLSL + '\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = ground(vW, max(.02, length(fwidth(vW)) * .7));');
  };
  live.push({ mesh: new THREE.Mesh(g, mat), update() {} });

  // Вода: рябь короткими горизонтальными штрихами
  const time = { value: 0 }, wm = new THREE.MeshLambertMaterial({ color: C.river });
  wm.onBeforeCompile = s => {
    s.uniforms.time = time; s.uniforms.hi = { value: new THREE.Color(C.skyLow) };
    s.vertexShader = 'varying vec2 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = (modelMatrix * vec4(position, 1.)).xz;');
    s.fragmentShader = 'varying vec2 vW; uniform float time; uniform vec3 hi;\nfloat h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 4375.85453); }\n' + s.fragmentShader.replace('#include <color_fragment>', `
      vec2 k = vec2(vW.x / 9. + time * .12, vW.y / .9), i = floor(k); float w = step(.86, h2(i)) * step(.15, fract(k.x)) * smoothstep(0., .4, sin(time * .8 + h2(i + 5.) * 6.28) * .5 + .5);
      diffuseColor.rgb = mix(diffuseColor.rgb, hi, w * .55);`);
  };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(2200, 130).rotateX(-Math.PI / 2), wm); water.position.set(0, -1.5, -140);
  live.push({ mesh: water, update: t => { time.value = t; } });
}
