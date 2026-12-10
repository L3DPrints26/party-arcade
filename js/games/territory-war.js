/* Territory War: Risk-like conquest on six abstract maps. Place armies, attack neighbors, move once, hold regions for bonus armies.
   Battles use dice or a fixed rule. G.sim is pure so tests can play whole games and rank the five bot levels. */
(function(){
  'use strict';
  const COLORS = ['#c4503e', '#3b6ea8', '#4d8a5c', '#e3b23c'], INK = '#1a1a1a', SHAPES = ['circle', 'square', 'triangle', 'diamond'];
  const BW = 100, BH = 120, MIN = 12.5;

  /* ---------- maps: clusters of points, linked by a planar neighbor rule (no crossing lines) ---------- */
  const mulberry = a => () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const C = (cx, cy, rx, ry, n) => ({ cx, cy, rx, ry, n });
  const DEFS = [
    { name: 'Four Corners', seed: 3, len: 40, cl: [C(26, 28, 17, 16, 5), C(74, 28, 17, 16, 5), C(26, 92, 17, 16, 5), C(74, 92, 17, 16, 5), C(50, 60, 14, 12, 4)] },
    { name: 'Twin Isles', seed: 7, len: 38, cl: [C(50, 25, 28, 14, 8), C(50, 95, 28, 14, 8), C(50, 60, 20, 8, 4)] },
    { name: 'Ring Road', seed: 5, len: 38, cl: [C(50, 17, 17, 9, 3), C(82, 42, 12, 15, 4), C(82, 82, 12, 15, 4), C(50, 103, 17, 9, 3), C(18, 82, 12, 15, 4), C(18, 42, 12, 15, 4)] },
    { name: 'The Spine', seed: 9, len: 36, cl: [C(50, 15, 24, 8, 4), C(50, 40, 24, 8, 4), C(50, 65, 24, 8, 4), C(50, 90, 24, 8, 4), C(50, 111, 20, 6, 3)] },
    { name: 'Hub and Arms', seed: 2, len: 40, cl: [C(50, 60, 19, 19, 6), C(50, 16, 20, 9, 4), C(88, 60, 8, 22, 4), C(50, 104, 20, 9, 4), C(12, 60, 8, 22, 4)] },
    { name: 'Archipelago', seed: 12, len: 46, cl: [C(22, 18, 15, 12, 3), C(76, 22, 16, 12, 3), C(50, 48, 15, 11, 3), C(18, 74, 14, 13, 3), C(80, 74, 14, 13, 3), C(32, 104, 16, 9, 3), C(72, 108, 16, 8, 3)] }
  ];
  const MAPS = DEFS.map(build);
  function build(def){
    const r = mulberry(def.seed), pts = [], reg = [];
    def.cl.forEach((c, ri) => {
      let placed = 0, tries = 0;
      while (placed < c.n && tries++ < 5000) {
        const a = r() * 6.2832, d = Math.sqrt(r()), x = c.cx + Math.cos(a) * d * c.rx, y = c.cy + Math.sin(a) * d * c.ry;
        if (x < 7 || x > 93 || y < 7 || y > 113) continue;
        if (pts.every(q => Math.hypot(q[0] - x, q[1] - y) >= MIN)) { pts.push([x, y]); reg.push(ri); placed++; }
      }
    });
    const n = pts.length, nb = Array.from({ length: n }, () => []);
    const link = (i, j) => { if (nb[i].indexOf(j) < 0) { nb[i].push(j); nb[j].push(i); } };
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const d2 = (pts[i][0] - pts[j][0]) ** 2 + (pts[i][1] - pts[j][1]) ** 2;
      if (d2 > def.len * def.len) continue;
      const mx = (pts[i][0] + pts[j][0]) / 2, my = (pts[i][1] + pts[j][1]) / 2;
      let ok = true;
      for (let k = 0; k < n && ok; k++) if (k !== i && k !== j && (pts[k][0] - mx) ** 2 + (pts[k][1] - my) ** 2 < d2 / 4) ok = false;
      if (ok) link(i, j);
    }
    // join any separate pieces with their shortest link
    for (let guard = 0; guard < 20; guard++) {
      const comp = new Array(n).fill(-1); let cc = 0;
      for (let i = 0; i < n; i++) if (comp[i] < 0) { const st = [i]; comp[i] = cc; while (st.length) { const v = st.pop(); for (const w of nb[v]) if (comp[w] < 0) { comp[w] = cc; st.push(w); } } cc++; }
      if (cc === 1) break;
      let best = null;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (comp[i] !== comp[j]) { const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]); if (!best || d < best[0]) best = [d, i, j]; }
      link(best[1], best[2]);
    }
    const regs = def.cl.map((c, ri) => { const nodes = []; reg.forEach((x, i) => { if (x === ri) nodes.push(i); }); return { nodes, bonus: Math.max(2, Math.round(nodes.length / 2)) }; });
    return { name: def.name, pts, reg, nb, regs, n };
  }

  /* ---------- dice odds (for rules and for bots) ---------- */
  const rollTable = {};
  function rolls(ad, dd){
    const key = ad * 3 + dd; if (rollTable[key]) return rollTable[key];
    const agg = {}, total = Math.pow(6, ad + dd);
    for (let c = 0; c < total; c++) {
      let x = c; const A = [], D = [];
      for (let i = 0; i < ad; i++) { A.push(1 + x % 6); x = Math.floor(x / 6); }
      for (let i = 0; i < dd; i++) { D.push(1 + x % 6); x = Math.floor(x / 6); }
      A.sort((p, q) => q - p); D.sort((p, q) => q - p);
      let al = 0, dl = 0;
      for (let i = 0; i < Math.min(ad, dd); i++) { if (A[i] > D[i]) dl++; else al++; }
      const k = al + ',' + dl; agg[k] = (agg[k] || 0) + 1 / total;
    }
    return (rollTable[key] = Object.keys(agg).map(k => { const [al, dl] = k.split(',').map(Number); return [al, dl, agg[k]]; }));
  }
  const memo = {};
  // chance that `a` attackers wipe out `d` defenders when attacking until one side is done
  function winProb(a, d){
    a = Math.min(a, 60); d = Math.min(d, 60);
    if (d <= 0) return 1; if (a <= 0) return 0;
    const key = a * 100 + d; if (memo[key] != null) return memo[key];
    let s = 0;
    for (const [al, dl, p] of rolls(Math.min(3, a), Math.min(2, d))) s += p * winProb(a - al, d - dl);
    return (memo[key] = s);
  }

  const lmemo = {};
  function lossExp(a, d){
    a = Math.min(a, 60); d = Math.min(d, 60);
    if (d <= 0 || a <= 0) return 0;
    const key = a * 100 + d; if (lmemo[key] != null) return lmemo[key];
    let s = 0;
    for (const [al, dl, p] of rolls(Math.min(3, a), Math.min(2, d))) s += p * (al + lossExp(a - al, d - dl));
    return (lmemo[key] = s);
  }

  /* ---------- rules ---------- */
  const rnd = s => { s.seed = (s.seed + 0x6D2B79F5) >>> 0; let t = s.seed; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const die = s => 1 + Math.floor(rnd(s) * 6);
  function init(players, opts){
    opts = opts || {};
    const np = players.length, mi = /^\d$/.test(String(opts.map)) && +opts.map < MAPS.length ? +opts.map : Math.floor(Math.random() * MAPS.length), M = MAPS[mi];
    const want = Math.max(2, Math.min(4, +opts.seats || 4)), active = players.map((p, i) => i);
    for (let i = np - 1; i >= 0 && active.length > want; i--) if (players[i].bot && active.length > 2) active.splice(active.indexOf(i), 1);
    const s = { m: mi, np, mode: opts.battle === 'fixed' ? 'fixed' : 'dice', seed: (Math.random() * 4294967296) >>> 0, own: new Array(M.n).fill(-1), arm: new Array(M.n).fill(1),
      alive: players.map((p, i) => active.indexOf(i) >= 0), turn: active[0], ph: 'd', pool: 0, round: 1, cap: 45, nx: 0, ev: null, moved: false, h: [], over: false };
    const order = Array.from({ length: M.n }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    order.forEach((t, k) => { s.own[t] = active[k % active.length]; });
    for (const p of active) {
      const mine = []; for (let i = 0; i < M.n; i++) if (s.own[i] === p) mine.push(i);
      let extra = 3 * Math.ceil(M.n / active.length) - mine.length;
      while (extra-- > 0) s.arm[mine[Math.floor(rnd(s) * mine.length)]]++;
    }
    s.pool = reinforce(s, s.turn); s.h.push(counts(s));
    return s;
  }
  const counts = s => { const t = new Array(s.np).fill(0); for (const o of s.own) if (o >= 0) t[o]++; return t; };
  const armies = s => { const t = new Array(s.np).fill(0); s.own.forEach((o, i) => { if (o >= 0) t[o] += s.arm[i]; }); return t; };
  function reinforce(s, p){
    const M = MAPS[s.m]; let c = 0; for (const o of s.own) if (o === p) c++;
    let n = Math.max(3, Math.floor(c / 3));
    for (const r of M.regs) if (r.nodes.every(i => s.own[i] === p)) n += r.bonus;
    return n;
  }
  const full = (s, p) => MAPS[s.m].regs.filter(r => r.nodes.every(i => s.own[i] === p));
  function connected(s, from, to, p){
    const M = MAPS[s.m], seen = new Set([from]), st = [from];
    while (st.length) { const v = st.pop(); if (v === to) return true; for (const w of M.nb[v]) if (s.own[w] === p && !seen.has(w)) { seen.add(w); st.push(w); } }
    return false;
  }
  function nextTurn(s){
    let p = s.turn;
    for (let k = 0; k < s.np; k++) { const q = (p + 1) % s.np; if (q <= p) { s.round++; s.h.push(counts(s)); } p = q; if (s.alive[p]) break; }
    s.turn = p; s.ph = 'd'; s.moved = false; s.pool = reinforce(s, p);
  }
  const nbOf = (s, i) => MAPS[s.m].nb[i];
  function canAttack(s, p, f, t){ return s.own[f] === p && s.arm[f] >= 2 && s.own[t] >= 0 && s.own[t] !== p && nbOf(s, f).indexOf(t) >= 0; }
  function action(s, p, a){
    if (!a || s.over || p !== s.turn || !s.alive[p]) return null;
    const ok = x => Number.isInteger(x) && x >= 0 && x < s.own.length;
    if (a.t === 'place') {
      if (s.ph !== 'd' || !ok(a.n) || s.own[a.n] !== p) return null;
      const k = Math.min(s.pool, Math.max(1, Math.floor(a.k || 1)));
      s.arm[a.n] += k; s.pool -= k; s.nx++; s.ev = { k: 'place', n: a.n, c: k, i: s.nx };
      if (s.pool === 0) s.ph = 'a';
      return s;
    }
    if (a.t === 'atk') {
      if (s.ph !== 'a' || !ok(a.f) || !ok(a.n) || !canAttack(s, p, a.f, a.n)) return null;
      const f = a.f, t = a.n, q = s.own[t], ad = [], dd = [];
      let al = 0, dl = 0, conq = false, moveIn = 0;
      if (s.mode === 'fixed') {
        const att = s.arm[f] - 1, def = s.arm[t];
        if (att > def) { conq = true; moveIn = att - def; dl = def; al = def; s.arm[f] = 1; }
        else { dl = att; al = att; s.arm[f] = 1; s.arm[t] = Math.max(1, def - att); }
      } else {
        do {
          const na = Math.min(3, s.arm[f] - 1), nd = Math.min(2, s.arm[t]);
          const A = [], D = []; for (let i = 0; i < na; i++) A.push(die(s)); for (let i = 0; i < nd; i++) D.push(die(s));
          A.sort((x, y) => y - x); D.sort((x, y) => y - x);
          ad.length = 0; dd.length = 0; ad.push(...A); dd.push(...D);
          for (let i = 0; i < Math.min(na, nd); i++) { if (A[i] > D[i]) { s.arm[t]--; dl++; } else { s.arm[f]--; al++; } }
          if (s.arm[t] <= 0) { conq = true; moveIn = Math.min(s.arm[f] - 1, Math.max(na, Math.ceil((s.arm[f] - 1) * .6))); }
        } while (a.all && !conq && s.arm[f] >= 2);
        if (conq) { s.arm[f] -= moveIn; }
      }
      let out = false;
      if (conq) {
        s.own[t] = p; s.arm[t] = Math.max(1, moveIn);
        if (!s.own.some(o => o === q)) { s.alive[q] = false; out = true; }
      }
      s.nx++; s.ev = { k: 'atk', f, n: t, p, q, ad, dd, al, dl, conq, out, i: s.nx };
      return s;
    }
    if (a.t === 'fort') {
      if (s.ph === 'd' || s.moved || !ok(a.f) || !ok(a.n) || a.f === a.n || s.own[a.f] !== p || s.own[a.n] !== p || !connected(s, a.f, a.n, p)) return null;
      const k = Math.min(s.arm[a.f] - 1, Math.max(1, Math.floor(a.k || 1)));
      if (k < 1) return null;
      s.arm[a.f] -= k; s.arm[a.n] += k; s.nx++; s.ev = { k: 'fort', f: a.f, n: a.n, c: k, i: s.nx };
      nextTurn(s);
      return s;
    }
    if (a.t === 'end') {
      if (s.ph === 'd') return null;
      s.nx++;
      if (s.ph === 'a') { s.ph = 'f'; s.ev = { k: 'phase', i: s.nx }; return s; }
      s.ev = { k: 'turn', i: s.nx }; nextTurn(s); return s;
    }
    return null;
  }
  function result(s){
    const live = []; for (let i = 0; i < s.np; i++) if (s.alive[i]) live.push(i);
    const t = counts(s);
    if (live.length === 1) return { winner: live[0], draw: false, text: 'Conquered every territory', scores: t };
    if (s.round > s.cap) {
      const ar = armies(s); let best = live[0];
      for (const i of live) if (t[i] > t[best] || (t[i] === t[best] && ar[i] > ar[best])) best = i;
      return { winner: best, draw: false, text: 'Most territory after ' + s.cap + ' rounds', scores: t };
    }
    return null;
  }

  /* ---------- bots ---------- */
  // rand: chance of a random move, thr: smallest win chance worth attacking, wise: how well it weighs targets, fort: moves reserves up
  const LEVELS = [null,
    { rand: .6, thr: .1, wise: 0, fort: 0, conc: 0, stop: .08 },
    { rand: .3, thr: .35, wise: .3, fort: 0, conc: 0, stop: .05 },
    { rand: .15, thr: .5, wise: .5, fort: 0, conc: .3, stop: .03 },
    { rand: .05, thr: .6, wise: .85, fort: 1, conc: .8, stop: 0, net: .6 },
    { rand: 0, thr: .62, wise: 1.3, fort: 1, conc: 1, stop: 0, net: 1, look: 1 }];
  const pick = a => a[Math.floor(Math.random() * a.length)];
  function chance(s, f, t){ const a = s.arm[f] - 1, d = s.arm[t]; return s.mode === 'fixed' ? (a > d ? 1 : 0) : winProb(a, d); }
  function targetValue(s, p, t, L){
    const M = MAPS[s.m], q = s.own[t], r = M.regs[M.reg[t]];
    let v = 1;
    if (r.nodes.every(i => i === t || s.own[i] === p)) v += 3 * r.bonus * L.wise;
    if (r.nodes.every(i => s.own[i] === q)) v += 2.5 * r.bonus * L.wise;
    let left = 0; for (const o of s.own) if (o === q) left++;
    if (left === 1) v += 3 * L.wise;
    v += 0.4 * L.wise * (s.arm[t] < 3 ? 1 : 0);
    return v;
  }
  function attacks(s, p){
    const out = [];
    s.own.forEach((o, f) => { if (o === p && s.arm[f] >= 2) for (const t of nbOf(s, f)) if (s.own[t] >= 0 && s.own[t] !== p) out.push([f, t]); });
    return out;
  }
  // expected gain of putting k more armies on f: follow the stack through the weakest worthwhile neighbors
  function plan(s, p, f, k, L){
    const arm = s.arm.slice(), own = s.own.slice(); arm[f] += k;
    let at = f, stack = arm[f] - 1, gain = 0;
    for (let step = 0; step < 6 && stack >= 2; step++) {
      let best = null, bv = 0;
      for (const t of nbOf(s, at)) {
        if (own[t] < 0 || own[t] === p) continue;
        const d = arm[t], pw = s.mode === 'fixed' ? (stack > d ? 1 : 0) : winProb(stack, d);
        if (pw < .55) continue;
        const loss = s.mode === 'fixed' ? d : lossExp(stack, d);
        const v = pw * (2 + targetValue({ m: s.m, own, arm, mode: s.mode }, p, t, L) * 1.2) - loss * .8;
        if (v > bv) { bv = v; best = [t, loss]; }
      }
      if (!best) break;
      gain += bv; const [t, loss] = best;
      stack = Math.max(0, Math.round((stack - loss) * .6)); own[t] = p; arm[t] = Math.max(1, stack); at = t;
    }
    return gain;
  }
  function ai(s, p, diff){
    const L = LEVELS[Math.max(1, Math.min(5, diff || 3))], M = MAPS[s.m], R = Math.random;
    if (s.ph === 'd') {
      const mine = []; s.own.forEach((o, i) => { if (o === p) mine.push(i); });
      const front = mine.filter(i => nbOf(s, i).some(w => s.own[w] !== p && s.own[w] >= 0));
      if (R() < L.rand || !front.length) return { t: 'place', n: pick(front.length && R() < .7 ? front : mine), k: R() < .5 ? s.pool : 1 + Math.floor(R() * s.pool) };
      let best = null, bv = -1e9;
      if (L.look) {
        for (const f of front) { const v = plan(s, p, f, s.pool, L) + R() * .3; if (v > bv) { bv = v; best = f; } }
        if (bv > 0.5) return { t: 'place', n: best, k: s.pool };
        bv = -1e9;
      }
      for (const f of front) {
        let v = 0;
        for (const t of nbOf(s, f)) if (s.own[t] >= 0 && s.own[t] !== p) {
          const k = Math.max(1, s.pool), pw = chance({ arm: s.arm.map((x, i) => i === f ? x + k : x), mode: s.mode }, f, t);
          v = Math.max(v, pw * targetValue(s, p, t, L) * (1 + L.conc * .3) - (1 - pw) * .4);
        }
        // a wise bot also covers weak spots under threat
        let threat = 0; for (const t of nbOf(s, f)) if (s.own[t] >= 0 && s.own[t] !== p) threat += s.arm[t];
        v += L.wise * Math.max(0, threat - s.arm[f]) * .12 + R() * (1.2 - Math.min(1, L.wise));
        if (v > bv) { bv = v; best = f; }
      }
      const chunk = L.conc >= 1 ? s.pool : Math.max(1, Math.ceil(s.pool / 2));
      return { t: 'place', n: best, k: chunk };
    }
    if (s.ph === 'a') {
      const list = attacks(s, p);
      if (!list.length || R() < L.stop) return { t: 'end' };
      if (R() < L.rand) { const c = pick(list); return { t: 'atk', f: c[0], n: c[1], all: true }; }
      let best = null, bv = 0;
      for (const [f, t] of list) {
        const pw = chance(s, f, t);
        if (pw < L.thr) continue;
        let v = pw * targetValue(s, p, t, L);
        if (L.net) {
          const a = s.arm[f] - 1, d = s.arm[t], loss = s.mode === 'fixed' ? Math.min(a, d) : lossExp(a, d);
          v = pw * (2 + targetValue(s, p, t, L) * 1.2) - loss * L.net * .85;
          if (L.look) { // keep a defender behind when the origin still faces enemies
            const exposed = nbOf(s, f).some(w => w !== t && s.own[w] >= 0 && s.own[w] !== p);
            if (exposed && s.arm[f] - 1 - loss < 3) v -= 1.2;
          }
        }
        if (L.wise) v -= (s.arm[f] - 1 - s.arm[t] < 1 ? .3 : 0) * L.wise;
        v += R() * (1.3 - L.wise) * .5;
        if (v > bv) { bv = v; best = [f, t]; }
      }
      return best ? { t: 'atk', f: best[0], n: best[1], all: true } : { t: 'end' };
    }
    // move reserves once
    if (!L.fort) return { t: 'end' };
    let bestMove = null, bs = 0;
    s.own.forEach((o, f) => {
      if (o !== p || s.arm[f] < 2) return;
      const hasFoe = nbOf(s, f).some(w => s.own[w] >= 0 && s.own[w] !== p);
      if (hasFoe) return;
      s.own.forEach((o2, t) => {
        if (o2 !== p || t === f || !nbOf(s, t).some(w => s.own[w] >= 0 && s.own[w] !== p) || !connected(s, f, t, p)) return;
        let threat = 0; for (const w of nbOf(s, t)) if (s.own[w] >= 0 && s.own[w] !== p) threat += s.arm[w];
        const sc = (s.arm[f] - 1) + threat - s.arm[t];
        if (sc > bs) { bs = sc; bestMove = { t: 'fort', f, n: t, k: s.arm[f] - 1 }; }
      });
    });
    return bestMove || { t: 'end' };
  }

  /* ---------- screen ---------- */
  const CSS = `.g-territory-war .tw-chips{flex:none;display:flex;justify-content:center;gap:6px;padding:8px 8px 0;flex-wrap:wrap}
.g-territory-war .tw-chip{display:flex;align-items:center;gap:6px;padding:3px 9px 3px 5px;border:1.5px solid #d9d4c8;border-radius:999px;background:#fff;font:600 12px system-ui,sans-serif;color:#1a1a1a;max-width:48%}
.g-territory-war .tw-chip svg{width:16px;height:16px;flex:none}
.g-territory-war .tw-chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.g-territory-war .tw-chip b{font:700 13px Georgia,serif;font-variant-numeric:tabular-nums}
.g-territory-war .tw-chip.turn{border-color:#1a1a1a;box-shadow:inset 0 0 0 1px #1a1a1a}
.g-territory-war .tw-chip.out{opacity:.35;text-decoration:line-through}
.g-territory-war .kit-stage{padding:4px}
.g-territory-war .kit-note{min-height:24px;font-weight:600;color:#1a1a1a;padding-top:6px}
.g-territory-war .tw-dice{position:absolute;left:8px;top:6px;display:flex;flex-direction:column;gap:3px;padding:6px 8px;border:1.5px solid #1a1a1a;border-radius:8px;background:#fff;font:600 11px system-ui,sans-serif;pointer-events:none;opacity:0;transition:opacity .15s}
.g-territory-war .tw-dice.on{opacity:1}
.g-territory-war .tw-dice div{display:flex;align-items:center;gap:4px}
.g-territory-war .tw-dice i{display:inline-block;width:18px;height:18px;border:1.5px solid #1a1a1a;border-radius:4px;text-align:center;font:700 12px/15px Georgia,serif;font-style:normal;color:#fff}
.g-territory-war .tw-dice i.lose{opacity:.35}
.g-territory-war .kit-btn.sm{min-width:60px;padding:0 12px}`;

  function shapePath(g, kind, x, y, r){
    g.beginPath();
    if (kind === 'circle') g.arc(x, y, r, 0, 7);
    else if (kind === 'square') g.rect(x - r * .86, y - r * .86, r * 1.72, r * 1.72);
    else if (kind === 'triangle') { g.moveTo(x, y - r * 1.08); g.lineTo(x + r * 1.02, y + r * .78); g.lineTo(x - r * 1.02, y + r * .78); g.closePath(); }
    else { g.moveTo(x, y - r * 1.1); g.lineTo(x + r * 1.1, y); g.lineTo(x, y + r * 1.1); g.lineTo(x - r * 1.1, y); g.closePath(); }
  }
  function shapeSvg(i){
    const c = COLORS[i], k = SHAPES[i], st = `fill="${c}" stroke="${INK}" stroke-width="2"`;
    const body = k === 'circle' ? `<circle cx="8" cy="8" r="6" ${st}/>` : k === 'square' ? `<rect x="2.5" y="2.5" width="11" height="11" ${st}/>` : k === 'triangle' ? `<path d="M8 1.5L14.5 13.5H1.5z" ${st}/>` : `<path d="M8 1L15 8L8 15L1 8z" ${st}/>`;
    return `<svg viewBox="0 0 16 16">${body}</svg>`;
  }

  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit, k = kit.frame(el); k.root.classList.add('g-territory-war');
    const chips = document.createElement('div'); chips.className = 'tw-chips'; k.root.insertBefore(chips, k.stage);
    const dice = document.createElement('div'); dice.className = 'tw-dice'; k.stage.append(dice);
    const how = A.ui.howTo(el, { title: 'Territory War', key: 'territory-war', steps: ['Each turn: place your new armies, attack neighbors, then move reserves once.', 'Tap one of your territories with 2+ armies, then a touching enemy territory to attack. Dice: higher rolls win. Fixed: the bigger force wins.', 'Own every territory of a region to get its bonus armies each turn.', 'Knock out all rivals, or hold the most territory when the rounds run out.'] });
    let cur = null, sel = -1, hover = -1, raf = 0, anim = [], placeN = 1, blitz = true, lastNx = -1, doneShown = false, rep = null, flash = {}, O = ctx.opts || {};
    const chipEls = [];
    for (let i = 0; i < ctx.players.length; i++) {
      const c = document.createElement('div'); c.className = 'tw-chip'; c.innerHTML = shapeSvg(i % 4);
      const nm = document.createElement('span'); nm.textContent = ctx.name(i) + (ctx.me === i && ctx.name(i) !== 'You' ? ' (you)' : '');
      const n = document.createElement('b'); c.append(nm, n); chips.append(c); chipEls.push({ c, n });
    }
    const cv = kit.canvas(k.stage, draw, BW / BH);

    function draw(g, w, h){
      g.clearRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
      if (!cur) return;
      const M = MAPS[cur.m], u = w / BW, R = 5.4 * u, now = performance.now();
      // land under each region
      M.regs.forEach((r, ri) => {
        g.fillStyle = ri % 2 ? '#efe9d8' : '#e7e0cc';
        for (const i of r.nodes) { g.beginPath(); g.arc(M.pts[i][0] * u, M.pts[i][1] * u, R * 1.7, 0, 7); g.fill(); }
        for (const i of r.nodes) for (const j of M.nb[i]) if (M.reg[j] === ri && j > i) { g.lineWidth = R * 3.2; g.strokeStyle = g.fillStyle; g.lineCap = 'round'; g.beginPath(); g.moveTo(M.pts[i][0] * u, M.pts[i][1] * u); g.lineTo(M.pts[j][0] * u, M.pts[j][1] * u); g.stroke(); }
      });
      g.lineCap = 'butt';
      g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath();
      for (let i = 0; i < M.n; i++) for (const j of M.nb[i]) if (j > i) { g.moveTo(M.pts[i][0] * u, M.pts[i][1] * u); g.lineTo(M.pts[j][0] * u, M.pts[j][1] * u); }
      g.stroke();
      // region bonus tags sit just outside each region
      g.font = '700 ' + Math.round(u * 3.6) + 'px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      M.regs.forEach(r => {
        let cx = 0, cy = 0; for (const i of r.nodes) { cx += M.pts[i][0]; cy += M.pts[i][1]; } cx /= r.nodes.length; cy /= r.nodes.length;
        let far = 0; for (const i of r.nodes) far = Math.max(far, Math.hypot(M.pts[i][0] - cx, M.pts[i][1] - cy));
        let dx = cx - 50, dy = cy - 60, dl = Math.hypot(dx, dy) || 1; if (dl < 6) { dx = 0; dy = -1; dl = 1; }
        const tx = Math.max(6, Math.min(94, cx + dx / dl * (far + 8))), ty = Math.max(4, Math.min(116, cy + dy / dl * (far + 8)));
        const owner = r.nodes.every(i => cur.own[i] === cur.own[r.nodes[0]]) ? cur.own[r.nodes[0]] : -1;
        const tw = u * 8, th = u * 5;
        g.fillStyle = owner >= 0 ? COLORS[owner] : '#faf8f3'; g.strokeStyle = INK; g.lineWidth = 1.6;
        g.beginPath(); g.rect(tx * u - tw / 2, ty * u - th / 2, tw, th); g.fill(); g.stroke();
        g.fillStyle = owner >= 0 && owner !== 3 ? '#fff' : INK; g.fillText('+' + r.bonus, tx * u, ty * u + 1);
      });
      // targets
      const targets = new Set();
      if (O.targets !== false) {
      if (sel >= 0 && cur.ph === 'a') for (const t of M.nb[sel]) if (canAttack(cur, cur.turn, sel, t)) targets.add(t);
      if (sel >= 0 && cur.ph === 'f') cur.own.forEach((o, t) => { if (o === cur.turn && t !== sel && connected(cur, sel, t, cur.turn)) targets.add(t); });
      }
      for (let i = 0; i < M.n; i++) {
        const o = cur.own[i], x = M.pts[i][0] * u, y = M.pts[i][1] * u;
        let r = R; const fl = flash[i]; if (fl) { const a = Math.min(1, (now - fl) / 380); r = R * (1 + .35 * Math.sin(a * Math.PI)); if (a >= 1) delete flash[i]; }
        shapePath(g, SHAPES[o], x, y, r); g.fillStyle = COLORS[o]; g.fill(); g.lineWidth = 2.6; g.strokeStyle = INK; g.stroke();
        if (i === sel) { shapePath(g, SHAPES[o], x, y, r + 5); g.lineWidth = 3; g.stroke(); }
        else if (targets.has(i)) { g.setLineDash([4, 3]); shapePath(g, SHAPES[o], x, y, r + 5); g.lineWidth = 2.2; g.strokeStyle = COLORS[cur.turn]; g.stroke(); g.setLineDash([]); }
        g.font = '700 ' + Math.round(u * 5.2) + 'px Georgia,serif'; g.lineWidth = 3.4; g.strokeStyle = INK; g.strokeText(String(cur.arm[i]), x, y + 1); g.fillStyle = '#fff'; g.fillText(String(cur.arm[i]), x, y + 1);
      }
      // attack line
      for (const a of anim) {
        const t = Math.min(1, (now - a.t0) / 420), f = M.pts[a.f], to = M.pts[a.n];
        g.strokeStyle = COLORS[a.p]; g.lineWidth = 4; g.beginPath(); g.moveTo(f[0] * u, f[1] * u); g.lineTo((f[0] + (to[0] - f[0]) * t) * u, (f[1] + (to[1] - f[1]) * t) * u); g.stroke();
      }
    }
    function legalSel(i){ return cur && cur.own[i] === cur.turn; }
    function buttons(){
      const mine = cur && !result(cur) && ctx.isMine(cur.turn), list = [];
      list.push({ label: 'Rules', onClick: () => how.show() });
      if (mine && cur.ph === 'd') for (const n of [1, 5, 'All']) list.push({ label: 'Place ' + n, on: placeN === n, onClick: () => { placeN = n; buttons(); } });
      if (mine && cur.ph === 'a') { if (cur.mode === 'dice') list.push({ label: blitz ? 'Roll to the end' : 'One roll', onClick: () => { blitz = !blitz; buttons(); } }); list.push({ label: 'End attacks', primary: true, onClick: () => { sel = -1; ctx.send({ t: 'end' }); } }); }
      if (mine && cur.ph === 'f') list.push({ label: 'End turn', primary: true, onClick: () => { sel = -1; ctx.send({ t: 'end' }); } });
      k.buttons(list);
    }
    function info(){
      if (!cur) return;
      const t = counts(cur), res = result(cur);
      chipEls.forEach((c, i) => { c.c.style.display = cur.alive[i] || t[i] ? '' : 'none'; c.n.textContent = String(t[i]); c.c.classList.toggle('turn', !res && cur.turn === i); c.c.classList.toggle('out', !cur.alive[i]); });
      const who = ctx.me === cur.turn && ctx.me >= 0 ? 'Your' : ctx.name(cur.turn) + "'s";
      const mine = ctx.isMine(cur.turn) && !(ctx.players[cur.turn] || {}).bot;
      let msg = '';
      if (res) msg = res.text + ': ' + ctx.name(res.winner) + ' wins';
      else if (cur.ph === 'd') msg = who + ' turn: place ' + cur.pool + (cur.pool === 1 ? ' army' : ' armies') + (mine ? '. Tap a territory.' : '');
      else if (cur.ph === 'a') msg = who + ' turn: attack' + (mine ? '. Tap yours, then a neighbor.' : '');
      else msg = who + ' turn: move reserves once' + (mine ? ' or end turn.' : '');
      k.note(msg);
      buttons();
    }
    function showDice(ev){
      if (!ev.ad.length) { dice.classList.remove('on'); return; }
      const row = (arr, col, lose) => `<div>${arr.map((d, i) => `<i class="${i < lose ? '' : ''}" style="background:${col}">${d}</i>`).join('')}</div>`;
      dice.innerHTML = row(ev.ad, COLORS[ev.p], 0) + row(ev.dd, COLORS[ev.q], 0) + `<div>${ev.conq ? 'Taken' : 'Lost ' + ev.al + ', killed ' + ev.dl}</div>`;
      dice.classList.add('on'); clearTimeout(showDice.t); showDice.t = setTimeout(() => dice.classList.remove('on'), 2200);
    }
    function finish(){
      if (doneShown) return; const res = result(cur); if (!res) return; doneShown = true;
      const win = res.winner === ctx.me || ctx.me < 0;
      ctx.sfx(win ? 'win' : 'lose');
      if (ctx.me >= 0) { const rec = ctx.save.get('rec', { w: 0, l: 0 }); rec[win ? 'w' : 'l']++; ctx.save.set('rec', rec); }
      const rec = ctx.save.get('rec', { w: 0, l: 0 }), t = counts(cur);
      const series = ctx.players.map((p, i) => ({ name: ctx.name(i), color: COLORS[i], data: cur.h.map(r => r[i]) })).filter((x, i) => cur.alive[i] || x.data.some(v => v));
      rep = A.ui.report(el, { title: ctx.name(res.winner) + ' wins', sub: res.text, series, xLabel: 'round', yLabel: 'territories', stats: [['Rounds', Math.min(cur.round, cur.cap)], ['Your territories', ctx.me >= 0 ? t[ctx.me] : t[res.winner]], ['Your record', rec.w + '-' + rec.l]], buttons: [] });
    }
    ctx.onState((s, prev) => {
      cur = JSON.parse(JSON.stringify(s));
      if (!prev || s.nx < lastNx) { doneShown = false; if (rep) { rep.close(); rep = null; } sel = -1; anim = []; }
      if (s.ev && s.nx !== lastNx) {
        const ev = s.ev;
        if (ev.k === 'atk') { anim.push({ f: ev.f, n: ev.n, p: ev.p, t0: performance.now() }); ctx.sfx(ev.conq ? 'good' : 'tap'); showDice(ev); if (O.mark) flash[ev.n] = performance.now(); if (ev.out) ctx.sfx('lose'); }
        else if (ev.k === 'place') { ctx.sfx('place'); if (O.mark) flash[ev.n] = performance.now(); }
        else if (ev.k === 'fort') { ctx.sfx('whoosh'); if (O.mark) flash[ev.n] = performance.now(); }
        else if (ev.k === 'turn' || ev.k === 'phase') ctx.sfx('tick');
      }
      lastNx = s.nx;
      if (sel >= 0 && (cur.own[sel] !== cur.turn || (cur.ph === 'a' && cur.arm[sel] < 2) || cur.ph === 'd')) sel = -1;
      info(); cv.redraw(); finish();
    });
    function frame(){ raf = requestAnimationFrame(frame); const now = performance.now(); anim = anim.filter(a => now - a.t0 < 520); if (anim.length || Object.keys(flash).length) cv.redraw(); }
    const nodeAt = e => {
      const p = cv.point(e), M = MAPS[cur.m], u = cv.w / BW; let best = -1, bd = 9 * u;
      for (let i = 0; i < M.n; i++) { const d = Math.hypot(M.pts[i][0] * u - p.x, M.pts[i][1] * u - p.y); if (d < bd) { bd = d; best = i; } }
      return best;
    };
    cv.el.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (!cur || result(cur) || !ctx.isMine(cur.turn) || (ctx.players[cur.turn] || {}).bot) return;
      const i = nodeAt(e), p = cur.turn;
      if (i < 0) { sel = -1; cv.redraw(); return; }
      const bad = () => { ctx.sfx('bad'); flash[i] = performance.now(); };
      if (cur.ph === 'd') {
        if (cur.own[i] !== p) return bad();
        const n = placeN === 'All' ? cur.pool : Math.min(placeN, cur.pool);
        ctx.send({ t: 'place', n: i, k: n });
      } else if (cur.ph === 'a') {
        if (cur.own[i] === p) { if (cur.arm[i] < 2) return bad(); sel = sel === i ? -1 : i; ctx.sfx('tap'); cv.redraw(); }
        else if (sel >= 0 && canAttack(cur, p, sel, i)) ctx.send({ t: 'atk', f: sel, n: i, all: cur.mode === 'dice' && blitz });
        else bad();
      } else {
        if (sel < 0) { if (cur.own[i] !== p || cur.arm[i] < 2) return bad(); sel = i; ctx.sfx('tap'); cv.redraw(); }
        else if (i === sel) { sel = -1; cv.redraw(); }
        else if (cur.own[i] === p && connected(cur, sel, i, p)) { const f = sel; sel = -1; ctx.send({ t: 'fort', f, n: i, k: cur.arm[f] - 1 }); }
        else bad();
      }
    });
    raf = requestAnimationFrame(frame);
    return { destroy(){ cancelAnimationFrame(raf); clearTimeout(showDice.t); if (rep) rep.close(); how.close(); cv.destroy(); k.destroy(); } };
  }

  function cover(){
    const M = MAPS[0], u = 4.2, ox = 46, oy = 10, own = [0, 1, 0, 2, 1, 1, 0, 2, 2, 0, 1, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1];
    let r = '<rect width="512" height="512" fill="#faf8f3"/>';
    for (let i = 0; i < M.n; i++) for (const j of M.nb[i]) if (j > i) r += `<line x1="${ox + M.pts[i][0] * u}" y1="${oy + M.pts[i][1] * u}" x2="${ox + M.pts[j][0] * u}" y2="${oy + M.pts[j][1] * u}" stroke="#1a1a1a" stroke-width="5"/>`;
    for (let i = 0; i < M.n; i++) {
      const x = ox + M.pts[i][0] * u, y = oy + M.pts[i][1] * u, o = own[i] % 3, c = COLORS[o], st = `fill="${c}" stroke="#1a1a1a" stroke-width="6"`;
      r += o === 0 ? `<circle cx="${x}" cy="${y}" r="26" ${st}/>` : o === 1 ? `<rect x="${x - 23}" y="${y - 23}" width="46" height="46" ${st}/>` : `<path d="M${x} ${y - 29}L${x + 28} ${y + 22}H${x - 28}z" ${st}/>`;
    }
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade) { if (window.Arcade.css) window.Arcade.css(CSS); if (window.Arcade.kit && window.Arcade.kit.paper) window.Arcade.kit.paper.add('territory-war'); }
  Arcade.register({
    id: 'territory-war', title: 'Territory War', tagline: 'Claim regions. Take the map.', cat: 'classic', pace: 450,
    how: 'Each turn place new armies, attack touching territories, then move reserves once. Own a whole region for bonus armies. Fight with dice or with a fixed rule where the bigger force wins. Last player standing, or most territory after 45 rounds, wins.',
    colors: ['#4d8a5c', '#1f3a27'], kind: 'turn', players: { min: 2, max: 4 }, modes: ['ai', 'local', 'party'],
    options: [
      { id: 'map', label: 'Map', hint: 'Six different layouts', type: 'select', choices: [{ v: 'r', label: 'Random' }].concat(DEFS.map((d, i) => ({ v: String(i), label: d.name }))), default: 'r' },
      { id: 'battle', label: 'Battles', hint: 'Dice are lucky. Fixed is pure planning.', type: 'select', choices: [{ v: 'dice', label: 'Dice' }, { v: 'fixed', label: 'Fixed' }], default: 'dice' },
      { id: 'seats', label: 'Players vs computer', hint: 'Total seats when playing the computer', type: 'select', choices: [{ v: 2, label: '2' }, { v: 3, label: '3' }, { v: 4, label: '4' }], default: 4 },
      { id: 'targets', label: 'Show where I can attack', hint: 'Dashed outlines on the territories you can reach.', type: 'toggle', default: true },
      { id: 'mark', label: 'Mark the last move', hint: 'Briefly pulses the territory that was just played.', type: 'toggle', default: false }
    ],
    init, action, ai, result, cover, mount,
    sim: { MAPS, init, action, ai, result, counts, armies, reinforce, winProb, canAttack, connected, LEVELS }
  });
})();
