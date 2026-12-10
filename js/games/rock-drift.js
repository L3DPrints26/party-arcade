/* Rock Drift: rotate, thrust and shoot. Rocks split, saucers hunt you, waves get meaner. Optional second ship on the same keyboard.
   Fixed 60 Hz step, all rules in the sim (testable in Node). */
(function(){
  'use strict';
  const W = 360, H = 540, TURN = .075, PUSH = .1, DRAG = .994, VMAX = 6.2, BSPEED = 8.5, BLIFE = 52, BMAX = 4, COOL = 9;
  const RAD = [0, 10, 18, 30, 50], PTS = [0, 100, 50, 20, 150];
  const INK = '#1a1a1a', PAPER = '#faf8f3', ROCK = '#ece7da', RED = '#c4503e', BLUE = '#3b6ea8';
  const rand = s => { s.seed = (s.seed + 0x6D2B79F5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const wrapX = x => x < 0 ? x + W : x >= W ? x - W : x, wrapY = y => y < 0 ? y + H : y >= H ? y - H : y;
  const dist = (a, b) => { let dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y); if (dx > W / 2) dx = W - dx; if (dy > H / 2) dy = H - dy; return Math.hypot(dx, dy); };

  /* ---------- rules ---------- */
  function create(o){
    o = o || {};
    const s = { seed: (o.seed || 1) | 0, tick: 0, n: o.ships === 2 ? 2 : 1, wave: 0, score: 0, over: false, ships: [], rocks: [], bullets: [], ufos: [], ub: [], ev: [], next: 30, ufoT: 900, saucers: o.saucers !== false, spd: [.75, 1, 1.3][(o.speed | 0)] || 1, nextLife: 10000, hist: [], rocksKilled: 0, ufosKilled: 0 };
    for (let i = 0; i < s.n; i++) s.ships.push({ id: i, x: W / 2 + (s.n === 2 ? (i ? 30 : -30) : 0), y: H / 2, px: 0, py: 0, a: -Math.PI / 2, pa: -Math.PI / 2, vx: 0, vy: 0, cd: 0, inv: 120, alive: true, lives: Math.max(1, Math.min(6, o.lives | 0 || 3)), wait: 0, thrust: false });
    return s;
  }
  function makeRock(s, x, y, size, vx, vy){
    const n = 9 + Math.floor(rand(s) * 3), pts = [];
    for (let i = 0; i < n; i++) pts.push(.72 + rand(s) * .36);
    return { x, y, px: x, py: y, vx, vy, size, r: RAD[size], a: rand(s) * 6.28, va: (rand(s) - .5) * .03, pts };
  }
  const speedOf = (s, size) => (s.spd || 1) * Math.min(1.7, .45 + s.wave * .07) * (1 + (3 - Math.min(size, 3)) * .32);
  function spawnWave(s){
    s.wave++; const w = s.wave;
    if (w > 1) s.hist.push(s.score);
    const plan = [];
    if (w % 5 === 0) { plan.push(4, 3, 3); }
    else if (w % 3 === 0) { for (let i = 0; i < 5 + w; i++) plan.push(2); }
    else for (let i = 0; i < Math.min(9, 3 + w); i++) plan.push(3);
    for (const size of plan) {
      let x, y, tries = 0;
      do { const side = rand(s) < .5; x = side ? rand(s) * W : (rand(s) < .5 ? 0 : W - 1); y = side ? (rand(s) < .5 ? 0 : H - 1) : rand(s) * H; tries++; }
      while (tries < 20 && s.ships.some(sh => sh.alive && dist(sh, { x, y }) < 140));
      const a = rand(s) * 6.283, v = speedOf(s, size) * (.7 + rand(s) * .6);
      s.rocks.push(makeRock(s, x, y, size, Math.cos(a) * v, Math.sin(a) * v));
    }
    s.ev.push({ t: 'wave', w });
  }
  function scoreAdd(s, v){
    s.score += v;
    while (s.score >= s.nextLife) { s.nextLife += 10000; const sh = s.ships.find(q => q.lives > 0 && q.lives < 6) || s.ships[0]; sh.lives++; s.ev.push({ t: 'life' }); }
  }
  function breakRock(s, i){
    const r = s.rocks[i]; s.rocks.splice(i, 1);
    scoreAdd(s, PTS[r.size]); s.rocksKilled++;
    s.ev.push({ t: 'rock', x: r.x, y: r.y, size: r.size });
    if (r.size > 1 && s.rocks.length < 40) {
      const kids = r.size === 4 ? 3 : 2, cs = r.size === 4 ? 3 : r.size - 1;
      const base = rand(s) * 6.283;
      for (let k = 0; k < kids; k++) {
        const a = base + k * 6.283 / kids, v = speedOf(s, cs) * (.8 + rand(s) * .5);
        s.rocks.push(makeRock(s, r.x, r.y, cs, r.vx * .5 + Math.cos(a) * v, r.vy * .5 + Math.sin(a) * v));
      }
    }
  }
  function killShip(s, sh){
    sh.alive = false; sh.lives--; sh.wait = 100; sh.vx = sh.vy = 0;
    s.ev.push({ t: 'die', x: sh.x, y: sh.y, id: sh.id });
    if (s.ships.every(q => !q.alive && q.lives <= 0)) { s.over = true; s.hist.push(s.score); s.ev.push({ t: 'over' }); }
  }
  function step(s, inp){
    if (s.over) return;
    s.tick++;
    inp = inp || [];
    // ships
    for (const sh of s.ships) {
      sh.px = sh.x; sh.py = sh.y; sh.pa = sh.a;
      if (!sh.alive) {
        if (sh.lives > 0 && --sh.wait <= 0) {
          const home = { x: W / 2 + (s.n === 2 ? (sh.id ? 30 : -30) : 0), y: H / 2 };
          if (!s.rocks.some(r => dist(r, home) < r.r + 70) || sh.wait < -240) { sh.alive = true; sh.x = sh.px = home.x; sh.y = sh.py = home.y; sh.a = sh.pa = -Math.PI / 2; sh.vx = sh.vy = 0; sh.inv = 120; }
        }
        continue;
      }
      const k = inp[sh.id] || {};
      if (k.l) sh.a -= TURN; if (k.r) sh.a += TURN;
      sh.thrust = !!k.t;
      if (k.t) { sh.vx += Math.cos(sh.a) * PUSH; sh.vy += Math.sin(sh.a) * PUSH; }
      sh.vx *= DRAG; sh.vy *= DRAG;
      const sp = Math.hypot(sh.vx, sh.vy); if (sp > VMAX) { sh.vx *= VMAX / sp; sh.vy *= VMAX / sp; }
      sh.x = wrapX(sh.x + sh.vx); sh.y = wrapY(sh.y + sh.vy);
      if (sh.cd > 0) sh.cd--;
      if (sh.inv > 0) sh.inv--;
      if (k.f && sh.cd <= 0 && s.bullets.filter(b => b.o === sh.id).length < BMAX) {
        sh.cd = COOL;
        s.bullets.push({ x: sh.x + Math.cos(sh.a) * 12, y: sh.y + Math.sin(sh.a) * 12, px: sh.x, py: sh.y, vx: Math.cos(sh.a) * BSPEED + sh.vx * .4, vy: Math.sin(sh.a) * BSPEED + sh.vy * .4, life: BLIFE, o: sh.id });
        s.ev.push({ t: 'shot', id: sh.id });
      }
    }
    for (const b of s.bullets) { b.px = b.x; b.py = b.y; b.x = wrapX(b.x + b.vx); b.y = wrapY(b.y + b.vy); b.life--; }
    s.bullets = s.bullets.filter(b => b.life > 0);
    for (const b of s.ub) { b.px = b.x; b.py = b.y; b.x = wrapX(b.x + b.vx); b.y = wrapY(b.y + b.vy); b.life--; }
    s.ub = s.ub.filter(b => b.life > 0);
    for (const r of s.rocks) { r.px = r.x; r.py = r.y; r.x = wrapX(r.x + r.vx); r.y = wrapY(r.y + r.vy); r.a += r.va; }
    // saucers
    if (s.saucers !== false && s.wave >= 2 && !s.ufos.length && --s.ufoT <= 0 && s.rocks.length) {
      const small = rand(s) < Math.min(.7, .1 + s.wave * .06), left = rand(s) < .5;
      s.ufos.push({ x: left ? 0 : W - 1, y: 60 + rand(s) * (H - 120), px: 0, py: 0, vx: (left ? 1 : -1) * (small ? 1.5 : 1.0), vy: 0, small, r: small ? 9 : 15, cd: 60, turn: 70 });
      s.ufoT = Math.max(500, 1500 - s.wave * 60) + Math.floor(rand(s) * 400);
      s.ev.push({ t: 'ufo' });
    }
    for (let i = s.ufos.length - 1; i >= 0; i--) {
      const u = s.ufos[i]; u.px = u.x; u.py = u.y;
      u.x += u.vx; u.y = wrapY(u.y + u.vy);
      if (--u.turn <= 0) { u.turn = 50 + Math.floor(rand(s) * 50); u.vy = [-1, 0, 1][Math.floor(rand(s) * 3)] * .9; }
      if (u.x < -30 || u.x > W + 30) { s.ufos.splice(i, 1); continue; }
      if (--u.cd <= 0) {
        u.cd = u.small ? 62 : 85;
        const t = s.ships.filter(q => q.alive);
        let a = rand(s) * 6.283;
        if (t.length && (u.small || rand(s) < .35)) { const q = t[Math.floor(rand(s) * t.length)], err = Math.max(.04, .55 - s.wave * .045) * (u.small ? 1 : 2); a = Math.atan2(q.y - u.y, q.x - u.x) + (rand(s) - .5) * err; }
        s.ub.push({ x: u.x, y: u.y, px: u.x, py: u.y, vx: Math.cos(a) * 3.4, vy: Math.sin(a) * 3.4, life: 85 });
      }
    }
    // bullets hit rocks and saucers
    for (let bi = s.bullets.length - 1; bi >= 0; bi--) {
      const b = s.bullets[bi]; let hit = false;
      for (let i = s.rocks.length - 1; i >= 0 && !hit; i--) if (dist(b, s.rocks[i]) < s.rocks[i].r + 1) { breakRock(s, i); hit = true; }
      for (let i = s.ufos.length - 1; i >= 0 && !hit; i--) if (dist(b, s.ufos[i]) < s.ufos[i].r + 2) { const u = s.ufos[i]; s.ufos.splice(i, 1); scoreAdd(s, u.small ? 1000 : 200); s.ufosKilled++; s.ev.push({ t: 'rock', x: u.x, y: u.y, size: 2 }); hit = true; }
      if (hit) s.bullets.splice(bi, 1);
    }
    // ships get hit
    for (const sh of s.ships) {
      if (!sh.alive || sh.inv > 0) continue;
      let dead = false;
      for (let i = s.rocks.length - 1; i >= 0; i--) if (dist(sh, s.rocks[i]) < s.rocks[i].r * .86 + 6) { breakRock(s, i); dead = true; break; }
      if (!dead) for (const b of s.ub) if (dist(sh, b) < 8) { dead = true; b.life = 0; break; }
      if (!dead) for (let i = 0; i < s.ufos.length; i++) if (dist(sh, s.ufos[i]) < s.ufos[i].r + 6) { s.ufos.splice(i, 1); dead = true; break; }
      if (dead) killShip(s, sh);
    }
    if (!s.rocks.length && !s.ufos.length && !s.over) { if (--s.next <= 0) { spawnWave(s); s.next = 100; } }
  }
  // simple stand-in pilot for tests: turn toward the nearest rock and shoot, push away if one gets close
  function bot(s, id){
    const sh = s.ships[id]; if (!sh.alive) return {};
    let best = null, bd = 1e9;
    for (const r of s.rocks) { const d = dist(sh, r); if (d < bd) { bd = d; best = r; } }
    const k = { l: false, r: false, t: false, f: false };
    if (!best) return k;
    let dx = best.x - sh.x, dy = best.y - sh.y;
    if (dx > W / 2) dx -= W; if (dx < -W / 2) dx += W; if (dy > H / 2) dy -= H; if (dy < -H / 2) dy += H;
    const want = Math.atan2(dy + best.vy * bd / BSPEED, dx + best.vx * bd / BSPEED);
    let d = want - sh.a; d = Math.atan2(Math.sin(d), Math.cos(d));
    if (d > .06) k.r = true; else if (d < -.06) k.l = true;
    k.f = Math.abs(d) < .12;
    if (bd < 90 && Math.hypot(sh.vx, sh.vy) < 2.5 && Math.abs(d) > 2) k.t = true;
    return k;
  }

  /* ---------- drawing ---------- */
  const BTN = [{ k: 'l', x: 10, w: 78, label: 'Left' }, { k: 'r', x: 98, w: 78, label: 'Right' }, { k: 't', x: 186, w: 78, label: 'Thrust' }, { k: 'f', x: 274, w: 78, label: 'Fire' }];
  const BY = 556, BH = 76;
  function shipPath(g, x, y, a, sc){
    g.beginPath();
    g.moveTo(x + Math.cos(a) * 12 * sc, y + Math.sin(a) * 12 * sc);
    g.lineTo(x + Math.cos(a + 2.5) * 11 * sc, y + Math.sin(a + 2.5) * 11 * sc);
    g.lineTo(x + Math.cos(a + Math.PI) * 4 * sc, y + Math.sin(a + Math.PI) * 4 * sc);
    g.lineTo(x + Math.cos(a - 2.5) * 11 * sc, y + Math.sin(a - 2.5) * 11 * sc);
    g.closePath();
  }
  const CSS = '.g-rock-drift{touch-action:none}.g-rock-drift .kit-stage{padding:4px}';

  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit;
    const k = kit.frame(el); k.root.classList.add('g-rock-drift');
    const O = ctx.opts || {}, mk = () => create({ ships: O.ships ? +O.ships : ctx.save.get('ships', 1), lives: O.lives, saucers: O.saucers, speed: O.speed, seed: (Date.now() & 0xffff) | 1 });
    let s = mk(), raf = 0, last = performance.now(), acc = 0, paused = false, rep = null, bits = [], flash = 0, best = ctx.best.get() || 0, touch = false, shown = 0;
    const keys = {}, held = {}, ptrs = new Map();
    const hud = () => k.stats([['Score', s.score], ['Best', Math.max(best, s.score)], ['Wave', s.wave], ['Lives', s.ships.map(q => q.lives).join(' + ')]]);
    function buttons(){
      k.buttons([{ label: paused ? 'Resume' : 'Pause', onClick: () => { paused = !paused; buttons(); } }]);
    }
    function restart(){ if (rep) rep.close(); rep = null; s = mk(); bits = []; paused = false; shown = 0; buttons(); hud(); }
    function inputs(){
      const out = [];
      for (let i = 0; i < s.n; i++) {
        const one = s.n === 1, a = keys, p = i === 0;
        out.push(p ? { l: a.ArrowLeft || (one && a.a) || held.l, r: a.ArrowRight || (one && a.d) || held.r, t: a.ArrowUp || (one && a.w) || held.t, f: a[' '] || a.Enter || (one && a.f) || held.f }
          : { l: a.a, r: a.d, t: a.w, f: a.f });
      }
      return out;
    }
    function events(){
      for (const e of s.ev) {
        if (e.t === 'shot') ctx.sfx('tick');
        else if (e.t === 'rock') { ctx.sfx('pop'); const n = 4 + e.size * 2; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + e.size, v = .8 + (i % 3) * .5; bits.push({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a, life: 26 + (i % 4) * 5, len: 3 + e.size * 1.6 }); } }
        else if (e.t === 'die') { ctx.sfx('bad'); flash = 6; for (let i = 0; i < 9; i++) { const a = i * .7; bits.push({ x: e.x, y: e.y, vx: Math.cos(a) * 1.6, vy: Math.sin(a) * 1.6, a, life: 50, len: 7, ink: true }); } }
        else if (e.t === 'wave') { if (e.w > 1) ctx.sfx('good'); }
        else if (e.t === 'ufo') ctx.sfx('whoosh');
        else if (e.t === 'life') ctx.sfx('win');
        else if (e.t === 'over') finish();
      }
      s.ev.length = 0;
    }
    function finish(){
      ctx.sfx('lose');
      const isBest = s.score > best; if (isBest) { best = s.score; ctx.best.set(best); }
      rep = A.ui.report(el, { title: isBest ? 'New best: ' + s.score : 'Score ' + s.score, sub: 'Reached wave ' + s.wave, series: s.hist.length > 2 ? [{ name: 'Score', color: BLUE, data: s.hist }] : [], xLabel: 'Wave', yLabel: 'Score', stats: [['Best', best], ['Rocks broken', s.rocksKilled], ['Saucers', s.ufosKilled]], buttons: [{ label: 'Play again', primary: true, onClick: restart }] });
    }
    let al = 0;
    const X = (e, key) => { const c = e['p' + key]; return c !== undefined && Math.abs(e[key] - c) < 40 ? c + (e[key] - c) * al : e[key]; };
    const cv = kit.canvas(k.stage, (g, w, h) => {
      const u = w / W; g.save(); g.scale(u, u);
      g.fillStyle = PAPER; g.fillRect(0, 0, W, 640);
      g.strokeStyle = '#d9d4c8'; g.lineWidth = 1; g.strokeRect(.5, .5, W - 1, H - 1);
      g.lineJoin = 'round'; g.lineCap = 'round';
      const copies = (x, y, r, fn) => { for (const ox of (x < r ? [0, W] : x > W - r ? [0, -W] : [0])) for (const oy of (y < r ? [0, H] : y > H - r ? [0, -H] : [0])) fn(x + ox, y + oy); };
      for (const r of s.rocks) {
        const x = X(r, 'x'), y = X(r, 'y');
        copies(x, y, r.r, (cx, cy) => {
          g.beginPath(); const n = r.pts.length;
          for (let i = 0; i < n; i++) { const a = r.a + i / n * 6.283, d = r.r * r.pts[i]; g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * d, cy + Math.sin(a) * d); }
          g.closePath(); g.fillStyle = r.size === 4 ? '#e3dccb' : ROCK; g.fill(); g.strokeStyle = INK; g.lineWidth = r.size === 4 ? 3 : 2; g.stroke();
        });
      }
      for (const uf of s.ufos) {
        const x = X(uf, 'x'), y = X(uf, 'y'), q = uf.r / 15;
        g.fillStyle = uf.small ? RED : '#fff'; g.strokeStyle = INK; g.lineWidth = 2;
        g.beginPath(); g.moveTo(x - 15 * q, y + 2 * q); g.lineTo(x - 8 * q, y - 5 * q); g.lineTo(x + 8 * q, y - 5 * q); g.lineTo(x + 15 * q, y + 2 * q); g.lineTo(x + 8 * q, y + 8 * q); g.lineTo(x - 8 * q, y + 8 * q); g.closePath(); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(x - 6 * q, y - 5 * q); g.lineTo(x - 3 * q, y - 11 * q); g.lineTo(x + 3 * q, y - 11 * q); g.lineTo(x + 6 * q, y - 5 * q); g.stroke();
      }
      g.fillStyle = INK;
      for (const b of s.bullets) { const x = X(b, 'x'), y = X(b, 'y'); g.fillRect(x - 2, y - 2, 4, 4); }
      g.fillStyle = RED; for (const b of s.ub) { const x = X(b, 'x'), y = X(b, 'y'); g.fillRect(x - 2.5, y - 2.5, 5, 5); }
      for (const sh of s.ships) {
        if (!sh.alive || (sh.inv > 0 && Math.floor(sh.inv / 5) % 2)) continue;
        const x = X(sh, 'x'), y = X(sh, 'y'), a = sh.pa + (sh.a - sh.pa) * al;
        copies(x, y, 14, (cx, cy) => {
          if (sh.thrust && s.tick % 4 < 3) { g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(cx + Math.cos(a + 2.9) * 6, cy + Math.sin(a + 2.9) * 6); g.lineTo(cx + Math.cos(a + Math.PI) * (13 + s.tick % 3 * 2), cy + Math.sin(a + Math.PI) * (13 + s.tick % 3 * 2)); g.lineTo(cx + Math.cos(a - 2.9) * 6, cy + Math.sin(a - 2.9) * 6); g.stroke(); }
          shipPath(g, cx, cy, a, 1); g.fillStyle = sh.id ? BLUE : INK; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
        });
      }
      g.strokeStyle = INK; g.lineWidth = 1.5;
      for (const b of bits) { g.globalAlpha = Math.min(1, b.life / 18); g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x + Math.cos(b.a) * b.len, b.y + Math.sin(b.a) * b.len); g.stroke(); }
      g.globalAlpha = 1;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (s.next > 0 && !s.rocks.length && s.wave && !s.over) { g.fillStyle = INK; g.font = '700 22px Georgia, serif'; g.fillText('Wave ' + (s.wave + 1), W / 2, H / 2 - 60); }
      if (s.tick < 240 && !s.over) { g.fillStyle = '#6f6b63'; g.font = '13px system-ui, sans-serif'; g.fillText(touch ? 'Hold Left and Right to turn, Thrust to move, Fire to shoot' : s.n === 2 ? 'Ship 1: arrows and space.  Ship 2: A D W and F.' : 'Arrows or WASD to fly, space to fire', W / 2, H - 22); }
      if (paused) { g.fillStyle = 'rgba(250,248,243,.85)'; g.fillRect(0, 0, W, H); g.fillStyle = INK; g.font = '700 26px Georgia, serif'; g.fillText('Paused', W / 2, H / 2); }
      // touch strip
      g.font = '600 15px system-ui, sans-serif';
      for (const b of BTN) {
        const on = held[b.k]; g.beginPath(); g.roundRect ? g.roundRect(b.x, BY, b.w, BH, 12) : g.rect(b.x, BY, b.w, BH);
        g.fillStyle = on ? INK : '#fff'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
        g.fillStyle = on ? PAPER : INK; g.fillText(b.label, b.x + b.w / 2, BY + BH / 2);
      }
      g.restore();
    }, W / 640);
    const hit = e => { const p = cv.point(e), x = p.x * W / cv.w, y = p.y * 640 / cv.h; return BTN.find(b => x >= b.x - 4 && x <= b.x + b.w + 4 && y >= BY - 10) || null; };
    const sync = () => { for (const b of BTN) held[b.k] = false; for (const b of ptrs.values()) if (b) held[b.k] = true; };
    cv.el.addEventListener('pointerdown', e => { e.preventDefault(); touch = true; cv.el.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, hit(e)); sync(); });
    cv.el.addEventListener('pointermove', e => { if (ptrs.has(e.pointerId)) { ptrs.set(e.pointerId, hit(e)); sync(); } });
    const up = e => { ptrs.delete(e.pointerId); sync(); };
    cv.el.addEventListener('pointerup', up); cv.el.addEventListener('pointercancel', up);
    const unkeys = kit.keys((key, down) => {
      keys[key] = down; if (down && (key === 'p' || key === 'Escape')) { paused = !paused; buttons(); }
      if (down && key === 'Enter' && s.over) restart();
    });
    function frame(now){
      raf = requestAnimationFrame(frame);
      acc += Math.min(.1, (now - last) / 1000); last = now;
      while (acc >= 1 / 60) {
        acc -= 1 / 60;
        if (paused) continue;
        step(s, inputs()); events();
        for (const b of bits) { b.x += b.vx; b.y += b.vy; b.vx *= .985; b.vy *= .985; b.life--; }
        bits = bits.filter(b => b.life > 0);
        if (s.tick % 6 === 0 || shown !== s.score) { shown = s.score; hud(); }
      }
      al = paused ? 1 : acc * 60;
      cv.redraw();
    }
    buttons(); hud();
    raf = requestAnimationFrame(frame);
    return { destroy(){ cancelAnimationFrame(raf); unkeys(); if (rep) rep.close(); cv.destroy(); k.destroy(); } };
  }

  /* ---------- cover ---------- */
  function cover(){
    let r = '<rect width="512" height="512" fill="#faf8f3"/>';
    const rock = (cx, cy, rad, rot, f) => {
      let d = ''; const n = 10;
      for (let i = 0; i < n; i++) { const a = rot + i / n * 6.283, q = rad * (.78 + ((i * 7 + Math.round(rad)) % 5) * .07); d += (i ? 'L' : 'M') + (cx + Math.cos(a) * q).toFixed(1) + ' ' + (cy + Math.sin(a) * q).toFixed(1); }
      r += `<path d="${d}Z" fill="${f}" stroke="#1a1a1a" stroke-width="7" stroke-linejoin="round"/>`;
    };
    rock(170, 190, 100, .3, '#ece7da'); rock(380, 120, 52, 1, '#ece7da'); rock(400, 350, 70, 2, '#ece7da'); rock(95, 400, 36, 0, '#ece7da');
    r += '<path d="M270 330 L226 400 L256 384 L286 400Z" fill="#1a1a1a" transform="rotate(-20 256 370)"/>';
    r += '<rect x="262" y="250" width="9" height="9" fill="#1a1a1a"/><rect x="272" y="212" width="9" height="9" fill="#1a1a1a"/>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade) { if (window.Arcade.css) window.Arcade.css(CSS); if (window.Arcade.kit) window.Arcade.kit.paper.add('rock-drift'); }
  Arcade.register({
    id: 'rock-drift', title: 'Rock Drift', tagline: 'Turn, thrust, split the rocks.', cat: 'arcade',
    how: 'Turn, thrust and shoot. Big rocks split into smaller ones, saucers shoot back, and the field wraps around the edges. Clear every rock to start the next wave. Pick two ships in Options to share a keyboard.',
    colors: ['#3b6ea8', '#1a2a44'], kind: 'solo', modes: [],
    options: [
      { id: 'ships', label: 'Ships', hint: 'Two ships share one keyboard: arrows and space, plus A W D and F', type: 'select', choices: [{ v: 1, label: 'One ship' }, { v: 2, label: 'Two ships' }], default: 1 },
      { id: 'lives', label: 'Lives per ship', hint: 'You also earn a life every 10,000 points', type: 'select', choices: [{ v: 1, label: '1' }, { v: 2, label: '2' }, { v: 3, label: '3' }, { v: 5, label: '5' }], default: 3 },
      { id: 'speed', label: 'Rock speed', hint: 'How fast the rocks drift', type: 'select', choices: [{ v: 0, label: 'Slow' }, { v: 1, label: 'Normal' }, { v: 2, label: 'Fast' }], default: 1 },
      { id: 'saucers', label: 'Saucers', hint: 'Turn off the saucers that shoot back', type: 'toggle', default: true }
    ],
    cover, mount,
    sim: { W, H, create, step, bot, dist, breakRock, spawnWave, RAD }
  });
})();
