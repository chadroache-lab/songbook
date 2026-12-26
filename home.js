/* Songs: the front page. Today's practice, one button to add a song, and every song with how far you have got.
   Each song is worked through in the same six steps, and what the coach hears you miss decides what comes next. */
(function () {
  'use strict';
  var A, P, STEPS = [
    ['learn', 'Learn', 'The chords and hard changes, slowly'], ['riffs', 'Riffs', 'Watch the notes, wait-for-me'], ['along', 'Play along', 'With the recording'],
    ['coach', 'Coach', 'Listens and tells you what to fix'], ['stage', 'Stage', 'Perform it, lights up'], ['record', 'Record', 'Keep a take, mix it']];
  function $(id) { return document.getElementById(id); }
  function get(id, k, d) { return A.store.get(id + ':' + k, d); }
  function doneOf(id) { var s = get(id, 'steps', {}) || {}, h = get(id, 'coach', []) || []; if (h.some(function (x) { return x.s >= 80; })) s.coach = s.coach || 1; return s; }
  function stepsOf(id) { return STEPS.filter(function (s) { return s[0] !== 'riffs' || A.tabs(id).length; }); }
  function nextOf(id) { var d = doneOf(id), l = stepsOf(id); return l.filter(function (s) { return !d[s[0]]; })[0] || null; }
  function did(step) { var k = A.sk('steps'), s = A.store.get(k, {}) || {}; if (s[step]) { s[step] = Date.now(); A.store.set(k, s); return; } s[step] = Date.now(); A.store.set(k, s); song(); }
  function why(id, st) {
    var h = get(id, 'coach', []) || [], l = h[h.length - 1];
    if (!st) return 'You have done every step. Keep it warm on stage, or push your coach score.';
    return { learn: 'Next: learn the chords and the hard changes.', riffs: 'Next: get the riff under your fingers.', along: 'Next: play it through with the recording.', coach: l ? 'Next: beat your coach score of ' + l.s + '. Reach 80 to move on.' : 'Next: let the coach hear you play it.', stage: 'Next: perform it.', record: 'Next: record a take you would play to someone.' }[st[0]];
  }
  function go(step) {
    if (step === 'learn') window.Learn.open(); else if (step === 'riffs') window.Lesson.open(A.tabs().length ? 0 : 'chords'); else if (step === 'along') { A.setView('play'); if (!A.pos().on) A.play({ from: 'all', loop: false }); }
    else if (step === 'coach') window.Coach.open(); else if (step === 'stage') window.Stage.open(); else window.Studio.open();
  }
  /* the step path on the song's own page */
  function song() { if (!A) A = window.OSBApp; if (!P) P = window.Pro;
    var host = $('plPath'); if (!host || !A.song()) return; var id = A.song().id, d = doneOf(id), nx = nextOf(id), has = A.tabs(id).length;
    host.innerHTML = STEPS.map(function (s, i) { var n = s[0] === 'riffs' && !has; return '<button class="st' + (d[s[0]] ? ' done' : '') + (nx && nx[0] === s[0] ? ' next' : '') + '" type="button" data-step="' + s[0] + '"><i aria-hidden="true">' + (d[s[0]] ? '✓' : i + 1) + '</i><b>' + s[1] + '</b><small>' + (n ? (window.Inst.is() ? 'See the chords on the keys' : 'See the chords on the neck') : s[2]) + '</small></button>'; }).join('');
    $('plWhy').textContent = why(id, nx); $('plEdit').textContent = 'Edit this song';
  }

  /* ---------- what to work on: fed by the coach ---------- */
  function learnFrom(r, id) {   // every coached run updates a running score for each chord, change and part
    var w = A.store.get('weak', {}) || {}, now = Date.now(); w.ch = w.ch || {}; w.mv = w.mv || {}; w.sec = w.sec || {};
    Object.keys(r.chords || {}).forEach(function (n) { var c = r.chords[n], q = w.ch[n], v = c.v / c.n; w.ch[n] = { v: q ? q.v * 0.5 + v * 0.5 : v, n: (q ? q.n : 0) + c.n, t: now, s: id }; });
    Object.keys(r.changes || {}).forEach(function (k) { var c = r.changes[k], l = c.l.slice().sort(function (a, b) { return a - b; }), m = l[l.length >> 1] || 0, q = w.mv[k]; w.mv[k] = { a: c.a, b: c.b, v: q ? q.v * 0.5 + m * 0.5 : m, n: (q ? q.n : 0) + l.length, t: now, s: id }; });
    var sc = null; Object.keys(r.secs || {}).forEach(function (k) { var x = r.secs[k], v = x.v / x.n; if (x.n > 1 && (!sc || v < sc.v)) sc = { si: +k, v: v }; }); if (sc && sc.v < 0.85) w.sec[id] = { si: sc.si, v: sc.v, t: now }; else delete w.sec[id];
    A.store.set('weak', w); if (r.score >= 80) did('coach'); song();
  }
  function has(id) { return A.songs().some(function (s) { return s.id === id; }); }
  function titleOf(id) { var s = A.songs().filter(function (x) { return x.id === id; })[0]; return s ? s.title : ''; }
  function current() { var id = A.song().id, set = A.set(); return !nextOf(id) && set.length ? set.filter(function (x) { return has(x) && nextOf(x); })[0] || id : id; }
  function plan() { if (!A) A = window.OSBApp; if (!P) P = window.Pro;   // about fifteen minutes: warm up, fix the weakest thing, then move a song forward
    var w = A.store.get('weak', {}) || {}, out = window.Inst.is() ? [] : [{ id: 'tune', label: 'Tune up', min: 1, act: 'tuner', need: 1, text: 'Every string, before anything else.' }], id = current(), nx, s;
    var mv = Object.keys(w.mv || {}).map(function (k) { return w.mv[k]; }).filter(function (m) { return m.v > 300 && has(m.s); }).sort(function (a, b) { return b.v - a.v; })[0], ch = Object.keys(w.ch || {}).map(function (k) { return Object.assign({ name: k }, w.ch[k]); }).filter(function (c) { return c.v < 0.8 && c.n > 1 && has(c.s); }).sort(function (a, b) { return a.v - b.v; })[0];
    if (ch) out.push({ id: 'wch', label: 'Fix ' + ch.name, min: 2, act: 'chord', need: 1, song: ch.s, arg: ch.name, text: 'The coach heard it cleanly ' + Math.round(ch.v * 100) + '% of the time.' });
    if (mv) out.push({ id: 'wmv', label: mv.a + ' to ' + mv.b, min: 3, act: 'changes', need: 1, song: mv.s, arg: mv.a + '|' + mv.b, text: 'This change has been landing about ' + (mv.v / 1000).toFixed(1) + ' seconds late.' }); else if (!ch) out.push({ id: 'changes', label: 'Chord change drill', min: 3, act: 'changes', need: 1, song: id, text: 'Two chords from ' + titleOf(id) + ', back and forth for a minute.' });
    var sid = Object.keys(w.sec || {}).filter(has).sort(function (a, b) { return w.sec[b].t - w.sec[a].t; })[0]; if (sid) { s = A.songs().filter(function (x) { return x.id === sid; })[0]; var sec = (s.sections || [])[w.sec[sid].si]; if (sec) out.push({ id: 'wsec', label: 'Loop the ' + sec.name + ' of ' + s.title, min: 4, act: 'loop', need: 1, song: sid, arg: w.sec[sid].si, text: 'Your weakest part last time, at ' + Math.round(w.sec[sid].v * 100) + '%. Starts at 75% speed.' }); }
    nx = nextOf(id); out.push({ id: 'step', label: titleOf(id) + ': ' + (nx ? nx[1].toLowerCase() : 'play it through'), min: 5, act: { learn: 'learn', riffs: 'riff', along: 'along', coach: 'coach', stage: 'along', record: 'take' }[nx ? nx[0] : 'along'], need: 1, song: id, arg: nx ? nx[0] : 'along', text: why(id, nx).replace(/^Next: (\w)/, function (_, c) { return c.toUpperCase(); }) });
    return out;
  }
  function start(it) {
    if (it.song && it.song !== A.song().id) A.setSong(it.song);
    if (it.id === 'tune') { A.setView('riffs'); var t = document.querySelector('#rl-tuner,#rl-tunego'); if (t) t.scrollIntoView({ block: 'center' }); } else if (it.id === 'wch') A.checkChord(it.arg); else if (it.id === 'wmv') { var p = it.arg.split('|'); A.drill(p[0], p[1]); } else if (it.id === 'changes') { var b = A.bars().map(function (x) { return A.shape(x.deg).name; }), a = b[0], c = b.filter(function (n) { return n !== a; })[0]; if (c) A.drill(a, c); else A.setView('prep'); }
    else if (it.id === 'wsec') { if (window.OSBLog) window.OSBLog.act('loop'); A.play({ from: it.arg, loop: true, speed: 0.75 }); } else { A.setView('play'); go(it.arg); }
  }

  /* ---------- the page ---------- */
  function show() { if (!A) A = window.OSBApp; if (!P) P = window.Pro;
    var host = $('view-songs'), pl = plan(), log = window.OSBLog ? window.OSBLog.today() : { a: {}, p: {} }, songs = A.songs(), set = A.set(), order = songs.slice().sort(function (a, b) { var x = set.indexOf(a.id), y = set.indexOf(b.id); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y); });
    var fin = pl.filter(function (p) { return (log.a[p.act] || 0) >= p.need || log.p[p.id]; }).length, cur = pl.filter(function (p) { return !((log.a[p.act] || 0) >= p.need || log.p[p.id]); })[0], stk = window.OSBLog ? window.OSBLog.streak() : 0;
    var mins = pl.reduce(function (t, p) { return t + ((log.a[p.act] || 0) >= p.need || log.p[p.id] ? 0 : p.min); }, 0);
    host.innerHTML = '<section class="block hm"><div class="hm-today"><div class="hm-h"><h1>' + (fin === pl.length ? 'All done today' : mins + ' minute' + (mins === 1 ? '' : 's') + ' today') + '</h1><span>' + (stk ? stk + '-day streak. ' : '') + (fin === pl.length ? 'Play anything you like.' : 'Do these before you play for fun.') + '</span></div><ol>' + pl.map(function (p, i) { var d = (log.a[p.act] || 0) >= p.need || log.p[p.id]; return '<li class="' + (d ? 'done' : '') + (p === cur ? ' now' : '') + '"><button type="button" data-plan="' + i + '"><i aria-hidden="true">' + (d ? '✓' : p.min) + '</i><span><b>' + A.esc(p.label) + '</b><small>' + A.esc(p.text) + '</small></span></button></li>'; }).join('') + '</ol></div>' +
      '<div class="hm-all"><div class="hm-h"><h2>Your songs</h2><button class="btn primary" type="button" id="hmAdd">Add a song</button></div><div class="hm-list">' + order.map(function (s) { var d = doneOf(s.id), l = stepsOf(s.id), n = l.filter(function (x) { return d[x[0]]; }).length, nx = nextOf(s.id), rdy = get(s.id, 'grid', null), h = get(s.id, 'coach', []) || [], best = h.reduce(function (m, x) { return Math.max(m, x.s); }, 0);
        return '<article class="hm-song' + (s.id === A.song().id ? ' on' : '') + '" data-id="' + A.esc(s.id) + '"><button type="button" class="hm-open" data-open="' + A.esc(s.id) + '"><b>' + A.esc(s.title) + '</b><span>' + A.esc(s.artist || '') + '</span></button><b class="hm-key">' + A.keyOf(s) + '</b><span class="hm-bpm">' + (s.bpm ? s.bpm + ' bpm' : '') + '</span><div class="hm-steps" aria-label="' + n + ' of ' + l.length + ' steps done">' + l.map(function (x) { return '<i class="' + (d[x[0]] ? 'done' : nx && nx[0] === x[0] ? 'next' : '') + '" title="' + x[1] + '"></i>'; }).join('') + '</div><small>' + (rdy || get(s.id, 'marks', []).length ? (nx ? 'Next: ' + nx[1] : 'Every step done') + (best ? ', best score ' + best : '') : 'Needs your recording') + '</small>' + (rdy || get(s.id, 'marks', []).length ? '' : '<button type="button" class="btn sm" data-setup="' + A.esc(s.id) + '">Add the recording</button>') + '</article>'; }).join('') + '</div></div></section>';
    host.querySelector('#hmAdd').onclick = function () { window.SongIn.open(); }; host.onclick = function (e) { var b = e.target.closest('button'); if (!b) return; var d = b.dataset; if (d.plan != null) start(pl[+d.plan]); else if (d.open) { A.setSong(d.open); A.setView('play'); } else if (d.setup) window.SongIn.open(d.setup); };
  }
  window.Home = { show: show, song: song, did: did, plan: plan, start: start, learnFrom: learnFrom };
  document.addEventListener('osb:ended', function () { var s = $('sgView'); did(s && !s.hidden ? 'stage' : 'along'); });
  document.addEventListener('osb:act', function (e) { if (e.detail === 'take') did('record'); });
  document.addEventListener('osb:ready', function () { A = window.OSBApp; P = window.Pro; song(); if ($('view-songs') && !$('view-songs').hidden) show(); $('plPath').addEventListener('click', function (e) { var b = e.target.closest('[data-step]'); if (b) go(b.dataset.step); }); });
})();
