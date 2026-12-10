/* Brick Builder: a tight breakout. The ball leaves the paddle at an angle set by where it lands. 60 levels, power-ups, steel bricks. */
(function(){
  'use strict';
  const W = 360, H = 560, TOPY = 44, PADY = 520, PADH = 10, PW = 64, PWW = 104, BR = 5.5, BW = 36, BH = 17, BX0 = 18, BY0 = 70, COLS = 9, PMAX = 16, CAPV = 2.3;
  const INK = '#1a1a1a', PAPER = '#faf8f3';
  const PAL = ['#c4503e', '#d67d2c', '#e3b23c', '#4d8a5c', '#3b6ea8', '#76589e'];
  const KINDS = { W: ['Wide paddle', '#3b6ea8'], S: ['Slow ball', '#4d8a5c'], M: ['Multi ball', '#d67d2c'], L: ['Laser', '#c4503e'], C: ['Catch', '#76589e'], P: ['Extra life', '#1a1a1a'] };
  const T_WIDE = 720, T_SLOW = 600, T_LASER = 600, CATCHES = 3, MAXBALLS = 7;
  function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const hash = (a, b, c) => { let x = (a * 374761393 + b * 668265263 + c * 2147483647) >>> 0; x = Math.imul(x ^ x >>> 13, 1274126177) >>> 0; return ((x ^ x >>> 16) >>> 0) / 4294967296; };

  /* ---------- levels: 20 shapes, steered by the level number ---------- */
  const mid = R => (R - 1) / 2;
  const PATS = {
    rows: () => true,
    stripes: r => r % 2 === 0,
    checker: (r, c) => (r + c) % 2 === 0,
    pyramid: (r, c, R) => Math.abs(c - 4) <= Math.round(r / Math.max(1, R - 1) * 4),
    invpyr: (r, c, R) => Math.abs(c - 4) <= Math.round((R - 1 - r) / Math.max(1, R - 1) * 4),
    diamond: (r, c, R) => Math.abs(c - 4) + Math.abs(r - mid(R)) * 4 / Math.max(1, mid(R)) <= 4.2,
    frame: (r, c, R) => r === 0 || r === R - 1 || c === 0 || c === 8 || (r === Math.round(mid(R)) && Math.abs(c - 4) <= 1),
    columns: (r, c) => c % 2 === 0,
    zigzag: (r, c) => (c + r) % 5 < 3,
    cross: (r, c, R) => Math.abs(c - 4) <= 0 || r === Math.round(mid(R)) || r === Math.floor(mid(R)),
    rings: (r, c, R) => Math.min(r, R - 1 - r, c, 8 - c) % 2 === 0,
    waves: (r, c, R) => { const w = Math.round(mid(R) + Math.sin(c * .9) * (mid(R) - .5)); return r === w || r === w + 1; },
    castle: (r, c) => r === 0 ? c % 2 === 0 : true,
    hourglass: (r, c, R) => Math.abs(c - 4) <= Math.round(Math.abs(r - mid(R)) / Math.max(.5, mid(R)) * 4),
    arrow: (r, c, R) => r < R - 3 ? Math.abs(c - 4) <= 1 : Math.abs(c - 4) <= (R - 1 - r) * 2,
    dots: (r, c) => r % 2 === 0 && c % 2 === 0 || (r % 2 === 1 && c % 4 === 1),
    chevron: (r, c) => (r + Math.abs(c - 4)) % 3 === 0 || (r + Math.abs(c - 4)) % 3 === 1,
    steps: (r, c, R) => c < Math.ceil((r + 1) * 9 / R),
    bars: (r, c) => r % 3 !== 2 && (c < 3 || c > 5 || r < 2),
    x: (r, c, R) => { const q = Math.round(r * 8 / Math.max(1, R - 1)); return c === q || c === 8 - q || c === q + 1 || c === 7 - q; }
  };
  const ORDER = ['rows', 'stripes', 'pyramid', 'checker', 'columns', 'invpyr', 'diamond', 'zigzag', 'frame', 'waves', 'castle', 'cross', 'steps', 'rings', 'hourglass', 'chevron', 'arrow', 'bars', 'dots', 'x'];
  const COUNT = 60;
  const shapeOf = n => ORDER[(n * 7 + Math.floor(n / 20)) % 20];
  const rowsOf = n => Math.max(5, Math.min(11, 5 + Math.floor((n - 1) / 8) + (n % 3 === 0 ? 1 : 0)));
  const baseSpeed = n => 3.9 + Math.min(60, n) * .042;
  const levelCache = {};
  function buildLevel(n){
    if (levelCache[n]) return levelCache[n];
    const R = rowsOf(n), shape = shapeOf(n), f = PATS[shape], grid = [];
    const p2 = Math.max(0, Math.min(.55, (n - 6) / 70)), p3 = Math.max(0, Math.min(.3, (n - 24) / 110));
    for (let r = 0; r < R; r++) { const row = []; for (let c = 0; c < COLS; c++) { if (!f(r, c, R)) { row.push(0); continue; } const h = hash(n, r, c); row.push(h < p3 ? 3 : h < p3 + p2 ? 2 : 1); } grid.push(row); }
    // steel bricks sit at the bottom of a few columns, never boxing anything in
    if (n >= 8) {
      const k = Math.min(5, 1 + Math.floor((n - 8) / 10)), cand = [];
      for (let c = 0; c < COLS; c++) { let low = -1; for (let r = 0; r < R; r++) if (grid[r][c]) low = r; if (low > 0) cand.push([hash(n, 99, c), low, c]); }
      cand.sort((a, b) => a[0] - b[0]);
      for (const [, r, c] of cand.slice(0, k)) grid[r][c] = -1;
    }
    // power bricks: always drop something
    const pow = [], np = 1 + Math.floor(n / 20), cells = [];
    for (let r = 0; r < R; r++) for (let c = 0; c < COLS; c++) if (grid[r][c] > 0) cells.push([hash(n, r + 50, c + 50), r, c]);
    cells.sort((a, b) => a[0] - b[0]);
    for (const [, r, c] of cells.slice(0, np)) pow.push(r * COLS + c);
    return (levelCache[n] = { n, R, shape, grid, pow, speed: baseSpeed(n) });
  }
  // every breakable brick must be reachable: a brick is exposed when a neighbour is empty space (or the edge of the field)
  function reachable(L){
    const R = L.R, g = L.grid.map(r => r.slice()); let changed = true;
    const open = (r, c) => r < 0 || c < 0 || c >= COLS || r >= R ? true : g[r][c] === 0;
    const exposed = (r, c) => r === 0 || open(r + 1, c) || open(r - 1, c) || open(r, c - 1) || open(r, c + 1);
    while (changed) { changed = false; for (let r = 0; r < R; r++) for (let c = 0; c < COLS; c++) if (g[r][c] > 0 && exposed(r, c)) { g[r][c] = 0; changed = true; } }
    return g.every(row => row.every(v => v <= 0));
  }

  /* ---------- rules ---------- */
  function create(n, carry){
    const L = buildLevel(n), c = carry || {};
    const bricks = L.grid.map((row, r) => row.map((h, cc) => h ? { hp: h > 0 ? h : 99, steel: h < 0, max: h > 0 ? h : 99, pow: L.pow.includes(r * COLS + cc), t: 0 } : null));
    const s = { n, L, bricks, left: L.grid.reduce((a, row) => a + row.filter(v => v > 0).length, 0), r: rng(n * 131 + 7), tick: 0, over: false, win: false, lives: c.lives || 3, lost: 0, score: c.score || 0, chain: 0, mult: 1, bestMult: 1,
      pad: { x: W / 2, w: PW, tw: PW }, idle: 0, balls: [], caps: [], bolts: [], wide: 0, slow: 0, laser: 0, catch: 0, cool: 0, ev: [], broke: 0, powers: 0 };
    serve(s);
    return s;
  }
  function serve(s){ s.balls = [{ x: s.pad.x, y: PADY - BR - 1, vx: 0, vy: 0, stuck: true, off: 0, hits: 0 }]; s.chain = 0; s.mult = 1; }
  const speedOf = (s, b) => s.L.speed * (1 + Math.min(.3, b.hits * .006) + Math.min(.25, Math.max(0, s.idle - 420) / 60 * .03)) * (s.slow ? .72 : 1);
  function launch(s, b){
    const sp = speedOf(s, b), a = (s.n % 2 ? .2 : -.2) + b.off / (s.pad.w / 2) * .45;
    b.stuck = false; b.vx = Math.sin(a) * sp; b.vy = -Math.cos(a) * sp; s.ev.push({ t: 'launch' });
  }
  function fire(s){
    if (s.over) return;
    let any = false;
    for (const b of s.balls) if (b.stuck) { launch(s, b); any = true; }
    if (!any && s.laser > 0 && s.cool <= 0) { s.cool = 16; s.bolts.push({ x: s.pad.x - s.pad.w / 2 + 8, y: PADY - 6 }, { x: s.pad.x + s.pad.w / 2 - 8, y: PADY - 6 }); s.ev.push({ t: 'laser' }); }
  }
  const KIND_BAG = 'WWSMMLCCWSMLP';
  function drop(s, br, force){
    if (!force && s.r() > .13) return;
    let k = KIND_BAG[Math.floor(s.r() * KIND_BAG.length)];
    if (k === 'P' && s.lives >= 5) k = 'W';
    s.caps.push({ x: BX0 + br.c * BW + BW / 2, y: BY0 + br.r * BH + BH, k });
  }
  function damage(s, r, c){
    const b = s.bricks[r][c]; if (!b) return false;
    if (b.steel) { s.ev.push({ t: 'steel' }); return true; }
    b.hp--; b.t = 8; s.idle = 0;
    if (b.hp > 0) { s.ev.push({ t: 'hit', hp: b.hp }); s.score += 5 * s.mult; return true; }
    s.bricks[r][c] = null; s.left--; s.broke++;
    s.chain++; s.mult = Math.min(4, 1 + Math.floor(s.chain / 5)); s.bestMult = Math.max(s.bestMult, s.mult);
    s.score += 10 * b.max * s.mult;
    s.ev.push({ t: 'break', r, c, max: b.max });
    drop(s, { r, c }, b.pow);
    return true;
  }
  function brickStep(s, ball){
    const c0 = Math.floor((ball.x - BR - BX0) / BW), c1 = Math.floor((ball.x + BR - BX0) / BW), r0 = Math.floor((ball.y - BR - BY0) / BH), r1 = Math.floor((ball.y + BR - BY0) / BH);
    let best = null, bd = 0;
    for (let r = Math.max(0, r0); r <= Math.min(s.L.R - 1, r1); r++) for (let c = Math.max(0, c0); c <= Math.min(COLS - 1, c1); c++) {
      if (!s.bricks[r][c]) continue;
      const rx = BX0 + c * BW, ry = BY0 + r * BH, cx = Math.max(rx, Math.min(ball.x, rx + BW)), cy = Math.max(ry, Math.min(ball.y, ry + BH));
      const dx = ball.x - cx, dy = ball.y - cy, d2 = dx * dx + dy * dy;
      if (d2 < BR * BR) { const pen = BR - Math.sqrt(d2); if (!best || pen > bd) { best = { r, c, dx, dy, rx, ry }; bd = pen; } }
    }
    if (!best) return false;
    let { dx, dy } = best;
    if (dx === 0 && dy === 0) { dx = ball.x - (best.rx + BW / 2); dy = ball.y - (best.ry + BH / 2); if (Math.abs(dx) / BW > Math.abs(dy) / BH) dy = 0; else dx = 0; }
    if (Math.abs(dx) > Math.abs(dy)) { ball.vx = Math.abs(ball.vx) * Math.sign(dx); } else { ball.vy = Math.abs(ball.vy) * Math.sign(dy); }
    const dist = Math.hypot(dx, dy) || 1; ball.x += dx / dist * (BR - dist + .01); ball.y += dy / dist * (BR - dist + .01);
    damage(s, best.r, best.c);
    return true;
  }
  function powerUp(s, k){
    s.ev.push({ t: 'power', k }); s.powers++;
    if (k === 'W') { s.wide = T_WIDE; s.pad.tw = (s.pw || PW) + (PWW - PW); }
    else if (k === 'S') s.slow = T_SLOW;
    else if (k === 'L') s.laser = T_LASER;
    else if (k === 'C') s.catch = CATCHES;
    else if (k === 'P') s.lives = Math.min(5, s.lives + 1);
    else if (k === 'M') {
      const add = [];
      for (const b of s.balls) { if (b.stuck) continue; const sp = Math.hypot(b.vx, b.vy), a = Math.atan2(b.vy, b.vx); for (const d of [-.45, .45]) if (s.balls.length + add.length < MAXBALLS) add.push({ x: b.x, y: b.y, vx: Math.cos(a + d) * sp, vy: Math.sin(a + d) * sp, stuck: false, off: 0, hits: b.hits }); }
      if (!add.length) for (const b of s.balls) if (b.stuck) launch(s, b);
      s.balls.push(...add);
    }
  }
  // inp = { tx: wanted paddle centre or null, kx: -1..1 }
  function step(s, inp){
    if (s.over) return;
    s.ev.length = 0; s.tick++; s.idle++;
    const o = inp || {}, p = s.pad;
    if (o.kx) p.x += o.kx * 8; else if (o.tx != null) p.x += Math.max(-PMAX, Math.min(PMAX, o.tx - p.x));
    p.w += Math.max(-3, Math.min(3, p.tw - p.w));
    p.x = Math.max(p.w / 2, Math.min(W - p.w / 2, p.x));
    if (s.wide && --s.wide === 0) p.tw = s.pw || PW;
    if (s.slow) s.slow--;
    if (s.laser) s.laser--;
    if (s.cool) s.cool--;
    for (const row of s.bricks) for (const b of row) if (b && b.t) b.t--;
    for (const b of s.balls) {
      if (b.stuck) { b.x = Math.max(p.x - p.w / 2 + 6, Math.min(p.x + p.w / 2 - 6, p.x + b.off)); b.off = b.x - p.x; b.y = PADY - BR - 1; continue; }
      const sp = speedOf(s, b), cur = Math.hypot(b.vx, b.vy) || sp; b.vx *= sp / cur; b.vy *= sp / cur;
      const n = Math.ceil(sp / 3), k = 1 / n;
      for (let i = 0; i < n && !b.dead; i++) {
        b.x += b.vx * k; b.y += b.vy * k;
        if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx); s.ev.push({ t: 'wall' }); } else if (b.x > W - BR) { b.x = W - BR; b.vx = -Math.abs(b.vx); s.ev.push({ t: 'wall' }); }
        if (b.y < TOPY + BR) { b.y = TOPY + BR; b.vy = Math.abs(b.vy); s.ev.push({ t: 'wall' }); }
        if (b.vy > 0 && b.y + BR >= PADY && b.y + BR <= PADY + PADH + 4 && b.x >= p.x - p.w / 2 - BR * .6 && b.x <= p.x + p.w / 2 + BR * .6) {
          const u = Math.max(-1, Math.min(1, (b.x - p.x) / (p.w / 2))), a = u * 1.0472;   // up to 60 degrees each side
          b.hits++; const sp2 = speedOf(s, b);
          b.y = PADY - BR; b.vx = Math.sin(a) * sp2; b.vy = -Math.cos(a) * sp2; s.chain = 0; s.mult = 1; s.ev.push({ t: 'paddle' });
          if (s.catch > 0) { s.catch--; b.stuck = true; b.off = b.x - p.x; b.vx = b.vy = 0; break; }
        }
        if (brickStep(s, b)) { b.hits++; if (Math.abs(b.vy) < sp * .2) b.vy = Math.sign(b.vy || -1) * sp * .2; }
        if (b.y > H + BR) b.dead = true;
      }
      if (!b.dead && !b.stuck && Math.abs(b.vy) < speedOf(s, b) * .2) b.vy = (b.vy < 0 ? -1 : 1) * speedOf(s, b) * .2;
    }
    s.balls = s.balls.filter(b => !b.dead);
    for (const c of s.caps) {
      c.y += CAPV;
      if (c.y > PADY - 4 && c.y < PADY + 14 && Math.abs(c.x - p.x) < p.w / 2 + 12) { c.got = true; powerUp(s, c.k); }
      else if (c.y > H + 10) c.got = true;
    }
    s.caps = s.caps.filter(c => !c.got);
    for (const bt of s.bolts) {
      bt.y -= 9;
      const r = Math.floor((bt.y - BY0) / BH), c = Math.floor((bt.x - BX0) / BW);
      if (bt.y < TOPY) bt.dead = true;
      else if (r >= 0 && r < s.L.R && c >= 0 && c < COLS && s.bricks[r][c]) { damage(s, r, c); bt.dead = true; }
    }
    s.bolts = s.bolts.filter(b => !b.dead);
    if (s.left <= 0) { s.over = true; s.win = true; s.balls = []; s.caps = []; s.bolts = []; s.ev.push({ t: 'win' }); return; }
    if (!s.balls.length) {
      s.lives--; s.lost++; s.ev.push({ t: 'lost' });
      s.caps = []; s.bolts = []; s.wide = s.slow = s.laser = s.catch = 0; p.tw = s.pw || PW;
      if (s.lives <= 0) { s.over = true; s.win = false; s.ev.push({ t: 'over' }); } else serve(s);
    }
  }
  const starsOf = s => s.win ? (s.lost === 0 ? 3 : s.lost === 1 ? 2 : 1) : 0;

  /* ---------- game ---------- */
  const CSS = `.g-brick-builder{touch-action:none}
.g-brick-builder .kit-stage{padding:0}`;

  function mount(el, ctx){
    const A = window.Arcade, K = A.kit;
    let map = null, view = null;
    const O = ctx.opts || {};
    if (O.sound === false) ctx = Object.assign({}, ctx, { sfx(){} });
    const padW = { wide: 84, small: 48 }[O.paddle] || PW, startLives = [3, 5, 7].includes(+O.lives) ? +O.lives : 3, mkS = n => { const x = create(n); x.lives = startLives; x.pw = padW; x.pad.w = x.pad.tw = padW; return x; };
    const openMap = () => {
      if (view) { view.destroy(); view = null; }
      if (!map) map = A.ui.levelSelect(el, { count: COUNT, save: ctx.save, cols: 5, pack: 10, packs: ['First walls', 'Shapes', 'Tougher', 'Steel', 'Heavy', 'Master'], title: 'Brick Builder', stars: l => (ctx.save.get('lv.stars', {}) || {})[l] || 0, onPick: play });
      else { map.el.style.display = ''; map.refresh(); }
    };
    function play(n){
      if (view) { view.destroy(); view = null; }
      map.el.style.display = 'none';
      const k = K.frame(el); k.root.classList.add('g-brick-builder');
      let s = mkS(n), raf = 0, last = performance.now(), acc = 0, rep = null, target = null, drag = null, keys = {}, parts = [], word = null, shake = 0, how = null;
      const bests = () => ctx.save.get('best', {}) || {};
      const hud = () => k.stats([['Level', n], ['Score', s.score], ['Lives', s.lives]]);
      function restart(m){ if (rep) { rep.close(); rep = null; } s = mkS(m || n); n = s.n; parts = []; word = null; target = null; hud(); k.note('Tap to launch'); }
      function back(){ view.destroy(); view = null; map.el.style.display = ''; map.refresh(); }
      function finish(){
        const st = starsOf(s), b = bests(), prev = b[n] || 0;
        if (s.win) { map.complete(n, st); if (s.score > prev) { b[n] = s.score; ctx.save.set('best', b); } const tot = Object.values(b).reduce((x, y) => x + y, 0); if (ctx.best && tot > (ctx.best.get() || 0)) ctx.best.set(tot); ctx.sfx('win'); } else ctx.sfx('lose');
        const btn = [];
        if (s.win && n < COUNT) btn.push({ label: 'Next level', primary: true, onClick: () => { map.refresh(); restart(n + 1); } });
        btn.push({ label: s.win ? 'Replay' : 'Try again', primary: !(s.win && n < COUNT), onClick: () => restart() }, { label: 'Levels', onClick: back });
        rep = A.ui.report(el, { title: s.win ? 'Level ' + n + ' cleared' : 'Out of lives', sub: s.win ? 'Score ' + s.score : s.left + ' bricks left', stats: [['Stars', st], ['Score', s.score], ['Best', Math.max(prev, s.win ? s.score : 0)], ['Balls lost', s.lost], ['Best combo', 'x' + s.bestMult]], buttons: btn });
        hud();
      }
      const cv = K.canvas(k.stage, (g, w) => {
        const S = w / W; g.save(); g.scale(S, S);
        const al = s.over ? 0 : acc * 60, sx = shake && O.shake !== false ? Math.sin(shake * 3) * shake * .4 : 0; g.translate(sx, 0);
        g.fillStyle = PAPER; g.fillRect(-10, 0, W + 20, H);
        g.fillStyle = '#e4dfd2'; g.fillRect(0, TOPY - 3, W, 3);
        for (let r = 0; r < s.L.R; r++) for (let c = 0; c < COLS; c++) {
          const b = s.bricks[r][c]; if (!b) continue;
          const x = BX0 + c * BW + 1, y = BY0 + r * BH + 1, bw = BW - 2, bh = BH - 2, col = PAL[(r + (n >> 3)) % 6];
          g.lineWidth = 2; g.strokeStyle = INK;
          if (b.steel) { g.fillStyle = '#bdb6a5'; g.fillRect(x, y, bw, bh); g.save(); g.beginPath(); g.rect(x, y, bw, bh); g.clip(); g.strokeStyle = '#6f6b63'; g.lineWidth = 2; for (let i = -bh; i < bw; i += 8) { g.beginPath(); g.moveTo(x + i, y + bh); g.lineTo(x + i + bh, y); g.stroke(); } g.restore(); g.strokeStyle = INK; g.strokeRect(x, y, bw, bh); continue; }
          g.fillStyle = b.hp >= 3 ? INK : col; if (b.t > 4) g.fillStyle = '#fff';
          g.fillRect(x, y, bw, bh);
          if (b.hp >= 3) { g.fillStyle = col; g.fillRect(x + 4, y + 4, bw - 8, bh - 8); }
          if (b.hp === 2 && b.max >= 2) { g.fillStyle = INK; g.fillRect(x, y + bh / 2 - 1, bw, 2); }
          if (b.hp === 3 && b.max === 3) { g.fillStyle = INK; g.fillRect(x + bw / 2 - 1, y, 2, bh); }
          g.strokeRect(x, y, bw, bh);
          if (b.pow) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x + bw / 2, y + bh / 2, 3.2, 0, 6.2832); g.fill(); g.stroke(); }
        }
        g.textAlign = 'center'; g.textBaseline = 'middle';
        for (const c of s.caps) { const y = c.y + CAPV * al; g.fillStyle = KINDS[c.k][1]; g.strokeStyle = INK; g.lineWidth = 2; g.fillRect(c.x - 14, y - 8, 28, 16); g.strokeRect(c.x - 14, y - 8, 28, 16); g.fillStyle = '#fff'; g.font = '700 12px system-ui, sans-serif'; g.fillText(c.k, c.x, y + 1); }
        g.fillStyle = INK; for (const bt of s.bolts) g.fillRect(bt.x - 1.5, bt.y - 8 - 9 * al, 3, 14);
        const p = s.pad; g.fillStyle = INK; g.fillRect(p.x - p.w / 2, PADY, p.w, PADH);
        if (s.laser) { g.fillRect(p.x - p.w / 2 + 4, PADY - 6, 8, 6); g.fillRect(p.x + p.w / 2 - 12, PADY - 6, 8, 6); }
        if (s.catch) { g.fillStyle = PAPER; g.fillRect(p.x - p.w / 2 + 6, PADY + 3, p.w - 12, 3); }
        for (const b of s.balls) { const bx = b.x + (b.stuck ? 0 : b.vx * al), by = b.y + (b.stuck ? 0 : b.vy * al); g.fillStyle = INK; g.beginPath(); g.arc(bx, by, BR, 0, 6.2832); g.fill(); g.fillStyle = PAPER; g.beginPath(); g.arc(bx - 1.6, by - 1.6, 1.5, 0, 6.2832); g.fill(); }
        for (const q of parts) { g.globalAlpha = Math.max(0, 1 - q.t / 22); g.fillStyle = q.c; g.fillRect(q.x, q.y, 4, 4); } g.globalAlpha = 1;
        let sy = TOPY + 10; g.font = '600 11px system-ui, sans-serif'; g.textAlign = 'left';
        for (const [on, name, frac] of [[s.wide, 'Wide', s.wide / T_WIDE], [s.slow, 'Slow', s.slow / T_SLOW], [s.laser, 'Laser', s.laser / T_LASER], [s.catch, 'Catch ' + s.catch, 1]]) { if (!on) continue; g.fillStyle = '#6f6b63'; g.fillText(name, 8, sy + 2); g.fillStyle = INK; g.fillRect(52, sy, 40 * frac, 3); sy += 14; }
        if (s.mult > 1) { g.textAlign = 'right'; g.fillStyle = INK; g.font = '700 18px Georgia, serif'; g.fillText('x' + s.mult, W - 10, TOPY + 16); }
        g.textAlign = 'center';
        if (word) { g.globalAlpha = Math.max(0, 1 - word.t / 60); g.fillStyle = INK; g.font = '700 16px system-ui, sans-serif'; g.fillText(word.text, W / 2, 330 - word.t * .4); g.globalAlpha = 1; }
        if (s.tick < 400 && s.balls.length && s.balls[0].stuck && !s.over) { g.fillStyle = '#6f6b63'; g.font = '14px system-ui, sans-serif'; g.fillText('Drag to move the paddle. Tap to launch.', W / 2, 410); }
        g.restore();
      }, W / H);
      const px = e => { const p = cv.point(e); return p.x * W / cv.w; };
      cv.el.addEventListener('pointerdown', e => { e.preventDefault(); cv.el.setPointerCapture(e.pointerId); drag = { x: px(e), bx: s.pad.x, moved: 0, mouse: e.pointerType === 'mouse' }; if (drag.mouse) target = px(e); });
      cv.el.addEventListener('pointermove', e => {
        if (e.pointerType === 'mouse' && !drag) { target = px(e); return; }
        if (!drag) return; const x = px(e); drag.moved = Math.max(drag.moved, Math.abs(x - drag.x)); target = drag.mouse ? x : drag.bx + (x - drag.x) * 1.35;
      });
      const up = e => { if (drag && drag.moved < 8) fire(s); drag = null; if (e.pointerType !== 'mouse') target = null; };
      cv.el.addEventListener('pointerup', up); cv.el.addEventListener('pointercancel', () => { drag = null; });
      const unkeys = K.keys((key, down) => { keys[key] = down; if (down && key === ' ') { if (s.over) { if (s.win && n < COUNT) { map.refresh(); restart(n + 1); } else restart(); } else fire(s); } if (down && key === 'Escape') back(); });
      const SND = { launch: 'whoosh', paddle: 'tap', wall: 'tick', hit: 'tick', break: 'pop', steel: 'place', power: 'good', lost: 'bad', laser: 'whoosh' };
      function frame(now){
        raf = requestAnimationFrame(frame);
        acc += Math.min(.1, (now - last) / 1000); last = now;
        while (acc >= 1 / 60) {
          acc -= 1 / 60;
          const was = s.over, kx = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0);
          if (keys[' '] && s.laser) fire(s);
          step(s, { tx: target, kx });
          let ticked = 0;
          for (const e of s.ev) {
            if (SND[e.t] && !(e.t === 'wall' && ticked++)) ctx.sfx(SND[e.t]);
            if (e.t === 'break') { const bx = BX0 + e.c * BW + BW / 2, by = BY0 + e.r * BH + BH / 2; for (let i = 0; i < 6; i++) parts.push({ x: bx, y: by, vx: (Math.random() - .5) * 4, vy: -Math.random() * 3, t: 0, c: PAL[(e.r + (n >> 3)) % 6] }); }
            if (e.t === 'power') word = { text: KINDS[e.k][0], t: 0 };
            if (e.t === 'lost') { shake = 10; word = { text: s.lives > 0 ? 'Ball lost' : '', t: 0 }; }
            if (e.t === 'break' || e.t === 'power' || e.t === 'lost') hud();
          }
          for (const q of parts) { q.x += q.vx; q.y += q.vy; q.vy += .25; q.t++; } parts = parts.filter(q => q.t < 22);
          if (word && ++word.t > 60) word = null;
          if (shake > 0) shake--;
          if (s.over && !was) finish();
        }
        cv.redraw();
      }
      hud(); k.note('Tap to launch'); k.buttons([{ label: 'Levels', onClick: back }, { label: 'Restart', onClick: () => restart() }]);
      how = A.ui.howTo(el, { title: 'Brick Builder', key: 'brick-builder', steps: ['Drag to slide the paddle. Tap to launch the ball. On a keyboard use arrows and space.', 'Where the ball lands on the paddle sets its angle: the edges send it sideways, the middle straight up. Grey bricks are steel and never break.', 'Catch falling capsules: W wide, S slow, M multi ball, L laser (tap to shoot), C catch, and a black one for an extra life. Hit bricks without touching the paddle to build a combo.'] });
      raf = requestAnimationFrame(frame);
      view = { destroy(){ cancelAnimationFrame(raf); unkeys(); if (rep) rep.close(); if (how) how.close(); cv.destroy(); k.destroy(); } };
    }
    openMap();
    return { destroy(){ if (view) view.destroy(); if (map) map.destroy(); } };
  }

  function cover(){
    let r = '<rect width="512" height="512" fill="#faf8f3"/>';
    const cols = ['#c4503e', '#d67d2c', '#e3b23c', '#4d8a5c', '#3b6ea8'];
    for (let row = 0; row < 5; row++) for (let c = 0; c < 6; c++) { if (row === 3 && (c === 2 || c === 3)) continue; const x = 40 + c * 72, y = 60 + row * 44; r += `<rect x="${x}" y="${y}" width="68" height="40" fill="${cols[row]}" stroke="#1a1a1a" stroke-width="6"/>`; }
    r += '<rect x="184" y="236" width="68" height="40" fill="#bdb6a5" stroke="#1a1a1a" stroke-width="6"/><path d="M196 276 L228 236 M216 276 L248 236" stroke="#6f6b63" stroke-width="5"/>';
    r += '<path d="M300 420 L360 300" stroke="#1a1a1a" stroke-width="5" stroke-dasharray="4 14" stroke-linecap="round"/>';
    r += '<circle cx="372" cy="288" r="22" fill="#1a1a1a"/><circle cx="365" cy="281" r="6" fill="#faf8f3"/>';
    r += '<rect x="170" y="440" width="170" height="26" fill="#1a1a1a"/>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade) { if (window.Arcade.css) window.Arcade.css(CSS); if (window.Arcade.kit) window.Arcade.kit.paper.add('brick-builder'); }
  Arcade.register({
    id: 'brick-builder', title: 'Brick Builder', tagline: 'Tight breakout. 60 levels.', cat: 'arcade',
    how: 'Slide the paddle and keep the ball in play. Where the ball lands on the paddle sets its angle. Break every brick except the steel ones, catch power-up capsules, and chain hits for a bigger multiplier. Sixty levels get tougher.',
    colors: ['#c4503e', '#d67d2c'], kind: 'solo', modes: [],
    options: [
      { id: 'lives', label: 'Lives', hint: 'Balls you can lose in a level. Stars still count lost balls', type: 'select', choices: [{ v: 3, label: '3' }, { v: 5, label: '5' }, { v: 7, label: '7' }], default: 3 },
      { id: 'paddle', label: 'Paddle size', hint: 'A wide paddle is easier. A small one is a challenge.', type: 'select', choices: [{ v: 'wide', label: 'Wide' }, { v: 'normal', label: 'Normal' }, { v: 'small', label: 'Small' }], default: 'normal' },
      { id: 'sound', label: 'Sound effects', hint: 'Turn the sounds off or on.', type: 'toggle', default: true },
      { id: 'shake', label: 'Screen shake', hint: 'Small shake when you lose a ball', type: 'toggle', default: true }
    ],
    cover, mount,
    sim: { W, H, PADY, PADH, PW, PWW, BR, BW, BH, BX0, BY0, COLS, COUNT, T_WIDE, MAXBALLS, KINDS, buildLevel, reachable, create, step, fire, launch, powerUp, damage, starsOf, shapeOf, rowsOf }
  });
})();
