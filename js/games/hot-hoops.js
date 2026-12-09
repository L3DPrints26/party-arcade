/* Hot Hoops: one-button 2v2 balance basketball. Stiff characters rock like inverted pendulums on their feet.
   Own 2D rigid-body engine (120 Hz fixed step, impulse solver, hinged motor arms). Host simulates, everyone renders. */
(function () {
  'use strict';

  // text is the slowest thing a 2D canvas draws: keep each string as a bitmap and copy it
  function textCache(c) {
    const M = new Map(), P = CanvasRenderingContext2D.prototype;
    function draw(op, str, x, y) {
      const t = c.getTransform(), k = Math.ceil(Math.hypot(t.a, t.b) * 4) / 4, px = parseFloat((/([\d.]+)px/.exec(c.font) || [0, 16])[1]);
      if (!k || px * k > 150) return P[op].call(c, str, x, y);
      const lw = op === 'strokeText' ? c.lineWidth : 0, st = op === 'strokeText' ? c.strokeStyle : c.fillStyle, key = op + c.font + st + lw + k + '|' + str;
      let s = M.get(key);
      if (!s) {
        const w = Math.ceil(c.measureText(str).width + lw * 2 + 6), h = Math.ceil(px * 1.5 + lw * 2), cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.ceil(w * k)); cv.height = Math.max(1, Math.ceil(h * k));
        const g = cv.getContext('2d'); g.scale(k, k); g.font = c.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = lw;
        if (lw) g.strokeStyle = st; else g.fillStyle = st; g[op](str, w / 2, h / 2);
        s = { cv: cv, w: cv.width / k, h: cv.height / k, tw: w - lw * 2 - 6 };
        M.set(key, s); if (M.size > 240) M.delete(M.keys().next().value);
      }
      const al = c.textAlign, cx = al === 'center' ? x : al === 'right' || al === 'end' ? x - s.tw / 2 : x + s.tw / 2, cy = c.textBaseline === 'middle' ? y : y - px * 0.35;
      c.drawImage(s.cv, cx - s.w / 2, cy - s.h / 2, s.w, s.h);
    }
    c.fillText = (str, x, y) => draw('fillText', String(str), x, y);
    c.strokeText = (str, x, y) => draw('strokeText', String(str), x, y);
    return c;
  }
  Arcade.css(`
.g-hot-hoops{position:relative;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:#0d1030;margin:0 auto;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.g-hot-hoops canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
`);
  const W = 800, H = 450, GY = 400, XL = 0, XR = 800, CEIL = 0;
  const DT = 1 / 120, G0 = 1900, PI = Math.PI, TAU = PI * 2;
  const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100, r4 = (v) => Math.round(v * 10000) / 10000;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const wrap = (a) => { a %= TAU; return a > PI ? a - TAU : a < -PI ? a + TAU : a; };
  const rnd = (S) => { S.rs = (Math.imul(S.rs, 1664525) + 1013904223) >>> 0; return S.rs / 4294967296; };
  const gauss = (S) => { let s = 0; for (let i = 0; i < 4; i++) s += rnd(S); return (s - 2) * 1.732; };

  // body geometry (local: x right, h = height above the feet)
  const BODY_R = 14, HR0 = 19, BODY_LO = 17, BODY_HI = 58, SHO_H = 60, HEAD_BASE = 71, ARM_L0 = 50, HAND_R = 9, ARM_R = 6.5, FOOT_W = 8;
  const JV0 = 650, JH = 1300, COOL = 0.45, LEAN = 1.1; // LEAN: furthest a body can tip from upright (rad)
  const STAT = { x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0, im: 0, ii: 0 };

  // jitter-smoothed playback of the ~30/s snapshots (uneven network arrival must not show on screen)
  function smoother() {
    const q = []; let iv = 33, jit = 0, last = 0;
    return {
      push(s, now) {
        let ts = now;
        if (q.length) {
          const d = now - last;
          if (d < 200) { const c = Math.max(8, Math.min(70, d)); iv += (c - iv) * 0.05; jit += (Math.abs(c - iv) - jit) * 0.1; }
          ts = q[q.length - 1].ts + iv; ts += (now - ts) * 0.1;
          if (Math.abs(now - ts) > 150) { ts = now; q.length = 0; }
        }
        last = now; q.push({ s: s, ts: ts }); if (q.length > 8) q.shift();
      },
      // the two snapshots to blend and how far between them (a little past 1 when a packet is late)
      at(now) {
        const n = q.length; if (!n) return null;
        if (n < 2) return { a: q[0].s, b: q[0].s, t: 1 };
        const rt = now - iv - Math.min(70, jit * 2);
        let i = 1; while (i < n - 1 && q[i].ts < rt) i++;
        const a = q[i - 1], b = q[i];
        return { a: a.s, b: b.s, t: Math.max(0, Math.min(1.25, (rt - a.ts) / (b.ts - a.ts || 33))) };
      }
    };
  }

  // ---------- modifiers ----------
  function pickMods(S) {
    if (S.ch === 2) return [];
    const wild = S.ch === 1, r = rnd(S);
    const n = wild ? 2 + (rnd(S) * 3 | 0) : (r < 0.3 ? 1 : r < 0.82 ? 2 : 3);
    const cats = ['h', 'a', 'r', 'y', 'b', 'g', 'x', 'h', 'a', 'b', 'g'];
    const out = [], used = {};
    let guard = 0;
    while (out.length < n && guard++ < 50) {
      const k = cats[rnd(S) * cats.length | 0]; if (used[k]) continue; used[k] = 1;
      const lo = rnd(S) < 0.5;
      if (k === 'h') out.push(['h', lo ? (wild ? 0.45 : 0.62) : (wild ? 2.2 : 1.7)]);
      else if (k === 'a') out.push(['a', lo ? (wild ? 0.45 : 0.62) : (wild ? 2.1 : 1.65)]);
      else if (k === 'r') out.push(['r', lo ? (wild ? 0.7 : 0.8) : (wild ? 1.6 : 1.35)]);
      else if (k === 'y') out.push(['y', lo ? (wild ? 0.68 : 0.78) : (wild ? 1.3 : 1.18)]);
      else if (k === 'g') out.push(['g', lo ? (wild ? 0.45 : 0.65) : (wild ? 1.7 : 1.4)]);
      else if (k === 'b') out.push(['b', ['hv', 'lt', 'bn', 'bg', 'sm'][rnd(S) * 5 | 0]]);
      else out.push(['x', 1]);
    }
    return out;
  }
  function params(S) {
    const o = { hs: 1, as: 1, rs: 1, ys: 1, gs: 1, br: 15, bm: 0.35, be: 0.7, bg: 1, dbl: 0 };
    for (const m of S.mo) {
      const k = m[0], v = m[1];
      if (k === 'h') o.hs = v; else if (k === 'a') o.as = v; else if (k === 'r') o.rs = v; else if (k === 'y') o.ys = v;
      else if (k === 'g') o.gs = v; else if (k === 'x') o.dbl = 1;
      else if (k === 'b') {
        if (v === 'hv') { o.bm = 0.9; o.be = 0.5; o.bg = 1.15; }
        else if (v === 'lt') { o.bm = 0.15; o.be = 0.68; o.bg = 0.75; }
        else if (v === 'bn') { o.be = 0.97; }
        else if (v === 'bg') { o.br = 22; o.bm = 0.55; }
        else if (v === 'sm') { o.br = 10.5; o.bm = 0.2; }
      }
    }
    return o;
  }
  function hoop(P, sd) {
    const rw = 84 * P.rs, y = GY - 205 * P.ys, bx = sd ? XR : XL, fx = sd ? XR - rw : XL + rw;
    return { sd, y, bx, fx, bk: bx + (sd ? -5 : 5), cx: (bx + fx) / 2, rw };
  }
  function dimsOf(P) {
    const hr = HR0 * P.hs, hh = HEAD_BASE + hr * 0.72, mh = 0.28 * P.hs * P.hs, la = ARM_L0 * P.as, ma = 0.07 * (0.6 + 0.4 * P.as);
    const mb = 0.8, M = mb + mh, hc = (mb * 37.5 + mh * hh) / M;
    const I = mb * (67 * 67 / 12 + (37.5 - hc) * (37.5 - hc)) + mh * (hh - hc) * (hh - hc) + 0.5 * mh * hr * hr + 60;
    return { hr, hh, mh, la, ma, M, hc, I, ia: ma * la * la / 8 + 0.015 * la * la / 4 };
  }
  function setDims(c, P) {
    const d = dimsOf(P), g = G0, ar = c.ar, wn = 6.9, Ip = d.I + d.M * d.hc * d.hc, Mg = d.M * g * d.hc;
    c.k = { hr: r2(d.hr), hh: r2(d.hh), la: r2(d.la), hc: r2(d.hc), M: d.M, I: d.I, ia: d.ia, ka: Mg + wn * wn * Ip, ca: 2 * 0.3 * wn * Ip, tm: 2.2 * Mg, mg: Mg, ip: Ip, jv: JV0 * Math.pow(P.gs, 0.35) };
    c.im = 1 / d.M; c.ii = 1 / d.I; ar.im = 1 / d.ma; ar.ii = 1 / d.ia;
  }
  const bpt = (c, lx, lh) => { const s = Math.sin(c.a), co = Math.cos(c.a), d = lh - c.k.hc; return [c.x + lx * co + d * s, c.y + lx * s - d * co]; };
  const feet = (c) => bpt(c, 0, 0);
  function armGeo(c) {
    const sh = bpt(c, 0, SHO_H), ar = c.ar, dx = Math.sin(ar.a), dy = -Math.cos(ar.a), L = c.k.la;
    return { sx: sh[0], sy: sh[1], dx, dy, tx: sh[0] + dx * L, ty: sh[1] + dy * L };
  }
  function snapArm(c) {
    const g = armGeo(c), L = c.k.la;
    c.ar.x = g.sx + g.dx * L / 2; c.ar.y = g.sy + g.dy * L / 2;
  }
  function relax(c) { // resting arm angle (relative to body) that keeps the hand off the floor
    return Math.min(2.7, Math.acos(clamp((18 - SHO_H) / c.k.la, -1, 1)));
  }

  // ---------- characters ----------
  const SPAWN = [190, 610, 320, 480];
  function mkChar(S, i, f) {
    const c = {
      i, t: i % 2, x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0, im: 1, ii: 1, k: null, ar: { x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0, im: 1, ii: 1 },
      gt: 0, on: -1, jb: 0, jc: 0, u: 0, bt: 0, sh: 0, gcd: 0, ph: 0, om: 6, ld: 0, air: 0
    };
    c.ph = rnd(S) * TAU; c.om = TAU / (0.95 + 0.22 * rnd(S));
    return c;
  }
  function spawn(S, c, P) {
    setDims(c, P);
    const x = S.f === 1 ? (c.i ? 540 : 260) : SPAWN[c.i];
    c.x = x; c.y = GY - c.k.hc - 0.5; c.a = (rnd(S) - 0.5) * 0.3; c.vx = 0; c.vy = 0; c.w = 0; c.gt = 0.1; c.on = -1;
    c.jb = 0; c.jc = 0; c.u = 0; c.bt = 0; c.sh = 0; c.gcd = 0;
    const ar = c.ar; ar.a = c.a + (c.t ? -1 : 1) * relax(c); ar.vx = ar.vy = ar.w = 0; snapArm(c);
  }
  const dirOf = (c) => (c.t ? -1 : 1);

  // ---------- geometry helpers ----------
  function closest(ax, ay, bx, by, cx, cy, dx, dy) {
    const d1x = bx - ax, d1y = by - ay, d2x = dx - cx, d2y = dy - cy, rx = ax - cx, ry = ay - cy;
    const a = d1x * d1x + d1y * d1y, e = d2x * d2x + d2y * d2y, f = d2x * rx + d2y * ry;
    let s, t;
    if (a < 1e-9 && e < 1e-9) { s = t = 0; }
    else if (a < 1e-9) { s = 0; t = clamp(f / e, 0, 1); }
    else {
      const c = d1x * rx + d1y * ry;
      if (e < 1e-9) { t = 0; s = clamp(-c / a, 0, 1); }
      else {
        const b = d1x * d2x + d1y * d2y, den = a * e - b * b;
        s = den > 1e-9 ? clamp((b * f - c * e) / den, 0, 1) : 0;
        t = (b * s + f) / e;
        if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
      }
    }
    return [ax + d1x * s, ay + d1y * s, cx + d2x * t, cy + d2y * t];
  }
  function pairC(sa, sb, e, mu, out) {
    const q = closest(sa.x1, sa.y1, sa.x2, sa.y2, sb.x1, sb.y1, sb.x2, sb.y2);
    let dx = q[2] - q[0], dy = q[3] - q[1];
    const d = Math.hypot(dx, dy), rr = sa.r + sb.r;
    if (d >= rr) return;
    let nx, ny;
    if (d < 1e-5) { nx = 0; ny = -1; } else { nx = dx / d; ny = dy / d; }
    const pen = rr - d;
    out.push({ A: sa.B, B: sb.B, nx, ny, px: q[0] + nx * (sa.r - pen / 2), py: q[1] + ny * (sa.r - pen / 2), pen, e, mu, jn: 0, jt: 0, sa, sb });
  }
  function planeC(sh, P, out, ground, isBall) {
    const pts = sh.ty === 5 || sh.x1 === sh.x2 && sh.y1 === sh.y2 ? [[sh.x1, sh.y1]] : [[sh.x1, sh.y1], [sh.x2, sh.y2]];
    const r = sh.r, e = isBall ? P.be * 0.9 : 0.05, mu = isBall ? 0.4 : 1.1;
    for (const p of pts) {
      let d;
      if (ground && (d = p[1] + r - GY) > 0) out.push({ A: STAT, B: sh.B, nx: 0, ny: -1, px: p[0], py: p[1] + r - d / 2, pen: d, e: isBall ? P.be : e, mu, jn: 0, jt: 0, sa: null, sb: sh, gnd: 1 });
      if ((d = XL + r - p[0]) > 0) out.push({ A: STAT, B: sh.B, nx: 1, ny: 0, px: p[0] - r + d / 2, py: p[1], pen: d, e, mu: 0.2, jn: 0, jt: 0, sa: null, sb: sh });
      if ((d = p[0] + r - XR) > 0) out.push({ A: STAT, B: sh.B, nx: -1, ny: 0, px: p[0] + r - d / 2, py: p[1], pen: d, e, mu: 0.2, jn: 0, jt: 0, sa: null, sb: sh });
      if ((d = CEIL + r - p[1]) > 0) out.push({ A: STAT, B: sh.B, nx: 0, ny: 1, px: p[0], py: p[1] - r + d / 2, pen: d, e, mu: 0.2, jn: 0, jt: 0, sa: null, sb: sh });
    }
  }
  function charShapes(c) {
    const b0 = bpt(c, 0, BODY_LO), b1 = bpt(c, 0, BODY_HI), hd = bpt(c, 0, c.k.hh), ag = armGeo(c);
    const f0 = bpt(c, -FOOT_W, 2), f1 = bpt(c, FOOT_W, 2);
    return [
      { B: c, ci: c.i, ty: 0, x1: b0[0], y1: b0[1], x2: b1[0], y2: b1[1], r: BODY_R },
      { B: c, ci: c.i, ty: 1, x1: hd[0], y1: hd[1], x2: hd[0], y2: hd[1], r: c.k.hr },
      { B: c.ar, ci: c.i, ty: 2, x1: ag.sx, y1: ag.sy, x2: ag.tx, y2: ag.ty, r: ARM_R },
      { B: c.ar, ci: c.i, ty: 3, x1: ag.tx, y1: ag.ty, x2: ag.tx, y2: ag.ty, r: HAND_R },
      { B: c, ci: c.i, ty: 4, x1: f0[0], y1: f0[1], x2: f1[0], y2: f1[1], r: 2 }
    ];
  }

  function ev(S, type, x, y, m, e) {
    if (S.sim) return;
    S.en++; S.ev.push([S.en, type, Math.round(x), Math.round(y), Math.round(m || 0), e == null ? -1 : e]);
    if (S.ev.length > 7) S.ev.shift();
  }

  // ---------- one physics step ----------
  function armTarget(S, c) {
    const dir = dirOf(c), b = S.b;
    if (c.sh > 0) return { phi: dir * 1.55, soft: 0 };
    if (c.u) return { phi: 0, soft: 0 };
    if (b.h === c.i) return { phi: dir * 0.6, soft: 0.5 };
    return { phi: dir * (relax(c) + 0.1 * Math.sin(S.tm * c.om * 1.7 + c.ph)), soft: 1 };
  }
  function applyForces(S, P, c, dt) {
    const k = c.k, ar = c.ar, g = G0 * P.gs;
    c.vy += g * dt; ar.vy += g * dt;
    // ankle: PD toward the sway target when something supports the feet, weak righting torque in the air
    let tq;
    if (c.gt > 0) {
      const tgt = 0.122 * Math.sin(S.tm * c.om + c.ph) + 0.03 * Math.sin(S.tm * c.om * 2.3 + c.ph * 2);
      tq = clamp(k.ka * wrap(tgt - c.a) - k.ca * c.w, -k.tm, k.tm);
    } else {
      tq = clamp(0.045 * k.ka * wrap(-c.a) - 0.5 * k.ca * c.w * 0.45, -0.3 * k.tm, 0.3 * k.tm);
    }
    c.w += tq * c.ii * dt;
    // arm motor
    const at = armTarget(S, c), soft = at.soft;
    const wn = soft === 1 ? 9 : soft ? 20 : 38, ze = soft === 1 ? 0.45 : 0.9;
    const kp = k.ia * wn * wn, kd = 2 * ze * wn * k.ia, tmax = k.ia * (soft === 1 ? 140 : 640);
    const t = clamp(kp * wrap(c.a + at.phi - ar.a) - kd * (ar.w - c.w), -tmax, tmax);
    ar.w += t * ar.ii * dt; c.w -= t * c.ii * dt * 0.3;
  }

  function stepWorld(S, P) {
    const dt = DT, b = S.b, cs = S.c;
    for (const c of cs) {
      applyForces(S, P, c, dt);
      c.gt = Math.max(0, c.gt - dt); c.jb = Math.max(0, c.jb - dt); c.jc = Math.max(0, c.jc - dt); c.sh = Math.max(0, c.sh - dt); c.gcd = Math.max(0, c.gcd - dt);
      if (c.on >= 0 && c.gt <= 0) c.on = -1;
    }
    b.r = P.br; b.im = 1 / P.bm; b.ii = 1 / (0.5 * P.bm * P.br * P.br);
    const held = b.h >= 0, live = !b.fz;
    if (live && !held) { b.vy += G0 * P.gs * P.bg * dt; }
    // gather shapes
    const sh = cs.map(charShapes), con = [];
    const ballSh = { B: b, ci: -1, ty: 5, x1: b.x, y1: b.y, x2: b.x, y2: b.y, r: b.r };
    for (let i = 0; i < cs.length; i++) {
      for (const s of sh[i]) {
        if (s.ty === 4) planeC(s, P, con, true, false);
        else if (s.ty === 3 || s.ty === 2) planeC(s, P, con, false, false);
        else planeC(s, P, con, true, false);
      }
      for (let j = i + 1; j < cs.length; j++) {
        if (Math.abs(cs[i].x - cs[j].x) > 260 || Math.abs(cs[i].y - cs[j].y) > 260) continue;
        for (let p = 0; p < 4; p++) for (let q = 0; q < 4; q++) pairC(sh[i][p], sh[j][q], 0.25, 0.5, con);
      }
      if (live && !held && !(b.nct > 0 && b.nc === i) && Math.abs(cs[i].x - b.x) < 240 && Math.abs(cs[i].y - b.y) < 240) for (let p = 0; p < 4; p++) pairC(sh[i][p], ballSh, P.be * 0.9, 0.5, con);
    }
    if (live && !held) {
      planeC(ballSh, P, con, true, true);
      for (let sd = 0; sd < 2; sd++) {
        const h = hoop(P, sd);
        if (b.vy >= 0) for (const rx of [h.bk, h.fx]) pairC({ B: STAT, x1: rx, y1: h.y, x2: rx, y2: h.y, r: 4.5 }, ballSh, P.be * 0.8, 0.3, con);
      }
    }
    // support flags from contacts
    for (const c of con) {
      if (c.gnd && c.sb.ty !== 5) { const ch = c.sb.B === STAT ? null : (c.sb.ci >= 0 ? cs[c.sb.ci] : null); if (ch && c.nx === 0 && c.ny === -1) ch.gt = 0.09; }
      else if (c.sa && c.sb && c.sa.ci >= 0 && c.sb.ci >= 0 && c.sa.ci !== c.sb.ci) {
        if (c.ny > 0.6 && c.sa.ty !== 2 && c.sa.ty !== 3 && c.sb.ty !== 2) { cs[c.sa.ci].gt = 0.09; cs[c.sa.ci].on = c.sb.ci; }
        else if (c.ny < -0.6 && c.sb.ty !== 2 && c.sb.ty !== 3 && c.sa.ty !== 2) { cs[c.sb.ci].gt = 0.09; cs[c.sb.ci].on = c.sa.ci; }
      }
    }
    // contact + joint solve
    for (const c of con) {
      const A = c.A, B = c.B, nx = c.nx, ny = c.ny;
      c.rax = c.px - A.x; c.ray = c.py - A.y; c.rbx = c.px - B.x; c.rby = c.py - B.y;
      const rnA = c.rax * ny - c.ray * nx, rnB = c.rbx * ny - c.rby * nx, tx = -ny, ty = nx;
      const rtA = c.rax * ty - c.ray * tx, rtB = c.rbx * ty - c.rby * tx;
      c.kn = A.im + B.im + A.ii * rnA * rnA + B.ii * rnB * rnB;
      c.kt = A.im + B.im + A.ii * rtA * rtA + B.ii * rtB * rtB;
      const dvx = B.vx - B.w * c.rby - A.vx + A.w * c.ray, dvy = B.vy + B.w * c.rbx - A.vy - A.w * c.rax, vn = dvx * nx + dvy * ny;
      c.vn0 = vn;
      const rest = vn < -110 ? -c.e * vn : 0, pos = Math.min(0.22 / dt * Math.max(c.pen - 0.4, 0), 140);
      c.bv = Math.max(rest, pos);
    }
    const joints = cs.map((ch) => { const g = armGeo(ch); return { c: ch, sx: g.sx, sy: g.sy }; });
    for (let it = 0; it < 12; it++) {
      for (const c of con) {
        const A = c.A, B = c.B;
        let dvx = B.vx - B.w * c.rby - A.vx + A.w * c.ray, dvy = B.vy + B.w * c.rbx - A.vy - A.w * c.rax;
        let l = -(dvx * c.nx + dvy * c.ny - c.bv) / c.kn, nj = Math.max(c.jn + l, 0); l = nj - c.jn; c.jn = nj;
        let px = l * c.nx, py = l * c.ny;
        A.vx -= px * A.im; A.vy -= py * A.im; A.w -= A.ii * (c.rax * py - c.ray * px);
        B.vx += px * B.im; B.vy += py * B.im; B.w += B.ii * (c.rbx * py - c.rby * px);
        dvx = B.vx - B.w * c.rby - A.vx + A.w * c.ray; dvy = B.vy + B.w * c.rbx - A.vy - A.w * c.rax;
        const tx = -c.ny, ty = c.nx, mx = c.mu * c.jn;
        l = -(dvx * tx + dvy * ty) / c.kt; nj = clamp(c.jt + l, -mx, mx); l = nj - c.jt; c.jt = nj;
        px = l * tx; py = l * ty;
        A.vx -= px * A.im; A.vy -= py * A.im; A.w -= A.ii * (c.rax * py - c.ray * px);
        B.vx += px * B.im; B.vy += py * B.im; B.w += B.ii * (c.rbx * py - c.rby * px);
      }
      for (const jn of joints) { // shoulder hinge
        const A = jn.c, B = A.ar, rax = jn.sx - A.x, ray = jn.sy - A.y, rbx = jn.sx - B.x, rby = jn.sy - B.y;
        const dvx = B.vx - B.w * rby - A.vx + A.w * ray, dvy = B.vy + B.w * rbx - A.vy - A.w * rax;
        const k11 = A.im + B.im + A.ii * ray * ray + B.ii * rby * rby, k22 = A.im + B.im + A.ii * rax * rax + B.ii * rbx * rbx, k12 = -A.ii * rax * ray - B.ii * rbx * rby;
        const det = k11 * k22 - k12 * k12 || 1e-9;
        const px = (k22 * -dvx - k12 * -dvy) / det, py = (-k12 * -dvx + k11 * -dvy) / det;
        A.vx -= px * A.im; A.vy -= py * A.im; A.w -= A.ii * (rax * py - ray * px);
        B.vx += px * B.im; B.vy += py * B.im; B.w += B.ii * (rbx * py - rby * px);
      }
    }
    // events from impacts
    for (const c of con) {
      if (c.sa && c.sb && c.vn0 < -140 && S.k !== undefined) {
        if (c.sb.ty === 5 || (c.sa && c.sa.ty === 5)) { if (-c.vn0 > 150 && b.ht <= 0) { ev(S, 1, c.px, c.py, -c.vn0); b.ht = 0.1; } }
        else if (c.sa.ci >= 0 && c.sb.ci >= 0 && -c.vn0 > 160 && S.bt2 <= 0) { ev(S, 7, c.px, c.py, -c.vn0); S.bt2 = 0.12; }
      } else if (c.gnd && c.sb.ty === 5 && c.vn0 < -160 && b.ht <= 0) { ev(S, 1, c.px, c.py, -c.vn0); b.ht = 0.1; }
      else if (c.gnd && c.sb.ty === 4 && c.vn0 < -220) { const ch = S.c[c.sb.ci]; if (ch.ld <= 0) { ev(S, 8, c.px, c.py, -c.vn0, ch.i); ch.ld = 0.2; ch.w += (rnd(S) - 0.5) * 1.2; } }
      else if (!c.sa && c.sb.ty === 5 && c.vn0 < -160 && b.ht <= 0) { ev(S, 1, c.px, c.py, -c.vn0); b.ht = 0.1; }
    }
    // integrate
    for (const c of cs) {
      const sp = Math.hypot(c.vx, c.vy); if (sp > 1000) { c.vx *= 1000 / sp; c.vy *= 1000 / sp; }
      c.w = clamp(c.w, -16, 16); c.ar.w = clamp(c.ar.w, -60, 60);
      if (c.gt <= 0) c.w *= 1 - 0.35 * dt;
      c.x += c.vx * dt; c.y += c.vy * dt; c.a = wrap(c.a + c.w * dt);
      if (c.a > LEAN) { c.a = LEAN; if (c.w > 0) c.w = 0; } else if (c.a < -LEAN) { c.a = -LEAN; if (c.w < 0) c.w = 0; }
      c.ar.a += c.ar.w * dt; snapArm(c);
    }
    if (live && !held) {
      const sp = Math.hypot(b.vx, b.vy); if (sp > 1400) { b.vx *= 1400 / sp; b.vy *= 1400 / sp; }
      b.w = clamp(b.w, -60, 60);
      b.py = b.y; b.x += b.vx * dt; b.y += b.vy * dt; b.ang += b.w * dt;
    }
    ballLogic(S, P, dt);
    S.bt2 = Math.max(0, (S.bt2 || 0) - dt); b.ht = Math.max(0, b.ht - dt); b.nct = Math.max(0, (b.nct || 0) - dt); b.gc = Math.max(0, b.gc - dt);
    for (const c of cs) c.ld = Math.max(0, c.ld - dt);
  }

  function handPos(c) { const g = armGeo(c); return { x: g.tx, y: g.ty, dx: g.dx, dy: g.dy }; }
  function holdBall(S, c) {
    const b = S.b, g = armGeo(c), L = b.r * 0.62;
    b.x = g.tx + g.dx * L; b.y = g.ty + g.dy * L; b.py = b.y;
    const ar = c.ar; b.vx = ar.vx + (-ar.w * (g.ty - ar.y)); b.vy = ar.vy + ar.w * (g.tx - ar.x); b.w = 0;
  }
  function ballLogic(S, P, dt) {
    const b = S.b, cs = S.c;
    if (b.fz) return;
    if (b.h >= 0) {
      const c = cs[b.h]; holdBall(S, c); b.hd += dt;
      if (b.hd > 6) { popFree(S, c); return; }
      if (S.ph === 1 && b.gc <= 0) { // steal
        let best = -1, bd = 1e9;
        for (const o of cs) {
          if (o.i === c.i || o.gcd > 0) continue;
          const g = armGeo(o), d = Math.hypot(g.tx - b.x, g.ty - b.y), d2 = Math.hypot(g.tx - armGeo(c).tx, g.ty - armGeo(c).ty);
          const dd = Math.min(d - b.r - HAND_R, d2 - 2 * HAND_R);
          if (dd < 1 && dd < bd) { bd = dd; best = o.i; }
        }
        if (best >= 0) {
          const old = b.h; b.h = best; b.gc = COOL; b.hd = 0; cs[old].gcd = COOL; cs[best].gcd = 0;
          ev(S, 4, b.x, b.y, 0, best);
        }
      }
      return;
    }
    // scoring + net
    for (let sd = 0; sd < 2; sd++) {
      const h = hoop(P, sd), lo = Math.min(h.bk, h.fx), hi = Math.max(h.bk, h.fx);
      if (S.ph === 1 && b.py < h.y && b.y >= h.y && b.vy > 0 && b.x > lo && b.x < hi) score(S, P, sd);
      if (b.x > lo - 4 && b.x < hi + 4 && b.y > h.y && b.y < h.y + 62) {
        const k = Math.exp(-6 * dt); b.vx *= k; if (b.vy > 260) b.vy = 260 + (b.vy - 260) * Math.exp(-14 * dt); b.vy *= Math.exp(-1.2 * dt);
        b.nt = 0.3;
      }
    }
    // grab
    if (S.ph === 1 && b.gc <= 0) {
      let best = -1, bd = 1e9;
      for (const c of cs) {
        if (c.gcd > 0) continue;
        const g = armGeo(c), d = Math.hypot(g.tx - b.x, g.ty - b.y) - b.r - HAND_R;
        if (d < 1 && d < bd) { bd = d; best = c.i; }
      }
      if (best >= 0) { b.h = best; b.gc = COOL; b.hd = 0; b.rest = 0; ev(S, 3, b.x, b.y, 0, best); }
    }
    // stuck ball
    if (Math.hypot(b.vx, b.vy) < 28) { b.rest += dt; if (b.rest > 3 && S.ph === 1) { b.rest = 0; b.vy = -620; b.vx = (rnd(S) - 0.5) * 300; ev(S, 10, b.x, b.y, 0); } } else b.rest = 0;
  }
  function popFree(S, c) {
    const b = S.b; b.h = -1; b.vy = -560; b.vx = (rnd(S) - 0.5) * 260; b.gc = 0.5; b.hd = 0; c.gcd = 0.9; ev(S, 10, b.x, b.y, 0);
  }
  function score(S, P, sd) {
    const team = sd === 0 ? 1 : 0, pts = P.dbl ? 2 : 1;
    S.s[team] += pts; S.ph = 2; S.t = 1.7; S.lw = team;
    ev(S, 6, hoop(P, sd).cx, hoop(P, sd).y, pts, team);
    if (S.s[team] >= S.pts || (S.sd && S.s[0] !== S.s[1])) { S.w = team; S.ph = 3; S.t = 2.1; S.sl = 1.6; }
    else if (P.dbl) S.sl = 0.5;
  }

  // ---------- shooting ----------
  const GB = (P) => G0 * P.gs * P.bg;
  function planShot(P, x, y, sd) { // assisted ballistic arc to the rim center
    const h = hoop(P, sd), tx = h.cx, ty = h.y, g = GB(P), dx = tx - x, up = y - ty;
    const clr = clamp(50 + 0.09 * Math.abs(dx), 50, 105), ha = Math.max(up, 0) + clr;
    const v0 = Math.sqrt(2 * g * ha), t1 = v0 / g, t2 = Math.sqrt(2 * Math.max(ha - up, 1) / g);
    const vx = dx / (t1 + t2), sp = Math.hypot(vx, v0), k = sp > 1380 ? 1380 / sp : 1;
    return { vx: vx * k, vy: -v0 * k };
  }
  function shotBias(c, P, vx0) { // systematic effect of the body state on the release (shown in the preview)
    const s = Math.sign(vx0) || 1;
    return { sp: 1 + 0.12 * c.a * s - 0.045 * (c.vy / 600) , an: -0.05 * c.w * s * 0.1 };
  }
  function shotErr(c) { // timing quality 0 (perfect) .. 2 (awful)
    const gr = c.gt > 0 ? 0.3 : 0;
    return clamp(0.9 * Math.abs(c.a) / 0.3 + 0.8 * Math.abs(c.w) / 2.5 + 1.1 * Math.abs(c.vy) / 700 + 0.35 * Math.abs(c.vx) / 500 + gr, 0, 2.2);
  }
  function shotVel(S, c, P, noisy) {
    const b = S.b, sd = c.t ? 0 : 1, pl = planShot(P, b.x, b.y, sd), bi = shotBias(c, P, pl.vx), e = shotErr(c);
    let sp = bi.sp, an = bi.an;
    let dv = 0;
    if (noisy) { sp += gauss(S) * (0.0025 + 0.075 * e * e + 0.012 * e); an += gauss(S) * (0.003 + 0.07 * e * e + 0.012 * e); dv = gauss(S) * (4 + 30 * e + 55 * e * e); }
    const ca = Math.cos(an), sa = Math.sin(an);
    let vx = (pl.vx * ca - pl.vy * sa) * sp + dv; const sg = Math.sign(pl.vx) || (c.t ? -1 : 1);
    if (vx * sg < 40) vx = sg * (40 + 0.1 * Math.abs(pl.vx)); // a bad release can fall short, never backward
    return { vx, vy: (pl.vx * sa + pl.vy * ca) * sp, e };
  }
  function shoot(S, c, P) {
    const b = S.b; if (b.h !== c.i) return;
    const v = shotVel(S, c, P, true);
    holdBall(S, c);
    b.h = -1; b.vx = v.vx + c.vx * 0.2; b.vy = v.vy; b.w = (c.t ? -1 : 1) * 14; b.gc = 0.12; b.hd = 0; c.gcd = 0.4; c.sh = 0.32; b.nc = c.i; b.nct = 0.2;
    ev(S, 5, b.x, b.y, Math.round(v.e * 50), c.i);
  }
  function jump(S, c, P) {
    const k = c.k;
    c.vy = Math.min(c.vy, 0) - k.jv;
    c.vx = c.vx * 0.3 + Math.sin(c.a) * JH;
    c.w = c.w * 0.5 + (rnd(S) - 0.5) * 0.6;
    if (c.on >= 0) { const o = S.c[c.on]; if (o) { o.vy += k.jv * c.k.M / o.k.M * 0.7; } }
    c.gt = 0; c.on = -1; c.jc = 0.2; c.jb = 0;
    ev(S, 2, c.x, GY, 0, c.i);
  }
  function press(S, c, P) {
    const was = c.u; c.u = 1;
    if (S.b.h === c.i && !was && c.gt <= 0) { shoot(S, c, P); return; }
    if (c.gt > 0 && c.jc <= 0) jump(S, c, P); else c.jb = 0.13;
  }
  function release(S, c, P) { c.u = 0; c.jb = 0; if (S.b.h === c.i) shoot(S, c, P); }

  // ---------- rounds ----------
  function newRound(S) {
    S.r++; S.mo = pickMods(S); const P = params(S);
    for (const c of S.c) spawn(S, c, P);
    const b = S.b; b.r = P.br; b.x = W / 2; b.y = GY - 270; b.py = b.y; b.vx = 0; b.vy = 0; b.w = 0; b.h = -1; b.fz = 1; b.gc = 0; b.hd = 0; b.rest = 0; b.ht = 0; b.nt = 0;
    S.ph = 0; S.t = 2.0; S.rt = 0; S.sl = 0;
    ev(S, 11, W / 2, 100, S.mo.length);
  }
  function resetBall(S, P) {
    const b = S.b; b.r = P.br; b.x = W / 2; b.y = GY - 280; b.py = b.y; b.vx = (rnd(S) - 0.5) * 120; b.vy = -200; b.w = 0; b.h = -1; b.fz = 0; b.gc = 0; b.hd = 0; b.rest = 0;
    S.rt = 0; ev(S, 9, b.x, b.y, 0);
  }

  // ---------- bots ----------
  const LV = [null,
    { rt: 0.55, te: 0.17, mk: 0.55, tilt: 0.0, rch: 70, pw: 9, eg: 9, hes: 1.4 },
    { rt: 0.42, te: 0.12, mk: 0.4, tilt: 0.04, rch: 90, pw: 9, eg: 1.4, hes: 0.9 },
    { rt: 0.26, te: 0.08, mk: 0.13, tilt: 0.07, rch: 125, pw: 2.2, eg: 1.15, hes: 0.32 },
    { rt: 0.12, te: 0.03, mk: 0.04, tilt: 0.09, rch: 165, pw: 0.9, eg: 0.9, hes: 0.04, low: 1 },
    { rt: 0.06, te: 0.012, mk: 0.01, tilt: 0.10, rch: 190, pw: 0.7, eg: 0.85, hes: 0.02, low: 1 }];
  function botDecide(S, key, mine, L) {
    const bm = S.bm[key] || (S.bm[key] = { t: 0, d: 0, ht: 0, hold: 0, off: 0, lr: 0 });
    const dt = S.tm - (bm.lt == null ? S.tm : bm.lt); bm.lt = S.tm;
    if (bm.d) bm.ht += dt; else bm.lr += dt;
    if (S.tm < bm.t) return bm.d;
    bm.t = S.tm + L.rt * (0.5 + rnd(S));
    if (S.ph !== 1) return bm.d;
    const b = S.b, hb = b.h >= 0 ? S.c[b.h] : null, mineHold = hb && mine.indexOf(hb) >= 0;
    const my = mine.length ? mine : S.c;
    let d = bm.d;
    const near = (tx) => { let q = my[0], bd = 1e9; for (const c of my) { const dd = Math.abs(c.x - tx); if (dd < bd) { bd = dd; q = c; } } return q; };
    if (mineHold) {
      if (!bm.d) { if (hb.gt > 0 && Math.abs(hb.a) < 0.32 && bm.lr > L.hes && (Math.abs(hb.w) < L.pw || bm.lr > L.hes + 0.35)) { d = 1; bm.ht = 0; bm.hold = 9; bm.off = gauss(S) * L.te; } }
      else if (hb.gt <= 0) { if (hb.vy > -(G0 * S.gsx * bm.off) - 15 || rnd(S) < L.mk * 0.2) d = 0; }
      else if (shotErr(hb) <= L.eg || bm.ht > 1.5) d = 0;
      bm.t = S.tm + (bm.d && hb.gt <= 0 ? Math.max(0.03, L.rt * 0.35) : bm.t - S.tm);
    } else if (hb) {
      const c = near(hb.x), dx = hb.x - c.x, ad = Math.abs(dx);
      if (bm.d) { if (bm.ht > bm.hold) d = 0; }
      else if (bm.lr > 0.1) {
        if (ad < L.rch + 25 && Math.abs(hb.y - c.y) < 170) { d = 1; bm.ht = 0; bm.hold = 0.55; }
        else if (c.gt > 0 && Math.sin(c.a) * Math.sign(dx) > L.tilt && ad > 150) { d = 1; bm.ht = 0; bm.hold = 0.12; }
      }
    } else {
      const c = near(b.x), dx = b.x - c.x, ad = Math.abs(dx);
      if (bm.d) { if (bm.ht > bm.hold) d = 0; }
      else if (bm.lr > 0.1) {
        const low = L.low && b.y > GY - 70 && Math.abs(b.vy) < 150; // hanging hands scoop a low ball: keep the button up, then jump-shoot
        if (ad < L.rch && b.y < GY - 20 && b.y > c.y - 230 && !(low && ad < 60)) { d = 1; bm.ht = 0; bm.hold = 0.6; }
        else if (c.gt > 0 && Math.sin(c.a) * Math.sign(dx) > L.tilt && ad > (low ? 50 : 120)) { d = 1; bm.ht = 0; bm.hold = 0.1; }
      }
    }
    if (rnd(S) < L.mk * 0.12) d = bm.d ? (rnd(S) < 0.5 ? 0 : 1) : (rnd(S) < 0.3 ? 1 : 0);
    if (d !== bm.d) { bm.d = d; if (d) bm.ht = 0; else bm.lr = 0; }
    return bm.d;
  }
  const ownedChars = (S, p) => S.c.filter((c) => S.cp[c.i].indexOf(p) >= 0);

  // ---------- game object ----------
  const game = {
    id: 'hot-hoops',
    title: 'Hot Hoops',
    tagline: 'One button. Wobbly hoops. Pure chaos.',
    how: 'Each team has one button. Tap to jump (you leap the way your body is rocking), hold to raise your arms, let go to shoot. Touch the ball with a hand to grab it, and touch the hand holding it to steal it. The court changes after every point. First team to the target wins.',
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
      const O = '#17112e';
      const man = (x, y, s, rot, jer, sho, skin, hair, arm) => {
        const ax = Math.sin(arm) * 52, ay = -Math.cos(arm) * 52;
        const limb = (x1, y1, x2, y2, w, c) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${O}" stroke-width="${w + 7}" stroke-linecap="round" fill="none"/><path d="M${x1} ${y1}L${x2} ${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
        return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><ellipse cx="0" cy="4" rx="26" ry="7" fill="#000" opacity=".28" transform="rotate(${-rot})"/>` +
          `<rect x="-13" y="-30" width="10" height="28" rx="3" fill="${skin}" stroke="${O}" stroke-width="3.5"/><rect x="3" y="-30" width="10" height="28" rx="3" fill="${skin}" stroke="${O}" stroke-width="3.5"/>` +
          `<rect x="-16" y="-9" width="16" height="9" rx="4.5" fill="#fff" stroke="${O}" stroke-width="3.5"/><rect x="1" y="-9" width="16" height="9" rx="4.5" fill="#fff" stroke="${O}" stroke-width="3.5"/>` +
          `<rect x="-15" y="-42" width="30" height="19" rx="5" fill="${sho}" stroke="${O}" stroke-width="3.5"/>` +
          `<rect x="-16" y="-74" width="32" height="38" rx="9" fill="${jer}" stroke="${O}" stroke-width="3.5"/><rect x="-16" y="-52" width="32" height="6" fill="#fff" opacity=".85"/>` +
          limb(0, -64, ax, -64 + ay, 11, skin) + `<circle cx="${ax}" cy="${-64 + ay}" r="10" fill="${skin}" stroke="${O}" stroke-width="3.5"/>` +
          `<circle cx="0" cy="-92" r="19" fill="${skin}" stroke="${O}" stroke-width="3.5"/><path d="M-19 -94 A19 19 0 0 1 19 -94 Q0 -108 -19 -94Z" fill="${hair}" stroke="${O}" stroke-width="3"/>` +
          `<circle cx="3" cy="-90" r="3" fill="${O}"/><circle cx="12" cy="-90" r="3" fill="${O}"/><path d="M5 -80 Q9 -76 13 -80" stroke="${O}" stroke-width="2.6" fill="none" stroke-linecap="round"/></g>`;
      };
      return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
<rect width="512" height="512" fill="#2e33a8"/><circle cx="260" cy="250" r="190" fill="#3b41c4"/><circle cx="260" cy="250" r="120" fill="#4a50d8"/>
<rect y="392" width="512" height="120" fill="#ff9a3d"/><rect y="392" width="512" height="10" fill="#17112e" opacity=".55"/><path d="M0 452H512" stroke="#fff" stroke-width="6" opacity=".6"/><ellipse cx="256" cy="470" rx="150" ry="22" fill="none" stroke="#fff" stroke-width="6" opacity=".5"/>
<g><rect x="410" y="30" width="102" height="124" rx="12" fill="#fff" stroke="${O}" stroke-width="7"/><rect x="440" y="78" width="60" height="50" rx="5" fill="none" stroke="#e8452a" stroke-width="7"/>
<path d="M330 150H430" stroke="${O}" stroke-width="20" stroke-linecap="round"/><path d="M330 150H430" stroke="#ff4a1c" stroke-width="11" stroke-linecap="round"/><circle cx="330" cy="150" r="9" fill="#ff4a1c" stroke="${O}" stroke-width="5"/>
<path d="M336 160L350 214M356 160L362 218M376 160L374 220M396 160L386 218M416 160L398 214M340 182H412M346 200H404" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none"/></g>
<g transform="translate(232 96)"><circle r="44" fill="#ff8a1f" stroke="${O}" stroke-width="7"/><path d="M-44 0H44M0 -44V44M-30 -32Q-12 0 -30 32M30 -32Q12 0 30 32" stroke="${O}" stroke-width="6" fill="none" stroke-linecap="round"/><ellipse cx="-16" cy="-22" rx="14" ry="8" fill="#fff" opacity=".5" transform="rotate(-35 -16 -22)"/></g>
${man(120, 440, 2.5, -4, '#ff7a1a', '#b84a00', '#f2c19a', '#2a1b12', 0.3)}${man(310, 448, 2.3, 6, '#5b5cf0', '#2c2ea6', '#a96e48', '#17112e', -0.25)}
</svg>`;
    },

    init(players, opts) {
      opts = opts || {};
      const n = Math.max(2, Math.min(4, players.length || 2)), f = opts.format === '1v1' ? 1 : 2;
      const pts = [3, 5, 7, 10].indexOf(+opts.points) >= 0 ? +opts.points : 5;
      const S = {
        n, f, nm: players.map((p) => String((p && p.name) || 'Player').slice(0, 16)), k: 0, tm: 0, acc: 0, rs: ((opts.seed != null ? opts.seed | 0 : (Math.random() * 1e9) | 0) >>> 0) || 1,
        ch: opts.chaos === 'Wild' ? 1 : opts.chaos === 'Off' ? 2 : 0, pts, s: [0, 0], ph: 0, t: 0, rt: 0, r: 0, sl: 0, ov: 0, w: -1, lw: -1, sd: 0, gsx: 1, bt2: 0,
        en: 0, ev: [], mo: [], in: [], eq: [], cp: [], c: [], bm: {}, th: 0, pv: 0,
        b: { x: W / 2, y: GY - 270, py: GY - 270, vx: 0, vy: 0, w: 0, ang: 0, h: -1, r: 15, im: 1 / 0.35, ii: 1 / (0.5 * 0.35 * 225), gc: 0, hd: 0, fz: 1, rest: 0, ht: 0, nt: 0 }
      };
      for (let i = 0; i < n; i++) S.in.push(0);
      const nc = f === 1 ? 2 : 4;
      // 1-2 humans: each controls a whole team; 3-4 humans: one character each (bots fill the other chars)
      let idx = []; for (let i = 0; i < n; i++) if (!(players[i] && players[i].bot)) idx.push(i);
      if (!idx.length) for (let i = 0; i < n; i++) idx.push(i);
      const teamOwn = idx.length <= 2 ? [idx[0], idx.length > 1 ? idx[1] : (idx[0] === 0 ? 1 : 0)] : null;
      for (let ci = 0; ci < nc; ci++) {
        const owners = [];
        if (teamOwn) owners.push(teamOwn[ci % 2]);
        else if (f === 2) { if (ci < n) owners.push(ci); }
        else for (let p = 0; p < n; p++) if (p % 2 === ci) owners.push(p);
        S.cp.push(owners); S.c.push(mkChar(S, ci, f));
      }
      S.th = (S.rs >>> 4) % 6;
      newRound(S);
      return S;
    },

    action(S, p, a) {
      if (!a || a.k !== 'in') return null;
      const i = (a.p >= 0 && a.p < S.n) ? a.p | 0 : p;
      if (!(i >= 0 && i < S.n)) return null;
      const d = a.d ? 1 : 0;
      if (d === S.in[i]) return S;
      S.in[i] = d; S.eq.push([i, d]); if (S.eq.length > 16) S.eq.shift();
      return S;
    },

    tick(S, dt) {
      if (S.ov) return;
      dt = clamp(+dt || 0, 0, 0.1); S.k++; S.tm += dt;
      const P = params(S); S.gsx = P.gs;
      // phases (real time)
      if (S.ph === 0) { S.t -= dt; if (S.t <= 0) { S.ph = 1; S.b.fz = 0; S.b.vy = -260; ev(S, 12, W / 2, GY - 250, 0); } }
      else if (S.ph === 1) {
        S.rt += dt;
        if (S.rt > 30) resetBall(S, P);
        if (!S.sd && S.tm > 420 && S.s[0] !== S.s[1]) { S.w = S.s[0] > S.s[1] ? 0 : 1; S.ph = 3; S.t = 0.5; }
        else if (!S.sd && S.tm > 420) { S.sd = 1; ev(S, 9, W / 2, 100, 1); }
      } else if (S.ph === 2) { S.t -= dt; if (S.t <= 0) newRound(S); }
      else if (S.ph === 3) { S.t -= dt; if (S.t <= 0) S.ov = 1; }
      // input events: process the queue, then bots for unowned characters
      for (const e of S.eq) {
        S.ap = S.ap || []; S.ap[e[0]] = e[1];
        for (const c of S.c) if (S.cp[c.i].indexOf(e[0]) >= 0) {
          let v = 0; for (const o of S.cp[c.i]) if (S.ap[o]) v = 1;
          if (v !== c.bt) { c.bt = v; v ? press(S, c, P) : release(S, c, P); }
        }
      }
      S.eq.length = 0;
      for (const c of S.c) {
        if (S.cp[c.i].length) { let v = 0; for (const o of S.cp[c.i]) if (S.in[o]) v = 1; if (v !== c.bt) { c.bt = v; v ? press(S, c, P) : release(S, c, P); } }
        else { const w = botDecide(S, 'c' + c.i, [c], LV[3]); if (w !== c.bt) { c.bt = w; w ? press(S, c, P) : release(S, c, P); } }
        if (c.jb > 0 && c.gt > 0 && c.u && c.jc <= 0) jump(S, c, P);
      }
      // physics
      if (S.sl > 0) { S.sl -= dt; dt *= 0.35; }
      S.acc += dt; let n = 0;
      while (S.acc >= DT - 1e-9 && n < 8) { S.acc -= DT; stepWorld(S, P); n++; }
      if (S.acc > DT * 2) S.acc = 0;
      // preview of the assisted shot for the holder
      S.pv = 0;
      if (S.b.h >= 0 && S.ph === 1) { const c = S.c[S.b.h], v = shotVel(S, c, P, false); S.pv = [r1(v.vx), r1(v.vy), r2(v.e)]; }
      for (const c of S.c) { c.x = r4(c.x); c.y = r4(c.y); }
      S.sl = Math.max(0, S.sl);
    },

    ai(S, p, diff) {
      if (S.ov) return null;
      const L = LV[diff >= 1 && diff <= 5 ? diff | 0 : 3], mine = ownedChars(S, p);
      if (!mine.length) return null;
      const want = botDecide(S, 'p' + p, mine, L);
      if (want !== (S.in[p] ? 1 : 0)) return { k: 'in', d: want };
      return null;
    },

    redact(S) {
      const b = S.b;
      return {
        k: S.k, ph: S.ph, t: r1(S.t), rt: r1(S.rt), s: S.s, pts: S.pts, f: S.f, n: S.n, mo: S.mo, th: S.th, sl: S.sl > 0 ? 1 : 0, ov: S.ov, w: S.w, lw: S.lw, sd: S.sd, en: S.en, ev: S.ev, r: S.r,
        c: S.c.map((c) => { const f = feet(c); return [r1(f[0]), r1(f[1]), r2(c.a), r2(c.ar.a), (c.gt > 0 ? 1 : 0) | (c.u ? 2 : 0) | (b.h === c.i ? 4 : 0) | (c.sh > 0 ? 8 : 0) | (c.t ? 16 : 0), r1(c.vy)]; }),
        b: [r1(b.x), r1(b.y), r1(b.vx), r1(b.vy), r2(b.ang), b.h, b.r],
        pv: S.pv, cp: S.cp
      };
    },

    result(S) {
      if (!S.ov) return null;
      const sc = [], nm = ['Orange', 'Indigo'];
      for (let i = 0; i < S.n; i++) { let t = i % 2; for (const c of S.c) if (S.cp[c.i].indexOf(i) >= 0) { t = c.t; break; } sc.push(S.s[t]); }
      const t = S.s[0] + ' to ' + S.s[1];
      if (S.w < 0) return { winner: null, draw: true, text: 'Draw, ' + t, scores: sc };
      const owners = [];
      for (const c of S.c) if (c.t === S.w) for (const o of S.cp[c.i]) if (owners.indexOf(o) < 0) owners.push(o);
      // a team with two players has no single winner: name both instead of crediting one of them
      if (owners.length > 1) return { winner: null, team: { name: nm[S.w] + ' team', members: owners }, draw: false, text: nm[S.w] + ' team wins, ' + t + ': ' + owners.map((o) => (S.nm && S.nm[o]) || 'Player ' + (o + 1)).join(' and '), scores: sc };
      return { winner: owners.length ? owners[0] : S.w, draw: false, text: nm[S.w] + ' wins, ' + t, scores: sc };
    },

    _sim: { LV, stepWorld, params, hoop, dimsOf, pickMods, planShot, shotVel, shoot, press, release, jump, setDims, spawn, feet, armGeo, bpt, DT, W, H, GY, XL, XR, G0, newRound },

    mount(el, ctx) {
      const D = document, me = ctx.me, np = Math.max(2, (ctx.players && ctx.players.length) || 2);
      const root = D.createElement('div'); root.className = 'g-hot-hoops';
      const cv = D.createElement('canvas'); root.appendChild(cv); el.appendChild(root);
      const g = textCache(cv.getContext('2d'));
      const TC = ['#ff7a1a', '#5b5cf0'], TD = ['#b84a00', '#2c2ea6'], TL = ['#ffb36b', '#a3a4ff'];
      const SKIN = ['#f5cba0', '#c68a5e', '#8d5a3b', '#e9b48a'], HAIR = ['#2a1b12', '#14141a', '#8a4a1e', '#d9a73e'], NUM = ['7', '23', '10', '4'];
      const OUT = '#17112e';
      let VW = 300, VH = 300, dpr = 1, port = false, sc = 1, ox = 0, oy = 0, hudH = 0, padH = 0, dead = false, raf = 0;
      let A = null, B = null, cur = null, lastEn = -1, shake = 0, lastCd = -1, sfxT = 0;
      const parts = [], flashes = [], trail = [], nets = [{ x: 0, v: 0 }, { x: 0, v: 0 }], vis = { hs: 1, as: 1, rs: 1, ys: 1 };
      let sky = '#0d1030', bg = null, bgKey = '', banT = -9, banMods = [], banR = 0, slowT = 0;
      const myTeam = (s) => { if (me < 0) return -1; for (let i = 0; i < s.c.length; i++) if (s.cp[i].indexOf(me) >= 0) return i % 2; return -1; };
      const mine = (t) => me < 0 || (cur ? myTeam(cur) === t : me % 2 === t);
      const sfx = (n) => { try { ctx.sfx(n); } catch (x) { } };
      const rr = (x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); } };
      const modVal = (s, k, d) => { for (const m of s.mo) if (m[0] === k) return m[1]; return d; };
      const ballMod = (s) => { for (const m of s.mo) if (m[0] === 'b') return m[1]; return ''; };

      // ---------- layout ----------
      // Portrait is narrow, so the view follows the ball and fits in whatever is near it, instead of showing
      // the whole 800-wide court at half size. Anyone left outside gets an arrow at the edge.
      const cam = { x: 0, w: W, min: 440, max: 600 };
      function camera(s, k) {
        let lo = W / 2 - 220, hi = W / 2 + 220;
        if (s) {
          lo = s.bx - 60; hi = s.bx + 60;
          const items = s.pts.slice().sort((a, b) => Math.abs(a - s.bx) - Math.abs(b - s.bx));
          if (s.hoop >= 0) items.unshift(s.hoop);
          for (const x of items) {
            const a = Math.min(lo, Math.max(0, x - 46)), b = Math.max(hi, Math.min(W, x + 46));
            if (b - a <= cam.max) { lo = a; hi = b; }
          }
        }
        const tw = clamp(hi - lo, cam.min, cam.max), tx = clamp((lo + hi) / 2 - tw / 2, 0, W - tw);
        cam.w += (tw - cam.w) * k; cam.x = clamp(cam.x + (tx - cam.x) * k, 0, W - cam.w);
        if (s) cam.x = clamp(clamp(cam.x, s.bx + 30 - cam.w, s.bx - 30), 0, W - cam.w);
        sc = Math.min(VW / cam.w, (VH - hudH - padH - 84) / H);
        const bottom = VH - padH - 80;
        oy = bottom - H * sc; ox = (VW - cam.w * sc) / 2 - cam.x * sc;
      }
      function fit() {
        const sz = ctx.size || { w: el.clientWidth, h: el.clientHeight };
        VW = Math.max(160, sz.w | 0); VH = Math.max(160, sz.h | 0); dpr = Math.min(1.5, window.devicePixelRatio || 1, Math.max(1, Math.sqrt(14e5 / (VW * VH))));
        root.style.width = VW + 'px'; root.style.height = VH + 'px';
        cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
        port = VH > VW * 1.1;
        if (port) {
          hudH = Math.round(clamp(VH * 0.12, 70, 96)); padH = Math.round(clamp(VH * 0.22, 120, 200));
          sc = VW / cam.w; camera(0, 1);
        } else { hudH = 0; padH = 0; sc = Math.min(VW / W, VH / H); ox = (VW - W * sc) / 2; oy = (VH - H * sc) / 2; }
        bgKey = '';
      }

      // ---------- court backgrounds (drawn once per size/theme, in court units) ----------
      const hash = (i) => { const v = Math.sin(i * 127.1 + 31.7) * 43758.5453; return v - Math.floor(v); };
      function mkThemes(g) {
        const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
        const CI = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
        const PL = (pts, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); };
        const LG = (y0, y1, stops) => { const gr = g.createLinearGradient(0, y0, 0, y1); stops.forEach((s, i) => gr.addColorStop(i / (stops.length - 1), s)); g.fillStyle = gr; g.fillRect(0, y0, W, y1 - y0); };
        function floor(top, bot, line, acc) {
          R(0, 372, W, H - 372, top); R(0, 372, W, 6, 'rgba(0,0,0,.14)');
          g.fillStyle = bot; g.fillRect(0, 428, W, H - 428);
          g.strokeStyle = line; g.globalAlpha = 0.6; g.lineWidth = 3; g.lineJoin = 'round';
          g.beginPath(); g.moveTo(0, 384); g.lineTo(W, 384); g.moveTo(0, 440); g.lineTo(W, 440); g.moveTo(400, 384); g.lineTo(400, 440); g.stroke();
          g.beginPath(); g.ellipse(400, 412, 70, 19, 0, 0, TAU); g.stroke();
          for (let sd = 0; sd < 2; sd++) {
            const q = (x) => (sd ? W - x : x); g.beginPath(); g.moveTo(q(0), 384); g.lineTo(q(150), 384); g.lineTo(q(185), 440); g.lineTo(q(0), 440); g.stroke();
            g.globalAlpha = 0.18; g.fillStyle = acc; g.fill(); g.globalAlpha = 0.6;
          }
          g.globalAlpha = 1;
        }
        return [
          () => { // gym
            LG(0, 372, ['#41528a', '#222c55']);
            for (let r = 0; r < 5; r++) { R(0, 250 + r * 24, W, 24, r % 2 ? '#1c2550' : '#232e5f'); for (let x = (r % 2) * 8; x < W; x += 16) CI(x + 8, 250 + r * 24 + 9, 5.5, ['#7686bf', '#d9a07a', '#9fb0e4', '#b97466', '#8697d6'][(hash(x + r * 99) * 5) | 0]); }
            for (let i = 0; i < 5; i++) R(70 + i * 150, 22, 90, 10, '#fff4c8');
            [110, 320, 480, 690].forEach((x, i) => { const c = i % 2 ? '#2f5fd0' : '#e8553a'; R(x - 28, 36, 56, 66, c); PL([x - 28, 102, x, 88, x + 28, 102], c); R(x - 28, 58, 56, 9, '#fff'); });
            floor('#d98b3a', '#c97a2c', '#fff', '#2f66c9');
          },
          () => { // rooftop sunset
            LG(0, 372, ['#ffa06a', '#ff5f84', '#5a3a82']);
            CI(580, 250, 66, '#ffd98a'); for (let i = 0; i < 4; i++) R(510, 262 + i * 14, 140, 4 + i * 2, '#ff6c80');
            for (let L = 0; L < 2; L++) for (let x = -10 + L * 30, k = 0; x < W; k++) { const w = 46 + hash(k + L * 40) * 40, h = 90 + hash(k * 3 + L) * (L ? 60 : 90); R(x, 372 - h, w, h, L ? '#2c2150' : '#3d2c68'); if (L) for (let wy = 372 - h + 10; wy < 350; wy += 18) for (let wx = x + 8; wx < x + w - 8; wx += 14) if (hash(wx * 7 + wy) > 0.55) R(wx, wy, 6, 8, '#ffd98a'); x += w + 6; }
            R(0, 350, W, 24, '#251b48'); R(0, 350, W, 5, '#4a3880');
            floor('#53496f', '#403a5a', '#ffd98a', '#ffd98a');
          },
          () => { // beach
            LG(0, 372, ['#79cfff', '#d8f4ff']);
            CI(150, 90, 40, '#fff4b0'); [[300, 70], [520, 110], [660, 56]].forEach((c) => { CI(c[0], c[1], 22, '#fff'); CI(c[0] + 24, c[1] + 4, 17, '#fff'); CI(c[0] - 24, c[1] + 5, 15, '#fff'); });
            R(0, 250, W, 70, '#2aa1d6'); for (let i = 0; i < 6; i++) R(40 + i * 130, 262 + (i % 3) * 18, 70, 4, '#8fdcff');
            R(0, 320, W, 52, '#f1dc9a');
            [[56, 1], [744, -1]].forEach((p) => { const x = p[0], d = p[1]; g.strokeStyle = '#8a5a2e'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, 372); g.quadraticCurveTo(x + d * 18, 280, x + d * 46, 190); g.stroke(); for (let k = 0; k < 5; k++) { g.save(); g.translate(x + d * 46, 190); g.rotate(-1.9 + k * 0.9 + (d < 0 ? 0.3 : 0)); g.fillStyle = k % 2 ? '#2f9a52' : '#38b862'; g.beginPath(); g.ellipse(34, 0, 36, 10, 0, 0, TAU); g.fill(); g.restore(); } });
            floor('#f4d98c', '#e6c373', '#fff', '#ffffff');
          },
          () => { // neon arena
            LG(0, 372, ['#0a0820', '#1c1148']);
            for (let i = 0; i < 4; i++) PL([150 + i * 170, 0, 190 + i * 170, 0, 200 + i * 170, 372, 80 + i * 170, 372], 'rgba(120,140,255,.07)');
            g.lineWidth = 5; [[140, '#ff3df2'], [96, '#31f0ff']].forEach((r) => { g.strokeStyle = r[1]; g.globalAlpha = 0.5; g.beginPath(); g.arc(400, 210, r[0], 0, TAU); g.stroke(); }); g.globalAlpha = 1;
            R(0, 28, W, 6, '#31f0ff'); R(0, 40, W, 3, '#ff3df2');
            for (let x = 0; x < W; x += 13) { const h = 18 + hash(x) * 14; CI(x + 6, 372 - h, 7, '#120c33'); R(x, 372 - h, 13, h, '#120c33'); }
            floor('#181244', '#100c32', '#31f0ff', '#31f0ff');
          },
          () => { // snowy street
            LG(0, 372, ['#aebcdb', '#e9eff9']);
            for (let x = 0, k = 0; x < W; k++) { const w = 70 + hash(k) * 50, h = 120 + hash(k + 9) * 110; R(x, 372 - h, w, h, k % 2 ? '#5f6e99' : '#4b5a85'); R(x - 3, 372 - h - 8, w + 6, 12, '#fff'); for (let wy = 372 - h + 18; wy < 340; wy += 26) for (let wx = x + 10; wx < x + w - 14; wx += 22) R(wx, wy, 11, 14, hash(wx + wy) > 0.5 ? '#ffd28a' : '#3a4670'); x += w + 8; }
            [[70, 1], [740, 1.2]].forEach((t) => { for (let k = 0; k < 3; k++) { PL([t[0] - (46 - k * 10) * t[1], 372 - k * 44, t[0], 372 - 62 - k * 44, t[0] + (46 - k * 10) * t[1], 372 - k * 44], '#2d5a4a'); PL([t[0] - (24 - k * 5) * t[1], 372 - 34 - k * 44, t[0], 372 - 62 - k * 44, t[0] + (24 - k * 5) * t[1], 372 - 34 - k * 44], '#fff'); } });
            for (let i = 0; i < 110; i++) CI(hash(i) * W, hash(i + 500) * 370, 1.5 + hash(i + 99) * 1.8, 'rgba(255,255,255,.85)');
            floor('#e9f1fb', '#d3dff1', '#7f92b8', '#7f92b8');
          },
          () => { // desert canyon
            LG(0, 372, ['#ffe2ae', '#ff9d62']);
            CI(400, 170, 84, 'rgba(255,244,200,.8)');
            PL([0, 372, 0, 250, 90, 250, 120, 290, 220, 290, 250, 230, 340, 230, 380, 372], '#d26a3a'); PL([800, 372, 800, 220, 700, 220, 670, 270, 560, 270, 520, 210, 440, 210, 410, 372], '#c25d34');
            PL([0, 372, 0, 310, 160, 310, 190, 340, 300, 340, 330, 372], '#a24428'); PL([800, 372, 800, 300, 640, 300, 610, 336, 500, 336, 470, 372], '#93391f');
            [[100, 1], [715, 1.2]].forEach((c) => { const x = c[0], s = c[1]; R(x - 9 * s, 300, 18 * s, 72, '#3f8f4a'); CI(x, 300, 9 * s, '#3f8f4a'); R(x - 26 * s, 322, 10 * s, 28, '#3f8f4a'); R(x - 26 * s, 340, 28 * s, 10 * s, '#3f8f4a'); R(x + 16 * s, 312, 10 * s, 28, '#3f8f4a'); R(x - 2 * s, 332, 28 * s, 10 * s, '#3f8f4a'); });
            floor('#ebba79', '#d9a45f', '#fff3d6', '#fff3d6');
          }
        ];
      }
      function ensureBg(th) {
        const key = th + ':' + VW + 'x' + VH + ':' + dpr; if (key === bgKey && bg) return; bgKey = key;
        const bs = port ? Math.min(VW / cam.min, (VH - hudH - padH - 84) / H) : sc;
        bg = D.createElement('canvas'); bg.width = Math.round(W * bs * dpr); bg.height = Math.round(H * bs * dpr);
        const bx = bg.getContext('2d'); bx.scale(bs * dpr, bs * dpr); mkThemes(bx)[th % 6]();
        sky = ['#41528a', '#ffa06a', '#79cfff', '#0a0820', '#aebcdb', '#ffe2ae'][th % 6];
      }

      // ---------- effects ----------
      function confetti(x, y, team, n) {
        const cols = [TC[team], TL[team], '#ffffff', '#ffd166', TD[team]];
        for (let i = 0; i < n; i++) { const a = -PI / 2 + (Math.random() - 0.5) * 2.4, v = 180 + Math.random() * 420; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, c: cols[i % 5], l: 1.6 + Math.random() * 0.8, w: 5 + Math.random() * 4 }); }
      }
      function spark(x, y, col, n, v0) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = (v0 || 90) * (0.4 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 0, vr: 0, c: col, l: 0.3 + Math.random() * 0.25, w: 3, s: 1 }); } }
      function flash(txt, col) { flashes.push({ t: txt, c: col, l: 1.2 }); if (flashes.length > 2) flashes.shift(); }
      function showMods(s) { banT = performance.now(); banMods = s.mo.slice(); banR = s.r; }
      function onEvents(s) {
        if (lastEn < 0) { lastEn = s.en; return; }
        const now = performance.now();
        for (const e of s.ev) {
          if (e[0] <= lastEn) continue; lastEn = e[0];
          const t = e[1], x = e[2], y = e[3], m = e[4];
          if (t === 1) { if (m > 260 && now - sfxT > 60) { sfxT = now; sfx('pop'); } if (m > 700) shake = Math.max(shake, 2.5); }
          else if (t === 2) { sfx('tap'); spark(x, GY, 'rgba(255,255,255,.8)', 4, 60); }
          else if (t === 3) { sfx('pop'); spark(x, y, '#ffffff', 7, 140); }
          else if (t === 4) { sfx('pop'); sfx('whoosh'); spark(x, y, '#ffd166', 16, 220); shake = Math.max(shake, 5); flash('Steal', '#ffd166'); }
          else if (t === 5) sfx('whoosh');
          else if (t === 6) { const team = e[5]; sfx(mine(team) ? 'good' : 'bad'); shake = 9; confetti(x, y + 20, team, 80); flash(m > 1 ? 'Double points' : 'Basket', TL[team]); nets[x < W / 2 ? 0 : 1].v = 420; }
          else if (t === 7) { if (m > 200 && now - sfxT > 70) { sfxT = now; sfx('tap'); } spark(x, y, '#fff', 3, 80); if (m > 500) shake = Math.max(shake, 3); }
          else if (t === 8) { if (m > 300) spark(x, GY, 'rgba(255,255,255,.7)', 3, 50); }
          else if (t === 9) { sfx('bad'); flash(m ? 'Sudden death' : 'Ball reset', '#ffffff'); }
          else if (t === 10) { sfx('pop'); spark(x, y, '#fff', 8, 140); }
          else if (t === 11) { showMods(s); flashes.length = 0; trail.length = 0; sfx('deal'); }
          else if (t === 12) sfx('whoosh');
        }
      }
      const sm = smoother();
      ctx.onState((s) => {
        const first = !cur; cur = s;
        sm.push(s, performance.now());
        vis.hs = modVal(s, 'h', 1); vis.as = modVal(s, 'a', 1); vis.rs = modVal(s, 'r', 1); vis.ys = modVal(s, 'y', 1);
        if (first) { showMods(s); lastEn = s.en; }
        ensureBg(s.th);
        onEvents(s);
        slowT = s.sl ? 1 : 0;
        const cd = s.ph === 0 ? Math.ceil(s.t) : 0; if (cd !== lastCd && cd > 0 && cd <= 2) sfx('tick'); lastCd = cd;
      });

      // ---------- input ----------
      const zc = [0, 0, 0, 0], ptr = {}, keysDown = {}, pred = [];
      function setZone(z, on) {
        const was = zc[z] > 0; zc[z] = Math.max(0, zc[z] + (on ? 1 : -1));
        const now = zc[z] > 0;
        if (was !== now) ctx.send(me >= 0 ? { k: 'in', d: now ? 1 : 0 } : { k: 'in', d: now ? 1 : 0, p: z }, z);
        if (was !== now && cur && cur.ph === 1) cur.c.forEach((c, i) => {
          if (cur.cp[i].indexOf(z) < 0) return;
          pred[i] = now && !(c[4] & 2) ? { t: performance.now(), y: c[1], hop: c[4] & 1 } : now ? pred[i] : pred[i] && Object.assign(pred[i], { up: 1 });
        });
      }
      const zoneOf = (e) => { if (me >= 0) return me; const rc = root.getBoundingClientRect(); return clamp(Math.floor((e.clientX - rc.left) / Math.max(1, rc.width) * np), 0, np - 1); };
      root.addEventListener('pointerdown', (e) => { e.preventDefault(); const z = zoneOf(e); ptr[e.pointerId] = z; setZone(z, true); try { root.setPointerCapture(e.pointerId); } catch (x) { } });
      const pup = (e) => { const z = ptr[e.pointerId]; if (z == null) return; delete ptr[e.pointerId]; setZone(z, false); };
      root.addEventListener('pointerup', pup); root.addEventListener('pointercancel', pup);
      root.addEventListener('contextmenu', (e) => e.preventDefault());
      const KEYZ = { Space: 0, KeyW: 0, ShiftLeft: 0, Enter: 1, NumpadEnter: 1, ArrowUp: 1, ShiftRight: 1, KeyA: 2, KeyL: 3 };
      const KEYNAME = ['Space or W', 'Enter or Up arrow', 'A', 'L'];
      function kd(e) {
        let z = KEYZ[e.code];
        if (z == null) return;
        if (me >= 0) { if (z > 1) return; z = me; } else if (z >= np) return;
        e.preventDefault(); if (e.repeat || keysDown[e.code] != null) return; keysDown[e.code] = z; setZone(z, true);
      }
      function ku(e) { const z = keysDown[e.code]; if (z == null) return; delete keysDown[e.code]; setZone(z, false); }
      function releaseAll() { for (const k in keysDown) { setZone(keysDown[k], false); delete keysDown[k]; } for (const k in ptr) { setZone(ptr[k], false); delete ptr[k]; } }
      window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('blur', releaseAll);
      const vc = () => { if (D.hidden) releaseAll(); }; D.addEventListener('visibilitychange', vc);

      // ---------- drawing helpers ----------
      const pose = (i, al) => {
        const b = B.c[i], a = A ? A.c[i] : b, L = (p, q) => p + (q - p) * al, La = (p, q) => p + wrap(q - p) * al;
        const o = { x: L(a[0], b[0]), y: L(a[1], b[1]), a: La(a[2], b[2]), s: La(a[3], b[3]), f: b[4] }, q = pred[i];
        if (q) {
          const tau = (performance.now() - q.t) / 1000;
          if (tau > 0.55) pred[i] = null;
          else {
            if (q.hop) o.y = Math.min(o.y, q.y - Math.max(0, JV0 * tau - G0 * tau * tau / 2));
            if (!q.up && !(o.f & 2)) o.s += wrap(-o.s) * Math.min(1, tau / 0.12);
          }
        }
        return o;
      };
      const ballPos = (al) => { const b = B.b, a = A ? A.b : b; return { x: a[0] + (b[0] - a[0]) * al, y: a[1] + (b[1] - a[1]) * al, ang: a[4] + (b[4] - a[4]) * al, h: b[5], r: b[6], vx: b[2], vy: b[3] }; };
      const lwid = () => Math.max(2.8, 2.2 / sc);
      function limb(x1, y1, x2, y2, w, col) {
        g.lineCap = 'round'; g.strokeStyle = OUT; g.lineWidth = w + lwid() * 2; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      }
      function shade(hex, k) { const n = parseInt(hex.slice(1), 16); return 'rgb(' + ((n >> 16) * k | 0) + ',' + (((n >> 8) & 255) * k | 0) + ',' + ((n & 255) * k | 0) + ')'; }
      function drawArm(i, p, back) {
        const t = i % 2, la = ARM_L0 * vis.as, sx = p.x + SHO_H * Math.sin(p.a), sy = p.y - SHO_H * Math.cos(p.a);
        const dn = wrap(p.s - p.a - PI), raised = (p.f & 10) || (p.f & 4), ang = back ? (raised ? p.s + (t ? -0.18 : 0.18) : p.a + PI - dn * 0.75) : p.s, dx = Math.sin(ang), dy = -Math.cos(ang);
        const tx = sx + dx * la, ty = sy + dy * la, skin = back ? shade(SKIN[i], 0.82) : SKIN[i];
        limb(sx, sy, tx, ty, 10, skin);
        limb(sx, sy, sx + dx * la * 0.3, sy + dy * la * 0.3, 13, back ? TD[t] : TC[t]);
        g.fillStyle = skin; g.strokeStyle = OUT; g.lineWidth = lwid(); g.beginPath(); g.arc(tx, ty, HAND_R, 0, TAU); g.fill(); g.stroke();
      }
      function drawChar(i, p, ball) {
        const t = i % 2, dir = t ? -1 : 1, hr = HR0 * vis.hs, hh = HEAD_BASE + hr * 0.72, f = p.f, air = !(f & 1), lw = lwid();
        const col = TC[t], dk = TD[t], skin = SKIN[i], hair = HAIR[i];
        const hgt = clamp((GY - p.y) / 260, 0, 1);
        g.fillStyle = 'rgba(0,0,0,' + (0.3 - 0.12 * hgt) + ')'; g.beginPath(); g.ellipse(p.x, GY + 2, 24 * (1 - hgt * 0.4), 6.5 * (1 - hgt * 0.3), 0, 0, TAU); g.fill();
        drawArm(i, p, true);
        g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.scale(dir, 1);
        g.lineJoin = 'round'; g.strokeStyle = OUT; g.lineWidth = lw;
        const box = (x, y, w, h, r, c) => { g.fillStyle = c; rr(x, y, w, h, r); g.fill(); g.stroke(); };
        box(-14, -30, 12, 28, 3.5, skin); box(2, -30, 12, 28, 3.5, skin);
        box(-18, -10, 19, 10, 5, '#ffffff'); box(-1, -10, 19, 10, 5, '#ffffff');
        box(-17, -43, 34, 20, 6, dk);
        box(-18, -75, 36, 39, 10, col);
        g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(-17.5, -52, 35, 5);
        g.save(); g.scale(dir, 1); g.fillStyle = '#fff'; g.font = '800 15px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = dk; g.strokeText(NUM[i], 0, -61); g.fillText(NUM[i], 0, -61); g.restore();
        g.strokeStyle = OUT; g.lineWidth = lw;
        const st = i % 4;
        if (st === 1) { g.fillStyle = hair; g.beginPath(); g.arc(-hr * 0.1, -hh - hr * 0.2, hr * 1.15, 0, TAU); g.fill(); g.stroke(); }
        if (st === 2) { g.fillStyle = hair; g.beginPath(); g.arc(-hr * 0.95, -hh - hr * 0.1, hr * 0.36, 0, TAU); g.fill(); g.stroke(); }
        g.fillStyle = skin; g.beginPath(); g.arc(0, -hh, hr, 0, TAU); g.fill(); g.stroke();
        g.fillStyle = hair; g.beginPath();
        if (st === 3) { g.moveTo(-hr, -hh - hr * 0.1); g.arc(0, -hh, hr, PI, TAU); g.lineTo(hr, -hh - hr * 0.1); g.quadraticCurveTo(0, -hh - hr * 0.55, -hr, -hh - hr * 0.1); }
        else { g.arc(0, -hh, hr, PI * 1.02, PI * 1.98); g.quadraticCurveTo(0, -hh - hr * 0.5, -hr * 0.98, -hh - hr * 0.12); }
        g.fill(); g.stroke();
        let ex = 0, ey = 0;
        if (ball) { const hx = p.x + hh * Math.sin(p.a), hy = p.y - hh * Math.cos(p.a), vx = ball.x - hx, vy = ball.y - hy, d = Math.hypot(vx, vy) || 1, co = Math.cos(p.a), si = Math.sin(p.a); ex = ((vx * co + vy * si) * dir) / d; ey = (-vx * si + vy * co) / d; }
        const open = air || (f & 8) || ((f & 2) && (f & 4));
        for (const k of [0.12, 0.58]) {
          const X = hr * k, Y = -hh - hr * 0.08;
          g.fillStyle = '#fff'; g.beginPath(); g.arc(X, Y, hr * 0.22, 0, TAU); g.fill(); g.lineWidth = lw * 0.6; g.stroke();
          g.fillStyle = OUT; g.beginPath(); g.arc(X + ex * hr * 0.09, Y + ey * hr * 0.09, hr * 0.11, 0, TAU); g.fill();
        }
        g.lineWidth = lw * 0.75;
        if (open) { g.fillStyle = '#5a1020'; g.beginPath(); g.ellipse(hr * 0.4, -hh + hr * 0.45, hr * 0.2, hr * 0.17, 0, 0, TAU); g.fill(); g.stroke(); }
        else { g.beginPath(); g.moveTo(hr * 0.22, -hh + hr * 0.42); g.quadraticCurveTo(hr * 0.42, -hh + hr * 0.58, hr * 0.64, -hh + hr * 0.4); g.stroke(); }
        g.restore();
        drawArm(i, p, false);
      }
      function drawBall(bp, spd) {
        const r = bp.r;
        if (spd > 330) for (let k = 0; k < trail.length; k++) { const q = trail[k]; g.globalAlpha = 0.07 + 0.1 * k / trail.length; g.fillStyle = '#ffb36b'; g.beginPath(); g.arc(q[0], q[1], r * (0.45 + 0.5 * k / trail.length), 0, TAU); g.fill(); }
        g.globalAlpha = 1;
        g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(bp.x, GY + 3, r * 0.9 * (1 - clamp((GY - bp.y) / 500, 0, 0.6)), r * 0.28, 0, 0, TAU); g.fill();
        g.save(); g.translate(bp.x, bp.y); g.rotate(bp.ang);
        g.fillStyle = '#ff8a1f'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
        g.strokeStyle = OUT; g.lineWidth = Math.max(2, r * 0.13); g.lineCap = 'round';
        g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); g.moveTo(0, -r); g.lineTo(0, r); g.moveTo(-r * 0.7, -r * 0.7); g.quadraticCurveTo(-r * 0.3, 0, -r * 0.7, r * 0.7); g.moveTo(r * 0.7, -r * 0.7); g.quadraticCurveTo(r * 0.3, 0, r * 0.7, r * 0.7); g.stroke();
        g.lineWidth = lwid(); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
        g.restore();
        g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(bp.x - r * 0.38, bp.y - r * 0.42, r * 0.3, r * 0.17, -0.6, 0, TAU); g.fill();
      }
      function drawHoop(sd, back) {
        const rw = 84 * vis.rs, y = GY - 205 * vis.ys, bx = sd ? W : 0, fx = sd ? W - rw : rw, d = sd ? -1 : 1, lw = lwid();
        if (back) {
          const bh = 96 * Math.max(0.85, vis.rs), x0 = sd ? W - 14 : 0;
          g.fillStyle = '#fff'; g.strokeStyle = OUT; g.lineWidth = lw; rr(x0, y - bh + 14, 14, bh, 3); g.fill(); g.stroke();
          g.fillStyle = '#e8452a'; g.fillRect(x0 + 3, y - bh * 0.4, 8, 22);
          g.strokeStyle = OUT; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(bx + d * 14, y); g.lineTo(fx, y); g.stroke();
          g.strokeStyle = '#ff4a1c'; g.lineWidth = 5; g.beginPath(); g.moveTo(bx + d * 14, y); g.lineTo(fx, y); g.stroke();
          return;
        }
        const nw = nets[sd], x1 = bx + d * 18, x2 = fx, N = 6, hN = 46, bot = (x1 + x2) / 2, sw = nw.x;
        g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = 2.4; g.lineCap = 'round'; g.lineJoin = 'round';
        const topX = (k) => x1 + (x2 - x1) * k / N, botX = (k) => bot + (topX(k) - bot) * 0.5 + sw;
        for (let k = 0; k <= N; k++) { g.beginPath(); g.moveTo(topX(k), y + 2); g.lineTo(botX(k), y + hN); g.stroke(); }
        for (let r = 1; r <= 3; r++) { const u = r / 4; g.beginPath(); for (let k = 0; k <= N; k++) { const X = topX(k) + (botX(k) - topX(k)) * u, Y = y + 2 + (hN - 2) * u + (k % 2 ? 4 : 0); if (k) g.lineTo(X, Y); else g.moveTo(X, Y); } g.stroke(); }
        g.fillStyle = '#ff4a1c'; g.strokeStyle = OUT; g.lineWidth = lw; g.beginPath(); g.arc(fx, y, 6.5, 0, TAU); g.fill(); g.stroke();
      }
      const dot = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
      const ICON = {
        h: (c, big) => dot(0, 2, big ? 7 : 4.5, c),
        a: (c, big) => { g.strokeStyle = c; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(-8, 7); g.lineTo(big ? 8 : 1, big ? -6 : 2); g.stroke(); dot(big ? 8 : 1, big ? -6 : 2, 3.2, c); },
        r: (c, big) => { g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, big ? 9 : 5.5, big ? 4 : 2.6, 0, 0, TAU); g.stroke(); },
        y: (c, big) => { g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); g.ellipse(0, big ? -5 : 5, 6, 2.6, 0, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(0, big ? 8 : -8); g.lineTo(0, big ? 1 : -1); g.stroke(); },
        g: (c, big) => { g.fillStyle = c; g.beginPath(); g.moveTo(-6, -4); g.lineTo(6, -4); g.lineTo(0, big ? 9 : 5); g.fill(); g.fillRect(-2, -9, 4, 6); },
        b: (c) => { dot(0, 0, 6.5, c); g.strokeStyle = OUT; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-6.5, 0); g.lineTo(6.5, 0); g.moveTo(0, -6.5); g.lineTo(0, 6.5); g.stroke(); },
        x: (c) => { g.fillStyle = c; g.font = '800 14px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('2x', 0, 1); }
      };
      const modLabel = (m) => { const k = m[0], v = m[1], big = typeof v === 'number' ? v > 1 : false; return k === 'h' ? (big ? 'Big heads' : 'Tiny heads') : k === 'a' ? (big ? 'Long arms' : 'Short arms') : k === 'r' ? (big ? 'Big hoops' : 'Small hoops') : k === 'y' ? (big ? 'Tall hoops' : 'Low hoops') : k === 'g' ? (big ? 'High gravity' : 'Low gravity') : k === 'x' ? 'Double points' : ({ hv: 'Heavy ball', lt: 'Light ball', bn: 'Bouncy ball', bg: 'Big ball', sm: 'Small ball' })[v] || 'Ball'; };
      const chipW = (m, h) => { g.font = '700 ' + Math.round(h * 0.46) + 'px system-ui,sans-serif'; return g.measureText(modLabel(m)).width + h * 1.15; };
      function chip(m, x, y, h, a) {
        const big = typeof m[1] === 'number' ? m[1] > 1 : false, txt = modLabel(m), w = chipW(m, h);
        g.globalAlpha = a; g.fillStyle = 'rgba(15,12,40,.84)'; rr(x, y, w, h, h / 2); g.fill(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.5; g.stroke();
        g.save(); g.translate(x + h * 0.52, y + h / 2); g.scale(h / 26, h / 26); (ICON[m[0]] || ICON.b)(m[0] === 'x' ? '#ffd166' : '#ffffff', big); g.restore();
        g.font = '700 ' + Math.round(h * 0.46) + 'px system-ui,sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(txt, x + h * 0.98, y + h / 2 + 1); g.globalAlpha = 1;
      }
      function chipRow(mods, cx, y, h, a, maxW) {
        const ws = mods.map((m) => chipW(m, h)), gap = h * 0.3; let tot = ws.reduce((p, q) => p + q, 0) + gap * (ws.length - 1);
        if (maxW && tot > maxW) { // two rows
          const half = Math.ceil(mods.length / 2); chipRow(mods.slice(0, half), cx, y, h, a); chipRow(mods.slice(half), cx, y + h * 1.25, h, a); return;
        }
        let x = cx - tot / 2; mods.forEach((m, i) => { chip(m, x, y, h, a); x += ws[i] + gap; });
      }
      function text(t, x, y, px, col, al, w) { g.font = (w || 800) + ' ' + px + 'px system-ui,sans-serif'; g.textAlign = al || 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(t, x, y); }
      function drawHud(s) {
        const u = Math.min(VW / 400, VH / 520, 1.5), bw = 96 * u, bh = 52 * u, cx = VW / 2, ty = port ? Math.max(6, (hudH - bh) / 2 - 2) : 8 * u;
        for (let t = 0; t < 2; t++) {
          const x = t ? cx + 22 * u : cx - 22 * u - bw; g.fillStyle = TC[t]; g.strokeStyle = OUT; g.lineWidth = 3; rr(x, ty, bw, bh, 12 * u); g.fill(); g.stroke();
          g.fillStyle = 'rgba(255,255,255,.18)'; rr(x + 3, ty + 3, bw - 6, bh * 0.4, 9 * u); g.fill();
          g.lineWidth = 5 * u; g.strokeStyle = OUT; g.font = '900 ' + 36 * u + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText(String(s.s[t]), x + bw / 2, ty + bh * 0.54); g.fillStyle = '#fff'; g.fillText(String(s.s[t]), x + bw / 2, ty + bh * 0.54);
          if (me >= 0 && t === myTeam(s)) text('YOU', x + bw / 2, ty + bh + 9 * u, 11 * u, '#fff', 'center', 800);
        }
        g.fillStyle = OUT; rr(cx - 21 * u, ty + bh * 0.08, 42 * u, bh * 0.84, 10 * u); g.fill();
        const left = Math.max(0, 30 - s.rt); text(s.sd ? 'SD' : String(Math.ceil(left)), cx, ty + bh * 0.4, 17 * u, left < 6 && !s.sd ? '#ff7a6a' : '#fff', 'center', 800); text('to ' + s.pts, cx, ty + bh * 0.74, 9.5 * u, '#9aa3d6', 'center', 700);
      }
      function drawPads() {
        if (!port || !cur) return;
        const n = me >= 0 ? 1 : np, top = VH - padH + 10, h = padH - 22, gap = 10, w = (VW - 28 - gap * (n - 1)) / n;
        for (let z = 0; z < n; z++) {
          const t = me >= 0 ? Math.max(0, myTeam(cur)) : z % 2, x = 14 + z * (w + gap), dn = zc[me >= 0 ? me : z] > 0;
          g.fillStyle = dn ? TL[t] : TC[t]; g.strokeStyle = OUT; g.lineWidth = 4; rr(x, top + (dn ? 4 : 0), w, h - (dn ? 4 : 0), 22); g.fill(); g.stroke();
          g.fillStyle = 'rgba(255,255,255,.2)'; rr(x + 6, top + 6 + (dn ? 4 : 0), w - 12, h * 0.34, 16); g.fill();
          text(me >= 0 ? 'TAP' : 'PLAYER ' + (z + 1), x + w / 2, top + h * 0.38, Math.min(34, w / 5), '#fff', 'center', 900);
          text(me >= 0 ? 'hold: arms up   release: shoot' : KEYNAME[z] + '  or touch', x + w / 2, top + h * 0.68, Math.min(15, w / 11), 'rgba(255,255,255,.92)', 'center', 700);
        }
      }
      function drawPreview(s, bp) {
        if (!s.pv || s.ph !== 1 || bp.h < 0) return;
        if (!(me < 0 || (bp.h % 2) === myTeam(s))) return;
        const gb = G0 * modVal(s, 'g', 1) * (ballMod(s) === 'hv' ? 1.15 : ballMod(s) === 'lt' ? 0.75 : 1), e = s.pv[2];
        const col = e < 0.35 ? '125,255,154' : e < 0.9 ? '255,214,90' : '255,110,90';
        let lx = bp.x, ly = bp.y, acc = 0, n = 0;
        for (let k = 1; k < 160 && n < 34; k++) {
          const t = k * 0.01, px = bp.x + s.pv[0] * t, py = bp.y + s.pv[1] * t + 0.5 * gb * t * t; if (py > GY || px < 0 || px > W) break;
          acc += Math.hypot(px - lx, py - ly); lx = px; ly = py;
          if (acc >= 20) { acc = 0; n++; if (n < 2) continue; g.fillStyle = 'rgba(' + col + ',' + clamp(0.95 - n * 0.02, 0.35, 0.95) + ')'; g.strokeStyle = 'rgba(23,17,46,.55)'; g.lineWidth = 1.5; g.beginPath(); g.arc(px, py, 3.4, 0, TAU); g.fill(); g.stroke(); }
        }
      }

      // ---------- main frame ----------
      let lastT = performance.now();
      function frame(now) {
        if (dead) return; raf = requestAnimationFrame(frame);
        const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
        const fr = sm.at(now);
        if (!cur || !fr) return;
        const s = cur; let al = fr.t; A = fr.a; B = fr.b;
        for (let i = 0; i < B.c.length; i++) if (Math.abs(A.c[i][0] - B.c[i][0]) > 140 || Math.abs(A.c[i][1] - B.c[i][1]) > 140) { al = 1; break; }
        if (Math.abs(A.b[0] - B.b[0]) > 220 || Math.abs(A.b[1] - B.b[1]) > 220) al = 1;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.fillStyle = '#0d1030'; g.fillRect(0, 0, VW, VH);
        if (!bg) ensureBg(s.th);
        if (port) {
          const sd = B.b[5] >= 0 ? (B.b[5] % 2 ? 0 : 1) : -1;
          camera({ pts: B.c.map((c) => c[0]), bx: B.b[0], hoop: sd >= 0 ? (sd ? W : 0) : (B.b[1] < 230 && Math.abs(B.b[2]) > 120 ? (B.b[2] > 0 ? W : 0) : -1) }, 1 - Math.exp(-3.5 * dt));
          g.fillStyle = '#141a45'; g.fillRect(0, 0, VW, hudH);
          // the sky carries on above the court so there is no empty band
          if (oy > hudH) { g.fillStyle = sky; g.fillRect(0, hudH, VW, oy - hudH + 2); }
        }
        shake *= 0.86; const sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
        g.save(); g.translate(ox + sx, oy + sy); g.scale(sc, sc);
        g.beginPath(); g.rect(0, 0, W, H); g.clip();
        if (bg) g.drawImage(bg, 0, 0, W, H);
        const bp = ballPos(al);
        drawHoop(0, true); drawHoop(1, true);
        const order = s.c.map((c, i) => i).sort((a, b) => (a % 2) - (b % 2));
        for (const i of order) drawChar(i, pose(i, al), bp);
        const spd = Math.hypot(bp.vx, bp.vy); trail.push([bp.x, bp.y]); if (trail.length > 7) trail.shift();
        drawPreview(s, bp);
        drawBall(bp, spd);
        drawHoop(0, false); drawHoop(1, false);
        for (let sd = 0; sd < 2; sd++) { const n = nets[sd], hx = sd ? W - 42 : 42, hy = GY - 205 * vis.ys + 22; if (Math.abs(bp.x - hx) < 50 && Math.abs(bp.y - hy) < 34) n.v += (bp.x - hx) * 6 * dt; n.v += (-n.x * 260 - n.v * 7) * dt; n.x = clamp(n.x + n.v * dt, -14, 14); }
        if (me >= 0 || np > 2) for (let i = 0; i < s.c.length; i++) {
          const ow = s.cp[i];
          const pz = pose(i, al), hh = HEAD_BASE + HR0 * vis.hs * 1.75;
          const own = me >= 0 && ow.indexOf(me) >= 0, mx = pz.x + hh * Math.sin(pz.a), my = pz.y - hh * Math.cos(pz.a) - 6;
          if (own) { g.fillStyle = '#fff'; g.strokeStyle = OUT; g.lineWidth = 2.5; g.beginPath(); g.moveTo(mx - 8, my - 12); g.lineTo(mx + 8, my - 12); g.lineTo(mx, my); g.closePath(); g.fill(); g.stroke(); }
          else if (ow.length === 1 && ctx.players && ctx.players[ow[0]] && !ctx.players[ow[0]].bot && ctx.name) { g.lineWidth = 4; g.strokeStyle = OUT; g.font = '800 11px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const nm = String(ctx.name(ow[0])).slice(0, 8); g.strokeText(nm, mx, my - 6); g.fillStyle = '#fff'; g.fillText(nm, mx, my - 6); }
        }
        for (let k = parts.length - 1; k >= 0; k--) { const q = parts[k]; q.l -= dt; if (q.l <= 0) { parts.splice(k, 1); continue; } q.vy += (q.s ? 0 : 900) * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.r += q.vr * dt; g.globalAlpha = clamp(q.l * 2, 0, 1); g.fillStyle = q.c; if (q.s) { g.beginPath(); g.arc(q.x, q.y, q.w * q.l * 3, 0, TAU); g.fill(); } else { g.save(); g.translate(q.x, q.y); g.rotate(q.r); g.fillRect(-q.w / 2, -q.w / 4, q.w, q.w / 2); g.restore(); } }
        g.globalAlpha = 1;
        for (let k = flashes.length - 1; k >= 0; k--) { const f = flashes[k]; f.l -= dt; if (f.l <= 0) { flashes.splice(k, 1); continue; } const p = 1 - f.l / 1.2; g.globalAlpha = clamp(f.l * 3, 0, 1); g.save(); g.translate(port ? cam.x + cam.w / 2 : W / 2, 175 - p * 16); const z = 0.85 + 0.15 * Math.min(1, p * 8); g.scale(z, z); g.lineWidth = 8; g.strokeStyle = OUT; g.lineJoin = 'round'; g.font = '900 52px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText(f.t, 0, 0); g.fillStyle = f.c; g.fillText(f.t, 0, 0); g.restore(); g.globalAlpha = 1; }
        if (port) for (let i = 0; i < B.c.length; i++) {
          const x = B.c[i][0], dir = x < cam.x - 8 ? -1 : x > cam.x + cam.w + 8 ? 1 : 0; if (!dir) continue;
          const ex = dir < 0 ? cam.x + 8 : cam.x + cam.w - 8, ey = clamp(B.c[i][1] - 40, 40, GY - 30) - (i > 1 ? 30 : 0);
          g.fillStyle = TC[i % 2]; g.strokeStyle = OUT; g.lineWidth = 3; g.beginPath(); g.moveTo(ex + dir * 6, ey); g.lineTo(ex - dir * 9, ey - 11); g.lineTo(ex - dir * 9, ey + 11); g.closePath(); g.fill(); g.stroke();
        }
        if (slowT) { g.fillStyle = 'rgba(10,8,30,.22)'; g.fillRect(0, 0, W, H); }
        g.restore();
        drawHud(s);
        const u = Math.min(VW / 400, VH / 520, 1.5), ch = Math.round(clamp(VW / 26, 20, 30)), chY = port ? oy + H * sc + 12 : Math.round(8 * u + 52 * u + 22);
        if (s.mo.length && s.ph !== 0) chipRow(s.mo, VW / 2, chY, ch, 1, VW - 16);
        const bt = (now - banT) / 1000;
        if (s.ph === 0 && s.t > 0) {
          const a = clamp(Math.min(bt * 4, s.t * 3), 0, 1), cy = oy + H * sc * 0.38, bw = Math.min(VW * 0.94, 640), chh = Math.round(clamp(VW / 15, 26, 36)), two = banMods.length > 2 && VW < 560, bh = banMods.length ? 74 + chh * (two ? 2.25 : 1.1) : 84;
          g.globalAlpha = a; g.fillStyle = 'rgba(12,10,36,.7)'; rr(VW / 2 - bw / 2, cy - bh / 2, bw, bh, 20); g.fill();
          text(banMods.length ? 'NEW COURT RULES' : 'STANDARD COURT', VW / 2, cy - bh / 2 + 26, Math.min(22, VW / 17), '#fff', 'center', 900);
          if (banMods.length) chipRow(banMods, VW / 2, cy - bh / 2 + 46, chh, a, bw - 20); else text('Round ' + banR, VW / 2, cy + 14, 15, '#9aa3d6', 'center', 700);
          g.globalAlpha = 1;
          if (s.t < 1.3) text(s.t < 0.45 ? 'GO' : String(Math.ceil(s.t - 0.45)), VW / 2, cy + bh / 2 + 30, 40, '#ffd166', 'center', 900);
        }
        if (me < 0 && s.r === 1 && (s.ph === 0 || s.rt < 4) && !matchMedia('(pointer: coarse)').matches) {
          for (let z = 0; z < np; z++) {
            const msg = (ctx.name ? ctx.name(z) : 'Player ' + (z + 1)) + ':  ' + KEYNAME[z], y = VH - 40 - (np - 1 - z) * 32;
            g.font = '700 15px system-ui,sans-serif'; const w = g.measureText(msg).width + 30;
            g.fillStyle = 'rgba(15,12,40,.88)'; rr(VW / 2 - w / 2, y, w, 28, 14); g.fill(); text(msg, VW / 2, y + 15, 15, TL[z % 2], 'center', 700);
          }
        } else if (s.r <= 2 && s.ph !== 3 && (s.s[0] + s.s[1]) < 2) {
          const fs = Math.round(clamp(VW / 26, 12, 16)), msg = 'Hold to raise arms. Release to shoot.', hy = port ? oy + H * sc + 12 + (s.mo.length ? ch * 1.3 + 8 : 0) : VH - 30;
          g.font = '700 ' + fs + 'px system-ui,sans-serif'; const w = g.measureText(msg).width + 26;
          g.fillStyle = 'rgba(15,12,40,.8)'; rr(VW / 2 - w / 2, hy, w, 28, 14); g.fill(); text(msg, VW / 2, hy + 15, fs, '#fff', 'center', 700);
        }
        drawPads();
      }
      fit();
      if (ctx.onResize) ctx.onResize(() => { fit(); });
      raf = requestAnimationFrame(frame);
      return {
        destroy() {
          dead = true; cancelAnimationFrame(raf);
          window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', releaseAll); D.removeEventListener('visibilitychange', vc);
          if (root.parentNode) root.parentNode.removeChild(root);
        }
      };
    }
  };
  Arcade.register(game);

/* After-game report: records one value per player from every state this device receives, then graphs it. */
function matchReport(mount, result, cfg) {
  return function (el, ctx) {
    const view = mount.call(this, el, ctx) || {}, end = view.destroy, t0 = Date.now(), T = {};
    let lines = null, prev = null, last = 0, rep = null, timer = 0, done = false;
    const bump = (k, i, n) => { T[k] = T[k] || {}; T[k][i] = (T[k][i] || 0) + n; };
    const top = (k, i, n) => { T[k] = T[k] || {}; T[k][i] = Math.max(T[k][i] || 0, n); };
    const of = (k, i) => (T[k] && T[k][i]) || 0;
    ctx.onState(s => {
      if (done) return;
      const res = result(s, ctx), now = Date.now();
      if (cfg.watch) cfg.watch(s, prev, { T, bump, top, of });
      prev = s;
      if (cfg.every && !res && lines && now - last < cfg.every) return;
      const v = cfg.sample(s);
      if (v) { last = now; if (!lines) lines = v.map(() => []); v.forEach((x, i) => lines[i].push(x)); }
      if (!res) return;
      done = true;
      timer = setTimeout(() => {
        const me = ctx.me, who = me >= 0 ? me : res.winner >= 0 ? res.winner : 0, secs = Math.round((now - t0) / 1000);
        const names = cfg.names || ctx.players.map((p, i) => ctx.name(i));
        const mine = res.team ? res.team.members.indexOf(me) >= 0 : res.winner === me;
        const data = lines || [];
        rep = Arcade.ui.report(el, {
          title: res.draw ? 'Draw' : me >= 0 && mine ? 'You win' : res.team ? res.team.name + ' wins' : me >= 0 && res.winner >= 0 && ctx.players.length === 2 ? 'You lose' : res.winner >= 0 ? ctx.name(res.winner) + ' wins' : 'Game over',
          sub: res.text, yLabel: cfg.y, xLabel: cfg.x,
          series: data.map((d, i) => ({ name: names[i], color: (cfg.colors && cfg.colors[i]) || (ctx.players[i] && ctx.players[i].color) || ['#60a5fa', '#f87171', '#34d399', '#fbbf24'][i % 4], data: d })),
          stats: cfg.stats(s, { who, of, data, names, time: Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'), my: t => (me >= 0 ? 'Your ' + t : names[who] + ' ' + t) }),
          buttons: [{ label: 'Continue', primary: true, onClick: () => rep.close() }]
        });
      }, cfg.every ? 550 : 940);
    });
    view.destroy = () => { done = true; clearTimeout(timer); if (rep) rep.close(); if (end) end.call(view); };
    return view;
  };
}
game.mount = matchReport(game.mount, (s, ctx) => game.result(Object.assign({}, s, { c: s.c.map((c, i) => ({ i, t: i % 2 })), nm: ctx.players.map(p => p.name) })), {
  y: 'Points', x: 'Match time', every: 1000, names: ['Orange', 'Indigo'], colors: ['#fb923c', '#818cf8'],
  sample: s => s.s.slice(),
  watch: (s, prev, h) => {
    const d = s.s[0] - s.s[1];
    h.top('lead', 0, d); h.top('lead', 1, -d);
    if (d && h.T.last && (d > 0) !== (h.T.last > 0)) h.bump('swap', 0, 1);
    if (d) h.T.last = d;
  },
  stats: (s, r) => [['Match time', r.time], ['Points scored', s.s[0] + s.s[1]], ['Biggest lead', Math.max(r.of('lead', 0), r.of('lead', 1))], ['Lead changes', r.of('swap', 0)]]
});
})();
