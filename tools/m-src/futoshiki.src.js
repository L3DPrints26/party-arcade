(function () {
'use strict';
/* ---------------- rules ---------------- */
// Fill an n x n grid with 1..n, once per row and column. A sign between two squares says which one is bigger.
// A puzzle is { n, g: string of n*n digits ('0' = empty square), q: [a, b, a, b, ...] } where square a is smaller than square b.
/*LIB*/
const NAMES = (n, k) => ['row ' + (((k / n) | 0) + 1), 'column ' + ((k % n) + 1)];
const CACHE = new WeakMap();
function ctxOf(pz) {
  let c = CACHE.get(pz);
  if (c) return c;
  const n = pz.n, peers = [], units = [], q = [];
  for (let i = 0; i < pz.q.length; i += 2) q.push([pz.q[i], pz.q[i + 1]]);
  for (let r = 0; r < n; r++) { units.push({ name: 'row ' + (r + 1), cells: Array.from({ length: n }, (_, i) => r * n + i) }); units.push({ name: 'column ' + (r + 1), cells: Array.from({ length: n }, (_, i) => i * n + r) }); }
  for (let k = 0; k < n * n; k++) { const r = (k / n) | 0, cc = k % n, p = []; for (let i = 0; i < n; i++) { if (i !== cc) p.push(r * n + i); if (i !== r) p.push(i * n + cc); } peers.push(p); }
  const ineq = { lvl: 2, find(cand) {
    for (const [a, b] of q) {
      const mb = top(cand[b]), ma = low(cand[a]);
      const ea = cand[a] & ~((1 << (mb - 1)) - 1), eb = cand[b] & ((1 << ma) - 1);
      if (ea) return { lvl: 2, text: 'This square is smaller than its neighbor, which can be at most ' + mb + '. So it cannot be ' + list(digits(ea)) + '.', because: [b], cells: [a], elim: [[a, ea]] };
      if (eb) return { lvl: 2, text: 'This square is bigger than its neighbor, which is at least ' + ma + '. So it cannot be ' + list(digits(eb)) + '.', because: [a], cells: [b], elim: [[b, eb]] };
    }
    return null;
  } };
  const techs = [ineq].concat(unitTechs(units, { hs: 1, np: 3, hp: 4, nt: 5, ht: 6 })).sort((x, y) => x.lvl - y.lvl);
  c = { n, peers, units, q, techs, given: Array.from(pz.g, Number), base: Array.from(pz.g, ch => +ch ? bit(+ch) : (1 << n) - 1) };
  CACHE.set(pz, c); return c;
}
function boundsAll(cand, q) {
  let any = false, ch = true;
  while (ch) {
    ch = false;
    for (const [a, b] of q) {
      const mb = top(cand[b]), ma = low(cand[a]);
      const ea = cand[a] & ~((1 << (mb - 1)) - 1), eb = cand[b] & ((1 << ma) - 1);
      if (ea) { cand[a] &= ~ea; ch = any = true; }
      if (eb) { cand[b] &= ~eb; ch = any = true; }
    }
  }
  return any;
}
// up to `max` solutions (search with simple propagation)
function solutions(pz, max) {
  const c = ctxOf(pz), n = pz.n, out = [];
  const go = cand => {
    for (let guard = 0; guard < 100; guard++) {
      settle(cand, c.peers);
      if (cand.some(m => !m)) return false;
      if (!boundsAll(cand, c.q)) break;
    }
    if (cand.some(m => !m)) return false;
    let best = -1, bc = 99;
    for (let k = 0; k < n * n; k++) { const p = popc(cand[k]); if (p > 1 && p < bc) { bc = p; best = k; } }
    if (best < 0) { out.push(cand.map(m => low(m))); return out.length >= max; }
    for (const d of digits(cand[best])) { const nx = cand.slice(); nx[best] = bit(d); if (go(nx)) return true; }
    return false;
  };
  go(c.base.slice());
  return out;
}
function logicSolve(pz, cap) {
  const c = ctxOf(pz), cand = c.base.slice();
  const r = runCand(cand, c.peers, c.techs, cap || 6);
  return r.ok ? { v: cand.map(m => low(m)), score: r.score, top: r.top, n: r.n } : null;
}
function conflicts(pz, v) {
  const n = pz.n, bad = new Set(), badQ = new Set();
  for (let k = 0; k < n * n; k++) if (v[k]) for (const j of ctxOf(pz).peers[k]) if (v[j] === v[k]) bad.add(k);
  ctxOf(pz).q.forEach(([a, b], i) => { if (v[a] && v[b] && v[a] >= v[b]) { badQ.add(i); } });
  return { cells: bad, q: badQ };
}
function solvedBy(pz, v) {
  const n = pz.n;
  if (v.some(x => !x)) return false;
  const c = conflicts(pz, v);
  return !c.cells.size && !c.q.size && Array.from(pz.g).every((ch, k) => +ch === 0 || +ch === v[k]);
}
function latin(n, rnd) {
  const v = new Array(n * n).fill(0);
  const go = k => {
    if (k === n * n) return true;
    const r = (k / n) | 0, c = k % n;
    for (const d of shuffle(Array.from({ length: n }, (_, i) => i + 1), rnd)) {
      let ok = true;
      for (let i = 0; i < n && ok; i++) if (v[r * n + i] === d || v[i * n + c] === d) ok = false;
      if (!ok) continue;
      v[k] = d; if (go(k + 1)) return true; v[k] = 0;
    }
    return false;
  };
  go(0); return v;
}
function generate(seed, par) {
  const rnd = rngFrom(seed), n = par.n;
  for (let tries = 0; tries < 200; tries++) {
    const sol = latin(n, rnd), q = [], g = new Array(n * n).fill(0);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const k = r * n + c;
      if (c < n - 1) { if (sol[k] < sol[k + 1]) q.push([k, k + 1]); else q.push([k + 1, k]); }
      if (r < n - 1) { if (sol[k] < sol[k + n]) q.push([k, k + n]); else q.push([k + n, k]); }
    }
    const make = () => ({ n, g: g.join(''), q: [].concat(...q) });
    // make it unique by adding givens
    const order = shuffle(Array.from({ length: n * n }, (_, i) => i), rnd);
    let i = 0;
    while (solutions(make(), 2).length > 1 && i < order.length) { g[order[i]] = sol[order[i]]; i++; }
    if (solutions(make(), 2).length !== 1) continue;
    // take clues away while it stays unique and a person can still solve it
    const items = shuffle(q.map((_, j) => ['q', j]).concat(order.slice(0, i).map(k => ['g', k])), rnd);
    let clues = q.length + i;
    const budget = par.budget;
    for (const [t, j] of items) {
      if (clues <= budget) break;
      let keep;
      if (t === 'q') { keep = q[j]; q[j] = null; for (let z = 0; z < 1; z++); } else { keep = g[j]; g[j] = 0; }
      const cur = { n, g: g.join(''), q: [].concat(...q.filter(Boolean)) };
      if (solutions(cur, 2).length === 1 && logicSolve(cur, par.cap)) clues--;
      else if (t === 'q') q[j] = keep; else g[j] = keep;
    }
    const pz = { n, g: g.join(''), q: [].concat(...q.filter(Boolean)) };
    const lg = logicSolve(pz, par.cap);
    if (lg && lg.v.every((x, k) => x === sol[k])) return { pz, score: lg.score, top: lg.top, clues };
  }
  return null;
}

/* ---------------- levels ---------------- */
const PER = 20, PACKS = ['4 x 4', '5 x 5', '5 x 5 harder', '6 x 6', '6 x 6 harder', '7 x 7'];
const PARAMS = [{ n: 4, cap: 2 }, { n: 5, cap: 2 }, { n: 5, cap: 4 }, { n: 6, cap: 3 }, { n: 6, cap: 6 }, { n: 7, cap: 6 }];
const BUDGET = [[9, 5], [14, 8], [11, 5], [20, 12], [16, 9], [26, 15]];
function params(level) {
  const pack = Math.floor((level - 1) / PER), pos = (level - 1) % PER, b = BUDGET[pack];
  return Object.assign({ budget: Math.round(b[0] + (b[1] - b[0]) * pos / (PER - 1)) }, PARAMS[pack]);
}
const generateLevel = (level, salt) => { const r = generate(level * 7919 + 11 + (salt | 0) * 104729, params(level)); return { n: r.pz.n, g: r.pz.g, q: r.pz.q, t: r.score }; };
const unpack = d => ({ n: d.n, g: d.g, q: d.q, tier: d.t });
/*DATA*/
const COUNT = DATA.length || PER * PACKS.length;
const makeLevel = level => unpack(DATA[level - 1] || generateLevel(level));

/*SHELL*/
/* ---------------- play ---------------- */
const SIGN = ['<', '>', '^', 'v'];
const GAME = {
  id: 'futoshiki', title: 'Futoshiki', count: COUNT, per: PER, packs: PACKS,
  how: ['Fill the grid so every row and column holds each digit once.', 'A sign between two squares works like < or >: the pointed end touches the smaller digit.', 'Tap a square, then a digit. Turn on Notes to jot small candidates.'],
  make: makeLevel,
  fresh: pz => ({ v: Array.from(pz.g, Number), m: new Array(pz.n * pz.n).fill(0) }),
  solved: (pz, st) => solvedBy(pz, st.v),
  stats: (pz, st) => [['Filled', st.v.filter(x => x).length + '/' + pz.n * pz.n]],
  start(S) { S.ui = { sel: -1, notes: false }; },
  buttons: numButtons,
  hint(pz, st) {
    const c = ctxOf(pz), sol = logicSolve(pz, 6).v;
    const cand = candFromBoard(pz.n, c.peers, st.v, c.base);
    return hintCand(st, cand, c.peers, c.techs, sol, c.given, (k, cd) => 'Rows, columns and the signs rule out every other digit here, so this square is ' + digits(cd[k])[0] + '.');
  },
  draw(g, w, h, S) {
    const { pz, st, ui } = S, n = pz.n, col = S.col, c = ctxOf(pz);
    numGeo(S, w, h, n, 0);
    const { x0, y0, s } = S.geo, ins = Math.round(s * .1), cs = s - 2 * ins, bad = conflicts(pz, st.v);
    drawSel(g, S, (a, b) => ((a / n) | 0) === ((b / n) | 0) || a % n === b % n, ins);
    g.strokeStyle = col.ink; g.lineWidth = 1.5;
    for (let k = 0; k < n * n; k++) {
      const px = x0 + (k % n) * s + ins, py = y0 + ((k / n) | 0) * s + ins;
      if (c.given[k]) { g.fillStyle = 'rgba(26,26,26,.07)'; g.fillRect(px, py, cs, cs); }
      g.strokeRect(px, py, cs, cs);
    }
    drawNums(g, S, { given: c.given, bad: bad.cells });
    // signs sit in the gaps
    c.q.forEach(([a, b], i) => {
      const ar = (a / n) | 0, ac = a % n, br = (b / n) | 0, bc = b % n;
      const cx = x0 + ((ac + bc) / 2 + .5) * s, cy = y0 + ((ar + br) / 2 + .5) * s, d = s * .1, e = s * .08, dx = bc - ac, dy = br - ar;
      g.strokeStyle = bad.q.has(i) ? col.red : col.ink; g.lineWidth = 2.4; g.lineJoin = 'round'; g.lineCap = 'round';
      g.beginPath();
      // the open end of the chevron faces the bigger square b
      if (dx) { const t = dx; g.moveTo(cx + t * e, cy - d * 1.5); g.lineTo(cx - t * e, cy); g.lineTo(cx + t * e, cy + d * 1.5); }
      else { const t = dy; g.moveTo(cx - d * 1.5, cy + t * e); g.lineTo(cx, cy - t * e); g.lineTo(cx + d * 1.5, cy + t * e); }
      g.stroke();
    });
    drawSelBox(g, S, ins);
    drawPad(g, S, st);
  },
  bind(cv, S) { return numBind(cv, S, { given: k => ctxOf(S.pz).given[k] > 0, peers: k => ctxOf(S.pz).peers[k] }); },
  key: numKey
};

const SPEC = {
  id: 'futoshiki', title: 'Futoshiki', tagline: 'Fill the grid. Obey the signs.', cat: 'puzzle', kind: 'solo',
  how: 'Fill the grid with 1 to n, once per row and column. The signs between squares say which one is bigger. 120 levels from 4 x 4 to 7 x 7.',
  colors: ['#3b6ea8', '#1b3555'], players: { min: 1, max: 1 }, modes: [],
  cover() {
    const sol = ['2314', '4132', '1423', '3241'], given = { '0,0': 1, '1,2': 1, '3,1': 1, '2,3': 1 };
    // [r, c, 'h'|'v'] sign points at the smaller square, drawn as a chevron opening toward the bigger one
    const sg = [[0, 0, 'h', 1], [0, 2, 'h', -1], [1, 1, 'h', 1], [2, 0, 'h', -1], [2, 2, 'h', 1], [3, 2, 'h', -1], [0, 1, 'v', 1], [1, 3, 'v', -1], [2, 1, 'v', 1], [1, 0, 'v', -1], [2, 3, 'v', 1]];
    const P = 112, O = 40, C = 72;
    let t = '';
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const x = O + 10 + c * P, y = O + 10 + r * P;
      t += `<rect x="${x}" y="${y}" width="${C}" height="${C}" fill="#fff" stroke="#1a1a1a" stroke-width="3"/>`;
      if (given[r + ',' + c] || (r + c) % 3 === 0) t += `<text x="${x + C / 2}" y="${y + 52}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="46" fill="${given[r + ',' + c] ? '#1a1a1a' : '#2a4f7c'}">${sol[r][c]}</text>`;
    }
    for (const [r, c, o, d] of sg) {
      const cx = O + 10 + (o === 'h' ? c * P + C + (P - C) / 2 : c * P + C / 2), cy = O + 10 + (o === 'h' ? r * P + C / 2 : r * P + C + (P - C) / 2);
      const pts = o === 'h' ? `${cx + d * 6},${cy - 15} ${cx - d * 6},${cy} ${cx + d * 6},${cy + 15}` : `${cx - 15},${cy + d * 6} ${cx},${cy - d * 6} ${cx + 15},${cy + d * 6}`;
      t += `<polyline points="${pts}" fill="none" stroke="#1a1a1a" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}</svg>`;
  },
  mount(el, ctx) { return mountShell(el, ctx, GAME); }
};
SPEC.logic = { COUNT, PER, DATA, params, solutions, logicSolve, conflicts, solvedBy, generate, generateLevel, makeLevel, unpack, ctxOf };
if (typeof document !== 'undefined') Arcade.css(shellCss('futoshiki'));
Arcade.register(SPEC);
})();
