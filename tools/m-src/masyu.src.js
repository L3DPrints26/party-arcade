(function () {
'use strict';
/* ---------------- rules ---------------- */
// Draw one closed loop that visits the middle of squares and never crosses itself. A white circle: the loop goes
// straight through it and turns in the square before or after it (or both). A black circle: the loop turns there and
// goes straight for at least one more square on both sides. A puzzle is { n, c: string, '0' none, '1' white, '2' black }.
// An edge joins two neighboring squares: 0 unknown, 1 line, 2 crossed out.
/*LIB*/
const GEO = {};
function geo(n) {
  if (GEO[n]) return GEO[n];
  const H = n * (n - 1), E = 2 * H, inc = [], ends = new Array(E), nb = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const k = r * n + c;
    inc.push([r ? H + (r - 1) * n + c : -1, r < n - 1 ? H + r * n + c : -1, c ? r * (n - 1) + c - 1 : -1, c < n - 1 ? r * (n - 1) + c : -1]);
    nb.push([r ? k - n : -1, r < n - 1 ? k + n : -1, c ? k - 1 : -1, c < n - 1 ? k + 1 : -1]);
    if (c < n - 1) ends[r * (n - 1) + c] = [k, k + 1];
    if (r < n - 1) ends[H + r * n + c] = [k, k + n];
  }
  return (GEO[n] = { n, H, E, inc, nb, ends });
}
const OPP = [1, 0, 3, 2];
const horiz = d => d >= 2;
function lineDirs(G, s, k) { const o = []; for (let d = 0; d < 4; d++) { const e = G.inc[k][d]; if (e >= 0 && s[e] === 1) o.push(d); } return o; }
const turnsAt = (G, s, k) => { const l = lineDirs(G, s, k); return l.length === 2 && horiz(l[0]) !== horiz(l[1]); };
const straightAt = (G, s, k) => { const l = lineDirs(G, s, k); return l.length === 2 && horiz(l[0]) === horiz(l[1]); };
// is this finished drawing a correct solution? (independent of the deductions)
function valid(pz, s) {
  const n = pz.n, G = geo(n), cir = Array.from(pz.c, Number);
  let cells = 0, start = -1;
  for (let k = 0; k < n * n; k++) { const l = lineDirs(G, s, k).length; if (l !== 0 && l !== 2) return false; if (l) { cells++; if (start < 0) start = k; } }
  if (start < 0) return false;
  // one loop: walk it
  let prev = -1, cur = start, steps = 0;
  do {
    const ns = lineDirs(G, s, cur).map(d => G.nb[cur][d]), next = ns[0] !== prev ? ns[0] : ns[1];
    prev = cur; cur = next; steps++;
    if (steps > cells + 1) return false;
  } while (cur !== start);
  if (steps !== cells) return false;
  for (let k = 0; k < n * n; k++) {
    if (!cir[k]) continue;
    const ds = lineDirs(G, s, k);
    if (ds.length !== 2) return false;
    const a = G.nb[k][ds[0]], b = G.nb[k][ds[1]];
    if (cir[k] === 1) { if (!straightAt(G, s, k)) return false; if (straightAt(G, s, a) && straightAt(G, s, b)) return false; }
    else { if (!turnsAt(G, s, k)) return false; if (!straightAt(G, s, a) || !straightAt(G, s, b)) return false; }
  }
  return true;
}
const BAD = 'bad';
// cells and edges; a deduction is { lvl, text, because: [cells], cells: [cells], set: [[edge, 1|2]] }
function findStep(pz, s, cap) {
  const n = pz.n, G = geo(n), cir = pz.cir || (pz.cir = Array.from(pz.c, Number)), inc = G.inc, nbr = G.nb;
  const avail = e => e >= 0 && s[e] !== 2;
  const cnt = k => { let l = 0, u = 0; for (const e of inc[k]) if (e >= 0) { if (s[e] === 1) l++; else if (s[e] === 0) u++; } return [l, u]; };
  const unkOf = k => inc[k].filter(e => e >= 0 && s[e] === 0);
  // level 1: every square holds zero or two line ends
  for (let k = 0; k < n * n; k++) {
    const [l, u] = cnt(k), on = l > 0 || cir[k] > 0;
    if (l === 2 && u) return { lvl: 1, text: 'This square already has its two lines, so nothing else can touch it.', because: [k], cells: [k], set: unkOf(k).map(e => [e, 2]) };
    if (on && l + u === 2 && u) return { lvl: 1, text: cir[k] ? 'Only two ways out of this circle are left, so the loop uses both.' : 'Only two ways out of this square are left, so the loop uses both.', because: [k], cells: [k], set: unkOf(k).map(e => [e, 1]) };
    if (!on && l === 0 && u === 1) return { lvl: 1, text: 'The loop cannot end here, so this stretch is closed off.', because: [k], cells: [k], set: [[unkOf(k)[0], 2]] };
  }
  if (cap < 2) return null;
  // level 2: circles
  for (let k = 0; k < n * n; k++) {
    const q = cir[k]; if (!q) continue;
    const I = inc[k], [u, d, lf, rt] = I;
    const put = (text, set, extra) => ({ lvl: 2, text, because: [k].concat(extra || []), cells: [k], set });
    if (q === 2) {
      for (const [a, b, name, other] of [[lf, rt, 'left', 'right'], [u, d, 'up', 'down']]) {
        if (!avail(a) && b >= 0 && s[b] === 0) return put('A black circle must turn, and the loop cannot go ' + name + ' from here. So it goes ' + other + '.', [[b, 1]]);
        if (!avail(b) && a >= 0 && s[a] === 0) return put('A black circle must turn, and the loop cannot go ' + other + ' from here. So it goes ' + name + '.', [[a, 1]]);
        if (a >= 0 && b >= 0 && s[a] === 1 && s[b] === 0) return put('A black circle turns, so it cannot go both ' + name + ' and ' + other + '.', [[b, 2]]);
        if (a >= 0 && b >= 0 && s[b] === 1 && s[a] === 0) return put('A black circle turns, so it cannot go both ' + name + ' and ' + other + '.', [[a, 2]]);
      }
      for (let dir = 0; dir < 4; dir++) {
        const e = I[dir]; if (e < 0 || s[e] === 2) continue;
        const N = nbr[k][dir], cont = inc[N][dir], perp = inc[N].filter((x, i) => horiz(i) !== horiz(dir) && x >= 0);
        if (s[e] === 1) {
          if (cont >= 0 && s[cont] === 0) return put('A black circle goes straight for two squares on each side, so the line keeps going here.', [[cont, 1]], [N]);
          const p = perp.filter(x => s[x] === 0); if (p.length) return put('The square next to a black circle has to go straight on, so nothing turns off here.', p.map(x => [x, 2]), [N]);
        } else if (cont < 0 || s[cont] === 2 || cir[N] === 2 || perp.some(x => s[x] === 1)) {
          return put('This line would make the next square turn, but a black circle needs two straight squares on each side.', [[e, 2]], [N]);
        }
      }
    } else {
      const hOK = avail(lf) && avail(rt), vOK = avail(u) && avail(d);
      const unk = x => x >= 0 && s[x] === 0;
      if (!hOK && vOK && [u, d, lf, rt].some(x => unk(x))) { const set = [[u, 1], [d, 1], [lf, 2], [rt, 2]].filter(([x]) => unk(x)); if (set.length) return put('A white circle goes straight, and it cannot run sideways here. So it runs up and down.', set); }
      if (!vOK && hOK && [u, d, lf, rt].some(x => unk(x))) { const set = [[lf, 1], [rt, 1], [u, 2], [d, 2]].filter(([x]) => unk(x)); if (set.length) return put('A white circle goes straight, and it cannot run up or down here. So it runs left and right.', set); }
      if ((lf >= 0 && s[lf] === 1) || (rt >= 0 && s[rt] === 1)) { const set = [[lf, 1], [rt, 1], [u, 2], [d, 2]].filter(([x]) => unk(x)); if (set.length) return put('A white circle goes straight through, so a line on one side means a line on the other.', set); }
      if ((u >= 0 && s[u] === 1) || (d >= 0 && s[d] === 1)) { const set = [[u, 1], [d, 1], [lf, 2], [rt, 2]].filter(([x]) => unk(x)); if (set.length) return put('A white circle goes straight through, so a line on one side means a line on the other.', set); }
      for (const [a, b, dirA, dirB] of [[lf, rt, 2, 3], [u, d, 0, 1]]) {
        if (a >= 0 && b >= 0 && s[a] === 1 && s[b] === 1) {
          const A = nbr[k][dirA], B = nbr[k][dirB], ca = inc[A][dirA], cb = inc[B][dirB];
          if (ca >= 0 && s[ca] === 1 && cb >= 0 && s[cb] === 0) return put('A white circle needs a turn in the square before or after it. One side goes straight, so the other must turn.', [[cb, 2]], [A, B]);
          if (cb >= 0 && s[cb] === 1 && ca >= 0 && s[ca] === 0) return put('A white circle needs a turn in the square before or after it. One side goes straight, so the other must turn.', [[ca, 2]], [A, B]);
        }
      }
    }
  }
  if (cap < 3) return null;
  // level 3: a line that would close the loop too soon
  const par = Array.from({ length: n * n }, (_, i) => i), find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  let lines = 0;
  for (let e = 0; e < G.E; e++) if (s[e] === 1) { const [a, b] = G.ends[e]; par[find(a)] = find(b); lines++; }
  if (lines) {
    const roots = new Set(); for (let k = 0; k < n * n; k++) if (cnt(k)[0]) roots.add(find(k));
    for (let e = 0; e < G.E; e++) {
      if (s[e] !== 0) continue;
      const [a, b] = G.ends[e];
      if (find(a) !== find(b) || !cnt(a)[0] || !cnt(b)[0]) continue;
      const r = find(a);
      let all = roots.size === 1; for (let k = 0; k < n * n && all; k++) if (cir[k] && find(k) !== r) all = false;
      if (!all) return { lvl: 3, text: 'This line would close the loop while other parts and circles are still outside it. So it stays empty.', because: [a, b], cells: [a, b], set: [[e, 2]] };
    }
  }
  return null;
}
function broken(pz, s) {
  const n = pz.n, G = geo(n), cir = pz.cir || (pz.cir = Array.from(pz.c, Number)), inc = G.inc, nbr = G.nb;
  const avail = e => e >= 0 && s[e] !== 2, on = (e) => e >= 0 && s[e] === 1;
  for (let k = 0; k < n * n; k++) {
    let l = 0, u = 0; for (const e of inc[k]) if (e >= 0) { if (s[e] === 1) l++; else if (s[e] === 0) u++; }
    if (l > 2 || ((l || cir[k]) && l + u < 2)) return true;
    const [up, dn, lf, rt] = inc[k];
    if (cir[k] === 2) {
      if (!(avail(lf) || avail(rt)) || !(avail(up) || avail(dn)) || (on(lf) && on(rt)) || (on(up) && on(dn))) return true;
      for (let dir = 0; dir < 4; dir++) if (on(inc[k][dir])) {
        const N = nbr[k][dir], cont = inc[N][dir];
        if (cont < 0 || s[cont] === 2 || cir[N] === 2) return true;
        for (let i = 0; i < 4; i++) if (horiz(i) !== horiz(dir) && on(inc[N][i])) return true;
      }
    } else if (cir[k] === 1) {
      if ((on(lf) || on(rt)) && (on(up) || on(dn))) return true;
      if (!((avail(lf) && avail(rt)) || (avail(up) && avail(dn)))) return true;
      for (const [a, b, da, db] of [[lf, rt, 2, 3], [up, dn, 0, 1]]) if (on(a) && on(b)) { const A = nbr[k][da], B = nbr[k][db]; if (on(inc[A][da]) && on(inc[B][db])) return true; }
    }
  }
  // a closed loop must be the whole drawing
  const par = Array.from({ length: n * n }, (_, i) => i), find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  let closed = -1, lines = 0;
  for (let e = 0; e < G.E; e++) if (s[e] === 1) { const [a, b] = G.ends[e]; const ra = find(a), rb = find(b); if (ra === rb) closed = ra; else par[ra] = rb; lines++; }
  if (closed >= 0) {
    const r = find(closed);
    for (let e = 0; e < G.E; e++) if (s[e] === 1 && find(G.ends[e][0]) !== find(r)) return true;
    for (let k = 0; k < n * n; k++) if (cir[k] && find(k) !== find(r)) return true;
  }
  return false;
}
function propagate(pz, s, cap) {
  for (let guard = 0; guard < 2000; guard++) {
    if (broken(pz, s)) return false;
    const d = findStep(pz, s, cap);
    if (!d) return true;
    for (const [e, v] of d.set) s[e] = v;
  }
  return true;
}
// logic only: the deductions above plus "suppose this edge, and see the rules break"
function logicSolve(pz, cap, s0, onStep) {
  const G = geo(pz.n), s = s0 ? Int8Array.from(s0) : new Int8Array(G.E);
  let score = 0, topL = 1;
  for (let guard = 0; guard < 2000; guard++) {
    if (broken(pz, s)) return { ok: false, s };
    let d = findStep(pz, s, Math.min(cap, 3));
    if (!d && cap >= 4) {
      // unknown edges next to loose ends first, they break fastest
      const order = []; for (let e = 0; e < G.E; e++) if (s[e] === 0) order.push(e);
      for (const e of order) {
        for (const v of [1, 2]) {
          const t = Int8Array.from(s); t[e] = v;
          if (!propagate(pz, t, 3)) { d = { lvl: 4, text: 'Suppose this edge ' + (v === 1 ? 'is a line' : 'is empty') + '. A few steps later the rules break. So it is ' + (v === 1 ? 'empty' : 'a line') + '.', because: [], cells: [], set: [[e, 3 - v]] }; break; }
        }
        if (d) break;
      }
    }
    if (!d) return { ok: false, s, score, top: topL };
    for (const [e, v] of d.set) s[e] = v;
    score += WEIGHT[d.lvl]; topL = Math.max(topL, d.lvl);
    if (onStep) onStep(d);
    let done = true; for (let e = 0; e < s.length; e++) if (s[e] === 0) { done = false; break; }
    if (done) return { ok: valid(pz, s), s, score, top: topL };
  }
  return { ok: false, s };
}
// up to `max` solutions (search with the simple deductions between guesses)
function solutions(pz, max) {
  const G = geo(pz.n), out = [];
  const go = s => {
    if (!propagate(pz, s, 3)) return false;
    let pick = -1;
    for (let k = 0; k < pz.n * pz.n && pick < 0; k++) { const ds = lineDirs(G, s, k); if (ds.length === 1) for (const e of G.inc[k]) if (e >= 0 && s[e] === 0) { pick = e; break; } }
    if (pick < 0) for (let e = 0; e < G.E; e++) if (s[e] === 0) { pick = e; break; }
    if (pick < 0) { if (valid(pz, s)) out.push(Int8Array.from(s)); return out.length >= max; }
    for (const v of [1, 2]) { const t = Int8Array.from(s); t[pick] = v; if (go(t)) return true; }
    return false;
  };
  go(new Int8Array(G.E));
  return out;
}
// a random loop: the edge of a blob of faces (R holds one flag per face of the (n-1) x (n-1) grid)
const atF = (n, R, r, c) => r >= 0 && c >= 0 && r < n - 1 && c < n - 1 && R[r * (n - 1) + c];
function shapeOk(n, R) {
  const F = n - 1, at = (r, c) => atF(n, R, r, c);
  for (let r = 1; r < n - 1; r++) for (let c = 1; c < n - 1; c++) {
    const a = at(r - 1, c - 1), b = at(r - 1, c), cc = at(r, c - 1), d = at(r, c);
    if ((a && d && !b && !cc) || (b && cc && !a && !d)) return false;
  }
  const seen = new Uint8Array((F + 2) * (F + 2)), st = [0]; seen[0] = 1;
  while (st.length) { const p = st.pop(), r = (p / (F + 2)) | 0, c = p % (F + 2); for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = r + dr, b = c + dc; if (a < 0 || b < 0 || a > F + 1 || b > F + 1 || seen[a * (F + 2) + b] || at(a - 1, b - 1)) continue; seen[a * (F + 2) + b] = 1; st.push(a * (F + 2) + b); } }
  for (let r = 0; r < F; r++) for (let c = 0; c < F; c++) if (!R[r * F + c] && !seen[(r + 1) * (F + 2) + c + 1]) return false;
  return true;
}
function loopOf(n, R) {
  const G = geo(n), s = new Int8Array(G.E), at = (r, c) => atF(n, R, r, c);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (c < n - 1 && !!at(r - 1, c) !== !!at(r, c)) s[r * (n - 1) + c] = 1;
    if (r < n - 1 && !!at(r, c - 1) !== !!at(r, c)) s[G.H + r * n + c] = 1;
  }
  return s;
}
function randomFaces(n, rnd, frac, thick) {
  const F = n - 1, R = new Uint8Array(F * F), want = Math.round(F * F * frac);
  R[((rnd() * F) | 0) * F + ((rnd() * F) | 0)] = 1; let count = 1;
  for (let guard = 0; guard < 600 && count < want; guard++) {
    const cand = [], loose = rnd() < thick;
    for (let r = 0; r < F; r++) for (let c = 0; c < F; c++) { if (R[r * F + c]) continue; const m = (atF(n, R, r - 1, c) ? 1 : 0) + (atF(n, R, r + 1, c) ? 1 : 0) + (atF(n, R, r, c - 1) ? 1 : 0) + (atF(n, R, r, c + 1) ? 1 : 0); if (m === 1 || (loose && m > 1)) cand.push(r * F + c); }
    if (!cand.length) break;
    const k = cand[(rnd() * cand.length) | 0];
    R[k] = 1;
    if (shapeOk(n, R)) count++; else R[k] = 0;
  }
  return R;
}
// every circle a loop can carry
function circlesOf(n, loop) {
  const G = geo(n), cir = new Array(n * n).fill(0);
  for (let k = 0; k < n * n; k++) {
    const ds = lineDirs(G, loop, k); if (ds.length !== 2) continue;
    const a = G.nb[k][ds[0]], b = G.nb[k][ds[1]];
    if (straightAt(G, loop, k) && !(straightAt(G, loop, a) && straightAt(G, loop, b))) cir[k] = 1;
    else if (turnsAt(G, loop, k) && straightAt(G, loop, a) && straightAt(G, loop, b)) cir[k] = 2;
  }
  return cir;
}
function generate(seed, par) {
  const rnd = rngFrom(seed), n = par.n, G = geo(n), F = n - 1, t0 = Date.now();
  for (let tries = 0; tries < 30 && Date.now() - t0 < 50000; tries++) {
    let R = randomFaces(n, rnd, par.frac, par.thick), loop = loopOf(n, R), cir = circlesOf(n, loop);
    const score = (loop, cir) => solutions({ n, c: cir.join('') }, 6).length;
    let cnt = score(loop, cir);
    // reshape the blob until the loop and its circles have one answer
    for (let it = 0; it < 160 && cnt > 1 && Date.now() - t0 < 50000; it++) {
      const k = (rnd() * F * F) | 0, R2 = R.slice();
      R2[k] ^= 1;
      if (!R2.some(x => x) || !shapeOk(n, R2)) continue;
      const l2 = loopOf(n, R2), c2 = circlesOf(n, l2), n2 = score(l2, c2);
      let len = 0; for (let e = 0; e < G.E; e++) len += l2[e];
      if (len >= par.minLen && n2 <= cnt) { R = R2; loop = l2; cir = c2; cnt = n2; }
    }
    let len = 0; for (let e = 0; e < G.E; e++) len += loop[e];
    const mk = () => ({ n, c: cir.join('') });
    if (cnt !== 1 || len < par.minLen || cir.filter(x => x).length < par.minCircles) continue;
    if (!logicSolve(mk(), par.cap).ok) continue;
    let left = cir.filter(x => x).length;
    const keepMin = Math.round(left * par.keep);
    for (const k of shuffle(cir.map((x, i) => x ? i : -1).filter(i => i >= 0), rnd)) {
      if (left <= keepMin) break;
      const was = cir[k]; cir[k] = 0;
      if (solutions(mk(), 2).length === 1 && logicSolve(mk(), par.cap).ok) left--; else cir[k] = was;
    }
    const pz = mk(), lg = logicSolve(pz, par.cap);
    if (lg.ok && lg.s.every((v, e) => (v === 1) === (loop[e] === 1)) && lg.top >= par.minTop) return { pz, score: lg.score, top: lg.top, left };
  }
  return null;
}

/* ---------------- levels ---------------- */
const PER = 20, PACKS = ['5 x 5', '6 x 6', '7 x 7', '8 x 8', '8 x 8 tricky', '8 x 8 hard'];
const PARAMS = [
  { n: 5, frac: .62, thick: .05, minLen: 12, minCircles: 4, keep: .5, cap: 2, minTop: 1 },
  { n: 6, frac: .6, thick: .05, minLen: 16, minCircles: 5, keep: .4, cap: 3, minTop: 1 },
  { n: 7, frac: .6, thick: .05, minLen: 22, minCircles: 7, keep: .1, cap: 3, minTop: 1 },
  { n: 8, frac: .6, thick: .05, minLen: 28, minCircles: 8, keep: .1, cap: 4, minTop: 2 },
  { n: 8, frac: .6, thick: .05, minLen: 32, minCircles: 9, keep: .1, cap: 4, minTop: 3 },
  { n: 8, frac: .6, thick: .05, minLen: 34, minCircles: 10, keep: .1, cap: 4, minTop: 3 }
];
const params = level => PARAMS[Math.floor((level - 1) / PER)];
const generateLevel = (level, salt) => { const r = generate(level * 3581 + 17 + (salt | 0) * 90001, params(level)); return { n: r.pz.n, c: r.pz.c, t: r.score }; };
const unpack = d => ({ n: d.n, c: d.c, tier: d.t });
/*DATA*/
const COUNT = DATA.length || PER * PACKS.length;
const makeLevel = level => unpack(DATA[level - 1] || generateLevel(level));

/*SHELL*/
/* ---------------- play ---------------- */
const solutionOf = pz => { const r = logicSolve(pz, 4); return r.s; };
const GAME = {
  id: 'masyu', title: 'Masyu', count: COUNT, per: PER, packs: PACKS,
  how: ['Draw one loop through the squares. It never crosses or branches.', 'White circle: the loop goes straight through, and turns just before or after it. Black circle: the loop turns on it, then goes straight on both sides.', 'Drag from square to square to draw. Tap between two squares to mark an X.'],
  make: makeLevel,
  fresh: pz => ({ e: Array.from(new Int8Array(geo(pz.n).E)) }),
  solved: (pz, st) => valid(pz, st.e),
  stats: (pz, st) => [['Lines', st.e.filter(x => x === 1).length]],
  start(S) { S.ui = { drag: null, hi: null }; },
  hint(pz, st) {
    const G = geo(pz.n), sol = solutionOf(pz);
    const wrong = st.e.findIndex((x, e) => x && x !== sol[e]);
    if (wrong >= 0) return { text: st.e[wrong] === 1 ? 'This line is not part of the loop. Undo it or drag over it to erase.' : 'This X is wrong. The loop passes here.', cells: [], edges: [wrong], because: [] };
    const s = Int8Array.from(st.e), cl = pz.cir || (pz.cir = Array.from(pz.c, Number));
    let d = findStep(pz, s, 3);
    if (!d) {
      outer: for (let e = 0; e < G.E; e++) if (s[e] === 0) for (const v of [1, 2]) { const t = Int8Array.from(s); t[e] = v; if (!propagate(pz, t, 3)) { d = { text: 'Suppose this edge ' + (v === 1 ? 'is a line' : 'is empty') + '. A few steps later the rules break. So it is ' + (v === 1 ? 'empty' : 'a line') + '.', because: [], cells: [], set: [[e, 3 - v]] }; break outer; } }
    }
    if (!d) { const e = st.e.findIndex(x => !x); return e < 0 ? null : { text: 'Try ' + (sol[e] === 1 ? 'a line' : 'an X') + ' here.', cells: [], edges: [e], because: [] }; }
    return { text: d.text, cells: [], edges: d.set.map(x => x[0]), mark: d.set[0][1], because: d.because };
  },
  draw(g, w, h, S) {
    const { pz, st } = S, n = pz.n, col = S.col, G = geo(n), cir = Array.from(pz.c, Number), now = performance.now();
    const s = Math.floor(Math.min((w - 10) / n, (h - 10) / n, 58)), size = s * n, x0 = Math.round((w - size) / 2), y0 = Math.round((h - size) / 2);
    S.geo = { x0, y0, s, size, n };
    const cx = k => x0 + (k % n + .5) * s, cy = k => y0 + (((k / n) | 0) + .5) * s;
    g.fillStyle = '#fff'; g.fillRect(x0, y0, size, size);
    g.fillStyle = 'rgba(26,26,26,.16)';
    for (let i = 1; i < n; i++) { g.fillRect(x0 + i * s, y0, 1, size); g.fillRect(x0, y0 + i * s, size, 1); }
    g.strokeStyle = col.ink; g.lineWidth = 2.5; g.strokeRect(x0, y0, size, size);
    const hs = S.hint ? new Set(S.hint.because) : new Set();
    // squares with a bad degree
    const deg = new Array(n * n).fill(0);
    for (let e = 0; e < G.E; e++) if (st.e[e] === 1) { deg[G.ends[e][0]]++; deg[G.ends[e][1]]++; }
    for (let k = 0; k < n * n; k++) {
      if (hs.has(k)) { g.fillStyle = 'rgba(227,178,60,.35)'; g.fillRect(x0 + (k % n) * s + 1, y0 + ((k / n) | 0) * s + 1, s - 1, s - 1); }
      if (deg[k] > 2) { g.fillStyle = 'rgba(196,80,62,.22)'; g.fillRect(x0 + (k % n) * s + 1, y0 + ((k / n) | 0) * s + 1, s - 1, s - 1); }
      if (!cir[k]) { g.fillStyle = 'rgba(26,26,26,.22)'; g.beginPath(); g.arc(cx(k), cy(k), 1.6, 0, 7); g.fill(); }
    }
    // lines
    const done = S.done, p = done ? Math.min(1, (now - S.doneT) / 600) : 0;
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (let e = 0; e < G.E; e++) {
      const [a, b] = G.ends[e];
      if (st.e[e] === 1) {
        g.strokeStyle = deg[a] > 2 || deg[b] > 2 ? col.red : done ? '#2a4f7c' : col.ink; g.lineWidth = Math.max(3, s * .13);
        g.beginPath(); g.moveTo(cx(a), cy(a)); g.lineTo(cx(b), cy(b)); g.stroke();
      } else if (st.e[e] === 2) {
        const mx = (cx(a) + cx(b)) / 2, my = (cy(a) + cy(b)) / 2, q = s * .09;
        g.strokeStyle = 'rgba(26,26,26,.5)'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(mx - q, my - q); g.lineTo(mx + q, my + q); g.moveTo(mx + q, my - q); g.lineTo(mx - q, my + q); g.stroke();
      }
    }
    // circles sit on top
    for (let k = 0; k < n * n; k++) {
      if (!cir[k]) continue;
      g.beginPath(); g.arc(cx(k), cy(k), s * .27, 0, 7);
      g.fillStyle = cir[k] === 2 ? col.ink : '#fff'; g.fill(); g.strokeStyle = col.ink; g.lineWidth = 2.2; g.stroke();
    }
    if (S.hint) for (const e of S.hint.edges || []) {
      const [a, b] = G.ends[e];
      g.lineWidth = Math.max(8, s * .26); g.strokeStyle = 'rgba(227,178,60,.55)'; g.beginPath(); g.moveTo(cx(a), cy(a)); g.lineTo(cx(b), cy(b)); g.stroke();
      const mx = (cx(a) + cx(b)) / 2, my = (cy(a) + cy(b)) / 2;
      g.strokeStyle = col.ink; g.fillStyle = col.ink;
      if (S.hint.mark === 2 || (S.hint.mark == null && st.e[e] === 1)) { const q = s * .12; g.lineWidth = 3; g.beginPath(); g.moveTo(mx - q, my - q); g.lineTo(mx + q, my + q); g.moveTo(mx + q, my - q); g.lineTo(mx - q, my + q); g.stroke(); }
      else { g.lineWidth = Math.max(3, s * .13); g.beginPath(); g.moveTo(cx(a), cy(a)); g.lineTo(cx(b), cy(b)); g.stroke(); }
    }
    if (done && p < 1) S.kick();
  },
  bind(cv, S) {
    const where = e => {
      const q = cv.point(e), { x0, y0, s } = S.geo, n = S.pz.n, fx = (q.x - x0) / s, fy = (q.y - y0) / s;
      if (fx < 0 || fy < 0 || fx >= n || fy >= n) return null;
      const c = Math.floor(fx), r = Math.floor(fy), k = r * n + c, G = geo(n);
      // the edge midpoint nearest the press, if the press is close to one
      let edge = -1, best = .34;
      for (let d = 0; d < 4; d++) {
        const ed = G.inc[k][d]; if (ed < 0) continue;
        const [a, b] = G.ends[ed], mx = ((a % n) + (b % n)) / 2 + .5, my = (((a / n) | 0) + ((b / n) | 0)) / 2 + .5, dist = Math.hypot(fx - mx, fy - my);
        if (dist < best) { best = dist; edge = ed; }
      }
      return { k, edge };
    };
    const joinEdge = (G, a, b) => G.inc[a].find((e, d) => e >= 0 && G.nb[a][d] === b);
    const down = e => {
      if (S.done || !S.pz) return;
      const w = where(e); if (!w) return;
      e.preventDefault(); cv.el.setPointerCapture(e.pointerId);
      S.ui.drag = { id: e.pointerId, last: w.k, edge: w.edge, mode: 0, moved: false, snapped: false };
    };
    const move = ev => {
      const d = S.ui.drag; if (!d || ev.pointerId !== d.id) return;
      const w = where(ev); if (!w || w.k === d.last) return;
      const n = S.pz.n, G = geo(n);
      // step through any squares skipped by a fast drag along a row or column
      let from = d.last; const to = w.k, fr = (from / n) | 0, fc = from % n, tr = (to / n) | 0, tc = to % n;
      if (fr !== tr && fc !== tc) { d.last = to; return; }
      const stepK = fr === tr ? (tc > fc ? 1 : -1) : (tr > fr ? n : -n);
      while (from !== to) {
        const nx = from + stepK, ed = joinEdge(G, from, nx);
        if (ed != null) {
          if (!d.snapped) { S.snap(); d.snapped = true; S.hint = null; }
          if (!d.mode) d.mode = S.st.e[ed] === 1 ? 2 : 1;
          const want = d.mode === 1 ? 1 : 0;
          if (S.st.e[ed] !== want) { S.st.e[ed] = want; S.pop(ed); S.sfx(want ? 'place' : 'tick'); }
        }
        from = nx;
      }
      d.last = to; d.moved = true; S.kick();
    };
    const up = ev => {
      const d = S.ui.drag; if (!d || ev.pointerId !== d.id) return;
      S.ui.drag = null;
      if (!d.moved && d.edge >= 0 && !d.snapped) { S.snap(); S.st.e[d.edge] = (S.st.e[d.edge] + 1) % 3; S.pop(d.edge); S.sfx('tick'); d.snapped = true; }
      if (d.snapped) S.changed();
    };
    cv.el.addEventListener('pointerdown', down); cv.el.addEventListener('pointermove', move); cv.el.addEventListener('pointerup', up); cv.el.addEventListener('pointercancel', up);
    return () => { cv.el.removeEventListener('pointerdown', down); cv.el.removeEventListener('pointermove', move); cv.el.removeEventListener('pointerup', up); cv.el.removeEventListener('pointercancel', up); };
  },
  key() {}
};

const SPEC = {
  id: 'masyu', title: 'Masyu', tagline: 'One loop through every pearl', cat: 'puzzle', kind: 'solo',
  how: 'Draw a single loop. It turns on black circles and runs straight through white ones. 120 levels from 5 x 5 to 8 x 8.',
  colors: ['#76589e', '#352448'], players: { min: 1, max: 1 }, modes: [],
  cover() {
    const P = 76, O = 66;
    // a loop through a 5 x 5 board
    const path = [[0, 1], [0, 3], [2, 3], [2, 4], [4, 4], [4, 1], [3, 1], [3, 0], [1, 0], [1, 1], [0, 1]];
    const P2 = path.map(([r, c]) => `${O + c * P + P / 2},${O + r * P + P / 2}`).join(' ');
    let t = '';
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) t += `<rect x="${O + c * P}" y="${O + r * P}" width="${P}" height="${P}" fill="#fff" stroke="#d9d4c8" stroke-width="1.5"/>`;
    t += `<polyline points="${P2}" fill="none" stroke="#1a1a1a" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"/>`;
    const circ = (r, c, black) => `<circle cx="${O + c * P + P / 2}" cy="${O + r * P + P / 2}" r="21" fill="${black ? '#1a1a1a' : '#fff'}" stroke="#1a1a1a" stroke-width="4"/>`;
    t += circ(0, 3, 1) + circ(4, 4, 1) + circ(0, 2, 0) + circ(4, 2, 0) + circ(2, 0, 0) + circ(3, 4, 0);
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}<rect x="66" y="66" width="380" height="380" fill="none" stroke="#1a1a1a" stroke-width="5"/></svg>`;
  },
  mount(el, ctx) { return mountShell(el, ctx, GAME); }
};
SPEC.logic = { COUNT, PER, DATA, params, solutions, logicSolve, valid, generate, generateLevel, makeLevel, unpack, geo, findStep, broken, propagate, lineDirs };
if (typeof document !== 'undefined') Arcade.css(shellCss('masyu'));
Arcade.register(SPEC);
})();
