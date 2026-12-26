// Здание производства: склад соломы и цех под одной крышей. Стены и крыша настоящие, с воротами, окнами и фонарём.
// Стена или скат, которые закрывают обзор, убираются сами: остаётся цоколь, колонны и балки.
import * as THREE from '../vendor/three.module.js';
import { Kit } from './kit.js';
import { GATE_X } from './logistics.js';

export const X0 = -32, X1 = -12.65, X2 = 16.4, X3 = 32.5, ZB = -15.5, ZF = 15.5;
const STORE = 7.8, HALL = 10.8, RISE = 2.2 / 15.5, SILL = 1.1, BAY = 6.45, T = .16; const GW = 2.15, COL = -24.7;     // полуширина ворот и колонна рядом с ними    // высота стен у карниза, уклон крыши
export const roofY = (x, z) => (x < X1 ? STORE : HALL) + (15.5 - Math.abs(z)) * RISE;
export const inside = (p, pad = 0) => p.x > X0 - pad && p.x < X3 + pad && p.z > ZB - pad && p.z < ZF + pad && p.y < roofY(p.x, p.z) + pad;

// ---- Свет в помещении: внутрь попадает меньше неба, сверху светят лампы, солнце проходит только в окна, ворота и фонарь
const F = v => v.toFixed(3);
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin
  .replace('vec3 geometryNormal = normal;', `vec3 geometryNormal = normal;
    vec3 rW = cameraPosition + geometryPosition * mat3( viewMatrix ), rN = normal * mat3( viewMatrix ); float room;
    { float e = rW.x < ${F(X1)} ? ${F(STORE)} : ${F(HALL)}; vec2 a = step( vec2( ${F(X0)}, ${F(ZB)} ), rW.xz ) * step( rW.xz, vec2( ${F(X3)}, ${F(ZF)} ) ); room = a.x * a.y * step( rW.y, e + ( 15.5 - abs( rW.z ) ) * ${F(RISE)} + .18 ); room = max( room, step( 45.6, rW.x ) * step( rW.x, 90.4 ) * step( -20.4, rW.z ) * step( rW.z, 12.5 ) * step( rW.y, 15.2 ) ); }`)
  .replace('#if UNROLLED_LOOP_INDEX == 0\n', `#if UNROLLED_LOOP_INDEX == 2
    { vec2 g = vec2( abs( fract( ( rW.x - ${F(X1)} ) / ${F(BAY)} ) - .5 ) * ${F(BAY)}, abs( fract( ( rW.z + 4.5 ) / 9. ) - .5 ) * 9. ); directLight.color *= room * ( .6 + 1.05 * exp( - dot( g, g ) * .17 ) ); if ( room > .5 ) { RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); } }
    #endif
    #if UNROLLED_LOOP_INDEX == 0\n`);
THREE.ShaderChunk.lights_fragment_maps += `
#if defined( RE_IndirectDiffuse )
  irradiance = mix( irradiance, vec3( 1., .965, .9 ) * ( 1.32 + .5 * rN.y + .28 * rN.z ) + irradiance * .22, room );
#endif
#if defined( RE_IndirectSpecular )
  radiance *= mix( vec3( 1. ), vec3( .72, .7, .66 ), room );
#endif`;

// ---- Стена с проёмами: делим на вертикальные полосы и собираем из призм
function wall(k, mat, axis, at, a0, a1, y0, top, holes = [], t = T) {
  const cuts = [...new Set([a0, a1, ...(top(a0) === top(a1) && a0 * a1 < 0 && top(0) > top(a0) + .01 ? [0] : []), ...holes.flatMap(h => [h[0], h[1]])])].filter(a => a >= a0 && a <= a1).sort((a, b) => a - b), V = (a, y, s) => axis === 'x' ? [a, y, at + s * t / 2] : [at + s * t / 2, y, a];
  const pos = [], nor = [], quad = (p, n) => { const [A, B, C, D] = p.map(v => new THREE.Vector3(...v)), m = B.clone().sub(A).cross(C.clone().sub(A)), q = m.dot(new THREE.Vector3(...n)) < 0 ? [A, C, B, A, D, C] : [A, B, C, A, C, D]; for (const v of q) { pos.push(v.x, v.y, v.z); nor.push(...n); } };
  const prism = (a, b, l, ha, hb) => { if (Math.max(ha, hb) - l < .01) return; for (const s of [-1, 1]) quad([V(a, l, s), V(b, l, s), V(b, hb, s), V(a, ha, s)], axis === 'x' ? [0, 0, s] : [s, 0, 0]);
    const e = s => axis === 'x' ? [s, 0, 0] : [0, 0, s]; quad([V(a, l, -1), V(a, l, 1), V(a, ha, 1), V(a, ha, -1)], e(-1)); quad([V(b, l, -1), V(b, l, 1), V(b, hb, 1), V(b, hb, -1)], e(1)); quad([V(a, ha, -1), V(b, hb, -1), V(b, hb, 1), V(a, ha, 1)], [0, 1, 0]); quad([V(a, l, -1), V(b, l, -1), V(b, l, 1), V(a, l, 1)], [0, -1, 0]); };
  for (let i = 1; i < cuts.length; i++) { const a = cuts[i - 1], b = cuts[i], m = (a + b) / 2, H = holes.filter(h => h[0] < m && h[1] > m).sort((p, q) => p[2] - q[2]); let l = y0; for (const h of H) { const u = Math.min(h[2], Math.min(top(a), top(b))); if (u > l) prism(a, b, l, u, u); l = Math.max(l, h[3]); } if (l < Math.max(top(a), top(b))) prism(a, b, l, Math.max(l, top(a)), Math.max(l, top(b))); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); if (pos.length) k.add(g, mat);
}
// Окно: рама, переплёт, прозрачное стекло, отлив. d — в какую сторону улица
function windowAt(k, axis, at, c, y, w, h, nx, d, ny = 2) {
  const B = (ww, hh, tt, m, a, yy, o = 0) => axis === 'x' ? k.box(ww, hh, tt, m, a, yy, at + o) : k.box(tt, hh, ww, m, at + o, yy, a);
  for (const s of [-1, 1]) B(.09, h, .22, 'white', c + s * (w / 2 - .045), y); for (const e of [0, h - .09]) B(w, .09, .22, 'white', c, y + e); for (let i = 1; i < nx; i++) B(.06, h, .14, 'white', c - w / 2 + w * i / nx, y); for (let i = 1; i < ny; i++) B(w, .06, .14, 'white', c, y + h * i / ny - .03);
  B(w - .08, h - .08, .02, 'pane', c, y + .04); B(w + .12, .03, .2, 'zinc', c, y - .03, d * .16);
}
const beamI = (k, a, b, h, w, m = 'steel') => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A).normalize(), side = Math.abs(d.y) > .9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0), n = side.addScaledVector(d, -side.dot(d)).normalize(); k.beam(a, b, Math.abs(d.y) > .9 ? .02 : .02, Math.abs(d.y) > .9 ? h : h, m); for (const s of [-1, 1]) { const o = n.clone().multiplyScalar(s * h / 2); k.beam(A.clone().add(o).toArray(), B.clone().add(o).toArray(), w, .03, m); } };

const own = m => { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; return c; };
const ease = k => k * k * (3 - 2 * k);

export function createBuilding(k, live, doors) {
  const panels = [], P = {};
  // Панель: свой набор деталей и своя плоскость среза. shut — где плоскость, когда стена на месте, open — когда убрана
  const panel = (id, fn, normal, shut, open, blocks) => { const kit = new Kit(); fn(kit); const mesh = kit.build(), plane = new THREE.Plane(new THREE.Vector3(...normal), shut); mesh.name = 'wall-' + id;
    for (const m of mesh.children) { m.castShadow = !m.material.transparent; m.material = own(m.material); m.material.clippingPlanes = [plane]; m.matrixAutoUpdate = false; }
    P[id] = { id, mesh, plane, shut, open, blocks, k: 0, want: 0 }; panels.push(P[id]); live.push({ mesh, update() {}, still: true, panel: true, cast: undefined }); };
  const plinth = (axis, at, a0, a1, holes) => { wall(k, 'plinth', axis, at, a0, a1, .1, () => SILL, holes, .3); };
  const trim = (kk, axis, at, a0, a1, y, m = 'zinc') => { const c = (a0 + a1) / 2; axis === 'x' ? kk.box(a1 - a0, .05, .34, m, c, y, at) : kk.box(.34, .05, a1 - a0, m, at, y, c); };

  // ---- Каркас: колонны и балки с шагом 6,45 м. На общем виде стоит всегда, на этапах ближняя половина уходит, чтобы не перечёркивать станки
  const frame = (kk, s, raft) => { for (let i = 0; i <= 10; i++) { const store = i < 3, x = i === 1 ? COL : X0 + i * BAY, E = store ? STORE : HALL, xx = i === 0 ? x + .3 : i === 10 ? x - .3 : i === 3 ? x + .3 : x;
    if (raft !== true) { beamI(kk, [xx, .2, s * 15.15], [xx, E - .1, s * 15.15], .34, .2); k.box(.42, .03, .52, 'steel', xx, .2, s * 15.15); for (const a of [-1, 1]) for (const b of [-1, 1]) k.cyl(.02, .02, .07, 'zinc', xx + a * .15, .23, s * 15.15 + b * .2, 6);
    } if (raft !== false) { beamI(kk, [xx, E - .28, s * 15.3], [xx, E + 15.5 * RISE - .3, 0], .4, .2); kk.beam([xx, E - 1.35, s * 15.05], [xx, E - .35, s * 13.7], .16, .02, 'steel'); kk.box(.24, .5, .35, 'steel', xx, E + 15.5 * RISE - .58, s * .175); } } };
  panel('frameF', kk => frame(kk, 1), [0, -1, 0], 14, SILL + .05, 'frameF'); panel('frameB', kk => frame(kk, -1, false), [0, -1, 0], 14, SILL + .05, 'frameB'); panel('raftB', kk => frame(kk, -1, true), [0, 0, -1], .4, -15.6, 'raftB');

  // ---- Проёмы: ворота склада, ворота и двери цеха, лента через противопожарную стену
  const gate = [GATE_X - GW, GATE_X + GW, 0, 5.1], doorF = [-1.4, -.3, 0, 2.3], gateF = [28.2, 31.8, 0, 3.9], mids = Array.from({ length: 7 }, (_, i) => X1 + BAY * (i + .5));
  const hi = mids.map(x => [x - 2.4, x + 2.4, 6.4, 8.5]), low = mids.filter((_, i) => i !== 1 && i !== 6).map(x => [x - 1.7, x + 1.7, 1.55, 3.55]), storeW = [X0 + BAY * 1.5 + .2, X0 + BAY * 2.5].map(x => [x - 2.2, x + 2.2, 5.1, 6.6]), backW = mids.map(x => [x - 1.7, x + 1.7, 3.3, 5.55]);
  const sideW = [-7.2, 0, 7.2].map(z => [z - 2.2, z + 2.2, 5.2, 6.8]), rightW = [-8.4, -1.4, 5.4].map(z => [z - 2, z + 2, 6.2, 8.2]), hole = [9.95, 12.05, 0, 2.7], fire = [-2.4, 1.2, 0, 3.4];
  const both = (id, axis, at, a0, a1, top, holes, wins, d, extra, normal, shut, open, blocks) => panel(id, kk => { wall(kk, 'panelWall', axis, at, a0, a1, SILL, top, [...holes, ...wins]); for (const h of wins) windowAt(kk, axis, at, (h[0] + h[1]) / 2, h[2], h[1] - h[0], h[3] - h[2], h[1] - h[0] > 4 ? 4 : 3, d); { let l = a0; for (const h of [...holes].filter(h => h[2] < SILL).sort((p, q) => p[0] - q[0])) { trim(kk, axis, at, l, h[0], SILL); l = h[1]; } trim(kk, axis, at, l, a1, SILL); } extra?.(kk); }, normal, shut, open, blocks);

  // Прогоны и связи на внутренней стороне стен, снаружи — водосток
  const girts = (kk, axis, at, a0, a1, ys, d) => { for (const y of ys) axis === 'x' ? kk.box(a1 - a0, .14, .06, 'zinc', (a0 + a1) / 2, y, at - d * .13) : kk.box(.06, .14, a1 - a0, 'zinc', at - d * .13, y, (a0 + a1) / 2); };
  const eaves = (kk, x0, x1, E, s) => { kk.box(x1 - x0 + .3, .16, .18, 'zinc', (x0 + x1) / 2, E - .1, s * 15.78); for (const x of x1 - x0 > 25 ? [x0 + .25, x0 + 2 * BAY, x0 + 4 * BAY, x1 - .3] : [x0 + .3, COL, x1 - .3]) kk.cyl(.06, .06, E - .4, 'zinc', x, .3, s * 15.72, 12); };
  for (const [id, at, d] of [['front', ZF, 1], ['back', ZB, -1]]) {
    const F1 = d > 0, sh = F1 ? [gate] : [gate], hh = F1 ? [doorF, gateF] : [];
    plinth('x', at, X0, X1, sh); plinth('x', at, X1, X3, hh);
    both(id + 'S', 'x', at, X0, X1, () => STORE, sh, storeW, d, kk => { girts(kk, 'x', at, X0, X1, [5.3, 7.3], d); eaves(kk, X0, X1, STORE, d); kk.box(5.9, .55, .5, 'zinc', GATE_X, 5.15, at - d * .36); kk.box(6, .08, 1.5, 'steel', GATE_X, 5.75, at + d * .8); for (const e of [-1, 1]) kk.beam([GATE_X + e * 2.7, 6.6, at + d * .1], [GATE_X + e * 2.7, 5.82, at + d * 1.4], .05, .05, 'steel'); }, [0, -1, 0], 9, SILL + .05, id);
    both(id + 'H', 'x', at, X1, X3, () => HALL, hh, F1 ? [...low, ...hi] : backW, d, kk => { girts(kk, 'x', at, X1, X3, F1 ? [4.6, 5.95, 9.4] : [2.6, 6.6, 9.4], d); eaves(kk, X1, X3, HALL, d); if (F1) { kk.box(.98, 2.12, .06, ['paint', '#5c6b70'], -.85, .18, at); kk.box(1.5, .06, .9, 'steel', -.85, 2.55, at + .5); for (let y = .25; y < 3.9; y += .12) kk.box(3.56, .115, .05, 'zinc', 30, y, at - .03, .01); kk.box(4, .45, .42, 'zinc', 30, 3.95, at - .3); } }, [0, -1, 0], 12, SILL + .05, id); }
  const gable = (E0) => z => E0 + (15.5 - Math.abs(z)) * RISE, y5 = gable(STORE), y9 = gable(HALL);
  plinth('z', X0, ZB, ZF, []); both('left', 'z', X0, ZB, ZF, y5, [], sideW, -1, kk => girts(kk, 'z', X0, ZB, ZF, [4.6, 7.2], -1), [0, -1, 0], 11, SILL + .05, 'left');
  plinth('z', X3, ZB, ZF, []); both('right', 'z', X3, ZB, ZF, y9, [], rightW, 1, kk => girts(kk, 'z', X3, ZB, ZF, [4.6, 9], 1), [0, -1, 0], 14, SILL + .05, 'right');
  // Противопожарная стена между складом и цехом
  wall(k, 'wall', 'z', X1, ZB, ZF, .1, () => SILL, [hole, fire], .24); panel('fire', kk => { wall(kk, 'wall', 'z', X1, ZB, ZF, SILL, y5, [hole, fire], .24); wall(kk, 'panelWall', 'z', X1, ZB, ZF, STORE, y9, [], .16); trim(kk, 'z', X1, ZB, fire[0], SILL); for (const e of [-1, 1]) { for (let z = ZB + 3; z < ZF; z += 3) if (z < fire[0] - .2 || z > fire[1] + .2) if (z < hole[0] || z > hole[1]) kk.box(.012, y5(z) - SILL - .06, .022, 'dark', X1 + e * .121, SILL + .05, z, .001); for (const y of [3.7, 6]) kk.box(.012, .022, ZF - ZB, 'dark', X1 + e * .121, y, 0, .001); } kk.box(.3, .3, 4.2, 'zinc', X1 + .3, 3.5, -.6); }, [0, -1, 0], 14, SILL + .04, 'fire');
  for (const h of [hole, fire]) { for (const a of [h[0], h[1]]) k.box(.34, SILL, .1, 'steel', X1, .2, a); k.box(.3, .01, h[1] - h[0], 'line', X1, .215, (h[0] + h[1]) / 2); }
  // Рамы ворот с отбойниками видны и при убранной стене
  for (const z of [ZF, ZB]) { for (const e of [-1, 1]) { const x = GATE_X + e * (GW + .02); k.box(.18, 5.2, .36, 'steel', x, .2, z); for (let i = 0; i < 6; i++) k.box(.2, .2, .38, i % 2 ? 'dark' : 'safety', x, .22 + i * .2, z); k.cyl(.11, .11, 1, 'safety', x + e * .5, .02, z + Math.sign(z) * 1.1, 18); } k.box(GW * 2 + .3, .3, .36, 'steel', GATE_X, 5.1, z);
    k.push(new THREE.Matrix4().makeRotationX(Math.sign(z) * .056).setPosition(GATE_X, .02, z + Math.sign(z) * 2.45), kk => kk.box(6.6, .1, 3.6, 'slab', 0, 0, 0)); }

  // ---- Крыша: два ската, прогоны, световой фонарь на коньке. Скат убирается от карниза к коньку
  for (const [id, a, b, E, l0, l1] of [['S', X0, X1, STORE, X0 + 4, X1 - 3], ['H', X1, X3, HALL, X1 + 3.4, X3 - 3.4]]) for (const s of [1, -1]) panel('roof' + id + (s > 0 ? 'F' : 'B'), kk => {
    const Y = z => E + (15.5 - z) * RISE, sheet = (x0, x1, z0, z1, m, t = .12, up = .1) => { if (x1 - x0 < .05) return; const L = Math.hypot(z1 - z0, Y(z0) - Y(z1)), mz = (z0 + z1) / 2; kk.push(new THREE.Matrix4().makeRotationX(s * Math.atan(RISE)).setPosition((x0 + x1) / 2, Y(mz) + up + t / 2, s * mz), q => q.box(x1 - x0, t, L, m, 0, -t / 2, 0)); };
    const o = .28; sheet(a - (id === 'S' ? o : 0), b + (id === 'H' ? o : 0), 1.35, 15.85, 'roof'); sheet(a - (id === 'S' ? o : 0), l0, 0, 1.35, 'roof'); sheet(l1, b + (id === 'H' ? o : 0), 0, 1.35, 'roof');
    for (let z = 1.45; z < 15.3; z += 1.7) kk.box(b - a - .3, .16, .06, 'zinc', (a + b) / 2, Y(z) - .06, s * z);
    // фонарь: борт, стойки, стекло двумя скатами
    kk.box(l1 - l0, .5, .08, 'white', (l0 + l1) / 2, Y(1.35) + .1, s * 1.35); for (const x of [l0, l1]) kk.box(.08, .72, 1.35, 'white', x, Y(1.35) + .2, s * .68); for (let x = l0; x <= l1 + .01; x += (l1 - l0) / Math.round((l1 - l0) / 1.6)) kk.beam([x, Y(1.35) + .62, s * 1.35], [x, Y(1.35) + 1.02, 0], .05, .07, 'white'); kk.push(new THREE.Matrix4().makeRotationX(s * Math.atan(.4 / 1.35)).setPosition((l0 + l1) / 2, Y(1.35) + .86, s * .675), q => q.box(l1 - l0, .02, 1.41, 'pane', 0, 0, 0)); kk.box(l1 - l0, .06, .1, 'white', (l0 + l1) / 2, Y(1.35) + 1, s * .05);
    // светильники в колпаках, подвешены к прогонам
    for (let x = a + BAY / 2; x < b; x += BAY) for (const z of s > 0 ? [0, 9] : [9]) { const y = Y(z) - 1.35; if (z === 0) continue; kk.cyl(.012, .012, 1.3, 'dark', x, y + .2, s * z, 6); kk.cyl(.3, .12, .2, ['paint', '#e6e9ea'], x, y, s * z, 28); kk.cyl(.27, .27, .02, 'lamp', x, y - .015, s * z, 28); }
    if (id === 'H') for (const x of [-3, 8, 22]) if (s < 0) { kk.cyl(.42, .42, .6, 'zinc', x, Y(6) + .1, s * 6, 24); kk.cyl(.62, .5, .22, 'zinc', x, Y(6) + .72, s * 6, 24); }
    if (id === 'S') kk.box(b - a, .3, .06, 'zinc', (a + b) / 2, E - .12, s * 15.86); else kk.box(b - a + o, .3, .06, 'zinc', (a + b + o) / 2, E - .12, s * 15.86);
  }, [0, 0, -s], 17, 0, s > 0 ? 'roofF' : 'roofB');

  // ---- Условная фабрика: ближняя стена, левая стена и половина крыши убираются так же, цоколь и каркас остаются
  { const fx = [45.4, 90.6], fz = 12.6, FH = 15, saw = [0, 1, 2, 3, 4].map(i => 49.6 + i * 9.2), cols = Array.from({ length: 6 }, (_, i) => fx[0] + .35 + i * 8.9), fgate = [82.1, 86.3, 0, 4.7], up = cols.slice(0, 5).map(x => [x + 1.6, x + 7.3, 8.6, 11.8]), dn = cols.slice(0, 4).map(x => [x + 2.2, x + 6.7, 2.3, 4.8]), pipeIn = [10.86, 11.94, 3.66, 4.74], lw = [-7.5, 1].map(z => [z - 2.4, z + 2.4, 8.6, 11.8]);
    wall(k, 'plinth', 'x', fz, ...fx, 0, () => SILL, [fgate], .5); wall(k, 'plinth', 'z', fx[0], -11.5, fz, 0, () => SILL, [], .5);
    for (const x of cols) { beamI(k, [x, .1, fz - .5], [x, FH - .2, fz - .5], .42, .26, 'metalDark'); beamI(k, [x, FH - .35, fz - .3], [x, FH - .35, -3.6], .5, .26, 'metalDark'); } for (const z of [-3.6, 4.5]) k.box(.4, FH - .4, .36, 'metalDark', fx[0] + .4, .1, z); k.box(fx[1] - fx[0], .4, .24, 'metalDark', 68, FH - .6, fz - .4);
    panel('facF', kk => { wall(kk, 'factory', 'x', fz, ...fx, SILL, () => FH, [fgate, ...up, ...dn], .4); for (const h of [...up, ...dn]) windowAt(kk, 'x', fz, (h[0] + h[1]) / 2, h[2], h[1] - h[0], h[3] - h[2], 4, 1); for (let y = .1; y < 4.7; y += .16) kk.box(4.2, .15, .06, 'zinc', 84.2, y, fz - .05, .01);
      for (const x of saw) { const s = new THREE.Shape([[x - 4.5, 0], [x + 4.4, 0], [x + 4.4, 3.9]].map(q => new THREE.Vector2(...q))); kk.add(new THREE.ExtrudeGeometry(s, { depth: .4, bevelEnabled: false }), 'factory', 0, FH, fz - .2); } }, [0, -1, 0], 20, SILL + .05, 'facF');
    panel('facL', kk => { wall(kk, 'factory', 'z', fx[0], -11.5, fz, SILL, () => FH, [pipeIn, ...lw], .4); for (const h of lw) windowAt(kk, 'z', fx[0], (h[0] + h[1]) / 2, h[2], h[1] - h[0], h[3] - h[2], 4, -1); }, [0, -1, 0], 16, SILL + .05, 'facL');
    panel('facR', kk => { for (const x of saw) { kk.beam([x - 4.4, 15.2, 4.85], [x + 4, 19, 4.85], 16.7, .5, 'roof'); kk.box(.4, 3.8, 16.7, 'glass', x + 4.2, 15.2, 4.85); for (let j = 0; j < 5; j++) kk.box(.5, 3.9, .3, 'metalDark', x + 4.25, 15.2, -3.2 + j * 4); } }, [0, 0, -1], 15, -3.45, 'facR'); }

  // ---- Ворота-жалюзи: поднимаются перед грузовиком
  for (const [id, z, wall] of [['front', ZF - .14, 'frontS'], ['back', ZB + .14, 'backS']]) { const d = new Kit(); for (let y = 0; y < 5; y += .11) d.box(GW * 2 - .12, .106, .045, 'zinc', GATE_X, y, 0, .012); d.box(GW * 2 - .1, .12, .07, 'safety', GATE_X, 0, 0);
    const m = d.build(), top = new THREE.Plane(new THREE.Vector3(0, -1, 0), 5.35); for (const c of m.children) { c.material = own(c.material); c.material.clippingPlanes = [top]; } m.name = 'gate-' + id;
    live.push({ mesh: m, cast: true, update(t) { m.position.set(0, .2 + doors(t)[id] * 5.05, z); m.visible = P[wall].k < .5; } }); }

  // ---- Что убрать для этой камеры
  const RF = new THREE.Vector3();
  return { panels, whole: false, focus: false,                    // focus — открыт этап: каркас и крыша не должны закрывать станок
    update(cam, dt, jump = false) {
      const p = cam.position, inn = inside(p), hyst = q => q.want ? -.4 : .4; let move = false;
      const slope = (s, q) => { RF.set(p.x, p.y - (HALL + 15.5 * RISE - s * p.z * RISE), 0); return RF.y > Math.max(.3, Math.hypot(p.z, p.x) * .11) + (q.want ? -.5 : .5); };
      for (const q of panels) { let w = 0;
        if (!this.whole && !inn) switch (q.blocks) { case 'front': w = p.z > ZF + hyst(q); break; case 'back': w = p.z < ZB - hyst(q); break; case 'left': w = p.x < X0 - hyst(q); break; case 'right': w = p.x > X3 + hyst(q); break; case 'fire': w = 1; break; case 'frameF': w = this.focus && p.z > -3; break; case 'frameB': w = this.focus && p.z < 3; break; case 'raftB': w = this.focus; break; case 'facF': w = p.z > 12.6 + hyst(q); break; case 'facL': w = p.x < 45.4 - hyst(q); break; case 'facR': w = p.z > 4 + hyst(q); break; case 'roofF': w = this.focus || slope(1, q) || (p.z > 0 && p.y > HALL); break; case 'roofB': w = this.focus || slope(-1, q) || (p.z < 0 && p.y > HALL); }
        q.want = +!!w; if (jump) q.k = q.want; if (q.k !== q.want) { q.k = q.want > q.k ? Math.min(1, q.k + dt / .5) : Math.max(0, q.k - dt / .5); move = true; }
        const e = ease(q.k); q.plane.constant = q.shut + (q.open - q.shut) * e; const on = q.k < 1; for (const m of q.mesh.children) on ? m.layers.enable(0) : m.layers.disable(0); }
      return move; } };
}
