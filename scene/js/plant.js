// Производство: 8 стадий от поля до машины фабрики. Зоны цеха в пропорциях из stations.json
// (буфер 600, линия 900, сгущение 300, щитовая 200 м²): 64,5 × 31 м. Крыша и передняя стена сняты.
import * as THREE from '../vendor/three.module.js';
import { Kit, arc, rnd, stream, steam } from './kit.js';
import { createRefiner } from './stations/refiner.js';

const X0 = -32, X1 = -12.65, X2 = 16.4, X3 = 32.5, ZB = -15.5, ZF = 15.5, ZM = -3.1;
const bale = (k, x, y, z, along = true) => { const [w, d] = along ? [2.3, 1.15] : [1.15, 2.3];
  k.box(w, 1.05, d, 'straw', x, y, z); for (const o of [-.6, .6]) along ? k.box(.1, 1.09, d + .04, 'fieldDark', x + o, y - .02, z) : k.box(w + .04, 1.09, .1, 'fieldDark', x, y - .02, z + o); };
const wheels = (k, list, r = .7, w = .5) => { for (const [x, z] of list) { k.rodZ(r, w, 'steel', x, r, z, 12); k.rodZ(r * .45, w + .06, 'metal', x, r, z, 8); } };
const truck = k => { k.box(9, .35, 2.5, 'steel', -1, .9, 0); k.box(2.3, 2.5, 2.5, 'accent', 5, .8, 0); k.box(.3, 1, 2.1, 'glass', 6.1, 2, 0); k.box(1.2, .9, 2.56, 'glass', 5.2, 2.05, 0);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) for (const z of [-.6, .6]) bale(k, -4 + i * 2.5, 1.26 + j * 1.08, z); wheels(k, [[-4, 1.1], [-4, -1.1], [-2, 1.1], [-2, -1.1], [4.8, 1.1], [4.8, -1.1]]); };

export function createPlant(C, k, live) {
  const dyn = (fn, update, pivot) => { const d = new Kit(C); fn(d); const m = d.build(); live.push({ mesh: m, update: t => update(m, t) }); return m; };

  // ---------- 1. Заготовка: трактор с пресс-подборщиком и тюки
  dyn(k => { k.box(3.2, 1.2, 1.5, 'machine', 1.6, 1, 0); k.box(1.7, 1.9, 1.7, 'glass', -.5, 1.4, 0); k.box(1.9, .25, 1.9, 'accent', -.5, 3.3, 0); k.cyl(.12, .12, 1.3, 'steel', 2.2, 2.2, .4, 6);
    wheels(k, [[-.6, 1.15], [-.6, -1.15]], 1.15, .6); wheels(k, [[2.5, 1], [2.5, -1]], .7, .45);
    k.box(2.4, .3, .3, 'steel', -2.4, .8, 0); k.box(3.6, 1.9, 2.3, 'accent', -5, .7, 0); k.box(1, .7, 2.8, 'steel', -3.1, .25, 0); k.box(1.8, .2, 1.3, 'steel', -7.6, .7, 0); bale(k, -7.8, .9, 0); k.box(2.2, 1.15, .1, 'steel', -5, 1.1, 1.13); k.box(1.9, .85, .12, 'straw', -5, 1.25, 1.16); for (let i = 0; i < 6; i++) k.box(.12, .55, .5, 'metal', -3.1, .1, -1.1 + i * .44); wheels(k, [[-5, 1.4], [-5, -1.4]], .8, .5); },
    (m, t) => { const s = (t * 2.4) % 44; m.position.set(-88 + s, .1, -6.7); m.position.y = .1 + Math.sin(t * 9) * .03; STATIONS.harvest.labels.baler[0] = m.position.x - 5; });
  for (let i = 0; i < 44; i++) bale(k, -94 + (i % 11) * 4 + rnd(i) * 1.6, .06, -42.4 + Math.floor(i / 11) * 10.2 + (i > 32 ? .9 : 2.4), true);
  for (let i = 0; i < 9; i++) for (let j = 0; j < 3 - Math.floor(i / 4); j++) bale(k, -55 + (i % 3) * 2.5, .06 + j * 1.08, -15 + Math.floor(i / 3) * 1.3);

  // ---------- Коробка цеха
  k.box(X3 - X0 + 1.4, .3, ZF - ZB + 1.4, 'floorLine', (X0 + X3) / 2, -.12, 0); k.box(X3 - X0, .12, ZF - ZB, 'floor', (X0 + X3) / 2, .1, 0);
  for (let x = X0 + 4; x < X3; x += 4) k.box(.12, .02, ZF - ZB, 'floorLine', x, .215, 0);
  for (let z = ZB + 4; z < ZF; z += 4) k.box(X3 - X0, .02, .12, 'floorLine', (X0 + X3) / 2, .215, z);
  const H = 8.5, wallZ = (x0, x1, z, h = H) => k.box(x1 - x0, h, .5, 'wall', (x0 + x1) / 2, .1, z), wallX = (x, z0, z1, h = H, c = 'wall') => k.box(.5, h, z1 - z0, c, x, .1, (z0 + z1) / 2);
  wallZ(X1, X3, ZB); wallX(X3, ZB, ZF, 2.2); wallX(X1, ZB, 5, 3); wallX(X2, ZB, ZM, 2.6); wallZ(X2, X3, ZM, 1.3);
  for (let i = 0; i < 7; i++) { k.box(3, 2.6, .7, 'machineDark', X1 + 4 + i * 6.2, 4.6, ZB); k.box(2.6, 2.2, .8, 'glass', X1 + 4 + i * 6.2, 4.8, ZB); k.box(.12, 2.2, .86, 'machineDark', X1 + 4 + i * 6.2, 4.8, ZB); k.box(3.3, .16, 1.1, 'wallShade', X1 + 4 + i * 6.2, 4.48, ZB); if (i < 6) k.box(.6, H - .1, .8, 'wallShade', X1 + 7.1 + i * 6.2, .1, ZB); }
  k.box(X3 - X1, .9, .7, 'wallShade', (X1 + X3) / 2, .1, ZB);
  const zone = (x0, x1, z0, z1) => { for (const z of [z0, z1]) k.box(x1 - x0, .03, .16, 'straw', (x0 + x1) / 2, .22, z); for (const x of [x0, x1]) k.box(.16, .03, z1 - z0, 'straw', x, .22, (z0 + z1) / 2); };   // разметка пола вокруг машин
  zone(1.6, 13.4, -7.4, -1.6); zone(1.6, 13.4, 3.4, 9.6); zone(17.4, 31.4, -.9, 9.6); zone(-11.4, -4.4, 1.9, 13.6);
  k.box(X3 - X1 + .6, .5, .9, 'roof', (X1 + X3) / 2, H, ZB); k.box(.9, .5, ZF - ZB, 'roof', X3, 2.2, 0); k.box(.9, .5, 5 - ZB, 'roof', X1, 3, (5 + ZB) / 2);
  k.box(X3 - X1, .5, .5, 'roof', (X1 + X3) / 2, .1, ZF);

  // ---------- 2. Вывоз и буфер: навес, тюки, грузовик, погрузчик
  for (const x of [X0 + .6, (X0 + X1) / 2]) k.box(.5, 7, .5, 'machine', x, .1, ZB + .6);
  k.box(X1 - X0, .4, 5, 'roof', (X0 + X1) / 2, 7.1, ZB + 2); k.box(X1 - X0, 1, .3, 'machine', (X0 + X1) / 2, 6.2, ZB);
  for (let a = 0; a < 6; a++) for (let r = 0; r < 8; r++) { const h = 4 - Math.floor(r / 3) - (a === 5 ? 1 : 0); for (let j = 0; j < h; j++) bale(k, X0 + 3 + a * 2.55, .22 + j * 1.08, ZB + 2.2 + r * 1.35); }
  const lorry = new Kit(C); truck(lorry); const lm = lorry.build(); lm.name = 'lorry'; live.push({ mesh: lm, update: t => { lm.position.set(-125 + (t * 7 + 78) % 250, .1, 23.4); } });
  k.at(-27, .1, 12.2, 0, truck);
  dyn(k => { k.box(2.4, 1, 1.4, 'accent', 0, .5, 0); k.box(1.3, 1.5, 1.3, 'glass', -.2, 1.5, 0); k.box(1.5, .15, 1.5, 'steel', -.2, 3, 0); k.box(.2, 2.8, 1.2, 'steel', 1.5, .3, 0); for (const z of [-.4, .4]) k.box(1.5, .1, .15, 'metalDark', 2.3, 1.3, z); bale(k, 2.6, 1.4, 0, false); wheels(k, [[-.8, .75], [-.8, -.75], [.8, .75], [.8, -.75]], .45, .3); },
    (m, t) => { const s = Math.sin(t * .5); m.position.set(-21.5 + s * 2.6, .2, 1.4); });

  // ---------- 3. Подготовка: разбивка тюков, резка, сухая очистка
  const belt = (a, b, w = 1.7) => { k.beam(a, b, w, .22, 'steel'); for (const s of [-1, 1]) { const d = new THREE.Vector3(b[0] - a[0], 0, b[2] - a[2]).normalize(), n = [-d.z * s * w / 2, d.x * s * w / 2]; k.beam([a[0] + n[0], a[1] + .2, a[2] + n[1]], [b[0] + n[0], b[1] + .2, b[2] + n[1]], .14, .45, 'machine'); }
    for (const q of [.15, .85]) { const p = a.map((v, i) => v + (b[i] - v) * q); k.box(.25, p[1] - .2, w * .8, 'steel', p[0], .2, p[2]); } };
  // Станок с вырезанным боком: внутри вращается вал с зубьями или ножами
  const open = (x, z, w, h, d, c, dark, r, teeth) => {
    k.box(w, 1, d, c, x, .2, z); k.box(.25, h - 2.6, d, c, x - w / 2, 2.8, z); k.box(w, h - 2.8, .25, c, x, 3, z - d / 2);
    for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) k.box(.28, h, .28, c, x + a * (w / 2 - .12), .2, z + b * (d / 2 - .12));
    k.box(w * .5, .3, d + .3, dark, x - w * .27, h + .1, z); k.box(w - .5, .3, d - .5, 'straw', x, 1.2, z);
    dyn(k => { k.rodZ(r * .55, d - .7, 'metalDark', 0, 0, 0, 10); for (let i = 0; i < teeth; i++) for (let j = 0; j < 4; j++) k.add(new THREE.BoxGeometry(.22, r * .55, teeth > 10 ? .55 : .26).translate(0, r * .75, (j - 1.5) * (d - 1.1) / 3.3 + (i % 2) * .2).rotateZ(i / teeth * 6.283), 'metal'); }, (m, t) => { m.position.set(x, 1.5 + r, z); m.rotation.z = -t * (teeth > 10 ? 3 : 1.4); });
  };
  belt([-16.5, 1.4, 11], [-9.6, 1.4, 11]); bale(k, -15.4, 1.55, 11); bale(k, -12.6, 1.55, 11);
  open(-8.2, 11, 3.6, 4, 3.6, 'machine', 'machineDark', 1.5, 9);       // разбивка
  belt([-8.2, 1.4, 9.2], [-8.2, 1.4, 5.6]);
  open(-8.2, 4.2, 3.2, 3.4, 2.8, 'accent', 'steel', 1.15, 14);                                                         // резка
  belt([-8.2, 1.4, 2.8], [-8.2, 1.4, .8]);
  k.at(-8.2, 2.6, -2.6, Math.PI / 2, k => { k.add(arc(1.35, 1.6, 170, 420, -2.9, 2.9, 14), 'metal'); for (const x of [-3, 0, 2.8]) k.add(arc(1.28, 1.85, 0, 360, x, x + .25, 16), 'machine'); });  // сухая очистка: барабан
  k.box(2, .9, 5, 'steel', -8.2, .2, -2.6); k.box(1.8, .62, 5, 'metalDark', -5.7, .15, -2.6); k.box(1.5, .1, 4.7, 'steel', -5.7, .76, -2.6); for (let i = 0; i < 26; i++) k.box(.2 + rnd(i) * .25, .2, .2 + rnd(i + 4) * .2, i % 3 ? '#8a7a66' : '#5f5548', -6.3 + rnd(i + 7) * 1.2, .82, -4.7 + rnd(i + 2) * 4.2);
  const drum = dyn(k => { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; k.box(.12, .12, 5.4, 'metalDark', Math.cos(a) * 1.22, Math.sin(a) * 1.22 - .06, 0); } }, (m, t) => { m.position.set(-8.2, 2.6, -2.6); m.rotation.z = t * .9; });
  belt([-8.2, 1.6, -5.4], [-8.2, 1.6, -9.5]); belt([-8.6, 1.5, -10], [-3.4, 9.3, -10]);
  live.push(stream(C, [[-8.2, 1.9, 9.2], [-8.2, 1.9, 5.4]], { n: 40, size: [.7, .12, .12], color: 'straw', speed: 1, jitter: [.5, .15, .1] }));
  live.push(stream(C, [[-8.2, 1.8, 2.8], [-8.2, 1.8, .4], [-8.2, 1.9, -5.4], [-8.2, 1.9, -9.8]], { n: 110, size: [.34, .1, .1], color: 'straw', speed: 1, jitter: [.5, .15, .1] }));
  live.push(stream(C, [[-8.8, 1.8, -10], [-3.7, 9.45, -10]], { n: 80, size: [.34, .1, .1], color: 'straw', speed: 1.3, jitter: [.06, .06, .55], tumble: .3 }));

  // ---------- 4. Пропарка: камера с окном, пар от фабрики
  k.at(-1.6, 0, -10, Math.PI, k => {
    for (const [x, z] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]]) k.box(.35, 2.6, .35, 'steel', x, .2, z);
    const ring = (a, b, y, h, r0, r1, c) => { const g = arc(r0, r1, a, b, 0, h, 20).rotateZ(Math.PI / 2); k.add(g, c, 0, y, 0); };
    ring(0, 360, 2.2, 1.5, 0, 2.5, 'machine'); ring(40, 320, 3.7, 4.2, 2.25, 2.5, 'machine'); ring(0, 360, 7.9, 1.1, 0, 2.5, 'machine'); ring(0, 360, 3.55, .3, 2.2, 2.75, 'metal'); ring(0, 360, 7.7, .3, 2.2, 2.75, 'metal'); ring(0, 360, 3.7, 2.9, 0, 1.75, 'fieldDark'); for (let i = 0; i < 230; i++) { const a = rnd(i) * 3.14, r = 1.7 + rnd(i + 8) * .4; k.add(new THREE.BoxGeometry(.6, .13, .13).rotateZ(rnd(i + 3) * 1.6 - .8).rotateY(-a + 1.57), i % 4 ? 'straw' : 'field', Math.cos(a) * r, 3.9 + rnd(i + 5) * 2.7, -Math.sin(a) * r); }
  });
  for (const y of [3.7, 7.85]) for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; k.add(new THREE.BoxGeometry(.16, .16, .16).rotateY(-a), 'metalDark', -1.6 + Math.cos(a) * 2.76, y, -10 + Math.sin(a) * 2.76); }
  k.cyl(2.5, .9, 1.2, 'machineDark', -1.6, 9, -10, 16); k.cyl(.9, 2, 1.7, 'metal', -1.6, .6, -10, 12);
  k.pipe([[45.5, 9.8, -14.6], [35, 9.8, -14.6], [3.5, 9.8, -14.6], [3.5, 6.4, -14.6], [3.5, 6.4, -10], [.6, 6.4, -10]], .42, 'metal'); for (const x of [8, 19, 30, 38]) k.box(.3, x > 33 ? 9.4 : 1, .3, 'steel', x, x > 33 ? 0 : 8.5, -14.8);
  for (const x of [12, 26, 42]) k.rod(.52, .5, 'accent', x, 9.8, -14.6);
  live.push(steam(C, [-1.6, 10.2, -10], { n: 18, rise: 5, r: .7, size: .9, speed: .14, drift: 2.2 }), steam(C, [-1.6, 6, -8.5], { n: 7, rise: 1.5, r: .75, size: 1.25, speed: .12, drift: 0, opacity: .42, color: 'skyLow' }));
  // Подача в два рафинёра
  k.pipe([[-1.6, 1.1, -10], [.6, 1.1, -7], [.6, 6.6, -6.2], [3.3, 6.6, -5], [3.35, 5.3, -5]], .5, 'metal'); k.pipe([[.6, 6.4, -6.2], [1.6, 6.6, -1], [3.3, 6.6, 6], [3.35, 5.3, 6]], .45, 'metal'); k.box(.3, 6, .3, 'steel', 1.4, .2, -.6);

  // ---------- 5. Размол
  createRefiner(C, k, 7, -5, live); createRefiner(C, k, 7, 6, live);
  k.pipe([[12.2, .93, -2.7], [14.2, .93, -2.7], [14.2, .93, 3], [18.2, .93, 3], [18.2, 3.6, 3]], .34, 'metal'); k.pipe([[12.2, .93, 8.3], [14.2, .93, 8.3], [14.2, .93, 3]], .34, 'metal');

  // ---------- 6. Сортировка и сгущение
  for (const z of [1.2, 5.4]) { for (const x of [19.4, 23]) k.box(.5, 2.4, 1.6, 'steel', x, .2, z); k.add(arc(1.1, 1.35, 175, 425, 18.6, 23.8, 14), 'machine', 0, 3.6, z); k.rod(1.4, .3, 'accent', 18.5, 3.6, z); k.rod(1.4, .3, 'machineDark', 23.9, 3.6, z); k.rod(.8, 5, 'fiber', 21.2, 3.5, z); for (let i = 0; i < 7; i++) k.add(arc(.92, 1.06, 0, 360, 18.9 + i * .72, 19.02 + i * .72, 14), 'metalDark', 0, 3.6, z); live.push(stream(C, [[18.8, 4.1, z + .45], [23.6, 4.1, z + .45]], { n: 44, size: [.24, .16, .24], color: 'fiber', speed: 1, jitter: [.1, .16, .4] })); }
  k.pipe([[18.2, 3.4, 3], [18.2, 4.9, 3], [18.8, 5.3, 1.2], [19.4, 4.6, 1.2]], .3, 'metal'); k.pipe([[18.2, 4.9, 3], [18.8, 5.3, 5.4], [19.4, 4.6, 5.4]], .3, 'metal');
  k.pipe([[23.9, 3.3, 1.2], [25, 3.3, 1.2], [25, 5.6, 2.4], [26.2, 5.6, 3.4]], .3, 'metal'); k.pipe([[23.9, 3.3, 5.4], [25, 3.3, 5.4], [25, 5.6, 4.6], [26.2, 5.6, 3.6]], .3, 'metal');
  k.box(4.6, 1.6, 7, 'machine', 28, .2, 3.4); k.box(4.9, .3, 7.3, 'machineDark', 28, 1.8, 3.4); k.box(4.2, 2.8, .4, 'metal', 28, 2, -.1); k.box(4.2, .5, .4, 'metal', 28, 2, 6.9); for (const x of [26.1, 29.9]) k.box(.35, 2.6, .5, 'metal', x, 2, 6.9);                              // пресс-сгуститель
  k.box(3.6, .12, 6.4, 'water', 28, 2.12, 3.4); k.box(1, .5, 6.2, 'fiber', 28, 3.7, 3.4); k.box(.34, 1.5, 6.2, 'fiber', 28, 2.5, 3.4);
  k.box(1.7, .7, 6.4, 'machineDark', 26.2, 4.5, 3.4); k.box(1.4, .1, 6.1, 'fiber', 26.2, 5.15, 3.4); k.beam([26.7, 4.7, 3.4], [27.8, 4.15, 3.4], 6, .16, 'fiber');            // напорный лоток
  k.box(3.6, .9, 1.7, 'metalDark', 28, .2, 8); k.box(3.2, .1, 1.3, 'water', 28, 1.06, 8);                                                                                  // сток воды
  live.push(stream(C, [[28, 2.3, 7.3], [28, 1.9, 7.7], [28, 1.1, 7.8]], { n: 70, size: [.24, .3, .16], color: 'water', speed: 2.4, jitter: [1.3, .1, .08], tumble: .1 }));
  for (const [x, y, s] of [[27, 3.2, 1], [29, 3.2, -1]]) dyn(k => { k.rodZ(1, 6.4, 'metal', 0, 0, 0, 12); for (let i = 0; i < 6; i++) k.add(new THREE.BoxGeometry(.18, .12, 6.4).translate(0, 1, 0).rotateZ(i / 6 * 6.283), 'metalDark'); }, (m, t) => { m.position.set(x, y, 3.4); m.rotation.z = t * s * .8; });
  live.push(stream(C, [[26.2, 5.3, 3.4], [26.9, 5, 3.4], [27.9, 4.3, 3.4]], { n: 60, size: [.22, .1, .3], color: 'fiber', speed: .9, jitter: [.1, .04, 2.8], tumble: .2 }));
  for (const x of [22.5, 27]) { k.box(3.2, .4, 1.7, 'steel', x, .2, 11.4); k.rod(.7, 1.6, 'machine', x - .5, 1.3, 11.4); k.rod(.95, .5, 'accent', x + .75, 1.3, 11.4, 14); k.cyl(.3, .3, 1, 'metal', x + .75, 1.9, 11.4, 8); }   // насосы
  k.pipe([[25.8, 1, 5.6], [24.9, 1, 5.6], [24.9, 1, 9.4], [24.9, 1.3, 11.4], [23.4, 1.3, 11.4]], .3, 'metal');

  k.pipe([[24.6, 1.3, 11.4], [25.9, 1.3, 11.4]], .3, 'metal');                             // подвод массы ко второму насосу

  // ---------- 7. Труба на машину фабрики
  const PY = 4.2, PZ = 11.4;
  k.pipe([[23.25, 2.6, PZ], [23.25, PY, PZ], [35, PY, PZ]], .5, 'accent'); k.pipe([[27.75, 2.6, PZ], [27.75, PY - .1, PZ]], .4, 'accent');
  k.at(0, PY, PZ, 0, k => { k.add(arc(.42, .62, 185, 415, 35, 41.5, 12), 'accent').rod(.38, 6.4, 'fiber', 38.2, -.04, 0); for (const x of [34.9, 41.4]) k.add(arc(.4, .85, 0, 360, x, x + .25, 14), 'metal'); });
  k.pipe([[41.6, PY, PZ], [49, PY, PZ], [49, PY, 5], [49.5, 4.6, 3.4]], .5, 'accent');
  for (const x of [35, 41.5]) k.box(.4, 3.7, .4, 'steel', x, 0, PZ);
  for (const [x, c] of [[43.2, 'machine'], [45, 'water']]) { k.add(arc(.4, .85, 0, 360, x - .5, x + .5, 14), 'metal', 0, PY, PZ); k.box(.3, .8, .3, 'steel', x, PY + .7, PZ); k.box(1.1, .9, .7, c, x, PY + 1.4, PZ); k.box(.7, .5, .1, 'panel', x, PY + 1.6, PZ + .38); }  // расходомер и концентратомер
  live.push(stream(C, [[35, PY + .28, PZ], [41.4, PY + .28, PZ]], { n: 34, size: [.4, .24, .36], color: 'fiber', speed: 1.6, jitter: .16 }));

  // ---------- 8. Лаборатория, щитовая и КИП
  k.box(X3 - X2 - .6, .06, ZM - ZB - .6, 'wallShade', (X2 + X3) / 2, .22, (ZB + ZM) / 2); k.box(.3, 2.1, 11.6, 'wall', 24, .2, -9.6);
  for (let i = 0; i < 4; i++) { k.box(1.5, 3, 1, 'metal', 18 + i * 1.6, .2, -14.4); k.box(.7, .4, .1, i % 2 ? 'accent' : 'machine', 18 + i * 1.6, 2.3, -13.85); }                          // щитовая
  k.box(5, 1, 1.4, 'machine', 20.4, .2, -8.4); for (let i = 0; i < 3; i++) { k.box(1.35, 1, .15, 'steel', 18.8 + i * 1.6, 1.5, -8.8); k.box(1.15, .8, .1, i === 1 ? 'straw' : 'glass', 18.8 + i * 1.6, 1.6, -8.68); }
  k.box(6.6, 1, 1.4, 'wall', 28.3, .2, -14); k.box(6.8, .15, 1.6, 'machineDark', 28.3, 1.2, -14); k.box(4.6, 1, 1.8, 'wall', 28.4, .2, -7.6); k.box(4.8, .15, 2, 'machineDark', 28.4, 1.2, -7.6);  // лаборатория
  for (let i = 0; i < 6; i++) k.cyl(.24, .24, .7, i % 2 ? 'fiber' : 'water', 25.8 + i * .9, 1.35, -14, 8); for (let i = 0; i < 3; i++) k.cyl(.4, .4, .5, 'fiber', 27 + i * 1.3, 1.35, -7.6, 10); k.at(28.4, 1.37, -6.4, 0, k => { k.add(new THREE.BoxGeometry(1.5, 2, .1).rotateX(-.5), 'cloud', 1.4, .9, .1); for (let i = 0; i < 4; i++) k.add(new THREE.BoxGeometry(1.1, .1, .12).translate(0, .6 - i * .3, .03).rotateX(-.5), 'metalDark', 1.4, .9, .1); k.add(new THREE.CylinderGeometry(.24, .24, .14, 10).rotateX(Math.PI / 2).translate(.4, -.7, .04).rotateX(-.5), 'accent', 1.4, .9, .1); });

  // Мебель: стеллаж с папками, стулья
  k.box(.7, 2.3, 4.4, 'board', 31.7, .2, -10.4); for (let j = 0; j < 3; j++) for (let i = 0; i < 13; i++) k.box(.5, .42 + rnd(i + j) * .1, .22, ['machine', 'accent', 'wall', 'roof', 'straw'][(i * 3 + j) % 5], 31.25, .42 + j * .72, -12.3 + i * .31);
  for (const [x, z] of [[19.6, -6.7], [22.6, -6.7], [26.6, -12.2], [30, -12.2]]) { k.cyl(.42, .42, .16, 'steel', x, .95, z, 10); k.cyl(.09, .09, .75, 'metalDark', x, .2, z, 6); k.cyl(.36, .36, .06, 'metalDark', x, .2, z, 8); }
  k.box(1.1, .7, .8, 'board', 17.4, .2, -5); k.box(.9, .1, .6, 'wall', 17.4, .9, -5);

  // ---------- Стоки: предочистка и линия на очистные фабрики
  k.cyl(3, 3, 2, 'metal', 39.5, 0, 2, 20); k.cyl(2.7, 2.7, .1, 'water', 39.5, 1.95, 2, 20); k.box(6.2, .3, .7, 'machineDark', 39.5, 2.1, 2);
  k.pipe([[29.8, .7, 8], [31.4, .7, 8], [31.4, .7, 3.4], [34, .7, 3.4], [34, .7, 2], [36.6, .7, 2]], .35, 'water'); k.pipe([[42.4, .7, 2], [45, .7, 2]], .35, 'water');

  // Люди: дают масштаб. Отдельная сетка, чтобы убирать их из кадров для слайдов
  const crew = new Kit(C); for (const [x, z, c] of [[-4, 9, 'accent'], [1.5, 2, 'machine'], [21, -6.4, 'accent'], [28.6, -5.6, 'cloud'], [25, 14, 'machine'], [-18.6, 7.4, 'accent']]) { crew.box(.55, .85, .4, 'steel', x, .2, z); crew.box(.7, .85, .5, c, x, 1.05, z); crew.box(.42, .42, .42, '#f3c9a5', x, 1.92, z); crew.box(.52, .2, .52, 'cloud', x, 2.3, z); }
  const people = crew.build(); people.name = 'people'; live.push({ mesh: people, cast: true, update() {} });
}

// Камеры и области клика. target — куда смотрим, from — откуда (смещение), pin — где метка.
// labels — точки подписей к узлам, тексты для них лежат в stations.json (scene_labels).
export const STATIONS = {
  overview: { target: [-3.5, 3, -7], from: [-20, 35, 104], phone: { target: [-9, 3, -4], from: [-150, 100, 140] } },
  harvest: { target: [-69, 1, -10], from: [-9, 13, 30], pin: [-52, 3, -13], stem: 24, box: [[-97, 0, -45], [-47, 4, 1]], labels: { bales: [-79, 1.2, -19.6], baler: [-73, 2.8, -6.7] } },
  'delivery-buffer': { target: [-23, 1, 4.5], from: [-11, 21, 31], pin: [-23, 7.4, -13], stem: 30, box: [[-33, 0, -16], [-13, 7, 20]], labels: { stack: [-24, 4.6, -10, 15], truck: [-22.1, 3.4, 12.2] } },
  preparation: { target: [-8.5, 2, 2], from: [17, 14, 21], pin: [-8.2, .3, 13], stem: -30, box: [[-12, 0, -7], [-5, 5, 13.5]], labels: { debale: [-8.2, 4.4, 11], cut: [-8.2, 3.8, 4.2], clean: [-8.2, 4.5, -2.6] } },
  steaming: { target: [-1.6, 5.4, -10], from: [-5.5, 9, 21], pin: [-1.6, 10.4, -10], stem: 60, box: [[-5, 0, -13], [2, 11, -7]], labels: { chamber: [-2.6, 8.6, -7.8], steam: [3.5, 8, -14.6] } },
  refining: { target: [7.2, 2.4, 6], from: [-7.6, 6.2, 12.6], pin: [7, .3, 8.8], stem: -30, box: [[2, 0, -8], [13.5, 6, 9.5]], labels: { straw: [3.35, 4.9, 6], discs: [7, 4.6, 6.4], fiber: [9.3, 1.2, 8.4] } },
  'screening-thickening': { target: [25.8, 2.6, 2.9], from: [3, 19.5, 13], pin: [25, .3, 14], stem: -30, box: [[17, 0, -2.5], [32, 6, 9.6]], labels: { screens: [21.4, 5, 5.4], press: [28, 4.6, 1.6], water: [31.4, 1, 6] } },
  'pipe-transfer': { target: [40, 4.4, 8], from: [-5, 10.5, 31], pin: [38.5, 5, 11.4], stem: 30, box: [[33, 2, 9.5], [52, 7, 13.5]], labels: { pumps: [27, 2.2, 11.4], flow: [43.2, 6.6, 11.4], pipe: [38.2, 3.5, 11.8, -45], tank: [39.5, 2.6, 1], machine: [49.8, 4.6, 5.6] } },
  'control-lab': { target: [24.6, 1.5, -9.4], from: [-3, 13, 18], pin: [26, 2.2, -12], stem: 150, box: [[17, 0, -15], [32, 5, -3.6]], labels: { panel: [20.4, 3.4, -14], lab: [28.3, 2.2, -14], passport: [29.8, 2.9, -6.4] } },
};
