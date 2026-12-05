(function () {
'use strict';
const PAD = 14;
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
const LV = { 1: { d: 1, m: 0.5, t: 20 }, 2: { d: 2, m: 0.22, t: 30 }, 3: { d: 4, m: 0.05, t: 60 }, 4: { d: 7, m: 0, t: 90 }, 5: { d: 14, m: 0, t: 95 } };
function aiMove(s, p, diff, budget) {
  const lv = LV[diff] || LV[3];
  setSize(sizeOf(s));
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

const CSS = `
.g-four-in-a-row{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;width:100%;height:100%;padding:8px;box-sizing:border-box;user-select:none;-webkit-user-select:none;touch-action:manipulation;color:#e8ecf8}
.g-four-in-a-row .f4-bar{display:flex;gap:8px;width:100%;max-width:440px}
.g-four-in-a-row .f4-chip{flex:1;display:flex;align-items:center;gap:8px;min-width:0;padding:8px 12px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);opacity:.65;transition:opacity .2s ease}
.g-four-in-a-row .f4-chip.on{opacity:1;background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.35);box-shadow:0 4px 18px rgba(0,0,0,.35)}
.g-four-in-a-row .dot{width:18px;height:18px;border-radius:50%;flex:none;box-shadow:inset 0 -2px 3px rgba(0,0,0,.35),inset 0 2px 2px rgba(255,255,255,.45),0 1px 3px rgba(0,0,0,.4)}
.g-four-in-a-row .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;font-size:14px}
.g-four-in-a-row .you{font-size:10px;letter-spacing:.08em;text-transform:uppercase;padding:2px 6px;border-radius:6px;background:rgba(255,255,255,.16);flex:none}
.g-four-in-a-row .msg{font-size:15px;font-weight:600;min-height:20px;text-align:center}
.g-four-in-a-row .board{position:relative;flex:none}
.g-four-in-a-row .board>*{position:absolute;left:0}
.g-four-in-a-row .back,.g-four-in-a-row .front{top:0}
.g-four-in-a-row .front{pointer-events:none}
.g-four-in-a-row .back{border-radius:18px;box-shadow:0 10px 22px rgba(0,0,0,.45)}
.g-four-in-a-row .discs{inset:0;pointer-events:none}
.g-four-in-a-row .disc{position:absolute;border-radius:50%;pointer-events:none;will-change:transform}
.g-four-in-a-row .disc::after{content:"";position:absolute;inset:14%;border-radius:50%;border:2px solid rgba(255,255,255,.22);box-shadow:inset 0 2px 5px rgba(0,0,0,.28),0 1px 1px rgba(255,255,255,.12)}
.g-four-in-a-row .ring{position:absolute;box-sizing:border-box;border-radius:50%;border:4px solid #fff;box-shadow:0 0 12px rgba(255,255,255,.9),inset 0 0 8px rgba(255,255,255,.7);pointer-events:none;animation:g4ring .6s ease-out 3}
.g-four-in-a-row .ghost{opacity:0;transition:opacity .12s;pointer-events:none}
.g-four-in-a-row .ghost.show{opacity:.7}
.g-four-in-a-row .land{position:absolute;box-sizing:border-box;border-radius:50%;border:3px dashed rgba(255,255,255,.75);pointer-events:none;display:none}
.g-four-in-a-row .hit{top:0;height:100%;cursor:pointer;border-radius:12px}
.g-four-in-a-row .hit.hov{background:linear-gradient(rgba(255,255,255,0),rgba(255,255,255,.08))}
@keyframes g4ring{0%{transform:scale(1.18);opacity:.4}60%{transform:scale(1);opacity:1}}
@keyframes g4shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
.g-four-in-a-row .shake{animation:g4shake .25s ease}
/* short, wide screens (phone sideways): players and status on the left, board on the right */
.g-four-in-a-row.side{display:grid;grid-template-columns:190px auto;grid-template-rows:1fr auto auto auto 1fr;justify-content:center;column-gap:12px;row-gap:6px;padding:4px}
.g-four-in-a-row.side>.f4-bar{grid-column:1;grid-row:2;flex-direction:column;flex-wrap:nowrap}
.g-four-in-a-row.side>.msg{grid-column:1;grid-row:3}
.g-four-in-a-row.side>.rule{grid-column:1;grid-row:4;text-align:center}
.g-four-in-a-row.side>.board{grid-column:2;grid-row:1/-1;align-self:center}
`;
if (typeof Arcade !== 'undefined' && Arcade.css) Arcade.css(CSS);

function mk(tag, cls, txt, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; }
function rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(x => x + x).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function cdist(a, b) { const x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); }
function pick(players, fixed, bg) {
  const cols = players.map(p => p && p.color);
  if (cols.some(c => typeof c !== 'string' || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c))) return fixed.slice();
  for (let i = 0; i < cols.length; i++) for (let j = i + 1; j < cols.length; j++) if (cdist(cols[i], cols[j]) < 110) return fixed.slice();
  if (cols.some(c => cdist(c, bg) < 100)) return fixed.slice();
  return cols;
}
function shade(h, t) { const c = rgb(h).map(v => Math.round(t >= 0 ? v + (255 - v) * t : v * (1 + t))); return 'rgb(' + c.join(',') + ')'; }

function mount(host, ctx) {
  const size = SIZES[ctx.opts && ctx.opts.size] ? ctx.opts.size : '7x6', preview = !ctx.opts || ctx.opts.preview !== false;
  setSize(size);
  const cols = COLS, rows = ROWS, cells = N;
  const col = pick(ctx.players.slice(0, 2), ['#ef4444', '#facc15'], '#1d4ed8').map(c => c.length === 4 ? '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3] : c);
  const root = mk('div', 'g-four-in-a-row', null, host);
  const bar = mk('div', 'f4-bar', null, root);
  const discBg = p => 'radial-gradient(circle at 35% 30%,' + shade(col[p], .55) + ',' + col[p] + ' 52%,' + shade(col[p], -.4) + ')';
  const chips = [0, 1].map(i => {
    const c = mk('div', 'f4-chip', null, bar), d = mk('span', 'dot', null, c);
    d.style.background = discBg(i);
    mk('span', 'nm', ctx.name(i), c);
    if (ctx.me === i) mk('span', 'you', 'You', c);
    return c;
  });
  const msg = mk('div', 'msg', '', root);
  const board = mk('div', 'board', null, root);
  const W = cols * 100 + 2 * PAD, H = rows * 100 + 2 * PAD;
  const NSV = 'http://www.w3.org/2000/svg';
  let holes = '', rims = '';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const hx = PAD + 50 + c * 100, hy = PAD + 50 + r * 100;
    holes += 'M' + (hx + 42) + ' ' + hy + 'a42 42 0 1 0 -84 0a42 42 0 1 0 84 0z';
    rims += '<circle cx="' + hx + '" cy="' + hy + '" r="42" fill="none" stroke="rgba(0,0,20,.5)" stroke-width="3"/><circle cx="' + hx + '" cy="' + hy + '" r="45" fill="none" stroke="rgba(255,255,255,.2)" stroke-width="2"/>';
  }
  const outer = 'M30 0H' + (W - 30) + 'A30 30 0 0 1 ' + W + ' 30V' + (H - 30) + 'A30 30 0 0 1 ' + (W - 30) + ' ' + H + 'H30A30 30 0 0 1 0 ' + (H - 30) + 'V30A30 30 0 0 1 30 0Z';
  const back = document.createElementNS(NSV, 'svg'); back.setAttribute('class', 'back'); back.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  back.innerHTML = '<path d="' + outer + '" fill="#050c22"/>';
  board.appendChild(back);
  const discsL = mk('div', 'discs', null, board);
  const ghost = mk('div', 'disc ghost', null, board);
  const front = document.createElementNS(NSV, 'svg'); front.setAttribute('class', 'front'); front.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  front.innerHTML = '<defs><linearGradient id="g4f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4f8bff"/><stop offset=".5" stop-color="#1f56e0"/><stop offset="1" stop-color="#112a73"/></linearGradient>' +
    '<linearGradient id="g4h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset=".25" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient></defs>' +
    '<path fill-rule="evenodd" d="' + outer + holes + '" fill="url(#g4f)"/><path fill-rule="evenodd" d="' + outer + holes + '" fill="url(#g4h)"/>' +
    '<path d="' + outer + '" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="2"/>' + rims;
  board.appendChild(front);
  const land = mk('div', 'land', null, board);
  const hits = [];
  for (let c = 0; c < cols; c++) { const h = mk('div', 'hit', null, board); hits.push(h); }

  let k = .5, cur = null, R = null, lastN = -1, first = true, dead = false;
  const discs = new Map(), timers = [];
  const later = (fn, ms) => { timers.push(setTimeout(() => { if (!dead) fn(); }, ms)); };
  const cx = c => (PAD + 50 + c * 100) * k, cy = r => (100 + PAD + 50 + r * 100) * k;
  function placeDisc(d, r, c) {
    d.style.width = d.style.height = 86 * k + 'px';
    d.style.left = cx(c) - 43 * k + 'px'; d.style.top = cy(r) - 43 * k + 'px';
  }
  function layout() {
    const side = ctx.size.h < 480 && ctx.size.w > ctx.size.h * 1.4;
    root.classList.toggle('side', side);
    const w = ctx.size.w, h = ctx.size.h;
    k = Math.max(.2, Math.min((w - (side ? 220 : 12)) / W, (h - (side ? 8 : 100)) / (H + 100), 1.15));
    board.style.width = W * k + 'px'; board.style.height = (H + 100) * k + 'px';
    for (const s of [back, front]) { s.style.width = W * k + 'px'; s.style.height = H * k + 'px'; s.style.top = 100 * k + 'px'; }
    for (const [i, d] of discs) placeDisc(d, Math.floor(i / cols), i % cols);
    rings.forEach(([i, e]) => placeRing(e, i));
    land.style.display = 'none';
    hits.forEach((h2, c) => { h2.style.left = (PAD + c * 100) * k + 'px'; h2.style.width = 100 * k + 'px'; });
    ghost.style.width = ghost.style.height = 86 * k + 'px'; ghost.style.top = 7 * k + 'px';
  }
  const rings = [];
  function placeRing(e, i) { const r = Math.floor(i / cols), c = i % cols; e.style.width = e.style.height = 90 * k + 'px'; e.style.left = cx(c) - 45 * k + 'px'; e.style.top = cy(r) - 45 * k + 'px'; }
  // lowest open row of a column in the shown board, or -1
  const openRow = c => { for (let r = rows - 1; r >= 0; r--) if (cur.b[r * cols + c] < 0) return r; return -1; };
  function setGhost(c) {
    hits.forEach((h, i) => h.classList.toggle('hov', i === c));
    if (c == null || !cur || R || !ctx.isMine(cur.turn) || cur.b[c] >= 0) { ghost.classList.remove('show'); land.style.display = 'none'; return; }
    if (preview) { land.style.display = 'block'; land.style.width = land.style.height = 80 * k + 'px'; land.style.left = cx(c) - 40 * k + 'px'; land.style.top = cy(openRow(c)) - 40 * k + 'px'; }
    ghost.style.background = discBg(cur.turn); ghost.style.left = cx(c) - 43 * k + 'px'; ghost.classList.add('show');
  }
  function shake() { board.classList.remove('shake'); void board.offsetWidth; board.classList.add('shake'); }
  hits.forEach((h, c) => {
    h.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') setGhost(c); });
    h.addEventListener('pointerleave', () => setGhost(null));
    h.addEventListener('click', () => {
      if (!cur || R || !ctx.isMine(cur.turn)) return;
      if (cur.b[c] >= 0) { ctx.sfx('bad'); shake(); return; }
      ctx.sfx('tap'); ctx.send({ c });
    });
  });
  function paint(s) {
    R = G.result(s);
    chips.forEach((c, i) => c.classList.toggle('on', !R && s.turn === i));
    if (R) msg.textContent = R.text;
    else if (ctx.me >= 0) msg.textContent = s.turn === ctx.me ? 'Your turn' : ctx.name(s.turn) + "'s turn";
    else msg.textContent = ctx.name(s.turn) + "'s turn";
  }
  function onState(s) {
    setSize(size);
    cur = s;
    const animate = !first && s.n === lastN + 1;
    first = false; lastN = s.n;
    for (const [i, d] of Array.from(discs)) if (s.b[i] < 0 || +d.dataset.p !== s.b[i]) { d.remove(); discs.delete(i); }
    let landMs = 0;
    for (let i = 0; i < cells; i++) {
      if (s.b[i] < 0 || discs.has(i)) continue;
      const r = Math.floor(i / cols), c = i % cols, d = mk('div', 'disc', null, discsL);
      d.dataset.p = s.b[i]; d.style.background = discBg(s.b[i]); placeDisc(d, r, c); discs.set(i, d);
      if (animate && i === s.last && d.animate) {
        const dist = (100 + PAD + r * 100) * k, dur = 320 + (r + 1) * 45, hh = 86 * k;
        landMs = dur * .6;
        d.animate([
          { transform: 'translateY(' + -dist + 'px)', offset: 0, easing: 'cubic-bezier(.5,0,.9,.6)' },
          { transform: 'translateY(0)', offset: .6, easing: 'ease-out' },
          { transform: 'translateY(' + -hh * .16 + 'px)', offset: .76, easing: 'ease-in' },
          { transform: 'translateY(0)', offset: .88, easing: 'ease-out' },
          { transform: 'translateY(' + -hh * .04 + 'px)', offset: .95, easing: 'ease-in' },
          { transform: 'translateY(0)', offset: 1 }], { duration: dur });
        later(() => ctx.sfx('place'), landMs);
      }
    }
    if (s.win) {
      const go = () => { if (rings.length) return; s.win.forEach(i => { const e = mk('div', 'ring', null, board); placeRing(e, i); rings.push([i, e]); }); ctx.sfx('good'); };
      if (animate) later(go, landMs + 250); else go();
    }
    paint(s);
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
  how: 'Take turns dropping a disc into a column. It falls to the lowest open spot. The first player to line up four discs in a row, across, down or diagonally, wins.',
  colors: ['#1d4ed8', '#0b1d4d'], kind: 'turn', cat: 'classic', players: { min: 2, max: 2 }, modes: ['ai', 'local', 'party'],
  options: [
    { id: 'size', label: 'Board', type: 'select', choices: [{ v: '6x5', label: '6 x 5' }, { v: '7x6', label: '7 x 6' }, { v: '8x7', label: '8 x 7' }], default: '7x6' },
    { id: 'preview', label: 'Landing preview', hint: 'With a mouse, shows where the disc will land.', type: 'toggle', default: true }
  ],
  cover, mount,
  init(players, opts) {
    const size = opts && SIZES[opts.size] ? opts.size : '7x6';
    setSize(size);
    return { size, b: Array(N).fill(-1), turn: 0, n: 0, last: -1, win: null, over: false, nm: players.slice(0, 2).map(p => String(p.name || 'Player')) };
  },
  action(s, p, a) {
    if (!a || s.over || p !== s.turn) return null;
    const c = a.c;
    setSize(sizeOf(s));
    if (!Number.isInteger(c) || c < 0 || c >= COLS) return null;
    const r = dropRow(s.b, c);
    if (r < 0) return null;
    const i = r * COLS + c;
    s.b[i] = p; s.n++; s.last = i;
    const w = winAt(s.b, i, p);
    if (w) { s.win = w; s.over = true; } else if (s.n === N) s.over = true; else s.turn = 1 - p;
    return s;
  },
  ai(s, p, diff, budget) { return aiMove(s, p, diff == null ? 3 : diff, budget); },
  result(s) {
    if (s.win) { const w = s.b[s.win[0]]; return { winner: w, draw: false, text: s.nm[w] + ' wins with four in a row' }; }
    if (s.over) return { winner: null, draw: true, text: 'The board is full. Draw' };
    return null;
  }
};
Arcade.register(G);
})();
