/* Open Mic Songbook app. Everything the person adds (lyrics, ticks, settings, recordings) stays on this device. */
(function () {
  'use strict';
  var APP_VERSION = '2.4.0';

  /* ---------- small helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function safeUrl(u) { return (typeof u === 'string' && /^https?:\/\//i.test(u)) ? u : ''; }
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('osb:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('osb:' + k, JSON.stringify(v)); return true; } catch (e) { toast('This phone is out of storage for the app. Delete old takes to make room.'); return false; } },
    del: function (k) { try { localStorage.removeItem('osb:' + k); } catch (e) {} }
  };
  var toastTimer = 0;
  function toast(msg, actionText, action) {
    var t = $('toast');
    t.innerHTML = esc(msg) + (actionText ? '<button type="button">' + esc(actionText) + '</button>' : '');
    t.hidden = false;
    if (actionText) t.querySelector('button').onclick = function () { t.hidden = true; action(); };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, actionText ? 15000 : 3500);
  }
  function fmtSize(b) { return b >= 1073741824 ? (b / 1073741824).toFixed(1) + ' GB' : b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  function fmtDur(s) { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function fmtDate(ms) {
    try { return new Date(ms).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }); }
    catch (e) { return ''; }
  }
  function armed(btn, label, ms) {
    /* two-tap confirm: returns true on the second tap */
    if (btn.getAttribute('data-armed') === '1') { btn.removeAttribute('data-armed'); return true; }
    var orig = btn.textContent;
    btn.setAttribute('data-armed', '1'); btn.textContent = label;
    setTimeout(function () { if (btn.getAttribute('data-armed') === '1') { btn.removeAttribute('data-armed'); btn.textContent = orig; } }, ms || 4000);
    return false;
  }

  /* ---------- music theory ---------- */
  var SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  var FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  var KEYLABEL = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  var FLATKEYS = [1, 3, 5, 8, 10];
  var NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  var ROMAN = { I: 0, II: 2, III: 4, IV: 5, V: 7, VI: 9, VII: 11 };
  var ROMNUM = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7 };
  var degCache = {};
  function parseDeg(s) {
    if (degCache[s] !== undefined) return degCache[s];
    var m = /^([b#]?)(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(.*)$/.exec(String(s));
    var out = null;
    if (m) {
      var acc = m[1], rn = m[2], suf = m[3] || '', up = rn.toUpperCase(), minor = rn !== up, q;
      if (/^[a-z0-9()+°#]*$/i.test(suf)) {
        if (suf === '°' || suf === 'dim') q = 'dim';
        else if (minor) q = suf === '' ? 'm' : (suf.charAt(0) === 'm' && suf.indexOf('maj') !== 0 ? suf : 'm' + suf);
        else q = suf;
        var num = acc + ROMNUM[up];
        out = {
          o: ((ROMAN[up] + (acc === 'b' ? -1 : acc === '#' ? 1 : 0)) % 12 + 12) % 12,
          q: q, flat: acc === 'b',
          n: num + (minor ? q : (q === '7' ? '(7)' : q))
        };
      }
    }
    degCache[s] = out;
    return out;
  }
  function spell(pc, preferFlat) { return (preferFlat ? FLAT : SHARP)[((pc % 12) + 12) % 12]; }
  /* Spell a note the way a player expects in a key: notes of the key follow its key signature,
     borrowed b2, b3, b6 and b7 notes use flats, and #4 uses a sharp unless the key uses flats. */
  function spellIn(pc, key) {
    pc = ((pc % 12) + 12) % 12; key = ((key % 12) + 12) % 12;
    var r = (pc - key + 12) % 12, flatKey = FLATKEYS.indexOf(key) > -1;
    if ([1, 3, 8, 10].indexOf(r) > -1) return FLAT[pc];
    return (flatKey ? FLAT : SHARP)[pc];
  }
  function chordFromDeg(deg, shapeKey) {
    var d = parseDeg(deg);
    if (!d) return '?';
    return spellIn(shapeKey + d.o, shapeKey) + d.q;
  }
  var CHORD_RE = /^([A-G])([#b]?)([^\/\s]*)(?:\/([A-G])([#b]?))?$/;
  var QUAL_RE = /^(maj|min|dim|aug|sus|add|m|M|\d|\+|°|ø|\(|\)|-|b|#)*$/;
  function parseChord(tok) {
    var m = CHORD_RE.exec(tok);
    if (!m || !QUAL_RE.test(m[3])) return null;
    return {
      pc: (NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12,
      q: m[3],
      bass: m[4] ? (NOTE[m[4]] + (m[5] === '#' ? 1 : m[5] === 'b' ? -1 : 0) + 12) % 12 : null
    };
  }
  function transposeChord(tok, semis, targetKey) {
    if (!semis) return tok;
    var c = parseChord(tok);
    if (!c) return tok;
    return spellIn(c.pc + semis, targetKey) + c.q + (c.bass !== null ? '/' + spellIn(c.bass + semis, targetKey) : '');
  }

  /* ---------- chord diagrams ---------- */
  var OPEN = {
    'E': '022100', 'E7': '020100', 'Em': '022000', 'Em7': '020000', 'Esus4': '022200', 'Emaj7': '021100',
    'A': 'x02220', 'A7': 'x02020', 'Am': 'x02210', 'Am7': 'x02010', 'Asus2': 'x02200', 'Asus4': 'x02230', 'Amaj7': 'x02120',
    'D': 'xx0232', 'D7': 'xx0212', 'Dm': 'xx0231', 'Dm7': 'xx0211', 'Dsus2': 'xx0230', 'Dsus4': 'xx0233', 'Dmaj7': 'xx0222',
    'C': 'x32010', 'C7': 'x32310', 'Cmaj7': 'x32000', 'Csus2': 'x30013',
    'G': '320003', 'G7': '320001', 'Gmaj7': '320002', 'Gsus2': '300233',
    'F': { f: '133211', b: 1 }, 'Fmaj7': 'xx3210',
    'B7': 'x21202', 'Esus2': '024400'
  };
  var EFORM = { '': [0, 2, 2, 1, 0, 0], 'm': [0, 2, 2, 0, 0, 0], '7': [0, 2, 0, 1, 0, 0], 'm7': [0, 2, 0, 0, 0, 0], 'sus4': [0, 2, 2, 2, 0, 0] };
  var AFORM = { '': [-1, 0, 2, 2, 2, 0], 'm': [-1, 0, 2, 2, 1, 0], '7': [-1, 0, 2, 0, 2, 0], 'm7': [-1, 0, 2, 0, 1, 0], 'sus2': [-1, 0, 2, 2, 0, 0], 'sus4': [-1, 0, 2, 2, 3, 0], 'maj7': [-1, 0, 2, 1, 2, 0] };
  /* favourite shapes: saved per song from the Chords tab, keyed by root and chord type */
  var favs = store.get('favs', {});
  if (!favs || typeof favs !== 'object' || Array.isArray(favs)) favs = {};
  function favKey(name) { return window.ChordLib && window.ChordLib.keyOf ? window.ChordLib.keyOf(name.split('/')[0]) : null; }
  function favGet(name) {
    var k = favKey(name), m = song && favs[song.id], v = k && m && m[k];
    if (!Array.isArray(v) || v.length !== 6) return null;
    return v;
  }
  function favShape(name) {
    var v = favGet(name); if (!v) return null;
    var pos = v.filter(function (x) { return x > 0; }), mn = pos.length ? Math.min.apply(null, pos) : 0;
    return { f: v.slice(), b: v.indexOf(0) < 0 ? mn : 0, fav: true };
  }
  function favRefresh() { if (song) { renderShapes(); } }
  window.SongFavs = {
    song: function () { return song ? { id: song.id, title: song.title, short: song.short || song.title } : null; },
    get: function (key) { var m = song && favs[song.id]; var v = m && m[key]; return Array.isArray(v) ? v : null; },
    all: function () { return song && favs[song.id] ? Object.assign({}, favs[song.id]) : {}; },
    set: function (key, frets) { if (!song) return; favs[song.id] = favs[song.id] || {}; favs[song.id][key] = frets.slice(); store.set('favs', favs); favRefresh(); },
    clear: function (key) { if (!song || !favs[song.id]) return; delete favs[song.id][key]; if (!Object.keys(favs[song.id]).length) delete favs[song.id]; store.set('favs', favs); favRefresh(); }
  };
  function shapeFor(name) {
    var base = name.split('/')[0];
    var fv = favShape(base); if (fv) return fv;
    var o = OPEN[base];
    if (o) {
      var fs = typeof o === 'string' ? o : o.f;
      return { f: fs.split('').map(function (c) { return c === 'x' ? -1 : parseInt(c, 10); }), b: typeof o === 'string' ? 0 : o.b };
    }
    var c = parseChord(base);
    if (!c) return null;
    var cands = [];
    if (EFORM[c.q]) cands.push({ r: (c.pc - 4 + 12) % 12, t: EFORM[c.q] });
    if (AFORM[c.q]) cands.push({ r: (c.pc - 9 + 12) % 12, t: AFORM[c.q] });
    if (!cands.length) return null;
    cands.sort(function (a, b) { return a.r - b.r; });
    var best = cands[0];
    return { f: best.t.map(function (v) { return v < 0 ? -1 : v + best.r; }), b: best.r };
  }
  function svgFor(name) {
    if (Inst.is()) return Inst.svg(name);
    var d = shapeFor(name);
    if (!d) return null;
    var fr = d.f, played = fr.filter(function (v) { return v > 0; });
    var mx = played.length ? Math.max.apply(null, played) : 0, mn = played.length ? Math.min.apply(null, played) : 1;
    var base = mx > 5 ? mn : 1;
    var X0 = 14, DX = 11.2, Y0 = 26, DY = 15, i;
    var s = '<svg viewBox="0 0 84 114" role="img" aria-label="' + esc(name) + ' chord diagram" fill="none" stroke="currentColor">';
    if (base === 1) s += '<line x1="' + X0 + '" y1="' + Y0 + '" x2="' + (X0 + 5 * DX) + '" y2="' + Y0 + '" stroke-width="3"/>';
    else s += '<text x="' + (X0 + 5 * DX + 4) + '" y="' + (Y0 + DY * 0.7) + '" font-size="9" fill="currentColor" stroke="none" font-family="IBM Plex Mono, monospace">' + base + 'fr</text>';
    for (i = 0; i <= 5; i++) s += '<line x1="' + X0 + '" y1="' + (Y0 + i * DY) + '" x2="' + (X0 + 5 * DX) + '" y2="' + (Y0 + i * DY) + '" stroke-width="0.8" opacity="0.55"/>';
    for (i = 0; i < 6; i++) s += '<line x1="' + (X0 + i * DX) + '" y1="' + Y0 + '" x2="' + (X0 + i * DX) + '" y2="' + (Y0 + 5 * DY) + '" stroke-width="0.9" opacity="0.75"/>';
    var bi = [];
    if (d.b) fr.forEach(function (v, j) { if (v === d.b) bi.push(j); });
    var barre = d.b && bi.length > 1;
    if (barre) {
      var y = Y0 + (d.b - base + 0.5) * DY;
      s += '<rect x="' + (X0 + bi[0] * DX - 4) + '" y="' + (y - 4.5) + '" width="' + ((bi[bi.length - 1] - bi[0]) * DX + 8) + '" height="9" rx="4.5" fill="currentColor" stroke="none"/>';
    }
    fr.forEach(function (v, j) {
      var x = X0 + j * DX;
      if (v === -1) s += '<text x="' + x + '" y="' + (Y0 - 8) + '" font-size="10" text-anchor="middle" fill="currentColor" stroke="none" font-family="IBM Plex Mono, monospace">x</text>';
      else if (v === 0) s += '<circle cx="' + x + '" cy="' + (Y0 - 10) + '" r="3.2" stroke-width="1"/>';
      else if (!(barre && v === d.b)) s += '<circle cx="' + x + '" cy="' + (Y0 + (v - base + 0.5) * DY) + '" r="4.4" fill="currentColor" stroke="none"/>';
    });
    return { svg: s + '</svg>', barre: barre, fav: !!d.fav };
  }

  /* ---------- songs ---------- */
  var BUILTIN = (window.SONGBOOK_SONGS || []).slice();
  function imported() { var v = store.get('imported', []); return Array.isArray(v) ? v : []; }
  function allSongs() {
    var imp = imported(), ids = {};
    imp.forEach(function (s) { ids[s.id] = s; });
    var list = BUILTIN.map(function (s) { return ids[s.id] ? Object.assign({ _updated: true }, ids[s.id]) : s; });
    imp.forEach(function (s) { if (!BUILTIN.some(function (b) { return b.id === s.id; })) list.push(Object.assign({ _imported: true }, s)); });
    return list;
  }
  var SONGS = allSongs();
  var song = SONGS[0] || null;
  var state = { key: 0, capo: 0, bpm: 80, pat: 0 };
  function sk(k) { return song.id + ':' + k; }
  function cap() { return Inst.is() ? 0 : state.capo; }   // a piano has no capo: it plays the sounding chords
  function shapeKey() { return ((state.key - cap()) % 12 + 12) % 12; }

  /* ---------- strum patterns ---------- */
  var STEPS = ['1', '&', '2', '&', '3', '&', '4', '&'];
  var PATTERNS = [
    { name: 'Boom-chuck', cells: ['B', '', 'D', '', 'B', '', 'D', ''],
      how: 'Bass note on 1 (the chord root), brush the top strings on 2, a second bass note on 3, brush again on 4. Best under quiet verses.',
      legend: 'B = bass note · ↓ = light downstrum on the top strings.' },
    { name: 'Steady ballad', cells: ['D', '', 'D', 'U', '', 'U', 'D', 'U'],
      how: 'Down on 1, down-up on 2, up on the "and" of 3, down-up on 4. Keep your hand swinging through the gaps and just miss the strings.',
      legend: '↓ = downstrum · ↑ = upstrum · blank = hand keeps moving, no strings hit.' },
    { name: 'Arpeggio', cells: ['R', '3', '2', '1', 'R', '3', '2', '3'],
      how: 'Thumb takes the bass note, then roll through strings 3, 2 and 1 and back down. Good for intros and quiet verses.',
      legend: 'R = root on a bass string · numbers = which string to pick.' }
  ];
  var PPATS = [
    { name: 'Steady chords', cells: ['B', '', 'D', '', 'D', '', 'D', ''], how: 'Left hand plays the bass note on 1 and holds it for the bar. Right hand plays the whole chord on 2, 3 and 4. The simplest pattern that sounds like a song.', legend: 'B = left-hand bass note · ↓ = right-hand chord.' },
    { name: 'Ballad', cells: ['B', '', 'D', '', 'B', '', 'D', 'D'], how: 'Rock between the hands: bass, chord, bass, chord, with a quick extra chord on the last "and" to lead into the next bar. Hold the pedal and lift it at each chord change.', legend: 'B = left-hand bass note · ↓ = right-hand chord.' },
    { name: 'Broken chord', cells: ['B', '1', '2', '3', '5', '3', '2', '1'], how: 'Left hand bass on 1, then the right hand rolls up and back down the chord one note at a time.', legend: 'B = left-hand bass note · numbers = right-hand fingers, 1 is the thumb.' }
  ];
  function pats() { return Inst.is() ? PPATS : (song.patterns || []).concat(PATTERNS); }
  function tellRiffs() { if (window.RiffLab) { var P = pats(); window.RiffLab.song(song, state.key, cap(), (Inst.is() ? PATTERNS[0] : P[state.pat] || P[0])); } if (view === 'play' && pl) plRender(); }

  /* ---------- rendering: header and chart ---------- */
  /* the set list: songs in the order you will play them. Stored as a list of song ids. */
  function getSet() {
    var raw = store.get('setlist', []), seen = {}, out = [];
    if (!Array.isArray(raw)) return out;
    raw.forEach(function (id) { if (!seen[id] && SONGS.some(function (s) { return s.id === id; })) { seen[id] = 1; out.push(id); } });
    return out;
  }
  function saveSet(list) { store.set('setlist', list); renderSongTabs(); renderSetBar(); renderSetAdmin(); }
  function songById(id) { var f = null; SONGS.forEach(function (s) { if (s.id === id) f = s; }); return f; }
  function setNeighbour(d) { var set = getSet(), i = set.indexOf(song && song.id); return i < 0 || !set[i + d] ? null : songById(set[i + d]); }
  function renderSetBar() {
    var set = getSet(), i = song ? set.indexOf(song.id) : -1, bar = $('setBar');
    if (i < 0) { bar.hidden = true; return; }
    var nx = setNeighbour(1), pv = setNeighbour(-1);
    bar.hidden = false;
    bar.innerHTML = '<button class="btn sm" type="button" data-set="-1"' + (pv ? '' : ' disabled') + ' aria-label="Previous song in the set list">◀</button>' +
      '<div class="sb-mid"><b>Song ' + (i + 1) + ' of ' + set.length + '</b><span>' + (nx ? 'Next: ' + esc(nx.title) : 'Last song in the set') + '</span></div>' +
      '<button class="btn sm" type="button" data-set="1"' + (nx ? '' : ' disabled') + ' aria-label="Next song in the set list">▶</button>';
  }
  function renderSetAdmin() {
    var host = $('setAdmin'); if (!host) return;
    var set = getSet(), rest = SONGS.filter(function (s) { return set.indexOf(s.id) < 0; });
    host.innerHTML = (set.length ? '<ol class="set-ol">' + set.map(function (id, i) {
      var s = songById(id);
      return '<li><span class="set-n">' + (i + 1) + '</span><b>' + esc(s.title) + '</b><span class="set-btns">' +
        '<button class="btn sm" type="button" data-up="' + i + '"' + (i ? '' : ' disabled') + ' aria-label="Move ' + esc(s.title) + ' up">↑</button>' +
        '<button class="btn sm" type="button" data-down="' + i + '"' + (i < set.length - 1 ? '' : ' disabled') + ' aria-label="Move ' + esc(s.title) + ' down">↓</button>' +
        '<button class="btn sm" type="button" data-rm="' + i + '" aria-label="Take ' + esc(s.title) + ' out of the set list">×</button></span></li>';
    }).join('') + '</ol>' : '<p class="fine">No set list yet. Add songs below in the order you will play them.</p>') +
      (rest.length ? '<div class="set-add"><small>Add to the end</small><div class="set-chips">' + rest.map(function (s) { return '<button class="btn sm" type="button" data-add="' + esc(s.id) + '">+ ' + esc(s.short || s.title) + '</button>'; }).join('') + '</div></div>' : '') +
      '<div class="row" style="margin-top:10px">' + (rest.length ? '<button class="btn sm" type="button" data-all="1">Add all songs</button>' : '') + (set.length ? '<button class="btn sm" type="button" data-clear="1">Clear set list</button>' : '') + '</div>';
  }
  function renderSongTabs() {
    var set = getSet(), order = [];
    set.forEach(function (id) { SONGS.forEach(function (s, i) { if (s.id === id) order.push({ s: s, i: i, n: order.length + 1 }); }); });
    var nset = order.length;
    SONGS.forEach(function (s, i) { if (set.indexOf(s.id) < 0) order.push({ s: s, i: i, n: 0 }); });
    $('songTabs').innerHTML = order.map(function (o, k) {
      return (nset && k === nset && k < order.length ? '<span class="tabsep" aria-hidden="true"></span>' : '') +
        '<button class="tab' + (o.n ? ' inset' : '') + '" role="tab" type="button" data-i="' + o.i + '" aria-selected="' + (o.s.id === song.id) + '">' + (o.n ? '<i>' + o.n + '</i>' : '') + esc(o.s.short || o.s.title) + '</button>';
    }).join('');
    var sel = $('songTabs').querySelector('[aria-selected="true"]');
    if (sel && sel.scrollIntoView) { try { sel.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {} }
  }
  function renderHeader() {
    var parts = [song.artist, song.year, song.writers ? 'written by ' + song.writers : ''].filter(Boolean);
    $('byline').textContent = parts.join(', ');
    $('songTitle').textContent = song.title;
    var f = [['Original key', keyName(song.key)], ['Tempo', song.bpm + ' BPM'], ['Time', song.time || '4/4'], ['Tuning', song.tuning || 'Standard']];
    if (song.alt) f.push(['Alt. way to play it', song.alt]);
    if (Inst.is()) f = f.slice(0, 3);   // tuning and capo mean nothing at a piano
    $('facts').innerHTML = f.map(function (x) { return '<div class="fact"><small>' + esc(x[0]) + '</small><b>' + esc(x[1]) + '</b></div>'; }).join('');
    document.title = song.title + ' · Songbook';
  }
  /* minor-key songs (song.minor) show keys as Bm, Em and so on */
  function keyName(pc) { return KEYLABEL[((pc % 12) + 12) % 12] + (song && song.minor ? 'm' : ''); }
  function keyOptions(orig) {
    var out = '';
    for (var i = 0; i < 12; i++) out += '<option value="' + i + '">' + keyName(i) + (i === orig ? ' (original)' : '') + '</option>';
    return out;
  }
  function renderKeySelect() {
    $('keySel').innerHTML = keyOptions(song.key);
    $('keySel').value = String(state.key);
    $('capoSel').value = String(state.capo);
  }
  function capoWord(none) { if (Inst.is()) return ''; return state.capo > 0 ? ' with the capo on fret <b>' + state.capo + '</b>' : state.capo ? ', with every string tuned down <b>' + (state.capo === -1 ? 'a half step' : 'a whole step') + '</b>' : none; }
  function renderMap() {
    var k = shapeKey(), gi = 0;
    $('songMap').innerHTML = (song.sections || []).map(function (s) {
      return '<div class="sect"><div><h3>' + esc(s.name) + '</h3>' + (s.note ? '<p class="note">' + esc(s.note) + '</p>' : '') + '</div><div class="lines">' +
        (s.lines || []).map(function (line) {
          return '<div class="line">' + line.map(function (deg) {
            var d = parseDeg(deg);
            return '<div class="chip" data-b="' + (gi++) + '"><b>' + esc(chordFromDeg(deg, k)) + '</b><i>' + esc(d ? d.n : deg) + '</i></div>';
          }).join('') + '</div>';
        }).join('') + '</div></div>';
    }).join('');
    var name = spell(k, FLATKEYS.indexOf(k) > -1) + (song.minor ? 'm' : '');
    var txt = Inst.is() ? 'On the piano you play in <b>' + keyName(state.key) + '</b>, the key it sounds in.' : 'Playing <b>' + esc(name) + '</b> shapes' + capoWord(' with no capo') + '. It sounds in the key of <b>' + keyName(state.key) + '</b>.';
    if (state.key === song.key && cap() === 0) txt += ' This is the key of the record.';
    $('keyReadout').innerHTML = txt;
    $('chartNote').textContent = song.chartNote || '';
  }
  function uniqueChords() {
    var seen = {}, list = [], k = shapeKey();
    (song.sections || []).forEach(function (s) { (s.lines || []).forEach(function (l) { l.forEach(function (deg) {
      var n = chordFromDeg(deg, k);
      if (!seen[n]) { seen[n] = 1; list.push(n); }
    }); }); });
    return list;
  }
  function renderShapes() {
    var names = uniqueChords();
    $('shapeGrid').innerHTML = names.map(function (n) {
      var d = svgFor(n);
      return '<figure class="shape"><figcaption>' + esc(n) + (d && d.fav ? ' <span title="Your saved shape" aria-label="Your saved shape">★</span>' : '') + '</figcaption>' + (d ? d.svg + (d.fav ? '<p>Your saved shape</p>' : d.barre ? '<p>Barre chord</p>' : '') + '<button class="btn sm ckbtn" type="button" data-n="' + esc(n) + '" aria-label="Check my ' + esc(n) + ' chord with the microphone">Check</button> <button class="btn sm" type="button" data-more="' + esc(n) + '" aria-label="More ways to play ' + esc(n) + '">More</button>' : '<p>No diagram stored. Look this one up on a chord site.</p>') + '</figure>';
    }).join('');
    cdRender();
    $('shapesSub').textContent = 'The ' + names.length + ' chords in this song for your key' + (Inst.is() ? '' : ' and capo') + '. ' + (Inst.is() ? 'Numbers are right-hand fingers, with 1 for the thumb, and the left-hand note is written underneath. Tap Check under a chord and play it to see which notes the app hears.' : 'Open circle means ring the string, x means skip it. Tap Check under a chord and strum it to see which notes are ringing, or More for every other way to play it.');
  }
  function renderPattern() {
    var P = pats();
    if (!(state.pat < P.length)) state.pat = 0;
    var p = P[state.pat];
    $('patTabs').innerHTML = P.map(function (x, i) {
      return '<button class="tab" role="tab" type="button" data-i="' + i + '" aria-selected="' + (i === state.pat) + '">' + esc(x.name) + '</button>';
    }).join('');
    $('patGrid').innerHTML = p.cells.map(function (c, i) {
      var sym = c === 'D' ? '↓' : c === 'U' ? '↑' : c;
      return '<div class="cell' + (i % 2 === 0 ? ' beat' : '') + '"><small>' + STEPS[i] + '</small><span>' + esc(sym) + '</span></div>';
    }).join('');
    $('patHow').textContent = p.how + (song.patNote && p.name === 'Arpeggio' ? ' ' + song.patNote : '');
    $('patLegend').textContent = p.legend || '';
  }
  function tempoSteps() {
    var r = function (x) { return Math.round(song.bpm * x / 2) * 2; };
    return [r(0.68), r(0.82), r(0.92), song.bpm];
  }
  function renderPresets() {
    var v = tempoSteps();
    $('presets').innerHTML = v.map(function (b, i) { return '<button class="tab" type="button" data-bpm="' + b + '">' + b + (i === 3 ? ' record' : '') + '</button>'; }).join('');
    $('metroSub').textContent = 'Start under tempo and work up. The record sits at ' + song.bpm + ' BPM.';
  }

  /* ---------- prep ---------- */
  function renderLinks() {
    $('linkGrid').innerHTML = (song.links || []).map(function (g) {
      return '<div><h3>' + esc(g.h) + '</h3><ul>' + (g.items || []).map(function (it) {
        var u = safeUrl(it.u);
        return u ? '<li><a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(it.t) + '</a>' + (it.d ? '<span>' + esc(it.d) + '</span>' : '') + '</li>' : '';
      }).join('') + '</ul></div>';
    }).join('') || '<p class="empty">No links for this song yet.</p>';
  }
  function planItems() {
    var t = tempoSteps();
    return [
      ['Chords on their own', 'Switch between each pair of chords in the song map for two minutes, one chord per click, ringing every string.'],
      ['Slow strum at ' + t[0] + ' BPM', 'First verse only, until the changes land on the beat.'],
      ['Whole song at ' + t[1] + ' BPM', 'Play through without stopping, even after a slip. Rejoin on the next line.'],
      ['Add the vocal', 'Sing and play at ' + t[1] + ' BPM. If the words and your hand fight, speak the words in rhythm first.'],
      ['Climb to ' + song.bpm + ' BPM', 'Raise the tempo 4 BPM at a time, after two clean run-throughs in a row.'],
      ['Record a take and listen back', 'Use Record a take in the Practice tab. Listen for rushing, dropped chords and where your voice strains.'],
      ['Play with a backing track', 'Set the song up with its recording, start at 85% speed, then work up to full speed.'],
      ['Perform it standing up', 'Stand, wear the strap, use Stage view for the lyrics, and play it top to bottom.'],
      ['Three clean run-throughs', 'Do this the day before. Then stop practicing the song and rest your hands.']
    ];
  }
  var GEAR = [
    ['Tuner and capo', 'Tune before you leave home and again quietly before you start.'],
    ['Spare strings and picks', 'A broken string mid-song is common. Have a spare set and a few picks in your pocket.'],
    ['Strap and cable', 'Bring a cable if the room plugs in. Ask first.'],
    ['Phone charged, in Stage view', 'Open the Song tab, tap Stage view, and set the text size before you go up.'],
    ['Water', 'Singing dries your throat.']
  ];
  var HOST = [
    ['How long is the slot?', 'Number of songs or minutes. Plan one extra song in case there is time.'],
    ['Where do I sign up and when?', 'Sign-up lists often fill before the music starts.'],
    ['Is there a sound check?', 'Ask where to stand and whether the guitar goes through a direct box.'],
    ['Where can I tune?', 'Find a quiet corner so you are not tuning on stage.']
  ];
  var STAGE = [
    ['Set the mic height and guitar volume', 'Do it before the first chord so you are not fixing it mid-song.'],
    ['Count in silently', 'Tap four beats on your leg. The tempo lives in your hand.'],
    ['Start with a clean first chord', 'A solid first chord sets the whole song.'],
    ['If you lose your place, keep strumming', 'Hold the chord you are on and rejoin at the next line.'],
    ['Let the last chord ring', 'Hold it, look up, then stop your hand.']
  ];
  /* plans that run over days, not tied to the open song. Ticks sit under osb:ck:routine:, so they are in the backup. */
  var ROUTINES = [
    { id: 'week', name: 'One-week mix', hint: 'Three or four sessions', about: 'Tears in Heaven, Redemption Song and the Hotel California intro. It joins up what you already know.', items: [
      ['Start each session: chord changes, 5 minutes', 'Two or three chords you know, slow and in time with a metronome. Then speed up a little.'],
      ['Tears in Heaven, 15 to 20 minutes', 'Learn about four bars at a time. Move on once those bars feel smooth at a slow tempo.'],
      ['Redemption Song, two or three times this week', 'Play along with the recording, not only the tab, to work on feel and timing.'],
      ['Hotel California intro, the stretch piece', 'Only the picking hand, over the first two chords, until it is smooth. Then add the other chords.'],
      ['If the rhythm slips', 'Mute the strings with your left hand and drill the picking pattern alone. Then add the chord shapes back one at a time.'],
      ['End each session: 5 minutes of anything', 'No goal. Play whatever sounds good.'],
      ['By the weekend: record one full song', 'Rough is fine. Use Record a take below.']] },
    { id: 'pima', name: 'Fingerpicking in two weeks', hint: 'Redemption Song chords', about: 'The chords are G, Em, C and D. A capo at fret 2 matches the original key. Thumb independence in week one is the hard part, so do not rush it.', items: [
      ['Days 1 and 2: chord shapes only', 'One strum per chord, 5 to 10 minutes. Aim for no buzz and no muted strings.'],
      ['Days 3 and 4: thumb alone', 'Bass notes in steady quarter notes at 60 to 70 BPM. Use the 6th or 5th string, whichever holds the root.'],
      ['Days 5 and 6: one finger at a time', 'Add the index finger on the 3rd string, then the middle on the 2nd, then the ring on the 1st.'],
      ['Days 7 and 8: the full pattern', 'Thumb, index, middle, ring on one chord for a minute or two. Then go back and forth between two chords.'],
      ['Days 9 and 10: all four chords', 'Start at 50 to 60 BPM and raise it as it smooths out.'],
      ['Day 11 on: make it musical', 'Play softer in the verses, try a hammer-on, and play along with a recording.']] },
    { id: 'stairway', name: 'Stairway intro in four sessions', hint: 'About 20 minutes each', about: 'The first four bars, clean and even, not up to speed. Go up 4 to 5 BPM only after three clean passes. A tab you saved with the song is in its Riffs step.', items: [
      ['Session 1: the falling bass line', 'Your thumb walks down the D string from fret 7 to fret 3. Move on when all five notes are even without looking.'],
      ['Session 2: bars 1 and 2', 'Hold each shape and let the notes ring. Then practise only the change. Move on after three clean passes.'],
      ['Session 3: bars 3 and 4', 'Then join bar 2 to bar 3. Move on when the join has no pause.'],
      ['Session 4: all four bars at about 50 BPM', 'Record one take to play for your teacher.'],
      ['Ask your teacher', 'Which fingers suit the first two shapes, how long each note should ring, and how to count the last bar.']] }
  ];
  function renderRoutines() {
    $('routineList').innerHTML = ROUTINES.map(function (r) {
      return '<details class="panel vfbox fold" id="rt-' + r.id + '"><summary><span class="vf-sum">' + esc(r.name) + '</span><span class="vf-hint">' + esc(r.hint) + '</span></summary><div class="vf-body"><p class="sub">' + esc(r.about) + '</p><div id="rtl-' + r.id + '"></div></div></details>';
    }).join('');
  }
  function routineTicks() { ROUTINES.forEach(function (r) { checklist('rtl-' + r.id, 'routine:' + r.id, r.items); }); }
  function checklist(id, key, items) {
    var saved = store.get('ck:' + key, {});
    $(id).innerHTML = items.map(function (it, i) {
      var cid = 'ck-' + id + '-' + i;
      return '<label class="check" for="' + cid + '"><input type="checkbox" id="' + cid + '" data-p="' + esc(key) + '" data-i="' + i + '"' + (saved[i] ? ' checked' : '') + '><div><b>' + esc(it[0]) + '</b><span>' + esc(it[1]) + '</span></div></label>';
    }).join('');
  }
  function renderPrep() {
    checklist('planList', 'plan:' + song.id, planItems());
    routineTicks();
    checklist('listGear', 'gear', GEAR);
    checklist('listHost', 'host', HOST);
    checklist('listStage', 'stage', STAGE);
    renderLinks();
  }

  /* ---------- lyrics ---------- */
  var HEAD_RE = /^\s*[\(\[]?\s*(?:(?:last|final|first|second|third|ad-?lib|guitar|flute|piano|sax)\s+)?(verse|chorus|bridge|intro|outro|pre-?chorus|refrain|solo|interlude|tag|ending|coda|instrumental|break|hook|turnaround)\b[^\]\)]{0,30}[\)\]]?\s*:?\s*$/i;
  var CHORD_LINE_EXTRA = /^(\||-+|x\d+|\(x\d+\)|n\.?c\.?|\(|\)|\/)$/i;
  function isHead(l) { var m = /^\s*\[([^\]]{2,60})\]\s*$/.exec(l); return HEAD_RE.test(l) || !!(m && !m[1].trim().split(/\s+/).every(function (t) { return parseChord(t); })); }
  function isChordLine(line) {
    var toks = line.trim().split(/\s+/);
    if (!toks[0]) return false;
    var chords = 0;
    for (var i = 0; i < toks.length; i++) {
      if (parseChord(toks[i])) chords++;
      else if (!CHORD_LINE_EXTRA.test(toks[i])) return false;
    }
    return chords > 0;
  }
  function transposeChordLine(line, semis, target) {
    if (!semis) return line;
    var out = '', i = 0, debt = 0;
    while (i < line.length) {
      if (line[i] === ' ') {
        if (debt > 0 && line[i + 1] === ' ') { debt--; i++; continue; }
        out += ' '; i++; continue;
      }
      var j = i;
      while (j < line.length && line[j] !== ' ') j++;
      var tok = line.slice(i, j), nt = parseChord(tok) ? transposeChord(tok, semis, target) : tok;
      out += nt;
      var diff = nt.length - tok.length;
      if (diff > 0) debt += diff;
      else if (diff < 0) out += new Array(-diff + 1).join(' ');
      i = j;
    }
    return out;
  }
  function renderInlineLine(line, semis, target) {
    var re = /\[([^\]]+)\]/g, m, last = 0, html = '', pending = 0;
    while ((m = re.exec(line))) {
      var text = line.slice(last, m.index);
      html += esc(text);
      if (pending && text.length < pending) html += '<span class="pad" style="width:' + ((pending - text.length) * 0.5) + 'em"></span>';
      var tok = m[1].trim();
      if (parseChord(tok)) {
        var name = transposeChord(tok, semis, target);
        html += '<span class="ch"><b>' + esc(name) + '</b></span>';
        pending = name.length + 1;
      } else {
        html += esc(m[0]); pending = 0;
      }
      last = re.lastIndex;
    }
    var rest = line.slice(last);
    html += esc(rest);
    if (pending && rest.length < pending) html += '<span class="pad" style="width:' + ((pending - rest.length) * 0.5) + 'em"></span>';
    return html;
  }
  function sheetHtml(text, semis, k) {
    var lines = text.replace(/\r\n?/g, '\n').split('\n');
    var hasChordLines = lines.some(function (l) { return l.indexOf('[') === -1 && isChordLine(l); });
    return lines.map(function (l) {
      if (!l.trim()) return '<div class="ln">&nbsp;</div>';
      if (isHead(l)) return '<div class="ln head">' + esc(l.trim().replace(/^[\(\[]|[\)\]]$/g, '')) + '</div>';
      if (/\[[^\]]+\]/.test(l)) return '<div class="ln inl">' + renderInlineLine(l, semis, k) + '</div>';
      if (isChordLine(l)) return '<div class="ln cline">' + esc(transposeChordLine(l, semis, k)) + '</div>';
      return '<div class="ln' + (hasChordLines ? ' lyr' : '') + '">' + esc(l) + '</div>';
    }).join('');
  }
  function renderLyricsView() {
    var text = store.get(sk('lyrics'), '');
    var lyrKey = store.get(sk('lyrKey'), song.lyricsKey != null ? song.lyricsKey : song.key);
    $('lyrKeySel').innerHTML = keyOptions(song.key);
    $('lyrKeySel').value = String(lyrKey);
    var k = shapeKey(), semis = ((k - lyrKey) % 12 + 12) % 12;
    $('lyrReadout').innerHTML = semis
      ? 'Chords shown as your shapes in <b>' + esc(spell(k, FLATKEYS.indexOf(k) > -1)) + '</b>' + capoWord('') + '. Change the key or capo on the Song tab.'
      : 'Chords shown as written.' + (Inst.is() ? '' : state.capo > 0 ? ' Capo on <b>' + state.capo + '</b>.' : state.capo ? ' Tune every string down <b>' + (state.capo === -1 ? 'a half step' : 'a whole step') + '</b>.' : '');
    var u = safeUrl(song.lyricsUrl);
    $('lyrLink').hidden = !u;
    if (u) $('lyrLink').href = u;
    $('lyrHelp').textContent = song.lyricsHelp || '';
    $('lyricsBox').value = text;
    var host = $('lyrRead');
    if (!text.trim()) {
      host.innerHTML = '<div class="panel lyr-empty"><h3>No lyrics yet</h3><p class="empty">Tap <b>Edit</b>, and the app finds the words and times them to your recording. They stay on this device.</p></div>';
      return;
    }
    host.innerHTML = '<div class="sheet" id="sheet">' + sheetHtml(text, semis, k) + '</div>';
    applyFont(); applyMemorize(); updateFollow();
  }
  var lyrSize = store.get('lyrSize', 19);
  function applyFont() { var s = $('sheet'); if (s) s.style.setProperty('--lyr-size', lyrSize + 'px'); }
  function setEditing(on) {
    $('lyrEdit').hidden = !on; $('lyrRead').hidden = on;
    $('editBtn').textContent = on ? 'Preview' : 'Edit';
    if (on) { stopScroll(); setTimeout(function () { $('lyricsBox').focus(); }, 50); }
    else renderLyricsView();
  }



  /* ---------- follow the line: the line you are reading stays bright while the rest dims ---------- */
  var follow = store.get('follow', false), followRaf = 0;
  function updateFollow() {
    followRaf = 0;
    var sheet = $('sheet'); if (!sheet) return;
    sheet.classList.toggle('follow', !!follow);
    var old = sheet.querySelectorAll('.ln.focus'); Array.prototype.forEach.call(old, function (l) { l.classList.remove('focus'); });
    if (!follow || view !== 'chart') return;
    var y = window.innerHeight * 0.38, lines = sheet.querySelectorAll('.ln'), pick = null, i;
    for (i = 0; i < lines.length; i++) {
      if (!lines[i].textContent.replace(/ /g, '').trim() || lines[i].classList.contains('head')) continue;
      pick = lines[i]; if (lines[i].getBoundingClientRect().bottom >= y) break;
    }
    if (!pick) return;
    var prev = pick.previousElementSibling, next = pick.nextElementSibling;
    pick.classList.add('focus');
    if (pick.classList.contains('cline') && next && next.classList.contains('lyr')) next.classList.add('focus');
    else if (pick.classList.contains('lyr') && prev && prev.classList.contains('cline')) prev.classList.add('focus');
  }
  function scheduleFollow() { if (!followRaf) followRaf = requestAnimationFrame(updateFollow); }
  window.addEventListener('scroll', scheduleFollow, { passive: true });
  window.addEventListener('resize', scheduleFollow);
  $('followBtn').setAttribute('aria-pressed', String(!!follow));
  $('followBtn').addEventListener('click', function () {
    follow = !follow; store.set('follow', follow); this.setAttribute('aria-pressed', String(follow)); updateFollow();
  });

  /* ---------- memorize: hide some of the words, tap a line to peek ---------- */
  var mem = { level: store.get('memLevel', 0), hint: store.get('memHint', true), seed: 1 };
  function memHash(a, b) {
    var x = (a * 374761393 + b * 668265263 + mem.seed * 1442695041) | 0;
    x = ((x ^ (x >>> 13)) * 1274126177) | 0; x = x ^ (x >>> 16);
    return (x >>> 0) % 100;
  }
  function applyMemorize() {
    var sheet = $('sheet'); if (!sheet) return;
    sheet.classList.toggle('mem', mem.level > 0); sheet.classList.toggle('memhint', !!mem.hint);
    if (!mem.level) return;
    var lines = sheet.querySelectorAll('.ln:not(.head):not(.cline)');
    Array.prototype.forEach.call(lines, function (ln, li) {
      var wi = 0, walker = document.createTreeWalker(ln, NodeFilter.SHOW_TEXT, null), nodes = [], n;
      while ((n = walker.nextNode())) { if (!(n.parentNode.closest && n.parentNode.closest('.ch'))) nodes.push(n); }
      nodes.forEach(function (node) {
        var parts = node.nodeValue.split(/(\s+)/);
        var frag = document.createDocumentFragment();
        parts.forEach(function (p) {
          if (!p) return;
          if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
          var s = document.createElement('span');
          s.className = 'mw' + (/[A-Za-z0-9]/.test(p) && memHash(li, wi++) < mem.level ? ' h' : '');
          s.textContent = p; frag.appendChild(s);
        });
        node.parentNode.replaceChild(frag, node);
      });
    });
  }
  function paintMem() {
    Array.prototype.forEach.call($('memLevels').children, function (b) { b.setAttribute('aria-selected', String(parseInt(b.getAttribute('data-l'), 10) === mem.level)); });
    $('memHint').checked = !!mem.hint; $('memShuffle').disabled = !mem.level;
  }
  $('memLevels').addEventListener('click', function (e) {
    var b = e.target.closest('.tab'); if (!b) return;
    mem.level = parseInt(b.getAttribute('data-l'), 10); store.set('memLevel', mem.level); paintMem(); renderLyricsView();
  });
  $('memHint').addEventListener('change', function () { mem.hint = this.checked; store.set('memHint', mem.hint); var s = $('sheet'); if (s) s.classList.toggle('memhint', mem.hint); });
  $('memShuffle').addEventListener('click', function () { mem.seed++; renderLyricsView(); });
  $('lyrRead').addEventListener('click', function (e) {
    if (!mem.level) return;
    var ln = e.target.closest('.ln');
    if (ln && !ln.classList.contains('head') && !ln.classList.contains('cline')) ln.classList.toggle('rev');
  });
  paintMem();

  /* ---------- auto-scroll and stage view ---------- */
  var scrolling = false, sraf = 0, slast = 0, spos = 0, wake = null;
  function pps() { var v = parseInt($('scrollSpeed').value, 10) || 3; return 4 + (v - 1) * 6; }
  function atBottom() { return window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2; }
  function wakeOn() { try { if (navigator.wakeLock && !wake) navigator.wakeLock.request('screen').then(function (w) { wake = w; w.addEventListener('release', function () { wake = null; }); }).catch(function () {}); } catch (e) {} }
  function wakeOff() { if (playing || recording || (window.__paStage && window.__paStage())) return; try { if (wake) { wake.release(); wake = null; } } catch (e) {} }
  function paintScroll() {
    var both = !!player() && $('scrollWithTrack').checked;
    var left = scrolling ? Math.ceil((swait - performance.now()) / 1000) : 0;
    var t = scrolling ? (left > 0 ? 'Starts in ' + left + 's' : 'Pause') : (both ? 'Play + scroll' : 'Auto-scroll');
    $('scrollBtn').textContent = t;
    $('scrollBtn').setAttribute('aria-pressed', scrolling ? 'true' : 'false');
  }
  var swait = 0, swaitShown = -1;
  /* seconds to hold the lyrics still before they start moving: a fixed wait, or the song's intro bars at its tempo */
  function introSecs() {
    var bars = 0, m = /^(\d+)\//.exec(song.time || '');
    (song.sections || []).forEach(function (s) { if (/^intro/i.test(s.name)) bars += (s.lines || []).reduce(function (t, l) { return t + l.length; }, 0); });
    return bars * (m ? +m[1] : 4) * 60 / (state.bpm || song.bpm || 90);
  }
  function scrollDelaySecs() { var v = $('scrollDelay').value; return v === 'intro' ? introSecs() : parseInt(v, 10) || 0; }
  function stepScroll(ts) {
    if (!scrolling) return;
    if (performance.now() < swait) {
      var left = Math.ceil((swait - performance.now()) / 1000);
      if (left !== swaitShown) { swaitShown = left; paintScroll(); }
      slast = 0; sraf = requestAnimationFrame(stepScroll); return;
    }
    if (swaitShown !== -1) { swaitShown = -1; paintScroll(); }
    var dt = slast ? Math.min(0.1, (ts - slast) / 1000) : 0;
    slast = ts; spos += pps() * dt;
    window.scrollTo(0, spos);
    if (atBottom()) { stopScroll(); return; }
    sraf = requestAnimationFrame(stepScroll);
  }
  function startScroll() {
    if (!$('lyrEdit').hidden) setEditing(false);
    if (!$('sheet')) { toast('Add lyrics first: tap Edit and paste them.'); return; }
    if (atBottom()) window.scrollTo(0, $('lyrRead').offsetTop - 70);
    spos = window.scrollY; slast = 0; scrolling = true;
    swait = performance.now() + scrollDelaySecs() * 1000; swaitShown = -1;
    wakeOn(); paintScroll();
    sraf = requestAnimationFrame(stepScroll);
  }
  function stopScroll() { if (!scrolling) return; scrolling = false; cancelAnimationFrame(sraf); paintScroll(); wakeOff(); }
  function toggleScroll() {
    var p = player(), both = !!p && $('scrollWithTrack').checked;
    if (scrolling) { stopScroll(); if (both && p.playing()) p.pause(); return; }
    startScroll();
    if (scrolling && both) {
      if (p.dur() && p.time() >= p.dur() - 1) p.seek(0);
      if (p.time() < 1 && $('lyrRead')) { spos = Math.max(0, $('lyrRead').offsetTop - 70); window.scrollTo(0, spos); }
      p.play();
    }
  }
  /* ---------- audio ---------- */
  var ctx = null;
  function getCtx() {
    if (!ctx) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
    if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
    return ctx;
  }
  function audioSession(type) { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch (e) {} }
  function clickAt(t, strong, quiet) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = strong ? 1250 : quiet ? 620 : 900;
    var vol = strong ? 0.55 : quiet ? 0.14 : 0.4;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    o.connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t + 0.07);
  }

  /* ---------- metronome ---------- */
  var playing = false, nextTime = 0, step = 0, timer = 0, raf = 0, queue = [];
  function setBpm(v, save) {
    v = Math.max(40, Math.min(200, Math.round(v)));
    state.bpm = v;
    if (save !== false) store.set(sk('bpm'), v);
    $('bpmBig').textContent = v; $('dockBpm').textContent = v;
    $('bpmRange').value = Math.min(160, v);
  }
  function sched() {
    var eighth = 60 / state.bpm / 2;
    while (nextTime < ctx.currentTime + 0.12) {
      var beat = step % 2 === 0;
      if (beat || $('subOn').checked) clickAt(nextTime, step === 0, !beat);
      queue.push({ t: nextTime, s: step });
      step = (step + 1) % 8;
      nextTime += eighth;
    }
  }
  function lights(s) {
    var cells = $('patGrid').children;
    for (var i = 0; i < cells.length; i++) cells[i].classList.toggle('on', s === i);
    [$('beatDots'), $('dockDots')].forEach(function (g) {
      for (var j = 0; j < g.children.length; j++) g.children[j].classList.toggle('on', s >= 0 && s % 2 === 0 && (s >> 1) === j);
    });
  }
  function draw() {
    if (!playing) return;
    while (queue.length && queue[0].t <= ctx.currentTime) lights(queue.shift().s);
    raf = requestAnimationFrame(draw);
  }
  function startM() {
    if (!getCtx()) { toast('This browser cannot play the metronome.'); return; }
    paStop();
    if (!recording) audioSession('playback');
    playing = true; step = 0; queue = []; nextTime = ctx.currentTime + 0.06;
    timer = setInterval(sched, 25);
    raf = requestAnimationFrame(draw);
    wakeOn(); paintPlay();
  }
  function stopM() {
    if (!playing) return;
    playing = false; clearInterval(timer); cancelAnimationFrame(raf); queue = []; lights(-1);
    paintPlay(); wakeOff();
  }
  function paintPlay() {
    $('playBtn').textContent = playing ? 'Stop' : 'Start';
    $('dockPlay').textContent = playing ? '■' : '▶';
    $('dockPlay').setAttribute('aria-label', playing ? 'Stop metronome' : 'Start metronome');
  }
  var taps = [];
  function tap() {
    var now = Date.now();
    if (taps.length && now - taps[taps.length - 1] > 2000) taps = [];
    taps.push(now);
    if (taps.length > 5) taps.shift();
    if (taps.length >= 2) {
      var sum = 0;
      for (var i = 1; i < taps.length; i++) sum += taps[i] - taps[i - 1];
      setBpm(60000 / (sum / (taps.length - 1)));
    }
  }

  /* ---------- takes: storage ---------- */
  var dbp = null;
  function idb() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      if (!window.indexedDB) { rej(new Error('no-idb')); return; }
      var r = indexedDB.open('songbook', 2);
      r.onupgradeneeded = function () {
        var d = r.result;
        if (!d.objectStoreNames.contains('takes')) d.createObjectStore('takes', { keyPath: 'id' }).createIndex('song', 'song');
        if (!d.objectStoreNames.contains('tracks')) d.createObjectStore('tracks', { keyPath: 'song' });
      };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    dbp.catch(function () { dbp = null; });
    return dbp;
  }
  function idbReq(mode, fn, storeName) {
    storeName = storeName || 'takes';
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction(storeName, mode), st = t.objectStore(storeName), out = fn(st);
        t.oncomplete = function () { res(out && out.result !== undefined ? out.result : undefined); };
        t.onerror = function () { rej(t.error); };
        t.onabort = function () { rej(t.error); };
      });
    });
  }
  function takesFor(id) { return idbReq('readonly', function (st) { return st.index('song').getAll(id); }); }
  function putTake(t) { return idbReq('readwrite', function (st) { return st.put(t); }); }
  function getTake(id) { return idbReq('readonly', function (st) { return st.get(id); }); }
  function delTake(id) { return idbReq('readwrite', function (st) { return st.delete(id); }); }
  function getTrack(id) { return idbReq('readonly', function (st) { return st.get(id); }, 'tracks'); }
  function putTrack(t) { return idbReq('readwrite', function (st) { return st.put(t); }, 'tracks'); }
  function delTrack(id) { return idbReq('readwrite', function (st) { return st.delete(id); }, 'tracks'); }
  function newId() { return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function askPersist() { try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {} }
  function setTakeStatus(msg, err) { var el = $('takeStatus'); el.textContent = msg || ''; el.classList.toggle('err', !!err); }

  /* ---------- takes: recording ---------- */
  var recording = false, recStarting = false, rec = null, recStream = null, recChunks = [], recT0 = 0, recTimer = 0, recSong = null, recMime = '', meterRaf = 0, analyser = null, recSrc = null, countTimer = 0;
  function pickMime() {
    if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return '';
    var list = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
    for (var i = 0; i < list.length; i++) if (MediaRecorder.isTypeSupported(list[i])) return list[i];
    return '';
  }
  function paintRec() {
    $('recBtn').classList.toggle('on', recording || recStarting);
    $('recBtn').setAttribute('aria-label', recording || recStarting ? 'Stop recording' : 'Start recording');
    $('recDot').hidden = !recording;
  }
  function meter() {
    if (!analyser) return;
    var buf = new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(buf);
    var sum = 0;
    for (var i = 0; i < buf.length; i++) { var v = (buf[i] - 128) / 128; sum += v * v; }
    var rms = Math.sqrt(sum / buf.length);
    $('recLevel').style.width = Math.min(100, Math.round(rms * 300)) + '%';
    meterRaf = requestAnimationFrame(meter);
  }
  function cleanupStream() {
    cancelAnimationFrame(meterRaf); clearInterval(recTimer); clearTimeout(countTimer);
    try { if (recSrc) recSrc.disconnect(); } catch (e) {}
    recSrc = null; analyser = null;
    if (recStream) recStream.getTracks().forEach(function (t) { t.stop(); });
    recStream = null;
    $('recLevel').style.width = '0';
    audioSession(playing ? 'playback' : 'auto');
  }
  function startRec(skipCount) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      setTakeStatus('Recording is not available here. On an iPhone, open the app from your home screen, or use "Add a recording file".', true);
      return;
    }
    recStarting = true; paintRec(); setTakeStatus('Asking for the microphone…');
    audioSession('play-and-record');
    getCtx(); /* create or resume audio inside the tap, which iPhones require */
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (stream) {
      if (!recStarting) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
      recStream = stream;
      var c = getCtx();
      if (c) {
        try { recSrc = c.createMediaStreamSource(stream); analyser = c.createAnalyser(); analyser.fftSize = 1024; recSrc.connect(analyser); meter(); } catch (e) {}
      }
      recSong = song.id;
      var go = function () {
        if (!recStarting) return;
        recMime = pickMime();
        try { rec = recMime ? new MediaRecorder(stream, { mimeType: recMime, audioBitsPerSecond: 128000 }) : new MediaRecorder(stream); }
        catch (e) { rec = new MediaRecorder(stream); }
        recChunks = [];
        rec.ondataavailable = function (e) { if (e.data && e.data.size) recChunks.push(e.data); };
        rec.onstop = saveRecording;
        rec.start(1000);
        recording = true; recStarting = false; recT0 = Date.now();
        paintRec(); wakeOn();
        setTakeStatus('Recording. Tap the button again to stop.');
        recTimer = setInterval(function () { $('recTime').textContent = fmtDur((Date.now() - recT0) / 1000); }, 250);
      };
      if (!skipCount && $('countIn').checked && c) {
        var beat = 60 / state.bpm, t0 = c.currentTime + 0.1;
        for (var i = 0; i < 4; i++) clickAt(t0 + i * beat, i === 0, false);
        var n = 0;
        $('recTime').textContent = '1';
        setTakeStatus('Counting in at ' + state.bpm + ' BPM…');
        var tick = function () { n++; if (n < 4) { $('recTime').textContent = String(n + 1); countTimer = setTimeout(tick, beat * 1000); } else { countTimer = setTimeout(go, beat * 1000 - 60); } };
        countTimer = setTimeout(tick, beat * 1000 + 100);
      } else go();
    }).catch(function (e) {
      recStarting = false; paintRec(); cleanupStream();
      setTakeStatus(e && e.name === 'NotAllowedError'
        ? 'Microphone access is off. On an iPhone, go to Settings › Safari › Microphone (or the app\'s settings) and allow it, then try again.'
        : 'The microphone could not start. Close other apps using it and try again.', true);
    });
  }
  function stopRec() {
    if (recStarting && !recording) { recStarting = false; paintRec(); cleanupStream(); $('recTime').textContent = '0:00'; setTakeStatus('Recording cancelled.'); return; }
    if (!recording || !rec) return;
    recording = false; paintRec();
    if (recWithBacking) { var bp = player(); if (bp) bp.pause(); recWithBacking = false; }
    try { rec.stop(); } catch (e) { saveRecording(); }
  }
  function saveRecording() {
    var dur = (Date.now() - recT0) / 1000, songId = recSong, mime = (rec && rec.mimeType) || recMime || 'audio/mp4';
    cleanupStream(); wakeOff();
    $('recTime').textContent = '0:00';
    if (!recChunks.length || dur < 0.5) { setTakeStatus('Nothing was recorded. Try again.', true); return; }
    var blob = new Blob(recChunks, { type: mime.split(';')[0] });
    recChunks = [];
    setTakeStatus('Saving…');
    blob.arrayBuffer().then(function (buf) {
      return putTake({ id: newId(), song: songId, data: buf, type: blob.type, kind: 'audio', size: buf.byteLength, duration: dur, bpm: state.bpm, ts: song.time || '', note: $('takeNote').value.trim().slice(0, 200), createdAt: Date.now() });
    }).then(function () {
      askPersist(); $('takeNote').value = ''; if (window.OSBLog) window.OSBLog.act('take');
      setTakeStatus('Take saved' + (songId !== song.id ? ' to the song you started on.' : '.'));
      renderTakes();
    }).catch(function () { setTakeStatus('That take could not be saved. The phone may be out of storage.', true); });
  }

  /* ---------- takes: list ---------- */
  var takeUrls = [];
  function extFor(type) {
    if (/quicktime/.test(type)) return 'mov';
    if (/^video\/mp4/.test(type)) return 'mp4';
    if (/mp4|m4a|aac/.test(type)) return 'm4a';
    if (/webm/.test(type)) return 'webm';
    if (/ogg/.test(type)) return 'ogg';
    if (/mpeg|mp3/.test(type)) return 'mp3';
    if (/wav/.test(type)) return 'wav';
    return 'audio';
  }
  function renderTakes() {
    var songId = song.id;
    takeUrls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} });
    takeUrls = [];
    takesFor(songId).then(function (list) {
      if (songId !== song.id) return;
      list.sort(function (a, b) { return b.createdAt - a.createdAt; });
      $('takesEmpty').textContent = list.length ? '' : 'No takes for this song yet. Tap the red button to record your first.';
      $('takesEmpty').hidden = !!list.length;
      var n = list.length;
      $('takeList').innerHTML = list.map(function (t, i) {
        var url = URL.createObjectURL(new Blob([t.data], { type: t.type || 'audio/mp4' }));
        takeUrls.push(url);
        var media = t.kind === 'video'
          ? '<video controls playsinline preload="metadata" src="' + url + '"></video>'
          : '<audio controls preload="metadata" src="' + url + '"></audio>';
        return '<div class="take panel" data-id="' + esc(t.id) + '">' +
          '<div class="take-head"><b>Take ' + (n - i) + '</b><span>' + esc(fmtDate(t.createdAt)) + '</span>' + (t.duration ? '<span>' + fmtDur(t.duration) + '</span>' : '') + '<span>' + fmtSize(t.size || 0) + '</span></div>' +
          media +
          '<div class="take-tools">' +
            '<input type="text" id="note-' + esc(t.id) + '" maxlength="200" aria-label="Note for take ' + (n - i) + '" value="' + esc(t.note || '') + '" placeholder="Add a note">' +
            '<select id="rate-' + esc(t.id) + '" data-act="rate" aria-label="Playback speed"><option value="0.75">0.75×</option><option value="0.9">0.9×</option><option value="1" selected>1×</option></select>' +
            '<button class="btn sm" type="button" data-act="timing">Timing report</button>' +
            '<button class="btn sm" type="button" data-act="share">Share</button>' +
            '<button class="btn sm" type="button" data-act="del">Delete</button>' +
          '</div><div class="take-timing" hidden></div></div>';
      }).join('');
      renderStorage();
    }).catch(function () {
      $('takesEmpty').hidden = false;
      $('takesEmpty').textContent = 'Saved takes are not available in this browser. Try opening the app from your home screen.';
    });
  }
  function renderStorage() {
    if (!navigator.storage || !navigator.storage.estimate) return;
    navigator.storage.estimate().then(function (e) {
      if (!e || !e.usage) return;
      var line = 'The app is using ' + fmtSize(e.usage) + ' on this phone.';
      $('takeMeter').textContent = line;
      $('storageNote').textContent = line;
    }).catch(function () {});
  }
  function shareTake(t, btn) {
    var blob = new Blob([t.data], { type: t.type || 'audio/mp4' });
    var name = (song.short || song.title).replace(/[^\w\- ]+/g, '').trim() + ' take ' + new Date(t.createdAt).toISOString().slice(0, 10) + '.' + extFor(t.type || '');
    var file = null;
    try { file = new File([blob], name, { type: blob.type }); } catch (e) {}
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: name }).catch(function () {});
      return;
    }
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    btn.textContent = 'Saved'; setTimeout(function () { btn.textContent = 'Share'; }, 1500);
  }
  function importTake(file) {
    if (!file) return;
    var type = file.type || '';
    if (!type) { var ext = (file.name.split('.').pop() || '').toLowerCase(); type = { m4a: 'audio/mp4', mp3: 'audio/mpeg', wav: 'audio/wav', aac: 'audio/aac', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'audio/webm' }[ext] || ''; }
    if (!/^(audio|video)\//.test(type)) { setTakeStatus('That file is not a recording. Pick an audio or video file.', true); return; }
    setTakeStatus('Adding ' + file.name + '…');
    var songId = song.id;
    file.arrayBuffer().then(function (buf) {
      return putTake({ id: newId(), song: songId, data: buf, type: type, kind: /^video/.test(type) ? 'video' : 'audio', size: buf.byteLength, duration: 0, note: $('takeNote').value.trim().slice(0, 200) || file.name.slice(0, 120), createdAt: Date.now() });
    }).then(function () { askPersist(); $('takeNote').value = ''; setTakeStatus('Recording added.'); renderTakes(); })
      .catch(function () { setTakeStatus('That file could not be added. The phone may be out of storage.', true); });
  }

  /* ---------- backing track: an audio file on the phone, or a YouTube video ---------- */
  var bt = { kind: null, audio: null, url: null, yt: null, ytReady: false, ytId: null, a: null, b: null, loop: false, poll: 0, song: null };
  function btKey(k) { return sk('bt:' + k); }
  function setBtStatus(msg, err) { var el = $('btStatus'); el.textContent = msg || ''; el.classList.toggle('err', !!err); }
  function parseYt(u) {
    u = String(u || '').trim();
    var m = /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})/.exec(u);
    if (m) return m[1];
    return /^[\w-]{11}$/.test(u) ? u : null;
  }
  var fileP = {
    play: function () { var p = bt.audio.play(); if (p && p.catch) p.catch(function () { setBtStatus('Tap Play to start the track.'); }); },
    pause: function () { bt.audio.pause(); },
    playing: function () { return !bt.audio.paused; },
    time: function () { return bt.audio.currentTime || 0; },
    dur: function () { return isFinite(bt.audio.duration) ? bt.audio.duration : 0; },
    seek: function (t) { try { bt.audio.currentTime = Math.max(0, t); } catch (e) {} },
    rate: function (r) { bt.audio.preservesPitch = true; bt.audio.webkitPreservesPitch = true; bt.audio.playbackRate = r; },
    ended: function () { return !!bt.audio.ended; }
  };
  var ytP = {
    play: function () { bt.yt.playVideo(); },
    pause: function () { bt.yt.pauseVideo(); },
    playing: function () { return bt.yt.getPlayerState && bt.yt.getPlayerState() === 1; },
    time: function () { return (bt.yt.getCurrentTime && bt.yt.getCurrentTime()) || 0; },
    dur: function () { return (bt.yt.getDuration && bt.yt.getDuration()) || 0; },
    seek: function (t) { bt.yt.seekTo(Math.max(0, t), true); },
    rate: function (r) { if (bt.yt.setPlaybackRate) bt.yt.setPlaybackRate(r); },
    ended: function () { return !!(bt.yt.getPlayerState && bt.yt.getPlayerState() === 0); }
  };
  function player() { return bt.kind === 'file' && bt.audio && bt.audio.src ? fileP : (bt.kind === 'yt' && bt.ytReady ? ytP : null); }
  function btUnload() {
    ladOff(false);
    clearInterval(bt.poll); bt.poll = 0;
    if (bt.audio) { try { bt.audio.pause(); bt.audio.removeAttribute('src'); bt.audio.load(); } catch (e) {} }
    if (bt.url) { try { URL.revokeObjectURL(bt.url); } catch (e) {} bt.url = null; }
    if (bt.yt) { try { bt.yt.destroy(); } catch (e) {} bt.yt = null; }
    bt.ytReady = false; bt.ytId = null; bt.kind = null;
    $('ytBox').innerHTML = ''; $('ytBox').hidden = true;
    $('btTransport').hidden = true; $('view-bt').classList.remove('loaded'); paintScroll();
  }
  function btShowTransport() {
    $('btTransport').hidden = false; $('view-bt').classList.add('loaded'); paintScroll();
    var r = parseFloat(store.get(btKey('rate'), 1)) || 1;
    $('btRate').value = String(r);
    var p = player(); if (p) p.rate(r);
    paintLoop();
    if (!bt.poll) bt.poll = setInterval(btTick, 200);
  }
  function btTick() {
    var p = player(); if (!p) return;
    var t = p.time(), d = p.dur();
    if (bt.loop && bt.a != null && bt.b != null && bt.b > bt.a && t >= bt.b) { p.seek(bt.a); t = bt.a; ladWrap(p); }
    if (!btSeeking) $('btSeek').value = d ? Math.round(t / d * 1000) : 0;
    $('btTime').textContent = fmtDur(t) + ' / ' + fmtDur(d);
    $('btPlay').textContent = p.playing() ? 'Pause' : 'Play';
  }
  function paintLoop() {
    $('btLoop').textContent = bt.loop ? 'Loop on' : 'Loop off';
    $('btLoop').classList.toggle('on', bt.loop);
    $('btLoop').setAttribute('aria-pressed', bt.loop ? 'true' : 'false');
    $('btLoopInfo').textContent = (bt.a != null || bt.b != null) ? (bt.a != null ? fmtDur(bt.a) : '…') + ' to ' + (bt.b != null ? fmtDur(bt.b) : '…') : '';
  }

  /* ---------- speed ladder: the looped section speeds up a little each time round ---------- */
  var lad = { on: false, rate: 0.6, passes: 0, start: 0.6, step: 0.05, every: 2 };
  function setRateUi(r) {
    var sel = $('btRate'), v = String(r), has = false, i;
    for (i = 0; i < sel.options.length; i++) if (sel.options[i].value === v) has = true;
    if (!has) { var o = document.createElement('option'); o.value = v; o.textContent = Math.round(r * 100) + '%'; o.setAttribute('data-ladder', '1'); sel.appendChild(o); }
    sel.value = v;
  }
  function ladInfo() {
    var el = $('btLadInfo');
    if (!lad.on) { el.textContent = 'Loop a hard part, then let the track speed up a little each time you get round it, until it reaches full speed. Needs an audio file and a loop.'; return; }
    var pct = Math.round(lad.rate * 100);
    el.textContent = lad.rate >= 1 ? 'Full speed. Keep looping, or turn the ladder off.' : 'Playing at ' + pct + '%. It goes up to ' + Math.round(Math.min(1, lad.rate + lad.step) * 100) + '% after ' + (lad.every - lad.passes) + (lad.every - lad.passes === 1 ? ' more loop.' : ' more loops.');
  }
  function ladOff(restore) {
    if (!lad.on && !restore) return;
    lad.on = false; $('btLadder').checked = false;
    var sel = $('btRate'), i; for (i = sel.options.length - 1; i >= 0; i--) if (sel.options[i].getAttribute('data-ladder')) sel.remove(i);
    var r = parseFloat(store.get(btKey('rate'), 1)) || 1; sel.value = String(r);
    var p = player(); if (p && restore) p.rate(r);
    ladInfo();
  }
  function ladWrap(p) {
    if (!lad.on) return;
    lad.passes++;
    if (lad.passes >= lad.every) {
      lad.passes = 0;
      if (lad.rate < 1) { lad.rate = Math.min(1, Math.round((lad.rate + lad.step) * 100) / 100); p.rate(lad.rate); setRateUi(lad.rate); }
    }
    ladInfo();
  }
  function ladLoad() {
    var s = store.get('ladder', {});
    if (typeof s.start === 'number') lad.start = s.start; if (typeof s.step === 'number') lad.step = s.step; if (typeof s.every === 'number') lad.every = s.every;
    $('btLadStart').value = String(lad.start); $('btLadStep').value = String(lad.step); $('btLadEvery').value = String(lad.every);
  }
  function ladSave() { store.set('ladder', { start: lad.start, step: lad.step, every: lad.every }); }
  $('btLadder').addEventListener('change', function () {
    var p = player();
    if (!this.checked) { ladOff(true); return; }
    if (!p || bt.kind !== 'file') { this.checked = false; setBtStatus('The speed ladder works with an audio file. YouTube only offers a few fixed speeds.', true); return; }
    if (!(bt.loop && bt.a != null && bt.b != null)) { this.checked = false; setBtStatus('Set a loop start and end, and turn the loop on, before using the speed ladder.', true); return; }
    setBtStatus(''); lad.on = true; lad.rate = lad.start; lad.passes = 0; p.rate(lad.rate); setRateUi(lad.rate);
    if (p.time() < bt.a || p.time() > bt.b) p.seek(bt.a);
    ladInfo();
  });
  [['btLadStart', 'start'], ['btLadStep', 'step'], ['btLadEvery', 'every']].forEach(function (x) {
    $(x[0]).addEventListener('change', function () { lad[x[1]] = parseFloat(this.value); ladSave(); if (lad.on) { if (x[1] === 'start' && lad.rate < lad.start) { lad.rate = lad.start; var p = player(); if (p) p.rate(lad.rate); setRateUi(lad.rate); } ladInfo(); } });
  });

  function btSaveLoop() { store.set(btKey('loop'), { a: bt.a, b: bt.b, on: bt.loop }); }
  /* same recording, other mix: keep the place, the speed and whether it was playing */
  function swapTrack(t) {
    if (bt.kind !== 'file' || !bt.audio || bt.song !== song.id) return; var a = bt.audio, at = a.currentTime || 0, on = !a.paused, r = a.playbackRate, old = bt.url, url = bt.url = URL.createObjectURL(new Blob([t.data], { type: t.type || 'audio/mpeg' }));
    a.src = url; if (old) URL.revokeObjectURL(old); a.addEventListener('loadedmetadata', function go() { a.removeEventListener('loadedmetadata', go); if (bt.url !== url) return; fileP.seek(at); fileP.rate(r); if (on) fileP.play(); }); a.load();
  }
  function btLoad() {
    btUnload();
    bt.song = song.id;
    var lp = store.get(btKey('loop'), {});
    bt.a = typeof lp.a === 'number' ? lp.a : null; bt.b = typeof lp.b === 'number' ? lp.b : null; bt.loop = !!lp.on;
    var src = store.get(btKey('src'), 'file');
    document.querySelectorAll('#btSrcTabs .tab').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-src') === src ? 'true' : 'false'); });
    $('btFile').hidden = src !== 'file'; $('btYt').hidden = src !== 'yt';
    $('btYtSearch').href = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(song.title + ' ' + (song.artist || '') + ' karaoke');
    $('btWithRec').checked = store.get('btWithRec', true);
    setBtStatus('');
    if (src === 'file') {
      $('btFileInfo').textContent = 'Loading…';
      var id = song.id;
      getTrack(id).then(function (t) { return window.Stems ? window.Stems.track(id, t) : t; }).then(function (t) {
        if (id !== song.id) return;
        if (!t) {
          $('btFileInfo').textContent = 'No backing track for this song yet.';
          $('btFilePickLabel').textContent = 'Add a backing track'; $('btFileRemove').hidden = true;
          return;
        }
        if (!bt.audio) { bt.audio = new Audio(); bt.audio.preload = 'auto'; bt.audio.setAttribute('playsinline', ''); }
        bt.url = URL.createObjectURL(new Blob([t.data], { type: t.type || 'audio/mpeg' }));
        bt.audio.src = bt.url; bt.kind = 'file';
        $('btFileInfo').textContent = t.name + ' · ' + fmtSize(t.size || 0);
        $('btFilePickLabel').textContent = 'Replace'; $('btFileRemove').hidden = false;
        btShowTransport();
      }).catch(function () { $('btFileInfo').textContent = 'Backing tracks are not available in this browser.'; });
    } else {
      var yid = store.get(btKey('yt'), '');
      $('btYtUrl').value = yid ? 'https://youtu.be/' + yid : '';
      if (yid) loadYt(yid);
    }
  }
  var ytApi = null;
  function ytApiReady() {
    if (window.YT && window.YT.Player) return Promise.resolve();
    if (ytApi) return ytApi;
    ytApi = new Promise(function (res, rej) {
      var prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = function () { if (prev) try { prev(); } catch (e) {} res(); };
      var s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api'; s.async = true;
      s.onerror = function () { rej(new Error('load')); };
      document.head.appendChild(s);
      setTimeout(function () { rej(new Error('timeout')); }, 15000);
    });
    ytApi.catch(function () { ytApi = null; });
    return ytApi;
  }
  function loadYt(id) {
    var forSong = song.id;
    bt.ytId = id;
    $('ytBox').hidden = false;
    $('ytBox').innerHTML = '<div id="ytPlayer"></div>';
    setBtStatus('Loading the video…');
    ytApiReady().then(function () {
      if (forSong !== song.id || bt.ytId !== id) return;
      bt.yt = new YT.Player('ytPlayer', {
        videoId: id,
        playerVars: { playsinline: 1, rel: 0, modestbranding: 1 },
        events: {
          onReady: function () { if (forSong !== song.id) return; bt.ytReady = true; bt.kind = 'yt'; setBtStatus(''); btShowTransport(); },
          onError: function () { setBtStatus('That video cannot play inside other apps. Try a different link.', true); }
        }
      });
    }).catch(function () {
      setBtStatus('YouTube could not load. Check your internet connection and try again.', true);
    });
  }
  var btSeeking = false;
  function startBackingForTake() {
    var p = player();
    if (!p || !$('btWithRec').checked) return false;
    if (bt.loop && bt.a != null) p.seek(bt.a);
    else if (p.dur() && p.time() >= p.dur() - 1) p.seek(0);
    p.play();
    return true;
  }

  /* ---------- songs from files ---------- */
  var ALLOWED_CELLS = ['', 'D', 'U', 'B', 'R', '1', '2', '3', '4', '5', '6', 'x'];
  function cleanSong(s) {
    if (!s || typeof s !== 'object') throw new Error('not a song');
    var str = function (v, max) { return typeof v === 'string' ? v.slice(0, max || 400) : ''; };
    if (!/^[a-z0-9-]{1,40}$/i.test(s.id || '')) throw new Error('The song file needs an id made of letters, numbers and dashes.');
    if (!str(s.title)) throw new Error('The song file needs a title.');
    var key = parseInt(s.key, 10), bpm = Number(s.bpm);
    if (!(key >= 0 && key <= 11)) throw new Error('The song key must be a number from 0 (C) to 11 (B).');
    if (!(bpm >= 30 && bpm <= 260)) throw new Error('The tempo must be between 30 and 260 BPM.');
    if (!Array.isArray(s.sections) || !s.sections.length) throw new Error('The song needs at least one section of chords.');
    var sections = s.sections.slice(0, 40).map(function (sec) {
      var lines = (Array.isArray(sec.lines) ? sec.lines : []).slice(0, 40).map(function (l) {
        return (Array.isArray(l) ? l : []).slice(0, 16).map(String).filter(function (d) { return parseDeg(d); });
      }).filter(function (l) { return l.length; });
      return { name: str(sec.name, 60) || 'Section', note: str(sec.note, 400), lines: lines };
    }).filter(function (sec) { return sec.lines.length; });
    if (!sections.length) throw new Error('None of the chords in that file could be read.');
    var out = {
      id: s.id.toLowerCase(), short: str(s.short, 40) || str(s.title, 40), title: str(s.title, 120), artist: str(s.artist, 120),
      year: parseInt(s.year, 10) || '', writers: str(s.writers, 200), key: key, bpm: Math.round(bpm), time: str(s.time, 30) || '4/4',
      tuning: str(s.tuning, 40) || 'Standard', alt: str(s.alt, 80), sections: sections,
      chartNote: str(s.chartNote, 800), patNote: str(s.patNote, 400), lyricsUrl: safeUrl(s.lyricsUrl), lyricsHelp: str(s.lyricsHelp, 400)
    };
    if (s.minor === true) out.minor = true;
    var lk = parseInt(s.lyricsKey, 10);
    if (lk >= 0 && lk <= 11) out.lyricsKey = lk;
    if (Array.isArray(s.patterns)) out.patterns = s.patterns.slice(0, 4).filter(function (p) {
      return p && Array.isArray(p.cells) && p.cells.length === 8 && p.cells.every(function (c) { return ALLOWED_CELLS.indexOf(String(c)) > -1; });
    }).map(function (p) { return { name: str(p.name, 30) || 'Pattern', cells: p.cells.map(String), how: str(p.how, 600), legend: str(p.legend, 300) }; });
    if (Array.isArray(s.links)) out.links = s.links.slice(0, 6).map(function (g) {
      return { h: str(g && g.h, 40) || 'Links', items: (g && Array.isArray(g.items) ? g.items : []).slice(0, 8).filter(function (it) { return it && safeUrl(it.u); }).map(function (it) { return { t: str(it.t, 100) || it.u, u: safeUrl(it.u), d: str(it.d, 200) }; }) };
    });
    return out;
  }
  function removeSong(id) {
    var ts = store.get(id + ':tabs', null); if (Array.isArray(ts)) { ts.forEach(function (t) { if (t.clip) delTrack(t.clip).catch(function () {}); }); store.set(id + ':tabs', null); } delTrack(id).catch(function () {}); if (window.Stems) window.Stems.drop(id);
    store.set('imported', imported().filter(function (s) { return s.id !== id; }));
    SONGS = allSongs();
    setSong(SONGS.some(function (s) { return s.id === song.id; }) ? song.id : SONGS[0].id);
    renderAdmin();
  }
  function importSongFile(file) {
    if (!file) return;
    var st = $('songStatus');
    st.classList.remove('err'); st.textContent = 'Reading ' + file.name + '…';
    file.text().then(function (txt) {
      var data = JSON.parse(txt);
      var list = Array.isArray(data) ? data : (data && Array.isArray(data.songs) ? data.songs : [data]);
      var cleaned = list.map(cleanSong);
      var imp = imported();
      cleaned.forEach(function (c) { imp = imp.filter(function (x) { return x.id !== c.id; }); imp.push(c); });
      store.set('imported', imp);
      SONGS = allSongs();
      st.textContent = cleaned.length === 1 ? '"' + cleaned[0].title + '" added to your songs.' : cleaned.length + ' songs added to your songs.';
      setSong(cleaned[cleaned.length - 1].id);
      renderAdmin();
    }).catch(function (e) {
      st.classList.add('err');
      st.textContent = e instanceof SyntaxError ? 'That file is not a song file. Song files end in .json.' : (e && e.message) || 'That file could not be read.';
    });
  }
  function renderAdmin() {
    $('songAdmin').innerHTML = SONGS.map(function (s) {
      var tag = s._imported ? 'Added from a file' : s._updated ? 'Built in, updated from a file' : 'Built in';
      return '<div class="songrow"><div><b>' + esc(s.title) + '</b><small>' + esc(s.artist || '') + ' · ' + tag + '</small></div>' +
        (s._imported || s._updated ? '<button class="btn sm" type="button" data-remove="' + esc(s.id) + '">' + (s._updated ? 'Undo update' : 'Remove') + '</button>' : '') + '</div>';
    }).join('');
  }

  /* ---------- backup ---------- */
  function backup() {
    var data = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf('osb:') === 0) data[k.slice(4)] = localStorage.getItem(k);
      }
    } catch (e) {}
    var body = JSON.stringify({ app: 'open-mic-songbook', version: APP_VERSION, savedAt: new Date().toISOString(), data: data }, null, 1);
    var name = 'songbook-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    var blob = new Blob([body], { type: 'application/json' });
    var file = null;
    try { file = new File([blob], name, { type: 'application/json' }); } catch (e) {}
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: name }).then(function () { $('backupStatus').textContent = 'Backup shared. Save it to Files or iCloud Drive.'; }).catch(function () {});
      return;
    }
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    $('backupStatus').textContent = 'Backup saved as ' + name + '.';
  }
  function restore(file) {
    if (!file) return;
    var st = $('backupStatus');
    st.classList.remove('err');
    file.text().then(function (txt) {
      var b = JSON.parse(txt);
      if (!b || b.app !== 'open-mic-songbook' || typeof b.data !== 'object') throw new Error('bad');
      Object.keys(b.data).forEach(function (k) { if (typeof b.data[k] === 'string') { try { localStorage.setItem('osb:' + k, b.data[k]); } catch (e) {} } });
      SONGS = allSongs();
      setSong(store.get('song', SONGS[0].id));
      renderAdmin();
      st.textContent = 'Backup from ' + (b.savedAt ? fmtDate(Date.parse(b.savedAt)) : 'file') + ' restored.';
    }).catch(function () { st.classList.add('err'); st.textContent = 'That file is not a Songbook backup.'; });
  }





  /* ---------- what key is the record in: listen, collect which notes sound most, match a key ---------- */
  var KS_MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], KS_MINOR = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
  var kd = { on: false, stream: null, src: null, iv: 0 };
  function corr(x, y) {
    var n = x.length, mx = 0, my = 0, i; for (i = 0; i < n; i++) { mx += x[i]; my += y[i]; } mx /= n; my /= n;
    var sxy = 0, sxx = 0, syy = 0; for (i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) * (x[i] - mx); syy += (y[i] - my) * (y[i] - my); }
    return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
  }
  function kdKeys(chroma) {
    var out = [], t, minor, prof, rot, i;
    for (t = 0; t < 12; t++) for (minor = 0; minor < 2; minor++) {
      prof = minor ? KS_MINOR : KS_MAJOR; rot = [];
      for (i = 0; i < 12; i++) rot.push(prof[((i - t) % 12 + 12) % 12]);
      out.push({ tonic: t, minor: !!minor, r: corr(chroma, rot) });
    }
    return out.sort(function (x, y) { return y.r - x.r; });
  }
  function kdBars(chroma, best) {
    var mx = Math.max.apply(null, chroma) || 1, sc = best ? (best.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]) : [], s = '<svg viewBox="0 0 240 70" role="img" aria-label="How much each note was heard">';
    chroma.forEach(function (v, i) {
      var h = Math.max(2, v / mx * 48), inKey = best && sc.indexOf((i - best.tonic + 12) % 12) > -1, cls = best && i === best.tonic ? 'tonic' : inKey ? 'in' : '';
      s += '<rect class="' + cls + '" x="' + (i * 20 + 2) + '" y="' + (52 - h) + '" width="16" height="' + h + '" rx="3"/><text x="' + (i * 20 + 10) + '" y="64" text-anchor="middle">' + NAMES[i] + '</text>';
    });
    return s + '</svg>';
  }
  function kdEnd() {
    clearInterval(kd.iv); try { if (kd.src) kd.src.disconnect(); } catch (e) {}
    if (kd.stream) kd.stream.getTracks().forEach(function (t) { t.stop(); });
    kd.on = false; kd.stream = null; kd.src = null; audioSession('playback'); $('kdGo').textContent = 'Listen for 15 seconds';
  }
  function kdApplyKey(det) {
    var pc = song.minor ? (det.minor ? det.tonic : (det.tonic + 9) % 12) : (det.minor ? (det.tonic + 3) % 12 : det.tonic);
    state.key = pc; store.set(sk('key'), pc); $('keySel').value = String(pc);
    renderMap(); renderShapes(); tellRiffs(); if (view === 'chart') renderLyricsView();
    toast('Chart set to ' + keyName(pc) + '.');
  }
  function kdShow(keys, chroma) {
    var best = keys[0];
    $('kdBars').innerHTML = kdBars(chroma, best);
    $('kdRes').innerHTML = keys.slice(0, 3).map(function (k, i) {
      var name = KEYLABEL[k.tonic] + (k.minor ? ' minor' : ' major'), pct = Math.max(0, Math.round(k.r * 100));
      return '<div class="kd-res"><b>' + esc(name) + '</b><span>' + (i === 0 ? 'Best match, ' : '') + pct + '% match' + (i === 0 && (k.r - keys[1].r) < 0.04 ? '. Close to ' + esc(KEYLABEL[keys[1].tonic] + (keys[1].minor ? ' minor' : ' major')) + ', so check by ear.' : '') + '</span><button class="btn sm kduse" type="button" data-t="' + k.tonic + '" data-m="' + (k.minor ? 1 : 0) + '">Use this key</button></div>';
    }).join('');
  }
  $('kdGo').addEventListener('click', function () {
    if (kd.on) { kdEnd(); return; }
    if (vf.cap || ck.on) return;
    var C = getCtx();
    if (!C || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { $('kdBox').hidden = false; $('kdRes').textContent = 'This browser cannot use the microphone.'; return; }
    paStop(); stopM();
    audioSession('play-and-record');
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (stream) {
      var src = C.createMediaStreamSource(stream), an = C.createAnalyser(); an.fftSize = 16384; an.smoothingTimeConstant = 0; src.connect(an);
      kd.on = true; kd.stream = stream; kd.src = src; $('kdGo').textContent = 'Stop'; $('kdBox').hidden = false; $('kdRes').innerHTML = '<p class="empty">Listening… keep the record playing.</p>';
      var bins = new Float32Array(an.frequencyBinCount), hz = C.sampleRate / an.fftSize, k0 = Math.ceil(70 / hz), k1 = Math.floor(2000 / hz);
      var sum = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], frames = 0, t0 = performance.now();
      kd.iv = setInterval(function () {
        an.getFloatFrequencyData(bins);
        var ch = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], tot = 0, pk = -200, k;
        for (k = k0; k <= k1; k++) {
          if (bins[k] > pk) pk = bins[k];
          var m = 69 + 12 * Math.log2(k * hz / 440), r = Math.round(m);
          if (Math.abs(m - r) > 0.4) continue;
          var mag = Math.pow(10, bins[k] / 20); ch[((r % 12) + 12) % 12] += mag; tot += mag;
        }
        if (pk > -85 && tot > 0) { for (k = 0; k < 12; k++) sum[k] += ch[k] / tot; frames++; }
        var el = (performance.now() - t0) / 1000; $('kdFill').style.width = Math.min(100, el / 15 * 100) + '%';
        if (frames > 8) kdShow(kdKeys(sum), sum);
        if (el >= 15) {
          kdEnd();
          if (frames < 20) $('kdRes').innerHTML = '<p class="empty">I could barely hear anything. Turn the record up, hold the phone closer, and try again.</p>'; else kdShow(kdKeys(sum), sum);
        }
      }, 120);
    }, function () { audioSession('playback'); $('kdBox').hidden = false; $('kdRes').textContent = 'The microphone is blocked. Allow microphone access for this app in your browser or system settings, then try again.'; });
  });
  $('kdRes').addEventListener('click', function (e) { var b = e.target.closest('.kduse'); if (b) kdApplyKey({ tonic: parseInt(b.getAttribute('data-t'), 10), minor: b.getAttribute('data-m') === '1' }); });

  /* ---------- find my key: fit the melody's range to your voice ---------- */
  var NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  function midiName(m) { m = Math.round(m); return NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1); }
  function noteMidi(n) { var m = /^([A-G])(#?)(-?\d)$/.exec(String(n)); return m ? (parseInt(m[3], 10) + 1) * 12 + NOTE[m[1]] + (m[2] ? 1 : 0) : null; }
  var vf = { voice: store.get('voice', null), cap: null };
  function vfMelody() {
    var own = store.get(sk('melody'), null);
    if (own && typeof own.lo === 'number' && typeof own.hi === 'number' && own.hi >= own.lo) return { lo: own.lo, hi: own.hi, est: false };
    if (song.vocalRange) { var lo = noteMidi(song.vocalRange[0]), hi = noteMidi(song.vocalRange[1]); if (lo !== null && hi !== null) return { lo: lo, hi: hi, est: true }; }
    return null;
  }
  function vfOptions(sel, val) {
    var out = '<option value="">–</option>';
    for (var m = 36; m <= 84; m++) out += '<option value="' + m + '">' + midiName(m) + '</option>';
    sel.innerHTML = out; sel.value = val == null ? '' : String(Math.round(val));
  }
  var EASY_MAJOR = [0, 2, 4, 7, 9], EASY_MINOR = [9, 4, 2];
  function vfCapo(k) {
    var easy = song.minor ? EASY_MINOR : EASY_MAJOR;
    for (var c = 0; c <= 7; c++) if (easy.indexOf(((k - c) % 12 + 12) % 12) > -1) return c;
    return 0;
  }
  function vfCandidates(v, m) {
    var best = {}, s;
    for (s = -24; s <= 24; s++) {
      var lo = m.lo + s, hi = m.hi + s, k = ((song.key + s) % 12 + 12) % 12;
      var slack = Math.min(lo - v.lo, v.hi - hi);           // negative = sticks out of the voice
      var over = Math.max(0, v.lo - lo) + Math.max(0, hi - v.hi);
      var cur = best[k];
      if (!cur || slack > cur.slack) best[k] = { k: k, s: s, lo: lo, hi: hi, slack: slack, over: over };
    }
    var list = Object.keys(best).map(function (x) { return best[x]; });
    list.sort(function (x, y) { return y.slack - x.slack || Math.abs(x.s) - Math.abs(y.s); });
    return list;
  }
  function vfBar(c, v) {
    var W = 480, a = 36, b = 84, X = function (n) { return Math.max(0, Math.min(W, (n - a) / (b - a) * W)); };
    var svg = '<svg viewBox="0 0 ' + W + ' 30" role="img" aria-label="Melody inside your range">';
    svg += '<rect class="vb" x="' + X(v.lo) + '" y="4" width="' + (X(v.hi) - X(v.lo)) + '" height="14" rx="4"/>';
    svg += '<rect class="mb' + (c.slack < 0 ? ' over' : '') + '" x="' + X(c.lo) + '" y="7" width="' + Math.max(3, X(c.hi) - X(c.lo)) + '" height="8" rx="3"/>';
    for (var m = 36; m <= 84; m += 12) svg += '<text x="' + X(m) + '" y="28" text-anchor="' + (m === 36 ? 'start' : m === 84 ? 'end' : 'middle') + '">' + midiName(m) + '</text>';
    return svg + '</svg>';
  }
  function vfRender() {
    var v = vf.voice, m = vfMelody();
    $('vfRange').textContent = v ? 'Your range: ' + midiName(v.lo) + ' to ' + midiName(v.hi) + ' (' + (v.hi - v.lo) + ' semitones).' : 'Not measured yet. Measure it with the microphone, or pick your lowest and highest notes below.';
    vfOptions($('vfLo'), v ? v.lo : null); vfOptions($('vfHi'), v ? v.hi : null);
    $('vfSongTitle').textContent = song.short + ': the melody';
    vfOptions($('vfMLo'), m ? m.lo : null); vfOptions($('vfMHi'), m ? m.hi : null);
    $('vfMelodyNote').textContent = m ? (m.est ? 'Starting from ' + midiName(m.lo) + ' to ' + midiName(m.hi) + '. ' + (song.vocalRangeNote || '') : 'Your own range for this melody: ' + midiName(m.lo) + ' to ' + midiName(m.hi) + '.')
      : 'No melody range for this song yet. Pick its lowest and highest sung notes, or sing them to measure.';
    var out = '';
    if (!v) out = '<p class="empty">Add your range above to see which keys suit you.</p>';
    else if (!m) out = '<p class="empty">Add this melody’s range above to see which keys suit you.</p>';
    else {
      var list = vfCandidates(v, m), fits = list.filter(function (c) { return c.slack >= 0; }), show = (fits.length ? fits : list).slice(0, 4);
      var span = m.hi - m.lo, vs = v.hi - v.lo;
      out += '<p class="vf-line">' + (fits.length
        ? 'The melody spans ' + span + ' semitones and your range is ' + vs + ', so it fits in ' + fits.length + ' key' + (fits.length > 1 ? 's' : '') + '. The best fits:'
        : 'The melody spans ' + span + ' semitones but your range is ' + vs + ', so no key fits it all. These keep the notes that stick out to a minimum:') + '</p>';
      show.forEach(function (c, i) {
        var semis = ((c.s % 12) + 18) % 12 - 6, rel = semis === 0 ? 'same as the record' : Math.abs(semis) + (Math.abs(semis) === 1 ? ' semitone ' : ' semitones ') + (semis > 0 ? 'higher' : 'lower') + ' than the record';
        var cap = vfCapo(c.k), shape = ((c.k - cap) % 12 + 12) % 12, flat = FLATKEYS.indexOf(shape) > -1;
        var how = (cap ? 'Capo on ' + cap + ', ' : 'Open ') + spell(shape, flat) + (song.minor ? 'm' : '') + ' shapes';
        out += '<div class="vf-res"><div class="vf-key">' + esc(keyName(c.k)) + (i === 0 ? '<span class="vf-badge">best</span>' : '') + '<small>' + esc(rel) + '</small></div><div class="vf-bar">' + vfBar(c, v) + '</div>' +
          '<div class="vf-act"><span>' + esc(how) + (c.slack >= 0 ? '. ' + c.slack + ' to spare at the closest end.' : '. ' + c.over + ' semitone' + (c.over === 1 ? '' : 's') + ' outside your range.') + '</span><button class="btn sm vfuse" type="button" data-k="' + c.k + '" data-c="' + cap + '">Use this key</button></div></div>';
      });
    }
    $('vfResults').innerHTML = out;
  }
  function vfSaveVoice() {
    var lo = parseInt($('vfLo').value, 10), hi = parseInt($('vfHi').value, 10);
    if (isFinite(lo) && isFinite(hi) && hi > lo) { vf.voice = { lo: lo, hi: hi }; store.set('voice', vf.voice); vfRender(); }
    else if (isFinite(lo) && isFinite(hi)) $('vfRange').textContent = 'The highest note has to be above the lowest.';
  }
  function vfSaveMelody() {
    var lo = parseInt($('vfMLo').value, 10), hi = parseInt($('vfMHi').value, 10);
    if (isFinite(lo) && isFinite(hi) && hi > lo) { store.set(sk('melody'), { lo: lo, hi: hi }); vfRender(); }
    else if (isFinite(lo) && isFinite(hi)) $('vfMelodyNote').textContent = 'The highest note has to be above the lowest.';
  }
  function vfEnd(accept) {
    var c = vf.cap; if (!c) return;
    clearInterval(c.iv); try { c.src.disconnect(); } catch (e) {}
    c.stream.getTracks().forEach(function (t) { t.stop(); }); audioSession('playback');
    vf.cap = null; $('vfCap').hidden = true;
    if (accept && c.best !== null) {
      var r = Math.round(c.best);
      if (c.kind === 'vlo') { vf.voice = { lo: r, hi: Math.max(r + 1, vf.voice ? vf.voice.hi : r + 12) }; }
      else if (c.kind === 'vhi') { vf.voice = { lo: Math.min(r - 1, vf.voice ? vf.voice.lo : r - 12), hi: r }; }
      if (c.kind === 'vlo' || c.kind === 'vhi') { store.set('voice', vf.voice); }
      else { var mm = vfMelody() || { lo: r, hi: r + 12 }; store.set(sk('melody'), c.kind === 'mlo' ? { lo: r, hi: Math.max(r + 1, mm.hi) } : { lo: Math.min(r - 1, mm.lo), hi: r }); }
    }
    vfRender();
  }
  var VF_STEPS = {
    vlo: ['Sing your lowest comfortable note and hold it for a second. Keep going lower if you can, then tap Done.', true],
    vhi: ['Now sing your highest comfortable note, without straining, and hold it. Keep going higher if you can, then tap Done.', false],
    mlo: ['Sing the lowest note of this melody the way the record sings it, and hold it. Use the key note as your anchor.', true],
    mhi: ['Sing the highest note of this melody the way the record sings it, and hold it.', false]
  };
  function vfStart(kind, next) {
    if (vf.cap) return;
    var C = getCtx();
    if (!C || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.RiffLab || !window.RiffLab.pitch) { alert_('This browser cannot use the microphone.'); return; }
    paStop(); stopM(); if (ck.on) ckEnd();
    audioSession('play-and-record');
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (stream) {
      var src = C.createMediaStreamSource(stream), an = C.createAnalyser(); an.fftSize = 4096; src.connect(an);
      var buf = new Float32Array(an.fftSize), low = VF_STEPS[kind][1];
      var cap = { kind: kind, stream: stream, src: src, hist: [], best: null, iv: 0, next: next };
      vf.cap = cap; $('vfCap').hidden = false; $('vfCapMsg').textContent = VF_STEPS[kind][0]; $('vfLive').textContent = '–'; $('vfBest').textContent = ''; $('vfFill').style.width = '0';
      cap.iv = setInterval(function () {
        an.getFloatTimeDomainData(buf);
        var f = window.RiffLab.pitch(buf, C.sampleRate), m = f && f < 1100 ? 69 + 12 * Math.log2(f / 440) : null;
        cap.hist.push(m); if (cap.hist.length > 30) cap.hist.shift();
        $('vfLive').textContent = m === null ? '–' : midiName(m);
        var v = cap.hist.filter(function (x) { return x !== null; });
        if (cap.hist.length >= 30 && v.length >= 24) {
          var s = v.slice().sort(function (x, y) { return x - y; }), med = s[s.length >> 1];
          var tight = v.every(function (x) { return Math.abs(x - med) < 0.7; });
          $('vfFill').style.width = tight ? '100%' : '40%';
          if (tight && (cap.best === null || (low ? med < cap.best : med > cap.best))) { cap.best = med; $('vfBest').textContent = (low ? 'Lowest so far: ' : 'Highest so far: ') + midiName(med); }
        } else $('vfFill').style.width = Math.round(v.length / 30 * 40) + '%';
      }, 33);
    }, function () { audioSession('playback'); alert_('The microphone is blocked. Allow microphone access for this app in your browser or system settings, then try again.'); });
  }
  function alert_(msg) { $('vfMelodyNote').textContent = msg; }
  $('vfMeasure').addEventListener('click', function () { vfStart('vlo'); });
  $('vfDone').addEventListener('click', function () {
    var c = vf.cap; if (!c) return; var k = c.kind, had = c.best !== null;
    vfEnd(true);
    if (had && k === 'vlo') setTimeout(function () { vfStart('vhi'); }, 150);
    if (had && k === 'mlo') setTimeout(function () { vfStart('mhi'); }, 150);
  });
  $('vfCancel').addEventListener('click', function () { vfEnd(false); });
  $('vfLo').addEventListener('change', vfSaveVoice); $('vfHi').addEventListener('change', vfSaveVoice);
  $('vfMLo').addEventListener('change', vfSaveMelody); $('vfMHi').addEventListener('change', vfSaveMelody);
  $('vfSing').addEventListener('click', function () { vfStart('mlo'); });
  $('vfRef').addEventListener('click', function () {
    var C = getCtx(); if (!C) return; var m = 48 + ((song.key % 12) + 12) % 12, t = C.currentTime + 0.02;
    [[1, 0.25], [2, 0.06]].forEach(function (p) {
      var o = C.createOscillator(), g = C.createGain(); o.type = 'sine'; o.frequency.value = 440 * Math.pow(2, (m - 69) / 12) * p[0];
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(p[1], t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.5);
      o.connect(g); g.connect(C.destination); o.start(t); o.stop(t + 2.6);
    });
  });
  $('vfResults').addEventListener('click', function (e) {
    var b = e.target.closest('.vfuse'); if (!b) return;
    var k = parseInt(b.getAttribute('data-k'), 10), c = parseInt(b.getAttribute('data-c'), 10);
    state.key = k; state.capo = c; store.set(sk('key'), k); store.set(sk('capo'), c);
    $('keySel').value = String(k); $('capoSel').value = String(c);
    renderMap(); renderShapes(); tellRiffs();
    if (view === 'chart') renderLyricsView();
    toast('Chart set to ' + keyName(k) + (c ? ' with the capo on ' + c : ' with no capo') + '.');
  });

  /* ---------- chord checker: listens to one strum and says which notes are ringing ---------- */
  var OPENM = [40, 45, 50, 55, 59, 64], STRNAME = ['low E', 'A', 'D', 'G', 'B', 'high e'];
  var ck = { on: false, stream: null, iv: 0, src: null };
  function ckExpected(name) {
    if (Inst.is()) { var v = Inst.voice(name); return v ? v.all.map(function (m, i) { return { i: -1, midi: m, h: i ? 'right hand' : 'left hand' }; }) : null; }
    var s = shapeFor(name); if (!s) return null;
    var out = [];
    s.f.forEach(function (fret, i) { if (fret >= 0) out.push({ i: i, midi: OPENM[i] + fret + state.capo }); });
    return out;
  }
  function ckEnd() {
    clearInterval(ck.iv);
    try { if (ck.src) ck.src.disconnect(); } catch (e) {}
    if (ck.stream) ck.stream.getTracks().forEach(function (t) { t.stop(); });
    ck.on = false; ck.stream = null; ck.src = null; audioSession('playback');
  }
  function ckShow(name, exp, result, msg, cls) {
    $('ckPanel').hidden = false;
    $('ckTitle').textContent = 'Checking ' + name + (cap() ? ' (capo on fret ' + cap() + ')' : '');
    var m = $('ckMsg'); m.textContent = msg; m.className = 'ck-msg' + (cls ? ' ' + cls : '');
    var flat = FLATKEYS.indexOf(state.key) > -1, seen = {}, html = '';
    exp.forEach(function (e) {
      var pc = ((e.midi % 12) + 12) % 12;
      if (!seen[pc]) seen[pc] = { pc: pc, strings: [] };
      seen[pc].strings.push(e.h || STRNAME[e.i]);
    });
    Object.keys(seen).forEach(function (k) {
      var n = seen[k], r = null;
      if (result) result.res.forEach(function (x) { if (x.pc === n.pc) r = x; });
      var pct = r ? Math.min(100, Math.round(r.v * 100)) : 0;
      html += '<div class="ck-n' + (r ? (r.ok ? ' ok' : ' bad') : '') + '"><b>' + esc(spell(n.pc, flat)) + '</b><span class="ck-bar"><i style="width:' + pct + '%"></i></span><em>' + esc(n.strings.join(', ')) + '</em></div>';
    });
    if (result && result.extra.length) html += '<div class="ck-n bad"><b>' + esc(result.extra.map(function (p) { return spell(p, flat); }).join(' ')) + '</b><span class="ck-bar"><i style="width:100%"></i></span><em>not in this chord</em></div>';
    $('ckNotes').innerHTML = html;
  }
  function ckJudge(name, exp, chroma, peak) {
    var PN = Inst.is();
    if (!chroma || peak < -75) { ckShow(name, exp, null, PN ? 'I did not hear a chord. Play all the keys together, hold them, and try again with the device closer to the piano.' : 'I did not hear a strum. Strum the chord once with all the strings ringing, close to the phone, and try again.', 'bad'); return; }
    var mx = Math.max.apply(null, chroma), rel = chroma.map(function (v) { return v / mx; }), want = {};
    exp.forEach(function (e) { want[((e.midi % 12) + 12) % 12] = 1; });
    var res = Object.keys(want).map(function (pc) { return { pc: +pc, v: rel[pc], ok: rel[pc] >= 0.18 }; });
    var extra = []; for (var p = 0; p < 12; p++) if (!want[p] && rel[p] >= 0.5) extra.push(p);
    var flat = FLATKEYS.indexOf(state.key) > -1, missing = res.filter(function (x) { return !x.ok; });
    var msg, cls = 'bad';
    if (!missing.length && !extra.length) { msg = 'Clean. All ' + res.length + ' notes of the chord are ringing.'; cls = 'good'; }
    else {
      var parts = [];
      missing.forEach(function (x) {
        var strs = exp.filter(function (e) { return ((e.midi % 12) + 12) % 12 === x.pc; }).map(function (e) { return STRNAME[e.i]; });
        if (PN) { parts.push('Missing ' + spell(x.pc, flat) + ': press that key all the way down and hold it.'); return; }
        parts.push('Missing ' + spell(x.pc, flat) + ': check the ' + strs.join(' and ') + ' string' + (strs.length > 1 ? 's' : '') + ' for a muted or buzzing note.');
      });
      if (extra.length) parts.push('Extra ' + extra.map(function (p) { return spell(p, flat); }).join(' and ') + (PN ? ': a finger is on the wrong key, or catching the one next to it.' : ': a string that should be muted may be ringing, or a finger is on the wrong fret.'));
      msg = parts.join(' ');
    }
    ckShow(name, exp, { res: res, extra: extra }, msg, cls);
    if (window.OSBLog) window.OSBLog.act('chord');
  }
  function ckRun(name) {
    if (ck.on) return;
    var exp = ckExpected(name); if (!exp) return;
    var C = getCtx();
    if (!C || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { ckShow(name, exp, null, 'This browser cannot use the microphone.', 'bad'); return; }
    paStop(); stopM();
    ck.on = true; ckShow(name, exp, null, 'Allow the microphone if asked, then ' + (Inst.is() ? 'play the chord once and hold it.' : 'strum the chord once and let it ring.'));
    audioSession('play-and-record');
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (stream) {
      ck.stream = stream;
      var src = C.createMediaStreamSource(stream), an = C.createAnalyser(); ck.src = src;
      an.fftSize = 16384; an.smoothingTimeConstant = 0; src.connect(an);
      var bins = new Float32Array(an.frequencyBinCount), hz = C.sampleRate / an.fftSize, k0 = Math.ceil(75 / hz), k1 = Math.floor(650 / hz);
      var best = null, bestE = 0, peak = -200, t0 = performance.now();
      ckShow(name, exp, null, 'Listening… ' + (Inst.is() ? 'play' : 'strum') + ' the chord now.');
      ck.iv = setInterval(function () {
        an.getFloatFrequencyData(bins);
        var chroma = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], tot = 0, pk = -200;
        for (var k = k0; k <= k1; k++) {
          if (bins[k] > pk) pk = bins[k];
          var m = 69 + 12 * Math.log2(k * hz / 440), r = Math.round(m);
          if (Math.abs(m - r) > 0.4) continue;
          var mag = Math.pow(10, bins[k] / 20); chroma[((r % 12) + 12) % 12] += mag; tot += mag;
        }
        if (tot > bestE) { bestE = tot; best = chroma; peak = pk; }
        if (performance.now() - t0 > 3200) { ckEnd(); ckJudge(name, exp, best, peak); }
      }, 100);
    }, function () {
      ck.on = false; audioSession('playback');
      ckShow(name, exp, null, 'The microphone is blocked. Allow microphone access for this app in your browser or system settings, then try again.', 'bad');
    });
  }
  $('shapeGrid').addEventListener('click', function (e) { var m = e.target.closest('[data-more]'); if (m && window.ChordLib) { chMode = 'find'; setView('chords'); window.ChordLib.open(m.getAttribute('data-more')); return; } var b = e.target.closest('.ckbtn'); if (b) ckRun(b.getAttribute('data-n')); });
  $('ckClose').addEventListener('click', function () { ckEnd(); $('ckPanel').hidden = true; });


  /* ---------- timing report: where a take rushes or drags ---------- */
  function decodeAudio(buf) {
    return new Promise(function (res, rej) {
      var c = getCtx(); if (!c) { rej(new Error('no audio')); return; }
      var p = c.decodeAudioData(buf, res, rej); if (p && p.then) p.then(res, rej);
    });
  }
  function monoOf(ab) {
    var n = ab.numberOfChannels, a0 = ab.getChannelData(0);
    if (n < 2) return a0;
    var a1 = ab.getChannelData(1), out = new Float32Array(a0.length);
    for (var i = 0; i < out.length; i++) out[i] = (a0[i] + a1[i]) / 2;
    return out;
  }
  function tmTempoChart(res) {
    var W = 480, H = 130, mid = 58, k = 3.4, bars = res.bars, n = bars.length, bw = Math.min(26, (W - 20) / Math.max(1, n)), x0 = (W - bw * n) / 2;
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Tempo of each bar compared with your average">';
    s += '<rect class="tm-band" x="0" y="' + (mid - 3 * k) + '" width="' + W + '" height="' + (6 * k) + '"/><line class="tm-mid" x1="0" x2="' + W + '" y1="' + mid + '" y2="' + mid + '"/>';
    bars.forEach(function (b, i) {
      var x = x0 + i * bw;
      if (b.pct !== null) {
        var p = Math.max(-15, Math.min(15, b.pct)), cls = Math.abs(b.pct) <= 3 ? 'ok' : Math.abs(b.pct) <= 5 ? 'mid' : 'bad';
        s += '<rect class="tm-bar ' + cls + '" x="' + (x + 2) + '" y="' + (p >= 0 ? mid - p * k : mid) + '" width="' + Math.max(2, bw - 4) + '" height="' + Math.max(1.5, Math.abs(p) * k) + '" rx="2"/>';
      }
      if (n <= 24 || i % 2 === 0) s += '<text x="' + (x + bw / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + b.n + '</text>';
    });
    s += '<text x="4" y="12" class="tm-ax">faster</text><text x="4" y="' + (mid + 58) + '" class="tm-ax">slower</text>';
    return s + '</svg>';
  }
  function tmDevChart(res) {
    var W = 480, H = 110, mid = 52, k = 0.8, t0 = res.t[0], dur = Math.max(1, res.duration);
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="How early or late each strum was">';
    s += '<rect class="tm-band" x="0" y="' + (mid - 20 * k) + '" width="' + W + '" height="' + (40 * k) + '"/><line class="tm-mid" x1="0" x2="' + W + '" y1="' + mid + '" y2="' + mid + '"/>';
    res.dev.forEach(function (d, i) {
      var p = Math.max(-60, Math.min(60, d)), cls = Math.abs(d) <= 20 ? 'ok' : Math.abs(d) <= 40 ? 'mid' : 'bad';
      s += '<circle class="tm-dot ' + cls + '" cx="' + (6 + (res.t[i] - t0) / dur * (W - 12)) + '" cy="' + (mid - p * k) + '" r="2.6"/>';
    });
    s += '<text x="4" y="10" class="tm-ax">early</text><text x="4" y="' + (H - 4) + '" class="tm-ax">late</text>';
    return s + '</svg>';
  }
  function tmSummary(res) {
    var lines = [], v = res.vsTarget;
    lines.push(Math.abs(v) < 2 ? 'You played at about ' + Math.round(res.avg) + ' BPM, right on the ' + res.bpm + ' BPM target.'
      : 'You played at about ' + Math.round(res.avg) + ' BPM, ' + Math.abs(Math.round(v)) + '% ' + (v > 0 ? 'faster' : 'slower') + ' than the ' + res.bpm + ' BPM target.');
    var s = res.sd, label = s <= 18 ? 'very tight' : s <= 30 ? 'steady' : s <= 45 ? 'a little loose' : 'wobbly';
    lines.push('Your strums are ' + label + ': they land within about ' + Math.round(s) + ' ms of a steady beat.');
    if (Math.abs(res.drift) >= 3) lines.push('You ' + (res.drift > 0 ? 'sped up' : 'slowed down') + ' by about ' + Math.abs(Math.round(res.drift)) + '% between the start and the end.');
    else lines.push('Your tempo stayed even from start to finish.');
    res.flagged.slice(0, 4).forEach(function (b) { lines.push('Bar ' + b.n + ' ran about ' + Math.abs(Math.round(b.pct)) + '% ' + (b.pct > 0 ? 'fast (rushing)' : 'slow (dragging)') + '.'); });
    return lines;
  }
  function tmTip(res) {
    if (res.flagged.length) return 'Work on the red bars: loop them at 75% speed, then build up.';
    if (Math.abs(res.drift) >= 3) return 'Practise with the metronome at the target tempo and keep it steady to the last bar.';
    if (res.sd > 30) return 'Slow it down a notch, count out loud, and aim for an even strum.';
    return 'Nice and even. Try the next speed up, or play it against the backing track.';
  }
  function tmRender(panel, take, res, opts) {
    var ts = opts.ts, controls = '<div class="tm-ctl"><label>Check against <input type="number" class="tm-bpm" min="40" max="220" value="' + opts.bpm + '"> BPM</label>' +
      '<label>Time <select class="tm-ts"><option value="4/4"' + (ts === '4/4' ? ' selected' : '') + '>4/4</option><option value="3/4"' + (ts === '3/4' ? ' selected' : '') + '>3/4</option><option value="6/8"' + (ts === '6/8' ? ' selected' : '') + '>6/8</option></select></label>' +
      '<button class="btn sm tm-redo" type="button">Re-check</button></div>';
    if (res.error) { panel.innerHTML = '<p class="tm-msg err">' + esc(res.error) + '</p>' + controls; return; }
    panel.innerHTML = '<h4>Timing report</h4>' +
      '<div class="tm-sum">' + tmSummary(res).map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') + '<p class="tm-tip"><b>Next:</b> ' + esc(tmTip(res)) + '</p></div>' +
      '<div class="tm-chart"><small>Tempo of each bar against your average (counted from your first strum)</small>' + tmTempoChart(res) + '</div>' +
      '<div class="tm-chart"><small>Every strum, early or late (green is within 20 ms)</small>' + tmDevChart(res) + '</div>' + controls +
      '<p class="fine">Based on ' + res.onsets + ' strums found in the recording. It works best on a clear, steady strum, recorded close to the microphone.</p>';
  }
  function runTimingOn(panel, take, samples, sr, opts) {
    var res = window.OSBTiming.analyze(samples, sr, opts);
    tmRender(panel, take, res, opts);
  }
  function toggleTiming(id, btn) {
    var box = btn.closest('.take'), panel = box.querySelector('.take-timing');
    if (!panel.hidden) { panel.hidden = true; btn.textContent = 'Timing report'; return; }
    if (!window.OSBTiming) { setTakeStatus('The timing report is not available.', true); return; }
    panel.hidden = false; btn.textContent = 'Hide report'; panel.innerHTML = '<p class="tm-msg">Listening to the take…</p>';
    getTake(id).then(function (t) {
      if (!t) throw new Error('missing');
      return decodeAudio(t.data.slice(0)).then(function (ab) {
        var m = /^(\d+\/\d+)/.exec(t.ts || song.time || ''), ts = m && /^(4\/4|3\/4|6\/8)$/.test(m[1]) ? m[1] : '4/4';
        var opts = { bpm: Math.round(t.bpm || state.bpm), ts: ts };
        panel._x = monoOf(ab); panel._sr = ab.sampleRate; panel._take = t;
        runTimingOn(panel, t, panel._x, panel._sr, opts);
      });
    }).catch(function () {
      panel.innerHTML = '<p class="tm-msg err">This recording could not be opened for analysis. Takes recorded in the app and .m4a, .mp3 or .wav files work best; some video files do not.</p>';
    });
  }
  $('takeList').addEventListener('click', function (e) {
    var b = e.target.closest('.tm-redo'); if (!b) return;
    var panel = b.closest('.take-timing'); if (!panel._x) return;
    var bpm = parseInt(panel.querySelector('.tm-bpm').value, 10), ts = panel.querySelector('.tm-ts').value;
    if (!(bpm >= 40 && bpm <= 220)) { panel.querySelector('.tm-bpm').focus(); return; }
    runTimingOn(panel, panel._take, panel._x, panel._sr, { bpm: bpm, ts: ts });
  });


  /* ---------- chord change drill: how many clean changes between two chords ---------- */
  var cd = { on: false, t0: 0, dur: 60, n: 0, showB: false, a: '', b: '', timer: 0 };
  function cdPairKey(a, b, dur) { return 'cd:' + [a, b].sort().join('-') + ':' + dur; }
  function cdTopPairs() {
    var k = shapeKey(), prev = null, cnt = {};
    (song.sections || []).forEach(function (s) { (s.lines || []).forEach(function (l) { l.forEach(function (d) {
      var n = chordFromDeg(d, k);
      if (prev && prev !== n) { var key = [prev, n].sort().join('|'); cnt[key] = (cnt[key] || 0) + 1; }
      prev = n;
    }); }); });
    return Object.keys(cnt).sort(function (x, y) { return cnt[y] - cnt[x]; }).slice(0, 4).map(function (x) { var p = x.split('|'); return { a: p[0], b: p[1], n: cnt[x] }; });
  }
  function cdRender() {
    if (cd.on) return;
    var names = uniqueChords(), opts = names.map(function (n) { return '<option value="' + esc(n) + '">' + esc(n) + '</option>'; }).join('');
    var a = $('cdA').value, b = $('cdB').value, pairs = cdTopPairs();
    $('cdA').innerHTML = opts; $('cdB').innerHTML = opts;
    if (names.indexOf(a) < 0 || names.indexOf(b) < 0 || a === b) { a = pairs.length ? pairs[0].a : names[0]; b = pairs.length ? pairs[0].b : names[Math.min(1, names.length - 1)]; }
    $('cdA').value = a; $('cdB').value = b;
    $('cdPairs').innerHTML = pairs.map(function (p) { return '<button type="button" data-a="' + esc(p.a) + '" data-b="' + esc(p.b) + '">' + esc(p.a) + ' ↔ ' + esc(p.b) + '<small>' + p.n + '× in the song</small></button>'; }).join('');
    $('cdGo').disabled = names.length < 2;
    cdBest();
  }
  function cdBest() {
    var a = $('cdA').value, b = $('cdB').value, dur = parseInt($('cdTime').value, 10), r = store.get(cdPairKey(a, b, dur), null);
    $('cdBest').textContent = r ? 'Your best for ' + a + ' and ' + b + ' in ' + dur + ' seconds: ' + r.best + ' changes. Last time: ' + r.last + '.' : 'No score yet for ' + a + ' and ' + b + '. Start the drill to set one.';
  }
  function cdShow() {
    var cur = cd.showB ? cd.b : cd.a, nxt = cd.showB ? cd.a : cd.b, c = svgFor(cur), n = svgFor(nxt);
    $('cdName').textContent = cur; $('cdSvg').innerHTML = c ? c.svg : '';
    $('cdNext').textContent = nxt; $('cdNextSvg').innerHTML = n ? n.svg : '';
    $('cdCount').textContent = cd.n + ' change' + (cd.n === 1 ? '' : 's');
  }
  function cdEnd(finished) {
    clearInterval(cd.timer); cd.on = false; $('cdStage').hidden = true; $('cdGo').textContent = 'Start drill'; $('cdA').disabled = $('cdB').disabled = $('cdTime').disabled = false;
    if (finished) {
      var key = cdPairKey(cd.a, cd.b, cd.dur), r = store.get(key, null), best = r ? Math.max(r.best, cd.n) : cd.n;
      store.set(key, { best: best, last: cd.n });
      $('cdRes').textContent = cd.n + ' changes in ' + cd.dur + ' seconds' + (!r || cd.n > r.best ? (r ? '. A new best!' : '. That is your first score.') : '. Your best is ' + r.best + '.');
      if (window.OSBLog) window.OSBLog.act('changes', cd.n);
    } else $('cdRes').textContent = '';
    cdBest();
  }
  function cdTap() {
    if (!cd.on || cd.t0 === 0) return;
    cd.n++; cd.showB = !cd.showB; cdShow();
  }
  function cdStart() {
    if (cd.on) { cdEnd(false); return; }
    var a = $('cdA').value, b = $('cdB').value;
    if (!a || !b || a === b) { $('cdRes').textContent = 'Pick two different chords.'; return; }
    paStop(); stopM(); if (ck.on) ckEnd();
    cd.on = true; cd.a = a; cd.b = b; cd.dur = parseInt($('cdTime').value, 10); cd.n = 0; cd.showB = false; cd.t0 = 0;
    $('cdStage').hidden = false; $('cdGo').textContent = 'Stop'; $('cdRes').textContent = ''; $('cdA').disabled = $('cdB').disabled = $('cdTime').disabled = true;
    cdShow(); $('cdCount').textContent = ''; $('cdClock').textContent = 'Get ready: 3'; $('cdFill').style.width = '0';
    var tick = 0;
    cd.timer = setInterval(function () {
      if (cd.t0 === 0) { tick++; var left0 = 3 - Math.floor(tick / 10); if (left0 > 0) { $('cdClock').textContent = 'Get ready: ' + left0; return; } cd.t0 = Date.now(); }
      var left = cd.dur - (Date.now() - cd.t0) / 1000;
      if (left <= 0) { cdEnd(true); return; }
      $('cdClock').textContent = Math.ceil(left) + ' s left'; $('cdFill').style.width = (100 - left / cd.dur * 100) + '%';
    }, 100);
  }
  $('cdGo').addEventListener('click', cdStart);
  $('cdTap').addEventListener('click', cdTap);
  $('cdA').addEventListener('change', cdBest); $('cdB').addEventListener('change', cdBest); $('cdTime').addEventListener('change', cdBest);
  $('cdPairs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b || cd.on) return; $('cdA').value = b.getAttribute('data-a'); $('cdB').value = b.getAttribute('data-b'); cdBest(); });
  document.addEventListener('keydown', function (e) { if (cd.on && (e.key === ' ' || e.key === 'Enter') && !/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.target.tagName)) { e.preventDefault(); cdTap(); } });

  /* ---------- play along: the whole song's chords, one per bar ---------- */
  var pa = { on: false, list: [], loop: false };
  /* stage view for play along: big chords, beat dots and the song's lyrics following along */
  var st = { on: false, fol: true, size: store.get('stSize', 24), chords: store.get('stChords', false), autoNext: store.get('stAuto', false), keep: false, auto: 0, anchors: null, bars: 4, beatMs: 600, barAt: 0, raf: 0 };
  window.__paStage = function () { return st.on; };
  function stNorm(s) { return String(s).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  var STYPE = /(intro|verse|pre ?chorus|chorus|bridge|outro|solo|interlude|turn|refrain|tag|ending|coda|break|hook)/;
  function stAnchors() {
    var sheet = $('stSheet'); if (!sheet) return null;
    var heads = [].slice.call(sheet.querySelectorAll('.ln.head')), secs = song.sections || [], n = secs.length, H = sheet.scrollHeight;
    var bars = secs.map(function (s) { return (s.lines || []).reduce(function (t, l) { return t + l.length; }, 0); }), tot = bars.reduce(function (t, b) { return t + b; }, 0) || 1;
    var A = new Array(n + 1), ptr = 0, i, j;
    for (i = 0; i < n; i++) {
      var nm = stNorm(secs[i].name), ty = (STYPE.exec(nm) || [])[1], num = (/\d+/.exec(nm) || [])[0];
      if (heads.length === n) { A[i] = heads[i].offsetTop; continue; }
      for (j = ptr; j < heads.length; j++) {
        var hn = stNorm(heads[j].textContent), ht = (STYPE.exec(hn) || [])[1], hnum = (/\d+/.exec(hn) || [])[0];
        if (ty && ht === ty && (!num || !hnum || num === hnum)) { A[i] = heads[j].offsetTop; ptr = j + 1; break; }
      }
    }
    A[n] = H;
    /* sections with no matching heading are placed by bar count between the known sections around them */
    for (i = 0; i < n; i++) {
      if (A[i] !== undefined) continue;
      var p = i - 1; while (p >= 0 && A[p] === undefined) p--;
      var q = i + 1; while (q < n && A[q] === undefined) q++;
      var s0 = p < 0 ? 0 : p, y0 = p < 0 ? 0 : A[p], sum = 0, before = 0, t;
      for (t = s0; t < q; t++) sum += bars[t];
      for (t = s0; t < i; t++) before += bars[t];
      A[i] = y0 + (A[q] - y0) * (sum ? before / sum : 0);
    }
    for (i = 1; i <= n; i++) if (A[i] < A[i - 1]) A[i] = A[i - 1];
    return A;
  }
  function stSetup() {
    var text = store.get(sk('lyrics'), ''), lk = store.get(sk('lyrKey'), song.lyricsKey != null ? song.lyricsKey : song.key);
    var semis = ((shapeKey() - lk) % 12 + 12) % 12, host = $('stLyr');
    host.innerHTML = text.trim() ? '<div class="sheet" id="stSheet">' + sheetHtml(text, semis, shapeKey()) + '</div>' : '<p class="st-empty">No lyrics saved for this song yet. Add them on the Song tab (Edit) and they will scroll here with the chords.</p>';
    stFont(); $('stSheet') && $('stSheet').classList.toggle('nochords', !st.chords);
    $('stChordsBtn').setAttribute('aria-pressed', st.chords ? 'true' : 'false');
    st.fol = true; stPaintFol(); host.scrollTop = 0;
    st.anchors = null;
  }
  function stFont() { var s = $('stSheet'); if (s) s.style.setProperty('--lyr-size', st.size + 'px'); }
  function stPaintFol() { $('stFol').textContent = st.fol ? 'Following' : 'Tap to follow'; $('stFol').setAttribute('aria-pressed', st.fol ? 'true' : 'false'); }
  /* the song finished in stage view and the set list has another song: wait on an end card, or roll straight in */
  function stDone(nx) {
    $('stSec').textContent = 'Song finished'; $('stBar').textContent = 'Next: ' + nx.title;
    $('stName').textContent = '✓'; $('stNext').textContent = nx.short || nx.title; $('stFill').style.width = '100%'; st.barAt = 0;
    $('stNextRow').hidden = false;
    if (st.autoNext) st.auto = setTimeout(stGoNext, 3000);
  }
  function stGoNext() {
    clearTimeout(st.auto);
    var nx = setNeighbour(1); if (!nx) return;
    st.keep = false;
    var wasTrack = pa.lastTrack;
    setSong(nx.id); $('paLoop').checked = false; $('paFrom').value = 'all'; paLoopLabel();
    if (wasTrack && marksGet().length) tkStart(true, function () { paStart(true); }); else paStart(true);
  }
  function stShowView() {
    st.keep = false; clearTimeout(st.auto); $('stNextRow').hidden = true;
    st.on = true; $('paStageView').hidden = false; document.body.classList.add('pa-staged');
    var m = /^(\d+)\//.exec(song.time || ''); st.bars = m ? Math.max(1, Math.min(12, +m[1])) : 4;
    $('stBeats').innerHTML = new Array(st.bars + 1).join('<i></i>');
    $('stAuto').hidden = !setNeighbour(1); $('stAuto').setAttribute('aria-pressed', st.autoNext ? 'true' : 'false');
    stSetup(); wakeOn(); cancelAnimationFrame(st.raf); st.raf = requestAnimationFrame(stTick);
  }
  function stHide() {
    st.keep = false; clearTimeout(st.auto); st.on = false; $('paStageView').hidden = true; document.body.classList.remove('pa-staged'); cancelAnimationFrame(st.raf); wakeOff();
  }
  function stTick() {
    if (!st.on) return;
    var dots = $('stBeats').children, b = st.barAt ? Math.min(st.bars - 1, Math.floor((performance.now() - st.barAt) / st.beatMs)) : -1;
    for (var i = 0; i < dots.length; i++) dots[i].className = i === b ? 'on' : (i === 0 && b >= 0 ? 'one' : '');
    st.raf = requestAnimationFrame(stTick);
  }
  function stScrollTo(i) {
    if (!st.on || !st.fol) return;
    var box = $('stLyr'), sheet = $('stSheet'); if (!box || !sheet) return;
    if (!st.anchors) st.anchors = stAnchors();
    var A = st.anchors, cur = pa.list[i]; if (!A || !cur) return;
    var idx = 0, cnt = 0;
    pa.list.forEach(function (b, j) { if (b.si === cur.si) { if (j < i) idx++; cnt++; } });
    var y = A[cur.si] + (A[cur.si + 1] - A[cur.si]) * (cnt ? idx / cnt : 0);
    var top = Math.max(0, y + sheet.offsetTop - box.clientHeight * 0.22);
    try { box.scrollTo({ top: top, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } catch (e) { box.scrollTop = top; }
  }
  function stShow(i, cur, nxt, c, nx, bpm) {
    $('stSec').textContent = (song.sections[cur.si] || {}).name || '';
    $('stBar').textContent = 'Bar ' + (i + 1) + ' of ' + pa.list.length;
    $('stFill').style.width = ((i + 1) / pa.list.length * 100) + '%';
    $('stName').textContent = c.name; $('stNext').textContent = nx ? nx.name : 'End';
    st.barAt = performance.now(); st.beatMs = 60000 / (bpm || song.bpm || 90);
    stScrollTo(i);
  }
  function paBars() {
    var out = [], g = 0;
    (song.sections || []).forEach(function (s, si) { (s.lines || []).forEach(function (l) { l.forEach(function (d) { out.push({ deg: d, si: si, g: g++ }); }); }); });
    return out;
  }
  function paStop() { if (pa.track) { tkEnd(false); return; } if (window.RiffLab && window.RiffLab.stopConduct) window.RiffLab.stopConduct(); }
  /* the song finished (or was stopped): shared by the app's own backing and by following your track */
  function paEnd(finished) {
    var nx = setNeighbour(1); st.keep = !!(st.on && finished && nx); pa.lastTrack = !!pa.track; pa.track = false; pa.on = false; paPaint();
    if (st.keep) stDone(nx);
    if (view === 'play') { pl.barI = -1; plPaintGo(); }
    if (finished && window.OSBLog) window.OSBLog.act('along');
    if (finished) document.dispatchEvent(new CustomEvent('osb:ended'));
  }
  function paUiStart(list, stage) {
    pa.on = true; paPaint();
    if (stage) { stShowView(); $('stSec').textContent = (song.sections[list[0].si] || {}).name || ''; $('stBar').textContent = 'Count-in'; $('stName').textContent = '…'; $('stNext').textContent = paShape(list[0].deg).name; $('stFill').style.width = '0'; st.barAt = 0; }
    $('paSec').textContent = ''; $('paBar').textContent = 'Count-in'; $('paName').textContent = '…'; $('paSvg').innerHTML = '';
    var first = paShape(list[0].deg); $('paNextName').textContent = first.name; $('paNextSvg').innerHTML = first.svg; $('paFill').style.width = '0';
  }
  function paPaint() {
    $('paGo').textContent = pa.on ? 'Stop' : 'Play along';
    $('paStage').hidden = !pa.on;
    if (!pa.on && st.on && !st.keep) stHide();
    if (!pa.on) { var n = document.querySelector('#songMap .chip.now'); if (n) n.classList.remove('now'); }
  }
  function paRenderSelect() {
    $('paFrom').innerHTML = '<option value="all">Full song, from the top</option>' + (song.sections || []).map(function (s, i) { return '<option value="' + i + '">' + esc(s.name) + '</option>'; }).join('');
    var ok = !!(window.RiffLab && window.RiffLab.conduct && (song.sections || []).length);
    $('paGo').disabled = !ok;
    $('paNote').textContent = ok ? '' : 'This song has no chord chart yet, so there is nothing to play along with.';
    pa.on = false; pa.track = false; paPaint(); paLoopLabel(); paTrackInfo();
  }
  /* Easy chords: friendlier shapes that still fit the recording (no slashes or sevenths, no barres where an open cousin works) */
  var EASYMAP = { F: 'Fmaj7', Bm: 'Bm7', 'F#m': 'F#m7', Gbm: 'F#m7', B: 'B7' };
  function easyOn() { return !!store.get(sk('easy'), false); }
  function easyName(name) {
    var base = name.split('/')[0], c = parseChord(base); if (!c) return name;
    var root = /^[A-G][#b]?/.exec(base)[0], minor = /^m(?!aj)/.test(c.q), tri = root + (minor ? 'm' : '');
    if (/dim|aug|sus|\+/.test(c.q)) return base;
    if (Inst.is()) return tri;
    if (EASYMAP[tri] && OPEN[EASYMAP[tri]]) return EASYMAP[tri];
    return shapeFor(tri) ? tri : base;
  }
  function paShape(deg) {
    var name = chordFromDeg(deg, shapeKey()), d; if (easyOn()) name = easyName(name); d = svgFor(name);
    return { name: name, svg: d ? d.svg : '' };
  }
  function paShow(i) {
    var cur = pa.list[i], nxt = pa.list[i + 1] || (pa.loop ? pa.list[0] : null), c = paShape(cur.deg);
    $('paSec').textContent = (song.sections[cur.si] || {}).name || '';
    $('paBar').textContent = 'Bar ' + (i + 1) + ' of ' + pa.list.length;
    $('paFill').style.width = ((i + 1) / pa.list.length * 100) + '%';
    $('paName').textContent = c.name; $('paSvg').innerHTML = c.svg;
    var nx = nxt ? paShape(nxt.deg) : null;
    $('paNextName').textContent = nx ? nx.name : 'End'; $('paNextSvg').innerHTML = nx ? nx.svg : '';
    if (st.on) stShow(i, cur, nxt, c, nx, pa.bpm);
    if (view === 'play' && !pa.track) { pl.barI = i; pl.barAt = performance.now(); }
    var prev = document.querySelector('#songMap .chip.now'); if (prev) prev.classList.remove('now');
    var chip = document.querySelector('#songMap .chip[data-b="' + cur.g + '"]'); if (chip) chip.classList.add('now');
  }
  function paStart(stage) {
    stopM(); stopScroll();
    var all = paBars(), whole = $('paFrom').value === 'all', si = whole ? 0 : parseInt($('paFrom').value, 10) || 0, loop = $('paLoop').checked;
    var list = whole ? all : all.filter(function (b) { return loop ? b.si === si : b.si >= si; });
    if (!list.length) return;
    pa.list = list; pa.loop = loop;
    var f = parseFloat($('paSpeed').value) || 1;
    pa.track = false; pa.bpm = Math.round(song.bpm * f); paUiStart(list, stage);
    var started = window.RiffLab.conduct({
      degs: list.map(function (b) { return b.deg; }), bpm: Math.round(song.bpm * f), time: song.time, key: state.key, loop: loop,
      onCount: function (n, of) { $('paBar').textContent = 'Count-in ' + n + ' of ' + of; if (st.on) $('stBar').textContent = 'Count-in ' + n + ' of ' + of; if (view === 'play') plShowBar(-1, 0, 'Count-in ' + n + ' of ' + of); },
      onBar: function (i) { paShow(i % list.length); },
      onEnd: paEnd
    });
    if (!started) { pa.on = false; paPaint(); }
  }
  /* ---------- follow your own recording: tap once per chord change, then Play along follows the track ---------- */
  var LAG = 0.12; /* people tap a little after they hear the change, so marks are pulled back by this many seconds */
  function marksGet() { var m = store.get(sk('marks'), []); if (!Array.isArray(m)) return []; return m.length && m.length !== paBars().length ? [] : m; }
  function marksSave(m) { store.set(sk('marks'), m); paTrackInfo(); if (pl) { pl.marks = plTimed(); pl.modeKey = ''; } }
  function marksCount() { return marksGet().filter(function (x) { return typeof x === 'number'; }).length; }
  function paTrackInfo() {
    if (!song) return;
    var id = song.id, src = store.get(btKey('src'), 'file'), n = paBars().length, have = marksCount();
    function paint(name) {
      if (id !== song.id) return;
      $('paTrackInfo').textContent = name ? 'Track: ' + name + '. ' + (have ? have + ' of ' + n + ' chords marked.' : 'No chord marks yet.') : 'No backing track for this song yet. Press Edit this song on the Play tab on the Play tab to add the recording.';
      $('paMark').disabled = !name || !n; $('paSync').disabled = !name || !n; $('paUseTrack').disabled = !name || !have; $('paUseTrack').checked = store.get(sk('usetrack'), true);
      $('paMarkClear').hidden = !have;
    }
    if (src === 'yt') paint(store.get(btKey('yt'), '') ? 'YouTube video' : null);
    else getTrack(id).then(function (t) { paint(t ? t.name : null); }).catch(function () { paint(null); });
  }
  function btEnsure() {
    return new Promise(function (res, rej) {
      if (bt.song === song.id && player()) { res(player()); return; }
      var id = song.id; btLoad(); var n = 0;
      var iv = setInterval(function () {
        var p = player();
        if (bt.song !== id || song.id !== id) { clearInterval(iv); rej(new Error('song')); }
        else if (p) { clearInterval(iv); res(p); }
        else if (++n > 66) { clearInterval(iv); rej(new Error('timeout')); }
      }, 150);
    });
  }
  function trackRate() { return parseFloat($('btRate').value) || 1; }
  var tk = { iv: 0, last: -1, t0: 0, endT: 0, started: false, since: 0, marks: [] };
  function tkStart(stage, fail) {
    var marks = marksGet(), all = paBars(), whole = $('paFrom').value === 'all', si = whole ? 0 : parseInt($('paFrom').value, 10) || 0, loop = $('paLoop').checked;
    var list = (whole ? all : all.filter(function (b) { return loop ? b.si === si : b.si >= si; })).filter(function (b) { return typeof marks[b.g] === 'number'; });
    if (!list.length) { if (fail) fail(); else toast('Time your track to the chords first.'); return; }
    stopM(); stopScroll();
    btEnsure().then(function (p) {
      pa.list = list; pa.loop = loop; pa.track = true; pa.bpm = 0;
      tk.marks = marks; tk.last = -1; tk.started = false; tk.since = Date.now(); tk.t0 = marks[list[0].g];
      var lastG = list[list.length - 1].g, nextMark = null, g;
      for (g = lastG + 1; g < marks.length; g++) if (typeof marks[g] === 'number') { nextMark = marks[g]; break; }
      tk.endT = loop && nextMark != null ? nextMark : 1e9;
      paUiStart(list, stage);
      p.seek(whole ? 0 : Math.max(0, tk.t0 - 4)); p.play();
      clearInterval(tk.iv); tk.iv = setInterval(tkTick, 80);
    }).catch(function () { if (fail) fail(); else toast('The track could not be loaded. Press Edit this song on the Play tab and choose the recording again.'); });
  }
  function tkTick() {
    var p = player(); if (!p) { tkEnd(false); return; }
    var t = p.time(), n = pa.list.length, j = -1, k;
    for (k = n - 1; k >= 0; k--) if (tk.marks[pa.list[k].g] <= t) { j = k; break; }
    if (p.playing()) tk.started = true;
    if (j !== tk.last) {
      tk.last = j;
      if (j >= 0) {
        var cur = pa.list[j], nx = pa.list[j + 1], dt = nx ? tk.marks[nx.g] - tk.marks[cur.g] : (j > 0 ? tk.marks[cur.g] - tk.marks[pa.list[j - 1].g] : 2);
        dt = Math.max(0.3, Math.min(12, dt)); st.beatMs = dt / trackRate() * 1000 / st.bars;
        pa.bpm = 60 * st.bars / (dt / trackRate());
        paShow(j);
      }
    }
    if (j < 0) {
      var left = Math.max(0, Math.ceil((tk.t0 - t) / trackRate()));
      var txt = left > 0 ? 'Starts in ' + left + 's' : '…';
      $('paBar').textContent = txt; if (st.on) $('stBar').textContent = txt;
    }
    if (pa.loop && t >= tk.endT) { p.seek(Math.max(0, tk.t0 - 0.05)); tk.last = -1; return; }
    /* only a real end stops the follow: a pause, buffering or a YouTube ad just holds it */
    if (!pa.loop && tk.started && p.ended() && Date.now() - tk.since > 2000) tkEnd(true);
  }
  function tkEnd(finished) {
    clearInterval(tk.iv); tk.iv = 0;
    var p = player(); if (p) { try { p.pause(); } catch (e) {} }
    paEnd(finished);
  }
  $('paUseTrack').addEventListener('change', function () { store.set(sk('usetrack'), this.checked); });
  /* one way in: follow your own track when it is marked and ticked, otherwise the app's own backing */
  function paBegin(stage) {
    if (!$('paUseTrack').disabled && $('paUseTrack').checked) tkStart(stage, function () { paStart(stage); }); else paStart(stage);
  }
  $('paMarkClear').addEventListener('click', function () { store.del(sk('marks')); paTrackInfo(); toast('Chord marks cleared for this song.'); });

  /* marking: the chart's chords are shown one at a time; tap as each one starts in the recording */
  var mk = { on: false, list: [], k: 0, marks: [], last: 0 };
  function mkPaint() {
    var cur = mk.list[mk.k], nx = mk.list[mk.k + 1];
    $('mkSec').textContent = (song.sections[cur.si] || {}).name || '';
    $('mkCount').textContent = 'Chord ' + (mk.k + 1) + ' of ' + mk.list.length;
    $('mkName').textContent = paShape(cur.deg).name; $('mkNext').textContent = nx ? paShape(nx.deg).name : 'End';
    $('mkUndo').disabled = mk.k === 0;
  }
  function mkStart() {
    var all = paBars(), whole = $('paFrom').value === 'all', si = whole ? 0 : parseInt($('paFrom').value, 10) || 0;
    var list = whole ? all : all.filter(function (b) { return b.si >= si; });
    if (!list.length) return;
    stopM(); stopScroll();
    btEnsure().then(function (p) {
      mk.on = true; mk.list = list; mk.k = 0; mk.marks = marksGet().slice(); mk.last = 0;
      var ex = mk.marks[list[0].g];
      p.seek(whole ? 0 : (typeof ex === 'number' ? Math.max(0, ex - 3) : p.time()));
      var r = parseFloat($('mkRate').value) || 1; p.rate(r); store.set(btKey('rate'), r); $('btRate').value = String(r);
      p.play(); $('markView').hidden = false; document.body.classList.add('pa-staged'); wakeOn(); mkPaint(); $('mkPlay').textContent = 'Pause';
    }).catch(function () { toast('The track could not be loaded. Press Edit this song on the Play tab and choose the recording again.'); });
  }
  function mkTap() {
    if (!mk.on) return;
    var p = player(); if (!p) return;
    var t = Math.max(0, p.time() - LAG * trackRate()), prev = mk.k > 0 ? mk.marks[mk.list[mk.k - 1].g] : -1;
    if (typeof prev === 'number' && t <= prev + 0.15) return;
    mk.marks[mk.list[mk.k].g] = t; mk.k++;
    if (mk.k >= mk.list.length) { mkFinish(); return; }
    mkPaint();
  }
  function mkSkip() {
    if (!mk.on) return;
    mk.marks[mk.list[mk.k].g] = null; mk.k++;
    if (mk.k >= mk.list.length) { mkFinish(); return; }
    mkPaint();
  }
  function mkUndo() {
    if (!mk.on || mk.k === 0) return;
    mk.k--; var g = mk.list[mk.k].g, prevT = null, q;
    mk.marks[g] = null;
    for (q = mk.k - 1; q >= 0; q--) if (typeof mk.marks[mk.list[q].g] === 'number') { prevT = mk.marks[mk.list[q].g]; break; }
    var p = player(); if (p && prevT != null) p.seek(Math.max(0, prevT - 1));
    mkPaint();
  }
  function mkFinish() {
    var p = player(); if (p) { try { p.pause(); } catch (e) {} }
    var m = mk.marks, lastT = -1, g, doneG = mk.k > 0 ? mk.list[mk.k - 1].g : -1;
    mk.list.slice(0, mk.k).forEach(function (b) { if (typeof m[b.g] === 'number' && m[b.g] > lastT) lastT = m[b.g]; });
    /* old marks after the part just redone are dropped if they now come out of order */
    for (g = doneG + 1; g < m.length; g++) if (typeof m[g] === 'number' && m[g] <= lastT) m[g] = null;
    var out = []; for (g = 0; g < paBars().length; g++) out.push(typeof m[g] === 'number' ? Math.round(m[g] * 100) / 100 : null);
    marksSave(out);
    mk.on = false; $('markView').hidden = true; document.body.classList.remove('pa-staged'); wakeOff();
    toast(marksCount() + ' of ' + out.length + ' chords marked.');
  }
  $('mkTap').addEventListener('pointerdown', function (e) { e.preventDefault(); mkTap(); });
  $('mkUndo').addEventListener('click', mkUndo);
  $('mkSkip').addEventListener('click', mkSkip);
  $('mkDone').addEventListener('click', mkFinish);
  $('mkPlay').addEventListener('click', function () { var p = player(); if (!p) return; if (p.playing()) { p.pause(); this.textContent = 'Play'; } else { p.play(); this.textContent = 'Pause'; } });
  $('mkRate').addEventListener('change', function () { var p = player(), r = parseFloat(this.value) || 1; if (p) p.rate(r); store.set(btKey('rate'), r); $('btRate').value = String(r); });
  $('paMark').addEventListener('click', mkStart);
  document.addEventListener('keydown', function (e) { if (mk.on && (e.key === ' ' || e.key === 'Enter') && e.target.tagName !== 'SELECT') { e.preventDefault(); mkTap(); } });
  /* ---------- sync to the beat: tap the beat, tap the first "1", and the app places every chord ---------- */
  var bs = { on: false, step: 1, taps: [], beat: 0, phase: 0, steady: false, per: 4, anchors: [], off: 0, marks: [], beats: [], raf: 0, sched: -1, lastT: -1, bars: [], secG: [], secB: [], lyr: [], flash: 0, auto: false, lrc: null, units: [], unit: -1, sheetKey: '' };
  function bsPerDefault() {
    var m = /^(\d+)\/(\d+)/.exec(song.time || ''), n = m ? +m[1] : 4, d = m ? +m[2] : 4;
    if (d === 8 && n % 3 === 0) n = n / 3;            // 6/8 is tapped in two, 12/8 in four
    return Math.max(1, Math.min(12, n));
  }
  function bsSections() {
    bs.bars = paBars(); bs.secG = []; bs.secB = []; bs.lyr = [];
    bs.bars.forEach(function (b) { if (bs.secG[b.si] == null) bs.secG[b.si] = b.g; bs.secB[b.si] = (bs.secB[b.si] || 0) + 1; });
    (song.sections || []).forEach(function (s, i) { if (bs.secB[i] == null) bs.secB[i] = 0; if (bs.secG[i] == null) bs.secG[i] = i ? bs.secG[i - 1] + bs.secB[i - 1] : 0; });
    /* line up where the singing starts: it is easy to hear, and an intro of a different length then does not matter */
    bs.startSi = 0;
    for (var q = 0; q < (song.sections || []).length; q++) if (bs.secG[q] != null && !/intro|solo|instrumental|interlude/i.test(song.sections[q].name)) { bs.startSi = q; break; }
    var text = store.get(sk('lyrics'), ''); if (!text.trim()) return;
    var d = document.createElement('div'); d.innerHTML = sheetHtml(text, 0, shapeKey());
    var lines = [].slice.call(d.children), heads = [], secs = song.sections || [], ptr = 0;
    lines.forEach(function (el, i) { if (el.classList.contains('head')) heads.push(i); });
    function first(a, b) {
      for (var k = a; k < b; k++) {
        var el = lines[k]; if (el.classList.contains('head') || el.classList.contains('cline')) continue;
        var c = el.cloneNode(true); [].slice.call(c.querySelectorAll('.ch')).forEach(function (x) { x.parentNode.removeChild(x); });
        var t = c.textContent.replace(/\s+/g, ' ').trim(); if (t) return t;
      }
      return '';
    }
    if (!heads.length) { bs.lyr[0] = first(0, lines.length); return; }
    secs.forEach(function (s, i) {
      var nm = stNorm(s.name), ty = (STYPE.exec(nm) || [])[1], num = (/\d+/.exec(nm) || [])[0], hit = -1;
      if (heads.length === secs.length) hit = i;
      else for (var j = ptr; j < heads.length; j++) {
        var hn = stNorm(lines[heads[j]].textContent), ht = (STYPE.exec(hn) || [])[1], hnum = (/\d+/.exec(hn) || [])[0];
        if (ty && ht === ty && (!num || !hnum || num === hnum)) { hit = j; break; }
      }
      if (hit >= 0) { ptr = hit + 1; bs.lyr[i] = first(heads[hit] + 1, hit + 1 < heads.length ? heads[hit + 1] : lines.length); }
    });
  }
  function bsSecName(si) { return ((song.sections || [])[si] || {}).name || ''; }
  function bsSecLine(si) { var t = bs.lyr[si]; return t ? '“' + (t.length > 60 ? t.slice(0, 58) + '…' : t) + '”' : ''; }
  /* step 1: the beat from the taps. Only a steady run of taps counts, so a stray tap or a pause starts it again */
  function bsTempo() {
    var T = bs.taps, n = T.length; bs.steady = false;
    if (n < 2) return;
    var run = [T[n - 1]], ref = T[n - 1] - T[n - 2];
    for (var i = n - 2; i >= 0 && run.length < 16; i--) {
      var iv = run[0] - T[i];
      if (iv < ref * 0.7 || iv > ref * 1.4) break;
      run.unshift(T[i]); ref = (run[run.length - 1] - run[0]) / (run.length - 1);
    }
    if (run.length < 2) return;
    /* straight line through the taps: the slope is the beat, the line also says where the beats fall */
    var m = run.length, sx = 0, sy = 0, sxx = 0, sxy = 0, k;
    for (k = 0; k < m; k++) { sx += k; sy += run[k]; sxx += k * k; sxy += k * run[k]; }
    var b = m > 2 ? (m * sxy - sx * sy) / (m * sxx - sx * sx) : run[1] - run[0], a = (sy - b * sx) / m;
    var err = 0; for (k = 0; k < m; k++) err += Math.abs(run[k] - (a + b * k));
    bs.beat = b; bs.phase = a; bs.steady = m >= 8 && err / m < b * 0.08 && b > 0.25 && b < 2;
  }
  /* the chord marks from the anchors: the first "1", then any section starts tapped while checking */
  function bsBuild() {
    var A = bs.anchors.slice().sort(function (x, y) { return x.g - y.g; }), bar = bs.beat * bs.per, n = bs.bars.length, out = [], g, i;
    if (!A.length) { bs.marks = []; bs.beats = []; return; }
    for (g = 0; g < n; g++) {
      var t;
      if (g <= A[0].g) t = A[0].t - (A[0].g - g) * bar;
      else {
        for (i = 0; i < A.length - 1 && A[i + 1].g < g; i++) {}
        if (i < A.length - 1) t = A[i].t + (A[i + 1].t - A[i].t) * (g - A[i].g) / (A[i + 1].g - A[i].g);
        else {
          var last = A[A.length - 1], prev = A[A.length - 2], slope = prev && last.g - prev.g >= 8 ? (last.t - prev.t) / (last.g - prev.g) : bar;
          t = last.t + (g - last.g) * slope;
        }
      }
      out.push(t + bs.off);
    }
    bs.marks = out; bs.beats = [];
    for (g = 0; g < n; g++) {
      var t1 = out[g], t2 = g + 1 < n ? out[g + 1] : out[g] + bar;
      for (i = 0; i < bs.per; i++) bs.beats.push({ t: t1 + (t2 - t1) * i / bs.per, one: i === 0, g: g, i: i });
    }
  }
  function bsDots(on, strongFirst) {
    var d = $('bsDots'); if (d.children.length !== bs.per) d.innerHTML = new Array(bs.per + 1).join('<i></i>');
    for (var i = 0; i < d.children.length; i++) d.children[i].className = (i === on ? 'on' : '') + (strongFirst && i === 0 ? ' one' : '');
  }
  /* ---------- automatic timing from synced lyrics (LRCLIB, a free lyrics service with each line's time) ---------- */
  function lrcParse(txt) {
    var out = [];
    String(txt || '').split(/\r?\n/).forEach(function (l) {
      var m = /^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/.exec(l.trim());
      if (m && m[3].trim()) out.push({ t: +m[1] * 60 + +m[2], x: m[3].trim() });
    });
    return out.sort(function (a, b) { return a.t - b.t; });
  }
  function lrcFind(dur) {
    function get(q) {
      var ctl = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ctl) ctl.abort(); }, 9000);
      return fetch('https://lrclib.net/api/search?' + q, ctl ? { signal: ctl.signal } : {}).then(function (r) { clearTimeout(tm); return r.ok ? r.json() : []; });
    }
    var t = encodeURIComponent(song.title || song.short || ''), a = encodeURIComponent(song.artist || '');
    return get('track_name=' + t + '&artist_name=' + a).then(function (list) {
      return list && list.some(function (r) { return r.syncedLyrics; }) ? list : get('q=' + t + '%20' + a);
    }).then(function (list) {
      var c = (list || []).filter(function (r) { return r.syncedLyrics && lrcParse(r.syncedLyrics).length > 3; });
      if (!c.length) return null;
      /* the version whose length matches the track best */
      if (dur > 0) c.sort(function (x, y) { return Math.abs(x.duration - dur) - Math.abs(y.duration - dur); });
      var r = c[0];
      return { lines: lrcParse(r.syncedLyrics), dur: r.duration || 0, album: r.albumName || '', diff: dur > 0 && r.duration ? r.duration - dur : 0 };
    });
  }
  /* bar length and bar positions from the line times: the first sung line starts the first sung section,
     the last line falls inside the last sung section, and most lines start on a bar */
  function lrcGrid(L) {
    var secs = song.sections || [], sung = [];
    secs.forEach(function (s, i) { if (bs.secB[i] > 0 && !/intro|solo|instrumental|interlude|outro|break|riff/i.test(s.name)) sung.push(i); });
    if (!sung.length || L.length < 4) return null;
    var s0 = sung[0], s1 = sung[sung.length - 1], g0 = bs.secG[s0];
    var hi = bs.secG[s1] + bs.secB[s1] - g0, lo = Math.max(1, bs.secG[s1] - g0);
    var t0 = L[0].t, span = L[L.length - 1].t - t0; if (span <= 0) return null;
    var minP = Math.max(span / hi, bs.per * 60 / 220), maxP = Math.min(span / lo, bs.per * 60 / 40);
    if (minP > maxP) return null;
    var chartP = bs.per * 60 / (song.bpm || 100), best = null, n0 = bs.bars.length;
    function kindOf(si) { var nm = stNorm(secs[si].name); return (STYPE.exec(nm) || [])[1] || nm; }
    var K = kindOf(s0), TAU = Math.PI * 2;
    /* the right tempo puts the verse lines on the bar and every other kind of section at a steady distance from it */
    for (var P = minP; P <= maxP; P += 0.002) {
      var acc = {}, sc = 0;
      for (var i = 0; i < L.length; i++) {
        var x = (L[i].t - t0) / P, k = Math.max(0, Math.ceil(x - 0.55)), g = Math.min(n0 - 1, g0 + k), kd = kindOf(bs.bars[g].si), ang = TAU * (x - k);
        var c = acc[kd] || (acc[kd] = { c: 0, s: 0 }); c.c += Math.cos(ang); c.s += Math.sin(ang);
      }
      Object.keys(acc).forEach(function (kd) { sc += kd === K ? acc[kd].c : Math.sqrt(acc[kd].c * acc[kd].c + acc[kd].s * acc[kd].s); });
      sc -= 2 * Math.abs(Math.log(P / chartP));
      if (!best || sc > best.sc) best = { P: P, sc: sc };
    }
    /* refine the tempo with a straight line through the verse lines that sit on a bar */
    var a = t0, n = n0, it;
    P = best.P;
    for (it = 0; it < 3; it++) {
      var V = [];
      L.forEach(function (l) { var x = (l.t - a) / P, k = Math.round(x); if (k >= 0 && g0 + k < n && kindOf(bs.bars[g0 + k].si) === K && Math.abs(x - k) < 0.2) V.push({ k: k, t: l.t }); });
      if (V.length < 3) break;
      var m = V.length, sx = 0, sy = 0, sxx = 0, sxy = 0;
      V.forEach(function (q) { sx += q.k; sy += q.t; sxx += q.k * q.k; sxy += q.k * q.t; });
      var den = m * sxx - sx * sx; if (!den) break;
      P = (m * sxy - sx * sy) / den; a = (sy - P * sx) / m;
    }
    /* Each kind of section can come in a little ahead of the bar (a chorus sung as a pickup). Measure that,
       use it to put every line on its bar, and repeat until it settles. */
    var off = {}, Q = L.map(function (l) { var x = (l.t - a) / P, k = Math.max(0, Math.ceil(x - 0.55)); return { t: l.t, x: x, kd: kindOf(bs.bars[Math.min(n - 1, g0 + k)].si) }; });
    function assign() {
      Q.forEach(function (q) {
        var o = q.kd === K ? 0 : (off[q.kd] || 0), k = Math.max(0, Math.round(q.x - o));
        q.k = k; q.g = Math.min(n - 1, g0 + k); q.si = bs.bars[q.g].si; q.kd = kindOf(q.si); q.res = q.x - k;
      });
    }
    function drift(t) {
      var b = null;
      secs.forEach(function (sec, si) {
        if (kindOf(si) !== K) return;
        var r = Q.filter(function (q) { return q.si === si; }); if (!r.length) return;
        var d = r.reduce(function (x, q) { return x + q.res; }, 0) / r.length;
        if (!b || Math.abs(r[0].t - t) < Math.abs(b.t - t)) b = { t: r[0].t, d: d };
      });
      return b ? b.d : 0;
    }
    for (it = 0; it < 4; it++) {
      assign();
      var acc = {};
      Q.forEach(function (q) { if (q.kd === K) return; var v = acc[q.kd] || (acc[q.kd] = { c: 0, s: 0 }), ang = TAU * (q.res - drift(q.t)); v.c += Math.cos(ang); v.s += Math.sin(ang); });
      Object.keys(acc).forEach(function (kd) { off[kd] = Math.atan2(acc[kd].s, acc[kd].c) / TAU; });
    }
    assign();
    /* Refuse a fit that only half works, rather than time the song wrongly: the tempo must be near the chart's,
       and most lines must sit on their bar. A chart that does not follow the recording fails here. */
    if (Math.abs(Math.log(P / chartP)) > Math.log(1.25)) return null;
    var good = Q.filter(function (q) { var o = q.kd === K ? 0 : (off[q.kd] || 0), r = q.res - o - drift(q.t); return Math.abs(r - Math.round(r)) < 0.3; }).length;
    if (good < 0.6 * Q.length) return null;
    /* each section starts where its own lines say, less that early entry, so a band that drifts is followed */
    var A = [];
    secs.forEach(function (sec, si) {
      var r = Q.filter(function (q) { return q.si === si; }); if (!r.length) return;
      var o = kindOf(si) === K ? 0 : (off[kindOf(si)] || 0), gs = bs.secG[si];
      var est = r.map(function (q) { return q.t - o * P - (q.g - gs) * P; }).sort(function (x, y) { return x - y; }), h = est.length >> 1;
      A.push({ g: gs, t: est.length % 2 ? est[h] : (est[h - 1] + est[h]) / 2 });
    });
    if (!A.length) A.push({ g: g0, t: a });
    return { P: P, anchors: A, startSi: s0, lineG: Q.map(function (q) { return q.g; }), early: function (si) { return kindOf(si) === K ? 0 : (off[kindOf(si)] || 0) * P; } };
  }
  /* A second opinion that needs no steady beat: find the line each sung section starts on, so that the gaps between
     those lines best match the bars between the sections. Slow ballads with loose phrasing and songs that speed up
     (where the bar grid above can slip a bar or two) are caught here. */
  function lrcSecs(L) {
    var secs = song.sections || [], S = [], n = L.length;
    secs.forEach(function (sc, i) { if (bs.secB[i] > 0 && !/intro|solo|instrumental|interlude|outro|break|riff/i.test(sc.name)) S.push(i); });
    if (S.length < 2 || n < S.length) return null;
    var chartP = bs.per * 60 / (song.bpm || 100), best = null;
    /* bars from one section to another, in the song's own bars: a section marked with its own tempo (a song that
       speeds up) counts its bars shorter or longer */
    function span(a, b) { var x = 0; for (var k = a; k < b; k++) x += bs.secB[k] * (song.bpm || 100) / (secs[k].bpm || song.bpm || 100); return x; }
    for (var P = chartP * 0.8; P <= chartP * 1.25; P *= 1.003) {
      var cost = [], from = [], s, i, j;
      cost[0] = []; for (j = 0; j < n; j++) cost[0][j] = 0.3 * j;
      for (s = 1; s < S.length; s++) {
        cost[s] = []; from[s] = [];
        var bars = span(S[s - 1], S[s]), exp = bars * P, tol = P * (1 + 0.04 * bars);
        for (j = s; j < n; j++) {
          var b = Infinity, bi = -1;
          for (i = s - 1; i < j; i++) {
            if (cost[s - 1][i] === Infinity) continue;
            var dv = Math.min(2, Math.abs(L[j].t - L[i].t - exp) / tol), c = cost[s - 1][i] + dv * dv;
            if (c < b) { b = c; bi = i; }
          }
          cost[s][j] = b; from[s][j] = bi;
        }
        for (j = 0; j < s; j++) cost[s][j] = Infinity;
      }
      var last = S.length - 1, bj = -1, bc = Infinity;
      for (j = 0; j < n; j++) if (cost[last][j] < bc) { bc = cost[last][j]; bj = j; }
      if (bj < 0) continue;
      var tot = bc + 3 * Math.abs(Math.log(P / chartP));
      if (!best || tot < best.tot) {
        var js = [bj]; for (s = last; s > 0; s--) js.unshift(from[s][js[0]]);
        best = { tot: tot, P: P, js: js };
      }
    }
    if (!best) return null;
    var starts = best.js.map(function (j, k) { return { si: S[k], j: j, t: L[j].t }; }), fine = 0;
    for (var k = 1; k < starts.length; k++) {
      var bars = span(starts[k - 1].si, starts[k].si);
      if (Math.abs(starts[k].t - starts[k - 1].t - bars * best.P) < best.P * (1 + 0.04 * bars)) fine++;
    }
    return { P: best.P, starts: starts, ok: fine >= 0.7 * (starts.length - 1) };
  }
  function lrcFit(L) {
    var g = lrcGrid(L), d = lrcSecs(L);
    if (!d) return g;
    if (!g) {
      if (!d.ok) return null;
      return { P: d.P, anchors: d.starts.map(function (x) { return { g: bs.secG[x.si], t: x.t }; }), startSi: d.starts[0].si, lineG: L.map(function () { return null; }) };
    }
    /* keep the bar grid's anchor wherever it agrees with the section's first line; where it slipped, trust the line */
    d.starts.forEach(function (x, k) {
      var gs = bs.secG[x.si], want = x.t - g.early(x.si), a = null;
      g.anchors.forEach(function (q) { if (q.g === gs) a = q; });
      if (a && Math.abs(a.t - want) <= 0.75 * g.P) return;
      if (a) a.t = want; else g.anchors.push({ g: gs, t: want });
      var j1 = k + 1 < d.starts.length ? d.starts[k + 1].j : L.length;
      for (var j = x.j; j < j1; j++) g.lineG[j] = null;
    });
    /* when the section starts agree with each other, an anchor in a section nobody sings in can only come from a
       line the bar grid put in the wrong place */
    if (d.ok) g.anchors = g.anchors.filter(function (q) { return d.starts.some(function (x) { return bs.secG[x.si] === q.g; }); });
    g.anchors.sort(function (p, q) { return p.g - q.g; });
    /* an anchor out of order with its neighbours would fold the timing back on itself */
    g.anchors = g.anchors.filter(function (q, i, A) { return !i || q.t > A[i - 1].t; });
    return g;
  }
  /* the lyrics as a sheet with a heading for every section and the chord each line starts on */
  function lrcLyrics() {
    var L = bs.lrc ? bs.lrc.lines : [], secs = song.sections || [], bar = bs.beat * bs.per, M = bs.marks, out = [], at = {};
    L.forEach(function (l, i) {
      var g = bs.lrcG && bs.lrcG[i] != null ? bs.lrcG[i] : -1;
      if (g < 0) { for (var q = 0; q < M.length; q++) if (M[q] != null && M[q] >= l.t - 0.45 * bar) { g = q; break; } }
      if (g < 0) g = M.length - 1; (at[g] = at[g] || []).push(l.x);
    });
    secs.forEach(function (s, si) {
      var a = bs.secG[si], b = a + bs.secB[si], has = false;
      out.push('[' + s.name + ']');
      for (var g = a; g < b; g++) if (at[g]) at[g].forEach(function (x, j) { out.push((j ? '' : '[' + paShape(bs.bars[g].deg).name + ']') + x); has = true; });
      if (!has && s.lines && s.lines[0]) out.push(s.lines[0].map(function (d) { return paShape(d).name; }).join('   '));
      out.push('');
    });
    return out.join('\n');
  }
  /* what the sync screen shows to read along: your lyrics, else the timed lyrics, else the chord chart */
  function bsSheet() {
    var saved = store.get(sk('lyrics'), ''), text = saved, semis = 0;
    if (saved.trim()) { var lk = store.get(sk('lyrKey'), song.lyricsKey != null ? song.lyricsKey : song.key); semis = ((shapeKey() - lk) % 12 + 12) % 12; }
    else if (bs.lrc && bs.marks.length) text = lrcLyrics();
    else text = (song.sections || []).map(function (s) { return '[' + s.name + ']\n' + (s.lines || []).map(function (l) { return l.map(function (d) { return paShape(d).name; }).join('   '); }).join('\n'); }).join('\n\n');
    var key = (bs.lrc ? 1 : 0) + '|' + text.length + '|' + bs.marks.length;
    if (key === bs.sheetKey) return; bs.sheetKey = key;
    $('bsSheet').innerHTML = '<div class="sheet" id="bsSheetIn">' + sheetHtml(text, semis, shapeKey()) + '</div>';
    var r = lyrMap($('bsSheetIn'), bs.secG, bs.secB, bs.bars.length); bs.units = r.units; bs.unit = -1;
  }
  function bsFollow(pos) {
    var u = -1; for (var i = bs.units.length - 1; i >= 0; i--) if (bs.units[i].at <= pos + 0.001) { u = i; break; }
    if (u === bs.unit) return;
    if (bs.units[bs.unit]) bs.units[bs.unit].els.forEach(function (e) { e.classList.remove('now'); });
    bs.unit = u; var cur = bs.units[u]; if (!cur) return;
    cur.els.forEach(function (e) { e.classList.add('now'); });
    var box = $('bsSheet'), top = Math.max(0, cur.els[0].offsetTop - box.clientHeight * 0.3);
    try { box.scrollTo({ top: top, behavior: 'smooth' }); } catch (e) { box.scrollTop = top; }
  }
  /* Lines the timing puts where nobody sings (an intro, a solo) or past the end of the chart. A chart that is a
     shortened summary of the song runs out of bars or pushes lines into its solos, so it shows up here. */
  function lrcStray(L) {
    var M = bs.marks, secs = song.sections || [], bar = bs.beat * bs.per, n = 0;
    L.forEach(function (l) {
      var g = -1;
      for (var q = 0; q < M.length; q++) if (M[q] != null && M[q] <= l.t + 0.5 * bar) g = q;
      var last = M.length - 1;
      if (g < 0 || l.t > M[last] + 1.5 * bar || /intro|solo|instrumental|interlude|outro|break|riff/i.test(secs[bs.bars[g].si].name)) n++;
    });
    return n;
  }
  function bsAuto(p) {
    bs.step = 0; bsPaint();
    lrcFind(p.dur()).then(function (f) {
      if (!bs.on) return;
      if (!f) throw new Error('none');
      var fit = lrcFit(f.lines);
      if (!fit) throw new Error('nofit');
      bs.lrc = f; bs.lrcG = fit.lineG; bs.auto = true; bs.beat = fit.P / bs.per; bs.anchors = fit.anchors; bs.startSi = fit.startSi; bs.off = 0;
      bsBuild();
      if (lrcStray(f.lines) > 0.12 * f.lines.length) { bs.auto = false; bs.lrc = null; bs.anchors = []; throw new Error('nofit'); }
      bs.sheetKey = ''; bsSheet(); bs.sched = -1; bs.step = 3; bsPaint();
      p.seek(Math.max(0, f.lines[0].t - 8)); p.play(); $('bsPlay').textContent = 'Pause';
    }).catch(function (e) {
      if (!bs.on) return;
      bs.auto = false; bs.lrc = null; bs.step = 1; bs.sheetKey = ''; bsSheet(); bsPaint();
      toast(e && e.message === 'nofit'
        ? 'Timed lyrics were found, but this song\'s chart does not follow that recording closely enough to time it safely, so tap the beat instead.'
        : 'No timed lyrics were found for this song (or you are offline), so tap the beat instead.');
      p.seek(0); p.play(); $('bsPlay').textContent = 'Pause';
    });
  }
  function bsPaint() {
    var s = bs.step, tap = $('bsTap');
    $('bsStep').textContent = s === 0 ? 'Timing your track' : bs.auto ? 'Auto-timed' : 'Step ' + s + ' of 3';
    $('beatView').classList.toggle('bs-auto', s === 3 && bs.auto);
    $('bsBack').hidden = s <= 1 || bs.auto; $('bsNextBtn').hidden = s !== 1; $('bsDone').hidden = s !== 3;
    $('bsManual').hidden = !(s === 3 && bs.auto); tap.hidden = s === 0;
    $('bsSrc').hidden = !(s === 3 && bs.auto && bs.lrc);
    if (bs.lrc) $('bsSrc').textContent = 'Line times from LRCLIB' + (bs.lrc.album ? ' (' + bs.lrc.album + ', ' + fmtDur(bs.lrc.dur) + ')' : '') + '.' + (Math.abs(bs.lrc.diff) > 3 ? ' That version is ' + Math.round(Math.abs(bs.lrc.diff)) + ' s ' + (bs.lrc.diff > 0 ? 'longer' : 'shorter') + ' than your track, so check the timing closely.' : '');
    if (s === 0) {
      $('bsSub').textContent = 'Looking up timed lyrics';
      $('bsHelp').textContent = 'Looking up this song on LRCLIB, a free lyrics service that has the time each line is sung. Only the song title and artist are sent.';
      $('bsBig').textContent = '…'; $('bsNext').textContent = ''; $('bsLyr').textContent = '';
      return;
    }
    $('bsEarly').hidden = $('bsLate').hidden = s !== 3; $('bsUndo').hidden = !(s === 3 && bs.lineups > 0);
    $('bsPer').disabled = s === 3;
    if (s === 1) {
      $('bsSub').textContent = 'Find the beat';
      $('bsHelp').textContent = 'Tap along with the beat, the way you would tap your foot. Keep going until it says steady (about 8 taps). Any part of the song works.';
      $('bsBig').textContent = bs.taps.length > 1 && bs.beat ? Math.round(60 / bs.beat) + ' BPM' : 'Tap the beat';
      $('bsNext').textContent = bs.steady ? 'Steady. Press Next.' : (bs.taps.length ? bs.taps.length + ' taps' : '');
      $('bsNextBtn').disabled = !bs.steady; tap.textContent = 'TAP';
      $('bsLyr').textContent = '';
    } else if (s === 2) {
      $('bsSub').textContent = Math.round(60 / bs.beat) + ' BPM · ' + bs.per + ' beats to a chord';
      var s0 = bs.startSi, b0 = bs.bars[bs.secG[s0]];
      $('bsHelp').textContent = 'The click now follows the beat you tapped. When ' + (bsSecName(s0) || 'the song') + ' starts, tap once on the first beat of its first chord. Use Back 10 s if it has already gone by.';
      $('bsBig').textContent = b0 ? paShape(b0.deg).name : '–';
      $('bsNext').textContent = 'first chord of ' + (bsSecName(s0) || 'the song');
      $('bsLyr').textContent = bsSecLine(s0) ? bsSecName(s0) + ': ' + bsSecLine(s0) : '';
      tap.textContent = 'TAP ON THE 1';
    } else {
      $('bsSub').textContent = bs.auto ? Math.round(60 / bs.beat) + ' BPM · listen and check' : 'Listen and check';
      $('bsHelp').textContent = bs.auto
        ? 'Every chord is placed from the lyric timings. Watch the words: the line being sung should light up as you hear it. If it lights up early, press Later; if late, press Earlier. Then Save.'
        : 'Every chord is placed. Each time the dots start over, the chord changes. If the click drifts away from the band, tap when the next section starts and it lines up again from there.';
      tap.textContent = bs.auto ? 'Off at a section? Tap right when it starts' : 'TAP WHEN THE NEXT SECTION STARTS';
      $('bsOff').textContent = bs.off ? (bs.off > 0 ? '+' : '') + bs.off.toFixed(2) + ' s' : '';
    }
  }
  function bsStart() {
    if (!song || !paBars().length) return;
    stopM(); stopScroll(); if (pa.on) paStop();
    btEnsure().then(function (p) {
      bsSections();
      bs.on = true; bs.step = 1; bs.taps = []; bs.beat = 0; bs.steady = false; bs.anchors = []; bs.off = 0; bs.marks = []; bs.beats = []; bs.sched = -1; bs.lastT = -1;
      bs.per = store.get(sk('bsPer'), bsPerDefault());
      $('bsPer').value = String(bs.per);
      var r = parseFloat($('bsRate').value) || 1; p.rate(r); getCtx();
      bs.auto = false; bs.lrc = null; bs.lrcG = null; bs.lineups = 0; bs.sheetKey = ''; bs.units = []; bs.unit = -1;
      $('beatView').hidden = false; document.body.classList.add('pa-staged'); wakeOn(); $('bsPlay').textContent = 'Play';
      bsDots(-1, false); bsSheet();
      cancelAnimationFrame(bs.raf); bs.raf = requestAnimationFrame(bsFrame);
      bsAuto(p);
    }).catch(function () { toast('The track could not be loaded. Press Edit this song on the Play tab and choose the recording again.'); });
  }
  function bsClose(save) {
    var p = player(); if (p) { try { p.pause(); } catch (e) {} }
    cancelAnimationFrame(bs.raf); bs.on = false; $('beatView').hidden = true; document.body.classList.remove('pa-staged'); wakeOff();
    if (save && bs.marks.length) {
      marksSave(bs.marks.map(function (t) { return t >= 0 ? Math.round(t * 100) / 100 : null; }));
      store.set(sk('usetrack'), true); $('paUseTrack').checked = true;
      var addLyr = bs.auto && bs.lrc && !store.get(sk('lyrics'), '').trim();
      if (addLyr) { store.set(sk('lyrics'), lrcLyrics()); store.set(sk('lyrKey'), shapeKey()); if (view === 'chart') renderLyricsView(); }
      if (view === 'play') plRender();
      toast('Your track is timed to the chords' + (addLyr ? ', and the lyrics are saved with their chords' : '') + '. Press Play to play along.');
    }
  }
  function bsTap() {
    if (!bs.on) return;
    var p = player(); if (!p) return;
    var t = p.time();
    if (bs.step === 1) {
      if (bs.taps.length && t < bs.taps[bs.taps.length - 1]) bs.taps = [];      // the track went back
      bs.taps.push(t); if (bs.taps.length > 40) bs.taps.shift();
      bsTempo(); bs.flash = performance.now(); bsPaint();
    } else if (bs.step === 2) {
      var k = Math.round((t - bs.phase) / bs.beat), one = bs.phase + k * bs.beat;   // snap to the nearest beat of the click
      bs.anchors = [{ g: bs.secG[bs.startSi] || 0, t: one }]; bs.off = 0; bsBuild(); bs.sched = -1;
      bs.step = 3; bsPaint();
    } else {
      /* a section start: the one whose start, as placed now, is nearest the tap */
      var best = -1, dist = 1e9;
      bs.secG.forEach(function (g, si) { if (g == null || si <= bs.startSi) return; var dd = Math.abs(bs.marks[g] - t); if (dd < dist) { dist = dd; best = si; } });
      if (best < 0 || dist > bs.beat * bs.per * 4) { toast('Tap right when a new section starts.'); return; }
      var g0 = bs.secG[best];
      bs.anchors = bs.anchors.filter(function (a) { return a.g !== g0; }); bs.anchors.push({ g: g0, t: t - bs.off });
      bs.lineups = (bs.lineups || 0) + 1; bsBuild(); bs.sched = -1; bsPaint(); toast('Lined up at ' + bsSecName(best) + '.');
    }
  }
  /* the click and the dots, scheduled from the track's own playing time */
  function bsFrame() {
    if (!bs.on) return;
    bs.raf = requestAnimationFrame(bsFrame);
    var p = player(); if (!p) return;
    var t = p.time(), r = parseFloat($('bsRate').value) || 1, playing = p.playing(), c = ctx;
    if (bs.lastT >= 0 && (t < bs.lastT - 0.05 || t > bs.lastT + 1.5)) bs.sched = -1;   // a seek
    bs.lastT = t;
    if (bs.step === 0) return;
    if (bs.step === 1) {
      var lit = performance.now() - bs.flash < 120 ? 0 : -1; bsDots(lit, false); return;
    }
    var list = [];
    if (bs.step === 2) {
      var k0 = Math.floor((t - bs.phase) / bs.beat);
      for (var q = k0; q <= k0 + 2; q++) list.push({ t: bs.phase + q * bs.beat, k: q, one: false });
      var cur = Math.floor((t - bs.phase) / bs.beat); bsDots(((cur % bs.per) + bs.per) % bs.per, false);
      if (playing && $('bsClick').checked && c) list.forEach(function (b) {
        if (b.k > bs.sched && b.t >= t && b.t - t < 0.12 * r) { if (bs.sched === -1 && b.t - t > 0.11 * r) return; clickAt(c.currentTime + (b.t - t) / r, false); bs.sched = b.k; }
      });
      return;
    }
    /* step 3: the chord now, the next one, and the next section to listen for */
    var B = bs.beats, i = 0; while (i < B.length && B[i].t <= t) i++;
    var now = B[i - 1], bar = now ? now.g : -1;
    bsDots(now ? now.i : -1, true);
    if (bar >= 0) { var m0 = bs.marks[bar], m1 = bs.marks[bar + 1]; bsFollow(bar + (m1 > m0 ? Math.min(0.999, (t - m0) / (m1 - m0)) : 0)); } else bsFollow(-1);
    var cb = bs.bars[Math.max(0, bar)], nb = bs.bars[bar + 1];
    $('bsBig').textContent = bar >= 0 && cb ? paShape(cb.deg).name : (bs.bars[0] ? paShape(bs.bars[0].deg).name : '–');
    $('bsNext').textContent = bar < 0 ? 'starts soon' : nb ? 'then ' + paShape(nb.deg).name : 'end';
    var nsi = -1; bs.secG.forEach(function (g, si) { if (nsi < 0 && g != null && g > bar) nsi = si; });
    var here = bar >= 0 ? bsSecName(bs.bars[bar].si) : '';
    $('bsLyr').textContent = (here ? 'Now: ' + here + '. ' : '') + (nsi >= 0 ? 'Next: ' + bsSecName(nsi) + (bsSecLine(nsi) ? ' ' + bsSecLine(nsi) : '') : '');
    if (playing && $('bsClick').checked && c) for (var j = i; j < B.length && B[j].t - t < 0.12 * r; j++) {
      if (j > bs.sched) { if (!(bs.sched === -1 && B[j].t - t > 0.11 * r)) clickAt(c.currentTime + (B[j].t - t) / r, B[j].one); bs.sched = j; }
    }
  }
  $('bsTap').addEventListener('pointerdown', function (e) { e.preventDefault(); bsTap(); });
  $('bsNextBtn').addEventListener('click', function () { if (!bs.steady) return; bs.step = 2; bs.sched = -1; bsPaint(); });
  $('bsBack').addEventListener('click', function () {
    if (bs.step === 3) { bs.step = 2; bs.anchors = []; bs.marks = []; bs.beats = []; }
    else if (bs.step === 2) { bs.step = 1; bs.taps = []; bs.beat = 0; bs.steady = false; }
    bs.sched = -1; bsPaint();
  });
  $('bsRew').addEventListener('click', function () { var p = player(); if (p) { p.seek(Math.max(0, p.time() - 10)); bs.sched = -1; } });
  $('bsPlay').addEventListener('click', function () { var p = player(); if (!p) return; if (p.playing()) { p.pause(); this.textContent = 'Play'; } else { p.play(); this.textContent = 'Pause'; bs.sched = -1; } });
  $('bsRate').addEventListener('change', function () { var p = player(), r = parseFloat(this.value) || 1; if (p) p.rate(r); bs.sched = -1; });
  $('bsPer').addEventListener('change', function () { bs.per = parseInt(this.value, 10) || 4; store.set(sk('bsPer'), bs.per); bsPaint(); });
  $('bsEarly').addEventListener('click', function () { bs.off = Math.round((bs.off - 0.1) * 100) / 100; bsBuild(); bs.sched = -1; bsPaint(); });
  $('bsLate').addEventListener('click', function () { bs.off = Math.round((bs.off + 0.1) * 100) / 100; bsBuild(); bs.sched = -1; bsPaint(); });
  $('bsUndo').addEventListener('click', function () { if (bs.lineups > 0 && bs.anchors.length > 1) { bs.lineups--; bs.anchors.pop(); bsBuild(); bs.sched = -1; bsPaint(); } });
  $('bsManual').addEventListener('click', function () {
    var p = player(); bs.auto = false; bs.lrc = null; bs.step = 1; bs.taps = []; bs.beat = 0; bs.steady = false; bs.anchors = []; bs.marks = []; bs.beats = []; bs.off = 0; bs.sched = -1;
    bsSections(); bs.sheetKey = ''; bsSheet(); bsPaint(); if (p) { p.seek(0); p.play(); $('bsPlay').textContent = 'Pause'; }
  });
  $('bsCancel').addEventListener('click', function () { bsClose(false); });
  $('bsDone').addEventListener('click', function () { bsClose(true); });
  $('paSync').addEventListener('click', bsStart);
  document.addEventListener('keydown', function (e) {
    if (!bs.on) return;
    if ((e.key === ' ' || e.key === 'Enter') && e.target.tagName !== 'SELECT' && e.target.tagName !== 'BUTTON') { e.preventDefault(); bsTap(); }
    else if (e.key === 'Escape') bsClose(false);
  });
  $('paGo').addEventListener('click', function () { pa.on ? paStop() : paBegin(false); });
  $('paStageBtn').addEventListener('click', function () { if (pa.on) { if (!st.on) stShowView(); } else paBegin(true); });
  $('stStop').addEventListener('click', function () { if (pa.on) paStop(); else stHide(); });
  $('stNextSong').addEventListener('click', stGoNext);
  $('stAuto').addEventListener('click', function () { st.autoNext = !st.autoNext; store.set('stAuto', st.autoNext); $('stAuto').setAttribute('aria-pressed', st.autoNext ? 'true' : 'false'); if (!st.autoNext) clearTimeout(st.auto); else if (st.keep && setNeighbour(1)) st.auto = setTimeout(stGoNext, 3000); });
  $('stFol').addEventListener('click', function () { st.fol = !st.fol; stPaintFol(); if (st.fol) { var k = Math.max(0, $('stBar').textContent.indexOf('Bar') === 0 ? parseInt($('stBar').textContent.slice(4), 10) - 1 : 0); stScrollTo(k); } });
  $('stLyr').addEventListener('pointerdown', function () { if (st.fol) { st.fol = false; stPaintFol(); } });
  $('stLyr').addEventListener('wheel', function () { if (st.fol) { st.fol = false; stPaintFol(); } }, { passive: true });
  $('stBig').addEventListener('click', function () { st.size = Math.min(48, st.size + 3); store.set('stSize', st.size); stFont(); st.anchors = null; });
  $('stSmall').addEventListener('click', function () { st.size = Math.max(16, st.size - 3); store.set('stSize', st.size); stFont(); st.anchors = null; });
  $('stChordsBtn').addEventListener('click', function () { st.chords = !st.chords; store.set('stChords', st.chords); $('stChordsBtn').setAttribute('aria-pressed', st.chords ? 'true' : 'false'); if ($('stSheet')) $('stSheet').classList.toggle('nochords', !st.chords); st.anchors = null; });
  document.addEventListener('keydown', function (e) { if (st.on && e.key === 'Escape') paStop(); });
  function paLoopLabel() { $('paLoopTxt').textContent = $('paFrom').value === 'all' ? ' Loop the whole song' : ' Loop just this section'; }
  $('paFrom').addEventListener('change', paLoopLabel);



  /* ---------- add a song from a pasted chart: find the chords, guess the key, write them as numbers ---------- */
  var DEG_NAMES = ['I', 'bII', 'II', 'bIII', 'III', 'IV', 'bV', 'V', 'bVI', 'VI', 'bVII', 'VII'];
  var MAJOR_SCALE = { 0: 'M', 2: 'm', 4: 'm', 5: 'M', 7: 'M', 9: 'm', 11: 'dim' }, MINOR_SCALE = { 0: 'm', 2: 'dim', 3: 'M', 5: 'm', 7: 'm', 8: 'M', 10: 'M' };
  var pcParsed = null;
  function chordTriad(q) { return /^(dim|°)/.test(q) ? 'dim' : /^(min|m(?!aj))/.test(q) ? 'm' : 'M'; }
  function chartKeys(chords) {
    var out = [], t, minor;
    for (t = 0; t < 12; t++) for (minor = 0; minor < 2; minor++) {
      var scale = minor ? MINOR_SCALE : MAJOR_SCALE, score = 0;
      chords.forEach(function (c, i) {
        var off = (c.pc - t + 12) % 12, want = scale[off], tri = chordTriad(c.q);
        if (want === tri) score += 1; else if (want !== undefined) score += 0.25;
        else if (minor && off === 7 && tri === 'M') score += 0.8;
        if (off === 0 && tri === (minor ? 'm' : 'M')) score += 0.15;
      });
      if (chords.length) {
        var f = chords[0], l = chords[chords.length - 1];
        if ((f.pc - t + 12) % 12 === 0 && chordTriad(f.q) === (minor ? 'm' : 'M')) score += 2;
        if ((l.pc - t + 12) % 12 === 0 && chordTriad(l.q) === (minor ? 'm' : 'M')) score += 2;
      }
      out.push({ tonic: t, minor: !!minor, score: score - (minor ? 0.01 : 0) });
    }
    return out.sort(function (x, y) { return y.score - x.score; });
  }
  function degreeFor(c, tonic) {
    var name = DEG_NAMES[(c.pc - tonic + 12) % 12], q = c.q || '', tri = chordTriad(q), deg;
    if (tri === 'dim') deg = name.toLowerCase() + 'dim';
    else if (tri === 'm') deg = name.toLowerCase() + q.replace(/^(min|m(?!aj))/, '');
    else deg = name + q;
    return parseDeg(deg) ? deg : null;
  }

  /* ---------- practice log: streak, minutes, today's plan, 10-week calendar ---------- */
  var plT = { on: false, t0: 0, iv: 0 };
  function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function logAll() { var l = store.get('log', {}); return l && typeof l === 'object' ? l : {}; }
  function logDay(l, k) { var d = l[k] || {}; d.min = d.min || 0; d.a = d.a || {}; d.p = d.p || {}; return d; }
  function dayActive(d) { return !!d && ((d.min || 0) > 0 || Object.keys(d.a || {}).some(function (x) { return d.a[x] > 0; })); }
  function logStreak() {
    var l = logAll(), n = 0, d = new Date();
    if (!dayActive(l[dayKey(d)])) d.setDate(d.getDate() - 1);
    while (dayActive(l[dayKey(d)]) && n < 3650) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  window.OSBLog = {
    today: function () { return logDay(logAll(), dayKey()); }, streak: logStreak,
    act: function (kind, n) {
      var l = logAll(), k = dayKey(), d = logDay(l, k);
      d.a[kind] = (d.a[kind] || 0) + (n || 1); l[k] = d; store.set('log', l); document.dispatchEvent(new CustomEvent('osb:act', { detail: kind }));
      if (view === 'prep') renderLog();
    }
  };
  function renderLog() {
    var l = logAll(), today = dayKey(), td = logDay(l, today), i, n = logStreak();
    $('plStreak').textContent = n; $('plStreakLbl').textContent = n === 1 ? 'day streak' : 'day streak';
    var weekMin = 0, weekDays = 0, acts = {}, d;
    for (i = 0; i < 7; i++) { d = new Date(); d.setDate(d.getDate() - i); var k = l[dayKey(d)]; if (k) { weekMin += k.min || 0; if (dayActive(k)) weekDays++; Object.keys(k.a || {}).forEach(function (x) { acts[x] = (acts[x] || 0) + k.a[x]; }); } }
    $('plToday').textContent = td.min; $('plWeek').textContent = weekMin;
    var ids = window.Home && window.OSBApp ? window.Home.plan() : [], total = 0;
    $('plPlan').innerHTML = ids.map(function (p, i) {
      var id = p.id, done = (td.a[p.act] || 0) >= p.need || !!td.p[id]; total += p.min;
      return '<div class="pl-item' + (done ? ' done' : '') + '"><label for="pl-' + id + '"><input type="checkbox" id="pl-' + id + '" data-id="' + id + '"' + (done ? ' checked' : '') + '><div><b>' + esc(p.label) + '</b><span>' + p.min + ' min. ' + esc(p.text) + '</span></div></label><button class="btn sm" type="button" data-go="' + i + '">Go</button></div>';
    }).join('');
    $('plTotal').textContent = '(about ' + total + ' minutes)';
    /* ten weeks, Sunday at the top of each column, today outlined */
    var start = new Date(); start.setDate(start.getDate() - 63 - start.getDay());
    var svg = '<svg viewBox="0 0 270 190" role="img" aria-label="Days you practised in the last ten weeks">';
    for (var w = 0; w < 10; w++) for (var r = 0; r < 7; r++) {
      var cd = new Date(start); cd.setDate(start.getDate() + w * 7 + r);
      var key = dayKey(cd), e = l[key], future = cd > new Date() && key !== today, lvl = 0, tip = cd.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
      if (dayActive(e)) { var score = (e.min || 0) + Object.keys(e.a || {}).reduce(function (s, x) { return s + e.a[x]; }, 0) / 4; lvl = score >= 25 ? 3 : score >= 10 ? 2 : 1; tip += ': ' + (e.min || 0) + ' min' + Object.keys(e.a || {}).map(function (x) { return ', ' + e.a[x] + ' ' + x; }).join(''); }
      svg += '<rect class="' + (lvl ? 'l' + lvl : '') + (key === today ? ' today' : '') + (future ? ' future' : '') + '" x="' + (w * 27) + '" y="' + (r * 27) + '" width="23" height="23" rx="5"><title>' + esc(tip) + '</title></rect>';
    }
    $('plHeat').innerHTML = svg + '</svg>';
    var names = { changes: ['chord change', 'chord changes'], trainer: ['fretboard answer', 'fretboard answers'], take: ['take', 'takes'], along: ['play-along', 'play-alongs'], checker: ['riff check', 'riff checks'], chord: ['chord check', 'chord checks'], tuner: ['tune-up', 'tune-ups'], coach: ['coach session', 'coach sessions'], riff: ['riff learned', 'riffs learned'] }, parts = Object.keys(acts).filter(function (x) { return names[x]; }).map(function (x) { return acts[x] + ' ' + names[x][acts[x] === 1 ? 0 : 1]; });
    $('plSummary').textContent = 'This week: ' + weekDays + ' day' + (weekDays === 1 ? '' : 's') + ' practised' + (parts.length ? ', ' + parts.join(', ') : '') + '. Tick a plan item yourself if you did it away from the app.';
  }
  function plClock() { var s = Math.floor((Date.now() - plT.t0) / 1000); $('plClock').textContent = Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  $('plTimer').addEventListener('click', function () {
    if (!plT.on) { plT.on = true; plT.t0 = Date.now(); plClock(); plT.iv = setInterval(plClock, 500); this.textContent = 'Stop and save'; return; }
    clearInterval(plT.iv); plT.on = false; this.textContent = 'Start timer';
    var secs = (Date.now() - plT.t0) / 1000, mins = Math.round(secs / 60) || (secs >= 30 ? 1 : 0);
    $('plClock').textContent = mins ? 'Saved ' + mins + ' min' : '0:00';
    if (mins) { var l = logAll(), k = dayKey(), d = logDay(l, k); d.min += mins; l[k] = d; store.set('log', l); }
    renderLog();
  });
  $('plPlan').addEventListener('change', function (e) {
    var c = e.target.closest('input[data-id]'); if (!c) return;
    var l = logAll(), k = dayKey(), d = logDay(l, k); d.p[c.getAttribute('data-id')] = c.checked; l[k] = d; store.set('log', l); renderLog();
  });
  $('plPlan').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-go]'); if (!b) return;
    window.Home.start(window.Home.plan()[+b.getAttribute('data-go')]);
  });

  /* folded Chart sections remember whether you left them open */
  renderRoutines();
  document.querySelectorAll('details.fold').forEach(function (d) {
    d.open = !!store.get('fold:' + d.id, false);
    d.addEventListener('toggle', function () { store.set('fold:' + d.id, d.open); });
  });

  /* ---------- views and song switching ---------- */
  var view = store.get('view', 'songs');
  /* where the Backing track card sits: above Play along on Chart, above the words on Lyrics, above Record a take on Prep */
  function btPlace(v) {
    var bt$ = $('view-bt');
    if (v === 'play') { if (bt$.parentNode !== $('plBtSlot')) $('plBtSlot').appendChild(bt$); return; }
    var at = v === 'chart' ? $('paSection') : v === 'prep' ? $('recSection') : null;
    if (!at) return;
    if (at.previousElementSibling !== bt$) at.parentNode.insertBefore(bt$, at);
  }
  var chMode = 'find';
  function chSetMode(m) {
    chMode = m === 'caged' ? 'caged' : 'find';
    $('chFind').hidden = chMode !== 'find'; $('chCaged').hidden = chMode !== 'caged';
    document.querySelectorAll('#chModeTabs .tab').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-m') === chMode ? 'true' : 'false'); });
    if (view === 'chords' && chMode === 'caged') { stopM(); if (window.CagedLab) window.CagedLab.show(); }
    else { if (window.CagedLab) window.CagedLab.hide(); if (view === 'chords' && window.ChordLib) window.ChordLib.show(); }
  }
  $('chModeTabs').addEventListener('click', function (e) { var b = e.target.closest('.tab'); if (b) chSetMode(b.getAttribute('data-m')); });
  /* ---------- Play page: chords, lyrics and the 3D guitar on one clock ----------
     With your own track (timed once with Time my track) the clock is the track itself, so pausing,
     skipping, speed changes and YouTube ads never pull things apart. Without one, the app's band plays
     and its bar clock drives the page. */
  var pl = { raf: 0, mode: 'band', modeKey: '', bars: [], secG: [], secB: [], beats: 4, marks: [], units: [], tokens: [],
    unit: -1, tok: -1, bar: -2, fol: true, size: store.get('plSize', 20), barI: -1, barAt: 0, lastT: -1, stillSince: 0,
    g3d: null, g3dLoading: null, fromDirty: false, lyrKey: '' };
  var PL_ROLE = ['R', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♯5', '6', '♭7', '7'], PL_OPEN = [40, 45, 50, 55, 59, 64];
  function plTrackReady() { return bt.song === song.id && player() ? player() : null; }
  function plTimed() {
    var m = marksGet(), out = [];
    m.forEach(function (t, g) { if (typeof t === 'number') out.push({ g: g, t: t }); });
    return out;
  }
  function plWantTrack() { return store.get(sk('usetrack'), true) !== false; }
  function plPickMode() {
    var p = plTrackReady(), timed = pl.marks.length > 1;
    return p && timed && plWantTrack() ? 'track' : 'band';
  }
  function plSpeedOpts() {
    var yt = pl.mode === 'track' && bt.kind === 'yt';
    return yt ? [0.5, 0.75, 1] : [0.5, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9, 1];
  }
  function plEnsureOpt(sel, v) {
    var s = String(v); if (![].some.call(sel.options, function (o) { return o.value === s; })) sel.add(new Option(Math.round(v * 100) + '%', s));
    sel.value = s;
  }
  function plCurRate() { return pl.mode === 'track' ? (parseFloat(store.get(btKey('rate'), 1)) || 1) : (parseFloat($('paSpeed').value) || 1); }
  function plPaintSpeed() {
    var r = plCurRate(), opts = plSpeedOpts();
    if (opts.indexOf(r) < 0) r = opts.reduce(function (a, b) { return Math.abs(b - r) < Math.abs(a - r) ? b : a; }, 1);
    $('plSpeed').innerHTML = opts.map(function (v) { return '<option value="' + v + '">' + (v === 1 ? '100% (song speed)' : Math.round(v * 100) + '%') + '</option>'; }).join('');
    $('plSpeed').value = String(r);
  }
  function plApplySpeed(r) {
    if (pl.mode === 'track') {
      plEnsureOpt($('btRate'), r); store.set(btKey('rate'), r);
      var p = plTrackReady(); if (p) p.rate(r);
      if (lad.on) { lad.on = false; $('btLadder').checked = false; ladInfo(); }
    } else {
      plEnsureOpt($('paSpeed'), r);
      if (pa.on && !pa.track) {   // the band's tempo is set when it starts, so pick up again from this section
        var cur = pa.list[Math.max(0, pl.barI)]; paStop();
        $('plFrom').value = cur ? String(cur.si) : 'all'; plStartBand();
      }
    }
  }
  function plPaintMode() {
    if (window.Stems) window.Stems.paint();
    var p = plTrackReady(), timed = pl.marks.length > 1, hasTrack = !!(bt.song === song.id && bt.kind);
    $('plMode').querySelectorAll('button').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-m') === pl.mode ? 'true' : 'false');
      if (b.getAttribute('data-m') === 'track') b.disabled = !(p && timed);
    });
    var msg, timeBtn = false;
    if (pl.mode === 'track') msg = 'Following your own track. Pause it, skip, slow it down, or sit through an ad: the chords, lyrics and guitar stay with the recording.';
    else if (p && timed) msg = 'Playing the app\'s band (drums, bass and chords). Choose My track to play along with your recording instead.';
    else if (hasTrack && !timed) { msg = bt.kind === 'yt' ? 'The app cannot hear a YouTube video, so the chords cannot follow it unless you tap the timing in. Until then the app\'s band plays.' : 'Your recording is here but not lined up yet. Press Line it up and the app does the rest.'; timeBtn = !!p; }
    else if (hasTrack) msg = 'Loading your track…';
    else msg = 'Playing the app\'s band (drums, bass and chords) at the song\'s tempo. Press Edit this song on the Play tab to add the recording, and everything will follow it.';
    var canTime = !!p && pl.bars.length > 0;
    $('plSrc').textContent = msg; $('plTime1').hidden = !canTime || (bt.kind !== 'yt' && timed); $('plTime2').hidden = !canTime || bt.kind !== 'yt';
    $('plTime1').textContent = bt.kind !== 'yt' ? 'Line it up' : timed ? 'Redo the timing' : 'Time my track';
    $('plSeekRow').hidden = pl.mode !== 'track';
    $('plRestart').hidden = false;
    plPaintSpeed(); plPaintGo();
  }
  function plPaintGo() {
    var on = pl.mode === 'track' ? !!(plTrackReady() && plTrackReady().playing()) : pa.on;
    $('plGoTxt').textContent = on ? (pl.mode === 'track' ? 'Pause' : 'Stop') : 'Play';
    $('plGoIcon').innerHTML = on ? (pl.mode === 'track' ? '&#10074;&#10074;' : '&#9632;') : '&#9654;';
    document.body.classList.toggle('pl-live', on && view === 'play');
  }
  /* which lines of the lyrics belong to which bars of the song */
  /* which lines of a lyric sheet belong to which bars: shared by the Play page and the sync screen */
  function lyrMap(sheet, secG, secB, T) {
    var R = { units: [], tokens: [] }; if (!sheet) return R; T = T || 1;
    var lines = [].slice.call(sheet.children), secs = song.sections || [], n = secs.length;
    var heads = []; lines.forEach(function (el, i) { if (el.classList.contains('head')) heads.push(i); });
    var range = new Array(n), ptr = 0, seen = {};
    if (!heads.length) {
      for (var s = 0; s < n; s++) range[s] = [Math.round(lines.length * secG[s] / T), Math.round(lines.length * (secG[s] + secB[s]) / T)];
    } else {
      for (var i = 0; i < n; i++) {
        var nm = stNorm(secs[i].name), ty = (STYPE.exec(nm) || [])[1], num = (/\d+/.exec(nm) || [])[0], hit = -1;
        if (heads.length === n) hit = i;
        else for (var j = ptr; j < heads.length; j++) {
          var hn = stNorm(lines[heads[j]].textContent), ht = (STYPE.exec(hn) || [])[1], hnum = (/\d+/.exec(hn) || [])[0];
          if (ty && ht === ty && (!num || !hnum || num === hnum)) { hit = j; break; }
        }
        if (hit >= 0) { ptr = hit + 1; range[i] = [heads[hit], hit + 1 < heads.length ? heads[hit + 1] : lines.length]; seen[nm] = range[i]; }
        else if (seen[nm]) range[i] = seen[nm];          // a repeat with no new heading: the lyrics go back to the first one
        else range[i] = [0, 0];
      }
    }
    for (var si = 0; si < n; si++) {
      var a = range[si][0], b = range[si][1], us = [];
      for (var k = a; k < b; k++) {
        var el = lines[k], c = el.classList; if (c.contains('head') || !el.textContent.trim()) continue;
        if (c.contains('cline')) {
          var lyr = lines[k + 1] && k + 1 < b && !lines[k + 1].classList.contains('cline') && !lines[k + 1].classList.contains('head') && lines[k + 1].textContent.trim() ? lines[k + 1] : null;
          us.push({ els: lyr ? [el, lyr] : [el], toks: [].slice.call(el.querySelectorAll('.ct')) }); if (lyr) k++;
        } else us.push({ els: [el], toks: [].slice.call(el.querySelectorAll('.ch')) });
      }
      if (!us.length) continue;
      var chords = us.reduce(function (t, u) { return t + u.toks.length; }, 0), exact = chords === secB[si];
      var w = us.map(function (u) { return Math.max(1, u.toks.length); }), tot = w.reduce(function (x, y) { return x + y; }, 0), cum = 0, tk = 0;
      us.forEach(function (u, q) {
        u.at = secG[si] + secB[si] * (exact ? tk / chords : cum / tot); cum += w[q];
        if (exact) u.toks.forEach(function (el) { R.tokens.push({ el: el, g: secG[si] + tk }); tk++; });
        else tk += u.toks.length;
        R.units.push(u);
      });
    }
    R.units.sort(function (x, y) { return x.at - y.at; });
    R.tokens.sort(function (x, y) { return x.g - y.g; });
    return R;
  }
  function plUnits() { var r = lyrMap($('plSheet'), pl.secG, pl.secB, pl.bars.length); pl.units = r.units; pl.tokens = r.tokens; }
  function plRenderLyrics() {
    var text = store.get(sk('lyrics'), ''), lk = store.get(sk('lyrKey'), song.lyricsKey != null ? song.lyricsKey : song.key);
    var semis = ((shapeKey() - lk) % 12 + 12) % 12, host = $('plLyr');
    $('plStage').classList.toggle('has-lyr', !!text.trim());
    pl.lyrKey = song.id + '|' + text.length + '|' + semis + '|' + state.capo;
    if (!text.trim()) { host.innerHTML = '<p class="st-empty">No lyrics saved for this song yet. Press Edit this song on the Play tab and they will follow along here with the chords.</p>'; pl.units = []; pl.tokens = []; return; }
    host.innerHTML = '<div class="sheet" id="plSheet">' + sheetHtml(text, semis, shapeKey()) + '</div>';
    // chord-only lines become separate chord marks, so the one being played can light up
    host.querySelectorAll('.ln.cline').forEach(function (el) {
      el.innerHTML = el.textContent.split(/(\s+)/).map(function (t) { return t.trim() && parseChord(t) ? '<span class="ct">' + esc(t) + '</span>' : esc(t); }).join('');
    });
    $('plSheet').style.setProperty('--lyr-size', pl.size + 'px');
    plUnits(); pl.unit = -1; pl.tok = -1; host.scrollTop = 0;
  }
  function plRender() {
    if (view !== 'play' || !song) return;
    pl.bars = paBars(); pl.secG = []; pl.secB = [];
    pl.bars.forEach(function (b) { if (pl.secG[b.si] == null) pl.secG[b.si] = b.g; pl.secB[b.si] = (pl.secB[b.si] || 0) + 1; });
    (song.sections || []).forEach(function (s, i) { if (pl.secG[i] == null) { pl.secG[i] = i ? pl.secG[i - 1] + (pl.secB[i - 1] || 0) : 0; pl.secB[i] = 0; } });
    var m = /^(\d+)\//.exec(song.time || ''); pl.beats = m ? Math.max(1, Math.min(12, +m[1])) : 4;
    $('plBeats').innerHTML = new Array(pl.beats + 1).join('<i></i>');
    var keep = $('plFrom').value;
    var seenN = {}, totN = {}; (song.sections || []).forEach(function (s) { totN[s.name] = (totN[s.name] || 0) + 1; });
    $('plFrom').innerHTML = '<option value="all">The top</option>' + (song.sections || []).map(function (s, i) {
      seenN[s.name] = (seenN[s.name] || 0) + 1;   // repeated names (Chorus, Chorus…) are numbered here so each can be picked
      return '<option value="' + i + '">' + esc(s.name + (totN[s.name] > 1 ? ' ' + seenN[s.name] : '')) + '</option>'; }).join('');
    $('plFrom').value = pl.songId === song.id && keep ? keep : 'all'; pl.songId = song.id;
    pl.marks = plTimed(); pl.mode = plPickMode(); pl.modeKey = '';
    plRenderLyrics(); plChart(); pl.bar = -2; plShowBar(-1, 0);
    plPaintMode(); plGuitar();
    if (!pl.bars.length) $('plSrc').textContent = 'This song has no chord chart yet, so there is nothing to follow.';
    cancelAnimationFrame(pl.raf); pl.raf = requestAnimationFrame(plFrame);
  }
  /* the chord to play, as notes on the 3D guitar */
  function plBoardFor(name) {
    if (Inst.is()) return Inst.board(name);
    var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), d = shapeFor(name), pc = parseChord(name.split('/')[0]);
    var cs = document.createElementNS(NS, 'g'); cs.setAttribute('id', 'rl-cs'); var csg = document.createElementNS(NS, 'g'); csg.setAttribute('class', 'cs'); cs.appendChild(csg);
    var lo = 99, hi = 0, strum = [];
    if (d && pc) d.f.forEach(function (f, s) {
      if (f < 0) { var t = document.createElementNS(NS, 'text'); t.setAttribute('class', 'mute'); t.setAttribute('x', 44); t.setAttribute('y', 30 + (5 - s) * 34); t.textContent = '×'; csg.appendChild(t); return; }
      var role = PL_ROLE[((PL_OPEN[s] + f - pc.pc) % 12 + 12) % 12], g = document.createElementNS(NS, 'g'), tx = document.createElementNS(NS, 'text');
      g.setAttribute('class', 'n chord' + (role === 'R' ? ' root' : '')); g.setAttribute('data-s', s); g.setAttribute('data-f', f + state.capo); g.setAttribute('data-pc', 0);
      tx.textContent = role; g.appendChild(tx); svg.appendChild(g);
      if (f > 0) { lo = Math.min(lo, f + state.capo); hi = Math.max(hi, f + state.capo); }
      strum.push({ s: s, f: f + state.capo });
    });
    svg.appendChild(cs);
    if (lo === 99) { lo = state.capo; hi = state.capo + 3; }
    return { svg: svg, lo: lo, hi: hi, strum: strum };
  }
  function plGuitar() {
    var want = store.get('pl3d', true) !== false; $('plGtr').checked = want; $('pl3d').hidden = !want;
    plFlat();
    if (!want) return;
    if (pl.g3d || pl.g3dLoading) { plGuitarShow(true); return; }
    $('pl3dMsg').textContent = 'Building the ' + (Inst.is() ? 'piano' : 'guitar') + '…';
    var holder = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    pl.g3dLoading = Inst.mount($('pl3d'), holder, { listen: false, fit: 9, height: function (w) { return w < 560 ? Math.max(150, Math.round(w * .42)) : Math.max(210, Math.min(270, w * .3)); } }).then(function (g) {
      pl.g3d = g; pl.g3dSvg = holder; pl.g3d.setCapo(state.capo);
      pl3dSay();
      plGuitarShow(true);
    }).catch(function (err) {
      pl.g3dLoading = null; pl.g3dBad = true; plFlat(); if (window.console) console.warn('3D guitar', err);
      $('pl3dMsg').textContent = 'This device could not draw the 3D ' + (Inst.is() ? 'piano' : 'guitar') + '. The chord diagram above shows the shape instead.';
    });
  }
  function pl3dSay() { $('pl3dMsg').textContent = Inst.is() ? 'The lit keys are the chord to play now: blue for the left hand, lime for the right. Tap a key to hear it.' : 'The guitar shows the shape to play now and slides to it. Drag to look around.'; }
  /* the song laid out bar by bar, four to a row, so the shape of it shows and the next chords can be read ahead */
  function plChart() {
    var memo = {}, g = 0, seen = {}, tot = {}, host = $('plChart'); (song.sections || []).forEach(function (s) { tot[s.name] = (tot[s.name] || 0) + 1; });
    host.innerHTML = (song.sections || []).map(function (s, i) {
      seen[s.name] = (seen[s.name] || 0) + 1; var n = (s.lines || []).map(function (l) { return l.length; }), three = n.length && n.every(function (x) { return x % 3 === 0; });
      return '<div class="pc-sec"><button type="button" class="pc-n" data-si="' + i + '" aria-label="Play from ' + esc(s.name) + '">' + esc(s.name + (tot[s.name] > 1 ? ' ' + seen[s.name] : '')) + '</button><div class="pc-bars' + (three ? ' three' : '') + '">' +
        (s.lines || []).map(function (l) { return l.map(function (d) { var c = memo[d] || (memo[d] = paShape(d).name); return '<span data-si="' + i + '" data-g="' + (g++) + '"' + (c.length > 5 ? ' class="long"' : '') + '>' + esc(c) + '</span>'; }).join(''); }).join('') + '</div></div>';
    }).join('') || '<p class="st-empty">This song has no chord chart yet.</p>';
    pl.cells = [].slice.call(host.querySelectorAll('[data-g]')); pl.cell = null; host.scrollTop = 0;
  }
  function plChartAt(b) {
    if (pl.cell) pl.cell.classList.remove('on');
    var c = pl.cell = (pl.cells || [])[b] || null, box = $('plChart'); if (!c) return; c.classList.add('on');
    if (Date.now() - (pl.chartHeld || 0) < 5000) return;   // someone is looking ahead: leave the chart where they put it
    var y = c.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (y < 40 || y > box.clientHeight * 0.55) { var top = Math.max(0, box.scrollTop + y - 56); if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) box.scrollTop = top; else box.scrollTo({ top: top, behavior: 'smooth' }); }
  }
  ['wheel', 'touchmove'].forEach(function (n) { $('plChart').addEventListener(n, function () { pl.chartHeld = Date.now(); }, { passive: true }); });
  $('plChart').addEventListener('click', function (e) {   // tap a part to start there
    var b = e.target.closest('[data-si]'); if (!b) return; var on = plIsOn();
    $('plFrom').value = b.dataset.si; pl.fromDirty = true; pl.chartHeld = 0;
    if (pl.mode === 'track') { if (on) plStartTrack(true); } else if (on) { paStop(); plStartBand(); }
    if (!on) toast('Play will start from ' + $('plFrom').selectedOptions[0].textContent + '.');
  });
  function plPane(p) { if (p) store.set('plPane', p); p = store.get('plPane', 'chart'); $('plStage').classList.toggle('show-lyr', p === 'lyrics'); $('plPane').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.p === p ? 'true' : 'false'); }); if (p === 'chart' && pl.cell) { pl.chartHeld = 0; plChartAt(pl.bar); } }
  $('plPane').addEventListener('click', function (e) { var b = e.target.closest('[data-p]'); if (b) plPane(b.dataset.p); });
  plPane();
  /* the lit neck: a flat drawing of the shape to play now, for when the 3D guitar is off or cannot be drawn */
  function plFlat() {
    var host = $('plFlat'), on = $('pl3d').hidden || !!pl.g3dBad; host.hidden = !on; if (!on) return;
    var b = pl.bars[Math.max(0, pl.bar)], c = b ? paShape(b.deg) : null; if (!c) { host.innerHTML = ''; return; }
    if (Inst.is()) { host.innerHTML = c.svg; return; }
    var d = shapeFor(c.name), pc = parseChord(c.name.split('/')[0]); if (!d || !pc) { host.innerHTML = c.svg; return; }
    var w = window.innerWidth < 700 ? 520 : 1160, h = 190, N = w < 600 ? 5 : 9, x0 = 46, top = 22, gap = 29, fw = (w - x0 - 8) / N, hi = Math.max.apply(null, d.f), lo = d.f.reduce(function (a, f) { return f > 0 ? Math.min(a, f) : a; }, 99), off = hi <= N ? 0 : lo - 1, o = '', f, s;
    o += '<rect class="nk-w" x="' + x0 + '" y="' + (top - 12) + '" width="' + (w - x0 - 8) + '" height="' + (gap * 5 + 24) + '" rx="6"/>';
    for (f = 1; f <= N; f++) { var x = x0 + f * fw, m = off + f + state.capo, my = top + gap * 2.5; if (f < N) o += '<path class="nk-f" d="M' + x + ' ' + (top - 12) + 'v' + (gap * 5 + 24) + '"/>'; if ([3, 5, 7, 9, 15, 17].indexOf(m) >= 0) o += '<circle class="nk-i" cx="' + (x - fw / 2) + '" cy="' + my + '" r="6"/>'; if (m === 12) o += '<circle class="nk-i" cx="' + (x - fw / 2) + '" cy="' + (my - gap) + '" r="6"/><circle class="nk-i" cx="' + (x - fw / 2) + '" cy="' + (my + gap) + '" r="6"/>'; }
    if (off) o += '<text class="nk-t" x="' + (x0 + fw / 2) + '" y="' + (h - 2) + '">fret ' + (off + 1 + Math.max(0, state.capo)) + '</text>'; else { o += '<rect class="nk-n" x="' + (x0 - 8) + '" y="' + (top - 12) + '" width="8" height="' + (gap * 5 + 24) + '"/>'; if (state.capo > 0) o += '<text class="nk-t" x="' + x0 + '" y="' + (h - 2) + '">capo ' + state.capo + '</text>'; }
    for (s = 0; s < 6; s++) { var y = top + (5 - s) * gap, v = d.f[s]; o += '<path class="nk-s' + (v < 0 ? ' off' : '') + '" stroke-width="' + (3.6 - s * 0.4) + '" d="M' + x0 + ' ' + y + 'H' + (w - 8) + '"/>'; if (v <= 0) o += '<text class="nk-t" x="22" y="' + (y + 5) + '">' + (v < 0 ? '×' : '○') + '</text>'; }
    d.f.forEach(function (v, s) { if (v <= 0) return; var X = x0 + (v - off - 0.5) * fw, Y = top + (5 - s) * gap; o += '<circle class="nk-d" cx="' + X + '" cy="' + Y + '" r="14.5"/><text class="nk-l" x="' + X + '" y="' + (Y + 5) + '">' + PL_ROLE[((PL_OPEN[s] + v - pc.pc) % 12 + 12) % 12] + '</text>'; });
    host.innerHTML = '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(c.name) + ' on the guitar neck">' + o + '</svg>';
  }
  function plGuitarShow(strum) {
    plFlat();
    if (!pl.g3d || $('pl3d').hidden) return;
    var b = pl.bars[Math.max(0, pl.bar)], name = b ? paShape(b.deg).name : (pl.bars[0] ? paShape(pl.bars[0].deg).name : null);
    if (!name) return;
    var bd = plBoardFor(name), host = pl.g3dSvg;
    host.innerHTML = ''; [].slice.call(bd.svg.childNodes).forEach(function (n) { host.appendChild(n); });
    pl.g3d.sync({ capo: state.capo }); pl.g3d.focus(bd.lo - 1, bd.hi + 1);
    if (strum && pl.bar >= 0) pl.g3d.strum(bd.strum);
  }
  /* paint one moment of the song: g is the bar (fractional), -1 before the first chord */
  function plShowBar(b, frac, note) {
    var bars = pl.bars; pl.at = { b: b, frac: frac, note: note || '' };
    if (b !== pl.bar) {
      pl.bar = b; plChartAt(b);
      var cur = bars[b], first = bars[0];
      if (cur) {
        var c = paShape(cur.deg); $('plName').textContent = c.name; $('plSvg').innerHTML = c.svg;
        $('plSec').textContent = (song.sections[cur.si] || {}).name || '';
        var k = b + 1; while (bars[k] && paShape(bars[k].deg).name === c.name) k++;
        var nx = bars[k]; $('plNext').textContent = nx ? paShape(nx.deg).name : 'End';
        $('plIn').textContent = nx ? (k - b === 1 ? 'next bar' : 'in ' + (k - b) + ' bars') : '';
        $('plFill').style.width = ((b + 1) / bars.length * 100) + '%';
        plGuitarShow(true);
      } else {
        $('plName').textContent = first ? paShape(first.deg).name : '–'; $('plSvg').innerHTML = first ? paShape(first.deg).svg : '';
        $('plNext').textContent = first && bars[1] ? paShape(bars[1].deg).name : '–'; $('plIn').textContent = '';
        $('plFill').style.width = '0'; plGuitarShow(false);
      }
    }
    if (note != null) $('plSec').textContent = note;
    var dots = $('plBeats').children, beat = b >= 0 ? Math.min(pl.beats - 1, Math.floor(frac * pl.beats)) : -1;
    for (var i = 0; i < dots.length; i++) dots[i].className = i === beat ? 'on' : (i === 0 && beat >= 0 ? 'one' : '');
    plFollow(b < 0 ? -1 : b + frac);
  }
  function plFollow(pos) {
    var box = $('plLyr'), u = -1, t = -1, i;
    box.classList.toggle('live', pos >= 0 && pl.units.length > 0);
    for (i = pl.units.length - 1; i >= 0; i--) if (pl.units[i].at <= pos + 0.001) { u = i; break; }
    for (i = pl.tokens.length - 1; i >= 0; i--) if (pl.tokens[i].g <= pos + 0.001) { t = i; break; }
    if (t !== pl.tok) {
      if (pl.tokens[pl.tok]) pl.tokens[pl.tok].el.classList.remove('on');
      pl.tok = t; if (pl.tokens[t] && Math.floor(pos) === pl.tokens[t].g) pl.tokens[t].el.classList.add('on');
    }
    if (u === pl.unit) return;
    if (pl.units[pl.unit]) pl.units[pl.unit].els.forEach(function (e) { e.classList.remove('now'); });
    pl.unit = u; var cur = pl.units[u]; if (!cur) return;
    cur.els.forEach(function (e) { e.classList.add('now'); });
    if (pl.fol) {
      var top = Math.max(0, cur.els[0].offsetTop - box.clientHeight * 0.3);
      try { box.scrollTo({ top: top, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } catch (e) { box.scrollTop = top; }
    }
  }
  /* the clock */
  function plSecStart(si) {   // track time where a section starts, from the marks
    var g0 = pl.secG[si], hit = null;
    pl.marks.forEach(function (m) { if (hit == null && m.g >= g0) hit = m; });
    return hit;
  }
  function plFrame(now) {
    pl.raf = 0; if (view !== 'play') return;
    var key = plPickMode() + '|' + !!plTrackReady() + '|' + pl.marks.length + '|' + bt.kind;
    if (key !== pl.modeKey) { pl.modeKey = key; var was = pl.mode; pl.mode = plPickMode(); if (was !== pl.mode && was === 'band' && pa.on) paStop(); plPaintMode(); }
    if (pl.mode === 'track') {
      var p = plTrackReady(), t = p.time(), d = p.dur(), ms = pl.marks, k = -1, i;
      for (i = ms.length - 1; i >= 0; i--) if (ms[i].t <= t) { k = i; break; }
      // loop a section (or the whole song) right on the recording
      if ($('plLoop').checked && p.playing()) {
        var fv = $('plFrom').value;
        if (fv !== 'all') {
          var si = parseInt(fv, 10), a = plSecStart(si), nxs = plSecStart(si + 1);
          if (a && nxs && t >= nxs.t - 0.03) { p.seek(Math.max(0, a.t - 0.6)); }
        } else if (d && t >= d - 0.25) { p.seek(0); }
      }
      var playing = p.playing(), note = null;
      if (playing && Math.abs(t - pl.lastT) < 0.001) { if (!pl.stillSince) pl.stillSince = now; } else pl.stillSince = 0;
      pl.lastT = t;
      if (pl.stillSince && now - pl.stillSince > 1500) note = 'Waiting for the track… if an ad is on, the song picks up right after it';
      if (k < 0) {
        var left = ms.length ? Math.max(0, Math.ceil((ms[0].t - t) / plCurRate())) : 0;
        plShowBar(-1, 0, note || (playing ? (left ? 'Intro · first chord in ' + left + 's' : '…') : 'Ready'));
      } else {
        var cur = ms[k], nx = ms[k + 1], span = nx ? nx.t - cur.t : (k > 0 ? cur.t - ms[k - 1].t : 2);
        var pos = cur.g + (nx ? (nx.g - cur.g) * Math.min(1, (t - cur.t) / Math.max(0.05, span)) : Math.min(0.999, (t - cur.t) / Math.max(0.3, span)));
        pl.barMs = nx ? span / Math.max(0.05, nx.g - cur.g) / plCurRate() * 1000 : pl.barMs;
        var b = Math.min(pl.bars.length - 1, Math.floor(pos)); plShowBar(b, pos - b, note);
      }
      if (!plSeeking) { $('plSeek').value = d ? Math.round(t / d * 1000) : 0; $('plTime').textContent = fmtDur(t) + ' / ' + fmtDur(d); }
      plPaintGo();
    } else if (pa.on && !pa.track && pl.barI >= 0 && pa.list[pl.barI]) {
      var bar = pa.list[pl.barI], dur = pl.beats * 60 / (pa.bpm || song.bpm || 90) * 1000; pl.barMs = dur;
      plShowBar(bar.g, Math.min(0.999, (now - pl.barAt) / dur));
    }
    pl.raf = requestAnimationFrame(plFrame);
  }
  var plSeeking = false;
  /* bring the controls, chord, guitar and lyrics up together when a run starts */
  function plBringIn() {
    var r = $('plStage').getBoundingClientRect(), bar = document.querySelector('.views'), top = r.top - (bar ? bar.offsetHeight : 0);
    if (Math.abs(top) > 40) try { window.scrollTo({ top: window.scrollY + top - 14, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, window.scrollY + top - 14); }
  }
  function plStartBand() {
    $('paFrom').value = $('plFrom').value; $('paLoop').checked = $('plLoop').checked; paLoopLabel();
    plEnsureOpt($('paSpeed'), parseFloat($('plSpeed').value) || 1);
    pl.barI = -1; paStart(false); plPaintGo(); plBringIn();
  }
  function plStartTrack(fromChoice) {
    var p = plTrackReady(); if (!p) return;
    var fv = $('plFrom').value;
    if (fromChoice) {
      if (fv === 'all') p.seek(0);
      else { var a = plSecStart(parseInt(fv, 10)); if (a) p.seek(Math.max(0, a.t - 2)); }
    }
    p.rate(parseFloat($('plSpeed').value) || 1); p.play(); pl.fromDirty = false; plBringIn();
    setTimeout(plPaintGo, 80);
  }
  $('plGo').addEventListener('click', function () {
    if (pl.mode === 'track') {
      var p = plTrackReady(); if (!p) return;
      if (p.playing()) { p.pause(); setTimeout(plPaintGo, 60); return; }
      var d = p.dur(), atEnd = d && p.time() >= d - 0.5;
      plStartTrack(pl.fromDirty || atEnd);
    } else if (pa.on) paStop(); else plStartBand();
  });
  $('plRestart').addEventListener('click', function () {
    if (pl.mode === 'track') plStartTrack(true);
    else { if (pa.on) paStop(); plStartBand(); }
  });
  $('plFrom').addEventListener('change', function () { pl.fromDirty = true; if (pl.mode === 'track' && plTrackReady() && plTrackReady().playing()) plStartTrack(true); });
  $('plSpeed').addEventListener('change', function () { plApplySpeed(parseFloat(this.value) || 1); });
  $('plSeek').addEventListener('input', function () { plSeeking = true; var p = plTrackReady(); if (p && p.dur()) $('plTime').textContent = fmtDur(this.value / 1000 * p.dur()) + ' / ' + fmtDur(p.dur()); });
  $('plSeek').addEventListener('change', function () { var p = plTrackReady(); if (p && p.dur()) p.seek(this.value / 1000 * p.dur()); plSeeking = false; });
  $('plMode').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    var want = b.getAttribute('data-m') === 'track';
    if (pa.on) paStop(); var p = plTrackReady(); if (!want && p && p.playing()) p.pause();
    store.set(sk('usetrack'), want); $('paUseTrack').checked = want; pl.modeKey = '';
  });
  $('plTime1').addEventListener('click', function () { if (bt.kind === 'yt') bsStart(); else window.SongIn.open(song.id); });
  $('plTime2').addEventListener('click', function () { $('paFrom').value = 'all'; mkStart(); });
  $('plGtr').addEventListener('change', function () { store.set('pl3d', this.checked); plGuitar(); });
  $('plCamNeck').addEventListener('click', function () { if (pl.g3d) { pl.g3d.view('neck'); plGuitarShow(false); } });
  $('plFol').addEventListener('click', function () {
    pl.fol = !pl.fol; this.textContent = pl.fol ? 'Following' : 'Follow'; this.setAttribute('aria-pressed', pl.fol ? 'true' : 'false');
    if (pl.fol) { var u = pl.unit; pl.unit = -2; if (pl.units[u]) { pl.units[u].els.forEach(function (e) { e.classList.remove('now'); }); } plFollow(pl.units[u] ? pl.units[u].at : -1); }
  });
  function plUnfollow() { if (pl.fol) { pl.fol = false; $('plFol').textContent = 'Follow'; $('plFol').setAttribute('aria-pressed', 'false'); } }
  $('plLyr').addEventListener('wheel', plUnfollow, { passive: true });
  $('plLyr').addEventListener('touchmove', plUnfollow, { passive: true });
  function plSize(d) { pl.size = Math.max(14, Math.min(40, pl.size + d)); store.set('plSize', pl.size); var s = $('plSheet'); if (s) s.style.setProperty('--lyr-size', pl.size + 'px'); }
  $('plBig').addEventListener('click', function () { plSize(2); });
  $('plSmall').addEventListener('click', function () { plSize(-2); });
  document.addEventListener('keydown', function (e) {
    if (view !== 'play' || mk.on || bs.on || st.on || e.key !== ' ' || /INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName)) return;
    e.preventDefault(); $('plGo').click();
  });
  function setView(v) {
    if (v === 'takes') v = 'prep';
    if (v === 'caged') { v = 'chords'; chMode = 'caged'; }
    var toLyrics = v === 'lyrics'; if (toLyrics) v = 'chart';
    if (['songs', 'play', 'chart', 'riffs', 'chords', 'prep', 'more', 'guide'].indexOf(v) < 0) v = 'play';
    if (v !== 'chart') stopScroll();
    if (v === 'riffs') { stopM(); if (window.RiffLab && window.RiffLab.show) window.RiffLab.show(); } else if (window.RiffLab) window.RiffLab.hide();
    document.body.classList.toggle('v-riffs', v === 'riffs');
    document.body.classList.toggle('v-play', v === 'play'); document.body.classList.toggle('v-songs', v === 'songs');
    view = v; store.set('view', v);
    document.querySelectorAll('.vtab').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-view') === (v === 'guide' ? 'more' : v) ? 'true' : 'false'); });
    ['songs', 'play', 'chart', 'riffs', 'chords', 'prep', 'more', 'guide'].forEach(function (n) { $('view-' + n).hidden = n !== v; });
    $('view-lyrics').hidden = v !== 'chart';
    $('view-bt').hidden = !(v === 'play' || v === 'chart' || v === 'prep'); btPlace(v);
    var top = document.querySelector('.views').offsetTop;
    if (window.scrollY > top) window.scrollTo(0, top);
    if (v === 'chart') renderLyricsView();
    if (toLyrics) setTimeout(function () { $('view-lyrics').scrollIntoView({ block: 'start' }); }, 30);
    if (v === 'prep') renderTakes();
    if ((v === 'play' || v === 'chart' || v === 'prep') && bt.song !== song.id) btLoad();
    if (v === 'play') plRender(); else { cancelAnimationFrame(pl.raf); pl.raf = 0; document.body.classList.remove('pl-live'); }
    if (v === 'songs' && window.Home) window.Home.show();
    if (v === 'more') { renderAdmin(); renderStorage(); }
    if (v === 'prep') { renderLog(); renderSetAdmin(); }
    if (v === 'guide') showGuide();
    if (v === 'chart') paTrackInfo();
    if (v === 'chords') chSetMode(chMode); else if (window.CagedLab) window.CagedLab.hide();
  }
  function sizeGuide() {
    var f = $('guideFrame'); if (!f || $('view-guide').hidden) return;
    var vh = document.querySelector('.views').offsetHeight;
    f.style.height = Math.max(420, window.innerHeight - vh) + 'px';
  }
  function showGuide() {
    var f = $('guideFrame');
    var c = store.get('guidePage', '') === 'course' && !Inst.is(), page = c ? 'fretboard.html' : 'guide.html';   // the course is about the guitar neck, so a piano gets the guide
    if (f.getAttribute('src') !== page) { f.setAttribute('src', page); f.title = c ? 'Fretboard in a Week: a 7-day course' : 'Field guide: app tour, music theory, glossary'; }
    sizeGuide();
    var vh = document.querySelector('.views').offsetHeight;
    window.scrollTo(0, Math.max(0, f.getBoundingClientRect().top + window.scrollY - vh));
  }
  window.addEventListener('resize', sizeGuide);
  function setSong(id) {
    var found = null;
    SONGS.forEach(function (s) { if (s.id === id) found = s; });
    song = found || SONGS[0];
    if (!song) return;
    stopM(); stopScroll(); paStop(); if (ck.on) ckEnd(); if (cd.on) cdEnd(false); if (kd.on) kdEnd(); $('ckPanel').hidden = true;
    store.set('song', song.id);
    state.key = store.get(sk('key'), song.key);
    state.capo = store.get(sk('capo'), 0);
    state.pat = store.get(sk('pat'), 0);
    renderSongTabs(); renderSetBar(); renderHeader(); renderKeySelect(); if (window.__paintDelay) window.__paintDelay(); renderMap(); paRenderSelect(); if (vf.cap) vfEnd(false); vfRender(); renderShapes(); renderPattern(); renderPresets(); renderPrep();
    setBpm(store.get(sk('bpm'), song.bpm), false);
    tellRiffs();
    if (!$('lyrEdit').hidden) setEditing(false);
    if (view === 'chart') renderLyricsView();
    if (bt.song && bt.song !== song.id && !recording) { btUnload(); bt.song = null; }
    if (window.Home) window.Home.song();
    if (view === 'prep') renderTakes();
    if ((view === 'play' || view === 'chart' || view === 'prep') && bt.song !== song.id && !recording) btLoad();
    if (view === 'play') plRender();
    setTakeStatus(recording ? 'Still recording the take you started on another song.' : '');
  }

  /* ---------- wiring ---------- */
  $('setBar').addEventListener('click', function (e) {
    var b = e.target.closest('[data-set]'); if (!b || b.disabled) return;
    var s = setNeighbour(parseInt(b.getAttribute('data-set'), 10)); if (s) setSong(s.id);
  });
  $('setAdmin').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    var set = getSet(), d = b.dataset, i;
    if (d.add) set.push(d.add);
    else if (d.all) SONGS.forEach(function (s) { if (set.indexOf(s.id) < 0) set.push(s.id); });
    else if (d.clear) set = [];
    else if (d.rm !== undefined) set.splice(+d.rm, 1);
    else if (d.up !== undefined) { i = +d.up; if (i > 0) { var t = set[i]; set[i] = set[i - 1]; set[i - 1] = t; } }
    else if (d.down !== undefined) { i = +d.down; if (i < set.length - 1) { var t2 = set[i]; set[i] = set[i + 1]; set[i + 1] = t2; } }
    else return;
    saveSet(set);
  });
  /* a mouse wheel scrolls the song bar sideways when it is not wrapped (narrow windows and phones) */
  $('songTabs').addEventListener('wheel', function (e) { var t = $('songTabs'); if (t.scrollWidth > t.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { t.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  $('songTabs').addEventListener('click', function (e) {
    var b = e.target.closest('.tab'); if (!b) return;
    setSong(SONGS[parseInt(b.getAttribute('data-i'), 10)].id);
  });
  document.querySelector('.views').addEventListener('click', function (e) {
    var b = e.target.closest('.vtab'); if (b) setView(b.getAttribute('data-view'));
  });
  $('keySel').addEventListener('change', function () { state.key = parseInt(this.value, 10); store.set(sk('key'), state.key); renderMap(); renderShapes(); tellRiffs(); });
  $('capoSel').addEventListener('change', function () { state.capo = parseInt(this.value, 10); store.set(sk('capo'), state.capo); renderMap(); renderShapes(); tellRiffs(); });
  $('patTabs').addEventListener('click', function (e) {
    var b = e.target.closest('.tab'); if (!b) return;
    state.pat = parseInt(b.getAttribute('data-i'), 10); store.set(sk('pat'), state.pat); renderPattern(); tellRiffs();
  });
  function toggleM() { playing ? stopM() : startM(); }
  $('playBtn').addEventListener('click', toggleM);
  $('dockPlay').addEventListener('click', toggleM);
  $('tapBtn').addEventListener('click', tap);
  $('bpmRange').addEventListener('input', function () { setBpm(parseInt(this.value, 10)); });
  $('dockMinus').addEventListener('click', function () { setBpm(state.bpm - 2); });
  $('dockPlus').addEventListener('click', function () { setBpm(state.bpm + 2); });
  $('presets').addEventListener('click', function (e) { var b = e.target.closest('[data-bpm]'); if (b) setBpm(parseInt(b.getAttribute('data-bpm'), 10)); });
  $('subOn').checked = store.get('sub', false);
  $('subOn').addEventListener('change', function () { store.set('sub', this.checked); });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.matches && t.matches('.check input')) {
      var p = t.getAttribute('data-p'), saved = store.get('ck:' + p, {});
      saved[t.getAttribute('data-i')] = t.checked;
      store.set('ck:' + p, saved);
    }
  });
  $('planReset').addEventListener('click', function () {
    if (!armed(this, 'Tap again to clear')) return;
    store.set('ck:plan:' + song.id, {}); checklist('planList', 'plan:' + song.id, planItems());
  });
  $('routineReset').addEventListener('click', function () {
    if (!armed(this, 'Tap again to clear')) return;
    ROUTINES.forEach(function (r) { store.set('ck:routine:' + r.id, {}); }); routineTicks();
  });

  // lyrics
  $('editBtn').addEventListener('click', function () { if (!store.get(sk('lyrics'), '').trim()) { window.SongIn.open(song.id); return; } setEditing($('lyrEdit').hidden); });
  $('lyrDone').addEventListener('click', function () { setEditing(false); });
  var saveT = 0;
  $('lyricsBox').addEventListener('input', function () {
    var v = this.value; clearTimeout(saveT);
    saveT = setTimeout(function () { store.set(sk('lyrics'), v); }, 400);
  });
  $('lyricsBox').addEventListener('blur', function () { clearTimeout(saveT); store.set(sk('lyrics'), this.value); });
  $('lyrClear').addEventListener('click', function () {
    if (!armed(this, 'Tap again to clear')) return;
    $('lyricsBox').value = ''; store.set(sk('lyrics'), '');
  });
  $('lyrKeySel').addEventListener('change', function () { store.set(sk('lyrKey'), parseInt(this.value, 10)); renderLyricsView(); });
  $('fontPlus').addEventListener('click', function () { lyrSize = Math.min(44, lyrSize + 2); store.set('lyrSize', lyrSize); applyFont(); });
  $('fontMinus').addEventListener('click', function () { lyrSize = Math.max(13, lyrSize - 2); store.set('lyrSize', lyrSize); applyFont(); });
  function paintDelay() {
    var hasIntro = (song.sections || []).some(function (s) { return /^intro/i.test(s.name); });
    $('scrollDelay').querySelector('[value="intro"]').hidden = !hasIntro;
    var v = store.get(sk('scrollDelay'), hasIntro ? 'intro' : '0');
    if (v === 'intro' && !hasIntro) v = '0';
    $('scrollDelay').value = v;
  }
  window.__paintDelay = paintDelay;
  $('scrollDelay').addEventListener('change', function () { store.set(sk('scrollDelay'), this.value); });
  $('scrollSpeed').value = String(store.get('scrollSpeed', 3));
  $('scrollSpeed').addEventListener('input', function () { store.set('scrollSpeed', parseInt(this.value, 10)); });
  $('scrollBtn').addEventListener('click', toggleScroll);
  $('scrollWithTrack').checked = store.get('scrollWithTrack', '1') !== '0';
  $('scrollWithTrack').addEventListener('change', function () { store.set('scrollWithTrack', this.checked ? '1' : '0'); paintScroll(); });
  $('stageBtn').addEventListener('click', function () { if (pa.on) { if (!st.on) stShowView(); return; } $('paFrom').value = 'all'; $('paLoop').checked = false; paLoopLabel(); paBegin(true); });
  window.addEventListener('wheel', function () { if (scrolling) stopScroll(); }, { passive: true });
  window.addEventListener('touchmove', function () { if (scrolling) stopScroll(); }, { passive: true });

  // takes
  var recWithBacking = false;
  $('recBtn').addEventListener('click', function () {
    if (recording || recStarting) { stopRec(); return; }
    /* start the backing track inside this tap, which phones require for sound to play */
    recWithBacking = startBackingForTake();
    startRec(recWithBacking);
  });

  // backing track
  $('btSrcTabs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-src]'); if (!b) return;
    store.set(btKey('src'), b.getAttribute('data-src')); btLoad();
  });
  $('btFileInput').addEventListener('change', function () {
    var file = this.files && this.files[0]; this.value = '';
    if (!file) return;
    var type = file.type || ({ mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', aac: 'audio/aac' }[(file.name.split('.').pop() || '').toLowerCase()] || '');
    if (!/^audio\//.test(type)) { setBtStatus('That file is not audio. Pick an MP3, M4A or WAV file.', true); return; }
    setBtStatus('Adding ' + file.name + '…');
    var id = song.id;
    file.arrayBuffer().then(function (buf) {
      return putTrack({ song: id, data: buf, type: type, name: file.name.slice(0, 120), size: buf.byteLength, addedAt: Date.now() });
    }).then(function () {
      askPersist();
      store.set(btKey('loop'), {});
      if (id === song.id) { btLoad(); setBtStatus('Backing track added.'); }
    }).catch(function () { setBtStatus('That file could not be added. The phone may be out of storage.', true); });
  });
  $('btFileRemove').addEventListener('click', function () {
    if (!armed(this, 'Tap again to remove')) return;
    var id = song.id;
    if (window.Stems) window.Stems.drop(id);
    delTrack(id).then(function () { store.set(btKey('loop'), {}); if (id === song.id) { btLoad(); setBtStatus('Backing track removed.'); } });
  });
  $('btYtSet').addEventListener('click', function () {
    var id = parseYt($('btYtUrl').value);
    if (!id) { setBtStatus('That doesn\'t look like a YouTube link. It should start with youtube.com or youtu.be.', true); return; }
    store.set(btKey('yt'), id); store.set(btKey('loop'), {});
    btLoad();
  });
  $('btYtUrl').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('btYtSet').click(); } });
  $('btPlay').addEventListener('click', function () {
    var p = player(); if (!p) return;
    p.playing() ? p.pause() : p.play(); setTimeout(btTick, 60);
  });
  $('btBack').addEventListener('click', function () { var p = player(); if (p) { p.seek(p.time() - 5); btTick(); } });
  $('btRate').addEventListener('change', function () { if (lad.on) { lad.on = false; $('btLadder').checked = false; ladInfo(); } var r = parseFloat(this.value); store.set(btKey('rate'), r); var p = player(); if (p) p.rate(r); });
  $('btSeek').addEventListener('input', function () { btSeeking = true; var p = player(); if (p && p.dur()) $('btTime').textContent = fmtDur(this.value / 1000 * p.dur()) + ' / ' + fmtDur(p.dur()); });
  $('btSeek').addEventListener('change', function () { var p = player(); if (p && p.dur()) p.seek(this.value / 1000 * p.dur()); btSeeking = false; btTick(); });
  $('btSetA').addEventListener('click', function () { var p = player(); if (!p) return; bt.a = Math.round(p.time() * 10) / 10; if (bt.b != null && bt.b <= bt.a) bt.b = null; btSaveLoop(); paintLoop(); });
  $('btSetB').addEventListener('click', function () {
    var p = player(); if (!p) return;
    var t = Math.round(p.time() * 10) / 10;
    if (bt.a == null) bt.a = 0;
    if (t <= bt.a) { setBtStatus('The loop end has to come after the loop start.', true); return; }
    bt.b = t; bt.loop = true; setBtStatus(''); btSaveLoop(); paintLoop();
  });
  $('btLoop').addEventListener('click', function () {
    if (!bt.loop && (bt.a == null || bt.b == null)) { setBtStatus('Set a loop start and end first: play to each spot and tap the button.'); return; }
    bt.loop = !bt.loop; btSaveLoop(); paintLoop(); if (!bt.loop) ladOff(true);
    if (bt.loop) { var p = player(); if (p && (p.time() < bt.a || p.time() > bt.b)) p.seek(bt.a); }
  });
  $('btWithRec').addEventListener('change', function () { store.set('btWithRec', this.checked); });
  ladLoad();
  $('countIn').checked = store.get('countIn', true);
  $('countIn').addEventListener('change', function () { store.set('countIn', this.checked); });
  $('takeFile').addEventListener('change', function () { importTake(this.files && this.files[0]); this.value = ''; });
  $('takeList').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-act]'); if (!b) return;
    var id = b.closest('.take').getAttribute('data-id');
    if (b.getAttribute('data-act') === 'timing') { toggleTiming(id, b); return; }
    if (b.getAttribute('data-act') === 'share') { getTake(id).then(function (t) { if (t) shareTake(t, b); }); }
    if (b.getAttribute('data-act') === 'del') {
      if (!armed(b, 'Tap again to delete')) return;
      delTake(id).then(function () { setTakeStatus('Take deleted.'); renderTakes(); }).catch(function () { setTakeStatus('That take could not be deleted.', true); });
    }
  });
  $('takeList').addEventListener('change', function (e) {
    var t = e.target;
    if (t.matches('select[data-act="rate"]')) {
      var m = t.closest('.take').querySelector('audio,video');
      if (m) { try { m.preservesPitch = true; m.webkitPreservesPitch = true; m.playbackRate = parseFloat(t.value); } catch (err) {} }
    } else if (t.matches('input[type="text"]')) {
      var id = t.closest('.take').getAttribute('data-id'), note = t.value.trim().slice(0, 200);
      getTake(id).then(function (rec) { if (rec) { rec.note = note; return putTake(rec); } }).then(function () { setTakeStatus('Note saved.'); }).catch(function () { setTakeStatus('That note could not be saved.', true); });
    }
  });

  // more
  $('songFile').addEventListener('change', function () { importSongFile(this.files && this.files[0]); this.value = ''; });
  $('songAdmin').addEventListener('click', function (e) {
    var b = e.target.closest('[data-remove]'); if (!b) return;
    if (!armed(b, 'Tap again to confirm')) return;
    removeSong(b.getAttribute('data-remove'));
    $('songStatus').classList.remove('err');
    $('songStatus').textContent = 'Done. Lyrics and takes for that song stay on the phone in case you add it again.';
  });
  $('backupBtn').addEventListener('click', backup);
  $('restoreFile').addEventListener('change', function () { restore(this.files && this.files[0]); this.value = ''; });
  $('appVersion').textContent = APP_VERSION;

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { stopM(); stopScroll(); if (ck.on) ckEnd(); if (cd.on) cdEnd(false); if (kd.on) kdEnd(); if (vf.cap) vfEnd(false); if (recording) stopRec(); var bp = player(); if (bp && bt.kind === 'file') bp.pause(); }
    else if (scrolling) wakeOn();
  });

  /* ---------- install hint and offline ---------- */
  var standalone = window.navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  var ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios && !standalone && !store.get('installHintDone', false)) $('installHint').hidden = false;
  $('installClose').addEventListener('click', function () { store.set('installHintDone', true); $('installHint').hidden = true; });

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    var reloading = false;
    navigator.serviceWorker.register('sw.js').then(function (reg) {
      var offer = function (w) {
        toast('A new version of the app is ready.', 'Update', function () { w.postMessage('skipWaiting'); });
      };
      if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
      reg.addEventListener('updatefound', function () {
        var w = reg.installing;
        if (!w) return;
        w.addEventListener('statechange', function () { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
      });
    }).catch(function () {});
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (reloading || recording) return;
      reloading = true; location.reload();
    });
  }

  /* ---------- what the lesson, coach, stage and studio modules can see and do ---------- */
  function plIsOn() { return pl.mode === 'track' ? !!(plTrackReady() && plTrackReady().playing()) : pa.on; }
  function unitText(u) { return u ? u.els[u.els.length - 1].textContent.trim() : ''; }
  window.OSBApp = {
    setSong: setSong, isHead: isHead, isChordLine: isChordLine, degreeFor: degreeFor, degName: function (d, k) { return chordFromDeg(d, ((k % 12) + 12) % 12); }, chartKeys: chartKeys, ytId: parseYt, keyList: function () { return KEYLABEL; }, keyName: keyName,
    track: { get: getTrack, put: putTrack, del: delTrack }, swapTrack: swapTrack, hasFile: function () { return bt.kind === 'file' && bt.song === song.id; }, remove: removeSong, set: getSet,
    saveSong: function (s, put) {   // one write for the song and everything timed to its recording
      var c = cleanSong(s), was = imported(), imp = was.filter(function (x) { return x.id !== c.id; }), bad = false; imp.push(c);
      if (store.set('imported', imp) === false) bad = true; Object.keys(put || {}).forEach(function (k) { if (!bad && store.set(c.id + ':' + k, put[k]) === false) bad = true; });
      if (bad) { store.set('imported', was); throw new Error('this device has no room left for another song'); }
      SONGS = allSongs(); if (bt.song === c.id) { btUnload(); bt.song = null; }
    },
    tabs: function (id) { id = id || song.id; var t = store.get(id + ':tabs', null), o; if (Array.isArray(t)) return t; o = store.get(id + ':tab', null); return o && o.text && o.text.trim() ? [{ name: 'My tab', text: o.text, per: o.per || 4, bpm: o.bpm || 0 }] : []; },
    keyOf: function (s) { return KEYLABEL[((s.key % 12) + 12) % 12] + (s.minor ? 'm' : ''); },
    song: function () { return song; }, songs: function () { return SONGS; }, key: function () { return state.key; }, capo: cap, store: store, sk: sk, esc: esc, fmtDur: fmtDur, toast: toast,
    ctx: getCtx, audioSession: audioSession, wakeOn: wakeOn, wakeOff: wakeOff, setView: setView, decode: decodeAudio, takesFor: takesFor, getTake: getTake, putTake: putTake, newId: newId, renderTakes: renderTakes, askPersist: askPersist,
    pcs: function (n) { if (Inst.is()) return Inst.pcs(n); var s = shapeFor(n), o = {}; if (s) s.f.forEach(function (f, i) { if (f >= 0) o[(OPENM[i] + f + state.capo + 120) % 12] = 1; }); return Object.keys(o).map(Number); },
    bars: paBars, shape: paShape, shapeFor: shapeFor, svgFor: svgFor, parseChord: parseChord, board: plBoardFor, checkChord: function (n) { setView('chart'); $('ckPanel').scrollIntoView({ block: 'center' }); ckRun(n); },
    chordName: function (deg, capo) { return chordFromDeg(deg, ((state.key - capo) % 12 + 12) % 12); },
    setCapo: function (c) { state.capo = c; store.set(sk('capo'), c); $('capoSel').value = String(c); renderMap(); renderShapes(); tellRiffs(); if (pl.g3d) pl.g3d.setCapo(c); },
    easy: easyOn, easyName: easyName, setEasy: function (v) { store.set(sk('easy'), !!v); if (view === 'play') plRender(); },
    pos: function () { return { on: plIsOn(), b: pl.at ? pl.at.b : -1, frac: pl.at ? pl.at.frac : 0, note: pl.at ? pl.at.note : '', beats: pl.beats, barMs: pl.barMs || pl.beats * 60000 / (song.bpm || 90), mode: pl.mode, total: pl.bars.length }; },
    lyric: function () { return { cur: unitText(pl.units[pl.unit]), next: unitText(pl.units[pl.unit + 1]) }; },
    play: function (o) {   // o: {from:'all'|section, loop, speed}
      setView('play'); if (plIsOn()) { if (pl.mode === 'track') plTrackReady().pause(); else paStop(); }
      if (o) { if (o.from != null) $('plFrom').value = String(o.from); if (o.loop != null) $('plLoop').checked = o.loop; if (o.speed) { plEnsureOpt($('plSpeed'), o.speed); plApplySpeed(o.speed); plEnsureOpt($('plSpeed'), o.speed); } }
      if (pl.mode === 'track') plStartTrack(true); else plStartBand();
    },
    drill: function (a, b) {
      setView('prep'); $('cdSection').open = true; if (cd.on) cdEnd(false);
      [['cdA', a], ['cdB', b]].forEach(function (p) { var s = $(p[0]); if (![].some.call(s.options, function (o) { return o.value === p[1]; })) s.add(new Option(p[1], p[1])); s.value = p[1]; });
      cdBest(); setTimeout(function () { $('cdSection').scrollIntoView({ block: 'start' }); }, 60);
    },
    toggle: function () { $('plGo').click(); }, restart: function () { $('plRestart').click(); },
    stop: function () { if (!plIsOn()) return; if (pl.mode === 'track') plTrackReady().pause(); else paStop(); },
    useBand: function () { var b = $('plMode').querySelector('[data-m=band]'); if (pl.mode === 'band') return false; b.click(); return true; },
    useTrack: function () { var b = $('plMode').querySelector('[data-m=track]'); if (!b.disabled) b.click(); }
  };

  /* ---------- start ---------- */
  if (!song) { $('songTitle').textContent = 'No songs yet'; return; }
  setSong(store.get('song', song.id));
  setView(view);
  document.dispatchEvent(new CustomEvent('osb:ready'));
  $('goGuide').addEventListener('click', function () { store.set('guidePage', ''); setView('guide'); });
  document.querySelectorAll('[data-course]').forEach(function (b) { b.addEventListener('click', function () { store.set('guidePage', 'course'); setView('guide'); }); });
  $('wkAdd').addEventListener('click', function () { setView('songs'); window.SongIn.open(); });
  $('workOn').addEventListener('click', function (e) {
    var b = e.target.closest('[data-copy]'); if (!b) return; var code = b.parentNode.querySelector('code');
    function pick() { var r = document.createRange(), s = getSelection(); r.selectNodeContents(code); s.removeAllRanges(); s.addRange(r); toast('Press and hold the highlighted words to copy them.'); }
    if (!navigator.clipboard) return pick();
    navigator.clipboard.writeText(b.dataset.copy).then(function () { toast('Copied. Paste it into Claude and finish the line.'); }, pick);
  });
  $('plEdit').addEventListener('click', function () { window.SongIn.open(song.id); });
  $('rl-learn').addEventListener('click', function () { window.Learn.riff(window.RiffLab.riff()); });
  document.addEventListener('osb:inst', function () {   // guitar to piano or back: every chart, diagram and 3D view follows
    state.pat = 0; renderHeader(); renderMap(); renderShapes(); renderPattern(); if (view === 'chart') renderLyricsView(); if (pl.g3d) { pl3dSay(); pl.g3d.setCapo(state.capo); } tellRiffs(); if (view === 'play') plRender(); paintSkin(); if (view === 'chords') chSetMode('find'); if (window.Home) { window.Home.song(); if (view === 'songs') window.Home.show(); }
    toast(Inst.is() ? 'Piano. Chords now show the keys they sound in.' : 'Guitar. Chords are back to your shapes and capo.');
  });
  function paintSkin() { var n = store.get('skin', 'neon') !== 'classic'; document.querySelectorAll('[data-skin]').forEach(function (b) { b.textContent = Inst.is() ? (n ? 'Wooden piano' : 'Neon piano') : n ? 'Wooden guitar' : 'Electric guitar'; }); }
  document.querySelectorAll('[data-skin]').forEach(function (b) { b.addEventListener('click', function () { var s = store.get('skin', 'neon') === 'classic' ? 'neon' : 'classic'; store.set('skin', s); paintSkin(); document.dispatchEvent(new CustomEvent('osb:skin', { detail: s })); }); });
  paintSkin();
})();
