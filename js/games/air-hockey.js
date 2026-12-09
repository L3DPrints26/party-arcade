/* Air Hockey: classic white table, mallets follow your finger, first to 7. */
(function () {
  'use strict';
  Arcade.css(`
.g-air-hockey{position:relative;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:#1b1e26;margin:0 auto}
.g-air-hockey canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
`);

  const W = 400, H = 700, MR = 34, PR = 21, GX0 = 125, GX1 = 275, POST = 8;
  const MAXSP = 1800, GAIN = 22, PUCK_MAX = 1300, SUB = 5, TLIM = 240;
  const C0 = '#1e63d6', C1 = '#d92d27';
  // bot levels: per = ticks between decisions, lag = reaction delay in ticks, err = aim noise px, mis = mistake rate, cap = mallet speed cap px/s
  const AHL = {
    1: { per: 14, lag: 18, err: 260, mis: 0.35, cap: 330, smart: 0 }, 2: { per: 8, lag: 11, err: 140, mis: 0.15, cap: 600, smart: 0 },
    3: { per: 6, lag: 9, err: 115, mis: 0.08, cap: 750, smart: 0.05 }, 4: { per: 3, lag: 3, err: 40, mis: 0.015, cap: 1400, smart: 0.6 },
    5: { per: 3, lag: 2, err: 26, mis: 0.004, cap: 1800, smart: 1 }
  };
  const HIST = new WeakMap();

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
  // off-screen sprite, so gradients and glow are drawn once and then only copied
  function sprite(w, h, k, draw) {
    const cv = document.createElement('canvas'); cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k);
    const g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, w * k / 2, h * k / 2); draw(g); return cv;
  }
  function ev(S, type, x, y, m, p) {
    S.en++;
    S.ev.push([S.en, type, Math.round(x), Math.round(y), Math.round(m || 0), p == null ? -1 : p]);
    if (S.ev.length > 4) S.ev.shift();
  }
  function region(i) { return i === 0 ? [MR, W - MR, H / 2 + MR, H - MR] : [MR, W - MR, MR, H / 2 - MR]; }
  function clampT(i, x, y) {
    const r = region(i);
    return [Math.max(r[0], Math.min(r[1], x)), Math.max(r[2], Math.min(r[3], y))];
  }
  function serve(S, loser) {
    S.pk.x = W / 2; S.pk.y = loser === 0 ? H / 2 + 130 : H / 2 - 130; S.pk.u = 0; S.pk.v = 0;
  }

  function puckVsCircle(K, cx, cy, cr, cu, cv, e) {
    const dx = K.x - cx, dy = K.y - cy, R = PR + cr, d2 = dx * dx + dy * dy;
    if (d2 >= R * R) return 0;
    const d = Math.sqrt(d2) || 0.001, nx = dx / d, ny = dy / d;
    K.x = cx + nx * R; K.y = cy + ny * R;
    const rel = (K.u - cu) * nx + (K.v - cv) * ny;
    if (rel < 0) { K.u -= (1 + e) * rel * nx; K.v -= (1 + e) * rel * ny; return -rel; }
    return 0;
  }

  const game = {
    id: 'air-hockey',
    title: 'Air Hockey',
    tagline: 'Table air hockey. First to 7.',
    how: 'Drag your mallet with a finger or the mouse, or steer it with the keys, inside your half of the table. Hit the puck into the other goal and guard your own. First to 7 goals wins unless you change it.',
    options: [
      { id: 'goals', label: 'Goals to win', type: 'select', choices: [{ v: 3, label: '3 goals' }, { v: 5, label: '5 goals' }, { v: 7, label: '7 goals' }, { v: 11, label: '11 goals' }], default: 7 },
      { id: 'speed', label: 'Puck speed', type: 'select', choices: [{ v: 'slow', label: 'Slow' }, { v: 'normal', label: 'Normal' }, { v: 'fast', label: 'Fast' }], default: 'normal' }
    ],
    colors: ['#d92d27', '#1b1e26'],
    kind: 'realtime',
    cat: 'arcade',
    players: { min: 2, max: 2 },
    modes: ['ai', 'local', 'party'],

    cover() {
      return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#1b1e26"/><rect x="62" y="24" width="388" height="464" rx="44" fill="#2b303b" stroke="#8b93a5" stroke-width="6"/><rect x="86" y="48" width="340" height="416" rx="22" fill="#eef2f6"/><path d="M86 256H426" stroke="#d92d27" stroke-width="8"/><circle cx="256" cy="256" r="62" fill="none" stroke="#1e63d6" stroke-width="6"/><path d="M164 48a92 92 0 0 0 184 0" fill="none" stroke="#d92d27" stroke-width="6"/><path d="M164 464a92 92 0 0 1 184 0" fill="none" stroke="#1e63d6" stroke-width="6"/><rect x="190" y="34" width="132" height="20" fill="#07080c"/><rect x="190" y="458" width="132" height="20" fill="#07080c"/><circle cx="306" cy="144" r="60" fill="#000" opacity=".25"/><circle cx="300" cy="132" r="60" fill="#8f1713"/><circle cx="300" cy="127" r="55" fill="#d92d27"/><circle cx="300" cy="127" r="36" fill="#8f1713"/><circle cx="300" cy="130" r="32" fill="#d92d27"/><circle cx="300" cy="120" r="20" fill="#d92d27" stroke="#8f1713" stroke-width="4"/><circle cx="202" cy="394" r="60" fill="#000" opacity=".25"/><circle cx="196" cy="382" r="60" fill="#113d8a"/><circle cx="196" cy="377" r="55" fill="#1e63d6"/><circle cx="196" cy="377" r="36" fill="#113d8a"/><circle cx="196" cy="380" r="32" fill="#1e63d6"/><circle cx="196" cy="370" r="20" fill="#1e63d6" stroke="#113d8a" stroke-width="4"/><circle cx="262" cy="268" r="36" fill="#000" opacity=".25"/><circle cx="256" cy="258" r="36" fill="#0d0f14"/><circle cx="256" cy="255" r="32" fill="#262a33"/><circle cx="256" cy="255" r="18" fill="none" stroke="#4a505e" stroke-width="4"/></svg>`;
    },

    init(players, opts) {
      opts = opts || {};
      const S = {
        win: [3, 5, 7, 11].indexOf(+opts.goals) >= 0 ? +opts.goals : 7, max: opts.speed === 'slow' ? 950 : opts.speed === 'fast' ? 1750 : PUCK_MAX,
        cd: 3, k: 0, en: 0, ev: [], go: 0, t: 0, ov: 0, w: -1, ld: -1,
        s: [0, 0], pk: { x: W / 2, y: H / 2 + 130, u: 0, v: 0 },
        m: [
          { x: W / 2, y: H - 90, u: 0, v: 0, tx: W / 2, ty: H - 90 },
          { x: W / 2, y: 90, u: 0, v: 0, tx: W / 2, ty: 90 }
        ]
      };
      return S;
    },

    action(S, p, a) {
      if (!a || a.k !== 'm') return null;
      const i = (a.p === 0 || a.p === 1) ? a.p : p;
      if (i !== 0 && i !== 1) return null;
      const x = +a.x, y = +a.y;
      if (!isFinite(x) || !isFinite(y)) return null;
      const t = clampT(i, x, y);
      S.m[i].tx = t[0]; S.m[i].ty = t[1];
      return S;
    },

    tick(S, dt) {
      if (S.ov) return;
      dt = Math.min(Math.max(dt, 0), 0.1); S.k++;
      const h = dt / SUB, K = S.pk;
      if (S.cd > 0) {
        S.cd = Math.max(0, S.cd - dt);
        for (let j = 0; j < SUB; j++) moveMallets(S, h);
        return;
      }
      S.t += dt;
      if (S.t >= TLIM) { S.ov = 1; S.w = S.s[0] === S.s[1] ? -1 : (S.s[0] > S.s[1] ? 0 : 1); return; }
      if (S.go > 0) { S.go -= dt; if (S.go <= 0) { S.go = 0; serve(S, S.ld); } }
      for (let j = 0; j < SUB; j++) {
        moveMallets(S, h);
        if (S.go > 0) {
          K.x += K.u * h; K.y += K.v * h; K.u *= Math.exp(-6 * h); K.v *= Math.exp(-6 * h);
          K.y = Math.max(-46, Math.min(H + 46, K.y));
          if (K.y < PR || K.y > H - PR) K.x = Math.max(GX0 + PR, Math.min(GX1 - PR, K.x));
          continue;
        }
        K.x += K.u * h; K.y += K.v * h;
        const dr = Math.exp(-0.22 * h); K.u *= dr; K.v *= dr;
        // posts
        let m = Math.max(puckVsCircle(K, GX0, 0, POST, 0, 0, 0.8), puckVsCircle(K, GX1, 0, POST, 0, 0, 0.8),
          puckVsCircle(K, GX0, H, POST, 0, 0, 0.8), puckVsCircle(K, GX1, H, POST, 0, 0, 0.8));
        // walls
        if (K.x < PR) { K.x = PR; if (K.u < 0) { m = Math.max(m, -K.u); K.u = -K.u * 0.94; } }
        if (K.x > W - PR) { K.x = W - PR; if (K.u > 0) { m = Math.max(m, K.u); K.u = -K.u * 0.94; } }
        const inGap = K.x > GX0 && K.x < GX1;
        if (!inGap) {
          if (K.y < PR) { K.y = PR; if (K.v < 0) { m = Math.max(m, -K.v); K.v = -K.v * 0.94; } }
          if (K.y > H - PR) { K.y = H - PR; if (K.v > 0) { m = Math.max(m, K.v); K.v = -K.v * 0.94; } }
        }
        if (m > 300) ev(S, 2, K.x, K.y, m);
        // mallets
        for (let i = 0; i < 2; i++) {
          const M = S.m[i], dx = K.x - M.x, dy = K.y - M.y, R = MR + PR, d2 = dx * dx + dy * dy;
          if (d2 >= R * R) continue;
          const d = Math.sqrt(d2) || 0.001, nx = dx / d, ny = dy / d;
          K.x = M.x + nx * R; K.y = M.y + ny * R;
          const rel = (K.u - M.u) * nx + (K.v - M.v) * ny;
          if (rel < 0) {
            K.u -= 1.9 * rel * nx; K.v -= 1.9 * rel * ny;
            ev(S, 1, K.x, K.y, -rel, i);
          }
          // squeezed against a wall: push the mallet back instead of the puck
          if (K.x < PR || K.x > W - PR) {
            const cx = Math.max(PR, Math.min(W - PR, K.x)), ex = cx - K.x; K.x = cx; M.x -= ex; M.x = Math.max(MR, Math.min(W - MR, M.x));
          }
        }
        const sp = Math.hypot(K.u, K.v);
        if (sp > S.max) { K.u *= S.max / sp; K.v *= S.max / sp; }
        if (K.y < 0 || K.y > H) {
          const sc = K.y < 0 ? 0 : 1;
          S.s[sc]++; S.go = 1.5; S.ld = sc === 0 ? 1 : 0;
          ev(S, 3, K.x, K.y < 0 ? 0 : H, 0, sc);
          if (S.s[sc] >= S.win) { S.ov = 1; S.w = sc; }
          break;
        }
      }
    },

    ai(S, p, diff) {
      if (S.cd > 0 || S.ov) return null;
      const lv = AHL[diff] || AHL[3];
      // puck history for the reaction delay (kept outside the state so it never goes over the network)
      let hs = HIST.get(S);
      if (!hs) { hs = { k: -1, buf: [], z: Math.random() * 1000 }; HIST.set(S, hs); }
      if (hs.k !== S.k) { hs.k = S.k; hs.buf.push({ x: S.pk.x, y: S.pk.y, u: S.pk.u, v: S.pk.v }); if (hs.buf.length > 16) hs.buf.shift(); }
      const K = hs.buf[Math.max(0, hs.buf.length - 1 - lv.lag)] || S.pk;
      if (S.k % lv.per !== (p * (lv.per >> 1)) % lv.per) return null;
      const M = S.m[p], fw = p === 0 ? -1 : 1, own = p === 0 ? H : 0;
      const hr = (a) => { const x = Math.sin(a * 78.233 + p * 12.9 + hs.z) * 43758.5453; return x - Math.floor(x); };
      const err = (hr(Math.floor(S.k / 20)) - 0.5) * lv.err;
      const inMine = p === 0 ? K.y > H / 2 : K.y < H / 2;
      let tx, ty;
      if (inMine && S.go <= 0) {
        const Op = S.m[1 - p], ax = W / 2 + err * 1.4 + (lv.smart ? (W / 2 - Op.x) * 0.6 * lv.smart : 0), ay = p === 0 ? 0 : H;
        let ux = ax - K.x, uy = ay - K.y; const um = Math.hypot(ux, uy) || 1; ux /= um; uy /= um;
        const behind = (M.y - K.y) * fw < -6 && Math.abs(M.x - K.x) < 70;
        if (behind) { tx = K.x + ux * 50; ty = K.y + uy * 50; }
        else { tx = K.x - ux * 75; ty = K.y - uy * 75; }
        if (Math.hypot(K.u, K.v) > 700 && (K.v * fw) < 0) { // fast incoming shot: block
          tx = K.x; ty = own + (p === 0 ? -80 : 80);
        }
      } else {
        const dy = p === 0 ? H - 85 : 85;
        let px = K.x;
        if ((K.v * fw) < -100) { const t = (dy - K.y) / K.v; if (t > 0 && t < 1.2) px = K.x + K.u * t; }
        tx = W / 2 + (px - W / 2) * 0.8 + err * 0.5; ty = dy;
      }
      // a mistake: the bot misjudges the puck for about half a second
      const mk = Math.floor(S.k / 15);
      if (hr(mk + 99) < lv.mis) { tx += (hr(mk + 7) - 0.5) * 220; ty += (hr(mk + 13) - 0.5) * 120; }
      // speed cap: the mallet speed grows with the distance to the target
      const rch = lv.cap / GAIN, ddx = tx - M.x, ddy = ty - M.y, dd = Math.hypot(ddx, ddy);
      if (dd > rch) { tx = M.x + ddx / dd * rch; ty = M.y + ddy / dd * rch; }
      const t = clampT(p, tx, ty);
      tx = Math.round(t[0]); ty = Math.round(t[1]);
      if (Math.abs(tx - M.tx) < 3 && Math.abs(ty - M.ty) < 3) return null;
      return { k: 'm', p, x: tx, y: ty };
    },

    redact(S) {
      const r1 = (x) => Math.round(x * 10) / 10;
      const c = Object.assign({}, S);
      c.pk = { x: r1(S.pk.x), y: r1(S.pk.y), u: Math.round(S.pk.u), v: Math.round(S.pk.v) };
      c.m = S.m.map((M) => ({ x: r1(M.x), y: r1(M.y), u: Math.round(M.u), v: Math.round(M.v), tx: Math.round(M.tx), ty: Math.round(M.ty) }));
      c.cd = Math.round(S.cd * 100) / 100; c.t = r1(S.t); c.go = Math.round(S.go * 100) / 100;
      return c;
    },

    result(S) {
      if (!S.ov) return null;
      const t = S.s[0] + ' - ' + S.s[1];
      if (S.w < 0) return { winner: null, draw: true, text: 'Draw ' + t, scores: S.s.slice() };
      return { winner: S.w, draw: false, text: t, scores: S.s.slice() };
    },

    mount(el, ctx) {
      const D = document;
      const root = D.createElement('div'); root.className = 'g-air-hockey';
      const cv = D.createElement('canvas'); root.appendChild(cv); el.appendChild(root);
      const c = cv.getContext('2d');
      const bgc = D.createElement('canvas'), bg = bgc.getContext('2d');
      let VW = 300, VH = 300, dpr = 1, T = [1, 0, 0, 1, 0, 0], land = false, sc = 1, dirtyBg = true;
      const me = ctx.me, flip = me === 1;
      const nm = (i) => (ctx.name ? ctx.name(i) : 'Player ' + (i + 1));
      function fit() {
        const sz = ctx.size || { w: el.clientWidth, h: el.clientHeight };
        VW = Math.max(120, sz.w | 0); VH = Math.max(120, sz.h | 0);
        dpr = Math.min(1.5, window.devicePixelRatio || 1, Math.max(1, Math.sqrt(14e5 / (VW * VH))));
        root.style.width = VW + 'px'; root.style.height = VH + 'px';
        cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
        bgc.width = cv.width; bgc.height = cv.height;
        land = VW > VH * 1.15;
        const pad = 30, tw = (land ? H : W) + pad * 2, th = (land ? W : H) + pad * 2;
        sc = Math.min(VW / tw, VH / th);
        const ox = (VW - (tw - pad * 2) * sc) / 2, oy = (VH - (th - pad * 2) * sc) / 2;
        if (!land) T = flip ? [-sc, 0, 0, -sc, ox + sc * W, oy + sc * H] : [sc, 0, 0, sc, ox, oy];
        else T = flip ? [0, -sc, sc, 0, ox, oy + sc * W] : [0, sc, -sc, 0, ox + sc * H, oy];
        dirtyBg = true;
        makeSprites();
      }
      let spr = null;
      fit(); if (ctx.onResize) ctx.onResize(fit);
      function toScreen(x, y) { return [T[0] * x + T[2] * y + T[4], T[1] * x + T[3] * y + T[5]]; }
      function toWorld(sx, sy) {
        const det = T[0] * T[3] - T[1] * T[2], X = sx - T[4], Y = sy - T[5];
        return [(T[3] * X - T[2] * Y) / det, (-T[1] * X + T[0] * Y) / det];
      }
      function setT(g, k) { g.setTransform(T[0] * k, T[1] * k, T[2] * k, T[3] * k, T[4] * k, T[5] * k); }

      function drawTable() {
        const g = bg; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, bgc.width, bgc.height);
        g.fillStyle = '#1b1e26'; g.fillRect(0, 0, bgc.width, bgc.height);
        setT(g, dpr);
        const P = 22;
        // rail
        g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.roundRect(-P + 3, -P + 8, W + P * 2, H + P * 2, 40); g.fill();
        g.fillStyle = '#2b303b'; g.beginPath(); g.roundRect(-P, -P, W + P * 2, H + P * 2, 38); g.fill();
        g.strokeStyle = '#8b93a5'; g.lineWidth = 3; g.beginPath(); g.roundRect(-P + 2, -P + 2, W + P * 2 - 4, H + P * 2 - 4, 36); g.stroke();
        // white playing surface with air holes
        g.save(); g.beginPath(); g.roundRect(0, 0, W, H, 18); g.clip();
        g.fillStyle = '#eef2f6'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#c3cdd8';
        for (let y = 12; y < H; y += 22) for (let x = 12; x < W; x += 22) { g.beginPath(); g.arc(x, y, 1.3, 0, 6.283); g.fill(); }
        g.lineWidth = 5; g.strokeStyle = '#d92d27';
        g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
        g.strokeStyle = '#1e63d6'; g.lineWidth = 4;
        g.beginPath(); g.arc(W / 2, H / 2, 62, 0, 6.283); g.stroke();
        g.fillStyle = '#1e63d6'; g.beginPath(); g.arc(W / 2, H / 2, 7, 0, 6.283); g.fill();
        g.strokeStyle = '#1e63d6'; g.beginPath(); g.arc(W / 2, H, 92, Math.PI, 0); g.stroke();
        g.strokeStyle = '#d92d27'; g.beginPath(); g.arc(W / 2, 0, 92, 0, Math.PI); g.stroke();
        g.restore();
        g.strokeStyle = '#59606f'; g.lineWidth = 3; g.beginPath(); g.roundRect(0, 0, W, H, 18); g.stroke();
        // goal slots
        const goal = (y, col) => {
          g.fillStyle = '#07080c'; g.fillRect(GX0, y ? y - 3 : -P + 5, GX1 - GX0, P - 2);
          g.fillStyle = col; g.fillRect(GX0, y ? y + P - 6 : -P + 2, GX1 - GX0, 4);
          g.fillStyle = '#9aa2b1'; g.beginPath(); g.arc(GX0, y, POST, 0, 6.283); g.arc(GX1, y, POST, 0, 6.283); g.fill();
        };
        goal(H, C0); goal(0, C1);
        dirtyBg = false;
      }

      // ---- state ----
      let cur = null, lastEv = -1, lastCd = 9, flash = 0, flashTxt = '';
      const sm = smoother(), pred = [null, null];
      const parts = [], trail = [];
      let shake = 0;
      function burst(x, y, col, n, spd) {
        for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = (0.3 + Math.random()) * spd; parts.push({ x, y, u: Math.cos(a) * s, v: Math.sin(a) * s, l: 1, col, r: 1.5 + Math.random() * 2.5 }); }
      }
      function onEvents(s) {
        if (lastEv < 0) { lastEv = s.en; return; }
        for (const e of s.ev) {
          if (e[0] <= lastEv) continue; lastEv = e[0];
          if (e[1] === 1) { ctx.sfx(e[4] > 500 ? 'pop' : 'tap'); burst(e[2], e[3], e[5] ? C1 : C0, 5 + Math.min(12, e[4] / 90 | 0), 260); if (e[4] > 700) shake = 4; }
          else if (e[1] === 2) { ctx.sfx('tick'); burst(e[2], e[3], '#8c96a8', 3, 120); }
          else if (e[1] === 3) {
            const w = e[5];
            if (me < 0) { tgt[0] = tgt[1] = null; }
            ctx.sfx(me < 0 || w === me ? 'good' : 'bad'); shake = 9;
            burst(e[2], e[3], w ? C1 : C0, 50, 420);
            flash = 1.4; flashTxt = nm(w) + ' scores';
          }
        }
      }
      ctx.onState((s) => {
        cur = s; sm.push(s, performance.now());
        onEvents(s);
        if (s.cd > 0) { const cc = Math.ceil(s.cd); if (cc !== lastCd) ctx.sfx('tick'); lastCd = cc; } else lastCd = 0;
      });

      // ---- input ----
      const ptr = {}; // pointerId -> player
      const pend = [null, null], lastSent = [[-99, -99], [-99, -99]], tgt = [null, null];
      function aim(e, p) {
        const rc = root.getBoundingClientRect();
        const w = toWorld(e.clientX - rc.left, e.clientY - rc.top);
        const t = clampT(p, w[0], w[1]);
        pend[p] = t; tgt[p] = t;
      }
      function who(e) {
        if (me >= 0) return me;
        const rc = root.getBoundingClientRect(), w = toWorld(e.clientX - rc.left, e.clientY - rc.top);
        return w[1] > H / 2 ? 0 : 1;
      }
      root.addEventListener('pointerdown', (e) => {
        e.preventDefault(); const p = who(e); ptr[e.pointerId] = p; aim(e, p);
        try { root.setPointerCapture(e.pointerId); } catch (x) { }
      });
      root.addEventListener('pointermove', (e) => {
        let p = ptr[e.pointerId];
        if (p == null) { if (e.pointerType !== 'mouse' || kbUsed) return; p = who(e); }
        else kbUsed = false;
        aim(e, p);
      });
      const up = (e) => { delete ptr[e.pointerId]; };
      root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
      root.addEventListener('contextmenu', (e) => e.preventDefault());
      // keys push the aim point around: WASD for the first player, arrows for the second (either one when you play alone)
      const SETS = [{ KeyW: [0, -1], KeyA: [-1, 0], KeyS: [0, 1], KeyD: [1, 0] }, { ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowRight: [1, 0] }];
      const held = {}; let kbUsed = false;
      const KEYSPEED = 640;
      function kd(e) { if (!SETS[0][e.code] && !SETS[1][e.code]) return; e.preventDefault(); held[e.code] = 1; kbUsed = true; }
      function ku(e) { delete held[e.code]; }
      function onBlur() { for (const k in held) delete held[k]; }
      window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('blur', onBlur);
      function keys(dt) {
        for (let p = 0; p < 2; p++) {
          if (me >= 0 && p !== me) continue;
          let sx = 0, sy = 0;
          for (const code in held) { const v = me >= 0 ? SETS[0][code] || SETS[1][code] : SETS[p][code]; if (v) { sx += v[0]; sy += v[1]; } }
          if (!sx && !sy) continue;
          const o = toWorld(0, 0), q = toWorld(sx, sy), dx = q[0] - o[0], dy = q[1] - o[1], m = Math.hypot(dx, dy) || 1, from = tgt[p] || [cur.m[p].x, cur.m[p].y];
          tgt[p] = pend[p] = clampT(p, from[0] + dx / m * KEYSPEED * dt, from[1] + dy / m * KEYSPEED * dt);
        }
      }
      const flush = setInterval(() => {
        for (let p = 0; p < 2; p++) {
          const t = pend[p]; if (!t) continue; pend[p] = null;
          if (Math.abs(t[0] - lastSent[p][0]) < 0.5 && Math.abs(t[1] - lastSent[p][1]) < 0.5) continue;
          lastSent[p] = t; ctx.send({ k: 'm', p, x: Math.round(t[0] * 10) / 10, y: Math.round(t[1] * 10) / 10 }, p);
        }
      }, 33);

      // ---- drawing ----
      const lerp = (a, b, t) => a + (b - a) * t;
      function paintMallet(g, col, lite, dark) {
        const disc = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); };
        disc(3, 6, MR, 'rgba(0,0,0,0.28)');
        disc(0, 0, MR, dark); disc(0, -2, MR - 2, col);
        disc(0, -2, MR * 0.68, dark); disc(0, 0, MR * 0.62, col);
        disc(0, -1, MR * 0.4, dark); disc(0, -5, MR * 0.38, col); disc(-3, -9, MR * 0.15, lite);
      }
      function paintPuck(g) {
        const disc = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); };
        disc(3, 5, PR, 'rgba(0,0,0,0.28)');
        disc(0, 0, PR, '#0d0f14'); disc(0, -1.5, PR - 2, '#262a33');
        g.strokeStyle = '#4a505e'; g.lineWidth = 2; g.beginPath(); g.arc(0, -1.5, PR * 0.55, 0, 6.283); g.stroke();
      }
      function makeSprites() {
        const k = sc * dpr, box = MR * 3.6;
        // counter-rotate so highlights and shadows stay lit from the top of the screen
        const up = (g) => { const r = Math.atan2(T[1], T[0]); g.rotate(-r); };
        spr = {
          box: box, pbox: PR * 3.8,
          m: [sprite(box, box, k, (g) => { up(g); paintMallet(g, C0, '#a9c8ff', '#123f8f'); }), sprite(box, box, k, (g) => { up(g); paintMallet(g, C1, '#ffb7b3', '#8f1713'); })],
          p: sprite(PR * 3.8, PR * 3.8, k, (g) => { up(g); paintPuck(g); })
        };
      }
      const put = (img, x, y, size) => c.drawImage(img, x - size / 2, y - size / 2, size, size);
      let raf = 0, dead = false, lastT = performance.now();
      function frame(now) {
        if (dead) return; raf = requestAnimationFrame(frame);
        const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
        if (dirtyBg) drawTable();
        c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(bgc, 0, 0);
        const f = sm.at(now);
        if (!cur || !f) return;
        keys(dt);
        const A = f.a, B = f.b, t = f.t;
        const pk = { x: lerp(A.pk.x, B.pk.x, t), y: lerp(A.pk.y, B.pk.y, t) };
        if (Math.hypot(B.pk.x - A.pk.x, B.pk.y - A.pk.y) > 200) { pk.x = B.pk.x; pk.y = B.pk.y; trail.length = 0; }
        pk.x = Math.max(PR, Math.min(W - PR, pk.x));
        // mallets: my own is predicted locally from the finger so it never lags behind the network
        const mp = [];
        for (let i = 0; i < 2; i++) {
          const x = lerp(A.m[i].x, B.m[i].x, t), y = lerp(A.m[i].y, B.m[i].y, t);
          if (!tgt[i] || cur.ov) { mp[i] = [x, y]; pred[i] = null; continue; }
          const q = pred[i] || (pred[i] = [x, y]), dx = tgt[i][0] - q[0], dy = tgt[i][1] - q[1], d = Math.hypot(dx, dy);
          if (d > 0.01) { const st = Math.min(d, Math.min(MAXSP, d * GAIN) * dt) / d; q[0] += dx * st; q[1] += dy * st; }
          mp[i] = q;
          // keep the drawn puck outside the predicted mallet
          const ox = pk.x - q[0], oy = pk.y - q[1], od = Math.hypot(ox, oy);
          if (od > 0.01 && od < MR + PR) { pk.x = q[0] + ox / od * (MR + PR); pk.y = q[1] + oy / od * (MR + PR); }
        }
        shake = Math.max(0, shake - dt * 24);
        const shx = (Math.random() - 0.5) * shake, shy = (Math.random() - 0.5) * shake;
        c.save(); setT(c, dpr); c.translate(shx / sc, shy / sc);
        // scores (screen-oriented text drawn through the transform with counter rotation)
        const lab = (wx, wy, txt, size, col, alpha) => {
          const s = toScreen(wx, wy);
          c.save(); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalAlpha = alpha; c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.font = '900 ' + size * sc + 'px ui-sans-serif,system-ui,"Segoe UI",sans-serif'; c.fillText(txt, s[0], s[1]); c.restore();
        };
        // digits sit near the center line on the table surface
        lab(W * 0.16, H / 2 + 62, String(cur.s[0]), 84, C0, 0.35);
        lab(W * 0.16, H / 2 - 62, String(cur.s[1]), 84, C1, 0.35);
        lab(W * 0.5, H - 52, nm(0).slice(0, 12), 20, '#222836', 0.55);
        lab(W * 0.5, 52, nm(1).slice(0, 12), 20, '#222836', 0.55);
        // target hint
        if (me >= 0 && tgt[me]) {
          const M = mp[me]; if (Math.hypot(tgt[me][0] - M[0], tgt[me][1] - M[1]) > 8) {
            c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2; c.beginPath(); c.arc(tgt[me][0], tgt[me][1], 12, 0, 6.283); c.stroke();
          }
        }
        // puck trail
        trail.push([pk.x, pk.y]); if (trail.length > 10) trail.shift();
        const sp = Math.min(1, Math.hypot(cur.pk.u, cur.pk.v) / 900);
        for (let i = 0; i < trail.length - 1; i++) {
          const a = (i / trail.length) * 0.4 * sp; c.fillStyle = 'rgba(40,44,55,' + a * 0.6 + ')';
          c.beginPath(); c.arc(trail[i][0], trail[i][1], PR * (0.5 + i / trail.length * 0.5), 0, 6.283); c.fill();
        }
        put(spr.p, pk.x, pk.y, spr.pbox);
        for (let i = 0; i < 2; i++) put(spr.m[i], mp[i][0], mp[i][1], spr.box);
        // particles
        for (let i = parts.length - 1; i >= 0; i--) {
          const q = parts[i]; q.l -= dt * 2; if (q.l <= 0) { parts.splice(i, 1); continue; }
          q.x += q.u * dt; q.y += q.v * dt; q.u *= 1 - 2.5 * dt; q.v *= 1 - 2.5 * dt;
          c.globalAlpha = q.l; c.fillStyle = q.col; c.beginPath(); c.arc(q.x, q.y, q.r, 0, 6.283); c.fill();
        }
        c.globalAlpha = 1; c.restore();
        // overlays
        c.setTransform(dpr, 0, 0, dpr, 0, 0); c.textAlign = 'center'; c.textBaseline = 'middle';
        if (cur.cd > 0) {
          const n = Math.ceil(cur.cd), fr = n - cur.cd, s = 1 + Math.max(0, 0.35 - fr) * 1.2;
          c.save(); c.translate(VW / 2, VH / 2); c.scale(s, s);
          c.font = '900 ' + Math.min(VW, VH) * 0.34 + 'px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = '#fff'; c.strokeStyle = '#1b1e26'; c.lineWidth = 8; c.strokeText(String(n), 0, 0);
          c.fillText(String(n), 0, 0); c.restore();
          const coarse = matchMedia('(pointer: coarse)').matches, side = land ? ['left', 'right'] : ['bottom', 'top'];
          const hint = coarse ? 'Drag your mallet. Stay on your half.' : me >= 0 ? 'Move the mouse, or use WASD or the arrow keys.' : nm(0).slice(0, 10) + ' (' + side[0] + '): WASD     ' + nm(1).slice(0, 10) + ' (' + side[1] + '): Arrow keys';
          c.font = '700 15px system-ui,sans-serif'; c.lineWidth = 5; c.strokeStyle = '#1b1e26'; c.strokeText(hint, VW / 2, VH * 0.68); c.fillStyle = '#fff'; c.fillText(hint, VW / 2, VH * 0.68);
        }
        if (flash > 0 && cur.cd <= 0) {
          flash -= dt; c.globalAlpha = Math.min(1, flash * 2);
          c.font = '900 ' + Math.min(VW, VH) * 0.075 + 'px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = '#fff'; c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 4; c.strokeText(flashTxt, VW / 2, VH * 0.5);
          c.fillText(flashTxt, VW / 2, VH * 0.5); c.globalAlpha = 1;
        }
      }
      raf = requestAnimationFrame(frame);

      return {
        destroy() {
          dead = true; cancelAnimationFrame(raf); clearInterval(flush);
          window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', onBlur);
          if (root.parentNode) root.parentNode.removeChild(root);
        }
      };
    }
  };

  function moveMallets(S, h) {
    for (let i = 0; i < 2; i++) {
      const M = S.m[i], dx = M.tx - M.x, dy = M.ty - M.y, d = Math.hypot(dx, dy);
      if (d < 1e-4) { M.u = 0; M.v = 0; continue; }
      const sp = Math.min(MAXSP, d * GAIN), st = Math.min(d, sp * h) / d;
      const t = clampT(i, M.x + dx * st, M.y + dy * st);
      M.u = (t[0] - M.x) / h; M.v = (t[1] - M.y) / h; M.x = t[0]; M.y = t[1];
    }
  }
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
  y: 'Goals', x: 'Match time', every: 1000,
  sample: s => s.s.slice(),
  watch: (s, prev, h) => { h.top('lead', 0, s.s[0] - s.s[1]); h.top('lead', 1, s.s[1] - s.s[0]); },
  stats: (s, r) => [['Match time', r.time], ['Goals scored', s.s[0] + s.s[1]], [r.my('goals'), s.s[r.who] || 0], [r.my('biggest lead'), r.of('lead', r.who)]]
});
})();
