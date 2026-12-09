/* Tank Duel: top-down tank battle. Twin-stick on phones, WASD + mouse on desktop. 12 arenas, 5 pickups, best-of rounds. */
(function () {
  'use strict';
  Arcade.css(`
.g-tank-duel{position:relative;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:#0d1117;margin:0 auto}
.g-tank-duel canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
`);

  const TS = 40, GW = 24, GH = 14, W = TS * GW, H = TS * GH, R = 13, SPD = 125, MAXSH = 22;
  const PCOL = ['#3b82f6', '#ef4444', '#eab308', '#22c55e'];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const angd = (a, b) => { let d = (b - a) % 6.28319; if (d > 3.14159) d -= 6.28319; if (d < -3.14159) d += 6.28319; return d; };
  function hash(a) { const x = Math.sin(a * 78.233 + 1.7) * 43758.5453; return x - Math.floor(x); }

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

  // Quarter-arena designs: rows 1..6, 11 columns inside the border, mirrored to the full 24x14 grid. # steel, b brick.
  // The last row and column are the middle of the arena; the 4x4 corner next to each spawn is always left open.
  const DES = [
    // 1 Gatepost: a steel post in the middle, brick cover on the way in
    ['', '', '......bb...', '......b....', '..bb......#', '..........#'],
    // 2 Four Blocks: solid cover, one big block to fight around
    ['', '.....##....', '.....##....', '', '.##......##', '.##......##'],
    // 3 Brickworks: a brick shell you shoot your way through
    ['', '', '.....bbbb..', '.....b.....', '..bb.b...##', '.....b.....'],
    // 4 Bunkers: two strongpoints and a split center
    ['.....#.....', '.....#.....', '.....b...bb', '', '.##b.....#b', '.........#b'],
    // 5 Three Lanes: long walls, with brick plugs in the middle
    ['', '', '', '....#####.b', '', '..bb.....##'],
    // 6 Diamond: a broken ring round the middle
    ['', '..........#', '........##.', '......bb...', '....##.....', '...#.....bb'],
    // 7 Courtyard: one room, four doors
    ['', '', '.......###.', '.......#...', '..bb...#...', '.........b.'],
    // 8 The Divide: a wall down the middle with two open ends and brick windows
    ['..........#', '', '..........b', '......##..b', '..........#', '..##......#'],
    // 9 Switchback: staggered walls that force a weaving route
    ['....#......', '....#...b..', '....#...b..', '........b..', '..###...b.#', '..........#'],
    // 10 Pillar Field: even rows of posts
    ['', '....b..#..b', '', '', '.#..#..b..#', ''],
    // 11 Corridors: slats that make firing alleys
    ['', '......####.', '', '.....bbbb..', '', '..####...bb'],
    // 12 Stronghold: a walled prize position in the middle
    ['.......b...', '.......b...', '', '......##...', '...b..#..bb', '...b.....b#']
  ];
  const LC = {};
  function layout(ar) {
    ar = clamp(ar | 0 || 1, 1, 12);
    if (LC[ar]) return LC[ar];
    const rows = ['############'].concat(DES[ar - 1].map((s) => ('#' + s + '...........').slice(0, 12)));
    const g = [], bi = {}, bricks = [], free = [];
    for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW; cx++) {
      let ch = rows[Math.min(cy, GH - 1 - cy)][Math.min(cx, GW - 1 - cx)];
      if (cx === 0 || cy === 0 || cx === GW - 1 || cy === GH - 1) ch = '#';
      if ((cx >= 1 && cx <= 4 || cx >= GW - 5 && cx <= GW - 2) && (cy >= 1 && cy <= 4 || cy >= GH - 5 && cy <= GH - 2)) ch = '.';
      if (cx === 0 || cy === 0 || cx === GW - 1 || cy === GH - 1) ch = '#';
      const i = cy * GW + cx; g.push(ch);
      if (ch === 'b') { bi[i] = bricks.length; bricks.push(i); }
      if (ch === '.' && (cx > 4 && cx < GW - 5 || cy > 4 && cy < GH - 5)) free.push(i);
    }
    return (LC[ar] = { g: g, bi: bi, bricks: bricks, free: free });
  }
  const SPAWN = [[2, 2], [21, 11], [21, 2], [2, 11]];
  const cellOf = (v) => Math.floor(v / TS);
  function solidCell(S, L, cx, cy) {
    if (cx < 0 || cy < 0 || cx >= GW || cy >= GH) return 1;
    const i = cy * GW + cx, ch = L.g[i];
    if (ch === '#') return 1;
    if (ch === 'b') return S.bw.charCodeAt(L.bi[i]) > 48 ? 2 : 0;
    return 0;
  }
  function pushOut(S, L, o, r) {
    for (let it = 0; it < 2; it++) {
      const x0 = cellOf(o.x - r), x1 = cellOf(o.x + r), y0 = cellOf(o.y - r), y1 = cellOf(o.y + r);
      for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
        if (!solidCell(S, L, cx, cy)) continue;
        const nx = clamp(o.x, cx * TS, cx * TS + TS), ny = clamp(o.y, cy * TS, cy * TS + TS), dx = o.x - nx, dy = o.y - ny, d2 = dx * dx + dy * dy;
        if (d2 >= r * r) continue;
        if (d2 < 1e-6) { o.x += 0.5; continue; }
        const d = Math.sqrt(d2); o.x = nx + dx / d * r; o.y = ny + dy / d * r;
      }
    }
  }
  function los(S, L, x0, y0, x1, y1) {
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 8);
    for (let i = 1; i < n; i++) { const t = i / n; if (solidCell(S, L, cellOf(x0 + (x1 - x0) * t), cellOf(y0 + (y1 - y0) * t))) return false; }
    return true;
  }
  function rnd(S) { S.rs = (Math.imul(S.rs, 1664525) + 1013904223) >>> 0; return S.rs / 4294967296; }
  function ev(S, ty, x, y, p) { S.en++; S.ev.push([S.en, ty, Math.round(x), Math.round(y), p == null ? -1 : p]); if (S.ev.length > 7) S.ev.shift(); }

  function startRound(S) {
    const opt = S.ar0;
    let ar = opt;
    if (!opt) { do { ar = 1 + Math.floor(rnd(S) * 12); } while (ar === S.ar && S.rd > 1); }
    S.ar = ar; const L = layout(ar);
    S.bw = '2'.repeat(L.bricks.length); S.sh = []; S.mn = []; S.pu = []; S.cd = 2.6; S.tm = 0; S.pt = 4; S.er = -1; S.rw = -1;
    S.T.forEach((T, i) => {
      const sp = SPAWN[i % 4], x = sp[0] * TS + TS / 2, y = sp[1] * TS + TS / 2;
      Object.assign(T, { x: x, y: y, a: Math.atan2(H / 2 - y, W / 2 - x), h: 0, al: 1, w: 0, am: 0, sd: 0, sp: 0, rl: 0, mx: 0, my: 0, ax: 0, ay: 0, f: 0 });
      T.h = T.a;
    });
  }
  function killTank(S, T, i) { T.al = 0; T.mx = 0; T.my = 0; T.f = 0; ev(S, 5, T.x, T.y, i); }
  function hurt(S, T, i) { if (T.sd) { T.sd = 0; ev(S, 8, T.x, T.y, i); return; } killTank(S, T, i); }
  function dmgBrick(S, L, cx, cy, d) {
    const i = cy * GW + cx, k = L.bi[i]; if (k == null) return;
    const c = Math.max(0, S.bw.charCodeAt(k) - 48 - d); if (c === S.bw.charCodeAt(k) - 48) return;
    S.bw = S.bw.slice(0, k) + c + S.bw.slice(k + 1);
    ev(S, c ? 3 : 4, cx * TS + TS / 2, cy * TS + TS / 2);
  }
  function explode(S, L, x, y, r) {
    ev(S, 6, x, y, r);
    S.T.forEach((T, i) => { if (T.al && Math.hypot(T.x - x, T.y - y) < r + R * 0.6) hurt(S, T, i); });
    for (let cy = cellOf(y - r); cy <= cellOf(y + r); cy++) for (let cx = cellOf(x - r); cx <= cellOf(x + r); cx++) {
      const nx = clamp(x, cx * TS, cx * TS + TS), ny = clamp(y, cy * TS, cy * TS + TS);
      if (Math.hypot(nx - x, ny - y) < r && solidCell(S, L, cx, cy) === 2) dmgBrick(S, L, cx, cy, 2);
    }
    S.mn.forEach((m) => { if (m[3] > 0.05 && Math.hypot(m[0] - x, m[1] - y) < r) m[3] = 0.05; });
  }
  function fire(S, T, i) {
    const dx = Math.cos(T.a), dy = Math.sin(T.a), mx = T.x + dx * 20, my = T.y + dy * 20;
    if (S.sh.length > MAXSH - 5) return;
    if (T.w === 0) {
      let n = 0; S.sh.forEach((s) => { if (s[4] === i && s[5] === 0) n++; });
      if (n >= 3) return;
      S.sh.push([mx, my, dx * 300, dy * 300, i, 0, S.bn, 0]); T.rl = 0.42; ev(S, 1, mx, my, i);
    } else if (T.w === 1) {
      for (let k = -2; k <= 2; k++) { const a = T.a + k * 0.11 + (rnd(S) - 0.5) * 0.05; S.sh.push([mx, my, Math.cos(a) * 470, Math.sin(a) * 470, i, 1, 0, 0]); }
      T.rl = 0.75; T.am--; ev(S, 1, mx, my, i);
    } else if (T.w === 2) {
      S.sh.push([mx, my, dx * 250, dy * 250, i, 2, 0, 0]); T.rl = 0.9; T.am--; ev(S, 1, mx, my, i);
    } else if (T.w === 3) {
      if (S.mn.length >= 6) return;
      S.mn.push([T.x, T.y, i, 1]); T.rl = 0.5; T.am--; ev(S, 9, T.x, T.y, i);
    }
    if (T.am <= 0 && T.w) { T.w = 0; T.am = 0; }
  }

  function substep(S, L, h) {
    // tanks
    S.T.forEach((T, i) => {
      if (!T.al) return;
      T.sp = Math.max(0, T.sp - h); T.rl = Math.max(0, T.rl - h);
      let mx = T.mx, my = T.my; const m = Math.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
      const sp = SPD * (T.sp > 0 ? 1.55 : 1);
      if (m > 0.05) { T.h += angd(T.h, Math.atan2(my, mx)) * Math.min(1, h * 14); }
      T.x += mx * sp * h; T.y += my * sp * h; pushOut(S, L, T, R);
      if (T.ax || T.ay) T.a += clamp(angd(T.a, Math.atan2(T.ay, T.ax)), -15 * h, 15 * h);
      if (T.f && T.rl <= 0) fire(S, T, i);
      for (let k = 0; k < S.pu.length; k++) {
        const q = S.pu[k]; if (Math.hypot(q[0] - T.x, q[1] - T.y) < R + 12) {
          if (q[2] <= 3) { T.w = q[2]; T.am = q[2] === 1 ? 4 : q[2] === 2 ? 3 : 3; } else if (q[2] === 4) T.sd = 1; else T.sp = 7;
          ev(S, 7, q[0], q[1], i); S.pu.splice(k, 1); break;
        }
      }
    });
    for (let a = 0; a < S.T.length; a++) for (let b = a + 1; b < S.T.length; b++) {
      const A = S.T[a], B = S.T[b]; if (!A.al || !B.al) continue;
      const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy);
      if (d < R * 2 && d > 0.01) { const p = (R * 2 - d) / 2; A.x -= dx / d * p; A.y -= dy / d * p; B.x += dx / d * p; B.y += dy / d * p; }
    }
    // shells
    for (let i = S.sh.length - 1; i >= 0; i--) {
      const s = S.sh[i]; s[7] += h;
      if (s[5] === 2) { const sp = Math.hypot(s[2], s[3]); if (sp < 520) { s[2] *= 1 + 1.1 * h; s[3] *= 1 + 1.1 * h; } }
      const ox = s[0], oy = s[1]; s[0] += s[2] * h; s[1] += s[3] * h;
      let dead = 0;
      if (s[5] === 1 && s[7] > 0.45) dead = 1;
      if (s[7] > 8) dead = 1;
      const cx = cellOf(s[0]), cy = cellOf(s[1]), sc = solidCell(S, L, cx, cy);
      if (!dead && sc) {
        if (s[5] === 2) { explode(S, L, ox, oy, 56); dead = 1; }
        else if (sc === 2) { dmgBrick(S, L, cx, cy, 1); dead = 1; ev(S, 2, ox, oy); }
        else if (s[5] === 0 && s[6] > 0) {
          s[6]--; const hx = solidCell(S, L, cellOf(s[0]), cellOf(oy)), hy = solidCell(S, L, cellOf(ox), cellOf(s[1]));
          if (hx && !hy) s[2] = -s[2]; else if (hy && !hx) s[3] = -s[3]; else { s[2] = -s[2]; s[3] = -s[3]; }
          s[0] = ox; s[1] = oy; ev(S, 2, ox, oy);
        } else { dead = 1; ev(S, 2, ox, oy); }
      }
      if (!dead) for (let k = 0; k < S.T.length; k++) {
        const T = S.T[k]; if (!T.al || (k === s[4] && s[7] < 0.12)) continue;
        if (Math.hypot(T.x - s[0], T.y - s[1]) < R + 3) {
          if (s[5] === 2) explode(S, L, s[0], s[1], 56); else hurt(S, T, k);
          dead = 1; break;
        }
      }
      if (dead) S.sh.splice(i, 1);
    }
    // mines
    for (let i = S.mn.length - 1; i >= 0; i--) {
      const m = S.mn[i]; m[3] = Math.max(0, m[3] - h);
      if (m[3] <= 0) {
        let go = 0; S.T.forEach((T) => { if (T.al && Math.hypot(T.x - m[0], T.y - m[1]) < 24) go = 1; });
        if (go || m[3] < 0) { S.mn.splice(i, 1); explode(S, L, m[0], m[1], 52); }
      }
    }
  }

  const BOTS = {
    1: { n: 10, err: 0.65, fr: 0.25, mv: 0.7, dodge: 0 }, 2: { n: 7, err: 0.38, fr: 0.45, mv: 0.9, dodge: 0 }, 3: { n: 5, err: 0.2, fr: 0.7, mv: 1, dodge: 1 },
    4: { n: 3, err: 0.09, fr: 0.85, mv: 1, dodge: 1 }, 5: { n: 2, err: 0.03, fr: 0.95, mv: 1, dodge: 1 }
  };
  function trace(S, L, x, y, a, tx, ty) { // cannon shell path with two bounces; true if it passes the target
    let dx = Math.cos(a) * 6, dy = Math.sin(a) * 6, b = 2;
    for (let i = 0; i < 230; i++) {
      const ox = x, oy = y; x += dx; y += dy;
      if (Math.hypot(tx - x, ty - y) < R + 2) return true;
      const sc = solidCell(S, L, cellOf(x), cellOf(y));
      if (sc === 2) return false;
      if (sc) { if (!b--) return false; const hx = solidCell(S, L, cellOf(x), cellOf(oy)), hy = solidCell(S, L, cellOf(ox), cellOf(y)); if (hx && !hy) dx = -dx; else if (hy && !hx) dy = -dy; else { dx = -dx; dy = -dy; } x = ox; y = oy; }
    }
    return false;
  }
  function distField(S, L, gx, gy, bricks) {
    const d = new Array(GW * GH).fill(999), q = [gy * GW + gx]; d[q[0]] = 0;
    for (let h = 0; h < q.length; h++) {
      const i = q[h], cx = i % GW, cy = (i / GW) | 0;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach((v) => {
        const nx = cx + v[0], ny = cy + v[1]; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) return;
        const s = solidCell(S, L, nx, ny); if (s === 1 || (s === 2 && !bricks)) return;
        const j = ny * GW + nx; if (d[j] > d[i] + 1) { d[j] = d[i] + 1; q.push(j); }
      });
    }
    return d;
  }

  const game = {
    id: 'tank-duel',
    title: 'Tank Duel',
    tagline: 'Bounce shells. Break walls. Win rounds.',
    how: 'Phone: left thumb drives, right thumb aims (push far to fire, or tap to shoot). Desktop: WASD or arrows to drive, mouse to aim, click or Space to fire. Cannon shells bounce twice. Grab shotgun, rocket, mine, shield and speed pickups. Last tank alive wins the round.',
    colors: ['#f97316', '#26180d'],
    cat: 'arcade',
    kind: 'realtime',
    players: { min: 2, max: 4 },
    modes: ['ai', 'local', 'party'],
    options: [
      { id: 'arena', label: 'Arena', hint: '1 to 12, or 0 for a random arena each round', type: 'number', min: 0, max: 12, default: 0 },
      { id: 'rounds', label: 'Best of', hint: 'First to win more than half of the rounds', type: 'select', choices: [{ v: 3, label: '3 rounds' }, { v: 5, label: '5 rounds' }, { v: 7, label: '7 rounds' }], default: 3 },
      { id: 'bounces', label: 'Shell bounces', type: 'select', choices: [{ v: 0, label: 'None' }, { v: 1, label: '1 bounce' }, { v: 2, label: '2 bounces' }, { v: 4, label: '4 bounces' }], default: 2 },
      { id: 'pickups', label: 'Pickups', hint: 'Shotgun, rockets, mines, shield and speed', type: 'toggle', default: true }
    ],

    cover() {
      return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
<defs>
<linearGradient id="tb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a2a1c"/><stop offset="1" stop-color="#150d07"/></linearGradient>
<linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb066"/><stop offset="0.5" stop-color="#f97316"/><stop offset="1" stop-color="#9a3a07"/></linearGradient>
<linearGradient id="tg2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fe9ff"/><stop offset="0.5" stop-color="#22a8d6"/><stop offset="1" stop-color="#0a4a6a"/></linearGradient>
<linearGradient id="tw" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a95a8"/><stop offset="1" stop-color="#454e60"/></linearGradient>
<radialGradient id="tf" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff6c8"/><stop offset="0.4" stop-color="#ffb43a"/><stop offset="1" stop-color="#ff5a1a" stop-opacity="0"/></radialGradient>
<filter id="ts" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="7"/></filter>
</defs>
<rect width="512" height="512" fill="url(#tb)"/>
<g stroke="#ffffff" stroke-opacity="0.05" stroke-width="2"><path d="M0 64H512M0 128H512M0 192H512M0 256H512M0 320H512M0 384H512M0 448H512M64 0V512M128 0V512M192 0V512M256 0V512M320 0V512M384 0V512M448 0V512"/></g>
<g fill="#000" opacity="0.28"><rect x="40" y="64" width="22" height="260" rx="3"/><rect x="70" y="64" width="22" height="260" rx="3"/></g>
<g><rect x="360" y="40" width="112" height="56" rx="6" fill="url(#tw)"/><rect x="360" y="40" width="112" height="10" rx="4" fill="#fff" opacity="0.25"/><rect x="360" y="100" width="56" height="56" rx="6" fill="url(#tw)"/><rect x="360" y="100" width="56" height="8" rx="4" fill="#fff" opacity="0.2"/>
<g fill="#b9683a"><rect x="424" y="108" width="48" height="24" rx="3"/><rect x="424" y="136" width="48" height="24" rx="3"/></g><path d="M424 120 l10 4 -8 6 6 6 -8 6" stroke="#2a1608" stroke-width="3" fill="none"/></g>
<path d="M300 300 C380 260 420 200 400 130" stroke="#ffe3b0" stroke-width="5" stroke-dasharray="2 14" stroke-linecap="round" fill="none" opacity="0.8"/>
<ellipse cx="170" cy="386" rx="126" ry="38" fill="#000" opacity="0.5" filter="url(#ts)"/>
<g transform="translate(170 340) rotate(-22)">
<rect x="-96" y="-66" width="192" height="30" rx="10" fill="#1d1812"/><rect x="-96" y="36" width="192" height="30" rx="10" fill="#1d1812"/>
<g stroke="#4a4136" stroke-width="3"><path d="M-80 -66V-36M-60 -66V-36M-40 -66V-36M-20 -66V-36M0 -66V-36M20 -66V-36M40 -66V-36M60 -66V-36M80 -66V-36M-80 36V66M-60 36V66M-40 36V66M-20 36V66M0 36V66M20 36V66M40 36V66M60 36V66M80 36V66"/></g>
<rect x="-84" y="-48" width="168" height="96" rx="20" fill="url(#tg)"/><rect x="-84" y="-48" width="168" height="96" rx="20" fill="none" stroke="#ffd2a4" stroke-opacity="0.7" stroke-width="3"/>
<path d="M-70 -34 Q0 -50 70 -34" stroke="#fff" stroke-opacity="0.45" stroke-width="5" fill="none" stroke-linecap="round"/>
<rect x="-6" y="-14" width="150" height="28" rx="10" fill="#8c3a08"/><rect x="104" y="-18" width="44" height="36" rx="6" fill="#5a2204"/><rect x="-6" y="-14" width="150" height="9" rx="4" fill="#ffc48a" opacity="0.6"/>
<circle cx="-4" cy="0" r="44" fill="url(#tg)"/><circle cx="-4" cy="0" r="44" fill="none" stroke="#ffe0bf" stroke-width="3" stroke-opacity="0.8"/><circle cx="-4" cy="0" r="22" fill="#a2420a"/><circle cx="-10" cy="-8" r="9" fill="#fff" opacity="0.35"/>
</g>
<circle cx="296" cy="244" r="46" fill="url(#tf)"/><circle cx="296" cy="244" r="12" fill="#fff"/>
<g transform="translate(392 390) rotate(160)"><rect x="-62" y="-40" width="124" height="80" rx="16" fill="url(#tg2)"/><rect x="-62" y="-40" width="124" height="80" rx="16" fill="none" stroke="#d6f6ff" stroke-opacity="0.7" stroke-width="3"/><rect x="0" y="-9" width="86" height="18" rx="6" fill="#0c5878"/><circle cx="0" cy="0" r="28" fill="url(#tg2)"/><circle cx="-6" cy="-6" r="7" fill="#fff" opacity="0.4"/></g>
</svg>`;
    },

    init(players, opts) {
      opts = opts || {};
      const ar0 = clamp(Math.round(+opts.arena) || 0, 0, 12), rounds = [3, 5, 7].indexOf(+opts.rounds) >= 0 ? +opts.rounds : 3;
      const S = {
        bn: [0, 1, 2, 4].indexOf(+opts.bounces) >= 0 && opts.bounces != null ? +opts.bounces : 2, pk: opts.pickups === false ? 0 : 1,
        ar0: ar0, ar: ar0 || 1, rd: 1, need: Math.ceil(rounds / 2), mr: rounds * 2 + 2, sc: players.map(() => 0), cd: 0, k: 0, en: 0, ev: [], rs: ((Math.random() * 4294967296) >>> 0) || 7,
        bw: '', sh: [], mn: [], pu: [], tm: 0, pt: 0, er: -1, rw: -1, ov: 0, w: -1,
        T: players.map(() => ({ x: 0, y: 0, a: 0, h: 0, al: 1, w: 0, am: 0, sd: 0, sp: 0, rl: 0, mx: 0, my: 0, ax: 0, ay: 0, f: 0 }))
      };
      if (opts.seed != null) S.rs = (+opts.seed * 2654435761 + 1) >>> 0;
      startRound(S);
      return S;
    },

    action(S, p, a) {
      if (!a || a.k !== 'in') return null;
      const i = (a.p >= 0 && a.p < S.T.length && a.p === (a.p | 0)) ? a.p : p, T = S.T[i];
      if (!T) return null;
      const n = (v) => (isFinite(+v) ? clamp(+v, -1, 1) : 0);
      T.mx = n(a.mx); T.my = n(a.my); T.ax = n(a.ax); T.ay = n(a.ay); T.f = a.f ? 1 : 0;
      return S;
    },

    tick(S, dt) {
      if (S.ov) return;
      dt = clamp(dt, 0, 0.1); S.k++;
      const L = layout(S.ar);
      if (S.cd > 0) { S.cd = Math.max(0, S.cd - dt); return; }
      const n = Math.max(1, Math.ceil(dt / (1 / 60))), h = dt / n;
      for (let i = 0; i < n; i++) substep(S, L, h);
      S.tm += dt;
      S.pt -= dt;
      if (S.pk && S.pt <= 0 && S.pu.length < 3 && L.free.length && S.er < 0) {
        S.pt = 6 + rnd(S) * 3; const c = L.free[Math.floor(rnd(S) * L.free.length)], ty = 1 + Math.floor(rnd(S) * 5);
        S.pu.push([(c % GW) * TS + TS / 2, ((c / GW) | 0) * TS + TS / 2, ty]);
      }
      if (S.er < 0) {
        const al = []; S.T.forEach((T, i) => { if (T.al) al.push(i); });
        if (al.length <= 1) { S.er = 1.8; S.rw = al.length ? al[0] : -1; }
        else if (S.tm > 70) { S.er = 1; S.rw = -1; }
      } else {
        S.er -= dt;
        if (S.er <= 0) {
          if (S.rw >= 0) S.sc[S.rw]++;
          const top = Math.max.apply(null, S.sc);
          if (top >= S.need || S.rd >= S.mr) {
            S.ov = 1; S.w = S.sc.filter((v) => v === top).length === 1 ? S.sc.indexOf(top) : -1;
          } else { S.rd++; startRound(S); }
        }
      }
    },

    ai(S, p, diff) {
      const me = S.T[p]; if (!me || !me.al || S.cd > 0 || S.ov) return null;
      const df = clamp(Math.round(diff) || 3, 1, 5), B = BOTS[df];
      if ((S.k + p * 3) % B.n) return null;
      const L = layout(S.ar), r = (i) => hash(S.k * 13.7 + p * 91.3 + i * 3.3);
      let tg = null, bd = 1e9, ti = -1;
      S.T.forEach((T, i) => { if (i !== p && T.al) { const d = Math.hypot(T.x - me.x, T.y - me.y); if (d < bd) { bd = d; tg = T; ti = i; } } });
      let mx = 0, my = 0, ax = Math.cos(me.a), ay = Math.sin(me.a), f = 0;
      if (tg) {
        const seen = los(S, L, me.x, me.y, tg.x, tg.y), mcx = cellOf(me.x), mcy = cellOf(me.y);
        let gx = cellOf(tg.x), gy = cellOf(tg.y), goPick = false;
        if (df >= 2 && S.pu.length && (!seen || bd > 260)) {
          let pb = 1e9, pq = null; S.pu.forEach((q) => { const d = Math.hypot(q[0] - me.x, q[1] - me.y); if (d < pb) { pb = d; pq = q; } });
          if (pq && pb < 280 + df * 40) { gx = cellOf(pq[0]); gy = cellOf(pq[1]); goPick = true; }
        }
        // movement
        if (seen && bd < 140 && !goPick) { mx = (me.x - tg.x) / bd; my = (me.y - tg.y) / bd; }
        else if (seen && df >= 3 && bd < 380 && !goPick) {
          const sg = ((S.k / 45 + p) | 0) % 2 ? 1 : -1, px = -(tg.y - me.y) / bd * sg, py = (tg.x - me.x) / bd * sg;
          mx = px; my = py;
          if (bd > 260) { mx += (tg.x - me.x) / bd * 0.6; my += (tg.y - me.y) / bd * 0.6; }
        } else {
          let d = distField(S, L, gx, gy, false), br = false;
          if (d[mcy * GW + mcx] >= 999) { d = distField(S, L, gx, gy, true); br = true; }
          let best = d[mcy * GW + mcx], bx = mcx, by = mcy;
          [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach((v) => { const nx = mcx + v[0], ny = mcy + v[1]; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) return; const dd = d[ny * GW + nx]; if (dd < best) { best = dd; bx = nx; by = ny; } });
          if (bx !== mcx || by !== mcy) {
            const tx = bx * TS + TS / 2, ty = by * TS + TS / 2, dd = Math.hypot(tx - me.x, ty - me.y) || 1;
            if (solidCell(S, L, bx, by) === 2) { ax = tx - me.x; ay = ty - me.y; f = 1; }
            else { mx = (tx - me.x) / dd; my = (ty - me.y) / dd; }
          }
        }
        // dodge shells
        if (B.dodge) {
          for (let i = 0; i < S.sh.length; i++) {
            const s = S.sh[i]; if (s[4] === p && s[7] < 0.3) continue;
            const sp = Math.hypot(s[2], s[3]), ux = s[2] / sp, uy = s[3] / sp, rx = me.x - s[0], ry = me.y - s[1], al = rx * ux + ry * uy, pe = rx * -uy + ry * ux;
            if (al > 0 && al < 190 && Math.abs(pe) < 26) { const sg = pe >= 0 ? 1 : -1; mx = -uy * sg; my = ux * sg; break; }
          }
        }
        mx *= B.mv; my *= B.mv;
        // aim and fire
        let aim = null;
        if (seen) {
          let px = tg.x, py = tg.y;
          if (df >= 5) { const t = bd / (me.w === 2 ? 400 : me.w === 1 ? 470 : 300); px += tg.mx * SPD * t * 0.8; py += tg.my * SPD * t * 0.8; }
          aim = Math.atan2(py - me.y, px - me.x) + (r(1) - 0.5) * 2 * B.err;
        } else if (df >= 4 && me.rl <= 0.2) {
          for (let k = 0; k < 28; k++) { const a = (k / 28) * 6.2832 + r(5) * 0.2; if (trace(S, L, me.x + Math.cos(a) * 18, me.y + Math.sin(a) * 18, a, tg.x, tg.y)) { aim = a; break; } }
        }
        if (aim != null) {
          ax = Math.cos(aim); ay = Math.sin(aim);
          const ok = Math.abs(angd(me.a, aim)) < 0.14 + B.err * 0.5;
          let want = ok && r(2) < B.fr;
          if (me.w === 1 && bd > 260) want = false;
          if (me.w === 3) want = bd < 150 && r(4) < 0.5;
          if (want) f = 1;
        } else if (!f && (mx || my)) { ax = mx; ay = my; }
        if (me.w === 3 && bd < 120 && df >= 3 && r(6) < 0.4) f = 1;
      }
      const q = (v) => Math.round(v * 100) / 100;
      mx = q(mx); my = q(my); ax = q(ax); ay = q(ay);
      if (mx === q(me.mx) && my === q(me.my) && ax === q(me.ax) && ay === q(me.ay) && f === me.f) return null;
      return { k: 'in', p: p, mx: mx, my: my, ax: ax, ay: ay, f: f };
    },

    redact(S) {
      const r1 = (x) => Math.round(x * 10) / 10, c = Object.assign({}, S);
      c.rs = 0; c.cd = Math.round(S.cd * 100) / 100; c.tm = Math.round(S.tm); c.pt = Math.round(S.pt); c.er = Math.round(S.er * 10) / 10;
      c.T = S.T.map((T) => ({ x: r1(T.x), y: r1(T.y), a: Math.round(T.a * 100) / 100, h: Math.round(T.h * 100) / 100, al: T.al, w: T.w, am: T.am, sd: T.sd, sp: Math.round(T.sp * 10) / 10, rl: Math.round(T.rl * 100) / 100, mx: Math.round(T.mx * 100) / 100, my: Math.round(T.my * 100) / 100, ax: 0, ay: 0, f: T.f }));
      c.sh = S.sh.map((s) => [r1(s[0]), r1(s[1]), Math.round(s[2]), Math.round(s[3]), s[4], s[5], s[6], Math.round(s[7] * 10) / 10]);
      c.mn = S.mn.map((m) => [Math.round(m[0]), Math.round(m[1]), m[2], Math.round(m[3] * 10) / 10]);
      c.pu = S.pu.map((q) => [Math.round(q[0]), Math.round(q[1]), q[2]]);
      return c;
    },

    result(S) {
      if (!S.ov) return null;
      const t = S.sc.join(' - ');
      if (S.w < 0) return { winner: null, draw: true, text: 'Draw ' + t, scores: S.sc.slice() };
      return { winner: S.w, draw: false, text: 'Rounds ' + t, scores: S.sc.slice() };
    },

    mount(el, ctx) {
      const D = document, root = D.createElement('div'); root.className = 'g-tank-duel';
      const cv = D.createElement('canvas'); root.appendChild(cv); el.appendChild(root);
      const c = cv.getContext('2d');
      const bgc = D.createElement('canvas'), bg = bgc.getContext('2d'), trc = D.createElement('canvas'), tr = trc.getContext('2d');
      trc.width = W; trc.height = H;
      let VW = 300, VH = 300, dpr = 1, Tm = [1, 0, 0, 1, 0, 0], sc = 1, rot = false, bgKey = '';
      const me = ctx.me, cols = (i) => (ctx.players && ctx.players[i] && ctx.players[i].color) || PCOL[i % 4];
      const nm = (i) => (ctx.name ? ctx.name(i) : 'P' + (i + 1));
      const nP = () => (ctx.players ? ctx.players.length : 2);
      function fit() {
        const sz = ctx.size || { w: el.clientWidth, h: el.clientHeight };
        VW = Math.max(120, sz.w | 0); VH = Math.max(120, sz.h | 0); dpr = Math.min(1.5, window.devicePixelRatio || 1, Math.max(1, Math.sqrt(14e5 / (VW * VH))));
        root.style.width = VW + 'px'; root.style.height = VH + 'px'; cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
        rot = VW < VH * 0.95;
        const pad = 14, hud = 36, tw = (rot ? H : W) + pad * 2, th = (rot ? W : H) + pad * 2 + hud;
        sc = Math.min(VW / tw, VH / th);
        const ox = (VW - (tw - pad * 2) * sc) / 2, oy = hud + (VH - hud - (th - pad * 2 - hud) * sc) / 2;
        Tm = rot ? [0, sc, -sc, 0, ox + sc * H, oy] : [sc, 0, 0, sc, ox, oy];
        bgKey = ''; art = null;
      }
      let art = null;
      const touch = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches) || (ctx.size && ctx.size.w < 600);
      fit(); if (ctx.onResize) ctx.onResize(fit);
      const toW = (sx, sy) => { const det = Tm[0] * Tm[3] - Tm[1] * Tm[2], X = sx - Tm[4], Y = sy - Tm[5]; return [(Tm[3] * X - Tm[2] * Y) / det, (-Tm[1] * X + Tm[0] * Y) / det]; };
      const dirW = (dx, dy) => { const det = Tm[0] * Tm[3] - Tm[1] * Tm[2]; return [(Tm[3] * dx - Tm[2] * dy) / det, (-Tm[1] * dx + Tm[0] * dy) / det]; };
      const toS = (x, y) => [Tm[0] * x + Tm[2] * y + Tm[4], Tm[1] * x + Tm[3] * y + Tm[5]];

      // ---- state/events ----
      let cur = null, lastEv = -1, lastRd = -1, lastCd = 9, shake = 0, flash = 0, flashTxt = '';
      const parts = [], rings = [], wrecks = [], lastPos = {};
      const spark = (x, y, col, n, sp, life) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = (0.3 + Math.random()) * sp; parts.push({ x: x, y: y, u: Math.cos(a) * s, v: Math.sin(a) * s, l: 1, d: 1 / (life || 0.6), col: col, r: 1.5 + Math.random() * 2.5, g: 0 }); } };
      const smoke = (x, y, n) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283; parts.push({ x: x, y: y, u: Math.cos(a) * 30, v: Math.sin(a) * 30 - 10, l: 1, d: 0.6, col: 'rgba(60,60,66,0.5)', r: 5 + Math.random() * 7, g: 1 }); } };
      function onEvents(s) {
        if (lastEv < 0) { lastEv = s.en; return; }
        for (const e of s.ev) {
          if (e[0] <= lastEv) continue; lastEv = e[0];
          const ty = e[1], x = e[2], y = e[3];
          if (ty === 1) { ctx.sfx('pop'); spark(x, y, '#ffd9a0', 4, 120, 0.3); }
          else if (ty === 2) { ctx.sfx('tick'); spark(x, y, '#ffe6b0', 4, 140, 0.3); }
          else if (ty === 3) { ctx.sfx('tap'); spark(x, y, '#c28a58', 6, 130, 0.5); }
          else if (ty === 4) { ctx.sfx('place'); spark(x, y, '#c28a58', 16, 200, 0.7); smoke(x, y, 4); }
          else if (ty === 5) { ctx.sfx(me < 0 || e[4] !== me ? 'good' : 'bad'); shake = 9; rings.push({ x: x, y: y, r: 6, m: 60, l: 1, col: '#ffb43a' }); spark(x, y, '#ffb43a', 30, 300, 0.8); smoke(x, y, 10); wrecks.push({ x: x, y: y, h: s.T[e[4]].h, a: s.T[e[4]].a, c: e[4] }); }
          else if (ty === 6) { ctx.sfx('whoosh'); shake = 7; rings.push({ x: x, y: y, r: 6, m: e[4] + 12, l: 1, col: '#ff9a3a' }); spark(x, y, '#ff9a3a', 20, 260, 0.6); smoke(x, y, 6); }
          else if (ty === 7) { ctx.sfx('good'); spark(x, y, '#fff', 10, 150, 0.5); }
          else if (ty === 8) { ctx.sfx('bad'); rings.push({ x: x, y: y, r: 10, m: 34, l: 1, col: '#7de8ff' }); }
          else if (ty === 9) { ctx.sfx('place'); }
        }
      }
      const sm = smoother();
      ctx.onState((s) => {
        cur = s; sm.push(s, performance.now());
        if (s.rd !== lastRd) { lastRd = s.rd; tr.clearRect(0, 0, W, H); wrecks.length = 0; flash = 1.6; flashTxt = 'Round ' + s.rd; lastEv = Math.max(lastEv, s.en); bgKey = ''; }
        onEvents(s);
        if (s.cd > 0) { const cc = Math.ceil(s.cd); if (cc !== lastCd && cc <= 3) ctx.sfx('tick'); lastCd = cc; } else lastCd = 0;
      });

      // ---- input ----
      const ptr = {}, kp = {}; let mouse = null, mouseDown = 0, lastSent = {}, pend = {};
      const inp = [0, 1, 2, 3].map(() => ({ mx: 0, my: 0, ax: 0, ay: 0, f: 0 }));
      const nz = () => nP();
      function zoneRect(p) {
        const n = nz();
        if (n <= 2) return { x0: p * VW / 2, x1: (p + 1) * VW / 2, y0: 0, y1: VH, left: p === 0 };
        const q = p % 2, t = p < 2 ? 1 : 0; return { x0: q * VW / 2, x1: (q + 1) * VW / 2, y0: t ? VH / 2 : 0, y1: t ? VH : VH / 2, left: q === 0 };
      }
      function btnPos(p) { const z = zoneRect(p); return [z.left ? z.x1 - 56 : z.x0 + 56, z.y1 - 56]; }
      function pick(e) {
        const rc = root.getBoundingClientRect(), x = e.clientX - rc.left, y = e.clientY - rc.top;
        if (me >= 0) return { p: me, role: x < VW / 2 ? 'm' : 'a', x: x, y: y };
        for (let p = 0; p < nz(); p++) { const z = zoneRect(p); if (x >= z.x0 && x < z.x1 && y >= z.y0 && y < z.y1) { const b = btnPos(p); return { p: p, role: Math.hypot(x - b[0], y - b[1]) < 44 ? 'b' : 'm', x: x, y: y }; } }
        return { p: 0, role: 'm', x: x, y: y };
      }
      function recompute() {
        for (let p = 0; p < 4; p++) { const q = inp[p]; q.tmx = 0; q.tmy = 0; q.tax = 0; q.tay = 0; q.tf = 0; q.aimSet = 0; }
        for (const id in ptr) {
          const t = ptr[id], q = inp[t.p], dx = t.x - t.ox, dy = t.y - t.oy, m = Math.min(1, Math.hypot(dx, dy) / 46), wv = dirW(dx, dy), wl = Math.hypot(wv[0], wv[1]) || 1;
          t.m = m;
          if (t.role === 'm') { if (m > 0.12) { q.tmx = wv[0] / wl * m; q.tmy = wv[1] / wl * m; if (me < 0) { q.tax = wv[0] / wl; q.tay = wv[1] / wl; q.aimSet = 1; } } }
          else if (t.role === 'a') { if (m > 0.25) { q.tax = wv[0] / wl; q.tay = wv[1] / wl; q.aimSet = 1; } if (m > 0.75) q.tf = 1; }
          else if (t.role === 'b') q.tf = 1;
        }
        for (let p = 0; p < 4; p++) {
          const q = inp[p], K = kp[p] || {};
          let kx = (K.r ? 1 : 0) - (K.l ? 1 : 0), ky = (K.d ? 1 : 0) - (K.u ? 1 : 0), km = Math.hypot(kx, ky);
          if (km) { kx /= km; ky /= km; }
          const mx = q.tmx || kx, my = q.tmy || ky;
          let ax = q.tax, ay = q.tay;
          if (!q.aimSet) {
            if (me >= 0 && mouse && cur && cur.T[me]) { ax = mouse[0] - cur.T[me].x; ay = mouse[1] - cur.T[me].y; }
            else if (km) { ax = kx; ay = ky; }
            else if (!q.aimSet && me < 0 && (mx || my)) { ax = mx; ay = my; }
          }
          const l = Math.hypot(ax, ay) || 1; ax /= l; ay /= l; if (!isFinite(ax)) { ax = 0; ay = 0; }
          const f = (q.tf || K.f || (me >= 0 && mouseDown) || performance.now() < (q.pu || 0)) ? 1 : 0;
          pend[p] = { mx: Math.round(mx * 100) / 100, my: Math.round(my * 100) / 100, ax: Math.round(ax * 100) / 100, ay: Math.round(ay * 100) / 100, f: f };
        }
      }
      root.addEventListener('pointerdown', (e) => {
        e.preventDefault(); if (e.pointerType === 'mouse') { mouseDown = 1; mouse = toW(e.clientX - root.getBoundingClientRect().left, e.clientY - root.getBoundingClientRect().top); recompute(); return; }
        const z = pick(e); z.ox = z.x; z.oy = z.y; z.t0 = performance.now(); ptr[e.pointerId] = z;
        try { root.setPointerCapture(e.pointerId); } catch (x) { } recompute();
      });
      root.addEventListener('pointermove', (e) => {
        const rc = root.getBoundingClientRect();
        if (e.pointerType === 'mouse') { mouse = toW(e.clientX - rc.left, e.clientY - rc.top); recompute(); return; }
        const t = ptr[e.pointerId]; if (!t) return; t.x = e.clientX - rc.left; t.y = e.clientY - rc.top; recompute();
      });
      const up = (e) => {
        if (e.pointerType === 'mouse') { mouseDown = 0; recompute(); return; }
        const t = ptr[e.pointerId];
        if (t && t.role === 'a' && performance.now() - t.t0 < 240 && Math.hypot(t.x - t.ox, t.y - t.oy) < 14) {
          inp[t.p].pu = performance.now() + 130; setTimeout(recompute, 140);
        }
        delete ptr[e.pointerId]; recompute();
      };
      root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up); root.addEventListener('contextmenu', (e) => e.preventDefault());
      const KM = me >= 0 ? [{ u: ['KeyW', 'ArrowUp'], d: ['KeyS', 'ArrowDown'], l: ['KeyA', 'ArrowLeft'], r: ['KeyD', 'ArrowRight'], f: ['Space', 'KeyF', 'Enter', 'ShiftLeft', 'ShiftRight'] }]
        : [{ u: ['KeyW'], d: ['KeyS'], l: ['KeyA'], r: ['KeyD'], f: ['Space', 'ShiftLeft', 'KeyF'] }, { u: ['ArrowUp'], d: ['ArrowDown'], l: ['ArrowLeft'], r: ['ArrowRight'], f: ['Enter', 'ShiftRight', 'Slash'] },
          { u: ['KeyI'], d: ['KeyK'], l: ['KeyJ'], r: ['KeyL'], f: ['KeyU'] }, { u: ['Numpad8'], d: ['Numpad5'], l: ['Numpad4'], r: ['Numpad6'], f: ['Numpad0'] }];
      function key(e, v) {
        let hit = 0;
        KM.forEach((m, i) => { const p = me >= 0 ? me : i; kp[p] = kp[p] || {}; ['u', 'd', 'l', 'r', 'f'].forEach((k) => { if (m[k].indexOf(e.code) >= 0) { kp[p][k] = v; hit = 1; } }); });
        if (hit) { e.preventDefault(); if (!e.repeat) { recompute(); if (me >= 0) flushNow(); } }
      }
      const kd = (e) => key(e, 1), ku = (e) => key(e, 0);
      window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
      const onBlur = () => { for (const p in kp) kp[p] = {}; mouseDown = 0; recompute(); };
      window.addEventListener('blur', onBlur);
      const KEYNAME = ['WASD, Space fires', 'Arrows, Enter fires', 'I J K L, U fires', 'Pad 8 4 5 6, 0 fires'];
      let muzzle = 0, wasF = 0, leadX = 0, leadY = 0;
      const flush = setInterval(() => { if (mouse && me >= 0) recompute(); flushNow(); }, 33);
      function flushNow() {
        for (const p in pend) {
          const q = pend[p], l = lastSent[p];
          if (l && l.mx === q.mx && l.my === q.my && l.f === q.f && Math.abs(l.ax - q.ax) < 0.04 && Math.abs(l.ay - q.ay) < 0.04) continue;
          if (me >= 0 && +p !== me) continue;
          lastSent[p] = q; ctx.send({ k: 'in', p: +p, mx: q.mx, my: q.my, ax: q.ax, ay: q.ay, f: q.f }, +p);
        }
      }

      // ---- drawing ----
      function drawBg() {
        bgc.width = cv.width; bgc.height = cv.height; const g = bg; g.setTransform(1, 0, 0, 1, 0, 0);
        const gr = g.createLinearGradient(0, 0, 0, bgc.height); gr.addColorStop(0, '#171d28'); gr.addColorStop(1, '#0b0f16'); g.fillStyle = gr; g.fillRect(0, 0, bgc.width, bgc.height);
        g.setTransform(Tm[0] * dpr, Tm[1] * dpr, Tm[2] * dpr, Tm[3] * dpr, Tm[4] * dpr, Tm[5] * dpr);
        g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.roundRect(-6, 2, W + 12, H + 14, 18); g.fill();
        const fg = g.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.6); fg.addColorStop(0, '#4a4636'); fg.addColorStop(1, '#2f2c23');
        g.fillStyle = fg; g.fillRect(0, 0, W, H);
        for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { if (((x + y) & 1)) { g.fillStyle = 'rgba(255,255,255,0.025)'; g.fillRect(x * TS, y * TS, TS, TS); } }
        g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 1; for (let i = 0; i < 160; i++) { const x = hash(i * 1.7) * W, y = hash(i * 3.3) * H; g.beginPath(); g.arc(x, y, 1 + hash(i) * 4, 0, 6.283); g.stroke(); }
        const L = layout(cur ? cur.ar : 1);
        for (let i = 0; i < L.g.length; i++) {
          if (L.g[i] !== '#') continue; const x = (i % GW) * TS, y = ((i / GW) | 0) * TS;
          g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + 3, y + 5, TS, TS);
          const sg = g.createLinearGradient(x, y, x + TS, y + TS); sg.addColorStop(0, '#9aa4b6'); sg.addColorStop(1, '#4b5468'); g.fillStyle = sg; g.fillRect(x, y, TS, TS);
          g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x, y, TS, 3); g.fillRect(x, y, 3, TS); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x, y + TS - 3, TS, 3); g.fillRect(x + TS - 3, y, 3, TS);
          g.fillStyle = 'rgba(20,24,34,0.55)'; [[8, 8], [TS - 8, 8], [8, TS - 8], [TS - 8, TS - 8]].forEach((q) => { g.beginPath(); g.arc(x + q[0], y + q[1], 2, 0, 6.283); g.fill(); });
        }
        bgKey = cur ? cur.ar + ':' + VW + 'x' + VH : '';
      }
      function paintBrick(c, x, y, hp) {
        c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x + 3, y + 5, TS, TS);
        const g = c.createLinearGradient(x, y, x, y + TS); g.addColorStop(0, '#d49a64'); g.addColorStop(1, '#8e5a34'); c.fillStyle = g; c.fillRect(x, y, TS, TS);
        c.strokeStyle = 'rgba(60,30,14,0.55)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y + 13); c.lineTo(x + TS, y + 13); c.moveTo(x, y + 26); c.lineTo(x + TS, y + 26); c.moveTo(x + 20, y); c.lineTo(x + 20, y + 13); c.moveTo(x + 10, y + 13); c.lineTo(x + 10, y + 26); c.moveTo(x + 30, y + 13); c.lineTo(x + 30, y + 26); c.moveTo(x + 20, y + 26); c.lineTo(x + 20, y + TS); c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(x, y, TS, 3);
        if (hp === 1) { c.strokeStyle = 'rgba(30,14,6,0.9)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 8, y + 4); c.lineTo(x + 18, y + 16); c.lineTo(x + 14, y + 24); c.lineTo(x + 26, y + 36); c.moveTo(x + 18, y + 16); c.lineTo(x + 32, y + 12); c.stroke(); }
      }
      function paintHull(g0, col) {
        g0.fillStyle = '#16140f'; g0.beginPath(); g0.roundRect(-17, -16, 34, 8, 3); g0.roundRect(-17, 8, 34, 8, 3); g0.fill();
        const g = g0.createLinearGradient(0, -12, 0, 12); g.addColorStop(0, shade(col, 0.4)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -0.4));
        g0.fillStyle = g; g0.beginPath(); g0.roundRect(-15, -11, 30, 22, 6); g0.fill();
        g0.strokeStyle = 'rgba(255,255,255,0.45)'; g0.lineWidth = 1.5; g0.stroke();
      }
      function paintTurret(g0, col) {
        const b = g0.createLinearGradient(0, -3, 0, 3); b.addColorStop(0, shade(col, 0.3)); b.addColorStop(1, shade(col, -0.5)); g0.fillStyle = b; g0.fillRect(2, -3.5, 24, 7);
        g0.fillStyle = '#1b1812'; g0.fillRect(22, -4.5, 5, 9);
        const t = g0.createRadialGradient(-3, -4, 1, 0, 0, 12); t.addColorStop(0, shade(col, 0.55)); t.addColorStop(0.6, col); t.addColorStop(1, shade(col, -0.45));
        g0.fillStyle = t; g0.beginPath(); g0.arc(0, 0, 10.5, 0, 6.283); g0.fill(); g0.strokeStyle = 'rgba(255,255,255,0.5)'; g0.lineWidth = 1.3; g0.stroke();
        g0.fillStyle = 'rgba(0,0,0,0.3)'; g0.beginPath(); g0.arc(2, 0, 3.5, 0, 6.283); g0.fill();
      }
      function makeArt() {
        const k = sc * dpr;
        art = {
          hull: [], turret: [], pick: [],
          brick: [1, 2].map((hp) => sprite(TS + 12, TS + 12, k, (g) => paintBrick(g, -TS / 2, -TS / 2, hp)))
        };
        for (let i = 0; i < nP(); i++) { art.hull.push(sprite(40, 40, k, (g) => paintHull(g, cols(i)))); art.turret.push(sprite(60, 30, k, (g) => paintTurret(g, cols(i)))); }
        for (let ty = 1; ty <= 5; ty++) art.pick[ty] = sprite(52, 52, k, (g) => paintPickup(g, ty));
      }
      function tank(x, y, hull, aim, i, sd, boost, tm) {
        c.save(); c.translate(x, y);
        c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(3, 5, 19, 15, hull, 0, 6.283); c.fill();
        c.save(); c.rotate(hull);
        c.drawImage(art.hull[i], -20, -20, 40, 40);
        c.strokeStyle = '#4a4538'; c.lineWidth = 2; c.beginPath(); for (let k = -16; k < 12; k += 5) { const o = ((tm * 40) % 5); c.moveTo(k + o, -16); c.lineTo(k + o, -11); c.moveTo(k + o, 11); c.lineTo(k + o, 16); } c.stroke();
        c.restore();
        c.rotate(aim); c.drawImage(art.turret[i], -30, -15, 60, 30);
        c.restore();
        if (sd) { c.save(); c.translate(x, y); const pu = 0.5 + Math.sin(tm * 6) * 0.15; c.strokeStyle = 'rgba(125,232,255,' + (0.5 + pu * 0.4) + ')'; c.lineWidth = 2.5; c.fillStyle = 'rgba(125,232,255,0.14)'; c.beginPath(); c.arc(0, 0, 22, 0, 6.283); c.fill(); c.stroke(); c.restore(); }
        if (boost) { c.save(); c.translate(x, y); c.rotate(hull + 3.14159); c.fillStyle = 'rgba(255,200,90,0.5)'; c.beginPath(); c.moveTo(14, -6); c.lineTo(34, 0); c.lineTo(14, 6); c.fill(); c.restore(); }
      }
      function shade(hex, k) { const n = parseInt(hex.slice(1), 16), f = (v) => Math.round(clamp(k < 0 ? v * (1 + k) : v + (255 - v) * k, 0, 255)); return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')'; }
      function pickup(q, t) {
        const bob = Math.sin(t * 3 + q[0]) * 2;
        c.drawImage(art.pick[q[2]], q[0] - 26, q[1] + bob - 26, 52, 52);
      }
      function paintPickup(c, ty) {
        const cl = ['', '#ff9a3a', '#ff5a5a', '#c9d1e0', '#7de8ff', '#7dff9a'][ty];
        c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(2, 12, 12, 5, 0, 0, 6.283); c.fill();
        const gl = c.createRadialGradient(0, 0, 4, 0, 0, 24); gl.addColorStop(0, cl + 'aa'); gl.addColorStop(1, cl + '00'); c.fillStyle = gl; c.beginPath(); c.arc(0, 0, 24, 0, 6.283); c.fill();
        c.fillStyle = '#10151e'; c.beginPath(); c.arc(0, 0, 13, 0, 6.283); c.fill(); c.strokeStyle = cl; c.lineWidth = 2.5; c.stroke();
        c.fillStyle = cl; c.strokeStyle = cl; c.lineWidth = 2; c.lineCap = 'round';
        if (ty === 1) { for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(-6, 0); c.lineTo(7, k * 5); c.stroke(); } }
        else if (ty === 2) { c.beginPath(); c.moveTo(-7, -3); c.lineTo(3, -3); c.lineTo(8, 0); c.lineTo(3, 3); c.lineTo(-7, 3); c.closePath(); c.fill(); }
        else if (ty === 3) { c.beginPath(); c.arc(0, 0, 5, 0, 6.283); c.fill(); for (let k = 0; k < 8; k++) { const a = k * 0.785; c.beginPath(); c.moveTo(Math.cos(a) * 5, Math.sin(a) * 5); c.lineTo(Math.cos(a) * 9, Math.sin(a) * 9); c.stroke(); } }
        else if (ty === 4) { c.beginPath(); c.moveTo(0, -8); c.lineTo(7, -5); c.lineTo(6, 3); c.lineTo(0, 8); c.lineTo(-6, 3); c.lineTo(-7, -5); c.closePath(); c.fill(); }
        else { c.beginPath(); c.moveTo(-7, -6); c.lineTo(0, 0); c.lineTo(-7, 6); c.moveTo(0, -6); c.lineTo(7, 0); c.lineTo(0, 6); c.stroke(); }
      }
      const lerp = (a, b, t) => a + (b - a) * t;
      let raf = 0, dead = false, lastT = performance.now(), clock = 0;
      function frame(now) {
        if (dead) return; raf = requestAnimationFrame(frame);
        const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now; clock += dt;
        c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#0d1117'; c.fillRect(0, 0, VW, VH);
        const fr = sm.at(now);
        if (!cur || !fr) return;
        if (!art) makeArt();
        const late = fr.t >= 1, view = late ? fr.b : fr.a, ahead = (late ? fr.t - 1 : fr.t) / 30;
        if (bgKey !== cur.ar + ':' + VW + 'x' + VH) drawBg();
        c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(bgc, 0, 0);
        const t = fr.a.rd === fr.b.rd ? fr.t : 1, A = fr.a, B = fr.b, L = layout(cur.ar);
        shake = Math.max(0, shake - dt * 24);
        c.setTransform(Tm[0] * dpr, Tm[1] * dpr, Tm[2] * dpr, Tm[3] * dpr, (Tm[4] + (Math.random() - 0.5) * shake) * dpr, (Tm[5] + (Math.random() - 0.5) * shake) * dpr);
        // treads
        B.T.forEach((T, i) => {
          const a = A.T[i] || T, x = lerp(a.x, T.x, t), y = lerp(a.y, T.y, t), lp = lastPos[i];
          if (T.al && lp && Math.hypot(x - lp[0], y - lp[1]) > 4 && Math.hypot(x - lp[0], y - lp[1]) < 40) {
            const h = Math.atan2(y - lp[1], x - lp[0]); tr.save(); tr.translate(x, y); tr.rotate(h); tr.fillStyle = 'rgba(15,12,8,0.3)'; tr.fillRect(-5, -14, 6, 5); tr.fillRect(-5, 9, 6, 5); tr.restore(); lastPos[i] = [x, y];
          } else if (!lp || !T.al || cur.cd > 0) lastPos[i] = [x, y];
        });
        c.drawImage(trc, 0, 0);
        wrecks.forEach((w) => { c.save(); c.translate(w.x, w.y); c.rotate(w.h); c.fillStyle = '#17140f'; c.beginPath(); c.roundRect(-16, -14, 32, 28, 6); c.fill(); c.fillStyle = '#2a251c'; c.beginPath(); c.arc(0, 0, 8, 0, 6.283); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 2; c.stroke(); c.restore(); });
        // bricks
        for (let k = 0; k < L.bricks.length; k++) { const hp = cur.bw.charCodeAt(k) - 48; if (hp > 0) { const i = L.bricks[k]; c.drawImage(art.brick[hp - 1], (i % GW) * TS - 6, ((i / GW) | 0) * TS - 6, TS + 12, TS + 12); } }
        // pickups and mines
        cur.pu.forEach((q) => pickup(q, clock));
        cur.mn.forEach((m) => {
          c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.arc(m[0] + 2, m[1] + 3, 10, 0, 6.283); c.fill();
          c.fillStyle = '#3a3f4a'; c.beginPath(); c.arc(m[0], m[1], 10, 0, 6.283); c.fill(); c.strokeStyle = '#8a92a2'; c.lineWidth = 1.5; c.stroke();
          const on = m[3] <= 0 && ((clock * 3) % 1) < 0.5; c.fillStyle = on ? '#ff4040' : '#5a2020'; c.beginPath(); c.arc(m[0], m[1], 3, 0, 6.283); c.fill(); if (on) { c.globalAlpha = 0.35; c.beginPath(); c.arc(m[0], m[1], 7, 0, 6.283); c.fill(); c.globalAlpha = 1; }
        });
        // tanks
        B.T.forEach((T, i) => {
          if (!T.al) return; const a = A.T[i] || T;
          let x = lerp(a.x, T.x, t), y = lerp(a.y, T.y, t), hu = a.h + angdL(a.h, T.h) * t, ai = a.a + angdL(a.a, T.a) * t;
          const q = i === me && cur.cd <= 0 ? pend[me] : null;
          if (q) { // my turret, tracks and muzzle answer my input without waiting for the host
            const k = Math.min(1, dt * 14);
            leadX += (q.mx * 11 - leadX) * k; leadY += (q.my * 11 - leadY) * k; x += leadX; y += leadY;
            if (q.ax || q.ay) ai = Math.atan2(q.ay, q.ax);
            if (q.mx || q.my) hu += angdL(hu, Math.atan2(q.my, q.mx)) * 0.35;
            if (q.f && !wasF) muzzle = clock + 0.09;
            wasF = q.f;
          }
          tank(x, y, hu, ai, i, T.sd, T.sp > 0, clock * (Math.hypot(T.mx, T.my) > 0.1 ? 1 : 0));
          if (i === me && clock < muzzle) { c.fillStyle = 'rgba(255,214,130,0.9)'; c.beginPath(); c.arc(x + Math.cos(ai) * 30, y + Math.sin(ai) * 30, 7, 0, 6.283); c.fill(); }
        });
        // shells
        view.sh.forEach((s) => {
          const x = s[0] + s[2] * ahead, y = s[1] + s[3] * ahead;
          const sp = Math.hypot(s[2], s[3]) || 1;
          if (s[5] === 2) { c.lineCap = 'round'; c.strokeStyle = 'rgba(255,110,30,0.35)'; c.lineWidth = 6; c.beginPath(); c.moveTo(x, y); c.lineTo(x - s[2] / sp * 26, y - s[3] / sp * 26); c.stroke(); c.strokeStyle = 'rgba(255,180,70,0.8)'; c.lineWidth = 4; c.beginPath(); c.moveTo(x, y); c.lineTo(x - s[2] / sp * 12, y - s[3] / sp * 12); c.stroke(); c.fillStyle = '#e8e8ee'; c.beginPath(); c.arc(x, y, 4.5, 0, 6.283); c.fill(); }
          else { c.strokeStyle = s[5] === 1 ? 'rgba(255,200,120,0.5)' : 'rgba(255,240,200,0.55)'; c.lineWidth = s[5] === 1 ? 2 : 3.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x - s[2] / sp * 12, y - s[3] / sp * 12); c.stroke(); c.fillStyle = '#fff6e0'; c.beginPath(); c.arc(x, y, s[5] === 1 ? 2.3 : 3.8, 0, 6.283); c.fill(); c.shadowBlur = 0; }
        });
        // rings and particles
        for (let i = rings.length - 1; i >= 0; i--) { const q = rings[i]; q.l -= dt * 2.2; if (q.l <= 0) { rings.splice(i, 1); continue; } q.r += (q.m - q.r) * Math.min(1, dt * 9); c.globalAlpha = q.l; c.strokeStyle = q.col; c.lineWidth = 4 * q.l; c.beginPath(); c.arc(q.x, q.y, q.r, 0, 6.283); c.stroke(); c.globalAlpha = q.l * 0.18; c.fillStyle = q.col; c.beginPath(); c.arc(q.x, q.y, q.r, 0, 6.283); c.fill(); }
        for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.l -= dt * q.d; if (q.l <= 0) { parts.splice(i, 1); continue; } q.x += q.u * dt; q.y += q.v * dt; q.u *= 1 - 2.2 * dt; q.v *= 1 - 2.2 * dt; c.globalAlpha = q.g ? q.l * 0.5 : q.l; c.fillStyle = q.col; c.beginPath(); c.arc(q.x, q.y, q.g ? q.r * (2 - q.l) : q.r, 0, 6.283); c.fill(); }
        c.globalAlpha = 1;
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        // HUD
        const n = cur.T.length, cw = Math.min(110, (VW - 20) / n);
        c.textBaseline = 'middle';
        for (let i = 0; i < n; i++) {
          const x = VW / 2 - cw * n / 2 + cw * i + cw / 2;
          c.globalAlpha = cur.T[i].al ? 1 : 0.45; c.fillStyle = cols(i); c.beginPath(); c.arc(x - cw * 0.3, 18, 7, 0, 6.283); c.fill();
          c.fillStyle = '#fff'; c.font = '800 17px ui-sans-serif,system-ui,sans-serif'; c.textAlign = 'left'; c.fillText(String(cur.sc[i]), x - cw * 0.3 + 12, 18);
          c.font = '600 10px ui-sans-serif,system-ui,sans-serif'; c.globalAlpha *= 0.7; c.fillText(nm(i).slice(0, 7), x - cw * 0.3 + 28, 18);
          if (cur.T[i].w) { c.globalAlpha = 0.9; c.fillStyle = '#ffd9a0'; c.fillText(['', 'S', 'R', 'M'][cur.T[i].w] + cur.T[i].am, x + cw * 0.3, 18); }
        }
        c.globalAlpha = 1;
        // sticks
        for (const id in ptr) {
          const q = ptr[id]; if (q.role === 'b') continue;
          const dx = q.x - q.ox, dy = q.y - q.oy, m = Math.min(46, Math.hypot(dx, dy)), a = Math.atan2(dy, dx);
          c.strokeStyle = q.role === 'a' ? 'rgba(255,170,90,0.6)' : 'rgba(255,255,255,0.45)'; c.lineWidth = 2; c.beginPath(); c.arc(q.ox, q.oy, 46, 0, 6.283); c.stroke();
          if (q.role === 'a') { c.strokeStyle = 'rgba(255,90,60,0.35)'; c.beginPath(); c.arc(q.ox, q.oy, 35, 0, 6.283); c.stroke(); }
          c.fillStyle = q.role === 'a' ? 'rgba(255,170,90,0.55)' : 'rgba(255,255,255,0.4)'; c.beginPath(); c.arc(q.ox + Math.cos(a) * m, q.oy + Math.sin(a) * m, 20, 0, 6.283); c.fill();
        }
        if (me < 0) { if (touch) for (let p = 0; p < nz(); p++) { const b = btnPos(p), z = zoneRect(p); c.strokeStyle = cols(p); c.globalAlpha = 0.45; c.lineWidth = 3; c.beginPath(); c.arc(b[0], b[1], 30, 0, 6.283); c.stroke(); c.fillStyle = cols(p); c.globalAlpha = 0.12; c.fill(); c.globalAlpha = 1; } }
        else {
          // resting thumb pads so the two controls are always visible
          if (touch) ['DRIVE', 'AIM / FIRE'].forEach((t, k) => {
            const side = k ? 'a' : 'm'; for (const id in ptr) if (ptr[id].role === side) return;
            const x = VW * (k ? 0.8 : 0.2), y = VH - 58; c.globalAlpha = 0.5; c.strokeStyle = k ? '#ffb060' : '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 38, 0, 6.283); c.stroke();
            c.fillStyle = c.strokeStyle; c.textAlign = 'center'; c.font = '700 11px ui-sans-serif,system-ui,sans-serif'; c.fillText(t, x, y); c.globalAlpha = 1;
          });
          if (cur.cd > 0 || cur.rd === 1 && cur.tm < 6) {
            c.textAlign = 'center'; c.fillStyle = '#fff'; c.strokeStyle = 'rgba(0,0,0,0.7)'; c.lineWidth = 4; c.font = '700 14px ui-sans-serif,system-ui,sans-serif';
            (touch ? ['Left thumb drives', 'Right thumb aims, push far to fire'] : ['WASD or arrows drive', 'Mouse aims, click or Space fires']).forEach((t, k) => { c.strokeText(t, VW / 2, VH * 0.66 + k * 20); c.fillText(t, VW / 2, VH * 0.66 + k * 20); });
          }
        }
        c.textAlign = 'center';
        if (me < 0 && cur.cd > 0 && !touch) {
          c.font = '700 15px ui-sans-serif,system-ui,sans-serif';
          for (let i = 0; i < nz(); i++) {
            const msg = nm(i).slice(0, 10) + ':  ' + KEYNAME[i], y = VH - 22 - (nz() - 1 - i) * 30, w = c.measureText(msg).width + 28;
            c.fillStyle = 'rgba(10,14,20,0.88)'; c.fillRect(VW / 2 - w / 2, y - 13, w, 26); c.fillStyle = cols(i); c.fillRect(VW / 2 - w / 2, y - 13, 5, 26); c.fillStyle = '#fff'; c.fillText(msg, VW / 2, y);
          }
        }
        if (cur.cd > 0) {
          const nn = Math.ceil(cur.cd), fr = nn - cur.cd, s2 = 1 + Math.max(0, 0.35 - fr) * 1.2; c.save(); c.translate(VW / 2, VH / 2); c.scale(s2, s2); c.font = '900 ' + Math.min(VW, VH) * 0.3 + 'px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = '#fff'; c.strokeStyle = '#1b1e26'; c.lineWidth = 8; c.strokeText(String(Math.min(3, nn)), 0, 0); c.fillText(String(Math.min(3, nn)), 0, 0); c.restore();
        }
        if (flash > 0 && cur.cd <= 2.6) { flash -= dt; c.globalAlpha = Math.min(1, flash * 2); c.font = '900 ' + Math.min(VW, VH) * 0.08 + 'px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = '#fff'; c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 4; c.strokeText(flashTxt, VW / 2, VH * 0.3); c.fillText(flashTxt, VW / 2, VH * 0.3); c.globalAlpha = 1; }
        if (cur.er >= 0 && !cur.ov) { c.font = '900 ' + Math.min(VW, VH) * 0.07 + 'px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = '#fff'; c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 4; const rt = cur.rw >= 0 ? nm(cur.rw) + ' wins the round' : 'Draw round'; c.strokeText(rt, VW / 2, VH * 0.5); c.fillText(rt, VW / 2, VH * 0.5); }
      }
      function angdL(a, b) { return angd(a, b); }
      raf = requestAnimationFrame(frame);
      return {
        destroy() {
          dead = true; cancelAnimationFrame(raf); clearInterval(flush); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', onBlur);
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
  watch: (s, prev, h) => { if (prev) s.T.forEach((t, i) => { if (!t.al && prev.T[i].al) h.bump('out', i, 1); }); },
  stats: (s, r) => [['Match time', r.time], ['Rounds played', s.rd], [r.my('rounds won'), s.sc[r.who]], [r.my('knockouts taken'), r.of('out', r.who)]]
});
})();
