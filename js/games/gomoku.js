(function () {
'use strict';
const SIZES = [9, 13, 15];
const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
let N, NN, WINS, BYCELL;
const TABLES = {};
// switch the module tables to a board size (every public entry point calls this with the state's size)
function setSize(n) {
  if (!TABLES[n]) {
    const wins = [], by = Array.from({ length: n * n }, () => []);
    DIRS.forEach(([dx, dy]) => {
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const ex = x + 4 * dx, ey = y + 4 * dy; if (ex < 0 || ex >= n || ey < 0 || ey >= n) continue;
        const w = [0, 1, 2, 3, 4].map(k => (y + k * dy) * n + x + k * dx), id = wins.length;
        wins.push(w); w.forEach(c => by[c].push(id));
      }
    });
    TABLES[n] = { wins, by };
  }
  N = n; NN = n * n; WINS = TABLES[n].wins; BYCELL = TABLES[n].by;
}
setSize(15);
const sizeOf = s => SIZES.indexOf(+s.size) >= 0 ? +s.size : 15;

/* ---------------- rules ---------------- */
function at(b, x, y) { return x < 0 || y < 0 || x >= N || y >= N ? 2 : b[y * N + x]; }
function runCells(b, c, p, dx, dy) {
  const x = c % N, y = (c / N) | 0, out = [c];
  for (let k = 1; at(b, x + k * dx, y + k * dy) === p; k++) out.push((y + k * dy) * N + x + k * dx);
  for (let k = 1; at(b, x - k * dx, y - k * dy) === p; k++) out.unshift((y - k * dy) * N + x - k * dx);
  return out;
}
// open three in direction d for black at c (stone at c already placed in b)
function liveThree(b, c, dx, dy) {
  const x = c % N, y = (c / N) | 0, line = [];
  for (let k = -5; k <= 5; k++) line.push(at(b, x + k * dx, y + k * dy));   // index 5 is c
  for (let j = 0; j < 11; j++) {
    if (line[j] !== -1) continue;
    line[j] = 0;
    for (let k = 0; k + 5 < 11; k++) {
      if (line[k] !== -1 || line[k + 5] !== -1) continue;
      if (line[k + 1] === 0 && line[k + 2] === 0 && line[k + 3] === 0 && line[k + 4] === 0 && k + 1 <= 5 && 5 <= k + 4) {
        if ((k > 0 && line[k - 1] === 0) || (k + 6 < 11 && line[k + 6] === 0)) continue;   // would be an overline, not an open four
        line[j] = -1; return true;
      }
    }
    line[j] = -1;
  }
  return false;
}
// Why black may not play c under the standard (Renju-lite) rules, or null.
function forbidden(b, c) {
  b[c] = 0; let res = null, threes = 0, over = false, five = false;
  for (const [dx, dy] of DIRS) {
    const n = runCells(b, c, 0, dx, dy).length;
    if (n === 5) five = true; else if (n > 5) over = true;
    if (n <= 3 && liveThree(b, c, dx, dy)) threes++;
  }
  b[c] = -1;
  if (five) return null;
  if (over) return 'overline';
  if (threes >= 2) return 'double three';
  return null;
}
function winRun(b, c, p, rule) {
  for (const [dx, dy] of DIRS) {
    const r = runCells(b, c, p, dx, dy);
    if (r.length === 5 || (r.length > 5 && !(rule === 'std' && p === 0))) return r;
  }
  return null;
}

/* ---------------- AI ---------------- */
const V = [0, 2, 14, 150, 1000, 1000000], DV = V.map((v, i) => i < 5 ? V[i + 1] - v : 0);
function aiMove(s, p, diff, budget) {
  diff = diff || 3;
  setSize(sizeOf(s));
  const rule = s.rule, nrm = Math.random;
  const bd = new Int8Array(NN).fill(-1), cB = new Int8Array(WINS.length), cW = new Int8Array(WINS.length), nb = new Int16Array(NN);
  let ev = 0, stones = 0;
  const wv = (cb, cw) => cb > 0 && cw === 0 ? V[cb] : cw > 0 && cb === 0 ? -V[cw] : 0;
  function place(c, q) {
    bd[c] = q; stones++;
    for (const w of BYCELL[c]) { const o = wv(cB[w], cW[w]); if (q === 0) cB[w]++; else cW[w]++; ev += wv(cB[w], cW[w]) - o; }
    const x = c % N, y = (c / N) | 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < N && Y < N) nb[Y * N + X]++; }
  }
  function undo(c, q) {
    bd[c] = -1; stones--;
    for (const w of BYCELL[c]) { const o = wv(cB[w], cW[w]); if (q === 0) cB[w]--; else cW[w]--; ev += wv(cB[w], cW[w]) - o; }
    const x = c % N, y = (c / N) | 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < N && Y < N) nb[Y * N + X]--; }
  }
  for (let c = 0; c < NN; c++) if (s.b[c] >= 0) place(c, s.b[c]);
  const opp = 1 - p;
  function cellScore(c, q) {
    let att = 0, def = 0;
    for (const w of BYCELL[c]) {
      const own = q === 0 ? cB[w] : cW[w], oth = q === 0 ? cW[w] : cB[w];
      if (oth === 0) att += DV[own]; if (own === 0) def += DV[oth];
    }
    return att + def * 0.9;
  }
  function cands(q, K, noise) {
    const out = [];
    for (let c = 0; c < NN; c++) if (bd[c] < 0 && nb[c] > 0) out.push([c, cellScore(c, q) * (noise ? 1 + (nrm() - .5) * noise : 1)]);
    out.sort((a, b) => b[1] - a[1]);
    return K ? out.slice(0, K) : out;
  }
  const bad = c => rule === 'std' && p === 0 && forbidden(bd, c);
  const empties = () => { const o = []; for (let c = 0; c < NN; c++) if (bd[c] < 0) o.push(c); return o; };
  const ok = c => !bad(c);
  const pickOk = list => { for (const c of list) if (ok(c)) return c; return null; };
  if (stones === 0) return { c: ((NN - 1) >> 1) + [0, 1, -1, N, -N][Math.floor(nrm() * (diff <= 2 ? 5 : 3))] };
  if (stones === 1 && diff >= 2) { const f = s.b.findIndex(v => v >= 0), o = [f + 1, f - 1, f + N, f - N, f + N + 1, f - N - 1].filter(c => c >= 0 && c < NN && bd[c] < 0); return { c: o[Math.floor(nrm() * o.length)] }; }
  const all = cands(p, 0, 0);
  const winNow = all.length && all[0][1] >= 990000 ? pickOk(all.filter(x => x[1] >= 990000).map(x => x[0])) : null;
  const sureBlock = [1, .5, .7, .85, .96, 1][diff];
  const blunder = [0, .5, .38, .22, .15, 0][diff];
  // immediate five for me
  if (winNow != null && (diff > 1 || nrm() < .7)) return { c: winNow };
  // five threat from the opponent
  const myBlock = cands(opp, 0, 0);
  const mustBlock = myBlock.length && myBlock[0][1] >= 990000 ? myBlock[0][0] : null;
  if (mustBlock != null && bd[mustBlock] < 0 && nrm() < sureBlock && ok(mustBlock)) return { c: mustBlock };
  const fallback = () => { const e = empties().filter(ok); return { c: e[Math.floor(nrm() * e.length)] }; };
  if (diff <= 3) {
    const noise = diff === 1 ? 2.4 : diff === 2 ? 1.6 : .45;
    if (diff === 1 && nrm() < .4) { const near = all.filter(x => ok(x[0])); return near.length ? { c: near[Math.floor(nrm() * near.length)][0] } : fallback(); }
    const list = cands(p, 0, noise).map(x => x[0]);
    if (nrm() < blunder) { const top = list.filter(ok).slice(0, 8); if (top.length) return { c: top[Math.floor(nrm() * top.length)] }; }
    const c = pickOk(list);
    return c == null ? fallback() : { c };
  }
  // levels 4 and 5: alpha-beta over scored candidates
  const limit = Date.now() + (budget || (diff === 5 ? 100 : 80)); let timeUp = false, nodes = 0;
  const KS = diff === 5 ? [1, 10, 8, 7, 6] : [1, 6, 5];
  function nm(depth, alpha, beta, q) {
    if ((++nodes & 127) === 0 && Date.now() > limit) timeUp = true;
    if (timeUp) return 0;
    const cs = cands(q, KS[Math.min(depth, KS.length - 1)], 0);
    if (!cs.length) return 0;
    if (cs[0][1] >= 990000) return 900000 + depth;
    if (depth === 0) return (q === 0 ? ev : -ev) + 5;
    let best = -Infinity;
    for (const [c] of cs) {
      place(c, q); const v = -nm(depth - 1, -beta, -alpha, 1 - q); undo(c, q);
      if (timeUp) return 0;
      if (v > best) best = v; if (v > alpha) alpha = v; if (alpha >= beta) break;
    }
    return best;
  }
  // victory by continuous fours
  const fours = (c, q) => { const out = new Set(); for (const w of BYCELL[c]) { const own = q === 0 ? cB[w] : cW[w], oth = q === 0 ? cW[w] : cB[w]; if (own === 4 && oth === 0) for (const k of WINS[w]) if (bd[k] < 0) out.add(k); } return out; };
  function hasFive(q) { for (let c = 0; c < NN; c++) if (bd[c] < 0 && nb[c] > 0) { for (const w of BYCELL[c]) { const own = q === 0 ? cB[w] : cW[w], oth = q === 0 ? cW[w] : cB[w]; if (own === 4 && oth === 0) return c; } } return -1; }
  function vcf(q, depth) {
    if (depth === 0 || Date.now() > limit) return -1;
    if (hasFive(q) >= 0) return hasFive(q);
    if (hasFive(1 - q) >= 0) return -1;
    const list = [];
    for (let c = 0; c < NN; c++) if (bd[c] < 0 && nb[c] > 0) { place(c, q); const f = fours(c, q); undo(c, q); if (f.size) list.push([c, f.size]); }
    list.sort((a, b) => b[1] - a[1]);
    for (const [c] of list) {
      place(c, q); const f = Array.from(fours(c, q)); let win = false;
      if (f.length >= 2) win = true;
      else if (f.length === 1) { place(f[0], 1 - q); win = hasFive(1 - q) < 0 && vcf(q, depth - 1) >= 0; undo(f[0], 1 - q); }
      undo(c, q);
      if (win) return c;
    }
    return -1;
  }
  if (diff === 5) {
    const v = vcf(p, 8); if (v >= 0 && ok(v)) return { c: v };
  }
  let list = cands(p, 12, 0).filter(x => ok(x[0]));
  if (!list.length) return fallback();
  if (diff === 4 && nrm() < blunder) return { c: list[Math.floor(nrm() * Math.min(4, list.length))][0] };
  if (diff === 5 && vcf(opp, 6) >= 0) {
    // the opponent has a forced win unless I break it: pick the best candidate after which they have none
    const wide = cands(p, 24, 0).filter(x => ok(x[0]));
    for (const [c] of wide) { place(c, p); const t = vcf(opp, 6) < 0; undo(c, p); if (t) { list = [[c, 0]].concat(list.filter(x => x[0] !== c)).slice(0, 1); break; } }
    if (list.length === 1) return { c: list[0][0] };
  }
  let best = list[0][0];
  const maxD = diff === 5 ? 8 : 2;
  for (let d = 2; d <= maxD; d += 2) {
    let bc = null, bv = -Infinity, alpha = -Infinity;
    for (const [c] of list) {
      place(c, p); const v = -nm(d - 1, -Infinity, -alpha, opp); undo(c, p);
      if (timeUp) break;
      const vv = v + nrm() * 2;
      if (vv > bv) { bv = vv; bc = c; } if (vv > alpha) alpha = vv;
    }
    if (timeUp || bc == null) break;
    best = bc; list = [[bc, 0]].concat(list.filter(x => x[0] !== bc));
    if (bv > 800000) break;
  }
  return { c: best };
}

/* ---------------- UI ---------------- */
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
const ART = 'img/sprites/gomoku/';
const STONE = [0, 1].map(p => { if (typeof Image === 'undefined') return null; const i = new Image(); i.src = ART + 'd' + p + '.png'; return i; });
// procedural textures: tiny inline SVGs, so there are no image files to load
function tex(w, h, body) { return 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '">' + body + '</svg>') + '")'; }
function grain(base, rgb, freq, strength, bias) {
  const f = '<filter id="n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="' + freq + '" numOctaves="3" seed="7" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 ' + rgb[0] + ' 0 0 0 0 ' + rgb[1] + ' 0 0 0 0 ' + rgb[2] + ' ' + strength + ' 0 0 0 ' + bias + '"/></filter>';
  return tex(320, 320, f + '<rect width="320" height="320" fill="' + base + '"/><rect width="320" height="320" filter="url(#n)"/>');
}
const MAT = 'radial-gradient(120% 90% at 50% 42%,#a2571f 0,#5e2a0e 55%,#240e03 100%)';
const CSS = `
.g-gomoku{position:relative;background:${MAT};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;width:100%;height:100%;padding:8px;box-sizing:border-box;user-select:none;-webkit-user-select:none;touch-action:manipulation;color:#f3ece2}
.g-gomoku .gm-bar{display:flex;gap:8px;width:100%;max-width:460px}
.g-gomoku .gm-chip{flex:1;display:flex;align-items:center;gap:8px;min-width:0;padding:7px 10px;border-radius:16px;background:rgba(0,0,0,.35);border:3px solid transparent;transition:transform .2s,background .2s}
.g-gomoku .gm-chip.on{background:#fff6e4;color:#241405;border-color:#ffd21f;transform:scale(1.04);box-shadow:0 0 18px rgba(255,200,40,.55)}
.g-gomoku .dot{width:30px;height:30px;flex:none;background-size:contain}
.g-gomoku .who{display:grid;min-width:0}.g-gomoku .cl{font-size:11px;font-weight:700;opacity:.75;text-transform:uppercase;letter-spacing:.06em}
.g-gomoku .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;font-size:14px}
.g-gomoku .you{font-size:10px;letter-spacing:.08em;text-transform:uppercase;padding:2px 6px;border-radius:6px;background:rgba(255,255,255,.16);flex:none}
.g-gomoku .msg{font-size:15px;font-weight:600;min-height:20px;text-align:center}
.g-gomoku .msg.warn{color:#ffb4a8}
.g-gomoku canvas{flex:none;border-radius:10px;box-shadow:inset 0 2px 0 #fff3,0 3px 0 #c88b34,0 8px 0 #a56a22,0 13px 0 #7a4a12,0 26px 36px rgba(0,0,0,.65);margin-bottom:10px;touch-action:manipulation}
@keyframes gmshake{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
.g-gomoku canvas.shake{animation:gmshake .25s ease}
/* short, wide screens (phone sideways): players and status on the left, board on the right */
.g-gomoku.side{display:grid;grid-template-columns:190px auto;grid-template-rows:1fr auto auto auto 1fr;justify-content:center;column-gap:12px;row-gap:6px;padding:4px}
.g-gomoku.side>.gm-bar{grid-column:1;grid-row:2;flex-direction:column;flex-wrap:nowrap}
.g-gomoku.side>.msg{grid-column:1;grid-row:3}
.g-gomoku.side>canvas{grid-column:2;grid-row:1/-1;align-self:center;margin:0;box-shadow:0 4px 0 #a56a22,0 8px 16px rgba(0,0,0,.5)}
`;
if (typeof Arcade !== 'undefined' && Arcade.css) Arcade.css(CSS);
function mk(tag, cls, txt, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; }

function mount(host, ctx) {
  const root = mk('div', 'g-gomoku', null, host), bar = mk('div', 'gm-bar', null, root);
  const chips = [0, 1].map(i => { const c = mk('div', 'gm-chip', null, bar), d = mk('span', 'dot', null, c), w = mk('span', 'who', null, c); d.style.backgroundImage = 'url(' + ART + 'd' + i + '.png)'; mk('span', 'nm', ctx.name(i), w); mk('span', 'cl', (i ? 'White' : 'Black') + (ctx.me === i && ctx.name(i) !== 'You' ? ' (you)' : ''), w); return c; });
  const msg = mk('div', 'msg', '', root);
  const cv = mk('canvas', null, null, root), g = cv.getContext('2d');
  const size = SIZES.indexOf(+(ctx.opts && ctx.opts.size)) >= 0 ? +ctx.opts.size : 15;
  const tools = cornerTools(root, ctx, [{ id: 'confirm', label: 'Tap twice to place', def: true }]);
  setSize(size);
  let S = 24, M = 22, W = 0, dpr = 1, cur = null, first = true, lastN = -1, dead = false, hover = -1, pending = -1, dropAt = {}, raf = 0, wood = null, winT = 0, warnT = 0, markT = 0;
  const sfx = n => { try { ctx.sfx(n); } catch (e) {} };
  function layout() {
    const side = ctx.size.h < 480 && ctx.size.w > ctx.size.h * 1.4;
    root.classList.toggle('side', side);
    const w = ctx.size.w, h = ctx.size.h, avail = Math.max(200, side ? Math.min(w - 220, h - 12) : Math.min(w - 12, h - 130, 620));
    setSize(size);
    M = Math.round(avail / (N + 2)); S = (avail - 2 * M) / (N - 1); W = Math.round(S * (N - 1) + 2 * M);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = W * dpr; cv.style.width = W + 'px'; cv.style.height = W + 'px';
    wood = null; redraw();
  }
  function makeWood() {
    const o = document.createElement('canvas'); o.width = W * dpr; o.height = W * dpr; const q = o.getContext('2d'); q.scale(dpr, dpr);
    let gr = q.createLinearGradient(0, 0, W, W); gr.addColorStop(0, '#ffd486'); gr.addColorStop(.5, '#efb255'); gr.addColorStop(1, '#d58f34'); q.fillStyle = gr; q.fillRect(0, 0, W, W);
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 90; i++) {
      const y0 = rnd() * W, amp = 1 + rnd() * 3, f = .01 + rnd() * .02, ph = rnd() * 6;
      q.strokeStyle = rnd() < .5 ? 'rgba(110,60,15,' + (.04 + rnd() * .09) + ')' : 'rgba(255,225,160,' + (.05 + rnd() * .08) + ')'; q.lineWidth = .6 + rnd() * 1.6;
      q.beginPath(); for (let x = 0; x <= W; x += 6) { const y = y0 + Math.sin(x * f + ph) * amp + (x / W) * (rnd() * .4); x ? q.lineTo(x, y) : q.moveTo(x, y); } q.stroke();
    }
    // grid
    q.strokeStyle = 'rgba(55,30,8,.85)'; q.lineWidth = Math.max(1, S * .045);
    q.beginPath(); for (let i = 0; i < N; i++) { q.moveTo(M + i * S, M); q.lineTo(M + i * S, M + (N - 1) * S); q.moveTo(M, M + i * S); q.lineTo(M + (N - 1) * S, M + i * S); } q.stroke();
    q.lineWidth = Math.max(2, S * .09); q.strokeRect(M, M, (N - 1) * S, (N - 1) * S);
    q.fillStyle = 'rgba(40,20,5,.9)'; const a = N === 9 ? 2 : 3, b = N - 1 - a, m = (N - 1) / 2;
    [[a, a], [a, b], [m, m], [b, a], [b, b]].forEach(([x, y]) => { q.beginPath(); q.arc(M + x * S, M + y * S, S * .13, 0, 7); q.fill(); });
    q.strokeStyle = 'rgba(80,45,10,.5)'; q.lineWidth = 4; q.strokeRect(2, 2, W - 4, W - 4);
    wood = o;
  }
  const px = c => M + (c % N) * S, py = c => M + ((c / N) | 0) * S;
  // rendered stones with a soft contact shadow; `lift` raises the stone while it drops in
  function stone(x, y, p, sc, a, lift) {
    const d = S * 1.02 * sc, up = lift || 0;
    g.globalAlpha = a * .4; g.fillStyle = '#3a1c02'; g.beginPath(); g.ellipse(x + S * (.08 + up * .3), y + S * (.12 + up * .5), S * .45, S * .42, 0, 0, 7); g.fill();
    g.globalAlpha = a;
    const im = STONE[p];
    if (im && im.complete && im.naturalWidth) g.drawImage(im, x - d / 2, y - up * S - d / 2, d, d);
    else { g.fillStyle = p ? '#f4f1ea' : '#15151a'; g.beginPath(); g.arc(x, y - up * S, d * .47, 0, 7); g.fill(); if (im) im.onload = redraw; }
    g.globalAlpha = 1;
  }
  function draw(now) {
    setSize(size);
    if (!wood) makeWood();
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.drawImage(wood, 0, 0, W, W);
    if (!cur) return;
    let anim = false;
    for (let c = 0; c < NN; c++) {
      const p = cur.b[c]; if (p < 0) continue;
      const t = dropAt[c] ? Math.min(1, (now - dropAt[c]) / 200) : 1; if (t < 1) anim = true;
      stone(px(c), py(c), p, 1 + .3 * (1 - t) * (1 - t), .4 + .6 * t, (1 - t * t) * 1.1);
    }
    // last move: a big ring in that player's color inside a gold halo, pulsing for a moment
    if (cur.last >= 0 && !cur.win) {
      const c = cur.last, age = now - markT, pulse = age < 2400 ? Math.abs(Math.sin(age / 200)) : 0, r = S * (.62 + .1 * pulse), w = Math.max(3, S * .13);
      g.lineWidth = w * 2.1; g.strokeStyle = '#ffd21f'; g.beginPath(); g.arc(px(c), py(c), r, 0, 7); g.stroke();
      g.lineWidth = w; g.strokeStyle = cur.b[c] ? '#fff' : '#111'; g.beginPath(); g.arc(px(c), py(c), r, 0, 7); g.stroke();
      if (age < 2400) anim = true;
    }
    if (cur.win) {
      const a = cur.win[0], b = cur.win[cur.win.length - 1], age = now - winT, k = age < 1200 ? .5 + .5 * Math.sin(age / 120) : 1;
      g.lineCap = 'round'; g.strokeStyle = '#d32f1e'; g.lineWidth = S * .16;
      g.beginPath(); g.moveTo(px(a), py(a)); g.lineTo(px(b), py(b)); g.stroke();
      cur.win.forEach(c => { g.lineWidth = 3; g.beginPath(); g.arc(px(c), py(c), S * (.46 + .08 * k), 0, 7); g.stroke(); });
      if (age < 1200) anim = true;
    }
    const sel = pending >= 0 ? pending : hover;
    if (sel >= 0 && !cur.over && cur.b[sel] < 0 && ctx.isMine(cur.turn)) {
      const bad = cur.rule === 'std' && cur.turn === 0 && forbidden(cur.b.slice(), sel);
      if (bad) { g.strokeStyle = '#ff5a4d'; g.lineWidth = 3; g.beginPath(); const x = px(sel), y = py(sel), r = S * .22; g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.stroke(); }
      else stone(px(sel), py(sel), cur.turn, 1, .5);
      if (pending >= 0) { g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.5; g.beginPath(); g.arc(px(sel), py(sel), S * .55, 0, 7); g.stroke(); }
    }
    if (anim) redraw();
  }
  // one animation frame only when something changed (nothing runs while idle)
  function redraw() { if (!raf && !dead) raf = requestAnimationFrame(now => { raf = 0; draw(now); }); }
  function paint(s) {
    const R = G.result(s);
    chips.forEach((c, i) => c.classList.toggle('on', !R && s.turn === i));
    msg.classList.remove('warn');
    if (R) msg.textContent = R.text;
    else msg.textContent = ctx.me === s.turn ? 'Your turn' : ctx.name(s.turn) + "'s turn";
    if (!R && tools.v.confirm && matchMedia('(pointer: coarse)').matches && s.n < 4 && ctx.isMine(s.turn)) msg.textContent += ': tap a spot twice';
  }
  function onState(s) {
    const animate = !first && s.n === lastN + 1;
    cur = s; first = false; lastN = s.n; pending = -1; markT = performance.now(); tools.state(s);
    if (animate && s.last >= 0) { dropAt[s.last] = performance.now(); sfx('place'); if (s.win) { winT = performance.now(); setTimeout(() => !dead && sfx('good'), 200); } }
    else { dropAt = {}; if (s.win) winT = performance.now(); }
    paint(s); redraw();
  }
  function nearest(e) {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * (W / r.width), y = (e.clientY - r.top) * (W / r.width);
    const cx = Math.round((x - M) / S), cy = Math.round((y - M) / S);
    if (cx < 0 || cy < 0 || cx >= N || cy >= N || Math.hypot(x - (M + cx * S), y - (M + cy * S)) > S * .75) return -1;
    return cy * N + cx;
  }
  function warn(t) { msg.textContent = t; msg.classList.add('warn'); cv.classList.remove('shake'); void cv.offsetWidth; cv.classList.add('shake'); sfx('bad'); clearTimeout(warnT); warnT = setTimeout(() => cur && !dead && paint(cur), 1600); }
  cv.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const c = nearest(e); if (c !== hover) { hover = c; redraw(); } });
  cv.addEventListener('pointerleave', () => { hover = -1; redraw(); });
  cv.addEventListener('pointerdown', e => {
    if (!cur || cur.over || !ctx.isMine(cur.turn)) return;
    const c = nearest(e); if (c < 0) return;
    if (cur.b[c] >= 0) { sfx('bad'); return; }
    const why = cur.rule === 'std' && cur.turn === 0 ? forbidden(cur.b.slice(), c) : null;
    if (tools.v.confirm && e.pointerType !== 'mouse' && pending !== c) { pending = c; hover = -1; redraw(); sfx('tap'); if (why) warn('Not allowed for black: ' + why); return; }
    if (why) { warn('Not allowed for black: ' + why); pending = -1; redraw(); return; }
    pending = -1; sfx('tap'); ctx.send({ c });
  });
  layout(); ctx.onResize(() => { if (!dead) layout(); }); ctx.onState(onState);
  return { destroy() { dead = true; cancelAnimationFrame(raf); clearTimeout(warnT); root.remove(); } };
}

function cover() {
  let o = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>' +
    '<radialGradient id="gm-bg" cx=".5" cy=".3" r=".95"><stop offset="0" stop-color="#6b4a22"/><stop offset="1" stop-color="#1d1208"/></radialGradient>' +
    '<linearGradient id="gm-wd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ecc07a"/><stop offset=".5" stop-color="#d49d50"/><stop offset="1" stop-color="#b3802f"/></linearGradient>' +
    '<radialGradient id="gm-bk" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#8b909b"/><stop offset=".3" stop-color="#34373e"/><stop offset="1" stop-color="#050507"/></radialGradient>' +
    '<radialGradient id="gm-wh" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#e5e7eb"/><stop offset="1" stop-color="#9ca3b0"/></radialGradient>' +
    '<filter id="gm-bl"><feGaussianBlur stdDeviation="9"/></filter><filter id="gm-gw" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="7"/></filter></defs>' +
    '<rect width="512" height="512" fill="url(#gm-bg)"/><ellipse cx="256" cy="470" rx="200" ry="20" fill="#000" opacity=".45" filter="url(#gm-bl)"/>' +
    '<rect x="44" y="52" width="424" height="404" rx="22" fill="url(#gm-wd)" stroke="rgba(255,235,190,.5)" stroke-width="3"/>';
  for (let i = 0; i < 14; i++) o += '<path d="M44 ' + (70 + i * 28) + ' q 100 ' + (i % 2 ? 5 : -5) + ' 212 0 t 212 0" fill="none" stroke="rgba(110,60,15,.14)" stroke-width="2"/>';
  const X = i => 84 + i * 56, Y = j => 92 + j * 52;
  for (let i = 0; i < 7; i++) { o += '<line x1="' + X(i) + '" y1="' + Y(0) + '" x2="' + X(i) + '" y2="' + Y(6) + '" stroke="#3a2008" stroke-width="2.5"/>'; o += '<line x1="' + X(0) + '" y1="' + Y(i) + '" x2="' + X(6) + '" y2="' + Y(i) + '" stroke="#3a2008" stroke-width="2.5"/>'; }
  o += '<line x1="' + X(0) + '" y1="' + Y(1) + '" x2="' + X(4) + '" y2="' + Y(5) + '" stroke="#ffd36a" stroke-width="16" stroke-linecap="round" opacity=".9" filter="url(#gm-gw)"/>';
  const bl = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]], wh = [[1, 1], [2, 1], [3, 2], [2, 4], [4, 3], [5, 4], [0, 3]];
  const st = (i, j, t, win) => '<ellipse cx="' + (X(i) + 4) + '" cy="' + (Y(j) + 8) + '" rx="23" ry="21" fill="#000" opacity=".4"/><circle cx="' + X(i) + '" cy="' + Y(j) + '" r="23" fill="url(#' + t + ')"/>' + (win ? '<circle cx="' + X(i) + '" cy="' + Y(j) + '" r="27" fill="none" stroke="#ffe08a" stroke-width="3"/>' : '');
  wh.forEach(a => o += st(a[0], a[1], 'gm-wh', false));
  bl.forEach(a => o += st(a[0], a[1], 'gm-bk', true));
  return o + '</svg>';
}

const G = {
  id: 'gomoku', title: 'Gomoku', tagline: 'Five in a row on a wooden board.',
  how: 'Take turns placing a stone on an intersection. Black moves first. The first player to line up five stones in a row, across, down or diagonally, wins. In Standard rules black may not make an overline or a double three.',
  colors: ['#d6a85a', '#3b2a14'], kind: 'turn', cat: 'classic', players: { min: 2, max: 2 }, modes: ['ai', 'local', 'party'],
  options: [{ id: 'confirm', label: 'Tap twice to place a stone', type: 'toggle', default: true }, { id: 'rules', label: 'Rules', hint: 'Standard stops black from making an overline or a double three.', type: 'select', choices: [{ v: 'free', label: 'Freestyle' }, { v: 'std', label: 'Standard (Renju-lite)' }], default: 'free' },
    { id: 'size', label: 'Board', hint: 'A smaller board has bigger targets on a phone.', type: 'select', choices: [{ v: 9, label: '9 x 9' }, { v: 13, label: '13 x 13' }, { v: 15, label: '15 x 15' }], default: 15 }],
  cover, mount,
  init(players, opts) {
    const size = SIZES.indexOf(+(opts && opts.size)) >= 0 ? +opts.size : 15;
    setSize(size);
    return { size, b: Array(NN).fill(-1), turn: 0, n: 0, last: -1, win: null, over: false, rule: opts && opts.rules === 'std' ? 'std' : 'free', nm: players.slice(0, 2).map(p => String(p.name || 'Player')) };
  },
  action(s, p, a) {
    if (!a || s.over || p !== s.turn) return null;
    const c = a.c;
    setSize(sizeOf(s));
    if (!Number.isInteger(c) || c < 0 || c >= NN || s.b[c] >= 0) return null;
    if (s.rule === 'std' && p === 0 && forbidden(s.b, c)) return null;
    s.b[c] = p; s.n++; s.last = c;
    const w = winRun(s.b, c, p, s.rule);
    if (w) { s.win = w; s.over = true; } else if (s.n === NN) s.over = true; else s.turn = 1 - p;
    return s;
  },
  ai(s, p, diff, budget) { return aiMove(s, p, diff == null ? 3 : diff, budget); },
  result(s) {
    if (s.win) { const w = s.b[s.win[0]]; return { winner: w, draw: false, text: s.nm[w] + ' wins with five in a row' }; }
    if (s.over) return { winner: null, draw: true, text: 'The board is full. Draw' };
    return null;
  },
  core: { forbidden, winRun, N: 15, setSize }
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
  y: 'Live lines of three or more', x: 'Stones placed', colors: ['#64748b', '#f1f5f9'],
  sample: s => openLines(s.b, s.size, s.size, 5, 3),
  stats: (s, r) => [['Stones placed', s.n], [r.my('stones'), s.b.filter(v => v === r.who).length], [r.my('most live lines'), Math.max(0, ...(r.data[r.who] || []))], ['Game time', r.time]]
});
})();
