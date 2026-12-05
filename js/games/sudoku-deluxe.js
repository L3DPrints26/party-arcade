(function () {
'use strict';
/* ---------------- engine (pure, testable) ---------------- */
function rng(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const ROWS = [], COLS = [], BOXES = [], UNITS = [], PEERS = [], PEERSET = [];
for (let i = 0; i < 9; i++) { ROWS.push([]); COLS.push([]); BOXES.push([]); }
for (let c = 0; c < 81; c++) { const r = (c / 9) | 0, k = c % 9, b = ((r / 3) | 0) * 3 + ((k / 3) | 0); ROWS[r].push(c); COLS[k].push(c); BOXES[b].push(c); }
UNITS.push(...ROWS, ...COLS, ...BOXES);
const rowOf = c => (c / 9) | 0, colOf = c => c % 9, boxOf = c => ((rowOf(c) / 3) | 0) * 3 + ((colOf(c) / 3) | 0);
for (let c = 0; c < 81; c++) {
  const s = new Set([...ROWS[rowOf(c)], ...COLS[colOf(c)], ...BOXES[boxOf(c)]]); s.delete(c);
  PEERS.push([...s]); const f = new Uint8Array(81); s.forEach(x => f[x] = 1); PEERSET.push(f);
}
const POP = new Uint8Array(512); for (let i = 1; i < 512; i++) POP[i] = POP[i >> 1] + (i & 1);
const BIT = d => 1 << (d - 1);
const digitsOf = m => { const o = []; for (let d = 1; d <= 9; d++) if (m & BIT(d)) o.push(d); return o; };
const nm = c => 'R' + (rowOf(c) + 1) + 'C' + (colOf(c) + 1);
const TECH = ['', 'Naked single', 'Hidden single', 'Locked candidates', 'Subset', 'Fish', 'Wing'];
const TIERS = ['Easy', 'Medium', 'Hard', 'Expert', 'Fiendish'];
const TIER_RANK = [1, 2, 3, 4, 6];
const PAR = [420, 600, 840, 1200, 1680];

function newState(vals) {
  const v = Int8Array.from(vals), cand = new Int16Array(81);
  const ur = new Int16Array(9), uc = new Int16Array(9), ub = new Int16Array(9);
  for (let c = 0; c < 81; c++) if (v[c]) { const b = BIT(v[c]); ur[rowOf(c)] |= b; uc[colOf(c)] |= b; ub[boxOf(c)] |= b; }
  for (let c = 0; c < 81; c++) cand[c] = v[c] ? 0 : 511 & ~(ur[rowOf(c)] | uc[colOf(c)] | ub[boxOf(c)]);
  return { v, cand };
}
function place(st, c, d) { st.v[c] = d; st.cand[c] = 0; const b = ~BIT(d); for (const p of PEERS[c]) st.cand[p] &= b; }
function unitName(u) { return u < 9 ? 'row ' + (u + 1) : u < 18 ? 'column ' + (u - 8) : 'box ' + (u - 17); }

// Returns the easiest next logical step or null. cap = highest technique rank to try.
function findStep(st, cap) {
  const { v, cand } = st;
  for (let c = 0; c < 81; c++) if (!v[c] && POP[cand[c]] === 1) { const d = digitsOf(cand[c])[0]; return { rank: 1, kind: 'place', cell: c, d, cells: [] }; }
  if (cap < 2) return null;
  for (let u = 0; u < 27; u++) {
    let once = 0, twice = 0; const U = UNITS[u];
    for (const c of U) if (!v[c]) { const m = cand[c]; twice |= once & m; once |= m; }
    const uq = once & ~twice;
    if (uq) { const d = digitsOf(uq)[0]; for (const c of U) if (!v[c] && (cand[c] & BIT(d))) return { rank: 2, kind: 'place', cell: c, d, unit: u, cells: [] }; }
  }
  if (cap < 3) return null;
  // locked candidates
  for (let b = 0; b < 9; b++) for (let d = 1; d <= 9; d++) {
    const bit = BIT(d); let rm = 0, cm = 0, n = 0;
    for (const c of BOXES[b]) if (cand[c] & bit) { rm |= 1 << rowOf(c); cm |= 1 << colOf(c); n++; }
    if (n < 2) continue;
    for (const [m, UL, f] of [[rm, ROWS, rowOf], [cm, COLS, colOf]]) if (POP[m] === 1) {
      const idx = Math.log2(m) | 0, el = [];
      for (const c of UL[idx]) if (boxOf(c) !== b && (cand[c] & bit)) el.push([c, bit]);
      if (el.length) return { rank: 3, kind: 'elim', tech: 'pointing', d, unit: b, line: (UL === ROWS ? idx : 9 + idx), elims: el, cells: BOXES[b].filter(c => cand[c] & bit) };
    }
  }
  for (let u = 0; u < 18; u++) for (let d = 1; d <= 9; d++) {
    const bit = BIT(d); let bm = 0, n = 0;
    for (const c of UNITS[u]) if (cand[c] & bit) { bm |= 1 << boxOf(c); n++; }
    if (n < 2 || POP[bm] !== 1) continue;
    const b = Math.log2(bm) | 0, el = [];
    for (const c of BOXES[b]) if (!UNITS[u].includes(c) && (cand[c] & bit)) el.push([c, bit]);
    if (el.length) return { rank: 3, kind: 'elim', tech: 'claiming', d, unit: u, box: b, elims: el, cells: UNITS[u].filter(c => cand[c] & bit) };
  }
  if (cap < 4) return null;
  for (let u = 0; u < 27; u++) {
    const U = UNITS[u], emp = U.filter(c => !v[c]);
    for (let i = 0; i < emp.length; i++) for (let j = i + 1; j < emp.length; j++) {
      const a = emp[i], b = emp[j], un = cand[a] | cand[b];
      if (POP[un] === 2 && POP[cand[a]] >= 2 && POP[cand[b]] >= 2) {
        const el = []; for (const c of emp) if (c !== a && c !== b && (cand[c] & un)) el.push([c, cand[c] & un]);
        if (el.length) return { rank: 4, kind: 'elim', tech: 'naked pair', unit: u, mask: un, elims: el, cells: [a, b] };
      }
      for (let k = j + 1; k < emp.length; k++) {
        const e = emp[k], u3 = un | cand[e];
        if (POP[u3] === 3 && POP[cand[a]] >= 2 && POP[cand[b]] >= 2 && POP[cand[e]] >= 2) {
          const el = []; for (const c of emp) if (c !== a && c !== b && c !== e && (cand[c] & u3)) el.push([c, cand[c] & u3]);
          if (el.length) return { rank: 4, kind: 'elim', tech: 'naked triple', unit: u, mask: u3, elims: el, cells: [a, b, e] };
        }
      }
    }
    for (let d1 = 1; d1 <= 9; d1++) for (let d2 = d1 + 1; d2 <= 9; d2++) {
      const b1 = BIT(d1), b2 = BIT(d2), c1 = emp.filter(c => cand[c] & b1), c2 = emp.filter(c => cand[c] & b2);
      if (c1.length === 2 && c2.length === 2 && c1[0] === c2[0] && c1[1] === c2[1]) {
        const keep = b1 | b2, el = []; for (const c of c1) if (cand[c] & ~keep) el.push([c, cand[c] & ~keep]);
        if (el.length) return { rank: 4, kind: 'elim', tech: 'hidden pair', unit: u, mask: keep, elims: el, cells: c1 };
      }
    }
  }
  if (cap < 5) return null;
  for (let n = 2; n <= 3; n++) {
    if (n === 3 && cap < 6) break;
    for (const byRow of [true, false]) for (let d = 1; d <= 9; d++) {
      const bit = BIT(d), L = byRow ? ROWS : COLS, X = byRow ? colOf : rowOf, lines = [];
      for (let i = 0; i < 9; i++) { let m = 0, k = 0; for (const c of L[i]) if (cand[c] & bit) { m |= 1 << X(c); k++; } if (k >= 2 && k <= n) lines.push([i, m]); }
      const pick = (start, chosen, mask) => {
        if (chosen.length === n) return POP[mask] === n ? { chosen, mask } : null;
        for (let i = start; i < lines.length; i++) { const r = pick(i + 1, chosen.concat(lines[i][0]), mask | lines[i][1]); if (r) return r; }
        return null;
      };
      const r = pick(0, [], 0);
      if (r) {
        const el = [], cs = [];
        for (let j = 0; j < 9; j++) if (r.mask & (1 << j)) for (const c of (byRow ? COLS : ROWS)[j]) {
          const li = byRow ? rowOf(c) : colOf(c);
          if (r.chosen.includes(li)) { if (cand[c] & bit) cs.push(c); } else if (cand[c] & bit) el.push([c, bit]);
        }
        if (el.length) return { rank: n === 2 ? 5 : 6, kind: 'elim', tech: n === 2 ? 'x-wing' : 'swordfish', d, byRow, lines: r.chosen, elims: el, cells: cs };
      }
    }
  }
  if (cap < 6) return null;
  for (let p = 0; p < 81; p++) if (!v[p] && POP[cand[p]] === 2) {
    const [a, b] = digitsOf(cand[p]);
    for (const w1 of PEERS[p]) if (!v[w1] && POP[cand[w1]] === 2 && (cand[w1] & BIT(a)) && !(cand[w1] & BIT(b))) {
      const cc = cand[w1] & ~BIT(a), z = cc;
      for (const w2 of PEERS[p]) if (w2 !== w1 && !v[w2] && cand[w2] === (BIT(b) | z) && POP[cand[w2]] === 2) {
        const el = []; for (let c = 0; c < 81; c++) if (!v[c] && c !== w1 && c !== w2 && PEERSET[c][w1] && PEERSET[c][w2] && (cand[c] & z)) el.push([c, z]);
        if (el.length) return { rank: 6, kind: 'elim', tech: 'xy-wing', pivot: p, d: digitsOf(z)[0], elims: el, cells: [p, w1, w2] };
      }
    }
  }
  return null;
}
function applyStep(st, s) { if (s.kind === 'place') place(st, s.cell, s.d); else for (const [c, m] of s.elims) st.cand[c] &= ~m; }
// Solve with logic. Returns {solved, maxRank, counts}
function rate(vals, cap) {
  const st = newState(vals); cap = cap || 6; let maxRank = 0; const counts = [0, 0, 0, 0, 0, 0, 0];
  for (let guard = 0; guard < 800; guard++) {
    let done = true; for (let c = 0; c < 81; c++) if (!st.v[c]) { done = false; if (!st.cand[c]) return { solved: false, maxRank, counts }; }
    if (done) return { solved: true, maxRank, counts, grid: st.v };
    const s = findStep(st, cap); if (!s) return { solved: false, maxRank, counts };
    if (s.rank > maxRank) maxRank = s.rank; counts[s.rank]++; applyStep(st, s);
  }
  return { solved: false, maxRank, counts };
}
// Backtracking solution counter (independent of the logic solver).
function countSolutions(vals, limit) {
  const v = Int8Array.from(vals), rm = new Int16Array(9), cm = new Int16Array(9), bm = new Int16Array(9); let n = 0;
  for (let c = 0; c < 81; c++) if (v[c]) { const b = BIT(v[c]); if ((rm[rowOf(c)] | cm[colOf(c)] | bm[boxOf(c)]) & b) return 0; rm[rowOf(c)] |= b; cm[colOf(c)] |= b; bm[boxOf(c)] |= b; }
  (function go() {
    let best = -1, bc = 10, bmask = 0;
    for (let c = 0; c < 81; c++) if (!v[c]) { const m = 511 & ~(rm[rowOf(c)] | cm[colOf(c)] | bm[boxOf(c)]), k = POP[m]; if (k < bc) { bc = k; best = c; bmask = m; if (k <= 1) break; } }
    if (best < 0) { n++; return; }
    for (let d = 1; d <= 9 && n < limit; d++) if (bmask & BIT(d)) {
      const b = BIT(d), r = rowOf(best), k = colOf(best), x = boxOf(best);
      v[best] = d; rm[r] |= b; cm[k] |= b; bm[x] |= b; go(); v[best] = 0; rm[r] &= ~b; cm[k] &= ~b; bm[x] &= ~b;
    }
  })();
  return n;
}
function randomSolution(r) {
  const v = new Int8Array(81), rm = new Int16Array(9), cm = new Int16Array(9), bm = new Int16Array(9);
  function go(c) {
    if (c === 81) return true;
    const ds = [1, 2, 3, 4, 5, 6, 7, 8, 9]; for (let i = 8; i > 0; i--) { const j = (r() * (i + 1)) | 0; [ds[i], ds[j]] = [ds[j], ds[i]]; }
    for (const d of ds) { const b = BIT(d); if ((rm[rowOf(c)] | cm[colOf(c)] | bm[boxOf(c)]) & b) continue;
      v[c] = d; rm[rowOf(c)] |= b; cm[colOf(c)] |= b; bm[boxOf(c)] |= b;
      if (go(c + 1)) return true;
      v[c] = 0; rm[rowOf(c)] &= ~b; cm[colOf(c)] &= ~b; bm[boxOf(c)] &= ~b; }
    return false;
  }
  go(0); return v;
}
const CLUE_RANGE = [[44, 34], [36, 28], [32, 25], [28, 23], [0, 0]];
function puzzleAttempt(tier, idx, seed, attempt) {
  const cap = TIER_RANK[tier], [hi, lo] = CLUE_RANGE[tier], target = Math.round(hi + (lo - hi) * (idx / 39));
    const r = rng(seed * 7 + attempt * 977 + 13), sol = randomSolution(r), vals = Int8Array.from(sol);
    const order = []; for (let i = 0; i <= 40; i++) order.push(i); for (let i = 40; i > 0; i--) { const j = (r() * (i + 1)) | 0; [order[i], order[j]] = [order[j], order[i]]; }
    let clues = 81, rt = null;
    for (const floor of [target, 0]) {
      for (const k of order) {
        const k2 = 80 - k, n = k === k2 ? 1 : 2; if (clues - n < floor || !vals[k]) continue;
        const a = vals[k], b = vals[k2]; vals[k] = 0; vals[k2] = 0;
        if (rate(vals, cap).solved) clues -= n; else { vals[k] = a; vals[k2] = b; }
      }
      rt = rate(vals, cap); if (tier === 4 || rt.maxRank === cap) break;
    }
    const ok = tier < 4 ? rt.maxRank === cap : (rt.maxRank >= 5 && (idx < 14 || rt.maxRank === 6 || rt.counts[5] >= 2));
  return { ok, cap, puz: vals.join(''), sol: sol.join(''), clues, rank: rt.maxRank, attempts: attempt + 1 };
}
const closer = (a, b) => !b || Math.abs(a.rank - a.cap) < Math.abs(b.rank - b.cap) ? a : b;
function genPuzzle(tier, idx, seed) {
  let best = null;
  for (let attempt = 0; attempt < 200; attempt++) { const out = puzzleAttempt(tier, idx, seed, attempt); if (out.ok) return out; best = closer(out, best); }
  return best;
}
const DAILY_TIER = [4, 0, 1, 1, 2, 3, 4];
function levelInfo(n) { const t = ((n - 1) / 40) | 0, i = (n - 1) % 40; return { tier: t, idx: i, seed: n * 104729 + 12345 }; }
function genLevel(n) { const l = levelInfo(n); return Object.assign(genPuzzle(l.tier, l.idx, l.seed), { tier: l.tier }); }
function dateKey(d) { d = d || new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
function genDaily(key, dow) { const t = DAILY_TIER[dow], seed = key * 31 + 7; return Object.assign(genPuzzle(t, (key % 40), seed), { tier: t }); }

function explain(s, st) {
  const D = s.d;
  switch (s.tech || s.kind) {
    case 'place': if (s.rank === 1) return nm(s.cell) + ' can only be ' + D + ': every other digit already appears in its row, column or box (naked single).';
      return 'In ' + unitName(s.unit) + ', the digit ' + D + ' has only one place left: ' + nm(s.cell) + ' (hidden single).';
    case 'pointing': return 'In box ' + (s.unit + 1) + ', the ' + D + ' must sit in ' + unitName(s.line) + '. So ' + D + ' can be removed from the rest of that line: ' + s.elims.map(e => nm(e[0])).join(', ') + ' (pointing).';
    case 'claiming': return 'In ' + unitName(s.unit) + ', every ' + D + ' falls inside box ' + (s.box + 1) + '. Remove ' + D + ' from the other cells of the box: ' + s.elims.map(e => nm(e[0])).join(', ') + ' (claiming).';
    case 'naked pair': case 'naked triple': return nm(s.cells[0]) + ' and the other highlighted cells hold only ' + digitsOf(s.mask).join(', ') + ' between them in ' + unitName(s.unit) + '. Those digits cannot go anywhere else there (' + s.tech + ').';
    case 'hidden pair': return 'In ' + unitName(s.unit) + ', digits ' + digitsOf(s.mask).join(' and ') + ' appear only in the two highlighted cells, so those cells can hold nothing else (hidden pair).';
    case 'x-wing': case 'swordfish': return (s.tech === 'x-wing' ? 'X-Wing' : 'Swordfish') + ' on ' + D + ': in ' + s.lines.map(l => (s.byRow ? 'row ' : 'column ') + (l + 1)).join(', ') + ' the ' + D + ' is confined to the same ' + (s.byRow ? 'columns' : 'rows') + '. Remove ' + D + ' from the other cells of those ' + (s.byRow ? 'columns' : 'rows') + '.';
    case 'xy-wing': return 'XY-Wing: ' + nm(s.cells[0]) + ' is the pivot with two candidates, and each wing shares one of them. Either way a wing becomes ' + D + ', so ' + D + ' is removed from the cells that see both wings.';
  }
  return '';
}

/* ---------------- UI ---------------- */
function fmt(t) { t = Math.max(0, t | 0); return ((t / 60) | 0) + ':' + String(t % 60).padStart(2, '0'); }
const CSS = `
.g-sudoku-deluxe{position:absolute;inset:0;color:var(--text);font-family:var(--font);user-select:none;-webkit-user-select:none}
.g-sudoku-deluxe .sd-map{position:absolute;inset:0;display:flex;flex-direction:column}
.g-sudoku-deluxe .sd-host{position:relative;flex:1;min-height:0}
.g-sudoku-deluxe .sd-daily{flex:none;margin:10px 14px 0;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;border-radius:16px;background:linear-gradient(135deg,color-mix(in srgb,var(--accent) 30%,var(--surface-2)),var(--surface-2));border:1px solid var(--line-2);z-index:2}
.g-sudoku-deluxe .sd-daily b{display:block;font-size:15px;letter-spacing:-.02em}.g-sudoku-deluxe .sd-daily small{color:var(--muted);font-size:12.5px}
.g-sudoku-deluxe .sd-game{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;gap:8px;padding:8px 8px calc(10px + var(--bot));overflow:hidden}
.g-sudoku-deluxe.playing .sd-game{display:flex}.g-sudoku-deluxe.playing.maps .sd-map{display:none}
.g-sudoku-deluxe .sd-top{display:flex;align-items:center;justify-content:space-between;width:100%;gap:6px}
.g-sudoku-deluxe .sd-top .mid{text-align:center;line-height:1.15}.g-sudoku-deluxe .sd-top .mid b{font-size:15px;font-weight:800;letter-spacing:-.02em}.g-sudoku-deluxe .sd-top .mid small{display:block;color:var(--muted);font-size:12px;font-variant-numeric:tabular-nums}
.g-sudoku-deluxe .sd-body{display:flex;flex-direction:column;align-items:center;gap:8px;width:100%;flex:1;min-height:0}
.g-sudoku-deluxe.wide .sd-body{flex-direction:row;justify-content:center;align-items:center;gap:24px}
.g-sudoku-deluxe .sd-side{display:flex;flex-direction:column;gap:8px;align-items:center}
.g-sudoku-deluxe .sd-board{display:grid;grid-template-columns:repeat(9,1fr);grid-template-rows:repeat(9,1fr);background:#0a1030;border:3px solid color-mix(in srgb,var(--accent) 55%,#8fa0e0);border-radius:12px;overflow:hidden;box-shadow:0 18px 44px rgba(0,0,0,.45),0 0 0 1px rgba(255,255,255,.04) inset;flex:none}
.g-sudoku-deluxe .c{position:relative;display:grid;place-items:center;border-right:1px solid rgba(160,180,255,.13);border-bottom:1px solid rgba(160,180,255,.13);background:linear-gradient(180deg,#141d45,#10183b);cursor:pointer;transition:background .12s}
.g-sudoku-deluxe .c.r3{border-right:2px solid color-mix(in srgb,var(--accent) 55%,#8fa0e0)}.g-sudoku-deluxe .c.b3{border-bottom:2px solid color-mix(in srgb,var(--accent) 55%,#8fa0e0)}
.g-sudoku-deluxe .c.rc{border-right:0}.g-sudoku-deluxe .c.bc{border-bottom:0}
.g-sudoku-deluxe .c.pe{background:linear-gradient(180deg,#1b2658,#161f4b)}
.g-sudoku-deluxe .c.sm{background:linear-gradient(180deg,color-mix(in srgb,var(--accent) 34%,#1b2658),color-mix(in srgb,var(--accent) 24%,#161f4b))}
.g-sudoku-deluxe .c.sel{background:linear-gradient(180deg,color-mix(in srgb,var(--accent) 70%,#fff 8%),color-mix(in srgb,var(--accent) 55%,#10183b));z-index:1;box-shadow:0 0 0 2px #fff inset}
.g-sudoku-deluxe .c .v{font-size:var(--fs);font-weight:500;color:#cdd7ff;font-variant-numeric:tabular-nums;line-height:1}
.g-sudoku-deluxe .c.g .v{color:#fff;font-weight:800}
.g-sudoku-deluxe .c.bad .v{color:#ff7b8a}.g-sudoku-deluxe .c.bad{background:linear-gradient(180deg,#4a1830,#3a1226)}
.g-sudoku-deluxe .c.sel.bad{background:linear-gradient(180deg,#a02a48,#7c2038)}
.g-sudoku-deluxe .c.hl{box-shadow:0 0 0 2px var(--warn) inset;}.g-sudoku-deluxe .c.tg{box-shadow:0 0 0 3px var(--good) inset}
.g-sudoku-deluxe .n{position:absolute;inset:1px;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);font-size:var(--nfs);color:#9fb0ee;line-height:1;pointer-events:none}
.g-sudoku-deluxe .n i{font-style:normal;display:grid;place-items:center}.g-sudoku-deluxe .n i.m{color:var(--warn);font-weight:800}
.g-sudoku-deluxe .c.pop .v{animation:sdpop .22s var(--ease)}@keyframes sdpop{0%{transform:scale(.4)}70%{transform:scale(1.18)}100%{transform:scale(1)}}
.g-sudoku-deluxe .sd-msg{min-height:44px;width:100%;display:flex;align-items:center;gap:10px;padding:8px 12px;border-radius:14px;background:var(--surface-2);border:1px solid var(--line-2);font-size:13.5px;line-height:1.35;color:#d6dcf6}
.g-sudoku-deluxe .sd-msg .btn{flex:none;min-height:36px;padding:0 14px}.g-sudoku-deluxe .sd-msg span{flex:1}
.g-sudoku-deluxe .sd-tools{display:flex;gap:6px;width:100%}
.g-sudoku-deluxe .tl{flex:1;min-height:48px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;border-radius:12px;background:var(--surface-2);border:1px solid var(--line);color:var(--text);font-size:11px;font-weight:650}
.g-sudoku-deluxe .tl svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.g-sudoku-deluxe .tl.on{background:var(--accent);color:var(--on-accent);border-color:transparent}.g-sudoku-deluxe .tl[disabled]{opacity:.4}
.g-sudoku-deluxe .sd-pad{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;width:100%}
.g-sudoku-deluxe .pd{min-height:50px;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;background:linear-gradient(180deg,var(--surface-3),var(--surface-2));border:1px solid var(--line-2);color:#fff;font-size:22px;font-weight:700;line-height:1;box-shadow:var(--shadow-1);transition:transform .1s}
.g-sudoku-deluxe .pd:active{transform:scale(.94)}.g-sudoku-deluxe .pd small{font-size:10px;font-weight:600;color:var(--muted);margin-top:3px}.g-sudoku-deluxe .pd.done{opacity:.28}
.g-sudoku-deluxe.wide .sd-pad{grid-template-columns:repeat(3,1fr);width:210px}.g-sudoku-deluxe.wide .sd-tools{width:210px;flex-wrap:wrap}.g-sudoku-deluxe.wide .tl{flex:1 1 30%}.g-sudoku-deluxe.wide .sd-msg{width:210px;flex-direction:column;align-items:stretch}
.g-sudoku-deluxe .sd-over{position:absolute;inset:0;z-index:15;display:grid;place-items:center;padding:20px;background:rgba(4,7,18,.82);animation:fade .25s var(--ease)}
.g-sudoku-deluxe .sd-card{width:100%;max-width:360px;padding:26px 20px 20px;border-radius:26px;text-align:center;background:linear-gradient(180deg,color-mix(in srgb,var(--accent) 18%,var(--surface-2)),var(--surface));border:1px solid var(--line-2);box-shadow:0 30px 70px rgba(0,0,0,.5)}
.g-sudoku-deluxe .sd-card h3{font-size:26px;font-weight:800;letter-spacing:-.03em;margin:0 0 4px}.g-sudoku-deluxe .sd-card p{margin:0 0 12px;color:var(--muted);font-size:14px}
.g-sudoku-deluxe .stars{display:flex;justify-content:center;gap:8px;margin:10px 0 14px}.g-sudoku-deluxe .stars svg{width:46px;height:46px;fill:rgba(160,180,255,.2);transform:scale(.6);opacity:0}
.g-sudoku-deluxe .stars svg.f{fill:var(--warn);filter:drop-shadow(0 0 8px rgba(255,200,87,.6));animation:sdst .5s var(--ease) forwards;animation-delay:calc(var(--i)*.18s)}.g-sudoku-deluxe .stars svg:not(.f){opacity:1;transform:scale(1)}
@keyframes sdst{0%{transform:scale(.2) rotate(-40deg);opacity:0}100%{transform:scale(1) rotate(0);opacity:1}}
.g-sudoku-deluxe .stat{display:flex;justify-content:space-around;margin:0 0 16px;font-variant-numeric:tabular-nums}.g-sudoku-deluxe .stat b{display:block;font-size:20px}.g-sudoku-deluxe .stat small{color:var(--muted);font-size:12px}
.g-sudoku-deluxe .sd-card .row{display:grid;gap:8px}
.g-sudoku-deluxe .sd-home{position:absolute;inset:0;overflow-y:auto;padding:16px 14px 24px}.g-sudoku-deluxe .sd-home>div{max-width:430px;margin:0 auto;display:grid;gap:10px}
.g-sudoku-deluxe .sd-home h2{margin:0;font-size:26px;font-weight:800;letter-spacing:-.03em;text-align:center}.g-sudoku-deluxe .sd-home .tier{display:flex;justify-content:space-between;align-items:center;min-height:48px}.g-sudoku-deluxe .sd-home .tier small{color:var(--muted);font-weight:500}
.g-sudoku-deluxe .sd-home .tier.primary small{color:inherit}.g-sudoku-deluxe .sd-set{display:grid;grid-template-columns:1fr 1fr;gap:8px}.g-sudoku-deluxe .sd-set .btn{font-size:13px;padding:0 6px}
.g-sudoku-deluxe .sd-back{flex:none;margin:8px 14px 0}.g-sudoku-deluxe .sd-map{display:none}.g-sudoku-deluxe.maps .sd-map{display:flex}.g-sudoku-deluxe.maps .sd-home,.g-sudoku-deluxe.playing .sd-home{display:none}
.g-sudoku-deluxe .gen{position:absolute;inset:0;display:grid;place-items:center;color:var(--muted);font-size:14px;z-index:14;background:var(--bg)}
`;
const STAR = '<svg viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2 6.3 20.3l1.2-6.4L2.8 9.5l6.4-.8z"/></svg>';
const IC = {
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>', redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 000 12h3"/>',
  erase: '<path d="M7 21h10"/><path d="M5 14l8-9 6 6-6 7H9z"/>', pen: '<path d="M4 20l1-5L16 4l4 4L9 19z"/><path d="M14 6l4 4"/>',
  hint: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z"/>', fill: '<path d="M4 4h16v16H4z"/><path d="M9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01"/>'
};
const svg = k => '<svg viewBox="0 0 24 24">' + IC[k] + '</svg>';

function mount(el, ctx) {
  const A = window.Arcade, save = ctx.save;
  const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const opt = k => save.get('opt.' + k, true);
  const SETTINGS = [['mistakes', 'Check mistakes'], ['peers', 'Highlight rows'], ['autonotes', 'Auto-clear notes'], ['timer', 'Show timer']];
  const root = mk('div', 'g-sudoku-deluxe'); el.append(root);
  const map = mk('div', 'sd-map'), host = mk('div', 'sd-host'), game = mk('div', 'sd-game');
  const dailyCard = mk('div', 'sd-daily'), home = mk('div', 'sd-home'), bHome = mk('button', 'btn sm sd-back', 'Back'); map.append(bHome, host); root.append(home, map, game);
  let genTimer = 0;
  let ls = null, S = null, timer = null, alive = true, how = null, size = { w: ctx.size.w, h: ctx.size.h };
  const cache = save.get('pz', {});
  const getPuzzle = (key, fn) => { if (cache[key]) return cache[key]; const p = fn(); cache[key] = { puz: p.puz, sol: p.sol, tier: p.tier }; save.set('pz', cache); return cache[key]; };

  function paintDaily() {
    const key = dateKey(), d = save.get('daily.' + key, null), st = save.get('daily.streak', { n: 0, last: 0 });
    dailyCard.textContent = '';
    const t = mk('div'); const b = mk('b', '', 'Daily puzzle'); const sm = mk('small', '', TIERS[DAILY_TIER[new Date().getDay()]] + (d ? '  ·  solved in ' + fmt(d.time) : '') + (st.n ? '  ·  streak ' + st.n : ''));
    t.append(b, sm); const btn = mk('button', 'btn primary sm', d ? 'Replay' : 'Play'); btn.onclick = () => startDaily();
    dailyCard.append(t, btn);
  }
  ls = A.ui.levelSelect(host, { count: 200, save, cols: 5, title: 'Challenges', onPick: l => startLevel(l) });
  bHome.onclick = () => { root.classList.remove('maps'); paintHome(); };
  function paintHome() {
    paintDaily(); home.textContent = ''; const box = mk('div'); home.append(box);
    const best = save.get('free.best', {}), cur = save.get('freeplay', null), last = save.get('free.tier', 0);
    box.append(mk('h2', '', 'Sudoku'));
    if (cur) { const b = mk('button', 'btn primary lg', 'Continue ' + TIERS[cur.tier] + '  ·  ' + fmt(cur.time)); b.onclick = () => resumeFree(cur); box.append(b); }
    TIERS.forEach((t, i) => { const b = mk('button', 'btn tier' + (!cur && i === last ? ' primary' : '')); b.append(mk('span', '', 'New ' + t + ' puzzle'), mk('small', '', best[i] ? 'Best ' + fmt(best[i]) : '')); b.onclick = () => startFree(i); box.append(b); });
    box.append(dailyCard);
    const ch = mk('button', 'btn', 'Challenges'); ch.onclick = () => { root.classList.add('maps'); ls.refresh(); }; box.append(ch);
    const set = mk('div', 'sd-set');
    SETTINGS.forEach(([k, l]) => { const b = mk('button', 'btn sm ghost', l + ': ' + (opt(k) ? 'on' : 'off')); b.onclick = () => { save.set('opt.' + k, !opt(k)); ctx.sfx('tap'); b.textContent = l + ': ' + (opt(k) ? 'on' : 'off'); }; set.append(b); });
    box.append(set);
  }

  /* ---- game screen DOM ---- */
  const top = mk('div', 'sd-top'), body = mk('div', 'sd-body'), boardEl = mk('div', 'sd-board'), side = mk('div', 'sd-side');
  const bBack = mk('button', 'btn ghost sm', 'Back'), bHelp = mk('button', 'btn ghost sm', 'Help'), mid = mk('div', 'mid');
  const tTitle = mk('b'), tSub = mk('small'); mid.append(tTitle, tSub); top.append(bBack, mid, bHelp);
  const msg = mk('div', 'sd-msg'), tools = mk('div', 'sd-tools'), pad = mk('div', 'sd-pad');
  side.append(msg, tools, pad); body.append(boardEl, side); game.append(top, body);
  const cells = [];
  for (let c = 0; c < 81; c++) {
    const e = mk('div', 'c' + (colOf(c) % 3 === 2 && colOf(c) < 8 ? ' r3' : '') + (rowOf(c) % 3 === 2 && rowOf(c) < 8 ? ' b3' : '') + (colOf(c) === 8 ? ' rc' : '') + (rowOf(c) === 8 ? ' bc' : ''));
    const v = mk('span', 'v'), n = mk('div', 'n'); for (let d = 1; d <= 9; d++) n.append(mk('i', '', d)); e.append(v, n);
    e.addEventListener('pointerdown', ev => { ev.preventDefault(); select(c); });
    boardEl.append(e); cells.push({ e, v, n, nd: [...n.children] });
  }
  const tl = {};
  [['undo', 'Undo', () => undo()], ['redo', 'Redo', () => redo()], ['erase', 'Erase', () => erase()], ['pen', 'Notes', () => { S.notes = !S.notes; paint(); }], ['fill', 'Fill', () => autoNotes()], ['hint', 'Hint', () => hint()]].forEach(([k, l, f]) => {
    const b = mk('button', 'tl'); b.innerHTML = svg(k) + '<span>' + l + '</span>'; b.onclick = () => { ctx.sfx('tap'); f(); }; tools.append(b); tl[k] = b;
  });
  const padB = [];
  for (let d = 1; d <= 9; d++) { const b = mk('button', 'pd'); b.append(document.createTextNode(String(d)), mk('small', '', '9')); b.onclick = () => enter(d); pad.append(b); padB.push(b); }
  const bMist = mk('button', 'pd'); bMist.style.fontSize = '12px'; pad.append(bMist);
  // quick toggle for mistake checking
  bMist.onclick = () => { save.set('opt.mistakes', !save.get('opt.mistakes', true)); paint(); };
  bBack.onclick = () => { leave(); }; bHelp.onclick = () => { mkHow(); how.show(); };
  const mkHow = () => { if (!how) how = A.ui.howTo(game, { key: 'sudoku', title: 'How to play', steps: ['Fill every row, column and 3 by 3 box with the digits 1 to 9, each exactly once.', 'Tap a cell, then a number. Turn on Notes to pencil in small candidates.', 'Stuck? Hint explains the next logical technique and can apply it for you.', 'Finish fast with few hints for 3 stars. Fiendish puzzles need X-Wing or Swordfish style techniques.'] }); };

  function layout() {
    const wide = size.w > size.h * 1.15 && size.w > 640;
    root.classList.toggle('wide', wide);
    let bs = wide ? Math.min(size.h - 90, size.w - 270) : Math.min(size.w - 16, size.h - 330);
    bs = Math.max(200, Math.min(bs, 560)) | 0; bs -= bs % 9;
    boardEl.style.width = boardEl.style.height = bs + 'px'; boardEl.style.setProperty('--fs', (bs / 9 * .56).toFixed(1) + 'px'); boardEl.style.setProperty('--nfs', (bs / 9 * .24).toFixed(1) + 'px');
    side.style.width = wide ? '' : '100%';
  }
  ctx.onResize(s => { size = { w: s.w, h: s.h }; layout(); });
  layout();

  /* ---- game logic ---- */
  function conflicts() {
    const bad = new Uint8Array(81), v = S.v;
    for (const U of UNITS) { const seen = {}; for (const c of U) if (v[c]) (seen[v[c]] = seen[v[c]] || []).push(c); for (const k in seen) if (seen[k].length > 1) seen[k].forEach(c => bad[c] = 1); }
    return bad;
  }
  function paint() {
    if (!S) return;
    const cm = opt('mistakes'), hp = opt('peers'), cf = cm ? conflicts() : new Uint8Array(81), sv = S.sel >= 0 ? S.v[S.sel] : 0, count = new Uint8Array(10);
    for (let c = 0; c < 81; c++) { const v = S.v[c]; if (v) count[v]++; }
    for (let c = 0; c < 81; c++) {
      const o = cells[c], v = S.v[c], cl = ['c'];
      if (colOf(c) % 3 === 2 && colOf(c) < 8) cl.push('r3'); if (rowOf(c) % 3 === 2 && rowOf(c) < 8) cl.push('b3'); if (colOf(c) === 8) cl.push('rc'); if (rowOf(c) === 8) cl.push('bc');
      if (S.given[c]) cl.push('g');
      if (c === S.sel) cl.push('sel'); else if (hp && S.sel >= 0 && PEERSET[S.sel][c]) cl.push('pe'); if (sv && v === sv && c !== S.sel) cl.push('sm');
      if (cf[c] || (cm && v && !S.given[c] && v !== +S.sol[c])) cl.push('bad');
      if (S.hl.has(c)) cl.push(S.tg === c ? 'tg' : 'hl'); if (S.pop === c) cl.push('pop');
      o.e.className = cl.join(' '); o.v.textContent = v || '';
      o.n.style.display = v ? 'none' : '';
      if (!v) for (let d = 1; d <= 9; d++) { const on = S.nt[c] & BIT(d); o.nd[d - 1].style.visibility = on ? 'visible' : 'hidden'; o.nd[d - 1].className = (S.tg === c && S.hintD === d) ? 'm' : ''; }
    }
    for (let d = 1; d <= 9; d++) { padB[d - 1].classList.toggle('done', count[d] >= 9); padB[d - 1].lastChild.textContent = Math.max(0, 9 - count[d]); }
    tl.pen.classList.toggle('on', S.notes); tl.undo.disabled = !S.us.length; tl.redo.disabled = !S.rs.length;
    bMist.textContent = cm ? 'Checks on' : 'Checks off'; bMist.classList.toggle('done', !cm);
    tSub.textContent = subText();
    S.pop = -1;
  }
  const subText = () => [opt('timer') ? fmt(S.time) : '', S.level && !S.daily && !S.free ? 'Par ' + fmt(PAR[S.tier]) : '', opt('mistakes') ? 'Misses ' + S.miss : ''].filter(Boolean).join('  ·  ');
  function showMsg(text, act) {
    msg.textContent = ''; const s = mk('span', '', text || ''); msg.append(s);
    if (act) { const b = mk('button', 'btn primary', act.label); b.onclick = act.fn; msg.append(b); }
    if (!text) { s.textContent = 'Tap a cell, then a number.'; }
  }
  function persist() { if (!S || S.done || S.daily) return; save.set(S.free ? 'freeplay' : 'play', { puz: S.puz, sol: S.sol, tier: S.tier, level: S.level, v: [...S.v].join(''), nt: [...S.nt], time: S.time | 0, miss: S.miss, hints: S.hints, he: [...S.he] }); }
  function select(c) { if (!S || S.done) return; S.sel = c; ctx.sfx('tap'); paint(); }
  function change(list) { // list of [cell, newV, newN]
    const rec = list.map(([c, v, n]) => [c, S.v[c], S.nt[c], v, n]);
    rec.forEach(([c, , , v, n]) => { S.v[c] = v; S.nt[c] = n; });
    S.us.push(rec); S.rs.length = 0; S.hl = new Set(); S.tg = -1; S.hint = null; showMsg('');
  }
  function enter(d) {
    if (!S || S.done || S.sel < 0) { ctx.sfx('bad'); return; }
    const c = S.sel; if (S.given[c]) { ctx.sfx('bad'); return; }
    if (S.notes) { if (S.v[c]) return; change([[c, 0, S.nt[c] ^ BIT(d)]]); ctx.sfx('tap'); paint(); persist(); return; }
    if (S.v[c] === d) return;
    const l = [[c, d, 0]], bit = BIT(d);
    if (opt('autonotes')) for (const p of PEERS[c]) if (S.nt[p] & bit) l.push([p, S.v[p], S.nt[p] & ~bit]);
    change(l);
    if (d !== +S.sol[c]) { S.miss++; ctx.sfx('bad'); } else ctx.sfx('place');
    S.pop = c; paint(); persist(); checkDone();
  }
  function erase() { if (!S || S.done || S.sel < 0 || S.given[S.sel]) return; const c = S.sel; if (!S.v[c] && !S.nt[c]) return; change([[c, 0, 0]]); paint(); persist(); }
  function undo() { if (!S || !S.us.length) return; const r = S.us.pop(); r.forEach(([c, v, n]) => { S.v[c] = v; S.nt[c] = n; }); S.rs.push(r); paint(); persist(); }
  function redo() { if (!S || !S.rs.length) return; const r = S.rs.pop(); r.forEach(([c, , , v, n]) => { S.v[c] = v; S.nt[c] = n; }); S.us.push(r); paint(); persist(); }
  function autoNotes() {
    const st = newState(S.v), l = [];
    for (let c = 0; c < 81; c++) if (!S.v[c]) { const m = st.cand[c] & ~S.he[c]; if (m !== S.nt[c]) l.push([c, 0, m]); }
    if (l.length) { change(l); paint(); persist(); }
  }
  function hint() {
    if (!S || S.done) return;
    for (let c = 0; c < 81; c++) if (S.v[c] && S.v[c] !== +S.sol[c]) { S.hl = new Set([c]); S.tg = c; S.hints++; showMsg(nm(c) + ' does not match the solution. Erase it or try another digit.', null); paint(); return; }
    const st = newState(S.v); for (let c = 0; c < 81; c++) st.cand[c] &= ~S.he[c];
    const s = findStep(st, 6);
    S.hints++;
    if (!s) { const c = S.v.findIndex(x => !x); S.hl = new Set([c]); S.tg = c; S.hint = { kind: 'place', cell: c, d: +S.sol[c] }; showMsg('No simple technique applies here. ' + nm(c) + ' is ' + S.sol[c] + '.', { label: 'Place', fn: applyHint }); paint(); return; }
    S.hint = s; S.hl = new Set(s.cells); S.tg = s.kind === 'place' ? s.cell : -1; S.hintD = s.d;
    if (s.kind === 'elim') s.elims.forEach(e => S.hl.add(e[0]));
    if (s.kind === 'place') S.sel = s.cell;
    showMsg(explain(s), { label: s.kind === 'place' ? 'Place ' + s.d : 'Apply', fn: applyHint }); paint();
  }
  function applyHint() {
    const s = S.hint; if (!s) return;
    if (s.kind === 'place') { S.sel = s.cell; S.notes = false; enter(s.d); }
    else { const l = []; for (const [c, m] of s.elims) { S.he[c] |= m; if (S.nt[c] & m) l.push([c, 0, S.nt[c] & ~m]); } if (l.length) change(l); S.hl = new Set(); S.tg = -1; S.hint = null; showMsg('Done. Ask for another hint.'); ctx.sfx('good'); paint(); persist(); }
  }
  function checkDone() {
    for (let c = 0; c < 81; c++) if (S.v[c] !== +S.sol[c]) { if (!S.v.includes(0)) showMsg('Not quite. Look for the red cells.'); return; }
    S.done = true; ctx.sfx('win'); clearInterval(timer); if (!S.daily) save.set(S.free ? 'freeplay' : 'play', null);
    let stars = S.time <= PAR[S.tier] ? 3 : S.time <= PAR[S.tier] * 2 ? 2 : 1;
    if (S.hints >= 3) stars--; if (save.get('opt.mistakes', true) && S.miss >= 4) stars--; stars = Math.max(1, stars);
    if (S.daily) {
      const key = S.level, st = save.get('daily.streak', { n: 0, last: 0 }), prevOk = st.last === dateKey(new Date(Date.now() - 864e5));
      const old = save.get('daily.' + key, null); if (!old || S.time < old.time) save.set('daily.' + key, { time: S.time | 0, stars });
      if (st.last !== dateKey()) save.set('daily.streak', { n: prevOk ? st.n + 1 : 1, last: dateKey() });
    } else if (S.free) { const b = save.get('free.best', {}); S.record = !b[S.tier] || S.time < b[S.tier]; if (S.record) { b[S.tier] = Math.max(1, S.time | 0); save.set('free.best', b); } }
    else { ls.complete(S.level, stars); const b = save.get('best.t', {}); if (!b[S.level] || S.time < b[S.level]) { b[S.level] = S.time | 0; save.set('best.t', b); } }
    setTimeout(() => alive && complete(stars), 450);
  }
  function complete(stars) {
    const ov = mk('div', 'sd-over'), card = mk('div', 'sd-card'); ov.append(card);
    card.append(mk('h3', '', S.free ? 'Solved' : S.daily ? 'Daily solved' : 'Level ' + S.level + ' solved'), mk('p', '', TIERS[S.tier] + (S.free ? (S.record ? '  ·  new best time' : '  ·  best ' + fmt(save.get('free.best', {})[S.tier])) : S.daily ? '' : '  ·  3 stars under ' + fmt(PAR[S.tier]) + ', 2 under ' + fmt(PAR[S.tier] * 2))));
    const st = mk('div', 'stars'); for (let i = 0; i < 3; i++) { const w = mk('span'); w.innerHTML = STAR; const s = w.firstChild; s.style.setProperty('--i', i); if (i < stars) s.classList.add('f'); st.append(s); } if (!S.free) card.append(st);
    const stat = mk('div', 'stat'); [[fmt(S.time), 'Time'], [S.miss, 'Misses'], [S.hints, 'Hints']].forEach(([a, b]) => { const d = mk('div'); d.append(mk('b', '', a), mk('small', '', b)); stat.append(d); }); card.append(stat);
    const row = mk('div', 'row');
    if (S.free) { const t = S.tier, n = mk('button', 'btn primary lg', 'New puzzle'); n.onclick = () => { ov.remove(); startFree(t); }; row.append(n); }
    if (!S.free && !S.daily && S.level < 200) { const n = mk('button', 'btn primary lg', 'Next level'); n.onclick = () => { ov.remove(); startLevel(S.level + 1); }; row.append(n); }
    const m = mk('button', 'btn', S.daily || S.free ? 'Back' : 'Level map'); m.onclick = () => { ov.remove(); leave(); }; row.append(m);
    const r = mk('button', 'btn ghost', 'Play again'); r.onclick = () => { ov.remove(); S.daily ? startDaily(true) : startLevel(S.level, true); }; row.append(r);
    if (S.free) r.remove();
    card.append(row); game.append(ov);
  }
  function begin(level, p, daily, resume, free) {
    const given = new Uint8Array(81), v = new Int8Array(81); for (let c = 0; c < 81; c++) { v[c] = +p.puz[c]; given[c] = v[c] ? 1 : 0; }
    S = { level, daily, free: !!free, tier: p.tier, puz: p.puz, sol: p.sol, v, given, nt: new Uint16Array(81), he: new Uint16Array(81), sel: -1, notes: false, us: [], rs: [], miss: 0, hints: 0, time: 0, done: false, hl: new Set(), tg: -1, pop: -1, hint: null };
    if (resume) { for (let c = 0; c < 81; c++) { S.v[c] = +resume.v[c]; S.nt[c] = resume.nt[c] | 0; S.he[c] = (resume.he || [])[c] | 0; } S.time = resume.time || 0; S.miss = resume.miss || 0; S.hints = resume.hints || 0; }
    tTitle.textContent = free ? TIERS[p.tier] : (daily ? 'Daily puzzle' : 'Level ' + level) + '  ·  ' + TIERS[p.tier];
    root.classList.add('playing'); const g = game.querySelector('.gen'); if (g) g.remove(); mkHow();
    showMsg(''); paint(); layout();
    let last = Date.now(); clearInterval(timer);
    timer = setInterval(() => { const n = Date.now(); const dt = Math.min(1000, n - last); last = n; if (!S || S.done || document.hidden || game.querySelector('.howto,.sd-over')) return; S.time += dt / 1000; tSub.textContent = subText(); if (((S.time | 0) % 10) === 0) persist(); }, 250);
  }
  function loading(fn) {
    root.classList.add('playing'); const o = game.querySelector('.sd-over'); if (o) o.remove();
    const g = mk('div', 'gen', 'Preparing puzzle'); game.append(g); S = null;
    setTimeout(() => { if (alive) fn(); }, 40);
  }
  // a brand new puzzle, generated one attempt per tick so the page stays responsive
  function startFree(t) {
    save.set('free.tier', t); save.set('freeplay', null);
    loading(() => {
      const idx = 8 + ((Math.random() * 28) | 0), seed = (Math.random() * 1e8) | 0; let a = 0, best = null;
      (function step() {
        if (!alive || !root.classList.contains('playing')) return;
        const t0 = Date.now();
        do { const o = puzzleAttempt(t, idx, seed, a++); best = o.ok ? o : closer(o, best); } while (!best.ok && a < 200 && Date.now() - t0 < 30);
        if (!best.ok && a < 200 && !(a > 60 && best.rank >= best.cap - 1)) { genTimer = setTimeout(step, 0); return; }
        begin(0, { puz: best.puz, sol: best.sol, tier: t }, false, null, true); persist();
      })();
    });
  }
  function resumeFree(pr) { loading(() => begin(0, { puz: pr.puz, sol: pr.sol, tier: pr.tier }, false, pr, true)); }
  function startLevel(l, fresh) {
    loading(() => {
      const p = getPuzzle('L' + l, () => genLevel(l)), pr = save.get('play', null);
      begin(l, { puz: p.puz, sol: p.sol, tier: p.tier }, false, !fresh && pr && pr.level === l ? pr : null);
      if (l < 200 && !cache['L' + (l + 1)]) setTimeout(() => { if (alive) getPuzzle('L' + (l + 1), () => genLevel(l + 1)); }, 2500);
    });
  }
  function startDaily() {
    loading(() => { const d = new Date(), key = dateKey(d), p = getPuzzle('D' + key, () => genDaily(key, d.getDay())); begin(key, { puz: p.puz, sol: p.sol, tier: p.tier }, true, null); });
  }
  function leave() { persist(); clearInterval(timer); clearTimeout(genTimer); S = null; root.classList.remove('playing'); const o = game.querySelector('.sd-over,.gen'); if (o) o.remove(); ls.refresh(); paintHome(); }
  paintHome();
  const key = e => {
    if (!S || S.done) return;
    if (/^[1-9]$/.test(e.key)) enter(+e.key);
    else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') erase();
    else if (e.key === 'n' || e.key === 'N') { S.notes = !S.notes; paint(); }
    else if ((e.ctrlKey || e.metaKey) && e.key === 'z') undo();
    else if (e.key.startsWith('Arrow') && S.sel >= 0) { const d = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 }[e.key], n = S.sel + d; if (n >= 0 && n < 81 && !(d === 1 && colOf(S.sel) === 8) && !(d === -1 && colOf(S.sel) === 0)) select(n); e.preventDefault(); }
  };
  addEventListener('keydown', key);
  return { destroy() { clearTimeout(genTimer); alive = false; clearInterval(timer); persist(); removeEventListener('keydown', key); how && how.close(); ls && ls.destroy(); root.remove(); } };
}

const SPEC = {
  id: 'sudoku-deluxe', title: 'Sudoku Deluxe', tagline: 'New puzzles, five levels, real logic', cat: 'puzzle', kind: 'solo',
  how: 'Fill the grid so every row, column and box holds 1 to 9 once. Pick a difficulty from Easy to Fiendish for a new puzzle, or play the daily puzzle and 200 Challenges. Pencil marks, undo, and hints that name the technique.',
  colors: ['#84cc16', '#14290a'], players: { min: 1, max: 1 }, modes: [],
  cover() {
    let cs = '', ns = '';
    const g = [[5, 3, 0, 0, 7, 0, 0, 0, 0], [6, 0, 0, 1, 9, 5, 0, 0, 0], [0, 9, 8, 0, 0, 0, 0, 6, 0]];
    for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) {
      const x = 56 + c * 44.4, y = 56 + r * 44.4, on = (r * 7 + c * 3) % 5 === 0, hi = (r === 4 || c === 4);
      cs += `<rect x="${x + 2}" y="${y + 2}" width="40.4" height="40.4" rx="7" fill="${hi ? 'url(#hi)' : 'url(#cl)'}" stroke="rgba(255,255,255,.08)"/>`;
      if (on) ns += `<circle cx="${x + 22.2}" cy="${y + 22.2}" r="${9 + ((r + c) % 3) * 2}" fill="${(r + c) % 2 ? '#d9f99d' : '#fff'}" opacity="${hi ? .95 : .55}"/>`;
    }
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#84cc16"/><stop offset="1" stop-color="#14290a"/></linearGradient><linearGradient id="cl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d2f10"/><stop offset="1" stop-color="#0f1c08"/></linearGradient><linearGradient id="hi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4d7c0f"/><stop offset="1" stop-color="#2c4a0a"/></linearGradient><filter id="sh"><feDropShadow dx="0" dy="14" stdDeviation="14" flood-opacity=".5"/></filter></defs><rect width="512" height="512" fill="url(#bg)"/><circle cx="420" cy="80" r="190" fill="#fff" opacity=".07"/><g filter="url(#sh)"><rect x="40" y="40" width="432" height="432" rx="26" fill="#0a1306" stroke="#bef264" stroke-opacity=".5" stroke-width="3"/>${cs}</g>${ns}<path d="M190 40v432M334 40v432M40 190h432M40 334h432" stroke="#bef264" stroke-opacity=".6" stroke-width="3"/><rect x="40" y="40" width="432" height="216" rx="26" fill="#fff" opacity=".05"/></svg>`;
  },
  mount
};
SPEC.logic = { rng, findStep, applyStep, rate, countSolutions, genPuzzle, genLevel, genDaily, levelInfo, newState, TIER_RANK, TIERS, explain, DAILY_TIER, dateKey, PAR };
if (typeof document !== 'undefined') Arcade.css(CSS);
Arcade.register(SPEC);
})();
