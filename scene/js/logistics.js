// Движение на складе: грузовик привозит солому, погрузчик ставит тюки в штабель и подаёт их на ленту.
// Всё считается от времени t, без накопления: любой момент можно показать отдельным кадром.
import { roadZ, height } from './terrain.js';

export const GATE_X = -27.4, BELT = { x: -16.85, z: 11, y: .87, v: .32, end: -9.9 };
const HALF = Math.PI / 2, FLOOR = .22, DECK = 1.46, H1 = 1.045, REACH = 2.5, STOP = 7.8, AXLE = 3.8, BASE = 7.85;   // ось — от центра грузовика до задней тележки
const COL = { A: -21.4, B: -20.2, C: -19 }, ROW = -3.4;
const ease = k => k * k * (3 - 2 * k), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), dir = h => [Math.cos(h), -Math.sin(h)];
const turnTo = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return a + d; };

// ---- Линия движения: точки с шагом, длина и направление в каждой
export class Path {
  constructor(pts) { this.p = pts; this.s = [0]; for (let i = 1; i < pts.length; i++) this.s.push(this.s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); this.length = this.s.at(-1);
    this.h = pts.map((_, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; return Math.atan2(-(b[1] - a[1]), b[0] - a[0]); }); for (let i = 1; i < this.h.length; i++) this.h[i] = turnTo(this.h[i - 1], this.h[i]);
    this.k = this.h.map((_, i) => { const a = Math.max(0, i - 2), b = Math.min(this.h.length - 1, i + 2); return (this.h[b] - this.h[a]) / Math.max(1e-6, this.s[b] - this.s[a]); }); }
  at(s) { s = clamp(s, 0, this.length); let a = 0, b = this.s.length - 1; while (b - a > 1) { const m = (a + b) >> 1; this.s[m] <= s ? a = m : b = m; } const f = (s - this.s[a]) / Math.max(1e-6, this.s[b] - this.s[a]), L = (u, v) => u + (v - u) * f; return { x: L(this.p[a][0], this.p[b][0]), z: L(this.p[a][1], this.p[b][1]), h: L(this.h[a], this.h[b]), k: L(this.k[a], this.k[b]) }; }
}
export const line = (a, b, step = 1) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); };
export const arcPts = (cx, cz, r, a0, a1) => { const n = Math.max(4, Math.round(Math.abs(a1 - a0) * r / .35)); return Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; }); };
export const join = (...l) => l.reduce((a, b) => a.length && Math.hypot(a.at(-1)[0] - b[0][0], a.at(-1)[1] - b[0][1]) < .05 ? [...a, ...b.slice(1)] : [...a, ...b], []);
// Скорость по пути: на поворотах медленнее, разгон и торможение плавные
export function drive(path, vmax, { acc = 1.1, v0 = null, v1 = null } = {}) {
  const n = Math.ceil(path.length / .5), ds = path.length / n, v = Array.from({ length: n + 1 }, (_, i) => { const q = path.at(i * ds); return Math.min(vmax(q), Math.sqrt(1.5 / Math.max(1e-4, Math.abs(q.k)))); });
  if (v0 !== null) v[0] = v0; if (v1 !== null) v[n] = v1; for (let i = 1; i <= n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * acc * ds)); for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * acc * ds));
  const t = [0]; for (let i = 1; i <= n; i++) t.push(t[i - 1] + 2 * ds / Math.max(.12, v[i] + v[i - 1]));
  return { time: t[n], at(q) { if (q <= 0) return [0, v[0], 0]; if (q >= t[n]) return [path.length, v[n], 0]; let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; t[m] <= q ? a = m : b = m; } const f = (q - t[a]) / (t[b] - t[a]); return [(a + f) * ds, v[a] + (v[b] - v[a]) * f, (v[b] - v[a]) / (t[b] - t[a])]; } };
}

// ---- Грузовик: с трассы по боковой улице за склад, через задние ворота внутрь; пустой выезжает передними
const FAR = -250, road = (x0, x1, e) => { const n = Math.round(Math.abs(x1 - x0) / 2); return Array.from({ length: n + 1 }, (_, i) => { const x = x0 + (x1 - x0) * i / n; return [x, roadZ(x) + e]; }); };
const bend = Array.from({ length: 17 }, (_, i) => [-39.4 - 1.6 * ease(i / 16), -8 - i * 1.125]);          // перед разворотом берёт левее, как настоящий
const inPath = new Path(join(road(FAR, -47.4, 1.7), arcPts(-47.4, 18.7, 8, HALF, 0), line([-39.4, 18.7], [-39.4, -8]), bend, arcPts(-34.2, -26, 6.8, Math.PI, 2 * Math.PI), line([GATE_X, -26], [GATE_X, STOP - AXLE])));
const outPath = new Path(join(line([GATE_X, STOP - AXLE], [GATE_X, 15.3]), arcPts(-35.4, 15.3, 8, 0, HALF), road(-35.4, FAR, -1.7)));
const limit = q => q.x < -52 ? 14 : q.x > -31 && q.z > -27 ? 2.6 : 6.5;
const IN = drive(inPath, limit, { v1: 0 }), OUT = drive(outPath, q => q.x < -45 ? 14 : q.z < 14 ? 2.6 : 5, { v0: 0 });

// ---- Погрузчик: от каждой точки отъезжает назад и подъезжает передом к следующей, как настоящий
const hermite = (a, b, ta, tb) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.25; return new Path(Array.from({ length: 37 }, (_, i) => { const u = i / 36, u2 = u * u, u3 = u2 * u, c = [2 * u3 - 3 * u2 + 1, u3 - 2 * u2 + u, -2 * u3 + 3 * u2, u3 - u2]; return [0, 1].map(j => c[0] * a[j] + c[1] * ta[j] * L + c[2] * b[j] + c[3] * tb[j] * L); })); };
const W = -HALF, NORTH = HALF, WEST = Math.PI, EAST = 0;
const spot = { truck: r => ({ x: GATE_X + REACH, z: STOP - 5.15 + r * 1.28, h: WEST, kind: 'truck' }), stack: c => ({ x: COL[c], z: ROW + REACH, h: NORTH, kind: 'stack' }), belt: { x: BELT.x - REACH, z: BELT.z, h: EAST, kind: 'belt' } };
function via(a, b) {                                             // куда отъехать задом, чтобы развернуться к следующей точке
  switch (a.kind + b.kind) { case 'truckstack': return { x: -21.7 + (b.x + 21.4) * .35, z: Math.min(11.6, a.z + 3.3), h: NORTH }; case 'stacktruck': return { x: -21.4, z: Math.min(11.8, b.z + 3.4), h: NORTH };
    case 'stackbelt': return { x: -23.7, z: 10.9, h: EAST }; case 'stackstack': return { x: (a.x + b.x) / 2, z: a.z + 1.9, h: NORTH }; case 'beltstack': return { x: -23.5, z: 10.2, h: EAST }; default: return { x: -21.8, z: b.z - 3.1, h: W }; }
}
const V = 3.2, minus = v => [-v[0], -v[1]];
function travel(a, b) { const m = via(a, b), back = hermite([a.x, a.z], [m.x, m.z], minus(dir(a.h)), minus(dir(m.h))), fwd = hermite([m.x, m.z], [b.x, b.z], dir(m.h), dir(b.h)), tb = back.length / V + .55, tf = fwd.length / V + .55; return { back, fwd, tb, tf, time: tb + tf + .25 }; }

// Порядок работы за один рейс: P — пара тюков с кузова в штабель, S — один тюк из штабеля на ленту
const PLAN = ['PA', 'PB', 'SB', 'SB', 'PB', 'PA', 'SA', 'SA', 'PB', 'PC', 'SC', 'SC', 'SB', 'SB', 'SB', 'SB', 'SA', 'SA'];
const HOLD = .8, legs = [], bales = Array.from({ length: 12 }, (_, i) => ({ row: i >> 1, level: i & 1 }));   // тюк: место в кузове, затем время каждого шага
let T = 0, unloaded = 0;
{ const piles = { A: [], B: [], C: [] }; let at = spot.belt, t = 0, pair = 5, dist = 0;
  const go = (to, yTo, carry, yFrom) => { const m = travel(at, to); legs.push({ t0: t, t1: t + m.time, ...m, hop: at.kind + to.kind === 'stackstack', carry, yFrom, yTo, dist }); dist += m.fwd.length - m.back.length; t += m.time; at = to; };
  const wait = (y0, y1, carry) => { legs.push({ t0: t, t1: t + HOLD, stay: at, y0, y1, carry, dist }); t += HOLD; };
  const UP = .1, level = (p, base = FLOOR) => base + p * H1; let last = BELT.y;
  for (const [op, c] of PLAN) {
    const p = piles[c];
    if (op === 'P') { const ids = [pair * 2, pair * 2 + 1], y = level(p.length); go(spot.truck(pair), DECK, [], last); wait(DECK, DECK + UP, []); for (const i of ids) bales[i].lift = t; go(spot.stack(c), y + UP, ids, DECK + UP); wait(y + UP, y, ids); ids.forEach((i, j) => Object.assign(bales[i], { put: t, col: c, tier: p.length + j })); p.push(...ids); last = y; pair--; if (pair < 0) unloaded = t; }
    else { const y = level(p.length - 1); go(spot.stack(c), y, [], last); wait(y, y + UP, []); const i = p.pop(); bales[i].take = t; go(spot.belt, BELT.y + UP, [i], y + UP); wait(BELT.y + UP, BELT.y, [i]); bales[i].feed = t; last = BELT.y; }
  }
  T = Math.max(t + .5, unloaded + 3 + OUT.time + IN.time + 6); for (const l of legs) l.dist0 = dist; }
export const CYCLE = T;
const PARK = 0, LEAVE = unloaded + 4, BACK = T - IN.time, SHIFT = IN.time - 9;   // на первой секунде грузовик уже подъезжает к воротам
export const clock = t => t + BACK + SHIFT;                      // время страницы → время рейса (0 — грузовик встал под разгрузку)
const phase = t => { const c = clock(t); return [((c % T) + T) % T, Math.floor(c / T)]; };

const ground = (x, z) => { const e = Math.abs(z) - 16.2; if (x > -32.7 && x < 33.2 && e < 0) return FLOOR; if (Math.abs(x - GATE_X) < 4 && e < 3.4) return FLOOR + (.03 - FLOOR) * e / 3.4; return height(x, z) + .03; };
const rig = (path, s, v, a, loaded) => { const q = path.at(s), [dx, dz] = dir(q.h), yr = ground(q.x, q.z), fx = q.x + dx * BASE, fz = q.z + dz * BASE, yf = ground(fx, fz), pitch = Math.atan2(yf - yr, BASE); return { x: q.x + dx * AXLE, z: q.z + dz * AXLE, y: yr + (yf - yr) * AXLE / BASE, ry: q.h, pitch, squat: clamp(a * .011, -.018, .018), lean: clamp(v * v * q.k * .012, -.03, .03), steer: Math.atan(BASE * q.k), dist: s, v, loaded }; };
export function truckPose(t) { const [p] = phase(t); if (p >= LEAVE && p < LEAVE + OUT.time) { const [s, v, a] = OUT.at(p - LEAVE); return rig(outPath, s, v, a, false); } if (p >= BACK) { const [s, v, a] = IN.at(p - BACK); return rig(inPath, s, v, a, true); } if (p < LEAVE) return { ...rig(inPath, inPath.length, 0, 0, p < 1.5), dist: inPath.length, parked: true }; return { ...rig(outPath, outPath.length, 0, 0, false), away: true }; }
// Ворота поднимаются перед грузовиком и закрываются за ним
const swing = (p, open, close, d = 3.2) => clamp((p - open) / d) - clamp((p - close) / d);
const passIn = (() => { let a = 0, b = 0; for (let q = 0; q < IN.time; q += .1) { const s = IN.at(q)[0], left = inPath.length - s; if (left > 32) a = q; if (left > 11.6) b = q; } return [BACK + a, BACK + b]; })(), passOut = (() => { let b = 0; for (let q = 0; q < OUT.time; q += .1) if (OUT.at(q)[0] < 15) b = q; return b; })();
export function doors(t) { const [p] = phase(t); return { back: clamp(swing(p, passIn[0], T + 1) + swing(p, -9, 2.5)), front: clamp(swing(p, LEAVE - 4.5, LEAVE + passOut + 1)) }; }

const lift = (l, k) => l.hop ? l.yFrom + (l.yTo - l.yFrom) * ease(clamp(k)) : l.yFrom + (.42 - l.yFrom) * ease(clamp((k - .16) / .2)) + (l.yTo - .42) * ease(clamp((k - .52) / .38));
export function loaderPose(t) {
  const [p, n] = phase(t), l = legs.findLast(l => p >= l.t0) ?? legs[0], q = Math.min(p, l.t1) - l.t0; let x, z, h, k = 0, s = 0, y;
  if (l.stay) { ({ x, z, h } = l.stay); y = l.y0 + (l.y1 - l.y0) * ease(q / HOLD); }
  else { const rev = q < l.tb, f = ease(clamp(rev ? q / l.tb : (q - l.tb - .25) / l.tf)), c = rev ? l.back : l.fwd, w = c.at(f * c.length);
    x = w.x; z = w.z; h = rev ? w.h + Math.PI : w.h; k = rev ? -w.k : w.k; s = rev ? -f * c.length : f * c.length - l.back.length; y = lift(l, q / (l.t1 - l.t0)); }
  return { x, z, ry: h, y, steer: k, dist: n * l.dist0 + l.dist + s, carry: p < l.t1 ? l.carry : [] };
}

// Где тюк i в момент t. gen — рейс: 0 — нынешний, 1 — прошлый, его последние тюки ещё едут по ленте
export function balePose(t, i, gen, truck, loader) {
  const [p] = phase(t), b = bales[i], q = p + gen * T, d = (i * 37 % 7 - 3) * .008;
  if (gen === -1) return p < BACK ? null : onTruck(b, truck, d);   // следующий рейс уже в пути
  if (q < b.lift) return onTruck(b, truck, d);
  if (gen === 0 && loader.carry.includes(i)) { const [dx, dz] = dir(loader.ry); return { x: loader.x + dx * REACH, y: loader.y + (loader.carry.length > 1 ? (i & 1) * H1 : 0), z: loader.z + dz * REACH, ry: loader.ry + d }; }
  if (q < b.take) return { x: COL[b.col], y: FLOOR + b.tier * H1, z: ROW, ry: HALF + d };
  if (q < b.feed) return null;
  const x = BELT.x + (q - b.feed) * BELT.v, cut = clamp((x + 1.15 - BELT.end) / 2.3); return cut >= 1 ? null : { x: x - cut * 1.15, y: BELT.y, z: BELT.z, ry: d * (1 - cut), sx: 1 - cut };
}
const onTruck = (b, m, d) => { const lx = -5.15 + b.row * 1.28, [dx, dz] = dir(m.ry); return { x: m.x + dx * lx, y: m.y + DECK - FLOOR + b.level * H1 + lx * Math.sin(m.pitch), z: m.z + dz * lx, ry: m.ry + HALF + d, pitch: m.pitch }; };
export const BALES = bales.length, TIMES = { T, unloaded, LEAVE, BACK, in: IN.time, out: OUT.time, legs };

// ---- Легковые и фургоны: город — мост — трасса. Едут, только когда наш грузовик не на дороге
const north = new Path(join(road(-330, -47.4, 1.7), arcPts(-47.4, 18.7, 8, HALF, 0), line([-39.4, 18.7], [-39.4, -426], 3))), south = new Path(join(line([-42.6, -426], [-42.6, 15.8], 3), arcPts(-50.1, 15.8, 7.5, 0, HALF), road(-50.1, -330, -1.7)));
const through = [1, -1].map(s => new Path(s > 0 ? road(-330, 330, 1.7) : road(330, -330, -1.7)));
const cruise = q => Math.abs(q.z + 0) < 40 && q.x > -62 && q.x < -36 ? 7 : 12;
const RIDES = [[north, [0, 28, 64, 72, 171]], [south, [7, 17, 31, 83, 119]], [through[0], [49, 90, 191]], [through[1], [61, 82, 135]]].flatMap(([path, starts]) => { const d = drive(path, path === north || path === south ? cruise : () => 15); return starts.map(t0 => ({ path, d, t0 })); });
export const RIDE_COUNT = RIDES.length;
export function ridePose(t, i) { const [p] = phase(t), { path, d, t0 } = RIDES[i], u = p - t0; if (u < 0 || u > d.time) return null; const s = d.at(u)[0], q = path.at(s); return { x: q.x, z: q.z, ry: q.h, dist: s, steer: Math.atan(2.6 * q.k) }; }

// ---- Трактор с прессом: ходит кругами по двум валкам
const FIELD = { x0: -81, x1: -69, z0: -6.7, z1: -16.9 }, FR = (FIELD.z0 - FIELD.z1) / 2, FM = (FIELD.z0 + FIELD.z1) / 2;
const lap = new Path(join(line([FIELD.x0, FIELD.z0], [FIELD.x1, FIELD.z0]), arcPts(FIELD.x1, FM, FR, HALF, -HALF), line([FIELD.x1, FIELD.z1], [FIELD.x0, FIELD.z1]), arcPts(FIELD.x0, FM, FR, -HALF, -3 * HALF)));
export function tractorPose(t) { const s = t * 1.6 + 12, at = v => lap.at(((v % lap.length) + lap.length) % lap.length), a = at(s), b = at(s - 4.7), [dx, dz] = dir(a.h), hx = a.x - dx, hz = a.z - dz;   // сцепка в метре за задней осью
  return { x: a.x + dx * .6, z: a.z + dz * .6, ry: a.h, steer: Math.atan(3.15 * a.k), dist: s, bx: hx, bz: hz, bry: Math.atan2(-(hz - b.z), hx - b.x) }; }
