(function () {
'use strict';
/* ---------------- rules ---------------- */
// Paint the sea. Every number is an island of that many squares, with no other number inside it. All the sea is one
// connected piece and never fills a 2 x 2 block. A puzzle is { n, c: string, one base-36 digit per square, '0' = no number }.
/*LIB*/
const nbrs = (n, k) => { const r = (k / n) | 0, c = k % n, o = []; if (r) o.push(k - n); if (c) o.push(k - 1); if (c < n - 1) o.push(k + 1); if (r < n - 1) o.push(k + n); return o; };
const clueOf = pz => Array.from(pz.c, ch => parseInt(ch, 36));
// s: 0 unknown, 1 sea, 2 land. Clue squares are land.
function startState(pz) { return clueOf(pz).map(v => v ? 2 : 0); }
function analyze(n, s, c) {
  const id = new Array(n * n).fill(-1), comps = [];
  for (let k = 0; k < n * n; k++) {
    if (s[k] !== 2 || id[k] >= 0) continue;
    const cells = [k], seen = new Set(); id[k] = comps.length;
    for (let i = 0; i < cells.length; i++) for (const j of nbrs(n, cells[i])) if (s[j] === 2 && id[j] < 0) { id[j] = comps.length; cells.push(j); }
    const clues = cells.filter(x => c[x]);
    const open = new Set(); for (const x of cells) for (const j of nbrs(n, x)) if (s[j] === 0) open.add(j);
    comps.push({ cells, size: cells.length, clue: clues.length ? c[clues[0]] : 0, nclue: clues.length, open: [...open] });
  }
  return { id, comps };
}
function seaConnected(n, s, skip) {
  let first = -1, total = 0;
  for (let k = 0; k < n * n; k++) if (s[k] === 1) { total++; if (first < 0) first = k; }
  if (total < 2) return true;
  const seen = new Uint8Array(n * n); seen[first] = 1; const st = [first]; let got = 1;
  while (st.length) for (const j of nbrs(n, st.pop())) if (!seen[j] && s[j] !== 2 && j !== skip) { seen[j] = 1; if (s[j] === 1) got++; st.push(j); }
  return got === total;
}
function broken(n, s, c) {
  for (let r = 0; r < n - 1; r++) for (let q = 0; q < n - 1; q++) { const k = r * n + q; if (s[k] === 1 && s[k + 1] === 1 && s[k + n] === 1 && s[k + n + 1] === 1) return 'pool'; }
  const { comps } = analyze(n, s, c);
  for (const m of comps) {
    if (m.nclue > 1 || (m.clue && m.size > m.clue)) return 'island';
    if (!m.open.length && (!m.clue || m.size < m.clue)) return 'island';
  }
  return seaConnected(n, s) ? null : 'sea';
}
// the deductions, simplest first. Each returns { lvl, text, because, cells, set: [[cell, 1|2]] } or null
function techs(n, c) {
  const reach = (s, A) => {
    const ok = new Uint8Array(n * n);
    for (const m of A.comps) {
      if (!m.clue || m.size >= m.clue) continue;
      const need = m.clue - m.size, dist = new Map(), q = [];
      for (const x of m.cells) { dist.set(x, 0); q.push(x); }
      for (let i = 0; i < q.length; i++) {
        const x = q[i], dx = dist.get(x);
        for (const j of nbrs(n, x)) {
          if (s[j] === 1 || dist.has(j)) continue;
          let cost = 1;
          if (s[j] === 2) { const o = A.comps[A.id[j]]; if (o.clue && o !== m) continue; if (o !== m) cost = 0; else continue; }
          else {
            let blocked = false;
            for (const z of nbrs(n, j)) if (s[z] === 2) { const o = A.comps[A.id[z]]; if (o !== m && o.clue) { blocked = true; break; } }
            if (blocked) continue;
          }
          const d = dx + cost; if (d > need) continue;
          dist.set(j, d); q.push(j); if (s[j] === 0) ok[j] = 1;
        }
      }
    }
    return ok;
  };
  const T = [];
  T.push({ lvl: 1, find(s, A) {
    for (const m of A.comps) if (m.clue && m.size === m.clue && m.open.length) return { lvl: 1, text: m.clue === 1 ? 'A 1 is an island of one square, so every square around it is sea.' : 'This island already has all its ' + m.clue + ' squares, so everything around it is sea.', because: m.cells, cells: m.open, set: m.open.map(k => [k, 1]) };
    for (let k = 0; k < n * n; k++) {
      if (s[k] !== 0) continue;
      const near = [...new Set(nbrs(n, k).filter(j => s[j] === 2).map(j => A.id[j]))];
      if (near.length < 2) continue;
      const ms = near.map(i => A.comps[i]), cl = ms.reduce((a, m) => a + m.nclue, 0), tot = ms.reduce((a, m) => a + m.size, 1), cap = Math.max(...ms.map(m => m.clue));
      if (cl > 1 || (cap && tot > cap)) return { lvl: 1, text: cl > 1 ? 'This square touches two numbered islands. If it were land they would join, so it is sea.' : 'Land here would join islands into one bigger than its number allows, so it is sea.', because: ms.flatMap(m => m.cells), cells: [k], set: [[k, 1]] };
    }
    return null;
  } });
  T.push({ lvl: 2, find(s, A) {
    for (const m of A.comps) if (m.open.length === 1 && (!m.clue || m.size < m.clue)) return { lvl: 2, text: m.clue ? 'This island still needs squares and has only one way to grow.' : 'This piece of land has to join a number, and it has only one way to grow.', because: m.cells, cells: m.open, set: [[m.open[0], 2]] };
    for (let r = 0; r < n - 1; r++) for (let q = 0; q < n - 1; q++) {
      const k = r * n + q, b = [k, k + 1, k + n, k + n + 1], sea = b.filter(x => s[x] === 1), un = b.filter(x => s[x] === 0);
      if (sea.length === 3 && un.length === 1) return { lvl: 2, text: 'Sea cannot fill a 2 x 2 block, so the last square must be land.', because: sea, cells: un, set: [[un[0], 2]] };
    }
    return null;
  } });
  T.push({ lvl: 2, find(s, A) {
    const ok = reach(s, A), cells = [];
    for (let k = 0; k < n * n; k++) if (s[k] === 0 && !ok[k]) cells.push(k);
    if (!cells.length) return null;
    const k = cells[0];
    return { lvl: 2, text: 'No island is close enough to reach ' + (cells.length > 1 ? 'these squares' : 'this square') + ', so ' + (cells.length > 1 ? 'they are' : 'it is') + ' sea.', because: A.comps.filter(m => m.clue && m.size < m.clue).flatMap(m => m.cells), cells, set: cells.map(x => [x, 1]) };
  } });
  T.push({ lvl: 3, find(s) {
    for (let k = 0; k < n * n; k++) if (s[k] === 0 && !seaConnected(n, s, k)) return { lvl: 3, text: 'If this square were land, the sea would be cut into two pieces. So it is sea.', because: [], cells: [k], set: [[k, 1]] };
    return null;
  } });
  const simple = T.slice();
  const propagate = s => {
    for (let guard = 0; guard < 200; guard++) {
      if (broken(n, s, c)) return false;
      const A = analyze(n, s, c); let d = null;
      for (const t of simple) { d = t.find(s, A); if (d) break; }
      if (!d) return true;
      for (const [k, v] of d.set) s[k] = v;
    }
    return true;
  };
  T.push({ lvl: 4, find(s) {
    for (let k = 0; k < n * n; k++) {
      if (s[k] !== 0) continue;
      for (const v of [2, 1]) {
        const t = s.slice(); t[k] = v;
        if (!propagate(t)) return { lvl: 4, text: 'Try ' + (v === 2 ? 'land' : 'sea') + ' here and the rules break a few steps later. So this square is ' + (v === 2 ? 'sea' : 'land') + '.', because: [], cells: [k], set: [[k, 3 - v]] };
      }
    }
    return null;
  } });
  return T;
}
const TECH = new Map();
const techsOf = pz => { const key = pz.n + pz.c; if (!TECH.has(key)) TECH.set(key, techs(pz.n, clueOf(pz))); return TECH.get(key); };
// walk the deductions from state s; returns { ok, s, score, top } (onStep gets each one)
function logicSolve(pz, cap, s0, onStep) {
  const n = pz.n, c = clueOf(pz), T = techsOf(pz), s = s0 ? s0.slice() : startState(pz);
  let score = 0, topL = 1;
  for (let guard = 0; guard < 400; guard++) {
    if (s.every(x => x)) return { ok: !broken(n, s, c) && true, s, score, top: topL };
    if (broken(n, s, c)) return { ok: false, s, score, top: topL };
    const A = analyze(n, s, c); let d = null;
    for (const t of T) { if (t.lvl > (cap || 4)) continue; d = t.find(s, A); if (d) break; }
    if (!d) return { ok: false, s, score, top: topL };
    for (const [k, v] of d.set) s[k] = v;
    score += WEIGHT[d.lvl]; topL = Math.max(topL, d.lvl);
    if (onStep) onStep(d);
  }
  return { ok: false, s, score, top: topL };
}
// the rules on a finished picture (sea = true)
function valid(pz, sea) {
  const n = pz.n, c = clueOf(pz), s = sea.map(x => x ? 1 : 2);
  for (let r = 0; r < n - 1; r++) for (let q = 0; q < n - 1; q++) { const k = r * n + q; if (sea[k] && sea[k + 1] && sea[k + n] && sea[k + n + 1]) return false; }
  if (!sea.some(x => x) || !seaConnected(n, s)) return false;
  const { comps } = analyze(n, s, c);
  return comps.every(m => m.nclue === 1 && m.size === m.clue);
}
function growSea(n, rnd, par) {
  const sea = new Uint8Array(n * n), start = (rnd() * n * n) | 0;
  sea[start] = 1; let count = 1;
  const want = Math.round(n * n * (1 - par.land));
  const okAdd = k => {
    const r = (k / n) | 0, q = k % n;
    for (const [dr, dq] of [[-1, -1], [-1, 0], [0, -1], [0, 0]]) {
      const a = r + dr, b = q + dq;
      if (a < 0 || b < 0 || a >= n - 1 || b >= n - 1) continue;
      const base = a * n + b, cells = [base, base + 1, base + n, base + n + 1];
      if (cells.every(x => x === k || sea[x])) return false;
    }
    return true;
  };
  for (let guard = 0; guard < 4000 && count < want; guard++) {
    const fr = []; for (let k = 0; k < n * n; k++) if (!sea[k] && nbrs(n, k).some(j => sea[j]) && okAdd(k)) fr.push(k);
    if (!fr.length) break;
    // prefer squares that touch only one sea square so the sea stays winding
    const lone = fr.filter(k => nbrs(n, k).filter(j => sea[j]).length === 1);
    const pool = lone.length && rnd() < .85 ? lone : fr;
    sea[pool[(rnd() * pool.length) | 0]] = 1; count++;
  }
  return sea;
}
function generate(seed, par) {
  const rnd = rngFrom(seed), n = par.n, t0 = Date.now();
  for (let tries = 0; tries < 6000 && Date.now() - t0 < 40000; tries++) {
    const sea = growSea(n, rnd, par);
    const s = Array.from(sea, x => x ? 1 : 2), A = analyze(n, s, new Array(n * n).fill(0));
    if (A.comps.length < par.minIslands || A.comps.some(m => m.size > par.maxIsland)) continue;
    const c = new Array(n * n).fill(0);
    for (const m of A.comps) c[m.cells[(rnd() * m.size) | 0]] = m.size;
    const pz = { n, c: c.map(v => v.toString(36)).join('') };
    const r = logicSolve(pz, par.cap);
    if (!r.ok || r.top < par.minTop || r.s.some((v, k) => v !== s[k])) continue;
    return { pz, score: r.score, top: r.top, tries };
  }
  return null;
}

/* ---------------- levels ---------------- */
const PER = 20, PACKS = ['5 x 5', '6 x 6', '7 x 7', '8 x 8', '9 x 9', '10 x 10'];
const PARAMS = [
  { n: 5, land: .42, cap: 3, minTop: 1, minIslands: 3, maxIsland: 5 },
  { n: 6, land: .42, cap: 3, minTop: 1, minIslands: 4, maxIsland: 6 },
  { n: 7, land: .42, cap: 4, minTop: 2, minIslands: 5, maxIsland: 7 },
  { n: 8, land: .43, cap: 4, minTop: 3, minIslands: 6, maxIsland: 8 },
  { n: 9, land: .43, cap: 4, minTop: 3, minIslands: 7, maxIsland: 9 },
  { n: 10, land: .43, cap: 4, minTop: 4, minIslands: 8, maxIsland: 10 }
];
const params = level => PARAMS[Math.floor((level - 1) / PER)];
const generateLevel = (level, salt) => { const r = generate(level * 6151 + 5 + (salt | 0) * 130363, params(level)); return { n: r.pz.n, c: r.pz.c, t: r.score }; };
const unpack = d => ({ n: d.n, c: d.c, tier: d.t });
/*DATA*/
const COUNT = DATA.length || PER * PACKS.length;
const makeLevel = level => unpack(DATA[level - 1] || generateLevel(level));

/*SHELL*/
/* ---------------- play ---------------- */
const INK = '#1a1a1a';
const GAME = {
  id: 'nurikabe', title: 'Nurikabe', count: COUNT, per: PER, packs: PACKS,
  how: ['Each number is an island that many squares big. An island holds one number.', 'Everything else is sea. The sea is one connected piece and never fills a 2 x 2 block.', 'Tap a square once for sea, twice for a dot (land), a third time to clear. Drag to paint a row.'],
  make: makeLevel,
  fresh: pz => ({ s: startState(pz) }),
  solved: (pz, st) => valid(pz, st.s.map(x => x === 1)),
  stats: (pz, st) => { const land = clueOf(pz).reduce((a, b) => a + b, 0), sea = pz.n * pz.n - land; return [['Sea', st.s.filter(x => x === 1).length + '/' + sea]]; },
  start(S) { S.ui = { drag: null }; },
  hint(pz, st) {
    const n = pz.n, c = clueOf(pz), sol = logicSolve(pz, 4).s;
    const wrong = st.s.findIndex((x, k) => x && x !== sol[k]);
    if (wrong >= 0) return { text: 'This mark is wrong. ' + (sol[wrong] === 1 ? 'It should be sea.' : 'It should be land.') + ' Undo it or tap to change it.', cells: [wrong], because: [] };
    // the first step from the player's own marks
    const s = st.s.slice(), A = analyze(n, s, c); let d = null;
    for (const t of techsOf(pz)) { d = t.find(s, A); if (d) break; }
    if (!d) { const k = st.s.findIndex(x => !x); return k < 0 ? null : { text: 'Try ' + (sol[k] === 1 ? 'sea' : 'land') + ' here.', cells: [k], because: [] }; }
    return { text: d.text, cells: d.cells, because: d.because.filter(k => !d.cells.includes(k)), mark: d.set[0][1] };
  },
  draw(g, w, h, S) {
    const { pz, st } = S, n = pz.n, col = S.col, c = clueOf(pz), now = performance.now();
    const s = Math.floor(Math.min((w - 8) / n, (h - 8) / n, 64)), size = s * n, x0 = Math.round((w - size) / 2), y0 = Math.round((h - size) / 2);
    S.geo = { x0, y0, s, size, n };
    const A = analyze(n, st.s, c);
    const poolBad = new Set(), bigBad = new Set();
    for (let r = 0; r < n - 1; r++) for (let q = 0; q < n - 1; q++) { const k = r * n + q; if (st.s[k] === 1 && st.s[k + 1] === 1 && st.s[k + n] === 1 && st.s[k + n + 1] === 1) [k, k + 1, k + n, k + n + 1].forEach(x => poolBad.add(x)); }
    for (const m of A.comps) if (m.nclue > 1 || (m.clue && m.size > m.clue)) m.cells.forEach(x => bigBad.add(x));
    const hs = S.hint ? new Set(S.hint.because) : new Set();
    g.fillStyle = '#fff'; g.fillRect(x0, y0, size, size);
    for (let k = 0; k < n * n; k++) {
      const px = x0 + (k % n) * s, py = y0 + ((k / n) | 0) * s, v = st.s[k], p = S.pp(k);
      if (hs.has(k)) { g.fillStyle = 'rgba(227,178,60,.35)'; g.fillRect(px, py, s, s); }
      if (v === 1) {
        const q = .55 + .45 * easeOut(p), d = s * (1 - q) / 2;
        g.fillStyle = poolBad.has(k) ? col.red : INK; g.fillRect(px + d, py + d, s - 2 * d, s - 2 * d);
      } else if (v === 2 && !c[k]) {
        g.fillStyle = 'rgba(26,26,26,.6)'; g.beginPath(); g.arc(px + s / 2, py + s / 2, s * .09 * (.5 + .5 * easeOut(p)), 0, 7); g.fill();
      }
      if (c[k]) {
        g.fillStyle = bigBad.has(k) ? col.red : INK; g.font = `700 ${Math.round(s * (c[k] > 9 ? .4 : .5))}px Georgia,serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(c[k], px + s / 2, py + s * .54);
      }
    }
    g.fillStyle = 'rgba(26,26,26,.22)';
    for (let i = 1; i < n; i++) { g.fillRect(x0 + i * s, y0, 1, size); g.fillRect(x0, y0 + i * s, size, 1); }
    g.strokeStyle = 'rgba(250,248,243,.22)'; g.lineWidth = 1;
    for (let k = 0; k < n * n; k++) if (st.s[k] === 1) g.strokeRect(x0 + (k % n) * s + .5, y0 + ((k / n) | 0) * s + .5, s - 1, s - 1);
    g.strokeStyle = INK; g.lineWidth = 2.5; g.strokeRect(x0, y0, size, size);
    if (S.hint) {
      for (const k of S.hint.cells) {
        const px = x0 + (k % n) * s, py = y0 + ((k / n) | 0) * s;
        g.lineWidth = 3.5; g.strokeStyle = col.paper; g.strokeRect(px + 3, py + 3, s - 6, s - 6); g.lineWidth = 1.8; g.strokeStyle = col.ink; g.strokeRect(px + 5, py + 5, s - 10, s - 10);
      }
    }
    if (S.done) { const d = (now - S.doneT) / 500; if (d < 1) { g.fillStyle = `rgba(250,248,243,${.35 * (1 - d)})`; g.fillRect(x0, y0, size, size); } }
  },
  bind(cv, S) {
    const cellAt = e => { const p = cv.point(e), { x0, y0, s } = S.geo, n = S.pz.n, c = Math.floor((p.x - x0) / s), r = Math.floor((p.y - y0) / s); return r >= 0 && c >= 0 && r < n && c < n ? r * n + c : -1; };
    const lock = k => clueOf(S.pz)[k] > 0;
    const put = (k, v) => { if (S.st.s[k] === v) return; S.st.s[k] = v; S.pop(k); S.sfx(v === 1 ? 'place' : 'tick'); };
    const down = e => {
      if (S.done || !S.pz) return;
      const k = cellAt(e); if (k < 0) return;
      e.preventDefault(); cv.el.setPointerCapture(e.pointerId);
      if (lock(k)) { S.sfx('bad'); return; }
      S.snap();
      const was = S.st.s[k], to = (was + 1) % 3;
      S.ui.drag = { id: e.pointerId, to, last: k, moved: false };
      put(k, to); S.kick();
      S.hint = null;
    };
    const move = e => {
      const d = S.ui.drag; if (!d || e.pointerId !== d.id) return;
      const k = cellAt(e); if (k < 0 || k === d.last) return;
      d.last = k;
      if (lock(k)) return;
      if (S.st.s[k] === 0 || d.moved) { d.moved = true; put(k, d.to === 0 ? 0 : d.to); }
      else if (S.st.s[k] !== d.to) { d.moved = true; }
      S.kick();
    };
    const up = e => { const d = S.ui.drag; if (!d || e.pointerId !== d.id) return; S.ui.drag = null; S.changed(); };
    cv.el.addEventListener('pointerdown', down); cv.el.addEventListener('pointermove', move); cv.el.addEventListener('pointerup', up); cv.el.addEventListener('pointercancel', up);
    return () => { cv.el.removeEventListener('pointerdown', down); cv.el.removeEventListener('pointermove', move); cv.el.removeEventListener('pointerup', up); cv.el.removeEventListener('pointercancel', up); };
  },
  key() {}
};

const SPEC = {
  id: 'nurikabe', title: 'Nurikabe', tagline: 'Build islands in a connected sea', cat: 'puzzle', kind: 'solo',
  how: 'Each number is an island that many squares big. The rest is one connected sea with no 2 x 2 pools. 120 levels from 5 x 5 to 10 x 10.',
  colors: ['#2f8c88', '#154240'], players: { min: 1, max: 1 }, modes: [],
  cover() {
    const rows = ['1#3##', '##.#2', '4.#..', '.##2#', '2#.#.'];
    const clue = { '0,0': 1, '0,2': 3, '1,4': 2, '2,0': 4, '3,3': 2, '4,0': 2 };
    let t = '';
    const P = 76, O = 66;
    rows.forEach((row, r) => [...row].forEach((ch, c) => {
      const x = O + c * P, y = O + r * P;
      t += `<rect x="${x}" y="${y}" width="${P}" height="${P}" fill="${ch === '#' ? '#1a1a1a' : '#fff'}" stroke="#d9d4c8" stroke-width="1.5"/>`;
      if (clue[r + ',' + c]) t += `<text x="${x + P / 2}" y="${y + 53}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="42" fill="#1a1a1a">${clue[r + ',' + c]}</text>`;
      else if (ch === '.') t += `<circle cx="${x + P / 2}" cy="${y + P / 2}" r="6" fill="#1a1a1a" opacity=".55"/>`;
    }));
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}<rect x="66" y="66" width="380" height="380" fill="none" stroke="#1a1a1a" stroke-width="5"/></svg>`;
  },
  mount(el, ctx) { return mountShell(el, ctx, GAME); }
};
SPEC.logic = { COUNT, PER, DATA, params, logicSolve, valid, generate, generateLevel, makeLevel, unpack, clueOf, analyze, startState, techsOf, nbrs };
if (typeof document !== 'undefined') Arcade.css(shellCss('nurikabe'));
Arcade.register(SPEC);
})();
