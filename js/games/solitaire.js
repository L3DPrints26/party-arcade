(function () {
'use strict';
// Klondike. Card 0..51: suit = c / 13 (spades, hearts, diamonds, clubs), rank = c % 13 (0 = ace).
const suit = c => c / 13 | 0, rank = c => c % 13, red = c => suit(c) === 1 || suit(c) === 2;

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = (t + Math.imul(t ^ t >>> 7, 61 | t)) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function deal(seed, draw) {
  const d = Array.from({ length: 52 }, (_, i) => i), r = rng(seed);
  for (let i = 51; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const x = d[i]; d[i] = d[j]; d[j] = x; }
  const g = { seed, draw: draw === 3 ? 3 : 1, st: [], w: [], f: [[], [], [], []], t: [], down: [], moves: 0, undos: 0, ms: 0, line: [0], won: false };
  for (let i = 0; i < 7; i++) { g.t.push(d.splice(0, i + 1)); g.down.push(i); }
  g.st = d;
  return g;
}
const fits = (g, c, to) => {
  if (to.p === 'f') return suit(c) === to.i && rank(c) === g.f[to.i].length;
  const t = g.t[to.i];
  if (!t.length) return rank(c) === 12;
  const top = t[t.length - 1];
  return g.down[to.i] < t.length && red(top) !== red(c) && rank(top) === rank(c) + 1;
};
function stackFrom(g, from) {
  if (from.p === 'w') return g.w.slice(-1);
  if (from.p === 'f') return g.f[from.i].slice(-1);
  if (from.n < g.down[from.i]) return [];
  return g.t[from.i].slice(from.n);
}
function canMove(g, from, to) {
  const s = stackFrom(g, from);
  if (!s.length || (to.p !== 'f' && to.p !== 't')) return false;
  if (from.p === to.p && from.i === to.i) return false;
  if (to.p === 'f' && s.length !== 1) return false;
  return fits(g, s[0], to);
}
function record(g) { g.moves++; g.line.push(g.f.reduce((a, f) => a + f.length, 0)); g.won = g.line[g.line.length - 1] === 52; }
function move(g, from, to) {
  if (!canMove(g, from, to)) return false;
  const n = stackFrom(g, from).length;
  const src = from.p === 'w' ? g.w : from.p === 'f' ? g.f[from.i] : g.t[from.i];
  const cards = src.splice(src.length - n, n);
  (to.p === 'f' ? g.f[to.i] : g.t[to.i]).push(...cards);
  if (from.p === 't' && g.down[from.i] && g.down[from.i] >= src.length) g.down[from.i] = src.length - 1;
  if (g.down[from.i] < 0) g.down[from.i] = 0;
  record(g);
  return true;
}
function draw(g) {
  if (g.st.length) { for (let k = 0; k < g.draw && g.st.length; k++) g.w.push(g.st.pop()); }
  else if (g.w.length) { g.st = g.w.reverse(); g.w = []; }
  else return false;
  record(g);
  return true;
}
function homeMove(g) {
  const srcs = [{ p: 'w' }].concat(g.t.map((t, i) => ({ p: 't', i, n: t.length - 1 })));
  for (const from of srcs) for (let i = 0; i < 4; i++) if (canMove(g, from, { p: 'f', i })) return { from, to: { p: 'f', i } };
  return null;
}
// one step of auto-finish: send a card home, else get the waste out of the way, else draw
function autoStep(g) {
  const h = homeMove(g);
  if (h) return move(g, h.from, h.to);
  for (let i = 0; i < 7; i++) if (g.w.length && canMove(g, { p: 'w' }, { p: 't', i })) return move(g, { p: 'w' }, { p: 't', i });
  return draw(g);
}
function canFinish(g) {
  if (g.won || g.down.some(d => d > 0)) return false;
  const c = JSON.parse(JSON.stringify(g));
  let stall = 0;
  for (let i = 0; i < 600 && !c.won; i++) {
    const before = c.line[c.line.length - 1];
    if (!autoStep(c)) return false;
    stall = c.line[c.line.length - 1] > before ? 0 : stall + 1;
    if (stall > 80) return false;
  }
  return c.won;
}
// best destination for a tapped card
function bestTarget(g, from) {
  const s = stackFrom(g, from);
  if (!s.length) return null;
  if (s.length === 1 && from.p !== 'f') for (let i = 0; i < 4; i++) if (canMove(g, from, { p: 'f', i })) return { p: 'f', i };
  const opts = [];
  for (let i = 0; i < 7; i++) if (canMove(g, from, { p: 't', i })) opts.push(i);
  if (!opts.length) return null;
  const full = opts.find(i => g.t[i].length);
  if (full != null) return { p: 't', i: full };
  // moving a king that already sits on an empty column is pointless
  if (from.p === 't' && from.n === 0) return null;
  return { p: 't', i: opts[0] };
}
function hint(g) {
  const h = homeMove(g);
  if (h) return h;
  for (let i = 0; i < 7; i++) {
    const n = g.down[i];
    if (n >= g.t[i].length || (n === 0 && rank(g.t[i][0]) === 12)) continue;
    const from = { p: 't', i, n };
    for (let j = 0; j < 7; j++) if (canMove(g, from, { p: 't', i: j })) return { from, to: { p: 't', i: j } };
  }
  for (let i = 0; i < 7; i++) if (canMove(g, { p: 'w' }, { p: 't', i })) return { from: { p: 'w' }, to: { p: 't', i } };
  if (g.st.length || g.w.length) return { draw: true };
  return null;
}

/* ---------- card art ---------- */
const SUIT = [
  'M50 8C38 28 10 40 10 62c0 13 10 21 21 21 7 0 13-3 16-8-1 8-4 13-9 17h24c-5-4-8-9-9-17 3 5 9 8 16 8 11 0 21-8 21-21C90 40 62 28 50 8z',
  'M50 90C38 74 8 58 8 34 8 20 18 11 30 11c9 0 17 6 20 14 3-8 11-14 20-14 12 0 22 9 22 23 0 24-30 40-42 56z',
  'M50 5C60 22 72 37 86 50 72 63 60 78 50 95 40 78 28 63 14 50 28 37 40 22 50 5z',
  'M50 8c-11 0-19 9-19 19 0 5 2 9 4 12-3-2-6-3-10-3-11 0-19 8-19 19s8 19 19 19c9 0 16-5 19-12 0 13-3 22-9 30h30c-6-8-9-17-9-30 3 7 10 12 19 12 11 0 19-8 19-19s-8-19-19-19c-4 0-7 1-10 3 2-3 4-7 4-12 0-10-8-19-19-19z'
];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const INK = ['#17191f', '#c4182c', '#c4182c', '#17191f'];
const pip = (s, x, y, size, flip) => '<path d="' + SUIT[s] + '" fill="' + INK[s] + '" transform="translate(' + x + ' ' + y + ') ' + (flip ? 'rotate(180) ' : '') + 'scale(' + size / 100 + ') translate(-50 -50)"/>';
const L = 30, M = 50, R = 70;
const LAYOUT = [null,
  [[M, 52], [M, 122]], [[M, 52], [M, 87], [M, 122]], [[L, 52], [R, 52], [L, 122], [R, 122]], [[L, 52], [R, 52], [M, 87], [L, 122], [R, 122]],
  [[L, 52], [R, 52], [L, 87], [R, 87], [L, 122], [R, 122]], [[L, 52], [R, 52], [M, 69], [L, 87], [R, 87], [L, 122], [R, 122]],
  [[L, 52], [R, 52], [M, 69], [L, 87], [R, 87], [M, 105], [L, 122], [R, 122]],
  [[L, 51], [R, 51], [L, 75], [R, 75], [M, 87], [L, 99], [R, 99], [L, 123], [R, 123]],
  [[L, 51], [R, 51], [M, 63], [L, 75], [R, 75], [L, 99], [R, 99], [M, 111], [L, 123], [R, 123]]];
function court(s, r) {
  const ink = INK[s], robe = s === 1 || s === 2 ? '#b3202f' : '#23366b';
  let o = '<rect x="15" y="40" width="70" height="92" rx="5" fill="#f3d77c" stroke="' + ink + '" stroke-width="2"/><rect x="19" y="44" width="62" height="84" rx="3" fill="none" stroke="#a87a1c" stroke-width="1.2"/>';
  // robe, shoulders, face
  o += '<path d="M23 126c2-22 12-30 27-32 15 2 25 10 27 32z" fill="' + robe + '"/><path d="M42 95l8 14 8-14z" fill="#fff"/><path d="M50 109v17" stroke="#f3d77c" stroke-width="3"/>';
  o += '<ellipse cx="50" cy="80" rx="12" ry="14" fill="#f6cfa8" stroke="#6a3f22" stroke-width="1"/>';
  o += '<path d="M45 78h3M52 78h3M46 87q4 2.5 8 0" stroke="#4a2c18" stroke-width="1.5" fill="none" stroke-linecap="round"/>';
  if (r === 12) o += '<path d="M36 69l-3-20 9 9 8-13 8 13 9-9-3 20z" fill="#e8ac1e" stroke="#6b4a08" stroke-width="1.5" stroke-linejoin="round"/><path d="M39 84q1 14 11 16 10-2 11-16-4 8-11 7-7 1-11-7z" fill="#8a6a52"/>';
  else if (r === 11) o += '<path d="M36 90c-6-10-5-30 14-31 19 1 20 21 14 31l-2-15q-12-2-17-9-3 7-8 9z" fill="#7a3d16"/><path d="M38 64l-2-13 7 6 7-10 7 10 7-6-2 13z" fill="#e8ac1e" stroke="#6b4a08" stroke-width="1.5" stroke-linejoin="round"/><circle cx="50" cy="46" r="2.5" fill="#fff" stroke="#6b4a08"/>';
  else o += '<path d="M35 72c0-14 8-19 16-19 9 0 15 6 14 19z" fill="' + robe + '" stroke="#6a3f22" stroke-width="1"/><path d="M34 71h32" stroke="#e8ac1e" stroke-width="4"/><path d="M61 62c4-14 14-17 19-13-8 1-11 8-15 17z" fill="#fff" stroke="#8a8a8a" stroke-width="1"/>';
  return o + pip(s, 27, 53, 13) + pip(s, 73, 119, 13, true);
}
const faceCache = [];
function faceSVG(c) {
  if (faceCache[c]) return faceCache[c];
  const s = suit(c), r = rank(c), ten = r === 9;
  let o = '<svg viewBox="0 0 100 140"><text x="' + (ten ? 6 : 8) + '" y="31" font-family="Georgia,\'Times New Roman\',serif" font-weight="700" font-size="34" fill="' + INK[s] + '"' + (ten ? ' textLength="38" lengthAdjust="spacingAndGlyphs"' : '') + '>' + RANKS[r] + '</text>' + pip(s, 78, 19, 29);
  if (r === 0) o += pip(s, 50, 86, s === 0 ? 66 : 56);
  else if (r < 10) o += LAYOUT[r].map(p => pip(s, p[0], p[1], r > 7 ? 21 : 24, p[1] > 90)).join('');
  else o += court(s, r);
  return (faceCache[c] = o + '</svg>');
}
const BACK = '<svg viewBox="0 0 100 140" preserveAspectRatio="none"><rect width="100" height="140" fill="#fbf8f0"/><rect x="7" y="7" width="86" height="126" rx="6" fill="#1d4a7a"/>' +
  (() => { let o = '<path stroke="#5f8fc4" stroke-width="1.2" fill="none" d="'; for (let k = -120; k <= 220; k += 13) o += 'M' + k + ' 7l126 126M' + k + ' 133l126-126'; return o + '" clip-path="inset(0)"/>'; })() +
  '<path d="M0 0h100v140H0zM7 13v114a6 6 0 006 6h74a6 6 0 006-6V13a6 6 0 00-6-6H13a6 6 0 00-6 6z" fill="#fbf8f0" fill-rule="evenodd"/><rect x="12" y="12" width="76" height="116" rx="4" fill="none" stroke="#cfe0f5" stroke-width="2"/><ellipse cx="50" cy="70" rx="19" ry="26" fill="#1d4a7a" stroke="#cfe0f5" stroke-width="2"/><path d="M50 52l11 18-11 18-11-18z" fill="#e2b94e"/></svg>';

const CSS = `
.g-solitaire{position:relative;width:100%;height:100%;display:flex;flex-direction:column;color:#eaf6ee;background:radial-gradient(120% 90% at 50% 20%,#17704a,#093322);user-select:none;-webkit-user-select:none}
.g-solitaire .hud{display:flex;justify-content:space-between;gap:8px;padding:8px 12px 2px;font-size:13px;font-weight:600;font-variant-numeric:tabular-nums;color:#b9dcc8;flex:none}
.g-solitaire .tbl{position:relative;flex:1;min-height:0;touch-action:none;overflow:hidden}
.g-solitaire .slot{position:absolute;left:0;top:0;box-sizing:border-box;border-radius:7px;border:2px solid rgba(255,255,255,.17);background:rgba(0,0,0,.14);display:grid;place-items:center}
.g-solitaire .slot svg{width:55%;opacity:.2}
.g-solitaire .card{position:absolute;left:0;top:0;transition:transform .22s cubic-bezier(.2,.7,.3,1);will-change:transform;cursor:pointer}
.g-solitaire .card.drag{transition:none}
.g-solitaire .in{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .22s ease}
.g-solitaire .card.dn .in{transform:rotateY(180deg)}
.g-solitaire .fc,.g-solitaire .bk{position:absolute;inset:0;border-radius:7px;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden;box-shadow:0 0 0 1px rgba(0,0,0,.28),0 -1px 3px rgba(0,0,0,.22)}
.g-solitaire .fc{background:linear-gradient(160deg,#fff,#f4f1ea)}
.g-solitaire .bk{transform:rotateY(180deg)}
.g-solitaire .fc svg,.g-solitaire .bk svg{display:block;width:100%;height:100%}
.g-solitaire .card.hint .fc,.g-solitaire .card.hint .bk,.g-solitaire .slot.hint{box-shadow:0 0 0 3px #ffd54a,0 0 14px #ffd54a}
.g-solitaire .bar{display:flex;gap:8px;padding:8px 10px calc(8px + env(safe-area-inset-bottom));flex:none;justify-content:center}
.g-solitaire .bar button{flex:1;max-width:130px;min-height:46px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(0,0,0,.28);color:#fff;font:600 13px system-ui,sans-serif;cursor:pointer}
.g-solitaire .bar button:disabled{opacity:.4}
.g-solitaire .bar button.go{background:#e2b94e;border-color:#f4d584;color:#2c2005}
@keyframes sosh{25%{translate:-4px 0}75%{translate:4px 0}}
.g-solitaire .card.shake{animation:sosh .22s ease}
`;
if (typeof Arcade !== 'undefined' && Arcade.css) Arcade.css(CSS);

const mk = (tag, cls, txt, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; };
const mmss = ms => { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

function mount(host, ctx) {
  const want = ctx.opts && +ctx.opts.draw === 3 ? 3 : 1, showHints = !(ctx.opts && ctx.opts.hints === false);
  const root = mk('div', 'g-solitaire', null, host); Arcade.kit.anim(ctx, root);
  const hud = mk('div', 'hud', null, root), hDeal = mk('span', null, '', hud), hMoves = mk('span', null, '', hud), hTime = mk('span', null, '', hud);
  const tbl = mk('div', 'tbl', null, root);
  const bar = mk('div', 'bar', null, root);
  const btn = (label, fn) => { const b = mk('button', null, label, bar); b.addEventListener('click', fn); return b; };
  let g, hist = [], dead = false, report = null, autoT = 0, cw = 50, ch = 70, gap = 4, left = 4, pos = [], drag = null, lastTick = Date.now();
  const timers = [];
  const later = (fn, ms) => { const t = setTimeout(() => { if (!dead) fn(); }, ms); timers.push(t); return t; };

  const slots = {};
  const addSlot = (key, art) => { const e = mk('div', 'slot', null, tbl); if (art) e.innerHTML = art; slots[key] = e; };
  addSlot('s', '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M20 12a8 8 0 11-2.6-5.9M20 4v4h-4"/></svg>');
  for (let i = 0; i < 4; i++) addSlot('f' + i, '<svg viewBox="0 0 100 100"><path d="' + SUIT[i] + '" fill="#fff"/></svg>');
  for (let i = 0; i < 7; i++) addSlot('t' + i);
  const cards = Array.from({ length: 52 }, (_, c) => {
    const e = mk('div', 'card dn', null, tbl), inn = mk('div', 'in', null, e);
    mk('div', 'fc', null, inn).innerHTML = faceSVG(c);
    mk('div', 'bk', null, inn).innerHTML = BACK;
    e.dataset.c = c;
    return e;
  });

  const stats = () => ctx.save.get('stats', { played: 0, won: 0, best: 0 });
  const persist = () => ctx.save.set('game', { g, hist: hist.slice(-60) });
  function place(c, x, y, z, down) {
    const e = cards[c];
    e.style.width = cw + 'px'; e.style.height = ch + 'px';
    e.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    e.style.zIndex = z;
    e.classList.toggle('dn', !!down);
  }
  const colX = i => left + i * (cw + gap);
  function layout() {
    const W = tbl.clientWidth || ctx.size.w, H = tbl.clientHeight || ctx.size.h - 90;
    gap = Math.max(3, Math.round(W * .011));
    cw = Math.floor(Math.min((W - 8 - 6 * gap) / 7, H / 6.2, 96)); ch = Math.round(cw * 1.42);
    left = Math.round((W - 7 * cw - 6 * gap) / 2);
    const top = 6, tTop = top + ch + 14;
    pos = {};
    const slot = (key, x, y) => { const s = slots[key]; s.style.width = cw + 'px'; s.style.height = ch + 'px'; s.style.transform = 'translate(' + x + 'px,' + y + 'px)'; pos[key] = { x, y }; };
    for (let i = 0; i < 4; i++) slot('f' + i, colX(i), top);
    slot('s', colX(6), top);
    pos.w = { x: colX(5), y: top };
    for (let i = 0; i < 7; i++) slot('t' + i, colX(i), tTop);
    g.f.forEach((f, i) => f.forEach((c, n) => place(c, pos['f' + i].x, top, 10 + n)));
    g.st.forEach((c, n) => place(c, pos.s.x - Math.min(2, Math.floor((g.st.length - 1 - n) / 8)), top, 10 + n, true));
    const shown = g.draw === 3 ? 3 : 1, from = Math.max(0, g.w.length - shown);
    g.w.forEach((c, n) => place(c, pos.w.x - (n < from ? 0 : (g.w.length - 1 - n)) * Math.round(cw * .3) , top, 10 + n));
    g.t.forEach((col, i) => {
      const down = g.down[i], up = col.length - down;
      let dn = Math.round(ch * .15), du = Math.round(ch * .34);
      const room = H - tTop - ch - 4;
      if (down * dn + Math.max(0, up - 1) * du > room && up > 1) du = Math.max(Math.round(ch * .17), Math.floor((room - down * dn) / (up - 1)));
      let y = tTop;
      col.forEach((c, n) => { place(c, colX(i), y, 10 + n, n < down); y += n < down ? dn : du; });
    });
  }
  function render() {
    layout();
    hDeal.textContent = 'Deal ' + g.seed + ' · draw ' + g.draw;
    hMoves.textContent = 'Moves ' + g.moves;
    hTime.textContent = mmss(g.ms);
    bUndo.disabled = !hist.length || g.won;
    const fin = canFinish(g);
    bAuto.style.display = fin ? '' : 'none';
    bHint.style.display = fin || !showHints ? 'none' : '';
    bAuto.disabled = !!autoT;
  }
  function find(c) {
    if (g.w.includes(c)) return c === g.w[g.w.length - 1] ? { p: 'w' } : null;
    if (g.st.includes(c)) return { p: 's' };
    for (let i = 0; i < 4; i++) if (g.f[i].includes(c)) return c === g.f[i][g.f[i].length - 1] ? { p: 'f', i } : null;
    for (let i = 0; i < 7; i++) { const n = g.t[i].indexOf(c); if (n >= 0) return n >= g.down[i] ? { p: 't', i, n } : null; }
    return null;
  }
  function act(fn) {
    if (g.won) return false;
    const snap = JSON.stringify([g.st, g.w, g.f, g.t, g.down]);
    const score = g.line[g.line.length - 1];
    if (!fn()) return false;
    if (g.moves === 1 && !g.counted) { g.counted = true; const s = stats(); s.played++; ctx.save.set('stats', s); }
    hist.push(snap); if (hist.length > 400) hist.shift();
    ctx.sfx(g.line[g.line.length - 1] > score ? 'good' : 'place');
    render(); persist();
    if (g.won) win();
    return true;
  }
  function undo() {
    if (!hist.length || g.won || autoT) return;
    const [st, w, f, t, down] = JSON.parse(hist.pop());
    Object.assign(g, { st, w, f, t, down });
    g.undos++; record(g);
    ctx.sfx('flip'); render(); persist();
  }
  function showReport(won) {
    if (report) report.close();
    const s = stats();
    report = Arcade.ui.report(host, {
      title: won ? 'You win' : 'Deal over', sub: 'Deal ' + g.seed + ', draw ' + g.draw, xLabel: 'Moves', yLabel: 'Cards on the foundations',
      series: [{ name: 'Cards home', color: '#e2b94e', data: g.line }],
      stats: [['Time', mmss(g.ms)], ['Moves', g.moves], ['Undos', g.undos], ['Cards home', g.line[g.line.length - 1]], ['Wins', s.won + ' of ' + s.played], ['Best time', s.best ? mmss(s.best) : '-']],
      buttons: [{ label: 'New deal', primary: true, onClick: () => start(newSeed()) }, { label: 'Replay deal', onClick: () => start(g.seed) }]
    });
  }
  function win() {
    clearTimeout(autoT); autoT = 0;
    const s = stats(); s.won++; if (!s.best || g.ms < s.best) s.best = g.ms; ctx.save.set('stats', s);
    ctx.save.set('game', null);
    ctx.sfx('win');
    // foundation cards spill off the table
    let k = 0;
    later(() => {
      for (let n = 12; n >= 0; n--) for (let i = 0; i < 4; i++) {
        const c = g.f[i][n]; if (c == null) continue;
        const e = cards[c], x = pos['f' + i].x, y = pos['f' + i].y, dx = (i - 1.6) * 40 + (n % 5 - 2) * 30;
        if (e.animate) e.animate([{ transform: 'translate(' + x + 'px,' + y + 'px)' }, { transform: 'translate(' + (x + dx) + 'px,' + (tbl.clientHeight - ch) + 'px) rotate(' + dx / 6 + 'deg)', offset: .55 },
          { transform: 'translate(' + (x + dx * 1.5) + 'px,' + (tbl.clientHeight * .55) + 'px)', offset: .75 }, { transform: 'translate(' + (x + dx * 2) + 'px,' + (tbl.clientHeight + ch) + 'px)' }], { duration: 1100, delay: k++ * 28, easing: 'ease-in', fill: 'forwards' });
      }
    }, 300);
    later(() => showReport(true), 2600);
  }
  const newSeed = () => 1 + Math.floor(Math.random() * 99999);
  function start(seed) {
    if (report) { report.close(); report = null; }
    clearTimeout(autoT); autoT = 0;
    cards.forEach(e => e.getAnimations && e.getAnimations().forEach(a => a.cancel()));
    g = deal(seed, want); hist = []; persist(); render(); ctx.sfx('deal');
  }
  const bUndo = btn('Undo', undo);
  const bHint = btn('Hint', () => {
    if (g.won) return;
    const h = hint(g);
    tbl.querySelectorAll('.hint').forEach(e => e.classList.remove('hint'));
    if (!h) { ctx.sfx('bad'); return; }
    const els = [];
    if (h.draw) els.push(g.st.length ? cards[g.st[g.st.length - 1]] : slots.s);
    else {
      els.push(cards[stackFrom(g, h.from)[0]]);
      const dest = h.to.p === 'f' ? g.f[h.to.i] : g.t[h.to.i];
      els.push(dest.length ? cards[dest[dest.length - 1]] : slots[h.to.p + h.to.i]);
    }
    els.forEach(e => e.classList.add('hint'));
    ctx.sfx('tap');
    later(() => els.forEach(e => e.classList.remove('hint')), 1400);
  });
  const bAuto = btn('Auto finish', () => {
    const step = () => { autoT = 0; if (g.won) return; if (act(() => autoStep(g)) && !g.won) { autoT = later(step, 110); bAuto.disabled = true; } };
    if (!autoT) step();
  });
  bAuto.className = 'go';
  btn('Restart', () => start(g.seed));
  btn('New deal', () => { if (g.moves && !g.won) showReport(false); else start(newSeed()); });

  const tap = (c, from) => {
    const to = bestTarget(g, from);
    if (to) act(() => move(g, from, to));
    else { const e = cards[c]; e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake'); ctx.sfx('bad'); }
  };
  tbl.addEventListener('pointerdown', e => {
    if (g.won || autoT || drag) return;
    const ce = e.target.closest('.card');
    if (!ce) { if (e.target.closest('.slot') === slots.s) act(() => draw(g)); return; }
    const c = +ce.dataset.c, from = find(c);
    if (!from) { if (g.w.includes(c)) tap(g.w[g.w.length - 1], { p: 'w' }); return; }
    if (from.p === 's') { act(() => draw(g)); return; }
    e.preventDefault();
    const stack = stackFrom(g, from);
    drag = { c, from, stack, x: e.clientX, y: e.clientY, moved: false, id: e.pointerId, base: stack.map(k => cards[k].style.transform) };
    try { tbl.setPointerCapture(e.pointerId); } catch (x) {}
  });
  tbl.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 8) return;
    drag.moved = true; drag.dx = dx; drag.dy = dy;
    drag.stack.forEach((k, n) => { const el = cards[k]; el.classList.add('drag'); el.style.zIndex = 200 + n; el.style.transform = drag.base[n] + ' translate(' + dx + 'px,' + dy + 'px)'; });
  });
  const release = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    d.stack.forEach(k => cards[k].classList.remove('drag'));
    if (e.type === 'pointercancel') { layout(); return; }
    if (!d.moved) { tap(d.c, d.from); return; }
    // drop on the legal pile the card overlaps the most
    const m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(d.base[0]);
    const x = +m[1] + d.dx, y = +m[2] + d.dy;
    let best = null, area = 0;
    const consider = (p, i, px, py, h) => {
      if (!canMove(g, d.from, { p, i })) return;
      const a = Math.max(0, Math.min(x + cw, px + cw) - Math.max(x, px)) * Math.max(0, Math.min(y + ch, py + h) - Math.max(y, py));
      if (a > area) { area = a; best = { p, i }; }
    };
    for (let i = 0; i < 4; i++) consider('f', i, pos['f' + i].x, pos['f' + i].y, ch);
    for (let i = 0; i < 7; i++) consider('t', i, pos['t' + i].x, pos['t' + i].y, tbl.clientHeight - pos['t' + i].y);
    if (!best || !act(() => move(g, d.from, best))) { layout(); ctx.sfx('bad'); }
  };
  tbl.addEventListener('pointerup', release);
  tbl.addEventListener('pointercancel', release);

  const clock = setInterval(() => {
    const now = Date.now(), dt = Math.min(2000, now - lastTick); lastTick = now;
    if (g.moves && !g.won && !document.hidden && !report) { g.ms += dt; hTime.textContent = mmss(g.ms); }
  }, 500);

  const saved = ctx.save.get('game', null);
  if (saved && saved.g && saved.g.draw === want && !saved.g.won) { g = saved.g; hist = saved.hist || []; render(); }
  else start(newSeed());
  ctx.onResize(() => { if (!dead) layout(); });
  requestAnimationFrame(() => { if (!dead) layout(); });
  const how = Arcade.ui.howTo(host, { title: 'Klondike', key: 'solitaire', steps: ['Build the four foundations from ace to king, one suit each.', 'In the columns, stack cards downward in alternating colors. Only a king goes on an empty column.', 'Tap a card to send it where it fits, or drag it. Tap the deck to draw.'] });
  return { destroy() { dead = true; if (g.moves && !g.won) persist(); clearInterval(clock); timers.forEach(clearTimeout); how.close(); if (report) report.close(); root.remove(); } };
}

function cover() {
  const card = (c, x, y, a, w) => '<g transform="translate(' + x + ' ' + y + ') rotate(' + a + ' ' + w / 2 + ' ' + w * 1.4 + ')"><rect x="4" y="8" width="' + w + '" height="' + w * 1.4 + '" rx="' + w * .08 + '" fill="#000" opacity=".3"/><rect width="' + w + '" height="' + w * 1.4 + '" rx="' + w * .08 + '" fill="#fdfcf8" stroke="#0003"/><g transform="scale(' + w / 100 + ')">' + faceSVG(c).replace(/^<svg[^>]*>|<\/svg>$/g, '') + '</g></g>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><radialGradient id="sobg" cx=".5" cy=".3" r=".9"><stop offset="0" stop-color="#23925f"/><stop offset="1" stop-color="#062b1c"/></radialGradient></defs><rect width="512" height="512" fill="url(#sobg)"/>' +
    card(13 * 3 + 9, 156, 112, -33, 190) + card(13 * 1 + 10, 160, 108, -14, 190) + card(13 * 2 + 11, 164, 108, 5, 190) + card(12, 168, 114, 24, 190) + '</svg>';
}

Arcade.register({
  id: 'solitaire', title: 'Solitaire', tagline: 'Classic Klondike, draw one or three.',
  how: 'Build all four suits from ace to king on the foundations. Stack the columns downward in alternating colors, and put kings on empty columns. Tap or drag cards; undo is unlimited.',
  colors: ['#15803d', '#052e16'], kind: 'solo', cat: 'cards',
  options: [...(Arcade.kit ? [Arcade.kit.animOption] : []), { id: 'draw', label: 'Cards per draw', type: 'select', choices: [{ v: 1, label: 'Draw 1' }, { v: 3, label: 'Draw 3' }], default: 1 },
    { id: 'hints', label: 'Hint button', hint: 'Shows a Hint button that points at a legal move.', type: 'toggle', default: true }],
  cover, mount,
  logic: { deal, draw, move, canMove, autoStep, canFinish, homeMove, hint, bestTarget }
});
})();
