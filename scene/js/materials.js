// Физические материалы. Фото-текстуры Poly Haven (CC0), сжаты в assets/tex. Размер узора задан в метрах.
import * as THREE from '../vendor/three.module.js';
const cache = new Map(), wait = [];
export const texture = (path, srgb) => { const id = path + srgb; if (!cache.has(id)) { let ok; wait.push(new Promise(r => ok = r)); const t = new THREE.Texture(); t.flipY = false;   // картинки распаковываются в фоне и не тормозят загрузку
  fetch('../assets/tex/' + path).then(r => { if (!r.ok) throw r.status; return r.blob(); }).then(b => createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then(b => { t.image = b; t.needsUpdate = true; ok(); }).catch(() => { console.error('нет текстуры ' + path); ok(); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; cache.set(id, t); } return cache.get(id); };
export const texturesReady = () => Promise.all(wait);
//                 текстура, м на узор, оттенок, шероховатость, металл, рельеф
const D = {
  floor:       ['smooth_concrete_floor', 5, '#b9b8b2', .5, 0, .35],
  slab:        ['concrete_wall_008', 4, '#c3c0b8', .9, 0, .6],
  wall:        ['white_plaster_02', 3, '#efece4', .9, 0, .5],
  plinth:      ['concrete_wall_008', 3, '#a3a19b', .92, 0, .7],
  panelWall:   ['box_profile_metal_sheet', 2.2, '#dfe3e2', .5, .25, .8, 'flat'],
  factory:     ['box_profile_metal_sheet', 2.4, '#b9c4ca', .55, .25, .8, 'flat'],
  roof:        ['box_profile_metal_sheet', 2.2, '#7f8e98', .5, .3, .9, 'flat'],
  brick:       ['factory_brick', 3, '#ffffff', .9, 0, 1],
  tile:        ['clay_roof_tiles_02', 2.4, '#ffffff', .85, 0, 1],
  machine:     ['painted_concrete', 1.6, '#3d7a72', .36, .1, .12, 'flat'],
  machineDark: ['painted_concrete', 1.6, '#2f5a57', .42, .1, .12, 'flat'],
  accent:      ['painted_concrete', 1.6, '#cf6a45', .38, .1, .12, 'flat'],
  safety:      ['painted_concrete', 1.6, '#e3ad22', .42, .05, .1, 'flat'],
  steel:       ['metal_plate', 1.5, '#5b626a', .5, .75, .15, 'flat'],
  stainless:   ['blue_metal_plate', 2.2, '#d3d6d8', .27, 1, .06, 'flat'],
  zinc:        ['metal_plate', 1.4, '#b4babd', .42, .9, .12, 'flat'],
  dark:        ['metal_plate', 1, '#26292c', .6, .3, .1, 'flat'],
  rubber:      [null, 1, '#1d1e1f', .85, 0, 0],
  straw:       ['straw', .9, '#c9a968', .95, 0, 1.1],
  strawLoose:  [null, 1, '#d6b878', .9, 0, 0],
  fiber:       ['gravel_floor', .9, '#c9a878', .95, 0, 1.4, 'flat'],
  pulp:        ['straw', .34, '#b7935f', .62, 0, .95],
  asphalt:     ['asphalt_02', 4, '#77787a', .95, 0, .8],
  paving:      ['concrete_pavement', 3, '#b3afa6', .92, 0, 1],
  line:        [null, 1, '#d9a928', .6, 0, 0],
  white:       [null, 1, '#eceae4', .5, 0, 0],
  board:       ['painted_concrete', 1, '#a88562', .8, 0, .2, 'flat'],
  paint:       [null, 1, '#ffffff', .45, .05, 0],
  matte:       [null, 1, '#ffffff', .85, 0, 0],
  glassware:   [null, 1, '#d5e6e8', .08, .1, 0],
  lamp:        [null, 1, '#ffffff', .3, 0, 0],
};
const made = new Map();
export function material(name) {
  if (made.has(name)) return made.get(name);
  if (name === 'glass') { const m = new THREE.MeshStandardMaterial({ color: '#40555c', roughness: .06, metalness: .55, envMapIntensity: 1.25, vertexColors: true }); made.set(name, m); return m; }
  if (name === 'glassware') { const m = new THREE.MeshPhysicalMaterial({ color: '#e4f1f2', roughness: .04, metalness: 0, transparent: true, opacity: .32, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 2, vertexColors: true }); made.set(name, m); return m; }
  if (name === 'pane') { const m = new THREE.MeshStandardMaterial({ color: '#a9c3c9', roughness: .05, metalness: .2, transparent: true, opacity: .26, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6, vertexColors: true }); made.set(name, m); return m; }     // прозрачное: видно, что внутри
  if (name === 'tuft' || name === 'tufts') {                      // пучок стеблей на прозрачном фоне. У tufts четыре рисунка чередуются
    const m = new THREE.MeshStandardMaterial({ map: texture('straw_tuft.webp', true), alphaMap: texture('straw_tuft_a.webp'), roughness: .85, alphaTest: .3, alphaToCoverage: true, side: THREE.DoubleSide, envMapIntensity: .8 });
    m.onBeforeCompile = s => { if (name === 'tufts') s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv.x = (vMapUv.x + float(gl_InstanceID % 4)) * .25; vAlphaMapUv = vMapUv;');
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; m.customProgramCacheKey = () => name; made.set(name, m); return m; }
  if (name === 'litter') { const m = new THREE.MeshStandardMaterial({ map: texture('straw_litter.webp', true), alphaMap: texture('straw_litter_a.webp'), roughness: .9, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); made.set(name, m); return m; }
  if (name === 'water') { const m = new THREE.MeshStandardMaterial({ color: '#51707a', roughness: .08, metalness: .1, vertexColors: true }); made.set(name, m); return m; }
  const [tex, , color, roughness, metalness, relief, flat] = D[name] ?? D.paint, m = new THREE.MeshStandardMaterial({ color, roughness, metalness, vertexColors: true, side: THREE.DoubleSide });
  if (tex) { m.normalMap = texture(tex + '_nor.webp'); m.normalScale.set(relief, relief);
    if (flat) { m.roughnessMap = texture(tex + '_arm.webp'); m.roughness = roughness * 1.5; } else { m.map = texture(tex + '_col.webp', true); m.roughnessMap = texture(tex + '_arm.webp'); m.roughness = Math.min(1, roughness * 1.15); } }
  if (['machine', 'machineDark', 'accent', 'safety', 'steel', 'zinc', 'stainless'].includes(name)) wear(m, name === 'stainless' ? .35 : 1);
  else if (m.map && !['tile', 'brick'].includes(name)) name === 'straw' ? straws(m) : name === 'pulp' ? pulpy(m) : neutral(m, .25, name === 'floor' ? .55 : 1);
  if (name === 'lamp') { m.emissive.set('#fff2d8'); m.emissiveIntensity = 2.5; }
  made.set(name, m); return m;
}
export const twin = name => { const s = material(name), m = s.clone(); m.onBeforeCompile = s.onBeforeCompile; m.customProgramCacheKey = s.customProgramCacheKey; return m; };
export const scale = name => (D[name] ?? [0, 1])[1];
// Из снимка берём только фактуру: пятна и зерно. Сам цвет задаёт палитра
function neutral(m, sat, k) {
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `vec3 tm = textureLod(map, vec2(.5), 10.).rgb, tr = texture2D(map, vMapUv).rgb / max(tm, vec3(.02)); tr *= mix(vec3(1.), texture2D(map, vMapUv.yx * .23 + .4).rgb / max(tm, vec3(.02)), .45); float tl = dot(tr, vec3(.3, .6, .1)); diffuseColor.rgb *= mix(vec3(1.), mix(vec3(tl), tr, ${sat.toFixed(2)}), ${k.toFixed(2)});`); };
  m.customProgramCacheKey = () => 'neutral' + sat + k;
}
// Солома: узор из отдельных стеблей, крупные пятна темнее и светлее, чтобы повтор не читался
function straws(m) {
  m.onBeforeCompile = s => { s.fragmentShader = `float sh(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.55); }
float sn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(sh(i), sh(i+vec2(1,0)), f.x), mix(sh(i+vec2(0,1)), sh(i+vec2(1,1)), f.x), f.y); }\n` + s.fragmentShader.replace('#include <map_fragment>', 'vec3 tm = textureLod(map, vec2(.5), 10.).rgb; diffuseColor.rgb *= pow(texture2D(map, vMapUv).rgb / max(tm, vec3(.02)), vec3(.92)) * (.8 + .26 * sn(vMapUv * 1.7) + .16 * sn(vMapUv * 5.3));'); };
  m.customProgramCacheKey = () => 'straws';
}
// Сырая масса: мелкие спутанные волокна, влажные места темнее и блестят
function pulpy(m) {
  m.onBeforeCompile = s => { s.fragmentShader = `float ph(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.55); }
float pn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(ph(i), ph(i+vec2(1,0)), f.x), mix(ph(i+vec2(0,1)), ph(i+vec2(1,1)), f.x), f.y); }
float wet;\n` + s.fragmentShader
    .replace('#include <map_fragment>', 'vec3 tm = textureLod(map, vec2(.5), 10.).rgb; wet = smoothstep(.35, .8, .6 * pn(vMapUv * .9) + .4 * pn(vMapUv * 3.1)); float fb = dot(texture2D(map, vMapUv).rgb / max(tm, vec3(.02)), vec3(.33)) * .6 + dot(texture2D(map, vMapUv.yx * .43 + .3).rgb / max(tm, vec3(.02)), vec3(.33)) * .4; diffuseColor.rgb *= pow(fb, .8) * mix(1.1, .74, wet);')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(.8, .3, wet);'); };
  m.customProgramCacheKey = () => 'pulpy';
}
// Следы работы: пыль внизу и на горизонтальных местах, лёгкие разводы. Без этого металл выглядит пластиковым
function wear(m, k) {
  m.customProgramCacheKey = () => 'wear' + k;
  m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vWp, vWn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = (modelMatrix * vec4(position, 1.)).xyz; vWn = normalize(mat3(modelMatrix) * objectNormal);');
    s.fragmentShader = `varying vec3 vWp, vWn;
float wh(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float wn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(wh(i), wh(i+vec3(1,0,0)), f.x), mix(wh(i+vec3(0,1,0)), wh(i+vec3(1,1,0)), f.x), f.y), mix(mix(wh(i+vec3(0,0,1)), wh(i+vec3(1,0,1)), f.x), mix(wh(i+vec3(0,1,1)), wh(i+vec3(1,1,1)), f.x), f.y), f.z); }
float wDust;\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float w1 = wn3(vWp * 1.7), w2 = wn3(vWp * vec3(9., 2.2, 9.)), w3 = wn3(vWp * 23.);
        wDust = clamp((1. - smoothstep(.1, 1.1, vWp.y)) * .5 * w1 + max(vWn.y, 0.) * (.18 + .34 * w1 * w3), 0., .7) * ${k.toFixed(2)};
        diffuseColor.rgb *= 1. - .16 * w2 * ${k.toFixed(2)}; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.50, .42, .30), wDust);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = clamp(mix(roughnessFactor * (.8 + .45 * w1), .95, wDust), .04, 1.);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n metalnessFactor *= 1. - wDust;`); };
}
