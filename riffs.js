/* Riff Lab for Open Mic Songbook: a fretboard, backing tracks and a riff builder. Settings and your riff are saved on this device (osb:riff). */
(function () {
'use strict';

const $ = id => document.getElementById('rl-' + id);
const NS = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const NF = ['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
const KEYS = [['C',0,0],['Db',1,1],['D',2,0],['Eb',3,1],['E',4,0],['F',5,1],['F#',6,0],['G',7,0],['Ab',8,1],['A',9,0],['Bb',10,1],['B',11,0]];
const OPEN = [40,45,50,55,59,64];                 // low E to high e (MIDI)
const STRN = ['E','A','D','G','B','e'];
const IVN = ['1','♭2','2','♭3','3','4','♭5','5','♭6','6','♭7','7'];
const SCALES = {
  minpent:{name:'Minor pentatonic', iv:[0,3,5,7,10]},
  majpent:{name:'Major pentatonic', iv:[0,2,4,7,9]},
  blues:{g:'Blues', name:'Minor blues', iv:[0,3,5,6,7,10]},
  minor:{name:'Natural minor', iv:[0,2,3,5,7,8,10]},
  major:{name:'Major', iv:[0,2,4,5,7,9,11]},
  dorian:{g:'Jazz and grooves', name:'Dorian', iv:[0,2,3,5,7,9,10]},
  mixo:{g:'Major', name:'Mixolydian', iv:[0,2,4,5,7,9,10]}
};
const QUAL = {M:{s:'',iv:[0,4,7]}, m:{s:'m',iv:[0,3,7]}, '7':{s:'7',iv:[0,4,7,10]}, m7:{s:'m7',iv:[0,3,7,10]}, M7:{s:'maj7',iv:[0,4,7,11]}};
const PROGS = {
  epic:{g:'Minor', name:'i  ♭VI  ♭III  ♭VII (minor rock)', scale:'minpent', feel:'straight', bpm:100, ch:[[0,'m'],[8,'M'],[3,'M'],[10,'M']]},
  andal:{g:'Minor', name:'i  ♭VII  ♭VI  V (Andalusian)', scale:'minpent', feel:'straight', bpm:96, ch:[[0,'m'],[10,'M'],[8,'M'],[7,'M']]},
  heavy:{g:'Minor', name:'i  i  ♭VI  ♭VII (heavy)', scale:'minpent', feel:'straight', bpm:110, ch:[[0,'m'],[0,'m'],[8,'M'],[10,'M']]},
  mblues:{g:'Blues', name:'Minor blues, 12 bars', scale:'blues', feel:'shuffle', bpm:84, ch:[[0,'m7'],[0,'m7'],[0,'m7'],[0,'m7'],[5,'m7'],[5,'m7'],[0,'m7'],[0,'m7'],[8,'7'],[7,'7'],[0,'m7'],[7,'7']]},
  blues:{name:'Blues, 12 bars: I7 IV7 V7', scale:'blues', feel:'shuffle', bpm:92, ch:[[0,'7'],[0,'7'],[0,'7'],[0,'7'],[5,'7'],[5,'7'],[0,'7'],[0,'7'],[7,'7'],[5,'7'],[0,'7'],[7,'7']]},
  pop:{g:'Major', name:'I  V  vi  IV (pop)', scale:'majpent', feel:'straight', bpm:104, ch:[[0,'M'],[7,'M'],[9,'m'],[5,'M']]},
  rock:{g:'Major', name:'I  IV  V  IV (classic rock)', scale:'majpent', feel:'straight', bpm:112, ch:[[0,'M'],[5,'M'],[7,'M'],[5,'M']]},
  fifties:{g:'Major', name:'I  vi  IV  V (fifties)', scale:'majpent', feel:'straight', bpm:90, ch:[[0,'M'],[9,'m'],[5,'M'],[7,'M']]},
  dorian:{name:'i7  IV7 (dorian groove)', scale:'dorian', feel:'straight', bpm:98, ch:[[0,'m7'],[5,'7']]},
  canon:{g:'Major', name:'I  V  vi  iii  IV  I  IV  V (canon)', scale:'majpent', feel:'straight', bpm:80, ch:[[0,'M'],[7,'M'],[9,'m'],[4,'m'],[5,'M'],[0,'M'],[5,'M'],[7,'M']]},
  epic2:{g:'Minor', name:'i  ♭III  ♭VII  iv (anthem)', scale:'minpent', feel:'straight', bpm:100, ch:[[0,'m'],[3,'M'],[10,'M'],[5,'m']]},
  mixo:{name:'I  ♭VII  IV  I (mixolydian rock)', scale:'mixo', feel:'straight', bpm:108, ch:[[0,'M'],[10,'M'],[5,'M'],[0,'M']]},
  funk:{g:'Jazz and grooves', name:'i7  i7  IV7  i7 (funk vamp)', scale:'dorian', feel:'straight', bpm:100, ch:[[0,'m7'],[0,'m7'],[5,'7'],[0,'m7']]},
  quick:{g:'Blues', name:'Quick-change blues, 12 bars', scale:'blues', feel:'shuffle', bpm:100, ch:[[0,'7'],[5,'7'],[0,'7'],[0,'7'],[5,'7'],[5,'7'],[0,'7'],[0,'7'],[7,'7'],[5,'7'],[0,'7'],[7,'7']]},
  eight:{g:'Blues', name:'8-bar blues: I7 V7 IV7 IV7 I7 V7 I7 V7', scale:'blues', feel:'shuffle', bpm:88, ch:[[0,'7'],[7,'7'],[5,'7'],[5,'7'],[0,'7'],[7,'7'],[0,'7'],[7,'7']]},
  ballad:{g:'Minor', name:'i  ♭VI  iv  V (ballad)', scale:'minor', feel:'straight', bpm:74, ch:[[0,'m'],[8,'M'],[5,'m'],[7,'M']]},
  sadpop:{g:'Major', name:'vi  IV  I  V (sad pop)', scale:'majpent', feel:'straight', bpm:98, ch:[[9,'m'],[5,'M'],[0,'M'],[7,'M']]},
  one45:{g:'Major', name:'I  IV  V', scale:'majpent', feel:'straight', bpm:100, ch:[[0,'M'],[5,'M'],[7,'M']]},
  one455:{g:'Major', name:'I  IV  V  V', scale:'majpent', feel:'straight', bpm:100, ch:[[0,'M'],[5,'M'],[7,'M'],[7,'M']]},
  one116:{g:'Major', name:'I  I  IV  VI (major VI)', scale:'majpent', feel:'straight', bpm:100, ch:[[0,'M'],[0,'M'],[5,'M'],[9,'M']]},
  four5four:{g:'Major', name:'IV  V  iv', scale:'majpent', feel:'straight', bpm:92, ch:[[5,'M'],[7,'M'],[5,'m']]},
  five:{g:'Major', name:'I  III  IV  V  vi', scale:'majpent', feel:'straight', bpm:100, ch:[[0,'M'],[4,'M'],[5,'M'],[7,'M'],[9,'m']]},
  ii5:{g:'Jazz and grooves', name:'ii  V  I', scale:'major', feel:'straight', bpm:96, ch:[[2,'m'],[7,'M'],[0,'M']]},
  ii5j:{g:'Jazz and grooves', name:'ii7  V7  Imaj7 (jazz voicings)', scale:'major', feel:'straight', bpm:100, ch:[[2,'m7'],[7,'7'],[0,'M7']]},
  custom:{g:'Yours', name:'Build your own…', scale:'majpent', feel:'straight', bpm:100, ch:[[0,'M'],[5,'M'],[7,'M'],[0,'M']]}
};
const GROUPS = ['Major', 'Minor', 'Blues', 'Jazz and grooves', 'Yours'];
const CHORDS = [[0,'M'],[2,'m'],[4,'m'],[5,'M'],[7,'M'],[9,'m'],[11,'m'],[0,'7'],[2,'7'],[4,'7'],[5,'7'],[7,'7'],[9,'7'],
  [0,'m'],[0,'m7'],[2,'m7'],[4,'m7'],[5,'m'],[5,'m7'],[7,'m'],[9,'m7'],[0,'M7'],[5,'M7'],
  [1,'M'],[3,'M'],[8,'M'],[10,'M'],[2,'M'],[4,'M'],[9,'M']];
// Recipes: rs = string the root sits on, notes = semitones above that root (null = rest, [semitones, extra strings up] to force a shape)
const RECIPES = {
  chug:{name:'Rock chug', rs:0, notes:[0,0,3,0,0,5,3,0], notes2:[0,0,3,0,0,5,6,5]},
  walk:{name:'Blues walk', rs:1, notes:[0,3,5,6,7,6,5,3], notes2:[0,3,5,6,7,10,12,10]},
  run:{name:'Pentatonic run', rs:0, notes:[0,3,5,7,10,12,10,7], notes2:[12,10,7,5,3,5,3,0]},
  oct:{name:'Octave bounce', rs:1, notes:[[0,0],[12,2],[0,0],[12,2],[3,0],[15,2],[3,0],[15,2]], notes2:[[0,0],[12,2],[0,0],[12,2],[5,0],[17,2],[3,0],[15,2]]},
  qa:{name:'Question and answer', rs:0, notes:[0,null,3,null,5,3,0,null], notes2:[0,null,3,null,5,7,5,3]},
  metal:{name:'Metal pedal point', rs:0, notes:[0,0,0,3,0,0,5,6], notes2:[0,0,0,3,0,0,6,5]},
  funk:{name:'Funk stabs', rs:1, notes:[0,null,0,3,null,5,3,null], notes2:[0,null,0,3,null,5,7,5]},
  boogie:{name:'Boogie shuffle', rs:0, notes:[0,7,9,10,9,7,0,null], notes2:[0,7,9,10,12,10,9,7]},
  desc:{name:'Descending lick', rs:1, notes:[12,10,7,5,7,5,3,0], notes2:[15,12,10,12,10,7,5,0]},
  sync:{name:'Syncopated rock', rs:0, notes:[0,null,0,0,null,3,5,null], notes2:[0,null,0,0,null,3,5,7]},
  arp:{name:'Arpeggio ripple (minor)', rs:1, notes:[0,3,7,12,7,3,0,null], notes2:[0,3,7,12,15,12,7,3]},
  majhook:{name:'Major pentatonic hook', rs:1, notes:[0,2,4,7,4,2,0,null], notes2:[0,2,4,7,9,7,4,2]}
};
/* time signatures: spb = 8th-note steps per bar. In 6/8 the tempo counts the two dotted-quarter beats. */
const TS = {
  '4/4':{spb:8, beats:4, hd:['1','&','2','&','3','&','4','&']},
  '3/4':{spb:6, beats:3, hd:['1','&','2','&','3','&']},
  '6/8':{spb:6, beats:2, hd:['1','2','3','4','5','6']}
};
/* backing styles: one character per step.
   c chords: D long strum, d short strum, u up-strum, 0-3 arpeggio note (root, 3rd, 5th, top)
   b bass: r root, f fifth, o octave   k kick   s snare, r rim   h hat, g quiet hat, o open hat */
const STYLES = {
  rock:{name:'Rock', dv:1, p:{
    '4/4':{c:'D...D...', b:'r.r.r.f.', k:'k...kk..', s:'..s...s.', h:'hghghghg'},
    '3/4':{c:'D...D.', b:'r.r.f.', k:'k.....', s:'..s.s.', h:'hghghg'},
    '6/8':{c:'D..D..', b:'r..f..', k:'k.....', s:'...s..', h:'hgghgg'}}},
  boom:{name:'Country boom-chuck', dv:.8, p:{
    '4/4':{c:'..d...d.', b:'r...f...', k:'k...k...', s:'..r...r.', h:'........'},
    '3/4':{c:'..d.d.', b:'r.....', k:'k.....', s:'..r.r.', h:'......'},
    '6/8':{c:'.dd.dd', b:'r..f..', k:'k..k..', s:'...r..', h:'......'}}},
  folk:{name:'Folk strum', dv:.6, p:{
    '4/4':{c:'D.du.udu', b:'r...f...', k:'k.......', s:'..r...r.', h:'........'},
    '3/4':{c:'D.du.u', b:'r...f.', k:'k.....', s:'..r.r.', h:'......'},
    '6/8':{c:'D..d.u', b:'r..f..', k:'k.....', s:'...r..', h:'......'}}},
  ballad:{name:'Ballad (arpeggios)', dv:.55, p:{
    '4/4':{c:'01232123', b:'r...f...', k:'k.......', s:'..r...r.', h:'........'},
    '3/4':{c:'012321', b:'r.....', k:'k.....', s:'......', h:'......'},
    '6/8':{c:'012321', b:'r..f..', k:'k.....', s:'...r..', h:'......'}}},
  half:{name:'Half-time rock', dv:1, p:{
    '4/4':{c:'D.......', b:'r.r...f.', k:'k....k..', s:'....s...', h:'hghghghg'},
    '3/4':{c:'D.....', b:'r.....', k:'k.....', s:'....s.', h:'hghghg'},
    '6/8':{c:'D.....', b:'r..f..', k:'k.....', s:'...s..', h:'hgghgg'}}},
  funk:{name:'Funk', dv:1, p:{
    '4/4':{c:'D..dd..d', b:'r.rr..f.', k:'k..k..k.', s:'..s.r.s.', h:'hghghgho'},
    '3/4':{c:'D.d.dd', b:'r.r.f.', k:'k..k..', s:'..s.s.', h:'hghghg'},
    '6/8':{c:'D.dd.d', b:'r.rr.r', k:'k.....', s:'...s..', h:'hhhhhh'}}},
  reggae:{name:'Reggae offbeat', dv:1, p:{
    '4/4':{c:'.d.d.d.d', b:'r.r...f.', k:'....k...', s:'....r...', h:'.h.h.h.h'},
    '3/4':{c:'.d.d.d', b:'r...f.', k:'....k.', s:'....r.', h:'.h.h.h'},
    '6/8':{c:'.d..d.', b:'r..f..', k:'...k..', s:'...r..', h:'.h.h.h'}}}
};
const NUMS = ['I','♭II','II','♭III','III','IV','♭V','V','♭VI','VI','♭VII','VII'];
const ROLE = ['R','♭2','2','♭3','3','4','♭5','5','♭6','6','♭7','7'];

const state = {
  key:9, scale:'minpent', prog:'epic', feel:'straight', bpm:100, pos:0, labels:'names', vol:.7, view:'scale', len:8, bars:1, ts:'4/4', style:'rock', capo:0,
  mix:{drums:true,bass:true,chords:true,riff:true},
  riff:Array(8).fill(null), cursor:0, sel:0, playing:false, step:-1, showOrder:true, shape:'', countIn:true, sound:'guitar', fx:'room', loop:false, loopDrums:false, loopBar:0
};

const TUNINGS = {
  std:{name:'Standard (E A D G B E)', m:[40,45,50,55,59,64]},
  dropd:{name:'Drop D (D A D G B E)', m:[38,45,50,55,59,64]},
  half:{name:'Half step down (E♭ A♭ D♭ G♭ B♭ E♭)', m:[39,44,49,54,58,63]},
  dadgad:{name:'DADGAD (D A D G A D)', m:[38,45,50,55,57,62]},
  openG:{name:'Open G (D G D G B D)', m:[38,43,50,55,59,62]},
  openD:{name:'Open D (D A D F♯ A D)', m:[38,45,50,54,57,62]}
};
const SOUNDS = {guitar:'Plucked guitar', electric:'Clean electric', pad:'Soft pad', organ:'Organ', keys:'Electric piano'};
const FX = {dry:'Dry', room:'Room', hall:'Hall', chorus:'Chorus', echo:'Echo', crunch:'Amp crunch', lead:'Lead (crunch + echo)'};
const tun = {on:false, stream:null, src:null, an:null, buf:null, raf:0, last:0, hist:[], silent:99, cents:0, mode:'guitar', tuning:'std'};

/* ---------- helpers ---------- */
function numeral(off, q){
  let n = NUMS[off]; if (q === 'm' || q === 'm7') n = n.toLowerCase();
  return n + (q === '7' || q === 'm7' ? '7' : q === 'M7' ? 'maj7' : '');
}
const spell = pc => ((KEYS[state.key][2] ? NF : NS)[((pc % 12) + 12) % 12]);
let cond = null;   // the songbook's play-along: a one-off progression that overrides the Riff Lab settings while it plays
const prog = () => cond ? cond.prog : PROGS[state.prog];
function chordAt(i){
  const list = prog().ch, c = list[((i % list.length) + list.length) % list.length];
  const root = (state.key + c[0]) % 12, q = QUAL[c[1]];
  const num = numeral(c[0], c[1]);
  return {off:c[0], root, q:c[1], name:spell(root) + q.s, num, pcs:q.iv.map(i => (root + i) % 12)};
}
const spb = () => TS[state.ts].spb;
const recalcLen = () => { state.len = state.bars * spb(); };
const fretLabel = f => f < state.capo ? '×' : f - state.capo;   // frets are stored from the nut; shown from the capo
function inWindow(f, w){ return [-12,0,12].some(k => f >= w[0] + k && f <= w[1] + k); }
function posWindows(){
  const iv = SCALES[state.scale].iv, rf = ((state.key - 4) % 12 + 12) % 12, out = [];
  for (let f = rf; f < rf + 12; f++) if (iv.includes(f - rf)) out.push([f - 1, f + 3]);
  return out;
}

/* ---------- fretboard ---------- */
const noteEls = new Map();
function renderFretboard(){
  const nutX = 70, endX = 984, fw = (endX - nutX) / 15, top = 30, gap = 34;
  const X = f => f === 0 ? nutX - 26 : nutX + (f - .5) * fw, Y = s => top + (5 - s) * gap;
  const iv = SCALES[state.scale].iv, wins = posWindows(), win = state.pos ? wins[state.pos - 1] : null;
  let h = `<rect x="${nutX}" y="${top - 16}" width="${endX - nutX}" height="${5 * gap + 32}" rx="5" fill="var(--rl-wood)"/>`;
  for (let f = 1; f <= 15; f++){
    h += `<line x1="${nutX + f * fw}" x2="${nutX + f * fw}" y1="${top - 16}" y2="${top + 5 * gap + 16}" stroke="var(--rl-fret)" stroke-width="2"/>`;
    h += `<text x="${X(f)}" y="${top + 5 * gap + 38}" text-anchor="middle" font-size="12" fill="var(--muted)">${f}</text>`;
  }
  h += state.capo
    ? `<rect x="${nutX - 6}" y="${top - 20}" width="12" height="${5 * gap + 40}" rx="5" fill="var(--amber)"/>`
    : `<rect x="${nutX - 3}" y="${top - 16}" width="6" height="${5 * gap + 32}" fill="var(--rl-marker)"/>`;
  [3,5,7,9,15].forEach(f => h += `<circle cx="${X(f)}" cy="${top + 2.5 * gap}" r="6" fill="var(--rl-marker)" opacity=".5"/>`);
  h += `<circle cx="${X(12)}" cy="${top + 1.5 * gap}" r="6" fill="var(--rl-marker)" opacity=".5"/><circle cx="${X(12)}" cy="${top + 3.5 * gap}" r="6" fill="var(--rl-marker)" opacity=".5"/>`;
  for (let s = 0; s < 6; s++){
    h += `<line x1="${nutX - 50}" x2="${endX}" y1="${Y(s)}" y2="${Y(s)}" stroke="var(--rl-string)" stroke-width="${(2.6 - s * .32).toFixed(2)}"/>`;
    h += `<text x="12" y="${Y(s)}" dy=".35em" font-size="12" font-weight="600" fill="var(--muted)">${STRN[s]}</text>`;
  }
  const inRiff = new Map();
  state.riff.forEach((n, i) => { if (n){ const k = n.s + ',' + n.f; if (!inRiff.has(k)) inRiff.set(k, []); inRiff.get(k).push(i + 1); } });
  let notes = '', badges = '';
  const allPcs = new Set(); prog().ch.forEach((_, i) => chordAt(i).pcs.forEach(p => allPcs.add(p)));
  for (let s = 0; s < 6; s++) for (let fr = 0; fr <= 15; fr++){
    const f = fr + state.capo, pc = (OPEN[s] + f) % 12, d = ((pc - state.key) % 12 + 12) % 12, scaled = iv.includes(d), k = s + ',' + f;
    const extra = !scaled && !inRiff.has(k); if (extra && !allPcs.has(pc)) continue;
    const dim = win && !inWindow(f, win), cls = ['n']; if (d === 0) cls.push('root'); if (extra) cls.push('xtra'); else if (!scaled) cls.push('out'); if (dim) cls.push('dim');
    const lab = state.labels === 'names' ? spell(pc) : state.labels === 'ivs' ? IVN[d] : '';
    notes += `<g class="${cls.join(' ')}" data-s="${s}" data-f="${f}" data-pc="${pc}"><circle class="ring" cx="${X(fr)}" cy="${Y(s)}" r="15"/><circle class="d" cx="${X(fr)}" cy="${Y(s)}" r="12.5"/><text x="${X(fr)}" y="${Y(s)}" dy=".35em" text-anchor="middle">${lab}</text></g>`;
    if (inRiff.has(k) && state.showOrder){
      const t = inRiff.get(k).join('·'), w = 10 + 6 * t.length;
      badges += `<g class="badge" pointer-events="none"><rect x="${X(fr) + 12 - w / 2}" y="${Y(s) - 22}" width="${w}" height="15" rx="7.5"/><text x="${X(fr) + 12}" y="${Y(s) - 14.5}" dy=".35em" text-anchor="middle">${t}</text></g>`;
    }
  }
  $('board').classList.toggle('view-chord', state.view === 'chord');
  $('board').innerHTML = h + notes + badges + '<g id="rl-cs"></g>';
  noteEls.clear();
  $('board').querySelectorAll('.n').forEach(g => noteEls.set(g.dataset.s + ',' + g.dataset.f, g));
  paintChord(); paintHit(); save();
}
function paintChord(){
  const c = chordAt(state.sel), set = new Set(c.pcs);
  paintShape();
  noteEls.forEach(g => g.classList.toggle('chord', set.has(+g.dataset.pc)));
  $('chordinfo').innerHTML = `<b>${c.name}</b> &nbsp;chord notes: ${c.pcs.map(spell).join('  ')}. End your phrases on these.`;
  $('strip').querySelectorAll('.rl-bar').forEach((b, i) => b.classList.toggle('on', i === state.sel));
  $('strip').querySelectorAll('.rl-bar').forEach((b, i) => b.classList.toggle('loop', state.loop && i === state.loopBar));
  if (state.labels === 'role') noteEls.forEach(g => { g.querySelector('text').textContent = ROLE[((+g.dataset.pc - c.root) % 12 + 12) % 12]; });
  document.dispatchEvent(new CustomEvent('rl:board', {detail:{capo:state.capo}}));
}

/* ---------- chord shapes up the neck: the five moveable forms of the current chord ---------- */
/* each form: [string the root sits on, frets above that root fret for the six strings, null = muted] */
const FORMS = {
  M:{E:[0,[0,2,2,1,0,0]], A:[1,[null,0,2,2,2,0]], D:[2,[null,null,0,2,3,2]], C:[1,[null,0,-1,-3,-2,-3]], G:[0,[0,-1,-3,-3,-3,0]]},
  m:{E:[0,[0,2,2,0,0,0]], A:[1,[null,0,2,2,1,0]], D:[2,[null,null,0,2,3,1]]},
  '7':{E:[0,[0,2,0,1,0,0]], A:[1,[null,0,2,0,2,0]], D:[2,[null,null,0,2,1,2]], C:[1,[null,0,-1,0,-2,-3]], G:[0,[0,-1,-3,-3,-3,-2]]},
  m7:{E:[0,[0,2,0,0,0,0]], A:[1,[null,0,2,0,1,0]], D:[2,[null,null,0,2,1,1]]},
  M7:{E:[0,[0,2,1,1,0,0]], A:[1,[null,0,2,1,2,0]], D:[2,[null,null,0,2,2,2]], C:[1,[null,0,-1,-3,-3,-3]], G:[0,[0,-1,-3,-3,-3,-1]]}
};
function paintShape(){
  const g = document.getElementById('rl-cs'), info = $('shapeinfo'); if (!g) return;
  const clear = msg => { g.innerHTML = ''; info.textContent = msg || ''; };
  if (!state.shape) return clear();
  const c = chordAt(state.sel), t = (FORMS[c.q] || {})[state.shape];
  if (!t) return clear(c.name + ' has no ' + state.shape + ' form here. ' + (c.q === 'm' || c.q === 'm7' ? 'Minor chords use the E, D and A forms.' : 'Try another form.'));
  const rs = t[0], offs = t[1], fr0 = offs.filter(o => o !== null);
  let f = ((c.root - OPEN[rs] % 12) % 12 + 12) % 12;
  while (f + Math.min(...fr0) < state.capo) f += 12;
  if (f + Math.max(...fr0) > 15 + state.capo) return clear('The ' + state.shape + ' form of ' + c.name + ' runs off the end of the board.');
  const nutX = 70, fw = (984 - 70) / 15, top = 30, gap = 34;
  const X = n => n === 0 ? nutX - 26 : nutX + (n - .5) * fw, Y = s => top + (5 - s) * gap;
  let out = '', rel = [];
  offs.forEach((o, s) => {
    if (o === null){ out += `<text class="mute" x="${X(0)}" y="${Y(s)}" dy=".35em" text-anchor="middle">×</text>`; rel.push('x'); return; }
    const fret = f + o, n = fret - state.capo, pc = (OPEN[s] + fret) % 12, role = ROLE[((pc - c.root) % 12 + 12) % 12];
    out += `<g class="${role === 'R' ? 'r' : ''}"><circle cx="${X(n)}" cy="${Y(s)}" r="14"/><text x="${X(n)}" y="${Y(s)}" dy=".35em" text-anchor="middle">${role}</text></g>`;
    rel.push(n);
  });
  g.innerHTML = `<g class="cs" pointer-events="none">${out}</g>`;
  const nums = rel.filter(x => x !== 'x'), where = nums.indexOf(0) >= 0 ? ', open position' : ', starting at fret ' + Math.min(...nums);
  info.textContent = c.name + ', ' + state.shape + ' form' + where + '. Frets from the low string: ' + rel.join(' ') + '.';
}

let hitEl = null;
function paintHit(){
  if (hitEl) hitEl.classList.remove('hit'); hitEl = null;
  const n = state.playing && state.step >= 0 ? state.riff[state.step] : null;
  if (n && state.mix.riff){ hitEl = noteEls.get(n.s + ',' + n.f) || null; if (hitEl) hitEl.classList.add('hit'); }
  if (hitEl) document.dispatchEvent(new CustomEvent('rl:hit', {detail:{s:n.s, f:n.f}}));
  $('tab').querySelectorAll('.rl-cell').forEach(c => {
    const st = +c.dataset.step;
    c.classList.toggle('cur', state.playing && st === state.step);
    c.classList.toggle('sel', !state.playing && st === state.cursor);
  });
}

/* ---------- strip, positions, tab ---------- */
function renderStrip(){
  const n = prog().ch.length;
  $('strip').innerHTML = Array.from({length:n}, (_, i) => { const c = chordAt(i); return `<button type="button" class="rl-bar" data-i="${i}" aria-label="Bar ${i + 1}: ${c.name}"><span class="rl-num">${c.num}</span><span class="rl-nm">${c.name}</span></button>`; }).join('');
  if (state.sel >= n) state.sel = 0;
  if (state.loopBar >= n) state.loopBar = 0;
}
function renderPositions(){
  const n = SCALES[state.scale].iv.length;
  if (state.pos > n) state.pos = 0;
  $('positions').innerHTML = '<span class="rl-lbl">Position</span>' + ['All', ...Array.from({length:n}, (_, i) => i + 1)].map((t, i) => `<button type="button" data-p="${i}" aria-pressed="${state.pos === i}">${t}</button>`).join('');
}
function renderTab(){
  let out = ''; const sp = spb(), pn = window.Inst.is();
  if (pn){   // at the piano a riff reads top to bottom by pitch, one row for each note it uses
    const rows = [...new Set(state.riff.slice(0, state.len).filter(Boolean).map(n => OPEN[n.s] + n.f))].sort((a, b) => b - a); if (!rows.length) rows.push(null);
    for (let blk = 0; blk < state.bars; blk++){
      let h = '<span></span>' + TS[state.ts].hd.map(t => `<span class="rl-hd">${t}</span>`).join('');
      rows.forEach(m => { const nm = m == null ? '' : window.Inst.name(m); h += `<span class="rl-sl">${nm}</span>`; for (let j = 0; j < sp; j++){ const i = blk * sp + j, n = state.riff[i], here = n && OPEN[n.s] + n.f === m; h += `<button type="button" class="rl-cell${here ? ' has' : ''}" data-step="${i}" aria-label="Step ${i + 1}${here ? ', ' + nm : ''}">${here ? nm : '–'}</button>`; } });
      out += `<div>${state.bars > 1 ? `<div class="rl-bt">Riff bar ${blk + 1}</div>` : ''}<div class="rl-tab" style="grid-template-columns:24px repeat(${sp},minmax(0,1fr))">${h}</div></div>`;
    }
    $('tab').innerHTML = out; paintHit(); return;
  }
  for (let blk = 0; blk < state.bars; blk++){
    let h = '<span></span>' + TS[state.ts].hd.map(t => `<span class="rl-hd">${t}</span>`).join('');
    for (let s = 5; s >= 0; s--){
      h += `<span class="rl-sl">${STRN[s]}</span>`;
      for (let j = 0; j < sp; j++){ const i = blk * sp + j, n = state.riff[i], here = n && n.s === s;
        h += `<button type="button" class="rl-cell${here ? ' has' : ''}" data-step="${i}" aria-label="Step ${i + 1}, string ${STRN[s]}">${here ? fretLabel(n.f) : '–'}</button>`; }
    }
    out += `<div>${state.bars > 1 ? `<div class="rl-bt">Riff bar ${blk + 1}</div>` : ''}<div class="rl-tab" style="grid-template-columns:24px repeat(${sp},minmax(0,1fr))">${h}</div></div>`;
  }
  $('tab').innerHTML = out; paintHit();
}
function setStep(i, note){ state.riff[i] = note; state.cursor = (i + 1) % state.len; renderTab(); renderFretboard(); }

function loadRecipe(id){
  const r = RECIPES[id], rs = r.rs; let rf = ((state.key - OPEN[rs] % 12) % 12 + 12) % 12; if (rf < state.capo) rf += 12;
  const base = OPEN[rs] + rf;
  const conv = n => {
    if (n === null) return null;
    const [semi, extra] = Array.isArray(n) ? n : [n, 0], pitch = base + semi;
    let s = Math.min(5, rs + extra), f = pitch - OPEN[s];
    while (f > 14 + state.capo && s < 5){ s++; f = pitch - OPEN[s]; }
    while (f < state.capo && s > 0){ s--; f = pitch - OPEN[s]; }
    return {s, f};
  };
  const sp = spb(), a = r.notes.slice(0, sp).map(conv), b = (r.notes2 || r.notes).slice(0, sp).map(conv);   // 3/4 and 6/8 use the first six notes
  state.riff = state.bars === 2 ? a.concat(b) : a;
  state.cursor = 0; renderTab(); renderFretboard();
}

/* ---------- audio ---------- */
let ctx, master, rhythm, inst, fxn = null, noise, timer, raf, nextT, barStart, stepI, barI, barN; const queue = [];
let run = null, chk = null;   // run: stop after a set number of bars; chk: the riff checker session
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
function ensureCtx(){
  if (!ctx){
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    buildBus(); buildFx();
  }
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  if (ctx.state === 'suspended') ctx.resume();
}
/* the master bus: a gentle smile EQ, a glue compressor, then a fast limiter so loud bars never crackle.
   Drums and bass have their own bus with a touch of room, so the band sounds like it is in one place. */
function buildBus(){
  master = ctx.createGain(); master.gain.value = state.vol;
  const hp = ctx.createBiquadFilter(), low = ctx.createBiquadFilter(), mud = ctx.createBiquadFilter(), air = ctx.createBiquadFilter(), glue = ctx.createDynamicsCompressor(), make = ctx.createGain(), lim = ctx.createDynamicsCompressor();
  hp.type = 'highpass'; hp.frequency.value = 32; low.type = 'lowshelf'; low.frequency.value = 95; low.gain.value = 2;
  mud.type = 'peaking'; mud.frequency.value = 330; mud.Q.value = .8; mud.gain.value = -2; air.type = 'highshelf'; air.frequency.value = 7500; air.gain.value = 2.5;
  Object.entries({threshold:-20, knee:14, ratio:2.5, attack:.018, release:.16}).forEach(([k, v]) => { glue[k].value = v; });
  Object.entries({threshold:-3, knee:0, ratio:20, attack:.001, release:.06}).forEach(([k, v]) => { lim[k].value = v; });
  make.gain.value = .92;
  [master, hp, low, mud, air, glue, make, lim, ctx.destination].reduce((a, b) => (a.connect(b), b));
  rhythm = ctx.createGain(); rhythm.connect(master);
  const send = ctx.createGain(), room = ctx.createConvolver(); send.gain.value = .13; room.buffer = impulse(.45, 5); rhythm.connect(send); send.connect(room); room.connect(master);
  if (!noise || noise.sampleRate !== ctx.sampleRate){ noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
}
/* ---------- effects: chords and riff go through inst -> amp -> cab -> dry + chorus + echo + reverb ---------- */
function impulse(sec, decay){
  const sr = ctx.sampleRate, n = Math.floor(sr * sec), b = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++){ const d = b.getChannelData(c); let lp = 0;
    for (let i = 0; i < n; i++){ lp = lp * .55 + (Math.random() * 2 - 1) * .45; d[i] = lp * Math.pow(1 - i / n, decay) * (i < sr * .004 ? i / (sr * .004) : 1); } }
  return b;
}
function driveCurve(k){
  const n = 1024, c = new Float32Array(n);
  for (let i = 0; i < n; i++){ const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); }
  return c;
}
function buildFx(){
  inst = ctx.createGain();
  const pre = ctx.createGain(), amp = ctx.createWaveShaper(), cab = ctx.createBiquadFilter(), post = ctx.createGain();
  amp.oversample = '2x'; cab.type = 'lowpass'; cab.Q.value = .7;
  inst.connect(pre); pre.connect(amp); amp.connect(cab); cab.connect(post);
  const dry = ctx.createGain(); post.connect(dry); dry.connect(master);
  // chorus: two short delays swept by slow LFOs, panned apart
  const cho = ctx.createGain(); cho.gain.value = 0; cho.connect(master);
  [[.013, .9, -.6], [.019, 1.3, .6]].forEach(([dt, rate, pan]) => {
    const d = ctx.createDelay(.1), lfo = ctx.createOscillator(), dep = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    d.delayTime.value = dt; lfo.frequency.value = rate; dep.gain.value = .0035; lfo.connect(dep); dep.connect(d.delayTime); lfo.start();
    if (p.pan) p.pan.value = pan; post.connect(d); d.connect(p); p.connect(cho);
  });
  // echo: a dotted-8th delay with feedback through a darkening filter
  const echo = ctx.createDelay(2), fb = ctx.createGain(), dark = ctx.createBiquadFilter(), echoOut = ctx.createGain();
  dark.type = 'lowpass'; dark.frequency.value = 2600; fb.gain.value = .32; echoOut.gain.value = 0;
  post.connect(echo); echo.connect(dark); dark.connect(fb); fb.connect(echo); dark.connect(echoOut); echoOut.connect(master);
  // reverb: room and hall impulses made from decaying noise
  const rev = ctx.createConvolver(), revOut = ctx.createGain(); revOut.gain.value = 0;
  post.connect(rev); rev.connect(revOut); revOut.connect(master);
  fxn = {pre, amp, cab, post, dry, cho, echo, echoOut, rev, revOut, room:null, hall:null};
  setFx(state.fx);
}
function setFx(name){
  state.fx = FX[name] ? name : 'room';
  if (!fxn) return;
  const n = fxn, t = ctx.currentTime, to = (param, v) => param.setTargetAtTime(v, t, .03);
  const crunch = state.fx === 'crunch' || state.fx === 'lead';
  n.amp.curve = crunch ? driveCurve(state.fx === 'lead' ? 9 : 5) : null;
  to(n.pre.gain, crunch ? 3.2 : 1); to(n.post.gain, crunch ? .32 : 1);
  to(n.cab.frequency, crunch ? 4200 : 16000);
  to(n.cho.gain, state.fx === 'chorus' ? .55 : 0);
  n.echo.delayTime.setValueAtTime(Math.min(1.5, .75 * 60 / state.bpm), t);
  to(n.echoOut.gain, state.fx === 'echo' ? .42 : state.fx === 'lead' ? .3 : 0);
  const hall = state.fx === 'hall' || state.fx === 'lead', wet = {dry:0, room:.22, hall:.36, chorus:.16, echo:.12, crunch:.12, lead:.2}[state.fx];
  if (wet){ const key = hall ? 'hall' : 'room'; if (!n[key]) n[key] = hall ? impulse(2.8, 3.2) : impulse(.9, 4);
    if (n.rev.buffer !== n[key]) n.rev.buffer = n[key]; }
  to(n.revOut.gain, wet); to(n.dry.gain, state.fx === 'dry' ? 1 : .9);
}
/* plucked string (Karplus-Strong), rendered once per note and kept */
const ksCache = new Map();
function ksNote(midi){
  if (ksCache.has(midi)) return ksCache.get(midi);
  const sr = ctx.sampleRate, f = hz(midi), N = Math.max(2, Math.floor(sr / f - .5));
  const t60 = 1.4 + Math.max(0, 88 - midi) / 48 * 3.2, len = Math.floor(sr * Math.min(4.2, t60 * .9));
  const rho = Math.pow(.001, 1 / (t60 * f)), b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0);
  let mean = 0, prev = 0;
  for (let i = 0; i < N && i < len; i++){ prev = prev * .5 + (Math.random() * 2 - 1) * .5; d[i] = prev; mean += prev; }
  mean /= N; for (let i = 0; i < N && i < len; i++) d[i] -= mean;
  for (let i = N; i < len; i++) d[i] = rho * .5 * (d[i - N] + (i - N - 1 >= 0 ? d[i - N - 1] : 0));
  let peak = 0; for (let i = 0; i < N * 4 && i < len; i++) peak = Math.max(peak, Math.abs(d[i]));
  if (peak) for (let i = 0; i < len; i++) d[i] /= peak;
  const out = {buf:b, rate:f / (sr / (N + .5))}; ksCache.set(midi, out); return out;
}
function pluck(t, midi, dur, vel, bright, pan, out){
  const k = ksNote(midi), src = ctx.createBufferSource(), g = ctx.createGain(), lp = ctx.createBiquadFilter(), body = ctx.createBiquadFilter();
  src.buffer = k.buf; src.playbackRate.value = k.rate;
  lp.type = 'lowpass'; lp.Q.value = .4; lp.frequency.setValueAtTime(Math.min(12000, bright * 2.2), t); lp.frequency.exponentialRampToValueAtTime(Math.max(500, bright * .5), t + Math.max(.2, dur));
  body.type = 'peaking'; body.frequency.value = 210; body.Q.value = 1.1; body.gain.value = 4;   // a little wooden body resonance
  g.gain.setValueAtTime(vel * 1.9, t); g.gain.setTargetAtTime(.0001, t + dur, .06);
  src.connect(lp); lp.connect(body); body.connect(g); 
  if (pan && ctx.createStereoPanner){ const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out || inst || master); } else g.connect(out || inst || master);
  src.start(t); src.stop(t + dur + .5);
}
/* chord voices. 'guitar' is the original plucked sound; the others are built from simple oscillators. */
function chordNote(t, midi, dur, vel, bright = 2000){
  const kind = state.sound;
  if (kind === 'guitar' && window.Inst.is()){ window.Inst.play(ctx, t + Math.random() * .006, midi, dur, Math.min(.3, vel * 1.1), inst || master); return; }
  // two guitars, one each side and a hair apart, the way a record doubles its rhythm part
  if (kind === 'guitar'){ const h = .88 + Math.random() * .24; pluck(t + Math.random() * .004, midi, dur, vel * .72 * h, bright * h, -.55); return pluck(t + .009 + Math.random() * .006, midi, dur, vel * .66 * h, bright * 1.15, .55); }
  const f = hz(midi), g = ctx.createGain(), lp = ctx.createBiquadFilter(), end = t + dur;
  lp.type = 'lowpass'; lp.connect(g); g.connect(inst || master);
  const osc = (type, freq, to, gain) => {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; o.start(t); o.stop(end + .9);
    if (gain == null) o.connect(to); else { const x = ctx.createGain(); x.gain.value = gain; o.connect(x); x.connect(to); }
  };
  if (kind === 'electric'){            // clean, bright, a little longer than the guitar
    lp.frequency.setValueAtTime(bright * 1.8, t); lp.frequency.exponentialRampToValueAtTime(900, end);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vel * .9, t + .005); g.gain.exponentialRampToValueAtTime(.0001, end + dur * .3);
    osc('sawtooth', f, lp); osc('triangle', f * 1.004, lp);
  } else if (kind === 'pad'){          // slow swell, held for the whole chord
    lp.frequency.value = 1100;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vel * .6, t + .18); g.gain.setValueAtTime(vel * .6, end); g.gain.exponentialRampToValueAtTime(.0001, end + .6);
    osc('sawtooth', f * .997, lp); osc('sawtooth', f * 1.003, lp);
  } else if (kind === 'organ'){        // three drawbars, steady until released
    lp.frequency.value = 5000;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vel * .75, t + .02); g.gain.setValueAtTime(vel * .75, end); g.gain.exponentialRampToValueAtTime(.0001, end + .1);
    osc('sine', f, lp, 1); osc('sine', f * 2, lp, .5); osc('sine', f * 3, lp, .25);
  } else {                             // keys: soft electric piano with a bright attack that fades
    lp.frequency.value = 6000;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vel * 1.0, t + .006); g.gain.exponentialRampToValueAtTime(.0001, end + dur * .5);
    osc('sine', f, lp, 1);
    const tine = ctx.createGain(); tine.gain.setValueAtTime(.45, t); tine.gain.exponentialRampToValueAtTime(.0001, t + .35); tine.connect(lp);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * 4; o.connect(tine); o.start(t); o.stop(t + .4);
  }
}
function previewChord(){
  ensureCtx(); const c = chordAt(state.sel), base = 52 + ((c.root - 52) % 12 + 12) % 12;
  QUAL[c.q].iv.forEach((i, k) => chordNote(ctx.currentTime + .02 + k * .012, base + i, 1.4, .075, 2000));
}
function bassNote(t, midi, dur){
  const g = ctx.createGain(), o = ctx.createOscillator(), lp = ctx.createBiquadFilter();
  o.type = 'sine'; o.frequency.value = hz(midi);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.34, t + .012); g.gain.exponentialRampToValueAtTime(.12, t + dur * .6); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(rhythm); o.start(t); o.stop(t + dur + .05);
  lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(rhythm);          // a plucked string on top gives the note its finger
  pluck(t, midi, dur * .95, .2, 750, 0, lp);
}
function kick(t, v = 1){
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(165, t); o.frequency.exponentialRampToValueAtTime(52, t + .06); o.frequency.exponentialRampToValueAtTime(43, t + .28);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.95 * v, t + .003); g.gain.exponentialRampToValueAtTime(.4 * v, t + .1); g.gain.exponentialRampToValueAtTime(.0001, t + .34);
  o.connect(g); g.connect(rhythm); o.start(t); o.stop(t + .36);
  noiseHit(t, 2600, .012, .28 * v);                                          // the beater
}
function snare(t, v){
  [[196, .5, .13], [331, .3, .08]].forEach(([f, k, d]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f * 1.15, t); o.frequency.exponentialRampToValueAtTime(f, t + .03);
    g.gain.setValueAtTime(k * v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(rhythm); o.start(t); o.stop(t + d + .02); });
  noiseHit(t, 1500, .19, .5 * v); noiseHit(t, 5200, .07, .25 * v);
}
function rim(t, v){ const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = 1720; g.gain.setValueAtTime(.3 * v, t); g.gain.exponentialRampToValueAtTime(.0001, t + .035); o.connect(g); g.connect(rhythm); o.start(t); o.stop(t + .05); noiseHit(t, 3000, .025, .2 * v); }
/* cymbals: six clashing square waves, the trick the old drum machines used, plus a little air */
function hat(t, dur, v){
  const g = ctx.createGain(), hp = ctx.createBiquadFilter(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); if (p.pan) p.pan.value = .28;
  hp.type = 'highpass'; hp.frequency.value = 7800; g.gain.setValueAtTime(v * .22, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  [2, 3, 4.16, 5.43, 6.79, 8.21].forEach(r => { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = 40 * r * 13; o.connect(hp); o.start(t); o.stop(t + dur + .02); });
  hp.connect(g); g.connect(p); p.connect(rhythm); noiseHit(t, 9000, dur * .8, v * .55);
}
function noiseHit(t, hp, dur, vel){
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = 'highpass'; f.frequency.value = hp;
  g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(rhythm); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
}
function stepOffset(step){
  const pulse = 60 / state.bpm;
  if (state.ts === '6/8') return step * pulse / 3;
  return (step >> 1) * pulse + ((step & 1) ? pulse * (state.feel === 'shuffle' ? 2 / 3 : .5) : 0);
}
/* Render the band to audio, without playing it. o: {degs, bpm, time, key, parts:{drums,bass,chords}} -> AudioBuffer */
async function renderBand(o){
  const ch = (o.degs || []).map(degToChord).filter(Boolean); if (!ch.length) return null;
  if (state.playing) stopPlay(); ensureCtx();
  const m = /^(\d+\/\d+)/.exec(o.time || ''), ts = m && TS[m[1]] ? m[1] : '4/4', sr = ctx.sampleRate;
  const live = {ctx, master, rhythm, inst, fxn, cond}, snap = {ts:state.ts, bpm:state.bpm, style:state.style, key:state.key, loop:state.loop, bars:state.bars, len:state.len, riff:state.riff, vol:state.vol, mix:Object.assign({}, state.mix)};
  let off;
  try {
    state.ts = ts; state.bpm = Math.max(40, Math.min(200, o.bpm | 0 || 90)); if (STYLES.song) state.style = 'song'; if (typeof o.key === 'number') state.key = ((o.key % 12) + 12) % 12;
    state.loop = false; state.bars = 1; recalcLen(); state.riff = []; state.vol = .8; Object.assign(state.mix, {riff:false}, o.parts);
    cond = {prog:{ch}, onBar(){}, onEnd(){}};
    const bd = barDur(); off = new OfflineAudioContext(2, Math.ceil(sr * (bd * ch.length + 1.5)), sr);
    ctx = off; buildBus(); buildFx();
    for (let b = 0; b < ch.length; b++) for (let s = 0; s < spb(); s++) playStep(s, b, .005 + b * bd + stepOffset(s), b);
  } finally {
    ({ctx, master, rhythm, inst, fxn, cond} = live); Object.assign(state, snap); queue.length = 0;
  }
  return off.startRendering();
}
const barDur = () => TS[state.ts].beats * 60 / state.bpm;
let hush = false;   // the coach mutes the band after the count-in, so the microphone hears only you
function playStep(step, bar, t, barNo){
  if (hush && cond){ queue.push({t, bar, step, s0:step}); return; }
  if (chk) return checkStep(step, bar, t, barNo);
  const sp = spb(), stl = STYLES[state.style] || STYLES.rock, pat = stl.p[state.ts], dv = stl.dv, c = chordAt(bar);
  if (step >= sp) return;
  const e = state.ts === '6/8' ? 60 / state.bpm / 3 : 60 / state.bpm / 2;   // one 8th note
  const ch = pat.c[step], bs = pat.b[step], iv = QUAL[c.q].iv;
  if (state.mix.chords && ch !== '.'){
    const base = 52 + ((c.root - 52) % 12 + 12) % 12;
    if (ch >= '0' && ch <= '3'){
      const i = +ch;
      chordNote(t, base + (i < iv.length ? iv[i] : iv[0] + 12), e * 3.2, .17, 2600);
    } else {
      const notes = iv.map(i => base + i); if (ch === 'u') notes.reverse();
      const dur = ch === 'D' ? Math.min(3.8, sp - step - .2) * e : ch === 'd' ? 1.1 * e : .9 * e, vel = ch === 'u' ? .09 : ch === 'd' ? .15 : .14;
      notes.forEach((m, k) => chordNote(t + k * .012, m, dur, vel, 2000));
    }
  }
  if (state.mix.bass && bs !== '.'){
    const r = 36 + ((c.root - 36) % 12 + 12) % 12;
    bassNote(t, bs === 'f' ? r + 7 : bs === 'o' ? r + 12 : r, e * 1.8);
  }
  if (state.mix.drums && (!state.loop || state.loopDrums)){
    if (pat.k[step] === 'k') kick(t, dv);
    if (pat.s[step] === 's') snare(t, dv * (.92 + Math.random() * .16));
    else if (pat.s[step] === 'r') rim(t, dv);
    const hh = pat.h[step];
    const hv = dv * (step % 2 ? .78 : 1) * (.9 + Math.random() * .2);
    if (hh === 'h') hat(t, .05, .2 * hv); else if (hh === 'g') hat(t, .04, .11 * hv); else if (hh === 'o') hat(t, .24, .2 * hv);
  }
  const ri = state.bars > 1 ? (barNo % state.bars) * sp + step : step, n = state.riff[ri];
  if (state.mix.riff && n && window.Inst.is()) window.Inst.play(ctx, t, OPEN[n.s] + n.f, e, .4, inst || master); else if (state.mix.riff && n) pluck(t, OPEN[n.s] + n.f, e, .3, 3200);
  queue.push({t, bar, step: ri, s0: step});
}
function schedule(){
  while (nextT < ctx.currentTime + .12){
    playStep(stepI, barI, nextT, barN);
    stepI++;
    if (stepI >= spb() && run && barN + 1 >= run.limit){
      barStart += barDur(); clearInterval(timer);
      const r = run; setTimeout(() => { if (run === r) r.done(); }, Math.max(0, (barStart - ctx.currentTime) * 1000) + 700); return;
    }
    if (stepI >= spb()){ stepI = 0; barN++; barI = state.loop ? state.loopBar % prog().ch.length : (barI + 1) % prog().ch.length; barStart += barDur(); }
    nextT = barStart + stepOffset(stepI);
  }
}
function clickAt(t, strong){
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = strong ? 1250 : 900;
  g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(.001, t + .06);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + .08);
}
function tick(){
  if (!state.playing) return;
  let last = null;
  while (queue.length && queue[0].t <= ctx.currentTime){
    const q = queue.shift();
    if (q.count){ $('playtxt').textContent = 'Count-in ' + q.count; if (cond && cond.onCount) cond.onCount(q.count, q.of); }
    else { last = q; if (cond && q.s0 === 0) cond.onBar(q.bar); }
  }
  if (last){
    if ($('playtxt').textContent !== 'Stop') $('playtxt').textContent = 'Stop';
    const barChanged = last.bar % prog().ch.length !== state.sel;
    state.step = last.step; state.sel = last.bar % prog().ch.length;
    if (barChanged) paintChord();
    paintHit();
  }
  raf = requestAnimationFrame(tick);
}
function startPlay(){
  tunerStop();
  ensureCtx(); setFx(state.fx); queue.length = 0; stepI = 0; barI = state.loop ? state.loopBar % prog().ch.length : 0; barN = 0; barStart = ctx.currentTime + .12;
  state.playing = true; state.step = -1;
  if ((state.countIn && !state.loop) || chk || cond){   // one bar of clicks: every beat in 4/4 and 3/4, all six 8ths in 6/8
    const pulse = 60 / state.bpm, six = state.ts === '6/8', n = six ? 6 : TS[state.ts].beats;
    for (let i = 0; i < n; i++){
      const t = barStart + (six ? i * pulse / 3 : i * pulse);
      if (chk) noiseHit(t, 3500, .04, (six ? i % 3 === 0 : i === 0) ? .5 : .3); else clickAt(t, six ? i % 3 === 0 : i === 0);
      queue.push({t, count:i + 1, of:n});
    }
    barStart += barDur();
  }
  nextT = barStart;
  timer = setInterval(schedule, 25); schedule(); raf = requestAnimationFrame(tick);
  $('playtxt').textContent = (state.countIn && !state.loop) || chk || cond ? 'Count-in 1' : 'Stop'; $('playicon').innerHTML = '&#9632;';
}
const paintPlayLabel = () => { if (!state.playing) $('playtxt').textContent = state.loop ? 'Play loop' : 'Play backing track'; };
function stopPlay(){
  if (chk) endCheck(false);
  if (cond) endConduct(false);
  if (run) run = null;
  state.playing = false; clearInterval(timer); cancelAnimationFrame(raf); queue.length = 0; state.step = -1;
  paintPlayLabel(); $('playicon').innerHTML = '&#9654;'; paintHit();
}
function audition(s, f){ ensureCtx(); if (window.Inst.is()) window.Inst.play(ctx, ctx.currentTime + .01, OPEN[s] + f, 1, .42, master); else pluck(ctx.currentTime + .01, OPEN[s] + f, .9, .32, 3200); document.dispatchEvent(new CustomEvent('rl:hit', {detail:{s, f}})); }

/* ---------- tuner ---------- */
/* (the trainer and checker below use the same microphone) */
/* YIN pitch detection on the microphone signal; returns Hz, or 0 when there is no clear note. */
function detectPitch(buf, sr){
  let rms = 0; for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
  if (Math.sqrt(rms / buf.length) < 0.008) return 0;
  const W = buf.length >> 1, tauMax = Math.min(W - 1, Math.floor(sr / 60)), tauMin = Math.max(2, Math.floor(sr / (window.Inst.is() ? 1700 : 800)));
  const d = new Float32Array(tauMax + 2), cm = new Float32Array(tauMax + 2);
  for (let tau = 1; tau <= tauMax; tau++){ let s = 0; for (let k = 0; k < W; k++){ const x = buf[k] - buf[k + tau]; s += x * x; } d[tau] = s; }
  let run = 0; cm[0] = 1;
  for (let tau = 1; tau <= tauMax; tau++){ run += d[tau]; cm[tau] = run ? d[tau] * tau / run : 1; }
  let tau = tauMin;
  while (tau < tauMax){
    if (cm[tau] < 0.12){ while (tau + 1 < tauMax && cm[tau + 1] < cm[tau]) tau++; break; }
    tau++;
  }
  if (tau >= tauMax) return 0;
  const x0 = cm[tau - 1], x1 = cm[tau], x2 = cm[tau + 1], den = x0 - 2 * x1 + x2;
  return sr / (tau + (den ? .5 * (x0 - x2) / den : 0));
}
const tmsg = (t, err) => { const m = $('tmsg'); m.textContent = t; m.classList.toggle('err', !!err); };
function tunerStrings(){
  $('tstrings').innerHTML = TUNINGS[tun.tuning].m.map((m, i) => `<button type="button" class="rl-str" data-i="${i}" data-m="${m}" aria-label="Play string ${6 - i}, ${NS[m % 12]}"><b>${NS[m % 12]}</b><small>${Math.floor(m / 12) - 1}</small></button>`).join('');
}
function paintTuner(){
  $('tstart').textContent = tun.on ? 'Stop tuner' : 'Start tuner';
  $('tuner').classList.toggle('live', tun.on);
  if (!tun.on) showTuner(null, true);
}
function showTuner(f, idle){
  const strs = $('tstrings').querySelectorAll('.rl-str'), nd = $('tneedle');
  strs.forEach(b => b.classList.remove('on'));
  if (!f){
    $('tnote').textContent = '–'; $('toct').textContent = ''; $('tcents').textContent = ''; $('thz').textContent = '';
    nd.style.left = '50%'; nd.className = 'rl-needle'; tun.cents = 0;
    if (idle) tmsg(tun.on ? 'Pluck one open string…' : 'Press Start tuner, then pluck one open string.'); else tmsg('Pluck one open string…');
    return;
  }
  let target, cents;
  if (tun.mode === 'guitar'){
    const ms = TUNINGS[tun.tuning].m; let best = 0, bd = 1e9;
    ms.forEach((m, i) => { const dd = Math.abs(Math.log2(f / hz(m))); if (dd < bd){ bd = dd; best = i; } });
    target = ms[best]; cents = 1200 * Math.log2(f / hz(target)); if (strs[best]) strs[best].classList.add('on');
  } else {
    const m = 69 + 12 * Math.log2(f / 440); target = Math.round(m); cents = (m - target) * 100;
  }
  tun.cents = Math.abs(cents - tun.cents) > 40 ? cents : tun.cents + (cents - tun.cents) * .45;
  const c = tun.cents, good = Math.abs(c) <= 5;
  $('tnote').textContent = NS[((target % 12) + 12) % 12]; $('toct').textContent = Math.floor(target / 12) - 1;
  $('tcents').textContent = (c > 0 ? '+' : '') + Math.round(c) + ' cents'; $('thz').textContent = f.toFixed(1) + ' Hz';
  nd.style.left = (50 + Math.max(-50, Math.min(50, c))) + '%'; nd.className = 'rl-needle' + (good ? ' good' : '');
  const bit = Math.abs(c) <= 25 ? ' a little' : '';
  tmsg(good ? 'In tune' : c > 0 ? 'Too high: loosen the string' + bit : 'Too low: tighten the string' + bit);
}
/* one microphone shared by the tuner, the fretboard trainer and the riff checker */
const mic = {on:false, stream:null, src:null, an:null, buf:null, raf:0, last:0, subs:new Set(), opening:null};
function micTick(ts){
  if (!mic.on) return;
  mic.raf = requestAnimationFrame(micTick);
  if (ts - mic.last < 33) return; mic.last = ts;
  mic.an.getFloatTimeDomainData(mic.buf);
  let f = detectPitch(mic.buf, ctx.sampleRate); if (f > (window.Inst.is() ? 1600 : 750)) f = 0;   // above the guitar's range: a click or noise
  const now = ctx.currentTime;
  mic.subs.forEach(s => s(f, now));
}
async function micAdd(sub){
  mic.subs.add(sub);
  if (mic.on) return true;
  if (!mic.opening) mic.opening = (async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false;
    ensureCtx();
    try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch (e) {}
    try {
      mic.stream = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false, noiseSuppression:false, autoGainControl:false}});
    } catch (e) {
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e2) {}
      return false;
    }
    mic.src = ctx.createMediaStreamSource(mic.stream); mic.an = ctx.createAnalyser(); mic.an.fftSize = 4096; mic.src.connect(mic.an);
    mic.buf = new Float32Array(mic.an.fftSize); mic.on = true; mic.raf = requestAnimationFrame(micTick);
    return true;
  })();
  const ok = await mic.opening; mic.opening = null;
  if (!ok) mic.subs.delete(sub);
  return ok;
}
function micRemove(sub){
  mic.subs.delete(sub);
  if (mic.subs.size || !mic.on) return;
  cancelAnimationFrame(mic.raf); try { mic.src.disconnect(); } catch (e) {}
  if (mic.stream) mic.stream.getTracks().forEach(t => t.stop());
  mic.on = false; mic.stream = null; mic.src = null; mic.an = null;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
}
const MIC_BLOCKED = 'The microphone is blocked. Allow microphone access for this app in your browser or system settings, then try again.';
function tunerSub(f){
  if (!tun.on) return;
  if (!f){ if (++tun.silent > 25){ tun.hist = []; showTuner(null); } return; }
  tun.silent = 0; tun.hist.push(f); if (tun.hist.length > 5) tun.hist.shift();
  const s = tun.hist.slice().sort((x, y) => x - y); showTuner(s[s.length >> 1]);
}
async function tunerStart(){
  if (tun.on) return;
  if (state.playing) stopPlay();
  tun.hist = []; tun.silent = 99; tun.cents = 0;
  const ok = await micAdd(tunerSub);
  if (!ok){ tmsg(MIC_BLOCKED, true); return; }
  tun.on = true; tmsg('Pluck one open string…'); paintTuner(); if (window.OSBLog) window.OSBLog.act('tuner');
}
function tunerStop(){
  if (!tun.on) return;
  tun.on = false; micRemove(tunerSub); paintTuner();
}
function refTone(m){
  ensureCtx(); const t = ctx.currentTime + .02, f = hz(m);
  [[1, .22], [2, .05]].forEach(([mult, vel]) => {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * mult;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + 2.4);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 2.5);
  });
}
Object.entries(TUNINGS).forEach(([id, t]) => $('ttuning').add(new Option(t.name, id)));
$('ttuning').onchange = e => { tun.tuning = e.target.value; tunerStrings(); showTuner(null, true); save(); };
$('tmode').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; tun.mode = b.dataset.m;
  $('tmode').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); showTuner(null, true); save();
};
$('tstart').onclick = () => tun.on ? tunerStop() : tunerStart();
$('tstrings').onclick = e => { const b = e.target.closest('.rl-str'); if (b) refTone(+b.dataset.m); };
$('tuner').addEventListener('toggle', () => { if (!$('tuner').open) tunerStop(); });

/* ---------- play-along (used by the Song and Play tabs) ---------- */
/* Plays a list of chords, one per bar, at a set tempo and time signature with the song's own strum pattern,
   then puts every Riff Lab setting back. o: {degs:['I','IV',...], bpm, time:'6/8', key, loop, onBar(i), onCount(n), onEnd(finished)} */
function conduct(o){
  const ch = (o.degs || []).map(degToChord).filter(Boolean); if (!ch.length) return false;
  if (state.playing) stopPlay(); tunerStop(); trnStop();
  const m = /^(\d+\/\d+)/.exec(o.time || ''), ts = m && TS[m[1]] ? m[1] : '4/4';
  cond = {prog:{ch}, onBar:o.onBar || (() => {}), onCount:o.onCount, onEnd:o.onEnd || (() => {}),
    snap:{ts:state.ts, bpm:state.bpm, style:state.style, key:state.key, loop:state.loop, riff:state.mix.riff, sel:state.sel, riffArr:state.riff, bars:state.bars, len:state.len}};
  state.ts = ts; state.bpm = Math.max(40, Math.min(200, o.bpm | 0 || 90)); if (STYLES.song) state.style = 'song';
  if (typeof o.key === 'number') state.key = ((o.key % 12) + 12) % 12;
  state.loop = false; state.mix.riff = false; state.bars = 1; recalcLen();
  run = o.loop ? null : {limit:ch.length, done:() => endConduct(true)};
  startPlay(); return true;
}
function endConduct(finished){
  const c = cond; if (!c) return;
  cond = null; run = null;
  const s = c.snap; state.ts = s.ts; state.bpm = s.bpm; state.style = s.style; state.key = s.key; state.loop = s.loop; state.mix.riff = s.riff; state.sel = s.sel;
  state.riff = s.riffArr; state.bars = s.bars; state.len = s.len;
  if (state.playing) stopPlay();
  paintCapo(); paintChord(); c.onEnd(!!finished);
}

/* ---------- fretboard trainer ---------- */
const STRNAME = ['low E', 'A', 'D', 'G', 'B', 'high e'];
const trn = {on:false, mode:'find', ans:'mic', strs:'all', maxF:12, cur:null, t0:0, wrong:false, locked:false, armed:false, armAt:0, quiet:0, hold:{pc:-1, c:0},
  streak:0, best:0, n:0, times:[], marks:[], timer:0};
/* at the piano the drill runs on two octaves from middle C: a key is kept as a distance from the high e string, so the
   answers are checked the same way */
const trnP = () => window.Inst.is(), trnOn = c => trnP() ? '' : ' on the ' + STRNAME[c.s] + ' string';
const trnOk = c => { const o = []; for (let f = trnP() ? -4 : 0; f <= (trnP() ? 19 : trn.maxF); f++) if ((OPEN[c.s] + f) % 12 === c.pc) o.push({s:c.s, f, cls:'ok', label:NS[c.pc]}); return o; };
function trnKeys(){
  const BK = [1, 3, 6, 8, 10], w = 66; let wh = '', bk = '', tx = '', i = 0; const tap = trn.on && trn.mode === 'find' && trn.ans === 'tap' && !trn.locked, X = {};
  for (let m = 60; m < 84; m++){ const b = BK.includes(m % 12), x = b ? 38 + i * w - 20 : 38 + i++ * w, mk = trn.marks.find(q => OPEN[q.s] + q.f === m), fill = mk ? {ok:'#2f9e63', bad:'#d2453c', lit:'#ffb02e'}[mk.cls] : b ? '#17171d' : '#fffdf8'; X[m] = x;
    const r = `<rect${tap ? ' class="tc"' : ''} data-s="5" data-f="${m - 64}" x="${x}" y="8" width="${b ? 40 : w}" height="${b ? 118 : 190}" rx="5" fill="${fill}" stroke="#56606c"/>`; if (b) bk += r; else wh += r;
    if (mk) tx += `<text x="${x + (b ? 20 : w / 2)}" y="${b ? 112 : 180}" text-anchor="middle" font-size="20" font-weight="700" pointer-events="none" fill="${mk.cls === 'lit' ? '#170b04' : '#fff'}">${mk.label}</text>`; }
  $('trboard').innerHTML = wh + bk + tx;
}
function trnPool(){ if (trnP()) return [5]; return trn.strs === 'low' ? [0, 1, 2] : trn.strs === 'high' ? [3, 4, 5] : [0, 1, 2, 3, 4, 5]; }
function trnBoard(){
  if (trnP()) return trnKeys();
  const W = 1000, nutX = 64, endX = 984, fw = (endX - nutX) / 12, top = 24, gap = 30;
  const X = f => f === 0 ? nutX - 26 : nutX + (f - .5) * fw, Y = s => top + (5 - s) * gap;
  let b = `<rect x="${nutX}" y="${top - 14}" width="${endX - nutX}" height="${5 * gap + 28}" rx="5" fill="var(--rl-wood)"/>`;
  for (let f = 1; f <= 12; f++){
    b += `<line x1="${nutX + f * fw}" x2="${nutX + f * fw}" y1="${top - 14}" y2="${top + 5 * gap + 14}" stroke="var(--rl-fret)" stroke-width="2"/>`;
    b += `<text x="${X(f)}" y="${top + 5 * gap + 34}" text-anchor="middle" font-size="12" fill="var(--muted)">${f}</text>`;
  }
  b += `<rect x="${nutX - 3}" y="${top - 14}" width="6" height="${5 * gap + 28}" fill="var(--rl-marker)"/>`;
  [3, 5, 7, 9].forEach(f => b += `<circle cx="${X(f)}" cy="${top + 2.5 * gap}" r="6" fill="var(--rl-marker)" opacity=".5"/>`);
  b += `<circle cx="${X(12)}" cy="${top + 1.5 * gap}" r="6" fill="var(--rl-marker)" opacity=".5"/><circle cx="${X(12)}" cy="${top + 3.5 * gap}" r="6" fill="var(--rl-marker)" opacity=".5"/>`;
  for (let s = 0; s < 6; s++){
    b += `<line x1="${nutX - 46}" x2="${endX}" y1="${Y(s)}" y2="${Y(s)}" stroke="var(--rl-string)" stroke-width="${(2.4 - s * .3).toFixed(2)}"/>`;
    b += `<text x="10" y="${Y(s)}" dy=".35em" font-size="12" font-weight="600" fill="var(--muted)">${STRN[s]}</text>`;
  }
  if (trn.maxF < 12) b += `<rect x="${nutX + trn.maxF * fw}" y="${top - 14}" width="${endX - nutX - trn.maxF * fw}" height="${5 * gap + 28}" fill="#000" opacity=".35"/>`;
  if (trn.on && trn.mode === 'find' && trn.ans === 'tap' && !trn.locked){
    const pool = trnPool();
    pool.forEach(s => { for (let f = 0; f <= trn.maxF; f++) b += `<circle class="tc" data-s="${s}" data-f="${f}" cx="${X(f)}" cy="${Y(s)}" r="14" fill="transparent"/>`; });
  }
  trn.marks.forEach(m => b += `<g class="tm ${m.cls}" pointer-events="none"><circle cx="${X(m.f)}" cy="${Y(m.s)}" r="13"/><text x="${X(m.f)}" y="${Y(m.s)}" dy=".35em" text-anchor="middle">${m.label || ''}</text></g>`);
  $('trboard').innerHTML = b;
}
function trnStats(){
  $('trstreak').textContent = trn.streak; $('trbest').textContent = trn.best; $('trn').textContent = trn.n;
  const t = trn.times.slice(-10); $('travg').textContent = t.length ? (t.reduce((x, y) => x + y, 0) / t.length).toFixed(1) + ' s' : '–';
}
function trnPrompt(){
  const c = trn.cur;
  if (!trn.on){ $('trprompt').textContent = 'Press Start drill'; return; }
  if (trn.mode === 'find'){
    $('trprompt').innerHTML = trnP() ? `Find <b>${NS[c.pc]}</b>` : `Find <b>${NS[c.pc]}</b> on the <b>${STRNAME[c.s]}</b> string`;
  } else $('trprompt').innerHTML = 'What note is the amber ' + (trnP() ? 'key?' : 'dot?');
  $('trnotes').hidden = !(trn.on && trn.mode === 'name');
}
function trnNext(){
  clearTimeout(trn.timer);
  const pool = trnPool(); let s, f, tries = 0;
  do { s = pool[(Math.random() * pool.length) | 0]; f = trnP() ? ((Math.random() * 24) | 0) - 4 : (Math.random() * (trn.maxF + 1)) | 0; tries++; } while (trn.cur && trn.cur.s === s && trn.cur.f === f && tries < 10);
  trn.cur = {s, f, pc:(OPEN[s] + f) % 12}; trn.t0 = performance.now(); trn.wrong = false; trn.locked = false;
  trn.armed = false; trn.armAt = performance.now() + 1500; trn.quiet = 0; trn.hold = {pc:-1, c:0};
  trn.marks = trn.mode === 'name' ? [{s, f, cls:'lit', label:'?'}] : [];
  trnMsg(trn.mode === 'find' ? (trn.ans === 'mic' ? 'Play it on your ' + (trnP() ? 'piano, in any octave.' : 'guitar.') : trnP() ? 'Tap the key.' : 'Tap the spot on the fretboard.') : 'Tap the note name below.');
  trnPrompt(); trnBoard(); trnStats();
}
function trnMsg(t, cls){ const m = $('trmsg'); m.textContent = t; m.className = 'rl-trmsg' + (cls ? ' ' + cls : ''); }
function trnAnswer(pc, pos){
  if (!trn.on || trn.locked) return;
  const c = trn.cur, rightNote = pc === c.pc, rightString = !pos || pos.s === c.s;
  if (rightNote && rightString){
    const sec = (performance.now() - trn.t0) / 1000;
    trn.locked = true; trn.n++; if (!trn.wrong) trn.streak++; trn.best = Math.max(trn.best, trn.streak); trn.times.push(sec); if (trn.times.length > 30) trn.times.shift();
    trn.marks = trnOk(c);
    trnMsg((trn.wrong ? 'Got it. ' : 'Correct. ') + NS[c.pc] + trnOn(c) + (trnP() ? '' : ', fret ' + c.f) + ' (' + sec.toFixed(1) + ' s)', 'good');
    trnStats(); trnBoard(); save(); if (window.OSBLog) window.OSBLog.act('trainer');
    trn.timer = setTimeout(trnNext, 1100);
  } else {
    if (!trn.wrong){ trn.wrong = true; trn.streak = 0; trnStats(); }
    if (pos && rightNote) trnMsg('Right note, wrong string. Find ' + NS[c.pc] + ' on the ' + STRNAME[c.s] + ' string.', 'bad');
    else trnMsg('That was ' + NS[pc] + '. Find ' + NS[c.pc] + (trn.mode === 'find' ? trnOn(c) : '') + '.', 'bad');
    if (pos){ trn.marks = trn.marks.filter(m => m.cls !== 'bad').concat([{s:pos.s, f:pos.f, cls:'bad', label:NS[((OPEN[pos.s] + pos.f) % 12)]}]); trnBoard(); }
  }
}
function trnSub(f){
  if (!trn.on || trn.mode !== 'find' || trn.ans !== 'mic' || trn.locked) return;
  const now = performance.now();
  if (!f){ trn.quiet++; trn.hold = {pc:-1, c:0}; if (!trn.armed && trn.quiet >= 8) trn.armed = true; return; }
  trn.quiet = 0;
  if (!trn.armed){ if (now > trn.armAt) trn.armed = true; else return; }
  const m = 69 + 12 * Math.log2(f / 440), r = Math.round(m);
  if (Math.abs(m - r) * 100 > 40){ trn.hold = {pc:-1, c:0}; return; }
  const pc = ((r % 12) + 12) % 12;
  if (trn.hold.pc === pc) trn.hold.c++; else trn.hold = {pc, c:1};
  if (trn.hold.c >= 3){ trn.hold = {pc:-1, c:0}; trnAnswer(pc, null); }
}
async function trnStart(){
  if (trn.on) return;
  if (state.playing) stopPlay(); tunerStop();
  trn.on = true; trn.streak = 0; trn.n = 0; trn.times = []; trn.cur = null;
  if (trn.mode === 'find' && trn.ans === 'mic'){
    const ok = await micAdd(trnSub);
    if (!ok){ trn.on = false; trnMsg(MIC_BLOCKED, 'bad'); trnPaint(); return; }
  }
  trnPaint(); trnNext();
}
function trnStop(){
  if (!trn.on) return;
  trn.on = false; clearTimeout(trn.timer); micRemove(trnSub); trn.marks = []; trnPaint(); trnPrompt(); trnBoard();
  trnMsg('Drill stopped. Best streak: ' + trn.best + '.');
}
function trnPaint(){
  $('trstart').textContent = trn.on ? 'Stop drill' : 'Start drill'; $('trainer').classList.toggle('live', trn.on);
  $('trskip').disabled = !trn.on; $('trans').hidden = trn.mode !== 'find';
  $('trmode').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === trn.mode));
  $('trans').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === trn.ans));
  $('trstr').value = trn.strs; $('trfret').value = trn.maxF;
}
$('trstart').onclick = () => trn.on ? trnStop() : trnStart();
$('trskip').onclick = () => {
  if (!trn.on || !trn.cur) return; const c = trn.cur; trn.streak = 0; trn.locked = true; trnStats();
  trn.marks = trnOk(c);
  trnMsg('It was ' + NS[c.pc] + trnOn(c) + '.'); trnBoard(); trn.timer = setTimeout(trnNext, 1500);
};
$('trmode').onclick = e => { const b = e.target.closest('button'); if (!b) return; const was = trn.on; if (was) trnStop(); trn.mode = b.dataset.v; trnPaint(); trnPrompt(); trnBoard(); save(); };
$('trans').onclick = e => { const b = e.target.closest('button'); if (!b) return; const was = trn.on; if (was) trnStop(); trn.ans = b.dataset.v; trnPaint(); trnBoard(); save(); };
$('trstr').onchange = e => { trn.strs = e.target.value; if (trn.on) trnNext(); save(); };
$('trfret').onchange = e => { trn.maxF = +e.target.value; trnBoard(); if (trn.on) trnNext(); save(); };
$('trboard').onclick = e => {
  const c = e.target.closest('.tc'); if (!c) return; const s = +c.dataset.s, f = +c.dataset.f;
  audition(s, f); trnAnswer((OPEN[s] + f) % 12, {s, f});
};
$('trnotes').innerHTML = NS.map((n, i) => `<button type="button" data-pc="${i}">${n}</button>`).join('');
$('trnotes').onclick = e => { const b = e.target.closest('button'); if (b) trnAnswer(+b.dataset.pc, null); };
document.addEventListener('osb:inst', () => { trnStop(); trn.marks = []; trnBoard(); });
$('trainer').addEventListener('toggle', () => { if (!$('trainer').open) trnStop(); });

/* ---------- riff checker: listens while you play your riff against a click ---------- */
function checkStep(step, bar, t, barNo){
  const sp = spb(), ri = state.bars > 1 ? (barNo % state.bars) * sp + step : step, e = state.ts === '6/8' ? 60 / state.bpm / 3 : 60 / state.bpm / 2;
  const beat = state.ts === '6/8' ? step % 3 === 0 : step % 2 === 0;
  if (beat) noiseHit(t, 3500, .04, step === 0 ? .5 : .3);
  const n = state.riff[ri];
  if (n) chk.exp.push({t, ri, e, pc:(OPEN[n.s] + n.f) % 12, done:false});
  queue.push({t, bar, step:ri, s0: step});
}
function chkPaint(ri, cls){
  const c = $('tab').querySelector(`.rl-cell[data-step="${ri}"]`); if (!c) return;
  c.classList.remove('ok', 'late', 'miss');
  $('tab').querySelectorAll(`.rl-cell[data-step="${ri}"]`).forEach(x => x.classList.add(cls));
}
function chkClear(){ $('tab').querySelectorAll('.rl-cell').forEach(x => x.classList.remove('ok', 'late', 'miss')); }
function chkJudge(x){
  const lo = x.t - .15, hit = x.t + .9 * x.e + .05, late = x.t + 1.7 * x.e + .2;
  let res = 'miss';
  for (const d of chk.det){
    if (d.pc !== x.pc || d.time < lo || d.time > late) continue;
    if (d.time <= hit){ res = 'ok'; break; } res = 'late';
  }
  x.done = true; chk.res[res]++; chk.total++; chkPaint(x.ri, res);
}
function chkSub(f, now){
  if (!chk) return;
  if (f){ const m = 69 + 12 * Math.log2(f / 440), r = Math.round(m); if (Math.abs(m - r) * 100 <= 45) chk.det.push({time:now, pc:((r % 12) + 12) % 12}); }
  if (chk.det.length > 600) chk.det.splice(0, 200);
  chk.exp.forEach(x => { if (!x.done && now > x.t + 1.7 * x.e + .35) chkJudge(x); });
}
async function startCheck(){
  if (state.playing) stopPlay();
  if (!state.riff.some(Boolean)){ $('chkmsg').textContent = 'Add some notes to your riff first.'; return; }
  tunerStop(); trnStop(); chkClear();
  chk = {exp:[], det:[], res:{ok:0, late:0, miss:0}, total:0, passes:2};
  const ok = await micAdd(chkSub);
  if (!ok){ chk = null; $('chkmsg').textContent = MIC_BLOCKED; return; }
  run = {limit:chk.passes * state.bars, done:() => endCheck(true)};
  $('chkgo').textContent = 'Stop checking'; $('chkmsg').textContent = 'Count-in, then play your riff twice along with the clicks.';
  startPlay();
}
function endCheck(finished){
  const c = chk; if (!c) return;
  chk = null; run = null; micRemove(chkSub);
  c.exp.forEach(x => { if (!x.done) { x.done = true; if (finished) { c.res.miss++; c.total++; chkPaint(x.ri, 'miss'); } } });
  $('chkgo').textContent = 'Check my playing';
  if (finished){
    if (state.playing) stopPlay();
    if (window.OSBLog) window.OSBLog.act('checker');
    const pct = c.total ? Math.round(100 * c.res.ok / c.total) : 0;
    $('chkmsg').textContent = c.res.ok + ' of ' + c.total + ' notes on target (' + pct + '%). ' + c.res.late + ' early or late, ' + c.res.miss + ' missed. Green = right note on time, amber = right note off the beat, red = missed or wrong.';
  } else $('chkmsg').textContent = 'Stopped.';
}
$('chkgo').onclick = () => chk ? stopPlay() : startCheck();



/* ---------- wiring ---------- */
KEYS.forEach((k, i) => $('key').add(new Option(k[0], i)));
for (let c = 0; c <= 7; c++) $('capo').add(new Option(c ? 'Capo on fret ' + c : 'No capo', c));
Object.entries(SCALES).forEach(([id, s]) => $('scale').add(new Option(s.name, id)));
GROUPS.forEach(g => {
  const og = document.createElement('optgroup'); og.label = g;
  Object.entries(PROGS).forEach(([id, p]) => { if (p.g === g) og.appendChild(new Option(p.name, id)); });
  $('prog').appendChild(og);
});
Object.entries(RECIPES).forEach(([id, r], i) => { if (!i) $('recipe').add(new Option('Load a riff recipe…', '')); $('recipe').add(new Option(r.name, id)); });
$('key').value = state.key; $('scale').value = state.scale; $('prog').value = state.prog;

const PKEY = 'riff';
function save(){
  const o = {key:state.key, scale:state.scale, prog:state.prog, feel:state.feel, bpm:state.bpm, view:state.view, labels:state.labels, riff:state.riff, recipe:state.recipe || null, showOrder:state.showOrder, custom:PROGS.custom.ch, capo:state.capo, tuning:tun.tuning, tmode:tun.mode, shape:state.shape, trn:{mode:trn.mode, ans:trn.ans, strs:trn.strs, maxF:trn.maxF, best:trn.best}, sound:state.sound, fx:state.fx, countIn:state.countIn, ts:state.ts, style:state.style, bars:state.bars};
  try { localStorage.setItem('osb:' + PKEY, JSON.stringify(o)); } catch (e) {}
}
function load(){
  try {
    const o = JSON.parse(localStorage.getItem('osb:' + PKEY) || 'null'); if (!o) return false;
    if (typeof o.key === 'number' && o.key >= 0 && o.key < 12) state.key = o.key;
    if (SCALES[o.scale]) state.scale = o.scale;
    if (Array.isArray(o.custom) && o.custom.length && o.custom.length <= 16 && o.custom.every(c => Array.isArray(c) && Number.isInteger(c[0]) && c[0] >= 0 && c[0] < 12 && QUAL[c[1]])) PROGS.custom.ch = o.custom.map(c => [c[0], c[1]]);
    if (Number.isInteger(o.capo) && o.capo >= 0 && o.capo <= 7) state.capo = o.capo;
    if (PROGS[o.prog]) state.prog = o.prog;
    if (o.feel === 'shuffle' || o.feel === 'straight') state.feel = o.feel;
    if (typeof o.bpm === 'number') state.bpm = Math.max(40, Math.min(160, o.bpm));
    if (o.view === 'chord' || o.view === 'scale') state.view = o.view;
    if (TS[o.ts]) state.ts = o.ts;
    if (STYLES[o.style] || o.style === 'song') state.style = o.style;
    if (SOUNDS[o.sound]) state.sound = o.sound;
    if (FX[o.fx]) state.fx = o.fx;
    state.bars = o.bars === 2 || o.len === 16 ? 2 : 1; recalcLen();
    if (['names','ivs','role','none'].includes(o.labels)) state.labels = o.labels;
    if (['', 'E', 'D', 'C', 'A', 'G'].includes(o.shape)) state.shape = o.shape;
    if (Array.isArray(o.riff) && o.riff.length === state.len) state.riff = o.riff.map(n => n && typeof n.s === 'number' && typeof n.f === 'number' ? {s:n.s, f:n.f} : null);
    state.recipe = o.recipe && RECIPES[o.recipe] ? o.recipe : null;
    if (typeof o.showOrder === 'boolean') state.showOrder = o.showOrder;
    if (o.trn && typeof o.trn === 'object'){
      if (o.trn.mode === 'find' || o.trn.mode === 'name') trn.mode = o.trn.mode;
      if (o.trn.ans === 'mic' || o.trn.ans === 'tap') trn.ans = o.trn.ans;
      if (['all', 'low', 'high'].includes(o.trn.strs)) trn.strs = o.trn.strs;
      if ([5, 12].includes(o.trn.maxF)) trn.maxF = o.trn.maxF;
      if (Number.isInteger(o.trn.best) && o.trn.best >= 0) trn.best = o.trn.best;
    }
    if (TUNINGS[o.tuning]) tun.tuning = o.tuning;
    if (o.tmode === 'guitar' || o.tmode === 'any') tun.mode = o.tmode;
    if (typeof o.countIn === 'boolean') state.countIn = o.countIn;
    return true;
  } catch (e) { return false; }
}
function paintCapo(){
  $('capo').value = state.capo;
  const i = $('capoinfo'); i.hidden = !state.capo;
  i.textContent = state.capo ? 'Capo on fret ' + state.capo + '. Fret numbers count from the capo, so a 5 here is the 5th fret above it. The sound stays in the key you picked.' : '';
}
function setCapo(c){
  state.capo = c; paintCapo();
  if (state.recipe) loadRecipe(state.recipe); else { renderTab(); renderFretboard(); }
}
function refreshAll(){ renderStrip(); renderBuilder(); renderPositions(); renderFretboard(); renderTab(); }
$('capo').onchange = e => setCapo(+e.target.value);
$('key').onchange = e => { state.key = +e.target.value; renderStrip(); renderFretboard(); if (state.recipe) loadRecipe(state.recipe); };
$('scale').onchange = e => { state.scale = e.target.value; state.pos = 0; renderPositions(); renderFretboard(); };
$('prog').onchange = e => {
  state.prog = e.target.value; const p = prog(); state.sel = 0; state.pos = 0;
  if (state.prog !== 'custom'){
    state.scale = p.scale; state.feel = p.feel; state.bpm = p.bpm;
    $('scale').value = p.scale; $('feel').value = p.feel; $('bpm').value = p.bpm; $('bpmout').textContent = p.bpm;
  }
  refreshAll();
};
$('feel').onchange = e => { state.feel = e.target.value; save(); };
$('bpm').oninput = e => { state.bpm = +e.target.value; $('bpmout').textContent = state.bpm; save(); };
/* tap tempo: tap the beat (in 6/8, the two big beats of the bar); the average of the last taps sets the tempo */
let taps = [], tapTimer = 0;
$('tap').onclick = () => {
  const now = performance.now();
  if (taps.length && now - taps[taps.length - 1] > 2000) taps = [];
  taps.push(now); if (taps.length > 6) taps.shift();
  $('tap').textContent = taps.length > 1 ? 'Tap ' + taps.length : 'Tap';
  clearTimeout(tapTimer); tapTimer = setTimeout(() => { taps = []; $('tap').textContent = 'Tap'; }, 2000);
  if (taps.length < 2) return;
  const bpm = Math.max(40, Math.min(160, Math.round(60000 / ((taps[taps.length - 1] - taps[0]) / (taps.length - 1)))));
  state.bpm = bpm; $('bpm').value = bpm; $('bpmout').textContent = bpm; save();
};
$('vol').oninput = e => { state.vol = e.target.value / 100; if (master) master.gain.value = state.vol; };
[['mDrums','drums'],['mBass','bass'],['mChords','chords'],['mRiff','riff']].forEach(([id, k]) => $(id).onchange = e => { state.mix[k] = e.target.checked; paintHit(); });
$('play').onclick = () => state.playing ? stopPlay() : startPlay();
$('strip').onclick = e => { const b = e.target.closest('.rl-bar'); if (!b) return; state.sel = +b.dataset.i; if (state.loop) state.loopBar = state.sel; paintChord(); };
$('loop').onchange = e => {
  state.loop = e.target.checked; state.loopBar = state.sel;
  $('loopDrums').disabled = !state.loop; paintPlayLabel(); paintChord();
};
$('loopDrums').onchange = e => { state.loopDrums = e.target.checked; };
$('positions').onclick = e => { const b = e.target.closest('button'); if (!b) return; state.pos = +b.dataset.p; renderPositions(); renderFretboard(); };
function setLabels(l){
  state.labels = l;
  $('labels').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.l === l)); renderFretboard();
}
$('shapes').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; state.shape = b.dataset.f;
  $('shapes').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); paintShape(); save();
};
$('labels').onclick = e => { const b = e.target.closest('button'); if (b) setLabels(b.dataset.l); };
$('views').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; state.view = b.dataset.v;
  $('views').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
  if (state.view === 'chord') setLabels('role'); else if (state.labels === 'role') setLabels('names'); else renderFretboard();
};
/* 3D guitar view: loads guitar3d.js (and three.js) the first time it is chosen */
let g3d = null, g3dLoading = null;
function setDim(d){
  const want3d = d === '3d';
  $('dim').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.d === (want3d ? '3d' : 'flat')));
  $('3d').hidden = !want3d; $('board').parentElement.hidden = want3d;
  if (!window.Inst.is()) try { localStorage.setItem('osb:riff3d', want3d ? '1' : '0'); } catch (e) {}
  if (!want3d || g3d || g3dLoading) return;
  $('3dmsg').textContent = 'Building the guitar…';
  g3dLoading = window.Inst.mount($('3d'), $('board')).then(m => {
    g3d = m; g3d.setCapo(state.capo);
    $('3dmsg').textContent = window.Inst.is() ? 'Lit keys are the notes of the scale. Drag sideways to move along the piano, and tap a lit key to hear it and add it to your riff.' : 'Drag sideways to slide along the neck, up and down to tilt. Pinch or scroll to zoom. Tap a note to hear it and add it to your riff.';
  }).catch(err => {
    g3dLoading = null; console.warn('3D guitar', err);
    $('3dmsg').textContent = 'This device could not draw the 3D guitar, so the flat fretboard is back.';
    setTimeout(() => setDim('flat'), 2500);
  });
}
const instDim = () => { const p = window.Inst.is(); $('dim').hidden = p; if (p){ const off = $('shapes').querySelector('button'); if (off) off.click(); state.pos = 0; renderPositions(); renderFretboard(); setDim('3d'); $('3dmsg').textContent = 'Lit keys are the notes of the scale. Drag sideways to move along the piano, and tap a lit key to hear it and add it to your riff.'; } else { let v = '0'; try { v = localStorage.getItem('osb:riff3d'); } catch (e) {} setDim(v === '1' ? '3d' : 'flat'); } renderTab(); }; document.addEventListener('osb:inst', instDim);
$('dim').onclick = e => { const b = e.target.closest('button'); if (b) setDim(b.dataset.d); };
$('3d').querySelectorAll('[data-cam]').forEach(b => b.onclick = () => g3d && g3d.view(b.dataset.cam));
$('board').onclick = e => {
  const g = e.target.closest('.n'); if (!g) return;
  const s = +g.dataset.s, f = +g.dataset.f; audition(s, f); state.recipe = null; $('recipe').value = '';
  setStep(state.cursor, {s, f});
};
$('tab').onclick = e => { const c = e.target.closest('.rl-cell'); if (!c) return; state.cursor = +c.dataset.step; paintHit(); const n = state.riff[state.cursor]; if (n) audition(n.s, n.f); };
$('recipe').onchange = e => { if (!e.target.value) return; state.recipe = e.target.value; loadRecipe(state.recipe); };
$('rest').onclick = () => { state.recipe = null; setStep(state.cursor, null); };
/* Undo last note: after a note is added the cursor has already moved on, so clear the selected
   step if it holds a note, otherwise step back to the previous one and clear that. */
$('clearStep').onclick = () => {
  state.recipe = null; $('recipe').value = '';
  if (!state.riff[state.cursor]) state.cursor = (state.cursor - 1 + state.len) % state.len;
  state.riff[state.cursor] = null; renderTab(); renderFretboard();
};
$('countIn').onchange = e => { state.countIn = e.target.checked; save(); };
/* Follow Along: the riff on a moving fretboard, repeated for four passes */
$('follow').onclick = () => {
  if (!window.FollowAlong) return;
  const notes = [], reps = state.len > 8 ? 2 : 4;
  for (let r = 0; r < reps; r++) state.riff.forEach((n, i) => { if (n) notes.push({ b: (r * state.len + i) / 2, s: n.s, f: n.f, d: 0.5 }); });
  if (!notes.length) { $('follow').textContent = 'Add notes first'; setTimeout(() => { $('follow').textContent = 'Follow along'; }, 1600); return; }
  if (state.playing) stopPlay();
  window.FollowAlong.open({ title: 'My riff', sub: 'Riff Lab', bpm: state.bpm, notes, beats: reps * state.len / 2, loop: true });
};
$('showOrder').onchange = e => { state.showOrder = e.target.checked; renderFretboard(); };
$('clearAll').onclick = () => { state.recipe = null; $('recipe').value = ''; state.riff = Array(state.len).fill(null); state.cursor = 0; renderTab(); renderFretboard(); };

$('rlen').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const n = +b.dataset.n; if (n === state.bars) return;
  const bar1 = state.riff.slice(0, spb());
  state.riff = n === 2 ? bar1.concat(bar1.map(x => x && {s:x.s, f:x.f})) : bar1;
  state.bars = n; recalcLen(); if (state.cursor >= state.len) state.cursor = 0;
  $('rlen').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', +x.dataset.n === n));
  if (state.recipe) loadRecipe(state.recipe); else { renderTab(); renderFretboard(); }
};
function paintTs(){
  $('ts').value = state.ts; $('feel').disabled = state.ts === '6/8';
  const n = $('tsnote'); n.hidden = state.ts !== '6/8';
  n.textContent = state.ts === '6/8' ? 'In 6/8 the tempo counts the two big beats of each bar, and the feel setting does not apply.' : '';
}
function setTs(ts){
  if (!TS[ts]) return;
  const old = spb(), bars = [];
  state.ts = ts; const sp = spb();
  for (let b = 0; b < state.bars; b++){ const bar = state.riff.slice(b * old, (b + 1) * old); while (bar.length < sp) bar.push(null); bars.push(bar.slice(0, sp)); }
  state.riff = [].concat(...bars); recalcLen(); if (state.cursor >= state.len) state.cursor = 0;
  paintTs(); if (state.recipe) loadRecipe(state.recipe); else { renderTab(); renderFretboard(); }
}
$('ts').onchange = e => setTs(e.target.value);
Object.entries(STYLES).forEach(([id, s]) => $('style').add(new Option(s.name, id)));
$('style').add(new Option("This song's strum", 'song'));
$('style').lastChild.disabled = true;

/* the songbook's own strum pattern for the open song (eight cells: D down, U up, B bass note,
   R/3/2/1 arpeggio, blank = no strings), turned into a backing style. 3/4 and 6/8 use the first six cells. */
function cellsToStyle(cells){
  const mk = n => {
    const cc = Array.from({length:n}, (_, i) => cells[i] || '');
    let c = '', b = '', bc = 0;
    const hasBass = cc.some(x => x === 'B' || x === 'R');
    cc.forEach((x, i) => {
      let ch = '.', bs = '.';
      if (x === 'D') ch = i === 0 ? 'D' : 'd';
      else if (x === 'U') ch = 'u';
      else if (x === 'B') bs = bc++ % 2 === 0 ? 'r' : 'f';
      else if (x === 'R') bs = 'r';
      else if (x && '321'.includes(x)) ch = {'3':'1', '2':'2', '1':'3'}[x];
      c += ch; b += bs;
    });
    const k = Array(n).fill('.'), s = Array(n).fill('.'), bb = b.split('');
    if (!hasBass){ bb[0] = 'r'; bb[n >> 1] = 'r'; }
    k[0] = 'k'; k[n >> 1] = 'k';
    if (n === 8){ s[2] = 'r'; s[6] = 'r'; } else s[3] = 'r';
    return {c, b:bb.join(''), k:k.join(''), s:s.join(''), h:'.'.repeat(n)};
  };
  return {'4/4':mk(8), '3/4':mk(6), '6/8':mk(6)};
}
function setSongStyle(pat){
  const opt = $('style').lastChild;
  if (pat && Array.isArray(pat.cells) && pat.cells.length){
    STYLES.song = {name:"This song's strum", dv:.7, p:cellsToStyle(pat.cells)};
    opt.disabled = false; opt.textContent = "This song's strum: " + (pat.name || 'pattern');
  } else {
    delete STYLES.song; opt.disabled = true; opt.textContent = "This song's strum (open a song first)";
  }
}
$('style').onchange = e => { state.style = e.target.value; save(); };
Object.entries(SOUNDS).forEach(([id, n]) => $('sound').add(new Option(n, id)));
$('sound').onchange = e => { state.sound = e.target.value; save(); previewChord(); };
Object.entries(FX).forEach(([id, n]) => $('fx').add(new Option(n, id)));
$('fx').onchange = e => { ensureCtx(); setFx(e.target.value); save(); previewChord(); };

/* build your own progression */
function chordOpts(c){
  const has = CHORDS.some(x => x[0] === c[0] && x[1] === c[1]), list = has ? CHORDS : [[c[0], c[1]]].concat(CHORDS);
  return list.map(x => `<option value="${x[0]}|${x[1]}"${x[0] === c[0] && x[1] === c[1] ? ' selected' : ''}>${numeral(x[0], x[1])}</option>`).join('');
}
function renderBuilder(){
  const on = state.prog === 'custom'; $('builder').hidden = !on; if (!on) return;
  const ch = PROGS.custom.ch;
  $('bsel').innerHTML = ch.map((c, i) => `<label class="rl-bsl"><span>Bar ${i + 1}</span><select data-i="${i}" aria-label="Chord for bar ${i + 1}">${chordOpts(c)}</select></label>`).join('');
  $('addBar').disabled = ch.length >= 16; $('delBar').disabled = ch.length <= 1;
}
function customChanged(){ if (state.sel >= PROGS.custom.ch.length) state.sel = 0; renderStrip(); renderBuilder(); renderFretboard(); }
$('bsel').onchange = e => {
  const s = e.target.closest('select'); if (!s) return; const p = s.value.split('|');
  PROGS.custom.ch[+s.dataset.i] = [+p[0], p[1]]; customChanged();
};
$('addBar').onclick = () => { const ch = PROGS.custom.ch; if (ch.length < 16) ch.push(ch.length ? ch[ch.length - 1].slice() : [0, 'M']); customChanged(); };
$('delBar').onclick = () => { const ch = PROGS.custom.ch; if (ch.length > 1) ch.pop(); customChanged(); };

/* chart degrees from the songbook (I, ii, bVII, V7, IVsus2, im7 ...) to [semitones, quality] */
function parseDeg(s){
  const m = /^([b#]?)(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(.*)$/.exec(String(s)); if (!m) return null;
  const base = {I:0, II:2, III:4, IV:5, V:7, VI:9, VII:11}[m[2].toUpperCase()], suf = m[3] || '', minor = m[2] !== m[2].toUpperCase();
  const off = (base + (m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0) + 12) % 12;
  let q;
  if (/dim/.test(suf)) q = 'm';
  else if (/^maj7/.test(suf)) q = 'M7';
  else if (minor || (/^m/.test(suf) && !/^maj/.test(suf))) q = /7/.test(suf) ? 'm7' : 'm';
  else q = /^(7|9|11|13)/.test(suf) ? '7' : 'M';
  return [off, q];
}
const degToChord = d => parseDeg(d);
function sectionChords(sec){
  const out = [];
  (sec.lines || []).forEach(line => line.forEach(d => {
    const c = parseDeg(d); if (!c) return; const last = out[out.length - 1];
    if (!last || last[0] !== c[0] || last[1] !== c[1]) out.push(c);
  }));
  return out.slice(0, 16);
}

/* song hookup: the songbook tells us which song is open */
let songInfo = null;
function paintMatch(){
  const b = $('match'); if (!songInfo){ b.hidden = true; return; }
  b.hidden = false; b.textContent = 'Match ' + songInfo.short + ': key of ' + KEYS[songInfo.key][0] + (songInfo.ts !== '4/4' ? ', ' + songInfo.ts : '') + (songInfo.capo ? ', capo ' + songInfo.capo : '') + ', ' + songInfo.bpm + ' BPM';
  const secs = songInfo.sections.map(sec => ({name:sec.name, ch:sectionChords(sec)})).filter(x => x.ch.length);
  songInfo.secChords = secs;
  $('fromsong').hidden = !secs.length;
  $('songname').textContent = songInfo.short;
  $('sections').innerHTML = '<option value="">Choose a section…</option>' + secs.map((x, i) => `<option value="${i}">${x.name}: ${x.ch.map(c => numeral(c[0], c[1])).join('  ')}</option>`).join('');
}
$('sections').onchange = e => {
  if (!songInfo || e.target.value === '') return;
  const sec = songInfo.secChords[+e.target.value]; e.target.value = ''; if (!sec) return;
  PROGS.custom.ch = sec.ch.map(c => c.slice()); state.prog = 'custom'; $('prog').value = 'custom';
  if (songInfo.ts !== state.ts) setTs(songInfo.ts);
  state.key = songInfo.key; state.capo = songInfo.capo; state.bpm = Math.max(40, Math.min(160, songInfo.bpm)); state.feel = 'straight';
  state.scale = (songInfo.minor || sec.ch[0][1][0] === 'm') ? 'minpent' : 'majpent'; state.sel = 0; state.pos = 0;
  $('key').value = state.key; $('scale').value = state.scale; $('feel').value = 'straight'; $('bpm').value = state.bpm; $('bpmout').textContent = state.bpm;
  paintCapo(); refreshAll(); if (state.recipe) loadRecipe(state.recipe);
};
$('match').onclick = () => {
  if (!songInfo) return;
  if (songInfo.ts !== state.ts) setTs(songInfo.ts);
  state.key = songInfo.key; state.capo = songInfo.capo; state.bpm = Math.max(40, Math.min(160, songInfo.bpm));
  $('key').value = state.key; $('bpm').value = state.bpm; $('bpmout').textContent = state.bpm; paintCapo();
  renderStrip(); if (state.recipe) loadRecipe(state.recipe); else { renderTab(); renderFretboard(); }
};
document.addEventListener('visibilitychange', () => { if (document.hidden){ stopPlay(); tunerStop(); trnStop(); } });
window.RiffLab = {
  hush(v){ hush = !!v; }, pitch: detectPitch, conduct, render: renderBand, micAdd, micRemove, audition,
  riff(){ const notes = []; state.riff.forEach((n, i) => { if (n) notes.push({b:i / 2, s:n.s, f:n.f, d:.5}); }); return {title:state.recipe && RECIPES[state.recipe] ? RECIPES[state.recipe].name : 'My riff', sub:KEYS[state.key][0] + ' ' + SCALES[state.scale].name, bpm:state.bpm, notes, beats:state.len / 2}; }, stopConduct(){ if (cond) stopPlay(); }, show(){ if (cond) stopPlay(); },
  hide(){ if (state.playing) stopPlay(); tunerStop(); trnStop(); },
  song(s, key, capo, pat){ setSongStyle(s ? pat : null); songInfo = s && typeof s.key === 'number' ? {short:s.short || s.title, key:(((typeof key === 'number' ? key : s.key) % 12) + 12) % 12, capo:Math.max(0, Math.min(7, capo | 0)), ts:(/^(\d+\/\d+)/.exec(s.time || '') || [])[1] in TS ? /^(\d+\/\d+)/.exec(s.time)[1] : '4/4', bpm:s.bpm || 90, minor:!!s.minor, sections:Array.isArray(s.sections) ? s.sections : []} : null; paintMatch(); }
};

$('loopDrums').disabled = true;
const had = load();
$('ttuning').value = tun.tuning; tunerStrings();
$('tmode').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.m === tun.mode));
showTuner(null, true);
trnPaint(); trnPrompt(); trnBoard(); trnStats(); $('trnotes').hidden = true;
$('key').value = state.key; $('scale').value = state.scale; $('prog').value = state.prog; $('feel').value = state.feel;
$('bpm').value = state.bpm; $('bpmout').textContent = state.bpm;
$('views').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === state.view));
$('labels').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.l === state.labels));
$('rlen').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', +x.dataset.n === state.bars));
$('style').value = state.style; $('sound').value = state.sound; $('fx').value = state.fx; paintTs();
$('recipe').value = state.recipe || '';
$('shapes').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.f === state.shape));
paintCapo();
$('showOrder').checked = state.showOrder; $('countIn').checked = state.countIn;
refreshAll();
if (window.Inst.is()) instDim(); else try { if (localStorage.getItem('osb:riff3d') === '1') setDim('3d'); } catch (e) {}
if (!had) { state.recipe = 'chug'; $('recipe').value = 'chug'; loadRecipe('chug'); }


})();
