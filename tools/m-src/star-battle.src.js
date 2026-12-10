(function () {
'use strict';
/* ---------------- rules ---------------- */
// Put stars in the grid so every row, every column and every colored region holds exactly k stars (1 or 2).
// Stars never touch, not even at a corner. A puzzle is { n, k, r: string, one letter per square naming its region }.
/*LIB*/
const nb4 = (n, k) => { const r = (k / n) | 0, c = k % n, o = []; if (r) o.push(k - n); if (r < n - 1) o.push(k + n); if (c) o.push(k - 1); if (c < n - 1) o.push(k + 1); return o; };
const nb8 = (n, k) => { const r = (k / n) | 0, c = k % n, o = []; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if ((dr || dc) && r + dr >= 0 && r + dr < n && c + dc >= 0 && c + dc < n) o.push((r + dr) * n + c + dc); } return o; };
const regOf = pz => Array.from(pz.r, ch => ch.charCodeAt(0) - 97);
const CACHE = new Map();
function ctxOf(pz) {
  const key = pz.n + ',' + pz.k + pz.r;
  let c = CACHE.get(key);
  if (c) return c;
  const n = pz.n, reg = regOf(pz), units = [], nbr = [];
  for (let i = 0; i < n; i++) units.push({ kind: 'row', name: 'row ' + (i + 1), cells: Array.from({ length: n }, (_, j) => i * n + j) });
  for (let i = 0; i < n; i++) units.push({ kind: 'column', name: 'column ' + (i + 1), cells: Array.from({ length: n }, (_, j) => j * n + i) });
  for (let g = 0; g < n; g++) units.push({ kind: 'region', name: 'this color', cells: reg.map((x, k) => x === g ? k : -1).filter(k => k >= 0) });
  for (let k = 0; k < n * n; k++) nbr.push(nb8(n, k));
  c = { n, k: pz.k, reg, units, nbr, rows: units.slice(0, n), cols: units.slice(n, 2 * n), regs: units.slice(2 * n) };
  CACHE.set(key, c); return c;
}
const stat = (u, s) => { let st = 0, un = []; for (const x of u.cells) { if (s[x] === 2) st++; else if (s[x] === 0) un.push(x); } return { st, un }; };
function settleStars(c, s) {
  for (let k = 0; k < s.length; k++) if (s[k] === 2) for (const j of c.nbr[k]) { if (s[j] === 2) return false; s[j] = 1; }
  return true;
}
function bad(c, s) {
  for (let k = 0; k < s.length; k++) if (s[k] === 2) for (const j of c.nbr[k]) if (s[j] === 2) return true;
  for (const u of c.units) { const { st, un } = stat(u, s); if (st > c.k || st + un.length < c.k) return true; }
  return false;
}
function subsets(arr, size, fn) {
  const pick = [];
  const go = from => {
    if (pick.length === size) return fn(pick);
    for (let i = from; i < arr.length; i++) { pick.push(arr[i]); const r = go(i + 1); pick.pop(); if (r) return r; }
    return null;
  };
  return go(0);
}
// one deduction with no guessing: levels 1 to 4
function counting(c, s, cap) {
  const { n, k } = c;
  for (const u of c.units) {
    const { st, un } = stat(u, s), need = k - st;
    if (need === 0 && un.length) return { lvl: 1, text: 'This ' + u.kind + ' already has its ' + (k === 1 ? 'star' : k + ' stars') + ', so the other squares in it are empty.', because: u.cells.filter(x => s[x] === 2), cells: un, set: un.map(x => [x, 1]) };
    if (need > 0 && un.length === need) return { lvl: 1, text: u.kind === 'region' ? 'This color has only ' + (need === 1 ? 'one square' : need + ' squares') + ' left, and it needs ' + (need === 1 ? 'a star' : need + ' stars') + '.' : 'Only ' + (need === 1 ? 'one square' : need + ' squares') + ' left in this ' + u.kind + ', and it needs ' + (need === 1 ? 'a star' : need + ' stars') + '.', because: [], cells: un, set: un.map(x => [x, 2]) };
  }
  const info = c.units.map(u => { const { st, un } = stat(u, s); return { u, need: k - st, un }; });
  const regs = info.slice(2 * n).filter(x => x.need > 0), rows = info.slice(0, n).filter(x => x.need > 0), cols = info.slice(n, 2 * n).filter(x => x.need > 0);
  const pairs = [[regs, info.slice(0, n), 'color', 'row'], [regs, info.slice(n, 2 * n), 'color', 'column'], [rows, info.slice(2 * n), 'row', 'color'], [cols, info.slice(2 * n), 'column', 'color']];
  for (let m = 1; m <= 3; m++) {
    const lvl = m + 1;
    if (lvl > cap) break;
    for (const [from, to, fn, tn] of pairs) {
      if (from.length <= m) continue;
      const found = subsets(from, m, pick => {
        const inside = new Set(); for (const g of pick) for (const x of g.un) inside.add(x);
        const T = to.filter(t => t.un.some(x => inside.has(x)));
        const needS = pick.reduce((a, g) => a + g.need, 0), needT = T.reduce((a, t) => a + t.need, 0);
        if (needT !== needS || T.length > needS) return null;
        const remove = []; for (const t of T) for (const x of t.un) if (!inside.has(x)) remove.push(x);
        if (!remove.length) return null;
        const text = m === 1 ? 'The stars of this ' + fn + ' all sit in ' + (T.length === 1 ? 'one ' + tn : T.length + ' ' + tn + 's') + ' that it fills, so the rest of ' + (T.length === 1 ? 'that ' + tn : 'those ' + tn + 's') + ' is empty.'
          : 'These ' + m + ' ' + fn + 's hold all the stars of ' + (T.length === 1 ? 'one ' + tn : T.length + ' ' + tn + 's') + ', so the other squares there are empty.';
        return { lvl, text, because: [...inside], cells: [...new Set(remove)], set: [...new Set(remove)].map(x => [x, 1]) };
      });
      if (found) return found;
    }
  }
  return null;
}
function prop(c, s, cap) {
  for (let guard = 0; guard < 400; guard++) {
    if (!settleStars(c, s) || bad(c, s)) return false;
    const d = counting(c, s, cap);
    if (!d) return true;
    for (const [x, v] of d.set) s[x] = v;
  }
  return true;
}
function findStep(pz, s, cap) {
  const c = ctxOf(pz), n = c.n;
  const t = Int8Array.from(s); settleStars(c, t);
  const d = counting(c, t, Math.min(cap, 4));
  if (d) return d;
  if (cap < 5) return null;
  // trial: place a star (or leave it empty) and follow the simple steps until something breaks
  for (const [lvl, tc] of [[5, 1], [6, 3]]) {
    if (lvl > cap) break;
    for (let x = 0; x < n * n; x++) {
      if (t[x] !== 0) continue;
      for (const v of [2, 1]) {
        const u = Int8Array.from(t); u[x] = v;
        if (!prop(c, u, tc)) return { lvl, text: 'Put a star here and the rules break a few steps later. So this square is ' + (v === 2 ? 'empty' : 'a star') + '.', because: [], cells: [x], set: [[x, 3 - v]] };
      }
    }
  }
  return null;
}
function logicSolve(pz, cap, s0, onStep) {
  const c = ctxOf(pz), s = s0 ? Int8Array.from(s0) : new Int8Array(c.n * c.n);
  let score = 0, topL = 1;
  for (let guard = 0; guard < 500; guard++) {
    if (!settleStars(c, s) || bad(c, s)) return { ok: false, s };
    if (s.every(x => x)) return { ok: true, s, score, top: topL };
    const d = findStep(pz, s, cap || 6);
    if (!d) return { ok: false, s, score, top: topL };
    for (const [x, v] of d.set) s[x] = v;
    score += WEIGHT[Math.min(7, d.lvl)]; topL = Math.max(topL, d.lvl);
    if (onStep) onStep(d);
  }
  return { ok: false, s };
}
// row by row search, up to `max` solutions (each a sorted list of star squares)
function solutions(pz, max) {
  const n = pz.n, k = pz.k, reg = regOf(pz), out = [];
  const colN = new Array(n).fill(0), regN = new Array(n).fill(0), pick = [];
  const rowSets = [];
  const gen = (from, left, cur, res) => { if (!left) { res.push(cur.slice()); return; } for (let c = from; c < n; c++) { cur.push(c); gen(c + 2, left - 1, cur, res); cur.pop(); } };
  gen(0, k, [], rowSets);
  const go = (r, prev) => {
    if (r === n) { out.push(pick.slice()); return out.length >= max; }
    for (const cs of rowSets) {
      let ok = true;
      for (const c of cs) { if (colN[c] >= k || regN[reg[r * n + c]] >= k) { ok = false; break; } for (const p of prev) if (Math.abs(p - c) < 2) { ok = false; break; } if (!ok) break; }
      if (ok) { const seenR = {}; for (const c of cs) { const g = reg[r * n + c]; seenR[g] = (seenR[g] || 0) + 1; if (regN[g] + seenR[g] > k) ok = false; } }
      if (!ok) continue;
      for (const c of cs) { colN[c]++; regN[reg[r * n + c]]++; pick.push(r * n + c); }
      // columns that can no longer reach k stars
      let feas = true; for (let c = 0; c < n && feas; c++) if (colN[c] + (n - 1 - r) < k) feas = false;
      if (feas && go(r + 1, cs)) return true;
      for (const c of cs) { colN[c]--; regN[reg[r * n + c]]--; pick.pop(); }
    }
    return false;
  };
  go(0, []);
  return out;
}
function conflicts(pz, s) {
  const c = ctxOf(pz), bad = new Set();
  for (let x = 0; x < s.length; x++) if (s[x] === 2) for (const j of c.nbr[x]) if (s[j] === 2) { bad.add(x); bad.add(j); }
  for (const u of c.units) { const st = u.cells.filter(x => s[x] === 2); if (st.length > c.k) st.forEach(x => bad.add(x)); }
  return bad;
}
function solvedBy(pz, s) {
  const c = ctxOf(pz);
  return !conflicts(pz, s).size && c.units.every(u => u.cells.filter(x => s[x] === 2).length === c.k);
}
function connectedWithout(n, reg, x) {
  const g = reg[x]; let first = -1, total = 0;
  for (let i = 0; i < n * n; i++) if (i !== x && reg[i] === g) { total++; first = i; }
  if (!total) return false;
  const seen = new Set([first]), st = [first];
  while (st.length) for (const j of nb4(n, st.pop())) if (j !== x && reg[j] === g && !seen.has(j)) { seen.add(j); st.push(j); }
  return seen.size === total;
}
// stars first, then colors grown around them so each color holds exactly k of them
function randomStars(n, k, rnd) {
  const cols = new Array(n).fill(0), pick = [];
  const go = (r, prev) => {
    if (r === n) return true;
    const sets = []; const gen = (from, left, cur) => { if (!left) { sets.push(cur.slice()); return; } for (let c = from; c < n; c++) { cur.push(c); gen(c + 2, left - 1, cur); cur.pop(); } }; gen(0, k, []);
    for (const cs of shuffle(sets, rnd)) {
      if (cs.some(c => cols[c] >= k || prev.some(p => Math.abs(p - c) < 2))) continue;
      cs.forEach(c => { cols[c]++; pick.push(r * n + c); });
      if (go(r + 1, cs)) return true;
      cs.forEach(c => { cols[c]--; pick.pop(); });
    }
    return false;
  };
  return go(0, []) ? pick.slice() : null;
}
function randomRegions(n, k, rnd) {
  const stars = randomStars(n, k, rnd);
  if (!stars) return null;
  const reg = new Array(n * n).fill(-1), left = shuffle(stars.slice(), rnd), isStar = new Set(stars);
  const groups = [];
  while (left.length) {
    const a = left.pop(), grp = [a];
    while (grp.length < k) {
      let best = -1, bd = 1e9;
      left.forEach((x, i) => { const d = Math.abs(((x / n) | 0) - ((a / n) | 0)) + Math.abs(x % n - a % n) + rnd() * 1.5; if (d < bd) { bd = d; best = i; } });
      grp.push(left.splice(best, 1)[0]);
    }
    groups.push(grp);
  }
  groups.forEach((grp, g) => grp.forEach(x => { reg[x] = g; }));
  // join each group's stars with a path
  for (let g = 0; g < n; g++) {
    const comp = [groups[g][0]];
    for (let i = 1; i < groups[g].length; i++) {
      const prev = new Map(comp.map(x => [x, -1])), q = comp.slice(), target = groups[g][i];
      let hit = -1;
      for (let h = 0; h < q.length && hit < 0; h++) for (const j of shuffle(nb4(n, q[h]), rnd)) {
        if (prev.has(j)) continue;
        if (j === target) { prev.set(j, q[h]); hit = j; break; }
        if (reg[j] < 0) { prev.set(j, q[h]); q.push(j); }
      }
      if (hit < 0) return null;
      for (let x = hit; x >= 0 && !comp.includes(x); x = prev.get(x)) { reg[x] = g; comp.push(x); }
    }
  }
  const w = Array.from({ length: n }, () => .2 + rnd());
  for (let rest = reg.filter(v => v < 0).length; rest > 0; rest--) {
    const edge = []; let tot = 0;
    for (let x = 0; x < n * n; x++) if (reg[x] < 0) for (const j of nb4(n, x)) if (reg[j] >= 0) { edge.push([x, reg[j]]); tot += w[reg[j]]; }
    if (!edge.length) return null;
    let r = rnd() * tot, i = 0; while (i < edge.length - 1 && (r -= w[edge[i][1]]) > 0) i++;
    reg[edge[i][0]] = edge[i][1];
  }
  return { reg, stars: isStar };
}
const toPz = (n, k, reg) => ({ n, k, r: reg.map(g => String.fromCharCode(97 + g)).join('') });
function generate(seed, par) {
  const rnd = rngFrom(seed), n = par.n, k = par.k, found = [];
  for (let tries = 0; tries < 30 * (par.samples || 1) && found.length < (par.samples || 1); tries++) {
    const made = randomRegions(n, k, rnd);
    if (!made) continue;
    const reg = made.reg;
    let cnt = 2;
    // find another answer and reshape a color so that answer breaks, while the first one stays valid
    for (let it = 0; it < 120 && cnt !== 1; it++) {
      const sols = solutions(toPz(n, k, reg), 2);
      if (sols.length === 1) { cnt = 1; break; }
      const other = sols.find(sl => sl.some(x => !made.stars.has(x)));
      const moves = [];
      for (const x of other) {
        if (made.stars.has(x) || !connectedWithout(n, reg, x)) continue;
        for (const j of nb4(n, x)) if (reg[j] !== reg[x]) moves.push([x, reg[j]]);
      }
      if (!moves.length) break;
      const [x, g] = moves[(rnd() * moves.length) | 0];
      reg[x] = g;
    }
    if (cnt !== 1) continue;
    const pz = toPz(n, k, reg), lg = logicSolve(pz, par.cap);
    if (lg.ok && lg.top >= par.minTop) found.push({ pz, score: lg.score, top: lg.top });
  }
  if (!found.length) return null;
  found.sort((a, b) => a.score - b.score);
  return par.hard ? found[found.length - 1] : found[0];
}

/* ---------------- levels ---------------- */
const PER = 20, PACKS = ['1 star, small', '1 star, large', '2 stars, 8 x 8', '2 stars, 9 x 9', '2 stars, 10 x 10', '2 stars, hard'];
const PARAMS = [
  { n: 6, k: 1, cap: 2, minTop: 1, samples: 3 }, { n: 8, k: 1, cap: 4, minTop: 2, samples: 3 }, { n: 8, k: 2, cap: 5, minTop: 5, samples: 6 },
  { n: 9, k: 2, cap: 6, minTop: 5, samples: 6 }, { n: 10, k: 2, cap: 6, minTop: 5, samples: 3 }, { n: 10, k: 2, cap: 6, minTop: 6, samples: 4, hard: true }
];
const params = level => { const p = Math.floor((level - 1) / PER), pos = (level - 1) % PER; return Object.assign({}, PARAMS[p], p === 0 ? { n: pos < 8 ? 5 : 6 } : p === 1 ? { n: pos < 10 ? 7 : 8 } : {}); };
const generateLevel = (level, salt) => { const r = generate(level * 2713 + 41 + (salt | 0) * 70001, params(level)); return { n: r.pz.n, k: r.pz.k, r: r.pz.r, t: r.score }; };
const unpack = d => ({ n: d.n, k: d.k, r: d.r, tier: d.t });
/*DATA*/
const COUNT = DATA.length || PER * PACKS.length;
const makeLevel = level => unpack(DATA[level - 1] || generateLevel(level));

/*SHELL*/
/* ---------------- play ---------------- */
const PAL = ['#e9a99c', '#a9c7e8', '#b9d7a0', '#f1dc8b', '#c9b4e0', '#f2bf8a', '#9ed3cd', '#e9b6d2', '#c9c6bd', '#c7a98c'];
function star(g, cx, cy, r, color) {
  g.fillStyle = color; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .42 : r; g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}
const GAME = {
  id: 'star-battle', title: 'Star Battle', count: COUNT, per: PER, packs: PACKS,
  how: ['Put stars in the grid. Every row, every column and every color holds exactly the number of stars named in the top bar.', 'Stars never touch, not even at a corner.', 'Tap once for an X, twice for a star, three times to clear. Drag to X several squares.'],
  make: makeLevel,
  fresh: pz => ({ s: new Array(pz.n * pz.n).fill(0) }),
  solved: (pz, st) => solvedBy(pz, st.s),
  stats: (pz, st) => [['Stars', st.s.filter(x => x === 2).length + '/' + pz.n * pz.k], ['Per line', pz.k]],
  start(S) { S.ui = { drag: null, auto: !!S.ctx.save.get('auto', false) }; },
  buttons: (S, redo) => [{ label: 'Auto X', on: S.ui.auto, onClick: () => { S.ui.auto = !S.ui.auto; S.ctx.save.set('auto', S.ui.auto); redo(); } }],
  hint(pz, st) {
    const c = ctxOf(pz), sol = new Int8Array(pz.n * pz.n), stars = solutions(pz, 1)[0];
    for (const x of stars) sol[x] = 2;
    const wrong = st.s.findIndex((x, k) => (x === 2 && sol[k] !== 2) || (x === 1 && sol[k] === 2));
    if (wrong >= 0) return { text: st.s[wrong] === 2 ? 'This star is in the wrong place.' : 'This X is wrong. A star belongs here.', cells: [wrong], because: [] };
    const d = findStep(pz, Int8Array.from(st.s), 6);
    if (!d) { const k = stars.find(x => st.s[x] !== 2); return k == null ? null : { text: 'Try a star here.', cells: [k], because: [], mark: 2 }; }
    return { text: d.text, cells: d.cells.slice(0, 12), because: d.because.filter(k => !d.cells.includes(k)), mark: d.set[0][1] };
  },
  draw(g, w, h, S) {
    const { pz, st, ui } = S, n = pz.n, col = S.col, c = ctxOf(pz), reg = c.reg, now = performance.now();
    const s = Math.floor(Math.min((w - 6) / n, (h - 6) / n, 62)), size = s * n, x0 = Math.round((w - size) / 2), y0 = Math.round((h - size) / 2);
    S.geo = { x0, y0, s, size, n };
    const bad = conflicts(pz, st.s), blocked = new Set();
    if (ui.auto) {
      for (let x = 0; x < n * n; x++) if (st.s[x] === 2) for (const j of c.nbr[x]) blocked.add(j);
      for (const u of c.units) if (u.cells.filter(x => st.s[x] === 2).length >= c.k) for (const x of u.cells) blocked.add(x);
    }
    const hs = S.hint ? new Set(S.hint.because) : new Set(), hc = S.hint ? new Set(S.hint.cells) : new Set();
    for (let k = 0; k < n * n; k++) {
      const px = x0 + (k % n) * s, py = y0 + ((k / n) | 0) * s, v = st.s[k], p = S.pp(k);
      g.fillStyle = PAL[reg[k]]; g.fillRect(px, py, s, s);
      if (hs.has(k)) { g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(px, py, s, s); }
      if (v === 2) {
        let r = s * .36 * (.6 + .4 * easeOut(p) + Math.sin(p * Math.PI) * .1);
        if (S.done) { const d = (now - S.doneT - ((k / n) | 0) * 45) / 220; if (d > 0 && d < 1) r *= 1 + Math.sin(d * Math.PI) * .3; }
        star(g, px + s / 2, py + s / 2 + s * .02, r, bad.has(k) ? col.red : col.ink);
      } else if (!S.done && (v === 1 || (blocked.has(k) && v !== 2))) {
        g.strokeStyle = v === 1 ? 'rgba(26,26,26,.68)' : 'rgba(26,26,26,.3)'; g.lineWidth = Math.max(1.5, s * .045);
        const a = s * .13 * (.6 + .4 * easeOut(p)), cx = px + s / 2, cy = py + s / 2;
        g.beginPath(); g.moveTo(cx - a, cy - a); g.lineTo(cx + a, cy + a); g.moveTo(cx + a, cy - a); g.lineTo(cx - a, cy + a); g.stroke();
      }
    }
    g.fillStyle = 'rgba(26,26,26,.22)';
    for (let i = 1; i < n; i++) { g.fillRect(x0 + i * s, y0, 1, size); g.fillRect(x0, y0 + i * s, size, 1); }
    g.fillStyle = col.ink; const t = 2.5;
    for (let k = 0; k < n * n; k++) {
      const cc = k % n, r = (k / n) | 0;
      if (cc < n - 1 && reg[k] !== reg[k + 1]) g.fillRect(x0 + (cc + 1) * s - t / 2, y0 + r * s - t / 2, t, s + t);
      if (r < n - 1 && reg[k] !== reg[k + n]) g.fillRect(x0 + cc * s - t / 2, y0 + (r + 1) * s - t / 2, s + t, t);
    }
    g.strokeStyle = col.ink; g.lineWidth = t; g.strokeRect(x0, y0, size, size);
    if (S.hint) for (const k of hc) {
      const px = x0 + (k % n) * s, py = y0 + ((k / n) | 0) * s;
      g.lineWidth = 3.5; g.strokeStyle = col.paper; g.strokeRect(px + 3, py + 3, s - 6, s - 6); g.lineWidth = 1.8; g.strokeStyle = col.ink; g.strokeRect(px + 5, py + 5, s - 10, s - 10);
    }
    if (ui.cursor >= 0 && !S.done) { g.strokeStyle = col.ink; g.lineWidth = 3; g.setLineDash([6, 4]); g.strokeRect(x0 + (ui.cursor % n) * s + 3, y0 + ((ui.cursor / n) | 0) * s + 3, s - 6, s - 6); g.setLineDash([]); }
  },
  bind(cv, S) {
    const cellAt = e => { const p = cv.point(e), { x0, y0, s } = S.geo, n = S.pz.n, c = Math.floor((p.x - x0) / s), r = Math.floor((p.y - y0) / s); return r >= 0 && c >= 0 && r < n && c < n ? r * n + c : -1; };
    const put = (k, v) => { if (S.st.s[k] === v) return; S.st.s[k] = v; S.pop(k); S.sfx(v === 2 ? 'place' : 'tick'); if (v === 2 && conflicts(S.pz, S.st.s).has(k)) S.sfx('bad'); };
    const down = e => {
      if (S.done || S.ui.drag || !S.pz) return;
      const k = cellAt(e); if (k < 0) return;
      e.preventDefault(); cv.el.setPointerCapture(e.pointerId);
      S.ui.cursor = -1; S.hint = null; S.snap();
      S.ui.drag = { id: e.pointerId, k, last: k, was: S.st.s[k], moved: false };
      if (S.st.s[k] === 0) put(k, 1);
      S.kick();
    };
    const move = e => {
      const d = S.ui.drag; if (!d || e.pointerId !== d.id) return;
      const k = cellAt(e); if (k < 0 || k === d.last || d.was === 2) return;
      if (!d.moved) { d.moved = true; if (d.was === 1) put(d.k, 0); }
      d.last = k;
      if (d.was === 0 && S.st.s[k] === 0) put(k, 1);
      if (d.was === 1 && S.st.s[k] === 1) put(k, 0);
      S.kick();
    };
    const up = e => {
      const d = S.ui.drag; if (!d || e.pointerId !== d.id) return;
      S.ui.drag = null;
      if (!d.moved) { if (d.was === 1) put(d.k, 2); else if (d.was === 2) put(d.k, 0); }
      S.changed();
    };
    cv.el.addEventListener('contextmenu', e => e.preventDefault());
    cv.el.addEventListener('pointerdown', down); cv.el.addEventListener('pointermove', move); cv.el.addEventListener('pointerup', up); cv.el.addEventListener('pointercancel', up);
    return () => { cv.el.removeEventListener('pointerdown', down); cv.el.removeEventListener('pointermove', move); cv.el.removeEventListener('pointerup', up); cv.el.removeEventListener('pointercancel', up); };
  },
  key(k, S) {
    const n = S.pz.n, ui = S.ui;
    if (k.startsWith('Arrow')) {
      if (!(ui.cursor >= 0)) ui.cursor = 0;
      else { const r = (((ui.cursor / n) | 0) + (k === 'ArrowDown' ? 1 : k === 'ArrowUp' ? -1 : 0) + n) % n, c = ((ui.cursor % n) + (k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? -1 : 0) + n) % n; ui.cursor = r * n + c; }
      S.kick();
    } else if (ui.cursor >= 0 && (k === ' ' || k === 'Enter')) {
      S.snap(); S.hint = null; const x = ui.cursor, v = (S.st.s[x] + 1) % 3; S.st.s[x] = v; S.pop(x); S.sfx(v === 2 ? 'place' : 'tick'); S.changed();
    }
  }
};

const SPEC = {
  id: 'star-battle', title: 'Star Battle', tagline: 'Stars in every row, column and color', cat: 'puzzle', kind: 'solo',
  how: 'Place stars so every row, column and colored region has exactly one star, or two in the larger grids. Stars never touch. 120 levels.',
  colors: ['#e3b23c', '#7a5a0e'], players: { min: 1, max: 1 }, modes: [],
  cover() {
    const rows = ['aabbc', 'aabcc', 'ddbce', 'ddeee', 'dfeee'.replace('f', 'd')];
    let t = '';
    const P = 76, O = 66;
    rows.forEach((row, r) => [...row].forEach((ch, c) => { t += `<rect x="${O + c * P}" y="${O + r * P}" width="${P}" height="${P}" fill="${PAL[ch.charCodeAt(0) - 97]}" stroke="#1a1a1a" stroke-width="2"/>`; }));
    const star5 = (cx, cy, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .42 : r; d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rr).toFixed(1) + ' ' + (cy + Math.sin(a) * rr).toFixed(1); } return `<path d="${d}Z" fill="#1a1a1a"/>`; };
    const at = (r, c) => star5(O + c * P + P / 2, O + r * P + P / 2 + 2, 27);
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}${at(0, 1)}${at(1, 3)}${at(2, 0)}${at(3, 2)}${at(4, 4)}<rect x="66" y="66" width="380" height="380" fill="none" stroke="#1a1a1a" stroke-width="5"/></svg>`;
  },
  mount(el, ctx) { return mountShell(el, ctx, GAME); }
};
SPEC.logic = { randomStars, randomRegions, toPz, nb4, connectedWithout, COUNT, PER, DATA, params, solutions, logicSolve, conflicts, solvedBy, generate, generateLevel, makeLevel, unpack, ctxOf, findStep, regOf };
if (typeof document !== 'undefined') Arcade.css(shellCss('star-battle'));
Arcade.register(SPEC);
})();
