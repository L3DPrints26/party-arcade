(function () {
'use strict';
/* ---------------- rules ---------------- */
// Pair every tree with a tent on a cell right next to it (up, down, left or right). Tents never touch each other,
// not even at a corner, and the numbers at the edge tell how many tents are in each row and column.
// A puzzle is { n, trees: [cells], rows: [count], cols: [count] }. The board is { s: [0 unknown, 1 grass, 2 tent] }.
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const nbrs4 = (n, k) => { const r = (k / n) | 0, c = k % n, o = []; if (r) o.push(k - n); if (r < n - 1) o.push(k + n); if (c) o.push(k - 1); if (c < n - 1) o.push(k + 1); return o; };
const nbrs8 = (n, k) => { const r = (k / n) | 0, c = k % n, o = []; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if ((dr || dc) && r + dr >= 0 && r + dr < n && c + dc >= 0 && c + dc < n) o.push((r + dr) * n + c + dc); } return o; };
const WEIGHT = [0, 1, 3, 8];
const info = p => { if (!p._i) { const isTree = new Array(p.n * p.n).fill(false); p.trees.forEach(t => { isTree[t] = true; }); Object.defineProperty(p, '_i', { value: { isTree }, enumerable: false }); } return p._i; };
const lineCells = (n, i) => i < n ? Array.from({ length: n }, (_, c) => i * n + c) : Array.from({ length: n }, (_, r) => r * n + (i - n));
const lineName = (n, i) => i < n ? 'row ' + (i + 1) : 'column ' + (i - n + 1);
// does every tree get its own tent (given tents plus open cells), and does every tent have its own tree?
function matchOk(p, s) {
  const n = p.n, { isTree } = info(p);
  const augment = (left, adj, size) => {
    const owner = new Map();
    const tryOne = (u, seen) => { for (const v of adj(u)) { if (seen.has(v)) continue; seen.add(v); if (!owner.has(v) || tryOne(owner.get(v), seen)) { owner.set(v, u); return true; } } return false; };
    return left.every(u => tryOne(u, new Set()));
  };
  const treesOk = augment(p.trees, t => nbrs4(n, t).filter(j => !isTree[j] && s[j] !== 1), 0);
  const tents = []; for (let k = 0; k < n * n; k++) if (s[k] === 2) tents.push(k);
  const tentsOk = augment(tents, k => nbrs4(n, k).filter(j => isTree[j]), 0);
  return treesOk && tentsOk;
}
function broken(p, s) {
  const n = p.n, { isTree } = info(p);
  for (let k = 0; k < n * n; k++) if (s[k] === 2) { if (isTree[k]) return true; for (const j of nbrs8(n, k)) if (s[j] === 2) return true; }
  for (let i = 0; i < 2 * n; i++) {
    const cells = lineCells(n, i), want = i < n ? p.rows[i] : p.cols[i - n];
    let tents = 0, open = 0; for (const k of cells) { if (s[k] === 2) tents++; else if (s[k] === 0) open++; }
    if (tents > want || tents + open < want) return true;
  }
  return !matchOk(p, s);
}
// deductions of the lowest tier (<= cap) that has any. 1 simple counting, 2 trees and whole lines, 3 trying a cell and seeing it fail
function scan(p, s, cap) {
  const n = p.n, { isTree } = info(p), out = [];
  const add = (sets, because, text, tier) => { sets = sets.filter(([k, x]) => s[k] === 0 && x); if (sets.length) out.push({ sets, because, text, tier }); };
  for (let k = 0; k < n * n; k++) {
    if (isTree[k] || s[k] !== 0) continue;
    if (!nbrs4(n, k).some(j => isTree[j])) add([[k, 1]], [], 'No tree touches this cell, so it can never hold a tent. It is grass.', 1);
  }
  for (let k = 0; k < n * n; k++) if (s[k] === 2) add(nbrs8(n, k).map(j => [j, 1]), [k], 'Tents never touch, not even at a corner, so every cell around a tent is grass.', 1);
  for (let i = 0; i < 2 * n; i++) {
    const cells = lineCells(n, i), want = i < n ? p.rows[i] : p.cols[i - n];
    const tents = cells.filter(k => s[k] === 2), open = cells.filter(k => s[k] === 0);
    if (!open.length) continue;
    const Name = lineName(n, i)[0].toUpperCase() + lineName(n, i).slice(1);
    if (tents.length === want) add(open.map(k => [k, 1]), tents, `${Name} already has its ${want} ${want === 1 ? 'tent' : 'tents'}. Every other cell in it is grass.`, 1);
    else if (tents.length + open.length === want) add(open.map(k => [k, 2]), open, `${Name} needs ${want} ${want === 1 ? 'tent' : 'tents'} and only ${open.length} open ${open.length === 1 ? 'cell is' : 'cells are'} left, so ${open.length === 1 ? 'it holds' : 'they all hold'} a tent.`, 1);
  }
  for (const t of p.trees) {
    const around = nbrs4(n, t).filter(j => !isTree[j] && s[j] !== 1);
    if (around.length === 1 && s[around[0]] === 0) add([[around[0], 2]], [t], 'This tree has only one cell left for its tent, so the tent goes there.', 1);
  }
  if (out.length || cap < 2) return out;
  // a tree's tent is in one of its free neighbours; a cell that touches all of them can't be a tent
  for (const t of p.trees) {
    const around = nbrs4(n, t).filter(j => !isTree[j] && s[j] !== 1);
    if (around.length < 2 || around.some(j => s[j] === 2)) continue;
    const common = []; for (let k = 0; k < n * n; k++) if (s[k] === 0 && !around.includes(k) && around.every(j => nbrs8(n, j).includes(k))) common.push(k);
    add(common.map(k => [k, 1]), around.concat([t]), 'This tree\'s tent has to be in one of the marked cells. This cell touches every one of them, so it is grass.', 2);
  }
  // a tree already holds a tent: a cell next to only that tree (and no other tree that still needs one) is not needed
  for (let i = 0; i < 2 * n; i++) {
    const cells = lineCells(n, i), want = i < n ? p.rows[i] : p.cols[i - n], tents = cells.filter(k => s[k] === 2).length, need = want - tents;
    const open = cells.filter(k => s[k] === 0);
    if (need <= 0 || open.length <= need || open.length > 11) continue;
    const ways = [], pick = (from, chosen) => {
      if (chosen.length === need) { ways.push(chosen.slice()); return; }
      for (let q = from; q < open.length; q++) {
        if (chosen.length && open[q] - chosen[chosen.length - 1] === (i < n ? 1 : n)) continue;
        chosen.push(open[q]); pick(q + 1, chosen); chosen.pop();
      }
    };
    pick(0, []);
    // drop ways that put a tent next to a tent of this line
    const good = ways.filter(w => w.every(k => !cells.some(j => s[j] === 2 && Math.abs(j - k) === (i < n ? 1 : n))));
    if (!good.length) continue;
    const must = open.filter(k => good.every(w => w.includes(k))), never = open.filter(k => good.every(w => !w.includes(k)));
    add(must.map(k => [k, 2]).concat(never.map(k => [k, 1])), [], `Only ${good.length === 1 ? 'one way' : good.length + ' ways'} to place the tents of ${lineName(n, i)} fit${good.length === 1 ? 's' : ''} the rules, and ${must.length ? 'this cell is a tent in all of them' : 'this cell is empty in all of them'}.`, 2);
  }
  if (out.length || cap < 3) return out;
  for (let k = 0; k < n * n; k++) if (s[k] === 0) {
    for (const x of [1, 2]) {
      const t = s.slice(); t[k] = x;
      if (fails(p, t)) { add([[k, 3 - x]], [k], x === 2 ? 'If a tent were here, the rules would break a few steps later. It is grass.' : 'If this cell were grass, the rules would break a few steps later. It holds a tent.', 3); break; }
    }
  }
  return out;
}
function fails(p, t) {
  for (let g = 0; g < 60; g++) {
    if (broken(p, t)) return true;
    const ds = scan(p, t, 2);
    if (!ds.length) return false;
    for (const d of ds) for (const [k, x] of d.sets) if (t[k] === 0) t[k] = x;
  }
  return false;
}
function logicSolve(p, cap, s0) {
  const s = s0 ? s0.slice() : new Array(p.n * p.n).fill(0);
  let tier = 0, score = 0;
  for (let g = 0; g < 500; g++) {
    const ds = scan(p, s, cap || 3);
    if (!ds.length) break;
    let any = false;
    for (const d of ds) for (const [k, x] of d.sets) if (s[k] === 0) { s[k] = x; any = true; tier = Math.max(tier, d.tier); score += WEIGHT[d.tier]; }
    if (!any) break;
    if (broken(p, s)) return { ok: false, s, tier, score };
  }
  const ok = s.every(x => x) && solvedBy(p, s);
  return { ok, s, tier, score };
}
function conflicts(p, s) {
  const n = p.n, bad = new Set();
  for (let k = 0; k < n * n; k++) if (s[k] === 2) for (const j of nbrs8(n, k)) if (s[j] === 2) { bad.add(k); bad.add(j); }
  const lines = new Set();
  for (let i = 0; i < 2 * n; i++) { const want = i < n ? p.rows[i] : p.cols[i - n]; if (lineCells(n, i).filter(k => s[k] === 2).length > want) lines.add(i); }
  return { cells: bad, lines };
}
// finished: tents (everything not marked as a tent counts as grass) obey every rule
function solvedBy(p, s) {
  const n = p.n, t = s.map(x => x === 2 ? 2 : 1);
  if (t.filter(x => x === 2).length !== p.trees.length) return false;
  for (let k = 0; k < n * n; k++) if (t[k] === 2) for (const j of nbrs8(n, k)) if (t[j] === 2) return false;
  for (let i = 0; i < 2 * n; i++) if (lineCells(n, i).filter(k => t[k] === 2).length !== (i < n ? p.rows[i] : p.cols[i - n])) return false;
  return matchOk(p, t);
}
// independent check: plain backtracking over every cell, no deductions
function solutions(p, max) {
  const n = p.n, { isTree } = info(p), s = new Array(n * n).fill(1), rowN = new Array(n).fill(0), colN = new Array(n).fill(0);
  const canTent = k => !isTree[k] && nbrs4(n, k).some(j => isTree[j]);
  let count = 0, first = null;
  const go = k => {
    if (count >= max) return;
    if (k === n * n) {
      for (let i = 0; i < n; i++) if (rowN[i] !== p.rows[i] || colN[i] !== p.cols[i]) return;
      if (matchOk(p, s)) { count++; if (!first) first = s.map(x => x); }
      return;
    }
    const r = (k / n) | 0, c = k % n;
    // the last cell of a row must finish its count
    for (const x of [1, 2]) {
      if (x === 2) {
        if (!canTent(k) || rowN[r] >= p.rows[r] || colN[c] >= p.cols[c]) continue;
        if ((c && s[k - 1] === 2) || (r && (s[k - n] === 2 || (c && s[k - n - 1] === 2) || (c < n - 1 && s[k - n + 1] === 2)))) continue;
        s[k] = 2; rowN[r]++; colN[c]++;
      } else s[k] = 1;
      let ok = true;
      if (c === n - 1 && rowN[r] !== p.rows[r]) ok = false;
      if (ok && r === n - 1 && colN[c] !== p.cols[c]) ok = false;
      if (ok) go(k + 1);
      if (x === 2) { rowN[r]--; colN[c]--; }
      s[k] = 1;
      if (count >= max) return;
    }
  };
  go(0);
  return { count, first };
}

/* ---------------- generation ---------------- */
function candidate(n, rnd, density) {
  const want = Math.round(n * n * density), tents = [], isTent = new Array(n * n).fill(false), isTree = new Array(n * n).fill(false), trees = [];
  for (const k of shuffle(Array.from({ length: n * n }, (_, i) => i), rnd)) {
    if (tents.length >= want) break;
    if (isTent[k] || isTree[k] || nbrs8(n, k).some(j => isTent[j])) continue;
    const free = nbrs4(n, k).filter(j => !isTent[j] && !isTree[j]);
    if (!free.length) continue;
    const t = free[Math.floor(rnd() * free.length)];
    isTent[k] = true; isTree[t] = true; tents.push(k); trees.push(t);
  }
  // no tent may sit on a tree cell later
  if (tents.some(k => isTree[k])) return null;
  const rows = new Array(n).fill(0), cols = new Array(n).fill(0);
  tents.forEach(k => { rows[(k / n) | 0]++; cols[k % n]++; });
  return { n, trees: trees.sort((a, b) => a - b), rows, cols };
}
const COUNT = 120, PER = 20, K = 4;
const PACKS = ['5 x 5 and 6 x 6', '6 x 6 and 7 x 7', '7 x 7', '8 x 8', '8 x 8 harder', '9 x 9'];
function params(level) {
  const pack = Math.floor((level - 1) / PER), pos = (level - 1) % PER;
  const n = [pos < 10 ? 5 : 6, pos < 8 ? 6 : 7, 7, 8, 8, 9][pack];
  return { n, cap: [1, 2, 2, 3, 3, 3][pack], minTier: [1, 1, 1, 1, 2, 2][pack], pos: pos / (PER - 1), density: .22 };
}
function generateSeed(seed, par) {
  const rnd = rngFrom(seed), found = [];
  for (let tries = 0; tries < 6000 && found.length < (par.k || K); tries++) {
    const p = candidate(par.n, rnd, par.density);
    if (!p) continue;
    const r = logicSolve(p, par.cap);
    if (!r.ok || r.tier < par.minTier) continue;
    if (solutions(p, 2).count !== 1) continue;
    found.push({ p, tier: r.tier, score: r.score });
  }
  if (!found.length) throw new Error('could not build a tents puzzle');
  found.sort((x, y) => x.score - y.score);
  const f = found[Math.round(par.pos * (found.length - 1))];
  f.p.tier = f.tier;
  return f.p;
}
const generateLevel = level => { const p = generateSeed(level * 5003 + 17, params(level)); return { n: p.n, r: p.trees, a: p.rows.join(''), b: p.cols.join(''), t: p.tier }; };
const unpack = d => ({ n: d.n, trees: d.r, rows: [...d.a].map(Number), cols: [...d.b].map(Number), tier: d.t });
const daily = date => { const p = generateSeed(dayKey(date) * 11 + 3, { n: [7, 6, 7, 8, 8, 9, 9][date.getDay()], cap: 3, minTier: 1, pos: .5, density: .22, k: 3 }); return { n: p.n, trees: p.trees, rows: p.rows, cols: p.cols, tier: p.tier }; };
/*DATA*/
const DATA = [{"n":5,"r":[1,4,9,12,19,21],"a":"20202","b":"21012","t":1},{"n":5,"r":[3,6,9,13,18,19],"a":"21111","b":"10203","t":1},{"n":5,"r":[5,6,8,15,16,18],"a":"12102","b":"21111","t":1},{"n":5,"r":[1,2,14,15,20,22],"a":"12102","b":"21111","t":1},{"n":5,"r":[1,3,8,9,16,18],"a":"21102","b":"11112","t":1},{"n":5,"r":[3,9,11,12,21,23],"a":"20202","b":"20112","t":1},{"n":5,"r":[0,3,5,13,14,15],"a":"20211","b":"21102","t":1},{"n":5,"r":[10,13,19,20],"a":"02011","b":"11020","t":1},{"n":5,"r":[3,6,21,23],"a":"02011","b":"20020","t":1},{"n":5,"r":[1,8,11,17,18,21],"a":"20211","b":"20211","t":1},{"n":6,"r":[3,6,8,13,16,20,23,24],"a":"212021","b":"303011","t":1},{"n":6,"r":[2,4,9,19,23,30,32,34],"a":"202103","b":"120203","t":1},{"n":6,"r":[6,8,10,13,21,24,25,29],"a":"112112","b":"302012","t":1},{"n":6,"r":[2,11,13,19,24,26,28,35],"a":"210302","b":"211121","t":1},{"n":6,"r":[4,8,9,11,14,30,33,34],"a":"203021","b":"112112","t":1},{"n":6,"r":[8,9,10,19,20,29,31,35],"a":"111212","b":"211121","t":1},{"n":6,"r":[2,9,10,12,14,17,25,27],"a":"210302","b":"121202","t":1},{"n":6,"r":[1,4,14,15,16,26,27,28],"a":"211121","b":"111203","t":1},{"n":6,"r":[3,6,7,15,19,24,31,34],"a":"211112","b":"203030","t":1},{"n":6,"r":[6,7,10,18,21,25,29,32],"a":"121211","b":"302102","t":1},{"n":6,"r":[0,2,14,17,20,30,33,35],"a":"211121","b":"030302","t":1},{"n":6,"r":[1,11,16,19,20,23,25,35],"a":"203021","b":"112112","t":1},{"n":6,"r":[4,7,9,11,15,18,22,32],"a":"212030","b":"202112","t":1},{"n":6,"r":[1,4,7,13,23,26,27,32],"a":"212111","b":"212012","t":1},{"n":6,"r":[1,4,12,20,22,24,29,32],"a":"202103","b":"301112","t":1},{"n":6,"r":[7,11,15,19,23,27,30,34],"a":"211103","b":"030212","t":1},{"n":6,"r":[4,6,13,15,17,24,34],"a":"212020","b":"211111","t":1},{"n":6,"r":[1,3,6,14,23,27,31,32],"a":"212021","b":"302021","t":1},{"n":7,"r":[0,4,15,16,20,24,32,35,36,41,43],"a":"2120303","b":"2213012","t":2},{"n":7,"r":[2,3,20,22,23,27,29,32,35,37,40],"a":"2111303","b":"2220212","t":1},{"n":7,"r":[2,7,10,20,22,34,37,39,42,45,47],"a":"0312113","b":"2030303","t":1},{"n":7,"r":[7,9,11,12,19,22,24,32,35,38,39],"a":"3121121","b":"1213121","t":2},{"n":7,"r":[6,10,15,35,36,38,39,41,43,47],"a":"0300304","b":"1211203","t":1},{"n":7,"r":[1,3,12,13,17,24,28,31,34,37,39],"a":"3113030","b":"2121212","t":2},{"n":7,"r":[2,5,7,15,16,20,27,33,39,43,44],"a":"3021212","b":"2112212","t":2},{"n":7,"r":[3,5,11,14,17,19,30,38,43,45,47],"a":"3111113","b":"2130212","t":2},{"n":7,"r":[1,3,8,13,24,27,28,30,37,46,47],"a":"3112121","b":"2113121","t":2},{"n":7,"r":[0,5,10,13,21,27,30,31,35,40],"a":"3021121","b":"2202112","t":2},{"n":7,"r":[2,5,8,16,18,26,28,29,37,39,46],"a":"2121212","b":"1222121","t":2},{"n":7,"r":[1,3,9,13,18,21,26,32,35,46,47],"a":"4020212","b":"2112122","t":2},{"n":7,"r":[4,10,13,15,28,32,34,35,41,43,45],"a":"1120304","b":"2121122","t":1},{"n":7,"r":[2,10,15,17,19,20,26,34,35,39,43],"a":"2131121","b":"3112103","t":1},{"n":7,"r":[4,6,7,15,24,26,31,38,39,42,46],"a":"2121212","b":"3013112","t":1},{"n":7,"r":[4,5,7,22,24,25,28,39,41],"a":"3003021","b":"3012012","t":1},{"n":7,"r":[3,14,18,20,21,32,33,35,37,38,43],"a":"1301312","b":"3030302","t":1},{"n":7,"r":[2,8,11,12,21,31,33,37,43,47],"a":"1303021","b":"2112121","t":1},{"n":7,"r":[3,7,12,16,19,22,25,27,43,45,47],"a":"3020303","b":"2121113","t":1},{"n":7,"r":[9,12,20,22,26,32,37,44,48],"a":"0302121","b":"0301203","t":1},{"n":7,"r":[1,7,11,12,16,21,25,33,35,37,48],"a":"3111203","b":"3121112","t":2},{"n":7,"r":[1,4,8,9,11,19,29,33,40,41,42],"a":"3030302","b":"1220222","t":1},{"n":7,"r":[2,8,19,22,31,32,37,43,46],"a":"1201212","b":"2103030","t":2},{"n":7,"r":[4,8,10,13,15,22,31,37,40,42,46],"a":"3021221","b":"2122112","t":2},{"n":7,"r":[0,9,11,19,23,29,32,33,35,37,41],"a":"1130213","b":"3030203","t":1},{"n":7,"r":[3,4,14,16,17,19,28,36,42,47,48],"a":"2122031","b":"3030212","t":1},{"n":7,"r":[0,3,5,13,15,20,21,25,41,44,45],"a":"3111203","b":"2120303","t":1},{"n":7,"r":[0,10,13,21,25,26,27,28,36,41,47],"a":"3030203","b":"1301213","t":2},{"n":7,"r":[0,5,18,19,21,23,32,33,37,39,40],"a":"2131121","b":"1211213","t":2},{"n":7,"r":[0,4,7,13,18,20,24,29,37,41,43],"a":"3013112","b":"3112103","t":1},{"n":7,"r":[8,11,13,15,19,22,24,29,33,38,43],"a":"3022121","b":"3120212","t":2},{"n":7,"r":[4,6,14,15,25,27,30,36,38,41,44],"a":"1212131","b":"2121203","t":2},{"n":8,"r":[0,2,6,12,15,22,25,35,42,48,51,53,57,63],"a":"22122122","b":"40302212","t":1},{"n":8,"r":[1,6,8,13,15,18,19,24,36,38,43,46,49,51],"a":"40304021","b":"31121213","t":1},{"n":8,"r":[10,15,17,25,38,44,48,53,54,57],"a":"03003013","b":"12112021","t":1},{"n":8,"r":[1,4,8,10,12,14,15,17,25,44,48,53,57,61],"a":"40401203","b":"31311221","t":1},{"n":8,"r":[1,9,13,14,17,20,33,35,38,40,45,51,54,60],"a":"22122131","b":"40302212","t":2},{"n":8,"r":[1,8,10,13,14,29,31,32,43,45,46,53,56,57],"a":"22204031","b":"31121312","t":1},{"n":8,"r":[2,11,15,20,21,25,32,38,42,45,46,48,55,62],"a":"31040312","b":"21212213","t":1},{"n":8,"r":[0,4,6,11,15,30,34,35,43,46,57,62],"a":"31203030","b":"12031131","t":1},{"n":8,"r":[1,4,6,8,18,21,24,33,36,38,51,54,56,58],"a":"30304031","b":"40221122","t":2},{"n":8,"r":[1,3,8,10,12,13,19,34,41,46,56,58,60,62],"a":"31303004","b":"22222121","t":1},{"n":8,"r":[0,10,11,12,14,16,29,35,37,47,48,51,53,55],"a":"31213013","b":"21222212","t":2},{"n":8,"r":[2,6,9,12,18,24,28,39,42,45,48,51,57,62],"a":"22130303","b":"31040312","t":2},{"n":8,"r":[1,2,7,12,16,19,29,35,38,39,53,56,60],"a":"31131121","b":"30131221","t":2},{"n":8,"r":[0,4,6,12,17,23,26,31,33,35,46,47,56,60],"a":"22121312","b":"13030313","t":2},{"n":8,"r":[5,17,18,21,23,24,34,38,53,56,59,61,63],"a":"12113113","b":"21122212","t":2},{"n":8,"r":[2,7,9,14,19,35,37,40,49,50,55,59,60,62],"a":"21211313","b":"22220222","t":2},{"n":8,"r":[8,9,11,15,22,24,26,28,31,41,44,49,54,59],"a":"22131122","b":"21312113","t":2},{"n":8,"r":[1,6,8,23,25,29,34,35,39,43,48,54,59,63],"a":"31220303","b":"21212222","t":2},{"n":8,"r":[0,3,7,10,12,26,29,34,45,47,49,58,63],"a":"31120312","b":"21213040","t":2},{"n":8,"r":[3,5,9,13,15,26,29,34,39,43,48,49,54,59],"a":"22211312","b":"21304022","t":3},{"n":8,"r":[1,5,7,16,27,30,32,33,39,45,49,52,55,57],"a":"21122213","b":"40212104","t":2},{"n":8,"r":[6,10,12,15,25,30,35,39,42,49,51,55],"a":"22113021","b":"21121131","t":2},{"n":8,"r":[0,4,10,15,20,23,34,35,42,50,51,52,55,62],"a":"31121222","b":"12130304","t":2},{"n":8,"r":[2,7,9,15,16,20,27,35,45,48,51,55,60,62],"a":"21221213","b":"21130313","t":2},{"n":8,"r":[9,13,16,19,23,37,39,41,46,48,50,52,57,59],"a":"12130313","b":"22213112","t":2},{"n":8,"r":[2,11,14,17,25,29,39,41,42,44,55,61,62],"a":"30222112","b":"12212113","t":3},{"n":8,"r":[2,4,6,9,19,21,24,44,47,49,55,56,62],"a":"22211122","b":"21202222","t":2},{"n":8,"r":[1,5,23,25,27,28,29,30,39,40,58,59,62],"a":"12122122","b":"21113104","t":2},{"n":8,"r":[1,8,11,19,20,21,24,31,37,40,52,55,57,61],"a":"21221213","b":"40212221","t":2},{"n":8,"r":[0,6,13,18,23,26,33,43,44,46,54,56],"a":"21113112","b":"13112013","t":2},{"n":8,"r":[0,5,12,18,22,25,26,29,36,46,55,57,61],"a":"30312112","b":"12113122","t":3},{"n":8,"r":[0,7,10,11,16,20,26,29,32,44,48,57,61,62],"a":"13130213","b":"40312112","t":2},{"n":8,"r":[0,2,13,15,22,24,26,36,42,45,57,59,63],"a":"31122121","b":"21213112","t":3},{"n":8,"r":[6,7,16,19,27,30,32,34,36,38,40,47,51,53],"a":"13031222","b":"30221303","t":3},{"n":8,"r":[2,4,14,18,20,28,32,39,43,45,48,55,61],"a":"30222112","b":"04031122","t":2},{"n":8,"r":[1,4,8,10,22,27,31,32,45,46,49,51,61,63],"a":"30402131","b":"31212212","t":2},{"n":8,"r":[0,6,11,21,23,24,34,38,40,54,58,61,63],"a":"13112122","b":"30212131","t":3},{"n":8,"r":[2,4,15,17,19,22,27,31,40,44,50,51,56,62],"a":"31213121","b":"31221113","t":3},{"n":8,"r":[5,9,12,14,27,32,38,47,48,49,50,52,53],"a":"21112213","b":"22121122","t":2},{"n":8,"r":[5,8,9,11,15,25,26,28,29,46,48,50,54],"a":"31212112","b":"22121122","t":3},{"n":9,"r":[1,3,5,8,9,19,28,30,35,43,45,57,64,68,75,77,80],"a":"411312131","b":"402221222","t":2},{"n":9,"r":[0,9,12,24,26,29,32,34,37,43,48,50,56,64,65,68,71,78],"a":"222223122","b":"312221313","t":2},{"n":9,"r":[1,2,5,7,17,21,25,35,37,41,52,58,59,63,68,70,73,75],"a":"412121313","b":"402211404","t":2},{"n":9,"r":[5,9,10,17,19,26,32,38,40,45,50,53,55,57,60,64,66,79],"a":"221312322","b":"413040213","t":2},{"n":9,"r":[1,9,11,14,16,25,30,36,43,44,46,49,52,54,67,68,74,80],"a":"312222213","b":"403131231","t":2},{"n":9,"r":[5,10,12,26,30,34,36,44,46,48,55,62,68,71,72,75],"a":"221302213","b":"221312113","t":2},{"n":9,"r":[4,7,9,15,26,29,44,47,49,52,55,57,60,62,74,76],"a":"131213122","b":"040131304","t":2},{"n":9,"r":[1,5,7,11,17,20,22,27,30,33,42,53,54,55,58,64,70,78],"a":"502222050","b":"222222222","t":2},{"n":9,"r":[3,5,16,17,18,28,31,36,41,44,46,48,51,64,66,67,68,79],"a":"321313122","b":"403140213","t":2},{"n":9,"r":[0,3,4,6,14,20,25,37,45,51,53,58,62,73,75,77,79],"a":"313041122","b":"131212223","t":2},{"n":9,"r":[0,6,7,13,16,23,27,29,48,52,55,56,58,63,68,71,76,79],"a":"312212232","b":"312222123","t":2},{"n":9,"r":[1,5,9,15,16,17,30,36,38,42,52,53,55,60,66,67,73,79],"a":"502121313","b":"402221223","t":3},{"n":9,"r":[0,3,5,7,13,14,17,34,36,45,48,53,55,59,63,68,70,74],"a":"322211322","b":"402230313","t":3},{"n":9,"r":[1,3,9,16,20,24,25,28,44,45,48,50,69,70,74,76],"a":"312204022","b":"222031222","t":2},{"n":9,"r":[4,8,9,11,18,32,33,34,37,46,50,53,56,66,70,73,78],"a":"221312222","b":"221313122","t":2},{"n":9,"r":[1,3,5,7,13,21,27,35,38,42,43,49,54,59,61,65,66,79],"a":"502221312","b":"122222205","t":2},{"n":9,"r":[2,7,9,14,18,20,25,30,34,37,43,47,60,65,66,72,77,79],"a":"311412123","b":"313121313","t":3},{"n":9,"r":[2,4,7,15,21,27,32,33,39,48,57,58,60,62,63,64,69,79],"a":"402123213","b":"223121313","t":2},{"n":9,"r":[0,2,4,8,14,18,22,29,33,37,41,44,46,63,66,68,74,79],"a":"403122213","b":"231403122","t":3},{"n":9,"r":[1,3,4,9,16,17,22,25,28,45,49,52,59,61,63,73,74,78],"a":"322222113","b":"502222122","t":2}];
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
const GREEN = '#4d8a5c', TENT = '#c4503e';
function tree(g, cx, cy, r) {
  g.fillStyle = '#8a6a43'; g.strokeStyle = '#1a1a1a'; g.lineWidth = 1.6;
  g.fillRect(cx - r * .13, cy + r * .2, r * .26, r * .7); g.strokeRect(cx - r * .13, cy + r * .2, r * .26, r * .7);
  g.fillStyle = GREEN; g.beginPath(); g.arc(cx, cy - r * .12, r * .72, 0, 7); g.fill(); g.stroke();
}
function tent(g, cx, cy, r, bad) {
  g.fillStyle = TENT; g.strokeStyle = bad ? '#7a1f12' : '#1a1a1a'; g.lineWidth = 1.8;
  g.beginPath(); g.moveTo(cx, cy - r * .85); g.lineTo(cx + r * .95, cy + r * .75); g.lineTo(cx - r * .95, cy + r * .75); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#faf8f3'; g.beginPath(); g.moveTo(cx, cy - r * .05); g.lineTo(cx + r * .3, cy + r * .75); g.lineTo(cx - r * .3, cy + r * .75); g.closePath(); g.fill(); g.stroke();
}
const GAME = {
  id: 'tents', title: 'Tents', count: COUNT, per: PER, packs: PACKS, daily,
  how: ['Every tree needs one tent right next to it: above, below, left or right. Each tent belongs to one tree.', 'Tents never touch each other, not even at a corner. The numbers at the edge are the tents in that row and column.', 'Tap a cell for a tent, tap again for grass, again to clear. Drag across cells to fill them with grass.'],
  make: makeLevel,
  fresh: pz => ({ s: new Array(pz.n * pz.n).fill(0) }),
  solved: (pz, st) => solvedBy(pz, st.s),
  stats: (pz, st) => [['Tents', st.s.filter(x => x === 2).length + '/' + pz.trees.length]],
  hint(pz, st) {
    const sol = logicSolve(pz, 3).s;
    const wrong = st.s.findIndex((x, k) => x && x !== sol[k]);
    if (wrong >= 0) return { text: st.s[wrong] === 2 ? 'This tent is in the wrong place.' : 'This cell is marked grass, but it holds a tent.', cells: [wrong], because: [] };
    // follow the logic forward until it reaches a cell that has to hold a tent
    const t = st.s.slice();
    for (let g = 0; g < 200; g++) {
      const ds = scan(pz, t, 3);
      if (!ds.length) break;
      const d = ds.find(q => q.sets.some(([k, x]) => x === 2 && st.s[k] === 0)) || null;
      if (d) { const sets = d.sets.filter(([k, x]) => x === 2 && st.s[k] === 0); return { text: d.text, cells: sets.map(x => x[0]), vals: sets.map(x => x[1]), because: d.because }; }
      for (const q of ds) for (const [k, x] of q.sets) if (t[k] === 0) t[k] = x;
    }
    const k = st.s.findIndex((x, i) => !x && sol[i] === 2);
    return k < 0 ? null : { text: 'A tent goes here.', cells: [k], vals: [2], because: [] };
  },
  draw(g, w, h, S) {
    const { pz, st } = S, n = pz.n, col = S.col, now = performance.now();
    const s = Math.floor(Math.min((w - 6) / (n + 1), (h - 6) / (n + 1), 58)), size = s * n, x0 = Math.round((w - s * (n + 1)) / 2) + s, y0 = Math.round((h - s * (n + 1)) / 2) + s;
    S.geo = { x0, y0, s };
    const { isTree } = info(pz), bad = S.O.mistakes === false ? { cells: new Set(), lines: new Set() } : conflicts(pz, st.s), hintSet = S.hint ? new Set(S.hint.cells) : new Set(), because = S.hint ? new Set(S.hint.because) : new Set();
    g.fillStyle = '#fff'; g.fillRect(x0, y0, size, size);
    for (let k = 0; k < n * n; k++) { const px = x0 + (k % n) * s, py = y0 + ((k / n) | 0) * s; if (because.has(k) && !isTree[k]) { g.fillStyle = 'rgba(227,178,60,.3)'; g.fillRect(px, py, s, s); } if (bad.cells.has(k)) { g.fillStyle = 'rgba(196,80,62,.22)'; g.fillRect(px, py, s, s); } }
    g.fillStyle = 'rgba(26,26,26,.2)';
    for (let i = 1; i < n; i++) { g.fillRect(x0 + i * s, y0, 1, size); g.fillRect(x0, y0 + i * s, size, 1); }
    for (let k = 0; k < n * n; k++) {
      const cx = x0 + (k % n) * s + s / 2, cy = y0 + ((k / n) | 0) * s + s / 2, v = st.s[k], q = easeOut(S.pp(k));
      let sc = 1; if (S.done) { const d = (now - S.doneT - ((k / n) | 0) * 40) / 220; if (d > 0 && d < 1) sc = 1 + Math.sin(d * Math.PI) * .18; }
      if (isTree[k]) tree(g, cx, cy, s * .36 * sc);
      else if (v === 2) tent(g, cx, cy, s * .36 * (.6 + .4 * q) * sc, bad.cells.has(k));
      else if (v === 1) { g.fillStyle = 'rgba(77,138,92,.55)'; g.beginPath(); g.arc(cx, cy, s * .07 * (.5 + .5 * q), 0, 7); g.fill(); }
    }
    g.strokeStyle = col.ink; g.lineWidth = 2.5; g.strokeRect(x0, y0, size, size);
    // counts
    g.font = `700 ${Math.round(s * .42)}px Georgia,serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < n; i++) {
      const rowT = lineCells(n, i).filter(k => st.s[k] === 2).length, colT = lineCells(n, n + i).filter(k => st.s[k] === 2).length;
      g.fillStyle = bad.lines.has(i) ? col.red : S.O.dim !== false && rowT === pz.rows[i] ? 'rgba(26,26,26,.3)' : col.ink; g.fillText(pz.rows[i], x0 - s / 2, y0 + i * s + s / 2 + 1);
      g.fillStyle = bad.lines.has(n + i) ? col.red : S.O.dim !== false && colT === pz.cols[i] ? 'rgba(26,26,26,.3)' : col.ink; g.fillText(pz.cols[i], x0 + i * s + s / 2, y0 - s / 2 + 1);
    }
    if (S.hint) {
      S.hint.cells.forEach((k, i) => {
        const px = x0 + (k % n) * s, py = y0 + ((k / n) | 0) * s, v = S.hint.vals ? S.hint.vals[i] : 0;
        if (v && st.s[k] === 0) {
          g.globalAlpha = .5;
          if (v === 2) tent(g, px + s / 2, py + s / 2, s * .36, false); else { g.fillStyle = GREEN; g.beginPath(); g.arc(px + s / 2, py + s / 2, s * .1, 0, 7); g.fill(); }
          g.globalAlpha = 1;
        }
        g.lineWidth = 3.5; g.strokeStyle = col.paper; g.strokeRect(px + 2, py + 2, s - 4, s - 4);
        g.lineWidth = 1.8; g.strokeStyle = col.ink; g.strokeRect(px + 4, py + 4, s - 8, s - 8);
      });
    }
  },
  bind(cv, S) {
    let drag = null;
    const cellAt = e => { const p = cv.point(e), { x0, y0, s } = S.geo, n = S.pz.n, c = Math.floor((p.x - x0) / s), r = Math.floor((p.y - y0) / s); return r >= 0 && c >= 0 && r < n && c < n ? r * n + c : -1; };
    const onDown = e => {
      if (S.done || !S.pz || drag) return;
      const k = cellAt(e);
      if (k < 0 || info(S.pz).isTree[k]) return;
      e.preventDefault(); cv.el.setPointerCapture(e.pointerId);
      S.snap();
      drag = { id: e.pointerId, k, last: k, moved: false, was: S.st.s[k], right: e.button === 2 };
    };
    const onMove = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const k = cellAt(e);
      if (k < 0 || k === drag.last || info(S.pz).isTree[k]) return;
      if (!drag.moved) { drag.moved = true; if (drag.was === 0) { S.st.s[drag.k] = 1; S.pop(drag.k); } }
      drag.last = k;
      if (drag.was === 0 && S.st.s[k] === 0) { S.st.s[k] = 1; S.pop(k); S.sfx('tick'); S.kick(); }
    };
    const onUp = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag; drag = null;
      if (!d.moved) {
        S.st.s[d.k] = d.right ? (d.was === 1 ? 0 : 1) : (d.was + 2) % 3 === 0 ? 0 : d.was === 0 ? 2 : d.was === 2 ? 1 : 0;
        S.pop(d.k); S.sfx(S.st.s[d.k] === 2 ? 'place' : 'tick');
        if (S.O.mistakes !== false && S.st.s[d.k] === 2 && conflicts(S.pz, S.st.s).cells.has(d.k)) S.sfx('bad');
      }
      S.changed();
    };
    const noMenu = e => e.preventDefault();
    cv.el.addEventListener('pointerdown', onDown); cv.el.addEventListener('pointermove', onMove); cv.el.addEventListener('pointerup', onUp); cv.el.addEventListener('pointercancel', onUp); cv.el.addEventListener('contextmenu', noMenu);
    return () => { cv.el.removeEventListener('pointerdown', onDown); cv.el.removeEventListener('pointermove', onMove); cv.el.removeEventListener('pointerup', onUp); cv.el.removeEventListener('pointercancel', onUp); cv.el.removeEventListener('contextmenu', noMenu); };
  }
};

const SPEC = {
  id: 'tents', title: 'Tents', tagline: 'One tent for every tree', cat: 'puzzle', kind: 'solo',
  how: 'Pair every tree with a tent next to it. Tents never touch, even at corners, and the edge numbers count the tents in each row and column. 120 levels and a daily puzzle.',
  colors: ['#c4503e', '#6e2418'], players: { min: 1, max: 1 }, modes: [],
  options: [
    { id: 'mistakes', label: 'Show mistakes', hint: 'Mark clashes in red as you go. Turn off for a harder solve', type: 'toggle', default: true },    { id: 'dim', label: 'Fade finished counts', hint: 'Grey out a row or column count once it is right', type: 'toggle', default: true },
    { id: 'hints', label: 'Hint button', hint: 'Show a Hint button that points at a safe next step. Using hints costs a star', type: 'toggle', default: true },
    { id: 'undo', label: 'Undo button', hint: 'Allow taking back moves', type: 'toggle', default: true },
    { id: 'timer', label: 'Show timer', hint: 'Show the clock while you solve', type: 'toggle', default: true }
  ],
  cover() {
    const trees = [[0, 1], [1, 3], [2, 0], [3, 2]], tents = [[0, 0], [1, 2], [3, 0], [3, 3]];
    let t = '';
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) t += `<rect x="${96 + c * 80}" y="${96 + r * 80}" width="80" height="80" fill="#fff" stroke="#d9d4c8" stroke-width="1.5"/>`;
    for (const [r, c] of trees) { const x = 96 + c * 80 + 40, y = 96 + r * 80 + 40; t += `<rect x="${x - 5}" y="${y + 6}" width="10" height="24" fill="#8a6a43" stroke="#1a1a1a" stroke-width="3"/><circle cx="${x}" cy="${y - 4}" r="26" fill="${GREEN}" stroke="#1a1a1a" stroke-width="3"/>`; }
    for (const [r, c] of tents) { const x = 96 + c * 80 + 40, y = 96 + r * 80 + 40; t += `<path d="M${x} ${y - 30}L${x + 34} ${y + 28}L${x - 34} ${y + 28}Z" fill="${TENT}" stroke="#1a1a1a" stroke-width="3"/><path d="M${x} ${y}L${x + 11} ${y + 28}L${x - 11} ${y + 28}Z" fill="#faf8f3" stroke="#1a1a1a" stroke-width="3"/>`; }
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}<rect x="96" y="96" width="320" height="320" fill="none" stroke="#1a1a1a" stroke-width="5"/></svg>`;
  },
  mount(el, ctx) { return mountShell(el, ctx, GAME); }
};
SPEC.logic = { COUNT, PER, DATA, params, scan, logicSolve, solutions, solvedBy, conflicts, matchOk, generateLevel, makeLevel, unpack, daily, dayKey, streak, nbrs4, nbrs8 };
if (typeof document !== 'undefined') Arcade.css(shellCss('tents'));
Arcade.register(SPEC);
})();
