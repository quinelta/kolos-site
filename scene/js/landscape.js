// Окружение: посёлок, город, лес, промзона и условная фабрика. Местность — в terrain.js.
import * as THREE from '../vendor/three.module.js';
import { Kit, rnd, steam, tufts } from './kit.js';
import { material, texture } from './materials.js';
import { forest } from './trees.js';
import { carBody, wheels, CAR_WHEELS } from './props.js';
import { ridePose, RIDE_COUNT } from './logistics.js';
import { createTerrain, height, riverZ, roadZ, SIDE, PLATEAU, CITY } from './terrain.js';

export function createLandscape(k, live, sun) {
  const SUN = sun.toArray();
  createTerrain(live);
  const still = (mesh, o = {}) => live.push({ mesh, update() {}, still: true, ...o });
  for (let i = 0; i < 9; i++) {                                   // валки соломы: рыхлая насыпь и тонкие стебли
    const z0 = -42.4 + i * 5.1, g = new THREE.PlaneGeometry(48, 1.5, 200, 8).rotateX(-Math.PI / 2), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const u = p.getZ(j) / .75, x = p.getX(j); p.setY(j, Math.max(-.05, (1 - u * u) * (.2 + .1 * Math.sin(x * 1.7 + i) + rnd(Math.round(x * 9) + Math.round(u * 9) * 57 + i) * .1) - .02)); p.setZ(j, p.getZ(j) + Math.sin(x * .5 + i * 2) * .12); } g.computeVertexNormals(); k.add(g, 'straw', -72, 0, z0);
    live.push({ ...tufts(230, (o, j) => { const s = i * 1531 + j, u = rnd(s + 4) * 2 - 1, x = -24 + rnd(s + 9) * 48; o.position.set(-72 + x, .02 + (1 - u * u) * (.22 + .1 * Math.sin(x * 1.7 + i)), z0 + u * .78 + Math.sin(x * .5 + i * 2) * .12); o.rotation.set((rnd(s + 2) - .5) * .5, rnd(s + 3) * 6.283, (rnd(s + 5) - .5) * .45); o.scale.setScalar(.34 + rnd(s + 6) * .3); }, j => ['#fff6da', '#fff0c4', '#ffeab4'][j % 3]), cast: false, flat: true }); }

  // ---- Деревья: три породы, у каждого дерева свой размер и оттенок
  const trees = { oak: [], birch: [], spruce: [], mid: [], far: [] };
  const put = (type, x, z, s = 1) => trees[z < -175 && type !== 'far' ? 'mid' : type].push([x, height(x, z) - .14 * s, z, s]);   // за рекой деревья проще
  const lot = (i, x, z, s) => put(rnd(i + 40) < .55 ? 'oak' : rnd(i + 41) < .6 ? 'birch' : 'spruce', x, z, s * (.75 + rnd(i + 42) * .55));
  for (let c = -5; c <= 5; c++) {                                // лесополосы по границам наделов
    const x0 = -47 + c * 95 - 3.4; if (c === 1 || c === 0) continue;
    for (let z = -112; z < 150; z += 5.2) { const i = c * 97 + z; if (z > riverZ(x0) + 40 && Math.abs(z - roadZ(x0)) > 9 && rnd(i) > .12) lot(i, x0 + rnd(i + 1) * 2.6, z + rnd(i + 2) * 3, 1); }
  }
  for (let c = -6; c <= 6; c++) for (let z = 156; z < 620; z += 15) { const x = -50 + c * 95 + rnd(c * 31 + z) * 4; if (rnd(c + z * .7) > .3) put('far', x, z + rnd(z + c) * 6, .9 + rnd(z * 3 + c) * .6); }   // перед цехом: полосы и рощи до горизонта
  for (let i = 0; i < 420; i++) { const x = -620 + rnd(i + 4100) * 1240, z = 170 + rnd(i + 4101) * 760; if (Math.sin(x * .011 + 1) + Math.sin(z * .017 + x * .006) > .95 || z > 860) put('far', x, z, 1.1 + rnd(i) * .9); }
  for (let i = 0; i < 12; i++) lot(i + 300, -47.5 + rnd(i) * 1.6, -100 + i * 5.4 + rnd(i + 5) * 2, .95);
  for (let i = 0; i < 60; i++) { const x = -280 + i * 9.4 + rnd(i + 70) * 6, n = rnd(i + 20); if (n < .42 || (x > -36 && x < 34 && n < .72)) continue; lot(i + 500, x, roadZ(x) + 9 + n * 6, .85); }   // вдоль дороги группами
  for (let i = 0; i < 230; i++) { const x = -330 + rnd(i + 900) * 640, side = rnd(i + 901) < .62 ? 1 : -1, z = riverZ(x) + side * (19 + rnd(i + 902) ** 2 * 20);   // пойма
    if (Math.abs(x - SIDE) > 9 && Math.sin(x * .06 + side) > -.35) put(rnd(i + 903) < .7 ? 'oak' : 'birch', x, z, .6 + rnd(i + 904) * .6); }
  for (let i = 11; i < 16; i++) lot(i + 700, -10 + i * 4.1 + rnd(i) * 2, -27.5 - rnd(i + 8) * 6, .8);   // вдоль задней стены деревьев нет: они закрывали бы цех
  for (let i = 0; i < 26; i++) lot(i + 760, 44 + rnd(i + 30) * 82, -74 - rnd(i + 31) * 12, .85);

  // ---- Посёлок у реки: улица, дома под двускатными крышами, сараи и огороды
  const wallC = [['wall', '#f1e3cb'], ['brick', '#ffffff'], ['wall', '#dfe3e2'], ['wall', '#f3efe6'], ['wall', '#d6d2c0']], roofC = [['tile', '#a88f86'], ['roof', '#a4a7a6'], ['roof', '#a39488'], ['tile', '#8f8078']];
  const gable = (kit, w, h, d, rh, wall, roof) => { kit.box(w, h, d, wall, 0, 0, 0);
    const s = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rh)]);
    kit.add(new THREE.ExtrudeGeometry(s, { depth: w - .1, bevelEnabled: false }).translate(0, 0, -(w - .1) / 2).rotateY(Math.PI / 2), wall, 0, h, 0);
    const L = Math.hypot(d / 2 + .5, rh + .1); for (const e of [-1, 1]) kit.add(new THREE.BoxGeometry(w + .9, .22, L).rotateX(e * Math.atan2(rh, d / 2)).translate(0, h + rh / 2 + .1, e * d / 4), roof); };
  const house = (i, x, z, r) => k.at(x, height(x, z), z, r, k => { const w = 8 + rnd(i) * 3, d = 7 + rnd(i + 1) * 1.6;
    gable(k, w, 3.1, d, 2.6 + rnd(i + 2), wallC[i % 5], roofC[(i * 7) % 4]); k.box(.8, 1.9, .8, 'brick', w * .25, 4.6, .6);
    for (const e of [-1, 1]) { k.box(1.4, 1.5, .08, 'white', e * w * .25, 1, d / 2 + .03); k.box(1.2, 1.3, .1, 'glass', e * w * .25, 1.1, d / 2 + .04); } for (const e of [-1, 0, 1]) { k.box(1.4, 1.5, .08, 'white', e * w * .3, 1, -d / 2 - .03); k.box(1.2, 1.3, .1, 'glass', e * w * .3, 1.1, -d / 2 - .04); } for (const e of [-1, 1]) for (const [y, q] of [[1, -1.6], [1, 1.6], [3.6, 0]]) { k.box(.08, 1.35, 1.25, 'white', e * (w / 2 + .03), y, q); k.box(.1, 1.15, 1.05, 'glass', e * (w / 2 + .04), y + .1, q); } k.box(w + .1, .5, d + .1, 'plinth', 0, 0, 0); k.box(1.1, 2.1, .1, 'board', 0, 0, d / 2 + .06); for (let j = 0; j < 16; j++) k.box(.9, 1.15, .05, ['board', j % 5 ? '#b5a591' : '#a39480'], -8 + j * 1.02, .15, -13.2);
    k.at(w * .4 + 5, 0, -6, 0, k => gable(k, 4, 2.2, 3.6, 1.2, 'board', roofC[(i + 1) % 4])); k.box(8, .12, 5, 'soil', -2, -.04, -9.5); for (let j = 0; j < 4; j++) for (let q = 0; q < 15; q++) k.add(new THREE.IcosahedronGeometry(.24 + rnd(i * 9 + q + j * 5) * .12, 0).scale(1, .8, 1), 'grassDark', -5.6 + q * .52, .12, -11.4 + j * 1.25 + (rnd(q + j) - .5) * .2); });
  for (let i = 0; i < 22; i++) { const x = -214 + (i >> 1) * 15 + rnd(i) * 3, z = (i % 2 ? -76 : -97) + (x + 140) * -.06; if (z < riverZ(x) + 24) continue; house(i, x, z, i % 2 ? Math.PI : 0); if (rnd(i + 3) > .3) lot(i + 810, x + 7, z + 5, .7); }
  for (let j = 0; j < 40; j++) k.box(4.4, .05, 3.4, 'sand', -218 + j * 4.3, .01, -87 + (78 - j * 4.3) * .06);

  // ---- Город: кварталы на высоком берегу, дворы, башни, школа, парк. Узнаваемых зданий нет
  const city = new Kit(), shade = new Kit(), dir = [-SUN[0] / SUN[1], -SUN[2] / SUN[1]];
  const block = (x, z, w, h, d, i, roof = 'pavement') => {
    if (z + d / 2 > riverZ(x) - 40) return; const y = PLATEAU;
    if (z < -300 && Math.sin(x * .034 + 2.2) + .35 * Math.sin(x * .09) < (z < -385 ? .15 : -.45)) { for (let j = 0; j < 4; j++) put('oak', x + (rnd(i + j) - .5) * w, z + (rnd(i + j + 9) - .5) * d, 1.1); return; }   // просветы между группами домов
    if (h > 14) h = 3 * Math.round(h / 3 * (.5 + rnd(x * .37 + z) * .5));
    city.box(w, h, d, wallC[i % 5], x, y, z); k.box(w + .5, .6, d + .5, roof, x, y + h, z);
    if (h > 12) for (let e = -1; e <= 1; e += 2) k.box(3.4, 2.2, 3, 'wallShade', x + e * w * .27, y + h, z); if (h > 40) k.box(w * .5, 3, d * .5, 'roof', x, y + h, z);
    const c = []; for (const a of [-1, 1]) for (const b of [-1, 1]) for (const e of [0, h]) c.push([x + a * w / 2 + dir[0] * e, z + b * d / 2 + dir[1] * e]);      // тень дома на земле
    c.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = l => { const r = []; for (const p of l) { while (r.length > 1 && cr(r.at(-2), r.at(-1), p) <= 0) r.pop(); r.push(p); } r.pop(); return r; };
    const hull = [...half(c), ...half([...c].reverse())]; shade.add(new THREE.ShapeGeometry(new THREE.Shape(hull.map(p => new THREE.Vector2(p[0], -p[1])))).rotateX(-Math.PI / 2), 'steel', 0, y + .12, 0);
  };
  for (let bi = -4; bi < 4; bi++) for (let bj = 0; bj < 3; bj++) {
    const x0 = CITY.x + bi * CITY.w, z0 = CITY.z - bj * CITY.d, W = CITY.w, D = CITY.d, cx = x0 + W / 2, cz = z0 - D / 2, s = (bi + 9) * 13 + bj * 5, r = rnd(s), f = 3;
    const green = (n, sp = .5) => { for (let j = 0; j < n; j++) { const x = cx + (rnd(s + j * 3) - .5) * W * sp, z = cz + (rnd(s + j * 3 + 1) - .5) * D * sp; if (z < riverZ(x) - 40) put(rnd(j + s) < .7 ? 'oak' : 'birch', x, z, .75 + rnd(j) * .4); } };
    if (r < .13) { green(38, .82); continue; }                                                                            // парк
    if (bj === 0) {                                                                                                       // берег: дома в 2–5 этажей, сады
      for (let j = 0; j < 5; j++) { block(x0 + 17 + j * 20.5, z0 - 17 - rnd(s + j) * 3, 15, (2 + (j + s) % 3) * f, 11, s + j, roofC[(j + s) % 4]); block(x0 + 17 + j * 20.5, z0 - D + 18, 15.5, (3 + (j * 3 + s) % 3) * f, 12, s + j + 2, roofC[(j + s + 1) % 4]); }
      block(cx + (rnd(s) - .5) * 30, cz + 2, 26, 3 * f, 11, s + 4); green(26, .8);
    } else if (r < .55) {                                                                                                         // двор из пятиэтажек и девятиэтажек
      const h = (rnd(s + 1) < .5 ? 5 : 9) * f; block(cx - 22, z0 - 16, 44, h, 12, s); block(cx + 27, z0 - 16, 34, 5 * f, 12, s + 1); block(x0 + 17, cz - 8, 12, 5 * f, 40, s + 2);
      block(cx + 8, z0 - D + 16, 62, h, 12, s + 3); block(x0 + W - 17, cz - 4, 12, 9 * f, 32, s + 1); green(12, .4);
    } else if (r < .8) {                                                                                                  // башни и школа
      for (let j = 0; j < 3; j++) if (rnd(s + j * 7) > .3) block(x0 + 24 + j * 34, z0 - 20 - (j % 2) * 8, 18, (6 + bj * 2 + Math.floor(rnd(s + j) * 3)) * f, 18, s + j);
      block(cx - 18, z0 - D + 24, 34, 3 * f, 13, s + 2); block(cx - 6, z0 - D + 38, 11, 2 * f, 18, s + 2); block(x0 + W - 24, z0 - D + 26, 14, 9 * f, 36, s); green(14, .6);
    } else {                                                                                                              // низкая застройка, магазины
      for (let j = 0; j < 4; j++) block(x0 + 20 + j * 25, z0 - 18, 19, (2 + (j + s) % 3) * f, 13, s + j, roofC[j % 4]); block(cx, z0 - D + 22, 56, 7, 22, s, 'factory'); block(x0 + 22, z0 - D + 24, 15, 9 * f, 30, s + 1); green(10, .5);
    }
    for (let j = 0; j < 9; j++) if (rnd(s + j + 60) > .25 && z0 - 9 < riverZ(x0 + 14 + j * 11) - 40) put('oak', x0 + 14 + j * 11, z0 - 7.5, .6);                // аллея вдоль улицы
  }
  for (let i = 0; i < 34; i++) { const x = -270 + i * 16 + rnd(i + 11) * 5, z = Math.max(riverZ(x) - 44 - rnd(i + 12) * 9, CITY.z + 12); if (Math.abs(x - SIDE) > 14 && z < riverZ(x) - 40) block(x, z, 9 + rnd(i) * 2, 5 + rnd(i + 1), 8, i, roofC[i % 4]); lot(i + 1200, x + 7.5, z + 5, .8); lot(i + 1240, x - 4, z - 8, .8); }   // частные дома на набережной
  const cityMesh = city.build(false);
  for (const m of cityMesh.children) { const w = m.material = m.material.clone(); w.onBeforeCompile = s => {                     // окна и швы панелей
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = position;');
    s.fragmentShader = 'varying vec3 vW; float wG = 0.;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 wn = normalize(cross(dFdx(vW), dFdy(vW)));
      if (abs(wn.y) < .5) { vec2 g = vec2(abs(wn.x) > .5 ? vW.z : vW.x, vW.y - ${PLATEAU}.) / vec2(3.1, 3.), f = fract(g); float fw = length(fwidth(g)), id = fract(sin(dot(floor(g), vec2(12.9898, 78.233))) * 43758.5453), col = mod(floor(g.x), 5.);
        float win = step(.26, f.x) * step(f.x, .74) * step(.3, f.y) * step(f.y, .8), k = 1. - smoothstep(.45, 1.1, fw), fr = win * (1. - step(.3, f.x) * step(f.x, .7) * step(.34, f.y) * step(f.y, .77) * step(.02, abs(f.x - .5)));
        wG = mix(.24, win * (1. - fr), k); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.06, .08, .1), vec3(.42, .38, .32), step(.72, id) * .7), wG); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8), fr * k);
        diffuseColor.rgb *= 1. - .18 * k * step(f.y, .06) - .1 * k * step(f.x, .025); diffuseColor.rgb *= 1. - .12 * step(col, .5) * k * step(f.y, .3); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .12, wG);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mix(metalnessFactor, .4, wG);'); }; }
  still(cityMesh);
  const sm = shade.build(); for (const m of sm.children) { m.material = new THREE.MeshBasicMaterial({ color: '#10141c', transparent: true, opacity: .45, depthWrite: false }); m.castShadow = false; } still(sm);

  // Мост на въезде в город
  const y1 = PLATEAU + .1, za = riverZ(SIDE) + 26, zb = riverZ(SIDE) - 42;
  k.beam([SIDE, -.2, za], [SIDE, y1 - .4, zb], 8.4, .9, 'pavement'); k.beam([SIDE, .3, za], [SIDE, y1 + .1, zb], 6.4, .12, 'road');
  for (const e of [-4, 4]) { k.beam([SIDE + e, 1.3, za], [SIDE + e, y1 + 1.1, zb], .22, .25, 'metalDark'); for (let i = 0; i <= 16; i++) { const f = i / 16; k.box(.2, 1.1, .2, 'metalDark', SIDE + e, .2 + (y1 - .2) * f, za + (zb - za) * f); } }
  for (let i = 1; i < 5; i++) { const f = i / 5, z = za + (zb - za) * f, t = (y1 + .2) * f - .8; for (const e of [-2.6, 2.6]) k.box(1.5, t + 3.6, 1.8, 'wallShade', SIDE + e, -3.6, z); k.box(8, .8, 2, 'wallShade', SIDE, t - .5, z); }

  // Мачта связи
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78; k.beam([-196 + Math.cos(a) * 7, PLATEAU, -470 + Math.sin(a) * 7], [-196, 78, -470], .7, .7, 'accent'); } k.box(.6, 16, .6, 'wall', -196, 76, -470);

  // Лес за городом
  for (let i = 0; i < 2300 && trees.far.length < 950; i++) { const x = -640 + rnd(i + 2000) * 1280, z = -505 - rnd(i + 2001) ** 1.4 * 640;
    if (Math.sin(x * .013 + z * .009) + Math.sin(z * .021 - x * .004) > -.1 || z > -530) put('far', x, z, 1.5 + rnd(i + 2002) * 1.4); }
  for (let i = 0; i < 260; i++) { const e = i % 2 ? 1 : -1, x = e * (225 + rnd(i + 3000) * 260), z = -120 + rnd(i + 3001) * 190; if (z > riverZ(x) + 30 && Math.abs(z - roadZ(x)) > 14 && Math.sin(x * .03) + Math.sin(z * .05) > .5) put('far', x, z, 1 + rnd(i) * .7); }

  // ---- Условная картонная фабрика. Ближние стены и половина крыши — в building.js: они убираются, как у цеха
  k.at(68, 0, -4, 0, k => {
    k.box(46, .3, 34, 'floorLine', 0, 0, 0); k.box(46, 15, .8, 'factory', 0, 0, -16.6); k.box(.8, 15, 33, 'factory', 22.6, 0, 0);
    k.box(.8, 15, 9, 'factory', -22.6, 0, -12); 
    for (let i = 0; i < 9; i++) { k.box(3.2, 2.4, .2, 'glass', -19 + i * 4.8, 9.4, -16.1); k.box(.24, 14.6, .5, 'metalDark', -21.4 + i * 4.8, .3, -16); }
    for (let i = 0; i < 6; i++) k.box(.2, 2.4, 3, 'glass', 22.1, 9.4, -13 + i * 5);
    for (let i = 0; i < 5; i++) { const x = -18.4 + i * 9.2;                              // пилообразная крыша, только задняя половина
      k.beam([x - 4.4, 15.2, -8], [x + 4, 19, -8], 17, .5, 'roof'); k.box(.4, 3.8, 17, 'glass', x + 4.2, 15.2, -8); for (let j = 0; j < 5; j++) k.box(.5, 3.9, .3, 'metalDark', x + 4.25, 15.2, -16 + j * 4); }
    k.box(34, 1.2, 7, 'steel', -1, .3, 7); for (const z of [3.7, 10.3]) { for (let i = 0; i < 12; i++) k.box(.5, 6.6, .4, 'steel', -15 + i * 2.6, .3, z); k.box(30, .4, .5, 'steel', -.8, 6.6, z); k.box(30, .3, .5, 'steel', -.8, 3.9, z); }                                                 // картоноделательная машина: ряд валов и рулон
    for (let i = 0; i < 8; i++) k.rodZ(1.5, 6, 'stainless', -14 + i * 3.3, i % 2 ? 5.4 : 3.2, 7, 44);
    k.box(8, .12, 5, 'fiber', -11.5, 6.95, 7); k.box(19, .06, 5, 'board', 2, 6.98, 7); k.box(6, 3, 6.6, 'zinc', -18.4, 1.5, 7, .04); for (let i = 0; i < 5; i++) k.box(.12, 3.1, 6.7, 'steel', -20.8 + i * 1.2, 1.5, 7);
    k.rodZ(2.7, 5.4, 'board', 15.5, 4.2, 7, 48); k.rodZ(.5, 7, 'steel', 15.5, 4.2, 7);
  });
  // Двор фабрики: котельная с трубой, склады, кипы макулатуры, ворота
  k.at(82, 0, -31, 0, k => { k.box(20, 11, 11, 'wallShade', 0, 0, 0); k.box(21, .7, 12, 'roof', 0, 11, 0); for (let i = 0; i < 4; i++) k.box(2.4, 4.5, .2, 'glass', -7.2 + i * 4.8, 3.6, 5.5);
    k.cyl(2.1, 1.4, 34, 'wall', 14, 0, -1, 14); for (const y of [24, 29]) k.cyl(1.75, 1.65, 2.4, 'accent', 14, y, -1, 14); k.pipe([[10, 8, 0], [13, 8, 0]], .7, 'metal'); });
  live.push(steam([96, 34.5, -32], { n: 30, rise: 13, r: .8, size: 5, speed: .05, drift: 16, opacity: .3 }));
  for (const [x, z, w, d, i] of [[58, -56, 26, 14, 1], [90, -60, 30, 13, 2], [119, -48, 18, 20, 3], [122, -14, 16, 26, 0]]) k.at(x, 0, z, 0, k => { gable(k, w, 7, d, 2.6, 'factory', roofC[i]); for (let j = 0; j < 3; j++) k.box(3.6, 4.4, .2, 'metalDark', -w * .3 + j * w * .3, 0, d / 2 + .05); });
  for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) for (let l = 0; l < 1 + Math.floor(rnd(i * 3 + j) * 3); l++) k.box(1.9, 1.15, 1.3, ['#c9b79c', '#b9a88f', '#d3c6b0'][(i + j + l) % 3], 48 + i * 2.1, l * 1.17, -40.5 - j * 1.5);
  for (let i = 0; i < 34; i++) { k.box(.18, 1.9, .18, 'metalDark', 42 + i * 3, 0, -71); if (i < 33) { k.box(2.9, .12, .08, 'metalDark', 43.5 + i * 3, 1.7, -71); k.box(2.9, .9, .06, 'metal', 43.5 + i * 3, .3, -71); } }
  const carC = ['#e9ecec', '#9db6c4', '#d39a86', '#77858f', '#d9c9a3'], car = (kit, i) => { carBody(kit, ['paint', carC[i % 5]]); for (const a of [-1.28, 1.3]) { kit.rodZ(.35, 1.74, 'rubber', a, .35, 0, 20); kit.rodZ(.2, 1.77, 'metal', a, .35, 0, 14); } };
  for (let i = 0; i < 10; i++) if (rnd(i + 77) > .2) k.at(66 + i * 3, 0, -44, Math.PI / 2, k => car(k, i));
  // Машины едут по мосту
  const ck = new Kit(), o = new THREE.Object3D(), cars = new THREE.Group(), N = RIDE_COUNT; carBody(ck); for (const m of ck.build().children) { const im = new THREE.InstancedMesh(m.geometry, m.material, N); im.frustumCulled = false; if (m.material === material('paint')) for (let i = 0; i < N; i++) im.setColorAt(i, new THREE.Color(carC[i % 5])); cars.add(im); }
  const cw = wheels(CAR_WHEELS, N), roads = new THREE.Group(); roads.add(cars, cw);
  live.push({ mesh: roads, cast: true, update(t) { for (let i = 0; i < N; i++) { const r = ridePose(t, i); if (r) { const on = r.z < za && r.z > zb, y = on ? .36 + (y1 - .2) * (za - r.z) / (za - zb) : height(r.x, r.z) + (r.z < zb ? .1 : .03); o.position.set(r.x, y, r.z); o.rotation.set(0, r.ry, on ? Math.atan2(y1 - .2, za - zb) * Math.sin(r.ry) : 0); o.scale.setScalar(1); } else o.scale.setScalar(0); o.updateMatrix(); for (const m of cars.children) m.setMatrixAt(i, o.matrix); cw.userData.turn(r?.dist ?? 0, r?.steer ?? 0, i, o.matrix); } for (const m of cars.children) m.instanceMatrix.needsUpdate = true; } });

  // Линия электропередачи к фабрике
  const py = new Kit(), wires = [], P = [[-250, -62], [-172, -58], [-94, -54], [-18, -50], [50, -78], [128, -84], [210, -88]];
  P.forEach(([x, z], i) => { const y = height(x, z); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) py.beam([x + a * 1.7, y, z + b * 1.7], [x + a * .25, y + 21, z + b * .25], .17, .17, 'metalDark'); for (const h of [13, 17]) { py.box(.2, .2, h > 15 ? 7 : 9, 'metalDark', x, y + h, z); for (const e of [-1, 1]) py.beam([x, y + h - 1.1, z], [x, y + h, z + e * (h > 15 ? 3.4 : 4.4)], .1, .1, 'metalDark'); } const lv = [0, 3.6, 7, 10, 13, 15.6, 18, 20.4], hw = h => 1.7 - 1.45 * h / 21; for (let q = 0; q < 7; q++) { const u = hw(lv[q]), v = hw(lv[q + 1]), y0 = y + lv[q], y1 = y + lv[q + 1]; for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) for (const [s, e] of [[a, b], [b, a]]) py.beam([x + s[0] * u, y0, z + s[1] * u], [x + e[0] * v, y1, z + e[1] * v], .09, .09, 'metalDark'); }
    if (i) for (const [h, e] of [[13, -4.4], [13, 4.4], [17, -3.4], [17, 3.4], [21, 0]]) { const [px, pz] = P[i - 1], y0 = height(px, pz); let last = null; for (let j = 0; j <= 10; j++) { const f = j / 10, p = [px + (x - px) * f, y0 + (y - y0) * f + h - 10 * f * (1 - f), pz + (z - pz) * f + e]; if (last) wires.push(...last, ...p); last = p; } } });
  still(py.build());                                             // опоры без теней: иначе на поле серые обрывки
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)); const wm = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#30343a', transparent: true, opacity: .55 })); still(wm);

  // ---- Деревья и небо
  const S = sun.clone().normalize(), sets = [['broad', [...trees.oak, ...trees.mid], 1.75, ['#f2ffd8', '#fff3c4']], ['wide', trees.birch, 2.3, ['#ffffd0', '#f4ffc0']], ['broad', trees.spruce, 1.9, ['#b9d3a4', '#d6e8b0']], ['broad', trees.far, 1.5, ['#d3e6b4', '#e9efbb']]];
  for (const [kind, list, k, tint] of sets) live.push(forest(kind, list.map(([x, y, z, s]) => [x, y - .15, z, s * k]), { tint, sun: S }));
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1600, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { map: { value: texture('../sky/sky.webp', true) }, rot: { value: SKY_ROT } },
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w * .999999; }',
    fragmentShader: `varying vec3 p; uniform sampler2D map; uniform float rot; void main(){ vec3 d = normalize(p); float a = atan(d.z, d.x) + rot; vec2 uv = vec2(a / 6.2831853 + .5, asin(clamp(d.y, -1., 1.)) / .7853982);
      vec2 e = fwidth(uv); if (e.x > .5) e.x = .0002; vec3 c = textureGrad(map, vec2(uv.x, clamp(uv.y, .004, .996)), vec2(e.x, 0.), vec2(0., e.y)).rgb; c = pow(c, vec3(1.25)) * vec3(3., 3.3, 3.8); float h = 1. - smoothstep(-.02, .13, d.y); gl_FragColor = vec4(mix(c, vec3(.78, .92, 1.1), h * .6), 1.); }` }));
  sky.renderOrder = -1; sky.frustumCulled = false; live.push({ mesh: sky, update: (t, cam) => { if (cam) sky.position.set(cam.position.x, 0, cam.position.z); }, still: true });
}
// Снимок неба повёрнут так, чтобы солнце на нём совпало с солнцем сцены
export const SKY_ROT = -1.998;
