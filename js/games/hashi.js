(function () {
'use strict';
/* ---------------- rules ---------------- */
// Join the islands with bridges. A number says how many bridges touch that island. Bridges run straight up, down,
// left or right, never cross each other or an island, and there are at most two between the same pair.
// Every island ends up connected to every other. A puzzle is { n, isl: [[row, col, number]] }.
// The board is { b: [0..2 bridges per edge] } where the edges are the straight neighbors of the puzzle (see edgesOf).
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const WEIGHT = [0, 1, 3, 8];
// edges between neighboring islands in a row or column, plus which edges cross
function edgesOf(p) {
  if (p._g) return p._g;
  const n = p.n, at = new Map(); p.isl.forEach(([r, c], i) => at.set(r * n + c, i));
  const edges = [];
  p.isl.forEach(([r, c], i) => {
    for (let q = c + 1; q < n; q++) if (at.has(r * n + q)) { edges.push({ a: i, b: at.get(r * n + q), h: true, r, c0: c, c1: q }); break; }
    for (let q = r + 1; q < n; q++) if (at.has(q * n + c)) { edges.push({ a: i, b: at.get(q * n + c), h: false, c, r0: r, r1: q }); break; }
  });
  edges.forEach(e => { e.cross = []; });
  edges.forEach((e, i) => edges.forEach((f, j) => { if (e.h && !f.h && f.c > e.c0 && f.c < e.c1 && e.r > f.r0 && e.r < f.r1) { e.cross.push(j); f.cross.push(i); } }));
  const inc = p.isl.map(() => []);
  edges.forEach((e, i) => { inc[e.a].push(i); inc[e.b].push(i); });
  const g = { edges, inc };
  Object.defineProperty(p, '_g', { value: g, enumerable: false });
  return g;
}
function needs(p, b) {
  const g = edgesOf(p), need = p.isl.map(x => x[2]);
  g.edges.forEach((e, i) => { need[e.a] -= b[i]; need[e.b] -= b[i]; });
  return need;
}
function components(p, b, extra) {
  const g = edgesOf(p), parent = p.isl.map((_, i) => i), find = x => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  g.edges.forEach((e, i) => { if (b[i] > 0 || (extra && extra[0] === i)) parent[find(e.a)] = find(e.b); });
  return { find };
}
function solvedBy(p, b) {
  const g = edgesOf(p);
  if (needs(p, b).some(x => x !== 0)) return false;
  for (let i = 0; i < g.edges.length; i++) if (b[i] > 0 && g.edges[i].cross.some(j => b[j] > 0)) return false;
  const { find } = components(p, b), root = find(0);
  return p.isl.every((_, i) => find(i) === root);
}
// how many more bridges each edge can take: basic = room on both islands and no crossing; closing = also never seal off a group
function capacity(p, b, closing) {
  const g = edgesOf(p), need = needs(p, b);
  return g.edges.map((e, i) => {
    if (e.cross.some(j => b[j] > 0)) return 0;
    let k = Math.min(2 - b[i], need[e.a], need[e.b]);
    if (!closing) return Math.max(0, k);
    for (; k > 0; k--) {
      const nb = b.slice(); nb[i] += k;
      const { find } = components(p, nb), nd = needs(p, nb), r = find(e.a);
      let open = false, size = 0;
      p.isl.forEach((_, q) => { if (find(q) === r) { size++; if (nd[q] > 0) open = true; } });
      if (open || size === p.isl.length) break;
    }
    return Math.max(0, k);
  });
}
// deductions of the lowest tier (<= cap) that has any. 1: an island's spare bridges and its neighbors. 2: never sealing off a group. 3: a group's only way out.
function scan(p, b, cap) {
  const g = edgesOf(p), need = needs(p, b), out = [];
  // adds are [edge, bridges to have at least]
  const add = (adds, because, text, tier) => { adds = adds.map(([e, k]) => [e, b[e] + k]).filter(([e, t]) => t > b[e] && t <= 2); if (adds.length) out.push({ adds, because, text, tier }); };
  for (const mode of cap >= 2 ? [0, 1] : [0]) {
    const room = capacity(p, b, mode === 1), tier = mode + 1;
    p.isl.forEach((isl, i) => {
      if (need[i] <= 0) return;
      const es = g.inc[i].filter(e => room[e] > 0), S = es.reduce((a, e) => a + room[e], 0);
      if (!es.length) return;
      if (S === need[i]) add(es.map(e => [e, room[e]]), [i], (es.length === 1 ? `This ${isl[2]} still needs ${need[i]} ${need[i] === 1 ? 'bridge' : 'bridges'} and has only one way to get ${need[i] === 1 ? 'it' : 'them'}, so that bridge is built.` : `This ${isl[2]} still needs ${need[i]} ${need[i] === 1 ? 'bridge' : 'bridges'} and has room for exactly ${S}, so every one of them is built.`), tier);
      else {
        const lb = es.map(e => [e, need[i] - (S - room[e])]).filter(([, k]) => k > 0);
        add(lb, [i], mode === 0 ? `This ${isl[2]} needs ${need[i]} more. Its other neighbors can't take enough, so this bridge must be built.` : `Bridges that cut a group off from the rest are not allowed. That leaves this ${isl[2]} no choice: this bridge is needed.`, tier);
      }
    });
    if (out.length) return out;
  }
  if (cap < 3) return out;
  const room = capacity(p, b, true), { find } = components(p, b), roots = new Set(p.isl.map((_, i) => find(i)));
  if (roots.size > 1) for (const r of roots) {
    const way = [];
    g.edges.forEach((e, i) => { if (room[i] > 0 && (find(e.a) === r) !== (find(e.b) === r)) way.push(i); });
    const members = p.isl.map((_, i) => i).filter(i => find(i) === r);
    if (way.length === 1) add([[way[0], 1]], members, 'This group of islands has to join the rest, and this is the only bridge left that can do it.', 3);
  }
  return out;
}
function logicSolve(p, cap, b0) {
  const g = edgesOf(p), b = b0 ? b0.slice() : new Array(g.edges.length).fill(0);
  let tier = 0, score = 0;
  for (let it = 0; it < 500; it++) {
    const ds = scan(p, b, cap || 3);
    if (!ds.length) break;
    let any = false;
    for (const d of ds) for (const [e, t] of d.adds) if (b[e] < t) { b[e] = t; any = true; tier = Math.max(tier, d.tier); score += WEIGHT[d.tier]; }
    if (!any) break;
  }
  return { ok: solvedBy(p, b), b, tier, score };
}
// independent check: plain backtracking over every edge, no deductions
function solutions(p, max) {
  const g = edgesOf(p), E = g.edges.length, b = new Array(E).fill(0), need = p.isl.map(x => x[2]), left = p.isl.map((_, i) => g.inc[i].length);
  const order = g.edges.map((_, i) => i).sort((x, y) => Math.min(g.edges[x].a, g.edges[x].b) - Math.min(g.edges[y].a, g.edges[y].b) || x - y);
  let count = 0, first = null;
  const go = i => {
    if (count >= max) return;
    if (i === E) {
      if (need.some(x => x !== 0)) return;
      const { find } = components(p, b), r = find(0);
      if (p.isl.every((_, q) => find(q) === r)) { count++; if (!first) first = b.slice(); }
      return;
    }
    const e = order[i], { a, b: bb } = g.edges[e];
    left[a]--; left[bb]--;
    for (let k = 0; k <= 2; k++) {
      if (k > need[a] || k > need[bb]) break;
      if (k && g.edges[e].cross.some(j => b[j] > 0)) break;
      need[a] -= k; need[bb] -= k; b[e] = k;
      if (need[a] <= 2 * left[a] && need[bb] <= 2 * left[bb]) go(i + 1);
      need[a] += k; need[bb] += k; b[e] = 0;
      if (count >= max) break;
    }
    left[a]++; left[bb]++;
  };
  go(0);
  return { count, first };
}

/* ---------------- generation ---------------- */
function build(n, rnd, count, extra) {
  const grid = new Array(n * n).fill(0);            // 0 free, 1 island, 2 bridge cell
  const isl = [], links = [];
  const place = (r, c) => { grid[r * n + c] = 1; isl.push([r, c, 0]); return isl.length - 1; };
  const adjacentIsland = (r, c, skip) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => { const rr = r + dr, cc = c + dc; return rr >= 0 && cc >= 0 && rr < n && cc < n && grid[rr * n + cc] === 1 && rr * n + cc !== skip; });
  place(Math.floor(rnd() * n), Math.floor(rnd() * n));
  for (let guard = 0; guard < 400 && isl.length < count; guard++) {
    const ai = Math.floor(rnd() * isl.length), [r, c] = isl[ai];
    const [dr, dc] = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(rnd() * 4)];
    const len = 2 + Math.floor(rnd() * 3);
    let ok = true, rr = r, cc = c;
    for (let s = 1; s <= len; s++) {
      rr += dr; cc += dc;
      if (rr < 0 || cc < 0 || rr >= n || cc >= n || grid[rr * n + cc]) { ok = false; break; }
    }
    if (!ok) continue;
    if (adjacentIsland(rr, cc, r * n + c) || (len === 1)) continue;
    // the bridge cells must not run alongside nothing odd: only free cells
    const cells = []; for (let s = 1; s < len; s++) cells.push((r + dr * s) * n + (c + dc * s));
    if (cells.some(k => grid[k])) continue;
    // keep new island away from touching other islands sideways
    const bi = place(rr, cc);
    cells.forEach(k => { grid[k] = 2; });
    links.push([ai, bi, rnd() < .35 ? 2 : 1]);
  }
  // extra bridges between islands that already see each other
  for (let tries = 0; tries < extra * 6; tries++) {
    if (links.length >= isl.length - 1 + extra) break;
    const ai = Math.floor(rnd() * isl.length), [r, c] = isl[ai];
    const [dr, dc] = [[1, 0], [0, 1]][Math.floor(rnd() * 2)];
    let rr = r + dr, cc = c + dc; const cells = [];
    while (rr >= 0 && cc >= 0 && rr < n && cc < n && !grid[rr * n + cc]) { cells.push(rr * n + cc); rr += dr; cc += dc; }
    if (rr < 0 || cc < 0 || rr >= n || cc >= n || grid[rr * n + cc] !== 1 || !cells.length) continue;
    const bi = isl.findIndex(x => x[0] === rr && x[1] === cc);
    if (links.some(l => (l[0] === ai && l[1] === bi) || (l[0] === bi && l[1] === ai))) continue;
    cells.forEach(k => { grid[k] = 2; });
    links.push([ai, bi, rnd() < .3 ? 2 : 1]);
  }
  if (isl.length < Math.max(4, count - 3)) return null;
  links.forEach(([a, b, k]) => { isl[a][2] += k; isl[b][2] += k; });
  // order islands row by row so a puzzle looks the same however it was grown
  isl.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  return { n, isl };
}
const COUNT = 120, PER = 20, K = 4;
const PACKS = ['5 x 5 and 7 x 7', '7 x 7', '7 x 7 and 9 x 9', '9 x 9', '9 x 9 and 11 x 11', '11 x 11'];
function params(level) {
  const pack = Math.floor((level - 1) / PER), pos = (level - 1) % PER;
  const n = [pos < 6 ? 5 : 7, 7, pos < 8 ? 7 : 9, 9, pos < 10 ? 9 : 11, 11][pack];
  const dens = [.26, .24, .24, .24, .22, .22][pack];
  return { n, cap: [1, 2, 2, 3, 3, 3][pack], minTier: [1, 1, 1, 1, 2, 2][pack], pos: pos / (PER - 1), count: Math.round(n * n * dens), extra: [0, 1, 2, 3, 4, 5][pack] };
}
function generateSeed(seed, par) {
  const rnd = rngFrom(seed), found = [];
  for (let tries = 0; tries < 1500 && found.length < (par.k || K); tries++) {
    const p = build(par.n, rnd, par.count, par.extra);
    if (!p) continue;
    const r = logicSolve(p, par.cap);
    if (!r.ok || r.tier < par.minTier) continue;
    if (solutions(p, 2).count !== 1) continue;
    found.push({ p, tier: r.tier, score: r.score });
  }
  if (!found.length) throw new Error('could not build a hashi');
  found.sort((x, y) => x.score - y.score);
  const f = found[Math.round(par.pos * (found.length - 1))];
  f.p.tier = f.tier;
  return f.p;
}
const generateLevel = level => { const p = generateSeed(level * 2003 + 13, params(level)); return { n: p.n, i: p.isl, t: p.tier }; };
const unpack = d => ({ n: d.n, isl: d.i, tier: d.t });
const daily = date => { const d = date.getDay(), n = [7, 7, 9, 9, 9, 11, 11][d]; const p = generateSeed(dayKey(date) * 23 + 4, { n, cap: 3, minTier: 1, pos: .5, count: Math.round(n * n * .23), extra: 3, k: 3 }); return { n: p.n, isl: p.isl, tier: p.tier }; };
/*DATA*/
const DATA = [{"n":5,"i":[[0,0,1],[0,2,2],[0,4,2],[2,2,1],[4,0,2],[4,4,2]],"t":1},{"n":5,"i":[[0,0,4],[0,3,3],[2,1,1],[2,3,3],[4,0,2],[4,3,1]],"t":1},{"n":5,"i":[[0,0,4],[0,4,2],[2,0,4],[2,4,1],[4,0,3],[4,3,2]],"t":1},{"n":5,"i":[[1,1,2],[1,3,4],[4,1,1],[4,3,3]],"t":1},{"n":5,"i":[[0,1,1],[0,4,1],[3,1,3],[3,4,3]],"t":1},{"n":5,"i":[[0,0,2],[0,2,3],[0,4,1],[2,3,1],[3,2,1],[4,0,2],[4,3,2]],"t":1},{"n":7,"i":[[0,1,3],[0,4,3],[0,6,2],[2,1,5],[2,5,4],[4,1,4],[4,3,2],[4,6,1],[6,1,1],[6,5,3]],"t":1},{"n":7,"i":[[0,0,1],[0,3,3],[0,6,1],[2,0,1],[2,3,7],[2,6,3],[4,1,1],[4,3,6],[4,6,2],[6,0,2],[6,3,5],[6,5,2]],"t":1},{"n":7,"i":[[0,1,2],[0,4,2],[0,6,1],[1,0,1],[2,1,5],[2,5,3],[3,0,2],[4,3,1],[5,1,2],[6,0,2],[6,3,3],[6,5,2]],"t":1},{"n":7,"i":[[0,0,4],[0,3,3],[0,5,2],[2,2,1],[2,5,3],[3,0,3],[3,3,2],[5,3,1],[6,0,3],[6,2,4],[6,5,2]],"t":1},{"n":7,"i":[[0,0,2],[0,2,3],[0,6,2],[2,0,3],[2,4,3],[2,6,3],[3,2,3],[4,4,1],[6,0,2],[6,2,4],[6,4,2],[6,6,2]],"t":1},{"n":7,"i":[[0,0,2],[0,3,3],[0,6,3],[1,1,1],[2,0,1],[2,4,1],[3,1,3],[3,3,3],[4,6,3],[5,3,1],[6,1,3],[6,4,3],[6,6,1]],"t":1},{"n":7,"i":[[0,0,3],[0,2,3],[0,5,3],[1,1,3],[1,4,4],[3,0,1],[3,2,1],[3,4,3],[4,1,3],[4,5,5],[6,0,2],[6,2,4],[6,5,3]],"t":1},{"n":7,"i":[[0,0,3],[0,3,6],[0,5,2],[1,1,1],[1,4,1],[3,1,2],[3,3,3],[4,0,5],[4,4,4],[4,6,1],[6,0,3],[6,2,2],[6,6,1]],"t":1},{"n":7,"i":[[0,0,3],[0,2,3],[0,5,4],[2,1,3],[2,4,3],[3,5,4],[4,0,3],[4,2,1],[4,4,3],[5,1,4],[5,5,4],[6,0,2],[6,2,1]],"t":1},{"n":7,"i":[[0,1,2],[0,3,4],[0,5,2],[1,0,2],[1,2,1],[1,6,2],[3,0,4],[3,3,4],[3,6,3],[4,5,1],[5,0,1],[5,3,2],[5,6,2]],"t":1},{"n":7,"i":[[0,0,2],[0,2,1],[0,4,1],[0,6,3],[2,2,2],[2,6,5],[4,0,3],[4,2,2],[4,6,4],[6,0,3],[6,2,4],[6,4,1],[6,6,1]],"t":1},{"n":7,"i":[[1,0,3],[1,4,5],[1,6,3],[2,5,1],[3,1,3],[3,4,4],[4,6,1],[5,0,1],[5,2,2],[5,4,3],[6,1,2],[6,5,2]],"t":1},{"n":7,"i":[[0,1,3],[0,3,3],[0,5,1],[2,3,3],[2,6,3],[4,1,3],[4,3,4],[4,5,1],[5,2,1],[5,6,3],[6,1,3],[6,3,4],[6,5,2]],"t":1},{"n":7,"i":[[0,0,3],[0,3,3],[0,5,3],[1,6,1],[2,1,4],[2,3,4],[3,0,2],[3,5,2],[4,4,1],[4,6,3],[6,1,2],[6,3,2],[6,6,2]],"t":1},{"n":7,"i":[[0,0,1],[0,2,4],[0,6,2],[2,4,2],[3,0,2],[3,2,3],[4,6,2],[5,0,2],[5,4,3],[6,2,1],[6,6,2]],"t":1},{"n":7,"i":[[0,0,1],[0,2,1],[0,5,1],[3,0,3],[3,2,7],[3,5,5],[4,4,1],[5,5,2],[6,0,1],[6,2,4],[6,4,3],[6,6,1]],"t":1},{"n":7,"i":[[1,0,2],[1,3,4],[1,5,3],[3,1,1],[3,3,2],[3,5,3],[4,0,5],[4,4,2],[6,0,3],[6,2,1],[6,5,2]],"t":1},{"n":7,"i":[[1,0,2],[1,3,3],[1,6,2],[2,5,2],[3,1,1],[3,6,1],[4,0,3],[5,1,2],[5,3,4],[5,5,4],[6,0,4],[6,4,2]],"t":1},{"n":7,"i":[[1,1,2],[1,5,3],[2,2,1],[2,4,2],[3,6,1],[4,1,5],[4,4,3],[5,3,2],[5,5,4],[6,1,3],[6,4,2],[6,6,2]],"t":1},{"n":7,"i":[[1,0,3],[1,2,2],[1,6,2],[3,2,3],[3,4,1],[4,0,2],[4,3,1],[4,6,3],[6,0,1],[6,2,4],[6,6,2]],"t":2},{"n":7,"i":[[1,0,2],[1,2,3],[1,6,2],[3,4,2],[3,6,3],[4,0,2],[5,2,3],[5,6,2],[6,0,2],[6,4,1]],"t":1},{"n":7,"i":[[0,1,2],[0,4,3],[0,6,2],[2,0,1],[2,2,4],[2,4,5],[3,1,1],[3,6,1],[6,0,2],[6,2,3],[6,4,3],[6,6,1]],"t":1},{"n":7,"i":[[0,6,1],[1,0,1],[1,2,4],[1,5,2],[3,6,2],[4,0,2],[4,2,8],[4,5,3],[6,0,1],[6,2,5],[6,4,3],[6,6,2]],"t":1},{"n":7,"i":[[0,0,3],[0,2,1],[1,1,2],[1,5,3],[3,0,5],[3,2,3],[3,4,1],[4,1,2],[4,5,4],[6,0,2],[6,2,3],[6,5,3]],"t":1},{"n":7,"i":[[0,1,1],[0,4,2],[0,6,1],[2,0,4],[2,4,4],[3,2,1],[3,6,2],[4,0,4],[6,0,3],[6,2,4],[6,4,5],[6,6,3]],"t":2},{"n":7,"i":[[0,0,2],[0,2,4],[0,6,3],[2,2,2],[3,0,3],[3,3,2],[3,6,4],[5,2,2],[5,4,4],[5,6,3],[6,0,2],[6,3,1]],"t":2},{"n":7,"i":[[0,2,4],[0,5,4],[1,3,1],[2,0,1],[2,2,3],[3,3,3],[3,5,3],[5,0,2],[5,2,2],[6,1,1],[6,3,4],[6,6,2]],"t":2},{"n":7,"i":[[0,1,4],[0,3,3],[0,6,3],[1,2,1],[1,5,3],[2,6,2],[3,1,5],[3,5,5],[5,1,3],[5,4,1],[6,2,2],[6,5,4]],"t":1},{"n":7,"i":[[0,1,4],[0,4,3],[0,6,1],[2,2,1],[3,1,3],[3,4,4],[3,6,2],[5,1,1],[6,0,2],[6,2,4],[6,4,4],[6,6,1]],"t":2},{"n":7,"i":[[0,0,3],[0,4,5],[0,6,2],[1,1,2],[2,0,4],[3,1,4],[3,4,5],[5,2,1],[5,4,4],[5,6,2],[6,0,4],[6,3,2]],"t":1},{"n":7,"i":[[0,1,2],[0,4,1],[1,2,2],[1,6,4],[2,1,5],[2,3,3],[2,5,3],[4,2,2],[4,5,4],[5,1,3],[5,3,2],[5,6,3]],"t":1},{"n":7,"i":[[0,0,3],[0,2,2],[0,5,1],[2,0,3],[2,3,3],[2,5,3],[4,1,4],[4,3,3],[5,0,1],[5,2,1],[5,5,2],[6,1,2]],"t":2},{"n":7,"i":[[0,1,2],[0,4,2],[0,6,2],[2,2,1],[2,4,2],[2,6,3],[4,1,2],[4,5,3],[5,6,1],[6,1,2],[6,3,3],[6,5,3]],"t":2},{"n":7,"i":[[0,0,2],[0,3,1],[0,5,2],[2,1,2],[2,5,5],[4,0,2],[4,3,2],[4,5,4],[6,1,1],[6,3,2],[6,5,3]],"t":2},{"n":7,"i":[[0,0,3],[0,4,2],[0,6,2],[1,1,1],[2,0,4],[2,3,2],[4,1,2],[4,3,4],[4,6,4],[5,0,2],[6,2,1],[6,6,3]],"t":1},{"n":7,"i":[[0,1,2],[0,3,3],[0,6,4],[1,5,2],[3,1,3],[3,5,4],[4,6,2],[5,1,2],[5,3,1],[6,0,2],[6,2,4],[6,5,3]],"t":1},{"n":7,"i":[[0,2,2],[0,4,3],[2,0,2],[2,4,5],[2,6,1],[3,1,4],[3,3,2],[5,1,3],[5,4,4],[5,6,1],[6,0,3],[6,2,2]],"t":1},{"n":7,"i":[[0,1,1],[0,4,3],[0,6,2],[2,0,3],[2,2,1],[2,6,3],[4,0,3],[4,4,3],[5,6,2],[6,2,1],[6,4,2]],"t":1},{"n":7,"i":[[0,3,3],[0,6,4],[1,0,2],[1,2,1],[2,1,2],[2,3,4],[4,0,3],[4,3,4],[4,6,2],[6,0,3],[6,3,5],[6,5,1]],"t":1},{"n":7,"i":[[0,1,2],[0,5,1],[1,3,2],[1,6,2],[2,1,3],[2,5,2],[3,6,2],[5,1,3],[5,3,3],[5,5,3],[6,6,1]],"t":1},{"n":7,"i":[[0,0,2],[0,2,4],[0,6,2],[2,0,1],[2,4,1],[2,6,3],[3,2,3],[3,5,1],[4,4,2],[4,6,6],[6,2,3],[6,6,4]],"t":1},{"n":7,"i":[[0,0,1],[0,2,4],[0,6,1],[1,1,2],[2,2,3],[2,4,3],[3,1,5],[3,3,2],[3,6,1],[6,1,2],[6,4,4],[6,6,2]],"t":1},{"n":9,"i":[[1,0,2],[1,2,3],[1,4,4],[1,8,2],[2,3,2],[2,5,4],[2,7,4],[3,0,3],[4,3,1],[4,6,2],[5,2,4],[5,5,4],[6,0,2],[6,7,2],[7,3,1],[7,5,2],[8,0,2],[8,2,3],[8,6,3]],"t":1},{"n":9,"i":[[1,1,2],[1,4,4],[1,6,2],[1,8,3],[3,2,2],[3,5,1],[3,8,5],[4,1,2],[4,4,4],[4,7,1],[5,2,3],[6,5,4],[6,8,4],[7,2,2],[7,4,2],[8,1,3],[8,5,5],[8,8,1]],"t":1},{"n":9,"i":[[0,0,4],[0,4,2],[1,1,3],[1,5,4],[1,7,3],[3,0,4],[3,7,3],[4,1,2],[4,4,2],[5,5,3],[6,0,5],[6,2,2],[6,4,1],[7,7,1],[8,0,4],[8,2,4],[8,5,5],[8,8,2]],"t":1},{"n":9,"i":[[0,1,2],[0,8,2],[1,2,3],[1,5,4],[1,7,1],[2,3,1],[2,6,2],[2,8,5],[3,2,2],[4,1,3],[4,3,3],[4,5,5],[4,7,2],[5,8,4],[6,3,1],[6,7,1],[7,1,4],[7,5,4],[7,8,3]],"t":1},{"n":9,"i":[[1,1,3],[1,3,4],[1,6,2],[1,8,2],[2,0,1],[4,0,3],[4,3,4],[4,6,1],[5,1,2],[5,5,2],[5,8,5],[6,3,5],[6,7,4],[7,1,1],[7,8,2],[8,0,3],[8,3,3],[8,5,3],[8,7,4]],"t":2},{"n":9,"i":[[0,7,1],[1,0,2],[1,3,3],[1,6,2],[2,7,2],[3,0,2],[3,2,1],[3,4,1],[3,6,2],[5,0,2],[5,3,3],[5,7,3],[7,0,2],[7,2,3],[7,5,2],[8,1,1],[8,3,2],[8,7,2]],"t":2},{"n":9,"i":[[0,1,2],[0,3,4],[0,5,1],[0,7,2],[2,0,3],[2,3,4],[2,7,3],[3,1,1],[3,5,2],[5,0,6],[5,3,4],[5,5,5],[5,7,4],[6,1,2],[7,0,2],[7,5,1],[8,1,4],[8,3,4],[8,7,2]],"t":1},{"n":9,"i":[[0,0,2],[0,2,3],[0,5,3],[0,7,2],[2,0,4],[2,4,2],[2,6,1],[3,1,2],[3,3,4],[3,7,4],[5,1,1],[6,0,5],[6,3,5],[6,5,2],[6,7,3],[8,0,3],[8,2,3],[8,5,3],[8,7,4]],"t":1},{"n":9,"i":[[0,0,2],[0,3,1],[1,2,4],[1,5,4],[1,8,2],[3,0,4],[3,2,6],[3,4,1],[3,8,2],[5,0,1],[5,3,2],[5,5,4],[5,8,2],[6,2,5],[6,6,2],[8,0,2],[8,2,5],[8,4,3],[8,7,2]],"t":2},{"n":9,"i":[[0,1,2],[0,3,3],[0,5,4],[0,7,3],[1,0,1],[1,8,2],[2,1,1],[2,7,1],[4,0,3],[4,3,2],[4,5,5],[4,8,5],[6,1,1],[6,3,3],[6,5,4],[7,0,1],[8,2,1],[8,6,2],[8,8,2]],"t":2},{"n":9,"i":[[0,1,2],[0,3,5],[0,7,3],[1,0,1],[1,5,1],[2,1,3],[3,0,2],[3,3,4],[3,5,5],[3,7,5],[4,1,3],[5,5,2],[6,1,1],[7,0,2],[7,3,3],[7,5,2],[7,7,2]],"t":2},{"n":9,"i":[[2,0,1],[2,2,4],[2,5,3],[2,8,1],[3,3,2],[3,7,2],[4,1,2],[5,2,3],[5,8,1],[6,1,3],[6,3,3],[6,5,4],[6,7,3],[7,2,2],[7,4,1],[8,1,2],[8,3,2],[8,5,3],[8,8,2]],"t":2},{"n":9,"i":[[0,0,2],[0,2,4],[0,4,2],[1,1,1],[1,6,3],[1,8,2],[2,0,3],[2,2,2],[3,6,2],[4,1,3],[4,4,5],[4,8,3],[5,6,1],[6,0,4],[6,2,2],[7,1,2],[7,4,3],[7,6,3],[7,8,3]],"t":1},{"n":9,"i":[[0,1,3],[0,3,3],[0,7,2],[1,4,1],[2,1,3],[2,5,1],[3,4,2],[4,1,4],[4,3,3],[4,5,4],[4,7,4],[5,4,3],[6,3,1],[6,5,1],[7,1,2],[8,0,2],[8,2,3],[8,4,4],[8,7,2]],"t":1},{"n":9,"i":[[0,0,1],[0,4,4],[0,8,3],[1,3,1],[2,0,2],[2,2,3],[2,4,2],[2,6,3],[3,3,2],[3,5,2],[3,8,2],[4,0,1],[5,2,3],[5,4,1],[5,6,2],[7,0,3],[7,2,5],[7,5,5],[7,8,3]],"t":1},{"n":9,"i":[[0,0,2],[0,3,4],[0,7,3],[1,1,1],[2,0,3],[2,5,2],[2,7,3],[4,1,4],[4,3,5],[4,7,2],[5,0,2],[5,5,2],[5,8,1],[6,7,1],[7,3,3],[7,5,3],[8,1,3],[8,4,2],[8,7,2]],"t":1},{"n":9,"i":[[1,3,3],[1,5,4],[1,8,3],[2,1,2],[2,7,2],[3,5,2],[4,1,4],[4,3,5],[4,7,5],[5,8,3],[6,1,1],[6,4,2],[6,7,3],[7,0,1],[7,3,2],[8,1,1],[8,4,4],[8,6,4],[8,8,3]],"t":1},{"n":9,"i":[[1,0,1],[1,3,4],[1,5,4],[1,7,4],[3,0,3],[3,3,5],[3,6,1],[3,8,1],[4,1,1],[4,5,1],[4,7,3],[5,0,2],[6,7,1],[7,1,3],[7,3,5],[7,6,4],[7,8,2],[8,0,3],[8,4,2]],"t":1},{"n":9,"i":[[0,0,1],[0,3,4],[0,7,4],[2,1,1],[2,3,3],[2,6,2],[3,8,1],[4,1,3],[4,4,4],[4,7,3],[6,1,4],[6,4,6],[6,6,1],[6,8,3],[8,1,1],[8,4,3],[8,8,2]],"t":1},{"n":9,"i":[[0,2,3],[0,6,2],[0,8,2],[1,1,1],[1,4,4],[1,7,3],[2,2,3],[2,6,1],[3,1,3],[3,7,2],[4,8,2],[5,2,1],[5,4,4],[5,6,2],[6,7,1],[7,1,4],[7,4,4],[7,6,3],[7,8,3]],"t":2},{"n":9,"i":[[1,0,3],[1,3,4],[1,7,2],[2,4,1],[3,1,4],[3,3,4],[4,0,3],[4,5,1],[4,7,3],[5,1,5],[5,3,3],[6,4,3],[6,6,1],[7,0,1],[7,3,1],[8,1,2],[8,4,3],[8,7,2]],"t":1},{"n":9,"i":[[0,3,2],[0,5,3],[0,7,3],[1,1,1],[2,3,1],[2,7,2],[3,1,3],[3,5,4],[3,8,2],[4,4,1],[5,5,3],[5,7,4],[7,1,2],[7,4,4],[7,6,2],[7,8,1],[8,3,1],[8,5,2],[8,7,3]],"t":1},{"n":9,"i":[[0,1,2],[0,4,4],[0,7,1],[1,6,2],[1,8,3],[2,1,4],[2,3,4],[3,4,3],[4,1,2],[4,3,2],[4,8,3],[5,6,3],[6,1,5],[6,4,4],[8,1,3],[8,4,4],[8,6,6],[8,8,3]],"t":1},{"n":9,"i":[[1,0,2],[1,3,5],[1,5,4],[1,8,3],[2,1,1],[2,7,1],[3,0,2],[3,5,1],[4,1,3],[4,3,6],[4,7,3],[5,0,2],[5,4,2],[5,8,4],[7,0,1],[7,3,3],[7,6,3],[7,8,2]],"t":2},{"n":9,"i":[[0,0,2],[0,4,5],[0,7,1],[1,1,2],[1,3,1],[3,1,3],[3,4,4],[3,7,3],[4,0,1],[4,3,1],[4,6,2],[5,7,4],[6,1,2],[6,4,2],[6,6,2],[7,0,2],[7,2,3],[7,5,3],[7,7,3]],"t":2},{"n":9,"i":[[0,0,1],[1,1,2],[1,4,4],[1,7,4],[2,0,2],[3,1,1],[3,6,2],[3,8,2],[4,7,3],[5,0,5],[5,4,5],[5,6,3],[5,8,3],[6,5,2],[6,7,3],[7,0,2],[8,1,2],[8,4,5],[8,8,3]],"t":2},{"n":9,"i":[[0,0,1],[0,3,2],[0,7,1],[1,4,2],[1,8,4],[3,0,4],[3,3,7],[3,5,4],[3,8,5],[5,5,2],[5,7,3],[6,1,2],[6,3,8],[6,6,2],[7,0,1],[7,8,1],[8,1,2],[8,3,5],[8,7,2]],"t":1},{"n":9,"i":[[0,1,1],[0,3,3],[0,6,4],[0,8,3],[2,1,1],[2,3,3],[2,5,1],[2,8,2],[4,0,1],[4,2,4],[4,6,7],[4,8,3],[6,0,1],[6,2,2],[6,5,1],[8,0,2],[8,2,2],[8,6,2],[8,8,1]],"t":2},{"n":9,"i":[[0,1,3],[0,4,2],[0,6,2],[1,3,2],[1,5,3],[1,7,2],[3,3,1],[3,6,1],[4,1,3],[4,5,5],[4,7,5],[5,0,1],[5,3,4],[5,6,4],[6,1,1],[7,6,2],[8,1,2],[8,3,3],[8,7,2]],"t":1},{"n":9,"i":[[1,1,2],[1,4,4],[1,8,3],[3,1,2],[3,3,1],[3,6,1],[4,0,3],[4,2,2],[5,1,2],[5,4,5],[5,6,4],[5,8,5],[7,1,2],[7,4,2],[7,7,1],[8,0,2],[8,2,2],[8,6,2],[8,8,3]],"t":2},{"n":9,"i":[[0,2,1],[0,5,2],[0,7,1],[2,0,4],[2,3,5],[2,5,7],[2,7,4],[3,8,1],[4,0,2],[4,3,2],[5,7,1],[6,1,3],[6,3,6],[6,5,5],[6,8,2],[8,1,2],[8,3,5],[8,5,4],[8,7,1]],"t":1},{"n":9,"i":[[1,1,2],[1,4,3],[1,7,3],[2,2,3],[2,6,3],[2,8,2],[3,4,2],[3,7,3],[4,2,1],[5,1,3],[5,4,3],[5,7,2],[6,3,1],[6,6,6],[6,8,4],[8,1,3],[8,4,4],[8,6,5],[8,8,1]],"t":1},{"n":9,"i":[[0,2,3],[0,5,4],[0,7,2],[1,4,1],[1,6,2],[1,8,1],[3,0,1],[3,2,3],[3,6,5],[3,8,3],[4,4,1],[6,2,3],[6,4,6],[6,6,6],[7,8,1],[8,2,1],[8,4,2],[8,6,3]],"t":2},{"n":9,"i":[[0,2,2],[0,6,4],[0,8,1],[1,0,1],[1,3,2],[1,5,1],[2,1,2],[3,6,2],[4,1,3],[4,3,3],[4,5,3],[4,8,1],[6,6,2],[7,5,1],[8,1,3],[8,3,5],[8,6,5],[8,8,3]],"t":2},{"n":9,"i":[[0,2,2],[0,4,4],[0,6,3],[1,0,1],[1,8,1],[2,1,1],[2,4,2],[3,0,2],[3,6,2],[4,2,1],[5,0,2],[5,8,2],[6,1,2],[6,4,4],[6,6,2],[8,0,3],[8,4,4],[8,8,2]],"t":2},{"n":9,"i":[[0,0,1],[0,2,3],[0,4,3],[0,7,1],[2,0,1],[2,7,1],[3,2,1],[4,0,3],[4,4,4],[4,7,4],[6,1,1],[6,3,4],[6,7,4],[7,0,3],[7,2,2],[8,3,2],[8,5,1],[8,7,3]],"t":2},{"n":9,"i":[[0,0,2],[1,1,1],[1,3,4],[1,7,4],[3,0,5],[3,3,4],[3,7,5],[5,0,3],[5,2,3],[5,6,2],[6,1,2],[6,3,3],[6,5,3],[6,7,4],[8,0,2],[8,3,1],[8,5,1],[8,7,1]],"t":2},{"n":9,"i":[[0,0,4],[0,4,4],[0,7,2],[2,3,2],[2,5,2],[2,8,2],[4,0,5],[4,3,5],[4,6,2],[4,8,3],[6,1,2],[6,3,4],[6,5,2],[6,7,1],[7,8,2],[8,0,3],[8,4,2],[8,6,1]],"t":2},{"n":9,"i":[[0,4,1],[0,8,3],[2,0,3],[2,2,6],[2,6,2],[3,5,2],[3,8,4],[4,4,1],[5,0,3],[5,5,1],[6,2,4],[6,4,4],[6,8,3],[8,0,3],[8,2,3],[8,4,2],[8,6,2],[8,8,1]],"t":2},{"n":9,"i":[[1,0,2],[1,2,3],[1,5,5],[1,7,2],[2,4,1],[3,7,1],[4,0,4],[4,2,1],[4,5,5],[4,8,4],[5,1,2],[5,4,2],[6,0,2],[6,7,1],[7,8,2],[8,1,3],[8,5,4],[8,7,2]],"t":2},{"n":9,"i":[[0,0,2],[1,1,2],[1,5,2],[1,7,2],[2,0,3],[3,2,1],[3,5,2],[3,7,3],[4,1,4],[4,4,2],[5,0,2],[6,1,2],[6,5,6],[6,7,4],[8,0,2],[8,2,2],[8,5,4],[8,7,1]],"t":2},{"n":9,"i":[[0,0,3],[0,3,2],[0,6,3],[0,8,2],[2,1,2],[2,3,4],[2,6,2],[3,0,2],[3,5,2],[3,8,5],[5,1,3],[5,5,1],[5,8,5],[6,3,2],[7,6,2],[7,8,4],[8,1,3],[8,3,1]],"t":2},{"n":11,"i":[[0,10,2],[1,1,1],[1,3,3],[1,7,3],[1,9,1],[2,6,1],[2,8,1],[2,10,4],[3,1,1],[4,7,3],[4,9,3],[5,1,4],[5,3,5],[5,6,3],[5,10,2],[7,4,1],[7,9,2],[8,3,1],[8,7,3],[8,10,4],[9,1,2],[9,4,2],[9,6,2],[9,8,1],[10,10,1]],"t":2},{"n":11,"i":[[0,7,2],[1,2,1],[1,6,1],[1,8,1],[1,10,2],[2,1,1],[3,2,3],[3,5,1],[3,7,4],[3,10,5],[4,1,3],[4,4,1],[4,6,4],[4,8,1],[6,2,2],[6,6,3],[6,10,4],[7,1,4],[7,5,5],[7,8,4],[10,1,1],[10,3,1],[10,5,3],[10,8,4],[10,10,3]],"t":2},{"n":11,"i":[[0,0,2],[0,3,1],[0,5,1],[0,9,1],[2,0,2],[2,2,3],[2,5,4],[2,9,4],[4,0,2],[4,2,3],[4,4,1],[5,6,2],[5,9,5],[6,1,2],[6,5,5],[6,8,4],[7,0,1],[8,2,2],[8,4,1],[8,8,2],[9,1,1],[9,7,2],[9,9,3],[10,2,2],[10,5,3],[10,8,3],[10,10,2]],"t":2},{"n":11,"i":[[0,3,3],[0,7,3],[0,9,1],[1,0,3],[1,2,3],[1,5,2],[2,3,4],[2,7,2],[3,2,1],[4,0,4],[4,3,7],[4,5,8],[4,9,4],[5,2,1],[6,6,3],[6,8,3],[7,0,3],[7,2,4],[7,9,3],[8,3,4],[8,5,4],[9,2,2],[9,8,1],[10,0,2],[10,3,4],[10,6,3],[10,9,2]],"t":2},{"n":11,"i":[[0,1,2],[0,3,3],[0,5,3],[0,9,2],[1,2,1],[1,10,2],[2,3,2],[3,2,2],[3,5,4],[3,7,2],[3,10,3],[4,1,2],[4,9,2],[6,3,1],[6,6,1],[6,9,1],[7,2,2],[7,5,4],[7,7,3],[7,10,3],[8,6,2],[9,5,1],[9,7,1],[10,1,3],[10,3,3],[10,6,3],[10,10,2]],"t":2},{"n":11,"i":[[0,5,2],[0,7,5],[0,9,3],[1,0,1],[1,2,3],[1,4,3],[1,6,2],[2,5,1],[3,1,2],[3,9,1],[4,2,3],[4,5,5],[4,7,5],[4,10,2],[6,1,6],[6,3,2],[6,7,4],[6,9,3],[8,1,4],[8,3,1],[8,5,2],[8,10,2],[9,9,1],[10,1,3],[10,5,5],[10,7,5],[10,10,4]],"t":2},{"n":11,"i":[[0,5,2],[0,9,2],[1,3,1],[1,6,2],[1,8,1],[2,1,1],[2,5,1],[2,7,1],[2,9,3],[4,3,3],[4,6,5],[4,9,5],[6,1,3],[6,3,4],[6,5,1],[6,7,1],[6,9,3],[8,1,1],[8,4,2],[8,6,2],[9,0,2],[9,3,3],[9,5,2],[9,7,4],[9,9,2],[10,4,2],[10,8,1]],"t":2},{"n":11,"i":[[0,1,1],[0,4,3],[0,6,4],[0,9,2],[1,0,2],[1,3,1],[2,6,3],[2,10,1],[3,1,1],[3,4,3],[4,8,2],[4,10,4],[5,0,5],[5,2,4],[6,1,2],[6,4,3],[6,6,5],[6,10,5],[8,2,3],[8,4,2],[9,0,2],[10,1,3],[10,4,2],[10,6,4],[10,8,2],[10,10,1]],"t":2},{"n":11,"i":[[0,1,2],[0,4,3],[0,7,3],[0,10,1],[1,2,2],[2,7,1],[2,9,2],[3,2,4],[3,4,4],[3,8,1],[4,1,2],[4,6,1],[4,9,5],[5,2,2],[6,1,2],[6,5,3],[6,9,3],[7,2,2],[7,4,2],[8,1,2],[8,5,7],[8,9,4],[10,0,2],[10,2,3],[10,5,4],[10,7,3],[10,9,4]],"t":2},{"n":11,"i":[[0,1,3],[0,3,4],[0,7,4],[0,10,1],[1,4,4],[1,6,2],[1,9,2],[2,1,4],[3,4,4],[3,7,7],[3,9,5],[4,1,4],[4,3,3],[4,5,2],[6,5,2],[6,7,6],[6,9,4],[7,1,3],[8,3,2],[8,5,4],[9,1,3],[9,4,2],[9,7,4],[9,9,3],[10,3,2],[10,5,4]],"t":2},{"n":11,"i":[[0,0,1],[0,2,1],[0,6,3],[0,8,2],[0,10,2],[1,9,1],[2,0,3],[2,4,2],[2,8,1],[3,10,3],[4,0,3],[4,2,3],[4,4,5],[4,6,4],[4,9,2],[6,2,1],[7,0,2],[7,6,3],[7,10,3],[8,2,1],[8,4,3],[9,0,1],[10,1,2],[10,3,3],[10,6,2],[10,8,2],[10,10,3]],"t":2},{"n":11,"i":[[1,0,2],[1,3,4],[1,7,4],[1,10,2],[2,1,2],[3,3,3],[3,6,2],[4,0,1],[5,1,4],[5,3,5],[5,7,4],[5,10,2],[6,5,1],[7,1,1],[8,0,5],[8,3,3],[8,10,3],[9,2,2],[9,5,4],[9,7,4],[9,9,2],[10,0,3],[10,3,1],[10,6,1],[10,10,3]],"t":2},{"n":11,"i":[[0,1,4],[0,5,6],[0,7,3],[0,9,1],[2,7,1],[3,1,5],[3,5,6],[3,9,3],[5,1,2],[5,3,3],[5,5,5],[5,8,2],[6,7,3],[6,9,3],[7,4,2],[7,6,1],[8,1,2],[8,5,2],[8,7,4],[9,3,1],[10,1,2],[10,4,3],[10,6,2],[10,9,2]],"t":2},{"n":11,"i":[[1,0,3],[1,4,4],[1,6,5],[1,10,3],[2,1,4],[2,5,2],[3,0,1],[3,2,1],[3,4,2],[3,7,1],[3,9,2],[4,10,2],[5,1,4],[5,4,4],[5,6,6],[5,9,5],[6,7,2],[6,10,1],[7,2,3],[7,4,2],[8,7,3],[8,9,3],[9,1,1],[9,4,1],[9,6,3],[9,10,2],[10,2,2]],"t":2},{"n":11,"i":[[0,1,3],[0,3,3],[0,5,5],[0,9,2],[2,1,4],[2,5,4],[2,8,3],[2,10,2],[3,0,1],[3,2,2],[4,1,1],[4,6,1],[5,5,1],[6,0,3],[6,2,5],[6,6,4],[6,8,5],[6,10,4],[7,4,2],[8,2,3],[8,8,3],[9,10,2],[10,0,4],[10,2,4],[10,4,5],[10,6,3],[10,8,1]],"t":2},{"n":11,"i":[[0,0,3],[0,4,2],[1,1,1],[1,3,3],[1,5,3],[1,8,3],[1,10,1],[3,0,4],[3,4,5],[3,6,2],[3,10,1],[5,1,3],[5,4,6],[5,8,4],[6,6,1],[6,10,2],[7,0,2],[7,2,2],[8,1,2],[9,0,1],[9,2,5],[9,4,4],[9,6,3],[9,8,3],[9,10,2]],"t":2},{"n":11,"i":[[0,0,1],[0,2,2],[0,4,4],[0,6,6],[0,8,3],[1,10,1],[2,4,2],[2,8,1],[4,0,4],[4,2,6],[4,6,6],[4,10,3],[5,4,1],[6,2,1],[6,7,2],[6,10,5],[8,0,2],[8,2,2],[8,4,2],[8,6,4],[8,10,3],[10,0,1],[10,2,3],[10,5,2],[10,9,1]],"t":2},{"n":11,"i":[[0,2,1],[0,7,3],[0,9,2],[1,3,2],[1,6,3],[2,7,2],[2,10,2],[3,0,1],[4,2,2],[4,6,3],[4,10,3],[5,0,3],[5,3,4],[5,5,3],[5,9,1],[6,6,1],[6,8,2],[7,1,3],[7,3,2],[8,5,3],[8,8,3],[8,10,4],[9,1,2],[10,3,1],[10,5,4],[10,7,4],[10,10,4]],"t":2},{"n":11,"i":[[0,3,3],[0,5,6],[0,7,2],[1,0,1],[1,10,1],[2,4,1],[2,7,3],[2,9,2],[3,0,3],[3,3,3],[3,5,2],[3,8,1],[3,10,3],[5,0,2],[5,4,3],[5,7,4],[7,0,3],[7,3,4],[7,7,4],[7,10,3],[9,1,1],[9,3,4],[9,5,2],[9,10,1],[10,0,3],[10,7,5],[10,9,2]],"t":2},{"n":11,"i":[[0,0,1],[0,6,1],[0,10,2],[1,1,2],[1,4,4],[1,7,6],[1,9,2],[2,0,2],[3,1,2],[3,3,1],[3,6,2],[3,10,2],[4,7,2],[5,0,3],[5,4,4],[5,6,6],[5,10,3],[6,7,1],[7,9,1],[8,0,3],[8,3,1],[8,6,1],[9,2,1],[9,4,4],[9,7,4],[9,9,2],[10,0,1]],"t":2},{"n":11,"i":[[0,0,3],[0,2,3],[0,4,3],[0,8,1],[1,1,1],[2,0,1],[2,6,3],[2,9,3],[3,1,3],[3,4,3],[3,8,1],[4,10,2],[5,1,3],[5,9,2],[6,4,3],[6,6,7],[6,8,3],[6,10,4],[8,4,1],[8,6,6],[8,9,2],[9,1,4],[9,3,4],[9,5,2],[10,4,2],[10,6,4],[10,10,2]],"t":2},{"n":11,"i":[[0,0,3],[0,3,4],[0,5,2],[1,7,1],[1,10,2],[2,0,1],[2,5,3],[2,9,1],[3,1,2],[3,3,2],[3,6,1],[3,8,3],[3,10,4],[5,1,4],[5,5,4],[5,8,4],[6,3,2],[6,6,1],[6,10,4],[8,1,2],[8,3,3],[8,5,2],[8,8,5],[8,10,2],[10,2,1],[10,6,3],[10,8,4]],"t":2},{"n":11,"i":[[0,1,1],[0,5,5],[0,8,3],[0,10,2],[1,0,2],[1,3,1],[1,7,1],[2,2,1],[2,5,4],[3,1,2],[3,3,4],[3,8,1],[4,10,2],[5,0,3],[5,3,8],[5,5,7],[5,7,3],[6,8,4],[6,10,3],[7,1,1],[7,3,3],[7,7,1],[8,8,2],[9,1,2],[9,5,5],[9,7,3],[9,10,2]],"t":2},{"n":11,"i":[[0,2,4],[0,4,5],[0,8,3],[1,3,1],[2,0,2],[2,2,4],[2,4,5],[2,8,6],[2,10,3],[3,1,2],[3,3,3],[4,10,2],[5,0,2],[5,3,1],[5,8,1],[6,1,4],[6,4,6],[6,7,4],[6,9,2],[7,8,1],[8,1,2],[8,7,1],[9,0,3],[9,4,4],[9,8,2],[10,5,2],[10,9,3]],"t":2},{"n":11,"i":[[0,1,4],[0,3,4],[0,7,3],[0,9,1],[1,2,2],[1,5,4],[1,8,3],[2,1,3],[2,3,2],[2,6,3],[2,10,2],[3,0,2],[3,4,1],[3,8,2],[5,0,2],[5,3,3],[5,6,5],[5,8,4],[5,10,5],[7,1,1],[7,3,3],[7,5,1],[8,10,2],[9,0,1],[9,3,2],[9,6,2],[9,8,1]],"t":2},{"n":11,"i":[[1,1,3],[1,5,4],[1,7,3],[1,9,2],[2,0,1],[3,2,4],[3,4,2],[3,7,1],[4,1,1],[5,3,1],[5,5,3],[5,9,3],[6,0,2],[7,2,4],[7,6,4],[7,9,5],[8,0,3],[8,4,2],[8,8,2],[9,9,2],[10,0,3],[10,2,3],[10,4,3],[10,6,3],[10,8,6],[10,10,2]],"t":2},{"n":11,"i":[[0,1,2],[0,4,3],[0,7,3],[0,10,1],[2,1,4],[2,3,3],[2,6,3],[2,8,1],[3,7,2],[3,10,3],[4,1,4],[5,4,1],[5,6,2],[6,0,2],[6,3,3],[6,7,4],[6,9,1],[7,1,2],[7,8,4],[7,10,5],[9,0,4],[9,3,4],[9,6,1],[9,8,2],[10,5,1],[10,7,3],[10,10,2]],"t":2},{"n":11,"i":[[0,0,2],[0,2,3],[0,4,1],[0,6,1],[0,8,2],[1,10,1],[2,2,3],[2,6,1],[3,10,3],[4,0,4],[4,2,3],[4,5,3],[4,8,4],[6,0,6],[6,4,3],[6,6,1],[6,8,4],[6,10,4],[7,5,2],[8,0,5],[8,3,2],[8,8,1],[9,5,1],[10,0,2],[10,4,3],[10,6,3],[10,10,2]],"t":2},{"n":11,"i":[[0,0,1],[0,2,1],[0,4,3],[1,6,1],[1,8,3],[1,10,1],[2,0,4],[2,2,3],[2,4,6],[2,7,2],[4,0,4],[4,4,4],[4,8,4],[5,1,2],[5,3,4],[5,7,2],[5,10,1],[7,1,1],[7,4,1],[7,8,6],[7,10,3],[8,0,3],[8,3,4],[8,6,2],[9,2,2],[9,4,4],[9,8,4]],"t":2},{"n":11,"i":[[0,1,2],[0,3,3],[0,6,2],[0,9,2],[1,0,1],[1,5,3],[1,7,2],[3,1,1],[3,7,1],[4,0,2],[4,3,5],[4,5,6],[4,9,3],[5,7,1],[6,0,1],[6,5,2],[6,9,1],[7,1,1],[7,3,5],[7,7,5],[7,10,3],[9,0,2],[9,3,4],[9,7,5],[9,9,1],[10,8,2],[10,10,4]],"t":2}];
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
  id: 'hashi', title: 'Bridges', count: COUNT, per: PER, packs: PACKS, daily,
  how: ['Connect the islands with straight bridges. The number on an island is how many bridges touch it.', 'Bridges never cross, and two islands can share at most two. Every island must end up connected to all the others.', 'Tap a bridge spot, or tap one island and then its neighbor. Each tap adds a bridge, a third removes it.'],
  make: makeLevel,
  fresh: pz => ({ b: new Array(edgesOf(pz).edges.length).fill(0) }),
  solved: (pz, st) => solvedBy(pz, st.b),
  stats: (pz, st) => [['Done', needs(pz, st.b).filter(x => x === 0).length + '/' + pz.isl.length]],
  start(S) { S.ui = { sel: -1 }; },
  hint(pz, st) {
    const g = edgesOf(pz), sol = logicSolve(pz, 3).b;
    const wrong = st.b.findIndex((x, i) => x > sol[i]);
    if (wrong >= 0) return { text: 'This pair has too many bridges. Take one away.', edges: [wrong], isl: [g.edges[wrong].a, g.edges[wrong].b], adds: [] };
    const ds = scan(pz, st.b, 3);
    if (ds.length) { const d = ds[0]; return { text: d.text, edges: d.adds.map(x => x[0]), adds: d.adds.map(x => x[1]), isl: d.because }; }
    const i = st.b.findIndex((x, q) => x < sol[q]);
    return i < 0 ? null : { text: 'A bridge goes here.', edges: [i], adds: [Math.min(2, st.b[i] + 1)], isl: [] };
  },
  draw(g, w, h, S) {
    const { pz, st, ui } = S, n = pz.n, col = S.col, G = edgesOf(pz), now = performance.now();
    const s = Math.floor(Math.min((w - 8) / n, (h - 8) / n, 60)), size = s * n, x0 = Math.round((w - size) / 2), y0 = Math.round((h - size) / 2);
    S.geo = { x0, y0, s };
    const cx = c => x0 + c * s + s / 2, cy = r => y0 + r * s + s / 2, R = s * .36;
    const need = needs(pz, st.b);
    // faint dots mark the cells
    g.fillStyle = 'rgba(26,26,26,.13)';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { g.beginPath(); g.arc(cx(c), cy(r), 1.5, 0, 7); g.fill(); }
    // the places a selected island can reach
    if (S.O.reach !== false && ui.sel >= 0) {
      g.strokeStyle = 'rgba(26,26,26,.4)'; g.lineWidth = 1.5; g.setLineDash([4, 4]);
      G.inc[ui.sel].forEach(i => { const e = G.edges[i], a = pz.isl[e.a], b = pz.isl[e.b]; g.beginPath(); g.moveTo(cx(a[1]), cy(a[0])); g.lineTo(cx(b[1]), cy(b[0])); g.stroke(); });
      g.setLineDash([]);
    }
    // bridges
    G.edges.forEach((e, i) => {
      const k = st.b[i], hl = S.hint && S.hint.edges.includes(i);
      const a = pz.isl[e.a], b = pz.isl[e.b], q = easeOut(S.pp(i));
      const x1 = cx(a[1]), y1 = cy(a[0]), x2 = cx(b[1]), y2 = cy(b[0]), mx = (x1 + x2) / 2, my = (y1 + y2) / 2, grow = k ? q : 1;
      if (hl) { g.strokeStyle = col.yellow; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.lineCap = 'butt'; }
      if (!k) return;
      g.strokeStyle = S.O.mistakes !== false && e.cross.some(j => st.b[j] > 0) ? col.red : col.ink; g.lineWidth = 2.6;
      const off = k === 2 ? 3.5 : 0;
      for (const o of k === 2 ? [-off, off] : [0]) {
        const ox = e.h ? 0 : o, oy = e.h ? o : 0;
        g.beginPath(); g.moveTo(mx + (x1 - mx) * grow + ox, my + (y1 - my) * grow + oy); g.lineTo(mx + (x2 - mx) * grow + ox, my + (y2 - my) * grow + oy); g.stroke();
      }
    });
    if (S.hint) {
      S.hint.edges.forEach((i, q) => {
        const e = G.edges[i], a = pz.isl[e.a], b = pz.isl[e.b], k = S.hint.adds[q] || 0;
        g.globalAlpha = .55; g.strokeStyle = col.ink; g.lineWidth = 2.6;
        for (const o of k === 2 ? [-3.5, 3.5] : [0]) { const ox = e.h ? 0 : o, oy = e.h ? o : 0; g.beginPath(); g.moveTo(cx(a[1]) + ox, cy(a[0]) + oy); g.lineTo(cx(b[1]) + ox, cy(b[0]) + oy); g.stroke(); }
        g.globalAlpha = 1;
      });
    }
    // islands
    pz.isl.forEach(([r, c, num], i) => {
      let sc = 1; if (S.done) { const d = (now - S.doneT - (r + c) * 35) / 220; if (d > 0 && d < 1) sc = 1 + Math.sin(d * Math.PI) * .18; }
      const full = need[i] === 0, over = S.O.mistakes !== false && need[i] < 0, inHint = S.hint && S.hint.isl.includes(i);
      g.fillStyle = i === ui.sel ? '#f3e7bd' : inHint ? '#f6e3a4' : over ? '#f3d2cb' : full ? '#e6e0d1' : '#fff';
      g.strokeStyle = over ? col.red : col.ink; g.lineWidth = i === ui.sel ? 3 : 2;
      g.beginPath(); g.arc(cx(c), cy(r), R * sc, 0, 7); g.fill(); g.stroke();
      g.fillStyle = over ? col.red : full ? 'rgba(26,26,26,.55)' : col.ink; g.font = `700 ${Math.round(R * 1.15 * sc)}px Georgia,serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(num, cx(c), cy(r) + R * .06);
    });
  },
  bind(cv, S) {
    let down = null;
    const islandAt = e => { const p = cv.point(e), { x0, y0, s } = S.geo; let best = -1, bd = s * .5; S.pz.isl.forEach(([r, c], i) => { const d = Math.hypot(p.x - (x0 + c * s + s / 2), p.y - (y0 + r * s + s / 2)); if (d < bd) { bd = d; best = i; } }); return best; };
    const edgeAt = e => {
      const p = cv.point(e), { x0, y0, s } = S.geo, G = edgesOf(S.pz); let best = -1, bd = s * 1;
      G.edges.forEach((ed, i) => {
        const a = S.pz.isl[ed.a], b = S.pz.isl[ed.b], ax = x0 + a[1] * s + s / 2, ay = y0 + a[0] * s + s / 2, bx = x0 + b[1] * s + s / 2, by = y0 + b[0] * s + s / 2;
        const t = Math.max(0, Math.min(1, ((p.x - ax) * (bx - ax) + (p.y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2))), d = Math.hypot(p.x - (ax + t * (bx - ax)), p.y - (ay + t * (by - ay)));
        // where two spots cross, the one that can actually take a bridge wins
        const blocked = S.st.b[i] === 0 && ed.cross.some(j => S.st.b[j] > 0);
        const score = d + (blocked ? s * .25 : 0);
        if (d < s * .34 && score < bd) { bd = score; best = i; }
      });
      return best;
    };
    const cycle = i => {
      const G = edgesOf(S.pz), cur = S.st.b[i], nx = (cur + 1) % 3;
      if (nx > cur && G.edges[i].cross.some(j => S.st.b[j] > 0)) { S.sfx('bad'); return false; }
      S.snap(); S.st.b[i] = nx; S.pop(i); S.sfx(nx ? 'place' : 'tick'); S.changed(); return true;
    };
    const between = (a, b) => edgesOf(S.pz).edges.findIndex(ed => (ed.a === a && ed.b === b) || (ed.a === b && ed.b === a));
    const onDown = e => {
      if (S.done || !S.pz) return;
      e.preventDefault();
      const isl = islandAt(e);
      down = { isl, edge: isl < 0 ? edgeAt(e) : -1 };
      cv.el.setPointerCapture(e.pointerId);
    };
    const onUp = e => {
      if (!down) return;
      const d = down; down = null;
      if (S.done) return;
      const isl = islandAt(e), ui = S.ui;
      if (d.isl >= 0) {
        const a = d.isl, b = isl;
        if (b >= 0 && b !== a) { const i = between(a, b); if (i >= 0) { cycle(i); ui.sel = -1; } else S.sfx('bad'); }
        else if (b === a) {
          if (ui.sel >= 0 && ui.sel !== a) { const i = between(ui.sel, a); if (i >= 0) { cycle(i); ui.sel = -1; } else { ui.sel = a; S.sfx('tick'); } }
          else { ui.sel = ui.sel === a ? -1 : a; S.sfx('tick'); }
        }
        S.kick();
      } else if (d.edge >= 0 && edgeAt(e) === d.edge) { cycle(d.edge); ui.sel = -1; S.kick(); }
      else if (ui.sel >= 0) { ui.sel = -1; S.kick(); }
    };
    const noMenu = e => e.preventDefault();
    cv.el.addEventListener('pointerdown', onDown); cv.el.addEventListener('pointerup', onUp); cv.el.addEventListener('contextmenu', noMenu);
    return () => { cv.el.removeEventListener('pointerdown', onDown); cv.el.removeEventListener('pointerup', onUp); cv.el.removeEventListener('contextmenu', noMenu); };
  }
};

const SPEC = {
  id: 'hashi', title: 'Bridges', tagline: 'Connect every island', cat: 'puzzle', kind: 'solo',
  how: 'Link the numbered islands with straight bridges. Each number is how many bridges touch it, bridges never cross, and everything ends up connected. 120 levels and a daily puzzle.',
  colors: ['#3b6ea8', '#1b3556'], players: { min: 1, max: 1 }, modes: [],
  options: [
    { id: 'mistakes', label: 'Show mistakes', hint: 'Mark clashes in red as you go. Turn off for a harder solve', type: 'toggle', default: true },    { id: 'reach', label: 'Show reachable bridges', hint: 'Dashed lines show where a selected island can connect', type: 'toggle', default: true },
    { id: 'hints', label: 'Hint button', hint: 'Show a Hint button that points at a safe next step. Using hints costs a star', type: 'toggle', default: true },
    { id: 'undo', label: 'Undo button', hint: 'Allow taking back moves', type: 'toggle', default: true },
    { id: 'timer', label: 'Show timer', hint: 'Show the clock while you solve', type: 'toggle', default: true }
  ],
  cover() {
    const isl = [[0, 0, 3], [0, 3, 2], [1, 1, 4], [3, 0, 2], [3, 3, 3], [2, 2, 3]];
    const P = (r, c) => [96 + c * 100 + 8, 96 + r * 100 + 8];
    const line = (a, b, k) => { const [x1, y1] = P(...a), [x2, y2] = P(...b), h = y1 === y2; let t = ''; for (const o of k === 2 ? [-6, 6] : [0]) t += `<line x1="${x1 + (h ? 0 : o)}" y1="${y1 + (h ? o : 0)}" x2="${x2 + (h ? 0 : o)}" y2="${y2 + (h ? o : 0)}" stroke="#1a1a1a" stroke-width="5"/>`; return t; };
    let t = line([0, 0], [0, 3], 2) + line([0, 3], [3, 3], 1) + line([3, 0], [3, 3], 2) + line([0, 0], [3, 0], 1) + line([1, 1], [1, 3 - 0], 0);
    const pos = [[0, 0, 3], [0, 3, 2], [3, 0, 2], [3, 3, 3]];
    for (const [r, c, n] of pos) { const [x, y] = P(r, c); t += `<circle cx="${x}" cy="${y}" r="38" fill="#fff" stroke="#1a1a1a" stroke-width="4"/><text x="${x}" y="${y + 14}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="44" fill="#1a1a1a">${n}</text>`; }
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}</svg>`;
  },
  mount(el, ctx) { return mountShell(el, ctx, GAME); }
};
SPEC.logic = { COUNT, PER, DATA, params, edgesOf, needs, scan, logicSolve, solutions, solvedBy, generateLevel, makeLevel, unpack, daily, dayKey, streak, build };
if (typeof document !== 'undefined') Arcade.css(shellCss('hashi'));
Arcade.register(SPEC);
})();
