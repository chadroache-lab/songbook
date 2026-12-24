/* Space flight: the other thing the stage can show. The song is the journey: out through a nebula, over a spiral
   galaxy, past a ringed planet, into a black hole, and out into a different sky. Nothing is downloaded: the gas is
   computed once into a sky map, the galaxies are tens of thousands of stars, and the black hole traces how light
   bends around it for every pixel. */
import * as THREE from './vendor/three.module.min.js';
import {Glow} from './stage3d.js';

const rnd = (a, b) => a + Math.random() * (b - a), ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, mixn = (a, b, k) => a + (b - a) * k;
export const HOLE = .655;   // how far through the journey you cross the horizon

const N3 = `precision highp sampler3D; uniform sampler3D nz;
  float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return texture(nz, (i + f + .5) / 64.).r; }
  float fbm(vec3 p, int o){ float s = 0., a = .5, t = 0.; for (int i = 0; i < 7; i++){ if (i >= o) break; s += a * n3(p); t += a; a *= .52; p = p.yzx * 2.03 + vec3(17.1, 5.3, 9.7); } return s / t; }`;
/* the far sky: gas from the map, and stars worked out per pixel so they stay sharp even when a black hole smears them */
const SKY = `uniform samplerCube sky; uniform float px, starK, gasK, time;
  float h1(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  vec3 starsAt(vec3 d, float n, float dens){ vec3 a = abs(d); vec2 u; float f; if (a.x > a.y && a.x > a.z){ u = d.yz / a.x; f = d.x > 0. ? 0. : 1.; } else if (a.y > a.z){ u = d.xz / a.y; f = d.y > 0. ? 2. : 3.; } else { u = d.xy / a.z; f = d.z > 0. ? 4. : 5.; }
    u = (u * .5 + .5) * n; vec2 c = floor(u); vec3 k = vec3(c, f * 17. + n); float r = h1(k); if (r > dens) return vec3(0.);
    vec2 o = vec2(h1(k + 3.7), h1(k + 9.1)) * .7 + .15; float s = pow(h1(k + 5.5), 7.), w = px * n * (.42 + s * .75), q = length(u - c - o) / w, b = exp(-q * q) * (.10 + 3.2 * s) + s * .10 / (1. + q * q * 1.6) * smoothstep(9., 3., q);
    float t = h1(k + 1.3); vec3 col = t < .3 ? vec3(1., .72, .5) : t < .62 ? vec3(1., .95, .88) : vec3(.62, .78, 1.); return col * b * (.85 + .15 * sin(time * 2. + r * 900.)); }
  vec3 skyAt(vec3 d){ vec3 g = texture(sky, d).rgb; return g * gasK + (starsAt(d, 34., .13) * 1.5 + starsAt(d, 110., .11) * .8 + starsAt(d, 250., .15) * .4) * starK * (1. - .55 * clamp(dot(g, vec3(.5)), 0., 1.)); }`;
const FS = 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = vec4(position.xy, 1., 1.); }';
const RAY = 'uniform mat3 look; uniform vec2 fov; vec3 ray(){ return normalize(look * vec3(v * fov, -1.)); }';

export function mountSpace(canvas, opts){
  const small = matchMedia('(max-width:700px)').matches || matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({canvas, antialias:false, powerPreference:'high-performance'}); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false;
  const glow = new Glow(renderer), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(66, 1, .1, 900), bin = [glow], keep = o => { bin.push(o); return o; };
  const nd = new Uint8Array(64 * 64 * 64); let sd = 20261224; for (let i = 0; i < nd.length; i++){ sd = Math.imul(sd ^ sd >>> 15, sd | 1); sd ^= sd + Math.imul(sd ^ sd >>> 7, sd | 61); sd = (sd + 0x6D2B79F5 + i) | 0; nd[i] = (sd ^ sd >>> 14) >>> 24; }   /* the same sky every time */ const nz = keep(new THREE.Data3DTexture(nd, 64, 64, 64)); nz.format = THREE.RedFormat; nz.minFilter = nz.magFilter = THREE.LinearFilter; nz.wrapS = nz.wrapT = nz.wrapR = THREE.RepeatWrapping; nz.unpackAlignment = 1; nz.needsUpdate = true;
  const mat = (u, vs, fs, x = {}) => keep(new THREE.ShaderMaterial({uniforms:u, vertexShader:vs, fragmentShader:'precision highp float;\n' + fs, ...x})), ADD = {transparent:true, depthWrite:false, blending:THREE.AdditiveBlending}, C = h => new THREE.Color(h);
  const quad = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2))); quad.frustumCulled = false; const qs = new THREE.Scene(); qs.add(quad); const flat = (m, to, face) => { quad.material = m; renderer.setRenderTarget(to || null, face || 0); renderer.render(qs, glow.cam); };

  /* ---------- the gas, worked out once for each side of the black hole ---------- */
  const PAL = [
    {a:C('#0c5a78'), b:C('#e2873a'), c:C('#c2294f'), d:C('#142a6e'), hot:C('#ffe3b8'), seed:new THREE.Vector3(11.3, 4.1, 27.7)},
    {a:C('#6a1fb0'), b:C('#1fc7a6'), c:C('#e0409a'), d:C('#0c2c8c'), hot:C('#d8f4ff'), seed:new THREE.Vector3(41.9, 33.2, 8.4)}];
  const bakeM = mat({nz:{value:nz}, face:{value:0}, seed:{value:PAL[0].seed}, a:{value:null}, b:{value:null}, c:{value:null}, d:{value:null}, hot:{value:null}}, FS, `varying vec2 v; uniform float face; uniform vec3 seed, a, b, c, d, hot; ${N3}
    void main(){ float s = v.x, t = v.y; vec3 r = face < .5 ? vec3(1., -t, -s) : face < 1.5 ? vec3(-1., -t, s) : face < 2.5 ? vec3(s, 1., t) : face < 3.5 ? vec3(s, -1., -t) : face < 4.5 ? vec3(s, -t, 1.) : vec3(-s, -t, -1.); r = normalize(r);
      vec3 q = r * 1.25 + seed, w = vec3(fbm(q, 4), fbm(q + 31.4, 4), fbm(q + 57.1, 4)) - .5, col = vec3(0.); float T = 1.;
      float mask = fbm(r * 1.05 + seed.zxy, 3) + .16 * exp(-pow(r.y - .3 * r.x, 2.) * 5.) + .10 * max(0., -r.z);   // most of it lies in a band, thickest where you are heading
      vec3 l1 = normalize(vec3(.35, .28, -1.)), l2 = normalize(vec3(-.75, -.1, -.6)), l3 = normalize(vec3(.6, .3, .8));
      for (int i = 0; i < 22; i++){ float k = float(i) / 21.; vec3 p = r * (2.1 + k * 1.3) + seed + w * 1.25; float n = fbm(p * 1.9, 7), e = 1. - abs(2. * fbm(p * 4.2 + w * 2., 6) - 1.);
        float den = smoothstep(.83, 1.10, n * .92 + e * .26 + mask * .62 - .16 - k * .03); if (den < .002) continue;
        float dust = smoothstep(.55, .75, fbm(p * 5.5 + 9., 6)) * smoothstep(.1, .5, den), lit = .22 + 1.5 * pow(max(0., dot(r, l1)), 9.) + 1.1 * pow(max(0., dot(r, l2)), 12.) + .9 * pow(max(0., dot(r, l3)), 8.);
        vec3 em = mix(mix(d, a, smoothstep(.35, .6, n)), mix(c, b, smoothstep(.4, .62, fbm(p * .9 + 70., 3))), smoothstep(.12, .75, den)); em = mix(em, hot, pow(den, 3.) * .55 * min(1., lit * .7)) * (.25 + 2.4 * pow(e, 7.));
        col += T * den * em * lit * (1. - .92 * dust) * .115; T *= exp(-den * (.10 + dust * .85)); }
      col += d * .010 + a * .006 * mask; gl_FragColor = vec4(max(col, 0.), 1.); }`, {depthTest:false, depthWrite:false});
  // both skies are painted small first, in a moment, then again at full size in tiles; how many tiles a frame gets
  // follows how fast this device is, so the flight never waits for the painting
  const size = opts.sky || (small ? 640 : 1024), box = z => keep(new THREE.WebGLCubeRenderTarget(z, {type:THREE.HalfFloatType, depthBuffer:false, generateMipmaps:false, minFilter:THREE.LinearFilter})), rough = [box(128), box(128)], skies = [box(size), box(size)], T = 8; let quick = 0, tile = 0, per = 3, baked = 0;
  function paint(rt, w, face){ const u = bakeM.uniforms, P = PAL[w]; u.face.value = face; u.seed.value = P.seed; 'a b c d hot'.split(' ').forEach(k => { u[k].value = P[k]; }); flat(bakeM, rt, face); }
  function bakeNext(dt){
    if (quick < 12){ paint(rough[quick < 6 ? 0 : 1], quick < 6 ? 0 : 1, quick % 6); quick++; return; } if (baked > 11) return;
    if (opts.rush) per = T * T; else per = dt < .022 ? Math.min(T * T, per * 1.4) : dt > .036 ? Math.max(1, per * .5) : per; const w = baked < 6 ? 0 : 1, rt = skies[w], q = size / T; rt.scissorTest = true;
    for (let i = 0; i < Math.floor(per); i++){ rt.scissor.set(tile % T * q, Math.floor(tile / T) * q, q, q); paint(rt, w, baked % 6); if (++tile === T * T){ tile = 0; baked++; break; } }
  }

  /* ---------- three ways to fill the view: plain sky, black hole, and the way through ---------- */
  const look = new THREE.Matrix3(), base = {nz:{value:nz}, sky:{value:skies[0].texture}, look:{value:look}, fov:{value:new THREE.Vector2()}, px:{value:.001}, starK:{value:1}, gasK:{value:1}, time:{value:0}}, NOZ = {depthTest:false, depthWrite:false};
  const skyM = mat({...base}, FS, `varying vec2 v; ${SKY} ${RAY} void main(){ gl_FragColor = vec4(skyAt(ray()), 1.); }`, NOZ);
  const tilt = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.24, .5, .19, 'ZXY')));
  const holeM = mat({...base, eye:{value:new THREE.Vector3(0, 0, 60)}, tilt:{value:tilt}, pulse:{value:0}, fade:{value:1}}, FS, `varying vec2 v; uniform vec3 eye; uniform mat3 tilt; uniform float pulse, fade; ${N3} ${SKY} ${RAY}
    vec4 disk(vec3 p, vec3 dir){ float r = length(p.xz); if (r < 2.7 || r > 15.) return vec4(0.); float w = 2.6 * pow(r, -1.5), an = atan(p.z, p.x), dn = 0., am = 0.;
      for (int i = 0; i < 2; i++){ float T = 14., ph = fract(time / T + float(i) * .5), g = an + w * (ph - .5) * T; vec3 q = vec3(r * 2.6, cos(g) * 2.2 + 8. * float(i), sin(g) * 2.2); dn += (1. - abs(2. * ph - 1.)) * (fbm(q, 5) * .62 + fbm(q * vec3(3.4, 1.6, 1.6) + 20., 4) * .5); }
      dn = smoothstep(.36, .86, dn); float edge = smoothstep(2.7, 3.5, r) * smoothstep(15., 7.5, r); vec3 vel = normalize(vec3(-p.z, 0., p.x)) * sqrt(.5 / r) * 1.05; float b = dot(vel, -dir), dop = pow(1. / (1. - b), 3.2);
      float t = clamp((r - 2.7) / 9., 0., 1.); vec3 c = mix(mix(vec3(1., .88, .72), vec3(1., .50, .15), smoothstep(0., .26, t)), vec3(.75, .11, .025), smoothstep(.22, 1., t)); c = mix(c, c * vec3(.8, .95, 1.3), clamp(b * 1.4, 0., .7));
      float k = edge * (.12 + 1.25 * dn); return vec4(c * k * dop * (1.5 / (1. + t * 3.4)) * (1. + pulse * .5), clamp(k * 1.25, 0., .97)); }
    void main(){ vec3 rd = ray(), p = tilt * eye, d = tilt * rd, col = vec3(0.); float A = 1., R = 30.; mat3 back = transpose(tilt); bool gone = false; float r = length(p);
      if (r > R){ float b = dot(p, d), q = b * b - dot(p, p) + R * R; if (q < 0. || b > 0.) gone = true; else p += d * (-b - sqrt(q)); }
      if (!gone){ vec3 h = cross(p, d); float h2 = dot(h, h); gone = false; bool eaten = true; r = length(p);
        for (int i = 0; i < ${small ? 84 : 128}; i++){ float dt = clamp(r * .11, .03, 2.2); vec3 a = -1.5 * h2 * p / pow(r, 5.); d += a * dt * .5; vec3 n = p + d * dt; float rn = length(n); d += -1.5 * h2 * n / pow(rn, 5.) * dt * .5;
          if (p.y * n.y < 0.){ vec3 x = mix(p, n, p.y / (p.y - n.y)); vec4 s = disk(x, normalize(d)); col += A * s.rgb * fade; A *= 1. - s.a * fade; }
          p = n; r = rn; if (r < 1.01) break; if (r > R + .5 && dot(p, d) > 0.){ eaten = false; break; } if (A < .02) break; }
        if (eaten) A = 0.; }
      if (A > .01) col += A * skyAt(normalize(back * d)); gl_FragColor = vec4(min(col, vec3(40.)), 1.); }`, NOZ);
  const tunM = mat({...base, go:{value:0}, open:{value:0}, inK:{value:0}, ca:{value:C('#2a7bff')}, cb:{value:C('#ff5a9a')}}, FS, `varying vec2 v; uniform float go, open, inK; uniform vec3 ca, cb; ${N3} ${SKY} ${RAY}
    void main(){ vec3 d = ray(); float r = length(d.xy) / max(.0001, abs(d.z)), an = atan(d.y, d.x), z = 1. / max(r, .02), tw = an + z * .16 + time * .12; vec3 q = vec3(cos(tw) * 1.7, sin(tw) * 1.7, z * .55 + go);
      float f = fbm(q * vec3(2.1, 2.1, .5), 5), s = pow(1. - abs(2. * fbm(q * vec3(5., 5., .35) + 11., 4) - 1.), 7.), g = pow(1. - abs(2. * fbm(q * 1.3 + f * 1.4, 5) - 1.), 5.);
      vec3 c = mix(ca, cb, smoothstep(.32, .68, fbm(q * .8 + 40., 3))); vec3 col = c * (g * .75 + f * f * .10) + mix(c, vec3(1.), .5) * s * .38; col = col * col * 1.5 + col * .35; col *= smoothstep(0., .5, r) * (.25 + .7 * exp(-r * .6)); col += mix(c, vec3(.9, .96, 1.), .7) * .035 / (r * r * 3. + .05) * (1. - open * .6);
      if (open > 0.){ float R = .02 + pow(open, 2.2) * 5.5, e = r / R; vec3 n = normalize(d); float bend = pow(clamp(e, 0., 1.), 5.) * 1.5; n = normalize(vec3(n.xy * (1. - bend), n.z)); vec3 o = skyAt(n); float in_ = smoothstep(1., .93, e); col = mix(col, o, in_); col += vec3(.75, .9, 1.) * (exp(-pow((e - 1.) * 16., 2.)) * 3. + exp(-abs(e - 1.) * 5.) * .35) * (1. - smoothstep(.75, 1., open)); }
      gl_FragColor = vec4(col * inK, 1.); }`, NOZ);

  /* ---------- things you fly past: dust, and clouds of gas ---------- */
  const DN = small ? 260 : 460, dg = keep(new THREE.InstancedBufferGeometry()); dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); dg.setIndex([0, 1, 2, 0, 2, 3]); const dsd = new Float32Array(DN * 4); for (let i = 0; i < dsd.length; i++) dsd[i] = Math.random(); dg.setAttribute('s', new THREE.InstancedBufferAttribute(dsd, 4)); dg.instanceCount = DN;
  const dustM = mat({go:{value:0}, len:{value:.5}, res:{value:new THREE.Vector2()}, k:{value:1}}, `attribute vec4 s; uniform float go, len, k; uniform vec2 res; varying vec2 q; varying vec3 c;
    void main(){ float z = -mod(s.z * 160. - go, 160.) - .4; vec2 o = (s.xy - .5) * 90.; o += normalize(o + .001) * 1.6; vec4 a = projectionMatrix * viewMatrix * vec4(o, z, 1.), b = projectionMatrix * viewMatrix * vec4(o, z - len, 1.); vec2 A = a.xy / a.w * res, B = b.xy / b.w * res, d = A - B; float l = length(d); vec2 n = l > .001 ? d / l : vec2(1., 0.), m = vec2(-n.y, n.x);
      float w = clamp(16. * (.35 + s.w) / a.w, .5, 2.2) * res.y / 900.; w = max(w, .7); vec2 P = mix(B - n * w, A + n * w, position.x) + m * position.y * w; q = vec2(position.x, position.y); float dim = smoothstep(160., 90., -z) * k / (1. + l / w * .06); c = mix(vec3(1., .82, .66), vec3(.65, .82, 1.), s.w) * dim * (.25 + 1.3 * s.w * s.w); gl_Position = a.w < .3 || b.w < .3 ? vec4(9.) : vec4(P / res, .5, 1.); }`,
    `varying vec2 q; varying vec3 c; void main(){ float e = 1. - q.y * q.y; gl_FragColor = vec4(c * e * e * smoothstep(0., .8, q.x), 1.); }`, ADD); const dust = new THREE.Mesh(dg, dustM); dust.frustumCulled = false; scene.add(dust);
  const puffT = keep(new THREE.WebGLRenderTarget(1024, 1024, {type:THREE.UnsignedByteType, depthBuffer:false, generateMipmaps:true, minFilter:THREE.LinearMipmapLinearFilter}));
  flat(mat({nz:{value:nz}}, FS, `varying vec2 v; ${N3} void main(){ vec2 c = floor(v + 1.), u = fract(v * .999 + 1.) * 2. - 1.; vec3 p = vec3(u * 1.5, 0.) + vec3(c * 13., 3.); vec3 w = vec3(fbm(p, 4), fbm(p + 19., 4), fbm(p + 37., 4)) - .5; float n = fbm(p * 1.6 + w * 3., 7), e = 1. - abs(2. * fbm(p * 2.4 + w * 4. + 8., 6) - 1.), f = smoothstep(1., .15, length(u) + (fbm(p * 1.3 + 50., 3) - .5) * .9) * smoothstep(1., .82, max(abs(u.x), abs(u.y)));
    float den = smoothstep(.40, .82, n * .75 + e * .25) * f; gl_FragColor = vec4(den, pow(e, 5.) * f, fbm(p * .8 + 90., 3), 1.); }`, NOZ), puffT);
  const PN = small ? 40 : 72, pg = keep(new THREE.InstancedBufferGeometry()), pq = new THREE.PlaneGeometry(2, 2); pg.index = pq.index; pg.setAttribute('position', pq.attributes.position); const psd = new Float32Array(PN * 4); for (let i = 0; i < PN; i++) psd.set([Math.random(), Math.random(), (i + Math.random() * .6) / PN, Math.random()], i * 4); psd.set(psd); pg.setAttribute('s', new THREE.InstancedBufferAttribute(psd, 4)); pg.instanceCount = PN;
  const puffM = mat({t:{value:puffT.texture}, go:{value:0}, k:{value:1}, a:{value:null}, b:{value:null}, c:{value:null}, hot:{value:null}, pulse:{value:0}, time:{value:0}}, `attribute vec4 s; uniform float go, time; varying vec2 u; varying float f, m; varying vec2 cell;
    void main(){ float L = 200., z = -mod(s.z * L - go, L), an = s.x * 6.283, R = 9. + s.y * 34., sz = 13. + s.w * 17.; vec3 p = vec3(cos(an) * R * 1.25, sin(an) * R * .8, z); float ro = s.w * 6.28 + time * .012 * (s.x - .5); vec2 q = mat2(cos(ro), -sin(ro), sin(ro), cos(ro)) * position.xy * sz; vec4 mv = viewMatrix * vec4(p, 1.); mv.xy += q; float d = -mv.z; f = smoothstep(4., 30., d) * smoothstep(200., 120., d); m = s.y; u = position.xy * .5 + .5; cell = vec2(step(.5, fract(s.x * 7.)), step(.5, fract(s.w * 5.))); gl_Position = projectionMatrix * mv; if (f <= 0.) gl_Position = vec4(9.); }`,
    `uniform sampler2D t; uniform float k, pulse; uniform vec3 a, b, c, hot; varying vec2 u, cell; varying float f, m; void main(){ vec3 q = texture2D(t, (clamp(u, .006, .994) + cell) * .5).rgb; float d = q.r * f * k; vec3 col = mix(mix(a, c, smoothstep(.35, .65, q.b)), b, smoothstep(.45, .8, q.b * .5 + m * .5)); col = col * (.35 + q.g * 1.7) + hot * pow(q.r, 4.) * q.g * .5; gl_FragColor = vec4(col * d * (.55 + pulse * .25), d * .42); }`,
    {transparent:true, depthWrite:false, blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneMinusSrcAlphaFactor}); const puffs = new THREE.Mesh(pg, puffM); puffs.frustumCulled = false; puffs.renderOrder = 2; scene.add(puffs);

  /* ---------- a spiral galaxy: stars you can fly through, over a disc of gas and dust lanes ---------- */
  function galaxy(n, wind, arms, warm, cool, gasA, gasB){
    const R = 46, G = new THREE.Group(), p = new Float32Array(n * 3), c = new Float32Array(n * 3), z = new Float32Array(n), cl = new THREE.Color(), g = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
    for (let i = 0; i < n; i++){ const k = Math.random(); let x, y, w, s, r;
      if (k < .24){ r = Math.pow(Math.random(), 1.9) * 12; const a = rnd(0, 6.283), e = Math.asin(rnd(-1, 1)); x = r * Math.cos(e) * Math.cos(a); w = r * Math.cos(e) * Math.sin(a); y = r * Math.sin(e) * .62; cl.copy(warm).lerp(C('#fff2dc'), Math.random() * .7).multiplyScalar(rnd(.25, .9)); s = rnd(.5, 1.1); }
      else if (k < .32){ const a = rnd(0, 6.283), e = Math.asin(rnd(-1, 1)); r = R * rnd(.3, 1.25); x = r * Math.cos(e) * Math.cos(a); w = r * Math.cos(e) * Math.sin(a); y = r * Math.sin(e) * .7; cl.set('#ffd9b0').multiplyScalar(rnd(.08, .3)); s = .6; }
      else { r = 3.5 + Math.pow(Math.random(), .72) * (R - 3.5); const off = k < .84, sp = off ? g() * (.16 + 1.7 / r) : rnd(-1.6, 1.6), a = Math.floor(rnd(0, arms)) * 6.283 / arms + Math.log(r / 3) * wind + sp; x = Math.cos(a) * r + g() * .5; w = Math.sin(a) * r + g() * .5; y = g() * (.25 + 1.1 * Math.exp(-r / 9)); const q = Math.random(); cl.copy(warm).lerp(cool, Math.min(1, r / R * 1.5 + (off ? .25 : -.2))).multiplyScalar(rnd(.15, .75)); s = rnd(.4, 1);
        if (off && q < .016){ cl.set('#ff4f86').multiplyScalar(1.3); s = rnd(1.6, 3); } else if (off && q < .05){ cl.copy(cool).lerp(C('#ffffff'), .5).multiplyScalar(2.1); s = rnd(1.2, 2); } }
      p.set([x, y, w], i * 3); c.set([cl.r, cl.g, cl.b], i * 3); z[i] = s; }
    const bg = keep(new THREE.BufferGeometry()); bg.setAttribute('position', new THREE.BufferAttribute(p, 3)); bg.setAttribute('c', new THREE.BufferAttribute(c, 3)); bg.setAttribute('z', new THREE.BufferAttribute(z, 1));
    const pm = mat({px:{value:1}, k:{value:1}}, 'attribute vec3 c; attribute float z; uniform float px, k; varying vec3 q; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); float d = -mv.z, s = px * z * 105. / d; q = c * k * min(1., s * s / 2.2) * smoothstep(.4, 3., d); gl_PointSize = clamp(s, 1.4, 22. * px); gl_Position = projectionMatrix * mv; }', 'varying vec3 q; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(q * (smoothstep(1., 0., d) * .55 + smoothstep(.45, 0., d) * .9), 1.); }', ADD);
    const gm = mat({nz:{value:nz}, a:{value:gasA}, b:{value:gasB}, warm:{value:warm}, k:{value:1}, wind:{value:wind}, arms:{value:arms}, R:{value:R}}, 'varying vec2 p; varying float d; void main(){ p = position.xz; vec4 mv = modelViewMatrix * vec4(position, 1.); d = -mv.z; gl_Position = projectionMatrix * mv; }', `varying vec2 p; varying float d; uniform vec3 a, b, warm; uniform float k, wind, arms, R; ${N3}
      void main(){ float r = length(p), an = atan(p.y, p.x), th = an - log(max(r, .5) / 3.) * wind; vec3 q = vec3(p * .16, 3.); vec3 w = vec3(fbm(q, 4), fbm(q + 21., 4), 0.) - .5; th += (w.x - .25) * .9; float c = .5 + .5 * cos(th * arms), arm = pow(c, 2.4), lane = pow(.5 + .5 * cos(th * arms - .95), 9.); float n = fbm(vec3(p * .34, 9.) + w * 3., 6), f = 1. - abs(2. * fbm(vec3(p * .8, 30.) + w * 4., 5) - 1.);
        float fall = exp(-r / (R * .36)) * smoothstep(R, R * .62, r), core = exp(-r * r / 34.); float gas = arm * (.25 + 1.5 * smoothstep(.35, .75, n)) + .16; vec3 col = mix(b, a, smoothstep(.4, .7, n)) * gas * fall * 1.05 + warm * (core * 1.7 + exp(-r / 6.) * .40); col += vec3(1., .22, .42) * pow(f, 9.) * arm * fall * 1.0;
        float dk = clamp(lane * smoothstep(.34, .62, n + f * .15) * 1.35, 0., .92) * smoothstep(2.5, 7., r) * smoothstep(R, R * .5, r); col *= 1. - dk; float near = smoothstep(1., 9., d); gl_FragColor = vec4(col * k * near, clamp(dk * .8 + gas * fall * .35, 0., 1.) * k * near); }`, {transparent:true, depthWrite:false, side:THREE.DoubleSide, blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneMinusSrcAlphaFactor});
    const pl = keep(new THREE.PlaneGeometry(R * 2, R * 2, 24, 24)); pl.rotateX(-Math.PI / 2); const disc = new THREE.Mesh(pl, gm), pts = new THREE.Points(bg, pm); pts.frustumCulled = disc.frustumCulled = false; pts.renderOrder = 1; G.add(disc, pts); G.visible = false; scene.add(G); return {G, pm, gm};
  }
  const g1 = galaxy(small ? 26000 : 64000, 2.35, 2, C('#ffc27a'), C('#8fb8ff'), C('#3f74d8'), C('#7a3f8a')), g2 = galaxy(small ? 26000 : 64000, 1.75, 3, C('#ffd6ee'), C('#7fffe0'), C('#1fa898'), C('#5a36c8'));

  /* ---------- a ringed giant ---------- */
  const planet = new THREE.Group(), PR = 12, sun = new THREE.Vector3(.72, .3, .62).normalize(), rn = new THREE.Vector3(0, 1, 0); planet.visible = false; scene.add(planet);
  const PU = {nz:{value:nz}, sun:{value:sun}, rn:{value:rn}, ctr:{value:planet.position}, time:{value:0}, PR:{value:PR}}, RING = `float ringD(float r){ float x = (r - 1.32) / 1.05; if (x < 0. || x > 1.) return 0.; float d = .45 + .55 * n3(vec3(x * 46., 2., 5.)) * n3(vec3(x * 13., 8., 1.)) * 2.; d *= smoothstep(0., .1, x) * smoothstep(1., .93, x); d *= 1. - .93 * smoothstep(.02, .0, abs(x - .60)); return clamp(d * (.35 + .8 * smoothstep(.1, .4, x)), 0., 1.); }`;
  const pv = 'varying vec3 N, W, O; void main(){ N = normalize(mat3(modelMatrix) * normal); O = position; W = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.); }';
  const body = new THREE.Mesh(keep(new THREE.SphereGeometry(PR, 96, 64)), mat(PU, pv, `varying vec3 N, W, O; uniform vec3 sun, rn, ctr; uniform float time, PR; ${N3} ${RING}
    void main(){ vec3 o = normalize(O), V = normalize(-W); float la = o.y; vec3 fl = vec3(o.xz * 3.2, la * 7.); float t1 = fbm(fl + vec3(time * .02, 0., 0.), 5) - .5, t2 = fbm(vec3(o.xz * 6., la * 16.) + t1 * 2.4, 5) - .5, y = la * 9. + t1 * 1.5 + t2 * .5, bd = n3(vec3(y * 1.3, 4., 7.)), b2 = n3(vec3(y * 3.1, 9., 2.));
      vec3 c = mix(vec3(.80, .56, .34), vec3(.95, .84, .66), smoothstep(.25, .75, bd)); c = mix(c, vec3(.52, .25, .13), smoothstep(.55, .85, b2) * .75); c = mix(c, vec3(.38, .46, .58), smoothstep(.6, 1., abs(la)) * .7); vec2 sp = vec2(atan(o.z, o.x) - 1.2, (la + .32) * 2.4); float s = length(sp * vec2(1., 1.9)); c = mix(c, vec3(.78, .26, .12) * (.8 + .5 * sin(s * 34. + t2 * 6.)), smoothstep(.34, .2, s) * .85); c *= .86 + .5 * t2;
      float L = dot(N, sun), day = smoothstep(-.08, .3, L) * max(.0, L * .9 + .1), sh = 1.; float dn = dot(sun, rn), q = dot(ctr - W, rn) / dn; if (q > 0.){ float rr = length(W + sun * q - ctr) / PR; sh = 1. - .82 * ringD(rr); }
      float rim = pow(1. - max(0., dot(N, V)), 3.); gl_FragColor = vec4(c * c * day * sh * 1.9 + vec3(1., .62, .34) * rim * smoothstep(-.25, .5, L) * .75 + c * .006, 1.); }`)); planet.add(body);
  const rgeo = keep(new THREE.RingGeometry(PR * 1.3, PR * 2.4, 160, 1)); rgeo.rotateX(-Math.PI / 2); const ring = new THREE.Mesh(rgeo, mat(PU, pv, `varying vec3 N, W, O; uniform vec3 sun, rn, ctr; uniform float time, PR; ${N3} ${RING} void main(){ float r = length(O) / PR, d = ringD(r); vec3 p = W - ctr; float b = dot(p, sun), q = length(p - sun * b), sh = b < 0. ? smoothstep(PR * .96, PR * 1.03, q) : 1.; float fw = pow(max(0., dot(normalize(W), sun)), 3.); vec3 c = mix(vec3(.72, .60, .46), vec3(.94, .88, .8), n3(vec3(r * 30., 1., 1.))); float g = .82 + .3 * n3(O * 5.); gl_FragColor = vec4(c * d * (.5 + fw * 1.1) * (.05 + .95 * sh) * g, d * .9); }`, {transparent:true, depthWrite:false, side:THREE.DoubleSide, blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneMinusSrcAlphaFactor})); planet.add(ring); planet.rotation.set(.42, .3, -.36); rn.applyEuler(planet.rotation);

  /* ---------- the last chord: a star goes ---------- */
  const NN = 2600, ng = keep(new THREE.BufferGeometry()), np = new Float32Array(NN * 3); for (let i = 0; i < NN; i++){ const a = rnd(0, 6.283), z = rnd(-1, 1), r = Math.sqrt(1 - z * z), k = Math.random() < .7 ? rnd(.86, 1) : rnd(.2, .9); np.set([Math.cos(a) * r * k, z * k, Math.sin(a) * r * k], i * 3); } ng.setAttribute('position', new THREE.BufferAttribute(np, 3));
  const nova = new THREE.Points(ng, mat({t:{value:99}, px:{value:1}}, 'uniform float t, px; varying vec3 c; void main(){ float k = (1. - exp(-t * .55)) * 34.; vec3 p = position * k + vec3(-9., 8., -70.); vec4 mv = viewMatrix * vec4(p, 1.); float l = length(position), f = fract(l * 91. + position.x * 57.); c = mix(vec3(1., .45, .2), vec3(.5, .85, 1.), f) * exp(-t * .28) * (.6 + 3. * exp(-t * 2.)); gl_PointSize = px * clamp(170. / -mv.z * (.5 + f), 1.5, 9.); gl_Position = projectionMatrix * mv; }', 'varying vec3 c; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(c * pow(max(0., 1. - d), 1.5), 1.); }', ADD)); nova.frustumCulled = false; nova.visible = false; scene.add(nova);
  const flash = new THREE.Mesh(quad.geometry, mat({k:{value:0}, asp:{value:1}}, 'varying vec2 v; uniform float asp; void main(){ v = position.xy; vec4 c = projectionMatrix * viewMatrix * vec4(-9., 8., -70., 1.); gl_Position = vec4(c.xy / c.w + position.xy * vec2(1.6 / asp, 1.6), .5, 1.); }', 'varying vec2 v; uniform float k; void main(){ float d = length(v), s = exp(-abs(v.x) * 60.) * exp(-abs(v.y) * 2.5) + exp(-abs(v.y) * 60.) * exp(-abs(v.x) * 2.5); gl_FragColor = vec4(vec3(.85, .93, 1.) * k * (exp(-d * 9.) * 2.5 + .02 / (d * d + .008) * smoothstep(1., .2, d) * .4 + s * .7), 1.); }', ADD)); flash.frustumCulled = false; flash.visible = false; scene.add(flash);

  /* ---------- flying ---------- */
  const S = {t:0, u:.02, go:0, energy:.3, target:.3, kick:0, boost:0, beatN:-1, dark:1, jump:null, mode:'song', free:0, hold:null, dirty:true, plunge:.62, level:0}, lk = {dy:0, dp:0}, eu = new THREE.Euler(0, 0, 0, 'YXZ'); let raf = 0, last = 0, W = 0, H = 0, scale = 1, slow = 0;
  let drag = null; const down = e => { drag = {x:e.clientX, y:e.clientY, dy:lk.dy, dp:lk.dp}; }, move = e => { if (!drag) return; lk.dy = drag.dy + (e.clientX - drag.x) * .004; lk.dp = Math.max(-1.2, Math.min(1.2, drag.dp + (e.clientY - drag.y) * .0035)); }, up = () => { drag = null; };
  canvas.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  function resize(){ const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || (w === W && h === H && !S.dirty)) return; W = w; H = h; S.dirty = false; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.25 : 1.5) * scale); renderer.setSize(w, h, false); const s = renderer.getDrawingBufferSize(new THREE.Vector2()); glow.size(s.x, s.y); cam.aspect = w / h; dustM.uniforms.res.value.set(s.x, s.y); [g1.pm, g2.pm, nova.material].forEach(m => { m.uniforms.px.value = s.y / 900; }); flash.material.uniforms.asp.value = cam.aspect; }
  function where(p){   // the song's place, stretched so the black hole falls on its big moment
    if (S.hold != null) return S.hold; if (S.mode !== 'song') return S.free; if (!p.total) return S.free; const f = Math.max(0, p.b + p.frac) / p.total; if (p.b < 0) return .02; return f < S.plunge ? .02 + f / S.plunge * (HOLE - .02) : HOLE + (f - S.plunge) / (1 - S.plunge) * (1 - HOLE);
  }
  function frame(now){
    raf = requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000 || .016); last = now; S.t += dt; resize(); if (!W) return;
    if (baked < 12){ bakeNext(dt); if (quick < 6){ renderer.setRenderTarget(null); renderer.setClearColor(0x000000, 1); renderer.clear(); return; } }
    if (baked > 11 || per === 1){ slow = slow * .95 + (dt > .034 ? .05 : 0); if (slow > .7 && scale > .45){ scale -= .15; slow = 0; S.dirty = true; } }
    const p = opts.pos(), bt = p.on && p.b >= 0 ? (p.b + p.frac) * p.beats : S.t * 1.1, bn = Math.floor(bt); if (p.on && p.b >= 0 && bn !== S.beatN){ S.beatN = bn; if (!calm) S.kick = 1; } S.kick *= Math.exp(-dt * 5); S.boost *= Math.exp(-dt * .8); S.energy += (S.target - S.energy) * Math.min(1, dt); S.level += ((opts.level ? opts.level() : 0) - S.level) * Math.min(1, dt * 12);
    if (S.mode !== 'song' || !p.total){ S.free += dt / 165; if (S.free > 1){ S.free = 0; } }
    const want = where(p); if (Math.abs(want - S.u) > .05) S.jump = want; if (S.jump != null){ S.dark = Math.max(0, S.dark - dt * 2.4); if (S.dark === 0){ S.u = want; S.jump = null; } } else { S.u += (want - S.u) * Math.min(1, dt * 2.2); S.dark = Math.min(1, S.dark + dt * 1.1); }
    const u = S.u, tk = (u - (HOLE - .004)) / .085, inTun = tk > 0 && tk < 1, bk = (u - .50) / (HOLE - .50), inHole = bk > 0 && !(tk > 0), far = u > HOLE + .03, P = PAL[far ? 1 : 0], sp = (calm ? .4 : 1) * (9 + S.energy * 17 + S.boost * 34 + S.kick * 5 * S.energy + (inTun ? 60 : 0) + (inHole ? bk * bk * 34 : 0)); S.go += dt * sp;
    // the camera drifts and banks; you can look around while it does
    const c = calm ? .3 : 1; eu.set(c * (Math.sin(S.t * .11) * .05 + Math.sin(S.t * .31) * .012) + lk.dp, c * (Math.sin(S.t * .083) * .09) + lk.dy, c * (Math.sin(S.t * .067) * .16 + (inHole ? ss(.2, 1, bk) * .22 : 0)), 'YXZ'); if (!drag && S.mode === 'song' && p.on){ lk.dy *= Math.exp(-dt * .12); lk.dp *= Math.exp(-dt * .12); }
    cam.rotation.copy(eu); cam.position.set(0, 0, 0); cam.fov = (cam.aspect < 1 ? 82 : 66) + (inTun ? 10 * Math.sin(Math.min(1, tk) * Math.PI) : 0) + S.boost * 5; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); look.setFromMatrix4(cam.matrixWorld); const f = Math.tan(cam.fov * Math.PI / 360); base.fov.value.set(f * cam.aspect, f); base.px.value = f / glow.main.height * 2; base.time.value = S.t; base.sky.value = (far ? baked > 11 ? skies : rough : baked > 5 ? skies : rough)[far ? 1 : 0].texture; const gk = mixn(1, .13, ss(.19, .30, u) * (1 - ss(HOLE + .02, HOLE + .05, u)) + ss(.80, .88, u) * .94); base.gasK.value = gk * (far ? .74 : 1.1) + S.kick * .10 * S.energy + S.boost * .3 + S.level * .4;
    let bg = skyM;
    if (inHole){ bg = holeM; const x = Math.pow(ss(0, 1, Math.min(1, bk) * .5 + .0) * 2, .9), r = 420 * Math.pow(1.75 / 420, Math.min(1, Math.max(0, 1 - Math.pow(1 - Math.min(1, bk), 1.55)) * .62 + Math.pow(Math.min(1, bk), 3) * .38)); holeM.uniforms.eye.value.set(r * .10 * (1 - bk), r * .02, r); holeM.uniforms.pulse.value = S.kick * S.energy + S.boost; holeM.uniforms.fade.value = ss(0, .08, bk); base.starK.value = 1; }
    if (inTun){ bg = tunM; const q = tunM.uniforms; q.go.value = S.go * .035; q.open.value = ss(.42, 1, tk); q.inK.value = ss(0, .10, tk) * (1 + S.kick * .15); q.ca.value.copy(PAL[0].a).lerp(PAL[1].a, tk).multiplyScalar(1.6); q.cb.value.copy(PAL[0].b).lerp(PAL[1].c, tk).multiplyScalar(1.6); }
    // what is out there right now
    const pk = (1 - ss(.23, .31, u)) + ss(HOLE + .075, HOLE + .10, u) * (1 - ss(.86, .93, u)); puffs.visible = pk > .01; puffM.uniforms.k.value = pk; puffM.uniforms.go.value = S.go * .62; puffM.uniforms.pulse.value = S.kick * S.energy + S.boost * 2; puffM.uniforms.time.value = S.t; ['a', 'b', 'c', 'hot'].forEach(k => { puffM.uniforms[k].value = P[k]; });
    dust.visible = !inTun; dustM.uniforms.go.value = S.go; dustM.uniforms.len.value = Math.min(9, sp * .035); dustM.uniforms.k.value = (.8 + S.kick * .5 + S.boost) * (inHole ? 1 - ss(.55, .85, bk) : 1);
    const k1 = (u - .16) / .27, k2 = (u - .80) / .20, fly = (g, k, on, a, b) => { g.G.visible = on; if (!on) return; const e = k * k * (3 - 2 * k) * .35 + k * .65; g.G.position.set(mixn(a[0], b[0], e), mixn(a[1], b[1], e), mixn(a[2], b[2], Math.pow(e, .8))); g.pm.uniforms.k.value = g.gm.uniforms.k.value = ss(0, .16, k) * (1 + S.kick * .12 * S.energy); };
    fly(g1, k1, k1 > 0 && k1 < 1, [30, 0, -300], [-6, -19, 62]); g1.G.rotation.set(.80 - .34 * Math.min(1, Math.max(0, k1)), S.t * .012, .30); if (k1 > .85) g1.pm.uniforms.k.value = g1.gm.uniforms.k.value *= 1 - ss(.85, 1, k1);
    fly(g2, k2, k2 > 0, [-34, 14, -330], [2, -3, -40]); g2.G.rotation.set(.95 - .25 * Math.min(1, Math.max(0, k2)), S.t * -.014, -.42);
    const k3 = (u - .385) / .155; planet.visible = k3 > 0 && k3 < 1; if (planet.visible){ planet.position.set(mixn(46, 27, k3), mixn(7, -4, k3), mixn(-400, 36, Math.pow(k3, .72))); body.rotation.y = S.t * .02; PU.time.value = S.t; }
    if (nova.visible){ const n = nova.material.uniforms.t; n.value += dt; flash.visible = true; flash.material.uniforms.k.value = calm ? .3 * Math.exp(-n.value) : 3.4 * Math.exp(-n.value * 1.1) + .25 * Math.exp(-n.value * .2); if (n.value > 18) nova.visible = flash.visible = false; }
    // draw: sky first, then what is in it, then the lens
    flat(bg, glow.main); renderer.clearDepth(); glow.mix.uniforms.k.value = .15; renderer.setRenderTarget(glow.main); renderer.render(scene, cam); canvas.style.opacity = S.dark * (inHole ? 1 - ss(.985, 1.0, bk) * .5 : 1); glow.lens(S.t);
  }
  raf = requestAnimationFrame(frame);
  return {
    space:true, venue(){}, big(){}, view(n){ S.hold = null; lk.dy = lk.dp = 0; if (n === 'hole'){ S.mode = 'hole'; S.free = .535; } else { if (n === 'free' && S.mode === 'song') S.free = S.u; S.mode = n; } }, plunge(f){ S.plunge = Math.max(.2, Math.min(.88, f)); },
    energy(e){ S.target = e; }, hit(k = 1){ if (!calm) S.boost = Math.max(S.boost, k * .6); }, sparks(){ if (!calm) S.boost = 1; }, confetti(){ nova.visible = true; nova.material.uniforms.t.value = 0; },
    at(){ return S.u; }, hold(u){ S.hold = u; }, ready(){ return baked > 11; },
    dispose(){ cancelAnimationFrame(raf); canvas.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); canvas.style.opacity = ''; bin.forEach(o => o.dispose()); renderer.dispose(); }
  };
}
