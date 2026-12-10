/* Star Defender: hold the line against marching formations. Shields, power-ups, a boss every fifth wave, optional co-op on one keyboard.
   Fixed 60 Hz step; all rules live in the sim so they can be tested in Node. */
(function(){
  'use strict';
  const W = 360, H = 560, SY = H - 44, WALL_Y = H - 118, COLS = 8, GAP = 36, MAXV = 4.6, BS = 8.5;
  const INK = '#1a1a1a', PAPER = '#faf8f3', RED = '#c4503e', BLUE = '#3b6ea8', GREEN = '#4d8a5c', TEAL = '#2f8c88', ORANGE = '#d67d2c', PURPLE = '#76589e', YELLOW = '#e3b23c';
  const FOE_COLOR = [TEAL, ORANGE, PURPLE], FOE_PTS = [10, 20, 30];
  const POWER = { spread: { label: 'S', color: BLUE, name: 'Triple shot' }, rapid: { label: 'R', color: ORANGE, name: 'Rapid fire' }, pierce: { label: 'P', color: PURPLE, name: 'Piercing shot' }, mend: { label: '+', color: GREEN, name: 'Extra life' }, wall: { label: 'W', color: TEAL, name: 'Shields rebuilt' } };
  const rand = s => { s.seed = (s.seed + 0x6D2B79F5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  /* ---------- rules ---------- */
  function layout(wave){
    const rows = Math.min(5, 3 + Math.floor((wave - 1) / 3)), pat = (wave - 1) % 4, out = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < COLS; c++) {
      if (pat === 1 && (c < Math.floor((rows - 1 - r) * .9) || c >= COLS - Math.floor((rows - 1 - r) * .9))) continue;
      if (pat === 2 && (r + c) % 2 && wave > 2) continue;
      if (pat === 3 && c % 3 === 2) continue;
      const type = r === 0 ? 2 : r <= Math.floor(rows / 2) ? 1 : 0;
      out.push({ c, r, hx: (W - (COLS - 1) * GAP) / 2 + c * GAP, hy: 70 + r * 30, type, hp: type === 2 ? (wave >= 4 ? 2 : 1) : type === 1 && wave >= 7 ? 2 : 1, alive: true, hit: 0 });
    }
    return out;
  }
  function makeShields(){
    const out = [];
    for (let i = 0; i < 4; i++) {
      const cells = [];
      for (let r = 0; r < 7; r++) { const row = []; for (let c = 0; c < 11; c++) row.push((r === 0 && (c < 2 || c > 8)) || (r >= 5 && c >= 4 && c <= 6) ? 0 : 1); cells.push(row); }
      out.push({ x: W / 8 + i * W / 4 - 22, y: WALL_Y, cells });
    }
    return out;
  }
  function create(o){
    o = o || {};
    const n = o.players === 2 ? 2 : 1;
    const s = { seed: (o.seed || 1) | 0, tick: 0, n, wave: 0, score: 0, over: false, ships: [], foes: [], total: 0, fox: 0, foy: 0, pfox: 0, pfoy: 0, dir: 1, enter: 0, bullets: [], eb: [], shields: o.shields === false ? [] : makeShields(), noSh: o.shields === false, noPow: o.powerups === false, boss: null, courier: null, courT: 700, drops: [], ev: [], next: 40, shotT: 60, hist: [], kills: 0, bosses: 0 };
    for (let i = 0; i < n; i++) s.ships.push({ id: i, x: n === 2 ? (i ? W * .66 : W * .34) : W / 2, px: 0, cd: 0, lives: Math.max(1, Math.min(6, o.lives | 0 || 3)), alive: true, inv: 90, wait: 0, pw: null, pt: 0 });
    for (const sh of s.ships) sh.px = sh.x;
    if (o.wave) s.wave = o.wave - 1;
    return s;
  }
  function nextWave(s){
    s.wave++; if (s.wave > 1) s.hist.push(s.score);
    s.eb.length = 0; s.fox = s.pfox = 0; s.dir = 1; s.boss = null;
    if (s.wave % 5 === 0) {
      const hp = 28 + 10 * (s.wave / 5 - 1) + (s.n - 1) * 14;
      s.foes = []; s.total = 0; s.foy = s.pfoy = 0;
      s.boss = { x: W / 2, px: W / 2, y: -50, ty: 78, w: 70, h: 34, hp, max: hp, t: 0, cd: 90, hit: 0 };
    } else {
      s.foes = layout(s.wave); s.total = s.foes.length; s.foy = s.pfoy = -150; s.enter = 70;
    }
    if (!s.noSh && (s.wave % 3 === 1 || s.wave % 5 === 0)) s.shields = makeShields();
    s.ev.push({ t: 'wave', w: s.wave });
  }
  const alive = s => s.foes.filter(f => f.alive);
  function addScore(s, v){ s.score += v; }
  function givePower(s, sh, kind){
    if (kind === 'mend') sh.lives = Math.min(5, sh.lives + 1);
    else if (kind === 'wall') s.shields = s.noSh ? [] : makeShields();
    else { sh.pw = kind; sh.pt = 720; }
    s.ev.push({ t: 'power', kind });
  }
  function dropPower(s, x, y, force){
    if (s.noPow) return;
    const kinds = ['spread', 'rapid', 'pierce', 'spread', 'rapid', 'pierce', 'mend', 'wall'];
    s.drops.push({ x, y, py: y, kind: kinds[Math.floor(rand(s) * kinds.length)], force });
  }
  function shieldHit(s, b){
    for (const sh of s.shields) {
      const c = Math.floor((b.x - sh.x) / 4), r = Math.floor((b.y - sh.y) / 4);
      if (c < 0 || c > 10 || r < 0 || r > 6) continue;
      if (!sh.cells[r][c]) continue;
      sh.cells[r][c] = 0;
      if (rand(s) < .6 && r < 6 && sh.cells[r + 1][c]) sh.cells[r + 1][c] = 0;
      if (rand(s) < .4 && c > 0) sh.cells[r][c - 1] = 0;
      if (rand(s) < .4 && c < 10) sh.cells[r][c + 1] = 0;
      return true;
    }
    return false;
  }
  function killShip(s, sh){
    sh.alive = false; sh.lives--; sh.wait = 100; sh.pw = null; s.eb.length = 0;
    s.ev.push({ t: 'die', x: sh.x, y: SY });
    if (s.ships.every(q => !q.alive && q.lives <= 0)) { s.over = true; s.hist.push(s.score); s.ev.push({ t: 'over' }); }
  }
  function foeFire(s){
    const bottom = {};
    for (const f of s.foes) if (f.alive && (!bottom[f.c] || f.r > bottom[f.c].r)) bottom[f.c] = f;
    const list = Object.values(bottom); if (!list.length) return;
    const f = list[Math.floor(rand(s) * list.length)], x = f.hx + s.fox, y = f.hy + s.foy + 10, sp = Math.min(3.6, 2.1 + s.wave * .07);
    const t = s.ships.filter(q => q.alive);
    if (f.type === 2 && t.length && rand(s) < .5) {
      const q = t[Math.floor(rand(s) * t.length)], a = Math.atan2(SY - y, q.x - x);
      s.eb.push({ x, y, py: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp });
    } else s.eb.push({ x, y, py: y, vx: 0, vy: sp });
    s.ev.push({ t: 'efire' });
  }
  function bossFire(s, b){
    const sp = 2.4 + Math.min(1, s.wave * .03), ph = Math.floor(b.t / 90) % 3, t = s.ships.filter(q => q.alive);
    const push = (vx, vy) => s.eb.push({ x: b.x, y: b.y + 16, py: b.y + 16, vx, vy });
    if (ph === 0) { const q = t.length ? t[Math.floor(rand(s) * t.length)] : { x: b.x }; const a = Math.atan2(SY - b.y, q.x - b.x); for (const d of [-.18, 0, .18]) push(Math.cos(a + d) * sp, Math.sin(a + d) * sp); }
    else if (ph === 1) for (let i = -2; i <= 2; i++) { const a = Math.PI / 2 + i * .3; push(Math.cos(a) * sp, Math.sin(a) * sp); }
    else for (const dx of [-26, 0, 26]) s.eb.push({ x: b.x + dx, y: b.y + 16, py: b.y + 16, vx: 0, vy: sp * 1.15 });
    s.ev.push({ t: 'efire' });
  }
  function step(s, inp){
    if (s.over) return;
    s.tick++; inp = inp || [];
    s.pfox = s.fox; s.pfoy = s.foy;
    for (const sh of s.ships) {
      sh.px = sh.x;
      if (!sh.alive) { if (sh.lives > 0 && --sh.wait <= 0) { sh.alive = true; sh.inv = 120; } continue; }
      const k = inp[sh.id] || {};
      if (k.tx != null) { const d = Math.max(-MAXV, Math.min(MAXV, k.tx - sh.x)); sh.x += d; }
      else sh.x += ((k.r ? 1 : 0) - (k.l ? 1 : 0)) * MAXV * .8;
      sh.x = Math.max(16, Math.min(W - 16, sh.x));
      if (sh.cd > 0) sh.cd--; if (sh.inv > 0) sh.inv--;
      if (sh.pt > 0 && --sh.pt === 0) sh.pw = null;
      const cap = sh.pw === 'rapid' ? 7 : 4;
      if (k.f && sh.cd <= 0 && s.bullets.filter(b => b.o === sh.id).length < cap * (sh.pw === 'spread' ? 3 : 1)) {
        sh.cd = sh.pw === 'rapid' ? 7 : 15;
        const mk = vx => s.bullets.push({ x: sh.x, y: SY - 14, py: SY - 14, vx, vy: -BS, o: sh.id, pierce: sh.pw === 'pierce' ? 3 : 0 });
        if (sh.pw === 'spread') { mk(-1.6); mk(0); mk(1.6); } else mk(0);
        s.ev.push({ t: 'shot' });
      }
    }
    for (const b of s.bullets) { b.py = b.y; b.x += b.vx; b.y += b.vy; }
    s.bullets = s.bullets.filter(b => b.y > -10 && b.x > -5 && b.x < W + 5);
    for (const b of s.eb) { b.py = b.y; b.x += b.vx; b.y += b.vy; }
    s.eb = s.eb.filter(b => b.y < H + 10 && b.x > -10 && b.x < W + 10);
    for (const d of s.drops) { d.py = d.y; d.y += 1.6; }
    s.drops = s.drops.filter(d => d.y < H + 10);
    // formation
    const live = alive(s);
    for (const f of live) if (f.hit > 0) f.hit--;
    if (live.length) {
      if (s.enter > 0) { s.enter--; s.foy += (0 - s.foy) * .06; if (s.enter === 0) s.foy = 0; }
      else {
        const frac = 1 - live.length / s.total, base = Math.min(.62, .2 + s.wave * .025);
        s.fox += s.dir * base * (1 + 3.2 * frac * frac);
        let lo = 1e9, hi = -1e9;
        for (const f of live) { lo = Math.min(lo, f.hx + s.fox); hi = Math.max(hi, f.hx + s.fox); }
        if ((s.dir > 0 && hi > W - 20) || (s.dir < 0 && lo < 20)) { s.dir = -s.dir; s.foy += 14; s.ev.push({ t: 'drop' }); }
        if (--s.shotT <= 0) { s.shotT = Math.max(16, 62 - s.wave * 3 - Math.floor(frac * 18)); foeFire(s); }
      }
      let low = 0; for (const f of live) low = Math.max(low, f.hy + s.foy + 10);
      if (low > WALL_Y - 4) for (const f of live) { const fx = f.hx + s.fox, fy = f.hy + s.foy; for (const sh of s.shields) for (let r = 0; r < 7; r++) for (let c = 0; c < 11; c++) if (sh.cells[r][c] && Math.abs(sh.x + c * 4 + 2 - fx) < 14 && Math.abs(sh.y + r * 4 + 2 - fy) < 12) sh.cells[r][c] = 0; }
      if (low > SY - 20) { for (const sh of s.ships) { sh.lives = 0; sh.alive = false; } s.over = true; s.hist.push(s.score); s.ev.push({ t: 'die', x: W / 2, y: SY }); s.ev.push({ t: 'over' }); return; }
    }
    // boss
    const B = s.boss;
    if (B) {
      B.px = B.x; B.t++;
      B.y += (B.ty - B.y) * .05;
      B.x = W / 2 + Math.sin(B.t * (.012 + .004 * Math.min(4, s.wave / 5))) * (W / 2 - 52);
      if (B.hit > 0) B.hit--;
      if (B.t > 80 && --B.cd <= 0) { B.cd = Math.max(34, 78 - Math.floor((1 - B.hp / B.max) * 34)); bossFire(s, B); }
    }
    // courier saucer
    if (!s.noPow && s.wave >= 2 && !s.boss && !s.courier && live.length && --s.courT <= 0) { s.courier = { x: -20, px: -20, y: 36, v: 1.4 }; s.courT = 900; s.ev.push({ t: 'courier' }); }
    if (s.courier) { const c = s.courier; c.px = c.x; c.x += c.v; if (c.x > W + 24) s.courier = null; }
    // player bullets
    for (let bi = s.bullets.length - 1; bi >= 0; bi--) {
      const b = s.bullets[bi]; let used = false;
      for (const f of s.foes) {
        if (!f.alive) continue;
        if (Math.abs(b.x - (f.hx + s.fox)) < 14 && Math.abs(b.y - (f.hy + s.foy)) < 12) {
          f.hp--; f.hit = 6;
          if (f.hp <= 0) { f.alive = false; addScore(s, FOE_PTS[f.type] + (s.wave > 5 ? 5 : 0)); s.kills++; s.ev.push({ t: 'foe', x: f.hx + s.fox, y: f.hy + s.foy, type: f.type }); if (rand(s) < .05) dropPower(s, f.hx + s.fox, f.hy + s.foy); }
          else s.ev.push({ t: 'hit' });
          if (b.pierce > 0) b.pierce--; else used = true;
          break;
        }
      }
      if (!used && B && Math.abs(b.x - B.x) < B.w / 2 && Math.abs(b.y - B.y) < B.h / 2) {
        B.hp--; B.hit = 4; used = true; addScore(s, 5);
        if (B.hp <= 0) { addScore(s, 500 + 100 * s.wave); s.ev.push({ t: 'boss', x: B.x, y: B.y }); s.bosses++; dropPower(s, B.x - 20, B.y, true); dropPower(s, B.x + 20, B.y, true); s.boss = null; s.eb.length = 0; }
      }
      if (!used && s.courier && Math.abs(b.x - s.courier.x) < 18 && Math.abs(b.y - s.courier.y) < 10) { used = true; addScore(s, 100); dropPower(s, s.courier.x, s.courier.y, true); s.ev.push({ t: 'foe', x: s.courier.x, y: s.courier.y, type: 1 }); s.courier = null; }
      if (used) s.bullets.splice(bi, 1);
    }
    // enemy bullets
    for (let i = s.eb.length - 1; i >= 0; i--) {
      const b = s.eb[i]; if (!b) continue;
      if (b.y > WALL_Y - 6 && b.y < WALL_Y + 34 && shieldHit(s, b)) { s.eb.splice(i, 1); continue; }
      if (b.y > SY - 12) for (const sh of s.ships) if (sh.alive && sh.inv <= 0 && Math.abs(b.x - sh.x) < 12 && Math.abs(b.y - SY) < 12) { s.eb.splice(i, 1); killShip(s, sh); break; }
    }
    // pickups
    for (let i = s.drops.length - 1; i >= 0; i--) {
      const d = s.drops[i];
      for (const sh of s.ships) if (sh.alive && Math.abs(d.x - sh.x) < 20 && Math.abs(d.y - SY) < 18) { givePower(s, sh, d.kind); s.drops.splice(i, 1); break; }
    }
    if (!s.foes.some(f => f.alive) && !s.boss && !s.over) { if (--s.next <= 0) { nextWave(s); s.next = 80; } }
  }
  // stand-in pilot for the tests: sit under the nearest foe column, dodge shots, fire
  function bot(s, id){
    const sh = s.ships[id], k = { l: false, r: false, f: true };
    if (!sh.alive) return k;
    let tx = W / 2;
    const live = alive(s);
    if (s.boss) tx = s.boss.x; else if (live.length) { let b = live[0]; for (const f of live) if (Math.abs(f.hx + s.fox - sh.x) < Math.abs(b.hx + s.fox - sh.x)) b = f; tx = b.hx + s.fox; }
    for (const b of s.eb) if (b.y > SY - 110 && Math.abs(b.x + b.vx * 8 - sh.x) < 22) { tx = sh.x + (b.x + b.vx * 8 < sh.x ? 40 : -40); break; }
    if (tx > sh.x + 3) k.r = true; else if (tx < sh.x - 3) k.l = true;
    return k;
  }

  /* ---------- drawing ---------- */
  function drawFoe(g, f, x, y, tick){
    const leg = Math.floor(tick / 28) % 2, col = f.hit > 0 ? '#fff' : FOE_COLOR[f.type];
    g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 2; g.lineJoin = 'round';
    g.beginPath();
    if (f.type === 0) { g.rect(x - 12, y - 8, 24, 16); g.fill(); g.stroke(); g.fillStyle = INK; g.fillRect(x - 6, y - 3, 3, 3); g.fillRect(x + 3, y - 3, 3, 3); g.beginPath(); g.moveTo(x - 8, y + 8); g.lineTo(x - 8 - leg * 3, y + 13); g.moveTo(x + 8, y + 8); g.lineTo(x + 8 + leg * 3, y + 13); g.stroke(); }
    else if (f.type === 1) { g.moveTo(x - 6, y - 9); g.lineTo(x + 6, y - 9); g.lineTo(x + 13, y); g.lineTo(x + 6, y + 9); g.lineTo(x - 6, y + 9); g.lineTo(x - 13, y); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x - 13, y - 2 - leg * 5); g.lineTo(x - 5, y - 3); g.moveTo(x + 13, y - 2 - leg * 5); g.lineTo(x + 5, y - 3); g.stroke(); g.fillStyle = INK; g.fillRect(x - 5, y - 1, 3, 4); g.fillRect(x + 2, y - 1, 3, 4); }
    else { g.moveTo(x, y - 11); g.lineTo(x + 13, y + 9); g.lineTo(x - 13, y + 9); g.closePath(); g.fill(); g.stroke(); g.fillStyle = INK; g.fillRect(x - 2, y - 1, 4, 5); g.beginPath(); g.moveTo(x - 13, y + 9); g.lineTo(x - 13 - leg * 3, y + 14); g.moveTo(x + 13, y + 9); g.lineTo(x + 13 + leg * 3, y + 14); g.stroke(); if (f.hp > 1) { g.fillRect(x - 6, y + 4, 12, 2); } }
  }
  const CSS = '.g-star-defender{touch-action:none}.g-star-defender .kit-stage{padding:4px}';

  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit;
    const k = kit.frame(el); k.root.classList.add('g-star-defender');
    const O = ctx.opts || {}, mk = () => create({ players: O.players ? +O.players : ctx.save.get('co', 1), lives: O.lives, wave: O.wave ? +O.wave : 0, shields: O.shields, powerups: O.powerups, seed: (Date.now() & 0xffff) | 1 });
    let s = mk(), raf = 0, last = performance.now(), acc = 0, paused = false, rep = null, bits = [], best = ctx.best.get() || 0, touch = false, shown = -1, word = null, al = 0;
    const keys = {}; let tx = null, firing = false;
    const hud = () => k.stats([['Score', s.score], ['Best', Math.max(best, s.score)], ['Wave', s.wave], ['Lives', s.ships.map(q => q.lives).join(' + ')]]);
    function buttons(){ k.buttons([{ label: paused ? 'Resume' : 'Pause', onClick: () => { paused = !paused; buttons(); } }]); }
    function restart(){ if (rep) rep.close(); rep = null; s = mk(); bits = []; paused = false; shown = -1; word = null; buttons(); hud(); }
    const inputs = () => s.ships.map((sh, i) => i === 0
      ? { l: keys.ArrowLeft || (s.n === 1 && keys.a), r: keys.ArrowRight || (s.n === 1 && keys.d), f: keys[' '] || keys.ArrowUp || (s.n === 1 && (keys.w || keys.f)) || firing, tx: touch && tx != null ? tx : null }
      : { l: keys.a, r: keys.d, f: keys.w || keys.f });
    function burst(x, y, n, ink, spd){ for (let i = 0; i < n; i++) { const a = i / n * 6.283 + x; bits.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, a, life: 22 + (i % 3) * 6, len: 3 + (i % 3) * 2, ink }); } }
    function events(){
      for (const e of s.ev) {
        if (e.t === 'shot') ctx.sfx('tick');
        else if (e.t === 'foe') { ctx.sfx('pop'); burst(e.x, e.y, 8, FOE_COLOR[e.type], 1.4); }
        else if (e.t === 'hit') ctx.sfx('place');
        else if (e.t === 'die') { ctx.sfx('bad'); burst(e.x, e.y, 12, INK, 2); }
        else if (e.t === 'boss') { ctx.sfx('win'); burst(e.x, e.y, 24, RED, 2.6); word = { text: 'Boss down', t: 0 }; }
        else if (e.t === 'power') { ctx.sfx('good'); word = { text: POWER[e.kind].name, t: 0 }; }
        else if (e.t === 'wave') { if (e.w > 1) ctx.sfx('good'); word = { text: s.wave % 5 === 0 ? 'Boss wave' : 'Wave ' + e.w, t: 0 }; }
        else if (e.t === 'drop') ctx.sfx('tick');
        else if (e.t === 'courier') ctx.sfx('whoosh');
        else if (e.t === 'over') finish();
      }
      s.ev.length = 0;
    }
    function finish(){
      ctx.sfx('lose');
      const isBest = s.score > best; if (isBest) { best = s.score; ctx.best.set(best); }
      rep = A.ui.report(el, { title: isBest ? 'New best: ' + s.score : 'Score ' + s.score, sub: 'Reached wave ' + s.wave, series: s.hist.length > 2 ? [{ name: 'Score', color: BLUE, data: s.hist }] : [], xLabel: 'Wave', yLabel: 'Score', stats: [['Best', best], ['Ships downed', s.kills], ['Bosses', s.bosses]], buttons: [{ label: 'Play again', primary: true, onClick: restart }] });
    }
    const L = (a, b) => a + (b - a) * al;
    const cv = kit.canvas(k.stage, (g, w, h) => {
      const u = w / W; g.save(); g.scale(u, u);
      g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#d9d4c8'; g.lineWidth = 1; g.strokeRect(.5, .5, W - 1, H - 1);
      g.beginPath(); g.moveTo(0, SY + 18.5); g.lineTo(W, SY + 18.5); g.stroke();
      g.lineJoin = 'round'; g.lineCap = 'round';
      for (const sh of s.shields) for (let r = 0; r < 7; r++) for (let c = 0; c < 11; c++) if (sh.cells[r][c]) { g.fillStyle = GREEN; g.fillRect(sh.x + c * 4, sh.y + r * 4, 4, 4); }
      const fx = L(s.pfox, s.fox), fy = L(s.pfoy, s.foy);
      for (const f of s.foes) if (f.alive) { drawFoe(g, f, f.hx + fx, f.hy + fy, s.tick); }
      if (s.boss) {
        const B = s.boss, x = L(B.px, B.x), y = B.y;
        g.fillStyle = B.hit > 0 ? '#fff' : RED; g.strokeStyle = INK; g.lineWidth = 3;
        g.beginPath(); g.moveTo(x - 35, y - 6); g.lineTo(x - 18, y - 17); g.lineTo(x + 18, y - 17); g.lineTo(x + 35, y - 6); g.lineTo(x + 24, y + 17); g.lineTo(x - 24, y + 17); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = INK; g.fillRect(x - 14, y - 4, 7, 7); g.fillRect(x + 7, y - 4, 7, 7); g.fillRect(x - 20, y + 17, 6, 6); g.fillRect(x + 14, y + 17, 6, 6);
        g.strokeStyle = INK; g.lineWidth = 1.5; g.strokeRect(60.5, 14.5, W - 121, 8); g.fillStyle = INK; g.fillRect(62, 16, (W - 124) * Math.max(0, B.hp / B.max), 5);
      }
      if (s.courier) { const c = s.courier, x = L(c.px, c.x); g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 17, c.y + 3); g.lineTo(x - 8, c.y - 5); g.lineTo(x + 8, c.y - 5); g.lineTo(x + 17, c.y + 3); g.lineTo(x + 8, c.y + 8); g.lineTo(x - 8, c.y + 8); g.closePath(); g.fill(); g.stroke(); g.fillStyle = YELLOW; g.fillRect(x - 4, c.y - 2, 8, 5); }
      for (const d of s.drops) { const y = L(d.py, d.y), P = POWER[d.kind]; g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 2; g.fillRect(d.x - 10, y - 10, 20, 20); g.strokeRect(d.x - 10, y - 10, 20, 20); g.fillStyle = P.color; g.fillRect(d.x - 10, y - 10, 20, 5); g.fillStyle = INK; g.font = '700 12px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(P.label, d.x, y + 3); }
      g.fillStyle = INK; for (const b of s.bullets) { const y = L(b.py, b.y); g.fillRect(b.x - 1.5, y - 6, 3, 10); }
      g.fillStyle = RED; for (const b of s.eb) { const y = L(b.py, b.y); g.save(); g.translate(b.x, y); g.rotate(Math.atan2(b.vy, b.vx) - Math.PI / 2); g.fillRect(-2, -6, 4, 12); g.restore(); }
      for (const sh of s.ships) {
        if (!sh.alive || (sh.inv > 0 && Math.floor(sh.inv / 5) % 2)) continue;
        const x = L(sh.px, sh.x);
        g.fillStyle = sh.id ? BLUE : INK; g.strokeStyle = INK; g.lineWidth = 2;
        g.beginPath(); g.moveTo(x, SY - 16); g.lineTo(x + 5, SY - 6); g.lineTo(x + 16, SY + 6); g.lineTo(x + 16, SY + 12); g.lineTo(x - 16, SY + 12); g.lineTo(x - 16, SY + 6); g.lineTo(x - 5, SY - 6); g.closePath(); g.fill(); g.stroke();
        if (sh.pw) { g.fillStyle = POWER[sh.pw].color; g.fillRect(x - 16, SY + 15, 32 * sh.pt / 720, 3); }
      }
      for (const b of bits) { g.globalAlpha = Math.min(1, b.life / 14); g.strokeStyle = b.ink === INK ? INK : b.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x + Math.cos(b.a) * b.len, b.y + Math.sin(b.a) * b.len); g.stroke(); }
      g.globalAlpha = 1; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (word) { g.globalAlpha = Math.max(0, 1 - word.t / 1.4); g.fillStyle = INK; g.font = '700 22px Georgia, serif'; g.fillText(word.text, W / 2, 260 - word.t * 10); g.globalAlpha = 1; }
      if (s.tick < 260 && !s.over) { g.fillStyle = '#6f6b63'; g.font = '13px system-ui, sans-serif'; g.fillText(touch ? 'Drag to move, hold to fire' : s.n === 2 ? 'Ship 1: arrows and space.  Ship 2: A D and W' : 'Arrows or A D to move, space to fire', W / 2, H - 8); }
      if (paused) { g.fillStyle = 'rgba(250,248,243,.85)'; g.fillRect(0, 0, W, H); g.fillStyle = INK; g.font = '700 26px Georgia, serif'; g.fillText('Paused', W / 2, H / 2); }
      g.restore();
    }, W / H);
    const px = e => cv.point(e).x * W / cv.w;
    cv.el.addEventListener('pointerdown', e => { e.preventDefault(); touch = e.pointerType !== 'mouse' || touch; tx = px(e); firing = true; cv.el.setPointerCapture(e.pointerId); if (e.pointerType === 'mouse') touch = true; });
    cv.el.addEventListener('pointermove', e => { if (firing || e.pointerType === 'mouse') { tx = px(e); if (e.pointerType === 'mouse') touch = true; } });
    const up = () => { firing = false; };
    cv.el.addEventListener('pointerup', up); cv.el.addEventListener('pointercancel', up);
    const unkeys = kit.keys((key, down) => {
      keys[key] = down;
      if (down && ['ArrowLeft', 'ArrowRight', 'a', 'd'].includes(key)) touch = false;
      if (down && (key === 'p' || key === 'Escape')) { paused = !paused; buttons(); }
      if (down && key === 'Enter' && s.over) restart();
    });
    function frame(now){
      raf = requestAnimationFrame(frame);
      acc += Math.min(.1, (now - last) / 1000); last = now;
      while (acc >= 1 / 60) {
        acc -= 1 / 60;
        if (paused) continue;
        step(s, inputs()); events();
        for (const b of bits) { b.x += b.vx; b.y += b.vy; b.vx *= .96; b.vy *= .96; b.life--; }
        bits = bits.filter(b => b.life > 0);
        if (word && (word.t += 1 / 60) > 1.4) word = null;
        if (shown !== s.score + s.wave * 1e6 + s.ships[0].lives) { shown = s.score + s.wave * 1e6 + s.ships[0].lives; hud(); }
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
    const px = (x, y, w, h, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" stroke="#1a1a1a" stroke-width="6" stroke-linejoin="round"/>`;
    for (let c = 0; c < 4; c++) { r += px(70 + c * 100, 64, 72, 50, '#76589e'); r += px(70 + c * 100, 140, 72, 50, '#d67d2c'); r += px(70 + c * 100, 216, 72, 50, '#2f8c88'); }
    for (let i = 0; i < 3; i++) for (let c = 0; c < 6; c++) r += `<rect x="${52 + i * 150 + c * 20}" y="${330 + (c % 3 ? 0 : 0)}" width="20" height="20" fill="#4d8a5c"/>`;
    r += '<path d="M256 380 L272 410 L316 450 L316 474 L196 474 L196 450 L240 410Z" fill="#1a1a1a" stroke="#1a1a1a" stroke-width="6" stroke-linejoin="round"/><rect x="252" y="288" width="9" height="40" fill="#1a1a1a"/>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade) { if (window.Arcade.css) window.Arcade.css(CSS); if (window.Arcade.kit) window.Arcade.kit.paper.add('star-defender'); }
  Arcade.register({
    id: 'star-defender', title: 'Star Defender', tagline: 'Hold the line. Beat the boss.', cat: 'arcade',
    how: 'Slide left and right and shoot the marching formation before it reaches your line. Hide behind the green shields. Catch falling power-ups. Every fifth wave brings a boss. Pick co-op in Options to share a keyboard.',
    colors: ['#76589e', '#2a1d3d'], kind: 'solo', modes: [],
    options: [
      { id: 'players', label: 'Players', hint: 'Co-op shares one keyboard and adds boss health', type: 'select', choices: [{ v: 1, label: 'Solo' }, { v: 2, label: 'Co-op' }], default: 1 },
      { id: 'lives', label: 'Lives per ship', hint: 'More lives, easier run', type: 'select', choices: [{ v: 1, label: '1' }, { v: 3, label: '3' }, { v: 5, label: '5' }], default: 3 },
      { id: 'wave', label: 'Start at wave', hint: 'Skip ahead to harder waves. Every fifth wave is a boss', type: 'select', choices: [{ v: 1, label: 'Wave 1' }, { v: 4, label: 'Wave 4' }, { v: 6, label: 'Wave 6' }, { v: 10, label: 'Wave 10 (boss)' }], default: 1 },
      { id: 'shields', label: 'Shields', hint: 'Cover that blocks shots. Turn off for a harder game', type: 'toggle', default: true },
      { id: 'powerups', label: 'Power-ups', hint: 'Falling pickups and the bonus courier ship', type: 'toggle', default: true }
    ],
    cover, mount,
    sim: { W, H, SY, create, step, bot, nextWave, layout, makeShields, givePower, POWER }
  });
})();
