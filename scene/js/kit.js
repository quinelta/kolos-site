// Набор для сборки. Детали складываются в общие сетки по материалам, у коробок сняты фаски:
// на них ложится блик, и предмет выглядит настоящим.
import * as THREE from '../vendor/three.module.js';
import { mergeVertices } from '../vendor/addons/BufferGeometryUtils.js';
import { material, scale, twin } from './materials.js';
export const RAD = Math.PI / 180;
export const rnd = i => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
const ALIAS = { metal: 'zinc', metalDark: 'steel', wallShade: 'plinth', pavement: 'paving', road: 'asphalt', floorLine: 'slab', field: ['strawLoose', '#e9d3a0'], fieldDark: ['strawLoose', '#b98f4e'], sand: ['matte', '#a8977a'], soil: ['matte', '#6b5440'], grassDark: ['matte', '#5d7434'], grass: ['matte', '#7c9148'], cloud: 'white', panel: 'white' };
const WHITE = new THREE.Color('#ffffff');

const boxes = new Map();
export function chamferBox(w, h, d, c = Math.min(.025, Math.min(w, h, d) * .14)) {
  const id = [w, h, d, c].map(v => v.toFixed(3)).join(); if (boxes.has(id)) return boxes.get(id);
  if (Math.min(w, h, d) < .07) { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); boxes.set(id, g); return g; }
  const H = [w / 2, h / 2, d / 2], pos = [], nor = [], tri = (a, b, e, n) => { const u = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(e, a)); for (const p of u.dot(n) < 0 ? [a, e, b] : [a, b, e]) { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); } };
  const P = (s, face) => new THREE.Vector3(...[0, 1, 2].map(i => s[i] * (H[i] - (i === face ? 0 : c)))), S = [-1, 1];
  for (let f = 0; f < 3; f++) { const a = (f + 1) % 3, b = (f + 2) % 3;
    for (const s of S) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const k = []; k[f] = s; k[a] = u; k[b] = v; return P(k, f); }), n = new THREE.Vector3().setComponent(f, s); tri(q[0], q[1], q[2], n); tri(q[0], q[2], q[3], n); }
    for (const u of S) for (const v of S) { const e = t => { const k = []; k[f] = t; k[a] = u; k[b] = v; return k; }, n = new THREE.Vector3().setComponent(a, u).setComponent(b, v).normalize(), A = P(e(-1), a), B = P(e(1), a), C = P(e(1), b), D = P(e(-1), b); tri(A, B, C, n); tri(A, C, D, n); } }
  for (const x of S) for (const y of S) for (const z of S) { const k = [x, y, z]; tri(P(k, 0), P(k, 1), P(k, 2), new THREE.Vector3(x, y, z).normalize()); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); boxes.set(id, g); return g;
}

export function arc(rIn, rOut, from, to, x0, x1, seg = 40) {     // кольцевой сектор вокруг оси X
  const s = new THREE.Shape(), full = to - from >= 360;
  if (full) { s.absarc(0, 0, rOut, 0, Math.PI * 2, false); if (rIn > 0) { const h = new THREE.Path(); h.absarc(0, 0, rIn, 0, Math.PI * 2, true); s.holes.push(h); } }
  else { s.absarc(0, 0, rOut, from * RAD, to * RAD, false); s.absarc(0, 0, rIn, to * RAD, from * RAD, true); s.closePath(); }
  const b = Math.min(.018, (x1 - x0) * .15, (rOut - rIn) * .15), g = new THREE.ExtrudeGeometry(s, { depth: x1 - x0 - b * 2, bevelEnabled: b > .004, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, curveSegments: Math.min(seg, Math.ceil(9 + rOut * 13)) }).toNonIndexed();
  const p = g.attributes.position, n = g.attributes.normal;       // круглые стенки гладкие
  for (let i = 0; i < p.count; i++) if (Math.abs(n.getZ(i)) < .3) { const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y), d = (n.getX(i) * x + n.getY(i) * y) / r; if (Math.abs(d) > .9) n.setXYZ(i, Math.sign(d) * x / r, Math.sign(d) * y / r, 0); }
  return g.rotateY(Math.PI / 2).translate(x0 + b, 0, 0);
}

const round = r => Math.min(28, Math.ceil(9 + r * 42));           // мелким валам хватает меньше граней
// Упрощённая копия подробной модели для дальнего вида: треугольники мельче шага сетки выбрасываются
export function coarse(g, q) {
  const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, K = new Int32Array(p.count), out = new Uint32Array(n), r = new THREE.BufferGeometry(); let o = 0;
  for (let i = 0; i < p.count; i++) K[i] = Math.imul(Math.round(p.getX(i) / q), 73856093) ^ Math.imul(Math.round(p.getY(i) / q), 19349663) ^ Math.imul(Math.round(p.getZ(i) / q), 83492791);
  const run = (from, to) => { for (let t = from; t < to; t += 3) { const a = ix ? ix.getX(t) : t, b = ix ? ix.getX(t + 1) : t + 1, c = ix ? ix.getX(t + 2) : t + 2; if (K[a] !== K[b] && K[b] !== K[c] && K[a] !== K[c]) { out[o++] = a; out[o++] = b; out[o++] = c; } } };
  if (g.groups.length) for (const { start, count, materialIndex } of g.groups) { const o0 = o; run(start, start + count); r.addGroup(o0, o - o0, materialIndex); } else run(0, n);
  for (const k in g.attributes) r.setAttribute(k, g.attributes[k]); r.setIndex(new THREE.BufferAttribute(p.count < 65536 ? new Uint16Array(out.subarray(0, o)) : out.slice(0, o), 1)); r.boundingSphere = g.boundingSphere; r.boundingBox = g.boundingBox; return r; }

const protos = {};
export const prototype = (name, fn) => { protos[name] = fn; };    // повторяющиеся предметы: тюки, болты, инвентарь

// Одинаковые вершины склеиваем: видеокарта считает их один раз
function weld(pos, nor, col, uv) {
  const n = pos.length / 3, size = 1 << Math.ceil(Math.log2(n * 1.6 + 8)), mask = size - 1, table = new Int32Array(size).fill(-1), index = new Uint32Array(n), P = new Int32Array(pos.buffer), N = new Int32Array(nor.buffer), U = new Int32Array(uv.buffer); let w = 0;
  for (let i = 0; i < n; i++) { const a = i * 3, b = i * 2; let h = Math.imul(P[a], 73856093) ^ Math.imul(P[a + 1], 19349663) ^ Math.imul(P[a + 2], 83492791) ^ Math.imul(N[a], 39916801) ^ Math.imul(N[a + 1] + N[a + 2] * 3, 27644437) ^ U[b]; h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 13; h &= mask;
    for (;;) { const j = table[h]; if (j < 0) { table[h] = w; const c = w * 3, d = w * 2; for (let q = 0; q < 3; q++) { pos[c + q] = pos[a + q]; nor[c + q] = nor[a + q]; col[c + q] = col[a + q]; } uv[d] = uv[b]; uv[d + 1] = uv[b + 1]; index[i] = w++; break; }
      const c = j * 3, d = j * 2; if (P[c] === P[a] && P[c + 1] === P[a + 1] && P[c + 2] === P[a + 2] && N[c] === N[a] && N[c + 1] === N[a + 1] && N[c + 2] === N[a + 2] && U[d] === U[b] && U[d + 1] === U[b + 1] && col[c] === col[a] && col[c + 1] === col[a + 1] && col[c + 2] === col[a + 2]) { index[i] = j; break; } h = (h + 1) & mask; } }
  const g = new THREE.BufferGeometry(), set = (name, arr, z) => g.setAttribute(name, new THREE.BufferAttribute(arr.slice(0, w * z), z)); set('position', pos, 3); set('normal', nor, 3); set('color', col, 3); set('uv', uv, 2); g.setIndex(new THREE.BufferAttribute(w < 65535 ? new Uint16Array(index) : index, 1)); return g;
}

export class Kit {
  constructor() { this.parts = new Map(); this.items = new Map(); this.m = new THREE.Matrix4(); }
  push(m, fn) { const keep = this.m.clone(); this.m.multiply(m); fn(this); this.m.copy(keep); return this; }
  at(x, y, z, ry, fn) { return this.push(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), fn); }
  rot(x, y, z, rx, ry, rz, fn) { return this.push(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z), fn); }
  put(name, x, y, z, ry = 0, s = 1, tint) { if (!this.items.has(name)) this.items.set(name, []); this.items.get(name).push([this.m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s))), tint]); return this; }
  add(geo, color, x = 0, y = 0, z = 0) {
    let c = ALIAS[color] ?? color, tint = WHITE; if (Array.isArray(c)) { tint = new THREE.Color(c[1]); c = c[0]; } else if (c[0] === '#') { tint = new THREE.Color(c); c = 'matte'; }
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); if (x || y || z) g.translate(x, y, z); g.applyMatrix4(this.m);
    if (!this.parts.has(c)) this.parts.set(c, []); this.parts.get(c).push([g.attributes.position.array, g.attributes.normal.array, tint]); return this;
  }
  box(w, h, d, color, x, y, z, c) { return this.add(chamferBox(w, h, d, c), color, x, y + h / 2, z); }            // y — низ детали
  cyl(r0, r1, h, color, x, y, z, seg = round(Math.max(r0, r1))) { return this.add(new THREE.CylinderGeometry(r1, r0, h, seg), color, x, y + h / 2, z); }
  rod(r, len, color, x, y, z, seg = round(r)) { return this.add(new THREE.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2), color, x, y, z); }
  rodZ(r, len, color, x, y, z, seg = round(r)) { return this.add(new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2), color, x, y, z); }
  beam(a, b, w, h, color) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = chamferBox(w, h, A.distanceTo(B)).clone(), o = new THREE.Object3D(); o.position.copy(A).add(B).multiplyScalar(.5); o.lookAt(B); o.updateMatrix(); return this.add(g.applyMatrix4(o.matrix), color); }
  bar(a, b, r, color, seg = 10) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), seg, 1, true).rotateX(Math.PI / 2), o = new THREE.Object3D(); o.position.copy(A).add(B).multiplyScalar(.5); o.lookAt(B); o.updateMatrix(); return this.add(g.applyMatrix4(o.matrix), color); }
  pipe(pts, r, color, seg = 22) {                                // труба с прямыми участками и скруглёнными отводами
    const P = pts.map(p => new THREE.Vector3(...p)), path = new THREE.CurvePath(); let last = P[0];
    const straight = (a, b) => { if (a.distanceTo(b) > .02) this.bar(a.toArray(), b.toArray(), r, color, seg); };
    for (let i = 1; i < P.length - 1; i++) { const A = P[i].distanceTo(P[i - 1]), B = P[i].distanceTo(P[i + 1]), c = Math.min(r * 2.6, A / 2, B / 2), a = P[i].clone().lerp(P[i - 1], c / A), b = P[i].clone().lerp(P[i + 1], c / B);
      straight(last, a); this.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, P[i], b), 10, r, seg), color); last = b; }
    straight(last, P.at(-1)); return this;
  }
  build(shadow = true) {
    const group = new THREE.Group(), lods = group.userData.lods = [], A = new THREE.Matrix4();
    for (const [name, list] of this.parts) {
      const n = list.reduce((a, [p]) => a + p.length, 0), pos = new Float32Array(n), nor = new Float32Array(n), col = new Float32Array(n), uv = new Float32Array(n / 3 * 2), k = 1 / scale(name); let o = 0, u = 0;
      for (const [p, q, c] of list) { pos.set(p, o); nor.set(q, o); for (let i = 0; i < p.length; i += 9) {
          const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2], nx = Math.abs(ay * bz - az * by), ny = Math.abs(az * bx - ax * bz), nz = Math.abs(ax * by - ay * bx);
          for (let j = 0; j < 9; j += 3) { const x = p[i + j] * k, y = p[i + j + 1] * k, z = p[i + j + 2] * k; ny >= nx && ny >= nz ? (uv[u] = x, uv[u + 1] = -z) : nx > nz ? (uv[u] = -z, uv[u + 1] = y) : (uv[u] = x, uv[u + 1] = y); u += 2; } }
        for (let i = 0; i < p.length; i += 3) { col[o + i] = c.r; col[o + i + 1] = c.g; col[o + i + 2] = c.b; } o += p.length; }
      const g = weld(pos, nor, col, uv);
      const m = new THREE.Mesh(g, material(name)); m.castShadow = shadow; m.receiveShadow = true; group.add(m); if (g.index.count > 24000) { g.computeBoundingSphere(); lods.push({ im: m, near: g, far: coarse(g, .032) }); }
    }
    for (const [name, list] of this.items) for (const src of [protos[name]?.()].flat()) if (src) {
      const im = new THREE.InstancedMesh(src.geometry, src.material, list.length), c = new THREE.Color(); list.forEach(([m, t], i) => { im.setMatrixAt(i, src.matrix ? m.clone().multiply(src.matrix) : m); im.setColorAt(i, c.set(t ?? '#ffffff')); }); im.castShadow = shadow; im.receiveShadow = true; group.add(im);
      const tri = (src.geometry.index?.count ?? src.geometry.attributes.position.count) / 3; if (src.far || tri > 3000) { im.getMatrixAt(0, A); lods.push({ im, r: src.far ? 40 : 24, near: src.geometry, far: src.far ?? coarse(src.geometry, .032 / A.getMaxScaleOnAxis()), at: list.map((_, i) => { im.getMatrixAt(i, A); return new THREE.Vector3().setFromMatrixPosition(A); }) }); } }
    return group;
  }
}

// ---- Солома крупным планом: пучок — две скрещённые пластинки, на каждой нарисованы десятки стеблей
const clump = (() => { const pos = [], nor = [], uv = []; for (const a of [.5, -.95]) { const c = Math.cos(a) * .25, s = Math.sin(a) * .25, P = [[-.5, -s, -c, 0, 0], [.5, -s, -c, 1, 0], [.5, s, c, 1, 1], [-.5, s, c, 0, 1]]; for (const i of [0, 1, 2, 0, 2, 3]) { const p = P[i]; pos.push(p[0], p[1], p[2]); nor.push(0, .97, .24); uv.push(p[3], p[4]); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g; })();
const tones = { straw: ['#ffffff', '#efe6d2', '#fff6e0', '#e2d2b2'], fiber: ['#c8a779', '#b89566', '#d8bb90'], water: ['#9fb9be'] };
export function bits(kind, n) { const m = new THREE.InstancedMesh(kind === 'straw' ? clump : new THREE.IcosahedronGeometry(.5, 0), kind === 'straw' ? material('tufts') : new THREE.MeshStandardMaterial({ roughness: kind === 'water' ? .1 : .85, side: THREE.DoubleSide }), n), c = new THREE.Color(); for (let i = 0; i < n; i++) m.setColorAt(i, c.set(tones[kind][i % tones[kind].length]).multiplyScalar(.8 + rnd(i) * .35)); m.frustumCulled = false; m.receiveShadow = true; return m; }

// Мягкая тень под тем, что движется в помещении: свет ламп рассеянный, резкой тени от него нет
const soft = new Map();
export function contact(l, w, k = .6, b = .42) {
  const id = [l, w, k, b].join(); if (!soft.has(id)) { const n = 64, d = new Uint8Array(n * n * 4), L = l + b * 2, W = w + b * 2;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = Math.abs((i + .5) / n - .5) * L, z = Math.abs((j + .5) / n - .5) * W, r = Math.min(l, w) * .3, o = Math.hypot(Math.max(0, x - l / 2 + r), Math.max(0, z - w / 2 + r)) - r, a = Math.min(1, Math.max(0, (b - o) / b / 1.5)); d.fill(Math.round(255 * a * a * (3 - 2 * a)), (j * n + i) * 4, (j * n + i) * 4 + 4); }
    const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    soft.set(id, [new THREE.PlaneGeometry(L, W).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0b0a08, alphaMap: t, transparent: true, opacity: k, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })]); }
  const m = new THREE.Mesh(...soft.get(id)); m.position.y = .015; m.renderOrder = 4; m.userData.soft = true; return m;
}
// Поток кусочков вдоль ломаной: солома, масса, вода
export function stream(kind, pts, { n, size, speed, jitter = .15, tumble = 1, hug }) {
  const P = pts.map(p => new THREE.Vector3(...p)), len = [0]; for (let i = 1; i < P.length; i++) len.push(len[i - 1] + P[i].distanceTo(P[i - 1]));
  const J = Array.isArray(jitter) ? jitter : [jitter, jitter / 2, jitter], L = len.at(-1), im = bits(kind, n), o = new THREE.Object3D();
  return { mesh: im, zone: P[0].clone().lerp(P.at(-1), .5), update(t) {
    for (let i = 0; i < n; i++) { const d = ((i + rnd(i) * .8) / n * L + t * speed) % L; let k = 1; while (len[k] < d) k++;
      o.position.lerpVectors(P[k - 1], P[k], (d - len[k - 1]) / (len[k] - len[k - 1])); o.position.x += (rnd(i + 5) - .5) * 2 * J[0]; o.position.y += (rnd(i + 9) - .5) * 2 * J[1]; o.position.z += (rnd(i + 13) - .5) * 2 * J[2]; if (hug) { const [y, z, r] = hug, c = o.position.z - z; o.position.y = y + Math.sqrt(Math.max(0, r * r - c * c)) + rnd(i + 9) * .03; }   // слой лежит на барабане
      o.rotation.set(rnd(i + 2) * tumble, rnd(i + 3) * 6.28, (rnd(i + 4) - .5) * tumble); const s = .6 + rnd(i + 21) * .8; if (kind === 'straw') o.scale.setScalar(size[0] * 1.55 * s); else o.scale.set(size[0] * s, size[1], size[2] ?? size[1]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.instanceMatrix.needsUpdate = true; } };
}
// Слой материала на ленте: неровная насыпь, узор едет вместе с лентой
export function bed(name, a, b, w, h, speed) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), nx = Math.ceil(L * 7), nz = 9, g = new THREE.PlaneGeometry(L, w, nx, nz).rotateX(-Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv, m = twin(name); m.vertexColors = false; m.color.multiplyScalar(1.05);
  for (let i = 0; i < p.count; i++) { const u = p.getZ(i) / w * 2; p.setY(i, h * (1 - u * u) * (.75 + rnd(Math.round(p.getX(i) * 9) + Math.round(u * 9) * 71) * .5)); uv.setXY(i, p.getX(i) / scale(name), p.getZ(i) / scale(name)); } g.computeVertexNormals();
  const maps = ['map', 'normalMap', 'roughnessMap'].filter(k => m[k]); for (const k of maps) { const src = m[k]; m[k] = src.clone(); m[k].needsUpdate = false; m[k].userData.src = src; }
  const mesh = new THREE.Mesh(g, m); mesh.position.copy(A).lerp(B, .5); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), B.clone().sub(A).normalize()); if (Math.abs(B.x - A.x) < .01) mesh.rotation.set(0, B.z < A.z ? Math.PI / 2 : -Math.PI / 2, 0); mesh.receiveShadow = true;
  return { mesh, update(t) { for (const k of maps) { if (!m[k].userData.ok && m[k].userData.src.image) { m[k].userData.ok = 1; m[k].needsUpdate = true; } m[k].offset.x = -t * speed / scale(name) % 1; } } };
}
// Плавный шум для неровных поверхностей
export const lumps = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), l = Math.floor(z), S = v => v * v * (3 - 2 * v), f = S(x - i), g = S(y - j), h = S(z - l), q = (a, b, c) => rnd((i + a) * 7.13 + (j + b) * 31.7 + (l + c) * 113.9), L = (a, b, t) => a + (b - a) * t; return L(L(L(q(0, 0, 0), q(1, 0, 0), f), L(q(0, 1, 0), q(1, 1, 0), f), g), L(L(q(0, 0, 1), q(1, 0, 1), f), L(q(0, 1, 1), q(1, 1, 1), f), g), h); };
// Ком сырой массы: брусок с рваной неровной поверхностью
export function lump(w, h, d, { step = .065, amp = .07, seed = 0 } = {}) {
  const b = new THREE.BoxGeometry(w, h, d, ...[w, h, d].map(v => Math.max(2, Math.ceil(v / step)))); b.deleteAttribute('uv'); b.deleteAttribute('normal'); const g = mergeVertices(b), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = 1 - .3 * Math.max(0, Math.abs(x) / w + Math.abs(y) / h - .72), n = (q, k) => (lumps(x * k + q, y * k + seed, z * k) - .5) * 2, m = q => amp * (n(q, 3.1) + .7 * n(q + 9, 8.3) + .55 * n(q + 5, 19)); p.setXYZ(i, x * r + m(1) * .7, y * r + m(31), z + m(61) * (Math.abs(z) > d * .49 ? 1.6 : .3)); }
  g.computeVertexNormals(); return g; }
// Наметённая кучка: рваный край, бугры
export function heap(r, seed = 0) { const A = 44, B = 9, pos = [], idx = []; for (let b = 0; b <= B; b++) for (let a = 0; a < A; a++) { const q = b / B, c = Math.cos(a / A * 6.2832), s = Math.sin(a / A * 6.2832), e = r * (.62 + .75 * lumps(c * 1.3 + seed, s * 1.3 + 7, 2) + .3 * lumps(c * 4.5 + seed, s * 4.5, 9)), x = c * e * q * 1.5, z = s * e * q; pos.push(x, b === B ? -.05 : r * .5 * (1 - q * q) * (.35 + .95 * lumps(x * 6 / r * .4 + seed, 3, z * 6 / r * .4)), z); }
  for (let b = 0; b < B; b++) for (let a = 0; a < A; a++) { const n = (a + 1) % A; idx.push(b * A + a, b * A + n, (b + 1) * A + a, b * A + n, (b + 1) * A + n, (b + 1) * A + a); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
// Слой массы на вращающемся барабане: лежит по дуге, края рваные, рисунок едет вдоль
export function skin(name, x0, x1, y, z, r, half, speed) {
  const L = x1 - x0, nx = Math.ceil(L * 16), nz = 26, g = new THREE.PlaneGeometry(L, 2, nx, nz).rotateX(-Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv, m = twin(name); m.vertexColors = false;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), u = p.getZ(i), side = u < 0 ? 0 : 40, a = u * half * (.72 + .5 * lumps(x * 2.2 + 50, side, 1) + .22 * lumps(x * 7 + 50, side, 4)), t = .02 + .06 * (1 - Math.abs(u) ** 3) * (.35 + .75 * lumps(x * 5 + 50, u * 4 + 20, 7) + .5 * lumps(x * 15 + 50, u * 11 + 20, 3) + .3 * rnd(i)) - (Math.abs(u) > .98 ? .06 : 0) - (Math.abs(x) > L / 2 - .01 ? .06 : 0); p.setXYZ(i, x, Math.cos(a) * (r + t), Math.sin(a) * (r + t)); uv.setXY(i, x / scale(name), a * r / scale(name)); }
  g.computeVertexNormals(); const maps = ['map', 'normalMap', 'roughnessMap'].filter(k => m[k]); for (const k of maps) { const src = m[k]; m[k] = src.clone(); m[k].needsUpdate = false; m[k].userData.src = src; }
  const mesh = new THREE.Mesh(g, m); mesh.position.set((x0 + x1) / 2, y, z); mesh.receiveShadow = true;
  return { mesh, zone: mesh.position.clone(), update(t) { for (const k of maps) { if (!m[k].userData.ok && m[k].userData.src.image) { m[k].userData.ok = 1; m[k].needsUpdate = true; } m[k].offset.x = -t * speed / scale(name) % 1; } } }; }
// Неподвижные пучки соломы: place(o, i) ставит каждый на место, tint(i) даёт оттенок
export function tufts(n, place, tint) { const m = bits('straw', n), o = new THREE.Object3D(), c = new THREE.Color(); for (let i = 0; i < n; i++) { o.rotation.set((rnd(i + 2) - .5) * .7, rnd(i + 3) * 6.283, (rnd(i + 4) - .5) * .5); o.scale.setScalar(.26 + rnd(i + 6) * .22); place(o, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (tint) m.setColorAt(i, c.set(tint(i))); } m.receiveShadow = true; return { mesh: m, update() {}, still: true, cast: true }; }
// Просыпь: лежит на полу тонким слоем, список [x, y, z, размер]
export function litter(spots) { const g = new THREE.PlaneGeometry(1.8, 1.8).rotateX(-Math.PI / 2), m = new THREE.InstancedMesh(g, material('litter'), spots.length), o = new THREE.Object3D(), c = new THREE.Color(); spots.forEach(([x, y, z, s = 1], i) => { o.position.set(x, y + .003 + (i % 12) * .0006, z); o.rotation.y = rnd(i + 31) * 6.283; o.scale.set(s, 1, s * (.75 + rnd(i + 7) * .4)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setScalar(.82 + rnd(i) * .22)); }); m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = 1; return { mesh: m, update() {}, still: true, cast: false }; }
// Пар и дым: мягкие полупрозрачные клубы, всегда лицом к камере
const puff = (() => { const n = 128, d = new Uint8Array(n * n * 4), v = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, h = (a, b) => rnd(a * 7.1 + b * 13.7), s = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g); return (h(i, j) * (1 - s) + h(i + 1, j) * s) * (1 - t) + (h(i, j + 1) * (1 - s) + h(i + 1, j + 1) * s) * t; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * 2 - 1, w = y / n * 2 - 1, r = Math.hypot(u, w), q = v(x / 20, y / 20) * .5 + v(x / 9, y / 9) * .3 + v(x / 4, y / 4) * .2, a = Math.max(0, 1 - r * (1 + .5 * (1 - q))) ** 1.3 * (.35 + q), i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255 * Math.min(1, .72 + .34 * (q * .6 + (w + 1) * .25)); d[i + 3] = 255 * Math.min(1, a); }
  const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
export function steam(at, { n = 22, rise = 5, r = .5, size = 1.2, speed = .12, drift = 1.6, opacity = .4 } = {}) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = n; g.setAttribute('id', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => i)), 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: puff }, t: { value: 0 }, at: { value: new THREE.Vector3(...at) }, a: { value: new THREE.Vector4(rise, r, size, drift) }, k: { value: new THREE.Vector3(speed, opacity, n) } },
    vertexShader: `attribute float id; uniform float t; uniform vec3 at, k; uniform vec4 a; varying vec2 vUv; varying float vA; float h(float n){ return fract(sin(n * 127.1 + 3.7) * 43758.5453); }
      void main(){ float q = fract(id / k.z + h(id) * .04 + t * k.x), g = h(id + 9.) * 6.283; vec3 p = at + vec3(cos(g) * a.y * (.4 + q) + q * q * a.w, pow(q, .8) * a.x, sin(g) * a.y * (.4 + q)); float s = a.z * (.35 + q * 1.7) * (.7 + .6 * h(id + 4.)), r = g + (h(id + 2.) - .5) * t * .5; vec4 v = viewMatrix * vec4(p, 1.);
        vec2 c = position.xy * s; v.xy += vec2(c.x * cos(r) - c.y * sin(r), c.x * sin(r) + c.y * cos(r)); vUv = uv; vA = k.y * smoothstep(0., .12, q) * pow(1. - q, 1.3); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vA; void main(){ vec4 c = texture2D(map, vUv); gl_FragColor = vec4(c.rgb * 1.5, c.a * vA); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; return { mesh, update: t => { m.uniforms.t.value = t; } };
}
