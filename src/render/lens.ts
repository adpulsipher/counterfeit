import * as THREE from 'three';

/** How one picture should look. Distances are in world units from the camera. */
export interface Look {
  /** Distance that is perfectly sharp, how deep the sharp part is, and how soft the rest gets (0 turns it off). */
  focus?: number; deep?: number; soft?: number;
  /** Strength of the shading where things touch, and of the glow around lamps. */
  touch?: number; glow?: number;
  exposure?: number; vignette?: number; /** Security camera picture. */ tape?: number;
  /** Draws into part of the screen, in page pixels from the top left. */
  rects?: { x: number; y: number; w: number; h: number; go: (r: THREE.WebGLRenderer) => void }[];
}
const VERT = 'varying vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const half = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter } as const;
const DEPTH = `uniform sampler2D depth; uniform vec4 cam; // near, far, tan of half the view, aspect
float dist(vec2 p) { float d = texture2D(depth, p).r; return cam.x * cam.y / (cam.y - d * (cam.y - cam.x)); }`;

/**
 * The game is photographed like a tabletop miniature: lamps glow, toys sit in their own contact shadow, and the lens is close
 * enough to soften what is far from the subject. Level 0 skips all of it, 1 keeps the glow and colour, 2 does everything.
 */
export class Lens {
  private shot: THREE.WebGLRenderTarget | null = null; private down: THREE.WebGLRenderTarget[] = []; private ao!: THREE.WebGLRenderTarget; private dof!: THREE.WebGLRenderTarget;
  private quad: THREE.Mesh; private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private size = new THREE.Vector2(); private t = 0;
  private mAo: THREE.ShaderMaterial; private mDof: THREE.ShaderMaterial; private mDown: THREE.ShaderMaterial; private mUp: THREE.ShaderMaterial; private mEnd: THREE.ShaderMaterial; private built = '';
  level: number;
  constructor(private r: THREE.WebGLRenderer, level: number) {
    const gl = r.getContext(); this.level = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float') ? level : 0;
    const mat = (frag: string, u: Record<string, any>, extra: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'varying vec2 v;\n' + frag, uniforms: Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])), depthTest: false, depthWrite: false, toneMapped: false, ...extra });
    this.quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); this.quad.frustumCulled = false;
    this.mAo = mat(`${DEPTH} uniform vec2 px;
      vec3 at(vec2 p) { float z = dist(p); return vec3((p * 2. - 1.) * vec2(cam.z * cam.w, cam.z) * z, -z); }
      void main() {
        vec3 P = at(v); if (-P.z > cam.y * .6) { gl_FragColor = vec4(1.); return; }
        vec3 r = at(v + vec2(px.x, 0.)) - P, l = P - at(v - vec2(px.x, 0.)), u = at(v + vec2(0., px.y)) - P, d = P - at(v - vec2(0., px.y));
        vec3 N = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
        float R = .62, scr = clamp(R / (-P.z * cam.z) * .5, px.y * 3., .16), a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832, o = 0.;
        for (int i = 0; i < 12; i++) { float k = (float(i) + .5) / 12., b = a + float(i) * 2.39996; vec3 w = at(v + vec2(cos(b) / cam.w, sin(b)) * scr * sqrt(k)) - P; float q = dot(w, w); o += max(0., dot(w, N) - .012 - .0016 * -P.z) / (q + .035) * step(q, R * R * 2.2); }
        gl_FragColor = vec4(vec3(clamp(1. - o * .125, 0., 1.)), 1.);
      }`, { depth: null, cam: new THREE.Vector4(), px: new THREE.Vector2() });
    this.mDof = mat(`${DEPTH} uniform sampler2D map; uniform vec3 lens; uniform vec2 px;
      float coc(vec2 p) { float z = dist(p); return clamp((abs(z - lens.x) - lens.y) / (lens.y * 1.6 + z * .18), 0., 1.) * lens.z; }
      void main() {
        float c = coc(v); vec3 s = texture2D(map, v).rgb; float n = 1., a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832;
        for (int i = 0; i < 22; i++) { float k = sqrt((float(i) + .5) / 22.) * lens.z, b = a + float(i) * 2.39996; vec2 q = v + vec2(cos(b), sin(b)) * k * px; float w = smoothstep(k * .5, k, max(coc(q), .001)) * step(k, max(c, coc(q)) + .5); s += min(texture2D(map, q).rgb, vec3(6.)) * w; n += w; }
        gl_FragColor = vec4(s / n, clamp(c / 1.6, 0., 1.));
      }`, { depth: null, cam: new THREE.Vector4(), map: null, lens: new THREE.Vector3(), px: new THREE.Vector2() });
    this.mDown = mat(`uniform sampler2D map; uniform vec2 px; uniform float first;
      vec3 g(vec2 o) { vec3 c = min(texture2D(map, v + o * px).rgb, vec3(12.)); if (first > .5) { float b = max(c.r, max(c.g, c.b)); c *= smoothstep(.85, 1.9, b); c /= 1. + b * .16; } return c; }
      void main() { gl_FragColor = vec4(g(vec2(0.)) * .25 + (g(vec2(-1., -1.)) + g(vec2(1., -1.)) + g(vec2(-1., 1.)) + g(vec2(1., 1.))) * .125 + (g(vec2(-2., 0.)) + g(vec2(2., 0.)) + g(vec2(0., -2.)) + g(vec2(0., 2.))) * .0625, 1.); }`, { map: null, px: new THREE.Vector2(), first: 0 });
    this.mUp = mat(`uniform sampler2D map; uniform vec2 px; uniform float k;
      vec3 g(float x, float y) { return texture2D(map, v + vec2(x, y) * px).rgb; }
      void main() { gl_FragColor = vec4((g(0., 0.) * 4. + (g(-1., 0.) + g(1., 0.) + g(0., -1.) + g(0., 1.)) * 2. + g(-1., -1.) + g(1., -1.) + g(-1., 1.) + g(1., 1.)) / 16. * k, 1.); }`, { map: null, px: new THREE.Vector2(), k: 1 }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.mEnd = mat(`uniform sampler2D map, bloom, ao, dof; uniform vec4 k; uniform vec3 e; uniform vec2 px; uniform float t, asp, iris;
      vec3 neutral(vec3 c) { float x = min(c.r, min(c.g, c.b)), o = x < .08 ? x - 6.25 * x * x : .04; c -= o; float p = max(c.r, max(c.g, c.b)); if (p < .76) return c; float d = .24, n = 1. - d * d / (p + d - .76); c *= n / p; float g = 1. - 1. / (.15 * (p - n) + 1.); return mix(c, vec3(n), g); }
      vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
      float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + t) * 43758.5453) - .5; }
      void main() {
        vec3 c = texture2D(map, v).rgb;
        if (k.x > 0.) { vec4 b = texture2D(dof, v); c = mix(c, b.rgb, b.a); }
        if (k.y > 0.) { float a = (texture2D(ao, v + px * vec2(-1., -1.)).r + texture2D(ao, v + px * vec2(1., -1.)).r + texture2D(ao, v + px * vec2(-1., 1.)).r + texture2D(ao, v + px).r) * .25; c *= mix(vec3(1.), mix(vec3(.10, .12, .22), vec3(1.), a), k.y); }
        c += texture2D(bloom, v).rgb * k.z; c *= e.x;
        vec2 q = (v - .5) * vec2(mix(1., asp, .35), 1.); float w = dot(q, q);
        c *= 1. - smoothstep(.12, .95, w) * e.y;
        c = srgb(clamp(neutral(c), 0., 1.));
        // Printed-picture colour: shadows lean to ink blue, lights lean to lamp yellow, and the middle keeps its bite.
        float y = dot(c, vec3(.299, .587, .114)); c = mix(c, c * c * (3. - 2. * c), .22); c += (1. - smoothstep(0., .5, y)) * vec3(-.012, .003, .022); c *= mix(vec3(1.), vec3(1.035, 1.005, .94), smoothstep(.35, 1., y));
        if (e.z > 0.) { float g = dot(c, vec3(.3, .6, .1)); c = mix(c, vec3(g * .82, g * 1.02, g * .9) + .02, .6 * e.z); c *= 1. - .1 * e.z * step(.5, fract(gl_FragCoord.y / 3.)); c += grain(gl_FragCoord.xy) * .07 * e.z; }
        if (iris < 1.) { float r = length((v - .5) * vec2(asp, 1.)), R = iris * iris * (length(vec2(asp, 1.)) * .5 + .06); c = mix(vec3(.031, .055, .098), c * (1. + .35 * smoothstep(R - .09, R, r)), 1. - smoothstep(R - .012, R, r)); }
        c += grain(gl_FragCoord.xy) * .016; gl_FragColor = vec4(c, 1.);
      }`, { map: null, bloom: null, ao: null, dof: null, k: new THREE.Vector4(), e: new THREE.Vector3(), px: new THREE.Vector2(), t: 0, asp: 1, iris: 1 });
  }
  private build(w: number, h: number) {
    const key = w + 'x' + h + ':' + this.level; if (key === this.built) return; this.built = key; this.free(); const best = this.level > 1;
    this.shot = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: best ? 4 : 2 }); if (best) { this.shot.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); const a = Math.ceil(w / 2), b = Math.ceil(h / 2); this.ao = new THREE.WebGLRenderTarget(a, b, { depthBuffer: false }); this.dof = new THREE.WebGLRenderTarget(a, b, half); }
    let a = w, b = h; for (let i = 0; i < (best ? 5 : 4); i++) { a = Math.max(2, Math.ceil(a / (i || best ? 2 : 4))); b = Math.max(2, Math.ceil(b / (i || best ? 2 : 4))); this.down.push(new THREE.WebGLRenderTarget(a, b, half)); }
  }
  free() { this.shot?.depthTexture?.dispose(); this.shot?.dispose(); this.ao?.dispose(); this.dof?.dispose(); for (const d of this.down) d.dispose(); this.down = []; this.shot = null; }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.quad as any, this.cam); }
  /** Drawn first when a picture is tiled, so nothing old shows between the tiles. */ private blank = new THREE.Scene();
  /** Draws a scene to the screen with this look. */
  /** 0 is shut, 1 is wide open. Set it to 0 to open on a new scene. */ iris = 1;
  draw(scene: THREE.Scene, cam: THREE.PerspectiveCamera, dt: number, o: Look = {}) {
    const r = this.r, s = r.getDrawingBufferSize(this.size), pr = r.getPixelRatio(), H = s.y / pr;
    if (!this.level) { if (o.rects) { r.setScissorTest(true); for (const q of o.rects) { q.go(r); r.setViewport(q.x, H - q.y - q.h, q.w, q.h); r.setScissor(q.x, H - q.y - q.h, q.w, q.h); r.render(scene, cam); } r.setScissorTest(false); r.setViewport(0, 0, s.x / pr, H); } else r.render(scene, cam); return; }
    this.build(s.x, s.y); const T = this.shot!, auto = r.autoClear, best = this.level > 1; this.t = (this.t + dt * 7.3) % 61;
    if (o.rects) { r.setRenderTarget(T); T.viewport.set(0, 0, s.x, s.y); T.scissorTest = false; r.clear(); r.render(this.blank, cam); T.scissorTest = true; for (const q of o.rects) { q.go(r); const b = [q.x * pr, s.y - (q.y + q.h) * pr, q.w * pr, q.h * pr] as const; T.viewport.set(...b); T.scissor.set(...b); r.setRenderTarget(T); r.render(scene, cam); } T.scissorTest = false; T.viewport.set(0, 0, s.x, s.y); T.scissor.set(0, 0, s.x, s.y); }
    else { r.setRenderTarget(T); r.render(scene, cam); }
    r.autoClear = false;
    const touch = best && !o.rects ? o.touch ?? 0.85 : 0, soft = best && !o.rects ? o.soft ?? 0 : 0, view = [cam.near, cam.far, Math.tan((cam.fov * Math.PI) / 360), cam.aspect] as const;
    if (touch) { const u = this.mAo.uniforms; u.depth.value = T.depthTexture; u.cam.value.set(...view); u.px.value.set(1 / this.ao.width, 1 / this.ao.height); this.pass(this.mAo, this.ao); }
    if (soft) { const u = this.mDof.uniforms, R = soft * this.dof.height / 100; u.depth.value = T.depthTexture; u.map.value = T.texture; u.cam.value.set(...view); u.lens.value.set(o.focus ?? 10, o.deep ?? 3, R); u.px.value.set(1 / this.dof.width, 1 / this.dof.height); this.pass(this.mDof, this.dof); }
    const D = this.down, d = this.mDown.uniforms, up = this.mUp.uniforms; let from: THREE.WebGLRenderTarget = T; D.forEach((to, i) => { d.map.value = from.texture; d.px.value.set(1 / from.width, 1 / from.height); d.first.value = i ? 0 : 1; this.pass(this.mDown, to); from = to; });
    for (let i = D.length - 1; i > 0; i--) { up.map.value = D[i].texture; up.px.value.set(1 / D[i].width, 1 / D[i].height); up.k.value = 0.9; this.pass(this.mUp, D[i - 1]); }
    this.iris = Math.min(1, this.iris + Math.min(dt, 0.05) * 2.4); const u = this.mEnd.uniforms; u.iris.value = this.iris; u.map.value = T.texture; u.bloom.value = D[0].texture; u.ao.value = touch ? this.ao.texture : null; u.dof.value = soft ? this.dof.texture : null; u.k.value.set(soft, touch, (o.glow ?? 1) * 0.22, 0); u.e.value.set(o.exposure ?? 1, o.vignette ?? 0.55, o.tape ?? 0); if (best) u.px.value.set(1 / this.ao.width, 1 / this.ao.height); u.t.value = this.t; u.asp.value = s.x / s.y;
    this.pass(this.mEnd, null); r.autoClear = auto;
  }
}
