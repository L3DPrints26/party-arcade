// Input search for Square Jump. Every action is held 6 frames (100 ms), so a solution never needs frame-perfect hands.
// node tools/square-jump-solve.js [level ...]   writes tests/square-jump.replays.json and prints par times
const fs = require('fs'), path = require('path');
global.window = global; global.Arcade = { register: g => (global.G = g), css(){} };
require('../js/games/square-jump.js');
const S = global.G.sim, { L, R, U, D, J, X, T, W, H } = S;
const ACTIONS = [0, L, R, J, L | J, R | J, X | U, X | R, X | L, X | U | R, X | U | L, X | D | R, X | D | L, X | D];
const dur = a => a & X ? 12 : 6;

function distances(lv, tx, ty){
  const d = new Array(W * H).fill(999), q = [[tx, ty]];
  d[ty * W + tx] = 0;
  while (q.length) {
    const [x, y] = q.shift();
    for (const [i, j] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (i < 0 || j < 0 || i >= W || j >= H || d[j * W + i] < 999) continue;
      const c = lv.grid[j * W + i];
      if (c === '#' || '^v<>'.includes(c || ' ')) continue;
      d[j * W + i] = d[y * W + x] + 1; q.push([i, j]);
    }
  }
  return d;
}

class Heap {
  constructor(){ this.a = []; }
  push(p, v){ const a = this.a; a.push([p, v]); let i = a.length - 1; while (i) { const u = (i - 1) >> 1; if (a[u][0] <= a[i][0]) break; [a[u], a[i]] = [a[i], a[u]]; i = u; } }
  pop(){ const a = this.a, top = a[0], end = a.pop(); if (a.length) { a[0] = end; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[i][0] <= a[c][0]) break; [a[c], a[i]] = [a[i], a[c]]; i = c; } } return top[1]; }
}

function solve(n, rules, budget, weight, edit){
  const lv = S.build(n);
  if (edit) edit(lv);
  const goals = distances(lv, lv.goal[0], lv.goal[1]);
  const keyD = lv.keys.map(k => distances(lv, k[0], k[1]));
  const cycle = lv.movers.length ? (lv.movers[0].n + 30) * 2 : 0;
  const tile = s => Math.max(0, Math.min(H - 1, Math.floor((s.y + 6) / T))) * W + Math.max(0, Math.min(W - 1, Math.floor((s.x + 6) / T)));
  const h = s => {
    const at = tile(s);
    if (s.keys === lv.allKeys) return goals[at];
    let best = 999, left = 0;
    for (let k = 0; k < lv.keys.length; k++) if (!(s.keys >> k & 1)) { left++; best = Math.min(best, keyD[k][at] + goals[lv.keys[k][1] * W + lv.keys[k][0]]); }
    return best + left * 14;
  };
  const key = s => {
    let cr = '';
    if (s.cr.length) for (const v of s.cr) cr += v === 0 ? '0' : v > 0 && v < 24 ? '1' : '2';
    return [Math.round(s.x / 4), Math.round(s.y / 4), Math.round(s.vx), Math.round(s.vy), s.dashes, s.ground | 0, s.pj | 0, s.lock > 0 | 0, s.keys, cr, cycle ? Math.floor((s.t % cycle) / 10) : 0].join();
  };
  const seen = new Set(), heap = new Heap();
  const first = { s: S.start(lv), prev: null, a: 0 };
  seen.add(key(first.s)); heap.push(0, first);
  let count = 0;
  // moving blocks are waited for, so allow idling
  while (heap.a.length && count < budget) {
    const node = heap.pop();
    for (let ai = 0; ai < ACTIONS.length; ai++) {
      const a = ACTIONS[ai];
      if (a & X && (!node.s.dashes || (rules && rules.noDash))) continue;
      const s = S.copy(node.s);
      for (let f = 0; f < dur(a) && !s.dead && !s.won; f++) S.step(lv, s, a, rules);
      if (s.dead) continue;
      const next = { s, prev: node, a: ai };
      if (s.won) { const path2 = []; for (let q = next; q.prev; q = q.prev) path2.push(q.a); return { path: path2.reverse(), frames: s.t, count }; }
      const k = key(s);
      if (seen.has(k)) continue;
      seen.add(k); count++;
      heap.push(h(s) * weight + s.t / 6, next);
    }
  }
  return { fail: true, exhausted: !heap.a.length, count };
}

function replay(n, str){
  const lv = S.build(n), s = S.start(lv);
  for (const ch of str) { const a = ACTIONS[parseInt(ch, 36)]; for (let f = 0; f < dur(a) && !s.dead && !s.won; f++) S.step(lv, s, a); }
  return s;
}
module.exports = { solve, replay, ACTIONS, S };

if (require.main === module) {
  const file = path.join(__dirname, '..', 'tests', 'square-jump.replays.json');
  const out = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {};
  const list = process.argv.length > 2 ? process.argv.slice(2).map(Number) : S.LEVELS.map((_, i) => i + 1);
  const bad = [];
  for (const n of list) {
    let r = null;
    for (const w of [3, 1.5, .5]) { const t = solve(n - 1, null, 500000, w); if (!t.fail && (!r || t.frames < r.frames)) r = t; if (!t.fail && w < 3) break; if (t.fail && t.exhausted) break; }
    if (!r) { bad.push(n); console.log(n, S.LEVELS[n - 1][0], 'NO SOLUTION'); delete out[n]; continue; }
    out[n] = r.path.map(a => a.toString(36)).join('');
    console.log(n, S.LEVELS[n - 1][0], (r.frames / 60).toFixed(2) + 's');
  }
  fs.writeFileSync(file, JSON.stringify(out, null, 0));
  console.log('failed:', bad.join(' ') || 'none');
}
