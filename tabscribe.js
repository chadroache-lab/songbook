/* Writes guitar tab from sound, on this device. The notes are read by Spotify's Basic Pitch model (Apache 2.0, in
   vendor/notes); this file turns them into something a guitarist can play: which string and fret each note is on
   (following the picture of the fretting hand when there is one), and where notes are slid, bent, hammered or pulled. */
(function (root) {
  'use strict';
  var SR = 22050, HOP = 256, WIN = SR * 2 - HOP, OV = 30, FPS = SR / HOP, tf = null, model = null, OPEN = [40, 45, 50, 55, 59, 64];

  /* ---------- the note model ---------- */
  function load(base) {
    if (model) return Promise.resolve(model);
    if (!root.tf) root.importScripts(base + 'tf.min.js', base + 'tf-backend-wasm.min.js'); tf = root.tf;
    tf.wasm.setWasmPaths(base);
    return tf.setBackend('wasm').catch(function () { return false; }).then(function (ok) { return ok ? ok : tf.setBackend('cpu'); }).then(function () { return tf.ready(); }).then(function () { return tf.loadGraphModel(base + 'model.json'); }).then(function (m) { model = m; return m; });
  }
  function run(x, say) {   // x: mono at 22050 Hz. Returns note, onset and fine-pitch strengths for every frame
    var step = WIN - OV * HOP, pad = OV * HOP / 2, n = Math.ceil((x.length + pad) / step), F = Math.floor(x.length / HOP), out = { n: F, note: new Float32Array(F * 88), on: new Float32Array(F * 88), pc: new Float32Array(F * 264) }, i = 0;
    function one() {
      if (i >= n) return Promise.resolve(out);
      var w = new Float32Array(WIN), a = i * step - pad; for (var k = 0; k < WIN; k++) { var j = a + k; if (j >= 0 && j < x.length) w[k] = x[j]; }
      var t = tf.tensor3d(w, [1, WIN, 1]), r = model.execute(t, ['Identity_1', 'Identity_2', 'Identity']);
      return Promise.all(r.map(function (q) { return q.data(); })).then(function (d) {
        var rows = r[0].shape[1], f0 = Math.round((i * step) / HOP); t.dispose(); r.forEach(function (q) { q.dispose(); });
        for (var f = OV / 2; f < rows - OV / 2; f++) { var g = f0 + f - OV / 2; if (g >= F) break; out.note.set(d[0].subarray(f * 88, f * 88 + 88), g * 88); out.on.set(d[1].subarray(f * 88, f * 88 + 88), g * 88); out.pc.set(d[2].subarray(f * 264, f * 264 + 264), g * 264); }
        i++; if (say) say(i / n); return one();
      });
    }
    return one();
  }

  /* ---------- strengths to notes ---------- */
  function notes(R, o) {
    o = o || {}; var T = R.n, lo = (o.lo || 40) - 21, hi = (o.hi || 88) - 21, ot = o.onset || 0.6, ft = o.frame || 0.3, minL = o.min || 6, tol = 11, i, p, on = new Float32Array(R.on), mxO = 0, mxD = 0, D = new Float32Array(T * 88);
    for (i = 0; i < on.length; i++) if (on[i] > mxO) mxO = on[i];
    for (i = 2; i < T; i++) for (p = lo; p <= hi; p++) { var v = Math.max(0, Math.min(R.note[i * 88 + p] - R.note[(i - 1) * 88 + p], R.note[i * 88 + p] - R.note[(i - 2) * 88 + p])); D[i * 88 + p] = v; if (v > mxD) mxD = v; }
    for (i = 0; i < on.length; i++) on[i] = Math.max(on[i], mxD ? D[i] * mxO / mxD : 0);
    var E = new Float32Array(R.note), st = [], out = []; for (i = 1; i < T - 1; i++) for (p = lo; p <= hi; p++) { var q = on[i * 88 + p]; if (q >= ot && q > on[(i - 1) * 88 + p] && q >= on[(i + 1) * 88 + p]) st.push([i, p, q]); }
    st.reverse(); st.forEach(function (s) {
      var a = s[0], p = s[1], i = a + 1, k = 0; while (i < T - 1 && k < tol) { if (E[i * 88 + p] < ft) k++; else k = 0; i++; } i -= k; if (i - a < minL) return;
      var amp = 0; for (var f = a; f < i; f++) { amp += R.note[f * 88 + p]; E[f * 88 + p] = 0; if (p > 0) E[f * 88 + p - 1] = 0; if (p < 87) E[f * 88 + p + 1] = 0; }
      out.push({ t: a / FPS, d: (i - a) / FPS, m: p + 21, a: amp / (i - a), o: R.on[a * 88 + p], i: a, z: i });
    });
    out.sort(function (a, b) { return a.t - b.t || a.m - b.m; });
    // overtones: an octave, twelfth or two octaves above a much stronger note that starts with it is not another string
    return out.filter(function (n) { return !out.some(function (b) { var iv = n.m - b.m; return (iv === 12 || iv === 19 || iv === 24 || iv === 28) && Math.abs(b.t - n.t) < 0.05 && b.a > n.a * (o.harm || 1.45); }); });
  }
  function glide(R, n) {   // the pitch of a note as it sounds, in semitones from where it is written
    var out = []; for (var f = n.i; f < n.z; f++) { var b0 = (n.m - 21) * 3, best = 0, at = 0; for (var k = -4; k <= 10; k++) { var b = b0 + k; if (b < 0 || b > 263) continue; var v = R.pc[f * 264 + b]; if (v > best) { best = v; at = k; } } if (best > 0.15) { var l = R.pc[f * 264 + b0 + at - 1] || 0, r = R.pc[f * 264 + b0 + at + 1] || 0, den = l - 2 * best + r; out.push((at + (den ? 0.5 * (l - r) / den : 0)) / 3 - 1 / 3 * 0); } else out.push(null); } return out;
  }
  function moves(R, N) {   // notes that were not picked: joined to the one before as a hammer-on, pull-off, slide or bend
    N.forEach(function (n) { n.g = glide(R, n); }); var out = [];
    N.forEach(function (n, i) {
      var p = null; for (var j = out.length - 1; j >= 0 && j > out.length - 5; j--) { var q = out[j], gap = n.t - (q.t + q.d); if (n.m !== q.m && Math.abs(n.m - q.m) <= 5 && Math.abs(gap) < 0.06 && n.t - q.t > 0.05) { p = q; break; } }
      var alone = !N.some(function (b) { return b !== n && b !== p && Math.abs(b.t - n.t) < 0.04; });
      if (p && alone && n.o < 0.36) { var dm = n.m - p.m, tail = p.g.slice(-6).filter(function (v) { return v != null; }), slid = tail.length > 2 && Math.abs(tail[tail.length - 1]) > 0.35 && Math.sign(tail[tail.length - 1]) === Math.sign(dm);
        if (slid && dm > 0 && dm <= 2 && n.g.some(function (v) { return v != null && v < -0.3; })) { p.bend = dm; p.d = n.t + n.d - p.t; return; }
        n.k = slid || Math.abs(dm) > 4 ? '/' : dm > 0 ? 'h' : 'p'; }
      var g = n.g.filter(function (v) { return v != null; }); if (g.length > 8) { var hd = med(g.slice(0, 4)), up = g.slice(4).sort(function (a, b) { return b - a; })[Math.floor(g.length * 0.2)]; if (hd < 0.25 && up - hd > 0.75) n.bend = Math.round(up - hd); var cr = 0, m = med(g), s = 0, amp = 0; g.slice(6).forEach(function (v) { amp = Math.max(amp, Math.abs(v - m)); var e = v - m > 0.12 ? 1 : v - m < -0.12 ? -1 : 0; if (e && e !== s) { if (s) cr++; s = e; } }); if (cr >= 4 && amp < 0.9 && !n.bend) n.vib = 1; }
      out.push(n);
    }); return out;
  }
  function med(a) { a = a.slice().sort(function (x, y) { return x - y; }); return a[a.length >> 1] || 0; }

  /* ---------- where on the neck ----------
     The hand sits at a fret and covers four; the path over the whole piece that needs the least stretching and
     jumping wins. hand: [{t, u}] is the fretting hand's place in the picture, in any units: how those units map to
     frets is learnt from the notes themselves, then used to choose between places that sound the same.
     pick: where the picking hand is, in the same units. It plays near where fret 22 would be, which settles which way
     the neck runs and how long it is in the picture. */
  function finger(N, o) {
    o = o || {}; var tun = o.tuning || OPEN, capo = o.capo || 0, P = 17, G = [], i;
    /* a slow strum: three or more notes going one way in quick succession, all still ringing, are held as one chord */
    var strum = []; for (i = 0; i < N.length; i++) { var e = i, up = 0; while (e + 1 < N.length && e - i < 5 && N[e + 1].t - N[e].t < 0.1) { var w = Math.sign(N[e + 1].m - N[e].m); if (!w || (up && w !== up) || N.slice(i, e + 1).some(function (q) { return q.t + q.d < N[e + 1].t + 0.06; })) break; up = w; e++; } if (e - i > 1) { for (var z = i + 1; z <= e; z++) strum[z] = 1; i = e; } }
    N.forEach(function (n, ix) { var g = G[G.length - 1]; if (g && (strum[ix] || n.t - g.t < 0.045) && g.n.length < 6 && !g.n.some(function (q) { return q.m === n.m; })) g.n.push(n); else G.push({ t: n.t, n: [n] }); });
    function fit(g, p) {   // the cheapest way to hold these notes with the first finger at fret p
      var best = { c: 1e9, a: null }, L = g.n.slice().sort(function (a, b) { return a.m - b.m; });
      (function go(k, from, c, a, lo, hi) { if (c >= best.c) return; if (k === L.length) { best = { c: c, a: a.slice() }; return; } var any = false; for (var s = from; s < 6; s++) { var f = L[k].m - tun[s] - capo; if (f < 0 || f > 20) continue; if (L[k].fix != null && L[k].fix !== s) continue; var q = f === 0 ? (p > 5 ? 0.9 : L.length > 2 ? 0 : 0.15) : f >= p && f <= p + 3 ? 0 : f === p + 4 ? 0.5 : f === p - 1 ? 0.6 : 3 + Math.abs(f - p); if (f > 12) q += 0.12 * (f - 12); var l2 = f ? Math.min(lo, f) : lo, h2 = f ? Math.max(hi, f) : hi; if (h2 - l2 > 4) q += 2.5 * (h2 - l2 - 4); any = true; a.push([s, f]); go(k + 1, s + 1, c + q + (a.length > 1 && a[a.length - 2] ? 0.12 * (s - a[a.length - 2][0] - 1) : 0), a, l2, h2); a.pop(); } if (!any) { a.push(null); go(k + 1, from, c + 4, a, lo, hi); a.pop(); } })(0, 0, 0, [], 99, 0); best.l = L; return best;
    }
    G.forEach(function (g) { g.f = []; for (var p = 1; p <= P; p++) g.f[p] = fit(g, p); });
    function walk(ext) {
      var sc = [], bk = []; G.forEach(function (g, k) { sc[k] = []; bk[k] = []; for (var p = 1; p <= P; p++) { var e = g.f[p].c + 0.035 * p + (ext ? ext(g, p) : 0), b = 1e9, from = p; if (!k) b = 0; else { var gap = g.t - G[k - 1].t, w = 0.32 / (1 + Math.max(0, gap - 0.15) * 1.6); for (var q = 1; q <= P; q++) { var v = sc[k - 1][q] + (p === q ? 0 : 0.25 + w * Math.abs(p - q)); if (v < b) { b = v; from = q; } } } sc[k][p] = e + b; bk[k][p] = from; } });
      var p = 1, k = G.length - 1, path = []; for (var q = 2; q <= P; q++) if (sc[k][q] < sc[k][p]) p = q; for (; k >= 0; k--) { path[k] = p; p = bk[k][p]; } return path;
    }
    if (!G.length) return N; var H = o.hand && o.hand.length > 5 ? o.hand : null, path = walk(null), rep = null;
    if (H) {
      var u = G.map(function (g) { var L = H.filter(function (h) { return Math.abs(h.t - g.t - 0.03) < 0.42; }).map(function (h) { return h.u; }).sort(function (a, b) { return a - b; }); return L.length ? L[L.length >> 1] : null; }), us = u.filter(function (v) { return v != null; }).sort(function (a, b) { return a - b; }), mid = us[us.length >> 1], best = null, X = function (p) { return 1 - Math.pow(2, -(p - 0.5) / 12); };
      if (us.length > 5) {
        /* along the neck, frets get closer together: u = a + b·(1 − 2^(−fret/12)), with b the length of the strings in the
           picture. A palm looks about 8 cm long and the strings are about 65, so the size of the hands gives b, near enough. */
        var b0 = o.size ? o.size * 8 : (us[Math.floor(us.length * 0.95)] - us[Math.floor(us.length * 0.05)]) / 0.35, now = G.map(function (g, i) { return i; }).filter(function (i) { return u[i] != null; });
        [0.55, 0.65, 0.75, 0.87, 1, 1.15, 1.3].forEach(function (k) { [-1, 1].forEach(function (sg) { for (var pm = 1; pm <= 14; pm += 0.5) {
          var bb = sg * k * b0, aa = mid - bb * X(pm), cost = 0.35 * Math.pow(Math.log(k) / 0.3, 2) + 0.05 * pm, sum = 0; if (o.pick != null) { var off = (aa + bb * X(22) - o.pick) / Math.abs(bb) * 17; cost += 0.12 * Math.min(40, off * off); }
          now.forEach(function (i) { var m = 1e9; for (var p = 1; p <= P; p++) { var d = (aa + bb * X(p) - u[i]) / Math.abs(bb) * 17; m = Math.min(m, G[i].f[p].c + 0.35 * Math.min(8, d * d)); } sum += Math.min(m, 6); }); cost += sum / now.length; if (!best || cost < best.cost) best = { cost: cost, a: aa, b: bb, at: pm };
        } }); });
        rep = best; path = walk(function (g, p) { var k = G.indexOf(g), v = u[k]; if (v == null) return 0; var d = (best.a + best.b * X(p) - v) / Math.abs(best.b) * 17; return 0.45 * Math.min(9, d * d); });
      }
    }
    G.forEach(function (g, k) { var b = g.f[path[k]]; b.l.forEach(function (n, j) { var a = b.a && b.a[j]; if (a) { n.s = a[0]; n.f = a[1]; } else { n.s = -1; } n.p = path[k]; }); var alt = 1e9; for (var p = 1; p <= P; p++) if (Math.abs(p - path[k]) > 3) alt = Math.min(alt, g.f[p].c); g.sure = alt - b.c; b.l.forEach(function (n) { n.q = n.a < 0.42 || (!H && g.sure < 0.05 && path[k] > 4) ? 1 : 0; }); });
    var out = N.filter(function (n) { return n.s >= 0; }); out.hand = rep;
    // a joined note only makes sense on the same string as the one before it
    out.forEach(function (n, i) { if (!n.k) return; for (var j = i - 1; j >= 0 && j > i - 4; j--) if (Math.abs(out[j].t + out[j].d - n.t) < 0.09) { var p = out[j], f = n.m - tun[p.s] - capo; if (p.s !== n.s && f >= 0 && f <= 20 && Math.abs(f - p.f) < 6 && !out.some(function (b) { return b !== n && b.s === p.s && Math.abs(b.t - n.t) < 0.03; })) { n.s = p.s; n.f = f; } if (p.s === n.s) return; } n.k = null; });
    return out;
  }
  /* notes under the low E mean the guitar is tuned down: by a half step, or just the bottom string to D */
  function lowest(N) { var c = { 38: 0, 39: 0 }, all = N.length || 1; N.forEach(function (n) { if (n.m < 40 && n.a > 0.45) c[n.m]++; }); return c[38] + c[39] < Math.max(3, all * 0.015) ? 0 : c[39] >= c[38] ? -1 : 'd'; }
  function lite(N) { return N.map(function (n) { var q = { t: Math.round(n.t * 1000) / 1000, d: Math.round(n.d * 1000) / 1000, s: n.s, f: n.f, m: n.m, a: Math.round(n.a * 100) / 100 }; if (n.k) q.k = n.k; if (n.bend) q.bend = n.bend; if (n.vib) q.vib = 1; if (n.q) q.q = 1; if (n.fix != null) q.fix = n.fix; return q; }); }
  root.TabScribe = { load: load, run: run, notes: notes, moves: moves, finger: finger, lite: lite, _model: function (t, m) { tf = t; model = m; } };

  if (typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope) {
    var last = null; root.onmessage = function (e) {
      var d = e.data, tell = function (p, s) { root.postMessage({ id: d.id, p: p, say: s }); }, back = function (r) { root.postMessage({ id: d.id, r: r }); };
      Promise.resolve().then(function () {
        if (d.op === 'read') { tell(0.02, 'Loading the note reader'); return load(d.base).then(function () { return run(d.x, function (p) { tell(0.05 + p * 0.9, 'Reading the notes'); }); }).then(function (R) { last = R; var N = moves(R, notes(R, d.o)), low = lowest(N); return { notes: lite(finger(N, Object.assign({}, d.o, low === 'd' ? { tuning: [38].concat(OPEN.slice(1)) } : { capo: low }))), low: low }; }); }
        if (d.op === 'place') { var q = finger(moves(last, notes(last, d.o)), d.o); return { notes: lite(q), hand: q.hand }; }
      }).then(back, function (err) { root.postMessage({ id: d.id, err: String(err && err.message || err) }); });
    };
  }
})(typeof self !== 'undefined' ? self : globalThis);
