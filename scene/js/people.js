// Работники: 10 человек одной смены и двое дневных сотрудников. Должности и подписи — из stations.json (plant.crew).
// Модели и движения — Microsoft Rocketbox (MIT). Каждый ходит по своему маршруту и делает свою работу.
import * as THREE from '../vendor/three.module.js';
import { coarse, contact } from './kit.js';
import { GLTFLoader } from '../vendor/addons/GLTFLoader.js';
import { clone } from '../vendor/addons/SkeletonUtils.js';
import { texture } from './materials.js';
import { loaderPose } from './logistics.js';

const P = Math.PI, N = P, S = 0, E = P / 2, W = -P / 2;          // куда смотрит: N — к задней стене, S — к зрителю
const F = .22;                                                   // высота пола
// Шаги маршрута: [x, z, поворот, действие, секунд, высота] — остановка; [x, z] — точка пути
const TASKS = {
  lead:     { body: 'Construction_Male_08', cycle: 74, path: [[10.3, 13.9, E, 'talk', 24], [-1.5, 13.9, N, 'check', 10], [4.5, 13.9, N, 'note', 9]] },
  loader:   { body: 'Construction_Male_07' },
  prep1:    { body: 'Construction_Male_04', path: [[-11.3, 12.52, N, 'hands', 16], [-11, 13.9], [-6, 13.8], [-5.3, 11.4, W, 'look', 8], [-6, 13.8], [-11, 13.9]] },
  prep2:    { body: 'Construction_Male_05', path: [[-5.35, 4.2, W, 'hands', 13], [-3.9, 3], [-4, -2.4, W, 'look', 8], [-4, -4.4, W, 'note', 10], [-3.9, 3]] },
  steam:    { body: 'Construction_Male_06', path: [[1.75, -9.6, W, 'check', 12, 3.6], [2.4, -12.4, null, 0, 0, 3.6], [3.9, -12.6, null, 0, 0, 3.6], [7.7, -12.6], [9.4, -11.6], [14.3, -10], [14.3, -7], [12.95, -6.9, N, 'hands', 13], [14.3, -7], [14.3, -10], [9.4, -11.6], [7.7, -12.6], [3.9, -12.6, null, 0, 0, 3.6], [2.4, -12.4, null, 0, 0, 3.6]] },
  sort:     { body: 'Construction_Female_01', path: [[24.3, 7.6, E, 'hands', 12], [21, 7.8, N, 'look', 6], [18.7, 9.4], [18.9, 13], [22, 13.2, N, 'check', 10], [18.9, 13], [18.7, 9.4], [21, 7.9]] },
  panel:    { body: 'Construction_Male_05', sit: [19.9, -7.76, N], tone: '#c9d2dc' },
  fitter:   { body: 'Construction_Male_04', path: [[6.6, -13.95, N, 'table', 18], [8.8, -13.7], [9.6, -9.4], [10.8, -7.15, S, 'crouch', 15], [9.6, -9.4], [8.8, -13.7]] },
  kip:      { body: 'Construction_Male_06', path: [[18.6, -13.88, N, 'hands', 14], [21.6, -13.45, N, 'note', 10]], tone: '#cdd6c8' },
  lab:      { body: 'Medical_Male_01', path: [[27.4, -14.05, N, 'table', 17], [25.7, -12.3], [25.6, -6.4], [28.6, -6.4], [28.7, -7.05, N, 'note', 10], [28.6, -6.4], [25.6, -6.4], [25.7, -12.3]] },
  tech:     { body: 'Construction_Male_07', cycle: 74, path: [[11.25, 13.9, W, 'listen', 24], [15.6, 13.6], [16.2, 11.4, N, 'check', 12], [15.6, 13.6]], tone: '#d8dfe6' },
  safety:   { body: 'Construction_Female_01', path: [[31.6, 11.8, E, 'check', 10], [30.6, 14.1], [20, 14.1, N, 'look', 5], [30.6, 14.1]], tone: '#e6ded2' },
};
const MOVES = g => ({ walk: g + '_walk_neutral_01', talk: 'm_gestic_talk_neutral_01', listen: 'm_gestic_listen_neutral_01', hands: g + '_work_mid', table: g + '_work_table', note: 'm_documents_note', check: g + '_documents_check', look: g + '_idle_look_around_01', crouch: 'm_crouch_idle', sit: 'm_sit_table_idle_neutral_01' });

async function loadMoves() {
  const b = await (await fetch('../assets/people/moves.bin')).arrayBuffer(), h = new DataView(b).getUint32(0, true), list = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, h))), d = new Int16Array(b, 4 + h), out = {};
  for (const c of list) { const times = Float32Array.from({ length: c.n }, (_, i) => Math.min(c.dur, i * c.dur / (c.n - 1))), walk = /walk/.test(c.name);
    out[c.name] = { dur: c.dur, stride: 0, clip: null }; const tracks = c.tracks.filter(x => !/^MotionExtraction/.test(x[0])).map(([name, off, n]) => { const q = /quaternion$/.test(name), z = q ? 4 : 3, v = Float32Array.from(d.subarray(off, off + n * z), x => x / (q ? 32767 : 100));
      if (!q && /^Bip01\./.test(name)) { if (walk) out[c.name].stride = (v.at(-1) - v[2]) / 100; const x0 = v[0], z0 = v[2], L = (v.at(-1) - z0) / Math.max(1, n - 1); for (let i = 0; i < n; i++) if (walk) { v[i * 3 + 2] -= L * i; } }
      return new (q ? THREE.QuaternionKeyframeTrack : THREE.VectorKeyframeTrack)(name, n === 1 ? [0] : times, v); });
    out[c.name].clip = new THREE.AnimationClip(c.name, c.dur, tracks); }
  return out;
}
const ease = k => k * k * (3 - 2 * k), turn = (a, b, k) => { let d = (b - a) % (2 * P); if (d > P) d -= 2 * P; if (d < -P) d += 2 * P; return a + d * k; };

// Куда ложатся кисти и стопы: метры от человека, x — вправо по экрану модели, y — от пола, z — вперёд
const HOLD = {
  loader: { sit: { L: [.17, .78, .56], R: [-.17, .78, .56], l: [.13, .02, .66], r: [-.13, .02, .66], turn: 1 } },
  panel:  { sit: { L: [.13, .87, .47], R: [-.17, .87, .47], type: 1 } },
  prep1:  { hands: { L: [.13, 1.12, .42], R: [-.13, 1.14, .42], press: 1 } },
  prep2:  { hands: { L: [.13, 1.12, .42], R: [-.13, 1.14, .42], press: 1 } },
  steam:  { hands: { L: [.16, 1.2, .42], R: [-.12, 1.36, .43], press: 1 } },
  sort:   { hands: { L: [.17, 1.53, .4], R: [-.17, 1.53, .4], wheel: 1 } },
  kip:    { hands: { L: [.17, 1.25, .37], R: [-.12, 1.4, .37], press: 1 } },
};
const LIMB = { L: ['L_UpperArm', 'L_Forearm', 'L_Hand', [.5, -1, -.35]], R: ['R_UpperArm', 'R_Forearm', 'R_Hand', [-.5, -1, -.35]], l: ['L_Thigh', 'L_Calf', 'L_Foot', [.1, 1, .8]], r: ['R_Thigh', 'R_Calf', 'R_Foot', [-.1, 1, .8]] };
const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), vt = new THREE.Vector3(), vn = new THREE.Vector3(), vp = new THREE.Vector3(), qd = new THREE.Quaternion(), qw = new THREE.Quaternion(), qp = new THREE.Quaternion();
const swing = (bone, from, to, k) => { qd.setFromUnitVectors(from.normalize(), to.normalize()); bone.getWorldQuaternion(qw).premultiply(qd); bone.parent.getWorldQuaternion(qp).invert(); bone.quaternion.slerp(qp.multiply(qw), k); bone.updateWorldMatrix(false, true); };
// Рука или нога из двух звеньев дотягивается до точки, локоть или колено смотрит в сторону pole
function reach([A, B, C, pole], target, g, k, foot) {
  const keep = foot && C.getWorldQuaternion(new THREE.Quaternion()); A.getWorldPosition(va); B.getWorldPosition(vb); C.getWorldPosition(vc); const l1 = va.distanceTo(vb), l2 = vb.distanceTo(vc);
  g.localToWorld(vt.set(...target)); vn.subVectors(vt, va); const d = Math.min(vn.length(), (l1 + l2) * .995); vn.normalize(); vt.copy(va).addScaledVector(vn, d);
  vp.set(...pole).applyQuaternion(g.quaternion); vp.addScaledVector(vn, -vp.dot(vn)).normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  swing(A, vb.clone().sub(va), vn.clone().multiplyScalar(x).addScaledVector(vp, h), k); B.getWorldPosition(vb); C.getWorldPosition(vc); swing(B, vc.sub(vb), vt.sub(vb), k);
  if (keep) { B.getWorldQuaternion(qp).invert(); C.quaternion.copy(qp.multiply(keep)); }
}

export async function createPeople(data, live, scene) {
  const crew = data.plant.crew.scene, L = new GLTFLoader(), names = [...new Set(crew.map(c => TASKS[c.id].body))], bodies = {};
  const [moves] = await Promise.all([loadMoves(), ...names.map(async n => { bodies[n] = (await L.loadAsync(`../assets/people/${n}.glb`)).scene; })]);
  const mats = new Map(), skin = (body, part, tone) => { const id = body + part + tone; if (!mats.has(id)) { const f = `../people/${body}_${part}`, m = new THREE.MeshStandardMaterial({ map: texture(f + '.webp', true), roughness: part === 'helmet' ? .35 : part === 'head' ? .62 : .82, envMapIntensity: .9 }); if (part === 'body') { m.normalMap = texture(f + '_n.webp'); if (tone) m.color.set(tone); } if (part === 'opacity') { m.alphaTest = .4; m.side = THREE.DoubleSide; } m.map.flipY = true; mats.set(id, m); } return mats.get(id); };
  const root = new THREE.Group(); root.name = 'people'; scene.add(root);
  const board = new THREE.Group(); { const a = new THREE.Mesh(new THREE.BoxGeometry(23, 32, .6), new THREE.MeshStandardMaterial({ color: '#7a5b3c', roughness: .7 })), b = new THREE.Mesh(new THREE.BoxGeometry(20.5, 28.5, .7), new THREE.MeshStandardMaterial({ color: '#f4f3ee', roughness: .9 })); b.position.set(0, -1, .1); board.add(a, b); }
  const wrap = document.getElementById('crew');

  const list = crew.map((c, idx) => {
    const T = TASKS[c.id], man = clone(bodies[T.body]), g = new THREE.Group(), skins = []; man.scale.setScalar(.01); if (c.id !== 'loader') g.add(contact(.72, .62, .8, .44)); g.add(man); root.add(g); let hand; const bone = {};
    let bones = null; man.traverse(m => { if (m.isSkinnedMesh) { const k = m.skeleton; if (bones && bones.bones.length === k.bones.length && bones.bones.every((b, i) => b === k.bones[i] && bones.boneInverses[i].equals(k.boneInverses[i]))) m.skeleton = bones; else bones ??= k; }   // один скелет на человека, а не на каждую часть одежды
      if (m.isMesh) { m.material = [m.material].flat().map(x => skin(T.body, x.name, T.tone ?? '')); if (m.material.length === 1) m.material = m.material[0]; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.layers.enable(4); skins.push([m, m.geometry, m.geometry.userData.far ??= coarse(m.geometry, 3.4)]); } if (m.name === 'Bip01_L_Hand') hand = m; bone[m.name.replace('Bip01_', '')] = m; });
    const limbs = Object.fromEntries(Object.entries(HOLD[c.id] ? LIMB : {}).map(([k, [a, b, d, p]]) => [k, [bone[a], bone[b], bone[d], p]])), moved = Object.values(limbs).flatMap(l => l.slice(0, 3)).map(b => [b, b.quaternion.clone()]);
    const kit = board.clone(); if (hand) { hand.add(kit); kit.position.set(9, 2, 6); kit.rotation.set(1.35, .15, 1.5); } kit.traverse(m => { m.castShadow = true; m.layers.enable(4); });
    const mixer = new THREE.AnimationMixer(man), M = MOVES(T.body.includes('Female') ? 'f' : 'm'), acts = {}, act = n => acts[n] ??= (a => { a.play(); a.setEffectiveWeight(0); return a; })(mixer.clipAction(moves[M[n]].clip));
    // Маршрут превращаем в расписание: идёт — стоит и работает — идёт дальше
    const seg = []; let total = 0;
    if (T.path) { const Q = T.path, w = moves[M.walk], v = w.stride / w.dur; let ry = Q[0][2];
      Q.forEach((p, i) => { const y = p[5] ?? F, stop = !!p[3]; if (stop) { seg.push({ t0: total, t1: total += p[4], a: p[3], p: [p[0], y, p[1]], r0: ry, r1: p[2] }); ry = p[2]; }
        const n = Q[(i + 1) % Q.length], ny = n[5] ?? F, d = Math.hypot(n[0] - p[0], ny - y, n[1] - p[1]), r = Math.atan2(n[0] - p[0], n[1] - p[1]); seg.push({ t0: total, t1: total += d / v, a: 'walk', p: [p[0], y, p[1]], q: [n[0], ny, n[1]], r0: ry, r1: r }); ry = r; });
      if (T.cycle > total) { const s = seg.findLast(s => s.a !== 'walk'), i = seg.indexOf(s), add = T.cycle - total; s.t1 += add; for (const x of seg.slice(i + 1)) { x.t0 += add; x.t1 += add; } total = T.cycle; } }
    const label = document.createElement('div'); label.className = 'person'; label.textContent = c.title; wrap.append(label);
    return { skins, limbs, moved, c, T, g, mixer, act, acts, seg, total, kit, label, M, off: T.cycle ? 0 : idx * 7.3, tall: T.sit || c.id === 'loader' ? 1.55 : 1.95, h: 1.9 };
  });

  const V = new THREE.Vector3(), eye = new THREE.Frustum(), pv = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 5); let seen = null;
  function pose(m, t) {
    const w = {}, put = (n, k, time) => { const a = m.act(n), d = moves[m.M[n]].dur; w[n] = (w[n] ?? 0) + k; if (n === 'walk') a.time = time % d; else { const u = time % (2 * d); a.time = Math.min(d * .9999, u > d ? 2 * d - u : u); } };
    if (m.c.id === 'loader') { const p = loaderPose(t), c = Math.cos(p.ry), s = Math.sin(p.ry); m.g.position.set(p.x - .3 * c, .22 + .62, p.z + .3 * s); m.g.rotation.y = p.ry + P / 2; put('sit', 1, t); m.h = 1.35; }
    else if (m.T.sit) { m.g.position.set(m.T.sit[0], F, m.T.sit[1]); m.g.rotation.y = m.T.sit[2]; put('sit', 1, t); m.h = 1.4; }
    else {
      const s = (t + m.off) % m.total, i = m.seg.findIndex(x => s < x.t1), x = m.seg[i], u = s - x.t0, k = u / (x.t1 - x.t0), prev = m.seg[(i + m.seg.length - 1) % m.seg.length];
      x.q ? m.g.position.set(...x.p).lerp(V.set(...x.q), k) : m.g.position.set(...x.p); m.g.rotation.y = turn(x.r0, x.r1, ease(Math.min(1, u / .55)));
      const f = prev.a === x.a ? 1 : ease(Math.min(1, u / .45)), clock = x.a === 'walk' ? s : u; put(x.a, f, clock); if (f < 1) put(prev.a, 1 - f, prev.a === 'walk' ? s : prev.t1 - prev.t0);
      m.h += ((x.a === 'crouch' ? 1.35 : 1.95) - m.h) * .1; m.kit.visible = x.a === 'note' || x.a === 'check';
    }
    if (m.T.sit || m.c.id === 'loader') m.kit.visible = false;
    for (const n in m.acts) m.acts[n].setEffectiveWeight(w[n] ?? 0); for (const [b, q] of m.moved) b.quaternion.copy(q);
    m.mixer.update(0); for (const e of m.moved) e[1].copy(e[0].quaternion);
    for (const n in HOLD[m.c.id] ?? {}) if (w[n] > .01) { const H = HOLD[m.c.id][n]; m.g.updateWorldMatrix(true, true);
      for (const s of ['L', 'R', 'l', 'r']) if (H[s]) { const p = [...H[s]], a = t * 1.9 + (s === 'R' ? 2 : 0);
        if (H.press && s === 'R') { p[2] += Math.max(0, Math.sin(a)) * .035; p[0] += Math.round(Math.sin(t * .37) * 1.4) * .05; } if (H.type) { p[1] += Math.max(0, Math.sin(t * 9 + (s === 'R' ? 1.7 : 0))) * .012; p[0] += Math.sin(t * 1.3 + a) * .03; } if (H.wheel) { const u = Math.sin(t * 1.4) * .5, c = Math.cos(u), d = Math.sin(u), z = p[2] - .6; p[2] = .6 + z * c + p[0] * d; p[0] = p[0] * c - z * d; } if (H.turn && s === s.toUpperCase()) p[1] += Math.sin(t * .8) * .04 * (s === 'L' ? 1 : -1);
        reach(m.limbs[s], p, m.g, w[n], s === 'l' || s === 'r'); } }
  }
  return {
    list, root,
    update(t, cam) { if (!root.visible) return; if (cam) eye.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const m of list) { pose(m, t); ball.center.copy(m.g.position); m.g.visible = eye.intersectsSphere(ball); const far = cam && cam.position.distanceTo(m.g.position) > 38; for (const [s, a, b] of m.skins) s.geometry = far ? b : a; } },
    visible(v) { root.visible = v; },
    // Подписи должностей: рядом с человеком. На общем виде уступают место меткам этапов
    labels(cam, current, hidden, blocked, keep) {
      const jump = seen !== current; seen = current; const over = current === 'overview', busy = [...document.querySelectorAll(over ? '.pin, #intro, #note, #bar' : '.part, #note, #bar')].filter(n => n.style.visibility !== 'hidden').map(n => n.getBoundingClientRect()).filter(r => r.width), card = document.getElementById('card'), eyes = over && keep ? busy.push(keep()) : 0, lim = !over && innerWidth >= 820 ? card.offsetLeft - 8 : innerWidth;
      if (wrap.dataset.w !== String(innerWidth)) { wrap.dataset.w = innerWidth; for (const m of list) { m.label.dataset.s = 'full'; m.w = m.label.offsetWidth; m.hh = m.label.offsetHeight; } }   // ширину меряем у полной подписи, не у точки
      const items = list.map(m => { V.copy(m.g.position); V.y += m.h + .12; const d = V.distanceTo(cam.position); V.project(cam); return { m, d, in: hidden?.(m.g.position) || blocked?.(cam.position, m.g.position, m.h), x: (V.x + 1) / 2 * innerWidth, y: (1 - V.y) / 2 * innerHeight, z: V.z }; }).sort((a, b) => a.d - b.d);
      for (const { m, d, in: shut, x: px, y, z } of items) { const n = m.label, twin = over && busy.names?.has(m.c.title), w = m.w, h = m.hh, pad = over ? 9 : 3, fit = Math.min(lim - w / 2 - 6, Math.max(w / 2 + 6, px)), x = Math.abs(fit - px) < w / 2 - 12 ? fit : px, out = shut || z > 1 || px < 0 || px > lim || y < 20 || y > innerHeight - 10 || (!over && d > (innerWidth < 820 ? 120 : 62));
        const r = { left: x - w / 2 - pad, right: x + w / 2 + pad, top: y - h - 6 - pad, bottom: y - 1 + pad }, inside = busy.some(b => b.left - 6 < x && b.right + 6 > x && b.top - 6 < y && b.bottom + 6 > y - 14), hit = twin || busy.some(b => b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top) || r.right > lim || r.left < 0, small = over && innerWidth < 1100;
        const want = out || small || (hit && inside) ? 'off' : hit ? 'dot' : 'full', now = performance.now(); if (want !== m.want) { m.want = want; m.since = now; } if (!m.state || jump || now - m.since > 220 || want === 'off') m.state = want;
        n.dataset.s = m.state; n.style.setProperty('--tip', (m.state === 'dot' ? 0 : px - x).toFixed(1) + 'px'); n.style.transform = `translate(${(m.state === 'dot' ? px : x).toFixed(1)}px, ${(y - 6).toFixed(1)}px) translate(-50%, -100%)`; if (m.state === 'full' && want === 'full') { busy.push(r); (busy.names ??= new Set()).add(m.c.title); } }
    },
  };
}
