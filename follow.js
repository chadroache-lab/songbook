/* Follow Along: a full-screen play-along view. A fretboard shows each note at its fret, with a ring that
   closes in as the note gets close; a tab line scrolls past a playhead underneath. Speed, loop, sound and click.
   Sources: Riff Lab riffs, CAGED melodies, and tabs the user pastes for a song (kept on this device only).
   Public API: window.FollowAlong = { open(piece), close(), parseTab(text, perBeat), songChanged(song) }
   piece = { title, sub, bpm, notes:[{b: beat, s: 0-5 low E to high e, f: fret, d: beats}], beats, loop } */
(function () {
  'use strict';
  var OPEN = [40, 45, 50, 55, 59, 64], STRN = ['E', 'A', 'D', 'G', 'B', 'e'];
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(sec) { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + ('0' + (sec % 60)).slice(-2); }

  /* ---------- tab text to notes ---------- */
  var LINE = /^\s*([eEbBgGdDaA])\s*([|:\-])(.*)$/;
  function parseTab(text, perBeat) {
    perBeat = perBeat || 4;
    var lines = String(text || '').replace(/\r\n?/g, '\n').split('\n'), notes = [], col0 = 0, blocks = 0;
    for (var i = 0; i + 5 < lines.length; i++) {
      var group = [];
      for (var k = 0; k < 6; k++) { var m = LINE.exec(lines[i + k]); if (!m) break; group.push(m[2] === '|' ? m[3] : m[2] + m[3]); }
      if (group.length < 6) continue;
      blocks++;
      var width = Math.max.apply(null, group.map(function (g) { return g.length; }));
      var cols = [];
      for (var c = 0; c < width; c++) {
        var allBar = true;
        for (k = 0; k < 6; k++) { var ch = group[k][c] || ' '; if (!(ch === '|' || ch === ' ')) allBar = false; }
        if (!allBar) cols.push(c);
      }
      var colIndex = {};
      cols.forEach(function (c, n) { colIndex[c] = n; });
      for (k = 0; k < 6; k++) {
        var g = group[k], s = 5 - k;
        for (c = 0; c < g.length; c++) {
          if (!/\d/.test(g[c]) || (c > 0 && /\d/.test(g[c - 1]))) continue;
          var num = g[c];
          if (/\d/.test(g[c + 1] || '') && +(g[c] + g[c + 1]) <= 24) num = g[c] + g[c + 1];
          if (colIndex[c] === undefined) continue;
          notes.push({ b: (col0 + colIndex[c]) / perBeat, s: s, f: +num });
        }
      }
      col0 += cols.length + 1;
      i += 5;
    }
    notes.sort(function (a, b) { return a.b - b.b || a.s - b.s; });
    var times = []; notes.forEach(function (n) { if (!times.length || times[times.length - 1] !== n.b) times.push(n.b); });
    notes.forEach(function (n) {
      var nxt = times[times.indexOf(n.b) + 1];
      n.d = Math.max(0.25, Math.min(2, (nxt === undefined ? n.b + 1 : nxt) - n.b));
    });
    return { notes: notes, blocks: blocks, beats: notes.length ? Math.ceil((notes[notes.length - 1].b + 1) / 4) * 4 : 0 };
  }

  /* ---------- sound: a plucked-string model (Karplus-Strong) through a small guitar body and room ---------- */
  var AC = null, bus = null, body = null, voices = {}, cache = {}, room = null;
  function ctx() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { AC = null; } return AC; }
  function newBus() {
    if (bus) { try { bus.disconnect(); } catch (e) {} }
    voices = {};
    bus = AC.createGain(); bus.gain.value = 0.9; bus.connect(AC.destination);
    /* body: a woody low resonance, a little upper-mid presence, softened top end */
    var lo = AC.createBiquadFilter(); lo.type = 'peaking'; lo.frequency.value = 105; lo.Q.value = 1.1; lo.gain.value = 4;
    var mid = AC.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 2400; mid.Q.value = 1.2; mid.gain.value = 2.5;
    var top = AC.createBiquadFilter(); top.type = 'highshelf'; top.frequency.value = 5500; top.gain.value = -6;
    lo.connect(mid); mid.connect(top); top.connect(bus);
    if (!room) room = makeRoom();
    var conv = AC.createConvolver(), wet = AC.createGain(); conv.buffer = room; wet.gain.value = 0.16;
    top.connect(conv); conv.connect(wet); wet.connect(bus);
    body = lo;
  }
  function makeRoom() {
    var sr = AC.sampleRate, n = Math.floor(sr * 1.1), b = AC.createBuffer(2, n, sr);
    for (var c = 0; c < 2; c++) { var d = b.getChannelData(c); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2) * (i < sr * 0.012 ? i / (sr * 0.012) : 1); }
    return b;
  }
  /* one rendered note per pitch, made once and reused */
  function stringNote(midi) {
    if (cache[midi]) return cache[midi];
    var sr = AC.sampleRate, f = 440 * Math.pow(2, (midi - 69) / 12);
    var T60 = Math.max(1.6, 5.2 - (midi - 40) * 0.085), N = Math.floor(sr * Math.min(4.2, T60 * 0.85 + 0.3));
    var buf = AC.createBuffer(1, N, sr), out = buf.getChannelData(0);
    var P = sr / f - 0.5, L = Math.floor(P), fr = P - L;
    if (fr < 0.15) { L -= 1; fr += 1; }
    var C = (1 - fr) / (1 + fr), line = new Float32Array(L), i, prev = 0;
    for (i = 0; i < L; i++) { prev += 0.55 * ((Math.random() * 2 - 1) - prev); line[i] = prev; }     /* soft pick */
    var pp = Math.max(1, Math.round(L * 0.13)), cp = line.slice();
    for (i = 0; i < L; i++) line[i] = cp[i] - 0.8 * cp[(i - pp + L) % L];                           /* where along the string it was picked */
    var m = 0; for (i = 0; i < L; i++) m += line[i]; m /= L; for (i = 0; i < L; i++) line[i] -= m;
    var rho = Math.pow(0.001, 1 / (f * T60)), S = midi > 64 ? 0.38 : 0.45, idx = 0, ax = 0, ay = 0, peak = 0;
    for (var n = 0; n < N; n++) {
      var x = line[idx], nx = line[idx + 1 < L ? idx + 1 : 0];
      var lp = rho * ((1 - S) * x + S * nx), ap = C * lp + ax - C * ay;
      ax = lp; ay = ap; line[idx] = ap; out[n] = x;
      idx = idx + 1 < L ? idx + 1 : 0;
      if (n < 4000 && Math.abs(x) > peak) peak = Math.abs(x);
    }
    var g = 0.8 / (peak || 1), fade = Math.floor(sr * 0.08);
    for (n = 0; n < N; n++) out[n] *= g * (n > N - fade ? (N - n) / fade : 1);
    cache[midi] = buf;
    return buf;
  }
  function warm(notes) {
    if (!ctx()) return;
    var todo = {}; notes.forEach(function (n) { todo[OPEN[n.s] + n.f] = 1; });
    var list = Object.keys(todo).map(Number).filter(function (m) { return !cache[m]; });
    (function next() { if (!list.length) return; stringNote(list.shift()); setTimeout(next, 0); })();
  }
  function pluck(s, midi, t, vol) {
    var v = voices[s];
    if (v && v.end > t) { try { v.g.gain.setTargetAtTime(0.0001, t, 0.025); } catch (e) {} }   /* a new note on a string stops the last one */
    var src = AC.createBufferSource(), g = AC.createGain();
    src.buffer = stringNote(midi); g.gain.value = vol;
    src.connect(g); g.connect(body);
    src.start(t);
    voices[s] = { g: g, end: t + src.buffer.duration };
  }
  function click(t, strong) {
    var o = AC.createOscillator(), g = AC.createGain();
    o.frequency.value = strong ? 1250 : 880;
    g.gain.setValueAtTime(strong ? 0.22 : 0.13, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.06);
  }

  /* ---------- state ---------- */
  var P = null; /* the piece */
  var opt = { speed: 1, sound: true, click: true, countIn: true, label: 'both' };
  try { var saved = JSON.parse(localStorage.getItem('osb:follow') || '{}'); Object.keys(opt).forEach(function (k) { if (typeof saved[k] === typeof opt[k]) opt[k] = saved[k]; }); } catch (e) {}
  function saveOpt() { try { localStorage.setItem('osb:follow', JSON.stringify(opt)); } catch (e) {} }
  var play = { on: false, anchors: [], sched: 0, timer: 0, raf: 0, pos: 0, loopOn: false, A: null, B: null, win: null, wake: null };
  function spb() { return 60 / (P.bpm * opt.speed); }
  function beatNow() {
    if (!play.on) return play.pos;
    var t = AC.currentTime, a = play.anchors[0];
    for (var i = 0; i < play.anchors.length; i++) if (play.anchors[i].t <= t) a = play.anchors[i];
    return a.b + (t - a.t) / a.spb;
  }
  function loopRange() {
    if (play.A !== null && play.B !== null && play.B > play.A) return [play.A, play.B];
    return [0, P.beats];
  }
  function start() {
    if (!P || !ctx()) return;
    newBus();
    var r = loopRange(), from = play.pos;
    if (from >= P.beats - 0.01 || (play.A !== null && play.B !== null && (from < r[0] || from >= r[1]))) from = play.A !== null && play.B !== null ? r[0] : 0;
    var lead = opt.countIn ? 4 : 0, t0 = AC.currentTime + 0.1, s = spb();
    play.anchors = [{ t: t0, b: from - lead, spb: s }];
    for (var c = 0; c < lead; c++) click(t0 + c * s, c === 0);
    play.sched = from - lead; play.on = true;
    play.timer = setInterval(schedule, 40); schedule();
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (w) { play.wake = w; }).catch(function () {}); } catch (e) {}
    paint(); loop();
  }
  function schedule() {
    if (!play.on) return;
    var horizon = AC.currentTime + 0.3, guard = 0;
    while (guard++ < 8) {
      var a = play.anchors[play.anchors.length - 1], hb = a.b + (horizon - a.t) / a.spb;
      var r = loopRange(), endB = play.loopOn ? r[1] : P.beats;
      var upto = Math.min(hb, endB);
      scheduleRange(Math.max(play.sched, a.b), upto, a);
      play.sched = upto;
      if (hb < endB) break;
      if (!play.loopOn) { if (AC.currentTime >= a.t + (endB - a.b) * a.spb) stop(true); break; }
      var tEnd = a.t + (endB - a.b) * a.spb;
      play.anchors.push({ t: tEnd, b: r[0], spb: a.spb });
      play.sched = r[0];
      if (play.anchors.length > 4) play.anchors.shift();
    }
  }
  function scheduleRange(b0, b1, a) {
    if (b1 <= b0) return;
    if (opt.click) for (var k = Math.ceil(b0 - 1e-9); k < b1; k++) if (k >= 0) click(a.t + (k - a.b) * a.spb, k % 4 === 0);
    if (!opt.sound) return;
    var lastB = null, k = 0;
    P.notes.forEach(function (n) {
      if (n.b >= b0 - 1e-9 && n.b < b1 - 1e-9) {
        k = n.b === lastB ? k + 1 : 0; lastB = n.b;                     /* notes struck together are strummed a hair apart */
        pluck(n.s, OPEN[n.s] + n.f, a.t + (n.b - a.b) * a.spb + k * 0.012, 0.55);
      }
    });
  }
  function stop(atEnd) {
    if (play.on) play.pos = atEnd ? 0 : Math.max(0, beatNow());
    play.on = false; clearInterval(play.timer); cancelAnimationFrame(play.raf);
    if (bus) { try { bus.disconnect(); } catch (e) {} bus = null; }
    try { if (play.wake) { play.wake.release(); play.wake = null; } } catch (e) {}
    paint(); draw();
  }
  function seek(b) {
    var was = play.on; if (was) stop();
    play.pos = Math.max(0, Math.min(P.beats, b));
    if (was) start(); else draw();
  }
  function setSpeed(x) {
    opt.speed = x; saveOpt();
    if (play.on) { var b = beatNow(); stop(); play.pos = Math.max(0, b); var ci = opt.countIn; opt.countIn = false; start(); opt.countIn = ci; }
    paint();
  }

  /* ---------- drawing ----------
     Strings come in two colour groups so they are easy to tell apart:
     A, G and high e are sky blue; low E, D and B are orange. A note takes its string's colour,
     shows its fret number, and carries a small tag with its note name. */
  var col = {};
  var GRP = ['#ff9a3c', '#3cc4f5', '#ff9a3c', '#3cc4f5', '#ff9a3c', '#3cc4f5'];      /* low E .. high e */
  var GRPDK = ['#3a1a00', '#03263a', '#3a1a00', '#03263a', '#3a1a00', '#03263a'];
  var GAUGE = [3.4, 2.9, 2.4, 1.9, 1.5, 1.2];
  var NOTE = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  function noteOf(n) { return NOTE[(OPEN[n.s] + n.f) % 12]; }
  function readColors() {
    var cs = getComputedStyle(document.documentElement);
    ['--bg', '--card', '--ink', '--muted', '--line', '--amber', '--on-amber', '--rain', '--rain-soft', '--rec'].forEach(function (k) { col[k] = cs.getPropertyValue(k).trim() || '#888'; });
  }
  function fit(cv) {
    var r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(r.width * d) || cv.height !== Math.round(r.height * d)) { cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); }
    var g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return { g: g, w: r.width, h: r.height };
  }
  function loop() { draw(); if (play.on) play.raf = requestAnimationFrame(loop); }
  var LEAD = 2; /* beats of warning before a note */
  function windowFor(cur) {
    var near = P.notes.filter(function (n) { return n.b >= cur - 0.5 && n.b <= cur + 6; });
    if (!near.length) near = P.notes;
    var lo = Math.min.apply(null, near.map(function (n) { return n.f; })), hi = Math.max.apply(null, near.map(function (n) { return n.f; }));
    var w = Math.max(6, hi - lo + 2), a = Math.max(0, Math.min(lo - 1, hi + 1 - w));
    if (lo === 0) a = 0;
    if (!play.win) play.win = { a: a, w: w };
    else { play.win.a += (a - play.win.a) * 0.08; play.win.w += (w - play.win.w) * 0.08; }
    return play.win;
  }
  function draw() {
    if (!P || !$('fa-board')) return;
    var cur = beatNow();
    drawBoard(cur); drawTab(cur);
    var s = spb(), tot = P.beats * s;
    $('fa-time').textContent = fmt(Math.max(0, cur) * s);
    $('fa-total').textContent = fmt(tot);
    if (!seeking) $('fa-seek').value = P.beats ? Math.round(Math.max(0, cur) / P.beats * 1000) : 0;
    var c = $('fa-count'); c.textContent = cur < 0 ? String(Math.floor(cur + 5)) : ''; c.hidden = !(play.on && cur < 0);
  }
  function isOn(n, cur) { return cur >= n.b - 0.04 && cur < n.b + Math.max(0.2, n.d); }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  /* the note: string-coloured disc, fret number inside, note-name tag above right */
  function noteDot(g, n, x, y, R, state) {
    var c = GRP[n.s], dk = GRPDK[n.s], show = opt.label;
    if (state === 'on') { g.shadowColor = c; g.shadowBlur = 22; }
    g.fillStyle = c; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.shadowBlur = 0;
    g.lineWidth = state === 'on' ? 3 : 1.5; g.strokeStyle = state === 'on' ? '#ffffff' : 'rgba(0,0,0,.35)'; g.stroke();
    var mid = show === 'note' ? noteOf(n) : String(n.f);
    g.fillStyle = dk; g.font = '800 ' + Math.round(R * (mid.length > 1 ? 0.82 : 1.0)) + 'px ui-monospace,Menlo,monospace';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(mid, x, y + 0.5);
    if (show === 'both') {
      var t = noteOf(n), fs = Math.max(10, Math.round(R * 0.62)); g.font = '700 ' + fs + 'px ui-monospace,Menlo,monospace';
      var tw = g.measureText(t).width + 8, tx = x + R * 0.55, ty = y - R * 1.45;
      rr(g, tx, ty, tw, fs + 6, 5); g.fillStyle = '#ffffff'; g.fill(); g.strokeStyle = c; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = '#14202b'; g.textAlign = 'left'; g.fillText(t, tx + 4, ty + (fs + 6) / 2 + 0.5);
    }
  }
  function drawBoard(cur) {
    var F = fit($('fa-board')), g = F.g, w = F.w, h = F.h, win = windowFor(Math.max(0, cur));
    var padL = 66, padR = 0, top = 34, bot = 30, cw = (w - padL - padR) / win.w, sh = (h - top - bot) / 5;
    var nutX = padL + (0 - win.a) * cw;
    function fx(f) { return f === 0 ? Math.max(padL - 18, nutX - 18) : padL + (f - win.a - 0.5) * cw; }
    function sy(s) { return top + (5 - s) * sh; }
    g.clearRect(0, 0, w, h);
    /* stage behind the neck */
    var bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#1b1424'); bg.addColorStop(1, '#0d1118'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    /* rosewood fretboard with grain and binding */
    var y0 = top - sh * 0.55, y1 = sy(0) + sh * 0.55, x0 = Math.max(padL, nutX);
    var wood = g.createLinearGradient(0, y0, 0, y1);
    wood.addColorStop(0, '#2c1a10'); wood.addColorStop(0.18, '#4b2e1b'); wood.addColorStop(0.5, '#5c3a22'); wood.addColorStop(0.82, '#4b2e1b'); wood.addColorStop(1, '#2c1a10');
    g.fillStyle = wood; g.fillRect(x0, y0, w - x0, y1 - y0);
    g.save(); g.beginPath(); g.rect(x0, y0, w - x0, y1 - y0); g.clip();
    for (var k = 0; k < 26; k++) {
      var gy = y0 + (k + 0.5) * (y1 - y0) / 26, ph = k * 1.7, off = -win.a * cw * 0.0;
      g.strokeStyle = k % 3 ? 'rgba(20,10,4,.28)' : 'rgba(120,80,50,.22)'; g.lineWidth = k % 4 ? 0.7 : 1.4;
      g.beginPath(); for (var xx = x0; xx <= w; xx += 14) { var yy = gy + Math.sin((xx + off) / 55 + ph) * 1.6 + Math.sin((xx + off) / 17 + ph * 2) * 0.5; xx === x0 ? g.moveTo(xx, yy) : g.lineTo(xx, yy); } g.stroke();
    }
    g.restore();
    g.fillStyle = '#e9dcc0'; g.fillRect(x0, y0 - 3, w - x0, 3); g.fillRect(x0, y1, w - x0, 3);           /* binding */
    /* pearl dot inlays */
    function pearl(x, y) { var rg = g.createRadialGradient(x - 2, y - 2, 1, x, y, 7); rg.addColorStop(0, '#fffdf6'); rg.addColorStop(0.6, '#e6dfcc'); rg.addColorStop(1, '#b9b09a'); g.fillStyle = rg; g.beginPath(); g.arc(x, y, 6.5, 0, 7); g.fill(); }
    for (var f = Math.max(1, Math.floor(win.a)); f <= win.a + win.w + 1; f++) {
      var cx = padL + (f - win.a - 0.5) * cw;
      if (cx < x0) continue;
      if ([3, 5, 7, 9, 15, 17, 19, 21].indexOf(f) > -1) pearl(cx, top + 2.5 * sh);
      if (f === 12 || f === 24) { pearl(cx, top + 1.5 * sh); pearl(cx, top + 3.5 * sh); }
    }
    /* metal frets */
    for (f = Math.max(1, Math.floor(win.a)); f <= win.a + win.w + 1; f++) {
      var x = padL + (f - win.a) * cw; if (x < x0 + 2) continue;
      var mg = g.createLinearGradient(x - 2.5, 0, x + 2.5, 0); mg.addColorStop(0, '#6f767d'); mg.addColorStop(0.5, '#f3f5f7'); mg.addColorStop(1, '#7c838a');
      g.fillStyle = mg; g.fillRect(x - 2, y0, 4, y1 - y0);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 2, y0, 1.5, y1 - y0);
    }
    /* bone nut and the open-string area */
    if (nutX >= padL - 1) {
      g.fillStyle = '#121016'; g.fillRect(34, y0, nutX - 34, y1 - y0);
      var ng = g.createLinearGradient(nutX - 5, 0, nutX + 3, 0); ng.addColorStop(0, '#cfc4a8'); ng.addColorStop(0.5, '#f7f0dc'); ng.addColorStop(1, '#c9bd9f');
      g.fillStyle = ng; g.fillRect(nutX - 5, y0 - 3, 8, y1 - y0 + 6);
    }
    /* fret numbers */
    g.fillStyle = 'rgba(255,255,255,.6)'; g.font = '700 11px ui-monospace,Menlo,monospace'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    for (f = Math.max(1, Math.ceil(win.a)); f <= win.a + win.w; f++) { var fxn = padL + (f - win.a - 0.5) * cw; if (fxn > x0) g.fillText(String(f), fxn, h - 9); }
    /* strings: coloured by group, thicker for the low strings, wound ones textured */
    var active = {};
    P.notes.forEach(function (n) { if (isOn(n, cur)) active[n.s] = n; });
    for (var s = 0; s < 6; s++) {
      var y = sy(s), c = GRP[s], gw = GAUGE[s] * (active[s] ? 1.25 : 1);
      g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = gw + 1; g.beginPath(); g.moveTo(34, y + 2); g.lineTo(w, y + 2); g.stroke();
      if (active[s]) { g.shadowColor = c; g.shadowBlur = 14; }
      g.strokeStyle = c; g.globalAlpha = active[s] ? 1 : 0.82; g.lineWidth = gw; g.beginPath(); g.moveTo(34, y); g.lineTo(w, y); g.stroke();
      g.shadowBlur = 0; g.globalAlpha = 1;
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = Math.max(0.6, gw * 0.3); g.beginPath(); g.moveTo(34, y - gw * 0.25); g.lineTo(w, y - gw * 0.25); g.stroke();
      if (s <= 2) { g.setLineDash([1.2, 2.2]); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = gw; g.beginPath(); g.moveTo(34, y); g.lineTo(w, y); g.stroke(); g.setLineDash([]); }
      /* string name pill */
      rr(g, 3, y - 11, 26, 22, 7); g.fillStyle = c; g.fill();
      g.fillStyle = GRPDK[s]; g.font = '800 13px ui-monospace,Menlo,monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(STRN[s], 16, y + 0.5);
    }
    /* notes: approaching ones show a closing ring in their string colour */
    var R = Math.max(11, Math.min(17, sh * 0.44));
    var order = [], ons = [];
    P.notes.forEach(function (n) {
      var dt = n.b - cur;
      if (n.f > 0 && (n.f < win.a - 0.5 || n.f > win.a + win.w + 0.5)) return;
      if (isOn(n, cur)) ons.push(n); else if (dt > 0 && dt <= LEAD) order.push(n);
    });
    order.sort(function (a, b) { return b.b - a.b; }).forEach(function (n) {
      var x = fx(n.f), y = sy(n.s), p = (n.b - cur) / LEAD;
      g.globalAlpha = 0.25 + 0.75 * (1 - p);
      g.strokeStyle = GRP[n.s]; g.lineWidth = 3; g.beginPath(); g.arc(x, y, R + p * R * 2.4, 0, 7); g.stroke();
      noteDot(g, n, x, y, R * 0.92, 'next');
      g.globalAlpha = 1;
    });
    ons.forEach(function (n) {
      var x = fx(n.f), y = sy(n.s), age = Math.max(0, cur - n.b);
      if (age < 0.5) { g.strokeStyle = GRP[n.s]; g.globalAlpha = 1 - age * 2; g.lineWidth = 3; g.beginPath(); g.arc(x, y, R * (1.1 + age * 2.4), 0, 7); g.stroke(); g.globalAlpha = 1; }
      noteDot(g, n, x, y, R * 1.15, 'on');
    });
  }
  function drawTab(cur) {
    var F = fit($('fa-tab')), g = F.g, w = F.w, h = F.h;
    var top = 16, sh = (h - top - 16) / 5, px = 34 + w * 0.2, ppb = Math.max(46, Math.min(90, w / 7));
    function sy(s) { return top + (5 - s) * sh; }
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#121822'; g.fillRect(0, 0, w, h);
    var r = loopRange();
    if (play.A !== null && play.B !== null) { g.fillStyle = 'rgba(60,196,245,.12)'; g.fillRect(px + (r[0] - cur) * ppb, 4, (r[1] - r[0]) * ppb, h - 8); }
    var b0 = Math.floor(cur - px / ppb) - 1, b1 = Math.ceil(cur + (w - px) / ppb) + 1;
    for (var b = Math.max(0, b0); b <= Math.min(P.beats, b1); b++) {
      var x = px + (b - cur) * ppb;
      g.strokeStyle = b % 4 === 0 ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.08)'; g.lineWidth = b % 4 === 0 ? 2 : 1;
      g.beginPath(); g.moveTo(x, sy(5) - 8); g.lineTo(x, sy(0) + 8); g.stroke();
    }
    for (var s = 0; s < 6; s++) {
      g.strokeStyle = GRP[s]; g.globalAlpha = 0.55; g.lineWidth = 1 + GAUGE[s] * 0.4; g.beginPath(); g.moveTo(32, sy(s)); g.lineTo(w, sy(s)); g.stroke(); g.globalAlpha = 1;
      rr(g, 4, sy(s) - 9, 22, 18, 6); g.fillStyle = GRP[s]; g.fill();
      g.fillStyle = GRPDK[s]; g.font = '800 11px ui-monospace,Menlo,monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(STRN[s], 15, sy(s) + 0.5);
    }
    var R = Math.max(9, Math.min(12, sh * 0.5));
    P.notes.forEach(function (n) {
      if (n.b < b0 || n.b > b1) return;
      var x = px + (n.b - cur) * ppb, y = sy(n.s), on = isOn(n, cur), past = n.b + n.d < cur;
      g.globalAlpha = past ? 0.3 : 1;
      g.fillStyle = GRP[n.s]; g.fillRect(x, y - 2.5, Math.max(0, n.d * ppb - R), 5);
      if (on) { g.shadowColor = GRP[n.s]; g.shadowBlur = 14; }
      g.beginPath(); g.arc(x, y, on ? R * 1.2 : R, 0, 7); g.fill(); g.shadowBlur = 0;
      if (on) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }
      g.fillStyle = GRPDK[n.s]; g.font = '800 ' + Math.round(R * 1.05) + 'px ui-monospace,Menlo,monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(opt.label === 'note' ? noteOf(n) : String(n.f), x, y + 0.5);
      g.globalAlpha = 1;
    });
    g.strokeStyle = '#ffffff'; g.lineWidth = 2.5; g.shadowColor = '#ffffff'; g.shadowBlur = 8;
    g.beginPath(); g.moveTo(px, 3); g.lineTo(px, h - 3); g.stroke(); g.shadowBlur = 0;
  }

  /* ---------- the overlay ---------- */
  var seeking = false;
  function ensure() {
    if ($('fa-ov')) return;
    var d = document.createElement('div');
    d.id = 'fa-ov'; d.hidden = true; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'fa-title');
    d.innerHTML =
      '<div class="fa-head"><div class="fa-tt"><div id="fa-title" class="fa-title"></div><div id="fa-sub" class="fa-sub"></div></div><button type="button" class="btn sm" id="fa-close" aria-label="Close Follow Along">Close</button></div>' +
      '<div class="fa-board-wrap"><canvas id="fa-board" aria-label="Fretboard: each note lights up at its fret"></canvas><div class="fa-count" id="fa-count" hidden></div></div>' +
      '<div class="fa-tab-wrap"><canvas id="fa-tab" aria-label="Tab line scrolling past the playhead"></canvas></div>' +
      '<div class="fa-prog"><span id="fa-time">0:00</span><input type="range" id="fa-seek" min="0" max="1000" value="0" aria-label="Position"><span id="fa-total">0:00</span></div>' +
      '<div class="fa-ctl">' +
        '<div class="fa-seg" id="fa-speed" role="group" aria-label="Speed"><button type="button" data-x="0.5">50%</button><button type="button" data-x="0.75">75%</button><button type="button" data-x="1">100%</button></div>' +
        '<button type="button" class="fa-play" id="fa-play" aria-label="Play">▶</button>' +
        '<div class="fa-seg" role="group" aria-label="Loop"><button type="button" id="fa-loop" aria-pressed="false">Loop</button><button type="button" id="fa-a">A</button><button type="button" id="fa-b">B</button></div>' +
      '</div>' +
      '<div class="fa-legend"><span><i style="background:#3cc4f5"></i>A · G · high e</span><span><i style="background:#ff9a3c"></i>low E · D · B</span><span class="fa-seg fa-lbl" id="fa-label" role="group" aria-label="Note labels"><button type="button" data-l="fret">Fret</button><button type="button" data-l="note">Note</button><button type="button" data-l="both">Both</button></span></div>' +
      '<div class="fa-opts"><label><input type="checkbox" id="fa-sound"> Guide notes</label><label><input type="checkbox" id="fa-click"> Click</label><label><input type="checkbox" id="fa-ci"> Count-in</label><span id="fa-ab" class="fa-sub"></span></div>';
    document.body.appendChild(d);
    $('fa-close').onclick = close;
    $('fa-play').onclick = function () { play.on ? stop() : start(); };
    $('fa-speed').onclick = function (e) { var b = e.target.closest('[data-x]'); if (b) setSpeed(+b.dataset.x); };
    $('fa-loop').onclick = function () { play.loopOn = !play.loopOn; paint(); };
    $('fa-label').onclick = function (e) { var b = e.target.closest('[data-l]'); if (!b) return; opt.label = b.dataset.l; saveOpt(); paint(); draw(); };
    $('fa-a').onclick = function () { play.A = Math.max(0, Math.round(beatNow() * 2) / 2); if (play.B !== null && play.B <= play.A) play.B = null; paint(); draw(); };
    $('fa-b').onclick = function () {
      var b = Math.round(beatNow() * 2) / 2;
      if (play.A === null) play.A = 0;
      if (b <= play.A) { play.A = null; play.B = null; } else { play.B = b; play.loopOn = true; }
      paint(); draw();
    };
    $('fa-seek').addEventListener('input', function () { seeking = true; if (!play.on) { play.pos = this.value / 1000 * P.beats; draw(); } });
    $('fa-seek').addEventListener('change', function () { seeking = false; seek(this.value / 1000 * P.beats); });
    [['fa-sound', 'sound'], ['fa-click', 'click'], ['fa-ci', 'countIn']].forEach(function (x) {
      $(x[0]).addEventListener('change', function () { opt[x[1]] = this.checked; saveOpt(); if (play.on && x[1] !== 'countIn') { var b = beatNow(); stop(); play.pos = Math.max(0, b); var ci = opt.countIn; opt.countIn = false; start(); opt.countIn = ci; } });
    });
    document.addEventListener('keydown', function (e) { if (!$('fa-ov').hidden && e.key === 'Escape') close(); if (!$('fa-ov').hidden && e.key === ' ' && e.target.tagName !== 'INPUT') { e.preventDefault(); play.on ? stop() : start(); } });
    window.addEventListener('resize', function () { if (!$('fa-ov').hidden) draw(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden && play.on) stop(); });
  }
  function paint() {
    if (!$('fa-ov')) return;
    $('fa-play').textContent = play.on ? '❚❚' : '▶';
    $('fa-play').setAttribute('aria-label', play.on ? 'Pause' : 'Play');
    $('fa-speed').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.x === opt.speed ? 'true' : 'false'); });
    $('fa-loop').setAttribute('aria-pressed', play.loopOn ? 'true' : 'false');
    $('fa-label').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.l === opt.label ? 'true' : 'false'); });
    $('fa-sound').checked = opt.sound; $('fa-click').checked = opt.click; $('fa-ci').checked = opt.countIn;
    var s = P ? spb() : 1;
    $('fa-ab').textContent = play.A !== null && play.B !== null ? 'Looping ' + fmt(play.A * s) + ' to ' + fmt(play.B * s) + '. Tap B before A to clear.' : play.A !== null ? 'Loop start set at ' + fmt(play.A * s) + '. Now tap B at the end.' : '';
  }
  function open(piece) {
    if (!piece || !piece.notes || !piece.notes.length) return;
    ensure(); readColors();
    if (play.on) stop();
    P = { title: piece.title || 'Follow along', sub: piece.sub || '', bpm: piece.bpm || 80, notes: piece.notes.slice().sort(function (a, b) { return a.b - b.b; }), beats: piece.beats };
    if (!P.beats) { var last = P.notes[P.notes.length - 1]; P.beats = Math.ceil((last.b + (last.d || 1)) / 4) * 4; }
    P.notes.forEach(function (n) { if (!n.d) n.d = 0.5; });
    play.pos = 0; play.A = null; play.B = null; play.loopOn = !!piece.loop; play.win = null;
    $('fa-title').textContent = P.title; $('fa-sub').textContent = P.sub + (P.sub ? ' · ' : '') + P.bpm + ' BPM';
    $('fa-ov').hidden = false; document.body.classList.add('fa-open');
    warm(P.notes);
    paint(); requestAnimationFrame(draw);
    $('fa-play').focus();
  }
  function close() { if (play.on) stop(); if ($('fa-ov')) $('fa-ov').hidden = true; document.body.classList.remove('fa-open'); }
  if (window.matchMedia) { try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { readColors(); draw(); }); } catch (e) {} }

  /* ---------- "My tab" card on the Play tab: the user's own pasted tab, per song, on this device only ---------- */
  var song = null;
  function tabKey() { return song ? 'osb:' + song.id + ':tab' : null; }
  function readTab() { try { return JSON.parse(localStorage.getItem(tabKey()) || 'null') || { text: '', per: 4, bpm: 0 }; } catch (e) { return { text: '', per: 4, bpm: 0 }; } }
  function writeTab(o) { try { localStorage.setItem(tabKey(), JSON.stringify(o)); } catch (e) {} }
  function songChanged(s) {
    song = s || null;
    var box = $('fa-tabtext'); if (!box || !song) return;
    var t = readTab();
    box.value = t.text || '';
    $('fa-per').value = String(t.per || 4);
    $('fa-bpm').value = t.bpm || song.bpm || 80;
    report();
  }
  function report() {
    var t = readTab(), r = parseTab(t.text, t.per);
    $('fa-tabinfo').textContent = !t.text.trim() ? 'No tab yet. Paste one above.' : r.notes.length ? 'Found ' + r.notes.length + ' notes in ' + r.blocks + ' line' + (r.blocks === 1 ? '' : 's') + ' of tab.' : 'No tab lines found. Each line should start with its string name, like e|--3--.';
    $('fa-tabgo').disabled = !r.notes.length;
  }
  function wireCard() {
    var box = $('fa-tabtext'); if (!box) return;
    var t = 0;
    box.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { var o = readTab(); o.text = box.value; writeTab(o); report(); }, 300); });
    $('fa-per').addEventListener('change', function () { var o = readTab(); o.text = box.value; o.per = +this.value; writeTab(o); report(); });
    $('fa-bpm').addEventListener('change', function () { var o = readTab(); o.text = box.value; o.bpm = Math.max(30, Math.min(240, +this.value || 80)); this.value = o.bpm; writeTab(o); });
    $('fa-tabgo').addEventListener('click', function () {
      var o = readTab(); o.text = box.value; writeTab(o);
      var r = parseTab(o.text, o.per);
      open({ title: (song && (song.short || song.title)) || 'My tab', sub: 'My tab', bpm: o.bpm || (song && song.bpm) || 80, notes: r.notes, beats: r.beats });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wireCard); else wireCard();

  window.FollowAlong = { open: open, close: close, parseTab: parseTab, songChanged: songChanged };
})();
