(function () {
'use strict';
// Nested tic-tac-toe: nine small boards. Your cell position sends the opponent to the matching board.
const L8 = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const COL = ['#22d3ee', '#fb7185'];

function smallResult(b, bd) {
  const o = bd * 9;
  for (const l of L8) { const v = b[o + l[0]]; if (v >= 0 && v === b[o + l[1]] && v === b[o + l[2]]) return v; }
  for (let c = 0; c < 9; c++) if (b[o + c] < 0) return -1;
  return 2;
}
function metaLine(w) {
  for (const l of L8) { const v = w[l[0]]; if (v >= 0 && v < 2 && v === w[l[1]] && v === w[l[2]]) return l; }
  return null;
}
// COUNT: with no line, the player with more small boards wins (option). Set from the state before use.
let COUNT = true;
function finish(w) { // returns {win, line} when over, else null
  const l = metaLine(w);
  if (l) return { win: w[l[0]], line: l };
  let a = 0, c0 = 0, c1 = 0;
  for (let i = 0; i < 9; i++) { if (w[i] >= 0) a++; if (w[i] === 0) c0++; else if (w[i] === 1) c1++; }
  if (a < 9) return null;
  if (!COUNT) return { win: -1, line: null };
  return { win: c0 > c1 ? 0 : c1 > c0 ? 1 : -1, line: null };
}
function moves(b, w, act) {
  const m = [];
  if (act >= 0) { for (let c = 0; c < 9; c++) if (b[act * 9 + c] < 0) m.push(act * 9 + c); }
  else for (let d = 0; d < 9; d++) if (w[d] < 0) for (let c = 0; c < 9; c++) if (b[d * 9 + c] < 0) m.push(d * 9 + c);
  return m;
}
// apply on a mutable search state S={b,w,act}; returns undo info
function make(S, i, p) {
  const bd = (i / 9) | 0, c = i % 9, u = { i, w: S.w[bd], act: S.act };
  S.b[i] = p;
  S.w[bd] = smallResult(S.b, bd);
  S.act = S.w[c] < 0 ? c : -1;
  return u;
}
function unmake(S, u) { S.b[u.i] = -1; S.w[(u.i / 9) | 0] = u.w; S.act = u.act; }

function evalPos(b, w, me) {
  let sc = 0;
  const op = 1 - me;
  for (let d = 0; d < 9; d++) {
    const wt = d === 4 ? 1.4 : (d % 2 === 0 ? 1.15 : 1);
    if (w[d] === me) sc += 100 * wt; else if (w[d] === op) sc -= 100 * wt;
    else if (w[d] < 0) {
      const o = d * 9;
      for (const l of L8) {
        let m = 0, t = 0;
        for (let k = 0; k < 3; k++) { const v = b[o + l[k]]; if (v === me) m++; else if (v === op) t++; }
        if (m && !t) sc += m === 2 ? 9 : 1.5; else if (t && !m) sc -= t === 2 ? 9 : 1.5;
      }
      if (b[o + 4] === me) sc += 3; else if (b[o + 4] === op) sc -= 3;
    }
  }
  for (const l of L8) {
    let m = 0, t = 0;
    for (let k = 0; k < 3; k++) { const v = w[l[k]]; if (v === me) m++; else if (v === op) t++; }
    if (m && !t) sc += m === 2 ? 130 : 18; else if (t && !m) sc -= t === 2 ? 130 : 18;
  }
  return sc;
}
let nodes = 0, cap = 0;
function order(S, ms, p) {
  const sc = ms.map(i => {
    const bd = (i / 9) | 0, c = i % 9; let v = c === 4 ? 4 : (c % 2 === 0 ? 2 : 0);
    S.b[i] = p; if (smallResult(S.b, bd) === p) v += 40; S.b[i] = -1;
    if (S.w[c] >= 0) v -= 6; // sending opponent to a free choice
    return v;
  });
  return ms.map((m, k) => [sc[k], m]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
}
function nega(S, p, d, alpha, beta) {
  nodes++;
  const f = finish(S.w);
  if (f) return f.win === p ? 100000 + d : f.win === 1 - p ? -100000 - d : 0;
  if (d === 0 || nodes > cap) return evalPos(S.b, S.w, p);
  const ms = order(S, moves(S.b, S.w, S.act), p);
  let best = -Infinity;
  for (const i of ms) {
    const u = make(S, i, p);
    const v = -nega(S, 1 - p, d - 1, -beta, -alpha);
    unmake(S, u);
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}
function search(s, p, depth, nodeCap) {
  const S = { b: Int8Array.from(s.b), w: Int8Array.from(s.w), act: s.act };
  const ms = order(S, moves(S.b, S.w, S.act), p);
  let best = ms[0], done = best;
  cap = nodeCap;
  nodes = 0;
  for (let d = 1; d <= depth; d++) {
    let bv = -Infinity, bm = null, alpha = -Infinity;
    for (const i of ms) {
      const u = make(S, i, p);
      const v = -nega(S, 1 - p, d - 1, -Infinity, -alpha);
      unmake(S, u);
      if (nodes > cap && d > 1) { bm = null; break; }
      if (v > bv + 1e-9 || bm === null) { bv = v; bm = i; }
      if (v > alpha) alpha = v;
    }
    if (bm === null) break;
    done = bm;
    if (bv > 90000) break;
    ms.splice(ms.indexOf(bm), 1); ms.unshift(bm);
  }
  return done;
}
function aiMove(s, p, diff) {
  COUNT = s.count !== false;
  const ms = moves(s.b, s.w, s.act);
  if (!ms.length) return null;
  const rnd = () => ms[Math.floor(Math.random() * ms.length)];
  diff = Math.max(1, Math.min(5, Math.round(diff) || 3));
  if (diff === 1) return { i: rnd() };
  if (diff === 2) {
    if (Math.random() < .45) return { i: rnd() };
    return { i: search(s, p, 1, 1e9) };
  }
  if (diff === 3) return { i: Math.random() < .08 ? rnd() : search(s, p, 2, 1e9) };
  if (diff === 4) return { i: search(s, p, 4, 9000) };
  return { i: search(s, p, 6, 26000) };
}

const CSS = `
.g-ultimate-tic-tac-toe{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;width:100%;height:100%;padding:8px;box-sizing:border-box;user-select:none;-webkit-user-select:none;touch-action:manipulation;color:#e8ecf8}
.g-ultimate-tic-tac-toe .ut-bar{display:flex;gap:8px;width:100%;max-width:440px}
.g-ultimate-tic-tac-toe .ut-chip{flex:1;display:flex;align-items:center;gap:8px;min-width:0;padding:8px 12px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);opacity:.65;transition:opacity .2s ease}
.g-ultimate-tic-tac-toe .ut-chip.on{opacity:1;background:rgba(255,255,255,.12);border-color:var(--c);box-shadow:0 0 18px -4px var(--c)}
.g-ultimate-tic-tac-toe .mk{width:16px;height:16px;flex:none}
.g-ultimate-tic-tac-toe .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;font-size:14px}
.g-ultimate-tic-tac-toe .you{font-size:10px;letter-spacing:.08em;text-transform:uppercase;padding:2px 6px;border-radius:6px;background:rgba(255,255,255,.16);flex:none}
.g-ultimate-tic-tac-toe .msg{font-size:15px;font-weight:600;min-height:20px;text-align:center}
.g-ultimate-tic-tac-toe svg.bd{flex:none;display:block;touch-action:manipulation}
.g-ultimate-tic-tac-toe .draw{stroke-dasharray:1;stroke-dashoffset:0;animation:uttdraw .28s ease-out both}
.g-ultimate-tic-tac-toe .big{transform-box:fill-box;transform-origin:center;animation:uttbig .45s cubic-bezier(.2,1.4,.4,1) both}
.g-ultimate-tic-tac-toe .ut-hit{cursor:pointer}
@media (hover:hover){.g-ultimate-tic-tac-toe .ut-hit:hover{fill:rgba(255,255,255,.1)}}
@keyframes uttdraw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes uttbig{from{transform:scale(.3);opacity:0}to{transform:scale(1);opacity:1}}
@keyframes uttshake{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
.g-ultimate-tic-tac-toe .shake{animation:uttshake .25s ease}
/* short, wide screens (phone sideways): players and status on the left, board on the right */
.g-ultimate-tic-tac-toe.side{display:grid;grid-template-columns:190px auto;grid-template-rows:1fr auto auto auto 1fr;justify-content:center;column-gap:12px;row-gap:6px;padding:4px}
.g-ultimate-tic-tac-toe.side>.ut-bar{grid-column:1;grid-row:2;flex-direction:column;flex-wrap:nowrap}
.g-ultimate-tic-tac-toe.side>.msg{grid-column:1;grid-row:3}
.g-ultimate-tic-tac-toe.side>.rule{grid-column:1;grid-row:4;text-align:center}
.g-ultimate-tic-tac-toe.side>svg.bd{grid-column:2;grid-row:1/-1;align-self:center}
`;
if (typeof Arcade !== 'undefined' && Arcade.css) Arcade.css(CSS);

function mk(tag, cls, txt, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; }
function markSvg(p, cx, cy, r, w, cls, glow) {
  const c = COL[p];
  const shape = (width, extra) => p === 0
    ? '<path class="' + cls + '" pathLength="1" d="M' + (cx - r) + ' ' + (cy - r) + 'L' + (cx + r) + ' ' + (cy + r) + '" stroke="' + c + '" stroke-width="' + width + '" stroke-linecap="round" fill="none"' + extra + '/><path class="' + cls + '" pathLength="1" style="animation-delay:.1s" d="M' + (cx + r) + ' ' + (cy - r) + 'L' + (cx - r) + ' ' + (cy + r) + '" stroke="' + c + '" stroke-width="' + width + '" stroke-linecap="round" fill="none"' + extra + '/>'
    : '<circle class="' + cls + '" pathLength="1" cx="' + cx + '" cy="' + cy + '" r="' + r + '" stroke="' + c + '" stroke-width="' + width + '" fill="none" transform="rotate(-90 ' + cx + ' ' + cy + ')"' + extra + '/>';
  return '<g>' + (glow ? shape(w * 2.2, ' opacity=".2"') : '') + shape(w, '') + '</g>';
}

function mount(host, ctx) {
  const root = mk('div', 'g-ultimate-tic-tac-toe', null, host);
  const bar = mk('div', 'ut-bar', null, root);
  const chips = [0, 1].map(i => {
    const c = mk('div', 'ut-chip', null, bar); c.style.setProperty('--c', COL[i]);
    const m = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); m.setAttribute('class', 'mk'); m.setAttribute('viewBox', '0 0 16 16');
    m.innerHTML = markSvg(i, 8, 8, i ? 5.5 : 5, 2.4, 'x', false).replace(/class="x"/g, '');
    c.appendChild(m); mk('span', 'nm', ctx.name(i), c);
    if (ctx.me === i) mk('span', 'you', 'You', c);
    return c;
  });
  const msg = mk('div', 'msg', '', root);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'bd'); svg.setAttribute('viewBox', '0 0 330 330'); root.appendChild(svg);
  let cur = null, dead = false;
  const hints = !ctx.opts || ctx.opts.hints !== false;
  function layout() {
    const side = ctx.size.h < 480 && ctx.size.w > ctx.size.h * 1.4;
    root.classList.toggle('side', side);
    const s = Math.max(220, side ? Math.min(ctx.size.w - 220, ctx.size.h - 8) : Math.min(ctx.size.w - 8, ctx.size.h - 100, 600));
    svg.style.width = svg.style.height = s + 'px';
  }
  const BX = bd => 9 + (bd % 3) * 106, BY = bd => 9 + ((bd / 3) | 0) * 106;
  function draw(s, prev) {
    const R = G.result(s), t = s.turn, mine = !R && ctx.isMine(t);
    const fresh = prev && s.n === prev.n + 1 ? s.last : -1;
    const newBoard = fresh >= 0 && s.w[(fresh / 9) | 0] >= 0 && prev.w[(fresh / 9) | 0] < 0 ? (fresh / 9) | 0 : -1;
    let o = '<defs><linearGradient id="utp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a2547"/><stop offset="1" stop-color="#0d1530"/></linearGradient></defs>';
    for (let d = 0; d < 9; d++) {
      const x = BX(d), y = BY(d), dec = s.w[d] >= 0;
      const act = !R && !dec && (s.act === -1 || s.act === d);
      o += '<rect x="' + x + '" y="' + y + '" width="100" height="100" rx="11" fill="url(#utp)" stroke="' + (act ? COL[t] : 'rgba(255,255,255,.1)') + '" stroke-width="' + (act ? 2.4 : 1) + '"' + '/>';
      o += '<g opacity="' + (dec ? .3 : 1) + '"><path d="M' + (x + 36) + ' ' + (y + 10) + 'V' + (y + 90) + 'M' + (x + 64) + ' ' + (y + 10) + 'V' + (y + 90) + 'M' + (x + 10) + ' ' + (y + 36) + 'H' + (x + 90) + 'M' + (x + 10) + ' ' + (y + 64) + 'H' + (x + 90) + '" stroke="rgba(255,255,255,.18)" stroke-width="1.5" stroke-linecap="round"/>';
      for (let c = 0; c < 9; c++) {
        const v = s.b[d * 9 + c], cx = x + 22 + (c % 3) * 28, cy = y + 22 + ((c / 3) | 0) * 28;
        if (v >= 0) o += markSvg(v, cx, cy, v ? 7.5 : 7, 3.2, d * 9 + c === fresh ? 'draw' : '', true).replace(/class=""/g, '');
        else if (act && hints) o += '<circle cx="' + cx + '" cy="' + cy + '" r="1.8" fill="' + COL[t] + '" opacity=".55"/>';
      }
      o += '</g>';
      if (s.w[d] === 0 || s.w[d] === 1) o += '<rect x="' + x + '" y="' + y + '" width="100" height="100" rx="11" fill="' + COL[s.w[d]] + '" opacity=".13"/><g class="' + (d === newBoard ? 'big' : '') + '">' + markSvg(s.w[d], x + 50, y + 50, s.w[d] ? 31 : 27, 9, '', true) + '</g>';
      else if (s.w[d] === 2) o += '<text x="' + (x + 50) + '" y="' + (y + 58) + '" text-anchor="middle" fill="rgba(255,255,255,.5)" font-size="26" font-weight="700" font-family="system-ui,sans-serif">=</text>';
    }
    if (s.win) { const a = s.win[0], c = s.win[2]; o += '<line x1="' + (BX(a) + 50) + '" y1="' + (BY(a) + 50) + '" x2="' + (BX(c) + 50) + '" y2="' + (BY(c) + 50) + '" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".9"/>'; }
    if (fresh >= 0) { const d = (fresh / 9) | 0, c = fresh % 9; o += '<circle cx="' + (BX(d) + 22 + (c % 3) * 28) + '" cy="' + (BY(d) + 22 + ((c / 3) | 0) * 28) + '" r="13" fill="none" stroke="#fff" stroke-width="1.2" opacity=".5"/>'; }
    if (mine) for (let d = 0; d < 9; d++) {
      if (s.w[d] >= 0) continue;
      for (let c = 0; c < 9; c++) if (s.b[d * 9 + c] < 0)
        o += '<rect class="ut-hit" data-i="' + (d * 9 + c) + '" x="' + (BX(d) + 8 + (c % 3) * 28) + '" y="' + (BY(d) + 8 + ((c / 3) | 0) * 28) + '" width="28" height="28" rx="6" fill="transparent"/>';
    }
    svg.innerHTML = o;
  }
  svg.addEventListener('click', e => {
    const i = e.target && e.target.getAttribute && e.target.getAttribute('data-i');
    if (i == null || !cur) return;
    const n = +i;
    if (cur.act >= 0 && ((n / 9) | 0) !== cur.act) { ctx.sfx('bad'); svg.classList.remove('shake'); void svg.getBoundingClientRect(); svg.classList.add('shake'); return; }
    ctx.sfx('tap'); ctx.send({ i: n });
  });
  function onState(s, prev) {
    if (dead) return;
    COUNT = s.count !== false;
    if (prev && s.n === prev.n + 1) ctx.sfx(s.w[(s.last / 9) | 0] === s.b[s.last] && prev.w[(s.last / 9) | 0] < 0 ? 'good' : 'place');
    cur = s; draw(s, prev);
    const R = G.result(s);
    chips.forEach((c, i) => c.classList.toggle('on', !R && s.turn === i));
    if (R) msg.textContent = R.text;
    else {
      const who = ctx.me >= 0 ? (s.turn === ctx.me ? 'Your turn' : ctx.name(s.turn) + "'s turn") : ctx.name(s.turn) + "'s turn";
      msg.textContent = who + (s.act < 0 ? ': play in any open board' : ': play in the lit board');
    }
  }
  layout();
  ctx.onResize(() => { if (!dead) layout(); });
  ctx.onState(onState);
  return { destroy() { dead = true; root.remove(); } };
}

function cover() {
  let o = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>' +
    '<radialGradient id="a" cx=".5" cy=".25" r=".95"><stop offset="0" stop-color="#2b3a86"/><stop offset="1" stop-color="#070b22"/></radialGradient>' +
    '<linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#27346b"/><stop offset="1" stop-color="#0e1636"/></linearGradient>' +
    '<linearGradient id="h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
    '<filter id="g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
    '<filter id="s"><feGaussianBlur stdDeviation="9"/></filter></defs><rect width="512" height="512" fill="url(#a)"/>' +
    '<ellipse cx="256" cy="478" rx="190" ry="20" fill="#000" opacity=".45" filter="url(#s)"/>';
  const cx = (c, k) => 40 + c * 152 + k, mkx = (p, x, y, r, w) => p === 0
    ? '<path d="M' + (x - r) + ' ' + (y - r) + 'L' + (x + r) + ' ' + (y + r) + 'M' + (x + r) + ' ' + (y - r) + 'L' + (x - r) + ' ' + (y + r) + '" stroke="' + COL[0] + '" stroke-width="' + w + '" stroke-linecap="round" fill="none" filter="url(#g)"/>'
    : '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" stroke="' + COL[1] + '" stroke-width="' + w + '" fill="none" filter="url(#g)"/>';
  const small = { 0: 'xo.ox.x.o', 1: '.ox.x.o.x', 2: 'x.o.ox..o', 3: 'oxo.x.xo.', 4: null, 5: '.xxo.o.x.', 6: 'o.xx.o.ox', 7: 'x.ox.oo..', 8: '.o..xx.ox' };
  for (let d = 0; d < 9; d++) {
    const X = cx(d % 3, 0), Y = cx((d / 3) | 0, 0), win = d === 4;
    o += '<rect x="' + X + '" y="' + Y + '" width="136" height="136" rx="16" fill="url(#p)" stroke="' + (win ? COL[0] : 'rgba(255,255,255,.14)') + '" stroke-width="' + (win ? 4 : 2) + '"' + (win ? ' filter="url(#g)"' : '') + '/><rect x="' + X + '" y="' + Y + '" width="136" height="136" rx="16" fill="url(#h)"/>';
    if (win) { o += mkx(0, X + 68, Y + 68, 38, 14); continue; }
    const str = small[d];
    o += '<path d="M' + (X + 50) + ' ' + (Y + 14) + 'V' + (Y + 122) + 'M' + (X + 86) + ' ' + (Y + 14) + 'V' + (Y + 122) + 'M' + (X + 14) + ' ' + (Y + 50) + 'H' + (X + 122) + 'M' + (X + 14) + ' ' + (Y + 86) + 'H' + (X + 122) + '" stroke="rgba(255,255,255,.2)" stroke-width="2.5" stroke-linecap="round"/>';
    for (let c = 0; c < 9; c++) {
      const ch = str[c]; if (ch === '.') continue;
      o += mkx(ch === 'x' ? 0 : 1, X + 32 + (c % 3) * 36, Y + 32 + ((c / 3) | 0) * 36, 9, 4.5);
    }
  }
  return o + '</svg>';
}

const G = {
  id: 'ultimate-tic-tac-toe', title: 'Ultimate Tic-Tac-Toe', tagline: 'Nine boards. One move sends you there.',
  how: 'Win three small boards in a row to win the match. The cell you pick decides which small board your opponent must play next. If that board is already decided, they may play any open board.',
  colors: ['#22d3ee', '#0b1f3d'], kind: 'turn', cat: 'classic', players: { min: 2, max: 2 }, modes: ['ai', 'local', 'party'],
  options: [
    { id: 'count', label: 'Count boards', hint: 'If nobody gets three in a row, more small boards wins. Off: it is a draw.', type: 'toggle', default: true },
    { id: 'hints', label: 'Show open squares', hint: 'Dots in the boards you may play in.', type: 'toggle', default: true }
  ],
  cover, mount,
  init(players, opts) {
    return { count: !opts || opts.count !== false, b: Array(81).fill(-1), w: Array(9).fill(-1), act: -1, turn: 0, n: 0, last: -1, win: null, over: false, nm: players.slice(0, 2).map(p => String((p && p.name) || 'Player')), by: null };
  },
  action(s, p, a) {
    if (!a || s.over || p !== s.turn) return null;
    const i = a.i;
    if (!Number.isInteger(i) || i < 0 || i > 80 || s.b[i] >= 0) return null;
    const bd = (i / 9) | 0, c = i % 9;
    if (s.w[bd] >= 0 || (s.act >= 0 && s.act !== bd)) return null;
    s.b[i] = p; s.n++; s.last = i;
    s.w[bd] = smallResult(s.b, bd);
    COUNT = s.count !== false;
    const f = finish(s.w);
    if (f) { s.over = true; s.win = f.line; s.by = f.win; return s; }
    s.act = s.w[c] < 0 ? c : -1;
    s.turn = 1 - p;
    return s;
  },
  ai(s, p, diff) { return aiMove(s, p, diff); },
  result(s) {
    if (!s.over) return null;
    if (s.by === 0 || s.by === 1) return { winner: s.by, draw: false, text: s.nm[s.by] + (s.win ? ' wins with three boards in a row' : ' wins on boards won') };
    return { winner: null, draw: true, text: 'Every board is decided. Draw' };
  }
};
Arcade.register(G);
})();
