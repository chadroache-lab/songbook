/* CAGED Lab: the five shapes of any major or minor chord, where they sit on the neck,
   guided drills, and original melodies and riffs that move through every shape.
   Public API: window.CagedLab = { show, hide } */
(function () {
  'use strict';

  /* ---------- note maths ---------- */
  var OPENPC = [4, 9, 2, 7, 11, 4], OPENMIDI = [40, 45, 50, 55, 59, 64];
  var STRN = ['E', 'A', 'D', 'G', 'B', 'e'];
  var SH = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  var FL = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
  var KEYMAJ = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  var KEYMIN = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'];
  var NF = 17; /* frets shown on the neck */
  function mod(n, m) { return ((n % m) + m) % m; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- the five shapes, written as their open chords ----------
     t = frets low E to high e (-1 = not played), r = root of the open chord, roots = strings that hold the root */
  var SHAPES = {
    major: [
      { L: 'C', r: 0, t: [-1, 3, 2, 0, 1, 0], tip: 'Roots on the A string (ring finger) and the B string. Moved up the neck it is a stretch, so many players use just the top four strings.' },
      { L: 'A', r: 9, t: [-1, 0, 2, 2, 2, 0], tip: 'Roots on the A string and the G string. Barre with the first finger, then the three middle strings two frets higher.' },
      { L: 'G', r: 7, t: [3, 2, 0, 0, 0, 3], tip: 'Roots on the low E, G and high e strings. The full shape is awkward moved up, so use the top three or four strings as a small triad.' },
      { L: 'E', r: 4, t: [0, 2, 2, 1, 0, 0], tip: 'Roots on the low E, D and high e strings. The classic full barre chord.' },
      { L: 'D', r: 2, t: [-1, -1, 0, 2, 3, 2], tip: 'Roots on the D string and the B string. A small, bright shape on the top four strings.' }
    ],
    minor: [
      { L: 'C', r: 0, t: [-1, 3, 1, 0, 1, -1], tip: 'Roots on the A string and the B string. Usually played on the middle four strings.' },
      { L: 'A', r: 9, t: [-1, 0, 2, 2, 1, 0], tip: 'Roots on the A string and the G string. The common minor barre chord on the A string.' },
      { L: 'G', r: 7, t: [3, 1, 0, 0, 3, 3], tip: 'Roots on the low E, G and high e strings. Rarely played as a full chord; great for finding notes and melodies.' },
      { L: 'E', r: 4, t: [0, 2, 2, 0, 0, 0], tip: 'Roots on the low E, D and high e strings. The common minor barre chord on the low E string.' },
      { L: 'D', r: 2, t: [-1, -1, 0, 2, 3, 1], tip: 'Roots on the D string and the B string. A small shape on the top four strings.' }
    ]
  };
  var COLOR = { C: 'var(--cf1)', A: 'var(--cf2)', G: 'var(--cf3)', E: 'var(--cf4)', D: 'var(--cf5)' };

  var LAYERS = {
    major: { chord: [0, 4, 7], pent: [0, 2, 4, 7, 9], scale: [0, 2, 4, 5, 7, 9, 11] },
    minor: { chord: [0, 3, 7], pent: [0, 3, 5, 7, 10], scale: [0, 2, 3, 5, 7, 8, 10] }
  };
  var IVL = {
    major: { 0: 'R', 2: '2', 4: '3', 5: '4', 7: '5', 9: '6', 11: '7' },
    minor: { 0: 'R', 2: '2', 3: '♭3', 5: '4', 7: '5', 8: '♭6', 10: '♭7' }
  };

  function keyLabel(pc, mode) { return mode === 'minor' ? KEYMIN[pc] + 'm' : KEYMAJ[pc]; }
  function useFlats(pc, mode) { return mode === 'minor' ? [0, 2, 3, 5, 7, 10].indexOf(pc) > -1 : [1, 3, 5, 6, 8, 10].indexOf(pc) > -1 && pc !== 6; }
  function noteName(pc, key, mode) { return (useFlats(key, mode) ? FL : SH)[mod(pc, 12)]; }
  function chordName(pc, mode) { return keyLabel(pc, mode); }

  /* every shape for a chord, placed on the neck, in order from the nut up */
  function shapesFor(key, mode) {
    return SHAPES[mode].map(function (s) {
      var shift = mod(key - s.r, 12), played = s.t.filter(function (x) { return x >= 0; });
      var maxT = Math.max.apply(null, played);
      return {
        L: s.L, tip: s.tip, shift: shift, t: s.t,
        frets: s.t.map(function (x) { return x < 0 ? -1 : x + shift; }),
        lo: Math.max(0, shift - 1), hi: Math.min(NF, shift + maxT + 1),
        core: [shift, shift + maxT]
      };
    }).sort(function (a, b) { return a.shift - b.shift; });
  }

  /* ---------- state ---------- */
  var S = { key: 7, mode: 'major', layer: 'chord', label: 'ivl', focus: -1, tempo: 70, lick: 0, drill: 0, lickAll: false, ivpos: -1 };
  var KEYST = 'osb:caged', built = false, host = null, override = null;
  function load() {
    try {
      var o = JSON.parse(localStorage.getItem(KEYST) || '{}');
      Object.keys(S).forEach(function (k) { if (o[k] !== undefined && typeof o[k] === typeof S[k]) S[k] = o[k]; });
    } catch (e) {}
    if (!(S.key >= 0 && S.key < 12)) S.key = 7;
    if (!SHAPES[S.mode]) S.mode = 'major';
    if (!LAYERS.major[S.layer]) S.layer = 'chord';
    S.tempo = Math.max(40, Math.min(160, S.tempo || 70));
  }
  function save() { try { localStorage.setItem(KEYST, JSON.stringify(S)); } catch (e) {} }

  /* ---------- sound ---------- */
  var AC = null, bus = null;
  function ctx() {
    try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { AC = null; }
    return AC;
  }
  function newBus() { if (bus) { try { bus.disconnect(); } catch (e) {} } bus = AC.createGain(); bus.gain.value = 1; bus.connect(AC.destination); return bus; }
  function pluck(midi, t, vol, len) {
    var o = AC.createOscillator(), o2 = AC.createOscillator(), g = AC.createGain(), lp = AC.createBiquadFilter(), f = 440 * Math.pow(2, (midi - 69) / 12);
    len = len || 1.6;
    o.type = 'triangle'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2;
    lp.type = 'lowpass'; lp.frequency.value = 2600;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(bus || AC.destination);
    o.start(t); o2.start(t); o.stop(t + len + 0.05); o2.stop(t + len + 0.05);
  }
  function click(t, strong) {
    var o = AC.createOscillator(), g = AC.createGain();
    o.frequency.value = strong ? 1250 : 880;
    g.gain.setValueAtTime(strong ? 0.35 : 0.22, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g); g.connect(bus || AC.destination); o.start(t); o.stop(t + 0.06);
  }
  function strumAt(frets, t, vol) { var k = 0; frets.forEach(function (x, i) { if (x >= 0) { pluck(OPENMIDI[i] + x, t + k * 0.035, vol || 0.12, 1.8); k++; } }); }

  /* timeline runner: audio is scheduled ahead, the screen follows the audio clock */
  var run = null;
  function startRun(build, opts) {
    if (!ctx()) { status('This browser cannot play sound.'); return; }
    stopRun(true);
    newBus();
    var t0 = AC.currentTime + 0.12, beat = 60 / S.tempo;
    var r = { ev: [], i: 0, raf: 0, opts: opts || {} };
    var end = build(t0, beat, function (t, fn) { r.ev.push({ t: t, fn: fn }); });
    r.ev.sort(function (a, b) { return a.t - b.t; });
    r.end = end;
    run = r;
    (function tick() {
      if (run !== r) return;
      var now = AC.currentTime;
      while (r.i < r.ev.length && r.ev[r.i].t <= now + 0.01) { try { r.ev[r.i].fn(); } catch (e) {} r.i++; }
      if (now >= r.end) {
        if (r.opts.loop && r.opts.again) { r.opts.again(); return; }
        stopRun(); return;
      }
      r.raf = requestAnimationFrame(tick);
    })();
    paintButtons();
  }
  function stopRun(quiet) {
    if (run) { cancelAnimationFrame(run.raf); var o = run.opts; run = null; if (o.onStop && !quiet) o.onStop(); }
    if (bus) { try { bus.disconnect(); } catch (e) {} bus = null; }
    document.querySelectorAll('#cg-root .hit').forEach(function (el) { el.classList.remove('hit'); });
    paintButtons();
  }
  function countIn(at, beat, t0) { for (var b = 0; b < 4; b++) click(t0 + b * beat, b === 0); return t0 + 4 * beat; }

  /* ---------- positions inside a shape ---------- */
  function positionsIn(sh, pcs, key) {
    var out = [];
    for (var s = 0; s < 6; s++) for (var f = sh.lo; f <= sh.hi; f++) {
      var pc = mod(OPENPC[s] + f, 12), iv = mod(pc - key, 12);
      if (pcs.indexOf(iv) > -1) out.push({ s: s, f: f, m: OPENMIDI[s] + f, iv: iv });
    }
    return out;
  }
  /* one place to play each pitch, preferring the frets of the chord shape itself */
  function uniquePitches(list, sh) {
    var by = {};
    list.forEach(function (p) {
      var inCore = p.f >= sh.core[0] && p.f <= sh.core[1], cur = by[p.m];
      if (!cur || (inCore && !(cur.f >= sh.core[0] && cur.f <= sh.core[1])) || (inCore === (cur.f >= sh.core[0] && cur.f <= sh.core[1]) && p.s > cur.s)) by[p.m] = p;
    });
    return Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return a.m - b.m; });
  }

  /* ---------- the neck ---------- */
  var NW = 34, NH = 24, NL = 28, NT = 34;
  function nx(f) { return NL + f * NW + NW / 2; }
  function ny(s) { return NT + (5 - s) * NH + NH / 2; }
  function neck(o) {
    var from = o.from || 0, to = o.to === undefined ? NF : o.to;
    var x0 = NL + from * NW, W = NL + (to + 1) * NW + 8 - (from ? x0 - NL : 0), H = NT + 6 * NH + 22, sx = from ? x0 - NL : 0;
    var s = '<svg class="cg-neck' + (o.small ? ' sm' : '') + '" viewBox="' + sx + ' 0 ' + W + ' ' + H + '" style="width:' + Math.round(W * (o.small ? 1 : 1)) + 'px" role="img" aria-label="' + esc(o.alt || 'Guitar neck') + '">';
    (o.bands || []).forEach(function (b) {
      var lo = Math.max(from, b.lo), hi = Math.min(to, b.hi);
      if (hi < lo) return;
      s += '<rect x="' + (NL + lo * NW + 1) + '" y="' + (NT - 4) + '" width="' + ((hi - lo + 1) * NW - 2) + '" height="' + (6 * NH + 8) + '" rx="8" class="cg-band' + (b.focus ? ' on' : '') + (b.dim ? ' dim' : '') + '" style="fill:' + b.col + ';stroke:' + b.col + '"/>';
      if (b.label) s += '<g class="cg-bl' + (b.dim ? ' dim' : '') + '"><circle cx="' + (NL + (lo + hi + 1) * NW / 2) + '" cy="13" r="10" style="fill:' + b.col + '"/><text x="' + (NL + (lo + hi + 1) * NW / 2) + '" y="13" text-anchor="middle">' + esc(b.label) + '</text></g>';
    });
    for (var r = 0; r < 6; r++) {
      var y = ny(5 - r);
      s += '<line x1="' + (NL + Math.max(from, 1) * NW) + '" y1="' + y + '" x2="' + (NL + (to + 1) * NW) + '" y2="' + y + '" class="cg-str"/>';
      if (!from) s += '<text x="' + (NL - 6) + '" y="' + y + '" class="cg-sn" text-anchor="end">' + STRN[5 - r] + '</text>';
    }
    for (var f = Math.max(from, 1); f <= to; f++) s += '<line x1="' + (NL + (f + 1) * NW) + '" y1="' + (NT + NH / 2) + '" x2="' + (NL + (f + 1) * NW) + '" y2="' + (NT + 5.5 * NH) + '" class="cg-wire"/>';
    if (from <= 1) s += '<line x1="' + (NL + NW) + '" y1="' + (NT + NH / 2 - 2) + '" x2="' + (NL + NW) + '" y2="' + (NT + 5.5 * NH + 2) + '" class="cg-nut"/>';
    [3, 5, 7, 9, 15, 17].forEach(function (n) { if (n >= from && n <= to) s += '<circle cx="' + nx(n) + '" cy="' + (NT + 3 * NH) + '" r="3" class="cg-inlay"/>'; });
    if (12 >= from && 12 <= to) s += '<circle cx="' + nx(12) + '" cy="' + (NT + 2 * NH) + '" r="3" class="cg-inlay"/><circle cx="' + nx(12) + '" cy="' + (NT + 4 * NH) + '" r="3" class="cg-inlay"/>';
    for (f = Math.max(from, 1); f <= to; f++) s += '<text x="' + nx(f) + '" y="' + (NT + 6 * NH + 14) + '" class="cg-fn" text-anchor="middle">' + f + '</text>';
    (o.dots || []).forEach(function (d) {
      var big = d.big, rr = big ? 10.5 : 8.5;
      s += '<g class="cg-dot ' + (d.cls || '') + '" data-k="' + d.s + '-' + d.f + '">';
      if (d.ring) s += '<circle cx="' + nx(d.f) + '" cy="' + ny(d.s) + '" r="' + (rr + 3.5) + '" class="cg-ring"/>';
      s += '<circle cx="' + nx(d.f) + '" cy="' + ny(d.s) + '" r="' + rr + '" class="cg-dd"/>';
      if (d.label) s += '<text x="' + nx(d.f) + '" y="' + ny(d.s) + '" class="cg-dt" text-anchor="middle">' + esc(d.label) + '</text>';
      s += '</g>';
    });
    return s + '</svg>';
  }

  /* what the big map shows: the chosen key, or a chord a drill is pointing at */
  function viewNow() {
    if (override) return override;
    return { key: S.key, mode: S.mode, focus: S.focus, layer: S.layer };
  }
  function mapHTML() {
    var v = viewNow(), shs = shapesFor(v.key, v.mode), pcs = LAYERS[v.mode][v.layer], chordPcs = LAYERS[v.mode].chord;
    var focus = v.focus >= 0 ? shs[v.focus] : null, bands = [];
    shs.forEach(function (sh, i) {
      bands.push({ lo: sh.lo, hi: sh.hi, col: COLOR[sh.L], label: sh.L, focus: v.focus === i, dim: focus && v.focus !== i });
      if (sh.shift + 12 + 1 <= NF) bands.push({ lo: sh.lo + 12, hi: Math.min(NF, sh.hi + 12), col: COLOR[sh.L], label: sh.L, focus: false, dim: true });
    });
    var ringSet = {};
    if (focus) focus.frets.forEach(function (x, s) { if (x >= 0) ringSet[s + '-' + x] = 1; });
    var dots = [];
    for (var s = 0; s < 6; s++) for (var f = 0; f <= NF; f++) {
      var iv = mod(OPENPC[s] + f - v.key, 12);
      if (pcs.indexOf(iv) < 0) continue;
      var inF = !focus || (f >= focus.lo && f <= focus.hi);
      var isChord = chordPcs.indexOf(iv) > -1;
      dots.push({
        s: s, f: f, big: isChord,
        cls: (iv === 0 ? 'r' : isChord ? 'c' : 'x') + (inF ? '' : ' dim'),
        ring: !!ringSet[s + '-' + f],
        label: S.label === 'ivl' ? IVL[v.mode][iv] : noteName(OPENPC[s] + f, v.key, v.mode)
      });
    }
    return neck({ bands: bands, dots: dots, alt: 'The five CAGED shapes of ' + chordName(v.key, v.mode) + ' on the neck' });
  }

  /* ---------- page ---------- */
  function $(id) { return document.getElementById(id); }
  function status(t) { var el = $('cg-status'); if (el) el.textContent = t || ''; }
  function chip(label, on, attrs, sub) { return '<button type="button" class="cf-chip' + (on ? ' on' : '') + '" ' + attrs + '>' + esc(label) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</button>'; }

  function songKey() {
    try {
      var id = JSON.parse(localStorage.getItem('osb:song') || 'null'), list = window.SONGBOOK_SONGS || [], song = null;
      list.forEach(function (s) { if (s.id === id) song = s; });
      if (!song) return null;
      var k = JSON.parse(localStorage.getItem('osb:' + id + ':key') || 'null');
      return { key: typeof k === 'number' ? k : song.key, mode: song.minor ? 'minor' : 'major', title: song.short || song.title };
    } catch (e) { return null; }
  }

  function build() {
    host = $('cg-root');
    if (!host) return;
    load();
    var keys = '', i;
    for (i = 0; i < 12; i++) keys += chip(S.mode === 'minor' ? KEYMIN[i] : KEYMAJ[i], S.key === i, 'data-key="' + i + '"');
    var sk = songKey();
    host.innerHTML =
      '<div class="cf-card">' +
        '<div class="cf-label">Key</div><div class="cf-chips" id="cg-keys">' + keys + '</div>' +
        (sk ? '<p style="margin:8px 0 0"><button type="button" class="btn sm" id="cg-song">Use ' + esc(sk.title) + ' (' + esc(keyLabel(sk.key, sk.mode)) + ')</button></p>' : '') +
        '<div class="cg-row">' +
          '<div><div class="cf-label">Chord</div><div class="cf-seg" id="cg-mode">' + chip('Major', S.mode === 'major', 'data-mode="major"') + chip('Minor', S.mode === 'minor', 'data-mode="minor"') + '</div></div>' +
          '<div><div class="cf-label">Show</div><div class="cf-seg" id="cg-layer">' + chip('Chord tones', S.layer === 'chord', 'data-layer="chord"') + chip('Pentatonic', S.layer === 'pent', 'data-layer="pent"') + chip('Full scale', S.layer === 'scale', 'data-layer="scale"') + '</div></div>' +
          '<div><div class="cf-label">Labels</div><div class="cf-seg" id="cg-label">' + chip('Intervals', S.label === 'ivl', 'data-label="ivl"') + chip('Notes', S.label === 'notes', 'data-label="notes"') + '</div></div>' +
        '</div>' +
      '</div>' +

      '<h3 class="cf-h" id="cg-maptitle"></h3>' +
      '<p class="cf-sub">Each coloured zone is one shape. They link like a chain: the top of one shape is the bottom of the next, and the order always runs C, A, G, E, D, then repeats 12 frets higher. Tap a shape below to light it up.</p>' +
      '<div class="cf-scroll" id="cg-mapwrap"><div id="cg-map"></div></div>' +
      '<div class="cg-legend"><span><i class="cg-k r"></i>Root</span><span><i class="cg-k c"></i>Chord tone</span><span><i class="cg-k x"></i>Scale note</span><span><i class="cg-k ring"></i>The chord shape itself</span></div>' +
      '<div class="cf-chips" id="cg-shapes" style="margin-top:10px"></div>' +
      '<div id="cg-focus"></div>' +

      '<h3 class="cf-h">Drills</h3>' +
      '<p class="cf-sub">Press Start and play along. The app counts you in, plays each step and lights up where to go.</p>' +
      '<div class="cf-card">' +
        '<div class="cf-chips" id="cg-drills"></div>' +
        '<p class="cg-desc" id="cg-ddesc"></p>' +
        '<div class="cg-tempo"><label for="cg-tempo">Tempo <b id="cg-tval"></b> BPM</label><input type="range" id="cg-tempo" min="40" max="140" step="2"></div>' +
        '<div class="cg-btns"><button type="button" class="btn primary" id="cg-dgo">Start</button><button type="button" class="btn" id="cg-dloop" aria-pressed="false">Loop off</button><button type="button" class="btn" id="cg-qnext" hidden>New question</button><button type="button" class="btn" id="cg-qshow" hidden>Show me</button></div>' +
        '<div class="cg-now" id="cg-now" aria-live="polite"></div>' +
      '</div>' +

      '<h3 class="cf-h">Melodies and riffs</h3>' +
      '<p class="cf-sub">Short original phrases built from the chord. The same phrase is mapped into every shape, so learning it five times teaches you the whole neck. Numbers show the order of the notes.</p>' +
      '<div class="cf-card">' +
        '<div class="cf-chips" id="cg-licks"></div>' +
        '<p class="cg-desc" id="cg-ldesc"></p>' +
        '<div class="cf-label">Shape</div><div class="cf-chips" id="cg-lshape"></div>' +
        '<div class="cf-scroll" style="margin-top:10px"><div id="cg-lneck"></div></div>' +
        '<pre class="cg-tab" id="cg-ltab"></pre>' +
        '<div class="cg-btns"><button type="button" class="btn primary" id="cg-lplay">Play</button><button type="button" class="btn" id="cg-lall">Play in all five shapes</button><button type="button" class="btn" id="cg-lloop" aria-pressed="false">Loop off</button><button type="button" class="btn" id="cg-lfollow">Follow along</button></div>' +
      '</div>' +
      '<p class="fine" id="cg-status" role="status"></p>' +
      '<p class="fine">No sound on an iPhone? Turn off silent mode and turn the volume up.</p>';
    built = true;
    wire();
    render();
  }

  /* ---------- rendering ---------- */
  var loop = { drill: false, lick: false };
  function render() {
    if (!built) return;
    var v = viewNow(), shs = shapesFor(v.key, v.mode);
    $('cg-maptitle').textContent = 'The five shapes of ' + chordName(v.key, v.mode) + (override && override.note ? ' · ' + override.note : '');
    $('cg-map').innerHTML = mapHTML();
    $('cg-shapes').innerHTML = chip('All shapes', S.focus < 0, 'data-focus="-1"') + shapesFor(S.key, S.mode).map(function (sh, i) {
      return '<button type="button" class="cf-chip cg-sc' + (S.focus === i ? ' on' : '') + '" data-focus="' + i + '" style="--sc:' + COLOR[sh.L] + '">' + sh.L + ' shape<small>' + fretRange(sh) + '</small></button>';
    }).join('');
    renderFocus();
    renderDrill();
    renderLick();
    if (v.focus >= 0) scrollTo(shs[v.focus]);
  }
  function fretRange(sh) { return sh.core[0] === 0 ? 'open position' : 'frets ' + sh.core[0] + '–' + sh.core[1]; }
  function scrollTo(sh) {
    var w = $('cg-mapwrap'); if (!w) return;
    var svg = w.querySelector('svg'); if (!svg) return;
    var scale = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width || 1;
    var target = (NL + sh.lo * NW) * scale - 30;
    w.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
  }
  function renderFocus() {
    var el = $('cg-focus');
    if (S.focus < 0) { el.innerHTML = ''; return; }
    var sh = shapesFor(S.key, S.mode)[S.focus], name = chordName(S.key, S.mode);
    var dg = window.ChordLib && window.ChordLib.diagram ? window.ChordLib.diagram(sh.frets, { rootPc: S.key, qid: S.mode === 'minor' ? 'min' : 'maj', alt: name + ', ' + sh.L + ' shape' }) : '';
    var tab = sh.frets.map(function (x) { return x < 0 ? 'x' : x; }).join(' ');
    el.innerHTML = '<div class="cf-card cg-fc" style="--sc:' + COLOR[sh.L] + '">' +
      '<div class="cg-fdg">' + dg + '<div class="cf-fr6">' + tab + '</div></div>' +
      '<div class="cg-ftx"><div class="cg-fh">' + esc(name) + ', ' + sh.L + ' shape</div>' +
      '<p class="cf-sub" style="margin:2px 0 8px">' + fretRange(sh) + '. ' + esc(sh.tip) + '</p>' +
      '<div class="cg-btns"><button type="button" class="btn sm" data-fx="strum">Strum it</button><button type="button" class="btn sm" data-fx="arp">Arpeggio up and down</button><button type="button" class="btn sm" data-fx="scale">' + (S.layer === 'chord' ? 'Pentatonic' : S.layer === 'pent' ? 'Pentatonic' : 'Scale') + ' up and down</button></div></div></div>';
  }

  /* ---------- drills ---------- */
  var DRILLS = [
    { n: 'Five shapes', d: 'Strum the chord in each shape, one bar each, up the neck and back down. Say the shape name out loud as you move.' },
    { n: 'Find the roots', d: 'In each shape, play every root from lowest to highest. The roots are your anchor: find them and the rest of the shape follows.' },
    { n: 'Arpeggio walk', d: 'Play every chord tone in each shape, up and down, one note at a time. This turns a chord shape into notes you can solo with.' },
    { n: 'I–IV–V in one spot', d: 'Play the three main chords of the key without leaving one area of the neck. Pick a shape above first; the app finds the nearest shape for each chord.' },
    { n: 'Shape quiz', d: 'The app names a chord and a shape. Find it, play it, then tap Show me to check. Tap New question for the next one.' }
  ];
  function renderDrill() {
    $('cg-drills').innerHTML = DRILLS.map(function (d, i) { return chip(d.n, S.drill === i, 'data-drill="' + i + '"'); }).join('');
    $('cg-ddesc').textContent = DRILLS[S.drill].d;
    $('cg-tempo').value = S.tempo; $('cg-tval').textContent = S.tempo;
    var quiz = S.drill === 4;
    $('cg-dgo').hidden = quiz; $('cg-dloop').hidden = quiz;
    $('cg-qnext').hidden = !quiz; $('cg-qshow').hidden = !quiz || !quizQ;
    paintButtons();
  }
  function now(html) { var el = $('cg-now'); if (el) el.innerHTML = html || ''; }
  function setOverride(o) { override = o; var keep = S.focus; render(); S.focus = keep; }

  function drillBuild(t0, beat, at) {
    var shs = shapesFor(S.key, S.mode), name = chordName(S.key, S.mode), t = countIn(at, beat, t0), order = [];
    at(t0, function () { now('<b>Get ready…</b> count-in'); });
    shs.forEach(function (sh, i) { order.push(i); });
    if (S.drill === 0) {
      order = order.concat(order.slice(0, -1).reverse());
      order.forEach(function (i, n) {
        var sh = shs[i], tb = t + n * 4 * beat;
        strumAt(sh.frets, tb, 0.12);
        for (var b = 0; b < 4; b++) click(tb + b * beat, b === 0);
        at(tb, function () { setOverride({ key: S.key, mode: S.mode, focus: i, layer: 'chord' }); now('<span class="cg-big" style="color:' + COLOR[sh.L] + '">' + sh.L + ' shape</span> ' + esc(name) + ' · ' + fretRange(sh) + '<br><small>Next: ' + (order[n + 1] !== undefined ? shs[order[n + 1]].L + ' shape' : 'done') + '</small>'); });
      });
      return t + order.length * 4 * beat + 0.4;
    }
    if (S.drill === 1 || S.drill === 2) {
      var pcs = S.drill === 1 ? [0] : LAYERS[S.mode].chord;
      order.forEach(function (i) {
        var sh = shs[i], notes = uniquePitches(positionsIn(sh, pcs, S.key), sh);
        if (S.drill === 2) notes = notes.concat(notes.slice(0, -1).reverse());
        var step = S.drill === 1 ? beat : beat / 2;
        var start = t;
        at(start, function () { setOverride({ key: S.key, mode: S.mode, focus: i, layer: 'chord' }); now('<span class="cg-big" style="color:' + COLOR[sh.L] + '">' + sh.L + ' shape</span> ' + (S.drill === 1 ? 'roots' : 'arpeggio') + ' · ' + fretRange(sh)); });
        notes.forEach(function (p, n) {
          var tn = start + n * step;
          pluck(p.m, tn, 0.14, 0.9);
          if (n % (S.drill === 1 ? 1 : 2) === 0) click(tn, false);
          at(tn, hitFn('#cg-map', p));
        });
        var len = Math.ceil(notes.length * step / (4 * beat)) * 4 * beat;
        t = start + Math.max(len, 4 * beat);
      });
      return t + 0.4;
    }
    if (S.drill === 3) {
      var center = S.focus >= 0 ? shs[S.focus] : shs[mod(S.ivpos, 5)] || shs[0];
      var mid = (center.lo + center.hi) / 2, minor = S.mode === 'minor';
      var prog = minor ? [[0, 'minor', 'i'], [5, 'minor', 'iv'], [7, 'major', 'V'], [0, 'minor', 'i']] : [[0, 'major', 'I'], [5, 'major', 'IV'], [7, 'major', 'V'], [0, 'major', 'I']];
      prog.forEach(function (c, n) {
        var root = mod(S.key + c[0], 12), cs = shapesFor(root, c[1]), best = 0, bd = 99;
        cs.forEach(function (sh, k) {
          [0, 12].forEach(function (o) { var d = Math.abs((sh.lo + sh.hi) / 2 + o - mid); if (sh.hi + o <= NF && d < bd) { bd = d; best = k; } });
        });
        var sh = cs[best], tb = t + n * 4 * beat;
        strumAt(sh.frets, tb, 0.12);
        for (var b = 0; b < 4; b++) click(tb + b * beat, b === 0);
        at(tb, function () { setOverride({ key: root, mode: c[1], focus: best, layer: 'chord', note: c[2] + ' chord' }); now('<span class="cg-big">' + c[2] + '</span> ' + esc(chordName(root, c[1])) + ' · <b style="color:' + COLOR[sh.L] + '">' + sh.L + ' shape</b> · ' + fretRange(sh)); });
      });
      return t + prog.length * 4 * beat + 0.4;
    }
    return t;
  }
  function hitFn(sel, p) {
    return function () {
      document.querySelectorAll(sel + ' .hit').forEach(function (el) { el.classList.remove('hit'); });
      var el = document.querySelector(sel + ' [data-k="' + p.s + '-' + p.f + '"]'); if (el) el.classList.add('hit');
    };
  }
  function startDrill() {
    if (run && run.opts.kind === 'drill') { stopRun(); return; }
    startRun(drillBuild, { kind: 'drill', loop: loop.drill, again: function () { startDrill(); }, onStop: function () { override = null; render(); now('Done. Press Start to go again.'); } });
  }

  /* quiz */
  var quizQ = null;
  function newQuestion() {
    stopRun(true);
    var key = Math.floor(Math.random() * 12), mode = S.mode, i = Math.floor(Math.random() * 5);
    var sh = shapesFor(key, mode)[i];
    quizQ = { key: key, mode: mode, i: i, L: sh.L };
    override = { key: key, mode: mode, focus: -2, layer: 'chord', note: 'find the ' + sh.L + ' shape' };
    render();
    now('<span class="cg-big">' + esc(chordName(key, mode)) + '</span> in the <b style="color:' + COLOR[sh.L] + '">' + sh.L + ' shape</b><br><small>Find it, play it, then tap Show me.</small>');
  }
  function showAnswer() {
    if (!quizQ) return;
    var sh = shapesFor(quizQ.key, quizQ.mode)[quizQ.i];
    override = { key: quizQ.key, mode: quizQ.mode, focus: quizQ.i, layer: 'chord', note: sh.L + ' shape' };
    render();
    now('<span class="cg-big">' + esc(chordName(quizQ.key, quizQ.mode)) + '</span>, <b style="color:' + COLOR[sh.L] + '">' + sh.L + ' shape</b> · ' + fretRange(sh) + ' · <span class="cf-fr6">' + sh.frets.map(function (x) { return x < 0 ? 'x' : x; }).join(' ') + '</span>');
    if (ctx()) { newBus(); strumAt(sh.frets, AC.currentTime + 0.05, 0.13); }
  }

  /* ---------- melodies and riffs (original exercises) ----------
     n = steps; each step is semitones above the shape's lowest root (an array means notes played together), or null for a rest.
     d = length of each step in eighth notes. */
  var LICKS = [
    { n: 'Chord climb', d: 'Up the chord and back down. The simplest melody hiding inside every shape.',
      major: { n: [0, 4, 7, 12, 7, 4, 0], d: [1, 1, 1, 1, 1, 1, 2] }, minor: { n: [0, 3, 7, 12, 7, 3, 0], d: [1, 1, 1, 1, 1, 1, 2] } },
    { n: 'Pentatonic fall', d: 'Starts on the fifth and steps down the pentatonic scale to land on the root. A strong ending for a solo.',
      major: { n: [7, 9, 12, 9, 7, 4, 2, 0], d: [1, 1, 1, 1, 1, 1, 1, 1] }, minor: { n: [7, 10, 12, 10, 7, 5, 3, 0], d: [1, 1, 1, 1, 1, 1, 1, 1] } },
    { n: 'Call and answer', d: 'Two bars. The first bar asks a question that stops on the fifth; the second answers it and comes home.',
      major: { n: [0, 2, 4, null, 7, 4, 2, null, 9, 7, 4, 2, 0], d: [1, 1, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 2] },
      minor: { n: [0, 3, 5, null, 7, 5, 3, null, 10, 7, 5, 3, 0], d: [1, 1, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 2] } },
    { n: 'Double-stop thirds', d: 'Two notes at once, a third apart, walking up and down the scale. A country and soul sound.',
      major: { n: [[0, 4], [2, 5], [4, 7], [5, 9], [4, 7], [2, 5], [0, 4]], d: [1, 1, 1, 1, 1, 1, 2] },
      minor: { n: [[0, 3], [2, 5], [3, 7], [5, 8], [3, 7], [2, 5], [0, 3]], d: [1, 1, 1, 1, 1, 1, 2] } },
    { n: 'Root-fifth riff', d: 'A driving riff on the root, fifth and octave. Mute lightly with the side of your picking hand.',
      major: { n: [0, 0, 7, 12, 0, 7, 12, 14], d: [1, 1, 1, 1, 1, 1, 1, 1] }, minor: { n: [0, 0, 7, 12, 0, 7, 12, 10], d: [1, 1, 1, 1, 1, 1, 1, 1] } }
  ];
  /* map a phrase into one shape: each pitch goes to the nearest place inside the shape's zone */
  function mapLick(lk, sh, key) {
    var roots = positionsIn(sh, [0], key).map(function (p) { return p.m; });
    var base = roots.length ? Math.min.apply(null, roots) : OPENMIDI[0] + mod(key - 4, 12);
    var prev = null, out = [];
    lk.n.forEach(function (st, idx) {
      if (st === null) { out.push(null); return; }
      var group = Array.isArray(st) ? st : [st], used = {}, step = [];
      group.forEach(function (semi) {
        var p = place(base + semi, sh, prev, used);
        if (p) { used[p.s] = 1; step.push(p); }
      });
      if (step.length) prev = step[0];
      out.push(step.length ? step : null);
    });
    return out;
  }
  function place(midi, sh, prev, used) {
    var tries = [0, 12, -12], widen = [0, 1, 2];
    for (var k = 0; k < tries.length; k++) for (var w = 0; w < widen.length; w++) {
      var m = midi + tries[k], best = null, bc = 1e9;
      for (var s = 0; s < 6; s++) {
        if (used[s]) continue;
        var f = m - OPENMIDI[s];
        if (f < Math.max(0, sh.lo - widen[w]) || f > Math.min(NF, sh.hi + widen[w])) continue;
        var cost = prev ? Math.abs(s - prev.s) * 1.2 + Math.abs(f - prev.f) : s * 0.1;
        if (f < sh.core[0] || f > sh.core[1]) cost += 0.6;
        if (cost < bc) { bc = cost; best = { s: s, f: f, m: m }; }
      }
      if (best) return best;
    }
    return null;
  }
  var lickShape = 0;
  function renderLick() {
    var lk = LICKS[S.lick], shs = shapesFor(S.key, S.mode);
    if (S.focus >= 0) lickShape = S.focus;
    lickShape = mod(lickShape, 5);
    $('cg-licks').innerHTML = LICKS.map(function (l, i) { return chip(l.n, S.lick === i, 'data-lick="' + i + '"'); }).join('');
    $('cg-ldesc').textContent = lk.d;
    $('cg-lshape').innerHTML = shs.map(function (sh, i) { return '<button type="button" class="cf-chip cg-sc' + (lickShape === i ? ' on' : '') + '" data-lshape="' + i + '" style="--sc:' + COLOR[sh.L] + '">' + sh.L + '<small>' + (sh.core[0] === 0 ? 'open' : 'fret ' + sh.core[0]) + '</small></button>'; }).join('');
    var sh = shs[lickShape], steps = mapLick(lk[S.mode], sh, S.key);
    var order = {}, n = 0;
    steps.forEach(function (st) { if (!st) return; n++; st.forEach(function (p) { var k = p.s + '-' + p.f; (order[k] = order[k] || []).push(n); }); });
    var dots = Object.keys(order).map(function (k) {
      var a = k.split('-'), s = +a[0], f = +a[1], iv = mod(OPENPC[s] + f - S.key, 12);
      return { s: s, f: f, big: true, cls: iv === 0 ? 'r' : 'c', label: order[k].length > 2 ? order[k][0] + '…' : order[k].join('·') };
    });
    var minDot = dots.length ? Math.min.apply(null, dots.map(function (d) { return d.f; })) : sh.lo;
    var from = Math.max(0, Math.min(sh.lo - 1, minDot <= 1 ? 0 : minDot)), to = Math.min(NF, sh.hi + 1);
    $('cg-lneck').innerHTML = neck({ from: from, to: to, small: true, bands: [{ lo: sh.lo, hi: sh.hi, col: COLOR[sh.L], focus: true, label: sh.L }], dots: dots, alt: lk.n + ' in the ' + sh.L + ' shape' });
    $('cg-ltab').textContent = tabText(steps);
  }
  function tabText(steps) {
    var lines = [[], [], [], [], [], []];
    steps.forEach(function (st) {
      var w = 1;
      if (st) st.forEach(function (p) { w = Math.max(w, String(p.f).length); });
      for (var s = 0; s < 6; s++) {
        var p = st ? st.filter(function (q) { return q.s === s; })[0] : null;
        var cell = p ? String(p.f) : '';
        lines[s].push(cell + new Array(w - cell.length + 1).join('-') + '-');
      }
    });
    var out = [];
    for (var s = 5; s >= 0; s--) out.push(STRN[s] + '|-' + lines[s].join('-') + '|');
    return out.join('\n');
  }
  function lickBuild(shapesToPlay) {
    return function (t0, beat, at) {
      var t = countIn(at, beat, t0), e = beat / 2, shs = shapesFor(S.key, S.mode), lk = LICKS[S.lick];
      at(t0, function () { status('Count-in…'); });
      shapesToPlay.forEach(function (i) {
        var sh = shs[i], steps = mapLick(lk[S.mode], sh, S.key), start = t;
        at(start, function () { lickShape = i; renderLick(); if (shapesToPlay.length > 1) { S.focus = i; $('cg-map').innerHTML = mapHTML(); } status(lk.n + ' · ' + sh.L + ' shape'); });
        var tt = start, k = 0;
        steps.forEach(function (st, idx) {
          var len = lk[S.mode].d[idx] * e;
          if (st) {
            k++;
            st.forEach(function (p) { pluck(p.m, tt, st.length > 1 ? 0.1 : 0.15, Math.max(0.5, len * 1.6)); });
            (function (st2, tt2) { at(tt2, function () { document.querySelectorAll('#cg-lneck .hit').forEach(function (el) { el.classList.remove('hit'); }); st2.forEach(function (p) { var el = document.querySelector('#cg-lneck [data-k="' + p.s + '-' + p.f + '"]'); if (el) el.classList.add('hit'); }); }); })(st, tt);
          }
          tt += len;
        });
        var total = tt - start, bars = Math.max(1, Math.ceil(total / (4 * beat) - 1e-6));
        for (var b = 0; b < bars * 4; b++) click(start + b * beat, b % 4 === 0);
        t = start + bars * 4 * beat;
      });
      return t + 0.3;
    };
  }
  function playLick(all) {
    if (run && run.opts.kind === (all ? 'lickall' : 'lick')) { stopRun(); return; }
    var list = all ? [0, 1, 2, 3, 4] : [lickShape];
    startRun(lickBuild(list), { kind: all ? 'lickall' : 'lick', loop: loop.lick, again: function () { playLick(all); }, onStop: function () { status(''); if (all) { S.focus = -1; render(); } } });
  }

  /* the phrase in all five shapes, one after another, on the Follow Along screen */
  function followLick() {
    if (!window.FollowAlong) return;
    stopRun(true);
    var shs = shapesFor(S.key, S.mode), lk = LICKS[S.lick], notes = [], b = 0;
    shs.forEach(function (sh) {
      var steps = mapLick(lk[S.mode], sh, S.key), tt = b;
      steps.forEach(function (st, i) {
        var len = lk[S.mode].d[i] / 2;
        if (st) st.forEach(function (p) { notes.push({ b: tt, s: p.s, f: p.f, d: len }); });
        tt += len;
      });
      b += Math.max(4, Math.ceil((tt - b) / 4 - 1e-6) * 4);
    });
    window.FollowAlong.open({ title: lk.n, sub: chordName(S.key, S.mode) + ', all five shapes', bpm: S.tempo, notes: notes, beats: b, loop: true });
  }
  function paintButtons() {
    if (!built) return;
    var k = run ? run.opts.kind : '';
    $('cg-dgo').textContent = k === 'drill' ? 'Stop' : 'Start';
    $('cg-lplay').textContent = k === 'lick' ? 'Stop' : 'Play';
    $('cg-lall').textContent = k === 'lickall' ? 'Stop' : 'Play in all five shapes';
    [['cg-dloop', loop.drill], ['cg-lloop', loop.lick]].forEach(function (x) { $(x[0]).textContent = x[1] ? 'Loop on' : 'Loop off'; $(x[0]).classList.toggle('on', x[1]); $(x[0]).setAttribute('aria-pressed', x[1] ? 'true' : 'false'); });
  }

  /* ---------- events ---------- */
  function wire() {
    host.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || !host.contains(b)) return;
      var a = b.dataset;
      if (a.key !== undefined) { stopRun(true); override = null; quizQ = null; S.key = +a.key; save(); build(); return; }
      if (a.mode) { stopRun(true); override = null; quizQ = null; S.mode = a.mode; save(); build(); return; }
      if (a.layer) { S.layer = a.layer; save(); markSeg('cg-layer', b); render(); return; }
      if (a.label) { S.label = a.label; save(); markSeg('cg-label', b); render(); return; }
      if (a.focus !== undefined) { if (!run) override = null; S.focus = +a.focus; save(); render(); return; }
      if (a.drill !== undefined) { stopRun(true); override = null; quizQ = null; S.drill = +a.drill; save(); render(); now(''); return; }
      if (a.lick !== undefined) { stopRun(true); S.lick = +a.lick; save(); renderLick(); return; }
      if (a.lshape !== undefined) { stopRun(true); lickShape = +a.lshape; renderLick(); return; }
      if (a.fx) { focusSound(a.fx); return; }
      if (b.id === 'cg-song') { var sk = songKey(); if (sk) { stopRun(true); override = null; S.key = sk.key; S.mode = sk.mode; save(); build(); } return; }
      if (b.id === 'cg-dgo') { startDrill(); return; }
      if (b.id === 'cg-dloop') { loop.drill = !loop.drill; if (run) run.opts.loop = loop.drill; paintButtons(); return; }
      if (b.id === 'cg-lloop') { loop.lick = !loop.lick; if (run) run.opts.loop = loop.lick; paintButtons(); return; }
      if (b.id === 'cg-qnext') { newQuestion(); $('cg-qshow').hidden = false; return; }
      if (b.id === 'cg-qshow') { showAnswer(); return; }
      if (b.id === 'cg-lplay') { playLick(false); return; }
      if (b.id === 'cg-lall') { playLick(true); return; }
      if (b.id === 'cg-lfollow') { followLick(); return; }
    });
    $('cg-tempo').addEventListener('input', function () { S.tempo = +this.value; $('cg-tval').textContent = S.tempo; save(); });
  }
  function markSeg(id, b) { $(id).querySelectorAll('.cf-chip').forEach(function (c) { c.classList.toggle('on', c === b); }); }
  function focusSound(kind) {
    if (S.focus < 0 || !ctx()) return;
    stopRun(true);
    var sh = shapesFor(S.key, S.mode)[S.focus];
    if (kind === 'strum') { newBus(); strumAt(sh.frets, AC.currentTime + 0.03, 0.13); return; }
    var pcs = kind === 'arp' ? LAYERS[S.mode].chord : (S.layer === 'scale' ? LAYERS[S.mode].scale : LAYERS[S.mode].pent);
    var notes = uniquePitches(positionsIn(sh, pcs, S.key), sh);
    notes = notes.concat(notes.slice(0, -1).reverse());
    startRun(function (t0, beat, at) {
      var e = beat / 2;
      notes.forEach(function (p, n) { pluck(p.m, t0 + n * e, 0.14, 0.8); at(t0 + n * e, hitFn('#cg-map', p)); });
      return t0 + notes.length * e + 0.4;
    }, { kind: 'focus' });
  }

  function show() { if (!built) build(); else render(); }
  function hide() { stopRun(true); if (override) { override = null; if (built) render(); } }
  window.CagedLab = { show: show, hide: hide, _shapesFor: shapesFor, _mapLick: mapLick, _LICKS: LICKS };
})();
