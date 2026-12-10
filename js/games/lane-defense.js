/* Lane Defense: five lanes, eight columns. Grow shapes that shoot, block and blast; stop every wave of invaders before the left edge.
   Ten stages, each unlocks a new unit. G.sim is pure and fixed-step so tests can play every stage in Node. */
(function(){
  'use strict';
  const ROWS = 5, COLS = 7, DT = 1 / 30, LEFT = .6, VR = 1.3;
  const INK = '#1a1a1a', C = { red: '#c4503e', blue: '#3b6ea8', green: '#4d8a5c', yellow: '#e3b23c', purple: '#76589e', orange: '#d67d2c', teal: '#2f8c88', grey: '#a59f92', paper: '#faf8f3' };

  // cost in energy, cd = seconds before the same card can be used again, from = stage that unlocks it
  const PLANTS = {
    dynamo: { name: 'Dynamo', info: 'Makes 25 energy every 6.5 seconds.', cost: 50, cd: 5, hp: 90, from: 1, color: C.yellow },
    dart: { name: 'Dart', info: 'Shoots down its lane.', cost: 100, cd: 5, hp: 100, from: 1, color: C.blue, rate: 1.1, dmg: 20 },
    block: { name: 'Block', info: 'Tough wall. Invaders stop to chew it.', cost: 50, cd: 12, hp: 700, from: 2, color: C.grey },
    mine: { name: 'Charge', info: 'Arms in 12 seconds, then blows up one invader.', cost: 40, cd: 12, hp: 40, from: 3, color: C.orange },
    frost: { name: 'Frost', info: 'Shots slow invaders by half.', cost: 150, cd: 5, hp: 100, from: 4, color: C.teal, rate: 1.1, dmg: 18 },
    blast: { name: 'Blast', info: 'Instant big explosion around it.', cost: 150, cd: 30, hp: 1, from: 5, color: C.red },
    lobber: { name: 'Lobber', info: 'Lobs over shields. Hits the nearest foe.', cost: 175, cd: 6, hp: 100, from: 6, color: C.purple, rate: 2.2, dmg: 36 },
    twin: { name: 'Twin', info: 'Two darts at once.', cost: 200, cd: 6, hp: 100, from: 7, color: C.green, rate: 1.1, dmg: 20 },
    snap: { name: 'Snap', info: 'Swallows one invader, then rests 20 seconds.', cost: 150, cd: 8, hp: 160, from: 8, color: C.red },
    pulse: { name: 'Pulse', info: 'Beam hits every invader in the lane.', cost: 225, cd: 7, hp: 120, from: 9, color: INK, rate: 2.4, dmg: 34 }
  };
  const KINDS = Object.keys(PLANTS);
  // spd = columns per second, dps = damage to plants, pts = how much of a wave it uses
  const INV = {
    crawl: { name: 'Walker', hp: 190, spd: .2, dps: 100, pts: 1 },
    cone: { name: 'Capped', hp: 520, spd: .2, dps: 100, pts: 2.4 },
    runner: { name: 'Runner', hp: 150, spd: .46, dps: 90, pts: 1.7 },
    jumper: { name: 'Hopper', hp: 300, spd: .26, dps: 100, pts: 2.8, hop: 1 },
    shield: { name: 'Shielded', hp: 220, shield: 380, spd: .2, dps: 100, pts: 3.4 },
    armor: { name: 'Armored', hp: 1150, spd: .19, dps: 110, pts: 4.8 },
    giant: { name: 'Giant', hp: 2900, spd: .11, dps: 420, pts: 12 },
    boss: { name: 'Boss', hp: 2400, spd: .1, dps: 900, pts: 99, boss: 1 }
  };
  const STAGES = [
    { name: 'First Lines', pool: ['crawl'], waves: 4 },
    { name: 'Capped', pool: ['crawl', 'cone'], waves: 5 },
    { name: 'On the Run', pool: ['crawl', 'cone', 'runner'], waves: 5 },
    { name: 'Hoppers', pool: ['crawl', 'cone', 'runner', 'jumper'], waves: 5 },
    { name: 'Shield Wall', pool: ['crawl', 'cone', 'runner', 'jumper', 'shield'], waves: 6 },
    { name: 'Heavy Plate', pool: ['crawl', 'cone', 'runner', 'jumper', 'shield', 'armor'], waves: 6 },
    { name: 'The Giant', f: 0.95, pool: ['cone', 'runner', 'jumper', 'shield', 'armor', 'giant'], waves: 6 },
    { name: 'Long Haul', f: 0.85, pool: ['cone', 'runner', 'jumper', 'shield', 'armor', 'giant'], waves: 7 },
    { name: 'Everything', f: 0.8, pool: ['crawl', 'cone', 'runner', 'jumper', 'shield', 'armor', 'giant'], waves: 7 },
    { name: 'The Big One', f: 0.7, pool: ['cone', 'runner', 'jumper', 'shield', 'armor', 'giant'], waves: 8, boss: 1 }
  ];
  const unlocked = stage => KINDS.filter(k => PLANTS[k].from <= stage + 1);
  const waveGap = n => n >= 5 ? 21 : 23;

  /* ---------- simulation ---------- */
  function rnd(s){ s.seed = (s.seed + 0x6D2B79F5) >>> 0; let t = s.seed; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  function create(stage, seed){
    return { stage, t: 0, en: 150 + (stage === 0 ? 25 : 0), grid: Array.from({ length: ROWS }, () => new Array(COLS).fill(null)), inv: [], bolts: [], lobs: [], tokens: [],
      sweep: Array.from({ length: ROWS }, () => ({ x: 0, on: false, used: false })), wave: 0, waves: STAGES[stage].waves, next: 20, queue: [], cd: {}, seed: seed == null ? (Math.random() * 4294967296) >>> 0 : seed,
      over: 0, kills: 0, built: 0, id: 0, sky: 7, fx: [], fxOn: false, swept: 0 };
  }
  const fx = (s, o) => { if (s.fxOn && s.fx.length < 300) s.fx.push(o); };
  function planWave(s){
    const def = STAGES[s.stage], w = s.wave, last = w === s.waves - 1;
    const base = 2 + .42 * (s.stage + 1), pts0 = base * (.8 + .4 * w) * (last ? 1.1 : 1) * (def.f || 1);
    let pts = pts0; const t0 = s.t, items = [];
    const pool = def.pool.filter(k => INV[k].pts <= Math.max(2, pts) && (w >= 1 || INV[k].pts < 4));
    if (last && def.boss) { items.push('boss'); }
    let guard = 0;
    while (pts > .5 && guard++ < 80) {
      const opts = pool.filter(k => INV[k].pts <= pts + .6 && (k !== 'giant' || items.filter(x => x === 'giant').length < 1 + Math.floor(s.stage / 4)));
      if (!opts.length) break;
      const k = opts[Math.floor(rnd(s) * opts.length)]; items.push(k); pts -= INV[k].pts;
    }
    const span = last ? 12 : 9;
    items.forEach((k, i) => s.queue.push({ t: t0 + (k === 'boss' ? 6 : (i / Math.max(1, items.length)) * span + rnd(s) * 1.2), lane: Math.floor(rnd(s) * ROWS), k }));
    s.queue.sort((a, b) => a.t - b.t); s.wave++; s.next = s.t + waveGap(s.stage);
  }
  const spawn = (s, k, lane, x) => { const d = INV[k]; s.inv.push({ id: ++s.id, k, lane, x: x == null ? COLS + .3 : x, hp: d.hp, sh: d.shield || 0, slow: 0, hopped: 0, eat: 0, t: 0 }); };
  function place(s, kind, lane, col){
    const d = PLANTS[kind];
    if (s.over || !d || !(lane >= 0 && lane < ROWS && col >= 0 && col < COLS) || d.from > s.stage + 1 || s.grid[lane][col] || s.en < d.cost || (s.cd[kind] || 0) > 0) return false;
    s.en -= d.cost; s.cd[kind] = d.cd; s.built++;
    if (kind === 'blast') {
      for (const v of s.inv) if (Math.abs(v.lane - lane) <= 1 && v.x > col - 1.3 && v.x < col + 2.3) v.hp -= 1200;
      fx(s, { k: 'boom', lane, x: col + .5, r: 1.6 }); reap(s); return true;
    }
    s.grid[lane][col] = { k: kind, hp: d.hp, max: d.hp, t: kind === 'dynamo' ? 4 : kind === 'mine' ? 12 : kind === 'snap' ? 0 : d.rate ? d.rate * .6 : 0, pop: 0.001 };
    fx(s, { k: 'place', lane, x: col + .5 });
    return true;
  }
  function dig(s, lane, col){ if (s.over || !s.grid[lane] || !s.grid[lane][col]) return false; s.grid[lane][col] = null; return true; }
  function collect(s, i){ const t = s.tokens[i]; if (!t) return false; s.en += t.v; s.tokens.splice(i, 1); return true; }
  function hurt(s, v, dmg, ice, pierce){
    if (v.sh > 0 && !pierce) { v.sh -= dmg; if (v.sh < 0) { v.hp += v.sh; v.sh = 0; } } else v.hp -= dmg;
    if (ice) v.slow = 4;
  }
  function reap(s){
    for (let i = s.inv.length - 1; i >= 0; i--) if (s.inv[i].hp <= 0) { fx(s, { k: 'die', lane: s.inv[i].lane, x: s.inv[i].x, type: s.inv[i].k }); s.inv.splice(i, 1); s.kills++; }
  }
  function ahead(s, lane, col){ for (const v of s.inv) if (v.lane === lane && v.x > col + .35 && v.x < COLS + .2) return true; return false; }
  function step(s, dt){
    if (s.over) return;
    s.t += dt;
    for (const k in s.cd) if (s.cd[k] > 0) s.cd[k] = Math.max(0, s.cd[k] - dt);
    // energy from the sky
    s.sky -= dt; if (s.sky <= 0) { s.sky = 9.5; s.tokens.push({ x: .6 + rnd(s) * (COLS - .6), lane: Math.floor(rnd(s) * ROWS), v: 25, age: 0, drop: 1 }); }
    for (let i = s.tokens.length - 1; i >= 0; i--) { s.tokens[i].age += dt; if (s.tokens[i].age > 12) s.tokens.splice(i, 1); }
    // waves
    if (s.wave < s.waves && s.t >= s.next) planWave(s);
    while (s.queue.length && s.queue[0].t <= s.t) { const q = s.queue.shift(); spawn(s, q.k, q.lane); }
    // plants
    for (let l = 0; l < ROWS; l++) for (let c = 0; c < COLS; c++) {
      const p = s.grid[l][c]; if (!p) continue;
      const d = PLANTS[p.k]; p.t -= dt; if (p.pop < 1) p.pop += dt * 5;
      if (p.hp <= 0) { s.grid[l][c] = null; fx(s, { k: 'die', lane: l, x: c + .5, type: 'plant' }); continue; }
      if (p.k === 'dynamo') { if (p.t <= 0) { p.t = 6.5; s.tokens.push({ x: c + .5, lane: l, v: 25, age: 0 }); fx(s, { k: 'pip', lane: l, x: c + .5 }); } }
      else if (p.k === 'mine') {
        if (p.t <= 0) { p.armed = 1; const hit = s.inv.filter(v => v.lane === l && v.x > c - .15 && v.x < c + 1.1); if (hit.length) { for (const v of s.inv) if (v.lane === l && v.x > c - .7 && v.x < c + 1.6) v.hp -= 1500; fx(s, { k: 'boom', lane: l, x: c + .5, r: 1 }); s.grid[l][c] = null; reap(s); } }
      } else if (p.k === 'snap') {
        if (p.t <= 0) { const v = s.inv.find(v => v.lane === l && v.x > c + .4 && v.x < c + 1.7 && !INV[v.k].boss); if (v) { v.hp = 0; p.t = 20; fx(s, { k: 'bite', lane: l, x: c + 1 }); reap(s); } }
      } else if (d.rate && p.t <= 0 && ahead(s, l, c)) {
        p.t = d.rate; p.flash = .12;
        if (p.k === 'dart') s.bolts.push({ lane: l, x: c + .8, ox: c + .5, dmg: d.dmg });
        else if (p.k === 'frost') s.bolts.push({ lane: l, x: c + .8, ox: c + .5, dmg: d.dmg, ice: 1 });
        else if (p.k === 'twin') { s.bolts.push({ lane: l, x: c + .8, ox: c + .5, dmg: d.dmg }); p.burst = .16; }
        else if (p.k === 'pulse') { for (const v of s.inv) if (v.lane === l && v.x > c + .3 && v.x < COLS + .3) hurt(s, v, d.dmg, 0, 1); fx(s, { k: 'beam', lane: l, x: c + .8 }); reap(s); }
        else if (p.k === 'lobber') {
          let tg = null; for (const v of s.inv) if (v.lane === l && v.x > c + .3 && v.x < COLS + .2 && (!tg || v.x < tg.x)) tg = v;
          if (tg) s.lobs.push({ lane: l, x0: c + .5, tx: Math.max(c + .6, tg.x - INV[tg.k].spd * .9), t: 0, dmg: d.dmg });
        }
      }
      if (p.burst > 0) { p.burst -= dt; if (p.burst <= 0) { s.bolts.push({ lane: l, x: c + .8, ox: c + .5, dmg: d.dmg }); } }
      if (p.flash > 0) p.flash -= dt;
    }
    // bolts
    for (let i = s.bolts.length - 1; i >= 0; i--) {
      const b = s.bolts[i]; b.x += 8 * dt;
      let tg = null;
      for (const v of s.inv) if (v.lane === b.lane && v.x >= b.ox && v.x <= b.x + .3 && (!tg || v.x < tg.x)) tg = v;
      if (tg) { hurt(s, tg, b.dmg, b.ice, 0); fx(s, { k: 'hit', lane: b.lane, x: Math.min(b.x, tg.x), ice: b.ice }); s.bolts.splice(i, 1); }
      else if (b.x > COLS + 1) s.bolts.splice(i, 1);
    }
    for (let i = s.lobs.length - 1; i >= 0; i--) {
      const b = s.lobs[i]; b.t += dt;
      if (b.t >= .9) { for (const v of s.inv) if (v.lane === b.lane && Math.abs(v.x - b.tx) < .65) hurt(s, v, b.dmg, 0, 1); fx(s, { k: 'hit', lane: b.lane, x: b.tx }); s.lobs.splice(i, 1); }
    }
    reap(s);
    // invaders
    for (const v of s.inv) {
      const d = INV[v.k]; v.t += dt; if (v.slow > 0) v.slow -= dt;
      const c = Math.floor(v.x), plant = c >= 0 && c < COLS ? s.grid[v.lane][c] : null;
      if (plant && v.x <= c + .92) {
        if (d.hop && !v.hopped) { v.hopped = 1; v.x = c - .1; fx(s, { k: 'hop', lane: v.lane, x: c + .5 }); continue; }
        v.eat = .1; plant.hp -= d.dps * dt; if (plant.hp <= 0 && d.boss) plant.hp = 0;
      } else {
        v.eat = 0; v.x -= d.spd * .88 * (v.slow > 0 ? .5 : 1) * dt;
        if (d.boss) { v.sp = (v.sp || 0) + dt; if (v.sp > 13 && (v.n = (v.n || 0) + 1) <= 3) { v.sp = 0; spawn(s, 'crawl', v.lane, v.x + .3); spawn(s, 'runner', (v.lane + 1) % ROWS, v.x + .3); } }
      }
    }
    // sweepers
    for (let l = 0; l < ROWS; l++) {
      const w = s.sweep[l];
      if (!w.used && s.inv.some(v => v.lane === l && v.x < .3)) { w.used = w.on = true; w.x = 0; s.swept++; fx(s, { k: 'sweep', lane: l }); }
      if (w.on) { w.x += 7 * dt; for (const v of s.inv) if (v.lane === l && v.x < w.x + .5) v.hp -= INV[v.k].boss ? 2500 * dt * 5 : 1e5; if (w.x > COLS + 1) w.on = false; }
    }
    reap(s);
    if (s.inv.some(v => v.x < -.3)) { s.over = 2; return; }
    if (s.wave >= s.waves && !s.queue.length && !s.inv.length) s.over = 1;
  }
  const stars = s => s.over === 1 ? (s.swept === 0 ? 3 : s.swept <= 2 ? 2 : 1) : 0;

  /* ---------- drawing (shared by board and tray) ---------- */
  function poly(g, pts, fill, lw){ g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fillStyle = fill; g.fill(); g.lineWidth = lw || 2; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); }
  function ngon(x, y, r, n, rot){ const a = []; for (let i = 0; i < n; i++) a.push([x + r * Math.cos(rot + i * 6.2832 / n), y + r * Math.sin(rot + i * 6.2832 / n)]); return a; }
  function drawPlant(g, k, x, y, u, p){
    const r = u * .34, col = PLANTS[k].color; g.lineJoin = 'round';
    if (p && p.pop < 1) { const sc = .6 + .4 * p.pop; g.save(); g.translate(x, y); g.scale(sc, sc); x = 0; y = 0; }
    if (k === 'dynamo') { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = col; g.fill(); g.lineWidth = 2.2; g.strokeStyle = INK; g.stroke(); poly(g, [[x, y - r * .55], [x + r * .55, y], [x, y + r * .55], [x - r * .55, y]], '#fff', 1.8); }
    else if (k === 'dart') { poly(g, [[x - r * .8, y - r * .9], [x + r, y], [x - r * .8, y + r * .9]], col, 2.2); g.fillStyle = INK; g.fillRect(x + r * .5, y - 2, r * .7, 4); }
    else if (k === 'block') { poly(g, [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]], col, 2.4); g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.lineWidth = 1.4; g.strokeStyle = INK; g.stroke(); }
    else if (k === 'mine') { poly(g, [[x - r * .8, y + r * .4], [x + r * .8, y + r * .4], [x + r * .5, y - r * .3], [x - r * .5, y - r * .3]], col, 2.2); g.beginPath(); g.arc(x, y - r * .3, 3, 0, 7); g.fillStyle = p && p.armed ? C.red : '#fff'; g.fill(); g.lineWidth = 1.6; g.stroke(); }
    else if (k === 'frost') { poly(g, ngon(x, y, r, 6, 0), col, 2.2); g.beginPath(); g.moveTo(x - r * .55, y); g.lineTo(x + r * .55, y); g.moveTo(x, y - r * .55); g.lineTo(x, y + r * .55); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); }
    else if (k === 'blast') { g.beginPath(); g.arc(x, y, r * .75, 0, 7); g.fillStyle = col; g.fill(); g.lineWidth = 2.2; g.strokeStyle = INK; g.stroke(); g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * .7854; g.moveTo(x + Math.cos(a) * r * .95, y + Math.sin(a) * r * .95); g.lineTo(x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r * 1.25); } g.lineWidth = 2.4; g.stroke(); }
    else if (k === 'lobber') { poly(g, [[x - r, y + r * .8], [x + r, y + r * .8], [x + r * .6, y - r * .1], [x - r * .6, y - r * .1]], col, 2.2); g.beginPath(); g.arc(x, y - r * .1, r * .5, 3.1416, 0); g.lineWidth = 2.2; g.strokeStyle = INK; g.stroke(); }
    else if (k === 'twin') { for (const o of [-.5, .5]) poly(g, [[x - r * .8, y + o * r - r * .5], [x + r, y + o * r], [x - r * .8, y + o * r + r * .5]], col, 2); }
    else if (k === 'snap') { poly(g, [[x - r, y - r * .9], [x + r, y - r * .1], [x - r * .1, y - r * .1]], col, 2.2); poly(g, [[x - r, y + r * .9], [x + r, y + r * .1], [x - r * .1, y + r * .1]], col, 2.2); if (p && p.t > 0) { g.fillStyle = INK; g.fillRect(x - r, y + r * 1.1, r * 2 * (1 - Math.min(1, p.t / 20)), 3); } }
    else if (k === 'pulse') { poly(g, [[x - r, y - r * .35], [x + r * 1.1, y - r * .35], [x + r * 1.1, y + r * .35], [x - r, y + r * .35]], col, 2.2); g.beginPath(); g.arc(x - r * .5, y, r * .55, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2; g.stroke(); }
    if (p && p.pop < 1) g.restore();
  }
  function drawInv(g, k, x, y, u, v){
    const r = u * .32; g.lineJoin = 'round';
    const wob = v && v.eat ? Math.sin(v.t * 30) * 1.5 : 0; x += wob;
    if (k === 'crawl') poly(g, [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]], '#8e897d', 2.4);
    else if (k === 'cone') { poly(g, [[x - r, y - r * .5], [x + r, y - r * .5], [x + r, y + r], [x - r, y + r]], '#8e897d', 2.4); poly(g, [[x - r * .8, y - r * .5], [x + r * .8, y - r * .5], [x, y - r * 1.5]], C.orange, 2.4); }
    else if (k === 'runner') poly(g, [[x - r * .5, y - r * 1.05], [x + r * .7, y], [x - r * .5, y + r * 1.05], [x - r * 1.1, y]], C.red, 2.4);
    else if (k === 'jumper') { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = C.green; g.fill(); g.lineWidth = 2.4; g.strokeStyle = INK; g.stroke(); g.beginPath(); g.moveTo(x - r * .6, y); g.lineTo(x + r * .6, y); g.lineWidth = 2; g.stroke(); }
    else if (k === 'shield') { poly(g, [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]], '#8e897d', 2.4); if (!v || v.sh > 0) { g.fillStyle = C.blue; g.fillRect(x - r * 1.3, y - r * 1.1, r * .45, r * 2.2); g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(x - r * 1.3, y - r * 1.1, r * .45, r * 2.2); } }
    else if (k === 'armor') { poly(g, [[x - r * 1.1, y - r * 1.1], [x + r * 1.1, y - r * 1.1], [x + r * 1.1, y + r * 1.1], [x - r * 1.1, y + r * 1.1]], '#55524b', 3); g.fillStyle = '#d9d4c8'; g.fillRect(x - r * .55, y - r * .55, r * 1.1, r * 1.1); g.lineWidth = 2; g.strokeStyle = INK; g.strokeRect(x - r * .55, y - r * .55, r * 1.1, r * 1.1); }
    else if (k === 'giant') { const R = r * 1.5; poly(g, [[x - R, y - R], [x + R, y - R], [x + R, y + R], [x - R, y + R]], '#55524b', 3.2); poly(g, [[x - R * .5, y - R * .5], [x + R * .5, y - R * .5], [x + R * .5, y + R * .5], [x - R * .5, y + R * .5]], C.red, 2.4); }
    else if (k === 'boss') { const R = r * 1.7; poly(g, ngon(x, y, R, 8, .39), INK, 3); poly(g, ngon(x, y, R * .55, 8, .39), C.red, 2); }
    if (v) {
      const d = INV[k], max = d.hp;
      if (v.hp < max) { const w = u * .6; g.fillStyle = '#fff'; g.fillRect(x - w / 2, y - u * .46, w, 4); g.fillStyle = INK; g.fillRect(x - w / 2, y - u * .46, w * Math.max(0, v.hp / max), 4); g.lineWidth = 1; g.strokeStyle = INK; g.strokeRect(x - w / 2, y - u * .46, w, 4); }
      if (v.slow > 0) { g.fillStyle = C.teal; g.fillRect(x - r, y + r * 1.15, r * 2, 3); }
    }
  }

  /* ---------- screen ---------- */
  const CSS = `.g-lane-defense .ld-tray{flex:none;display:flex;gap:6px;overflow-x:auto;padding:6px 10px 4px;scrollbar-width:none}
.g-lane-defense .ld-tray::-webkit-scrollbar{display:none}
.g-lane-defense .ld-card{position:relative;flex:none;width:58px;height:70px;border:1.5px solid #1a1a1a;border-radius:8px;background:#fff;padding:0;overflow:hidden;font:700 12px Georgia,serif;color:#1a1a1a;cursor:pointer}
.g-lane-defense .ld-card canvas{display:block;margin:4px auto 0}
.g-lane-defense .ld-card span{position:absolute;left:0;right:0;bottom:3px;text-align:center}
.g-lane-defense .ld-card i{position:absolute;left:0;right:0;top:0;background:rgba(26,26,26,.5);pointer-events:none}
.g-lane-defense .ld-card.sel{background:#1a1a1a;color:#faf8f3}
.g-lane-defense .ld-card.no{opacity:.45}
.g-lane-defense .ld-tip{flex:none;min-height:34px;padding:0 14px;color:#6f6b63;font-size:12.5px;text-align:center}
.g-lane-defense .kit-stage{padding:6px}`;

  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit, W = COLS + LEFT;
    const how = A.ui.howTo(el, { title: 'Lane Defense', key: 'lane-defense', steps: ['Pick a card, then tap a tile. Cards cost energy and then need a moment before you can use them again.', 'Tap the glowing squares that fall or pop out of Dynamos to collect energy.', 'Invaders walk left in five lanes. A black block in each lane sweeps it clean once if one gets through.', 'Clear every wave to win. No sweeps used gives three stars.'] });
    let ls = null, k = null, cv = null, s = null, raf = 0, last = 0, acc = 0, sel = null, shovel = false, speed = ctx.opts && [1, 2, 3].includes(+ctx.opts.speed) ? +ctx.opts.speed : ctx.save.get('speed', 1), paused = false, rep = null, hover = null, unkeys = null, parts = [], cards = {}, tip = null, flashes = [], clock = 0;
    const auto = !!(ctx.opts && ctx.opts.auto);

    function menu(){
      stop(); el.textContent = '';
      ls = A.ui.levelSelect(el, { count: STAGES.length, save: ctx.save, cols: 5, title: 'Lane Defense', onPick: n => play(n) });
      how.show();
    }
    function stop(){
      cancelAnimationFrame(raf); raf = 0;
      if (rep) rep.close(); rep = null;
      if (cv) cv.destroy(); cv = null;
      if (k) k.destroy(); k = null;
      if (ls) ls.destroy(); ls = null;
      if (unkeys) unkeys(); unkeys = null;
      cards = {};
    }
    function play(n){
      stop(); el.textContent = '';
      s = create(n - 1); s.fxOn = true; parts = []; flashes = []; paused = false; acc = 0; sel = unlocked(s.stage)[1] || 'dart'; shovel = false;
      k = kit.frame(el); k.root.classList.add('g-lane-defense');
      const tray = document.createElement('div'); tray.className = 'ld-tray'; tip = document.createElement('div'); tip.className = 'ld-tip';
      k.root.insertBefore(tray, k.root.lastChild); k.root.insertBefore(tip, tray);
      cards = {};
      for (const kd of unlocked(s.stage)) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'ld-card';
        const c = document.createElement('canvas'); c.width = 80; c.height = 64; c.style.width = '40px'; c.style.height = '32px';
        const g = c.getContext('2d'); drawPlant(g, kd, 40, 32, 84, null);
        const sp = document.createElement('span'); sp.textContent = PLANTS[kd].cost; const cd = document.createElement('i');
        b.append(c, sp, cd); b.onclick = () => { shovel = false; sel = kd; ctx.sfx('tap'); upd(true); }; tray.append(b); cards[kd] = { b, cd };
      }
      cv = kit.canvas(k.stage, draw, W / (ROWS * VR));
      cv.el.addEventListener('pointerdown', tap);
      cv.el.addEventListener('pointermove', e => { const p = cv.point(e), u = cv.w / W; hover = { l: Math.floor(p.y / (u * VR)), c: Math.floor((p.x - LEFT * u) / u) }; });
      cv.el.addEventListener('pointerleave', () => { hover = null; });
      unkeys = kit.keys((key, down) => { if (!down) return; const i = +key; if (i >= 1 && i <= unlocked(s.stage).length) { sel = unlocked(s.stage)[i - 1]; shovel = false; upd(true); } else if (key === 'p') pause(); else if (key === 'x') { shovel = !shovel; upd(true); } });
      upd(true); last = performance.now(); raf = requestAnimationFrame(frame);
    }
    function pause(){ if (s.over) return; paused = !paused; upd(true); }
    function faster(){ speed = speed === 1 ? 2 : speed === 2 ? 3 : 1; ctx.save.set('speed', speed); upd(true); }
    function tap(e){
      e.preventDefault();
      if (s.over || paused) return;
      const p = cv.point(e), u = cv.w / W, rv = u * VR;
      // energy first, with a forgiving touch size
      let bi = -1, bd = u * .75;
      s.tokens.forEach((t, i) => { const d = Math.hypot(LEFT * u + t.x * u - p.x, tokY(t, u) - p.y); if (d < bd) { bd = d; bi = i; } });
      if (bi >= 0) { const t = s.tokens[bi]; flashes.push({ x: LEFT * u + t.x * u, y: tokY(t, u), t: 0 }); collect(s, bi); ctx.sfx('good'); upd(true); return; }
      const l = Math.floor(p.y / rv), c = Math.floor((p.x - LEFT * u) / u);
      if (l < 0 || l >= ROWS || c < 0 || c >= COLS) return;
      if (shovel) { if (dig(s, l, c)) ctx.sfx('pop'); else ctx.sfx('bad'); upd(true); return; }
      if (!sel) return;
      if (place(s, sel, l, c)) { ctx.sfx('place'); upd(true); }
      else { ctx.sfx('bad'); flashes.push({ x: LEFT * u + (c + .5) * u, y: (l + .5) * rv, t: 0, bad: 1 }); }
    }
    const tokY = (t, u) => (t.lane + .5) * u * VR + (t.drop ? -Math.max(0, 1 - t.age * 1.5) * u * 1.4 : -Math.sin(Math.min(1, t.age * 4) * 3.14) * u * .15);

    function draw(g, w, h){
      const u = w / W, rv = u * VR;
      g.clearRect(0, 0, w, h); g.fillStyle = '#faf8f3'; g.fillRect(0, 0, w, h);
      // lanes
      for (let l = 0; l < ROWS; l++) for (let c = 0; c < COLS; c++) { g.fillStyle = (l + c) % 2 ? '#efe9d8' : '#e7e0cc'; g.fillRect(LEFT * u + c * u, l * rv, u, rv); }
      g.strokeStyle = '#cfc7b3'; g.lineWidth = 1; g.beginPath(); for (let c = 0; c <= COLS; c++) { g.moveTo(LEFT * u + c * u, 0); g.lineTo(LEFT * u + c * u, h); } for (let l = 0; l <= ROWS; l++) { g.moveTo(LEFT * u, l * rv); g.lineTo(w, l * rv); } g.stroke();
      g.fillStyle = INK; g.fillRect(LEFT * u - 3, 0, 4, h);
      if (!s) return;
      for (let l = 0; l < ROWS; l++) { const sw = s.sweep[l]; const x = sw.on ? sw.x : (sw.used ? -2 : 0); if (!sw.used || sw.on) { g.fillStyle = INK; g.fillRect(LEFT * u * .15 + (sw.on ? sw.x * u : 0), (l + .5) * rv - u * .26, LEFT * u * .6, u * .52); } }
      if (hover && !s.over && hover.l >= 0 && hover.l < ROWS && hover.c >= 0 && hover.c < COLS) { g.strokeStyle = shovel ? C.red : INK; g.lineWidth = 2; g.strokeRect(LEFT * u + hover.c * u + 2, hover.l * rv + 2, u - 4, rv - 4); }
      // plants
      for (let l = 0; l < ROWS; l++) for (let c = 0; c < COLS; c++) { const p = s.grid[l][c]; if (!p) continue; drawPlant(g, p.k, LEFT * u + (c + .5) * u, (l + .5) * rv, u, p); if (p.hp < p.max) { const wd = u * .6; g.fillStyle = '#fff'; g.fillRect(LEFT * u + (c + .5) * u - wd / 2, (l + 1) * rv - 7, wd, 4); g.fillStyle = C.green; g.fillRect(LEFT * u + (c + .5) * u - wd / 2, (l + 1) * rv - 7, wd * Math.max(0, p.hp / p.max), 4); } }
      // invaders, back to front by lane
      for (const v of s.inv) drawInv(g, v.k, LEFT * u + v.x * u, (v.lane + .5) * rv, u, v);
      for (const b of s.bolts) { g.fillStyle = b.ice ? C.teal : INK; g.fillRect(LEFT * u + b.x * u - 6, (b.lane + .5) * rv - 2, 12, 4); }
      for (const b of s.lobs) { const t = b.t / .9, x = b.x0 + (b.tx - b.x0) * t; g.beginPath(); g.arc(LEFT * u + x * u, (b.lane + .5) * rv - Math.sin(t * 3.14) * u * 1.1, 5, 0, 7); g.fillStyle = C.purple; g.fill(); g.lineWidth = 1.6; g.strokeStyle = INK; g.stroke(); }
      // particles
      for (const q of parts) {
        const a = 1 - q.t / q.d; g.globalAlpha = Math.max(0, a);
        if (q.shape === 'ring') { g.beginPath(); g.arc(q.x, q.y, q.r * (1 - a + .2), 0, 7); g.lineWidth = 3; g.strokeStyle = q.c; g.stroke(); }
        else if (q.shape === 'line') { g.fillStyle = q.c; g.fillRect(q.x, q.y - 2, q.len * a, 4); }
        else { g.fillStyle = q.c; g.fillRect(q.x + q.vx * q.t - 3, q.y + q.vy * q.t + 120 * q.t * q.t - 3, 6, 6); }
        g.globalAlpha = 1;
      }
      // energy
      for (const t of s.tokens) {
        const x = LEFT * u + t.x * u, y = tokY(t, u), pulse = 1 + Math.sin(clock * 6 + t.x) * .06, r = u * .24 * pulse, fade = t.age > 9 ? (Math.floor(clock * 8) % 2 ? .4 : 1) : 1;
        g.globalAlpha = fade; poly(g, [[x, y - r * 1.2], [x + r * 1.2, y], [x, y + r * 1.2], [x - r * 1.2, y]], C.yellow, 2.4); g.globalAlpha = 1;
      }
      for (const f of flashes) { g.globalAlpha = 1 - f.t / .3; g.strokeStyle = f.bad ? C.red : INK; g.lineWidth = 3; g.beginPath(); g.arc(f.x, f.y, u * (.3 + f.t), 0, 7); g.stroke(); g.globalAlpha = 1; }
    }
    function addFx(u){
      const rv = u * VR;
      for (const e of s.fx) {
        const x = LEFT * u + e.x * u, y = (e.lane + .5) * rv;
        if (e.k === 'die') { for (let i = 0; i < 7; i++) { const a = i * .9 + Math.random(); parts.push({ x, y, vx: Math.cos(a) * u * 1.4, vy: Math.sin(a) * u * 1.4 - u, c: e.type === 'plant' ? C.green : '#55524b', t: 0, d: .45 }); } ctx.sfx('pop'); }
        else if (e.k === 'boom') { parts.push({ x, y, shape: 'ring', r: e.r * u, c: C.red, t: 0, d: .4 }); ctx.sfx('whoosh'); }
        else if (e.k === 'hit') parts.push({ x: LEFT * u + e.x * u, y, shape: 'ring', r: u * .22, c: e.ice ? C.teal : INK, t: 0, d: .2 });
        else if (e.k === 'beam') parts.push({ x, y, shape: 'line', len: (COLS - e.x) * u, c: INK, t: 0, d: .18 });
        else if (e.k === 'sweep') ctx.sfx('bad');
        else if (e.k === 'bite') parts.push({ x, y, shape: 'ring', r: u * .5, c: C.red, t: 0, d: .25 });
        else if (e.k === 'pip') ctx.sfx('tick');
        else if (e.k === 'place') parts.push({ x, y, shape: 'ring', r: u * .5, c: INK, t: 0, d: .22 });
      }
      s.fx.length = 0;
    }
    function upd(force){
      if (!s) return;
      const left = Math.max(0, Math.ceil(s.next - s.t));
      k.stats([['Energy', Math.floor(s.en)], ['Wave', Math.min(s.wave, s.waves) + '/' + s.waves], ['Stage', s.stage + 1]]);
      k.note(s.over ? '' : s.wave < s.waves ? (s.wave === 0 ? 'First wave in ' + left + 's' : 'Next wave in ' + left + 's') : s.inv.length + s.queue.length > 0 ? 'Final wave. ' + (s.inv.length + s.queue.length) + ' left' : '');
      for (const kd in cards) { const c = cards[kd], d = PLANTS[kd], cd = s.cd[kd] || 0; c.b.classList.toggle('sel', !shovel && sel === kd); c.b.classList.toggle('no', s.en < d.cost); c.cd.style.height = (cd > 0 ? Math.min(100, cd / d.cd * 100) : 0) + '%'; }
      if (tip) tip.textContent = shovel ? 'Tap a unit to dig it up.' : sel ? PLANTS[sel].name + ': ' + PLANTS[sel].info : '';
      if (force) k.buttons([{ label: paused ? 'Resume' : 'Pause', primary: paused, onClick: pause }, { label: speed + 'x', onClick: faster }, { label: 'Dig up', on: shovel, onClick: () => { shovel = !shovel; upd(true); } }, { label: 'Stages', onClick: menu }]);
    }
    function finish(){
      const won = s.over === 1, st = stars(s), n = s.stage + 1;
      ctx.sfx(won ? 'win' : 'lose');
      if (won && ls == null) { const all = ctx.save.get('lv.stars', {}); all[n] = Math.max(all[n] || 0, st); ctx.save.set('lv.stars', all); if (n >= ctx.save.get('lv.unlocked', 1)) ctx.save.set('lv.unlocked', Math.min(STAGES.length, n + 1)); ctx.save.set('lv.cur', Math.min(STAGES.length, n + 1)); const tot = Object.values(all).reduce((a, b) => a + b, 0); if (ctx.best && tot > (ctx.best.get() || 0)) ctx.best.set(tot); }
      const buttons = [{ label: 'Retry', primary: !won, onClick: () => play(n) }, { label: 'Stages', onClick: menu }];
      if (won && n < STAGES.length) buttons.unshift({ label: 'Next stage', primary: true, onClick: () => play(n + 1) });
      const nu = won && n < STAGES.length ? unlocked(n).filter(x => unlocked(n - 1).indexOf(x) < 0) : [];
      rep = A.ui.report(el, { title: won ? STAGES[s.stage].name + ' cleared' : 'The lane fell', sub: won ? st + (st === 1 ? ' star' : ' stars') + (nu.length ? '. New unit: ' + PLANTS[nu[0]].name : '') : 'Wave ' + Math.min(s.wave, s.waves) + ' of ' + s.waves, stats: [['Invaders stopped', s.kills], ['Units placed', s.built], ['Lanes swept', s.swept]], buttons });
    }
    function frame(now){
      raf = requestAnimationFrame(frame);
      const dt = Math.min(.1, (now - last) / 1000); last = now;
      if (document.querySelector('.howto') && el.contains(document.querySelector('.howto'))) return;
      const u = cv.w / W;
      if (!paused && !s.over) {
        acc += dt * speed; let n = 0;
        while (acc >= DT && n++ < 12) { step(s, DT); acc -= DT; clock += DT; }
        if (auto) for (let i = s.tokens.length - 1; i >= 0; i--) if (s.tokens[i].age > 1) { collect(s, i); }
        addFx(u);
        if (s.over) { upd(true); finish(); }
      }
      for (const q of parts) q.t += dt; parts = parts.filter(q => q.t < q.d);
      for (const f of flashes) f.t += dt; flashes = flashes.filter(f => f.t < .3);
      upd(false); cv.redraw();
    }
    menu();
    return { destroy(){ stop(); how.close(); el.textContent = ''; } };
  }

  function cover(){
    const lane = y => `<rect x="0" y="${y}" width="512" height="102" fill="${(y / 102) % 2 ? '#efe9d8' : '#e7e0cc'}"/>`;
    let r = ''; for (let i = 0; i < 5; i++) r += lane(i * 102 + 1);
    r += '<rect x="0" y="0" width="512" height="512" fill="none"/><path d="M0 102H512M0 204H512M0 306H512M0 408H512" stroke="#cfc7b3" stroke-width="3"/>';
    const tri = (x, y, c) => `<path d="M${x - 30} ${y - 34}L${x + 38} ${y}L${x - 30} ${y + 34}z" fill="${c}" stroke="#1a1a1a" stroke-width="7" stroke-linejoin="round"/>`;
    r += tri(70, 153, '#3b6ea8') + tri(70, 357, '#3b6ea8') + tri(150, 255, '#4d8a5c');
    r += '<circle cx="70" cy="51" r="34" fill="#e3b23c" stroke="#1a1a1a" stroke-width="7"/><path d="M70 28l22 23-22 23-22-23z" fill="#fff" stroke="#1a1a1a" stroke-width="5"/>';
    r += '<rect x="130" y="418" width="64" height="64" fill="#a59f92" stroke="#1a1a1a" stroke-width="7"/>';
    r += '<rect x="130" y="130" width="14" height="14" fill="#1a1a1a"/><rect x="170" y="150" width="30" height="8" fill="#1a1a1a"/><rect x="240" y="352" width="34" height="8" fill="#1a1a1a"/><rect x="270" y="252" width="34" height="8" fill="#1a1a1a"/>';
    r += '<rect x="330" y="125" width="60" height="60" fill="#8e897d" stroke="#1a1a1a" stroke-width="7"/><path d="M420 330l-38 62h76z" fill="#d67d2c" stroke="#1a1a1a" stroke-width="7"/><rect x="380" y="226" width="64" height="64" fill="#8e897d" stroke="#1a1a1a" stroke-width="7"/><path d="M382 238l-40 17 40 17z" fill="#c4503e" stroke="#1a1a1a" stroke-width="6"/><rect x="400" y="418" width="70" height="70" fill="#55524b" stroke="#1a1a1a" stroke-width="8"/>';
    r += '<rect x="0" y="0" width="14" height="512" fill="#1a1a1a"/>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade) { if (window.Arcade.css) window.Arcade.css(CSS); if (window.Arcade.kit && window.Arcade.kit.paper) window.Arcade.kit.paper.add('lane-defense'); }
  Arcade.register({
    id: 'lane-defense', title: 'Lane Defense', tagline: 'Shapes vs invaders in five lanes.', cat: 'arcade',
    how: 'Spend energy on shapes that shoot, block and blast. Invaders walk down five lanes toward your edge. Ten stages, and each one unlocks a new unit.',
    colors: ['#4d8a5c', '#1a1a1a'], kind: 'solo', modes: [],
    options: [{ id: 'auto', label: 'Auto-collect energy', hint: 'Skip tapping the yellow diamonds', type: 'toggle', default: false },
      { id: 'speed', label: 'Game speed', hint: 'You can still change it during a stage.', type: 'select', choices: [{ v: 1, label: '1x' }, { v: 2, label: '2x' }, { v: 3, label: '3x' }], default: 1 }],
    cover, mount,
    sim: { ROWS, COLS, DT, PLANTS, KINDS, INV, STAGES, unlocked, create, place, dig, collect, step, stars, planWave }
  });
})();
