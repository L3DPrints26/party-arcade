(function () {
'use strict';
// Table: playing surface W x H between the cushion noses. Head (break) end is the bottom.
const W = 500, H = 1000, R = 12.5, DT = 1 / 800;
const CM = 37, SM = 28; // corner and side pocket mouths, measured along the rail
const SLIDE = 760, ROLL = 62, E_BALL = .95, E_RAIL = .78;
const HEAD = 750, FOOT = 270;
const POCKETS = [[-6, -6, 31], [W + 6, -6, 31], [-21, H / 2, 27], [W + 21, H / 2, 27], [-6, H + 6, 31], [W + 6, H + 6, 31]];
const AIM_AT = [[9, 9], [W - 9, 9], [1, H / 2], [W - 1, H / 2], [9, H - 9], [W - 9, H - 9]];
// cushions and the angled pocket jaws
const SEGS = [];
(function () {
  const s = (a, b, c, d) => SEGS.push([a, b, c, d]);
  const J = 22;
  s(CM, 0, W - CM, 0); s(CM, 0, CM - J, -J); s(W - CM, 0, W - CM + J, -J);
  s(CM, H, W - CM, H); s(CM, H, CM - J, H + J); s(W - CM, H, W - CM + J, H + J);
  for (const [x, o] of [[0, -J], [W, J]]) {
    s(x, CM, x, H / 2 - SM); s(x, H / 2 + SM, x, H - CM);
    s(x, CM, x + o, CM - J); s(x, H - CM, x + o, H - CM + J);
    s(x, H / 2 - SM, x + o, H / 2 - SM + 8); s(x, H / 2 + SM, x + o, H / 2 + SM - 8);
  }
})();

/* ---------- physics (only + - * / sqrt, so every device replays a shot identically) ---------- */
function createSim(balls, shot) {
  const b = balls.map((p, n) => p ? { n, x: p[0], y: p[1], vx: 0, vy: 0, wx: 0, wy: 0, sz: 0, on: true } : { n, x: 0, y: 0, vx: 0, vy: 0, wx: 0, wy: 0, sz: 0, on: false });
  const c = b[0];
  const len = Math.sqrt(shot.dx * shot.dx + shot.dy * shot.dy) || 1;
  const p = shot.p, speed = 150 + 4100 * (.35 * p + .65 * p * p);
  c.vx = shot.dx / len * speed; c.vy = shot.dy / len * speed;
  const k = shot.sp > 0 ? shot.sp * 1.5 : shot.sp * 1.15;
  c.wx = c.vx * k; c.wy = c.vy * k; c.sz = shot.side * speed * .42;
  const S = { b, first: null, potted: [], rail: false, railed: {}, t: 0, steps: 0, done: false, events: [] };
  S.step = function () {
    if (S.done) return false;
    let moving = false;
    for (let i = 0; i < 16; i++) {
      const o = b[i];
      if (!o.on || !(o.vx || o.vy || o.wx || o.wy)) continue;
      const ux = o.vx - o.wx, uy = o.vy - o.wy, um = Math.sqrt(ux * ux + uy * uy), a = SLIDE * DT;
      if (um > 3.5 * a) {
        const nx = ux / um, ny = uy / um;
        o.vx -= nx * a; o.vy -= ny * a; o.wx += nx * a * 2.5; o.wy += ny * a * 2.5;
      } else {
        const vx = (5 * o.vx + 2 * o.wx) / 7, vy = (5 * o.vy + 2 * o.wy) / 7;
        const v = Math.sqrt(vx * vx + vy * vy), dec = (ROLL + v * .12) * DT;
        if (v <= dec || v < 3) { o.vx = o.vy = o.wx = o.wy = 0; o.sz = 0; continue; }
        o.vx = o.wx = vx * (v - dec) / v; o.vy = o.wy = vy * (v - dec) / v;
      }
      o.x += o.vx * DT; o.y += o.vy * DT;
      moving = true;
    }
    // ball to ball
    for (let i = 0; i < 16; i++) {
      const A = b[i];
      if (!A.on) continue;
      for (let j = i + 1; j < 16; j++) {
        const B = b[j];
        if (!B.on) continue;
        let dx = B.x - A.x, dy = B.y - A.y;
        if (dx > 2 * R || dx < -2 * R || dy > 2 * R || dy < -2 * R) continue;
        let d2 = dx * dx + dy * dy;
        if (d2 >= 4 * R * R || !d2) continue;
        let d = Math.sqrt(d2), vn = ((A.vx - B.vx) * dx + (A.vy - B.vy) * dy) / d;
        if (vn <= 0) { const push = (2 * R - d) / 2; A.x -= dx / d * push; A.y -= dy / d * push; B.x += dx / d * push; B.y += dy / d * push; continue; }
        // back up to the moment of contact so cut angles stay true at any speed
        const back = Math.min(DT, (2 * R - d) / vn);
        A.x -= A.vx * back; A.y -= A.vy * back; B.x -= B.vx * back; B.y -= B.vy * back;
        dx = B.x - A.x; dy = B.y - A.y; d = Math.sqrt(dx * dx + dy * dy) || 1;
        const nx = dx / d, ny = dy / d;
        vn = (A.vx - B.vx) * nx + (A.vy - B.vy) * ny;
        const imp = (1 + E_BALL) / 2 * vn;
        A.vx -= imp * nx; A.vy -= imp * ny; B.vx += imp * nx; B.vy += imp * ny;
        A.x += A.vx * back; A.y += A.vy * back; B.x += B.vx * back; B.y += B.vy * back;
        if (i === 0 && S.first == null) S.first = j;
        if (vn > 40) S.events.push({ k: 'hit', v: vn });
      }
    }
    // pockets and cushions
    for (let i = 0; i < 16; i++) {
      const o = b[i];
      if (!o.on || !(o.vx || o.vy)) continue;
      const edge = o.x < 45 || o.x > W - 45 || o.y < 45 || o.y > H - 45 || (o.y > H / 2 - 45 && o.y < H / 2 + 45);
      if (!edge) continue;
      let gone = -1;
      for (let q = 0; q < 6; q++) { const P = POCKETS[q], dx = o.x - P[0], dy = o.y - P[1]; if (dx * dx + dy * dy < P[2] * P[2]) gone = q; }
      if (gone < 0 && (o.x < -2 * R || o.x > W + 2 * R || o.y < -2 * R || o.y > H + 2 * R)) gone = (o.y < H / 3 ? 0 : o.y < H * 2 / 3 ? 2 : 4) + (o.x > W / 2 ? 1 : 0);
      if (gone >= 0) {
        o.on = false; o.vx = o.vy = o.wx = o.wy = 0;
        S.potted.push({ n: i, q: gone });
        S.events.push({ k: 'pot', n: i, q: gone, x: o.x, y: o.y });
        continue;
      }
      for (let s = 0; s < SEGS.length; s++) {
        const g = SEGS[s], ex = g[2] - g[0], ey = g[3] - g[1];
        let t = ((o.x - g[0]) * ex + (o.y - g[1]) * ey) / (ex * ex + ey * ey);
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dx = o.x - g[0] - ex * t, dy = o.y - g[1] - ey * t, d2 = dx * dx + dy * dy;
        if (d2 >= R * R || !d2) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, vn = o.vx * nx + o.vy * ny;
        o.x += nx * (R - d); o.y += ny * (R - d);
        if (vn >= 0) continue;
        const tx = ny, ty = -nx;
        let vt = o.vx * tx + o.vy * ty;
        const wn = o.wx * nx + o.wy * ny, wt = o.wx * tx + o.wy * ty;
        vt = vt * .96 + o.sz * .38; o.sz *= .5;
        const out = -vn * E_RAIL;
        o.vx = nx * out + tx * vt; o.vy = ny * out + ty * vt;
        o.wx = nx * -wn * .25 + tx * wt * .8; o.wy = ny * -wn * .25 + ty * wt * .8;
        if (S.first != null) { S.rail = true; }
        S.railed[i] = 1;
        if (-vn > 90) S.events.push({ k: 'rail', v: -vn });
      }
    }
    S.steps++; S.t = S.steps * DT;
    if (!moving || S.steps > 800 * 30) { S.done = true; return false; }
    return true;
  };
  S.run = function () { while (S.step()) S.events.length = 0; return S; };
  S.balls = () => b.map(o => o.on ? [o.x, o.y] : null);
  return S;
}

/* ---------- rules ---------- */
const groupOf = n => n >= 1 && n <= 7 ? 0 : n >= 9 ? 1 : -1;
const remaining = (balls, g) => { let n = 0; for (let i = 1; i < 16; i++) if (balls[i] && groupOf(i) === g) n++; return n; };
const onEight = (s, p) => s.grp[p] != null && remaining(s.balls, s.grp[p]) === 0;
const legalTargets = (s, p) => {
  if (onEight(s, p)) return [8];
  const out = [];
  for (let i = 1; i < 16; i++) if (s.balls[i] && i !== 8 && (s.grp[p] == null || groupOf(i) === s.grp[p])) out.push(i);
  return out;
};
const free = (balls, x, y, skip) => balls.every((b, i) => !b || i === skip || (b[0] - x) * (b[0] - x) + (b[1] - y) * (b[1] - y) >= 4 * R * R);
function placeOK(s, x, y) {
  return x >= R && x <= W - R && y >= R && y <= H - R && (s.hand !== 'kitchen' || y >= HEAD) && free(s.balls, x, y, 0);
}
function spot(balls, n, x, y) {
  let p = y;
  while (p > R && !free(balls, x, p, n)) p -= 2;
  balls[n] = [x, p];
}
// applies the outcome of a finished simulation to the state
function judge(s, p, sim, call) {
  const before = s.balls, after = sim.balls();
  const eightTime = onEight(s, p);
  const potted = sim.potted.map(x => x.n), scratch = potted.includes(0), first = sim.first;
  let foul = '';
  if (scratch) foul = 'Scratch';
  else if (first == null) foul = 'No ball hit';
  else if (!s.breaking && eightTime && first !== 8) foul = 'Hit the wrong ball first';
  else if (!s.breaking && !eightTime && first === 8) foul = 'Hit the 8 first';
  else if (!s.breaking && !eightTime && s.grp[p] != null && groupOf(first) !== s.grp[p]) foul = 'Hit the wrong ball first';
  else if (!s.breaking && !potted.length && !sim.rail) foul = 'No ball reached a cushion';
  s.balls = after;
  s.shots[p]++;
  if (foul) s.fouls[p]++;
  const objects = potted.filter(n => n !== 0 && n !== 8);
  const eight = sim.potted.find(x => x.n === 8);
  if (eight) {
    if (s.breaking) spot(s.balls, 8, W / 2, FOOT);
    else {
      const wrongPocket = s.callRule && eight.q !== call;
      s.over = true;
      if (!eightTime || foul || wrongPocket) {
        s.win = 1 - p;
        s.why = !eightTime ? 'sank the 8 too early' : foul ? 'fouled while sinking the 8' : 'sank the 8 in the wrong pocket';
      } else { s.win = p; s.why = 'sank the 8'; }
    }
  }
  if (!s.over && !s.breaking && !foul && s.grp[p] == null && objects.length) {
    s.grp[p] = groupOf(objects[0]); s.grp[1 - p] = 1 - s.grp[p];
  }
  const own = s.breaking || s.grp[p] == null ? objects.length : objects.filter(n => groupOf(n) === s.grp[p]).length;
  const keep = !foul && own > 0;
  if (keep) { s.pots[p] += own; s.streak += own; s.best[p] = Math.max(s.best[p], s.streak); }
  s.note = foul ? foul + '. Ball in hand' : keep ? '' : objects.length ? 'Potted the wrong ball' : '';
  if (!after[0]) s.balls[0] = null;
  s.hand = foul ? (s.breaking && scratch ? 'kitchen' : 'any') : false;
  if (!s.over) {
    if (!keep) { s.turn = 1 - p; s.streak = 0; }
    if (s.hand) { let y = HEAD; while (y < H - R && !free(s.balls, W / 2, y, 0)) y += R; if (!s.balls[0] || s.hand === 'kitchen') s.balls[0] = [W / 2, y]; }
  }
  s.breaking = false;
  s.line.push([0, 1].map(q => s.grp[q] == null ? 7 : remaining(s.balls, s.grp[q])));
  return { foul, keep, potted, before };
}
function rack(rand) {
  const order = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15];
  for (let i = order.length - 1; i > 0; i--) { const j = rand() * (i + 1) | 0; const t = order[i]; order[i] = order[j]; order[j] = t; }
  // back corners: one solid, one stripe
  const take = f => order.splice(order.findIndex(f), 1)[0];
  const solid = take(n => n < 8), stripe = take(n => n > 8);
  const balls = new Array(16).fill(null);
  balls[0] = [W / 2, HEAD];
  for (let row = 0; row < 5; row++) for (let k = 0; k <= row; k++) {
    const n = row === 2 && k === 1 ? 8 : row === 4 && k === 0 ? solid : row === 4 && k === 4 ? stripe : order.pop();
    balls[n] = [W / 2 + (k - row / 2) * (2 * R + .3) + (rand() - .5) * .25, FOOT - row * (1.7321 * R + .3) + (rand() - .5) * .25];
  }
  return balls;
}

/* ---------- bot ---------- */
const copy = s => JSON.parse(JSON.stringify(s));
function clearPath(balls, ax, ay, bx, by, skipA, skipB) {
  const ex = bx - ax, ey = by - ay, l2 = ex * ex + ey * ey || 1;
  for (let i = 0; i < 16; i++) {
    const b = balls[i];
    if (!b || i === skipA || i === skipB) continue;
    const t = ((b[0] - ax) * ex + (b[1] - ay) * ey) / l2;
    if (t <= 0 || t >= 1) continue;
    const dx = b[0] - ax - ex * t, dy = b[1] - ay - ey * t;
    if (dx * dx + dy * dy < 3.8 * R * R) return false;
  }
  return true;
}
function candidates(s, p, cue) {
  const out = [];
  for (const n of legalTargets(s, p)) {
    const b = s.balls[n];
    for (let q = 0; q < 6; q++) {
      const A = AIM_AT[q];
      let tx = A[0] - b[0], ty = A[1] - b[1];
      const td = Math.hypot(tx, ty) || 1; tx /= td; ty /= td;
      if ((q === 2 || q === 3) && Math.abs(tx) < .5) continue;
      const gx = b[0] - tx * 2 * R, gy = b[1] - ty * 2 * R;
      if (gx < R || gx > W - R || gy < R || gy > H - R) continue;
      let cx = gx - cue[0], cy = gy - cue[1];
      const cd = Math.hypot(cx, cy) || 1; cx /= cd; cy /= cd;
      const cut = cx * tx + cy * ty;
      if (cut < .22) continue;
      if (!clearPath(s.balls, cue[0], cue[1], gx, gy, 0, n) || !clearPath(s.balls, b[0], b[1], A[0], A[1], 0, n)) continue;
      out.push({ n, q, dx: cx, dy: cy, gx, gy, tx, ty, dist: cd + td, score: cut * cut / (1 + cd / 500 + td / 330) });
    }
  }
  return out.sort((a, b) => b.score - a.score);
}
function powerFor(c) {
  const cut = c.dx * c.tx + c.dy * c.ty;
  return Math.min(.85, .17 + c.dist / 3400 + (1 - cut) * .22);
}
function judgeShot(s, p, act) {
  const t = copy(s);
  if (act.cx != null) t.balls[0] = [act.cx, act.cy];
  const sim = createSim(t.balls, act).run();
  const r = judge(t, p, sim, act.call);
  if (t.over) return t.win === p ? 1000 : -1000;
  const next = t.balls[0] ? candidates(t, t.turn, t.balls[0]) : [];
  const q = next.length ? next[0].score : 0;
  if (r.foul) return -120;
  return r.keep ? 100 + r.potted.length * 8 + q * 60 : -q * 40;
}
const LV = {
  1: { err: .05, perr: .22, k: 0, ms: 0 }, 2: { err: .024, perr: .13, k: 0, ms: 0 }, 3: { err: .011, perr: .07, k: 3, ms: 60 },
  4: { err: .0045, perr: .035, k: 7, ms: 140 }, 5: { err: .0011, perr: .012, k: 14, ms: 320 }
};
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2;
function think(s, p, diff) {
  const lv = LV[diff] || LV[3];
  const t0 = Date.now();
  const noisy = a => {
    const e = gauss() * lv.err, c = Math.cos(e), n = Math.sin(e);
    const dx = a.dx * c - a.dy * n, dy = a.dx * n + a.dy * c;
    a.dx = dx; a.dy = dy;
    a.p = Math.max(.04, Math.min(1, a.p * (1 + gauss() * lv.perr)));
    return a;
  };
  const shotOf = (c, pw, sp, cue) => {
    const a = { dx: c.dx, dy: c.dy, p: pw, sp: sp || 0, side: 0, call: c.q };
    if (cue) { a.cx = cue[0]; a.cy = cue[1]; }
    return a;
  };
  if (s.breaking) {
    const cue = [W / 2 + (Math.random() - .5) * 60, HEAD];
    const apex = [W / 2, FOOT];
    const dx = apex[0] - cue[0], dy = apex[1] - cue[1], d = Math.hypot(dx, dy);
    return noisy({ dx: dx / d, dy: dy / d, p: [0, .55, .7, .84, .95, 1][diff] || .84, sp: diff >= 4 ? -.15 : 0, side: 0, cx: cue[0], cy: cue[1], call: 0 });
  }
  let cue = s.balls[0], placed = null;
  if (s.hand && diff >= 2) {
    // set the cue ball behind the easiest pot
    let best = 0;
    for (const n of legalTargets(s, p)) for (let q = 0; q < 6; q++) {
      const b = s.balls[n], A = AIM_AT[q];
      let tx = A[0] - b[0], ty = A[1] - b[1];
      const td = Math.hypot(tx, ty) || 1; tx /= td; ty /= td;
      const x = b[0] - tx * (2 * R + 110), y = b[1] - ty * (2 * R + 110);
      if (!placeOK(s, x, y) || !clearPath(s.balls, x, y, b[0] - tx * 2 * R, b[1] - ty * 2 * R, 0, n) || !clearPath(s.balls, b[0], b[1], A[0], A[1], 0, n)) continue;
      if ((q === 2 || q === 3) && Math.abs(tx) < .6) continue;
      const v = 1 / (1 + td / 250);
      if (v > best) { best = v; placed = [x, y]; }
    }
    if (placed) cue = placed;
  }
  const list = candidates(s, p, cue);
  if (list.length && !lv.k) {
    const c = list[diff === 1 ? Math.random() * Math.min(5, list.length) | 0 : 0];
    return noisy(shotOf(c, powerFor(c) + (diff === 1 ? .12 : 0), 0, placed));
  }
  let best = null, bv = -1e9;
  const attempt = a => { const v = judgeShot(s, p, a); if (v > bv) { bv = v; best = a; } };
  if (lv.k) {
    const spins = diff >= 5 ? [0, -.5, .5] : [0];
    outer: for (const sp of spins) for (const c of list.slice(0, lv.k)) for (const m of diff >= 4 ? [1, 1.45] : [1]) {
      if (best && Date.now() - t0 > lv.ms) break outer;
      attempt(shotOf(c, Math.min(1, powerFor(c) * m), sp, placed));
    }
  }
  if (bv < 50) {
    // no pot on: find a legal hit, preferably one that leaves nothing
    const targets = legalTargets(s, p);
    const tries = diff <= 2 ? 4 : diff * 8;
    for (let i = 0; i < tries; i++) {
      const b = s.balls[targets[i % targets.length]];
      const a = Math.atan2(b[1] - cue[1], b[0] - cue[0]) + (i < targets.length ? 0 : (Math.random() - .5) * (diff >= 4 && i > tries / 2 ? 6.28 : .12));
      const act = { dx: Math.cos(a), dy: Math.sin(a), p: .25 + Math.random() * .4, sp: 0, side: 0, call: 0 };
      if (placed) { act.cx = cue[0]; act.cy = cue[1]; }
      if (s.callRule && targets[0] === 8) act.call = list.length ? list[0].q : 0;
      if (diff <= 2) { best = act; break; }
      attempt(act);
      if (Date.now() - t0 > lv.ms * 1.5 && bv > -100) break;
    }
  }
  return noisy(best);
}

/* ---------- drawing ---------- */
const COLORS = ['#f4f0e4', '#f2bd05', '#1d4fc0', '#d1262d', '#55278a', '#f0741a', '#12804a', '#85202c', '#151517'];
const colorOf = n => COLORS[n > 8 ? n - 8 : n];
const rgb = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
const WHITE = [244, 240, 228];
// A ball is a little sphere rendered per pixel from its orientation, so numbers and stripes really roll.
function ballSprite(size, n) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const g = cv.getContext('2d'), img = g.createImageData(size, size);
  const col = rgb(colorOf(n)), r = size / 2 - .5;
  // orientation: rows are the ball's x, y, z axes in screen space
  const m = n === 0 ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : [1, 0, 0, 0, .94, -.34, 0, .34, .94];
  const draw = () => {
    const d = img.data;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const px = (x - r) / r, py = (y - r) / r, q = px * px + py * py, i = (y * size + x) * 4;
      if (q > 1.08) { d[i + 3] = 0; continue; }
      const z = Math.sqrt(Math.max(0, 1 - q));
      const lx = m[0] * px + m[1] * py + m[2] * z, ly = m[3] * px + m[4] * py + m[5] * z, lz = m[6] * px + m[7] * py + m[8] * z;
      let c = col;
      if (n === 0) { if (Math.abs(lx) > .975 || Math.abs(ly) > .975 || Math.abs(lz) > .975) c = [196, 36, 44]; }
      else if (lz > .85 || lz < -.85) c = WHITE;
      else if (n > 8 && (ly > .56 || ly < -.56)) c = WHITE;
      const lit = Math.max(0, -px * .38 - py * .52 + z * .76), shade = .38 + .72 * lit, spec = Math.pow(lit, 26) * 190;
      d[i] = Math.min(255, c[0] * shade + spec); d[i + 1] = Math.min(255, c[1] * shade + spec); d[i + 2] = Math.min(255, c[2] * shade + spec);
      d[i + 3] = q <= .92 ? 255 : Math.max(0, (1.08 - q) / .16) * 255;
    }
    g.putImageData(img, 0, 0);
    if (n && size >= 20) {
      const s = m[8] >= 0 ? 1 : -1, nx = m[6] * s, ny = m[7] * s, nz = m[8] * s;
      if (nz > .45) {
        g.save();
        g.translate(r + .5 + nx * r * .95, r + .5 + ny * r * .95);
        const ang = Math.atan2(ny, nx);
        g.rotate(ang); g.scale(nz, 1); g.rotate(-ang);
        g.fillStyle = '#111'; g.font = '700 ' + Math.round(size * (n > 9 ? .3 : .36)) + 'px system-ui,sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 0, size * .02);
        g.restore();
      }
    }
  };
  // roll the ball: axis (ax, ay, 0), angle in radians
  const roll = (ax, ay, angle) => {
    const c = Math.cos(angle), s = Math.sin(angle), t = 1 - c;
    for (let k = 0; k < 9; k += 3) {
      const x = m[k], y = m[k + 1], z = m[k + 2], dot = ax * x + ay * y;
      m[k] = x * c + (ay * z) * s + ax * dot * t;
      m[k + 1] = y * c + (-ax * z) * s + ay * dot * t;
      m[k + 2] = z * c + (ax * y - ay * x) * s;
    }
    draw();
  };
  draw();
  return { cv, roll };
}

const CSS = `
.g-pool-8ball{position:relative;width:100%;height:100%;display:flex;flex-direction:column;color:#e9edf6;user-select:none;-webkit-user-select:none;background:radial-gradient(120% 80% at 50% 40%,#232a38,#0b0e15)}
.g-pool-8ball .hud{display:flex;gap:8px;padding:6px 8px 2px;flex:none}
.g-pool-8ball .pl{flex:1;min-width:0;padding:5px 9px;border-radius:12px;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.04)}
.g-pool-8ball .pl.on{border-color:#ffd76a;background:rgba(255,215,106,.1)}
.g-pool-8ball .nm{font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.g-pool-8ball .rem{display:flex;gap:3px;height:15px;align-items:center;font-size:11px;color:#9aa5bd}
.g-pool-8ball .rem i{width:13px;height:13px;border-radius:50%;box-shadow:inset -2px -3px 4px rgba(0,0,0,.45),inset 1px 1px 2px rgba(255,255,255,.5)}
.g-pool-8ball .msg{text-align:center;font-size:13px;font-weight:600;min-height:18px;padding:0 8px;flex:none}
.g-pool-8ball .mid{flex:1;min-height:0;display:flex}
.g-pool-8ball .tb{flex:1;min-width:0;position:relative}
.g-pool-8ball canvas.t{position:absolute;inset:0;width:100%;height:100%;touch-action:none}
.g-pool-8ball .pow{width:52px;flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;touch-action:none;cursor:ns-resize}
.g-pool-8ball .track{position:relative;width:26px;height:72%;max-height:420px;border-radius:13px;background:#151a26;border:1px solid rgba(255,255,255,.16);overflow:hidden}
.g-pool-8ball .fill{position:absolute;left:0;right:0;top:0;height:0;background:linear-gradient(#58c26b,#f0c53a 60%,#e0483c);background-size:100% 400px}
.g-pool-8ball .knob{position:absolute;left:2px;right:2px;top:2px;height:22px;border-radius:11px;background:linear-gradient(#fff,#b9c0d0);box-shadow:0 2px 5px rgba(0,0,0,.5)}
.g-pool-8ball .pow span{font-size:11px;color:#9aa5bd;font-weight:700}
.g-pool-8ball .ctl{display:flex;gap:8px;padding:6px 8px calc(6px + env(safe-area-inset-bottom));align-items:center;flex:none}
.g-pool-8ball .fine{flex:1;height:44px;border-radius:12px;border:1px solid rgba(255,255,255,.16);background:repeating-linear-gradient(90deg,transparent 0 11px,rgba(255,255,255,.28) 11px 12px) #151a26;touch-action:none;cursor:ew-resize;display:grid;place-items:center;font-size:11px;font-weight:700;color:#c8d0e4;text-shadow:0 0 6px #151a26,0 0 6px #151a26}
.g-pool-8ball .spin{width:46px;height:46px;border-radius:50%;border:0;background:radial-gradient(circle at 35% 30%,#fff,#d9d4c4 60%,#9a9686);position:relative;flex:none;cursor:pointer}
.g-pool-8ball .spin i,.g-pool-8ball .big i{position:absolute;width:22%;height:22%;border-radius:50%;background:#d1262d;transform:translate(-50%,-50%);left:50%;top:50%}
.g-pool-8ball .ov{position:absolute;inset:0;z-index:8;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:rgba(5,7,12,.8)}
.g-pool-8ball .big{width:220px;height:220px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,#d9d4c4 60%,#8f8b7c);position:relative;touch-action:none}
.g-pool-8ball .big i{width:34px;height:34px}
.g-pool-8ball .ov button{min-height:46px;padding:0 24px;border-radius:12px;border:0;background:#ffd76a;color:#2b2004;font-weight:800;font-size:14px;cursor:pointer}
.g-pool-8ball .ov p{margin:0;font-size:13px;color:#c8d0e4}
`;
if (typeof Arcade !== 'undefined' && Arcade.css) Arcade.css(CSS);

const mk = (tag, cls, txt, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; };
const mmss = ms => { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const RAIL = 46;

function mount(host, ctx) {
  const root = mk('div', 'g-pool-8ball', null, host);
  const hud = mk('div', 'hud', null, root);
  const plates = [0, 1].map(i => {
    const e = mk('div', 'pl', null, hud);
    mk('div', 'nm', ctx.name(i) + (ctx.me === i ? ' (you)' : ''), e);
    return { e, rem: mk('div', 'rem', null, e) };
  });
  const msg = mk('div', 'msg', '', root);
  const mid = mk('div', 'mid', null, root), tb = mk('div', 'tb', null, mid);
  const cv = mk('canvas', 't', null, tb), g = cv.getContext('2d');
  const pow = mk('div', 'pow', null, mid);
  mk('span', null, 'PULL', pow);
  const track = mk('div', 'track', null, pow), fill = mk('div', 'fill', null, track), knob = mk('div', 'knob', null, track);
  const pct = mk('span', null, '0%', pow);
  const ctl = mk('div', 'ctl', null, root);
  const fine = mk('div', 'fine', 'FINE AIM', ctl);
  const spinBtn = mk('button', 'spin', null, ctl), spinDot = mk('i', null, null, spinBtn);
  spinBtn.setAttribute('aria-label', 'Set spin');

  let S = null, shown = null, queue = [], sim = null, simAcc = 0, last = 0, raf = 0, dead = false, report = null;
  let aim = -Math.PI / 2, power = 0, spin = { sp: 0, side: 0 }, call = -1, hand = null, drag = null, ov = null, stroke = 0, hitT = 0, sinking = [];
  let vw = 0, vh = 0, dpr = 1, scale = 1, ox = 0, oy = 0, rot = false, felt = null, sprites = [], spriteSize = 0;
  let balls = [];

  const toScreen = (x, y) => rot ? [ox + y * scale, oy + (W - x) * scale] : [ox + x * scale, oy + y * scale];
  const toWorld = (px, py) => rot ? [W - (py - oy) / scale, (px - ox) / scale] : [(px - ox) / scale, (py - oy) / scale];

  function paintTable() {
    felt = document.createElement('canvas'); felt.width = cv.width; felt.height = cv.height;
    const c = felt.getContext('2d');
    c.scale(dpr, dpr);
    if (rot) { c.translate(ox, oy + W * scale); c.rotate(-Math.PI / 2); } else c.translate(ox, oy);
    c.scale(scale, scale);
    const rr = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
    c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 26 * scale * dpr; c.shadowOffsetY = 10 * scale * dpr;
    const wood = c.createLinearGradient(-RAIL, 0, W + RAIL, 0);
    wood.addColorStop(0, '#5a2f17'); wood.addColorStop(.06, '#8a4d26'); wood.addColorStop(.5, '#6d3a1c'); wood.addColorStop(.94, '#8a4d26'); wood.addColorStop(1, '#4a2511');
    c.fillStyle = wood; rr(-RAIL, -RAIL, W + 2 * RAIL, H + 2 * RAIL, 44); c.fill();
    c.shadowColor = 'transparent';
    c.strokeStyle = 'rgba(255,220,180,.25)'; c.lineWidth = 2; rr(-RAIL + 3, -RAIL + 3, W + 2 * RAIL - 6, H + 2 * RAIL - 6, 41); c.stroke();
    // cloth
    c.fillStyle = '#0f6b50'; c.fillRect(-20, -20, W + 40, H + 40);
    const lamp = c.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, H * .62);
    lamp.addColorStop(0, '#1a9470'); lamp.addColorStop(1, '#0d5c46');
    c.fillStyle = lamp; c.fillRect(0, 0, W, H);
    // pocket holes
    for (const P of POCKETS) {
      c.fillStyle = '#20140c'; c.beginPath(); c.arc(P[0], P[1], P[2] + 5, 0, 7); c.fill();
      c.fillStyle = '#050505'; c.beginPath(); c.arc(P[0], P[1], P[2], 0, 7); c.fill();
    }
    // cushions
    const cush = pts => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fillStyle = '#128060'; c.fill(); c.strokeStyle = 'rgba(180,255,220,.35)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(pts[1][0], pts[1][1]); c.lineTo(pts[2][0], pts[2][1]); c.stroke(); };
    const D = 20;
    cush([[CM - D, -D], [CM, 0], [W - CM, 0], [W - CM + D, -D]]);
    cush([[CM - D, H + D], [CM, H], [W - CM, H], [W - CM + D, H + D]]);
    for (const [x, o] of [[0, -D], [W, D]]) {
      cush([[x + o, CM - D], [x, CM], [x, H / 2 - SM], [x + o, H / 2 - SM + 7]]);
      cush([[x + o, H / 2 + SM - 7], [x, H / 2 + SM], [x, H - CM], [x + o, H - CM + D]]);
    }
    // sights and spots
    c.fillStyle = '#efe6cf';
    const dia = (x, y) => { c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillRect(-4, -4, 8, 8); c.restore(); };
    for (let i = 1; i < 4; i++) { dia(W * i / 4, -33); dia(W * i / 4, H + 33); }
    for (let i = 1; i < 8; i++) if (i !== 4) { dia(-33, H * i / 8); dia(W + 33, H * i / 8); }
    c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, HEAD); c.lineTo(W, HEAD); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(W / 2, FOOT, 3.5, 0, 7); c.fill();
  }
  function layout() {
    const r = tb.getBoundingClientRect();
    vw = r.width || 300; vh = r.height || 500;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
    rot = vw > vh * 1.15;
    const tw = W + 2 * RAIL, th = H + 2 * RAIL;
    scale = rot ? Math.min(vw / th, vh / tw) : Math.min(vw / tw, vh / th);
    ox = (vw - (rot ? H : W) * scale) / 2; oy = (vh - (rot ? W : H) * scale) / 2;
    const size = Math.max(10, Math.round(2 * R * scale * dpr));
    if (size !== spriteSize) { spriteSize = size; sprites = Array.from({ length: 16 }, (_, n) => ballSprite(size, n)); }
    paintTable();
  }

  const myShot = () => S && !S.over && !sim && !queue.length && ctx.isMine(S.turn);
  const needCall = () => S.callRule && onEight(S, S.turn);
  const cuePos = () => hand || balls[0];

  // first thing the cue ball would touch along the aim line
  function trace(c, dx, dy) {
    let best = 1e9, hit = null;
    for (let i = 1; i < 16; i++) {
      const b = balls[i]; if (!b) continue;
      const ex = b[0] - c[0], ey = b[1] - c[1], t = ex * dx + ey * dy;
      if (t <= 0) continue;
      const d2 = ex * ex + ey * ey - t * t;
      if (d2 > 4 * R * R) continue;
      const at = t - Math.sqrt(4 * R * R - d2);
      if (at < best) { best = at; hit = i; }
    }
    for (const t of [dx > 0 ? (W - R - c[0]) / dx : (R - c[0]) / dx, dy > 0 ? (H - R - c[1]) / dy : (R - c[1]) / dy]) if (t >= 0 && t < best) { best = t; hit = null; }
    return { d: best, hit };
  }

  function drawFrame() {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, cv.width, cv.height);
    g.drawImage(felt, 0, 0);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!S) return;
    const br = R * scale;
    if (S.callRule && !S.over && !sim && onEight(S, S.turn)) for (let q = 0; q < 6; q++) {
      const p = toScreen(POCKETS[q][0], POCKETS[q][1]);
      g.beginPath(); g.arc(p[0], p[1], POCKETS[q][2] * scale + 3, 0, 7);
      g.lineWidth = q === call ? 3.5 : 1; g.strokeStyle = q === call ? '#ffd76a' : 'rgba(255,215,106,.4)'; g.stroke();
    }
    const list = sim ? sim.b.map(o => o.on ? [o.x, o.y] : null) : balls.slice();
    if (!sim && hand) list[0] = hand;
    for (let i = 0; i < 16; i++) {
      const b = list[i]; if (!b) continue;
      const p = toScreen(b[0], b[1]);
      g.fillStyle = 'rgba(0,0,0,.32)'; g.beginPath(); g.ellipse(p[0] + br * .35, p[1] + br * .5, br * 1.02, br * .9, 0, 0, 7); g.fill();
    }
    for (let i = 0; i < 16; i++) {
      const b = list[i]; if (!b) continue;
      const p = toScreen(b[0], b[1]);
      g.drawImage(sprites[i].cv, p[0] - br, p[1] - br, br * 2, br * 2);
    }
    if (S.marks && !sim && !S.over && !queue.length && !S.breaking && ctx.isMine(S.turn)) {
      g.strokeStyle = 'rgba(255,215,106,.85)'; g.lineWidth = 1.6;
      for (const n of legalTargets(S, S.turn)) { const b = list[n]; if (!b) continue; const p = toScreen(b[0], b[1]); g.beginPath(); g.arc(p[0], p[1], br * 1.45, 0, 7); g.stroke(); }
    }
    sinking = sinking.filter(k => performance.now() - k.t < 220);
    for (const k of sinking) {
      const f = (performance.now() - k.t) / 220, P = POCKETS[k.q];
      const p = toScreen(k.x + (P[0] - k.x) * f, k.y + (P[1] - k.y) * f), r = br * (1 - f * .55);
      g.globalAlpha = 1 - f; g.drawImage(sprites[k.n].cv, p[0] - r, p[1] - r, r * 2, r * 2); g.globalAlpha = 1;
    }
    const c = list[0];
    if (sim && stroke > 0 && sim.shotFrom) return;
    if (!sim && !S.over && c && !queue.length) {
      const mine = ctx.isMine(S.turn);
      if (mine && S.hand) {
        const p = toScreen(c[0], c[1]);
        g.setLineDash([4, 4]); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(p[0], p[1], br * 2.2, 0, 7); g.stroke(); g.setLineDash([]);
      }
      if (mine) {
        const dx = Math.cos(aim), dy = Math.sin(aim), t = trace(c, dx, dy);
        const gx = c[0] + dx * t.d, gy = c[1] + dy * t.d;
        const a = toScreen(c[0] + dx * R, c[1] + dy * R), z = toScreen(gx, gy);
        g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(z[0], z[1]); g.stroke();
        g.beginPath(); g.arc(z[0], z[1], br, 0, 7); g.stroke();
        if (t.hit != null && S.guide !== 'off') {
          const b = balls[t.hit];
          let nx = b[0] - gx, ny = b[1] - gy; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
          const cut = Math.max(0, dx * nx + dy * ny), len = (S.guide === 'long' ? 260 : 70) * (.25 + .75 * cut);
          const p1 = toScreen(b[0], b[1]), p2 = toScreen(b[0] + nx * len, b[1] + ny * len);
          const q1 = toScreen(gx + (dx - nx * cut) * 60, gy + (dy - ny * cut) * 60);
          g.beginPath(); g.moveTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); g.moveTo(z[0], z[1]); g.lineTo(q1[0], q1[1]); g.stroke();
        }
        drawStick(c, aim, 8 + power * 120 - stroke);
      }
    }
  }
  function drawStick(c, a, back) {
    const dx = Math.cos(a), dy = Math.sin(a);
    const at = d => toScreen(c[0] - dx * (R + d), c[1] - dy * (R + d));
    const seg = (d0, d1, w0, w1, color) => {
      const p = at(back + d0), q = at(back + d1);
      let ex = q[0] - p[0], ey = q[1] - p[1]; const l = Math.hypot(ex, ey) || 1; ex /= l; ey /= l;
      g.fillStyle = color; g.beginPath();
      g.moveTo(p[0] - ey * w0 * scale, p[1] + ex * w0 * scale); g.lineTo(q[0] - ey * w1 * scale, q[1] + ex * w1 * scale);
      g.lineTo(q[0] + ey * w1 * scale, q[1] - ex * w1 * scale); g.lineTo(p[0] + ey * w0 * scale, p[1] - ex * w0 * scale);
      g.closePath(); g.fill();
    };
    seg(0, 6, 3.4, 3.5, '#3b6ea8'); seg(6, 18, 3.5, 3.7, '#f1ede0'); seg(18, 250, 3.7, 5.8, '#d9ac6c'); seg(250, 330, 5.8, 6.8, '#2a1a10'); seg(330, 420, 6.8, 7.6, '#5b2a1c');
  }

  function frame(now) {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    if (sim) {
      if (stroke > 0) { stroke += dt * 900; if (stroke >= 8 + sim.pw * 120) { stroke = 0; ctx.sfx('place'); } }
      else {
        simAcc += dt;
        const prev = sim.b.map(o => [o.x, o.y]);
        let n = 0;
        while (simAcc >= DT && !sim.done) { sim.step(); simAcc -= DT; n++; }
        sim.b.forEach((o, i) => {
          if (!o.on) return;
          const dx = o.x - prev[i][0], dy = o.y - prev[i][1], d = Math.hypot(dx, dy);
          if (d > .05) sprites[i].roll(rot ? dx / d : -dy / d, rot ? dy / d : dx / d, d / R);
        });
        for (const e of sim.events) {
          if (e.k === 'pot') { sinking.push({ n: e.n, q: e.q, x: e.x, y: e.y, t: now }); ctx.sfx('pop'); }
          else if (now - hitT > 70 && e.v > 120) { hitT = now; ctx.sfx(e.k === 'hit' ? 'tap' : 'tick'); }
        }
        sim.events.length = 0;
        if (sim.done) { const st = sim.after; sim = null; apply(st); next(); }
      }
    }
    drawFrame();
  }

  function apply(s) {
    S = s; balls = s.balls.slice(); hand = null; power = 0; call = -1;
    paintPower();
    if (s.hand && balls[0]) hand = balls[0].slice();
    for (const i of [0, 1]) {
      const pl = plates[i];
      pl.e.classList.toggle('on', !s.over && s.turn === i);
      pl.rem.textContent = '';
      if (s.grp[i] == null) pl.rem.textContent = 'Table open';
      else {
        let any = false;
        for (let n = 1; n < 16; n++) if (s.balls[n] && groupOf(n) === s.grp[i]) { any = true; const d = mk('i', null, null, pl.rem); d.style.background = n > 8 ? 'linear-gradient(#f4f0e4 24%,' + colorOf(n) + ' 24% 76%,#f4f0e4 76%)' : colorOf(n); }
        if (!any) { const d = mk('i', null, null, pl.rem); d.style.background = '#151517'; }
      }
    }
    const who = ctx.me === s.turn ? 'Your shot' : ctx.name(s.turn) + "'s shot";
    msg.textContent = s.over ? G.result(s).text : (s.note ? s.note + '. ' : '') + who +
      (s.breaking ? ' to break' : '') + (ctx.isMine(s.turn) && s.hand ? ': drag the cue ball' : ctx.isMine(s.turn) && needCall() ? ': tap a pocket for the 8' : '');
    pow.style.opacity = ctl.style.opacity = !s.over && ctx.isMine(s.turn) ? '' : '.35';
    // aim at the nearest legal ball to start with
    if (!s.over && ctx.isMine(s.turn) && cuePos()) {
      const c = cuePos();
      let best = null;
      for (const n of legalTargets(s, s.turn)) { const b = s.balls[n], d = Math.hypot(b[0] - c[0], b[1] - c[1]); if (!best || d < best.d) best = { d, a: Math.atan2(b[1] - c[1], b[0] - c[0]) }; }
      aim = s.breaking ? -Math.PI / 2 : best ? best.a : aim;
    }
    if (s.over) setTimeout(showReport, 900);
  }
  function next() {
    if (sim || !queue.length) return;
    const s = queue.shift();
    if (S && s.shot && s.shot.n === S.n + 1) {
      sim = createSim(s.shot.from, s.shot.a); sim.after = s; sim.pw = s.shot.a.p; simAcc = 0;
      balls = s.shot.from.slice(); hand = null;
      aim = Math.atan2(s.shot.a.dy, s.shot.a.dx); power = s.shot.a.p;
      // a short visible stroke before the balls move
      stroke = 1;
      msg.textContent = (ctx.me === s.shot.p ? 'Your' : ctx.name(s.shot.p) + "'s") + ' shot';
      paintPower();
    } else { apply(s); next(); }
  }
  function showReport() {
    if (report || dead) return;
    const r = G.result(S);
    const both = a => a[0] + ' / ' + a[1];
    report = Arcade.ui.report(host, {
      title: ctx.me >= 0 ? (r.winner === ctx.me ? 'You win' : 'You lose') : ctx.name(r.winner) + ' wins', sub: r.text,
      xLabel: 'Shots', yLabel: 'Balls left to pot',
      series: [{ name: ctx.name(0), color: '#ffd76a', data: S.line.map(l => l[0]) }, { name: ctx.name(1), color: '#4fc3ff', data: S.line.map(l => l[1]) }],
      stats: [['Shots', both(S.shots)], ['Balls potted', both(S.pots)], ['Fouls', both(S.fouls)], ['Best run', both(S.best)], ['Pot rate', both(S.pots.map((v, i) => Math.round(100 * v / Math.max(1, S.shots[i])) + '%'))], ['Game time', mmss(S.t1 - S.t0)]],
      buttons: [{ label: 'Continue', primary: true, onClick: () => { report.close(); root.style.zIndex = ''; } }]
    });
  }

  function paintPower() {
    const h = track.clientHeight - 26;
    knob.style.top = 2 + power * h + 'px';
    fill.style.height = (power ? power * h + 24 : 0) + 'px';
    pct.textContent = Math.round(power * 100) + '%';
  }
  function shoot() {
    if (!myShot() || power < .04) return;
    if (needCall() && call < 0) { ctx.sfx('bad'); msg.textContent = 'Tap the pocket you want for the 8'; power = 0; paintPower(); return; }
    const a = { dx: Math.cos(aim), dy: Math.sin(aim), p: power, sp: spin.sp, side: spin.side, call: Math.max(0, call) };
    if (S.hand && hand) { a.cx = hand[0]; a.cy = hand[1]; }
    spin = { sp: 0, side: 0 }; spinDot.style.left = spinDot.style.top = '50%';
    ctx.send(a);
  }
  let pdrag = null;
  pow.addEventListener('pointerdown', e => { if (!myShot()) return; e.preventDefault(); pdrag = e.pointerId; try { pow.setPointerCapture(e.pointerId); } catch (x) {} pdragY = e.clientY; });
  let pdragY = 0;
  pow.addEventListener('pointermove', e => {
    if (pdrag !== e.pointerId) return;
    power = Math.max(0, Math.min(1, (e.clientY - pdragY) / Math.max(120, track.clientHeight * .85)));
    paintPower();
  });
  pow.addEventListener('pointerup', e => { if (pdrag !== e.pointerId) return; pdrag = null; shoot(); });
  pow.addEventListener('pointercancel', () => { pdrag = null; power = 0; paintPower(); });

  let fx = null;
  fine.addEventListener('pointerdown', e => { e.preventDefault(); fx = e.clientX; try { fine.setPointerCapture(e.pointerId); } catch (x) {} });
  fine.addEventListener('pointermove', e => { if (fx == null) return; aim += (e.clientX - fx) * .0017; fine.style.backgroundPositionX = e.clientX + 'px'; fx = e.clientX; });
  fine.addEventListener('pointerup', () => { fx = null; });
  fine.addEventListener('pointercancel', () => { fx = null; });

  spinBtn.addEventListener('click', () => {
    if (!myShot() || ov) return;
    ov = mk('div', 'ov', null, root);
    mk('p', null, 'Top spins forward, bottom draws back, sides turn off cushions', ov);
    const big = mk('div', 'big', null, ov), dot = mk('i', null, null, big);
    const show = () => {
      dot.style.left = 50 + spin.side * 34 + '%'; dot.style.top = 50 - spin.sp * 34 + '%';
      spinDot.style.left = 50 + spin.side * 34 + '%'; spinDot.style.top = 50 - spin.sp * 34 + '%';
    };
    const set = e => {
      const r = big.getBoundingClientRect();
      let x = (e.clientX - r.left - r.width / 2) / (r.width * .34), y = -(e.clientY - r.top - r.height / 2) / (r.height * .34);
      const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
      spin = { side: Math.round(x * 100) / 100, sp: Math.round(y * 100) / 100 }; show();
    };
    let down = false;
    big.addEventListener('pointerdown', e => { down = true; try { big.setPointerCapture(e.pointerId); } catch (x) {} set(e); });
    big.addEventListener('pointermove', e => { if (down) set(e); });
    big.addEventListener('pointerup', () => { down = false; });
    mk('button', null, 'Done', ov).addEventListener('click', () => { ov.remove(); ov = null; });
    show();
  });

  const local = e => { const r = cv.getBoundingClientRect(); return toWorld(e.clientX - r.left, e.clientY - r.top); };
  cv.addEventListener('pointerdown', e => {
    if (!myShot() || !cuePos()) return;
    e.preventDefault();
    const p = local(e), c = cuePos();
    if (needCall()) {
      const q = POCKETS.findIndex(P => Math.hypot(P[0] - p[0], P[1] - p[1]) < 55);
      if (q >= 0) { call = q; ctx.sfx('tap'); msg.textContent = 'Pocket called. Pull to shoot'; return; }
    }
    const onCue = S.hand && Math.hypot(p[0] - c[0], p[1] - c[1]) < Math.max(34, 24 / scale);
    drag = { id: e.pointerId, move: onCue, a0: Math.atan2(p[1] - c[1], p[0] - c[0]), aim0: aim, x: e.clientX, y: e.clientY, moved: false };
    try { cv.setPointerCapture(e.pointerId); } catch (x) {}
  });
  cv.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId || !myShot()) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    drag.moved = true;
    const p = local(e);
    if (drag.move) {
      const x = Math.max(R, Math.min(W - R, p[0])), y = Math.max(S.hand === 'kitchen' ? HEAD : R, Math.min(H - R, p[1]));
      if (placeOK(S, x, y)) hand = [x, y];
    } else { const c = cuePos(); aim = drag.aim0 + Math.atan2(p[1] - c[1], p[0] - c[0]) - drag.a0; }
  });
  cv.addEventListener('pointerup', e => {
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.moved && !drag.move) { const p = local(e), c = cuePos(); aim = Math.atan2(p[1] - c[1], p[0] - c[0]); }
    drag = null;
  });
  cv.addEventListener('pointercancel', () => { drag = null; });

  layout();
  const ro = new ResizeObserver(() => { if (!dead) layout(); });
  ro.observe(tb);
  ctx.onState(s => {
    // stay above the platform's result card until the last shot has played out
    if (s.over && !report) root.style.zIndex = 6;
    if (!S) apply(s); else { queue.push(s); next(); }
  });
  raf = requestAnimationFrame(frame);
  // a phone that was locked skips straight to the latest table
  const vis = () => { if (!document.hidden) { last = performance.now(); if (queue.length > 1) { sim = null; stroke = 0; const s = queue.pop(); queue = []; apply(s); } } };
  document.addEventListener('visibilitychange', vis);
  return { destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', vis); if (report) report.close(); root.remove(); } };
}

function cover() {
  const ball = (x, y, r, n) => {
    const col = colorOf(n), id = 'po' + n;
    let o = '<ellipse cx="' + (x + r * .35) + '" cy="' + (y + r * .6) + '" rx="' + r + '" ry="' + r * .8 + '" fill="#000" opacity=".35"/><clipPath id="' + id + '"><circle cx="' + x + '" cy="' + y + '" r="' + r + '"/></clipPath><g clip-path="url(#' + id + ')">';
    o += '<rect x="' + (x - r) + '" y="' + (y - r) + '" width="' + 2 * r + '" height="' + 2 * r + '" fill="' + (n > 8 ? '#f4f0e4' : col) + '"/>';
    if (n > 8) o += '<rect x="' + (x - r) + '" y="' + (y - r * .55) + '" width="' + 2 * r + '" height="' + r * 1.1 + '" fill="' + col + '"/>';
    o += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="url(#poshade)"/></g>';
    if (n) o += '<circle cx="' + x + '" cy="' + y + '" r="' + r * .47 + '" fill="#f4f0e4"/><text x="' + x + '" y="' + (y + r * .23) + '" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="' + r * .62 + '" fill="#111">' + n + '</text>';
    return o + '<ellipse cx="' + (x - r * .36) + '" cy="' + (y - r * .46) + '" rx="' + r * .22 + '" ry="' + r * .15 + '" fill="#fff" opacity=".8"/>';
  };
  let o = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><radialGradient id="pofelt" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="#1ea077"/><stop offset="1" stop-color="#06362a"/></radialGradient>' +
    '<radialGradient id="poshade" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></radialGradient></defs><rect width="512" height="512" fill="url(#pofelt)"/>';
  const r = 46, cx = 296, cy = 190;
  const racked = [[0, 1], [-1, 11], [1, 3], [-2, 6], [0, 8], [2, 14]];
  const pos = [[0, 0], [-.5, -1], [.5, -1], [-1, -2], [0, -2], [1, -2]];
  pos.forEach((p, i) => { o += ball(cx + p[0] * r * 2.02, cy + p[1] * r * 1.75 + 70, r, racked[i][1]); });
  o += ball(176, 372, r, 0);
  o += '<g transform="rotate(-52 176 372)"><rect x="-118" y="364" width="236" height="17" rx="6" fill="#d9ac6c"/><rect x="-190" y="363" width="84" height="19" rx="6" fill="#4a1f14"/><rect x="104" y="365" width="12" height="15" fill="#f1ede0"/><rect x="116" y="365" width="8" height="15" fill="#3b6ea8"/></g>';
  return o + '</svg>';
}

const G = {
  id: 'pool-8ball', title: '8-Ball Pool', tagline: 'Real rules, real spin.',
  how: 'Drag on the table to aim, then pull the power bar down and let go. Clear your group (solids or stripes), then sink the 8 in the pocket you call. A foul gives the other player ball in hand.',
  colors: ['#0f8a66', '#052e22'], kind: 'turn', anyFirst: true, cat: 'classic', players: { min: 2, max: 2 }, modes: ['ai', 'local', 'party'], pace: 600,
  options: [
    { id: 'guide', label: 'Aim guide', type: 'select', choices: [{ v: 'long', label: 'Long' }, { v: 'short', label: 'Short' }, { v: 'off', label: 'Off' }], default: 'short' },
    { id: 'marks', label: 'Ring the balls you can hit', hint: 'Shows which balls are legal targets on your turn.', type: 'toggle', default: false },
    { id: 'call', label: 'Call the 8-ball pocket', hint: 'Standard rule. Sinking the 8 anywhere else loses.', type: 'toggle', default: true }
  ],
  cover, mount,
  sim: createSim, table: { W, H, R, HEAD },
  init(players, opts) {
    return { balls: rack(Math.random), turn: 0, grp: [null, null], breaking: true, hand: 'kitchen', over: false, win: -1, why: '', note: '', n: 0, shot: null, until: 0,
      callRule: !opts || opts.call !== false, guide: (opts && opts.guide) || 'short', marks: !!(opts && opts.marks), shots: [0, 0], fouls: [0, 0], pots: [0, 0], best: [0, 0], streak: 0, line: [[7, 7]], t0: Date.now(), t1: 0,
      nm: players.slice(0, 2).map(p => String(p.name || 'Player')) };
  },
  action(s, p, a) {
    if (!a || s.over || p !== s.turn) return null;
    const num = v => typeof v === 'number' && isFinite(v);
    if (!num(a.dx) || !num(a.dy) || !num(a.p) || (!a.dx && !a.dy)) return null;
    const act = { dx: a.dx, dy: a.dy, p: Math.max(.02, Math.min(1, a.p)), sp: Math.max(-1, Math.min(1, +a.sp || 0)), side: Math.max(-1, Math.min(1, +a.side || 0)) };
    const call = a.call | 0;
    if (a.cx != null) {
      if (!s.hand || !num(a.cx) || !num(a.cy) || !placeOK(s, a.cx, a.cy)) return null;
      s.balls[0] = [a.cx, a.cy];
    }
    if (!s.balls[0]) return null;
    const from = s.balls.slice();
    const sim = createSim(s.balls, act).run();
    judge(s, p, sim, call);
    s.n++;
    s.shot = { n: s.n, p, from, a: act };
    s.until = Date.now() + sim.t * 1000 + 900;
    if (s.over) s.t1 = Date.now();
    return s;
  },
  ai(s, p, diff) {
    if (s.over || p !== s.turn || Date.now() < s.until) return null;
    return think(s, p, diff == null ? 3 : diff);
  },
  result(s) {
    if (!s.over) return null;
    const loserFault = s.win >= 0 && s.why !== 'sank the 8';
    return { winner: s.win, draw: false, text: loserFault ? s.nm[1 - s.win] + ' ' + s.why : s.nm[s.win] + ' sank the 8 and wins' };
  }
};
Arcade.register(G);
})();
