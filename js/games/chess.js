(function () {
'use strict';
// Board: 64 squares, index 0 = a8, 63 = h1. Pieces 1..6 = P N B R Q K, positive white, negative black.
// Move int: from | to<<6 | promo<<12 | flag<<15 (1 en passant, 2 castle, 3 double push).
const KN = [], KG = [], RAY = [];
const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];
for (let i = 0; i < 64; i++) {
  const r = i >> 3, c = i & 7;
  const on = (a, b) => a >= 0 && a < 8 && b >= 0 && b < 8;
  KN[i] = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]].filter(d => on(r + d[0], c + d[1])).map(d => i + d[0] * 8 + d[1]);
  KG[i] = DIRS.filter(d => on(r + d[0], c + d[1])).map(d => i + d[0] * 8 + d[1]);
  RAY[i] = DIRS.map(d => { const out = []; let a = r + d[0], b = c + d[1]; while (on(a, b)) { out.push(a * 8 + b); a += d[0]; b += d[1]; } return out; });
}
const CMASK = new Array(64).fill(15);
CMASK[60] = 12; CMASK[63] = 14; CMASK[56] = 13; CMASK[4] = 3; CMASK[7] = 11; CMASK[0] = 7;

function attacked(b, sq, by) {
  const r = sq >> 3, c = sq & 7, pr = r + by; // a pawn of side `by` sits one row behind the square it attacks
  if (pr >= 0 && pr < 8) { if (c > 0 && b[pr * 8 + c - 1] === by) return true; if (c < 7 && b[pr * 8 + c + 1] === by) return true; }
  const kn = KN[sq]; for (let i = 0; i < kn.length; i++) if (b[kn[i]] === 2 * by) return true;
  const kg = KG[sq]; for (let i = 0; i < kg.length; i++) if (b[kg[i]] === 6 * by) return true;
  const rays = RAY[sq];
  for (let d = 0; d < 8; d++) {
    const ray = rays[d];
    for (let i = 0; i < ray.length; i++) {
      const v = b[ray[i]]; if (!v) continue;
      const t = v * by;
      if (t === 5 || t === (d < 4 ? 4 : 3)) return true;
      break;
    }
  }
  return false;
}
const mv = (f, t, pr, fl) => f | (t << 6) | ((pr || 0) << 12) | ((fl || 0) << 15);
function gen(P, capsOnly) {
  const b = P.b, s = P.side, out = [];
  for (let i = 0; i < 64; i++) {
    const v = b[i] * s; if (v <= 0) continue;
    if (v === 1) {
      const r = i >> 3, c = i & 7, f = i - 8 * s, last = s > 0 ? 0 : 7, promo = (f >> 3) === last;
      const push = (t, fl) => { if (promo) { for (let q = 5; q >= 2; q--) { out.push(mv(i, t, q, fl)); if (capsOnly) break; } } else out.push(mv(i, t, 0, fl)); };
      if (!b[f] && (!capsOnly || promo)) {
        push(f, 0);
        if (r === (s > 0 ? 6 : 1) && !b[f - 8 * s]) out.push(mv(i, f - 8 * s, 0, 3));
      }
      for (const dc of [-1, 1]) {
        if (c + dc < 0 || c + dc > 7) continue;
        const t = f + dc;
        if (b[t] * s < 0) push(t, 0); else if (t === P.ep) out.push(mv(i, t, 0, 1));
      }
    } else if (v === 2 || v === 6) {
      const list = v === 2 ? KN[i] : KG[i];
      for (let k = 0; k < list.length; k++) { const t = list[k], w = b[t] * s; if (w < 0 || (!w && !capsOnly)) out.push(mv(i, t)); }
      if (v === 6 && !capsOnly) {
        const home = s > 0 ? 60 : 4, ks = s > 0 ? 1 : 4, qs = s > 0 ? 2 : 8;
        if (i === home && (P.cr & (ks | qs)) && !attacked(b, home, -s)) {
          if ((P.cr & ks) && !b[home + 1] && !b[home + 2] && b[home + 3] === 4 * s && !attacked(b, home + 1, -s) && !attacked(b, home + 2, -s)) out.push(mv(i, home + 2, 0, 2));
          if ((P.cr & qs) && !b[home - 1] && !b[home - 2] && !b[home - 3] && b[home - 4] === 4 * s && !attacked(b, home - 1, -s) && !attacked(b, home - 2, -s)) out.push(mv(i, home - 2, 0, 2));
        }
      }
    } else {
      const d0 = v === 3 ? 4 : 0, d1 = v === 4 ? 4 : 8;
      for (let d = d0; d < d1; d++) {
        const ray = RAY[i][d];
        for (let k = 0; k < ray.length; k++) {
          const t = ray[k], w = b[t] * s;
          if (w > 0) break;
          if (w < 0 || !capsOnly) out.push(mv(i, t));
          if (w < 0) break;
        }
      }
    }
  }
  return out;
}
// applies m and returns an undo record
function make(P, m) {
  const b = P.b, f = m & 63, t = (m >> 6) & 63, pr = (m >> 12) & 7, fl = m >> 15, s = P.side, pc = b[f];
  const u = { m, cap: b[t], cr: P.cr, ep: P.ep, hm: P.hm, kw: P.kw, kb: P.kb };
  b[t] = pr ? pr * s : pc; b[f] = 0;
  if (fl === 1) { u.cap = b[t + 8 * s]; b[t + 8 * s] = 0; }
  if (fl === 2) { const rf = t > f ? f + 3 : f - 4, rt = t > f ? f + 1 : f - 1; b[rt] = b[rf]; b[rf] = 0; }
  P.ep = fl === 3 ? f - 8 * s : -1;
  P.cr &= CMASK[f] & CMASK[t];
  P.hm = (u.cap || pc === s) ? 0 : P.hm + 1;
  if (pc === 6) P.kw = t; else if (pc === -6) P.kb = t;
  P.side = -s;
  return u;
}
function unmake(P, u) {
  const b = P.b, m = u.m, f = m & 63, t = (m >> 6) & 63, pr = (m >> 12) & 7, fl = m >> 15, s = -P.side;
  b[f] = pr ? s : b[t]; b[t] = fl === 1 ? 0 : u.cap;
  if (fl === 1) b[t + 8 * s] = u.cap;
  if (fl === 2) { const rf = t > f ? f + 3 : f - 4, rt = t > f ? f + 1 : f - 1; b[rf] = b[rt]; b[rt] = 0; }
  P.cr = u.cr; P.ep = u.ep; P.hm = u.hm; P.kw = u.kw; P.kb = u.kb; P.side = s;
}
const inCheck = (P, s) => attacked(P.b, s > 0 ? P.kw : P.kb, -s);
function legal(P) {
  const s = P.side, out = [];
  for (const m of gen(P, false)) { const u = make(P, m); if (!inCheck(P, s)) out.push(m); unmake(P, u); }
  return out;
}
function posOf(b, side, cr, ep) {
  const P = { b: Int8Array.from(b), side, cr, ep, hm: 0, kw: 0, kb: 0 };
  for (let i = 0; i < 64; i++) { if (P.b[i] === 6) P.kw = i; else if (P.b[i] === -6) P.kb = i; }
  return P;
}
function fromFEN(fen) {
  const [rows, side, cr, ep, hm] = fen.split(' ');
  const b = [];
  for (const ch of rows.replace(/\//g, '')) {
    if (/\d/.test(ch)) { for (let i = 0; i < +ch; i++) b.push(0); }
    else b.push(('pnbrqk'.indexOf(ch.toLowerCase()) + 1) * (ch === ch.toUpperCase() ? 1 : -1));
  }
  let c = 0; if (cr.includes('K')) c |= 1; if (cr.includes('Q')) c |= 2; if (cr.includes('k')) c |= 4; if (cr.includes('q')) c |= 8;
  const P = posOf(b, side === 'w' ? 1 : -1, c, ep && ep !== '-' ? (8 - +ep[1]) * 8 + ep.charCodeAt(0) - 97 : -1);
  P.hm = +hm || 0;
  return P;
}
function perft(P, d) {
  if (!d) return 1;
  let n = 0; const s = P.side;
  for (const m of gen(P, false)) { const u = make(P, m); if (!inCheck(P, s)) n += perft(P, d - 1); unmake(P, u); }
  return n;
}
// repetition key: the en passant square only matters when a pawn can really take it
function keyOf(P) {
  let k = '';
  for (let i = 0; i < 64; i++) k += String.fromCharCode(77 + P.b[i]);
  const ep = P.ep >= 0 && legal(P).some(m => (m >> 15) === 1) ? P.ep : -1;
  return k + (P.side > 0 ? 'w' : 'b') + P.cr + ',' + ep;
}
function deadMaterial(b) {
  const minors = [];
  for (let i = 0; i < 64; i++) {
    const v = Math.abs(b[i]);
    if (!v || v === 6) continue;
    if (v === 1 || v === 4 || v === 5) return false;
    minors.push({ v, col: ((i >> 3) + (i & 7)) & 1, s: Math.sign(b[i]) });
  }
  if (minors.length <= 1) return true;
  return minors.every(m => m.v === 3 && m.col === minors[0].col);
}
const sqName = i => 'abcdefgh'[i & 7] + (8 - (i >> 3));
function sanOf(P, m, list) {
  const f = m & 63, t = (m >> 6) & 63, pr = (m >> 12) & 7, fl = m >> 15, v = Math.abs(P.b[f]);
  let s;
  if (fl === 2) s = t > f ? 'O-O' : 'O-O-O';
  else {
    const cap = P.b[t] || fl === 1;
    if (v === 1) s = (cap ? 'abcdefgh'[f & 7] + 'x' : '') + sqName(t) + (pr ? '=' + ' PNBRQ'[pr] : '');
    else {
      const rivals = list.filter(x => ((x >> 6) & 63) === t && (x & 63) !== f && P.b[x & 63] === P.b[f]).map(x => x & 63);
      let dis = '';
      if (rivals.length) dis = !rivals.some(r => (r & 7) === (f & 7)) ? sqName(f)[0] : !rivals.some(r => (r >> 3) === (f >> 3)) ? sqName(f)[1] : sqName(f);
      s = '  NBRQK'[v] + dis + (cap ? 'x' : '') + sqName(t);
    }
  }
  const u = make(P, m);
  if (inCheck(P, P.side)) s += legal(P).length ? '+' : '#';
  unmake(P, u);
  return s;
}

/* ---------- bot ---------- */
const VAL = [0, 100, 320, 330, 500, 900, 0];
const T = s => s.trim().split(/\s+/).map(Number);
const PST = [null,
  T(`0 0 0 0 0 0 0 0 50 50 50 50 50 50 50 50 10 10 20 30 30 20 10 10 5 5 10 25 25 10 5 5 0 0 0 20 20 0 0 0 5 -5 -10 0 0 -10 -5 5 5 10 10 -20 -20 10 10 5 0 0 0 0 0 0 0 0`),
  T(`-50 -40 -30 -30 -30 -30 -40 -50 -40 -20 0 0 0 0 -20 -40 -30 0 10 15 15 10 0 -30 -30 5 15 20 20 15 5 -30 -30 0 15 20 20 15 0 -30 -30 5 10 15 15 10 5 -30 -40 -20 0 5 5 0 -20 -40 -50 -40 -30 -30 -30 -30 -40 -50`),
  T(`-20 -10 -10 -10 -10 -10 -10 -20 -10 0 0 0 0 0 0 -10 -10 0 5 10 10 5 0 -10 -10 5 5 10 10 5 5 -10 -10 0 10 10 10 10 0 -10 -10 10 10 10 10 10 10 -10 -10 5 0 0 0 0 5 -10 -20 -10 -10 -10 -10 -10 -10 -20`),
  T(`0 0 0 0 0 0 0 0 5 10 10 10 10 10 10 5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 0 0 0 5 5 0 0 0`),
  T(`-20 -10 -10 -5 -5 -10 -10 -20 -10 0 0 0 0 0 0 -10 -10 0 5 5 5 5 0 -10 -5 0 5 5 5 5 0 -5 0 0 5 5 5 5 0 -5 -10 5 5 5 5 5 0 -10 -10 0 5 0 0 0 0 -10 -20 -10 -10 -5 -5 -10 -10 -20`),
  T(`-30 -40 -40 -50 -50 -40 -40 -30 -30 -40 -40 -50 -50 -40 -40 -30 -30 -40 -40 -50 -50 -40 -40 -30 -30 -40 -40 -50 -50 -40 -40 -30 -20 -30 -30 -40 -40 -30 -30 -20 -10 -20 -20 -20 -20 -20 -20 -10 20 20 0 0 0 0 20 20 20 30 10 0 0 10 30 20`)];
const KEND = T(`-50 -40 -30 -20 -20 -30 -40 -50 -30 -20 -10 0 0 -10 -20 -30 -30 -10 20 30 30 20 -10 -30 -30 -10 30 40 40 30 -10 -30 -30 -10 30 40 40 30 -10 -30 -30 -10 20 30 30 20 -10 -30 -30 -30 0 0 0 0 -30 -30 -50 -30 -30 -30 -30 -30 -30 -50`);
let SIMPLE = false;
function evaluate(P) {
  const b = P.b;
  let s = 0, wm = 0, bm = 0;
  for (let i = 0; i < 64; i++) {
    const v = b[i]; if (!v) continue;
    const a = v > 0 ? v : -v, j = v > 0 ? i : i ^ 56;
    if (a !== 6) { if (v > 0) wm += VAL[a]; else bm += VAL[a]; }
    if (!SIMPLE && a !== 6) s += v > 0 ? PST[a][j] : -PST[a][j];
    if (!SIMPLE && a === 1) { const r = j >> 3; if (r <= 3) s += (v > 0 ? 1 : -1) * (4 - r) * 6; }
  }
  s += wm - bm;
  if (!SIMPLE) {
    const end = wm + bm < 2600, K = end ? KEND : PST[6];
    s += K[P.kw] - K[P.kb ^ 56];
    // winning endgame: drive the lone king to the edge and walk our king over
    if (end && Math.abs(wm - bm) >= 400) {
      const w = wm > bm ? 1 : -1, lk = w > 0 ? P.kb : P.kw, ok = w > 0 ? P.kw : P.kb;
      const edge = Math.abs((lk & 7) - 3.5) + Math.abs((lk >> 3) - 3.5), gap = Math.abs((lk & 7) - (ok & 7)) + Math.abs((lk >> 3) - (ok >> 3));
      s += w * (edge * 12 + (14 - gap) * 5);
    }
  }
  return s * P.side;
}
let deadline = 0, nodes = 0, stopped = false;
function order(P, list, best) {
  const b = P.b;
  const sc = list.map(m => {
    const t = (m >> 6) & 63, cap = Math.abs(b[t]);
    let v = cap ? 10 * VAL[cap] - VAL[Math.abs(b[m & 63])] / 10 + 1000 : 0;
    if ((m >> 12) & 7) v += 900;
    if (m === best) v = 1e7;
    return [v, m];
  });
  sc.sort((x, y) => y[0] - x[0]);
  return sc.map(x => x[1]);
}
function quiesce(P, alpha, beta, ply) {
  if ((++nodes & 255) === 0 && Date.now() > deadline) stopped = true;
  const stand = evaluate(P);
  if (stand >= beta || ply > 8) return stand;
  if (stand > alpha) alpha = stand;
  const s = P.side;
  for (const m of order(P, gen(P, true))) {
    const cap = Math.abs(P.b[(m >> 6) & 63]);
    if (!((m >> 12) & 7) && stand + VAL[cap] + 200 < alpha) continue;
    const u = make(P, m);
    if (inCheck(P, s)) { unmake(P, u); continue; }
    const v = -quiesce(P, -beta, -alpha, ply + 1);
    unmake(P, u);
    if (v >= beta) return v;
    if (v > alpha) alpha = v;
  }
  return alpha;
}
function search(P, depth, alpha, beta, ply, q) {
  if ((++nodes & 255) === 0 && Date.now() > deadline) stopped = true;
  if (stopped) return 0;
  const s = P.side, chk = inCheck(P, s);
  if (chk && ply < 12 && q) depth++;
  if (depth <= 0) return q ? quiesce(P, alpha, beta, 0) : evaluate(P);
  let any = false;
  for (const m of order(P, gen(P, false))) {
    const u = make(P, m);
    if (inCheck(P, s)) { unmake(P, u); continue; }
    any = true;
    const v = P.hm >= 100 ? 0 : -search(P, depth - 1, -beta, -alpha, ply + 1, q);
    unmake(P, u);
    if (stopped) return 0;
    if (v >= beta) return v;
    if (v > alpha) alpha = v;
  }
  if (!any) return chk ? -30000 + ply : 0;
  return alpha;
}
const LV = {
  1: { d: 1, rnd: .45, noise: 140, ms: 40, q: false, simple: true },
  2: { d: 2, rnd: .15, noise: 70, ms: 70, q: false, simple: true },
  3: { d: 3, rnd: .02, noise: 25, ms: 130, q: true },
  4: { d: 5, rnd: 0, noise: 6, ms: 220, q: true },
  5: { d: 9, rnd: 0, noise: 0, ms: 420, q: true }
};
function think(P, hist, diff, ms) {
  const lv = LV[diff] || LV[3];
  let list = legal(P);
  if (!list.length) return null;
  if (list.length === 1) return list[0];
  if (Math.random() < lv.rnd) return list[Math.random() * list.length | 0];
  SIMPLE = !!lv.simple; stopped = false; nodes = 0; deadline = Date.now() + (ms || lv.ms);
  list = order(P, list);
  const noise = new Map(list.map(m => [m, Math.random() * lv.noise + Math.random() * 3]));
  // moves that would repeat a position are scored as a draw
  const rep = new Set();
  if (hist) for (const m of list) { const u = make(P, m); if (hist[keyOf(P)]) rep.add(m); unmake(P, u); }
  let best = list[0];
  for (let d = 1; d <= lv.d; d++) {
    let bm = null, bv = -1e9;
    for (const m of list) {
      const u = make(P, m);
      const floor = lv.noise ? -1e9 : bv;
      let v = rep.has(m) ? 0 : -search(P, d - 1, -1e9, -floor, 1, lv.q);
      unmake(P, u);
      if (stopped) break;
      v += noise.get(m);
      if (v > bv) { bv = v; bm = m; }
    }
    // depth 1 always completes enough to be useful
    if (bm != null && (!stopped || d === 1)) best = bm;
    if (stopped || bv > 29000) break;
    list = [best].concat(list.filter(m => m !== best));
  }
  SIMPLE = false;
  return best;
}

/* ---------- piece art ---------- */
const BASE = '<path d="M22 92c-2 0-3-1-3-3v-3c0-3 3-5 6-5h50c3 0 6 2 6 5v3c0 2-1 3-3 3z"/><path d="M27 81c0-4 4-7 9-7h28c5 0 9 3 9 7z"/>';
const collar = (y, w) => '<rect x="' + (50 - w / 2) + '" y="' + y + '" width="' + w + '" height="6" rx="3"/>';
const SHAPE = {
  1: BASE + '<path d="M32 74c8-8 11-16 11-28h14c0 12 3 20 11 28z"/>' + collar(43, 30) + '<circle cx="50" cy="31" r="13.5"/>',
  2: BASE + '<path d="M32 74c0-13 14-17 16-28-6 4-11 3-15 5-3 7-11 8-14 2-3-5 2-10 6-15 5-6 7-14 14-19l-1-11 10 8 6-9 3 12c15 6 20 22 17 36-2 8-4 13-4 19z"/>',
  3: BASE + '<path d="M34 74c8-6 9-11 7-18h18c-2 7-1 12 7 18z"/>' + collar(52, 32) + '<path d="M50 17c11 8 17 17 14 26-2 7-8 10-14 10s-12-3-14-10c-3-9 3-18 14-26z"/><circle cx="50" cy="13.5" r="5"/>',
  4: BASE + '<path d="M32 74l3-34h30l3 34z"/><path d="M27 21c0-1 1-2 2-2h8c1 0 2 1 2 2v6h6v-6c0-1 1-2 2-2h6c1 0 2 1 2 2v6h6v-6c0-1 1-2 2-2h8c1 0 2 1 2 2v14l-6 7H33l-6-7z"/>',
  5: BASE + '<path d="M32 74c9-9 10-18 7-30h22c-3 12-2 21 7 30z"/>' + collar(42, 32) + '<path d="M37 43L23 22l15 11-1-19 9 18 4-21 4 21 9-18-1 19 15-11-14 21z"/><circle cx="22" cy="20" r="4"/><circle cx="37" cy="13" r="4"/><circle cx="50" cy="9" r="4.5"/><circle cx="63" cy="13" r="4"/><circle cx="78" cy="20" r="4"/>',
  6: BASE + '<path d="M32 74c9-9 10-18 7-30h22c-3 12-2 21 7 30z"/>' + collar(42, 34) + '<path d="M37 43c-9-11-8-20 1-21 5-1 9 2 12 5 3-3 7-6 12-5 9 1 10 10 1 21z"/><path d="M46.5 5h7v7h7v7h-7v10h-7V19h-7v-7h7z"/>'
};
const DETAIL = {
  1: '<path d="M27 86h46"/>',
  2: '<path d="M27 86h46"/><circle cx="38" cy="28" r="2.6" class="dot"/><path d="M23 49l5-3M57 22c9 7 13 19 10 33"/>',
  3: '<path d="M27 86h46M55 28L45 41"/>',
  4: '<path d="M27 86h46M34 42h32M35 69h30"/>',
  5: '<path d="M27 86h46M38 69c8-3 16-3 24 0"/>',
  6: '<path d="M27 86h46M38 69c8-3 16-3 24 0M50 29v13"/>'
};
function pieceSVG(v) {
  const a = Math.abs(v), w = v > 0;
  return '<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="url(#' + (w ? 'chw' : 'chb') + ')" stroke="' + (w ? '#3d3428' : '#060607') + '" stroke-width="2.6" stroke-linejoin="round">' + SHAPE[a] + '</g>' +
    '<g fill="none" stroke="' + (w ? '#6d604c' : '#8b8b96') + '" stroke-width="2" stroke-linecap="round" style="color:' + (w ? '#4a4033' : '#b9b9c4') + '">' + DETAIL[a].replace('class="dot"', 'fill="currentColor" stroke="none"') + '</g></svg>';
}
const GRADS = '<linearGradient id="chw" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fffdf6"/><stop offset=".55" stop-color="#f1e8d3"/><stop offset="1" stop-color="#c4b595"/></linearGradient>' +
  '<linearGradient id="chb" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#585862"/><stop offset=".45" stop-color="#2d2d34"/><stop offset="1" stop-color="#111114"/></linearGradient>';

const CSS = `
.g-chess{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;width:100%;height:100%;padding:6px;box-sizing:border-box;user-select:none;-webkit-user-select:none;color:#e9ecf5}
.g-chess .pl{display:flex;align-items:center;gap:10px;padding:6px 10px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07);box-sizing:border-box;min-height:48px}
.g-chess .pl.on{background:rgba(255,255,255,.11);border-color:rgba(255,255,255,.4)}
.g-chess .sw{width:18px;height:18px;border-radius:5px;flex:none;box-shadow:inset 0 0 0 1px rgba(255,255,255,.35)}
.g-chess .who{min-width:0;flex:1}
.g-chess .nm{font-weight:700;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.g-chess .took{display:flex;align-items:center;height:18px;overflow:hidden}
.g-chess .took svg{width:18px;height:18px;margin-right:-7px;flex:none}
.g-chess .took b{font-size:12px;margin-left:11px;color:#aab3cc}
.g-chess .turn{font-size:12px;font-weight:700;color:#ffd76a;white-space:nowrap}
.g-chess .frame{position:relative;flex:none;padding:8px;border-radius:10px;background:linear-gradient(145deg,#6b4426,#3c2413);box-shadow:0 14px 28px rgba(0,0,0,.5),inset 0 0 0 1px rgba(255,255,255,.16)}
.g-chess .bd{position:relative;display:grid;grid-template-columns:repeat(8,1fr);grid-template-rows:repeat(8,1fr);touch-action:none;box-shadow:0 0 0 2px #22140a}
.g-chess .sq{position:relative;background:#ecd9b9}
.g-chess .sq.d{background:#a8754f}
.g-chess .sq.last{background:#e9dc82}.g-chess .sq.d.last{background:#b99a45}
.g-chess .sq.sel{background:#9cc27a}.g-chess .sq.d.sel{background:#6f9455}
.g-chess .sq.chk{background:radial-gradient(circle,#ff5a48 25%,#d9604a 55%,#c98a63 100%)}
.g-chess .sq.dot::after{content:"";position:absolute;left:36%;top:36%;width:28%;height:28%;border-radius:50%;background:rgba(25,60,25,.45)}
.g-chess .sq.ring::after{content:"";position:absolute;inset:3%;border-radius:50%;border:4px solid rgba(25,60,25,.45)}
.g-chess .sq i{position:absolute;font:700 9px system-ui,sans-serif;font-style:normal;color:#a8754f;pointer-events:none}
.g-chess .sq.d i{color:#ecd9b9}
.g-chess .sq i.f{right:2px;bottom:0}.g-chess .sq i.r{left:2px;top:1px}
.g-chess .pc{position:absolute;left:0;top:0;width:12.5%;height:12.5%;pointer-events:none;transition:transform .18s ease,opacity .18s ease;will-change:transform}
.g-chess .pc svg{display:block;width:100%;height:100%;filter:drop-shadow(0 2px 1.5px rgba(0,0,0,.4))}
.g-chess .pc.drag{transition:none;z-index:9}
.g-chess .pc.gone{opacity:0}
.g-chess .promo{position:absolute;inset:0;z-index:12;display:flex;align-items:center;justify-content:center;gap:6px;background:rgba(10,8,5,.6)}
.g-chess .promo button{width:21%;aspect-ratio:1;border:0;border-radius:12px;background:#ecd9b9;padding:4px;cursor:pointer}
.g-chess .promo svg{width:100%;height:100%}
.g-chess .moves{display:flex;gap:10px;overflow-x:auto;white-space:nowrap;font-size:13px;color:#aab3cc;height:22px;flex:none;scrollbar-width:none}
.g-chess .moves b{color:#fff;font-weight:600}
.g-chess .foot{display:flex;align-items:center;gap:10px;flex:none}
.g-chess .msg{flex:1;font-size:14px;font-weight:600}
.g-chess .foot button{min-height:44px;padding:0 14px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:#e9ecf5;font:600 13px inherit;font-family:inherit;cursor:pointer}
.g-chess .foot button:disabled{opacity:.35}
.g-chess .sq.last{background:#f4e65a;box-shadow:inset 0 0 0 3px #d9b400}.g-chess .sq.d.last{background:#d0ad2c;box-shadow:inset 0 0 0 3px #f4e65a}
.g-chess .pl.on{border-color:#ffd76a;box-shadow:0 0 14px rgba(255,200,60,.45)}
.g-chess .foot button.arm{background:#b3362b;border-color:#e06b60}
@keyframes chsh{25%{translate:-4px 0}75%{translate:4px 0}}
.g-chess .shake{animation:chsh .22s ease}
`;
if (typeof Arcade !== 'undefined' && Arcade.css) Arcade.css(CSS);

/* Undo against the computer. The snapshots live in the state, so the host stays in charge. */
function withUndo(G) {
  const init = G.init, action = G.action;
  G.init = function (players, opts) {
    const s = init.call(this, players, opts);
    if ((!opts || opts.undo !== false) && players.length === 2 && players.filter(p => !p.bot).length === 1) { s.hu = players[0].bot ? 1 : 0; s.un = []; }
    return s;
  };
  G.action = function (s, p, a) {
    if (a && a.k === 'undo') {
      if (!s.un || !s.un.length || p !== s.hu || s.turn !== p || s.over) return null;
      const back = JSON.parse(s.un.pop()); back.un = s.un; return back;
    }
    const un = s.un;
    if (!un || p !== s.hu) return action.call(this, s, p, a);
    delete s.un; const snap = JSON.stringify(s); s.un = un;
    const out = action.call(this, s, p, a);
    if (out) { out.un = un; un.push(snap); if (un.length > 20) un.shift(); }
    return out;
  };
}
const mk = (tag, cls, txt, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; };
const mmss = ms => { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

function mount(host, ctx) {
  const O = ctx.opts || {}, showHints = O.hints !== false, markLast = O.last === true;
  const root = mk('div', 'g-chess', null, host);
  root.insertAdjacentHTML('beforeend', '<svg width="0" height="0" style="position:absolute"><defs>' + GRADS + '</defs></svg>');
  const flip = ctx.me === 1;
  const plate = side => {
    const e = mk('div', 'pl', null, root), sw = mk('span', 'sw', null, e);
    sw.style.background = side ? '#26262c' : '#f1e8d3';
    const who = mk('div', 'who', null, e);
    mk('div', 'nm', ctx.name(side) + (ctx.me === side ? ' (you)' : ''), who);
    return { e, took: mk('div', 'took', null, who), turn: mk('span', 'turn', '', e) };
  };
  const plates = [];
  plates[flip ? 0 : 1] = plate(flip ? 0 : 1);
  const frame = mk('div', 'frame', null, root), bd = mk('div', 'bd', null, frame);
  plates[flip ? 1 : 0] = plate(flip ? 1 : 0);
  const moves = mk('div', 'moves', null, root);
  const foot = mk('div', 'foot', null, root), msg = mk('div', 'msg', '', foot);
  const undo = mk('button', null, 'Undo', foot);
  undo.style.display = 'none';
  undo.addEventListener('click', () => { ctx.sfx('whoosh'); sel = -1; ctx.send({ k: 'undo' }); });
  const resign = mk('button', null, 'Resign', foot);
  const sqs = [];
  const view = i => flip ? 63 - i : i;
  for (let v = 0; v < 64; v++) {
    const i = view(v), sq = mk('div', 'sq' + (((i >> 3) + (i & 7)) & 1 ? ' d' : ''), null, bd);
    if ((v & 7) === 0) mk('i', 'r', String(8 - (i >> 3)), sq);
    if ((v >> 3) === 7) mk('i', 'f', 'abcdefgh'[i & 7], sq);
    sqs[i] = sq;
  }
  const layer = new Map(); // square -> element
  let S = null, list = [], sel = -1, dead = false, first = true, drag = null, report = null, armed = 0, promoBox = null;
  const timers = [];
  const later = (fn, ms) => timers.push(setTimeout(() => { if (!dead) fn(); }, ms));
  const at = i => { const v = view(i); return 'translate(' + (v & 7) * 100 + '%,' + (v >> 3) * 100 + '%)'; };
  function addPiece(i, v) { const e = mk('div', 'pc', null, bd); e.innerHTML = pieceSVG(v); e.dataset.v = v; e.style.transform = at(i); layer.set(i, e); return e; }
  const canAct = () => S && !S.over && ctx.isMine(S.turn);
  const targets = f => list.filter(m => (m & 63) === f);
  function paint() {
    const T2 = sel >= 0 ? targets(sel).map(m => (m >> 6) & 63) : [];
    const P = posOf(S.b, S.turn ? -1 : 1, S.cr, S.ep);
    const chk = inCheck(P, P.side) ? (P.side > 0 ? P.kw : P.kb) : -1;
    sqs.forEach((q, i) => {
      q.classList.toggle('sel', i === sel);
      q.classList.toggle('last', markLast && !!S.last && (S.last.f === i || S.last.t === i));
      q.classList.toggle('chk', i === chk);
      q.classList.toggle('dot', showHints && T2.includes(i) && !S.b[i]);
      q.classList.toggle('ring', showHints && T2.includes(i) && !!S.b[i]);
    });
  }
  function tryMove(f, t) {
    const opts = targets(f).filter(m => ((m >> 6) & 63) === t);
    if (!opts.length) return false;
    sel = -1;
    if (opts.length > 1) { // promotion
      promoBox = mk('div', 'promo', null, bd);
      const s = S.turn ? -1 : 1;
      for (const q of [5, 4, 3, 2]) {
        const b = mk('button', null, null, promoBox); b.innerHTML = pieceSVG(q * s); b.setAttribute('aria-label', 'Promote');
        b.addEventListener('pointerdown', e => { e.stopPropagation(); promoBox.remove(); promoBox = null; ctx.send({ f, t, pr: q }); });
      }
      promoBox.addEventListener('pointerdown', e => { e.stopPropagation(); promoBox.remove(); promoBox = null; render(false); });
      return true;
    }
    ctx.send({ f, t });
    return true;
  }
  const sqAt = e => {
    const r = bd.getBoundingClientRect(), c = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8);
    return c < 0 || c > 7 || y < 0 || y > 7 ? -1 : view(y * 8 + c);
  };
  bd.addEventListener('pointerdown', e => {
    if (!canAct() || promoBox) return;
    const i = sqAt(e); if (i < 0) return;
    e.preventDefault();
    if (sel >= 0 && sel !== i && tryMove(sel, i)) { paint(); return; }
    if (targets(i).length) {
      const again = sel === i;
      sel = i; ctx.sfx('tap'); paint();
      drag = { i, el: layer.get(i), x: e.clientX, y: e.clientY, moved: false, again };
      try { bd.setPointerCapture(e.pointerId); } catch (x) {}
    } else {
      if (S.b[i] * (S.turn ? -1 : 1) > 0 || sel >= 0) { const q = sqs[i]; q.classList.remove('shake'); void q.offsetWidth; q.classList.add('shake'); ctx.sfx('bad'); }
      sel = -1; paint();
    }
  });
  bd.addEventListener('pointermove', e => {
    if (!drag || !drag.el) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    drag.moved = true;
    const r = bd.getBoundingClientRect(), c = r.width / 8;
    drag.el.classList.add('drag');
    drag.el.style.transform = 'translate(' + (e.clientX - r.left - c / 2) + 'px,' + (e.clientY - r.top - c * (e.pointerType === 'touch' ? 1.2 : .5)) + 'px) scale(1.15)';
  });
  const drop = e => {
    if (!drag) return;
    const d = drag; drag = null;
    if (!d.el) return;
    d.el.classList.remove('drag');
    if (d.moved) {
      let t = -1;
      if (e.type === 'pointerup') {
        const r = bd.getBoundingClientRect(), lift = e.pointerType === 'touch' ? r.width / 8 * .7 : 0;
        t = sqAt({ clientX: e.clientX, clientY: e.clientY - lift });
        if (!targets(d.i).some(m => ((m >> 6) & 63) === t)) t = sqAt(e);
      }
      d.el.style.transform = at(d.i);
      if (t >= 0 && t !== d.i && tryMove(d.i, t)) return;
      sel = -1; paint();
    } else if (d.again) { sel = -1; paint(); }
  };
  bd.addEventListener('pointerup', drop);
  bd.addEventListener('pointercancel', drop);
  resign.addEventListener('click', () => {
    if (!S || S.over) return;
    if (!armed) { armed = 1; resign.classList.add('arm'); resign.textContent = 'Tap to confirm'; later(() => { armed = 0; resign.classList.remove('arm'); resign.textContent = 'Resign'; }, 2500); return; }
    armed = 0; resign.classList.remove('arm'); resign.textContent = 'Resign';
    ctx.send({ k: 'resign' });
  });

  function render(animate) {
    const s = S;
    if (animate && s.last) {
      const { f, t, ct, rf, rt } = s.last;
      const e = layer.get(f);
      if (e) {
        const victim = layer.get(ct >= 0 ? ct : t);
        if (victim && victim !== e) { layer.delete(ct >= 0 ? ct : t); victim.classList.add('gone'); later(() => victim.remove(), 220); }
        layer.delete(f); layer.set(t, e); e.style.transform = at(t);
      }
      if (rf >= 0) { const r = layer.get(rf); if (r) { layer.delete(rf); layer.set(rt, r); r.style.transform = at(rt); } }
    }
    for (const [i, e] of Array.from(layer)) {
      if (+e.dataset.v !== s.b[i]) {
        if (animate && s.last && s.last.pr && i === s.last.t) { e.dataset.v = s.b[i]; later(() => { e.innerHTML = pieceSVG(s.b[i]); }, 190); }
        else { e.remove(); layer.delete(i); }
      } else e.style.transform = at(i);
    }
    for (let i = 0; i < 64; i++) if (s.b[i] && !layer.has(i)) addPiece(i, s.b[i]);
    // captured pieces and material lead
    const start = [0, 8, 2, 2, 2, 1];
    const count = [[0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]];
    for (const v of s.b) if (v && Math.abs(v) < 6) count[v > 0 ? 0 : 1][Math.abs(v)]++;
    const mat = c => count[c].reduce((a, n, i) => a + n * VAL[i] / 100, 0);
    for (const side of [0, 1]) {
      const p = plates[side], other = 1 - side;
      let h = '';
      for (let q = 1; q <= 5; q++) for (let k = count[other][q]; k < start[q]; k++) h += pieceSVG(other ? -q : q);
      const lead = Math.round(mat(side) - mat(other));
      p.took.innerHTML = h + (lead > 0 ? '<b>+' + lead + '</b>' : '');
      p.e.classList.toggle('on', !s.over && s.turn === side);
      p.turn.textContent = !s.over && s.turn === side ? (ctx.me === side ? 'Your move' : 'To move') : '';
    }
    moves.textContent = '';
    s.san.forEach((m, i) => { if (!(i & 1)) mk('span', null, (i / 2 + 1) + '.', moves); mk('b', null, m, moves); });
    moves.scrollLeft = moves.scrollWidth;
    const P = posOf(s.b, s.turn ? -1 : 1, s.cr, s.ep);
    list = canAct() ? legal(P) : [];
    if (!list.some(m => (m & 63) === sel)) sel = -1;
    msg.textContent = s.over ? G.result(s).text : inCheck(P, P.side) ? 'Check' : '';
    resign.style.visibility = !s.over && (ctx.me < 0 || ctx.players.length === 2) ? '' : 'hidden';
    paint();
  }
  function showReport() {
    if (report || dead || !S.over) return;
    const R = G.result(S);
    const title = R.draw ? 'Draw' : ctx.me >= 0 ? (R.winner === ctx.me ? 'You win' : 'You lose') : ctx.name(R.winner) + ' wins';
    report = Arcade.ui.report(host, {
      title, sub: R.text, xLabel: 'Moves', yLabel: 'Material left (points)',
      series: [{ name: ctx.name(0), color: '#f1e8d3', data: S.mat.map(m => m[0]) }, { name: ctx.name(1), color: '#c08457', data: S.mat.map(m => m[1]) }],
      stats: [['Moves', Math.ceil(S.san.length / 2)], ['Captures', S.caps[0] + S.caps[1]], ['Checks', S.checks[0] + S.checks[1]], ['Castles', S.san.filter(m => m[0] === 'O').length], ['Promotions', S.san.filter(m => m.includes('=')).length], ['Game time', mmss((S.t1 || Date.now()) - S.t0)]],
      buttons: [{ label: 'Continue', primary: true, onClick: () => report.close() }]
    });
  }
  function layout() {
    const h = ctx.size.h - 2 * 48 - 22 - 44 - 8 * 4 - 12;
    const side = Math.max(240, Math.min(ctx.size.w - 12, h, 640));
    const cell = Math.floor((side - 16) / 8);
    bd.style.width = bd.style.height = cell * 8 + 'px';
    const w = cell * 8 + 16 + 'px';
    for (const el of [plates[0].e, plates[1].e, moves, foot]) el.style.width = w;
  }
  layout();
  ctx.onResize(() => { if (!dead) layout(); });
  ctx.onState(s => {
    const animate = !first && S && s.n === S.n + 1;
    const wasOver = S && S.over;
    S = s;
    undo.style.display = s.un && !s.over ? '' : 'none';
    undo.disabled = !(s.un && s.un.length && s.turn === s.hu && ctx.isMine(s.turn));
    if (promoBox) { promoBox.remove(); promoBox = null; }
    render(animate);
    if (animate && s.last) ctx.sfx(s.san.length && /[+#]/.test(s.san[s.san.length - 1]) ? 'good' : s.last.cap ? 'pop' : 'place');
    if (s.over && !wasOver) later(showReport, first ? 100 : 900);
    first = false;
  });
  return { destroy() { dead = true; timers.forEach(clearTimeout); if (report) report.close(); root.remove(); } };
}

function cover() {
  const at2 = (v, x, y, sc) => '<g transform="translate(' + x + ' ' + y + ') scale(' + sc + ')">' + pieceSVG(v).replace(/^<svg[^>]*>|<\/svg>$/g, '') + '</g>';
  let o = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>' + GRADS +
    '<radialGradient id="chbg" cx=".5" cy=".2" r=".95"><stop offset="0" stop-color="#8a6a4a"/><stop offset="1" stop-color="#1c120a"/></radialGradient></defs><rect width="512" height="512" fill="url(#chbg)"/>';
  // board in perspective
  const px = (c, r) => { const t = r / 6, w = 300 + 300 * t; return (256 - w / 2 + w * c / 6).toFixed(1) + ',' + (290 + 210 * t * (.65 + .35 * t)).toFixed(1); };
  for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) o += '<polygon points="' + [px(c, r), px(c + 1, r), px(c + 1, r + 1), px(c, r + 1)].join(' ') + '" fill="' + ((r + c) & 1 ? '#9b6a45' : '#e8d3b0') + '"/>';
  const sh = (x, y, w) => '<ellipse cx="' + x + '" cy="' + y + '" rx="' + w + '" ry="' + w * .22 + '" fill="#000" opacity=".35"/>';
  o += sh(168, 372, 62) + at2(-5, 80, 215, 1.75) + sh(380, 388, 50) + at2(-2, 310, 258, 1.4) + sh(262, 454, 100) + at2(6, 122, 172, 2.8) + sh(98, 462, 52) + at2(1, 26, 336, 1.38);
  return o + '</svg>';
}

const G = {
  id: 'chess', title: 'Chess', tagline: 'The full game. Five bot levels.',
  how: 'Standard chess rules, including castling, en passant and promotion. Tap or drag a piece to move it. Checkmate the king to win; stalemate, threefold repetition and the 50-move rule are draws.',
  colors: ['#8b5a33', '#2a180c'], kind: 'turn', cat: 'classic', players: { min: 2, max: 2 }, modes: ['ai', 'local', 'party'], pace: 700,
  options: [
    { id: 'hints', label: 'Show legal moves', hint: 'Dots on the squares a picked piece can go to', type: 'toggle', default: true },
    { id: 'last', label: 'Mark the last move', hint: 'Highlight the two squares of the previous move', type: 'toggle', default: false },
    { id: 'undo', label: 'Allow undo vs computer', hint: 'Take back your last move', type: 'toggle', default: true }
  ],
  cover, mount,
  engine: { fromFEN, perft, legal, posOf, make, think, sanOf, keyOf },
  init(players) {
    const P = fromFEN('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0');
    return { b: Array.from(P.b), turn: 0, cr: 15, ep: -1, hm: 0, hist: { [keyOf(P)]: 1 }, san: [], last: null, n: 0, over: false, win: -1, why: '',
      mat: [[39, 39]], caps: [0, 0], checks: [0, 0], t0: Date.now(), t1: 0, nm: players.slice(0, 2).map(p => String(p.name || 'Player')) };
  },
  action(s, p, a) {
    if (!a || s.over || (p !== 0 && p !== 1)) return null;
    if (a.k === 'resign') { s.over = true; s.win = 1 - p; s.why = 'resign'; s.t1 = Date.now(); s.n++; s.last = null; return s; }
    if (p !== s.turn) return null;
    const P = posOf(s.b, s.turn ? -1 : 1, s.cr, s.ep); P.hm = s.hm;
    const list = legal(P);
    const m = list.find(x => (x & 63) === a.f && ((x >> 6) & 63) === a.t && (!((x >> 12) & 7) || ((x >> 12) & 7) === (a.pr || 5)));
    if (m == null) return null;
    const san = sanOf(P, m, list), fl = m >> 15, mover = P.side;
    const u = make(P, m);
    const cap = !!u.cap;
    s.b = Array.from(P.b); s.turn = 1 - s.turn; s.cr = P.cr; s.ep = P.ep; s.hm = P.hm;
    s.last = { f: a.f, t: a.t, cap, ct: fl === 1 ? a.t + 8 * mover : -1, rf: fl === 2 ? (a.t > a.f ? a.f + 3 : a.f - 4) : -1, rt: fl === 2 ? (a.t > a.f ? a.f + 1 : a.f - 1) : -1, pr: (m >> 12) & 7 };
    s.san.push(san); s.n++;
    if (cap) s.caps[p]++;
    const mat = [0, 0]; for (const v of s.b) if (v) mat[v > 0 ? 0 : 1] += VAL[Math.abs(v)] / 100;
    s.mat.push(mat.map(Math.round));
    const chk = inCheck(P, P.side);
    if (chk) s.checks[p]++;
    if (!s.hm) s.hist = {};
    const key = keyOf(P);
    s.hist[key] = (s.hist[key] || 0) + 1;
    if (!legal(P).length) { s.over = true; s.win = chk ? p : -1; s.why = chk ? 'mate' : 'stalemate'; }
    else if (deadMaterial(s.b)) { s.over = true; s.why = 'material'; }
    else if (s.hist[key] >= 3) { s.over = true; s.why = 'repetition'; }
    else if (s.hm >= 100) { s.over = true; s.why = 'fifty'; }
    if (s.over) s.t1 = Date.now();
    return s;
  },
  ai(s, p, diff, ms) {
    if (s.over || p !== s.turn) return null;
    const P = posOf(s.b, s.turn ? -1 : 1, s.cr, s.ep); P.hm = s.hm;
    const m = think(P, s.hist, diff == null ? 3 : diff, ms);
    return m == null ? null : { f: m & 63, t: (m >> 6) & 63, pr: ((m >> 12) & 7) || undefined };
  },
  result(s) {
    if (!s.over) return null;
    const why = { stalemate: 'Draw by stalemate', material: 'Draw. Not enough pieces to mate', repetition: 'Draw by repetition', fifty: 'Draw by the 50-move rule' };
    if (s.win < 0) return { winner: null, draw: true, text: why[s.why] };
    return { winner: s.win, draw: false, text: s.why === 'mate' ? s.nm[s.win] + ' wins by checkmate' : s.nm[1 - s.win] + ' resigned' };
  }
};
withUndo(G);
Arcade.register(G);
})();
