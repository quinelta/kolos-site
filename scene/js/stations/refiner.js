// Рафинёр в разрезе. Ось — X, солома идёт слева направо. Длина около 10 м.
import * as THREE from '../../vendor/three.module.js';
import { Kit, arc, rnd, RAD } from '../kit.js';
const Y = 2.75;

function helicoid(rIn, rOut, length, pitch) {
  const pos = [], n = Math.round(length / pitch * 14), v = (i, r) => { const a = i / 14 * Math.PI * 2; return [i / n * length, Math.cos(a) * r, Math.sin(a) * r]; };
  for (let i = 0; i < n; i++) pos.push(...v(i, rIn), ...v(i + 1, rIn), ...v(i, rOut), ...v(i, rOut), ...v(i + 1, rIn), ...v(i + 1, rOut));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
}

export function createRefiner(C, k, x0, z0, live) {
  k.at(x0, .15, z0, 0, k => {
    for (const z of [-1.05, 1.05]) k.box(9.6, .3, .34, 'steel', .3, .05, z);
    for (const x of [-4.1, -2, 1.3, 4.7]) k.box(.36, .24, 2.5, 'steel', x, .08, 0);
    for (const x of [-3.9, -1.9]) for (const z of [-.42, .42]) k.box(.2, 1.95, .2, 'steel', x, .3, z);
    k.box(.8, 1.6, 1.3, 'steel', 1.75, .3, 0); k.box(2.1, 1.4, 1.7, 'steel', 3.75, .3, 0); k.box(1.35, .75, 1.5, 'steel', .1, .25, -.35);
    k.at(0, Y, 0, 0, k => {
      k.add(arc(1.78, 2.02, 208, 432, -.76, .72), 'machine').add(arc(.55, 2.02, 244, 398, -.92, -.76), 'metal').add(arc(.3, 2.02, 0, 360, .72, .9), 'machineDark')
       .add(arc(2.02, 2.18, 208, 432, .5, .9), 'metal').add(arc(.44, 1.62, 205, 435, -.66, -.34), 'metal');
      for (let a = 250; a < 395; a += 13) k.rod(.075, .14, 'metalDark', -.96, Math.sin(a * RAD) * 1.86, -Math.cos(a * RAD) * 1.86, 8);
      for (let a = 0; a < 360; a += 45) k.rod(.07, .1, 'metalDark', 5.08, Math.sin(a * RAD) * .85, Math.cos(a * RAD) * .85, 8);
      k.box(.75, .95, 1.1, 'metalDark', 1.75, -.5, 0); k.box(.85, .16, 1.2, 'metal', 1.75, .45, 0);
      k.rod(1.02, 2.1, 'machine', 3.75, 0, 0, 14); for (let i = 0; i < 6; i++) k.add(arc(1, 1.13, 0, 360, 2.92 + i * .31, 3.02 + i * .31, 7), 'machineDark');
      k.rod(1.08, .28, 'accent', 4.92, 0, 0, 14); k.rod(.56, .3, 'metal', 2.62, 0, 0); k.box(.8, .42, .7, 'steel', 3.75, 1.02, 0);
      k.add(arc(.5, .6, 190, 420, -4.5, -.62, 10), 'metal'); for (const x of [-4.58, -2.5, -.82]) k.add(arc(.48, .72, 180, 430, x, x + .16, 10), 'metalDark'); k.rod(.6, .15, 'accent', -4.62, 0, 0);
      k.add(new THREE.CylinderGeometry(1.12, .5, 1.05, 4, 1, true).rotateY(Math.PI / 4), 'machine', -3.65, 1.12, 0).add(new THREE.CylinderGeometry(1.2, 1.2, .14, 4, 1, true).rotateY(Math.PI / 4), 'metal', -3.65, 1.68, 0);
      for (let i = 0; i < 70; i++) { const r = Math.sqrt(rnd(i)) * .75, a = rnd(i + 500) * 6.283;
        k.add(new THREE.BoxGeometry(.46, .09, .09).rotateZ(rnd(i + 13) * .8 - .4).rotateY(rnd(i + 11) * 6.28), 'straw', -3.65 + Math.cos(a) * r, 1.55 + (.8 - r) * .5 * rnd(i + 90), Math.sin(a) * r); }
    });
    k.pipe([[.1, 1, .5], [.1, .78, 2.3], [.9, .78, 2.3]], .34, 'metal');
    k.at(0, .78, 2.3, 0, k => { k.add(arc(.27, .36, 180, 415, .9, 3.7, 10), 'metal').rod(.36, 1.5, 'metal', 4.45, 0, 0); for (const x of [.84, 3.64, 5.1]) k.add(arc(.26, .48, 0, 360, x, x + .14, 10), 'metalDark'); k.rod(.24, 2.7, 'fiber', 2.3, 0, 0); });
  });

  const rk = new Kit(C); rk.add(arc(0, 1.62, 0, 360, .12, .36), 'steel');
  for (let i = 0; i < 14; i++) rk.add(new THREE.BoxGeometry(.16, 1.05, .17).translate(.04, 1.02, 0).rotateX(i / 14 * Math.PI * 2), 'metalDark');
  rk.add(new THREE.ConeGeometry(.36, .42, 8).rotateZ(Math.PI / 2), 'accent', -.08, 0, 0).rod(.2, 2, 'metal', 1.7, 0, 0);
  const rotor = rk.build(); rotor.position.set(x0, Y + .15, z0);
  const sk = new Kit(C); sk.add(helicoid(.1, .43, 3.9, .62), 'metal').rod(.11, 4, 'metalDark', 2, 0, 0);
  const screw = sk.build(); screw.position.set(x0 - 4.5, Y + .15, z0);
  live.push({ mesh: rotor, update: t => { rotor.rotation.x = -t * 2.2; } }, { mesh: screw, update: t => { screw.rotation.x = -t * 1.6; } });

  const N = 50, F = 30, bits = new THREE.InstancedMesh(new THREE.BoxGeometry(.42, .09, .09), new THREE.MeshLambertMaterial({ flatShading: true }), N + F);
  bits.frustumCulled = false; const o = new THREE.Object3D(), gold = new THREE.Color(C.straw), pulp = new THREE.Color(C.fiber), c = new THREE.Color();
  live.push({ mesh: bits, update(t) {
    for (let i = 0; i < N; i++) { const q = (rnd(i) + t * .16) % 1, a = rnd(i + 40) * 6.283, r = .15 + .26 * Math.sqrt(rnd(i + 80));
      o.position.set(x0 - 4.35 + q * 3.8, Y + .15 + Math.sin(a) * r, z0 + Math.cos(a) * r); o.rotation.set(0, rnd(i + 5) * 1.6 - .8, rnd(i + 9) * 1.2 - .6); o.scale.setScalar(1); o.updateMatrix(); bits.setMatrixAt(i, o.matrix); bits.setColorAt(i, gold); }
    for (let i = 0; i < F; i++) { const q = (rnd(i + 1) + t * .4) % 1, r = .42 + q * 1.25, a = rnd(i + 21) * 6.283 - t * .7 - q;
      o.position.set(x0 - .14, Y + .15 + Math.cos(a) * r, z0 + Math.sin(a) * r); o.rotation.set(a, 0, rnd(i) * 3); o.scale.set(1 - q * .65, 1.2, 1.2); o.updateMatrix(); bits.setMatrixAt(N + i, o.matrix); bits.setColorAt(N + i, c.lerpColors(gold, pulp, q)); }
    bits.instanceMatrix.needsUpdate = true; bits.instanceColor.needsUpdate = true; } });
}
