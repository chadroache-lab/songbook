/* Learn it: breaks a song into small steps (chords, the hard changes, each part slowly, the whole song), and
   teaches a riff one note at a time, waiting for you to play each note before it moves on. */
(function () {
  'use strict';
  var A, P = window.Pro, L = null, R = null, run = null, STR = ['low E', 'A', 'D', 'G', 'B', 'high e'], OPEN = [40, 45, 50, 55, 59, 64], NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  var SPEEDS = [0.6, 0.75, 0.9, 1];
  function esc(s) { return A.esc(s); }

  /* ---------- how hard is it? ---------- */
  function pn() { return window.Inst.is(); }
  function pchange(a, b) {   // on the keys: which notes stay under your fingers, and how far the hand travels
    var x = window.Inst.voice(a), y = window.Inst.voice(b); if (!x || !y) return null; var stay = y.rh.filter(function (m) { return x.rh.indexOf(m) > -1; }), far = 0; y.rh.forEach(function (m) { far += Math.min.apply(null, x.rh.map(function (q) { return Math.abs(q - m); })); });
    return { stay: stay, far: far, bass: y.lh[0] - x.lh[0], x: x, y: y, cost: far * 0.5 + Math.min(3, Math.abs(y.lh[0] - x.lh[0]) * 0.25) + y.rh.filter(function (m) { return [1, 3, 6, 8, 10].indexOf(m % 12) > -1; }).length * 0.4 - stay.length * 0.4 };
  }
  function shapeCost(name) {
    if (pn()) { var v = window.Inst.voice(name); return v ? v.rh.length + v.rh.filter(function (m) { return [1, 3, 6, 8, 10].indexOf(m % 12) > -1; }).length : 6; }
    var s = A.shapeFor(name); if (!s) return 6;
    var fr = s.f.filter(function (v) { return v > 0; }), hi = fr.length ? Math.max.apply(null, fr) : 0, lo = fr.length ? Math.min.apply(null, fr) : 0, barre = s.b && s.f.filter(function (v) { return v === s.b; }).length > 1;
    return (barre ? 3 + (fr.length - 2) * 0.3 : fr.length * 0.6) + Math.max(0, hi - lo - 1) * 0.6 + (hi > 5 ? 0.6 : 0);
  }
  function change(a, b) {   // which fingers stay, which move
    if (pn()) return pchange(a, b) || { cost: 4 };
    var x = A.shapeFor(a), y = A.shapeFor(b); if (!x || !y) return { cost: 4, stay: [], move: 0 };
    var stay = [], move = 0, slide = [];
    y.f.forEach(function (v, i) { if (v <= 0) return; if (y.b && v === y.b) { if (!move) move = 1; return; } if (x.f[i] === v && !(x.b && v === x.b)) stay.push(i); else { move++; if (x.f[i] > 0 && !(x.b && x.f[i] === x.b)) slide.push([i, v - x.f[i]]); } }); move = Math.min(move, 4 - Math.min(3, stay.length));
    var av = function (s) { var p = s.f.filter(function (v) { return v > 0; }); return p.length ? p.reduce(function (t, v) { return t + v; }, 0) / p.length : 0; };
    return { cost: move * 0.7 + Math.abs(av(x) - av(y)) * 0.5 + (y.b ? 1.4 : 0) + (x.b && !y.b ? 0.5 : 0) - stay.length * 0.5, stay: stay, move: move, slide: slide };
  }
  function changeTip(a, b) {
    if (pn()) { var p = pchange(a, b), N = window.Inst.name; if (!p) return 'Move both hands together.'; var bass = 'Left hand goes ' + (p.bass ? (p.bass > 0 ? 'up' : 'down') + ' to ' : 'nowhere, stay on ') + N(p.y.lh[0]) + '. ';
      return bass + (p.stay.length ? 'Right hand: keep ' + p.stay.map(function (m) { return N(m); }).join(' and ') + ' held, because ' + (p.stay.length > 1 ? 'they are' : 'it is') + ' in both chords, and move only the rest.' : p.far <= p.y.rh.length * 2 + 1 ? 'Right hand: every note moves just a step or so, so slide the whole hand without lifting far.' : 'Right hand: find ' + N(p.y.rh[0]) + ' with your thumb first and let the other fingers drop into place.'); }
    var c = change(a, b), y = A.shapeFor(b);
    if (c.stay.length) return 'Keep the finger on the ' + c.stay.map(function (i) { return STR[i] + ' string'; }).join(' and the ') + ' down. It is in both chords, so only ' + (c.move === 1 ? 'one finger needs' : c.move + ' fingers need') + ' to move.';
    if (c.slide.length) return 'Slide along the ' + STR[c.slide[0][0]] + ' string ' + Math.abs(c.slide[0][1]) + ' fret' + (Math.abs(c.slide[0][1]) > 1 ? 's' : '') + (c.slide[0][1] > 0 ? ' up' : ' down') + ' without lifting off, and build the rest of ' + b + ' around that finger.';
    if (y && y.b) return 'Land the first finger flat across fret ' + y.b + ' first, close to the fret wire, then add the others.';
    var bass = y ? y.f.findIndex(function (v) { return v > 0; }) : -1;
    return 'Every finger moves. Aim for the ' + STR[Math.max(0, bass)] + ' string first, so the bass note is ready when you strum, and let the others follow.';
  }
  function study() {
    var bars = A.bars(), seq = bars.map(function (b) { return A.shape(b.deg).name; }), count = {}, pairs = {}, secs = [], by = {}, song = A.song();
    seq.forEach(function (n, i) { count[n] = (count[n] || 0) + 1; var m = seq[i + 1]; if (m && m !== n) { var k = n + '>' + m; (pairs[k] = pairs[k] || { a: n, b: m, n: 0 }).n++; } });
    (song.sections || []).forEach(function (s, si) {
      var own = []; bars.forEach(function (b, i) { if (b.si === si) own.push(seq[i]); }); if (!own.length) return;
      var sig = own.join(' '), hit = by[sig]; if (hit) { hit.also.push(s.name); return; }
      secs.push(by[sig] = { si: si, name: s.name, chords: own, also: [], sig: sig });
    });
    var list = Object.keys(count).sort(function (a, b) { return count[b] - count[a]; }), pr = Object.keys(pairs).map(function (k) { var p = pairs[k]; p.cost = change(p.a, p.b).cost; return p; }).sort(function (a, b) { return b.cost * Math.log(2 + b.n) - a.cost * Math.log(2 + a.n); });
    return { bars: bars, chords: list, count: count, pairs: pr, secs: secs };
  }
  function bestCapo() {
    if (pn()) return null;
    var degs = {}; A.bars().forEach(function (b) { degs[b.deg] = (degs[b.deg] || 0) + 1; });
    var opts = []; for (var c = 0; c <= 7; c++) { var t = 0, names = {}; Object.keys(degs).forEach(function (d) { var n = A.chordName(d, c); if (A.easy()) n = A.easyName(n); names[n] = 1; t += shapeCost(n) * (1 + Math.log(degs[d])); }); opts.push({ capo: c, cost: t + c * 0.25, names: Object.keys(names) }); }
    var now = opts[A.capo()] || opts[0], best = opts.slice().sort(function (a, b) { return a.cost - b.cost; })[0];
    return best.cost < now.cost * 0.88 ? best : null;
  }
  function prog() { return A.store.get(A.sk('learn'), {}) || {}; }
  function save(p) { A.store.set(A.sk('learn'), p); }

  /* ---------- the breakdown screen ---------- */
  function ladder(key, p) {
    return '<div class="ln-lad" role="group" aria-label="Speed">' + SPEEDS.map(function (v) { var done = ((p.sp || {})[key] || 0) >= v; return '<button type="button" class="btn sm' + (done ? ' done' : '') + '" data-play="' + esc(key) + '" data-v="' + v + '">' + (done ? '✓ ' : '') + Math.round(v * 100) + '%</button>'; }).join('') + '</div>';
  }
  function render() {
    var s = study(), p = prog(), song = A.song(), cap = bestCapo(), got = p.ch || {}, sp = p.sp || {};
    L.title('Learn ' + (song.short || song.title));
    if (!s.bars.length) { L.body.innerHTML = '<p class="fine">This song has no chord chart yet. Press Edit this song on the Play tab to add the recording or a chart, and the lesson builds itself.</p>'; return; }
    var total = s.chords.length + s.secs.length * 4 + 4, done = s.chords.filter(function (c) { return got[c]; }).length + s.secs.reduce(function (t, x) { return t + SPEEDS.filter(function (v) { return (sp[x.sig] || 0) >= v; }).length; }, 0) + SPEEDS.filter(function (v) { return (sp.all || 0) >= v; }).length, pct = Math.round(done / total * 100);
    var next = s.chords.filter(function (c) { return !got[c]; })[0], ns = s.secs.filter(function (x) { return (sp[x.sig] || 0) < 0.75; })[0];
    var nowTxt = next ? 'Next: get ' + next + ' ringing cleanly.' : ns ? 'Next: ' + ns.name + ' at ' + Math.round(SPEEDS.filter(function (v) { return v > (sp[ns.sig] || 0); })[0] * 100) + '%.' : (sp.all || 0) < 1 ? 'Next: the whole song at ' + Math.round(SPEEDS.filter(function (v) { return v > (sp.all || 0); })[0] * 100) + '%.' : 'You have played it all the way through at full speed. Take it on stage.';
    var h = '<div class="ln-prog"><div class="ln-bar"><i style="width:' + pct + '%"></i></div><p><b>' + pct + '% learned.</b> ' + esc(nowTxt) + '</p></div>';
    h += '<div class="ln-ease">' + (cap ? '<div class="ln-tip"><p><b>There is an easier way to play this.</b> ' + (cap.capo ? 'Put the capo on fret ' + cap.capo : 'Take the capo off') + ' and you only need ' + esc(cap.names.join(', ')) + '. It still sounds in the same key.</p><button class="btn sm primary" type="button" data-capo="' + cap.capo + '">Use ' + (cap.capo ? 'capo ' + cap.capo : 'no capo') + '</button></div>' : '') +
      '<label class="chk"><input type="checkbox" data-easy' + (A.easy() ? ' checked' : '') + '> Easy chords <span class="fine">' + (pn() ? 'Three-note chords only, with no sevenths or extras.' : 'Swaps barre chords and sevenths for simpler shapes that fit the recording.') + '</span></label></div>';
    h += '<section class="ln-step"><h3>1. The ' + s.chords.length + ' chord' + (s.chords.length > 1 ? 's' : '') + '</h3><p class="fine">Most used first. ' + (pn() ? 'Play the left-hand note, then the right hand one finger at a time, then all together. Tap Check it to have the app listen.' : 'Strum each one slowly, string by string. Tap Check it to have the app listen, and mark it when every string rings.') + '</p><div class="ln-chords">' + s.chords.map(function (c) { var d = A.svgFor(c); return '<div class="ln-ch' + (got[c] ? ' done' : '') + '"><b>' + esc(c) + '</b>' + (d ? d.svg : '') + '<small>' + s.count[c] + ' bar' + (s.count[c] > 1 ? 's' : '') + '</small><button class="btn sm" type="button" data-check="' + esc(c) + '">Check it</button><button class="btn sm' + (got[c] ? ' done' : '') + '" type="button" data-got="' + esc(c) + '" aria-pressed="' + !!got[c] + '">' + (got[c] ? '✓ Got it' : 'Got it') + '</button></div>'; }).join('') + '</div></section>';
    if (s.pairs.length) h += '<section class="ln-step"><h3>2. The changes that will trip you up</h3><div class="ln-pairs">' + s.pairs.slice(0, 3).map(function (q) { var a = A.svgFor(q.a), b = A.svgFor(q.b); return '<div class="ln-pair"><div class="ln-dia">' + (a ? a.svg : '') + '<span aria-hidden="true">→</span>' + (b ? b.svg : '') + '</div><div><b>' + esc(q.a) + ' to ' + esc(q.b) + '</b> <small>' + q.n + ' time' + (q.n > 1 ? 's' : '') + '</small><p>' + esc(changeTip(q.a, q.b)) + '</p><button class="btn sm" type="button" data-drill="' + esc(q.a) + '|' + esc(q.b) + '">Drill it for a minute</button></div></div>'; }).join('') + '</div></section>';
    h += '<section class="ln-step"><h3>' + (s.pairs.length ? 3 : 2) + '. One part at a time</h3><p class="fine">' + (s.secs.length < (song.sections || []).length ? 'The song has ' + song.sections.length + ' sections but only ' + s.secs.length + ' different part' + (s.secs.length > 1 ? 's' : '') + ' to learn. ' : '') + 'Tap a speed and it loops. A speed is ticked once you have played the part through.</p>' + s.secs.map(function (x) {
      var short = [], rep = x.chords.length; for (var k = 1; k <= x.chords.length / 2; k++) if (x.chords.length % k === 0 && x.chords.every(function (c, i) { return c === x.chords[i % k]; })) { rep = k; break; } short = x.chords.slice(0, rep);
      return '<div class="ln-sec"><div><b>' + esc(x.name) + '</b>' + (x.also.length ? ' <small>' + esc((function (o) { return o.length ? 'same chords as ' + o.join(', ') : 'comes round ' + (x.also.length + 1) + ' times'; })(x.also.filter(function (n, i, a) { return a.indexOf(n) === i && n !== x.name; }))) + '</small>' : '') + '<div class="ln-row">' + short.map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('') + (rep < x.chords.length ? '<em>× ' + x.chords.length / rep + '</em>' : '') + '</div></div>' + ladder(x.sig, p) + '</div>'; }).join('') + '</section>';
    h += '<section class="ln-step"><h3>' + (s.pairs.length ? 4 : 3) + '. The whole song</h3><div class="ln-sec"><div><b>Top to bottom</b><div class="fine">' + s.bars.length + ' bars at ' + song.bpm + ' BPM</div></div>' + ladder('all', p) + '</div><div class="ln-end"><button class="btn primary" type="button" data-coach>Play it to the coach</button><button class="btn" type="button" data-stage>Take it on stage</button></div></section>';
    L.body.innerHTML = h;
  }
  function onClick(e) {
    var b = e.target.closest('button'); if (!b) return; var d = b.dataset, p = prog();
    if (d.capo != null) { A.setCapo(+d.capo); A.toast(+d.capo ? 'Capo on fret ' + d.capo + '. Every chart and diagram has changed to match.' : 'No capo. Every chart and diagram has changed to match.'); render(); }
    else if (d.got) { p.ch = p.ch || {}; p.ch[d.got] = !p.ch[d.got]; save(p); var y = L.body.scrollTop; render(); L.body.scrollTop = y; }
    else if (d.check) { L.hide(); back('Checking ' + d.check); A.checkChord(d.check); }
    else if (d.drill) { var q = d.drill.split('|'); L.hide(); back('Drilling ' + q[0] + ' to ' + q[1]); A.drill(q[0], q[1]); }
    else if (d.play) startRun(d.play, +d.v);
    else if ('coach' in d) { L.hide(); window.Coach.open(); }
    else if ('stage' in d) { L.hide(); window.Stage.open(); }
  }
  function back(t) { P.pill(t, [['Back to the lesson', function () { P.pill(); A.stop(); openLesson(); }, true]]); }
  function startRun(key, v) {
    var s = study(), x = s.secs.filter(function (q) { return q.sig === key; })[0]; L.hide();
    run = { key: key, v: v, song: A.song().id, first: key === 'all' ? 0 : s.bars.findIndex(function (b) { return b.si === x.si; }), n: key === 'all' ? s.bars.length : x.chords.length, seen: -1, ticks: 0, name: key === 'all' ? 'the whole song' : x.name };
    A.play({ from: key === 'all' ? 'all' : x.si, loop: key !== 'all', speed: v });
    var lab = P.pill('Learning ' + run.name + ' at ' + Math.round(v * 100) + '%', [['Back to the lesson', endRun, true]]);
    clearInterval(run.iv); run.iv = setInterval(function () {
      if (!run) return; if (A.song().id !== run.song) { clearInterval(run.iv); run = null; P.pill(); return; }
      var q = A.pos(), last = run.first + run.n - 1;
      if (q.on && q.b === last && q.frac > 0.6) run.seen = last;
      if (run.seen === last && (!q.on || q.b !== last)) { run.seen = -1; run.ticks++; var p = prog(); p.sp = p.sp || {}; if ((p.sp[key] || 0) < v) p.sp[key] = v; save(p); if (window.Home && study().secs.every(function (x) { return (p.sp[x.sig] || 0) >= 0.75; })) window.Home.did('learn'); var nx = SPEEDS.filter(function (w) { return w > v; })[0]; if (lab) lab.textContent = 'Played through at ' + Math.round(v * 100) + '%. ' + (nx ? 'Comfortable? Go up to ' + Math.round(nx * 100) + '%.' : 'That is full speed.'); }
    }, 80);
  }
  function endRun() { if (run) { clearInterval(run.iv); run = null; } A.stop(); P.pill(); openLesson(); }
  function openLesson() {
    if (!L) { L = P.sheet('lnView', 'Learn it', 'ln'); L.body.addEventListener('click', onClick); L.body.addEventListener('change', function (e) { if (e.target.matches('[data-easy]')) { A.setEasy(e.target.checked); render(); } }); }
    if (run) { clearInterval(run.iv); run = null; } P.pill(); A.stop(); render(); L.show();
  }

  /* ---------- riff teacher: hears each note and waits for you ---------- */
  var rt = { notes: [], i: 0, phrase: 0, ph: [], mode: 'wait', g3d: null, svg: null, mic: false, hold: 0, last: 0, miss: 0, ok: 0, piece: null, armed: true, wrong: '' };
  function phrases(n) {   // cut the riff where it breathes, two to five notes at a time
    var out = [], cur = [0]; for (var i = 1; i < n.length; i++) { var gap = n[i].b - n[i - 1].b, avg = (n[n.length - 1].b - n[0].b) / Math.max(1, n.length - 1); if (cur.length >= 5 || (cur.length >= 2 && gap > avg * 1.4) || (cur.length >= 3 && Math.abs(n[i].b % 2) < 0.01)) { out.push(cur); cur = []; } cur.push(i); }
    if (cur.length === 1 && out.length) out[out.length - 1].push(cur[0]); else out.push(cur); return out;
  }
  function where(n) { if (pn()) { var m = midi(n), o = Math.floor(m / 12) - 5; return o === 0 ? 'in the octave from middle C' : Math.abs(o) + ' octave' + (Math.abs(o) > 1 ? 's' : '') + (o > 0 ? ' above' : ' below') + ' middle C\u2019s'; } return STR[n.s] + ' string, ' + (n.f ? 'fret ' + n.f : 'open'); }
  function noteName(m) { return NAMES[((Math.round(m) % 12) + 12) % 12]; }
  function midi(n) { return OPEN[n.s] + n.f; }
  function board() {
    var NS = 'http://www.w3.org/2000/svg', host = rt.svg; host.innerHTML = ''; var cur = rt.notes[rt.ph[rt.phrase][rt.i]], seen = {}, lo = 99, hi = 0;
    rt.ph[rt.phrase].forEach(function (k) { var n = rt.notes[k], id = n.s + ',' + n.f; if (n.f > 0) { lo = Math.min(lo, n.f); hi = Math.max(hi, n.f); } if (seen[id]) return; seen[id] = 1; var g = document.createElementNS(NS, 'g'), t = document.createElementNS(NS, 'text'), on = cur && cur.s === n.s && cur.f === n.f; g.setAttribute('class', 'n chord' + (on ? ' root' : '')); g.setAttribute('data-s', n.s); g.setAttribute('data-f', n.f); g.setAttribute('data-pc', 0); t.textContent = noteName(midi(n)); g.appendChild(t); host.appendChild(g); });
    if (lo === 99) { lo = 0; hi = 3; } if (rt.g3d) { rt.g3d.sync({ capo: 0 }); rt.g3d.focus(Math.max(0, lo - 1), Math.max(lo + 3, hi + 1)); }
  }
  function tab() {
    if (pn()) return '<div class="rt-keys">' + rt.ph[rt.phrase].map(function (k, j) { return '<span class="' + (j < rt.i ? 'ok' : j === rt.i ? 'now' : '') + '">' + noteName(midi(rt.notes[k])) + '</span>'; }).join('') + '</div>';
    var ph = rt.ph[rt.phrase], rows = ''; for (var s = 5; s >= 0; s--) rows += '<div class="rt-line"><b>' + 'EADGBe'[s] + '</b>' + ph.map(function (k, j) { var n = rt.notes[k]; return '<span class="' + (n.s === s ? (j < rt.i ? 'ok' : j === rt.i ? 'now' : 'on') : '') + '">' + (n.s === s ? n.f : '') + '</span>'; }).join('') + '</div>'; return rows;
  }
  function paintRiff() {
    var cur = rt.notes[rt.ph[rt.phrase][rt.i]], doneAll = rt.done, b = R.body;
    b.querySelector('#rtTab').innerHTML = tab(); b.querySelector('#rtDots').innerHTML = rt.ph.map(function (_, i) { return '<button type="button" class="btn sm' + (i === rt.phrase ? ' primary' : '') + (rt.clear[i] ? ' done' : '') + '" data-ph="' + i + '">' + (rt.clear[i] ? '✓ ' : '') + 'Part ' + (i + 1) + '</button>'; }).join('');
    b.querySelector('#rtBig').innerHTML = doneAll ? 'You have it' : cur ? '<b>' + noteName(midi(cur)) + '</b><span>' + where(cur) + '</span>' : '';
    b.querySelector('#rtMsg').textContent = doneAll ? 'Every note of every part, in order. Now play it in time: Follow along starts at a gentle speed.' : rt.wrong || (rt.mic ? 'Play this note. I will wait.' : 'Turn on Listen to me and I will move on when you play the right note, or step through with Next note.');
    b.querySelector('#rtMic').textContent = rt.mic ? 'Stop listening' : 'Listen to me'; b.querySelector('#rtMic').classList.toggle('on', rt.mic); board();
  }
  function advance(played) {
    var ph = rt.ph[rt.phrase], n = rt.notes[ph[rt.i]]; rt.wrong = ''; if (played && rt.g3d) rt.g3d.hit({ s: n.s, f: n.f }); rt.i++; rt.armed = false;
    if (rt.i >= ph.length) { rt.i = 0; rt.reps = (rt.reps || 0) + 1; if (played && rt.reps < 2) rt.wrong = 'Good. Once more, without stopping between the notes.'; else { rt.clear[rt.phrase] = 1; rt.reps = 0; if (rt.phrase + 1 < rt.ph.length) { rt.phrase++; rt.wrong = 'That part is yours. Here is the next one.'; } else { rt.done = true; if (window.OSBLog) window.OSBLog.act('riff'); } } }
    paintRiff();
  }
  function heard(f, now) {
    if (rt.done || performance.now() < rt.deaf) return; if (!f) { rt.hold = 0; rt.armed = true; return; }
    var m = 69 + 12 * Math.log2(f / 440), r = Math.round(m); if (Math.abs(m - r) > 0.4) return; if (r === rt.last) rt.hold++; else { rt.last = r; rt.hold = 1; rt.armed = true; } if (rt.hold !== 4 || !rt.armed) return;
    var n = rt.notes[rt.ph[rt.phrase][rt.i]], want = midi(n), d = r - want;
    if (d === 0) { rt.ok++; advance(true); return; } if (Math.abs(d) === 12) { rt.wrong = 'Right note, wrong octave. Look at which ' + (pn() ? 'key' : 'string') + ' is lit.'; paintRiff(); return; }
    rt.miss++; var fret = n.f + d; if (pn()) { rt.wrong = 'That was ' + noteName(r) + '. ' + (Math.abs(d) < 8 ? 'Go ' + (d > 0 ? 'left' : 'right') + ' ' + Math.abs(d) + ' key' + (Math.abs(d) > 1 ? 's' : '') + ', counting black ones.' : 'You want ' + noteName(want) + ', the lit key.'); paintRiff(); return; } rt.wrong = 'That was ' + noteName(r) + '. ' + (Math.abs(d) <= 4 && fret >= 0 ? 'Go ' + Math.abs(d) + ' fret' + (Math.abs(d) > 1 ? 's' : '') + (d > 0 ? ' lower, toward the headstock.' : ' higher, toward the body.') : 'You want the ' + STR[n.s] + ' string, ' + (n.f ? 'fret ' + n.f : 'open') + '.'); paintRiff();
  }
  function playPhrase() {
    var ph = rt.ph[rt.phrase], t0 = rt.notes[ph[0]].b, ms = 60000 / (rt.piece.bpm * 0.6); rt.deaf = performance.now() + (rt.notes[ph[ph.length - 1]].b - t0) * ms + 900;
    ph.forEach(function (k) { var n = rt.notes[k]; setTimeout(function () { if (!R.on) return; window.RiffLab.audition(n.s, n.f); if (rt.g3d) rt.g3d.hit({ s: n.s, f: n.f }); }, (n.b - t0) * ms); });
  }
  function micOff() { if (rt.mic) window.RiffLab.micRemove(heard); rt.mic = false; }
  function openRiff(piece) {
    if (!piece || !piece.notes.length) { A.toast('Add some notes to the riff first, or load one from the riff list.'); return; }
    if (!R) {
      R = P.sheet('rtView', 'Note by note', 'rt', function () { micOff(); if (rt.g3d) rt.g3d.pause(true); });
      R.body.innerHTML = '<div class="rt-parts" id="rtDots"></div><div class="rl-3d" id="rt3d"><canvas aria-label="3D guitar showing the next note"></canvas></div><div class="rt-now"><div id="rtBig" class="rt-big"></div><p id="rtMsg" role="status"></p></div><div class="rt-tab" id="rtTab"></div><div class="rt-ctl"><button class="btn primary" id="rtMic" type="button">Listen to me</button><button class="btn" id="rtHear" type="button">Hear this part</button><button class="btn" id="rtNext" type="button">Next note</button><button class="btn" id="rtTime" type="button">Follow along in time</button></div>';
      R.body.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; if (b.dataset.ph) { rt.phrase = +b.dataset.ph; rt.i = 0; rt.reps = 0; rt.done = false; rt.wrong = ''; paintRiff(); } else if (b.id === 'rtHear') playPhrase(); else if (b.id === 'rtNext') { if (!rt.done) advance(false); }
        else if (b.id === 'rtMic') { if (rt.mic) { micOff(); paintRiff(); } else window.RiffLab.micAdd(heard).then(function (ok) { rt.mic = !!ok; if (!R.on) micOff(); if (!ok) rt.wrong = 'The microphone is blocked. Allow it for this app in your browser or phone settings, then try again.'; paintRiff(); }); }
        else if (b.id === 'rtTime') { R.hide(); var q = rt.piece; window.FollowAlong.open({ title: q.title, sub: q.sub, bpm: Math.max(40, Math.round(q.bpm * 0.7)), notes: q.notes, beats: q.beats, loop: true }); } });
    }
    rt.piece = piece; rt.notes = piece.notes.slice().sort(function (a, b) { return a.b - b.b; }); rt.ph = phrases(rt.notes); rt.phrase = rt.i = rt.reps = 0; rt.clear = {}; rt.done = false; rt.wrong = ''; rt.deaf = 0; R.title(piece.title); R.show();
    if (!rt.svg) { rt.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); window.Inst.mount(document.getElementById('rt3d'), rt.svg, { listen: false, fit: 8, height: function (w) { return Math.max(170, Math.min(300, w * .4)); } }).then(function (m) { rt.g3d = m; board(); }).catch(function () { document.getElementById('rt3d').hidden = true; }); } else if (rt.g3d) { rt.g3d.pause(false); rt.g3d.resize(); }
    paintRiff();
  }
  document.addEventListener('osb:ready', function () { A = window.OSBApp; });
  window.Learn = { open: openLesson, riff: openRiff, changeTip: changeTip, study: study, _heard: heard, _rt: rt, _phrases: phrases };
})();
