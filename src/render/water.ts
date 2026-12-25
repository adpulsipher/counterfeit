import * as THREE from 'three';
import { World, RIVER } from '../core/world';
import { FRAG_HEAD, U } from './materials';

const { PI, sin, cos } = Math, TAU = PI * 2, CELLS = 76;
/** The surface of the pool swells with the same wave that lifts the toys standing in it. */
const VERT = `uniform float uSwell; attribute float aRise; varying vec3 vWP; varying float vCrest;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); float s = sin(uSwell + w.x * .45); w.y += aRise * .15 * s; vCrest = aRise * s; vWP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
/** Printed-looking water: pale webbed light over deep blue, a foam line at the shore, and a current you can see. */
const FRAG = `varying float vCrest; uniform float uFlow, uDrift; uniform vec3 uTurn;
vec2 cell(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.xx + p.yx) * p.xy * 43.); }
float web(vec2 p, float per){ vec2 c = floor(p), f = p - c; float a = 9., b = 9.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), h = cell(vec2(mod(c.x + g.x, per), c.y + g.y + 60.)); h = .5 + .4 * sin(uTurn.x + 6.2832 * h); g += h - f; float d = dot(g, g); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return sqrt(b) - sqrt(a); }
void main(){
  vec2 p, w = vWP.xz; float r = length(w), th = atan(w.y, w.x), edge, per;
#ifdef STREAM
  float f = abs(mod(th, .7853982) - .3926991); float q = r * mix(cos(f), .955, .4) - ${RIVER.at.toFixed(2)};
  edge = ${RIVER.half.toFixed(2)} - abs(q); per = ${CELLS}.; p = vec2(th / 6.2831853 * per - uFlow, q * 1.15);
#else
  edge = ${RIVER.pool.toFixed(2)} - r; per = 997.; p = w * .92 + vec2(300. + .25 * sin(uTurn.y), .25 * cos(uTurn.y));
#endif
  float far = distance(cameraPosition, vWP), v = web(p, per), soft = .05 + fwidth(v), fade = 1. / (1. + far * far * .0012);
  float lines = (1. - smoothstep(.03, .07 + soft, v)) * fade;
  float wob = .05 * sin(th * 41. + uTurn.y * 2.) + .04 * sin(th * 67. - uTurn.z * 3.);
  float foam = 1. - smoothstep(.0, .05, edge - .15 - wob);
  foam = max(foam, .55 * (1. - smoothstep(.0, .04, abs(edge - .42 - wob * 1.6) - .025)) * step(.35, fract(th * 6. + uDrift)));
  float deep = smoothstep(.1, 1.5, edge);
  vec3 body = mix(vec3(.09, .50, .62), vec3(.018, .20, .46), deep);
  body = mix(body, vec3(.30, .80, .92), lines * .62) * (1. + .22 * vCrest); body = mix(body, vec3(.93, .97, .93), foam * .88);
  vec3 l = lampLight(vWP); l = l * 1.25 / (1. + .42 * l) + .12;
  gl_FragColor = vec4(veil(body * l, body * .07), mix(.72, .86, deep) + foam * .14);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const turn = { uSwell: { value: 0 }, uFlow: { value: 0 }, uDrift: { value: 0 }, uTurn: { value: new THREE.Vector3() } };
const make = (stream: boolean) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, defines: stream ? { STREAM: 1 } : {}, uniforms: { ...U, ...turn }, vertexShader: VERT, fragmentShader: FRAG_HEAD + FRAG });
let mats: [THREE.ShaderMaterial, THREE.ShaderMaterial] | null = null;

/** A strip of surface between two lines, both given by angle. */
function sheet(n: number, m: number, at: (u: number, v: number) => [number, number], y: number, rise: (r: number) => number) {
  const pos: number[] = [], up: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const [x, z] = at(i / n, j / m); pos.push(x, y, z); up.push(rise(Math.hypot(x, z))); if (i < n && j < m) { const a = i * (m + 1) + j; idx.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aRise', new THREE.Float32BufferAttribute(up, 1)); g.setIndex(idx); return g;
}
/** The wave pool and the lazy river. Call the returned function with the game's clock. */
export function waterPark(add: (o: THREE.Object3D) => void) {
  mats ||= [make(false), make(true)];
  const ease = (k: number) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
  const pool = new THREE.Mesh(sheet(72, 14, (u, v) => { const r = 0.5 + v * (RIVER.pool - 0.5), a = u * TAU; return [r * cos(a), r * sin(a)]; }, 0.17, (r) => 1 - ease((r - 3) / 4)), mats[0]);
  const river = new THREE.Mesh(sheet(192, 2, (u, v) => { const a = u * TAU, r = World.bank(a, (v * 2 - 1) * RIVER.half); return [r * cos(a), r * sin(a)]; }, 0.12, () => 0), mats[1]);
  for (const m of [pool, river]) { m.castShadow = m.receiveShadow = false; add(m); }
  return (t: number) => { turn.uSwell.value = (t * 2.2) % TAU; turn.uFlow.value = (t * RIVER.speed * CELLS / (TAU * 21.7)) % CELLS; turn.uDrift.value = -(t * 0.5) % 1; turn.uTurn.value.set((t * 0.9) % TAU, (t * 0.7) % TAU, (t * 0.5) % TAU); };
}
