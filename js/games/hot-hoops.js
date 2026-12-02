/* Hot Hoops: one-button ragdoll basketball. Own verlet/PBD physics at 60 Hz, random court modifiers every point. */
(function () {
  'use strict';
  Arcade.css(`
.g-hot-hoops{position:relative;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:#0b1030;margin:0 auto;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.g-hot-hoops canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
.g-hot-hoops .hh-chips{position:absolute;left:0;right:0;display:flex;gap:6px;justify-content:center;flex-wrap:wrap;pointer-events:none;padding:0 8px}
.g-hot-hoops .hh-chip{display:flex;align-items:center;gap:5px;background:rgba(10,14,40,.62);border:1px solid rgba(255,255,255,.16);color:#e8ecff;border-radius:99px;padding:3px 9px 3px 6px;font-size:11px;font-weight:600;letter-spacing:.2px;backdrop-filter:blur(4px)}
.g-hot-hoops .hh-chip svg{width:15px;height:15px;flex:none}
.g-hot-hoops .hh-banner{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%) scale(.9);opacity:0;pointer-events:none;display:flex;flex-direction:column;align-items:center;gap:8px;transition:opacity .22s ease,transform .22s ease;z-index:3}
.g-hot-hoops .hh-banner.on{opacity:1;transform:translate(-50%,-50%) scale(1)}
.g-hot-hoops .hh-bt{color:#fff;font-weight:800;font-size:13px;letter-spacing:2.4px;text-transform:uppercase;text-shadow:0 2px 10px rgba(0,0,0,.6)}
.g-hot-hoops .hh-brow{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;max-width:92vw}
.g-hot-hoops .hh-bc{display:flex;align-items:center;gap:8px;background:linear-gradient(180deg,rgba(255,255,255,.18),rgba(255,255,255,.07));border:1px solid rgba(255,255,255,.28);color:#fff;border-radius:14px;padding:8px 14px 8px 10px;font-size:16px;font-weight:700;box-shadow:0 8px 24px rgba(0,0,0,.35);backdrop-filter:blur(6px)}
.g-hot-hoops .hh-bc svg{width:26px;height:26px}
.g-hot-hoops .hh-pad{position:absolute;display:flex;align-items:center;justify-content:center;text-align:center;padding:0 6px;box-sizing:border-box;border-radius:18px;color:#fff;font-weight:800;letter-spacing:1.5px;font-size:13px;text-transform:uppercase;border:1px solid rgba(255,255,255,.25);transition:transform .08s ease,filter .08s ease;overflow:hidden}
.g-hot-hoops .hh-pad.dn{transform:scale(.97);filter:brightness(1.35)}
`);

  const W = 900, GY = 430, XL = 12, XR = 888, DT = 1 / 60, G0 = 1800;
  const LT = 36, LL = 32, LA0 = 34, HR0 = 11;
  const JV = 780, JS = 620, FB = 60;
  const MT = 240, OT = 45, RCAP = 30, GCD = 0.45, HOLDMAX = 6;
  const TR = 0.07, KT = 2.2, KUP = 300;
  const MAXV = 1500, RA = 0.08;
  const IM = [0.6, 0.33, 0.33, 1.1, 1.1, 0.5, 0.5];
  const LV = {
    1: { per: 14, lag: 12, mis: 0.25, tol: 200, err: 140, step: 6, sg: 0.2 }, 2: { per: 9, lag: 7, mis: 0.12, tol: 110, err: 80, step: 5, sg: 0.5 },
    3: { per: 6, lag: 4, mis: 0.05, tol: 60, err: 40, step: 3, sg: 0.8 }, 4: { per: 3, lag: 2, mis: 0.015, tol: 30, err: 16, step: 3, sg: 1 },
    5: { per: 2, lag: 1, mis: 0.004, tol: 18, err: 6, step: 2, sg: 1 }
  };
  const MEM = new WeakMap();
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const r2 = (v) => Math.round(v * 100) / 100, r4 = (v) => Math.round(v * 10000) / 10000;

  function rnd(S) {
    let t = (S.rs = (S.rs + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function ev(S, type, x, y, m, e) {
    if (S.sim) return;
    S.en++; S.ev.push([S.en, type, Math.round(x), Math.round(y), Math.round(m || 0), e == null ? -1 : e]);
    if (S.ev.length > 6) S.ev.shift();
  }

  // ---------- modifiers ----------
  function pickMods(S) {
    if (S.ch === 2) return [];
    const wild = S.ch === 1, r = rnd(S);
    let n = wild ? 2 + (rnd(S) * 3 | 0) : (r < 0.3 ? 1 : r < 0.82 ? 2 : 3);
    const cats = ['h', 'a', 'r', 'y', 'b', 'g', 'x', 'h', 'a', 'b', 'g'];
    const out = [], used = {};
    let guard = 0;
    while (out.length < n && guard++ < 40) {
      const k = cats[rnd(S) * cats.length | 0]; if (used[k]) continue; used[k] = 1;
      const lo = rnd(S) < 0.5;
      if (k === 'h') out.push(['h', lo ? (wild ? 0.45 : 0.6) : (wild ? 2.3 : 1.7)]);
      else if (k === 'a') out.push(['a', lo ? (wild ? 0.4 : 0.6) : (wild ? 2.1 : 1.65)]);
      else if (k === 'r') out.push(['r', lo ? (wild ? 0.6 : 0.75) : (wild ? 1.7 : 1.35)]);
      else if (k === 'y') out.push(['y', lo ? (wild ? 0.55 : 0.72) : (wild ? 1.4 : 1.2)]);
      else if (k === 'g') out.push(['g', lo ? (wild ? 0.45 : 0.65) : (wild ? 1.8 : 1.4)]);
      else if (k === 'b') out.push(['b', ['hv', 'lt', 'bn', 'bg', 'sm'][rnd(S) * 5 | 0]]);
      else out.push(['x', lo ? 0 : 1]);
    }
    return out;
  }
  function params(S) {
    const o = { hs: 1, as: 1, rs: 1, ys: 1, gs: 1, br: 15, bm: 2, be: 0.8, bg: 1, kt: 1, dbl: -1 };
    for (const m of S.mo) {
      const k = m[0], v = m[1];
      if (k === 'h') o.hs = v; else if (k === 'a') o.as = v; else if (k === 'r') o.rs = v; else if (k === 'y') o.ys = v;
      else if (k === 'g') o.gs = v; else if (k === 'x') o.dbl = v;
      else if (k === 'b') {
        if (v === 'hv') { o.bm = 4.5; o.be = 0.5; o.bg = 1.2; o.kt = 0.82; }
        else if (v === 'lt') { o.bm = 1; o.be = 0.68; o.bg = 0.7; o.kt = 1.1; }
        else if (v === 'bn') { o.be = 0.95; }
        else if (v === 'bg') { o.br = 23; o.bm = 3; }
        else if (v === 'sm') { o.br = 10.5; o.bm = 1.2; }
      }
    }
    return o;
  }
  function dims(P) { const hr = HR0 * P.hs; return { hr, nk: hr + 6, la: LA0 * P.as, hm: Math.max(0.8, 1.5 * P.hs * P.hs), R: [hr, 8, 9, 7, 7, 5, 5] }; }
  function hoop(P, sd) { const rw = 112 * P.rs, y = GY - 225 * P.ys, bx = sd ? XR - 10 : XL + 10, fx = sd ? bx - rw : bx + rw; return { sd, y, bx, fx, cx: (bx + fx) / 2, rw }; }

  // ---------- characters ----------
  function pose(c, x, P) {
    const d = dims(P), dir = c.t ? -1 : 1, fy = GY - 5, hy = fy - Math.sqrt(LL * LL - 36) * 0.99, sy = hy - LT;
    c.p = [x, sy - d.nk, x, sy, x, hy, x + dir * 6, sy + d.la * 0.9, x - dir * 6, sy + d.la * 0.9, x - 6, fy, x + 6, fy].map(r2);
    c.q = c.p.slice(); c.u = 0; c.w = 0; c.g = 0; c.j = 0; c.jb = 0; c.e = 0;
  }
  function mkChar(S, i, t, x, P) {
    const c = { i, si: i, t, p: [], q: [], u: 0, w: 0, g: 0, j: 0, jb: 0, ph: r2(rnd(S) * 6.28), bt: 0, e: 0 };
    pose(c, x, P); return c;
  }
  const sway = (c, tm) => { const w = 2 * Math.PI / (1.15 + 0.4 * ((c.si * 0.37 + c.ph * 0.11) % 1)); return 0.4 * Math.sin(w * tm + c.ph) + 0.09 * Math.sin(2.7 * w * tm + c.ph * 1.9); };
  const grounded = (c) => Math.max(c.p[11], c.p[13]) >= GY - 12;
  function dc(p, a, b, len, wa, wb) {
    const dx = p[2 * b] - p[2 * a], dy = p[2 * b + 1] - p[2 * a + 1], d = Math.hypot(dx, dy) || 1e-6, df = (d - len) / d / (wa + wb);
    p[2 * a] += dx * df * wa; p[2 * a + 1] += dy * df * wa; p[2 * b] -= dx * df * wb; p[2 * b + 1] -= dy * df * wb;
  }
  function dmin(p, a, b, len, wa, wb, mx) {
    const dx = p[2 * b] - p[2 * a], dy = p[2 * b + 1] - p[2 * a + 1], d = Math.hypot(dx, dy) || 1e-6;
    if (d >= len && !(mx && d > mx)) return;
    const tgt = d < len ? len : mx, df = (d - tgt) / d / (wa + wb);
    p[2 * a] += dx * df * wa; p[2 * a + 1] += dy * df * wa; p[2 * b] -= dx * df * wb; p[2 * b + 1] -= dy * df * wb;
  }

  function stepChar(S, c, P, D) {
    const p = c.p, q = c.q, dir = c.t ? -1 : 1, b = S.b;
    c.g = Math.max(0, c.g - DT); c.j = Math.max(0, c.j - DT); c.jb = Math.max(0, c.jb - DT);
    const press = c.e & 1; c.e = 0;
    if (press) { c.u = 1; c.w = 0; c.jb = 0.22; }
    if (!c.bt && c.u) { c.u = 0; c.w = 1e-4; }
    else if (c.bt && !c.u && !c.w) { c.u = 1; }
    if (c.w > 0) { c.w += DT; if (c.w > 0.42) c.w = 0; }
    // jump (only from the ground)
    if (c.jb > 0 && c.j <= 0 && Math.max(p[11], p[13]) >= GY - 13 && p[11] - q[11] > -3) {
      const lean = Math.atan2(dir * (p[2] - p[4]), p[5] - p[3]);
      const vx = dir * (FB + JS * Math.sin(clamp(lean, -0.7, 0.7))), vy = -JV;
      for (let k = 0; k < 7; k++) { q[2 * k] = p[2 * k] - vx * DT; q[2 * k + 1] = p[2 * k + 1] - vy * DT; }
      c.j = 0.3; c.jb = 0; ev(S, 7, p[4], GY, 0, c.i);
    }
    // integrate
    const ga = G0 * P.gs * DT * DT;
    for (let k = 0; k < 7; k++) {
      let vx = p[2 * k] - q[2 * k], vy = p[2 * k + 1] - q[2 * k + 1];
      const dm = (k === 3 || k === 4) ? 0.985 : 0.994; vx *= dm; vy *= dm;
      const sp = Math.hypot(vx, vy); if (sp > 20) { vx *= 20 / sp; vy *= 20 / sp; }
      q[2 * k] = p[2 * k]; q[2 * k + 1] = p[2 * k + 1]; p[2 * k] += vx; p[2 * k + 1] += vy + ga;
    }
    // motors
    const th = sway(c, S.tm), hf = Math.min(GY - 5 - p[11], GY - 5 - p[13]), gnd = clamp(1 - hf / 14, 0, 1);
    if (gnd > 0) {
      const fmx = (p[10] + p[12]) / 2, fmy = (p[11] + p[13]) / 2, spr = Math.abs(p[10] - p[12]) * 0.5, k = 0.3 * gnd;
      const tx = fmx + dir * LL * 0.85 * Math.sin(th * 0.8), ty = fmy - Math.sqrt(Math.max(100, LL * LL - spr * spr)) * 0.985;
      p[4] += (tx - p[4]) * k; p[5] += (ty - p[5]) * k * 1.2;
    }
    if (gnd < 1) {
      const k = 0.1 * (1 - gnd);
      const f1x = (p[4] - 7 - p[10]) * k, f1y = (p[5] + LL * 0.8 - p[11]) * k, f2x = (p[4] + 7 - p[12]) * k, f2y = (p[5] + LL * 0.68 - p[13]) * k;
      p[10] += f1x; p[11] += f1y; p[12] += f2x; p[13] += f2y; p[4] -= (f1x + f2x) * 0.3 * (1 - gnd); p[5] -= (f1y + f2y) * 0.3 * (1 - gnd);
    }
    const lt = th * (gnd > 0.5 ? 1 : 0.5), tx = p[4] + LT * dir * Math.sin(lt), ty = p[5] - LT * Math.cos(lt), pf = 0.5 * (1 - gnd), sf = 1 - pf;
    const ex = (tx - p[2]) * 0.24, ey = (ty - p[3]) * 0.24;
    p[2] += ex * sf; p[3] += ey * sf; p[4] -= ex * pf; p[5] -= ey * pf;
    let ux = p[2] - p[4], uy = p[3] - p[5]; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
    p[0] += (p[2] + ux * D.nk - p[0]) * 0.2; p[1] += (p[3] + uy * D.nk - p[1]) * 0.2;
    const fxv = dir * -uy, fyv = dir * ux, holding = b.h === c.i;
    let a1, a2, k;
    const sp = holding ? Math.min(1.1, Math.asin(Math.min(0.95, b.r * 0.85 / D.la))) : 0.06;
    if (c.w > 0) { a1 = Math.min(2.4, -0.18 + 15.5 * c.w); a2 = a1 - 0.12; k = 0.78; }
    else if (c.u) { a1 = -0.1 + sp; a2 = -0.1 - sp; k = 0.5; }
    else if (holding) { a1 = Math.PI - 1.15 + sp; a2 = Math.PI - 1.15 - sp; k = 0.22; }
    else { a1 = Math.PI - 0.62 + 0.12 * Math.sin(S.tm * 3 + c.ph); a2 = Math.PI - 0.85 + 0.12 * Math.sin(S.tm * 2.6 + c.ph * 2); k = 0.06; }
    for (let j = 0; j < 2; j++) {
      const a = j ? a2 : a1, ca = Math.cos(a), sa = Math.sin(a), hi = 3 + j;
      const mx = (p[2] + D.la * (ux * ca + fxv * sa) - p[2 * hi]) * k, my = (p[3] + D.la * (uy * ca + fyv * sa) - p[2 * hi + 1]) * k;
      p[2 * hi] += mx; p[2 * hi + 1] += my; p[2] -= mx * RA; p[3] -= my * RA; p[4] -= mx * RA * 0.5; p[5] -= my * RA * 0.5;
    }
    // constraints and world
    const R = D.R, wh = IM.slice(); wh[0] = 1 / D.hm;
    for (let it = 0; it < 4; it++) {
      dc(p, 1, 2, LT, wh[1], wh[2]); dc(p, 1, 0, D.nk, wh[1], wh[0]); dc(p, 1, 3, D.la, wh[1], wh[3]); dc(p, 1, 4, D.la, wh[1], wh[4]);
      dc(p, 2, 5, LL, wh[2], wh[5]); dc(p, 2, 6, LL, wh[2], wh[6]);
      dmin(p, 5, 6, 10, wh[5], wh[6], LL * 1.5); dmin(p, 2, 0, LT * 0.9, wh[2], wh[0]);
      for (let kk = 0; kk < 7; kk++) {
        const r = R[kk];
        if (p[2 * kk + 1] > GY - r) p[2 * kk + 1] = GY - r;
        if (p[2 * kk] < XL + r) p[2 * kk] = XL + r; else if (p[2 * kk] > XR - r) p[2 * kk] = XR - r;
      }
    }
    for (let kk = 0; kk < 7; kk++) {
      const r = R[kk];
      if (p[2 * kk + 1] >= GY - r - 0.01) { q[2 * kk + 1] = p[2 * kk + 1]; q[2 * kk] = p[2 * kk] - (p[2 * kk] - q[2 * kk]) * (kk >= 5 ? 0.12 : 0.55); }
      if (p[2 * kk] <= XL + r + 0.01 || p[2 * kk] >= XR - r - 0.01) q[2 * kk] = p[2 * kk];
    }
    // throw
    if (b.h === c.i && c.w >= TR) {
      const hvx = ((p[6] + p[8]) - (q[6] + q[8])) / 2 / DT, hvy = ((p[7] + p[9]) - (q[7] + q[9])) / 2 / DT, kt = KT * P.kt;
      b.vx = hvx * kt; b.vy = hvy * kt - KUP; b.h = -1; b.gc = 0.1; b.st = 0; c.g = 0.35;
      ev(S, 4, b.x, b.y, 0, c.i);
    }
  }
  function collideChars(S, D) {
    const cs = S.c, R = D.R;
    for (let a = 0; a < cs.length; a++) for (let bb = a + 1; bb < cs.length; bb++) {
      const A = cs[a].p, B = cs[bb].p;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        const dx = B[2 * j] - A[2 * i], dy = B[2 * j + 1] - A[2 * i + 1], rr = R[i] + R[j] - 2, d2 = dx * dx + dy * dy;
        if (d2 >= rr * rr || d2 < 1e-8) continue;
        const d = Math.sqrt(d2), pen = Math.min(4, (rr - d) * 0.5) * 0.7, nx = dx / d, ny = dy / d * 0.4;
        A[2 * i] -= nx * pen; A[2 * i + 1] -= ny * pen; B[2 * j] += nx * pen; B[2 * j + 1] += ny * pen;
      }
    }
  }

  function clampChars(S, D) {
    const R = D.R;
    for (const c of S.c) for (let k = 0; k < 7; k++) {
      const p = c.p, q = c.q, r = R[k];
      if (p[2 * k + 1] > GY - r) { p[2 * k + 1] = GY - r; if (q[2 * k + 1] > p[2 * k + 1]) q[2 * k + 1] = p[2 * k + 1]; }
      if (p[2 * k] < XL + r) { p[2 * k] = XL + r; if (q[2 * k] < p[2 * k]) q[2 * k] = p[2 * k]; } else if (p[2 * k] > XR - r) { p[2 * k] = XR - r; if (q[2 * k] > p[2 * k]) q[2 * k] = p[2 * k]; }
    }
  }
  // ---------- ball ----------
  function canGrab(S, c) { const b = S.b; return b.gc <= 0 && c.g <= 0 && !b.fz && !(c.w > 0); }
  function grab(S, c, hand) {
    const b = S.b; b.h = c.i; b.gc = GCD; b.ht = 0; b.st = 0;
    ev(S, 2, b.x, b.y, 0, c.i);
  }
  function bhit(S, P, c, k1, k2, rad, m, f, hand) {
    const b = S.b, p = c.p, q = c.q;
    const ax = q[2 * k1] + (p[2 * k1] - q[2 * k1]) * f, ay = q[2 * k1 + 1] + (p[2 * k1 + 1] - q[2 * k1 + 1]) * f;
    let cx = ax, cy = ay, t = 0, bx = ax, by = ay;
    if (k2 >= 0) {
      bx = q[2 * k2] + (p[2 * k2] - q[2 * k2]) * f; by = q[2 * k2 + 1] + (p[2 * k2 + 1] - q[2 * k2 + 1]) * f;
      const sx = bx - ax, sy = by - ay, l2 = sx * sx + sy * sy || 1;
      t = clamp(((b.x - ax) * sx + (b.y - ay) * sy) / l2, 0, 1); cx = ax + sx * t; cy = ay + sy * t;
    }
    const dx = b.x - cx, dy = b.y - cy, R = b.r + rad, d2 = dx * dx + dy * dy;
    if (hand && d2 < (R + 6) * (R + 6) && canGrab(S, c)) { grab(S, c); return; }
    if (d2 >= R * R) return;
    const d = Math.sqrt(d2) || 1e-3, nx = d2 > 1e-8 ? dx / d : 0, ny = d2 > 1e-8 ? dy / d : -1, pen = R - d;
    const w1 = 1 / P.bm, w2 = 1 / m, ws = w1 + w2, w0 = 1 - t, w3 = t;
    b.x += nx * pen * w1 / ws; b.y += ny * pen * w1 / ws;
    const cor = pen * w2 / ws;
    p[2 * k1] -= nx * cor * w0; p[2 * k1 + 1] -= ny * cor * w0; q[2 * k1] -= nx * cor * w0; q[2 * k1 + 1] -= ny * cor * w0;
    if (k2 >= 0) { p[2 * k2] -= nx * cor * w3; p[2 * k2 + 1] -= ny * cor * w3; q[2 * k2] -= nx * cor * w3; q[2 * k2 + 1] -= ny * cor * w3; }
    const pvx = ((p[2 * k1] - q[2 * k1]) * w0 + (k2 >= 0 ? (p[2 * k2] - q[2 * k2]) * w3 : 0)) / DT;
    const pvy = ((p[2 * k1 + 1] - q[2 * k1 + 1]) * w0 + (k2 >= 0 ? (p[2 * k2 + 1] - q[2 * k2 + 1]) * w3 : 0)) / DT;
    const vn = (b.vx - pvx) * nx + (b.vy - pvy) * ny;
    if (vn < 0) {
      const e = Math.min(0.9, P.be * 0.75 + 0.05), j = -(1 + e) * vn / ws;
      b.vx += j * w1 * nx; b.vy += j * w1 * ny;
      const dv = Math.min(j * w2, 650) * DT;
      q[2 * k1] += nx * dv * w0; q[2 * k1 + 1] += ny * dv * w0;
      if (k2 >= 0) { q[2 * k2] += nx * dv * w3; q[2 * k2 + 1] += ny * dv * w3; }
      b.w += (nx * (b.vy - pvy) - ny * (b.vx - pvx)) / b.r * 0.2;
      if (-vn > 220) ev(S, 1, b.x, b.y, -vn, c.t);
    }
  }
  function rimHit(S, cx, cy) {
    const b = S.b, R = b.r + 4.5, dx = b.x - cx, dy = b.y - cy, d2 = dx * dx + dy * dy;
    if (d2 >= R * R) return;
    const d = Math.sqrt(d2) || 1e-3, nx = dx / d, ny = dy / d;
    b.x = cx + nx * R; b.y = cy + ny * R;
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) {
      const tx = b.vx - vn * nx, ty = b.vy - vn * ny;
      b.vx = tx * 0.96 - 0.55 * vn * nx; b.vy = ty * 0.96 - 0.55 * vn * ny;
      if (-vn > 110) ev(S, 6, b.x, b.y, -vn);
    }
  }
  function scored(S, P, sd, h) {
    if (S.sim) { S.sc = 1; return; }
    if (S.ph !== 1) return;
    const team = sd ? 0 : 1, pts = P.dbl === sd ? 2 : 1;
    S.s[team] += pts; S.ph = 2; S.t = 0; S.lw = team; S.b.h = -1;
    if (S.rt >= RCAP - 4 || pts === 2) S.sl = 1.1;
    ev(S, 5, h.cx, h.y, pts, team);
  }
  function stepBall(S, P, D) {
    const b = S.b;
    b.gc = Math.max(0, b.gc - DT);
    if (b.fz) return;
    if (b.h >= 0) {
      const c = S.c[b.h], p = c.p, q = c.q;
      b.x = (p[6] + p[8]) / 2; b.y = (p[7] + p[9]) / 2;
      b.vx = ((p[6] + p[8]) - (q[6] + q[8])) / 2 / DT; b.vy = ((p[7] + p[9]) - (q[7] + q[9])) / 2 / DT;
    } else {
      const SUBS = 4, h = DT / SUBS, hs = [hoop(P, 0), hoop(P, 1)];
      for (let s = 1; s <= SUBS; s++) {
        const f = s / SUBS, py = b.y;
        b.vy += G0 * P.gs * P.bg * h;
        const sp = Math.hypot(b.vx, b.vy); if (sp > MAXV) { b.vx *= MAXV / sp; b.vy *= MAXV / sp; }
        b.x += b.vx * h; b.y += b.vy * h;
        if (b.y > GY - b.r) {
          b.y = GY - b.r;
          if (b.vy > 0) { if (b.vy > 140) ev(S, 1, b.x, b.y, b.vy, -1); b.vy = -b.vy * P.be; if (-b.vy < 25) b.vy = 0; b.vx *= 0.985; }
          if (Math.abs(b.vy) < 8) b.vx *= Math.exp(-2.6 * h);
          b.w += (b.vx / b.r * 0.9 - b.w) * 0.15;
        }
        if (b.x < XL + b.r) { b.x = XL + b.r; if (b.vx < 0) { if (-b.vx > 160) ev(S, 6, b.x, b.y, -b.vx); b.vx = -b.vx * 0.78; } }
        else if (b.x > XR - b.r) { b.x = XR - b.r; if (b.vx > 0) { if (b.vx > 160) ev(S, 6, b.x, b.y, b.vx); b.vx = -b.vx * 0.78; } }
        if (b.y < -520) { b.y = -520; if (b.vy < 0) b.vy = -b.vy * 0.5; }
        for (let sd = 0; sd < 2; sd++) {
          const H = hs[sd];
          rimHit(S, H.bx, H.y); rimHit(S, H.fx, H.y);
          const lo = Math.min(H.bx, H.fx), hi = Math.max(H.bx, H.fx);
          if (b.x > lo && b.x < hi && b.y > H.y && b.y < H.y + 38) { const k = Math.pow(0.9, h * 60); b.vx *= k; b.vy *= Math.pow(0.97, h * 60); b.vx += (H.cx - b.x) * 2 * h; }
          if (py < H.y && b.y >= H.y && b.vy > 0 && b.x > lo && b.x < hi) {
            if (S.sim) { if (sd === S.tg) { S.cross = b.x - H.cx; scored(S, P, sd, H); } } else scored(S, P, sd, H);
          } else if (S.sim && sd === S.tg && py < H.y && b.y >= H.y && S.cross == null) S.cross = b.x - H.cx;
        }
        for (const c of S.c) {
          if (b.h >= 0) break;
          const hr = D.hr, hm = D.hm;
          bhit(S, P, c, 3, -1, 8, 0.8, f, true); if (b.h >= 0) break;
          bhit(S, P, c, 4, -1, 8, 0.8, f, true); if (b.h >= 0) break;
          bhit(S, P, c, 0, -1, hr, hm, f); bhit(S, P, c, 1, 2, 9, 3.5, f);
          bhit(S, P, c, 5, -1, 5, 2, f); bhit(S, P, c, 6, -1, 5, 2, f);
          bhit(S, P, c, 1, 3, 4.5, 0.8, f); bhit(S, P, c, 1, 4, 4.5, 0.8, f);
          bhit(S, P, c, 2, 5, 4.5, 2, f); bhit(S, P, c, 2, 6, 4.5, 2, f);
        }
        if (b.h >= 0) break;
      }
    }
    capV(b);
    // steal
    if (b.h >= 0 && b.gc <= 0 && !S.sim) {
      for (const c of S.c) {
        if (c.i === b.h || c.g > 0) continue;
        for (let hd = 3; hd < 5; hd++) {
          const dx = c.p[2 * hd] - b.x, dy = c.p[2 * hd + 1] - b.y, R = b.r + 8;
          if (dx * dx + dy * dy < R * R) {
            const old = S.c[b.h]; old.g = 0.55; b.h = c.i; b.gc = GCD; b.ht = 0;
            for (const k of [3, 4]) { old.q[2 * k] += (c.t ? 1 : -1) * 5; old.q[2 * k + 1] += 4; }
            ev(S, 3, b.x, b.y, 0, c.i);
            return;
          }
        }
      }
    }
  }
  function capV(b) { const sp = Math.hypot(b.vx, b.vy); if (sp > MAXV) { b.vx *= MAXV / sp; b.vy *= MAXV / sp; } }
  function pop(S, why) {
    const b = S.b, c = b.h >= 0 ? S.c[b.h] : null;
    b.vx = (rnd(S) < 0.5 ? -1 : 1) * (120 + rnd(S) * 120); b.vy = -650; b.h = -1; b.gc = 0.25; b.st = 0; b.ht = 0;
    if (c) c.g = 0.5;
    ev(S, 10, b.x, b.y, 0);
  }
  function stepWorld(S, P) {
    const D = dims(P);
    S.tm += DT;
    for (const c of S.c) stepChar(S, c, P, D);
    collideChars(S, D);
    clampChars(S, D);
    stepBall(S, P, D);
    clampChars(S, D);
    if (S.sim) return;
    const b = S.b;
    if (S.ph === 0) {
      S.t -= DT;
      if (S.t <= 0) { S.ph = 1; b.fz = 0; b.vx = (rnd(S) - 0.5) * 140; b.vy = 0; ev(S, 8, b.x, b.y, 0); }
    } else if (S.ph === 1) {
      S.rt += DT; S.mt += DT;
      if (S.rt >= RCAP) { resetBall(S, P); S.rt = 0; ev(S, 9, b.x, b.y, 0); }
      if (S.mt >= MT + (S.ot ? OT : 0)) {
        if (S.s[0] !== S.s[1]) { S.ov = 1; S.w = S.s[0] > S.s[1] ? 0 : 1; }
        else if (!S.ot) { S.ot = 1; ev(S, 9, b.x, b.y, 1); } else { S.ov = 1; S.w = -1; }
      }
    } else if (S.ph === 2) {
      S.t += DT;
      if (S.t >= 1.9) {
        if (S.s[0] >= S.pts || S.s[1] >= S.pts || S.ot) { S.ov = 1; S.w = S.s[0] === S.s[1] ? -1 : (S.s[0] > S.s[1] ? 0 : 1); }
        else newRound(S);
      }
    }
    if (b.h >= 0) { b.ht += DT; if (b.ht > HOLDMAX) pop(S); }
    else if (!b.fz) {
      b.ht = 0;
      if (Math.hypot(b.vx, b.vy) < 45 && b.y > GY - b.r - 2) b.st += DT; else b.st = 0;
      if (b.st > 3) pop(S);
    }
  }
  function resetBall(S, P) {
    const b = S.b; b.x = W / 2; b.y = GY - 235; b.vx = (rnd(S) - 0.5) * 100; b.vy = 0; b.h = -1; b.gc = 0; b.st = 0; b.ht = 0; b.fz = 0; b.r = P.br;
  }
  function spawnX(S) {
    return S.f === 1 ? [0.3, 0.7] : [0.2, 0.8, 0.34, 0.66];
  }
  function newRound(S, first) {
    S.r++;
    S.mo = pickMods(S); const P = params(S);
    S.th = (S.th + 1 + (rnd(S) * 5 | 0)) % 6;
    const xs = spawnX(S);
    S.c.forEach((c, i) => { pose(c, W * xs[i], P); });
    const b = S.b; b.x = W / 2; b.y = GY - 235; b.vx = 0; b.vy = 0; b.h = -1; b.gc = 0; b.st = 0; b.ht = 0; b.fz = 1; b.r = P.br; b.w = 0;
    S.ph = 0; S.t = first ? 2.8 : 2.2; S.rt = 0;
    ev(S, 11, W / 2, GY - 235, S.r);
  }

  // ---------- bots ----------
  function ownedChars(S, p) { return S.c.filter((c) => S.cp[c.i].indexOf(p) >= 0); }
  function cloneW(T) {
    const c = T.c[0], n = Object.assign({}, T);
    n.c = [Object.assign({}, c, { p: c.p.slice(), q: c.q.slice() })]; n.b = Object.assign({}, T.b); n.s = [0, 0]; return n;
  }
  function planShot(S, c, P, df, press) {
    const cc = { i: 0, si: c.si, t: c.t, p: c.p.slice(), q: c.q.slice(), u: c.u, w: 0, g: c.g, j: c.j, jb: c.jb, ph: c.ph, bt: 0, e: 0 };
    const b = Object.assign({}, S.b); b.h = 0; b.gc = 0;
    const T0 = { sim: 1, tm: S.tm, ph: 1, mo: S.mo, c: [cc], b, ev: [], en: 0, s: [0, 0], tg: c.t ? 0 : 1, cross: null, sc: 0, rs: 1 };
    if (press) { for (let i = 0; i < df.lag * 2; i++) stepWorld(T0, P); cc.e = 1; cc.u = 0; }
    cc.bt = 1;
    let best = null;
    for (let r = 1; r <= 34; r += df.step) {
      const T1 = cloneW(T0); T1.c[0].bt = 0;
      for (let i = 0; i < 80 && !T1.sc && T1.cross == null; i++) { stepWorld(T1, P); if (i > 14 && T1.b.y > GY - 3 && T1.b.vy >= 0) break; }
      let q = T1.cross == null ? 999 : Math.abs(T1.cross); if (T1.sc) q *= 0.3;
      q += Math.abs(gauss(S)) * df.err;
      if (!best || q < best.q) best = { q, r };
      for (let i = 0; i < df.step * 2; i++) stepWorld(T0, P);
    }
    return best;
  }
  function simGrab(S, c, P) {
    const cc = { i: 0, si: c.si, t: c.t, p: c.p.slice(), q: c.q.slice(), u: 0, w: 0, g: c.g, j: c.j, jb: 0, ph: c.ph, bt: 1, e: 1 };
    const b = Object.assign({}, S.b), held = b.h >= 0; b.h = -1; b.gc = 0; b.fz = 0;
    let P2 = P; if (held) { b.vx = 0; b.vy = 0; P2 = Object.assign({}, P, { bg: 0 }); }
    const T = { sim: 1, tm: S.tm, ph: 1, mo: S.mo, c: [cc], b, ev: [], en: 0, s: [0, 0], tg: 0, cross: null, sc: 0, rs: 1 };
    for (let i = 0; i < 50 && b.h < 0; i++) { stepWorld(T, P2); if (i === 38) cc.bt = 0; }
    return b.h === 0;
  }
  function gauss(S) { return (rnd(S) + rnd(S) + rnd(S) - 1.5) * 1.6; }
  function think(S, mine, df, mem, P) {
    const b = S.b, k = S.k, t = mine[0].t, dir = t ? -1 : 1, hp = hoop(P, t ? 0 : 1), cur = mem.want | 0;
    const hold = b.h >= 0 ? S.c[b.h] : null, mineHold = hold && mine.indexOf(hold) >= 0;
    if (S.ph === 0 && !mineHold) return 0;
    if (rnd(S) < df.mis) return 1 - cur;
    if (mineHold) {
      const c = hold;
      if (!c.u && !c.w) {
        mem.plan = null; mem.hu = null;
        if (!grounded(c)) return 0;
        const dx = Math.abs(hp.cx - c.p[4]), lean = Math.atan2(dir * (c.p[2] - c.p[4]), c.p[5] - c.p[3]);
        if (mem.hs == null) mem.hs = k;
        const waited = k - mem.hs;
        if (waited < 2 || c.j > 0) return 0;
        if (dx > 640) { if (lean < 0.05 && waited < 40) return 0; mem.pt = k; mem.hs = null; return 1; }
        if (k < (mem.wn || 0)) return 0;
        mem.wn = k + Math.max(df.per, 4);
        const bp = planShot(S, c, P, df, true);
        if (bp.q < df.tol || waited >= 70) {
          mem.pt = k; mem.hs = null; mem.plan = { o: c.i, k0: k, rel: k + df.lag + bp.r - 1 }; return 1;
        }
        return 0;
      }
      mem.hs = null;
      if (mem.hu == null) mem.hu = k;
      if (!mem.plan || mem.plan.o !== c.i || k - mem.plan.k0 >= 8) {
        const bp = planShot(S, c, P, df, false);
        mem.plan = { o: c.i, k0: k, rel: bp.q < df.tol ? k + bp.r - 1 : 1e9 };
      }
      if (k + df.lag >= mem.plan.rel || k - mem.hu > 100) return 0;
      return 1;
    }
    mem.plan = null; mem.hu = null;
    mem.hs = null;
    if (cur) { // in the air without the ball: let go after landing
      const c = mine.find((m) => m.u) || mine[0];
      if ((grounded(c) && k - mem.pt > 12) || k - mem.pt > 40) return 0;
      return 1;
    }
    // chase / defend
    let best = null, bd = 1e9;
    for (const c of mine) { if (!grounded(c) || c.j > 0) continue; const d = Math.abs(c.p[4] - b.x); if (d < bd) { bd = d; best = c; } }
    if (!best || b.fz) return 0;
    const bdir = best.t ? -1 : 1, lean = Math.atan2(bdir * (best.p[2] - best.p[4]), best.p[5] - best.p[3]);
    const vxw = bdir * (FB + JS * Math.sin(clamp(lean, -0.7, 0.7))), dx = b.x - best.p[4];
    if (Math.abs(dx) < 300 && rnd(S) < df.sg && simGrab(S, best, P)) { mem.pt = k; return 1; }
    if (Math.abs(dx) > 120 && dx * vxw > 100 * Math.abs(dx) / (Math.abs(dx) + 1) && Math.abs(vxw) * 0.9 < Math.abs(dx) + 80 && rnd(S) < 0.7) { mem.pt = k; return 1; }
    if (Math.abs(dx) <= 120 && dx * vxw > 0 && rnd(S) < 0.12) { mem.pt = k; return 1; }
    return 0;
  }
  function botDecide(S, key, mine, df) {
    let mem = MEM.get(S); if (!mem) { mem = {}; MEM.set(S, mem); }
    const m = mem[key] || (mem[key] = { q: [], next: 0, want: 0, pt: -99 }), k = S.k;
    if (k >= m.next) {
      m.next = k + df.per;
      const w = think(S, mine, df, m, params(S));
      m.q.push([k + df.lag, w ? 1 : 0]);
    }
    while (m.q.length && m.q[0][0] <= k) m.want = m.q.shift()[1];
    return m.want;
  }

  const game = {
    id: 'hot-hoops',
    title: 'Hot Hoops',
    tagline: 'One button. Ragdoll hoops. Pure chaos.',
    how: 'Each player has one button. Tap to jump, hold to put your arms up, let go to throw. Touch the ball with a hand to grab it, and touch the hand holding it to steal it. The court changes after every point. First team to the target wins.',
    colors: ['#ff7a1a', '#2a2a8f'],
    kind: 'realtime',
    cat: 'arcade',
    players: { min: 2, max: 4 },
    modes: ['ai', 'local', 'party'],
    options: [
      { id: 'format', label: 'Format', hint: 'Two characters per team, or one each', type: 'select', choices: [{ v: '2v2', label: '2 vs 2' }, { v: '1v1', label: '1 vs 1' }], default: '2v2' },
      { id: 'chaos', label: 'Chaos', hint: 'How wild the random court changes get', type: 'select', choices: [{ v: 'Normal', label: 'Normal' }, { v: 'Wild', label: 'Wild' }, { v: 'Off', label: 'Off' }], default: 'Normal' },
      { id: 'points', label: 'Points to win', hint: 'First team to this many', type: 'select', choices: [{ v: 3, label: 'First to 3' }, { v: 5, label: 'First to 5' }, { v: 7, label: 'First to 7' }, { v: 10, label: 'First to 10' }], default: 5 }
    ],

    cover() {
      const limb = (pts, w, col, out) => `<polyline points="${pts}" fill="none" stroke="${out}" stroke-width="${w + 7}" stroke-linecap="round" stroke-linejoin="round"/><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
      const rag = (hx, hy, sx, sy, px, py, a1, a2, f1, f2, jers, skin, id) =>
        `<ellipse cx="${px}" cy="448" rx="40" ry="10" fill="#000" opacity="0.35" filter="url(#hb)"/>` +
        limb(`${px},${py} ${f1}`, 15, skin, '#1b1340') + limb(`${px},${py} ${f2}`, 15, skin, '#1b1340') +
        limb(`${sx},${sy} ${a1}`, 14, skin, '#1b1340') + limb(`${sx},${sy} ${a2}`, 14, skin, '#1b1340') +
        limb(`${sx},${sy} ${px},${py}`, 36, jers, '#1b1340') +
        `<circle cx="${hx}" cy="${hy}" r="26" fill="${skin}" stroke="#1b1340" stroke-width="5"/><path d="M${hx - 25} ${hy - 4} A26 26 0 0 1 ${hx + 25} ${hy - 4} Q${hx} ${hy - 18} ${hx - 25} ${hy - 4}Z" fill="#2a1b3d"/>` +
        `<circle cx="${hx - 6}" cy="${hy - 19}" r="6" fill="#fff" opacity="0.22"/>`;
      return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
<defs>
<linearGradient id="hbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2a8c"/><stop offset="0.62" stop-color="#171455"/><stop offset="1" stop-color="#0c0a2e"/></linearGradient>
<radialGradient id="hgl" cx="0.72" cy="0.3" r="0.6"><stop offset="0" stop-color="#ff9a3c" stop-opacity="0.7"/><stop offset="1" stop-color="#ff7a1a" stop-opacity="0"/></radialGradient>
<radialGradient id="hba" cx="0.36" cy="0.3" r="0.85"><stop offset="0" stop-color="#ffc27a"/><stop offset="0.45" stop-color="#ff7a1a"/><stop offset="1" stop-color="#a23a05"/></radialGradient>
<linearGradient id="hfl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b3aa8"/><stop offset="1" stop-color="#1a1250"/></linearGradient>
<linearGradient id="hgs" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cfd8ff" stop-opacity="0.5"/><stop offset="1" stop-color="#7f8cff" stop-opacity="0.18"/></linearGradient>
<filter id="hb" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
</defs>
<rect width="512" height="512" fill="url(#hbg)"/><rect width="512" height="512" fill="url(#hgl)"/>
<g opacity="0.5"><path d="M0 330 L60 280 L110 320 L170 262 L230 318 L300 270 L370 322 L430 280 L512 326 V470 H0Z" fill="#1d1a66"/></g>
<path d="M0 440 H512 V512 H0Z" fill="url(#hfl)"/><path d="M0 440 H512" stroke="#8d86ff" stroke-opacity="0.6" stroke-width="3"/>
<ellipse cx="256" cy="500" rx="300" ry="26" fill="none" stroke="#8d86ff" stroke-opacity="0.25" stroke-width="3"/>
<g transform="translate(360 60)">
<rect x="70" y="-6" width="26" height="170" rx="6" fill="#0f0c3a" opacity="0.7"/>
<rect x="30" y="0" width="90" height="116" rx="10" fill="url(#hgs)" stroke="#dfe4ff" stroke-width="5"/>
<rect x="52" y="52" width="46" height="40" rx="3" fill="none" stroke="#ffb066" stroke-width="4"/>
<path d="M0 108 H46" stroke="#ff7a1a" stroke-width="9" stroke-linecap="round"/>
<g stroke="#f4f6ff" stroke-opacity="0.85" stroke-width="2.4" fill="none"><path d="M4 112 L14 160 M16 112 L21 160 M28 112 L28 160 M40 112 L35 160"/><path d="M6 126 H40 M9 140 H38 M12 154 H34"/></g>
<circle cx="4" cy="108" r="6" fill="#ffb066"/>
</g>
<ellipse cx="318" cy="210" rx="64" ry="64" fill="#ff7a1a" opacity="0.22" filter="url(#hb)"/>
<g transform="translate(330 180)"><circle r="40" fill="url(#hba)" stroke="#5a1e00" stroke-width="3"/>
<g fill="none" stroke="#4a1700" stroke-width="3" stroke-linecap="round"><path d="M-40 0 H40"/><path d="M0 -40 V40"/><path d="M-28 -28 Q-12 0 -28 28"/><path d="M28 -28 Q12 0 28 28"/></g>
<ellipse cx="-14" cy="-20" rx="16" ry="8" fill="#fff" opacity="0.4" transform="rotate(-30 -14 -20)"/></g>
<path d="M120 300 Q200 250 290 226" stroke="#ffb066" stroke-width="14" stroke-linecap="round" fill="none" opacity="0.28"/>
${rag(150, 238, 156, 288, 148, 340, '186,246 226,206', '134,254 106,222', '128,386 108,434', '168,388 190,436', '#ff7a1a', '#f2b48c', 0)}
${rag(262, 330, 252, 374, 244, 408, '274,330 298,262', '230,336 208,290', '230,432 212,440', '262,432 282,442', '#6f6bf5', '#c98f68', 1)}
</svg>`;
    },

    init(players, opts) {
      opts = opts || {};
      const n = Math.max(2, Math.min(4, players.length || 2)), f = opts.format === '1v1' ? 1 : 2;
      const pts = [3, 5, 7, 10].indexOf(+opts.points) >= 0 ? +opts.points : 5;
      const S = {
        n, f, k: 0, tm: 0, acc: 0, rs: (opts.seed != null ? opts.seed | 0 : (Math.random() * 1e9) | 0) || 1,
        ch: opts.chaos === 'Wild' ? 1 : opts.chaos === 'Off' ? 2 : 0, pts, s: [0, 0], ph: 0, t: 0, rt: 0, mt: 0, ot: 0, r: 0, th: 0, sl: 0, ov: 0, w: -1, lw: -1,
        en: 0, ev: [], mo: [], in: [], ed: [], cp: [], c: [], b: { x: W / 2, y: GY - 235, vx: 0, vy: 0, w: 0, h: -1, r: 15, gc: 0, st: 0, ht: 0, fz: 1 }
      };
      for (let i = 0; i < n; i++) { S.in.push(0); S.ed.push(0); }
      const nc = f === 1 ? 2 : 4;
      for (let ci = 0; ci < nc; ci++) {
        const owners = [];
        if (f === 2) { if (n === 2) owners.push(ci % 2); else if (ci < n) owners.push(ci); }
        else for (let p = 0; p < n; p++) if (p % 2 === ci) owners.push(p);
        S.cp.push(owners);
      }
      S.th = (S.rs >>> 3) % 6;
      const P0 = params(S), xs = spawnX(S);
      for (let ci = 0; ci < nc; ci++) S.c.push(mkChar(S, ci, ci % 2, W * xs[ci], P0));
      newRound(S, true);
      return S;
    },

    action(S, p, a) {
      if (!a || a.k !== 'in') return null;
      const i = (a.p >= 0 && a.p < S.n) ? a.p | 0 : p;
      if (!(i >= 0 && i < S.n)) return null;
      const d = a.d ? 1 : 0;
      if (d === S.in[i]) return S;
      S.in[i] = d; S.ed[i] |= d ? 1 : 2;
      return S;
    },

    tick(S, dt) {
      if (S.ov) return;
      dt = Math.min(Math.max(+dt || 0, 0), 0.1); S.k++;
      if (S.sl > 0) { S.sl -= dt; dt *= 0.4; }
      const P = params(S);
      for (const c of S.c) {
        const ow = S.cp[c.i];
        if (ow.length) { let bt = 0, e = 0; for (const p of ow) { bt |= S.in[p]; e |= S.ed[p]; } c.bt = bt; c.e |= e; }
        else { const w = botDecide(S, 'c' + c.i, [c], LV[3]); if (w && !c.bt) c.e |= 1; c.bt = w; }
      }
      for (let i = 0; i < S.ed.length; i++) S.ed[i] = 0;
      S.acc += dt; let n = 0;
      while (S.acc >= DT - 1e-9 && n < 8 && !S.ov) { S.acc -= DT; stepWorld(S, P); n++; if (n === 1) for (const c of S.c) c.e = 0; }
      if (S.acc > DT * 2) S.acc = 0;
      for (const c of S.c) for (let i = 0; i < 14; i++) { c.p[i] = r2(c.p[i]); c.q[i] = r2(c.q[i]); }
      const b = S.b; b.x = r2(b.x); b.y = r2(b.y); b.vx = r2(b.vx); b.vy = r2(b.vy); b.w = r2(clamp(b.w, -60, 60));
      S.tm = r4(S.tm); S.t = r4(S.t); S.rt = r4(S.rt); S.mt = r4(S.mt); S.acc = r4(S.acc); S.sl = r4(Math.max(0, S.sl));
      for (const c of S.c) { c.g = r4(c.g); c.j = r4(c.j); c.w = r4(c.w); c.jb = r4(c.jb); }
      b.gc = r4(b.gc); b.st = r4(b.st); b.ht = r4(b.ht);
    },

    ai(S, p, diff) {
      if (S.ov) return null;
      const df = LV[diff >= 1 && diff <= 5 ? diff | 0 : 3], mine = ownedChars(S, p);
      if (!mine.length) return null;
      const want = botDecide(S, 'p' + p, mine, df);
      if (want !== (S.in[p] ? 1 : 0)) return { k: 'in', d: want };
      return null;
    },

    redact(S) {
      const o = Object.assign({}, S);
      o.c = S.c.map((c) => ({ i: c.i, t: c.t, p: c.p, u: c.u, w: c.w > 0 ? 1 : 0, g: c.g > 0 ? 1 : 0 }));
      o.acc = 0; delete o.rs; delete o.in; delete o.ed;
      o.b = { x: S.b.x, y: S.b.y, vx: S.b.vx, vy: S.b.vy, w: S.b.w, h: S.b.h, r: S.b.r, fz: S.b.fz };
      return o;
    },

    result(S) {
      if (!S.ov) return null;
      const sc = [], nm = ['Orange', 'Indigo'];
      for (let i = 0; i < S.n; i++) sc.push(S.s[i % 2]);
      const t = S.s[0] + ' to ' + S.s[1];
      if (S.w < 0) return { winner: null, draw: true, text: 'Draw, ' + t, scores: sc };
      return { winner: S.w, draw: false, text: nm[S.w] + ' wins, ' + t, scores: sc };
    },

    _sim: { stepWorld, params, hoop, dims, pickMods, planShot, grounded, DT, W, GY, XL, XR },

    mount(el, ctx) {
      const D = document, me = ctx.me, np = (ctx.players && ctx.players.length) || 2;
      const nm = (i) => String(ctx.name ? ctx.name(i) : 'Player ' + (i + 1)).slice(0, 10);
      const root = D.createElement('div'); root.className = 'g-hot-hoops';
      const cv = D.createElement('canvas'); root.appendChild(cv); const c = cv.getContext('2d');
      const chipsEl = D.createElement('div'); chipsEl.className = 'hh-chips'; root.appendChild(chipsEl);
      const banner = D.createElement('div'); banner.className = 'hh-banner';
      const bt = D.createElement('div'); bt.className = 'hh-bt'; const brow = D.createElement('div'); brow.className = 'hh-brow';
      banner.appendChild(bt); banner.appendChild(brow); root.appendChild(banner);
      el.appendChild(root);
      const TC = ['#ff7a1a', '#5b5cf0'], TD = ['#b84a00', '#2c2ea6'], TL = ['#ffb36b', '#a3a4ff'], TN = ['Orange', 'Indigo'];
      const SKIN = ['#f1c7a0', '#c58b63', '#8d5a3b', '#e4ad84'], NUM = ['7', '23', '10', '4'];
      const clampf = (v, a, b) => (v < a ? a : v > b ? b : v);
      let VW = 300, VH = 300, dpr = 1, port = false, sc = 1, ox = 0, oy = 0, hudH = 50, padH = 0, dead = false;
      const bgc = [D.createElement('canvas'), D.createElement('canvas')], bgx = bgc.map((x) => x.getContext('2d'));
      let bgA = null, bgB = null, bgFade = 1, bgM = 40, bgKey = '';
      const pads = [];

      // ---------- icons ----------
      const ICO = {
        h: '<circle cx="12" cy="10" r="5.5"/><path d="M4.5 21c1.5-5 5-6.5 7.5-6.5s6 1.5 7.5 6.5"/>',
        a: '<path d="M4 20l6-8 5-1 5-6"/><circle cx="20" cy="5" r="2"/>',
        r: '<ellipse cx="12" cy="7" rx="8" ry="3"/><path d="M4.5 8l4 12M12 10v10M19.5 8l-4 12M8 14h8"/>',
        y: '<path d="M12 21V8M7 12l5-5 5 5M5 3.5h14"/>',
        b: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5v17M6 6c3 3 3 9 0 12M18 6c-3 3-3 9 0 12"/>',
        g: '<path d="M12 3v13M7 11l5 5 5-5M5 20.5h14"/>',
        x: '<text x="12" y="17.5" font-size="14" font-weight="800" text-anchor="middle" fill="currentColor" stroke="none">x2</text>'
      };
      const ICC = { h: '#ffd166', a: '#7bdff2', r: '#ff9f5a', y: '#b8f27c', b: '#ff8a3a', g: '#b39bff', x: '#ffe066' };
      const BALL = { hv: 'Heavy ball', lt: 'Light ball', bn: 'Bouncy ball', bg: 'Big ball', sm: 'Small ball' };
      function modLabel(m) {
        const k = m[0], v = m[1];
        if (k === 'h') return v < 1 ? 'Tiny heads' : 'Huge heads';
        if (k === 'a') return v < 1 ? 'Short arms' : 'Long arms';
        if (k === 'r') return v < 1 ? 'Small hoops' : 'Big hoops';
        if (k === 'y') return v < 1 ? 'Low hoops' : 'Tall hoops';
        if (k === 'g') return v < 1 ? 'Low gravity' : 'High gravity';
        if (k === 'b') return BALL[v] || 'Ball';
        return 'Double points';
      }
      function chip(m, cls) {
        const d = D.createElement('div'); d.className = cls;
        const s = D.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24');
        s.setAttribute('fill', 'none'); s.setAttribute('stroke', ICC[m[0]]); s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
        s.style.color = ICC[m[0]]; s.innerHTML = ICO[m[0]];
        const t = D.createElement('span'); t.textContent = modLabel(m);
        d.appendChild(s); d.appendChild(t); return d;
      }
      let bannerT = 0;
      function showMods(s) {
        chipsEl.textContent = '';
        for (const m of s.mo) chipsEl.appendChild(chip(m, 'hh-chip'));
        brow.textContent = '';
        for (const m of s.mo) brow.appendChild(chip(m, 'hh-bc'));
        bt.textContent = s.mo.length ? 'Round ' + s.r : 'Round ' + s.r + ', no changes';
        banner.classList.add('on'); bannerT = 2.1;
      }

      // ---------- layout ----------
      function fit() {
        const sz = ctx.size || { w: el.clientWidth, h: el.clientHeight };
        VW = Math.max(160, sz.w | 0); VH = Math.max(160, sz.h | 0); dpr = Math.min(2, window.devicePixelRatio || 1);
        root.style.width = VW + 'px'; root.style.height = VH + 'px';
        cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
        port = VH > VW * 1.1; hudH = 70; padH = port ? Math.max(120, Math.min(210, VH * 0.24)) : 0;
        const wv = W + 24;
        if (port) { sc = VW / wv; const top = hudH + 34, reg = VH - padH - top; oy = top + reg * 0.8 - GY * sc; }
        else { const avH = VH - hudH - 8; sc = Math.min(VW / wv, avH / 410); oy = hudH + 8 + (avH - 410 * sc) / 2 - (GY - 350) * sc; }
        ox = (VW - W * sc) / 2;
        chipsEl.style.top = (hudH + 2) + 'px';
        buildPads(); bgKey = ''; ensureBg(true);
      }
      function buildPads() {
        for (const p of pads) if (p.el.parentNode) p.el.parentNode.removeChild(p.el);
        pads.length = 0;
        if (!port) return;
        const n = me >= 0 ? 1 : np, gap = 10, w = (VW - 20 - gap * (n - 1)) / n, keys = ['Space', 'Enter', 'A', 'L'];
        for (let i = 0; i < n; i++) {
          const t = me >= 0 ? me % 2 : i % 2, d = D.createElement('div'); d.className = 'hh-pad';
          d.style.cssText = 'left:' + (10 + i * (w + gap)) + 'px;bottom:12px;width:' + w + 'px;height:' + (padH - 24) + 'px;background:linear-gradient(180deg,' + TL[t] + ',' + TC[t] + ' 55%,' + TD[t] + ');box-shadow:0 10px 26px rgba(0,0,0,.4)';
          d.textContent = me >= 0 ? 'Tap to jump, hold to reach' : (n > 2 ? TN[t] + ' ' + (i + 1) : TN[t]) + '  ' + keys[i];
          root.appendChild(d); pads.push({ el: d, z: me >= 0 ? me : i });
        }
      }

      // ---------- backgrounds ----------
      const lg = (g, x0, y0, x1, y1, st) => { const q = g.createLinearGradient(x0, y0, x1, y1); st.forEach((s, i) => q.addColorStop(s[0], s[1])); return q; };
      function sun(g, x, y, r, c1, c2) {
        const q = g.createRadialGradient(x, y, 0, x, y, r * 3); q.addColorStop(0, c1); q.addColorStop(0.3, c2); q.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = q; g.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
      }
      function skyline(g, e, y0, seed, h0, h1, col, win, wcol) {
        let x = e.x0, s = seed;
        while (x < e.x1) {
          s = (s * 16807 + 11) % 2147483647; const w = 40 + (s % 70), h = h0 + (s % 1000) / 1000 * (h1 - h0);
          g.fillStyle = col; g.fillRect(x, y0 - h, w, h + 400);
          if (win) { g.fillStyle = wcol; for (let wy = y0 - h + 10; wy < y0 - 10; wy += 16) for (let wx = x + 7; wx < x + w - 8; wx += 13) { s = (s * 16807 + 7) % 2147483647; if (s % 5 < 2) g.fillRect(wx, wy, 5, 7); } }
          x += w + (s % 9);
        }
      }
      const floorBase = (g, e, c0, c1, line) => {
        g.fillStyle = lg(g, 0, GY, 0, GY + 420, [[0, c0], [1, c1]]); g.fillRect(e.x0, GY, e.x1 - e.x0, 800);
        g.strokeStyle = line; g.lineWidth = 3; g.beginPath(); g.moveTo(e.x0, GY + 1.5); g.lineTo(e.x1, GY + 1.5); g.stroke();
        g.lineWidth = 2; g.globalAlpha = 0.55;
        g.beginPath(); g.ellipse(W / 2, GY + 34, 120, 22, 0, 0, 7); g.stroke();
        g.beginPath(); g.moveTo(W / 2, GY + 12); g.lineTo(W / 2, GY + 56); g.stroke();
        for (const sd of [0, 1]) { const x0 = sd ? XR : XL, x1 = sd ? XR - 190 : XL + 190; g.beginPath(); g.moveTo(x0, GY + 8); g.lineTo(x1, GY + 8); g.lineTo(x1 - (sd ? 14 : -14), GY + 52); g.lineTo(x0, GY + 52); g.stroke(); }
        g.globalAlpha = 1;
      };
      const THEMES = [
        { // gym
          far(g, e) {
            g.fillStyle = lg(g, 0, e.y0, 0, GY, [[0, '#17101f'], [0.5, '#35243a'], [1, '#6a4330']]); g.fillRect(e.x0, e.y0, e.x1 - e.x0, GY - e.y0 + 2);
            for (let i = 0; i < 7; i++) { const x = e.x0 + (e.x1 - e.x0) * (i + 0.5) / 7; sun(g, x, GY - 330, 40, 'rgba(255,236,190,0.55)', 'rgba(255,200,120,0.12)'); g.fillStyle = '#ffe9b8'; g.fillRect(x - 22, GY - 332, 44, 4); }
            for (let r = 0; r < 5; r++) { g.fillStyle = r % 2 ? '#2a1c2e' : '#331f34'; g.fillRect(e.x0, GY - 215 + r * 30, e.x1 - e.x0, 30); }
          },
          near(g, e) {
            let s = 7; for (let r = 0; r < 5; r++) for (let x = e.x0; x < e.x1; x += 15) { s = (s * 16807) % 2147483647; const cc = ['#ff9d5c', '#5b5cf0', '#ffd0a0', '#e8456b', '#7bdff2'][s % 5]; g.fillStyle = cc; g.globalAlpha = 0.55; g.beginPath(); g.arc(x + (r % 2) * 7, GY - 196 + r * 30, 6.5, 0, 7); g.fill(); g.fillRect(x - 1 + (r % 2) * 7, GY - 190 + r * 30, 14, 10); }
            g.globalAlpha = 1;
            g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(e.x0, GY - 62, e.x1 - e.x0, 62);
            floorBase(g, e, '#d29552', '#7e4f27', 'rgba(255,240,210,0.8)');
            g.strokeStyle = 'rgba(90,50,20,0.28)'; g.lineWidth = 1.5; for (let x = e.x0; x < e.x1; x += 38) { g.beginPath(); g.moveTo(x, GY + 3); g.lineTo(x + (x - W / 2) * 0.35, GY + 440); g.stroke(); }
          }
        },
        { // rooftop sunset
          far(g, e) {
            g.fillStyle = lg(g, 0, e.y0, 0, GY, [[0, '#251a52'], [0.45, '#8a3a86'], [0.78, '#ff7a4a'], [1, '#ffc27a']]); g.fillRect(e.x0, e.y0, e.x1 - e.x0, GY - e.y0 + 2);
            sun(g, W * 0.62, GY - 120, 52, 'rgba(255,240,200,1)', 'rgba(255,170,90,0.35)'); g.fillStyle = '#fff2cf'; g.beginPath(); g.arc(W * 0.62, GY - 120, 44, 0, 7); g.fill();
            g.fillStyle = 'rgba(255,255,255,0.12)'; for (let i = 0; i < 6; i++) g.fillRect(e.x0 + i * 230, GY - 250 - (i % 3) * 34, 170, 5);
            skyline(g, e, GY - 30, 5, 70, 190, '#5a2d6e', true, 'rgba(255,214,140,0.5)');
          },
          near(g, e) {
            skyline(g, e, GY - 6, 11, 40, 120, '#2a1840', true, 'rgba(255,196,110,0.8)');
            g.fillStyle = '#1b1030'; g.fillRect(e.x0, GY - 22, e.x1 - e.x0, 24); g.strokeStyle = '#3b2a5c'; g.lineWidth = 3; for (let x = e.x0; x < e.x1; x += 26) { g.beginPath(); g.moveTo(x, GY - 40); g.lineTo(x, GY - 2); g.stroke(); } g.beginPath(); g.moveTo(e.x0, GY - 40); g.lineTo(e.x1, GY - 40); g.stroke();
            floorBase(g, e, '#5d5a86', '#2b2850', 'rgba(255,200,150,0.85)');
          }
        },
        { // beach
          far(g, e) {
            g.fillStyle = lg(g, 0, e.y0, 0, GY, [[0, '#3aa9ee'], [0.6, '#9fe3ff'], [1, '#e6fbff']]); g.fillRect(e.x0, e.y0, e.x1 - e.x0, GY - e.y0 + 2);
            sun(g, W * 0.22, GY - 300, 36, 'rgba(255,255,230,1)', 'rgba(255,240,170,0.4)'); g.fillStyle = '#fffbe0'; g.beginPath(); g.arc(W * 0.22, GY - 300, 30, 0, 7); g.fill();
            g.fillStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i < 5; i++) { const x = e.x0 + i * 260 + 60, y = GY - 340 + (i % 2) * 40; g.beginPath(); g.ellipse(x, y, 60, 14, 0, 0, 7); g.ellipse(x + 34, y - 10, 38, 14, 0, 0, 7); g.fill(); }
            g.fillStyle = lg(g, 0, GY - 120, 0, GY - 30, [[0, '#2fb7c9'], [1, '#1f86b8']]); g.fillRect(e.x0, GY - 120, e.x1 - e.x0, 92);
            g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 2; for (let r = 0; r < 4; r++) for (let x = e.x0 + (r % 2) * 20; x < e.x1; x += 70) { g.beginPath(); g.moveTo(x, GY - 100 + r * 18); g.quadraticCurveTo(x + 15, GY - 108 + r * 18, x + 30, GY - 100 + r * 18); g.stroke(); }
          },
          near(g, e) {
            g.fillStyle = '#f2dca0'; g.beginPath(); g.moveTo(e.x0, GY - 30); g.quadraticCurveTo(W * 0.5, GY - 52, e.x1, GY - 26); g.lineTo(e.x1, GY + 4); g.lineTo(e.x0, GY + 4); g.fill();
            for (const px of [W * 0.06, W * 0.95]) { g.strokeStyle = '#6b4a2b'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(px, GY - 10); g.quadraticCurveTo(px + 18, GY - 120, px + 6, GY - 230); g.stroke(); g.fillStyle = '#1f9d63'; for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(px + 6 + Math.cos(k * 1.05) * 38, GY - 232 + Math.sin(k * 1.05) * 12, 44, 8, k * 1.05 - 1.57, 0, 7); g.fill(); } }
            floorBase(g, e, '#efd697', '#cfae6a', 'rgba(255,255,255,0.9)');
          }
        },
        { // neon arena
          far(g, e) {
            g.fillStyle = lg(g, 0, e.y0, 0, GY, [[0, '#070418'], [0.6, '#1a0a45'], [1, '#33106b']]); g.fillRect(e.x0, e.y0, e.x1 - e.x0, GY - e.y0 + 2);
            const cols = ['#ff3ea5', '#22d3ee', '#a78bfa'];
            for (let i = 0; i < 7; i++) { const x = e.x0 + (e.x1 - e.x0) * (i + 0.5) / 7; g.fillStyle = lg(g, x, e.y0, x + (i % 2 ? 160 : -160), GY, [[0, 'rgba(255,255,255,0)'], [0.4, cols[i % 3] + '55'], [1, 'rgba(255,255,255,0)']]); g.beginPath(); g.moveTo(x - 5, e.y0); g.lineTo(x + 5, e.y0); g.lineTo(x + (i % 2 ? 250 : -250) + 30, GY); g.lineTo(x + (i % 2 ? 250 : -250) - 30, GY); g.fill(); }
            g.strokeStyle = 'rgba(167,139,250,0.35)'; g.lineWidth = 2; for (let r = 0; r < 3; r++) { g.beginPath(); g.moveTo(e.x0, GY - 200 + r * 60); g.lineTo(e.x1, GY - 200 + r * 60); g.stroke(); }
          },
          near(g, e) {
            let s = 3; g.fillStyle = '#0d0726'; g.fillRect(e.x0, GY - 120, e.x1 - e.x0, 126);
            for (let x = e.x0; x < e.x1; x += 22) { s = (s * 16807) % 2147483647; const h = 24 + s % 30; g.fillStyle = '#120a33'; g.beginPath(); g.arc(x, GY - 96 + (s % 7), 10, 0, 7); g.fill(); g.fillRect(x - 10, GY - 96 + (s % 7), 20, h); if (s % 9 === 0) { g.fillStyle = '#22d3ee'; g.fillRect(x - 2, GY - 100, 4, 4); } }
            floorBase(g, e, '#241056', '#0b0624', '#22d3ee');
            g.strokeStyle = 'rgba(255,62,165,0.5)'; g.lineWidth = 1.5; for (let x = e.x0; x < e.x1; x += 44) { g.beginPath(); g.moveTo(x, GY + 3); g.lineTo(x + (x - W / 2) * 0.5, GY + 440); g.stroke(); } for (let y = GY + 12, d = 12; y < GY + 440; y += d, d *= 1.35) { g.beginPath(); g.moveTo(e.x0, y); g.lineTo(e.x1, y); g.stroke(); }
          }
        },
        { // snowy street
          far(g, e) {
            g.fillStyle = lg(g, 0, e.y0, 0, GY, [[0, '#7f9cc4'], [0.6, '#cddcf0'], [1, '#f1f6fc']]); g.fillRect(e.x0, e.y0, e.x1 - e.x0, GY - e.y0 + 2);
            skyline(g, e, GY - 20, 21, 90, 230, '#a9b9d4', true, 'rgba(255,224,150,0.85)');
            g.fillStyle = 'rgba(255,255,255,0.95)'; for (let i = 0; i < 14; i++) g.fillRect(e.x0 + i * 120, GY - 250 + (i * 37 % 130), 60, 6);
          },
          near(g, e) {
            skyline(g, e, GY - 4, 9, 50, 120, '#6c7fa3', true, 'rgba(255,214,130,0.9)');
            for (const lx of [W * 0.17, W * 0.5, W * 0.83]) { g.strokeStyle = '#37425e'; g.lineWidth = 5; g.beginPath(); g.moveTo(lx, GY); g.lineTo(lx, GY - 150); g.stroke(); sun(g, lx, GY - 152, 12, 'rgba(255,240,190,1)', 'rgba(255,220,140,0.3)'); }
            g.fillStyle = '#f7fbff'; g.beginPath(); g.moveTo(e.x0, GY); for (let x = e.x0; x < e.x1; x += 40) g.quadraticCurveTo(x + 20, GY - 22, x + 40, GY); g.fill();
            floorBase(g, e, '#8995ae', '#4c5772', 'rgba(255,255,255,0.9)');
            g.fillStyle = 'rgba(255,255,255,0.45)'; for (let i = 0; i < 20; i++) { g.beginPath(); g.ellipse(e.x0 + (i * 173) % (e.x1 - e.x0), GY + 40 + (i * 61) % 340, 38, 7, 0, 0, 7); g.fill(); }
          }
        },
        { // desert
          far(g, e) {
            g.fillStyle = lg(g, 0, e.y0, 0, GY, [[0, '#f26a4a'], [0.4, '#ffa95c'], [1, '#ffe7a8']]); g.fillRect(e.x0, e.y0, e.x1 - e.x0, GY - e.y0 + 2);
            sun(g, W * 0.5, GY - 190, 80, 'rgba(255,248,214,1)', 'rgba(255,214,120,0.4)'); g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(W * 0.5, GY - 190, 70, 0, 7); g.fill();
            g.fillStyle = '#c4604a'; for (let i = 0; i < 5; i++) { const x = e.x0 + i * 300 + 40, h = 90 + (i * 53 % 60); g.beginPath(); g.moveTo(x, GY - 20); g.lineTo(x + 20, GY - h); g.lineTo(x + 110, GY - h); g.lineTo(x + 140, GY - 20); g.fill(); }
          },
          near(g, e) {
            g.fillStyle = '#a8493c'; g.beginPath(); g.moveTo(e.x0, GY); for (let x = e.x0; x <= e.x1; x += 60) g.lineTo(x, GY - 26 - Math.sin(x * 0.011) * 18); g.lineTo(e.x1, GY); g.fill();
            for (const cx of [W * 0.1, W * 0.92, W * 0.45]) { g.fillStyle = '#2d7a4a'; g.lineCap = 'round'; g.strokeStyle = '#2d7a4a'; g.lineWidth = 14; g.beginPath(); g.moveTo(cx, GY - 6); g.lineTo(cx, GY - 90); g.moveTo(cx, GY - 40); g.lineTo(cx - 22, GY - 44); g.lineTo(cx - 22, GY - 70); g.moveTo(cx, GY - 56); g.lineTo(cx + 20, GY - 60); g.lineTo(cx + 20, GY - 82); g.stroke(); }
            floorBase(g, e, '#e29a57', '#a8613a', 'rgba(255,236,200,0.85)');
            g.strokeStyle = 'rgba(100,45,20,0.28)'; g.lineWidth = 1.5; for (let i = 0; i < 18; i++) { const x = e.x0 + (i * 211) % (e.x1 - e.x0), y = GY + 30 + (i * 97) % 330; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 30, y + 6); g.lineTo(x + 52, y - 4); g.stroke(); }
          }
        }
      ];
      function buildBg(th) {
        const bs = 1, w = Math.round((VW + bgM * 2) * bs), h = Math.round((VH + bgM * 2) * bs);
        const e = { x0: -(ox + bgM) / sc, x1: (VW - ox + bgM) / sc, y0: -(oy + bgM) / sc, y1: (VH - oy + bgM) / sc };
        const out = [D.createElement('canvas'), D.createElement('canvas')];
        out.forEach((cc, i) => {
          cc.width = w; cc.height = h; const g = cc.getContext('2d');
          g.setTransform(sc * bs, 0, 0, sc * bs, (ox + bgM) * bs, (oy + bgM) * bs);
          THEMES[th][i ? 'near' : 'far'](g, e);
        });
        return out;
      }
      let curTh = -1;
      function ensureBg(force) {
        if (!cur) return;
        const th = ((cur.th % 6) + 6) % 6;
        if (!force && th === curTh) return;
        const first = curTh < 0 || force; bgA = first ? null : bgB; bgB = buildBg(th); curTh = th; bgFade = first ? 1 : 0;
      }

      // ---------- state / snapshots ----------
      let cur = null, A = null, B = null, tB = 0, iv = 33, ang = 0, shake = 0, slow = 0, lastEn = -1, lastCd = 0, sfxT = 0;
      const vis = { hs: 1, as: 1, rs: 1, ys: 1 }, parts = [], flashes = [], trail = [], net = [{ s: 0, v: 0 }, { s: 0, v: 0 }];
      const snap = (s) => ({ c: s.c.map((k) => k.p.slice()), x: s.b.x, y: s.b.y });
      function modVal(s, k, d) { for (const m of s.mo) if (m[0] === k) return m[1]; return d; }
      function confetti(x, y, team, n) {
        const cols = [TC[team], TL[team], '#ffffff', '#ffd166', TD[team]];
        for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 160 + Math.random() * 380; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, c: cols[i % 5], l: 1.6 + Math.random() * 0.8, w: 4 + Math.random() * 4 }); }
      }
      function spark(x, y, col, n) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 80 + Math.random() * 220; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 0, vr: 0, c: col, l: 0.35 + Math.random() * 0.25, w: 2.5, s: 1 }); } }
      function flash(txt, col) { flashes.push({ t: txt, c: col, l: 1.1 }); if (flashes.length > 2) flashes.shift(); }
      function sfx(n) { try { ctx.sfx(n); } catch (x) { } }
      const mine = (t) => me < 0 || me % 2 === t;
      function onEvents(s) {
        if (lastEn < 0) { lastEn = s.en; return; }
        for (const e of s.ev) {
          if (e[0] <= lastEn) continue; lastEn = e[0];
          const x = e[2], y = e[3], t = e[1];
          if (t === 1) { if (e[4] > 380 && performance.now() - sfxT > 70) { sfxT = performance.now(); sfx('tap'); } if (e[4] > 650) shake = Math.max(shake, 3); }
          else if (t === 2) { sfx('pop'); spark(x, y, '#ffffff', 6); }
          else if (t === 3) { sfx('pop'); sfx('whoosh'); spark(x, y, '#ffd166', 18); shake = Math.max(shake, 7); flash('Steal', '#ffd166'); }
          else if (t === 4) sfx('whoosh');
          else if (t === 5) {
            const team = e[5]; sfx(mine(team) ? 'good' : 'bad'); shake = 11; confetti(x, y, team, 70); flash(e[4] > 1 ? 'Double points' : (s.rt >= 26 ? 'Buzzer beater' : 'Basket'), TL[team]);
            net[x < W / 2 ? 0 : 1].v = 260; if (s.sl > 0) slow = 1;
          }
          else if (t === 6) { if (e[4] > 200 && performance.now() - sfxT > 70) { sfxT = performance.now(); sfx('tap'); } }
          else if (t === 7) { if (me >= 0 && s.c[e[5]] && s.c[e[5]].t === me % 2) sfx('tick'); spark(x, GY, 'rgba(255,255,255,0.8)', 4); }
          else if (t === 8) { sfx('whoosh'); }
          else if (t === 9) { sfx('bad'); flash(e[4] ? 'Overtime' : 'Time, ball reset', '#ffffff'); }
          else if (t === 10) { sfx('pop'); spark(x, y, '#ffffff', 10); }
          else if (t === 11) { showMods(s); A = null; trail.length = 0; sfx('deal'); }
        }
      }
      ctx.onState((s) => {
        const first = !cur; cur = s;
        A = B && B.c.length === s.c.length ? B : null; B = snap(s); { const nw = performance.now(); if (tB) iv = clampf(iv * 0.8 + (nw - tB) * 0.2, 20, 100); tB = nw; }
        if (A) { for (let i = 0; i < B.c.length; i++) if (Math.abs(A.c[i][4] - B.c[i][4]) > 140 || Math.abs(A.c[i][5] - B.c[i][5]) > 140) { A = null; break; } }
        if (first) { vis.hs = modVal(s, 'h', 1); vis.as = modVal(s, 'a', 1); vis.rs = modVal(s, 'r', 1); vis.ys = modVal(s, 'y', 1); showMods(s); lastEn = s.en; }
        ensureBg(false);
        onEvents(s);
        const cd = s.ph === 0 ? Math.ceil(s.t) : 0; if (cd !== lastCd && cd > 0 && cd <= 3) sfx('tick'); lastCd = cd;
      });

      // ---------- input ----------
      const zc = [0, 0, 0, 0], ptr = {}, keysDown = {};
      function setZone(z, on) {
        const was = zc[z] > 0; zc[z] = Math.max(0, zc[z] + (on ? 1 : -1));
        const now = zc[z] > 0;
        for (const p of pads) if (p.z === z) p.el.classList.toggle('dn', now);
        if (was !== now) ctx.send(me >= 0 ? { k: 'in', d: now ? 1 : 0 } : { k: 'in', d: now ? 1 : 0, p: z });
      }
      const zoneOf = (e) => { if (me >= 0) return me; const rc = root.getBoundingClientRect(); return clampf(Math.floor((e.clientX - rc.left) / Math.max(1, rc.width) * np), 0, np - 1); };
      root.addEventListener('pointerdown', (e) => { e.preventDefault(); const z = zoneOf(e); ptr[e.pointerId] = z; setZone(z, true); try { root.setPointerCapture(e.pointerId); } catch (x) { } });
      const pup = (e) => { const z = ptr[e.pointerId]; if (z == null) return; delete ptr[e.pointerId]; setZone(z, false); };
      root.addEventListener('pointerup', pup); root.addEventListener('pointercancel', pup); root.addEventListener('lostpointercapture', pup);
      root.addEventListener('contextmenu', (e) => e.preventDefault());
      const KEYZ = { Space: 0, Enter: 1, KeyA: 2, KeyL: 3 };
      function kd(e) {
        let z = KEYZ[e.code]; if (z == null && me >= 0 && (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'NumpadEnter')) z = 0;
        if (z == null) return; if (me >= 0) { if (e.code !== 'Space' && e.code !== 'Enter' && e.code !== 'ArrowUp' && e.code !== 'KeyW' && e.code !== 'NumpadEnter') return; z = me; } else if (z >= np) return;
        e.preventDefault(); if (e.repeat || keysDown[e.code]) return; keysDown[e.code] = z; setZone(z, true);
      }
      function ku(e) { const z = keysDown[e.code]; if (z == null) return; delete keysDown[e.code]; setZone(z, false); }
      function releaseAll() { for (const k in keysDown) { setZone(keysDown[k], false); delete keysDown[k]; } for (const k in ptr) { setZone(ptr[k], false); delete ptr[k]; } }
      window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('blur', releaseAll);
      const vc = () => { if (D.hidden) releaseAll(); }; D.addEventListener('visibilitychange', vc);

      // ---------- drawing ----------
      const hoopOf = (sd) => { const rs = vis.rs, rw = 112 * rs, y = GY - 225 * vis.ys, bx = sd ? XR - 10 : XL + 10, fx = sd ? bx - rw : bx + rw; return { sd, y, bx, fx, cx: (bx + fx) / 2, rw }; };
      function limb(a, b, w, col, out) {
        c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]);
        c.strokeStyle = out || '#140e30'; c.lineWidth = w + 3.2; c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke();
      }
      function drawChar(ci, p, t, hold) {
        const dir = t ? -1 : 1, skin = SKIN[ci % 4], hr = HR0 * vis.hs, aw = 7.2 * (0.85 + 0.15 * vis.as);
        const H = [p[0], p[1]], S = [p[2], p[3]], P = [p[4], p[5]], HA = [p[6], p[7]], HB = [p[8], p[9]], FA = [p[10], p[11]], FB2 = [p[12], p[13]];
        const low = Math.max(FA[1], FB2[1]), ht = clampf((GY - low) / 260, 0, 1);
        c.save(); c.globalAlpha = 0.34 * (1 - ht * 0.7); c.fillStyle = '#000'; c.beginPath(); c.ellipse(P[0], GY + 3, 24 * (1 - ht * 0.4), 5.5 * (1 - ht * 0.4), 0, 0, 7); c.fill(); c.restore();
        limb(S, HB, aw, skin);
        for (const F of [FB2, FA]) {
          limb(P, F, 9.6, skin); const f = [P[0] + (F[0] - P[0]) * 0.5, P[1] + (F[1] - P[1]) * 0.5]; limb(P, f, 12.6, TD[t]);
          c.save(); c.translate(F[0], F[1]); c.fillStyle = '#f6f6ff'; c.strokeStyle = '#140e30'; c.lineWidth = 2.6; c.beginPath(); c.ellipse(dir * 2.6, 0.2, 8, 4.6, 0, 0, 7); c.stroke(); c.fill();
          c.fillStyle = TC[t]; c.beginPath(); c.ellipse(-dir * 3.2, 0.6, 3.2, 3, 0, 0, 7); c.fill(); c.restore();
        }
        limb(P, S, 19, TC[t]);
        const mx = (S[0] + P[0]) / 2, my = (S[1] + P[1]) / 2, an = Math.atan2(S[1] - P[1], S[0] - P[0]) + Math.PI / 2;
        c.save(); c.translate(mx, my); c.rotate(an); c.fillStyle = 'rgba(255,255,255,0.92)'; c.font = '800 10.5px ui-sans-serif,system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(NUM[ci % 4], 0, 0.5); c.restore();
        c.save(); c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(S[0] - dir * 6, S[1] + 2); c.lineTo(P[0] - dir * 6, P[1] - 4); c.stroke(); c.restore();
        // head
        const q = c.createRadialGradient(H[0] - hr * 0.3, H[1] - hr * 0.35, 1, H[0], H[1], hr * 1.1); q.addColorStop(0, '#fff2e0'); q.addColorStop(0.25, skin); q.addColorStop(1, '#a8714c');
        c.beginPath(); c.arc(H[0], H[1], hr, 0, 7); c.fillStyle = q; c.fill(); c.lineWidth = 3; c.strokeStyle = '#140e30'; c.stroke();
        c.save(); c.beginPath(); c.arc(H[0], H[1], hr, 0, 7); c.clip();
        c.fillStyle = ['#2a1b3d', '#1d1226', '#46281c', '#a8581f'][ci % 4]; c.beginPath(); c.ellipse(H[0] - dir * hr * 0.15, H[1] - hr * 0.55, hr * 1.1, hr * 0.6, 0, 0, 7); c.fill();
        c.fillStyle = TC[t]; c.fillRect(H[0] - hr, H[1] - hr * 0.2, hr * 2, hr * 0.28);
        c.restore();
        c.fillStyle = '#140e30'; c.beginPath(); c.ellipse(H[0] + dir * hr * 0.42, H[1] + hr * 0.12, hr * 0.12, hr * 0.17, 0, 0, 7); c.fill();
        limb(S, HA, aw, skin);
        if (!hold) for (const h of [HA, HB]) { c.beginPath(); c.arc(h[0], h[1], 5 * (0.85 + 0.15 * vis.as), 0, 7); c.fillStyle = skin; c.fill(); c.lineWidth = 2.4; c.strokeStyle = '#140e30'; c.stroke(); }
        else for (const h of [HA, HB]) { c.beginPath(); c.arc(h[0], h[1], 5.2, 0, 7); c.fillStyle = skin; c.fill(); c.lineWidth = 2.4; c.strokeStyle = '#140e30'; c.stroke(); }
      }
      function drawBall(x, y, r, a, held) {
        const gnd = clampf((GY - y) / 300, 0, 1);
        c.save(); c.globalAlpha = 0.3 * (1 - gnd * 0.8); c.fillStyle = '#000'; c.beginPath(); c.ellipse(x, GY + 3, r * 1.1 * (1 - gnd * 0.5), r * 0.26, 0, 0, 7); c.fill(); c.restore();
        c.save(); c.translate(x, y); c.rotate(a);
        const q = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05); q.addColorStop(0, '#ffc98a'); q.addColorStop(0.45, '#ff7a1a'); q.addColorStop(1, '#a43d03');
        c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = q; c.fill();
        c.save(); c.clip(); c.strokeStyle = '#4a1700'; c.lineWidth = Math.max(1.4, r * 0.1); c.lineCap = 'round';
        c.beginPath(); c.moveTo(-r, 0); c.lineTo(r, 0); c.moveTo(0, -r); c.lineTo(0, r); c.stroke();
        c.beginPath(); c.arc(-r * 1.25, 0, r * 0.98, -1.1, 1.1); c.stroke(); c.beginPath(); c.arc(r * 1.25, 0, r * 0.98, Math.PI - 1.1, Math.PI + 1.1); c.stroke(); c.restore();
        c.lineWidth = 2.4; c.strokeStyle = '#3a1100'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke();
        c.rotate(-a); c.fillStyle = 'rgba(255,255,255,0.4)'; c.beginPath(); c.ellipse(-r * 0.38, -r * 0.45, r * 0.3, r * 0.15, -0.6, 0, 7); c.fill();
        c.restore();
      }
      function drawHoopBack(h, s2) {
        const sd = h.sd, wx = sd ? XR : XL, d = sd ? -1 : 1;
        c.fillStyle = 'rgba(8,6,28,0.55)'; c.fillRect(sd ? XR : 0, GY - 600, sd ? W - XR : XL, 600);
        c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(wx, GY - 600); c.lineTo(wx, GY); c.stroke();
        const bh = 118 * Math.max(0.9, vis.rs * 0.2 + 0.85);
        const x0 = sd ? XR - 4 : 0, bw = 16;
        c.save(); c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 10;
        c.fillStyle = lg(c, x0, h.y - 100, x0 + bw, h.y + 20, [[0, 'rgba(220,232,255,0.82)'], [1, 'rgba(150,170,240,0.6)']]);
        c.beginPath(); c.roundRect ? c.roundRect(x0, h.y - bh * 0.82, bw, bh, 4) : c.rect(x0, h.y - bh * 0.82, bw, bh); c.fill(); c.restore();
        c.strokeStyle = '#f6f8ff'; c.lineWidth = 2.4; c.strokeRect(x0 + 0.5, h.y - bh * 0.82, bw - 1, bh);
        c.strokeStyle = TC[sd ? 0 : 1]; c.lineWidth = 2.5; c.strokeRect(x0 + (sd ? 2 : 4), h.y - 34, 9, 30);
        if (s2.dbl === sd) { sun(c, h.cx, h.y - 20, 30, 'rgba(255,224,102,0.9)', 'rgba(255,200,60,0.25)'); c.fillStyle = '#ffe066'; c.font = '900 17px ui-sans-serif,system-ui,sans-serif'; c.textAlign = 'center'; c.fillText('x2', h.cx, h.y - 42); }
        c.strokeStyle = '#ff5a14'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(sd ? XR - 8 : XL + 8, h.y); c.lineTo(h.bx + (sd ? -2 : 2), h.y); c.stroke();
        c.fillStyle = '#d9480f'; c.beginPath(); c.arc(h.bx, h.y, 4.5, 0, 7); c.fill();
      }
      function drawNet(h, sw) {
        const n = 7, L = 44, top = [], bot = [], cx = h.cx;
        const w0 = Math.abs(h.fx - h.bx), w1 = w0 * 0.5;
        c.strokeStyle = 'rgba(255,255,255,0.88)'; c.lineWidth = 1.6; c.lineCap = 'round';
        for (let i = 0; i < n; i++) {
          const u = i / (n - 1) - 0.5, x0 = cx + u * w0 * (h.fx > h.bx ? 1 : -1), x1 = cx + u * w1 + sw * 0.9, xm = (x0 + x1) / 2 + sw * 0.35;
          c.beginPath(); c.moveTo(x0, h.y + 1); c.quadraticCurveTo(xm, h.y + L * 0.5, x1, h.y + L); c.stroke(); top.push([x0, xm, x1]);
        }
        for (let r = 1; r <= 3; r++) {
          const f = r / 4, yy = h.y + L * f; c.beginPath();
          for (let i = 0; i < n; i++) { const t = top[i], x = (f < 0.5 ? t[0] + (t[1] - t[0]) * f * 2 : t[1] + (t[2] - t[1]) * (f - 0.5) * 2); const y = yy + (i % 2 ? 3 : -2); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
          c.stroke();
        }
      }
      function drawHoopFront(h) {
        c.strokeStyle = '#ff6a1a'; c.lineWidth = 5.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(h.bx, h.y); c.lineTo(h.fx, h.y); c.stroke();
        c.strokeStyle = 'rgba(255,210,170,0.7)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(h.bx, h.y - 1.8); c.lineTo(h.fx, h.y - 1.8); c.stroke();
        c.fillStyle = '#ff8a3a'; c.beginPath(); c.arc(h.fx, h.y, 4.8, 0, 7); c.fill(); c.strokeStyle = '#7a2a00'; c.lineWidth = 1.5; c.stroke();
      }
      function pill(x, y, w, h, col, col2) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, h / 2); else c.rect(x, y, w, h); c.fillStyle = lg(c, 0, y, 0, y + h, [[0, col], [1, col2]]); c.fill(); }
      function drawHud(s) {
        const cx = VW / 2, y = 8, pw = Math.min(96, VW * 0.26), ph = 34;
        for (let t = 0; t < 2; t++) {
          const x = t ? cx + 34 : cx - 34 - pw; c.save(); c.shadowColor = 'rgba(0,0,0,0.4)'; c.shadowBlur = 10; pill(x, y, pw, ph, TL[t], TC[t]); c.restore();
          c.fillStyle = '#fff'; c.font = '800 22px ui-sans-serif,system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(s.s[t]), x + pw / 2, y + ph / 2 + 1);
          c.font = '700 10.5px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = 'rgba(235,238,255,0.85)';
          const names = []; for (let i = t; i < Math.min(np, 4); i += 2) names.push(nm(i)); c.fillText(names.join(' + ').slice(0, 22), x + pw / 2, y + ph + 11);
        }
        c.fillStyle = 'rgba(240,244,255,0.9)'; c.font = '800 10px ui-sans-serif,system-ui,sans-serif'; c.textAlign = 'center'; c.fillText('FIRST TO ' + s.pts, cx, y + 9);
        const left = Math.max(0, (s.ot ? 285 : 240) - s.mt), mm = Math.floor(left / 60), ss = Math.floor(left % 60);
        c.font = '700 12px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = s.ot ? '#ffd166' : 'rgba(210,218,255,0.85)'; c.fillText(mm + ':' + (ss < 10 ? '0' : '') + ss, cx, y + 25);
        const f = clampf(1 - s.rt / 30, 0, 1), bw = Math.min(260, VW * 0.5), by = y + ph + 20;
        c.fillStyle = 'rgba(255,255,255,0.14)'; c.fillRect(cx - bw / 2, by, bw, 3); c.fillStyle = f < 0.17 ? '#ff5a5a' : '#ffd9a8'; c.fillRect(cx - bw / 2, by, bw * f, 3);
      }
      function update(dt) {
        if (bgFade < 1) bgFade = Math.min(1, bgFade + dt / 0.7);
        if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) banner.classList.remove('on'); }
        if (cur) {
          vis.hs += (modVal(cur, 'h', 1) - vis.hs) * Math.min(1, dt * 7); vis.as += (modVal(cur, 'a', 1) - vis.as) * Math.min(1, dt * 7);
          vis.rs += (modVal(cur, 'r', 1) - vis.rs) * Math.min(1, dt * 7); vis.ys += (modVal(cur, 'y', 1) - vis.ys) * Math.min(1, dt * 7);
          ang += cur.b.w * dt * 0.6;
        }
        shake = Math.max(0, shake - dt * 22); slow = Math.max(0, slow - dt);
        for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.l -= dt; if (q.l <= 0) { parts.splice(i, 1); continue; } q.vy += (q.s ? 0 : 700) * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.r += q.vr * dt; }
        for (let i = flashes.length - 1; i >= 0; i--) { flashes[i].l -= dt; if (flashes[i].l <= 0) flashes.splice(i, 1); }
        for (let i = 0; i < 2; i++) { const n = net[i]; let tgt = 0; if (cur && cur.b.h < 0) { const h = hoopOf(i); const dx = cur.b.x - h.cx, dy = cur.b.y - h.y; if (Math.abs(dx) < 50 && dy > -10 && dy < 60) tgt = dx * 0.4; } n.v += ((tgt - n.s) * 120 - n.v * 7) * dt; n.s += n.v * dt; }
      }
      let lastT = 0;
      function frame(t) {
        if (dead) return; raf = requestAnimationFrame(frame);
        const dt = Math.min(0.05, (t - (lastT || t)) / 1000); lastT = t;
        update(dt); draw(t);
      }
      function draw(t) {
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (!cur) { c.fillStyle = '#0b1030'; c.fillRect(0, 0, VW, VH); return; }
        const s = cur, P = { dbl: modVal(s, 'x', -1) }, a = clampf((performance.now() - tB) / iv0(), 0, 1);
        // background
        const bx = (s.b.x - W / 2) * sc;
        const lay = (cvs, k, al) => { if (!cvs) return; c.globalAlpha = al; c.drawImage(cvs[k], -bgM - bx * (k ? 0.035 : 0.012), -bgM); c.globalAlpha = 1; };
        if (bgA && bgFade < 1) { lay(bgA, 0, 1); lay(bgA, 1, 1); c.globalAlpha = bgFade; }
        c.globalAlpha = bgFade < 1 ? bgFade : 1; if (bgB) { c.drawImage(bgB[0], -bgM - bx * 0.012, -bgM); c.drawImage(bgB[1], -bgM - bx * 0.035, -bgM); } c.globalAlpha = 1;
        if (!bgB) { c.fillStyle = '#0b1030'; c.fillRect(0, 0, VW, VH); }
        // ambient
        if (curTh === 4) { c.fillStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i < 60; i++) { const x = ((i * 97 + t * 0.03 * (1 + i % 3)) % (VW + 20)) - 10, y = ((i * 53 + t * 0.06 * (1 + i % 4)) % (VH + 20)) - 10; c.fillRect(x + Math.sin(t / 700 + i) * 6, y, 2.4, 2.4); } }
        else if (curTh === 3) { c.globalAlpha = 0.12 + 0.08 * Math.sin(t / 400); c.fillStyle = lg(c, 0, 0, VW, 0, [[0, 'rgba(255,62,165,0)'], [((t / 3000) % 1), 'rgba(255,62,165,0.9)'], [1, 'rgba(34,211,238,0)']]); c.fillRect(0, hudH, VW, VH); c.globalAlpha = 1; }
        else if (curTh === 1 || curTh === 2 || curTh === 5) { c.fillStyle = 'rgba(255,255,255,0.14)'; for (let i = 0; i < 3; i++) { const x = ((i * 330 + t * 0.012 * (1 + i)) % (VW + 300)) - 150; c.beginPath(); c.ellipse(x, hudH + 30 + i * 22, 90, 10, 0, 0, 7); c.fill(); } }
        // camera
        const zoom = 1 + slow * 0.03, shx = shake ? (Math.random() - 0.5) * shake : 0, shy = shake ? (Math.random() - 0.5) * shake : 0;
        c.save(); c.setTransform(dpr * sc * zoom, 0, 0, dpr * sc * zoom, dpr * (ox + W * sc / 2 - W / 2 * sc * zoom + shx), dpr * (oy + GY * sc - GY * sc * zoom + shy));
        // interpolate
        const pos = s.c.map((k, i) => { if (!A || !A.c[i]) return B.c[i]; const o = A.c[i], n = B.c[i], r = new Array(14); for (let j = 0; j < 14; j++) r[j] = o[j] + (n[j] - o[j]) * a; return r; });
        const bpx = A ? A.x + (B.x - A.x) * a : B.x, bpy = A ? A.y + (B.y - A.y) * a : B.y, br = s.b.r || 15;
        const H0 = hoopOf(0), H1 = hoopOf(1);
        drawHoopBack(H0, P); drawHoopBack(H1, P);
        if (s.b.h < 0) { trail.push([bpx, bpy]); if (trail.length > 9) trail.shift(); } else trail.length = 0;
        const sp = Math.hypot(s.b.vx, s.b.vy);
        if (sp > 420 && trail.length > 2) for (let i = 0; i < trail.length - 1; i++) { c.globalAlpha = (i / trail.length) * 0.32; c.fillStyle = '#ff9a3c'; c.beginPath(); c.arc(trail[i][0], trail[i][1], br * (0.35 + 0.6 * i / trail.length), 0, 7); c.fill(); } c.globalAlpha = 1;
        const order = pos.map((p, i) => i).sort((x, y) => pos[x][5] - pos[y][5]);
        for (const i of order) drawChar(i, pos[i], s.c[i].t, s.b.h === i);
        drawBall(bpx, bpy, br, ang, s.b.h >= 0);
        if (s.b.h >= 0) { const p = pos[s.b.h], q = SKIN[s.b.h % 4]; for (const k of [3, 4]) { c.beginPath(); c.arc(p[2 * k], p[2 * k + 1], 5.4, 0, 7); c.fillStyle = q; c.fill(); c.lineWidth = 2.4; c.strokeStyle = '#140e30'; c.stroke(); } }
        drawNet(H0, net[0].s); drawNet(H1, net[1].s); drawHoopFront(H0); drawHoopFront(H1);
        // markers for own characters
        for (let i = 0; i < s.c.length; i++) {
          const owners = s.cp ? s.cp[i] : []; const own = me >= 0 ? owners.indexOf(me) >= 0 : owners.length > 0;
          if (!own || s.ph === 3) continue; const p = pos[i], hy = p[1] - HR0 * vis.hs - 14 + Math.sin(t / 220) * 2;
          c.fillStyle = '#fff'; c.beginPath(); c.moveTo(p[0] - 6, hy - 6); c.lineTo(p[0] + 6, hy - 6); c.lineTo(p[0], hy + 2); c.closePath(); c.fill();
        }
        if (bpy < GY - 330) { c.fillStyle = '#ff9a3c'; c.beginPath(); c.moveTo(bpx, GY - 330 + 14 / sc); c.lineTo(bpx - 7 / sc, GY - 330 + 2 / sc); c.lineTo(bpx + 7 / sc, GY - 330 + 2 / sc); c.fill(); }
        for (const q of parts) { c.globalAlpha = Math.min(1, q.l * 2); c.fillStyle = q.c; if (q.s) { c.beginPath(); c.arc(q.x, q.y, q.w * q.l * 2, 0, 7); c.fill(); } else { c.save(); c.translate(q.x, q.y); c.rotate(q.r); c.fillRect(-q.w / 2, -q.w / 4, q.w, q.w / 2); c.restore(); } }
        c.globalAlpha = 1;
        c.restore();
        // overlays
        if (slow > 0) { const v = c.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.3, VW / 2, VH / 2, Math.max(VW, VH) * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(10,5,40,' + 0.5 * Math.min(1, slow) + ')'); c.fillStyle = v; c.fillRect(0, 0, VW, VH); }
        drawHud(s);
        c.textAlign = 'center'; c.textBaseline = 'middle';
        if (s.ph === 0 && s.t > 0 && s.t <= 3) { const n = Math.ceil(s.t), f = s.t - Math.floor(s.t); c.font = '900 ' + Math.round(54 * (1 + (f > 0 ? (1 - f) * 0.25 : 0))) + 'px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = 'rgba(255,255,255,' + (0.4 + 0.5 * (1 - f)) + ')'; c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 14; c.fillText(String(n), VW / 2, oy + (GY - 150) * sc); c.shadowBlur = 0; }
        flashes.forEach((f, i) => { c.globalAlpha = Math.min(1, f.l * 2); c.font = '900 ' + Math.round(Math.min(40, VW * 0.09)) + 'px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = f.c; c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 12; c.fillText(f.t, VW / 2, oy + (GY - 250) * sc - (1.1 - f.l) * 26 + i * 40); c.shadowBlur = 0; c.globalAlpha = 1; });
        if (!port && t < 9000 + (tStart || (tStart = t))) { c.font = '700 12px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = 'rgba(255,255,255,0.55)'; c.textAlign = 'left'; c.fillText(me >= 0 ? 'Click, tap or Space: jump. Hold to raise arms, release to throw.' : 'Left side: Space. Right side: Enter.', 14, VH - 16); }
      }
      let tStart = 0, raf = 0;
      const iv0 = () => iv;
      fit(); if (ctx.onResize) ctx.onResize(() => { fit(); });
      raf = requestAnimationFrame(frame);
      return {
        destroy() {
          dead = true; cancelAnimationFrame(raf); releaseAll();
          window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', releaseAll); D.removeEventListener('visibilitychange', vc);
          if (root.parentNode) root.parentNode.removeChild(root);
        }
      };
    }
  };
  Arcade.register(game);
})();
