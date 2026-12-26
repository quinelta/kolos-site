// Рафинёр в разрезе. Ось — X, солома идёт слева направо. Длина около 10 м.
import * as THREE from '../../vendor/three.module.js';
import { Kit, arc, rnd, RAD, bits } from '../kit.js';
import { bolts, motor, gauge } from '../parts.js';
const Y = 2.75;

function helicoid(rIn, rOut, length, pitch) {
  const pos = [], S = 28, n = Math.round(length / pitch * S), v = (i, r) => { const a = i / S * Math.PI * 2; return [i / n * length, Math.cos(a) * r, Math.sin(a) * r]; };
  for (let i = 0; i < n; i++) pos.push(...v(i, rIn), ...v(i + 1, rIn), ...v(i, rOut), ...v(i, rOut), ...v(i + 1, rIn), ...v(i + 1, rOut));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
// Рёбра размольной гарнитуры: секторы с наклонными рёбрами, к краю чаще
function plate(k, x, s, r0, r1, from = 0, to = 360) {
  for (let a = from; a < to; a += 15) for (let i = 0; i < 6; i++) for (const [p, q, w] of [[r0, (r0 + r1) / 2 - .03, .022], [(r0 + r1) / 2, r1, .016]]) k.add(new THREE.BoxGeometry(.03, q - p, w).translate(0, (p + q) / 2, (i - 2.5) * .042 * (p + q) / (r0 + r1) * 1.25).rotateX((a + 7.5) * RAD), 'stainless', x + s * .015, 0, 0);
}

export function createRefiner(k, x0, z0, live) {
  k.at(x0, .15, z0, 0, k => {
    k.box(10.4, .22, 3, 'plinth', .3, .02, 0);                                                                             // фундамент
    for (const z of [-1.05, 1.05]) { k.box(9.6, .06, .34, 'machineDark', .3, .5, z); k.box(9.6, .06, .34, 'machineDark', .3, .24, z); k.box(9.6, .24, .05, 'machineDark', .3, .28, z); for (let x = -4.4; x <= 5; x += 1.3) { k.box(.03, .24, .3, 'machineDark', x, .28, z); k.cyl(.03, .03, .12, 'zinc', x + .3, .5, z + .1, 6); } }
    for (const x of [-4.1, -2, 1.3, 4.7]) k.box(.3, .26, 2.1, 'machineDark', x, .28, 0);
    for (const x of [-3.9, -1.9]) { for (const z of [-.42, .42]) k.box(.14, 1.7, .14, 'machineDark', x, .54, z); k.box(.1, .1, .9, 'machineDark', x, 1.3, 0); k.box(.3, .05, 1.2, 'machineDark', x, 2.2, 0); }
    k.box(.8, 1.7, 1.3, 'machineDark', 1.75, .5, 0); k.box(2.3, 1.05, 1.7, 'machineDark', 3.75, .54, 0); k.box(1.35, .55, 1.5, 'machineDark', .1, .5, -.35);
    for (const x of [2.9, 4.6]) k.box(.05, 1, 1.9, 'machineDark', x, .54, 0);
    k.at(0, Y, 0, 0, k => {
      // Корпус с вырезом: видно ротор и гарнитуру
      k.add(arc(1.78, 2, 208, 432, -.76, .72), 'machine').add(arc(.55, 2, 244, 398, -.94, -.76), 'machine').add(arc(.3, 2, 0, 360, .72, .92), 'machine');
      k.add(arc(2, 2.16, 208, 432, .56, .9), 'machine').add(arc(2, 2.16, 208, 432, -.94, -.72), 'machine').add(arc(1.74, 1.78, 208, 432, -.72, .7), 'stainless');
      k.add(arc(.5, 1.62, 205, 435, -.66, -.38), 'zinc'); plate(k, -.38, 1, .62, 1.6, 210, 420);
      for (let a = 214; a < 432; a += 9) { k.rod(.035, .06, 'zinc', .93, Math.sin(a * RAD) * 2.08, -Math.cos(a * RAD) * 2.08, 6); k.rod(.035, .06, 'zinc', -.96, Math.sin(a * RAD) * 2.08, -Math.cos(a * RAD) * 2.08, 6); }
      for (let a = 0; a < 360; a += 20) k.rod(.03, .06, 'zinc', .94, Math.sin(a * RAD) * 1.2, Math.cos(a * RAD) * 1.2, 6);
      k.at(0, 1.98, -.5, 0, k => { k.add(new THREE.TorusGeometry(.16, .04, 10, 24), 'machine', -.1, .16, 0); });            // проушина
      // Подшипниковый узел, муфта, двигатель
      k.rod(.62, 1, 'machine', 1.62, 0, 0, 40); k.add(arc(0, .74, 0, 360, 1.1, 1.24), 'machine').add(arc(0, .74, 0, 360, 2, 2.14), 'machine'); bolts(k, 12, .66, 2.17); k.rod(.4, .1, 'accent', 2.18, 0, 0); k.cyl(.06, .06, .3, 'zinc', 1.62, .6, 0, 10); gauge(k, 1.62, 1.05, 0, .1);
      for (let i = 0; i < 9; i++) k.add(arc(.6, .7, 0, 360, 1.3 + i * .075, 1.32 + i * .075), 'machine');
      k.add(arc(.5, .53, -20, 200, 2.3, 2.86), 'safety'); k.rod(.3, .16, 'steel', 2.46, 0, 0); k.rod(.3, .16, 'steel', 2.68, 0, 0);
      k.at(3.85, .05, 0, 0, k => motor(k, 1.9, .98, 'machine'));
      // Шнек-питатель в разрезе и приёмная воронка
      k.add(arc(.5, .56, 190, 420, -4.5, -.7), 'stainless'); for (const x of [-4.56, -2.55, -1]) { k.add(arc(.5, .7, 180, 430, x, x + .06), 'zinc'); k.add(arc(.5, .7, 180, 430, x + .08, x + .14), 'zinc'); for (let a = 200; a < 420; a += 28) k.rod(.022, .2, 'steel', x + .07, Math.sin(a * RAD) * .63, -Math.cos(a * RAD) * .63, 6); }
      k.rot(-5.1, 0, 0, 0, Math.PI, 0, k => { motor(k, .62, .3, 'machine'); }); k.rod(.4, .26, 'machine', -4.66, 0, 0);
      k.add(new THREE.CylinderGeometry(1.12, .5, 1.05, 4, 1, true).rotateY(Math.PI / 4).toNonIndexed(), 'stainless', -3.65, 1.12, 0); { const g = new THREE.CylinderGeometry(1.2, 1.2, .1, 4, 1, true).rotateY(Math.PI / 4); k.add(g, 'zinc', -3.65, 1.66, 0); }
      for (let i = 0; i < 150; i++) { const r = Math.sqrt(rnd(i)) * .5, a = rnd(i + 500) * 6.283; k.add(new THREE.CylinderGeometry(.013, .013, (.2 + rnd(i + 3) * .16), 5, 1, true).rotateZ(1.57 + rnd(i + 13) - .5).rotateY(rnd(i + 11) * 6.28), i % 3 ? 'strawLoose' : ['strawLoose', '#ffe6b0'], -3.65 + Math.cos(a) * r, 1.52 + (.62 - r) * .55 * (.4 + .6 * rnd(i + 90)), Math.sin(a) * r); }
      k.add(new THREE.SphereGeometry(.64, 24, 10, 0, 6.283, 0, 1.57).scale(1, .5, 1), 'straw', -3.65, 1.42, 0);
    });
    // Маслопроводы и пар
    k.pipe([[1.6, 2.1, .7], [1.6, .75, 1.35], [3.1, .75, 1.35]], .035, 'accent', 10); k.pipe([[1.9, 2.1, .7], [1.9, .85, 1.45], [3.1, .85, 1.45]], .035, 'accent', 10);
    // Выход массы: патрубок и смотровой участок
    k.pipe([[.1, 1, .5], [.1, .78, 2.3], [.9, .78, 2.3]], .32, 'stainless');
    k.at(0, .78, 2.3, 0, k => { k.add(arc(.27, .32, 180, 415, .9, 3.7), 'stainless').rod(.34, 1.5, 'stainless', 4.45, 0, 0); for (const x of [.84, 3.64, 5.1]) { k.add(arc(.26, .47, 0, 360, x, x + .05), 'zinc').add(arc(.26, .47, 0, 360, x + .07, x + .12), 'zinc'); bolts(k, 10, .4, x + .06, .02); } k.rod(.25, 2.7, 'fiber', 2.3, -.02, 0); for (const x of [1.3, 3.2]) k.box(.12, .5, .3, 'steel', x, -.76, 0); });
  });

  const dyn = (kit, x, w) => { const m = kit.build(); m.position.set(x, Y + .15, z0); live.push({ mesh: m, cast: true, update: t => { m.rotation.x = -t * w; } }); };
  const rk = new Kit(); rk.add(arc(0, 1.62, 0, 360, .12, .36), 'zinc'); plate(rk, .12, -1, .62, 1.6); rk.add(arc(.2, .6, 0, 360, .02, .12), 'stainless'); bolts(rk, 8, .5, .01, .03, 'steel');
  rk.add(new THREE.ConeGeometry(.32, .42, 24).rotateZ(Math.PI / 2), 'stainless', -.16, 0, 0).rod(.2, 2, 'stainless', 1.7, 0, 0); for (let i = 0; i < 10; i++) rk.add(new THREE.BoxGeometry(.2, .2, .05).translate(.24, 1.68, 0).rotateX(i / 10 * 6.283), 'zinc');
  dyn(rk, x0, 2.2);
  const sk = new Kit(); sk.add(helicoid(.1, .44, 3.8, .55), 'stainless').rod(.11, 4, 'stainless', 2, 0, 0); dyn(sk, x0 - 4.5, 1.6);

  const N = 150, F = 90, im = bits('straw', N + F), o = new THREE.Object3D(), gold = ['#e2bd6c', '#cfa24f', '#efd59a'].map(c => new THREE.Color(c)), pulp = new THREE.Color('#c8a779'), c = new THREE.Color();
  live.push({ mesh: im, zone: new THREE.Vector3(x0, 2, z0), update(t) {
    for (let i = 0; i < N; i++) { const q = (rnd(i) + t * .1) % 1, a = rnd(i + 40) * 6.283 - t * .3, r = .16 + .26 * Math.sqrt(rnd(i + 80));
      o.position.set(x0 - 4.4 + q * 3.8, Y + .15 + Math.sin(a) * r, z0 + Math.cos(a) * r); o.rotation.set(0, rnd(i + 5) * 1.6 - .8, rnd(i + 9) * 1.2 - .6); o.scale.set(.2 + rnd(i + 2) * .2, .022, .022); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, gold[i % 3]); }
    for (let i = 0; i < F; i++) { const q = (rnd(i + 1) + t * .35) % 1, r = .42 + q * 1.3, a = rnd(i + 21) * 6.283 - t * .7 - q;
      o.position.set(x0 - .1, Y + .15 + Math.cos(a) * r, z0 + Math.sin(a) * r); o.rotation.set(a, 0, rnd(i) * 3); const s = 1 - q * .75; o.scale.set(.2 * s, .022 + q * .02, .022 + q * .02); o.updateMatrix(); im.setMatrixAt(N + i, o.matrix); im.setColorAt(N + i, c.lerpColors(gold[i % 3], pulp, q)); }
    im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; } });
}
