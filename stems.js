/* Mute the guitar or the vocals. The recording is split once (splitter.js); after that the Hear menu swaps in a version
   with the chosen parts turned down, at the same position, so every tool that plays the recording follows. */
(function () {
  'use strict';
  var A, $ = function (i) { return document.getElementById(i); }, SR = 44100, S = 114688, K = 16384, H = S - K, BL = 64, job = null, cache = null, have = {};
  var MODES = [['full', 'Everything', 1, 1, 1], ['nog', 'No guitar', 1, 0, 1], ['lowg', 'Quiet guitar', 1, 0.25, 1], ['nov', 'No vocals', 1, 1, 0], ['none', 'No guitar or vocals', 1, 0, 0], ['gtr', 'Only the guitar', 0, 1, 0], ['voc', 'Only the vocals', 0, 0, 1]];
  function key(id) { return id + '#stems'; }
  function mode(id) { return A.store.get(id + ':hear', 'full') || 'full'; }
  function row(m) { return MODES.filter(function (x) { return x[0] === m; })[0] || MODES[0]; }
  /* ---------- storing: 8 bits a sample, each short block with its own scale ---------- */
  function hold(n) { return { d: new Int8Array(2 * n), s: new Uint8Array(2 * Math.ceil(n / BL)) }; }
  function put(h, n, at, L, R, from, len) {   // at is always a multiple of the block size
    var nb = Math.ceil(n / BL); [L, R].forEach(function (x, c) { for (var a = 0; a < len; a += BL) { var e = Math.min(a + BL, len), m = 1e-6, i; for (i = a; i < e; i++) { var v = Math.abs(x[from + i]); if (v > m) m = v; } var q = Math.max(0, Math.min(255, Math.floor(-8 * Math.log2(m / 2)))), g = 127 / (2 * Math.pow(2, -q / 8)); h.s[c * nb + (at + a) / BL] = q; for (i = a; i < e; i++) h.d[c * n + at + i] = Math.max(-127, Math.min(127, Math.round(x[from + i] * g))); } });
  }
  var SC = new Float32Array(256); for (var z = 0; z < 256; z++) SC[z] = 2 * Math.pow(2, -z / 8) / 127;
  function pcm(buf) {
    var Off = window.OfflineAudioContext || window.webkitOfflineAudioContext, C = new Off(2, 1, SR); return new Promise(function (ok, no) { var p = C.decodeAudioData(buf.slice(0), ok, no); if (p && p.catch) p.catch(no); }).then(function (b) { return [b.getChannelData(0), b.getChannelData(b.numberOfChannels > 1 ? 1 : 0)]; });
  }
  function mix(x, st, m) {   // a WAV file with the parts at the chosen levels
    var n = x[0].length, nb = Math.ceil(n / BL), o = new Int16Array(2 * n), r = row(m), full = r[2], kg = full ? r[3] - 1 : r[3], kv = full ? r[4] - 1 : r[4];
    for (var c = 0; c < 2; c++) { var s = x[c]; for (var i = 0; i < n; i++) { var b = c * nb + (i >> 6), j = c * n + i, v = full * s[i] + kg * st.g.d[j] * SC[st.g.s[b]] + kv * st.v.d[j] * SC[st.v.s[b]]; o[2 * i + c] = v > 1 ? 32767 : v < -1 ? -32767 : v * 32767; } }
    var h = new DataView(new ArrayBuffer(44)), w = function (p, t) { for (var i = 0; i < 4; i++) h.setUint8(p + i, t.charCodeAt(i)); }; w(0, 'RIFF'); h.setUint32(4, 36 + o.byteLength, true); w(8, 'WAVE'); w(12, 'fmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 2, true); h.setUint32(24, SR, true); h.setUint32(28, SR * 4, true); h.setUint16(32, 4, true); h.setUint16(34, 16, true); w(36, 'data'); h.setUint32(40, o.byteLength, true); return new Blob([h.buffer, o], { type: 'audio/wav' });
  }
  function good(st, t) { return !!(st && t && st.size === t.data.byteLength && st.g); }
  /* the recording to play for this song: the original, or the version the Hear menu asks for */
  function track(id, t) {
    if (!t || /#/.test(id)) return Promise.resolve(t);
    return A.track.get(key(id)).then(function (st) {
      if (st && !good(st, t)) { A.track.del(key(id)).catch(function () {}); st = null; } have[id] = st ? st.done >= st.n ? 2 : 1 : 0; paint();
      var m = mode(id); if (have[id] !== 2 || m === 'full') return t; if (cache && cache.id === id && cache.m === m && cache.size === st.size) return cache.t;
      return pcm(t.data).then(function (x) { if (x[0].length !== st.len) return t; var b = mix(x, st, m), r = { song: id, name: t.name, type: 'audio/wav', data: b, size: b.size }; cache = { id: id, m: m, size: st.size, t: r }; return r; });
    }).catch(function () { return t; });
  }
  function choose(m) { var id = A.song().id; A.store.set(id + ':hear', m); return A.track.get(id).then(function (t) { return track(id, t); }).then(function (t) { if (t && id === A.song().id && mode(id) === m) { A.swapTrack(t); document.dispatchEvent(new CustomEvent('osb:hear', { detail: { id: id, t: t } })); } paint(); }); }
  /* ---------- splitting ---------- */
  function start() {
    var id = A.song().id, j; if (job) return; A.askPersist && A.askPersist(); j = job = { id: id, name: A.song().title, p: 0, txt: 'Opening the recording', ws: [] }; paint(); A.wakeOn();
    A.track.get(id).then(function (t) {
      if (!t) throw new Error('none'); return Promise.all([pcm(t.data), A.track.get(key(id)), t]);
    }).then(function (r) {
      if (job !== j) return; var x = j.x = r[0], n = x[0].length, old = r[1], cnt = Math.max(1, Math.ceil((n - K) / H)), e = 0, i;
      j.st = good(old, r[2]) && old.len === n && old.n === cnt ? old : { song: key(id), size: r[2].data.byteLength, len: n, n: cnt, done: 0, g: hold(n), v: hold(n) };
      for (i = 0; i < n; i += 7) { var q = (x[0][i] + x[1][i]) / 2; e += q * q; } j.sd = Math.sqrt(e / Math.ceil(n / 7)) || 1;
      j.next = j.want = Math.max(0, j.st.done - 1); j.first = j.next; j.wait = {}; j.tail = null; j.saved = Date.now(); if (j.st.done >= cnt) return finish(j); boot(j, !!navigator.gpu);
    }).catch(function (e) { stop(j, e && e.message === 'none' ? 'Add a recording to this song first.' : 'I could not open that recording.'); });
  }
  function boot(j, gpu) {
    j.gpu = gpu; j.ws.forEach(function (w) { w.terminate(); }); j.next = j.want; j.wait = {}; j.t0 = 0; var n = gpu || j.solo ? 1 : (navigator.hardwareConcurrency || 2) >= 8 && (navigator.deviceMemory || 0) >= 8 ? 3 : 1; j.ws = [];
    var add = function () {
      var w = new Worker('splitter.js'); j.ws.push(w); w.onerror = function (e) { e.preventDefault(); bad(j, w, 'worker'); };
      w.onmessage = function (e) { var d = e.data; if (job !== j || j.ws.indexOf(w) < 0) return;
        if (d.say === 'load') { if (!j.t0) say(j, 0.12 * d.p, d.p < 1 ? 'Getting the splitter, ' + Math.round(d.p * 100) + '% (only the first time)' : 'Starting'); } else if (d.say === 'start') { if (!j.t0) say(j, 0.12, 'Starting'); } else if (d.say === 'fail') bad(j, w, d.why);
        else if (d.say === 'ready') { if (!j.t0) { j.t0 = performance.now(); j.c0 = j.want; say(j, 0.12, 'Splitting'); } feed(j, w); if (j.ws.length < n) add(); }
        else if (d.say === 'piece') { j.wait[d.i] = d; feed(j, w); take(j); } };
      w.postMessage({ op: 'init', gpu: gpu, base: new URL('vendor/split/', location.href).href });
    }; add();
  }
  function bad(j, w, why) {
    if (job !== j) return; if (j.gpu) { boot(j, false); return; } if (j.ws.length > 1) { j.solo = true; boot(j, false); return; }   // the processor, then a single worker, are the fallbacks
    stop(j, /download|fetch/i.test(why) ? 'The splitter could not be downloaded. Check your connection and try again.' : 'This device ran out of memory for the split. Try it on a computer.');
  }
  function feed(j, w) {
    if (j.next >= j.st.n || j.next > j.want + 6) { if (j.next < j.st.n) setTimeout(function () { if (job === j && j.ws.indexOf(w) >= 0) feed(j, w); }, 300); return; }
    var i = j.next++, x = new Float32Array(2 * S), a = i * H; for (var c = 0; c < 2; c++) { var s = j.x[c].subarray(a, a + S); for (var k = 0; k < s.length; k++) x[c * S + k] = s[k] / j.sd; } w.postMessage({ op: 'piece', i: i, x: x }, [x.buffer]);
  }
  function take(j) {
    var st = j.st, d; while ((d = j.wait[j.want])) {
      delete j.wait[j.want]; var i = j.want, a = i * H, last = i === st.n - 1, len = Math.min(last ? S : H, st.len - a), t = {};
      ['g', 'v'].forEach(function (q) { var y = d[q], k; for (k = 0; k < y.length; k++) y[k] *= j.sd; var L = y.subarray(0, S), R = y.subarray(S); if (j.tail) for (k = 0; k < K; k++) { var f = (k + 0.5) / K; L[k] = L[k] * f + j.tail[q][0][k] * (1 - f); R[k] = R[k] * f + j.tail[q][1][k] * (1 - f); }
        t[q] = [L.slice(H), R.slice(H)]; if (i >= st.done) put(st[q], st.len, a, L, R, 0, len); });
      j.tail = t; j.want++; if (j.want > st.done) st.done = j.want;
      if (last) { finish(j); return; }
      var el = (performance.now() - j.t0) / 1000, left = el / Math.max(1, j.want - j.c0) * (st.n - j.want); say(j, 0.12 + 0.86 * j.want / st.n, 'Splitting, ' + (left > 90 ? 'about ' + Math.round(left / 60) + ' minutes left' : left > 15 ? 'about ' + Math.round(left / 10) * 10 + ' seconds left' : 'nearly done'));
      if (Date.now() - j.saved > 45000) { j.saved = Date.now(); A.track.put(st).catch(function () {}); }
    }
  }
  function end(j) { j.ws.forEach(function (w) { w.terminate(); }); j.ws = []; if (job === j) { job = null; A.wakeOff(); } }
  function finish(j) {
    say(j, 0.99, 'Saving'); A.track.put(j.st).then(function () { end(j); have[j.id] = 2; if (j.id === A.song().id) { var m = mode(j.id); choose(m === 'full' ? 'nog' : m).then(function () { A.toast('Done. The guitar is muted. Use the Hear menu to change it.'); }); } else A.toast(j.name + ' is split. Open it and use the Hear menu.'); paint(); }).catch(function () { stop(j, 'There is no room left on this device to save the split.'); });
  }
  function stop(j, msg) { var st = j.st; end(j); if (st && st.done && st.done < st.n) { have[j.id] = 1; A.track.put(st).catch(function () {}); } if (msg) A.toast(msg); paint(); }
  function say(j, p, t) { j.p = p; j.txt = t; paint(); }
  /* ---------- the controls ---------- */
  function options(sel, id) { sel.innerHTML = MODES.map(function (m) { return '<option value="' + m[0] + '">' + m[1] + '</option>'; }).join(''); sel.value = mode(id); }
  function paint() {
    var box = $('plHear'); if (!box || !A) return; var id = A.song().id, file = A.hasFile(), h = have[id], mine = job && job.id === id; box.hidden = !file && !mine; if (box.hidden) return;
    $('plHearF').hidden = h !== 2; if (h === 2) options($('plHearS'), id);
    $('plSplit').hidden = h === 2 || !!job; $('plSplit').textContent = h === 1 ? 'Carry on splitting' : 'Mute the guitar or vocals';
    $('plSplitN').hidden = h === 2 || !!job; $('plSplitW').hidden = !job || h === 2 && !mine; if (job) { $('plSplitB').style.width = Math.round(job.p * 100) + '%'; $('plSplitT').textContent = (mine ? '' : job.name + ': ') + job.txt; }
  }
  function lesson(id) { var f = $('lsHearF'); if (!f) return; var show = !!id && have[id] === 2; f.hidden = !show; if (show) options($('lsHear'), id); }
  window.Stems = { track: track, choose: choose, start: start, lesson: lesson, paint: paint, has: function (id) { return have[id] === 2; }, drop: function (id) { have[id] = 0; if (job && job.id === id) { var j = job; j.st = null; end(j); } A.track.del(key(id)).catch(function () {}); A.store.set(id + ':hear', null); paint(); }, _mix: mix, _job: function () { return job; } };
  document.addEventListener('osb:ready', function () {
    A = window.OSBApp; $('plSplit').addEventListener('click', start); $('plSplitX').addEventListener('click', function () { if (job) stop(job, 'Stopped. It will carry on from here next time.'); }); $('plHearS').addEventListener('change', function () { var s = this; s.disabled = true; choose(s.value).then(function () { s.disabled = false; }, function () { s.disabled = false; }); }); paint();
  });
})();
