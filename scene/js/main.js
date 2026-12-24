import * as THREE from '../vendor/three.module.js';
import { PixelPipeline } from './pixel-pipeline.js';
import { Kit } from './kit.js';
import { createLandscape } from './landscape.js';
import { createPlant, STATIONS } from './plant.js';
import { createUI } from './ui.js';

const q = new URLSearchParams(location.search);
const frozen = q.has('t') ? Number(q.get('t')) : null;            // ?t=2 — застывший кадр
const css = getComputedStyle(document.documentElement);
const C = {};
for (const n of ['sky-top', 'sky-low', 'cloud', 'grass', 'grass-dark', 'tree', 'tree-light', 'field', 'field-dark', 'road', 'river', 'stubble', 'crop-green', 'soil', 'sand', 'pavement', 'floor', 'floor-line', 'wall', 'wall-shade', 'factory', 'roof', 'glass',
  'machine', 'machine-dark', 'metal', 'metal-dark', 'steel', 'accent', 'straw', 'fiber', 'steam', 'water', 'board', 'panel', 'outline'])
  C[n.replace(/-(.)/g, (_, c) => c.toUpperCase())] = css.getPropertyValue('--' + n).trim();

const data = await (await fetch(new URL('../../data/stations.json', import.meta.url))).json();

const scene = new THREE.Scene(); scene.background = new THREE.Color(C.skyLow); scene.fog = new THREE.Fog(C.skyLow, 130, 1500);
const live = [], kit = new Kit(C);
createLandscape(C, kit, live); createPlant(C, kit, live);
const world = kit.build(); scene.add(world);
for (const l of live) { l.mesh.castShadow = !!l.cast; l.mesh.receiveShadow = !l.mesh.isInstancedMesh || !!l.cast; scene.add(l.mesh); }

scene.add(new THREE.HemisphereLight(0xe2eefa, 0xe8dabd, 2.3));
const sun = new THREE.DirectionalLight(0xffecd0, 2.3); sun.position.set(-150, 156, 92); sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0008; sun.shadow.normalBias = .06; sun.shadow.radius = 1.6; Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 110, bottom: -80, near: 20, far: 460 });
scene.add(sun, sun.target);

const canvas = document.getElementById('scene');
const pipe = new PixelPipeline(canvas, { outline: C.outline });
pipe.renderer.shadowMap.autoUpdate = false; pipe.renderer.shadowMap.needsUpdate = true;    // тени неподвижны, считаем один раз
const cam = new THREE.PerspectiveCamera(34, 16 / 9, 2, 1700); cam.layers.enable(1);

// ---- Камера
const view = { target: new THREE.Vector3(), from: new THREE.Vector3(), shift: 0, lift: 0 };
let W = 0, H = 0, current = 'overview', flight = null, shot = null;   // shot — чистый кадр для слайда
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
function goal(id) {
  const base = STATIONS[id], portrait = innerWidth < 820 && innerHeight > innerWidth, s = portrait && base.phone ? { ...base, ...base.phone } : base, a = innerWidth / innerHeight, narrow = innerWidth < 820;
  const zoom = portrait && base.phone ? Math.max(1, .5 / a) : id === 'overview' ? Math.max(1, Math.pow(1.7 / a, .8)) : narrow ? Math.max(1, 1.15 / a) : 1.12;
  return { target: new THREE.Vector3(...s.target), from: new THREE.Vector3(...s.from).multiplyScalar(zoom),
    shift: id === 'overview' || narrow ? 0 : .15, lift: id === 'overview' ? (portrait ? -.17 : -.15) : narrow ? .22 : .02 };
}
function place() {
  cam.position.copy(view.target).add(view.from); cam.lookAt(view.target); cam.aspect = innerWidth / innerHeight; const far = view.from.length(); scene.fog.near = far + (innerWidth < 820 ? 110 : 45); scene.fog.far = far + 980;
  cam.setViewOffset(1000 * cam.aspect, 1000, view.shift * 1000 * cam.aspect, view.lift * 1000, 1000 * cam.aspect, 1000); cam.updateMatrixWorld();
}
function resize() {
  // Размер пикселя: в общем виде мельче, чем вблизи машины
  const dpr = Math.min(devicePixelRatio || 1, 2), ow = Math.round(innerWidth * dpr), oh = Math.round(innerHeight * dpr), h = Math.min(oh, shot ? shot.rows : innerWidth < 820 ? 600 : current === 'overview' ? 720 : 540), w = Math.round(h * ow / oh);
  if (w !== W || h !== H || canvas.width !== ow || canvas.height !== oh) { W = w; H = h; pipe.resize(W, H, ow, oh); }
  if (!flight && !shot) Object.assign(view, goal(current)); place();
}
export function select(id, jump = false) {
  current = id; const to = goal(id);
  if (jump || reduced.matches || frozen !== null) { flight = null; Object.assign(view, to); }
  else flight = { a: { target: view.target.clone(), from: view.from.clone(), shift: view.shift, lift: view.lift }, b: to, t0: performance.now(), ms: 1100 };   // новый клик подхватывает полёт с текущей точки
  resize(); ui.show(id); const u = new URL(location); u.searchParams.set('shot', id); try { history.replaceState(null, '', u); } catch {}   // в опубликованной версии адрес может быть закрыт для изменений
}
const ui = createUI(data, STATIONS, select);

// ---- Клик по зданию или машине
const hits = Object.entries(STATIONS).filter(([, s]) => s.box).map(([id, s]) => ({ id, box: new THREE.Box3(new THREE.Vector3(...s.box[0]), new THREE.Vector3(...s.box[1])) }));
const ray = new THREE.Raycaster(), p = new THREE.Vector2(), tmp = new THREE.Vector3();
const pick = e => { p.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(p, cam); let best = null, dist = 1e9;
  for (const h of hits) if (ray.ray.intersectBox(h.box, tmp)) { const d = tmp.distanceTo(ray.ray.origin); if (d < dist) { dist = d; best = h.id; } } return best; };
canvas.addEventListener('pointermove', e => { const id = pick(e); canvas.style.cursor = id && id !== current ? 'pointer' : ''; ui.hover(id); });
canvas.addEventListener('pointerleave', () => ui.hover(null));
canvas.addEventListener('click', e => { const id = pick(e); if (id) select(id); });

function draw(t) {
  if (flight) { const k = Math.min(1, (performance.now() - flight.t0) / flight.ms), e = k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2, { a, b } = flight;
    view.target.lerpVectors(a.target, b.target, e); view.from.lerpVectors(a.from, b.from, e); view.shift = a.shift + (b.shift - a.shift) * e; view.lift = a.lift + (b.lift - a.lift) * e; if (k === 1) flight = null; }
  place(); for (const l of live) l.update(t); pipe.render(scene, cam);
  ui.pins(point => { tmp.set(...point).project(cam); return [(tmp.x + 1) / 2 * innerWidth, (1 - tmp.y) / 2 * innerHeight]; });
}
addEventListener('resize', () => { resize(); if (frozen !== null) draw(frozen); });
await Promise.all([400, 600].map(w => document.fonts.load(`${w} 20px "Golos Text"`, 'Аa1₽²'))); await document.fonts.ready;
select(STATIONS[q.get('shot')] ? q.get('shot') : 'overview', true); resize();
let calls = 0;
if (frozen !== null) { window.__redraw = () => draw(frozen); addEventListener('click', () => draw(frozen)); draw(frozen); }
else if (reduced.matches) { draw(2); addEventListener('click', () => requestAnimationFrame(() => draw(2))); }
else pipe.renderer.setAnimationLoop(ms => draw(ms / 1000));
// Кадр без интерфейса: камера задаётся явно, назад возвращаются экранные точки для подписей
window.__frame = (o, points = []) => {
  shot = o; flight = null; document.body.dataset.clean = ''; Object.assign(view, { target: new THREE.Vector3(...o.target), from: new THREE.Vector3(...o.from), shift: o.shift ?? 0, lift: o.lift ?? 0 });
  for (const l of live) l.mesh.visible = !o.hide?.includes(l.mesh.name || '-'); pipe.renderer.shadowMap.needsUpdate = true;
  resize(); draw(o.t ?? frozen ?? 8); return points.map(q => { tmp.set(...q).project(cam); return [Math.round((tmp.x + 1) / 2 * innerWidth), Math.round((1 - tmp.y) / 2 * innerHeight)]; });
};
window.__stats = () => ({ triangles: pipe.triangles, size: [W, H] }); window.__select = select; window.__ready = true;
