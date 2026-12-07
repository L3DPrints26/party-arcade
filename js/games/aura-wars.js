// Aura Wars: an Auralux-style swarm strategy game. Planets make lights; drag from a planet to send them.
(function () {
'use strict';
const W = 900, H = 1200, DT = 1 / 30;
const CLAIM = 30, HP = 30, UP = [0, 40, 60], RATE = [0, .9, 1.6, 2.4], SPEED = 95, HIT = 9, TOTAL = 360;
const WORLDS = 12;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sunR = s => (s.l >= 3 ? 52 : s.l === 2 ? 44 : 36) + (s.f ? 14 : 0);
const claimCost = s => s.f ? CLAIM * 2 : CLAIM;

function rng(seed) { let a = (seed >>> 0) || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- universes ---------- */
// each universe adds one new thing; the last ones mix them
const UNIVERSES = [
  { name: 'First Light', note: 'Learn to swarm', color: '#4fc3ff', has: [] },
  { name: 'The Walls', note: 'Lights must go around', color: '#c7ccd9', has: ['wall'] },
  { name: 'Heavy Gravity', note: 'Wells drag lights in', color: '#b085ff', has: ['well'] },
  { name: 'Push Back', note: 'Repulsors shove lights away', color: '#ff9f5a', has: ['push'] },
  { name: 'Black Holes', note: 'Get too close and they eat you', color: '#8e6bff', has: ['hole'] },
  { name: 'Wormholes', note: 'Shortcuts across the map', color: '#4dffd2', has: ['warp'] },
  { name: 'Solar Wind', note: 'Currents carry lights sideways', color: '#ffe066', has: ['wind'] },
  { name: 'Orbits', note: 'Planets keep moving', color: '#7ee081', has: ['orbit'] },
  { name: 'Nebula', note: 'Thick clouds slow you down', color: '#ff7ac8', has: ['cloud'] },
  { name: 'Turnstiles', note: 'Spinning walls', color: '#ff6b5e', has: ['spin'] },
  { name: 'Fortresses', note: 'Giant planets, hard to take, worth it', color: '#ffc857', has: ['fort', 'wall'] },
  { name: 'Pulsars', note: 'Regular blasts wipe out lights', color: '#66e0ff', has: ['pulsar'] },
  { name: 'The Dark', note: 'You only see near your own', color: '#8a93ad', has: ['fog', 'wall'] },
  { name: 'Flipping Gravity', note: 'Pull turns to push and back', color: '#d58cff', has: ['flip'] },
  { name: 'Chaos', note: 'Everything at once', color: '#ff4f6d', has: ['mix'] }
];
const MIXABLE = ['wall', 'well', 'push', 'hole', 'warp', 'wind', 'orbit', 'cloud', 'spin', 'fort', 'pulsar', 'flip'];
const PATTERNS = ['scatter', 'ring', 'lanes', 'diamond', 'cluster', 'bridge'];
const NAMES = ['Dawn', 'Ember', 'Halo', 'Drift', 'Crown', 'Rift', 'Beacon', 'Spiral', 'Vault', 'Tide', 'Summit', 'Core'];

function thingsOf(u, w) {
  const has = UNIVERSES[u - 1].has;
  if (has[0] !== 'mix') return has;
  const R = rng(77 + w * 31), pool = MIXABLE.slice(), out = [];
  for (let i = 0; i < 3 + (w > 6 ? 1 : 0); i++) out.push(pool.splice(Math.floor(R() * pool.length), 1)[0]);
  return out;
}

/* ---------- maps: every seat gets the same layout, turned round the middle ---------- */
function turner(seats) {
  const cx = W / 2, cy = H / 2;
  return (p, k) => {
    if (seats === 2) return k ? [W - p[0], H - p[1]] : [p[0], p[1]];
    const a = k * 2 * Math.PI / seats, dx = (p[0] - cx) / (cx - 90), dy = (p[1] - cy) / (cy - 90);
    return [cx + (dx * Math.cos(a) - dy * Math.sin(a)) * (cx - 90), cy + (dx * Math.sin(a) + dy * Math.cos(a)) * (cy - 90)];
  };
}
function layout(seats, neutrals, seed, pattern) {
  const R = rng(seed), cx = W / 2, cy = H / 2, turn = turner(seats);
  const home = seats === 2 ? [cx + (R() - .5) * 360, H - 130] : seats === 4 ? [130, H - 150] : [cx, H - 120];
  const suns = [], homes = [];
  for (let k = 0; k < seats; k++) { const p = turn(home, k); homes.push(suns.length); suns.push({ x: p[0], y: p[1] }); }
  const free = (p, gap) => p[0] > 80 && p[0] < W - 80 && p[1] > 80 && p[1] < H - 80 && suns.every(s => Math.hypot(s.x - p[0], s.y - p[1]) > gap);
  let made = 0;
  const add = p => {
    const set = [];
    for (let k = 0; k < seats; k++) set.push(turn(p, k));
    if (!set.every(q => free(q, 150)) || !set.every((a, i) => set.every((b, j) => i === j || Math.hypot(a[0] - b[0], a[1] - b[1]) > 150))) return false;
    set.forEach(q => suns.push({ x: q[0], y: q[1] })); made++; return true;
  };
  const jit = () => (R() - .5) * 60;
  const shapes = {
    ring: i => [cx + Math.cos(.35 + i * 2.8 / neutrals) * 330 + jit(), cy + Math.sin(.35 + i * 2.8 / neutrals) * 400],
    lanes: i => [(i % 2 ? 170 : W - 170) + jit(), cy + 90 + (i >> 1) * 190],
    diamond: i => [cx + [-300, 300, -150, 150, 0, -320][i % 6] + jit(), cy + [140, 140, 320, 320, 190, 400][i % 6]],
    cluster: i => [(R() < .5 ? 200 : W - 200) + (R() - .5) * 260, cy + 80 + R() * 380],
    bridge: i => [cx + (i % 2 ? 1 : -1) * (60 + i * 55) + jit(), cy + 100 + i * 75]
  };
  const shape = shapes[pattern];
  if (shape) for (let i = 0; i < neutrals * 3 && made < neutrals; i++) add(shape(i));
  for (let t = 0; t < 600 && made < neutrals; t++) add([90 + R() * (W - 180), cy + R() * (cy - 90)]);
  if (R() < .6 && free([cx, cy], 150)) suns.push({ x: cx, y: cy });
  return { suns: suns.map(s => ({ x: Math.round(s.x), y: Math.round(s.y), o: -1, l: 0, h: 0, u: 0, c: -1, a: 0, f: 0 })), homes };
}

// distance from point to a segment
function segDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, t = clamp(((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(px - x1 - dx * t, py - y1 - dy * t);
}
const crosses = (ax, ay, bx, by, w) => {
  const d = (x1, y1, x2, y2, x3, y3) => (x2 - x1) * (y3 - y1) - (y2 - y1) * (x3 - x1);
  const a = d(w[0], w[1], w[2], w[3], ax, ay), b = d(w[0], w[1], w[2], w[3], bx, by);
  if (a * b > 0) return false;
  return d(ax, ay, bx, by, w[0], w[1]) * d(ax, ay, bx, by, w[2], w[3]) <= 0;
};

// place walls, wells, holes and so on, mirrored like the planets and clear of them
function decorate(S, things, seats, seed, hard) {
  const R = rng(seed + 991), turn = turner(seats);
  const X = { walls: [], spins: [], wells: [], holes: [], warps: [], winds: [], clouds: [], pulsars: [], orbit: 0, flip: 0, fog: 0 };
  const taken = [];
  // find a spot whose mirror images are all clear of planets and other things
  const spot = (r, tries) => {
    for (let t = 0; t < (tries || 300); t++) {
      const p = [110 + R() * (W - 220), H / 2 - 60 + R() * (H / 2 - 200)];
      const set = [];
      for (let k = 0; k < seats; k++) set.push(turn(p, k));
      if (set.every(q => S.suns.every(s => Math.hypot(s.x - q[0], s.y - q[1]) > r + 62) && taken.every(o => Math.hypot(o[0] - q[0], o[1] - q[1]) > r + o[2] + 20))
        && set.every((a, i) => set.every((b, j) => i === j || Math.hypot(a[0] - b[0], a[1] - b[1]) > r * 2))) { set.forEach(q => taken.push([q[0], q[1], r])); return set.map(q => [Math.round(q[0]), Math.round(q[1])]); }
    }
    return null;
  };
  const count = 1 + (hard > .45 ? 1 : 0);
  for (const th of things) {
    if (th === 'wall') for (let i = 0; i < count + 1; i++) {
      const len = 150 + R() * 90 + hard * 60, c = spot(len / 2);
      if (!c) continue;
      const a = R() < .6 ? (R() - .5) * .5 : Math.PI / 2 + (R() - .5) * .5;
      c.forEach((q, k) => { const ang = a + k * (seats === 2 ? Math.PI : 2 * Math.PI / seats); X.walls.push([Math.round(q[0] - Math.cos(ang) * len / 2), Math.round(q[1] - Math.sin(ang) * len / 2), Math.round(q[0] + Math.cos(ang) * len / 2), Math.round(q[1] + Math.sin(ang) * len / 2)]); });
    }
    if (th === 'spin') for (let i = 0; i < count; i++) { const c = spot(110); if (c) { const sp = (.35 + hard * .4) * (R() < .5 ? -1 : 1), a = R() * 3; c.forEach(q => X.spins.push([q[0], q[1], 200, a, sp])); } }
    if (th === 'well' || th === 'flip') for (let i = 0; i < count; i++) { const c = spot(70); if (c) { const sign = th === 'flip' && i ? -1 : 1; c.forEach(q => X.wells.push([q[0], q[1], 210, (48 + hard * 18) * sign])); } if (th === 'flip') X.flip = 8; }
    if (th === 'push') for (let i = 0; i < count; i++) { const c = spot(70); if (c) c.forEach(q => X.wells.push([q[0], q[1], 190, -(55 + hard * 20)])); }
    if (th === 'hole') for (let i = 0; i < count; i++) { const c = spot(70); if (c) c.forEach(q => X.holes.push([q[0], q[1], 34 + Math.round(hard * 12)])); }
    if (th === 'warp') for (let i = 0; i < count; i++) {
      const a = spot(46), b = spot(46);
      if (a && b) a.forEach((q, k) => X.warps.push([q[0], q[1], b[(k + (seats === 2 ? 1 : 0)) % b.length][0], b[(k + (seats === 2 ? 1 : 0)) % b.length][1]]));
    }
    if (th === 'wind') { const y = Math.round(H / 2 + 120 + R() * 160), f = (40 + hard * 25) * (R() < .5 ? -1 : 1); X.winds.push([0, y, W, 150, f, 0], [0, H - y - 150, W, 150, -f, 0]); }
    if (th === 'cloud') for (let i = 0; i < count + 1; i++) { const c = spot(90) || spot(60); if (c) c.forEach(q => X.clouds.push([q[0], q[1], 125])); }
    if (th === 'pulsar') { const c = spot(60); if (c) c.forEach((q, k) => X.pulsars.push([q[0], q[1], 190, Math.round((9 - hard * 3) * 10) / 10, k * 2])); }
    if (th === 'orbit') {
      X.orbit = 1;
      S.suns.forEach(s => { if (s.o >= 0) return; const dx = s.x - W / 2, dy = s.y - H / 2, d = Math.hypot(dx, dy); if (d > 40 && d < W / 2 - 60) s.orb = [d, Math.atan2(dy, dx), (.05 + hard * .05)]; else if (d > 40) s.orb = [s.x, s.y, .5, 60]; });
    }
    if (th === 'fort') {
      const mid = S.suns.filter(s => s.o < 0).sort((a, b) => Math.hypot(a.x - W / 2, a.y - H / 2) - Math.hypot(b.x - W / 2, b.y - H / 2));
      const d0 = mid.length ? Math.hypot(mid[0].x - W / 2, mid[0].y - H / 2) : 0;
      mid.forEach(s => { if (Math.hypot(s.x - W / 2, s.y - H / 2) < d0 + 12) s.f = 1; });
    }
    if (th === 'fog') X.fog = 1;
  }
  S.x = X;
}
// walls right now, spinning ones included
function wallsOf(S) {
  const X = S.x;
  if (!X.spins.length) return X.walls;
  return X.walls.concat(X.spins.map(p => { const a = p[3] + p[4] * S.t, dx = Math.cos(a) * p[2] / 2, dy = Math.sin(a) * p[2] / 2; return [p[0] - dx, p[1] - dy, p[0] + dx, p[1] + dy]; }));
}
// where a light should head this instant to get to (gx, gy)
function route(S, walls, u, gx, gy) {
  let tx = gx, ty = gy;
  const X = S.x;
  if (X.warps.length && !(u[8] > S.t)) {
    let best = Math.hypot(gx - u[0], gy - u[1]) * .75;
    for (const w of X.warps) { const d = Math.hypot(w[0] - u[0], w[1] - u[1]) + Math.hypot(gx - w[2], gy - w[3]); if (d < best) { best = d; tx = w[0]; ty = w[1]; } }
  }
  for (let pass = 0; pass < 2; pass++) {
    let hit = null, near = 1e9;
    for (const w of walls) if (crosses(u[0], u[1], tx, ty, w)) { const d = segDist(u[0], u[1], w[0], w[1], w[2], w[3]); if (d < near) { near = d; hit = w; } }
    if (!hit) break;
    const len = Math.hypot(hit[2] - hit[0], hit[3] - hit[1]) || 1, ex = (hit[2] - hit[0]) / len * 30, ey = (hit[3] - hit[1]) / len * 30;
    const a = [hit[0] - ex, hit[1] - ey], b = [hit[2] + ex, hit[3] + ey];
    const cost = p => Math.hypot(p[0] - u[0], p[1] - u[1]) + Math.hypot(tx - p[0], ty - p[1]) + (p[0] < 8 || p[0] > W - 8 || p[1] < 8 || p[1] > H - 8 ? 1e5 : 0);
    const q = cost(a) < cost(b) ? a : b;
    tx = q[0]; ty = q[1];
  }
  for (const h of X.holes) {
    const keep = h[2] + 34;
    if (segDist(h[0], h[1], u[0], u[1], tx, ty) >= keep || Math.hypot(tx - h[0], ty - h[1]) < keep) continue;
    const dx = tx - u[0], dy = ty - u[1], d = Math.hypot(dx, dy) || 1, side = (h[0] - u[0]) * dy - (h[1] - u[1]) * dx > 0 ? 1 : -1;
    tx = h[0] - dy / d * side * (keep + 24); ty = h[1] + dx / d * side * (keep + 24);
  }
  return [tx, ty];
}

/* ---------- rules ---------- */
// a light: [x, y, owner, goal x, goal y, goal planet, vx, vy, warp cooldown, planet it circles, id, bounce until]
const AGGRO = 90, LEASH = 190, BOUNCE = .45;
function create(n, active, cfg) {
  const seats = Math.max(2, active.length), m = layout(seats, cfg.neutrals, cfg.seed, cfg.pattern);
  const S = { t: 0, n, suns: m.suns, u: [], live: Array(n).fill(false), cap: Math.floor(TOTAL / seats), rate: cfg.rate || 1, boost: cfg.boost || [], limit: cfg.limit || 420, w: null, bot: Array(n).fill(0), seen: Array(n).fill(0), alarm: null, fx: [], fxn: 0, seed: cfg.seed, k: 0 };
  active.forEach((p, i) => { S.suns[m.homes[i]].o = p; });
  decorate(S, cfg.things || [], seats, cfg.seed, cfg.hard || 0);
  active.forEach((p, i) => {
    const s = S.suns[m.homes[i]];
    s.o = p; s.l = 1; s.h = HP; S.live[p] = true;
    for (let j = 0; j < 24; j++) spawn(S, p, m.homes[i]);
  });
  return S;
}
function jitter(S) { S.k = (S.k + 1) % 100000; const a = S.k * 2.39996, r = 8 + (S.k * 37 % 46); return [Math.cos(a) * r, Math.sin(a) * r]; }
// where a light circling planet s belongs at time t: three tilted ellipses, like an atom
function orbitPoint(s, id, t) {
  const ring = id % 3, rot = ring * Math.PI / 3 + .5, a = sunR(s) + 30 + (id % 4) * 3, b = a * .38;
  const th = id * 2.39996 + t * (ring === 1 ? -1.05 : 1.05), x = Math.cos(th) * a, y = Math.sin(th) * b;
  return [s.x + x * Math.cos(rot) - y * Math.sin(rot), s.y + x * Math.sin(rot) + y * Math.cos(rot)];
}
function spawn(S, p, i) {
  const s = S.suns[i];
  jitter(S);
  const id = S.k, q = orbitPoint(s, id, S.t);
  S.u.push([(s.x + q[0]) / 2, (s.y + q[1]) / 2, p, q[0], q[1], -1, 0, 0, 0, i, id, 0]);
}
const countOf = (S, p) => { let c = 0; for (const u of S.u) if (u[2] === p) c++; return c; };

// send lights of player p: those circling the planets in a.from, plus those within a.r of (a.x, a.y)
function order(S, p, a) {
  if (!a || a.k !== 'go' || S.w !== null || !S.live[p]) return false;
  const r = a.r || 0, from = Array.isArray(a.from) ? a.from.slice(0, 40) : [];
  if (![a.x || 0, a.y || 0, r, a.tx, a.ty].every(Number.isFinite) || r < 0 || r > 3000) return false;
  const tx = clamp(a.tx, 0, W), ty = clamp(a.ty, 0, H), part = clamp(Number.isFinite(a.part) ? a.part : 1, .05, 1);
  let target = Number.isInteger(a.to) && S.suns[a.to] ? a.to : -1;
  if (target < 0) for (let i = 0; i < S.suns.length; i++) { const s = S.suns[i]; if (Math.hypot(s.x - tx, s.y - ty) < sunR(s) + 22) { target = i; break; } }
  let all = 0;
  const mine = [];
  for (const u of S.u) {
    if (u[2] !== p) continue;
    all++;
    if ((u[9] >= 0 && from.indexOf(u[9]) >= 0) || (r > 0 && (u[0] - a.x) ** 2 + (u[1] - a.y) ** 2 <= r * r)) mine.push(u);
  }
  const take = Math.round(mine.length * part);
  if (!take) return false;
  for (let i = 0; i < take; i++) {
    const u = mine[i], j = jitter(S);
    if (target >= 0) { const s = S.suns[target]; u[3] = s.x + j[0] * .3; u[4] = s.y + j[1] * .3; }
    else { u[3] = clamp(tx + j[0] * .8, 3, W - 3); u[4] = clamp(ty + j[1] * .8, 3, H - 3); }
    u[5] = target; u[9] = -1; u[11] = 0;
  }
  // a big move leaves home open, and the computer may notice
  if (take >= Math.max(14, all * .45)) S.alarm = { p, id: (S.alarm ? S.alarm.id : 0) + 1, t: S.t, to: target };
  return true;
}
// a light reaches the planet it was sent to: returns true when it is used up
function arrive(S, u, s) {
  const p = u[2];
  if (s.o === p) {
    if (s.h < HP) { s.h++; return true; }
    if (s.l < 3) { if (++s.u >= UP[s.l]) { s.l++; s.u = 0; s.a = S.t; } return true; }
    return false;
  }
  if (s.o >= 0) { s.u = 0; if (--s.h <= 0) { s.o = -1; s.l = 0; s.h = 0; s.c = -1; s.a = S.t; } return true; }
  if (s.c !== p && s.h > 0) { s.h--; return true; }
  s.c = p;
  if (++s.h >= claimCost(s)) { s.o = p; s.l = 1; s.h = HP; s.u = 0; s.a = S.t; }
  return true;
}
const burst = (S, u) => { S.fx.push([u[0] | 0, u[1] | 0, u[2], ++S.fxn, S.t]); };
function advance(S, dt) {
  if (S.w !== null) return S;
  S.t += dt;
  const dead = new Set(), have = Array(S.n).fill(0);
  for (const u of S.u) have[u[2]]++;
  const X = S.x;
  if (X.orbit) for (const s of S.suns) {
    if (!s.orb) continue;
    const ox = s.x, oy = s.y, o = s.orb;
    if (o.length === 3) { const a = o[1] + o[2] * S.t; s.x = W / 2 + Math.cos(a) * o[0]; s.y = H / 2 + Math.sin(a) * o[0]; }
    else s.x = o[0] + Math.sin(S.t * o[2]) * o[3] * (o[0] < W / 2 ? 1 : -1);
    s.dx = s.x - ox; s.dy = s.y - oy;
  }
  S.suns.forEach((s, i) => {
    if (s.o < 0) return;
    s.p = (s.p || 0) + dt * RATE[s.l] * (s.f ? 1.8 : 1) * S.rate * (1 + (S.boost[s.o] || 0));
    while (s.p >= 1) { s.p -= 1; if (have[s.o] < S.cap) { spawn(S, s.o, i); have[s.o]++; } }
  });
  const walls = wallsOf(S), flip = X.flip && Math.floor(S.t / X.flip) % 2 ? -1 : 1;
  const blast = X.pulsars.filter(p => Math.floor((S.t + p[4]) / p[3]) !== Math.floor((S.t - dt + p[4]) / p[3]));
  const around = new Map();
  for (const u of S.u) { const key = (u[0] / AGGRO | 0) + 64 * (u[1] / AGGRO | 0); let g = around.get(key); if (!g) around.set(key, g = []); g.push(u); }
  // the closest enemy an idle light can see
  const spotted = u => {
    const cx = u[0] / AGGRO | 0, cy = u[1] / AGGRO | 0;
    let best = null, near = AGGRO * AGGRO;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const g = around.get(cx + i + 64 * (cy + j));
      if (g) for (const v of g) if (v[2] !== u[2]) { const d = (v[0] - u[0]) ** 2 + (v[1] - u[1]) ** 2; if (d < near) { near = d; best = v; } }
    }
    return best;
  };
  const cell = 24, grid = new Map();
  for (const u of S.u) {
    const ox = u[0], oy = u[1];
    let speed = SPEED;
    for (const c of X.clouds) if ((u[0] - c[0]) ** 2 + (u[1] - c[1]) ** 2 < c[2] * c[2]) { speed = SPEED * .42; break; }
    if (u[9] >= 0) { const o = S.suns[u[9]].o; if (o >= 0 && o !== u[2]) { u[9] = -1; u[3] = u[0]; u[4] = u[1]; } }
    let goalX = u[3], goalY = u[4], top = speed, ease = 3, chasing = false;
    if (u[11] > S.t && u[9] >= 0) {
      // pushed into a full planet: spring back out
      const a = u[10] * 2.39996, v = 230 * (u[11] - S.t) / BOUNCE;
      u[0] += Math.cos(a) * v * dt; u[1] += Math.sin(a) * v * dt;
      goalX = u[0]; goalY = u[1];
    } else if (u[5] >= 0) {
      const s = S.suns[u[5]]; goalX = u[3] = s.x; goalY = u[4] = s.y;
    } else {
      const home = u[9] >= 0 ? S.suns[u[9]] : null, foe = spotted(u);
      if (foe && Math.hypot(foe[0] - (home ? home.x : u[3]), foe[1] - (home ? home.y : u[4])) < LEASH) { goalX = foe[0]; goalY = foe[1]; ease = 12; chasing = true; }
      else if (home) { const q = orbitPoint(home, u[10], S.t); goalX = u[3] = q[0]; goalY = u[4] = q[1]; top = speed * 1.35; ease = 9; }
    }
    const dx = goalX - u[0], dy = goalY - u[1], d = Math.hypot(dx, dy);
    if (d > (u[9] >= 0 || chasing ? .5 : 3)) {
      const far = d > 70 || u[5] >= 0;
      const t = far && (walls.length || X.warps.length || X.holes.length) ? route(S, walls, u, goalX, goalY) : [goalX, goalY];
      const ax = t[0] - u[0], ay = t[1] - u[1], ad = Math.hypot(ax, ay) || 1, v = Math.min(top, d * ease + (u[9] >= 0 ? 4 : 12));
      u[0] += ax / ad * Math.min(ad, v * dt); u[1] += ay / ad * Math.min(ad, v * dt);
    } else if (u[5] < 0 && u[9] < 0 && !chasing) {
      // arrived out in space: settle round one of your planets if it is close, otherwise float
      for (let i = 0; i < S.suns.length; i++) { const s = S.suns[i]; if (s.o === u[2] && (s.x - u[0]) ** 2 + (s.y - u[1]) ** 2 < (sunR(s) + 95) ** 2) { u[9] = i; break; } }
      if (u[9] < 0) { const j = jitter(S); u[3] += j[0] * .12; u[4] += j[1] * .12; }
    }
    // loose lights ride along with a moving planet they are heading round
    for (const g of X.wells) {
      const gx = g[0] - u[0], gy = g[1] - u[1], gd = Math.hypot(gx, gy);
      if (gd < g[2] && gd > 6) { const f = g[3] * flip * (1 - gd / g[2]) * dt / gd; u[0] += gx * f; u[1] += gy * f; }
    }
    for (const w of X.winds) if (u[1] > w[1] && u[1] < w[1] + w[3] && d > 8) u[0] += w[4] * dt;
    let eaten = false;
    for (const h of X.holes) {
      const gx = h[0] - u[0], gy = h[1] - u[1], gd = Math.hypot(gx, gy);
      if (gd < h[2]) eaten = true;
      else if (gd < h[2] * 4) { const f = 30 * (1 - gd / (h[2] * 4)) * dt / gd; u[0] += gx * f; u[1] += gy * f; }
    }
    for (const p of blast) if ((u[0] - p[0]) ** 2 + (u[1] - p[1]) ** 2 < p[2] * p[2]) eaten = true;
    if (eaten) { dead.add(u); burst(S, u); continue; }
    if (u[0] < 3) u[0] = 3; else if (u[0] > W - 3) u[0] = W - 3;
    if (u[1] < 3) u[1] = 3; else if (u[1] > H - 3) u[1] = H - 3;
    // walls are solid: slide along instead of passing through
    for (const w of walls) if (crosses(ox, oy, u[0], u[1], w)) {
      const len = Math.hypot(w[2] - w[0], w[3] - w[1]) || 1, tx = (w[2] - w[0]) / len, ty = (w[3] - w[1]) / len;
      const along = (u[0] - ox) * tx + (u[1] - oy) * ty;
      u[0] = ox + tx * along; u[1] = oy + ty * along;
      if (crosses(ox, oy, u[0], u[1], w)) { u[0] = ox; u[1] = oy; }
      break;
    }
    if (X.warps.length && !(u[8] > S.t) && u[9] < 0) for (const w of X.warps) {
      if ((u[0] - w[0]) ** 2 + (u[1] - w[1]) ** 2 > 900) continue;
      const aimed = u[5] < 0 && Math.hypot(u[3] - w[0], u[4] - w[1]) < 90, j = jitter(S);
      u[0] = w[2] + j[0] * .4; u[1] = w[3] + j[1] * .4; u[8] = S.t + 2;
      if (aimed) { u[3] = w[2] + j[0] * 1.6; u[4] = w[3] + j[1] * 1.6; }
      break;
    }
    u[6] = (u[0] - ox) / dt; u[7] = (u[1] - oy) / dt;
    if (Math.abs(u[6]) > 300 || Math.abs(u[7]) > 300) u[6] = u[7] = 0;
    if (u[5] >= 0) {
      const i = u[5], s = S.suns[i], full = s.o === u[2] && s.h >= HP && s.l >= 3;
      if (Math.hypot(s.x - u[0], s.y - u[1]) < sunR(s) * (full ? .3 : .8)) {
        if (arrive(S, u, s)) { dead.add(u); continue; }
        u[5] = -1; u[9] = i; u[11] = S.t + BOUNCE;
      }
    }
    const key = (u[0] / cell | 0) + 64 * (u[1] / cell | 0);
    let g = grid.get(key); if (!g) grid.set(key, g = []); g.push(u);
  }
  // two enemy lights that touch both disappear
  for (const [key, g] of grid) for (const u of g) {
    if (dead.has(u)) continue;
    outer: for (const off of [0, 1, 63, 64, 65]) {
      const o = grid.get(key + off); if (!o) continue;
      for (const v of o) if (v[2] !== u[2] && !dead.has(v) && Math.abs(u[0] - v[0]) < HIT && Math.abs(u[1] - v[1]) < HIT) { dead.add(u); dead.add(v); burst(S, u); break outer; }
    }
  }
  if (dead.size) S.u = S.u.filter(u => !dead.has(u));
  while (S.fx.length && (S.fx[0][4] < S.t - .25 || S.fx.length > 60)) S.fx.shift();
  // who is still in it
  for (let p = 0; p < S.n; p++) if (S.live[p] && !S.suns.some(s => s.o === p) && countOf(S, p) < 1) S.live[p] = false;
  const left = S.live.map((v, i) => v ? i : -1).filter(i => i >= 0);
  if (left.length <= 1) S.w = left.length ? left[0] : -1;
  else if (S.t >= S.limit) {
    const score = p => S.suns.reduce((n, s) => n + (s.o === p ? s.l * 60 : 0), 0) + countOf(S, p);
    const best = left.slice().sort((a, b) => score(b) - score(a));
    S.w = score(best[0]) === score(best[1]) ? -1 : best[0];
  }
  return S;
}

/* ---------- computer player ---------- */
const BRAIN = [null, { every: 5, part: .45, slip: .6, raid: 0 }, { every: 3.4, part: .6, slip: .35, raid: 45 }, { every: 2.2, part: .75, slip: .15, raid: 65 }, { every: 1.4, part: .85, slip: .05, raid: 80 }, { every: .9, part: .95, slip: 0, raid: 90 }];
// someone just sent a big group away: hit their emptiest planet from one of ours close by
function raid(S, p, victim, busy) {
  const guard = S.suns.map(() => 0), force = S.suns.map(() => 0);
  for (const u of S.u) {
    if (u[2] === p) { if (u[9] >= 0) force[u[9]]++; }
    else if (u[2] === victim && u[5] < 0 && (u[9] >= 0 || Math.abs(u[3] - u[0]) + Math.abs(u[4] - u[1]) < 50)) for (let i = 0; i < S.suns.length; i++) if (Math.abs(u[0] - S.suns[i].x) < 120 && Math.abs(u[1] - S.suns[i].y) < 120) guard[i]++;
  }
  let best = null, score = 1e9;
  S.suns.forEach((t, j) => {
    if (t.o !== victim || j === busy) return;
    S.suns.forEach((s, i) => {
      if (force[i] < 10 || force[i] < guard[j] + 6) return;
      const v = Math.hypot(s.x - t.x, s.y - t.y) + guard[j] * 14 - force[i] * 2;
      if (v < score) { score = v; best = { k: 'go', from: [i], to: j, tx: t.x, ty: t.y, part: .9 }; }
    });
  });
  return best;
}
function think(S, p, diff) {
  const level = clamp(diff | 0 || 3, 1, 5), B = BRAIN[level];
  if (S.w !== null || !S.live[p]) return null;
  const al = S.alarm;
  if (B.raid && al && al.p !== p && S.seen[p] !== al.id && S.t - al.t > 1.4 - level * .22 && S.t - al.t < 3) {
    S.seen[p] = al.id;
    if ((al.id * 37 + p * 53 + S.seed) % 100 < B.raid) { const a = raid(S, p, al.p, al.to); if (a) return a; }
  }
  if (S.t < S.bot[p]) return null;
  S.bot[p] = S.t + B.every * (.8 + ((S.k * 13 + p * 7) % 10) / 25);
  const mine = S.u.filter(u => u[2] === p);
  if (mine.length < 8) return null;
  // the biggest group is the one around the planet or point with most lights nearby
  let from = null, most = 0;
  for (let i = 0; i < mine.length; i += Math.max(1, mine.length / 12 | 0)) {
    const a = mine[i]; let c = 0;
    for (const b of mine) if (Math.abs(a[0] - b[0]) < 110 && Math.abs(a[1] - b[1]) < 110) c++;
    if (c > most) { most = c; from = a; }
  }
  // full up, or far ahead: throw everything at the weakest enemy planet
  const theirs = S.u.length - mine.length;
  if (level >= 2 && (mine.length > S.cap * .8 || mine.length > theirs * 1.8 + 30)) {
    let weak = null, w = 1e9;
    for (const s of S.suns) if (s.o >= 0 && s.o !== p) { const v = s.h + s.l * 15 + Math.hypot(s.x - mine[0][0], s.y - mine[0][1]) * .04; if (v < w) { w = v; weak = s; } }
    if (!weak) { const u = S.u.find(x => x[2] !== p); if (u) weak = { x: u[0], y: u[1] }; }
    if (weak) return { k: 'go', x: W / 2, y: H / 2, r: 3000, tx: weak.x, ty: weak.y, part: level >= 4 ? .95 : .8 };
  }
  const send = most * B.part;
  let best = null, score = -1e9, bestGuard = 0;
  for (const s of S.suns) {
    const d = Math.hypot(s.x - from[0], s.y - from[1]);
    let guard = 0;
    for (const u of S.u) if (u[2] !== p && Math.abs(u[0] - s.x) < 100 && Math.abs(u[1] - s.y) < 100) guard++;
    let v;
    if (s.o === p) {
      if (guard > 6) v = 120 + guard;                          // defend
      else if (s.h < HP) v = 55;
      else if (s.l < 3) v = send >= 14 ? 62 - s.l * 8 : -50;   // upgrade
      else continue;
    } else if (s.o < 0) v = 90 - (claimCost(s) - s.h) * .3 - guard + (send > claimCost(s) - s.h ? 25 : -20) + (s.f ? 12 : 0);
    else v = (send > s.h + guard + 6 ? 110 : 10) - s.h * .4 - guard - s.l * 4;
    v -= d * .07;
    if (B.slip) v += (((S.k + s.x * 7 + s.y) % 101) / 101 - .5) * 220 * B.slip;
    if (v > score) { score = v; best = s; bestGuard = guard; }
  }
  // nobody left to take on a planet: hunt the stray lights
  if (!S.suns.some(s => s.o !== p)) best = null;
  const foe = S.u.find(u => u[2] !== p);
  let t = best || (foe ? { x: foe[0], y: foe[1] } : null);
  if (!t) return null;
  // defending means standing guard beside the planet, not feeding it
  if (best && best.o === p && bestGuard > 6) t = { x: best.x, y: clamp(best.y + (best.y > H / 2 ? -1 : 1) * (sunR(best) + 45), 5, H - 5) };
  return { k: 'go', from: from[9] >= 0 ? [from[9]] : [], x: from[0], y: from[1], r: from[9] >= 0 ? 60 : 150, tx: t.x, ty: t.y, part: B.part };
}

/* ---------- what the screen needs (small, for the network) ---------- */
function snapshot(S) {
  const u = new Array(S.u.length * 6), coming = S.suns.map(() => Array(S.n).fill(0));
  for (let i = 0, j = 0; i < S.u.length; i++) {
    const a = S.u[i];
    u[j++] = Math.round(a[0]); u[j++] = Math.round(a[1]); u[j++] = a[6] | 0; u[j++] = a[7] | 0; u[j++] = a[2]; u[j++] = a[9];
    if (a[5] >= 0) coming[a[5]][a[2]]++;
  }
  const X = S.x;
  return { t: Math.round(S.t * 100) / 100, n: S.n, u, w: S.w, live: S.live, limit: S.limit,
    suns: S.suns.map((s, i) => [s.x | 0, s.y | 0, s.o, s.l, s.h, s.u, s.c, s.f, coming[i]]),
    fx: S.fx.map(f => [f[0], f[1], f[2], f[3]]),
    x: { walls: wallsOf(S).map(w => w.map(Math.round)), wells: X.wells, holes: X.holes, warps: X.warps, winds: X.winds, clouds: X.clouds, pulsars: X.pulsars, flip: X.flip, fog: X.fog } };
}

/* ---------- worlds ---------- */
function worldInfo(u, w) {
  u = clamp(u | 0, 1, UNIVERSES.length); w = clamp(w | 0, 1, WORLDS);
  const hard = ((u - 1) * WORLDS + w - 1) / (UNIVERSES.length * WORLDS - 1);
  const foes = u === 1 ? 1 : 1 + (w % 4 === 0 ? 1 : 0) + (w === WORLDS && u > 6 ? 1 : 0);
  const diff = clamp(1 + Math.floor((u - 1) / 4) + (w > 8 ? 1 : 0), 1, 5);
  const neutrals = foes === 1 ? (u === 1 && w < 4 ? 2 : 3 + (w * 7 + u) % 4) : 2 + (w + u) % 2;
  return { u, w, name: NAMES[w - 1], foes, diff, neutrals, hard, seed: 4000 + u * 977 + w * 131, pattern: PATTERNS[(u + w * 5) % PATTERNS.length], things: thingsOf(u, w),
    boost: clamp((hard - .45) * .3, 0, .15), head: u === 1 && w <= 3 ? .35 : 0 };
}
function worldState(u, w) {
  const c = worldInfo(u, w), n = c.foes + 1, boost = Array(n).fill(c.boost);
  boost[0] = c.head;
  return create(n, [...Array(n).keys()], { neutrals: c.neutrals, seed: c.seed, boost, limit: 600, things: c.things, pattern: c.pattern, hard: c.hard });
}

// small picture of a world's layout
function preview(u, w) {
  const S = worldState(u, w), X = S.x, C = ['#4fc3ff', '#ff6b5e', '#ffd23f', '#7ee081'];
  const id = 'aw' + u + '-' + w;
  let o = '<defs>' + C.concat('#7d86a0').map((c, i) => `<radialGradient id="${id}p${i}" cx=".34" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".28" stop-color="${c}"/><stop offset="1" stop-color="#10121d"/></radialGradient>`).join('') + `<radialGradient id="${id}g"><stop offset=".35" stop-color="${UNIVERSES[u - 1].color}" stop-opacity=".28"/><stop offset="1" stop-color="${UNIVERSES[u - 1].color}" stop-opacity="0"/></radialGradient></defs><circle cx="620" cy="360" r="520" fill="url(#${id}g)"/>`;
  const star = rng(u * 100 + w);
  for (let i = 0; i < 40; i++) o += `<circle cx="${star() * W | 0}" cy="${star() * H | 0}" r="${2 + star() * 3 | 0}" fill="#cfd8ff" opacity=".5"/>`;
  for (const c of X.clouds) o += `<circle cx="${c[0]}" cy="${c[1]}" r="${c[2]}" fill="#ff7ac8" opacity=".2"/>`;
  for (const v of X.winds) o += `<rect x="0" y="${v[1]}" width="${W}" height="${v[3]}" fill="#ffe066" opacity=".14"/>`;
  for (const g of X.wells) o += `<circle cx="${g[0]}" cy="${g[1]}" r="${g[2] * .6}" fill="none" stroke="${g[3] > 0 ? '#b085ff' : '#ff9f5a'}" stroke-width="12" stroke-dasharray="24 22"/>`;
  for (const h of X.holes) o += `<circle cx="${h[0]}" cy="${h[1]}" r="${h[2] + 14}" fill="#000" stroke="#8e6bff" stroke-width="14"/>`;
  for (const p of X.pulsars) o += `<circle cx="${p[0]}" cy="${p[1]}" r="30" fill="#66e0ff"/><circle cx="${p[0]}" cy="${p[1]}" r="${p[2]}" fill="none" stroke="#66e0ff" stroke-width="6" opacity=".4"/>`;
  for (const p of X.warps) o += `<circle cx="${p[0]}" cy="${p[1]}" r="30" fill="none" stroke="#4dffd2" stroke-width="14"/>`;
  for (const l of wallsOf(S)) o += `<line x1="${l[0].toFixed(0)}" y1="${l[1].toFixed(0)}" x2="${l[2].toFixed(0)}" y2="${l[3].toFixed(0)}" stroke="#c7ccd9" stroke-width="20" stroke-linecap="round"/>`;
  for (const s of S.suns) {
    if (s.o >= 0) for (let k = 0; k < 3; k++) o += `<ellipse cx="${s.x}" cy="${s.y}" rx="92" ry="34" fill="none" stroke="${C[s.o]}" stroke-width="6" opacity=".7" transform="rotate(${k * 60 + 28} ${s.x} ${s.y})"/>`;
    o += `<circle cx="${s.x}" cy="${s.y}" r="${s.o >= 0 ? 52 : s.f ? 60 : 38}" fill="url(#${id}p${s.o >= 0 ? s.o : 4})"/>`;
    if (s.f) o += `<circle cx="${s.x}" cy="${s.y}" r="78" fill="none" stroke="#ffc857" stroke-width="12"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${o}</svg>`;
}

/* ---------- screen ---------- */
Arcade.css(`
.g-aura-wars{position:absolute;inset:0;overflow:hidden;background:#07080d;touch-action:none;user-select:none;-webkit-user-select:none}
.g-aura-wars canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.g-aura-wars .top{position:absolute;left:8px;right:8px;top:8px;display:flex;gap:6px;align-items:center;justify-content:space-between;pointer-events:none;color:#fff;font:700 13px/1.3 system-ui,sans-serif}
.g-aura-wars .top button{pointer-events:auto;min-height:40px;padding:0 14px;border-radius:10px;border:1px solid #333a4d;background:#12141d;color:#fff;font:700 13px system-ui,sans-serif}
.g-aura-wars .score{display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end}
.g-aura-wars .score i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px}
.g-aura-wars .tip{position:absolute;left:12px;right:12px;bottom:12px;padding-right:100px;text-align:center;color:#c9d0e4;font:600 14px system-ui,sans-serif;pointer-events:none}
.g-aura-wars .all{position:absolute;right:10px;bottom:10px;min-height:40px;padding:0 14px;border-radius:10px;border:1px solid #333a4d;background:#12141d;color:#fff;font:700 13px system-ui,sans-serif;cursor:pointer}
.g-aura-wars canvas{cursor:pointer}
.g-aura-wars .over{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(4,5,10,.75);padding:20px}
.g-aura-wars .card{width:100%;max-width:320px;display:grid;gap:10px;text-align:center;color:#fff;background:#12141d;border:1px solid #333a4d;border-radius:16px;padding:22px;font:600 14px system-ui,sans-serif}
.g-aura-wars .card h3{margin:0;font-size:24px}
.g-aura-pick{position:absolute;inset:0;overflow-y:auto;background:#07080d;color:#fff;padding:14px 14px 40px;font-family:system-ui,sans-serif}
.g-aura-pick .in{max-width:900px;margin:0 auto}
.g-aura-pick header{display:flex;align-items:center;gap:12px;margin-bottom:14px}
.g-aura-pick h2{margin:0;font-size:22px}.g-aura-pick header p{margin:2px 0 0;font-size:13px;color:#9aa3bb}
.g-aura-pick header button{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid #333a4d;background:#12141d;color:#fff;font:700 13px system-ui,sans-serif}
.g-aura-pick .list{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.g-aura-pick .it{display:flex;flex-direction:column;gap:6px;text-align:left;padding:10px;border-radius:12px;border:1px solid #232838;background:#0e1018;color:#fff;cursor:pointer;font:600 12px/1.35 system-ui,sans-serif;content-visibility:auto;contain-intrinsic-size:auto 250px}
.g-aura-pick .it:hover{border-color:var(--u)}
.g-aura-pick .it .map{aspect-ratio:3/4;width:100%;background:#07080d;border-radius:8px}
.g-aura-pick .it .map svg{width:100%;height:100%;display:block}
.g-aura-pick .it b{font-size:15px;color:var(--u)}.g-aura-pick .it span{color:#9aa3bb}
`);

// shared view: draws snapshots and turns drags and taps into orders
function view(el, opt) {
  const root = document.createElement('div'); root.className = 'g-aura-wars';
  const cv = document.createElement('canvas'), top = document.createElement('div'), left = document.createElement('div'), score = document.createElement('div'), tip = document.createElement('div'), allBtn = document.createElement('button');
  top.className = 'top'; score.className = 'score'; tip.className = 'tip'; allBtn.className = 'all'; allBtn.type = 'button'; allBtn.textContent = 'Select all';
  tip.textContent = 'Drag from your planet to where you want to go. Tap your planet twice to upgrade it.';
  top.append(left, score); root.append(cv, top, tip, allBtn); el.append(root);
  const g = cv.getContext('2d'), back = document.createElement('canvas'), TAU = Math.PI * 2;
  let snap = null, at = 0, w = 0, h = 0, dpr = 1, sc = 1, ox = 0, oy = 0, flip = false, wide = false;
  let sel = null, drag = null, raf = 0, dead = false, labelled = '', lastFx = 0, sparks = [], marks = [], rings = [], prev = [];
  const me = () => opt.me();
  const col = p => p < 0 ? '#8b93a8' : opt.colors[p];
  const rgb = c => { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const tone = (c, k, a) => { const v = rgb(c).map(x => Math.round(k > 0 ? x + (255 - x) * k : x * (1 + k))); return 'rgba(' + v.join(',') + ',' + (a === undefined ? 1 : a) + ')'; };
  const paint = (size, fn) => { const s = document.createElement('canvas'); s.width = s.height = size; fn(s.getContext('2d'), size / 2); return s; };
  const radial = (x, cx, cy, r0, r1, stops) => { const q = x.createRadialGradient(cx, cy, r0, cx, cy, r1); stops.forEach(s => q.addColorStop(s[0], s[1])); return q; };

  // a lit sphere with bands and craters; sphere radius is a quarter of the picture
  function planetArt(c, seed, glow) {
    return paint(320, (x, m) => {
      const r = 80, R = rng(seed);
      if (glow) { x.fillStyle = radial(x, m, m, r * .8, m, [[0, tone(c, 0, .55)], [.35, tone(c, 0, .18)], [1, tone(c, 0, 0)]]); x.fillRect(0, 0, 320, 320); }
      x.save(); x.beginPath(); x.arc(m, m, r, 0, TAU); x.clip();
      x.fillStyle = radial(x, m - r * .45, m - r * .5, 4, r * 1.75, [[0, tone(c, .65)], [.3, tone(c, .05)], [.72, tone(c, -.55)], [1, tone(c, -.82)]]);
      x.fillRect(m - r, m - r, r * 2, r * 2);
      x.translate(m, m); x.rotate(-.35);
      for (let i = 0; i < 7; i++) { x.fillStyle = i % 2 ? 'rgba(255,255,255,.09)' : 'rgba(0,0,0,.13)'; x.beginPath(); x.ellipse((R() - .5) * 30, -70 + i * 22 + R() * 8, r * 1.2, 4 + R() * 9, 0, 0, TAU); x.fill(); }
      for (let i = 0; i < 9; i++) {
        const a = R() * TAU, d = Math.sqrt(R()) * r * .85, s = 4 + R() * 11, px = Math.cos(a) * d, py = Math.sin(a) * d;
        x.fillStyle = 'rgba(0,0,0,.2)'; x.beginPath(); x.arc(px, py, s, 0, TAU); x.fill();
        x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = 2; x.beginPath(); x.arc(px, py, s, .2, 2.3); x.stroke();
      }
      x.restore();
      x.strokeStyle = tone(c, .45, .75); x.lineWidth = 2.5; x.beginPath(); x.arc(m, m, r - 1, 2.6, 5.5); x.stroke();
    });
  }
  const planetSprites = {};
  const planetSprite = (p, i) => { const key = p + ':' + i % 4; return planetSprites[key] || (planetSprites[key] = planetArt(p < 0 ? '#59607a' : opt.colors[p], 11 + i % 4 * 7 + p, p >= 0)); };
  const lights = opt.colors.map(c => paint(40, (x, m) => {
    x.fillStyle = radial(x, m, m, 0, m, [[0, '#ffffff'], [.16, tone(c, .55)], [.34, tone(c, 0, .95)], [.55, tone(c, 0, .28)], [1, tone(c, 0, 0)]]);
    x.fillRect(0, 0, 40, 40);
  }));

  function backdrop() {
    back.width = cv.width; back.height = cv.height;
    const x = back.getContext('2d'), R = rng(41), tint = opt.tint || '#4a6bd8';
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.fillStyle = '#05060c'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) {
      const cx = R() * w, cy = R() * h, r = (.25 + R() * .4) * Math.max(w, h), c = i % 3 ? tint : i ? '#6a3fb5' : '#1f6f9c';
      x.fillStyle = radial(x, cx, cy, 0, r, [[0, tone(c, -.2, .16)], [.5, tone(c, -.4, .06)], [1, tone(c, -.4, 0)]]); x.fillRect(0, 0, w, h);
    }
    for (let i = 0; i < w * h / 1900; i++) { const s = R(); x.fillStyle = 'rgba(' + (200 + R() * 55 | 0) + ',' + (210 + R() * 45 | 0) + ',255,' + (.18 + s * s * .7).toFixed(2) + ')'; x.fillRect(R() * w, R() * h, s > .96 ? 2 : 1, s > .96 ? 2 : 1); }
  }
  function resize() {
    w = root.clientWidth; h = root.clientHeight; dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.max(2, w * dpr | 0); cv.height = Math.max(2, h * dpr | 0);
    wide = w > h * 1.1;                                    // turn the map on its side on wide screens
    const mw = wide ? H : W, mh = wide ? W : H;
    sc = Math.min(w / mw, (h - 100) / mh); ox = (w - mw * sc) / 2; oy = 52 + (h - 100 - mh * sc) / 2;
    backdrop();
  }
  // map <-> screen; the player's own side is kept at the bottom (or left)
  const toScreen = (x, y) => { if (flip) { x = W - x; y = H - y; } return wide ? [ox + (H - y) * sc, oy + x * sc] : [ox + x * sc, oy + y * sc]; };
  const toMap = (px, py) => { let x = wide ? (py - oy) / sc : (px - ox) / sc, y = wide ? H - (px - ox) / sc : (py - oy) / sc; if (flip) { x = W - x; y = H - y; } return [x, y]; };
  const pos = e => { const r = root.getBoundingClientRect(); return toMap(e.clientX - r.left, e.clientY - r.top); };
  const radius = s => sunR({ l: s[3], f: s[7] });

  /* --- choosing --- */
  const planetAt = (x, y) => { let best = -1, near = 1e9; snap.suns.forEach((s, i) => { const d = Math.hypot(s[0] - x, s[1] - y); if (d < radius(s) + 34 && d < near) { near = d; best = i; } }); return best; };
  const mineAt = i => { const u = snap.u; let c = 0; for (let k = 0; k < u.length; k += 6) if (u[k + 4] === me() && u[k + 5] === i) c++; return c; };
  const inChoice = (c, u, k) => u[k + 4] === me() && (c.all || (u[k + 5] >= 0 && c.planets.indexOf(u[k + 5]) >= 0) || (c.area && (u[k] - c.area.x) ** 2 + (u[k + 1] - c.area.y) ** 2 <= c.area.r * c.area.r));
  const size = c => { const u = snap.u; let n = 0; for (let k = 0; k < u.length; k += 6) if (inChoice(c, u, k)) n++; return n; };
  function startOf(x, y) {
    const i = planetAt(x, y);
    if (i >= 0 && mineAt(i)) return { planets: [i], area: null };
    const c = { planets: [], area: { x, y, r: 70 } };
    return size(c) ? c : null;
  }
  // what sending to planet i will do
  function verb(i) {
    const s = snap.suns[i];
    if (s[2] < 0) return 'Claim';
    if (s[2] !== me()) return 'Attack';
    if (s[4] < HP) return 'Repair';
    return s[3] < 3 ? 'Upgrade' : 'Gather';
  }
  function send(choice, to, x, y) {
    const n = size(choice);
    if (!n) return false;
    const a = { k: 'go', from: choice.planets, x: 0, y: 0, r: 0, tx: Math.round(x), ty: Math.round(y) };
    if (choice.area) { a.x = Math.round(choice.area.x); a.y = Math.round(choice.area.y); a.r = choice.area.r; }
    if (choice.all) { a.x = W / 2; a.y = H / 2; a.r = 3000; }
    if (to >= 0) { a.to = to; a.tx = snap.suns[to][0]; a.ty = snap.suns[to][1]; }
    const starts = choice.planets.filter(i => i !== to).map(i => [snap.suns[i][0], snap.suns[i][1]]);
    if (choice.area) starts.push([choice.area.x, choice.area.y]);
    marks.push({ to, x: a.tx, y: a.ty, starts, t: performance.now(), text: (to >= 0 ? verb(to) : 'Move') + ' · ' + n });
    opt.send(a); opt.sfx('whoosh'); tip.textContent = '';
    return true;
  }
  root.addEventListener('pointerdown', e => {
    if (e.target !== cv || !snap || me() < 0 || e.button > 0) return;
    e.preventDefault();
    const p = pos(e);
    drag = { id: e.pointerId, x: p[0], y: p[1], cx: p[0], cy: p[1], px: e.clientX, py: e.clientY, moved: false, from: startOf(p[0], p[1]), over: planetAt(p[0], p[1]) };
    try { cv.setPointerCapture(e.pointerId); } catch (x) {}
  });
  root.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const p = pos(e); drag.cx = p[0]; drag.cy = p[1];
    if (Math.hypot(e.clientX - drag.px, e.clientY - drag.py) > 14) drag.moved = true;
    const i = planetAt(p[0], p[1]);
    // sweeping over more of your planets brings their lights along
    if (drag.moved && drag.over >= 0 && drag.over !== i && drag.from && mineAt(drag.over) && drag.from.planets.indexOf(drag.over) < 0) drag.from.planets.push(drag.over);
    drag.over = i;
  });
  const release = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (e.type === 'pointercancel' || !snap) return;
    const to = planetAt(d.cx, d.cy);
    if (d.moved) {
      let from = d.from;
      if (from && to >= 0) from = { planets: from.planets.filter(i => i !== to || from.planets.length === 1), area: from.area };
      if (from && send(from, to, d.cx, d.cy)) sel = null;
      else tip.textContent = 'Start the drag on your planet or on your lights.';
      return;
    }
    // a tap: pick lights first, then tap where they go
    if (sel) {
      // second tap on the same planet pushes its own lights in
      if (to >= 0 && sel.planets.length === 1 && sel.planets[0] === to && !sel.area) { send(sel, to, d.cx, d.cy); sel = null; return; }
      if (send(sel, to, d.cx, d.cy)) { sel = null; return; }
    }
    sel = d.from;
    if (sel) opt.sfx('tap');
  };
  root.addEventListener('pointerup', release); root.addEventListener('pointercancel', release);
  allBtn.onclick = () => { if (me() < 0) return; sel = { planets: [], area: null, all: true }; tip.textContent = 'Now tap where they should all go.'; opt.sfx('tap'); };

  /* --- drawing helpers --- */
  function ringAt(x, y, r, color, width, dash, spin) {
    const p = toScreen(x, y);
    g.strokeStyle = color; g.lineWidth = width; if (dash) { g.setLineDash(dash); g.lineDashOffset = spin || 0; }
    g.beginPath(); g.arc(p[0], p[1], Math.max(1, r * sc), 0, TAU); g.stroke(); g.setLineDash([]);
  }
  function disc(x, y, r, color) { const p = toScreen(x, y); g.fillStyle = color; g.beginPath(); g.arc(p[0], p[1], Math.max(1, r * sc), 0, TAU); g.fill(); }
  function glow(x, y, r, color, a) { const p = toScreen(x, y), R = Math.max(2, r * sc); g.fillStyle = radial(g, p[0], p[1], 0, R, [[0, tone(color, 0, a)], [1, tone(color, 0, 0)]]); g.beginPath(); g.arc(p[0], p[1], R, 0, TAU); g.fill(); }
  function line(x1, y1, x2, y2, color, width) { const a = toScreen(x1, y1), b = toScreen(x2, y2); g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.lineCap = 'butt'; }
  function arrow(x1, y1, x2, y2, color, alpha) {
    const a = toScreen(x1, y1), b = toScreen(x2, y2), d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d < 20) return;
    const ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d;
    g.globalAlpha = alpha; g.strokeStyle = color; g.fillStyle = color; g.lineCap = 'round';
    g.lineWidth = 3; g.setLineDash([2, 11]); g.lineDashOffset = -performance.now() / 18; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0] - ux * 12, b[1] - uy * 12); g.stroke(); g.setLineDash([]);
    g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(b[0] - ux * 17 - uy * 10, b[1] - uy * 17 + ux * 10); g.lineTo(b[0] - ux * 17 + uy * 10, b[1] - uy * 17 - ux * 10); g.fill();
    g.globalAlpha = 1; g.lineCap = 'butt';
  }
  // four corners closing in on a planet: it is the destination
  function lockOn(x, y, r, color, now) {
    const p = toScreen(x, y), R = r * sc;
    g.strokeStyle = color; g.lineWidth = 3.5; g.lineCap = 'round';
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + now / 600; g.beginPath(); g.arc(p[0], p[1], R, a - .38, a + .38); g.stroke(); }
    g.lineCap = 'butt';
  }
  function pill(text, x, y, color, bar) {
    g.font = '800 11px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const tw = Math.max(g.measureText(text).width + 14, bar === undefined ? 0 : 46), th = bar === undefined ? 17 : 23;
    x = clamp(x, tw / 2 + 2, w - tw / 2 - 2); y = clamp(y, 46, h - th - 2);
    g.fillStyle = 'rgba(6,8,16,.82)'; g.beginPath(); if (g.roundRect) g.roundRect(x - tw / 2, y, tw, th, 8); else g.rect(x - tw / 2, y, tw, th); g.fill();
    g.fillStyle = color; g.fillText(text, x, y + 9);
    if (bar !== undefined) { g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x - tw / 2 + 7, y + 17, tw - 14, 3); g.fillStyle = color; g.fillRect(x - tw / 2 + 7, y + 17, (tw - 14) * clamp(bar, 0, 1), 3); }
    g.textBaseline = 'alphabetic';
  }
  function things() {
    const X = snap.x, t = snap.t;
    for (const c of X.clouds) { glow(c[0], c[1], c[2] * 1.15, '#ff5fbf', .3); glow(c[0] + 38, c[1] - 30, c[2] * .75, '#b45cff', .25); glow(c[0] - 34, c[1] + 26, c[2] * .6, '#ff8ad6', .2); }
    for (const v of X.winds) {
      const step = 130, off = ((t * v[4] * 1.6) % step + step) % step;
      for (let y = v[1] + 25; y < v[1] + v[3]; y += 50) for (let x = off - step; x < W; x += step) if (x > 0 && x < W - 50) { line(x, y, x + 46, y, 'rgba(255,224,102,.14)', 5); line(x + 20, y, x + 46, y, 'rgba(255,236,150,.5)', 1.5); }
    }
    const turn = X.flip && Math.floor(t / X.flip) % 2 ? -1 : 1;
    for (const q of X.wells) {
      const f = q[3] * turn, c = f > 0 ? '#a874ff' : '#ff9a4d';
      glow(q[0], q[1], q[2] * .7, c, .22);
      for (let k = 0; k < 3; k++) { const ph = ((t * .45 + k / 3) % 1), r = q[2] * (f > 0 ? 1 - ph : ph); ringAt(q[0], q[1], r + 6, tone(c, 0, +(.55 * Math.sin(ph * 3.14)).toFixed(2)), 2); }
      glow(q[0], q[1], 34, c, .9); disc(q[0], q[1], 11, tone(c, .7));
    }
    for (const q of X.holes) {
      glow(q[0], q[1], q[2] * 3, '#7a4dff', .35);
      for (let k = 0; k < 3; k++) ringAt(q[0], q[1], q[2] + 8 + k * 8, ['#e0c8ff', '#9d6bff', 'rgba(110,70,220,.5)'][k], 3 - k * .8, [14 - k * 3, 6 + k * 4], (k % 2 ? 1 : -1) * t * (55 - k * 12));
      disc(q[0], q[1], q[2] + 3, '#000');
    }
    for (const q of X.warps) for (const e of [[q[0], q[1]], [q[2], q[3]]]) { glow(e[0], e[1], 52, '#35f0c0', .45); ringAt(e[0], e[1], 30, '#8dffe4', 3, [14, 7], t * 36); ringAt(e[0], e[1], 19, 'rgba(77,255,210,.7)', 2, [6, 6], -t * 44); disc(e[0], e[1], 9, '#021512'); }
    for (const q of X.pulsars) {
      const until = q[3] - ((t + q[4]) % q[3]), since = q[3] - until;
      glow(q[0], q[1], 48 + Math.sin(t * 5) * 6, '#66e0ff', .7); disc(q[0], q[1], 12, '#eaffff');
      ringAt(q[0], q[1], q[2], 'rgba(102,224,255,' + (until < 2 ? .85 : .25) + ')', until < 2 ? 3 : 1, [6, 8]);
      ringAt(q[0], q[1], q[2] * (1 - until / q[3]), 'rgba(102,224,255,.4)', 2);
      if (since < .3) glow(q[0], q[1], q[2] * 1.1, '#c8f6ff', +(.9 * (1 - since / .3)).toFixed(2));
    }
    for (const q of X.walls) { const k = Math.max(3, 13 * sc); line(q[0], q[1], q[2], q[3], 'rgba(120,170,255,.22)', k * 2.4); line(q[0], q[1], q[2], q[3], '#6d7897', k); line(q[0], q[1], q[2], q[3], '#e7ecfa', k * .35); disc(q[0], q[1], 9, '#aab4d0'); disc(q[2], q[3], 9, '#aab4d0'); }
  }
  // the three paths the lights run on, drawn faintly like an atom
  function orbitPaths(s, color) {
    g.strokeStyle = tone(color, .2, .2); g.lineWidth = 1;
    for (let ring = 0; ring < 3; ring++) {
      const rot = ring * Math.PI / 3 + .5, a = radius(s) + 34, b = a * .38;
      g.beginPath();
      for (let k = 0; k <= 40; k++) { const th = k / 40 * TAU, x = Math.cos(th) * a, y = Math.sin(th) * b, p = toScreen(s[0] + x * Math.cos(rot) - y * Math.sin(rot), s[1] + x * Math.sin(rot) + y * Math.cos(rot)); if (k) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }
      g.stroke();
    }
  }
  // in the dark you only see what is near your own planets and lights
  function visible() {
    if (!snap.x.fog || me() < 0) return null;
    const eyes = [], u = snap.u;
    for (const s of snap.suns) if (s[2] === me()) eyes.push([s[0], s[1], 330]);
    for (let i = 0; i < u.length; i += 30) if (u[i + 4] === me()) eyes.push([u[i], u[i + 1], 160]);
    return (x, y) => eyes.some(e => (x - e[0]) ** 2 + (y - e[1]) ** 2 < e[2] * e[2]);
  }
  function draw(now) {
    if (dead) return;
    raf = requestAnimationFrame(draw);
    if (!snap) return;
    flip = me() >= 0 && snap.home === true;
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(back, 0, 0);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const late = Math.min(.1, (now - at) / 1000), see = visible(), u = snap.u;
    things();
    const hidden = snap.suns.map(s => !!(see && s[2] !== me() && !see(s[0], s[1])));

    snap.suns.forEach((s, i) => {
      const p = toScreen(s[0], s[1]), o = hidden[i] ? -1 : s[2], c = col(o), rad = radius(s), was = prev[i];
      if (was && !hidden[i]) {
        if (was.o !== s[2] || was.l < s[3]) rings.push({ i, color: col(s[2]), t: now });
        if (s[4] > was.h || s[5] > was.up) was.hit = now;
      }
      const pulse = was && was.hit ? Math.max(0, 1 - (now - was.hit) / 160) : 0;
      prev[i] = { o: s[2], l: s[3], h: s[4], up: s[5], hit: was ? was.hit : 0 };
      const body = (rad * (o < 0 ? .78 : .66 + .12 * s[3])) * sc * (1 + pulse * .07);
      if (o >= 0) orbitPaths(s, c);
      g.globalAlpha = hidden[i] ? .35 : 1;
      g.drawImage(planetSprite(o, i), p[0] - body * 2, p[1] - body * 2, body * 4, body * 4);
      g.globalAlpha = 1;
      if (s[7]) { ringAt(s[0], s[1], rad + 8, '#ffd36a', Math.max(2, 5 * sc), [18, 6], 0); }
      if (hidden[i]) return;
      if (o < 0) {
        ringAt(s[0], s[1], rad, 'rgba(160,172,205,.4)', 1.5, [5, 6]);
        if (s[4] > 0) { g.strokeStyle = col(s[6]); g.lineWidth = Math.max(3, 8 * sc); g.beginPath(); g.arc(p[0], p[1], rad * sc, -1.57, -1.57 + TAU * s[4] / claimCost({ f: s[7] })); g.stroke(); }
      }
    });

    // lights: a short tail along the way they are going, then the glowing head
    const dot = Math.max(11, 30 * sc), counts = Array(snap.n).fill(0), heads = [];
    for (let k = 0; k < u.length; k += 6) {
      counts[u[k + 4]]++;
      if (see && u[k + 4] !== me() && !see(u[k], u[k + 1])) continue;
      heads.push(k);
    }
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round'; g.lineWidth = Math.max(1.5, 4.5 * sc);
    for (let c = 0; c < snap.n; c++) {
      g.strokeStyle = tone(col(c), 0, .45); g.beginPath();
      for (const k of heads) {
        if (u[k + 4] !== c || (!u[k + 2] && !u[k + 3])) continue;
        const x = u[k] + u[k + 2] * late, y = u[k + 1] + u[k + 3] * late, a = toScreen(x, y), b = toScreen(x - u[k + 2] * .11, y - u[k + 3] * .11);
        g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]);
      }
      g.stroke();
    }
    for (const k of heads) { const p = toScreen(u[k] + u[k + 2] * late, u[k + 1] + u[k + 3] * late); g.drawImage(lights[u[k + 4]], p[0] - dot / 2, p[1] - dot / 2, dot, dot); }
    // two lights that hit each other flash
    for (const f of snap.fx) if (f[3] > lastFx) { lastFx = f[3]; if (!see || see(f[0], f[1])) sparks.push({ x: f[0], y: f[1], c: f[2], t: now }); }
    sparks = sparks.filter(s => now - s.t < 260);
    for (const s of sparks) {
      const k = (now - s.t) / 260, p = toScreen(s.x, s.y);
      g.strokeStyle = tone(col(s.c), .5, 1 - k); g.lineWidth = 2; g.beginPath();
      for (let a = 0; a < 4; a++) { const an = a * 1.57 + s.x; g.moveTo(p[0] + Math.cos(an) * (2 + k * 7), p[1] + Math.sin(an) * (2 + k * 7)); g.lineTo(p[0] + Math.cos(an) * (6 + k * 13), p[1] + Math.sin(an) * (6 + k * 13)); }
      g.stroke();
    }
    g.lineCap = 'butt'; g.globalCompositeOperation = 'source-over';

    // chosen lights get a white dot
    const choice = drag && drag.from && drag.moved ? drag.from : sel;
    let picked = 0;
    if (choice) {
      g.fillStyle = '#fff';
      for (const k of heads) if (inChoice(choice, u, k)) { picked++; const p = toScreen(u[k] + u[k + 2] * late, u[k + 1] + u[k + 3] * late); g.fillRect(p[0] - 1.5, p[1] - 1.5, 3, 3); }
      for (const i of choice.planets) { const s = snap.suns[i]; ringAt(s[0], s[1], radius(s) + 40, '#fff', 2, [9, 7], -now / 40); }
      if (choice.area) ringAt(choice.area.x, choice.area.y, choice.area.r, '#fff', 1.5, [6, 6], -now / 40);
    }

    // level and upgrade progress under every planet
    snap.suns.forEach((s, i) => {
      if (hidden[i]) return;
      const p = toScreen(s[0], s[1]), y = p[1] + (radius(s) + (s[2] < 0 ? 8 : 36)) * sc, o = s[2];
      if (o < 0) { if (s[4] > 0) pill(s[4] + '/' + claimCost({ f: s[7] }), p[0], y, col(s[6])); return; }
      if (s[4] < HP) pill('Health ' + s[4] + '/' + HP, p[0], y, '#ffb25c', s[4] / HP);
      else if (s[3] >= 3) pill('Level 3 · max', p[0], y, tone(col(o), .45));
      else if (o === me()) pill('Level ' + s[3] + ' · ' + s[5] + '/' + UP[s[3]], p[0], y, tone(col(o), .45), s[5] / UP[s[3]]);
      else pill('Level ' + s[3], p[0], y, tone(col(o), .45));
      // your lights on the way here
    });
    if (me() >= 0) snap.suns.forEach((s, i) => {
      const n = s[8][me()];
      if (!n) return;
      const p = toScreen(s[0], s[1]);
      lockOn(s[0], s[1], radius(s) + 22, col(me()), now);
      pill(n + ' coming', p[0], p[1] - radius(s) * sc - 34, '#fff');
    });

    // the drag arrow and what it will do
    if (drag && drag.moved && drag.from) {
      const to = planetAt(drag.cx, drag.cy), tx = to >= 0 ? snap.suns[to][0] : drag.cx, ty = to >= 0 ? snap.suns[to][1] : drag.cy;
      for (const i of drag.from.planets) if (i !== to) arrow(snap.suns[i][0], snap.suns[i][1], tx, ty, '#fff', .95);
      if (drag.from.area) arrow(drag.from.area.x, drag.from.area.y, tx, ty, '#fff', .95);
      const p = toScreen(tx, ty);
      if (to >= 0) { lockOn(tx, ty, radius(snap.suns[to]) + 30, '#fff', now * 2); glow(tx, ty, radius(snap.suns[to]) + 45, '#ffffff', .18); }
      pill((to >= 0 ? verb(to) : 'Move here') + ' · ' + picked, p[0], p[1] - (to >= 0 ? radius(snap.suns[to]) * sc + 50 : 40), '#fff');
    } else if (sel && picked) {
      const first = sel.planets.length ? snap.suns[sel.planets[0]] : null, p = first ? toScreen(first[0], first[1]) : sel.area ? toScreen(sel.area.x, sel.area.y) : null;
      if (p) pill(picked + ' picked', p[0], p[1] - (first ? radius(first) * sc + 54 : 40), '#fff');
    }
    // orders just given
    marks = marks.filter(m => now - m.t < 900);
    for (const m of marks) {
      const k = (now - m.t) / 900, to = m.to >= 0 ? snap.suns[m.to] : null, x = to ? to[0] : m.x, y = to ? to[1] : m.y;
      for (const a of m.starts) arrow(a[0], a[1], x, y, col(me()), 1 - k);
      if (to) { ringAt(x, y, radius(to) + 20 + (1 - Math.min(1, k * 4)) * 60, '#fff', 3); glow(x, y, radius(to) + 60, col(me()), +(.5 * (1 - k)).toFixed(2)); }
      else { line(x - 14, y - 14, x + 14, y + 14, '#fff', 2); line(x - 14, y + 14, x + 14, y - 14, '#fff', 2); }
      const p = toScreen(x, y); g.globalAlpha = 1 - k * k; pill(m.text, p[0], p[1] + (to ? radius(to) * sc + 24 : 16), '#fff'); g.globalAlpha = 1;
    }
    // capture and level up bursts
    rings = rings.filter(r => now - r.t < 700);
    for (const r of rings) { const k = (now - r.t) / 700, s = snap.suns[r.i]; ringAt(s[0], s[1], radius(s) + k * 110, tone(r.color, .3, +(1 - k).toFixed(2)), 5 * (1 - k) + 1); }

    if (sel && !sel.all && !size(sel)) sel = null;
    const text = counts.join(',');
    if (text !== labelled) {
      labelled = text; score.textContent = '';
      for (let p = 0; p < snap.n; p++) {
        if (!snap.live[p] && !counts[p]) continue;
        const e = document.createElement('span'), i = document.createElement('i'); i.style.background = opt.colors[p];
        e.append(i, document.createTextNode((p === me() ? 'You ' : opt.name(p) + ' ') + (snap.x.fog && me() >= 0 && p !== me() ? '?' : counts[p]))); score.append(e);
      }
    }
  }
  resize(); raf = requestAnimationFrame(draw);
  return {
    root, left, tip, resize,
    push(s) { snap = s; at = performance.now(); },
    destroy() { dead = true; cancelAnimationFrame(raf); root.remove(); }
  };
}

// online and vs computer: the host runs the rules, this only draws
function mount(el, ctx) {
  let sound = null;
  const v = view(el, { me: () => ctx.me, colors: ctx.players.map(p => p.color), name: p => ctx.name(p), sfx: n => ctx.sfx(n), send: a => ctx.send(a) });
  ctx.onState(s => {
    const owners = s.suns.map(x => x[2]).join();
    if (sound !== null && owners !== sound) ctx.sfx('pop');
    sound = owners; v.push(s);
  });
  ctx.onResize(v.resize);
  return v;
}

// the universes: pick one, then pick any world in it
function campaign(el, ctx) {
  const COLORS = ['#4fc3ff', '#ff6b5e', '#ffd23f', '#7ee081'];
  const pick = document.createElement('div'); pick.className = 'g-aura-pick';
  el.append(pick);
  let v = null, S = null, timer = 0, how = null, at = null, scroll = 0;
  const stars = () => ctx.save.get('stars', {}) || {};
  const mk = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const card = (color, art, title, line, fn) => {
    const b = mk('button', '', 'it'); b.type = 'button'; b.style.setProperty('--u', color);
    const m = mk('div', '', 'map');
    Arcade.ui.lazy(m, () => { m.innerHTML = art(); });
    b.append(m, mk('b', title), mk('span', line)); b.onclick = () => { ctx.sfx('tap'); fn(); };
    return b;
  };
  function screen(title, sub, backFn) {
    pick.textContent = '';
    const inn = mk('div', '', 'in'), head = mk('header'), t = mk('div'), list = mk('div', '', 'list');
    if (backFn) { const b = mk('button', 'Universes'); b.onclick = () => { ctx.sfx('tap'); backFn(); }; head.append(b); }
    t.append(mk('h2', title), mk('p', sub)); head.append(t); inn.append(head, list); pick.append(inn);
    return list;
  }
  function universes() {
    const have = stars(), total = Object.keys(have).length;
    const list = screen('Universes', total + ' of ' + UNIVERSES.length * WORLDS + ' worlds won. Each universe is harder than the last.');
    UNIVERSES.forEach((U, i) => {
      const won = Object.keys(have).filter(k => +k.split('-')[0] === i + 1).length;
      list.append(card(U.color, () => preview(i + 1, 6), (i + 1) + '. ' + U.name, U.note + ' · ' + won + '/' + WORLDS, () => { scroll = pick.scrollTop; worlds(i + 1); }));
    });
    pick.scrollTop = scroll;
  }
  function worlds(u) {
    const U = UNIVERSES[u - 1], have = stars(), list = screen(U.name, U.note + '. Pick any world.', universes);
    for (let w = 1; w <= WORLDS; w++) {
      const c = worldInfo(u, w), n = have[u + '-' + w] || 0;
      list.append(card(U.color, () => preview(u, w), w + '. ' + c.name, (c.foes === 1 ? '1 rival' : c.foes + ' rivals') + ' · ' + Arcade.DIFFS[c.diff - 1] + (n ? ' · ' + n + (n === 1 ? ' star' : ' stars') : ''), () => start(u, w)));
    }
    pick.scrollTop = 0;
  }
  function stop() { clearInterval(timer); timer = 0; if (v) v.destroy(); v = null; }
  function leave() { stop(); pick.style.display = ''; worlds(at.u); }
  function start(u, w) {
    stop(); at = { u, w }; pick.style.display = 'none';
    const c = worldInfo(u, w); S = worldState(u, w);
    v = view(el, { me: () => 0, tint: UNIVERSES[u - 1].color, colors: COLORS, name: () => 'Rival', sfx: x => ctx.sfx(x), send: a => { order(S, 0, a); } });
    const btn = mk('button', UNIVERSES[u - 1].name + ' ' + w + '  ·  Back'); btn.onclick = leave; v.left.append(btn);
    if (u > 1) v.tip.textContent = UNIVERSES[u - 1].note;
    else if (w > 3) v.tip.textContent = '';
    let last = performance.now(), acc = 0, owners = '';
    timer = setInterval(() => {
      const now = performance.now(); acc += Math.min(.1, (now - last) / 1000); last = now;
      if (document.hidden || el.querySelector('.howto')) { acc = 0; return; }
      while (acc >= DT) {
        for (let p = 1; p < S.n; p++) { const a = think(S, p, c.diff); if (a) order(S, p, a); }
        advance(S, DT); acc -= DT;
      }
      const o = S.suns.map(x => x.o).join(); if (owners && o !== owners) ctx.sfx('pop'); owners = o;
      v.push(snapshot(S));
      if (S.w !== null) finish();
    }, 1000 / 30);
    v.push(snapshot(S));
  }
  function finish() {
    clearInterval(timer); timer = 0;
    const { u, w } = at, won = S.w === 0, secs = Math.round(S.t), got = !won ? 0 : secs < 150 ? 3 : secs < 300 ? 2 : 1;
    if (won) {
      const have = stars(); have[u + '-' + w] = Math.max(have[u + '-' + w] || 0, got); ctx.save.set('stars', have);
      ctx.best.set(Object.keys(have).length);
    }
    ctx.sfx(won ? 'win' : 'lose');
    const o = mk('div', '', 'over'), box = mk('div', '', 'card'); o.append(box);
    box.append(mk('h3', won ? 'World won' : 'Overrun'), mk('div', won ? secs + ' seconds · ' + got + (got === 1 ? ' star' : ' stars') : 'Take empty planets early, then upgrade.'));
    const add = (label, fn) => { const b = mk('button', label, 'btn'); b.onclick = fn; box.append(b); };
    const next = w < WORLDS ? [u, w + 1] : u < UNIVERSES.length ? [u + 1, 1] : null;
    if (won && next) add('Next world', () => start(next[0], next[1]));
    add(won ? 'Replay' : 'Try again', () => start(u, w)); add('Worlds', leave);
    v.root.append(o);
  }
  universes();
  how = Arcade.ui.howTo(el, { title: 'How to play', key: 'aura-wars-2', steps: ['Drag from your planet to where you want its lights to go. Drag across several planets to bring them all.', 'Tap your planet twice to push its lights in and upgrade it. The bar under it shows how many it still needs.', 'Send lights into a grey planet to claim it, or into an enemy planet to break it.', 'Two enemy lights that touch both disappear. Leave a planet empty and the rivals may hit it.'] });
  ctx.onResize(() => { if (v) v.resize(); });
  return { destroy() { stop(); if (how) how.close(); pick.remove(); }, start, state: () => S };
}

function cover() {
  let dots = '';
  const R = rng(7), cloud = (cx, cy, rx, c, n) => { for (let i = 0; i < n; i++) { const a = R() * 6.283, r = rx * (.55 + R() * .6); dots += `<circle cx="${(cx + Math.cos(a) * r).toFixed(0)}" cy="${(cy + Math.sin(a) * r).toFixed(0)}" r="7" fill="${c}"/>`; } };
  cloud(160, 360, 100, '#4fc3ff', 46); cloud(372, 150, 90, '#ff6b5e', 38);
  for (let i = 0; i < 20; i++) { const t = i / 20; dots += `<circle cx="${(190 + t * 140 + (R() - .5) * 44).toFixed(0)}" cy="${(330 - t * 140 + (R() - .5) * 44).toFixed(0)}" r="7" fill="${i < 13 ? '#4fc3ff' : '#ff6b5e'}"/>`; }
  const sun = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity=".25"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="8"/><circle cx="${x}" cy="${y}" r="${r * .55}" fill="${c}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#07080d"/>${sun(160, 360, 66, '#4fc3ff')}${sun(372, 150, 58, '#ff6b5e')}<circle cx="130" cy="120" r="40" fill="none" stroke="#3a4052" stroke-width="8"/><circle cx="400" cy="400" r="40" fill="none" stroke="#3a4052" stroke-width="8"/>${dots}</svg>`;
}

Arcade.register({
  id: 'aura-wars',
  title: 'Aura Wars',
  tagline: 'Swarm of lights. Take every planet.',
  how: 'Drag from your planet to where its lights should go. Tap your planet twice to upgrade it. Claim grey planets and wipe out the other colors.',
  colors: ['#2b8fd6', '#0a1020'],
  cat: 'arcade',
  kind: 'realtime',
  players: { min: 2, max: 4 },
  modes: ['ai', 'party'],
  options: [
    { id: 'universe', label: 'Universe', hint: '1 is plain, 2 to 15 add walls, gravity, black holes and more', type: 'number', min: 1, max: 15, step: 1, default: 1 },
    { id: 'rivals', label: 'Computer rivals', hint: 'When playing vs computer', type: 'select', choices: [{ v: 1, label: '1' }, { v: 2, label: '2' }, { v: 3, label: '3' }], default: 1 },
    { id: 'size', label: 'Map', type: 'select', choices: [{ v: 2, label: 'Small' }, { v: 4, label: 'Medium' }, { v: 6, label: 'Large' }], default: 4 },
    { id: 'speed', label: 'Light speed', hint: 'How fast planets make lights', type: 'select', choices: [{ v: 1, label: 'Calm' }, { v: 1.5, label: 'Normal' }, { v: 2.2, label: 'Frantic' }], default: 1.5 }
  ],
  cover,
  mount,
  campaign,
  campaignLabel: UNIVERSES.length + ' universes',
  init(players, opts) {
    opts = opts || {};
    const rivals = opts.rivals || 1;
    let bots = 0;
    const active = [];
    players.forEach((p, i) => { if (p.bot && /^b\d/.test(p.id) && ++bots > rivals) return; active.push(i); });
    const per = active.length > 2 ? Math.max(1, Math.round((opts.size || 4) / 2)) : (opts.size || 4);
    const seed = 1 + Math.floor(Math.random() * 1e6), u = clamp(opts.universe | 0 || 1, 1, UNIVERSES.length), w = 1 + seed % WORLDS;
    return create(players.length, active, { neutrals: per, seed, rate: opts.speed || 1.5, things: thingsOf(u, w), pattern: PATTERNS[seed % PATTERNS.length], hard: .5 });
  },
  action(s, p, a) { return order(s, p, a) ? s : null; },
  tick(s, dt) { advance(s, Math.min(.05, dt)); },
  ai(s, p, diff) { return think(s, p, diff); },
  redact(s) { return snapshot(s); },
  result(s) {
    if (s.w === null) return null;
    return { winner: s.w < 0 ? null : s.w, draw: s.w < 0, text: s.w < 0 ? 'Nobody came out ahead' : 'Planets taken in ' + Math.round(s.t) + ' seconds' };
  },
  sim: { orbitPoint, create, order, advance, think, snapshot, layout, worldInfo, worldState, wallsOf, preview, segDist, UNIVERSES, WORLDS, TOTAL }
});
})();
