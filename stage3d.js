/* On stage: a real-time 3D gig. You stand at the mic with the crowd in front of you, the lights, screen and
   crowd follow the Play page clock, and a prompter shows the chord to play now and the one coming up. */
import * as THREE from './vendor/three.module.min.js';
import {studioEnv} from './guitar3d.js';

const VENUES = {
  club: {name:'Small club', crowd:230, depth:8.5, width:17, tiers:0, haze:.055, ceil:4.6, beams:6},
  arena: {name:'Arena', crowd:3400, depth:44, width:40, tiers:9, haze:.018, ceil:17, beams:12},
  festival: {name:'Festival at night', crowd:4200, depth:90, width:80, tiers:0, haze:.010, ceil:0, beams:12}
};
const PALETTES = [['#2a7bff', '#a03cff'], ['#ff8a2a', '#ff2f5e'], ['#18d6c8', '#2a5bff'], ['#ff3d9a', '#6b3cff'], ['#ffc04a', '#ff5a1f']];
const rnd = (a, b) => a + Math.random() * (b - a);

const NOISE = `float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }`;

/* Eight people. Each is painted as a silhouette, then its outline is inflated into a height map so the
   shader can light it like a rounded body: red/green hold the surface direction, blue how bright skin or cloth is. */
function peopleAtlas(){
  const W = 256, H = 384, w = W * 4, h = H * 2, mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', {willReadFrequently:true}); }, A = mk(), B = mk();
    const limb = (pts, r0, r1, tone) => { for (let i = 0; i <= 60; i++){ const t = i / 60, k = 1 - t, x = k * k * pts[0][0] + 2 * k * t * pts[1][0] + t * t * pts[2][0], y = k * k * pts[0][1] + 2 * k * t * pts[1][1] + t * t * pts[2][1], r = r0 + (r1 - r0) * t; [[A, '#fff'], [B, t > .42 ? tone[1] : tone[0]]].forEach(([g, c]) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }); } };
  const hand = (x, y, a, fingers) => [[A, '#fff'], [B, '#b0b0b0']].forEach(([g, c]) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = g.strokeStyle = c; g.lineCap = 'round'; g.beginPath(); g.ellipse(0, -6, 9.5, 12, 0, 0, 7); g.fill(); g.lineWidth = 5;
    fingers.forEach(([dx, len, sp]) => { g.beginPath(); g.moveTo(dx, -12); g.lineTo(dx + sp, -14 - len); g.stroke(); }); g.beginPath(); g.moveTo(8, -4); g.lineTo(15, -13); g.stroke(); g.restore(); });
  const OPEN = [[-6, 15, -4], [-2, 19, -1], [2, 18, 1], [6, 14, 4]], FIST = [[-5, 3, 0], [-1, 4, 0], [3, 4, 0], [6, 3, 0]], HORNS = [[-6, 18, -3], [-2, 3, 0], [2, 3, 0], [6, 15, 4]], POINT = [[-6, 20, 0], [-2, 3, 0], [2, 3, 0], [6, 3, 0]];
  for (let i = 0; i < 8; i++){
    const x = (i % 4) * W + W / 2, y = Math.floor(i / 4) * H, hd = y + 176, tone = [['#3a3a3a', '#9a9a9a'], ['#6a6a6a', '#6a6a6a'], ['#222', '#a8a8a8'], ['#4a4a4a', '#4a4a4a']][i % 4], wide = i % 2 ? 50 : 56;
    [A, B].forEach(g => { g.save(); g.beginPath(); g.rect(x - W / 2 + 2, y + 2, W - 4, H - 4); g.clip(); });
    const L = x - wide + 9, R = x + wide - 9, sh = y + 246;
    if (i < 2){ limb([[L, sh], [L - 13, y + 320], [L - 4, y + 384]], 14, 11, tone); limb([[R, sh], [R + 13, y + 320], [R + 4, y + 384]], 14, 11, tone); }
    if (i === 2 || i === 7){ limb([[L, sh], [L - 44, y + 178], [L - 14, y + 92]], 14, 7.5, tone); limb([[R, sh], [R + 40, y + 168], [R + 18, y + 80]], 14, 7.5, tone); hand(L - 14, y + 86, -.15, i === 2 ? OPEN : FIST); hand(R + 18, y + 74, .15, OPEN); }
    if (i === 3){ limb([[L, sh], [L - 36, y + 180], [x - 10, y + 104]], 14, 7.5, tone); limb([[R, sh], [R + 36, y + 180], [x + 10, y + 104]], 14, 7.5, tone); hand(x - 6, y + 98, .12, OPEN); hand(x + 6, y + 98, -.12, OPEN); }
    if (i === 4){ limb([[R, sh], [R + 34, y + 186], [x + 44, y + 118]], 14, 7.5, tone); hand(x + 44, y + 112, -.1, FIST); limb([[L, sh], [L - 13, y + 320], [L - 4, y + 384]], 14, 11, tone); [[A, '#fff'], [B, '#101010']].forEach(([g, c]) => { g.fillStyle = c; g.fillRect(x + 24, y + 80, 36, 20); }); }
    if (i === 5 || i === 6){ limb([[R, sh], [R + 40, y + 170], [R + 8, y + 84]], 14, 7.5, tone); hand(R + 8, y + 78, .05, i === 5 ? HORNS : POINT); limb([[L, sh], [L - 13, y + 320], [L - 4, y + 384]], 14, 11, tone); }
    // torso with sloping shoulders, neck, head and hair
    [[A, '#fff'], [B, tone[0]]].forEach(([g, c]) => { g.fillStyle = c; g.beginPath(); g.moveTo(x - 13, y + 214); g.bezierCurveTo(x - 20, y + 228, x - wide, y + 226, x - wide, y + 254); g.bezierCurveTo(x - wide + 4, y + 300, x - 42, y + 330, x - 44, y + H); g.lineTo(x + 44, y + H); g.bezierCurveTo(x + 42, y + 330, x + wide - 4, y + 300, x + wide, y + 254); g.bezierCurveTo(x + wide, y + 226, x + 20, y + 228, x + 13, y + 214); g.fill(); });
    [[A, '#fff'], [B, '#8a8a8a']].forEach(([g, c]) => { g.fillStyle = c; g.fillRect(x - 11, y + 196, 22, 30); });
    const hair = i % 3 === 1; [[A, '#fff'], [B, '#141414']].forEach(([g, c]) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, hd - 2, 24, 31, 0, 0, 7); g.fill(); if (hair){ g.beginPath(); g.moveTo(x - 24, hd - 6); g.bezierCurveTo(x - 32, hd + 30, x - 30, hd + 52, x - 22, hd + 66); g.lineTo(x + 22, hd + 66); g.bezierCurveTo(x + 30, hd + 52, x + 32, hd + 30, x + 24, hd - 6); g.fill(); } });
    const face = B.createLinearGradient(0, hd - 22, 0, hd + 30); face.addColorStop(0, '#6c6c6c'); face.addColorStop(.3, '#9c9c9c'); face.addColorStop(.42, '#7a7a7a'); face.addColorStop(.62, '#b8b8b8'); face.addColorStop(1, '#8c8c8c'); B.fillStyle = face; B.beginPath(); B.ellipse(x, hd + 4, 18, 25, 0, 0, 7); B.fill();
    B.filter = 'blur(1.5px)'; B.fillStyle = 'rgba(0,0,0,.5)'; B.beginPath(); B.ellipse(x - 7.5, hd - 1, 5, 2.6, 0, 0, 7); B.ellipse(x + 7.5, hd - 1, 5, 2.6, 0, 0, 7); B.fill(); B.beginPath(); B.ellipse(x, hd + 17, i > 1 ? 5 : 6, i > 1 ? 4 : 1.4, 0, 0, 7); B.fill(); B.filter = 'none';
    A.restore(); B.restore();
  }
  // inflate: a few box blurs of the outline, kept inside it, stand in for the body's roundness
  const src = A.getImageData(0, 0, w, h), alb = B.getImageData(0, 0, w, h).data, n = w * h, m = new Float32Array(n), ht = new Float32Array(n); for (let i = 0; i < n; i++) m[i] = src.data[i * 4 + 3] / 255;
  const blur = (s, r) => { const t = new Float32Array(n), o = new Float32Array(n), k = 1 / (2 * r + 1); for (let y = 0; y < h; y++){ let a = 0; for (let x = -r; x <= r; x++) a += s[y * w + Math.max(0, x)]; for (let x = 0; x < w; x++){ t[y * w + x] = a * k; a += s[y * w + Math.min(w - 1, x + r + 1)] - s[y * w + Math.max(0, x - r)]; } } for (let x = 0; x < w; x++){ let a = 0; for (let y = -r; y <= r; y++) a += t[Math.max(0, y) * w + x]; for (let y = 0; y < h; y++){ o[y * w + x] = a * k; a += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; } } return o; };
  [4, 9, 16].forEach((r, q) => { let b = blur(blur(m, r), Math.ceil(r / 2)); for (let i = 0; i < n; i++) ht[i] += Math.sqrt(Math.max(0, b[i] - .42) * m[i]) * r * [1.3, 1.1, .8][q]; }); const hs = blur(ht, 1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++){ const i = y * w + x, dx = (hs[y * w + Math.min(w - 1, x + 1)] - hs[y * w + Math.max(0, x - 1)]) / 2, dy = (hs[Math.min(h - 1, y + 1) * w + x] - hs[Math.max(0, y - 1) * w + x]) / 2, k = 1 / Math.hypot(dx, dy, 1);
    src.data[i * 4] = (-dx * k * .5 + .5) * 255; src.data[i * 4 + 1] = (dy * k * .5 + .5) * 255; src.data[i * 4 + 2] = alb[i * 4]; src.data[i * 4 + 3] = m[i] * 255; }
  const d = new Uint8Array(src.data.buffer), t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat); t.flipY = true; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

function crowdMesh(V, floorY, atlas){
  const n = Math.round(V.crowd * (matchMedia('(max-width:700px)').matches ? .6 : 1)), pos = new Float32Array(n * 3), seed = new Float32Array(n * 4), tint = new Float32Array(n * 3), phones = [];
  for (let i = 0; i < n; i++){
    let x, y, z; const tier = V.tiers && i > n * .55;
    if (!tier){ const d = Math.pow(Math.random(), V.crowd > 500 ? 1.15 : .8) * V.depth; z = -(4.1 + d); x = rnd(-1, 1) * (V.width * (.28 + .3 * d / V.depth)) ; y = floorY; }
    else { const a = rnd(-1.35, 1.35), r = V.tiers, k = Math.floor(rnd(0, r)); const R = 30 + k * 1.9; x = Math.sin(a) * R * 1.1; z = -6 - Math.cos(a) * R; y = floorY + 1.4 + k * 1.15; }
    pos.set([x, y + rnd(-.06, .14), z], i * 3); seed.set([Math.random(), Math.random(), rnd(.9, 1.1), Math.random()], i * 4);
    const w = rnd(.35, 1), h = Math.random(); tint.set(h < .5 ? [w * .8, w * .72, w * .68] : h < .75 ? [w * .5, w * .55, w * .75] : [w * .8, w * .5, w * .5], i * 3);
    if (Math.random() < (V.crowd > 500 ? .16 : .1)) phones.push(x + rnd(.1, .3), y + 2.02, z + .1);
  }
  const q = new THREE.PlaneGeometry(1.05, 1.58), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv; g.instanceCount = n;
  g.setAttribute('at', new THREE.InstancedBufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); g.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 3));
  const u = {map:{value:atlas}, time:{value:0}, beat:{value:0}, energy:{value:.3}, la:{value:new THREE.Color()}, lb:{value:new THREE.Color()}, wash:{value:.5}, blind:{value:0}, fogC:{value:new THREE.Color()}, fogD:{value:V.haze}, sweep:{value:0}};
  const m = new THREE.ShaderMaterial({uniforms:u, side:THREE.DoubleSide, vertexShader:`
    attribute vec3 at, tint; attribute vec4 seed; uniform float time, beat, energy, sweep; varying vec2 vUv; varying vec3 vT; varying float vD, vL, vX, vB;
    void main(){
      float hype = step(seed.w, energy), pose = hype > .5 ? 2. + floor(seed.x * 5.99) : floor(seed.x * 1.99);
      vUv = (uv + vec2(mod(pose, 4.), 1. - floor(pose / 4.))) * vec2(.25, .5);
      float ph = seed.y * 6.283, jump = abs(sin(3.14159 * (beat + seed.y * .12))) * hype * .26 * (.5 + seed.x), sway = sin(time * 1.3 + at.x * .25 + ph * .25) * (.10 + .05 * uv.y) * uv.y;
      vec3 c = at; c.y += jump + sin(time * 1.7 + ph) * .012 + .79;
      vec3 right = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0]));
      vec3 p = c + right * (position.x * seed.z + sway) + vec3(0., position.y * seed.z, 0.);
      vec4 mv = viewMatrix * vec4(p, 1.); vD = -mv.z; vT = tint; vX = at.x; vB = step(cameraPosition.z, at.z);
      vL = .35 + .65 * smoothstep(.2, 1., sin(at.x * .22 + sweep) * .5 + .5) ; gl_Position = projectionMatrix * mv;
    }`, fragmentShader:`
    precision highp float; uniform sampler2D map; uniform vec3 la, lb, fogC; uniform float wash, blind, fogD; varying vec2 vUv; varying vec3 vT; varying float vD, vL, vX, vB;
    void main(){
      vec4 t = texture2D(map, vUv); if (t.a < .5) discard; vec3 N = vec3(t.rg * 2. - 1., 0.); N.z = sqrt(max(0., 1. - dot(N.xy, N.xy)));
      vec3 col = mix(la, lb, smoothstep(-12., 12., vX)), co = mix(lb, la, smoothstep(-12., 12., vX)); float al = mix(t.b * t.b, .035, vB), near = exp(-vD * .02);
      // from the stage you see faces in the spill of the show; from the crowd you see backs, edged by it
      float key = max(0., dot(N, normalize(vec3(-.45, .55, .55)))), top = pow(max(0., dot(N, normalize(vec3(.25, .95, .1)))), 2.), rim = pow(1. - N.z, 2.2) * (.35 + .65 * step(0., N.y));
      vec3 light = col * key * wash * vL * .8 * near + co * top * wash * .7 * near + vec3(1., .82, .6) * (blind + .02) * (.3 + .7 * key);
      vec3 edge = (col + co) * rim * wash * vL * mix(.10, .22, vB) * near;
      vec3 c = vT * al * light * 1.5 + edge * (.25 + vT) + .002; gl_FragColor = vec4(mix(fogC, c, exp(-vD * fogD * 1.25)), 1.);
    }`});
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false;
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(phones, 3)); pg.setAttribute('s', new THREE.Float32BufferAttribute(phones.filter((_, i) => i % 3 === 0).map(() => Math.random()), 1));
  const pu = {time:{value:0}, on:{value:0}, px:{value:1}}, pm = new THREE.ShaderMaterial({uniforms:pu, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, vertexShader:`
    attribute float s; uniform float time, on, px; varying float a; void main(){ vec3 p = position; p.x += sin(time * 1.2 + p.x * .3) * .22; p.y += .1 * sin(time * 1.2 + p.x * .3 + 1.57); vec4 mv = modelViewMatrix * vec4(p, 1.);
      a = step(s, on) * (.7 + .3 * sin(time * 3. + s * 40.)); gl_PointSize = px * clamp(150. / -mv.z, 3., 34.); gl_Position = projectionMatrix * mv; }`, fragmentShader:`
    varying float a; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(.82, .92, 1.) * (smoothstep(.28, 0., d) * 3. + .28 * pow(max(0., 1. - d), 3.)) * a, 1.); }`});
  const pts = new THREE.Points(pg, pm); pts.frustumCulled = false;
  return {mesh, u, phones:pts, pu};
}

/* one moving light: a hazy cone, plus a flare you see when it swings toward you */
function beam(len, r){
  const g = new THREE.CylinderGeometry(.09, r, len, 28, 1, true); g.translate(0, -len / 2, 0);
  const u = {c:{value:new THREE.Color()}, k:{value:1}, time:{value:0}, len:{value:len}};
  const m = new THREE.ShaderMaterial({uniforms:u, transparent:true, depthWrite:false, side:THREE.DoubleSide, blending:THREE.AdditiveBlending, vertexShader:`
    varying vec3 vN, vV, vW; varying float vY; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vY = -position.y; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * mv; }`, fragmentShader:`
    precision highp float; uniform vec3 c; uniform float k, time, len; varying vec3 vN, vV, vW; varying float vY; ${NOISE}
    void main(){ float f = pow(abs(dot(vN, vV)), 2.4), l = vY / len, fall = exp(-l * 3.2) * smoothstep(1., .55, l), hz = .5 + .9 * n2(vW.xy * .55 + vec2(time * .11, vW.z * .4)) * n2(vW.zy * .9 - time * .07);
      gl_FragColor = vec4(c * k * f * fall * hz * .8, 1.); }`});
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return {mesh, u};
}

/* render to a high-range buffer, let the bright parts bleed like they do in a lens, then grade */
export class Glow {
  constructor(r){
    this.r = r; const o = {type:THREE.HalfFloatType, depthBuffer:false}; this.main = new THREE.WebGLRenderTarget(4, 4, {type:THREE.HalfFloatType, samples:4});
    this.mips = [0, 1, 2, 3, 4].map(() => new THREE.WebGLRenderTarget(4, 4, o)); this.ups = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(4, 4, o));
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc.add(this.q);
    const vs = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', mk = (u, fs) => new THREE.ShaderMaterial({uniforms:u, vertexShader:vs, fragmentShader:'precision highp float; varying vec2 v;' + fs, depthTest:false, depthWrite:false});
    this.down = mk({t:{value:null}, px:{value:new THREE.Vector2()}, th:{value:0}}, `uniform sampler2D t; uniform vec2 px; uniform float th;
      void main(){ vec3 c = texture2D(t, v).rgb * 4.; for (int i = 0; i < 4; i++){ vec2 o = vec2(i < 2 ? -1. : 1., mod(float(i), 2.) < .5 ? -1. : 1.); c += texture2D(t, v + o * px).rgb * 2. + texture2D(t, v + o.xy * px * vec2(2., 0.)).rgb + texture2D(t, v + o.xy * px * vec2(0., 2.)).rgb; } c /= 20.;
        float b = max(c.r, max(c.g, c.b)); if (th > 0.) c *= smoothstep(th * .6, th * 1.6, b); gl_FragColor = vec4(min(c, vec3(24.)), 1.); }`);
    this.up = mk({t:{value:null}, b:{value:null}, px:{value:new THREE.Vector2()}}, `uniform sampler2D t, b; uniform vec2 px;
      void main(){ vec3 c = texture2D(t, v).rgb * 4.; for (int i = 0; i < 4; i++){ float a = float(i) * 1.5708; vec2 o = vec2(cos(a), sin(a)); c += texture2D(t, v + o * px).rgb * 2. + texture2D(t, v + vec2(o.x - o.y, o.x + o.y) * px).rgb; } gl_FragColor = vec4(texture2D(b, v).rgb + c / 16., 1.); }`);
    this.mix = mk({t:{value:null}, b:{value:null}, time:{value:0}, k:{value:.16}}, `uniform sampler2D t, b; uniform float time, k;
      vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      void main(){ vec2 d = v - .5; vec2 ca = d * dot(d, d) * .006; vec3 c = vec3(texture2D(t, v + ca).r, texture2D(t, v).g, texture2D(t, v - ca).b) + texture2D(b, v).rgb * k;
        c *= 1. - dot(d, d) * .9; c = aces(c * 1.05); c = pow(c, vec3(1. / 2.2)); c += (fract(sin(dot(v * 917. + time, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .028; gl_FragColor = vec4(c, 1.); }`);
  }
  size(w, h){ this.main.setSize(w, h); this.mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); this.ups.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); }
  pass(mat, to){ this.q.material = mat; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  render(scene, cam, time){
    const r = this.r; r.setRenderTarget(this.main); r.render(scene, cam); this.lens(time);
  }
  lens(time){
    let src = this.main; this.mips.forEach((m, i) => { const u = this.down.uniforms; u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.th.value = i ? 0 : .85; this.pass(this.down, m); src = m; });
    for (let i = 3; i >= 0; i--){ const u = this.up.uniforms, s = i === 3 ? this.mips[4] : this.ups[i + 1]; u.t.value = s.texture; u.b.value = this.mips[i].texture; u.px.value.set(1 / s.width, 1 / s.height); this.pass(this.up, this.ups[i]); }
    const u = this.mix.uniforms; u.t.value = this.main.texture; u.b.value = this.ups[0].texture; u.time.value = time % 10; this.pass(this.mix, null);
  }
  dispose(){ [this.main, ...this.mips, ...this.ups].forEach(t => t.dispose()); [this.down, this.up, this.mix].forEach(m => m.dispose()); }
}

export function mountStage(canvas, opts){
  const renderer = new THREE.WebGLRenderer({canvas, antialias:false, powerPreference:'high-performance'}); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .05, 260), glow = new Glow(renderer), env = studioEnv(renderer, true), atlas = peopleAtlas();
  scene.environment = env; scene.environmentIntensity = .16; scene.fog = new THREE.FogExp2(0x05060c, .02);
  const floorY = -1.45, set = new THREE.Group(); scene.add(set); let house = new THREE.Group(); scene.add(house);
  const M = (c, me, ro, x = {}) => new THREE.MeshStandardMaterial({color:c, metalness:me, roughness:ro, ...x}), black = M(0x101216, .3, .55), metal = M(0x9aa2ad, 1, .28), matte = M(0x0b0c0f, 0, .9);
  const add = (geo, mat, x, y, z, p = set, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; p.add(m); return m; };
  const tex = (w, h, draw, rx = 1, ry = 1) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t; };

  /* ---------- the deck and what stands on it ---------- */
  const deckT = tex(1024, 1024, (g, w, h) => { g.fillStyle = '#17181c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++){ g.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '0,0,0'},${rnd(.01, .04)})`; g.fillRect(i * 256, j * 256, 256, 256); }
    g.strokeStyle = 'rgba(0,0,0,.75)'; g.lineWidth = 3; for (let i = 0; i <= 4; i++){ g.beginPath(); g.moveTo(i * 256, 0); g.lineTo(i * 256, h); g.moveTo(0, i * 256); g.lineTo(w, i * 256); g.stroke(); }
    for (let i = 0; i < 420; i++){ g.strokeStyle = `rgba(255,255,255,${rnd(.015, .09)})`; g.lineWidth = rnd(.5, 2.2); g.beginPath(); const x = rnd(0, w), y = rnd(0, h); g.moveTo(x, y); g.quadraticCurveTo(x + rnd(-40, 40), y + rnd(-40, 40), x + rnd(-90, 90), y + rnd(-90, 90)); g.stroke(); } }, 3, 2);
  add(new THREE.BoxGeometry(15, 1.45, 10), M(0xffffff, .15, .38, {map:deckT}), 0, -.725, 2.4);
  const lip = add(new THREE.BoxGeometry(15, .05, .05), new THREE.MeshBasicMaterial({color:0x1a86ff}), 0, -.05, -2.63);
  const grille = tex(64, 64, g => { g.fillStyle = '#0c0d10'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#23262d'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++){ g.beginPath(); g.arc(i * 8 + (j % 2) * 4 + 2, j * 8 + 4, 2.4, 0, 7); g.fill(); } }, 6, 5);
  // floor wedges, tipped back toward you
  [-3.1, .95, 3.4].forEach(x => { const s = new THREE.Shape([[.3, 0], [-.3, 0], [-.3, .06], [.12, .42], [.3, .36]].map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, {depth:.66, bevelEnabled:true, bevelSize:.012, bevelThickness:.012, bevelSegments:2}); g.translate(0, 0, -.33); g.rotateY(Math.PI / 2);
    const w = new THREE.Group(); w.position.set(x, .012, -2.05); w.rotation.y = -x * .09; set.add(w); add(g, black, 0, 0, 0, w); const f = add(new THREE.PlaneGeometry(.6, .46), M(0xffffff, .2, .7, {map:grille}), 0, .258, .106, w); f.rotation.x = -.862; });
  // amps: two heads on cabs each side, tubes glowing behind the grille
  const cloth = tex(256, 256, g => { g.fillStyle = '#15161a'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 4) for (let x = 0; x < 256; x += 4){ g.fillStyle = (x + y) % 8 ? '#1d1f25' : '#0e0f12'; g.fillRect(x, y, 3, 3); } }, 2, 2);
  const amber = new THREE.MeshBasicMaterial({color:new THREE.Color(3.2, 1.0, .16)}), red = new THREE.MeshBasicMaterial({color:new THREE.Color(4, .15, .1)}), cones = [];
  [-3.9, -2.75, 2.75, 3.9].forEach(x => { [0, .86].forEach(y => { add(new THREE.BoxGeometry(1.0, .83, .5), black, x, y + .42, 4.4); const c = add(new THREE.PlaneGeometry(.9, .73), M(0xffffff, 0, .85, {map:cloth}), x, y + .42, 4.145, set, Math.PI); cones.push(c); });
    add(new THREE.BoxGeometry(.98, .32, .36), black, x, 1.89, 4.4); add(new THREE.PlaneGeometry(.84, .07), amber, x, 1.95, 4.215, set, Math.PI); add(new THREE.PlaneGeometry(.88, .11), metal, x, 1.81, 4.217, set, Math.PI); add(new THREE.CircleGeometry(.014, 12), red, x + .38, 1.81, 4.21, set, Math.PI); });
  // drums on a riser
  add(new THREE.BoxGeometry(3.4, .5, 2.6), M(0x14161b, .4, .5), 0, .25, 4.6); const shell = new THREE.MeshPhysicalMaterial({color:0x7a0f24, metalness:.4, roughness:.25, clearcoat:1}), skin = M(0xe8e6df, 0, .55), brass = M(0xd9a441, 1, .24);
  const drum = (r, h, x, y, z, rx, rz = 0) => { const d = new THREE.Group(); d.position.set(x, y, z); d.rotation.set(rx, 0, rz); add(new THREE.CylinderGeometry(r, r, h, 40, 1, true), shell, 0, 0, 0, d); [h / 2, -h / 2].forEach(k => { add(new THREE.CylinderGeometry(r * .985, r * .985, .01, 40), skin, 0, k, 0, d); const t = add(new THREE.TorusGeometry(r, .014, 8, 48), metal, 0, k, 0, d); t.rotation.x = Math.PI / 2; }); set.add(d); };
  drum(.31, .42, 0, .83, 4.2, Math.PI / 2); drum(.18, .15, .55, 1.12, 4.5, .12); drum(.16, .22, -.2, 1.33, 4.25, -.35, .1); drum(.17, .24, .2, 1.33, 4.25, -.35, -.1); drum(.23, .42, -.72, .86, 4.6, 0);
  [[.95, 1.32, 4.35, .19, 0], [-.85, 1.75, 4.2, .25, .2], [.62, 1.8, 4.15, .25, -.2], [-1.2, 1.6, 4.7, .28, .25]].forEach(([x, y, z, r, t]) => { const c = add(new THREE.CylinderGeometry(.03, r, .03, 40), brass, x, y, z); c.rotation.set(-.12, 0, t); add(new THREE.CylinderGeometry(.011, .011, y - .5, 8), metal, x, .5 + (y - .5) / 2, z); });
  // the barrier between you and them
  add(new THREE.BoxGeometry(17, .06, .06), metal, 0, floorY + 1.1, -3.75); add(new THREE.BoxGeometry(17, .9, .03), M(0x0d0f13, .5, .6), 0, floorY + .55, -3.75);
  // the mic, just in front of you
  const mic = new THREE.Group(); set.add(mic); mic.position.set(-.42, 0, -1.2); add(new THREE.CylinderGeometry(.15, .17, .025, 32), black, 0, .013, 0, mic); add(new THREE.CylinderGeometry(.011, .011, 1.42, 12), metal, 0, .72, 0, mic);
  const arm = add(new THREE.CylinderGeometry(.008, .008, .5, 10), metal, 0, 1.45, .2, mic); arm.rotation.x = 1.25; const head = new THREE.Group(); head.position.set(0, 1.535, .47); head.rotation.x = 1.25; mic.add(head);
  add(new THREE.CylinderGeometry(.024, .017, .15, 20), black, 0, 0, 0, head); add(new THREE.SphereGeometry(.036, 24, 18), M(0xb8bec8, 1, .4, {bumpMap:grille, bumpScale:2}), 0, .1, 0, head); 
  [[-3, 3.9, -2.6, -1.7], [3, 3.9, 2.2, -1.8], [-.34, -1, -3.1, -1.75], [.4, 1.2, 3, 3.9]].forEach(([a, b, c, d]) => { const p = []; for (let i = 0; i <= 6; i++) p.push(new THREE.Vector3(a + (c - a) * i / 6 + (i % 6 ? rnd(-.35, .35) : 0), .012, b + (d - b) * i / 6 + (i % 6 ? rnd(-.2, .2) : 0))); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 60, .009, 6), matte, 0, 0, 0); });
  const paper = add(new THREE.PlaneGeometry(.21, .3), M(0xffffff, 0, .9, {map:tex(210, 300, (g, w, h) => { g.fillStyle = '#d9d7cf'; g.fillRect(0, 0, w, h); g.fillStyle = '#16181d'; g.font = 'bold 19px sans-serif'; g.fillText('SET LIST', 16, 32); g.font = '15px sans-serif'; (opts.setlist || []).slice(0, 13).forEach((s, i) => g.fillText((i + 1) + '  ' + String(s).slice(0, 20), 16, 62 + i * 18)); })}), .5, .012, -1.5); paper.rotation.set(-Math.PI / 2, 0, .12);

  /* ---------- the screen behind you ---------- */
  const lc = document.createElement('canvas'); lc.width = 768; lc.height = 384; const lg = lc.getContext('2d'), lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace;
  const led = new THREE.ShaderMaterial({uniforms:{t:{value:lt}, k:{value:1.5}}, vertexShader:'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader:`uniform sampler2D t; uniform float k; varying vec2 v;
    void main(){ vec2 g = fract(v * vec2(256., 128.)) - .5; float w = fwidth(v.x) * 256., dot = mix(smoothstep(.5, .3, length(g)) * 1.6, 1., clamp(w * 1.6, 0., 1.)); gl_FragColor = vec4(texture2D(t, v).rgb * k * dot, 1.); }`});
  add(new THREE.PlaneGeometry(9.2, 4.6), led, 0, 3.3, 6.2, set, Math.PI); add(new THREE.BoxGeometry(9.5, 4.9, .2), black, 0, 3.3, 6.32);
  const bars = new Float32Array(48);
  function drawLed(S){
    const w = lc.width, h = lc.height, [a, b] = S.pal; lg.globalCompositeOperation = 'source-over'; lg.fillStyle = 'rgba(2,3,8,.32)'; lg.fillRect(0, 0, w, h);
    const v = opts.video && opts.video();
    if (v && v.videoWidth){ const k = Math.max(w / v.videoWidth, h / v.videoHeight), vw = v.videoWidth * k, vh = v.videoHeight * k; lg.save(); lg.translate(w, 0); lg.scale(-1, 1); lg.globalAlpha = .95; lg.drawImage(v, (w - vw) / 2, (h - vh) / 2, vw, vh); lg.restore(); lg.globalCompositeOperation = 'overlay'; const g = lg.createLinearGradient(0, 0, w, h); g.addColorStop(0, a); g.addColorStop(1, b); lg.globalAlpha = .5; lg.fillStyle = g; lg.fillRect(0, 0, w, h); lg.globalAlpha = 1; lg.globalCompositeOperation = 'source-over'; }
    else { lg.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 48; i++){ const tgt = (.12 + .5 * S.kick * Math.abs(Math.sin(i * 1.7 + S.bar)) + S.level * (.4 + .6 * Math.abs(Math.sin(i * .9 + S.t * 3)))) * (1 - Math.abs(i - 23.5) / 34); bars[i] += (tgt - bars[i]) * (tgt > bars[i] ? .5 : .12); const bh = bars[i] * h * .8; lg.fillStyle = i % 2 ? a : b; lg.globalAlpha = .55; lg.fillRect(i * w / 48 + 2, h / 2 - bh / 2, w / 48 - 4, bh); }
      lg.globalAlpha = .5; lg.lineWidth = 3; for (let k = 0; k < 3; k++){ lg.strokeStyle = k % 2 ? a : b; lg.beginPath(); for (let x = 0; x <= w; x += 12) lg.lineTo(x, h / 2 + Math.sin(x * .012 * (k + 1) + S.t * (1 + k * .6)) * h * (.16 + .2 * S.energy) * Math.sin(x / w * 3.14)); lg.stroke(); }
      lg.globalAlpha = 1; lg.globalCompositeOperation = 'source-over'; }
    if (S.big){ lg.font = '700 ' + (v && v.videoWidth ? 74 : 150) + 'px "Zilla Slab",serif'; lg.textAlign = 'center'; lg.fillStyle = 'rgba(255,255,255,' + (.55 + .45 * S.kick) + ')'; if (v && v.videoWidth) lg.fillText(S.big, w - 100, h - 30); else lg.fillText(S.big, w / 2, h / 2 + 52); }
    lt.needsUpdate = true;
  }

  /* ---------- light ---------- */
  const deckL = [[-3.5, 1], [3.5, 1], [0, 3.4]].map(([x, z], i) => { const l = new THREE.SpotLight(0xffffff, 60, 14, .75, .8, 1.6); l.position.set(x * 1.2, 6.6, z + 1); l.target.position.set(x * .5, 0, z - 1.4); scene.add(l, l.target); return l; });
  scene.add(new THREE.HemisphereLight(0x6a86c8, 0x120c18, .22)); const front = new THREE.SpotLight(0xffe2ba, 80, 30, .3, .9, 1.4); front.position.set(0, 7, -13); front.target.position.set(0, 1, 0); scene.add(front, front.target);
  const glowT = tex(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(.12, 'rgba(255,255,255,.75)'); r.addColorStop(.4, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  let V, crowd, beams = [], blinders = [], pal = PALETTES[0], ca = new THREE.Color(pal[0]), cb = new THREE.Color(pal[1]);
  const flare = (x, y, z, s, p) => { const f = new THREE.Sprite(new THREE.SpriteMaterial({map:glowT, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, fog:false})); f.position.set(x, y, z); f.scale.setScalar(s); p.add(f); return f; };
  function venue(id){
    V = VENUES[id] || VENUES.arena; scene.remove(house); house.traverse(o => { if (o.geometry) o.geometry.dispose(); }); house = new THREE.Group(); scene.add(house); beams = []; blinders = [];
    scene.fog.density = V.haze; const club = V === VENUES.club, fest = V === VENUES.festival;
    crowd = crowdMesh(V, floorY, atlas); house.add(crowd.mesh, crowd.phones);
    const gr = add(new THREE.PlaneGeometry(260, 260), M(fest ? 0x0b0e0a : 0x08090c, 0, .95), 0, floorY, -60, house); gr.rotation.x = -Math.PI / 2;
    const truss = (x0, x1, y, z) => { [-.18, .18].forEach(d => [0, .36].forEach(e => { const m = add(new THREE.CylinderGeometry(.025, .025, x1 - x0, 6), metal, (x0 + x1) / 2, y + e, z + d, house); m.rotation.z = Math.PI / 2; })); const n = Math.round((x1 - x0) / .4), g = new THREE.CylinderGeometry(.012, .012, .5, 4), im = new THREE.InstancedMesh(g, metal, n), o = new THREE.Object3D(); for (let i = 0; i < n; i++){ o.position.set(x0 + (i + .5) * .4, y + .18, z - .18); o.rotation.z = i % 2 ? .75 : -.75; o.updateMatrix(); im.setMatrixAt(i, o.matrix); } house.add(im); };
    const ty = club ? 3.9 : 6.6, half = club ? 4.5 : 7; truss(-half, half, ty, -2.2); truss(-half, half, ty + (club ? 0 : .5), 3.2);
    const lampG = new THREE.CylinderGeometry(.13, .17, .34, 16);
    for (let i = 0; i < V.beams; i++){ const back = i % 2, n = V.beams / 2, k = Math.floor(i / 2), x = -half * .88 + (k + .5) * half * 1.76 / n, b = beam(club ? 10 : 34, club ? 1.1 : 2.6); b.mesh.position.set(x, ty - .25, back ? 3.2 : -2.2); house.add(b.mesh); add(lampG, black, x, ty - .12, back ? 3.2 : -2.2, house); beams.push({...b, i, x, back, f:flare(x, ty - .3, back ? 3.2 : -2.2, .9, house)}); }
    // follow spots from the back of the room, right in your eyes
    const far = club ? -13 : fest ? -62 : -46, fy = club ? 2.6 : fest ? 12 : 15.5; [-1, 0, 1].forEach(k => { const p = new THREE.Vector3(k * (club ? 2.5 : 15), fy, far); const b = beam(p.length() * .98, club ? 1.1 : 2.4); b.mesh.position.copy(p); b.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(k * -.4, .8, 0).sub(p).normalize()); house.add(b.mesh); beams.push({...b, spot:true, i:k, f:flare(p.x, p.y, p.z, club ? 1.5 : 7, house)}); });
    [-1, 1].forEach(k => { for (let j = 0; j < 4; j++) blinders.push(flare(k * half * .72 + (j % 2) * .34, ty + .1 - (j >> 1) * .34, -2.4, 1.1, house)); });
    if (club){ const brick = tex(256, 256, (g, w, h) => { g.fillStyle = '#1a0f0c'; g.fillRect(0, 0, w, h); for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++){ g.fillStyle = `hsl(${rnd(8, 18)},${rnd(28, 42)}%,${rnd(13, 21)}%)`; g.fillRect(x * 32 + (y % 2) * 16 + 1, y * 16 + 1, 30, 14); } }, 5, 2);
      const wall = M(0xffffff, 0, .95, {map:brick}); add(new THREE.PlaneGeometry(18, 7), wall, 0, 1.6, -14, house); [-1, 1].forEach(k => add(new THREE.PlaneGeometry(26, 7), wall, k * 7.8, 1.6, -4, house, -k * Math.PI / 2)); const c = add(new THREE.PlaneGeometry(18, 26), matte, 0, 5, -4, house); c.rotation.x = Math.PI / 2;
      const bar = new THREE.MeshBasicMaterial({color:new THREE.Color(2.4, .4, 1.3)}); add(new THREE.BoxGeometry(2.6, .05, .05), bar, 4.4, 1.7, -13.8, house); add(new THREE.BoxGeometry(.05, .6, .05), bar, 3.1, 1.4, -13.8, house); add(new THREE.BoxGeometry(4.6, 1.1, .6), M(0x2a160c, .1, .4), 3.6, floorY + .55, -13.2, house); }
    else if (!fest){ for (let k = 0; k < 9; k++){ const R = 29.4 + k * 1.9, g = new THREE.CylinderGeometry(R, R, 1.15, 72, 1, true, Math.PI - 1.45, 2.9); const m = add(g, M(0x14161d, .1, .9, {side:THREE.DoubleSide}), 0, floorY + .8 + k * 1.15, -6, house); m.scale.x = 1.1; }
      const s = []; for (let i = 0; i < 130; i++){ const a = rnd(-1.4, 1.4); s.push(Math.sin(a) * 52, floorY + 13 + rnd(0, .3), -6 - Math.cos(a) * 47); } const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(s, 3)); house.add(new THREE.Points(pg, new THREE.PointsMaterial({color:new THREE.Color(2, 1.5, .9), size:.28, fog:false})));
      [-26, -38].forEach(z => truss(-22, 22, 15.5, z)); }
    else { const s = []; for (let i = 0; i < 1500; i++){ const a = rnd(0, 6.283), e = Math.asin(rnd(.06, 1)); s.push(Math.cos(a) * Math.cos(e) * 220, Math.sin(e) * 220, Math.sin(a) * Math.cos(e) * 220); } const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(s, 3)); house.add(new THREE.Points(pg, new THREE.PointsMaterial({color:0xcfdcff, size:.55, fog:false, transparent:true, opacity:.8})));
      const hill = tex(1024, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#04060b'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, 52 + Math.sin(x * .011) * 22 + Math.sin(x * .037) * 9 + rnd(-4, 4)); g.lineTo(w, h); g.fill(); }); const hm = add(new THREE.CylinderGeometry(200, 200, 34, 64, 1, true), new THREE.MeshBasicMaterial({map:hill, transparent:true, side:THREE.BackSide, fog:false}), 0, 12, 0, house); hm.renderOrder = -1;
      add(new THREE.SphereGeometry(5, 32, 20), new THREE.MeshBasicMaterial({color:new THREE.Color(1.5, 1.45, 1.3), fog:false}), 70, 82, -170, house);
      [-1, 1].forEach(k => { add(new THREE.BoxGeometry(2.2, 9, 2.2), black, k * 9.5, 3, -2, house); [-22, 22].forEach(x => { const f = flare(x * k, 3, -40, 2, house); f.material.color.set(0xffb066); }); }); }
    crowd.pu.px.value = renderer.getPixelRatio(); S.dirty = true;
  }
  /* ---------- effects: sparks on the big moments, confetti at the end ---------- */
  const N = 700, cs = new Float32Array(N * 4), cg = new THREE.InstancedBufferGeometry(), cq = new THREE.PlaneGeometry(.07, .045); cg.index = cq.index; cg.attributes.position = cq.attributes.position; for (let i = 0; i < N * 4; i++) cs[i] = Math.random(); cg.setAttribute('s', new THREE.InstancedBufferAttribute(cs, 4)); cg.instanceCount = N;
  const conf = new THREE.Mesh(cg, new THREE.ShaderMaterial({side:THREE.DoubleSide, uniforms:{t:{value:99}}, vertexShader:`attribute vec4 s; uniform float t; varying vec3 c; void main(){ float a = t * (3. + s.x * 6.) + s.y * 6.; vec3 p = position; p.yz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.yz; float side = s.z < .5 ? -1. : 1., k = 1. - exp(-t * 1.6);
      vec3 o = vec3(side * (4.6 - k * (1. + s.x * 7.5)) + sin(t * 1.3 + s.y * 9.) * .3, .3 + k * (4. + s.y * 4.) - t * t * .045 - t * (.45 + s.w * .3), -2.5 + (s.w - .55) * k * 9.); c = .55 + .45 * cos(6.283 * (s.w + vec3(0., .33, .67))); gl_Position = projectionMatrix * viewMatrix * vec4(p + o, 1.); }`, fragmentShader:'varying vec3 c; void main(){ gl_FragColor = vec4(c * (gl_FrontFacing ? .95 : .45), 1.); }'})); conf.frustumCulled = false; conf.visible = false; scene.add(conf);
  const SN = 900, sg = new THREE.BufferGeometry(), ss = new Float32Array(SN * 3); for (let i = 0; i < ss.length; i++) ss[i] = Math.random(); sg.setAttribute('position', new THREE.BufferAttribute(ss, 3));
  const spark = new THREE.Points(sg, new THREE.ShaderMaterial({transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, uniforms:{t:{value:99}, px:{value:1}}, vertexShader:`uniform float t, px; varying float a; void main(){ float side = floor(position.x * 4.), life = .9, born = position.y * 1.7, q = t - born, l = clamp(q / life, 0., 1.); a = step(0., q) * step(q, life) * (1. - l);
      float an = fract(position.x * 97.) * 6.283, sp = position.z; vec3 p = vec3((side - 1.5) * 3.2 + cos(an) * sp * .55 * q, .1 + (6.5 + sp * 1.8) * q - 5.2 * q * q, -2.45 + sin(an) * sp * .55 * q); vec4 mv = viewMatrix * vec4(p, 1.); gl_PointSize = px * clamp(16. / -mv.z, 1.5, 7.); gl_Position = projectionMatrix * mv; }`, fragmentShader:'varying float a; void main(){ if (a <= 0.) discard; float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(5., 2.6, .8) * a * max(0., 1. - d), 1.); }'})); spark.frustumCulled = false; spark.visible = false; scene.add(spark);

  /* ---------- where you look from ---------- */
  const VIEWS = {stage:{p:[.1, 1.66, .15], yaw:0, pitch:-.10, fov:64}, crowd:{p:[-.8, .75, -8.6], yaw:Math.PI + .05, pitch:.13, fov:58}, side:{p:[4.9, 2.1, 2.7], yaw:.82, pitch:-.10, fov:64}};
  const S = {t:0, energy:.25, target:.25, kick:0, level:0, beatN:-1, bar:0, big:'', pal, blind:0, dirty:true, view:'stage'}, look = {x:.1, y:1.66, z:.15, yaw:0, pitch:-.10, fov:64, dy:0, dp:0}; let raf = 0, last = 0, W = 0, H = 0, scale = 1, slow = 0, ledAt = 0;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let drag = null; const down = e => { drag = {x:e.clientX, y:e.clientY, dy:look.dy, dp:look.dp}; }, move = e => { if (!drag) return; look.dy = drag.dy + (e.clientX - drag.x) * .0045; look.dp = Math.max(-1, Math.min(.9, drag.dp + (e.clientY - drag.y) * .0035)); }, up = () => { drag = null; };
  canvas.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  function resize(){ const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || (w === W && h === H && !S.dirty)) return; W = w; H = h; S.dirty = false; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5) * scale); renderer.setSize(w, h, false); const s = renderer.getDrawingBufferSize(new THREE.Vector2()); glow.size(s.x, s.y); cam.aspect = w / h; spark.material.uniforms.px.value = crowd.pu.px.value = renderer.getPixelRatio(); }
  function frame(now){
    raf = requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000 || .016); last = now; S.t += dt; resize(); if (!W) return;
    // slower phones: draw fewer pixels instead of dropping frames
    slow = slow * .95 + (dt > .034 ? .05 : 0); if (slow > .7 && scale > .5){ scale -= .15; slow = 0; S.dirty = true; }
    const p = opts.pos(), beatF = p.on && p.b >= 0 ? (p.b + p.frac) * p.beats : S.t * 1.1, bn = Math.floor(beatF); if (p.on && p.b >= 0 && bn !== S.beatN){ S.beatN = bn; S.kick = 1; } S.bar = p.b; S.kick *= Math.exp(-dt * 5.5);
    S.level += ((opts.level ? opts.level() : 0) - S.level) * Math.min(1, dt * 14); S.energy += (S.target - S.energy) * Math.min(1, dt * 1.2); S.blind *= Math.exp(-dt * 1.7);
    ca.lerp(new THREE.Color(S.pal[0]), dt * 2); cb.lerp(new THREE.Color(S.pal[1]), dt * 2); const hot = .35 + S.energy * .75 + S.kick * (calm ? 0 : .35 * S.energy + .1) + S.level * .8;
    beams.forEach(b => { b.u.time.value = S.t; const c = b.spot ? new THREE.Color(1, .93, .82) : b.i % 3 ? ca : cb; b.u.c.value.copy(c);
      if (b.spot){ b.u.k.value = .5 + (b.i ? .1 : .35); b.f.material.color.copy(c).multiplyScalar(1.6 + S.blind * 2); return; }
      const sp = .35 + S.energy * .9, sw = Math.sin(S.t * sp + b.i * (S.energy > .6 ? .9 : .45)), tilt = (b.back ? .95 : 1.15) + .38 * Math.sin(S.t * sp * .8 + b.i * .7); b.mesh.rotation.set(tilt, 0, sw * .55 - b.x * .035, 'ZXY');
      b.u.k.value = hot * (S.energy > .7 && !calm ? .55 + .75 * ((bn + b.i) % 2 ? S.kick : 1 - S.kick) : 1); b.f.material.color.copy(c).multiplyScalar(1 + b.u.k.value * 2); });
    blinders.forEach(f => { f.material.color.setRGB(1, .8, .5).multiplyScalar(.05 + S.blind * 5); f.scale.setScalar(.7 + S.blind * 1.3); });
    const u = crowd.u; u.time.value = S.t; u.beat.value = beatF; u.energy.value = S.energy; u.la.value.copy(ca).multiplyScalar(1.5); u.lb.value.copy(cb).multiplyScalar(1.5); u.wash.value = .95 + hot * .85; u.blind.value = S.blind * 1.1 + .035; u.sweep.value = S.t * .5; crowd.pu.time.value = S.t; crowd.pu.on.value += ((S.energy < .45 ? .85 : .3) - crowd.pu.on.value) * dt * .6;
    const fc = ca.clone().lerp(cb, .5).multiplyScalar(V === VENUES.festival ? .012 : .035 + hot * .012); scene.fog.color.copy(fc); u.fogC.value.copy(fc); scene.background = fc.clone().multiplyScalar(.8); lip.material.color.copy(ca).multiplyScalar(1.5 + S.kick);
    deckL.forEach((l, i) => { l.color.copy(i === 1 ? cb : ca); l.intensity = 50 + 130 * hot; }); front.intensity = 70 + S.blind * 160; led.uniforms.k.value = 1.15 + S.kick * .4; cones.forEach(c => { c.position.z = 4.145 - S.kick * .006; });
    if (now - ledAt > 48){ ledAt = now; drawLed(S); }
    if (conf.visible){ conf.material.uniforms.t.value += dt; if (conf.material.uniforms.t.value > 16) conf.visible = false; } if (spark.visible){ spark.material.uniforms.t.value += dt; if (spark.material.uniforms.t.value > 3) spark.visible = false; }
    const v = VIEWS[S.view], e = Math.min(1, dt * 3.2); look.x += (v.p[0] - look.x) * e; look.y += (v.p[1] - look.y) * e; look.z += (v.p[2] - look.z) * e; look.fov += (v.fov - look.fov) * e; look.yaw += (v.yaw - look.yaw) * e; look.pitch += (v.pitch - look.pitch) * e;
    const br = calm ? 0 : 1; cam.position.set(look.x + br * Math.sin(S.t * .5) * .035, look.y + br * (Math.sin(S.t * .9) * .012 - S.kick * .008 * S.energy), look.z); cam.rotation.set(look.pitch + look.dp, look.yaw + look.dy + br * Math.sin(S.t * .23) * .02, br * Math.sin(S.t * .4) * .004, 'YXZ');
    cam.fov = cam.aspect < 1 ? Math.min(88, look.fov * 1.25) : look.fov; cam.updateProjectionMatrix(); glow.render(scene, cam, S.t);
  }
  venue(opts.venue); raf = requestAnimationFrame(frame);
  return {
    venue, view(n){ S.view = n; look.dy = look.dp = 0; }, big(t){ S.big = t; },
    energy(e, pi){ S.target = e; if (pi != null) S.pal = PALETTES[pi % PALETTES.length]; },
    hit(k = 1){ if (!calm) S.blind = Math.max(S.blind, k); }, sparks(){ if (calm) return; spark.visible = true; spark.material.uniforms.t.value = 0; }, confetti(){ conf.visible = true; conf.material.uniforms.t.value = 0; },
    dispose(){ cancelAnimationFrame(raf); canvas.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); }); glow.dispose(); env.dispose(); renderer.dispose(); }
  };
}
export const VENUE_LIST = Object.keys(VENUES).map(k => [k, VENUES[k].name]);
