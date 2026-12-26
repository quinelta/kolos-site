import * as THREE from '../vendor/three.module.js';
import { HDRLoader } from '../vendor/addons/HDRLoader.js';
import { Pipeline } from './render.js';
import { texturesReady } from './materials.js';
import { loadProps } from './props.js';
import { Kit } from './kit.js';
import { createLandscape, SKY_ROT } from './landscape.js';
import { createPlant, STATIONS, SOLIDS } from './plant.js';
import { inside } from './building.js';
import { createPeople } from './people.js';
import { createUI } from './ui.js';
import { createOrbit } from './orbit.js';

const q = new URLSearchParams(location.search);
const frozen = q.has('t') ? Number(q.get('t')) : null;            // ?t=2 — застывший кадр
const phone = matchMedia('(pointer: coarse)').matches || innerWidth < 820;
const data = await (await fetch('../data/stations.json')).json();

const scene = new THREE.Scene(), live = [], kit = new Kit(), SUN = new THREE.Vector3(-150, 156, 92);
await loadProps();
createLandscape(kit, live, SUN); const house = createPlant(kit, live);
const people = await createPeople(data, live, scene);
const STILL = 3, MOVE = 4, LAMP = 5;                             // слои теней: неподвижное считается один раз, живое — каждый кадр, от ламп — один раз
const layer = (o, n, cast) => o.traverse(m => { if (m.isMesh) { m.layers.enable(n); if (cast !== undefined) m.castShadow = cast && !m.userData.soft; } });
const world = kit.build(); layer(world, STILL); layer(world, LAMP); scene.add(world);
for (const l of live) { layer(l.mesh, l.still ? STILL : MOVE, l.panel ? undefined : !!l.cast); if (!l.mesh.isGroup) l.mesh.receiveShadow = l.mesh.receiveShadow || !!l.still; if (l.flat) l.mesh.receiveShadow = false; if (!l.mesh.parent) scene.add(l.mesh); }
world.traverse(m => { m.matrixAutoUpdate = false; });

const sun = new THREE.DirectionalLight(0xffedd0, 10.5), sun2 = new THREE.DirectionalLight(0x000000, 0);
const shadow = (l, n, size, box) => { l.position.copy(SUN); l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.camera.layers.set(n); Object.assign(l.shadow.camera, { near: 20, far: 460, ...box }); l.shadow.bias = -.0006; l.shadow.normalBias = .05; l.shadow.radius = 1.4; scene.add(l, l.target); };
shadow(sun, STILL, phone ? 2048 : 4096, { left: -115, right: 105, top: 62, bottom: -52 }); shadow(sun2, MOVE, phone ? 1024 : 2048, { left: -58, right: 62, top: 32, bottom: -28 });
sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true; sun.target.position.set(-5, 0, 0); sun2.target.position.set(0, 0, 0); sun.position.add(sun.target.position);

// Лампы под крышей: ровный свет сверху и мягкие тени под машинами
const lamp = new THREE.DirectionalLight(0xffe9cc, 3.1); shadow(lamp, LAMP, phone ? 1024 : 2048, { left: -34, right: 34, top: 17, bottom: -17 }); lamp.position.set(0, 40, 5); lamp.target.position.set(.2, 0, 0); Object.assign(lamp.shadow.camera, { near: 32.8, far: 42 }); lamp.shadow.radius = 4; lamp.shadow.bias = -.002; lamp.shadow.autoUpdate = false; lamp.shadow.needsUpdate = true;

const canvas = document.getElementById('scene');
const pipe = new Pipeline(canvas, { haze: '#c9dbef', sunDir: SUN.clone().normalize(), exposure: 1.02 }); pipe.renderer.localClippingEnabled = true;
{ const t = await new HDRLoader().loadAsync('../assets/sky/env.hdr'); t.mapping = THREE.EquirectangularReflectionMapping; const g = new THREE.PMREMGenerator(pipe.renderer); scene.environment = g.fromEquirectangular(t).texture; scene.environmentRotation.y = SKY_ROT; scene.environmentIntensity = 1.35; g.dispose(); t.dispose(); }
scene.add(new THREE.HemisphereLight(0xdfe9f7, 0xb7a98c, .8));   // свет, отражённый от пола и земли
const cam = new THREE.PerspectiveCamera(34, 16 / 9, .5, 1700);

// ---- Камера
const view = { target: new THREE.Vector3(), from: new THREE.Vector3(), shift: 0, lift: 0 };
let tick = 0, W = 0, H = 0, current = 'overview', flight = null, shot = null, free = false, slow = false, clock = 0;   // shot — чистый кадр для слайда
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
function goal(id) {
  const base = STATIONS[id], portrait = innerWidth < 820 && innerHeight > innerWidth, s = portrait && base.phone ? { ...base, ...base.phone } : base, a = innerWidth / innerHeight, narrow = innerWidth < 820;
  const zoom = portrait && base.phone ? Math.max(1, .5 / a) : id === 'overview' ? Math.max(1, Math.pow(1.7 / a, .8)) : narrow ? Math.max(1, 1.15 / a) : 1.12 * Math.max(1, Math.pow(1.45 / a, .85));
  return { target: new THREE.Vector3(...s.target), from: new THREE.Vector3(...s.from).multiplyScalar(zoom),
    shift: id === 'overview' || narrow ? 0 : .15, lift: id === 'overview' ? (portrait ? -.17 : -.1) : narrow ? .22 : .02 };
}
function place() {
  cam.position.copy(view.target).add(view.from); cam.lookAt(view.target); cam.aspect = innerWidth / innerHeight; const far = view.from.length(); cam.near = Math.max(.3, far * .04); cam.far = 1720;
  cam.setViewOffset(1000 * cam.aspect, 1000, view.shift * 1000 * cam.aspect, view.lift * 1000, 1000 * cam.aspect, 1000); cam.updateMatrixWorld();
}
// Разрешение подстраивается: если кадры идут медленно, картинка считается чуть мельче
let quality = Number(q.get('q')) || (phone ? .75 : 1), brisk = .62; const auto = !q.has('q') && frozen === null;
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2), ow = Math.round(innerWidth * dpr), oh = Math.round(innerHeight * dpr), h = Math.round(shot ? shot.rows ?? oh : Math.min(oh, 1080) * (frozen !== null ? 1 : slow ? quality * brisk : quality)), w = Math.round(h * ow / oh);
  if (w !== W || h !== H || canvas.width !== ow || canvas.height !== oh) { W = w; H = h; pipe.resize(W, H, ow, oh); }
  if (!flight && !shot && !free) Object.assign(view, goal(current)); place();
}
export function select(id, jump = false) {
  current = id; free = false; orbit.stop(); if (id !== 'overview') whole(false); const to = goal(id);
  if (jump || reduced.matches || frozen !== null) { flight = null; Object.assign(view, to); }
  else flight = { a: { target: view.target.clone(), from: view.from.clone(), shift: view.shift, lift: view.lift }, b: to, t0: performance.now(), ms: 1100 };   // новый клик подхватывает полёт с текущей точки
  slow = !!flight; resize(); ui.show(id); const u = new URL(location); u.searchParams.set('shot', id); history.replaceState(null, '', u);
}
const ui = createUI(data, STATIONS, select, { turn: a => orbit.turn(a), zoom: f => orbit.zoom(f), whole: v => whole(v) });
function whole(v) { house.whole = v; ui.whole(v); redraw(); }

// ---- Клик по зданию или машине
const hits = Object.entries(STATIONS).filter(([, s]) => s.box).map(([id, s]) => ({ id, box: new THREE.Box3(new THREE.Vector3(...s.box[0]), new THREE.Vector3(...s.box[1])) }));
const ray = new THREE.Raycaster(), p = new THREE.Vector2(), tmp = new THREE.Vector3();
const pick = e => { p.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(p, cam); let best = null, dist = 1e9;
  for (const h of hits) if (ray.ray.intersectBox(h.box, tmp)) { const d = tmp.distanceTo(ray.ray.origin); if (d < dist) { dist = d; best = h.id; } } return best; };
canvas.addEventListener('pointerleave', () => ui.hover(null));
const still = frozen !== null || reduced.matches, redraw = () => { if (still && window.__ready) requestAnimationFrame(() => draw(frozen ?? 2)); };
const orbit = createOrbit(canvas, cam, view, { over: document.getElementById('pins'),
  start() { flight = null; free = true; slow = !still; ui.hover(null); ui.used(); resize(); if (still) { const go = () => { draw(frozen ?? 2); if (orbit.held) requestAnimationFrame(go); }; requestAnimationFrame(go); } },
  click(e) { const id = pick(e); if (id) select(id); },
  hover(e) { if (e.pointerType === 'touch') return; const id = pick(e); canvas.style.cursor = id && id !== current ? 'pointer' : ''; ui.hover(id); } });

const AREA = new THREE.Box3(new THREE.Vector3(-34, 0, -18), new THREE.Vector3(52, 10, 18));   // издалека мелкие детали рисуются проще
const split = { still: [world, ...live.filter(l => l.still).map(l => l.mesh)], moving: [people.root, ...live.filter(l => !l.still).map(l => l.mesh)], sun, sun2 };
// Голова человека за крупным станком, стеной или штабелем: отрезок от камеры до неё пересекает коробку
const walls = SOLIDS.map(b => new THREE.Box3(new THREE.Vector3(b[0], b[1], b[2]), new THREE.Vector3(b[3], b[4], b[5]))), sight = new THREE.Ray(), hitP = new THREE.Vector3();
const blocked = (eye, foot, h) => { sight.origin.copy(eye); sight.direction.copy(foot).setY(foot.y + h - .15).sub(eye); const d = sight.direction.length(); sight.direction.divideScalar(d); return walls.some(b => sight.intersectBox(b, hitP) && hitP.distanceTo(eye) < d - .1); };
// Окно пропарочной камеры на экране: подписи людей его не закрывают
const chamber = () => { const r = { left: 1e9, right: -1e9, top: 1e9, bottom: -1e9 }; for (const x of [-3.6, .4]) for (const y of [3.9, 7.5]) { tmp.set(x, y, -7.7).project(cam); const u = (tmp.x + 1) / 2 * innerWidth, v = (1 - tmp.y) / 2 * innerHeight; r.left = Math.min(r.left, u); r.right = Math.max(r.right, u); r.top = Math.min(r.top, v); r.bottom = Math.max(r.bottom, v); } return r; };
function draw(t) {
  if (flight) { const k = Math.min(1, (performance.now() - flight.t0) / flight.ms), e = k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2, { a, b } = flight;
    view.target.lerpVectors(a.target, b.target, e); view.from.lerpVectors(a.from, b.from, e); view.shift = a.shift + (b.shift - a.shift) * e; view.lift = a.lift + (b.lift - a.lift) * e; if (k === 1) flight = null; }
  const now = performance.now(), dt = Math.min(.1, (now - clock) / 1000), ride = orbit.update(dt, still); clock = now; place(); house.focus = shot ? !!shot.focus : current !== 'overview'; const shift = house.update(cam, dt, still || !!shot), go = !!flight || ride || shift; if (go !== slow && !still && !shot) { slow = go; resize(); } if (still || shot) pipe.key = [];
  pipe.focus = Math.max(12, view.from.length()); for (const l of live) { if (l.near) { const [x, y, z, r] = l.near; l.mesh.visible = cam.position.distanceTo(tmp.set(x, y, z)) < r; } if (l.zone && !shot) { const near = cam.position.distanceTo(l.zone) < 75; if (!near && l.mesh.userData.ok) continue; l.mesh.userData.ok = 1; } l.update(t, cam); } people.update(t, cam);
  const close = AREA.distanceToPoint(cam.position) < 42; for (const l of world.userData.lods) l.im.geometry = (l.at ? l.at.some(p => p.distanceTo(cam.position) < l.r) : close) ? l.near : l.far;
  if (frozen === null && !shot) { sun2.shadow.autoUpdate = false; sun2.shadow.needsUpdate = !go && (tick ^= 1) === 1; }   // тени людей — через кадр, на глаз не видно
  pipe.render(scene, cam, t, go ? null : split);
  ui.pins(point => { tmp.set(...point).project(cam); return [(tmp.x + 1) / 2 * innerWidth, (1 - tmp.y) / 2 * innerHeight, tmp.z > 1]; }, free); people.labels(cam, current, house.whole && !inside(cam.position) ? inside : null, blocked, chamber);
}
addEventListener('resize', () => { resize(); if (frozen !== null) draw(frozen); });
await Promise.all([400, 600].map(w => document.fonts.load(`${w} 20px "Golos Text"`, 'Аa1₽²'))); await document.fonts.ready; await texturesReady();
pipe.renderer.setRenderTarget(pipe.lit); await pipe.renderer.compileAsync(scene, cam); pipe.renderer.setRenderTarget(null);   // шейдеры собираются разом, а не по одному
const start = q.get('shot'); select(STATIONS[start] ? start : 'overview', true); resize();
if (frozen === null) for (const id of ['refining', 'control-lab', 'harvest', 'overview']) { select(id, true); draw(.1); }   // прогрев: первый перелёт без рывков
select(STATIONS[start] ? start : 'overview', true);
if (frozen !== null) { window.__redraw = () => draw(frozen); addEventListener('click', () => draw(frozen)); draw(frozen); }
else if (reduced.matches) { draw(2); addEventListener('click', () => requestAnimationFrame(() => draw(2))); }
else { if (!STATIONS[start] || start === 'overview') { house.whole = true; for (const q of house.panels) { q.k = 0; q.want = 0; } setTimeout(() => { if (current === 'overview' && ui.pressed() === false) house.whole = false; }, 1900); }   // сначала здание целиком, потом крыша и ближняя стена открывают цех
  let last = 0, sum = 0, n = 0; pipe.renderer.setAnimationLoop(ms => { draw(ms / 1000); const d = ms - last; last = ms; if (d > 200 || !auto) return; sum += d; if (++n === 40) { const a = sum / n; sum = n = 0; const old = quality; if (slow) { brisk = Math.min(.7, Math.max(.4, brisk * (a > 48 ? .9 : a < 28 ? 1.06 : 1))); return; } if (a > 42) quality = Math.max(phone ? .5 : .66, quality * .85); else if (a < 20 && quality < 1) quality = Math.min(1, quality * 1.06); if (Math.abs(old - quality) > .02 && !slow) resize(); } }); }
// Кадр без интерфейса: камера задаётся явно, назад возвращаются экранные точки для подписей
window.__frame = (o, points = []) => {
  shot = o; flight = null; house.whole = !!o.whole; document.body.dataset.clean = ''; Object.assign(view, { target: new THREE.Vector3(...o.target), from: new THREE.Vector3(...o.from), shift: o.shift ?? 0, lift: o.lift ?? 0 });
  for (const l of live) l.mesh.visible = !o.hide?.includes(l.mesh.name || '-'); sun.shadow.needsUpdate = true; people.visible(!o.hide?.includes('people'));
  pipe.key = []; resize(); draw(o.t ?? frozen ?? 8); return points.map(q => { tmp.set(...q).project(cam); return [Math.round((tmp.x + 1) / 2 * innerWidth), Math.round((1 - tmp.y) / 2 * innerHeight)]; });
};
window.__stats = () => ({ triangles: pipe.triangles, calls: pipe.calls, size: [W, H], quality }); window.__select = select; window.__ready = true; document.getElementById('load')?.remove();
if (q.has('q')) window.__dbg = { THREE, scene, pipe, cam, live, people, house, orbit, view };
