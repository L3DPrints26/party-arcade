(function () {
'use strict';
// Bottle Flip: tap to flip a water bottle across the furniture without hitting the floor.
// Physics and level layouts are pure (testable in Node); drawing is a small hand-written WebGL renderer.

/* ================= physics ================= */
// Arcs are in furniture units: a flat single jump goes about 3 units in 0.72 s.
const R = { g: 26, J1: 9.35, J2: 9.12, B: 11.8, VX: 4.12, WMAX: 15, EDGE: .24, DT: 1 / 240, IN: .3, CM: .42, MID: .6, I: .15, SLU: .045, SLV: .06, LIFT: .1 };
const PI = Math.PI, TAU = PI * 2, LEVELS = 40, PER = 8;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrap = a => a - TAU * Math.round(a / TAU);
// outline of the bottle around its resting centre of mass (low, because of the water): [across, along]
const HULL = [[-.27, -.42], [.27, -.42], [.29, -.3], [.29, .1], [.29, .38], [.11, .78], [-.11, .78], [-.29, .38], [-.29, .1], [-.29, -.3]];

// A rigid body with water in it. (cx, cy) is the centre of mass, ang is clockwise from upright, w is clockwise spin.
// (su, sv) is how far the sloshing water has dragged the centre of mass inside the bottle.
// x and y are what the camera and renderer use (the bottle's base when it stands).
function place(s) {
  const c = Math.cos(s.ang), n = Math.sin(s.ang), d = R.MID - R.CM - s.sv;
  s.x = s.cx - s.su * c + d * n; s.y = s.cy + s.su * n + d * c - R.MID; return s;
}
function restState(plats, i, x) {
  return place({ cx: x, cy: plats[i].top + R.CM, vx: 0, vy: 0, ang: 0, w: 0, su: 0, sv: 0, suv: 0, svv: 0, aim: null, base: plats[i].top, lift: 0, air: false, ground: 0, still: 0, touch: 0, jumps: 0, plat: i, bounced: -1, dead: false, bonked: false, done: false, impact: 0 });
}
const grounded = s => !s.air || s.ground > 0;
function lowest(s) {
  const c = Math.cos(s.ang), n = Math.sin(s.ang);
  let y = 1e9;
  for (const h of HULL) y = Math.min(y, s.cy - (h[0] - s.su) * n + (h[1] - s.sv) * c);
  return y;
}
// Launch spin is chosen so the bottle comes round to upright by the time it is back at take-off height.
function launch(s, vy) {
  const h = Math.max(0, s.cy - s.base - R.CM), t = (vy + Math.sqrt(vy * vy + 2 * R.g * h)) / R.g;
  s.aim = TAU * Math.ceil((s.ang + 2.8) / TAU);
  s.w = clamp((s.aim - s.ang) / (t * .84), 5, R.WMAX);
  s.vy = vy; s.vx = R.VX; s.air = true; s.ground = 0; s.still = 0; s.touch = 0; s.bonked = false;
}
function jump(s) {
  if (s.dead || s.done) return false;
  if (grounded(s)) { s.jumps = 1; s.bounced = -1; s.base = lowest(s); s.lift = R.LIFT; s.cy += .04; launch(s, R.J1); }
  else if (s.jumps < 2) { s.jumps = 2; s.lift = 0; launch(s, R.J2); }
  else return false;
  place(s); return true;
}
// one fixed step. Returns null, 'hit', 'bonk', 'bounce', 'floor', or 'land' / 'goal' once it has come to rest.
function step(s, plats) {
  if (!s.air) return null;
  const dt = R.DT, touching = s.ground > 0;
  let ca = Math.cos(s.ang), sa = Math.sin(s.ang);
  // water: runs to the low side when resting on something, floats back to centre in free fall
  s.suv += (((touching ? R.SLU * sa : 0) - s.su) * 130 - s.suv * 10) * dt;
  s.svv += (((touching ? R.SLV * (1 - ca) : 0) - s.sv) * 130 - s.svv * 10) * dt;
  const du = s.suv * dt, dv = s.svv * dt;
  const ox = s.cx, oy = s.cy, ou = s.su, ov = s.sv, oc = ca, on = sa; // last pose, to tell a top hit from a side hit
  s.su += du; s.sv += dv;
  if (touching) { s.cx += du * ca + dv * sa; s.cy += -du * sa + dv * ca; } // the shell stays put, the weight moves
  s.vy -= R.g * dt; s.cx += s.vx * dt; s.cy += s.vy * dt; s.ang += s.w * dt;
  s.ground = Math.max(0, s.ground - dt); s.lift = Math.max(0, s.lift - dt);
  // as the flip comes round on the way down the water spreads out and soaks up the spin
  if (s.aim != null && !s.dead && s.vy < 0) { const err = s.aim - s.ang; if (Math.abs(err) < 1.1) s.w += (err * 130 - s.w * 18) * dt; }
  ca = Math.cos(s.ang); sa = Math.sin(s.ang);
  const C = [];
  let floor = false, wall = false;
  const add = (px, py, nx, ny, depth, i) => C.push({ rx: px - s.cx, ry: py - s.cy, nx, ny, depth, i, jn: 0, jt: 0, out: 0 });
  // just after take-off the surface it left cannot snag the turning bottle
  const leaving = p => s.lift > 0 && Math.abs(p.top - s.base) < .08;
  const from = Math.max(0, s.plat - 1);
  for (let k = 0; k < HULL.length; k++) {
    const u = HULL[k][0] - s.su, v = HULL[k][1] - s.sv, px = s.cx + u * ca + v * sa, py = s.cy - u * sa + v * ca;
    if (py <= 0) { floor = true; add(px, py, 0, 1, -py, -1); continue; }
    for (let i = from; i < plats.length; i++) {
      const p = plats[i], x0 = p.x0 - R.EDGE, x1 = p.x1 + R.EDGE;
      if (x0 > s.cx + 1.2) break;
      if (px < x0 || px > x1 || py > p.top || (p.k === 'shelf' && py < p.top - .3)) continue;
      const a = HULL[k][0] - ou, b = HULL[k][1] - ov, o = [ox + a * oc + b * on, oy - a * on + b * oc];
      if (o[1] >= p.top - .02 || p.top - py < .1) { if (!leaving(p)) add(px, py, 0, 1, p.top - py, i); }
      else if (o[0] <= x0 + .02) { add(px, py, -1, 0, px - x0, i); wall = true; }
      else if (o[0] >= x1 - .02) add(px, py, 1, 0, x1 - px, i);
      else add(px, py, 0, 1, p.top - py, i);
    }
  }
  // furniture corners poking into the side or base, so it can teeter on an edge and fall off
  for (let i = from; i < plats.length; i++) {
    const p = plats[i];
    if (p.x0 > s.cx + 1.6) break;
    if (leaving(p) || s.cy - p.top > .6) continue;
    for (let e = 0; e < 2; e++) {
      const qx = e ? p.x1 + R.EDGE : p.x0 - R.EDGE, rx = qx - s.cx, ry = p.top - s.cy;
      const u = rx * ca - ry * sa + s.su, v = rx * sa + ry * ca + s.sv;
      if (Math.abs(u) >= .28 || v <= -.42 || v >= .4) continue;
      const side = .28 - Math.abs(u), lo = v + .42, hi = .4 - v;
      let nu = 0, nv = 0, depth;
      if (side < lo && side < hi) { nu = u > 0 ? -1 : 1; depth = side; } else if (lo < hi) { nv = 1; depth = lo; } else { nv = -1; depth = hi; }
      add(qx, p.top, nu * ca + nv * sa, -nu * sa + nv * ca, depth, i);
    }
  }
  let hit = 0, bounce = -1;
  // landing flat: both corners of the base touch together, not one a sliver before the other
  if (!touching && C.length) for (const i of new Set(C.filter(c => c.ny > .9 && c.i >= 0).map(c => c.i))) {
    for (let k = 0; k < HULL.length; k++) {
      const u = HULL[k][0] - s.su, v = HULL[k][1] - s.sv, px = s.cx + u * ca + v * sa, py = s.cy - u * sa + v * ca, p = plats[i];
      if (py > p.top && py < p.top + .035 && px >= p.x0 - R.EDGE && px <= p.x1 + R.EDGE) add(px, py, 0, 1, 0, i);
    }
  }
  if (C.length) {
    const soft = C.some(c => c.i >= 0 && plats[c.i].bounce), tilt = Math.abs(wrap(s.ang)), upright = tilt < .85;
    for (const c of C) {
      const vn = (s.vx + s.w * c.ry) * c.nx + (s.vy - s.w * c.rx) * c.ny;
      if (-vn > hit) hit = -vn;
      if (c.i >= 0 && c.ny > .7) {
        s.plat = c.i;
        if (plats[c.i].bounce && !s.dead && s.bounced !== c.i && vn < -3) bounce = c.i;
        if (plats[c.i].k === 'goal' && !s.dead) s.done = true;
      }
      if (vn < -2) c.out = -vn * (soft ? (upright ? .16 : .34) : (upright ? .04 : .22));
    }
    // first touch of a flight: the water slams down and eats most of the motion, more so on its base
    const slam = !touching && hit > 1.5 && C.some(c => c.ny > .7);
    if (slam) { s.suv += clamp(s.vx * .12, -.5, .5); s.svv -= .35; s.w *= upright ? .3 : .6; s.vx *= upright ? .25 : .7; }
    const mu = soft ? .95 : tilt > 1 ? .38 : .6;
    for (let it = 0; it < 8; it++) for (const c of C) {
      const rn = c.rx * c.ny - c.ry * c.nx;
      const vn = (s.vx + s.w * c.ry) * c.nx + (s.vy - s.w * c.rx) * c.ny;
      const jn = Math.max(0, c.jn + (c.out - vn) / (1 + rn * rn / R.I)), a = jn - c.jn;
      c.jn = jn; s.vx += a * c.nx; s.vy += a * c.ny; s.w -= rn * a / R.I;
      const tx = -c.ny, ty = c.nx, rt = c.rx * ty - c.ry * tx;
      const vt = (s.vx + s.w * c.ry) * tx + (s.vy - s.w * c.rx) * ty;
      const jt = clamp(c.jt - vt / (1 + rt * rt / R.I), -mu * c.jn, mu * c.jn), b = jt - c.jt;
      c.jt = jt; s.vx += b * tx; s.vy += b * ty; s.w -= rt * b / R.I;
    }
    if (slam) { s.w *= upright ? .3 : .75; if (upright) { s.vx *= .4; s.w += 4.2 * Math.max(0, 1 - tilt / .5); } }
    let dx = 0, dy = 0;
    for (const c of C) {
      const d = Math.max(0, c.depth - .003) * .3;
      if (Math.abs(c.nx * d) > Math.abs(dx)) dx = c.nx * d;
      if (Math.abs(c.ny * d) > Math.abs(dy)) dy = c.ny * d;
    }
    s.cx += dx; s.cy += dy;
    s.ground = .09; s.touch += dt; s.w *= 1 - 3.2 * dt; s.vx *= 1 - (soft ? 4 : 1) * dt;
    if (hit > 1.5) s.aim = null;
  }
  if (floor && !s.dead) { s.dead = true; s.ground = 0; s.aim = null; place(s); return 'floor'; }
  if (bounce >= 0) {
    s.bounced = bounce; s.plat = bounce; s.jumps = 1; s.base = plats[bounce].top; s.lift = R.LIFT;
    launch(s, R.B); s.impact = hit; place(s); return 'bounce';
  }
  const slow = s.ground > 0 && Math.abs(s.vx) < .2 && Math.abs(s.vy) < .4 && Math.abs(s.w) < .3;
  s.still = slow ? s.still + dt : 0;
  place(s);
  if (s.still > .16 || s.touch > 2.5) {
    s.air = false; s.vx = s.vy = s.w = s.suv = s.svv = 0; s.jumps = 0; s.aim = null; s.bonked = false;
    if (s.dead) return null;
    return plats[s.plat] && plats[s.plat].k === 'goal' ? 'goal' : 'land';
  }
  if (wall && hit > 1.5 && !s.bonked) { s.bonked = true; s.impact = hit; return 'bonk'; }
  if (hit > 2) { s.impact = hit; return 'hit'; }
  return null;
}

/* ---- move search (used by the generator and the tests) ---- */
const K0 = 3, K1 = 66, SUB = Math.round(1 / 60 / R.DT); // second tap measured in 1/60 s after the move starts
function simMove(plats, start, k) {
  const s = Object.assign({}, start);
  if (!s.air) jump(s);
  const tapAt = k == null ? -1 : k * SUB;
  for (let n = 0; n < 1200; n++) {
    if (n === tapAt) jump(s);
    const e = step(s, plats);
    if (e && e !== 'hit' && e !== 'bonk') return { e, plat: s.plat, x: s.x, y: s.y, ang: s.ang, n };
  }
  return { e: 'floor', plat: -1, x: s.x, y: 0, ang: s.ang, n: 1200 };
}
const good = (r, start) => (r.e === 'land' || r.e === 'goal' || r.e === 'bounce') && (r.plat > start.plat || (r.plat === start.plat && r.x > start.x + .4));
// All usable windows from a state: [{k0,k1,plat}] plus whether a single jump works.
function movesFrom(plats, start) {
  const one = simMove(plats, start, null), wins = [];
  let w = null;
  for (let k = K0; k <= K1; k++) {
    const r = simMove(plats, start, k), ok = good(r, start) && r.n > k * SUB;
    if (ok && w && w.plat === r.plat) w.k1 = k;
    else { w = ok ? { k0: k, k1: k, plat: r.plat } : null; if (w) wins.push(w); }
  }
  return { one: good(one, start) ? one : null, wins };
}
function hasMove(plats, start, minWin) {
  if (good(simMove(plats, start, null), start)) return true;
  let run = 0;
  for (let k = K0; k <= K1; k++) {
    const r = simMove(plats, start, k);
    if (good(r, start) && r.n > k * SUB) { if (++run >= minWin) return true; } else run = 0;
  }
  return false;
}
// Best move: {k: frame of the second tap or null}, or null when nothing works.
function plan(plats, start) {
  const m = movesFrom(plats, start), width = w => w.k1 - w.k0 + 1;
  const best = list => list.sort((a, b) => width(b) - width(a))[0];
  const fwd = best(m.wins.filter(w => w.plat > start.plat));
  if (m.one && (m.one.plat > start.plat || !fwd || width(fwd) < 5)) return { k: null, win: 99 };
  const w = fwd || best(m.wins);
  return w ? { k: (w.k0 + w.k1) >> 1, win: width(w), k0: w.k0, k1: w.k1 } : (m.one ? { k: null, win: 99 } : null);
}
const bounceState = (plats, i, x) => { const s = restState(plats, i, x); s.jumps = 1; s.cy += .04; s.lift = R.LIFT; s.bounced = i; launch(s, R.B); return place(s); };
// Every spot you can stand on plats[i] must have a way forward.
function checkPlatform(plats, i, minWin, dx) {
  const p = plats[i], a = p.x0 + R.IN, b = p.x1 - R.IN, n = Math.max(1, Math.ceil((b - a) / (dx || .2)));
  for (let j = 0; j <= n; j++) {
    const x = a + (b - a) * j / n;
    if (!hasMove(plats, restState(plats, i, x), minWin)) return false;
    if (p.bounce && !hasMove(plats, bounceState(plats, i, x), Math.min(minWin, 5))) return false;
  }
  return true;
}

/* ================= levels ================= */
function rng32(seed) { let a = (seed >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const WORLDS = ['Living Room', 'Kitchen', 'Bedroom', 'Study', 'Playroom'];
// Hand-built levels, 8 per room. "Name|start top|kind gap width top|...|goal gap top". Sofas and beds bounce.
const MAPS = [
  'First Flips|table 1.5|table 0.6 2.8 1.7|table 0.6 2.8 1.3|table 0.8 2.6 1.5|table 0.8 2.6 1.7|goal 1.1 1.3',
  'Soft Landing|table 1.5|tvstand 0.7 2.6 0.8|sofa 0.7 3 1.0|table 0.7 2.6 1.5|sofa 0.8 3 1.0|table 0.7 2.6 1.5|goal 1.1 1.7',
  'Step Up|table 1.4|tvstand 0.85 2.4 1.0|chair 1.37 2.08 1.3|table 1.05 2.2 1.9|cabinet 1.5 1.9 2.4|table 1.05 2.2 1.7|chair 1.37 1.88 1.3|goal 1.8 1',
  'Stretch|table 1.5|table 1 2.4 1.7|table 1 2.4 1.3|table 1.4 2.4 1.5|table 1.8 2.4 1.5|table 2.2 2.6 1.5|goal 1.55 1.5',
  'Wall Shelves|table 1.6|shelf 0.85 2.4 2.2|shelf 1.2 2.2 2.4|shelf 1.4 2 2.6|shelf 1.4 2 2.8|shelf 1.05 2.2 2.1|goal 1.1 1.4',
  'The Way Down|table 1.8|cabinet 1.4 1.85 2.6|shelf 1.4 1.85 1.9|table 1.4 2 2|chair 1.4 1.85 1.3|tvstand 1.95 2.2 1|goal 1.1 1.1',
  'Cushion Run|table 1.5|sofa 0.8 2.8 1.0|sofa 1.2 2.8 1.0|sofa 1.4 2.6 1.0|sofa 1.6 2.6 1.0|goal 1.55 1.4',
  'Movie Night|table 1.5|tvstand 1.05 2.2 1.1|sofa 0.9 2.8 1.0|shelf 1.42 1.83 2.4|table 1.25 2 1.5|books 1.42 1.83 1.9|sofa 1.1 2.6 1.0|tvstand 1.25 2 1.1|goal 1.1 1.8',
  'Countertop|counter 1.9|counter 0.9 3 1.9|counter 1.1 2.4 1.9|counter 1.45 2 1.9|counter 1.5 2 1.9|counter 1.43 2.02 1.9|goal 1.2 1.9',
  'Bar Stools|counter 1.9|stool 1.55 1.7 1.2|stool 1.55 1.7 1.6|stool 1.55 1.9 1.6|counter 1.25 2 1.9|stool 1.55 1.7 1.2|stool 1.55 1.7 1.6|goal 1.1 1.6',
  'Laundry Day|table 1.5|washer 1.45 1.8 1.7|table 1.35 1.9 1.3|washer 1.45 1.8 1.7|table 1.45 1.8 1.3|washer 1.45 1.8 1.7|chair 1.45 1.8 0.9|washer 1.45 1.8 1.7|goal 1.1 1.3',
  'Pantry Climb|table 1.3|chair 1.46 1.79 1.4|table 1.45 1.8 1.6|counter 1.45 1.8 2.0|shelf 1.6 1.8 2.5|cabinet 1.61 1.79 3|shelf 1.46 1.79 2.2|counter 1.45 1.8 1.5|goal 1.2 1.6',
  'Dinner Table|table 1.5|chair 1.47 1.78 1.1|table 0.8 2.6 1.6|chair 1.47 1.78 0.9|chair 1.47 1.78 1.1|table 1 2.6 1.6|chair 1.47 1.78 0.9|goal 1.1 1.6',
  'High and Low|counter 1.9|shelf 1.48 1.77 2.8|chair 1.48 1.77 1.1|shelf 1.48 1.77 2.4|stool 1.55 1.7 1.4|cabinet 1.48 1.77 2.6|chair 1.48 1.77 1.1|goal 1.3 1.9',
  'Tip Toe|counter 1.9|stool 1.7 1.7 2|stool 1.55 1.7 1.6|stool 1.55 1.7 1.2|stool 1.55 1.7 1.6|stool 1.55 1.7 1.8|counter 1.49 1.76 1.9|goal 1.2 1.5',
  'Rush Order|counter 1.9|counter 1.75 1.75 1.9|stool 1.55 1.7 1.5|shelf 1.5 1.75 2.5|washer 1.5 1.75 1.7|chair 1.5 1.75 1|cabinet 1.5 1.75 2.5|counter 1.7 1.75 1.7|stool 1.55 1.7 1.3|goal 1.2 1.7',
  'Big Bed|table 1.5|bed 0.8 3.4 .9|table 1.4 2 1.6|bed 1 3.2 .9|shelf 1.25 2 2.4|bed 1 3 .9|goal 1.5 1.8',
  'Trampoline|table 1.4|bed 0.9 2.8 .9|shelf 1.8 2 2.8|bed 1.2 2.8 .9|cabinet 1.8 1.9 2.8|bed 1.2 2.8 .9|shelf 1.8 1.8 3.0|goal 1.4 1.8',
  'Bunk Hop|table 1.5|bed 1 2.8 1.0|bed 1.4 2.8 1.0|bed 1.8 2.6 1.0|bed 2 2.6 1.0|goal 1.8 1.4',
  'Toy Steps|table 1.2|toybox 2.44 1.71 0.9|toybox 1.54 1.71 1.3|books 1.54 1.71 1.7|books 1.54 1.71 2.1|books 1.54 1.71 2.4|bed 1.3 2.8 .9|toybox 1.54 1.71 1.2|goal 1.1 1.5',
  'Pillow Hop|table 1.5|bed 1 2.6 .9|chair 1.56 1.69 1.2|bed 1.1 2.6 .9|chair 1.56 1.69 1.2|bed 1.1 2.6 .9|chair 1.7 1.69 1.2|goal 1.2 1.4',
  'Over the Gap|table 1.8|table 2.2 1.9 1.8|bed 1.5 2.6 .9|table 2 1.8 1.6|bed 1.6 2.6 .9|shelf 2 1.88 2.4|table 2.2 1.8 1.5|goal 1.8 1.5',
  'Night Light|table 1.5|books 1.58 1.67 1.8|shelf 1.58 1.67 2.4|bed 1.4 2.6 .9|books 1.7 1.67 2.2|cabinet 1.58 1.67 2.7|bed 1.5 2.6 .9|chair 1.6 1.67 1.2|goal 1.3 2.0',
  'Sleepover|table 1.5|bed 1.2 2.6 .9|bed 1.7 2.6 .9|shelf 1.8 1.86 2.7|toybox 1.59 1.66 1.2|books 1.59 1.66 1.8|bed 1.5 2.6 .9|cabinet 1.95 1.66 2.6|bed 1.5 2.6 .9|goal 1.6 1.6',
  'Book Stacks|table 1.5|books 1.6 1.65 1.5|books 1.6 1.65 1.8|books 1.6 1.65 2.1|books 1.6 1.65 1.7|books 1.6 1.65 1.3|books 1.6 1.65 1.8|goal 1.8 1.5',
  'Grand Piano|table 1.5|chair 1.61 1.64 0.8|piano 1 2.6 2.0|stool 1.61 1.64 1.2|piano 1.1 2.4 2.0|books 1.61 1.64 1.3|piano 1.2 2.2 2.0|goal 1.4 1.2',
  'Reading Nook|table 1.5|sofa 1.2 2.4 1.0|books 1.62 1.63 2.0|shelf 1.62 1.63 2.6|sofa 1.5 2.4 1.0|books 1.8 1.63 2.2|stool 1.62 1.63 1.4|sofa 1.4 2.4 1.0|goal 1.7 1.8',
  'Library Ladder|table 1.4|books 1.63 1.62 1.7|shelf 1.63 1.62 2.2|shelf 1.63 1.62 2.7|cabinet 1.63 1.62 3.1|shelf 1.63 1.62 2.4|shelf 1.63 1.62 1.7|books 1.63 1.62 1.3|goal 1.7 1',
  'Pencil Thin|table 1.5|books 1.64 1.61 1.6|books 1.64 1.61 1.6|books 1.64 1.61 1.6|books 1.64 1.61 1.6|books 1.8 1.61 1.6|books 1.64 1.61 1.6|goal 1.4 1.6',
  'Skyline|table 1.5|books 1.65 1.6 2|stool 1.65 1.6 1.2|cabinet 1.65 1.6 2.6|books 1.65 1.6 1.4|shelf 1.65 1.6 2.4|stool 1.65 1.6 1.4|cabinet 1.65 1.6 2.5|books 1.65 1.6 1.8|goal 1.3 2.2',
  'Recital|piano 2.0|piano 2.3 1.9 2.0|stool 1.7 1.59 1.3|books 1.66 1.59 1.7|piano 1.45 1.8 2.0|shelf 1.8 1.59 2.8|chair 1.8 1.59 1.2|piano 1.45 1.8 2.0|goal 2 1.6',
  'Final Exam|table 1.5|books 1.67 1.58 1.8|shelf 1.67 1.58 2.5|books 1.8 1.58 1.7|sofa 1.5 2.2 1.0|cabinet 1.8 1.78 2.7|stool 1.7 1.58 1.8|books 2.6 1.58 1.5|piano 1.45 1.8 2.0|books 2.5 1.58 1.7|goal 1.6 1.5',
  'Toy Box|table 1.5|toybox 1.65 1.6 1.1|toybox 1.68 1.57 1.1|bed 1.4 2.4 .9|toybox 1.9 1.57 1.3|stool 1.68 1.57 1.5|toybox 1.68 1.57 0.8|sofa 1.7 2.4 1.0|toybox 1.9 1.57 1.2|goal 1.5 1.5',
  'Bounce House|table 1.5|sofa 1.2 2.4 1.0|bed 1.8 2.4 .9|sofa 2 2.4 1.0|shelf 2 1.56 2.8|bed 1.5 2.4 .9|cabinet 2 1.56 2.8|sofa 1.6 2.4 1.0|bed 2 2.4 .9|goal 2 1.8',
  'Balance Beam|table 1.8|stool 1.7 1.55 1.8|shelf 1.7 1.55 2.2|stool 1.7 1.55 1.8|shelf 1.7 1.55 2.4|books 1.8 1.55 2.0|shelf 1.7 1.55 2.6|stool 1.9 1.55 1.8|books 1.7 1.55 1.4|shelf 1.7 1.55 2.0|goal 1.9 1.5',
  'Zig Zag|table 1.5|cabinet 1.71 1.54 2.6|toybox 1.71 1.54 1.0|books 1.71 1.54 2.2|toybox 1.8 1.54 1.0|cabinet 1.71 1.54 2.4|stool 1.8 1.54 1.4|shelf 1.71 1.54 2.7|toybox 1.71 1.54 1.0|books 1.71 1.54 2.0|goal 1.7 1.3',
  'Long Jumps|table 1.8|table 2.4 1.7 1.8|table 2.5 1.6 1.7|stool 2.2 1.53 1.6|table 2.4 1.53 1.6|books 2.2 1.53 1.5|table 2.4 1.53 1.5|stool 2.3 1.53 1.4|goal 2.2 1.4',
  'Tall Tower|table 1.3|toybox 1.73 1.52 1.2|books 1.73 1.52 1.8|stool 1.73 1.52 1.9|shelf 1.73 1.52 2.5|cabinet 1.73 1.52 3.1|bed 1.8 2.4 .9|books 1.9 1.52 2.0|shelf 1.73 1.52 2.7|cabinet 1.73 1.52 3.1|sofa 2 2.4 1.0|goal 1.8 2.0',
  'Gauntlet|table 1.5|books 1.8 1.51 1.6|stool 1.9 1.51 1.6|bed 1.6 2.2 .9|cabinet 2 1.51 2.7|shelf 1.8 1.51 2.6|toybox 2 1.51 1.0|stool 1.74 1.51 1.7|books 2 1.51 1.6|sofa 1.7 2.2 1.0|books 2 1.51 2.0|goal 1.95 1.5',
  'The Grand Tour|table 1.5|sofa 1.4 2.2 1.0|stool 1.9 1.5 1.6|counter 1.65 1.6 1.9|shelf 1.75 1.5 2.7|bed 1.7 2.4 .9|books 1.9 1.5 2.1|piano 1.45 1.8 2.0|stool 2.1 1.5 1.3|cabinet 1.75 1.5 2.6|bed 1.9 2.4 .9|books 2 1.5 1.8|stool 1.8 1.5 1.4|goal 1.9 1.8'
];
const r2 = v => Math.round(v * 100) / 100;
const CACHE = {};
function layout(L) {
  const parts = MAPS[L - 1].split('|'), world = Math.floor((L - 1) / PER), first = parts[1].split(' ');
  const plats = [{ k: first[0], x0: -1.2, x1: 1, top: +first[1], bounce: 0 }];
  for (const part of parts.slice(2)) {
    const a = part.split(' '), k = a[0], goal = k === 'goal', x0 = plats[plats.length - 1].x1 + +a[1], w = goal ? 2.4 : +a[2];
    plats.push({ k, x0: r2(x0), x1: r2(x0 + w), top: +a[goal ? 2 : 3], bounce: k === 'sofa' || k === 'bed' ? 1 : 0 });
  }
  return { L, world, name: WORLDS[world], title: parts[0], plats };
}
function genLevel(L) {
  L = clamp(L | 0, 1, LEVELS);
  if (CACHE[L]) return CACHE[L];
  const lv = layout(L), plats = lv.plats;
  // coins sit on a real flight path, over every other jump
  const coins = [];
  for (let i = 0; i < plats.length - 1; i += 2) {
    const st = restState(plats, i, (plats[i].x0 + plats[i].x1) / 2);
    // the first tap timing that moves on (a full search here would make levels slow to open)
    const k = [null, 20, 28, 12, 36, 6, 44, 16, 24, 32, 40].find(t => good(simMove(plats, st, t), st));
    if (k === undefined) continue;
    const s = Object.assign({}, st); jump(s);
    const at = k == null ? 80 : k * SUB + 76;
    let ok = true;
    for (let n = 0; n < at; n++) { if (k != null && n === k * SUB) jump(s); const e = step(s, plats); if (e && e !== 'hit') { ok = false; break; } }
    if (ok) coins.push({ x: r2(s.x), y: r2(s.y + .6) });
  }
  const last = plats[plats.length - 1];
  return CACHE[L] = Object.assign(lv, { coins, goalX: last.x0 + R.IN });
}
// square SVG of the whole route, read left to right, top row first
const PV_COL = { table: '#8a5a36', counter: '#59616f', shelf: '#6d4527', sofa: '#d6483f', bed: '#3f78c4', chair: '#b5792f', books: '#2f9e84', stool: '#4a4f5c', tvstand: '#5a3d2b', washer: '#e8ebf0', piano: '#1d1a24', cabinet: '#7a4f9c', toybox: '#e8892a', goal: '#f4b81c' };
function preview(L) {
  const lv = layout(L), T = THEMES[lv.world], P = lv.plats;
  // split into three rows of about equal length without cutting furniture
  const total = P[P.length - 1].x1 - P[0].x0, rows = [[]];
  for (const p of P) { const row = rows[rows.length - 1]; if (row.length && rows.length < 3 && (p.x0 + p.x1) / 2 - P[0].x0 > total / 3 * rows.length) rows.push([p]); else row.push(p); }
  const W = Math.max(...rows.map(r => r[r.length - 1].x1 - r[0].x0)) + 1, H = W / 3;
  const rect = (x, y, w, h, c) => '<rect x="' + r2(x) + '" y="' + r2(y) + '" width="' + r2(w) + '" height="' + r2(h) + '" fill="' + c + '"/>';
  let s = '<svg viewBox="0 0 ' + r2(W) + ' ' + r2(W) + '" xmlns="http://www.w3.org/2000/svg">';
  rows.forEach((row, ri) => {
    const base = (ri + 1) * H - H * .12, k = Math.min(1.5, H * .8 / 3.6), x = v => (W - (row[row.length - 1].x1 - row[0].x0)) / 2 + v - row[0].x0, y = v => base - v * k;
    s += rect(0, ri * H, W, H, T.wall) + rect(0, base, W, H * .12, T.floor);
    for (const p of row) {
      const w = p.x1 - p.x0, c = PV_COL[p.k], h = p.top * k, px = x(p.x0), py = y(p.top), leg = Math.min(.28, w * .16);
      if (p.k === 'shelf') s += rect(px, py, w, .3 * k, c) + rect(px + .2, py + .3 * k, .18, .4 * k, c) + rect(px + w - .38, py + .3 * k, .18, .4 * k, c);
      else if (p.k === 'table' || p.k === 'chair' || p.k === 'stool') s += rect(px, py, w, .34 * k, c) + rect(px + leg * .4, py, leg, h, c) + rect(px + w - leg * 1.4, py, leg, h, c) + (p.k === 'chair' ? rect(px, py - 1 * k, leg, 1 * k, c) : '');
      else if (p.k === 'books') { for (let i = 0, n = Math.max(2, Math.round(p.top / .4)); i < n; i++) s += rect(px + (i % 2) * .14, py + i * h / n, w - .14, h / n - .08, i % 2 ? '#d9a02c' : c); }
      else if (p.k === 'sofa' || p.k === 'bed') s += rect(px, py - (p.k === 'sofa' ? .6 : .2) * k, p.k === 'sofa' ? .45 : .3, h + .2 * k, c) + rect(px + w - (p.k === 'sofa' ? .45 : .3), py - .6 * k, p.k === 'sofa' ? .45 : .3, h + .6 * k, c) + rect(px, py, w, h * .72, c) + rect(px + .3, py, w - .6, .24 * k, '#fff');
      else s += rect(px, py, w, h, c) + rect(px, py, w, .22 * k, 'rgba(255,255,255,.4)');
      if (p.k === 'goal') s += rect(px + w - .35, py - 1.7 * k, .16, 1.7 * k, '#fff') + rect(px + w - 1.35, py - 1.7 * k, 1, .65 * k, '#1d1a24');
    }
    if (ri === 0) s += rect(x(0) - .28, y(row[0].top) - 1.15 * k, .56, 1.15 * k, '#2c86e8') + rect(x(0) - .13, y(row[0].top) - 1.4 * k, .26, .3 * k, '#fff');
  });
  return s + '</svg>';
}

const LOOKS = [
  { id: 'spring', name: 'Spring Water', cost: 0, water: [.25, .68, 1], cap: [.1, .35, .9], label: [.96, .98, 1], stripe: [.1, .5, .95] },
  { id: 'lime', name: 'Lime Soda', cost: 30, water: [.55, .92, .25], cap: [.14, .6, .25], label: [.1, .5, .22], stripe: [.95, .95, .3] },
  { id: 'orange', name: 'Orange Juice', cost: 70, water: [1, .6, .08], cap: [.95, .95, .9], label: [.1, .55, .3], stripe: [1, .8, .1] },
  { id: 'cola', name: 'Cola', cost: 120, water: [.28, .11, .05], cap: [.85, .1, .1], label: [.85, .1, .12], stripe: [1, 1, 1] },
  { id: 'berry', name: 'Berry Punch', cost: 200, water: [.85, .15, .55], cap: [.35, .12, .55], label: [.2, .1, .35], stripe: [1, .55, .8] },
  { id: 'night', name: 'Night Glow', cost: 300, water: [.2, 1, .85], cap: [.08, .08, .12], label: [.08, .09, .15], stripe: [.2, 1, .85] },
  { id: 'gold', name: 'Gold Rush', cost: 450, water: [1, .8, .2], cap: [.85, .65, .15], label: [.12, .1, .08], stripe: [1, .84, .3] }
];

/* ================= geometry ================= */
const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const shade = (c, f) => [Math.min(1, c[0] * f), Math.min(1, c[1] * f), Math.min(1, c[2] * f)];
// vertex = pos(3) normal(3) color(4)
function mesh() {
  const a = [];
  const v = (p, n, c, al) => a.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], al == null ? 1 : al);
  const quad = (p0, p1, p2, p3, n, c0, c1, a0, a1) => { v(p0, n, c0, a0); v(p1, n, c0, a0); v(p2, n, c1, a1); v(p0, n, c0, a0); v(p2, n, c1, a1); v(p3, n, c1, a1); };
  const box = (x0, y0, z0, x1, y1, z1, c) => {
    const lo = shade(c, y1 - y0 > .5 ? .82 : .96);
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], lo, c);
    quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], lo, c);
    quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], lo, c);
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], lo, c);
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], c, c);
    quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], lo, lo);
  };
  // surface of revolution around a vertical axis; profile = [[r, y], ...]
  const lathe = (cx, cy, cz, prof, c, seg) => {
    for (let i = 0; i < prof.length - 1; i++) {
      const [r0, y0] = prof[i], [r1, y1] = prof[i + 1], dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy) || 1, nr = dy / l, ny = -dr / l;
      for (let s = 0; s < seg; s++) {
        const t0 = s / seg * TAU, t1 = (s + 1) / seg * TAU, c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
        const P = (r, y, cs, sn) => [cx + r * cs, cy + y, cz + r * sn], N = (cs, sn) => [nr * cs, ny, nr * sn];
        const A = P(r0, y0, c0, s0), B = P(r0, y0, c1, s1), C = P(r1, y1, c1, s1), D = P(r1, y1, c0, s0);
        v(A, N(c0, s0), c); v(C, N(c1, s1), c); v(B, N(c1, s1), c); v(A, N(c0, s0), c); v(D, N(c0, s0), c); v(C, N(c1, s1), c);
      }
    }
  };
  const cyl = (cx, y0, cz, r, h, c, seg) => lathe(cx, y0, cz, [[0, 0], [r, 0], [r, 0], [r, h], [r, h], [0, h]], c, seg || 12);
  const ball = (cx, cy, cz, r, c) => lathe(cx, cy, cz, [[0, -r], [r * .7, -r * .7], [r, 0], [r * .7, r * .7], [0, r]], c, 10);
  // soft shadow rectangle on a horizontal surface (alpha fades at the rim)
  const blob = (x0, x1, z0, z1, y, al, f) => {
    const n = [0, 1, 0], k = [.04, .03, .08], I = [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], O = [[x0 - f, y, z0 - f], [x1 + f, y, z0 - f], [x1 + f, y, z1 + f], [x0 - f, y, z1 + f]];
    quad(I[0], I[1], I[2], I[3], n, k, k, al, al);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(O[i], O[j], I[j], I[i], n, k, k, 0, al); }
  };
  return { a, v, quad, box, lathe, cyl, ball, blob };
}

const THEMES = [
  { wall: '#f6b98b', low: '#e8996a', trim: '#fff1de', floor: '#a9714b', floor2: '#9a6441', rug: '#3f7fb5', a: '#e2574c', b: '#2f8f83', wood: '#b97a47' },
  { wall: '#9fdcc6', low: '#f4f1e8', trim: '#ffffff', floor: '#e9e4d8', floor2: '#7fa7b8', rug: '#e9a23b', a: '#ef6f59', b: '#3d6fb6', wood: '#c99560' },
  { wall: '#b6a8ee', low: '#9886dc', trim: '#f4eeff', floor: '#caa27c', floor2: '#bb9068', rug: '#ee7fa8', a: '#f0669a', b: '#4aa8d8', wood: '#a9744f' },
  { wall: '#3f7f86', low: '#2f636d', trim: '#e9d9b4', floor: '#6e4630', floor2: '#603c29', rug: '#b24a3f', a: '#d9a441', b: '#8a4f9e', wood: '#8b5a35' },
  { wall: '#8fd0f5', low: '#ffd45e', trim: '#ffffff', floor: '#e7bd83', floor2: '#dbad6f', rug: '#58b368', a: '#ef5350', b: '#5c6bc0', wood: '#d99a55' }
];
const BOOK = ['#e5534b', '#3b82c4', '#f2b134', '#4caf7d', '#8e63b8', '#ee7b3a', '#2f9e9a'].map(hex);

function furniture(M, S, p, T, rnd) {
  const { x0, x1, top: y } = p, w = x1 - x0, cx = (x0 + x1) / 2, wood = hex(T.wood), A = hex(T.a), B = hex(T.b), white = [.94, .94, .92], dark = [.17, .15, .18], metal = [.72, .75, .8];
  const legs = (c, z, t, inset) => { for (const lx of [x0 + inset, x1 - inset - t]) for (const lz of [-z, z - t]) M.box(lx, 0, lz, lx + t, y - .1, lz + t, c); };
  if (p.k !== 'shelf') S.blob(x0 + .05, x1 - .05, -.75, .65, .012, .3, .3);
  switch (p.k) {
    case 'table':
      M.box(x0, y - .16, -.75, x1, y, .75, wood); M.box(x0 + .12, y - .3, -.62, x1 - .12, y - .16, .62, shade(wood, .78)); legs(shade(wood, .85), .66, .14, .1);
      if (w > 1.9 && rnd() < .7) { const vx = x0 + .35 + rnd() * (w - .7); M.lathe(vx, y, -.52, [[0, 0], [.1, .02], [.17, .18], [.07, .34], [.09, .4]], rnd() < .5 ? A : B, 10); }
      break;
    case 'counter':
      M.box(x0 + .05, 0, -.8, x1 - .05, y - .14, .65, white); M.box(x0, y - .14, -.85, x1, y, .75, [.36, .39, .45]);
      for (let i = 0, n = Math.max(1, Math.round(w / .8)), dw = (w - .1) / n; i < n; i++) { const dx = x0 + .05 + i * dw; M.box(dx + .06, .18, .65, dx + dw - .06, y - .28, .68, i % 2 ? B : shade(B, 1.12)); M.box(dx + dw - .2, y * .55, .68, dx + dw - .15, y * .72, .72, metal); }
      break;
    case 'shelf':
      M.box(x0, y - .16, -.65, x1, y, .6, wood); M.box(x0, y - .2, .52, x1, y - .16, .6, shade(wood, .7));
      for (const sx of [x0 + .2, x1 - .3]) { M.box(sx, y - .26, -3.2, sx + .1, y - .16, .2, dark); M.box(sx, y - .8, -3.2, sx + .1, y - .16, -3.1, dark); }
      S.blob(x0, x1, -.6, .55, .012, .16, .35);
      break;
    case 'sofa': {
      M.box(x0, .16, -.8, x1, y - .3, .75, shade(A, .82)); M.box(x0, .3, -1.15, x1, y + .85, -.7, shade(A, .92));
      const n = w > 2.6 ? 3 : 2, cw = w / n;
      for (let i = 0; i < n; i++) { M.box(x0 + i * cw + .025, y - .3, -.72, x0 + (i + 1) * cw - .025, y, .75, A); M.box(x0 + i * cw + .1, y + .05, -.74, x0 + (i + 1) * cw - .1, y + .72, -.56, shade(A, 1.08)); }
      legs(dark, .62, .12, .08);
      break; }
    case 'bed':
      M.box(x0, .12, -1, x1, y - .32, .8, wood); M.box(x0 + .02, y - .32, -.98, x1 - .02, y - .06, .78, white);
      M.box(x0 + .04, y - .12, -.96, x1 - w * .28, y, .79, B); M.box(x0 + w * .3, y - .115, -.965, x0 + w * .38, y + .002, .795, shade(B, 1.3));
      M.box(x1 - w * .28, y - .08, -.94, x1 - .08, y, .74, white); M.box(x1 - w * .22, y, -.9, x1 - .14, y + .2, -.42, [1, .98, .92]);
      M.box(x0, .1, -1.14, x1, y + .75, -1, shade(wood, .85)); legs(shade(wood, .7), .78, .14, .02);
      break;
    case 'chair':
      M.box(x0, y - .14, -.62, x1, y, .62, A); legs(wood, .56, .11, .05);
      M.box(x0 + .05, y, -.72, x0 + .16, y + 1.2, -.6, wood); M.box(x1 - .16, y, -.72, x1 - .05, y + 1.2, -.6, wood); M.box(x0 + .05, y + .75, -.7, x1 - .05, y + 1.15, -.62, A);
      break;
    case 'books': {
      let h = 0, i = Math.floor(rnd() * 7);
      while (h < y - .001) {
        let t = .2 + rnd() * .16; if (y - h - t < .18) t = y - h;
        const top = h + t >= y - .001, off = top ? 0 : (rnd() - .5) * .22, c = BOOK[i++ % 7], z = .55 + (rnd() - .5) * .14;
        M.box(x0 + off, h, -z, x1 + off, h + t, z, c); M.box(x0 + off + .05, h + .045, z, x1 + off - .05, h + t - .045, z + .008, [.97, .94, .84]);
        h += t;
      }
      break; }
    case 'stool':
      M.cyl(cx, y - .18, 0, w / 2, .18, A, 18); M.cyl(cx, y - .24, 0, w / 2 - .06, .06, metal, 18);
      for (const lx of [-1, 1]) for (const lz of [-1, 1]) M.box(cx + lx * w * .28 - .05, 0, lz * w * .28 - .05, cx + lx * w * .28 + .05, y - .2, lz * w * .28 + .05, metal);
      M.box(cx - w * .28, y * .35, w * .28 - .02, cx + w * .28, y * .35 + .06, w * .28 + .02, metal);
      break;
    case 'tvstand':
      M.box(x0, .12, -.8, x1, y, .65, shade(wood, .9)); legs(dark, .55, .1, .1);
      M.box(x0 + .12, .26, .65, cx - .05, y - .14, .67, B); M.box(cx + .05, .26, .65, x1 - .12, y - .14, .67, B);
      M.box(cx - .08, y, -.74, cx + .08, y + .22, -.62, dark); M.box(x0 + .3, y + .2, -.76, x1 - .3, y + 1.15, -.66, dark); M.box(x0 + .36, y + .26, -.66, x1 - .36, y + 1.09, -.655, [.35, .62, .85]);
      break;
    case 'washer':
      M.box(x0, 0, -.8, x1, y - .08, .7, white); M.box(x0, y - .08, -.8, x1, y, .7, [.82, .85, .9]); M.box(x0 + .1, y - .36, .7, x1 - .1, y - .14, .72, metal); M.box(x0 + .2, y - .31, .72, x0 + .55, y - .19, .735, dark);
      for (const [r, c, z] of [[.46, metal, .71], [.34, [.3, .55, .75], .73]]) { const cy = y * .42; for (let i = 0; i < 20; i++) { const a0 = i / 20 * TAU, a1 = (i + 1) / 20 * TAU, n = [0, 0, 1]; M.v([cx, cy, z], n, shade(c, 1.1)); M.v([cx + r * Math.cos(a0), cy + r * Math.sin(a0), z], n, c); M.v([cx + r * Math.cos(a1), cy + r * Math.sin(a1), z], n, c); } }
      break;
    case 'piano': {
      const black = [.13, .11, .15];
      M.box(x0, 0, -.9, x1, y - .05, .35, black); M.box(x0 - .02, y - .05, -.92, x1 + .02, y, .4, [.26, .22, .3]);
      M.box(x0 + .04, .95, .35, x1 - .04, 1.05, .78, black); M.box(x0 + .08, 1.05, .37, x1 - .08, 1.09, .75, white);
      for (let kx = x0 + .2, i = 0; kx < x1 - .2; kx += .16, i++) if (i % 7 !== 2 && i % 7 !== 6) M.box(kx, 1.09, .37, kx + .08, 1.13, .58, black);
      for (const lx of [x0 + .06, x1 - .18]) M.box(lx, 0, .5, lx + .12, .95, .64, black);
      break; }
    case 'cabinet':
      M.box(x0 + .03, .1, -.8, x1 - .03, y - .1, .6, B); M.box(x0, y - .1, -.84, x1, y, .66, shade(wood, 1.05)); M.box(x0 + .1, 0, -.7, x1 - .1, .1, .5, dark);
      for (let i = 0, n = Math.floor((y - .3) / .6); i < n; i++) { const dy = .2 + i * (y - .4) / n; M.box(x0 + .12, dy, .6, x1 - .12, dy + (y - .4) / n - .08, .63, shade(B, 1.18)); M.box(cx - .16, dy + (y - .4) / n * .55, .63, cx + .16, dy + (y - .4) / n * .55 + .06, .68, white); }
      break;
    case 'toybox':
      M.box(x0 + .02, 0, -.7, x1 - .02, y - .14, .65, hex('#f2b134')); M.box(x0, y - .14, -.74, x1, y, .7, A);
      M.cyl(cx - w * .22, y * .2, .6, .16, y * .36, B, 10); M.box(cx + w * .08, y * .2, .65, cx + w * .34, y * .55, .68, hex('#4caf7d'));
      break;
    case 'goal': {
      const gold = [1, .78, .18];
      M.box(x0 + .2, 0, -.6, x1 - .2, y - .24, .55, [.96, .96, 1]); M.box(x0, y - .24, -.75, x1, y - .1, .72, shade(gold, .85)); M.box(x0 + .05, y - .1, -.7, x1 - .05, y, .67, gold);
      for (let i = 0; i < 8; i++) M.box(x0 + i * w / 8, y - .001, .3, x0 + (i + 1) * w / 8, y + .004, .6, i % 2 ? dark : white);
      M.cyl(x1 - .25, y, -.62, .05, 2.1, [.9, .9, .95], 8); M.ball(x1 - .25, y + 2.16, -.62, .1, gold);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) M.box(x1 - 1.13 + i * .2, y + 1.45 + j * .2, -.64, x1 - .93 + i * .2, y + 1.65 + j * .2, -.6, (i + j) % 2 ? dark : white);
      break; }
  }
}

function buildRoom(level) {
  const M = mesh(), S = mesh(), T = THEMES[level.world], rnd = rng32(level.L * 31 + 5);
  const end = level.plats[level.plats.length - 1].x1, X0 = -16, X1 = end + 20, WZ = -3.2;
  const floor = hex(T.floor), floor2 = hex(T.floor2), wall = hex(T.wall), low = hex(T.low), trim = hex(T.trim);
  const flat = (x0, x1, z0, z1, y, c) => M.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], c, c);
  const face = (x0, x1, y0, y1, z, c0, c1) => M.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1], c0, c1 || c0);
  if (level.world === 1) { for (let x = X0, i = 0; x < X1; x += 1.3, i++) for (let j = 0, z = WZ; z < 12; z += 1.3, j++) flat(x, x + 1.3, z, z + 1.3, 0, (i + j) % 2 ? floor : floor2); }
  else for (let z = WZ, j = 0; z < 12; z += .8, j++) for (let x = X0 - (j % 3) * 1.4, i = 0; x < X1; x += 4.2, i++) flat(x, x + 4.18, z, z + .79, 0, shade((i + j) % 2 ? floor : floor2, 1 + ((i * 3 + j) % 3) * .025));
  // wall: wallpaper stripes, lower panel and trim
  for (let x = X0, i = 0; x < X1; x += .9, i++) face(x, x + .9, 1.5, 12, WZ, shade(wall, i % 2 ? 1 : 1.055), shade(wall, i % 2 ? .93 : .98));
  face(X0, X1, 0, 1.5, WZ, shade(low, .9), low);
  M.box(X0, 1.5, WZ, X1, 1.62, WZ + .08, trim); M.box(X0, 0, WZ, X1, .2, WZ + .09, trim);
  // decorations against the wall
  for (let x = -3, i = 0; x < X1 - 3; x += 4.6 + rnd() * 1.6, i++) {
    const kind = (i + level.L) % 4, A = hex(T.a), B = hex(T.b);
    if (kind === 0) { // window
      const y = 3.1 + rnd() * .5; M.box(x - .1, y - .1, WZ, x + 2, y + 2.2, WZ + .07, trim); face(x, x + 1.9, y, y + 2.1, WZ + .08, [.78, .92, 1], [.38, .66, .96]);
      for (let q = 0; q < 16; q++) { const a0 = q / 16 * TAU, a1 = (q + 1) / 16 * TAU, n = [0, 0, 1], c = [1, .9, .45], v = a => [x + 1.45 + .22 * Math.cos(a), y + 1.6 + .22 * Math.sin(a), WZ + .09]; M.v([x + 1.45, y + 1.6, WZ + .09], n, c); M.v(v(a0), n, c); M.v(v(a1), n, c); } M.box(x + .92, y, WZ + .07, x + .98, y + 2.1, WZ + .13, trim); M.box(x, y + 1.02, WZ + .07, x + 1.9, y + 1.08, WZ + .13, trim);
      M.box(x - .5, y - .3, WZ, x - .1, y + 2.4, WZ + .16, A); M.box(x + 2, y - .3, WZ, x + 2.4, y + 2.4, WZ + .16, A); M.box(x - .6, y + 2.4, WZ, x + 2.5, y + 2.5, WZ + .2, shade(A, .7));
    } else if (kind === 1) { // framed picture
      const y = 3.3 + rnd(), w = 1 + rnd() * .6; M.box(x, y, WZ, x + w, y + 1.1, WZ + .07, [.35, .22, .16]); face(x + .09, x + w - .09, y + .09, y + 1.01, WZ + .08, B, shade(B, 1.4));
      M.box(x + .2, y + .2, WZ + .07, x + w * .6, y + .55, WZ + .09, A); M.box(x + w * .5, y + .2, WZ + .07, x + w - .2, y + .75, WZ + .095, [1, .86, .45]);
    } else if (kind === 2) { // floor plant
      S.blob(x + .2, x + .9, WZ + .4, WZ + 1.1, .014, .28, .3);
      M.lathe(x + .55, 0, WZ + .75, [[0, 0], [.28, 0], [.4, .65], [.45, .72], [0, .66]], hex(T.a), 12);
      for (let j = 0; j < 7; j++) M.ball(x + .55 + (rnd() - .5) * .7, .95 + rnd() * .9, WZ + .75 + (rnd() - .5) * .4, .24 + rnd() * .16, shade([.22, .62, .34], .85 + rnd() * .4));
    } else { // standing lamp
      S.blob(x + .2, x + .8, WZ + .3, WZ + .9, .016, .25, .25);
      M.cyl(x + .5, 0, WZ + .6, .3, .06, [.2, .2, .24]); M.cyl(x + .5, 0, WZ + .6, .04, 2.7, [.2, .2, .24], 6);
      M.lathe(x + .5, 2.5, WZ + .6, [[.55, 0], [.3, .65], [0, .65]], [1, .9, .62], 14);
    }
  }
  for (let x = 1.5; x < X1 - 6; x += 8.5) { S.blob(x, x + 4, -1.6, 1.8, .006, 0, 0); flat(x, x + 4.2, -1.7, 2, .003, hex(T.rug)); flat(x + .25, x + 3.95, -1.45, 1.75, .006, shade(hex(T.rug), 1.25)); flat(x + .5, x + 3.7, -1.2, 1.5, .009, hex(T.rug)); }
  S.blob(X0, X1, WZ, WZ + .05, .02, .28, .55);
  for (const p of level.plats) furniture(M, S, p, T, rnd);
  return { solid: new Float32Array(M.a), shadow: new Float32Array(S.a), clear: wall };
}

// bottle: base at y = 0, height 1.24
const SHELL = [[0, .02], [.2, 0], [.27, .03], [.29, .09], [.275, .15], [.29, .2], [.29, .62], [.275, .66], [.29, .7], [.285, .82], [.23, .93], [.12, 1.03], [.105, 1.07], [.105, 1.13]];
const INNER = [[0, .05], [.19, .035], [.255, .07], [.265, .15], [.27, .62], [.265, .82], [.21, .91], [.095, 1.02], [0, 1.05]];
const BH = 1.24, BCY = .6;

/* ================= WebGL ================= */
const VS = 'attribute vec3 p,n;attribute vec4 c;uniform mat4 vp,m;uniform vec4 tint;uniform float lit;varying vec4 v;void main(){vec3 N=normalize((m*vec4(n,0.)).xyz);float d=.58+.36*max(dot(N,vec3(.36,.80,.48)),0.)+.12*N.y+.07*max(N.z,0.);v=c*tint;v.rgb*=mix(1.,d,lit);gl_Position=vp*m*vec4(p,1.);}';
const FS = 'precision mediump float;varying vec4 v;void main(){gl_FragColor=v;}';
const BVS = 'attribute vec3 p,n;attribute vec4 c;uniform mat4 vp,m;varying vec3 N,W;varying vec4 col;void main(){vec4 w=m*vec4(p,1.);W=w.xyz;N=(m*vec4(n,0.)).xyz;col=c;gl_Position=vp*w;}';
const BFS = 'precision mediump float;varying vec3 N,W;varying vec4 col;uniform vec4 tint,plane;uniform vec3 eye;uniform float mode;void main(){' +
  'if(mode>.5&&mode<1.5){if(dot(W,plane.xyz)>plane.w)discard;if(!gl_FrontFacing){gl_FragColor=vec4(min(tint.rgb*1.15+.2,1.),tint.a);return;}}' +
  'vec3 n=normalize(N),V=normalize(eye-W);if(!gl_FrontFacing)n=-n;vec3 L=vec3(.36,.80,.48);float d=.62+.45*max(dot(n,L),0.);float s=pow(max(dot(n,normalize(L+V)),0.),40.);float f=1.-abs(dot(n,V));f*=f;' +
  'if(mode>1.5){gl_FragColor=vec4(mix(tint.rgb,vec3(1.),f*.7)+s,clamp(tint.a+f*.62+s,0.,1.));return;}' +
  'gl_FragColor=vec4(col.rgb*tint.rgb*d+s*.45+f*.12,col.a*tint.a);}';

function m4mul(o, a, b) { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
// translate(x,y,z) * rotZ(a) * rotY(b) * scale(s) * translate(0,-piv,0)
function model(o, x, y, z, a, b, sx, sy, sz, piv) {
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
  o[0] = ca * cb * sx; o[1] = sa * cb * sx; o[2] = -sb * sx; o[3] = 0;
  o[4] = -sa * sy; o[5] = ca * sy; o[6] = 0; o[7] = 0;
  o[8] = ca * sb * sz; o[9] = sa * sb * sz; o[10] = cb * sz; o[11] = 0;
  o[12] = x - o[4] * piv; o[13] = y - o[5] * piv; o[14] = z - o[6] * piv; o[15] = 1;
  return o;
}
function viewProj(o, eye, at, fov, aspect) {
  let zx = eye[0] - at[0], zy = eye[1] - at[1], zz = eye[2] - at[2], l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
  let xx = zz, xz = -zx; l = Math.hypot(xx, xz); xx /= l; xz /= l;
  const yx = zy * xz, yy = zz * xx - zx * xz, yz = -zy * xx;
  const V = [xx, yx, zx, 0, 0, yy, zy, 0, xz, yz, zz, 0, -(xx * eye[0] + xz * eye[2]), -(yx * eye[0] + yy * eye[1] + yz * eye[2]), -(zx * eye[0] + zy * eye[1] + zz * eye[2]), 1];
  const f = 1 / Math.tan(fov / 2), near = .5, far = 90;
  const P = [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0];
  return m4mul(o, P, V);
}

function makeRenderer(canvas) {
  const opt = { antialias: true, alpha: false, powerPreference: 'low-power' };
  const gl = canvas.getContext('webgl', opt) || canvas.getContext('experimental-webgl', opt);
  if (!gl) return null;
  let P1, P2, M = {}, look = null, room = null, roomData = null, cur = null;
  const compile = (vs, fs, names) => {
    const pr = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(pr, s); }
    gl.bindAttribLocation(pr, 0, 'p'); gl.bindAttribLocation(pr, 1, 'n'); gl.bindAttribLocation(pr, 2, 'c'); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('shader: ' + gl.getProgramInfoLog(pr));
    const o = { pr }; names.forEach(n => o[n] = gl.getUniformLocation(pr, n)); return o;
  };
  const buf = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return { b, n: data.length / 10 }; };
  const drop = o => { if (o) gl.deleteBuffer(o.b); };
  const made = f => { const m = mesh(); f(m); return buf(new Float32Array(m.a)); };
  function init() {
    P1 = compile(VS, FS, ['vp', 'm', 'tint', 'lit']);
    P2 = compile(BVS, BFS, ['vp', 'm', 'tint', 'plane', 'eye', 'mode']);
    const white = [1, 1, 1];
    M.shell = made(m => m.lathe(0, 0, 0, SHELL, white, 24));
    M.water = made(m => m.lathe(0, 0, 0, INNER, white, 24));
    M.disc = made(m => { const k = [0, 0, 0]; for (let i = 0; i < 24; i++) { const a0 = i / 24 * TAU, a1 = (i + 1) / 24 * TAU, n = [0, 1, 0], A = [Math.cos(a0), 0, Math.sin(a0)], B = [Math.cos(a1), 0, Math.sin(a1)], A2 = [A[0] * .45, 0, A[2] * .45], B2 = [B[0] * .45, 0, B[2] * .45]; m.v([0, 0, 0], n, k, 1); m.v(B2, n, k, 1); m.v(A2, n, k, 1); m.quad(A2, B2, B, A, n, k, k, 1, 0); } });
    M.coin = made(m => { m.lathe(0, -.04, 0, [[0, 0], [.19, 0], [.22, .02], [.22, .06], [.19, .08], [0, .08]], [1, .8, .15], 16); m.cyl(0, -.05, 0, .1, .1, [1, .92, .5], 12); });
    M.dot = made(m => m.ball(0, 0, 0, 1, white));
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }
  function setLook(L) {
    look = L; drop(M.cap); drop(M.label);
    M.cap = made(m => { m.cyl(0, 1.12, 0, .135, .12, L.cap, 18); m.cyl(0, 1.1, 0, .12, .03, shade(L.cap, .75), 18); });
    M.label = made(m => { const band = (y0, y1, r, c) => m.lathe(0, 0, 0, [[r, y0], [r, y1]], c, 24); band(.3, .59, .297, L.label); band(.36, .43, .299, L.stripe); band(.46, .485, .299, L.stripe); });
  }
  function setRoom(d) { roomData = d; if (room) { drop(room.solid); drop(room.shadow); } room = { solid: buf(d.solid), shadow: buf(d.shadow) }; }
  function bind(o) {
    gl.bindBuffer(gl.ARRAY_BUFFER, o.b);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 40, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 40, 12); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 40, 24);
  }
  const vp = new Float32Array(16), mm = new Float32Array(16), I = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const use = p => { if (cur !== p) { cur = p; gl.useProgram(p.pr); gl.uniformMatrix4fv(p.vp, false, vp); } };
  const flat = (o, m, r, g, b, a, lit) => { use(P1); gl.uniformMatrix4fv(P1.m, false, m); gl.uniform4f(P1.tint, r, g, b, a); gl.uniform1f(P1.lit, lit); bind(o); gl.drawArrays(gl.TRIANGLES, 0, o.n); };
  const glass = (o, m, r, g, b, a, mode) => { use(P2); gl.uniformMatrix4fv(P2.m, false, m); gl.uniform4f(P2.tint, r, g, b, a); gl.uniform1f(P2.mode, mode); bind(o); gl.drawArrays(gl.TRIANGLES, 0, o.n); };
  init();
  return {
    gl, setLook, setRoom,
    restore() { cur = null; room = null; M = {}; init(); if (look) setLook(look); if (roomData) setRoom(roomData); },
    // f: { eye, at, fov, bx, by, ang, yaw, squash, slosh, floorY, coins, dots, bits, time }
    draw(f) {
      if (gl.isContextLost() || !room) return;
      const w = canvas.width, h = canvas.height, c = roomData.clear;
      gl.viewport(0, 0, w, h); gl.clearColor(c[0], c[1], c[2], 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      viewProj(vp, f.eye, f.at, f.fov, w / h); cur = null;
      gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2); gl.disable(gl.BLEND);
      flat(room.solid, I, 1, 1, 1, 1, 1);
      for (const co of f.coins) if (!co.got) flat(M.coin, model(mm, co.x, co.y, 0, PI / 2, co.x * 3 + f.time * 2.4, 1, 1, 1, 0), 1, 1, 1, 1, 1);
      gl.enable(gl.BLEND); gl.depthMask(false);
      flat(room.shadow, I, 1, 1, 1, 1, 0);
      const hgt = Math.max(0, f.by - f.floorY), sr = .46 + hgt * .09;
      flat(M.disc, model(mm, f.bx, f.floorY + .02, 0, 0, 0, sr, 1, sr * .92, 0), 1, 1, 1, clamp(.62 - hgt * .12, .22, .62), 0);
      gl.depthMask(true);
      // bottle: water (clipped to a level surface), label, cap, then the clear shell
      const sq = f.squash, B = model(mm, f.bx, f.by + BCY * sq, 0, -f.ang, f.yaw, 2 - sq, sq, 2 - sq, BCY);
      const nx = Math.sin(f.slosh), ny = Math.cos(f.slosh), cx = f.bx, cy = f.by + BCY * sq;
      use(P2); gl.uniform3f(P2.eye, f.eye[0], f.eye[1], f.eye[2]); gl.uniform4f(P2.plane, nx, ny, 0, nx * cx + ny * cy - .09);
      const wc = look.water;
      glass(M.water, B, wc[0], wc[1], wc[2], .93, 1);
      glass(M.label, B, 1, 1, 1, 1, 0); glass(M.cap, B, 1, 1, 1, 1, 0);
      gl.depthMask(false);
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
      glass(M.shell, B, .78, .92, 1, .13, 2);
      gl.disable(gl.CULL_FACE);
      for (const d of f.dots) flat(M.dot, model(mm, d[0], d[1], 0, 0, 0, d[2], d[2], d[2], 0), d[3], d[4], d[5], d[6], 0);
      for (const b of f.bits) flat(M.dot, model(mm, b.x, b.y, b.z, 0, 0, b.s, b.s, b.s, 0), b.c[0], b.c[1], b.c[2], clamp(b.life * 2, 0, 1), 0);
      gl.depthMask(true);
    },
    destroy() { const e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); }
  };
}

/* ================= UI ================= */
const CSS = `
.g-bottle-flip{position:absolute;inset:0;overflow:hidden;user-select:none;-webkit-user-select:none;color:#fff}
.g-bottle-flip .mapwrap{position:absolute;inset:0 0 68px 0}
.g-bottle-flip .shopbar{position:absolute;left:0;right:0;bottom:0;height:68px;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 14px;border-top:1px solid var(--line);background:var(--surface)}
.g-bottle-flip canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:pointer}
.g-bottle-flip .hud{position:absolute;left:8px;right:8px;top:8px;display:flex;gap:6px;align-items:center;pointer-events:none}
.g-bottle-flip .hb{pointer-events:auto;flex:none;width:44px;height:44px;border-radius:14px;display:grid;place-items:center;background:rgba(14,18,40,.72);border:1px solid rgba(255,255,255,.18);color:#fff;padding:0}
.g-bottle-flip .hb svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.g-bottle-flip .prog{flex:1;min-width:0;max-width:520px;margin:0 auto;padding:6px 12px 8px;border-radius:14px;background:rgba(14,18,40,.72)}
.g-bottle-flip .prog .row{display:flex;justify-content:space-between;font-size:12px;font-weight:700;margin-bottom:5px;white-space:nowrap;gap:8px}
.g-bottle-flip .prog .track{height:8px;border-radius:5px;background:rgba(255,255,255,.2);overflow:hidden}
.g-bottle-flip .prog .fill{width:100%;height:100%;border-radius:5px;background:linear-gradient(90deg,#38d3ff,#7cf29c);transform-origin:left;transform:scaleX(0)}
.g-bottle-flip .coin{display:inline-block;width:11px;height:11px;border-radius:50%;background:#ffcc33;border:2px solid #fff0a8;box-sizing:border-box;margin-right:4px;vertical-align:-1px}
.g-bottle-flip .msg{position:absolute;left:50%;bottom:9%;transform:translateX(-50%);padding:9px 18px;border-radius:999px;background:rgba(14,18,40,.78);font-size:15px;font-weight:700;white-space:nowrap;pointer-events:none;transition:opacity .2s}
.g-bottle-flip .msg.off{opacity:0}
.g-bottle-flip .panel{position:absolute;inset:0;z-index:8;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(6,9,22,.55)}
.g-bottle-flip .card{width:100%;max-width:360px;max-height:100%;overflow:auto;box-sizing:border-box;padding:20px 18px 18px;border-radius:24px;background:#141a38;border:1px solid rgba(255,255,255,.14);text-align:center;animation:gbf-in .22s ease-out}
.g-bottle-flip .card h3{margin:0 0 6px;font-size:22px;font-weight:800}
.g-bottle-flip .card p{margin:4px 0 12px;color:#bfc8ee;font-size:14px}
.g-bottle-flip .btns{display:grid;gap:8px;margin-top:10px}
.g-bottle-flip .btns .btn{min-height:46px}
.g-bottle-flip .setrow{display:flex;justify-content:space-between;align-items:center;gap:10px;text-align:left;margin:10px 0;font-size:14px;font-weight:700}
.g-bottle-flip .setrow small{display:block;font-weight:400;color:#aab3dc;font-size:12px}
.g-bottle-flip .setrow button{flex:none;min-width:104px;min-height:44px}
.g-bottle-flip .looks{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin:10px 0}
.g-bottle-flip .look{display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 6px;min-height:104px;border-radius:16px;background:#1d2448;border:2px solid transparent;color:#fff;font:inherit;font-size:13px;font-weight:700}
.g-bottle-flip .look.on{border-color:#38d3ff}
.g-bottle-flip .look small{font-weight:500;color:#aab3dc}
.g-bottle-flip .look svg{width:24px;height:48px}
.g-bottle-flip .nogl{padding:30px;text-align:center}
@keyframes gbf-in{from{opacity:0;transform:translateY(14px) scale(.96)}to{opacity:1;transform:none}}
`;
const IC = {
  map: '<svg viewBox="0 0 24 24"><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/></svg>',
  redo: '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.4-5.7M20 3v5h-5"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/></svg>'
};
const rgb = c => 'rgb(' + c.map(v => Math.round(v * 255)).join(',') + ')';
const lookSVG = L => `<svg viewBox="0 0 24 48"><rect x="8" y="1" width="8" height="6" rx="1.5" fill="${rgb(L.cap)}"/><path d="M9 7h6v3c0 3 6 4 6 10v22q0 5-5 5H8q-5 0-5-5V20c0-6 6-7 6-10z" fill="rgba(200,230,255,.3)" stroke="rgba(255,255,255,.55)"/><path d="M4 30q4-3 8 0t8 0v12q0 4-4 4H8q-4 0-4-4z" fill="${rgb(L.water)}"/><rect x="3.5" y="21" width="17" height="9" fill="${rgb(L.label)}"/><rect x="3.5" y="24" width="17" height="3" fill="${rgb(L.stripe)}"/></svg>`;
let cssDone = false;

function mount(el, ctx) {
  const A = window.Arcade, UI = A.ui;
  if (!cssDone) { A.css(CSS); cssDone = true; }
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const sfx = n => ctx.sfx(n);
  const save = ctx.save;
  const root = mk('div', 'g-bottle-flip'); el.appendChild(root);
  const set = Object.assign({ checkpoint: false, sharp: true }, save.get('set', {}));
  const coinsHave = () => Math.max(0, save.get('coins', 0) | 0);
  const owned = () => { const o = save.get('owned', ['spring']); return Array.isArray(o) ? o : ['spring']; };
  const lookNow = () => LOOKS.find(l => l.id === save.get('look', 'spring') && owned().includes(l.id)) || LOOKS[0];

  let map = null, how = null, mapWrap = null, shop = null, panel = null, dead = false;
  let canvas = null, ren = null, hud = null, msg = null, fill = null, hudL = null, hudC = null;
  let level = null, st = null, plats = null, coins = [], got = 0, falls = 0, mode = 'idle', ck = null;
  let raf = 0, last = 0, acc = 0, time = 0, failT = 0, settle = 9, squashV = 0, slosh = 0, sloshV = 0, yaw = .5;
  let cam = { x: 0, y: 2 }, bits = [], airSteps = 0, slow = 0, frames = 0, autoLow = false, hint = true;
  let W = 0, H = 0;

  const button = (cls, label, fn) => { const b = mk('button', cls, label); b.type = 'button'; b.addEventListener('click', e => { e.stopPropagation(); fn(b); }); return b; };
  function closePanel() { if (panel) { panel.remove(); panel = null; } if (rep) { rep.close(); rep = null; } wake(); }
  let rep = null, trace = [], jumps = 0, began = 0;
  function openPanel(build) {
    closePanel();
    panel = mk('div', 'panel'); const card = mk('div', 'card'); panel.appendChild(card); build(card); root.appendChild(panel);
  }

  /* ---------- level map ---------- */
  function showMap() {
    stopLoop(); closePanel(); mode = 'map';
    if (hud) { canvas.style.display = hud.style.display = msg.style.display = 'none'; }
    if (!mapWrap) {
      mapWrap = mk('div', 'mapwrap'); shop = mk('div', 'shopbar'); root.append(mapWrap, shop);
      map = UI.levelSelect(mapWrap, { count: LEVELS, pack: PER, packs: WORLDS, preview, save, title: 'Bottle Flip', onPick: l => start(l) });
    } else { mapWrap.style.display = shop.style.display = ''; map.refresh(); }
    paintShopBar();
  }
  function paintShopBar() {
    shop.textContent = '';
    const c = mk('div'); c.innerHTML = '<span class="coin"></span>'; c.append(coinsHave() + ' coins'); c.style.fontWeight = '700';
    const row = mk('div'); row.style.cssText = 'display:flex;gap:8px';
    row.append(button('btn sm', 'Help', () => how.show()), button('btn sm', 'Settings', settings), button('btn sm primary', 'Bottles', bottles));
    shop.append(c, row);
  }
  function bottles() {
    openPanel(card => {
      const h = mk('h3', null, 'Bottles'), p = mk('p', null, coinsHave() + ' coins. Pick up coins and finish levels to earn more.'), grid = mk('div', 'looks');
      for (const L of LOOKS) {
        const have = owned().includes(L.id), on = lookNow().id === L.id;
        const b = button('look' + (on ? ' on' : ''), null, () => {
          if (!have) {
            if (coinsHave() < L.cost) { sfx('bad'); p.textContent = 'You need ' + (L.cost - coinsHave()) + ' more coins for ' + L.name + '.'; return; }
            save.set('coins', coinsHave() - L.cost); save.set('owned', owned().concat(L.id)); sfx('win');
          } else sfx('tap');
          save.set('look', L.id); if (ren) ren.setLook(L); paintShopBar(); bottles();
        });
        b.innerHTML = lookSVG(L);
        b.append(mk('span', null, L.name), mk('small', null, on ? 'In use' : have ? 'Owned' : L.cost + ' coins'));
        grid.appendChild(b);
      }
      card.append(h, p, grid, button('btn primary block', 'Done', closePanel));
    });
  }
  function settings() {
    openPanel(card => {
      card.appendChild(mk('h3', null, 'Settings'));
      const row = (name, note, key, on, off) => {
        const r = mk('div', 'setrow'), t = mk('div', null, name); t.appendChild(mk('small', null, note));
        const b = button('btn sm' + (set[key] ? ' primary' : ''), set[key] ? on : off, () => {
          set[key] = !set[key]; save.set('set', set); b.textContent = set[key] ? on : off; b.classList.toggle('primary', set[key]); sfx('tap');
          if (key === 'sharp') { autoLow = false; resize(); }
        });
        r.append(t, b); card.appendChild(r);
      };
      row('After a fall', 'Where you try again', 'checkpoint', 'Last spot', 'Start');
      row('Graphics', 'Use Smooth on slow phones', 'sharp', 'Sharp', 'Smooth');
      const d = mk('div', 'btns'); d.appendChild(button('btn primary', 'Done', closePanel)); card.appendChild(d);
    });
  }

  /* ---------- play screen ---------- */
  function buildPlay() {
    canvas = mk('canvas'); canvas.setAttribute('aria-label', 'Tap to jump');
    try { ren = makeRenderer(canvas); } catch (e) { console.error(e); ren = null; }
    hud = mk('div', 'hud'); msg = mk('div', 'msg off');
    const ib = (icon, label, fn) => { const b = button('hb', null, fn); b.innerHTML = icon; b.setAttribute('aria-label', label); return b; };
    const prog = mk('div', 'prog'), row = mk('div', 'row'), track = mk('div', 'track'); hudL = mk('span'); hudC = mk('span');
    fill = mk('div', 'fill'); track.appendChild(fill); row.append(hudL, hudC); prog.append(row, track);
    hud.append(ib(IC.map, 'Levels', () => { sfx('tap'); showMap(); }), prog, ib(IC.redo, 'Restart level', () => { sfx('tap'); start(level.L); }), ib(IC.gear, 'Settings', () => { sfx('tap'); settings(); }));
    root.append(canvas, hud, msg);
    if (!ren) { msg.textContent = 'This browser cannot show 3D graphics.'; msg.classList.remove('off'); return; }
    ren.setLook(lookNow());
    canvas.addEventListener('pointerdown', e => { if (e.button > 0) return; e.preventDefault(); tap(); });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); stopLoop(); });
    canvas.addEventListener('webglcontextrestored', () => { ren.restore(); wake(); });
  }
  function start(L) {
    if (!(L >= 1 && L <= map.unlocked())) { sfx('bad'); return false; }
    closePanel();
    mapWrap.style.display = shop.style.display = 'none';
    if (!canvas) buildPlay();
    canvas.style.display = hud.style.display = msg.style.display = '';
    if (!ren) return false;
    level = genLevel(L); plats = level.plats;
    ren.setLook(lookNow()); ren.setRoom(buildRoom(level));
    falls = 0; ck = null; coins = level.coins.map(c => ({ x: c.x, y: c.y, got: false })); got = 0;
    spawn();
    trace = [0]; jumps = 0; began = Date.now();
    cam.x = st.x; cam.y = st.y;
    hint = L <= 3; say(hint ? 'Tap to jump. Tap again in the air.' : level.title);
    resize(); wake();
    return true;
  }
  function spawn() {
    if (set.checkpoint && ck) st = restState(plats, ck.plat, ck.x);
    else { st = restState(plats, 0, 0); coins.forEach(c => c.got = false); got = 0; ck = null; }
    mode = 'play'; settle = 9; combo = 0; slosh = 0; sloshV = 1.5; yaw = .5; bits = []; acc = 0; airSteps = 0;
    if (set.checkpoint && ck) { cam.x = st.x; cam.y = st.y; }
    paintHud();
  }
  function say(t) { msg.textContent = t || ''; msg.classList.toggle('off', !t); }
  function paintHud() {
    hudL.textContent = level.L + '. ' + level.title + (falls ? ' · falls ' + falls : '');
    hudC.innerHTML = '<span class="coin"></span>'; hudC.append(String(got));
    paintProg();
  }
  let progSeen = -1;
  function paintProg() {
    const p = Math.round(clamp(st.x / level.goalX, 0, 1) * 200) / 200;
    if (p !== progSeen) { progSeen = p; fill.style.transform = 'scaleX(' + p + ')'; }
  }

  function tap() {
    if (panel || dead) return;
    if (mode === 'fail') { if (failT > .22) retry(); return; }
    if (mode !== 'play') return;
    const second = !grounded(st);
    if (jump(st)) {
      if (!second) jumps++;
      sfx(second ? 'whoosh' : 'flip'); settle = 9; sloshV += second ? 5 : -5; squashV = second ? .6 : 1.2;
      if (!second) { airSteps = 0; for (let i = 0; i < 5; i++) puff(st.x, st.y, [1, 1, 1]); }
      if (hint && !second && level.L <= 3) say('Tap again to flip further');
      else say('');
    }
    wake();
  }
  function retry() { spawn(); say(''); sfx('tap'); wake(); }
  function puff(x, y, c) { bits.push({ x: x + (Math.random() - .5) * .4, y: y + .05, z: (Math.random() - .5) * .4, vx: (Math.random() - .5) * 1.6, vy: Math.random() * 1.4, vz: (Math.random() - .5) * 1.6, g: 3, s: .035 + Math.random() * .03, c, life: .45 }); }

  function stepGame() {
    if (!st.air) return;
    airSteps++;
    const e = step(st, plats);
    for (const c of coins) if (!c.got && !st.dead && Math.abs(c.x - st.x) < .5 && Math.abs(c.y - (st.y + .6)) < .72) { c.got = true; got++; sfx('pop'); paintHud(); for (let i = 0; i < 8; i++) puff(c.x, c.y, [1, .85, .2]); }
    if (!e) return;
    if (e === 'hit' || e === 'bonk') {
      const hard = clamp((st.impact - 1.6) / 9, 0, 1);
      settle = 0; squashV = -1 - hard * 3; sloshV += 3 + hard * 7;
      if (plats[st.plat].bounce) squashV *= 1.7;
      if (hard > .15 || e === 'bonk') { sfx(e === 'bonk' ? 'bad' : plats[st.plat].bounce ? 'tap' : 'place'); for (let i = 0; i < 6; i++) puff(st.x, st.y + .1, [1, 1, 1]); }
    } else if (e === 'land' || e === 'goal') {
      settle = 0;
      const a = Math.abs(wrap(st.ang)), up = a < .2, cap = a > PI - .3;
      combo = up ? combo + 1 : 0;
      if (cap) { got += 5; sfx('win'); say('Cap landing! +5'); }
      else if (up && combo > 1) { got += 1; sfx('good'); say(combo + ' in a row on its feet'); }
      else { sfx('tap'); say(''); }
      paintHud();
      trace.push(Math.round(clamp(st.x / level.goalX, 0, 1) * 100));
      ck = { plat: st.plat, x: clamp(st.x, plats[st.plat].x0 + R.IN, plats[st.plat].x1 - R.IN) };
      if (hint) { if (st.plat > 1) hint = false; else say('Tap to jump'); }
      if (e === 'goal') win();
    } else if (e === 'bounce') { squashV = -4; sfx('pop'); sloshV += 7; for (let i = 0; i < 9; i++) puff(st.x, st.y, [1, 1, 1]); }
    else if (e === 'floor') {
      if (mode === 'play') { mode = 'fail'; failT = 0; falls++; trace.push(set.checkpoint && ck ? trace[trace.length - 1] : 0); paintHud(); say('Tap to retry'); }
      sfx('bad'); squashV = -3; for (let i = 0; i < 14; i++) puff(st.x, 0, lookNow().water);
    }
  }
  function win() {
    mode = 'win'; say(''); sfx('win');
    const first = !((save.get('lv.stars', {}) || {})[level.L]);
    const earned = got + (first ? 5 : 0);
    save.set('coins', coinsHave() + earned);
    map.complete(level.L, 1);
    const best = ctx.best.get() | 0; if (level.L > best) ctx.best.set(level.L);
    for (let i = 0; i < 46; i++) bits.push({ x: st.x + (Math.random() - .5) * 2, y: st.y + .4 + Math.random(), z: (Math.random() - .5) * 1.2, vx: (Math.random() - .5) * 3, vy: 1.5 + Math.random() * 4, vz: (Math.random() - .5) * 2, g: 7, s: .05 + Math.random() * .04, c: BOOK[i % 7], life: 1.6 });
    const L = level.L;
    winT = setTimeout(() => {
      if (dead || mode !== 'win' || level.L !== L) return;
      closePanel();
      const secs = Math.round((Date.now() - began) / 1000), go = f => () => { sfx('tap'); f(); };
      rep = UI.report(root, {
        title: L === LEVELS ? 'All levels cleared' : 'Level ' + L + ' complete', sub: level.title,
        yLabel: 'Distance to the goal (%)', xLabel: 'Landings and falls', series: [{ name: 'Distance', color: '#38bdf8', data: trace }],
        stats: [['Jumps', jumps], ['Falls', falls], ['Time', Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0')], ['Coins earned', earned]],
        buttons: (L < LEVELS ? [{ label: 'Next level', primary: true, onClick: go(() => start(L + 1)) }] : []).concat([{ label: 'Replay', onClick: go(() => start(L)) }, { label: 'Levels', onClick: go(showMap) }])
      });
    }, 750);
  }
  let winT = 0;

  /* ---------- loop ---------- */
  function wake() { if (!raf && !dead && ren && level && mode !== 'map') { last = 0; raf = requestAnimationFrame(frame); } }
  function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  function resize() {
    if (!canvas || !ren) return;
    W = root.clientWidth; H = root.clientHeight;
    const s = set.sharp && !autoLow ? Math.min(1.5, window.devicePixelRatio || 1) : Math.min(1, window.devicePixelRatio || 1) * (autoLow && !set.sharp ? .75 : 1);
    const cw = Math.max(2, Math.round(W * s)), ch = Math.max(2, Math.round(H * s));
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    wake();
  }
  let combo = 0;
  function frame(now) {
    raf = 0;
    if (dead || mode === 'map') return;
    const raw = last ? (now - last) / 1000 : 1 / 60, dt = Math.min(.05, raw); last = now; time += dt;
    // drop the render scale if this device cannot keep up
    if (!autoLow && raw < .2) { frames++; if (raw > .027) slow++; if (frames >= 90) { if (slow > 45) { autoLow = true; resize(); } frames = slow = 0; } }
    if (!panel || mode === 'win') {
      acc += dt;
      while (acc >= R.DT) { stepGame(); acc -= R.DT; }
    }
    if (mode === 'fail') {
      failT += dt;
      if (failT > 1.8 && !panel) retry();
    }
    // wobble, squash, water
    settle += dt;
    squashV = squashV * Math.exp(-dt * 9);
    const squash = 1 + clamp(squashV * .045 * Math.cos(settle * 26), -.12, .08);
    sloshV += (-80 * slosh - 3.5 * sloshV) * dt; slosh = clamp(slosh + sloshV * dt, -.7, .7);
    for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life -= dt; if (b.life <= 0) { bits.splice(i, 1); continue; } b.vy -= b.g * dt; b.x += b.vx * dt; b.y = Math.max(.02, b.y + b.vy * dt); b.z += b.vz * dt; }
    const ang = st.ang, by = st.y, bx = st.x;
    if (st.air && !st.ground) yaw += dt * 1.6;
    // camera
    const rest = plats[st.plat] ? plats[st.plat].top : st.y;
    const ty = mode === 'fail' ? cam.y : clamp(rest * .6 + st.y * .4, .6, 5);
    const k = 1 - Math.exp(-dt * 7);
    cam.x += (st.x - cam.x) * k; cam.y += (ty - cam.y) * (1 - Math.exp(-dt * 3.5));
    // portrait looks more from behind so the path runs up the screen
    const asp = W / Math.max(1, H), tall = clamp((1.3 - asp) / .8, 0, 1);
    const az = .4 + tall * .52, el2 = .34 + tall * .1, dist = 10.4 + tall * 2.2, fov = (40 + tall * 10) * PI / 180;
    const ahead = 1.7 + (1 - tall) * .5;
    const at = [cam.x + ahead, cam.y + .55, 0];
    const eye = [at[0] - Math.sin(az) * Math.cos(el2) * dist, at[1] + Math.sin(el2) * dist, Math.cos(az) * Math.cos(el2) * dist];
    let floorY = 0;
    for (const p of plats) if (st.x >= p.x0 - R.EDGE && st.x <= p.x1 + R.EDGE && st.y >= p.top - .05) floorY = p.top;
    ren.draw({ eye, at, fov, bx, by, ang, yaw: st.air ? Math.sin(yaw) * .6 : .5, squash, slosh, floorY, coins, dots: [], bits, time });
    paintProg();
    // stop drawing once everything is still
    const moving = st.air || bits.length || mode === 'fail' || settle < 1.5 || Math.abs(slosh) > .01 || Math.abs(sloshV) > .08 || Math.abs(st.x - cam.x) > .005 || Math.abs(ty - cam.y) > .005;
    if (moving) raf = requestAnimationFrame(frame);
  }

  const onKey = e => {
    if (e.repeat || mode === 'map' || panel) return;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'Enter') { if (e.target && e.target.tagName === 'BUTTON' && e.code !== 'ArrowUp') return; e.preventDefault(); tap(); }
    else if (e.code === 'KeyR' && level) start(level.L);
  };
  const onVis = () => { last = 0; };
  window.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVis);
  ctx.onResize(() => { if (!dead && mode !== 'map') resize(); });

  showMap();
  how = UI.howTo(root, { title: 'How to play', key: 'bottle-flip-3d', steps: ['Tap to jump the bottle forward with a flip.', 'Tap again in the air for a second flip. The later you tap, the further you go.', 'Tipping over is fine. Just never hit the floor. Beds and sofas bounce you.', 'Landing on your base, or even your cap, wins bonus coins.', 'Reach the gold stand. After each level you get a graph of how it went.'] });

  return {
    destroy() {
      dead = true; stopLoop(); clearTimeout(winT);
      window.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onVis);
      if (how) how.close(); if (map) map.destroy(); if (ren) ren.destroy(); root.remove();
    },
    // used by the test harness
    debug: () => ({ mode, level: level && level.L, st: st && Object.assign({}, st), plats, airSteps, got, falls, running: !!raf, unlocked: map.unlocked() }),
    start
  };
}

/* ================= cover ================= */
function cover() {
  return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' +
    '<defs><linearGradient id="bf3w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fd8ff"/><stop offset="1" stop-color="#1a7be0"/></linearGradient>' +
    '<linearGradient id="bf3s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffc794"/><stop offset="1" stop-color="#e9795c"/></linearGradient></defs>' +
    '<rect width="512" height="512" fill="url(#bf3s)"/>' +
    '<path d="M0 372L512 300V512H0Z" fill="#a9714b"/><path d="M0 372L512 300v12L0 386Z" fill="#fff1de"/>' +
    '<path d="M0 430l512-86M0 500l512-100M150 512l362-90" stroke="#94603f" stroke-width="3" fill="none"/>' +
    '<rect x="300" y="40" width="150" height="150" rx="8" fill="#fff1de"/><rect x="312" y="52" width="126" height="126" fill="#8cc8ff"/><circle cx="405" cy="86" r="20" fill="#ffe27a"/><path d="M372 52v126M312 115h126" stroke="#fff1de" stroke-width="8"/>' +
    // table (near, left)
    '<ellipse cx="130" cy="468" rx="112" ry="20" fill="#000" opacity=".18"/>' +
    '<path d="M54 362v104h16V366zM192 372v100h16V370z" fill="#8a542f"/><path d="M28 340l66-30 154 12-52 38z" fill="#d79a62"/><path d="M28 340l168 20v22L28 362z" fill="#a8693c"/><path d="M196 360l52-38v22l-52 38z" fill="#8a542f"/>' +
    // sofa target (far, right)
    '<ellipse cx="408" cy="438" rx="104" ry="15" fill="#000" opacity=".18"/>' +
    '<path d="M326 420v18h14v-18zM474 420v18h14v-18z" fill="#4a2c22"/>' +
    '<rect x="330" y="284" width="154" height="94" rx="26" fill="#26766c"/>' +
    '<rect x="338" y="294" width="66" height="70" rx="16" fill="#35968a"/><rect x="410" y="294" width="66" height="70" rx="16" fill="#35968a"/>' +
    '<rect x="320" y="362" width="174" height="62" rx="14" fill="#23695f"/>' +
    '<rect x="330" y="350" width="76" height="30" rx="12" fill="#4bb3a4"/><rect x="408" y="350" width="76" height="30" rx="12" fill="#4bb3a4"/>' +
    '<rect x="304" y="332" width="34" height="92" rx="15" fill="#2f8f83"/><rect x="476" y="332" width="34" height="92" rx="15" fill="#2f8f83"/>' +
    // jump arc
    '<path d="M112 316C104 214 132 150 176 122M352 130C400 168 420 250 412 322" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-dasharray="2 28" fill="none"/>' +
    // bottle mid flip
    '<g transform="translate(260 180) rotate(38)">' +
    '<path d="M-25-132h50v24h-50z" fill="#1c55d8"/><path d="M-25-124h50M-25-116h50" stroke="#123c9e" stroke-width="3"/>' +
    '<path d="M-20-108h40v16c0 22 36 28 36 62v132q0 26-26 26h-60q-26 0-26-26V-30c0-34 36-40 36-62z" fill="#dff2ff" opacity=".55"/>' +
    '<path d="M-50 46C-30 22-6 62 18 40S44 40 50 28V100q0 22-22 22h-56q-22 0-22-22z" fill="url(#bf3w)"/>' +
    '<path d="M-56-14h112v56H-56z" fill="#fff"/><path d="M-56 4h112v18H-56z" fill="#1f86f0"/>' +
    '<path d="M-20-108h40v16c0 22 36 28 36 62v132q0 26-26 26h-60q-26 0-26-26V-30c0-34 36-40 36-62z" fill="none" stroke="#fff" stroke-width="5"/>' +
    '<path d="M-40-26v26M-40 56v50" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".85"/></g>' +
    '<path d="M168 96q-28 28-30 68M356 262q22-26 24-60" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity=".75"/>' +
    '<g fill="#ffcc33" stroke="#fff0a8" stroke-width="5"><circle cx="152" cy="150" r="17"/><circle cx="392" cy="232" r="17"/></g></svg>';
}

Arcade.register({
  id: 'bottle-flip',
  title: 'Bottle Flip',
  tagline: 'Flip across the room. Stick the landing.',
  how: 'Tap to jump with a flip, tap again in the air to flip further. Land upright on the furniture and reach the gold stand without touching the floor.',
  colors: ['#f08a5d', '#6a2c4a'],
  cat: 'arcade',
  kind: 'solo',
  players: { min: 1, max: 1 },
  modes: [],
  cover,
  mount,
  // pure logic, used by tests/bottle-flip.test.js
  sim: { R, LEVELS, PER, LOOKS, preview, genLevel, restState, bounceState, jump, step, simMove, movesFrom, plan, checkPlatform, buildRoom }
});
})();
