// Деревья: снимки подробной 3D-модели (Poly Haven, CC0) с восьми сторон и двух высот.
// На каждое дерево — один прямоугольник, повёрнутый к камере, со своими нормалями: свет ложится как на объём.
import * as THREE from '../vendor/three.module.js';
import { texture } from './materials.js';
import { rnd } from './kit.js';
export const TREES = { broad: { file: 'island_tree_01', half: 3.452, cy: 2.514 }, wide: { file: 'island_tree_02', half: 2.986, cy: 1.703 } };
export function forest(kind, list, { tint = ['#ffffff', '#ffffff'], sun }) {
  const T = TREES[kind], g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2);
  g.index = q.index; for (const k of ['position', 'uv', 'normal']) g.setAttribute(k, q.attributes[k]); g.instanceCount = list.length;
  const a = new Float32Array(list.length * 4), b = new Float32Array(list.length * 4), c0 = new THREE.Color(tint[0]), c1 = new THREE.Color(tint[1]), c = new THREE.Color();
  list.forEach(([x, y, z, s], i) => { a.set([x, y, z, s], i * 4); c.lerpColors(c0, c1, rnd(i + 8)).multiplyScalar(.82 + rnd(i + 9) * .36); b.set([c.r, c.g, c.b, rnd(i + 5)], i * 4); });
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(b, 4));
  const HEAD = `attribute vec4 aP, aC; varying vec2 vA; varying vec3 vT; varying mat3 vB; varying float vF; uniform vec3 uEye;
    void treePos(out vec3 wp, out vec2 tuv, vec3 eye){
      vec3 c = aP.xyz + vec3(0., ${T.cy.toFixed(3)} * aP.w, 0.), d = eye - c; float az = atan(d.x, d.z), el = atan(d.y, length(d.xz)); vec3 r = vec3(cos(az), 0., -sin(az)), v = normalize(d), up = normalize(cross(v, r));
      vec3 u = normalize(mix(vec3(0., 1., 0.), up, smoothstep(.1, .8, el)));
      wp = c + (r * position.x + u * position.y) * ${T.half.toFixed(3)} * aP.w;
      float k = floor(mod(az / 6.28318 * 8. + aC.w * 8. + .5, 8.)), row = el > .45 ? 0. : 1.; vF = (position.y * ${T.half.toFixed(3)} / ${T.cy.toFixed(3)} + 1.) / mix(.32, .13, row); tuv = (vec2(k, row) + clamp(uv, .004, .996)) / vec2(8., 2.); vB = mat3(r, up, v); }\n`;
  const eye = { value: new THREE.Vector3(0, 40, 100) }, col = { value: texture('../trees/' + T.file + '_col.webp', true) }, nor = { value: texture('../trees/' + T.file + '_nor.webp') };
  const m = new THREE.MeshStandardMaterial({ roughness: .85, alphaTest: .3, alphaToCoverage: true, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uEye: eye, tC: col, tN: nor, uSun: { value: sun } });
    s.vertexShader = HEAD + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed; treePos(transformed, vA, uEye); vT = aC.rgb;');
    s.fragmentShader = 'varying vec2 vA; varying vec3 vT; varying mat3 vB; varying float vF; uniform sampler2D tC, tN; uniform vec3 uSun;\n' + s.fragmentShader
      .replace('#include <map_fragment>', 'vec4 tc = texture2D(tC, vA); vec2 ts = vA * vec2(4096., 1024.); float mip = max(0., log2(max(length(dFdx(ts)), length(dFdy(ts))))); diffuseColor.rgb *= tc.rgb * mix(vec3(.4, .42, .2), vT * 1.55, smoothstep(.15, 1., vF)); diffuseColor.a = tc.a * (1. + mip * .28);')
      .replace('#include <normal_fragment_maps>', 'vec3 tn = texture2D(tN, vA).xyz * 2. - 1.; normal = normalize((viewMatrix * vec4(vB * normalize(tn + vec3(0., .25, .35)), 0.)).xyz);')
      .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * vec3(1., .95, .55) * pow(max(dot(-vB[2], uSun), 0.), 2.) * .8;\n#include <opaque_fragment>');
  };
  const dm = new THREE.MeshDepthMaterial({ alphaTest: .42, side: THREE.DoubleSide });
  dm.onBeforeCompile = s => { s.uniforms.uEye = { value: sun.clone().multiplyScalar(4000) }; s.uniforms.tC = col; s.vertexShader = HEAD + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed; treePos(transformed, vA, uEye);'); s.fragmentShader = 'varying vec2 vA; uniform sampler2D tC;\n' + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.a = texture2D(tC, vA).a;'); };
  const mesh = new THREE.Mesh(g, m); mesh.customDepthMaterial = dm; mesh.frustumCulled = false;
  return { mesh, update: (t, cam) => { if (cam) eye.value.copy(cam.position); }, still: true, cast: true, flat: true };
}
