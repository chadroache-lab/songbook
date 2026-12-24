/* Worker for stems.js. Pulls the guitar and the vocals out of a piece of a recording, on this device.
   Model: Hybrid Transformer Demucs, 6 sources (MIT, Meta), cut to 2.6-second pieces so it fits in a phone's memory. */
var S = 114688, HOP = 1024, N = 4096, T = 112, PAD = 1536, sess = null, ort_ = null;
var CHECK = [0.003575, 0.002207, 0.0008306, -0.003712, -0.003228, -0.001359, 0.003908, 0.004376, 0.0003298, -0.003492, -0.003969, -0.0002293, -0.0005343, -0.0009294, -0.001618, 0.003737, 0.005957, 0.003906, -0.001492, -0.001683, -0.002669, 0.001734, 0.002053, 0.002579];

/* ---------- Fourier transform, 4096 points ---------- */
var win = new Float64Array(N), cs = new Float64Array(N / 2), sn = new Float64Array(N / 2), rev = new Uint16Array(N);
(function () { for (var i = 0; i < N; i++) { win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N); var r = 0; for (var b = 0; b < 12; b++) if (i >> b & 1) r |= 1 << (11 - b); rev[i] = r; } for (i = 0; i < N / 2; i++) { cs[i] = Math.cos(2 * Math.PI * i / N); sn[i] = Math.sin(2 * Math.PI * i / N); } })();
function fft(re, im) {
  for (var i = 0; i < N; i++) { var j = rev[i]; if (j > i) { var t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (var w = 1; w < N; w <<= 1) for (var st = N / (2 * w), a = 0; a < N; a += 2 * w) for (var k = 0; k < w; k++) { var c = cs[k * st], s = -sn[k * st], p = a + k, q = p + w, x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c; re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y; }
}
var A = new Float64Array(N), B = new Float64Array(N), root = Math.sqrt(N);
/* left and right go through one transform as the two halves of a complex number */
function spec(x) {
  var L = S + 2 * PAD, P = [0, 1].map(function (c) { var o = new Float32Array(L + N), at = c * S, off = PAD + N / 2; for (var i = 0; i < o.length; i++) { var j = i - off; while (j < 0 || j >= S) j = j < 0 ? -j : 2 * (S - 1) - j; o[i] = x[at + j]; } return o; }), out = new Float32Array(4 * 2048 * T);
  for (var t = 0; t < T; t++) {
    var s = (t + 2) * HOP; for (var i = 0; i < N; i++) { A[i] = P[0][s + i] * win[i]; B[i] = P[1][s + i] * win[i]; } fft(A, B);
    for (var k = 0; k < 2048; k++) { var m = (N - k) % N, z = 2048 * T; out[k * T + t] = (A[k] + A[m]) / 2 / root; out[z + k * T + t] = (B[k] - B[m]) / 2 / root; out[2 * z + k * T + t] = (B[k] + B[m]) / 2 / root; out[3 * z + k * T + t] = (A[m] - A[k]) / 2 / root; }
  }
  return out;
}
var norm = new Float64Array(S); (function () { var off = PAD + N / 2; for (var t = 0; t < T + 4; t++) for (var i = 0; i < N; i++) { var j = t * HOP + i - off; if (j >= 0 && j < S) norm[j] += win[i] * win[i]; } })();
function wave(sp, at, add, from) {   // sp holds [L.re, L.im, R.re, R.im]
  var out = new Float32Array(2 * S), z = 2048 * T, off = PAD + N / 2, i, k;
  for (var t = 0; t < T; t++) {
    A.fill(0); B.fill(0);   // inverse by swapping real and imaginary parts
    for (k = 0; k < 2048; k++) { var j = at + k * T + t, lr = sp[j], li = sp[z + j], rr = sp[2 * z + j], ri = sp[3 * z + j]; if (!k) { li = 0; ri = 0; } B[k] = lr - ri; A[k] = li + rr; if (k) { B[N - k] = lr + ri; A[N - k] = rr - li; } }
    fft(A, B); var s = (t + 2) * HOP - off; for (i = 0; i < N; i++) { j = s + i; if (j >= 0 && j < S) { out[j] += B[i] * win[i] / root; out[S + j] += A[i] * win[i] / root; } }
  }
  for (i = 0; i < S; i++) { out[i] = out[i] / norm[i] + add[from + i]; out[S + i] = out[S + i] / norm[i] + add[from + S + i]; }
  return out;
}
/* ---------- the model ---------- */
function get(base, say) {
  var parts = [], got = 0, all = 61732337;
  return [0, 1, 2, 3].reduce(function (p, n) { return p.then(function () { return fetch(base + 'model.bin.' + n); }).then(function (r) { if (!r.ok) throw new Error('download'); var rd = r.body && r.body.getReader(); if (!rd) return r.arrayBuffer().then(function (b) { parts.push(new Uint8Array(b)); got += b.byteLength; say(got / all); }); return (function go() { return rd.read().then(function (q) { if (q.done) return; parts.push(q.value); got += q.value.length; say(got / all); return go(); }); })(); }); }, Promise.resolve()).then(function () { var o = new Uint8Array(got), at = 0; parts.forEach(function (p) { o.set(p, at); at += p.length; }); if (got !== all) throw new Error('download'); return o; });
}
function infer(x, m) { return sess.run({ mix: new ort_.Tensor('float32', x, [1, 2, S]), mag: new ort_.Tensor('float32', m, [1, 4, 2048, T]) }).then(function (r) { return Promise.all([r.spec_out.getData(), r.wave_out.getData()]).then(function (d) { r.spec_out.dispose(); r.wave_out.dispose(); return d; }); }); }
function init(d) {
  var gpu = d.gpu; importScripts(d.base + (gpu ? 'ort.webgpu.min.js' : 'ort.wasm.min.js')); ort_ = self.ort; ort_.env.wasm.numThreads = 1; ort_.env.wasm.wasmPaths = d.base; ort_.env.logLevel = 'error';
  return get(d.base, function (p) { postMessage({ say: 'load', p: p }); }).then(function (b) { postMessage({ say: 'start' }); return ort_.InferenceSession.create(b, { executionProviders: [gpu ? 'webgpu' : 'wasm'], enableCpuMemArena: false, graphOptimizationLevel: 'all' }); }).then(function (s) {
    sess = s; if (!gpu) return;
    /* some graphics chips give wrong answers without an error, so a known pattern is tried first */
    var q = 7, r = function () { q = q * 16807 % 2147483647; return q / 2147483647 - 0.5; }; return infer(Float32Array.from({ length: 2 * S }, r), Float32Array.from({ length: 4 * 2048 * T }, r)).then(function (o) { var st = Math.floor(o[0].length / 24), n = 0, e = 0; CHECK.forEach(function (v, i) { n += v * v; e += Math.pow(v - o[0][1000 + i * st], 2); }); if (!(e < n * 0.002)) throw new Error('gpu-wrong'); });
  });
}
onmessage = function (ev) {
  var d = ev.data; if (d.op === 'init') init(d).then(function () { postMessage({ say: 'ready' }); }, function (e) { postMessage({ say: 'fail', why: String(e && e.message || e) }); });
  else infer(d.x, spec(d.x)).then(function (o) { var z = 4 * 2048 * T, v = wave(o[0], 0, o[1], 0), g = wave(o[0], z, o[1], 2 * S); postMessage({ say: 'piece', i: d.i, v: v, g: g }, [v.buffer, g.buffer]); }, function (e) { postMessage({ say: 'fail', why: String(e && e.message || e) }); });
};
