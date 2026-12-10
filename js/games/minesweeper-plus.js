(function () {
'use strict';
/* ---------------- engine ---------------- */
function rng(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const SIZES = [[6, 6], [8, 8], [9, 9], [10, 10], [12, 12], [12, 16], [14, 16], [16, 16], [16, 20], [16, 24], [16, 27], [16, 30]];
const STAGE_NAMES = ['Warm up', 'Classic', 'Wraparound', 'Locked', 'Corner counts', 'Hex fields', 'Wide fields', 'Full grid', 'Long haul', 'Marathon', 'Deep field', 'Final field'];
function levelSpec(L) {
  const s = ((L - 1) / 10) | 0, k = (L - 1) % 10;
  let [rows, cols] = SIZES[s];
  const logic = L % 3 === 0 && (rows * cols <= 320 || L % 6 === 0);
  const hex = s >= 5 && L % 3 === 1;
  const wrap = s >= 2 && L % 4 === 1;
  const lives = !logic && ((s >= 1 && L % 5 === 2) || (s >= 8 && L % 7 === 0)) ? 3 : 0;
  const locks = s >= 3 && L % 4 === 2;
  const corners = s >= 4 && L % 5 === 3;
  if (hex && rows % 2) rows++;
  const cells = rows * cols;
  let dens = 0.115 + 0.085 * (s / 11) + 0.02 * (k / 9);
  if (hex) dens *= 0.78; if (wrap) dens *= 0.92; if (logic) dens *= 0.9;
  dens = Math.min(dens, 0.205);
  const mines = Math.max(4, Math.round(cells * dens));
  return { level: L, stage: s, rows, cols, mines, logic, hex, wrap, lives, locks: locks ? Math.round(cells * 0.06) : 0, corners, par: Math.round(cells * (logic ? 1.7 : 1.4)), seed: L * 7919 + 101 };
}
function buildAdj(spec) {
  const { rows, cols, hex, wrap } = spec, adj = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const d = hex ? (r & 1 ? [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, 1]] : [[0, -1], [0, 1], [-1, -1], [-1, 0], [1, -1], [1, 0]]) : [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
    const set = new Set();
    for (const [dr, dc] of d) {
      let rr = r + dr, cc = c + dc;
      if (wrap) { rr = (rr + rows) % rows; cc = (cc + cols) % cols; } else if (rr < 0 || rr >= rows || cc < 0 || cc >= cols) continue;
      const j = rr * cols + cc; if (j !== r * cols + c) set.add(j);
    }
    adj.push([...set]);
  }
  return adj;
}
// Deduce safe cells and mines. st: 0 unknown, 1 revealed, 2 known mine. nums: counts for revealed cells.
function deduce(adj, st, nums, maxComp) {
  const n = adj.length, safe = new Set(), mine = new Set();
  const cons = [];
  for (let i = 0; i < n; i++) if (st[i] === 1 && nums[i] > 0) {
    const U = []; let k = nums[i];
    for (const j of adj[i]) { if (st[j] === 0) U.push(j); else if (st[j] === 2) k--; }
    if (U.length) cons.push({ U, k });
  }
  for (const c of cons) { if (c.k === 0) c.U.forEach(j => safe.add(j)); else if (c.k === c.U.length) c.U.forEach(j => mine.add(j)); }
  if (safe.size || mine.size) return { safe: [...safe], mine: [...mine] };
  const by = new Map(); cons.forEach((c, ci) => c.U.forEach(j => { if (!by.has(j)) by.set(j, []); by.get(j).push(ci); }));
  for (let a = 0; a < cons.length; a++) {
    const A = cons[a], seen = new Set();
    for (const j of A.U) for (const b of by.get(j)) {
      if (b === a || seen.has(b)) continue; seen.add(b);
      const B = cons[b]; if (B.U.length <= A.U.length) continue;
      const as = new Set(A.U); if (!A.U.every(x => B.U.includes(x))) continue;
      const diff = B.U.filter(x => !as.has(x)), kd = B.k - A.k;
      if (kd === 0) diff.forEach(x => safe.add(x)); else if (kd === diff.length) diff.forEach(x => mine.add(x));
    }
  }
  if (safe.size || mine.size) return { safe: [...safe], mine: [...mine] };
  // frontier enumeration per connected component
  const par = new Map(); const find = x => { while (par.get(x) !== x) { par.set(x, par.get(par.get(x))); x = par.get(x); } return x; };
  for (const j of by.keys()) par.set(j, j);
  for (const c of cons) for (let i = 1; i < c.U.length; i++) par.set(find(c.U[i]), find(c.U[0]));
  const comps = new Map(); for (const j of by.keys()) { const r = find(j); if (!comps.has(r)) comps.set(r, []); comps.get(r).push(j); }
  for (const cells of comps.values()) {
    if (cells.length > (maxComp || 20)) continue;
    const idx = new Map(cells.map((c, i) => [c, i])), cc = cons.filter(c => idx.has(c.U[0])).map(c => ({ U: c.U.map(x => idx.get(x)), k: c.k }));
    const cellCons = cells.map(() => []); cc.forEach((c, ci) => c.U.forEach(x => cellCons[x].push(ci)));
    const cnt = cc.map(() => 0), rem = cc.map(c => c.U.length), val = new Int8Array(cells.length), canM = new Uint8Array(cells.length), canS = new Uint8Array(cells.length);
    let sols = 0;
    (function go(i) {
      if (i === cells.length) { sols++; for (let x = 0; x < cells.length; x++) (val[x] ? canM : canS)[x] = 1; return; }
      for (let v = 0; v <= 1; v++) {
        let ok = true; for (const ci of cellCons[i]) { cnt[ci] += v; rem[ci]--; }
        for (const ci of cellCons[i]) if (cnt[ci] > cc[ci].k || cnt[ci] + rem[ci] < cc[ci].k) { ok = false; break; }
        if (ok) { val[i] = v; go(i + 1); }
        for (const ci of cellCons[i]) { cnt[ci] -= v; rem[ci]++; }
      }
    })(0);
    if (!sols) continue;
    cells.forEach((c, i) => { if (!canM[i]) safe.add(c); else if (!canS[i]) mine.add(c); });
    if (safe.size || mine.size) break;
  }
  return { safe: [...safe], mine: [...mine] };
}
function countNums(adj, mines) { const nums = new Int8Array(adj.length); for (let i = 0; i < adj.length; i++) { let k = 0; for (const j of adj[i]) k += mines[j]; nums[i] = k; } return nums; }
// Plays the solver from the first click. Returns the unknown non-mine cells left (0 = solved without guessing).
function solveFrom(adj, mines, nums, first, maxComp) {
  const n = adj.length, st = new Uint8Array(n); let left = 0; for (let i = 0; i < n; i++) if (!mines[i]) left++;
  const open = i => { const stack = [i]; while (stack.length) { const x = stack.pop(); if (st[x] !== 0 || mines[x]) continue; st[x] = 1; left--; if (nums[x] === 0) for (const j of adj[x]) if (st[j] === 0) stack.push(j); } };
  open(first);
  for (let g = 0; g < 4000 && left > 0; g++) {
    const d = deduce(adj, st, nums, maxComp); if (!d.safe.length && !d.mine.length) break;
    d.mine.forEach(j => { st[j] = 2; }); d.safe.forEach(j => open(j));
  }
  return { left, st };
}
function placeMines(spec, adj, first, seed, tries) {
  const n = spec.rows * spec.cols, r = rng(seed), zone = new Uint8Array(n); zone[first] = 1; adj[first].forEach(j => zone[j] = 1);
  const cand = []; for (let i = 0; i < n; i++) if (!zone[i]) cand.push(i);
  const m = Math.min(spec.mines, cand.length - 1);
  const rand = () => { const mines = new Uint8Array(n), c = cand.slice(); for (let i = 0; i < m; i++) { const j = i + ((r() * (c.length - i)) | 0); [c[i], c[j]] = [c[j], c[i]]; mines[c[i]] = 1; } return mines; };
  let mines = rand();
  if (!spec.logic) return mines;
  let best = null, bestLeft = 1e9; const t0 = Date.now();
  for (let restart = 0; restart < 30 && !(!spec.level && best && Date.now() - t0 > 700); restart++) {
    if (restart) mines = rand();
    for (let it = 0; it < 260 && !(!spec.level && best && Date.now() - t0 > 700); it++) {
      const nums = countNums(adj, mines), res = solveFrom(adj, mines, nums, first, 18);
      if (res.left < bestLeft) { bestLeft = res.left; best = mines.slice(); }
      if (res.left === 0) return mines;
      // repair: swap a mine and a safe cell among cells still unknown
      const unk = []; for (let i = 0; i < n; i++) if (res.st[i] === 0 && !zone[i]) unk.push(i);
      const mi = unk.filter(i => mines[i]), si = unk.filter(i => !mines[i]);
      if (!mi.length || !si.length) break;
      const a = mi[(r() * mi.length) | 0], b = si[(r() * si.length) | 0];
      mines[a] = 0; mines[b] = 1;
      if (res.left > bestLeft + 12) mines = best.slice();
    }
  }
  spec.unsolved = true; // time or try limit hit: say so instead of promising no guessing
  return best;
}
function newGame(spec, seed) {
  const n = spec.rows * spec.cols, adj = buildAdj(spec), r = rng((seed || spec.seed) ^ 0x5bd1e995), locks = new Uint8Array(n);
  for (let k = 0; k < spec.locks; k++) locks[(r() * n) | 0] = 1;
  return { spec, adj, n, seed: seed || spec.seed, mines: null, nums: null, rev: new Uint8Array(n), flag: new Uint8Array(n), locks, lives: spec.lives || 1, lostLives: 0, left: 0, over: null, started: false, hit: new Uint8Array(n), moves: 0 };
}
function isLocked(g, i) { if (!g.locks[i]) return false; for (const j of g.adj[i]) if (g.rev[j]) return false; return true; }
function open(g, i, out) {
  const stack = [i]; let delay = 0;
  while (stack.length) {
    const x = stack.pop(); if (g.rev[x] || g.flag[x] || g.mines[x]) continue;
    g.rev[x] = 1; g.left--; out.push(x);
    if (g.nums[x] === 0) for (const j of g.adj[x]) if (!g.rev[j]) stack.push(j);
  }
}
function reveal(g, i) {
  const out = { opened: [], hit: -1 }; if (g.over || g.rev[i] || g.flag[i]) return out;
  if (!g.started) {
    let seed = g.seed * 31 + i * 17 + 5;
    g.mines = placeMines(g.spec, g.adj, i, seed, 0); g.nums = countNums(g.adj, g.mines); g.started = true;
    g.left = g.n - g.mines.reduce((a, b) => a + b, 0);
    g.locks[i] = 0; g.adj[i].forEach(j => g.locks[j] = 0);
  } else if (isLocked(g, i)) return out;
  g.moves++;
  if (g.mines[i]) {
    g.hit[i] = 1; g.rev[i] = 1; out.hit = i; g.lostLives++;
    if (g.lostLives >= g.lives) { g.over = 'lost'; return out; }
    g.rev[i] = 0; g.flag[i] = 1; g.hit[i] = 1; return out; // lives mode: mine is flagged for you
  }
  open(g, i, out.opened);
  if (g.left <= 0) g.over = 'won';
  return out;
}
function toggleFlag(g, i) { if (g.over || g.rev[i] || (g.hit[i] && g.flag[i]) || isLocked(g, i)) return false; g.flag[i] ^= 1; return true; }
function chord(g, i) {
  const out = { opened: [], hit: -1, ok: false }; if (g.over || !g.rev[i] || !g.nums[i]) return out;
  let f = 0; for (const j of g.adj[i]) f += g.flag[j]; if (f !== g.nums[i]) return out;
  out.ok = true;
  for (const j of g.adj[i]) if (!g.rev[j] && !g.flag[j] && !g.over) { const o = reveal(g, j); out.opened.push(...o.opened); if (o.hit >= 0) out.hit = o.hit; }
  return out;
}
function flagsLeft(g) { let f = 0; for (let i = 0; i < g.n; i++) f += g.flag[i]; return (g.mines ? g.mines.reduce((a, b) => a + b, 0) : g.spec.mines) - f; }
// One bot step using only public state. Returns true if progress was made.
function botStep(g) {
  const st = new Uint8Array(g.n); for (let i = 0; i < g.n; i++) st[i] = g.rev[i] ? 1 : (g.flag[i] && g.mines[i] ? 2 : 0);
  const d = deduce(g.adj, st, g.nums, 18); let did = false;
  for (const j of d.mine) if (!g.flag[j]) { g.flag[j] = 1; did = true; }
  for (const j of d.safe) if (!g.rev[j] && !g.over) { reveal(g, j); did = true; }
  return did;
}

const PRESETS = [{ id: 'beg', name: 'Beginner', rows: 9, cols: 9, mines: 10 }, { id: 'int', name: 'Intermediate', rows: 16, cols: 16, mines: 40 }, { id: 'exp', name: 'Expert', rows: 16, cols: 30, mines: 99 }, { id: 'cus', name: 'Custom', rows: 12, cols: 12, mines: 25 }];
function classicSpec(c, noGuess, seed) {
  const rows = Math.max(5, Math.min(30, c.rows | 0)), cols = Math.max(5, Math.min(30, c.cols | 0));
  const mines = Math.max(1, Math.min(Math.floor(rows * cols * 0.35), c.mines | 0));
  return { level: 0, preset: c.id, rows, cols, mines, logic: !!noGuess, hex: false, wrap: false, lives: 0, locks: 0, corners: false, par: 0, seed };
}

/* ---------------- UI: the classic gray board ---------------- */
const CSS = `
.g-minesweeper-plus{position:absolute;inset:0;display:flex;flex-direction:column;background:#c0c0c0;color:#000;font-family:var(--font);user-select:none;-webkit-user-select:none}
.g-minesweeper-plus button{font-family:inherit;cursor:pointer;background:#c0c0c0;color:#000;border:3px solid;border-color:#fff #7b7b7b #7b7b7b #fff;border-radius:0;font-weight:700}
.g-minesweeper-plus button:active,.g-minesweeper-plus button.on{border-color:#7b7b7b #fff #fff #7b7b7b;background:#b0b0b0}
.g-minesweeper-plus .ms-seg{display:flex;gap:4px;padding:6px 6px 0}.g-minesweeper-plus .ms-seg button{flex:1;min-height:38px;font-size:12.5px;padding:0 2px}
.g-minesweeper-plus .ms-row{display:flex;gap:6px;align-items:center;justify-content:center;flex-wrap:wrap;font-size:12.5px;padding:6px 6px 0}.g-minesweeper-plus .ms-row button{min-height:34px;padding:0 10px;font-size:12px}
.g-minesweeper-plus .ms-row input{width:52px;min-height:32px;border:2px solid;border-color:#7b7b7b #fff #fff #7b7b7b;background:#fff;color:#000;text-align:center;font:inherit;font-size:16px}
.g-minesweeper-plus .ms-hud{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:6px 6px 0;padding:5px 8px;border:3px solid;border-color:#7b7b7b #fff #fff #7b7b7b}
.g-minesweeper-plus .lcd{background:#000;color:#ff1f1f;font:700 28px/1 "Consolas","Courier New",monospace;padding:4px 6px;min-width:54px;text-align:right;letter-spacing:1px}
.g-minesweeper-plus .ms-hud button{min-height:40px;padding:0 18px;font-size:15px}
.g-minesweeper-plus .ms-msg{min-height:20px;text-align:center;font-size:13.5px;font-weight:700;padding:4px 8px 2px}
.g-minesweeper-plus .ms-stage{position:relative;flex:1;min-height:0;margin:0 6px;border:3px solid;border-color:#7b7b7b #fff #fff #7b7b7b;overflow:hidden;touch-action:none}
.g-minesweeper-plus canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.g-minesweeper-plus .ms-tools{display:flex;gap:6px;padding:6px 6px calc(8px + var(--bot))}.g-minesweeper-plus .ms-tools button{flex:1;min-height:46px;font-size:15px}.g-minesweeper-plus .ms-tools button.wide{flex:2.4}
`;
const NUMCOL = ['', '#0000ff', '#007b00', '#e00000', '#00007b', '#7b0000', '#007b7b', '#000000', '#6b6b6b'];

function mount(el, ctx) {
  const A = window.Arcade, save = ctx.save, O = ctx.opts || {};
  if (['beg', 'int', 'exp'].includes(O.board)) save.set('classic.preset', O.board);
  const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const root = mk('div', 'g-minesweeper-plus'); el.append(root);
  let g = null, how = null, timer = null, raf = 0, flagMode = false, time = 0;
  const view = { k: 1, ox: 0, oy: 0 }, anim = new Map(), S = 36; let W = 0, H = 0, dpr = 1, geo = null;

  const seg = mk('div', 'ms-seg'), custom = mk('div', 'ms-row'), row = mk('div', 'ms-row');
  const hud = mk('div', 'ms-hud'), lMines = mk('div', 'lcd'), bNew = mk('button', '', 'New game'), lTime = mk('div', 'lcd');
  const msg = mk('div', 'ms-msg'), stage = mk('div', 'ms-stage'), cv = mk('canvas'), tools = mk('div', 'ms-tools');
  hud.append(lMines, bNew, lTime); stage.append(cv); root.append(seg, custom, row, hud, msg, stage, tools);
  const preset = () => PRESETS.find(p => p.id === save.get('classic.preset', 'beg')) || PRESETS[0];
  const segB = PRESETS.map(p => { const b = mk('button', '', p.name); b.onclick = () => { ctx.sfx('tap'); save.set('classic.preset', p.id); start(); }; seg.append(b); return b; });
  const toggle = (key, label, dflt) => { const b = mk('button'); const paint = () => { b.textContent = label + ': ' + (save.get(key, dflt) ? 'on' : 'off'); }; b.onclick = () => { ctx.sfx('tap'); save.set(key, !save.get(key, dflt)); paint(); if (key === 'opt.noguess') start(); }; paint(); return b; };
  const bestEl = mk('span');
  row.append(bestEl);
  const fields = ['cols', 'rows', 'mines'].map(k => { const l = mk('label', '', k === 'cols' ? 'Wide ' : k === 'rows' ? 'Tall ' : 'Mines '), i = mk('input'); i.type = 'number'; i.inputMode = 'numeric'; i.min = k === 'mines' ? 1 : 5; i.max = k === 'mines' ? 315 : 30; l.append(i); custom.append(l); return [k, i]; });
  const apply = mk('button', '', 'Apply'); custom.append(apply);
  apply.onclick = () => { const c = { id: 'cus' }; fields.forEach(([k, i]) => { c[k] = Math.round(+i.value) || PRESETS[3][k]; }); const s = classicSpec(c, false, 1); save.set('classic.custom', { rows: s.rows, cols: s.cols, mines: s.mines }); ctx.sfx('tap'); start(); };
  function paintMenu() {
    const p = preset(), cus = Object.assign({}, PRESETS[3], save.get('classic.custom', null));
    segB.forEach((b, i) => b.classList.toggle('on', PRESETS[i].id === p.id));
    custom.style.display = p.id === 'cus' ? '' : 'none'; fields.forEach(([k, i]) => { i.value = cus[k]; });
    const t = save.get('classic.best', {})[p.id]; bestEl.textContent = p.id === 'cus' ? '' : 'Best: ' + (t ? Math.ceil(t) + ' s' : 'none');
  }
  const btn = (label, f, cls) => { const b = mk('button', cls, label); b.onclick = () => { ctx.sfx('tap'); f(); }; tools.append(b); return b; };
  const bFlag = btn('Tap opens', () => setFlag(!flagMode), 'wide');
  btn('−', () => zoomBy(1 / 1.3)); btn('+', () => zoomBy(1.3)); btn('Fit', () => fit()); btn('Help', () => { mkHow(); how.show(); });
  function setFlag(v) { flagMode = v; bFlag.classList.toggle('on', v); bFlag.textContent = v ? 'Tap flags' : 'Tap opens'; }
  bNew.onclick = () => { ctx.sfx('tap'); start(); };
  const mkHow = () => { if (!how) how = A.ui.howTo(root, { key: 'mines', title: 'How to play', steps: ['Open every square that has no mine. A number says how many mines touch that square. The first click is always safe.', 'Right click or press and hold to place a flag. The button at the bottom switches what a tap does.', 'When a number already has that many flags around it, tap the number to open the rest of its neighbors.', 'Drag to move around a big board and use + and - to zoom.'] }); };

  /* geometry */
  function hit(px, py) {
    const x = (px - view.ox) / view.k, y = (py - view.oy) / view.k, sp = g.spec;
    if (x < 0 || y < 0 || x >= geo.bw || y >= geo.bh) return -1;
    return ((y / S) | 0) * sp.cols + ((x / S) | 0);
  }
  function clampView() {
    const bw = geo.bw * view.k, bh = geo.bh * view.k, m = 6;
    view.ox = bw + 2 * m <= W ? (W - bw) / 2 : Math.min(m, Math.max(W - bw - m, view.ox));
    view.oy = bh + 2 * m <= H ? (H - bh) / 2 : Math.min(m, Math.max(H - bh - m, view.oy));
  }
  // fit the whole board, but never smaller than a square you can tap
  function fit() { if (!g || !W) return; view.k = Math.max(26 / S, Math.min((W - 8) / geo.bw, (H - 8) / geo.bh, 1.4)); view.ox = 6; view.oy = 6; clampView(); draw(); }
  function zoomBy(f, px, py) { px = px == null ? W / 2 : px; py = py == null ? H / 2 : py; const nk = Math.max(0.35, Math.min(3, view.k * f)), r = nk / view.k; view.ox = px - (px - view.ox) * r; view.oy = py - (py - view.oy) * r; view.k = nk; clampView(); draw(); }
  function resize() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; W = w; H = h; dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); if (g) { clampView(); draw(); } }
  ctx.onResize(() => { resize(); fit(); });

  /* drawing */
  const c = cv.getContext('2d');
  function poly(pts, col) { c.fillStyle = col; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); }
  function raised(x, y) {
    const e = S - 5;
    poly([[x, y], [x + S, y], [x + e, y + 5], [x + 5, y + 5], [x + 5, y + e], [x, y + S]], '#ffffff');
    poly([[x + S, y], [x + S, y + S], [x, y + S], [x + 5, y + e], [x + e, y + e], [x + e, y + 5]], '#7b7b7b');
    c.fillStyle = '#c0c0c0'; c.fillRect(x + 5, y + 5, S - 10, S - 10);
  }
  function sunk(x, y, fill) { c.fillStyle = fill || '#c0c0c0'; c.fillRect(x, y, S, S); c.fillStyle = '#808080'; c.fillRect(x, y, S, 1.5); c.fillRect(x, y, 1.5, S); }
  function drawFlag(x, y) { poly([[x + 2, y - 11], [x - 10, y - 5.5], [x + 2, y]], '#e00000'); c.fillStyle = '#000'; c.fillRect(x + 0.5, y - 11, 2.5, 19); c.fillRect(x - 5, y + 6, 13, 3); c.fillRect(x - 9, y + 9, 21, 3.5); }
  function drawMine(x, y) {
    c.strokeStyle = '#000'; c.lineWidth = 2.5;
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12); c.stroke(); }
    c.fillStyle = '#000'; c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillRect(x - 4.5, y - 4.5, 3.5, 3.5);
  }
  function draw() {
    if (!g || !W) return; const now = performance.now(); let busy = false;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    c.save(); c.translate(view.ox, view.oy); c.scale(view.k, view.k);
    for (let i = 0; i < g.n; i++) {
      const x = (i % g.spec.cols) * S, y = ((i / g.spec.cols) | 0) * S, cx = x + S / 2, cy = y + S / 2;
      const at = anim.get(i); let shown = g.rev[i];
      if (at !== undefined) { if (now < at) { busy = true; shown = 0; } else anim.delete(i); }
      const mine = g.mines && g.mines[i];
      if (shown && !mine) {
        sunk(x, y);
        const n = g.nums[i]; if (n) { c.fillStyle = NUMCOL[n]; c.font = '900 ' + (S * 0.66) + 'px "Arial Black",Arial,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, cx, cy + 2); }
      } else if (g.over === 'lost' && mine && !g.flag[i]) { sunk(x, y, g.hit[i] ? '#ff0000' : null); drawMine(cx, cy); }
      else if (g.over === 'lost' && !mine && g.flag[i]) {
        sunk(x, y); drawMine(cx, cy); c.strokeStyle = '#e00000'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(x + 6, y + 6); c.lineTo(x + S - 6, y + S - 6); c.moveTo(x + S - 6, y + 6); c.lineTo(x + 6, y + S - 6); c.stroke();
      } else { raised(x, y); if (g.flag[i]) drawFlag(cx, cy); }
    }
    c.restore();
    if (busy && !raf) raf = requestAnimationFrame(() => { raf = 0; draw(); });
  }

  /* counters and status */
  const pad = n => (n < 0 ? '-' + String(Math.min(99, -n)).padStart(2, '0') : String(Math.min(999, n)).padStart(3, '0'));
  function updHud() {
    if (!g) return;
    lMines.textContent = pad(flagsLeft(g)); lTime.textContent = pad(Math.ceil(time));
    msg.textContent = g.over === 'won' ? 'You win. Time: ' + Math.ceil(time) + ' s' : g.over === 'lost' ? 'Boom. You hit a mine.' : g.spec.unsolved ? 'This board may need a guess.' : !g.started ? 'Click any square to start' : '';
    msg.style.color = g.over === 'won' ? '#006400' : g.over === 'lost' ? '#b00000' : '#000';
  }
  /* input */
  const ptr = new Map(); let press = null, pinch = null, lpTimer = 0;
  const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  stage.addEventListener('contextmenu', e => e.preventDefault());
  stage.addEventListener('pointerdown', e => {
    if (!g) return; stage.setPointerCapture(e.pointerId); const [x, y] = pos(e); ptr.set(e.pointerId, [x, y]);
    if (ptr.size === 2) { clearTimeout(lpTimer); const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), k: view.k }; press = null; return; }
    press = { x, y, ox: view.ox, oy: view.oy, moved: false, long: false, btn: e.button, id: e.pointerId };
    if (O.hold !== false && e.button === 0) lpTimer = setTimeout(() => { if (press && !press.moved) { press.long = true; act(hit(press.x, press.y), true); } }, 420);
    if (e.button === 2) { press.long = true; act(hit(x, y), true); } else if (e.button === 1) { press.long = true; const i = hit(x, y); if (i >= 0) doChord(i); }
  });
  stage.addEventListener('pointermove', e => {
    if (!ptr.has(e.pointerId)) return; const [x, y] = pos(e); ptr.set(e.pointerId, [x, y]);
    if (pinch && ptr.size >= 2) { const [a, b] = [...ptr.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); zoomBy(pinch.k * d / pinch.d / view.k, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); return; }
    if (!press || e.pointerId !== press.id) return;
    if (!press.moved && Math.hypot(x - press.x, y - press.y) > 8) { press.moved = true; clearTimeout(lpTimer); }
    if (press.moved) { view.ox = press.ox + x - press.x; view.oy = press.oy + y - press.y; clampView(); draw(); }
  });
  const up = e => {
    clearTimeout(lpTimer); const had = ptr.delete(e.pointerId); if (ptr.size < 2) pinch = null;
    if (!had || !press || e.pointerId !== press.id) return; const p = press; press = null;
    if (p.moved || p.long || e.type === 'pointercancel' || p.btn > 0) return; const i = hit(p.x, p.y); if (i < 0) return;
    if (g.rev[i] && g.nums && g.nums[i]) doChord(i); else act(i, false);
  };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  stage.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = pos(e); zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12, x, y); }, { passive: false });
  function act(i, alt) {
    if (i < 0 || !g || g.over || g.rev[i]) return;
    if (flagMode !== alt) { if (toggleFlag(g, i)) { ctx.sfx('tap'); draw(); updHud(); } return; }
    if (g.flag[i]) return;
    after(reveal(g, i));
  }
  function doChord(i) { if (g.over) return; const o = chord(g, i); if (o.ok) after(o); }
  let trace = [0], clicks = 0, rep = null, repT = 0;
  const cleared = () => { let open = 0, safe = 0; for (let i = 0; i < g.n; i++) if (!g.mines[i]) { safe++; if (g.rev[i]) open++; } return safe ? Math.round(100 * open / safe) : 0; };
  function after(o) {
    const now = performance.now(); if (o.opened.length > 1) o.opened.forEach((j, k) => anim.set(j, now + Math.min(k, 100) * 3));
    if (o.hit < 0 && o.opened.length) ctx.sfx(o.opened.length > 6 ? 'pop' : 'tap');
    if (g.mines) { clicks++; trace.push(cleared()); }
    if (g.over) finish(g.over === 'won');
    draw(); updHud();
  }
  function closeRep() { clearTimeout(repT); if (rep) { rep.close(); rep = null; } }
  function finish(win) {
    clearInterval(timer); ctx.sfx(win ? 'win' : 'lose'); const sp = g.spec;
    if (win) {
      for (let i = 0; i < g.n; i++) if (g.mines[i]) g.flag[i] = 1; // the classic game flags the rest for you
      if (sp.preset !== 'cus') { const b = save.get('classic.best', {}); if (!b[sp.preset] || time < b[sp.preset]) { b[sp.preset] = Math.max(0.1, +time.toFixed(1)); save.set('classic.best', b); paintMenu(); } }
    }
    const secs = time.toFixed(1) + ' s', pct = cleared(), best = (save.get('classic.best', {}) || {})[sp.preset];
    repT = setTimeout(() => {
      rep = window.Arcade.ui.report(root, {
        title: win ? 'Field cleared' : 'You hit a mine', sub: preset().name + ', ' + sp.cols + ' by ' + sp.rows,
        yLabel: 'Safe squares opened (%)', xLabel: 'Clicks', series: [{ name: 'Cleared', color: win ? '#34d399' : '#f87171', data: trace.slice() }],
        stats: [['Time', secs], ['Cleared', pct + '%'], ['Clicks', clicks], ['Best time', best ? best + ' s' : 'None']],
        buttons: [{ label: 'New game', primary: true, onClick: start }, { label: 'View board', onClick: closeRep }]
      });
    }, win ? 700 : 1100);
  }
  function start() {
    closeRep(); trace = [0]; clicks = 0;
    const p = preset(), cs = p.id === 'cus' ? Object.assign({}, PRESETS[3], save.get('classic.custom', null), { id: 'cus' }) : p;
    let spec = classicSpec(cs, !!O.noguess, (Math.random() * 1e8) | 0 || 1);
    // wide boards stand upright on a phone
    if (spec.cols > spec.rows && window.innerHeight > window.innerWidth * 1.1) spec = Object.assign({}, spec, { rows: spec.cols, cols: spec.rows });
    g = newGame(spec); geo = { bw: spec.cols * S, bh: spec.rows * S }; anim.clear(); time = 0; setFlag(false);
    paintMenu(); updHud(); resize(); fit();
    clearInterval(timer); let last = Date.now();
    timer = setInterval(() => { const n = Date.now(); const dt = Math.min(1000, n - last); last = n; if (!g || !g.started || g.over || document.hidden) return; const was = Math.ceil(time); time += dt / 1000; if (Math.ceil(time) !== was) updHud(); }, 100);
  }
  start(); mkHow();
  const later = setTimeout(() => { resize(); fit(); }, 60);
  return { destroy() { closeRep(); clearTimeout(later); clearTimeout(lpTimer); clearInterval(timer); cancelAnimationFrame(raf); how && how.close(); root.remove(); } };
}

const SPEC = {
  id: 'minesweeper-plus', title: 'Minesweeper', tagline: 'Clear the field. Do not hit a mine.', cat: 'puzzle', kind: 'solo',
  how: 'Open every square that is not a mine. Numbers count the mines touching a square, and your first click is always safe. Play Beginner, Intermediate, Expert or a custom board.',
  colors: ['#808080', '#303030'], players: { min: 1, max: 1 }, modes: [],
  options: [
    { id: 'board', label: 'Board', hint: '9 x 9, 16 x 16 or 16 x 30. Custom sizes stay in the game.', type: 'select', choices: [{ v: 'beg', label: 'Small' }, { v: 'int', label: 'Medium' }, { v: 'exp', label: 'Large' }], default: 'beg' },
    { id: 'noguess', label: 'No guessing', hint: 'Every board can be solved by logic alone.', type: 'toggle', default: false },
    { id: 'hold', label: 'Hold to place a flag', hint: 'Press and hold a square to flag it.', type: 'toggle', default: true }
  ],
  cover() {
    const s = 64, o = 32; let t = '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#c0c0c0"/>';
    // digits drawn as strokes: covers carry no text
    const D = { 1: ['#0000ff', 'M26 24l9-8v32'], 2: ['#007b00', 'M22 24c0-12 21-12 21 0 0 9-21 16-21 24h22'], 3: ['#e00000', 'M22 17h20L30 30c18 0 17 19 2 19-5 0-9-2-11-5'] };
    const open = ['1110000', '0013000', '0012100', '0000210', '1000111', '2100000', '0000000'];
    for (let r = 0; r < 7; r++) for (let cl = 0; cl < 7; cl++) {
      const x = o + cl * s, y = o + r * s, n = +open[r][cl], flat = n || (r + cl > 7 && r > 3);
      if (flat) { t += `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="#c0c0c0" stroke="#808080" stroke-width="2"/>`; if (n) t += `<path transform="translate(${x} ${y})" d="${D[n][1]}" fill="none" stroke="${D[n][0]}" stroke-width="8" stroke-linejoin="round"/>`; }
      else t += `<path d="M${x} ${y}h${s}l-8 8h-${s - 16}v${s - 16}l-8 8z" fill="#fff"/><path d="M${x + s} ${y}v${s}h-${s}l8-8h${s - 16}v-${s - 16}z" fill="#7b7b7b"/>`;
    }
    const fx = o + 4 * s + 32, fy = o + s + 32, mx = o + 2 * s + 32, my = o + 5 * s + 32;
    t += `<path d="M${fx + 4} ${fy - 22}l-24 11 24 11z" fill="#e00000"/><path d="M${fx + 1} ${fy - 22}h5v36h-5zM${fx - 10} ${fy + 12}h26v6h-26zM${fx - 18} ${fy + 18}h42v7h-42z" fill="#000"/>`;
    t += `<path d="M${mx - 24} ${my}h48M${mx} ${my - 24}v48M${mx - 17} ${my - 17}l34 34M${mx + 17} ${my - 17}l-34 34" stroke="#000" stroke-width="5"/><circle cx="${mx}" cy="${my}" r="16" fill="#000"/><rect x="${mx - 9}" y="${my - 9}" width="7" height="7" fill="#fff"/>`;
    return t + '</svg>';
  },
  mount
};
SPEC.logic = { PRESETS, classicSpec, rng, levelSpec, buildAdj, deduce, countNums, solveFrom, placeMines, newGame, reveal, toggleFlag, chord, isLocked, botStep, flagsLeft, SIZES };
if (typeof document !== 'undefined') Arcade.css(CSS);
Arcade.register(SPEC);
})();
