(function () {
'use strict';
/* ---------------- rules ---------------- */
// Draw one single loop along the grid lines. A number in a cell says how many of its four sides the loop uses.
// The loop never crosses itself or branches. A puzzle is { n, clue: [-1 or 0..3 per cell] }.
// The board is { e: [0 unknown, 1 line, 2 cross] per edge }.
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const WEIGHT = [0, 1, 3, 8];
// edges: horizontal H(r,c) = r*n + c (r 0..n, c 0..n-1), vertical V(r,c) = (n+1)*n + r*(n+1) + c (r 0..n-1, c 0..n); vertex = r*(n+1) + c
const GEO = {};
function geo(n) {
  if (GEO[n]) return GEO[n];
  const nH = (n + 1) * n, E = 2 * nH, W = n + 1, V = W * W;
  const ev = new Array(E), vedges = Array.from({ length: V }, () => []), cedges = [], ecells = Array.from({ length: E }, () => []);
  for (let r = 0; r <= n; r++) for (let c = 0; c < n; c++) { const e = r * n + c; ev[e] = [r * W + c, r * W + c + 1]; }
  for (let r = 0; r < n; r++) for (let c = 0; c <= n; c++) { const e = nH + r * W + c; ev[e] = [r * W + c, (r + 1) * W + c]; }
  ev.forEach(([a, b], e) => { vedges[a].push(e); vedges[b].push(e); });
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const k = r * n + c, es = [r * n + c, (r + 1) * n + c, nH + r * W + c, nH + r * W + c + 1]; cedges.push(es); es.forEach(e => ecells[e].push(k)); }
  return (GEO[n] = { n, nH, E, V, W, ev, vedges, cedges, ecells });
}
const cellVerts = (g, k) => { const r = (k / g.n) | 0, c = k % g.n; return [r * g.W + c, r * g.W + c + 1, (r + 1) * g.W + c, (r + 1) * g.W + c + 1]; };
function degree(g, e, v) { let d = 0; for (const x of g.vedges[v]) if (e[x] === 1) d++; return d; }
// the line edges form exactly one loop? returns the loop length or 0
function loopLength(g, e) {
  let start = -1, count = 0;
  for (let x = 0; x < g.E; x++) if (e[x] === 1) { count++; if (start < 0) start = x; }
  if (!count) return 0;
  for (let v = 0; v < g.V; v++) { const d = degree(g, e, v); if (d !== 0 && d !== 2) return 0; }
  let prev = -1, cur = start, steps = 0, v = g.ev[start][1];
  do {
    steps++; prev = cur;
    cur = g.vedges[v].find(x => x !== prev && e[x] === 1);
    v = g.ev[cur][0] === v ? g.ev[cur][1] : g.ev[cur][0];
  } while (cur !== start && steps <= count);
  return steps === count ? count : 0;
}
function solvedBy(p, e) {
  const g = geo(p.n);
  if (!loopLength(g, e)) return false;
  for (let k = 0; k < p.n * p.n; k++) if (p.clue[k] >= 0 && g.cedges[k].filter(x => e[x] === 1).length !== p.clue[k]) return false;
  return true;
}
// every deduction available at the lowest tier (<= cap) that has any. 1: counting and dots. 2: one number with its corners. 3: two neighbors together.
function scan(p, e, cap) {
  const g = geo(p.n), n = p.n, out = [];
  const add = (sets, because, text, tier) => { sets = sets.filter(([x]) => e[x] === 0); if (sets.length) out.push({ sets, because, text, tier }); };
  for (let k = 0; k < n * n; k++) {
    const cl = p.clue[k]; if (cl < 0) continue;
    const es = g.cedges[k], lines = es.filter(x => e[x] === 1).length, unk = es.filter(x => e[x] === 0);
    if (!unk.length) continue;
    if (lines === cl) add(unk.map(x => [x, 2]), { cells: [k] }, `This ${cl} already has ${cl === 1 ? 'its' : 'all'} ${cl} ${cl === 1 ? 'line' : 'lines'}, so its other sides stay empty.`, 1);
    else if (lines + unk.length === cl) add(unk.map(x => [x, 1]), { cells: [k] }, `This ${cl} has only ${cl} sides that can still hold a line, so every one of them is a line.`, 1);
  }
  for (let v = 0; v < g.V; v++) {
    const es = g.vedges[v], d = degree(g, e, v), unk = es.filter(x => e[x] === 0);
    if (!unk.length) continue;
    if (d === 2) add(unk.map(x => [x, 2]), { verts: [v] }, 'A line can never branch. This dot already has two lines, so the rest stay empty.', 1);
    else if (d === 1 && unk.length === 1) add([[unk[0], 1]], { verts: [v] }, 'A line can\'t stop at a dot. This dot has only one way left to go on.', 1);
    else if (d === 0 && unk.length === 1) add([[unk[0], 2]], { verts: [v] }, 'A line through this dot would have nowhere to go on, so this side stays empty.', 1);
  }
  // closing a loop while other lines remain outside it
  {
    const parent = Array.from({ length: g.V }, (_, i) => i), find = x => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
    let total = 0; const size = new Map();
    for (let x = 0; x < g.E; x++) if (e[x] === 1) { total++; parent[find(g.ev[x][0])] = find(g.ev[x][1]); }
    for (let x = 0; x < g.E; x++) if (e[x] === 1) { const r = find(g.ev[x][0]); size.set(r, (size.get(r) || 0) + 1); }
    for (let x = 0; x < g.E; x++) if (e[x] === 0) {
      const [a, b] = g.ev[x];
      if (degree(g, e, a) === 1 && degree(g, e, b) === 1 && find(a) === find(b) && size.get(find(a)) < total) add([[x, 2]], { verts: [a, b] }, 'Drawing this would close a small loop and leave other lines outside it. There is only one loop.', 1);
    }
  }
  if (out.length || cap < 2) return out;
  const blocks = (list, tier, text) => {
    for (const cells of list) {
      const r = block(p, e, cells);
      if (r) add(r, { cells }, text, tier);
    }
  };
  const singles = []; for (let k = 0; k < n * n; k++) if (p.clue[k] >= 0) singles.push([k]);
  blocks(singles, 2, 'Try the ways this number can be drawn together with the dots at its corners. Only some fit, and this side is the same in all of them.');
  if (out.length || cap < 3) return out;
  const pairs = [];
  for (let k = 0; k < n * n; k++) {
    if (k % n < n - 1 && (p.clue[k] >= 0 || p.clue[k + 1] >= 0)) pairs.push([k, k + 1]);
    if (k < n * n - n && (p.clue[k] >= 0 || p.clue[k + n] >= 0)) pairs.push([k, k + n]);
  }
  blocks(pairs, 3, 'Look at these two neighbors together. Only some ways to draw them fit the numbers and the dots, and this side is the same in all of them.');
  return out;
}
// all arrangements of the unknown edges around some cells that fit; returns sets for edges that never change, or null
function block(p, e, cells) {
  const g = geo(p.n), edges = [...new Set(cells.flatMap(k => g.cedges[k]))], unk = edges.filter(x => e[x] === 0);
  if (!unk.length || unk.length > 9) return null;
  const verts = [...new Set(cells.flatMap(k => cellVerts(g, k)))], inBlock = new Set(edges);
  const vinfo = verts.map(v => { let ext = 0, extUnk = 0; for (const x of g.vedges[v]) if (!inBlock.has(x)) { if (e[x] === 1) ext++; else if (e[x] === 0) extUnk++; } return { v, ext, extUnk }; });
  const idx = new Map(unk.map((x, i) => [x, i])), tmp = e.slice();
  let valid = 0, always1 = (1 << unk.length) - 1, always0 = (1 << unk.length) - 1;
  for (let m = 0; m < 1 << unk.length; m++) {
    unk.forEach((x, i) => { tmp[x] = m >> i & 1 ? 1 : 2; });
    let ok = true;
    for (const k of cells) if (p.clue[k] >= 0 && g.cedges[k].filter(x => tmp[x] === 1).length !== p.clue[k]) { ok = false; break; }
    if (ok) for (const { v, ext, extUnk } of vinfo) {
      let d = ext; for (const x of g.vedges[v]) if (inBlock.has(x) && tmp[x] === 1) d++;
      if (!(d === 0 || d === 2 || (d === 1 && extUnk >= 1))) { ok = false; break; }
    }
    if (!ok) continue;
    valid++; always1 &= m; always0 &= ~m;
  }
  if (!valid) return null;
  const sets = [];
  unk.forEach((x, i) => { if (always1 >> i & 1) sets.push([x, 1]); else if (always0 >> i & 1) sets.push([x, 2]); });
  return sets.length ? sets : null;
}
function logicSolve(p, cap, e0) {
  const g = geo(p.n), e = e0 ? e0.slice() : new Array(g.E).fill(0);
  let tier = 0, score = 0;
  for (let it = 0; it < 800; it++) {
    const ds = scan(p, e, cap || 3);
    if (!ds.length) break;
    let any = false;
    for (const d of ds) for (const [x, v] of d.sets) if (e[x] === 0) { e[x] = v; any = true; tier = Math.max(tier, d.tier); score += WEIGHT[d.tier]; }
    if (!any) break;
  }
  const ok = e.every(x => x) && solvedBy(p, e);
  return { ok, e, tier, score };
}
// independent check: plain backtracking over the edges with a path tracker, no deductions
function solutions(p, max) {
  const g = geo(p.n), n = p.n, W = g.W, val = new Int8Array(g.E).fill(-1), deg = new Int8Array(g.V), pe = new Int32Array(g.V).fill(-1);
  const cl = new Int8Array(n * n), cu = new Int8Array(n * n).fill(4);
  for (let k = 0; k < n * n; k++) cl[k] = 0;
  const slots = [];
  for (let r = 0; r <= n; r++) for (let c = 0; c <= n; c++) {
    if (c < n) slots.push(r * n + c);
    if (r < n) slots.push(g.nH + r * W + c);
    slots.push(-1 - (r * W + c));
  }
  let count = 0, first = null, comps = 0, closed = false, lines = 0;
  const go = i => {
    if (count >= max) return;
    if (i === slots.length) { if (closed && lines > 0) { count++; if (!first) first = Array.from(val, x => x === 1 ? 1 : 2); } return; }
    const s = slots[i];
    if (s < 0) { const v = -1 - s; if (deg[v] === 1) return; go(i + 1); return; }
    const [a, b] = g.ev[s];
    for (const x of [0, 1]) {
      if (x === 1 && (closed || deg[a] >= 2 || deg[b] >= 2)) continue;
      let ok = true, applied = false, undo = null, dc = 0;
      const wasClosed = closed;
      for (const k of g.ecells[s]) {
        cu[k]--; if (x) cl[k]++;
        const want = p.clue[k];
        if (want >= 0 && (cl[k] > want || cl[k] + cu[k] < want)) ok = false;
      }
      if (ok && x === 1) {
        applied = true;
        const da = deg[a], db = deg[b];
        deg[a]++; deg[b]++; lines++;
        if (da === 0 && db === 0) { undo = [a, pe[a], b, pe[b]]; pe[a] = b; pe[b] = a; dc = 1; }
        else if (da === 1 && db === 0) { const oa = pe[a]; undo = [b, pe[b], oa, pe[oa]]; pe[b] = oa; pe[oa] = b; }
        else if (da === 0 && db === 1) { const ob = pe[b]; undo = [a, pe[a], ob, pe[ob]]; pe[a] = ob; pe[ob] = a; }
        else {
          const oa = pe[a], ob = pe[b];
          if (oa === b) { closed = true; dc = -1; if (comps - 1 !== 0) ok = false; }
          else { undo = [oa, pe[oa], ob, pe[ob]]; pe[oa] = ob; pe[ob] = oa; dc = -1; }
        }
        comps += dc;
      }
      if (ok) { val[s] = x; go(i + 1); val[s] = -1; }
      if (applied) {
        if (undo) { pe[undo[2]] = undo[3]; pe[undo[0]] = undo[1]; }
        closed = wasClosed; comps -= dc; deg[a]--; deg[b]--; lines--;
      }
      for (const k of g.ecells[s]) { cu[k]++; if (x) cl[k]--; }
      if (count >= max) return;
    }
  };
  go(0);
  return { count, first };
}

/* ---------------- generation ---------------- */
function randomLoop(n, rnd, frac) {
  const inside = new Array(n * n).fill(false), want = Math.round(n * n * frac);
  const at = (r, c) => r >= 0 && c >= 0 && r < n && c < n && inside[r * n + c];
  const okShape = () => {
    for (let r = 0; r <= n; r++) for (let c = 0; c <= n; c++) { const a = at(r - 1, c - 1), b = at(r - 1, c), d = at(r, c - 1), f = at(r, c); if (a === f && b === d && a !== b) return false; }
    const seen = new Set(), st = [];
    for (let r = -1; r <= n; r++) for (let c = -1; c <= n; c++) if ((r < 0 || c < 0 || r === n || c === n) && !seen.has(r * 100 + c)) { seen.add(r * 100 + c); st.push([r, c]); }
    while (st.length) { const [r, c] = st.pop(); for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const rr = r + dr, cc = c + dc; if (rr < -1 || cc < -1 || rr > n || cc > n || seen.has(rr * 100 + cc) || at(rr, cc)) continue; seen.add(rr * 100 + cc); st.push([rr, cc]); } }
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!inside[r * n + c] && !seen.has(r * 100 + c)) return false;
    return true;
  };
  const start = Math.floor(rnd() * n * n); inside[start] = true; let size = 1;
  for (let guard = 0; guard < 600 && size < want; guard++) {
    const opts = [];
    for (let k = 0; k < n * n; k++) if (!inside[k] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => at(((k / n) | 0) + dr, k % n + dc))) opts.push(k);
    if (!opts.length) break;
    const k = opts[Math.floor(rnd() * opts.length)];
    inside[k] = true;
    if (okShape()) size++; else inside[k] = false;
  }
  const g = geo(n), e = new Array(g.E).fill(2);
  for (let x = 0; x < g.E; x++) {
    const cells = g.ecells[x].map(k => inside[k]);
    const a = cells.length === 2 ? cells[0] : cells[0], b = cells.length === 2 ? cells[1] : false;
    if (a !== b) e[x] = 1;
  }
  return { e, size };
}
const COUNT = 120, PER = 20, K = 3;
const PACKS = ['4 x 4 and 5 x 5', '5 x 5 and 6 x 6', '6 x 6', '7 x 7', '8 x 8', '9 x 9'];
function params(level) {
  const pack = Math.floor((level - 1) / PER), pos = (level - 1) % PER;
  const n = [pos < 8 ? 4 : 5, pos < 10 ? 5 : 6, 6, 7, 8, 9][pack];
  return { n, cap: [1, 2, 3, 3, 3, 3][pack], minTier: [1, 1, 1, 1, 2, 2][pack], pos: pos / (PER - 1), frac: .55 };
}
function build(n, rnd, cap, frac) {
  const g = geo(n), loop = randomLoop(n, rnd, frac);
  if (loop.size < Math.max(3, n * n * .3)) return null;
  const clue = Array.from({ length: n * n }, (_, k) => g.cedges[k].filter(x => loop.e[x] === 1).length);
  const p = { n, clue: clue.slice() };
  for (const k of shuffle(Array.from({ length: n * n }, (_, i) => i), rnd)) {
    const keep = p.clue[k]; p.clue[k] = -1;
    if (!logicSolve(p, cap).ok) p.clue[k] = keep;
  }
  return p;
}
function generateSeed(seed, par) {
  const rnd = rngFrom(seed), found = [];
  for (let tries = 0; tries < 200 && found.length < (par.k || K); tries++) {
    const p = build(par.n, rnd, par.cap, par.frac);
    if (!p) continue;
    const r = logicSolve(p, par.cap);
    if (!r.ok || r.tier < par.minTier) continue;
    if (solutions(p, 2).count !== 1) continue;
    found.push({ p, tier: r.tier, score: r.score });
  }
  if (!found.length) throw new Error('could not build a slitherlink');
  found.sort((x, y) => x.score - y.score);
  const f = found[Math.round(par.pos * (found.length - 1))];
  f.p.tier = f.tier;
  return f.p;
}
const generateLevel = level => { const p = generateSeed(level * 3001 + 5, params(level)); return { n: p.n, c: p.clue.map(x => x < 0 ? '.' : x).join(''), t: p.tier }; };
const unpack = d => ({ n: d.n, clue: [...d.c].map(x => x === '.' ? -1 : +x), tier: d.t });
const daily = date => { const p = generateSeed(dayKey(date) * 19 + 1, { n: [6, 6, 7, 7, 7, 8, 8][date.getDay()], cap: 3, minTier: 1, pos: .5, frac: .55, k: 2 }); return { n: p.n, clue: p.clue, tier: p.tier }; };
/*DATA*/
const DATA = [{"n":4,"c":"00..1..32..12112","t":1},{"n":4,"c":".12110.......20.","t":1},{"n":4,"c":"01220.2.1.......","t":1},{"n":4,"c":"..2..30...1.0.2.","t":1},{"n":4,"c":"....03.1...1012.","t":1},{"n":4,"c":".20...10...121..","t":1},{"n":4,"c":".......110...01.","t":1},{"n":4,"c":"..2.0..32..2.23.","t":1},{"n":5,"c":".111....02...1.1023..0...","t":1},{"n":5,"c":"121..2.1..30.2.21211.....","t":1},{"n":5,"c":".2...20120....010..0.2...","t":1},{"n":5,"c":".2...20.01...2.2..110.000","t":1},{"n":5,"c":"0..0...23...0.2....31121.","t":1},{"n":5,"c":"2220.1.22.1.12.11.1.2..0.","t":1},{"n":5,"c":"..0......23110113102...2.","t":1},{"n":5,"c":"0.32.0212.2.1..3.0121....","t":1},{"n":5,"c":"1122...11..1.2.10.10.220.","t":1},{"n":5,"c":"01.101..102....1.013..1..","t":1},{"n":5,"c":"1..0.1.20021..1....221112","t":1},{"n":5,"c":"01.2.1..23...03.1..3.332.","t":1},{"n":5,"c":"..0.1...1.21....0211.23..","t":2},{"n":5,"c":"..00.3......12220....211.","t":2},{"n":5,"c":".1....1..1.03..1...02.1..","t":2},{"n":5,"c":".11221.0....22.2....13..0","t":2},{"n":5,"c":"0..120.1....0010.2.....3.","t":2},{"n":5,"c":".1.1.....0200....2.03.2..","t":2},{"n":5,"c":"1.21...0.....0101.22..0..","t":2},{"n":5,"c":".3.1..1.203......320.1...","t":2},{"n":5,"c":"...0.30..03.0..2.1132....","t":2},{"n":5,"c":".12..10..1...2.2.11.0..00","t":2},{"n":6,"c":"2.1.1.1.0.3.1......131.1.2.10..2..0.","t":2},{"n":6,"c":"2..3.22....31.1.2.1..3102.02...33.1.","t":2},{"n":6,"c":"2..1.12.0..22.....0.......02.2.0.0.1","t":2},{"n":6,"c":"0....3.002...10.12.2....10...1..1..1","t":2},{"n":6,"c":"1..1...1..011.0.0...2...0.1232.0.0..","t":2},{"n":6,"c":".1..2.1..01..1..03300.1.2..12..1....","t":2},{"n":6,"c":"..20.02...1.20.........01.3.32.1....","t":2},{"n":6,"c":"0.1.120....2..30...2..13..21.2.1....","t":2},{"n":6,"c":".121.11...1...3..1.1..212002.0.2....","t":2},{"n":6,"c":"..0..011..1..12...1.01.31...3..1...3","t":2},{"n":6,"c":".12..02.21.1...1...3..1210.1.2..3..1","t":3},{"n":6,"c":"0..23.0.1...0..0....20.1.0.10..0..2.","t":3},{"n":6,"c":"1..1..3.1..1.....2..3.113....3.011..","t":3},{"n":6,"c":".1.....03.02...10.0...1.13...1.122..","t":2},{"n":6,"c":".13.12....0.0.0...0...11.3...11..11.","t":3},{"n":6,"c":"1.2...2.1011....1..3.01.......01.200","t":3},{"n":6,"c":"1....20...01..121..0...20121.1....1.","t":3},{"n":6,"c":"01..0..2..20.1...21.0.....10.10..1..","t":3},{"n":6,"c":"02.......00112....0...0...0...0.0.32","t":3},{"n":6,"c":"..1.102...1.31........2021111..3.3.0","t":3},{"n":6,"c":"0..1..1..1.1.3..0..2...1.2....011113","t":3},{"n":6,"c":"0.0..0...0.023...2...1......0.211.1.","t":3},{"n":6,"c":".2.....02.00..11..10....1.3.3......3","t":3},{"n":6,"c":"0.2..11.2.11.....1.100..1..12.3.1.1.","t":3},{"n":6,"c":".0..1..0..0..021.1.1.....1.0.3.1.1..","t":3},{"n":6,"c":"...22.011.3.....1..31.0101.2...0.22.","t":3},{"n":6,"c":"..0..00..3..1..1....1.022...0.223.1.","t":3},{"n":6,"c":"0.11.0.......20.3..0.12...0.2.21..2.","t":3},{"n":6,"c":"...1..11.211.1..13.01...1.12.0.1...0","t":3},{"n":6,"c":"0..1.1.1.1.2.2.0.2120...2...21..1..0","t":3},{"n":7,"c":".1..1.0..1..0.11.1.10.0.3...1...3.0..0..0..1.1.1.","t":3},{"n":7,"c":".2..23..22...100.2.0....3.0....3.0.00.......01222","t":3},{"n":7,"c":"002..00...0......2..30..1.....20..3.3..0..2..1.1.","t":3},{"n":7,"c":".1......0.3.021.1.1.1.01......22.1.1....0..0..0.0","t":3},{"n":7,"c":"0.3..13....0..3.200..21...02..0.1........0.0.00..","t":2},{"n":7,"c":".1..0..1.....11.01.131...1...0..22.......3131..0.","t":3},{"n":7,"c":"..11.1.21.00...0...01.2......3..3.20..0.32.0.....","t":3},{"n":7,"c":"0..2..2...00.3.0.10.....21..0....111.1.20.3....1.","t":3},{"n":7,"c":"01..2...1.23.2..11.013...0112..1....2.2...13.0..0","t":3},{"n":7,"c":"3...0..112...0...1.0..0121...0....0....0.1211...1","t":3},{"n":7,"c":"22.1.0..1..2101....1.200.1..2.....1.1..21.1.1.1.0","t":3},{"n":7,"c":"2..1.201.0....110..13..232......2..0....31..02...","t":3},{"n":7,"c":".0....011.112....0.1..3.02..1.....01...3..2.1.2.0","t":3},{"n":7,"c":"2.1..3.2......2.0022.11000.......12....32..00...0","t":3},{"n":7,"c":"...1..1200....3..3..2..1.1.120....0...11....1.00.","t":3},{"n":7,"c":"..01...00....1...3..2...1...0120..2...0101.2.....","t":3},{"n":7,"c":"...2.220..00.2.12...10..2.1.0..11........10.02..2","t":3},{"n":7,"c":"2....131.00........1....01.101..3..001.1.0....0..","t":3},{"n":7,"c":"...0..020......13.00.3......2..1.23..011.1.1....2","t":3},{"n":7,"c":"..11.1.0133.1....1..1..1.1.32..32...10....221..12","t":3},{"n":8,"c":"0...0..0..0..0..0....2..1233..022......1...000....0...1131.12...","t":3},{"n":8,"c":".3.1..2.1...000.1..0.12..3......1....10....0.00.3.2..0...12..1.0","t":3},{"n":8,"c":"1....00.2.10100.1.1.............1111.130..0..0.210..21.....3..1.","t":3},{"n":8,"c":"..002..30......3..11.....1..000..1....121.1210...0.......0.0.1.3","t":2},{"n":8,"c":"2.1..1..23111.01......01....1...0...2.0....22...00101.3.....1.1.","t":3},{"n":8,"c":"0.12.......3...100.222.1.......1..02..0.0.1...01002.0.......1.1.","t":3},{"n":8,"c":".112.3...0..11.0.0....1....0...033..00..11.1.........1.1.00..0.0","t":3},{"n":8,"c":"..3..00.10.0.....0...331.0.......0.1..1.2...10..2101.0.0.2...0..","t":3},{"n":8,"c":"..1..1..10...0.1..0.3.1..0.3...1.0.2111........0..0..0....10..0.","t":3},{"n":8,"c":"2..2.10.2..11.0.1.0...0.......1..0.3.1.01..2.1...0....0..11.2..0","t":3},{"n":8,"c":"312..1..2.....21...10.20.011.11..1......1.2.11.0..0.....22..0.0.","t":3},{"n":8,"c":".1..2.2.0.2.2...0.1..31201211........001.1.3....0.11..01.01.....","t":3},{"n":8,"c":"1....1...1.1..011.2...0.3.0.0.0.22..2.....2..3.10..10..0..1...0.","t":3},{"n":8,"c":".3121.....2.1.01..1.2..12...3.1.2.....311221..2.....1.2.0000.1..","t":3},{"n":8,"c":".0.0...03..0.00..1.1......311.1010............2.100.0002...1....","t":3},{"n":8,"c":"..1..2.100..10.....3..1.11.2..2.2....32122.1.112...1.1110.3..2..","t":3},{"n":8,"c":".2111.1...1..0.111.13.0......0.30.1.11..0...23....0...01.00.1.1.","t":3},{"n":8,"c":".111100...........22..102..32..02.21.221..1.....11.0.3....1122.1","t":3},{"n":8,"c":".0.0..0..0...12..1..12.10..1..11..1.13.102...1...1.0.....1.1..12","t":3},{"n":8,"c":".131..0.1..110.13..2...2..13.3..0.2.0..1......0.0..0..020..111..","t":3},{"n":9,"c":"0.0..0.0...0.1..0......1..100.0..1...1...0..133......11..0..0...13100....2.....12","t":3},{"n":9,"c":"...013.0.0...2..0...0....11.2....1...0.20..02.0..1....0..1..0.3.3..000...22.....1","t":2},{"n":9,"c":"...010.0.00...1......2....022.0.3..........31..0.0.1..11.....0.2.00000.3.........","t":3},{"n":9,"c":"..0..0.0.0.0.....3....001...2.......2311..01.2..1.1..1.31.1...13.10..001...1.1...","t":3},{"n":9,"c":".....111.1000...0....10...1.2..1.0..1..1...21.02.10......2....000....0......0..0.","t":3},{"n":9,"c":"..22.1.0.2.2132........0...1......21..0.1..101.0.3.1..1...1.3.02.01..1....3.1..0.","t":3},{"n":9,"c":".11..1.21..0..00.310......2.0.00..3......2...1....1...1.2010.00.1...0000.310.....","t":3},{"n":9,"c":"..1.1.2..1....00.23.00...12...0......0..0001.1.3.....1..0..1.0...00...0.0..0.0.0.","t":3},{"n":9,"c":"...1..1.02..1.13.01110..2.0..0.0...0.00...1.....0...0.1...02..0..3...0..1.0.2..0.","t":3},{"n":9,"c":".13.....3...11122.3.11.0......3.0.3..02.0...1..21..0..0......11..3.112..0..13..0.","t":3},{"n":9,"c":".31.11.1.......00..110...0......13211..2......102..2.10...202....013.31.0..1....0","t":3},{"n":9,"c":"3.3.0...0..0...0...0..2....1..00..00...02.....0....1...0...1..01.0.0..0.2...1..0.","t":3},{"n":9,"c":".0.........12.12002.23....03.01.013..3........1..002.3.1.2....1.2.2...2..101..13.","t":3},{"n":9,"c":"0..3..21...011......0....3.0....01.1.3223...11.....0..1.1.0..0...1..01.10...222..","t":3},{"n":9,"c":"..1....2110...22.1.0.1.........22.101.0.11.3.20..01.10.....2....2.0....0.0...0..0","t":3},{"n":9,"c":"...3..0..31.0....03....10....0.1.0.01..0......0....320....0....1000.3.1........0.","t":3},{"n":9,"c":".12..1.23.31.00...0.....1.2...2........3.220.0..02...1.0..0...10...2.0....0...21.","t":3},{"n":9,"c":"01.0..1...2.2.2100......2..1.12....00.1..0..22.1...0..3.0........223..01..1..1.12","t":3},{"n":9,"c":"...31.....3212.1.2....3..30.0.2......00..0....0.3...01..1.1..0..321.....0...233.3","t":3},{"n":9,"c":"01..1.1121....0...1.2..001132.3.....121....2....3.3..33....20...1.1..12.0..0..11.","t":3}];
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
const GAME = {
  id: 'slitherlink', title: 'Slitherlink', count: COUNT, per: PER, packs: PACKS, daily,
  how: ['Draw one single loop along the dotted grid. The loop never branches or crosses itself.', 'A number tells how many sides of its cell the loop uses. Empty cells can have any count.', 'Tap near a side to draw it, tap again to mark it empty with a cross, once more to clear.'],
  make: makeLevel,
  fresh: pz => ({ e: new Array(geo(pz.n).E).fill(0) }),
  solved: (pz, st) => solvedBy(pz, st.e),
  stats: (pz, st) => [['Lines', st.e.filter(x => x === 1).length]],
  hint(pz, st) {
    const sol = logicSolve(pz, 3).e, g = geo(pz.n);
    const wrong = st.e.findIndex((x, k) => x && x !== sol[k]);
    if (wrong >= 0) return { text: st.e[wrong] === 1 ? 'This line is not part of the loop.' : 'This cross is wrong. The loop uses this side.', edges: [wrong], vals: [], cells: [], verts: [] };
    // follow the logic forward until it reaches a side that has to hold a line
    const t = st.e.slice();
    for (let it = 0; it < 300; it++) {
      const ds = scan(pz, t, 3);
      if (!ds.length) break;
      const d = ds.find(q => q.sets.some(([x, v]) => v === 1 && st.e[x] === 0)) || null;
      if (d) { const sets = d.sets.filter(([x, v]) => v === 1 && st.e[x] === 0); return { text: d.text, edges: sets.map(x => x[0]), vals: sets.map(x => x[1]), cells: d.because.cells || [], verts: d.because.verts || [] }; }
      for (const q of ds) for (const [x, v] of q.sets) if (t[x] === 0) t[x] = v;
    }
    const k = st.e.findIndex((x, i) => !x && sol[i] === 1);
    return k < 0 ? null : { text: 'The loop goes along this side.', edges: [k], vals: [1], cells: [], verts: [] };
  },
  draw(g, w, h, S) {
    const { pz, st } = S, n = pz.n, col = S.col, now = performance.now(), G = geo(n);
    const s = Math.floor(Math.min((w - 20) / n, (h - 20) / n, 64)), size = s * n, x0 = Math.round((w - size) / 2), y0 = Math.round((h - size) / 2);
    S.geo = { x0, y0, s };
    const vx = v => x0 + (v % G.W) * s, vy = v => y0 + ((v / G.W) | 0) * s;
    // glance at the numbers that are already broken
    const bad = new Set(), badV = new Set();
    for (let k = 0; k < n * n; k++) if (S.O.mistakes !== false && pz.clue[k] >= 0) { const es = G.cedges[k], l = es.filter(x => st.e[x] === 1).length, c = es.filter(x => st.e[x] === 2).length; if (l > pz.clue[k] || 4 - c < pz.clue[k]) bad.add(k); }
    for (let v = 0; v < G.V; v++) if (S.O.mistakes !== false && degree(G, st.e, v) > 2) badV.add(v);
    const hintCells = S.hint ? new Set(S.hint.cells) : new Set();
    // the finished loop is filled in
    if (S.done) {
      const t = Math.min(1, (now - S.doneT) / 500);
      g.fillStyle = `rgba(227,178,60,${.32 * t})`;
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        let left = 0; for (let q = 0; q <= c; q++) if (st.e[G.nH + r * G.W + q] === 1) left++;
        if (left % 2 === 1) g.fillRect(x0 + c * s, y0 + r * s, s, s);
      }
    }
    for (const k of hintCells) { g.fillStyle = 'rgba(227,178,60,.35)'; g.fillRect(x0 + (k % n) * s, y0 + ((k / n) | 0) * s, s, s); }
    // numbers
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let k = 0; k < n * n; k++) if (pz.clue[k] >= 0) {
      const sat = G.cedges[k].filter(x => st.e[x] === 1).length === pz.clue[k];
      g.fillStyle = bad.has(k) ? col.red : S.O.dim !== false && sat ? 'rgba(26,26,26,.38)' : col.ink; g.font = `600 ${Math.round(s * .5)}px Georgia,serif`;
      g.fillText(pz.clue[k], x0 + (k % n) * s + s / 2, y0 + ((k / n) | 0) * s + s * .54);
    }
    // dots
    g.fillStyle = col.ink;
    for (let v = 0; v < G.V; v++) { g.beginPath(); g.arc(vx(v), vy(v), badV.has(v) ? 5 : 2.6, 0, 7); if (badV.has(v)) { g.fillStyle = col.red; g.fill(); g.fillStyle = col.ink; } else g.fill(); }
    // crosses and lines
    for (let x = 0; x < G.E; x++) {
      const [a, b] = G.ev[x], mx = (vx(a) + vx(b)) / 2, my = (vy(a) + vy(b)) / 2, q = easeOut(S.pp(x));
      if (st.e[x] === 2) { const d = s * .09 * (.6 + .4 * q); g.strokeStyle = 'rgba(26,26,26,.5)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(mx - d, my - d); g.lineTo(mx + d, my + d); g.moveTo(mx + d, my - d); g.lineTo(mx - d, my + d); g.stroke(); }
      else if (st.e[x] === 1) {
        g.strokeStyle = col.ink; g.lineWidth = Math.max(3.5, s * .1); g.lineCap = 'round';
        g.beginPath(); g.moveTo(mx + (vx(a) - mx) * q, my + (vy(a) - my) * q); g.lineTo(mx + (vx(b) - mx) * q, my + (vy(b) - my) * q); g.stroke(); g.lineCap = 'butt';
      }
    }
    // hint
    if (S.hint) {
      for (const v of S.hint.verts) { g.strokeStyle = col.ink; g.lineWidth = 2; g.beginPath(); g.arc(vx(v), vy(v), 8, 0, 7); g.stroke(); }
      S.hint.edges.forEach((x, i) => {
        const [a, b] = G.ev[x], v = S.hint.vals[i];
        g.lineCap = 'round';
        g.strokeStyle = col.paper; g.lineWidth = 9; g.beginPath(); g.moveTo(vx(a), vy(a)); g.lineTo(vx(b), vy(b)); g.stroke();
        g.strokeStyle = col.yellow; g.lineWidth = 6; g.beginPath(); g.moveTo(vx(a), vy(a)); g.lineTo(vx(b), vy(b)); g.stroke();
        if (v === 1) { g.strokeStyle = col.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(vx(a), vy(a)); g.lineTo(vx(b), vy(b)); g.stroke(); }
        else if (v === 2) { const mx = (vx(a) + vx(b)) / 2, my = (vy(a) + vy(b)) / 2, d = s * .1; g.strokeStyle = col.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(mx - d, my - d); g.lineTo(mx + d, my + d); g.moveTo(mx + d, my - d); g.lineTo(mx - d, my + d); g.stroke(); }
        g.lineCap = 'butt';
      });
    }
  },
  bind(cv, S) {
    const edgeAt = e => {
      const p = cv.point(e), { x0, y0, s } = S.geo, n = S.pz.n, G = geo(n);
      let u = (p.x - x0) / s, v = (p.y - y0) / s;
      if (u < -.45 || v < -.45 || u > n + .45 || v > n + .45) return -1;
      u = Math.min(n - 1e-6, Math.max(0, u)); v = Math.min(n - 1e-6, Math.max(0, v));
      const c = Math.floor(u), r = Math.floor(v), fu = u - c, fv = v - r;
      const d = [fv, 1 - fv, fu, 1 - fu], m = d.indexOf(Math.min(...d));
      return G.cedges[r * n + c][m];
    };
    const onDown = e => {
      if (S.done || !S.pz) return;
      const x = edgeAt(e);
      if (x < 0) return;
      e.preventDefault();
      S.snap();
      const cur = S.st.e[x];
      S.st.e[x] = e.button === 2 ? (cur === 2 ? 0 : 2) : (cur + 1) % 3;
      S.pop(x); S.sfx(S.st.e[x] === 1 ? 'place' : 'tick');
      S.changed();
    };
    const noMenu = e => e.preventDefault();
    cv.el.addEventListener('pointerdown', onDown); cv.el.addEventListener('contextmenu', noMenu);
    return () => { cv.el.removeEventListener('pointerdown', onDown); cv.el.removeEventListener('contextmenu', noMenu); };
  }
};

const SPEC = {
  id: 'slitherlink', title: 'Slitherlink', tagline: 'One loop. Every number counts its sides.', cat: 'puzzle', kind: 'solo',
  how: 'Draw a single closed loop along the grid. Each number says how many sides of its cell the loop touches. 120 levels and a daily puzzle.',
  colors: ['#2f8c88', '#124542'], players: { min: 1, max: 1 }, modes: [],
  options: [
    { id: 'mistakes', label: 'Show mistakes', hint: 'Mark clashes in red as you go. Turn off for a harder solve', type: 'toggle', default: true },    { id: 'dim', label: 'Fade finished clues', hint: 'Grey out a number once it has all its lines', type: 'toggle', default: true },
    { id: 'hints', label: 'Hint button', hint: 'Show a Hint button that points at a safe next step. Using hints costs a star', type: 'toggle', default: true },
    { id: 'undo', label: 'Undo button', hint: 'Allow taking back moves', type: 'toggle', default: true },
    { id: 'timer', label: 'Show timer', hint: 'Show the clock while you solve', type: 'toggle', default: true }
  ],
  cover() {
    const clue = [['', 2, '', 1], [3, '', 2, ''], ['', 2, 3, ''], [2, '', '', 2]];
    let t = '';
    const pts = [[1, 0], [3, 0], [3, 1], [4, 1], [4, 3], [3, 3], [3, 4], [1, 4], [1, 3], [0, 3], [0, 1], [1, 1]];
    const P = q => `${96 + q[0] * 80} ${96 + q[1] * 80}`;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (clue[r][c] !== '') t += `<text x="${96 + c * 80 + 40}" y="${96 + r * 80 + 55}" text-anchor="middle" font-family="Georgia,serif" font-weight="600" font-size="38" fill="#1a1a1a">${clue[r][c]}</text>`;
    let dots = '';
    for (let r = 0; r <= 4; r++) for (let c = 0; c <= 4; c++) dots += `<circle cx="${96 + c * 80}" cy="${96 + r * 80}" r="5" fill="#1a1a1a"/>`;
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/><path d="M${pts.map(P).join(' L')}Z" fill="#e3b23c" fill-opacity=".3" stroke="#1a1a1a" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/>${t}${dots}</svg>`;
  },
  mount(el, ctx) { return mountShell(el, ctx, GAME); }
};
SPEC.logic = { COUNT, PER, DATA, params, geo, scan, logicSolve, solutions, solvedBy, loopLength, randomLoop, generateLevel, makeLevel, unpack, daily, dayKey, streak };
if (typeof document !== 'undefined') Arcade.css(shellCss('slitherlink'));
Arcade.register(SPEC);
})();
