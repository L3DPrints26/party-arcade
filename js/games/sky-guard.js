/* Sky Guard: six cities, three batteries, a limited stock of interceptors. Tap where you want a blast; falling missiles that touch it blow up.
   Fixed 60 Hz step; the rules live in the sim so they can be tested in Node. */
(function(){
  'use strict';
  const W = 360, H = 560, GY = 500, ISPEED = 7.5, BLAST_R = 38, BLAST_T = 52, MINY = 40, MAXY = GY - 40;
  const INK = '#1a1a1a', PAPER = '#faf8f3', RED = '#c4503e', BLUE = '#3b6ea8', YELLOW = '#e3b23c', GREEN = '#4d8a5c';
  const CITY_X = [72, 108, 144, 216, 252, 288], BAT_X = [26, 180, 334];
  const rand = s => { s.seed = (s.seed + 0x6D2B79F5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const blastR = b => b.t < 22 ? b.max * b.t / 22 : b.t < 30 ? b.max : Math.max(0, b.max * (1 - (b.t - 30) / (b.life - 30)));

  /* ---------- rules ---------- */
  function create(o){
    o = o || {};
    const AM = [10, 15, 20].includes(o.ammo | 0) ? o.ammo | 0 : 10;
    const s = { am: AM, spd: [.8, 1, 1.25][o.speed | 0] || 1, noPlanes: o.planes === false, seed: (o.seed || 1) | 0, tick: 0, wave: 0, score: 0, over: false, cities: CITY_X.map(x => ({ x, alive: true })), bats: BAT_X.map(x => ({ x, ammo: AM, alive: true, cool: 0 })), mis: [], inter: [], blasts: [], planes: [], ev: [], left: 0, spawnT: 0, phase: 'bonus', bonusT: 40, mult: 1, nextCity: 10000, hist: [], shots: 0, kills: 0, lastBonus: null };
    if (o.wave) s.wave = o.wave - 1;
    return s;
  }
  const mult = w => Math.min(6, 1 + Math.floor((w - 1) / 2));
  const speedOf = w => Math.min(1.25, .5 + w * .035);
  function targets(s){
    const t = [];
    s.cities.forEach((c, i) => c.alive && t.push({ x: c.x, k: 'c', i }));
    s.bats.forEach((b, i) => b.alive && t.push({ x: b.x, k: 'b', i }));
    return t;
  }
  function startWave(s){
    s.wave++; s.phase = 'play'; s.mult = mult(s.wave);
    s.left = Math.min(30, 8 + 2 * s.wave); s.spawnT = 50;
    for (const b of s.bats) { if (b.alive) b.ammo = s.am || 10; }
    s.bats.forEach(b => { b.cool = 0; });
    while (s.score >= s.nextCity) { s.nextCity += 10000; const d = s.cities.find(c => !c.alive); if (d) { d.alive = true; s.ev.push({ t: 'city' }); } }
    s.bats.forEach((b, i) => { if (!b.alive && s.wave % 3 === 0) { b.alive = true; b.ammo = s.am || 10; } });
    s.ev.push({ t: 'wave', w: s.wave });
  }
  function launch(s, from, tx, ty, kind){
    const tg = targets(s); if (!tg.length) return;
    const t = tg[Math.floor(rand(s) * tg.length)];
    const fast = kind === 'f', v = speedOf(s.wave) * (s.spd || 1) * (fast ? 1.9 : 1) * (.9 + rand(s) * .2);
    const dx = t.x - from.x, dy = GY - from.y, d = Math.hypot(dx, dy);
    s.mis.push({ x: from.x, y: from.y, px: from.x, py: from.y, x0: from.x, y0: from.y, vx: dx / d * v, vy: dy / d * v, v, tk: t.k, ti: t.i, tx: t.x, kind: kind || 'n', split: kind === 's' ? 130 + rand(s) * 120 : 0, dodge: 0 });
  }
  function spawn(s){
    const w = s.wave, r = rand(s);
    let kind = 'n';
    if (w >= 2 && r < Math.min(.3, .08 + w * .02)) kind = 's';
    else if (w >= 3 && r < .45 && rand(s) < Math.min(.35, w * .04)) kind = 'f';
    else if (w >= 4 && rand(s) < Math.min(.2, .03 * w)) kind = 'e';
    launch(s, { x: 12 + rand(s) * (W - 24), y: 0 }, 0, 0, kind);
    s.left--;
    if (!s.noPlanes && w >= 3 && !s.planes.length && rand(s) < .045 + w * .004) { const l = rand(s) < .5; s.planes.push({ x: l ? -20 : W + 20, px: l ? -20 : W + 20, y: 70 + rand(s) * 90, vx: (l ? 1 : -1) * 1.0, cd: 50, drops: 2 + (w > 8 ? 1 : 0) }); s.ev.push({ t: 'plane' }); }
  }
  // returns true when a battery fired
  function fire(s, x, y, bi){
    if (s.over || s.phase !== 'play') return false;
    x = Math.max(6, Math.min(W - 6, x)); y = Math.max(MINY, Math.min(MAXY, y));
    let best = -1, bd = 1e9;
    for (let i = 0; i < 3; i++) {
      const b = s.bats[i]; if (!b.alive || b.ammo <= 0 || b.cool > 0) continue;
      if (bi != null && bi !== i) continue;
      const d = Math.abs(b.x - x) + (bi == null ? 0 : 0); if (d < bd) { bd = d; best = i; }
    }
    if (best < 0) { s.ev.push({ t: 'empty' }); return false; }
    const b = s.bats[best]; b.ammo--; b.cool = 7; s.shots++;
    const dx = x - b.x, dy = y - (GY - 14), d = Math.hypot(dx, dy) || 1;
    s.inter.push({ x: b.x, y: GY - 14, px: b.x, py: GY - 14, tx: x, ty: y, vx: dx / d * ISPEED, vy: dy / d * ISPEED, bat: best });
    s.ev.push({ t: 'fire', bat: best });
    return true;
  }
  const addBlast = (s, x, y, max, life, own) => s.blasts.push({ x, y, t: 0, max, life, own });
  function hitTarget(s, m){
    if (m.tk === 'c') { const c = s.cities[m.ti]; if (c.alive) { c.alive = false; s.ev.push({ t: 'city-lost', x: c.x }); } }
    else { const b = s.bats[m.ti]; if (b.alive) { b.alive = false; b.ammo = 0; s.ev.push({ t: 'city-lost', x: b.x }); } }
    addBlast(s, m.x, GY, 26, 30, false);
  }
  function step(s, input){
    if (s.over) return;
    s.tick++;
    if (input && input.fire) for (const f of input.fire) fire(s, f.x, f.y, f.b);
    for (const b of s.bats) if (b.cool > 0) b.cool--;
    if (s.phase === 'bonus') {
      if (--s.bonusT <= 0) startWave(s);
      return;
    }
    if (s.left > 0 && --s.spawnT <= 0) { spawn(s); s.spawnT = Math.max(16, 66 - s.wave * 3) + Math.floor(rand(s) * 26); }
    for (const p of s.planes) {
      p.px = p.x; p.x += p.vx;
      if (p.drops > 0 && --p.cd <= 0 && p.x > 30 && p.x < W - 30) { p.cd = 70; p.drops--; launch(s, { x: p.x, y: p.y }, 0, 0, 'n'); }
    }
    s.planes = s.planes.filter(p => p.x > -40 && p.x < W + 40);
    for (let i = s.inter.length - 1; i >= 0; i--) {
      const m = s.inter[i]; m.px = m.x; m.py = m.y;
      const d = Math.hypot(m.tx - m.x, m.ty - m.y);
      if (d <= ISPEED) { s.inter.splice(i, 1); addBlast(s, m.tx, m.ty, BLAST_R, BLAST_T, true); s.ev.push({ t: 'boom', x: m.tx, y: m.ty }); }
      else { m.x += m.vx; m.y += m.vy; }
    }
    for (const b of s.blasts) b.t++;
    s.blasts = s.blasts.filter(b => b.t < b.life);
    // enemy missiles
    for (let i = s.mis.length - 1; i >= 0; i--) {
      const m = s.mis[i]; m.px = m.x; m.py = m.y;
      if (m.kind === 'e') {
        for (const b of s.blasts) if (b.own) { const d = Math.hypot(b.x - m.x, b.y - m.y); if (d < blastR(b) + 46) { m.x += (m.x < b.x ? -2.4 : 2.4); const dx = m.tx - m.x, dy = GY - m.y, dd = Math.hypot(dx, dy); m.vx = dx / dd * m.v; m.vy = dy / dd * m.v; } }
      }
      m.x += m.vx; m.y += m.vy;
      if (m.split && m.y >= m.split) {
        s.mis.splice(i, 1);
        const tg = targets(s), n = s.wave >= 6 ? 3 : 2;
        for (let k = 0; k < n && tg.length; k++) launch(s, { x: m.x, y: m.y }, 0, 0, 'n');
        s.ev.push({ t: 'split', x: m.x, y: m.y });
        continue;
      }
      if (m.y >= GY - 2) { s.mis.splice(i, 1); hitTarget(s, m); continue; }
      let dead = false;
      for (const b of s.blasts) { if (Math.hypot(b.x - m.x, b.y - m.y) < blastR(b)) { dead = true; break; } }
      if (dead) {
        s.mis.splice(i, 1); s.kills++;
        s.score += (m.kind === 'e' ? 125 : 25) * s.mult;
        addBlast(s, m.x, m.y, 20, 32, true);
        s.ev.push({ t: 'kill', x: m.x, y: m.y });
      }
    }
    for (let i = s.planes.length - 1; i >= 0; i--) {
      const p = s.planes[i];
      if (s.blasts.some(b => Math.hypot(b.x - p.x, b.y - p.y) < blastR(b) + 8)) { s.planes.splice(i, 1); s.score += 100 * s.mult; addBlast(s, p.x, p.y, 24, 32, true); s.ev.push({ t: 'kill', x: p.x, y: p.y }); }
    }
    if (!s.cities.some(c => c.alive)) { s.over = true; s.hist.push(s.score); s.ev.push({ t: 'over' }); return; }
    if (!s.left && !s.mis.length && !s.planes.length && !s.inter.length && !s.blasts.length) {
      const ammo = s.bats.reduce((n, b) => n + (b.alive ? b.ammo : 0), 0), cities = s.cities.filter(c => c.alive).length;
      const bonus = (ammo * 5 + cities * 100) * s.mult;
      s.score += bonus; s.lastBonus = { ammo, cities, bonus }; s.hist.push(s.score);
      s.phase = 'bonus'; s.bonusT = 150; s.ev.push({ t: 'clear', bonus, ammo, cities });
    }
  }
  // stand-in defender for the tests: intercept the missile that will land first, aiming ahead of it
  function bot(s){
    if (s.phase !== 'play') return null;
    const covered = m => s.inter.some(i => Math.hypot(i.tx - (m.x + m.vx * (Math.hypot(i.tx - i.x, i.ty - i.y) / ISPEED + 14)), i.ty - (m.y + m.vy * (Math.hypot(i.tx - i.x, i.ty - i.y) / ISPEED + 14))) < 24) || s.blasts.some(b => b.own && Math.hypot(b.x - m.x, b.y - m.y) < 40);
    let pick = null, pt = 1e9;
    for (const m of s.mis) { const t = (GY - m.y) / m.vy; if (t < pt && !covered(m) && m.y > 20) { pt = t; pick = m; } }
    for (const p of s.planes) if (!pick && p.x > 20 && p.x < W - 20) pick = { x: p.x, y: p.y, vx: p.vx, vy: 0 };
    if (!pick) return null;
    let best = null, bd = 1e9;
    for (const b of s.bats) if (b.alive && b.ammo > 0 && b.cool <= 0) { const d = Math.hypot(b.x - pick.x, GY - pick.y); if (d < bd) { bd = d; best = b; } }
    if (!best) return null;
    let T = 20; for (let k = 0; k < 4; k++) { const x = pick.x + pick.vx * T, y = pick.y + pick.vy * T; T = Math.hypot(x - best.x, y - GY) / ISPEED + 14; }
    const x = pick.x + pick.vx * T, y = pick.y + pick.vy * T;
    if (y > MAXY || y < MINY) return null;
    return { x, y };
  }

  /* ---------- drawing ---------- */
  const CSS = '.g-sky-guard{touch-action:none;cursor:crosshair}.g-sky-guard .kit-stage{padding:4px}';
  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit;
    const k = kit.frame(el); k.root.classList.add('g-sky-guard');
    const O = ctx.opts || {}, mk = () => create({ wave: O.wave ? +O.wave : 0, ammo: O.ammo, speed: O.speed, planes: O.planes, seed: (Date.now() & 0xffff) | 1 });
    let s = mk(), raf = 0, last = performance.now(), acc = 0, paused = false, rep = null, best = ctx.best.get() || 0, shown = '', al = 0, word = null, marks = [], bits = [];
    const cur = { x: W / 2, y: 260, show: false }, queue = [], keys = {}; let autoCool = 0;
    const hud = () => { const ammo = s.bats.reduce((n, b) => n + (b.alive ? b.ammo : 0), 0), key = [s.score, s.wave, ammo, s.cities.filter(c => c.alive).length].join(); if (key === shown) return; shown = key; k.stats([['Score', s.score], ['Best', Math.max(best, s.score)], ['Wave', s.wave], ['Cities', s.cities.filter(c => c.alive).length], ['Ammo', ammo]]); };
    function buttons(){ k.buttons([{ label: paused ? 'Resume' : 'Pause', onClick: () => { paused = !paused; buttons(); } }]); }
    function restart(){ if (rep) rep.close(); rep = null; s = mk(); bits = []; marks = []; queue.length = 0; paused = false; shown = ''; word = null; buttons(); hud(); }
    function events(){
      for (const e of s.ev) {
        if (e.t === 'fire') ctx.sfx('whoosh');
        else if (e.t === 'boom') ctx.sfx('place');
        else if (e.t === 'kill') { ctx.sfx('pop'); }
        else if (e.t === 'city-lost') { ctx.sfx('bad'); for (let i = 0; i < 8; i++) bits.push({ x: e.x, y: GY, vx: (i - 3.5) * .5, vy: -1.5 - (i % 3) * .5, life: 40 }); }
        else if (e.t === 'empty') ctx.sfx('tick');
        else if (e.t === 'wave') { word = { text: 'Wave ' + e.w, t: 0 }; if (e.w > 1) ctx.sfx('good'); }
        else if (e.t === 'clear') { ctx.sfx('win'); word = { text: 'Bonus ' + e.bonus, t: 0 }; }
        else if (e.t === 'city') { ctx.sfx('good'); word = { text: 'City rebuilt', t: 0 }; }
        else if (e.t === 'over') finish();
      }
      s.ev.length = 0;
    }
    function finish(){
      ctx.sfx('lose');
      const isBest = s.score > best; if (isBest) { best = s.score; ctx.best.set(best); }
      rep = A.ui.report(el, { title: isBest ? 'New best: ' + s.score : 'Score ' + s.score, sub: 'Reached wave ' + s.wave, series: s.hist.length > 2 ? [{ name: 'Score', color: BLUE, data: s.hist }] : [], xLabel: 'Wave', yLabel: 'Score', stats: [['Best', best], ['Missiles stopped', s.kills], ['Shots fired', s.shots]], buttons: [{ label: 'Play again', primary: true, onClick: restart }] });
    }
    const L = (a, b) => a + (b - a) * al;
    function city(g, c){
      if (c.alive) {
        g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 2;
        g.beginPath(); g.rect(c.x - 15, GY - 18, 10, 18); g.rect(c.x - 5, GY - 26, 12, 26); g.rect(c.x + 7, GY - 14, 8, 14); g.fill(); g.stroke();
        g.fillStyle = INK; g.fillRect(c.x - 2, GY - 21, 3, 3); g.fillRect(c.x - 2, GY - 14, 3, 3); g.fillRect(c.x - 12, GY - 12, 3, 3);
      } else { g.strokeStyle = '#8b867b'; g.lineWidth = 2; g.beginPath(); g.moveTo(c.x - 15, GY); g.lineTo(c.x - 9, GY - 5); g.lineTo(c.x - 2, GY - 2); g.lineTo(c.x + 5, GY - 6); g.lineTo(c.x + 15, GY); g.stroke(); }
    }
    const cv = kit.canvas(k.stage, (g, w, h) => {
      const u = w / W; g.save(); g.scale(u, u);
      g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#d9d4c8'; g.lineWidth = 1; g.strokeRect(.5, .5, W - 1, H - 1);
      g.fillStyle = '#e8e2d2'; g.fillRect(0, GY, W, H - GY); g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(0, GY); g.lineTo(W, GY); g.stroke();
      g.lineJoin = 'round'; g.lineCap = 'round';
      s.cities.forEach(c => city(g, c));
      s.bats.forEach(b => {
        if (b.alive) {
          g.fillStyle = INK; g.beginPath(); g.moveTo(b.x - 20, GY); g.lineTo(b.x - 12, GY - 14); g.lineTo(b.x + 12, GY - 14); g.lineTo(b.x + 20, GY); g.closePath(); g.fill();
          for (let i = 0; i < b.ammo; i++) { g.fillStyle = i < b.ammo ? '#fff' : '#555'; g.fillRect(b.x - 10 + (i % 5) * 4.5, GY - 11 + Math.floor(i / 5) * 5, 3, 3.5); }
        } else { g.strokeStyle = '#8b867b'; g.lineWidth = 2; g.beginPath(); g.moveTo(b.x - 18, GY); g.lineTo(b.x - 6, GY - 5); g.lineTo(b.x + 6, GY - 3); g.lineTo(b.x + 18, GY); g.stroke(); }
      });
      if (O.marks !== false) for (const m of marks) { g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.moveTo(m.x - 4, m.y - 4); g.lineTo(m.x + 4, m.y + 4); g.moveTo(m.x + 4, m.y - 4); g.lineTo(m.x - 4, m.y + 4); g.stroke(); }
      for (const b of s.blasts) { const r = blastR(b); g.beginPath(); g.arc(b.x, b.y, Math.max(0, r), 0, 6.283); g.fillStyle = b.own ? (b.max > 30 ? '#f1d98a' : '#f3c8bd') : '#f3c8bd'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); }
      for (const m of s.mis) {
        const x = L(m.px, m.x), y = L(m.py, m.y);
        g.strokeStyle = m.kind === 'e' ? INK : RED; g.lineWidth = m.kind === 'f' ? 2.5 : 1.5; g.beginPath(); g.moveTo(m.x0, m.y0); g.lineTo(x, y); g.stroke();
        g.fillStyle = m.kind === 'e' ? INK : m.kind === 's' ? '#fff' : RED; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.rect(x - 3.5, y - 3.5, 7, 7); g.fill(); g.stroke();
      }
      for (const p of s.planes) { const x = L(p.px, p.x); g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 14 * Math.sign(p.vx), p.y); g.lineTo(x + 8 * Math.sign(p.vx), p.y - 5); g.lineTo(x + 14 * Math.sign(p.vx), p.y); g.lineTo(x + 8 * Math.sign(p.vx), p.y + 5); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x - 4, p.y); g.lineTo(x - 10 * Math.sign(p.vx), p.y - 9); g.moveTo(x - 4, p.y); g.lineTo(x - 10 * Math.sign(p.vx), p.y + 9); g.stroke(); }
      for (const m of s.inter) { const x = L(m.px, m.x), y = L(m.py, m.y), b = s.bats[m.bat]; g.setLineDash([3, 4]); g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.moveTo(b.x, GY - 14); g.lineTo(x, y); g.stroke(); g.setLineDash([]); g.fillStyle = INK; g.fillRect(x - 3, y - 3, 6, 6); g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.moveTo(m.tx - 5, m.ty); g.lineTo(m.tx + 5, m.ty); g.moveTo(m.tx, m.ty - 5); g.lineTo(m.tx, m.ty + 5); g.stroke(); }
      g.fillStyle = '#8b867b'; for (const b of bits) g.fillRect(b.x - 2, b.y - 2, 4, 4);
      if (cur.show && !s.over) { g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.arc(cur.x, cur.y, 9, 0, 6.283); g.moveTo(cur.x - 14, cur.y); g.lineTo(cur.x - 5, cur.y); g.moveTo(cur.x + 5, cur.y); g.lineTo(cur.x + 14, cur.y); g.moveTo(cur.x, cur.y - 14); g.lineTo(cur.x, cur.y - 5); g.moveTo(cur.x, cur.y + 5); g.lineTo(cur.x, cur.y + 14); g.stroke(); }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (word) { g.globalAlpha = Math.max(0, 1 - word.t / 1.6); g.fillStyle = INK; g.font = '700 24px Georgia, serif'; g.fillText(word.text, W / 2, 250 - word.t * 8); g.globalAlpha = 1; }
      if (s.phase === 'bonus' && s.lastBonus && s.wave && !s.over) { g.fillStyle = INK; g.font = '600 14px system-ui, sans-serif'; g.fillText(s.lastBonus.cities + ' cities, ' + s.lastBonus.ammo + ' interceptors left', W / 2, 285); }
      if (s.tick < 300 && !s.over) { g.fillStyle = '#6f6b63'; g.font = '13px system-ui, sans-serif'; g.fillText('Tap to fire. Arrows and space on a keyboard.', W / 2, GY + 36); }
      if (s.wave === 0 && s.tick < 40) { g.fillStyle = '#6f6b63'; g.font = '13px system-ui, sans-serif'; g.fillText('Get ready', W / 2, 220); }
      if (paused) { g.fillStyle = 'rgba(250,248,243,.85)'; g.fillRect(0, 0, W, H); g.fillStyle = INK; g.font = '700 26px Georgia, serif'; g.fillText('Paused', W / 2, H / 2); }
      g.restore();
    }, W / H);
    const pt = e => { const p = cv.point(e); return { x: p.x * W / cv.w, y: p.y * H / cv.h }; };
    cv.el.addEventListener('pointerdown', e => { e.preventDefault(); const p = pt(e); cur.x = p.x; cur.y = Math.min(MAXY, p.y); cur.show = e.pointerType === 'mouse'; queue.push({ x: p.x, y: p.y }); marks.push({ x: p.x, y: Math.max(MINY, Math.min(MAXY, p.y)), t: 24 }); });
    cv.el.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { const p = pt(e); cur.x = p.x; cur.y = Math.min(MAXY, p.y); cur.show = true; } });
    const unkeys = kit.keys((key, down) => {
      keys[key] = down;
      if (down && (key === 'p' || key === 'Escape')) { paused = !paused; buttons(); }
      if (down && key === 'Enter' && s.over) restart();
      if (down && !keys.__sh) { cur.show = true; }
      if (down && ['z', 'x', 'c'].includes(key)) { queue.push({ x: cur.x, y: cur.y, b: 'zxc'.indexOf(key) }); marks.push({ x: cur.x, y: cur.y, t: 24 }); }
      if (down && key === ' ') { queue.push({ x: cur.x, y: cur.y }); marks.push({ x: cur.x, y: cur.y, t: 24 }); autoCool = 14; }
    });
    function frame(now){
      raf = requestAnimationFrame(frame);
      acc += Math.min(.1, (now - last) / 1000); last = now;
      while (acc >= 1 / 60) {
        acc -= 1 / 60;
        if (paused) continue;
        const dx = ((keys.ArrowRight || keys.d) ? 1 : 0) - ((keys.ArrowLeft || keys.a) ? 1 : 0), dy = ((keys.ArrowDown || keys.s) ? 1 : 0) - ((keys.ArrowUp || keys.w) ? 1 : 0);
        if (dx || dy) { cur.show = true; cur.x = Math.max(6, Math.min(W - 6, cur.x + dx * 5)); cur.y = Math.max(MINY, Math.min(MAXY, cur.y + dy * 5)); }
        if (keys[' '] && --autoCool <= 0) { autoCool = 14; queue.push({ x: cur.x, y: cur.y }); marks.push({ x: cur.x, y: cur.y, t: 24 }); }
        const f = queue.splice(0, 3);
        step(s, { fire: f }); events();
        for (const b of bits) { b.x += b.vx; b.y += b.vy; b.vy += .08; b.life--; }
        bits = bits.filter(b => b.life > 0 && b.y < GY + 4);
        for (const m of marks) m.t--; marks = marks.filter(m => m.t > 0);
        if (word && (word.t += 1 / 60) > 1.6) word = null;
        hud();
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
    let r = '<rect width="512" height="512" fill="#faf8f3"/><rect y="420" width="512" height="92" fill="#e8e2d2"/><path d="M0 420H512" stroke="#1a1a1a" stroke-width="7"/>';
    [[60, 50], [150, 70], [330, 60], [430, 45]].forEach(([x, h], i) => { r += `<path d="M${x - 30} 420V${420 - h * 1.2}H${x - 8}V${420 - h * 1.8}H${x + 14}V${420 - h}H${x + 30}V420Z" fill="#fff" stroke="#1a1a1a" stroke-width="6" stroke-linejoin="round"/>`; });
    r += '<path d="M226 420L246 388H266L286 420Z" fill="#1a1a1a"/>';
    [[70, 40, 150, 330], [250, 0, 190, 250], [420, 20, 310, 300]].forEach(([x0, y0, x1, y1]) => { r += `<path d="M${x0} ${y0}L${x1} ${y1}" stroke="#c4503e" stroke-width="6" stroke-linecap="round"/><rect x="${x1 - 9}" y="${y1 - 9}" width="18" height="18" fill="#c4503e" stroke="#1a1a1a" stroke-width="5"/>`; });
    r += '<circle cx="250" cy="250" r="78" fill="#f1d98a" stroke="#1a1a1a" stroke-width="7"/><path d="M256 388L250 250" stroke="#1a1a1a" stroke-width="5" stroke-dasharray="10 12"/>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade) { if (window.Arcade.css) window.Arcade.css(CSS); if (window.Arcade.kit) window.Arcade.kit.paper.add('sky-guard'); }
  Arcade.register({
    id: 'sky-guard', title: 'Sky Guard', tagline: 'Six cities. Stop every missile.', cat: 'arcade',
    how: 'Missiles fall toward your six cities. Tap where you want a blast and the nearest battery fires there. Anything inside the blast explodes. Interceptors are limited, so lead your shots and save a few for the next wave.',
    colors: ['#c4503e', '#4a1d16'], kind: 'solo', modes: [],
    options: [
      { id: 'speed', label: 'Missile speed', hint: 'How fast the missiles fall', type: 'select', choices: [{ v: 0, label: 'Slow' }, { v: 1, label: 'Normal' }, { v: 2, label: 'Fast' }], default: 1 },
      { id: 'ammo', label: 'Interceptors per battery', hint: 'More shots to spend each wave', type: 'select', choices: [{ v: 10, label: '10' }, { v: 15, label: '15' }, { v: 20, label: '20' }], default: 10 },
      { id: 'wave', label: 'Start at wave', hint: 'Skip ahead to harder waves', type: 'select', choices: [{ v: 1, label: 'Wave 1' }, { v: 4, label: 'Wave 4' }, { v: 8, label: 'Wave 8' }], default: 1 },
      { id: 'planes', label: 'Bomber planes', hint: 'Planes that drop extra missiles from wave 3', type: 'toggle', default: true },
      { id: 'marks', label: 'Show tap marks', hint: 'Draw a small X where you tapped', type: 'toggle', default: true }
    ],
    cover, mount,
    sim: { W, H, GY, ISPEED, create, step, fire, bot, startWave, blastR, targets }
  });
})();
