/* Riff Lab 3D guitar: a real-time 3D neck and body that mirrors the flat fretboard.
   It reads the notes the flat board draws (#rl-board), so scales, chords, labels, capo and
   chord shapes always match it. Tapping a note in 3D taps the same note on the flat board.
   Loaded only when "3D guitar" is chosen, from vendor/three.module.min.js (works offline). */
import * as THREE from './vendor/three.module.min.js';

const L = 25.5, FRETS = 20;                                  // scale length (inches) and frets drawn
const posF = f => L * (1 - Math.pow(2, -f / 12));            // where fret f sits, from the nut
const noteX = f => f === 0 ? -0.42 : (posF(f - 1) + posF(f)) / 2;
const W = 1.55;                                              // the neck is drawn a little wider than life so labels fit
const span = x => W * (1.40 + (2.15 - 1.40) * x / L);          // distance from low to high string
const strZ = (s, x) => (2.5 - s) / 5 * span(x);              // low E (s = 0) nearest the viewer
const strY = x => 0.11 + (0.33 - 0.11) * Math.max(0, x) / L;
const boardW = x => W * (1.80 + (2.34 - 1.80) * x / posF(FRETS));
const SVG = {nutX:70, fw:(984 - 70) / 15, top:30, gap:34};

function woodTexture(base, grain, w = 512, h = 128, lines = 70, wobble = 3){
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < lines; i++){
    const y0 = Math.random() * h, a = .04 + Math.random() * .12;
    g.strokeStyle = grain; g.globalAlpha = a; g.lineWidth = .6 + Math.random() * 1.8; g.beginPath();
    for (let x = 0; x <= w; x += 16) g.lineTo(x, y0 + Math.sin(x / (40 + i) + i) * wobble);
    g.stroke();
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

export function mount(host, svg, opts = {}){
  const canvas = host.querySelector('canvas');
  const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true, powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 2, .1, 400);
  scene.add(new THREE.HemisphereLight(0xfff3e0, 0x3a2a22, 1.25));
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.4);
  sun.position.set(6, 22, 14); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left:-20, right:20, top:12, bottom:-12, near:1, far:60}); sun.shadow.bias = -.0004;
  sun.target.position.set(12, 0, 0); scene.add(sun, sun.target);
  const rim = new THREE.DirectionalLight(0xbfd8ff, .7); rim.position.set(-10, 8, -14); scene.add(rim);

  /* ---------- the guitar ---------- */
  const guitar = new THREE.Group(); scene.add(guitar);
  const rosewood = new THREE.MeshStandardMaterial({map:woodTexture('#3a2318', '#160a05', 1024, 128, 90, 1.5), roughness:.62});
  rosewood.map.repeat.set(1 / 20, 1 / 3);
  const mahog = new THREE.MeshStandardMaterial({map:woodTexture('#7b4a2a', '#3a1d0d', 1024, 128, 80, 2), roughness:.45, metalness:.02});
  mahog.map.repeat.set(1 / 10, 1 / 4);
  const spruce = new THREE.MeshStandardMaterial({map:woodTexture('#e4bf82', '#a87a3e', 512, 512, 160, 1), roughness:.38});
  spruce.map.repeat.set(1 / 16, 1 / 16); spruce.map.rotation = Math.PI / 2;
  const nickel = new THREE.MeshStandardMaterial({color:0xd8d8d2, metalness:1, roughness:.28});
  const bone = new THREE.MeshStandardMaterial({color:0xf1e9d6, roughness:.45});
  const pearl = new THREE.MeshStandardMaterial({color:0xf4f1ea, roughness:.25, metalness:.1, emissive:0x222222});
  const ebony = new THREE.MeshStandardMaterial({color:0x1d1410, roughness:.5});
  const shadowy = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

  // fretboard: a tapered slab whose top surface is y = 0
  const fbEnd = posF(FRETS) + .35, fbShape = new THREE.Shape();
  fbShape.moveTo(-.06, -boardW(0) / 2); fbShape.lineTo(fbEnd, -boardW(fbEnd) / 2); fbShape.lineTo(fbEnd, boardW(fbEnd) / 2); fbShape.lineTo(-.06, boardW(0) / 2); fbShape.closePath();
  const fbGeo = new THREE.ExtrudeGeometry(fbShape, {depth:.24, bevelEnabled:false}); fbGeo.rotateX(-Math.PI / 2); fbGeo.translate(0, -.24, 0);
  guitar.add(shadowy(new THREE.Mesh(fbGeo, rosewood)));

  // neck: half-round back under the fretboard, up to where it meets the body
  const joint = posF(14), neckGeo = new THREE.CylinderGeometry(1, 1, 1, 32, 1, false, 0, Math.PI);
  const neck = shadowy(new THREE.Mesh(neckGeo, mahog));
  neck.rotation.z = -Math.PI / 2; neck.scale.set(.85, joint + 1, .93 * W); neck.position.set((joint - 1) / 2, -.24, 0); guitar.add(neck);
  const heel = shadowy(new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.6, 1.9 * W), mahog)); heel.position.set(joint - .2, -1.5, 0); guitar.add(heel);

  // headstock, angled back from the nut, with six tuners
  const head = new THREE.Group(); head.position.set(-.1, -.24, 0); head.rotation.z = .23; guitar.add(head);
  const hsShape = new THREE.Shape(); hsShape.moveTo(0, -1.0 * W); hsShape.lineTo(-6.6, -2.1); hsShape.quadraticCurveTo(-7.5, 0, -6.6, 2.1); hsShape.lineTo(0, 1.0 * W); hsShape.closePath();
  const hsGeo = new THREE.ExtrudeGeometry(hsShape, {depth:.55, bevelEnabled:true, bevelSize:.06, bevelThickness:.06, bevelSegments:2});
  hsGeo.rotateX(-Math.PI / 2); hsGeo.translate(0, -.55, 0);
  head.add(shadowy(new THREE.Mesh(hsGeo, [ebony, mahog])));
  for (let i = 0; i < 6; i++){
    const side = i < 3 ? 1 : -1, k = i % 3, x = -1.6 - k * 1.75, z = side * 1.45;
    const post = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(.09, .11, .55, 12), nickel)); post.position.set(x, .27, z); head.add(post);
    const shaft = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .9, 10), nickel)); shaft.rotation.x = Math.PI / 2; shaft.position.set(x, -.25, z + side * .55); head.add(shaft);
    const btn = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, .12, 20), bone)); btn.rotation.x = Math.PI / 2; btn.scale.set(1, 1, .7); btn.position.set(x, -.25, z + side * 1.05); head.add(btn);
  }

  // nut, frets and inlays
  const nut = shadowy(new THREE.Mesh(new THREE.BoxGeometry(.2, .16, boardW(0)), bone)); nut.position.set(-.08, .06, 0); guitar.add(nut);
  for (let f = 1; f <= FRETS; f++){
    const x = posF(f), fr = shadowy(new THREE.Mesh(new THREE.BoxGeometry(.07, .075, boardW(x) + .02), nickel));
    fr.position.set(x, .035, 0); guitar.add(fr);
  }
  const dotGeo = new THREE.CircleGeometry(.15, 24); dotGeo.rotateX(-Math.PI / 2);
  [3, 5, 7, 9, 15, 17, 19].forEach(f => { const d = new THREE.Mesh(dotGeo, pearl); d.position.set(noteX(f), .003, 0); guitar.add(d); });
  [-.7, .7].forEach(z => { const d = new THREE.Mesh(dotGeo, pearl); d.position.set(noteX(12), .003, z); guitar.add(d); });

  // body: a dreadnought outline with a sound hole, spruce top and mahogany sides
  const bx0 = joint - .7, body = new THREE.Shape(), pts = [
    [bx0, 0], [bx0 + .2, 4.2], [bx0 + 2.4, 5.6], [bx0 + 5.4, 5.2], [bx0 + 7.6, 4.55], [bx0 + 10.4, 6.6], [bx0 + 14.2, 7.6], [bx0 + 17.2, 6.4], [bx0 + 18.4, 3.2], [bx0 + 18.6, 0]
  ];
  const outline = pts.map(([x, z]) => new THREE.Vector2(x, z)).concat(pts.slice(0, -1).reverse().map(([x, z]) => new THREE.Vector2(x, -z)));
  body.moveTo(outline[0].x, outline[0].y); body.splineThru(outline.slice(1).concat([outline[0]]));
  const holeX = posF(FRETS) + 2.6, holeR = 2.0, hole = new THREE.Path(); hole.absarc(holeX, 0, holeR, 0, Math.PI * 2, true); body.holes.push(hole);
  const depth = 4.1, bodyGeo = new THREE.ExtrudeGeometry(body, {depth, bevelEnabled:true, bevelSize:.12, bevelThickness:.12, bevelSegments:3, curveSegments:48});
  bodyGeo.rotateX(-Math.PI / 2); bodyGeo.translate(0, -.36 - depth, 0);
  guitar.add(shadowy(new THREE.Mesh(bodyGeo, [spruce, mahog])));
  const cavity = new THREE.Mesh(new THREE.CylinderGeometry(holeR + .05, holeR + .05, depth - .3, 40, 1, true), new THREE.MeshStandardMaterial({color:0x24180f, roughness:1, side:THREE.BackSide}));
  cavity.position.set(holeX, -.36 - depth / 2 - .1, 0); guitar.add(cavity);
  const floorIn = new THREE.Mesh(new THREE.CircleGeometry(holeR + .05, 40), new THREE.MeshBasicMaterial({color:0x140c07}));
  floorIn.rotation.x = -Math.PI / 2; floorIn.position.set(holeX, -.36 - depth + .2, 0); guitar.add(floorIn);
  const rosette = new THREE.Mesh(new THREE.RingGeometry(holeR + .08, holeR + .45, 64), new THREE.MeshStandardMaterial({color:0x3a2a1c, roughness:.4}));
  rosette.rotation.x = -Math.PI / 2; rosette.position.set(holeX, -.355 + .13, 0); guitar.add(rosette);
  const rosette2 = new THREE.Mesh(new THREE.RingGeometry(holeR + .2, holeR + .3, 64), pearl);
  rosette2.rotation.x = -Math.PI / 2; rosette2.position.set(holeX, -.35 + .131, 0); guitar.add(rosette2);

  // bridge, saddle and pins
  const top = -.36 + .12;
  const bridge = shadowy(new THREE.Mesh(new THREE.BoxGeometry(1.2, .28, 6.6), ebony)); bridge.position.set(L + .35, top + .14, 0); guitar.add(bridge);
  const saddle = shadowy(new THREE.Mesh(new THREE.BoxGeometry(.12, .2, span(L) + .6), bone)); saddle.position.set(L, top + .36, 0); guitar.add(saddle);
  for (let s = 0; s < 6; s++){ const pin = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .14, 14), bone)); pin.position.set(L + .6, top + .32, strZ(s, L)); guitar.add(pin); }

  // strings: wound bronze for the low four, plain steel for the top two; they can vibrate
  const bronze = new THREE.MeshStandardMaterial({color:0xc9a06a, metalness:.9, roughness:.35});
  const strings = [];
  for (let s = 0; s < 6; s++){
    const r = [.032, .027, .022, .018, .012, .010][s], x0 = -.6, x1 = L + .55, segs = 96;
    const geo = new THREE.CylinderGeometry(r, r, 1, 6, segs, true); geo.rotateZ(-Math.PI / 2); geo.translate(.5, 0, 0);
    const base = geo.attributes.position.array.slice();
    const mesh = new THREE.Mesh(geo, s < 4 ? bronze : nickel); mesh.castShadow = true; guitar.add(mesh);
    // bend the straight tube onto the string's path: over the nut, then rising to the saddle
    const pos = geo.attributes.position.array;
    for (let i = 0; i < pos.length; i += 3){
      const u = base[i], x = x0 + u * (x1 - x0);
      pos[i] = x; pos[i + 1] = base[i + 1] + (x < 0 ? .13 + x * .25 : strY(x)) ; pos[i + 2] = base[i + 2] + strZ(s, Math.max(0, Math.min(L, x)));
    }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    strings.push({mesh, geo, path:pos.slice(), x0, x1, amp:0, start:0, from:0});
  }

  // capo bar (shown when the capo is on)
  const capo = new THREE.Group(); guitar.add(capo); capo.visible = false;
  const capoBar = shadowy(new THREE.Mesh(new THREE.BoxGeometry(.32, .3, 2.9 * W), new THREE.MeshStandardMaterial({color:0xe29a24, roughness:.35, metalness:.3})));
  capoBar.position.y = .42; capo.add(capoBar);
  const capoPad = new THREE.Mesh(new THREE.BoxGeometry(.3, .1, 2.6 * W), new THREE.MeshStandardMaterial({color:0x222222, roughness:.9})); capoPad.position.y = .24; capo.add(capoPad);

  // a soft shadow under the guitar
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), new THREE.ShadowMaterial({opacity:.16}));
  floor.rotation.x = -Math.PI / 2; floor.position.set(12, -.36 - depth - .4, 0); floor.receiveShadow = true; scene.add(floor);

  /* ---------- note markers, mirrored from the flat board ---------- */
  const markers = new THREE.Group(); guitar.add(markers);
  const texCache = new Map(), font = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
  function markerTex(kind, label, ring){
    const key = kind + '|' + label + '|' + ring; if (texCache.has(key)) return texCache.get(key);
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const fill = {root:'#e29a24', note:'#f6efdf', shape:'#2f6489', shapeRoot:'#1d3f57', mute:'rgba(0,0,0,0)'}[kind];
    const ink = {root:'#1d1100', note:'#2a2118', shape:'#ffffff', shapeRoot:'#ffd38a', mute:'#e8e2d6'}[kind];
    if (ring){ g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.fillStyle = '#1fb8cc'; g.fill(); }
    if (kind !== 'mute'){
      g.beginPath(); g.arc(64, 64, ring ? 46 : 54, 0, Math.PI * 2); g.fillStyle = fill; g.fill();
      g.lineWidth = 5; g.strokeStyle = kind === 'note' ? '#bda98a' : kind === 'shapeRoot' ? '#e29a24' : fill;
      if (kind === 'note' && label === '\u0000out') g.setLineDash([10, 7]);
      g.stroke(); g.setLineDash([]);
    }
    const text = label.replace('\u0000out', '');
    if (text){ g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `700 ${text.length > 2 ? 40 : 50}px ${font}`; g.fillText(text, 64, 67); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; texCache.set(key, t); return t;
  }
  let pxScale = .05, zoomK = 1, capoNow = 0;
  const live = new Map();   // "s,f" -> sprite, for taps and hits
  function place(sprite, s, f){
    const x = noteX(f); sprite.position.set(x, strY(Math.max(0, x)) + .08, strZ(s, Math.max(0, x)));
  }
  function sync(detail){
    if (detail && typeof detail.capo === 'number') capoNow = detail.capo;
    markers.children.slice().forEach(m => { markers.remove(m); m.material.dispose(); });
    live.clear();
    const chordView = svg.classList.contains('view-chord');
    svg.querySelectorAll('g.n').forEach(g => {
      const cl = g.classList, s = +g.dataset.s, f = +g.dataset.f;
      const chord = cl.contains('chord'), dim = cl.contains('dim');
      if (cl.contains('xtra') && !(chordView && chord)) return;
      let op = dim ? (chord ? .5 : .22) : 1;
      if (chordView) op = chord ? (dim ? .45 : 1) : .08;
      const label = (g.querySelector('text') || {}).textContent || '';
      const mat = new THREE.SpriteMaterial({map:markerTex(cl.contains('root') ? 'root' : 'note', cl.contains('out') ? label + '\u0000out' : label, chord), transparent:true, opacity:op, depthWrite:false});
      mat.sizeAttenuation = false;
      const sp = new THREE.Sprite(mat); sp.userData = {g, s, f, base:1, pulse:0, tappable: !(chordView && !chord)};
      sp.renderOrder = 2; place(sp, s, f); sp.scale.setScalar(pxScale * zoomK); markers.add(sp); live.set(s + ',' + f, sp);
    });
    // chord shape up the neck, drawn on top of the scale notes
    const cs = svg.querySelector('#rl-cs');
    if (cs) cs.querySelectorAll('g.cs > g, g.cs > text.mute').forEach(el => {
      const circ = el.tagName.toLowerCase() === 'text' ? el : el.querySelector('circle'); if (!circ) return;
      const cx = +(circ.getAttribute('cx') || circ.getAttribute('x')), cy = +(circ.getAttribute('cy') || circ.getAttribute('y'));
      const fr = Math.abs(cx - (SVG.nutX - 26)) < 1 ? 0 : Math.round((cx - SVG.nutX) / SVG.fw + .5), s = Math.round(5 - (cy - SVG.top) / SVG.gap);
      const mute = el.tagName.toLowerCase() === 'text', role = mute ? '×' : (el.querySelector('text') || {}).textContent || '';
      const mat = new THREE.SpriteMaterial({map:markerTex(mute ? 'mute' : el.classList.contains('r') ? 'shapeRoot' : 'shape', role, false), transparent:true, depthWrite:false});
      mat.sizeAttenuation = false;
      const sp = new THREE.Sprite(mat); sp.userData = {base:1.12, pulse:0}; sp.renderOrder = 3;
      place(sp, s, fr + capoNow); sp.position.y += .02; sp.scale.setScalar(pxScale * zoomK * 1.12); markers.add(sp);
    });
    capo.visible = capoNow > 0;
    if (capoNow > 0){ const x = posF(capoNow) - .22; capo.position.set(x, 0, 0); capoBar.scale.z = capoPad.scale.z = boardW(x) / (2.6 * W); }
    wake();
  }

  /* ---------- hits: pulse the marker and set the string ringing ---------- */
  function hit(d){
    const sp = live.get(d.s + ',' + d.f); if (sp) sp.userData.pulse = 1;
    const st = strings[d.s]; if (st){ st.amp = .09; st.start = performance.now(); st.from = d.f > 0 ? posF(d.f) : -.1; }
    wake();
  }

  /* ---------- camera: drag to turn, pinch or wheel to zoom, tap a note ---------- */
  const VIEWS = {neck:{tx:7.9, ty:0, theta:0, phi:.5, r:20}, guitar:{tx:13.5, ty:-1.5, theta:.32, phi:.88, r:50}};
  const halfW = () => Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect);
  // frets 0 to 15 fill the width on a wide screen; a phone starts on the first 7 frets and slides along
  const fitNeck = () => { const narrow = canvas.clientWidth < 620, wide = opts.fit || (narrow ? 9.6 : 18.5);
    VIEWS.neck.r = wide / (2 * Math.tan(halfW())) + 2; VIEWS.neck.tx = goalX != null ? goalX : narrow || opts.fit ? 4.4 : 7.9; };
  let goalX = null;   // focus(): the camera glides along the neck to centre a chord
  const cam = {...VIEWS.neck};
  function aimCamera(){
    cam.phi = Math.max(.05, Math.min(1.45, cam.phi)); cam.r = Math.max(5, Math.min(90, cam.r)); cam.tx = Math.max(-6, Math.min(32, cam.tx));
    camera.position.set(cam.tx + cam.r * Math.sin(cam.phi) * Math.sin(cam.theta), cam.ty + cam.r * Math.cos(cam.phi), cam.r * Math.sin(cam.phi) * Math.cos(cam.theta));
    camera.lookAt(cam.tx, cam.ty, 0);
    const z = Math.max(.42, Math.min(1.5, VIEWS.neck.r / cam.r));   // labels grow as you zoom in and shrink as you pull back
    if (z !== zoomK){ zoomK = z; markers.children.forEach(m => m.scale.setScalar(pxScale * zoomK * m.userData.base)); }
  }
  const ptrs = new Map(); let downAt = null, moved = 0, pinch0 = 0, r0 = 0;
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, {x:e.clientX, y:e.clientY});
    if (ptrs.size === 1){ downAt = {x:e.clientX, y:e.clientY}; moved = 0; }
    if (ptrs.size === 2){ const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); r0 = cam.r; }
  });
  canvas.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    const unit = 2 * cam.r * Math.tan(halfW()) / canvas.clientWidth;   // scene units per screen pixel
    if (ptrs.size === 1){
      // slide along the neck sideways and tilt up and down; shift-drag or right-drag spins it around
      if (e.shiftKey || (e.buttons & 2)) cam.theta -= dx * .006; else cam.tx -= dx * unit;
      cam.phi -= dy * .005;
    } else if (ptrs.size === 2){
      const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) cam.r = r0 * pinch0 / d;
      cam.tx -= dx * unit / 2;
    }
    camNeck = false; goalX = null; aimCamera(); wake();
  });
  const up = e => {
    const tap = ptrs.size === 1 && downAt && moved < 8; ptrs.delete(e.pointerId);
    if (tap) pick(e);
    if (!ptrs.size) downAt = null;
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', e => ptrs.delete(e.pointerId));
  canvas.addEventListener('wheel', e => { e.preventDefault(); camNeck = false; cam.r *= Math.exp(e.deltaY * .0012); aimCamera(); wake(); }, {passive:false});
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(e){
    const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(markers.children.filter(m => m.userData.g && m.userData.tappable), false);
    if (hits.length) hits[0].object.userData.g.dispatchEvent(new MouseEvent('click', {bubbles:true}));
  }

  /* ---------- drawing: only while something moves ---------- */
  let raf = 0, visible = true;
  function wake(){ if (!raf && visible) raf = requestAnimationFrame(frame); }
  function frame(now){
    raf = 0; let busy = false;
    if (goalX != null && Math.abs(cam.tx - goalX) > .01){ cam.tx += (goalX - cam.tx) * .14; aimCamera(); busy = true; }
    strings.forEach(st => {
      if (!st.amp) return;
      const t = (now - st.start) / 1000, a = st.amp * Math.exp(-t * 2.6), pos = st.geo.attributes.position.array, len = L - st.from;
      for (let i = 0; i < pos.length; i += 3){
        const x = st.path[i], u = (x - st.from) / len;
        const off = u > 0 && u < 1 ? a * Math.sin(Math.PI * u) * Math.cos(t * 2 * Math.PI * 14) : 0;
        pos[i + 1] = st.path[i + 1] + off; pos[i + 2] = st.path[i + 2] + off * .35;
      }
      st.geo.attributes.position.needsUpdate = true;
      if (a < .002){ st.amp = 0; pos.set(st.path); st.geo.attributes.position.needsUpdate = true; } else busy = true;
    });
    markers.children.forEach(m => {
      const u = m.userData; if (!u.pulse) return;
      u.pulse = Math.max(0, u.pulse - .05); m.scale.setScalar(pxScale * zoomK * u.base * (1 + .6 * u.pulse)); if (u.pulse) busy = true;
    });
    renderer.render(scene, camera);
    if (busy) wake();
  }
  let camNeck = true;
  function resize(){
    const w = host.clientWidth, h = Math.round(opts.height ? opts.height(w) : Math.max(260, Math.min(520, w * .56)));
    renderer.setSize(w, h, false); canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const px = Math.max(17, Math.min(28, w / 34));                // markers keep a steady size on screen
    pxScale = 2 * px / (camera.projectionMatrix.elements[5] * h);
    if (camNeck) { fitNeck(); Object.assign(cam, VIEWS.neck); }
    zoomK = -1;
    aimCamera(); wake();
  }
  new ResizeObserver(resize).observe(host);
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) wake(); }).observe(canvas);

  const onBoard = e => sync(e.detail), onHit = e => hit(e.detail);
  if (opts.listen !== false){ document.addEventListener('rl:board', onBoard); document.addEventListener('rl:hit', onHit); }
  resize(); sync();

  return {
    sync,
    view(name){ camNeck = name !== 'guitar'; if (camNeck) fitNeck(); Object.assign(cam, VIEWS[name] || VIEWS.neck); aimCamera(); wake(); },
    setCapo(c){ capoNow = c; sync(); },
    hit,
    // ring several strings at once, a few milliseconds apart, like a strum
    strum(list){ list.forEach((d, i) => setTimeout(() => hit(d), i * 18)); },
    // glide so that frets lo..hi sit in the middle of the view
    focus(lo, hi){ const x = (noteX(Math.max(0, lo)) + noteX(Math.max(1, hi))) / 2; if (!camNeck) return; goalX = Math.max(opts.fit ? opts.fit / 2 - .8 : 4.4, x); wake(); }
  };
}
