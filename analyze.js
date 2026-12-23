/* Listening to a recording. Works out the beat, the bars, the key and the chords, and lines a chord chart or a tab
   up with them. Pure sums on an array of samples: no page, no network. Runs in a background worker (see the end of
   the file) so the app stays smooth, and can be loaded by a test on its own. */
(function (root) {
  'use strict';
  var SR = 22050;

  /* ---------- Fourier transform ---------- */
  function FFT(n) {
    var c = new Float32Array(n / 2), s = new Float32Array(n / 2), rev = new Uint32Array(n), b = Math.log2(n), i, j;
    for (i = 0; i < n / 2; i++) { c[i] = Math.cos(2 * Math.PI * i / n); s[i] = Math.sin(2 * Math.PI * i / n); }
    for (i = 0; i < n; i++) { var r = 0; for (j = 0; j < b; j++) if (i & (1 << j)) r |= 1 << (b - 1 - j); rev[i] = r; }
    var re = new Float32Array(n), im = new Float32Array(n), win = new Float32Array(n);
    for (i = 0; i < n; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n);
    return function (x, at, out) {   // magnitudes of the windowed frame starting at `at`
      var i, k, m, h, st, t;
      for (i = 0; i < n; i++) { var p = at + i; re[rev[i]] = p >= 0 && p < x.length ? x[p] * win[i] : 0; im[i] = 0; }
      for (m = 2; m <= n; m <<= 1) { h = m >> 1; st = n / m;
        for (i = 0; i < n; i += m) for (k = 0, t = 0; k < h; k++, t += st) {
          var a = i + k, q = a + h, wr = c[t], wi = -s[t], xr = re[q] * wr - im[q] * wi, xi = re[q] * wi + im[q] * wr;
          re[q] = re[a] - xr; im[q] = im[a] - xi; re[a] += xr; im[a] += xi;
        } }
      for (i = 0; i <= n / 2; i++) out[i] = Math.sqrt(re[i] * re[i] + im[i] * im[i]);
    };
  }

  /* ---------- the beat ---------- */
  var HOP = 256;
  function onsets(x) {   // how much new sound starts at each moment, in ear-like bands
    var N = 1024, f = FFT(N), n = Math.max(1, Math.floor(x.length / HOP)), mag = new Float32Array(N / 2 + 1), B = 36, edge = [], i, k, b;
    for (i = 0; i <= B; i++) edge.push(Math.round(30 * Math.pow(9000 / 30, i / B) / (SR / N)));
    for (i = 1; i <= B; i++) if (edge[i] <= edge[i - 1]) edge[i] = edge[i - 1] + 1;
    var prev = new Float32Array(B), p2 = new Float32Array(B), env = new Float32Array(n);
    for (i = 0; i < n; i++) {
      f(x, i * HOP - N / 2, mag); var s = 0;
      for (b = 0; b < B; b++) { var e = 0; for (k = edge[b]; k < edge[b + 1] && k <= N / 2; k++) e += mag[k]; var l = Math.log1p(20 * e / (edge[b + 1] - edge[b])), d = l - p2[b]; if (d > 0) s += d; p2[b] = prev[b]; prev[b] = l; }
      env[i] = i < 3 ? 0 : s;
    }
    var w = Math.round(0.6 * SR / HOP), sum = 0, out = new Float32Array(n), sq = 0;
    for (i = 0; i < Math.min(n, w); i++) sum += env[i];
    for (i = 0; i < n; i++) { var a = Math.max(0, i - w), z = Math.min(n - 1, i + w); if (i + w < n && i > 0) sum += env[z]; if (i - w > 0) sum -= env[a - 1]; out[i] = Math.max(0, env[i] - sum / (z - a + 1)); sq += out[i] * out[i]; }
    sq = Math.sqrt(sq / n) || 1; for (i = 0; i < n; i++) out[i] /= sq; return out;
  }
  function tempo(env, hint) {
    var fps = SR / HOP, lo = Math.floor(fps * 60 / 220), hi = Math.ceil(fps * 60 / 45), ac = [], best = [], L, i, n = env.length, top = 4 * hi + 2;
    for (L = 0; L <= Math.min(top, n - 1); L++) { var s = 0; for (i = L; i < n; i++) s += env[i] * env[i - L]; ac[L] = s / (n - L); }
    function at(v) { var a = Math.floor(v), f = v - a; return a + 1 < ac.length ? ac[a] * (1 - f) + ac[a + 1] * f : 0; }
    for (L = lo; L <= hi; L += 0.1) {
      var bpm = fps * 60 / L, c = hint || 112, pr = Math.exp(-0.5 * Math.pow(Math.log2(bpm / c) / (hint ? 0.12 : 0.75), 2));
      best.push({ L: L, bpm: bpm, s: (at(L) + 0.6 * at(2 * L) + 0.4 * at(4 * L) + 0.25 * at(3 * L)) * pr });
    }
    return best.sort(function (a, b) { return b.s - a.s; })[0];
  }
  function beats(env, L) {   // the best evenly spaced run of beats that also lands on the onsets (dynamic programming)
    var n = env.length, sc = new Float32Array(n), from = new Int32Array(n), i, d, lo = Math.round(L * 0.55), hi = Math.round(L * 1.8), pen = [], sm = new Float32Array(n);
    for (i = 0; i < n; i++) sm[i] = 0.25 * (env[i - 1] || 0) + 0.5 * env[i] + 0.25 * (env[i + 1] || 0);
    for (d = lo; d <= hi; d++) { var r = Math.log(d / L); pen[d] = -400 * r * r / 4; }
    for (i = 0; i < n; i++) { var b = 0, bi = -1; for (d = lo; d <= hi && d <= i; d++) { var v = sc[i - d] + pen[d]; if (bi < 0 || v > b) { b = v; bi = i - d; } } sc[i] = sm[i] + (bi >= 0 && b > 0 ? b : 0); from[i] = bi >= 0 && b > 0 ? bi : -1; }
    var e = n - 1; for (i = Math.max(0, n - Math.round(L * 1.5)); i < n; i++) if (sc[i] > sc[e]) e = i;
    var out = []; for (; e >= 0; e = from[e]) out.unshift(e);
    var t = out.map(function (q) { return q * HOP / SR; }), P = L * HOP / SR;
    while (t.length && t[0] > P * 0.8) t.unshift(t[0] - (t.length > 1 ? t[1] - t[0] : P)); if (t[0] < 0) t.shift();
    return t;
  }

  /* ---------- which notes are sounding ---------- */
  function chromas(x) {
    var N = 8192, H = 2048, f = FFT(N), n = Math.max(1, Math.floor(x.length / H)), mag = new Float32Array(N / 2 + 1), hz = SR / N, i, k, pk = [], hist = new Float64Array(20);
    var k0 = Math.ceil(50 / hz), k1 = Math.floor(2100 / hz);
    for (i = 0; i < n; i++) {
      f(x, i * H - N / 2, mag); var fr = [], mx = 0; for (k = k0; k <= k1; k++) if (mag[k] > mx) mx = mag[k];
      for (k = k0; k <= k1; k++) { if (mag[k] < mag[k - 1] || mag[k] <= mag[k + 1] || mag[k] < mx * 0.012) continue;
        var a = Math.log(mag[k - 1] + 1e-9), b = Math.log(mag[k] + 1e-9), c = Math.log(mag[k + 1] + 1e-9), q = k + 0.5 * (a - c) / ((a - 2 * b + c) || 1), m = 69 + 12 * Math.log2(q * hz / 440), w = Math.sqrt(mag[k]);
        fr.push(m, w); var dv = m - Math.round(m); if (m > 45) hist[Math.min(19, Math.floor((dv + 0.5) * 20))] += w; }
      pk.push(fr);
    }
    var cs = 0, sn = 0; for (i = 0; i < 20; i++) { var an = 2 * Math.PI * ((i + 0.5) / 20 - 0.5); cs += hist[i] * Math.cos(an); sn += hist[i] * Math.sin(an); }
    var tune = Math.atan2(sn, cs) / (2 * Math.PI), C = [], Bs = [];
    pk.forEach(function (fr) {
      var c = new Float32Array(12), b = new Float32Array(12);
      for (var j = 0; j < fr.length; j += 2) { var m = fr[j] - tune, r = Math.round(m), d = Math.abs(m - r); if (d > 0.42) continue; var pc = ((r % 12) + 12) % 12, w = fr[j + 1] * (1 - d);
        c[pc] += w / (1 + Math.max(0, r - 67) * 0.07); if (r < 54) b[pc] += w * (1 + (54 - r) * 0.05); }
      C.push(c); Bs.push(b);
    });
    return { c: C, b: Bs, hop: H / SR, tune: tune };
  }
  function sync(ch, T, end) {   // average the notes over each beat
    var out = []; T.forEach(function (t, i) {
      var z = i + 1 < T.length ? T[i + 1] : Math.min(end, t + (i ? t - T[i - 1] : 0.5)), a = Math.floor((t + 0.03) / ch.hop), b = Math.max(a + 1, Math.floor(z / ch.hop)), c = new Float32Array(12), bs = new Float32Array(12), e = 0;
      for (var k = a; k < b && k < ch.c.length; k++) for (var j = 0; j < 12; j++) { c[j] += ch.c[k][j]; bs[j] += ch.b[k][j]; e += ch.c[k][j]; }
      out.push({ c: norm(c), b: norm(bs), e: e / Math.max(1, b - a) });
    }); return out;
  }
  function norm(v) { var s = 0, i; for (i = 0; i < v.length; i++) s += v[i] * v[i]; s = Math.sqrt(s); if (s > 0) for (i = 0; i < v.length; i++) v[i] /= s; return v; }

  /* ---------- chords: 0-11 major, 12-23 minor, by root ---------- */
  var TPL = (function () {
    var out = []; for (var q = 0; q < 2; q++) for (var r = 0; r < 12; r++) { var t = new Float32Array(12); [0, q ? 3 : 4, 7].forEach(function (iv, k) { var g = [1, 0.85, 0.95][k]; [[0, 1], [7, 0.22], [4, 0.1]].forEach(function (h) { t[(r + iv + h[0]) % 12] += g * h[1]; }); }); out.push(norm(t)); } return out;
  })();
  function emit(s) {   // how well each beat fits each of the 24 chords, sharpened so the best stand out
    return s.map(function (f) {
      var e = new Float32Array(24), m = 0, i, j; for (i = 0; i < 24; i++) { var d = 0; for (j = 0; j < 12; j++) d += f.c[j] * TPL[i][j]; d += 0.16 * f.b[i % 12] + 0.05 * f.b[(i + 7) % 12]; e[i] = d; m += d / 24; }
      for (i = 0; i < 24; i++) e[i] = f.e > 0 ? (e[i] - m) * 6 : 0; return e;
    });
  }
  var KP = [[6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]];
  var DIA = [{ 0: 0, 2: 1, 4: 1, 5: 0, 7: 0, 9: 1, 10: 0 }, { 0: 1, 3: 0, 5: 1, 7: 1, 8: 0, 10: 0 }];
  function keyOf(S, path) {
    var c = new Float64Array(12), i, out = []; S.forEach(function (f) { for (i = 0; i < 12; i++) c[i] += f.c[i]; });
    var cnt = new Float64Array(24); path.forEach(function (p) { if (p >= 0) cnt[p]++; }); var tot = path.length || 1;
    for (var q = 0; q < 2; q++) for (var t = 0; t < 12; t++) {
      var p = KP[q], mx = 0, my = 0, a = 0, b = 0, d = 0; for (i = 0; i < 12; i++) { mx += c[i] / 12; my += p[i] / 12; }
      for (i = 0; i < 12; i++) { var x = c[(i + t) % 12] - mx, y = p[i] - my; a += x * y; b += x * x; d += y * y; }
      var fit = 0; Object.keys(DIA[q]).forEach(function (o) { fit += cnt[((+o + t) % 12) + 12 * DIA[q][o]]; }); if (q) fit += cnt[(t + 7) % 12] * 0.9;
      var home = cnt[t + 12 * q] / tot, ends = (path[0] === t + 12 * q ? 0.08 : 0) + (path[path.length - 1] === t + 12 * q ? 0.12 : 0);
      out.push({ tonic: t, minor: !!q, s: 0.5 * a / Math.sqrt(b * d || 1) + fit / tot + 0.7 * home + ends });
    }
    return out.sort(function (a, b) { return b.s - a.s; });
  }
  function viterbi(E, stay, prior) {
    var n = E.length, S = 24, sc = [], fr = [], i, j, t; if (!n) return [];
    sc[0] = Array.from(E[0], function (v, k) { return v + prior[k]; });
    for (t = 1; t < n; t++) { sc[t] = []; fr[t] = []; var bi = 0; for (i = 1; i < S; i++) if (sc[t - 1][i] > sc[t - 1][bi]) bi = i;
      for (j = 0; j < S; j++) { var keep = sc[t - 1][j], mv = sc[t - 1][bi] - stay; fr[t][j] = keep >= mv ? j : bi; sc[t][j] = Math.max(keep, mv) + E[t][j] + prior[j]; } }
    var e = 0; for (i = 1; i < S; i++) if (sc[n - 1][i] > sc[n - 1][e]) e = i;
    var out = [e]; for (t = n - 1; t > 0; t--) { e = fr[t][e]; out.unshift(e); } return out;
  }
  function priorFor(key, vocab) {
    var p = new Float32Array(24), i; for (i = 0; i < 24; i++) { var ok = DIA[key.minor ? 1 : 0][(i - key.tonic + 24) % 12]; p[i] = ok === (i < 12 ? 0 : 1) ? 0 : -0.45; if (key.minor && i === (key.tonic + 7) % 12) p[i] = -0.1; if (vocab) p[i] = vocab[i] ? 0 : -3; } return p;
  }
  /* bar lines: chords tend to change on the first beat, and the bass lands there */
  function downbeat(S, path, env, T) {
    var best = null; [4, 3].forEach(function (per) { for (var ph = 0; ph < per; ph++) {
      var s = 0, n = 0, o = 0; for (var i = 0; i < path.length; i++) { var one = (i - ph + per * 100) % per === 0, ch = i && path[i] !== path[i - 1] ? 1 : 0, nov = 0; if (i) { for (var j = 0; j < 12; j++) nov += Math.abs(S[i].c[j] - S[i - 1].c[j]) * 0.25 + Math.abs(S[i].b[j] - S[i - 1].b[j]) * 0.12; } var v = ch * 1.2 + nov; if (one) { s += v; n++; } else o += v; }
      var r = s / Math.max(1, n) - o / Math.max(1, path.length - n) + (per === 4 ? 0.18 : 0); if (!best || r > best.r) best = { per: per, ph: ph, r: r };
    } }); return best;
  }

  /* ---------- everything together ---------- */
  function analyze(x, o) {
    o = o || {}; var say = o.say || function () {}; say(0.05, 'Finding the beat');
    var pk = 0, i; for (i = 0; i < x.length; i += 7) pk = Math.max(pk, Math.abs(x[i])); if (pk < 0.002) return { error: 'silent' };
    var g = 0.7 / pk; if (g > 1.2 || g < 0.8) { x = x.map(function (v) { return v * g; }); }
    var env = onsets(x); say(0.35, 'Listening for the chords'); var ch = chromas(x); say(0.8, 'Finding the bars');
    var T = pulse(env, ch, x.length / SR, o); if (!T || T.length < 8) return { error: 'nobeat' };
    return finish({ T: T, ch: ch, dur: x.length / SR, env: env }, o);
  }
  /* A tempo can be heard as itself, half, double, or a third off. Each candidate is tracked, then judged on how
     strongly its beats are played and on whether the chords change on them. */
  function pulse(env, ch, dur, o) {
    var fps = SR / HOP, t0 = tempo(env, o.bpm), seen = {}, best = null;
    (o.bpm ? [1] : [1, 0.5, 2, 1.5, 2 / 3, 4 / 3, 0.75]).forEach(function (q) {
      var bpm = t0.bpm * q; if (bpm < 58 || bpm > 178) { if (q !== 1) return; }
      var tq = q === 1 ? t0 : tempo(env, bpm), T = beats(env, tq.L); if (T.length < 8) return; var k = Math.round(tq.bpm / 3); if (seen[k]) return; seen[k] = 1;
      [0, 0.5].forEach(function (off) {
        var U = off ? T.slice(0, -1).map(function (t, i) { return (t + T[i + 1]) / 2; }) : T, on = [], mid = [];
        U.forEach(function (t, i) { on.push(pick(env, t * fps, 3)); if (i) mid.push(pick(env, (t + U[i - 1]) / 2 * fps, 3)); });
        var m = avg(on), third = 0; for (var r = 0; r < 3; r++) third = Math.max(third, Math.abs(avg(on.filter(function (_, i) { return i % 3 === r; })) - m));
        var S = sync(ch, U, dur), path = viterbi(emit(S), 2, new Float32Array(24)), d = downbeat(S, path, env, U);
        var pr = Math.exp(-0.5 * Math.pow(Math.log2(tq.bpm / 105) / 0.55, 2)), s = 0.2 * m * Math.sqrt(tq.bpm / 100) - 0.1 * avg(mid) + 0.5 * Math.min(d.r, 2) + pr - 0.5 * third - (d.per === 3 ? 0.15 : 0);
        if (!best || s > best.s) best = { s: s, T: U };
      });
    });
    return best && best.T;
  }
  function avg(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return a.length ? s / a.length : 0; }
  function pick(v, at, w) { var m = 0; for (var i = Math.round(at) - w; i <= Math.round(at) + w; i++) if (v[i] > m) m = v[i]; return m; }
  function finish(R, o) {
    o = o || {}; var S = sync(R.ch, R.T, R.dur), E = emit(S), flat = new Float32Array(24), p0 = viterbi(E, 2.2, flat), keys = keyOf(S, p0), key = o.key || keys[0], pr = priorFor(key, o.vocab), path = viterbi(E, 2.0, pr), db = o.bar || downbeat(S, path, R.env, R.T);
    var gaps = []; for (var i = 1; i < R.T.length; i++) gaps.push(R.T[i] - R.T[i - 1]); gaps.sort(function (a, b) { return a - b; });
    var out = { beats: R.T, dur: R.dur, bpm: 60 / gaps[gaps.length >> 1], tune: R.ch.tune, key: key, keys: keys.slice(0, 4), per: db.per, ph: db.ph, E: E, S: S, path: path, raw: R };
    out.bars = barChords(out, pr); return out;
  }
  function barChords(A, pr) {   // one chord for each bar, and a count of bars that really hold two
    var B = [], i, j; for (i = A.ph; i < A.beats.length; i += A.per) { var e = new Float32Array(24), n = Math.min(A.per, A.beats.length - i); for (j = 0; j < n; j++) for (var k = 0; k < 24; k++) e[k] += A.E[i + j][k] * (j === 0 ? 1.1 : 1) / A.per * 2; B.push({ i: i, e: e, n: n }); }
    var p = viterbi(B.map(function (b) { return b.e; }), 0.9, pr || new Float32Array(24)), half = 0;
    if (A.per === 4) B.forEach(function (b) { if (b.n === 4 && A.path[b.i] === A.path[b.i + 1] && A.path[b.i + 2] === A.path[b.i + 3] && A.path[b.i] !== A.path[b.i + 2]) half++; });
    A.half = half / Math.max(1, B.length); return B.map(function (b, i) { return { t: A.beats[b.i], i: b.i, c: p[i] }; });
  }
  function rebeat(A, how, o) {   // the same recording counted twice as fast, or half as fast
    var T = [], i, B = A.beats; if (how === 'double') for (i = 0; i < B.length; i++) { T.push(B[i]); if (i + 1 < B.length) T.push((B[i] + B[i + 1]) / 2); } else for (i = how === 'half2' ? 1 : 0; i < B.length; i += 2) T.push(B[i]);
    return finish({ T: T, ch: A.raw.ch, dur: A.dur, env: A.raw.env }, o);
  }

  /* ---------- lining a chart up with the recording ----------
     entries: [{c: chord 0-23 or -1}] in order, each lasting about `bar` beats. Every way of shifting the key is
     tried, so a chart written for another key is spotted. opt.loose: a chord may last several bars (a pasted chart). */
  function align(A, entries, opt) {
    opt = opt || {}; var per = opt.per || A.per, n = A.beats.length, m = entries.length, cum = [], c, i, j, best = null, durs = [], mean = 0;
    if (!m || n < per * 2) return null;
    for (i = 0; i < n; i++) { var mx = -9; for (c = 0; c < 24; c++) mx = Math.max(mx, A.E[i][c]); mean += mx; } mean /= n;
    [[0, 0]].concat(opt.loose ? [[-per / 2, 0.5], [per, 0.5], [2 * per, 1.4], [3 * per, 1.4], [per / 2, 1.6]] : [[-1, 1.6], [1, 1.6], [-2, 2.2], [2, 2.2], [per, 3], [-per + 0, 3.2]]).forEach(function (d) { var L = per + d[0]; if (L >= 0 && L === Math.round(L)) durs.push([L, d[1] * mean]); });
    for (c = 0; c < 24; c++) { cum[c] = new Float32Array(n + 1); for (i = 0; i < n; i++) cum[c][i + 1] = cum[c][i] + A.E[i][c]; }
    var shifts = opt.shift != null ? [opt.shift] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    shifts.forEach(function (sh) {
      var sc = new Float32Array(n + 1), fr = [], room = n - m * per * 0.6; for (i = 0; i <= n; i++) sc[i] = i <= Math.max(per * 24, n * 0.3) ? -0.12 * mean * i : -1e9;   // an intro the chart leaves out
      for (j = 0; j < m; j++) {
        var nx = new Float32Array(n + 1).fill(-1e9), f = new Int16Array(n + 1).fill(-1), e = entries[j].c, k = e < 0 ? -1 : (e % 12 + sh) % 12 + (e >= 12 ? 12 : 0);
        for (i = 0; i <= n; i++) { if (sc[i] < -1e8) continue; for (var d = 0; d < durs.length; d++) { var z = i + durs[d][0]; if (z > n) { if (j === m - 1) z = n; else continue; } var v = sc[i] - durs[d][1] + (k < 0 ? (z - i) * mean * 0.5 : cum[k][z] - cum[k][i]); if (v > nx[z]) { nx[z] = v; f[z] = z - i; } } }
        fr.push(f); sc = nx;
      }
      var bi = -1, bv = -1e9; for (i = 0; i <= n; i++) if (sc[i] > -1e8) { var w = sc[i] - 0.12 * mean * (n - i); if (w > bv) { bv = w; bi = i; } } if (bi < 0) return;
      if (!best || bv > best.v) { var st = [], q = bi; for (j = m - 1; j >= 0; j--) { q -= fr[j][q]; st.unshift(q); } best = { v: bv, shift: sh, start: st, end: bi }; }
      if (sh === 0) opt._zero = bv;
    });
    if (!best) return null;
    var hit = 0, tot = 0; entries.forEach(function (en, j) { if (en.c < 0) return; var k = (en.c % 12 + best.shift) % 12 + (en.c >= 12 ? 12 : 0), a = best.start[j], b = j + 1 < m ? best.start[j + 1] : best.end; for (i = a; i < b; i++) { hit += A.E[i][k]; tot++; } });
    var top = 0; for (i = best.start[0]; i < best.end; i++) top += A.E[i][A.path[i]];
    best.fit = top > 0 ? hit / top : 0; best.cover = (best.end - best.start[0]) / n; best.margin = opt._zero != null ? (best.v - opt._zero) / (Math.abs(best.v) || 1) : 0;
    best.t = best.start.map(function (b) { return b < n ? A.beats[b] : A.dur; }); return best;
  }

  /* ---------- finding where a tab is played ----------
     notes: [{b: beat, m: midi note}]. Slides the tab along the beats and keeps the place where its notes are heard. */
  function findTab(A, notes, opt) {
    opt = opt || {}; if (!notes.length) return null; var len = Math.ceil(notes[notes.length - 1].b + 0.01), n = A.beats.length, res = [], sl = [], i, s;
    notes.forEach(function (q) { var k = Math.floor(q.b + 0.02); (sl[k] = sl[k] || new Float32Array(12))[((q.m % 12) + 12) % 12] += 1; });
    (opt.shifts || [0]).forEach(function (sh) { for (s = 0; s + len <= n + 1; s++) {
      var v = 0, w = 0; for (i = 0; i < len; i++) { if (!sl[i] || !A.S[s + i]) continue; for (var p = 0; p < 12; p++) if (sl[i][p]) { v += A.S[s + i].c[(p + sh) % 12] * sl[i][p]; w += sl[i][p]; } }
      res.push({ s: s, shift: sh, v: w ? v / w + ((s - A.ph + A.per * 50) % A.per === 0 ? 0.02 : 0) : 0 });
    } });
    res.sort(function (a, b) { return b.v - a.v; }); if (!res.length) return null;
    var m = 0; res.forEach(function (r) { m += r.v / res.length; }); return { beat: res[0].s, shift: res[0].shift, v: res[0].v, gain: m ? res[0].v / m : 0, top: res.slice(0, 6) };
  }

  root.SongEar = { SR: SR, analyze: analyze, rebeat: rebeat, finish: finish, barChords: barChords, align: align, findTab: findTab, priorFor: priorFor };

  /* ---------- as a worker: keep the last analysis and answer questions about it ---------- */
  if (typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope) {
    var last = null;
    var lite = function (A) { return A.error ? A : { beats: A.beats, dur: A.dur, bpm: A.bpm, tune: A.tune, key: A.key, keys: A.keys, per: A.per, ph: A.ph, bars: A.bars, half: A.half }; };
    root.onmessage = function (e) {
      var d = e.data, r; try {
        if (d.op === 'analyze') { last = analyze(d.x, { bpm: d.bpm, say: function (p, t) { root.postMessage({ id: d.id, p: p, say: t }); } }); r = lite(last); }
        else if (!last || last.error) r = null;
        else if (d.op === 'rebeat') { last = rebeat(last, d.how, d.o); r = lite(last); }
        else if (d.op === 'again') { last = finish(last.raw, d.o); r = lite(last); }
        else if (d.op === 'align') r = align(last, d.entries, d.o);
        else if (d.op === 'tab') r = findTab(last, d.notes, d.o);
        root.postMessage({ id: d.id, r: r });
      } catch (err) { root.postMessage({ id: d.id, err: String(err && err.message || err) }); }
    };
  }
})(typeof self !== 'undefined' ? self : globalThis);
