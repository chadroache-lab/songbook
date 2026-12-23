/* Add a song: one place where a recording, a chart, the lyrics and a tab become one song. The recording is the
   clock. Its beats and chords are worked out on this device (analyze.js), timed lyrics are looked up on LRCLIB (only
   the title and artist are sent), and anything pasted is lined up with it, so every tool reads the same song. */
(function () {
  'use strict';
  var A, V = null, W = null, wid = 0, waits = {}, S = null, OPEN = [40, 45, 50, 55, 59, 64];
  function $(id) { return document.getElementById(id); }
  function esc(s) { return A.esc(s); }

  /* ---------- the listener runs in the background ---------- */
  function ask(op, d, say, move) {
    if (!W) { W = new Worker('analyze.js'); W.onmessage = function (e) { var q = waits[e.data.id]; if (!q) return; if (e.data.say) { if (q.say) q.say(e.data.p, e.data.say); return; } delete waits[e.data.id]; if (e.data.err) q.rej(new Error(e.data.err)); else q.res(e.data.r); };
      W.onerror = function (e) { Object.keys(waits).forEach(function (k) { waits[k].rej(new Error(e.message || 'worker')); delete waits[k]; }); W = null; }; }
    return new Promise(function (res, rej) { var id = ++wid; waits[id] = { res: res, rej: rej, say: say }; W.postMessage(Object.assign({ id: id, op: op }, d), move || []); });
  }
  function samples(buf) {   // decode straight to a small mono version, so a long song does not fill the phone's memory
    var C = window.OfflineAudioContext || window.webkitOfflineAudioContext, SR = 22050, dec = function (c) { return new Promise(function (res, rej) { var p = c.decodeAudioData(buf, res, rej); if (p && p.then) p.then(res, rej); }); };
    var c; try { c = new C(1, 1, SR); } catch (e) { c = new C(1, 1, 44100); }
    return dec(c).then(function (b) {
      var n = b.length, L = b.getChannelData(0), R = b.numberOfChannels > 1 ? b.getChannelData(1) : null, k = b.sampleRate / SR, m = Math.floor(n / k), out = new Float32Array(m);
      for (var i = 0; i < m; i++) { var a = Math.floor(i * k), z = Math.max(a + 1, Math.floor((i + 1) * k)), s = 0; for (var j = a; j < z && j < n; j++) s += R ? (L[j] + R[j]) / 2 : L[j]; out[i] = s / (z - a); }
      return out;
    });
  }

  /* ---------- the song's name, from the file ---------- */
  function tags(buf, name) {
    var d = new DataView(buf), u = new Uint8Array(buf), o = {}, dec = function (a, b, enc) { var s = u.subarray(a, b); try { return new TextDecoder(enc || 'utf-8').decode(s).replace(/\u0000+$/, '').replace(/^\uFEFF/, '').trim(); } catch (e) { return ''; } };
    try {
      if (u[0] === 73 && u[1] === 68 && u[2] === 51) {   // MP3: ID3v2
        var v = u[3], ss = function (p) { return (u[p] << 21) | (u[p + 1] << 14) | (u[p + 2] << 7) | u[p + 3]; }, end = Math.min(u.length, 10 + ss(6)), p = 10;
        while (p + 10 < end && u[p]) { var id = dec(p, p + (v === 2 ? 3 : 4)), sz = v === 2 ? (u[p + 3] << 16) | (u[p + 4] << 8) | u[p + 5] : v === 4 ? ss(p + 4) : d.getUint32(p + 4), h = v === 2 ? 6 : 10, key = { TIT2: 'title', TT2: 'title', TPE1: 'artist', TP1: 'artist' }[id]; if (sz <= 0) break; if (key) { var en = u[p + h]; o[key] = dec(p + h + 1, p + h + sz, en === 1 ? 'utf-16' : en === 2 ? 'utf-16be' : en === 3 ? 'utf-8' : 'windows-1252'); } p += h + sz; }
      } else if (dec(4, 8) === 'ftyp') {   // M4A: the names are in moov/udta/meta/ilst
        var walk = function (a, b) { while (a + 8 <= b) { var n = d.getUint32(a), t = dec(a + 4, a + 8, 'windows-1252'); if (n === 1) n = Number(d.getBigUint64(a + 8)); if (n < 8) n = b - a; var z = Math.min(b, a + n); if (/^(moov|udta|ilst)$/.test(t)) walk(a + 8, z); else if (t === 'meta') walk(a + 12, z); else if (t === '\u00a9nam') o.title = dec(a + 24, z); else if (t === '\u00a9ART') o.artist = dec(a + 24, z); a += n; } }; walk(0, u.length);
      }
    } catch (e) {}
    if (!o.title) { var f = String(name || '').replace(/\.[a-z0-9]{2,4}$/i, '').replace(/_/g, ' ').replace(/^\s*\d{1,2}[\s.-]+(?=\D)/, '').replace(/\s*[\(\[](official|audio|lyrics?|video|hd|hq|remaster)[^\)\]]*[\)\]]/ig, '').trim(), q = f.split(/\s+[-–]\s+/); if (q.length > 1) { if (!o.artist) o.artist = q[0]; o.title = q.slice(1).join(' - '); } else o.title = f; }
    o.title = clean(o.title); return o;
  }
  function clean(t) { return String(t || '').replace(/\s*[\(\[][^\)\]]*\b(remaster(ed)?|version|edit|mono|stereo|deluxe|bonus)\b[^\)\]]*[\)\]]/ig, '').replace(/\s+-\s+[^-]*\b(remaster(ed)?|version|edit|mono|stereo)\b.*$/i, '').trim(); }

  /* ---------- pasted text: chart, lyrics and tab are told apart line by line ---------- */
  var TABL = /^\s*([eEbBgGdDaA])\s*[|:\-].*[-|]/;
  function sort(text) {
    var L = String(text || '').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').replace(/\[\/?(?:tab|ch)\]/g, '').split('\n'), tabs = [], secs = [], cur = null, head = '', near = null, i, j, lyr = 0;
    function sec(n) { cur = { name: n, rows: [] }; secs.push(cur); }
    for (i = 0; i < L.length; i++) {
      var l = L[i], k = 0; while (k < 6 && L[i + k] != null && TABL.test(L[i + k])) k++;
      if (k === 6) { var g = L.slice(i, i + 6), say = near && i - near.i < 3 ? near.x : ''; if (say) head = say; var last = tabs[tabs.length - 1]; if (last && last.head === head && last.end >= i - 4) { last.text += '\n\n' + g.join('\n'); last.end = i + 5; } else tabs.push({ name: head || (tabs.length ? 'Riff ' + (tabs.length + 1) : 'Riff'), head: head, text: g.join('\n'), end: i + 5 }); i += 5; continue; }
      if (!l.trim()) continue;
      if (l.length < 40 && /\b(riff|lick|fill|lead|solo|hook)\b/i.test(l) && L.slice(i + 1, i + 3).some(function (z) { return TABL.test(z); })) { near = { i: i, x: l.trim().replace(/^[\(\[]|[\)\]:]+$/g, '').trim() }; continue; }
      if (A.isHead(l)) { head = l.trim().replace(/^[\(\[]|[\)\]:]+$/g, '').replace(/[\)\]].*$/, '').trim(); sec(head); var rep = /[x×]\s*(\d)/i.exec(l); if (rep) cur.times = +rep[1]; continue; }
      if (/^\s*(capo|tuning|key|tempo|bpm|artist|title|album|tabbed by|difficulty|author)\b\s*[:=]?/i.test(l) && l.length < 80) { var c = /capo\D{0,8}(\d{1,2})/i.exec(l); if (c && !/no capo/i.test(l)) secs.capo = +c[1]; continue; }
      var chs = [], m, x = l, times = 1, tm = /\s+[\(\[]?\s*(?:[x×]\s*(\d)|(\d)\s*[x×])\s*[\)\]]?\s*$/i.exec(l); if (tm) { times = Math.min(8, +(tm[1] || tm[2])); l = l.slice(0, tm.index); x = l; }
      if (/\[[^\]]+\]/.test(l)) { var re = /\[([^\]]+)\]/g, off = 0; while ((m = re.exec(l))) { var pc = A.parseChord(m[1].trim()); if (pc) chs.push({ n: m[1].trim(), at: m.index - off }); off += m[0].length; } x = l.replace(re, ''); }
      else if (A.isChordLine(l)) { var r2 = /\S+/g; while ((m = r2.exec(l))) if (A.parseChord(m[0])) chs.push({ n: m[0], at: m.index }); var nx = L[i + 1]; if (nx && nx.trim() && !A.isChordLine(nx) && !A.isHead(nx) && !TABL.test(nx) && !/\[[^\]]+\]/.test(nx)) { x = nx; i++; } else x = ''; }
      if (!cur) sec(''); x = x.replace(/\s+$/, ''); if (x.trim()) lyr++; for (j = 0; j < times; j++) cur.rows.push({ ch: chs, x: j ? '' : x });
    }
    var n = 0, by = {}; secs.forEach(function (s) { n += s.rows.reduce(function (t, r) { return t + r.ch.length; }, 0); });
    if (n > 2) secs.forEach(function (s) {   // a heading with no chords means "as before"
      var key = s.name.toLowerCase().replace(/[^a-z]/g, ''), own = s.rows.some(function (r) { return r.ch.length; }); if (own) { if (!by[key]) by[key] = s; }
      else if (by[key]) { var src = by[key].rows; if (!s.rows.length) s.rows = src.map(function (r) { return { ch: r.ch, x: r.x }; }); else { var cr = src.filter(function (r) { return r.ch.length; }); s.rows.forEach(function (r, q) { r.ch = (cr[q] || { ch: [] }).ch; }); for (var z = s.rows.length; z < cr.length; z++) s.rows.push({ ch: cr[z].ch, x: '' }); } }
      if (s.times > 1) { var one = s.rows.slice(); for (var t = 1; t < Math.min(s.times, 8); t++) s.rows = s.rows.concat(one.map(function (r) { return { ch: r.ch, x: '' }; })); }
    });
    secs = Object.assign(secs.filter(function (s) { return s.rows.length; }), { capo: secs.capo }); n = 0; secs.forEach(function (s) { s.rows.forEach(function (r) { n += r.ch.length; }); });
    return { tabs: tabs, secs: secs, chords: n, lyr: lyr, capo: secs.capo || 0 };
  }
  function cls(c) { return c ? c.pc + (/^(min|m(?!aj)|dim|°|ø)/.test(c.q) ? 12 : 0) : -1; }
  function guessPer(text, beats) {   // dashes to a beat, from the distance between bar lines
    var w = []; text.split('\n').forEach(function (l) { var p = l.split('|').slice(1); if (p.length && !p[p.length - 1].trim()) p.pop(); p.forEach(function (s) { if (s.length > 5) w.push(s.length); }); }); if (!w.length) return 4;
    w.sort(function (a, b) { return a - b; }); var v = w[w.length >> 1] / (beats || 4), o = [2, 3, 4, 6, 8]; return o.sort(function (a, b) { return Math.abs(Math.log(a / v)) - Math.abs(Math.log(b / v)); })[0];
  }

  /* ---------- timed lyrics ---------- */
  function lrc(t) { var out = []; String(t || '').split(/\r?\n/).forEach(function (l) { var m, re = /\[(\d+):(\d+(?:\.\d+)?)\]/g, ts = [], x = l.replace(re, '').trim(); while ((m = re.exec(l))) ts.push(+m[1] * 60 + +m[2]); ts.forEach(function (q) { out.push({ t: q, x: x }); }); }); return out.sort(function (a, b) { return a.t - b.t; }); }
  function findLyrics(title, artist, dur) {
    function get(q) { var c = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (c) c.abort(); }, 9000); return fetch('https://lrclib.net/api/search?' + q, c ? { signal: c.signal } : {}).then(function (r) { clearTimeout(tm); return r.ok ? r.json() : []; }); }
    var t = encodeURIComponent(clean(title)), a = encodeURIComponent(artist || '');
    return get('track_name=' + t + (artist ? '&artist_name=' + a : '')).then(function (l) { return l && l.some(function (r) { return r.syncedLyrics; }) ? l : get('q=' + t + '%20' + a); }).then(function (l) {
      var c = (l || []).filter(function (r) { return r.syncedLyrics && lrc(r.syncedLyrics).filter(function (q) { return q.x; }).length > 3; }); if (!c.length) return null;
      if (dur) c.sort(function (x, y) { return Math.abs(x.duration - dur) - Math.abs(y.duration - dur); }); var r = c[0]; return { lines: lrc(r.syncedLyrics), plain: r.plainLyrics || '', title: r.trackName, artist: r.artistName, album: r.albumName || '', dur: r.duration || 0, diff: dur && r.duration ? r.duration - dur : 0 };
    });
  }
  function norm(s) { return String(s).toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim(); }
  function stanzas(L, plain) {   // verses and choruses, from the blank lines in the words
    var on = L.filter(function (q) { return q.x; }), out = [], cur = null, brk = {}, i;
    var P = String(plain || '').split(/\r?\n/).map(norm), pw = P.filter(Boolean); if (pw.length === on.length) { var k = 0; P.forEach(function (x, j) { if (x) k++; else if (k && P[j - 1]) brk[k] = 1; }); }
    if (!Object.keys(brk).length) { var last = 0, n = 0; L.forEach(function (q) { if (q.x) n++; else brk[n] = 1; }); var g = on.slice(1).map(function (q, j) { return q.t - on[j].t; }), sg = g.slice().sort(function (a, b) { return a - b; }), md = sg[sg.length >> 1] || 4; g.forEach(function (d, j) { if (d > md * 2.2) brk[j + 1] = 1; }); if (Object.keys(brk).length < 2) for (i = 8; i < on.length; i += 8) brk[i] = 1; }
    on.forEach(function (q, j) { if (!cur || brk[j]) { cur = { t: q.t, lines: [] }; out.push(cur); } cur.lines.push(q); });
    var W = out.map(function (s) { var o = {}; s.lines.forEach(function (l) { norm(l.x).split(' ').forEach(function (w) { if (w) o[w] = 1; }); }); return o; });
    function same(a, b) { var x = Object.keys(a), y = Object.keys(b), c = x.filter(function (w) { return b[w]; }).length; return c / (x.length + y.length - c || 1) >= 0.55; }
    var grp = [], id = 0; out.forEach(function (s, a) { grp[a] = -1; for (var b = 0; b < a; b++) if (same(W[a], W[b])) { grp[a] = grp[b]; break; } if (grp[a] < 0) grp[a] = id++; });
    var cnt = {}; grp.forEach(function (g) { cnt[g] = (cnt[g] || 0) + 1; }); var reps = Object.keys(cnt).filter(function (g) { return cnt[g] > 1; }).sort(function (a, b) { return cnt[b] - cnt[a] || out[grp.lastIndexOf(+b)].t - out[grp.lastIndexOf(+a)].t; }), v = 0, ch = 0;
    out.forEach(function (s, a) { var r = reps.indexOf(String(grp[a])); if (r === 0) { s.name = 'Chorus'; ch++; } else if (r > 0) s.name = reps.length > 1 && grp[a + 1] === +reps[0] ? 'Pre-chorus' : 'Refrain'; else if (ch > 1 && grp.slice(a + 1).indexOf(+reps[0]) >= 0) s.name = 'Bridge'; else s.name = 'Verse ' + (++v); });
    return out;
  }

  /* ---------- from everything we know to one song ---------- */
  function build(st) {   // st: {an, chart, al, ly, edits, meta} → {song, marks, sheet, lpos}
    var an = st.an, B = an.bars, dur = an.dur, key = an.key, tonic = key.tonic, bl = B.length > 1 ? (B[B.length - 1].t - B[0].t) / (B.length - 1) : 2, n = B.length, name = [], sec = [], i, C = st.al && st.al.use;
    function barAt(t) { var k = 0; for (var j = 0; j < n; j++) if (B[j].t <= t) k = j; return k; }
    function near(t) { var k = barAt(t); return k + 1 < n && t - B[k].t > (B[k + 1].t - B[k].t) * 0.62 ? k + 1 : k; }
    for (i = 0; i < n; i++) name[i] = { pc: B[i].c % 12, q: B[i].c > 11 ? 'm' : '' };
    if (C) {   // the chart's own chords, placed where the recording plays them
      var E = st.al.entries, T = st.al.t, z = st.al.endT, sh = st.al.shift; for (i = 0; i < n; i++) { var a = B[i].t, b = i + 1 < n ? B[i + 1].t : dur, best = 0, e = null; if (b <= T[0] || a >= z) continue; for (var j = 0; j < E.length; j++) { var x = Math.min(b, j + 1 < E.length ? T[j + 1] : z) - Math.max(a, T[j]); if (x > best + 0.02) { best = x; e = E[j]; } } if (e && best > (b - a) * 0.3) name[i] = { pc: (e.p.pc + sh) % 12, q: e.p.q, e: e }; }
    }
    /* sections */
    var cuts = [], st1 = st.ly ? stanzas(st.ly.lines.map(function (q) { return { t: q.t + (st.lyOff || 0), x: q.x }; }), st.ly.plain) : [];
    if (C && st.al.secs.length > 1) st.al.secs.forEach(function (s) { cuts.push({ b: near(s.t), name: s.name || 'Song' }); });
    else if (st1.length) st1.forEach(function (s, k) {
      var L = s.lines, last = L[L.length - 1].t, ln = L.length > 1 ? (last - L[0].t) / (L.length - 1) : bl * 2, end = near(last + Math.min(ln, bl * 4)) , nx = st1[k + 1]; cuts.push({ b: near(s.t), name: s.name });
      var to = nx ? near(nx.t) : n; if (to - end >= 4) cuts.push({ b: end, name: nx ? (to - end >= 8 ? 'Solo' : 'Interlude') : 'Outro' });
    });
    else { var lab = [], reps = []; for (i = 0; i < n; i += 8) { var sig = name.slice(i, i + 8).map(function (c) { return c.pc + c.q; }), hit = -1; reps.forEach(function (r, k) { if (hit < 0 && r.filter(function (v, q) { return v === sig[q]; }).length >= Math.min(sig.length, 8) * 0.75) hit = k; }); if (hit < 0) { hit = reps.length; reps.push(sig); } if (n - i < 4 && lab.length) break; if (lab[lab.length - 1] !== hit || cuts[cuts.length - 1].b < i - 15) cuts.push({ b: i, name: 'Part ' + String.fromCharCode(65 + hit % 26) }); lab.push(hit); } }
    cuts.sort(function (p, q) { return p.b - q.b; }); cuts = cuts.filter(function (c, k) { return !k || c.b > cuts[k - 1].b; }); if (!cuts.length || cuts[0].b > 0) { if (cuts[0] && cuts[0].b < 2) cuts[0].b = 0; else cuts.unshift({ b: 0, name: 'Intro' }); } cuts = cuts.slice(0, 40);
    (st.edits || []).forEach(function (d) { if (d.b != null && name[d.b]) name[d.b] = { pc: d.p.pc, q: d.p.q }; });
    Object.keys(st.names || {}).forEach(function (k) { if (cuts[k]) cuts[k].name = st.names[k]; });
    var song = { title: st.meta.title, artist: st.meta.artist, key: tonic, minor: key.minor, bpm: Math.max(30, Math.min(260, Math.round(60 * an.per / bl))), time: an.per === 3 ? '3/4' : '4/4', sections: [], lyricsKey: tonic }, degs = name.map(function (c) { return A.degreeFor(c, tonic) || A.degreeFor({ pc: c.pc, q: /^m(?!aj)/.test(c.q) ? 'm' : '' }, tonic); });
    cuts.forEach(function (c, k) { var z = k + 1 < cuts.length ? cuts[k + 1].b : n, lines = []; c.end = z; var step = z - c.b > 152 ? 16 : 4; for (var b = c.b; b < z; b += step) lines.push(degs.slice(b, Math.min(z, b + step))); song.sections.push({ name: c.name, note: '', lines: lines }); });
    /* the words, each with the chords that fall inside it */
    var W = []; if (st.ly) st.ly.lines.forEach(function (q) { if (q.x) W.push({ t: q.t + (st.lyOff || 0), x: q.x }); });
    else if (C) st.al.rows.forEach(function (r) { if (r.x.trim()) W.push({ t: r.t, x: r.x.trim() }); }); W.sort(function (p, q) { return p.t - q.t; });
    var sheet = [], lpos = [], cn = function (b) { return A.degName(degs[b], tonic); }, pos = function (t) { var k = barAt(t), z = k + 1 < n ? B[k + 1].t : B[k].t + bl; return k + Math.max(0, Math.min(0.99, (t - B[k].t) / (z - B[k].t))); };
    W.forEach(function (w, k) { w.p = pos(w.t); w.z = k + 1 < W.length ? W[k + 1].t : w.t + bl * 2; w.sec = 0; var h = near(w.t); cuts.forEach(function (c, q) { if (c.b <= h) w.sec = q; }); });
    if (W.length) cuts.forEach(function (c, k) {
      var L = W.filter(function (w) { return w.sec === k; }), b = c.b; sheet.push('[' + c.name + ']');
      function bare(to) { while (b < to) { var r = []; for (; b < to && r.length < 4; b++) r.push(cn(b)); sheet.push(r.join('   ')); } }
      L.forEach(function (w, q) {
        var from = Math.max(b, Math.ceil(w.p - 0.4)), z = q + 1 < L.length ? L[q + 1].t : Math.min(w.t + bl * 3, c.end < n ? B[c.end].t : dur); if (from - b >= 2 || (!q && from > b && from - b > 1)) bare(from); from = b; var x = w.x, ins = [], to = q + 1 < L.length ? Math.max(b, Math.ceil(L[q + 1].p - 0.4)) : Math.min(c.end, Math.max(b, Math.ceil(pos(z) - 0.4)));
        for (; b < to; b++) { var f = Math.max(0, Math.min(1, (B[b].t - w.t) / Math.max(0.5, Math.min(z - w.t, bl * 3)))), at = Math.round(f * x.length); while (at > 0 && at < x.length && x[at - 1] !== ' ') at--; ins.push([at, cn(b)]); }
        for (var g = ins.length - 1; g >= 0; g--) x = x.slice(0, ins[g][0]) + '[' + ins[g][1] + ']' + x.slice(ins[g][0]); sheet.push(x); lpos.push(Math.round(w.p * 100) / 100);
      }); bare(c.end); sheet.push('');
    });
    return { song: song, marks: B.map(function (b) { return Math.round(b.t * 100) / 100; }), sheet: sheet.join('\n').trim(), lpos: lpos, cuts: cuts, names: name, words: W };
  }
  function entriesOf(ch) { var E = [], rows = []; ch.secs.forEach(function (s, si) { s.rows.forEach(function (r) { r.ei = E.length; r.si = si; rows.push(r); r.ch.forEach(function (c) { var p = A.parseChord(c.n); E.push({ c: cls(p), p: p, si: si }); }); }); }); return { E: E, rows: rows }; }
  function alignChart(st) {
    if (!st.chart || st.chart.chords < 3) { st.al = null; return Promise.resolve(); }
    var q = entriesOf(st.chart), f = {}; return ask('align', { entries: q.E.map(function (e) { return { c: e.c }; }), o: { loose: true, per: st.an.per } }).then(function (al) {
      if (!al) { st.al = null; return; } al.entries = q.E; var T = al.t, B = st.an.beats; al.endT = al.end < B.length ? B[al.end] : st.an.dur;
      q.rows.forEach(function (r, i) { var a = T[Math.min(r.ei, T.length - 1)]; if (r.ch.length || r.ei < T.length) r.t = a; else r.t = al.endT; });
      for (var i = 0; i < q.rows.length; i++) { var j = i; while (j + 1 < q.rows.length && q.rows[j + 1].t === q.rows[i].t) j++; if (j > i) { var z = j + 1 < q.rows.length ? q.rows[j + 1].t : al.endT; for (var k = i; k <= j; k++) q.rows[k].t += (z - q.rows[i].t) * (k - i) / (j - i + 1) || 0; i = j; } }
      al.rows = q.rows; al.secs = st.chart.secs.map(function (s, si) { var r = s.rows.filter(function (r) { return r.ch.length; })[0] || s.rows[0]; return { name: s.name, t: r.t }; });
      al.use = al.fit >= 0.72 && al.cover >= 0.45; st.al = al; var cnt = {}, per = st.an.per, ph; al.start.forEach(function (b) { var k = ((b % per) + per) % per; cnt[k] = (cnt[k] || 0) + 1; }); ph = +Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; })[0];
      var voc = {}; q.E.forEach(function (e) { if (e.c >= 0) voc[(e.c % 12 + al.shift) % 12 + (e.c > 11 ? 12 : 0)] = 1; });
      return ask('again', { o: { bar: { per: per, ph: al.use ? ph : st.an.ph }, vocab: al.use || al.fit > 0.6 ? voc : null, key: st.keyFix || null } }).then(function (an) { if (an) st.an = an; });
    });
  }
  function placeTab(st, tab) {   // where in the recording this tab is played, and in which position
    var per = tab.per || (tab.per = guessPer(tab.text, st.an.per)), r = window.FollowAlong.parseTab(tab.text, per); tab.n = r.notes.length; if (!r.notes.length) return Promise.resolve(tab);
    return ask('tab', { notes: r.notes.map(function (q) { return { b: q.b, m: OPEN[q.s] + q.f }; }), o: { shifts: [0, 1, 2, 3, 4, 5, 6, 7, 11, 10] } }).then(function (f) { if (f) { if (tab.at == null) tab.at = f.beat; tab.shift = f.shift; tab.gain = f.gain; } return tab; });
  }
  /* ---------- the screen ---------- */
  var P;
  function nameOf(c) { var t = S.an ? S.an.key.tonic : 0; return A.degName(A.degreeFor(c, t) || 'I', t - (S.capo || 0)); }
  function clock(t) { t = Math.max(0, t); return Math.floor(t / 60) + ':' + ('0' + Math.floor(t % 60)).slice(-2); }
  function q(s) { return V.body.querySelector(s); }
  function shell() {
    V = P.sheet('asView', 'Add a song', 'as', close);
    V.act.innerHTML = '<button class="btn primary" type="button" id="asSave" disabled>Save and play</button>';
    V.body.innerHTML = '<div class="as-in">' +
      '<label class="as-drop" id="asDrop"><b id="asFileT"></b><span id="asFileS"></span><input type="file" id="asFile" accept="audio/*,video/*,.mp3,.m4a,.wav,.aac,.flac,.mp4,.mov" aria-label="Choose a recording or a guitar video"></label>' +
      '<div class="as-vid" id="asVid" hidden><p><b>What is in this video?</b></p><label class="f" for="asVto">Put it in<select id="asVto"></select></label><div class="row"><button class="btn primary" type="button" id="asVg">One guitar. Write out the tab</button><button class="btn" type="button" id="asVb">A whole band. Use it as the recording</button></div><p class="fine">For a tab, I listen to every note and watch the fretting hand. A clear guitar with both hands in view works best. The first time, this downloads about 23 MB. The video never leaves this device.</p></div>' +
      '<div class="row as-names"><label class="f" for="asTitle">Title<input type="text" id="asTitle" maxlength="120" autocomplete="off"></label><label class="f" for="asArtist">Artist<input type="text" id="asArtist" maxlength="120" autocomplete="off"></label></div>' +
      '<label class="f" for="asText">Chords or tab, if you have them<textarea id="asText" rows="5" spellcheck="false" placeholder="Paste a chord chart, a riff in tab, or both. I sort out which is which and line it up with the recording."></textarea></label><p class="fine" id="asGot" role="status"></p>' +
      '<details class="as-more" id="asNo"><summary>I don\'t have the recording</summary><p class="fine">The app\'s band can play your chart instead. You can also attach a YouTube video to play along with, but the app cannot hear a video, so nothing can be timed to it. To use every tool together, buy the song once (the iTunes Store sells files without copy protection) and choose the file above.</p><div class="row"><label class="f" for="asBpm">Tempo<input type="number" id="asBpm" min="30" max="260" value="90" inputmode="numeric"></label><label class="f" for="asYt">YouTube link, optional<input type="text" id="asYt" inputmode="url" autocomplete="off"></label><button class="btn" type="button" id="asBare">Add without a recording</button></div></details>' +
      '</div><div class="as-work" id="asWork" role="status" hidden><div class="as-bar"><i></i></div><p></p></div><div id="asCheck" hidden></div>';
    $('asFile').addEventListener('change', function () { var f = this.files && this.files[0]; this.value = ''; if (f) got(f); });
    $('asVg').addEventListener('click', function () { var f = S.vf, to = $('asVto').value; $('asVid').hidden = true; A.ctx(); if (to) addClip(to, f); else take(f, false, true); });
    $('asVb').addEventListener('click', function () { $('asVid').hidden = true; take(S.vf); });
    ['dragover', 'drop'].forEach(function (n) { $('asDrop').addEventListener(n, function (e) { e.preventDefault(); if (n === 'drop' && e.dataTransfer.files[0]) got(e.dataTransfer.files[0]); }); });
    var tm = 0; $('asText').addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(textChanged, 500); });
    ['asTitle', 'asArtist'].forEach(function (id) { $(id).addEventListener('change', function () { S.meta.title = $('asTitle').value.trim(); S.meta.artist = $('asArtist').value.trim(); if (S.an) { S.ly = null; S.lySaid = ''; run(lyricsStep); } }); });
    $('asSave').addEventListener('click', save); $('asBare').addEventListener('click', bare);
    $('asCheck').addEventListener('click', tap); $('asCheck').addEventListener('change', change); $('asCheck').addEventListener('input', function (e) { if (e.target.id === 'asSeek' && S.au) { S.au.currentTime = e.target.value / 1000 * S.an.dur; frame(); } });
  }
  function drop0() { $('asFileT').textContent = 'Choose a recording or a video'; $('asFileS').textContent = 'An MP3, M4A or WAV of the song you own, or a video of someone playing it. It stays on this device.'; $('asDrop').classList.remove('has'); }
  function got(f) {
    if (!window.Clip.isVideo(f)) { $('asVid').hidden = true; take(f); return; } if (f.size > 6e8) { fail('That video is too big to open here. Trim it to the part you want to learn and try again.'); return; }
    S.run++; quiet(); work(null); $('asCheck').hidden = true; S.vf = f; $('asFileT').textContent = f.name; $('asDrop').classList.add('has'); $('asFileS').textContent = 'Tap to choose a different file.';
    $('asVto').innerHTML = (S.old ? '' : '<option value="">A new song</option>') + (S.old ? [S.old] : A.songs()).map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.title) + '</option>'; }).join(''); $('asVid').hidden = false;
  }
  function why(e) { return e.message === 'nonotes' ? 'I could not hear any guitar notes in that video. Try one where the guitar is loud and clear.' : e.message === 'open' || (e.name || '') === 'EncodingError' ? 'That video could not be opened. Save it as an MP4 and try again.' : /fetch|network|import|Script|worker/i.test(e.message || '') ? 'The note reader could not load. It needs an internet connection the first time.' : 'Something went wrong reading that video. Try a shorter clip.'; }
  function clipName(f) { var t = clean(String(f.name || '').replace(/\.[a-z0-9]+$/i, '').replace(/[_]+/g, ' ')).trim(); return t && t.length < 41 && !/^(img|vid|mov|video|snap|screen|\d)/i.test(t) ? t : 'From a video'; }
  function addClip(id, f) {   // a video of a riff or solo, added to a song that is already here
    var me = ++S.run, st = S, gone = function () { return S !== st || st.run !== me; }; quiet(); $('asCheck').hidden = true; $('asSave').disabled = true; work(0.01, 'Opening the video');
    f.arrayBuffer().then(function (buf) {
      var keep = buf.slice(0); return window.Clip.read(buf, f, function (p, t) { if (!gone()) work(p, t); }, gone).then(function (r) {
        if (gone() || !r) return; work(0.97, 'Saving'); var key = id + '#' + Date.now().toString(36), tabs = A.tabs(id).concat(window.Clip.pack(r, clipName(f), key));
        return A.track.put({ song: key, data: keep, type: f.type || 'video/mp4', name: f.name, size: keep.byteLength, addedAt: Date.now() }).then(function () { if (A.store.set(id + ':tabs', tabs) === false) { A.track.del(key); var q = new Error('q'); q.name = 'QuotaExceededError'; throw q; } A.askPersist(); V.hide(); A.setSong(id); openClip(tabs.length - 1, r); });
      });
    }).catch(function (e) { if (gone()) return; if (window.console) console.warn('clip', e); fail(/quota/i.test(e.name || '') ? 'There is no room left on this device. Remove an old recording or take, then try again.' : why(e)); });
  }
  function openClip(i, r) { var iffy = r.notes.filter(function (n) { return n.q; }).length > r.notes.length * 0.45; A.setView('play'); if (window.Home) window.Home.song(); window.Lesson.open(i, { say: r.notes.length + ' notes written out' + (r.seen ? ', placed by watching the hand.' : r.handErr ? '. The hand tracker could not load, so where to play them is worked out from the sound.' : '. I could not follow the hands, so where to play them is worked out from the sound.') + (iffy ? ' Much of this clip was hard to hear as guitar. Talking, singing or other instruments get written down as wrong notes, so try a part with only the guitar.' : ' It is an estimate: pause and tap any number to fix it.') }); }
  function plainSong(st, r) {   // too short or too free for a beat: the tab alone, with the key it is in
    var k = window.Clip.keyOf(r.notes); return { key: k.tonic, minor: k.minor, bpm: 90, time: '4/4', lyricsKey: k.tonic, sections: [{ name: 'The clip', note: 'No steady beat was found, so there are no chords here yet.', lines: [[k.minor ? 'i' : 'I']] }] };
  }
  function open(id) {
    if (!V) shell(); A.stop(); var s = id && A.songs().filter(function (x) { return x.id === id; })[0]; quiet(); $('asCheck').hidden = true; $('asWork').hidden = true; $('asSave').disabled = true;
    S = { id: s ? s.id : null, old: s || null, meta: { title: s ? s.title : '', artist: s ? s.artist || '' : '' }, text: '', edits: [], names: {}, tabs: [], capo: 0, lyOff: 0, run: 0, how: [] };
    S.keep = s ? A.tabs(s.id).filter(function (x) { return x.notes; }) : [];
    var g = function (k, d) { return s ? A.store.get(s.id + ':' + k, d) : d; }, src = g('src', null), ly = g('lyrics', '');
    if (src) { S.text = src.text || ''; S.edits = src.edits || []; S.names = src.names || {}; S.lyOff = src.lyOff || 0; S.ly = src.ly || null; S.noLy = !!src.noLy; S.how = src.how || []; S.barFix = src.bar || null; S.keyFix = src.key || null; S.capoFix = src.capo; }
    else if (s) { if (sort(ly).chords > 3) S.text = ly; var t = A.tabs(s.id).filter(function (x) { return !x.notes; }); if (t.length) S.text += (S.text ? '\n\n' : '') + t.map(function (x) { return '[' + x.name + ']\n' + x.text; }).join('\n\n'); S.base = baseOf(s); }
    V.title(s ? 'Set up ' + s.title : 'Add a song'); $('asTitle').value = S.meta.title; $('asArtist').value = S.meta.artist; $('asText').value = S.text; $('asBpm').value = s ? s.bpm : 90; $('asYt').value = ''; $('asNo').open = false; $('asNo').hidden = !!s;
    drop0(); $('asVid').hidden = true; $('asBare').textContent = s ? 'Save without a recording' : 'Add without a recording'; parse(); V.show();
    if (s) A.track.get(s.id).then(function (t) { if (!S || S.id !== s.id || S.buf) return; if (t) take(t, true); else $('asNo').hidden = false; }).catch(function () {});
  }
  function close() { quiet(); if (S) S.run++; S = null; }
  function quiet() { if (S && S.au) { S.au.pause(); URL.revokeObjectURL(S.url); S.au = null; cancelAnimationFrame(S.raf); } }
  function baseOf(s) { var r = Object.assign((s.sections || []).map(function (x) { return { name: x.name, rows: (x.lines || []).map(function (l) { return { x: '', ch: l.map(function (d) { return { n: A.degName(d, s.key), at: 0 }; }) }; }) }; }), { capo: 0 }), n = 0; r.forEach(function (x) { x.rows.forEach(function (y) { n += y.ch.length; }); }); return n > 3 ? { secs: r, tabs: [], chords: n, lyr: 0, capo: 0 } : null; }
  function parse() {
    var c = sort(S.text), t = S.tabs; S.chart = c.chords >= 3 ? c : S.base || null; S.tabs = c.tabs.map(function (x) { var was = t.filter(function (y) { return y.text === x.text; })[0]; return was || { name: x.name, text: x.text }; });
    var o = []; if (c.chords >= 3) o.push(c.chords + ' chords in ' + c.secs.length + (c.secs.length === 1 ? ' part' : ' parts')); if (c.lyr) o.push(c.lyr + ' lines of words'); if (c.tabs.length) o.push(c.tabs.length + (c.tabs.length === 1 ? ' riff in tab' : ' riffs in tab'));
    $('asGot').textContent = o.length ? 'Found ' + o.join(', ') + '.' : S.text.trim() ? 'I can\'t see chords or tab in that. Chords go above the words or in [C] brackets, and tab lines start with a string name, such as e|.' : S.base ? 'The chart already in the app will be used unless you paste another.' : '';
  }
  function textChanged() { if (!S) return; S.text = $('asText').value; parse(); S.edits = []; S.names = {}; S.capoFix = null; if (S.an) run(chartStep); }
  function work(p, t) { $('asWork').hidden = p == null; if (p != null) { q('#asWork i').style.width = Math.round(p * 100) + '%'; q('#asWork p').textContent = t; } }
  function fail(t) { $('asWork').hidden = false; q('#asWork i').style.width = '0'; q('#asWork p').textContent = t; }

  function take(f, kept, solo) {
    var me = ++S.run, st = S, live = function () { if (S !== st || st.run !== me) throw new Error('gone'); }; quiet(); $('asCheck').hidden = true; $('asSave').disabled = true; work(0.03, 'Opening the file'); st.an = null; st.kept = kept; st.blob = f;
    if (!kept) { st.edits = []; st.names = {}; st.how = []; st.barFix = null; st.keyFix = null; st.lyOff = 0; st.capoFix = null; if (st.ly) st.ly = null; if (solo) st.noLy = true; }
    (kept ? Promise.resolve(f.data) : f.arrayBuffer()).then(function (buf) {
      live(); st.buf = buf; st.name = f.name; st.type = f.type || { mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', aac: 'audio/aac', flac: 'audio/flac' }[(f.name.split('.').pop() || '').toLowerCase()] || 'audio/mpeg';
      if (!st.meta.title) { var t = tags(buf, f.name); st.meta.title = t.title || ''; st.meta.artist = st.meta.artist || t.artist || ''; $('asTitle').value = st.meta.title; $('asArtist').value = st.meta.artist; }
      $('asDrop').classList.add('has'); $('asFileT').textContent = f.name; $('asFileS').textContent = 'Tap to choose a different file.'; work(0.08, 'Opening the recording'); if (solo) return window.Clip.read(buf.slice(0), f, function (p, t) { if (S === st && st.run === me) work(p * 0.8, t); }, function () { return S !== st || st.run !== me; }).then(function (r) { live(); st.clip = r; return r.x; }, function (e) { throw Object.assign(new Error('clip'), { why: why(e) }); }); return samples(buf.slice(0));
    }).then(function (x) { live(); if (x.length < 22050 * 12) throw new Error('short'); var old = st.old; return ask('analyze', { x: x, bpm: old && !/^u-/.test(old.id) && !old._updated ? old.bpm : 0 }, function (p, t) { if (S === st && st.run === me) work(solo ? 0.8 + p * 0.1 : 0.12 + p * 0.6, t); }, [x.buffer]); })
      .then(function (an) { live(); if (!an || an.error) throw new Error('nobeat'); st.an = an; if (!kept && an.half > 0.4 && an.bpm < 92) st.how = ['double']; return st.how.reduce(function (p, h) { return p.then(function () { return ask('rebeat', { how: h }); }).then(function (a) { if (a) st.an = a; }); }, Promise.resolve()); })
      .then(function () { if (st.barFix || st.keyFix) return ask('again', { o: { bar: st.barFix, key: st.keyFix } }).then(function (a) { if (a) st.an = a; }); })
      .then(function () { live(); work(0.78, 'Looking up the words'); return Promise.all([lyricsStep(), chartStep()]); }).then(function () { live(); if (solo) { S.out = build({ an: S.an, al: S.al, ly: null, edits: [], names: {}, meta: S.meta }); save(); } else done(); })
      .catch(function (e) { if (S !== st || st.run !== me || e.message === 'gone') return; if (e.why) { fail(e.why); return; } if (solo && st.clip) { st.an = null; save(); return; } fail(e.message === 'short' ? 'That recording is too short to work with. Choose the full song.' : e.message === 'nobeat' ? 'I could not find a steady beat in that recording. Try the album version rather than a live one.' : 'That file could not be opened. Songs downloaded from a streaming subscription are locked. A bought MP3 or M4A works.'); });
  }
  function run(step) { var me = ++S.run, st = S; work(0.85, 'Lining everything up'); $('asSave').disabled = true; Promise.resolve(step()).then(function () { if (S === st && st.run === me) done(); }).catch(function () { if (S === st && st.run === me) fail('Something went wrong lining that up. Try again, or remove what you pasted.'); }); }
  function lyricsStep() {
    var st = S; if (st.ly || st.noLy || !st.meta.title) return Promise.resolve();
    return findLyrics(st.meta.title, st.meta.artist, st.an.dur).then(function (l) { if (l && Math.abs(l.diff) > 12) { st.lySaid = 'The only timed words I found are for a version ' + Math.round(Math.abs(l.diff)) + ' seconds ' + (l.diff > 0 ? 'longer' : 'shorter') + ', so I left them out.'; l = null; } else if (!l) st.lySaid = 'No timed words were found for this title and artist.'; st.ly = l; if (l && !st.meta.artist) { st.meta.artist = l.artist || ''; $('asArtist').value = st.meta.artist; } })
      .catch(function () { st.lySaid = 'I could not reach the lyrics service. Open this song again when you are online.'; });
  }
  function chartStep() {
    var st = S; return alignChart(st).then(function () {
      var sh = st.al && st.al.use ? st.al.shift : 0; st.off = sh; st.capo = st.capoFix != null ? st.capoFix : sh && sh <= 7 ? sh : sh >= 10 ? sh - 12 : 0;
      return st.tabs.reduce(function (p, t) { return p.then(function () { return placeTab(st, t); }); }, Promise.resolve());
    });
  }
  function done() {
    work(null); S.out = build({ an: S.an, al: S.al, ly: S.ly, lyOff: S.lyOff, edits: S.edits, names: S.names, meta: S.meta }); $('asSave').disabled = false;
    if (!S.au) { S.url = URL.createObjectURL(new Blob([S.buf], { type: S.type })); S.au = new Audio(S.url); S.au.preload = 'auto'; S.au.setAttribute('playsinline', ''); }
    paint();
  }
  function paint() {
    var an = S.an, o = S.out, C = S.al && S.al.use, h = '', iss = [], top = V.body.scrollTop;
    if (C && S.off && S.off <= 7 && S.capo === S.off) iss.push(['The recording sounds ' + S.off + (S.off === 1 ? ' fret' : ' frets') + ' higher than your chart. I set the capo to fret ' + S.off + ', so you keep the shapes you pasted and match the record.', 'capo0', 'No capo, change the chords']);
    else if (C && S.off >= 10 && S.capo === S.off - 12) iss.push(['The recording sounds ' + (12 - S.off) + (S.off === 11 ? ' fret' : ' frets') + ' lower than your chart, so the guitar on it is tuned down. Tune every string down ' + (S.off === 11 ? 'a half step' : 'a whole step') + ' and your shapes match.', 'capo0', 'Stay in standard tuning']);
    else if (C && S.off && S.capo === 0) iss.push(['Your chart was in a different key, so I moved every chord to match the recording.'].concat(S.off <= 7 ? ['capoS', 'Use a capo on fret ' + S.off] : S.off >= 10 ? ['capoS', 'Tune down instead'] : []));
    if (S.chart && S.al && !C) iss.push(['The chart does not fit this recording well, so I drafted the chords by ear and used the chart as a hint. It may be for a different version.']);
    if (!S.chart) iss.push(['These chords are drafted from the recording and some will be wrong. Tap a chord to change it, or paste a chart above and I will line it up.']);
    if (Math.abs(an.tune) > 0.2) iss.push(['This recording is ' + Math.round(Math.abs(an.tune) * 100) + ' cents ' + (an.tune > 0 ? 'sharp' : 'flat') + '. If your guitar sounds sour against it, tune by ear to the track.']);
    S.tabs.forEach(function (t) { if (t.n && t.shift != null && t.shift !== ((S.capo % 12) + 12) % 12) iss.push([!t.shift ? 'The tab for ' + t.name + ' matches the recording without a capo, so take the capo off for that part.' : 'The tab for ' + t.name + ' is written ' + (t.shift > 6 ? 12 - t.shift + ' frets higher' : t.shift + ' frets lower') + ' than the recording. Check its capo or tuning note.']); });
    h += '<div class="as-play"><div class="as-now"><button class="btn primary" type="button" id="asPlay">Play it</button><div class="as-ch"><b id="asCh"></b><small id="asNx"></small></div><p id="asLy"></p></div><input type="range" id="asSeek" min="0" max="1000" value="0" aria-label="Position in the song"><label class="chk" for="asClick"><input type="checkbox" id="asClick"' + (S.click ? ' checked' : '') + '> Click on every beat, so you can hear whether it lines up</label></div>';
    if (iss.length) h += '<ul class="as-iss">' + iss.map(function (i) { return '<li><span>' + esc(i[0]) + '</span>' + (i[1] ? '<button class="btn sm" type="button" data-do="' + i[1] + '">' + esc(i[2]) + '</button>' : '') + '</li>'; }).join('') + '</ul>';
    var row = function (k, v, b) { return '<div class="as-row"><b>' + k + '</b><span>' + v + '</span><div>' + (b || '') + '</div></div>'; }, bt = function (d, t) { return '<button class="btn sm" type="button" data-do="' + d + '">' + t + '</button>'; };
    h += '<div class="as-facts">' + row('Beat', o.song.bpm + ' BPM, ' + an.per + ' beats to a bar', bt('double', 'Twice as fast') + bt('half', 'Half as fast') + bt('one', 'Move beat 1')) +
      row('Key', '<select id="asKey" aria-label="Key">' + [0, 1].map(function (m) { return A.keyList().map(function (n, i) { return '<option value="' + i + ':' + m + '"' + (i === an.key.tonic && !!m === !!an.key.minor ? ' selected' : '') + '>' + n + (m ? ' minor' : ' major') + '</option>'; }).join(''); }).join('') + '</select>') +
      row('Chords', C ? 'From ' + (S.chart === S.base ? 'the app\'s chart' : 'your chart') + ', timed to the recording' : 'Drafted from the recording') +
      row('Words', S.ly ? 'Timed words found' + (S.ly.album ? ', from ' + esc(S.ly.album) : '') : C && o.words.length ? 'From your chart' : esc(S.lySaid || 'None'), S.ly ? bt('lyE', 'Earlier') + bt('lyL', 'Later') + bt('lyX', 'Leave out') : S.noLy ? bt('lyF', 'Find words') : '') +
      S.tabs.map(function (t, i) { return row('Riff', '<input type="text" value="' + esc(t.name) + '" maxlength="40" data-tn="' + i + '" aria-label="Riff name"> ' + (t.n ? t.n + ' notes, heard at ' + clock(at(t.at)) : 'no notes found'), t.n ? bt('th' + i, 'Hear it') + bt('tm' + i, 'It starts here') : ''); }).join('') + '</div>';
    if (S.keep.length) h = h.replace(/<\/div>$/, '') + S.keep.map(function (t, i) { return row('Video tab', '<input type="text" value="' + esc(t.name) + '" maxlength="40" data-kn="' + i + '" aria-label="Name of this video tab"> ' + t.notes.length + ' notes', bt('kx' + i, 'Remove')); }).join('') + '</div>';
    h += '<div class="as-secs">' + o.cuts.map(function (c, k) { var s = ''; for (var b = c.b; b < c.end; b++) s += '<button type="button" class="as-c' + (C || S.edits.some(function (e) { return e.b === b; }) ? '' : ' dr') + '" data-b="' + b + '">' + esc(nameOf(o.names[b])) + '</button>'; return '<div class="as-sec"><input type="text" value="' + esc(c.name) + '" maxlength="40" data-sn="' + k + '" aria-label="Name of this part"><div>' + s + '</div></div>'; }).join('') + '</div><div class="as-pick" id="asPick" hidden></div>';
    $('asCheck').innerHTML = h; $('asCheck').hidden = false; S.bar = -1; frame(); V.body.scrollTop = top;
  }
  function at(b) { var B = S.an.beats, i = Math.max(0, Math.min(B.length - 2, Math.floor(b))); return B[i] + (b - i) * (B[i + 1] - B[i]); }
  function frame() {
    if (!S || !S.au || !S.out) return; var t = S.au.currentTime, B = S.an.bars, k = -1, i, on = !S.au.paused; for (i = 0; i < B.length; i++) if (B[i].t <= t + 0.03) k = i; else break;
    if (k !== S.bar) { S.bar = k; var N = S.out.names, j = Math.max(0, k), nx = j; while (N[nx] && nameOf(N[nx]) === nameOf(N[j])) nx++; $('asCh').textContent = nameOf(N[j]); $('asNx').textContent = N[nx] ? 'then ' + nameOf(N[nx]) : ''; var w = q('.as-c.on'); if (w) w.classList.remove('on'); w = q('.as-c[data-b="' + j + '"]'); if (w) { w.classList.add('on'); if (on && S.follow) w.scrollIntoView({ block: 'center' }); } }
    var L = S.out.words, l = ''; for (i = 0; i < L.length; i++) if (L[i].t <= t + 0.1) l = L[i].x; $('asLy').textContent = l; if (document.activeElement !== $('asSeek') || on) $('asSeek').value = Math.round(t / S.an.dur * 1000); $('asPlay').textContent = on ? 'Pause' : 'Play it';
    if (on && S.click) { var bt = S.an.beats, c = A.ctx(); if (S.cl == null || Math.abs(bt[S.cl] - t) > 1.2) { S.cl = 0; while (S.cl < bt.length && bt[S.cl] < t) S.cl++; } while (bt[S.cl] < t + 0.12) { if (bt[S.cl] >= t) { var o = c.createOscillator(), g = c.createGain(), w0 = c.currentTime + (bt[S.cl] - t) / S.au.playbackRate, one = (S.cl - S.an.ph + S.an.per * 99) % S.an.per === 0; o.frequency.value = one ? 1760 : 1180; g.gain.setValueAtTime(one ? 0.5 : 0.28, w0); g.gain.exponentialRampToValueAtTime(0.001, w0 + 0.05); o.connect(g); g.connect(c.destination); o.start(w0); o.stop(w0 + 0.06); } S.cl++; } }
    cancelAnimationFrame(S.raf); if (on) S.raf = requestAnimationFrame(frame); else S.cl = null;
  }
  function toggle(from) { var a = S.au; if (from != null) a.currentTime = from; if (a.paused || from != null) { A.audioSession('playback'); A.ctx(); S.cl = null; a.play().then(frame).catch(function () {}); a.onpause = a.onended = a.onseeked = frame; } else a.pause(); }
  function again(o) { return ask('again', { o: o }).then(function (a) { if (a) S.an = a; }); }
  function tap(e) {
    var b = e.target.closest('button'); if (!b || !S) return; var d = b.dataset, m;
    if (b.id === 'asPlay') { S.follow = false; toggle(); return; }
    if (d.b != null) { pickChord(+d.b); return; }
    if (d.set) { var bar = S.pick, p = A.parseChord(d.set), all = d.all; S.edits = S.edits.filter(function (x) { return x.b !== bar; }); if (p) { p = { pc: (p.pc + S.capo + 120) % 12, q: p.q }; var was = S.out.names[bar], hit = all ? S.out.names.map(function (n, i) { return n.pc === was.pc && n.q === was.q ? i : -1; }).filter(function (i) { return i >= 0; }) : [bar]; S.edits = S.edits.filter(function (x) { return hit.indexOf(x.b) < 0; }).concat(hit.map(function (i) { return { b: i, p: p }; })); } done(); return; }
    d = d.do; if (!d) return;
    if ((m = /^kx(\d+)/.exec(d))) { var gone = S.keep.splice(+m[1], 1)[0]; if (gone.clip) (S.bin = S.bin || []).push(gone.clip); paint(); A.toast(gone.name + ' is removed when you save.'); }
    else if (d === 'double' || d === 'half') { S.edits = []; S.names = {}; S.barFix = null; S.how = S.how.concat(d); run(function () { return ask('rebeat', { how: d, o: { key: S.keyFix } }).then(function (a) { if (a) S.an = a; S.tabs.forEach(function (t) { t.at = null; t.per = 0; }); return chartStep(); }); }); }
    else if (d === 'one') { S.edits = []; S.names = {}; S.barFix = { per: S.an.per, ph: (S.an.ph + 1) % S.an.per }; run(function () { return again({ bar: S.barFix, key: S.keyFix }); }); }
    else if (d === 'capo0') { S.capoFix = S.capo = 0; done(); } else if (d === 'capoS') { S.capoFix = null; S.capo = S.off <= 7 ? S.off : S.off - 12; done(); }
    else if (d === 'lyE' || d === 'lyL') { S.lyOff = Math.round((S.lyOff + (d === 'lyE' ? -0.25 : 0.25)) * 100) / 100; done(); A.toast('Words moved ' + (d === 'lyE' ? 'earlier' : 'later') + ' by a quarter second.'); }
    else if (d === 'lyX') { S.ly = null; S.noLy = true; S.lySaid = 'Left out'; done(); } else if (d === 'lyF') { S.noLy = false; run(lyricsStep); }
    else if ((m = /^th(\d+)/.exec(d))) toggle(Math.max(0, at(S.tabs[+m[1]].at) - 0.4)); else if ((m = /^tm(\d+)/.exec(d))) { var t = S.tabs[+m[1]], B = S.an.beats, z = S.au.currentTime, k = 0; B.forEach(function (x, i) { if (Math.abs(x - z) < Math.abs(B[k] - z)) k = i; }); t.at = k; paint(); A.toast(t.name + ' now starts at ' + clock(B[k]) + '.'); }
  }
  function pickChord(b) {
    var o = S.out, cur = nameOf(o.names[b]), cnt = {}, L = []; S.pick = b; S.au.currentTime = Math.max(0, S.an.bars[b].t); S.bar = -1; frame(); o.names.forEach(function (c) { var n = nameOf(c); cnt[n] = (cnt[n] || 0) + 1; }); Object.keys(cnt).sort(function (x, y) { return cnt[y] - cnt[x]; }).slice(0, 8).forEach(function (n) { L.push(n); });
    (S.an.key.minor ? ['i', 'III', 'iv', 'v', 'V', 'VI', 'VII'] : ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'bVII']).forEach(function (d) { if (S.an.key.minor) d = { III: 'bIII', VI: 'bVI', VII: 'bVII' }[d] || d; var n = A.degName(d, S.an.key.tonic - S.capo); if (L.indexOf(n) < 0) L.push(n); });
    var p = $('asPick'); p.hidden = false; p.innerHTML = '<div><b>Bar ' + (b + 1) + ' at ' + clock(S.an.bars[b].t) + ' is ' + esc(cur) + '</b><button class="btn sm" type="button" data-hear="1" id="asHear">Hear it</button><button class="btn sm" type="button" id="asPx">Close</button></div><div>' + L.filter(function (n) { return n !== cur; }).map(function (n) { return '<button class="btn sm" type="button" data-set="' + esc(n) + '">' + esc(n) + '</button>'; }).join('') + '<input type="text" id="asOwn" placeholder="Other, e.g. Dsus4" aria-label="Type a chord" autocapitalize="off" autocomplete="off"></div>' + (cnt[cur] > 1 ? '<label class="chk" for="asAll"><input type="checkbox" id="asAll"> Change every ' + esc(cur) + ' in the song</label>' : '');
    $('asHear').onclick = function (e) { e.stopPropagation(); toggle(Math.max(0, S.an.bars[b].t - 0.1)); }; $('asPx').onclick = function (e) { e.stopPropagation(); p.hidden = true; };
    p.onclick = function (e) { var x = e.target.closest('[data-set]'); if (x && $('asAll') && $('asAll').checked) x.dataset.all = 1; };
    $('asOwn').onchange = function (e) { e.stopPropagation(); var v = this.value.trim(); if (!A.parseChord(v)) { A.toast('I don\'t know that chord name.'); return; } var x = document.createElement('button'); x.dataset.set = v; if ($('asAll') && $('asAll').checked) x.dataset.all = 1; p.appendChild(x); x.click(); };
  }
  function change(e) {
    var t = e.target; if (t.id === 'asClick') { S.click = t.checked; S.cl = null; } else if (t.id === 'asKey') { var k = t.value.split(':'); S.keyFix = { tonic: +k[0], minor: k[1] === '1' }; if (S.al && S.al.use) { S.an.key = S.keyFix; done(); } else run(function () { return again({ bar: { per: S.an.per, ph: S.an.ph }, key: S.keyFix }); }); }
    else if (t.dataset.sn != null) { S.names[t.dataset.sn] = t.value.trim() || 'Part'; done(); } else if (t.dataset.kn != null) S.keep[+t.dataset.kn].name = t.value.trim() || 'From a video'; else if (t.dataset.tn != null) S.tabs[+t.dataset.tn].name = t.value.trim() || 'Riff';
  }
  function newId(t) { return 'u-' + ((t || 'song').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'song') + '-' + Date.now().toString(36).slice(-5); }
  function title() { S.meta.title = $('asTitle').value.trim(); S.meta.artist = $('asArtist').value.trim(); if (S.meta.title) return true; A.toast('Give the song a title first.'); $('asTitle').focus(); return false; }
  function save() {
    if (!S || !(S.out || S.clip)) return; if (S.clip && !$('asTitle').value.trim()) $('asTitle').value = clipName({ name: S.name }); if (!title()) return;
    var o = S.out, st = S, clip = st.clip, id = S.id || newId(S.meta.title), song = Object.assign({}, S.old || {}, o ? o.song : plainSong(st, clip), { id: id, title: S.meta.title, artist: S.meta.artist, short: S.old ? S.old.short : S.meta.title.slice(0, 40), chartNote: !o ? 'Tab written from a video.' : S.al && S.al.use ? 'Chart lined up with your recording.' : 'Chords drafted from your recording, so trust your ear over the page.' }); song.minor = !!song.minor;
    $('asSave').disabled = true; work(0.95, 'Saving');
    // a tab read from the old recording keeps that recording when a new one takes its place
    var loose = st.kept ? [] : st.keep.filter(function (t) { return !t.clip; }), move = loose.length ? A.track.get(id).then(function (t) { if (!t) return; var k = id + '#' + Date.now().toString(36); return A.track.put(Object.assign({}, t, { song: k })).then(function () { loose.forEach(function (q) { q.clip = k; }); }); }) : Promise.resolve();
    move.then(function () { return A.track.put({ song: id, data: st.buf, type: st.type, name: String(st.name || st.meta.title).slice(0, 120), size: st.buf.byteLength, addedAt: Date.now() }); }).then(function () {
      var tabs = st.tabs.filter(function (t) { return t.n; }).map(function (t) { return { name: t.name, text: t.text, per: t.per, at: t.at, n: t.n, shift: t.shift || 0 }; }).concat(st.keep, clip ? [window.Clip.pack(clip, 'The tab')] : []), put = { usetrack: true, 'bt:src': 'file', 'bt:loop': {}, key: song.key, lyrKey: song.key, tabs: tabs };
      if (o) { Object.assign(put, { marks: o.marks, beats: st.an.beats.map(function (t) { return Math.round(t * 100) / 100; }), grid: { per: st.an.per, ph: st.an.ph }, bsPer: st.an.per, capo: st.capo, bpm: o.song.bpm, src: { text: st.text, edits: st.edits, names: st.names, lyOff: st.lyOff, ly: st.ly, noLy: st.noLy, how: st.how, bar: { per: st.an.per, ph: st.an.ph }, key: st.keyFix, capo: st.capoFix } }); if (o.sheet) { put.lyrics = o.sheet; put.lpos = o.lpos; } }
      A.saveSong(song, put); A.askPersist(); (st.bin || []).forEach(function (k) { A.track.del(k); }); V.hide(); A.setSong(id); if (clip) { openClip(tabs.length - 1, clip); return; } A.setView('play'); A.toast(st.old ? song.title + ' is updated.' : song.title + ' is ready. Every tool now follows this recording.');
    }).catch(function (e) { $('asSave').disabled = false; if (window.console) console.warn('save', e); fail(/quota/i.test(e && e.name || '') ? 'There is no room left on this device. Remove an old recording or take, then save again.' : 'The song could not be saved: ' + (e && e.message || 'unknown problem')); });
  }
  function bare() {   // no recording: the chart alone, one bar to a chord, played by the app's band
    if (!title()) return; if (S.text !== $('asText').value) { S.text = $('asText').value; parse(); } var c = S.chart; if (!c) { A.toast('Paste a chord chart first, so there is something to play.'); $('asText').focus(); return; }
    var all = []; c.secs.forEach(function (s) { s.rows.forEach(function (r) { r.ch.forEach(function (x) { all.push(A.parseChord(x.n)); }); }); }); var k = A.chartKeys(all)[0], id = S.id || newId(S.meta.title), yt = $('asYt').value.trim(), yid = yt ? A.ytId(yt) : '';
    if (yt && !yid) { A.toast('That does not look like a YouTube link.'); return; }
    var song = { id: id, title: S.meta.title, artist: S.meta.artist, key: k.tonic, minor: k.minor, bpm: Math.max(30, Math.min(260, +$('asBpm').value || 90)), time: '4/4', lyricsKey: k.tonic, chartNote: 'From a chart you pasted. Add the recording to time it exactly.', sections: c.secs.map(function (s) { return { name: s.name || 'Song', lines: s.rows.map(function (r) { return r.ch.map(function (x) { return A.degreeFor(A.parseChord(x.n), k.tonic); }).filter(Boolean); }).filter(function (l) { return l.length; }) }; }) };
    var put = { lyrics: S.text, lyrKey: k.tonic, capo: c.capo && c.capo < 8 ? c.capo : 0, key: k.tonic, tabs: S.tabs.map(function (t) { t.per = guessPer(t.text, 4); return { name: t.name, text: t.text, per: t.per, n: window.FollowAlong.parseTab(t.text, t.per).notes.length }; }).filter(function (t) { return t.n; }) }; if (put.capo) put.key = (k.tonic + put.capo) % 12; if (yid) { put['bt:src'] = 'yt'; put['bt:yt'] = yid; }
    put.tabs = put.tabs.concat(S.keep); if (S.old) { if (c === S.base) { song = Object.assign({}, S.old, { title: S.meta.title, artist: S.meta.artist }); ['lyrics', 'lyrKey', 'capo', 'key'].forEach(function (q) { delete put[q]; }); } else song = Object.assign({}, S.old, song); }
    try { A.saveSong(song, put); } catch (e) { A.toast(e.message); return; } V.hide(); A.setSong(id); A.setView('play');
  }
  window.SongIn = { sort: sort, tags: tags, stanzas: stanzas, build: build, lrc: lrc, guessPer: guessPer, findLyrics: findLyrics, ask: ask, samples: samples, alignChart: alignChart, open: open, placeTab: placeTab };
  document.addEventListener('osb:ready', function () { A = window.OSBApp; P = window.Pro; });
})();
