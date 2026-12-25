import * as THREE from 'three';
const dot = (rgba: number[]) => { const t = new THREE.DataTexture(new Uint8Array(rgba), 1, 1); t.needsUpdate = true; return t; };
export const WHITE = dot([255, 255, 255, 255]);
/** Uniforms shared by every world material: baked lamp light, line-of-sight mask, moonlight. */
export const U = {
  uLight: { value: WHITE as THREE.Texture }, uLightR: { value: new THREE.Vector4(0, 0, 1, 1) }, uLightK: { value: 1 },
  uMask: { value: WHITE as THREE.Texture }, uMaskR: { value: new THREE.Vector4(0, 0, 1, 1) },
  uSee: { value: 0 }, // 0 everything, 1 top-down mask, 2 first-person radius
  uEye: { value: new THREE.Vector4(0, 0, 9, 0) }, uDark: { value: new THREE.Color('#13233a') },
  uMoon: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uMoonK: { value: 0 }, uTime: { value: 0 },
};
export const FRAG_HEAD = `
varying vec3 vWP; varying vec2 vMat;
uniform sampler2D uLight, uMask; uniform vec4 uLightR, uMaskR, uEye, uMoon[3]; uniform float uLightK, uSee, uMoonK, uTime; uniform vec3 uDark;
float seen() {
  if (uSee < .5) return 1.;
  if (uSee > 1.5) return 1. - smoothstep(uEye.z * .5, uEye.z * 1.05, distance(vWP.xz, uEye.xy));
  vec2 q = (vWP.xz - uMaskR.xy) * uMaskR.zw; vec2 e = vec2(.0045, 0.);
  if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return 0.;
  return (texture2D(uMask, q).r * 2. + texture2D(uMask, q + e.xy).r + texture2D(uMask, q - e.xy).r + texture2D(uMask, q + e.yx).r + texture2D(uMask, q - e.yx).r) / 6.;
}
float moonAt(vec2 p) { float m = 0.; for (int i = 0; i < 3; i++) m = max(m, 1. - smoothstep(uMoon[i].z * .75, uMoon[i].z, distance(p, uMoon[i].xy))); return m * uMoonK; }
vec3 lampLight(vec3 wp) { vec3 l = texture2D(uLight, (wp.xz - uLightR.xy) * uLightR.zw).rgb * 1.55 * uLightK; return l + moonAt(wp.xz) * vec3(.62, .78, 1.25); }
vec3 veil(vec3 c, vec3 glow) {
  float s = seen(); vec3 g = vec3(dot(c, vec3(.3, .59, .11)));
  vec3 off = mix(c, g, .75) * uDark * 4.2 + uDark * .32;
  if (uSee > 1.5) off = uDark * .35;
  return mix(off, c, s) + glow * mix(uSee > 1.5 ? .25 : .0, 1., s);
}`;
export interface WorldOpts { mat?: boolean; ghost?: boolean; flat?: boolean }
/** Adds the shared lighting to a stock three.js material. */
export function patch<T extends THREE.Material>(m: T, o: WorldOpts = {}): T {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP; varying vec2 vMat;\n${o.mat ? 'attribute vec2 aMat;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\nvec4 wp_ = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nwp_ = instanceMatrix * wp_;\n#endif\nvWP = (modelMatrix * wp_).xyz; vMat = ${o.mat ? 'aMat' : 'vec2(0., .4)'};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.mat ? 'roughnessFactor = mix(.95, .22, vMat.y);' : ''}`)
      .replace('#include <opaque_fragment>', `{ vec3 em = totalEmissiveRadiance ${o.mat ? '+ diffuseColor.rgb * vMat.x * 1.7' : ''};
        vec3 lit = outgoingLight - totalEmissiveRadiance; ${o.mat ? 'lit *= 1. - min(vMat.x, 1.) * .8;' : ''}
        outgoingLight = ${o.flat ? 'lit + em' : 'veil(lit * lampLight(vWP), em)'}; }\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'cf' + (o.mat ? 1 : 0) + (o.flat ? 1 : 0); return m;
}
let quality = 2; export const setMatQuality = (q: number) => (quality = q); export const matQuality = () => quality;
const std = (p: THREE.MeshStandardMaterialParameters, o: WorldOpts) => patch(new THREE.MeshStandardMaterial(p), o);
const cache: Record<string, THREE.Material> = {};
/** The one material nearly everything static uses. `flat` ignores map light, for the menu stage. */
export function toyMat(flat = false): THREE.MeshStandardMaterial { const k = 'toy' + flat; return (cache[k] ||= std({ vertexColors: true, roughness: 0.6, envMapIntensity: quality ? 0.55 : 0.4 }, { mat: true, flat })) as THREE.MeshStandardMaterial; }
export function texMat(map: THREE.Texture, p: THREE.MeshStandardMaterialParameters = {}, flat = false) { return std({ map, roughness: 0.82, envMapIntensity: 0.3, ...p }, { flat }); }
export function cv(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat = false, srgb = true): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
export const shade = (hex: string, k: number) => { const c = new THREE.Color(hex); k < 1 ? c.multiplyScalar(k) : c.lerp(new THREE.Color('#fff'), k - 1); return '#' + c.getHexString(); };
