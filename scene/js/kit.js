// Набор для сборки: все неподвижные детали складываются в одну сетку с цветом
// в вершинах, поэтому вся сцена рисуется за несколько вызовов.
import * as THREE from '../vendor/three.module.js';
export const RAD = Math.PI / 180;
export const rnd = i => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };

export function arc(rIn, rOut, from, to, x0, x1, seg = 24) {   // кольцевой сектор вокруг оси X
  const s = new THREE.Shape(); seg = Math.max(seg, 28);
  if (to - from >= 360) {
    s.absarc(0, 0, rOut, 0, Math.PI * 2, false);
    if (rIn > 0) { const h = new THREE.Path(); h.absarc(0, 0, rIn, 0, Math.PI * 2, true); s.holes.push(h); }
  } else { s.absarc(0, 0, rOut, from * RAD, to * RAD, false); s.absarc(0, 0, rIn, to * RAD, from * RAD, true); s.closePath(); }
  const g = new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false, curveSegments: seg });
  return g.rotateY(Math.PI / 2).translate(x0, 0, 0);
}

export class Kit {
  constructor(C) { this.C = C; this.parts = []; this.count = 0; this.m = new THREE.Matrix4(); }
  at(x, y, z, ry, fn) {
    const keep = this.m.clone();
    this.m.multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); fn(this); this.m.copy(keep); return this;
  }
  add(geo, color, x = 0, y = 0, z = 0) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).translate(x, y, z).applyMatrix4(this.m);
    this.parts.push([g.attributes.position.array, new THREE.Color(this.C[color] ?? color)]); this.count += g.attributes.position.count; return this;
  }
  box(w, h, d, color, x, y, z) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z); }          // y — низ детали
  cyl(r0, r1, h, color, x, y, z, seg = 14) { if (seg > 8) seg = Math.round(seg * 1.7); return this.add(new THREE.CylinderGeometry(r1, r0, h, seg), color, x, y + h / 2, z); }
  rod(r, len, color, x, y, z, seg = 22) { return this.add(new THREE.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2), color, x, y, z); }
  rodZ(r, len, color, x, y, z, seg = 22) { return this.add(new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2), color, x, y, z); }
  beam(a, b, w, h, color) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.BoxGeometry(w, h, A.distanceTo(B));
    const o = new THREE.Object3D(); o.position.copy(A).add(B).multiplyScalar(.5); o.lookAt(B); o.updateMatrix();
    return this.add(g.applyMatrix4(o.matrix), color);
  }
  pipe(pts, r, color, seg = 14) {                                // труба с прямыми участками и скруглёнными углами
    const P = pts.map(p => new THREE.Vector3(...p)), path = new THREE.CurvePath(); let last = P[0];
    for (let i = 1; i < P.length - 1; i++) {
      const c = Math.min(r * 3, P[i].distanceTo(P[i - 1]) / 2, P[i].distanceTo(P[i + 1]) / 2);
      const a = P[i].clone().lerp(P[i - 1], c / P[i].distanceTo(P[i - 1])), b = P[i].clone().lerp(P[i + 1], c / P[i].distanceTo(P[i + 1]));
      path.add(new THREE.LineCurve3(last, a)); path.add(new THREE.QuadraticBezierCurve3(a, P[i], b)); last = b;
    }
    path.add(new THREE.LineCurve3(last, P.at(-1)));
    return this.add(new THREE.TubeGeometry(path, P.length * 9, r, seg), color);
  }
  build() {
    const pos = new Float32Array(this.count * 3), col = new Float32Array(this.count * 3); let o = 0;
    for (const [p, c] of this.parts) { pos.set(p, o); for (let i = 0; i < p.length; i += 3) { col[o + i] = c.r; col[o + i + 1] = c.g; col[o + i + 2] = c.b; } o += p.length; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }));
    mesh.castShadow = mesh.receiveShadow = true; return mesh;
  }
}

// Поток кусочков вдоль ломаной: солома, масса, вода.
export function stream(C, pts, { n, size, color, speed, jitter = .15, tumble = 1 }) {
  const P = pts.map(p => new THREE.Vector3(...p)), len = [0];
  for (let i = 1; i < P.length; i++) len.push(len[i - 1] + P[i].distanceTo(P[i - 1]));
  const J = Array.isArray(jitter) ? jitter : [jitter, jitter / 2, jitter], L = len.at(-1), im = new THREE.InstancedMesh(new THREE.BoxGeometry(...size), new THREE.MeshLambertMaterial({ color: C[color] ?? color, flatShading: true }), n);
  im.frustumCulled = false; const o = new THREE.Object3D();
  return { mesh: im, update(t) {
    for (let i = 0; i < n; i++) {
      const d = ((i + rnd(i) * .8) / n * L + t * speed) % L; let k = 1; while (len[k] < d) k++;
      o.position.lerpVectors(P[k - 1], P[k], (d - len[k - 1]) / (len[k] - len[k - 1]));
      o.position.x += (rnd(i + 5) - .5) * 2 * J[0]; o.position.y += (rnd(i + 9) - .5) * 2 * J[1]; o.position.z += (rnd(i + 13) - .5) * 2 * J[2];
      o.rotation.set(rnd(i + 2) * tumble, rnd(i + 3) * 6.28 * tumble, rnd(i + 4) * tumble); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    } im.instanceMatrix.needsUpdate = true; } };
}

export function steam(C, at, { n = 16, rise = 5, r = .7, size = .8, speed = .16, drift = 1.2, opacity = .94, color = 'steam' } = {}) {
  const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(size * .62, 1), new THREE.MeshLambertMaterial({ color: C[color], emissive: C[color], emissiveIntensity: .3, flatShading: true, transparent: true, opacity, depthWrite: opacity > .9,
    blending: THREE.CustomBlending, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }), n = Math.round(n * 1.8));
  im.layers.set(1); im.frustumCulled = false; const o = new THREE.Object3D();
  return { mesh: im, update(t) {
    for (let i = 0; i < n; i++) { const k = (i / n + t * speed) % 1, a = rnd(i) * 6.28;
      o.position.set(at[0] + Math.cos(a) * r * (.5 + k) + k * k * drift, at[1] + k * rise, at[2] + Math.sin(a) * r * (.5 + k));
      o.rotation.y = a; o.scale.setScalar(Math.sin(Math.min(1, k * 1.15 + .12) * Math.PI) * (.45 + rnd(i + 17) * .75) + .03); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
    im.instanceMatrix.needsUpdate = true; } };
}
