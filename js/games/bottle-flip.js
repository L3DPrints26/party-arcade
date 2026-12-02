(function () {
'use strict';
// Bottle Flip: flick a half-full water bottle and land it upright. Deterministic seeded 2D rigid-body sim.
const GRAV = 22, DT = 1 / 240, TWO_PI = Math.PI * 2;
const BOT = [[-.4, -1], [.4, -1], [.4, .3], [.19, 1], [-.19, 1], [-.4, .3]];
const BN = BOT.map((a, i) => { const b = BOT[(i + 1) % 6], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [dy / l, -dx / l]; });
const ROUNDS = 5;

function rng32(seed) { let a = (seed >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- courses (30) ----------
function box(x, top, w, h, st, o) { return Object.assign({ x, y: top - h / 2, w, h, a: 0, st: st || 'wood', mv: null }, o || {}); }
const NAMES = [
  ['Kitchen Table', 'Shelf Step Down', 'Wide Plank', 'Book Stack', 'Gentle Ramp', 'Sliding Tray', 'Wide Slot', 'Short Hop', 'Springboard', 'Window Sill'],
  ['Counter Run', 'Shelf Climb', 'Plank Walk', 'Tall Books', 'Steep Ramp', 'Conveyor Tray', 'Narrow Slot', 'Long Throw', 'Trampoline Shelf', 'Ledge'],
  ['Party Table', 'High Shelf', 'Tightrope Plank', 'Book Tower', 'Slippery Slope', 'Fast Tray', 'Keyhole Slot', 'Cross Room', 'Bounce Chain', 'Needle Ledge']];
const THEME = ['#dfe9f5', '#f2e6d3', '#dcefe6'];
function build(ci) {
  const t = Math.floor(ci / 10), k = ci % 10, F = box(6, 0, 40, 2, 'floor');
  let st, tg, extra = [], tz = { c: 0, hw: .9 }, name = NAMES[t][k];
  const mkS = (x, top, w) => box(x, top, w, .35, 'table', { legs: true });
  switch (k) {
    case 0: st = mkS(1.5, 2.2, 2.4); tg = mkS(7 + t, 2.2, 3.4 - .9 * t); tz.hw = 1.1 - .3 * t; break;
    case 1: st = mkS(1.4, 4.2, 2.2); tg = mkS(6.6 + .9 * t, 1.6, 3 - .6 * t); tz.hw = 1 - .25 * t; break;
    case 2: st = mkS(1.5, 2.6, 2.4); tg = box(7.8 + .8 * t, 2.6, 2.6 - .8 * t, .22, 'plank'); tg.legs = true; tz.hw = 1 - .3 * t; break;
    case 3: st = mkS(1.4, 2, 2.2); tg = box(7.6 + .8 * t, 3.4, 1.9 - .3 * t, 3.4, 'books'); tz.hw = .8 - .2 * t; extra.push(box(5, 1.5, 1.4, 1.5, 'books')); break;
    case 4: st = mkS(1.5, 2.4, 2.4); tg = box(7.4, 2.4, 3.4, .3, 'ramp', { a: (t % 2 ? -1 : 1) * (.12 + .06 * t) }); tz.hw = 1.1 - .2 * t; break;
    case 5: st = mkS(1.5, 2.4, 2.4); tg = mkS(7.3, 2.4, 3 - .5 * t, { mv: { ax: 1.1 + .45 * t, ay: 0, f: .9 + .35 * t, ph: 0 } }); tg.legs = false; tz.hw = 1 - .2 * t; break;
    case 6: { const g = 2.1 - .3 * t; st = mkS(1.4, 3.2, 2.2); tg = box(8.2, 2, g + .7, .4, 'wood'); tz.hw = g / 2 - .3;
      extra.push(box(8.2 - g / 2 - .15, 3.1, .3, .9, 'wood'), box(8.2 + g / 2 + .15, 3.1, .3, .9, 'wood')); break; }
    case 7: st = mkS(.9, 2.2, 2); tg = mkS(9.4 + .7 * t, 2.2, 3 - .8 * t); tz.hw = 1.1 - .3 * t; break;
    case 8: st = mkS(1.1, 4.4, 2); extra.push(box(4.3, .7, 1.8, .7, 'pad', { pad: 1 })); tg = mkS(8.3 + .4 * t, 3.4, 2.8 - .7 * t); tz.hw = 1 - .25 * t; break;
    default: st = mkS(1.5, 3.4, 2.4); tg = box(7.4 + 1.2 * t, 3.4, 2.4 - .5 * t, .3, 'wood'); tg.legs = true; tz.hw = .9 - .15 * t; extra.push(box(7, 6.4, 3.6, .4, 'lamp'));
  }
  const solids = [F, st, tg].concat(extra);
  return { name, theme: THEME[t], solids, start: { x: st.x, top: st.y + st.h / 2 }, tz: Object.assign({ s: 2 }, tz), tier: t };
}
const CACHE = [];
function course(i) { i = Math.max(0, Math.min(29, i | 0)); return CACHE[i] || (CACHE[i] = build(i)); }
function solidAt(C, k, t) { // current center of solid k
  const s = C.solids[k]; if (!s.mv) return [s.x, s.y];
  return [s.x + s.mv.ax * Math.sin(s.mv.f * t + s.mv.ph), s.y + s.mv.ay * Math.sin(s.mv.f * t + s.mv.ph)];
}
function solidVel(C, k, t) { const s = C.solids[k]; if (!s.mv) return [0, 0]; const c = Math.cos(s.mv.f * t + s.mv.ph) * s.mv.f; return [s.mv.ax * c, s.mv.ay * c]; }

// ---------- flick params ----------
function ballistic(C, pw, an) { // returns launch velocities and flight time to the target's standing height
  const v0 = 5 + 11.5 * pw, vx = v0 * Math.cos(an), vy = v0 * Math.sin(an);
  const h0 = C.start.top + 1, tgt = C.solids[C.tz.s], hT = tgt.y + tgt.h / 2 + 1 + (tgt.a ? Math.sin(tgt.a) * 0 : 0);
  const d = vy * vy + 2 * GRAV * (h0 - hT);
  const tf = d >= 0 ? (vy + Math.sqrt(d)) / GRAV : 2 * vy / GRAV;
  return { vx, vy, tf, v0 };
}
function toPhys(C, prm) {
  const b = ballistic(C, prm.pw, prm.an);
  return { vx: b.vx, vy: b.vy, w: -(TWO_PI / Math.max(.3, b.tf)) * (1 + .75 * prm.cv), tf: b.tf };
}

// ---------- simulation ----------
function simulateFlip(prm, seed) {
  const C = course(prm.c), ph = toPhys(C, prm), rnd = rng32(seed);
  const jit = () => (rnd() - .5);
  const M = 1, I = .3, MU = 1, E = .12;
  let P = [C.start.x, C.start.top + 1 - .62], th = 0 + jit() * .01, v = [ph.vx * (1 + jit() * .03), ph.vy * (1 + jit() * .03)], w = ph.w * (1 + jit() * .03);
  let sl = [jit() * .08, -.62], sv = [jit() * .5, jit() * .5], acc = [0, -GRAV], t = 0;
  const out = [], supCount = {};
  let tc = -1, rest = 0, steps = 0, lastSup = -1;
  const maxSteps = 240 * 7;
  // solid polygons cache per step
  const ns = C.solids.length;
  function poly(k, tt) {
    const s = C.solids[k]; if (!s.mv && s._p) return s._p;
    const c = solidAt(C, k, tt), ca = Math.cos(s.a), sa = Math.sin(s.a), hw = s.w / 2, hh = s.h / 2, pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(q => [c[0] + q[0] * ca - q[1] * sa, c[1] + q[0] * sa + q[1] * ca]);
    const nm = pts.map((a, i) => { const b = pts[(i + 1) % 4], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [dy / l, -dx / l]; });
    const o = { pts, nm, c, r: Math.hypot(hw, hh) }; if (!s.mv) s._p = o; return o;
  }
  for (; steps < maxSteps; steps++) {
    const v0 = [v[0], v[1]];
    v[1] -= GRAV * DT; P[0] += v[0] * DT; P[1] += v[1] * DT; th += w * DT; w *= 1 - .08 * DT;
    t += DT;
    const cs = Math.cos(th), sn = Math.sin(th), cl = [sl[0] * .94, sl[1] * .94];
    const G = [P[0] - (cs * cl[0] - sn * cl[1]), P[1] - (sn * cl[0] + cs * cl[1])];
    const W = BOT.map(q => [G[0] + cs * q[0] - sn * q[1], G[1] + sn * q[0] + cs * q[1]]);
    const NB = BN.map(q => [cs * q[0] - sn * q[1], sn * q[0] + cs * q[1]]);
    const contacts = [];
    for (let k = 0; k < ns; k++) {
      const sr = C.solids[k], rr = Math.hypot(sr.w / 2, sr.h / 2) + 1.2 + (sr.mv ? Math.abs(sr.mv.ax) + Math.abs(sr.mv.ay) : 0);
      if (Math.abs(sr.x - G[0]) > rr + (sr.mv ? sr.mv.ax : 0) || Math.abs(sr.y - G[1]) > rr) continue;
      const S = poly(k, t); if (Math.hypot(S.c[0] - G[0], S.c[1] - G[1]) > S.r + 1.2) continue;
      const vs = solidVel(C, k, t), sd = C.solids[k];
      for (let i = 0; i < 6; i++) {
        const q = W[i]; let best = -1e9, bi = -1;
        for (let j = 0; j < 4; j++) { const d = S.nm[j][0] * (q[0] - S.pts[j][0]) + S.nm[j][1] * (q[1] - S.pts[j][1]); if (d > best) { best = d; bi = j; } }
        if (best < 0) contacts.push({ p: q, n: S.nm[bi], d: -best, vs, k, sd, jn: 0, jt: 0 });
      }
      for (let j = 0; j < 4; j++) {
        const q = S.pts[j]; let best = -1e9, bi = -1;
        for (let i = 0; i < 6; i++) { const d = NB[i][0] * (q[0] - W[i][0]) + NB[i][1] * (q[1] - W[i][1]); if (d > best) { best = d; bi = i; } }
        if (best < 0) contacts.push({ p: q, n: [-NB[bi][0], -NB[bi][1]], d: -best, vs, k, sd, jn: 0, jt: 0 });
      }
    }
    if (contacts.length) {
      for (const c of contacts) {
        c.r = [c.p[0] - P[0], c.p[1] - P[1]];
        const vr = [v[0] - w * c.r[1] - c.vs[0], v[1] + w * c.r[0] - c.vs[1]];
        const vn = vr[0] * c.n[0] + vr[1] * c.n[1];
        c.tgt = vn < -1.5 ? -(c.sd.pad ? 1.02 : E) * vn : 0;
        if (c.sd.pad) c.tgt = Math.max(c.tgt, vn < -.5 ? -1.02 * vn : 0);
        const rn = c.r[0] * c.n[1] - c.r[1] * c.n[0], tn = [-c.n[1], c.n[0]], rt = c.r[0] * tn[1] - c.r[1] * tn[0];
        c.kn = 1 / M + rn * rn / I; c.kt = 1 / M + rt * rt / I; c.tn = tn;
        if (tc < 0 && t > .15) tc = t;
        supCount[c.k] = (supCount[c.k] || 0) + 1; lastSup = c.k;
      }
      for (let it = 0; it < 8; it++) for (const c of contacts) {
        let vr = [v[0] - w * c.r[1] - c.vs[0], v[1] + w * c.r[0] - c.vs[1]];
        const vn = vr[0] * c.n[0] + vr[1] * c.n[1];
        let j = (c.tgt - vn) / c.kn, nj = Math.max(0, c.jn + j); j = nj - c.jn; c.jn = nj;
        v[0] += c.n[0] * j / M; v[1] += c.n[1] * j / M; w += (c.r[0] * c.n[1] - c.r[1] * c.n[0]) * j / I;
        vr = [v[0] - w * c.r[1] - c.vs[0], v[1] + w * c.r[0] - c.vs[1]];
        const vt = vr[0] * c.tn[0] + vr[1] * c.tn[1], mu = c.sd.pad ? .2 : MU, lim = mu * c.jn;
        let jt = -vt / c.kt, nt = Math.max(-lim, Math.min(lim, c.jt + jt)); jt = nt - c.jt; c.jt = nt;
        v[0] += c.tn[0] * jt / M; v[1] += c.tn[1] * jt / M; w += (c.r[0] * c.tn[1] - c.r[1] * c.tn[0]) * jt / I;
      }
      for (const c of contacts) { const corr = Math.max(0, c.d - .004) * .4; P[0] += c.n[0] * corr; P[1] += c.n[1] * corr; }
      w *= 1 - 20 * DT; v[0] -= (v[0] - contacts[0].vs[0]) * 14 * DT;
    }
    // apparent gravity on the water in the bottle frame
    acc = [(v[0] - v0[0]) / DT, (v[1] - v0[1]) / DT];
    const ap = [-acc[0], -GRAV - acc[1]], am = Math.hypot(ap[0], ap[1]), m = Math.min(1.6, am / GRAV);
    if (m > .3) {
      const ux = ap[0] / am, uy = ap[1] / am, lx = cs * ux + sn * uy, ly = -sn * ux + cs * uy;
      const kk = Math.min(1, (m - .3) / .4), tx = lx * .16, ty = ly * (ly < 0 ? .62 : .5);
      for (let q = 0; q < 2; q++) { const tg = q ? ty : tx, i = q; sv[i] += (kk * 90 * (tg - sl[i]) - 2 * .35 * 9.5 * sv[i]) * DT; }
      sl[0] += sv[0] * DT; sl[1] += sv[1] * DT;
    } else { sv[0] *= .995; sv[1] *= .995; }
    if ((steps & 3) === 0) out.push(Math.round(G[0] * 100), Math.round(G[1] * 100), Math.round(th * 100), Math.round(sl[0] * 1000) / 10, Math.round(sl[1] * 1000) / 10);
    if (contacts.length && Math.hypot(v[0], v[1]) < .15 && Math.abs(w) < .2) rest++; else rest = 0;
    if (rest > 100 || G[1] < -5 || G[0] < -3 || G[0] > 15) break;
    if (P[1] > 40) break;
  }
  function k0(c) { return true; }
  // classify
  const cs = Math.cos(th), sn = Math.sin(th);
  const Gf = [P[0] - (cs * sl[0] * .94 - sn * sl[1] * .94), P[1] - (sn * sl[0] * .94 + cs * sl[1] * .94)];
  let sup = -1, bc = 0; for (const k in supCount) if (k !== '0' || true) { /* most recent support preferred */ }
  sup = lastSup;
  let orient = 'side', inZone = false, outc = 'miss', dl = 0;
  const T = C.solids[C.tz.s];
  if (sup >= 0) {
    const sd = C.solids[sup], dd = ((th - sd.a) % TWO_PI + TWO_PI * 3) % TWO_PI, d = dd > Math.PI ? dd - TWO_PI : dd;
    orient = Math.abs(d) < .5 ? 'up' : Math.abs(d) > Math.PI - .5 ? 'cap' : 'side';
    if (sup === C.tz.s) {
      const c = solidAt(C, sup, t), lx = (Gf[0] - c[0]) * Math.cos(T.a) + (Gf[1] - c[1]) * Math.sin(T.a); dl = lx - C.tz.c;
      inZone = Math.abs(dl) <= C.tz.hw && Gf[1] > -2;
    }
  }
  if (inZone) outc = orient;
  const ended = rest > 100;
  return { s: out, dur: out.length / 5 / 60, tc: tc < 0 ? -1 : tc, out: outc, orient, inZone, dl: Math.round(dl * 100) / 100, sup, ended, ph };
}

function scoreFor(out, dl, hw, streak) {
  if (out === 'miss') return { pts: 0, label: 'Missed the zone', bonus: 0 };
  let pts = out === 'up' ? 100 : out === 'cap' ? 250 : 30, label = out === 'up' ? 'Upright' : out === 'cap' ? 'Landed on the cap' : 'On its side';
  let bonus = 0;
  if (out === 'up' && Math.abs(dl) < hw * .3) { bonus += 25; label += ', bullseye'; }
  if (streak >= 1) bonus += Math.min(100, 25 * streak);
  return { pts: pts + bonus, label, bonus };
}

// ---------- AI ----------
const SOL = [];
function evalParams(ci, prm) { const r = simulateFlip(Object.assign({ c: ci }, prm), 7); return r.out === 'up' ? 3 : r.out === 'cap' ? 3.5 : r.out === 'side' ? 1 : 0; }
function solve(ci) {
  if (SOL[ci]) return SOL[ci];
  const C = course(ci), tgt = C.solids[C.tz.s];
  const cands = [];
  const aims = [.5, .65, .8, .95, 1.1, 1.25];
  for (const an of aims) {
    let lo = 0, hi = 1, best = null;
    const err = pw => { const b = ballistic(C, pw, an); const tz = solidAt(C, C.tz.s, b.tf)[0] + C.tz.c; return C.start.x + b.vx * b.tf - tz; };
    if (err(0) > 0 || err(1) < 0) continue;
    for (let k = 0; k < 24; k++) { const mid = (lo + hi) / 2; if (err(mid) < 0) lo = mid; else hi = mid; }
    cands.push({ an, pw: (lo + hi) / 2 });
  }
  let top = [];
  const scan = (list, cvs) => {
    for (const c of list) for (const cv of cvs) { const sc = evalParams(ci, { pw: c.pw, an: c.an, cv }); if (sc >= 3) top.push({ pw: c.pw, an: c.an, cv, sc }); }
  };
  const cvs = []; for (let i = -10; i <= 10; i++) cvs.push(i / 10);
  scan(cands, cvs);
  if (!top.length) { // brute force (bounce pads etc.)
    const l2 = []; for (let pw = .3; pw <= 1; pw += .05) for (let an = .45; an <= 1.3; an += .12) l2.push({ pw, an });
    scan(l2, [-.6, -.3, 0, .3, .6, .9]);
  }
  // pick the most robust by seeds
  let best = null, bs = -1;
  const picks = top.sort((a, b) => b.sc - a.sc).filter((c, i) => i % 2 === 0 || top.length < 8).slice(0, 10);
  for (const c of picks) {
    let sc = 0; for (let sd = 11; sd < 15; sd++) { const r = simulateFlip({ c: ci, pw: c.pw, an: c.an, cv: c.cv }, sd); if (r.out === 'up') sc += 1; else if (r.out === 'cap') sc += 1.2; }
    if (sc > bs) { bs = sc; best = c; }
  }
  return SOL[ci] = best ? { pw: best.pw, an: best.an, cv: best.cv, robust: bs / 4 } : null;
}
const NOISE = [null, { pw: .14, an: .18, cv: .55 }, { pw: .09, an: .12, cv: .32 }, { pw: .05, an: .07, cv: .17 }, { pw: .025, an: .035, cv: .08 }, { pw: .012, an: .016, cv: .035 }];
function gauss() { return (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.7; }
function aiFlip(s, diff) {
  diff = Math.max(1, Math.min(5, Math.round(diff) || 3));
  const sol = solve(s.course - 1) || { pw: .7, an: .9, cv: 0 }, nz = NOISE[diff];
  return { k: 'flip', pw: Math.max(.05, Math.min(1, sol.pw + gauss() * nz.pw)), an: Math.max(.2, Math.min(1.35, sol.an + gauss() * nz.an)), cv: Math.max(-1, Math.min(1, sol.cv + gauss() * nz.cv)) };
}

// ---------- UI ----------
const CSS = `
.g-bottle-flip{display:flex;flex-direction:column;width:100%;height:100%;box-sizing:border-box;padding:6px 8px 8px;gap:6px;color:#14263d;user-select:none;-webkit-user-select:none;touch-action:none}
.g-bottle-flip .bar{display:flex;gap:6px;align-items:stretch}
.g-bottle-flip .chip{flex:1;min-width:0;padding:5px 9px;border-radius:12px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18);color:#eaf3ff;opacity:.75;transition:all .2s}
.g-bottle-flip .chip.on{opacity:1;background:rgba(255,255,255,.24);border-color:#fff;box-shadow:0 0 14px -3px #fff}
.g-bottle-flip .chip .nm{font-size:12px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.g-bottle-flip .chip .sc{font-size:18px;font-weight:700;line-height:1.1}
.g-bottle-flip .chip .sk{font-size:10px;letter-spacing:.06em;text-transform:uppercase;opacity:.85;min-height:12px}
.g-bottle-flip .info{display:flex;justify-content:space-between;font-size:12px;color:#d9e8fb;padding:0 4px;letter-spacing:.03em}
.g-bottle-flip .stage{position:relative;flex:1;min-height:200px;border-radius:18px;overflow:hidden;box-shadow:0 10px 26px rgba(0,0,0,.4),0 0 0 1px rgba(255,255,255,.18)}
.g-bottle-flip canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.g-bottle-flip .pop{position:absolute;left:0;right:0;top:14%;text-align:center;pointer-events:none;color:#fff;text-shadow:0 2px 10px rgba(0,0,0,.45);opacity:0}
.g-bottle-flip .pop b{display:block;font-size:34px;font-weight:800}
.g-bottle-flip .pop span{font-size:15px;font-weight:600}
.g-bottle-flip .pop.show{animation:bfpop 1.6s ease both}
.g-bottle-flip .msg{text-align:center;font-size:14px;font-weight:600;color:#eaf3ff;min-height:19px}
@keyframes bfpop{0%{opacity:0;transform:translateY(12px) scale(.8)}18%{opacity:1;transform:none}80%{opacity:1}100%{opacity:0;transform:translateY(-10px)}}
`;
if (typeof Arcade !== 'undefined' && Arcade.css) Arcade.css(CSS);
function mk(tag, cls, txt, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; }
const VIS = [[-.4, -1], [.4, -1], [.4, .28], [.36, .45], [.28, .58], [.18, .68], [.16, .74], [.16, .84], [-.16, .84], [-.16, .74], [-.18, .68], [-.28, .58], [-.36, .45], [-.4, .28]];
function polyArea(p) { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return Math.abs(a) / 2; }
function clipHalf(p, n, d) {
  const o = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], da = n[0] * a[0] + n[1] * a[1] - d, db = n[0] * b[0] + n[1] * b[1] - d;
    if (da <= 0) o.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return o;
}
const VAREA = polyArea(VIS);
function waterPoly(sx, sy) {
  let nx = sx / .16, ny = sy / .62, l = Math.hypot(nx, ny); if (l < 1e-3) { nx = 0; ny = -1; l = 1; } nx /= l; ny /= l;
  let lo = -1.2, hi = 1.2;
  for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2, a = polyArea(clipHalf(VIS, [nx, ny], m)); if (a < VAREA * .4) lo = m; else hi = m; }
  return { poly: clipHalf(VIS, [nx, ny], (lo + hi) / 2), n: [nx, ny], d: (lo + hi) / 2 };
}
function shade(h, t) { h = String(h).replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map(x => x + x).join('') : h, 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.round(t >= 0 ? v + (255 - v) * t : v * (1 + t))); return 'rgb(' + c.join(',') + ')'; }
function rrect(g, x, y, w, h, r) { if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
function drawBottle(g, sc, X, Y, th, slx, sly, alpha, cap, ghost) {
  g.save(); g.translate(X, Y); g.rotate(-th); g.scale(sc, -sc); g.globalAlpha = alpha;
  const body = new Path2D('M-.4 -.9Q-.4 -1 -.3 -1L.3 -1Q.4 -1 .4 -.9L.4 .28C.4 .55 .16 .52 .16 .74L.16 .84L-.16 .84L-.16 .74C-.16 .52 -.4 .55 -.4 .28Z');
  if (ghost) { g.lineWidth = .05; g.strokeStyle = 'rgba(30,64,175,.9)'; g.setLineDash([.12, .1]); g.stroke(body); g.fillStyle = 'rgba(59,130,246,.18)'; g.fill(body); g.restore(); return; }
  g.fillStyle = 'rgba(205,235,255,.26)'; g.fill(body);
  g.save(); g.clip(body);
  const w = waterPoly(slx, sly);
  if (w.poly.length > 2) {
    const gr = g.createLinearGradient(0, -1, 0, .6); gr.addColorStop(0, 'rgba(40,120,215,.88)'); gr.addColorStop(1, 'rgba(120,205,255,.78)');
    g.fillStyle = gr; g.beginPath(); w.poly.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill();
    const tx = -w.n[1], ty = w.n[0]; g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = .035; g.beginPath(); g.moveTo(w.n[0] * w.d - tx * .5, w.n[1] * w.d - ty * .5); g.lineTo(w.n[0] * w.d + tx * .5, w.n[1] * w.d + ty * .5); g.stroke();
  }
  const hl = g.createLinearGradient(-.4, 0, .4, 0); hl.addColorStop(0, 'rgba(255,255,255,0)'); hl.addColorStop(.18, 'rgba(255,255,255,.5)'); hl.addColorStop(.3, 'rgba(255,255,255,.05)'); hl.addColorStop(.85, 'rgba(255,255,255,0)'); hl.addColorStop(.95, 'rgba(255,255,255,.25)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = hl; g.fillRect(-.4, -1, .8, 2);
  g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = .02; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-.4, -.9 + i * .07); g.quadraticCurveTo(0, -.84 + i * .07, .4, -.9 + i * .07); g.stroke(); }
  g.restore();
  g.lineWidth = .045; g.strokeStyle = 'rgba(255,255,255,.8)'; g.stroke(body);
  const cg = g.createLinearGradient(-.2, 0, .2, 0); cg.addColorStop(0, shade(cap, -.2)); cg.addColorStop(.35, shade(cap, .35)); cg.addColorStop(1, shade(cap, -.35));
  g.fillStyle = cg; g.beginPath(); rrect(g, -.21, .82, .42, .18, .04); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = .02; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * .08, .83); g.lineTo(i * .08, .99); g.stroke(); }
  g.restore();
}

function mount(host, ctx) {
  const root = mk('div', 'g-bottle-flip', null, host);
  const bar = mk('div', 'bar', null, root);
  const chips = ctx.players.map((p, i) => { const c = mk('div', 'chip', null, bar); mk('div', 'nm', ctx.name(i) + (ctx.me === i ? ' (you)' : ''), c); mk('div', 'sc', '0', c); mk('div', 'sk', '', c); return c; });
  const info = mk('div', 'info', null, root), iR = mk('span', null, '', info), iC = mk('span', null, '', info);
  const stage = mk('div', 'stage', null, root), cv = mk('canvas', null, null, stage), pop = mk('div', 'pop', null, stage), msg = mk('div', 'msg', '', root);
  const popB = mk('b', null, '', pop), popS = mk('span', null, '', pop);
  const g = cv.getContext('2d');
  let cur = null, C = null, dead = false, raf = 0, lastT = 0, W = 300, H = 400, dpr = 1, sc = 30, offX = 0, floorY = 0, lastId = -2, pb = null, drag = null, busy = 0, sentDone = false, savedEnd = false, curPrm = null;
  const capCol = i => (ctx.players[i] && /^#[0-9a-f]{6}$/i.test(ctx.players[i].color)) ? ctx.players[i].color : '#ef4444';
  function layout() {
    const r = stage.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(100, r.width); H = Math.max(100, r.height); cv.width = W * dpr; cv.height = H * dpr;
    floorY = H - Math.max(34, H * .08); sc = Math.min(W / 12, (floorY - 6) / 8.6); offX = (W - 12 * sc) / 2;
  }
  const wx = x => offX + x * sc, wy = y => floorY - y * sc;
  function pose(fl, t) {
    const n = fl.s.length / 5 - 1, i = Math.max(0, Math.min(n, t * 60)), i0 = Math.floor(i), i1 = Math.min(n, i0 + 1), f = i - i0, a = i0 * 5, b = i1 * 5, s = fl.s;
    const L = k => s[a + k] + (s[b + k] - s[a + k]) * f;
    return { x: L(0) / 100, y: L(1) / 100, th: L(2) / 100, sx: L(3) / 100, sy: L(4) / 100 };
  }
  function startPose() { return { x: C.start.x, y: C.start.top + 1, th: 0, sx: 0, sy: -.62 }; }
  function drawSolid(k, t) {
    const s = C.solids[k], c = solidAt(C, k, t), x = wx(c[0]), y = wy(c[1]), w = s.w * sc, h = s.h * sc;
    g.save(); g.translate(x, y); g.rotate(-s.a);
    const wood = (a, b) => { const gr = g.createLinearGradient(0, -h / 2, 0, h / 2); gr.addColorStop(0, a); gr.addColorStop(1, b); return gr; };
    if (s.legs && s.st !== 'plank') {
      const lh = floorY - (y + h / 2), lw = Math.max(5, sc * .22); g.fillStyle = wood('#8a5a33', '#5e3a1d');
      g.fillRect(-w / 2 + sc * .25, h / 2 - 1, lw, lh); g.fillRect(w / 2 - sc * .25 - lw, h / 2 - 1, lw, lh);
    }
    if (s.st === 'plank' && s.legs) { g.fillStyle = wood('#6f7d93', '#46526a'); const bh = floorY - (y + h / 2); g.fillRect(-w / 2 + 2, h / 2, sc * .5, bh); g.fillRect(w / 2 - 2 - sc * .5, h / 2, sc * .5, bh); }
    if (s.st === 'books') {
      const n = Math.max(1, Math.round(s.h / .5)), bh = h / n, cols = ['#c2415a', '#3b82c4', '#d9a03a', '#4f9d6b', '#8b5cc4'];
      for (let i = 0; i < n; i++) { const j = (i * 2 + k) % 5, off = (i % 2 ? .06 : -.05) * sc; g.fillStyle = cols[j]; g.beginPath(); rrect(g, -w / 2 + off, -h / 2 + i * bh + 1, w, bh - 2, 3); g.fill(); g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(-w / 2 + off + 4, -h / 2 + i * bh + 3, w - 8, 1.6); g.fillStyle = 'rgba(255,248,230,.8)'; g.fillRect(w / 2 - 6 + off, -h / 2 + i * bh + 4, 3, bh - 7); }
    } else if (s.st === 'pad') {
      g.strokeStyle = '#7a8594'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 6; i++) { const xx = -w / 2 + 8 + i * (w - 16) / 5; g.moveTo(xx - 5, h / 2); g.lineTo(xx + 5, h / 4); g.lineTo(xx - 5, 0); g.lineTo(xx + 5, -h / 4 + 2); } g.stroke();
      g.fillStyle = wood('#ff7a6b', '#c92d2d'); g.beginPath(); rrect(g, -w / 2, -h / 2, w, h * .38, 5); g.fill();
    } else if (s.st === 'lamp') {
      g.strokeStyle = '#555'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -h / 2); g.lineTo(0, -h / 2 - 400); g.stroke();
      const gr = g.createLinearGradient(0, -h / 2, 0, h / 2); gr.addColorStop(0, '#f6d77a'); gr.addColorStop(1, '#b98a2a'); g.fillStyle = gr; g.beginPath(); g.moveTo(-w / 2, h / 2); g.lineTo(-w / 3, -h / 2); g.lineTo(w / 3, -h / 2); g.lineTo(w / 2, h / 2); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,240,170,.3)'; g.beginPath(); g.moveTo(-w / 2, h / 2); g.lineTo(w / 2, h / 2); g.lineTo(w / 1.2, h / 2 + sc * 1.3); g.lineTo(-w / 1.2, h / 2 + sc * 1.3); g.fill();
    } else {
      const ramp = s.st === 'ramp';
      g.fillStyle = s.st === 'plank' ? wood('#a9b8cf', '#6f7f99') : wood(ramp ? '#d7a46b' : '#d9a76d', ramp ? '#9a6a3a' : '#a06c3b'); g.beginPath(); rrect(g, -w / 2, -h / 2, w, h, Math.min(5, h / 2)); g.fill();
      g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(-w / 2 + 3, -h / 2 + 1, w - 6, Math.min(2.5, h / 3));
      g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1; g.strokeRect(-w / 2, -h / 2, w, h);
    }
    g.restore();
    if (s.mv) { g.save(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.setLineDash([5, 5]); g.lineWidth = 1.5; g.beginPath(); g.moveTo(wx(s.x - s.mv.ax), wy(s.y) + h / 2 + 4); g.lineTo(wx(s.x + s.mv.ax), wy(s.y) + h / 2 + 4); g.stroke(); g.restore(); }
  }
  function surfaceBelow(x, y, t) {
    let best = 0;
    C.solids.forEach((s, k) => { if (s.st === 'lamp' || k === 0) return; const c = solidAt(C, k, t); if (Math.abs(x - c[0]) > s.w / 2 + .2) return; const top = c[1] + (x - c[0]) * Math.tan(s.a) + s.h / 2 / Math.cos(s.a); if (top <= y + .6 && top > best) best = top; });
    return best;
  }
  function render(now) {
    const t = pb ? Math.min(pb.t, pb.fl.dur) : 0;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const bg = g.createLinearGradient(0, 0, 0, floorY); bg.addColorStop(0, shade(C.theme, .25)); bg.addColorStop(1, C.theme); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const wl = g.createRadialGradient(W * .75, H * .12, 10, W * .75, H * .12, W * .8); wl.addColorStop(0, 'rgba(255,255,255,.55)'); wl.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = wl; g.fillRect(0, 0, W, floorY);
    g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(0, floorY - sc * .7, W, sc * .7);
    const fg = g.createLinearGradient(0, floorY, 0, H); fg.addColorStop(0, '#c9996a'); fg.addColorStop(1, '#7c5230'); g.fillStyle = fg; g.fillRect(0, floorY, W, H - floorY);
    g.strokeStyle = 'rgba(60,35,15,.25)'; g.lineWidth = 1; for (let i = 1; i < 12; i++) { g.beginPath(); g.moveTo(i * W / 12, floorY); g.lineTo(i * W / 12 + (i - 6) * 10, H); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, floorY, W, 2);
    const tk = C.tz.s, T = C.solids[tk], tc = solidAt(C, tk, t), pulse = .7 + .3 * Math.sin(now / 260);
    g.save(); g.translate(wx(tc[0]), wy(tc[1])); g.rotate(-T.a);
    const zx = C.tz.c * sc, zw = C.tz.hw * sc, ztop = -T.h / 2 * sc;
    const beam = g.createLinearGradient(0, ztop, 0, ztop - sc * 2.2); beam.addColorStop(0, 'rgba(52,230,160,' + .38 * pulse + ')'); beam.addColorStop(1, 'rgba(52,230,160,0)');
    g.fillStyle = beam; g.fillRect(zx - zw, ztop - sc * 2.2, zw * 2, sc * 2.2);
    g.restore();
    for (let k = 1; k < C.solids.length; k++) drawSolid(k, t);
    g.save(); g.translate(wx(tc[0]), wy(tc[1])); g.rotate(-T.a); g.fillStyle = 'rgba(30,230,150,' + (.55 + .35 * pulse) + ')'; g.shadowColor = '#34e6a0'; g.shadowBlur = 12; g.fillRect(zx - zw, ztop - 3, zw * 2, 4); g.restore();
    const idle = !pb || (pb.done && now > pb.until);
    const P = idle ? startPose() : pose(pb.fl, t), who = idle ? (cur ? cur.turn : 0) : pb.fl.who;
    const sy = surfaceBelow(P.x, P.y, t);
    g.save(); g.fillStyle = 'rgba(0,0,0,' + Math.max(.08, .28 - (P.y - 1 - sy) * .05) + ')'; g.beginPath(); g.ellipse(wx(P.x), wy(sy) + 1, sc * (.5 + (P.y - 1 - sy) * .03), sc * .09, 0, 0, 7); g.fill(); g.restore();
    if (drag && drag.on && curPrm) {
      const b = ballistic(C, curPrm.pw, curPrm.an), ph = toPhys(C, curPrm), x0 = C.start.x, y0 = C.start.top + 1;
      const n = Math.floor((b.tf + .4) / .045);
      for (let i = 1; i <= n; i++) { const tt = i * .045, px = x0 + ph.vx * tt, py = y0 + ph.vy * tt - .5 * GRAV * tt * tt; if (py < -.2) break; const a = 1 - i / n * .65; g.fillStyle = 'rgba(29,78,216,' + a + ')'; g.shadowColor = '#fff'; g.shadowBlur = 5; g.beginPath(); g.arc(wx(px), wy(py), 2 + (1 - i / n) * 1.6, 0, 7); g.fill(); }
      g.shadowBlur = 0;
      const lx = x0 + ph.vx * b.tf, ly = y0 + ph.vy * b.tf - .5 * GRAV * b.tf * b.tf;
      drawBottle(g, sc, wx(lx), wy(ly), ph.w * b.tf, 0, -.6, .75, '#fff', true);
      g.fillStyle = '#1e3a8a'; g.font = '700 12px system-ui,sans-serif'; g.textAlign = 'center'; g.shadowColor = '#fff'; g.shadowBlur = 5;
      g.fillText((Math.abs(ph.w) * b.tf / TWO_PI).toFixed(2) + ' turns', wx(lx), wy(ly) - sc * 1.25); g.shadowBlur = 0;
    }
    drawBottle(g, sc, wx(P.x), wy(P.y), P.th, P.sx, P.sy, 1, capCol(who), false);
  }
  function frame(now) {
    if (dead) return; raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - (lastT || now)) / 1000); lastT = now;
    if (!C) return;
    if (pb && !pb.done) {
      const fl = pb.fl, slow = fl.tc > 0 && pb.t > fl.tc - .12 && pb.t < fl.tc + .8;
      const prevT = pb.t; pb.t += dt * (slow ? .3 : 1);
      if (fl.tc > 0 && prevT < fl.tc && pb.t >= fl.tc) ctx.sfx('tick');
      if (pb.t >= fl.dur) { pb.done = true; pb.until = now + 1500; finishFlip(fl); }
    }
    if (pb && pb.done && !pb.fin && now > pb.until) { pb.fin = true; paint(); if (cur && cur.fin && !sentDone) { sentDone = true; ctx.send({ k: 'done' }); } }
    render(now);
  }
  function finishFlip(fl) {
    popB.textContent = fl.pts > 0 ? '+' + fl.pts : 'Miss'; popS.textContent = fl.pts > 0 ? fl.label + (fl.streak > 1 ? ', streak ' + fl.streak : '') : fl.label;
    pop.classList.remove('show'); void pop.offsetWidth; pop.classList.add('show');
    ctx.sfx(fl.out === 'cap' ? 'win' : fl.out === 'up' ? 'good' : fl.out === 'side' ? 'pop' : 'bad');
  }
  const animBusy = () => !!pb && !pb.fin;
  function paint() {
    if (!cur || !C) return; const s = cur, R = G.result(s);
    chips.forEach((c, i) => { c.classList.toggle('on', !R && !s.fin && s.turn === i); c.querySelector('.sc').textContent = String(s.sc[i]); c.querySelector('.sk').textContent = s.st[i] > 1 ? 'Streak ' + s.st[i] : ''; });
    iR.textContent = s.fin ? 'Last flick played' : 'Round ' + Math.min(s.rd + 1, ROUNDS) + (s.rd >= ROUNDS ? ' (tiebreak)' : ' of ' + ROUNDS);
    iC.textContent = 'Course ' + s.course + ': ' + C.name;
    if (s.fin) msg.textContent = 'Final scores are in';
    else if (animBusy()) msg.textContent = '';
    else msg.textContent = ctx.isMine(s.turn) ? 'Drag back and let go to flick. Curve the drag to change spin.' : ctx.name(s.turn) + ' is lining up a flick';
  }
  function onState(s) {
    if (dead) return;
    cur = s; C = course(s.course - 1);
    if (lastId === -2) { lastId = s.fl ? s.fl.id : 0; layout(); }
    else if (s.fl && s.fl.id !== lastId) { lastId = s.fl.id; pb = { fl: s.fl, t: 0, done: false, until: 0, fin: false }; busy = 0; ctx.sfx('whoosh'); }
    if (s.over && !savedEnd) {
      savedEnd = true;
      try { if (ctx.save && ctx.me >= 0 && ctx.me < s.sc.length && s.sc[ctx.me] >= 200) { const u = ctx.save.get('unlocked', 1); if (s.course + 1 > u) ctx.save.set('unlocked', Math.min(30, s.course + 1)); const bk = 'best' + s.course; if (s.sc[ctx.me] > ctx.save.get(bk, 0)) ctx.save.set(bk, s.sc[ctx.me]); } } catch (e) { /* storage unavailable */ }
    }
    paint();
    try { if (ctx.save) iC.title = 'Highest unlocked course: ' + ctx.save.get('unlocked', 1); } catch (e) { /* ignore */ }
  }
  function canFlick() { return cur && !cur.fin && !busy && !animBusy() && ctx.isMine(cur.turn); }
  function calc(d) {
    const dx = d.sx - d.cx, dy = d.cy - d.sy, len = Math.hypot(dx, dy);
    const pw = Math.min(1, len / (Math.min(W, H) * .42)), an = Math.max(.2, Math.min(1.35, Math.atan2(dy, Math.max(dx, .001))));
    let dev = 0; const ux = (d.cx - d.sx) / (len || 1), uy = (d.cy - d.sy) / (len || 1);
    for (const p of d.pts) { const cr = ux * (p[1] - d.sy) - uy * (p[0] - d.sx); if (Math.abs(cr) > Math.abs(dev)) dev = cr; }
    return { pw, an, cv: Math.max(-1, Math.min(1, dev / (len * .3 + 8))), len };
  }
  cv.addEventListener('pointerdown', e => {
    if (pb && !pb.done) { pb.t = pb.fl.dur; return; }
    if (!canFlick()) return;
    const r = cv.getBoundingClientRect(); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
    drag = { sx: e.clientX - r.left, sy: e.clientY - r.top, cx: e.clientX - r.left, cy: e.clientY - r.top, pts: [], on: false };
  });
  cv.addEventListener('pointermove', e => {
    if (!drag) return; const r = cv.getBoundingClientRect(); drag.cx = e.clientX - r.left; drag.cy = e.clientY - r.top; drag.pts.push([drag.cx, drag.cy]);
    const m = calc(drag); drag.on = m.len > 12; curPrm = m.len > 12 ? m : null;
  });
  cv.addEventListener('pointerup', () => {
    if (!drag) return; const d = drag, m = curPrm; drag = null; curPrm = null;
    if (!d.on || !m || m.pw < .08 || !canFlick()) return;
    busy = 1; ctx.send({ k: 'flip', pw: Math.round(m.pw * 1000) / 1000, an: Math.round(m.an * 1000) / 1000, cv: Math.round(m.cv * 1000) / 1000 });
  });
  cv.addEventListener('pointercancel', () => { drag = null; curPrm = null; });
  layout(); ctx.onResize(() => { if (!dead) layout(); });
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { if (!dead) layout(); }) : null; if (ro) ro.observe(stage);
  ctx.onState(onState);
  raf = requestAnimationFrame(frame);
  return { destroy() { dead = true; cancelAnimationFrame(raf); if (ro) ro.disconnect(); root.remove(); } };
}

function cover() {
  const body = 'M-60 148Q-60 160 -48 160L48 160Q60 160 60 148L60 -42C60 -82 24 -78 24 -110L24 -126L-24 -126L-24 -110C-24 -78 -60 -82 -60 -42Z';
  let o = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>' +
    '<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd3ff"/><stop offset=".62" stop-color="#d9efff"/><stop offset="1" stop-color="#f2e3cc"/></linearGradient>' +
    '<radialGradient id="sun" cx=".78" cy=".12" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fd0ff"/><stop offset="1" stop-color="#1f6fd0"/></linearGradient>' +
    '<linearGradient id="g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".2" stop-color="#fff" stop-opacity=".7"/><stop offset=".34" stop-color="#fff" stop-opacity=".05"/><stop offset=".9" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".35"/></linearGradient>' +
    '<linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2b07a"/><stop offset="1" stop-color="#8a5a33"/></linearGradient>' +
    '<linearGradient id="c" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b91c1c"/><stop offset=".35" stop-color="#ff7b6b"/><stop offset="1" stop-color="#7f1313"/></linearGradient>' +
    '<radialGradient id="z" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#34e6a0" stop-opacity=".9"/><stop offset="1" stop-color="#34e6a0" stop-opacity="0"/></radialGradient>' +
    '<clipPath id="k"><path d="' + body + '"/></clipPath><filter id="b"><feGaussianBlur stdDeviation="8"/></filter></defs>' +
    '<rect width="512" height="512" fill="url(#bg)"/><rect width="512" height="512" fill="url(#sun)"/>' +
    '<rect x="0" y="400" width="512" height="112" fill="url(#t)"/><rect x="0" y="400" width="512" height="6" fill="#fff" opacity=".4"/>' +
    '<ellipse cx="380" cy="404" rx="110" ry="26" fill="url(#z)"/><ellipse cx="380" cy="404" rx="70" ry="10" fill="none" stroke="#34e6a0" stroke-width="4" opacity=".9"/>' +
    '<ellipse cx="380" cy="424" rx="60" ry="12" fill="#000" opacity=".22" filter="url(#b)"/>';
  o += '<path d="M90 360Q150 90 300 170" fill="none" stroke="#fff" stroke-width="7" stroke-dasharray="1 16" stroke-linecap="round" opacity=".95"/>';
  o += '<g transform="translate(300 240) rotate(38) scale(1.05)">' +
    '<path d="' + body + '" fill="rgba(210,238,255,.3)"/><g clip-path="url(#k)"><path d="M-70 40L90 -34L90 170L-70 170Z" fill="url(#w)" opacity=".92"/><path d="M-70 40L90 -34" stroke="#fff" stroke-width="5" opacity=".8"/><rect x="-60" y="-130" width="120" height="300" fill="url(#g)"/></g>' +
    '<path d="' + body + '" fill="none" stroke="#fff" stroke-width="6" opacity=".85"/><rect x="-27" y="-166" width="54" height="42" rx="8" fill="url(#c)" stroke="rgba(0,0,0,.25)" stroke-width="2"/>' +
    '<path d="M-14 -162V-128M0 -162V-128M14 -162V-128" stroke="rgba(0,0,0,.25)" stroke-width="3"/></g>';
  for (let i = 0; i < 9; i++) o += '<circle cx="' + (150 + i * 31) + '" cy="' + (90 + ((i * 53) % 70)) + '" r="' + (3 + (i % 3)) + '" fill="#fff" opacity=".55"/>';
  return o + '</svg>';
}

// ---------- game logic ----------
function nextTurn(s) {
  const np = s.sc.length;
  let nt = s.turn + 1;
  if (nt >= np) { // round finished
    nt = 0; s.rd++;
    const mx = Math.max.apply(null, s.sc), lead = s.sc.filter(x => x === mx).length;
    if (np === 1) { if (s.rd >= ROUNDS) s.fin = true; }
    else if (s.rd >= ROUNDS && lead === 1) s.fin = true;
    else if (s.rd >= ROUNDS + 6) s.fin = true;
  }
  return nt;
}
const G = {
  id: 'bottle-flip', title: 'Bottle Flip', tagline: 'Flick it. Land it upright.',
  how: 'Drag back from the bottle and let go to flick it. The dotted arc shows power and angle; curve your drag to add or remove spin so the bottle comes down on its base inside the glowing zone. Upright scores 100, on the cap 250, on its side 30, with streak bonuses. Highest score after five rounds wins.',
  colors: ['#38bdf8', '#0b2a4a'], kind: 'turn', cat: 'party', players: { min: 1, max: 4 }, modes: ['ai', 'local', 'party'],
  options: [{ id: 'course', label: 'Course', hint: 'Pick one of 30 courses. Clear a course to unlock the next.', type: 'number', min: 1, max: 30, step: 1, default: 1 }],
  simulateFlip, course, scoreFor, toPhys, ballistic, solve, ROUNDS,
  init(players, opts) {
    const np = Math.max(1, Math.min(4, players.length)), c = Math.max(1, Math.min(30, Math.round(+(opts && opts.course) || 1)));
    return { turn: 0, rd: 0, sc: Array(np).fill(0), st: Array(np).fill(0), course: c, seed: Math.floor(Math.random() * 1e9), n: 0, fl: null, fin: false, over: false, hist: [], nm: players.slice(0, np).map(p => String((p && p.name) || 'Player')) };
  },
  action(s, p, a) {
    if (!a || s.over) return null;
    if (a.k === 'done') { if (!s.fin) return null; s.over = true; return s; }
    if (a.k !== 'flip' || s.fin || p !== s.turn) return null;
    const pw = +a.pw, an = +a.an, cv = +a.cv;
    if (!(pw >= 0 && pw <= 1 && an >= .1 && an <= 1.5 && cv >= -1 && cv <= 1)) return null;
    if (s.fl && s.fl.at && Date.now() - s.fl.at < 400) return null;
    const C = course(s.course - 1), r = simulateFlip({ c: s.course - 1, pw, an, cv }, s.seed + s.n * 7919 + 13);
    const sc = scoreFor(r.out, r.dl, C.tz.hw, s.st[p]);
    s.sc[p] += sc.pts; s.st[p] = sc.pts > 0 ? s.st[p] + 1 : 0;
    s.n++;
    s.fl = { id: s.n, who: p, pts: sc.pts, label: sc.label, out: r.out, orient: r.orient, inz: r.inZone, dur: Math.round(r.dur * 100) / 100, tc: Math.round(r.tc * 100) / 100, s: r.s, at: Date.now(), rd: s.rd, streak: s.st[p] };
    s.hist.push([s.rd, p, sc.pts]);
    s.turn = nextTurn(s);
    return s;
  },
  ai(s, p, diff) {
    if (s.over) return null;
    const wait = s.fl ? (s.fl.dur + 1.8) * 1000 - (Date.now() - s.fl.at) : 0;
    if (wait > 0) return null;
    if (s.fin) return { k: 'done' };
    if (s.turn !== p) return null;
    return aiFlip(s, diff);
  },
  result(s) {
    if (!s.over) return null;
    const np = s.sc.length, mx = Math.max.apply(null, s.sc), winners = s.sc.map((v, i) => v === mx ? i : -1).filter(i => i >= 0);
    if (np === 1) return { winner: mx >= 300 ? 0 : null, draw: mx < 300, text: mx >= 300 ? 'Course cleared with ' + mx + ' points' : 'Course not cleared: ' + mx + ' points, 300 needed', scores: s.sc.slice() };
    if (winners.length > 1) return { winner: null, draw: true, text: 'Tied at ' + mx + ' points', scores: s.sc.slice() };
    return { winner: winners[0], draw: false, text: s.nm[winners[0]] + ' wins with ' + mx + ' points', scores: s.sc.slice() };
  },
  cover, mount
};
Arcade.register(G);
})();
