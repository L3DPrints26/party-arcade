/* Snake Arena: grid snake with smooth rendering, power-ups, 10 maps, shrinking arena, best-of rounds. */
(function () {
  'use strict';
  Arcade.css(`
.g-snake-arena{position:relative;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:#578a34;margin:0 auto}
.g-snake-arena canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
`);

  const N = 28, DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], BASE = 0.155, FAST = 0.11, LIM = 90, MAXLEN = 70;
  const PCOL = ['#22d3ee', '#f43f9e', '#facc15', '#a78bfa'];
  const START = [[4, 4, 1], [23, 23, 3], [23, 4, 2], [4, 23, 0]];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function hash(a) { const x = Math.sin(a * 78.233 + 1.7) * 43758.5453; return x - Math.floor(x); }
  function rnd(S) { S.rs = (Math.imul(S.rs, 1664525) + 1013904223) >>> 0; return S.rs / 4294967296; }
  function ev(S, ty, x, y, p) { S.en++; S.ev.push([S.en, ty, x, y, p == null ? -1 : p]); if (S.ev.length > 8) S.ev.shift(); }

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

  // ---------- maps ----------
  // 1 Four Stones, 2 The Block, 3 Pillars, 4 Cross, 5 Courtyard, 6 Pinwheel, 7 Lanes, 8 Diamond, 9 Four Rooms, 10 Switchback
  const MC = {};
  function obst(m) {
    if (MC[m]) return MC[m];
    const o = new Uint8Array(N * N), set = (x, y) => { if (x >= 0 && y >= 0 && x < N && y < N) o[y * N + x] = 1; };
    const rect = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y); };
    // the same shape for all four corners, turned a quarter each time, so every start is equal
    const turn = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { set(x, y); set(N - 1 - y, x); set(N - 1 - x, N - 1 - y); set(y, N - 1 - x); } };
    if (m === 1) turn(9, 9, 10, 10);
    else if (m === 2) rect(11, 11, 16, 16);
    else if (m === 3) { turn(13, 6, 14, 7); turn(8, 8, 9, 9); rect(13, 13, 14, 14); }
    else if (m === 4) turn(13, 3, 14, 10);
    else if (m === 5) { turn(8, 8, 11, 8); turn(8, 9, 8, 11); }
    else if (m === 6) turn(11, 5, 11, 11);
    else if (m === 7) { [9, 18].forEach((x) => { rect(x, 7, x, 11); rect(x, 16, x, 20); }); rect(13, 11, 14, 16); }
    else if (m === 8) { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = Math.abs(x - 13.5), dy = Math.abs(y - 13.5); if (dx + dy === 10 && dx > 2 && dy > 2) { set(x, y); set(x + (x < 14 ? 1 : -1), y); } } }
    else if (m === 9) { turn(13, 0, 14, 2); turn(13, 7, 14, 11); }
    else if (m === 10) { rect(0, 9, 16, 9); rect(11, 18, 27, 18); }
    // keep each start and the few cells ahead of it clear
    START.forEach((s) => { for (let k = -4; k <= 5; k++) for (let j = -1; j <= 1; j++) { const x = s[0] + DX[s[2]] * k + DY[s[2]] * j, y = s[1] + DY[s[2]] * k + DX[s[2]] * j; if (x >= 0 && y >= 0 && x < N && y < N) o[y * N + x] = 0; } });
    return (MC[m] = o);
  }

  function segs(s) {
    const out = [[s.x, s.y]]; let x = s.x, y = s.y;
    for (let i = 0; i < s.b.length; i++) { const d = s.b.charCodeAt(i) - 48; x += DX[d]; y += DY[d]; out.push([x, y]); }
    return out;
  }
  const inset = (S, x, y) => x < S.sh || y < S.sh || x >= N - S.sh || y >= N - S.sh;
  const blocked = (S, x, y) => x < 0 || y < 0 || x >= N || y >= N || inset(S, x, y) || (obst(S.mp)[y * N + x] && S.rm.indexOf(y * N + x) < 0);
  const stepIv = (S, s) => (s.sp > 0 ? FAST : BASE) * (S.sf || 1);

  function startRound(S) {
    S.mp = S.mp0 || 1 + Math.floor(rnd(S) * 10); S.rm = []; S.fd = []; S.pw = []; S.bm = []; S.sh = 0; S.tm = 0; S.cd = 2.6; S.er = -1; S.rw = -1; S.pt = 6;
    S.sn.forEach((s, i) => {
      const st = START[i % 4]; s.x = st[0]; s.y = st[1]; s.d = st[2]; s.b = String((st[2] + 2) % 4).repeat(3); s.q = []; s.al = 1; s.g = 0; s.sp = 0; s.gh = 0; s.mg = 0; s.tm = 0; s.ln = 4;
    });
    for (let i = 0; i < 4; i++) spawnFood(S);
  }
  function freeCell(S) {
    const occ = new Uint8Array(N * N);
    S.sn.forEach((s) => { if (s.al) segs(s).forEach((c) => { if (c[0] >= 0 && c[1] >= 0 && c[0] < N && c[1] < N) occ[c[1] * N + c[0]] = 1; }); });
    S.fd.forEach((f) => { occ[f[1] * N + f[0]] = 1; }); S.pw.forEach((f) => { occ[f[1] * N + f[0]] = 1; });
    for (let t = 0; t < 40; t++) {
      const x = 1 + Math.floor(rnd(S) * (N - 2)), y = 1 + Math.floor(rnd(S) * (N - 2));
      if (!occ[y * N + x] && !blocked(S, x, y) && !inset(S, x - 1, y - 1) && !inset(S, x + 1, y + 1)) return [x, y];
    }
    return null;
  }
  function spawnFood(S) { const c = freeCell(S); if (c) S.fd.push([c[0], c[1], rnd(S) < 0.1 ? 1 : 0]); }
  function killSnake(S, i, drop) {
    const s = S.sn[i]; if (!s.al) return; s.al = 0; ev(S, 3, s.x, s.y, i);
    if (drop !== false) { const sg = segs(s); for (let k = 2; k < sg.length && S.fd.length < 14; k += 3) if (sg[k][0] >= 0 && sg[k][1] >= 0 && sg[k][0] < N && sg[k][1] < N && !blocked(S, sg[k][0], sg[k][1])) S.fd.push([sg[k][0], sg[k][1], 0]); }
    s.b = '';
  }
  function explode(S, x, y) {
    ev(S, 6, x, y);
    for (let yy = y - 3; yy <= y + 3; yy++) for (let xx = x - 3; xx <= x + 3; xx++) if (Math.hypot(xx - x, yy - y) <= 3.2 && xx >= 0 && yy >= 0 && xx < N && yy < N && obst(S.mp)[yy * N + xx] && S.rm.indexOf(yy * N + xx) < 0 && S.rm.length < 40) S.rm.push(yy * N + xx);
    S.sn.forEach((s, i) => {
      if (!s.al) return;
      if (s.gh <= 0 && Math.hypot(s.x - x, s.y - y) <= 1.5) { killSnake(S, i); return; }
      const sg = segs(s);
      for (let k = 1; k < sg.length; k++) if (Math.hypot(sg[k][0] - x, sg[k][1] - y) <= 2.3) { s.b = s.b.slice(0, Math.max(1, k - 1)); break; }
    });
  }
  function usePower(S, i, t) {
    const s = S.sn[i]; ev(S, 4, s.x, s.y, i);
    if (t === 0) s.sp = 5; else if (t === 1) s.gh = 4; else if (t === 2) s.mg = 7;
    else if (t === 3) S.sn.forEach((o, j) => { if (j !== i && o.al && o.b.length > 3) { const cut = Math.min(Math.floor(o.b.length * 0.3) + 1, o.b.length - 3); o.b = o.b.slice(0, o.b.length - cut); ev(S, 5, o.x, o.y, j); } });
    else S.bm.push([s.x, s.y, 2]);
  }

  function stepGroup(S, mv) {
    mv.forEach((i) => {
      const s = S.sn[i];
      if (s.q.length) { const nd = s.q.shift(); if (nd !== (s.d + 2) % 4) s.d = nd; }
      s.x += DX[s.d]; s.y += DY[s.d]; s.b = String((s.d + 2) % 4) + s.b;
      if (s.g > 0 && s.b.length < MAXLEN) s.g--; else { s.g = 0; s.b = s.b.slice(0, -1); }
    });
    const occ = new Uint8Array(N * N);
    S.sn.forEach((s) => { if (s.al && s.gh <= 0) segs(s).forEach((c) => { if (c[0] >= 0 && c[1] >= 0 && c[0] < N && c[1] < N) occ[c[1] * N + c[0]]++; }); });
    const dead = [];
    mv.forEach((i) => {
      const s = S.sn[i];
      if (s.x < 0 || s.y < 0 || s.x >= N || s.y >= N || inset(S, s.x, s.y)) { dead.push(i); return; }
      if (s.gh > 0) return;
      if (blocked(S, s.x, s.y) || occ[s.y * N + s.x] > 1) dead.push(i);
    });
    dead.forEach((i) => killSnake(S, i));
    mv.forEach((i) => {
      const s = S.sn[i]; if (!s.al) return;
      for (let k = S.fd.length - 1; k >= 0; k--) if (S.fd[k][0] === s.x && S.fd[k][1] === s.y) { s.g += S.fd[k][2] ? 3 : 1; S.fd.splice(k, 1); ev(S, 1, s.x, s.y, i); }
      for (let k = S.pw.length - 1; k >= 0; k--) if (S.pw[k][0] === s.x && S.pw[k][1] === s.y) { const t = S.pw[k][2]; S.pw.splice(k, 1); usePower(S, i, t); }
    });
  }

  const BOTS = { 1: { m: 0.3, flood: 0, food: 0 }, 2: { m: 0.1, flood: 0, food: 0.5 }, 3: { m: 0.03, flood: 0, food: 1 }, 4: { m: 0.008, flood: 1, food: 1 }, 5: { m: 0, flood: 2, food: 1 } };

  const game = {
    id: 'snake-arena',
    title: 'Snake Arena',
    tagline: 'Grow long. Cut them off. Last one wins.',
    how: 'Steer your snake to eat, grow and trap rivals. Swipe, or tap the left or right half of the screen to turn; arrows or WASD on a keyboard. Hitting a wall, a rock or any snake ends you. Pick up speed, ghost, magnet, shrink and bomb power-ups. In later rounds the arena closes in.',
    colors: ['#16a34a', '#06231a'],
    cat: 'arcade',
    kind: 'realtime',
    players: { min: 1, max: 4 },
    modes: ['ai', 'local', 'party'],
    options: [
      { id: 'map', label: 'Map', hint: '1 to 10, or 0 for a new map each round', type: 'number', min: 0, max: 10, default: 0 },
      { id: 'rounds', label: 'Best of', hint: 'Rounds in the match (solo practice is one run)', type: 'select', choices: [{ v: 1, label: '1 round' }, { v: 3, label: '3 rounds' }, { v: 5, label: '5 rounds' }], default: 3 },
      { id: 'speed', label: 'Speed', type: 'select', choices: [{ v: 'slow', label: 'Slow' }, { v: 'normal', label: 'Normal' }, { v: 'fast', label: 'Fast' }], default: 'normal' },
      { id: 'power', label: 'Power-ups', type: 'toggle', default: true },
      { id: 'close', label: 'Closing walls', hint: 'The arena shrinks late in rounds 2 and up', type: 'toggle', default: true }
    ],

    cover() {
      return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
<defs>
<radialGradient id="sb" cx="0.5" cy="0.45" r="0.8"><stop offset="0" stop-color="#14503a"/><stop offset="1" stop-color="#04120d"/></radialGradient>
<linearGradient id="sg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b8ffd9"/><stop offset="0.4" stop-color="#2fe08a"/><stop offset="1" stop-color="#0b6b3e"/></linearGradient>
<linearGradient id="sg2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc2e4"/><stop offset="0.4" stop-color="#f43f9e"/><stop offset="1" stop-color="#7a0f55"/></linearGradient>
<radialGradient id="sf" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#fff2c2"/><stop offset="0.45" stop-color="#ffb12e"/><stop offset="1" stop-color="#b3470a"/></radialGradient>
<filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="8"/></filter>
</defs>
<rect width="512" height="512" fill="url(#sb)"/>
<g stroke="#7dffc4" stroke-opacity="0.07" stroke-width="2"><path d="M0 64H512M0 128H512M0 192H512M0 256H512M0 320H512M0 384H512M0 448H512M64 0V512M128 0V512M192 0V512M256 0V512M320 0V512M384 0V512M448 0V512"/></g>
<path d="M60 380 C150 440 230 330 200 250 C170 170 280 120 340 190 C390 250 330 330 390 350 C440 366 470 330 462 280" fill="none" stroke="#000" stroke-opacity="0.45" stroke-width="64" stroke-linecap="round" transform="translate(6 14)" filter="url(#sh)"/>
<path d="M60 380 C150 440 230 330 200 250 C170 170 280 120 340 190 C390 250 330 330 390 350 C440 366 470 330 462 280" fill="none" stroke="#06402a" stroke-width="64" stroke-linecap="round"/>
<path d="M60 380 C150 440 230 330 200 250 C170 170 280 120 340 190 C390 250 330 330 390 350 C440 366 470 330 462 280" fill="none" stroke="url(#sg1)" stroke-width="54" stroke-linecap="round"/>
<path d="M60 380 C150 440 230 330 200 250 C170 170 280 120 340 190 C390 250 330 330 390 350 C440 366 470 330 462 280" fill="none" stroke="#0a5a35" stroke-opacity="0.55" stroke-width="54" stroke-linecap="butt" stroke-dasharray="3 20"/>
<path d="M60 372 C150 432 230 322 200 242 C170 162 280 112 340 182 C390 242 330 322 390 342 C440 358 470 322 462 272" fill="none" stroke="#fff" stroke-opacity="0.5" stroke-width="9" stroke-linecap="round" transform="translate(0 -4)"/>
<g transform="translate(462 280) rotate(-70)"><ellipse cx="0" cy="0" rx="42" ry="34" fill="url(#sg1)" stroke="#06402a" stroke-width="3"/><ellipse cx="-8" cy="-10" rx="22" ry="9" fill="#fff" opacity="0.5"/><ellipse cx="14" cy="-14" rx="4" ry="9" fill="#0a1a12"/><ellipse cx="14" cy="14" rx="4" ry="9" fill="#0a1a12"/><path d="M40 0 L74 0 M74 0 L88 -9 M74 0 L88 9" stroke="#ff4d6d" stroke-width="4" stroke-linecap="round" fill="none"/></g>
<path d="M440 70 C380 90 360 150 400 180 C440 205 470 160 440 130" fill="none" stroke="#000" stroke-opacity="0.35" stroke-width="40" stroke-linecap="round" filter="url(#sh)" transform="translate(4 10)"/>
<path d="M440 70 C380 90 360 150 400 180 C440 205 470 160 440 130" fill="none" stroke="#5a0b3a" stroke-width="40" stroke-linecap="round"/>
<path d="M440 70 C380 90 360 150 400 180 C440 205 470 160 440 130" fill="none" stroke="url(#sg2)" stroke-width="32" stroke-linecap="round"/>
<ellipse cx="116" cy="132" rx="38" ry="12" fill="#000" opacity="0.4" filter="url(#sh)"/>
<circle cx="116" cy="116" r="34" fill="url(#sf)"/><circle cx="116" cy="116" r="34" fill="none" stroke="#ffe3a0" stroke-opacity="0.8" stroke-width="3"/><ellipse cx="104" cy="102" rx="12" ry="7" fill="#fff" opacity="0.7" transform="rotate(-30 104 102)"/>
<circle cx="116" cy="116" r="60" fill="none" stroke="#ffd66b" stroke-opacity="0.25" stroke-width="3"/>
</svg>`;
    },

    init(players, opts) {
      opts = opts || {};
      const rounds = [1, 3, 5].indexOf(+opts.rounds) >= 0 ? +opts.rounds : 3, solo = players.length === 1;
      const S = {
        sf: opts.speed === 'slow' ? 1.35 : opts.speed === 'fast' ? 0.78 : 1, pu: opts.power === false ? 0 : 1, cl: opts.close === false ? 0 : 1,
        mp0: clamp(Math.round(+opts.map) || 0, 0, 10), mp: 1, rd: 1, need: Math.ceil(rounds / 2), mr: rounds * 2, solo: solo ? 1 : 0, sc: players.map(() => 0), cd: 0, k: 0, en: 0, ev: [], rs: ((Math.random() * 4294967296) >>> 0) || 7,
        rm: [], fd: [], pw: [], bm: [], sh: 0, tm: 0, pt: 0, er: -1, rw: -1, ov: 0, w: -1,
        sn: players.map(() => ({ x: 0, y: 0, d: 1, b: '', q: [], al: 1, g: 0, sp: 0, gh: 0, mg: 0, tm: 0, ln: 4 }))
      };
      if (opts.seed != null) S.rs = (+opts.seed * 2654435761 + 1) >>> 0;
      startRound(S);
      return S;
    },

    action(S, p, a) {
      if (!a) return null;
      const i = (a.p >= 0 && a.p < S.sn.length && a.p === (a.p | 0)) ? a.p : p, s = S.sn[i];
      if (!s) return null;
      let d;
      if (a.k === 'd') { d = a.d | 0; if (!(d >= 0 && d <= 3)) return null; }
      else if (a.k === 't') { if (a.t !== 1 && a.t !== -1) return null; const last = s.q.length ? s.q[s.q.length - 1] : s.d; d = (last + (a.t === 1 ? 1 : 3)) % 4; }
      else return null;
      if (!s.al) return S;
      const last = s.q.length ? s.q[s.q.length - 1] : s.d;
      if (d === last || d === (last + 2) % 4) return S;
      if (s.q.length >= 2) s.q.pop();
      s.q.push(d);
      return S;
    },

    tick(S, dt) {
      if (S.ov) return;
      dt = clamp(dt, 0, 0.1); S.k++;
      if (S.cd > 0) { S.cd = Math.max(0, S.cd - dt); return; }
      S.tm += dt;
      // timers
      S.sn.forEach((s) => { s.sp = Math.max(0, s.sp - dt); s.gh = Math.max(0, s.gh - dt); s.mg = Math.max(0, s.mg - dt); });
      // bombs
      for (let i = S.bm.length - 1; i >= 0; i--) { S.bm[i][2] -= dt; if (S.bm[i][2] <= 0) { const b = S.bm.splice(i, 1)[0]; explode(S, b[0], b[1]); } }
      // shrink (later rounds)
      if (S.cl && S.rd >= 2 && !S.solo && S.tm > 22 && S.sh < 6 && S.tm > 22 + S.sh * 5) {
        S.sh++; ev(S, 7, S.sh, 0);
        S.sn.forEach((s, i) => { if (s.al && inset(S, s.x, s.y)) killSnake(S, i); });
        S.fd = S.fd.filter((f) => !inset(S, f[0], f[1])); S.pw = S.pw.filter((f) => !inset(S, f[0], f[1]));
      }
      // steps
      S.sn.forEach((s) => { if (s.al) s.tm += dt; });
      for (let g = 0; g < 3; g++) {
        const mv = [];
        S.sn.forEach((s, i) => { if (s.al && s.tm >= stepIv(S, s)) { s.tm -= stepIv(S, s); mv.push(i); } });
        if (!mv.length) break;
        stepGroup(S, mv);
        S.sn.forEach((s) => {
          if (!s.al || s.mg <= 0) return;
          S.fd.forEach((f) => { const dx = s.x - f[0], dy = s.y - f[1]; if (Math.abs(dx) + Math.abs(dy) <= 5 && (dx || dy)) { if (Math.abs(dx) >= Math.abs(dy)) f[0] += Math.sign(dx); else f[1] += Math.sign(dy); } });
        });
        S.sn.forEach((s, i) => { if (s.al) { for (let k = S.fd.length - 1; k >= 0; k--) if (S.fd[k][0] === s.x && S.fd[k][1] === s.y) { s.g += S.fd[k][2] ? 3 : 1; S.fd.splice(k, 1); ev(S, 1, s.x, s.y, i); } } });
      }
      S.sn.forEach((s) => { if (s.al) s.ln = s.b.length + 1; });
      // spawns
      S.pt -= dt;
      const alive = S.sn.filter((s) => s.al).length;
      if (S.fd.length < 3 + alive && S.er < 0) spawnFood(S);
      if (S.pu && S.pt <= 0 && S.pw.length < 2 && S.er < 0) { S.pt = 8 + rnd(S) * 4; const c = freeCell(S); if (c) S.pw.push([c[0], c[1], Math.floor(rnd(S) * 5)]); }
      // round flow
      if (S.er < 0) {
        const al = []; S.sn.forEach((s, i) => { if (s.al) al.push(i); });
        if (S.solo) { if (!al.length || S.tm >= LIM) { S.ov = 1; S.w = 0; } }
        else if (al.length <= 1) { S.er = 1.6; S.rw = al.length ? al[0] : -1; }
        else if (S.tm >= LIM) {
          let top = 0, wn = -1, tie = 0; S.sn.forEach((s, i) => { if (!s.al) return; const l = s.b.length + 1; if (l > top) { top = l; wn = i; tie = 0; } else if (l === top) tie = 1; });
          S.er = 1.6; S.rw = tie ? -1 : wn;
        }
      } else {
        S.er -= dt;
        if (S.er <= 0) {
          if (S.rw >= 0) S.sc[S.rw]++;
          const top = Math.max.apply(null, S.sc);
          if (top >= S.need || S.rd >= S.mr) { S.ov = 1; S.w = S.sc.filter((v) => v === top).length === 1 ? S.sc.indexOf(top) : -1; }
          else { S.rd++; startRound(S); }
        }
      }
    },

    ai(S, p, diff) {
      const s = S.sn[p]; if (!s || !s.al || S.cd > 0 || S.ov) return null;
      const df = clamp(Math.round(diff) || 3, 1, 5), B = BOTS[df];
      if (s.q.length || s.tm + 0.0334 < stepIv(S, s)) return null;
      const r = (i) => hash(S.k * 7.31 + p * 53.1 + i * 1.7);
      const occ = new Uint8Array(N * N), head = [];
      S.sn.forEach((o, i) => { if (!o.al) return; const sg = segs(o); sg.forEach((c, k) => { if (c[0] >= 0 && c[1] >= 0 && c[0] < N && c[1] < N && !(k === sg.length - 1 && o.g === 0 && sg.length > 2)) occ[c[1] * N + c[0]] = 1; }); if (i !== p) head.push([o.x, o.y, o.d, o.gh > 0]); });
      const ghost = s.gh > 1;
      const free = (x, y) => x >= 0 && y >= 0 && x < N && y < N && !inset(S, x, y) && (ghost || (!occ[y * N + x] && !(obst(S.mp)[y * N + x] && S.rm.indexOf(y * N + x) < 0)));
      const area = (x, y, cap) => {
        const seen = new Uint8Array(N * N), q = [[x, y]]; seen[y * N + x] = 1; let n = 0;
        for (let h = 0; h < q.length && n < cap; h++) {
          const c = q[h]; n++;
          for (let d = 0; d < 4; d++) { const nx = c[0] + DX[d], ny = c[1] + DY[d]; if (free(nx, ny) && !seen[ny * N + nx]) { seen[ny * N + nx] = 1; q.push([nx, ny]); } }
        }
        return n;
      };
      // targets
      let tx = null, ty = null, bd = 1e9;
      const cand = S.fd.map((f) => [f[0], f[1], f[2] ? 3 : 1]);
      if (df >= 4) S.pw.forEach((f) => cand.push([f[0], f[1], 3]));
      cand.forEach((f) => { const d = (Math.abs(f[0] - s.x) + Math.abs(f[1] - s.y)) / f[2]; if (d < bd) { bd = d; tx = f[0]; ty = f[1]; } });
      const len = s.b.length + 1; let best = -1e9, bestD = s.d;
      const opts = [s.d, (s.d + 3) % 4, (s.d + 1) % 4];
      const mistake = r(1) < B.m;
      opts.forEach((d, idx) => {
        const nx = s.x + DX[d], ny = s.y + DY[d]; let sc = 0;
        if (!free(nx, ny)) sc -= 1000;
        else {
          if (B.flood) { const a = area(nx, ny, len * 2 + 12); if (a < len + 2) sc -= 300 - a; else sc += Math.min(a, 40) * 0.3; if (B.flood > 1) { head.forEach((h) => { if (!h[3] && Math.abs(h[0] - nx) + Math.abs(h[1] - ny) <= 1 + (len > 6 ? 1 : 0)) sc -= 80; }); } }
          else if (df >= 3) { const a = area(nx, ny, 14); if (a < 8) sc -= 100; }
          if (tx != null && r(2) < B.food) sc += (20 - (Math.abs(tx - nx) + Math.abs(ty - ny))) * 1.2;
          if (idx === 0) sc += 2.5;
          sc += r(10 + idx) * (df <= 2 ? 6 : 0.8);
        }
        if (mistake && df <= 3) sc = r(20 + idx) * 10;
        if (sc > best) { best = sc; bestD = d; }
      });
      if (bestD === s.d) return null;
      return { k: 'd', p: p, d: bestD };
    },

    redact(S) {
      const c = Object.assign({}, S);
      c.rs = 0; c.cd = Math.round(S.cd * 100) / 100; c.tm = Math.round(S.tm * 10) / 10; c.er = Math.round(S.er * 10) / 10; c.pt = 0;
      c.sn = S.sn.map((s) => ({ x: s.x, y: s.y, d: s.d, b: s.b, q: s.q.slice(), al: s.al, g: s.g, sp: Math.round(s.sp * 10) / 10, gh: Math.round(s.gh * 10) / 10, mg: Math.round(s.mg * 10) / 10, f: Math.round(Math.min(1, s.tm / stepIv(S, s)) * 100) / 100, ln: s.ln }));
      c.bm = S.bm.map((b) => [b[0], b[1], Math.round(b[2] * 10) / 10]);
      return c;
    },

    result(S) {
      if (!S.ov) return null;
      if (S.solo) return { winner: 0, draw: false, text: 'Length ' + (S.sn[0].ln || 1), scores: [S.sn[0].ln || 1] };
      const t = S.sc.join(' - ');
      if (S.w < 0) return { winner: null, draw: true, text: 'Draw ' + t, scores: S.sc.slice() };
      return { winner: S.w, draw: false, text: 'Rounds ' + t, scores: S.sc.slice() };
    },

    mount(el, ctx) {
      const D = document, root = D.createElement('div'); root.className = 'g-snake-arena';
      const cv = D.createElement('canvas'); root.appendChild(cv); el.appendChild(root);
      const c = cv.getContext('2d'), bgc = D.createElement('canvas'), bg = bgc.getContext('2d');
      let VW = 300, VH = 300, dpr = 1, cs = 10, ax = 0, ay = 0, bgKey = '';
      const me = ctx.me, cols = (i) => (ctx.players && ctx.players[i] && ctx.players[i].color) || PCOL[i % 4];
      const nm = (i) => (ctx.name ? ctx.name(i) : 'P' + (i + 1));
      const nP = () => (ctx.players ? ctx.players.length : 1);
      function fit() {
        const sz = ctx.size || { w: el.clientWidth, h: el.clientHeight };
        VW = Math.max(120, sz.w | 0); VH = Math.max(120, sz.h | 0); dpr = Math.min(1.5, window.devicePixelRatio || 1, Math.max(1, Math.sqrt(14e5 / (VW * VH))));
        root.style.width = VW + 'px'; root.style.height = VH + 'px'; cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
        const hud = Math.min(54, VH * 0.09), side = Math.min(VW - 8, VH - hud - 6);
        cs = side / N; ax = (VW - side) / 2; ay = hud + (VH - hud - side) / 2; bgKey = ''; art = null;
      }
      let art = null;
      fit(); if (ctx.onResize) ctx.onResize(fit);
      const px = (x) => ax + x * cs, py = (y) => ay + y * cs;

      let cur = null, lastEv = -1, lastRd = -1, lastCd = 9, shake = 0, flash = 0, flashTxt = '', clock = 0;
      const parts = [], pop = [];
      const spark = (x, y, col, n, sp) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = (0.3 + Math.random()) * sp; parts.push({ x: x, y: y, u: Math.cos(a) * s, v: Math.sin(a) * s, l: 1, col: col, r: 1.2 + Math.random() * 2.2 }); } };
      function onEvents(s) {
        if (lastEv < 0) { lastEv = s.en; return; }
        for (const e of s.ev) {
          if (e[0] <= lastEv) continue; lastEv = e[0];
          const x = ax + (e[2] + 0.5) * cs, y = ay + (e[3] + 0.5) * cs, mine = me < 0 || e[4] === me;
          if (e[1] === 1) { if (mine) ctx.sfx('pop'); spark(x, y, e[4] >= 0 ? cols(e[4]) : '#fff', 8, 90); }
          else if (e[1] === 3) { ctx.sfx(mine && me >= 0 ? 'bad' : 'tick'); shake = 6; spark(x, y, cols(e[4]), 26, 220); }
          else if (e[1] === 4) { if (mine) ctx.sfx('good'); spark(x, y, '#fff', 14, 140); }
          else if (e[1] === 5) { spark(x, y, '#ff7a7a', 10, 120); }
          else if (e[1] === 6) { ctx.sfx('whoosh'); shake = 9; spark(x, y, '#ffb43a', 40, 280); }
          else if (e[1] === 7) { ctx.sfx('tick'); shake = 5; flash = 1.2; flashTxt = 'The arena is closing in'; }
        }
      }
      const sm = smoother();
      ctx.onState((s) => {
        cur = s; sm.push(s, performance.now());
        if (s.rd !== lastRd) { lastRd = s.rd; flash = 1.5; flashTxt = s.solo ? 'Practice' : 'Round ' + s.rd; bgKey = ''; lastEv = Math.max(lastEv, s.en); }
        onEvents(s);
        if (s.cd > 0) { const cc = Math.ceil(s.cd); if (cc !== lastCd && cc <= 3) ctx.sfx('tick'); lastCd = cc; } else lastCd = 0;
      });

      // ---- input ----
      const ptr = {}; let lastTurn = 0;
      let want = null; // my last turn, shown at once while the host catches up
      const send = (p, a) => { a.p = p; if (p === me && cur && cur.sn[me]) { const d = a.k === 'd' ? a.d : ((want ? want.d : cur.sn[me].d) + a.t + 4) % 4; if (d !== (cur.sn[me].d + 2) % 4) want = { d: d, t: performance.now() }; } ctx.send(a, p); };
      function zoneOf(e) {
        const rc = root.getBoundingClientRect(), x = e.clientX - rc.left;
        if (me >= 0) return { p: me, left: x < VW / 2 };
        const n = nP(), w = VW / n, p = Math.min(n - 1, (x / w) | 0); return { p: p, left: (x - p * w) < w / 2 };
      }
      root.addEventListener('pointerdown', (e) => { e.preventDefault(); const z = zoneOf(e); ptr[e.pointerId] = { p: z.p, left: z.left, ox: e.clientX, oy: e.clientY, t0: performance.now(), moved: 0 }; try { root.setPointerCapture(e.pointerId); } catch (x) { } });
      root.addEventListener('pointermove', (e) => {
        const q = ptr[e.pointerId]; if (!q) return; const dx = e.clientX - q.ox, dy = e.clientY - q.oy;
        if (Math.hypot(dx, dy) > 24) { q.moved = 1; const d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0); send(q.p, { k: 'd', d: d }); q.ox = e.clientX; q.oy = e.clientY; }
      });
      const up = (e) => { const q = ptr[e.pointerId]; if (q && !q.moved && performance.now() - q.t0 < 320) send(q.p, { k: 't', t: q.left ? -1 : 1 }); delete ptr[e.pointerId]; };
      root.addEventListener('pointerup', up); root.addEventListener('pointercancel', (e) => { delete ptr[e.pointerId]; }); root.addEventListener('contextmenu', (e) => e.preventDefault());
      const ABS = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
      // same keyboard: everyone steers the way they press (up, right, down, left)
      const SETS = [['KeyW', 'KeyD', 'KeyS', 'KeyA'], ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'], ['KeyI', 'KeyL', 'KeyK', 'KeyJ'], ['Numpad8', 'Numpad6', 'Numpad5', 'Numpad4']];
      const KEYNAME = ['WASD', 'Arrow keys', 'I J K L', 'Number pad 8 4 5 6'];
      const kd = (e) => {
        if (me >= 0) { if (ABS[e.code] != null) { e.preventDefault(); if (!e.repeat) send(me, { k: 'd', d: ABS[e.code] }); } }
        else SETS.forEach((m, i) => { const d = m.indexOf(e.code); if (i < nP() && d >= 0) { e.preventDefault(); if (!e.repeat) send(i, { k: 'd', d: d }); } });
      };
      window.addEventListener('keydown', kd);

      // ---- drawing ----
      const SH = {};
      function shade(hex, k) { return SH[hex + k] || (SH[hex + k] = shadeRaw(hex, k)); }
      function shadeRaw(hex, k) { const n = parseInt(hex.slice(1), 16), f = (v) => Math.round(clamp(k < 0 ? v * (1 + k) : v + (255 - v) * k, 0, 255)); return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')'; }
      function drawBg() {
        bgKey = cur ? keyNow() : '';
        bgc.width = cv.width; bgc.height = cv.height; const g = bg; g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.fillStyle = '#578a34'; g.fillRect(0, 0, VW, VH);
        const side = cs * N; g.fillStyle = '#4a752c'; g.fillRect(ax - 5, ay - 5, side + 10, side + 10);
        g.fillStyle = '#aad751'; g.fillRect(ax, ay, side, side);

        g.save(); g.clip();
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if ((x + y) & 1) { g.fillStyle = '#a2d149'; g.fillRect(px(x), py(y), cs, cs); }
        g.restore();
        g.strokeStyle = 'rgba(110,255,190,0.35)'; g.lineWidth = 2; g.beginPath(); g.roundRect(ax, ay, side, side, 10); g.stroke();
                // walls and rocks are part of the background; bombs can remove rocks, so the key includes that
        if (cur) { const ob = obst(cur.mp); for (let i = 0; i < ob.length; i++) if (ob[i] && cur.rm.indexOf(i) < 0) rock(g, i % N, (i / N) | 0); }
      }
      const keyNow = () => VW + 'x' + VH + ':' + cur.mp + ':' + cur.rm.length;
      function rock(c, x, y) {
        const X = px(x), Y = py(y);
        c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(X + 2, Y + 3, cs, cs);
        c.fillStyle = '#6d7480'; c.fillRect(X + 0.5, Y + 0.5, cs - 1, cs - 1);
        c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(X + 1.5, Y + 1.5, cs - 3, Math.max(1.5, cs * 0.12));
      }
      function snakeDraw(pts, col, ghost, head, dir, now, boost, mg, name) {
        const w = cs * 0.8;
        c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; c.globalAlpha = ghost ? 0.45 : 1;
        const path = () => { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); };
        c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = w + 2; c.save(); c.translate(1.5, 2.5); path(); c.stroke(); c.restore();
        c.strokeStyle = shade(col, -0.55); c.lineWidth = w + 2; path(); c.stroke();
        c.strokeStyle = col; c.lineWidth = w; path(); c.stroke();
        c.strokeStyle = shade(col, -0.25); c.lineWidth = w * 0.9; c.setLineDash([cs * 0.12, cs * 0.5]); path(); c.stroke(); c.setLineDash([]);
        c.strokeStyle = shade(col, 0.55); c.globalAlpha = (ghost ? 0.45 : 1) * 0.55; c.lineWidth = w * 0.26; c.save(); c.translate(-w * 0.14, -w * 0.18); path(); c.stroke(); c.restore();
        c.globalAlpha = ghost ? 0.45 : 1;
        // head
        const hx = head[0], hy = head[1], a = dir * 1.5708 - 1.5708;
        c.save(); c.translate(hx, hy); c.rotate(a);
        c.fillStyle = col; c.beginPath(); c.ellipse(cs * 0.08, 0, cs * 0.52, cs * 0.44, 0, 0, 6.283); c.fill(); c.strokeStyle = shade(col, -0.55); c.lineWidth = 1.4; c.stroke();
        c.fillStyle = '#10150f'; c.beginPath(); c.ellipse(cs * 0.2, -cs * 0.2, cs * 0.06, cs * 0.14, 0.3, 0, 6.283); c.ellipse(cs * 0.2, cs * 0.2, cs * 0.06, cs * 0.14, -0.3, 0, 6.283); c.fill();
        c.fillStyle = '#ffe36b'; c.globalAlpha *= 0.85; c.beginPath(); c.arc(cs * 0.215, -cs * 0.2, cs * 0.025, 0, 6.283); c.arc(cs * 0.215, cs * 0.2, cs * 0.025, 0, 6.283); c.fill(); c.globalAlpha = ghost ? 0.45 : 1;
        if (((now / 600) | 0) % 3 === 0) { c.strokeStyle = '#ff5470'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(cs * 0.5, 0); c.lineTo(cs * 0.8, 0); c.moveTo(cs * 0.8, 0); c.lineTo(cs * 0.95, -cs * 0.1); c.moveTo(cs * 0.8, 0); c.lineTo(cs * 0.95, cs * 0.1); c.stroke(); }
        c.restore();
        if (mg) { c.strokeStyle = 'rgba(255,120,200,' + (0.35 + 0.25 * Math.sin(now / 120)) + ')'; c.lineWidth = 2; c.beginPath(); c.arc(hx, hy, cs * (1.6 + 0.3 * Math.sin(now / 150)), 0, 6.283); c.stroke(); }
        if (boost) { c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 2; const bx = -DX[dir], by = -DY[dir]; for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(hx + bx * cs * 0.7 + by * k * cs * 0.3, hy + by * cs * 0.7 + bx * k * cs * 0.3); c.lineTo(hx + bx * cs * 1.5 + by * k * cs * 0.3, hy + by * cs * 1.5 + bx * k * cs * 0.3); c.stroke(); } }
        c.restore();
      }
      function paintFood(g0, big) {
        const r = cs * (big ? 0.42 : 0.34);
        g0.fillStyle = 'rgba(0,0,0,0.35)'; g0.beginPath(); g0.ellipse(1.5, r * 0.9, r * 0.9, r * 0.4, 0, 0, 6.283); g0.fill();
        g0.fillStyle = big ? '#f2b705' : '#e7471d';
        g0.beginPath(); g0.arc(-r * 0.3, 0.1 * r, r * 0.82, 0, 6.283); g0.arc(r * 0.3, 0.1 * r, r * 0.82, 0, 6.283); g0.fill();
        g0.strokeStyle = '#6b4a1f'; g0.lineWidth = Math.max(1.5, r * 0.22); g0.beginPath(); g0.moveTo(0, -r * 0.5); g0.lineTo(r * 0.15, -r * 1.15); g0.stroke();
        g0.fillStyle = '#3f8f2f'; g0.beginPath(); g0.ellipse(r * 0.55, -r * 0.95, r * 0.42, r * 0.22, -0.4, 0, 6.283); g0.fill();
        g0.fillStyle = 'rgba(255,255,255,0.5)'; g0.beginPath(); g0.ellipse(-r * 0.45, -r * 0.2, r * 0.2, r * 0.13, -0.6, 0, 6.283); g0.fill();
      }
      function foodDraw(f, t) {
        if (!art) art = [0, 1].map((big) => sprite(cs * 2, cs * 2, dpr, (g) => paintFood(g, big)));
        c.drawImage(art[f[2] ? 1 : 0], px(f[0]) - cs / 2, py(f[1]) - cs / 2 + Math.sin(t * 3 + f[0] * 2) * cs * 0.05, cs * 2, cs * 2);
      }
      function powerDraw(q, t) {
        const X = px(q[0]) + cs / 2, Y = py(q[1]) + cs / 2, r = cs * 0.5, cl = ['#ffd23f', '#c9d6ff', '#ff7ac8', '#ff6a5a', '#9aa4b8'][q[2]];
        c.globalAlpha = 0.22; c.fillStyle = cl; c.beginPath(); c.arc(X, Y, r * (1.6 + Math.sin(t * 4) * 0.2), 0, 6.283); c.fill(); c.globalAlpha = 1;
        c.fillStyle = '#0b1612'; c.beginPath(); for (let k = 0; k < 6; k++) { const a = k * 1.0472 + 0.5236; c.lineTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); } c.closePath(); c.fill(); c.strokeStyle = cl; c.lineWidth = 2; c.stroke();
        c.strokeStyle = cl; c.fillStyle = cl; c.lineWidth = 1.8; c.lineCap = 'round'; c.lineJoin = 'round'; const u = r * 0.5;
        if (q[2] === 0) { c.beginPath(); c.moveTo(X - u, Y - u); c.lineTo(X, Y); c.lineTo(X - u, Y + u); c.moveTo(X, Y - u); c.lineTo(X + u, Y); c.lineTo(X, Y + u); c.stroke(); }
        else if (q[2] === 1) { c.globalAlpha = 0.5; c.beginPath(); c.arc(X, Y, u, 0, 6.283); c.fill(); c.globalAlpha = 1; c.setLineDash([2, 3]); c.stroke(); c.setLineDash([]); }
        else if (q[2] === 2) { c.beginPath(); c.moveTo(X - u, Y - u); c.lineTo(X - u, Y + u * 0.2); c.arc(X, Y + u * 0.2, u, Math.PI, 0, true); c.lineTo(X + u, Y - u); c.stroke(); }
        else if (q[2] === 3) { c.beginPath(); c.moveTo(X - u, Y - u); c.lineTo(X - u * 0.2, Y - u * 0.2); c.moveTo(X + u, Y - u); c.lineTo(X + u * 0.2, Y - u * 0.2); c.moveTo(X - u, Y + u); c.lineTo(X - u * 0.2, Y + u * 0.2); c.moveTo(X + u, Y + u); c.lineTo(X + u * 0.2, Y + u * 0.2); c.stroke(); }
        else { c.beginPath(); c.arc(X, Y + u * 0.2, u * 0.75, 0, 6.283); c.fill(); c.beginPath(); c.moveTo(X + u * 0.4, Y - u * 0.4); c.quadraticCurveTo(X + u, Y - u, X + u * 0.9, Y - u * 1.3); c.stroke(); }
      }
      const lerp = (a, b, t) => a + (b - a) * t;
      let raf = 0, dead = false, lastT = performance.now();
      function frame(now) {
        if (dead) return; raf = requestAnimationFrame(frame);
        const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now; clock += dt;
        const fr0 = sm.at(now);
        if (!cur || !fr0) { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#578a34'; c.fillRect(0, 0, VW, VH); return; }
        // entities come from one smoothed snapshot, advanced by the time since it
        const late = fr0.t >= 1, view = late ? fr0.b : fr0.a, ahead = (late ? fr0.t - 1 : fr0.t) / 30;
        if (bgKey !== keyNow()) drawBg();
        c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(bgc, 0, 0);
        shake = Math.max(0, shake - dt * 22);
        c.setTransform(dpr, 0, 0, dpr, (Math.random() - 0.5) * shake * dpr, (Math.random() - 0.5) * shake * dpr);
        const side = cs * N, t = now / 1000;
        // shrink band
        if (cur.sh > 0) { const b = cur.sh * cs; c.fillStyle = 'rgba(190,30,50,' + (0.5 + Math.sin(t * 5) * 0.1) + ')'; c.beginPath(); c.rect(ax, ay, side, side); c.rect(ax + b, ay + b, side - 2 * b, side - 2 * b); c.fill('evenodd'); c.strokeStyle = '#ff6a6a'; c.lineWidth = 2; c.strokeRect(ax + b, ay + b, side - 2 * b, side - 2 * b); }
        else if (cur.cl && cur.rd >= 2 && !cur.solo && cur.tm > 18 && cur.tm < 22 && cur.cd <= 0) { c.strokeStyle = 'rgba(255,90,90,' + (0.4 + Math.sin(t * 10) * 0.3) + ')'; c.lineWidth = 3; c.strokeRect(ax + 1, ay + 1, side - 2, side - 2); }
        view.fd.forEach((f) => foodDraw(f, t)); view.pw.forEach((q) => powerDraw(q, t));
        cur.bm.forEach((b) => { const X = px(b[0]) + cs / 2, Y = py(b[1]) + cs / 2, r = cs * 0.45; c.fillStyle = '#2a2e38'; c.beginPath(); c.arc(X, Y, r, 0, 6.283); c.fill(); c.strokeStyle = (((b[2] * 6) | 0) & 1) ? '#ff5a3a' : '#ffc23a'; c.lineWidth = 2; c.beginPath(); c.arc(X, Y, r + 3 + Math.sin(t * 12) * 1.5, 0, 6.283); c.stroke(); c.fillStyle = '#ff5a3a'; c.beginPath(); c.arc(X, Y - r, 2.5, 0, 6.283); c.fill(); });
        // snakes
        view.sn.forEach((s, i) => {
          if (!s.al) return;
          const ivs = (s.sp > 0 ? FAST : BASE) * (view.sf || 1), fr = clamp(s.f + (view.cd > 0 ? 0 : ahead / ivs), 0, 1.0), cells = [[s.x, s.y]]; let x = s.x, y = s.y;
          for (let k = 0; k < s.b.length; k++) { const d = s.b.charCodeAt(k) - 48; x += DX[d]; y += DY[d]; cells.push([x, y]); }
          const last = s.b.length ? s.b.charCodeAt(s.b.length - 1) - 48 : (s.d + 2) % 4;
          cells.push([x + DX[last], y + DY[last]]);
          const pts = []; for (let k = 0; k < cells.length - 1; k++) pts.push([px(lerp(cells[k + 1][0], cells[k][0], fr) + 0.5), py(lerp(cells[k + 1][1], cells[k][1], fr) + 0.5)]);
          let face = s.d;
          if (i === me && want) { if (cur.sn[me].d === want.d || now - want.t > 500) want = null; else face = want.d; }
          snakeDraw(pts, cols(i), s.gh > 0, pts[0], face, now, s.sp > 0, s.mg > 0, nm(i));
          if (face !== s.d) { // a chevron where the head is about to go
            const hx = pts[0][0] + DX[face] * cs * 1.1, hy = pts[0][1] + DY[face] * cs * 1.1, ux = DX[face] * cs * 0.35, uy = DY[face] * cs * 0.35;
            c.strokeStyle = '#fff'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(hx - ux - uy, hy - uy + ux); c.lineTo(hx, hy); c.lineTo(hx - ux + uy, hy - uy - ux); c.stroke();
          }
          if (Math.random() < dt * 8 && s.sp > 0) spark(pts[0][0], pts[0][1], '#fff', 1, 40);
        });
        for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.l -= dt * 1.8; if (q.l <= 0) { parts.splice(i, 1); continue; } q.x += q.u * dt; q.y += q.v * dt; q.u *= 1 - 2.5 * dt; q.v *= 1 - 2.5 * dt; c.globalAlpha = q.l; c.fillStyle = q.col; c.beginPath(); c.arc(q.x, q.y, q.r, 0, 6.283); c.fill(); }
        c.globalAlpha = 1; c.setTransform(dpr, 0, 0, dpr, 0, 0);
        // HUD
        const n = cur.sn.length, cw = Math.min(120, (VW - 16) / n); c.textBaseline = 'middle';
        for (let i = 0; i < n; i++) {
          const s = cur.sn[i], x = VW / 2 - cw * n / 2 + cw * i + cw / 2, y = Math.min(30, ay * 0.55);
          c.globalAlpha = s.al ? 1 : 0.4; c.fillStyle = cols(i); c.beginPath(); c.arc(x - cw * 0.38, y, 7, 0, 6.283); c.fill();
          c.fillStyle = '#fff'; c.textAlign = 'left'; c.font = '800 16px ui-sans-serif,system-ui,sans-serif'; c.fillText(String(s.ln || 1), x - cw * 0.38 + 12, y - 6);
          c.font = '600 10px ui-sans-serif,system-ui,sans-serif'; c.globalAlpha *= 0.75; c.fillText(nm(i).slice(0, 8) + (cur.solo ? '' : '  ' + cur.sc[i]), x - cw * 0.38 + 12, y + 9);
        }
        c.globalAlpha = 0.85; c.textAlign = 'right'; c.fillStyle = '#fff'; c.font = '700 12px ui-sans-serif,system-ui,sans-serif'; c.fillText(String(Math.max(0, Math.ceil(LIM - cur.tm))), VW - 10, 12); c.globalAlpha = 1;
        if (me < 0 && (cur.cd > 0 || cur.rd === 1 && cur.tm < 3) && !matchMedia('(pointer: coarse)').matches) {
          c.textAlign = 'center'; c.font = '700 15px ui-sans-serif,system-ui,sans-serif';
          for (let i = 0; i < n; i++) {
            const msg = nm(i).slice(0, 10) + ':  ' + KEYNAME[i], y = ay + side - 20 - (n - 1 - i) * 30, w = c.measureText(msg).width + 28;
            c.fillStyle = 'rgba(10,14,20,0.86)'; c.fillRect(VW / 2 - w / 2, y - 13, w, 26); c.fillStyle = cols(i); c.fillRect(VW / 2 - w / 2, y - 13, 5, 26); c.fillStyle = '#fff'; c.fillText(msg, VW / 2, y);
          }
        }
        if (me < 0 && n > 1 && matchMedia('(pointer: coarse)').matches) { c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 1; for (let i = 1; i < n; i++) { c.beginPath(); c.moveTo(VW / n * i, ay); c.lineTo(VW / n * i, ay + side); c.stroke(); } }
        c.textAlign = 'center';
        if (cur.cd > 0) {
          const nn = Math.ceil(cur.cd), fr = nn - cur.cd, s2 = 1 + Math.max(0, 0.35 - fr) * 1.2; c.save(); c.translate(VW / 2, ay + side / 2); c.scale(s2, s2); c.font = '900 ' + side * 0.3 + 'px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = '#fff'; c.strokeStyle = '#16a34a'; c.lineWidth = 6; c.strokeText(String(Math.min(3, nn)), 0, 0); c.fillText(String(Math.min(3, nn)), 0, 0); c.restore();
          if (me >= 0) { c.globalAlpha = 1; c.fillStyle = '#fff'; c.font = '700 14px ui-sans-serif,system-ui,sans-serif'; c.fillText(matchMedia('(pointer: coarse)').matches ? 'Swipe the way you want to go' : 'Arrow keys or WASD to turn', VW / 2, ay + side + Math.min(14, (VH - ay - side) / 2)); c.globalAlpha = 1; }
        }
        if (flash > 0 && cur.cd <= 2.6) { flash -= dt; c.globalAlpha = Math.min(1, flash * 2); c.font = '900 ' + Math.min(VW, VH) * 0.07 + 'px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = '#fff'; c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 4; c.strokeText(flashTxt, VW / 2, ay + side * 0.35); c.fillText(flashTxt, VW / 2, ay + side * 0.35); c.globalAlpha = 1; }
        if (cur.er >= 0 && !cur.ov) { c.font = '900 ' + Math.min(VW, VH) * 0.065 + 'px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = '#fff'; c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 4; const rt = cur.rw >= 0 ? nm(cur.rw) + ' wins the round' : 'Draw round'; c.strokeText(rt, VW / 2, ay + side / 2); c.fillText(rt, VW / 2, ay + side / 2); }
      }
      raf = requestAnimationFrame(frame);
      return { destroy() { dead = true; cancelAnimationFrame(raf); window.removeEventListener('keydown', kd); if (root.parentNode) root.parentNode.removeChild(root); } };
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
  y: 'Snake length (0 = crashed)', x: 'Match time', every: 500,
  sample: s => s.sn.map(p => (p.al ? p.ln : 0)),
  watch: (s, prev, h) => { s.sn.forEach((p, i) => { h.top('long', i, p.ln); if (prev && !p.al && prev.sn[i].al) h.bump('crash', i, 1); }); },
  stats: (s, r) => [['Match time', r.time], [r.my('longest'), r.of('long', r.who)], [r.my('rounds won'), s.sc[r.who]], [r.my('crashes'), r.of('crash', r.who)]]
});
})();
