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
function toggleFlag(g, i) { if (g.over || g.rev[i] || !g.started || (g.hit[i] && g.flag[i]) || isLocked(g, i)) return false; g.flag[i] ^= 1; return true; }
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

/* ---------------- UI ---------------- */
function fmt(t) { t = Math.max(0, t | 0); return ((t / 60) | 0) + ':' + String(t % 60).padStart(2, '0'); }
const CSS = `
.g-minesweeper-plus{position:absolute;inset:0;color:var(--text);font-family:var(--font);user-select:none;-webkit-user-select:none}
.g-minesweeper-plus .ms-map{position:absolute;inset:0}
.g-minesweeper-plus .ms-game{position:absolute;inset:0;display:none;flex-direction:column}
.g-minesweeper-plus.playing .ms-game{display:flex}.g-minesweeper-plus.playing .ms-map{display:none}
.g-minesweeper-plus .ms-hud{flex:none;display:flex;align-items:center;gap:8px;padding:8px 10px;justify-content:space-between}
.g-minesweeper-plus .ms-hud .grp{display:flex;align-items:center;gap:6px;font-variant-numeric:tabular-nums}
.g-minesweeper-plus .pill{display:flex;align-items:center;gap:6px;min-height:36px;padding:0 12px;border-radius:12px;background:var(--surface-2);border:1px solid var(--line);font-weight:750;font-size:15px}
.g-minesweeper-plus .pill small{color:var(--muted);font-weight:600;font-size:11px}
.g-minesweeper-plus .ms-stage{position:relative;flex:1;min-height:0;margin:0 8px;border-radius:18px;overflow:hidden;background:radial-gradient(600px 400px at 50% 0,#1c1230,#0b0a1c);border:1px solid var(--line-2);touch-action:none}
.g-minesweeper-plus canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.g-minesweeper-plus .cor{position:absolute;padding:3px 8px;border-radius:9px;background:rgba(8,6,20,.78);border:1px solid var(--line-2);font-size:12px;font-weight:800;font-variant-numeric:tabular-nums;pointer-events:none;color:#ffd1d9}
.g-minesweeper-plus .ms-tools{flex:none;display:flex;gap:6px;padding:8px 8px calc(10px + var(--bot))}
.g-minesweeper-plus .ms-tools .tl{flex:1;min-height:48px;display:flex;align-items:center;justify-content:center;gap:6px;border-radius:12px;background:var(--surface-2);border:1px solid var(--line);color:var(--text);font-size:13px;font-weight:700}
.g-minesweeper-plus .tl.on{background:var(--accent);color:var(--on-accent);border-color:transparent}
.g-minesweeper-plus .tl svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.g-minesweeper-plus .gem{width:14px;height:14px;background:linear-gradient(135deg,#ff9aa9,#e11d48);border-radius:4px;transform:rotate(45deg) scale(.8);box-shadow:0 0 8px rgba(225,29,72,.7)}.g-minesweeper-plus .gem.off{background:#2a2540;box-shadow:none}
.g-minesweeper-plus .ms-over{position:absolute;inset:0;z-index:15;display:grid;place-items:center;padding:20px;background:rgba(4,3,12,.82);animation:fade .25s var(--ease)}
.g-minesweeper-plus .ms-card{width:100%;max-width:360px;padding:26px 20px 20px;border-radius:26px;text-align:center;background:linear-gradient(180deg,color-mix(in srgb,var(--accent) 18%,var(--surface-2)),var(--surface));border:1px solid var(--line-2);box-shadow:0 30px 70px rgba(0,0,0,.5)}
.g-minesweeper-plus .ms-card h3{font-size:26px;font-weight:800;letter-spacing:-.03em;margin:0 0 4px}.g-minesweeper-plus .ms-card p{margin:0 0 12px;color:var(--muted);font-size:14px}
.g-minesweeper-plus .stars{display:flex;justify-content:center;gap:8px;margin:10px 0 14px}.g-minesweeper-plus .stars svg{width:46px;height:46px;fill:rgba(160,180,255,.2)}
.g-minesweeper-plus .stars svg.f{fill:var(--warn);filter:drop-shadow(0 0 8px rgba(255,200,87,.6));animation:msst .5s var(--ease) both;animation-delay:calc(var(--i)*.18s)}
@keyframes msst{0%{transform:scale(.2) rotate(-40deg);opacity:0}100%{transform:scale(1) rotate(0);opacity:1}}
.g-minesweeper-plus .stat{display:flex;justify-content:space-around;margin:0 0 16px;font-variant-numeric:tabular-nums}.g-minesweeper-plus .stat b{display:block;font-size:20px}.g-minesweeper-plus .stat small{color:var(--muted);font-size:12px}
.g-minesweeper-plus .ms-card .row{display:grid;gap:8px}
.g-minesweeper-plus .ms-hint{position:absolute;left:10px;right:10px;bottom:10px;padding:8px 12px;border-radius:12px;background:rgba(8,6,20,.82);border:1px solid var(--line-2);font-size:12.5px;color:#d6dcf6;pointer-events:none;text-align:center}
.g-minesweeper-plus .ms-banner{flex:none;margin:0 14px;padding:10px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;border-radius:14px;background:var(--surface-2);border:1px solid var(--line-2);z-index:2;position:relative}
.g-minesweeper-plus .ms-banner small{color:var(--muted)}
.g-minesweeper-plus .ms-classic{flex:none;display:flex;flex-direction:column;gap:6px;padding:8px 8px 0}.g-minesweeper-plus .ms-classic .seg button{padding:0 2px;font-size:12.5px;min-height:40px}
.g-minesweeper-plus .ms-row{display:flex;gap:6px;align-items:center;justify-content:center;flex-wrap:wrap;font-size:12.5px;color:var(--muted)}.g-minesweeper-plus .ms-row .btn{min-height:36px;padding:0 10px;font-size:12.5px}
.g-minesweeper-plus .ms-row input{width:56px;min-height:36px;border-radius:10px;border:1px solid var(--line-2);background:var(--surface-2);color:var(--text);text-align:center;font:inherit;font-size:16px}
.g-minesweeper-plus .ms-back{margin:8px 14px 0;flex:none}.g-minesweeper-plus .ms-map{display:flex;flex-direction:column}.g-minesweeper-plus .ms-host{position:relative;flex:1;min-height:0}
`;
const STAR = '<svg viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2 6.3 20.3l1.2-6.4L2.8 9.5l6.4-.8z"/></svg>';
const IC = { flag: '<path d="M6 21V4"/><path d="M6 5h11l-2.5 4 2.5 4H6"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', redo: '<path d="M4 4v6h6"/><path d="M5.5 15a8 8 0 100-6"/>', help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-1 .7-1.5 1.2-1.5 2.5M12 17.5h.01"/>' };
const svg = k => '<svg viewBox="0 0 24 24">' + IC[k] + '</svg>';
const NUMCOL = ['', '#60a5fa', '#4ade80', '#f87171', '#a78bfa', '#fb923c', '#22d3ee', '#e5e7eb', '#f472b6'];

function mount(el, ctx) {
  const A = window.Arcade, save = ctx.save;
  const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const root = mk('div', 'g-minesweeper-plus'); el.append(root);
  const map = mk('div', 'ms-map'), game = mk('div', 'ms-game'); root.append(map, game);
  let ls = null, g = null, how = null, alive = true, timer = null, raf = 0, flagMode = false, time = 0, started = false;
  const view = { k: 1, ox: 0, oy: 0 }, anim = new Map(); let W = 0, H = 0, dpr = 1, S = 36, geo = null;
  const toClassic = mk('button', 'btn primary sm ms-back', 'Back to classic game'), lsHost = mk('div', 'ms-host'); map.append(toClassic, lsHost);
  ls = A.ui.levelSelect(lsHost, { count: 120, save, cols: 5, title: 'Challenges', onPick: l => start(l) });
  toClassic.onclick = () => startClassic();

  const hud = mk('div', 'ms-hud'), stage = mk('div', 'ms-stage'), cv = mk('canvas'), tools = mk('div', 'ms-tools');
  const bBack = mk('button', 'btn ghost sm', 'Challenges'), pMines = mk('div', 'pill'), pTime = mk('div', 'pill'), pLives = mk('div', 'pill');
  const grpL = mk('div', 'grp'), grpR = mk('div', 'grp'); grpL.append(bBack, pMines); grpR.append(pLives, pTime); hud.append(grpL, grpR);
  const hintEl = mk('div', 'ms-hint'); stage.append(cv, hintEl);
  const classicBar = mk('div', 'ms-classic'), seg = mk('div', 'seg'), row = mk('div', 'ms-row'), custom = mk('div', 'ms-row');
  const preset = () => PRESETS.find(p => p.id === save.get('classic.preset', 'beg')) || PRESETS[0];
  const segB = PRESETS.map(p => { const b = mk('button', '', p.name); b.onclick = () => { ctx.sfx('tap'); save.set('classic.preset', p.id); startClassic(); }; seg.append(b); return b; });
  const toggle = (key, label, dflt) => { const b = mk('button', 'btn ghost'); const paintT = () => { b.textContent = label + ': ' + (save.get(key, dflt) ? 'on' : 'off'); }; b.onclick = () => { ctx.sfx('tap'); save.set(key, !save.get(key, dflt)); paintT(); if (key === 'opt.noguess') startClassic(); }; paintT(); return b; };
  const bestEl = mk('span');
  row.append(toggle('opt.noguess', 'No guessing', false), toggle('opt.hold', 'Hold to flag', true), bestEl);
  const fields = ['cols', 'rows', 'mines'].map(k => { const l = mk('label', '', k === 'cols' ? 'Wide ' : k === 'rows' ? 'Tall ' : 'Mines '), i = mk('input'); i.type = 'number'; i.inputMode = 'numeric'; i.min = k === 'mines' ? 1 : 5; i.max = k === 'mines' ? 315 : 30; l.append(i); custom.append(l); return [k, i]; });
  const apply = mk('button', 'btn primary', 'Apply'); custom.append(apply);
  apply.onclick = () => { const c = { id: 'cus' }; fields.forEach(([k, i]) => { c[k] = Math.round(+i.value) || PRESETS[3][k]; }); const s = classicSpec(c, false, 1); save.set('classic.custom', { rows: s.rows, cols: s.cols, mines: s.mines }); ctx.sfx('tap'); startClassic(); };
  classicBar.append(seg, custom, row); game.append(hud, classicBar, stage, tools);
  function paintClassic() {
    const p = preset(), cus = Object.assign({}, PRESETS[3], save.get('classic.custom', null));
    segB.forEach((b, i) => b.classList.toggle('on', PRESETS[i].id === p.id));
    custom.style.display = p.id === 'cus' ? '' : 'none'; fields.forEach(([k, i]) => { i.value = cus[k]; });
    const t = save.get('classic.best', {})[p.id]; bestEl.textContent = p.id === 'cus' ? '' : 'Best ' + (t ? fmt(t) : '--');
  }
  const ctx2 = cv.getContext('2d'), corEls = [0, 1, 2, 3].map(() => mk('div', 'cor')); corEls.forEach(e => stage.append(e));
  const btn = (k, label, f) => { const b = mk('button', 'tl'); b.innerHTML = svg(k) + (label ? '<span>' + label + '</span>' : ''); b.onclick = () => { ctx.sfx('tap'); f(); }; tools.append(b); return b; };
  const bFlag = btn('flag', 'Flag', () => { flagMode = !flagMode; bFlag.classList.toggle('on', flagMode); });
  btn('minus', '', () => zoomBy(1 / 1.3)); btn('fit', '', () => fit()); btn('plus', '', () => zoomBy(1.3)); btn('redo', '', () => g.spec.level ? start(g.spec.level) : startClassic()); btn('help', '', () => { mkHow(); how.show(); });
  bBack.onclick = leave;
  const mkHow = () => { if (!how) how = A.ui.howTo(game, { key: 'mines', title: 'How to play', steps: ['Tap to open a tile. A number counts the mines touching it. Your first tap is always safe.', 'Flag mines with the Flag button, or press and hold a tile. Tap a number to open its other neighbors once its flags match.', 'Drag to pan, pinch or use + and - to zoom. Later levels add wraparound edges, hex tiles, locks and lives.', 'Levels marked No guess can always be solved by logic alone.'] }); };

  /* geometry */
  function geoFor(spec) {
    const R = S * 0.58, w = Math.sqrt(3) * R;
    if (spec.hex) return { hex: true, w, R, bw: spec.cols * w + w / 2, bh: 1.5 * R * (spec.rows - 1) + 2 * R, cx: i => ((i % spec.cols) + 0.5 + (((i / spec.cols) | 0) & 1 ? 0.5 : 0)) * w, cy: i => R + 1.5 * R * ((i / spec.cols) | 0) };
    return { hex: false, w: S, R: S / 2, bw: spec.cols * S, bh: spec.rows * S, cx: i => ((i % spec.cols) + 0.5) * S, cy: i => (((i / spec.cols) | 0) + 0.5) * S };
  }
  function hit(px, py) {
    const x = (px - view.ox) / view.k, y = (py - view.oy) / view.k, sp = g.spec;
    if (x < 0 || y < 0 || x > geo.bw || y > geo.bh) return -1;
    if (!geo.hex) { const c = (x / S) | 0, r = (y / S) | 0; return r < sp.rows && c < sp.cols ? r * sp.cols + c : -1; }
    const r0 = Math.round((y - geo.R) / (1.5 * geo.R)); let best = -1, bd = 1e9;
    for (let r = r0 - 1; r <= r0 + 1; r++) if (r >= 0 && r < sp.rows) { const c0 = Math.floor(x / geo.w - 0.5 - (r & 1 ? 0.5 : 0)); for (let c = c0; c <= c0 + 1; c++) if (c >= 0 && c < sp.cols) { const i = r * sp.cols + c, d = (geo.cx(i) - x) ** 2 + (geo.cy(i) - y) ** 2; if (d < bd) { bd = d; best = i; } } }
    return bd <= geo.R * geo.R * 1.05 ? best : -1;
  }
  function clampView() {
    const bw = geo.bw * view.k, bh = geo.bh * view.k, m = 24;
    view.ox = bw + 2 * m <= W ? (W - bw) / 2 : Math.min(m, Math.max(W - bw - m, view.ox));
    view.oy = bh + 2 * m <= H ? (H - bh) / 2 : Math.min(m, Math.max(H - bh - m, view.oy));
  }
  function fit() { if (!g) return; const k = Math.min((W - 16) / geo.bw, (H - 16) / geo.bh); const minK = 26 / S, fitK = Math.min(k, 1.6); view.k = Math.max(fitK, Math.min(minK, 1.6)); if (k >= minK) view.k = Math.min(k, 1.6); view.ox = (W - geo.bw * view.k) / 2; view.oy = (H - geo.bh * view.k) / 2; if (k < minK) { view.ox = 8; view.oy = 8; } clampView(); draw(); }
  function zoomBy(f, px, py) { px = px == null ? W / 2 : px; py = py == null ? H / 2 : py; const nk = Math.max(0.2, Math.min(3, view.k * f)), r = nk / view.k; view.ox = px - (px - view.ox) * r; view.oy = py - (py - view.oy) * r; view.k = nk; clampView(); draw(); }
  function resize() { const r = stage.getBoundingClientRect(); W = r.width; H = r.height; dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); if (g) { clampView(); draw(); } }
  ctx.onResize(() => { resize(); });

  /* drawing */
  function hexPath(c, x, y, R) { c.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 180 * (60 * k - 30); const px = x + R * Math.cos(a), py = y + R * Math.sin(a); k ? c.lineTo(px, py) : c.moveTo(px, py); } c.closePath(); }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function shape(c, x, y, ins) { if (geo.hex) hexPath(c, x, y, geo.R - ins); else rr(c, x - S / 2 + ins, y - S / 2 + ins, S - 2 * ins, S - 2 * ins, 6); }
  function draw() {
    if (!g || !W) return; const c = ctx2, now = performance.now(); let busy = false;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    c.save(); c.translate(view.ox, view.oy); c.scale(view.k, view.k);
    const sp = g.spec, over = g.over;
    // board plate
    c.fillStyle = 'rgba(255,255,255,.03)'; rr(c, -8, -8, geo.bw + 16, geo.bh + 16, 14); c.fill();
    if (sp.wrap) { c.setLineDash([8, 6]); c.strokeStyle = 'rgba(255,154,169,.55)'; c.lineWidth = 2; rr(c, -8, -8, geo.bw + 16, geo.bh + 16, 14); c.stroke(); c.setLineDash([]); }
    const x0 = -view.ox / view.k - S, y0 = -view.oy / view.k - S, x1 = x0 + W / view.k + 2 * S, y1 = y0 + H / view.k + 2 * S;
    for (let i = 0; i < g.n; i++) {
      const x = geo.cx(i), y = geo.cy(i); if (x < x0 || x > x1 || y < y0 || y > y1) continue;
      let sc = 1, a = anim.get(i);
      if (a !== undefined) { const t = (now - a) / 240; if (t < 0) { busy = true; sc = 0; } else if (t < 1) { busy = true; sc = 0.55 + 0.45 * (1 - Math.pow(1 - t, 3)) + Math.sin(t * Math.PI) * 0.08; } else anim.delete(i); }
      if (sc === 0) continue;
      c.save(); if (sc !== 1) { c.translate(x, y); c.scale(sc, sc); c.translate(-x, -y); }
      const revealed = g.rev[i], mine = g.mines && g.mines[i];
      if (revealed && !(mine)) {
        shape(c, x, y, 1.5); c.fillStyle = '#1d1840'; c.fill(); c.strokeStyle = 'rgba(190,170,255,.12)'; c.lineWidth = 1; c.stroke();
        const n = g.nums[i]; if (n) { c.fillStyle = NUMCOL[n]; c.font = '800 ' + (S * 0.5) + 'px ' + 'system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, x, y + 1); }
      } else if (over === 'lost' && mine && !g.flag[i]) {
        shape(c, x, y, 1.5); c.fillStyle = g.hit[i] ? '#9f1239' : '#1a1030'; c.fill(); drawMine(c, x, y, g.hit[i]);
      } else {
        const lk = isLocked(g, i), top = lk ? '#3a3350' : '#5b4a9a', bot = lk ? '#26213a' : '#33275f';
        shape(c, x, y + 1.5, 1.5); c.fillStyle = bot; c.fill();
        shape(c, x, y - .5, 2); c.fillStyle = top; c.fill();
        shape(c, x, y, 3); c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 1.2; c.stroke();
        if (g.flag[i]) { if (over === 'lost' && mine === 0 && g.mines) { c.strokeStyle = '#ff6b7a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 7, y - 7); c.lineTo(x + 7, y + 7); c.moveTo(x + 7, y - 7); c.lineTo(x - 7, y + 7); c.stroke(); } drawFlag(c, x, y, g.hit[i]); }
        else if (lk) drawLock(c, x, y);
      }
      c.restore();
    }
    c.restore();
    if (busy && !raf) raf = requestAnimationFrame(() => { raf = 0; draw(); });
  }
  function drawFlag(c, x, y, hitm) { c.fillStyle = hitm ? '#ffb4bf' : '#ff5c78'; c.beginPath(); c.moveTo(x - 3, y - 9); c.lineTo(x + 8, y - 4); c.lineTo(x - 3, y + 1); c.closePath(); c.fill(); c.fillStyle = '#e8e4ff'; c.fillRect(x - 4.5, y - 9, 2, 17); c.fillRect(x - 8, y + 7, 9, 2.4); }
  function drawMine(c, x, y, boom) { c.fillStyle = boom ? '#fff' : '#d6d0ff'; c.strokeStyle = c.fillStyle; c.lineWidth = 2; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; c.beginPath(); c.moveTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); c.lineTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10); c.stroke(); } c.beginPath(); c.arc(x, y, 6.5, 0, 7); c.fill(); c.fillStyle = boom ? '#e11d48' : '#7c6fd6'; c.beginPath(); c.arc(x - 2, y - 2, 2, 0, 7); c.fill(); }
  function drawLock(c, x, y) { c.strokeStyle = '#b8b0de'; c.lineWidth = 2; c.beginPath(); c.arc(x, y - 3, 4.5, Math.PI, 0); c.stroke(); c.fillStyle = '#b8b0de'; rr(c, x - 6.5, y - 3, 13, 10, 2.5); c.fill(); }

  /* HUD */
  function updHud() {
    if (!g) return;
    pMines.textContent = ''; pMines.append(mk('small', '', 'MINES'), document.createTextNode(String(flagsLeft(g))));
    pTime.textContent = ''; pTime.append(mk('small', '', g.spec.level ? 'PAR ' + fmt(g.spec.par) : 'TIME'), document.createTextNode(fmt(time)));
    pLives.style.display = g.spec.lives ? '' : 'none'; pLives.textContent = ''; for (let i = 0; i < g.spec.lives; i++) pLives.append(mk('i', 'gem' + (i < g.spec.lives - g.lostLives ? '' : ' off')));
    const sp = g.spec, tags = [];
    if (sp.logic && sp.level) tags.push('No guess'); if (sp.wrap) tags.push('Wraparound edges'); if (sp.hex) tags.push('Hex tiles'); if (sp.locks) tags.push('Locked tiles open when a neighbor does'); if (sp.lives) tags.push('3 lives');
    hintEl.textContent = tags.join('  ·  '); hintEl.style.display = tags.length && !g.started ? '' : 'none';
    if (!sp.level && sp.unsolved && !g.over) { hintEl.textContent = 'This field may need a guess.'; hintEl.style.display = ''; }
    corEls.forEach((e, q) => {
      e.style.display = sp.corners ? '' : 'none'; if (!sp.corners) return;
      e.style.left = q % 2 === 0 ? '8px' : 'auto'; e.style.right = q % 2 ? '8px' : 'auto'; e.style.top = q < 2 ? '8px' : 'auto'; e.style.bottom = q >= 2 ? '8px' : 'auto';
      if (!g.mines) { e.textContent = '?'; return; }
      let m = 0, f = 0; for (let i = 0; i < g.n; i++) { const r = (i / sp.cols) | 0, cc = i % sp.cols; if ((r >= sp.rows / 2 ? 2 : 0) + (cc >= sp.cols / 2 ? 1 : 0) !== q) continue; m += g.mines[i]; f += g.flag[i]; }
      e.textContent = m - f;
    });
  }
  /* input */
  const ptr = new Map(); let press = null, pinch = null, lpTimer = 0;
  const pos = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  stage.addEventListener('contextmenu', e => e.preventDefault());
  stage.addEventListener('pointerdown', e => {
    if (!g || g.over) return; stage.setPointerCapture(e.pointerId); const [x, y] = pos(e); ptr.set(e.pointerId, [x, y]);
    if (ptr.size === 2) { clearTimeout(lpTimer); const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), k: view.k }; press = null; return; }
    press = { x, y, ox: view.ox, oy: view.oy, moved: false, long: false, btn: e.button, t: Date.now(), id: e.pointerId };
    if (save.get('opt.hold', true) && (e.button === 0 || e.pointerType === 'touch')) lpTimer = setTimeout(() => { if (press && !press.moved) { press.long = true; act(hit(press.x, press.y), true); } }, 420);
    if (e.button === 2) { press.long = true; act(hit(x, y), true); } else if (e.button === 1) { press.long = true; const i = hit(x, y); if (i >= 0) doChord(i); }
  });
  stage.addEventListener('pointermove', e => {
    if (!ptr.has(e.pointerId)) return; const [x, y] = pos(e); ptr.set(e.pointerId, [x, y]);
    if (pinch && ptr.size >= 2) { const [a, b] = [...ptr.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]), nk = Math.max(0.2, Math.min(3, pinch.k * d / pinch.d)), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, r = nk / view.k; view.ox = mx - (mx - view.ox) * r; view.oy = my - (my - view.oy) * r; view.k = nk; clampView(); draw(); return; }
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
    if (i < 0 || !g || g.over) return; const doFlag = flagMode !== alt;
    if (doFlag) { if (toggleFlag(g, i)) { ctx.sfx('tap'); draw(); updHud(); } else ctx.sfx('bad'); return; }
    if (g.flag[i]) { ctx.sfx('tap'); return; }
    if (g.started && isLocked(g, i)) { ctx.sfx('bad'); return; }
    after(reveal(g, i), i);
  }
  function doChord(i) { const o = chord(g, i); if (!o.ok) { ctx.sfx('bad'); return; } after(o, i); }
  function after(o, from) {
    const now = performance.now(); o.opened.forEach((j, k) => anim.set(j, now + Math.min(k, 140) * 9));
    if (o.hit >= 0) { ctx.sfx('bad'); anim.set(o.hit, now); }
    else if (o.opened.length) ctx.sfx(o.opened.length > 6 ? 'pop' : 'tap');
    if (!started && g.started) { started = true; }
    draw(); updHud(); persistNone();
    if (g.over === 'won') finish(true); else if (g.over === 'lost') finish(false);
  }
  function persistNone() {}
  function finish(win) {
    clearInterval(timer); ctx.sfx(win ? 'win' : 'lose'); const sp = g.spec;
    let stars = 0; if (win && !sp.level && sp.preset !== 'cus') { const b = save.get('classic.best', {}); if (!b[sp.preset] || time < b[sp.preset]) { b[sp.preset] = Math.max(0.1, +time.toFixed(1)); save.set('classic.best', b); paintClassic(); } }
    if (win && sp.level) { stars = time <= sp.par ? 3 : time <= sp.par * 2.2 ? 2 : 1; if (g.lostLives && stars > 1) stars--; ls.complete(sp.level, stars); }
    draw();
    setTimeout(() => { if (alive) overlay(win, stars); }, win ? 500 : 900);
  }
  function overlay(win, stars) {
    const sp = g.spec, ov = mk('div', 'ms-over'), card = mk('div', 'ms-card'); ov.append(card);
    const bt = !sp.level && save.get('classic.best', {})[sp.preset];
    card.append(mk('h3', '', win ? (sp.level ? 'Level ' + sp.level + ' cleared' : 'Field cleared') : 'Mine hit'), mk('p', '', !win ? 'Your first tap is always safe.' : sp.level ? '3 stars under ' + fmt(sp.par) + ', 2 under ' + fmt(sp.par * 2.2) : bt ? 'Best time ' + fmt(bt) : 'Time ' + fmt(time)));
    if (win) { const st = mk('div', 'stars'); st.style.display = sp.level ? '' : 'none'; for (let i = 0; i < 3; i++) { const w = mk('span'); w.innerHTML = STAR; const s = w.firstChild; s.style.setProperty('--i', i); if (i < stars) s.classList.add('f'); st.append(s); } card.append(st);
      const stat = mk('div', 'stat'); [[fmt(time), 'Time'], [g.moves, 'Taps'], [sp.mines, 'Mines']].forEach(([a, b]) => { const d = mk('div'); d.append(mk('b', '', a), mk('small', '', b)); stat.append(d); }); card.append(stat); }
    const row = mk('div', 'row');
    if (!sp.level) { const n = mk('button', 'btn primary lg', 'New game'); n.onclick = () => { ov.remove(); startClassic(); }; row.append(n); const v = mk('button', 'btn ghost', 'View board'); v.onclick = () => ov.remove(); row.append(v); card.append(row); game.append(ov); return; }
    if (win && sp.level < 120) { const n = mk('button', 'btn primary lg', 'Next level'); n.onclick = () => { ov.remove(); start(sp.level + 1); }; row.append(n); }
    if (!win) { const r = mk('button', 'btn primary lg', 'Try again'); r.onclick = () => { ov.remove(); start(sp.level, true); }; row.append(r); }
    const m = mk('button', 'btn', 'Level map'); m.onclick = () => { ov.remove(); leave(); }; row.append(m);
    if (win) { const r = mk('button', 'btn ghost', 'Play again'); r.onclick = () => { ov.remove(); start(sp.level, true); }; row.append(r); }
    card.append(row); game.append(ov);
  }
  function startClassic() {
    const p = preset(), c = p.id === 'cus' ? Object.assign({ id: 'cus' }, PRESETS[3], save.get('classic.custom', null), { id: 'cus' }) : p;
    begin(classicSpec(c, save.get('opt.noguess', false), (Math.random() * 1e8) | 0 || 1));
  }
  function start(L) { begin(levelSpec(L)); }
  function begin(spec) {
    const ov = game.querySelector('.ms-over'); if (ov) ov.remove();
    root.classList.add('playing'); mkHow();
    classicBar.style.display = spec.level ? 'none' : ''; bBack.textContent = spec.level ? 'Map' : 'Challenges'; if (!spec.level) paintClassic();
    if (!spec.hex && spec.cols > spec.rows && window.innerHeight > window.innerWidth * 1.1) spec = Object.assign({}, spec, { rows: spec.cols, cols: spec.rows });
    g = newGame(spec); geo = geoFor(spec); anim.clear(); time = 0; started = false; flagMode = false; bFlag.classList.remove('on');
    resize(); fit(); updHud();
    clearInterval(timer); let last = Date.now();
    timer = setInterval(() => { const n = Date.now(); const dt = Math.min(1000, n - last); last = n; if (!g || !g.started || g.over || document.hidden) return; const was = time | 0; time += dt / 1000; if ((time | 0) !== was) updHud(); }, 250);
  }
  function leave() { clearInterval(timer); g = null; root.classList.remove('playing'); const o = game.querySelector('.ms-over'); if (o) o.remove(); ls.refresh(); }
  startClassic();
  return { destroy() { alive = false; clearInterval(timer); cancelAnimationFrame(raf); how && how.close(); ls && ls.destroy(); root.remove(); } };
}

const SPEC = {
  id: 'minesweeper-plus', title: 'Minesweeper Plus', tagline: 'Classic sweeping plus 120 challenges', cat: 'puzzle', kind: 'solo',
  how: 'Clear every safe tile without opening a mine. Your first tap is always safe. Play Beginner, Intermediate, Expert or a custom field, or try 120 Challenges where later fields add wraparound edges, hex tiles, locked tiles, corner counters and lives.',
  colors: ['#e11d48', '#3a0a1a'], players: { min: 1, max: 1 }, modes: [],
  cover() {
    let t = '';
    const rows = 7, cols = 7, s = 52, ox = 74, oy = 98;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = ox + c * s, y = oy + r * s, open = (r + c) % 3 === 0 || (r > 3 && c < 3), n = ((r * 5 + c * 3) % 3) + 1;
      if (open) t += `<rect x="${x}" y="${y}" width="${s - 4}" height="${s - 4}" rx="9" fill="#1a0b1c"/><circle cx="${x + 24}" cy="${y + 24}" r="${6 + n * 2}" fill="${['#60a5fa', '#4ade80', '#fb7185'][n - 1]}" opacity=".8" filter="url(#gl)"/>`;
      else t += `<rect x="${x}" y="${y}" width="${s - 4}" height="${s - 4}" rx="9" fill="url(#tile)" stroke="#fff" stroke-opacity=".18"/>`;
    }
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e11d48"/><stop offset="1" stop-color="#2b0714"/></linearGradient><linearGradient id="tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7f6cd0"/><stop offset="1" stop-color="#3a2a74"/></linearGradient><radialGradient id="bomb" cx=".35" cy=".3"><stop offset="0" stop-color="#6b6b8a"/><stop offset="1" stop-color="#0d0b1a"/></radialGradient><filter id="gl"><feGaussianBlur stdDeviation="3"/></filter><filter id="sh"><feDropShadow dx="0" dy="12" stdDeviation="12" flood-opacity=".55"/></filter></defs><rect width="512" height="512" fill="url(#bg)"/><circle cx="90" cy="60" r="180" fill="#fff" opacity=".07"/><g filter="url(#sh)"><rect x="52" y="76" width="408" height="380" rx="28" fill="#12081a" stroke="#fff" stroke-opacity=".15"/>${t}</g><g filter="url(#sh)" transform="translate(330 150)"><g stroke="#e9e4ff" stroke-width="9" stroke-linecap="round"><path d="M0-86V86M-86 0H86M-61-61L61 61M61-61L-61 61"/></g><circle r="58" fill="url(#bomb)" stroke="#c4b5fd" stroke-opacity=".5" stroke-width="3"/><ellipse cx="-20" cy="-22" rx="16" ry="10" fill="#fff" opacity=".35"/></g><path d="M236 292V196l72 26-72 30" fill="#fb7185" stroke="#ffe4e6" stroke-width="4" transform="translate(-130 130)"/></svg>`;
  },
  mount
};
SPEC.logic = { PRESETS, classicSpec, rng, levelSpec, buildAdj, deduce, countNums, solveFrom, placeMines, newGame, reveal, toggleFlag, chord, isLocked, botStep, flagsLeft, SIZES };
if (typeof document !== 'undefined') Arcade.css(CSS);
Arcade.register(SPEC);
})();
