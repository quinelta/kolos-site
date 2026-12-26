// Свободная камера. Мышь: тянуть — вращать, правая кнопка — двигать, колесо — приближать к курсору.
// Палец вращает, двумя пальцами — приблизить и сдвинуть. Клавиши: WASD, Q и E, плюс и минус.
import * as THREE from '../vendor/three.module.js';
import { height } from './terrain.js';

const LIM = { x: [-125, 125], z: [-95, 75], y: [.6, 14] }, R0 = 2.6, R1 = 260;
export function createOrbit(canvas, cam, view, { start, click, hover, over }) {
  const on = new Map(), keys = new Set(), v = new THREE.Vector3(), dir = new THREE.Vector3(), hit = new THREE.Vector3(); let vT = 0, vP = 0, zoomBy = 0, at = null, gone = 0, last = 0, moved = false, held = false, busy = 0;
  const sph = () => { const r = view.from.length(); return { r, th: Math.atan2(view.from.x, view.from.z), ph: Math.acos(Math.min(1, Math.max(-1, view.from.y / r))) }; };
  // Камера не уходит под землю и не переворачивается
  const set = ({ r, th, ph }) => { ph = Math.min(1.9, Math.max(.05, ph)); const put = () => view.from.set(Math.sin(ph) * Math.sin(th), Math.cos(ph), Math.sin(ph) * Math.cos(th)).multiplyScalar(r); put(); const floor = Math.max(height(view.target.x + view.from.x, view.target.z + view.from.z), 0) + .75; if (view.target.y + view.from.y < floor) { ph = Math.acos(Math.min(1, (floor - view.target.y) / r)); put(); } };
  const hold = () => { for (const a of ['x', 'y', 'z']) view.target[a] = Math.min(LIM[a][1], Math.max(LIM[a][0], view.target[a])); set(sph()); };
  const rotate = (dx, dy) => { const s = sph(); s.th -= dx; s.ph -= dy; set(s); };
  const pan = (dx, dy) => { const { r, th, ph } = sph(), k = 2 * r * Math.tan(cam.fov * Math.PI / 360) / innerHeight, c = Math.cos(th), s = Math.sin(th), f = dy * k / Math.max(.4, Math.cos(ph)); view.target.x -= dx * k * c + f * s; view.target.z += dx * k * s - f * c; hold(); };
  const zoom = (f, x = innerWidth / 2, y = innerHeight / 2) => {       // к точке под курсором, вплотную — идём вперёд
    const s = sph(), r = Math.min(R1, Math.max(R0, s.r * f)); dir.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, .5).unproject(cam).sub(cam.position).normalize();
    if (dir.y < -.03) { const d = (view.target.y - cam.position.y) / dir.y; if (d > 0 && d < s.r * 2.5) { hit.copy(cam.position).addScaledVector(dir, d); view.target.lerp(hit, 1 - r / s.r); } }
    if (f < 1 && r === R0) { v.copy(view.from).setY(0).normalize(); view.target.addScaledVector(v, -(1 - f) * 7); } view.from.setLength(r); hold(); };
  const wake = () => { if (!held) { start(); held = true; } busy = performance.now(); };

  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => { try { canvas.setPointerCapture(e.pointerId); } catch { return; } on.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button }); if (on.size === 1) { gone = 0; moved = false; } vT = vP = 0; });
  canvas.addEventListener('pointermove', e => { const p = on.get(e.pointerId); if (!p) return hover(e); const dx = e.clientX - p.x, dy = e.clientY - p.y; gone += Math.hypot(dx, dy); if (!moved && gone < (e.pointerType === 'touch' ? 9 : 4)) { return; } if (!moved) { moved = true; canvas.dataset.drag = ''; p.x = e.clientX; p.y = e.clientY; return wake(); } wake();
    if (on.size > 1) { const o = [...on.entries()].find(([id]) => id !== e.pointerId)[1], d0 = Math.hypot(p.x - o.x, p.y - o.y), d1 = Math.hypot(e.clientX - o.x, e.clientY - o.y), mx = (e.clientX + o.x) / 2, my = (e.clientY + o.y) / 2; if (d0 > 20 && d1 > 20) zoom(d0 / d1, mx, my); pan(dx / 2, dy / 2); }
    else if (p.b === 2 || p.b === 1 || e.shiftKey) pan(dx, dy);
    else { const k = Math.PI * 1.15 / Math.min(1100, Math.max(innerWidth, innerHeight)), now = performance.now(), dt = Math.max(8, now - last) / 1000; last = now; rotate(dx * k, dy * k); vT = vT * .5 + dx * k / dt * .5; vP = vP * .5 + dy * k / dt * .5; }
    p.x = e.clientX; p.y = e.clientY; });
  const up = e => { const p = on.get(e.pointerId); if (!p) return; on.delete(e.pointerId); if (on.size) { moved = true; return; } delete canvas.dataset.drag; if (performance.now() - last > 60) vT = vP = 0; if (!moved && e.type === 'pointerup' && p.b === 0) click(e); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  // Тянуть и приближать можно и прямо с метки этапа: нажатие без движения остаётся нажатием
  if (over) { let tap = null; const pass = (e, b) => { const o = { pointerId: e.pointerId, pointerType: e.pointerType, clientX: e.clientX, clientY: e.clientY, button: b, shiftKey: e.shiftKey }; canvas.dispatchEvent(new PointerEvent('pointerdown', o)); gone = 99; };
    over.addEventListener('pointerdown', e => { if (on.size) return pass(e, e.button); if (tap) { const a = tap; tap = null; pass(a.e, a.e.button); pass(e, e.button); return; } tap = { id: e.pointerId, x: e.clientX, y: e.clientY, e }; });
    over.addEventListener('pointermove', e => { if (!tap || tap.id !== e.pointerId || Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < (e.pointerType === 'touch' ? 9 : 4)) return; const b = tap.e.button; tap = null; pass(e, b); });
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { tap = null; }); over.addEventListener('wheel', e => { e.preventDefault(); canvas.dispatchEvent(new WheelEvent('wheel', e)); }, { passive: false }); over.addEventListener('contextmenu', e => e.preventDefault()); }
  canvas.addEventListener('wheel', e => { e.preventDefault(); wake(); vT = vP = 0; if (e.ctrlKey || !e.shiftKey) { zoomBy += Math.max(-.5, Math.min(.5, e.deltaY * (e.deltaMode ? 33 : 1) * (e.ctrlKey ? .01 : .0013))); at = [e.clientX, e.clientY]; } else pan(-e.deltaY - e.deltaX, 0); }, { passive: false });
  const HOT = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract'];
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || !HOT.includes(e.code)) return; keys.add(e.code); wake(); }); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());

  return {
    turn(a) { wake(); vT = a * 5.2; }, zoom(f) { wake(); zoomBy += f; at = null; },              // кнопки на экране
    stop() { vT = vP = zoomBy = 0; held = false; keys.clear(); },
    // Один шаг движения. Возвращает true, пока камера едет
    update(dt, calm) {
      if (!held) return false; const K = c => keys.has(c) ? 1 : 0, px = 620 * dt, x = K('KeyA') - K('KeyD'), y = K('KeyW') - K('KeyS'), q = K('KeyE') - K('KeyQ'), h = K('KeyR') - K('KeyF'), z = K('Minus') + K('NumpadSubtract') - K('Equal') - K('NumpadAdd');
      if (x || y) pan(x * px, y * px); if (q) rotate(-q * dt * 1.3, 0); if (h) { view.target.y += h * dt * 5; hold(); } if (z) zoomBy += z * dt * 1.2; if (x || y || q || h || z) busy = performance.now();
      if (Math.abs(zoomBy) > .002) { const s = calm ? zoomBy : zoomBy * (1 - Math.exp(-dt * 13)); zoomBy -= s; zoom(Math.exp(s), ...(at ?? [])); busy = performance.now(); } else zoomBy = 0;
      if (!on.size && (vT || vP)) { if (calm) { rotate(Math.sign(vT) * -.26 * -1, 0); vT = vP = 0; } else { const e = Math.exp(-dt * 5.5); rotate(vT * dt, vP * dt); vT *= e; vP *= e; if (Math.hypot(vT, vP) < .012) vT = vP = 0; busy = performance.now(); } }
      if (performance.now() - busy > 170) { held = false; return false; } return true; },
    get held() { return held; } };
}
