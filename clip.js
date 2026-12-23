/* A video of someone playing, turned into tab: the sound says which notes, the fretting hand says where on the neck.
   Everything runs on this device. tabscribe.js does the reading; this file handles the picture, phrases and saving out. */
(function () {
  'use strict';
  var A, W = null, WID = 0, WCB = {}, NM = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], OPEN = [40, 45, 50, 55, 59, 64];
  function isVideo(f) { return /^video\//.test(f.type || '') || /\.(mp4|mov|m4v|webm|mkv|avi|3gp)$/i.test(f.name || ''); }
  function ask(op, d, say, move) {
    if (!W) { W = new Worker('tabscribe.js'); W.onmessage = function (e) { var c = WCB[e.data.id]; if (!c) return; if (e.data.p != null) { if (c.say) c.say(e.data.p, e.data.say); return; } delete WCB[e.data.id]; if (e.data.err) c.no(new Error(e.data.err)); else c.ok(e.data.r); }; W.onerror = function () { var l = WCB; WCB = {}; W = null; Object.keys(l).forEach(function (k) { l[k].no(new Error('worker')); }); }; }
    return new Promise(function (ok, no) { var id = ++WID; WCB[id] = { ok: ok, no: no, say: say }; W.postMessage(Object.assign({ id: id, op: op }, d), move || []); });
  }
  function wait(el, ev, ms) { return new Promise(function (ok) { var t = setTimeout(end, ms); function end() { clearTimeout(t); el.removeEventListener(ev, end); el.removeEventListener('error', end); ok(); } el.addEventListener(ev, end); el.addEventListener('error', end); }); }
  function player(url) { var v = document.createElement('video'); v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.src = url; return v; }

  /* the sound of a video, at 22050 Hz. Some phones cannot open a video's sound directly, so it is played and listened to instead */
  function sound(buf, blob, say) {
    return window.SongIn.samples(buf).catch(function () {
      var C = A.ctx(), url = URL.createObjectURL(blob), v = player(url), out = [], n = 0, src, sp; A.audioSession('playback');
      return wait(v, 'loadedmetadata', 8000).then(function () {
        if (!v.duration || !isFinite(v.duration)) throw new Error('open'); src = C.createMediaElementSource(v); sp = C.createScriptProcessor(4096, 2, 1); src.connect(sp); sp.connect(C.destination);
        sp.onaudioprocess = function (e) { if (v.paused) return; var a = e.inputBuffer.getChannelData(0), b = e.inputBuffer.numberOfChannels > 1 ? e.inputBuffer.getChannelData(1) : a, m = new Float32Array(a.length); for (var i = 0; i < m.length; i++) m[i] = (a[i] + b[i]) / 2; out.push(m); n += m.length; if (say) say(v.currentTime / v.duration); };
        return v.play().then(function () { return wait(v, 'ended', v.duration * 1000 + 5000); });
      }).then(function () {
        sp.disconnect(); src.disconnect(); URL.revokeObjectURL(url); var x = new Float32Array(n), k = 0; out.forEach(function (m) { x.set(m, k); k += m.length; }); var O = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, Math.ceil(n * 22050 / C.sampleRate), 22050), b = O.createBuffer(1, n, C.sampleRate), s = O.createBufferSource(); b.getChannelData(0).set(x); s.buffer = b; s.connect(O.destination); s.start(); return O.startRendering();
      }).then(function (r) { return r.getChannelData(0); });
    });
  }

  /* ---------- watching the hands ---------- */
  /* Looks for two hands in the frame now showing. Hands are often small in the picture, so once found it zooms in on
     the part of the frame that holds them, and until then it also tries each side on its own. */
  function finder(h, v) {
    var W = v.videoWidth, H = v.videoHeight, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), box = null, miss = 0, n = 0;
    function see(x, y, w, k) {
      x = Math.max(0, x); y = Math.max(0, y); w = Math.min(w, W - x); k = Math.min(k, H - y); var s = Math.min(2.5, 720 / Math.max(w, k)); c.width = Math.round(w * s); c.height = Math.round(k * s); g.drawImage(v, x, y, w, k, 0, 0, c.width, c.height);
      return (h.detect(c).landmarks || []).map(function (q) { var P = function (i) { return { x: (x + q[i].x * w) / H, y: (y + q[i].y * k) / H }; }, xs = q.map(function (p) { return x + p.x * w; }), ys = q.map(function (p) { return y + p.y * k; }); return { i: P(8), k: P(5), w: P(0), m: P(9), b: [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)] }; });
    }
    function add(L, M) { M.forEach(function (q) { var sz = Math.hypot(q.w.x - q.m.x, q.w.y - q.m.y); if (!L.some(function (r) { return Math.hypot(r.m.x - q.m.x, r.m.y - q.m.y) < sz * 1.1; })) L.push(q); }); return L; }
    return function () {
      n++; var L = box ? see(box[0], box[1], box[2], box[3]) : []; if (L.length < 2) { L = add(L, see(0, 0, W, H)); if (L.length < 2 && (miss < 5 || n % 10 === 0)) { var wide = W >= H, p = (wide ? W : H) * 0.6, o = (wide ? W : H) - p; [0, o].forEach(function (z) { if (L.length < 2) add(L, wide ? see(z, 0, p, H) : see(0, z, W, p)); }); } }
      if (L.length > 1) { miss = 0; L = L.slice(0, 2); var a = Math.min(L[0].b[0], L[1].b[0]), b = Math.min(L[0].b[1], L[1].b[1]), d = Math.max(L[0].b[2], L[1].b[2]), e = Math.max(L[0].b[3], L[1].b[3]), px = (d - a) * 0.25 + 20, py = (e - b) * 0.35 + 20; box = [a - px, b - py, d - a + 2 * px, e - b + 2 * py]; } else { miss++; if (miss > 2) box = null; }
      return L;
    };
  }
  function watch(blob, say, gone) {
    var url = URL.createObjectURL(blob), v = player(url), fr = [], dur = 0; v.muted = true;
    return wait(v, 'loadeddata', 10000).then(function () {
      if (!v.videoWidth) return null; dur = v.duration; return window.Coach.tracker(true).then(function (h) {
        var step = Math.max(0.25, dur / 240), t = step / 2, bad = 0, look = finder(h, v), began = performance.now();
        function one() {
          if (gone && gone()) return null; if (t >= dur - 0.02 || bad > 12) return fr; var p = wait(v, 'seeked', 2500); v.currentTime = t;
          return p.then(function () { if (Math.abs(v.currentTime - t) > 0.4) bad++; else { fr.push({ t: v.currentTime, hands: look() }); } t += step; if (say) { var left = (performance.now() - began) / t * (dur - t) / 1000; say(t / dur, left > 8 ? 'Watching the fretting hand, about ' + Math.round(left / 5) * 5 + ' seconds left' : 'Watching the fretting hand'); } return one(); });
        }
        return one();
      });
    }).then(function (r) { URL.revokeObjectURL(url); return r; }, function (e) { URL.revokeObjectURL(url); throw e; });
  }
  function med(a) { a = a.slice().sort(function (x, y) { return x - y; }); return a[a.length >> 1] || 0; }
  function along(fr) {   // each way of reading the picture: which hand frets, and how far along the neck it is over time
    var T = [[], []], prev = [null, null], d = function (a, b) { return Math.hypot(a.x - b.x, a.y - b.y); };
    fr.forEach(function (f) {
      var h = f.hands.slice(0, 2); if (!h.length) return; if (!prev[0]) { if (h.length < 2) return; h.sort(function (a, b) { return a.w.x - b.w.x; }); }
      if (h.length === 2) { if (prev[0] && d(h[0].w, prev[0]) + d(h[1].w, prev[1]) > d(h[1].w, prev[0]) + d(h[0].w, prev[1])) h.reverse(); T[0].push({ t: f.t, h: h[0] }); T[1].push({ t: f.t, h: h[1] }); prev = [h[0].w, h[1].w]; }
      else { var k = d(h[0].w, prev[0]) < d(h[0].w, prev[1]) ? 0 : 1; T[k].push({ t: f.t, h: h[0] }); prev[k] = h[0].w; }
    });
    var span = function (q) { return Math.hypot(q.h.w.x - q.h.m.x, q.h.w.y - q.h.m.y); }, big = function (L) { var a = L.map(span).sort(function (x, y) { return x - y; }); return a[Math.floor(a.length * 0.75)] || 0; }, s0 = big(T[0]), s1 = big(T[1]), like = s0 && s1 && Math.max(s0, s1) / Math.min(s0, s1) < 1.7;
    var P = function (q) { return { x: (q.h.i.x + q.h.k.x) / 2, y: (q.h.i.y + q.h.k.y) / 2 }; }, need = Math.max(6, fr.length * 0.25);
    if (like && T[0].length >= need && T[1].length >= need) return [0, 1].map(function (f) {   // measured from the picking hand, so a guitar that sways does not matter
      var F = T[f], K = T[1 - f], at = function (t) { var n = K.filter(function (q) { return Math.abs(q.t - t) < 1.2; }); if (n.length < 3) n = K; return { x: med(n.map(function (q) { return q.h.k.x; })), y: med(n.map(function (q) { return q.h.k.y; })) }; }, v = F.map(function (q) { var a = P(q), b = at(q.t); return { t: q.t, x: a.x - b.x, y: a.y - b.y }; }), mx = med(v.map(function (q) { return q.x; })), my = med(v.map(function (q) { return q.y; })), l = Math.hypot(mx, my) || 1;
      return { hand: v.map(function (q) { return { t: r3(q.t), u: r3((q.x * mx + q.y * my) / l) }; }), pick: 0, size: r3(Math.max(s0, s1)) };
    });
    var one = []; fr.forEach(function (f) { var h = f.hands.slice().sort(function (a, b) { return span({ h: b }) - span({ h: a }); })[0]; if (h) one.push({ t: f.t, h: h }); }); if (one.length < need) return [];   // a close-up of the fretting hand alone: it moves along the neck, so its longest direction is the neck
    var X = one.map(P), cx = med(X.map(function (p) { return p.x; })), cy = med(X.map(function (p) { return p.y; })), a = 0, b = 0, c = 0; X.forEach(function (p) { a += (p.x - cx) * (p.x - cx); b += (p.x - cx) * (p.y - cy); c += (p.y - cy) * (p.y - cy); }); var th = 0.5 * Math.atan2(2 * b, a - c);
    return [{ hand: one.map(function (q, i) { return { t: r3(q.t), u: r3((X[i].x - cx) * Math.cos(th) + (X[i].y - cy) * Math.sin(th)) }; }), pick: null, size: r3(big(one)) }];
  }
  function r3(v) { return Math.round(v * 1000) / 1000; }

  /* the whole job. Resolves to {notes, hand, pick, tuning, seen} */
  function read(buf, blob, say, gone) {
    var res; return sound(buf, blob, function (p) { say(0.02 + p * 0.1, 'Listening to the video'); }).then(function (x) {
      if (gone && gone()) return null; res = { x: x.slice(0), dur: x.length / 22050 }; return ask('read', { x: x, base: 'vendor/notes/', o: { lo: 37 } }, function (p, t) { say(0.12 + p * 0.45, t); }, [x.buffer]);
    }).then(function (r) {
      if (!r) return null; if (r.notes.length < 3) throw new Error('nonotes'); res.tuning = r.low; res.notes = r.notes; say(0.58, 'Getting ready to watch the hands');
      return (isVideo(blob) ? watch(blob, function (p, t) { say(0.6 + p * 0.34, t); }, gone) : Promise.resolve(null)).catch(function () { res.handErr = true; return null; }).then(function (fr) {
        var H = fr ? along(fr) : [], best = null; return H.reduce(function (p, h) { return p.then(function () { return ask('place', { o: Object.assign({ lo: 37 }, h, setup(res.tuning)) }); }).then(function (q) { if (q.hand && (!best || q.hand.cost < best.r.hand.cost)) best = { r: q, h: h }; }); }, Promise.resolve()).then(function () { if (best) { res.notes = best.r.notes; res.hand = best.h.hand; res.pick = best.h.pick; res.size = best.h.size; } res.seen = !!best; return res; });
      });
    });
  }
  function setup(v) { v = String(v || 0); return v === 'd' ? { tuning: [38, 45, 50, 55, 59, 64], capo: 0 } : { tuning: OPEN, capo: +v }; }
  function replace(tab) {   // work the fingering out again, after a fix or a change of tuning
    var N = tab.notes.map(function (n) { return Object.assign({ a: 0.5 }, n); }); return root().lite(root().finger(N, Object.assign({ hand: tab.hand, pick: tab.pick, size: tab.size }, setup(tab.tuning))));
  }
  function root() { return window.TabScribe; }
  function places(n, tab) { var s = setup(tab.tuning), o = []; for (var i = 0; i < 6; i++) { var f = n.m - s.tuning[i] - s.capo; if (f >= 0 && f <= 20) o.push({ s: i, f: f }); } return o; }

  /* ---------- making sense of it ---------- */
  var SC = [['major', [0, 2, 4, 5, 7, 9, 11]], ['minor', [0, 2, 3, 5, 7, 8, 10]], ['minor pentatonic', [0, 3, 5, 7, 10]], ['major pentatonic', [0, 2, 4, 7, 9]], ['blues', [0, 3, 5, 6, 7, 10]], ['Mixolydian', [0, 2, 4, 5, 7, 9, 10]], ['Dorian', [0, 2, 3, 5, 7, 9, 10]]];
  function scale(N, few) {
    var h = new Array(12).fill(0), tot = 0, i; N.forEach(function (n) { var w = Math.min(1, 0.2 + n.d); h[n.m % 12] += w; tot += w; if (n.bend) { h[(n.m + n.bend) % 12] += w; tot += w; } }); if (!tot || N.length < (few || 5)) return null; var best = null, first = N[0].m % 12, last = N[N.length - 1].m % 12;
    SC.forEach(function (s) { for (i = 0; i < 12; i++) { var inn = 0; s[1].forEach(function (k) { inn += h[(i + k) % 12]; }); var v = inn / tot - s[1].length * 0.022 + 0.3 * h[i] / tot + (last === i ? 0.06 : 0) + (first === i ? 0.03 : 0) + 0.08 * h[(i + 7) % 12] / tot; if (!best || v > best.v) best = { v: v, pc: i, name: s[0], fit: inn / tot }; } }); return best.fit > 0.85 ? best : null;
  }
  function keyOf(N) { var h = new Array(12).fill(0), M = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], m = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17], b = null; N.forEach(function (n) { h[n.m % 12] += Math.min(1, n.d) + 0.1; }); [M, m].forEach(function (p, q) { var pm = p.reduce(function (a, c) { return a + c; }) / 12, hm = h.reduce(function (a, c) { return a + c; }) / 12; for (var k = 0; k < 12; k++) { var s = 0, x = 0, y = 0; for (var i = 0; i < 12; i++) { var u = p[i] - pm, v = h[(i + k) % 12] - hm; s += u * v; x += u * u; y += v * v; } s /= Math.sqrt(x * y) || 1; if (!b || s > b.v) b = { v: s, tonic: k, minor: !!q }; } }); return b; }
  function chord(ms) {
    if (ms.length < 2) return ''; var p = {}, low = Math.min.apply(null, ms) % 12; ms.forEach(function (m) { p[m % 12] = 1; }); var k = Object.keys(p).map(Number), best = '', bv = 0; if (k.length === 2) { var iv = (k[1] - k[0] + 12) % 12, r = iv === 7 ? k[0] : iv === 5 ? k[1] : -1; return r === low ? NM[r] + '5' : ''; } if (ms.length < 3) return '';
    [['', [0, 4, 7]], ['m', [0, 3, 7]], ['7', [0, 4, 7, 10]], ['m7', [0, 3, 7, 10]], ['maj7', [0, 4, 7, 11]], ['sus4', [0, 5, 7]], ['sus2', [0, 2, 7]], ['add9', [0, 2, 4, 7]], ['7', [0, 4, 10]], ['m7', [0, 3, 10]], ['maj7', [0, 4, 11]], ['dim', [0, 3, 6]]].forEach(function (c) { for (var i = 0; i < 12; i++) { var hit = c[1].filter(function (x) { return p[(x + i) % 12]; }).length, v = hit / c[1].length + hit / k.length + (i === low ? 0.25 : 0) - c[1].length * 0.01; if (v > bv && hit === c[1].length && hit >= k.length - 1) { bv = v; best = NM[i] + c[0]; } } }); return best;
  }
  function phrases(ev) {   // cut where the playing breathes, and never let one run past about seven seconds
    var out = [], a = 0, i, end = function (e) { return Math.max.apply(null, e.n.map(function (n) { return e.t + n.d; })); };
    for (i = 1; i < ev.length; i++) { var on = ev[i].t - ev[i - 1].t, rest = ev[i].t - end(ev[i - 1]), len = ev[i].t - ev[a].t, n = i - a; if ((n > 3 && (rest > 0.3 || on > 1.1)) || on > 2 || (len > 7 && n > 5 && on > 0.25) || len > 10) { out.push([a, i - 1]); a = i; } } out.push([a, ev.length - 1]);
    if (out.length > 1 && out[out.length - 1][1] - out[out.length - 1][0] < 2) { var z = out.pop(); out[out.length - 1][1] = z[1]; } return out;
  }
  function about(N) {   // one line on how a phrase is played
    var s = scale(N), f = N.filter(function (n) { return n.f; }).map(function (n) { return n.f; }).sort(function (a, b) { return a - b; }), o = [], c = function (n, w) { if (n) o.push(n + ' ' + w + (n > 1 ? 's' : '')); }, k = function (x) { return N.filter(function (n) { return n.k === x; }).length; };
    if (s) o.push(NM[s.pc] + ' ' + s.name); if (f.length) o.push(f[0] === f[f.length - 1] ? 'fret ' + f[0] : 'frets ' + f[0] + ' to ' + f[f.length - 1]); c(N.filter(function (n) { return n.bend; }).length, 'bend'); c(k('/'), 'slide'); c(k('h'), 'hammer-on'); c(k('p'), 'pull-off'); if (N.some(function (n) { return n.vib; })) o.push('vibrato'); return o.join(', ');
  }

  /* ---------- saving out ---------- */
  function tuneName(v) { v = String(v || 0); return { d: 'Drop D tuning', '-1': 'Tuned down a half step', '-2': 'Tuned down a whole step', 0: 'Standard tuning' }[v] || 'Capo on fret ' + v; }
  function text(tab, title, d) {
    var L = ['E', 'A', 'D', 'G', 'B', 'e'], c = function (t) { return Math.floor(t / 60) + ':' + ('0' + Math.floor(t % 60)).slice(-2); }, out = [title, tuneName(tab.tuning) + '. Estimated from a video, so check it by ear.', 'h hammer-on, p pull-off, / slide, b bend, ~ vibrato', ''];
    d.parts.forEach(function (p, i) {
      var E = d.ev.slice(p.a, p.b + 1), N = [].concat.apply([], E.map(function (e) { return e.n; })), rows = L.map(function () { return ''; }), t0 = E[0].t, len = 0, names = ''; out.push('Phrase ' + (i + 1) + ', ' + c(t0) + '. ' + about(N));
      E.forEach(function (e) { var at = Math.max(len + 1, Math.round((e.t - t0) * 8)); rows = rows.map(function (r) { return r + '-'.repeat(at - r.length); }); if (e.name) names = names.padEnd(at + 2) + e.name + ' '; e.n.forEach(function (n) { rows[n.s] += (n.k || '') + n.f + (n.bend ? 'b' + (n.f + n.bend) : '') + (n.vib ? '~' : ''); }); len = Math.max.apply(null, rows.map(function (r) { return r.length; })); rows = rows.map(function (r) { return r + '-'.repeat(len - r.length); }); });
      for (var k = 0; k < len + 1; k += 72) { if (names.slice(k, k + 72).trim()) out.push('  ' + names.slice(k, k + 72)); for (var s = 5; s >= 0; s--) out.push(L[s] + '|' + (rows[s] + '-').slice(k, k + 72) + '|'); out.push(''); }
    }); return out.join('\n');
  }
  function midi(tab) {   // a track with one channel per string, thinnest first, bends as pitch bend over an octave
    var ev = [], tk = function (t) { return Math.max(0, Math.round(t * 960)); }; for (var c = 0; c < 6; c++) [[101, 0], [100, 0], [6, 12], [38, 0]].forEach(function (x, i) { ev.push([0, i - 9, 0xb0 | c, x[0], x[1]]); }), ev.push([0, -4, 0xc0 | c, 27]);
    tab.notes.forEach(function (n) { var ch = 5 - n.s, a = tk(n.t), z = Math.max(a + 30, tk(n.t + n.d)), pb = function (t, s) { var v = Math.max(0, Math.min(16383, Math.round(8192 + s / 12 * 8191))); ev.push([t, 1, 0xe0 | ch, v & 127, v >> 7]); }; pb(a, 0); ev.push([a, 2, 0x90 | ch, n.m, Math.round(50 + 70 * Math.min(1, n.a || 0.5))]); if (n.bend) for (var i = 1; i <= 8; i++) pb(Math.round(a + (z - a) * 0.4 * i / 8), n.bend * i / 8); ev.push([z, 0, 0x80 | ch, n.m, 0]); });
    ev.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }); var b = [0, 0xff, 0x51, 3, 7, 0xa1, 0x20], at = 0; ev.forEach(function (e) { var d = e[0] - at, v = [d & 127]; at = e[0]; while ((d >>= 7)) v.unshift((d & 127) | 128); b = b.concat(v, e.slice(2)); }); b.push(0, 0xff, 0x2f, 0);
    var n = b.length; return new Uint8Array([77, 84, 104, 100, 0, 0, 0, 6, 0, 0, 0, 1, 1, 0xe0, 77, 84, 114, 107, n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255].concat(b));
  }
  function save(name, data, type) { var u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: type })), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 20000); }
  function pack(r, name, clip) { var t = { name: name, notes: r.notes, tuning: r.tuning || 0 }; if (r.hand) { t.hand = r.hand; t.pick = r.pick; t.size = r.size; } if (clip) t.clip = clip; return t; }

  window.Clip = { isVideo: isVideo, read: read, along: along, replace: replace, places: places, phrases: phrases, about: about, chord: chord, scale: scale, keyOf: keyOf, text: text, midi: midi, save: save, pack: pack, setup: setup, tuneName: tuneName };
  document.addEventListener('osb:ready', function () { A = window.OSBApp; });
})();
