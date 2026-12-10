/* Bump Arena: top-down sumo on a shrinking platform. */
(function () {
  'use strict';
  Arcade.css(`
.g-bump-arena{position:relative;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:#2a211c;margin:0 auto}
.g-bump-arena canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
`);

  const R0 = 280, RMIN = 100, DR = 26, SHRINK_AT = 4, SHRINK = 3.4, ROUND_MAX = 80;
  const ACC = 1100, DAMP = 3.0, DASH_V = 680, DASH_CD = 1.4, DASH_T = 0.28, SUB = 3;
  const PAL = ['#ff5a6e', '#3ec6ff', '#ffc83d', '#7cf06a'];

  // The arenas. Everything keeps clear of the ring the discs start on (150 out).
  // holes: fall in. posts: solid. bumpers: kick you away. square: square deck. min: smallest the platform gets.
  const ring = (n, d, r, a0) => Array.from({ length: n }, (_, i) => { const a = a0 + i * 6.283185 / n; return [Math.round(Math.cos(a) * d), Math.round(Math.sin(a) * d), r]; });
  const ARENAS = [
    { name: 'Classic Ring' },
    { name: 'Three Posts', posts: ring(3, 78, 24, -1.5708) },
    { name: 'The Pit', holes: [[0, 0, 38]], min: 160, start: 165 },
    { name: 'Bumper Corners', bumpers: ring(4, 214, 22, 0.7854) },
    { name: 'Square Deck', square: 0.86, min: 110 },
    { name: 'Trapdoors', holes: ring(3, 74, 24, 1.5708), min: 150, start: 165 }
  ];
  const arenaOf = (S) => ARENAS[S.ar] || ARENAS[0];
  // how far a point is from falling, and which way is safe
  function room(S, x, y) {
    const M = arenaOf(S), d = Math.hypot(x, y) || 1;
    let best;
    if (M.square) {
      const h = S.R * M.square, dx = h - Math.abs(x), dy = h - Math.abs(y);
      best = [Math.min(dx, dy), -x / d, -y / d];
    } else best = [S.R - d, -x / d, -y / d];
    for (const o of M.holes || []) {
      const e = Math.hypot(x - o[0], y - o[1]) || 1;
      if (e - o[2] < best[0]) best = [e - o[2], (x - o[0]) / e, (y - o[1]) / e];
    }
    return best;
  }
  // a hole in the way from (x, y) towards (tx, ty), within reach
  function holeAhead(S, x, y, tx, ty, reach) {
    const dx = tx - x, dy = ty - y, len = Math.hypot(dx, dy) || 1;
    for (const o of arenaOf(S).holes || []) {
      const along = ((o[0] - x) * dx + (o[1] - y) * dy) / len;
      if (along <= 0 || along > Math.min(reach, len + o[2])) continue;
      const side = ((o[0] - x) * dy - (o[1] - y) * dx) / len;
      if (Math.abs(side) < o[2] + 14) return [o, side];
    }
    return null;
  }

  // jitter-smoothed playback of the ~30/s snapshots (uneven network arrival must not show on screen)
  function smoother() {
    const q = []; let iv = 50, jit = 0, last = 0, seen = 0;
    return {
      push(s, now) {
        let ts = now;
        if (q.length) {
          const d = now - last;
          if (d < 250) { const c = Math.max(8, Math.min(130, d)); iv += (c - iv) * (seen++ < 10 ? 0.3 : 0.05); jit += (Math.abs(c - iv) - jit) * 0.1; }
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
  function sprite(w, h, k, draw) {
    const cv = document.createElement('canvas'); cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k);
    const g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, w * k / 2, h * k / 2); draw(g); return cv;
  }
  function ev(S, type, x, y, m, p) {
    S.en++;
    S.ev.push([S.en, type, Math.round(x), Math.round(y), Math.round(m || 0), p == null ? -1 : p]);
    if (S.ev.length > 4) S.ev.shift();
  }
  function setupRound(S) {
    S.ar = S.a0 ? S.a0 - 1 : S.rd % ARENAS.length;
    const n = S.p.length, off = (S.rd * 0.9) % 6.283;
    for (let i = 0; i < n; i++) {
      const a = off + i * 6.283185 / n, P = S.p[i];
      P.x = Math.cos(a) * (arenaOf(S).start || 150); P.y = Math.sin(a) * (arenaOf(S).start || 150); P.u = 0; P.v = 0; P.a = 1; P.f = 0; P.c = 0; P.d = 0; P.i = 0; P.j = 0;
      P.g = Math.atan2(-P.y, -P.x);
    }
    S.R = R0; S.t = 0; S.ph = 0; S.cd = S.rd === 0 ? 3 : 2; S.rp = 0; S.rw = -1;
  }
  function aliveList(S) { const l = []; for (let i = 0; i < S.p.length; i++) if (S.p[i].a) l.push(i); return l; }
  function endRound(S, w) {
    S.rw = w; if (w >= 0) S.sc[w]++;
    S.ph = 2; S.rp = 2.3; ev(S, 4, 0, 0, 0, w);
  }
  function doDash(S, P, i) {
    if (!P.a || S.ph !== 1 || P.c > 0) return false;
    P.u += Math.cos(P.g) * DASH_V; P.v += Math.sin(P.g) * DASH_V;
    P.c = S.dcd || DASH_CD; P.d = DASH_T; ev(S, 2, P.x, P.y, 0, i);
    return true;
  }

  // bot levels: per = ticks between decisions (reaction), jit = steering wobble, edge = how early it retreats from the rim,
  // lead = how far ahead it aims at a moving rival (s), dash = dash chance per decision, mis = mistake rate, cap = steering strength
  const SEED = new WeakMap();
  const BAL = {
    1: { per: 16, jit: 1.6, edge: 0.35, lead: 0, dash: 0.08, mis: 0.25, cap: 0.6 },
    2: { per: 10, jit: 1.1, edge: 0.65, lead: 0, dash: 0.18, mis: 0.12, cap: 0.75 },
    3: { per: 6, jit: 0.7, edge: 1, lead: 0, dash: 0.35, mis: 0.04, cap: 0.9 },
    4: { per: 4, jit: 0.45, edge: 1.05, lead: 0.08, dash: 0.45, mis: 0.015, cap: 1 },
    5: { per: 3, jit: 0.3, edge: 1.1, lead: 0.12, dash: 0.55, mis: 0.005, cap: 1 }
  };
  const game = {
    id: 'bump-arena',
    title: 'Bump Arena',
    tagline: 'Shove rivals off a shrinking disc.',
    how: 'Steer your disc with the joystick, or WASD and the arrow keys. Tap or press Space to dash into rivals. The platform keeps shrinking, and some arenas have holes, posts or bumpers. Last disc standing wins the round. First to the chosen number of rounds wins.',
    options: [
      { id: 'arena', label: 'Arena', type: 'select', choices: [{ v: 0, label: 'New each round' }].concat(ARENAS.map((a, i) => ({ v: i + 1, label: a.name }))), default: 0 },
      { id: 'wins', label: 'Rounds to win', type: 'select', choices: [{ v: 1, label: '1 round' }, { v: 2, label: '2 rounds' }, { v: 3, label: '3 rounds' }, { v: 5, label: '5 rounds' }], default: 2 },
      { id: 'shrink', label: 'Platform shrink', type: 'select', choices: [{ v: 'off', label: 'Off' }, { v: 'slow', label: 'Slow' }, { v: 'normal', label: 'Normal' }, { v: 'fast', label: 'Fast' }], default: 'normal' },
      { id: 'dash', label: 'Dash recharge', hint: 'How long before you can dash again', type: 'select', choices: [{ v: 'fast', label: 'Quick' }, { v: 'normal', label: 'Normal' }, { v: 'long', label: 'Slow' }], default: 'normal' }
    ],
    colors: ['#c4955c', '#2a211c'],
    kind: 'realtime',
    cat: 'arcade',
    players: { min: 2, max: 4 },
    modes: ['ai', 'local', 'party'],

    cover() {
      const disc = (x, y, c1, c2, r) => `<g transform="translate(${x} ${y})">
<ellipse cx="6" cy="${r * 0.55}" rx="${r * 0.95}" ry="${r * 0.4}" fill="#000" opacity="0.45" filter="url(#bs)"/>
<circle r="${r}" fill="url(#${c1})"/>
<circle r="${r * 0.72}" fill="none" stroke="#fff" stroke-opacity="0.18" stroke-width="3"/>
<circle r="${r}" fill="none" stroke="${c2}" stroke-opacity="0.9" stroke-width="3"/>
<ellipse cx="${-r * 0.3}" cy="${-r * 0.42}" rx="${r * 0.46}" ry="${r * 0.24}" fill="#fff" opacity="0.45" transform="rotate(-30 ${-r * 0.3} ${-r * 0.42})"/>
</g>`;
      return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
<defs>
<radialGradient id="bbg" cx="0.5" cy="0.5" r="0.75"><stop offset="0" stop-color="#0f4a53"/><stop offset="1" stop-color="#041519"/></radialGradient>
<radialGradient id="bpl" cx="0.4" cy="0.35" r="0.85"><stop offset="0" stop-color="#2fd6c4"/><stop offset="0.6" stop-color="#128a86"/><stop offset="1" stop-color="#0a4a52"/></radialGradient>
<radialGradient id="br" cx="0.35" cy="0.3" r="0.9"><stop offset="0" stop-color="#ff9aa8"/><stop offset="0.5" stop-color="#ff4a62"/><stop offset="1" stop-color="#9a1230"/></radialGradient>
<radialGradient id="bb" cx="0.35" cy="0.3" r="0.9"><stop offset="0" stop-color="#a6e6ff"/><stop offset="0.5" stop-color="#2fa7ee"/><stop offset="1" stop-color="#14529e"/></radialGradient>
<radialGradient id="by" cx="0.35" cy="0.3" r="0.9"><stop offset="0" stop-color="#fff0a6"/><stop offset="0.5" stop-color="#ffc232"/><stop offset="1" stop-color="#b87208"/></radialGradient>
<radialGradient id="bgl" cx="0.5" cy="0.5" r="0.5"><stop offset="0.7" stop-color="#2dfce0" stop-opacity="0.5"/><stop offset="1" stop-color="#2dfce0" stop-opacity="0"/></radialGradient>
<filter id="bs" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="7"/></filter>
</defs>
<rect width="512" height="512" fill="url(#bbg)"/>
<circle cx="256" cy="268" r="236" fill="url(#bgl)"/>
<ellipse cx="256" cy="312" rx="210" ry="196" fill="#02252a"/>
<circle cx="256" cy="256" r="196" fill="url(#bpl)"/>
<circle cx="256" cy="256" r="196" fill="none" stroke="#7bfff0" stroke-opacity="0.85" stroke-width="5"/>
<circle cx="256" cy="256" r="150" fill="none" stroke="#fff" stroke-opacity="0.12" stroke-width="3"/>
<circle cx="256" cy="256" r="104" fill="none" stroke="#fff" stroke-opacity="0.12" stroke-width="3"/>
<circle cx="256" cy="256" r="58" fill="none" stroke="#fff" stroke-opacity="0.12" stroke-width="3"/>
<path d="M256 60 L256 452 M60 256 L452 256" stroke="#fff" stroke-opacity="0.06" stroke-width="3"/>
${disc(176, 214, 'br', '#ffd0d6', 62)}
${disc(318, 262, 'bb', '#d3f3ff', 62)}
${disc(250, 372, 'by', '#fff3c4', 46)}
<g stroke="#fff" stroke-linecap="round" fill="none"><path d="M236 232 L248 244" stroke-width="5" opacity="0.8"/><path d="M230 218 L250 232" stroke-width="3" opacity="0.5"/><path d="M246 224 L254 240" stroke-width="3" opacity="0.5"/></g>
</svg>`;
    },

    init(players, opts) {
      const n = Math.max(2, Math.min(4, players.length));
      opts = opts || {};
      const wins = [1, 2, 3, 5].indexOf(+opts.wins) >= 0 ? +opts.wins : 2;
      const S = {
        dcd: { fast: 0.8, long: 2.2 }[opts.dash] || DASH_CD, need: wins, mr: wins * 3 + 1, sr: SHRINK * ({ off: 0, slow: 0.5, fast: 1.8 }[opts.shrink] ?? 1),
        a0: Math.max(0, Math.min(ARENAS.length, opts.arena | 0)), ar: 0, ph: 0, cd: 3, rd: 0, t: 0, R: R0, rp: 0, rw: -1, ov: 0, w: -1, k: 0, en: 0, ev: [],
        sc: [], p: []
      };
      for (let i = 0; i < n; i++) { S.sc.push(0); S.p.push({ x: 0, y: 0, u: 0, v: 0, a: 1, f: 0, c: 0, d: 0, i: 0, j: 0, g: 0 }); }
      setupRound(S);
      return S;
    },

    action(S, p, a) {
      if (!a || a.k !== 'in') return null;
      const i = (Number.isInteger(a.p) && a.p >= 0 && a.p < S.p.length) ? a.p : p;
      const P = S.p[i];
      if (!P) return null;
      let x = +a.x || 0, y = +a.y || 0;
      const m = Math.hypot(x, y);
      if (m > 1) { x /= m; y /= m; }
      if (m < 0.01) { x = 0; y = 0; }
      P.i = x; P.j = y;
      if (m > 0.2) P.g = Math.atan2(y, x);
      if (a.d) doDash(S, P, i);
      return S;
    },

    tick(S, dt) {
      if (S.ov) return;
      dt = Math.min(Math.max(dt, 0), 0.1); S.k++;
      const n = S.p.length;
      if (S.ph === 0) { S.cd -= dt; if (S.cd <= 0) { S.cd = 0; S.ph = 1; } return; }
      if (S.ph === 2) {
        S.rp -= dt;
        for (const P of S.p) { P.x += P.u * dt; P.y += P.v * dt; P.u *= Math.exp(-DAMP * dt); P.v *= Math.exp(-DAMP * dt); if (!P.a) P.f += dt; }
        if (S.rp <= 0) {
          let w = -1;
          for (let i = 0; i < n; i++) if (S.sc[i] >= S.need) w = i;
          S.rd++;
          if (w >= 0) { S.ov = 1; S.w = w; }
          else if (S.rd >= S.mr) {
            S.ov = 1; let b = 0, tie = false;
            for (let i = 1; i < n; i++) { if (S.sc[i] > S.sc[b]) { b = i; tie = false; } else if (S.sc[i] === S.sc[b]) tie = true; }
            S.w = tie ? -1 : b;
          } else setupRound(S);
        }
        return;
      }
      // play
      S.t += dt;
      const M = arenaOf(S);
      S.R = Math.max(M.min || RMIN, R0 - Math.max(0, S.t - SHRINK_AT) * S.sr);
      const h = dt / SUB;
      for (let j = 0; j < SUB; j++) {
        for (let i = 0; i < n; i++) {
          const P = S.p[i];
          if (P.a) {
            P.u += P.i * ACC * h; P.v += P.j * ACC * h;
            if (P.c > 0) P.c -= h; if (P.d > 0) P.d -= h;
            P.u *= Math.exp(-DAMP * h); P.v *= Math.exp(-DAMP * h);
          } else { P.u *= Math.exp(-0.6 * h); P.v *= Math.exp(-0.6 * h); P.f += h; }
          P.x += P.u * h; P.y += P.v * h;
        }
        for (let i = 0; i < n; i++) {
          const A = S.p[i]; if (!A.a) continue;
          for (let k = i + 1; k < n; k++) {
            const B = S.p[k]; if (!B.a) continue;
            let dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy);
            if (d >= DR * 2) continue;
            if (d < 0.001) { dx = 1; dy = 0; d = 1; }
            const nx = dx / d, ny = dy / d, ov = DR * 2 - d;
            const ma = A.d > 0 ? 2.4 : 1, mb = B.d > 0 ? 2.4 : 1, ms = ma + mb;
            A.x -= nx * ov * mb / ms; A.y -= ny * ov * mb / ms; B.x += nx * ov * ma / ms; B.y += ny * ov * ma / ms;
            const rel = (A.u - B.u) * nx + (A.v - B.v) * ny;
            if (rel > 0) {
              const J = 1.9 * rel / (1 / ma + 1 / mb);
              A.u -= J / ma * nx; A.v -= J / ma * ny; B.u += J / mb * nx; B.v += J / mb * ny;
              if (rel > 100) ev(S, 1, (A.x + B.x) / 2, (A.y + B.y) / 2, rel);
            }
          }
        }
        for (let i = 0; i < n; i++) {
          const P = S.p[i];
          if (!P.a) continue;
          // posts and bumpers (the ones the platform still reaches)
          for (const kick of [0, 1]) for (const o of (kick ? M.bumpers : M.posts) || []) {
            if (Math.hypot(o[0], o[1]) > S.R) continue;
            let dx = P.x - o[0], dy = P.y - o[1]; const d = Math.hypot(dx, dy) || 1;
            if (d >= DR + o[2]) continue;
            dx /= d; dy /= d;
            P.x = o[0] + dx * (DR + o[2]); P.y = o[1] + dy * (DR + o[2]);
            const into = P.u * dx + P.v * dy;
            if (into < 0) { P.u -= 1.7 * into * dx; P.v -= 1.7 * into * dy; }
            if (kick) { P.u += dx * 300; P.v += dy * 300; ev(S, 1, o[0] + dx * o[2], o[1] + dy * o[2], 400); }
          }
          if (room(S, P.x, P.y)[0] < 0) { P.a = 0; P.f = 0; P.i = 0; P.j = 0; if (Math.hypot(P.x, P.y) < S.R - 40) { P.u *= 0.15; P.v *= 0.15; } ev(S, 3, P.x, P.y, 0, i); }
        }
      }
      const al = aliveList(S);
      if (al.length <= 1) endRound(S, al.length ? al[0] : -1);
      else if (S.t >= ROUND_MAX) {
        let b = al[0], bd = 1e9, tie = false;
        for (const i of al) { const d = Math.hypot(S.p[i].x, S.p[i].y); if (d < bd - 1) { bd = d; b = i; tie = false; } else if (Math.abs(d - bd) <= 1) tie = true; }
        endRound(S, tie ? -1 : b);
      }
    },

    ai(S, p, diff) {
      if (S.ph !== 1) return null;
      const P = S.p[p]; if (!P || !P.a) return null;
      const lv = BAL[diff] || BAL[3];
      let z = SEED.get(S); if (z == null) { z = Math.random() * 1000; SEED.set(S, z); }
      if ((S.k + p * 3) % lv.per !== 0) return null; // reaction delay: the bot only reconsiders every few ticks
      const hr = (a) => { const x = Math.sin(a * 91.7 + p * 37.3 + z) * 43758.5453; return x - Math.floor(x); };
      const dc = Math.hypot(P.x, P.y) || 1;
      let ox = 0, oy = 0, dash = 0, bestD = 1e9, O = null;
      for (let i = 0; i < S.p.length; i++) {
        if (i === p || !S.p[i].a) continue;
        const d = Math.hypot(S.p[i].x - P.x, S.p[i].y - P.y);
        if (d < bestD) { bestD = d; O = S.p[i]; }
      }
      if (!O) return null;
      const safe = room(S, P.x, P.y), edge = safe[0], hole = arenaOf(S).holes;
      const jit = (hr(Math.floor(S.k / 12)) - 0.5) * lv.jit;
      const slip = hr(Math.floor(S.k / 15) + 500) < lv.mis; // a mistake: wanders off for about half a second
      // back off early from the rim (counting speed towards it), later from a hole, where room is tight anyway
      const warn = (55 + Math.hypot(P.u, P.v) * 0.18) * lv.edge, rim = S.R - dc, inward = hole && rim < warn;
      if (!slip && (inward || edge < (hole ? warn * 0.8 : warn))) {
        ox = inward ? -P.x / dc : safe[1]; oy = inward ? -P.y / dc : safe[2];
      } else {
        const od = Math.hypot(O.x, O.y) || 1;
        let tx = O.x + O.u * lv.lead - (O.x / od) * 30, ty = O.y + O.v * lv.lead - (O.y / od) * 30;
        if (slip) { tx = P.x + Math.cos(jit * 9) * 100; ty = P.y + Math.sin(jit * 9) * 100; }
        if (O.d > 0 && bestD < 130) { const px = -(O.y - P.y), py = O.x - P.x, pm = Math.hypot(px, py) || 1; tx = P.x + px / pm * 80; ty = P.y + py / pm * 80; }
        const block = !slip && lv.edge >= 0.9 && holeAhead(S, P.x, P.y, tx, ty, 150);
        let dx = tx - P.x, dy = ty - P.y; const dm = Math.hypot(dx, dy) || 1;
        dx /= dm; dy /= dm;
        if (block) { const k = block[1] > 0 ? -1 : 1; const nx = dx * 0.4 + dy * k, ny = dy * 0.4 - dx * k, m = Math.hypot(nx, ny) || 1; dx = nx / m; dy = ny / m; }
        const c = Math.cos(jit), s = Math.sin(jit);
        ox = dx * c - dy * s; oy = dx * s + dy * c;
        const facing = Math.cos(P.g) * (O.x - P.x) / (bestD || 1) + Math.sin(P.g) * (O.y - P.y) / (bestD || 1);
        const od2 = Math.hypot(O.x, O.y);
        const pit = lv.edge >= 0.9 && holeAhead(S, P.x, P.y, P.x + Math.cos(P.g) * 200, P.y + Math.sin(P.g) * 200, 200);
        if (P.c <= 0 && bestD < 120 && facing > 0.8 && edge > (hole ? 35 : 70) && rim > 70 && !pit && hr(S.k) < lv.dash && od2 > (hole ? dc * 0.85 : dc * 0.5)) dash = 1;
      }
      ox = Math.round(ox * lv.cap * 10) / 10; oy = Math.round(oy * lv.cap * 10) / 10;
      if (!dash && Math.abs(ox - P.i) < 0.05 && Math.abs(oy - P.j) < 0.05) return null;
      const a = { k: 'in', p, x: ox, y: oy };
      if (dash) { a.d = 1; P.g = Math.atan2(oy, ox); }
      return a;
    },

    redact(S) {
      const r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 100) / 100;
      const c = Object.assign({}, S);
      c.p = S.p.map((P) => ({ x: r1(P.x), y: r1(P.y), u: Math.round(P.u), v: Math.round(P.v), a: P.a, f: r2(P.f), c: r2(P.c), d: r2(P.d), i: P.i, j: P.j, g: r2(P.g) }));
      c.cd = r2(S.cd); c.t = r1(S.t); c.R = r1(S.R); c.rp = r2(S.rp);
      return c;
    },

    result(S) {
      if (!S.ov) return null;
      const t = S.sc.join(' - ') + ' in rounds';
      if (S.w < 0) return { winner: null, draw: true, text: 'Draw, ' + t, scores: S.sc.slice() };
      return { winner: S.w, draw: false, text: t, scores: S.sc.slice() };
    },

    mount(el, ctx) {
      const D = document;
      const root = D.createElement('div'); root.className = 'g-bump-arena';
      const cv = D.createElement('canvas'); root.appendChild(cv); el.appendChild(root);
      const c = cv.getContext('2d');
      let VW = 300, VH = 300, dpr = 1;
      function fit() {
        const sz = ctx.size || { w: el.clientWidth, h: el.clientHeight };
        VW = Math.max(120, sz.w | 0); VH = Math.max(120, sz.h | 0);
        dpr = Math.min(1.5, window.devicePixelRatio || 1, Math.max(1, Math.sqrt(14e5 / (VW * VH))));
        root.style.width = VW + 'px'; root.style.height = VH + 'px';
        cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
        art = null;
      }
      let art = null;
      fit(); if (ctx.onResize) ctx.onResize(fit);
      const NP = ctx.players ? ctx.players.length : 2, me = ctx.me;
      const cols = []; for (let i = 0; i < NP; i++) cols.push((ctx.players[i] && ctx.players[i].color) || PAL[i % 4]);
      const nm = (i) => (ctx.name ? ctx.name(i) : 'Player ' + (i + 1));
      const portrait = () => VH > VW * 1.05;

      let cur = null, lastEv = -1, lastCd = 9;
      const sm = smoother();
      const touch = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches) || VW < 600;
      let shake = 0, banner = '', bannerT = 0;
      const parts = [];
      function shade(hex, k) {
        const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
        const f = (v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))));
        return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
      }
      function burst(x, y, col, n, spd, life) {
        for (let i = 0; i < n; i++) {
          const a = Math.random() * 6.283, s = (0.25 + Math.random()) * spd;
          parts.push({ x, y, u: Math.cos(a) * s, v: Math.sin(a) * s, l: 1, k: 1 / (life * (0.6 + Math.random() * 0.7)), col, r: 1.5 + Math.random() * 3 });
        }
      }
      function onEvents(s) {
        if (lastEv < 0) { lastEv = s.en; return; }
        for (const e of s.ev) {
          if (e[0] <= lastEv) continue; lastEv = e[0];
          const t = e[1];
          if (t === 1) { ctx.sfx(e[4] > 380 ? 'pop' : 'tap'); burst(e[2], e[3], '#ffffff', 6, 220, 0.4); shake = Math.min(9, shake + e[4] / 120); }
          else if (t === 2) { if (e[5] !== me) ctx.sfx('whoosh'); const P = s.p[e[5]]; if (P) burst(P.x, P.y, cols[e[5]], 8, 140, 0.35); }
          else if (t === 3) { ctx.sfx(me < 0 || e[5] === me ? 'bad' : 'pop'); burst(e[2], e[3], cols[e[5]], 36, 300, 0.9); shake = 8; }
          else if (t === 4) {
            const w = e[5];
            banner = w < 0 ? 'Round draw' : nm(w) + ' takes the round'; bannerT = 2.2;
            ctx.sfx(w < 0 ? 'tick' : (me < 0 || w === me ? 'good' : 'deal'));
          }
        }
      }
      ctx.onState((s) => {
        cur = s; sm.push(s, performance.now());
        onEvents(s);
        if (s.ph === 0) { const cc = Math.ceil(s.cd); if (cc !== lastCd) ctx.sfx('tick'); lastCd = cc; }
        else lastCd = 9;
      });

      // ---- input ----
      const vec = []; for (let i = 0; i < NP; i++) vec.push({ x: 0, y: 0 });
      const keyDir = []; for (let i = 0; i < NP; i++) keyDir.push({ l: 0, r: 0, u: 0, d: 0 });
      const sent = []; for (let i = 0; i < NP; i++) sent.push({ x: 0, y: 0 });
      const joy = {}; // pointerId -> {p, ox, oy, x, y, t0, moved}
      function out(p, dash) {
        const j = Object.values(joy).find((q) => q.p === p);
        let x = 0, y = 0;
        const kd = keyDir[p];
        if (kd && (kd.l || kd.r || kd.u || kd.d)) { x = kd.r - kd.l; y = kd.d - kd.u; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } }
        else if (j) { x = j.vx; y = j.vy; }
        vec[p].x = x; vec[p].y = y;
        if (dash && p === me && cur && cur.ph === 1 && cur.p[me] && cur.p[me].a && cur.p[me].c <= 0 && performance.now() - dashAt > 400) { dashAt = performance.now(); ctx.sfx('whoosh'); }
        if (dash || Math.abs(x - sent[p].x) > 0.04 || Math.abs(y - sent[p].y) > 0.04 || ((x === 0 && y === 0) && (sent[p].x !== 0 || sent[p].y !== 0))) {
          sent[p].x = x; sent[p].y = y;
          const a = { k: 'in', p, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 };
          if (dash) a.d = 1;
          ctx.send(a, p);
        }
      }
      let dirty = {}, dashAt = 0, leadX = 0, leadY = 0;
      function mark(p) { dirty[p] = 1; }
      const flush = setInterval(() => { for (const p in dirty) out(+p, 0); dirty = {}; }, 33);
      function zoneOf(x) { return me >= 0 ? me : Math.min(NP - 1, Math.max(0, Math.floor(x / VW * NP))); }
      function dashRect() { const r = Math.min(46, VW * 0.12); return { x: VW - r - 18, y: VH - r - 18, r }; }
      const JR = 58;
      function pd(e) {
        e.preventDefault();
        const rc = root.getBoundingClientRect(), x = e.clientX - rc.left, y = e.clientY - rc.top;
        if (me >= 0) {
          const d = dashRect();
          if (Math.hypot(x - d.x, y - d.y) < d.r * 1.35) { out(me, 1); return; }
        }
        const p = zoneOf(x);
        for (const k in joy) if (joy[k].p === p) return;
        joy[e.pointerId] = { p, ox: x, oy: y, x, y, t0: performance.now(), moved: 0, vx: 0, vy: 0 };
        try { root.setPointerCapture(e.pointerId); } catch (z) { }
      }
      function pm(e) {
        const q = joy[e.pointerId]; if (!q) return;
        const rc = root.getBoundingClientRect(); q.x = e.clientX - rc.left; q.y = e.clientY - rc.top;
        let dx = q.x - q.ox, dy = q.y - q.oy; const m = Math.hypot(dx, dy);
        q.moved = Math.max(q.moved, m);
        if (m > JR) { q.ox = q.x - dx / m * JR; q.oy = q.y - dy / m * JR; dx = q.x - q.ox; dy = q.y - q.oy; }
        const mm = Math.hypot(dx, dy) / JR;
        if (mm < 0.14) { q.vx = 0; q.vy = 0; } else { q.vx = dx / (mm * JR) * Math.min(1, mm); q.vy = dy / (mm * JR) * Math.min(1, mm); }
        mark(q.p);
      }
      function pu(e) {
        const q = joy[e.pointerId]; if (!q) return;
        delete joy[e.pointerId];
        const tap = performance.now() - q.t0 < 240 && q.moved < 14;
        q.vx = 0; q.vy = 0;
        out(q.p, tap ? 1 : 0);
      }
      root.addEventListener('pointerdown', pd); root.addEventListener('pointermove', pm);
      root.addEventListener('pointerup', pu); root.addEventListener('pointercancel', pu);
      root.addEventListener('contextmenu', (e) => e.preventDefault());
      const KM = [
        { KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 'd', Space: 'x', ShiftLeft: 'x' },
        { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', Enter: 'x', NumpadEnter: 'x', ShiftRight: 'x' },
        { KeyJ: 'l', KeyL: 'r', KeyI: 'u', KeyK: 'd', KeyU: 'x' },
        { Numpad4: 'l', Numpad6: 'r', Numpad8: 'u', Numpad5: 'd', Numpad0: 'x' }
      ];
      function kev(e, down) {
        let handled = false;
        if (me >= 0) {
          for (const m of KM.slice(0, 2)) {
            const a = m[e.code]; if (!a) continue;
            handled = true;
            if (a === 'x') { if (down && !e.repeat) out(me, 1); }
            else { keyDir[me][a] = down ? 1 : 0; mark(me); }
          }
                  } else {
          for (let p = 0; p < Math.min(NP, 4); p++) {
            const a = KM[p][e.code]; if (!a) continue;
            handled = true;
            if (a === 'x') { if (down && !e.repeat) out(p, 1); }
            else { keyDir[p][a] = down ? 1 : 0; mark(p); }
          }
        }
        if (handled) e.preventDefault();
      }
      const onKd = (e) => kev(e, true), onKu = (e) => kev(e, false);
      window.addEventListener('keydown', onKd); window.addEventListener('keyup', onKu);
      const onBlur = () => { keyDir.forEach((k, p) => { k.l = k.r = k.u = k.d = 0; mark(p); }); };
      window.addEventListener('blur', onBlur);
      const KEYNAME = ['WASD, Space dashes', 'Arrows, Enter dashes', 'I J K L, U dashes', 'Pad 8 4 5 6, 0 dashes'];

      // ---- drawing ----
      const lerp = (a, b, t) => a + (b - a) * t;
      function paintDisc(g0, col) {
        const r = DR;
        g0.fillStyle = 'rgba(0,0,0,0.38)'; g0.beginPath(); g0.ellipse(3, r * 0.45, r * 0.95, r * 0.7, 0, 0, 6.283); g0.fill();
        const g = g0.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r * 1.05);
        g.addColorStop(0, shade(col, 0.6)); g.addColorStop(0.45, col); g.addColorStop(1, shade(col, -0.55));
        g0.fillStyle = g; g0.beginPath(); g0.arc(0, 0, r, 0, 6.283); g0.fill();
        g0.strokeStyle = shade(col, 0.5); g0.lineWidth = r * 0.09; g0.beginPath(); g0.arc(0, 0, r - g0.lineWidth / 2, 0, 6.283); g0.stroke();
        g0.strokeStyle = 'rgba(255,255,255,0.22)'; g0.lineWidth = r * 0.07; g0.beginPath(); g0.arc(0, 0, r * 0.66, 0, 6.283); g0.stroke();
        g0.fillStyle = 'rgba(255,255,255,0.5)'; g0.beginPath(); g0.ellipse(-r * 0.32, -r * 0.46, r * 0.4, r * 0.2, -0.6, 0, 6.283); g0.fill();
      }
      // everything with gradients or glow is painted once per size
      function makeArt(sc, cx, cy) {
        const k = sc * dpr, bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height;
        const g = bg.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.fillStyle = '#2a211c'; g.fillRect(0, 0, VW, VH);
        const box = (R0 + 40) * 2;
        // a sumo ring: packed clay with a straw rope around the edge
        const deck = (rim, edge) => sprite(box, box, k, (g) => {
          const h = R0 * ARENAS[4].square, sq = (y, e, f) => { g.fillStyle = f; g.beginPath(); g.rect(-h - e, -h - e + y, (h + e) * 2, (h + e) * 2); g.fill(); };
          sq(18, 8, 'rgba(0,0,0,0.4)'); sq(12, 6, '#8a6238'); sq(0, 6, '#c4955c'); sq(0, -6, edge);
          for (let n = 0; n < 700; n++) { g.fillStyle = n % 2 ? 'rgba(90,60,25,0.16)' : 'rgba(255,240,200,0.2)'; g.fillRect(((n * 0.618034) % 1 - 0.5) * (h - 14) * 2, ((n + 0.5) / 700 - 0.5) * (h - 14) * 2, 3, 3); }
          g.strokeStyle = rim; g.lineWidth = 14; g.strokeRect(-h + 5, -h + 5, (h - 5) * 2, (h - 5) * 2);
          g.strokeStyle = 'rgba(80,50,15,0.45)'; g.lineWidth = 2;
          for (let a = -h; a < h - 8; a += 18) for (const e of [-h + 5, h - 5]) { g.beginPath(); g.moveTo(a, e - 7); g.lineTo(a + 9, e + 7); g.moveTo(e - 7, a); g.lineTo(e + 7, a + 9); g.stroke(); }
        });
        const plat = (rim, edge) => sprite(box, box, k, (g) => {
          const R = R0, disc = (y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(0, y, r, 0, 6.283); g.fill(); };
          disc(18, R + 8, 'rgba(0,0,0,0.4)'); disc(12, R + 6, '#8a6238'); disc(0, R + 6, '#c4955c'); disc(0, R - 6, edge);
          for (let n = 0; n < 700; n++) { const a = n * 2.39996, r = (R - 14) * Math.sqrt((n + 0.5) / 700); g.fillStyle = n % 2 ? 'rgba(90,60,25,0.16)' : 'rgba(255,240,200,0.2)'; g.fillRect(Math.cos(a) * r, Math.sin(a) * r, 3, 3); }
          g.strokeStyle = rim; g.lineWidth = 14; g.beginPath(); g.arc(0, 0, R - 5, 0, 6.283); g.stroke();
          g.strokeStyle = 'rgba(80,50,15,0.45)'; g.lineWidth = 2;
          for (let a = 0; a < 6.283; a += 0.07) { g.beginPath(); g.moveTo(Math.cos(a) * (R - 12), Math.sin(a) * (R - 12)); g.lineTo(Math.cos(a + 0.045) * (R + 2), Math.sin(a + 0.045) * (R + 2)); g.stroke(); }
        });
        art = {
          bg, box, calm: plat('#e8cf8c', '#d9b078'), hot: plat('#d9473a', '#d9a070'), sqCalm: deck('#e8cf8c', '#d9b078'), sqHot: deck('#d9473a', '#d9a070'),
          disc: cols.map((col) => sprite(DR * 2.5, DR * 2.5, k, (g) => paintDisc(g, col))), dark: cols.map((col) => shade(col, -0.45))
        };
      }
      function drawDisc(i, x, y, scale, alpha, face, glow, label, isMe, ready) {
        const r = DR * scale; if (r < 2 || alpha <= 0) return;
        if (glow) { c.globalAlpha = alpha * 0.3; c.fillStyle = cols[i]; c.beginPath(); c.arc(x, y, r * 1.5, 0, 6.283); c.fill(); }
        c.globalAlpha = alpha;
        const s = r * 2.5; c.drawImage(art.disc[i], x - s / 2, y - s / 2, s, s);
        c.fillStyle = art.dark[i]; c.beginPath(); c.arc(x + Math.cos(face) * r * 0.5, y + Math.sin(face) * r * 0.5, r * 0.17, 0, 6.283); c.fill();
        c.globalAlpha = 1;
        if (scale >= 1) {
          if (isMe) {
            c.strokeStyle = ready ? '#fff' : 'rgba(255,255,255,0.3)'; c.lineWidth = 2; c.globalAlpha = 0.85;
            c.beginPath(); c.arc(x, y, r + 6, 0, 6.283); c.stroke(); c.globalAlpha = 1;
          }
          c.font = '700 15px ui-sans-serif,system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
          c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillText(String(label).slice(0, 10), x, y - r - 8);
        }
      }

      // holes, posts and bumpers of this round's arena
      function furniture(M, R) {
        const circle = (x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill(); };
        const rim = (x, y, r, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, 6.283); c.stroke(); };
        for (const o of M.holes || []) {
          circle(o[0], o[1], o[2] + 5, '#8a6238'); circle(o[0], o[1], o[2], '#1a120d'); circle(o[0], o[1] + 7, o[2] - 9, '#2a211c');
          rim(o[0], o[1], o[2] + 3, '#e8cf8c', 6); rim(o[0], o[1], o[2] + 3, 'rgba(80,50,15,0.45)', 2);
        }
        for (const o of M.posts || []) {
          if (Math.hypot(o[0], o[1]) > R) continue;
          circle(o[0] + 5, o[1] + 11, o[2], 'rgba(0,0,0,0.38)'); circle(o[0], o[1] + 5, o[2], '#4f3418'); circle(o[0], o[1] - 3, o[2], '#8a5c2e');
          rim(o[0], o[1] - 3, o[2] * 0.66, '#a97a45', 2.5); rim(o[0], o[1] - 3, o[2] * 0.33, '#a97a45', 2.5); rim(o[0], o[1] - 3, o[2] - 1.5, '#d8ab70', 3);
        }
        for (const o of M.bumpers || []) {
          if (Math.hypot(o[0], o[1]) > R) continue;
          circle(o[0] + 4, o[1] + 9, o[2], 'rgba(0,0,0,0.38)'); circle(o[0], o[1], o[2], '#b8342a'); rim(o[0], o[1], o[2] - 3, '#f4ead6', 5); circle(o[0], o[1], o[2] * 0.42, '#f4ead6'); circle(o[0] - 3, o[1] - 3, o[2] * 0.16, '#fff');
        }
      }

      let raf = 0, dead = false, lastT = performance.now();
      function frame(now) {
        if (dead) return; raf = requestAnimationFrame(frame);
        const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        const f = sm.at(now);
        if (!cur || !f) { c.fillStyle = '#2a211c'; c.fillRect(0, 0, VW, VH); return; }
        const A = f.a, B = f.b, t = f.t, port = portrait();
        const topH = Math.max(56, VH * 0.09), botH = port ? VH * 0.24 : 24;
        const availH = VH - topH - botH, avail = Math.min(VW - 10, availH);
        const sc = avail / ((R0 + 34) * 2);
        const cx = VW / 2, cy = topH + availH / 2;
        if (!art) makeArt(sc, cx, cy);
        c.drawImage(art.bg, 0, 0, VW, VH);
        const R = A.rd === B.rd ? Math.max(RMIN, lerp(A.R, B.R, t)) : B.R, M = arenaOf(B);
        shake = Math.max(0, shake - dt * 28);
        c.save();
        c.translate(cx + (Math.random() - 0.5) * shake, cy + (Math.random() - 0.5) * shake); c.scale(sc, sc);
        const shrinking = R < R0 - 0.5 && cur.ph === 1, ps = art.box * R / R0;
        c.drawImage(M.square ? (shrinking ? art.sqHot : art.sqCalm) : shrinking ? art.hot : art.calm, -ps / 2, -ps / 2, ps, ps);
        // starting lines, only where nothing stands in the middle
        if (!M.holes && !M.posts) { const q = R / R0; c.fillStyle = '#f4ead6'; c.fillRect(-62 * q, -34 * q, 12 * q, 68 * q); c.fillRect(50 * q, -34 * q, 12 * q, 68 * q); }
        furniture(M, R);

        // discs (fallen first)
        const order = []; for (let i = 0; i < B.p.length; i++) order.push(i);
        order.sort((a, b) => (B.p[a].a - B.p[b].a));
        for (const i of order) {
          const a = A.p[i], b = B.p[i];
          const snap = Math.hypot(b.x - a.x, b.y - a.y) > 160;
          let x = snap ? b.x : lerp(a.x, b.x, t), y = snap ? b.y : lerp(a.y, b.y, t), face = b.g;
          if (i === me && b.a && cur.ph === 1) { // my disc leans into my input right away instead of waiting for the host
            const v = vec[me], k = Math.min(1, dt * 14), boost = now - dashAt < 220 ? 46 : 24, m = Math.hypot(v.x, v.y);
            leadX += (v.x * boost - leadX) * k; leadY += (v.y * boost - leadY) * k; x += leadX; y += leadY;
            if (m > 0.1) face = Math.atan2(v.y, v.x);
          }
          const fall = b.a ? 1 : Math.max(0, 1 - b.f * 1.1);
          if (b.d > 0) {
            // dash trail
            const sp = Math.hypot(b.u, b.v) || 1;
            for (let k = 1; k <= 4; k++) { c.globalAlpha = 0.18 / k; c.fillStyle = cols[i]; c.beginPath(); c.arc(x - b.u / sp * k * 14, y - b.v / sp * k * 14, DR * (1 - k * 0.1), 0, 6.283); c.fill(); }
            c.globalAlpha = 1;
          }
          drawDisc(i, x, y, fall, b.a ? 1 : Math.min(1, fall * 1.2), face, b.d > 0, nm(i), me === i, b.c <= 0);
        }
        // particles
        for (let i = parts.length - 1; i >= 0; i--) {
          const q = parts[i]; q.l -= dt * q.k; if (q.l <= 0) { parts.splice(i, 1); continue; }
          q.x += q.u * dt; q.y += q.v * dt; q.u *= 1 - 2 * dt; q.v *= 1 - 2 * dt;
          c.globalAlpha = q.l; c.fillStyle = q.col; c.beginPath(); c.arc(q.x, q.y, q.r, 0, 6.283); c.fill();
        }
        c.globalAlpha = 1;
        c.restore();

        // ---- HUD ----
        const fs = Math.max(13, Math.min(22, VW / 22));
        c.textBaseline = 'middle'; c.textAlign = 'center';
        const slot = Math.min(110, (VW - 20) / NP);
        const need = cur.need || 2;
        for (let i = 0; i < NP; i++) {
          const x = VW / 2 + (i - (NP - 1) / 2) * slot, y = topH * 0.42;
          c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.roundRect ? c.roundRect(x - slot * 0.46, y - fs * 1.2, slot * 0.92, fs * 3.1, 10) : c.rect(x - slot * 0.46, y - fs * 1.2, slot * 0.92, fs * 3.1); c.fill();
          c.fillStyle = cols[i]; c.fillRect(x - slot * 0.46 + 8, y - fs * 1.2 + 6, 4, fs * 3.1 - 12);
          c.font = '700 ' + fs * 0.62 + 'px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = 'rgba(255,255,255,0.82)';
          c.fillText(String(nm(i)).slice(0, 9), x + 4, y - fs * 0.35);
          for (let k = 0; k < need; k++) {
            c.fillStyle = k < cur.sc[i] ? cols[i] : 'rgba(255,255,255,0.16)';
            c.beginPath(); c.arc(x + 4 + (k - (need - 1) / 2) * fs * 0.9, y + fs * 0.72, fs * 0.28, 0, 6.283); c.fill();
          }
          if (!cur.p[i].a && cur.ph !== 0) { c.fillStyle = 'rgba(2,11,14,0.55)'; c.fillRect(x - slot * 0.46, y - fs * 1.2, slot * 0.92, fs * 3.1); }
        }
        c.font = '700 ' + fs * 0.62 + 'px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = 'rgba(255,255,255,0.55)';
        c.fillText('Round ' + (cur.rd + (cur.ov ? 0 : 1)) + ' · ' + arenaOf(cur).name + ' · first to ' + need, VW / 2, Math.max(topH * 0.9, topH * 0.42 + fs * 2.4));
        // joysticks and dash button
        for (const k in joy) {
          const q = joy[k];
          c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 3; c.fillStyle = 'rgba(255,255,255,0.07)';
          c.beginPath(); c.arc(q.ox, q.oy, JR, 0, 6.283); c.fill(); c.stroke();
          const m = Math.hypot(q.x - q.ox, q.y - q.oy) || 1, kk = Math.min(1, m / JR) * JR / m;
          c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.arc(q.ox + (q.x - q.ox) * kk, q.oy + (q.y - q.oy) * kk, 24, 0, 6.283); c.fill();
        }
        if (me >= 0 && cur.p[me]) {
          const d = dashRect(), P = cur.p[me], rdy = P.c <= 0;
          c.fillStyle = rdy ? cols[me] : 'rgba(255,255,255,0.1)'; c.globalAlpha = rdy ? 0.85 : 1;
          c.beginPath(); c.arc(d.x, d.y, d.r, 0, 6.283); c.fill(); c.globalAlpha = 1;
          if (!rdy) { c.strokeStyle = cols[me]; c.lineWidth = 5; c.beginPath(); c.arc(d.x, d.y, d.r - 3, -1.5708, -1.5708 + 6.283 * (1 - P.c / (cur.dcd || DASH_CD))); c.stroke(); }
          c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 2; c.beginPath(); c.arc(d.x, d.y, d.r, 0, 6.283); c.stroke();
          c.fillStyle = '#fff'; c.font = '800 ' + d.r * 0.34 + 'px ui-sans-serif,system-ui,sans-serif'; c.fillText('DASH', d.x, d.y);
          if (!touch && cur.ph <= 1) { c.fillStyle = 'rgba(255,255,255,0.85)'; c.font = '600 14px ui-sans-serif,system-ui,sans-serif'; c.fillText('WASD or arrows move. Space dashes.', VW / 2, VH - 16); }
          if (touch && Object.keys(joy).length === 0 && cur.ph <= 1) {
            c.fillStyle = 'rgba(255,255,255,0.8)'; c.font = '600 ' + fs * 0.9 + 'px ui-sans-serif,system-ui,sans-serif';
            c.fillText(matchMedia('(pointer: coarse)').matches ? 'Drag to move. DASH to shove.' : 'WASD or arrows move. Space dashes.', VW * 0.4, VH - 34);
          }
        }
        if (me < 0 && cur.ph === 0 && !matchMedia('(pointer: coarse)').matches) {
          c.font = '700 15px ui-sans-serif,system-ui,sans-serif';
          for (let i = 0; i < Math.min(NP, 4); i++) {
            const msg = String(nm(i)).slice(0, 10) + ':  ' + KEYNAME[i], y = VH - 22 - (Math.min(NP, 4) - 1 - i) * 30, w = c.measureText(msg).width + 28;
            c.fillStyle = 'rgba(10,14,20,0.86)'; c.fillRect(VW / 2 - w / 2, y - 13, w, 26); c.fillStyle = cols[i]; c.fillRect(VW / 2 - w / 2, y - 13, 5, 26); c.fillStyle = '#fff'; c.fillText(msg, VW / 2, y);
          }
        }
        if (cur.ph === 0) {
          const n = Math.ceil(cur.cd), fr = n - cur.cd, s = 1 + Math.max(0, 0.35 - fr) * 1.2;
          c.save(); c.translate(VW / 2, cy); c.scale(s, s);
          c.font = '900 ' + Math.min(VW, VH) * 0.3 + 'px ui-sans-serif,system-ui,sans-serif';
          c.fillStyle = 'rgba(255,255,255,0.92)'; c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 8; c.strokeText(String(n), 0, 0); c.fillText(String(n), 0, 0); c.restore();
        }
        if (bannerT > 0 && cur.ph === 2) {
          bannerT -= dt; c.globalAlpha = Math.min(1, bannerT * 2);
          c.font = '900 ' + fs * 1.5 + 'px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = '#fff'; c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 5; c.strokeText(banner, VW / 2, cy);
          c.fillText(banner, VW / 2, cy); c.globalAlpha = 1;
        }
      }
      raf = requestAnimationFrame(frame);

      return {
        destroy() {
          dead = true; cancelAnimationFrame(raf); clearInterval(flush);
          window.removeEventListener('keydown', onKd); window.removeEventListener('keyup', onKu); window.removeEventListener('blur', onBlur);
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
      const res = result(s), now = Date.now();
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
game.mount = matchReport(game.mount, s => game.result(s), {
  y: 'Rounds won', x: 'Match time', every: 1000,
  sample: s => s.sc.slice(),
  watch: (s, prev, h) => { if (prev) s.p.forEach((p, i) => { if (!p.a && prev.p[i].a) h.bump('fell', i, 1); }); },
  stats: (s, r) => [['Match time', r.time], ['Rounds played', s.sc.reduce((a, b) => a + b, 0)], [r.my('rounds won'), s.sc[r.who]], [r.my('falls'), r.of('fell', r.who)]]
});
})();
