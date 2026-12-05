/* Bump Arena: top-down sumo on a shrinking platform. */
(function () {
  'use strict';
  Arcade.css(`
.g-bump-arena{position:relative;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:#04161a;margin:0 auto}
.g-bump-arena canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
`);

  const R0 = 280, RMIN = 100, DR = 26, SHRINK_AT = 4, SHRINK = 3.4, ROUND_MAX = 80;
  const ACC = 1100, DAMP = 3.0, DASH_V = 680, DASH_CD = 1.4, DASH_T = 0.28, SUB = 3;
  const PAL = ['#ff5a6e', '#3ec6ff', '#ffc83d', '#7cf06a'];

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
    const n = S.p.length, off = (S.rd * 0.9) % 6.283;
    for (let i = 0; i < n; i++) {
      const a = off + i * 6.283185 / n, P = S.p[i];
      P.x = Math.cos(a) * 150; P.y = Math.sin(a) * 150; P.u = 0; P.v = 0; P.a = 1; P.f = 0; P.c = 0; P.d = 0; P.i = 0; P.j = 0;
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
    P.c = DASH_CD; P.d = DASH_T; ev(S, 2, P.x, P.y, 0, i);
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
    how: 'Steer your disc with the joystick, or WASD and the arrow keys. Tap or press Space to dash into rivals. The platform keeps shrinking. Last disc standing wins the round. First to the chosen number of rounds wins.',
    options: [
      { id: 'wins', label: 'Rounds to win', type: 'select', choices: [{ v: 1, label: '1 round' }, { v: 2, label: '2 rounds' }, { v: 3, label: '3 rounds' }, { v: 5, label: '5 rounds' }], default: 2 },
      { id: 'shrink', label: 'Platform shrink', type: 'select', choices: [{ v: 'off', label: 'Off' }, { v: 'slow', label: 'Slow' }, { v: 'normal', label: 'Normal' }, { v: 'fast', label: 'Fast' }], default: 'normal' }
    ],
    colors: ['#14b8a6', '#06282e'],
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
        need: wins, mr: wins * 3 + 1, sr: SHRINK * ({ off: 0, slow: 0.5, fast: 1.8 }[opts.shrink] ?? 1),
        ph: 0, cd: 3, rd: 0, t: 0, R: R0, rp: 0, rw: -1, ov: 0, w: -1, k: 0, en: 0, ev: [],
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
      S.R = Math.max(RMIN, R0 - Math.max(0, S.t - SHRINK_AT) * S.sr);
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
          if (P.a && Math.hypot(P.x, P.y) > S.R) { P.a = 0; P.f = 0; P.i = 0; P.j = 0; ev(S, 3, P.x, P.y, 0, i); }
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
      const edge = S.R - dc;
      const jit = (hr(Math.floor(S.k / 12)) - 0.5) * lv.jit;
      const slip = hr(Math.floor(S.k / 15) + 500) < lv.mis; // a mistake: wanders off for about half a second
      if (!slip && edge < (55 + Math.hypot(P.u, P.v) * 0.18) * lv.edge) {
        ox = -P.x / dc; oy = -P.y / dc;
      } else {
        const od = Math.hypot(O.x, O.y) || 1;
        let tx = O.x + O.u * lv.lead - (O.x / od) * 30, ty = O.y + O.v * lv.lead - (O.y / od) * 30;
        if (slip) { tx = P.x + Math.cos(jit * 9) * 100; ty = P.y + Math.sin(jit * 9) * 100; }
        if (O.d > 0 && bestD < 130) { const px = -(O.y - P.y), py = O.x - P.x, pm = Math.hypot(px, py) || 1; tx = P.x + px / pm * 80; ty = P.y + py / pm * 80; }
        let dx = tx - P.x, dy = ty - P.y; const dm = Math.hypot(dx, dy) || 1;
        dx /= dm; dy /= dm;
        const c = Math.cos(jit), s = Math.sin(jit);
        ox = dx * c - dy * s; oy = dx * s + dy * c;
        const facing = Math.cos(P.g) * (O.x - P.x) / (bestD || 1) + Math.sin(P.g) * (O.y - P.y) / (bestD || 1);
        const od2 = Math.hypot(O.x, O.y);
        if (P.c <= 0 && bestD < 120 && facing > 0.8 && edge > 70 && hr(S.k) < lv.dash && od2 > dc * 0.5) dash = 1;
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
        dpr = Math.min(1.5, window.devicePixelRatio || 1);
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
          else if (t === 2) { ctx.sfx('whoosh'); const P = s.p[e[5]]; if (P) burst(P.x, P.y, cols[e[5]], 8, 140, 0.35); }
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
        if (dash || Math.abs(x - sent[p].x) > 0.04 || Math.abs(y - sent[p].y) > 0.04 || ((x === 0 && y === 0) && (sent[p].x !== 0 || sent[p].y !== 0))) {
          sent[p].x = x; sent[p].y = y;
          const a = { k: 'in', p, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 };
          if (dash) a.d = 1;
          ctx.send(a);
        }
      }
      let dirty = {};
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
        { KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 'd', Space: 'x' },
        { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', Enter: 'x', NumpadEnter: 'x' },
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
          if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { handled = true; if (down && !e.repeat) out(me, 1); }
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
        const bgg = g.createRadialGradient(VW / 2, VH * 0.45, 20, VW / 2, VH * 0.45, Math.max(VW, VH) * 0.8);
        bgg.addColorStop(0, '#08262c'); bgg.addColorStop(1, '#020b0e'); g.fillStyle = bgg; g.fillRect(0, 0, VW, VH);
        g.strokeStyle = 'rgba(60,220,200,0.05)'; g.lineWidth = 1.5;
        for (let r = R0 + 30; r < R0 + 330; r += 60) { g.beginPath(); g.arc(cx, cy, r * sc, 0, 6.283); g.stroke(); }
        const box = (R0 + 40) * 2;
        const plat = (rim, glow) => sprite(box, box, k, (g) => {
          const R = R0;
          g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.arc(6, 14, R + 4, 0, 6.283); g.fill();
          const side = g.createLinearGradient(0, R * 0.5, 0, R + 18); side.addColorStop(0, '#0c5a5f'); side.addColorStop(1, '#042a30');
          g.fillStyle = side; g.beginPath(); g.arc(0, 12, R, 0, 6.283); g.fill();
          const pg = g.createRadialGradient(-R * 0.3, -R * 0.35, R * 0.1, 0, 0, R * 1.05);
          pg.addColorStop(0, '#34d9c7'); pg.addColorStop(0.55, '#14908a'); pg.addColorStop(1, '#0b5560');
          g.fillStyle = pg; g.beginPath(); g.arc(0, 0, R, 0, 6.283); g.fill();
          g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 2.5;
          for (let r = 60; r < R - 10; r += 60) { g.beginPath(); g.arc(0, 0, r, 0, 6.283); g.stroke(); }
          g.globalAlpha = 0.5; g.beginPath(); g.moveTo(-R, 0); g.lineTo(R, 0); g.moveTo(0, -R); g.lineTo(0, R); g.stroke(); g.globalAlpha = 1;
          g.strokeStyle = glow; g.lineWidth = 16; g.beginPath(); g.arc(0, 0, R, 0, 6.283); g.stroke();
          g.strokeStyle = rim; g.lineWidth = 6; g.stroke();
        });
        art = {
          bg, box, calm: plat('rgba(120,255,238,0.95)', 'rgba(45,252,224,0.18)'), hot: plat('rgba(255,122,110,0.95)', 'rgba(255,107,94,0.2)'),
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

      let raf = 0, dead = false, lastT = performance.now();
      function frame(now) {
        if (dead) return; raf = requestAnimationFrame(frame);
        const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        const f = sm.at(now);
        if (!cur || !f) { c.fillStyle = '#04161a'; c.fillRect(0, 0, VW, VH); return; }
        const A = f.a, B = f.b, t = f.t, port = portrait();
        const topH = Math.max(56, VH * 0.09), botH = port ? VH * 0.24 : 24;
        const availH = VH - topH - botH, avail = Math.min(VW - 10, availH);
        const sc = avail / ((R0 + 34) * 2);
        const cx = VW / 2, cy = topH + availH / 2;
        if (!art) makeArt(sc, cx, cy);
        c.drawImage(art.bg, 0, 0, VW, VH);
        const R = A.rd === B.rd ? Math.max(RMIN, lerp(A.R, B.R, t)) : B.R;
        shake = Math.max(0, shake - dt * 28);
        c.save();
        c.translate(cx + (Math.random() - 0.5) * shake, cy + (Math.random() - 0.5) * shake); c.scale(sc, sc);
        const shrinking = R < R0 - 0.5 && cur.ph === 1, ps = art.box * R / R0;
        c.drawImage(shrinking ? art.hot : art.calm, -ps / 2, -ps / 2, ps, ps);

        // discs (fallen first)
        const order = []; for (let i = 0; i < B.p.length; i++) order.push(i);
        order.sort((a, b) => (B.p[a].a - B.p[b].a));
        for (const i of order) {
          const a = A.p[i], b = B.p[i];
          const snap = Math.hypot(b.x - a.x, b.y - a.y) > 160;
          const x = snap ? b.x : lerp(a.x, b.x, t), y = snap ? b.y : lerp(a.y, b.y, t);
          const fall = b.a ? 1 : Math.max(0, 1 - b.f * 1.1);
          if (b.d > 0) {
            // dash trail
            const sp = Math.hypot(b.u, b.v) || 1;
            for (let k = 1; k <= 4; k++) { c.globalAlpha = 0.18 / k; c.fillStyle = cols[i]; c.beginPath(); c.arc(x - b.u / sp * k * 14, y - b.v / sp * k * 14, DR * (1 - k * 0.1), 0, 6.283); c.fill(); }
            c.globalAlpha = 1;
          }
          drawDisc(i, x, y, fall, b.a ? 1 : Math.min(1, fall * 1.2), b.g, b.d > 0, nm(i), me === i, b.c <= 0);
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
        c.fillText('Round ' + (cur.rd + (cur.ov ? 0 : 1)) + ', first to ' + need, VW / 2, Math.max(topH * 0.9, topH * 0.42 + fs * 2.4));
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
          if (!rdy) { c.strokeStyle = cols[me]; c.lineWidth = 5; c.beginPath(); c.arc(d.x, d.y, d.r - 3, -1.5708, -1.5708 + 6.283 * (1 - P.c / DASH_CD)); c.stroke(); }
          c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 2; c.beginPath(); c.arc(d.x, d.y, d.r, 0, 6.283); c.stroke();
          c.fillStyle = '#fff'; c.font = '800 ' + d.r * 0.34 + 'px ui-sans-serif,system-ui,sans-serif'; c.fillText('DASH', d.x, d.y);
          if (touch && Object.keys(joy).length === 0 && cur.ph <= 1) {
            c.fillStyle = 'rgba(255,255,255,0.35)'; c.font = '600 ' + fs * 0.7 + 'px ui-sans-serif,system-ui,sans-serif';
            c.fillText('Drag to move. Tap to dash.', VW * 0.4, VH - 34);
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
          window.removeEventListener('keydown', onKd); window.removeEventListener('keyup', onKu);
          if (root.parentNode) root.parentNode.removeChild(root);
        }
      };
    }
  };
  Arcade.register(game);
})();
