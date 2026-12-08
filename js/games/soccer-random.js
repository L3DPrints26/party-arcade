/* Wobble Soccer: one button, two stiff players a side that rock, hop and kick. Every goal changes the rules.
   World is 960 x 540, ground at y 470. Sprites are Blender renders (tools/render-sprites.py). */
(function () {
  'use strict';
  Arcade.css(`
.g-soccer-random{position:relative;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;background:#101a3c;margin:0 auto}
.g-soccer-random canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
.g-soccer-random .pad{position:absolute;display:flex;align-items:center;justify-content:center;border-radius:22px;border:3px solid rgba(255,255,255,.7);color:#fff;font:900 20px "Arial Black",system-ui,sans-serif;text-shadow:0 2px 3px rgba(0,0,0,.5);box-sizing:border-box;box-shadow:0 6px 0 rgba(0,0,0,.3)}
.g-soccer-random .pad.on{transform:translateY(5px);box-shadow:0 1px 0 rgba(0,0,0,.3);filter:brightness(1.25)}
`);

  const W = 960, H = 540, GY = 470, GL = 96, BAR = GY - 197, SUB = 6, TLIM = 300;
  const PM = 3, PI_ = 3 * 2000;
  const CHARS = ['kid', 'buns', 'ginger', 'frog', 'robot', 'panda'];
  const COL = ['#2f7dff', '#ff3d4f'], TEAMS = ['Blue', 'Red'];
  // g gravity, br ball radius, bm ball mass, e ball bounce, drag, mu ground grip, head/leg size, jump, wind
  const BASE = { name: 'Kickoff', tip: 'First goal wins nothing yet', bg: 'stadium', ball: 'classic', g: 1, br: 22, bm: .5, e: .72, drag: .25, mu: .9, head: 28, leg: 54, jump: 1, wind: 0 };
  const MODS = [
    {}, // plain pitch
    { name: 'Beach ball', bg: 'sand', ball: 'beach', br: 37, bm: .22, e: .8, drag: 1.25, mu: 1.4 },
    { name: 'Black ice', bg: 'snow', ball: 'snow', mu: .05 },
    { name: 'On the moon', bg: 'moon', ball: 'moon', g: .45, drag: .06 },
    { name: 'Super bouncy', e: .97, drag: .1 },
    { name: 'Giant ball', br: 44, bm: .8, e: .68 },
    { name: 'Tiny ball', br: 12, bm: .3, e: .76 },
    { name: 'Big heads', head: 43 },
    { name: 'Long legs', leg: 76 },
    { name: 'Windy day', bg: 'sand', drag: .45, wind: 210 },
    { name: 'Cannon ball', br: 24, bm: 2.2, e: .42, ball: 'moon' },
    { name: 'Spring boots', bg: 'snow', ball: 'snow', jump: 1.32 }
  ];
  MODS.forEach((m, i) => { const o = Object.assign({}, BASE, m); if (!i) o.name = 'Classic pitch'; delete o.tip; MODS[i] = o; });
  // bot levels: lag = seconds between decisions, miss = chance to ignore a good chance, rnd = random hops per second, look = how far it can foresee
  const LV = {
    1: { lag: .62, miss: .7, rnd: .24, look: 0, reach: 65, slop: 90 },
    2: { lag: .33, miss: .55, rnd: .12, look: .22, reach: 120, slop: 70 },
    3: { lag: .15, miss: .14, rnd: .04, look: .32, reach: 160, slop: 14 },
    4: { lag: .1, miss: .08, rnd: 0, look: .45, reach: 220, slop: 5 },
    5: { lag: .033, miss: 0, rnd: 0, look: .7, reach: 330, slop: 0 }
  };
  const MEM = new WeakMap();
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
  const wrap = (a) => a - Math.round(a / 6.283185307) * 6.283185307;
  const fwd = (k) => (k % 2 ? -1 : 1);

  function ev(S, type, x, y, m, p) {
    if (S.sim) return;
    S.en++; S.ev.push([S.en, type, Math.round(x), Math.round(y), Math.round(m || 0), p == null ? -1 : p]);
    if (S.ev.length > 7) S.ev.shift();
  }
  function standY(m) { return GY - 12 - m.leg - 11; }

  function newRound(S, first) {
    const rnd = () => Math.random();
    let md = 0;
    if (S.random && !first) do { md = rnd() * MODS.length | 0; } while (md === S.md);
    S.md = md;
    const m = MODS[md];
    const pool = CHARS.map((c, i) => i);
    S.look = [0, 1, 2, 3].map(() => pool.splice(rnd() * pool.length | 0, 1)[0]);
    S.kit = [rnd() * 3 | 0, rnd() * 3 | 0];
    S.wd = m.wind * (rnd() < .5 ? -1 : 1);
    S.rd = [0, 1, 2, 3].map((k) => ({
      x: [275, 685, 400, 560][k], y: standY(m), u: 0, v: 0, a: 0, w: 0, l: [.2, -.2], lv: [0, 0], gr: .2, cool: 0, ph: rnd() * 6.28
    }));
    S.b = { x: W / 2, y: 130, u: (rnd() - .5) * 90, v: 0, r: 0, w: 0, last: -1 };
    S.cd = first ? 2.2 : 1.5; S.pt = 0; S.rt = 0;
  }

  /* ---------------- physics ---------------- */
  // world position of a point given in the player's own frame (x forward is not mirrored here)
  function at(p, lx, ly) {
    const s = Math.sin(p.a), c = Math.cos(p.a);
    return [p.x + lx * c - ly * s, p.y + lx * s + ly * c];
  }
  function footPos(p, k, i, m) {
    const ang = p.a - fwd(k) * p.l[i], hip = at(p, 0, 12);
    return [hip[0] - Math.sin(ang) * m.leg, hip[1] + Math.cos(ang) * m.leg, hip[0], hip[1]];
  }
  function impulse(p, qx, qy, jx, jy) {
    p.u += jx / PM; p.v += jy / PM;
    p.w += ((qx - p.x) * jy - (qy - p.y) * jx) / PI_;
  }
  function groundPoint(p, qx, qy, r, mu) {
    const pen = qy + r - GY;
    if (pen <= 0) return false;
    p.y -= pen * .9;
    const rx = qx - p.x, ry = qy + r - p.y;
    const vx = p.u - p.w * ry, vy = p.v + p.w * rx;
    if (vy > 0) {
      const jn = vy * 1.06 / (1 / PM + rx * rx / PI_);
      impulse(p, qx, qy + r, 0, -jn);
      const vx2 = p.u - p.w * ry;
      const jt = clamp(-vx2 / (1 / PM + ry * ry / PI_), -mu * jn, mu * jn);
      impulse(p, qx, qy + r, jt, 0);
    } else if (mu > .5) p.u -= vx * .02;
    return true;
  }

  function jump(S, k) {
    const p = S.rd[k], m = MODS[S.md], f = fwd(k);
    if (p.gr <= 0 || p.cool > 0) return;
    p.cool = .24; p.gr = 0;
    const ux = Math.sin(p.a), uy = -Math.cos(p.a);
    const power = 660 * m.jump * Math.sqrt(m.g);
    p.u = p.u * .35 + ux * power * .85 + f * 95;
    p.v = Math.min(uy * power, -430 * m.jump * Math.sqrt(m.g));
    p.w = p.w * .35 + f * 2.1 + p.a * 1.2;
    if (Math.abs(p.a) > 1.2) p.w = -p.a * 3.2;
    ev(S, 1, p.x, GY, 0, k);
  }

  function stepPlayer(S, k, dt) {
    const p = S.rd[k], m = MODS[S.md], f = fwd(k), held = S.btn[k];
    p.a = wrap(p.a);
    if (p.cool > 0) p.cool -= dt;
    // legs: stiff springs toward the stance, or swung high while the button is down
    for (let i = 0; i < 2; i++) {
      const target = held ? (i === 0 ? 1.95 : -.62) : (i === 0 ? .2 : -.2);
      p.lv[i] += ((target - p.l[i]) * (held ? 330 : 150) - p.lv[i] * (held ? 19 : 16)) * dt;
      p.l[i] = clamp(p.l[i] + p.lv[i] * dt, -1.1, 2.3);
    }
    p.v += 1750 * m.g * dt;
    p.x += p.u * dt; p.y += p.v * dt; p.a += p.w * dt;
    let touched = false;
    for (let i = 0; i < 2; i++) { const ft = footPos(p, k, i, m); if (groundPoint(p, ft[0], ft[1], 11, m.mu)) touched = true; }
    const hd = at(p, 0, -52), tl = at(p, 0, 7), tu = at(p, 0, -26);
    if (groundPoint(p, hd[0], hd[1], m.head, m.mu * .7)) touched = true;
    if (groundPoint(p, tl[0], tl[1], 20, m.mu * .7)) touched = true;
    if (groundPoint(p, tu[0], tu[1], 20, m.mu * .7)) touched = true;
    if (touched) p.gr = .12; else p.gr -= dt;
    // the toy rocks back and forth on the ground and picks itself up after a fall
    if (p.gr > 0) {
      const rock = Math.sin(S.clock * 3.3 + p.ph) * .42;
      const down = Math.abs(p.a) > 1.0;
      p.w += (((down ? 0 : rock) - p.a) * (down ? 34 : 52) - p.w * (down ? 5 : 4.2)) * dt;
      if (down && Math.abs(p.w) < 1) p.w -= Math.sign(p.a) * 14 * dt;
      p.u *= Math.exp(-(m.mu > .5 ? 3 : .15) * dt);
    } else p.w *= Math.exp(-.8 * dt);
    p.w = clamp(p.w, -11, 11);
    const lo = 24, hi = W - 24;
    if (p.x < lo) { p.x = lo; if (p.u < 0) p.u *= -.4; }
    if (p.x > hi) { p.x = hi; if (p.u > 0) p.u *= -.4; }
    if (p.y < -40) { p.y = -40; if (p.v < 0) p.v = 0; }
  }

  function bodyBody(S, i, j, m) {
    const a = S.rd[i], b = S.rd[j];
    if (Math.abs(a.x - b.x) > 150 || Math.abs(a.y - b.y) > 170) return;
    const pa = [at(a, 0, -52), at(a, 0, -10), at(a, 0, 36)], pb = [at(b, 0, -52), at(b, 0, -10), at(b, 0, 36)], rr = [m.head, 21, 15];
    for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) {
      const dx = pb[y][0] - pa[x][0], dy = pb[y][1] - pa[x][1], R = rr[x] + rr[y], d2 = dx * dx + dy * dy;
      if (d2 >= R * R || d2 < .01) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, push = (R - d) * .22;
      a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      const vn = (b.u - a.u) * nx + (b.v - a.v) * ny;
      if (vn < 0) {
        const jn = -vn * .75 * PM / 2;
        impulse(a, pa[x][0], pa[x][1], -nx * jn, -ny * jn);
        impulse(b, pb[y][0], pb[y][1], nx * jn, ny * jn);
        if (vn < -260) ev(S, 4, pa[x][0] + nx * rr[x], pa[x][1] + ny * rr[x], -vn, i);
      }
    }
  }

  // ball against one capsule of a player; (sx, sy) is the extra speed of that point from a swinging leg
  function hitCapsule(S, k, ax, ay, bx, by, r, leg, e) {
    const p = S.rd[k], m = MODS[S.md], B = S.b;
    const abx = bx - ax, aby = by - ay, len = abx * abx + aby * aby;
    const t = len > .01 ? clamp(((B.x - ax) * abx + (B.y - ay) * aby) / len, 0, 1) : 0;
    const qx = ax + abx * t, qy = ay + aby * t, dx = B.x - qx, dy = B.y - qy, R = m.br + r, d2 = dx * dx + dy * dy;
    if (d2 >= R * R) return;
    const d = Math.sqrt(d2) || .01, nx = dx / d, ny = dy / d;
    B.x = qx + nx * R; B.y = qy + ny * R;
    const rx = qx - p.x, ry = qy - p.y;
    let vx = p.u - p.w * ry, vy = p.v + p.w * rx;
    if (leg >= 0) { const ws = -fwd(k) * p.lv[leg]; vx += -ws * (qy - ay); vy += ws * (qx - ax); }
    const vn = (B.u - vx) * nx + (B.v - vy) * ny;
    if (vn >= 0) return;
    const rn = rx * ny - ry * nx;
    const jn = -(1 + e) * vn / (1 / m.bm + 1 / PM + rn * rn / PI_);
    B.u += jn / m.bm * nx; B.v += jn / m.bm * ny;
    impulse(p, qx, qy, -nx * jn, -ny * jn);
    B.w = ((B.u - vx) * -ny + (B.v - vy) * nx) / m.br * -.5;
    if (B.last !== k && !S.sim && S.clock - (S.tl || 0) > .3) { S.touch[k]++; S.tl = S.clock; }
    B.last = k;
    if (-vn > 140) ev(S, 2, qx + nx * r, qy + ny * r, -vn, k);
  }

  function stepBall(S, dt) {
    const m = MODS[S.md], B = S.b, R = m.br;
    B.v += 950 * m.g * dt; B.u += S.wd * dt;
    const dr = Math.exp(-m.drag * dt); B.u *= dr; B.v *= dr;
    B.x += B.u * dt; B.y += B.v * dt; B.r += B.w * dt;
    if (B.y > GY - R) {
      B.y = GY - R;
      if (B.v > 0) { if (B.v > 220) ev(S, 3, B.x, GY, B.v, -1); B.v = B.v > 90 ? -B.v * m.e : 0; }
      const roll = Math.exp(-(m.mu > .5 ? .9 : .08) * Math.min(1.5, m.mu) * dt);
      B.u *= roll; B.w = B.u / R;
    } else B.w *= Math.exp(-.3 * dt);
    if (B.x < R) { B.x = R; if (B.u < 0) B.u *= -.5; }
    if (B.x > W - R) { B.x = W - R; if (B.u > 0) B.u *= -.5; }
    if (B.y < -90) { B.y = -90; if (B.v < 0) B.v *= -.6; }
    // goal frames: the crossbar and the sloping roof of the net are solid
    for (let side = 0; side < 2; side++) {
      const x0 = side ? W - GL : GL, x1 = side ? W : 0;
      const abx = x1 - x0, aby = 22, t = clamp(((B.x - x0) * abx + (B.y - BAR) * aby) / (abx * abx + aby * aby), 0, 1);
      const qx = x0 + abx * t, qy = BAR + aby * t, dx = B.x - qx, dy = B.y - qy, d = Math.hypot(dx, dy), RR = R + 8;
      if (d < RR && d > .01) {
        const nx = dx / d, ny = dy / d;
        B.x = qx + nx * RR; B.y = qy + ny * RR;
        const vn = B.u * nx + B.v * ny;
        if (vn < 0) {
          B.u -= 1.65 * vn * nx; B.v -= 1.65 * vn * ny;
          if (-vn > 130) ev(S, 6, qx, qy, -vn, side);
          if (ny < -.5 && Math.hypot(B.u, B.v) < 150) B.u += (side ? -1 : 1) * 130;
        }
      }
    }
    const sp = Math.hypot(B.u, B.v);
    if (sp > 1350) { B.u *= 1350 / sp; B.v *= 1350 / sp; }
  }

  function physics(S, dt, ball) {
    const m = MODS[S.md];
    S.clock += dt;
    for (let k = 0; k < 4; k++) { if (S.q[k]) { jump(S, k); S.q[k] -= dt; if (S.q[k] < 0 || S.rd[k].cool > .2) S.q[k] = 0; } stepPlayer(S, k, dt); }
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) bodyBody(S, i, j, m);
    if (!ball) return;
    stepBall(S, dt);
    const B = S.b;
    for (let k = 0; k < 4; k++) {
      const p = S.rd[k];
      if (Math.abs(p.x - B.x) > 150 || Math.abs(p.y - B.y) > 180) continue;
      const hd = at(p, 0, -52), tu = at(p, 0, -28), tl = at(p, 0, 9);
      hitCapsule(S, k, hd[0], hd[1], hd[0], hd[1], m.head, -1, Math.min(.92, m.e + .08));
      hitCapsule(S, k, tu[0], tu[1], tl[0], tl[1], 20, -1, m.e * .6);
      for (let i = 0; i < 2; i++) { const ft = footPos(p, k, i, m); hitCapsule(S, k, ft[2], ft[3], ft[0], ft[1], 13, i, m.e * .8); }
    }
  }
  // -1 = no goal, else the team that scores
  function inGoal(S) {
    const B = S.b;
    if (B.y < BAR + 12) return -1;
    if (B.x < GL - Math.min(MODS[S.md].br, 30) * .6) return 1;
    if (B.x > W - GL + Math.min(MODS[S.md].br, 30) * .6) return 0;
    return -1;
  }

  function setButton(S, k, v) {
    if (v && !S.btn[k]) S.q[k] = .13;
    S.btn[k] = v;
  }
  const mineOf = (S, p) => [0, 1, 2, 3].filter((k) => S.own[k] === p);

  /* ---------------- computer player ---------------- */
  function fork(S) {
    return {
      sim: 1, md: S.md, wd: S.wd, clock: S.clock, btn: S.btn.slice(), q: S.q.slice(), touch: S.touch, en: 0, ev: [],
      b: Object.assign({}, S.b), rd: S.rd.map((p) => Object.assign({}, p, { l: p.l.slice(), lv: p.lv.slice() }))
    };
  }
  // plays a copy of the match forward and scores it from team t's side
  function foresee(S, ks, t, delay, secs) {
    const F = fork(S), dir = t ? -1 : 1, dt = 1 / 90;
    ks.forEach((k) => { F.btn[k] = 0; F.q[k] = 0; });
    const steps = Math.round(secs / dt), start = delay < 0 ? -1 : Math.round(delay / dt);
    let score = 0;
    for (let i = 0; i < steps; i++) {
      if (i === start) ks.forEach((k) => setButton(F, k, 1));
      if (start >= 0 && i === start + 24) ks.forEach((k) => setButton(F, k, 0));
      physics(F, dt, true);
      const g = inGoal(F);
      if (g >= 0) return (g === t ? 1 : -1) * (4000 - i * 6);
    }
    const B = F.b, ahead = (B.x - W / 2) * dir;
    score = ahead + B.u * dir * .35 + (B.last >= 0 && B.last % 2 === t ? 40 : 0);
    for (const k of ks) { const p = F.rd[k]; score -= Math.abs(wrap(p.a)) * 14; if ((p.x - B.x) * dir > 20) score -= 26; }
    return score;
  }
  // returns 1 while the bot is holding its button
  function botButton(S, ks, diff, key) {
    const lv = LV[diff] || LV[3];
    let M = MEM.get(S);
    if (!M) { M = {}; MEM.set(S, M); }
    const me = M[key] || (M[key] = { hold: 0, wait: 0, t: S.clock });
    const dt = clamp(S.clock - me.t, 0, .1); me.t = S.clock;
    if (S.cd > 0 || S.pt > 0) { me.hold = 0; return 0; }
    if (me.hold > 0) { me.hold -= dt; return me.hold > 0 ? 1 : 0; }
    if (me.wait > 0) { me.wait -= dt; return 0; }
    me.wait = lv.lag * (.6 + Math.random() * .8);
    const t = ks[0] % 2, dir = t ? -1 : 1, B = S.b, m = MODS[S.md];
    const ready = ks.filter((k) => S.rd[k].gr > 0 && S.rd[k].cool <= 0);
    if (!ready.length) return 0;
    let want = false;
    const near = ready.some((k) => {
      const p = S.rd[k], bx = B.x + B.u * .16, by = B.y + B.v * .16;
      return Math.hypot(bx - p.x, by - (p.y - 20)) < lv.reach + m.br;
    });
    if (lv.look) {
      if (near || ready.some((k) => Math.abs(S.rd[k].x - B.x) < 260)) {
        const now = foresee(S, ks, t, 0, lv.look);
        const later = foresee(S, ks, t, -1, lv.look);
        const soon = diff >= 4 ? foresee(S, ks, t, .13, lv.look) : -1e9;
        want = now > later + 12 + (Math.random() - .5) * lv.slop * 4 && now >= soon - 8;
      }
    } else {
      want = ready.some((k) => {
        const p = S.rd[k], bx = B.x + B.u * .12 + (Math.random() - .5) * lv.slop * 2;
        const ahead = (bx - p.x) * dir;
        return ahead > -25 && ahead < lv.reach && B.y > p.y - 140 && wrap(p.a) * dir > -.35;
      });
    }
    if (want && Math.random() < lv.miss) want = false;
    // travel: hop when already leaning toward a ball that is out of reach (or when stuck inside a goal)
    if (!want && !near && diff > 2) want = ready.some((k) => { const p = S.rd[k], to = B.x > p.x ? 1 : -1; return (Math.abs(B.x - p.x) > 190 || p.x < GL || p.x > W - GL) && wrap(p.a) * to > .2 && Math.random() < .35 + diff * .1; });
    if (!want && Math.random() < lv.rnd * lv.lag) want = true;
    if (!want) return 0;
    me.hold = .2 + Math.random() * .12;
    return 1;
  }

  const game = {
    id: 'soccer-random',
    title: 'Wobble Soccer',
    tagline: 'One button. Silly physics. New rules.',
    how: 'Press your one button to hop and kick: W for blue, Up arrow for red, or tap your side of the screen. Your players rock back and forth, so time the press to jump the right way. Every goal changes the pitch, the ball or the players.',
    options: [
      { id: 'goals', label: 'Goals to win', type: 'select', choices: [{ v: 3, label: '3 goals' }, { v: 5, label: '5 goals' }, { v: 7, label: '7 goals' }], default: 5 },
      { id: 'random', label: 'Random rounds', type: 'toggle', default: true },
      { id: 'split', label: 'One player each (2 v 2)', type: 'toggle', default: false }
    ],
    colors: ['#38a8f0', '#146028'],
    kind: 'realtime',
    cat: 'party',
    players: { min: 2, max: 4 },
    modes: ['ai', 'local', 'party'],

    cover() {
      return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><image href="previews/soccer-random-cover.png" width="512" height="512"/></svg>';
    },

    init(players, opts) {
      opts = opts || {};
      const np = players.length;
      const split = !!opts.split || players.some((p, i) => i >= 2 && !p.bot);
      const bots = players.filter((p) => p.bot);
      const S = {
        np, own: split ? [0, 1, 2, 3].map((k) => (k < np ? k : -1)) : [0, 1, 0, 1],
        win: [3, 5, 7].indexOf(+opts.goals) >= 0 ? +opts.goals : 5, random: opts.random !== false,
        cpu: bots.length ? Math.round(bots.reduce((a, p) => a + (p.diff || 3), 0) / bots.length) : 3,
        sc: [0, 0], md: -1, btn: [0, 0, 0, 0], q: [0, 0, 0, 0], touch: [0, 0, 0, 0], own_goals: 0,
        clock: 0, t: 0, k: 0, ov: 0, w: -1, en: 0, ev: [], last: -1
      };
      newRound(S, true);
      return S;
    },

    action(S, p, a) {
      if (!a || a.k !== 'in' || S.ov) return null;
      const ks = mineOf(S, p);
      if (!ks.length) return null;
      ks.forEach((k) => setButton(S, k, a.u ? 1 : 0));
      return S;
    },

    tick(S, dt) {
      if (S.ov) return;
      dt = clamp(dt, 0, .1); S.k++;
      S.own.forEach((o, k) => { if (o < 0) setButton(S, k, botButton(S, [k], S.cpu, 'c' + k)); });
      const steps = Math.max(1, Math.round(dt * 30 * SUB)), s = dt / steps;
      for (let j = 0; j < steps; j++) {
        if (S.cd > 0) { S.cd -= s; physics(S, s, false); continue; }
        if (S.pt > 0) {
          physics(S, s, true);
          S.b.u *= Math.exp(-2.5 * s);
          S.pt -= s;
          if (S.pt <= 0 && !S.ov) { newRound(S); break; }
          continue;
        }
        S.rt += s;
        physics(S, s, true);
        const g = inGoal(S);
        if (g >= 0) {
          S.sc[g]++; S.pt = 1.8; S.last = g;
          const by = S.b.last;
          if (by >= 0 && by % 2 !== g) S.own_goals++;
          ev(S, 5, S.b.x, S.b.y, by, g);
          if (S.sc[g] >= S.win) { S.ov = 1; S.w = g; }
        }
        // a ball nobody can reach gets dropped back into play
        if (S.rt > 25) { S.rt = 0; S.b.x = W / 2; S.b.y = 60; S.b.u = (Math.random() - .5) * 200; S.b.v = 0; }
      }
      S.t += dt;
      if (S.t > TLIM && !S.ov) { S.ov = 1; S.w = S.sc[0] === S.sc[1] ? -1 : S.sc[0] > S.sc[1] ? 0 : 1; }
    },

    ai(S, p, diff) {
      const ks = mineOf(S, p);
      if (!ks.length || S.ov) return null;
      const v = botButton(S, ks, diff, 'p' + p);
      return v !== S.btn[ks[0]] ? { k: 'in', u: v } : null;
    },

    redact(S) {
      return {
        np: S.np, own: S.own, win: S.win, sc: S.sc, md: S.md, wd: S.wd, look: S.look, kit: S.kit, btn: S.btn, touch: S.touch, own_goals: S.own_goals,
        ov: S.ov, w: S.w, en: S.en, ev: S.ev, cd: r2(S.cd), pt: r2(S.pt),
        b: { x: r1(S.b.x), y: r1(S.b.y), u: Math.round(S.b.u), v: Math.round(S.b.v), r: r2(S.b.r) },
        rd: S.rd.map((p) => [r1(p.x), r1(p.y), r2(p.a), r2(p.l[0]), r2(p.l[1])])
      };
    },

    result(S) {
      if (!S.ov) return null;
      const text = S.sc[0] + ' - ' + S.sc[1];
      if (S.w < 0) return { winner: null, draw: true, text: 'Draw ' + text };
      const res = { winner: S.w, draw: false, text };
      if (S.np > 2) res.team = { name: TEAMS[S.w] + ' team', members: [S.w, S.w + 2].filter((i) => i < S.np) };
      return res;
    },

    mount(el, ctx) { return mountView(el, ctx); }
  };

  /* ================= client ================= */
  const ART = 'img/sprites/soccer-random/';
  const IMG = {};
  function img(name) {
    if (!IMG[name]) { const i = new Image(); i.decoding = 'async'; i.src = ART + name + '.webp'; IMG[name] = i; }
    return IMG[name];
  }
  const ok = (i) => i.complete && i.naturalWidth > 0;
  // rows beyond the picture and rows state from the model
  function toState(rd) {
    return rd.map((p) => (Array.isArray(p) ? p : [p.x, p.y, p.a, p.l[0], p.l[1]]));
  }

  function smoother() {
    const q = []; let iv = 40, jit = 0, last = 0, seen = 0;
    return {
      push(s, now) {
        let ts = now;
        if (q.length) {
          const d = now - last;
          if (d < 250) { const c = clamp(d, 8, 130); iv += (c - iv) * (seen++ < 10 ? .3 : .05); jit += (Math.abs(c - iv) - jit) * .1; }
          ts = q[q.length - 1].ts + iv; ts += (now - ts) * .1;
          if (Math.abs(now - ts) > 150) { ts = now; q.length = 0; }
        }
        last = now; q.push({ s, ts }); if (q.length > 8) q.shift();
      },
      at(now) {
        const n = q.length; if (!n) return null;
        if (n < 2) return { a: q[0].s, b: q[0].s, t: 1 };
        const rt = now - iv - Math.min(70, jit * 2);
        let i = 1; while (i < n - 1 && q[i].ts < rt) i++;
        const a = q[i - 1], b = q[i];
        return { a: a.s, b: b.s, t: clamp((rt - a.ts) / (b.ts - a.ts || 33), 0, 1.2) };
      }
    };
  }
  function soft(size, rgb, mid) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'), gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gr.addColorStop(0, 'rgba(' + rgb + ',1)'); gr.addColorStop(mid || .45, 'rgba(' + rgb + ',.6)'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = gr; g.fillRect(0, 0, size, size); return c;
  }
  const KEYS = [['KeyW'], ['ArrowUp'], ['KeyI'], ['Numpad8']];
  const KEYNAME = ['W', 'Up arrow', 'I', 'Numpad 8'];
  const SOLO = ['KeyW', 'ArrowUp', 'Space', 'Enter'];
  const FONT = '"Arial Black","Segoe UI Black",system-ui,sans-serif';
  const SKY = { stadium: '#1558c8', sand: '#1a78e0', snow: '#2a4a9a', moon: '#03030c' };

  function mountView(el, ctx) {
    const D = document;
    const root = D.createElement('div'); root.className = 'g-soccer-random';
    const cv = D.createElement('canvas'); root.appendChild(cv); el.appendChild(root);
    const c = cv.getContext('2d', { alpha: false });
    const bgc = D.createElement('canvas'), bg = bgc.getContext('2d', { alpha: false });
    const me = ctx.me, local = me < 0;
    const touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    let VW = 300, VH = 300, dpr = 1, sc = 1, ox = 0, oy = 0, bgFor = null;

    CHARS.forEach((n) => { img('head_' + n + '_a'); img('head_' + n + '_b'); });
    ['blue', 'red'].forEach((t) => { img('leg_' + t); img('arm_' + t); for (let i = 0; i < 3; i++) img('torso_' + t + '_' + i); });
    ['stadium', 'sand', 'snow', 'moon'].forEach((n) => img('bg_' + n));
    ['classic', 'beach', 'snow', 'moon'].forEach((n) => img('ball_' + n));
    img('goal');
    const shadow = soft(64, '6,10,30', .5), grass = soft(32, '110,200,70', .55), sandy = soft(32, '246,214,150', .55),
      snowy = soft(32, '245,250,255', .55), moondust = soft(32, '170,172,200', .55), spark = soft(32, '255,246,190', .35);
    const DUST = { stadium: grass, sand: sandy, snow: snowy, moon: moondust };
    const confetti = ['#ffd23a', '#ffffff', '#2f7dff', '#ff3d4f', '#3ddc97'];

    /* ---- controls: one button per seat ---- */
    const keys = {}, taps = [0, 0, 0, 0], sent = [0, 0, 0, 0], pads = [];
    const people = ctx.players.map((p, i) => i).filter((i) => !ctx.players[i].bot);
    const seats = local ? people : [me];
    function flush(p) {
      if (p < 0 || p >= ctx.players.length) return;
      const codes = local ? KEYS[p] : SOLO;
      const v = (codes && codes.some((k) => keys[k])) || taps[p] > 0 ? 1 : 0;
      if (sent[p] === v) return;
      sent[p] = v;
      pads.forEach((q) => { if (q.p === p) q.el.classList.toggle('on', !!v); });
      if (local) ctx.send({ k: 'in', u: v }, p); else ctx.send({ k: 'in', u: v });
    }
    const flushAll = () => seats.forEach(flush);
    const used = new Set();
    seats.forEach((p) => (local ? KEYS[p] || [] : SOLO).forEach((k) => used.add(k)));
    const kd = (e) => { if (!used.has(e.code) || e.ctrlKey || e.metaKey) return; e.preventDefault(); if (e.repeat) return; keys[e.code] = 1; flushAll(); };
    const ku = (e) => { if (!used.has(e.code)) return; delete keys[e.code]; flushAll(); };
    const blur = () => { for (const k in keys) delete keys[k]; taps.fill(0); flushAll(); };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('blur', blur);
    if (touch) seats.slice(0, 4).forEach((p) => {
      const b = D.createElement('div'); b.className = 'pad'; b.textContent = 'KICK';
      b.style.background = (p % 2 ? 'rgba(255,61,79,.6)' : 'rgba(47,125,255,.6)');
      root.appendChild(b); pads.push({ el: b, p });
    });
    function layoutPads() {
      const portrait = VH > VW * .9, w = portrait ? Math.min(180, VW * .42) : Math.min(132, VW * .18), h = portrait ? 96 : clamp(VH * .15, 48, 70);
      pads.forEach((q) => {
        const right = q.p % 2 === 1, second = q.p >= 2;
        Object.assign(q.el.style, { width: w + 'px', height: h + 'px', left: (right ? VW - w - 12 : 12) + 'px', top: (VH - h - 14 - (second ? h + 12 : 0)) + 'px' });
      });
    }
    // anywhere on your side of the screen counts as your button
    const ptr = new Map();
    const seatAt = (x, y) => {
      if (!local) return me;
      const r = root.getBoundingClientRect(), right = x - r.left > r.width / 2, base = right ? 1 : 0;
      const pad = pads.find((q) => { const b = q.el.getBoundingClientRect(); return x >= b.left && x <= b.right && y >= b.top && y <= b.bottom; });
      if (pad) return pad.p;
      return seats.indexOf(base) >= 0 ? base : seats[0];
    };
    const pdown = (e) => { if (e.button > 0) return; e.preventDefault(); const p = seatAt(e.clientX, e.clientY); if (p == null || p < 0) return; ptr.set(e.pointerId, p); taps[p]++; flush(p); };
    const pup = (e) => { if (!ptr.has(e.pointerId)) return; const p = ptr.get(e.pointerId); ptr.delete(e.pointerId); taps[p] = Math.max(0, taps[p] - 1); flush(p); };
    root.addEventListener('pointerdown', pdown); window.addEventListener('pointerup', pup); window.addEventListener('pointercancel', pup);
    root.addEventListener('contextmenu', (e) => e.preventDefault());

    function fit() {
      const sz = ctx.size || { w: el.clientWidth, h: el.clientHeight };
      VW = Math.max(200, sz.w | 0); VH = Math.max(200, sz.h | 0);
      dpr = Math.min(1.5, window.devicePixelRatio || 1, 1800 / VW);
      root.style.width = VW + 'px'; root.style.height = VH + 'px';
      cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
      bgc.width = cv.width; bgc.height = cv.height;
      sc = Math.min(VW / W, VH / H);
      ox = (VW - W * sc) / 2;
      oy = VH > VW * .9 ? Math.max(90 * sc + 14, (VH - H * sc) * .36) : (VH - H * sc) / 2;
      bgFor = null; layoutPads();
    }
    fit(); if (ctx.onResize) ctx.onResize(fit);

    // pitch and the back of both goals are painted once per round
    function drawBg(name) {
      const art = img('bg_' + name), goal = img('goal');
      bg.setTransform(1, 0, 0, 1, 0, 0);
      bg.fillStyle = SKY[name]; bg.fillRect(0, 0, bgc.width, bgc.height);
      if (!ok(art)) return;
      bg.setTransform(sc * dpr, 0, 0, sc * dpr, ox * dpr, oy * dpr);
      const iw = art.naturalWidth, ih = art.naturalHeight, top = -oy / sc, bot = (VH - oy) / sc;
      if (top < -90) bg.drawImage(art, 0, 0, 2, 2, -60, top, 1080, -90 - top + 1);
      if (bot > 630) { // carry the ground downward on tall screens: grass stripes stretch, other floors mirror
        const strip = 150, src = strip * ih / 720;
        if (name === 'stadium') bg.drawImage(art, 0, ih - 4, iw, 4, -60, 629, 1080, bot - 629);
        else for (let i = 0, y = 630; y < bot && i < 12; i++, y += strip) {
          bg.save(); bg.translate(0, y + (i % 2 ? 0 : strip)); bg.scale(1, i % 2 ? 1 : -1);
          bg.drawImage(art, 0, ih - src, iw, src, -60, 0, 1080, strip + 1); bg.restore();
        }
        const g = bg.createLinearGradient(0, 580, 0, bot); g.addColorStop(0, 'rgba(8,12,34,0)'); g.addColorStop(1, 'rgba(8,12,34,.8)'); bg.fillStyle = g; bg.fillRect(-60, 580, 1080, bot - 580);
      }
      bg.drawImage(art, -60, -90, 1080, 720);
      if (!ok(goal)) return;
      for (let side = 0; side < 2; side++) {
        bg.save();
        if (side) { bg.translate(W, 0); bg.scale(-1, 1); }
        bg.globalAlpha = .45; bg.drawImage(shadow, -20, GY - 34, 150, 44); bg.globalAlpha = 1;
        bg.drawImage(goal, GL - 205, GY - 288, 340, 340);
        bg.restore();
      }
      bgFor = name;
    }

    let cur = null, lastEv = -1, shake = 0, note = null, lastCd = 9, banner = 0, lastMd = -1;
    const sm = smoother(), parts = [], trail = [];
    const limbs = [0, 1, 2, 3].map(() => ({ arm: 0, av: 0, pa: 0, px: 0, py: 0, face: 0 }));
    const nm = (t) => (ctx.players.length > 2 && cur && cur.own[2] === 2 ? TEAMS[t] : String(ctx.name(t)).slice(0, 12));
    function puff(x, y, n, spd, spr, size, up) {
      for (let i = 0; i < n && parts.length < 110; i++) {
        const a = up ? -Math.PI * (.08 + Math.random() * .84) : Math.random() * 6.283, s = spd * (.3 + Math.random() * .7);
        parts.push({ x, y, u: Math.cos(a) * s, v: Math.sin(a) * s, l: 1, s: size * (.5 + Math.random()), spr, g: up ? 800 : 0, k: 1.5 + Math.random() });
      }
    }
    function onEvents(s) {
      if (lastEv < 0) { lastEv = s.en; return; }
      const mod = MODS[s.md];
      for (const e of s.ev) {
        if (e[0] <= lastEv) continue; lastEv = e[0];
        const type = e[1], x = e[2], y = e[3], m = e[4], k = e[5];
        if (type === 1) { ctx.sfx('whoosh'); puff(x, y, 6, 150, DUST[mod.bg], 11, true); limbs[k].face = .35; }
        else if (type === 2) { ctx.sfx(m > 600 ? 'pop' : 'tap'); if (m > 380) puff(x, y, 7, 240, spark, 11); if (m > 800) shake = Math.min(10, m / 120); limbs[k].face = .4; }
        else if (type === 3) { if (m > 420) puff(x, y, 7, 170, DUST[mod.bg], 11, true); ctx.sfx('tick'); }
        else if (type === 4) { puff(x, y, 3, 160, spark, 9); if (m > 420) ctx.sfx('place'); limbs[k].face = .3; }
        else if (type === 6) { ctx.sfx('place'); shake = Math.min(8, m / 100); puff(x, y, 6, 180, spark, 9); }
        else if (type === 5) {
          const own = m >= 0 && m % 2 !== k;
          ctx.sfx(local || me % 2 === k ? 'good' : 'bad'); shake = 14;
          note = { t: own ? 'Own goal' : 'Goal', s: nm(k) + ' scores', c: COL[k], life: 1.7 };
          for (let i = 0; i < 60 && parts.length < 140; i++) parts.push({ x: k ? 70 : W - 70, y: GY - 120, u: (k ? 1 : -1) * Math.random() * 380 + (Math.random() - .5) * 200, v: -200 - Math.random() * 520, l: 1, k: .55, g: 700, s: 7 + Math.random() * 6, col: confetti[i % 5], rot: Math.random() * 6 });
        }
      }
    }
    ctx.onState((s) => {
      cur = s.rd.length && !Array.isArray(s.rd[0]) ? Object.assign({}, s, { rd: toState(s.rd), b: Object.assign({}, s.b) }) : s;
      sm.push(cur, performance.now());
      onEvents(s);
      if (s.md !== lastMd) { if (lastMd >= 0 || s.md > 0) banner = 2.4; lastMd = s.md; trail.length = 0; }
      const cc = s.cd > 0 ? Math.ceil(s.cd) : 0;
      if (cc && cc !== lastCd && s.sc[0] + s.sc[1] === 0) ctx.sfx('tick'); lastCd = cc;
    });

    function sprite(i, x, y, size, rot) {
      if (!ok(i)) return;
      c.save(); c.translate(x, y); if (rot) c.rotate(rot); c.drawImage(i, -size / 2, -size / 2, size, size); c.restore();
    }
    function drawPlayer(s, k, P, dt) {
      const L = limbs[k], t = k % 2, f = fwd(k), m = MODS[s.md], team = t ? 'red' : 'blue';
      const x = P[0], y = P[1], a = P[2];
      // arms are loose: they lag behind the body's spin and fly up when it moves
      const wob = dt > 0 ? clamp(wrap(a - L.pa) / dt, -12, 12) : 0, vy = dt > 0 ? clamp((y - L.py) / dt, -900, 900) : 0;
      L.pa = a; L.py = y;
      const target = clamp(-vy * .0022, -.3, 1.9);
      L.av += ((target - L.arm) * 90 - L.av * 7 + wob * f * 5) * dt; L.arm = clamp(L.arm + L.av * dt, -1.6, 2.6);
      if (L.face > 0) L.face -= dt;
      const k1 = clamp(1 - (GY - y - 70) / 320, .3, 1);
      c.globalAlpha = .42 * k1; c.drawImage(shadow, x - 52 * k1, GY - 11, 104 * k1, 24); c.globalAlpha = 1;
      const legU = m.leg / 1.04, legF = legU * 2.5, arm = img('arm_' + team), leg = img('leg_' + team);
      c.save(); c.translate(x, y); c.rotate(a); c.scale(f, 1);
      sprite(arm, -8, -25, 92, .55 + L.arm * .9);
      sprite(leg, -5, 12, legF, -P[4]);
      sprite(img('torso_' + team + '_' + s.kit[t]), 0, -11, 95);
      sprite(leg, 5, 12, legF, -P[3]);
      const face = L.face > 0 || s.btn[k] || Math.abs(a) > 1.1 ? '_b' : '_a';
      sprite(img('head_' + CHARS[s.look[k]] + face), 1, -54, m.head * 3.1 * 1.04, wob * f * -.012);
      sprite(arm, 7, -24, 92, -.4 - L.arm);
      c.restore();
      if (!local && s.own[k] === me && s.pt <= 0) {
        const ty = Math.max(20, y - 118 - (m.head - 28) * 2) + Math.sin(performance.now() / 200) * 3;
        c.fillStyle = '#fff'; c.strokeStyle = COL[t]; c.lineWidth = 4; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(x - 10, ty - 12); c.lineTo(x + 10, ty - 12); c.lineTo(x, ty); c.closePath(); c.stroke(); c.fill();
      }
    }
    function text(t, x, y, size, fill, align, maxW) {
      c.font = '900 ' + size + 'px ' + FONT; c.textAlign = align || 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      c.lineWidth = Math.max(3, size * .17); c.strokeStyle = 'rgba(10,16,44,.88)'; c.strokeText(t, x, y, maxW); c.fillStyle = fill; c.fillText(t, x, y, maxW);
    }
    function pill(x, y, w, h, fill) { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, 14); c.fill(); }
    function hud(s) {
      for (let t = 0; t < 2; t++) {
        const dir = t ? 1 : -1;
        pill(t ? 484 : 226, 14, 250, 52, 'rgba(10,16,44,.62)');
        pill(480 + dir * 40 - 32, 17, 64, 46, COL[t]);
        text(String(s.sc[t]), 480 + dir * 40, 42, 34, '#fff');
        text(nm(t), 480 + dir * 86, 41, 20, '#fff', t ? 'left' : 'right', 130);
      }
      const label = MODS[s.md].name + (s.wd ? (s.wd > 0 ? '  >>' : '  <<') : '');
      text(label, 480, 84, 18, '#fff');
    }

    let raf = 0, dead = false, lastT = performance.now();
    function frame(now) {
      if (dead) return; raf = requestAnimationFrame(frame);
      const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
      const f = sm.at(now);
      if (!cur || !f) return;
      let A = f.a, B = f.b;
      const t = f.t, mod = MODS[B.md];
      if (A.md !== B.md || Math.hypot(B.b.x - A.b.x, B.b.y - A.b.y) > 220) A = B;
      if (bgFor !== mod.bg) drawBg(mod.bg);
      c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(bgc, 0, 0);
      shake = Math.max(0, shake - dt * 34);
      const k = sc * dpr;
      c.setTransform(k, 0, 0, k, (ox + (Math.random() - .5) * shake * sc) * dpr, (oy + (Math.random() - .5) * shake * sc) * dpr);
      const L = (a, b) => a + (b - a) * t;
      const order = [2, 3, 0, 1];
      for (const i of order) {
        const a = A.rd[i], b = B.rd[i];
        drawPlayer(B, i, [L(a[0], b[0]), L(a[1], b[1]), a[2] + wrap(b[2] - a[2]) * t, L(a[3], b[3]), L(a[4], b[4])], dt);
      }
      const bx = L(A.b.x, B.b.x), by = L(A.b.y, B.b.y), br = L(A.b.r, B.b.r), R = mod.br;
      const hk = clamp(1 - (GY - by) / 420, .25, 1);
      c.globalAlpha = .5 * hk; c.drawImage(shadow, bx - R * 1.4 * hk, GY - R * .3, R * 2.8 * hk, R * .62); c.globalAlpha = 1;
      const ball = img('ball_' + mod.ball);
      const drawBall = (x, y, rot) => {
        if (!ok(ball)) return;
        const fw = ball.naturalWidth / 5, n = ((Math.floor(rot / 6.2832 * 20) % 20) + 20) % 20, size = R * 2.1;
        c.drawImage(ball, (n % 5) * fw, (n / 5 | 0) * fw, fw, fw, x - size / 2, y - size / 2, size, size);
      };
      const speed = Math.hypot(B.b.u, B.b.v);
      trail.push([bx, by, br]); if (trail.length > 6) trail.shift();
      if (speed > 700) { for (let i = 0; i < trail.length - 1; i++) { c.globalAlpha = i * .055; drawBall(trail[i][0], trail[i][1], trail[i][2]); } c.globalAlpha = 1; }
      drawBall(bx, by, br);
      if (by < -R) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(bx, 100); c.lineTo(bx - 11, 118); c.lineTo(bx + 11, 118); c.closePath(); c.fill(); }
      for (let i = parts.length - 1; i >= 0; i--) {
        const q = parts[i]; q.l -= dt * q.k; if (q.l <= 0) { parts.splice(i, 1); continue; }
        q.v += q.g * dt; q.x += q.u * dt; q.y += q.v * dt;
        if (!q.g) { q.u *= 1 - 3 * dt; q.v *= 1 - 3 * dt; }
        c.globalAlpha = Math.min(1, q.l * 1.5);
        if (q.col) {
          q.u *= 1 - 1.6 * dt; if (q.v > 120) q.v = 120; q.rot += dt * 9;
          c.fillStyle = q.col; c.save(); c.translate(q.x, q.y); c.rotate(q.rot); c.fillRect(-q.s / 2, -q.s * .28 * Math.abs(Math.sin(q.rot * 1.7)) - 1, q.s, q.s * .56 * Math.abs(Math.sin(q.rot * 1.7)) + 2); c.restore();
        } else c.drawImage(q.spr, q.x - q.s / 2, q.y - q.s / 2, q.s, q.s);
      }
      c.globalAlpha = 1;
      c.setTransform(k, 0, 0, k, ox * dpr, oy * dpr);
      const narrow = sc < .62;
      if (narrow) { const g = Math.min(1.7, .66 / sc, VW / (520 * sc)); c.save(); c.translate(480, 0); c.scale(g, g); c.translate(-480, -Math.min(oy / sc / g, 96) + 4); hud(cur); c.restore(); }
      else hud(cur);
      const z = narrow ? 1.5 : 1;
      if (note && note.life > 0 && cur.pt > 0) {
        note.life -= dt;
        const pop = 1 + Math.max(0, note.life - 1.4) * 1.4;
        text(note.t, 480, 180, 84 * pop, '#ffd23a');
        text(note.s, 480, 245, 28 * z, '#fff');
      } else if (cur.cd > 0) {
        note = null;
        if (cur.sc[0] + cur.sc[1] === 0) {
          text(cur.cd > 1.2 ? 'Ready' : 'Go', 480, 190, 70, '#fff');
          const mine = cur.own.map((o) => o);
          const hint = !local ? (touch ? 'Tap anywhere to hop and kick' : 'Press W, Up or Space to hop and kick')
            : touch ? 'Tap your side to hop and kick' : seats.map((p) => nm(mine.indexOf(p) >= 0 ? p % 2 : 0) + ' ' + KEYNAME[p]).join('     ');
          text(hint, 480, 252, 21 * z, '#fff', 'center', 900);
        } else {
          text(mod.name, 480, 190, 52 * z * (1 + Math.max(0, cur.cd - 1.3) * 1.2), '#fff');
        }
      } else if (banner > 0) banner -= dt;
    }
    raf = requestAnimationFrame(frame);

    return {
      destroy() {
        dead = true; cancelAnimationFrame(raf);
        window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', blur);
        window.removeEventListener('pointerup', pup); window.removeEventListener('pointercancel', pup);
        if (root.parentNode) root.parentNode.removeChild(root);
      }
    };
  }

  /* After-game report: goals of both sides over the match, then a few numbers. */
  const plain = game.mount;
  game.mount = function (el, ctx) {
    const view = plain.call(this, el, ctx), end = view.destroy, lines = [[], []], t0 = Date.now(), seen = new Set();
    let done = false, timer = 0, rep = null, last = 0;
    ctx.onState((s) => {
      if (done) return;
      seen.add(s.md);
      const res = game.result(s), now = Date.now();
      if (!res && now - last < 1000) return;
      last = now; lines[0].push(s.sc[0]); lines[1].push(s.sc[1]);
      if (!res) return;
      done = true;
      timer = setTimeout(() => {
        const me = ctx.me, t = me >= 0 ? me % 2 : (s.w < 0 ? 0 : s.w), secs = Math.round((now - t0) / 1000);
        const split = s.own[2] === 2 || s.own[2] < 0;
        const names = [0, 1].map((i) => (split && ctx.players.length > 2 ? TEAMS[i] + ' team' : ctx.name(i)));
        const touches = s.touch.reduce((a, v, k) => a + (k % 2 === t ? v : 0), 0);
        rep = Arcade.ui.report(el, {
          title: res.draw ? 'Draw' : me >= 0 ? (s.w === me % 2 ? 'You win' : 'You lose') : names[s.w] + ' wins',
          sub: res.text, yLabel: 'Goals', xLabel: 'Match time',
          series: [0, 1].map((i) => ({ name: names[i], color: COL[i], data: lines[i] })),
          stats: [['Match time', Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0')], [(me >= 0 ? 'Your ' : TEAMS[t] + ' ') + 'touches', touches], ['Own goals', s.own_goals], ['Kinds of rounds', seen.size]],
          buttons: [{ label: 'Continue', primary: true, onClick: () => rep.close() }]
        });
      }, 560);
    });
    view.destroy = () => { done = true; clearTimeout(timer); if (rep) rep.close(); end.call(view); };
    return view;
  };
  game.test = { MODS };
  Arcade.register(game);
})();
