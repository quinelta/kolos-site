// Повторяющиеся предметы: тюки, колёса и готовый инвентарь (модели Poly Haven, CC0).
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/addons/GLTFLoader.js';
import { mergeVertices } from '../vendor/addons/BufferGeometryUtils.js';
import { material, scale, twin } from './materials.js';
import { Kit, prototype, rnd, rnd as noise, arc } from './kit.js';

const MODELS = { cart: 'hand_truck', microscope: 'industrial_microscope', extinguisher: 'korean_fire_extinguisher_01', ladder: 'ladder_sectioned_01', desk: 'metal_office_desk', stool: 'metal_stool_01', tools: 'metal_tool_chest', crate: 'plastic_crate_01', shelf: 'steel_frame_shelves_01', shelves: 'steel_frame_shelves_03' };
export async function loadProps() {
  const L = new GLTFLoader();
  await Promise.all(Object.entries(MODELS).map(async ([name, file]) => { const g = (await L.loadAsync(`../assets/models/${file}.glb`)).scene, list = []; g.updateMatrixWorld(true); if (name === 'shelf') { g.scale.setScalar(.1); g.updateMatrixWorld(true); } g.traverse(m => { if (m.isMesh) list.push({ geometry: m.geometry, material: m.material, matrix: m.matrixWorld.clone() }); }); prototype(name, () => list); }));
}

// Тюк: 2,3 × 1,05 × 1,15 м. Спрессован пластами, между шпагатами выпирает, по рёбрам торчат пучки
const TIES = [-.84, -.28, .28, .84], BX = [1.12, 1.07, .92, .84, .76, .56, .36, .28, .2, 0], YZ = [-1, -.89, .89, 1], XS = [...BX.map(v => -v), ...BX.slice(0, -1).reverse()];
const pressed = (xs, ys) => {                                    // xs и ys — где проходят рёбра сетки: вблизи частая, издалека редкая
  const nx = xs.length - 1, ny = ys.length - 1, b = new THREE.BoxGeometry(2.24, 1.03, 1.12, nx, ny, ny).toNonIndexed(), p = b.attributes.position, uv = b.attributes.uv, n = b.attributes.normal, k = 1 / scale('straw'), sum = new Map(), id = i => [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 1e3)).join();
  for (let i = 0; i < p.count; i++) { const x = xs[Math.round((p.getX(i) / 1.12 + 1) / 2 * nx)], y = .515 * ys[Math.round((p.getY(i) / .515 + 1) / 2 * ny)], z = .56 * ys[Math.round((p.getZ(i) / .56 + 1) / 2 * ny)]; Math.abs(n.getY(i)) > .5 ? uv.setXY(i, z * k, x * k) : Math.abs(n.getX(i)) > .5 ? uv.setXY(i, z * k, y * k) : uv.setXY(i, y * k, x * k);
    const h = q => rnd(Math.round(x * 210) + Math.round(y * 170) * 41 + Math.round(z * 190) * 377 + q) - .5, ex = Math.abs(x) / 1.12, ey = Math.abs(y) / .515, ez = Math.abs(z) / .56, c = Math.max(0, ey + ez - 1.88) * .32 + Math.max(0, ex + ey - 1.9) * .1 + Math.max(0, ex + ez - 1.9) * .1, tie = Math.max(...TIES.map(q => Math.exp(-(((x - q) / .075) ** 2)))), w = 1 - c + (.024 - .05 * tie) * (ex > .97 ? .2 : 1);
    p.setXYZ(i, x * (1 - c * .55) + h(1) * .045 * (ex > .97 ? 1 : .2), y * w + h(2) * .024 * (1 - tie) + .515, z * w + h(3) * .03 * (1 - tie)); }
  b.computeVertexNormals(); for (let i = 0; i < p.count; i++) { const q = id(i); if (!sum.has(q)) sum.set(q, new THREE.Vector3()); sum.get(q).add(new THREE.Vector3().fromBufferAttribute(n, i)); } for (let i = 0; i < p.count; i++) { const v = sum.get(id(i)).clone().normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return mergeVertices(b); };
prototype('bale', () => {
  const m = twin('straw'), base = m.onBeforeCompile; Object.assign(m, { vertexColors: false, color: new THREE.Color('#e2c07c') }); m.customProgramCacheKey = () => 'bale';
  m.onBeforeCompile = s => { base(s); s.vertexShader = 'varying vec3 vBp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBp = position;');
    s.fragmentShader = 'varying vec3 vBp;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { float sd = floor( vColor.r * 60. ), f = ( vBp.x + .014 * sin( vBp.y * 11. + vBp.z * 9. + sd ) + .008 * sin( vBp.y * 31. - vBp.z * 23. ) ) / .115 + vColor.r * 7., i = floor( f );
        #define BH( n ) fract( sin( ( n ) * 91.7 + sd ) * 4375.5 )
        float a = i + ( BH( i ) - .5 ) * .8; if ( f < a ) { i -= 1.; a = i + ( BH( i ) - .5 ) * .8; } float b = i + 1. + ( BH( i + 1. ) - .5 ) * .8; if ( f > b ) { i += 1.; a = b; b = i + 1. + ( BH( i + 1. ) - .5 ) * .8; }
        float gap = max( smoothstep( .13, .0, f - a ) * BH( i * 1.7 + 3. ), smoothstep( .13, .0, b - f ) * BH( i * 1.7 + 4.7 ) ), near = 1. - smoothstep( .006, .03, fwidth( vBp.x ) + fwidth( vBp.z ) * .4 ), side = step( abs( vBp.x ), 1.07 ) * ( .25 + .75 * near );
        diffuseColor.rgb *= mix( .98, ( .9 + .2 * BH( i + 11. ) ) * ( 1. - .34 * gap ), side ) * ( .8 + .2 * smoothstep( .0, .14, vBp.y ) ); }`); };
  const tw = new Kit(), loop = [[.546, .05], [.546, .965], [.526, 1], [.486, 1.0185], [-.486, 1.0185], [-.526, 1], [-.546, .965], [-.546, .05]]; for (const x of TIES) for (let i = 1; i < loop.length; i++) { const [z0, y0] = loop[i - 1], [z1, y1] = loop[i]; tw.bar([x, y0, z0], [x, y1, z1], .0042, ['matte', '#4c4b3e'], 5); }
  return [{ geometry: pressed(XS, YZ), far: pressed([-1.12, -.84, -.28, .28, .84, 1.12], [-1, 1]), material: m }, tw.build().children[0]];
});
// Пучки по рёбрам и граням: четыре рисунка, чтобы соседние тюки не повторялись
for (let v = 0; v < 4; v++) prototype('fuzz' + v, () => {
  const rnd = n => noise(n + v * 101); const pos = [], nor = [], tuv = [], C = new THREE.Vector3(), U = new THREE.Vector3(), V = new THREE.Vector3(), Nn = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < 58; i++) { const f = i % 6, A = f >> 1, s = f & 1 ? 1 : -1, H = [1.12, .515, .56], a = (A + 1) % 3, c = (A + 2) % 3, edge = i > 13, e = [0, 0, 0]; if (f === 2) continue; e[A] = s * (H[A] + .004); e[a] = (rnd(i + 7) * 2 - 1) * H[a] * .97; e[c] = (rnd(i + 11) * 2 - 1) * H[c] * .97; if (edge) { const w = rnd(i + 13) > .5 ? a : c; e[w] = (rnd(i + 17) > .5 ? 1 : -1) * H[w] * (.93 + rnd(i) * .08); }
    C.set(e[0], e[1] + .515, e[2]); Nn.set(0, 0, 0).setComponent(A, s); const t = rnd(i + 19) * 6.283, L = .13 + rnd(i + 23) * .07; U.set(0, 0, 0).setComponent(a, Math.cos(t)).setComponent(c, Math.sin(t)).addScaledVector(Nn, (rnd(i + 29) - .35) * .7).normalize(); V.crossVectors(Nn, U).normalize().addScaledVector(Nn, .3).normalize(); const v = i % 4;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { q.copy(C).addScaledVector(U, x * L).addScaledVector(V, y * L * .5); pos.push(q.x, q.y, q.z); q.copy(Nn).multiplyScalar(.7).setY(q.y + .5).normalize(); nor.push(q.x, q.y, q.z); tuv.push((v + (x + 1) / 2) / 4, (y + 1) / 2); } }
  const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); s.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); s.setAttribute('uv', new THREE.Float32BufferAttribute(tuv, 2));
  return { geometry: s, material: material('tuft') };
});
export const bale = (k, x, y, z, along = true, v = Math.floor(rnd(x * 11 + y * 3 + z * 5) * 4)) => { const at = [x, y, z, (along ? 0 : Math.PI / 2) + (rnd(x * 3 + y * 5 + z * 7) - .5) * .05 + (rnd(x * 2.3 + z * 1.7 + y) > .5 ? Math.PI : 0), 1, new THREE.Color('#ffffff').multiplyScalar(.84 + rnd(x * 7 + z * 3 + y) * .26)]; k.put('bale', ...at); return k.put('fuzz' + v, ...at); };

// Колесо радиусом 1 м и шириной 1 м; размер задаёт масштаб
export function wheel(k, x, z, r = .5, w = .3, lugs = 0, y = r) {
  const pts = [[.52, -.5], [.9, -.5], [.97, -.42], [1, -.28], [1, .28], [.97, .42], [.9, .5], [.52, .5]].map(([a, b]) => new THREE.Vector2(a * r, b * w));
  k.add(new THREE.LatheGeometry(pts, 40).rotateX(Math.PI / 2), 'rubber', x, y, z); const s = Math.sign(z) || 1;
  k.rodZ(r * .54, w * .7, 'white', x, y, z, 28); k.rodZ(r * .4, w * .74, 'zinc', x, y, z, 28); k.rodZ(r * .16, w * 1.02, 'steel', x, y, z, 16); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; k.rodZ(r * .035, w * .8, 'steel', x + Math.cos(a) * r * .3, y + Math.sin(a) * r * .3, z, 6); }
  for (let i = 0; i < lugs; i++) for (const e of [-1, 1]) k.add(new THREE.BoxGeometry(r * .1, r * .07, w * .52).rotateY(e * .6).translate(0, r * 1.02, e * w * .24).rotateZ((i + (e > 0 ? .5 : 0)) / lugs * 6.283), 'rubber', x, y, z);
}
const strip = (k, w, h, d, c, x, y, z) => k.box(w, h, d, c, x, y, z);
export function truckBody(k) {                                   // бортовой грузовик с платформой, 11 м. Нос смотрит в +X
  for (const z of [-.45, .45]) k.box(9.8, .22, .1, 'dark', -.4, .72, z); k.box(8.4, .14, 2.5, 'steel', -1.6, 1.05, 0); for (let i = 0; i < 12; i++) k.box(8.3, .05, .19, ['board', ['#a39c92', '#b3aa9c', '#968f86', '#ada59a'][i % 4]], -1.6, 1.19, -1.1 + i * .2, .008);
  for (const z of [-1.24, 1.24]) { for (let i = 0; i < 7; i++) k.box(.06, .16, .04, 'zinc', -5.4 + i * 1.28, 1.02, z); for (const y of [.46, .72]) k.box(3.1, .12, .04, 'zinc', .05, y, z); for (const x of [-1.3, .05, 1.4]) k.box(.05, .66, .05, 'steel', x, .42, z * .97); k.rod(.29, 1.05, 'zinc', 2.25, .66, z * .76, 28); for (const x of [1.95, 2.55]) k.add(arc(.29, .305, 0, 360, x - .025, x + .025), 'steel', 0, .66, z * .76); k.box(.02, .5, .4, 'rubber', -5.16, .3, z * .84); }
  k.box(.1, 1.7, 2.45, 'zinc', 2.6, 1.1, 0); for (let i = 0; i < 6; i++) k.box(.12, 1.6, .05, 'steel', 2.6, 1.15, -1 + i * .4);
  // Кабина: низ, остекление с наклонным лобовым, крыша со спойлером, спальный отсек
  const c = ['paint', '#dfe3e3'], c2 = ['paint', '#c9cecf']; k.add(slab([[3.02, .82], ...[153, 130, 110, 90, 70, 50, 27].map(a => [4.05 + Math.cos(a / 57.3) * .68, .52 + Math.sin(a / 57.3) * .68]), [5.12, .82], [5.2, 1.1], [5.16, 1.86], [3.02, 1.86]], 2.44, .05), c); k.box(2, .06, 1.6, 'dark', 4.05, 1.2, 0); k.box(1.9, .3, .9, 'dark', 4, .75, 0); k.add(slab([[3.1, 1.8], [5.1, 1.8], [4.82, 2.78], [3.1, 2.78]], 2.28, .03), 'glass'); k.add(slab([[3.02, 2.72], [4.96, 2.72], [4.78, 2.95], [4.3, 3.1], [3.02, 3.14]], 2.4, .06), c); k.add(slab([[3.05, 3.1], [4.35, 3.08], [3.75, 3.62], [3.05, 3.7]], 2, .08), c2);
  k.box(.62, 1, 2.42, c, 3.33, 1.8, 0, .04); for (const z of [-1, 1]) { k.beam([5.1, 1.82, z * 1.13], [4.84, 2.78, z * 1.13], .1, .1, c); k.box(.07, .98, .06, c, 4.42 - .42, 1.8, z * 1.15); k.box(.86, .05, .05, 'dark', 4.47, 1.83, z * 1.15); for (const x of [3.98, 4.96]) k.box(.012, 1, .012, 'dark', x, .95, z * 1.222); k.box(.98, .012, .012, 'dark', 4.47, .95, z * 1.222); k.box(.7, .03, .5, 'steel', 4.75, .42, z * .98); k.box(.3, .28, .06, 'dark', 3.3, .95, z * 1.2); k.push(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(4.05, .52, z * 1.21), q => q.add(arc(.64, .7, 24, 156, -.03, .035), 'dark')); }
  k.add(slab([[4.76, 2.78], [5.02, 2.7], [5, 2.76], [4.76, 2.86]], 2.2, .01), 'dark'); for (const z of [-.45, .5]) k.bar([5.13, 1.9, z], [5.0, 2.3, z + .55], .012, 'dark', 5); k.box(.05, .62, 1.7, 'dark', 5.17, 1.12, 0, .02); for (let i = 0; i < 6; i++) k.box(.03, .025, 1.62, 'zinc', 5.205, 1.17 + i * .1, 0); for (const z of [-.7, -.35, .35, .7]) k.box(.05, .06, .14, 'lamp', 4.86, 2.98, z, .01);
  for (const z of [-1, 1]) { k.box(.18, .03, .03, 'dark', 4.1, 1.66, z * 1.235); k.box(.1, .5, .24, 'dark', 5.05, 2, z * 1.42, .03); k.bar([4.9, 2.6, z * 1.2], [5.05, 2.45, z * 1.4], .02, 'dark'); k.box(.06, .2, .44, 'lamp', 5.19, .86, z * .92, .02); k.box(.05, .1, .3, 'accent', 5.17, .82, z * .9); }
  k.box(.12, .3, 2.4, 'dark', 5.14, .5, 0); k.box(.04, .11, .52, 'white', 5.21, .56, 0);
  for (const z of [-1.02, 1.02]) { for (const [a, b] of [[3.35, 4.75], [-5.1, -2.5]]) k.box(b - a, .05, .42, 'dark', (a + b) / 2, 1.0, z); }
  k.box(.1, .12, 2.4, 'dark', -5.7, .6, 0); for (const z of [-.95, .95]) { k.box(.05, .36, .08, 'dark', -5.68, .7, z); k.box(.05, .13, .46, 'dark', -5.76, .6, z); k.box(.03, .1, .26, 'accent', -5.79, .615, z * 1.06); k.box(.03, .1, .12, 'safety', -5.79, .615, z * .84); } k.box(.03, .11, .52, 'white', -5.76, .61, 0); for (let i = 0; i < 8; i++) k.box(.012, .05, .22, ['paint', i % 2 ? '#e9e6df' : '#c2382c'], -5.81, 1.1, -1.05 + i * .3);
}
export const TRUCK_WHEELS = [4.05, -3.2, -4.4].flatMap((x, i) => [-1.02, 1.02].map(z => ({ x, z, r: .52, w: .34, steer: i ? 0 : 1 })));
// Стяжки поверх тюков
export function straps(k) { for (let i = 0; i < 6; i++) { const x = -5.15 + i * 1.28; for (const z of [-1, 1]) { k.beam([x, 1.08, z * 1.25], [x, 3.27, z * 1.15], .055, .008, 'accent'); k.beam([x, 3.27, z * 1.15], [x, 3.345, z * 1.02], .055, .008, 'accent'); k.box(.07, .14, .05, 'zinc', x, 1.3, z * 1.25, .01); } k.beam([x, 3.345, -1.03], [x, 3.345, 1.03], .055, .008, 'accent'); } }
export function cargo(k) { for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) bale(k, -5.15 + i * 1.28, 1.24 + j * 1.045, 0, false); }
export const slab = (pts, w, b = .05) => { const h = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))); return new THREE.ExtrudeGeometry(h, { depth: w - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2 }).translate(0, 0, -w / 2 + b); };
export function tractor(k) {                                     // трактор
  const c = ['machine', '#ffb45a'], w = 'white';
  k.add(slab([[.75, 1.12], [3.3, 1.02], [3.46, 1.2], [3.42, 1.62], [3.1, 1.86], [.75, 2]], .92, .09), c); k.add(slab([[.6, .62], [3.3, .72], [3.3, 1.08], [.6, 1.16]], .58), 'dark'); k.add(slab([[.9, 1.2], [2.95, 1.16], [2.85, 1.56], [.9, 1.7]], .95, .01), 'dark');
  for (let i = 0; i < 9; i++) for (const z of [-.485, .485]) k.box(1.7, .012, .012, 'steel', 1.95, 1.24 + i * .04, z); k.box(.03, .42, .66, 'dark', 3.46, 1.2, 0, .01); for (const z of [-.24, .24]) k.box(.04, .13, .24, 'lamp', 3.46, 1.46, z, .02);
  k.box(.5, .42, .8, 'dark', 3.75, .62, 0, .05); for (let i = 0; i < 6; i++) k.box(.44, .5, .1, 'steel', 3.98, .6, -.33 + i * .13, .02);
  k.cyl(.06, .06, .9, 'zinc', .95, 1.9, .52, 14); k.cyl(.04, .04, .7, 'dark', .95, 2.75, .52, 12); k.cyl(.1, .1, .5, 'dark', 1.1, 1.8, -.4, 14);
  // кабина: каркас, стёкла, крыша с фонарями
  k.add(slab([[-1.18, 1.35], [.42, 1.2], [.62, 1.72], [.42, 2.86], [-1.12, 2.86], [-1.28, 1.9]], 1.44, .03), 'glass'); for (const z of [-.74, .74]) { for (const [p, q] of [[[.42, 1.2], [.62, 1.72]], [[.62, 1.72], [.42, 2.86]], [[-1.18, 1.35], [-1.28, 1.9]], [[-1.28, 1.9], [-1.12, 2.86]], [[-.42, 1.4], [-.38, 2.86]], [[-1.18, 1.35], [.42, 1.2]]]) k.beam([...p, z], [...q, z], .07, .06, 'dark'); k.bar([-.32, 1.75, z * 1.05], [-.32, 2.1, z * 1.05], .016, 'zinc', 6); }
  for (const x of [.6, -1.24]) k.beam([x, x > 0 ? 1.74 : 1.92, -.72], [x, x > 0 ? 1.74 : 1.92, .72], .05, .05, 'dark'); k.add(slab([[-1.4, 2.88], [.66, 2.88], [.74, 2.98], [.55, 3.12], [-1.25, 3.14], [-1.42, 3.02]], 1.66, .06), w); for (const z of [-.6, -.36, .36, .6]) { k.box(.04, .1, .18, 'lamp', .74, 2.93, z, .01); k.box(.04, .1, .18, 'lamp', -1.43, 2.93, z, .01); } k.cyl(.06, .05, .12, 'safety', -1.1, 3.14, .55, 14);
  for (const z of [-1, 1]) { k.bar([.6, 2.6, z * .74], [.78, 2.55, z * 1.12], .015, 'dark', 6); k.box(.05, .36, .2, 'dark', .8, 2.3, z * 1.14, .02); for (let i = 0; i < 3; i++) k.box(.34, .04, .3, 'steel', .28, .52 + i * .28, z * (.98 - i * .08)); for (const x of [.1, .46]) k.bar([x, .5, z], [x, 1.2, z * .82], .018, 'dark', 6); k.box(.7, .5, .34, 'dark', .75, .62, z * .62, .06); }
  for (const z of [-1.02, 1.02]) { k.push(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(-.6, .92, z), k => { k.add(arc(.99, 1.04, 15, 150, -.3, .3), c); }); k.push(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(2.55, .6, z * .9), k => k.add(arc(.68, .71, 40, 140, -.2, .2), 'dark')); }
}
export const TRACTOR_WHEELS = [-1.02, 1.02].flatMap(z => [{ x: -.6, z, r: .92, w: .52, lugs: 18 }, { x: 2.55, z: z * .9, r: .6, w: .38, lugs: 18, steer: 1 }]);
export const BALER_WHEELS = [-4.7, -5.9].flatMap(x => [-1.05, 1.05].map(z => ({ x: x + 1.6, z, r: .55, w: .42, lugs: 18 })));
export function balerReel(k) { k.rodZ(.3, 2.1, 'steel', 0, 0, 0); for (let i = 0; i < 13; i++) for (let a = 0; a < 6; a++) k.bar([0, 0, -.98 + i * .163], [Math.cos(a * 1.05) * .44, Math.sin(a * 1.05) * .42, -.98 + i * .163], .008, 'zinc', 4); }
export function baler(k) { k.at(1.6, 0, 0, 0, balerParts); }      // начало координат — сцепка
function balerParts(k) {
  k.bar([-1.6, .7, 0], [-3.4, .7, 0], .07, 'steel'); k.bar([-1.4, .95, 0], [-3.4, .95, 0], .07, 'safety'); for (const z of [-.2, .2]) k.bar([-1.3, 1.1, z], [-3.5, 1.05, z * .5], .015, 'rubber', 6);
  const b = ['accent', '#d08a78'], d = ['accent', '#a86a5a'];   // пресс: кожух с крышками, рама, маховик, подборщик
  k.add(slab([[-6.95, 1.02], [-3.3, 1.02], [-3.15, 1.35], [-3.6, 2.5], [-4.6, 2.86], [-6.7, 2.62], [-7, 2.2]], 1.5, .08), b);
  for (const z of [-1, 1]) { for (const [x0, x1, t] of [[-4.75, -3.55, b], [-5.75, -4.85, d], [-6.75, -5.85, b]]) { k.box(x1 - x0, 1.05, .05, t, (x0 + x1) / 2, 1.18, z * .77, .03); k.box(.05, .16, .03, 'dark', x1 - .12, 1.65, z * .81, .01); for (const y of [1.3, 2.1]) k.box(.1, .05, .03, 'dark', x0 + .1, y, z * .81, .01); } k.box(3.9, .14, .12, 'dark', -5.05, .86, z * .7); k.box(.5, .2, .02, 'safety', -5.3, 2.32, z * .78, .005); k.beam([-6.6, 1, z * .72], [-7.6, .82, z * .5], .08, .08, 'dark'); }
  k.rodZ(.42, .1, 'dark', -3.15, 1.75, -.2, 32); k.rodZ(.46, .05, 'steel', -3.15, 1.75, -.2, 32); k.box(.9, .05, .9, 'dark', -5.2, 2.8, 0); for (const z of [-.45, .45]) { k.bar([-6.4, 2.65, z], [-6.4, 3.05, z], .02, 'safety', 6); k.bar([-4.8, 2.8, z], [-4.8, 3.2, z], .02, 'safety', 6); k.bar([-6.4, 3.05, z], [-4.8, 3.2, z], .02, 'safety', 6); }
  for (const z of [-1.08, 1.08]) k.box(.95, .62, .05, d, -3.25, .2, z, .02); for (let i = 0; i < 12; i++) k.bar([-2.75, .86, -.95 + i * .173], [-3.7, .8, -.95 + i * .173], .012, 'dark', 5);
  k.box(1.7, .06, 1.2, 'steel', -7.7, .8, 0); for (let i = 0; i < 5; i++) k.rodZ(.05, 1.15, 'zinc', -7.1 - i * .32, .86, 0); bale(k, -7.75, .92, 0); for (const z of [-.6, .6]) k.box(.05, .1, .2, 'accent', -7, 1.1, z);
  for (const z of [-1.05, 1.05]) { k.box(2.5, .04, .46, 'dark', -5.3, 1.16, z, .01); }
}
export function loader(k) {                                      // погрузчик с захватом для тюков. Кабина открыта: водителя видно
  const c = ['paint', '#dfa423']; k.box(1.18, .62, 1.12, c, -.64, .42, 0, .1); for (const z of [-.572, .572]) { k.box(.7, .3, .012, ['paint', '#3a3f40'], -.7, .58, z); for (let i = 0; i < 5; i++) k.box(.5, .02, .016, 'steel', -.7, .64 + i * .045, z); } k.box(.3, .3, .02, ['paint', '#3a3f40'], -1.34, 1.05, 0); k.box(.04, .06, .7, 'safety', -1.33, 1.38, 0); k.box(.55, .5, 1.1, c, -1.05, .95, 0, .1); k.box(1.1, .12, 1.05, 'dark', .3, .42, 0); k.box(.2, .55, 1.05, c, .72, .45, 0, .04);
  k.box(.5, .12, .5, 'dark', -.35, 1.05, 0, .04); k.box(.12, .55, .48, 'dark', -.66, 1.12, 0, .04); for (const z of [-.5, .5]) { k.bar([.72, .95, z], [.4, 2.25, z], .035, 'dark'); k.bar([-1.05, 1.4, z], [-.85, 2.25, z], .035, 'dark'); } k.box(1.5, .06, 1.12, 'dark', -.22, 2.23, 0); for (let i = 0; i < 6; i++) k.box(.05, .05, 1.1, 'dark', -.8 + i * .23, 2.27, 0);
  k.bar([.7, .95, 0], [.38, 1.3, 0], .03, 'dark'); k.push(new THREE.Matrix4().makeRotationZ(.6).setPosition(.36, 1.32, 0), k => k.add(new THREE.TorusGeometry(.17, .018, 8, 24).rotateX(Math.PI / 2), 'dark'));
  for (const z of [-.52, .52]) { } k.cyl(.055, .045, .13, 'accent', -.86, 2.31, 0, 16); for (const z of [-.4, .4]) k.box(.05, .12, .16, 'white', .78, 2.05, z);
}
export const LOADER_WHEELS = [-.52, .52].flatMap(z => [{ x: .62, z, r: .36, w: .24, lugs: 18 }, { x: -.95, z: z * .92, r: .28, w: .2, lugs: 18, steer: -1 }]);
export const loaderMast = k => { for (const z of [-.33, .33]) { k.box(.12, 2.5, .09, 'steel', 1.05, .2, z); k.cyl(.035, .035, 1.7, 'stainless', .96, .3, z * .8, 12); } for (const y of [.35, 1.5, 2.6]) k.box(.08, .08, .7, 'steel', 1.02, y, 0); };
export const loaderInner = k => { for (const z of [-.26, .26]) k.box(.09, 2.45, .07, 'zinc', 1.13, .2, z); k.box(.08, .08, .56, 'zinc', 1.13, 2.58, 0); for (const z of [-.12, .12]) k.box(.02, 2.3, .03, 'dark', 1.16, .3, z); };
export const loaderFork = k => {                                  // ноль — верх вил
  k.box(.08, .55, 1.1, 'steel', 1.22, .02, 0); for (const y of [.14, .5]) k.box(.05, .1, 1.16, 'dark', 1.27, y, 0); for (const z of [-.42, .42]) { k.box(1.95, .05, .13, 'zinc', 2.26, -.05, z); k.box(.06, .62, .13, 'steel', 1.29, -.05, z); } for (let i = 0; i < 6; i++) k.box(.03, 1, .03, 'steel', 1.24, .55, -.5 + i * .2); k.box(.04, .04, 1.04, 'steel', 1.24, 1.53, 0); };

// Легковая машина. Цвет кузова задаёт экземпляр
export function carBody(kit, paint = ['paint', '#ffffff']) {
  const c = paint; kit.add(slab([[-2.05, .34], [2.02, .3], [2.1, .58], [1.95, .78], [.95, .96], [-1.6, 1], [-2.08, .9]], 1.72, .07), c); kit.add(slab([[-1.55, .96], [1.02, .92], [.3, 1.42], [-1.05, 1.44]], 1.46, .05), 'glass'); kit.add(slab([[-1.1, 1.4], [.34, 1.38], [.2, 1.48], [-1, 1.5]], 1.42, .04), c); for (const z of [-.72, .72]) { kit.beam([1, .94, z], [.32, 1.42, z], .05, .05, c); kit.beam([-1.55, .98, z], [-1.06, 1.44, z], .07, .06, c); kit.beam([-.3, .96, z], [-.3, 1.44, z], .06, .05, c); }
  for (const a of [-1.28, 1.3]) for (const z of [-.8, .8]) kit.push(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(a, .35, z), k => k.add(arc(.36, .43, 8, 172, -.08, .08), 'dark')); for (const e of [-.6, .6]) { kit.box(.06, .13, .34, 'lamp', 2.03, .6, e); kit.box(.06, .14, .3, 'accent', -2.06, .7, e); } kit.box(.03, .1, .5, 'white', 2.1, .44, 0); kit.box(.03, .1, .5, 'white', -2.1, .62, 0); }
export const CAR_WHEELS = [1.3, -1.28].flatMap((x, i) => [-.76, .76].map(z => ({ x, z, r: .35, w: .24, lugs: -1, steer: i ? 0 : 1 })));

// Колёса одной машины: крутятся от пройденного пути, управляемые поворачивают
const wheelParts = lugs => { const k = new Kit(); if (lugs < 0) { k.rodZ(.5, .3, 'rubber', 0, 0, 0, 22); k.rodZ(.33, .31, 'dark', 0, 0, 0, 18); for (let i = 0; i < 5; i++) k.add(new THREE.BoxGeometry(.09, .3, .32).translate(0, .15, 0).rotateZ(i * 1.2566), 'zinc'); k.rodZ(.08, .33, 'zinc', 0, 0, 0, 10); return k.build(); } wheel(k, 0, 0, .5, .3, lugs, 0); for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * 6.283; k.rodZ(.034, .235, 'dark', Math.cos(a) * .2, Math.sin(a) * .2, 0, 10); } if (!lugs) for (let i = 0; i < 40; i++) for (const z of [-.1, 0, .1]) k.add(new THREE.BoxGeometry(.03, .012, .07).translate(0, .5, z).rotateZ((i + (z ? .5 : 0)) / 40 * 6.283), 'rubber'); return k.build(); }, cacheW = {};
export function wheels(list, copies = 1) {
  const g = new THREE.Group(), o = new THREE.Object3D(), src = cacheW[list[0].lugs ?? 0] ??= wheelParts(list[0].lugs ?? 0), all = src.children.map(m => { const im = new THREE.InstancedMesh(m.geometry, m.material, list.length * copies); im.frustumCulled = false; im.receiveShadow = true; im.castShadow = true; g.add(im); return im; }); o.rotation.order = 'YZX';
  g.userData.turn = (dist, steer = 0, at = 0, base) => { list.forEach((w, i) => { o.position.set(w.x, w.r, w.z); o.rotation.set(0, (w.steer ?? 0) * steer, -dist / w.r); o.scale.set(w.r / .5, w.r / .5, w.w / .3); o.updateMatrix(); if (base) o.matrix.premultiply(base); for (const m of all) m.setMatrixAt(at * list.length + i, o.matrix); }); for (const m of all) m.instanceMatrix.needsUpdate = true; };
  return g;
}
