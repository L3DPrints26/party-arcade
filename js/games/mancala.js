(function () {
'use strict';
/* pits: 0..5 side A, 6 store A, 7..12 side B, 13 store B. Sowing runs counter-clockwise (index +1), skipping the opponent's store. */

/* ---------------- rules ---------------- */
function sowMove(pits, p, k, capture) {
  const o0 = p * 7, store = o0 + 6, oppStore = (1 - p) * 7 + 6;
  let i = o0 + k, n = pits[i]; pits[i] = 0; const path = [];
  while (n > 0) { i = (i + 1) % 14; if (i === oppStore) continue; pits[i]++; path.push(i); n--; }
  const extra = i === store; let cap = null;
  if (!extra && capture && i >= o0 && i < o0 + 6 && pits[i] === 1) {
    const opp = 12 - i;
    if (pits[opp] > 0) { cap = { pit: i, opp, amt: pits[opp] + 1 }; pits[store] += pits[opp] + 1; pits[opp] = 0; pits[i] = 0; }
  }
  let a = 0, b = 0; for (let j = 0; j < 6; j++) { a += pits[j]; b += pits[7 + j]; }
  let sweep = null;
  if (a === 0 || b === 0) { sweep = [a, b]; pits[6] += a; pits[13] += b; for (let j = 0; j < 6; j++) { pits[j] = 0; pits[7 + j] = 0; } }
  return { path, extra, cap, sweep };
}

/* ---------------- AI ---------------- */
const EV = (pits, p) => {
  let mine = 0, theirs = 0; const o = 1 - p;
  for (let j = 0; j < 6; j++) { mine += pits[p * 7 + j]; theirs += pits[o * 7 + j]; }
  return (pits[p * 7 + 6] - pits[o * 7 + 6]) * 10 + (mine - theirs) * 0.6;
};
function order(pits, p, capture) {
  const out = [];
  for (let k = 0; k < 6; k++) {
    const n = pits[p * 7 + k]; if (!n) continue;
    let sc = 0; const dist = 6 - k;
    if (n === dist || (n - dist) % 13 === 0) sc = 100;
    else { const e = (k + n) % 13; if (capture && n < 13 && k + n < 6 && pits[p * 7 + k + n] === 0 && pits[12 - (p * 7 + k + n)] > 0) sc = 50 + pits[12 - (p * 7 + k + n)]; else if (k + n >= 6) sc = 5; }
    out.push([k, sc + k * 0.01]);
  }
  out.sort((a, b) => b[1] - a[1]);
  return out.map(x => x[0]);
}
let deadline = 0, timeUp = false, nodes = 0;
function negamax(pits, turn, me, depth, alpha, beta, capture) {
  // returns value from the point of view of `turn`
  if ((++nodes & 1023) === 0 && Date.now() > deadline) timeUp = true;
  if (timeUp) return 0;
  const ks = order(pits, turn, capture);
  if (!ks.length) return EV(pits, turn);
  if (depth === 0) return EV(pits, turn);
  let best = -Infinity;
  for (const k of ks) {
    const np = pits.slice(), r = sowMove(np, turn, k, capture);
    let v;
    if (r.sweep) { const d = (np[turn * 7 + 6] - np[(1 - turn) * 7 + 6]); v = d * 100; }
    else if (r.extra) v = negamax(np, turn, me, depth - 1, alpha, beta, capture);
    else v = -negamax(np, 1 - turn, me, depth - 1, -beta, -alpha, capture);
    if (timeUp) return 0;
    if (v > best) best = v; if (v > alpha) alpha = v; if (alpha >= beta) break;
  }
  return best;
}
function aiMove(s, p, diff, budget) {
  diff = diff || 3;
  const legal = []; for (let k = 0; k < 6; k++) if (s.pits[p * 7 + k] > 0) legal.push(k);
  if (!legal.length) return null;
  const rnd = () => legal[Math.floor(Math.random() * legal.length)];
  const cap = s.cap, pick = ks => ks[Math.floor(Math.random() * ks.length)];
  if (diff === 1) return { k: rnd() };
  if (diff === 2) {
    if (Math.random() < .55) return { k: rnd() };
    let best = -1, bk = []; for (const k of legal) { const np = s.pits.slice(), r = sowMove(np, p, k, cap); const g = np[p * 7 + 6] + (r.extra ? 3 : 0); if (g > best) { best = g; bk = [k]; } else if (g === best) bk.push(k); }
    return { k: pick(bk) };
  }
  const depth = [0, 0, 0, 3, 5, 14][diff], blunder = [0, 0, 0, .38, .13, 0][diff];
  if (Math.random() < blunder) return { k: rnd() };
  deadline = Date.now() + (budget || (diff === 5 ? 100 : 80)); nodes = 0;
  let ks = order(s.pits, p, cap), best = ks[0];
  const maxD = diff === 5 ? 14 : depth;
  for (let d = 1; d <= maxD; d++) {
    timeUp = false; let bk = null, bv = -Infinity, alpha = -Infinity;
    for (const k of ks) {
      const np = s.pits.slice(), r = sowMove(np, p, k, cap); let v;
      if (r.sweep) v = (np[p * 7 + 6] - np[(1 - p) * 7 + 6]) * 100;
      else if (r.extra) v = negamax(np, p, p, d - 1, alpha, Infinity, cap);
      else v = -negamax(np, 1 - p, p, d - 1, -Infinity, -alpha, cap);
      if (timeUp) break;
      v += Math.random() * .01;
      if (v > bv) { bv = v; bk = k; } if (v > alpha) alpha = v;
    }
    if (timeUp || bk == null) break;
    best = bk; ks = [bk].concat(ks.filter(x => x !== bk));
    if (Math.abs(bv) > 500) break;
  }
  return { k: best };
}

/* ---------------- UI ---------------- */
// Every stone is one object with a fixed color. It has a resting spot inside a pit and only moves when the rules move it.
const CSS = `
.g-mancala{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;width:100%;height:100%;padding:8px;box-sizing:border-box;user-select:none;-webkit-user-select:none;touch-action:manipulation;color:#f3ece2}
.g-mancala .mc-bar{display:flex;gap:8px;width:100%;max-width:460px;flex:none}
.g-mancala .mc-chip{flex:1;display:flex;align-items:center;gap:8px;min-width:0;padding:8px 12px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);opacity:.65;transition:opacity .2s ease}
.g-mancala .mc-chip.on{opacity:1;background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.35)}
.g-mancala .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;font-size:14px;flex:1}
.g-mancala .sc{font-variant-numeric:tabular-nums;font-weight:800;font-size:18px}
.g-mancala .you{font-size:10px;letter-spacing:.08em;text-transform:uppercase;padding:2px 6px;border-radius:6px;background:rgba(255,255,255,.16);flex:none}
.g-mancala .msg{font-size:15px;font-weight:600;min-height:22px;text-align:center;flex:none}
.g-mancala canvas{flex:none;touch-action:manipulation;box-shadow:0 12px 26px rgba(0,0,0,.5)}
@keyframes mxs{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
.g-mancala canvas.shake{animation:mxs .25s ease}
.g-mancala .mc-chip{border:3px solid var(--pc,transparent)}
.g-mancala .mc-chip.on{background:var(--pc);color:#12100c;box-shadow:0 0 18px var(--pc);opacity:1}
.g-mancala .mc-chip.on *{color:#12100c}
`;
if (typeof Arcade !== 'undefined' && Arcade.css) Arcade.css(CSS);
function mk(tag, cls, txt, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; }
const GLASS = ['#2dd4bf', '#f59e0b', '#f472b6', '#818cf8', '#a3e635', '#f87171'];
const UW = 960, UH = 420, SR = 12.5; // board units; SR = stone radius, the same everywhere

// Resting spots, as offsets from the pit center in board units.
const PIT_SPOTS = (() => {
  const base = [[-13, -12], [13, 12], [13, -12], [-13, 12], [0, -26], [0, 26], [-27, 0], [27, 0], [0, 0]];
  const top = [[0, -13], [0, 13], [-13, 0], [13, 0], [-22, -18], [22, 18], [22, -18], [-22, 18], [0, 0]];
  return base.concat(top.map(p => [p[0] + 2, p[1] - 3]), base.map(p => [p[0] * .7 - 3, p[1] * .7 - 5]), top.map(p => [p[0] * .6 + 3, p[1] * .6 - 7]));
})();
const STORE_SPOTS = (() => {
  const out = [];
  for (let layer = 0; layer < 4; layer++) {
    const rows = [];
    for (let r = -4; r <= 4; r++) rows.push(r);
    rows.sort((a, b) => Math.abs(a) - Math.abs(b) || a - b);
    for (const r of rows) {
      const cols = Math.abs(r) >= 4 ? [-12, 12] : [0, -25, 25];
      for (const c of cols) out.push([c * (layer ? .85 : 1) + layer * 2, r * 25 + (layer % 2 ? 11 : 0) - layer * 2]);
    }
  }
  return out;
})();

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
function mount(host, ctx) {
  const root = mk('div', 'g-mancala', null, host), bar = mk('div', 'mc-bar', null, root);
  const chips = [0, 1].map(i => { const c = mk('div', 'mc-chip', null, bar); mk('span', 'nm', ctx.name(i), c); if (ctx.me === i) mk('span', 'you', 'You', c); return { el: c, sc: mk('span', 'sc', '0', c) }; });
  const msg = mk('div', 'msg', '', root);
  const cv = mk('canvas', null, null, root), g = cv.getContext('2d');
  const persp = ctx.me >= 0 ? ctx.me : 0;
  const opts = ctx.opts || {};
  const tools = cornerTools(root, ctx, [{ id: 'speed', label: 'Sowing speed', def: 'normal', choices: [['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast']] }, { id: 'hints', label: 'Highlight your pits', def: true }], () => redraw());
  const SIDE = ['#2dd4bf', '#ffb020'];
  const stepMs = () => tools.v.speed === 'slow' ? 360 : tools.v.speed === 'fast' ? 130 : 230;
  let portrait = true, K = .6, CW = 0, CH = 0, dpr = 1, board = null, sprites = [], cur = null, lastN = -2, dead = false, busy = false, queue = [], hand = [], flash = [], hot = -1, raf = 0;
  const pits = Array.from({ length: 14 }, () => []), moving = new Set(), timers = new Set();
  let nextId = 0;
  const sfx = n => { try { ctx.sfx(n); } catch (e) {} };
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (!dead) fn(); }, ms); timers.add(t); };
  const isStore = i => i % 7 === 6;
  // board-unit position of a pit for this viewer (horizontal layout)
  function slot(idx) {
    const mine = (idx < 7 ? 0 : 1) === persp, i = idx % 7;
    if (i === 6) return { u: mine ? 900 : 60, v: UH / 2 };
    return { u: 60 + 120 * (mine ? i + 1 : 6 - i), v: mine ? 295 : 125 };
  }
  const toXY = (u, v) => portrait ? [v * K, (UW - u) * K] : [u * K, v * K];
  function spotPos(idx, spot) {
    const list = isStore(idx) ? STORE_SPOTS : PIT_SPOTS, o = list[spot % list.length], s = slot(idx);
    return { u: s.u + o[0], v: s.v + o[1] };
  }
  function freeSpot(idx) { const used = new Set(pits[idx].map(s => s.spot)); let k = 0; while (used.has(k)) k++; return k; }

  /* ---- drawing ---- */
  let drawQueued = false;
  function redraw() { if (!drawQueued && !dead) { drawQueued = true; raf = requestAnimationFrame(frame); } }
  function layout() {
    const w = ctx.size.w, h = ctx.size.h;
    portrait = h > w * 1.05;
    const availW = Math.min(w - 16, 760), availH = Math.max(180, h - 158);
    K = portrait ? Math.min(availW / UH, availH / UW) : Math.min(availW / UW, availH / UH);
    CW = Math.round((portrait ? UH : UW) * K); CH = Math.round((portrait ? UW : UH) * K);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(CW * dpr); cv.height = Math.round(CH * dpr); cv.style.width = CW + 'px'; cv.style.height = CH + 'px'; cv.style.borderRadius = 30 * K + 'px';
    makeBoard(); sprites = GLASS.map(makeStone); redraw();
  }
  function rr(q, x, y, w, h, r) { q.beginPath(); q.moveTo(x + r, y); q.arcTo(x + w, y, x + w, y + h, r); q.arcTo(x + w, y + h, x, y + h, r); q.arcTo(x, y + h, x, y, r); q.arcTo(x, y, x + w, y, r); q.closePath(); }
  function pitPath(q, idx, grow) {
    const s = slot(idx), p = toXY(s.u, s.v), e = grow || 0;
    q.beginPath();
    if (isStore(idx)) q.ellipse(p[0], p[1], ((portrait ? 160 : 50) + e) * K, ((portrait ? 50 : 160) + e) * K, 0, 0, 7);
    else q.arc(p[0], p[1], (50 + e) * K, 0, 7);
  }
  function makeBoard() {
    const o = document.createElement('canvas'); o.width = cv.width; o.height = cv.height; const q = o.getContext('2d'); q.scale(dpr, dpr);
    let gr = q.createLinearGradient(0, 0, CW, CH); gr.addColorStop(0, '#7a4a26'); gr.addColorStop(.5, '#6a3d1d'); gr.addColorStop(1, '#4e2b12');
    q.fillStyle = gr; q.fillRect(0, 0, CW, CH);
    let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 90; i++) {
      const long = portrait ? CH : CW, wide = portrait ? CW : CH, a0 = rnd() * wide, amp = 1 + rnd() * 3, f = .008 + rnd() * .02, ph = rnd() * 6;
      q.strokeStyle = rnd() < .55 ? 'rgba(30,12,2,' + (.06 + rnd() * .12) + ')' : 'rgba(255,200,130,' + (.04 + rnd() * .07) + ')'; q.lineWidth = .6 + rnd() * 1.8; q.beginPath();
      for (let t = 0; t <= long; t += 8) { const a = a0 + Math.sin(t * f + ph) * amp; if (portrait) (t ? q.lineTo(a, t) : q.moveTo(a, t)); else (t ? q.lineTo(t, a) : q.moveTo(t, a)); } q.stroke();
    }
    const inset = 14 * K; q.lineWidth = 3 * K;
    q.strokeStyle = 'rgba(255,215,160,.28)'; rr(q, inset + 1.5, inset + 1.5, CW - 2 * inset, CH - 2 * inset, 22 * K); q.stroke();
    q.strokeStyle = 'rgba(20,8,0,.6)'; rr(q, inset, inset, CW - 2 * inset, CH - 2 * inset, 22 * K); q.stroke();
    const a = toXY(180, UH / 2), b = toXY(720, UH / 2);
    q.strokeStyle = 'rgba(20,8,0,.45)'; q.lineWidth = 2.4 * K; q.beginPath(); q.moveTo(a[0], a[1]); q.lineTo(b[0], b[1]); q.stroke();
    for (let idx = 0; idx < 14; idx++) {
      const s = slot(idx), p = toXY(s.u, s.v);
      q.save(); q.translate(1.5, 2); pitPath(q, idx); q.fillStyle = 'rgba(255,200,140,.28)'; q.fill(); q.restore();
      const R = (isStore(idx) ? 160 : 50) * K, bg = q.createRadialGradient(p[0] - 14 * K, p[1] - 18 * K, 4 * K, p[0], p[1], R * 1.1);
      bg.addColorStop(0, '#5b3318'); bg.addColorStop(.6, '#3a1e0a'); bg.addColorStop(1, '#1d0d03');
      pitPath(q, idx); q.fillStyle = bg; q.fill(); q.lineWidth = 3 * K; q.strokeStyle = 'rgba(0,0,0,.65)'; q.stroke();
    }
    q.fillStyle = 'rgba(255,232,200,.9)'; q.font = '700 ' + Math.max(11, Math.round(21 * K)) + 'px system-ui,sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle';
    for (let side = 0; side < 2; side++) {
      const mine = side === persp, who = ctx.me >= 0 && mine ? 'YOUR SIDE' : (ctx.name(side) + "'s side").toUpperCase();
      const p = toXY(UW / 2, mine ? UH - 24 : 24);
      q.save(); q.translate(p[0], p[1]); if (portrait) q.rotate(mine ? -Math.PI / 2 : Math.PI / 2); q.fillText(who + (mine ? '  \u2192' : ''), 0, 0); q.restore();
    }
    board = o;
  }
  function makeStone(col) {
    const r = SR * K, pad = r * .6, size = (r + pad) * 2, o = document.createElement('canvas');
    o.width = o.height = Math.max(2, Math.ceil(size * dpr * 1.2)); const q = o.getContext('2d'); q.scale(o.width / size, o.width / size);
    const x = size / 2, y = size / 2;
    q.fillStyle = 'rgba(0,0,0,.4)'; q.beginPath(); q.ellipse(x + r * .15, y + r * .25, r * .95, r * .85, 0, 0, 7); q.fill();
    const gr = q.createRadialGradient(x - r * .3, y - r * .35, r * .1, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.8)'); gr.addColorStop(.28, col); gr.addColorStop(.84, col); gr.addColorStop(1, 'rgba(0,0,0,.55)');
    q.fillStyle = col; q.beginPath(); q.arc(x, y, r, 0, 7); q.fill(); q.fillStyle = gr; q.fill();
    q.fillStyle = 'rgba(255,255,255,.55)'; q.beginPath(); q.ellipse(x - r * .33, y - r * .4, r * .3, r * .17, -.7, 0, 7); q.fill();
    return { img: o, size };
  }
  function stoneAt(s, scale) {
    const sp = sprites[s.c], p = toXY(s.u, s.v), d = sp.size * scale;
    g.drawImage(sp.img, p[0] - d / 2, p[1] - d / 2 - (s.lift || 0) * K, d, d);
  }
  function pill(x, y, text, size) {
    g.font = '800 ' + size + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = Math.max(size * 1.7, g.measureText(text).width + size * .8), h = size * 1.4;
    g.fillStyle = 'rgba(15,6,0,.78)'; rr(g, x - w / 2, y - h / 2, w, h, h / 2); g.fill();
    g.fillStyle = '#ffe9cc'; g.fillText(text, x, y + .5);
  }
  function frame(now) {
    drawQueued = false;
    if (dead || !board) return;
    // advance stone motion
    for (const s of moving) {
      const m = s.m, t = Math.max(0, Math.min(1, (now - m.t0) / m.dur)), e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      s.u = m.fu + (m.tu - m.fu) * e; s.v = m.fv + (m.tv - m.fv) * e; s.lift = m.fl + (m.tl - m.fl) * e + Math.sin(t * Math.PI) * m.arc;
      if (t >= 1) { s.m = null; moving.delete(s); }
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(board, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const R = cur && cur.over;
    if (tools.v.hints && cur && !R && !busy && ctx.isMine(cur.turn)) {
      g.strokeStyle = '#ffe6b0'; g.lineWidth = Math.max(1.5, 3 * K);
      for (let k = 0; k < 6; k++) { const idx = cur.turn * 7 + k; if (!cur.pits[idx]) continue; pitPath(g, idx, 2); g.stroke(); if (hot === idx) { g.fillStyle = 'rgba(255,230,176,.2)'; g.fill(); } }
    }
    if (!busy && cur && cur.mv && !R) {
      // last move: where it started and where it ended, ringed in that player's color
      for (const idx of [cur.mv.p * 7 + cur.mv.k, cur.mv.path[cur.mv.path.length - 1]]) {
        g.strokeStyle = '#fff'; g.lineWidth = Math.max(5, 12 * K); pitPath(g, idx, 6); g.stroke();
        g.strokeStyle = SIDE[cur.mv.p]; g.lineWidth = Math.max(3, 8 * K); g.stroke();
      }
    }
    if (flash.length) { g.strokeStyle = '#ffe08a'; g.lineWidth = Math.max(2, 5 * K); for (const idx of flash) { pitPath(g, idx, 3); g.stroke(); } }
    for (let idx = 0; idx < 14; idx++) {
      const list = pits[idx].slice().sort((a, b) => a.spot - b.spot);
      for (const s of list) if (!s.m) stoneAt(s, 1);
    }
    for (const s of moving) if (hand.indexOf(s) < 0) stoneAt(s, 1.06);
    for (const s of hand) stoneAt(s, 1.15);
    // counts
    const small = Math.max(11, Math.round(19 * K));
    for (let idx = 0; idx < 14; idx++) {
      const s = slot(idx), p = toXY(s.u, s.v), n = String(pits[idx].filter(x => !x.m).length);
      if (isStore(idx)) { const q = toXY(s.u, s.v + 150); pill(q[0], q[1], n, Math.max(13, Math.round(26 * K))); }
      else {
        const mine = (idx < 7 ? 0 : 1) === persp;
        pill(p[0], p[1] + (portrait ? 57 : (mine ? 60 : -60)) * K, n, small);
      }
    }
    if (hand.length) { const s = hand[hand.length - 1], p = toXY(s.u, s.v); pill(p[0], p[1] - (s.lift || 0) * K - 34 * K - 4, String(hand.length), Math.max(12, Math.round(22 * K))); }
    if (moving.size) redraw();
  }

  /* ---- stone bookkeeping ---- */
  function addStone(idx, s) { s.pit = idx; s.spot = freeSpot(idx); pits[idx].push(s); return spotPos(idx, s.spot); }
  function build(counts) {
    moving.clear(); hand = []; flash = []; nextId = 0;
    for (let i = 0; i < 14; i++) pits[i] = [];
    for (let i = 0; i < 14; i++) for (let k = 0; k < counts[i]; k++) {
      const s = { id: nextId, c: (nextId * 5 + Math.floor(nextId / 6)) % GLASS.length, lift: 0, m: null }; nextId++;
      const p = addStone(i, s); s.u = p.u; s.v = p.v;
    }
  }
  function fly(s, to, dur, arc, lift, delay) {
    s.m = { fu: s.u, fv: s.v, fl: s.lift || 0, tu: to.u, tv: to.v, tl: lift || 0, t0: performance.now() + (delay || 0), dur, arc: arc || 0 };
    moving.add(s); redraw();
  }
  // offsets of the stones carried in the hand
  const HAND = [[0, 0], [-14, -6], [14, -4], [-6, 12], [10, 11], [0, -15], [-17, 9], [18, 10]];
  function carry(idx, dur, arc) {
    const c = slot(idx);
    hand.forEach((s, j) => { const o = HAND[(hand.length - 1 - j) % HAND.length]; fly(s, { u: c.u + o[0], v: c.v + o[1] }, dur, arc, 26); });
  }
  function playMove(s, speed, done) {
    const mv = s.mv, src = mv.p * 7 + mv.k;
    const T = Math.max(60, Math.min(stepMs(), stepMs() * 12 / mv.path.length) / speed);
    const settle = Math.max(80, T * .8);
    // pick up every stone of the chosen pit; the last one in the array is dropped last
    hand = pits[src].sort((a, b) => b.spot - a.spot); pits[src] = [];
    sfx('tap'); carry(src, 160 / speed, 0);
    let j = 0;
    const step = () => {
      const idx = mv.path[j];
      carry(idx, T, 12);
      later(() => {
        const st = hand.shift(), to = addStone(idx, st);
        fly(st, to, settle, 0, 0); sfx('tick'); j++;
        if (j < mv.path.length && hand.length) step(); else later(afterSow, settle + 90);
      }, T);
    };
    const sendTo = (list, store, delay) => {
      list.forEach((st, i) => { const to = addStone(store, st); fly(st, to, 420 / speed, 40, 0, delay + i * Math.min(60, 360 / list.length) / speed); });
      return list.length ? delay + 420 / speed + 360 / speed : delay;
    };
    const afterSow = () => {
      if (!mv.cap) return sweep();
      flash = [mv.cap.pit, mv.cap.opp]; sfx('pop'); redraw();
      later(() => {
        const store = mv.p * 7 + 6, list = pits[mv.cap.pit].concat(pits[mv.cap.opp]);
        pits[mv.cap.pit] = []; pits[mv.cap.opp] = []; flash = [store];
        const ms = sendTo(list, store, 0); sfx('good');
        later(() => { flash = []; redraw(); sweep(); }, ms);
      }, 420 / speed);
    };
    const sweep = () => {
      if (!mv.sweep) return finish();
      let ms = 0;
      for (let side = 0; side < 2; side++) {
        const list = [];
        for (let k = 0; k < 6; k++) { list.push(...pits[side * 7 + k]); pits[side * 7 + k] = []; }
        ms = Math.max(ms, sendTo(list, side * 7 + 6, 0));
      }
      sfx('whoosh'); later(finish, ms);
    };
    const finish = () => {
      hand = []; flash = [];
      // safety net: if the counts ever disagree with the rules state, rebuild
      if (pits.some((l, i) => l.length !== s.pits[i])) build(s.pits);
      redraw(); done();
    };
    later(step, 170 / speed);
  }
  function paint(s) {
    const R = G.result(s);
    chips.forEach((c, i) => { c.el.style.setProperty('--pc', SIDE[i]); c.el.classList.toggle('on', !R && s.turn === i); });
    tools.state(s);
    const again = !R && s.mv && s.mv.extra;
    if (R) msg.textContent = R.text;
    else if (ctx.me >= 0) msg.textContent = s.turn === ctx.me ? (again ? 'Go again' : 'Your turn') : ctx.name(s.turn) + (again ? ' gets another turn' : "'s turn");
    else msg.textContent = ctx.name(s.turn) + (again ? ' goes again' : "'s turn");
  }
  function scores() { chips.forEach((c, i) => { c.sc.textContent = String(pits[i * 7 + 6].length); }); }
  function process() {
    if (busy || dead || !queue.length) return;
    const s = queue.shift();
    if (!cur || !s.mv || s.n !== lastN + 1) { cur = s; lastN = s.n; build(s.pits); paint(s); scores(); redraw(); process(); return; }
    busy = true; cur = s; lastN = s.n; hot = -1;
    msg.textContent = (ctx.me === s.mv.p ? 'You are' : ctx.name(s.mv.p) + ' is') + ' sowing';
    playMove(s, queue.length ? 2 : 1, () => {
      busy = false; paint(s); scores(); redraw(); process();
    });
  }
  function pitAt(e) {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * (CW / r.width), y = (e.clientY - r.top) * (CH / r.height);
    for (let k = 0; k < 14; k++) { if (isStore(k)) continue; const s = slot(k), p = toXY(s.u, s.v); if (Math.hypot(x - p[0], y - p[1]) < 60 * K) return k; }
    return -1;
  }
  cv.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const k = pitAt(e); if (k !== hot) { hot = k; redraw(); } });
  cv.addEventListener('pointerleave', () => { if (hot >= 0) { hot = -1; redraw(); } });
  cv.addEventListener('pointerdown', e => {
    if (!cur || cur.over || busy || queue.length) return;
    const k = pitAt(e); if (k < 0) return;
    if (!ctx.isMine(cur.turn) || Math.floor(k / 7) !== cur.turn || !cur.pits[k]) { sfx('bad'); cv.classList.remove('shake'); void cv.offsetWidth; cv.classList.add('shake'); return; }
    ctx.send({ k: k % 7 });
  });
  layout();
  ctx.onResize(() => { if (!dead) layout(); });
  ctx.onState(s => { queue.push(JSON.parse(JSON.stringify(s))); process(); });
  // for tests: where each pit is on screen and which stones it holds
  root._mc = {
    pit: i => { const s = slot(i), p = toXY(s.u, s.v), r = cv.getBoundingClientRect(); return { x: r.left + p[0], y: r.top + p[1] }; },
    stones: () => pits.map(l => l.map(s => [s.id, s.c, s.spot, Math.round(s.u), Math.round(s.v)])),
    busy: () => busy || queue.length > 0 || moving.size > 0
  };
  return { destroy() { dead = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout); root.remove(); } };
}

function cover() {
  let o = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>' +
    '<radialGradient id="mc-bg" cx=".5" cy=".3" r=".95"><stop offset="0" stop-color="#0f5c4e"/><stop offset="1" stop-color="#04201b"/></radialGradient>' +
    '<linearGradient id="mc-wd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a5a30"/><stop offset=".5" stop-color="#6a3d1d"/><stop offset="1" stop-color="#47260f"/></linearGradient>' +
    '<radialGradient id="mc-bw" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#5b3318"/><stop offset=".7" stop-color="#2e1807"/><stop offset="1" stop-color="#150902"/></radialGradient>' +
    '<filter id="mc-bl"><feGaussianBlur stdDeviation="10"/></filter></defs>' +
    '<rect width="512" height="512" fill="url(#mc-bg)"/><ellipse cx="256" cy="440" rx="215" ry="26" fill="#000" opacity=".5" filter="url(#mc-bl)"/>' +
    '<rect x="26" y="130" width="460" height="260" rx="40" fill="url(#mc-wd)" stroke="rgba(255,220,170,.35)" stroke-width="3"/>';
  for (let i = 0; i < 9; i++) o += '<path d="M30 ' + (146 + i * 28) + ' q 110 ' + (i % 2 ? 6 : -6) + ' 226 0 t 226 0" fill="none" stroke="rgba(25,10,0,.18)" stroke-width="2.2"/>';
  o += '<rect x="42" y="146" width="428" height="228" rx="28" fill="none" stroke="rgba(25,10,0,.55)" stroke-width="3"/>';
  const col = ['#2dd4bf', '#f59e0b', '#f472b6', '#818cf8', '#38bdf8', '#a3e635', '#f87171'];
  const stone = (x, y, r, c) => '<ellipse cx="' + (x + 3) + '" cy="' + (y + 5) + '" rx="' + r + '" ry="' + (r * .9) + '" fill="#000" opacity=".4"/><circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/><circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="url(#gl)" opacity=".001"/><ellipse cx="' + (x - r * .33) + '" cy="' + (y - r * .4) + '" rx="' + (r * .32) + '" ry="' + (r * .18) + '" transform="rotate(-40 ' + (x - r * .33) + ' ' + (y - r * .4) + ')" fill="#fff" opacity=".8"/><circle cx="' + (x + r * .4) + '" cy="' + (y + r * .4) + '" r="' + (r * .1) + '" fill="#fff" opacity=".4"/><circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="2"/>';
  const pit = (x, y, r, n, ci) => {
    let s = '<circle cx="' + (x + 2) + '" cy="' + (y + 3) + '" r="' + (r + 2) + '" fill="rgba(255,210,150,.3)"/><circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="url(#mc-bw)" stroke="rgba(0,0,0,.6)" stroke-width="3"/>';
    for (let i = 0; i < n; i++) { const a = i * 2.4 + ci, d = i ? 15 * Math.sqrt(i) * .9 : 0; s += stone(x + Math.cos(a) * d, y + Math.sin(a) * d, 11, col[(ci + i * 3) % 7]); }
    return s;
  };
  for (let i = 0; i < 6; i++) { o += pit(122 + i * 54, 218, 26, [4, 3, 5, 0, 4, 2][i], i); o += pit(122 + i * 54, 302, 26, [4, 4, 1, 6, 4, 3][i], i + 2); }
  o += '<ellipse cx="82" cy="260" rx="26" ry="84" fill="url(#mc-bw)" stroke="rgba(0,0,0,.6)" stroke-width="3"/><ellipse cx="430" cy="260" rx="26" ry="84" fill="url(#mc-bw)" stroke="rgba(0,0,0,.6)" stroke-width="3"/>';
  for (let i = 0; i < 7; i++) o += stone(430 + (i % 2 ? 8 : -8), 206 + i * 17, 10, col[(i * 2) % 7]);
  for (let i = 0; i < 5; i++) o += stone(82 + (i % 2 ? 7 : -7), 230 + i * 17, 10, col[(i * 3 + 1) % 7]);
  return o + '</svg>';
}

const G = {
  id: 'mancala', title: 'Mancala', tagline: 'Sow the seeds. Take the lead.',
  how: 'Pick one of your pits and sow its stones one by one, counter-clockwise, into the next pits and your own store. End in your store to move again. End in an empty pit on your side to capture the stones across from it. The game ends when a side is empty. Most stones in the store wins.',
  colors: ['#a8662f', '#3a1e0a'], kind: 'turn', pace: 2600, anyFirst: true, cat: 'classic', players: { min: 2, max: 2 }, modes: ['ai', 'local', 'party'],
  options: [{ id: 'speed', label: 'Sowing speed', type: 'select', choices: [{ v: 'slow', label: 'Slow' }, { v: 'normal', label: 'Normal' }, { v: 'fast', label: 'Fast' }], default: 'normal' }, { id: 'hints', label: 'Highlight your pits', type: 'toggle', default: true }, 
    { id: 'seeds', label: 'Seeds per pit', hint: 'More seeds make longer, wilder turns.', type: 'select', choices: [{ v: 3, label: '3' }, { v: 4, label: '4' }, { v: 5, label: '5' }, { v: 6, label: '6' }], default: 4 },
    { id: 'capture', label: 'Capture rule', hint: 'Ending in your own empty pit takes the stones across from it.', type: 'toggle', default: true }
  ],
  cover, mount,
  init(players, opts) {
    const n = opts && +opts.seeds >= 3 && +opts.seeds <= 6 ? Math.round(+opts.seeds) : 4, pits = Array(14).fill(n); pits[6] = 0; pits[13] = 0;
    return { pits, turn: 0, n: 0, mv: null, over: false, seeds: n, cap: !opts || opts.capture !== false, nm: players.slice(0, 2).map(p => String(p.name || 'Player')) };
  },
  action(s, p, a) {
    if (!a || s.over || p !== s.turn) return null;
    const k = a.k;
    if (!Number.isInteger(k) || k < 0 || k > 5 || !s.pits[p * 7 + k]) return null;
    const r = sowMove(s.pits, p, k, s.cap);
    s.n++; s.mv = { p, k, path: r.path, extra: r.extra, cap: r.cap, sweep: r.sweep };
    if (r.sweep) { s.over = true; s.mv.extra = false; } else if (!r.extra) s.turn = 1 - p;
    return s;
  },
  ai(s, p, diff, budget) { return aiMove(s, p, diff == null ? 3 : diff, budget); },
  result(s) {
    if (!s.over) return null;
    const a = s.pits[6], b = s.pits[13];
    if (a === b) return { winner: null, draw: true, text: 'Tied ' + a + ' to ' + b, scores: [a, b] };
    const w = a > b ? 0 : 1;
    return { winner: w, draw: false, text: s.nm[w] + ' wins ' + Math.max(a, b) + ' to ' + Math.min(a, b), scores: [a, b] };
  },
  core: { sowMove }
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
  y: 'Seeds in the store', x: 'Moves',
  sample: s => [s.pits[6], s.pits[13]],
  watch: (s, prev, h) => { if (!s.mv || (prev && prev.n === s.n)) return; if (s.mv.cap) h.bump('cap', s.mv.p, s.mv.cap.amt); if (s.mv.extra) h.bump('extra', s.mv.p, 1); },
  stats: (s, r) => [['Moves', s.n], [r.my('seeds captured'), r.of('cap', r.who)], [r.my('extra turns'), r.of('extra', r.who)], ['Game time', r.time]]
});
})();
