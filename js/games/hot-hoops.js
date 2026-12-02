/* Hot Hoops: two wobbly athletes, one button each, a basket on each side. */
(function () {
  'use strict';
  Arcade.css(`
.g-hot-hoops{position:relative;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:#120c45;margin:0 auto}
.g-hot-hoops canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
`);

  // ---- world constants (host and client share these) ----
  const W = 800, H = 450, FL = 392, BR = 14, BG = 1500, PG = 1650, PY0 = FL - 42;
  const RIM_Y = 235, BX = 14, TIP = 128, CEIL = 8;
  const WIN = 7, TIME = 60, OT = 30, SUB = 4;

  function rnd(S) { S.r = (Math.imul(S.r, 1664525) + 1013904223) >>> 0; return S.r / 4294967296; }
  function ev(S, type, x, y, m, p) {
    S.en++;
    S.ev.push([S.en, type, Math.round(x), Math.round(y), Math.round(m || 0), p == null ? -1 : p]);
    if (S.ev.length > 3) S.ev.shift();
  }

  // hand position of athlete P facing f (+1 right, -1 left)
  function handAt(P, f) {
    const sa = Math.sin(P.a), ca = Math.cos(P.a);
    const sx = P.x + 30 * sa, sy = P.y - 30 * ca;
    const e = P.s * P.s * (3 - 2 * P.s);
    const phi = 1.85 + (-1.45 - 1.85) * e;
    return { x: sx + 34 * f * Math.cos(phi), y: sy + 34 * Math.sin(phi), sx, sy };
  }

  function resetPlay(S) {
    for (let i = 0; i < 2; i++) {
      const P = S.p[i];
      P.x = i ? 630 : 170; P.y = PY0; P.u = 0; P.v = 0; P.a = 0; P.w = 0; P.s = 0; P.c = 0;
    }
    const B = S.b;
    B.x = W / 2; B.y = 120; B.u = (rnd(S) - 0.5) * 120; B.v = 0;
  }

  function circ(B, cx, cy, cr, cu, cv, e) {
    const dx = B.x - cx, dy = B.y - cy, R = BR + cr, d2 = dx * dx + dy * dy;
    if (d2 >= R * R) return 0;
    const d = Math.sqrt(d2) || 0.001, nx = dx / d, ny = dy / d;
    B.x = cx + nx * R; B.y = cy + ny * R;
    const vn = (B.u - cu) * nx + (B.v - cv) * ny;
    if (vn < 0) { B.u -= (1 + e) * vn * nx; B.v -= (1 + e) * vn * ny; return -vn; }
    return 0;
  }
  function segc(B, ax, ay, bx, by, r, e) {
    const abx = bx - ax, aby = by - ay, l2 = abx * abx + aby * aby || 1;
    let t = ((B.x - ax) * abx + (B.y - ay) * aby) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    return circ(B, ax + abx * t, ay + aby * t, r, 0, 0, e);
  }

  function stepP(S, i, h) {
    const P = S.p[i], f = i ? -1 : 1, h0 = handAt(P, f);
    P.q += 2.6 * h;
    if (P.h) P.s = Math.min(1, P.s + h / 0.17); else P.s = Math.max(0, P.s - h / 0.4);
    const was = P.y >= PY0 - 0.01 && P.v >= 0;
    if (P.c > 0) P.c -= h;
    if (was && P.h && P.c <= 0) {
      const fac = 0.7 * Math.sin(P.q) + 0.45;
      P.v = -700; P.u = P.u * 0.3 + f * 250 * fac; P.w += f * (1 + fac * 2.5); P.c = 0.06;
      ev(S, 1, P.x, P.y, 0, i);
    }
    P.v += PG * h; P.y += P.v * h; P.x += P.u * h;
    if (P.y >= PY0) {
      if (!was && P.v > 250) { P.w += -P.a * 2; ev(S, 6, P.x, FL, P.v, i); }
      P.y = PY0; P.v = 0;
      P.u *= Math.exp(-9 * h);
    }
    if (P.x < 28) { P.x = 28; P.u = Math.max(0, P.u); }
    if (P.x > W - 28) { P.x = W - 28; P.u = Math.min(0, P.u); }
    P.w += (-70 * P.a - 6 * P.w) * h; P.a += P.w * h;
    if (P.a > 0.9) { P.a = 0.9; P.w = 0; } else if (P.a < -0.9) { P.a = -0.9; P.w = 0; }
    const h1 = handAt(P, f);
    P.hu = (h1.x - h0.x) / h; P.hv = (h1.y - h0.y) / h; P.hx = h1.x; P.hy = h1.y;
  }

  function stepB(S, h) {
    const B = S.b, py = B.y;
    B.v += BG * h; B.x += B.u * h; B.y += B.v * h; if (B.lc > 0) B.lc -= h;
    B.u *= 1 - 0.05 * h;
    if (B.y > FL - BR) {
      B.y = FL - BR;
      if (B.v > 0) { const m = B.v; B.v = -B.v * 0.78; if (m > 260) ev(S, 2, B.x, FL, m); }
      if (Math.abs(B.v) < 40) B.v = 0;
      B.u *= Math.exp(-0.9 * h);
    }
    if (B.y < CEIL + BR) { B.y = CEIL + BR; if (B.v < 0) B.v = -B.v * 0.6; }
    if (B.x < BR) { B.x = BR; if (B.u < 0) B.u = -B.u * 0.7; }
    if (B.x > W - BR) { B.x = W - BR; if (B.u > 0) B.u = -B.u * 0.7; }
    // hoops: side 0 left, side 1 right (mirrored)
    for (let side = 0; side < 2; side++) {
      if (side) { B.x = W - B.x; B.u = -B.u; }
      let m = segc(B, BX, RIM_Y - 96, BX, RIM_Y, 3, 0.6);
      m = Math.max(m, circ(B, TIP, RIM_Y, 4, 0, 0, 0.55));
      if (m > 200) ev(S, 4, side ? W - TIP : TIP, RIM_Y, m);
      const scored = !S.go && py < RIM_Y && B.y >= RIM_Y && B.v > 0 && B.x > BX + 2 && B.x < TIP - 2;
      if (side) { B.x = W - B.x; B.u = -B.u; }
      if (scored) {
        const sc = side ? 0 : 1;
        S.s[sc]++; S.go = 1.6; ev(S, 5, side ? W - 58 : 58, RIM_Y, 0, sc);
        if (S.s[sc] >= WIN || S.ot) { S.ov = 1; S.w = sc; }
      }
    }
    for (let i = 0; i < 2; i++) {
      const P = S.p[i], sa = Math.sin(P.a), ca = Math.cos(P.a);
      let m = circ(B, P.x, P.y, 22, P.u, P.v, 0.75);
      m = Math.max(m, circ(B, P.x + 47 * sa, P.y - 47 * ca, 13, P.u, P.v, 0.8));
      const mh = circ(B, P.hx, P.hy, 9, P.hu, P.hv, 1.05);
      const mm = Math.max(m, mh);
      if (mm > 120) {
        ev(S, 3, B.x, B.y, mm, i);
        if (P.h && B.lc <= 0) { B.lc = 0.3; B.v = Math.min(B.v, -700 - mm * 0.4); B.u += (i ? -1 : 1) * 420; }
      }
    }
    const sp = Math.hypot(B.u, B.v);
    if (sp > 1300) { B.u *= 1300 / sp; B.v *= 1300 / sp; }
  }

  const clone2 = (o) => { const c = {}; for (const k in o) c[k] = typeof o[k] === 'number' ? Math.round(o[k] * 100) / 100 : o[k]; return c; };

  const game = {
    id: 'hot-hoops',
    title: 'Hot Hoops',
    tagline: 'Wobbly athletes. One button. Score.',
    how: 'Tap to hop and swing your arm. Hold to keep hopping with your arm raised. Hit the ball into the far basket. First to 7, or the lead after 60 seconds, wins. A tie goes to sudden death.',
    colors: ['#ff7a1a', '#1b1464'],
    kind: 'realtime',
    players: { min: 2, max: 2 },
    modes: ['ai', 'local', 'party'],

    cover() {
      return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
<defs>
<linearGradient id="hb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2bb0"/><stop offset="0.6" stop-color="#1b1464"/><stop offset="1" stop-color="#0b0733"/></linearGradient>
<radialGradient id="hg" cx="0.5" cy="0.4" r="0.6"><stop offset="0" stop-color="#7a5cff" stop-opacity="0.55"/><stop offset="1" stop-color="#7a5cff" stop-opacity="0"/></radialGradient>
<radialGradient id="hba" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffb35c"/><stop offset="0.45" stop-color="#ff7a1a"/><stop offset="1" stop-color="#b8420a"/></radialGradient>
<linearGradient id="hfl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c2641f"/><stop offset="1" stop-color="#4a1f0c"/></linearGradient>
<linearGradient id="hbd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.85"/><stop offset="1" stop-color="#b9b3ff" stop-opacity="0.45"/></linearGradient>
<filter id="hsh" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="8"/></filter>
</defs>
<rect width="512" height="512" fill="url(#hb)"/>
<rect width="512" height="512" fill="url(#hg)"/>
<path d="M120 0 L200 512 L150 512 L60 0Z" fill="#9b8cff" opacity="0.07"/>
<path d="M420 0 L330 512 L380 512 L470 0Z" fill="#9b8cff" opacity="0.07"/>
<path d="M0 410 Q256 372 512 410 L512 512 L0 512Z" fill="url(#hfl)"/>
<path d="M0 410 Q256 372 512 410" fill="none" stroke="#ffd2a0" stroke-opacity="0.55" stroke-width="3"/>
<path d="M60 470 Q256 430 452 470" fill="none" stroke="#ffd2a0" stroke-opacity="0.18" stroke-width="3"/>
<g transform="translate(290 70)">
<rect x="0" y="0" width="190" height="130" rx="14" fill="url(#hbd)" stroke="#ffffff" stroke-opacity="0.8" stroke-width="5"/>
<rect x="56" y="48" width="78" height="62" rx="6" fill="none" stroke="#ff7a1a" stroke-width="6"/>
<path d="M44 128 L146 128" stroke="#ff5a14" stroke-width="12" stroke-linecap="round"/>
<g stroke="#ffffff" stroke-opacity="0.75" stroke-width="3" fill="none">
<path d="M50 132 L70 200 M70 132 L82 200 M90 132 L95 200 M110 132 L108 200 M130 132 L121 200 M146 132 L134 200"/>
<path d="M56 152 Q95 166 140 152 M62 176 Q95 188 134 176"/>
</g>
</g>
<ellipse cx="190" cy="448" rx="92" ry="16" fill="#000" opacity="0.4" filter="url(#hsh)"/>
<g transform="translate(190 300)">
<circle r="112" fill="url(#hba)"/>
<g fill="none" stroke="#5a1d04" stroke-width="7" stroke-linecap="round" opacity="0.85">
<path d="M-112 0 H112"/><path d="M0 -112 V112"/>
<path d="M-80 -78 Q-34 0 -80 78"/><path d="M80 -78 Q34 0 80 78"/>
</g>
<ellipse cx="-38" cy="-50" rx="46" ry="26" fill="#fff" opacity="0.28" transform="rotate(-35 -38 -50)"/>
<circle r="112" fill="none" stroke="#ffd29b" stroke-opacity="0.35" stroke-width="3"/>
</g>
<g fill="#ffc78a" opacity="0.9"><circle cx="120" cy="150" r="4"/><circle cx="400" cy="330" r="3"/><circle cx="84" cy="210" r="3"/><circle cx="440" cy="260" r="4"/></g>
</svg>`;
    },

    init(players, opts) {
      const S = {
        cd: 3, t: TIME, ot: 0, ov: 0, w: -1, go: 0, k: 0, en: 0, ev: [],
        r: ((opts && opts.seed) >>> 0) || (((Math.random() * 4294967295) >>> 0) || 1),
        s: [0, 0], p: [], b: { x: W / 2, y: 120, u: 0, v: 0, lc: 0 }
      };
      for (let i = 0; i < 2; i++) S.p.push({ x: i ? 630 : 170, y: PY0, u: 0, v: 0, a: 0, w: 0, s: 0, h: 0, c: 0, q: i * 2, hx: 0, hy: 0, hu: 0, hv: 0 });
      resetPlay(S);
      for (let i = 0; i < 2; i++) { const hp = handAt(S.p[i], i ? -1 : 1); S.p[i].hx = hp.x; S.p[i].hy = hp.y; }
      return S;
    },

    action(S, p, a) {
      if (!a || a.k !== 'in') return null;
      const i = (a.p === 0 || a.p === 1) ? a.p : p;
      if (i !== 0 && i !== 1) return null;
      S.p[i].h = a.v ? 1 : 0;
      return S;
    },

    tick(S, dt) {
      if (S.ov) return;
      dt = Math.min(Math.max(dt, 0), 0.1); S.k++;
      if (S.cd > 0) { S.cd = Math.max(0, S.cd - dt); return; }
      S.t -= dt;
      if (S.t <= 0) {
        if (S.s[0] !== S.s[1]) { S.ov = 1; S.w = S.s[0] > S.s[1] ? 0 : 1; }
        else if (!S.ot) { S.ot = 1; S.t = OT; }
        else { S.ov = 1; S.w = -1; }
        if (S.ov) return;
      }
      if (S.go > 0) { S.go -= dt; if (S.go <= 0) { S.go = 0; resetPlay(S); } }
      const h = dt / SUB;
      for (let j = 0; j < SUB; j++) {
        stepP(S, 0, h); stepP(S, 1, h);
        const A = S.p[0], B = S.p[1], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy);
        if (d < 44 && d > 0.01) {
          const o = (44 - d) / 2, nx = dx / d;
          A.x -= nx * o; B.x += nx * o;
          const rv = A.u - B.u; if (rv * nx > 0) { A.u -= rv * 0.6; B.u += rv * 0.6; }
        }
        stepB(S, h);
        if (S.ov) break;
      }
    },

    ai(S, p) {
      if (S.cd > 0 || S.ov) return null;
      const P = S.p[p], B = S.b, f = p ? -1 : 1, d = (B.x - P.x) * f;
      const hr = (a) => { const x = Math.sin(a * 127.1 + p * 311.7) * 43758.5453; return x - Math.floor(x); };
      const seg = Math.floor(S.k / 6), r = hr(seg);
      const fac = 0.7 * Math.sin(P.q) + 0.45;
      let want = 0;
      if (d < -45) want = fac < 0.05 ? 1 : 0;
      else want = r < 0.2 ? 0 : 1;
      return want !== P.h ? { k: 'in', p, v: want } : null;
    },

    redact(S) {
      const c = Object.assign({}, S);
      c.p = S.p.map((P) => { const q = clone2(P); delete q.hx; delete q.hy; delete q.hu; delete q.hv; q.x = Math.round(P.x * 10) / 10; q.y = Math.round(P.y * 10) / 10; q.u = Math.round(P.u); q.v = Math.round(P.v); return q; });
      c.b = { x: Math.round(S.b.x * 10) / 10, y: Math.round(S.b.y * 10) / 10, u: Math.round(S.b.u), v: Math.round(S.b.v), lc: 0 };
      c.cd = Math.round(S.cd * 100) / 100; c.t = Math.round(S.t * 10) / 10; c.go = Math.round(S.go * 100) / 100;
      return c;
    },

    result(S) {
      if (!S.ov) return null;
      const t = S.s[0] + ' - ' + S.s[1] + (S.ot ? ' (overtime)' : '');
      if (S.w < 0) return { winner: null, draw: true, text: 'Draw ' + t, scores: S.s.slice() };
      return { winner: S.w, draw: false, text: t, scores: S.s.slice() };
    },

    mount(el, ctx) {
      const D = document;
      const root = D.createElement('div'); root.className = 'g-hot-hoops';
      const cv = D.createElement('canvas'); root.appendChild(cv); el.appendChild(root);
      const c = cv.getContext('2d');
      let VW = 300, VH = 300, dpr = 1;
      function fit() {
        const sz = ctx.size || { w: el.clientWidth, h: el.clientHeight };
        VW = Math.max(120, sz.w | 0); VH = Math.max(120, sz.h | 0);
        dpr = Math.min(2, window.devicePixelRatio || 1);
        root.style.width = VW + 'px'; root.style.height = VH + 'px';
        cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
      }
      fit(); if (ctx.onResize) ctx.onResize(fit);

      const cols = [0, 1].map((i) => (ctx.players && ctx.players[i] && ctx.players[i].color) || (i ? '#22d3ee' : '#f43f5e'));
      const nm = (i) => (ctx.name ? ctx.name(i) : 'Player ' + (i + 1));
      let cur = null, prv = null, tc = 0, tp = 0, iv = 33, lastEv = -1, lastCd = 9;
      let camX = 0, ballRot = 0, shake = 0, netSway = [0, 0], flash = 0, flashTxt = '';
      const parts = [];
      const me = ctx.me;

      function burst(x, y, col, n, spd) {
        for (let i = 0; i < n; i++) {
          const a = Math.random() * 6.283, s = (0.3 + Math.random()) * spd;
          parts.push({ x, y, u: Math.cos(a) * s, v: Math.sin(a) * s - spd * 0.4, l: 1, col, r: 2 + Math.random() * 3 });
        }
      }
      function onEvents(s) {
        if (lastEv < 0) { lastEv = s.en; return; }
        for (const e of s.ev) {
          if (e[0] <= lastEv) continue;
          lastEv = e[0];
          const t = e[1], p = e[5], mine = me < 0 || p === me;
          if (t === 1) { if (mine) ctx.sfx('tap'); }
          else if (t === 2) { if (e[4] > 380) ctx.sfx('tick'); }
          else if (t === 3) { ctx.sfx(e[4] > 450 ? 'whoosh' : 'pop'); if (e[4] > 450) shake = Math.min(6, shake + 3); }
          else if (t === 4) { ctx.sfx('place'); }
          else if (t === 5) {
            ctx.sfx(me < 0 || p === me ? 'good' : 'bad'); shake = 8;
            netSway[e[2] < W / 2 ? 0 : 1] = 1; flash = 1.4; flashTxt = nm(p) + ' scores';
            burst(e[2], e[3], p ? cols[1] : cols[0], 40, 320);
          }
        }
      }
      ctx.onState((s) => {
        prv = cur; cur = s; tp = tc; tc = performance.now();
        if (prv) iv = Math.min(100, Math.max(20, iv * 0.8 + (tc - tp) * 0.2));
        onEvents(s);
        const cc = Math.ceil(s.cd);
        if (s.cd > 0 && cc !== lastCd) ctx.sfx('tick');
        lastCd = s.cd > 0 ? cc : 0;
      });

      // ---- input ----
      const keys = [0, 0], ptr = [0, 0], sent = [0, 0], ids = {};
      function push(p) {
        const v = (keys[p] || ptr[p] > 0) ? 1 : 0;
        if (v !== sent[p]) { sent[p] = v; ctx.send({ k: 'in', p, v }); }
      }
      function zone(x) { return me >= 0 ? me : (x < VW / 2 ? 0 : 1); }
      function pd(e) { e.preventDefault(); const p = zone(e.clientX - root.getBoundingClientRect().left); ids[e.pointerId] = p; ptr[p]++; try { root.setPointerCapture(e.pointerId); } catch (x) { } push(p); }
      function pu(e) { const p = ids[e.pointerId]; if (p == null) return; delete ids[e.pointerId]; ptr[p] = Math.max(0, ptr[p] - 1); push(p); }
      root.addEventListener('pointerdown', pd);
      root.addEventListener('pointerup', pu);
      root.addEventListener('pointercancel', pu);
      root.addEventListener('contextmenu', (e) => e.preventDefault());
      const K0 = { Space: 1, KeyW: 1 }, K1 = { ArrowUp: 1, Enter: 1, NumpadEnter: 1 };
      function kd(e, down) {
        const c0 = K0[e.code], c1 = K1[e.code];
        if (!c0 && !c1) return;
        e.preventDefault(); if (e.repeat) return;
        const p = me >= 0 ? me : (c0 ? 0 : 1);
        keys[p] = down ? 1 : 0; push(p);
      }
      const onKd = (e) => kd(e, true), onKu = (e) => kd(e, false);
      window.addEventListener('keydown', onKd); window.addEventListener('keyup', onKu);

      // ---- drawing helpers ----
      function ik(ax, ay, bx, by, l1, l2, dir) {
        let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy); const m = l1 + l2 - 0.01;
        if (d > m) { dx *= m / d; dy *= m / d; d = m; }
        if (d < 1e-3) d = 1e-3;
        const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
        const ux = dx / d, uy = dy / d;
        return { x: ax + ux * a - uy * hh * dir, y: ay + uy * a + ux * hh * dir, ex: ax + dx, ey: ay + dy };
      }
      function limb(a, k, e, w, col) {
        c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(k.x, k.y); c.lineTo(e.x, e.y); c.stroke();
      }
      function shade(hex, k) {
        const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
        const f = (v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))));
        return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
      }
      function athlete(P, f, col, isMe) {
        const sa = Math.sin(P.a), ca = Math.cos(P.a);
        const hip = { x: P.x, y: P.y + 4 }, h = handAt(P, f);
        const grounded = P.y >= PY0 - 1;
        const dark = shade(col, -0.35), lite = shade(col, 0.25), skin = '#d8b08a';
        // shadow
        const air = Math.max(0, (PY0 - P.y) / 160);
        c.fillStyle = 'rgba(0,0,0,' + (0.32 - air * 0.15) + ')';
        c.beginPath(); c.ellipse(P.x, FL + 3, 26 - air * 8, 6 - air * 2, 0, 0, 6.283); c.fill();
        // legs
        for (let l = -1; l <= 1; l += 2) {
          const hp = { x: hip.x + l * 5, y: hip.y };
          const tx = grounded ? P.x + l * 12 - f * 2 : P.x + l * 8 + f * (l > 0 ? 8 : -6) - P.u * 0.02;
          const ty = grounded ? FL : P.y + 34 + (l > 0 ? 6 : -2);
          const k = ik(hp.x, hp.y, tx, ty, 24, 24, -f * (grounded ? 1 : l));
          limb(hp, k, { x: k.ex, y: k.ey }, 9, l > 0 ? dark : shade(col, -0.2));
          c.fillStyle = '#f4f4f8'; c.beginPath(); c.ellipse(k.ex + f * 4, k.ey - 1, 8, 4.5, 0, 0, 6.283); c.fill();
        }
        // back arm
        const sh = { x: h.sx, y: h.sy };
        const bph = 1.55 - 0.8 * P.s;
        const bh = { x: sh.x + 30 * f * Math.cos(bph) * -1, y: sh.y + 30 * Math.sin(bph) };
        const bk = ik(sh.x, sh.y, bh.x, bh.y, 17, 17, f);
        limb(sh, bk, { x: bk.ex, y: bk.ey }, 7, dark);
        // torso
        c.strokeStyle = col; c.lineWidth = 27; c.lineCap = 'round';
        c.beginPath(); c.moveTo(hip.x, hip.y - 2); c.lineTo(sh.x, sh.y + 2); c.stroke();
        c.strokeStyle = lite; c.lineWidth = 6;
        c.beginPath(); c.moveTo(hip.x + f * 5, hip.y - 4); c.lineTo(sh.x + f * 5, sh.y + 2); c.stroke();
        c.strokeStyle = dark; c.lineWidth = 27;
        c.beginPath(); c.moveTo(hip.x, hip.y + 2); c.lineTo(hip.x - (sh.x - hip.x) * 0.1, hip.y - 6); c.stroke();
        // head
        const hd = { x: P.x + 47 * sa, y: P.y - 47 * ca };
        c.fillStyle = skin; c.beginPath(); c.arc(hd.x, hd.y, 12.5, 0, 6.283); c.fill();
        c.strokeStyle = lite; c.lineWidth = 5; c.lineCap = 'butt';
        c.beginPath(); c.arc(hd.x, hd.y - 1, 12.5, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.arc(hd.x - 4 * f, hd.y - 4, 4, 0, 6.283); c.fill();
        // front arm
        const fk = ik(sh.x, sh.y, h.x, h.y, 18, 18, -f);
        limb(sh, fk, { x: fk.ex, y: fk.ey }, 8, col);
        c.fillStyle = skin; c.beginPath(); c.arc(h.x, h.y, 6.5, 0, 6.283); c.fill();
        if (isMe) {
          c.fillStyle = col; c.beginPath(); c.moveTo(hd.x, hd.y - 36); c.lineTo(hd.x - 7, hd.y - 48); c.lineTo(hd.x + 7, hd.y - 48); c.closePath(); c.fill();
        }
      }
      function hoop(side, sway) {
        c.save();
        if (side) { c.translate(W, 0); c.scale(-1, 1); }
        // pole arm and board
        const g = c.createLinearGradient(BX - 6, 0, BX + 10, 0);
        g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(190,185,255,0.55)');
        c.fillStyle = g; c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 2;
        c.beginPath(); c.roundRect ? c.roundRect(BX - 7, RIM_Y - 100, 9, 108, 3) : c.rect(BX - 7, RIM_Y - 100, 9, 108); c.fill(); c.stroke();
        c.strokeStyle = '#ff7a1a'; c.lineWidth = 2.5; c.strokeRect(BX - 5, RIM_Y - 46, 5, 38);
        // net
        const sw = Math.sin(sway * 14) * sway * 6;
        c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1.4;
        c.beginPath();
        for (let i = 0; i <= 5; i++) {
          const t = i / 5, x0 = BX + 2 + t * (TIP - BX - 4), x1 = BX + 14 + t * (TIP - BX - 32) + sw;
          c.moveTo(x0, RIM_Y + 2); c.lineTo(x1, RIM_Y + 46);
        }
        for (let j = 1; j <= 3; j++) {
          const y = RIM_Y + 2 + j * 14, a0 = BX + 2 + j * 3, a1 = TIP - 2 - j * 6;
          c.moveTo(a0 + sw * j / 3, y); c.lineTo(a1 + sw * j / 3, y);
        }
        c.stroke();
        // rim
        c.strokeStyle = '#ff5a14'; c.lineWidth = 6; c.lineCap = 'round';
        c.beginPath(); c.moveTo(BX + 2, RIM_Y); c.lineTo(TIP, RIM_Y); c.stroke();
        c.strokeStyle = 'rgba(255,200,150,0.7)'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(BX + 4, RIM_Y - 1.5); c.lineTo(TIP - 2, RIM_Y - 1.5); c.stroke();
        c.restore();
      }
      function ball(x, y) {
        c.fillStyle = 'rgba(0,0,0,' + Math.max(0.08, 0.3 - (FL - y) / 900) + ')';
        const sc = Math.max(0.5, 1 - (FL - y) / 500);
        c.beginPath(); c.ellipse(x, FL + 3, 15 * sc, 4 * sc, 0, 0, 6.283); c.fill();
        c.save(); c.translate(x, y);
        const g = c.createRadialGradient(-5, -6, 2, 0, 0, BR + 2);
        g.addColorStop(0, '#ffb35c'); g.addColorStop(0.5, '#ff7a1a'); g.addColorStop(1, '#a93a08');
        c.fillStyle = g; c.beginPath(); c.arc(0, 0, BR, 0, 6.283); c.fill();
        c.rotate(ballRot); c.strokeStyle = 'rgba(70,20,2,0.85)'; c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(-BR, 0); c.lineTo(BR, 0); c.moveTo(0, -BR); c.lineTo(0, BR);
        c.moveTo(-9, -10); c.quadraticCurveTo(-3, 0, -9, 10); c.moveTo(9, -10); c.quadraticCurveTo(3, 0, 9, 10); c.stroke();
        c.rotate(-ballRot);
        c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(-4.5, -5.5, 4.5, 2.6, -0.7, 0, 6.283); c.fill();
        c.restore();
      }

      function lerp(a, b, t) { return a + (b - a) * t; }
      function lp(a, b, t, snap) { return Math.abs(b - a) > snap ? b : a + (b - a) * t; }

      let raf = 0, lastT = performance.now(), dead = false;
      function frame(now) {
        if (dead) return;
        raf = requestAnimationFrame(frame);
        const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        // background
        const bg = c.createLinearGradient(0, 0, 0, VH);
        bg.addColorStop(0, '#2a1d86'); bg.addColorStop(0.55, '#150f55'); bg.addColorStop(1, '#0a0630');
        c.fillStyle = bg; c.fillRect(0, 0, VW, VH);
        if (!cur) return;
        const t = prv ? Math.min(1, (now - tc) / iv) : 1, A = prv || cur;
        const port = VH > VW * 1.05;
        const vw = port ? 450 : W;
        const sc = port ? VW / vw : Math.min(VW / W, VH / (H + 10));
        const B = { x: lp(A.b.x, cur.b.x, t, 150), y: lp(A.b.y, cur.b.y, t, 150) };
        const tcx = port ? Math.max(0, Math.min(W - vw, (B.x * 0.6 + (cur.p[0].x + cur.p[1].x) * 0.2) - vw / 2)) : 0;
        camX = port ? lerp(camX, tcx, Math.min(1, dt * 6)) : 0;
        const oy = (VH - H * sc) / 2 - (port ? 10 : 0), ox = port ? -camX * sc : (VW - W * sc) / 2;
        ballRot += (cur.b.u * dt / BR) * 0.9;
        shake = Math.max(0, shake - dt * 30); netSway[0] = Math.max(0, netSway[0] - dt * 0.8); netSway[1] = Math.max(0, netSway[1] - dt * 0.8);
        const shx = (Math.random() - 0.5) * shake, shy = (Math.random() - 0.5) * shake;

        c.save();
        c.translate(ox + shx, oy + shy); c.scale(sc, sc);
        // arena backdrop lights
        const lw = port ? vw : W;
        for (let i = 0; i < 4; i++) {
          const lx = (i + 0.5) * W / 4, gg = c.createRadialGradient(lx, 40, 4, lx, 40, 240);
          gg.addColorStop(0, 'rgba(150,130,255,0.22)'); gg.addColorStop(1, 'rgba(150,130,255,0)');
          c.fillStyle = gg; c.fillRect(lx - 260, -250, 520, 700);
        }
        // crowd band
        c.fillStyle = 'rgba(8,4,40,0.55)'; c.fillRect(-600, 250, W + 1200, FL - 250);
        c.fillStyle = 'rgba(255,255,255,0.035)';
        for (let x = -600; x < W + 600; x += 22) c.fillRect(x, 262 + ((x / 22) & 3) * 3, 3, 3);
        // floor
        const fg = c.createLinearGradient(0, FL, 0, FL + 140);
        fg.addColorStop(0, '#d9772a'); fg.addColorStop(0.35, '#a24a14'); fg.addColorStop(1, '#3a1608');
        c.fillStyle = fg; c.fillRect(-600, FL, W + 1200, 900);
        c.fillStyle = 'rgba(255,225,180,0.55)'; c.fillRect(-600, FL, W + 1200, 3);
        c.strokeStyle = 'rgba(255,225,180,0.16)'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(W / 2, FL + 3); c.lineTo(W / 2, FL + 60); c.stroke();
        c.beginPath(); c.arc(W / 2, FL + 90, 70, Math.PI, 0); c.stroke();
        for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(-600, FL + i * i * 6 + 6); c.lineTo(W + 600, FL + i * i * 6 + 6); c.strokeStyle = 'rgba(0,0,0,0.12)'; c.stroke(); }

        hoop(0, netSway[0]); hoop(1, netSway[1]);
        for (let i = 0; i < 2; i++) {
          const a = A.p[i], b = cur.p[i];
          const P = { x: lp(a.x, b.x, t, 150), y: lp(a.y, b.y, t, 150), a: lerp(a.a, b.a, t), s: lerp(a.s, b.s, t), u: b.u };
          athlete(P, i ? -1 : 1, cols[i], me === i);
        }
        ball(B.x, B.y);
        // particles
        for (let i = parts.length - 1; i >= 0; i--) {
          const q = parts[i]; q.l -= dt * 1.1; q.u *= 1 - dt; q.v += 900 * dt; q.x += q.u * dt; q.y += q.v * dt;
          if (q.l <= 0) { parts.splice(i, 1); continue; }
          c.globalAlpha = q.l; c.fillStyle = q.col; c.beginPath(); c.arc(q.x, q.y, q.r, 0, 6.283); c.fill();
        }
        c.globalAlpha = 1;
        c.restore();

        // ---- HUD ----
        const fs = Math.max(14, Math.min(28, VW / 16));
        c.textBaseline = 'middle'; c.textAlign = 'center';
        c.font = '800 ' + fs * 1.9 + 'px ui-sans-serif,system-ui,"Segoe UI",Inter,sans-serif';
        const hy = fs * 1.7, gap = Math.min(150, VW * 0.3);
        for (let i = 0; i < 2; i++) {
          const x = VW / 2 + (i ? gap : -gap);
          c.fillStyle = 'rgba(10,6,48,0.6)'; c.beginPath(); c.roundRect ? c.roundRect(x - fs * 1.7, hy - fs * 1.3, fs * 3.4, fs * 2.6, fs * 0.8) : c.rect(x - fs * 1.7, hy - fs * 1.3, fs * 3.4, fs * 2.6); c.fill();
          c.fillStyle = cols[i]; c.fillRect(x - fs * 1.2, hy + fs * 0.95, fs * 2.4, 3);
          c.fillStyle = '#fff'; c.fillText(String(cur.s[i]), x, hy - fs * 0.1);
        }
        c.font = '700 ' + fs * 0.62 + 'px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = 'rgba(255,255,255,0.7)';
        for (let i = 0; i < 2; i++) { const x = VW / 2 + (i ? gap : -gap); c.fillText(String(nm(i)).slice(0, 12), x, hy + fs * 1.65); }
        c.font = '800 ' + fs * 1.15 + 'px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = cur.ot ? '#ffcf5c' : '#fff';
        c.fillText(cur.ot ? 'OT ' + Math.max(0, Math.ceil(cur.t)) : String(Math.max(0, Math.ceil(cur.t))), VW / 2, hy - fs * 0.1);
        if (cur.cd > 0) {
          const n = Math.ceil(cur.cd), fr = n - cur.cd, s = 1 + (1 - fr) * 0.0 + Math.max(0, 0.35 - fr) * 1.2;
          c.fillStyle = 'rgba(10,6,48,0.35)'; c.fillRect(0, 0, VW, VH);
          c.save(); c.translate(VW / 2, VH / 2); c.scale(s, s);
          c.font = '900 ' + Math.min(VW, VH) * 0.3 + 'px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = '#fff'; c.fillText(String(n), 0, 0); c.restore();
          c.font = '700 ' + fs * 0.75 + 'px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = 'rgba(255,255,255,0.8)';
          c.fillText(me >= 0 ? 'Tap anywhere to hop and swing' : 'Left side and right side. Tap to hop and swing', VW / 2, VH / 2 + Math.min(VW, VH) * 0.26);
        }
        if (flash > 0 && cur.cd <= 0) {
          flash -= dt; c.globalAlpha = Math.min(1, flash * 2);
          c.font = '900 ' + fs * 1.6 + 'px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = '#fff'; c.fillText(flashTxt, VW / 2, VH * 0.34);
          c.globalAlpha = 1;
        }
      }
      raf = requestAnimationFrame(frame);

      return {
        destroy() {
          dead = true; cancelAnimationFrame(raf);
          window.removeEventListener('keydown', onKd); window.removeEventListener('keyup', onKu);
          if (root.parentNode) root.parentNode.removeChild(root);
        }
      };
    }
  };
  Arcade.register(game);
})();
