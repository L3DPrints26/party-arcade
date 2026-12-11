(function () {
'use strict';
const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const WT = [
  120, -20, 20, 5, 5, 20, -20, 120,
  -20, -40, -5, -5, -5, -5, -40, -20,
  20, -5, 15, 3, 3, 15, -5, 20,
  5, -5, 3, 3, 3, 3, -5, 5,
  5, -5, 3, 3, 3, 3, -5, 5,
  20, -5, 15, 3, 3, 15, -5, 20,
  -20, -40, -5, -5, -5, -5, -40, -20,
  120, -20, 20, 5, 5, 20, -20, 120];
function flipsFor(b, i, p) {
  if (b[i] >= 0) return null;
  const r = i >> 3, c = i & 7; let out = null;
  for (let d = 0; d < 8; d++) {
    const dr = DIRS[d][0], dc = DIRS[d][1];
    let rr = r + dr, cc = c + dc, n = 0;
    while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === 1 - p) { rr += dr; cc += dc; n++; }
    if (n && rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === p) {
      out = out || [];
      for (let k = 1; k <= n; k++) out.push((r + dr * k) * 8 + c + dc * k);
    }
  }
  return out;
}
function movesOf(b, p) {
  const res = [];
  for (let i = 0; i < 64; i++) { const f = flipsFor(b, i, p); if (f) res.push({ i, f }); }
  return res;
}
function count(b) { let a = 0, c = 0; for (let i = 0; i < 64; i++) { if (b[i] === 0) a++; else if (b[i] === 1) c++; } return [a, c]; }
let SIMPLE = false;
function evalPos(b, p) {
  if (SIMPLE) { let q = 0; for (let i = 0; i < 64; i++) { if (b[i] === p) q++; else if (b[i] >= 0) q--; } return q; }
  let s = 0, m = 0, o = 0;
  for (let i = 0; i < 64; i++) { if (b[i] === p) { s += WT[i]; m++; } else if (b[i] >= 0) { s -= WT[i]; o++; } }
  const mm = movesOf(b, p).length, om = movesOf(b, 1 - p).length;
  s += 6 * (mm - om);
  if (m + o > 54) s += 8 * (m - o);
  return s;
}
let aborted = false, nodes = 0, deadline = 0;
function ns(b, p, d, alpha, beta) {
  if ((++nodes & 15) === 0 && Date.now() > deadline) aborted = true;
  if (aborted) return 0;
  const mv = movesOf(b, p);
  if (!mv.length) {
    if (!movesOf(b, 1 - p).length) { const c = count(b); const diff = p === 0 ? c[0] - c[1] : c[1] - c[0]; return diff * 1000; }
    return -ns(b, 1 - p, d, -beta, -alpha);
  }
  if (d === 0) return evalPos(b, p);
  mv.sort((x, y) => WT[y.i] - WT[x.i]);
  let best = -Infinity;
  for (const m of mv) {
    const nb = b.slice(); nb[m.i] = p; for (const f of m.f) nb[f] = p;
    const v = -ns(nb, 1 - p, d - 1, -beta, -alpha);
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}
const LV = { 1: { d: 1, m: 0.55, simple: true, t: 20 }, 2: { d: 2, m: 0.25, simple: true, t: 30 }, 3: { d: 3, m: 0.06, t: 60 }, 4: { d: 6, m: 0, t: 80 }, 5: { d: 12, m: 0, t: 90 } };
function aiMove(s, p, diff, budget) {
  const lv = LV[diff] || LV[3];
  let mv = movesOf(s.b, p);
  if (!mv.length) return null;
  if (s.n < 1 || (lv.m && Math.random() < lv.m)) return { i: mv[Math.floor(Math.random() * mv.length)].i };
  SIMPLE = !!lv.simple;
  mv.sort((x, y) => WT[y.i] - WT[x.i]);
  let best = mv[0].i;
  deadline = Date.now() + (budget || lv.t); aborted = false; nodes = 0;
  for (let d = 1; d <= lv.d; d++) {
    let bv = -Infinity, bi = -1, alpha = -Infinity;
    for (const m of mv) {
      const nb = s.b.slice(); nb[m.i] = p; for (const f of m.f) nb[f] = p;
      const v = -ns(nb, 1 - p, d - 1, -Infinity, -alpha);
      if (aborted) break;
      if (v > bv) { bv = v; bi = m.i; }
      if (v > alpha) alpha = v;
    }
    if (aborted) break;
    best = bi; mv = [mv.find(m => m.i === bi)].concat(mv.filter(m => m.i !== bi));
  }
  SIMPLE = false;
  return { i: best };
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
const WOOD = grain('#6b3f20', [.16, .07, .02], '.006 .11', 2.4, -.75), FELT = grain('#17714a', [.01, .2, .1], '.75', 1.5, -.5), TABLE = grain('#241812', [.06, .03, .01], '.004 .07', 2.2, -.7);
const CSS = `
.g-reversi{background:${TABLE};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;width:100%;height:100%;padding:8px;box-sizing:border-box;user-select:none;-webkit-user-select:none;touch-action:manipulation;color:#e8ecf8}
.g-reversi .rv-bar{display:flex;gap:8px;width:100%;max-width:440px}
.g-reversi .rv-chip{flex:1;display:flex;align-items:center;gap:8px;min-width:0;padding:8px 12px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);opacity:.65;transition:opacity .2s ease}
.g-reversi .rv-chip.on{opacity:1;background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.35);box-shadow:0 4px 18px rgba(0,0,0,.35)}
.g-reversi .dot{width:20px;height:20px;border-radius:50%;flex:none;box-shadow:0 1px 3px rgba(0,0,0,.5),inset 0 2px 2px rgba(255,255,255,.35)}
.g-reversi .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;font-size:14px}
.g-reversi .you{font-size:10px;letter-spacing:.08em;text-transform:uppercase;padding:2px 6px;border-radius:6px;background:rgba(255,255,255,.16);flex:none}
.g-reversi .sc{margin-left:auto;font-weight:800;font-size:20px;font-variant-numeric:tabular-nums}
.g-reversi .msg{font-size:15px;font-weight:600;min-height:20px;text-align:center}
.g-reversi .board{box-sizing:border-box;position:relative;flex:none;border-radius:10px;background:${WOOD};box-shadow:inset 0 1px 0 rgba(255,225,190,.4),inset 0 -2px 0 rgba(0,0,0,.45),0 5px 0 #2b160a,0 20px 34px rgba(0,0,0,.65)}
.g-reversi .felt{position:relative;display:grid;grid-template-columns:repeat(8,minmax(0,1fr));grid-template-rows:repeat(8,minmax(0,1fr));width:100%;height:100%;background:radial-gradient(120% 100% at 35% 20%,rgba(255,255,255,.1),rgba(0,0,0,.28)),${FELT};box-shadow:0 0 0 2px #06210f,0 0 0 3px rgba(255,220,170,.25)}
.g-reversi .felt::after{content:"";position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 4px 9px rgba(0,0,0,.55)}
.g-reversi .star{position:absolute;width:7px;height:7px;margin:-3.5px 0 0 -3.5px;border-radius:50%;background:#052012;pointer-events:none}
.g-reversi .rv-cell{position:relative;min-width:0;min-height:0;border:solid rgba(2,25,12,.75);border-width:0 1px 1px 0;box-shadow:inset 1px 1px 0 rgba(190,255,220,.09);perspective:420px;cursor:default}
.g-reversi .rv-cell.can{cursor:pointer}
.g-reversi .rv-cell.can::before{content:"";position:absolute;left:37%;top:37%;width:26%;height:26%;border-radius:50%;background:var(--hint,#fff);opacity:.35}
.g-reversi .rv-cell.last{background:rgba(255,210,31,.55)}
.g-reversi .rv-cell.last::after{content:"";position:absolute;inset:3%;border-radius:50%;border:4px solid #111;box-shadow:0 0 0 3px #ffd21f,0 0 12px 3px #ffd21f;pointer-events:none;z-index:3}
.g-reversi .rv-cell.last.l1::after{border-color:#fff}
.g-reversi .sh{position:absolute;left:12%;top:17%;width:78%;height:78%;border-radius:50%;background:rgba(0,0,0,.45);box-shadow:0 2px 6px 2px rgba(0,0,0,.4)}
.g-reversi .disc{position:absolute;left:10%;top:10%;width:80%;height:80%;transform-style:preserve-3d;will-change:transform}
.g-reversi .face{position:absolute;inset:0;border-radius:50%;backface-visibility:hidden;-webkit-backface-visibility:hidden}
.g-reversi .f0{background:radial-gradient(circle at 36% 28%,#63666f 0,#25272c 30%,#101114 62%,#08090b 100%);box-shadow:0 3px 0 -.5px #d6d1c3,inset 0 0 0 1px #000,inset 0 0 0 3px rgba(255,255,255,.07),inset 0 -2px 3px rgba(255,255,255,.14)}
.g-reversi .f1{transform:rotateY(180deg);background:radial-gradient(circle at 36% 28%,#fff 0,#f7f4ea 38%,#e2ddce 78%,#c9c3b1 100%);box-shadow:0 3px 0 -.5px #17181b,inset 0 0 0 1px #aaa391,inset 0 0 0 3px rgba(255,255,255,.55),inset 0 -2px 3px rgba(0,0,0,.18)}
@keyframes rvshake{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
.g-reversi .shake{animation:rvshake .25s ease}
/* short, wide screens (phone sideways): players and status on the left, board on the right */
.g-reversi.side{display:grid;grid-template-columns:190px auto;grid-template-rows:1fr auto auto auto 1fr;justify-content:center;column-gap:12px;row-gap:6px;padding:4px}
.g-reversi.side>.rv-bar{grid-column:1;grid-row:2;flex-direction:column;flex-wrap:nowrap}
.g-reversi.side>.msg{grid-column:1;grid-row:3}
.g-reversi.side>.rule{grid-column:1;grid-row:4;text-align:center}
.g-reversi.side>.board{grid-column:2;grid-row:1/-1;align-self:center}
.g-reversi .rv-chip{border:3px solid transparent}
.g-reversi .rv-chip.on{border-color:var(--pc);background:rgba(255,255,255,.2);box-shadow:0 0 18px var(--pc);opacity:1}
.g-reversi .msg{font-weight:800;font-size:16px}
`;
if (typeof Arcade !== 'undefined' && Arcade.css) Arcade.css(CSS);

function mk(tag, cls, txt, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; }

function mount(host, ctx) {
  const root = mk('div', 'g-reversi', null, host);
  const bar = mk('div', 'rv-bar', null, root);
  const sw = ['#17181b', '#f4f2ec'];
  const chips = [0, 1].map(i => {
    const c = mk('div', 'rv-chip', null, bar), d = mk('span', 'dot', null, c);
    d.style.background = sw[i]; c.style.setProperty('--pc', '#ffd21f');
    mk('span', 'nm', ctx.name(i), c);
    if (ctx.me === i) mk('span', 'you', 'You', c);
    return { c, sc: mk('span', 'sc', '2', c) };
  });
  const msg = mk('div', 'msg', '', root);
  const board = mk('div', 'board', null, root);
  const felt = mk('div', 'felt', null, board);
  const tools = cornerTools(root, ctx, [{ id: 'hints', label: 'Show moves', def: true }], () => { if (cur) onState(cur); });
  const cells = [], discs = new Map(), timers = [];
  let cur = null, R = null, lastN = -1, first = true, dead = false, legal = new Set();
  for (let i = 0; i < 64; i++) {
    const c = mk('div', 'rv-cell', null, felt); cells.push(c);
    c.addEventListener('click', () => {
      if (!cur || R || !ctx.isMine(cur.turn)) return;
      if (!legal.has(i)) { ctx.sfx('bad'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); return; }
      ctx.sfx('tap'); ctx.send({ i });
    });
  }
  for (const [x, y] of [[25, 25], [75, 25], [25, 75], [75, 75]]) { const d = mk('i', 'star', null, felt); d.style.left = x + '%'; d.style.top = y + '%'; }
  const later = (fn, ms) => { timers.push(setTimeout(() => { if (!dead) fn(); }, ms)); };
  function layout() {
    const side = ctx.size.h < 480 && ctx.size.w > ctx.size.h * 1.4;
    root.classList.toggle('side', side);
    const room = Math.max(200, side ? Math.min(ctx.size.w - 220, ctx.size.h - 12) : Math.min(ctx.size.w - 16, ctx.size.h - 100, 640));
    const frame = Math.max(7, Math.round(room * .03)), cell = Math.floor((room - 2 * frame) / 8);
    board.style.padding = frame + 'px';
    board.style.width = board.style.height = cell * 8 + 2 * frame + 'px';
  }
  const rot = o => 'rotateY(' + (o ? 180 : 0) + 'deg)';
  function mkDisc(i, o) {
    const sh = mk('div', 'sh', null, cells[i]);
    const d = mk('div', 'disc', null, cells[i]);
    mk('div', 'face f0', null, d); mk('div', 'face f1', null, d);
    d.style.transform = rot(o); d.dataset.o = o; d._sh = sh; discs.set(i, d);
    return d;
  }
  function onState(s) {
    cur = s;
    const animate = !first && s.n === lastN + 1;
    first = false; lastN = s.n;
    const R2 = G.result(s); R = R2;
    for (const [i, d] of Array.from(discs)) if (s.b[i] < 0) { d._sh.remove(); d.remove(); discs.delete(i); }
    const fl = new Set(animate ? s.fl : []);
    const li = animate ? s.last : -1;
    const lr = li >= 0 ? li >> 3 : 0, lc = li >= 0 ? li & 7 : 0;
    let flipSfx = 0;
    for (let i = 0; i < 64; i++) {
      const o = s.b[i]; if (o < 0) continue;
      let d = discs.get(i);
      if (!d) {
        d = mkDisc(i, o);
        if (animate && i === li && d.animate) {
          d.animate([{ transform: rot(o) + ' translateY(-30%) scale(1.5)', opacity: 0 }, { transform: rot(o) + ' translateY(0) scale(1)', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.3,.7,.4,1)' });
          d._sh.animate([{ opacity: 0, transform: 'scale(1.6)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 240 });
          ctx.sfx('place');
        }
      } else if (+d.dataset.o !== o) {
        const from = +d.dataset.o; d.dataset.o = o;
        if (fl.has(i) && d.animate) {
          const delay = 160 + Math.max(Math.abs((i >> 3) - lr), Math.abs((i & 7) - lc)) * 90;
          d.style.transform = rot(from);
          later(() => {
            d.style.transform = rot(o);
            d.animate([{ transform: rot(from) + ' translateZ(0) scale(1)' }, { transform: 'rotateY(' + (from ? 90 : 90) + 'deg) translateZ(30px) scale(1.25)', offset: .5 }, { transform: rot(o) + ' translateZ(0) scale(1)' }], { duration: 380, easing: 'ease-in-out' });
            ctx.sfx('flip');
          }, delay);
          flipSfx++;
        } else d.style.transform = rot(o);
      }
    }
    const [a, c] = count(s.b);
    chips[0].sc.textContent = a; chips[1].sc.textContent = c;
    cells.forEach((cl, i) => { cl.classList.toggle('last', i === s.last && s.n > 0); cl.classList.toggle('l1', i === s.last && s.b[i] === 1); });
    tools.state(s);
    // legal move hints
    legal = new Set();
    const mine = !R && ctx.isMine(s.turn);
    if (mine) for (const m of movesOf(s.b, s.turn)) legal.add(m.i);
    const hint = s.turn === 0 ? '#ffffff' : '#ffffff';
    cells.forEach((cl, i) => { const on = legal.has(i) && tools.v.hints; cl.classList.toggle('can', on); if (on) cl.style.setProperty('--hint', s.turn === 0 ? '#0b0c10' : hint); });
    chips.forEach((ch, i) => ch.c.classList.toggle('on', !R && s.turn === i));
    const side = ctx.me >= 0 ? '' : ' (' + (s.turn ? 'white' : 'black') + ')';
    if (R) msg.textContent = R.text;
    else if (s.pass >= 0) msg.textContent = (ctx.me === s.pass ? 'You have no move, so you pass' : ctx.name(s.pass) + ' has no move and passes') + (ctx.me === s.turn ? '. Go again' : '');
    else if (ctx.me >= 0) msg.textContent = s.turn === ctx.me ? 'Your turn' : ctx.name(s.turn) + "'s turn";
    else msg.textContent = ctx.name(s.turn) + "'s turn" + side;
    if (R && animate) later(() => ctx.sfx('good'), 900);
  }
  layout();
  ctx.onResize(() => { if (!dead) layout(); });
  ctx.onState(onState);
  return { destroy() { dead = true; timers.forEach(clearTimeout); root.remove(); } };
}

function cover() {
  let o = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>' +
    '<radialGradient id="bg" cx=".5" cy=".3" r=".9"><stop offset="0" stop-color="#1f8f57"/><stop offset="1" stop-color="#07301d"/></radialGradient>' +
    '<linearGradient id="wd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6b4a2b"/><stop offset="1" stop-color="#2a1a0c"/></linearGradient>' +
    '<radialGradient id="fl" cx=".5" cy=".3" r=".9"><stop offset="0" stop-color="#34b274"/><stop offset=".7" stop-color="#157243"/><stop offset="1" stop-color="#0d5330"/></radialGradient>' +
    '<radialGradient id="k" cx=".35" cy=".28" r=".85"><stop offset="0" stop-color="#6a7080"/><stop offset=".55" stop-color="#1b1d24"/><stop offset="1" stop-color="#030406"/></radialGradient>' +
    '<radialGradient id="w" cx=".35" cy=".28" r=".85"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#ebe7dc"/><stop offset="1" stop-color="#a5a094"/></radialGradient>' +
    '<filter id="bl"><feGaussianBlur stdDeviation="6"/></filter></defs>' +
    '<rect width="512" height="512" fill="url(#bg)"/>' +
    '<rect x="56" y="62" width="400" height="400" rx="26" fill="#000" opacity=".4" filter="url(#bl)"/>' +
    '<rect x="48" y="48" width="416" height="416" rx="26" fill="url(#wd)"/><rect x="48" y="48" width="416" height="416" rx="26" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="2"/>' +
    '<rect x="68" y="68" width="376" height="376" rx="10" fill="url(#fl)"/>' +
    '<rect x="68" y="68" width="376" height="376" rx="10" fill="none" stroke="rgba(0,0,0,.5)" stroke-width="3"/>';
  const u = 47;
  for (let i = 1; i < 8; i++) o += '<path d="M' + (68 + i * u) + ' 68V444M68 ' + (68 + i * u) + 'H444" stroke="rgba(0,0,0,.35)" stroke-width="1.6"/>';
  const pcs = [[3, 3, 'w'], [3, 4, 'k'], [4, 3, 'k'], [4, 4, 'w'], [2, 3, 'k'], [2, 4, 'k'], [3, 5, 'k'], [5, 4, 'w'], [3, 2, 'w'], [2, 2, 'w'], [4, 5, 'k'], [5, 3, 'k'], [4, 2, 'w'], [1, 4, 'w']];
  for (const [r, c, t] of pcs) {
    const x = 68 + c * u + u / 2, y = 68 + r * u + u / 2;
    o += '<circle cx="' + x + '" cy="' + (y + 3.5) + '" r="19" fill="#000" opacity=".45"/><circle cx="' + x + '" cy="' + y + '" r="19.5" fill="url(#' + t + ')"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="12" fill="none" stroke="' + (t === 'k' ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.14)') + '" stroke-width="1.5"/>';
  }
  for (const [r, c] of [[1, 3], [2, 5], [5, 5], [4, 6]]) o += '<circle cx="' + (68 + c * u + u / 2) + '" cy="' + (68 + r * u + u / 2) + '" r="7" fill="#fff" opacity=".4"/>';
  o += '<ellipse cx="256" cy="150" rx="150" ry="70" fill="#fff" opacity=".05"/></svg>';
  return o;
}

const G = {
  id: 'reversi', title: 'Reversi', tagline: 'Outflank and flip the board.',
  how: 'Place a disc so it traps a line of enemy discs between your new disc and another of yours. The trapped discs flip to your color. If you have no legal move you pass. The player with more discs at the end wins.',
  colors: ['#16a34a', '#064e2b'], kind: 'turn', cat: 'classic', players: { min: 2, max: 2 }, modes: ['ai', 'local', 'party'],
  options: [{ id: 'hints', label: 'Show the moves you can make', type: 'toggle', default: true }],
  cover, mount,
  init(players) {
    const b = Array(64).fill(-1);
    b[27] = 1; b[28] = 0; b[35] = 0; b[36] = 1;
    return { b, turn: 0, n: 0, last: -1, fl: [], pass: -1, over: false, nm: players.slice(0, 2).map(p => String(p.name || 'Player')) };
  },
  action(s, p, a) {
    if (!a || s.over || p !== s.turn) return null;
    const i = a.i;
    if (!Number.isInteger(i) || i < 0 || i > 63) return null;
    const f = flipsFor(s.b, i, p);
    if (!f) return null;
    s.b[i] = p; for (const x of f) s.b[x] = p;
    s.n++; s.last = i; s.fl = f; s.pass = -1;
    if (movesOf(s.b, 1 - p).length) s.turn = 1 - p;
    else if (movesOf(s.b, p).length) { s.pass = 1 - p; s.turn = p; }
    else s.over = true;
    return s;
  },
  ai(s, p, diff, budget) { return aiMove(s, p, diff == null ? 3 : diff, budget); },
  result(s) {
    if (!s.over) return null;
    const c = count(s.b);
    if (c[0] === c[1]) return { winner: null, draw: true, text: 'Draw, ' + c[0] + ' to ' + c[1], scores: c };
    const w = c[0] > c[1] ? 0 : 1;
    return { winner: w, draw: false, text: s.nm[w] + ' wins ' + c[w] + ' to ' + c[1 - w], scores: c };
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
  y: 'Discs on the board', x: 'Moves', colors: ['#64748b', '#f1f5f9'],
  sample: s => [0, 1].map(p => s.b.filter(v => v === p).length),
  watch: (s, prev, h) => { if (s.last >= 0 && s.b[s.last] >= 0 && s.fl) h.top('flip', s.b[s.last], s.fl.length); },
  stats: (s, r) => [['Moves', s.n], [r.my('biggest flip'), r.of('flip', r.who)], [r.my('corners'), [0, 7, 56, 63].filter(i => s.b[i] === r.who).length], ['Game time', r.time]]
});
})();
