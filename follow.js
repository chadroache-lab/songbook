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

  /* ---------- sound ---------- */
  var AC = null, bus = null;
  function ctx() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { AC = null; } return AC; }
  function newBus() { if (bus) { try { bus.disconnect(); } catch (e) {} } bus = AC.createGain(); bus.connect(AC.destination); }
  function pluck(midi, t, len, vol) {
    var o = AC.createOscillator(), o2 = AC.createOscillator(), g = AC.createGain(), lp = AC.createBiquadFilter(), f = 440 * Math.pow(2, (midi - 69) / 12);
    o.type = 'triangle'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2; lp.type = 'lowpass'; lp.frequency.value = 2800;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(bus);
    o.start(t); o2.start(t); o.stop(t + len + 0.05); o2.stop(t + len + 0.05);
  }
  function click(t, strong) {
    var o = AC.createOscillator(), g = AC.createGain();
    o.frequency.value = strong ? 1250 : 880;
    g.gain.setValueAtTime(strong ? 0.3 : 0.18, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.06);
  }

  /* ---------- state ---------- */
  var P = null; /* the piece */
  var opt = { speed: 1, sound: true, click: true, countIn: true };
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
    P.notes.forEach(function (n) {
      if (n.b >= b0 - 1e-9 && n.b < b1 - 1e-9) pluck(OPEN[n.s] + n.f, a.t + (n.b - a.b) * a.spb, Math.max(0.35, Math.min(1.8, n.d * a.spb * 1.5)), 0.15);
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

  /* ---------- drawing ---------- */
  var col = {};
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
    var target = { a: a, w: w };
    if (!play.win) play.win = target;
    else { play.win.a += (target.a - play.win.a) * 0.08; play.win.w += (target.w - play.win.w) * 0.08; }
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
  function drawBoard(cur) {
    var F = fit($('fa-board')), g = F.g, w = F.w, h = F.h, win = windowFor(Math.max(0, cur));
    var padL = 34, padR = 10, top = 26, bot = 40, cw = (w - padL - padR) / win.w, sh = (h - top - bot) / 5;
    function fx(f) { return f === 0 ? padL - 14 : padL + (f - win.a - 0.5) * cw; }
    function sy(s) { return top + (5 - s) * sh; }
    g.clearRect(0, 0, w, h);
    g.fillStyle = col['--card']; g.fillRect(padL, top - 10, w - padL - padR, h - top - bot + 20);
    g.save(); g.beginPath(); g.rect(padL, 0, w - padL - padR, h); g.clip();
    g.strokeStyle = col['--line']; g.lineWidth = 2;
    for (var f = Math.floor(win.a); f <= win.a + win.w + 1; f++) {
      var x = padL + (f - win.a) * cw;
      g.lineWidth = f === 0 ? 6 : 2; g.strokeStyle = f === 0 ? col['--ink'] : col['--line'];
      g.beginPath(); g.moveTo(x, top - 6); g.lineTo(x, h - bot + 6); g.stroke();
      if ([3, 5, 7, 9, 15, 17, 19, 21].indexOf(f) > -1) { g.fillStyle = col['--line']; g.beginPath(); g.arc(x - cw / 2, top + 2.5 * sh, 4, 0, 7); g.fill(); }
      if (f === 12) { g.fillStyle = col['--line']; g.beginPath(); g.arc(x - cw / 2, top + 1.5 * sh, 4, 0, 7); g.arc(x - cw / 2, top + 3.5 * sh, 4, 0, 7); g.fill(); }
      if (f >= 1) { g.fillStyle = col['--muted']; g.font = '600 11px ui-monospace,Menlo,monospace'; g.textAlign = 'center'; g.fillText(String(f), x - cw / 2, h - 8); }
    }
    g.restore();
    var active = {};
    P.notes.forEach(function (n) { if (cur >= n.b - 0.04 && cur < n.b + Math.max(0.2, n.d)) active[n.s] = n; });
    for (var s = 0; s < 6; s++) {
      g.strokeStyle = active[s] ? col['--amber'] : col['--muted']; g.lineWidth = active[s] ? 3 : 1 + (5 - s) * 0.25;
      g.beginPath(); g.moveTo(padL, sy(s)); g.lineTo(w - padR, sy(s)); g.stroke();
      g.fillStyle = col['--muted']; g.font = '600 12px ui-monospace,Menlo,monospace'; g.textAlign = 'right'; g.textBaseline = 'middle';
      g.fillText(STRN[s], padL - (win.a < 0.5 ? 26 : 8), sy(s));
    }
    var R = Math.min(15, sh * 0.42);
    P.notes.forEach(function (n) {
      var dt = n.b - cur, x = fx(n.f), y = sy(n.s);
      if (n.f > 0 && (n.f < win.a - 0.5 || n.f > win.a + win.w + 0.5)) return;
      var isOn = active[n.s] === n;
      if (isOn) {
        g.fillStyle = col['--amber']; g.shadowColor = col['--amber']; g.shadowBlur = 16;
        g.beginPath(); g.arc(x, y, R * 1.12, 0, 7); g.fill(); g.shadowBlur = 0;
        label(g, n.f, x, y, col['--on-amber'], R);
      } else if (dt > 0 && dt <= LEAD) {
        var p = dt / LEAD;
        g.globalAlpha = 0.35 + 0.65 * (1 - p);
        g.strokeStyle = col['--rain']; g.lineWidth = 2.5;
        g.beginPath(); g.arc(x, y, R + p * R * 2.2, 0, 7); g.stroke();
        g.fillStyle = col['--rain-soft']; g.beginPath(); g.arc(x, y, R * 0.9, 0, 7); g.fill();
        g.strokeStyle = col['--rain']; g.lineWidth = 1.5; g.stroke();
        label(g, n.f, x, y, col['--ink'], R);
        g.globalAlpha = 1;
      }
    });
  }
  function label(g, f, x, y, c, R) { g.fillStyle = c; g.font = '700 ' + Math.round(R * 0.95) + 'px ui-monospace,Menlo,monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(f), x, y + 0.5); }
  function drawTab(cur) {
    var F = fit($('fa-tab')), g = F.g, w = F.w, h = F.h;
    var top = 14, sh = (h - top - 14) / 5, px = 22 + w * 0.2, ppb = Math.max(46, Math.min(90, w / 7));
    function sy(s) { return top + (5 - s) * sh; }
    g.clearRect(0, 0, w, h);
    var r = loopRange();
    if (play.A !== null && play.B !== null) { g.fillStyle = col['--rain-soft']; g.fillRect(px + (r[0] - cur) * ppb, 4, (r[1] - r[0]) * ppb, h - 8); }
    for (var s = 0; s < 6; s++) {
      g.strokeStyle = col['--line']; g.lineWidth = 1; g.beginPath(); g.moveTo(22, sy(s)); g.lineTo(w, sy(s)); g.stroke();
      g.fillStyle = col['--muted']; g.font = '600 11px ui-monospace,Menlo,monospace'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(STRN[s], 4, sy(s));
    }
    var b0 = Math.floor(cur - px / ppb) - 1, b1 = Math.ceil(cur + (w - px) / ppb) + 1;
    for (var b = Math.max(0, b0); b <= Math.min(P.beats, b1); b++) {
      var x = px + (b - cur) * ppb;
      g.strokeStyle = col['--line']; g.lineWidth = b % 4 === 0 ? 2 : 0.5;
      g.beginPath(); g.moveTo(x, sy(5) - 6); g.lineTo(x, sy(0) + 6); g.stroke();
    }
    var R = Math.min(11, sh * 0.48);
    P.notes.forEach(function (n) {
      if (n.b < b0 || n.b > b1) return;
      var x = px + (n.b - cur) * ppb, y = sy(n.s), on = cur >= n.b - 0.04 && cur < n.b + Math.max(0.2, n.d), past = n.b + n.d < cur;
      g.globalAlpha = past ? 0.35 : 1;
      g.fillStyle = on ? col['--amber'] : col['--rain'];
      g.fillRect(x, y - 2, Math.max(0, n.d * ppb - R), 4);
      g.beginPath(); g.arc(x, y, on ? R * 1.15 : R, 0, 7); g.fill();
      label(g, n.f, x, y, on ? col['--on-amber'] : '#fff', R);
      g.globalAlpha = 1;
    });
    g.strokeStyle = col['--amber']; g.lineWidth = 3; g.beginPath(); g.moveTo(px, 2); g.lineTo(px, h - 2); g.stroke();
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
      '<div class="fa-opts"><label><input type="checkbox" id="fa-sound"> Guide notes</label><label><input type="checkbox" id="fa-click"> Click</label><label><input type="checkbox" id="fa-ci"> Count-in</label><span id="fa-ab" class="fa-sub"></span></div>';
    document.body.appendChild(d);
    $('fa-close').onclick = close;
    $('fa-play').onclick = function () { play.on ? stop() : start(); };
    $('fa-speed').onclick = function (e) { var b = e.target.closest('[data-x]'); if (b) setSpeed(+b.dataset.x); };
    $('fa-loop').onclick = function () { play.loopOn = !play.loopOn; paint(); };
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
