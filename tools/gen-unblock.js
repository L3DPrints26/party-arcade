// Makes the Unblock level set: searches random 6x6 boards, grades each by the fewest moves (full BFS of
// everything reachable) and writes the strings into js/games/unblock.js between the LEVELS markers.
// node tools/gen-unblock.js [seconds]
const fs = require('fs'), path = require('path');
const FILE = path.join(__dirname, '..', 'js', 'games', 'unblock.js');
global.Arcade = { register: g => { global.G = g; }, css() {} };
require(FILE);
const { parse, explore, text } = global.G._;
let seed = 12345;
const rnd = n => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor(seed / 4294967296 * n); };

function randomPiece(grid) {
  for (let t = 0; t < 40; t++) {
    const h = rnd(2), len = rnd(4) === 0 ? 3 : 2, line = rnd(6), at = rnd(7 - len);
    if (h && line === 2) continue;                       // nothing else horizontal on the exit row
    const cells = [];
    for (let k = 0; k < len; k++) cells.push(h ? line * 6 + at + k : (at + k) * 6 + line);
    if (cells.some(c => grid[c])) continue;
    cells.forEach(c => grid[c] = 1);
    return { h, len, line, at };
  }
  return null;
}
const gridOf = ps => { const g = Array(36).fill(0); ps.forEach(p => { for (let k = 0; k < p.len; k++) g[p.h ? p.line * 6 + p.at + k : (p.at + k) * 6 + p.line] = 1; }); return g; };
function randomBoard() {
  const ps = [{ h: 1, len: 2, line: 2, at: rnd(3) }], grid = gridOf(ps), n = 3 + rnd(11);
  for (let i = 0; i < n; i++) { const p = randomPiece(grid); if (p) ps.push(p); }
  return ps;
}
function mutate(ps) {
  const out = ps.map(p => Object.assign({}, p));
  const drop = 1 + rnd(2);
  for (let i = 0; i < drop && out.length > 3; i++) out.splice(1 + rnd(out.length - 1), 1);
  const grid = gridOf(out), add = 1 + rnd(3);
  for (let i = 0; i < add && out.length < 15; i++) { const p = randomPiece(grid); if (p) out.push(p); }
  return out;
}

let hardest = null;               // hardest position of the last board looked at
const best = new Map();           // par -> Map(shape key -> level string)
const PER = 14;
const seen = new Set();
function consider(ps) {
  const r = explore(ps);
  if (!r || r.max < 2) return 0;
  hardest = r.at(r.max)[0];
  if (seen.has(r.cluster)) return r.max;
  seen.add(r.cluster);
  // keep positions at many depths of this cluster, so every difficulty fills up
  for (let d = 2; d <= r.max; d++) {
    const list = r.at(d);
    if (!list) continue;
    let m = best.get(d); if (!m) best.set(d, m = []);
    if (m.length < PER && (d === r.max || rnd(5) === 0)) m.push({ s: text(list[rnd(list.length)]), pieces: ps.length, size: r.size });
  }
  return r.max;
}
const secs = +process.argv[2] || 240, t0 = Date.now();
let pool = [];
while (Date.now() - t0 < secs * 1000) {
  const fromPool = pool.length > 20 && rnd(10) < 7;
  const parent = fromPool ? pool[rnd(pool.length)] : null;
  const ps = parent ? mutate(parent.ps) : randomBoard();
  const max = consider(ps);
  if (max >= 12 && max >= (parent ? parent.max - 4 : 0)) {
    pool.push({ ps: hardest, max });               // keep climbing from its hardest position
    if (pool.length > 400) { pool.sort((a, b) => b.max - a.max); pool.length = 250; }
  }
}
const pars = [...best.keys()].sort((a, b) => a - b);
console.log(pars.map(p => p + ':' + best.get(p).length).join(' '));

// 240 levels, fewest moves rising from 2 up to the hardest found
const COUNT = 240, top = pars[pars.length - 1];
const curve = i => { const t = i / (COUNT - 1); return t < .5 ? 2 + t / .5 * 13 : 15 + Math.pow((t - .5) / .5, 1.15) * (top - 15); };
const used = new Set(), out = [];
for (let i = 0; i < COUNT; i++) {
  const want = Math.round(curve(i));
  let pick = null;
  for (let off = 0; off < 60 && !pick; off++) for (const d of [want + off, want - off]) {
    const l = (best.get(d) || []).find(x => !used.has(x.s));
    if (l) { pick = { s: l.s, par: d }; break; }
  }
  used.add(pick.s); out.push(pick);
}
out.sort((a, b) => a.par - b.par);
const body = out.map(l => l.s + l.par).join(' ');
const src = fs.readFileSync(FILE, 'utf8').replace(/\/\*LEVELS\*\/[\s\S]*?\/\*END\*\//, () => `/*LEVELS*/'${body}'/*END*/`);
fs.writeFileSync(FILE, src);
console.log('wrote', out.length, 'levels, par', out[0].par, 'to', out[out.length - 1].par);
