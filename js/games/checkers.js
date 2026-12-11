(function () {
'use strict';
// cell value: -1 empty, else owner + 2*king (0 red man, 1 black man, 2 red king, 3 black king). Red (player 0) starts at the bottom and moves first.
function stepsFor(b, i) {
  const v = b[i], caps = [], moves = [];
  if (v < 0) return { caps, moves };
  const o = v & 1, r = i >> 3, c = i & 7;
  const drs = v >= 2 ? [-1, 1] : [o ? 1 : -1];
  for (const dr of drs) for (const dc of [-1, 1]) {
    const r1 = r + dr, c1 = c + dc;
    if (r1 < 0 || r1 > 7 || c1 < 0 || c1 > 7) continue;
    const t1 = r1 * 8 + c1;
    if (b[t1] < 0) moves.push(t1);
    else if ((b[t1] & 1) !== o) {
      const r2 = r1 + dr, c2 = c1 + dc;
      if (r2 >= 0 && r2 <= 7 && c2 >= 0 && c2 <= 7 && b[r2 * 8 + c2] < 0) caps.push({ t: r2 * 8 + c2, cap: t1 });
    }
  }
  return { caps, moves };
}
// FORCE: captures are mandatory (standard). Set from the state before searching.
let FORCE = true;
function legal(b, turn, chain) {
  const caps = [], moves = [];
  for (let i = 0; i < 64; i++) {
    if (chain >= 0 && i !== chain) continue;
    if (b[i] < 0 || (b[i] & 1) !== turn) continue;
    const st = stepsFor(b, i);
    for (const x of st.caps) caps.push({ f: i, t: x.t, cap: x.cap });
    if (chain < 0) for (const t of st.moves) moves.push({ f: i, t, cap: -1 });
  }
  return !caps.length ? moves : FORCE || chain >= 0 ? caps : caps.concat(moves);
}
// mutates b; returns the next {turn, chain, promoted}
function doMove(b, turn, m) {
  const v = b[m.f]; b[m.f] = -1;
  const row = m.t >> 3;
  let nv = v, promoted = false;
  if (v < 2 && ((v === 0 && row === 0) || (v === 1 && row === 7))) { nv = v + 2; promoted = true; }
  b[m.t] = nv;
  if (m.cap >= 0) b[m.cap] = -1;
  if (m.cap >= 0 && !promoted && stepsFor(b, m.t).caps.length) return { turn, chain: m.t, promoted };
  return { turn: 1 - turn, chain: -1, promoted };
}
let SIMPLE = false;
function evalB(b, p) {
  let s = 0;
  if (SIMPLE) { for (let i = 0; i < 64; i++) { const v = b[i]; if (v < 0) continue; s += (v & 1) === p ? (v >= 2 ? 150 : 100) : (v >= 2 ? -150 : -100); } return s; }
  for (let i = 0; i < 64; i++) {
    const v = b[i]; if (v < 0) continue;
    const o = v & 1, r = i >> 3, c = i & 7;
    let x;
    if (v >= 2) x = 175 + (c > 1 && c < 6 && r > 1 && r < 6 ? 6 : 0);
    else { const adv = o ? r : 7 - r; x = 100 + adv * 5 + (adv === 0 ? 8 : 0) + (c > 1 && c < 6 ? 3 : 0); }
    s += o === p ? x : -x;
  }
  return s;
}
let aborted = false, nodes = 0, deadline = 0;
function nm(b, turn, chain, d, alpha, beta) {
  if ((++nodes & 31) === 0 && Date.now() > deadline) aborted = true;
  if (aborted) return 0;
  const mv = legal(b, turn, chain);
  if (!mv.length) return -10000 - d;
  if (d <= 0 && chain < 0) return evalB(b, turn);
  let best = -Infinity;
  for (const m of mv) {
    const nb = b.slice(), r = doMove(nb, turn, m);
    const v = r.turn === turn ? nm(nb, turn, r.chain, d, alpha, beta) : -nm(nb, r.turn, r.chain, d - 1, -beta, -alpha);
    if (aborted) return 0;
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}
const LV = { 1: { d: 1, m: 0.5, n: 60, simple: true, t: 20 }, 2: { d: 2, m: 0.22, n: 30, simple: true, t: 40 }, 3: { d: 4, m: 0.05, n: 8, t: 60 }, 4: { d: 7, m: 0, n: 2, t: 70 }, 5: { d: 14, m: 0, n: 1.5, t: 90 } };
function aiMove(s, p, diff, budget) {
  const lv = LV[diff] || LV[3], maxDepth = lv.d;
  FORCE = s.force !== false;
  const mv = legal(s.b, s.turn, s.chain);
  if (!mv.length) return null;
  if (mv.length === 1) return { f: mv[0].f, t: mv[0].t };
  let best = mv[Math.floor(Math.random() * mv.length)];
  if (lv.m && Math.random() < lv.m) return { f: best.f, t: best.t };
  SIMPLE = !!lv.simple;
  deadline = Date.now() + (budget || lv.t); aborted = false; nodes = 0;
  let order = mv.slice();
  for (let d = 1; d <= maxDepth; d++) {
    let bm = null, bv = -Infinity, alpha = -Infinity;
    const vals = [];
    for (const m of order) {
      const nb = s.b.slice(), r = doMove(nb, s.turn, m);
      const v = (r.turn === s.turn ? nm(nb, s.turn, r.chain, d - 1, alpha, Infinity) : -nm(nb, r.turn, r.chain, d - 1, -Infinity, -alpha)) + Math.random() * lv.n;
      if (aborted) break;
      vals.push([m, v]);
      if (v > bv) { bv = v; bm = m; }
      if (v > alpha) alpha = v;
    }
    if (aborted) break;
    best = bm; order = [bm].concat(order.filter(m => m !== bm));
  }
  SIMPLE = false;
  return { f: best.f, t: best.t };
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
// procedural textures: tiny inline SVGs, so there are no image files to load
function tex(w, h, body) { return 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '">' + body + '</svg>') + '")'; }
function grain(base, rgb, freq, strength, bias) {
  const f = '<filter id="n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="' + freq + '" numOctaves="3" seed="7" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 ' + rgb[0] + ' 0 0 0 0 ' + rgb[1] + ' 0 0 0 0 ' + rgb[2] + ' ' + strength + ' 0 0 0 ' + bias + '"/></filter>';
  return tex(320, 320, f + '<rect width="320" height="320" fill="' + base + '"/><rect width="320" height="320" filter="url(#n)"/>');
}
const WALNUT = grain('#7c4a28', [.17, .07, .02], '.008 .14', 2.4, -.75), MAPLE = grain('#e8cc9a', [.55, .33, .12], '.008 .14', 1.7, -.55), FRAME = grain('#4f2a12', [.12, .05, .01], '.006 .11', 2.4, -.75), TABLE = grain('#2a211d', [.5, .42, .35], '.5', .35, -.14);
const CSS = `
.g-checkers{background:${TABLE};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;width:100%;height:100%;padding:8px;box-sizing:border-box;user-select:none;-webkit-user-select:none;touch-action:manipulation;color:#e8ecf8}
.g-checkers .ck-bar{display:flex;gap:8px;width:100%;max-width:440px}
.g-checkers .ck-chip{flex:1;display:flex;align-items:center;gap:8px;min-width:0;padding:8px 12px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);opacity:.65;transition:opacity .2s ease}
.g-checkers .ck-chip.on{opacity:1;background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.35);box-shadow:0 4px 18px rgba(0,0,0,.35)}
.g-checkers .dot{width:20px;height:20px;border-radius:50%;flex:none;box-shadow:0 1px 3px rgba(0,0,0,.5),inset 0 2px 2px rgba(255,255,255,.3)}
.g-checkers .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;font-size:14px}
.g-checkers .you{font-size:10px;letter-spacing:.08em;text-transform:uppercase;padding:2px 6px;border-radius:6px;background:rgba(255,255,255,.16);flex:none}
.g-checkers .sc{margin-left:auto;font-weight:800;font-size:18px;font-variant-numeric:tabular-nums}
.g-checkers .msg{font-size:15px;font-weight:600;min-height:20px;text-align:center}
.g-checkers .board{box-sizing:border-box;position:relative;flex:none;border-radius:10px;background:${FRAME};box-shadow:inset 0 1px 0 rgba(255,225,190,.4),inset 0 -2px 0 rgba(0,0,0,.45),0 5px 0 #2b160a,0 20px 34px rgba(0,0,0,.65)}
.g-checkers .ck-grid{position:relative;display:grid;grid-template-columns:repeat(8,minmax(0,1fr));grid-template-rows:repeat(8,minmax(0,1fr));gap:0;width:100%;height:100%;overflow:hidden;box-shadow:0 0 0 2px #2c180a,0 0 0 3px rgba(255,220,170,.28)}
.g-checkers .ck-grid::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(125deg,rgba(255,255,255,.14),transparent 40%,transparent 65%,rgba(0,0,0,.18))}
.g-checkers .sq{position:relative}
.g-checkers .sq.l{background:${MAPLE}}
.g-checkers .sq.d{background:${WALNUT};box-shadow:inset 0 1px 2px rgba(0,0,0,.35)}
.g-checkers .sq:nth-child(3n){background-position:97px 41px}.g-checkers .sq:nth-child(5n){background-position:43px 177px}.g-checkers .sq:nth-child(7n){background-position:211px 113px}
.g-checkers .sq.d.mv{background:linear-gradient(rgba(255,196,40,.45),rgba(255,196,40,.45)),${WALNUT}}
.g-checkers .sq.d.sel{background:linear-gradient(rgba(255,214,60,.65),rgba(255,214,60,.65)),${WALNUT}}
.g-checkers .sq.dest{cursor:pointer}
.g-checkers .sq.dest::after{content:"";position:absolute;left:35%;top:35%;width:30%;height:30%;border-radius:50%;background:#ffe27a}
.g-checkers .sq.dest.cap::after{left:14%;top:14%;width:72%;height:72%;box-sizing:border-box;background:transparent;border:4px solid #ffe27a}
.g-checkers .pcs{position:absolute;inset:0;pointer-events:none}
.g-checkers .pc{position:absolute;left:0;top:0;width:12.5%;height:12.5%}
.g-checkers .pc i,.g-checkers .pc.k::before{content:"";position:absolute;inset:11%;border-radius:50%;display:block;background:radial-gradient(circle at 36% 28%,rgba(255,255,255,.38),transparent 42%),radial-gradient(circle,transparent 55%,rgba(0,0,0,.3) 100%),var(--top);box-shadow:0 3px 0 var(--edge),0 5px 6px rgba(0,0,0,.45),inset 0 0 0 2px var(--edge);transition:transform .15s ease}
.g-checkers .pc.p0{--top:#c42b22;--edge:#7c140f;--ring:#e4635a}
.g-checkers .pc.p1{--top:#26262a;--edge:#050506;--ring:#5c5d66}
.g-checkers .pc i::before{content:"";position:absolute;inset:15%;border-radius:50%;border:2px solid var(--ring);box-shadow:0 2px 2px var(--edge),inset 0 2px 2px var(--edge)}
.g-checkers .pc i::after{content:"";position:absolute;inset:30%;border-radius:50%;border:2px solid var(--ring)}
.g-checkers .pc.k::before{transform:translateY(7%)}
.g-checkers .pc.k i{transform:translateY(-9%)}
.g-checkers .pc.k i::after{display:none}
.g-checkers .pc svg{position:absolute;left:29%;top:20%;width:42%;height:42%;z-index:2}
.g-checkers .pc.able i{box-shadow:0 0 0 3px #ffe27a,0 3px 0 3px var(--edge)}
.g-checkers .pc.sel i{transform:translateY(-12%) scale(1.08);box-shadow:0 0 0 3px #ffe27a,0 9px 8px rgba(0,0,0,.5)}
@keyframes ckshake{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
.g-checkers .shake{animation:ckshake .25s ease}
/* short, wide screens (phone sideways): players and status on the left, board on the right */
.g-checkers.side{display:grid;grid-template-columns:190px auto;grid-template-rows:1fr auto auto auto 1fr;justify-content:center;column-gap:12px;row-gap:6px;padding:4px}
.g-checkers.side>.ck-bar{grid-column:1;grid-row:2;flex-direction:column;flex-wrap:nowrap}
.g-checkers.side>.msg{grid-column:1;grid-row:3}
.g-checkers.side>.rule{grid-column:1;grid-row:4;text-align:center}
.g-checkers.side>.board{grid-column:2;grid-row:1/-1;align-self:center}
.g-checkers .ck-chip{border:3px solid transparent}
.g-checkers .ck-chip.on{border-color:var(--pc);background:rgba(255,255,255,.2);box-shadow:0 0 18px var(--pc);opacity:1}
.g-checkers .msg{font-weight:800;font-size:16px}
.g-checkers .sq.d.mv{background:linear-gradient(rgba(255,60,45,.6),rgba(255,60,45,.6)),${WALNUT};box-shadow:inset 0 0 0 4px #ff4a3d}
.g-checkers .sq.d.mv.m1{background:linear-gradient(rgba(5,5,12,.55),rgba(5,5,12,.55)),${WALNUT};box-shadow:inset 0 0 0 4px #e8ecf8}
`;
if (typeof Arcade !== 'undefined' && Arcade.css) Arcade.css(CSS);

function mk(tag, cls, txt, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; }
const CROWN = '<svg viewBox="0 0 24 24"><path d="M3 18 2 7l5.5 4.5L12 4l4.5 7.5L22 7l-1 11z" fill="#ffd666" stroke="#7a5200" stroke-width="1.2" stroke-linejoin="round"/><rect x="3" y="18.5" width="18" height="2.5" rx="1" fill="#e6b13a" stroke="#7a5200" stroke-width="1"/></svg>';

function mount(host, ctx) {
  const root = mk('div', 'g-checkers', null, host);
  const bar = mk('div', 'ck-bar', null, root);
  const sw = ['#c42b22', '#26262a'];
  const chips = [0, 1].map(i => {
    const c = mk('div', 'ck-chip', null, bar), d = mk('span', 'dot', null, c);
    d.style.background = sw[i]; c.style.setProperty('--pc', i ? '#d7dbe6' : '#ff4a3d');
    mk('span', 'nm', ctx.name(i), c);
    if (ctx.me === i) mk('span', 'you', 'You', c);
    return { c, sc: mk('span', 'sc', '12', c) };
  });
  const msg = mk('div', 'msg', '', root);
  const board = mk('div', 'board', null, root);
  const grid = mk('div', 'ck-grid', null, board);
  const tools = cornerTools(root, ctx, [{ id: 'hints', label: 'Show moves', def: true }], () => paintSel());
  const flip = ctx.me === 1;
  const sqs = [];
  const pl = mk('div', 'pcs', null, grid);
  for (let dr = 0; dr < 8; dr++) for (let dc = 0; dc < 8; dc++) {
    const r = flip ? 7 - dr : dr, c = flip ? 7 - dc : dc, i = r * 8 + c;
    const sq = mk('div', 'sq ' + ((r + c) % 2 ? 'd' : 'l'), null, grid); sqs[i] = sq;
    sq.addEventListener('click', () => onTap(i));
  }
  grid.appendChild(pl);
  let cur = null, R = null, lastN = -1, first = true, dead = false, sel = -1, L = [];
  const pcs = new Map(), timers = [];
  const later = (fn, ms) => { timers.push(setTimeout(() => { if (!dead) fn(); }, ms)); };
  // Pieces are sized and placed in percentages of the grid (one square = 100% of a piece box), so they stay centred at any size.
  const pos = i => { const r = i >> 3, c = i & 7; return [(flip ? 7 - c : c) * 100, (flip ? 7 - r : r) * 100]; };
  const tl = (x, y) => 'translate(' + x + '%,' + y + '%)';
  const tr = i => { const p = pos(i); return tl(p[0], p[1]); };
  function layout() {
    const side = ctx.size.h < 480 && ctx.size.w > ctx.size.h * 1.4;
    root.classList.toggle('side', side);
    // whole-pixel squares: the frame takes the remainder
    const room = Math.max(200, side ? Math.min(ctx.size.w - 220, ctx.size.h - 12) : Math.min(ctx.size.w - 16, ctx.size.h - 100, 640));
    const frame = Math.max(7, Math.round(room * .03)), cell = Math.floor((room - 2 * frame) / 8);
    board.style.padding = frame + 'px';
    board.style.width = board.style.height = cell * 8 + 2 * frame + 'px';
  }
  function mkPiece(i, v) {
    const e = mk('div', 'pc p' + (v & 1), null, pl);
    mk('i', null, null, e);
    e.style.transform = tr(i);
    e.dataset.v = v; if (v >= 2) { e.classList.add('k'); e.insertAdjacentHTML('beforeend', CROWN); }
    pcs.set(i, e); return e;
  }
  function crown(e, v) { e.dataset.v = v; e.classList.toggle('k', v >= 2); if (v >= 2 && !e.querySelector('svg')) { e.insertAdjacentHTML('beforeend', CROWN); const s = e.querySelector('svg'); if (s.animate) s.animate([{ transform: 'scale(0) rotate(-40deg)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 400 }); } }
  function hop(e, from, to, big) {
    e.style.transform = tl(to[0], to[1]);
    if (!e.animate) return;
    const mid = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    e.animate([{ transform: tl(from[0], from[1]) + ' scale(1)' },
      { transform: tl(mid[0], mid[1] - (big ? 35 : 12)) + ' scale(' + (big ? 1.25 : 1.08) + ')', offset: .5 },
      { transform: tl(to[0], to[1]) + ' scale(1)' }], { duration: big ? 330 : 240, easing: 'ease-in-out' });
    e.style.zIndex = 5; later(() => { e.style.zIndex = ''; }, 360);
  }
  function shake(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
  function onTap(i) {
    if (!cur || R || !ctx.isMine(cur.turn)) return;
    if (sel >= 0 && L.some(m => m.f === sel && m.t === i)) { const f = sel; sel = -1; ctx.sfx('tap'); ctx.send({ f, t: i }); return; }
    if (L.some(m => m.f === i)) { sel = i; ctx.sfx('tap'); paintSel(); return; }
    ctx.sfx('bad'); shake(sqs[i]);
    if (L.length && L[0].cap >= 0 && cur.force !== false && cur.b[i] >= 0 && (cur.b[i] & 1) === cur.turn) msg.textContent = 'You have to jump. Pick a ringed piece';
    if (cur.chain < 0) { sel = -1; paintSel(); }
  }
  function paintSel() {
    const mine = !R && cur && ctx.isMine(cur.turn);
    const froms = new Set(mine ? L.map(m => m.f) : []);
    for (const [i, e] of pcs) { e.classList.toggle('able', tools.v.hints && froms.has(i) && sel !== i); e.classList.toggle('sel', sel === i); }
    sqs.forEach((q, i) => {
      const m = tools.v.hints && mine && sel >= 0 ? L.find(x => x.f === sel && x.t === i) : null;
      q.classList.toggle('dest', !!m); q.classList.toggle('cap', !!m && m.cap >= 0); q.classList.toggle('sel', sel === i);
    });
  }
  function onState(s) {
    cur = s;
    const animate = !first && s.n === lastN + 1 && s.last;
    first = false; lastN = s.n;
    R = G.result(s);
    let dly = 0;
    if (animate) {
      const m = s.last, e = pcs.get(m.f);
      if (e) {
        pcs.delete(m.f); pcs.set(m.t, e);
        hop(e, pos(m.f), pos(m.t), m.cap >= 0);
        dly = m.cap >= 0 ? 330 : 240;
        ctx.sfx(m.cap >= 0 ? 'pop' : 'place');
        if (m.k) later(() => { crown(e, s.b[m.t]); ctx.sfx('good'); }, dly);
      }
      if (m.cap >= 0) { const ce = pcs.get(m.cap); if (ce) { pcs.delete(m.cap); later(() => { if (ce.animate) ce.animate([{ opacity: 1, transform: ce.style.transform + ' scale(1)' }, { opacity: 0, transform: ce.style.transform + ' scale(.4)' }], { duration: 220 }).onfinish = () => ce.remove(); else ce.remove(); }, 150); } }
    }
    for (const [i, e] of Array.from(pcs)) {
      const v = s.b[i];
      if (v < 0 || (v & 1) !== +e.className.match(/p(\d)/)[1]) { e.remove(); pcs.delete(i); }
      else if (!(animate && s.last.k && i === s.last.t) && (v >= 2) !== (+e.dataset.v >= 2)) crown(e, v);
    }
    for (let i = 0; i < 64; i++) if (s.b[i] >= 0 && !pcs.has(i)) mkPiece(i, s.b[i]);
    FORCE = s.force !== false;
    L = !R && ctx.isMine(s.turn) ? legal(s.b, s.turn, s.chain) : [];
    if (s.chain >= 0 && L.length) sel = s.chain; else if (!L.some(m => m.f === sel)) sel = -1;
    const c0 = s.b.filter(v => v >= 0 && (v & 1) === 0).length, c1 = s.b.filter(v => v >= 0 && (v & 1) === 1).length;
    chips[0].sc.textContent = c0; chips[1].sc.textContent = c1;
    // the last turn's squares, tinted and framed in the mover's color
    sqs.forEach((q, i) => { const on = !!s.path && s.path.indexOf(i) >= 0; q.classList.toggle('mv', on); q.classList.toggle('m1', on && !!s.last && s.last.p === 1); });
    tools.state(s);
    chips.forEach((ch, i) => ch.c.classList.toggle('on', !R && s.turn === i));
    const mineNow = ctx.me >= 0 ? s.turn === ctx.me : true;
    const must = s.force !== false && L.length && L[0].cap >= 0;
    if (R) msg.textContent = R.text;
    else if (s.chain >= 0) msg.textContent = (mineNow ? 'Keep jumping with the same piece' : ctx.name(s.turn) + ' has another jump');
    else if (ctx.me >= 0) msg.textContent = mineNow ? (must ? 'Your turn: you have to jump' : 'Your turn') : ctx.name(s.turn) + "'s turn";
    else msg.textContent = ctx.name(s.turn) + "'s turn (" + (s.turn ? 'black' : 'red') + ')' + (must ? ': has to jump' : '');
    later(paintSel, 0);
    if (R && animate) later(() => ctx.sfx('good'), 500);
  }
  layout();
  ctx.onResize(() => { if (!dead) layout(); });
  ctx.onState(onState);
  return { destroy() { dead = true; timers.forEach(clearTimeout); root.remove(); } };
}

function cover() {
  let o = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>' +
    '<radialGradient id="bg" cx=".5" cy=".25" r=".95"><stop offset="0" stop-color="#d7a35f"/><stop offset="1" stop-color="#4a2a10"/></radialGradient>' +
    '<linearGradient id="fr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9a6638"/><stop offset="1" stop-color="#3f230d"/></linearGradient>' +
    '<linearGradient id="lt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e2b8"/><stop offset="1" stop-color="#e0bf8a"/></linearGradient>' +
    '<linearGradient id="dk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#94603a"/><stop offset="1" stop-color="#5e3519"/></linearGradient>' +
    '<radialGradient id="rd" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#ffa090"/><stop offset=".5" stop-color="#d23a2e"/><stop offset="1" stop-color="#7d130d"/></radialGradient>' +
    '<radialGradient id="bk" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#767a86"/><stop offset=".5" stop-color="#2a2b31"/><stop offset="1" stop-color="#050507"/></radialGradient>' +
    '<filter id="bl"><feGaussianBlur stdDeviation="7"/></filter></defs>' +
    '<rect width="512" height="512" fill="url(#bg)"/>' +
    '<rect x="58" y="70" width="400" height="400" rx="24" fill="#000" opacity=".4" filter="url(#bl)"/>' +
    '<rect x="48" y="48" width="416" height="416" rx="24" fill="url(#fr)"/><rect x="48" y="48" width="416" height="416" rx="24" fill="none" stroke="rgba(255,255,255,.3)" stroke-width="2"/>';
  const u = 45, x0 = 76, y0 = 76;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) o += '<rect x="' + (x0 + c * u) + '" y="' + (y0 + r * u) + '" width="' + u + '" height="' + u + '" fill="url(#' + ((r + c) % 2 ? 'dk' : 'lt') + ')"/>';
  o += '<rect x="' + x0 + '" y="' + y0 + '" width="360" height="360" fill="none" stroke="rgba(0,0,0,.5)" stroke-width="3"/>';
  const piece = (r, c, t, king) => {
    const x = x0 + c * u + u / 2, y = y0 + r * u + u / 2;
    let s = '<circle cx="' + x + '" cy="' + (y + 4) + '" r="18" fill="#000" opacity=".5"/><circle cx="' + x + '" cy="' + y + '" r="18.5" fill="url(#' + t + ')"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="12.5" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="2"/><circle cx="' + x + '" cy="' + y + '" r="6.5" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="1.5"/>' +
      '<path d="M' + (x - 14) + ' ' + (y - 8) + 'A18 18 0 0 1 ' + (x + 4) + ' ' + (y - 16) + '" stroke="rgba(255,255,255,.4)" stroke-width="2.5" fill="none" stroke-linecap="round"/>';
    if (king) s += '<path transform="translate(' + (x - 10) + ' ' + (y - 9) + ') scale(.83)" d="M3 18 2 7l5.5 4.5L12 4l4.5 7.5L22 7l-1 11z" fill="#ffd666" stroke="#7a5200" stroke-width="1.2" stroke-linejoin="round"/>';
    return s;
  };
  for (const [r, c] of [[0, 1], [0, 3], [1, 0], [1, 2], [1, 6], [2, 3], [2, 5]]) o += piece(r, c, 'bk', r === 2 && c === 3);
  for (const [r, c] of [[5, 0], [5, 4], [6, 1], [6, 5], [7, 0], [7, 2], [4, 3]]) o += piece(r, c, 'rd', r === 4 && c === 3);
  o += '<circle cx="' + (x0 + 4 * u + u / 2) + '" cy="' + (y0 + 3 * u + u / 2) + '" r="9" fill="rgba(255,226,140,.9)"/><circle cx="' + (x0 + 4 * u + u / 2) + '" cy="' + (y0 + 3 * u + u / 2) + '" r="14" fill="none" stroke="rgba(255,214,102,.5)" stroke-width="3"/></svg>';
  return o;
}

const G = {
  id: 'checkers', title: 'Checkers', tagline: 'Jump, capture and crown kings.',
  how: 'Move a piece one step diagonally forward. If you can jump an enemy piece you must, and you keep jumping if you can. Reach the far row to become a king, which moves both ways. Capture everything or block the other side to win.',
  colors: ['#c2410c', '#431407'], kind: 'turn', cat: 'classic', players: { min: 2, max: 2 }, modes: ['ai', 'local', 'party'],
  cover, mount,
  options: [{ id: 'hints', label: 'Show the moves you can make', type: 'toggle', default: true }, 
    { id: 'force', label: 'Must jump', hint: 'Standard rule: if you can capture, you have to.', type: 'toggle', default: true }
  ],
  init(players, opts) {
    const b = Array(64).fill(-1);
    for (let i = 0; i < 64; i++) { const r = i >> 3, c = i & 7; if ((r + c) % 2 === 1) { if (r < 3) b[i] = 1; else if (r > 4) b[i] = 0; } }
    return { b, force: !opts || opts.force !== false, turn: 0, chain: -1, n: 0, quiet: 0, last: null, path: null, over: false, win: -1, nm: players.slice(0, 2).map(p => String(p.name || 'Player')) };
  },
  action(s, p, a) {
    if (!a || s.over || p !== s.turn) return null;
    FORCE = s.force !== false;
    const m = legal(s.b, s.turn, s.chain).find(x => x.f === a.f && x.t === a.t);
    if (!m) return null;
    const wasMan = s.b[m.f] < 2;
    if (s.chain >= 0 && s.path) s.path.push(m.t); else s.path = [m.f, m.t];
    const r = doMove(s.b, p, m);
    s.n++; s.last = { p, f: m.f, t: m.t, cap: m.cap, k: r.promoted };
    s.quiet = (m.cap >= 0 || wasMan) ? 0 : s.quiet + 1;
    s.turn = r.turn; s.chain = r.chain;
    if (!legal(s.b, s.turn, s.chain).length) { s.over = true; s.win = p; }
    else if (s.quiet >= 80) { s.over = true; s.win = -1; }
    return s;
  },
  ai(s, p, diff, budget) { return aiMove(s, p, diff == null ? 3 : diff, budget); },
  result(s) {
    if (!s.over) return null;
    if (s.win < 0) return { winner: null, draw: true, text: 'Draw. No progress for 40 moves' };
    const left = s.b.filter(v => v >= 0 && (v & 1) === s.win).length;
    return { winner: s.win, draw: false, text: s.nm[s.win] + ' wins with ' + left + ' piece' + (left === 1 ? '' : 's') + ' left', scores: [s.b.filter(v => v >= 0 && (v & 1) === 0).length, s.b.filter(v => v >= 0 && (v & 1) === 1).length] };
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
G.mount = matchReport(G.mount, s => G.result(s), {
  y: 'Pieces on the board', x: 'Moves', colors: ['#ef4444', '#cbd5e1'],
  sample: s => [0, 1].map(p => s.b.filter(v => v >= 0 && (v & 1) === p).length),
  stats: (s, r) => [['Moves', s.n], [r.my('captures'), 12 - s.b.filter(v => v >= 0 && (v & 1) !== r.who).length], [r.my('kings'), s.b.filter(v => v >= 2 && (v & 1) === r.who).length], ['Game time', r.time]]
});
})();
