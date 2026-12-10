/* Dot Raid: maze chase. 12 mirrored mazes with no dead ends, four chasers with their own habits, power dots, tunnels.
   The simulation (G.sim) is pure; the screen steps it at 120 Hz so cornering stays smooth. */
(function(){
  'use strict';
  const W = 17, H = 21, STEP = 1 / 120;
  const DIRS = [[0, -1], [-1, 0], [0, 1], [1, 0]];            // up, left, down, right (tie-break order)
  const START = [8, 15], DOOR = [8, 7], PEN = [8, 9];
  const SEEDS = [11, 29, 47, 83, 101, 137, 173, 211, 263, 307, 353, 419];
  const WALLS = ['#2f4a6d', '#3f6650', '#5b4378', '#86453a', '#27676a', '#4a4741', '#31558a', '#6b5a2a', '#70405c', '#2f5a45', '#514a86', '#2b2b2b'];
  const NAMES = ['Hound', 'Ambush', 'Flank', 'Drift'], COLORS = ['#c4503e', '#76589e', '#2f8c88', '#d67d2c'];
  const CORNERS = [[15, -2], [1, -2], [15, 22], [1, 22]];

  function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------- mazes: built on a lattice for the left half, then mirrored ---------- */
  const mazes = [];
  function maze(i){
    i = i % SEEDS.length;
    if (mazes[i]) return mazes[i];
    const r = rng(SEEDS[i] * 7919), open = new Uint8Array(W * H);
    const set = (x, y) => { open[y * W + x] = 1; open[y * W + 16 - x] = 1; };
    const cells = [];                                         // left half lattice, x in 1,3,5,7 and y in 1..19
    for (let y = 1; y < H; y += 2) for (let x = 1; x <= 7; x += 2) if (!(x === 7 && y === 9)) cells.push([x, y]);
    const key = (x, y) => y * W + x, parent = {}, deg = {}, used = new Set();
    cells.forEach(([x, y]) => { parent[key(x, y)] = key(x, y); deg[key(x, y)] = 0; });
    const find = a => { while (parent[a] !== a) a = parent[a] = parent[parent[a]]; return a; };
    const edges = [];
    for (const [x, y] of cells) {
      if (x < 7 && !(x === 5 && y === 9)) edges.push([x, y, x + 2, y]);
      if (y < 19 && !(x === 7 && (y === 7 || y === 9))) edges.push([x, y, x, y + 2]);
    }
    const join = ([x, y, x2, y2]) => {
      const id = x + ',' + y + ',' + x2 + ',' + y2;
      if (used.has(id)) return;
      used.add(id); set(x, y); set(x2, y2); set((x + x2) / 2, (y + y2) / 2);
      deg[key(x, y)]++; deg[key(x2, y2)]++;
      parent[find(key(x, y))] = find(key(x2, y2));
    };
    // the ring round the pen and the side tunnel are the same in every maze
    [[5, 7, 7, 7], [5, 11, 7, 11], [5, 7, 5, 9], [5, 9, 5, 11], [1, 9, 3, 9], [3, 9, 5, 9]].forEach(join);
    // crossings of the middle line
    const cross = [7, 11, 15];
    const extra = [1, 3, 5, 13, 17, 19].sort(() => r() - .5).slice(0, 3);
    for (const y of cross.concat(extra)) { open[y * W + 7] = open[y * W + 8] = open[y * W + 9] = 1; deg[key(7, y)]++; }
    const order = edges.map(e => [r(), e]).sort((a, b) => a[0] - b[0]).map(e => e[1]);
    for (const e of order) if (find(key(e[0], e[1])) !== find(key(e[2], e[3]))) join(e);
    // no dead ends: the tunnel mouth counts as an exit
    deg[key(1, 9)]++;
    for (const e of order) if (deg[key(e[0], e[1])] < 2 || deg[key(e[2], e[3])] < 2) join(e);
    set(0, 9);
    return (mazes[i] = open);
  }
  const isOpen = (m, x, y) => y >= 0 && y < H && (y === 9 ? m[y * W + ((x % W) + W) % W] === 1 : x >= 0 && x < W && m[y * W + x] === 1);

  /* ---------- simulation ---------- */
  function create(level, score, lives){
    const m = maze(level - 1), dots = new Uint8Array(W * H);
    let left = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!m[y * W + x] || (y === 9 && (x < 2 || x > 14)) || (x === START[0] && y === START[1]) || (x >= 6 && x <= 10 && y >= 8 && y <= 10)) continue;
      dots[y * W + x] = 1; left++;
    }
    for (const [x, y] of [[1, 3], [15, 3], [1, 15], [15, 15]]) if (dots[y * W + x]) dots[y * W + x] = 2;
    const s = { level, score: score || 0, lives: lives == null ? 3 : lives, maze: (level - 1) % SEEDS.length, dots, left, total: left, over: false, extra: (score || 0) >= 10000, seed: level * 977 + 5, ev: [] };
    reset(s);
    return s;
  }
  function reset(s){
    s.t = 0; s.ready = 1.6; s.dying = 0; s.freeze = 0; s.fright = 0; s.combo = 0; s.mode = 0; s.modeT = 7; s.bonus = s.bonus || null; s.done = 0;
    s.me = { x: START[0], y: START[1], d: 1, want: 1, moving: true };
    const wait = Math.max(.35, 1 - (s.level - 1) * .07);
    s.ch = [0, 1, 2, 3].map(i => i === 0 ? { tx: DOOR[0], ty: DOOR[1], d: 1, p: 0, st: 'out', wait: 0, scared: false } : { tx: PEN[0] + i - 2, ty: PEN[1], d: 0, p: 0, st: 'pen', wait: [0, 2, 6, 10][i] * wait, scared: false });
  }
  let CHF = 1;
  const speeds = s => {
    const k = Math.min(1, (s.level - 1) / 9);
    return { me: 5.4 + k * 1.2, ch: (4.6 + k * 2) * CHF, fright: 3 + k, fear: Math.max(1.5, 7.5 - (s.level - 1) * .55) };
  };
  const random = s => { s.seed = (Math.imul(s.seed, 1103515245) + 12345) >>> 0; return (s.seed >>> 16) / 65536; };

  function target(s, i){
    const me = s.me, px = Math.round(me.x), py = Math.round(me.y), [dx, dy] = DIRS[me.d], c = s.ch[i];
    if (s.mode === 0 && !(i === 0 && s.left < s.total * .2)) return CORNERS[i];
    if (i === 0) return [px, py];
    if (i === 1) return [px + dx * 4, py + dy * 4];
    if (i === 2) { const h = s.ch[0]; return [2 * (px + dx * 2) - h.tx, 2 * (py + dy * 2) - h.ty]; }
    return Math.hypot(c.tx - px, c.ty - py) > 6 ? [px, py] : CORNERS[3];
  }
  function choose(s, i){
    const c = s.ch[i], m = maze(s.maze);
    let list = [0, 1, 2, 3].filter(d => d !== (c.d + 2) % 4 && isOpen(m, c.tx + DIRS[d][0], c.ty + DIRS[d][1]));
    if (!list.length) list = [(c.d + 2) % 4];
    if (c.st === 'out' && c.scared) { c.d = list[Math.floor(random(s) * list.length)]; return; }
    if (c.st === 'home') {
      // shortest way back to the door
      const dist = homeMap(s.maze);
      c.d = list.reduce((a, b) => (dist[idx(c.tx + DIRS[b][0], c.ty + DIRS[b][1])] < dist[idx(c.tx + DIRS[a][0], c.ty + DIRS[a][1])] ? b : a));
      return;
    }
    const [x, y] = target(s, i);
    let best = list[0], bv = 1e9;
    for (const d of list) { const v = (c.tx + DIRS[d][0] - x) ** 2 + (c.ty + DIRS[d][1] - y) ** 2; if (v < bv) { bv = v; best = d; } }
    c.d = best;
  }
  const idx = (x, y) => y * W + ((x % W) + W) % W;
  const homes = [];
  function homeMap(n){
    if (homes[n]) return homes[n];
    const m = maze(n), d = new Int16Array(W * H).fill(999), q = [DOOR];
    d[idx(...DOOR)] = 0;
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i];
      for (const [dx, dy] of DIRS) { const nx = ((x + dx) % W + W) % W, ny = y + dy; if (isOpen(m, nx, ny) && d[idx(nx, ny)] > d[idx(x, y)] + 1) { d[idx(nx, ny)] = d[idx(x, y)] + 1; q.push([nx, ny]); } }
    }
    return (homes[n] = d);
  }
  const chaserPos = c => c.st === 'pen' || c.st === 'exit' ? [c.tx, c.ty] : [c.tx + DIRS[c.d][0] * c.p, c.ty + DIRS[c.d][1] * c.p];

  // Cornering: a turn may start up to .42 of a tile early or late, and the leftover offset is taken diagonally.
  function movePlayer(s, dt, v){
    const m = maze(s.maze), me = s.me;
    const cx = Math.round(me.x), cy = Math.round(me.y);
    if (me.want !== me.d || !me.moving) {
      const [wx, wy] = DIRS[me.want];
      const along = me.d % 2 === 1 ? me.x - cx : me.y - cy;
      if (me.want === (me.d + 2) % 4) { me.d = me.want; me.moving = true; }
      else if (isOpen(m, cx + wx, cy + wy) && (Math.abs(along) <= .42 || !me.moving)) { me.d = me.want; me.moving = true; }
    }
    const [dx, dy] = DIRS[me.d], step = v * dt;
    const toward = (a, b) => a < b ? Math.min(b, a + step) : Math.max(b, a - step);
    if (dx) me.y = toward(me.y, Math.round(me.y)); else me.x = toward(me.x, Math.round(me.x));
    if (!me.moving) return;
    const bx = Math.round(me.x), by = Math.round(me.y), past = (me.x - bx) * dx + (me.y - by) * dy;
    if (!isOpen(m, bx + dx, by + dy) && past + step >= 0) { me.x = bx; me.y = by; me.moving = false; return; }
    me.x += dx * step; me.y += dy * step;
    if (me.x < -.5) me.x += W; else if (me.x > W - .5) me.x -= W;
  }
  function eat(s){
    const i = idx(Math.round(s.me.x), Math.round(s.me.y));
    const kind = s.dots[i];
    if (!kind) return;
    s.dots[i] = 0; s.left--; s.score += kind === 2 ? 50 : 10; s.ev.push(kind === 2 ? 'power' : 'dot');
    if (kind === 2) {
      s.fright = speeds(s).fear; s.combo = 0;
      for (const c of s.ch) if (c.st !== 'home') { c.scared = true; if (c.st === 'out') reverse(c); }
    }
    const eaten = s.total - s.left;
    if (eaten === Math.floor(s.total * .35) || eaten === Math.floor(s.total * .7)) s.bonus = { t: 9, v: Math.min(5000, 100 * s.level) };
    if (!s.left) { s.done = 1.4; s.ev.push('clear'); }
  }
  function reverse(c){
    if (c.p > 0) { c.tx = ((c.tx + DIRS[c.d][0]) % W + W) % W; c.ty += DIRS[c.d][1]; c.p = 1 - c.p; }
    c.d = (c.d + 2) % 4;
  }
  function moveChaser(s, i, dt, sp){
    const c = s.ch[i];
    if (c.st === 'pen') { c.wait -= dt; if (c.wait <= 0) c.st = 'exit'; return; }
    if (c.st === 'exit') {
      const step = 3.2 * dt;
      if (c.tx !== DOOR[0]) c.tx += Math.max(-step, Math.min(step, DOOR[0] - c.tx));
      else { c.ty -= step; if (c.ty <= DOOR[1]) { c.ty = DOOR[1]; c.st = 'out'; c.p = 0; c.d = random(s) < .5 ? 1 : 3; } }
      return;
    }
    let v = c.st === 'home' ? 11 : c.scared ? sp.fright : sp.ch;
    if (c.ty === 9 && (c.tx < 3 || c.tx > 13) && c.st !== 'home') v *= .6;
    if (i === 0 && !c.scared && s.left < s.total * .2) v *= 1.07;
    c.p += v * dt;
    while (c.p >= 1) {
      c.p -= 1;
      c.tx = ((c.tx + DIRS[c.d][0]) % W + W) % W; c.ty += DIRS[c.d][1];
      if (c.st === 'home' && c.tx === DOOR[0] && c.ty === DOOR[1]) { c.st = 'pen'; c.tx = PEN[0]; c.ty = PEN[1]; c.p = 0; c.wait = 1.2; c.scared = false; return; }
      choose(s, i);
    }
  }
  function step(s, dt){
    if (s.over) return;
    if (s.ready > 0) { s.ready -= dt; return; }
    if (s.done > 0) { s.done -= dt; return; }
    if (s.freeze > 0) { s.freeze -= dt; return; }
    if (s.dying > 0) {
      s.dying -= dt;
      if (s.dying <= 0) { if (s.lives <= 0) s.over = true; else { s.bonus = null; reset(s); } }
      return;
    }
    const sp = speeds(s);
    s.t += dt;
    if (s.fright > 0) { s.fright -= dt; if (s.fright <= 0) for (const c of s.ch) c.scared = false; }
    else {
      s.modeT -= dt;
      if (s.modeT <= 0) {
        s.mode++;
        const plan = [7, 20, 6, 20, 4, 1e9];
        s.modeT = plan[Math.min(s.mode, 5)] * (s.mode % 2 === 0 ? Math.max(.4, 1 - s.level * .07) : 1);
        for (const c of s.ch) if (c.st === 'out') reverse(c);
      }
    }
    // mode 0, 2, 4 scatter, odd modes chase
    const wasMode = s.mode;
    s.mode = wasMode % 2;
    for (let i = 0; i < 4; i++) moveChaser(s, i, dt, sp);
    s.mode = wasMode;
    movePlayer(s, dt, sp.me);
    eat(s);
    if (s.bonus) {
      s.bonus.t -= dt;
      if (Math.hypot(s.me.x - START[0], s.me.y - START[1]) < .6) { s.score += s.bonus.v; s.ev.push('bonus'); s.bonus = null; }
      else if (s.bonus.t <= 0) s.bonus = null;
    }
    for (const c of s.ch) {
      if (c.st !== 'out') continue;
      const [x, y] = chaserPos(c);
      if (Math.hypot(x - s.me.x, y - s.me.y) > .62) continue;
      if (c.scared) {
        const pts = 200 << s.combo; s.combo = Math.min(3, s.combo + 1);
        s.score += pts; s.pop = { x, y, v: pts }; s.freeze = .35; c.scared = false; c.st = 'home'; c.p = 0; c.tx = Math.round(x); c.ty = Math.round(y);
        c.tx = ((c.tx % W) + W) % W; choose(s, s.ch.indexOf(c)); s.ev.push('eat');
      } else { s.lives--; s.dying = 1.3; s.ev.push('die'); break; }
    }
    if (!s.extra && s.score >= 10000) { s.extra = true; s.lives++; s.ev.push('life'); }
  }
  function turn(s, d){ s.me.want = d; }

  /* ---------- screen ---------- */
  function poly(g, x, y, r, n, a){ g.beginPath(); for (let i = 0; i < n; i++) { const q = a + i * 2 * Math.PI / n; g.lineTo(x + r * Math.cos(q), y + r * Math.sin(q)); } g.closePath(); }
  function drawChaser(g, i, x, y, u, d, style, t){
    const r = u * .52;
    if (style !== 'home') {
      const wob = Math.sin(t * 11 + i * 2) * .09;
      if (i === 0) poly(g, x, y, r * 1.12, 3, -Math.PI / 2 + wob);
      else if (i === 1) poly(g, x, y, r * 1.08, 4, wob);
      else if (i === 2) poly(g, x, y, r, 5, -Math.PI / 2 + wob);
      else poly(g, x, y, r * .98, 6, wob);
      g.fillStyle = style === 'scared' ? '#8b93a8' : style === 'blink' ? '#fff' : COLORS[i];
      g.fill(); g.strokeStyle = '#1a1a1a'; g.lineWidth = u * .09; g.lineJoin = 'round'; g.stroke();
    }
    const [dx, dy] = DIRS[d];
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x + dx * u * .1, y + dy * u * .1 + (i === 0 ? u * .05 : 0), u * .17, 0, 7); g.fill();
    g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(x + dx * u * .18, y + dy * u * .18 + (i === 0 ? u * .05 : 0), u * .09, 0, 7); g.fill();
  }
  function drawPlayer(g, x, y, u, d, t, moving, shrink){
    const s = u * .84 * shrink, sq = moving ? Math.sin(t * 22) * .09 : 0, horiz = d % 2 === 1;
    const w = s * (horiz ? 1 + sq : 1 - sq), h = s * (horiz ? 1 - sq : 1 + sq);
    g.fillStyle = '#e3b23c'; g.strokeStyle = '#1a1a1a'; g.lineWidth = u * .1;
    g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, s * .3); g.fill(); g.stroke();
    const [dx, dy] = DIRS[d];
    g.fillStyle = '#1a1a1a'; poly(g, x + dx * s * .18, y + dy * s * .18, s * .2, 3, Math.atan2(dy, dx)); g.fill();
  }
  function drawMaze(g, s, u){
    const m = maze(s.maze), c = v => (v + .5) * u;
    g.fillStyle = s.done > 0 && Math.floor(s.done * 7) % 2 ? '#1a1a1a' : WALLS[s.maze];
    g.fillRect(0, 0, W * u, H * u);
    g.strokeStyle = '#faf8f3'; g.lineWidth = u * .96; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!m[y * W + x]) continue;
      g.moveTo(c(x), c(y)); g.lineTo(c(x) + .01, c(y));
      if (x + 1 < W && m[y * W + x + 1]) { g.moveTo(c(x), c(y)); g.lineTo(c(x + 1), c(y)); }
      if (y + 1 < H && m[(y + 1) * W + x]) { g.moveTo(c(x), c(y)); g.lineTo(c(x), c(y + 1)); }
    }
    g.moveTo(0, c(9)); g.lineTo(c(0), c(9)); g.moveTo(c(16), c(9)); g.lineTo(W * u, c(9));
    g.stroke();
    g.fillStyle = '#faf8f3'; g.fillRect(6 * u, 8.55 * u, 5 * u, 1.9 * u); g.fillRect(7.6 * u, 7.4 * u, 1.8 * u, 1.3 * u);
    g.fillStyle = '#e3b23c'; g.fillRect(7.55 * u, 8.36 * u, 1.9 * u, u * .19);
  }

  const CSS = `.g-maze-chase{touch-action:none}
.g-maze-chase .kit-stage{padding:6px}
.g-maze-chase .mc-names{flex:none;display:flex;justify-content:center;flex-wrap:wrap;gap:4px 14px;padding:2px 8px 8px;font-size:12px;color:#6f6b63}
.g-maze-chase .mc-names i{display:inline-block;width:9px;height:9px;margin-right:5px;border-radius:2px}`;

  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit;
    const k = kit.frame(el); const O = ctx.opts || {}, LIVES = [2, 3, 5].includes(+O.lives) ? +O.lives : 3; CHF = O.speed === "slow" ? 0.85 : O.speed === "fast" ? 1.15 : 1; k.root.classList.add('g-maze-chase');
    let s = create(1, 0, LIVES), raf = 0, last = performance.now(), acc = 0, paused = false, rep = null, clock = 0, started = false, history = [0], dotTick = 0;
    let best = ctx.best.get() || 0;
    const legend = document.createElement('div'); legend.className = 'mc-names';
    ['Hound: chases you', 'Ambush: aims ahead', 'Flank: boxes you in', 'Drift: gets shy up close'].forEach((t, i) => {
      const d = document.createElement('span'), sw = document.createElement('i'); sw.style.background = COLORS[i]; d.append(sw, document.createTextNode(t)); legend.append(d);
    });
    k.root.append(legend);
    const cv = kit.canvas(k.stage, (g, w) => {
      const u = w / W, c = v => (v + .5) * u;
      drawMaze(g, s, u);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const d = s.dots[y * W + x];
        if (!d) continue;
        if (d === 1) { g.fillStyle = '#6f6b63'; g.fillRect(c(x) - u * .09, c(y) - u * .09, u * .18, u * .18); }
        else { const r = u * (.3 + .06 * Math.sin(clock * 7)); g.fillStyle = '#1a1a1a'; poly(g, c(x), c(y), r * 1.25, 4, 0); g.fill(); g.fillStyle = '#e3b23c'; poly(g, c(x), c(y), r * .65, 4, 0); g.fill(); }
      }
      if (s.bonus) { g.fillStyle = '#c4503e'; poly(g, c(START[0]), c(START[1]), u * .46, 5, -Math.PI / 2 + clock * 2); g.fill(); g.fillStyle = '#fff'; poly(g, c(START[0]), c(START[1]), u * .2, 5, -Math.PI / 2 + clock * 2); g.fill(); }
      if (s.done <= 0) s.ch.forEach((ch, i) => {
        const [x, y] = chaserPos(ch);
        const style = ch.st === 'home' ? 'home' : ch.scared ? (s.fright < 2 && Math.floor(s.fright * 6) % 2 ? 'blink' : 'scared') : '';
        if (s.dying > .9 || s.dying <= 0) drawChaser(g, i, c(x), c(y), u, ch.d, style, clock);
      });
      const shrink = s.dying > 0 ? Math.max(0, Math.min(1, s.dying - .2)) : 1;
      if (shrink > 0) drawPlayer(g, c(s.me.x), c(s.me.y), u, s.me.d, clock, s.me.moving && s.ready <= 0, shrink);
      else for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = u * (1 - s.dying * 3); g.fillStyle = '#e3b23c'; g.fillRect(c(s.me.x) + Math.cos(a) * d - 2, c(s.me.y) + Math.sin(a) * d - 2, 5, 5); }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (s.freeze > 0 && s.pop) { g.fillStyle = '#1a1a1a'; g.font = '700 ' + Math.round(u * .8) + 'px system-ui, sans-serif'; g.fillText(String(s.pop.v), c(s.pop.x), c(s.pop.y) - u * .8); }
      const sign = text => {
        g.font = '700 ' + Math.round(u * .95) + 'px Georgia, serif';
        const tw = g.measureText(text).width + u * 1.2;
        g.fillStyle = '#1a1a1a'; g.fillRect(c(8) - tw / 2, c(13) - u * .75, tw, u * 1.5);
        g.fillStyle = '#faf8f3'; g.fillText(text, c(8), c(13) + 1);
      };
      if (paused) sign('Paused');
      else if (!started) sign('Swipe or press an arrow');
      else if (s.ready > 0 && !s.over) sign('Maze ' + s.level);
    }, W / H);

    const hud = () => k.stats([['Score', s.score], ['Best', Math.max(best, s.score)], ['Maze', s.level], ['Lives', Math.max(0, s.lives)]]);
    function restart(){
      if (rep) rep.close(); rep = null;
      s = create(1, 0, LIVES); started = false; history = [0]; paused = false; hud(); buttons();
    }
    function buttons(){ k.buttons([{ label: paused ? 'Resume' : 'Pause', onClick: () => { paused = !paused; buttons(); }, disabled: s.over }, { label: 'New run', onClick: restart }]); }
    function go(d){ if (s.over) return; turn(s, d); started = true; if (paused) { paused = false; buttons(); } }

    const unkeys = kit.keys((key, down) => {
      if (!down) return;
      const d = { ArrowUp: 0, w: 0, ArrowLeft: 1, a: 1, ArrowDown: 2, s: 2, ArrowRight: 3, d: 3 }[key];
      if (d != null) go(d);
      else if (key === 'p' || key === ' ') { paused = !paused; buttons(); }
    });
    let sw = null;
    k.root.addEventListener('pointerdown', e => { if (!e.target.closest('button')) sw = { x: e.clientX, y: e.clientY }; });
    k.root.addEventListener('pointermove', e => {
      if (!sw) return;
      const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 14) return;
      go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 1) : (dy > 0 ? 2 : 0));
      sw = { x: e.clientX, y: e.clientY };
    });
    const swEnd = () => { sw = null; };
    addEventListener('pointerup', swEnd); addEventListener('pointercancel', swEnd);

    function finish(){
      ctx.sfx('lose');
      const isBest = s.score > best;
      if (isBest) { best = s.score; ctx.best.set(best); }
      ctx.save.set('maze', Math.max(ctx.save.get('maze', 1), s.level));
      history.push(s.score);
      rep = A.ui.report(el, { title: isBest ? 'New best: ' + s.score : 'Score ' + s.score, sub: 'Reached maze ' + s.level, series: history.length > 3 ? [{ name: 'Score', color: '#e3b23c', data: history }] : [], xLabel: 'Maze', yLabel: 'Score', stats: [['Best', best], ['Furthest maze', ctx.save.get('maze', 1)]], buttons: [{ label: 'Play again', primary: true, onClick: restart }] });
      buttons();
    }
    function frame(now){
      raf = requestAnimationFrame(frame);
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      if (!paused) clock += dt;
      if (!paused && started && !s.over) {
        acc += dt;
        while (acc >= STEP) {
          step(s, STEP); acc -= STEP;
          if (s.left === 0 && s.done <= 0) { history.push(s.score); const n = create(s.level + 1, s.score, s.lives); n.extra = s.extra; s = n; }
          if (s.over) { finish(); break; }
        }
        for (const e of s.ev) {
          if (e === 'dot') { if (++dotTick % 2) ctx.sfx('tick'); }
          else ctx.sfx({ power: 'whoosh', eat: 'pop', die: 'bad', clear: 'win', bonus: 'good', life: 'good' }[e]);
        }
        s.ev.length = 0;
        hud();
      }
      cv.redraw();
    }
    const hidden = () => { if (document.hidden && started && !s.over) { paused = true; buttons(); } };
    document.addEventListener('visibilitychange', hidden);
    hud(); buttons();
    raf = requestAnimationFrame(frame);
    return { destroy(){ cancelAnimationFrame(raf); unkeys(); removeEventListener('pointerup', swEnd); removeEventListener('pointercancel', swEnd); document.removeEventListener('visibilitychange', hidden); if (rep) rep.close(); cv.destroy(); k.destroy(); } };
  }

  function cover(){
    let r = '<rect width="512" height="512" fill="#2f4a6d"/><path d="M80 80H432V240H256V432H80V240H256V80" fill="none" stroke="#faf8f3" stroke-width="88" stroke-linecap="round" stroke-linejoin="round"/>';
    for (const [x, y] of [[80, 330], [80, 420], [170, 432], [256, 350], [432, 80], [432, 170], [345, 240], [170, 80]]) r += `<rect x="${x - 10}" y="${y - 10}" width="20" height="20" fill="#6f6b63"/>`;
    r += '<rect x="46" y="48" width="68" height="68" rx="20" fill="#e3b23c" stroke="#1a1a1a" stroke-width="9"/><path d="M256 40l42 70h-84z" fill="#c4503e" stroke="#1a1a1a" stroke-width="9"/><path d="M432 200l40 40-40 40-40-40z" fill="#76589e" stroke="#1a1a1a" stroke-width="9"/>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade && window.Arcade.css) window.Arcade.css(CSS);
  Arcade.register({
    id: 'maze-chase', title: 'Dot Raid', tagline: 'Clear the maze. Outrun four hunters.', cat: 'arcade',
    how: 'Swipe or use the arrows to eat every dot. A big diamond turns the hunters grey for a few seconds so you can eat them.',
    colors: ['#e3b23c', '#2f4a6d'], kind: 'solo', modes: [],
    options: [
      { id: 'lives', label: 'Lives', hint: 'Fewer lives is harder.', type: 'select', choices: [{ v: 2, label: '2' }, { v: 3, label: '3' }, { v: 5, label: '5' }], default: 3 },
      { id: 'speed', label: 'Hunter speed', hint: 'How fast the hunters move.', type: 'select', choices: [{ v: 'slow', label: 'Slower' }, { v: 'normal', label: 'Normal' }, { v: 'fast', label: 'Faster' }], default: 'normal' }
    ],
    cover, mount,
    sim: { W, H, STEP, DIRS, MAZES: SEEDS.length, maze, isOpen, create, step, turn, chaserPos, target }
  });
})();
