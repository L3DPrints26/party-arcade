/* Bubble Pop: aim, bounce, match three. 100 levels with stone, bomb and wild bubbles, a ceiling that creeps down when you miss.
   Fixed 60 Hz step; the rules live in the sim so they can be tested in Node. */
(function(){
  'use strict';
  const R = 16, RH = R * Math.sqrt(3), COLS = 11, W = 352, H = 580, SX = W / 2, SY = 536, DEAD = 13, ROWS = 20, SPEED = 10, SUB = 4, LEVELS = 100, MINA = .2;
  const INK = '#1a1a1a', PAPER = '#faf8f3';
  const PAL = ['#c4503e', '#3b6ea8', '#4d8a5c', '#e3b23c', '#76589e', '#2f8c88'];
  const rand = s => { s.seed = (s.seed + 0x6D2B79F5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  /* ---------- grid ---------- */
  const cols = (s, r) => (r + s.par) % 2 === 0 ? COLS : COLS - 1;
  const px = (s, r, c) => R + c * 2 * R + ((r + s.par) % 2 ? R : 0), py = r => R + r * RH;
  function nb(s, r, c){
    const out = [], even = (r + s.par) % 2 === 0;
    const add = (rr, cc) => { if (rr >= 0 && rr < ROWS && cc >= 0 && cc < cols(s, rr)) out.push([rr, cc]); };
    add(r, c - 1); add(r, c + 1);
    for (const rr of [r - 1, r + 1]) { if (even) { add(rr, c - 1); add(rr, c); } else { add(rr, c); add(rr, c + 1); } }
    return out;
  }
  const at = (s, r, c) => s.rows[r][c];
  function colored(s){ let n = 0; for (const row of s.rows) for (const b of row) if (b && b.k !== 'stone') n++; return n; }
  function floating(s){
    const seen = new Set(), q = [];
    for (let c = 0; c < cols(s, 0); c++) if (s.rows[0][c]) { seen.add(c); q.push([0, c]); }
    while (q.length) { const [r, c] = q.pop(); for (const [a, b] of nb(s, r, c)) { const key = a * 32 + b; if (s.rows[a][b] && !seen.has(key)) { seen.add(key); q.push([a, b]); } } }
    const out = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < cols(s, r); c++) if (s.rows[r][c] && !seen.has(r * 32 + c)) out.push([r, c]);
    return out;
  }
  function group(s, r, c, col){
    const seen = new Set([r * 32 + c]), q = [[r, c]], out = [[r, c]];
    while (q.length) {
      const [a, b] = q.pop();
      for (const [x, y] of nb(s, a, b)) {
        const o = s.rows[x][y], key = x * 32 + y;
        if (!o || seen.has(key) || o.k === 'stone') continue;
        if (o.k === 'wild' || o.c === col) { seen.add(key); q.push([x, y]); out.push([x, y]); }
      }
    }
    return out;
  }

  /* ---------- levels ---------- */
  const params = level => ({ n: level < 8 ? 3 : level < 25 ? 4 : level < 50 ? 5 : 6, rows: Math.min(9, 4 + Math.floor(level / 10)), pat: (level - 1) % 7, every: level <= 3 ? 9 : Math.max(4, 7 - Math.floor(level / 30)), stones: level >= 10 ? Math.min(8, Math.floor(level / 12)) : 0, bombs: level >= 15 ? 1 + Math.floor(level / 40) : 0 });
  const filled = (pat, r, c, rows, n) => {
    if (r === 0) return true;
    switch (pat) {
      case 1: return c >= Math.floor(r * .6) && c < n - Math.floor(r * .6);
      case 2: return !(r % 2 && c % 3 === 1);
      case 3: return (r + c) % 2 === 0 || r < 2;
      case 4: return r < 2 || c < 2 || c >= n - 2;
      case 5: return Math.abs(c - 5) <= Math.min(r, rows - 1 - r) + 2;
      default: return true;
    }
  };
  function create(level, o){
    level = Math.max(1, Math.min(LEVELS, level | 0 || 1));
    const p = params(level);
    const s = { level, seed: level * 7919 + 13 + ((o && o.seedAdd) | 0), par: 0, rows: [], n: p.n, every: Math.max(2, p.every + ((o && o.patience) | 0)), noSwap: !!(o && o.swap === false), miss: 0, shots: 0, score: 0, shot: null, cur: null, nxt: null, over: false, won: false, stars: 0, drops: 0, ev: [], tick: 0, total: 0, par0: 0, popped: 0, sinceSp: 0 };
    for (let r = 0; r < ROWS; r++) s.rows.push(new Array(COLS).fill(null));
    const off = level % 6, col = i => (i + off) % 6;
    for (let r = 0; r < p.rows; r++) for (let c = 0; c < cols(s, r); c++) {
      if (p.pat === 6 ? (r > 0 && rand(s) < .3) : !filled(p.pat, r, c, p.rows, cols(s, r))) continue;
      const left = c > 0 && s.rows[r][c - 1], up = r > 0 && nb(s, r, c).map(([a, b]) => a < r && s.rows[a][b]).find(Boolean);
      const x = rand(s);
      s.rows[r][c] = { c: x < .45 && left ? left.c : x < .75 && up ? up.c : col(Math.floor(rand(s) * p.n)), k: 'n' };
    }
    for (const [r, c] of floating(s)) s.rows[r][c] = null;
    const cells = []; for (let r = 1; r < p.rows; r++) for (let c = 0; c < cols(s, r); c++) if (s.rows[r][c]) cells.push([r, c]);
    for (let i = 0; i < p.stones && cells.length; i++) { const [r, c] = cells.splice(Math.floor(rand(s) * cells.length), 1)[0]; s.rows[r][c] = { c: -1, k: 'stone' }; }
    for (let i = 0; i < p.bombs && cells.length; i++) { const [r, c] = cells.splice(Math.floor(rand(s) * cells.length), 1)[0]; if (s.rows[r][c] && s.rows[r][c].k === 'n') s.rows[r][c].k = 'bomb'; }
    s.total = s.par0 = colored(s);
    s.cur = pick(s); s.nxt = pick(s);
    return s;
  }
  function pick(s){
    const count = new Array(6).fill(0);
    for (const row of s.rows) for (const b of row) if (b && b.k !== 'stone' && b.c >= 0) count[b.c]++;
    const live = []; count.forEach((n, i) => { if (n) live.push(i); });
    s.sinceSp++;
    if (s.shots >= 3 && s.sinceSp > 5) {
      const r = rand(s);
      if (s.level >= 3 && r < .09) { s.sinceSp = 0; return { c: live.length ? live[0] : 0, k: 'wild' }; }
      if (s.level >= 8 && r < .17) { s.sinceSp = 0; return { c: live.length ? live[0] : 0, k: 'bomb' }; }
    }
    if (!live.length) return { c: 0, k: 'n' };
    let t = Math.floor(rand(s) * live.reduce((a, c) => a + count[c] + 2, 0));
    for (const c of live) { t -= count[c] + 2; if (t < 0) return { c, k: 'n' }; }
    return { c: live[0], k: 'n' };
  }

  /* ---------- shooting ---------- */
  function hits(s, x, y){
    const r0 = Math.round((y - R) / RH), lim = (2 * R - 4) * (2 * R - 4);
    for (let r = Math.max(0, r0 - 1); r <= Math.min(ROWS - 1, r0 + 1); r++) for (let c = 0; c < cols(s, r); c++) {
      if (!s.rows[r][c]) continue;
      const dx = px(s, r, c) - x, dy = py(r) - y;
      if (dx * dx + dy * dy < lim) return true;
    }
    return false;
  }
  function snap(s, x, y){
    let best = null, bd = 1e9;
    const r0 = Math.round((y - R) / RH);
    for (let r = Math.max(0, r0 - 1); r <= Math.min(ROWS - 1, r0 + 1); r++) for (let c = 0; c < cols(s, r); c++) {
      if (s.rows[r][c]) continue;
      if (r > 0 && !nb(s, r, c).some(([a, b]) => s.rows[a][b])) continue;
      const d = Math.hypot(px(s, r, c) - x, py(r) - y);
      if (d < bd) { bd = d; best = [r, c]; }
    }
    return best;
  }
  function advance(s, p){   // one substep; returns 'wall' | 'land' | null
    p.x += p.vx / SUB; p.y += p.vy / SUB; let res = null;
    if (p.x < R) { p.x = 2 * R - p.x; p.vx = -p.vx; res = 'wall'; }
    else if (p.x > W - R) { p.x = 2 * (W - R) - p.x; p.vx = -p.vx; res = 'wall'; }
    if (p.y <= R || hits(s, p.x, p.y)) return 'land';
    return res;
  }
  function trace(s, ang){
    const p = { x: SX, y: SY, vx: Math.cos(ang) * SPEED, vy: -Math.sin(ang) * SPEED }, pts = [[p.x, p.y]];
    for (let i = 0; i < 900; i++) {
      const r = advance(s, p);
      if (r === 'wall') pts.push([p.x, p.y]);
      if (r === 'land') { pts.push([p.x, p.y]); return { pts, cell: snap(s, p.x, p.y), x: p.x, y: p.y }; }
    }
    return { pts, cell: null, x: p.x, y: p.y };
  }
  function fire(s, ang){
    if (s.shot || s.over || s.won || !isFinite(ang)) return false;
    ang = Math.max(MINA, Math.min(Math.PI - MINA, ang));
    s.shot = { x: SX, y: SY, vx: Math.cos(ang) * SPEED, vy: -Math.sin(ang) * SPEED, b: s.cur };
    s.cur = s.nxt; s.nxt = pick(s); s.shots++;
    s.ev.push({ t: 'fire' });
    return true;
  }
  function swap(s){ if (s.noSwap || s.shot || s.over || s.won) return false; const t = s.cur; s.cur = s.nxt; s.nxt = t; s.ev.push({ t: 'swap' }); return true; }
  function dropRow(s){
    s.rows.unshift(new Array(COLS).fill(null)); s.rows.pop();
    s.par = (s.par + 1) % 2;
    const count = new Array(6).fill(0), live = [];
    for (const row of s.rows) for (const b of row) if (b && b.k !== 'stone' && b.c >= 0) count[b.c]++;
    count.forEach((n, i) => { if (n) live.push(i); });
    let prev = -1;
    for (let c = 0; c < cols(s, 0); c++) { const x = rand(s); const col = x < .35 && prev >= 0 ? prev : live[Math.floor(rand(s) * live.length)]; if (col === undefined) continue; s.rows[0][c] = { c: col, k: 'n' }; prev = col; }
    s.drops++; s.ev.push({ t: 'drop' });
  }
  function resolve(s, r, c){
    const b = s.rows[r][c]; let pop = [];
    if (b.k === 'bomb') { pop = [[r, c]].concat(nb(s, r, c).filter(([a, d]) => s.rows[a][d])); }
    else {
      if (b.k === 'wild') {
        let bc = -1, bn = 0;
        for (const [a, d] of nb(s, r, c)) { const o = s.rows[a][d]; if (!o || o.k === 'stone' || o.k === 'wild') continue; b.c = o.c; const n = group(s, r, c, o.c).length; if (n > bn) { bn = n; bc = o.c; } }
        b.c = bc;
      }
      if (b.c >= 0 || b.k === 'wild') { const g = group(s, r, c, b.c); if (g.length >= 3) pop = g; }
    }
    // bombs inside a popped group blow up their neighbours too
    for (let i = 0; i < pop.length; i++) { const [a, d] = pop[i]; if (s.rows[a][d] && s.rows[a][d].k === 'bomb' && !(a === r && d === c && b.k === 'bomb')) for (const [x, y] of nb(s, a, d)) if (s.rows[x][y] && !pop.some(q => q[0] === x && q[1] === y)) pop.push([x, y]); }
    const gone = [];
    for (const [a, d] of pop) { const o = s.rows[a][d]; gone.push({ x: px(s, a, d), y: py(a), c: o.c, k: o.k }); s.rows[a][d] = null; }
    let fell = [];
    if (pop.length) { fell = floating(s); for (const [a, d] of fell) { const o = s.rows[a][d]; gone.push({ x: px(s, a, d), y: py(a), c: o.c, k: o.k, fall: true }); s.rows[a][d] = null; } }
    s.score += pop.length * 10 + (pop.length > 4 ? (pop.length - 4) * 10 : 0) + fell.length * 25;
    s.popped += pop.length + fell.length;
    if (gone.length) s.ev.push({ t: 'pop', cells: gone, n: pop.length, fell: fell.length });
    return pop.length;
  }
  function land(s){
    const p = s.shot; s.shot = null;
    const cell = snap(s, p.x, p.y);
    if (!cell) { s.over = true; s.ev.push({ t: 'over' }); return; }
    const [r, c] = cell; s.rows[r][c] = { c: p.b.c, k: p.b.k };
    s.ev.push({ t: 'land', r, c, x: p.x, y: p.y });
    const n = resolve(s, r, c);
    if (colored(s) === 0) { win(s); return; }
    if (n) s.miss = 0; else if (++s.miss >= s.every) { s.miss = 0; dropRow(s); }
    if (s.rows.slice(DEAD).some(row => row.some(Boolean))) { s.over = true; s.ev.push({ t: 'over' }); return; }
    // keep the shooter loaded with colors that still exist
    const alive = new Set(); for (const row of s.rows) for (const b of row) if (b && b.k !== 'stone') alive.add(b.c);
    for (const key of ['cur', 'nxt']) if (s[key].k === 'n' && !alive.has(s[key].c)) s[key] = pick(s);
  }
  function win(s){
    s.won = true;
    const par = Math.ceil(s.par0 * .42);
    s.stars = s.shots <= par ? 3 : s.shots <= par * 1.5 + 2 ? 2 : 1;
    s.ev.push({ t: 'win' });
  }
  function step(s){
    s.tick++;
    if (!s.shot || s.over || s.won) return;
    for (let i = 0; i < SUB; i++) { const r = advance(s, s.shot); if (r === 'wall') s.ev.push({ t: 'wall' }); if (r === 'land') { land(s); return; } }
  }
  // test pilot: try many angles, prefer pops, then touching the same color, then low rows
  function bot(s){
    let best = null, bs = -1e9;
    for (let a = 12; a <= 168; a += 1.5) {
      const ang = a * Math.PI / 180, tr = trace(s, ang); if (!tr.cell) continue;
      const [r, c] = tr.cell, b = s.cur;
      let sc = -r * 3;
      const near = nb(s, r, c).map(([x, y]) => s.rows[x][y]).filter(Boolean);
      if (b.k === 'bomb') sc += near.length * 20;
      else {
        sc += near.filter(o => o.c === b.c || o.k === 'wild').length * 12;
        s.rows[r][c] = { c: b.c, k: b.k };
        const g = b.k === 'wild' ? [] : group(s, r, c, b.c); s.rows[r][c] = null;
        if (g.length >= 3) sc += 100 + g.length * 10;
        if (b.k === 'wild') sc += near.length * 25;
      }
      if (sc > bs) { bs = sc; best = ang; }
    }
    return best == null ? Math.PI / 2 : best;
  }

  /* ---------- drawing ---------- */
  function glyph(g, c, x, y){
    g.fillStyle = INK; g.strokeStyle = INK; g.lineWidth = 2;
    const q = [() => g.fillRect(x - 2, y - 2, 4, 4), () => g.fillRect(x - 5, y - 1.5, 10, 3), () => { g.beginPath(); g.arc(x, y, 4, 0, 6.283); g.stroke(); }, () => { g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x + 4, y); g.lineTo(x, y + 5); g.lineTo(x - 4, y); g.closePath(); g.fill(); }, () => { g.fillRect(x - 5, y - 2, 3.5, 4); g.fillRect(x + 1.5, y - 2, 3.5, 4); }, () => { g.beginPath(); g.moveTo(x - 4, y + 4); g.lineTo(x + 4, y - 4); g.stroke(); }];
    q[c % 6]();
  }
  function bubble(g, b, x, y, sc){
    const r = R * (sc == null ? 1 : sc) - 1; if (r <= 0) return;
    g.beginPath(); g.arc(x, y, r, 0, 6.283);
    if (b.k === 'stone') { g.fillStyle = '#8b867b'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); g.beginPath(); g.moveTo(x - 6 * sc, y - 3 * sc); g.lineTo(x + 3 * sc, y - 7 * sc); g.moveTo(x - 4 * sc, y + 6 * sc); g.lineTo(x + 7 * sc, y + 1 * sc); g.lineWidth = 1.5; g.stroke(); return; }
    if (b.k === 'wild') {
      g.fillStyle = '#fff'; g.fill();
      for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, i * 1.5708, (i + 1) * 1.5708); g.closePath(); g.fillStyle = PAL[[0, 1, 3, 2][i]]; g.fill(); }
      g.beginPath(); g.arc(x, y, r, 0, 6.283); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); return;
    }
    g.fillStyle = PAL[b.c] || '#999'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
    if (b.k === 'bomb') { g.fillStyle = INK; g.beginPath(); g.arc(x, y, 7 * sc, 0, 6.283); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x - 4 * sc, y); g.lineTo(x + 4 * sc, y); g.moveTo(x, y - 4 * sc); g.lineTo(x, y + 4 * sc); g.stroke(); }
    else if (sc > .6) glyph(g, b.c, x, y);
  }
  const CSS = '.g-bubble-pop{touch-action:none}.g-bubble-pop .kit-stage{padding:4px}';

  function mount(el, ctx){
    const A = window.Arcade, K = A.kit;
    const O = ctx.opts || {}, mk = l => create(l, { patience: O.patience, swap: O.swap });
    let map = null, view = null;
    const open = () => { if (view) { view.destroy(); view = null; } if (!map) map = A.ui.levelSelect(el, { count: LEVELS, save: ctx.save, cols: 5, title: 'Bubble Pop', onPick: play }); else { map.el.style.display = ''; map.refresh(); } };
    function play(level){
      if (view) { view.destroy(); view = null; }
      map.el.style.display = 'none';
      const k = K.frame(el); k.root.classList.add('g-bubble-pop');
      const how = A.ui.howTo(el, { title: 'Bubble Pop', key: 'bubble-pop', steps: ['Drag to aim, let go to shoot. Shots bounce off the side walls.', 'Match three or more of a color to pop them. Anything left hanging falls.', 'Bomb pops its neighbors, the striped bubble matches any color, stone bubbles only fall.', 'Miss too often and the ceiling lowers. Clear every colored bubble to win.'] });
      let s = mk(level), raf = 0, last = performance.now(), acc = 0, rep = null, paused = false, al = 0, aim = Math.PI / 2, aiming = false, hover = false, bits = [], settle = null, dropAnim = 0, over = false, keyDir = 0, intro = 150, shown = '';
      const hud = () => { const key = [s.score, s.miss, colored(s), s.level].join(); if (key === shown) return; shown = key; k.stats([['Level', s.level], ['Score', s.score], ['Drop in', s.every - s.miss], ['Bubbles', colored(s)]]); };
      const buttons = () => k.buttons([{ label: 'Levels', onClick: open }, { label: 'Restart', onClick: () => restart() }, { label: 'Help', onClick: () => how.show() }]);
      function restart(l){ if (rep) rep.close(); rep = null; s = mk(l || s.level); bits = []; settle = null; dropAnim = 0; over = false; intro = 120; shown = ''; hud(); }
      function finish(won){
        if (over) return; over = true;
        if (won) {
          ctx.sfx('win'); map.complete(s.level, s.stars);
          const total = Object.values(ctx.save.get('lv.stars', {}) || {}).reduce((a, b) => a + b, 0); if (total > (ctx.best.get() || 0)) ctx.best.set(total);
          rep = A.ui.report(el, { title: 'Level ' + s.level + ' cleared', sub: '*'.repeat(s.stars).replace(/\*/g, '★') + '  ' + s.shots + ' shots', stats: [['Score', s.score], ['Shots', s.shots], ['Ceiling drops', s.drops], ['Stars', s.stars]], buttons: [s.level < LEVELS ? { label: 'Next level', primary: true, onClick: () => restart(s.level + 1) } : null, { label: 'Replay', onClick: () => restart() }, { label: 'Levels', onClick: open }].filter(Boolean) });
        } else {
          ctx.sfx('lose');
          rep = A.ui.report(el, { title: 'The ceiling got you', sub: 'Level ' + s.level + ', ' + colored(s) + ' bubbles left', stats: [['Score', s.score], ['Shots', s.shots], ['Ceiling drops', s.drops]], buttons: [{ label: 'Try again', primary: true, onClick: () => restart() }, { label: 'Levels', onClick: open }] });
        }
      }
      function events(){
        for (const e of s.ev) {
          if (e.t === 'fire') ctx.sfx('whoosh');
          else if (e.t === 'wall') ctx.sfx('tick');
          else if (e.t === 'land') { ctx.sfx('place'); settle = { r: e.r, c: e.c, x: e.x, y: e.y, t: 0 }; }
          else if (e.t === 'pop') { ctx.sfx(e.n >= 5 || e.fell ? 'good' : 'pop'); for (const c of e.cells) bits.push({ x: c.x, y: c.y, vx: c.fall ? (c.x - SX) * .004 : 0, vy: c.fall ? 0 : 0, c: c.c, k: c.k, t: 0, fall: !!c.fall }); }
          else if (e.t === 'drop') { ctx.sfx('bad'); dropAnim = 1; }
          else if (e.t === 'swap') ctx.sfx('tap');
          else if (e.t === 'win') setTimeout(() => finish(true), 450);
          else if (e.t === 'over') setTimeout(() => finish(false), 300);
        }
        s.ev.length = 0;
      }
      const cv = K.canvas(k.stage, (g, w, h) => {
        const u = w / W; g.save(); g.scale(u, u);
        g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
        g.strokeStyle = '#d9d4c8'; g.lineWidth = 1; g.strokeRect(.5, .5, W - 1, H - 1);
        g.lineJoin = 'round'; g.lineCap = 'round';
        const dy = -RH * dropAnim * dropAnim;
        g.fillStyle = '#e8e2d2'; g.fillRect(0, 0, W, 5);
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < cols(s, r); c++) {
          const b = s.rows[r][c]; if (!b) continue;
          let x = px(s, r, c), y = py(r) + dy, sc = 1;
          if (settle && settle.r === r && settle.c === c) { const e = Math.min(1, settle.t / 7), q = 1 - (1 - e) * (1 - e); x = settle.x + (x - settle.x) * q; y = settle.y + (y - settle.y) * q; }
          bubble(g, b, x, y, sc);
        }
        const ly = py(DEAD) - RH / 2 - 2; g.setLineDash([6, 6]); g.strokeStyle = '#c4503e'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, ly); g.lineTo(W, ly); g.stroke(); g.setLineDash([]);
        for (const b of bits) {
          const e = b.t / (b.fall ? 40 : 10);
          if (b.fall) { bubble(g, b, b.x, b.y, 1); }
          else { g.globalAlpha = 1 - e; bubble(g, b, b.x, b.y, 1 - e * .6); g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.arc(b.x, b.y, R * (.6 + e * 1.1), 0, 6.283); g.stroke(); g.globalAlpha = 1; }
        }
        // aim guide
        if (O.guide !== false && (aiming || hover || keyDir) && !s.shot && !s.over && !s.won) {
          const tr = trace(s, aim); let d = 0, nextAt = 14;
          for (let i = 1; i < tr.pts.length; i++) {
            const [x0, y0] = tr.pts[i - 1], [x1, y1] = tr.pts[i], len = Math.hypot(x1 - x0, y1 - y0);
            while (nextAt <= d + len) { const t = (nextAt - d) / len; g.fillStyle = INK; g.fillRect(x0 + (x1 - x0) * t - 1.8, y0 + (y1 - y0) * t - 1.8, 3.6, 3.6); nextAt += 16; }
            d += len;
          }
          if (O.landing !== false && tr.cell) { g.globalAlpha = .45; g.beginPath(); g.arc(px(s, tr.cell[0], tr.cell[1]), py(tr.cell[0]), R - 2, 0, 6.283); g.strokeStyle = INK; g.lineWidth = 2; g.setLineDash([4, 4]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
        }
        // shooter
        g.fillStyle = INK; g.beginPath(); g.moveTo(SX - 26, H); g.lineTo(SX - 14, SY + 14); g.lineTo(SX + 14, SY + 14); g.lineTo(SX + 26, H); g.closePath(); g.fill();
        g.save(); g.translate(SX, SY); g.rotate(-aim + Math.PI / 2); g.fillStyle = INK; g.fillRect(-4, -30, 8, 22); g.restore();
        if (s.shot) bubble(g, s.shot.b, s.shot.x, s.shot.y, 1); else if (!s.over) bubble(g, s.cur, SX, SY, 1);
        g.fillStyle = '#6f6b63'; g.font = '11px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('Next', 50, SY + 30);
        bubble(g, s.nxt, 50, SY, .8); g.beginPath(); g.arc(50, SY, R + 3, 0, 6.283); g.strokeStyle = '#bdb6a5'; g.lineWidth = 1; g.stroke();
        for (let i = 0; i < s.every; i++) { g.fillStyle = i < s.miss ? '#c4503e' : '#d9d4c8'; g.fillRect(W - 34 + (i % 5) * 7, SY - 10 + Math.floor(i / 5) * 8, 5, 5); }
        if (intro > 0 && !s.over) { g.globalAlpha = Math.min(1, intro / 30); g.fillStyle = INK; g.font = '700 22px Georgia, serif'; g.textAlign = 'center'; g.fillText('Level ' + s.level, W / 2, 440); g.globalAlpha = 1; }
        if (paused) { g.fillStyle = 'rgba(250,248,243,.85)'; g.fillRect(0, 0, W, H); }
        g.restore();
      }, W / H);
      const pos = e => { const p = cv.point(e); return { x: p.x * W / cv.w, y: p.y * H / cv.h }; };
      const aimTo = p => { const a = Math.atan2(SY - p.y, p.x - SX); aim = Math.max(MINA, Math.min(Math.PI - MINA, a)); };
      let downOnNext = false;
      cv.el.addEventListener('pointerdown', e => { e.preventDefault(); const p = pos(e); cv.el.setPointerCapture(e.pointerId); if (Math.hypot(p.x - 50, p.y - SY) < 30) { downOnNext = true; return; } downOnNext = false; aiming = true; aimTo(p); });
      cv.el.addEventListener('pointermove', e => { const p = pos(e); if (aiming) aimTo(p); else if (e.pointerType === 'mouse') { hover = true; if (p.y < SY - 20) aimTo(p); } });
      cv.el.addEventListener('pointerup', e => { const p = pos(e); if (downOnNext) { downOnNext = false; if (Math.hypot(p.x - 50, p.y - SY) < 30) swap(s); return; } if (!aiming) return; aiming = false; aimTo(p); fire(s, aim); });
      cv.el.addEventListener('pointercancel', () => { aiming = false; downOnNext = false; });
      cv.el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hover = false; });
      const unkeys = K.keys((key, down) => {
        if (key === 'ArrowLeft' || key === 'a') keyDir = down ? -1 : (keyDir === -1 ? 0 : keyDir);
        if (key === 'ArrowRight' || key === 'd') keyDir = down ? 1 : (keyDir === 1 ? 0 : keyDir);
        if (down && (key === ' ' || key === 'ArrowUp' || key === 'Enter')) { if (s.won || s.over) { /* report buttons handle it */ } else fire(s, aim); }
        if (down && (key === 'ArrowDown' || key === 'x' || key === 'c')) swap(s);
        if (down && key === 'p') paused = !paused;
      });
      function frame(now){
        raf = requestAnimationFrame(frame);
        acc += Math.min(.1, (now - last) / 1000); last = now;
        while (acc >= 1 / 60) {
          acc -= 1 / 60;
          if (paused) continue;
          if (keyDir) aim = Math.max(MINA, Math.min(Math.PI - MINA, aim - keyDir * .028));
          step(s); events();
          for (const b of bits) { b.t++; if (b.fall) { b.vy += .5; b.y += b.vy; b.x += b.vx * 8; } }
          bits = bits.filter(b => b.fall ? b.y < H + 20 && b.t < 70 : b.t < 10);
          if (settle && ++settle.t > 8) settle = null;
          if (dropAnim > 0) dropAnim = Math.max(0, dropAnim - 1 / 14);
          if (intro > 0) intro--;
          hud();
        }
        al = acc * 60;
        cv.redraw();
      }
      buttons(); hud();
      raf = requestAnimationFrame(frame);
      view = { destroy(){ cancelAnimationFrame(raf); unkeys(); how.close(); if (rep) rep.close(); cv.destroy(); k.destroy(); } };
    }
    open();
    return { destroy(){ if (view) view.destroy(); if (map) map.destroy(); } };
  }

  /* ---------- cover ---------- */
  function cover(){
    let r = '<rect width="512" height="512" fill="#faf8f3"/><rect y="0" width="512" height="14" fill="#e8e2d2"/>';
    const bub = (x, y, c, rad) => { r += `<circle cx="${x}" cy="${y}" r="${rad}" fill="${PAL[c]}" stroke="#1a1a1a" stroke-width="6"/>`; };
    const rows = [[0, 1, 1, 2, 2, 3, 3], [4, 0, 0, 1, 2, 2], [3, 4, 0, 1, 1, 2, 2], [3, 3, 4, 0, 5, 5]];
    rows.forEach((row, ri) => row.forEach((c, ci) => bub(40 + ci * 72 + (ri % 2 ? 36 : 0), 50 + ri * 62, c, 33)));
    r += '<path d="M256 470L256 330" stroke="#1a1a1a" stroke-width="6" stroke-dasharray="4 20" stroke-linecap="round"/>';
    bub(256, 480, 1, 33);
    r += '<path d="M200 512L226 490H286L312 512Z" fill="#1a1a1a"/>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade) { if (window.Arcade.css) window.Arcade.css(CSS); if (window.Arcade.kit) window.Arcade.kit.paper.add('bubble-pop'); }
  Arcade.register({
    id: 'bubble-pop', title: 'Bubble Pop', tagline: '100 levels. Aim, bounce, pop.', cat: 'puzzle',
    how: 'Aim and shoot bubbles; they bounce off the side walls. Match three or more of a color to pop them, and anything left hanging falls. Bombs, wild bubbles and stone bubbles appear in later levels. Clear every colored bubble before the ceiling reaches the red line.',
    colors: ['#3b6ea8', '#1a2a44'], kind: 'solo', modes: [],
    options: [
      { id: 'guide', label: 'Aim guide', hint: 'Dotted line that follows your shot, bounces included', type: 'toggle', default: true },
      { id: 'landing', label: 'Landing marker', hint: 'Dashed ring where the bubble will stick', type: 'toggle', default: true },
      { id: 'patience', label: 'Ceiling drops after', hint: 'How many misses in a row before the ceiling comes down', type: 'select', choices: [{ v: -2, label: 'Sooner' }, { v: 0, label: 'Normal' }, { v: 2, label: 'Later' }, { v: 4, label: 'Much later' }], default: 0 },
      { id: 'swap', label: 'Swap bubbles', hint: 'Allow switching the loaded bubble with the next one', type: 'toggle', default: true }
    ],
    cover, mount,
    sim: { W, H, SX, SY, R, RH, COLS, DEAD, LEVELS, create, step, fire, swap, trace, bot, nb, cols, px, py, floating, group, colored, resolve, dropRow, params, snap }
  });
})();
