(function () {
'use strict';
const PAD = 22;
const SIZES = { '6x5': [6, 5], '7x6': [7, 6], '8x7': [8, 7] };
let COLS, ROWS, N, WIN, BYCELL, ORDER;
const TABLES = {};
// switch the module tables to a board size (every public entry point calls this with the state's size)
function setSize(key) {
  if (!TABLES[key]) {
    const [cols, rows] = SIZES[key], n = cols * rows, win = [], by = [];
    for (let i = 0; i < n; i++) by.push([]);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      const er = r + 3 * dr, ec = c + 3 * dc;
      if (er < 0 || er >= rows || ec < 0 || ec >= cols) continue;
      const w = [0, 1, 2, 3].map(k => (r + k * dr) * cols + c + k * dc);
      win.push(w);
      w.forEach(i => by[i].push(w));
    }
    const order = Array.from({ length: cols }, (_, i) => i).sort((x, y) => Math.abs(x - (cols - 1) / 2) - Math.abs(y - (cols - 1) / 2) || y - x);
    TABLES[key] = { cols, rows, n, win, by, order };
  }
  const T = TABLES[key];
  COLS = T.cols; ROWS = T.rows; N = T.n; WIN = T.win; BYCELL = T.by; ORDER = T.order;
}
setSize('7x6');
const sizeOf = s => SIZES[s.size] ? s.size : '7x6';
function dropRow(b, c) { for (let r = ROWS - 1; r >= 0; r--) if (b[r * COLS + c] < 0) return r; return -1; }
function winAt(b, i, p) {
  for (const w of BYCELL[i]) if (b[w[0]] === p && b[w[1]] === p && b[w[2]] === p && b[w[3]] === p) return w;
  return null;
}
function evalBoard(b, me) {
  let sc = 0;
  for (let k = 0; k < WIN.length; k++) {
    const w = WIN[k]; let m = 0, o = 0;
    for (let j = 0; j < 4; j++) { const v = b[w[j]]; if (v === me) m++; else if (v >= 0) o++; }
    if (m && !o) sc += m === 3 ? 50 : m === 2 ? 6 : 1;
    else if (o && !m) sc -= o === 3 ? 56 : o === 2 ? 6 : 1;
  }
  const mid = COLS >> 1;
  for (let r = 0; r < ROWS; r++) { const v = b[r * COLS + mid]; if (v === me) sc += 8; else if (v >= 0) sc -= 8; }
  return sc;
}
let aborted = false, nodes = 0, deadline = 0;
function negamax(b, cur, d, alpha, beta) {
  if ((++nodes & 1023) === 0 && Date.now() > deadline) aborted = true;
  if (aborted) return 0;
  let any = false;
  for (let k = 0; k < COLS; k++) {
    const c = ORDER[k], r = dropRow(b, c);
    if (r < 0) continue;
    any = true;
    const i = r * COLS + c;
    b[i] = cur;
    if (winAt(b, i, cur)) { b[i] = -1; return 100000 + d; }
    b[i] = -1;
  }
  if (!any) return 0;
  if (d === 0) return evalBoard(b, cur);
  let best = -Infinity;
  for (let k = 0; k < COLS; k++) {
    const c = ORDER[k], r = dropRow(b, c);
    if (r < 0) continue;
    const i = r * COLS + c;
    b[i] = cur;
    const v = -negamax(b, 1 - cur, d - 1, -beta, -alpha);
    b[i] = -1;
    if (aborted) return 0;
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}
// Pop Out: moves 0..COLS-1 drop, COLS + c pops your own disc from the bottom of column c
function popLegal(b, p) {
  const out = [];
  for (let k = 0; k < COLS; k++) if (b[ORDER[k]] < 0) out.push(ORDER[k]);
  for (let k = 0; k < COLS; k++) if (b[(ROWS - 1) * COLS + ORDER[k]] === p) out.push(COLS + ORDER[k]);
  return out;
}
// applies m, returns { undo(), win: winning player or -1 }. A pop that lines up both players counts for the mover.
function popPlay(b, m, p) {
  if (m < COLS) {
    const i = dropRow(b, m) * COLS + m;
    b[i] = p;
    return { win: winAt(b, i, p) ? p : -1, undo: () => { b[i] = -1; } };
  }
  const c = m - COLS, old = [];
  for (let r = 0; r < ROWS; r++) old.push(b[r * COLS + c]);
  for (let r = ROWS - 1; r > 0; r--) b[r * COLS + c] = b[(r - 1) * COLS + c];
  b[c] = -1;
  let mine = false, theirs = false;
  for (let r = 0; r < ROWS; r++) { const i = r * COLS + c, v = b[i]; if (v >= 0 && winAt(b, i, v)) { if (v === p) mine = true; else theirs = true; } }
  return { win: mine ? p : theirs ? 1 - p : -1, undo: () => { for (let r = 0; r < ROWS; r++) b[r * COLS + c] = old[r]; } };
}
function popSearch(b, cur, d, alpha, beta) {
  if ((++nodes & 511) === 0 && Date.now() > deadline) aborted = true;
  if (aborted) return 0;
  if (d === 0) return evalBoard(b, cur);
  let best = -Infinity;
  for (const m of popLegal(b, cur)) {
    const x = popPlay(b, m, cur);
    const v = x.win === cur ? 100000 + d : x.win >= 0 ? -100000 - d : -popSearch(b, 1 - cur, d - 1, -beta, -alpha);
    x.undo();
    if (aborted) return 0;
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best === -Infinity ? 0 : best;
}
function popAI(s, p, lv, budget) {
  const b = s.b.slice(), act = m => m < COLS ? { c: m } : { c: m - COLS, pop: true };
  let order = popLegal(b, p);
  if (!order.length) return null;
  if (lv.m && Math.random() < lv.m) return act(order[Math.floor(Math.random() * order.length)]);
  let best = order[0];
  deadline = Date.now() + (budget || lv.t); aborted = false; nodes = 0;
  for (let d = 1; d <= Math.min(lv.d, 8); d++) {
    let bm = null, bv = -Infinity;
    for (const m of order) {
      const x = popPlay(b, m, p);
      const v = x.win === p ? 200000 : x.win >= 0 ? -200000 : -popSearch(b, 1 - p, d - 1, -Infinity, -bv);
      x.undo();
      if (aborted) break;
      if (v > bv) { bv = v; bm = m; }
    }
    if (aborted) break;
    best = bm; order = [bm].concat(order.filter(m => m !== bm));
    if (bv >= 100000) break;
  }
  return act(best);
}
const LV = { 1: { d: 1, m: 0.5, t: 20 }, 2: { d: 2, m: 0.22, t: 30 }, 3: { d: 4, m: 0.05, t: 60 }, 4: { d: 7, m: 0, t: 90 }, 5: { d: 14, m: 0, t: 95 } };
function aiMove(s, p, diff, budget) {
  const lv = LV[diff] || LV[3];
  setSize(sizeOf(s));
  if (s.pop) return popAI(s, p, lv, budget);
  const maxDepth = lv.d;
  const b = s.b.slice();
  const legal = ORDER.filter(c => dropRow(b, c) >= 0);
  if (!legal.length) return null;
  if (lv.m && Math.random() < lv.m) return { c: legal[Math.floor(Math.random() * legal.length)] };
  if (s.n < 2) { const o = legal.filter(c => Math.abs(c - (COLS - 1) / 2) <= 1); return { c: o[Math.floor(Math.random() * o.length)] }; }
  let best = legal[0];
  deadline = Date.now() + (budget || lv.t); aborted = false; nodes = 0;
  let order = legal.slice();
  for (let d = 1; d <= maxDepth; d++) {
    let bc = null, bv = -Infinity, alpha = -Infinity;
    for (const c of order) {
      const i = dropRow(b, c) * COLS + c;
      b[i] = p;
      let v;
      if (winAt(b, i, p)) v = 200000; else v = -negamax(b, 1 - p, d - 1, -Infinity, -alpha);
      b[i] = -1;
      if (aborted) break;
      if (v > bv) { bv = v; bc = c; }
      if (v > alpha) alpha = v;
    }
    if (aborted) break;
    best = bc; order = [bc].concat(order.filter(c => c !== bc));
    if (bv >= 100000) break;
  }
  return { c: best };
}

/* Undo against the computer. The snapshots live in the state, so the host stays in charge. */
function withUndo(G) {
  const init = G.init, action = G.action;
  G.init = function (players, opts) {
    const s = init.call(this, players, opts);
    if (players.length === 2 && players.filter(p => !p.bot).length === 1) { s.hu = players[0].bot ? 1 : 0; s.un = []; }
    return s;
  };
  G.action = function (s, p, a) {
    if (a && a.k === 'undo') {
      if (!s.un || !s.un.length || p !== s.hu || s.turn !== p || s.over) return null;
      const back = JSON.parse(s.un.pop()); back.un = s.un; return back;
    }
    const un = s.un;
    if (!un || p !== s.hu) return action.call(this, s, p, a);
    delete s.un; const snap = JSON.stringify(s); s.un = un;
    const out = action.call(this, s, p, a);
    if (out) { out.un = un; un.push(snap); if (un.length > 20) un.shift(); }
    return out;
  };
}
/* Corner tools: Undo against the computer, and one button that holds the on-screen settings. */
const TOOLCSS = '.pa-tools{position:absolute;right:8px;bottom:8px;z-index:5;display:flex;gap:8px;font:700 14px/1 system-ui,sans-serif}' +
  '.pa-tools button{min-width:44px;min-height:44px;padding:0 14px;border-radius:22px;border:1px solid rgba(255,255,255,.35);background:rgba(12,14,24,.72);color:#fff;font:inherit;cursor:pointer}' +
  '.pa-tools button:disabled{opacity:.35;cursor:default}.pa-tools svg{width:20px;height:20px;display:block;margin:auto}' +
  '.pa-tools .pa-pop{position:absolute;right:0;bottom:52px;display:grid;gap:6px;padding:8px;border-radius:16px;background:rgba(12,14,24,.96);box-shadow:0 10px 30px rgba(0,0,0,.5);white-space:nowrap}' +
  '.pa-tools .pa-pop[hidden]{display:none}.pa-tools .pa-pop button{display:flex;align-items:center;justify-content:space-between;gap:18px;text-align:left}' +
  '.pa-tools .pa-pop b{color:#ffd54a}.side>.pa-tools{left:8px;right:auto}.side>.pa-tools .pa-pop{left:0;right:auto}';
if (typeof Arcade !== 'undefined' && Arcade.css) Arcade.css(TOOLCSS);
// defs: [{ id, label, def, choices?: [[value, label]] }]. Returns { v: current values, state(s) }.
function cornerTools(root, ctx, defs, changed) {
  if (typeof Arcade !== 'undefined' && Arcade.gametools) return Arcade.gametools(root, ctx, defs, changed);
  const v = {}, box = document.createElement('div');
  box.className = 'pa-tools';
  const btn = (parent, text, label) => { const b = document.createElement('button'); b.type = 'button'; if (text) b.textContent = text; if (label) b.setAttribute('aria-label', label); parent.appendChild(b); return b; };
  const undo = btn(box, 'Undo');
  undo.className = 'pa-undo'; undo.style.display = 'none';
  undo.onclick = () => { ctx.sfx('whoosh'); ctx.send({ k: 'undo' }); };
  defs.forEach(d => { v[d.id] = ctx.opts && ctx.opts[d.id] !== undefined ? ctx.opts[d.id] : (ctx.save ? ctx.save.get(d.id, d.def) : d.def); });
  if (defs.length) {
    const gear = btn(box, '', 'Settings');
    gear.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.4"/><circle cx="10" cy="17" r="2.4"/></svg>';
    const pop = document.createElement('div'); pop.className = 'pa-pop'; pop.hidden = true; box.appendChild(pop);
    gear.onclick = () => { ctx.sfx('tap'); pop.hidden = !pop.hidden; };
    defs.forEach(d => {
      const list = d.choices || [[true, 'On'], [false, 'Off']], b = btn(pop, '');
      const name = document.createElement('span'), val = document.createElement('b');
      name.textContent = d.label; b.append(name, val);
      const paint = () => { const hit = list.find(c => c[0] === v[d.id]) || list[0]; val.textContent = hit[1]; };
      b.onclick = () => { const i = list.findIndex(c => c[0] === v[d.id]); v[d.id] = list[(i + 1) % list.length][0]; if (ctx.save) ctx.save.set(d.id, v[d.id]); paint(); ctx.sfx('tap'); if (changed) changed(); };
      paint();
    });
  }
  root.appendChild(box);
  if (!root.style.position && getComputedStyle(root).position === 'static') root.style.position = 'relative';
  return { v, state(s) { undo.style.display = s.un && !s.over ? '' : 'none'; undo.disabled = !(s.un && s.un.length && s.turn === s.hu && ctx.isMine(s.turn)); } };
}
const ART = 'img/sprites/four-in-a-row/';
const CSS = `
.g-four-in-a-row{position:relative;background:radial-gradient(120% 90% at 50% 42%,#ffc93a 0,#f47b20 55%,#b93a12 100%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;width:100%;height:100%;padding:8px;box-sizing:border-box;user-select:none;-webkit-user-select:none;touch-action:manipulation;color:#fff}
.g-four-in-a-row .f4-bar{display:flex;gap:8px;width:100%;max-width:440px}
.g-four-in-a-row .f4-chip{flex:1;display:flex;align-items:center;gap:8px;min-width:0;padding:7px 10px;border-radius:16px;background:rgba(60,18,4,.42);border:3px solid transparent;transition:transform .2s,background .2s}
.g-four-in-a-row .f4-chip.on{background:#fff;color:#1a1420;border-color:var(--pc);transform:scale(1.04);box-shadow:0 6px 18px rgba(80,20,0,.45)}
.g-four-in-a-row .dot{width:30px;height:30px;flex:none;background-size:contain}
.g-four-in-a-row .who{min-width:0;display:grid}
.g-four-in-a-row .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700;font-size:14px}
.g-four-in-a-row .cl{font-size:11px;font-weight:700;opacity:.75;text-transform:uppercase;letter-spacing:.06em}
.g-four-in-a-row .msg{font-size:16px;font-weight:800;min-height:22px;text-align:center;text-shadow:0 1px 3px rgba(90,25,0,.7)}
.g-four-in-a-row .board{position:relative;flex:none;isolation:isolate}
.g-four-in-a-row .board>*{position:absolute;box-sizing:border-box}
.g-four-in-a-row .back{background:#08174f}
.g-four-in-a-row .front{background:url(${ART}cell.png);pointer-events:none;z-index:2}
.g-four-in-a-row .frame{border-style:solid;border-color:#1c55dd #1445c4 #0f35a0;pointer-events:none;z-index:3;box-shadow:0 14px 24px rgba(70,15,0,.45),inset 0 2px 6px rgba(0,0,40,.45)}
.g-four-in-a-row .leg{background:linear-gradient(90deg,#4a82ff,#1b50d0 40%,#0b2a86);z-index:4;pointer-events:none;box-shadow:0 8px 10px rgba(70,15,0,.35)}
.g-four-in-a-row .discs{inset:0;pointer-events:none;z-index:1}
.g-four-in-a-row .disc{position:absolute;pointer-events:none;background-size:contain;will-change:transform}
.g-four-in-a-row .disc.dim{filter:brightness(.5) saturate(.7);transition:filter .3s}
.g-four-in-a-row .ghost{opacity:0;transition:opacity .12s,left .09s;z-index:5;filter:drop-shadow(0 6px 4px rgba(70,15,0,.4))}
.g-four-in-a-row .ghost.show{opacity:1}
.g-four-in-a-row .land{border-radius:50%;pointer-events:none;display:none;z-index:2;border:3px dashed #fff;opacity:.8}
.g-four-in-a-row .mark{border-radius:50%;pointer-events:none;z-index:6;border:5px solid var(--pc);box-shadow:0 0 0 3px #fff,0 0 18px 6px var(--pc),inset 0 0 0 3px #fff;animation:g4mark 1s ease-in-out infinite}
.g-four-in-a-row .arrow{pointer-events:none;z-index:6;background:var(--pc);clip-path:polygon(28% 0,72% 0,72% 45%,100% 45%,50% 100%,0 45%,28% 45%);filter:drop-shadow(0 0 2px #fff) drop-shadow(0 0 2px #fff);animation:g4bob .8s ease-in-out infinite}
.g-four-in-a-row .arrow.up{transform:rotate(180deg);animation:none}
.g-four-in-a-row .line{left:0;top:0;overflow:visible;pointer-events:none;z-index:7}
.g-four-in-a-row .line path{fill:none;stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:1;animation:g4line .55s ease-out forwards}
.g-four-in-a-row .winner{z-index:6;animation:g4win .7s ease-in-out infinite}
.g-four-in-a-row .hit{top:0;cursor:pointer;z-index:8;border-radius:12px}
.g-four-in-a-row .hit.hov{background:rgba(255,255,255,.1)}
.g-four-in-a-row .popb{z-index:9;min-height:40px;border:0;padding:0;border-radius:0 0 14px 14px;background:#fff;color:#12358f;font:800 12px/1 system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 0 #b9c6e8}
.g-four-in-a-row .popb[hidden]{display:none}
@keyframes g4mark{50%{transform:scale(1.1)}}
@keyframes g4bob{50%{translate:0 5px}}
@keyframes g4line{to{stroke-dashoffset:0}}
@keyframes g4win{50%{transform:scale(1.12);filter:brightness(1.3)}}
@keyframes g4shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
.g-four-in-a-row .shake{animation:g4shake .25s ease}
/* short, wide screens (phone sideways): players and status on the left, board on the right */
.g-four-in-a-row.side{display:grid;grid-template-columns:190px auto;grid-template-rows:1fr auto auto 1fr;justify-content:center;column-gap:12px;row-gap:6px;padding:4px}
.g-four-in-a-row.side>.f4-bar{grid-column:1;grid-row:2;flex-direction:column}
.g-four-in-a-row.side>.msg{grid-column:1;grid-row:3}
.g-four-in-a-row.side>.board{grid-column:2;grid-row:1/-1;align-self:center}
`;
if (typeof Arcade !== 'undefined' && Arcade.css) Arcade.css(CSS);

function mk(tag, cls, txt, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; }
function mount(host, ctx) {
  const size = SIZES[ctx.opts && ctx.opts.size] ? ctx.opts.size : '7x6', popRule = !!(ctx.opts && ctx.opts.rules === 'pop');
  setSize(size);
  const cols = COLS, rows = ROWS, cells = N;
  // the real set is always red against yellow in a blue frame; a seat keeps its color for good
  const col = ['#f0202c', '#ffca12'], NAMES = ['Red', 'Yellow'], img = p => 'url(' + ART + 'd' + p + '.png)';
  const root = mk('div', 'g-four-in-a-row', null, host);
  const bar = mk('div', 'f4-bar', null, root);
  const chips = [0, 1].map(i => {
    const c = mk('div', 'f4-chip', null, bar), d = mk('span', 'dot', null, c), w = mk('span', 'who', null, c);
    c.style.setProperty('--pc', col[i]); d.style.backgroundImage = img(i);
    mk('span', 'nm', ctx.name(i), w);
    mk('span', 'cl', NAMES[i] + (ctx.me === i && ctx.name(i) !== 'You' ? ' (you)' : ''), w);
    return c;
  });
  const msg = mk('div', 'msg', '', root);
  const board = mk('div', 'board', null, root);
  const back = mk('div', 'back', null, board), discsL = mk('div', 'discs', null, board), front = mk('div', 'front', null, board), frame = mk('div', 'frame', null, board);
  const land = mk('div', 'land', null, board);
  const legs = [mk('div', 'leg', null, board), mk('div', 'leg', null, board)];
  const ghost = mk('div', 'disc ghost', null, board);
  const hits = [], pops = [];
  for (let c = 0; c < cols; c++) hits.push(mk('div', 'hit', null, board));
  for (let c = 0; c < cols; c++) { const b = mk('button', 'popb', 'POP', board); b.type = 'button'; b.hidden = true; b.setAttribute('aria-label', 'Pop column ' + (c + 1)); pops.push(b); }

  let k = .5, u = 50, cur = null, R = null, lastN = -1, first = true, dead = false;
  const discs = new Map(), timers = [], deco = [];
  const later = (fn, ms) => { timers.push(setTimeout(() => { if (!dead) fn(); }, ms)); };
  const tools = cornerTools(root, ctx, [{ id: 'preview', label: 'Landing preview', def: true }, { id: 'lastmove', label: 'Mark last move', def: false }]);
  // board coordinates: a frame PAD wide, one cell of headroom for the disc you are about to drop
  const left = c => (PAD + c * 100) * k, topOf = r => (100 + PAD + r * 100) * k;
  const placeAt = (e, r, c, d) => { e.style.width = e.style.height = d * u + 'px'; e.style.left = left(c) + (1 - d) / 2 * u + 'px'; e.style.top = topOf(r) + (1 - d) / 2 * u + 'px'; };
  function layout() {
    const side = ctx.size.h < 480 && ctx.size.w > ctx.size.h * 1.4;
    root.classList.toggle('side', side);
    const W = cols * 100 + 2 * PAD, H = rows * 100 + 2 * PAD + 100 + 90;
    // whole pixels per cell, so the tiled frame has no seams
    u = Math.floor(100 * Math.max(.2, Math.min((ctx.size.w - (side ? 220 : 12)) / W, (ctx.size.h - (side ? 8 : 108)) / H, 1.1)));
    k = u / 100;
    board.style.width = W * k + 'px'; board.style.height = H * k + 'px';
    const box = (e, x, y, w, h) => { e.style.left = x + 'px'; e.style.top = y + 'px'; e.style.width = w + 'px'; e.style.height = h + 'px'; };
    const p = PAD * k, gw = cols * u, gh = rows * u, y0 = 100 * k;
    box(back, p, y0 + p, gw, gh); box(front, p, y0 + p, gw, gh);
    front.style.backgroundSize = u + 'px ' + u + 'px';
    box(frame, 0, y0, gw + 2 * p, gh + 2 * p); frame.style.borderWidth = p + 'px'; frame.style.borderRadius = 26 * k + 'px';
    legs.forEach((f, i) => { box(f, i ? gw + p : -p * .6, y0 + gh * .66, p * 1.6, gh * .34 + 2 * p + 38 * k); f.style.borderRadius = 12 * k + 'px'; });
    for (const [i, d] of discs) placeAt(d, Math.floor(i / cols), i % cols, .9);
    hits.forEach((h, c) => box(h, left(c), 0, u, y0 + 2 * p + gh));
    pops.forEach((b, c) => { box(b, left(c) + 2, y0 + 2 * p + gh, u - 4, Math.max(40, 66 * k)); });
    ghost.style.width = ghost.style.height = .9 * u + 'px'; ghost.style.top = 5 * k + 'px';
    land.style.display = 'none';
    if (cur) decorate(cur, false);
  }
  // lowest open row of a column in the shown board, or -1
  const openRow = c => { for (let r = rows - 1; r >= 0; r--) if (cur.b[r * cols + c] < 0) return r; return -1; };
  function setGhost(c) {
    hits.forEach((h, i) => h.classList.toggle('hov', i === c));
    if (c == null || !cur || R || !ctx.isMine(cur.turn) || cur.b[c] >= 0) { ghost.classList.remove('show'); land.style.display = 'none'; return; }
    if (tools.v.preview) { land.style.display = 'block'; placeAt(land, openRow(c), c, .74); }
    ghost.style.backgroundImage = img(cur.turn); ghost.style.left = left(c) + .05 * u + 'px'; ghost.classList.add('show');
  }
  function shake() { board.classList.remove('shake'); void board.offsetWidth; board.classList.add('shake'); }
  hits.forEach((h, c) => {
    h.addEventListener('pointermove', () => setGhost(c));
    h.addEventListener('pointerleave', () => setGhost(null));
    h.addEventListener('click', () => {
      if (!cur || R || !ctx.isMine(cur.turn)) return;
      if (cur.b[c] >= 0) { ctx.sfx('bad'); shake(); return; }
      setGhost(null); ctx.send({ c });
    });
  });
  pops.forEach((b, c) => b.addEventListener('click', () => { if (cur && !R && ctx.isMine(cur.turn)) ctx.send({ c, pop: true }); }));

  // who moved last (ring in their color) and the winning line
  function decorate(s, animate) {
    deco.splice(0).forEach(e => e.remove());
    for (const d of discs.values()) d.classList.remove('dim', 'winner');
    const add = (cls, color) => { const e = mk('div', cls, null, board); if (color) e.style.setProperty('--pc', color); deco.push(e); return e; };
    const m = s.mv;
    if (s.win) {
      for (const [i, d] of discs) d.classList.add(s.win.indexOf(i) >= 0 ? 'winner' : 'dim');
      const at = i => (left(i % cols) + u / 2) + ' ' + (topOf(Math.floor(i / cols)) + u / 2);
      const ends = s.win.slice().sort((a, b) => (a % cols - b % cols) || (a - b));
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'line'); svg.setAttribute('width', board.style.width.replace('px', '')); svg.setAttribute('height', board.style.height.replace('px', ''));
      const d = 'M' + at(ends[0]) + 'L' + at(ends[3]);
      svg.innerHTML = '<path d="' + d + '" pathLength="1" stroke="#101830" stroke-opacity=".5" stroke-width="' + .26 * u + '"/><path d="' + d + '" pathLength="1" stroke="#fff" stroke-width="' + .15 * u + '"/>';
      board.appendChild(svg); deco.push(svg);
    } else if (m) {
      if (!tools.v.lastmove) { /* last-move marks are off unless you ask for them */ } else if (!m.pop && s.last >= 0) { placeAt(add('mark', col[m.p]), Math.floor(s.last / cols), s.last % cols, .8); }
      if (!tools.v.lastmove) return;
      const a = add('arrow' + (m.pop ? ' up' : ''), col[m.p]);
      a.style.width = a.style.height = .42 * u + 'px'; a.style.left = left(m.c) + .29 * u + 'px';
      a.style.top = (m.pop ? topOf(rows) + PAD * k + 2 : topOf(0) - PAD * k - .46 * u) + 'px';
      if (m.pop && popRule && ctx.isMine(s.turn)) a.style.display = 'none';
    }
  }
  function fall(d, rowsDown, dur, delay) {
    if (!d.animate) return;
    const dist = rowsDown * u;
    d.animate([
      { transform: 'translateY(' + -dist + 'px)', offset: 0, easing: 'cubic-bezier(.45,0,.9,.55)' },
      { transform: 'translateY(0)', offset: .58, easing: 'cubic-bezier(.2,.7,.4,1)' },
      { transform: 'translateY(' + -u * .24 + 'px)', offset: .74, easing: 'cubic-bezier(.6,0,.8,.3)' },
      { transform: 'translateY(0)', offset: .87, easing: 'ease-out' },
      { transform: 'translateY(' + -u * .06 + 'px)', offset: .94, easing: 'ease-in' },
      { transform: 'translateY(0)', offset: 1 }], { duration: dur, delay: delay || 0, fill: 'backwards' });
  }
  function onState(s) {
    setSize(size);
    cur = s; R = G.result(s);
    const animate = !first && s.n === lastN + 1;
    first = false; lastN = s.n;
    deco.splice(0).forEach(e => e.remove());
    const m = s.mv, popped = animate && m && m.pop;
    if (popped) {
      // the bottom disc slides out under the board, the rest of the column drops one space
      const out = discs.get((rows - 1) * cols + m.c);
      if (out && out.animate) { const a = out.animate([{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(' + u * 1.2 + 'px)', opacity: 0 }], { duration: 330, easing: 'ease-in', fill: 'forwards' }); a.onfinish = () => out.remove(); discs.delete((rows - 1) * cols + m.c); }
      for (let r = 0; r < rows; r++) { const d = discs.get(r * cols + m.c); if (d) { d.remove(); discs.delete(r * cols + m.c); } }
      ctx.sfx('whoosh');
    }
    for (const [i, d] of Array.from(discs)) if (s.b[i] < 0 || +d.dataset.p !== s.b[i]) { d.remove(); discs.delete(i); }
    let landMs = 0;
    for (let i = 0; i < cells; i++) {
      if (s.b[i] < 0 || discs.has(i)) continue;
      const r = Math.floor(i / cols), c = i % cols, d = mk('div', 'disc', null, discsL);
      d.dataset.p = s.b[i]; d.style.backgroundImage = img(s.b[i]); placeAt(d, r, c, .9); discs.set(i, d);
      if (popped && c === m.c) { fall(d, 1, 420, 160); landMs = 420; }
      else if (animate && i === s.last) {
        const dur = 420 + r * 60;
        fall(d, r + 1, dur);
        landMs = dur * .58;
        later(() => { ctx.sfx('place'); board.animate && board.animate([{ translate: '0 0' }, { translate: '0 3px' }, { translate: '0 0' }], { duration: 140 }); }, landMs);
        later(() => ctx.sfx('tick'), dur * .87);
        landMs = dur;
      }
    }
    if (animate && !R) { later(() => decorate(cur, true), landMs); } else if (animate) { later(() => { decorate(cur, true); ctx.sfx('good'); }, landMs + 80); } else decorate(s, false);
    pops.forEach((b, c) => { b.hidden = !(popRule && !R && ctx.isMine(s.turn) && s.b[(rows - 1) * cols + c] === s.turn); });
    chips.forEach((c, i) => c.classList.toggle('on', R ? R.winner === i : s.turn === i));
    msg.textContent = R ? R.text : ctx.me === s.turn ? 'Your turn' : ctx.name(s.turn) + "'s turn";
    tools.state(s);
    setGhost(null);
  }
  layout();
  ctx.onResize(() => { if (!dead) layout(); });
  ctx.onState(onState);
  return { destroy() { dead = true; timers.forEach(clearTimeout); root.remove(); } };
}

function cover() {
  let o = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>' +
    '<radialGradient id="a" cx=".5" cy=".3" r=".9"><stop offset="0" stop-color="#2a4fb8"/><stop offset="1" stop-color="#0a1740"/></radialGradient>' +
    '<linearGradient id="f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5b92ff"/><stop offset=".5" stop-color="#1f56e0"/><stop offset="1" stop-color="#0f2670"/></linearGradient>' +
    '<linearGradient id="h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>' +
    '<radialGradient id="r" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffb4b4"/><stop offset=".5" stop-color="#ef3b3b"/><stop offset="1" stop-color="#8f1111"/></radialGradient>' +
    '<radialGradient id="y" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff7b0"/><stop offset=".5" stop-color="#facc15"/><stop offset="1" stop-color="#a86f00"/></radialGradient>' +
    '<filter id="b"><feGaussianBlur stdDeviation="8"/></filter></defs>' +
    '<rect width="512" height="512" fill="url(#a)"/>' +
    '<ellipse cx="256" cy="470" rx="190" ry="22" fill="#000" opacity=".4" filter="url(#b)"/>' +
    '<rect x="48" y="96" width="416" height="360" rx="26" fill="#050c22"/>';
  const cols = [['y'], ['r', 'y'], ['y', 'r'], ['y', 'y', 'r'], ['r', 'y', 'y', 'r'], ['y', 'r'], ['r']];
  const X = c => 88 + 56 * c, Y = r => 144 + 56 * r;
  cols.forEach((stack, c) => stack.forEach((t, h) => {
    const x = X(c), y = Y(5 - h), win = (t === 'r' && ((c === 1 && h === 0) || (c === 2 && h === 1) || (c === 3 && h === 2) || (c === 4 && h === 3)));
    o += '<circle cx="' + x + '" cy="' + (y + 3) + '" r="26" fill="#000" opacity=".35"/><circle cx="' + x + '" cy="' + y + '" r="25" fill="url(#' + t + ')"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="15" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="2"/>' +
      (win ? '<circle cx="' + x + '" cy="' + y + '" r="29" fill="none" stroke="#fff" stroke-width="3" opacity=".9"/>' : '');
  }));
  let holes = '';
  for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) holes += 'M' + (X(c) + 24) + ' ' + Y(r) + 'a24 24 0 1 0 -48 0a24 24 0 1 0 48 0z';
  const P = 'M74 96H438A26 26 0 0 1 464 122V430A26 26 0 0 1 438 456H74A26 26 0 0 1 48 430V122A26 26 0 0 1 74 96Z';
  o += '<path fill-rule="evenodd" d="' + P + holes + '" fill="url(#f)"/><path fill-rule="evenodd" d="' + P + holes + '" fill="url(#h)"/>' +
    '<path d="' + P + '" fill="none" stroke="rgba(255,255,255,.4)" stroke-width="2"/>';
  for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) o += '<circle cx="' + X(c) + '" cy="' + Y(r) + '" r="24" fill="none" stroke="rgba(0,0,30,.45)" stroke-width="2.5"/><circle cx="' + X(c) + '" cy="' + Y(r) + '" r="26.5" fill="none" stroke="rgba(255,255,255,.2)" stroke-width="1.5"/>';
  o += '<circle cx="' + X(3) + '" cy="52" r="25" fill="url(#r)"/><circle cx="' + X(3) + '" cy="52" r="15" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="2"/></svg>';
  return o;
}

const G = {
  id: 'four-in-a-row', title: 'Four in a Row', tagline: 'Drop discs. Line up four.',
  how: 'Take turns dropping a disc into a column. The first to line up four, across, down or diagonally, wins. Pop Out rules: instead of dropping, you may pop one of your own discs out of the bottom row.',
  colors: ['#1d4ed8', '#0b1d4d'], kind: 'turn', cat: 'classic', players: { min: 2, max: 2 }, modes: ['ai', 'local', 'party'], anyFirst: true,
  options: [{ id: 'preview', label: 'Show where the disc will land', type: 'toggle', default: true }, { id: 'lastmove', label: 'Mark the last move', type: 'toggle', default: false }, 
    { id: 'rules', label: 'Rules', hint: 'Pop Out lets you pull your own disc from the bottom row.', type: 'select', choices: [{ v: 'classic', label: 'Classic' }, { v: 'pop', label: 'Pop Out' }], default: 'classic' },
    { id: 'size', label: 'Board', type: 'select', choices: [{ v: '6x5', label: '6 x 5' }, { v: '7x6', label: '7 x 6' }, { v: '8x7', label: '8 x 7' }], default: '7x6' }
  ],
  cover, mount,
  init(players, opts) {
    const size = opts && SIZES[opts.size] ? opts.size : '7x6';
    setSize(size);
    return { size, pop: !!(opts && opts.rules === 'pop'), b: Array(N).fill(-1), turn: 0, n: 0, last: -1, mv: null, win: null, over: false, nm: players.slice(0, 2).map(p => String(p.name || 'Player')) };
  },
  action(s, p, a) {
    if (!a || s.over || p !== s.turn) return null;
    const c = a.c;
    setSize(sizeOf(s));
    if (!Number.isInteger(c) || c < 0 || c >= COLS) return null;
    let w = null;
    if (a.pop) {
      if (!s.pop || s.b[(ROWS - 1) * COLS + c] !== p) return null;
      popPlay(s.b, COLS + c, p);
      s.last = -1;
      // the mover wins a pop that completes a line for both players
      for (const q of [p, 1 - p]) for (let r = 0; r < ROWS && !w; r++) if (s.b[r * COLS + c] === q) w = winAt(s.b, r * COLS + c, q);
    } else {
      const r = dropRow(s.b, c);
      if (r < 0) return null;
      s.last = r * COLS + c; s.b[s.last] = p;
      w = winAt(s.b, s.last, p);
    }
    s.n++; s.mv = { p, c, pop: !!a.pop };
    if (w) { s.win = w; s.over = true; return s; }
    const canPlay = s.pop ? popLegal(s.b, 1 - p).length > 0 && s.n < N * 3 : s.b.indexOf(-1) >= 0;
    if (canPlay) s.turn = 1 - p; else s.over = true;
    return s;
  },
  ai(s, p, diff, budget) { return aiMove(s, p, diff == null ? 3 : diff, budget); },
  result(s) {
    if (s.win) { const w = s.b[s.win[0]]; return { winner: w, draw: false, text: s.nm[w] + (s.nm[w] === 'You' ? ' win' : ' wins') + ' with four in a row' }; }
    if (s.over) return { winner: null, draw: true, text: s.pop ? 'No four after a long game. Draw' : 'The board is full. Draw' };
    return null;
  }
};
withUndo(G);
Arcade.register(G);

/* After-game report: records one value per player from every state this device receives, then graphs it. */
function matchReport(mount, result, cfg) {
  return function (el, ctx) {
    const view = mount.call(this, el, ctx) || {}, end = view.destroy, t0 = Date.now(), T = {};
    let lines = null, prev = null, last = 0, rep = null, timer = 0, done = false;
    const bump = (k, i, n) => { T[k] = T[k] || {}; T[k][i] = (T[k][i] || 0) + n; };
    const top = (k, i, n) => { T[k] = T[k] || {}; T[k][i] = Math.max(T[k][i] || 0, n); };
    const of = (k, i) => (T[k] && T[k][i]) || 0;
    ctx.onState(s => {
      if (done) return;
      const res = result(s), now = Date.now();
      if (cfg.watch) cfg.watch(s, prev, { T, bump, top, of });
      prev = s;
      if (cfg.every && !res && lines && now - last < cfg.every) return;
      const v = cfg.sample(s);
      if (v) { last = now; if (!lines) lines = v.map(() => []); v.forEach((x, i) => lines[i].push(x)); }
      if (!res) return;
      done = true;
      timer = setTimeout(() => {
        const me = ctx.me, who = me >= 0 ? me : res.winner >= 0 ? res.winner : 0, secs = Math.round((now - t0) / 1000);
        const names = cfg.names || ctx.players.map((p, i) => ctx.name(i));
        const mine = res.team ? res.team.members.indexOf(me) >= 0 : res.winner === me;
        const data = lines || [];
        rep = Arcade.ui.report(el, {
          title: res.draw ? 'Draw' : me >= 0 && mine ? 'You win' : res.team ? res.team.name + ' wins' : me >= 0 && res.winner >= 0 && ctx.players.length === 2 ? 'You lose' : res.winner >= 0 ? ctx.name(res.winner) + ' wins' : 'Game over',
          sub: res.text, yLabel: cfg.y, xLabel: cfg.x,
          series: data.map((d, i) => ({ name: names[i], color: (cfg.colors && cfg.colors[i]) || (ctx.players[i] && ctx.players[i].color) || ['#60a5fa', '#f87171', '#34d399', '#fbbf24'][i % 4], data: d })),
          stats: cfg.stats(s, { who, of, data, names, time: Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'), my: t => (me >= 0 ? 'Your ' + t : names[who] + ' ' + t) }),
          buttons: [{ label: 'Continue', primary: true, onClick: () => rep.close() }]
        });
      }, cfg.every ? 550 : 940);
    });
    view.destroy = () => { done = true; clearTimeout(timer); if (rep) rep.close(); if (end) end.call(view); };
    return view;
  };
}

// lines of `len` cells that hold only player p's pieces and at least `need` of them (one value per player)
function openLines(b, cols, rows, len, need) {
  const out = [0, 0];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    const ex = x + dx * (len - 1), ey = y + dy * (len - 1);
    if (ex >= cols || ey < 0 || ey >= rows) continue;
    const c = [0, 0];
    for (let k = 0; k < len; k++) { const v = b[(y + dy * k) * cols + x + dx * k]; if (v === 0 || v === 1) c[v]++; }
    for (let p = 0; p < 2; p++) if (c[p] >= need && !c[1 - p]) out[p]++;
  }
  return out;
}
G.mount = matchReport(G.mount, s => G.result(s), {
  colors: ['#f0202c', '#ffca12'],
  y: 'Open threes (one disc from four)', x: 'Discs dropped',
  sample: s => openLines(s.b, +s.size.split('x')[0], +s.size.split('x')[1], 4, 3),
  stats: (s, r) => [['Discs dropped', s.n], [r.my('discs'), s.b.filter(v => v === r.who).length], [r.my('most threats'), Math.max(0, ...(r.data[r.who] || []))], ['Game time', r.time]]
});
})();
