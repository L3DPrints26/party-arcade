(function () {
'use strict';
/* ---------------- rules ---------------- */
// Put a building of height 1..n in every square, one of each height per row and column. A clue on the edge counts how
// many buildings you can see looking along that row or column: taller buildings hide the shorter ones behind them.
// A puzzle is { n, c: string of 4n digits: top, bottom, left, right; '0' = no clue }.
/*LIB*/
const seen = a => { let m = 0, c = 0; for (const x of a) if (x > m) { m = x; c++; } return c; };
const SIDE = ['top', 'bottom', 'left', 'right'];
// the squares along the line a clue looks down, nearest first
const lineOf = (n, i) => { const s = (i / n) | 0, j = i % n; return Array.from({ length: n }, (_, t) => s === 0 ? t * n + j : s === 1 ? (n - 1 - t) * n + j : s === 2 ? j * n + t : j * n + (n - 1 - t)); };
const CACHE = new Map();
function ctxOf(pz) {
  const key = pz.n + pz.c;
  let c = CACHE.get(key);
  if (c) return c;
  const n = pz.n, peers = [], units = [], clue = Array.from(pz.c, Number);
  for (let r = 0; r < n; r++) { units.push({ name: 'row ' + (r + 1), cells: Array.from({ length: n }, (_, i) => r * n + i) }); units.push({ name: 'column ' + (r + 1), cells: Array.from({ length: n }, (_, i) => i * n + r) }); }
  for (let k = 0; k < n * n; k++) { const r = (k / n) | 0, cc = k % n, p = []; for (let i = 0; i < n; i++) { if (i !== cc) p.push(r * n + i); if (i !== r) p.push(i * n + cc); } peers.push(p); }
  const lines = []; clue.forEach((v, i) => { if (v) lines.push({ i, v, cells: lineOf(n, i) }); });
  // every way to fill a line that shows `v` buildings and fits the candidates; returns the allowed digits per square
  const allowed = (cells, v, cand) => {
    const out = new Array(n).fill(0), pick = new Array(n);
    const go = (t, used, mx, cnt) => {
      if (cnt > v) return;
      if (t === n) { if (cnt === v) for (let q = 0; q < n; q++) out[q] |= 1 << (pick[q] - 1); return; }
      // not enough room left to reach v
      if (cnt + (n - t) < v) return;
      let m = cand[cells[t]] & ~used;
      while (m) { const b = m & -m; m ^= b; const d = 31 - Math.clz32(b) + 1; pick[t] = d; go(t + 1, used | b, Math.max(mx, d), cnt + (d > mx ? 1 : 0)); }
    };
    go(0, 0, 0, 0);
    return out;
  };
  const lineTech = { lvl: 3, find(cand) {
    for (const L of lines) {
      const ok = allowed(L.cells, L.v, cand), elim = [];
      L.cells.forEach((k, t) => { const e = cand[k] & ~ok[t]; if (e) elim.push([k, e]); });
      if (!elim.length) continue;
      const easy = L.v === 1 || L.v === n, side = SIDE[(L.i / n) | 0];
      const near = L.cells[0];
      const text = L.v === 1 ? 'A clue of 1 means the first building hides everything else, so it is the tallest, ' + n + '.'
        : L.v === n ? 'A clue of ' + n + ' means every building is seen, so they rise 1, 2, 3 and so on from the ' + side + '.'
        : 'Looking from the ' + side + ', a clue of ' + L.v + ' only works with some orders of heights. Checking them rules out ' + list(digits(elim[0][1])) + ' in one square of this line.';
      return { lvl: easy ? 1 : 3, text, because: L.cells.filter(k => !elim.some(e => e[0] === k)).concat([]), cells: elim.map(e => e[0]), elim, line: L.i };
    }
    return null;
  } };
  const techs = [lineTech].concat(unitTechs(units, { hs: 1, np: 4, hp: 5, nt: 6, ht: 7 })).sort((a, b) => a.lvl - b.lvl);
  c = { n, peers, units, lines, techs, clue, allowed, base: new Array(n * n).fill((1 << n) - 1) };
  CACHE.set(key, c); return c;
}
function solutions(pz, max) {
  const c = ctxOf(pz), n = pz.n, out = [];
  const prop = cand => {
    for (let guard = 0; guard < 60; guard++) {
      settle(cand, c.peers);
      if (cand.some(m => !m)) return false;
      let ch = false;
      for (const L of c.lines) { const ok = c.allowed(L.cells, L.v, cand); L.cells.forEach((k, t) => { if (cand[k] & ~ok[t]) { cand[k] &= ok[t]; ch = true; } }); }
      if (cand.some(m => !m)) return false;
      if (!ch) return true;
    }
    return true;
  };
  const go = cand => {
    if (!prop(cand)) return false;
    let best = -1, bc = 99;
    for (let k = 0; k < n * n; k++) { const p = popc(cand[k]); if (p > 1 && p < bc) { bc = p; best = k; } }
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
// rows and columns that repeat a height, clues that cannot be met
function conflicts(pz, v) {
  const n = pz.n, c = ctxOf(pz), bad = new Set(), badClue = new Set();
  for (let k = 0; k < n * n; k++) if (v[k]) for (const j of c.peers[k]) if (v[j] === v[k]) bad.add(k);
  for (const L of c.lines) {
    const seq = L.cells.map(k => v[k]);
    if (seq.every(x => x)) { if (seen(seq) !== L.v) badClue.add(L.i); }
    else {
      // already too many visible among the filled-in prefix
      let m = 0, cnt = 0; for (const x of seq) { if (!x) break; if (x > m) { m = x; cnt++; } }
      if (cnt > L.v) badClue.add(L.i);
    }
  }
  return { cells: bad, clues: badClue };
}
function solvedBy(pz, v) {
  if (v.some(x => !x)) return false;
  const c = conflicts(pz, v);
  return !c.cells.size && !c.clues.size;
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
  for (let tries = 0; tries < 80; tries++) {
    const sol = latin(n, rnd), clue = [];
    for (let i = 0; i < 4 * n; i++) clue.push(seen(lineOf(n, i).map(k => sol[k])));
    const mk = () => ({ n, c: clue.join('') });
    if (!logicSolve(mk(), par.cap) || solutions(mk(), 2).length !== 1) continue;
    let left = 4 * n;
    for (const i of shuffle(Array.from({ length: 4 * n }, (_, i) => i), rnd)) {
      if (left <= par.budget) break;
      const keep = clue[i]; clue[i] = 0;
      if (solutions(mk(), 2).length === 1 && logicSolve(mk(), par.cap)) left--; else clue[i] = keep;
    }
    const pz = mk(), lg = logicSolve(pz, par.cap);
    if (lg && lg.v.every((x, k) => x === sol[k])) return { pz, score: lg.score, top: lg.top, left };
  }
  return null;
}

/* ---------------- levels ---------------- */
const PER = 20, PACKS = ['4 x 4', '5 x 5', '5 x 5 harder', '6 x 6', '6 x 6 harder', '7 x 7'];
const PARAMS = [{ n: 4, cap: 3 }, { n: 5, cap: 3 }, { n: 5, cap: 5 }, { n: 6, cap: 3 }, { n: 6, cap: 6 }, { n: 7, cap: 6 }];
const BUDGET = [[12, 8], [16, 9], [11, 6], [20, 11], [14, 8], [24, 15]];
function params(level) {
  const pack = Math.floor((level - 1) / PER), pos = (level - 1) % PER, b = BUDGET[pack];
  return Object.assign({ budget: Math.round(b[0] + (b[1] - b[0]) * pos / (PER - 1)) }, PARAMS[pack]);
}
const generateLevel = (level, salt) => { const p = params(level), r = generate(level * 4813 + 29 + (salt | 0) * 100003, salt > 15 ? Object.assign({}, p, { cap: 7, budget: p.budget + 4 }) : p); return { n: r.pz.n, c: r.pz.c, t: r.score }; };
const unpack = d => ({ n: d.n, c: d.c, tier: d.t });
/*DATA*/
const COUNT = DATA.length || PER * PACKS.length;
const makeLevel = level => unpack(DATA[level - 1] || generateLevel(level));

/*SHELL*/
/* ---------------- play ---------------- */
const GAME = {
  id: 'skyscrapers', title: 'Skyscrapers', count: COUNT, per: PER, packs: PACKS,
  how: ['Put a building of every height in each row and column, no repeats.', 'A number on the edge says how many buildings you see looking in from there. Tall buildings hide shorter ones behind them.', 'Tap a square, then a number. Turn on Notes to jot small candidates.'],
  make: makeLevel,
  fresh: pz => ({ v: new Array(pz.n * pz.n).fill(0), m: new Array(pz.n * pz.n).fill(0) }),
  solved: (pz, st) => solvedBy(pz, st.v),
  stats: (pz, st) => [['Filled', st.v.filter(x => x).length + '/' + pz.n * pz.n]],
  start(S) { S.ui = { sel: -1, notes: false }; },
  buttons: numButtons,
  hint(pz, st) {
    const c = ctxOf(pz), sol = logicSolve(pz, 7).v, none = new Array(pz.n * pz.n).fill(0);
    const cand = candFromBoard(pz.n, c.peers, st.v, c.base);
    const h = hintCand(st, cand, c.peers, c.techs, sol, none, (k, cd) => 'Every other height is used in this row or column, so this square is ' + digits(cd[k])[0] + '.');
    return h;
  },
  draw(g, w, h, S) {
    const { pz, st, ui } = S, n = pz.n, col = S.col, c = ctxOf(pz);
    numGeo(S, w, h, n, .62);
    const { x0, y0, s, size } = S.geo, bad = conflicts(pz, st.v);
    g.fillStyle = '#fff'; g.fillRect(x0, y0, size, size);
    drawSel(g, S, (a, b) => ((a / n) | 0) === ((b / n) | 0) || a % n === b % n);
    drawGrid(g, S);
    drawNums(g, S, { bad: bad.cells });
    g.strokeStyle = col.ink; g.lineWidth = 2.5; g.strokeRect(x0, y0, size, size);
    // clues around the edge
    const hl = S.hint && S.hint.line != null ? S.hint.line : -1;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    c.clue.forEach((v, i) => {
      if (!v) return;
      const side = (i / n) | 0, j = i % n;
      const x = side < 2 ? x0 + (j + .5) * s : side === 2 ? x0 - s * .36 : x0 + size + s * .36, y = side >= 2 ? y0 + (j + .5) * s : side === 0 ? y0 - s * .36 : y0 + size + s * .36;
      const L = c.lines.find(l => l.i === i), seq = L.cells.map(k => st.v[k]), full = seq.every(q => q) && seen(seq) === v;
      if (i === hl) { g.fillStyle = 'rgba(227,178,60,.35)'; g.fillRect(x - s * .34, y - s * .3, s * .68, s * .6); }
      g.fillStyle = bad.clues.has(i) ? col.red : full ? 'rgba(26,26,26,.35)' : col.ink;
      g.font = `700 ${Math.round(s * .42)}px Georgia,serif`;
      g.fillText(v, x, y + 1);
    });
    drawSelBox(g, S);
    drawPad(g, S, st);
  },
  bind(cv, S) { return numBind(cv, S, { given: () => false, peers: k => ctxOf(S.pz).peers[k] }); },
  key: numKey
};

const SPEC = {
  id: 'skyscrapers', title: 'Skyscrapers', tagline: 'Count the towers you can see', cat: 'puzzle', kind: 'solo',
  how: 'Place a building of every height in each row and column. The numbers on the edge say how many you can see from there. 120 levels from 4 x 4 to 7 x 7.',
  colors: ['#d67d2c', '#6e3d0f'], players: { min: 1, max: 1 }, modes: [],
  cover() {
    const sol = ['2413', '3142', '1324', '4231'], clue = [['2', '3', '1', '2'], ['2', '1', '3', '2'], ['2', '2', '1', '3'], ['1', '2', '3', '2']];
    const P = 80, O = 96;
    let t = '';
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const x = O + c * P, y = O + r * P, hgt = +sol[r][c];
      t += `<rect x="${x}" y="${y}" width="${P}" height="${P}" fill="#fff" stroke="#d9d4c8" stroke-width="1.5"/>`;
      // a tower seen from above: taller = bigger darker block
      const m = 30 - hgt * 5;
      t += `<rect x="${x + m}" y="${y + m}" width="${P - 2 * m}" height="${P - 2 * m}" fill="${['#e9d9bb', '#e0c28c', '#d6a85e', '#c4892f'][hgt - 1]}" stroke="#1a1a1a" stroke-width="2.5"/>`;
      t += `<text x="${x + P / 2}" y="${y + P / 2 + 10}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="30" fill="#1a1a1a">${hgt}</text>`;
    }
    for (let i = 0; i < 4; i++) {
      const f = 'font-family="Georgia,serif" font-weight="700" font-size="34" fill="#1a1a1a" text-anchor="middle"';
      t += `<text x="${O + i * P + P / 2}" y="${O - 20}" ${f}>${clue[0][i]}</text><text x="${O + i * P + P / 2}" y="${O + 4 * P + 40}" ${f}>${clue[1][i]}</text><text x="${O - 28}" y="${O + i * P + P / 2 + 12}" ${f}>${clue[2][i]}</text><text x="${O + 4 * P + 28}" y="${O + i * P + P / 2 + 12}" ${f}>${clue[3][i]}</text>`;
    }
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}<rect x="${O}" y="${O}" width="${4 * P}" height="${4 * P}" fill="none" stroke="#1a1a1a" stroke-width="5"/></svg>`;
  },
  mount(el, ctx) { return mountShell(el, ctx, GAME); }
};
SPEC.logic = { COUNT, PER, DATA, params, solutions, logicSolve, conflicts, solvedBy, generate, generateLevel, makeLevel, unpack, ctxOf, seen, lineOf };
if (typeof document !== 'undefined') Arcade.css(shellCss('skyscrapers'));
Arcade.register(SPEC);
})();
