/* Chord Lab: every chord, every way to play it, and where it lives on the whole neck.
   Shapes are stored once (as the chord they are named after) and moved up the neck, so one table covers all 12 roots.
   Public API: window.ChordLib = { show, open(name), voicings(pc, qid), parse(name), diagram(frets, opts) } */
(function () {
  'use strict';

  /* ---------- note maths ---------- */
  var LET = ['C', 'D', 'E', 'F', 'G', 'A', 'B'], NAT = [0, 2, 4, 5, 7, 9, 11];
  var OPENPC = [4, 9, 2, 7, 11, 4], OPENMIDI = [40, 45, 50, 55, 59, 64];
  var STRNAME = ['low E', 'A', 'D', 'G', 'B', 'high e'];
  function acc(n) { return n === 0 ? '' : n > 0 ? new Array(n + 1).join('♯') : new Array(-n + 1).join('♭'); }
  function spell(li, pc) {
    var l = ((li % 7) + 7) % 7, d = (((pc - NAT[l]) % 12) + 12) % 12;
    if (d > 6) d -= 12;
    return LET[l] + acc(d);
  }
  var ROOTS = [
    { pc: 0, li: 0, n: 'C' }, { pc: 1, li: 1, n: 'D♭', alt: 'C♯' }, { pc: 2, li: 1, n: 'D' },
    { pc: 3, li: 2, n: 'E♭', alt: 'D♯' }, { pc: 4, li: 2, n: 'E' }, { pc: 5, li: 3, n: 'F' },
    { pc: 6, li: 3, n: 'F♯', alt: 'G♭' }, { pc: 7, li: 4, n: 'G' }, { pc: 8, li: 5, n: 'A♭', alt: 'G♯' },
    { pc: 9, li: 5, n: 'A' }, { pc: 10, li: 6, n: 'B♭', alt: 'A♯' }, { pc: 11, li: 6, n: 'B' }
  ];

  /* ---------- chord types ---------- */
  function iv(list) { return list.map(function (x) { return { s: x[0], l: x[1], r: x[2] }; }); }
  var Q = [
    { id: 'maj', n: 'Major', sym: '', g: 'Triads', feel: 'Bright and settled. Home base.', iv: iv([[0, 0, 'R'], [4, 2, '3'], [7, 4, '5']]) },
    { id: 'min', n: 'Minor', sym: 'm', g: 'Triads', feel: 'Darker and more serious.', iv: iv([[0, 0, 'R'], [3, 2, '♭3'], [7, 4, '5']]) },
    { id: 'sus2', n: 'Sus2', sym: 'sus2', g: 'Triads', feel: 'Open and floating. The 2nd replaces the third, so it is neither major nor minor.', iv: iv([[0, 0, 'R'], [2, 1, '2'], [7, 4, '5']]) },
    { id: 'sus4', n: 'Sus4', sym: 'sus4', g: 'Triads', feel: 'Hanging and tense. It wants to fall back to the major chord.', iv: iv([[0, 0, 'R'], [5, 3, '4'], [7, 4, '5']]) },
    { id: 'dim', n: 'Diminished', sym: 'dim', g: 'Triads', feel: 'Tense and unstable. Often a passing chord.', iv: iv([[0, 0, 'R'], [3, 2, '♭3'], [6, 4, '♭5']]) },
    { id: 'aug', n: 'Augmented', sym: 'aug', g: 'Triads', feel: 'Strange and wandering. Good for a lift into the next chord.', iv: iv([[0, 0, 'R'], [4, 2, '3'], [8, 4, '♯5']]) },
    { id: '7', n: 'Dominant 7', sym: '7', g: 'Sevenths', feel: 'Bluesy. It pulls toward the chord a fifth below.', iv: iv([[0, 0, 'R'], [4, 2, '3'], [7, 4, '5'], [10, 6, '♭7']]) },
    { id: 'maj7', n: 'Major 7', sym: 'maj7', g: 'Sevenths', feel: 'Dreamy and smooth.', iv: iv([[0, 0, 'R'], [4, 2, '3'], [7, 4, '5'], [11, 6, '7']]) },
    { id: 'm7', n: 'Minor 7', sym: 'm7', g: 'Sevenths', feel: 'Mellow. Soul, folk and jazz.', iv: iv([[0, 0, 'R'], [3, 2, '♭3'], [7, 4, '5'], [10, 6, '♭7']]) },
    { id: 'm7b5', n: 'Half-diminished', sym: 'm7♭5', g: 'Sevenths', feel: 'Moody and unresolved. The ii chord in a minor key.', iv: iv([[0, 0, 'R'], [3, 2, '♭3'], [6, 4, '♭5'], [10, 6, '♭7']]) },
    { id: 'dim7', n: 'Diminished 7', sym: 'dim7', g: 'Sevenths', feel: 'Dramatic. Four notes equally spaced, so it can resolve many ways.', iv: iv([[0, 0, 'R'], [3, 2, '♭3'], [6, 4, '♭5'], [9, 6, 'bb7']]) },
    { id: '6', n: 'Sixth', sym: '6', g: 'Embellished', feel: 'Sweet and old-fashioned. A major chord with a bit of sparkle.', iv: iv([[0, 0, 'R'], [4, 2, '3'], [7, 4, '5'], [9, 5, '6']]) },
    { id: 'm6', n: 'Minor 6', sym: 'm6', g: 'Embellished', feel: 'Dark but bright on top. A film-noir sound.', iv: iv([[0, 0, 'R'], [3, 2, '♭3'], [7, 4, '5'], [9, 5, '6']]) },
    { id: 'add9', n: 'Add9', sym: 'add9', g: 'Embellished', feel: 'A major chord with the 9th on top. Open and modern.', iv: iv([[0, 0, 'R'], [4, 2, '3'], [7, 4, '5'], [2, 1, '9']]) },
    { id: 'madd9', n: 'Minor add9', sym: 'm(add9)', g: 'Embellished', feel: 'A minor chord with the 9th on top. Wistful.', iv: iv([[0, 0, 'R'], [3, 2, '♭3'], [7, 4, '5'], [2, 1, '9']]) },
    { id: '9', n: 'Dominant 9', sym: '9', g: 'Embellished', feel: 'A rich, funky 7th chord.', iv: iv([[0, 0, 'R'], [4, 2, '3'], [7, 4, '5'], [10, 6, '♭7'], [2, 1, '9']]) },
    { id: 'maj9', n: 'Major 9', sym: 'maj9', g: 'Embellished', feel: 'Lush and dreamy.', iv: iv([[0, 0, 'R'], [4, 2, '3'], [7, 4, '5'], [11, 6, '7'], [2, 1, '9']]) },
    { id: '5', n: 'Power chord', sym: '5', g: 'Power chords', feel: 'Root and fifth only. No third, so it is neither major nor minor. Loud and clear with distortion.', iv: iv([[0, 0, 'R'], [7, 4, '5']]) }
  ];
  var QBY = {};
  Q.forEach(function (q) { QBY[q.id] = q; });
  var GROUPS = ['Triads', 'Sevenths', 'Embellished', 'Power chords'];

  /* ---------- shapes: each is written as the chord it is named after, then moved up the neck ----------
     f = six characters, low E to high e. x = do not play. r = pitch class of the root as written. */
  var SH = {
    maj: [
      { n: 'E shape', r: 4, f: '022100' }, { n: 'A shape', r: 9, f: 'x02220' }, { n: 'D shape', r: 2, f: 'xx0232' },
      { n: 'C shape', r: 0, f: 'x32010' }, { n: 'G shape', r: 7, f: '320003' },
      { n: 'Rock G shape', r: 7, f: '320033', tag: 'variation' }, { n: 'Small F shape', r: 5, f: 'xx3211', tag: 'four strings' }
    ],
    min: [
      { n: 'E shape', r: 4, f: '022000' }, { n: 'A shape', r: 9, f: 'x02210' }, { n: 'D shape', r: 2, f: 'xx0231' },
      { n: 'Small F shape', r: 5, f: 'xx3111', tag: 'four strings' }
    ],
    sus2: [
      { n: 'E shape', r: 4, f: '024400' }, { n: 'A shape', r: 9, f: 'x02200' }, { n: 'D shape', r: 2, f: 'xx0230' },
      { n: 'C shape', r: 0, f: 'x30013' }, { n: 'G shape', r: 7, f: '300233' }
    ],
    sus4: [
      { n: 'E shape', r: 4, f: '022200' }, { n: 'A shape', r: 9, f: 'x02230' }, { n: 'D shape', r: 2, f: 'xx0233' },
      { n: 'C shape', r: 0, f: 'x33011' }, { n: 'G shape', r: 7, f: '330013' }
    ],
    dim: [
      { n: 'D shape', r: 2, f: 'xx0131' }, { n: 'A shape', r: 9, f: 'x0121x' }, { n: 'C shape', r: 0, f: 'x3454x' }
    ],
    aug: [
      { n: 'E shape', r: 4, f: '032110' }, { n: 'C shape', r: 0, f: 'x32110' }, { n: 'D shape', r: 2, f: 'xx0332' }
    ],
    '7': [
      { n: 'E shape', r: 4, f: '020100' }, { n: 'A shape', r: 9, f: 'x02020' }, { n: 'D shape', r: 2, f: 'xx0212' },
      { n: 'C shape', r: 0, f: 'x32310' }, { n: 'G shape', r: 7, f: '320001' }, { n: 'B shape', r: 11, f: 'x21202', tag: 'variation' }
    ],
    maj7: [
      { n: 'E shape', r: 4, f: '021100' }, { n: 'A shape', r: 9, f: 'x02120' }, { n: 'D shape', r: 2, f: 'xx0222' },
      { n: 'C shape', r: 0, f: 'x32000' }, { n: 'G shape', r: 7, f: '320002' }, { n: 'Small F shape', r: 5, f: 'xx3210', tag: 'four strings' }
    ],
    m7: [
      { n: 'E shape', r: 4, f: '020000' }, { n: 'A shape', r: 9, f: 'x02010' }, { n: 'D shape', r: 2, f: 'xx0211' },
      { n: 'C shape', r: 0, f: 'x3131x', tag: 'four strings' }
    ],
    m7b5: [
      { n: 'D shape', r: 2, f: 'xx0111' }, { n: 'A shape', r: 9, f: 'x0101x' }
    ],
    dim7: [
      { n: 'D shape', r: 2, f: 'xx0101' }, { n: 'A shape', r: 9, f: 'x01212' }
    ],
    '6': [
      { n: 'E shape', r: 4, f: '022120' }, { n: 'A shape', r: 9, f: 'x02222' }, { n: 'D shape', r: 2, f: 'xx0202' },
      { n: 'C shape', r: 0, f: 'x32210' }, { n: 'G shape', r: 7, f: '320000' }
    ],
    m6: [
      { n: 'E shape', r: 4, f: '022020' }, { n: 'A shape', r: 9, f: 'x02212' }, { n: 'D shape', r: 2, f: 'xx0201' }
    ],
    add9: [
      { n: 'C shape', r: 0, f: 'x32030' }, { n: 'E shape', r: 4, f: '024100' }, { n: 'A shape', r: 9, f: 'x02420' }, { n: 'G shape', r: 7, f: '320203' }
    ],
    madd9: [
      { n: 'A shape', r: 9, f: 'x02410' }, { n: 'E shape', r: 4, f: '024000' }
    ],
    '9': [
      { n: 'E shape', r: 4, f: '020102' }, { n: 'A shape', r: 9, f: 'x02423' }, { n: 'C shape', r: 0, f: 'x32333' }
    ],
    maj9: [
      { n: 'A shape', r: 9, f: 'x02100' }, { n: 'C shape', r: 0, f: 'x32430' }
    ],
    '5': [
      { n: 'Root on the low E string', r: 4, f: '022xxx' }, { n: 'Root on the A string', r: 9, f: 'x022xx' },
      { n: 'Root on the D string', r: 2, f: 'xx023x' }, { n: 'Two notes, low E string', r: 4, f: '02xxxx', tag: 'two strings' },
      { n: 'Two notes, A string', r: 9, f: 'x02xxx', tag: 'two strings' }
    ]
  };
  /* common slash chords in open position (bass note named after the slash) */
  var SLASH = [
    { n: 'G/B', f: 'x20003', t: 'G major with B in the bass. Walks C → G/B → Am.' },
    { n: 'G/D', f: 'xx0003', t: 'G with its fifth in the bass.' },
    { n: 'G/F♯', f: '220003', t: 'Walks the bass down from G to Em.' },
    { n: 'C/G', f: '332010', t: 'C with its fifth in the bass. Very common before G.' },
    { n: 'C/E', f: '032010', t: 'C with the third in the bass.' },
    { n: 'C/B', f: 'x22010', t: 'C with a 7th in the bass (also Cmaj7). Walks C → C/B → Am.' },
    { n: 'D/F♯', f: '200232', t: 'The classic walk-down: D → D/F♯ → G.' },
    { n: 'D/A', f: 'x00232', t: 'D with its fifth in the bass.' },
    { n: 'Am/G', f: '302210', t: 'Walks the bass down from Am: Am → Am/G → F.' },
    { n: 'Am/E', f: '002210', t: 'Am with its fifth in the bass.' },
    { n: 'Am/C', f: 'x32210', t: 'Am with the third in the bass (this is also C6).' },
    { n: 'Em/B', f: 'x22000', t: 'Em with its fifth in the bass.' },
    { n: 'F/C', f: 'x33211', t: 'F with its fifth in the bass.' },
    { n: 'F/A', f: 'x03211', t: 'F with the third in the bass. Easier than the full barre.' },
    { n: 'E/G♯', f: '422100', t: 'E with the third in the bass.' },
    { n: 'A/C♯', f: 'x42220', t: 'A with the third in the bass.' }
  ];

  function parseFrets(s) {
    var a = [];
    for (var i = 0; i < 6; i++) { var c = s.charAt(i); a.push(c === 'x' ? -1 : parseInt(c, 10)); }
    return a;
  }
  function maxOf(a) { var m = -1; a.forEach(function (v) { if (v > m) m = v; }); return m; }
  function minPos(a) { var m = 99; a.forEach(function (v) { if (v > 0 && v < m) m = v; }); return m === 99 ? 0 : m; }

  /* every way to play chord type qid on root pc, lowest position first */
  function voicings(rootPc, qid) {
    var out = [], seen = {};
    (SH[qid] || []).forEach(function (sh) {
      var base = parseFrets(sh.f), hasOpen = base.indexOf(0) > -1, minF = minPos(base);
      var s0 = (((rootPc - sh.r) % 12) + 12) % 12, shifts = [s0, s0 + 12];
      if (!hasOpen && s0 - 12 >= -minF) shifts.push(s0 - 12);
      shifts.forEach(function (s) {
        if (s < 0 && hasOpen) return;
        var v = base.map(function (x) { return x < 0 ? -1 : x === 0 ? (s > 0 ? s : 0) : x + s; });
        if (maxOf(v) > 15) return;
        var key = v.join(',');
        if (seen[key]) return;
        seen[key] = 1;
        out.push({ f: v, form: sh.n, tag: sh.tag || '', shift: s });
      });
    });
    out.forEach(function (o) {
      var pl = o.f.filter(function (x) { return x >= 0; });
      o.low = Math.min.apply(null, pl); o.high = maxOf(o.f); o.pos = o.f.indexOf(0) > -1 ? 0 : minPos(o.f);
      o.open = o.f.indexOf(0) > -1;
      var mn = minPos(o.f);
      o.barre = !o.open && mn > 0 && o.f.filter(function (x) { return x === mn; }).length >= 2;
      o.strings = pl.length;
    });
    out.sort(function (a, b) { return (a.pos - b.pos) || (a.high - b.high); });
    return out;
  }
  function easiest(rootPc, qid) {
    var v = voicings(rootPc, qid);
    if (!v.length) return null;
    var open = v.filter(function (x) { return x.open; });
    return (open.length ? open : v)[0];
  }
  function posText(v) {
    if (v.open) return 'Open position';
    if (v.barre) return 'Barre at fret ' + minPos(v.f);
    return 'Fret ' + minPos(v.f);
  }

  /* roles of each sounding string, e.g. R 3 5 */
  function roleOf(rootPc, qid, stringIdx, fret) {
    var pc = (OPENPC[stringIdx] + fret) % 12, d = (pc - rootPc + 12) % 12, q = QBY[qid];
    for (var i = 0; i < q.iv.length; i++) if (q.iv[i].s === d) return q.iv[i].r;
    return '?';
  }
  function tonePcs(rootPc, qid) { return QBY[qid].iv.map(function (x) { return (rootPc + x.s) % 12; }); }
  function notesOf(rootPc, qid) {
    var r = ROOTS[rootPc];
    return QBY[qid].iv.map(function (x) { return spell(r.li + x.l, (rootPc + x.s) % 12); });
  }

  /* ---------- parse a chord name like Am7, F#m, Bdim, Gsus4 ---------- */
  var SUF = { '': 'maj', 'maj': 'maj', 'M': 'maj', 'm': 'min', 'min': 'min', '-': 'min', 'sus2': 'sus2', 'sus4': 'sus4', 'sus': 'sus4', 'dim': 'dim', '°': 'dim', 'aug': 'aug', '+': 'aug',
    '7': '7', 'maj7': 'maj7', 'M7': 'maj7', 'm7': 'm7', 'min7': 'm7', 'm7b5': 'm7b5', 'm7♭5': 'm7b5', 'ø': 'm7b5', 'dim7': 'dim7', '6': '6', 'm6': 'm6', 'add9': 'add9', 'madd9': 'madd9', 'm(add9)': 'madd9',
    '9': '9', 'maj9': 'maj9', '5': '5' };
  /* key used to save a favourite shape for a chord: root + type, only when the name is exactly understood */
  function keyOf(name) {
    var m = /^([A-G])([#b♯♭]?)(.*?)(?:\/.*)?$/.exec(String(name).trim());
    if (!m || SUF[m[3]] === undefined) return null;
    var p = parse(name); return p ? p.pc + ':' + p.q : null;
  }
  function parse(name) {
    var m = /^([A-G])([#b♯♭]?)(.*?)(?:\/.*)?$/.exec(String(name).trim());
    if (!m) return null;
    var pc = (NAT[LET.indexOf(m[1])] + (m[2] === '#' || m[2] === '♯' ? 1 : m[2] === 'b' || m[2] === '♭' ? -1 : 0) + 12) % 12;
    var q = SUF[m[3]];
    if (!q) q = /^m(?!aj)/.test(m[3]) ? 'min' : 'maj';
    return { pc: pc, q: q };
  }

  /* ---------- chord diagram ---------- */
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var NOTENAME = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  function diagram(v, o) {
    o = o || {};
    var fr = v.filter(function (x) { return x > 0; });
    var mx = fr.length ? Math.max.apply(null, fr) : 0, mn = fr.length ? Math.min.apply(null, fr) : 1;
    var base = mx > 5 ? mn : 1, NF = Math.max(5, mx - base + 1);
    var X0 = 24, DX = 12, Y0 = 28, DY = 17, H = Y0 + NF * DY + 10, i;
    var s = '<svg class="cf-dg" viewBox="0 0 104 ' + H + '" role="img" aria-label="' + esc(o.alt || 'Chord diagram') + '">';
    if (base === 1) s += '<line x1="' + X0 + '" y1="' + Y0 + '" x2="' + (X0 + 5 * DX) + '" y2="' + Y0 + '" class="cf-nut"/>';
    else s += '<text x="' + (X0 - 6) + '" y="' + (Y0 + DY * 0.62) + '" class="cf-fr" text-anchor="end">' + base + 'fr</text>';
    for (i = 0; i <= NF; i++) s += '<line x1="' + X0 + '" y1="' + (Y0 + i * DY) + '" x2="' + (X0 + 5 * DX) + '" y2="' + (Y0 + i * DY) + '" class="cf-wire"/>';
    for (i = 0; i < 6; i++) s += '<line x1="' + (X0 + i * DX) + '" y1="' + Y0 + '" x2="' + (X0 + i * DX) + '" y2="' + (Y0 + NF * DY) + '" class="cf-str"/>';
    var mnf = minPos(v), cnt = v.filter(function (x) { return x === mnf; }).length;
    var barre = mnf > 0 && v.indexOf(0) < 0 && cnt >= 2;
    if (barre) {
      var idx = []; v.forEach(function (x, j) { if (x === mnf) idx.push(j); });
      var y = Y0 + (mnf - base + 0.5) * DY;
      s += '<rect x="' + (X0 + idx[0] * DX - 5.5) + '" y="' + (y - 5.5) + '" width="' + ((idx[idx.length - 1] - idx[0]) * DX + 11) + '" height="11" rx="5.5" class="cf-barre"/>';
    }
    v.forEach(function (x, j) {
      var cx = X0 + j * DX;
      if (x < 0) { s += '<text x="' + cx + '" y="' + (Y0 - 9) + '" class="cf-mute" text-anchor="middle">x</text>'; return; }
      var role = o.rootPc !== undefined ? roleOf(o.rootPc, o.qid, j, x) : '';
      var isRoot = role === 'R';
      var label = o.label === 'notes' ? NOTENAME[(OPENPC[j] + x) % 12] : o.label === 'off' ? '' : role;
      if (x === 0) {
        s += '<circle cx="' + cx + '" cy="' + (Y0 - 10) + '" r="4.2" class="cf-open' + (isRoot ? ' r' : '') + '"/>';
        if (label) s += '<text x="' + cx + '" y="' + (Y0 - 19.5) + '" class="cf-ot' + (isRoot ? ' r' : '') + '" text-anchor="middle">' + esc(label) + '</text>';
        return;
      }
      var cy = Y0 + (x - base + 0.5) * DY;
      s += '<circle cx="' + cx + '" cy="' + cy + '" r="6" class="cf-dot' + (isRoot ? ' r' : '') + '"/>';
      if (label) s += '<text x="' + cx + '" y="' + cy + '" class="cf-dt' + (isRoot ? ' r' : '') + '" text-anchor="middle">' + esc(label) + '</text>';
    });
    return s + '</svg>';
  }

  /* ---------- the whole neck ---------- */
  var NW = 36, NH = 24, NL = 30, NT = 24, NFRETS = 15;
  var CF = ['var(--cf1)', 'var(--cf2)', 'var(--cf3)', 'var(--cf4)', 'var(--cf5)', 'var(--cf6)', 'var(--cf7)'];
  function neckBase() {
    var W = NL + (NFRETS + 1) * NW + 6, H = NT + 6 * NH + 26, s = '', r, f;
    s += '<svg class="cf-neck" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Guitar neck, open strings and frets 1 to 15">';
    [3, 5, 7, 9, 12, 15].forEach(function (n) { s += '<text x="' + (NL + n * NW + NW / 2) + '" y="14" class="cf-fn" text-anchor="middle">' + n + '</text>'; });
    for (r = 0; r < 6; r++) {
      var y = NT + r * NH + NH / 2;
      s += '<line x1="' + (NL + NW) + '" y1="' + y + '" x2="' + (W - 6) + '" y2="' + y + '" class="cf-str"/>';
      s += '<text x="' + (NL - 8) + '" y="' + y + '" class="cf-sn" text-anchor="end">' + STRNAME[5 - r].replace('low E', 'E').replace('high e', 'e') + '</text>';
    }
    for (f = 1; f <= NFRETS; f++) s += '<line x1="' + (NL + (f + 1) * NW) + '" y1="' + (NT + NH / 2) + '" x2="' + (NL + (f + 1) * NW) + '" y2="' + (NT + 5.5 * NH) + '" class="cf-wire"/>';
    s += '<line x1="' + (NL + NW) + '" y1="' + (NT + NH / 2 - 2) + '" x2="' + (NL + NW) + '" y2="' + (NT + 5.5 * NH + 2) + '" class="cf-nut"/>';
    [3, 5, 7, 9].forEach(function (n) { s += '<circle cx="' + (NL + n * NW + NW / 2) + '" cy="' + (NT + 3 * NH) + '" r="3" class="cf-inlay"/>'; });
    s += '<circle cx="' + (NL + 12 * NW + NW / 2) + '" cy="' + (NT + 2 * NH) + '" r="3" class="cf-inlay"/><circle cx="' + (NL + 12 * NW + NW / 2) + '" cy="' + (NT + 4 * NH) + '" r="3" class="cf-inlay"/>';
    return { s: s, W: W, H: H };
  }
  function nx(f) { return NL + f * NW + NW / 2; }
  function ny(strIdx) { return NT + (5 - strIdx) * NH + NH / 2; }
  /* chord shapes laid over the neck, one colour per shape */
  function neckVoicings(rootPc, qid, vs, vis) {
    var b = neckBase(), s = b.s, pcs = tonePcs(rootPc, qid), i, f;
    for (i = 0; i < 6; i++) for (f = 0; f <= NFRETS; f++) {
      var pc = (OPENPC[i] + f) % 12;
      if (pcs.indexOf(pc) > -1) s += '<circle cx="' + nx(f) + '" cy="' + ny(i) + '" r="' + (pc === rootPc ? 6 : 4.5) + '" class="cf-ghost' + (pc === rootPc ? ' r' : '') + '"/>';
    }
    vs.forEach(function (v, k) {
      if (!vis[k]) return;
      var col = CF[k % CF.length];
      v.f.forEach(function (x, j) {
        if (x < 0) return;
        var role = roleOf(rootPc, qid, j, x);
        s += '<circle cx="' + nx(x) + '" cy="' + ny(j) + '" r="9" fill="' + col + '" class="cf-nd' + (role === 'R' ? ' r' : '') + '"/><text x="' + nx(x) + '" y="' + ny(j) + '" class="cf-ndt" text-anchor="middle">' + esc(role) + '</text>';
      });
      var lo = v.f.filter(function (x) { return x >= 0; }), a = Math.min.apply(null, lo), z = Math.max.apply(null, lo);
      var xm = (nx(a) + nx(z)) / 2;
      s += '<rect x="' + (nx(a) - 12) + '" y="' + (NT + 6 * NH + 6) + '" width="' + (nx(z) - nx(a) + 24) + '" height="3" rx="1.5" fill="' + col + '"/>';
      s += '<text x="' + xm + '" y="' + (NT + 6 * NH + 21) + '" class="cf-bl" fill="' + col + '" text-anchor="middle">' + String.fromCharCode(65 + k) + '</text>';
    });
    return s + '</svg>';
  }
  /* a key's notes over the neck, one chord highlighted */
  function neckKey(scalePcs, scaleNames, chordPcs, chordRoot) {
    var b = neckBase(), s = b.s, i, f;
    for (i = 0; i < 6; i++) for (f = 0; f <= NFRETS; f++) {
      var pc = (OPENPC[i] + f) % 12, si = scalePcs.indexOf(pc);
      if (si < 0) continue;
      var inChord = chordPcs.indexOf(pc) > -1, isRoot = pc === chordRoot;
      s += '<circle cx="' + nx(f) + '" cy="' + ny(i) + '" r="' + (inChord ? 9 : 7) + '" class="cf-kd' + (inChord ? ' c' : '') + (isRoot ? ' r' : '') + '"/>';
      s += '<text x="' + nx(f) + '" y="' + ny(i) + '" class="cf-kt' + (inChord ? ' c' : '') + (isRoot ? ' r' : '') + '" text-anchor="middle">' + esc(scaleNames[si]) + '</text>';
    }
    return s + '</svg>';
  }

  /* ---------- sound ---------- */
  var AC = null;
  function ctx() {
    try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { AC = null; }
    return AC;
  }
  function pluck(midi, t, vol) {
    var a = AC, o = a.createOscillator(), o2 = a.createOscillator(), g = a.createGain(), lp = a.createBiquadFilter(), f = 440 * Math.pow(2, (midi - 69) / 12);
    o.type = 'triangle'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2;
    lp.type = 'lowpass'; lp.frequency.value = 2600;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.9);
    o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(a.destination);
    o.start(t); o2.start(t); o.stop(t + 2); o2.stop(t + 2);
  }
  function strum(frets) {
    if (!ctx()) return;
    var t = AC.currentTime + 0.02, k = 0;
    frets.forEach(function (x, i) { if (x >= 0) { pluck(OPENMIDI[i] + x, t + k * 0.038, 0.13); k++; } });
  }
  function seq(list) {
    if (!ctx()) return;
    var t = AC.currentTime + 0.02;
    list.forEach(function (fr, n) { var k = 0; fr.forEach(function (x, i) { if (x >= 0) { pluck(OPENMIDI[i] + x, t + n * 1.05 + k * 0.035, 0.12); k++; } }); });
  }

  /* ---------- state ---------- */
  var S = { mode: 'find', root: 7, q: 'maj', kRoot: 7, kMode: 'major', kSel: 0, label: 'roles', vis: null };
  var KEY = 'osb:chords', built = false, host = null;
  function load() { try { var o = JSON.parse(localStorage.getItem(KEY) || '{}'); ['mode', 'root', 'q', 'kRoot', 'kMode', 'kSel', 'label'].forEach(function (k) { if (o[k] !== undefined) S[k] = o[k]; }); if (!QBY[S.q]) S.q = 'maj'; if (!ROOTS[S.root]) S.root = 7; if (!ROOTS[S.kRoot]) S.kRoot = 7; } catch (e) {} }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ mode: S.mode, root: S.root, q: S.q, kRoot: S.kRoot, kMode: S.kMode, kSel: S.kSel, label: S.label })); } catch (e) {} }

  /* ---------- keys ---------- */
  var MAJSC = [0, 2, 4, 5, 7, 9, 11], MINSC = [0, 2, 3, 5, 7, 8, 10];
  function keyName(pc, mode) {
    if (mode === 'minor') { if (pc === 1) return { n: 'C♯', li: 0 }; if (pc === 8) return { n: 'G♯', li: 4 }; }
    return { n: ROOTS[pc].n, li: ROOTS[pc].li };
  }
  function keyFamily(pc, mode) {
    var kn = keyName(pc, mode), S7 = mode === 'minor' ? MINSC : MAJSC, names = [], pcs = [], out = [], i, RN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
    for (i = 0; i < 7; i++) { var p = (pc + S7[i]) % 12; pcs.push(p); names.push(spell(kn.li + i, p)); }
    for (i = 0; i < 7; i++) {
      var s3 = (pcs[(i + 2) % 7] - pcs[i] + 12) % 12, s5 = (pcs[(i + 4) % 7] - pcs[i] + 12) % 12;
      var q = s3 === 4 && s5 === 7 ? 'maj' : s3 === 3 && s5 === 7 ? 'min' : s3 === 3 && s5 === 6 ? 'dim' : 'aug';
      var d = S7[i] - MAJSC[i], pre = d < 0 ? '♭' : d > 0 ? '♯' : '';
      var rn = pre + (q === 'min' || q === 'dim' ? RN[i].toLowerCase() : RN[i]) + (q === 'dim' ? '°' : q === 'aug' ? '+' : '');
      out.push({ pc: pcs[i], q: q, name: names[i] + QBY[q].sym, rn: rn });
    }
    return { fam: out, pcs: pcs, names: names, keyName: kn.n };
  }

  /* ---------- rendering ---------- */
  function chip(attrs, label, on) { return '<button class="cf-chip' + (on ? ' on' : '') + '" type="button" ' + attrs + ' aria-pressed="' + (on ? 'true' : 'false') + '">' + label + '</button>'; }
  function rootChips(cur, attr) {
    return ROOTS.map(function (r) { return chip(attr + '="' + r.pc + '"', esc(r.n) + (r.alt ? '<small>' + esc(r.alt) + '</small>' : ''), r.pc === cur); }).join('');
  }
  function tile(v, rootPc, qid, letter, k, extra) {
    var nm = ROOTS[rootPc].n + QBY[qid].sym;
    var meta = [v.form, posText(v)].filter(Boolean).join(' · ');
    return '<figure class="cf-tile">' +
      '<figcaption>' + (letter ? '<span class="cf-badge" style="background:' + CF[k % CF.length] + '">' + letter + '</span>' : '') + '<b>' + esc(extra && extra.name || nm) + '</b></figcaption>' +
      diagram(v.f, { rootPc: rootPc, qid: qid, label: S.label, alt: nm + ', ' + meta }) +
      '<p class="cf-meta">' + esc(meta) + (v.tag ? ' · ' + esc(v.tag) : '') + '</p>' +
      '<p class="cf-fr6 mono">' + v.f.map(function (x) { return x < 0 ? 'x' : x; }).join(' ') + '</p>' +
      '<div class="cf-row"><button class="btn sm" type="button" data-hear="' + v.f.join(',') + '">Hear it</button>' + favBtn(rootPc, qid, v) + '</div></figure>';
  }
  function favApi() { return window.SongFavs && window.SongFavs.song() ? window.SongFavs : null; }
  function favBtn(rootPc, qid, v) {
    var F = favApi(); if (!F) return '';
    var cur = F.get(rootPc + ':' + qid), on = cur && cur.join(',') === v.f.join(',');
    return '<button class="btn sm cf-fav' + (on ? ' on' : '') + '" type="button" data-fav="' + rootPc + ':' + qid + '|' + v.f.join(',') + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + (on ? '★ Saved' : '☆ Use in song') + '</button>';
  }
  function savedList() {
    var F = favApi(); if (!F) return '';
    var all = F.all(), keys = Object.keys(all);
    var h = '<div class="cf-card"><div class="cf-label">Saved for ' + esc(F.song().short) + '</div>';
    if (!keys.length) return h + '<p class="cf-sub" style="margin:0">Tap ☆ Use in song under any shape. The Chart tab will show that shape for the chord in this song.</p></div>';
    h += '<div class="cf-chips">' + keys.map(function (k) {
      var p = k.split(':'), nm = ROOTS[+p[0]] && QBY[p[1]] ? ROOTS[+p[0]].n + QBY[p[1]].sym : k;
      return '<span class="cf-saved"><button type="button" class="cf-chip" data-open="' + p[0] + ',' + p[1] + '">★ ' + esc(nm) + ' <small>' + all[k].map(function (x) { return x < 0 ? 'x' : x; }).join(' ') + '</small></button><button type="button" class="cf-x" data-unfav="' + esc(k) + '" aria-label="Remove saved ' + esc(nm) + '">×</button></span>';
    }).join('') + '</div></div>';
    return h;
  }
  function labelSwitch() {
    return '<div class="cf-seg" role="group" aria-label="What the dots show"><span class="cf-lab">Dots show</span>' +
      [['roles', 'Roles'], ['notes', 'Notes'], ['off', 'Nothing']].map(function (x) { return chip('data-label="' + x[0] + '"', x[1], S.label === x[0]); }).join('') + '</div>';
  }
  function renderFind() {
    var q = QBY[S.q], rn = ROOTS[S.root], name = rn.n + q.sym, vs = voicings(S.root, S.q);
    if (!S.vis || S.vis.length !== vs.length || S.visKey !== S.root + q.id) { S.vis = vs.map(function () { return true; }); S.visKey = S.root + q.id; }
    var notes = notesOf(S.root, S.q), roles = q.iv.map(function (x) { return x.r; });
    var h = '';
    h += savedList();
    h += '<div class="cf-card"><div class="cf-label">Root</div><div class="cf-chips">' + rootChips(S.root, 'data-root') + '</div>';
    GROUPS.forEach(function (g) {
      h += '<div class="cf-label">' + g + '</div><div class="cf-chips">' + Q.filter(function (x) { return x.g === g; }).map(function (x) { return chip('data-q="' + x.id + '"', esc(x.n), x.id === S.q); }).join('') + '</div>';
    });
    h += '</div>';
    h += '<div class="cf-card cf-head"><div><div class="cf-big">' + esc(name) + '</div><div class="cf-notes">' + notes.map(function (n, i) { return '<span class="cf-note">' + esc(roles[i]) + '<b>' + esc(n) + '</b></span>'; }).join('') + '</div><p class="cf-feel">' + esc(q.feel) + '</p></div>' + labelSwitch() + '</div>';
    if (!vs.length) {
      h += '<div class="cf-card"><p>No stored shape for this one yet.</p></div>';
    } else {
      h += '<h3 class="cf-h">' + vs.length + ' ways to play ' + esc(name) + '</h3><p class="cf-sub">Lowest on the neck first. Open circle means ring the string, x means skip it. A bar across the top is a barre: lay one finger flat across those strings.</p>';
      h += '<div class="cf-grid">' + vs.map(function (v, k) { return tile(v, S.root, S.q, String.fromCharCode(65 + k), k); }).join('') + '</div>';
      h += '<h3 class="cf-h">Where ' + esc(name) + ' lives on the whole neck</h3><p class="cf-sub">Each colour is one of the shapes above, with its letter underneath. The faint rings are every other place these notes occur. Tap a shape to hide or show it.</p>';
      h += '<div class="cf-legend">' + vs.map(function (v, k) { return '<button type="button" class="cf-lg' + (S.vis[k] ? ' on' : '') + '" data-vis="' + k + '" aria-pressed="' + (S.vis[k] ? 'true' : 'false') + '"><span class="cf-badge" style="background:' + CF[k % CF.length] + '">' + String.fromCharCode(65 + k) + '</span>' + esc(v.form) + ' · ' + (v.open ? 'open' : 'fret ' + minPos(v.f)) + '</button>'; }).join('') + '</div>';
      h += '<div class="cf-scroll">' + neckVoicings(S.root, S.q, vs, S.vis) + '</div>';
    }
    /* same root, other flavours */
    h += '<h3 class="cf-h">Dress it up: every flavour of ' + esc(rn.n) + '</h3><p class="cf-sub">The easiest shape for each type of ' + esc(rn.n) + ' chord. Tap one to see all its shapes.</p>';
    GROUPS.forEach(function (g) {
      h += '<div class="cf-label">' + g + '</div><div class="cf-grid sm">' + Q.filter(function (x) { return x.g === g; }).map(function (x) {
        var e = easiest(S.root, x.id); if (!e) return '';
        return '<figure class="cf-tile mini' + (x.id === S.q ? ' cur' : '') + '"><figcaption><b>' + esc(rn.n + x.sym) + '</b></figcaption>' + diagram(e.f, { rootPc: S.root, qid: x.id, label: 'off', alt: rn.n + x.sym }) +
          '<div class="cf-row"><button class="btn sm" type="button" data-hear="' + e.f.join(',') + '">Hear</button><button class="btn sm" type="button" data-pick="' + x.id + '">All shapes</button></div></figure>';
      }).join('') + '</div>';
    });
    /* slash chords and tricks */
    h += '<details class="cf-det"><summary>Slash chords (a different note in the bass)</summary><p class="cf-sub">A slash chord keeps the chord and changes the lowest note, so the bass walks smoothly. These are the common open ones.</p><div class="cf-grid sm">' +
      SLASH.map(function (c) { var f = parseFrets(c.f); return '<figure class="cf-tile mini"><figcaption><b>' + esc(c.n) + '</b></figcaption>' + diagram(f, { label: 'off', alt: c.n }) + '<p class="cf-meta">' + esc(c.t) + '</p><button class="btn sm" type="button" data-hear="' + f.join(',') + '">Hear</button></figure>'; }).join('') + '</div></details>';
    h += '<details class="cf-det"><summary>Tricks that make chords sound better</summary><ul class="cf-tips">' +
      '<li><b>Hammer the sus.</b> Play Dsus4, then lift or add a finger to land on D. The same move works for Asus4 → A and Esus4 → E. It adds movement to a plain strum.</li>' +
      '<li><b>Add the 9th.</b> Try Cadd9 (x32030) in place of C, or Gadd9 (320203) in place of G. They ring open and sit well under a vocal.</li>' +
      '<li><b>Walk the bass.</b> C → C/B → Am → Am/G → F. Each chord changes only the lowest note, so it feels smooth.</li>' +
      '<li><b>Turn a 7th into a lift.</b> End a phrase on G7 before C, or E7 before Am. The 7th gives that chord a pull toward the next one.</li>' +
      '<li><b>Power chords for loud parts.</b> Two or three strings, no third. Rest the edge of your picking hand on the strings near the bridge for a chunky palm mute.</li>' +
      '<li><b>Learn two barre shapes and you know them all.</b> The E shape and A shape, moved up the neck, play every major and minor chord. The neck chart above shows where each one sits.</li>' +
      '<li><b>Capo as a shortcut.</b> Keep the easy open shapes and let the capo change the key. The Chart tab turns the capo into chord shapes for you.</li></ul></details>';
    return h;
  }
  function renderKey() {
    var K = keyFamily(S.kRoot, S.kMode), sel = Math.min(S.kSel, 6), cur = K.fam[sel], h = '';
    h += '<div class="cf-card"><div class="cf-label">Key</div><div class="cf-chips">' +
      chip('data-kmode="major"', 'Major', S.kMode === 'major') + chip('data-kmode="minor"', 'Minor', S.kMode === 'minor') + '</div><div class="cf-chips">' +
      ROOTS.map(function (r) { var kn = keyName(r.pc, S.kMode); return chip('data-kroot="' + r.pc + '"', esc(kn.n), r.pc === S.kRoot); }).join('') + '</div></div>';
    h += '<h3 class="cf-h">The chords of ' + esc(K.keyName) + ' ' + S.kMode + '</h3><p class="cf-sub">Notes: ' + K.names.map(esc).join(' · ') + '. Tap a chord to light it up on the neck below. Use "All shapes" to see every way to play it.</p>';
    h += '<div class="cf-grid sm">' + K.fam.map(function (c, i) {
      var e = easiest(c.pc, c.q);
      return '<figure class="cf-tile mini' + (i === sel ? ' cur' : '') + '"><button class="cf-pick" type="button" data-ksel="' + i + '" aria-pressed="' + (i === sel) + '"><span class="cf-rn">' + esc(c.rn) + '</span><b>' + esc(c.name) + '</b>' +
        (e ? diagram(e.f, { rootPc: c.pc, qid: c.q, label: 'off', alt: c.name }) : '<p class="cf-meta">no shape</p>') + '</button>' +
        '<div class="cf-row">' + (e ? '<button class="btn sm" type="button" data-hear="' + e.f.join(',') + '">Hear</button>' : '') + '<button class="btn sm" type="button" data-open="' + c.pc + ',' + c.q + '">All shapes</button></div></figure>';
    }).join('') + '</div>';
    var chordPcs = tonePcs(cur.pc, cur.q);
    h += '<h3 class="cf-h">' + esc(cur.name) + ' across the whole neck</h3><p class="cf-sub">The big dots are the notes of ' + esc(cur.name) + ' (' + notesOf(cur.pc, cur.q).map(esc).join(' ') + '). The smaller dots are the rest of the key. The gold dots are the root.</p>';
    h += '<div class="cf-scroll">' + neckKey(K.pcs, K.names, chordPcs, cur.pc) + '</div>';
    h += '<div class="row"><button class="btn sm" type="button" data-playkey="1">Hear the whole key (easy shapes)</button></div>';
    return h;
  }
  function render() {
    if (!host) return;
    var h = '<div class="cf-seg big" role="group" aria-label="Mode">' + chip('data-mode="find"', 'Find a chord', S.mode === 'find') + chip('data-mode="key"', 'Chords of a key', S.mode === 'key') + '</div>';
    h += S.mode === 'find' ? renderFind() : renderKey();
    var y = window.scrollY;
    host.innerHTML = h;
    window.scrollTo(0, y);
    save();
  }

  /* ---------- events ---------- */
  function onClick(e) {
    var t = e.target.closest('button'); if (!t || !host.contains(t)) return;
    var d = t.dataset;
    if (d.hear !== undefined) { strum(d.hear.split(',').map(Number)); return; }
    if (d.fav) {
      var fp = d.fav.split('|'), F = favApi(); if (!F) return;
      var cur = F.get(fp[0]), nf = fp[1].split(',').map(Number);
      if (cur && cur.join(',') === nf.join(',')) F.clear(fp[0]); else F.set(fp[0], nf);
      render(); return;
    }
    if (d.unfav) { var F2 = favApi(); if (F2) F2.clear(d.unfav); render(); return; }
    if (d.mode) S.mode = d.mode;
    else if (d.root !== undefined) S.root = +d.root;
    else if (d.q) S.q = d.q;
    else if (d.pick) { S.q = d.pick; try { host.scrollIntoView({ block: 'start' }); } catch (x) {} }
    else if (d.label) S.label = d.label;
    else if (d.vis !== undefined) { S.vis[+d.vis] = !S.vis[+d.vis]; }
    else if (d.kmode) { S.kMode = d.kmode; if (d.kmode === 'minor' && S.kRoot === 1) S.kRoot = 1; S.kSel = 0; }
    else if (d.kroot !== undefined) { S.kRoot = +d.kroot; S.kSel = 0; }
    else if (d.ksel !== undefined) { S.kSel = +d.ksel; var K = keyFamily(S.kRoot, S.kMode), c = K.fam[S.kSel], v = easiest(c.pc, c.q); if (v) strum(v.f); }
    else if (d.open) { var p = d.open.split(','); S.mode = 'find'; S.root = +p[0]; S.q = p[1]; window.scrollTo(0, 0); }
    else if (d.playkey) { var K2 = keyFamily(S.kRoot, S.kMode); seq(K2.fam.slice(0, 7).map(function (c) { var v2 = easiest(c.pc, c.q); return v2 ? v2.f : [-1, -1, -1, -1, -1, -1]; })); return; }
    else return;
    var keepVis = d.vis !== undefined;
    if (!keepVis) S.vis = null;
    render();
  }

  function build() {
    if (built) return;
    host = document.getElementById('cf-root'); if (!host) return;
    built = true; load();
    host.addEventListener('click', onClick);
    render();
  }
  function show() { build(); }
  function open(name) {
    build();
    var p = parse(name); if (!p) return;
    S.mode = 'find'; S.root = p.pc; S.q = p.q; S.vis = null;
    render();
  }

  window.ChordLib = { show: show, open: open, voicings: voicings, parse: parse, diagram: diagram, Q: Q, SLASH: SLASH, notesOf: notesOf, tonePcs: tonePcs, keyFamily: keyFamily, keyOf: keyOf, easiest: easiest };
})();
