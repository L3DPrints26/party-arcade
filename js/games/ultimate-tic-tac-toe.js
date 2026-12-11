(function () {
'use strict';
// Nested tic-tac-toe: nine small boards. Your cell position sends the opponent to the matching board.
const L8 = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const COL = ['#8fd3ff', '#ffa79c']; // blue and pink chalk
const WHERE = ['top left', 'top middle', 'top right', 'middle left', 'center', 'middle right', 'bottom left', 'bottom middle', 'bottom right'];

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
const SLATE = grain('#24382f', [.75, .82, .78], '.012 .02', .5, -.22), WOOD = grain('#8a5a30', [.2, .09, .02], '.006 .11', 2.4, -.75), WALL = grain('#26211f', [.4, .36, .32], '.5', .35, -.14);
const CSS = `
.g-ultimate-tic-tac-toe{background:${WALL};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;width:100%;height:100%;padding:8px;box-sizing:border-box;user-select:none;-webkit-user-select:none;touch-action:manipulation;color:#e8ecf8}
.g-ultimate-tic-tac-toe .ut-bar{display:flex;gap:8px;width:100%;max-width:440px}
.g-ultimate-tic-tac-toe .ut-chip{flex:1;display:flex;align-items:center;gap:8px;min-width:0;padding:8px 12px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);opacity:.65;transition:opacity .2s ease}
.g-ultimate-tic-tac-toe .ut-chip.on{opacity:1;background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.35)}
.g-ultimate-tic-tac-toe .mk{width:16px;height:16px;flex:none}
.g-ultimate-tic-tac-toe .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;font-size:14px}
.g-ultimate-tic-tac-toe .you{font-size:10px;letter-spacing:.08em;text-transform:uppercase;padding:2px 6px;border-radius:6px;background:rgba(255,255,255,.16);flex:none}
.g-ultimate-tic-tac-toe .msg{font-size:15px;font-weight:600;min-height:20px;text-align:center}
.g-ultimate-tic-tac-toe .mk{background:#24382f;border-radius:3px;padding:1px}
.g-ultimate-tic-tac-toe .frame{flex:none;padding:11px;border-radius:7px;background:${WOOD};box-shadow:inset 0 1px 0 rgba(255,225,190,.45),inset 0 -2px 0 rgba(0,0,0,.4),0 16px 30px rgba(0,0,0,.6)}
.g-ultimate-tic-tac-toe svg.bd{background:radial-gradient(110% 90% at 30% 25%,rgba(255,255,255,.08),rgba(0,0,0,.25)),${SLATE};box-shadow:0 0 0 2px #17110b,inset 0 3px 10px rgba(0,0,0,.6);display:block;touch-action:manipulation}
.g-ultimate-tic-tac-toe .draw{stroke-dasharray:1;stroke-dashoffset:0;animation:uttdraw .28s ease-out both}
.g-ultimate-tic-tac-toe .big{transform-box:fill-box;transform-origin:center;animation:uttbig .45s cubic-bezier(.2,1.4,.4,1) both}
.g-ultimate-tic-tac-toe .ut-hit{cursor:pointer}
@media (hover:hover){.g-ultimate-tic-tac-toe .ut-hit:hover{fill:rgba(255,255,255,.12)}}
@keyframes uttdraw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes uttbig{from{transform:scale(.3);opacity:0}to{transform:scale(1);opacity:1}}
@keyframes uttshake{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
.g-ultimate-tic-tac-toe .shake{animation:uttshake .25s ease}
/* short, wide screens (phone sideways): players and status on the left, board on the right */
.g-ultimate-tic-tac-toe.side{display:grid;grid-template-columns:190px auto;grid-template-rows:1fr auto auto auto 1fr;justify-content:center;column-gap:12px;row-gap:6px;padding:4px}
.g-ultimate-tic-tac-toe.side>.ut-bar{grid-column:1;grid-row:2;flex-direction:column;flex-wrap:nowrap}
.g-ultimate-tic-tac-toe.side>.msg{grid-column:1;grid-row:3}
.g-ultimate-tic-tac-toe.side>.rule{grid-column:1;grid-row:4;text-align:center}
.g-ultimate-tic-tac-toe.side>.frame{grid-column:2;grid-row:1/-1;align-self:center}
.g-ultimate-tic-tac-toe .ut-chip{border:3px solid transparent}
.g-ultimate-tic-tac-toe .ut-chip.on{border-color:var(--pc);background:rgba(255,255,255,.2);box-shadow:0 0 18px var(--pc);opacity:1}
.g-ultimate-tic-tac-toe .msg{font-weight:800;font-size:16px}
`;
if (typeof Arcade !== 'undefined' && Arcade.css) Arcade.css(CSS);

function mk(tag, cls, txt, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; }
function markSvg(p, cx, cy, r, w, cls, glow) {
  const c = COL[p];
  const shape = (width, extra) => p === 0
    ? '<path class="' + cls + '" pathLength="1" d="M' + (cx - r) + ' ' + (cy - r) + 'L' + (cx + r) + ' ' + (cy + r) + '" stroke="' + c + '" stroke-width="' + width + '" stroke-linecap="round" fill="none"' + extra + '/><path class="' + cls + '" pathLength="1" style="animation-delay:.1s" d="M' + (cx + r) + ' ' + (cy - r) + 'L' + (cx - r) + ' ' + (cy + r) + '" stroke="' + c + '" stroke-width="' + width + '" stroke-linecap="round" fill="none"' + extra + '/>'
    : '<circle class="' + cls + '" pathLength="1" cx="' + cx + '" cy="' + cy + '" r="' + r + '" stroke="' + c + '" stroke-width="' + width + '" fill="none" transform="rotate(-90 ' + cx + ' ' + cy + ')"' + extra + '/>';
  const dust = '<g transform="translate(' + w * .22 + ' ' + -w * .18 + ')" stroke-dasharray="none" opacity=".45">' + shape(w * .45, '') + '</g>';
  return '<g>' + (glow ? shape(w * 2.2, ' opacity=".2"') : '') + '<g opacity=".92">' + shape(w, '') + '</g>' + dust + '</g>';
}

function mount(host, ctx) {
  const root = mk('div', 'g-ultimate-tic-tac-toe', null, host);
  const bar = mk('div', 'ut-bar', null, root);
  const chips = [0, 1].map(i => {
    const c = mk('div', 'ut-chip', null, bar); c.style.setProperty('--c', COL[i]); c.style.setProperty('--pc', COL[i]);
    const m = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); m.setAttribute('class', 'mk'); m.setAttribute('viewBox', '0 0 16 16');
    m.innerHTML = markSvg(i, 8, 8, i ? 5.5 : 5, 2.4, 'x', false).replace(/class="x"/g, '');
    c.appendChild(m); mk('span', 'nm', ctx.name(i), c);
    if (ctx.me === i) mk('span', 'you', 'You', c);
    return c;
  });
  const msg = mk('div', 'msg', '', root);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'bd'); svg.setAttribute('viewBox', '0 0 330 330'); mk('div', 'frame', null, root).appendChild(svg);
  let cur = null, dead = false;
  const tools = cornerTools(root, ctx, [{ id: 'hints', label: 'Show open squares', def: true }], () => { if (cur) draw(cur); });
  function layout() {
    const side = ctx.size.h < 480 && ctx.size.w > ctx.size.h * 1.4;
    root.classList.toggle('side', side);
    const s = Math.max(220, side ? Math.min(ctx.size.w - 220, ctx.size.h - 8) : Math.min(ctx.size.w - 8, ctx.size.h - 100, 600));
    svg.style.width = svg.style.height = s - 22 + 'px';
  }
  const BX = bd => 9 + (bd % 3) * 106, BY = bd => 9 + ((bd / 3) | 0) * 106;
  function draw(s, prev) {
    const R = G.result(s), t = s.turn, mine = !R && ctx.isMine(t);
    const fresh = prev && s.n === prev.n + 1 ? s.last : -1;
    const newBoard = fresh >= 0 && s.w[(fresh / 9) | 0] >= 0 && prev.w[(fresh / 9) | 0] < 0 ? (fresh / 9) | 0 : -1;
    let o = '';
    // yellow highlighter on the board(s) you may play in
    for (let d = 0; d < 9; d++) if (!R && s.w[d] < 0 && (s.act === -1 || s.act === d)) o += '<rect x="' + (BX(d) + 2) + '" y="' + (BY(d) + 2) + '" width="96" height="96" rx="4" fill="#ffe875" fill-opacity=".1" stroke="#ffe875" stroke-opacity=".85" stroke-width="2" stroke-dasharray="13 2 7 2"/>';
    // the last mark played
    if (s.last >= 0) { const d = (s.last / 9) | 0, c = s.last % 9; o += '<rect x="' + (BX(d) + 9 + (c % 3) * 28) + '" y="' + (BY(d) + 9 + ((c / 3) | 0) * 28) + '" width="26" height="26" rx="7" fill="' + COL[s.b[s.last]] + '" fill-opacity=".45" stroke="' + COL[s.b[s.last]] + '" stroke-width="3"/>'; }
    // the big grid
    o += '<path d="M112 8V322M218 8V322M8 112H322M8 218H322" stroke="#eef2ea" stroke-opacity=".9" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M113.5 10V318M219 12V320M10 113.5H318M12 219H320" stroke="#eef2ea" stroke-opacity=".3" stroke-width="1.6" fill="none"/>';
    for (let d = 0; d < 9; d++) {
      const x = BX(d), y = BY(d), dec = s.w[d] >= 0;
      const act = !R && !dec && (s.act === -1 || s.act === d);
      o += '<g opacity="' + (dec ? .25 : 1) + '"><path d="M' + (x + 36) + ' ' + (y + 9) + 'V' + (y + 91) + 'M' + (x + 64) + ' ' + (y + 9) + 'V' + (y + 91) + 'M' + (x + 9) + ' ' + (y + 36) + 'H' + (x + 91) + 'M' + (x + 9) + ' ' + (y + 64) + 'H' + (x + 91) + '" stroke="#cfd8d0" stroke-opacity=".55" stroke-width="1.6" stroke-linecap="round"/>';
      for (let c = 0; c < 9; c++) {
        const v = s.b[d * 9 + c], cx = x + 22 + (c % 3) * 28, cy = y + 22 + ((c / 3) | 0) * 28;
        if (v >= 0) o += markSvg(v, cx, cy, v ? 7.5 : 7, 3.2, d * 9 + c === fresh ? 'draw' : '', false).replace(/class=""/g, '');
        else if (act && tools.v.hints) o += '<circle cx="' + cx + '" cy="' + cy + '" r="1.6" fill="#ffe875" opacity=".7"/>';
      }
      o += '</g>';
      if (s.w[d] === 0 || s.w[d] === 1) o += '<g class="' + (d === newBoard ? 'big' : '') + '">' + markSvg(s.w[d], x + 50, y + 50, s.w[d] ? 33 : 29, 9, '', false) + '</g>';
      else if (s.w[d] === 2) o += '<text x="' + (x + 50) + '" y="' + (y + 60) + '" text-anchor="middle" fill="#e6ece4" font-size="34" font-weight="700" font-family="system-ui,sans-serif">=</text>';
    }
    if (s.win) { const a = s.win[0], c = s.win[2]; o += '<line x1="' + (BX(a) + 50) + '" y1="' + (BY(a) + 50) + '" x2="' + (BX(c) + 50) + '" y2="' + (BY(c) + 50) + '" stroke="#fff3a6" stroke-width="7" stroke-linecap="round"/>'; }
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
    cur = s; draw(s, prev); tools.state(s);
    const R = G.result(s);
    chips.forEach((c, i) => c.classList.toggle('on', !R && s.turn === i));
    if (R) msg.textContent = R.text;
    else {
      const who = ctx.me >= 0 ? (s.turn === ctx.me ? 'Your turn' : ctx.name(s.turn) + "'s turn") : ctx.name(s.turn) + "'s turn";
      msg.textContent = who + (s.act < 0 ? ': any open board' : ': the ' + WHERE[s.act] + ' board');
    }
  }
  layout();
  ctx.onResize(() => { if (!dead) layout(); });
  ctx.onState(onState);
  return { destroy() { dead = true; root.remove(); } };
}

function cover() {
  let o = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#2f5d62"/><rect x="48" y="52" width="416" height="416" rx="8" fill="#000" opacity=".25"/><rect x="48" y="44" width="416" height="416" rx="8" fill="#f6f1e2"/>';
  const BX = d => 70 + (d % 3) * 128, BY = d => 66 + ((d / 3) | 0) * 128;
  o += '<rect x="' + (BX(2) + 4) + '" y="' + (BY(2) + 4) + '" width="108" height="108" fill="#ffe875"/><path d="M192 64V436M320 64V436M68 188H444M68 316H444" stroke="#23232b" stroke-width="7" stroke-linecap="round"/>';
  for (let d = 0; d < 9; d++) { const x = BX(d), y = BY(d); o += '<path d="M' + (x + 40) + ' ' + (y + 10) + 'v96M' + (x + 76) + ' ' + (y + 10) + 'v96M' + (x + 10) + ' ' + (y + 40) + 'h96M' + (x + 10) + ' ' + (y + 76) + 'h96" stroke="#99968a" stroke-width="2.5"/>'; }
  const X = (d, c, r, w) => markSvg(0, BX(d) + c, BY(d) + r, w, w / 2.4, '', false), O = (d, c, r, w) => markSvg(1, BX(d) + c, BY(d) + r, w, w / 2.4, '', false);
  o += X(0, 58, 58, 38) + O(4, 58, 58, 40) + X(8, 58, 58, 38) + X(1, 22, 22, 11) + O(1, 58, 58, 11) + O(3, 94, 22, 11) + X(5, 58, 22, 11) + X(2, 22, 94, 11) + O(7, 94, 94, 11) + X(6, 58, 58, 11);
  return o.replace(/class=""/g, '') + '</svg>';
}

const G = {
  id: 'ultimate-tic-tac-toe', title: 'Ultimate Tic-Tac-Toe', tagline: 'Nine boards. One move sends you there.',
  how: 'Win three small boards in a row to win the match. The cell you pick decides which small board your opponent must play next. If that board is already decided, they may play any open board.',
  colors: ['#22d3ee', '#0b1f3d'], kind: 'turn', anyFirst: true, cat: 'classic', players: { min: 2, max: 2 }, modes: ['ai', 'local', 'party'],
  options: [{ id: 'hints', label: 'Show which squares are open', type: 'toggle', default: true }, 
    { id: 'count', label: 'Count boards', hint: 'House rule: if nobody gets three in a row, more small boards wins. Off: it is a draw.', type: 'toggle', default: false }
  ],
  cover, mount,
  init(players, opts) {
    return { count: !!(opts && opts.count), b: Array(81).fill(-1), w: Array(9).fill(-1), act: -1, turn: 0, n: 0, last: -1, win: null, over: false, nm: players.slice(0, 2).map(p => String((p && p.name) || 'Player')), by: null };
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
  y: 'Small boards won', x: 'Moves',
  sample: s => [0, 1].map(p => s.w.filter(v => v === p).length),
  stats: (s, r) => [['Moves', s.n], [r.my('boards'), s.w.filter(v => v === r.who).length], ['Tied boards', s.w.filter(v => v === 2).length], ['Game time', r.time]]
});
})();
