/* Open Mic Songbook: timing report for a take. Finds the strums in a recording and shows where you rush or drag.
   OSBTiming.analyze(samples, sampleRate, {bpm, ts}) -> a result object, or {error}. Everything runs on the device. */
(function () {
  'use strict';
  function median(a) { var s = a.slice().sort(function (x, y) { return x - y; }); return s.length ? s[s.length >> 1] : 0; }
  function mean(a) { var t = 0; for (var i = 0; i < a.length; i++) t += a[i]; return a.length ? t / a.length : 0; }
  function sd(a) { var m = mean(a), t = 0; for (var i = 0; i < a.length; i++) t += (a[i] - m) * (a[i] - m); return a.length > 1 ? Math.sqrt(t / (a.length - 1)) : 0; }

  /* strums and picked notes: sudden rises in the loudness of the high-pass filtered signal */
  function findOnsets(x, sr) {
    var hop = 256, win = 1024, n = Math.floor((x.length - win) / hop);
    if (n < 20) return [];
    var logE = new Float32Array(n), i, j;
    for (i = 0; i < n; i++) {
      var s = 0, base = i * hop;
      for (j = 1; j < win; j += 2) { var y = x[base + j] - 0.95 * x[base + j - 1]; s += y * y; }
      logE[i] = Math.log10(Math.sqrt(s / (win / 2)) + 1e-5);
    }
    var sorted = Array.prototype.slice.call(logE).sort(function (p, q) { return p - q; });
    var floor = sorted[Math.floor(n * 0.1)], str = new Float32Array(n), pos = [];
    for (i = 3; i < n; i++) {
      var m = Math.max(logE[i - 1], logE[i - 2], logE[i - 3]);
      str[i] = logE[i] > floor + 0.35 ? Math.max(0, logE[i] - m) : 0;
      if (str[i] > 0) pos.push(str[i]);
    }
    if (!pos.length) return [];
    pos.sort(function (p, q) { return p - q; });
    var thr = Math.max(0.08, 0.3 * pos[Math.floor(pos.length * 0.9)]), peaks = [];
    for (i = 4; i < n - 4; i++) {
      if (str[i] < thr) continue;
      var isMax = true;
      for (j = -5; j <= 5; j++) if (i + j >= 0 && i + j < n && str[i + j] > str[i]) { isMax = false; break; }
      if (isMax) peaks.push({ t: (i * hop + win) / sr, s: str[i] });
    }
    var out = [];
    peaks.forEach(function (p) {
      var last = out[out.length - 1];
      if (last && p.t - last.t < 0.09) { if (p.s > last.s) out[out.length - 1] = p; } else out.push(p);
    });
    return out.map(function (p) { return p.t; });
  }

  /* follow the beat: lock a steady grid to the strums, letting its tempo move, so a speed-up or slow-down shows */
  function track(times, e0) {
    var tau = e0, k = 0, prev = times[0], ks = [0], used = [times[0]], i;
    for (i = 1; i < times.length; i++) {
      var dt = times[i] - prev;
      if (dt < 0.6 * tau) continue;                         // a second strum or an ornament inside one step
      var nn = Math.max(1, Math.min(8, Math.round(dt / tau))), err = times[i] - (prev + nn * tau);
      if (Math.abs(err) / nn < 0.3 * tau) tau += 0.18 * err / nn;
      k += nn; prev = times[i]; ks.push(k); used.push(times[i]);
    }
    return { t: used, k: ks };
  }

  function analyze(x, sr, o) {
    var bpm = o.bpm > 20 ? o.bpm : 90, ts = o.ts || '4/4';
    var e0 = 60 / bpm / (ts === '6/8' ? 3 : 2), perBar = ts === '4/4' ? 8 : 6;
    var all = findOnsets(x, sr);
    if (all.length < 8) return { error: 'I could only find ' + all.length + ' clear strums, so there is not enough to measure. Try a longer take with a steady strum, recorded close to the microphone.' };
    var tr = track(all, e0), t = tr.t, k = tr.k, n = t.length;
    if (n < 8) return { error: 'The strums are too uneven to follow. Try a take with a steady strum.' };
    /* local timing: how far each strum sits from a straight line through its neighbours (in steps) */
    var dev = [], loc = [], i, w = 6;
    for (i = 0; i < n; i++) {
      var a = Math.max(0, i - w), b = Math.min(n - 1, i + w), mk = 0, mt = 0, c = b - a + 1, j;
      for (j = a; j <= b; j++) { mk += k[j]; mt += t[j]; } mk /= c; mt /= c;
      var sxx = 0, sxy = 0;
      for (j = a; j <= b; j++) { sxx += (k[j] - mk) * (k[j] - mk); sxy += (k[j] - mk) * (t[j] - mt); }
      var slope = sxx > 0 ? sxy / sxx : e0, fit = mt + slope * (k[i] - mk);
      dev.push((t[i] - fit) * 1000 * (c / Math.max(1, c - 1)));
      loc.push(slope);
    }
    var tempoAt = loc.map(function (s) { return bpm * e0 / s; });
    var avg = median(tempoAt), bars = [], nb = Math.floor(k[n - 1] / perBar) + 1;
    for (i = 0; i < nb; i++) bars.push({ n: i + 1, t: [], d: [] });
    for (i = 0; i < n; i++) { var bi = Math.floor(k[i] / perBar); bars[bi].t.push(tempoAt[i]); bars[bi].d.push(dev[i]); }
    bars.forEach(function (b) { b.cnt = b.t.length; b.tempo = b.cnt >= 3 ? mean(b.t) : null; b.pct = b.tempo === null ? null : (b.tempo / avg - 1) * 100; });
    var q = Math.max(3, Math.floor(n / 4)), startT = mean(tempoAt.slice(0, q)), endT = mean(tempoAt.slice(n - q));
    var flagged = bars.filter(function (b) { return b.pct !== null && Math.abs(b.pct) >= 5; });
    return { bpm: bpm, ts: ts, onsets: n, avg: avg, vsTarget: (avg / bpm - 1) * 100, sd: sd(dev), drift: (endT / startT - 1) * 100,
      bars: bars, flagged: flagged, t: t, dev: dev, duration: t[n - 1] - t[0] };
  }
  window.OSBTiming = { analyze: analyze };
})();
