/* Guitar or piano: one switch for the whole app. This holds everything the piano side needs: how to finger each chord
   with two hands, the keyboard diagrams, a piano sound made on the device, the falling-notes picture, and the 3D view
   that stands in wherever the 3D guitar would be. The other files ask Inst which instrument is in your hands. */
(function () {
  'use strict';
  var OPEN = [40, 45, 50, 55, 59, 64], SH = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'], FL = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'], BL = { 1: 1, 3: 1, 6: 1, 8: 1, 10: 1 }, LET = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  var now = 'guitar'; try { if (JSON.parse(localStorage.getItem('osb:inst') || '""') === 'piano') now = 'piano'; } catch (e) {}
  function is() { return now === 'piano'; }
  function mark() { document.documentElement.classList.toggle('piano', is()); [].forEach.call(document.querySelectorAll('[data-inst]'), function (b) { b.setAttribute('aria-pressed', b.dataset.inst === now); }); }
  function set(v) { v = v === 'piano' ? 'piano' : 'guitar'; if (v === now) return; now = v; try { localStorage.setItem('osb:inst', JSON.stringify(v)); } catch (e) {} mark(); document.dispatchEvent(new CustomEvent('osb:inst', { detail: v })); }
  function flat() { var A = window.OSBApp; return A && A.song() ? [1, 3, 5, 6, 8, 10].indexOf(A.key()) > -1 : true; }
  function nm(m, f) { return ((f == null ? flat() : f) ? FL : SH)[((m % 12) + 12) % 12]; }

  /* ---------- chords for two hands ---------- */
  var Q = { '': [0, 4, 7], 'm': [0, 3, 7], '5': [0, 7], '6': [0, 4, 7, 9], 'm6': [0, 3, 7, 9], '7': [0, 4, 7, 10], 'maj7': [0, 4, 7, 11], 'm7': [0, 3, 7, 10], 'mmaj7': [0, 3, 7, 11], 'dim': [0, 3, 6], 'dim7': [0, 3, 6, 9], 'm7b5': [0, 3, 6, 10], 'aug': [0, 4, 8], '7#5': [0, 4, 8, 10], 'sus2': [0, 2, 7], 'sus4': [0, 5, 7], '7sus4': [0, 5, 7, 10], 'add9': [0, 2, 4, 7], 'madd9': [0, 2, 3, 7], '9': [2, 4, 7, 10], 'm9': [2, 3, 7, 10], 'maj9': [2, 4, 7, 11], '11': [0, 5, 7, 10], '13': [4, 9, 10], '7b9': [1, 4, 7, 10], '7#9': [3, 4, 7, 10], '6/9': [2, 4, 7, 9] };
  function kind(q) { q = String(q || '').replace(/^M(aj)?(?=\d|$)/, 'maj').replace(/^(min|-)/, 'm').replace(/[()]/g, '').replace('Δ', 'maj7').replace('°', 'dim').replace('ø', 'm7b5').replace(/^\+$/, 'aug').replace(/^sus$/, 'sus4').replace(/^maj$/, ''); if (Q[q]) return q; var m = /^(maj7|maj9|m7b5|m7|m9|mmaj7|dim7|dim|aug|m6|madd9|m(?!aj)|7sus4|sus4|sus2|add9|13|11|9|7|6)/.exec(q); return m ? m[1] : ''; }
  function parse(name) { var m = /^([A-G])([#b♯♭]?)([^/]*)(?:\/([A-G])([#b♯♭]?))?/.exec(String(name || '')); if (!m) return null; var pc = function (l, a) { return (LET[l] + (/[#♯]/.test(a) ? 1 : a ? -1 : 0) + 12) % 12; }; return { pc: pc(m[1], m[2] || ''), q: kind(m[3]), bass: m[4] ? pc(m[4], m[5] || '') : null }; }
  /* the right hand stays around middle C and takes whichever inversion sits closest, so one chord is a short reach from
     the next; the left hand has the bass note */
  function voice(name, inv) {
    var c = parse(name); if (!c) return null; var iv = Q[c.q].map(function (i) { return (c.pc + i) % 12; }), best = null, k, n = iv.length;
    for (k = 0; k < n; k++) { var a = [], m = 48 + iv[k]; if (m < 55) m += 12; for (var j = 0; j < n; j++) { var x = m; if (j) { x = a[j - 1] + (((iv[(k + j) % n] - a[j - 1]) % 12) + 12) % 12; } a.push(x); } var mid = (a[0] + a[n - 1]) / 2, w = Math.abs(mid - 64); if (inv != null ? k === inv % n : !best || w < best.w) best = { a: a, w: w, k: k }; }
    var b = c.bass != null ? c.bass : c.pc, lh = 36 + b; if (lh < 41) lh += 12; if (lh >= best.a[0]) lh -= 12;
    var gap = best.a[1] - best.a[0], fg = n === 2 ? [1, 5] : n === 4 ? [1, 2, 3, 5] : best.k === 1 && gap < 4 ? [1, 2, 5] : [1, 3, 5];
    return { pc: c.pc, lh: [lh], rh: best.a, fg: fg, all: [lh].concat(best.a) };
  }
  function pcs(name) { var v = voice(name), o = {}; if (v) v.all.forEach(function (m) { o[m % 12] = 1; }); return Object.keys(o).map(Number); }
  function fl(name) { return /[#♯]/.test(name) ? false : /[A-G][b♭]/.test(name) ? true : null; }   // spell the notes the way the chord is spelled
  function words(name) { var v = voice(name), f = fl(name); return v ? 'left hand ' + nm(v.lh[0], f) + ', right hand ' + v.rh.map(function (m) { return nm(m, f); }).join(' ') : ''; }

  /* ---------- a small keyboard diagram, the size of a chord box ---------- */
  function whites(a, b) { var o = []; for (var m = a; m <= b; m++) if (!BL[m % 12]) o.push(m); return o; }
  function svg(name, inv) {
    var v = voice(name, inv); if (!v) return null; var lo = v.rh[0], hi = v.rh[v.rh.length - 1]; while (BL[lo % 12]) lo--; lo -= BL[(lo - 1) % 12] ? 2 : 1; if (BL[lo % 12]) lo--; var W = whites(lo, lo + 24).slice(0, 9); while (W[8] < hi) { W.shift(); W.push(W[W.length - 1] + (BL[(W[W.length - 1] + 1) % 12] ? 2 : 1)); }
    var ww = 9, h = 50, s = '<svg class="kbd" viewBox="0 0 84 74" role="img" aria-label="' + name.replace(/[<>&"]/g, '') + ' on the piano: ' + words(name) + '">', f = function (m) { var i = v.rh.indexOf(m); return i < 0 ? '' : v.fg[i]; };
    W.forEach(function (m, i) { var on = f(m), x = 1.5 + i * ww; s += '<rect x="' + x + '" y="2" width="' + ww + '" height="' + h + '" rx="1.4" class="kw' + (on ? ' on' : '') + '"/>' + (on ? '<text x="' + (x + ww / 2) + '" y="' + (h - 3) + '" class="kf">' + on + '</text>' : ''); });
    W.forEach(function (m, i) { if (!BL[(m + 1) % 12] || i === 8) return; var on = f(m + 1), x = 1.5 + (i + 1) * ww - 2.9; s += '<rect x="' + x + '" y="2" width="5.8" height="31" rx="1.2" class="kb' + (on ? ' on' : '') + '"/>' + (on ? '<text x="' + (x + 2.9) + '" y="30" class="kf">' + on + '</text>' : ''); });
    return { svg: s + '<text x="42" y="68" class="kl">Left hand ' + nm(v.lh[0], fl(name)) + '</text></svg>', barre: false, fav: false };
  }
  /* the same thing as notes for the 3D view */
  function board(name) {
    var NS = 'http://www.w3.org/2000/svg', root = document.createElementNS(NS, 'svg'), v = voice(name); if (!v) return { svg: root, lo: 48, hi: 72, strum: [] };
    v.all.forEach(function (m, i) { var g = document.createElementNS(NS, 'g'), t = document.createElementNS(NS, 'text'); g.setAttribute('class', 'n chord' + (m % 12 === v.pc ? ' root' : '') + (i ? ' rh' : ' lh')); g.setAttribute('data-m', m); t.textContent = nm(m); g.appendChild(t); root.appendChild(g); });
    return { svg: root, lo: v.all[0], hi: v.all[v.all.length - 1], strum: v.all.map(function (m) { return { m: m }; }) };
  }

  /* ---------- the sound: a struck string built from its partials, one buffer for every third key ---------- */
  var cache = {}, SR = 32000;
  function buf(C, m) {
    var r = Math.round((m - 21) / 3) * 3 + 21; if (cache[r]) return cache[r]; var f = 440 * Math.pow(2, (r - 69) / 12), len = Math.min(5.5, 6.5 - (r - 21) * 0.055), n = Math.floor(SR * Math.max(1.4, len)), b = C.createBuffer(1, n, SR), d = b.getChannelData(0), B = 0.00012 * Math.pow(2, (r - 50) / 14), K = Math.min(26, Math.floor(SR * 0.45 / f)), i, k;
    for (k = 1; k <= K; k++) {   // strings are stiff, so upper partials run sharp; each note is really two or three strings a hair apart
      var fk = f * k * Math.sqrt(1 + B * k * k); if (fk > SR * 0.46) break; var a = Math.pow(k, -1.15) * (Math.abs(Math.sin(k * Math.PI / 7.6)) + 0.08) * Math.exp(-k * (r - 30) * 0.0028), slow = 0.32 + (r - 21) * 0.028 + k * k * 0.004 + k * 0.07, fast = slow * 5.5;
      [[1, 0.6], [1.00042, 0.4]].forEach(function (q, j) { var w = 6.283185 * fk * q[0] / SR, c = 2 * Math.cos(w), y1 = Math.sin(-w + j * 0.9), y2 = Math.sin(-2 * w + j * 0.9), e1 = a * q[1] * 0.62, e2 = a * q[1] * 0.38, d1 = Math.exp(-fast / SR), d2 = Math.exp(-slow / SR); for (i = 0; i < n; i++) { var y = c * y1 - y2; y2 = y1; y1 = y; d[i] += y * (e1 + e2); e1 *= d1; e2 *= d2; } });
    }
    var lp = 0; for (i = 0; i < SR * 0.05; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.16; d[i] += lp * 0.35 * Math.exp(-i / (SR * 0.009)); } var mx = 0; for (i = 0; i < n; i++) mx = Math.max(mx, Math.abs(d[i])); for (i = 0; i < n; i++) d[i] *= 0.8 / mx * Math.min(1, i / 40) * Math.min(1, (n - i) / 3000);
    return cache[r] = { b: b, r: r };
  }
  function play(C, t, m, dur, vel, out, pan) {
    var q = buf(C, m), s = C.createBufferSource(), g = C.createGain(), lp = C.createBiquadFilter(), rel = m > 88 ? 1 : 0.09; s.buffer = q.b; s.playbackRate.value = Math.pow(2, (m - q.r) / 12); lp.type = 'lowpass'; lp.frequency.value = 1400 + vel * 11000; g.gain.setValueAtTime(vel, t); g.gain.setTargetAtTime(0.0001, t + dur, rel); s.connect(lp); lp.connect(g);
    var e = g; if (C.createStereoPanner) { e = C.createStereoPanner(); e.pan.value = pan == null ? Math.max(-0.6, Math.min(0.6, (m - 62) / 42)) : pan; g.connect(e); } e.connect(out || C.destination); s.start(t); s.stop(t + dur + rel * 8); return { g: g, end: t + dur };
  }
  function note(m, dur, vel) { var C = window.OSBApp && window.OSBApp.ctx(); if (C) play(C, C.currentTime + 0.01, m, dur || 1.1, vel || 0.42); }
  function warm(list) { var C = window.OSBApp && window.OSBApp.ctx(); if (!C) return; list = list.slice(); (function next() { if (!list.length || !is()) return; buf(C, list.shift()); setTimeout(next, 12); })(); }

  /* ---------- keys and falling notes on a canvas (lesson, follow along) ---------- */
  function span(ms, wide) { var lo = Math.min.apply(null, ms), hi = Math.max.apply(null, ms), need = wide ? 36 : 22; lo -= 1; hi += 1; while (hi - lo < need) { if ((lo + hi) / 2 > 62) lo--; else hi++; } while (BL[((lo % 12) + 12) % 12]) lo--; while (BL[hi % 12]) hi++; return [lo, hi]; }
  function lay(lo, hi, x, w) { var W = whites(lo, hi), ww = w / W.length, o = {}; W.forEach(function (m, i) { o[m] = [x + i * ww, ww, 0]; }); for (var m = lo; m <= hi; m++) if (BL[m % 12]) { var p = o[m - 1]; if (p) o[m] = [p[0] + ww - ww * 0.29, ww * 0.58, 1]; } return o; }
  var C2 = { l: ['#59c2ff', '#1673c9', 'rgba(70,170,255,'], r: ['#ffc861', '#ff8a1f', 'rgba(255,160,50,'] };
  function rr(g, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function roll(g, o) {   // o: {x,y,w,h, t, pps, lo, hi, notes:[{m,t,d,h}], bars:[t], now, next:{m:1}, wait}
    var kh = Math.max(74, Math.min(190, o.h * 0.27)), Y = o.y + o.h - kh, L = lay(o.lo, o.hi, o.x, o.w), on = {}, m, k, ff = '"Source Sans 3",system-ui,sans-serif';
    g.save(); g.beginPath(); g.rect(o.x, o.y, o.w, o.h); g.clip();
    for (m = o.lo; m <= o.hi; m++) if (m % 12 === 0 || m % 12 === 5) { g.fillStyle = m % 12 ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.13)'; g.fillRect(L[m][0], o.y, 1, Y - o.y); }
    (o.bars || []).forEach(function (b) { var y = Y - (b - o.t) * o.pps; if (y > o.y && y < Y) { g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(o.x, y, o.w, 1); } });
    o.notes.forEach(function (n) { var p = L[n.m]; if (!p) return; var y1 = Y - (n.t - o.t) * o.pps, hh = Math.max(16, n.d * o.pps - 4), y0 = y1 - hh, live = !o.wait && o.t >= n.t && o.t < n.t + n.d; if (live) on[n.m] = { c: C2[n.h], a: o.t - n.t }; if (y0 > Y || y1 < o.y) return; var c = C2[n.h], x = p[0] + 1.5, w = p[1] - 3, gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, p[2] ? c[1] : c[0]); gr.addColorStop(1, c[1]); g.save(); g.beginPath(); g.rect(o.x, o.y, o.w, Y - o.y); g.clip(); g.shadowColor = c[2] + (live ? '1)' : '.55)'); g.shadowBlur = live ? 26 : 9; g.fillStyle = gr; g.globalAlpha = n.dim ? 0.35 : 1; rr(g, x, y0, w, hh, Math.min(8, w / 2.4)); g.fill(); g.shadowBlur = 0; g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; g.stroke(); if (w > 13 && hh > 20 && y1 < Y + 6) { g.fillStyle = 'rgba(12,10,20,.88)'; g.font = '700 ' + Math.min(15, w * 0.56) + 'px ' + ff; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(nm(n.m), x + w / 2, y1 - 11); } g.restore(); });
    var lit = function (m) { var e = on[m], nx = o.next && o.next[m]; return e ? [e.c, 1, e.a] : o.held && o.held[m] ? [C2[o.held[m]], 1, 1] : nx ? [C2[nx], 0.45 + 0.25 * Math.sin(o.now / 210), 9] : null; };
    // the light a sounding key throws up its lane
    Object.keys(on).forEach(function (m) { var p = L[m], e = on[m], q = g.createLinearGradient(0, Y - 170, 0, Y); q.addColorStop(0, e.c[2] + '0)'); q.addColorStop(1, e.c[2] + '.5)'); g.fillStyle = q; g.fillRect(p[0] - 2, Y - 170, p[1] + 4, 170); for (k = 0; k < 7; k++) { var a = e.a * 1.5 + k * 0.143, f = a % 1; if (e.a > 1.4) break; g.fillStyle = 'rgba(255,240,210,' + (1 - f) * 0.8 + ')'; g.beginPath(); g.arc(p[0] + p[1] / 2 + Math.sin(k * 2.4 + m * 1) * (6 + f * 26), Y - 4 - f * 70, 1.8 * (1 - f) + 0.4, 0, 7); g.fill(); } });
    var bed = g.createLinearGradient(0, Y - 8, 0, Y); bed.addColorStop(0, '#2b1020'); bed.addColorStop(1, '#7c1230'); g.fillStyle = bed; g.fillRect(o.x, Y - 6, o.w, 6);
    for (m = o.lo; m <= o.hi; m++) if (!BL[m % 12]) { var p = L[m], e = lit(m), dn = e && e[1] === 1 ? 3 : 0, q = g.createLinearGradient(0, Y, 0, Y + kh); q.addColorStop(0, '#b9bcc6'); q.addColorStop(0.12, '#f3f2ee'); q.addColorStop(1, '#fffdf8'); g.fillStyle = q; rr(g, p[0] + 0.6, Y - 6, p[1] - 1.2, kh + 2 + dn, 5); g.save(); g.beginPath(); g.rect(o.x, Y, o.w, kh); g.clip(); rr(g, p[0] + 0.6, Y - 6, p[1] - 1.2, kh + 2 + dn, 5); g.fill(); if (e) { var z = g.createLinearGradient(0, Y, 0, Y + kh); z.addColorStop(0, e[0][1]); z.addColorStop(1, e[0][0]); g.globalAlpha = e[1]; g.fillStyle = z; g.fill(); g.globalAlpha = 1; } g.fillStyle = 'rgba(40,36,60,.28)'; g.fillRect(p[0] + p[1] - 0.8, Y, 1, kh); if (e || m % 12 === 0) { g.fillStyle = e ? '#170b04' : '#8a8794'; g.font = '700 ' + Math.min(17, p[1] * 0.5) + 'px ' + ff; g.textAlign = 'center'; g.fillText(m % 12 === 0 && !e ? 'C' + (m / 12 - 1) : nm(m), p[0] + p[1] / 2, Y + kh - 13); } g.restore(); }
    for (m = o.lo; m <= o.hi; m++) if (BL[m % 12] && L[m]) { var b = L[m], u = lit(m), bh = kh * 0.62 + (u && u[1] === 1 ? 2 : 0); g.fillStyle = 'rgba(0,0,0,.35)'; rr(g, b[0] + 2, Y, b[1], bh + 4, 3); g.fill(); var s = g.createLinearGradient(b[0], 0, b[0] + b[1], 0); s.addColorStop(0, '#050507'); s.addColorStop(0.25, '#3a3a44'); s.addColorStop(0.75, '#17171d'); s.addColorStop(1, '#050507'); g.fillStyle = s; rr(g, b[0], Y - 3, b[1], bh + 3, 3); g.fill(); if (u) { g.globalAlpha = u[1]; g.fillStyle = u[0][0]; rr(g, b[0], Y - 3, b[1], bh + 3, 3); g.fill(); g.globalAlpha = 1; g.fillStyle = '#170b04'; g.font = '700 ' + Math.min(13, b[1] * 0.62) + 'px ' + ff; g.textAlign = 'center'; g.fillText(nm(m), b[0] + b[1] / 2, Y + bh - 10); } }
    g.restore(); return Y;
  }

  /* ---------- the 3D view: whichever instrument is chosen, in the same box, behind the same handle ---------- */
  function mount(host, el, opts) {
    var got = {}, load = {}, cur = null, asleep = false, last = {}, cvG = host.querySelector('canvas'), cvP = null;
    function get(k) {
      if (load[k]) return load[k];
      if (k === 'piano') { cvP = document.createElement('canvas'); cvP.setAttribute('aria-label', '3D piano showing the keys to play'); cvG.after(cvP); }
      return load[k] = import(k === 'piano' ? './piano3d.js' : './guitar3d.js').then(function (m) { show(k); var o = Object.assign({}, opts); if (k === 'piano') o.canvas = cvP; return got[k] = m.mount(host, el, o); }).catch(function (e) { load[k] = null; if (k === 'piano' && cvP) { cvP.remove(); cvP = null; } throw e; });
    }
    function show(k) { cvG.style.display = k === 'guitar' ? '' : 'none'; if (cvP) cvP.style.display = k === 'piano' ? '' : 'none'; }
    function use(k) { return get(k).then(function (v) { if (k !== now) return use(now); show(k); Object.keys(got).forEach(function (x) { if (x !== k) got[x].pause(true); }); cur = v; v.pause(asleep); v.resize(); if (last.capo != null) v.setCapo(k === 'piano' ? 0 : last.capo); if (last.sync) v.sync(last.sync[0]); if (last.focus) v.focus.apply(v, last.focus); return v; }); }
    var api = { get kind() { return cur === got.piano ? 'piano' : 'guitar'; }, sync: function (o) { last.sync = [o]; if (cur) cur.sync(o); }, focus: function (a, b) { last.focus = [a, b]; if (cur) cur.focus(a, b); }, setCapo: function (c) { last.capo = c; if (cur) cur.setCapo(is() ? 0 : c); }, pause: function (p) { asleep = p; if (cur) cur.pause(p); }, resize: function () { if (cur) cur.resize(); }, view: function (n) { if (cur) cur.view(n); }, skin: function (n) { if (cur) cur.skin(n); }, hit: function (d) { if (cur) cur.hit(d); }, strum: function (l) { if (cur) cur.strum(l); } };
    document.addEventListener('osb:inst', function () { last.focus = null; use(now).catch(function () {}); });
    return use(now).then(function () { return api; });
  }

  /* ---------- the piano's own chord finder ---------- */
  var fd = { r: 0, q: '', inv: null };
  function finder() {
    var h = document.getElementById('pf-root'); if (!h) return; var R = FL, T = [['', 'Major'], ['m', 'Minor'], ['7', '7'], ['maj7', 'Major 7'], ['m7', 'Minor 7'], ['sus2', 'Sus 2'], ['sus4', 'Sus 4'], ['add9', 'Add 9'], ['6', '6'], ['9', '9'], ['dim', 'Diminished'], ['m7b5', 'Half dim.'], ['dim7', 'Dim. 7'], ['aug', 'Augmented'], ['5', '5']], n = R[fd.r].replace('♭', 'b') + fd.q, v = voice(n), k = Q[fd.q].length;
    h.innerHTML = '<div class="tabs" role="group" aria-label="Root note">' + R.map(function (x, i) { return '<button class="tab" type="button" data-r="' + i + '" aria-selected="' + (i === fd.r) + '">' + x + '</button>'; }).join('') + '</div><div class="tabs" role="group" aria-label="Chord type">' + T.map(function (t) { return '<button class="tab" type="button" data-q="' + t[0] + '" aria-selected="' + (t[0] === fd.q) + '">' + t[1] + '</button>'; }).join('') + '</div><div class="pf-now"><h3>' + n.replace('b', fd.r && FL[fd.r].length > 1 ? '♭' : 'b') + '</h3><p>' + words(n).replace(/^l/, 'L') + '.</p></div><div class="pf-inv">' + Array.apply(null, { length: k }).map(function (_, i) { var d = svg(n, i), w = voice(n, i); return '<figure class="shape"><figcaption>' + (w.rh[0] % 12 === w.pc ? 'Root at the bottom' : nm(w.rh[0]) + ' at the bottom') + '</figcaption>' + d.svg + (w.rh.join() === v.rh.join() ? '<p>The one your songs use</p>' : '') + '<button class="btn sm" type="button" data-hear="' + i + '">Hear it</button></figure>'; }).join('') + '</div><p class="fine">Numbers are right-hand fingers: 1 is the thumb, 5 the little finger. Same notes in a different order are called inversions; picking the nearest one keeps your hand still between chords.</p>';
    h.onclick = function (e) { var b = e.target.closest('button'); if (!b) return; var d = b.dataset; if (d.hear) { var w = voice(n, +d.hear), C = window.OSBApp.ctx(); w.all.forEach(function (m, i) { play(C, C.currentTime + 0.03 + i * 0.02, m, 1.8, 0.3); }); return; } if (d.r) fd.r = +d.r; else if (d.q != null) fd.q = d.q; finder(); };
  }

  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-inst]'); if (b) set(b.dataset.inst); });
  document.addEventListener('osb:inst', function () { if (is()) { finder(); warm([48, 51, 54, 57, 60, 63, 66, 69, 72, 45, 42]); } });
  document.addEventListener('osb:ready', function () { mark(); if (is()) finder(); }); mark();
  window.Inst = { is: is, set: set, name: nm, voice: voice, pcs: pcs, words: words, svg: svg, board: board, midi: function (d) { return d.m != null ? +d.m : OPEN[+d.s] + +d.f; }, play: play, note: note, warm: warm, roll: roll, span: span, mount: mount, parse: parse };
})();
