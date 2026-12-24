/* On stage: opens the space flight (space3d.js) or the 3D gig (stage3d.js), keeps it and the prompter in step with the
   song, and makes the sound around you. Everything you hear besides the song is synthesised here. */
(function () {
  'use strict';
  var A, P = window.Pro, S = null, three = null, g3d = null, svg = null, raf = 0, last = { b: -9, si: -1, on: false }, crowd = null, opt = { venue: 'space', view: 'stage', fly: 'song', noise: true, gtr: true };
  function space() { return opt.venue === 'space'; }
  function $(id) { return document.getElementById(id); }

  /* ---------- the crowd's sound ---------- */
  function voice(C, out, t, dur, f, peak) {   // one person going "wooo"
    var o = C.createOscillator(), g = C.createGain(), a = C.createBiquadFilter(), b = C.createBiquadFilter(), p = C.createStereoPanner(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(f * 0.8, t); o.frequency.linearRampToValueAtTime(f * (1 + Math.random() * 0.25), t + dur * 0.35); o.frequency.linearRampToValueAtTime(f * 0.85, t + dur);
    a.type = b.type = 'bandpass'; a.frequency.value = 480 + Math.random() * 500; a.Q.value = 4; b.frequency.value = 1100 + Math.random() * 900; b.Q.value = 5; p.pan.value = Math.random() * 1.8 - 0.9;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + dur * 0.25); g.gain.linearRampToValueAtTime(0, t + dur); o.connect(a); o.connect(b); a.connect(g); b.connect(g); g.connect(p); p.connect(out); o.start(t); o.stop(t + dur);
  }
  function render(sec, build) {
    var O = window.OfflineAudioContext || window.webkitOfflineAudioContext, C = new O(2, Math.ceil(32000 * sec), 32000), nb = C.createBuffer(2, 32000 * 3, 32000); for (var c = 0; c < 2; c++) { var d = nb.getChannelData(c); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    var ir = C.createBuffer(2, 32000 * 1.8, 32000); for (c = 0; c < 2; c++) { d = ir.getChannelData(c); for (i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
    var out = C.createGain(), rv = C.createConvolver(), w = C.createGain(); rv.buffer = ir; w.gain.value = 0.5; out.connect(C.destination); out.connect(rv); rv.connect(w); w.connect(C.destination); build(C, out, nb); return C.startRendering();
  }
  function roar(C, out, nb, sec, env, lo) { [[lo || 700, 0.7, 1], [1500, 0.8, 0.6], [2700, 1, 0.22]].forEach(function (b) { var s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(); s.buffer = nb; s.loop = true; f.type = 'bandpass'; f.frequency.value = b[0]; f.Q.value = b[1]; env(g.gain, b[2]); s.connect(f); f.connect(g); g.connect(out); s.start(0, Math.random() * 2); s.stop(sec); }); }
  function clapHit(C, out, nb, t, n, v) { for (var i = 0; i < n; i++) { var s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(), p = C.createStereoPanner(), at = Math.max(0, t + (Math.random() + Math.random() - 1) * 0.045); s.buffer = nb; f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 1500; f.Q.value = 1.6; p.pan.value = Math.random() * 1.8 - 0.9; g.gain.setValueAtTime(v * (0.5 + Math.random()), at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05 + Math.random() * 0.03); s.connect(f); f.connect(g); g.connect(p); p.connect(out); s.start(at, Math.random() * 2.8); s.stop(at + 0.1); } }
  function crowdInit() {
    if (crowd) return crowd.ready; var C = A.ctx(); if (!C) return Promise.resolve(); crowd = { C: C, bus: C.createGain(), bed: null }; crowd.bus.gain.value = opt.noise ? 1 : 0; crowd.bus.connect(C.destination);
    crowd.ready = Promise.all([
      render(8, function (O, out, nb) { roar(O, out, nb, 8, function (g, k) { for (var i = 0; i <= 8; i++) g.linearRampToValueAtTime(k * (i % 8 ? 0.05 + Math.random() * 0.05 : 0.07), i); }, 420); for (var i = 0; i < 26; i++) voice(O, out, Math.random() * 6.5, 0.5 + Math.random(), 170 + Math.random() * 330, 0.012); }),
      render(6, function (O, out, nb) { roar(O, out, nb, 6, function (g, k) { g.setValueAtTime(0.001, 0); g.linearRampToValueAtTime(k * 0.5, 0.55); g.linearRampToValueAtTime(k * 0.32, 2); g.linearRampToValueAtTime(0.0001, 5.9); }); for (var i = 0; i < 70; i++) voice(O, out, Math.random() * 2.6, 0.8 + Math.random() * 1.6, 220 + Math.random() * 480, 0.04); for (i = 0; i < 4; i++) { var t = 0.3 + Math.random() * 2.5, o = O.createOscillator(), g = O.createGain(); o.frequency.setValueAtTime(1500, t); o.frequency.linearRampToValueAtTime(2900, t + 0.18); o.frequency.setValueAtTime(1700, t + 0.24); o.frequency.linearRampToValueAtTime(2700, t + 0.4); o.frequency.linearRampToValueAtTime(1600, t + 0.75); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.02, t + 0.05); g.gain.linearRampToValueAtTime(0, t + 0.78); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.8); } for (i = 0; i < 26; i++) clapHit(O, out, nb, 0.4 + Math.random() * 4.5, 10, 0.05); }),
      render(0.9, function (O, out, nb) { clapHit(O, out, nb, 0.06, 80, 0.10); }),
      render(12, function (O, out, nb) { [[55, 0.05], [82.4, 0.03], [110.3, 0.022], [164.6, 0.012]].forEach(function (q, k) { [-0.25, 0.25].forEach(function (d, j) { var o = O.createOscillator(), g = O.createGain(), p = O.createStereoPanner(); o.frequency.value = Math.round((q[0] + d) * 12) / 12; p.pan.value = (j ? 1 : -1) * (0.3 + k * 0.2); for (var i = 0; i <= 12; i++) g.gain.linearRampToValueAtTime(q[1] * (0.65 + 0.35 * Math.cos(i / 12 * 6.283 * (1 + k % 3))), i || 0.001); o.connect(g); g.connect(p); p.connect(out); o.start(); }); }); }),
      render(7, function (O, out, nb) { [[60, 1.1], [140, 0.5], [420, 0.16]].forEach(function (b) { var s = O.createBufferSource(), f = O.createBiquadFilter(), g = O.createGain(); s.buffer = nb; s.loop = true; f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(b[0] * 0.5, 0); f.frequency.exponentialRampToValueAtTime(b[0] * 2.4, 3.4); f.frequency.exponentialRampToValueAtTime(b[0] * 0.6, 7); g.gain.setValueAtTime(0.0001, 0); g.gain.exponentialRampToValueAtTime(b[1] * 0.5, 3.3); g.gain.exponentialRampToValueAtTime(0.0001, 6.9); s.connect(f); f.connect(g); g.connect(out); s.start(); }); })
    ]).then(function (b) { crowd.loop = b[0]; crowd.cheer = b[1]; crowd.clap = b[2]; crowd.hum = b[3]; crowd.rush = b[4]; });
    return crowd.ready;
  }
  function shot(name, vol, rate) { if (!crowd || !crowd[name] || !opt.noise || space() !== (name === 'rush')) return; var s = crowd.C.createBufferSource(), g = crowd.C.createGain(); s.buffer = crowd[name]; s.playbackRate.value = rate || 0.96 + Math.random() * 0.08; g.gain.value = vol; s.connect(g); g.connect(crowd.bus); s.start(); }
  function bed(on) { if (!crowd) return; if (on && !crowd.bed && crowd.loop) { crowd.kind = space(); crowd.bed = crowd.C.createBufferSource(); crowd.bed.buffer = crowd.kind ? crowd.hum : crowd.loop; crowd.bed.loop = true; crowd.bedG = crowd.C.createGain(); crowd.bedG.gain.value = 0.8; crowd.bed.connect(crowd.bedG); crowd.bedG.connect(crowd.bus); crowd.bed.start(); } else if (!on && crowd.bed) { try { crowd.bed.stop(); } catch (e) {} crowd.bed = null; } }

  /* ---------- how each part of a song feels ---------- */
  function feel(name) { var n = String(name || '').toLowerCase(); return /solo|break|jam/.test(n) ? [1, 4] : /pre/.test(n) ? [0.6, 2] : /chorus|refrain|hook/.test(n) ? [0.92, 1] : /bridge|middle/.test(n) ? [0.55, 3] : /intro/.test(n) ? [0.32, 0] : /outro|end|coda/.test(n) ? [0.6, 3] : [0.4, 0]; }
  function build() {
    S = P.sheet('sgView', 'On stage', 'sg', close);
    S.act.innerHTML = '<label class="f">Scene<select id="sgVenue"><option value="space">Space flight</option><option value="club">Small club</option><option value="arena">Arena</option><option value="festival">Festival at night</option></select></label><div class="rl-seg" id="sgCam" role="group" aria-label="Camera"><button type="button" data-w="stage">Your eyes</button><button type="button" data-w="crowd">From the crowd</button><button type="button" data-w="side">Side stage</button></div><div class="rl-seg" id="sgFly" role="group" aria-label="Flight"><button type="button" data-w="song">Fly with the song</button><button type="button" data-w="free">Just fly</button><button type="button" data-w="hole">Black hole</button></div><button class="btn sm" type="button" id="sgNoise"></button><button class="btn sm" type="button" id="sgGtrB">Guitar</button><button class="btn sm" type="button" id="sgScreen">Me on the big screen</button>';
    S.body.innerHTML = '<canvas id="sgCanvas" aria-label="The 3D scene behind the song. Drag to look around."></canvas><video id="sgVid" playsinline muted hidden></video><div class="sg-low"><div class="sg-pr"><div class="sg-sec" id="sgSec"></div><div class="sg-lyr"><b id="sgL1"></b><span id="sgL2"></span></div><div class="sg-ch"><div class="sg-now"><b id="sgNow"></b><div class="pl-beats" id="sgBeats"></div></div><div class="sg-next"><small>Next</small><b id="sgNext"></b></div></div></div><div class="rl-3d sg-gtr" id="sgGtr"><canvas aria-hidden="true"></canvas></div><div class="sg-ctl"><button class="btn primary" type="button" id="sgGo">Start the show</button><button class="btn" type="button" id="sgRe">From the top</button><button class="btn" type="button" id="sgCoach">Coach listens</button></div></div><div class="sg-end" id="sgEnd" hidden></div>';
    S.act.querySelector('#sgVenue').addEventListener('change', function () { var was = space(); opt.venue = this.value; save(); if (space() !== was) { if (cam) screen(); bed(false); bed(true); scene(); } else if (three) three.venue(opt.venue); paint(); });
    $('sgFly').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { opt.fly = b.dataset.w; paint(); if (three && three.space) three.view(opt.fly); if (opt.fly === 'hole') setTimeout(function () { if (S.on && opt.fly === 'hole') shot('rush', 0.8); }, 15000); } });
    $('sgCam').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { opt.view = b.dataset.w; save(); paint(); if (three) three.view(opt.view); } });
    $('sgNoise').addEventListener('click', function () { opt.noise = !opt.noise; save(); paint(); });
    $('sgGtrB').addEventListener('click', function () { opt.gtr = !opt.gtr; save(); paint(); });
    $('sgScreen').addEventListener('click', screen);
    S.body.addEventListener('click', function (e) { if (e.target.id === 'sgCanvas') S.el.classList.toggle('show'); });
    $('sgGo').addEventListener('click', go); $('sgRe').addEventListener('click', function () { $('sgEnd').hidden = true; A.restart(); });
    $('sgCoach').addEventListener('click', function () { if (window.Coach.on()) { var r = window.Coach.stop(true); A.toast(r && !r.empty ? 'Scored ' + r.score + ' out of 100. The details are under Coach me.' : 'The coach has stopped listening.'); paint(); } else { A.stop(); window.Coach.listen().then(function (ok) { paint(); if (ok) A.toast(A.store.get('coachPhones', false) ? 'Listening. Start the show when you are ready.' : 'Listening. The band and the crowd go quiet so I hear only you. Wearing headphones? Say so under Coach me.'); }); } });
    $('sgEnd').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; $('sgEnd').hidden = true; if (b.dataset.a === 'again') { A.restart(); } else if (b.dataset.a === 'report') { S.hide(); window.Coach.open(true); } else S.hide(); });
  }
  function save() { A.store.set('stage', opt); }
  function paint() {
    if (crowd) crowd.bus.gain.value = opt.noise && !(window.Coach.on() && !A.store.get('coachPhones', false)) ? 1 : 0;
    $('sgVenue').value = opt.venue; $('sgNoise').textContent = (space() ? 'Space sound' : 'Crowd') + (opt.noise ? ': on' : ': off'); $('sgCam').hidden = $('sgScreen').hidden = space(); $('sgFly').hidden = !space(); [].forEach.call($('sgFly').children, function (b) { b.setAttribute('aria-pressed', b.dataset.w === opt.fly); }); $('sgNoise').classList.toggle('on', opt.noise); $('sgGtrB').classList.toggle('on', opt.gtr); $('sgGtrB').textContent = window.Inst.is() ? 'Piano' : 'Guitar'; $('sgGtr').hidden = !opt.gtr; if (g3d) { g3d.pause(!opt.gtr || !S.on); if (opt.gtr) g3d.resize(); }
    [].forEach.call($('sgCam').children, function (b) { b.setAttribute('aria-pressed', b.dataset.w === opt.view); }); var on = A.pos().on; $('sgGo').textContent = on ? (A.pos().mode === 'track' ? 'Pause' : 'Stop') : 'Start the show'; S.el.classList.toggle('live', on);
    $('sgCoach').classList.toggle('on', window.Coach.on()); $('sgCoach').textContent = window.Coach.on() ? 'Coach is listening' : 'Coach listens';
  }
  function go() { $('sgEnd').hidden = true; if (!A.pos().on) { shot('cheer', 0.9); if (three) three.hit(0.9); } A.toggle(); setTimeout(paint, 120); }
  var cam = null;
  function screen() {
    if (cam) { cam.getTracks().forEach(function (t) { t.stop(); }); cam = null; $('sgVid').srcObject = null; $('sgScreen').classList.remove('on'); return; }
    if (!navigator.mediaDevices) return A.toast('This browser cannot use the camera.');
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 } }, audio: false }).then(function (s) { if (!S.on) { s.getTracks().forEach(function (t) { t.stop(); }); return; } cam = s; var v = $('sgVid'); v.srcObject = s; v.play(); $('sgScreen').classList.add('on'); opt.view = 'crowd'; paint(); if (three) three.view('crowd'); A.toast('You are on the big screen. The picture stays on this device.'); }, function () { A.toast('The camera is blocked. Allow it for this app to appear on the screen.'); });
  }
  function board(name, strum) { if (!g3d || !name) return; var b = A.board(name); svg.innerHTML = ''; [].slice.call(b.svg.childNodes).forEach(function (n) { svg.appendChild(n); }); g3d.setCapo(A.capo()); g3d.sync({ capo: A.capo() }); g3d.focus(b.lo - 1, b.hi + 1); if (strum) g3d.strum(b.strum); }
  function tick() {
    raf = requestAnimationFrame(tick); var p = A.pos(), bars = A.bars(), cur = bars[Math.max(0, p.b)], song = A.song();
    if (p.on !== last.on) { last.on = p.on; paint(); }
    if (p.b !== last.b || p.on !== last.pon) {
      last.b = p.b; last.pon = p.on; var name = cur ? A.shape(cur.deg).name : '', k = Math.max(0, p.b) + 1; while (bars[k] && A.shape(bars[k].deg).name === name) k++;
      $('sgNow').textContent = name || '–'; $('sgNext').textContent = bars[k] ? A.shape(bars[k].deg).name + (k - p.b > 1 && p.b >= 0 ? ' in ' + (k - p.b) + ' bars' : '') : 'End'; board(name, p.on && p.b >= 0); if (three) three.big(p.on ? name : ''); if (three && three.space && p.on && three.at() > 0.6 && three.at() < 0.65 && last.rush !== A.song().id) { last.rush = A.song().id; shot('rush', 0.8); }
      if (cur && cur.si !== last.si && p.on && p.b >= 0) { last.si = cur.si; var f = feel((song.sections[cur.si] || {}).name); if (three) { three.energy(f[0], f[1] + (cur.si % 2)); if (f[0] > 0.85) { three.hit(1); three.sparks(); } } if (f[0] > 0.85) shot('cheer', 0.55); if (crowd && crowd.bedG) crowd.bedG.gain.linearRampToValueAtTime(0.5 + f[0] * 0.7, crowd.C.currentTime + 1); }
      if (!p.on) { last.si = -1; if (three) three.energy(0.3, 0); }
    }
    $('sgSec').textContent = p.note || (cur ? (song.sections[cur.si] || {}).name : '') || ''; var l = A.lyric(); $('sgL1').textContent = l.cur; $('sgL2').textContent = l.next;
    var bt = p.on && p.b >= 0 ? Math.floor(p.frac * p.beats) : -1, box = $('sgBeats'); if (box.children.length !== p.beats) box.innerHTML = new Array(p.beats + 1).join('<i></i>');
    if (bt !== last.bt) { last.bt = bt; [].forEach.call(box.children, function (d, i) { d.className = i === bt ? 'on' : i === 0 && bt >= 0 ? 'one' : ''; }); if (bt >= 0 && cur && feel((song.sections[cur.si] || {}).name)[0] > 0.9 && p.beats === 4 && bt % 2 === 1 && !window.Coach.on()) shot('clap', 0.5); }
  }
  function plunge() {   // cross the horizon where the song lifts: the loudest part that starts past the middle
    var bars = A.bars(), n = bars.length, song = A.song(), best = 0.62, top = -9; bars.forEach(function (b, i) { if (!i || bars[i - 1].si === b.si) return; var f = i / n; if (f < 0.38 || f > 0.84) return; var v = feel((song.sections[b.si] || {}).name)[0] - Math.abs(f - 0.64) * 1.2; if (v > top) { top = v; best = f; } }); return best;
  }
  var turn = 0;
  function scene() {
    var id = ++turn, sp = space(); drop(); S.el.classList.add('load'); if (opt.fly === 'hole') opt.fly = 'song';
    import(sp ? './space3d.js' : './stage3d.js').then(function (m) { if (!S.on || id !== turn) return; var o = { venue: opt.venue, pos: A.pos, level: window.Coach.level, setlist: A.songs().map(function (s) { return s.short || s.title; }), video: function () { return cam ? $('sgVid') : null; } }; three = sp ? m.mountSpace($('sgCanvas'), o) : m.mountStage($('sgCanvas'), o); if (sp) { three.plunge(plunge()); three.view(opt.fly); } else three.view(opt.view); three.energy(0.3, 0); last.b = -9; S.el.classList.remove('load'); })
      .catch(function (e) { if (id !== turn) return; if (window.console) console.warn('stage', e); S.el.classList.remove('load'); A.toast('This device could not draw the 3D scene. The prompter still works.'); });
  }
  function open() {
    if (!S) build(); var o = A.store.get('stage', {}) || {}; Object.keys(opt).forEach(function (k) { if (typeof o[k] === typeof opt[k] && (k !== 'venue' || o.fly)) opt[k] = o[k]; }); if (opt.fly === 'hole') opt.fly = 'song';   // a venue saved before the space flight existed does not hide it
    A.setView('play'); S.title(A.song().short || A.song().title); S.show(); $('sgEnd').hidden = true; last = { b: -9, si: -1, on: null }; A.wakeOn(); paint(); S.el.classList.add('load');
    scene();
    if (!svg) { svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); window.Inst.mount($('sgGtr'), svg, { listen: false, skin: 'neon', fit: 9, height: function (w) { return Math.max(110, Math.min(innerHeight * 0.27, w * 0.36)); } }).then(function (m) { g3d = m; last.b = -9; paint(); }).catch(function () { $('sgGtr').hidden = true; }); } else if (g3d) { g3d.pause(false); g3d.resize(); }
    crowdInit().then(function () { if (S.on) { bed(true); shot('cheer', 0.7); } }).catch(function () {}); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
  }
  function drop() { if (three) { three.dispose(); three = null; var c = $('sgCanvas'), n = c.cloneNode(false); c.replaceWith(n); } }
  function close() { cancelAnimationFrame(raf); raf = 0; drop(); if (g3d) g3d.pause(true); bed(false); if (cam) screen(); A.stop(); A.wakeOff(); }
  document.addEventListener('osb:ended', function () {
    if (!S || !S.on) return; shot('cheer', 1.1); setTimeout(function () { shot('cheer', 0.8); }, 1400); if (three) { three.confetti(); three.hit(1); three.energy(0.95, 4); }
    setTimeout(function () { if (!S.on || A.pos().on) return; var r = window.Coach.on() ? window.Coach.stop(true) : null; $('sgEnd').innerHTML = '<div><h3>' + (space() ? 'You made it to the other side.' : 'Thank you, goodnight!') + '</h3><p>' + (r && r.score != null ? 'The coach gives that ' + r.score + ' out of 100. ' + A.esc(r.tips[0] ? r.tips[0].title + '.' : '') : (space() ? 'There is always another way round.' : 'They want one more.')) + '</p>' + (r && r.score != null ? '<button class="btn primary" type="button" data-a="report">See the feedback</button>' : '') + '<button class="btn' + (r && r.score != null ? '' : ' primary') + '" type="button" data-a="again">' + (space() ? 'Fly again' : 'Encore') + '</button><button class="btn" type="button" data-a="x">Leave the stage</button></div>'; $('sgEnd').hidden = false; paint(); }, 2600);
  });
  document.addEventListener('osb:ready', function () { A = window.OSBApp; });
  window.Stage = { open: open, _three: function () { return three; } };
})();
