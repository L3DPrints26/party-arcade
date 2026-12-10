(function () {
'use strict';
/* ---------------- rules ---------------- */
// Fill the grid with 1..n so every row, column and box holds each digit once. The dashed cages show a total: the digits
// inside a cage add up to it and never repeat. Boxes are 2 x 2 (4 x 4 grid), 2 x 3 (6 x 6) or 3 x 3 (9 x 9).
// A puzzle is { n, k: [[sum, cell, cell, ...], ...] }.
/*LIB*/
const BOX = { 4: [2, 2], 6: [2, 3], 9: [3, 3] };
const boxOf = (n, k) => { const [bh, bw] = BOX[n]; return Math.floor(((k / n) | 0) / bh) * (n / bw) + Math.floor((k % n) / bw); };
const CACHE = new Map();
// every way to give the cage's squares distinct (or not) digits that reach the sum: the digits each square can take
function cageAllowed(cells, sum, cand, distinct) {
  const m = cells.length, out = new Array(m).fill(0);
  const go = (i, used, left) => {
    if (i === m) { return left === 0; }
    return false;
  };
  const pick = new Array(m);
  const rec = (i, used, left) => {
    if (i === m) { if (left === 0) for (let t = 0; t < m; t++) out[t] |= 1 << (pick[t] - 1); return; }
    let mk = cand[cells[i]] & (distinct ? ~used : -1);
    const rest = m - i - 1;
    while (mk) {
      const b = mk & -mk; mk ^= b; const d = 32 - Math.clz32(b);
      if (d > left) break;
      if (rest === 0 ? d !== left : left - d < rest) continue;
      pick[i] = d; rec(i + 1, used | b, left - d);
    }
  };
  rec(0, 0, sum);
  return out;
}
function ctxOf(pz) {
  const key = pz.n + JSON.stringify(pz.k);
  let c = CACHE.get(key);
  if (c) return c;
  const n = pz.n, [bh, bw] = BOX[n], N = n * n, cages = pz.k.map(a => ({ sum: a[0], cells: a.slice(1) })), cageId = new Array(N).fill(-1);
  cages.forEach((g, i) => g.cells.forEach(x => { cageId[x] = i; }));
  const units = [], bands = [];
  for (let r = 0; r < n; r++) units.push({ name: 'row ' + (r + 1), cells: Array.from({ length: n }, (_, i) => r * n + i) });
  for (let r = 0; r < n; r++) units.push({ name: 'column ' + (r + 1), cells: Array.from({ length: n }, (_, i) => i * n + r) });
  for (let b = 0; b < n; b++) units.push({ name: 'this box', cells: Array.from({ length: N }, (_, i) => i).filter(i => boxOf(n, i) === b) });
  const sumAll = n * (n + 1) / 2;
  const regions = units.map(u => ({ cells: u.cells, total: sumAll, name: u.name }));
  for (let b = 0; b < n / bh; b++) regions.push({ cells: Array.from({ length: N }, (_, i) => i).filter(i => Math.floor(((i / n) | 0) / bh) === b), total: sumAll * bh, name: 'these ' + bh + ' rows' });
  for (let b = 0; b < n / bw; b++) regions.push({ cells: Array.from({ length: N }, (_, i) => i).filter(i => Math.floor((i % n) / bw) === b), total: sumAll * bw, name: 'these ' + bw + ' columns' });
  const peers = Array.from({ length: N }, () => new Set());
  for (const u of units) for (const x of u.cells) for (const y of u.cells) if (x !== y) peers[x].add(y);
  for (const g of cages) for (const x of g.cells) for (const y of g.cells) if (x !== y) peers[x].add(y);
  const same = cells => cells.length < 2 || units.some(u => cells.every(x => u.cells.includes(x)));
  // squares left over once whole cages are taken out of a region, and squares that stick out of it
  const virt = [], seen = new Set();
  for (const R of regions) {
    const inR = new Set(R.cells), touch = [...new Set(R.cells.map(x => cageId[x]))].map(i => cages[i]);
    const inside = touch.filter(g => g.cells.every(x => inR.has(x))), left = R.cells.filter(x => !inside.some(g => g.cells.includes(x)));
    const sumIn = inside.reduce((a, g) => a + g.sum, 0);
    if (left.length >= 1 && left.length <= 3 && left.length < R.cells.length) { const key = 'i' + left.join(',') + ':' + (R.total - sumIn); if (!seen.has(key)) { seen.add(key); virt.push({ cells: left, sum: R.total - sumIn, kind: 'in', region: R, distinct: same(left) }); } }
    const out = [...new Set(touch.flatMap(g => g.cells.filter(x => !inR.has(x))))], sumT = touch.reduce((a, g) => a + g.sum, 0);
    if (out.length >= 1 && out.length <= 3) { const key = 'o' + out.join(',') + ':' + (sumT - R.total); if (!seen.has(key)) { seen.add(key); virt.push({ cells: out, sum: sumT - R.total, kind: 'out', region: R, distinct: same(out) }); } }
  }
  const base = new Array(N).fill((1 << n) - 1);
  for (const g of cages) if (g.cells.length === 1) base[g.cells[0]] = bit(g.sum);
  const tech = [];
  const cageTech = (list, lvl) => ({ lvl, find(cand) {
    for (const g of list) {
      const ok = cageAllowed(g.cells, g.sum, cand, g.distinct !== false), elim = [];
      g.cells.forEach((x, i) => { const e = cand[x] & ~ok[i]; if (e) elim.push([x, e]); });
      if (!elim.length) continue;
      const all = ok.reduce((a, b) => a | b, 0), real = !g.kind;
      let text;
      if (real) text = 'This cage of ' + g.cells.length + ' squares adds up to ' + g.sum + (g.cells.length === 2 ? '. Only pairs of ' : '. Only ') + list2(digits(all)) + ' can make that with no repeat.';
      else text = (g.kind === 'in' ? 'Take the cages that sit fully inside ' + g.region.name + ' away from its total. The ' + g.cells.length + ' squares left over add up to ' + g.sum + '.' : 'The cages touching ' + g.region.name + ' add up to more than its total. The ' + g.cells.length + ' squares sticking out add up to ' + g.sum + '.') + ' Only ' + list2(digits(all)) + ' can do that.';
      return { lvl, text, because: g.cells.filter(x => !elim.some(e => e[0] === x)).concat(g.kind ? [] : []), cells: elim.map(e => e[0]), elim, cage: g };
    }
    return null;
  } });
  const list2 = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  tech.push(cageTech(cages.filter(g => g.cells.length > 1), 2), cageTech(virt, 3));
  // pointing and claiming between boxes and lines
  tech.push({ lvl: 3, find(cand) {
    const boxes = units.slice(2 * n), lines = units.slice(0, 2 * n);
    for (const bx of boxes) for (let d = 1; d <= n; d++) {
      const b = bit(d), at = bx.cells.filter(x => cand[x] & b);
      if (at.length < 2) continue;
      for (const ln of lines) {
        if (!at.every(x => ln.cells.includes(x))) continue;
        const elim = ln.cells.filter(x => !bx.cells.includes(x) && (cand[x] & b)).map(x => [x, b]);
        if (elim.length) return { lvl: 3, text: 'In ' + bx.name + ', the ' + d + ' has to be in ' + ln.name + '. So no other square of that line can be a ' + d + '.', because: at, cells: elim.map(e => e[0]), elim };
      }
    }
    for (const ln of lines) for (let d = 1; d <= n; d++) {
      const b = bit(d), at = ln.cells.filter(x => cand[x] & b);
      if (at.length < 2) continue;
      for (const bx of boxes) {
        if (!at.every(x => bx.cells.includes(x))) continue;
        const elim = bx.cells.filter(x => !ln.cells.includes(x) && (cand[x] & b)).map(x => [x, b]);
        if (elim.length) return { lvl: 3, text: 'In ' + ln.name + ', the ' + d + ' has to be in this box. So no other square of the box can be a ' + d + '.', because: at, cells: elim.map(e => e[0]), elim };
      }
    }
    return null;
  } });
  const ut = unitTechs(units, { hs: 1, np: 4, hp: 5, nt: 6, ht: 7 });
  const techs = tech.concat(ut).sort((a, b) => a.lvl - b.lvl);
  c = { n, N, cages, cageId, units, peers: peers.map(s => [...s]), virt, techs, base, given: new Array(N).fill(0), cageTech };
  CACHE.set(key, c); return c;
}
function solutions(pz, max) {
  const c = ctxOf(pz), n = pz.n, N = n * n, out = [];
  const real = c.cages.filter(g => g.cells.length > 1);
  const prop = cand => {
    for (let guard = 0; guard < 80; guard++) {
      settle(cand, c.peers);
      if (cand.some(m => !m)) return false;
      let ch = false;
      for (const g of real) { const ok = cageAllowed(g.cells, g.sum, cand, true); g.cells.forEach((x, i) => { if (cand[x] & ~ok[i]) { cand[x] &= ok[i]; ch = true; } }); }
      for (const u of c.units) for (let d = 1; d <= n; d++) { const b = bit(d); let cnt = 0, at = -1; for (const x of u.cells) if (cand[x] & b) { cnt++; at = x; } if (!cnt) return false; if (cnt === 1 && cand[at] !== b) { cand[at] = b; ch = true; } }
      if (cand.some(m => !m)) return false;
      if (!ch) return true;
    }
    return true;
  };
  const go = cand => {
    if (!prop(cand)) return false;
    let best = -1, bc = 99;
    for (let k = 0; k < N; k++) { const p = popc(cand[k]); if (p > 1 && p < bc) { bc = p; best = k; } }
    if (best < 0) { out.push(cand.map(low)); return out.length >= max; }
    for (const d of digits(cand[best])) { const nx = cand.slice(); nx[best] = bit(d); if (go(nx)) return true; }
    return false;
  };
  go(c.base.slice());
  return out;
}
function logicSolve(pz, cap) {
  const c = ctxOf(pz), cand = c.base.slice();
  const r = runCand(cand, c.peers, c.techs, cap || 7);
  return r.ok ? { v: cand.map(low), score: r.score, top: r.top, n: r.n } : null;
}
function conflicts(pz, v) {
  const c = ctxOf(pz), n = pz.n, bad = new Set(), badCage = new Set();
  for (let k = 0; k < n * n; k++) if (v[k]) for (const j of c.peers[k]) if (v[j] === v[k]) bad.add(k);
  c.cages.forEach((g, i) => {
    const vals = g.cells.map(x => v[x]), s = vals.reduce((a, b) => a + b, 0);
    if (vals.every(x => x) ? s !== g.sum : s > g.sum) badCage.add(i);
  });
  return { cells: bad, cages: badCage };
}
function solvedBy(pz, v) {
  if (v.some(x => !x)) return false;
  const c = conflicts(pz, v);
  return !c.cells.size && !c.cages.size;
}
function fullGrid(n, rnd) {
  const N = n * n, v = new Array(N).fill(0), [bh, bw] = BOX[n];
  const go = k => {
    if (k === N) return true;
    const r = (k / n) | 0, cc = k % n;
    for (const d of shuffle(Array.from({ length: n }, (_, i) => i + 1), rnd)) {
      let ok = true;
      for (let i = 0; i < n && ok; i++) if (v[r * n + i] === d || v[i * n + cc] === d) ok = false;
      for (let i = 0; i < k && ok; i++) if (boxOf(n, i) === boxOf(n, k) && v[i] === d) ok = false;
      if (!ok) continue;
      v[k] = d; if (go(k + 1)) return true; v[k] = 0;
    }
    return false;
  };
  go(0); return v;
}
const nbs = (n, k) => { const r = (k / n) | 0, c = k % n, o = []; if (r) o.push(k - n); if (c) o.push(k - 1); if (c < n - 1) o.push(k + 1); if (r < n - 1) o.push(k + n); return o; };
function generate(seed, par) {
  const rnd = rngFrom(seed), n = par.n, N = n * n;
  for (let tries = 0; tries < 30; tries++) {
    const sol = fullGrid(n, rnd), id = new Array(N).fill(-1);
    let cages = [];
    // start from small cages of 2 or 3 squares
    for (const x of shuffle(Array.from({ length: N }, (_, i) => i), rnd)) {
      if (id[x] >= 0) continue;
      const cells = [x], want = 2 + (rnd() < .4 ? 1 : 0);
      id[x] = cages.length;
      while (cells.length < want) {
        const opts = [...new Set(cells.flatMap(y => nbs(n, y)))].filter(y => id[y] < 0 && !cells.some(z => sol[z] === sol[y]));
        if (!opts.length) break;
        const y = opts[(rnd() * opts.length) | 0]; id[y] = cages.length; cells.push(y);
      }
      cages.push(cells);
    }
    // a lone square joins a neighbor cage if the digits differ
    cages = cages.filter(Boolean);
    for (let i = 0; i < cages.length; i++) {
      if (cages[i].length !== 1) continue;
      const x = cages[i][0], opts = nbs(n, x).filter(y => id[y] !== i && cages[id[y]].length < 4 && !cages[id[y]].some(z => sol[z] === sol[x]));
      if (opts.length) { const j = id[opts[(rnd() * opts.length) | 0]]; cages[j].push(x); id[x] = j; cages[i] = null; }
    }
    cages = cages.filter(Boolean); cages.forEach((cs, i) => cs.forEach(x => { id[x] = i; }));
    const mk = () => ({ n, k: cages.filter(Boolean).map(cs => [cs.reduce((a, x) => a + sol[x], 0)].concat(cs.slice().sort((a, b) => a - b))) });
    if (solutions(mk(), 2).length !== 1 || !logicSolve(mk(), par.cap)) continue;
    // merge neighbors while a person can still solve it, down to the cage budget
    let count = cages.filter(Boolean).length, fails = 0;
    while (count > par.budget && fails < par.fails) {
      const live = cages.map((g, i) => g ? i : -1).filter(i => i >= 0), a = live[(rnd() * live.length) | 0];
      const near = [...new Set(cages[a].flatMap(x => nbs(n, x)).map(y => id[y]))].filter(b => b !== a && cages[a].length + cages[b].length <= par.maxCage && !cages[a].some(x => cages[b].some(y => sol[x] === sol[y])));
      if (!near.length) { fails++; continue; }
      const b = near[(rnd() * near.length) | 0], keepA = cages[a], keepB = cages[b];
      cages[a] = keepA.concat(keepB); cages[b] = null; cages[a].forEach(x => { id[x] = a; });
      const pz = mk();
      if (solutions(pz, 2).length === 1 && logicSolve(pz, par.cap)) { count--; fails = 0; }
      else { cages[a] = keepA; cages[b] = keepB; keepB.forEach(x => { id[x] = b; }); fails++; }
    }
    const pz = mk(), lg = logicSolve(pz, par.cap);
    if (lg && lg.v.every((x, k) => x === sol[k]) && lg.top >= par.minTop) return { pz, score: lg.score, top: lg.top, cages: count };
  }
  return null;
}

/* ---------------- levels ---------------- */
const PER = 20, PACKS = ['4 x 4', '6 x 6', '6 x 6 harder', '9 x 9', '9 x 9 harder'];
const PARAMS = [
  { n: 4, cap: 2, minTop: 1, budget: 6, maxCage: 4, fails: 12 }, { n: 6, cap: 3, minTop: 1, budget: 12, maxCage: 4, fails: 15 }, { n: 6, cap: 5, minTop: 3, budget: 7, maxCage: 5, fails: 30 },
  { n: 9, cap: 3, minTop: 1, budget: 32, maxCage: 4, fails: 20 }, { n: 9, cap: 5, minTop: 3, budget: 24, maxCage: 5, fails: 40 }, { n: 9, cap: 7, minTop: 4, budget: 16, maxCage: 6, fails: 60 }
];
const params = level => PARAMS[Math.floor((level - 1) / PER)];
const generateLevel = (level, salt) => { const r = generate(level * 5273 + 3 + (salt | 0) * 80021, params(level)); return { n: r.pz.n, k: r.pz.k, t: r.score }; };
const unpack = d => ({ n: d.n, k: d.k, tier: d.t });
/*DATA*/
const COUNT = DATA.length || PER * PACKS.length;
const makeLevel = level => unpack(DATA[level - 1] || generateLevel(level));

/*SHELL*/
/* ---------------- play ---------------- */
const GAME = {
  id: 'killer-sudoku', title: 'Killer Sudoku', count: COUNT, per: PER, packs: PACKS,
  how: ['Fill the grid so every row, column and box holds each digit once, like Sudoku.', 'Each dashed cage shows its total in the corner. Its digits add up to that total and never repeat inside the cage.', 'Tap a square, then a digit. Turn on Notes to jot small candidates.'],
  make: makeLevel,
  fresh: pz => ({ v: new Array(pz.n * pz.n).fill(0), m: new Array(pz.n * pz.n).fill(0) }),
  solved: (pz, st) => solvedBy(pz, st.v),
  stats: (pz, st) => [['Filled', st.v.filter(x => x).length + '/' + pz.n * pz.n]],
  start(S) { S.ui = { sel: -1, notes: false }; },
  buttons: numButtons,
  hint(pz, st) {
    const c = ctxOf(pz), sol = logicSolve(pz, 7).v;
    const cand = candFromBoard(pz.n, c.peers, st.v, c.base);
    const h = hintCand(st, cand, c.peers, c.techs, sol, c.given, (k, cd) => 'Rows, columns, boxes and the cage rule leave only one digit here: ' + digits(cd[k])[0] + '.');
    return h;
  },
  draw(g, w, h, S) {
    const { pz, st, ui } = S, n = pz.n, col = S.col, c = ctxOf(pz);
    numGeo(S, w, h, n, 0);
    const { x0, y0, s, size } = S.geo, bad = conflicts(pz, st.v), [bh, bw] = BOX[n];
    g.fillStyle = '#fff'; g.fillRect(x0, y0, size, size);
    drawSel(g, S, (a, b) => ((a / n) | 0) === ((b / n) | 0) || a % n === b % n || boxOf(n, a) === boxOf(n, b));
    drawGrid(g, S, 'rgba(26,26,26,.12)');
    drawNums(g, S, { bad: bad.cells, dy: .6, ndy: .06 });
    // boxes: heavy lines
    g.fillStyle = col.ink;
    for (let i = 0; i <= n; i += bw) g.fillRect(x0 + i * s - 1.25, y0, 2.5, size);
    for (let i = 0; i <= n; i += bh) g.fillRect(x0, y0 + i * s - 1.25, size, 2.5);
    // cages: dashed outline inside the squares, the total in the corner
    const ins = Math.max(3, Math.round(s * .09));
    g.lineWidth = 1.3; g.setLineDash([3, 3]);
    for (let k = 0; k < n * n; k++) {
      const r = (k / n) | 0, cc = k % n, id = c.cageId[k], px = x0 + cc * s, py = y0 + r * s;
      const U = r === 0 || c.cageId[k - n] !== id, D = r === n - 1 || c.cageId[k + n] !== id, L = cc === 0 || c.cageId[k - 1] !== id, R = cc === n - 1 || c.cageId[k + 1] !== id;
      g.strokeStyle = bad.cages.has(id) ? col.red : 'rgba(26,26,26,.75)';
      g.beginPath();
      if (U) { g.moveTo(px + (L ? ins : 0), py + ins); g.lineTo(px + s - (R ? ins : 0), py + ins); }
      if (D) { g.moveTo(px + (L ? ins : 0), py + s - ins); g.lineTo(px + s - (R ? ins : 0), py + s - ins); }
      if (L) { g.moveTo(px + ins, py + (U ? ins : 0)); g.lineTo(px + ins, py + s - (D ? ins : 0)); }
      if (R) { g.moveTo(px + s - ins, py + (U ? ins : 0)); g.lineTo(px + s - ins, py + s - (D ? ins : 0)); }
      g.stroke();
    }
    g.setLineDash([]);
    g.textAlign = 'left'; g.textBaseline = 'top';
    c.cages.forEach((cg, i) => {
      const k = Math.min(...cg.cells), px = x0 + (k % n) * s, py = y0 + ((k / n) | 0) * s;
      g.fillStyle = bad.cages.has(i) ? col.red : col.ink; g.font = `700 ${Math.round(s * (n > 6 ? .22 : .25))}px system-ui,sans-serif`;
      const txt = String(cg.sum), tw = g.measureText(txt).width;
      g.fillStyle = '#fff'; g.fillRect(px + ins + 1, py + ins - 1, tw + 3, s * (n > 6 ? .24 : .27)); g.fillStyle = bad.cages.has(i) ? col.red : col.ink;
      g.fillText(txt, px + ins + 2, py + ins);
    });
    g.strokeStyle = col.ink; g.lineWidth = 2.5; g.strokeRect(x0, y0, size, size);
    drawSelBox(g, S);
    drawPad(g, S, st);
  },
  bind(cv, S) { return numBind(cv, S, { given: k => ctxOf(S.pz).base[k] === bit(ctxOf(S.pz).cages[ctxOf(S.pz).cageId[k]].sum) && ctxOf(S.pz).cages[ctxOf(S.pz).cageId[k]].cells.length === 1, peers: k => ctxOf(S.pz).peers[k] }); },
  key: numKey
};

const SPEC = {
  id: 'killer-sudoku', title: 'Killer Sudoku', tagline: 'Sudoku where cages add up', cat: 'puzzle', kind: 'solo',
  how: 'Fill the grid with Sudoku rules. Each dashed cage shows the total of its digits, and a digit never repeats inside a cage. 120 levels from 4 x 4 to 9 x 9.',
  colors: ['#4d8a5c', '#1f3a27'], players: { min: 1, max: 1 }, modes: [],
  cover() {
    const sol = ['1234', '3412', '2143', '4321'];
    const cage = ['aabb', 'cdde', 'cffe', 'ggee'.replace('ee', 'hh')];
    const sums = { '0,0': 4, '0,2': 5, '1,0': 5, '1,1': 7, '1,3': 3, '2,1': 6, '3,0': 6, '3,2': 5, '2,3': 3 };
    const P = 80, O = 96;
    let t = '';
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) t += `<rect x="${O + c * P}" y="${O + r * P}" width="${P}" height="${P}" fill="#fff" stroke="#d9d4c8" stroke-width="1.5"/>`;
    const I = 7;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const id = cage[r][c], x = O + c * P, y = O + r * P, U = !r || cage[r - 1][c] !== id, D = r === 3 || cage[r + 1][c] !== id, L = !c || cage[r][c - 1] !== id, R = c === 3 || cage[r][c + 1] !== id;
      const ln = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#1a1a1a" stroke-width="2.5" stroke-dasharray="7 6"/>`;
      if (U) t += ln(x + (L ? I : 0), y + I, x + P - (R ? I : 0), y + I);
      if (D) t += ln(x + (L ? I : 0), y + P - I, x + P - (R ? I : 0), y + P - I);
      if (L) t += ln(x + I, y + (U ? I : 0), x + I, y + P - (D ? I : 0));
      if (R) t += ln(x + P - I, y + (U ? I : 0), x + P - I, y + P - (D ? I : 0));
      if ((r * 4 + c) % 3 === 1) t += `<text x="${x + P / 2}" y="${y + 56}" text-anchor="middle" font-family="Georgia,serif" font-weight="600" font-size="40" fill="#2a4f7c">${sol[r][c]}</text>`;
      if (sums[r + ',' + c]) t += `<text x="${x + 13}" y="${y + 29}" font-family="system-ui,sans-serif" font-weight="700" font-size="21" fill="#1a1a1a">${sums[r + ',' + c]}</text>`;
    }
    t += `<rect x="${O + 2 * P - 2}" y="${O}" width="4" height="${4 * P}" fill="#1a1a1a"/><rect x="${O}" y="${O + 2 * P - 2}" width="${4 * P}" height="4" fill="#1a1a1a"/>`;
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}<rect x="${O}" y="${O}" width="${4 * P}" height="${4 * P}" fill="none" stroke="#1a1a1a" stroke-width="5"/></svg>`;
  },
  mount(el, ctx) { return mountShell(el, ctx, GAME); }
};
SPEC.logic = { COUNT, PER, DATA, params, solutions, logicSolve, conflicts, solvedBy, generate, generateLevel, makeLevel, unpack, ctxOf, boxOf, BOX };
if (typeof document !== 'undefined') Arcade.css(shellCss('killer-sudoku'));
Arcade.register(SPEC);
})();
