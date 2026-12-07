(function () {
'use strict';
/* ---------------- engine ---------------- */
function rng(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const SIZES = [4, 4, 5, 5, 4, 6, 5, 6, 7, 8];
const E_LO = { 4: 5, 5: 6, 6: 6, 7: 7, 8: 7 }, E_HI = { 4: 8, 5: 9, 6: 9, 7: 9, 8: 9 };
const DIRS = [[-1, 0], [0, 1], [1, 0], [0, -1]]; // up right down left
// per level move-limit multipliers found by the Node bot (see tests); default 1
const ADJ = { 89: 1.6, 54: 1.3, 94: 1.7, 99: 1.7, 95: 1.12 };
function levelSpec(L) {
  const s = ((L - 1) / 10) | 0, k = (L - 1) % 10, n = SIZES[s], t = Math.min(1, 0.12 + 0.88 * ((L - 1) / 99));
  const e = Math.round(E_LO[n] + (E_HI[n] - E_LO[n]) * t);
  let stones = L >= 11 && L % 3 !== 0 ? 1 + Math.min(3, ((L - 11) / 20) | 0) + (n >= 6 ? 1 : 0) : 0;
  const frozen = L >= 31 && L % 4 === 1 ? 1 + Math.min(2, ((L - 31) / 30) | 0) : 0;
  const portals = L >= 51 && L % 3 === 0 ? 1 : 0;
  const kind = L % 5; let type = kind === 2 ? 'score' : kind === 3 ? 'make' : kind === 4 ? 'clear' : 'tile';
  let fz = frozen;
  if (type === 'clear') { if (L < 11) type = 'tile'; else { stones = Math.min(Math.floor(n * n * 0.28), 3 + ((L / 14) | 0)); fz = 1 + (L > 50 ? 1 : 0) + (L > 80 ? 1 : 0); } }
  const obst = (stones ? 1 : 0) + (fz ? 1 : 0) + (portals ? 1 : 0), m = (2.1 - 0.85 * t) * (1 + 0.07 * obst) * (ADJ[L] || 1);
  const goal = { type }; let limit, V = Math.pow(2, e);
  if (type === 'tile') { goal.v = V; limit = V * 1.25 / 2.2 * m; }
  else if (type === 'score') { const vs = V / 2; goal.score = Math.round(0.7 * vs * (e - 2) / 50) * 50; limit = vs * 1.3 / 2.2 * m; }
  else if (type === 'make') { goal.v = V / 4; goal.count = 2 + (k % 3); limit = goal.count * goal.v * 1.3 / 2.2 * m + 8; }
  else { limit = (14 + 3.4 * (stones + fz * 1.5)) * (n >= 6 ? 1.3 : 1) * (ADJ[L] || 1); goal.count = stones + fz; }
  return { level: L, n, stage: s, goal, limit: Math.ceil(limit), stones, frozen: fz, portals, p4: 0.1, start: 2 + (s >= 4 ? 1 : 0), seed: L * 7727 + 11 };
}
function endlessSpec(n) { return { level: 0, n, goal: { type: 'endless' }, limit: 0, stones: 0, frozen: 0, portals: 0, p4: 0.1, start: 2, seed: 4242 + n }; }
const CLASSIC_SIZES = [3, 4, 5, 6];
function nextRand(g) { g.rs = (g.rs + 0x6D2B79F5) >>> 0; let t = g.rs; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
function newGame(spec, seedOff) {
  const n = spec.n, N = n * n, r = rng(spec.seed * 3 + 1);
  const g = { spec, n, N, v: new Int32Array(N), id: new Int32Array(N), fz: new Uint8Array(N), stone: new Uint8Array(N), por: new Int16Array(N).fill(-1), score: 0, moves: 0, rs: (spec.seed + (seedOff | 0) * 977) >>> 0, nid: 1, made: 0, merges: 0, over: null, tier: 1, since: 0 };
  const corner = i => (i === 0 || i === n - 1 || i === N - n || i === N - 1);
  for (let tries = 0; tries < 80; tries++) {
    g.stone.fill(0); g.por.fill(-1); const used = new Set();
    for (let s = 0; s < spec.stones; s++) { let i; do i = (r() * N) | 0; while (used.has(i)); used.add(i); g.stone[i] = 1 + (r() < 0.3 && spec.level > 40 ? 1 : 0); }
    for (let p = 0; p < spec.portals; p++) {
      let a, b, guard = 0; do { a = (r() * N) | 0; b = (r() * N) | 0; guard++; } while (guard < 200 && (used.has(a) || used.has(b) || corner(a) || corner(b) || ((a / n) | 0) === ((b / n) | 0) || a % n === b % n || (Math.abs(((a / n) | 0) - ((b / n) | 0)) + Math.abs(a % n - b % n)) < 3));
      if (guard >= 200) break; used.add(a); used.add(b); g.por[a] = b; g.por[b] = a;
    }
    // free cells must stay connected
    const free = []; for (let i = 0; i < N; i++) if (!g.stone[i] && g.por[i] < 0) free.push(i);
    const seen = new Set([free[0]]), q = [free[0]];
    while (q.length) { const c = q.pop(), cr = (c / n) | 0, cc = c % n; for (const [dr, dc] of DIRS) { const rr = cr + dr, c2 = cc + dc; if (rr < 0 || rr >= n || c2 < 0 || c2 >= n) continue; const j = rr * n + c2; if (!seen.has(j) && !g.stone[j] && g.por[j] < 0) { seen.add(j); q.push(j); } } }
    if (seen.size === free.length) break;
  }
  const free = []; for (let i = 0; i < N; i++) if (!g.stone[i] && g.por[i] < 0) free.push(i);
  const place = (val, frozen) => { let i, guard = 0; do { i = free[(r() * free.length) | 0]; guard++; } while (g.v[i] && guard < 100); if (g.v[i]) return; g.v[i] = val; g.id[i] = g.nid++; g.fz[i] = frozen ? 1 : 0; };
  for (let f = 0; f < spec.frozen; f++) place([2, 4, 8][(r() * 3) | 0], true);
  for (let s = 0; s < spec.start; s++) place(r() < 0.8 ? 2 : 4, false);
  g.rs = (spec.seed + (seedOff | 0) * 977) >>> 0; return g;
}
function clone(g) { const c = Object.assign({}, g); c.v = g.v.slice(); c.id = g.id.slice(); c.fz = g.fz.slice(); c.stone = g.stone.slice(); return c; }
function snap(g) { return { v: g.v.slice(), id: g.id.slice(), fz: g.fz.slice(), stone: g.stone.slice(), score: g.score, moves: g.moves, rs: g.rs, nid: g.nid, made: g.made, merges: g.merges, tier: g.tier, since: g.since }; }
function restore(g, s) { g.v = s.v.slice(); g.id = s.id.slice(); g.fz = s.fz.slice(); g.stone = s.stone.slice(); for (const k of ['score', 'moves', 'rs', 'nid', 'made', 'merges', 'tier', 'since']) g[k] = s[k]; g.over = null; }
function nextCell(g, cur, dir) {
  const n = g.n, [dr, dc] = DIRS[dir], r = ((cur / n) | 0) + dr, c = (cur % n) + dc; if (r < 0 || r >= n || c < 0 || c >= n) return -1;
  let j = r * n + c;
  if (g.por[j] >= 0) { const p = g.por[j], pr = ((p / n) | 0) + dr, pc = (p % n) + dc; if (pr < 0 || pr >= n || pc < 0 || pc >= n) return -1; j = pr * n + pc; }
  return g.stone[j] || g.por[j] >= 0 ? -1 : j;
}
// Slide and merge without spawning. Returns { changed, events, merged:[cells], broke:[cells], thawed:[cells] }
function slide(g, dir) {
  const n = g.n, N = g.N, dr = DIRS[dir][0], dc = DIRS[dir][1], merged = new Uint8Array(N), out = { changed: false, events: [], mergeCells: [], broke: [], thawed: [] };
  const rs = dr === 1 ? [...Array(n).keys()].reverse() : [...Array(n).keys()], cs = dc === 1 ? [...Array(n).keys()].reverse() : [...Array(n).keys()];
  for (const r of rs) for (const c of cs) {
    const i = r * n + c; if (!g.v[i] || g.fz[i]) continue;
    let cur = i; const val = g.v[i], tid = g.id[i];
    for (let steps = 0; steps < 4 * n; steps++) {
      const nx = nextCell(g, cur, dir); if (nx < 0) break;
      if (!g.v[nx]) { g.v[nx] = val; g.id[nx] = tid; g.v[cur] = 0; g.id[cur] = 0; cur = nx; continue; }
      if (g.v[nx] === val && !g.fz[nx] && !merged[nx]) {
        g.v[nx] = val * 2; g.v[cur] = 0; g.id[cur] = 0; merged[nx] = 1; g.score += val * 2; g.merges++; if (g.spec.goal.type === 'make' && val * 2 === g.spec.goal.v) g.made++;
        out.events.push({ id: tid, from: i, to: nx, into: g.id[nx] }); out.mergeCells.push(nx); out.changed = true; cur = -2; break;
      }
      break;
    }
    if (cur !== i && cur >= 0) { out.events.push({ id: tid, from: i, to: cur }); out.changed = true; }
  }
  for (const m of out.mergeCells) { const mr = (m / n) | 0, mc = m % n; for (const [a, b] of DIRS) { const rr = mr + a, cc = mc + b; if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue; const j = rr * n + cc; if (g.stone[j] > 0) { g.stone[j]--; if (!g.stone[j]) out.broke.push(j); else out.hurt = (out.hurt || []).concat(j); } if (g.fz[j]) { g.fz[j] = 0; out.thawed.push(j); } } }
  return out;
}
function emptyCells(g) { const o = []; for (let i = 0; i < g.N; i++) if (!g.v[i] && !g.stone[i] && g.por[i] < 0) o.push(i); return o; }
function spawn(g) {
  const e = emptyCells(g); if (!e.length) return null; const i = e[(nextRand(g) * e.length) | 0], val = nextRand(g) < g.spec.p4 ? 4 : 2;
  g.v[i] = val; g.id[i] = g.nid++; return { id: g.id[i], cell: i, val };
}
function canMove(g) { if (emptyCells(g).length) return true; for (let d = 0; d < 4; d++) { const c = clone(g); if (slide(c, d).changed) return true; } return false; }
function maxTile(g) { let m = 0; for (let i = 0; i < g.N; i++) if (g.v[i] > m) m = g.v[i]; return m; }
function obstacles(g) { let o = 0; for (let i = 0; i < g.N; i++) { if (g.stone[i]) o++; if (g.fz[i]) o++; } return o; }
function goalMet(g) {
  const q = g.spec.goal; if (q.type === 'tile') return maxTile(g) >= q.v; if (q.type === 'score') return g.score >= q.score;
  if (q.type === 'make') return g.made >= q.count; if (q.type === 'clear') return obstacles(g) === 0; return false;
}
function move(g, dir) {
  if (g.over) return null; const o = slide(g, dir); if (!o.changed) return null;
  g.moves++; o.spawn = null;
  if (goalMet(g)) { g.over = 'won'; return o; }
  o.spawn = spawn(g);
  if (g.spec.limit && g.moves >= g.spec.limit) g.over = 'lost'; else if (!canMove(g)) g.over = 'lost';
  return o;
}
function movesLeft(g) { return g.spec.limit ? Math.max(0, g.spec.limit - g.moves) : Infinity; }
function shuffleTiles(g) {
  const cells = [], tiles = []; for (let i = 0; i < g.N; i++) { if (g.stone[i] || g.por[i] >= 0) continue; if (g.v[i] && g.fz[i]) continue; cells.push(i); if (g.v[i]) tiles.push([g.v[i], g.id[i]]); }
  for (let i = cells.length - 1; i > 0; i--) { const j = (nextRand(g) * (i + 1)) | 0;[cells[i], cells[j]] = [cells[j], cells[i]]; }
  for (const i of cells) { if (!(g.v[i] && g.fz[i])) { g.v[i] = 0; g.id[i] = 0; } }
  tiles.forEach(([v, id], k) => { g.v[cells[k]] = v; g.id[cells[k]] = id; }); return true;
}
function removeTile(g, i) { if (!g.v[i] || g.fz[i]) return false; g.v[i] = 0; g.id[i] = 0; return true; }

// ---- bot (used by tests) ----
function evalG(g) {
  const n = g.n; let e = 0, mono = 0, smooth = 0, pairs = 0; const lg = new Float32Array(g.N);
  for (let i = 0; i < g.N; i++) { if (g.v[i]) lg[i] = Math.log2(g.v[i]); else if (!g.stone[i] && g.por[i] < 0) e++; }
  for (let a = 0; a < n; a++) for (const rowwise of [true, false]) {
    let inc = 0, dec = 0, prev = -1;
    for (let b = 0; b < n; b++) { const i = rowwise ? a * n + b : b * n + a; if (g.stone[i] || g.por[i] >= 0) { prev = -1; continue; } const x = lg[i]; if (prev >= 0 && x && prev) { if (x > prev) inc += x - prev; else dec += prev - x; if (x === prev) pairs++; smooth += Math.abs(x - prev); } if (x) prev = x; }
    mono -= Math.min(inc, dec);
  }
  let h = e * 3.2 + mono * 1.6 - smooth * 0.5 + pairs * 1.2;
  const q = g.spec.goal;
  if (q.type === 'tile') h += Math.log2(maxTile(g)) * 14; else if (q.type === 'score') h += g.score * 0.03; else if (q.type === 'make') h += g.made * 40; else if (q.type === 'clear') h -= obstacles(g) * 40;
  return h;
}
function botMove(g) {
  let best = -1, bv = -1e18; const left = movesLeft(g);
  for (let d = 0; d < 4; d++) {
    const c = clone(g), o = slide(c, d); if (!o.changed) continue;
    if (goalMet(c)) return d;
    const em = emptyCells(c); let v;
    if (!em.length) v = evalG(c) - 50; else {
      const picks = []; const step = Math.max(1, Math.floor(em.length / 4)); for (let k = 0; k < em.length && picks.length < 4; k += step) picks.push(em[k]);
      let sum = 0; for (const p of picks) {
        const c2 = clone(c); c2.v[p] = 2; c2.id[p] = 9999; let b = -1e9;
        for (let d2 = 0; d2 < 4; d2++) { const c3 = clone(c2); if (slide(c3, d2).changed) { const x = evalG(c3); if (x > b) b = x; } }
        sum += b === -1e9 ? evalG(c2) - 200 : b;
      }
      v = sum / picks.length;
    }
    if (v > bv) { bv = v; best = d; }
  }
  return best;
}

/* ---------------- UI ---------------- */
const PAL = { 2: ['#eee4da', '#776e65'], 4: ['#ede0c8', '#776e65'], 8: ['#f2b179', '#f9f6f2'], 16: ['#f59563', '#f9f6f2'], 32: ['#f67c5f', '#f9f6f2'], 64: ['#f65e3b', '#f9f6f2'], 128: ['#edcf72', '#f9f6f2'], 256: ['#edcc61', '#f9f6f2'], 512: ['#edc850', '#f9f6f2'], 1024: ['#edc53f', '#f9f6f2'], 2048: ['#edc22e', '#f9f6f2'], 4096: ['#3c3a32', '#f9f6f2'] };
const palFor = v => PAL[v] || PAL[4096];
const CSS = `
.g-merge-quest{position:absolute;inset:0;color:var(--text);font-family:var(--font);user-select:none;-webkit-user-select:none}
.g-merge-quest .mq-map{position:absolute;inset:0;display:flex;flex-direction:column}.g-merge-quest .mq-host{position:relative;flex:1;min-height:0}
.g-merge-quest .mq-end{flex:none;margin:10px 14px 0;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;border-radius:16px;background:linear-gradient(135deg,color-mix(in srgb,var(--accent) 30%,var(--surface-2)),var(--surface-2));border:1px solid var(--line-2);z-index:2}
.g-merge-quest .mq-end b{display:block;font-size:15px;letter-spacing:-.02em}.g-merge-quest .mq-end small{color:var(--muted);font-size:12.5px}.g-merge-quest .mq-end .sz{display:flex;gap:6px}
.g-merge-quest .mq-game{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;gap:8px;padding:8px 10px calc(10px + var(--bot));background:radial-gradient(520px 360px at 50% 25%,color-mix(in srgb,var(--accent) 12%,transparent),transparent 70%)}
.g-merge-quest.playing .mq-game{display:flex}.g-merge-quest.playing .mq-map{display:none}
.g-merge-quest .mq-top{display:flex;align-items:center;justify-content:space-between;width:100%;gap:6px}
.g-merge-quest .mq-top .mid{text-align:center;line-height:1.2}.g-merge-quest .mq-top b{font-size:16px;font-weight:800;letter-spacing:-.02em}.g-merge-quest .mq-top small{display:block;color:var(--muted);font-size:12px}
.g-merge-quest .mq-goal{width:100%;max-width:440px;display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:16px;background:var(--surface-2);border:1px solid var(--line-2)}
.g-merge-quest .mq-sw{flex:none;width:34px;height:34px;border-radius:10px;display:grid;place-items:center;font-weight:800;font-size:12px}
.g-merge-quest .mq-gt{flex:1;min-width:0;font-size:13.5px;font-weight:650;line-height:1.25}.g-merge-quest .mq-bar{margin-top:6px;height:6px;border-radius:4px;background:rgba(160,180,255,.15);overflow:hidden}.g-merge-quest .mq-bar i{display:block;height:100%;background:linear-gradient(90deg,var(--accent),#fff);border-radius:4px;transition:width .25s}
.g-merge-quest .mq-mv{flex:none;text-align:center;font-variant-numeric:tabular-nums;min-width:56px}.g-merge-quest .mq-mv b{display:block;font-size:24px;line-height:1}.g-merge-quest .mq-mv small{font-size:10.5px;color:var(--muted);letter-spacing:.05em}.g-merge-quest .mq-mv.low b{color:var(--bad)}
.g-merge-quest .mq-wrap{flex:1;min-height:0;display:grid;place-items:center;width:100%}
.g-merge-quest .mq-board{position:relative;border-radius:10px;background:#bbada0;touch-action:none;flex:none}
.g-merge-quest .bc{position:absolute;left:0;top:0;border-radius:6px;background:#cdc1b4}
.g-merge-quest .tile{position:absolute;left:0;top:0;display:grid;place-items:center;border-radius:12%;font-weight:850;letter-spacing:-.03em;font-variant-numeric:tabular-nums;transition:transform .11s cubic-bezier(.3,.7,.3,1);will-change:transform;box-shadow:0 5px 12px rgba(0,0,0,.35),0 1px 0 rgba(255,255,255,.5) inset;z-index:2}
.g-merge-quest .tile{border-radius:6px;box-shadow:none;font-family:'Clear Sans','Helvetica Neue',Arial,sans-serif;font-weight:800}
.g-merge-quest .mq-game{background:#faf8ef;--text:#776e65;--muted:#8f857a;--surface:#faf8ef;--surface-2:#eee4da;--surface-3:#eee4da;--line:#d6cabd;--line-2:#cbbdae;--accent:#8f7a66;--on-accent:#f9f6f2;color:#776e65}
.g-merge-quest .mq-game .btn,.g-merge-quest .mq-game .seg button,.g-merge-quest .mq-game .bst{background:#8f7a66;color:#f9f6f2;border-color:transparent;box-shadow:none}
.g-merge-quest .mq-game .seg{background:#eee4da}.g-merge-quest .mq-game .seg button{background:transparent;color:#776e65}.g-merge-quest .mq-game .seg button.on{background:#f59563;color:#fff}
.g-merge-quest .mq-game .mq-card{background:#faf8ef}.g-merge-quest .mq-game .mq-over{background:rgba(238,228,218,.78)}
.g-merge-quest .mq-scores{display:flex;gap:8px;width:100%;max-width:440px}.g-merge-quest .mq-scores div{flex:1;background:#bbada0;border-radius:6px;text-align:center;padding:6px 0;color:#fff}
.g-merge-quest .mq-scores small{display:block;font-size:11px;font-weight:700;color:#eee4da}.g-merge-quest .mq-scores b{font-size:22px;font-variant-numeric:tabular-nums}
.g-merge-quest .mq-hint{font-size:13px;font-weight:600;color:#8f857a}
.g-merge-quest .tile.spawn span{animation:mqs .2s var(--ease) .06s both}.g-merge-quest .tile.pop span{animation:mqp .2s var(--ease)}.g-merge-quest .tile.gone{z-index:1;opacity:.9}
@keyframes mqs{0%{transform:scale(0)}100%{transform:scale(1)}}@keyframes mqp{0%{transform:scale(1)}45%{transform:scale(1.22)}100%{transform:scale(1)}}
.g-merge-quest .tile.fz::after{content:'';position:absolute;inset:-2px;border-radius:14%;background:linear-gradient(135deg,rgba(220,245,255,.78),rgba(150,205,255,.5));border:2px solid rgba(255,255,255,.85);box-shadow:0 0 14px rgba(140,210,255,.7)}
.g-merge-quest .tile.fz span{position:relative;z-index:1;color:#27506e}
.g-merge-quest .stone{position:absolute;left:0;top:0;border-radius:14%;background:radial-gradient(circle at 35% 30%,#8a8aa3,#4b4a63 60%,#34334a);box-shadow:0 5px 10px rgba(0,0,0,.5),0 1px 0 rgba(255,255,255,.25) inset;z-index:2;transition:opacity .2s,transform .2s}
.g-merge-quest .stone.h2::before,.g-merge-quest .stone.h1.dmg::before{content:'';position:absolute;inset:18%;background:linear-gradient(115deg,transparent 46%,rgba(0,0,0,.45) 48% 52%,transparent 54%),linear-gradient(35deg,transparent 56%,rgba(0,0,0,.4) 58% 61%,transparent 63%)}
.g-merge-quest .stone.brk{opacity:0;transform:scale(1.25)}
.g-merge-quest .portal{position:absolute;left:0;top:0;border-radius:50%;z-index:1;}
@keyframes mqspin{to{transform:var(--t) rotate(360deg)}}
.g-merge-quest .mq-tools{display:flex;gap:8px;width:100%;max-width:440px}
.g-merge-quest .bst{flex:1;min-height:52px;display:flex;align-items:center;justify-content:center;gap:6px;border-radius:14px;background:var(--surface-2);border:1px solid var(--line);color:var(--text);font-size:13px;font-weight:700;position:relative}
.g-merge-quest .bst b{display:grid;place-items:center;min-width:22px;height:22px;border-radius:11px;background:var(--accent);color:var(--on-accent);font-size:12px;padding:0 6px}.g-merge-quest .bst[disabled]{opacity:.38}.g-merge-quest .bst.on{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 22%,var(--surface-2))}
.g-merge-quest .mq-toast{position:absolute;left:50%;top:92px;transform:translateX(-50%);padding:8px 14px;border-radius:12px;background:var(--surface-3);border:1px solid var(--line-2);font-size:13px;font-weight:700;z-index:12;animation:fade .2s}
.g-merge-quest .mq-over{position:absolute;inset:0;z-index:15;display:grid;place-items:center;padding:20px;background:rgba(4,3,14,.82);animation:fade .25s var(--ease)}
.g-merge-quest .mq-card{width:100%;max-width:360px;padding:26px 20px 20px;border-radius:26px;text-align:center;background:linear-gradient(180deg,color-mix(in srgb,var(--accent) 20%,var(--surface-2)),var(--surface));border:1px solid var(--line-2);box-shadow:0 30px 70px rgba(0,0,0,.5)}
.g-merge-quest .mq-card h3{font-size:26px;font-weight:800;letter-spacing:-.03em;margin:0 0 4px}.g-merge-quest .mq-card p{margin:0 0 12px;color:var(--muted);font-size:14px}
.g-merge-quest .stars{display:flex;justify-content:center;gap:8px;margin:10px 0 14px}.g-merge-quest .stars svg{width:46px;height:46px;fill:rgba(160,180,255,.2)}
.g-merge-quest .stars svg.f{fill:var(--warn);filter:drop-shadow(0 0 8px rgba(255,200,87,.6));animation:mqst .5s var(--ease) both;animation-delay:calc(var(--i)*.18s)}
@keyframes mqst{0%{transform:scale(.2) rotate(-40deg);opacity:0}100%{transform:scale(1) rotate(0);opacity:1}}
.g-merge-quest .mq-card .row{display:grid;gap:8px}
.g-merge-quest .mq-classic{display:flex;align-items:center;gap:6px;width:100%;max-width:440px}.g-merge-quest .mq-classic .seg{flex:1}.g-merge-quest .mq-classic .seg button{min-height:40px;padding:0}
.g-merge-quest .mq-back{flex:none;margin:8px 14px 0}
.g-merge-quest.classic .mq-goal .mq-bar{display:none}
`;
const STAR = '<svg viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2 6.3 20.3l1.2-6.4L2.8 9.5l6.4-.8z"/></svg>';
const goalText = q => q.type === 'tile' ? 'Reach the ' + q.v + ' tile' : q.type === 'score' ? 'Score ' + q.score + ' points' : q.type === 'make' ? 'Merge ' + q.count + ' tiles into ' + q.v : q.type === 'clear' ? 'Break every stone and thaw every frozen tile' : 'Endless: keep merging';

function mount(el, ctx) {
  const A = window.Arcade, save = ctx.save;
  const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const root = mk('div', 'g-merge-quest'); el.append(root);
  const map = mk('div', 'mq-map'), host = mk('div', 'mq-host'), game = mk('div', 'mq-game'), toClassic = mk('button', 'btn primary mq-back', 'Back to classic game'); map.append(toClassic, host); root.append(map, game);
  let ls, how = null, alive = true, g = null, undos = [], uses = { u: 0, s: 0, r: 0 }, removeMode = false, attempt = 0, size = { w: ctx.size.w, h: ctx.size.h }, cs = 60, gap = 8, endless = false, ending = false;
  const tileEls = new Map(), stoneEls = new Map();
  const inv = () => Object.assign({ u: 3, s: 2, r: 2 }, save.get('boost', {}));
  const setInv = v => save.set('boost', v);
  ls = A.ui.levelSelect(host, { count: 100, save, cols: 5, title: 'Merge Quest', onPick: l => startLevel(l) });
  const top = mk('div', 'mq-top'), bBack = mk('button', 'btn ghost sm', 'Map'), bHelp = mk('button', 'btn ghost sm', 'Help'), mid = mk('div', 'mid'), tT = mk('b'), tS = mk('small'); mid.append(tT, tS); top.append(bBack, mid, bHelp);
  const goal = mk('div', 'mq-goal'), sw = mk('div', 'mq-sw'), gt = mk('div', 'mq-gt'), gtx = mk('div'), bar = mk('div', 'mq-bar'), barI = mk('i'), mv = mk('div', 'mq-mv'); bar.append(barI); gt.append(gtx, bar); goal.append(sw, gt, mv);
  const wrap = mk('div', 'mq-wrap'), board = mk('div', 'mq-board'); wrap.append(board);
  const tools = mk('div', 'mq-tools'), bU = mk('button', 'bst'), bS = mk('button', 'bst'), bR = mk('button', 'bst'); tools.append(bU, bS, bR);
  const scores = mk('div', 'mq-scores'), box = label => { const d = mk('div'), b = mk('b', '', '0'); d.append(mk('small', '', label), b); scores.append(d); return b; }, scN = box('SCORE'), scB = box('BEST');
  const hint = mk('div', 'mq-hint', matchMedia('(pointer: coarse)').matches ? 'Swipe to slide all the tiles' : 'Arrow keys or WASD slide all the tiles');
  // classic controls: board size, new game, undo on/off
  const classic = mk('div', 'mq-classic'), seg = mk('div', 'seg'), bNew = mk('button', 'btn sm', 'New'), bOpt = mk('button', 'btn sm ghost');
  const szB = CLASSIC_SIZES.map(n => { const b = mk('button', '', n + 'x' + n); b.onclick = () => { ctx.sfx('tap'); if (!g || g.n !== n) { keep(); startEndless(n); } }; seg.append(b); return b; });
  classic.append(seg, bNew, bOpt);
  bNew.onclick = () => { ctx.sfx('tap'); startEndless(g.n, true); };
  bOpt.onclick = () => { ctx.sfx('tap'); save.set('opt.undo', !save.get('opt.undo', true)); renderHud(); };
  toClassic.onclick = () => startEndless(save.get('classic.size', 4));
  // the classic board is saved per size so leaving never loses it
  function keep() {
    if (!g || !endless) return;
    const s = g.over ? null : snap(g); if (s) for (const k of ['v', 'id', 'fz', 'stone']) s[k] = Array.from(s[k]);
    save.set('classic.' + g.n, s);
  }
  game.append(top, classic, scores, goal, wrap, hint, tools);
  const mkHow = () => { if (!how) how = A.ui.howTo(game, { key: 'merge', title: 'How to play', steps: ['Swipe or use arrow keys or WASD. Every tile slides as far as it can. Equal tiles that collide merge into one.', 'Classic: pick a board size and keep merging until no move is left. Challenges add goals, move limits and obstacles.', 'Stone blocks break when a merge happens next to them. Frozen tiles thaw the same way. Portals send tiles to their partner.', 'Boosters: Undo, Shuffle and Remove. You earn more by merging and clearing levels.'] }); };
  bBack.onclick = () => leave(); bHelp.onclick = () => { mkHow(); how.show(); };
  bU.onclick = () => useBoost('u'); bS.onclick = () => useBoost('s'); bR.onclick = () => useBoost('r');

  const pos = i => ({ x: gap + (i % g.n) * (cs + gap), y: gap + ((i / g.n) | 0) * (cs + gap) });
  const place = (e, i) => { const p = pos(i); e.style.transform = `translate(${p.x}px,${p.y}px)`; };
  function layout() {
    if (!g) return; const n = g.n; gap = n >= 7 ? 5 : n >= 6 ? 6 : 8; const vw = root.clientWidth || size.w, vh = root.clientHeight || size.h, bs = Math.max(220, Math.min(vw - 20, vh - (endless ? 330 : 270), 520)); cs = Math.floor((bs - gap * (n + 1)) / n);
    const tot = cs * n + gap * (n + 1); board.style.width = board.style.height = tot + 'px';
    board.querySelectorAll('.bc,.portal,.stone,.tile').forEach(e => { e.style.width = e.style.height = cs + 'px'; });
    board.querySelectorAll('.bc').forEach(e => place(e, +e.dataset.i));
    board.querySelectorAll('.portal').forEach(e => { const p = pos(+e.dataset.i); e.style.setProperty('--t', `translate(${p.x}px,${p.y}px)`); e.style.transform = `translate(${p.x}px,${p.y}px)`; });
    stoneEls.forEach((e, i) => place(e, i)); tileEls.forEach((e, id) => { if (e._i != null) place(e, e._i); e.style.fontSize = fs(e._v) + 'px'; });
  }
  const fs = v => Math.round(cs * (v >= 10000 ? .25 : v >= 1000 ? .3 : v >= 100 ? .38 : .46));
  ctx.onResize(s => { size = { w: s.w, h: s.h }; layout(); });
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => layout()) : null; if (ro) ro.observe(root);
  function styleTile(e, v, fz) { const p = palFor(v); e.style.background = p[0]; e.style.color = p[1]; e.style.fontSize = fs(v) + 'px'; e.firstChild.textContent = v; e._v = v; e.classList.toggle('fz', !!fz); }
  function build() {
    board.textContent = ''; tileEls.clear(); stoneEls.clear(); const n = g.n;
    for (let i = 0; i < g.N; i++) { const c = mk('div', 'bc'); c.dataset.i = i; board.append(c); }
    const cols = ['#38e1ff', '#ff5ca8', '#ffd23a']; let pi = 0;
    for (let i = 0; i < g.N; i++) if (g.por[i] >= 0 && i < g.por[i]) { const col = cols[pi++ % 3]; for (const j of [i, g.por[i]]) { const p = mk('div', 'portal'); p.dataset.i = j; p.style.background = `conic-gradient(from 0deg,${col},transparent 30%,${col} 55%,transparent 80%,${col}),radial-gradient(circle,#000 30%,transparent 31%)`; p.style.boxShadow = `0 0 16px ${col}`; p.style.maskImage = 'radial-gradient(circle,transparent 28%,#000 30%)'; p.style.webkitMaskImage = p.style.maskImage; board.append(p); } }
    for (let i = 0; i < g.N; i++) if (g.stone[i]) addStone(i);
    for (let i = 0; i < g.N; i++) if (g.v[i]) addTile(g.id[i], i, g.v[i], g.fz[i], false);
    layout(); renderHud();
  }
  function addStone(i) { const e = mk('div', 'stone h' + g.stone[i]); board.append(e); stoneEls.set(i, e); e.style.width = e.style.height = cs + 'px'; if (g.n) place(e, i); }
  function addTile(id, i, v, fz, anim) { const e = mk('div', 'tile' + (anim ? ' spawn' : '')); e.append(mk('span')); e.style.width = e.style.height = cs + 'px'; board.append(e); styleTile(e, v, fz); e._i = i; place(e, i); tileEls.set(id, e); return e; }
  function sync(o) {
    // animate events then reconcile with state
    const n = g.n; if (o) {
      for (const ev of o.events) { const e = tileEls.get(ev.id); if (!e) continue; e._i = ev.to; place(e, ev.to); if (ev.into) { e.classList.add('gone'); setTimeout(() => { e.remove(); }, 130); tileEls.delete(ev.id); } }
      for (const j of o.broke || []) { const e = stoneEls.get(j); if (e) { e.classList.add('brk'); setTimeout(() => e.remove(), 220); stoneEls.delete(j); } }
      for (const j of o.hurt || []) { const e = stoneEls.get(j); if (e) { e.className = 'stone h1 dmg'; } }
            if (o.spawn) addTile(o.spawn.id, o.spawn.cell, o.spawn.val, 0, true);
    }
    const live = new Set();
    for (let i = 0; i < g.N; i++) if (g.v[i]) { live.add(g.id[i]); let e = tileEls.get(g.id[i]); if (!e) e = addTile(g.id[i], i, g.v[i], g.fz[i], false); e._i = i; place(e, i); if (e._v !== g.v[i]) { styleTile(e, g.v[i], g.fz[i]); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); } else if (!!g.fz[i] !== e.classList.contains('fz')) e.classList.toggle('fz', !!g.fz[i]); }
    tileEls.forEach((e, id) => { if (!live.has(id) && !e.classList.contains('gone')) { e.remove(); tileEls.delete(id); } });
    stoneEls.forEach((e, i) => { if (!g.stone[i]) { e.remove(); stoneEls.delete(i); } });
    renderHud();
  }
  function progress() { const q = g.spec.goal; if (q.type === 'tile') return Math.min(1, Math.log2(Math.max(2, maxTile(g))) / Math.log2(q.v)); if (q.type === 'score') return Math.min(1, g.score / q.score); if (q.type === 'make') return Math.min(1, g.made / q.count); if (q.type === 'clear') return 1 - obstacles(g) / Math.max(1, q.count); return 0; }
  function renderHud() {
    const q = g.spec.goal, left = movesLeft(g);
    classic.style.display = endless ? '' : 'none'; bS.style.display = bR.style.display = endless ? 'none' : ''; root.classList.toggle('classic', endless);
    bBack.textContent = endless ? 'Challenges' : 'Map';
    gtx.textContent = goalText(q) + (q.type === 'make' ? '  (' + g.made + '/' + q.count + ')' : q.type === 'score' ? '  (' + g.score + ')' : q.type === 'clear' ? '  (' + obstacles(g) + ' left)' : '');
    const gv = q.v || 2; const p = palFor(q.type === 'tile' || q.type === 'make' ? gv : 2); sw.style.background = p[0]; sw.style.color = p[1]; sw.textContent = q.v || (q.type === 'score' ? 'S' : q.type === 'clear' ? '' : '');
    barI.style.width = (progress() * 100) + '%'; bar.style.display = q.type === 'endless' ? 'none' : '';
    mv.className = 'mq-mv' + (left <= 5 ? ' low' : ''); mv.innerHTML = q.type === 'endless' ? '<b>' + g.score + '</b><small>SCORE</small>' : '<b>' + left + '</b><small>MOVES</small>';
    if (endless) {
      scN.textContent = g.score; scB.textContent = Math.max(g.score, save.get('endless.best', {})[g.n] || 0);
      szB.forEach((b, i) => b.classList.toggle('on', CLASSIC_SIZES[i] === g.n));
      const on = save.get('opt.undo', true); bOpt.textContent = on ? 'Undo: on' : 'Undo: off'; bU.style.display = on ? '' : 'none';
    } else bU.style.display = '';
    goal.style.display = endless ? 'none' : ''; scores.style.display = hint.style.display = endless ? '' : 'none';
    tT.textContent = endless ? 'Merge to 2048' : 'Level ' + g.spec.level; tS.textContent = endless ? 'Equal tiles combine' : g.n + ' by ' + g.n + (q.type !== 'endless' ? '  ·  score ' + g.score : '');
    if (endless) { bU.textContent = 'Undo last move'; bU.disabled = !undos.length; return; }
    const iv = inv(); const lab = (b, name, k, cap) => { b.textContent = name; const c = mk('b', '', iv[k]); b.append(c); b.disabled = iv[k] <= 0 || uses[k] >= 3 || !!g.over; };
    lab(bU, 'Undo', 'u'); lab(bS, 'Shuffle', 's'); lab(bR, 'Remove', 'r'); bR.classList.toggle('on', removeMode);
  }
  function toast(t) { const e = mk('div', 'mq-toast', t); game.append(e); setTimeout(() => e.remove(), 1600); }
  function earn(kind) { const iv = inv(); if (iv[kind] < 9) { iv[kind]++; setInv(iv); toast('Earned ' + ({ u: 'an Undo', s: 'a Shuffle', r: 'a Remove' })[kind]); } }
  function useBoost(k) {
    if (!g || g.over) return; if (endless) { if (k !== 'u' || !undos.length) return; restore(g, undos.pop()); ending = false; resetTiles(); ctx.sfx('whoosh'); keep(); return; }
    const iv = inv(); if (iv[k] <= 0 || uses[k] >= 3) { ctx.sfx('bad'); return; }
    if (k === 'u') { if (!undos.length) { ctx.sfx('bad'); return; } restore(g, undos.pop()); iv.u--; uses.u++; setInv(iv); resetTiles(); ctx.sfx('whoosh'); }
    else if (k === 's') { undos.push(snap(g)); shuffleTiles(g); iv.s--; uses.s++; setInv(iv); sync(null); ctx.sfx('whoosh'); }
    else { removeMode = !removeMode; ctx.sfx('tap'); }
    renderHud();
  }
  function resetTiles() { tileEls.forEach(e => e.remove()); tileEls.clear(); stoneEls.forEach(e => e.remove()); stoneEls.clear(); for (let i = 0; i < g.N; i++) if (g.stone[i]) addStone(i); sync(null); }
  board.addEventListener('pointerdown', e => {
    if (!g) return; const r = board.getBoundingClientRect();
    if (removeMode) { const x = e.clientX - r.left, y = e.clientY - r.top, c = Math.floor((x - gap / 2) / (cs + gap)), rr = Math.floor((y - gap / 2) / (cs + gap)); if (c >= 0 && c < g.n && rr >= 0 && rr < g.n) { const i = rr * g.n + c; if (g.v[i] && !g.fz[i]) { undos.push(snap(g)); removeTile(g, i); const iv = inv(); iv.r--; uses.r++; setInv(iv); removeMode = false; ctx.sfx('pop'); sync(null); } else ctx.sfx('bad'); } return; }
    board.setPointerCapture(e.pointerId); board._s = { x: e.clientX, y: e.clientY, done: false };
  });
  board.addEventListener('pointermove', e => { const s = board._s; if (!s || s.done) return; const dx = e.clientX - s.x, dy = e.clientY - s.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return; s.done = true; act(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0)); });
  board.addEventListener('pointerup', () => { board._s = null; }); board.addEventListener('pointercancel', () => { board._s = null; });
  const keys = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, w: 0, d: 1, s: 2, a: 3, W: 0, D: 1, S: 2, A: 3 };
  const onKey = e => { if (!g || !(e.key in keys) || e.ctrlKey || e.metaKey) return; e.preventDefault(); act(keys[e.key]); };
  addEventListener('keydown', onKey);
  function act(dir) {
    if (!g || g.over || ending) return; const before = snap(g), merges0 = g.merges, max0 = maxTile(g), o = move(g, dir);
    if (!o) { ctx.sfx('bad'); board.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(' + ([1, 0, -1, 0][dir] * 4) + 'px)' }, { transform: 'translateX(0)' }], { duration: 120 }); return; }
    undos.push(before); if (undos.length > 40) undos.shift(); removeMode = false;
    ctx.sfx(g.merges > merges0 ? (maxTile(g) > max0 ? 'good' : 'pop') : 'tap'); sync(o);
    const xp = save.get('xp', 0) + (g.merges - merges0); const kinds = ['u', 's', 'r']; if (Math.floor(xp / 25) > Math.floor((xp - (g.merges - merges0)) / 25)) earn(kinds[Math.floor(xp / 25) % 3]); save.set('xp', xp);
    if (endless) {
      const b = save.get('endless.best', {}); if (g.score > (b[g.n] || 0)) { b[g.n] = g.score; save.set('endless.best', b); } keep(); renderHud();
      if (!g.over && maxTile(g) >= 2048 && Math.max(...before.v) < 2048) reached2048();
    }
    if (g.over) finish();
  }
  function reached2048() {
    ending = true; ctx.sfx('win');
    const ov = mk('div', 'mq-over'), card = mk('div', 'mq-card'), row = mk('div', 'row'), go = mk('button', 'btn primary lg', 'Keep going'), nw = mk('button', 'btn', 'New game');
    go.onclick = () => { ov.remove(); ending = false; }; nw.onclick = () => { ov.remove(); startEndless(g.n, true); };
    row.append(go, nw); card.append(mk('h3', '', 'You made 2048'), mk('p', '', 'Score ' + g.score), row); ov.append(card); game.append(ov);
  }
  function finish() {
    const win = g.over === 'won'; ending = true; ctx.sfx(win ? 'win' : 'lose'); const sp = g.spec;
    let stars = 0; if (win) { const frac = movesLeft(g) / sp.limit; stars = frac >= 0.3 ? 3 : frac >= 0.12 ? 2 : 1; ls.complete(sp.level, stars); earn('u'); if (stars === 3) earn('r'); }
    setTimeout(() => {
      if (!alive) return; const ov = mk('div', 'mq-over'), card = mk('div', 'mq-card'); ov.append(card);
      if (endless) card.append(mk('h3', '', 'No moves left'), mk('p', '', 'Score ' + g.score + '  ·  best tile ' + maxTile(g)));
      else card.append(mk('h3', '', win ? 'Level ' + sp.level + ' complete' : g.moves >= sp.limit ? 'Out of moves' : 'No moves left'), mk('p', '', win ? movesLeft(g) + ' moves to spare' : goalText(sp.goal)));
      if (win) { const st = mk('div', 'stars'); for (let i = 0; i < 3; i++) { const w = mk('span'); w.innerHTML = STAR; const s = w.firstChild; s.style.setProperty('--i', i); if (i < stars) s.classList.add('f'); st.append(s); } card.append(st); }
      const row = mk('div', 'row');
      if (win && sp.level < 100) { const n = mk('button', 'btn primary lg', 'Next level'); n.onclick = () => { ov.remove(); startLevel(sp.level + 1); }; row.append(n); }
      const r = mk('button', win ? 'btn' : 'btn primary lg', endless ? 'Play again' : win ? 'Play again' : 'Try again'); r.onclick = () => { ov.remove(); endless ? startEndless(g.n, true) : startLevel(sp.level, true); }; row.append(r);
      const m = mk('button', 'btn ghost', endless ? 'Challenges' : 'Level map'); m.onclick = () => { ov.remove(); leave(); }; row.append(m); card.append(row); game.append(ov);
    }, win ? 600 : 500);
  }
  function begin(spec, isEnd, fresh) {
    const o = game.querySelector('.mq-over'); if (o) o.remove();
    endless = isEnd; if (fresh) attempt++; g = newGame(spec, isEnd ? (Math.random() * 1e6) | 0 : attempt); undos = []; uses = { u: 0, s: 0, r: 0 }; removeMode = false; ending = false;
    if (isEnd && !fresh) { const s = save.get('classic.' + spec.n, null); if (s && s.v && s.v.length === g.N) restore(g, s); }
    if (isEnd) { save.set('classic.size', spec.n); wrap.style.display = ''; }
    root.classList.add('playing'); mkHow(); layout(); build();
  }
  function startLevel(l, fresh) { begin(levelSpec(l), false, fresh); }
  function startEndless(n, fresh) { begin(endlessSpec(n), true, !!fresh); }
  function leave() { keep(); root.classList.remove('playing'); g = null; endless = false; const o = game.querySelector('.mq-over'); if (o) o.remove(); ls.refresh(); }
  startEndless(CLASSIC_SIZES.includes(save.get('classic.size', 4)) ? save.get('classic.size', 4) : 4);
  return { destroy() { keep(); alive = false; removeEventListener('keydown', onKey); ro && ro.disconnect(); how && how.close(); ls && ls.destroy(); root.remove(); } };
}

const SPEC = {
  id: 'merge-quest', title: 'Merge Quest', tagline: 'Classic merging, plus 100 challenges', cat: 'puzzle', kind: 'solo',
  how: 'Swipe to slide tiles. Equal tiles merge and double. Classic play runs until the board locks, on 3x3 to 6x6. In Challenges each level sets a goal and a move limit: reach a tile, hit a score, make a number of merges or clear obstacles. Stone, ice and portals join in as you go.',
  colors: ['#eab308', '#3d2a04'], players: { min: 1, max: 1 }, modes: [],
  cover() {
    const tiles = [[0, 0, 2], [1, 0, 4], [2, 0, 8], [3, 0, 16], [0, 1, 128], [1, 1, 64], [2, 1, 32], [3, 1, 4], [0, 2, 256], [1, 2, 2], [3, 2, 64], [0, 3, 512], [2, 3, 8], [3, 3, 1024]];
    let t = ''; const s = 92, g = 12, ox = 256 - (4 * s + 3 * g) / 2;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) t += `<rect x="${ox + c * (s + g)}" y="${ox + r * (s + g)}" width="${s}" height="${s}" rx="16" fill="#000" opacity=".28"/>`;
    for (const [c, r, v] of tiles) { const p = palFor(v), x = ox + c * (s + g), y = ox + r * (s + g), id = 'g' + v; t += `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p[0]}"/><stop offset="1" stop-color="${p[1]}"/></linearGradient></defs><rect x="${x}" y="${y}" width="${s}" height="${s}" rx="16" fill="url(#${id})" filter="url(#sh)"/><rect x="${x + 6}" y="${y + 5}" width="${s - 12}" height="14" rx="7" fill="#fff" opacity=".28"/><circle cx="${x + s / 2}" cy="${y + s / 2 + 6}" r="${8 + Math.log2(v) * 2.2}" fill="${p[2]}" opacity=".22"/>`; }
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eab308"/><stop offset="1" stop-color="#2d1c02"/></linearGradient><filter id="sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="8" stdDeviation="7" flood-opacity=".5"/></filter></defs><rect width="512" height="512" fill="url(#bg)"/><circle cx="430" cy="70" r="200" fill="#fff" opacity=".08"/><rect x="${ox - 16}" y="${ox - 16}" width="${4 * s + 3 * g + 32}" height="${4 * s + 3 * g + 32}" rx="30" fill="#1b1230" stroke="#fff" stroke-opacity=".15"/>${t}</svg>`;
  },
  mount
};
SPEC.logic = { rng, levelSpec, endlessSpec, newGame, move, slide, clone, snap, restore, goalMet, botMove, movesLeft, canMove, shuffleTiles, removeTile, maxTile, obstacles, ADJ, DIRS, SIZES };
if (typeof document !== 'undefined') Arcade.css(CSS);
Arcade.register(SPEC);
})();
