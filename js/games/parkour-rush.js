/* Parkour Rush: automatic runner, 60 seeded tracks, race or time trial. Fixed-step physics (60 Hz), deterministic track generation. */
(function () {
  'use strict';
  Arcade.css(`
.g-parkour-rush{position:relative;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:#0b1020;margin:0 auto}
.g-parkour-rush canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
`);

  const FS = 1 / 60, G = 2400, JV = 820, CUT = 470, PH = 44, SH = 22, HW = 13, COY = 0.1, JBUF = 0.12;
  const WALLT = 0.7, WALLV = 480, ZIPV = 560, RAMPV = 980, DEATHY = 1000, LIM = 170, CELL = 200;
  const PCOL = ['#2563eb', '#dc2626', '#eab308', '#16a34a'];

  const TH = [
    { n: 'Rooftops', sky: ['#79c3ee', '#c9e8f8'], lay: ['#a7c4d6', '#7f9db3', '#5d7c93'], kind: ['tri', 'bld', 'bld'], top: '#e9e2d3', face: '#a8503c', deep: '#5c2a22', acc: '#fff3c4' },
    { n: 'Warehouse', sky: ['#3f4c62', '#171d2a'], lay: ['#2e394d', '#262f40', '#1c2331'], kind: ['bld', 'pipe', 'bld'], top: '#e0b84e', face: '#46506a', deep: '#222838', acc: '#ffcf55' },
    { n: 'Jungle Ruins', sky: ['#b8f29a', '#1f5a48'], lay: ['#4d9a62', '#2e7551', '#1b5240'], kind: ['tree', 'col', 'tree'], top: '#7ccf4f', face: '#7a6644', deep: '#3b3022', acc: '#d7ff9a' },
    { n: 'Night City', sky: ['#2a0f66', '#05031a'], lay: ['#3a1a7a', '#2a1360', '#1a0c45'], kind: ['bld', 'bld', 'bld'], top: '#26f2ff', face: '#1a1048', deep: '#0b0626', acc: '#ff3ec9' },
    { n: 'Ice Caves', sky: ['#cdeeff', '#2c5a96'], lay: ['#8cc2ea', '#5f9bd0', '#3d78b4'], kind: ['tri', 'tri', 'tri'], top: '#f2fbff', face: '#79b3de', deep: '#3a6aa0', acc: '#ffffff' },
    { n: 'Factory', sky: ['#7a4630', '#1b1210'], lay: ['#4a302a', '#382420', '#271a18'], kind: ['bld', 'pipe', 'bld'], top: '#f0963c', face: '#463632', deep: '#231a18', acc: '#ffb066' }
  ];

  function rng(s) { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function vT(x, n) { const d = (n - 1) / 59; return Math.min(355 + 115 * d, 285 + 50 * d + x * 0.005); }
  function airT(dy) { dy = Math.max(dy, -100); return (JV + Math.sqrt(JV * JV + 2 * G * dy)) / G; }

  // ---------- track generation (identical on every device) ----------
  const TR = {};
  function gen(n) {
    n = clamp(n | 0 || 1, 1, 60);
    if (TR[n]) return TR[n];
    const d = (n - 1) / 59, th = Math.min(5, ((n - 1) / 10) | 0), R = rng(n * 7919 + 101), L = 6500 + n * 200;
    const E = [], cps = [[170, 600]], fbs = [];
    let x = 0, y = 600, last = '', nextCp = L / 6;
    const rr = (a, b) => a + (b - a) * R();
    const sol = (a, b, w, h) => { E.push({ t: 0, x: a, y: b, w: w, h: h || 900 }); };
    const run = (len) => { sol(x, y, len); x += len; };
    const pickDy = (lo, hi) => { let dy = rr(lo, hi); if (y + dy < 440) dy = Math.abs(dy); if (y + dy > 740) dy = -Math.abs(dy); return dy; };
    sol(-500, y, 1600); x = 1100;
    const Wt = { flat: 1, gap: 3, spk: 2, wall: 2, tall: d > 0.12 ? 2 : 0, ramp: d > 0.08 ? 1.2 : 0, pad: 1, mov: d > 0.18 ? 2 : 0, zip: d > 0.25 ? 1.5 : 0, fb: d > 0.3 ? 1.6 : 0, beam: d > 0.08 ? 2 : 0, stairs: 1, stones: d > 0.35 ? 2 : 0, orb: d > 0.4 ? 1.5 : 0, drop: 0.8 };
    const B = [{ gap: 1.5, wall: 1.4, stairs: 1.5, tall: 1.3 }, { beam: 2, fb: 1.5, mov: 1.5 }, { spk: 1.8, ramp: 1.8, zip: 1.6, tall: 1.4 }, { pad: 2, stones: 1.6, zip: 1.4, orb: 1.4 }, { gap: 1.7, pad: 1.5, drop: 1.5, stones: 1.4 }, { fb: 1.8, mov: 1.6, beam: 1.5, spk: 1.4 }][th];
    const ks = Object.keys(Wt);
    while (x < L) {
      const v = vT(x, n), lead = 230 + v * 0.1;
      let tot = 0; const ws = ks.map((k) => { const w = k === last ? 0 : Wt[k] * (B[k] || 1); tot += w; return w; });
      let r = R() * tot, pk = 'flat';
      for (let i = 0; i < ks.length; i++) { r -= ws[i]; if (r <= 0) { pk = ks[i]; break; } }
      if (x >= nextCp) { pk = 'cp'; nextCp += L / 6; }
      last = pk;
      switch (pk) {
        case 'cp': run(120); cps.push([x - 40, y]); run(220); break;
        case 'flat': run(rr(300, 520)); break;
        case 'gap': {
          run(lead); const dy = pickDy(-70, 90), gm = 0.62 * v * airT(dy);
          x += gm * (0.42 + 0.4 * d * (0.5 + R() * 0.5) + 0.1 * R()); y += dy; run(rr(280, 420)); break;
        }
        case 'spk': { run(lead); const sw = rr(60, Math.min(150, v * 0.28)); E.push({ t: 1, x: x, y: y - 18, w: sw, h: 18 }); run(sw); run(rr(240, 360)); break; }
        case 'wall': { run(lead); const wh = rr(46, 70 + 45 * d); sol(x, y - wh, 44, wh); x += 44; run(rr(240, 340)); break; }
        case 'tall': { run(lead); const wh = rr(160, 220 + 80 * d); sol(x, y - wh, 60, wh); x += 60; run(300); break; }
        case 'ramp': {
          run(lead); E.push({ t: 4, x: x, y: y, w: 100 }); run(100);
          x += Math.max(60, 0.8 * v * (2 * RAMPV / G) * (0.55 + 0.45 * R()) - 100); run(rr(300, 400)); break;
        }
        case 'pad': run(80); E.push({ t: 5, x: x, y: y, w: 120 }); run(rr(520, 640)); break;
        case 'mov': {
          run(lead); const hz = d > 0.3 && R() < 0.5, per = rr(2.4, 3.4), g1 = 0.28 * v * airT(0) + 20;
          E.push({ t: 3, x: x + g1, y: y, w: 150, h: 18, a: hz ? rr(35, 55) : 0, b: hz ? 0 : rr(40, 70), c: per, e: R() });
          x += 2 * g1 + 150; run(rr(280, 380)); break;
        }
        case 'zip': {
          run(lead); const W = rr(420, 600), drop = 90;
          E.push({ t: 6, x: x - 30, y: y - 140, a: x + W + 10, b: y - 140 + drop });
          x += W - 30; y += drop - 100; run(rr(380, 480)); break;
        }
        case 'fb': {
          run(lead); const trig = x + 40, xb = trig + 1.5 * v * 0.75, wh = rr(70, 100);
          fbs.push(E.length); E.push({ t: 7, x: xb, y: y, w: 64, h: wh, a: trig });
          run(xb - x + 64 + 300); break;
        }
        case 'beam': { run(lead); const w = rr(140, 220); E.push({ t: 2, x: x, y: y - 70, w: w, h: 44 }); run(w); run(260); break; }
        case 'stairs': {
          const up = y > 560 ? -1 : 1;
          for (let i = 0; i < 4; i++) { run(rr(170, 230)); y += up * rr(45, 70); }
          run(260); break;
        }
        case 'drop': { run(200); y += (y > 560 ? 0 : 1) * rr(90, 190); y = Math.min(y, 740); run(300); break; }
        case 'stones': {
          run(lead);
          for (let i = 0; i < 3; i++) {
            const dy = pickDy(-40, 40); x += 0.62 * v * airT(dy) * 0.55; y += dy; run(rr(120, 170));
          }
          run(260); break;
        }
        case 'orb': {
          run(lead); const w = 0.66 * v * 1.0;
          E.push({ t: 8, x: x + v * 0.27, y: y - 150, r: 34 }); x += w; run(rr(300, 400)); break;
        }
      }
      if (y < 440) y = 440;
    }
    run(lead0()); function lead0() { return 260; }
    const fx = x + 120; run(1000);
    // spatial grid (each element registered in every 200px cell it can reach, padded)
    const cells = [];
    E.forEach((e, i) => {
      let x0 = e.x, x1 = e.x + (e.w || 0);
      if (e.t === 3) { x0 -= e.a; x1 += e.a; } else if (e.t === 6) { x0 = Math.min(e.x, e.a); x1 = Math.max(e.x, e.a); } else if (e.t === 8) { x0 -= e.r; x1 += e.r; }
      x0 -= 20; x1 += 20;
      for (let c = Math.max(0, Math.floor(x0 / CELL)); c <= Math.floor(x1 / CELL); c++) (cells[c] || (cells[c] = [])).push(i);
    });
    let par = 0; for (let px = 0; px < fx; px += 100) par += 100 / vT(px, n);
    return (TR[n] = { n: n, E: E, cps: cps, fbs: fbs, fx: fx, cells: cells, th: th, len: fx, par: par * 1.04 + 1.5 });
  }
  const NONE = [];
  const cellAt = (T, x) => T.cells[Math.max(0, (x / CELL) | 0)] || NONE;

  // ---------- physics ----------
  function mvPos(e, t) {
    const w = 6.2832 * (t / e.c + e.e), s = Math.sin(w);
    return [e.x + e.a * s, e.y + e.b * s];
  }
  function fbTop(e, t0, t) { // falling block top y; null if not triggered
    if (t0 == null) return null;
    const k = (t - t0 - 0.1) / 0.35;
    if (k <= 0) return e.y - e.h - 520;
    if (k >= 1) return e.y - e.h;
    return e.y - e.h - 520 + 520 * k * k;
  }
  function solidHit(T, fb, t, P, ph) {
    const l = P.x - HW, r = P.x + HW, top = P.y - ph, bot = P.y, c = cellAt(T, P.x);
    for (let i = 0; i < c.length; i++) {
      const e = T.E[c[i]];
      if (e.t === 0) { if (r > e.x && l < e.x + e.w && bot > e.y + 0.01 && top < e.y + e.h - 0.01) return e; }
      else if (e.t === 7) { const t0 = fb[c[i]]; if (t0 != null && t - t0 - 0.45 >= 0 && r > e.x && l < e.x + e.w && bot > e.y - e.h + 0.01 && top < e.y - 0.01) return { x: e.x, y: e.y - e.h, w: e.w, h: e.h }; }
    }
    return null;
  }
  function respawn(T, P) {
    const c = T.cps[P.cp];
    P.x = c[0]; P.y = c[1]; P.u = 0; P.v = 0; P.g = 1; P.sl = 0; P.wl = 0; P.zp = 0; P.st = 0; P.bo = 0; P.jb = 0; P.jp = 0; P.aj = 0; P.mv = 0; P.de = 0;
  }
  function kill(P, em) { P.de = 0.5; P.u = 0; P.sl = 0; P.wl = 0; P.zp = 0; if (em) em(3); }

  function step(T, t, P, fb, h, em) {
    if (P.de > 0) { P.de -= h; if (P.de <= 0) respawn(T, P); return; }
    const E = T.E;
    for (let i = 0; i < T.fbs.length; i++) { const e = E[T.fbs[i]]; if (fb[T.fbs[i]] == null && P.x >= e.a) fb[T.fbs[i]] = t; }
    const jh = P.fin ? 0 : P.j, dh = P.fin ? 0 : P.d;
    P.co = P.g ? COY : Math.max(0, P.co - h); P.jb = Math.max(0, P.jb - h); P.bo = Math.max(0, P.bo - h); P.st = Math.max(0, P.st - h); P.zc = Math.max(0, P.zc - h);
    if (P.fin) P.jb = 0;
    // moving platform carry
    if (P.mv) { const e = E[P.mv - 1], a = mvPos(e, t), b = mvPos(e, t + h); P.x += b[0] - a[0]; P.y += b[1] - a[1]; }
    // zip line
    if (P.zp) {
      const z = E[P.zp - 1], dx = z.a - z.x, dy = z.b - z.y, len = Math.hypot(dx, dy);
      P.x += ZIPV * dx / len * h; const s = (P.x - z.x) / dx; P.y = z.y + s * dy + PH; P.g = 0; P.mv = 0;
      if (P.jb > 0) { P.zp = 0; P.zc = 0.35; P.v = -JV * 0.75; P.u = ZIPV * dx / len; P.jb = 0; P.jp = 1; if (em) em(1); }
      else if (s >= 1) { P.zp = 0; P.zc = 0.35; P.u = ZIPV * dx / len; P.v = ZIPV * dy / len; }
      return;
    }
    if (dh && P.g) P.sl = 1; else if (!dh || !P.g) P.sl = 0;
    const ph = P.sl ? SH : PH;
    // horizontal speed
    const tv = vT(P.x, T.n) * (P.bo > 0 ? 1.32 : 1) * (P.st > 0 ? 0.55 : 1) * (P.fin ? 0.3 : 1) * (P.sl ? 1.04 : 1);
    P.u += clamp(tv - P.u, -1800 * h, 900 * h);
    // jump
    if (P.jb > 0) {
      if (P.g || P.co > 0) { P.v = -JV; P.g = 0; P.co = 0; P.jb = 0; P.sl = 0; P.jp = 1; P.mv = 0; if (em) em(1); }
      else if (P.aj > 0 && P.wl <= 0) { P.v = -JV * 0.85; P.aj = 0; P.jb = 0; P.jp = 1; if (em) em(10); }
    }
    if (!jh && P.jp && P.v < -CUT) P.v = -CUT;
    if (P.v >= 0) P.jp = 0;
    // vertical velocity
    if (P.wl > 0) { P.v = -WALLV; P.wl -= h; if (!jh) P.wl = 0; }
    else { P.v += G * h; if (dh && !P.g) P.v += 3600 * h; if (P.v > 1250) P.v = 1250; }
    // horizontal move
    const wasWall = P.wl > 0; let hit = 0, dx = P.u * h;
    while (Math.abs(dx) > 1e-6) {
      const c = clamp(dx, -8, 8); dx -= c; P.x += c;
      const w = solidHit(T, fb, t, P, ph);
      if (w) {
        if (P.y - w.y <= 14 && P.y - w.y > 0) { P.y = w.y; if (solidHit(T, fb, t, P, ph)) { P.x -= c; hit = 1; break; } continue; }
        P.x = c > 0 ? w.x - HW - 0.01 : w.x + w.w + HW + 0.01; hit = 1; break;
      }
    }
    if (hit) {
      if (jh || P.jb > 0) { if (P.wl <= 0) { P.wl = WALLT; if (em) em(9); } P.u = 0; }
      else { P.st = 0.45; P.u = 0; }
    } else if (wasWall && P.wl > 0) { P.wl = 0; P.v = -260; P.u = Math.max(P.u, tv * 0.9); }
    // vertical move
    const prevFeet = P.y; let dy = P.v * h, landed = 0; P.mv = 0;
    while (Math.abs(dy) > 1e-6) {
      const c = clamp(dy, -8, 8); dy -= c; P.y += c;
      const w = solidHit(T, fb, t, P, ph);
      if (w) {
        if (c > 0) { P.y = w.y; P.v = 0; landed = 1; } else { P.y = w.y + w.h + ph; P.v = 0; P.wl = 0; }
        break;
      }
    }
    if (!landed && P.v >= 0) {
      const cl = cellAt(T, P.x);
      for (let i = 0; i < cl.length; i++) {
        const e = E[cl[i]]; if (e.t !== 3) continue;
        const m = mvPos(e, t + h);
        if (P.x + HW > m[0] && P.x - HW < m[0] + e.w && prevFeet <= m[1] + 4 && P.y >= m[1]) { P.y = m[1]; P.v = 0; landed = 1; P.mv = cl[i] + 1; break; }
      }
    }
    if (landed) { if (!P.g && P.v === 0 && em) em(2); P.g = 1; P.jp = 0; P.aj = 0; } else P.g = 0;
    // objects
    const cl = cellAt(T, P.x), bx0 = P.x - HW + 3, bx1 = P.x + HW - 3, by0 = P.y - ph + 3, by1 = P.y - 2;
    for (let i = 0; i < cl.length; i++) {
      const e = E[cl[i]];
      switch (e.t) {
        case 1: if (bx1 > e.x && bx0 < e.x + e.w && by1 > e.y + 2 && by0 < e.y + e.h) { kill(P, em); return; } break;
        case 2: if (bx1 > e.x && bx0 < e.x + e.w && by1 > e.y && by0 < e.y + e.h) { kill(P, em); return; } break;
        case 7: { const tp = fbTop(e, fb[cl[i]], t); if (tp != null && t - fb[cl[i]] - 0.45 < 0 && bx1 > e.x && bx0 < e.x + e.w && by1 > tp && by0 < tp + e.h) { kill(P, em); return; } break; }
        case 5: if (P.g && P.x > e.x && P.x < e.x + e.w && Math.abs(P.y - e.y) < 3) { if (P.bo <= 0 && em) em(5); P.bo = 1.1; } break;
        case 4: if (P.g && P.x > e.x && P.x < e.x + e.w && Math.abs(P.y - e.y) < 3) { P.v = -RAMPV; P.g = 0; P.jp = 0; if (em) em(6); } break;
        case 8: { const nx = clamp(e.x, P.x - HW, P.x + HW), ny = clamp(e.y, P.y - ph, P.y); if (Math.hypot(e.x - nx, e.y - ny) < e.r && !P.g) P.aj = 1; break; }
        case 6: if (!P.g && P.zc <= 0) {
          const s = (P.x - e.x) / (e.a - e.x); if (s >= 0 && s <= 1 && Math.abs(P.y - PH - (e.y + s * (e.b - e.y))) < 28) { P.zp = cl[i] + 1; P.sl = 0; P.wl = 0; P.aj = 0; if (em) em(7); }
        } break;
      }
    }
    if (P.y > DEATHY) { kill(P, em); return; }
    for (let i = P.cp + 1; i < T.cps.length; i++) if (P.x >= T.cps[i][0]) { P.cp = i; if (em) em(4); } else break;
    if (!P.fin && P.x >= T.fx) { P.fin = t + h; if (em) em(8); }
  }

  const BOT = { 1: { n: 6, hz: 0.5, m: 0.22, rj: 0.03 }, 2: { n: 4, hz: 0.65, m: 0.12, rj: 0.012 }, 3: { n: 3, hz: 0.9, m: 0.05, rj: 0.004 }, 4: { n: 2, hz: 1.1, m: 0.015, rj: 0.001 }, 5: { n: 1, hz: 1.2, m: 0.006, rj: 0 }, 9: { n: 1, hz: 1.4, m: 0, rj: 0 } };
  const SEQ = [ // [jump intervals], [slide intervals]
    [[], []], [[[0, 0.12]], []], [[[0, 0.25]], []], [[[0, 0.9]], []], [[[0, 0.18], [0.34, 0.46]], []], [[[0, 0.18], [0.44, 0.9]], []], [[[0, 0.18], [0.28, 0.4]], []], [[[0, 0.18], [0.4, 0.55]], []], [[[0, 0.14], [0.3, 0.8]], []], [[], [[0, 0.5]]], [[], [[0, 0.9]]], [[[0, 0.06]], []], [[[0, 0.4]], []]
  ];
  [0.04, 0.08, 0.13, 0.2, 0.28, 0.36, 0.45].forEach((t) => { SEQ.push([[[t, t + 0.12]], []]); SEQ.push([[[t, t + 0.6]], []]); });
  const inIv = (iv, t) => { for (let i = 0; i < iv.length; i++) if (t >= iv[i][0] && t < iv[i][1]) return 1; return 0; };
  function hash(a) { const x = Math.sin(a * 78.233 + 1.7) * 43758.5453; return x - Math.floor(x); }

  function simulate(T, S, P, seq, H) {
    const Q = Object.assign({}, P), fb = Object.assign({}, S.fb), n = Math.round(H / FS); let t = S.t;
    for (let i = 0; i < n; i++) {
      const tt = i * FS, nj = inIv(seq[0], tt), nd = inIv(seq[1], tt);
      if (nj && !Q.j) Q.jb = JBUF; Q.j = nj; Q.d = nd;
      step(T, t, Q, fb, FS, null); t += FS;
      if (Q.de > 0) return -1 - (n - i) * 0; // died
      if (Q.fin) return 1e6;
    }
    return Q.x - P.x > 0.45 * vT(P.x, T.n) * H ? Q.x - P.x : -2;
  }

  // Highest track this device has unlocked. In Node tests there is no platform storage, so nothing is locked.
  function unlockedTrack() {
    if (!Arcade.saveFor) return 60;
    const pr = Arcade.saveFor('parkour-rush').get('prog', null);
    return clamp((pr && pr.u) | 0 || 1, 1, 60);
  }

  // ---------- game ----------
  const fmt = (t) => { t = Math.max(0, t); const m = Math.floor(t / 60); return m + ':' + (t - m * 60 < 10 ? '0' : '') + (t - m * 60).toFixed(1); };
  const game = {
    id: 'parkour-rush',
    title: 'Parkour Rush',
    tagline: 'Sprint, vault and slide to the line.',
    how: 'Your runner moves on its own. Tap or hold to jump (hold longer to jump higher), swipe down or use the slide zone to slide under beams. Hold jump into a tall wall to run up it. Reach the finish first, or beat the ghost in a time trial. Sixty tracks unlock as you go.',
    colors: ['#14b8a6', '#0b1d3a'],
    cat: 'arcade',
    kind: 'realtime',
    players: { min: 1, max: 4 },
    modes: ['ai', 'local', 'party'],
    options: [
      { id: 'track', label: 'Track', hint: 'Finish a track to unlock the next (60 in all)', type: 'number', min: 1, get max() { return unlockedTrack(); }, default: 1 },
      { id: 'race', label: 'Mode', hint: 'Time trial: you against the ghosts', type: 'select', choices: [{ v: 'race', label: 'Race' }, { v: 'trial', label: 'Time trial' }], default: 'race' }
    ],

    cover() {
      return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
<defs>
<linearGradient id="pk1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a4c"/><stop offset="0.55" stop-color="#b13b7a"/><stop offset="1" stop-color="#1b1450"/></linearGradient>
<linearGradient id="pk2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b2a7a"/><stop offset="1" stop-color="#150f3a"/></linearGradient>
<linearGradient id="pk3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#23304f"/><stop offset="1" stop-color="#0a0f22"/></linearGradient>
<linearGradient id="pk4" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#22d3ee" stop-opacity="0"/><stop offset="1" stop-color="#9ff3ff" stop-opacity="0.9"/></linearGradient>
<radialGradient id="pk5" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff2b8"/><stop offset="1" stop-color="#ff9a5a" stop-opacity="0"/></radialGradient>
<radialGradient id="pk6" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#d8fbff"/><stop offset="0.5" stop-color="#22d3ee"/><stop offset="1" stop-color="#0b5f86"/></radialGradient>
<filter id="pkb" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="8"/></filter>
</defs>
<rect width="512" height="512" fill="url(#pk1)"/>
<circle cx="360" cy="190" r="150" fill="url(#pk5)"/>
<circle cx="360" cy="190" r="62" fill="#ffe7a8"/>
<g fill="url(#pk2)"><path d="M0 330 L40 250 L60 250 L60 210 L110 210 L110 280 L150 280 L150 230 L210 230 L210 300 L260 300 L260 250 L320 250 L320 310 L380 310 L380 220 L440 220 L440 290 L512 290 V512 H0Z"/></g>
<g fill="#ffd9a0" opacity="0.5"><rect x="70" y="225" width="8" height="8"/><rect x="90" y="225" width="8" height="8"/><rect x="160" y="250" width="8" height="8"/><rect x="190" y="250" width="8" height="8"/><rect x="395" y="240" width="8" height="8"/><rect x="415" y="240" width="8" height="8"/></g>
<path d="M0 392 H214 L222 380 H512 V512 H0Z" fill="url(#pk3)"/>
<path d="M0 392 H214 L222 380 H512" fill="none" stroke="#7de8ff" stroke-width="5" stroke-linejoin="round"/>
<path d="M0 400 H206" stroke="#22d3ee" stroke-opacity="0.4" stroke-width="10" filter="url(#pkb)"/>
<path d="M330 380 H512 V512 H330Z" fill="#0a0f22"/>
<path d="M330 380 H512" stroke="#7de8ff" stroke-width="5"/>
<path d="M330 380 V512" stroke="#7de8ff" stroke-opacity="0.5" stroke-width="4"/>
<g stroke="#ffb07a" stroke-width="3" opacity="0.45"><path d="M0 440 H190"/><path d="M0 470 H190"/></g>
<rect x="60" y="270" width="250" height="14" rx="7" fill="url(#pk4)" transform="rotate(-10 185 277)" opacity="0.75"/>
<ellipse cx="256" cy="448" rx="70" ry="10" fill="#000" opacity="0.35" filter="url(#pkb)"/>
<g transform="translate(262 232) rotate(-14)">
<path d="M-70 -24 Q-110 -30 -150 -8 Q-110 -22 -72 -8Z" fill="#f43f9e"/>
<path d="M-40 18 Q-80 44 -96 72" stroke="#0b4f74" stroke-width="22" stroke-linecap="round" fill="none"/>
<path d="M-6 26 Q22 54 56 46" stroke="#0e7aa8" stroke-width="22" stroke-linecap="round" fill="none"/>
<path d="M6 -26 Q44 -50 78 -34" stroke="#0b4f74" stroke-width="18" stroke-linecap="round" fill="none"/>
<rect x="-44" y="-44" width="82" height="76" rx="30" fill="url(#pk6)"/>
<path d="M-30 -30 Q0 -44 30 -30" stroke="#fff" stroke-opacity="0.55" stroke-width="6" stroke-linecap="round" fill="none"/>
<path d="M-48 -4 Q-18 8 36 -6" stroke="#0b5f86" stroke-opacity="0.6" stroke-width="5" fill="none"/>
<circle cx="52" cy="-62" r="27" fill="url(#pk6)"/>
<path d="M36 -70 Q62 -80 76 -58 Q60 -52 36 -56Z" fill="#06223a"/>
<path d="M44 -66 Q60 -72 68 -64" stroke="#7de8ff" stroke-width="3" fill="none" stroke-linecap="round"/>
<path d="M-8 -30 Q22 -34 44 -22" stroke="#e8fcff" stroke-opacity="0.5" stroke-width="5" fill="none" stroke-linecap="round"/>
</g>
<g fill="#fff" opacity="0.7"><circle cx="410" cy="352" r="4"/><circle cx="430" cy="366" r="3"/><circle cx="452" cy="344" r="2.5"/></g>
</svg>`;
    },

    init(players, opts) {
      opts = opts || {};
      const n = clamp(Math.round(+opts.track) || 1, 1, unlockedTrack()), T = gen(n);
      const P = players.map((pl, i) => ({
        x: T.cps[0][0] - i * 12, y: 600, u: 0, v: 0, g: 1, co: COY, jb: 0, j: 0, d: 0, sl: 0, wl: 0, aj: 0, zp: 0, zc: 0, bo: 0, st: 0, de: 0, cp: 0, fin: 0, jp: 0, mv: 0
      }));
      return { tr: n, race: opts.race === 'trial' ? 0 : 1, cd: 3.2, t: 0, k: 0, ov: 0, w: -1, ft: 0, en: 0, ev: [], fb: {}, acc: 0, P: P };
    },

    action(S, p, a) {
      if (!a || a.k !== 'in') return null;
      const i = (a.p >= 0 && a.p < S.P.length && a.p === (a.p | 0)) ? a.p : p, P = S.P[i];
      if (!P) return null;
      const j = a.j ? 1 : 0, d = a.d ? 1 : 0;
      if (j && !P.j && S.cd <= 0) P.jb = JBUF;
      P.j = j; P.d = d;
      return S;
    },

    tick(S, dt) {
      if (S.ov) return;
      dt = clamp(dt, 0, 0.1); S.k++; S.acc += dt;
      const T = gen(S.tr);
      while (S.acc >= FS - 1e-9) {
        S.acc -= FS;
        if (S.cd > 0) { S.cd -= FS; if (S.cd <= 0) { S.cd = 0; } continue; }
        S.t += FS;
        for (let i = 0; i < S.P.length; i++) {
          step(T, S.t, S.P[i], S.fb, FS, (ty) => { S.en++; S.ev.push([S.en, ty, Math.round(S.P[i].x), Math.round(S.P[i].y), i]); if (S.ev.length > 8) S.ev.shift(); });
        }
        let fw = -1, ft = 1e9;
        S.P.forEach((P, i) => { if (P.fin && P.fin < ft) { ft = P.fin; fw = i; } });
        if (S.race) { if (fw >= 0 && S.t - ft > 2) S.ov = 1; }
        else if (S.P[0].fin && S.t - S.P[0].fin > 1.2) S.ov = 1;
        if (S.t >= LIM) S.ov = 1;
        if (S.ov) break;
      }
    },

    ai(S, p, diff) {
      if (S.cd > 0 || S.ov) return null;
      const P = S.P[p]; if (!P || P.fin || P.de > 0) return null;
      const df = diff === 9 ? 9 : clamp(Math.round(diff) || 3, 1, 5), B = BOT[df];
      if ((S.k + p) % B.n) return null;
      if (P.j && P.g && P.wl <= 0 && P.u > 50) return { k: 'in', p: p, j: 0, d: P.d };
      const T = gen(S.tr), r = hash(S.k * 31 + p * 7);
      const hzf = B.hz / 1.4, HZ = (q) => hzf * (q[0].length ? 1.3 : q[1].length ? q[1][0][1] + 0.5 : 0.7);
      if ((P.j || P.d) && !P.g) { const keep = [P.j ? [[0, 0.9]] : [], P.d ? [[0, 0.9]] : []]; if (simulate(T, S, P, keep, 1.2 * hzf) >= 0 && r >= B.m) return null; }
      let pick = SEQ[0], ok = simulate(T, S, P, SEQ[0], HZ(SEQ[0]));
      if (ok < 0) {
        let best = -9;
        for (let i = 1; i < SEQ.length; i++) { const q = simulate(T, S, P, SEQ[i], HZ(SEQ[i])); if (q > 0) { pick = SEQ[i]; best = q; break; } }
        if (best < 0) pick = SEQ[3];
        if (r < B.m) pick = SEQ[0];
      } else if (r > 1 - B.rj) pick = SEQ[2];
      const j = inIv(pick[0], 0), d = inIv(pick[1], 0);
      if (j === P.j && d === P.d) return null;
      return { k: 'in', p: p, j: j, d: d };
    },

    redact(S) {
      const r1 = (x) => Math.round(x * 10) / 10, c = {};
      for (const k in S) if (k !== 'acc') c[k] = S[k];
      c.cd = Math.round(S.cd * 100) / 100; c.t = Math.round(S.t * 100) / 100;
      c.fb = {}; for (const k in S.fb) c.fb[k] = Math.round(S.fb[k] * 100) / 100;
      c.P = S.P.map((P) => ({ x: r1(P.x), y: r1(P.y), u: Math.round(P.u), v: Math.round(P.v), g: P.g, sl: P.sl, wl: P.wl > 0 ? 1 : 0, zp: P.zp, bo: P.bo > 0 ? 1 : 0, de: P.de > 0 ? 1 : 0, cp: P.cp, fin: P.fin ? Math.round(P.fin * 100) / 100 : 0, st: P.st > 0 ? 1 : 0, j: P.j, d: P.d }));
      return c;
    },

    result(S) {
      if (!S.ov) return null;
      let w = -1, bt = 1e9, bx = -1;
      S.P.forEach((P, i) => { if (P.fin && P.fin < bt) { bt = P.fin; w = i; } });
      const sc = S.P.map((P) => Math.round(Math.min(1, P.x / gen(S.tr).fx) * 100));
      if (w < 0) { S.P.forEach((P, i) => { if (P.x > bx) { bx = P.x; w = i; } }); return { winner: w, draw: false, text: 'Time up. Track ' + S.tr, scores: sc }; }
      return { winner: w, draw: false, text: 'Track ' + S.tr + ' in ' + fmt(bt), scores: sc };
    },

    mount(el, ctx) {
      const D = document, root = D.createElement('div'); root.className = 'g-parkour-rush';
      const cv = D.createElement('canvas'); root.appendChild(cv); el.appendChild(root);
      const c = cv.getContext('2d');
      let VW = 300, VH = 300, dpr = 1;
      const me = ctx.me, cols = (i) => (ctx.players && ctx.players[i] && ctx.players[i].color) || PCOL[i % 4];
      const nm = (i) => (ctx.name ? ctx.name(i) : 'P' + (i + 1));
      const sv = ctx.save || { get: (k, f) => f, set() { } };
      const skies = new Map();
      function sky(vw, vh, th) {
        const key = th.n + vw + 'x' + vh; let s = skies.get(key); if (s) return s;
        s = D.createElement('canvas'); s.width = Math.max(1, Math.round(vw)); s.height = Math.max(1, Math.round(vh)); const k = s.getContext('2d');
        const g = k.createLinearGradient(0, 0, 0, vh); g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]); k.fillStyle = g; k.fillRect(0, 0, vw, vh);
        k.fillStyle = th.acc; k.globalAlpha = 0.9; k.beginPath(); k.arc(vw * 0.76, vh * 0.17, Math.min(vw, vh) * 0.055, 0, 6.283); k.fill(); k.globalAlpha = 1;
        skies.set(key, s); return s;
      }
      function fit() {
        const sz = ctx.size || { w: el.clientWidth, h: el.clientHeight };
        VW = Math.max(120, sz.w | 0); VH = Math.max(120, sz.h | 0); skies.clear(); dpr = Math.min(1.5, window.devicePixelRatio || 1);
        root.style.width = VW + 'px'; root.style.height = VH + 'px'; cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
      }
      fit(); if (ctx.onResize) ctx.onResize(fit);

      let cur = null, prv = null, tc = 0, tp = 0, iv = 33, lastEv = -1, lastCd = 9, doneSave = false, banner = '', bannerT = 0, shake = 0;
      const cams = [], parts = [];
      const spawn = (x, y, n, col, sp, up) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = (0.2 + Math.random()) * sp; parts.push({ x: x, y: y, u: Math.cos(a) * s, v: Math.sin(a) * s - (up || 0), l: 1, col: col, r: 1.5 + Math.random() * 2.5 }); } };
      function saveProg(P) {
        const T = gen(cur.tr), t = P.fin;
        const stars = t <= T.par * 1.18 ? 3 : t <= T.par * 1.5 ? 2 : 1;
        const pr = sv.get('prog', null) || { u: 1, s: {}, b: {} };
        const bs = pr.s[cur.tr] || 0, bb = pr.b[cur.tr];
        const nb = !bb || t < bb;
        pr.s[cur.tr] = Math.max(bs, stars); if (nb) pr.b[cur.tr] = Math.round(t * 100) / 100;
        const opened = cur.tr < 60 && pr.u === cur.tr; if (opened) pr.u = cur.tr + 1;
        sv.set('prog', pr);
        banner = 'Finished in ' + fmt(t) + '  ' + stars + (stars === 1 ? ' star' : ' stars') + (nb ? '  New best' : '') + (opened ? '  Track ' + (cur.tr + 1) + ' unlocked' : ''); bannerT = 6;
      }
      function onEvents(s) {
        if (lastEv < 0) { lastEv = s.en; return; }
        for (const e of s.ev) {
          if (e[0] <= lastEv) continue; lastEv = e[0];
          const mine = me < 0 || e[4] === me, col = cols(e[4]), ty = e[1];
          if (ty === 1 || ty === 10) { if (mine) ctx.sfx('tap'); spawn(e[2], e[3], 4, '#e8e4dc', 90, 40); }
          else if (ty === 2) { spawn(e[2], e[3], 5, '#d9d4c8', 100, 30); }
          else if (ty === 3) { if (mine) { ctx.sfx('bad'); shake = 8; } spawn(e[2], e[3] - 20, 24, col, 300, 80); }
          else if (ty === 4) { if (mine) ctx.sfx('good'); }
          else if (ty === 5 || ty === 6 || ty === 7) { if (mine) ctx.sfx('whoosh'); spawn(e[2], e[3] - 10, 8, '#7de8ff', 200, 0); }
          else if (ty === 8) { if (mine) ctx.sfx(e[4] === me ? 'win' : 'good'); spawn(e[2], e[3] - 30, 40, col, 380, 120); }
          else if (ty === 9) { spawn(e[2] + 10, e[3] - 20, 3, '#d9d4c8', 70, 20); }
        }
      }
      ctx.onState((s) => {
        prv = cur; cur = s; tp = tc; tc = performance.now();
        if (prv) iv = clamp(iv * 0.8 + (tc - tp) * 0.2, 20, 100);
        onEvents(s);
        if (s.cd > 0) { const cc = Math.ceil(s.cd); if (cc !== lastCd && cc <= 3) ctx.sfx('tick'); lastCd = cc; } else lastCd = 0;
        // pass and play (me < 0): the first human to finish counts
        const fin = me >= 0 ? s.P[me] : s.P.filter((P, i) => P.fin && !(ctx.players[i] && ctx.players[i].bot)).sort((a, b) => a.fin - b.fin)[0];
        if (!doneSave && fin && fin.fin) { doneSave = true; try { saveProg(fin); } catch (e) { } }
      });

      // ---- input ----
      const nv = () => (me >= 0 ? 1 : Math.max(2, ctx.players.length));
      const inp = [], ptrs = {};
      for (let i = 0; i < 4; i++) inp.push({ j: 0, d: 0, kj: 0, kd: 0, sj: 0, sd: 0 });
      function push(p) {
        const q = inp[p], j = (q.kj || q.sj) ? 1 : 0, d = (q.kd || q.sd) ? 1 : 0;
        if (j === q.j && d === q.d) return; q.j = j; q.d = d; ctx.send({ k: 'in', p: p, j: j, d: d });
      }
      function recalc() {
        for (let i = 0; i < 4; i++) { inp[i].sj = 0; inp[i].sd = 0; }
        for (const id in ptrs) { const q = ptrs[id]; if (q.z === 'd') inp[q.p].sd = 1; else inp[q.p].sj = 1; }
        for (let i = 0; i < 4; i++) push(i);
      }
      function zone(e) {
        const rc = root.getBoundingClientRect(), x = e.clientX - rc.left, y = e.clientY - rc.top;
        const p = me >= 0 ? me : Math.min(nv() - 1, Math.max(0, (y / (rc.height / nv())) | 0));
        return { p: p, z: x > rc.width * 0.7 ? 'd' : 'j', x: e.clientX, y: e.clientY };
      }
      root.addEventListener('pointerdown', (e) => { e.preventDefault(); const z = zone(e); z.sy = e.clientY; ptrs[e.pointerId] = z; try { root.setPointerCapture(e.pointerId); } catch (x) { } recalc(); });
      root.addEventListener('pointermove', (e) => { const q = ptrs[e.pointerId]; if (!q) return; if (q.z === 'j' && e.clientY - q.sy > 34) { q.z = 'd'; recalc(); } });
      const up = (e) => { delete ptrs[e.pointerId]; recalc(); };
      root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
      root.addEventListener('contextmenu', (e) => e.preventDefault());
      const KM = me >= 0 ? [{ j: ['Space', 'ArrowUp', 'KeyW'], d: ['ArrowDown', 'KeyS'] }]
        : [{ j: ['KeyW'], d: ['KeyS'] }, { j: ['ArrowUp'], d: ['ArrowDown'] }, { j: ['KeyI'], d: ['KeyK'] }, { j: ['Numpad8'], d: ['Numpad5'] }];
      function key(e, v) {
        for (let i = 0; i < KM.length; i++) {
          const p = me >= 0 ? me : i;
          if (KM[i].j.indexOf(e.code) >= 0) { inp[p].kj = v; push(p); e.preventDefault(); }
          if (KM[i].d.indexOf(e.code) >= 0) { inp[p].kd = v; push(p); e.preventDefault(); }
        }
      }
      const kd = (e) => { if (!e.repeat) key(e, 1); }, ku = (e) => key(e, 0);
      window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);

      // ---- drawing ----
      const lerp = (a, b, t) => a + (b - a) * t;
      function layers(vx, vy, vw, vh, left, top, s, th, T) {
        c.drawImage(sky(vw, vh, th), vx, vy, vw, vh);
        if (T.th === 3 || T.th === 5) { c.fillStyle = 'rgba(255,255,255,0.5)'; for (let i = 0; i < 30; i++) { const hx = hash(i * 3.1) * vw, hy = hash(i * 7.7) * vh * 0.5; c.fillRect(vx + hx, vy + hy, 1.5, 1.5); } }
        const fac = [0.12, 0.26, 0.45], sp = [260, 200, 150], base = [0.62, 0.72, 0.8];
        for (let L = 0; L < 3; L++) {
          c.fillStyle = th.lay[L]; const stp = sp[L], i0 = Math.floor((left * fac[L]) / stp) - 1, n = Math.ceil(vw / s / stp) + 3;
          const gy = vy + vh * base[L] - (top > 0 ? 0 : 0);
          for (let i = i0; i < i0 + n; i++) {
            const hh = 60 + hash(i * 1.3 + L * 9.1) * 150 * (L === 0 ? 1.4 : 1), ww = stp * (0.55 + hash(i * 2.9 + L) * 0.4), x = vx + (i * stp - left * fac[L]) * s, k = th.kind[L];
            const bh = hh * s; c.beginPath();
            if (k === 'tri') { c.moveTo(x, gy); c.lineTo(x + ww * s * 0.5, gy - bh * 1.2); c.lineTo(x + ww * s, gy); }
            else if (k === 'tree') { c.rect(x + ww * s * 0.45, gy - bh * 0.5, ww * s * 0.1, bh * 0.5); c.ellipse(x + ww * s * 0.5, gy - bh * 0.6, ww * s * 0.5, bh * 0.45, 0, 0, 6.283); }
            else if (k === 'col') { c.rect(x + ww * s * 0.3, gy - bh, ww * s * 0.25, bh); c.rect(x + ww * s * 0.2, gy - bh - 8 * s, ww * s * 0.45, 8 * s); }
            else if (k === 'pipe') { c.rect(x, gy - bh * 0.6, ww * s, 16 * s); c.rect(x + ww * s * 0.4, gy - bh * 0.6, 16 * s, bh * 0.6); c.rect(x, gy - bh * 0.3, ww * s * 0.6, 10 * s); }
            else c.rect(x, gy - bh, ww * s, bh + 400);
            c.fill();
            if (k === 'bld' && L > 0) { c.fillStyle = (T.th === 3 ? (hash(i) > 0.5 ? 'rgba(255,62,201,0.7)' : 'rgba(38,242,255,0.7)') : 'rgba(255,220,150,0.35)'); for (let wy = 10; wy < hh - 8; wy += 22) for (let wx = 8; wx < ww - 10; wx += 20) if (hash(i * 13 + wx * 0.7 + wy) > 0.55) c.fillRect(x + wx * s, gy - bh + wy * s, 6 * s, 9 * s); c.fillStyle = th.lay[L]; }
          }
        }
      }
      function runnerDraw(x, y, col, ph, st, alpha, name, own, lift) {
        c.save(); c.translate(x, y); c.globalAlpha = alpha;
        const air = !st.g, sl = st.sl, wl = st.wl;
        c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(0, 1, 15, 4, 0, 0, 6.283); c.fill();
        c.lineCap = 'round'; c.lineJoin = 'round';
        const dark = shade(col, -0.35), lite = shade(col, 0.45);
        if (wl) c.rotate(-0.1);
        if (sl) {
          c.strokeStyle = dark; c.lineWidth = 8; c.beginPath(); c.moveTo(-8, -9); c.lineTo(-24, -4); c.moveTo(-6, -6); c.lineTo(-22, -2); c.stroke();
          const g = c.createLinearGradient(-6, -20, 6, 0); g.addColorStop(0, lite); g.addColorStop(1, col);
          c.fillStyle = g; c.beginPath(); c.ellipse(0, -10, 17, 8, -0.25, 0, 6.283); c.fill();
          c.fillStyle = lite; c.beginPath(); c.arc(15, -13, 7, 0, 6.283); c.fill(); c.fillStyle = '#0a1a2e'; c.fillRect(15, -16, 7, 4);
        } else {
          const sw = air ? 0.7 : Math.sin(ph), sw2 = air ? -0.5 : -sw;
          const leg = (s2, cc) => { c.strokeStyle = cc; c.lineWidth = 7; c.beginPath(); c.moveTo(0, -20); c.quadraticCurveTo(7 * s2 + (air ? 6 : 3), -11, 13 * s2 + (air ? 2 : 0), -2 - Math.max(0, -s2) * 9 - (air ? 6 : 0)); c.stroke(); };
          const arm = (s2, cc) => { c.strokeStyle = cc; c.lineWidth = 6; c.beginPath(); c.moveTo(1, -32); c.quadraticCurveTo(-4 * s2 + 4, -26, -11 * s2 + 4, -26 + Math.abs(s2) * 3); c.stroke(); };
          leg(sw2, dark); arm(sw, dark);
          c.save(); c.translate(0, -22); c.rotate(0.18 + (air ? 0.1 : 0)); c.translate(0, 22);
          const g = c.createLinearGradient(-8, -38, 8, -14); g.addColorStop(0, lite); g.addColorStop(1, col);
          c.fillStyle = g; c.beginPath(); c.roundRect(-8, -38, 16, 22, 8); c.fill();
          c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(-3, -36, 3, 14);
          c.fillStyle = lite; c.beginPath(); c.arc(3, -42, 7.5, 0, 6.283); c.fill();
          c.fillStyle = '#0a1a2e'; c.beginPath(); c.roundRect(3, -46, 8, 5, 2.5); c.fill();
          c.restore();
          leg(sw, col); arm(sw2, col);
        }
        c.restore();
        if (name) { c.globalAlpha = 0.9; c.fillStyle = '#fff'; c.font = '700 11px ui-sans-serif,system-ui,sans-serif'; c.textAlign = 'center'; c.fillText(name, x, y - 62 - (lift || 0)); c.globalAlpha = 1; }
      }
      function shade(hex, k) {
        const n = parseInt(hex.slice(1), 16), f = (v) => Math.round(clamp(k < 0 ? v * (1 + k) : v + (255 - v) * k, 0, 255));
        return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')';
      }
      function pos(i, tI) { const a = (prv || cur).P[i], b = cur.P[i]; if (Math.abs(b.x - a.x) > 300) return [b.x, b.y]; return [lerp(a.x, b.x, tI), lerp(a.y, b.y, tI)]; }

      function view(vx, vy, vw, vh, foc, ci, now, dt, tI, tt) {
        const T = gen(cur.tr), th = TH[T.th], s = Math.min(vw / 560, vh / 440);
        const fp = pos(foc, tI), fu = cur.P[foc].u;
        let cam = cams[ci]; if (!cam) cam = cams[ci] = { x: fp[0], y: fp[1], la: 0 };
        if (Math.abs(cam.x - fp[0]) > 500) { cam.x = fp[0]; cam.y = fp[1]; }
        cam.la += (clamp(fu * 0.3, 0, 200) - cam.la) * Math.min(1, dt * 3);
        cam.x += (fp[0] + cam.la - cam.x) * Math.min(1, dt * 10); cam.y += (fp[1] - cam.y) * Math.min(1, dt * 4);
        const left = cam.x - vw * 0.3 / s, top = cam.y - vh * 0.62 / s;
        c.save(); c.beginPath(); c.rect(vx, vy, vw, vh); c.clip();
        layers(vx, vy, vw, vh, left, top, s, th, T);
        c.translate(vx - left * s + (Math.random() - 0.5) * shake, vy - top * s + (Math.random() - 0.5) * shake); c.scale(s, s);
        const rx0 = left - 60, rx1 = left + vw / s + 60, ybot = top + vh / s + 20;
        // elements
        const c0 = Math.max(0, Math.floor(rx0 / CELL)), c1 = Math.floor(rx1 / CELL), seen = {};
        for (let ci2 = c0; ci2 <= c1; ci2++) {
          const cl = T.cells[ci2]; if (!cl) continue;
          for (const idx of cl) {
            if (seen[idx]) continue; seen[idx] = 1; const e = T.E[idx];
            if (e.t === 0) {
              const hh = Math.min(e.h, ybot - e.y + 10);
              c.fillStyle = th.face; c.fillRect(e.x, e.y, e.w, hh); if (hh > 90) { c.fillStyle = th.deep; c.fillRect(e.x, e.y + 90, e.w, hh - 90); }
              c.fillStyle = th.top; c.fillRect(e.x, e.y, e.w, 7); c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(e.x, e.y, e.w, 2);
              c.fillStyle = 'rgba(0,0,0,0.18)'; for (let xx = Math.ceil(e.x / 60) * 60; xx < e.x + e.w; xx += 60) c.fillRect(xx, e.y + 9, 2, Math.min(hh, 180));
              if (T.th === 3) { c.fillStyle = th.top; c.globalAlpha = 0.28; c.fillRect(e.x, e.y - 5, e.w, 12); c.globalAlpha = 1; }
              if (e.h < 400 && e.w < 100) { c.strokeStyle = 'rgba(0,0,0,0.2)'; c.lineWidth = 2; c.strokeRect(e.x + 4, e.y + 10, e.w - 8, e.h - 14); }
            } else if (e.t === 1) {
              c.fillStyle = '#d7dcea'; c.beginPath(); for (let xx = e.x; xx < e.x + e.w - 4; xx += 14) { c.moveTo(xx, e.y + 18); c.lineTo(xx + 7, e.y); c.lineTo(xx + 14, e.y + 18); } c.fill();
              c.fillStyle = '#ff5a5a'; c.beginPath(); for (let xx = e.x; xx < e.x + e.w - 4; xx += 14) { c.moveTo(xx + 3, e.y + 18); c.lineTo(xx + 7, e.y + 6); c.lineTo(xx + 11, e.y + 18); } c.fill();
            } else if (e.t === 2) {
              c.fillStyle = '#394057'; c.fillRect(e.x + 6, e.y - 900, 6, 900 + 4); c.fillRect(e.x + e.w - 12, e.y - 900, 6, 904);
              c.save(); c.beginPath(); c.roundRect(e.x, e.y, e.w, e.h, 6); c.clip(); c.fillStyle = '#ffd23f'; c.fillRect(e.x, e.y, e.w, e.h);
              c.fillStyle = '#1a1a22'; for (let xx = e.x - 40; xx < e.x + e.w; xx += 32) { c.beginPath(); c.moveTo(xx, e.y + e.h); c.lineTo(xx + 16, e.y + e.h); c.lineTo(xx + 40, e.y); c.lineTo(xx + 24, e.y); c.fill(); } c.restore();
            } else if (e.t === 3) {
              const m = mvPos(e, tt);
              const g = c.createLinearGradient(0, m[1], 0, m[1] + e.h); g.addColorStop(0, th.top); g.addColorStop(1, th.deep); c.fillStyle = g; c.beginPath(); c.roundRect(m[0], m[1], e.w, e.h, 6); c.fill();
              c.fillStyle = th.acc; c.globalAlpha = 0.6; c.fillRect(m[0] + 10, m[1] + e.h - 4, e.w - 20, 3); c.globalAlpha = 1;
            } else if (e.t === 4) {
              const g = c.createLinearGradient(e.x, 0, e.x + e.w, 0); g.addColorStop(0, th.face); g.addColorStop(1, th.top); c.fillStyle = g; c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(e.x + e.w, e.y - 30); c.lineTo(e.x + e.w, e.y); c.fill();
            } else if (e.t === 5) {
              c.fillStyle = '#1a2a22'; c.fillRect(e.x, e.y - 4, e.w, 4); c.strokeStyle = '#4dffa0'; c.lineWidth = 4;
              const o = (tt * 60) % 24; for (let xx = e.x + 6; xx < e.x + e.w - 14; xx += 24) { c.beginPath(); c.moveTo(xx + o % 24 * 0, e.y - 2); c.lineTo(xx + 10, e.y - 12 - 0); c.lineTo(xx + 20, e.y - 2); c.stroke(); }
            } else if (e.t === 6) {
              c.strokeStyle = '#cfd6ea'; c.lineWidth = 3; c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(e.a, e.b); c.stroke();
              c.fillStyle = '#5b6482'; c.fillRect(e.x - 4, e.y - 6, 8, 100); c.fillRect(e.a - 4, e.b - 6, 8, 100);
              c.strokeStyle = th.acc; c.lineWidth = 2; c.globalAlpha = 0.5; c.beginPath(); c.moveTo(e.x, e.y + 4); c.lineTo(e.a, e.b + 4); c.stroke(); c.globalAlpha = 1;
            } else if (e.t === 7) {
              const t0 = cur.fb[idx], tp = fbTop(e, t0, tt);
              if (tp != null) {
                const k = t0 == null ? 0 : (tt - t0 - 0.1) / 0.35;
                const g = c.createLinearGradient(0, tp, 0, tp + e.h); g.addColorStop(0, '#8a93ad'); g.addColorStop(1, '#3a4058'); c.fillStyle = g; c.beginPath(); c.roundRect(e.x, tp, e.w, e.h, 6); c.fill();
                c.fillStyle = '#ffd23f'; for (let yy = 8; yy < e.h - 6; yy += 16) c.fillRect(e.x + 8, tp + yy, e.w - 16, 5);
                if (k > 0 && k < 1) { c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(e.x + e.w / 2, tp - 40); c.lineTo(e.x + e.w / 2, tp); c.stroke(); }
              } else if (cur.P[foc].x > e.a - 600) { c.fillStyle = 'rgba(255,200,60,0.25)'; c.fillRect(e.x, top, e.w, 6); }
            } else if (e.t === 8) {
              const g = c.createRadialGradient(e.x, e.y, 2, e.x, e.y, e.r); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.5, th.acc); g.addColorStop(1, 'rgba(255,255,255,0)');
              c.globalAlpha = 0.85; c.fillStyle = g; c.beginPath(); c.arc(e.x, e.y + Math.sin(tt * 4) * 4, e.r * 0.9, 0, 6.283); c.fill(); c.globalAlpha = 1;
              c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(e.x, e.y + Math.sin(tt * 4) * 4, e.r * 0.5, 0, 6.283); c.stroke();
            }
          }
        }
        // checkpoints and finish
        for (let i = 1; i < T.cps.length; i++) {
          const q = T.cps[i]; if (q[0] < rx0 || q[0] > rx1) continue; const on = cur.P[foc].cp >= i;
          c.fillStyle = '#c6cce0'; c.fillRect(q[0] - 2, q[1] - 90, 4, 90); c.fillStyle = on ? '#4dffa0' : '#7a82a0'; c.beginPath(); c.moveTo(q[0] + 2, q[1] - 90); c.lineTo(q[0] + 36, q[1] - 78); c.lineTo(q[0] + 2, q[1] - 64); c.fill();
        }
        if (T.fx > rx0 - 100 && T.fx < rx1 + 100) {
          const fy = 600; c.fillStyle = '#e8ecf8'; c.fillRect(T.fx - 4, top, 8, 2000);
          for (let yy = 0; yy < 5; yy++) for (let xx = 0; xx < 8; xx++) { c.fillStyle = (xx + yy) & 1 ? '#111' : '#fff'; c.fillRect(T.fx - 32 + xx * 8, top + 20 + yy * 8, 8, 8); }
          const gg = c.createLinearGradient(T.fx - 120, 0, T.fx, 0); gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(1, 'rgba(255,255,255,0.25)'); c.fillStyle = gg; c.fillRect(T.fx - 120, top, 120, 2000);
        }
        // particles
        for (let i = parts.length - 1; i >= 0; i--) {
          const q = parts[i]; if (ci === 0) { q.l -= dt * 1.8; if (q.l <= 0) { parts.splice(i, 1); continue; } q.x += q.u * dt; q.y += q.v * dt; q.v += 500 * dt; }
          c.globalAlpha = Math.max(0, q.l); c.fillStyle = q.col; c.beginPath(); c.arc(q.x, q.y, q.r, 0, 6.283); c.fill();
        } c.globalAlpha = 1;
        // runners
        const n = cur.P.length;
        for (let k = 0; k < n; k++) {
          const i = (k + foc + 1) % n, P = cur.P[i]; if (P.de) continue;
          const pp = pos(i, tI), isF = i === foc, ghost = cur.race ? !isF : i !== 0 && !isF, ph = pp[0] * 0.032 + i;
          if (P.g && !P.sl && Math.abs(P.u) > 100 && ci === 0 && Math.random() < dt * 14) spawn(pp[0] - 8, pp[1], 1, 'rgba(230,224,210,0.7)', 40, 25);
          if (P.bo) { c.strokeStyle = 'rgba(125,232,255,0.5)'; c.lineWidth = 3; for (let q = 0; q < 3; q++) { c.beginPath(); c.moveTo(pp[0] - 20 - q * 14, pp[1] - 12 - q * 9); c.lineTo(pp[0] - 60 - q * 14, pp[1] - 12 - q * 9); c.stroke(); } }
          if (P.zp) { const z = T.E[P.zp - 1]; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(pp[0], pp[1] - 44); c.lineTo(pp[0], pp[1] - 62); c.stroke(); }
          runnerDraw(pp[0], pp[1], cols(i), ph, P, isF ? 1 : (ghost ? 0.5 : 0.8), isF ? '' : nm(i).slice(0, 10), isF, i * 13);
        }
        c.restore();
        // HUD
        const P0 = cur.P[foc];
        c.save(); c.beginPath(); c.rect(vx, vy, vw, vh); c.clip(); c.textBaseline = 'top';
        const fs = clamp(vh * 0.05, 13, 22);
        c.font = '800 ' + fs + 'px ui-sans-serif,system-ui,sans-serif'; c.textAlign = 'left'; c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillText(fmt(P0.fin || cur.t), vx + 13, vy + 11); c.fillStyle = '#fff';
        c.fillText(fmt(P0.fin || cur.t), vx + 12, vy + 10);
        if (n > 1) { let rank = 1; for (let i = 0; i < n; i++) if (i !== foc && (cur.P[i].fin ? !P0.fin || cur.P[i].fin < P0.fin : !P0.fin && cur.P[i].x > P0.x)) rank++; c.textAlign = 'right'; c.fillText(cur.race ? 'Place ' + rank + '/' + n : 'Ghost ' + (rank > 1 ? 'ahead' : 'behind'), vx + vw - 12, vy + 10); }
        c.shadowBlur = 0;
        const bw = vw - 24, by = vy + 12 + fs * 1.4;
        c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(vx + 12, by, bw, 4);
        for (let i = 0; i < n; i++) { c.fillStyle = cols(i); c.beginPath(); c.arc(vx + 12 + bw * Math.min(1, cur.P[i].x / T.fx), by + 2, i === foc ? 5 : 3.5, 0, 6.283); c.fill(); }
        // on-screen controls: the left side jumps, the right side slides
        {
          const coarse = matchMedia('(pointer: coarse)').matches, bh = Math.max(34, Math.min(50, vh * 0.08)), y = vy + vh - bh - 8;
          [[vx + 8, vw * 0.7 - 12, coarse ? 'JUMP  (hold = higher)' : 'JUMP  Space / Up', 'j'], [vx + vw * 0.7 + 4, vw * 0.3 - 12, coarse ? 'SLIDE' : 'SLIDE  Down', 'd']].forEach((b) => {
            const held = foc < 4 && inp[foc] && inp[foc][b[3]];
            c.fillStyle = held ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.38)'; c.beginPath(); c.roundRect(b[0], y, b[1], bh, 10); c.fill();
            c.fillStyle = '#fff'; c.font = '700 ' + Math.min(14, fs * 0.85) + 'px ui-sans-serif,system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b[2], b[0] + b[1] / 2, y + bh / 2, b[1] - 8);
          });
        }
        if (P0.de) { c.fillStyle = 'rgba(255,60,60,0.18)'; c.fillRect(vx, vy, vw, vh); }
        c.restore();
      }

      let raf = 0, dead = false, lastT = performance.now(), ghostFlash = 0;
      function frame(now) {
        if (dead) return; raf = requestAnimationFrame(frame);
        const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
        c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#0b1020'; c.fillRect(0, 0, VW, VH);
        if (!cur) return;
        shake = Math.max(0, shake - dt * 22);
        const tI = prv ? Math.min(1.2, (now - tc) / iv) : 1, tt = lerp((prv || cur).t, cur.t, tI);
        if (me >= 0) view(0, 0, VW, VH, me, 0, now, dt, tI, tt);
        else { const n = cur.P.length, h = VH / n; for (let i = 0; i < n; i++) { view(0, i * h, VW, h, i, i, now, dt, tI, tt); if (i) { c.fillStyle = '#000'; c.fillRect(0, i * h - 1, VW, 2); } } }
        const T = gen(cur.tr), th = TH[T.th];
        c.textAlign = 'center'; c.textBaseline = 'middle';
        if (cur.cd > 0) {
          const nn = Math.ceil(cur.cd), fr = nn - cur.cd, sc = 1 + Math.max(0, 0.35 - fr) * 1.2;
          c.save(); c.translate(VW / 2, VH * 0.4); c.scale(sc, sc); c.font = '900 ' + Math.min(VW, VH) * 0.3 + 'px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = '#fff'; c.shadowColor = th.acc; c.shadowBlur = 30; c.fillText(String(Math.min(3, nn)), 0, 0); c.restore();
          const pr = sv.get('prog', null), stt = pr && pr.s[cur.tr] ? pr.s[cur.tr] : 0, bb = pr && pr.b[cur.tr];
          c.font = '800 ' + Math.min(VW, VH) * 0.052 + 'px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = '#fff'; c.shadowColor = '#000'; c.shadowBlur = 8;
          c.fillText('Track ' + cur.tr + '  ' + th.n, VW / 2, VH * 0.62);
          c.font = '600 ' + Math.min(VW, VH) * 0.04 + 'px ui-sans-serif,system-ui,sans-serif'; c.globalAlpha = 0.85;
          c.fillText((stt ? stt + ' of 3 stars   ' : '') + (bb ? 'Best ' + fmt(bb) : 'No time yet') + '   Par ' + fmt(T.par), VW / 2, VH * 0.62 + Math.min(VW, VH) * 0.07); c.globalAlpha = 1; c.shadowBlur = 0;
        }
        if (bannerT > 0) { bannerT -= dt; c.globalAlpha = Math.min(1, bannerT); c.font = '800 ' + Math.min(VW, VH) * 0.05 + 'px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = '#fff'; c.shadowColor = '#000'; c.shadowBlur = 10; c.fillText(banner, VW / 2, VH * 0.3); c.shadowBlur = 0; c.globalAlpha = 1; }
      }
      raf = requestAnimationFrame(frame);
      return {
        destroy() {
          dead = true; cancelAnimationFrame(raf); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku);
          if (root.parentNode) root.parentNode.removeChild(root);
        }
      };
    }
  };
  game._gen = gen; game._step = step;
  Arcade.register(game);
})();
