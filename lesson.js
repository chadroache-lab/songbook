/* The lesson screen: the tab runs past a glowing playhead above an angled neck, notes light up as they sound, the
   next ones wait as outlines, and slides, bends and hammer-ons are drawn as movements. It plays your own recording
   (slowed without changing pitch, or looped), and in "Wait for me" it stops at each note until it hears you play it. */
(function () {
  'use strict';
  var A, P, V = null, cv, g, L = null, OPEN = [40, 45, 50, 55, 59, 64], raf = 0, W = 0, H = 0;
  var AMB = '#ffb02e', HOT = '#ff8a1f', ICE = '#dfe9ff';
  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---------- what is played, and when ---------- */
  function clockOf(o) {   // beats to seconds: the recording's own beats when it has them, the song's tempo when not
    var B = A.store.get(A.sk('beats'), null), per = 60 / (o.bpm || A.song().bpm || 90);
    if (!o.rec || !B || B.length < 4 || o.at == null) return { at: function (b) { return b * per; }, rec: false, per: per };
    return { rec: true, per: (B[B.length - 1] - B[0]) / (B.length - 1), at: function (b) { b += o.at; var i = clamp(Math.floor(b), 0, B.length - 2); return B[i] + (b - i) * (B[i + 1] - B[i]); } };
  }
  function pn() { return window.Inst.is(); }
  function mi(n) { return n.pm != null ? n.pm : OPEN[n.s] + n.f + off(n) + (pn() && n.bend || 0); }   // the pitch; a key cannot bend, so the piano plays the note a bend arrives at
  function link(ev) { ev.forEach(function (e, i) { e.n.forEach(function (q) { if (q.k) for (var j = i - 1; j >= Math.max(0, i - 3); j--) { var p = ev[j].n.filter(function (x) { return x.s === q.s; })[0]; if (p) { q.from = p.f; p.to = q.f; p.toK = q.k; p.toT = e.t; break; } } if (!q.from && q.from !== 0) q.k = null; }); }); }
  function fromClip(t, rec) {   // a tab read from a video or recording: every note has its own time, to the hundredth
    var ev = [], C = window.Clip, su = C.setup(t.tuning); t.notes.forEach(function (n, i) { var e = ev[ev.length - 1], q = { s: n.s, f: n.f, m: n.m, k: n.k, bend: n.bend, vib: n.vib, q: n.q, d: Math.max(0.1, n.d), at: i }; if (e && n.t - e.t < 0.045 && !e.n.some(function (x) { return x.s === n.s; })) e.n.push(q); else ev.push({ t: n.t, b: i, n: [q] }); });
    link(ev); ev.forEach(function (e) { var c = C.chord(e.n.map(function (n) { return n.m; })); if (c) e.name = c; }); return { ev: ev, rec: rec, per: 0.55, parts: ev.length ? C.phrases(ev).map(function (p, i) { return { a: p[0], b: p[1], name: 'Phrase ' + (i + 1) }; }) : [], kind: 'tab', clip: t, capo: Math.max(0, su.capo), snd: su.capo, drop: su.tuning[0] === 38 ? 2 : 0 };
  }
  function off(n) { return L.d.snd - (L.d.drop && n.s === 0 ? L.d.drop : 0); }   // what this string adds to its fret number
  function fromTab(t, rec) {
    if (t.notes) return fromClip(t, rec);
    var r = window.FollowAlong.parseTab(t.text, t.per || 4), c = clockOf({ rec: rec, at: t.at, bpm: t.bpm }), ev = [];
    r.notes.forEach(function (n) { var z = c.at(n.b), last = ev[ev.length - 1]; var q = { s: n.s, f: n.f, k: n.k, bend: n.bend, vib: n.vib, d: Math.max(0.12, c.at(n.b + n.d) - z) }; if (last && Math.abs(last.t - z) < 0.02) last.n.push(q); else ev.push({ t: z, b: n.b, n: [q] }); });
    link(ev);
    var parts = [], cur = 0; for (var i = 1; i < ev.length; i++) if (ev[i].b - ev[cur].b >= 8 - 0.01 || (ev[i].b - ev[i - 1].b > 2.5 && i - cur > 2)) { parts.push([cur, i - 1]); cur = i; } if (ev.length) parts.push([cur, ev.length - 1]); if (parts.length > 1 && parts[parts.length - 1][1] - parts[parts.length - 1][0] < 2) { var x = parts.pop(); parts[parts.length - 1][1] = x[1]; }
    return { ev: ev, rec: c.rec, per: c.per, parts: parts.map(function (p, i) { return { a: p[0], b: p[1], name: 'Phrase ' + (i + 1) }; }), kind: 'tab', capo: t.shift > 0 && t.shift < 8 ? t.shift : 0, snd: t.shift ? (t.shift > 7 ? t.shift - 12 : t.shift) : Math.min(0, A.capo()) };
  }
  function fromChords(rec) {
    var bars = A.bars(), M = A.store.get(A.sk('marks'), []) || [], song = A.song(), bpb = parseInt(song.time, 10) || 4, len = bpb * 60 / (song.bpm || 90), ok = rec && M.length === bars.length && bars.length, ev = [], parts = [];
    bars.forEach(function (b, i) { var t = ok ? M[i] : i * len, s = A.shape(b.deg), v2 = pn() && window.Inst.voice(s.name), f = v2 || A.shapeFor(s.name); if (typeof t !== 'number' || !f) return; var nx = ok ? M[i + 1] : (i + 1) * len, d = typeof nx === 'number' ? Math.max(0.3, nx - t) : len, n = []; if (v2) v2.all.forEach(function (m, k) { n.push({ s: k, f: 0, d: d, pm: m, h: k ? 'r' : 'l' }); }); else f.f.forEach(function (v, k) { if (v >= 0) n.push({ s: k, f: v, d: d }); }); ev.push({ t: t, b: i * bpb, n: n, name: s.name, svg: s.svg, si: b.si }); var p = parts[parts.length - 1]; if (p && p.si === b.si) p.b = ev.length - 1; else parts.push({ si: b.si, a: ev.length - 1, b: ev.length - 1, name: (song.sections[b.si] || {}).name || 'Part' }); });
    return { ev: ev, rec: !!ok, per: len / bpb, parts: parts, kind: 'chords', capo: Math.max(0, A.capo()), snd: A.capo() };
  }

  /* ---------- the neck, drawn in perspective ---------- */
  var cam = { x: 5, tx: 5 }, NUT = 0, TOP = 24, geo = {};
  function fx(f) { return 30 * (1 - Math.pow(2, -f / 12)); }   // distance from the nut, in the same units as string spacing
  function mid(f) { return f <= 0 ? -0.55 : (fx(f) + fx(f - 1)) / 2 + (fx(f) - fx(f - 1)) * 0.16; }
  function setGeo() { var tall = H > W; geo.top = tall ? 150 : Math.min(170, H * 0.3); geo.ang = (tall ? -34 : -15) * Math.PI / 180; geo.k = tall ? W / 12.5 : Math.min(W / 19, H / 11.5); geo.cx = W * (tall ? 0.46 : 0.5); geo.cy = geo.top + (H - geo.top) * (tall ? 0.46 : 0.54); }
  function pt(x, y, z) {   // x along the neck, y across it (-1 low E to 1 high e), z above the wood
    var X = (x - cam.x), Y = -y * (1.5 + x * 0.012), c = Math.cos(geo.ang), s = Math.sin(geo.ang), u = X * c - Y * s, v = X * s + Y * c, d = 1 / (1 - v * 0.028 + u * 0.004);
    return [geo.cx + u * geo.k * d, geo.cy + (v * 0.94 - (z || 0)) * geo.k * d, geo.k * d];
  }
  function sy(s) { return (s - 2.5) / 2.5 * 0.86; }
  function poly(a) { g.beginPath(); a.forEach(function (p, i) { var q = pt(p[0], p[1], p[2]); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.closePath(); }
  function bg(now) {
    g.fillStyle = '#0b0a10'; g.fillRect(0, 0, W, H);
    [[0.16, 0.3, '#3a2140', 0.55], [0.86, 0.22, '#1d3350', 0.6], [0.7, 0.88, '#44260f', 0.6], [0.08, 0.92, '#122b33', 0.5]].forEach(function (b, i) { var x = W * b[0] + Math.sin(now / 5200 + i * 2) * 26, y = H * b[1] + Math.cos(now / 6100 + i) * 20, r = Math.max(W, H) * b[3], q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, b[2]); q.addColorStop(1, 'rgba(11,10,16,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); });
  }
  function neck(now, t) {
    var a = pt(0, 0), b = pt(fx(17), 0), gr = g.createLinearGradient(a[0], a[1], b[0], b[1]), i, s;
    // body, with its sound hole, then the head
    g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 40; g.shadowOffsetY = 18;
    var bd = [], x0 = fx(15); for (i = 0; i <= 40; i++) { var th = Math.PI * (0.5 + i / 40), cut = i > 27 ? 0.62 : 1; bd.push([x0 + 5.5 + Math.cos(th) * 5.8, Math.sin(th) * 5.2 * cut]); } bd.push([x0 + 24, -5.6]); bd.push([x0 + 24, 5.2]);
    var q0 = pt(x0, 0), wood = g.createRadialGradient(q0[0], q0[1], 0, q0[0], q0[1], geo.k * 16); wood.addColorStop(0, '#c67a34'); wood.addColorStop(0.55, '#8a4417'); wood.addColorStop(1, '#2a1006'); g.fillStyle = wood; poly(bd); g.fill(); g.restore();
    g.strokeStyle = 'rgba(255,226,180,.5)'; g.lineWidth = 2; poly(bd); g.stroke();
    g.fillStyle = '#4c2610'; poly([[0, -0.98], [-1.1, -1.35], [-6.2, -1.55], [-6.9, -0.7], [-6.6, 0.1], [-6.9, 0.8], [-6.2, 1.5], [-1.1, 1.35], [0, 0.98]]); g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 26; g.shadowOffsetY = 14; g.fill(); g.restore(); g.strokeStyle = 'rgba(255,214,160,.28)'; g.stroke();
    for (s = 0; s < 6; s++) { var pg = [-1.6 - (s % 3) * 1.6, s < 3 ? -1.12 : 1.12], q = pt(pg[0], pg[1], 0.1), k = pt(pg[0], pg[1] * 1.75, 0); g.strokeStyle = '#8d949e'; g.lineWidth = 0.14 * q[2]; g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(k[0], k[1]); g.stroke(); g.fillStyle = '#d5dae2'; g.beginPath(); g.ellipse(k[0], k[1], 0.3 * k[2], 0.2 * k[2], geo.ang, 0, 7); g.fill(); g.beginPath(); g.arc(q[0], q[1], 0.17 * q[2], 0, 7); g.fill(); }
    // fingerboard
    var E = fx(20); gr.addColorStop(0, '#2a1710'); gr.addColorStop(0.5, '#3b2116'); gr.addColorStop(1, '#23130d'); g.save(); g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 24; g.shadowOffsetY = 16; g.fillStyle = '#7d4a22'; poly([[0, -1.05, 0], [E, -1.05, 0], [E, 1.05, 0], [0, 1.05, 0]]); g.fill(); g.restore(); g.fillStyle = gr; poly([[0, -1], [E, -1], [E, 1], [0, 1]]); g.fill();
    g.lineWidth = 1; for (i = 0; i < 26; i++) { var y = -0.97 + i * 0.0776, wob = Math.sin(i * 12.9) * 0.02; g.strokeStyle = i % 3 ? 'rgba(255,190,130,.045)' : 'rgba(0,0,0,.2)'; var m0 = pt(0, y), m1 = pt(E / 2, y + wob), m2 = pt(E, y); g.beginPath(); g.moveTo(m0[0], m0[1]); g.quadraticCurveTo(m1[0], m1[1], m2[0], m2[1]); g.stroke(); }
    [3, 5, 7, 9, 12, 15, 17, 19].forEach(function (f) { (f === 12 ? [-0.52, 0.52] : [0]).forEach(function (y) { var q = pt((fx(f) + fx(f - 1)) / 2, y); g.fillStyle = 'rgba(236,230,214,.82)'; g.beginPath(); g.ellipse(q[0], q[1], 0.17 * q[2], 0.15 * q[2], geo.ang, 0, 7); g.fill(); }); });
    for (i = 1; i <= 20; i++) { var p = pt(fx(i), -1, 0.05), r = pt(fx(i), 1, 0.05), fg = g.createLinearGradient(p[0], p[1], r[0], r[1]); fg.addColorStop(0, '#8b8f97'); fg.addColorStop(0.45, '#f2f4f8'); fg.addColorStop(1, '#8b8f97'); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 0.13 * p[2]; g.beginPath(); g.moveTo(p[0] + 2, p[1] + 2); g.lineTo(r[0] + 2, r[1] + 2); g.stroke(); g.strokeStyle = fg; g.lineWidth = 0.085 * p[2]; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(r[0], r[1]); g.stroke(); }
    g.fillStyle = '#ece6d4'; poly([[-0.2, -1.02, 0.1], [0, -1.02, 0.1], [0, 1.02, 0.1], [-0.2, 1.02, 0.1]]); g.fill();
    if (L.d.capo > 0) { var c = fx(L.d.capo) - 0.25; g.fillStyle = '#c9ccd4'; poly([[c - 0.18, -1.15, 0.2], [c + 0.14, -1.15, 0.2], [c + 0.14, 1.15, 0.2], [c - 0.18, 1.15, 0.2]]); g.fill(); }
    var act = {}; L.now.forEach(function (n) { act[n.f + L.d.capo] = 1; }); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (i = 1; i <= 19; i++) { var z = pt((fx(i) + fx(i - 1)) / 2, -1.42), hot = act[i]; g.font = (hot ? '700 ' : '500 ') + Math.round(clamp(z[2] * (hot ? 0.46 : 0.36), 10, 24)) + 'px "Source Sans 3",system-ui,sans-serif'; g.fillStyle = hot ? AMB : 'rgba(235,230,220,.62)'; g.fillText(i, z[0], z[1]); }
    for (s = 0; s < 6; s++) strings(s, now, t);
  }
  function strings(s, now, t) {
    var y = sy(s), a = pt(-0.1, y, 0.16), b = pt(fx(20) + 12, y * 1.05, 0.2), e = null; L.now.forEach(function (n) { if (n.s === s) e = n; });
    var w = (0.03 + (5 - s) * 0.0115) * a[2], col = s < 4 ? ['#6d5a3c', '#e6cf9c'] : ['#777d88', '#eef2f8'];
    g.lineCap = 'round'; g.strokeStyle = 'rgba(0,0,0,.42)'; g.lineWidth = w; g.beginPath(); g.moveTo(a[0], a[1] + 0.13 * a[2]); g.lineTo(b[0], b[1] + 0.13 * b[2]); g.stroke();
    var path = function () { g.beginPath(); g.moveTo(a[0], a[1]); if (e) { var age = Math.max(0, t - e.t0), f = pt(fx(e.f + L.d.capo) || 0, y, 0.16), amp = 0.12 * f[2] * Math.exp(-age * 2.6), n = 26, i; if (e.bend) { var up = e.bend * 0.16 * clamp(age / Math.max(0.12, e.d * 0.4), 0, 1), k = pt(mid(e.f + L.d.capo), y + (s > 2 ? -up : up), 0.16); e.pk = k; g.lineTo(k[0], k[1]); f = k; } else g.lineTo(f[0], f[1]); for (i = 1; i <= n; i++) { var u = i / n; g.lineTo(f[0] + (b[0] - f[0]) * u, f[1] + (b[1] - f[1]) * u + Math.sin(u * Math.PI) * Math.sin(now / 9 + u * 9) * amp); } } else g.lineTo(b[0], b[1]); };
    if (e) { g.save(); g.shadowColor = HOT; g.shadowBlur = 18; g.strokeStyle = 'rgba(255,176,46,.75)'; g.lineWidth = w * 1.8; path(); g.stroke(); g.restore(); }
    g.strokeStyle = col[0]; g.lineWidth = w * 1.25; path(); g.stroke(); g.strokeStyle = col[1]; g.lineWidth = w * 0.6; path(); g.stroke();
    var h = [-1.6 - (s % 3) * 1.6, s < 3 ? -1.12 : 1.12], q = pt(h[0], h[1], 0.14); g.lineWidth = w * 0.7; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(q[0], q[1]); g.stroke();
  }
  function spot(n) { return n.pk && n.on ? n.pk : pt(mid(n.f + L.d.capo), sy(n.s), 0.2); }
  function label(q, r, txt, col) { g.font = '700 ' + Math.round(r * 1.12) + 'px "Source Sans 3",system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(txt, q[0], q[1] + r * 0.06); }
  function marks(t, now) {
    var ev = L.d.ev, i = L.i, nx = ev[i + 1], cur = ev[i], after = ev[i + 2], T = L.wait ? now / 1000 : t;
    // the note after next, faintly, then the next one as an outline that fills as it arrives
    if (after && L.d.kind === 'tab') after.n.forEach(function (n) { var q = spot(n), r = 0.3 * q[2]; g.strokeStyle = 'rgba(223,233,255,.28)'; g.lineWidth = 1.5; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.stroke(); });
    if (nx) { var gap = nx.t - (cur ? cur.t : nx.t - 1.5), left = L.wait ? 0 : nx.t - t, lead = Math.min(1.6, Math.max(0.35, gap)), u = clamp(1 - left / lead, 0, 1); if (left < Math.max(lead, L.d.kind === 'chords' ? 2.2 : 0)) nx.n.forEach(function (n) {
      var q = spot(n), r = 0.34 * q[2], pulse = L.wait ? 0.5 + 0.5 * Math.sin(now / 220) : u; g.strokeStyle = ICE; g.globalAlpha = 0.45 + 0.55 * pulse; g.lineWidth = 2.4; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.stroke(); g.fillStyle = 'rgba(223,233,255,' + (0.08 + 0.2 * pulse) + ')'; g.fill(); label(q, r, n.f ? n.f : '0', '#fff'); g.globalAlpha = 1;
      if (!L.wait) { g.strokeStyle = 'rgba(223,233,255,' + 0.6 * u + ')'; g.lineWidth = 1.5; g.beginPath(); g.arc(q[0], q[1], r + (1 - u) * 1.1 * q[2], 0, 7); g.stroke(); }
      if (L.d.kind === 'tab' && nx.n.length < 3 && !L.wait) {   // a drop of light travels there from the last note
        var fr = cur && (cur.n.filter(function (x) { return x.s === n.s; })[0] || cur.n[0]), o = fr ? spot(fr) : [q[0], q[1] - 5 * q[2], q[2]], hgt = 1.5 * q[2] + Math.hypot(q[0] - o[0], q[1] - o[1]) * 0.22, e = u * u * (3 - 2 * u); for (var k = 0; k < 7; k++) { var v = Math.max(0, e - k * 0.035), x = o[0] + (q[0] - o[0]) * v, y = o[1] + (q[1] - o[1]) * v - Math.sin(Math.PI * v) * hgt; g.fillStyle = 'rgba(255,255,255,' + (0.9 - k * 0.12) + ')'; g.beginPath(); g.arc(x, y, (0.12 - k * 0.012) * q[2], 0, 7); g.fill(); }
      }
    }); }
    L.now.forEach(function (n) {
      var age = Math.max(0, t - n.t0), q = spot(n), r = 0.4 * q[2], life = L.wait ? 1 : clamp(1 - (age - n.d) / 0.25, 0, 1), pop = 1 + 0.35 * Math.exp(-age * 9);
      if (n.toK === '/' && n.toT) { var u = clamp((t - n.t0) / Math.max(0.1, n.toT - n.t0), 0, 1), d = pt(mid(n.to + L.d.capo), sy(n.s), 0.2), gl = g.createLinearGradient(q[0], q[1], d[0], d[1]); gl.addColorStop(0, 'rgba(255,138,31,.15)'); gl.addColorStop(1, 'rgba(255,196,90,.95)'); g.strokeStyle = gl; g.lineWidth = r * 0.8; g.lineCap = 'round'; g.beginPath(); g.moveTo(q[0], q[1]); q = [q[0] + (d[0] - q[0]) * u, q[1] + (d[1] - q[1]) * u, q[2]]; g.lineTo(q[0], q[1]); g.stroke(); }
      if (n.vib) q = [q[0], q[1] + Math.sin(now / 45) * 0.05 * q[2], q[2]];
      g.globalAlpha = life; var h = g.createRadialGradient(q[0], q[1], r * 0.4, q[0], q[1], r * 3.2 * pop); h.addColorStop(0, 'rgba(255,170,50,.75)'); h.addColorStop(1, 'rgba(255,120,20,0)'); g.fillStyle = h; g.beginPath(); g.arc(q[0], q[1], r * 3.2 * pop, 0, 7); g.fill();
      g.fillStyle = '#1a0f06'; g.beginPath(); g.arc(q[0], q[1], r * pop, 0, 7); g.fill(); g.strokeStyle = AMB; g.lineWidth = 0.09 * q[2]; g.stroke(); label(q, r, n.f ? n.f : '0', '#ffe2ae'); if (n.bend) { g.font = '600 ' + Math.round(r) + 'px "Source Sans 3",system-ui,sans-serif'; g.fillStyle = '#ffe2ae'; g.fillText(bendTxt(n.bend), q[0] + r * 2.1, q[1] - r * 1.3); } g.globalAlpha = 1;
      if (age < 0.35) for (var k = 0; k < 6; k++) { var an = k * 1.05 + n.s, ds = r + age * 5 * q[2] * 0.6; g.fillStyle = 'rgba(255,214,140,' + (1 - age / 0.35) + ')'; g.beginPath(); g.arc(q[0] + Math.cos(an) * ds, q[1] + Math.sin(an) * ds * 0.7, 2, 0, 7); g.fill(); }
    });
  }
  function bendTxt(b) { return b === 1 ? '½' : b === 2 ? 'full' : b === 3 ? '1½' : b / 2; }
  function strip(t) {
    var h = clamp(H * 0.2, 92, 128), y0 = 14, m = 14, sp = (h - 26) / 5, px = L.pps || 120, X = W * (W < 600 ? 0.26 : 0.3), i;
    g.fillStyle = 'rgba(14,13,20,.72)'; rr(m, y0, W - 2 * m, h, 14); g.fill(); g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1; g.stroke(); g.save(); rr(m, y0, W - 2 * m, h, 14); g.clip();
    var ly = function (s) { return y0 + 13 + (5 - s) * sp; }; for (i = 0; i < 6; i++) { g.strokeStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.moveTo(m, ly(i)); g.lineTo(W - m, ly(i)); g.stroke(); }
    var B = L.d.rec && L.barT; if (B) B.forEach(function (b) { var x = X + (b - t) * px; if (x > m && x < W - m) { g.strokeStyle = 'rgba(255,255,255,.26)'; g.beginPath(); g.moveTo(x, ly(5)); g.lineTo(x, ly(0)); g.stroke(); } });
    g.textAlign = 'center'; g.textBaseline = 'middle'; var fs = clamp(sp * 0.98, 12, 19); L.ly = ly; L.d.ev.forEach(function (e, k) {
      var x = X + (e.t - t) * px; if (x < m - 260 || x > W + 30) return; var past = k < L.i || (k === L.i && !L.wait), on = k === L.i;
      e.n.forEach(function (n) {
        var y = ly(n.s), c = on ? '#ffd27a' : past ? 'rgba(255,176,46,.62)' : '#fff'; if (n.to != null && n.toT) { var x2 = X + (n.toT - t) * px; g.strokeStyle = c; g.lineWidth = 1.6; g.beginPath(); if (n.toK === '/') { var up = n.to > n.f ? 1 : -1; g.moveTo(x + fs * 0.7, y + up * 4); g.lineTo(x2 - fs * 0.7, y - up * 4); } else { g.moveTo(x, y - fs * 0.6); g.quadraticCurveTo((x + x2) / 2, y - fs * 1.35, x2, y - fs * 0.6); } g.stroke(); }
        if (n.bend) { g.strokeStyle = c; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + fs * 0.6, y); g.quadraticCurveTo(x + fs * 1.5, y, x + fs * 1.5, y - fs * 1.1); g.stroke(); g.fillStyle = c; g.font = '600 ' + Math.round(fs * 0.72) + 'px "Source Sans 3",system-ui,sans-serif'; g.fillText(bendTxt(n.bend), x + fs * 1.6, y - fs * 1.5); }
        g.font = '700 ' + Math.round(fs) + 'px "Source Sans 3",system-ui,sans-serif'; var w = g.measureText(n.f).width + 6; g.fillStyle = 'rgba(14,13,20,.94)'; g.fillRect(x - w / 2, y - fs * 0.5, w, fs); if (on) { g.shadowColor = AMB; g.shadowBlur = 12; } g.fillStyle = c; if (n.q) g.globalAlpha = 0.6; g.fillText(n.f, x, y + 1); g.shadowBlur = 0; if (n.q) { g.font = '600 ' + Math.round(fs * 0.62) + 'px "Source Sans 3",system-ui,sans-serif'; g.fillText('?', x + w / 2 + 1, y - fs * 0.35); g.globalAlpha = 1; } if (L.sel === n) { g.strokeStyle = AMB; g.lineWidth = 2; g.beginPath(); g.arc(x, y, fs * 0.85, 0, 7); g.stroke(); }
      });
    });
    g.restore(); var gl = g.createLinearGradient(X - 16, 0, X + 16, 0); gl.addColorStop(0, 'rgba(255,176,46,0)'); gl.addColorStop(0.5, 'rgba(255,176,46,.42)'); gl.addColorStop(1, 'rgba(255,176,46,0)'); g.fillStyle = gl; g.fillRect(X - 16, y0, 32, h); g.fillStyle = AMB; g.fillRect(X - 1, y0 - 4, 2, h + 8); L.sh = y0 + h;
  }
  function keys(now, t) {   // the piano: notes fall onto the keys and land when they are played
    var D = L.d, k = L.part + ':' + D.ev.length; if (L.pk !== k || L.pd !== D) { L.pk = k; L.pd = D; var p = D.parts[L.part], all = []; D.roll = []; D.ev.forEach(function (e, i) { e.n.forEach(function (n) { var m = mi(n); D.roll.push({ m: m, t: e.t, d: n.d, h: n.h || (m < 52 ? 'l' : 'r'), i: i }); if (!p || i >= p.a && i <= p.b) all.push(m); }); }); D.span = window.Inst.span(all, D.kind === 'chords' && W > 600); }
    var nx = {}, held = {}, e = L.wait && D.ev[L.i + 1]; if (e) D.roll.forEach(function (n) { if (n.i === L.i + 1) nx[n.m] = n.h; }); if (L.wait) L.now.forEach(function (n) { if (t - n.t0 < 0.3) held[mi(n)] = 'r'; });
    window.Inst.roll(g, { x: 0, y: 0, w: W, h: H, t: t, pps: clamp(L.pps * 0.9, 70, 190), lo: D.span[0], hi: D.span[1], notes: D.roll.filter(function (n) { return n.t < t + 12 && n.t + n.d > t - 1; }), bars: D.rec && L.barT && L.barT.length ? L.barT : D.kind === 'chords' ? D.ev.map(function (e) { return e.t; }) : [], now: now, next: nx, held: held, wait: L.wait }); L.sh = -10;
  }
  function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  /* ---------- running ---------- */
  function time() { return L.wait ? L.vt : L.au ? L.au.currentTime : L.on ? L.t0 + (performance.now() - L.p0) / 1000 * L.speed : L.t0; }
  function draw(now) {
    raf = 0; if (!V || !V.on || !L) return; raf = requestAnimationFrame(draw); if (cv.clientWidth !== W || cv.clientHeight !== H) size();
    if (L.wait) { var tgt = L.i + 1 < L.d.ev.length ? L.d.ev[L.i + 1].t : L.vt; L.vt += (tgt - L.vt) * 0.16; }
    var t = time(), ev = L.d.ev, i = -1, k; if (!L.wait) { for (k = 0; k < ev.length; k++) if (ev[k].t <= t + 0.015) i = k; else break;
      if (i !== L.i) { if (i > L.i && L.on && (!L.d.rec || L.solo)) for (k = Math.max(L.i + 1, i); k <= i; k++) ev[k].n.forEach(function (n) { if (pn()) window.Inst.note(mi(n), Math.max(0.3, n.d / L.speed), ev[k].n.length > 2 ? 0.24 : 0.42); else window.RiffLab.audition(n.s, n.f + off(n)); }); L.i = i; hit(ev[i]); }
      if (L.on) { var p = L.part >= 0 ? L.d.parts[L.part] : null, a = p ? ev[p.a].t : ev[0].t, z = p ? (ev[p.b + 1] ? ev[p.b + 1].t - 0.05 : ev[p.b].t + ev[p.b].n[0].d + 0.2) : ev[ev.length - 1].t + ev[ev.length - 1].n[0].d + 0.5; if (t >= z) { if (L.loop) { L.laps++; seek(a - lead()); if (L.climb && L.speed < 1 && L.laps % 2 === 0) setSpeed(Math.min(1, Math.round((L.speed + 0.05) * 100) / 100)); } else { stop(); seek(a - lead()); finished(); } } } }
    L.now = L.now.filter(function (n) { return L.wait || t < n.t0 + n.d + 0.25 && t >= n.t0 - 0.1; }); L.now.forEach(function (n) { n.on = 1; });
    var foc = [], c = L.d.capo; (ev[L.i] ? ev[L.i].n : []).concat(ev[L.i + 1] ? ev[L.i + 1].n : []).forEach(function (n) { if (n.f) foc.push(fx(n.f + c)); }); if (foc.length) cam.tx = clamp((Math.min.apply(null, foc) + Math.max.apply(null, foc)) / 2, 3.2, fx(17)); cam.x += (cam.tx - cam.x) * 0.045; setGeo(); g.setTransform(L.dpr, 0, 0, L.dpr, 0, 0); bg(now); if (pn()) keys(now, t); else { neck(now, t); marks(t, now); strip(t); } if (L.rec && L.au.videoWidth) { var vh = Math.min(H * 0.42, (H - L.sh) * 0.6), vw = vh * L.au.videoWidth / L.au.videoHeight; if (vw > W * 0.42) { vw = W * 0.42; vh = vw * L.au.videoHeight / L.au.videoWidth; } g.drawImage(L.au, W - vw - 14, pn() ? 14 : H - vh - 14, vw, vh); g.fillStyle = '#fff'; g.font = '700 22px "Source Sans 3",system-ui,sans-serif'; g.textAlign = 'left'; g.fillText(A.song().title, 18, H - 24); } card(t);
  }
  function lead() { return Math.min(1.2, 4 * L.d.per); }
  function phrase() {   // say what the phrase under the playhead is made of
    if (!L.d.clip || L.wait) return; var k = L.part; if (k < 0) L.d.parts.forEach(function (p, i) { if (L.i >= p.a) k = i; }); if (k < 0) k = 0; if (k === L.said) return; L.said = k; var p = L.d.parts[k]; if (!p || (L.first && k === 0 && !L.on)) return; L.first = null;
    say('Phrase ' + (k + 1) + ' of ' + L.d.parts.length + (pn() ? '' : ': ' + window.Clip.about([].concat.apply([], L.d.ev.slice(p.a, p.b + 1).map(function (e) { return e.n; })))) + '.');
  }
  function hit(e) { if (e) phrase(); if (!e) { L.now = []; return; } var s = {}; e.n.forEach(function (n) { n.t0 = L.wait ? time() : e.t; n.pk = null; s[n.s] = 1; }); L.now = (L.d.kind === 'chords' ? [] : L.now.filter(function (n) { return !s[n.s] && !L.wait; })).concat(e.n); }
  function card(t) {
    var nm = '', svg = '', nx = ''; if (L.d.kind === 'chords') { var e = L.d.ev[Math.max(0, L.i)], j = Math.max(0, L.i); while (L.d.ev[j] && L.d.ev[j].name === e.name) j++; nm = e.name; svg = e.svg; nx = L.d.ev[j] ? L.d.ev[j].name : ''; } else if (L.d.clip) { for (var c = Math.max(0, L.i); c >= 0 && t - L.d.ev[c].t < 3; c--) if (L.d.ev[c].name) { nm = L.d.ev[c].name; break; } } else if (L.d.rec && L.barC) { for (var k = 0; k < L.barC.length && L.barC[k].t <= t; k++); var b = L.barC[Math.max(0, k - 1)]; nm = b.name; svg = b.svg; nx = (L.barC[k] || {}).name || ''; }
    if (L.card === nm + nx) return; L.card = nm + nx; $('lsCard').hidden = !nm; $('lsCard').innerHTML = nm ? '<b>' + A.esc(nm) + '</b>' + svg + (nx && nx !== nm ? '<small>then ' + A.esc(nx) + '</small>' : '') : '';
  }
  function size() { W = cv.clientWidth; H = cv.clientHeight; L.dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(W * L.dpr); cv.height = Math.round(H * L.dpr); L.pps = clamp((L.d.kind === 'tab' ? 62 : 34) / L.d.per, 60, 210); }
  function seek(t) { t = Math.max(L.au ? 0 : -2, t); if (L.au) L.au.currentTime = t; L.t0 = t; L.p0 = performance.now(); L.vt = t; L.i = -1; L.now = []; }
  function start() { if (L.wait) return; if (L.part >= 0) { var p = L.d.parts[L.part], t = time(), a = L.d.ev[p.a].t; if (t < a - 3 || t > L.d.ev[p.b].t) seek(a - lead()); } A.audioSession('playback'); A.wakeOn(); L.t0 = time(); L.p0 = performance.now(); L.on = true; if (L.au) L.au.play().catch(function () { L.on = false; paint(); }); paint(); }
  function stop() { if (L.rec && L.rec.state !== 'inactive') L.rec.stop(); L.t0 = time(); L.on = false; if (L.au) L.au.pause(); A.wakeOff(); paint(); }
  function setSpeed(v) { var t = time(); L.speed = v; if (L.au) { L.au.playbackRate = v; } else { L.t0 = t; L.p0 = performance.now(); } var s = $('lsSpeed'); if (![].some.call(s.options, function (o) { return +o.value === v; })) s.add(new Option(Math.round(v * 100) + '%', v)); s.value = v; }
  /* ---------- fixing a tab read from a video ---------- */
  function keep(was) { var tabs = A.tabs(); if (was) L.undo.push(was); tabs[L.ti] = L.d.clip; if (A.store.set(A.sk('tabs'), tabs) === false) A.toast('There is no room left on this device to save that change.'); var t = time(), o = L.d; L.d = fromTab(o.clip, o.rec); L.d.ev.length || (L.d = o); L.i = -1; L.now = []; L.t0 = t; if (L.part >= L.d.parts.length) L.part = -1; parts(); $('lsUndo').disabled = !L.undo.length; if (L.vid) L.vid.classList.toggle('hush', !!L.solo); }
  function snap() { return JSON.stringify({ notes: L.d.clip.notes, tuning: L.d.clip.tuning }); }
  function pick(n) {
    L.sel = n; var box = $('lsEdit'); box.hidden = !n; if (!n) return; var N = L.d.clip.notes[n.at], P = window.Clip.places(N, L.d.clip), nm = ['low E', 'A', 'D', 'G', 'B', 'high e'];
    box.innerHTML = '<b>' + nm[n.s] + ' string, ' + (n.f ? 'fret ' + n.f : 'open') + '</b><div class="row">' + P.filter(function (p) { return p.s !== n.s; }).map(function (p) { return '<button class="btn sm" type="button" data-s="' + p.s + '">' + nm[p.s] + ', ' + (p.f ? 'fret ' + p.f : 'open') + '</button>'; }).join('') + '<button class="btn sm" type="button" data-m="-1">One fret lower</button><button class="btn sm" type="button" data-m="1">One fret higher</button>' + (N.fix != null ? '<button class="btn sm" type="button" data-auto="1">Let the app choose</button>' : '') + '<button class="btn sm" type="button" data-rm="1">Remove note</button><button class="btn sm" type="button" data-x="1">Close</button></div>'; window.RiffLab.audition(n.s, n.f + off(n));
  }
  function edit(e) {
    var b = e.target.closest('button'), n = L && L.sel; if (!b || !n) return; var d = b.dataset, T = L.d.clip, N = T.notes[n.at]; if (d.x) { pick(null); return; } var was = snap(), key = [N.t, N.m];
    if (d.rm) T.notes.splice(n.at, 1); else { if (d.s != null) N.fix = +d.s; else if (d.auto) delete N.fix; else if (d.m) { N.m += +d.m; N.fix = N.s; key[1] = N.m; } delete N.q; T.notes = window.Clip.replace(T); } keep(was); var f = null; if (!d.rm) L.d.ev.forEach(function (x) { x.n.forEach(function (q) { var o = T.notes[q.at]; if (o.t === key[0] && o.m === key[1]) f = q; }); }); pick(f);
  }
  function undo() { var w = L.undo.pop(); if (!w) return; w = JSON.parse(w); L.d.clip.notes = w.notes; L.d.clip.tuning = w.tuning; $('lsTune').value = String(w.tuning || 0); pick(null); keep(); }
  function parts() { $('lsPart').innerHTML = '<option value="-1">All of it</option>' + L.d.parts.map(function (p, i) { return '<option value="' + i + '">' + A.esc(p.name) + '</option>'; }).join(''); $('lsPart').value = L.part; }
  function step(d) { var k = L.part; if (k < 0) L.d.parts.forEach(function (p, i) { if (L.i >= p.a) k = i; }); k = clamp((k < 0 ? 0 : k) + (L.part < 0 ? 0 : d), 0, L.d.parts.length - 1); $('lsPart').value = k; $('lsPart').onchange(); }
  function saveAs(v) {
    var T = L.d.clip, nm = (A.song().title + ' ' + T.name).replace(/[^\w ]+/g, '').trim() || 'tab', Lb = L; if (v === 'text') window.Clip.save(nm + '.txt', window.Clip.text(T, A.song().title + ', ' + T.name, L.d), 'text/plain'); else if (v === 'midi') window.Clip.save(nm + '.mid', window.Clip.midi(T), 'audio/midi');
    else if (v === 'video') {
      if (!window.MediaRecorder || !cv.captureStream || !L.au) { A.toast('This browser cannot save a video. Try Chrome on a computer.'); return; } if (L.wait) setWait(false); if (L.on) stop(); var C = A.ctx(), mt = ['video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].filter(function (m) { return MediaRecorder.isTypeSupported(m); })[0], ch = [];
      if (!L.node) { L.node = C.createMediaElementSource(L.au); L.node.connect(C.destination); } var out = C.createMediaStreamDestination(); L.node.connect(out); var st = cv.captureStream(30); out.stream.getAudioTracks().forEach(function (t) { st.addTrack(t); });
      var r; try { r = new MediaRecorder(st, { mimeType: mt, videoBitsPerSecond: 8e6 }); } catch (e) { A.toast('This browser cannot save a video.'); return; } r.ondataavailable = function (e) { if (e.data.size) ch.push(e.data); }; r.onstop = function () { try { Lb.node.disconnect(out); } catch (e) {} Lb.rec = null; if (Lb.drop) return; window.Clip.save(nm + (/mp4/.test(mt) ? '.mp4' : '.webm'), new Blob(ch, { type: mt }), mt); if (L === Lb) { say('Your video is saved.'); paint(); } };
      L.part = -1; $('lsPart').value = -1; L.loop = $('lsLoop').checked = false; pick(null); setSpeed(1); seek(0); L.rec = r; r.start(1000); start(); say('Recording the video with its tab. It plays through once, so leave this open. Pause to stop early and keep what you have.');
    }
  }
  function finished() { if (L.rec) return; if (window.Home) window.Home.did(L.d.kind === 'tab' ? 'riffs' : 'learn'); if (window.OSBLog && L.d.kind === 'tab') window.OSBLog.act('riff'); say('That is the end. ' + (L.speed < 1 ? 'Clean? Take the speed up a step.' : 'Now try it with the whole song.')); }
  function say(t) { $('lsMsg').textContent = t || ''; }

  /* ---------- wait for me ---------- */
  function setWait(on) {
    if (on === L.wait) return; if (!on) { micOff(); L.wait = false; seek(L.vt); say(''); paint(); return; }
    if (L.on) stop(); var p = L.part >= 0 ? L.d.parts[L.part] : { a: 0 }, st = L; L.vt = time(); if (L.i < p.a - 1 || L.i < 0 || (p.b != null && L.i >= p.b)) L.i = p.a - 1; L.wait = true; L.wrong = 0; L.now = []; if (L.i >= 0) hit(L.d.ev[L.i]); paint(); say('Turning on the microphone');
    ears().then(function (ok) { if (L !== st || !st.wait) { micOff(); return; } if (!ok) { setWait(false); say('The microphone is blocked. Allow it for this app in your browser or phone settings, then try again.'); return; } ask(); });
  }
  function ask() { var e = L.d.ev[L.i + 1]; if (!e) return; if (pn()) { say(e.n.length > 1 ? 'Play ' + (e.name ? e.name + ': ' : '') + e.n.map(function (n) { return window.Inst.name(mi(n)); }).join(' ') + ' together. I will wait.' : 'Play ' + window.Inst.name(mi(e.n[0])) + ', the lit key. I will wait.'); return; } say(e.name ? 'Strum ' + e.name + '. I will wait.' : e.n.length > 1 ? 'Play these ' + e.n.length + ' notes together. I will wait.' : 'Play ' + (e.n[0].f ? 'fret ' + e.n[0].f : 'the open string') + ' on the ' + ['low E', 'A', 'D', 'G', 'B', 'high e'][e.n[0].s] + ' string. I will wait.'); }
  function ears() {
    var C = A.ctx(); if (!C || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.resolve(false); A.audioSession('play-and-record');
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (s) { var src = C.createMediaStreamSource(s), a = C.createAnalyser(); a.fftSize = 8192; a.smoothingTimeConstant = 0; src.connect(a); L.mic = { s: s, src: src, a: a, bins: new Float32Array(a.frequencyBinCount), buf: new Float32Array(4096), hz: C.sampleRate / a.fftSize, sr: C.sampleRate, run: 0, bad: 0, last: 0, armed: true, lev: 0 }; L.mic.iv = setInterval(hear, 40); return true; }, function () { return false; });
  }
  function micOff() { if (!L || !L.mic) return; clearInterval(L.mic.iv); try { L.mic.src.disconnect(); } catch (e) {} L.mic.s.getTracks().forEach(function (t) { t.stop(); }); L.mic = null; A.audioSession('playback'); }
  function hear() {
    var m = L && L.mic, e = L && L.wait && L.d.ev[L.i + 1]; if (!m || !e) return; m.a.getFloatTimeDomainData(m.buf); var r = 0; for (var i = 2048; i < 4096; i++) r += m.buf[i] * m.buf[i]; r = Math.sqrt(r / 2048); var rise = r > m.lev * 1.35 && r > 0.012; m.lev += (r - m.lev) * (r > m.lev ? 0.5 : 0.12); if (rise) m.armed = true; if (r < 0.006) { m.run = m.bad = 0; m.armed = true; return; } if (!m.armed) return;
    if (e.n.length === 1) { var f = window.RiffLab.pitch(m.buf, m.sr); if (!f || f < 60) return; var n = 69 + 12 * Math.log2(f / 440), bn = pn() ? 0 : e.n[0].bend || 0, w = mi(e.n[0]) + bn, w0 = w - bn; if (Math.abs(n - w) < 0.45 || (bn && n > w0 - 0.3 && n < w + 0.5 && Math.abs(n - w) < 0.7)) { m.bad = 0; if (++m.run >= 3) good(); } else { m.run = 0; if (Math.abs(n - Math.round(n)) < 0.35 && Math.round(n) === m.last) { if (++m.bad === 6) bad(Math.round(n) - w0, e); } else m.bad = 0; m.last = Math.round(n); } }
    else { m.a.getFloatFrequencyData(m.bins); var c = window.Coach.chroma(m.bins, m.hz), pcs = {}; e.n.forEach(function (q) { pcs[(mi(q) + 120) % 12] = 1; }); var want = Object.keys(pcs).map(Number), s0 = window.Coach.cos(c, want), best = 0; for (var k = 0; k < 12; k++) [[0, 4, 7], [0, 3, 7]].forEach(function (t) { var tr = t.map(function (x) { return (x + k) % 12; }); if (tr.every(function (x) { return pcs[x]; })) return; best = Math.max(best, window.Coach.cos(c, tr)); }); if (s0 > 0.68 && s0 > best - 0.01) { if (++m.run >= 4) good(); } else { m.run = Math.max(0, m.run - 1); if (++m.bad === 30) { m.bad = 0; L.wrong++; say('I am not hearing ' + (e.name || 'all of those notes') + ' yet. Check each finger, then ' + (pn() ? 'play' : 'strum') + ' again.'); } } }
  }
  function good() { var m = L.mic; m.run = m.bad = 0; m.armed = false; L.i++; hit(L.d.ev[L.i]); var p = L.part >= 0 ? L.d.parts[L.part] : { a: 0, b: L.d.ev.length - 1 }; if (L.i >= p.b) { var w = L.wrong; L.wrong = 0; if (L.loop || w) { setTimeout(function () { if (L && L.wait) { L.i = p.a - 1; L.now = []; } }, 500); say(w ? 'You got through it with ' + w + (w === 1 ? ' slip.' : ' slips.') + ' Once more.' : 'Clean. Again, or switch off Wait for me and play it in time.'); } else { say('Every note right. Now switch off Wait for me and play it in time.'); if (window.Home) window.Home.did(L.d.kind === 'tab' ? 'riffs' : 'learn'); } return; } ask(); }
  function bad(d, e) { L.wrong++; var n = e.n[0], fr = n.f + d; if (pn()) { say(Math.abs(d) % 12 === 0 ? 'Right note, wrong octave. Look for the lit key.' : 'That was ' + window.Inst.name(mi(n) + d) + '. ' + (Math.abs(d) < 8 ? 'Go ' + Math.abs(d) + (Math.abs(d) === 1 ? ' key' : ' keys') + (d > 0 ? ' left' : ' right') + ', counting the black ones.' : 'You want ' + window.Inst.name(mi(n)) + ', the lit key.')); return; } say(Math.abs(d) === 12 ? 'Right note, wrong octave. Look for the lit string.' : Math.abs(d) <= 4 && fr >= 0 ? 'Close. Go ' + Math.abs(d) + (Math.abs(d) === 1 ? ' fret' : ' frets') + (d > 0 ? ' lower.' : ' higher.') : 'Not that one. Fret ' + n.f + ' on the ' + ['low E', 'A', 'D', 'G', 'B', 'high e'][n.s] + ' string.'); }

  /* ---------- the screen ---------- */
  function shell() {
    V = P.sheet('lsView', 'Lesson', 'ls', function () { if (L) { if (L.on) stop(); micOff(); unload(L); } L = null; cancelAnimationFrame(raf); raf = 0; });
    V.act.innerHTML = '<label class="f" for="lsWhat">Show<select id="lsWhat"></select></label>';
    V.body.innerHTML = '<canvas id="lsCv" aria-label="Tab scrolling past the playhead above a guitar neck that lights up each note"></canvas><div class="ls-side"><div class="ls-card" id="lsCard" hidden></div><div class="ls-vid" id="lsVid" hidden></div></div><div class="ls-edit" id="lsEdit" role="group" aria-label="Fix this note" hidden></div><div class="ls-foot"><div class="ls-name"><b id="lsTitle"></b><span id="lsBy"></span><p id="lsMsg" role="status"></p></div><div class="ls-ctl"><button class="btn primary" type="button" id="lsPlay">Play</button><button class="btn" type="button" id="lsWait" aria-pressed="false">Wait for me</button><span class="ls-step"><button class="btn" type="button" id="lsPrev" aria-label="Previous part">\u2039</button><label class="f" for="lsPart">Part<select id="lsPart"></select></label><button class="btn" type="button" id="lsNext" aria-label="Next part">\u203a</button></span><label class="f" for="lsSpeed">Speed<select id="lsSpeed"><option value="0.25">25%</option><option value="0.5">50%</option><option value="0.6">60%</option><option value="0.7">70%</option><option value="0.8">80%</option><option value="0.9">90%</option><option value="1">100%</option></select></label><label class="f" for="lsHear" id="lsHearF" hidden>Hear<select id="lsHear"></select></label><label class="chk" for="lsLoop"><input type="checkbox" id="lsLoop"> Loop</label><label class="chk" for="lsClimb"><input type="checkbox" id="lsClimb"> Speed up as I loop</label><span class="ls-clip" id="lsClip"><label class="chk" for="lsSolo"><input type="checkbox" id="lsSolo"> Hear only the tab</label><label class="f" for="lsTune">Tuning<select id="lsTune"><option value="0">Standard</option><option value="-1">Half step down</option><option value="-2">Whole step down</option><option value="d">Drop D</option><option value="1">Capo 1</option><option value="2">Capo 2</option><option value="3">Capo 3</option><option value="4">Capo 4</option><option value="5">Capo 5</option><option value="6">Capo 6</option><option value="7">Capo 7</option></select></label><button class="btn" type="button" id="lsUndo" disabled>Undo</button><label class="f" for="lsSave">Save out<select id="lsSave"><option value="">Choose</option><option value="text">Tab as text</option><option value="midi">MIDI file</option><option value="video">Video with the tab</option></select></label></span></div></div>';
    cv = $('lsCv'); g = cv.getContext('2d');
    $('lsPlay').onclick = function () { if (L.wait) setWait(false); if (L.on) stop(); else start(); }; $('lsWait').onclick = function () { setWait(!L.wait); };
    $('lsPart').onchange = function () { L.part = +this.value; L.laps = 0; L.loop = $('lsLoop').checked = L.part >= 0; var p = L.d.parts[L.part]; seek(p ? L.d.ev[p.a].t - lead() : L.d.ev[0].t - lead()); if (L.wait) { L.i = (p ? p.a : 0) - 1; ask(); } };
    $('lsSpeed').onchange = function () { setSpeed(+this.value); }; $('lsHear').onchange = function () { window.Stems.choose(this.value); }; $('lsLoop').onchange = function () { L.loop = this.checked; L.laps = 0; }; $('lsClimb').onchange = function () { L.climb = this.checked; if (L.climb) { L.loop = $('lsLoop').checked = true; } };
    $('lsWhat').onchange = function () { var v = this.value; load(v); };
    $('lsEdit').onclick = edit; $('lsUndo').onclick = undo; $('lsPrev').onclick = function () { step(-1); }; $('lsNext').onclick = function () { step(1); }; $('lsSave').onchange = function () { var v = this.value; this.value = ''; if (v) saveAs(v); };
    $('lsSolo').onchange = function () { L.solo = this.checked; if (L.au) L.au.muted = L.solo; }; $('lsTune').onchange = function () { var w = snap(); L.d.clip.tuning = this.value === 'd' ? 'd' : +this.value; L.d.clip.notes = window.Clip.replace(L.d.clip); pick(null); keep(w); };
    document.addEventListener('keydown', function (e) { if (!V.on || !L || /INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName) && e.key === ' ' || /SELECT|TEXTAREA/.test(e.target.tagName) || e.metaKey || e.altKey) return; var k = e.key.toLowerCase(); if (e.ctrlKey) { if (k === 'z' && L.d.clip) { e.preventDefault(); undo(); } return; } var f = { ' ': function () { $('lsPlay').click(); }, arrowleft: function () { step(-1); }, arrowright: function () { step(1); }, l: function () { $('lsLoop').click(); }, w: function () { $('lsWait').click(); }, g: function () { if (L.d.clip) $('lsSolo').click(); }, delete: function () { var b = L.sel && $('lsEdit').querySelector('[data-rm]'); if (b) b.click(); } }[k]; if (f) { e.preventDefault(); f(); } });
    cv.addEventListener('click', function (e) { var r = cv.getBoundingClientRect(), y = e.clientY - r.top, x = e.clientX - r.left; if (!pn() && L.d.clip && !L.on && !L.wait && y <= L.sh + 6) { var hitN = null, bd = 18, X = W * (W < 600 ? 0.26 : 0.3), t0 = time(); L.d.ev.forEach(function (q) { q.n.forEach(function (n) { var z = Math.hypot(X + (q.t - t0) * L.pps - x, L.ly(n.s) - y); if (z < bd) { bd = z; hitN = n; } }); }); if (hitN) { pick(hitN); return; } } pick(null); if (L.wait || y > L.sh) { if (!L.wait) $('lsPlay').click(); return; } seek(time() + (x - W * (W < 600 ? 0.26 : 0.3)) / L.pps); });
  }
  function paint() { $('lsPlay').textContent = L.on ? 'Pause' : 'Play'; $('lsWait').setAttribute('aria-pressed', L.wait); $('lsWait').classList.toggle('on', L.wait); }
  function unload(l) { if (l && l.rec) { l.drop = true; l.rec.stop(); } if (l && l.au) { l.au.pause(); l.au.removeAttribute('src'); l.au.load(); URL.revokeObjectURL(l.url); if (l.vid) l.vid.remove(); } if (V) $('lsVid').hidden = true; }
  function load(what, o) {
    o = o || {}; var tabs = A.tabs(), was = L, song = A.song(); if (was && was.on) stop(); micOff(); var ti = what === 'chords' ? null : tabs[+what], src = ti && ti.clip || song.id, same = was && was.src === src && was.au;
    var mk = function (rec) { return ti ? fromTab(ti, rec) : fromChords(rec); }, st = L = { d: mk(false), ti: +what, src: src, undo: [], first: o.say, i: -1, now: [], part: -1, loop: false, speed: o.speed || (was ? was.speed : 1), t0: 0, p0: 0, on: false, wait: false, laps: 0, vt: 0, dpr: 1 }; if (same) ['au', 'url', 'vid', 'node'].forEach(function (k) { st[k] = was[k]; }); else unload(was);
    if (!L.d.ev.length) { unload(L); L = null; A.toast(ti ? 'There are no notes in that tab.' : 'This song has no chords yet.'); V.hide(); return; }
    V.title(ti ? ti.name : 'Chords'); $('lsTitle').textContent = song.title; $('lsBy').textContent = song.artist || ''; $('lsWhat').innerHTML = tabs.map(function (t, i) { return '<option value="' + i + '">' + A.esc(t.name) + '</option>'; }).join('') + '<option value="chords">The chords</option>'; $('lsWhat').value = String(what); $('lsClip').hidden = !L.d.clip || pn(); cv.setAttribute('aria-label', pn() ? 'Notes falling onto a piano keyboard, each landing on its key when it is played' : 'Tab scrolling past the playhead above a guitar neck that lights up each note'); $('lsEdit').hidden = true; $('lsUndo').disabled = true; $('lsSolo').checked = false; if (L.d.clip) $('lsTune').value = String(L.d.clip.tuning || 0);
    var ready = function () {
      if (st.au) { st.d = mk(true); st.au.muted = false; } if (!st.d.rec && st.au) { unload(st); st.au = st.vid = null; } var M = A.store.get(A.sk('marks'), []) || [], bars = A.bars(), own = ti && ti.clip; st.barT = own ? [] : M.filter(function (x) { return typeof x === 'number'; }); st.barC = !own && M.length === bars.length ? bars.map(function (b, i) { var s = A.shape(b.deg); return { t: M[i], name: s.name, svg: s.svg }; }).filter(function (b) { return typeof b.t === 'number'; }) : null; if (st.vid) $('lsVid').hidden = !st.au.videoWidth;
      if (o.si != null) st.d.parts.forEach(function (p, i) { if (p.si === o.si) st.part = i; }); parts(); st.loop = st.part >= 0; $('lsLoop').checked = st.loop; $('lsClimb').checked = false; size(); setSpeed(st.speed); seek(st.d.ev[st.part >= 0 ? st.d.parts[st.part].a : 0].t - lead()); if (window.Stems) window.Stems.lesson(st.au ? src : null); st.card = null; cam.x = cam.tx = 5;
      say(o.say || (st.d.rec ? '' : ti && ti.notes ? 'The video for this tab is gone, so the app\'s ' + (pn() ? 'piano' : 'guitar') + ' plays it.' : 'Playing the app\'s ' + (pn() ? 'piano' : 'guitar') + '. Add the recording to play along with the real song.')); paint(); if (!raf) raf = requestAnimationFrame(draw); if (o.go) start();
    };
    if (st.au) return ready(); A.track.get(src).then(function (t) { return window.Stems ? window.Stems.track(src, t) : t; }).then(function (t) {
      if (L !== st) return; if (!t) return ready(); st.url = URL.createObjectURL(new Blob([t.data], { type: t.type || 'audio/mpeg' })); var vid = window.Clip.isVideo({ type: t.type, name: t.name }); st.au = vid ? document.createElement('video') : new Audio(); st.au.setAttribute('playsinline', ''); st.au.preload = 'auto'; st.au.src = st.url; st.au.preservesPitch = true; st.au.webkitPreservesPitch = true;
      if (!vid) return ready(); st.vid = st.au; $('lsVid').innerHTML = ''; $('lsVid').appendChild(st.au); st.au.addEventListener('loadedmetadata', function () { if (L === st) $('lsVid').hidden = !st.au.videoWidth; }); $('lsVid').onclick = function () { this.classList.toggle('big'); }; ready();
    }).catch(function () { if (L === st) ready(); });
  }
  function open(what, o) { if (!V) shell(); A.stop(); if (what == null) what = A.tabs().length ? 0 : 'chords'; V.show(); load(String(what), o); }
  window.Lesson = { open: open, _get: function () { return L; }, _good: function () { good(); } };
  document.addEventListener('osb:hear', function (e) {   // the Hear menu: same place, other mix
    var st = L, d = e.detail; if (!st || !st.au || st.src !== d.id) return; var a = st.au, at = a.currentTime, on = !a.paused, r = a.playbackRate, old = st.url; st.url = URL.createObjectURL(new Blob([d.t.data], { type: d.t.type || 'audio/mpeg' })); a.src = st.url; URL.revokeObjectURL(old);
    a.addEventListener('loadedmetadata', function go() { a.removeEventListener('loadedmetadata', go); if (L !== st) return; a.currentTime = at; a.playbackRate = r; if (on) a.play().catch(function () {}); }); a.load();
  });
  document.addEventListener('osb:ready', function () { A = window.OSBApp; P = window.Pro; });
})();
