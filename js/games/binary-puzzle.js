(function () {
'use strict';
/* ---------------- rules ---------------- */
// Fill the grid with circles (0) and squares (1). No three of a kind in a row or column, every row and column
// has the same number of each, no two rows are alike and no two columns are alike.
// An = sign between two cells means the same shape, a cross means different shapes.
// A puzzle is { n, given: [-1|0|1 per cell], eq: [[a, b, 'e'|'x']] }; the board is { v: [-1|0|1] }.
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const NAME = ['circle', 'square'];
const LINES = {};
function lines(n) {
  if (LINES[n]) return LINES[n];
  const out = [];
  for (let r = 0; r < n; r++) out.push(Array.from({ length: n }, (_, c) => r * n + c));
  for (let c = 0; c < n; c++) out.push(Array.from({ length: n }, (_, r) => r * n + c));
  return (LINES[n] = out);
}
const lineName = (n, i) => (i < n ? 'row ' + (i + 1) : 'column ' + (i - n + 1));
const signMap = eq => { const m = new Map(); for (const [a, b, t] of eq) m.set(Math.min(a, b) * 1000 + Math.max(a, b), t); return m; };
const signOf = (m, a, b) => m.get(Math.min(a, b) * 1000 + Math.max(a, b));

// every deduction available at the lowest tier (<= cap) that has any. Tier 1: pairs, sandwiches, signs. 2: counting. 3: whole lines.
function scan(p, v, cap) {
  const n = p.n, half = n / 2, L = lines(n), sm = signMap(p.eq), out = [];
  const add = (sets, because, text, tier) => { sets = sets.filter(([k]) => v[k] < 0); if (sets.length) out.push({ sets, because, text, tier }); };
  // tier 1
  L.forEach(line => {
    for (let j = 0; j < n - 1; j++) {
      const a = line[j], b = line[j + 1];
      if (v[a] >= 0 && v[a] === v[b]) {
        const x = v[a], nx = [];
        if (j > 0) nx.push([line[j - 1], 1 - x]);
        if (j + 2 < n) nx.push([line[j + 2], 1 - x]);
        add(nx, [a, b], `Two ${NAME[x]}s sit side by side. Both cells next to them must be ${NAME[1 - x]}s.`, 1);
      }
    }
    for (let j = 0; j < n - 2; j++) {
      const a = line[j], m = line[j + 1], c = line[j + 2];
      if (v[a] >= 0 && v[a] === v[c]) add([[m, 1 - v[a]]], [a, c], `A ${NAME[v[a]]} on both sides of this cell, so it must be a ${NAME[1 - v[a]]}.`, 1);
    }
  });
  for (const [a, b, t] of p.eq) {
    for (const [s, d] of [[a, b], [b, a]]) {
      if (v[s] >= 0 && v[d] < 0) add([[d, t === 'e' ? v[s] : 1 - v[s]]], [s], t === 'e' ? `The = sign: these two cells hold the same shape.` : `The cross sign: these two cells hold different shapes.`, 1);
    }
  }
  if (out.length || cap < 2) return out;
  // tier 2
  L.forEach((line, li) => {
    const c = [0, 0], unk = [];
    for (const k of line) { if (v[k] < 0) unk.push(k); else c[v[k]]++; }
    if (!unk.length) return;
    for (const x of [0, 1]) if (c[x] === half) add(unk.map(k => [k, 1 - x]), line.filter(k => v[k] === x), `${lineName(n, li)[0].toUpperCase() + lineName(n, li).slice(1)} already has ${half} ${NAME[x]}s. The rest must be ${NAME[1 - x]}s.`, 2);
  });
  if (out.length || cap < 3) return out;
  // tier 3: list every way to finish a line, keep what all of them share
  L.forEach((line, li) => {
    const unk = line.filter(k => v[k] < 0);
    if (!unk.length) return;
    const others = [];
    const same = li < n ? 0 : n;
    for (let o = same; o < same + n; o++) if (o !== li && L[o].every(k => v[k] >= 0)) others.push(L[o].map(k => v[k]));
    const cur = line.map(k => v[k]), ways = enumerate(n, cur, line, sm, others);
    if (!ways.length) return;
    const sets = [];
    unk.forEach(k => { const i = line.indexOf(k); if (ways.every(w => w[i] === ways[0][i])) sets.push([k, ways[0][i]]); });
    const x = sets.length ? sets[0][1] : 0;
    add(sets, line.filter(k => v[k] >= 0), `Only ${ways.length === 1 ? 'one way' : ways.length + ' ways'} to finish ${lineName(n, li)} follow${ways.length === 1 ? 's' : ''} every rule. ${sets.length === 1 ? 'This cell is a ' + NAME[x] + ' in all of them.' : 'These cells are the same in all of them.'}`, 3);
  });
  return out;
}
// all complete fillings of one line
function enumerate(n, cur, line, sm, others) {
  const half = n / 2, res = [], w = cur.slice();
  const go = (i, c0, c1) => {
    if (c0 > half || c1 > half) return;
    if (i === n) { if (!others.some(o => o.every((x, j) => x === w[j]))) res.push(w.slice()); return; }
    for (const x of cur[i] >= 0 ? [cur[i]] : [0, 1]) {
      if (i >= 2 && w[i - 1] === x && w[i - 2] === x) continue;
      if (i > 0) { const s = signOf(sm, line[i - 1], line[i]); if (s && (s === 'e') !== (w[i - 1] === x)) continue; }
      w[i] = x; go(i + 1, c0 + (x === 0), c1 + (x === 1));
    }
    w[i] = cur[i];
  };
  go(0, 0, 0);
  return res;
}
// run the logic to the end. Returns { v, tier, ok }
function logicSolve(p, cap) {
  const v = p.given.slice();
  let tier = 0;
  for (;;) {
    const ds = scan(p, v, cap || 3);
    if (!ds.length) break;
    let any = false;
    for (const d of ds) for (const [k, x] of d.sets) if (v[k] < 0) { v[k] = x; any = true; tier = Math.max(tier, d.tier); }
    if (!any) break;
  }
  return { v, tier, ok: v.every(x => x >= 0) };
}
function conflicts(p, v) {
  const n = p.n, half = n / 2, bad = new Set(), L = lines(n);
  L.forEach(line => {
    for (let j = 0; j < n - 2; j++) if (v[line[j]] >= 0 && v[line[j]] === v[line[j + 1]] && v[line[j]] === v[line[j + 2]]) { bad.add(line[j]); bad.add(line[j + 1]); bad.add(line[j + 2]); }
    for (const x of [0, 1]) { const ks = line.filter(k => v[k] === x); if (ks.length > half) ks.forEach(k => bad.add(k)); }
  });
  for (const [a, b, t] of p.eq) if (v[a] >= 0 && v[b] >= 0 && (t === 'e') !== (v[a] === v[b])) { bad.add(a); bad.add(b); }
  for (let o = 0; o < 2; o++) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const A = L[o * n + i], B = L[o * n + j];
    if (A.every(k => v[k] >= 0) && A.every((k, t) => v[k] === v[B[t]])) { A.forEach(k => bad.add(k)); B.forEach(k => bad.add(k)); }
  }
  return bad;
}
function solvedBy(p, v) { return v.every(x => x >= 0) && conflicts(p, v).size === 0; }
// independent check: plain backtracking, no deductions. Returns { count (up to max), first }
function solutions(p, max) {
  const n = p.n, half = n / 2, v = p.given.slice(), sm = signMap(p.eq);
  let count = 0, first = null;
  const go = k => {
    if (count >= max) return;
    if (k === n * n) {
      const cols = []; for (let c = 0; c < n; c++) cols.push(Array.from({ length: n }, (_, r) => v[r * n + c]).join(''));
      if (new Set(cols).size !== n) return;
      count++; if (!first) first = v.slice(); return;
    }
    const r = (k / n) | 0, c = k % n;
    for (const x of p.given[k] >= 0 ? [p.given[k]] : [0, 1]) {
      v[k] = x;
      if (c >= 2 && v[k - 1] === x && v[k - 2] === x) continue;
      if (r >= 2 && v[k - n] === x && v[k - 2 * n] === x) continue;
      if (c > 0) { const s = signOf(sm, k - 1, k); if (s && (s === 'e') !== (v[k - 1] === x)) continue; }
      if (r > 0) { const s = signOf(sm, k - n, k); if (s && (s === 'e') !== (v[k - n] === x)) continue; }
      let cr = 0, cc = 0, rest = 0;
      for (let i = 0; i <= c; i++) if (v[r * n + i] === x) cr++;
      for (let i = 0; i <= r; i++) if (v[i * n + c] === x) cc++;
      if (cr > half || cc > half) continue;
      // later cells of this row and column that are fixed already count too
      for (let i = c + 1; i < n; i++) if (p.given[r * n + i] === x) cr++;
      for (let i = r + 1; i < n; i++) if (p.given[i * n + c] === x) cc++;
      if (cr > half || cc > half) continue;
      if (c === n - 1) {
        const row = v.slice(r * n, r * n + n).join('');
        let dup = false;
        for (let q = 0; q < r && !dup; q++) if (v.slice(q * n, q * n + n).join('') === row) dup = true;
        if (dup) continue;
      }
      go(k + 1);
      if (count >= max) return;
    }
    v[k] = p.given[k];
  };
  go(0);
  return { count, first };
}

/* ---------------- generation ---------------- */
function randomGrid(n, rnd) {
  const half = n / 2, v = new Array(n * n).fill(-1);
  const go = k => {
    if (k === n * n) return true;
    const r = (k / n) | 0, c = k % n;
    for (const x of rnd() < .5 ? [0, 1] : [1, 0]) {
      if (c >= 2 && v[k - 1] === x && v[k - 2] === x) continue;
      if (r >= 2 && v[k - n] === x && v[k - 2 * n] === x) continue;
      let cr = 0, cc = 0;
      for (let i = 0; i < c; i++) if (v[r * n + i] === x) cr++;
      for (let i = 0; i < r; i++) if (v[i * n + c] === x) cc++;
      if (cr + 1 > half || cc + 1 > half) continue;
      v[k] = x;
      if (c === n - 1) { const row = v.slice(r * n, r * n + n).join(''); let dup = false; for (let q = 0; q < r; q++) if (v.slice(q * n, q * n + n).join('') === row) dup = true; if (dup) { v[k] = -1; continue; } }
      if (r === n - 1) { const col = Array.from({ length: n }, (_, i) => v[i * n + c]).join(''); let dup = false; for (let q = 0; q < c; q++) if (Array.from({ length: n }, (_, i) => v[i * n + q]).join('') === col) dup = true; if (dup) { v[k] = -1; continue; } }
      if (go(k + 1)) return true;
      v[k] = -1;
    }
    return false;
  };
  return go(0) ? v : null;
}
// cap: highest tier of logic allowed; signRate: how many neighbor pairs may carry a sign; extra: clues put back
function build(n, rnd, cap, signRate, extraFrac) {
  let sol = null;
  while (!sol) sol = randomGrid(n, rnd);
  const eq = [];
  for (let k = 0; k < n * n; k++) {
    if (k % n < n - 1 && rnd() < signRate) eq.push([k, k + 1, sol[k] === sol[k + 1] ? 'e' : 'x']);
    if (k < n * n - n && rnd() < signRate) eq.push([k, k + n, sol[k] === sol[k + n] ? 'e' : 'x']);
  }
  const p = { n, given: sol.slice(), eq };
  const items = shuffle([...Array.from({ length: n * n }, (_, k) => ['c', k]), ...eq.map((e, i) => ['s', i])], rnd);
  const dropped = [], full = eq.slice(), on = full.map(() => true);
  const setEq = () => { p.eq = full.filter((_, i) => on[i]); };
  for (const [t, i] of items) {
    if (t === 'c') {
      const keep = p.given[i]; p.given[i] = -1;
      if (!logicSolve(p, cap).ok) p.given[i] = keep; else dropped.push(i);
    } else {
      on[i] = false; setEq();
      if (!logicSolve(p, cap).ok) { on[i] = true; setEq(); }
    }
  }
  const back = Math.round(dropped.length * extraFrac);
  shuffle(dropped, rnd).slice(0, back).forEach(k => { p.given[k] = sol[k]; });
  return p;
}
const COUNT = 120, PER = 20;
const PACKS = ['4 x 4 and 6 x 6', '6 x 6 with signs', '8 x 8', '8 x 8 harder', '10 x 10', '10 x 10 harder'];
function params(level) {
  const pack = Math.floor((level - 1) / PER), pos = ((level - 1) % PER) / (PER - 1);
  const n = [level <= 8 ? 4 : 6, 6, 8, 8, 10, 10][pack];
  return { n, cap: [1, 2, 2, 3, 2, 3][pack], sign: [0, .22, 0, .2, .12, .15][pack], extra: pos < .5 ? .5 - pos : 0 };
}
function finish(p) {
  const r = logicSolve(p, 3);
  p.tier = r.tier;
  return p;
}
function generateSeed(seed, par) {
  const rnd = rngFrom(seed);
  for (let tries = 0; ; tries++) {
    const p = build(par.n, rnd, par.cap, par.sign, par.extra);
    if (solutions(p, 2).count === 1) return finish(p);
    if (tries > 40) throw new Error('could not build a binary puzzle');
  }
}
const pack = p => ({ n: p.n, g: p.given.map(x => x < 0 ? '.' : x).join(''), e: p.eq.map(e => e.join(',')).join(' '), t: p.tier });
const unpack = d => ({ n: d.n, given: [...d.g].map(c => c === '.' ? -1 : +c), eq: d.e ? d.e.split(' ').map(s => { const m = s.match(/^(\d+),(\d+),(.)$/); return [+m[1], +m[2], m[3]]; }) : [], tier: d.t });
const generateLevel = level => pack(generateSeed(level * 7919 + 11, params(level)));
const daily = date => generateSeed(dayKey(date) * 31 + 5, { n: [6, 6, 8, 8, 8, 10, 10][date.getDay()], cap: 3, sign: .15, extra: .1 });
/*DATA*/
const DATA = [{"n":4,"g":".00.1.1.01010110","e":"","t":1},{"n":4,"g":"0..1.00.11.001.0","e":"","t":1},{"n":4,"g":"10...0100.1.0.0.","e":"","t":1},{"n":4,"g":"011.1.00.0.1.00.","e":"","t":1},{"n":4,"g":"..011..010.0001.","e":"","t":1},{"n":4,"g":".1.00..100.1.01.","e":"","t":1},{"n":4,"g":".11..1.000...001","e":"","t":1},{"n":4,"g":".00.1..00.1..11.","e":"","t":1},{"n":6,"g":".0..111..0...00..1...1....1..011..00","e":"","t":1},{"n":6,"g":"1.1.1.0....10....1.1..0..1..0....1..","e":"","t":1},{"n":6,"g":"....0.0.0..10.0.11....1..0....1..0.0","e":"","t":1},{"n":6,"g":"1.00.0.1...00...1.0....1..1.0.00.1.1","e":"","t":1},{"n":6,"g":"..00..0....10.00.1.......0..1.1.1.00","e":"","t":1},{"n":6,"g":"11...0...1..1..1.010...0.0..1.0....1","e":"","t":1},{"n":6,"g":"1.1..0.0..1....0..0....10.0..1.1..0.","e":"","t":1},{"n":6,"g":"0.1..1...0..01.0.1..0...1...0011...0","e":"","t":1},{"n":6,"g":"11...01.00.0....1.0....1..1...0.11.1","e":"","t":1},{"n":6,"g":"0....1...0....1.0.1.1..0.0......0...","e":"","t":1},{"n":6,"g":"0.11.10....1.1..0...0.0.1....011.0.0","e":"","t":1},{"n":6,"g":"1.1.0011..00........00..0....10.00.1","e":"","t":1},{"n":6,"g":"1..0.0.0...1.10..1.100..00.101010110","e":"0,6,e","t":2},{"n":6,"g":"1....00..010..100.100.0..1011010.00.","e":"","t":2},{"n":6,"g":"....0.1.001..0101.1....10..010.01.0.","e":"5,11,e 7,8,x 25,31,x","t":2},{"n":6,"g":"..11.......0...0..001.11.01100..0010","e":"16,22,e 22,28,x 30,31,e","t":2},{"n":6,"g":"....100110..10.1...00..00...1......1","e":"2,8,x 3,9,e 8,14,x 15,21,e 20,21,x","t":2},{"n":6,"g":".....1.01.011.0.1.1...0......10..01.","e":"26,27,x 28,29,e 28,34,e","t":2},{"n":6,"g":".1....001..1...1.1.10.0...........01","e":"14,15,e 14,20,x 20,26,x 24,25,x 25,26,x","t":2},{"n":6,"g":"..0...0.0...0...0.1.001...1......011","e":"9,15,x","t":2},{"n":6,"g":"...1..0.....0...0....0..01..1..0....","e":"12,13,e 13,19,e 32,33,x","t":2},{"n":6,"g":".1.100.........1..........0.0.0....0","e":"0,6,x 6,12,e 12,13,e 29,35,x","t":2},{"n":6,"g":"..00....0..0........1.1......1....11","e":"25,26,x","t":2},{"n":6,"g":"........0......11.......1..1........","e":"16,22,e 26,27,e 29,35,e","t":2},{"n":6,"g":"0.11..00.0........0..1..............","e":"10,16,x 13,19,e 28,34,e","t":2},{"n":6,"g":"0.00...00........0.0...........0..1.","e":"28,29,x","t":2},{"n":6,"g":".0.1........1........10..0........00","e":"1,2,x 2,8,e 28,29,x","t":2},{"n":6,"g":"...1..00..0.........1..0....1...1...","e":"3,4,x 23,29,e","t":2},{"n":6,"g":"....0.0.1...........1..10..0........","e":"9,10,e 24,30,e 26,27,x","t":2},{"n":6,"g":"........0...0...1....1...1......0...","e":"15,21,e","t":2},{"n":6,"g":"..1...0........1.1.......1.1......11","e":"10,16,x 16,22,x 24,25,x","t":2},{"n":6,"g":"..........1.00.0..0......0..........","e":"24,30,x 25,31,e 26,27,x","t":2},{"n":8,"g":".1..10.00.10.01.0.01.1..101100.01.00110001...1.1100.1..000.1.1.1","e":"","t":2},{"n":8,"g":".001.0...1.01...00..0011.01.100.0.01...0011010.11..001.00.0..101","e":"","t":2},{"n":8,"g":"100.00..001..11..1.0...0..01.001.1.0..10..001.01101....011.01..1","e":"","t":2},{"n":8,"g":"001.0.10...1..0...0..00.0...10...01..101.1001011110...0.1.....1.","e":"","t":2},{"n":8,"g":".01.01..0..1..1...00.0..101100......11..1.0.01.00.011......0..1.","e":"","t":2},{"n":8,"g":"10.100.11..011.0..10.1..1..1..010.........1..11.01..011..1.0...1","e":"","t":2},{"n":8,"g":"....0..0...1.00.00.0.0..011..1.....1.1...01......1.1.110...0...0","e":"","t":2},{"n":8,"g":"1.0.100........10.0.....1.....00........0.0...1...1.0..00.01.101","e":"","t":2},{"n":8,"g":"..00......01.0..1......1...00.101.........1.1..1..0..0.......011","e":"","t":2},{"n":8,"g":"11.......1.11.0....1..1...0....1.....1.....10...1.1....1....00..","e":"","t":2},{"n":8,"g":".0.0.........0.10.00..1...00..........0...1.1..1.....1.1........","e":"","t":2},{"n":8,"g":".1....0.....00.0..0...0......1.1..0.1.....00..1........0.1.1.1..","e":"","t":2},{"n":8,"g":".......0..........00..10..0..1...0..1...11.0....1.0..0.......00.","e":"","t":2},{"n":8,"g":"1.0.1......0.....1...0..........1.1.0.0.....0....0....1.1...1.1.","e":"","t":2},{"n":8,"g":"1.........0.1....00.1.........11...........0..11.1...0..........","e":"","t":2},{"n":8,"g":"1..1..111..1........0..1..0.0....1....1....0.....1...11.........","e":"","t":2},{"n":8,"g":".........0....00..11...0....1.....1.....1...0...1..1..1.....00..","e":"","t":2},{"n":8,"g":"0.0.1........0.1..00.........0.0..0.0...0..1...0.0........0...1.","e":"","t":2},{"n":8,"g":"...0......1.1.1...1.....1....1..1..........1..1..0.1.....0...0..","e":"","t":2},{"n":8,"g":"0.....0.0..00....1.....1....0........0...00....11.1........0....","e":"","t":2},{"n":8,"g":"1.0.01..0..01..1.101.10011..1.0..011001.01..110.....00.0..1.10.1","e":"5,6,e 13,14,x 24,32,x 28,29,e 36,37,e 42,43,e 50,58,e 52,53,e 54,55,x","t":2},{"n":8,"g":"1.110.1.0.110.1..1.0.00100.0..11.10......1.00.01..0...10.1.01.01","e":"1,9,e 3,4,x 6,14,e 24,25,e 27,35,x","t":2},{"n":8,"g":"0.1..0....1.10..0..1..101.10110.0.0.00.1.10010.11.110.0.1.....0.","e":"1,2,x 3,11,e 50,51,e","t":2},{"n":8,"g":".0.10.01...0..0.10.......11..11.1.......1.1.1.10...10..01100..01","e":"14,15,e 46,54,e 48,49,x","t":2},{"n":8,"g":"0.101010.1..1..0.00....1..0.1..10..1.1...10......0....01.00...10","e":"","t":3},{"n":8,"g":"..1.0....00.1.0...00......1...0.0.11.....100....1.0.0..0.1...001","e":"25,26,e 28,29,x 62,63,x","t":3},{"n":8,"g":"0..0..1.1..0..00.01.0...1.......11........1...01.....1..0..0....","e":"22,23,e 40,41,e 55,63,e","t":3},{"n":8,"g":"0.01..0.....0.....1...10..101....0............0.....1.110..0...0","e":"13,14,x 21,22,e 46,47,e 52,60,e","t":3},{"n":8,"g":"..1....0.1............0..1....10....0.1.0...11....1.........00..","e":"8,9,e 24,32,e 33,34,e 55,63,x 57,58,x","t":3},{"n":8,"g":".....................1..1..1.1.....1............1...0......1...1","e":"7,15,x 8,16,e 14,15,e 17,25,e 40,41,x 53,54,x","t":3},{"n":8,"g":"...1...0.....0....11..1.11...............1....0.........0.......","e":"8,9,x 48,56,e 50,58,e","t":3},{"n":8,"g":"......................1.1.....1......0.....1........1..........0","e":"2,3,e 3,11,e 6,7,e 9,17,e 12,13,e","t":3},{"n":8,"g":".1................01...........1..................0.0......1..1.","e":"0,1,e 36,37,e 48,49,e 56,57,x","t":3},{"n":8,"g":"...0...1....1.0............1..0.......0...1....................1","e":"1,9,x 29,30,e 33,41,x 35,43,x 57,58,e","t":3},{"n":8,"g":".1......0.1....0.0.0..1....1.............1.....1..1........0.00.","e":"","t":3},{"n":8,"g":".1.0.....1....00....1...1.1....1.....1........0..1.0..0.1.......","e":"1,2,x","t":3},{"n":8,"g":".1............0..0.0..............0.0.1...........1.......1.....","e":"0,1,x 5,6,x 6,14,e 8,16,x 27,28,e 33,41,e 49,50,e","t":3},{"n":8,"g":"...1....1.......1...11..................1..1.1..1........11.....","e":"11,12,x 36,44,e 50,51,x 53,54,x 62,63,e","t":3},{"n":8,"g":".0..0..1.0......0......00.....0..1......1....................1..","e":"20,21,e 35,43,x 49,50,x 62,63,x","t":3},{"n":8,"g":"........0.........1....................0.....0...11....11.....0.","e":"3,4,e 16,24,e 18,19,x 19,27,x 47,55,x 62,63,e","t":3},{"n":10,"g":"11.0..01000.....0.0..0.10.1.1.1.0.1.001.1101001...00110.01010010..10.1.10..0.01.00..1.01.1101.001..0","e":"16,17,x 28,38,e 69,79,x 82,92,e","t":2},{"n":10,"g":"01.11.10.01.....1.01.01.110100001.0110.1....1001.001.110..10...00.1.01001..0.1010..01.0....0.00....1","e":"24,25,e","t":2},{"n":10,"g":".1..010011.01.011.......101.001..0.1.01...1.0..00...00100......11..11.10.0...010.1.11.0.01..11...100","e":"12,13,x 21,22,e 67,77,x 72,82,x 86,96,x","t":2},{"n":10,"g":".1100110..10.01.0.10...10..0...0.1.00.01101....00.....010..0...0..11..1.0..1...111..100....11.10...0","e":"45,46,e 59,69,x","t":2},{"n":10,"g":"1..1101....0.....0..1..01..1010.0...11.0...1.....01.10..010..1...0..11..010..0.01.1..00..10.1...0.01","e":"51,61,x 53,54,e 91,92,e","t":2},{"n":10,"g":"..1.11.......0..1.11...1..1.0.00.........1.11.10....0...1..1.01...010.0.0.01.1.11.11.0.0..1...1.0..0","e":"1,2,e 3,4,x 3,13,e 18,28,x 26,27,x 46,56,e 63,73,x","t":2},{"n":10,"g":"1....0....0.......110...1..01......0....1...00.0..0...110..0...1..0.00....0010.1.1...1..01.1.0.0..1.","e":"22,32,e 56,57,e 65,66,x 91,92,x","t":2},{"n":10,"g":"1..11....0.....0.0...0.1..10.00...0....00..01.........101.10.1..........0...1..1.10..1.0.0..1...1.11","e":"54,55,x 59,69,x 80,81,e","t":2},{"n":10,"g":"01..1..1....1.0.0..........00.00..1.0..11.1....0.....1........1..0..01.01...........10.00..0..1.1...","e":"36,46,x 87,97,x","t":2},{"n":10,"g":"1...00...............0...1...01..1..0...110.....0........1....1.00..1.00..00...........11.....1.....","e":"2,12,e 12,13,x 38,48,x","t":2},{"n":10,"g":".0...0.0........1.....01....1.......10....1....0....1.1.1...........10..0.......0...0.11..0...0...1.","e":"0,1,e 43,53,x","t":2},{"n":10,"g":"11....0......11....0.....11.1....0......0........1......1.0........0.0..0.01...0...............1....","e":"8,9,x 11,21,e 16,26,x 40,41,x 46,47,x 62,63,e 98,99,x","t":2},{"n":10,"g":"..0..1....11...........0....1...1...00.......1.....0..1....1..0.1...11........1.0.........11........","e":"5,15,x 14,15,x 75,85,e 80,81,x 83,93,e","t":2},{"n":10,"g":".........0.11.....1.....1..0..........110..0............1......1.0..00........0..1.1.....0.1..1.1...","e":"13,14,x 35,45,x 87,88,x 90,91,e","t":2},{"n":10,"g":".1.....1...1....01.0..1........1...0...1..0...1......1..01.1..0...........0.11...1.1.....01.......1.","e":"5,15,e 20,30,e 24,34,e","t":2},{"n":10,"g":"....0..........1........0..0.1.0.00....0.0.0....0.1......1...01.1......0..0...10................1.11","e":"12,22,e 17,18,x 55,65,e 79,89,x 87,88,x","t":2},{"n":10,"g":"...0..........1...0.0.1.....0.0..1..0.................0....0..1.0.10...11..0...........1.1.0.....1..","e":"6,7,e 14,15,e 21,31,e 80,90,x","t":2},{"n":10,"g":"1.1...1..0.0...0....1..0...1.0..1.0.0.00...........10.0......1......00..1...11.....0.....0...0...1..","e":"64,65,x","t":2},{"n":10,"g":"..0.0....0...1...0.0......0......1...1.11.1..0.1...0........1..11.............10..1..0..1...0.......","e":"6,16,e 24,25,e 70,71,e 74,75,e","t":2},{"n":10,"g":".1....1.0..1...0....0....0.0..0.....1......0........1...0.11....0.........0.0..01.1.................","e":"48,58,x 62,63,e 76,86,x 82,92,e 88,98,x","t":2},{"n":10,"g":"..100110.00.10.1.0..100...01.11.01..11.0...01100...01.1.11.111..0.1.10110.11001.0011..010.1.0...1..0","e":"60,70,e 68,78,e 90,91,x","t":2},{"n":10,"g":"11.0110..0..0.1.101.0011.10.0.1...10.1.0..0...1001.11.01100101......10...1..10.0..1..00...00110.110.","e":"1,11,x 50,60,e","t":2},{"n":10,"g":"..0..0..0111...00.00.01.0.....0..0.1..01.1010..0.000.10.10.111..11.10.....0..1.0.10.1..01.10...110..","e":"26,27,x 45,55,e 66,76,x","t":2},{"n":10,"g":".00.001.1.0.....10..1.1.....0...........1101..1....1....0..1.0100.0..00.101010...10..10.0001.011..00","e":"8,18,x 34,35,x","t":2},{"n":10,"g":".1.1.0..1...1.01...1....01.....00.10.010.1.1....1.0...01......01.1.00.......1010....1..100....0.1.01","e":"24,25,x 25,26,x 33,43,e 44,45,x 81,91,e","t":3},{"n":10,"g":"1...00..0..0.10.0.......11..111.....10.1.0..0......1.1.0..0.0...10.....1..0...1..1.0..1..0..10011..1","e":"0,1,x 1,2,x 78,79,e","t":3},{"n":10,"g":"...0...1.1...00.1....0......1....1.0....0.00...11.....1.11..00.1..0...00....1011.1..0...0..011..0...","e":"4,5,x 5,15,x 63,64,x 68,78,e","t":2},{"n":10,"g":".1.1....0.0......1....100......0......0.00.0..1...11..10......010.1.10..1...1....0......01..00...0..","e":"18,28,x 59,69,x 64,65,x 72,73,e 75,76,x","t":2},{"n":10,"g":"0.1......10...1.......10.....1..1.1.....0.....1..0.........0.01....0....1....1..0.......0..1.1..1...","e":"1,11,x 17,18,e 35,36,e 60,61,x 97,98,e","t":3},{"n":10,"g":"...1............11...0.0........0.....1................0....00.1..1....0......1.............1....01.","e":"14,24,x 18,28,e 31,32,x 35,45,e 45,46,x 52,62,e 76,86,x 77,78,x 89,99,x","t":3},{"n":10,"g":"1.1.0..0..1......1.1...1........0........0..0.......1...........1..1.01..0....0.00....1.............","e":"2,3,x 5,6,x 26,36,x 70,71,x 85,86,x","t":3},{"n":10,"g":"..00....0..........1.....00.0.........................1.11..1.........0..............0..1.........11","e":"5,15,e 33,43,e 75,76,x 81,91,x 87,88,e","t":3},{"n":10,"g":"..0.......1..1....1..0...1............0...0.1.1.........1...0..00.....0............0.1........0.....","e":"16,26,e 32,42,x 55,56,x 66,76,e 91,92,x","t":3},{"n":10,"g":"..0...0.0......1........1.........11.....1......00..11..1..............1.1.11..1...1..............0.","e":"0,1,x 26,27,x 37,38,x 91,92,e","t":3},{"n":10,"g":".1....0..0.1.0...1.....1......1...........0.....1.1.....0..........1..0.....0..0....1...10.0......1.","e":"14,24,e 25,26,x 51,52,x 81,91,x","t":3},{"n":10,"g":".....0....1....0...1...1...................0...........0...11.....00...0..........1...1..1.11.1.....","e":"56,66,e 62,72,x","t":3},{"n":10,"g":"...0............1....0...0........1....1..0..1..........0...1.....0....1........11..0.....1.....0...","e":"5,6,e 15,16,x 62,63,e","t":3},{"n":10,"g":"...............1..1.......0..........1.1..00...0..0...........1..1........1..1..1..01..............0","e":"25,26,x 40,50,e 66,67,e 73,83,x 98,99,e","t":3},{"n":10,"g":".....1....0..0.1..........0.....11.....1...1............0..............0......11..........01........","e":"1,11,x 2,12,e 35,45,e 66,67,x 81,91,x 84,94,x","t":3},{"n":10,"g":"..........................0...11...........0.1.......00...1.............11...1..0....1..0........0..","e":"1,2,x 11,21,e 14,15,e 42,43,e 57,67,x 77,78,x","t":3}];
/*ENDDATA*/
const makeLevel = level => (DATA[level - 1] ? unpack(DATA[level - 1]) : unpack(generateLevel(level)));

/*SHELL*/
/* shared play shell for the six logic puzzles (hashi, binary-puzzle, slitherlink, kenken, hitori, tents).
   Copied into every game file by tools/e-build.js so each game stays one self-contained file. */
const dayKey = d => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
function streak(done, today) {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  if (!done[dayKey(d)]) d.setDate(d.getDate() - 1);
  let n = 0;
  while (done[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
const fmtTime = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const easeOut = t => 1 - Math.pow(1 - t, 3);
function shellCss(id) {
  const p = '.g-' + id;
  return `
${p}{position:absolute;inset:0;background:#faf8f3;color:#1a1a1a;--bg:#faf8f3;--surface:#fff;--surface-2:#fff;--surface-3:#e8e3d7;--line:#d9d4c8;--text:#1a1a1a;--muted:#6f6b63;--faint:#9a958b;--accent:#1a1a1a;--on-accent:#faf8f3;--display:Georgia,"Times New Roman",serif}
${p} .pane{position:absolute;inset:0}
${p} .btn{background:transparent;color:#1a1a1a;box-shadow:inset 0 0 0 1.5px #1a1a1a;border-radius:999px;min-height:42px}
${p} .btn.primary{background:#1a1a1a;color:#faf8f3}
${p} .ls-title,${p} .ls-tab b,${p} .rp-bar-t b,${p} .rp-card h3,${p} .howto-card h3{font-stretch:normal}
${p} .ls-tab b{font-size:15px}
${p} .ls-head{flex-wrap:wrap}
${p} .ls-head>div.pz-daily{flex:1 0 100%;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0 2px;border-top:1px solid #d9d4c8;font-size:14px;color:#6f6b63}
${p} .pz-daily b{display:block;font:700 17px Georgia,serif;color:#1a1a1a}
${p} .lv{min-height:56px;border-radius:6px;background:#fff;box-shadow:inset 0 0 0 1px #d9d4c8}
${p} .lv.done{background:#ebe6d9}
${p} .lv.cur{box-shadow:inset 0 0 0 2px #1a1a1a}
${p} .lv-c{font-size:20px}
${p} .rp-bar{border-top:1.5px solid #1a1a1a;border-radius:0}
${p} .howto-card{border:1.5px solid #1a1a1a;border-radius:10px}
${p} .kit-note{height:52px;padding:6px 16px 0;display:flex;align-items:center;justify-content:center;text-align:center;font-size:13.5px;line-height:1.3;overflow:hidden}
${p} .kit-controls{gap:6px}
${p} .kit-btn{padding:0 14px;min-width:0}
${p} canvas{cursor:pointer}
`;
}
function mountShell(el, ctx, G) {
  const A = window.Arcade, K = A.kit, id = G.id, mk = (c) => { const d = document.createElement('div'); d.className = c; return d; };
  const root = mk('g-' + id), mapPane = mk('pane'), playPane = mk('pane');
  root.append(mapPane, playPane); el.append(root); playPane.hidden = true;
  const kit = K.frame(playPane);
  const O = ctx.opts || {}, S = { ctx, G, O, pz: null, st: null, hint: null, done: false, doneT: 0, pops: new Map(), level: 0, which: null, col: K.colors, w: 0, h: 0 };
  let history = [], seconds = 0, hints = 0, raf = 0, alive = true, report = null, timer = 0, help = null, maker = 0;
  const ls = A.ui.levelSelect(mapPane, { count: G.count, pack: G.per, packs: G.packs, save: ctx.save, title: G.title, onPick: l => start(l) });
  const dailyRow = mk('pz-daily');
  if (G.daily) ls.el.querySelector('.ls-head').append(dailyRow);
  function paintDaily() {
    if (!G.daily) return;
    const now = new Date(), days = ctx.save.get('daily', {}), t = days[dayKey(now)], run = streak(days, now);
    dailyRow.textContent = '';
    const text = document.createElement('div'), title = document.createElement('b'), sub = document.createElement('span'), btn = document.createElement('button');
    title.textContent = 'Daily puzzle, ' + now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    sub.textContent = (t ? 'Solved in ' + fmtTime(t) : 'Not solved yet') + (run ? '. Streak: ' + run + (run === 1 ? ' day' : ' days') : '');
    text.append(title, sub);
    btn.className = 'btn sm' + (t ? '' : ' primary'); btn.textContent = t ? 'Replay' : 'Play';
    btn.onclick = () => { ctx.sfx('tap'); start('daily'); };
    dailyRow.append(text, btn);
  }
  paintDaily();
  const clock = setInterval(() => { if (S.pz && S.which != null && !S.done && !document.hidden) { seconds++; stats(); if (seconds % 5 === 0) persist(); } }, 1000);
  function stats() {
    if (!S.pz || !S.st) return;
    kit.stats([S.which === 'daily' ? ['Puzzle', 'Daily'] : ['Level', S.level]].concat(G.stats(S.pz, S.st), O.timer === false ? [] : [['Time', fmtTime(seconds)]]));
  }
  const persist = () => { if (S.pz && S.which != null && !S.done) ctx.save.set('play', { id: S.which, sig: hashStr(JSON.stringify(S.pz)), st: S.st, seconds, hints }); };
  function buttons() {
    if (S.done) return;
    kit.buttons([
      ...(O.undo === false ? [] : [{ label: 'Undo', disabled: !history.length, onClick: undo }]),
      ...(O.hints === false ? [] : [{ label: 'Hint', onClick: giveHint }])
    ].concat(G.buttons ? G.buttons(S, () => { buttons(); kick(); }) : [], [
      { label: 'Clear', disabled: JSON.stringify(S.st) === JSON.stringify(G.fresh(S.pz)), onClick: () => { snap(); S.st = G.fresh(S.pz); changed(); } },
      { label: 'Levels', onClick: leave }
    ]));
  }
  function closeReport() { clearTimeout(timer); if (report) { report.close(); report = null; } kit.root.style.bottom = ''; }
  function start(which, fresh) {
    closeReport(); clearTimeout(maker);
    S.which = which; S.level = which === 'daily' ? 0 : which; S.pz = null; S.st = null; S.done = false; S.hint = null;
    mapPane.hidden = true; playPane.hidden = false;
    kit.stats([]); kit.buttons([]); kit.note('Making the puzzle'); cv.redraw();
    maker = setTimeout(() => {
      if (!alive) return;
      let pz;
      if (which === 'daily') { const now = new Date(); pz = G.daily(now); pz.day = dayKey(now); } else pz = G.make(which);
      const saved = !fresh && ctx.save.get('play', null);
      const ok = saved && saved.id === which && saved.sig === hashStr(JSON.stringify(pz)) && saved.st;
      S.pz = pz; S.st = ok ? saved.st : G.fresh(pz);
      seconds = ok ? saved.seconds | 0 : 0; hints = ok ? saved.hints | 0 : 0;
      history = []; S.hint = null; S.done = false; S.pops.clear();
      if (G.start) G.start(S);
      kit.note(''); stats(); buttons(); kick();
      if (!help) help = A.ui.howTo(playPane, { key: id, title: 'How to play', steps: G.how });
    }, 30);
  }
  function leave() { persist(); closeReport(); clearTimeout(maker); S.which = null; playPane.hidden = true; mapPane.hidden = false; ls.refresh(); paintDaily(); }
  function snap() { history.push(JSON.stringify(S.st)); if (history.length > 300) history.shift(); }
  function undo() { if (S.done || !history.length || O.undo === false) return; S.st = JSON.parse(history.pop()); changed(true); }
  function changed(noCheck) {
    S.hint = null; kit.note(''); stats(); buttons(); persist(); kick();
    if (!noCheck || true) { if (G.solved(S.pz, S.st)) finish(); }
  }
  function giveHint() {
    if (S.done || !S.pz || O.hints === false) return;
    const h = G.hint(S.pz, S.st);
    if (!h) return;
    S.hint = h; hints++; S.hintT = performance.now();
    kit.note(h.text); ctx.sfx('tick'); persist(); kick();
  }
  function finish() {
    S.done = true; S.doneT = performance.now(); S.hint = null;
    ctx.save.set('play', null); kit.note('');
    const which = S.which, L = S.level;
    let run = 0;
    if (which === 'daily') {
      const days = ctx.save.get('daily', {});
      if (!days[S.pz.day]) days[S.pz.day] = Math.max(1, seconds);
      ctx.save.set('daily', days); run = streak(days, new Date());
    } else ls.complete(L, hints ? 2 : 3);
    kick();
    timer = setTimeout(() => {
      if (!alive || S.which !== which) return;
      ctx.sfx('win'); kit.buttons([]);
      report = A.ui.report(playPane, {
        title: which === 'daily' ? 'Daily solved' : 'Level ' + L + ' solved', sub: fmtTime(seconds) + (hints ? ', with ' + hints + (hints === 1 ? ' hint' : ' hints') : ', no hints'),
        stats: [['Time', fmtTime(seconds)], ['Hints', hints]].concat(which === 'daily' ? [['Day streak', run]] : []),
        buttons: (which !== 'daily' && L < G.count ? [{ label: 'Next level', primary: true, onClick: () => start(L + 1, true) }] : []).concat([{ label: 'Levels', primary: which === 'daily' || L >= G.count, onClick: leave }])
      });
      requestAnimationFrame(() => { if (report && report.el) kit.root.style.bottom = report.el.offsetHeight + 'px'; });
    }, 800);
  }
  const cv = K.canvas(kit.stage, (g, w, h) => { S.w = w; S.h = h; g.clearRect(0, 0, w, h); if (S.pz && S.st) G.draw(g, w, h, S); });
  function frame() {
    raf = 0; cv.redraw();
    const now = performance.now();
    for (const [k, t] of S.pops) if (now - t > 180) S.pops.delete(k);
    if (S.pops.size || (S.done && now - S.doneT < 900) || (S.hint && G.pulse)) kick();
  }
  function kick() { if (!raf && alive) raf = requestAnimationFrame(frame); }
  S.kick = kick; S.snap = snap; S.changed = changed; S.sfx = ctx.sfx;
  S.pop = k => S.pops.set(k, performance.now());
  S.pp = k => { const t = S.pops.get(k); return t ? Math.min(1, (performance.now() - t) / 140) : 1; };
  S.cv = cv; root._S = S;
  const unbind = G.bind ? G.bind(cv, S) : null;
  const unkey = K.keys((k, down) => {
    if (!down || S.which == null || S.done || !S.pz) return;
    if (k === 'z' || k === 'u' || k === 'Backspace') undo();
    else if (k === 'h') giveHint();
    else if (G.key) G.key(k, S);
  });
  return { destroy() { alive = false; persist(); cancelAnimationFrame(raf); clearTimeout(timer); clearTimeout(maker); clearInterval(clock); unkey(); unbind && unbind(); cv.destroy(); help && help.close(); ls.destroy(); root.remove(); } };
}
/*ENDSHELL*/

/* ---------------- play ---------------- */
const CIRCLE = '#3b6ea8', SQUARE = '#d67d2c';
const GAME = {
  id: 'binary-puzzle', title: 'Binary Puzzle', count: COUNT, per: PER, packs: PACKS, daily,
  how: ['Fill every cell with a circle or a square. Tap a cell to cycle: circle, square, empty.', 'No three of the same shape in a row or column. Every row and column has the same number of each.', 'No two rows match and no two columns match. A = sign means the two cells are the same, a cross means different.'],
  make: makeLevel,
  fresh: pz => ({ v: pz.given.slice() }),
  solved: (pz, st) => solvedBy(pz, st.v),
  stats: (pz, st) => [['Filled', st.v.filter(x => x >= 0).length + '/' + pz.n * pz.n]],
  hint(pz, st) {
    const sol = logicSolve(pz, 3).v;
    const wrong = st.v.findIndex((x, k) => x >= 0 && x !== sol[k] && pz.given[k] < 0);
    if (wrong >= 0) return { text: 'This shape is wrong. Follow the rules again from here, or undo.', cells: [wrong], because: [] };
    const ds = scan(pz, st.v, 3);
    if (ds.length) { const d = ds[0]; return { text: d.text, cells: d.sets.map(s => s[0]), vals: d.sets.map(s => s[1]), because: d.because }; }
    const k = st.v.findIndex(x => x < 0);
    return k < 0 ? null : { text: 'Try a ' + NAME[sol[k]] + ' here.', cells: [k], vals: [sol[k]], because: [] };
  },
  draw(g, w, h, S) {
    const { pz, st } = S, n = pz.n, col = S.col, now = performance.now();
    const s = Math.floor(Math.min((w - 6) / n, (h - 6) / n, 62)), size = s * n, x0 = Math.round((w - size) / 2), y0 = Math.round((h - size) / 2);
    S.geo = { x0, y0, s };
    const bad = S.O.mistakes === false ? new Set() : conflicts(pz, st.v);
    g.fillStyle = '#fff'; g.fillRect(x0, y0, size, size);
    for (let k = 0; k < n * n; k++) {
      const px = x0 + (k % n) * s, py = y0 + ((k / n) | 0) * s;
      if (pz.given[k] >= 0) { g.fillStyle = '#ece7da'; g.fillRect(px, py, s, s); }
      if (bad.has(k)) { g.fillStyle = 'rgba(196,80,62,.2)'; g.fillRect(px, py, s, s); }
    }
    g.fillStyle = 'rgba(26,26,26,.22)';
    for (let i = 1; i < n; i++) { g.fillRect(x0 + i * s, y0, 1, size); g.fillRect(x0, y0 + i * s, size, 1); }
    const hintSet = S.hint ? new Set(S.hint.cells) : null;
    for (let k = 0; k < n * n; k++) {
      const cx = x0 + (k % n) * s + s / 2, cy = y0 + ((k / n) | 0) * s + s / 2, x = st.v[k];
      if (x < 0) continue;
      let sc = .6 + .4 * easeOut(S.pp(k));
      if (S.done) { const d = (now - S.doneT - ((k / n) | 0) * 40) / 220; if (d > 0 && d < 1) sc *= 1 + Math.sin(d * Math.PI) * .25; }
      shape(g, x, cx, cy, s * .31 * sc, bad.has(k));
    }
    // sign markers on the shared edge
    for (const [a, b, t] of pz.eq) {
      const cx = x0 + ((a % n) + (b % n)) * s / 2 + s / 2, cy = y0 + (((a / n) | 0) + ((b / n) | 0)) * s / 2 + s / 2, r = s * .15;
      g.fillStyle = col.paper; g.strokeStyle = col.ink; g.lineWidth = 1.5;
      g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.stroke();
      g.beginPath();
      const q = r * .5;
      if (t === 'e') { g.moveTo(cx - q, cy - q * .5); g.lineTo(cx + q, cy - q * .5); g.moveTo(cx - q, cy + q * .5); g.lineTo(cx + q, cy + q * .5); }
      else { g.moveTo(cx - q * .8, cy - q * .8); g.lineTo(cx + q * .8, cy + q * .8); g.moveTo(cx + q * .8, cy - q * .8); g.lineTo(cx - q * .8, cy + q * .8); }
      g.stroke();
    }
    g.strokeStyle = col.ink; g.lineWidth = 2.5; g.strokeRect(x0, y0, size, size);
    if (S.hint) {
      g.lineWidth = 2; g.setLineDash([4, 3]); g.strokeStyle = col.ink;
      for (const k of S.hint.because || []) if (!hintSet.has(k)) g.strokeRect(x0 + (k % n) * s + 4, y0 + ((k / n) | 0) * s + 4, s - 8, s - 8);
      g.setLineDash([]);
      S.hint.cells.forEach((k, i) => {
        const px = x0 + (k % n) * s, py = y0 + ((k / n) | 0) * s;
        if (S.hint.vals && st.v[k] < 0) { g.globalAlpha = .4; shape(g, S.hint.vals[i], px + s / 2, py + s / 2, s * .31, false); g.globalAlpha = 1; }
        g.lineWidth = 3.5; g.strokeStyle = col.paper; g.strokeRect(px + 3, py + 3, s - 6, s - 6);
        g.lineWidth = 1.8; g.strokeStyle = col.ink; g.strokeRect(px + 5, py + 5, s - 10, s - 10);
      });
    }
  },
  bind(cv, S) {
    const onDown = e => {
      if (S.done || !S.pz) return;
      const p = cv.point(e), { x0, y0, s } = S.geo, n = S.pz.n, c = Math.floor((p.x - x0) / s), r = Math.floor((p.y - y0) / s);
      if (c < 0 || r < 0 || c >= n || r >= n) return;
      e.preventDefault();
      const k = r * n + c;
      if (S.pz.given[k] >= 0) { S.sfx('bad'); return; }
      S.snap();
      const cur = S.st.v[k];
      S.st.v[k] = e.button === 2 ? (cur < 0 ? 1 : cur === 1 ? 0 : -1) : (cur < 0 ? 0 : cur === 0 ? 1 : -1);
      S.pop(k); S.sfx(S.st.v[k] < 0 ? 'tick' : 'place');
      S.changed();
    };
    cv.el.addEventListener('pointerdown', onDown);
    const noMenu = e => e.preventDefault();
    cv.el.addEventListener('contextmenu', noMenu);
    return () => { cv.el.removeEventListener('pointerdown', onDown); cv.el.removeEventListener('contextmenu', noMenu); };
  }
};
function shape(g, x, cx, cy, r, bad) {
  g.fillStyle = x === 0 ? CIRCLE : SQUARE; g.strokeStyle = bad ? '#c4503e' : '#1a1a1a'; g.lineWidth = 1.8;
  g.beginPath();
  if (x === 0) g.arc(cx, cy, r, 0, 7); else g.rect(cx - r * .9, cy - r * .9, r * 1.8, r * 1.8);
  g.fill(); g.stroke();
}

const SPEC = {
  id: 'binary-puzzle', title: 'Binary Puzzle', tagline: 'Circles and squares, balanced', cat: 'puzzle', kind: 'solo',
  how: 'Fill the grid with circles and squares. No three in a row, equal numbers in every row and column, and no two rows or columns alike. 120 levels and a daily puzzle.',
  colors: ['#3b6ea8', '#1d3554'], players: { min: 1, max: 1 }, modes: [],
  options: [
    { id: 'mistakes', label: 'Show mistakes', hint: 'Mark clashes in red as you go. Turn off for a harder solve', type: 'toggle', default: true },
    { id: 'hints', label: 'Hint button', hint: 'Show a Hint button that points at a safe next step. Using hints costs a star', type: 'toggle', default: true },
    { id: 'undo', label: 'Undo button', hint: 'Allow taking back moves', type: 'toggle', default: true },
    { id: 'timer', label: 'Show timer', hint: 'Show the clock while you solve', type: 'toggle', default: true }
  ],
  cover() {
    const rows = ['0110', '1001', '0101', '1010'];
    let t = '';
    rows.forEach((row, r) => [...row].forEach((ch, c) => {
      const x = 96 + c * 80, y = 96 + r * 80;
      t += `<rect x="${x}" y="${y}" width="80" height="80" fill="#fff" stroke="#1a1a1a" stroke-width="2"/>`;
      t += ch === '0' ? `<circle cx="${x + 40}" cy="${y + 40}" r="24" fill="${CIRCLE}" stroke="#1a1a1a" stroke-width="3"/>` : `<rect x="${x + 16}" y="${y + 16}" width="48" height="48" fill="${SQUARE}" stroke="#1a1a1a" stroke-width="3"/>`;
    }));
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}<rect x="96" y="96" width="320" height="320" fill="none" stroke="#1a1a1a" stroke-width="5"/></svg>`;
  },
  mount(el, ctx) { return mountShell(el, ctx, GAME); }
};
SPEC.logic = { COUNT, PER, DATA, params, scan, logicSolve, solutions, conflicts, solvedBy, generateLevel, makeLevel, unpack, daily, dayKey, streak, build, generateSeed };
if (typeof document !== 'undefined') Arcade.css(shellCss('binary-puzzle'));
Arcade.register(SPEC);
})();
