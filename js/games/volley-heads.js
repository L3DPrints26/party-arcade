/* Volley Heads: 1 v 1 or 2 v 2 head volleyball with dives, spikes and charged power shots.
   World is 960 x 540, ground at y 470. Sprites are Blender renders (tools/render-sprites.py). */
(function () {
  'use strict';
  Arcade.css(`
.g-volley-heads{position:relative;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;background:#1b1230;margin:0 auto}
.g-volley-heads canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
.g-volley-heads .pad{position:absolute;display:flex;align-items:center;justify-content:center;border-radius:50%;background:rgba(14,10,34,.42);border:2px solid rgba(255,255,255,.5);color:#fff;box-sizing:border-box}
.g-volley-heads .pad svg{width:44%;height:44%;pointer-events:none}
.g-volley-heads .pad.on{background:rgba(255,255,255,.42);transform:scale(.93)}
`);

  const W = 960, H = 540, GY = 470, NX = 480, NT = GY - 172, NR = 12, BR = 29, HR = 50;
  const BG = 900, PG = 2150, SPEED = 370, JUMP = 770, SUB = 6, TLIM = 360, CHARGE = 6;
  const CHARS = ['kid', 'buns', 'ginger', 'frog', 'robot', 'panda'];
  const SUPER = { kid: 1, ginger: 1, buns: 2, panda: 2, frog: 3, robot: 3 };
  const SNAME = ['', 'Blaze shot', 'Drop shot', 'Anvil shot'];
  const COL = ['#2f7dff', '#ff3d4f'], TEAMS = ['Blue', 'Red'];
  // bot levels: lag = reaction delay s, err = aim noise px, spike / dive = chance to use them, sp = run speed, smart = aims shots
  const LV = {
    1: { lag: .42, err: 105, spike: 0, dive: 0, sp: .6, jump: .15, smart: 0 },
    2: { lag: .28, err: 66, spike: .12, dive: .15, sp: .74, jump: .4, smart: 0 },
    3: { lag: .17, err: 40, spike: .38, dive: .45, sp: .86, jump: .65, smart: .25 },
    4: { lag: .09, err: 20, spike: .68, dive: .75, sp: .95, jump: .85, smart: .65 },
    5: { lag: .033, err: 7, spike: .95, dive: 1, sp: 1, jump: 1, smart: 1 }
  };
  const MEM = new WeakMap();
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;

  function ev(S, type, x, y, m, p) {
    S.en++; S.ev.push([S.en, type, Math.round(x), Math.round(y), Math.round(m || 0), p == null ? -1 : p]);
    if (S.ev.length > 7) S.ev.shift();
  }
  const side = (k) => k % 2, fwd = (k) => (k % 2 ? -1 : 1);
  function range(k) { return side(k) === 0 ? [34, NX - NR - 30] : [NX + NR + 30, W - 34]; }
  function homeX(S, k) { const x = S.n < 4 ? 232 : (k < 2 ? 170 : 360); return side(k) ? W - x : x; }

  // collision circles of a head: [head x, head y, body x, body y]
  function pose(h) {
    const a = h.a, py = h.y - 34 + Math.min(1, Math.abs(a) / 1.4) * 9, s = Math.sin(a), c = Math.cos(a);
    return [h.x + s * 52, py - c * 52, h.x - s * 4, py + c * 4];
  }

  function newRally(S, server) {
    S.srv = server; S.tc = [0, 0]; S.last = -1; S.cd = 1.15; S.rt = 0; S.pt = 0;
    S.b = { x: server ? W - 236 : 236, y: 150, u: 0, v: 0, r: 0, w: 0, sp: 0, by: -1 };
    S.h.forEach((h, k) => { h.x = homeX(S, k); h.y = GY; h.u = h.v = h.a = h.tm = h.cool = 0; h.st = 0; h.ap = h.jp = 0; });
  }

  /* ---------------- physics ---------------- */
  function startAction(S, k) {
    const h = S.h[k], f = fwd(k);
    if (h.y >= GY - 1) {
      let d = h.r - h.l;
      if (!d) d = S.b.x > h.x ? 1 : -1;
      h.st = 2; h.tm = .5; h.dd = d; h.u = d * 640; h.v = -250; ev(S, 7, h.x, GY, 0, k);
    } else { h.st = 1; h.tm = .3; h.dd = f; ev(S, 8, h.x, h.y - 80, 0, k); }
  }

  function movePlayer(S, k, dt) {
    const h = S.h[k], ground = h.y >= GY - .5;
    let dir = (h.r ? 1 : 0) - (h.l ? 1 : 0);
    if (h.cool > 0) h.cool -= dt;
    if (h.tm > 0) {
      h.tm -= dt;
      if (h.tm <= 0) {
        h.tm = 0;
        if (h.st === 2) { h.st = 3; h.tm = .2; } else h.st = 0;
      }
    }
    if (h.st === 2) { h.u *= Math.exp(-(ground ? 3.4 : .4) * dt); }
    else if (h.st === 3 || h.st === 4) { h.u *= Math.exp(-(h.st === 4 ? 3 : 14) * dt); }
    else {
      const want = dir * SPEED * h.sp, acc = (ground ? 3800 : 2200) * dt;
      h.u += clamp(want - h.u, -acc, acc);
      if (ground && h.jp > 0) { h.v = -JUMP; h.jp = 0; ev(S, 6, h.x, GY, 0, k); }
    }
    if (h.jp > 0) h.jp -= dt;
    if (h.ap) { h.ap = 0; if (h.st === 0) startAction(S, k); }
    const wasAir = h.y < GY - 2, fall = h.v;
    h.v += PG * dt; h.x += h.u * dt; h.y += h.v * dt;
    if (h.y >= GY) { h.y = GY; if (wasAir && fall > 420) ev(S, 9, h.x, GY, fall, k); h.v = 0; }
    const rg = range(k);
    if (h.x < rg[0]) { h.x = rg[0]; if (h.u < 0) h.u = 0; }
    if (h.x > rg[1]) { h.x = rg[1]; if (h.u > 0) h.u = 0; }
    const ta = h.st === 2 ? h.dd * 1.38 : h.st === 3 ? h.dd * .7 : h.st === 1 ? fwd(k) * (h.tm > .18 ? -.28 : .75) : h.st === 4 ? -fwd(k) * 1.1 : clamp(h.u / SPEED, -1, 1) * .12;
    h.a += (ta - h.a) * (1 - Math.exp(-(h.st === 1 ? 24 : 16) * dt));
  }

  // ball speed that flies from (x,y) to (tx, ground) at horizontal speed vx; slows down until it clears the net
  function aimed(x, y, tx, vx) {
    const dx = tx - x;
    let u = vx, v = 0;
    for (let i = 0; i < 14; i++) {
      const T = Math.max(.1, Math.abs(dx) / u);
      v = (GY - BR - y - .5 * BG * T * T) / T;
      const tn = Math.abs(NX - x) / u;
      if ((x - NX) * (tx - NX) >= 0 || y + v * tn + .5 * BG * tn * tn < NT - BR - 10) break;
      u *= .88;
    }
    const dg = Math.exp(.06 * Math.abs(dx) / u);
    return [u * (dx < 0 ? -1 : 1) * dg, v];
  }

  function count(S, k) {
    const t = side(k);
    if (S.last === k && S.touchT < .16) return true;
    S.last = k; S.touchT = 0; S.tc[1 - t] = 0; S.tc[t]++;
    S.hits[k]++;
    if (S.power && S.pw[t] < CHARGE) S.pw[t]++;
    if (S.three && S.tc[t] > 3) { point(S, 1 - t, S.b.x, S.b.y, 1); return false; }
    return true;
  }

  function spikeHit(S, k) {
    const h = S.h[k], B = S.b, t = side(k), f = fwd(k);
    if (!count(S, k)) return;
    const clean = h.tm > .14;
    const held = (h.r ? 1 : 0) - (h.l ? 1 : 0);
    const depth = held === f ? 360 : held === -f ? 125 : 250;
    const tx = NX + f * (h.aim != null ? h.aim : depth);
    const supr = S.power && S.pw[t] >= CHARGE ? SUPER[CHARS[S.ch[k]]] : 0;
    let v;
    if (supr) {
      S.pw[t] = 0; B.sp = supr; S.supers[k]++;
      v = aimed(B.x, B.y, tx, supr === 1 ? 1350 : supr === 2 ? 560 : 760);
      if (supr === 2) v = [aimed(B.x, B.y, NX + f * 330, 520)[0] * 1.15, -330];
    } else { v = aimed(B.x, B.y, tx, clean ? 1050 : 760); B.sp = 0; }
    B.u = v[0]; B.v = v[1]; B.w = f * (supr ? 26 : 17); B.by = k; S.spikes[k]++;
    ev(S, supr ? 3 : 2, B.x, B.y, supr || (clean ? 900 : 600), k);
  }

  function headHit(S, k, cx, cy, cr, isHead) {
    const h = S.h[k], B = S.b, dx = B.x - cx, dy = B.y - cy, R = BR + cr, d2 = dx * dx + dy * dy;
    if (h.st === 1 && h.tm > 0 && h.cool <= 0 && isHead && d2 < (R + 20) * (R + 20) && B.y < cy + 34) {
      h.cool = .35; spikeHit(S, k); return;
    }
    if (d2 >= R * R) return;
    const d = Math.sqrt(d2) || .01, nx = dx / d, ny = dy / d;
    B.x = cx + nx * R; B.y = cy + ny * R;
    const rel = (B.u - h.u) * nx + (B.v - h.v) * ny;
    if (rel >= 0) return;
    if (h.cool > 0) { B.u -= rel * nx; B.v -= rel * ny; return; }
    h.cool = .13;
    const heavy = B.sp === 3, speed = Math.hypot(B.u, B.v);
    if (!count(S, k)) return;
    if (h.st === 2) { // dive dig: pops the ball high and playable
      B.u = fwd(k) * 90 + (B.x - h.x) * .8; B.v = -760; B.w = -fwd(k) * 6; B.sp = 0; S.saves[k]++;
      ev(S, 10, B.x, B.y, speed, k); B.by = k; return;
    }
    B.u -= 1.74 * rel * nx; B.v -= 1.74 * rel * ny;
    // lively but controllable: always leaves with some lift, and leans toward the other side
    const out = (B.u - h.u) * nx + (B.v - h.v) * ny;
    if (out < 450) { B.u += (450 - out) * nx; B.v += (450 - out) * ny; }
    if (ny < -.2) { B.v = Math.min(B.v, -380); B.u += fwd(k) * 60; }
    const sp = Math.hypot(B.u, B.v);
    if (sp > 900) { B.u *= 900 / sp; B.v *= 900 / sp; }
    B.w = ((h.u - B.u * .2) * ny - (h.v) * nx) / BR * .35;
    if (heavy && h.st !== 4) { h.st = 4; h.tm = .75; h.u = -fwd(k) * 430; h.v = -330; B.u *= .5; B.v = -620; }
    B.sp = 0; B.by = k;
    ev(S, 1, B.x - nx * BR, B.y - ny * BR, -rel, k);
  }

  function point(S, t, x, y, fault) {
    if (S.pt > 0 || S.ov) return;
    S.sc[t]++; S.pt = 1.45; S.srv = t;
    S.longest = Math.max(S.longest, S.rt);
    ev(S, 5, x, y, fault || 0, t);
    if (S.sc[t] >= S.win) { S.ov = 1; S.w = t; }
  }

  function stepBall(S, dt) {
    const B = S.b;
    let g = BG;
    if (B.sp === 2) { if ((B.x - NX) * fwd(B.by) > -40 && B.v > -260) g = 3100; }
    else if (B.sp === 1) g = BG * .55;
    else if (B.sp === 3) g = BG * 1.25;
    B.v += g * dt;
    const dr = Math.exp(-.12 * dt); B.u *= dr; B.v *= dr;
    B.x += B.u * dt; B.y += B.v * dt; B.r += B.w * dt; B.w *= Math.exp(-.7 * dt);
    if (B.x < BR) { B.x = BR; if (B.u < 0) { if (B.u < -250) ev(S, 4, 0, B.y, -B.u, 0); B.u *= -.82; B.w = B.v / BR * .5; } }
    if (B.x > W - BR) { B.x = W - BR; if (B.u > 0) { if (B.u > 250) ev(S, 4, W, B.y, B.u, 0); B.u *= -.82; B.w = -B.v / BR * .5; } }
    if (B.y < -120) { B.y = -120; B.v = Math.abs(B.v) * .6; }
    const qy = clamp(B.y, NT, GY), dx = B.x - NX, dy = B.y - qy, d = Math.hypot(dx, dy), R = BR + NR;
    if (d < R) {
      const nx = d > .01 ? dx / d : (B.u > 0 ? -1 : 1), ny = d > .01 ? dy / d : 0;
      B.x = NX + nx * R; B.y = qy + ny * R;
      const vn = B.u * nx + B.v * ny;
      if (vn < 0) {
        const soft = B.y > NT + 6 ? .45 : .72;
        B.u -= (1 + soft) * vn * nx; B.v -= (1 + soft) * vn * ny; B.w += (B.u * ny - B.v * nx) / BR * -.2;
        if (-vn > 90) ev(S, 11, B.x, B.y, -vn, 0);
        if (Math.abs(B.u) < 40 && B.y < NT) B.u += (B.x >= NX ? 1 : -1) * 60;
      }
    }
  }

  /* ---------------- computer player ---------------- */
  // where the ball will come down to height hy on side t
  function predict(b, hy, t) {
    let x = b.x, y = b.y, u = b.u, v = b.v;
    const dt = 1 / 60;
    for (let i = 0; i < 170; i++) {
      v += BG * (b.sp === 1 ? .55 : b.sp === 3 ? 1.25 : 1) * dt; u *= .998; x += u * dt; y += v * dt;
      if (x < BR) { x = BR; u = Math.abs(u) * .82; }
      if (x > W - BR) { x = W - BR; u = -Math.abs(u) * .82; }
      const qy = clamp(y, NT, GY), dx = x - NX, dy = y - qy, d = Math.hypot(dx, dy);
      if (d < BR + NR && d > .01) { const nx = dx / d, ny = dy / d, vn = u * nx + v * ny; if (vn < 0) { u -= 1.5 * vn * nx; v -= 1.5 * vn * ny; } x = NX + nx * (BR + NR); y = qy + ny * (BR + NR); }
      if (v > 0 && y >= hy && (t ? x > NX : x < NX)) return { x, t: i * dt, mine: true };
      if (y > GY) break;
    }
    return { x, t: 9, mine: false };
  }

  function botInput(S, k, diff) {
    const lv = LV[diff] || LV[3], h = S.h[k], t = side(k), f = fwd(k), B = S.b;
    let M = MEM.get(S);
    if (!M) { M = { hist: [], at: -1, z: Math.random() * 99, bot: {} }; MEM.set(S, M); }
    if (M.at !== S.k) { M.at = S.k; M.hist.push({ x: B.x, y: B.y, u: B.u, v: B.v, sp: B.sp }); if (M.hist.length > 18) M.hist.shift(); }
    const me = M.bot[k] || (M.bot[k] = { key: '', n: 0, sRoll: 0, dRoll: 0, jRoll: 0, aim: 250, d: 0 });
    const seen = M.hist[Math.max(0, M.hist.length - 1 - Math.round(lv.lag * 30))];
    // new random choices each time somebody touches the ball
    const key = S.last + ':' + S.hits.reduce((a, b) => a + b, 0) + ':' + S.sc[0] + S.sc[1];
    if (me.key !== key) {
      me.key = key; me.n = (Math.random() - .5) * 2 * lv.err;
      me.sRoll = Math.random(); me.dRoll = Math.random(); me.jRoll = Math.random();
      const opp = S.h.filter((o, i) => side(i) !== t);
      const deep = opp.reduce((a, o) => a + Math.abs(o.x - NX), 0) / opp.length;
      me.aim = Math.random() < lv.smart ? (deep > 230 ? 105 : 390) : 130 + Math.random() * 270;
    }
    const inp = { l: 0, r: 0, u: 0, d: 0 };
    const pr = predict(seen, GY - 118, t);
    let target = homeX(S, k), chase = false;
    if (pr.mine) {
      let lead = true;
      if (S.n === 4) { // two on a side: the nearer one takes it, and nobody takes two in a row
        const m = k ^ 2, mate = S.h[m];
        const mine = Math.abs(h.x - pr.x) + (S.last === k && S.tc[t] > 0 ? 400 : 0), other = Math.abs(mate.x - pr.x) + (S.last === m && S.tc[t] > 0 ? 400 : 0);
        lead = mine < other || (mine === other && k < m);
      }
      if (lead) { target = pr.x - f * (S.tc[t] >= 2 ? 30 : 17) + me.n; chase = true; }
      else target = NX - f * (pr.x * f > (NX - f * 230) * f ? 300 : 110);
    }
    const dx = target - h.x;
    if (dx > 7) inp.r = 1; else if (dx < -7) inp.l = 1;
    const hx = seen.x, hy = seen.y, ahead = (hx - h.x) * f;
    if (h.y >= GY - 1) {
      const soon = hy + seen.v * .22 + .5 * BG * .048, sx = hx + seen.u * .22;
      if (chase && me.jRoll < lv.jump && me.sRoll < lv.spike + .1 && soon > GY - 330 && soon < GY - 170 && Math.abs(sx - h.x - f * 18) < 62 && seen.v > -250) inp.u = 1;
      else if (chase && me.jRoll < lv.jump * .6 && hy > GY - 260 && hy < GY - 190 && seen.v > 60 && Math.abs(hx - h.x) < 45) inp.u = 1;
      if (chase && me.dRoll < lv.dive && pr.t < .38 && Math.abs(dx) > SPEED * lv.sp * pr.t + 34 && Math.abs(dx) < 250 && S.cd <= 0) { inp.d = 1; inp.u = 0; }
    } else if (h.st === 0 && me.sRoll < lv.spike && S.cd <= 0) {
      const nxb = hx + seen.u * .07, nyb = hy + seen.v * .07, c = pose(h);
      if (Math.hypot(nxb - c[0] - h.u * .07, nyb - c[1] - h.v * .07) < HR + BR + 16 && nyb < c[1] + 20 && ahead > -26 && Math.abs(nxb - NX) < 400) {
        inp.d = 1; me.d = me.aim;
      }
    }
    return { l: inp.l, r: inp.r, u: inp.u, d: inp.d, sp: lv.sp, aim: Math.round(me.d || me.aim) };
  }

  function applyInput(h, a, bot) {
    h.l = a.l ? 1 : 0; h.r = a.r ? 1 : 0;
    const u = a.u ? 1 : 0, d = a.d ? 1 : 0;
    if (u) h.jp = .14; else if (h.pu) h.jp = Math.min(h.jp, .09);
    if (d && !h.pd) h.ap = 1;
    h.pu = u; h.pd = d;
    h.sp = bot ? clamp(+a.sp || 1, .4, 1) : 1;
    h.aim = bot && isFinite(a.aim) ? clamp(+a.aim, 90, 420) : null;
  }

  const game = {
    id: 'volley-heads',
    title: 'Volley Heads',
    tagline: 'Head volleyball with spikes and dives.',
    how: 'Keep the ball off your sand and bounce it over the net, three touches at most. Move with A and D, jump with W, and press S to dive on the ground or spike in the air (arrow keys for the second player). Every touch charges your power shot.',
    options: [
      { id: 'format', label: 'Teams', type: 'select', choices: [{ v: 1, label: '1 v 1' }, { v: 2, label: '2 v 2' }], default: 1 },
      { id: 'points', label: 'Points to win', type: 'select', choices: [{ v: 5, label: '5' }, { v: 7, label: '7' }, { v: 11, label: '11' }, { v: 15, label: '15' }], default: 7 },
      { id: 'power', label: 'Power shots', type: 'toggle', default: true },
      { id: 'touches', label: 'Three touch rule', type: 'toggle', default: true },
      { id: 'court', label: 'Court', type: 'select', choices: [{ v: 'beach', label: 'Sunset beach' }, { v: 'gym', label: 'Gym' }], default: 'beach' }
    ],
    colors: ['#ff8a3c', '#8a2456'],
    kind: 'realtime',
    cat: 'arcade',
    players: { min: 2, max: 4 },
    modes: ['ai', 'local', 'party'],

    cover() {
      return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><image href="previews/volley-heads-cover.png" width="512" height="512"/></svg>';
    },

    init(players, opts) {
      opts = opts || {};
      const np = players.length;
      const humansUp = players.some((p, i) => i >= 2 && !p.bot);
      const n = +opts.format === 2 || humansUp ? 4 : 2;
      const pool = CHARS.map((c, i) => i);
      const ch = [];
      for (let k = 0; k < n; k++) ch.push(pool.splice(Math.random() * pool.length | 0, 1)[0]);
      const bots = players.filter((p) => p.bot);
      const S = {
        n, np, ch, court: opts.court === 'gym' ? 'gym' : 'beach',
        win: [5, 7, 11, 15].indexOf(+opts.points) >= 0 ? +opts.points : 7,
        power: opts.power !== false, three: opts.touches !== false,
        cpu: bots.length ? Math.round(bots.reduce((a, p) => a + (p.diff || 3), 0) / bots.length) : 3,
        sc: [0, 0], pw: [0, 0], h: [], k: 0, t: 0, ov: 0, w: -1, en: 0, ev: [], touchT: 9, longest: 0,
        hits: [0, 0, 0, 0], spikes: [0, 0, 0, 0], saves: [0, 0, 0, 0], supers: [0, 0, 0, 0]
      };
      for (let k = 0; k < n; k++) S.h.push({ l: 0, r: 0, pu: 0, pd: 0, sp: 1, aim: null, dd: 1, o: k < np ? k : -1 });
      newRally(S, Math.random() < .5 ? 0 : 1);
      S.cd = 2.4;
      return S;
    },

    action(S, p, a) {
      if (!a || a.k !== 'in' || S.ov) return null;
      const k = S.h.findIndex((h) => h.o === p);
      if (k < 0) return null;
      applyInput(S.h[k], a, !!a.bot);
      return S;
    },

    tick(S, dt) {
      if (S.ov) return;
      dt = clamp(dt, 0, .1); S.k++;
      S.h.forEach((h, k) => { if (h.o < 0) applyInput(h, botInput(S, k, S.cpu), true); });
      const steps = Math.max(1, Math.round(dt * 30 * SUB)), s = dt / steps;
      for (let j = 0; j < steps; j++) {
        for (let k = 0; k < S.n; k++) movePlayer(S, k, s);
        if (S.n === 4) for (let t = 0; t < 2; t++) {
          const a = S.h[t], b = S.h[t + 2], d = b.x - a.x;
          if (Math.abs(d) < 56 && Math.abs(a.y - b.y) < 70) { const push = (56 - Math.abs(d)) * .12 * (d < 0 ? -1 : 1); a.x -= push; b.x += push; }
        }
        S.touchT += s;
        if (S.cd > 0) { S.cd -= s; continue; }
        if (S.pt > 0) { // ball keeps rolling on the sand after the point
          const B = S.b;
          stepBall(S, s);
          if (B.y > GY - BR) { B.y = GY - BR; B.v = B.v > 120 ? -B.v * .5 : 0; B.u *= Math.exp(-3 * s); B.w = B.u / BR; }
          S.pt -= s;
          if (S.pt <= 0 && !S.ov) { newRally(S, S.srv); break; }
          continue;
        }
        S.rt += s;
        stepBall(S, s);
        for (let k = 0; k < S.n && S.pt <= 0; k++) {
          const c = pose(S.h[k]);
          headHit(S, k, c[0], c[1], HR, true);
          headHit(S, k, c[2], c[3], 25, false);
        }
        const sp = Math.hypot(S.b.u, S.b.v), cap = S.b.sp === 1 ? 1500 : 1300;
        if (sp > cap) { S.b.u *= cap / sp; S.b.v *= cap / sp; }
        if (S.pt <= 0 && S.b.y >= GY - BR) {
          S.b.y = GY - BR;
          const lost = S.b.x < NX ? 0 : 1;
          const hard = S.b.v;
          S.b.v = -Math.abs(S.b.v) * .45; S.b.u *= .55; S.b.sp = 0;
          point(S, 1 - lost, S.b.x, GY, 0);
          ev(S, 12, S.b.x, GY, hard, lost);
        }
      }
      S.t += dt;
      if (S.t > TLIM && !S.ov) { S.ov = 1; S.w = S.sc[0] === S.sc[1] ? -1 : S.sc[0] > S.sc[1] ? 0 : 1; }
    },

    ai(S, p, diff) {
      const k = S.h.findIndex((h) => h.o === p);
      if (k < 0 || S.ov) return null;
      const h = S.h[k], a = botInput(S, k, diff);
      if (a.l === h.l && a.r === h.r && a.u === h.pu && a.d === h.pd && !a.d && Math.abs(a.sp - h.sp) < .01) return null;
      return { k: 'in', bot: 1, l: a.l, r: a.r, u: a.u, d: a.d, sp: a.sp, aim: a.aim };
    },

    redact(S) {
      return {
        n: S.n, ch: S.ch, court: S.court, win: S.win, power: S.power, three: S.three, sc: S.sc, pw: S.pw, tc: S.tc, ov: S.ov, w: S.w,
        en: S.en, ev: S.ev, cd: r2(S.cd), pt: r2(S.pt), t: r1(S.t), longest: r1(S.longest), spikes: S.spikes, saves: S.saves, supers: S.supers,
        b: { x: r1(S.b.x), y: r1(S.b.y), u: Math.round(S.b.u), v: Math.round(S.b.v), r: r2(S.b.r), sp: S.b.sp },
        h: S.h.map((h) => ({ x: r1(h.x), y: r1(h.y), u: Math.round(h.u), v: Math.round(h.v), a: r2(h.a), st: h.st, o: h.o }))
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
  const ART = 'img/sprites/volley-heads/';
  const IMG = {};
  function img(name) {
    if (!IMG[name]) { const i = new Image(); i.decoding = 'async'; i.src = ART + name + '.webp'; IMG[name] = i; }
    return IMG[name];
  }
  const ok = (i) => i.complete && i.naturalWidth > 0;

  // jitter-smoothed playback of the ~30/s snapshots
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
  const KEYS = [
    { l: ['KeyA'], r: ['KeyD'], u: ['KeyW'], d: ['KeyS'] },
    { l: ['ArrowLeft'], r: ['ArrowRight'], u: ['ArrowUp'], d: ['ArrowDown'] },
    { l: ['KeyJ'], r: ['KeyL'], u: ['KeyI'], d: ['KeyK'] },
    { l: ['Numpad4'], r: ['Numpad6'], u: ['Numpad8'], d: ['Numpad5'] }
  ];
  const SOLO = { l: ['KeyA', 'ArrowLeft'], r: ['KeyD', 'ArrowRight'], u: ['KeyW', 'ArrowUp', 'Space'], d: ['KeyS', 'ArrowDown', 'ShiftLeft', 'ShiftRight'] };
  const ARROW = (rot) => '<svg viewBox="0 0 24 24" style="transform:rotate(' + rot + 'deg)"><path d="M12 4l9 12H3z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  const FONT = '"Arial Black","Segoe UI Black",system-ui,sans-serif';

  function mountView(el, ctx) {
    const D = document;
    const root = D.createElement('div'); root.className = 'g-volley-heads';
    const cv = D.createElement('canvas'); root.appendChild(cv); el.appendChild(root);
    const c = cv.getContext('2d', { alpha: false });
    const bgc = D.createElement('canvas'), bg = bgc.getContext('2d', { alpha: false });
    const me = ctx.me, local = me < 0;
    const touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    let VW = 300, VH = 300, dpr = 1, sc = 1, ox = 0, oy = 0, bgDirty = true;

    CHARS.forEach((n) => { img('head_' + n + '_a'); img('head_' + n + '_b'); });
    ['blue', 'red'].forEach((t) => { img('body_' + t); img('shoe_' + t); img('hand_' + t); });
    img('ball'); img('net'); img('bg_beach'); img('bg_gym');

    const shadow = soft(64, '20,8,30', .5), flame = soft(64, '255,140,30', .4), core = soft(64, '255,240,170', .35),
      frost = soft(64, '150,90,255', .45), iron = soft(64, '70,90,120', .5), sand = soft(32, '244,206,140', .6), dust = soft(32, '255,236,200', .5);

    /* ---- controls ---- */
    const held = {}, sent = {};
    const keys = {}, pads = [];
    const seats = () => (local ? ctx.players.map((p, i) => i) : [me]);
    function flush(p) {
      if (p < 0 || p >= ctx.players.length || ctx.players[p].bot) return;
      const K = local ? KEYS[p] : SOLO, t = held[p] || {};
      const a = { k: 'in' };
      for (const f of ['l', 'r', 'u', 'd']) a[f] = (K && K[f].some((code) => keys[code])) || t[f] > 0 ? 1 : 0;
      const sig = '' + a.l + a.r + a.u + a.d;
      if (sent[p] === sig) return;
      sent[p] = sig;
      if (local) ctx.send(a, p); else ctx.send(a);
    }
    const flushAll = () => seats().forEach(flush);
    const used = new Set();
    seats().forEach((p) => { const K = local ? KEYS[p] : SOLO; if (K) Object.values(K).forEach((a) => a.forEach((x) => used.add(x))); });
    const kd = (e) => { if (!used.has(e.code) || e.ctrlKey || e.metaKey) return; e.preventDefault(); if (e.repeat) return; keys[e.code] = 1; flushAll(); };
    const ku = (e) => { if (!used.has(e.code)) return; delete keys[e.code]; flushAll(); };
    const blur = () => { for (const k in keys) delete keys[k]; for (const p in held) held[p] = {}; pads.forEach((q) => q.el.classList.remove('on')); flushAll(); };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('blur', blur);

    function makePad(p, f, rot, label) {
      const b = D.createElement('div'); b.className = 'pad'; b.innerHTML = ARROW(rot);
      b.setAttribute('aria-label', label); b.setAttribute('role', 'button');
      root.appendChild(b); pads.push({ el: b, p, f });
    }
    if (touch) (local ? [0, 1] : [me]).forEach((p) => {
      makePad(p, 'l', -90, 'Left'); makePad(p, 'r', 90, 'Right'); makePad(p, 'u', 0, 'Jump'); makePad(p, 'd', 180, 'Dive or spike');
    });
    function layoutPads() {
      if (!pads.length) return;
      const portrait = VH > VW * .9;
      const sz = clamp(local ? Math.min(VW / 4.6, VH / (portrait ? 7 : 5.8)) : Math.min(VW / 4.7, portrait ? 88 : VH / 4.2), 44, 92);
      const gap = Math.max(5, sz * .12), bottom = VH - sz - 10;
      pads.forEach((q) => {
        let x, y = bottom;
        if (local) {
          const base = q.p === 0 ? 8 : VW - 8 - sz * 2 - gap;
          x = base + (q.f === 'r' || q.f === 'd' ? sz + gap : 0);
          if (q.f === 'u' || q.f === 'd') y = bottom - sz - gap;
        } else {
          x = q.f === 'l' ? 10 : q.f === 'r' ? 10 + sz + gap : q.f === 'u' ? VW - 10 - sz : VW - 10 - sz * 2 - gap;
        }
        Object.assign(q.el.style, { left: x + 'px', top: y + 'px', width: sz + 'px', height: sz + 'px' });
      });
    }
    const ptr = new Map();
    function padAt(x, y) {
      let best = null, bd = 1e9;
      for (const q of pads) {
        const r = q.el.getBoundingClientRect(), d = Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2);
        if (d < r.width * .78 && d < bd) { bd = d; best = q; }
      }
      return best;
    }
    function press(q, on) {
      if (!q) return;
      const h = held[q.p] || (held[q.p] = {});
      h[q.f] = Math.max(0, (h[q.f] || 0) + (on ? 1 : -1));
      q.el.classList.toggle('on', h[q.f] > 0);
      flush(q.p);
    }
    const pdown = (e) => { const q = padAt(e.clientX, e.clientY); if (!q) return; e.preventDefault(); ptr.set(e.pointerId, q); press(q, true); };
    const pmove = (e) => {
      if (!ptr.has(e.pointerId)) return;
      const cur = ptr.get(e.pointerId), q = padAt(e.clientX, e.clientY);
      if (q && q !== cur && cur && q.p === cur.p) { press(cur, false); press(q, true); ptr.set(e.pointerId, q); }
    };
    const pup = (e) => { if (!ptr.has(e.pointerId)) return; press(ptr.get(e.pointerId), false); ptr.delete(e.pointerId); };
    root.addEventListener('pointerdown', pdown); window.addEventListener('pointermove', pmove);
    window.addEventListener('pointerup', pup); window.addEventListener('pointercancel', pup);
    root.addEventListener('contextmenu', (e) => e.preventDefault());

    /* ---- layout ---- */
    function fit() {
      const sz = ctx.size || { w: el.clientWidth, h: el.clientHeight };
      VW = Math.max(200, sz.w | 0); VH = Math.max(200, sz.h | 0);
      dpr = Math.min(1.5, window.devicePixelRatio || 1, 1800 / VW);
      root.style.width = VW + 'px'; root.style.height = VH + 'px';
      cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
      bgc.width = cv.width; bgc.height = cv.height;
      sc = Math.min(VW / W, VH / H);
      ox = (VW - W * sc) / 2;
      oy = VH > VW * .9 ? Math.max(70 * sc + 12, (VH - H * sc) * .3) : (VH - H * sc) / 2;
      bgDirty = true; layoutPads();
    }
    fit(); if (ctx.onResize) ctx.onResize(fit);

    function drawBg(court) {
      const art = img('bg_' + court);
      bg.setTransform(1, 0, 0, 1, 0, 0);
      bg.fillStyle = court === 'gym' ? '#16203c' : '#2a1a48'; bg.fillRect(0, 0, bgc.width, bgc.height);
      if (!ok(art)) return;
      bg.setTransform(sc * dpr, 0, 0, sc * dpr, ox * dpr, oy * dpr);
      // stretch the edge rows into any space beyond the picture
      const iw = art.naturalWidth, ih = art.naturalHeight, top = -oy / sc, bot = (VH - oy) / sc;
      if (top < -90) bg.drawImage(art, 0, 0, 2, 2, -60, top, 1080, -90 - top + 1);
      if (bot > 630) { // mirror the nearest strip of ground downward so tall screens have floor, not a smear
        const strip = 150, src = strip * ih / 720;
        for (let i = 0, y = 630; y < bot && i < 12; i++, y += strip) {
          bg.save(); bg.translate(0, y + (i % 2 ? 0 : strip)); bg.scale(1, i % 2 ? 1 : -1);
          bg.drawImage(art, 0, ih - src, iw, src, -60, 0, 1080, strip + 1); bg.restore();
        }
        const g = bg.createLinearGradient(0, 580, 0, bot); g.addColorStop(0, 'rgba(16,8,30,0)'); g.addColorStop(1, 'rgba(16,8,30,.8)'); bg.fillStyle = g; bg.fillRect(-60, 580, 1080, bot - 580);
      }
      bg.drawImage(art, -60, -90, 1080, 720);
      bgDirty = false;
    }

    /* ---- state ---- */
    let cur = null, court = null, lastEv = -1, shake = 0, zoom = 0, note = null, lastCd = 9;
    const sm = smoother(), parts = [], trail = [];
    const anim = [0, 1, 2, 3].map(() => ({ sq: 0, sv: 0, walk: 0, face: 0, px: null }));
    const bsq = { v: 0, d: 0, a: 0 };
    const nm = (t) => {
      if (!cur) return TEAMS[t];
      if (ctx.players.length > 2 && cur.n === 4) return TEAMS[t];
      return String(ctx.name(t)).slice(0, 12);
    };
    function puff(x, y, n, spd, spr, size, up) {
      for (let i = 0; i < n && parts.length < 90; i++) {
        const a = up ? -Math.PI * (.08 + Math.random() * .84) : Math.random() * 6.283, s = spd * (.3 + Math.random() * .7);
        parts.push({ x, y, u: Math.cos(a) * s, v: Math.sin(a) * s, l: 1, s: size * (.5 + Math.random()), spr, g: up ? 900 : 0, k: 1.4 + Math.random() });
      }
    }
    function onEvents(s) {
      if (lastEv < 0) { lastEv = s.en; return; }
      const grain = s.court === 'gym' ? dust : sand;
      for (const e of s.ev) {
        if (e[0] <= lastEv) continue; lastEv = e[0];
        const type = e[1], x = e[2], y = e[3], m = e[4], k = e[5], A = anim[k];
        if (type === 1) { ctx.sfx('tap'); A.sv += 5 + Math.min(5, m / 160); A.face = .22; bsq.v = Math.min(.34, m / 2200); bsq.a = Math.atan2(s.b.y - y, s.b.x - x); puff(x, y, 4, 150, dust, 9); }
        else if (type === 2 || type === 3) {
          ctx.sfx('pop'); A.face = .5; A.sv -= 6; shake = type === 3 ? 16 : 7; zoom = type === 3 ? 1 : .35; bsq.v = .45; bsq.a = Math.atan2(s.b.v, s.b.u);
          puff(x, y, type === 3 ? 26 : 10, type === 3 ? 520 : 330, type === 3 ? [flame, flame, frost, iron][m] : core, type === 3 ? 26 : 13);
          if (type === 3) { ctx.sfx('whoosh'); note = { t: SNAME[m], c: COL[k % 2], life: 1.1 }; }
        }
        else if (type === 4) { ctx.sfx('tick'); bsq.v = .2; bsq.a = x ? 0 : Math.PI; }
        else if (type === 11) { ctx.sfx('tick'); bsq.v = .2; bsq.a = Math.PI / 2; }
        else if (type === 5) { const mine = !local && me % 2 === k; ctx.sfx(local || mine ? 'good' : 'bad'); note = { t: m ? 'Four touches' : nm(k) + ' scores', c: COL[k], life: 1.3 }; }
        else if (type === 6) { A.sv -= 5; puff(x, y, 5, 130, grain, 9, true); }
        else if (type === 7) { ctx.sfx('whoosh'); A.face = .6; puff(x, y, 12, 240, grain, 11, true); }
        else if (type === 8) { ctx.sfx('whoosh'); A.face = .35; }
        else if (type === 9) { A.sv += Math.min(8, m / 130); puff(x, y, 7, 150, grain, 10, true); }
        else if (type === 10) { ctx.sfx('place'); A.face = .4; puff(x, y, 10, 260, core, 10); }
        else if (type === 12) { shake = Math.max(shake, Math.min(11, m / 90)); puff(x, y, 24, Math.min(420, 160 + m * .35), grain, 13, true); bsq.v = .4; bsq.a = Math.PI / 2; }
      }
    }
    ctx.onState((s) => {
      cur = s; sm.push(s, performance.now());
      if (s.court !== court) { court = s.court; bgDirty = true; }
      onEvents(s);
      const cc = s.cd > 0 && s.sc[0] + s.sc[1] === 0 ? Math.ceil(s.cd) : 0;
      if (cc && cc !== lastCd) ctx.sfx('tick'); lastCd = cc;
    });

    /* ---- drawing ---- */
    function put(i, x, y, size, rot, sx, sy) {
      if (!ok(i)) return;
      c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (sx != null) c.scale(sx, sy);
      c.drawImage(i, -size / 2, -size / 2, size, size); c.restore();
    }
    function shade(x, y, w) {
      const k = clamp(1 - (GY - y) / 420, .25, 1);
      c.globalAlpha = .46 * k; c.drawImage(shadow, x - w * k / 2, GY - w * k * .13, w * k, w * k * .26); c.globalAlpha = 1;
    }
    function drawPlayer(s, k, h, dt) {
      const A = anim[k], t = k % 2, f = fwd(k), team = t ? 'red' : 'blue';
      if (A.px != null) A.walk += clamp(h.x - A.px, -30, 30) * .052;
      A.px = h.x;
      A.sv += (-260 * A.sq - 15 * A.sv) * dt; A.sq = clamp(A.sq + A.sv * dt, -.2, .24);
      if (A.face > 0) A.face -= dt;
      const air = h.y < GY - 3, running = !air && Math.abs(h.u) > 30 && h.st === 0;
      const stretch = air && h.st !== 2 ? clamp(Math.abs(h.v) / 4200, 0, .14) : 0;
      const sx = 1 + A.sq - stretch * .7, sy = 1 - A.sq + stretch;
      const p = pose({ x: h.x, y: h.y, a: h.a });
      const bob = running ? Math.abs(Math.sin(A.walk)) * 4 : Math.sin(performance.now() / 260 + k * 2) * 1.6;
      shade(h.x + Math.sin(h.a) * 25, h.y, 126);
      const hand = (front) => {
        let hx, hy;
        if (h.st === 1) { const sw = h.a * f > .1; hx = f * (front ? (sw ? 52 : -34) : -30); hy = front ? (sw ? -44 : -112) : -52; }
        else if (h.st === 2) { hx = h.dd * (front ? 82 : 62); hy = front ? -18 : -34; }
        else if (air) { hx = f * (front ? 60 : -56); hy = clamp(-46 + h.v * -.04, -76, -18); }
        else { const sw = running ? Math.sin(A.walk) * 12 : 0; hx = f * (front ? 38 : -38) + (front ? sw : -sw); hy = -28 - bob * .5; }
        const i = img('hand_' + team);
        c.save(); c.translate(h.x + hx * 1.13, h.y + hy * 1.13); c.scale(f, 1); if (ok(i)) c.drawImage(i, -19, -19, 38, 38); c.restore();
      };
      hand(false);
      for (const front of [0, 1]) {
        const ph = A.walk + front * Math.PI;
        let fx = h.x + f * (front ? 13 : -15) + (running ? Math.sin(ph) * 13 : 0), fy = h.y - 9 - (running ? Math.max(0, Math.cos(ph)) * 11 : 0), rot = 0;
        if (h.st === 2) { fx = h.x - h.dd * (34 + front * 8); fy = h.y - 12 - front * 8; rot = h.dd * .9; }
        else if (air) { fy -= front * 9; rot = f * clamp(h.v / 1400, -.5, .5); }
        const i = img('shoe_' + team);
        if (ok(i)) { c.save(); c.translate(fx, fy); c.rotate(rot); c.scale(f, 1); c.drawImage(i, -26, -26, 52, 52); c.restore(); }
      }
      put(img('body_' + team), p[2], p[3] - 2 - bob * .4, 73, h.a * .7, f * sx, sy);
      const face = A.face > 0 || h.st > 0 ? '_b' : '_a';
      put(img('head_' + CHARS[s.ch[k]] + face), p[0], p[1] - bob + A.sq * 22, 3.1 * HR * 1.02, h.a * .82, f * sx, sy);
      hand(true);
      if (h.st === 4) for (let i = 0; i < 3; i++) { const a = performance.now() / 160 + i * 2.1; c.drawImage(core, p[0] + Math.cos(a) * 34 - 9, p[1] - 48 + Math.sin(a) * 9 - 9, 18, 18); }
      if (!local && s.h[k].o === me && s.pt <= 0) {
        const y = p[1] - 66 + Math.sin(performance.now() / 200) * 3;
        c.fillStyle = '#fff'; c.strokeStyle = COL[t]; c.lineWidth = 4; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(p[0] - 10, y - 12); c.lineTo(p[0] + 10, y - 12); c.lineTo(p[0], y); c.closePath(); c.stroke(); c.fill();
      }
    }
    function text(t, x, y, size, fill, align, maxW) {
      c.font = '900 ' + size + 'px ' + FONT; c.textAlign = align || 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      c.lineWidth = Math.max(3, size * .16); c.strokeStyle = 'rgba(20,10,38,.85)'; c.strokeText(t, x, y, maxW); c.fillStyle = fill; c.fillText(t, x, y, maxW);
    }
    function pill(x, y, w, h, fill) { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, h / 2); c.fill(); }
    function hud(s) {
      // scoreboard
      for (let t = 0; t < 2; t++) {
        const dir = t ? 1 : -1, x = 480 + dir * 40;
        pill(t ? 486 : 474 - 250, 14, 250, 52, 'rgba(18,10,36,.62)');
        pill(x - 30, 17, 60, 46, COL[t]);
        text(String(s.sc[t]), x, 42, 34, '#fff');
        text(nm(t), 480 + dir * 82, 33, 20, '#fff', t ? 'left' : 'right', 130);
        if (s.power) {
          const full = s.pw[t] >= CHARGE, glow = full ? .6 + .4 * Math.sin(performance.now() / 110) : 1;
          for (let i = 0; i < CHARGE; i++) {
            const px = t ? 480 + 82 + i * 21 : 480 - 82 - 19 - i * 21;
            c.globalAlpha = i < s.pw[t] ? glow : 1;
            pill(px, 48, 19, 9, i < s.pw[t] ? (full ? '#ffd23a' : COL[t]) : 'rgba(255,255,255,.2)');
            c.globalAlpha = 1;
          }
        }
        if (s.three && s.tc[t] > 0 && s.pt <= 0) for (let i = 0; i < 3; i++) {
          c.fillStyle = i < s.tc[t] ? '#fff' : 'rgba(255,255,255,.25)'; c.beginPath(); c.arc((t ? 720 : 240) + (i - 1) * 22, 505, 7, 0, 6.283); c.fill();
        }
      }
    }

    let raf = 0, dead = false, lastT = performance.now();
    function frame(now) {
      if (dead) return; raf = requestAnimationFrame(frame);
      const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
      const f = sm.at(now);
      if (!cur || !f) return;
      if (bgDirty) drawBg(court);
      c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(bgc, 0, 0);
      const A = f.a, B = f.b, t = f.t;
      const jump = Math.hypot(B.b.x - A.b.x, B.b.y - A.b.y) > 220;
      const lerp = (a, b) => (jump ? b : a + (b - a) * t);
      shake = Math.max(0, shake - dt * 34); zoom = Math.max(0, zoom - dt * 3);
      const k = sc * dpr, z = 1 + zoom * .018;
      c.setTransform(k * z, 0, 0, k * z, (ox + (Math.random() - .5) * shake * sc) * dpr - 480 * k * (z - 1), (oy + (Math.random() - .5) * shake * sc) * dpr - 300 * k * (z - 1));
      const bx = lerp(A.b.x, B.b.x), by = lerp(A.b.y, B.b.y), br = lerp(A.b.r, B.b.r), sp = B.b.sp;
      shade(bx, by + 40, 60);
      const net = img('net');
      if (ok(net)) c.drawImage(net, 462 - 150, GY - 113.6 - 150, 300, 300);
      for (let i = 0; i < B.h.length; i++) {
        const a = A.h[i], b = B.h[i];
        drawPlayer(B, i, { x: lerp(a.x, b.x), y: lerp(a.y, b.y), a: a.a + (b.a - a.a) * t, u: b.u, v: b.v, st: b.st }, dt);
      }
      // ball
      const speed = Math.hypot(B.b.u, B.b.v);
      if (jump) trail.length = 0;
      trail.push([bx, by, br]); if (trail.length > 12) trail.shift();
      const ball = img('ball');
      const frameBall = (x, y, rot, size) => {
        if (!ok(ball)) return;
        const fw = ball.naturalWidth / 6, n = ((Math.floor(rot / 6.2832 * 24) % 24) + 24) % 24;
        c.drawImage(ball, (n % 6) * fw, (n / 6 | 0) * fw, fw, fw, x - size / 2, y - size / 2, size, size);
      };
      const D2 = BR * 2.08 * (sp === 3 ? 1.12 : 1);
      if (sp) {
        const spr = [null, flame, frost, iron][sp];
        c.globalCompositeOperation = sp === 3 ? 'source-over' : 'lighter';
        trail.forEach((p, i) => { const s = BR * (1.2 + i * .17); c.globalAlpha = i / trail.length * .6; c.drawImage(spr, p[0] - s, p[1] - s, s * 2, s * 2); });
        c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      } else if (speed > 760) {
        for (let i = Math.max(0, trail.length - 5); i < trail.length - 1; i++) { c.globalAlpha = (i - trail.length + 6) * .07; frameBall(trail[i][0], trail[i][1], trail[i][2], D2 * .92); }
        c.globalAlpha = 1;
      }
      bsq.v *= Math.exp(-11 * dt);
      c.save(); c.translate(bx, by);
      if (bsq.v > .02) { c.rotate(bsq.a); c.scale(1 - bsq.v, 1 + bsq.v * .75); c.rotate(-bsq.a); }
      else if (speed > 900) { const a = Math.atan2(B.b.v, B.b.u), s = Math.min(.16, (speed - 900) / 3000); c.rotate(a); c.scale(1 + s, 1 - s * .7); c.rotate(-a); }
      frameBall(0, 0, br, D2);
      c.restore();
      if (by < -BR) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(bx, 78); c.lineTo(bx - 11, 96); c.lineTo(bx + 11, 96); c.closePath(); c.fill(); }
      for (let i = parts.length - 1; i >= 0; i--) {
        const q = parts[i]; q.l -= dt * q.k; if (q.l <= 0) { parts.splice(i, 1); continue; }
        q.v += q.g * dt; q.x += q.u * dt; q.y += q.v * dt;
        if (!q.g) { q.u *= 1 - 3 * dt; q.v *= 1 - 3 * dt; }
        c.globalAlpha = Math.min(1, q.l * 1.4); c.drawImage(q.spr, q.x - q.s / 2, q.y - q.s / 2, q.s, q.s);
      }
      c.globalAlpha = 1;
      c.setTransform(k, 0, 0, k, ox * dpr, oy * dpr);
      // on narrow screens the scoreboard sits above the picture at a readable size
      if (sc < .62) { const g = Math.min(1.7, .66 / sc, VW / (520 * sc)); c.save(); c.translate(480, 0); c.scale(g, g); c.translate(-480, -Math.min(oy / sc / g, 78) + 4); hud(cur); c.restore(); }
      else hud(cur);
      const zoomT = sc < .62 ? 1.5 : 1;
      if (cur.cd > 0 && cur.sc[0] + cur.sc[1] === 0) {
        const n = Math.ceil(cur.cd - .0001), fr = n - cur.cd;
        if (n >= 1) text(n > 2 ? 'Ready' : String(n), 480, 190, (n > 2 ? 62 : 96) * (1 + Math.max(0, .3 - fr)), '#fff');
        if (!touch) {
          const hint = !local ? 'Move A D or arrows.  Jump W.  Dive or spike S.' : cur.n === 4 && ctx.players.length > 2 ? 'A D W S  /  arrows  /  J L I K  /  numpad 4 6 8 5' : 'Blue: A D move, W jump, S spike.   Red: arrow keys.';
          text(hint, 480, 252, 19, '#fff');
        }
      } else if (note && note.life > 0) {
        note.life -= dt; c.globalAlpha = Math.min(1, note.life * 3);
        text(note.t, 480, 150, 38 * zoomT * (1 + Math.max(0, note.life - 1.0) * .8), '#fff');
        c.globalAlpha = 1;
      } else if (cur.cd > 0) text(cur.sc[0] === cur.win - 1 || cur.sc[1] === cur.win - 1 ? 'Match point' : 'Serve', 480, 150, 28 * zoomT, '#fff');
    }
    raf = requestAnimationFrame(frame);

    return {
      destroy() {
        dead = true; cancelAnimationFrame(raf);
        window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', blur);
        window.removeEventListener('pointermove', pmove); window.removeEventListener('pointerup', pup); window.removeEventListener('pointercancel', pup);
        if (root.parentNode) root.parentNode.removeChild(root);
      }
    };
  }

  /* After-game report: the score of both sides over the match, then a few numbers. */
  const plain = game.mount;
  game.mount = function (el, ctx) {
    const view = plain.call(this, el, ctx), end = view.destroy, lines = [[], []];
    let done = false, timer = 0, rep = null, last = 0;
    ctx.onState((s) => {
      if (done) return;
      const res = game.result(s), now = Date.now();
      if (!res && now - last < 1000) return;
      last = now; lines[0].push(s.sc[0]); lines[1].push(s.sc[1]);
      if (!res) return;
      done = true;
      timer = setTimeout(() => {
        const me = ctx.me, mk = me >= 0 ? s.h.findIndex((h) => h.o === me) : -1, t = me >= 0 ? me % 2 : (s.w < 0 ? 0 : s.w);
        const sum = (a) => a.reduce((x, y, i) => x + (mk >= 0 ? (i === mk ? y : 0) : (i % 2 === t ? y : 0)), 0);
        const names = [0, 1].map((i) => (s.n === 4 && ctx.players.length > 2 ? TEAMS[i] + ' team' : ctx.name(i)));
        const who = me >= 0 ? 'Your ' : TEAMS[t] + ' ';
        rep = Arcade.ui.report(el, {
          title: res.draw ? 'Draw' : me >= 0 ? (s.w === me % 2 ? 'You win' : 'You lose') : names[s.w] + ' wins',
          sub: res.text, yLabel: 'Points', xLabel: 'Match time',
          series: [0, 1].map((i) => ({ name: names[i], color: COL[i], data: lines[i] })),
          stats: [['Longest rally', Math.round(s.longest) + ' s'], [who + 'spikes', sum(s.spikes)], [who + 'dive saves', sum(s.saves)], [who + 'power shots', sum(s.supers)]],
          buttons: [{ label: 'Continue', primary: true, onClick: () => rep.close() }]
        });
      }, 560);
    });
    view.destroy = () => { done = true; clearTimeout(timer); if (rep) rep.close(); end.call(view); };
    return view;
  };
  game.test = { botInput, pose, GY, NX };
  Arcade.register(game);
})();
