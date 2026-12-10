(function () {
'use strict';
const W = 300, H = 480, R = 6, CUP = 10, WT = 3, DT = 1 / 240, MAXV = 780, LIMIT = 8;

/* ---------- 36 holes ----------
   o outline, t tee, c cup, w walls (polylines), x solid blocks (polygons), b bumpers [x,y,r], water/sand [x,y,w,h],
   sl slopes [x,y,w,h,ax,ay], m movers [x,y,w,h,dx,dy,period], sp spinners [x,y,arm,period,arms], br moving bridge [x,y,w,h,dx,dy,period], pt pipes [inX,inY,outX,outY] */
const box = (x1, y1, x2, y2) => [x1, y1, x2, y1, x2, y2, x1, y2];
const H_ = (n, par, o, t, c, f) => Object.assign({ n, par, o, t, c }, f);
const HOLES = [
  // Meadow
  H_('First Putt', 2, box(90, 40, 210, 440), [150, 405], [150, 85]),
  H_('Dogleg', 2, [60, 440, 60, 60, 270, 60, 270, 170, 170, 170, 170, 440], [115, 405], [232, 115], { w: [[60, 128, 128, 60]] }),
  H_('The Post', 2, box(70, 40, 230, 440), [150, 410], [150, 85], { x: [box(122, 220, 178, 276)] }),
  H_('Zigzag', 3, box(50, 30, 250, 450), [90, 415], [210, 75], { w: [[50, 320, 185, 320], [250, 180, 115, 180]] }),
  H_('Funnel', 2, [40, 450, 40, 260, 122, 195, 122, 40, 178, 40, 178, 195, 260, 260, 260, 450], [80, 415], [150, 75]),
  H_('Pinball', 3, box(40, 30, 260, 450), [150, 420], [150, 70], { b: [[150, 145, 18], [95, 235, 15], [205, 235, 15], [150, 320, 15]] }),
  H_('Hairpin', 3, box(40, 40, 260, 440), [90, 405], [210, 405], { x: [box(142, 150, 158, 440)], w: [[40, 105, 105, 40], [195, 40, 260, 105]] }),
  H_('Diamonds', 3, box(50, 30, 250, 450), [150, 420], [150, 60], { x: [[150, 105, 185, 145, 150, 185, 115, 145], [100, 232, 130, 268, 100, 304, 70, 268], [200, 232, 230, 268, 200, 304, 170, 268]] }),
  H_('The Gate', 3, box(60, 40, 240, 440), [150, 415], [150, 85], { w: [[60, 260, 130, 260], [170, 260, 240, 260], [112, 160, 188, 160]] }),
  // Harbor
  H_('The Pond', 2, box(50, 40, 250, 440), [100, 410], [100, 85], { water: [[50, 200, 105, 90]] }),
  H_('Footbridge', 3, box(50, 40, 250, 450), [150, 420], [150, 80], { water: [[50, 200, 78, 80], [172, 200, 78, 80]] }),
  H_('The Moat', 3, box(40, 30, 260, 450), [150, 415], [140, 115], { water: [[85, 60, 110, 24], [85, 150, 110, 24], [85, 84, 24, 66]] }),
  H_('Two Bridges', 3, box(40, 30, 260, 450), [150, 425], [150, 65], { water: [[40, 140, 54, 55], [154, 140, 106, 55], [40, 285, 106, 55], [206, 285, 54, 55]] }),
  H_('Drain Pipe', 3, box(40, 30, 260, 450), [110, 420], [200, 75], { water: [[40, 205, 220, 65]], pt: [[215, 330, 80, 160]] }),
  H_('The Pier', 3, [40, 450, 40, 40, 120, 40, 120, 310, 260, 310, 260, 450], [228, 400], [80, 75], { water: [[40, 170, 34, 100]], w: [[40, 385, 105, 450]] }),
  H_('Lagoon', 4, box(30, 30, 270, 460), [65, 430], [235, 65], { water: [[30, 295, 165, 48], [105, 150, 165, 48]] }),
  H_('Lighthouse', 3, box(40, 30, 260, 450), [150, 420], [150, 80], { b: [[150, 215, 32]], water: [[40, 130, 52, 170], [208, 130, 52, 170]] }),
  H_('The Docks', 4, box(30, 40, 270, 450), [65, 420], [235, 80], { w: [[100, 450, 100, 140], [200, 40, 200, 340]], water: [[30, 160, 34, 70], [236, 250, 34, 70]] }),
  // Canyon
  H_('Uphill', 2, box(80, 40, 220, 440), [150, 410], [150, 85], { sl: [[80, 180, 140, 110, 0, 85]] }),
  H_('Side Slope', 3, box(50, 40, 250, 440), [110, 410], [100, 85], { sl: [[50, 165, 200, 140, 75, 0]], w: [[250, 150, 200, 110]] }),
  H_('Sand Traps', 3, box(50, 40, 250, 440), [150, 415], [150, 85], { sand: [[50, 105, 72, 60], [178, 105, 72, 60], [108, 225, 84, 66]] }),
  H_('The Valley', 3, box(60, 30, 240, 450), [105, 420], [150, 70], { sl: [[60, 110, 90, 250, 65, 0], [150, 110, 90, 250, -65, 0]], x: [box(134, 205, 166, 237)] }),
  H_('Volcano', 3, box(50, 40, 250, 440), [150, 410], [150, 140], { sl: [[122, 82, 56, 32, 0, -75], [122, 166, 56, 32, 0, 75], [92, 112, 32, 56, -75, 0], [176, 112, 32, 56, 75, 0]] }),
  H_('Downhill Run', 2, box(100, 30, 200, 450), [150, 425], [150, 80], { sl: [[100, 130, 100, 140, 0, -52]], b: [[126, 210, 9], [174, 210, 9]] }),
  H_('Switchback', 4, box(30, 30, 270, 450), [70, 420], [70, 70], { w: [[30, 335, 198, 335], [270, 220, 102, 220], [30, 115, 198, 115]], sand: [[218, 338, 52, 28]], sl: [[102, 120, 96, 95, 0, 55]] }),
  H_('Dunes', 3, box(40, 40, 260, 440), [80, 410], [90, 80], { sand: [[40, 255, 145, 48], [120, 135, 140, 48]], sl: [[190, 250, 70, 70, 0, -45]] }),
  H_('The Gulch', 4, [30, 450, 30, 305, 168, 305, 168, 205, 30, 205, 30, 40, 270, 40, 270, 450], [90, 410], [80, 110], { sl: [[168, 205, 102, 100, 0, -35]], water: [[226, 40, 44, 60]], w: [[270, 400, 222, 450]] }),
  // Workshop
  H_('Sliding Door', 2, box(80, 40, 220, 440), [150, 415], [150, 85], { m: [[80, 235, 62, 15, 78, 0, 2.6]] }),
  H_('Windmill', 3, box(60, 40, 240, 440), [150, 415], [150, 75], { w: [[60, 235, 118, 235], [182, 235, 240, 235]], sp: [[150, 235, 30, 3.2, 2]] }),
  H_('Double Doors', 3, box(60, 30, 240, 450), [150, 425], [150, 65], { m: [[60, 300, 92, 14, 88, 0, 2.8], [148, 165, 92, 14, -88, 0, 2.2]] }),
  H_('Pistons', 3, box(60, 30, 240, 450), [150, 425], [150, 65], { m: [[60, 150, 66, 18, 50, 0, 2], [174, 235, 66, 18, -50, 0, 2], [60, 320, 66, 18, 50, 0, 2.6]] }),
  H_('Turnstile', 3, box(40, 30, 260, 450), [150, 425], [150, 65], { sp: [[150, 240, 78, 6, 4]], b: [[80, 130, 14], [220, 130, 14]] }),
  H_('The Ferry', 3, box(40, 40, 260, 450), [150, 420], [150, 80], { water: [[40, 215, 220, 62]], br: [[40, 209, 70, 74, 150, 0, 4.4]] }),
  H_('Warp Room', 3, box(30, 30, 270, 450), [80, 420], [230, 65], { w: [[30, 250, 270, 250]], pt: [[230, 310, 70, 205]], sp: [[150, 135, 46, 3.8, 2]] }),
  H_('Gearbox', 4, box(30, 25, 270, 460), [150, 435], [150, 55], { sp: [[92, 310, 50, 4.4, 4], [208, 190, 50, -4.4, 4]], m: [[88, 105, 62, 14, 62, 0, 3]] }),
  H_('Grand Finale', 4, box(30, 25, 270, 460), [150, 435], [150, 70], { water: [[30, 330, 92, 40], [178, 330, 92, 40]], m: [[90, 270, 62, 14, 60, 0, 2.6]], sl: [[30, 150, 240, 65, 55, 0]], b: [[102, 108, 13], [198, 108, 13]], sand: [[116, 28, 68, 20]] })
];
const COURSES = { c1: { name: 'Meadow', from: 0, n: 9 }, c2: { name: 'Harbor', from: 9, n: 9 }, c3: { name: 'Canyon', from: 18, n: 9 }, c4: { name: 'Workshop', from: 27, n: 9 }, all: { name: 'All 36', from: 0, n: 36 }, rand: { name: 'Random 9', from: 0, n: 9 } };

/* ---------- physics (no Math.sin or random, so every device replays a stroke identically) ---------- */
function sine(turns) { // sine of an angle given in turns
  let x = turns - Math.floor(turns);
  let s = 1;
  if (x >= .5) { x -= .5; s = -1; }
  if (x > .25) x = .5 - x;
  const a = x * 6.283185307179586, a2 = a * a;
  return s * a * (1 - a2 / 6 * (1 - a2 / 20 * (1 - a2 / 42 * (1 - a2 / 72 * (1 - a2 / 110)))));
}
const cosine = t => sine(t + .25);
function swing(m, t) { // 0..1..0, eased
  let f = t / m[6]; f -= Math.floor(f);
  const u = f < .5 ? 2 * f : 2 - 2 * f;
  return u * u * (3 - 2 * u);
}
const polySegs = (pts, closed, out) => {
  const n = pts.length / 2;
  for (let i = 0; i < (closed ? n : n - 1); i++) { const j = (i + 1) % n; out.push([pts[i * 2], pts[i * 2 + 1], pts[j * 2], pts[j * 2 + 1]]); }
  return out;
};
const staticCache = new Map();
function staticSegs(h) {
  let s = staticCache.get(h);
  if (s) return s;
  s = polySegs(h.o, true, []);
  for (const p of h.w || []) polySegs(p, false, s);
  for (const p of h.x || []) polySegs(p, true, s);
  staticCache.set(h, s);
  return s;
}
function inPoly(p, x, y) {
  let in_ = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
    if ((p[i + 1] > y) !== (p[j + 1] > y) && x < (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) in_ = !in_;
  return in_;
}
const inRect = (r, x, y) => x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3];
// moving walls at time t: [x1,y1,x2,y2, velocity function(x,y)]
function movingSegs(h, t) {
  const out = [];
  for (const m of h.m || []) {
    const u = swing(m, t), v = (swing(m, t + .01) - u) / .01;
    const x = m[0] + m[4] * u, y = m[1] + m[5] * u;
    const vel = [m[4] * v, m[5] * v];
    for (const s of polySegs(box(x, y, x + m[2], y + m[3]), true, [])) out.push([s[0], s[1], s[2], s[3], () => vel]);
  }
  for (const p of h.sp || []) {
    const omega = 6.283185307179586 / p[3];
    for (let k = 0; k < p[4]; k++) {
      const a = t / p[3] + k / p[4];
      out.push([p[0], p[1], p[0] + cosine(a) * p[2], p[1] + sine(a) * p[2], (x, y) => [-(y - p[1]) * omega, (x - p[0]) * omega]]);
    }
  }
  return out;
}
const bridgeAt = (h, t) => (h.br || []).map(b => { const u = swing(b, t); return [b[0] + b[4] * u, b[1] + b[5] * u, b[2], b[3]]; });

function createSim(hi, from, a) {
  const h = HOLES[hi], segs = staticSegs(h);
  const len = Math.sqrt(a.dx * a.dx + a.dy * a.dy) || 1;
  const speed = a.p * MAXV;
  const S = { x: from[0], y: from[1], vx: a.dx / len * speed, vy: a.dy / len * speed, t: 0, t0: a.t, done: false, sunk: false, wet: false, events: [] };
  let steps = 0, slow = 0;
  const hit = (s, vel) => {
    const ex = s[2] - s[0], ey = s[3] - s[1];
    let u = ((S.x - s[0]) * ex + (S.y - s[1]) * ey) / (ex * ex + ey * ey || 1);
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    const px = s[0] + ex * u, py = s[1] + ey * u, dx = S.x - px, dy = S.y - py, d2 = dx * dx + dy * dy, min = R + WT;
    if (d2 >= min * min || !d2) return;
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
    const w = vel ? vel(px, py) : null, wx = w ? w[0] : 0, wy = w ? w[1] : 0;
    S.x += nx * (min - d); S.y += ny * (min - d);
    const rx = S.vx - wx, ry = S.vy - wy, vn = rx * nx + ry * ny;
    if (vn >= 0) return;
    S.vx = (rx - 1.76 * vn * nx) * .985 + wx; S.vy = (ry - 1.76 * vn * ny) * .985 + wy;
    if (-vn > 40) S.events.push('wall');
  };
  S.step = function () {
    if (S.done) return false;
    steps++; S.t = steps * DT;
    const now = S.t0 + S.t;
    let ax = 0, ay = 0, sandy = false;
    for (const z of h.sl || []) if (inRect(z, S.x, S.y)) { ax += z[4] * 1.7; ay += z[5] * 1.7; }
    for (const z of h.sand || []) if (inRect(z, S.x, S.y)) sandy = true;
    let v = Math.sqrt(S.vx * S.vx + S.vy * S.vy);
    const drag = (92 + v * .34) * (sandy ? 4.6 : 1);
    S.vx += ax * DT; S.vy += ay * DT;
    v = Math.sqrt(S.vx * S.vx + S.vy * S.vy);
    if (v > 0) { const k = Math.max(0, v - drag * DT) / v; S.vx *= k; S.vy *= k; v *= k; }
    const ox = S.x, oy = S.y;
    S.x += S.vx * DT; S.y += S.vy * DT;
    for (let i = 0; i < segs.length; i++) hit(segs[i], null);
    if (h.m || h.sp) for (const s of movingSegs(h, now)) hit(s, s[4]);
    for (const b of h.b || []) {
      const dx = S.x - b[0], dy = S.y - b[1], d2 = dx * dx + dy * dy, min = R + b[2];
      if (d2 >= min * min || !d2) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, vn = S.vx * nx + S.vy * ny;
      S.x = b[0] + nx * min; S.y = b[1] + ny * min;
      if (vn < 0) { const kick = Math.min(MAXV, -vn * .9 + 70); S.vx += nx * (kick - vn); S.vy += ny * (kick - vn); S.events.push('bump'); }
    }
    if (!inPoly(h.o, S.x, S.y)) { S.x = ox; S.y = oy; S.vx *= -.4; S.vy *= -.4; }
    for (const p of h.pt || []) {
      const dx = S.x - p[0], dy = S.y - p[1];
      if (dx * dx + dy * dy < 121) { S.x = p[2]; S.y = p[3]; S.events.push('pipe'); }
    }
    for (const z of h.water || []) if (inRect(z, S.x, S.y)) {
      if (bridgeAt(h, now).some(b => inRect(b, S.x, S.y))) continue;
      S.done = true; S.wet = true; S.events.push('water');
      return false;
    }
    const cx = h.c[0] - S.x, cy = h.c[1] - S.y, cd = Math.sqrt(cx * cx + cy * cy);
    v = Math.sqrt(S.vx * S.vx + S.vy * S.vy);
    if (cd < CUP) {
      if (v < 300 && (cd < CUP - 2 || v < 150)) { S.done = true; S.sunk = true; S.x = h.c[0]; S.y = h.c[1]; S.events.push('cup'); return false; }
      // the rim bends a fast ball
      S.vx += cx * 26 * DT * 10; S.vy += cy * 26 * DT * 10;
    }
    const pushed = Math.sqrt(ax * ax + ay * ay) > drag;
    slow = v < 5 && !pushed ? slow + 1 : v < 14 ? slow + .12 : 0;
    const onBridgeOnly = (h.water || []).some(z => inRect(z, S.x, S.y));
    if ((slow > 20 && !onBridgeOnly) || S.t > 16) { S.done = true; if (onBridgeOnly) { S.wet = true; S.events.push('water'); } return false; }
    return true;
  };
  S.run = function () { while (S.step()) S.events.length = 0; return S; };
  return S;
}

/* ---------- game state ---------- */
const isActive = (s, i) => s.active[i];
const total = (s, i) => s.card[i].reduce((a, b) => a + b, 0);
const parSoFar = (s, n) => s.holes.slice(0, n).reduce((a, h) => a + HOLES[h].par, 0);
function advance(s) {
  const n = s.active.length;
  for (let k = 1; k <= n; k++) {
    const j = (s.turn + k) % n;
    if (isActive(s, j) && !s.done[j]) { s.turn = j; return; }
  }
  // hole finished
  for (let i = 0; i < n; i++) if (isActive(s, i)) s.card[i].push(s.strokes[i]);
  s.h++;
  if (s.h >= s.holes.length) { s.over = true; s.h = s.holes.length - 1; return; }
  startHole(s);
}
function startHole(s) {
  const n = s.active.length, t = HOLES[s.holes[s.h]].t;
  s.balls = Array.from({ length: n }, () => t.slice());
  s.strokes = new Array(n).fill(0);
  s.done = new Array(n).fill(false);
  // best score on the last hole tees off first
  let first = s.active.indexOf(true), best = 99;
  if (s.h > 0) for (let i = 0; i < n; i++) if (isActive(s, i) && s.card[i][s.h - 1] < best) { best = s.card[i][s.h - 1]; first = i; }
  s.turn = first;
}

/* ---------- bot ---------- */
const GS = 6, GW = Math.ceil(W / GS), GH = Math.ceil(H / GS);
const fieldCache = new Map();
// walking distance to the cup around walls and water (and through pipes)
function field(hi) {
  let f = fieldCache.get(hi);
  if (f) return f;
  const h = HOLES[hi], segs = staticSegs(h);
  const open = new Uint8Array(GW * GH);
  const near = (x, y, s) => { const ex = s[2] - s[0], ey = s[3] - s[1]; let u = ((x - s[0]) * ex + (y - s[1]) * ey) / (ex * ex + ey * ey || 1); u = Math.max(0, Math.min(1, u)); return Math.hypot(x - s[0] - ex * u, y - s[1] - ey * u); };
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = i * GS + GS / 2, y = j * GS + GS / 2;
    if (!inPoly(h.o, x, y) || segs.some(s => near(x, y, s) < R + WT - 1.5)) continue;
    if ((h.water || []).some(z => inRect(z, x, y)) && !(h.br || []).some(b => inRect([b[0], b[1], b[2] + b[4], b[3] + b[5]], x, y))) continue;
    if ((h.b || []).some(b => Math.hypot(x - b[0], y - b[1]) < b[2] + 3)) continue;
    open[j * GW + i] = 1;
  }
  f = new Float32Array(GW * GH).fill(1e6);
  const start = Math.floor(h.c[1] / GS) * GW + Math.floor(h.c[0] / GS);
  f[start] = 0;
  const q = [start];
  for (let qi = 0; qi < q.length; qi++) {
    const c = q[qi], i = c % GW, j = c / GW | 0;
    const relax = (k, d) => { if (f[c] + d < f[k] - .01) { f[k] = f[c] + d; q.push(k); } };
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if ((!di && !dj) || i + di < 0 || i + di >= GW || j + dj < 0 || j + dj >= GH) continue;
      const k = (j + dj) * GW + i + di;
      if (open[k]) relax(k, di && dj ? GS * 1.414 : GS);
    }
    // reaching a pipe exit means the pipe entrance is just as close
    for (const p of h.pt || []) if (Math.hypot(i * GS - p[2], j * GS - p[3]) < 9) relax(Math.floor(p[1] / GS) * GW + Math.floor(p[0] / GS), 1);
  }
  fieldCache.set(hi, f);
  return f;
}
function distAt(hi, x, y) {
  const f = field(hi), i = Math.floor(x / GS), j = Math.floor(y / GS);
  let best = 1e6;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const a = i + di, b = j + dj;
    if (a < 0 || b < 0 || a >= GW || b >= GH) continue;
    const v = f[b * GW + a] + Math.hypot(a * GS + GS / 2 - x, b * GS + GS / 2 - y);
    if (v < best) best = v;
  }
  return best;
}
const LV = {
  1: { err: .15, perr: .24, angles: 14, powers: [.3, .55, .8], refine: 0 },
  2: { err: .09, perr: .15, angles: 20, powers: [.2, .35, .55, .8], refine: 0 },
  3: { err: .05, perr: .095, angles: 32, powers: [.16, .27, .4, .56, .78], refine: 8 },
  4: { err: .028, perr: .06, angles: 48, powers: [.14, .22, .31, .42, .55, .7, .9], refine: 20 },
  5: { err: .013, perr: .032, angles: 72, powers: [.12, .18, .25, .33, .42, .52, .64, .78, .95], refine: 40 }
};
function think(s, p, diff, at, ms) {
  const lv = LV[diff] || LV[3], hi = s.holes[s.h], h = HOLES[hi], from = s.balls[p];
  const moving = h.m || h.sp || h.br;
  const t0 = Date.now(), budget = ms || (diff >= 5 ? 220 : 140);
  const times = moving ? [0, .35, .7, 1.05, 1.4].slice(0, diff >= 4 ? 5 : 2).map(d => at + d) : [at];
  let best = null, bv = 1e9;
  const tryShot = (ang, pw, t) => {
    const a = { dx: Math.cos(ang), dy: Math.sin(ang), p: pw, t };
    const sim = createSim(hi, from, a).run();
    const v = sim.sunk ? -100 + pw * 10 : sim.wet ? 1e5 + Math.random() : distAt(hi, sim.x, sim.y);
    if (v < bv) { bv = v; best = { ang, p: pw, t }; }
  };
  const base = Math.atan2(h.c[1] - from[1], h.c[0] - from[0]);
  // spread the search so it can be cut off at any point
  const order = [];
  for (let i = 0; i < lv.angles; i++) order.push(base + i * 2 * Math.PI / lv.angles);
  for (let pass = 0; pass < 3 && Date.now() - t0 < budget; pass++)
    for (let i = pass; i < order.length; i += 3) {
      for (let k = 0; k < lv.powers.length; k++) tryShot(order[i], lv.powers[k], times[(i + k) % times.length]);
      if (best && Date.now() - t0 > budget) break;
    }
  for (let i = 0; i < lv.refine && bv > -50 && Date.now() - t0 < budget * 1.4; i++) {
    tryShot(best.ang + (Math.random() - .5) * .16, Math.max(.06, Math.min(1, best.p * (1 + (Math.random() - .5) * .24))), best.t);
  }
  const g = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2;
  const ang = best.ang + g() * lv.err;
  return { dx: Math.cos(ang), dy: Math.sin(ang), p: Math.max(.04, Math.min(1, best.p * (1 + g() * lv.perr))), t: best.t };
}

/* ---------- drawing ---------- */
const CSS = `
.g-mini-golf{position:relative;width:100%;height:100%;display:flex;flex-direction:column;color:#eef6ea;user-select:none;-webkit-user-select:none;background:radial-gradient(120% 80% at 50% 30%,#1f3a2b,#0a150f)}
.g-mini-golf .top{display:flex;align-items:center;gap:8px;padding:8px 10px 4px;flex:none}
.g-mini-golf .ttl{flex:1;min-width:0}
.g-mini-golf .ttl b{display:block;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.g-mini-golf .ttl span{font-size:12px;color:#a9c7b0}
.g-mini-golf .top button,.g-mini-golf .menu button.back{min-height:44px;padding:0 14px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.07);color:#fff;font-weight:700;font-size:13px;cursor:pointer}
.g-mini-golf .who{display:flex;gap:6px;padding:0 8px;flex:none}
.g-mini-golf .pl{flex:1;min-width:0;display:flex;align-items:center;gap:6px;padding:5px 7px;border-radius:10px;background:rgba(255,255,255,.05);border:1px solid transparent;font-size:12px;font-weight:700}
.g-mini-golf .pl.on{border-color:#fff;background:rgba(255,255,255,.14)}
.g-mini-golf .pl i{width:11px;height:11px;border-radius:50%;flex:none}
.g-mini-golf .pl span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.g-mini-golf .field{flex:1;min-height:0;position:relative}
.g-mini-golf canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none}
.g-mini-golf .msg{text-align:center;font-size:13px;font-weight:700;min-height:20px;padding:2px 8px calc(6px + env(safe-area-inset-bottom));flex:none}
.g-mini-golf .banner{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);padding:14px 26px;border-radius:16px;background:rgba(8,20,12,.9);border:1px solid rgba(255,255,255,.22);text-align:center;font-weight:800;font-size:24px;white-space:nowrap;pointer-events:none}
.g-mini-golf .banner small{display:block;font-size:13px;color:#a9c7b0;font-weight:600}
.g-mini-golf .sheet2{position:absolute;inset:0;z-index:9;background:rgba(5,12,8,.88);display:flex;align-items:center;justify-content:center;padding:12px}
.g-mini-golf .sheet2>div{max-width:100%;max-height:100%;overflow:auto;background:#13241a;border:1px solid #2d4a38;border-radius:14px;padding:12px}
.g-mini-golf table{border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}
.g-mini-golf td,.g-mini-golf th{padding:3px 8px;text-align:center;border-bottom:1px solid #23392b;white-space:nowrap}
.g-mini-golf .menu{position:absolute;inset:0;overflow:auto;padding:16px;display:flex;flex-direction:column;gap:10px;align-items:stretch;max-width:460px;margin:0 auto}
.g-mini-golf .menu h3{margin:0 0 2px;font-size:22px}
.g-mini-golf .course{display:flex;align-items:center;gap:12px;min-height:64px;padding:10px 14px;border-radius:14px;border:1px solid #2d4a38;background:linear-gradient(150deg,#1d3b29,#13261b);color:#fff;text-align:left;cursor:pointer;font:inherit}
.g-mini-golf .course b{display:block;font-size:16px}.g-mini-golf .course span{font-size:12px;color:#a9c7b0}.g-mini-golf .course em{margin-left:auto;font-style:normal;font-size:13px;font-weight:800;color:#ffd76a;white-space:nowrap}
`;
if (typeof Arcade !== 'undefined' && Arcade.css) Arcade.css(CSS);
const mk = (tag, cls, txt, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; };
const BALLS = ['#f6f6f2', '#ffd21f', '#ff6a5c', '#58b6ff'];
const clockNow = () => (Date.now() % 3600000) / 1000;
const rel = d => d === 0 ? 'E' : d > 0 ? '+' + d : String(d);
const scoreName = (n, par) => n === 1 ? 'Hole in one' : n - par <= -2 ? 'Eagle' : n - par === -1 ? 'Birdie' : n === par ? 'Par' : n - par === 1 ? 'Bogey' : n - par === 2 ? 'Double bogey' : n + ' strokes';

function path(c, pts) { c.beginPath(); for (let i = 0; i < pts.length; i += 2) i ? c.lineTo(pts[i], pts[i + 1]) : c.moveTo(pts[i], pts[i + 1]); c.closePath(); }
function wood(c, pts, closed) {
  c.lineJoin = c.lineCap = 'round';
  const line = (w, col, dy) => { c.beginPath(); for (let i = 0; i < pts.length; i += 2) i ? c.lineTo(pts[i], pts[i + 1] + dy) : c.moveTo(pts[i], pts[i + 1] + dy); if (closed) c.closePath(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
  line(WT * 2 + 3, 'rgba(0,0,0,.35)', 3); line(WT * 2 + 2, '#7a4a24', 0); line(WT * 2 - 1, '#c08a52', -.6); line(1.4, '#e6bd85', -1.6);
}
function drawGround(c, h) {
  c.save();
  c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 24; c.shadowOffsetY = 8;
  path(c, h.o); c.fillStyle = '#3c9a4e'; c.fill();
  c.restore();
  c.save(); path(c, h.o); c.clip();
  for (let y = 0; y < H; y += 28) { c.fillStyle = (y / 28) % 2 ? 'rgba(255,255,255,.055)' : 'rgba(0,0,0,.03)'; c.fillRect(0, y, W, 28); }
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) { c.fillStyle = rnd() < .5 ? 'rgba(20,70,25,.22)' : 'rgba(190,255,170,.14)'; c.fillRect(rnd() * W, rnd() * H, 1, 2); }
  for (const z of h.sand || []) {
    c.fillStyle = '#e3c98a'; c.beginPath(); c.roundRect(z[0] + 1, z[1] + 1, z[2] - 2, z[3] - 2, 14); c.fill();
    c.strokeStyle = '#b9995a'; c.lineWidth = 2; c.stroke();
    for (let i = 0; i < z[2] * z[3] / 40; i++) { c.fillStyle = rnd() < .5 ? '#c9ab68' : '#f4e2b4'; c.fillRect(z[0] + 3 + rnd() * (z[2] - 6), z[1] + 3 + rnd() * (z[3] - 6), 1.2, 1.2); }
  }
  for (const z of h.sl || []) {
    const along = Math.abs(z[4]) > Math.abs(z[5]);
    const dir = along ? Math.sign(z[4]) : Math.sign(z[5]);
    const g = along ? c.createLinearGradient(dir > 0 ? z[0] : z[0] + z[2], 0, dir > 0 ? z[0] + z[2] : z[0], 0) : c.createLinearGradient(0, dir > 0 ? z[1] : z[1] + z[3], 0, dir > 0 ? z[1] + z[3] : z[1]);
    g.addColorStop(0, 'rgba(220,255,190,.28)'); g.addColorStop(1, 'rgba(0,40,10,.3)');
    c.fillStyle = g; c.fillRect(z[0], z[1], z[2], z[3]);
  }
  for (const z of h.water || []) {
    c.fillStyle = '#1d74b8'; c.fillRect(z[0], z[1], z[2], z[3]);
    c.strokeStyle = '#0e4d7e'; c.lineWidth = 3; c.strokeRect(z[0] + 1.5, z[1] + 1.5, z[2] - 3, z[3] - 3);
  }
  c.restore();
  // tee mat
  c.fillStyle = '#23603a'; c.beginPath(); c.roundRect(h.t[0] - 17, h.t[1] - 11, 34, 22, 5); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1; c.stroke();
  // cup
  c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(h.c[0], h.c[1], CUP + 1.5, 0, 7); c.fill();
  c.fillStyle = '#0b130d'; c.beginPath(); c.arc(h.c[0], h.c[1], CUP, 0, 7); c.fill();
  for (const p of h.pt || []) for (const [x, y, col] of [[p[0], p[1], '#ff9d2e'], [p[2], p[3], '#5ad1ff']]) {
    c.fillStyle = '#4a515c'; c.beginPath(); c.arc(x, y, 15, 0, 7); c.fill();
    c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 12, 0, 7); c.stroke();
    c.fillStyle = '#0a0c10'; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill();
  }
  for (const p of h.x || []) { path(c, p); c.fillStyle = '#8d5a30'; c.fill(); wood(c, p, true); }
  wood(c, h.o, true);
  for (const p of h.w || []) wood(c, p, false);
}
function drawMoving(c, h, t) {
  for (const z of h.water || []) {
    c.strokeStyle = 'rgba(200,235,255,.4)'; c.lineWidth = 1.2;
    for (let y = z[1] + 11; y < z[1] + z[3] - 6; y += 16) for (let x = z[0] + 8 + (y % 32) / 3; x < z[0] + z[2] - 20; x += 34) {
      const off = sine(t * .35 + x * .013 + y * .017) * 3;
      c.beginPath(); c.moveTo(x + off, y); c.quadraticCurveTo(x + off + 6, y - 3, x + off + 12, y); c.stroke();
    }
  }
  for (const z of h.sl || []) {
    const a = Math.atan2(z[5], z[4]), along = Math.abs(z[4]) > Math.abs(z[5]);
    c.save(); c.beginPath(); c.rect(z[0], z[1], z[2], z[3]); c.clip();
    c.strokeStyle = 'rgba(255,255,255,.38)'; c.lineWidth = 2.2; c.lineCap = 'round';
    const shift = (t * 14) % 30;
    for (let u = shift - 30; u < (along ? z[2] : z[3]) + 30; u += 30) for (let v = 16; v < (along ? z[3] : z[2]); v += 36) {
      const x = along ? (z[4] > 0 ? z[0] + u : z[0] + z[2] - u) : z[0] + v, y = along ? z[1] + v : (z[5] > 0 ? z[1] + u : z[1] + z[3] - u);
      c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(-3, -6); c.lineTo(3, 0); c.lineTo(-3, 6); c.stroke(); c.restore();
    }
    c.restore();
  }
  for (const b of bridgeAt(h, t)) {
    c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(b[0] + 2, b[1] + 5, b[2], b[3]);
    c.fillStyle = '#b07a45'; c.fillRect(b[0], b[1], b[2], b[3]);
    c.strokeStyle = '#6d431f'; c.lineWidth = 1.5;
    for (let y = b[1] + 9; y < b[1] + b[3]; y += 9) { c.beginPath(); c.moveTo(b[0], y); c.lineTo(b[0] + b[2], y); c.stroke(); }
    c.strokeRect(b[0], b[1], b[2], b[3]);
  }
  for (const b of h.b || []) {
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(b[0] + 2, b[1] + 4, b[2], 0, 7); c.fill();
    const g = c.createRadialGradient(b[0] - b[2] * .35, b[1] - b[2] * .4, 1, b[0], b[1], b[2]);
    g.addColorStop(0, '#ff9a88'); g.addColorStop(.6, '#d9362c'); g.addColorStop(1, '#7c120d');
    c.fillStyle = g; c.beginPath(); c.arc(b[0], b[1], b[2], 0, 7); c.fill();
    c.strokeStyle = '#f2ede0'; c.lineWidth = 2; c.beginPath(); c.arc(b[0], b[1], b[2] * .62, 0, 7); c.stroke();
  }
  for (const m of h.m || []) {
    const u = swing(m, t), x = m[0] + m[4] * u, y = m[1] + m[5] * u;
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x + 2, y + 5, m[2], m[3]);
    const g = c.createLinearGradient(0, y - WT, 0, y + m[3] + WT); g.addColorStop(0, '#f3c969'); g.addColorStop(1, '#a9741d');
    c.fillStyle = g; c.beginPath(); c.roundRect(x - WT, y - WT, m[2] + WT * 2, m[3] + WT * 2, 4); c.fill();
    c.fillStyle = '#4a3410'; for (const px of [x + 5, x + m[2] - 5]) { c.beginPath(); c.arc(px, y + m[3] / 2, 2, 0, 7); c.fill(); }
  }
  for (const p of h.sp || []) {
    for (let k = 0; k < p[4]; k++) {
      const a = t / p[3] + k / p[4];
      c.lineCap = 'round';
      const line = (w, col, dy) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(p[0], p[1] + dy); c.lineTo(p[0] + cosine(a) * p[2], p[1] + sine(a) * p[2] + dy); c.stroke(); };
      line(WT * 2 + 2, 'rgba(0,0,0,.3)', 5); line(WT * 2 + 1, '#8d2f25', 0); line(WT * 2 - 3, '#e85c48', -.8);
    }
    c.fillStyle = '#d7dbe2'; c.beginPath(); c.arc(p[0], p[1], 8, 0, 7); c.fill();
    c.fillStyle = '#6b7280'; c.beginPath(); c.arc(p[0], p[1], 3, 0, 7); c.fill();
  }
}
function drawFlag(c, h, near) {
  const [x, y] = h.c;
  c.globalAlpha = near ? .3 : 1;
  c.strokeStyle = '#f4f1e6'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 34); c.stroke();
  c.fillStyle = '#e0392f'; c.beginPath(); c.moveTo(x + 1, y - 34); c.lineTo(x + 19, y - 28); c.lineTo(x + 1, y - 22); c.fill();
  c.globalAlpha = 1;
}
function drawBall(c, x, y, col, r, ring) {
  c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(x + 2, y + 3, r, 0, 7); c.fill();
  c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  const g = c.createRadialGradient(x - r * .35, y - r * .4, .5, x, y, r);
  g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(.35, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.45)');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  if (ring) { c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, r + 5, 0, 7); c.stroke(); }
}

// the playing screen, shared by multiplayer and solo
function createView(host, o) {
  const root = mk('div', 'g-mini-golf', null, host);
  const top = mk('div', 'top', null, root), ttl = mk('div', 'ttl', null, top), name = mk('b', null, '', ttl), sub = mk('span', null, '', ttl);
  const cardBtn = mk('button', null, 'Scorecard', top);
  let leave = null;
  if (o.leave) { leave = mk('button', null, 'Courses', top); leave.addEventListener('click', o.leave); }
  const who = mk('div', 'who', null, root);
  const fieldEl = mk('div', 'field', null, root), cv = mk('canvas', null, null, fieldEl), c = cv.getContext('2d');
  const msg = mk('div', 'msg', '', root);
  let S = null, queue = [], sim = null, simAcc = 0, waitFor = null, offset = 0, last = 0, raf = 0, dead = false, report = null;
  let drag = null, scale = 1, ox = 0, oy = 0, dpr = 1, ground = null, groundKey = '', sinkT = 0, sinkCol = '', splash = null, banner = null, bannerT = 0, pause = 0, sheet = null, wallT = 0;
  const names = i => o.name(i);

  function layout() {
    const r = fieldEl.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round((r.width || 300) * dpr); cv.height = Math.round((r.height || 480) * dpr);
    groundKey = '';
  }
  function view(hole) {
    const h = HOLES[hole];
    const key = hole + ':' + cv.width + 'x' + cv.height;
    if (key === groundKey) return;
    groundKey = key;
    // zoom to the hole's own bounds so small holes still fill the screen
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let i = 0; i < h.o.length; i += 2) { x0 = Math.min(x0, h.o[i]); x1 = Math.max(x1, h.o[i]); y0 = Math.min(y0, h.o[i + 1]); y1 = Math.max(y1, h.o[i + 1]); }
    const w = cv.width / dpr, hh = cv.height / dpr;
    scale = Math.min(w / (x1 - x0 + 24), hh / (y1 - y0 + 24), 2.4);
    ox = (w - (x0 + x1) * scale) / 2; oy = (hh - (y0 + y1) * scale) / 2;
    ground = document.createElement('canvas'); ground.width = cv.width; ground.height = cv.height;
    const g = ground.getContext('2d');
    g.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
    drawGround(g, h);
  }
  const showHole = () => sim ? sim.hole : S.h;
  const myTurn = () => S && !S.over && !sim && !waitFor && !queue.length && !pause && o.isMine(S.turn);
  function say(text, small, ms) {
    if (banner) banner.remove();
    banner = mk('div', 'banner', text, fieldEl);
    if (small) mk('small', null, small, banner);
    bannerT = performance.now() + (ms || 1400);
  }
  function hud(s, hole, strokes, turn) {
    const hi = s.holes[hole], h = HOLES[hi];
    name.textContent = 'Hole ' + (hole + 1) + ' of ' + s.holes.length + ' · ' + h.n;
    sub.textContent = 'Par ' + h.par;
    who.textContent = '';
    s.active.forEach((on, i) => {
      if (!on) return;
      const e = mk('div', 'pl' + (i === turn && !s.over ? ' on' : ''), null, who);
      mk('i', null, null, e).style.background = BALLS[i];
      mk('span', null, s.active.filter(Boolean).length > 1 ? names(i) : 'Strokes ' + strokes[i], e);
      const played = s.card[i].slice(0, hole);
      mk('b', null, rel(played.reduce((a, b) => a + b, 0) - parSoFar(s, played.length)), e);
    });
  }
  function apply(s) {
    const prevHole = S ? S.h : -1;
    S = s;
    view(s.holes[s.h]);
    hud(s, s.h, s.strokes, s.turn);
    if (s.h !== prevHole && !s.over) say('Hole ' + (s.h + 1), HOLES[s.holes[s.h]].n + ' · par ' + HOLES[s.holes[s.h]].par);
    if (s.over) { msg.textContent = 'Round complete'; setTimeout(showReport, 700); return; }
    const mine = o.isMine(s.turn), n = s.strokes[s.turn] + 1;
    const many = s.active.filter(Boolean).length > 1;
    msg.textContent = mine ? (many && o.me < 0 ? names(s.turn) + ': ' : many ? 'Your turn. ' : '') + 'Stroke ' + n + ' · drag back and let go' : names(s.turn) + ' is putting (stroke ' + n + ')';
  }
  function next() {
    if (sim || waitFor || pause || !queue.length) return;
    const s = queue.shift(), sh = s.shot;
    if (S && sh && sh.n === S.n + 1) waitFor = { s, t: sh.a.t, since: performance.now() };
    else apply(s), next();
  }
  function begin() {
    const s = waitFor.s, sh = s.shot;
    waitFor = null;
    sim = createSim(S.holes[sh.h], sh.from, sh.a);
    sim.after = s; sim.p = sh.p; sim.hole = sh.h; simAcc = 0;
    offset = sh.a.t - clockNow();
    const strokes = S.strokes.slice(); strokes[sh.p]++;
    hud(S, sh.h, strokes, sh.p);
    sim.n = strokes[sh.p];
    msg.textContent = o.me === sh.p || s.active.filter(Boolean).length < 2 ? 'Rolling' : names(sh.p) + "'s putt";
    o.sfx('place');
  }
  function finish() {
    const s = sim.after, h = HOLES[S.holes[sim.hole]], p = sim.p;
    const many = s.active.filter(Boolean).length > 1;
    const label = many ? names(p) : '';
    if (sim.sunk) { sinkT = performance.now(); sinkCol = BALLS[p]; say(scoreName(sim.n, h.par), label, 1300); o.sfx(sim.n <= h.par ? 'win' : 'good'); }
    else if (sim.wet) { say('Water', 'One stroke penalty', 1200); o.sfx('bad'); }
    else if (sim.n >= LIMIT) say('Pick up', LIMIT + ' stroke limit', 1200);
    pause = performance.now() + (sim.sunk || sim.wet || sim.n >= LIMIT ? 1200 : 220);
    const hole = sim.hole, x = sim.x, y = sim.y, sunk = sim.sunk, wet = sim.wet;
    sim = null;
    // keep the finished hole on screen for a moment before the next one
    pending = { s, hole, ball: sunk || wet ? null : [x, y], p };
  }
  let pending = null;
  function frame(now) {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    if (!S) return;
    if (waitFor && (now - waitFor.since > 2200 || Math.abs(clockNow() + offset - waitFor.t) < .06 || !(HOLES[S.holes[S.h]].m || HOLES[S.holes[S.h]].sp || HOLES[S.holes[S.h]].br) && now - waitFor.since > 350)) begin();
    if (sim) {
      simAcc += dt;
      while (simAcc >= DT && !sim.done) { sim.step(); simAcc -= DT; }
      for (const e of sim.events) {
        if (e === 'wall' && now - wallT > 90) { wallT = now; o.sfx('tap'); }
        else if (e === 'bump') o.sfx('pop');
        else if (e === 'pipe') o.sfx('whoosh');
        else if (e === 'water') splash = { x: sim.x, y: sim.y, t: now };
      }
      sim.events.length = 0;
      offset = sim.t0 + sim.t - clockNow();
      if (sim.done) finish();
    }
    if (pause && now > pause) { pause = 0; if (pending) { apply(pending.s); pending = null; } next(); }
    if (banner && now > bannerT) { banner.remove(); banner = null; }
    draw(now);
  }
  function draw(now) {
    const hole = sim ? sim.hole : pending ? pending.hole : S.h;
    const hi = S.holes[hole], h = HOLES[hi];
    view(hi);
    const t = clockNow() + offset;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, cv.width, cv.height);
    c.drawImage(ground, 0, 0);
    c.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
    drawMoving(c, h, t);
    const shooter = sim ? sim.p : pending ? pending.p : S.turn;
    // everyone else's balls, then the one in play on top
    S.active.forEach((on, i) => {
      if (!on || i === shooter || S.done[i] || !S.strokes[i]) return;
      c.globalAlpha = .55; drawBall(c, S.balls[i][0], S.balls[i][1], BALLS[i], R * .85); c.globalAlpha = 1;
    });
    let bx = null, by = null;
    if (sim) { if (!(sim.done && sim.sunk)) { bx = sim.x; by = sim.y; } }
    else if (pending) { if (pending.ball) { bx = pending.ball[0]; by = pending.ball[1]; } }
    else if (!S.over && !S.done[S.turn]) { bx = S.balls[S.turn][0]; by = S.balls[S.turn][1]; }
    if (splash && now - splash.t < 700) {
      const f = (now - splash.t) / 700;
      c.strokeStyle = 'rgba(220,245,255,' + (1 - f) + ')'; c.lineWidth = 2;
      for (const k of [1, .55]) { c.beginPath(); c.arc(splash.x, splash.y, 4 + f * 22 * k, 0, 7); c.stroke(); }
    }
    drawFlag(c, h, bx != null && Math.hypot(bx - h.c[0], by - h.c[1]) < 38);
    if (sinkT && now - sinkT < 260) { const f = (now - sinkT) / 260; drawBall(c, h.c[0], h.c[1] + f * 2, sinkCol, R * (1 - f * .8)); }
    if (bx != null && !(sim && sim.wet)) drawBall(c, bx, by, BALLS[shooter], R, myTurn() && !drag);
    if (drag && myTurn() && drag.p > .04) {
      const dx = drag.dx, dy = drag.dy, L = 18 + drag.p * 120;
      const col = drag.p < .55 ? '#ffffff' : drag.p < .82 ? '#ffd76a' : '#ff7a62';
      c.fillStyle = col;
      if (o.guide !== false) for (let d = 14; d < L; d += 10) { c.beginPath(); c.arc(bx + dx * d, by + dy * d, 2.6 - d / L, 0, 7); c.fill(); }
      c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(bx - dx * 9, by - dy * 9); c.lineTo(bx - dx * (9 + drag.p * 46), by - dy * (9 + drag.p * 46)); c.stroke();
      msg.textContent = 'Power ' + Math.round(drag.p * 100) + '%';
    }
  }
  cv.addEventListener('pointerdown', e => {
    if (!myTurn()) return;
    e.preventDefault();
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, p: 0, dx: 0, dy: -1 };
    try { cv.setPointerCapture(e.pointerId); } catch (x) {}
  });
  cv.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = drag.x - e.clientX, dy = drag.y - e.clientY, l = Math.hypot(dx, dy);
    if (l > 0) { drag.dx = dx / l; drag.dy = dy / l; }
    drag.p = Math.max(0, Math.min(1, (l - 8) / Math.min(190, cv.clientHeight * .34)));
  });
  cv.addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (!myTurn()) return;
    if (d.p < .04) { apply(S); return; }
    o.send({ dx: d.dx, dy: d.dy, p: d.p, t: Math.round((clockNow() + offset) * 1000) / 1000 });
  });
  cv.addEventListener('pointercancel', () => { drag = null; });

  function scoreTable(parent) {
    const t = mk('table', null, null, parent);
    const head = mk('tr', null, null, t);
    mk('th', null, 'Hole', head); mk('th', null, 'Par', head);
    S.active.forEach((on, i) => { if (on) mk('th', null, names(i), head).style.color = BALLS[i]; });
    S.holes.forEach((hi, k) => {
      const tr = mk('tr', null, null, t);
      mk('td', null, String(k + 1), tr); mk('td', null, String(HOLES[hi].par), tr);
      S.active.forEach((on, i) => { if (on) mk('td', null, S.card[i][k] != null ? String(S.card[i][k]) : '·', tr); });
    });
    const tr = mk('tr', null, null, t);
    mk('th', null, 'Total', tr); mk('th', null, String(parSoFar(S, S.holes.length)), tr);
    S.active.forEach((on, i) => { if (on) mk('th', null, String(total(S, i)), tr); });
  }
  cardBtn.addEventListener('click', () => {
    if (sheet) { sheet.remove(); sheet = null; return; }
    sheet = mk('div', 'sheet2', null, root);
    scoreTable(mk('div', null, null, sheet));
    sheet.addEventListener('click', () => { sheet.remove(); sheet = null; });
  });
  function showReport() {
    if (report || dead) return;
    const players = S.active.map((on, i) => on ? i : -1).filter(i => i >= 0);
    const focus = o.me >= 0 && S.active[o.me] ? o.me : players.reduce((a, b) => total(S, b) < total(S, a) ? b : a);
    const par = parSoFar(S, S.holes.length);
    const series = players.map(i => {
      let run = 0;
      return { name: names(i), color: BALLS[i], data: [0].concat(S.card[i].map((v, k) => (run += v - HOLES[S.holes[k]].par))) };
    });
    const under = S.card[focus].filter((v, k) => v < HOLES[S.holes[k]].par).length;
    const r = G.result(S);
    const title = players.length === 1 ? rel(total(S, focus) - par) + ' for the round' : r.draw ? 'Tied round' : o.me >= 0 ? (r.winner === o.me ? 'You win' : names(r.winner) + ' wins') : names(r.winner) + ' wins';
    report = Arcade.ui.report(host, {
      title, sub: players.length === 1 ? total(S, focus) + ' strokes on a par ' + par : r.text, xLabel: 'Holes', yLabel: 'Strokes over par (lower is better)',
      series,
      stats: [[players.length > 1 ? names(focus) + ' strokes' : 'Strokes', total(S, focus)], ['To par', rel(total(S, focus) - par)], ['Holes in one', S.aces[focus]], ['Under par holes', under], ['Water balls', S.wets[focus]], o.extraStats && o.extraStats(S).length ? o.extraStats(S)[0] : ['Holes played', S.holes.length]],
      buttons: o.buttons ? o.buttons(() => report.close()) : [{ label: 'Continue', primary: true, onClick: () => { report.close(); root.style.zIndex = ''; } }]
    });
  }
  layout();
  const ro = new ResizeObserver(() => { if (!dead) layout(); });
  ro.observe(fieldEl);
  raf = requestAnimationFrame(frame);
  const vis = () => { if (!document.hidden && queue.length > 1) { sim = null; waitFor = null; pending = null; pause = 0; const s = queue.pop(); queue = []; apply(s); } };
  document.addEventListener('visibilitychange', vis);
  return {
    push(s) { if (s.over && !report) root.style.zIndex = 6; if (!S) apply(s); else { queue.push(s); next(); } },
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', vis); if (report) report.close(); root.remove(); }
  };
}

function mount(host, ctx) {
  const v = createView(host, { me: ctx.me, isMine: p => ctx.isMine(p), name: i => ctx.name(i), sfx: ctx.sfx, send: a => ctx.send(a), guide: (ctx.opts || {}).guide });
  ctx.onState(s => v.push(JSON.parse(JSON.stringify(s))));
  return v;
}

// solo: pick a course, play it, keep the best score
function campaign(host, ctx) {
  let view = null, menu = null, wrap = null;
  const clear = () => { if (view) { view.destroy(); view = null; } if (wrap) { wrap.remove(); wrap = null; } };
  function showMenu() {
    clear();
    wrap = mk('div', 'g-mini-golf', null, host);
    menu = mk('div', 'menu', null, wrap);
    mk('h3', null, 'Pick a course', menu);
    const best = ctx.save.get('best', {});
    const about = { c1: 'Walls, bumpers and banks', c2: 'Water and a drain pipe', c3: 'Slopes and sand', c4: 'Doors, windmills and a ferry', all: 'The whole park in order', rand: 'Nine holes picked at random' };
    for (const k of Object.keys(COURSES)) {
      const b = mk('button', 'course', null, menu), d = mk('div', null, null, b);
      mk('b', null, COURSES[k].name, d); mk('span', null, about[k], d);
      if (best[k] != null) mk('em', null, 'Best ' + rel(best[k]), b);
      b.addEventListener('click', () => { ctx.sfx('tap'); play(k); });
    }
  }
  function play(course) {
    clear();
    let state = G.init([{ name: 'You' }], { course });
    let record = null;
    const clone = () => JSON.parse(JSON.stringify(state));
    view = createView(host, {
      me: 0, isMine: () => true, name: () => 'You', sfx: ctx.sfx, leave: showMenu,
      send: a => {
        const n = G.action(state, 0, a);
        if (!n) return;
        state = n;
        if (state.over && course !== 'rand') {
          const best = ctx.save.get('best', {}), score = total(state, 0) - parSoFar(state, state.holes.length);
          if (best[course] == null || score < best[course]) { best[course] = score; ctx.save.set('best', best); }
          record = best[course];
        }
        view.push(clone());
      },
      extraStats: () => record != null ? [['Course best', rel(record)]] : [],
      buttons: () => [{ label: 'Play again', primary: true, onClick: () => play(course) }, { label: 'Courses', onClick: showMenu }]
    });
    view.push(clone());
  }
  showMenu();
  return { destroy: clear };
}

function cover() {
  let o = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="mgsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd0f5"/><stop offset="1" stop-color="#d9f1ff"/></linearGradient>' +
    '<linearGradient id="mgturf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4fae58"/><stop offset="1" stop-color="#24743a"/></linearGradient>' +
    '<radialGradient id="mgball" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".7" stop-color="#e4e6ea"/><stop offset="1" stop-color="#9aa0ac"/></radialGradient></defs>';
  o += '<rect width="512" height="512" fill="url(#mgsky)"/><path d="M0 220C90 160 190 190 260 210S420 160 512 190V512H0z" fill="#3d8f4c"/>';
  o += '<path d="M168 214L344 214L492 512H20z" fill="url(#mgturf)"/><path d="M168 214L20 512" stroke="#c08a52" stroke-width="18"/><path d="M344 214L492 512" stroke="#c08a52" stroke-width="18"/>';
  o += '<path d="M158 280L354 280L368 308L144 308z M110 378L402 378L426 426L86 426z" fill="#fff" opacity=".07"/>';
  // windmill
  o += '<path d="M118 240l20-134h58l20 134z" fill="#f1e6cd"/><path d="M130 108l37-46 37 46z" fill="#b9402f"/><rect x="150" y="196" width="34" height="44" rx="16" fill="#5b3a22"/>';
  for (const a of [18, 108, 198, 288]) o += '<g transform="rotate(' + a + ' 167 124)"><rect x="163" y="30" width="8" height="94" fill="#7a4a24"/><rect x="171" y="32" width="28" height="66" rx="3" fill="#e85c48"/></g>';
  o += '<circle cx="167" cy="124" r="13" fill="#d7dbe2"/>';
  o += '<ellipse cx="322" cy="296" rx="30" ry="11" fill="#0b130d"/><path d="M322 296V128" stroke="#f4f1e6" stroke-width="7"/><path d="M325 130l84 26-84 28z" fill="#e0392f"/>';
  o += '<ellipse cx="270" cy="452" rx="52" ry="14" fill="#000" opacity=".3"/><circle cx="256" cy="414" r="46" fill="url(#mgball)"/>';
  for (let i = 0; i < 14; i++) o += '<circle cx="' + (234 + (i % 4) * 15 + (i / 4 | 0) % 2 * 7) + '" cy="' + (396 + (i / 4 | 0) * 13) + '" r="3.4" fill="#b9bfc9" opacity=".6"/>';
  return o + '</svg>';
}

const G = {
  id: 'mini-golf', title: 'Mini Golf', tagline: '36 holes. Fewest strokes wins.',
  how: 'Drag back from anywhere and let go to putt. Water costs a stroke, sand slows you, arrows are slopes, and the moving parts keep moving, so time your shot. Fewest strokes wins.',
  colors: ['#16a34a', '#064e3b'], kind: 'turn', cat: 'party', players: { min: 2, max: 4 }, modes: ['ai', 'local', 'party'], pace: 600,
  campaignLabel: 'solo', campaignOptions: false,
  options: [
    { id: 'course', label: 'Course', type: 'select', choices: Object.keys(COURSES).map(v => ({ v, label: COURSES[v].name })), default: 'c1' },
    { id: 'holes', label: 'Holes', hint: 'Play fewer holes for a quicker game.', type: 'select', choices: [{ v: 3, label: '3' }, { v: 6, label: '6' }, { v: 0, label: 'All' }], default: 0 },
    { id: 'guide', label: 'Aim dots', hint: 'Dots that show your direction while you drag.', type: 'toggle', default: true },
    { id: 'bots', label: 'Computer players', hint: 'Only when playing vs computer.', type: 'select', choices: [{ v: 1, label: '1' }, { v: 2, label: '2' }, { v: 3, label: '3' }], default: 1 }
  ],
  cover, mount, campaign,
  holes: HOLES, sim: createSim, think,
  init(players, opts) {
    const key = COURSES[opts && opts.course] ? opts.course : 'c1', cr = COURSES[key];
    let holes = Array.from({ length: cr.n }, (_, i) => cr.from + i);
    if (key === 'rand') {
      const pool = HOLES.map((_, i) => i);
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; const x = pool[i]; pool[i] = pool[j]; pool[j] = x; }
      holes = pool.slice(0, 9).sort((a, b) => a - b);
    }
    const nh = +(opts && opts.holes) || 0;
    if (nh > 0 && nh < holes.length) holes = holes.slice(0, nh);
    const bots = +(opts && opts.bots) || 1;
    const list = players.slice(0, 4);
    // "vs computer" always fills four seats; sit the extra bots out
    const active = list.map(p => !(p.bot && /^b[1-3]$/.test(String(p.id)) && +String(p.id).slice(1) > bots));
    const s = { holes, h: 0, turn: 0, active, balls: [], strokes: [], done: [], card: list.map(() => []), aces: list.map(() => 0), wets: list.map(() => 0), n: 0, shot: null, until: 0, over: false,
      nm: list.map(p => String(p.name || 'Player')) };
    startHole(s);
    return s;
  },
  action(s, p, a) {
    if (!a || s.over || p !== s.turn || s.done[p]) return null;
    const num = v => typeof v === 'number' && isFinite(v);
    if (!num(a.dx) || !num(a.dy) || !num(a.p) || !num(a.t) || (!a.dx && !a.dy)) return null;
    const act = { dx: a.dx, dy: a.dy, p: Math.max(.03, Math.min(1, a.p)), t: a.t };
    const hole = s.h, hi = s.holes[hole], from = s.balls[p].slice();
    const sim = createSim(hi, from, act).run();
    s.strokes[p]++;
    s.n++;
    if (sim.sunk) { s.done[p] = true; if (s.strokes[p] === 1) s.aces[p]++; }
    else if (sim.wet) { s.strokes[p]++; s.wets[p]++; }
    else s.balls[p] = [sim.x, sim.y];
    if (!s.done[p] && s.strokes[p] >= LIMIT) { s.done[p] = true; s.strokes[p] = LIMIT; }
    s.shot = { n: s.n, p, h: hole, from, a: act };
    s.until = Date.now() + sim.t * 1000 + (sim.sunk || sim.wet || s.done[p] ? 2100 : 800);
    advance(s);
    return s;
  },
  ai(s, p, diff, ms) {
    if (s.over || p !== s.turn || Date.now() < s.until) return null;
    return think(s, p, diff == null ? 3 : diff, clockNow() + .7, ms);
  },
  result(s) {
    if (!s.over) return null;
    const ids = s.active.map((on, i) => on ? i : -1).filter(i => i >= 0);
    const low = Math.min(...ids.map(i => total(s, i)));
    const winners = ids.filter(i => total(s, i) === low);
    if (winners.length > 1) return { winner: null, draw: true, text: winners.map(i => s.nm[i]).join(' and ') + ' tie at ' + low + ' strokes' };
    return { winner: winners[0], draw: false, text: s.nm[winners[0]] + ' wins with ' + low + ' strokes' };
  }
};
Arcade.register(G);
})();
