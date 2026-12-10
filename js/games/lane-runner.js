/* Lane Runner: an endless three-lane run. Swap lanes, jump low bars, slide under high ones. Blocks and trains must be dodged. */
(function(){
  'use strict';
  const LW = 360, LH = 640, HORIZON = 168, PY = 520, KD = .066, LANEW = 98, SHIFT = 7, JUMP = 28, SLIDE = 30, JH = 1.55, BUF = 9;
  const INK = '#1a1a1a', PAPER = '#faf8f3';
  const T_BLOCK = 3, T_LOW = 1, T_HIGH = 2, T_TRAIN = 4, MAG_T = 8 * 60, X2_T = 10 * 60, VMAX = 16, VMIN = 6.5;
  function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* ---------- rules ---------- */
  const speedAt = dist => Math.min(VMAX, VMIN + (VMAX - VMIN) * (1 - Math.exp(-dist / 1100)));
  const diffAt = dist => Math.min(1, dist / 2600);
  const gapTime = dist => 1.05 - .43 * diffAt(dist);             // seconds between two rows, never below 0.62
  const blocks = t => t === T_BLOCK || t === T_TRAIN;
  const expand = (mask, m) => { let o = 0; for (let l = 0; l < 3; l++) if (mask & (1 << l)) for (let k = Math.max(0, l - m); k <= Math.min(2, l + m); k++) o |= 1 << k; return o; };
  const freeMask = types => { let m = 0; types.forEach((t, l) => { if (!blocks(t)) m |= 1 << l; }); return m; };

  function create(seed){
    const s = { seed: seed | 0, r: rng((seed | 0) * 2654435 + 17), tick: 0, dist: 0, v: VMIN, started: false, over: false, score: 0, coins: 0,
      lane: 1, lx: 1, from: 1, to: 1, mt: SHIFT, jt: 0, st: 0, buf: null, bufT: 0, shield: false, mag: 0, x2: 0, inv: 0,
      rows: [], items: [], genD: 22, reach: 7, nextPow: 14, rowN: 0, top: VMIN, ev: [], speedLog: [], lastKind: '' };
    gen(s);
    return s;
  }
  function addRow(s, types, len, gapT){
    const d = s.genD, free = freeMask(types);
    s.rows.push({ d, len, types, gapT, reach: 0, free });
    return s.rows[s.rows.length - 1];
  }
  function kindFor(s, D){
    const w = [['single', 5], ['double', 1.5 + 3 * D], ['alljump', .8 + .6 * D], ['allslide', .8 + .6 * D], ['mixed', .6 + 4 * D], ['train', 1 + 1.8 * D], ['breather', 2.6 - 1.8 * D]];
    let r = s.r() * w.reduce((a, q) => a + q[1], 0);
    for (const [n, x] of w) { if (r < x) return n; r -= x; }
    return 'single';
  }
  // new rows are always built so that at least one lane stays passable from every lane the player can still be in
  function gen(s){
    while (s.genD < s.dist + 80) {
      const D = diffAt(s.genD), rand = s.r, gapT = gapTime(s.genD), v = speedAt(s.genD), m = gapT >= .8 ? 2 : 1;
      let kind = kindFor(s, D), types = [0, 0, 0], len = .8;
      const reach = expand(s.reach, m), open = [0, 1, 2].filter(l => reach & (1 << l));
      const lanePick = () => Math.floor(rand() * 3);
      if (kind === 'single') { types[lanePick()] = [T_BLOCK, T_LOW, T_HIGH][Math.floor(rand() * 3)]; }
      else if (kind === 'double') { const keep = open[Math.floor(rand() * open.length)]; for (let l = 0; l < 3; l++) if (l !== keep) types[l] = rand() < .6 ? T_BLOCK : (rand() < .5 ? T_LOW : T_HIGH); if (!types.some(blocks)) types[(keep + 1) % 3] = T_BLOCK; }
      else if (kind === 'alljump') types = [T_LOW, T_LOW, T_LOW];
      else if (kind === 'allslide') types = [T_HIGH, T_HIGH, T_HIGH];
      else if (kind === 'mixed') { const keep = open[Math.floor(rand() * open.length)]; types = [0, 1, 2].map(l => l === keep ? 0 : [T_LOW, T_HIGH, T_BLOCK][Math.floor(rand() * 3)]); const o = [0, 1, 2].filter(l => l !== keep); types[o[0]] = T_LOW; types[o[1]] = T_HIGH; if (rand() < .5) types[o[Math.floor(rand() * 2)]] = T_BLOCK; if (rand() < .5) { types[keep] = rand() < .5 ? T_LOW : T_HIGH; } }
      else if (kind === 'train') { const l = lanePick(); types[l] = T_TRAIN; len = 5 + Math.floor(rand() * 5); }
      // passable lanes must overlap what the player can still reach; otherwise soften the row to a single obstacle
      if (!(freeMask(types) & reach)) { types = [0, 0, 0]; types[lanePick()] = T_LOW; len = .8; kind = 'single'; }
      const row = addRow(s, types, len, gapT);
      row.kind = kind; row.reach = freeMask(types) & reach; s.reach = row.reach || 7;
      s.rowN++;
      // coins run down a passable lane: along the ground, or in an arc over a low bar
      const lane = [0, 1, 2].filter(l => row.reach & (1 << l))[Math.floor(rand() * Math.max(1, [0, 1, 2].filter(l => row.reach & (1 << l)).length))];
      if (kind !== 'breather') { if (types[lane] === T_LOW) for (let i = 0; i < 3; i++) s.items.push({ d: s.genD - 1.2 + i * 1.1, lane, kind: 'coin', y: 1 + (i === 1 ? .35 : 0), got: false }); else if (types[lane] === 0 && rand() < .55) for (let i = 0; i < 4; i++) s.items.push({ d: s.genD - 3.6 + i * 1.4, lane, kind: 'coin', y: 0, got: false }); }
      const after = s.genD + len + v * gapT;
      if (kind === 'breather') for (let i = 0; i < 6; i++) s.items.push({ d: s.genD + i * 1.6, lane, kind: 'coin', y: 0, got: false });
      if (--s.nextPow <= 0) {
        s.nextPow = 12 + Math.floor(rand() * 14);
        const k = ['shield', 'magnet', 'x2', 'shield'][Math.floor(rand() * 4)], pl = [0, 1, 2].filter(l => !blocks(types[l]) && types[l] === 0);
        if (pl.length) s.items.push({ d: s.genD + len / 2, lane: pl[Math.floor(rand() * pl.length)], kind: k, y: 0, got: false });
      }
      s.genD = after;
    }
  }
  // commands: 'left' 'right' 'jump' 'slide'. Jump and slide wait up to BUF ticks for the right moment.
  function act(s, a){
    if (s.over) return;
    s.started = true;
    if (a === 'left' || a === 'right') {
      const t = Math.max(0, Math.min(2, s.to + (a === 'left' ? -1 : 1)));
      if (t === s.to) { s.ev.push({ t: 'bump', side: a }); return; }
      s.from = s.lx; s.to = t; s.lane = t; s.mt = 0; s.ev.push({ t: 'lane' });
    } else { s.buf = a; s.bufT = BUF; }
  }
  function height(s){ if (!s.jt) return 0; const u = s.jt / JUMP; return 4 * JH * u * (1 - u); }
  const sliding = s => s.st > 0;
  function step(s){
    if (s.over) return;
    s.ev.length = 0;
    if (!s.started) { s.tick++; return; }
    s.tick++;
    // buffered jump or slide
    if (s.buf) {
      if (s.buf === 'jump' && !s.jt && !s.st) { s.jt = 1; s.buf = null; s.ev.push({ t: 'jump' }); }
      else if (s.buf === 'slide' && !s.st) { s.jt = 0; s.st = SLIDE; s.buf = null; s.ev.push({ t: 'slide' }); }
      else if (--s.bufT <= 0) s.buf = null;
    }
    if (s.mt < SHIFT) { s.mt++; const p = s.mt / SHIFT, e = p * p * (3 - 2 * p); s.lx = s.from + (s.to - s.from) * e; } else s.lx = s.to;
    if (s.jt) { s.jt++; if (s.jt >= JUMP) { s.jt = 0; s.ev.push({ t: 'land' }); } }
    if (s.st) s.st--;
    if (s.inv) s.inv--;
    if (s.mag) s.mag--; if (s.x2) s.x2--;
    const v = speedAt(s.dist), mult = s.x2 ? 2 : 1;
    s.v = v; s.top = Math.max(s.top, v);
    s.dist += v / 60; s.score += v / 60 * mult;
    if (s.tick % 60 === 0) s.speedLog.push(Math.round(v * 10) / 10);
    gen(s);
    const h = height(s), sl = sliding(s);
    for (const row of s.rows) {
      const d = row.d - s.dist;
      if (d > .3 || d + row.len < -.3 || row.broken) continue;
      for (let l = 0; l < 3; l++) {
        const t = row.types[l];
        if (!t || Math.abs(s.lx - l) >= .66) continue;
        let hit = false;
        if (blocks(t)) hit = true; else if (t === T_LOW) hit = h < .5; else if (t === T_HIGH) hit = !sl;
        if (!hit) continue;
        if (s.inv) continue;
        if (s.shield) { s.shield = false; s.inv = 40; row.types[l] = 0; s.ev.push({ t: 'shield' }); continue; }
        s.over = true; s.ev.push({ t: 'crash', kind: t }); return;
      }
    }
    for (const it of s.items) {
      if (it.got) continue;
      const d = it.d - s.dist;
      if (d < -3) continue;
      if (d > 3) continue;
      const reach = s.mag && it.kind === 'coin' ? d < 1.4 && d > -1.4 : Math.abs(d) < .6 && Math.abs(s.lx - it.lane) < .6 && (it.kind !== 'coin' || (it.y ? h > .3 : h < .75));
      if (!reach) continue;
      it.got = true;
      if (it.kind === 'coin') { s.coins++; s.score += 5 * mult; s.ev.push({ t: 'coin' }); }
      else if (it.kind === 'shield') { s.shield = true; s.ev.push({ t: 'power', kind: 'shield' }); }
      else if (it.kind === 'magnet') { s.mag = MAG_T; s.ev.push({ t: 'power', kind: 'magnet' }); }
      else { s.x2 = X2_T; s.ev.push({ t: 'power', kind: 'x2' }); }
    }
    // forget what is behind us
    while (s.rows.length && s.rows[0].d + s.rows[0].len < s.dist - 6) s.rows.shift();
    while (s.items.length && s.items[0].d < s.dist - 6) s.items.shift();
  }

  /* ---------- drawing: flat perspective road, boxes in three tones ---------- */
  const kf = d => 1 / (1 + Math.max(-4, d) * KD);
  const Y = d => HORIZON + (PY - HORIZON) * kf(d);
  const X = (lane, d) => LW / 2 + (lane - 1) * LANEW * kf(d);
  function tone(hex, k){ const n = parseInt(hex.slice(1), 16), f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k); return 'rgb(' + f(n >> 16) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')'; }
  function box(g, lane, d, len, y0, y1, wid, col){
    const k0 = kf(d), k1 = kf(d + len), cx0 = X(lane, d), cx1 = X(lane, d + len), w0 = wid * k0 / 2, w1 = wid * k1 / 2;
    const base0 = Y(d), base1 = Y(d + len), top0 = base0 - y1 * 78 * k0, bot0 = base0 - y0 * 78 * k0, top1 = base1 - y1 * 78 * k1;
    g.lineJoin = 'round'; g.lineWidth = Math.max(1, 2 * k0); g.strokeStyle = INK;
    if (len > .01) { g.fillStyle = tone(col, .2); g.beginPath(); g.moveTo(cx0 - w0, top0); g.lineTo(cx0 + w0, top0); g.lineTo(cx1 + w1, top1); g.lineTo(cx1 - w1, top1); g.closePath(); g.fill(); g.stroke(); }
    g.fillStyle = col; g.fillRect(cx0 - w0, top0, w0 * 2, bot0 - top0); g.strokeRect(cx0 - w0, top0, w0 * 2, bot0 - top0);
    return [cx0, top0, w0, bot0];
  }
  function obstacle(g, row, l, dist){
    const t = row.types[l], d = row.d - dist; if (!t || d > 75) return;
    g.globalAlpha = d > 58 ? Math.max(0, (75 - d) / 17) : 1;
    if (t === T_BLOCK) { const [cx, top, w, bot] = box(g, l, d, row.len, 0, .95, .86, '#c4503e'); g.strokeStyle = INK; g.beginPath(); g.moveTo(cx - w, top); g.lineTo(cx + w, bot); g.moveTo(cx + w, top); g.lineTo(cx - w, bot); g.lineWidth = Math.max(1, 1.5 * kf(d)); g.stroke(); }
    else if (t === T_TRAIN) { const [cx, top, w, bot] = box(g, l, d, row.len, 0, 1.25, .9, '#3b6ea8'); g.fillStyle = PAPER; g.fillRect(cx - w * .7, top + (bot - top) * .22, w * 1.4, (bot - top) * .26); g.strokeRect(cx - w * .7, top + (bot - top) * .22, w * 1.4, (bot - top) * .26); }
    else if (t === T_LOW) { const [cx, top, w, bot] = box(g, l, d, .5, 0, .5, .9, '#d67d2c'); g.fillStyle = INK; for (let i = 0; i < 3; i++) g.fillRect(cx - w + w * (.3 + i * .7) * .9, top + 1, w * .22, (bot - top) - 2); }
    else { const k = kf(d), cx = X(l, d), w = .84 * LANEW * k / 2, b = Y(d); g.fillStyle = INK; g.fillRect(cx - w, b - 78 * k * 1.55, 4 * k + 1, 78 * k * 1.55); g.fillRect(cx + w - 4 * k - 1, b - 78 * k * 1.55, 4 * k + 1, 78 * k * 1.55); g.fillStyle = '#76589e'; g.strokeStyle = INK; g.lineWidth = Math.max(1, 2 * k); g.fillRect(cx - w, b - 78 * k * 1.55, w * 2, 78 * k * .85); g.strokeRect(cx - w, b - 78 * k * 1.55, w * 2, 78 * k * .85); }
    g.globalAlpha = 1;
  }
  function item(g, it, dist, lx){
    const d = it.d - dist; if (d > 70 || d < -2) return;
    const k = kf(d), cx = X(it.lane, d), cy = Y(d) - (it.y * 52 + 14) * k;
    g.globalAlpha = d > 55 ? Math.max(0, (70 - d) / 15) : 1; g.lineWidth = Math.max(1, 2 * k); g.strokeStyle = INK;
    if (it.kind === 'coin') { g.fillStyle = '#e3b23c'; g.beginPath(); g.arc(cx, cy, 11 * k, 0, 6.2832); g.fill(); g.stroke(); g.beginPath(); g.arc(cx, cy, 5 * k, 0, 6.2832); g.stroke(); }
    else {
      const R = 17 * k; g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy - 6 * k, R, 0, 6.2832); g.fill(); g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK;
      if (it.kind === 'shield') { g.strokeStyle = '#2f8c88'; g.lineWidth = 4 * k; g.beginPath(); g.arc(cx, cy - 6 * k, R * .55, 0, 6.2832); g.stroke(); }
      else if (it.kind === 'magnet') { g.lineWidth = 5 * k; g.strokeStyle = '#c4503e'; g.beginPath(); g.arc(cx, cy - 4 * k, R * .5, 3.14, 6.28); g.stroke(); g.beginPath(); g.moveTo(cx - R * .5, cy - 4 * k); g.lineTo(cx - R * .5, cy + 4 * k); g.moveTo(cx + R * .5, cy - 4 * k); g.lineTo(cx + R * .5, cy + 4 * k); g.stroke(); }
      else { g.font = '700 ' + Math.round(17 * k) + 'px Georgia, serif'; g.fillText('2x', cx, cy - 6 * k); }
    }
    g.globalAlpha = 1;
  }

  const CSS = `.g-lane-runner{touch-action:none}
.g-lane-runner .kit-stage{padding:0}`;

  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit;
    const k = kit.frame(el); k.root.classList.add('g-lane-runner');
    const O = ctx.opts || {};
    if (O.sound === false) ctx = Object.assign({}, ctx, { sfx(){} });
    const mk = () => { const x = create((Date.now() & 0xffff) + 1); if (O.shield === true) x.shield = true; return x; };
    let s = mk(), raf = 0, last = performance.now(), acc = 0, rep = null, best = ctx.best.get() || 0, pop = [], shake = 0, bits = [], how = null;
    const hud = () => k.stats([['Score', Math.floor(s.score)], ['Best', Math.max(best, Math.floor(s.score))], ['Coins', s.coins]]);
    function restart(){ if (rep) { rep.close(); rep = null; } s = mk(); pop = []; bits = []; shake = 0; hud(); k.note('Swipe or use arrows. Up jumps, down slides.'); }
    function finish(){
      const sc = Math.floor(s.score), isBest = sc > best;
      if (isBest) { best = sc; ctx.best.set(sc); }
      ctx.sfx('lose'); shake = 14;
      rep = A.ui.report(el, { title: isBest ? 'New best: ' + sc : sc + ' points', series: s.speedLog.length > 4 ? [{ name: 'Speed', color: '#3b6ea8', data: s.speedLog }] : [], xLabel: 'Second', yLabel: 'Speed (units a second)', stats: [['Best', best], ['Distance', Math.floor(s.dist) + ' m'], ['Coins', s.coins], ['Top speed', Math.round(s.top * 10) / 10]], buttons: [{ label: 'Run again', primary: true, onClick: restart }] });
      hud();
    }
    const SND = { lane: 'tick', jump: 'whoosh', slide: 'whoosh', land: 'tap', coin: 'pop', power: 'good', shield: 'place', bump: 'tap' };
    function doAct(a){ if (s.over) { return; } act(s, a); }
    function drain(){
      for (const e of s.ev) {
        if (e.t === 'crash') { finish(); break; }
        if (e.t === 'coin') { if (s.coins % 2) ctx.sfx('pop'); if (pop.length < 6) pop.push({ text: '+' + (s.x2 ? 10 : 5), t: 0 }); }
        else if (SND[e.t] && e.t !== 'land') ctx.sfx(SND[e.t]);
        if (e.t === 'shield') { shake = 8; pop.push({ text: 'Shield broke', t: 0 }); }
        if (e.t === 'power') pop.push({ text: e.kind === 'x2' ? 'Double points' : e.kind === 'shield' ? 'Shield' : 'Magnet', t: 0 });
      }
    }
    const cv = kit.canvas(k.stage, (g, w, h) => {
      const S = w / LW; g.save(); g.scale(S, S);
      g.fillStyle = PAPER; g.fillRect(0, 0, LW, LH);
      const al = s.started && !s.over ? acc * 60 : 0, dist = s.dist + s.v / 60 * al;
      const sx = shake && O.shake !== false ? Math.sin(shake * 2.7) * shake * .5 : 0; g.translate(sx, 0);
      // sky band and road
      g.fillStyle = '#efe9db'; g.fillRect(0, 0, LW, HORIZON);
      g.fillStyle = '#e4dfd2'; g.strokeStyle = INK; g.lineWidth = 2;
      for (const [bx, bw, bh] of [[8, 34, 46], [46, 26, 70], [78, 40, 38], [122, 22, 58], [220, 30, 66], [254, 44, 40], [302, 26, 54], [330, 24, 74]]) { g.fillRect(bx, HORIZON - bh, bw, bh); g.strokeRect(bx, HORIZON - bh, bw, bh); }
      g.beginPath(); g.moveTo(0, HORIZON); g.lineTo(LW, HORIZON); g.stroke();
      const rl = X(-.5, 0), rr = X(2.5, 0), tl = X(-.5, 1e9), tr = X(2.5, 1e9);
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(X(-.5, 120), HORIZON); g.lineTo(X(2.5, 120), HORIZON); g.lineTo(X(2.5, -4), Y(-4)); g.lineTo(X(-.5, -4), Y(-4)); g.closePath(); g.fill();
      // side posts and dashes slide past at the speed of the run
      g.fillStyle = INK;
      for (let i = 0; i < 16; i++) { const d = ((i * 6 - dist % 6) + 6) % 96 - 4; if (d < 0 || d > 90) continue; const q = kf(d), y = Y(d); for (const sd of [-1.05, 3.05]) { const x = X(sd, d); g.fillRect(x - 3 * q, y - 34 * q, 6 * q, 34 * q); } }
      g.strokeStyle = '#bdb6a5'; g.lineWidth = 1.5;
      for (let l = -.5; l <= 2.5; l += 1) { g.beginPath(); g.moveTo(X(l, 100), Y(100)); g.lineTo(X(l, -4), Y(-4)); g.strokeStyle = l === -.5 || l === 2.5 ? INK : '#d9d4c8'; g.lineWidth = l === -.5 || l === 2.5 ? 2.5 : 1.5; g.stroke(); }
      g.strokeStyle = '#cfc9ba';
      for (let i = 0; i < 24; i++) { const d = ((i * 4 - dist % 4) + 4) % 96 - 2; if (d < 0) continue; for (const l of [.5, 1.5]) { const q = kf(d), q2 = kf(d + 1.4); g.lineWidth = 3 * q; g.beginPath(); g.moveTo(X(l, d), Y(d)); g.lineTo(X(l, d + 1.4), Y(d + 1.4)); g.stroke(); } }
      // everything ahead, far to near (rows are ordered by distance)
      const items = s.items, rows = s.rows;
      const todo = [];
      for (const row of rows) { const d = row.d - dist; if (d + row.len > -4 && d < 78) todo.push([row.d + row.len, 0, row]); }
      for (const it of items) { if (!it.got && it.d - dist > -2 && it.d - dist < 72) todo.push([it.d, 1, it]); }
      todo.sort((a, b) => b[0] - a[0]);
      const px = X(s.lx, 0), jh = height(s) + (s.jt ? 0 : 0), sl = sliding(s);
      for (const [, kind, o] of todo) {
        if (kind === 1) { const reach = s.mag && o.kind === 'coin' && o.d - dist < 6; if (reach) { const f = Math.max(0, 1 - (o.d - dist) / 6); const keep = o.lane; o.lane = keep + (s.lx - keep) * f * f; item(g, o, dist); o.lane = keep; } else item(g, o, dist); }
        else for (let l = 0; l < 3; l++) obstacle(g, o, l, dist);
      }
      // the runner: a flat ink square with a paper window, shadow stays on the road
      const lxd = s.mt < SHIFT ? s.from + (s.to - s.from) * (() => { const p = Math.min(1, (s.mt + al) / SHIFT); return p * p * (3 - 2 * p); })() : s.lx;
      const cx = X(lxd, 0), base = PY;
      const hh = s.jt ? 4 * JH * ((s.jt + al) / JUMP) * (1 - (s.jt + al) / JUMP) : 0;
      g.fillStyle = 'rgba(26,26,26,.2)'; g.beginPath(); g.ellipse(cx, base + 2, 26 - hh * 6, 7, 0, 0, 6.2832); g.fill();
      const bw = sl ? 54 : 44, bh = sl ? 24 : 44, by = base - hh * 78 - bh;
      if (!(s.inv > 0 && Math.floor(s.inv / 4) % 2)) {
        g.fillStyle = INK; g.fillRect(cx - bw / 2, by, bw, bh);
        g.fillStyle = PAPER; g.fillRect(cx - bw / 2 + 8, by + (sl ? 6 : 10), bw - 16, sl ? 8 : 14);
        if (s.shield) { g.strokeStyle = '#2f8c88'; g.lineWidth = 3.5; g.beginPath(); g.arc(cx, by + bh / 2, 36, 0, 6.2832); g.stroke(); }
      }
      // pickups timers
      g.textAlign = 'center'; g.textBaseline = 'middle';
      let ty = 20;
      for (const [on, name, frac, col] of [[s.mag, 'Magnet', s.mag / MAG_T, '#c4503e'], [s.x2, 'x2', s.x2 / X2_T, '#d67d2c'], [s.shield, 'Shield', 1, '#2f8c88']]) {
        if (!on) continue; g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 1.5; g.fillRect(10, ty - 9, 74, 18); g.strokeRect(10, ty - 9, 74, 18);
        g.fillStyle = col; g.fillRect(11, ty + 5, 72 * frac, 3); g.fillStyle = INK; g.font = '600 11px system-ui, sans-serif'; g.fillText(name, 47, ty - 2); ty += 24;
      }
      for (const p of pop) { g.globalAlpha = Math.max(0, 1 - p.t / .8); g.fillStyle = INK; g.font = '700 18px Georgia, serif'; g.fillText(p.text, LW / 2, 330 - p.t * 40); g.globalAlpha = 1; }
      if (!s.started) { g.fillStyle = INK; g.font = '700 26px Georgia, serif'; g.fillText('Lane Runner', LW / 2, 40); g.fillStyle = '#6f6b63'; g.font = '13px system-ui, sans-serif'; g.fillText('Swipe or tap the sides to change lane', LW / 2, 62); g.fillText('Swipe up to jump, down to slide', LW / 2, 80); }
      g.restore();
    }, LW / LH);
    let ptr = null;
    const ctrl = ctx.opts && (ctx.opts.control === 'tap' || ctx.opts.control === 'swipe') ? ctx.opts.control : 'both';
    const pace = ctx.opts && ctx.opts.pace === 'slow' ? .85 : ctx.opts && ctx.opts.pace === 'fast' ? 1.15 : 1;
    cv.el.addEventListener('pointerdown', e => { e.preventDefault(); cv.el.setPointerCapture(e.pointerId); const p = cv.point(e); ptr = { x: p.x, y: p.y, w: cv.w, done: false }; });
    cv.el.addEventListener('pointermove', e => {
      if (!ptr || ptr.done || ctrl === 'tap') return; const p = cv.point(e), dx = p.x - ptr.x, dy = p.y - ptr.y, T = cv.w * .07;
      if (Math.abs(dx) > T && Math.abs(dx) > Math.abs(dy)) { doAct(dx < 0 ? 'left' : 'right'); ptr.done = true; }
      else if (Math.abs(dy) > T) { doAct(dy < 0 ? 'jump' : 'slide'); ptr.done = true; }
    });
    const up = e => { if (ptr && !ptr.done && e.type === 'pointerup' && ctrl !== 'swipe') doAct(ptr.x < ptr.w / 2 ? 'left' : 'right'); ptr = null; };
    cv.el.addEventListener('pointerup', up); cv.el.addEventListener('pointercancel', up);
    const unkeys = kit.keys((key, down) => {
      if (!down) return;
      if (s.over) { if (key === 'Enter' || key === ' ') restart(); return; }
      if (key === 'ArrowLeft' || key === 'a') doAct('left'); else if (key === 'ArrowRight' || key === 'd') doAct('right');
      else if (key === 'ArrowUp' || key === 'w' || key === ' ') doAct('jump'); else if (key === 'ArrowDown' || key === 's') doAct('slide');
    });
    function frame(now){
      raf = requestAnimationFrame(frame);
      acc += Math.min(.1, (now - last) / 1000) * pace; last = now;
      while (acc >= 1 / 60) {
        acc -= 1 / 60;
        const was = s.over; step(s); drain();
        for (const p of pop) p.t += 1 / 60; pop = pop.filter(p => p.t < .8);
        if (shake > 0) shake--;
        if (s.tick % 6 === 0 && !s.over) hud();
        if (s.over && !was) break;
      }
      cv.redraw();
    }
    hud(); k.note('Swipe or use arrows. Up jumps, down slides.');
    how = A.ui.howTo(el, { title: 'Lane Runner', key: 'lane-runner', steps: ['Swipe left or right, or tap the left or right side, to change lane. Arrow keys work too.', 'Orange bars are low: swipe up to jump. Purple bars are high: swipe down to slide under. Red blocks and blue trains always hit you, so change lane.', 'Grab coins. Shield takes one hit, magnet pulls coins from every lane, and x2 doubles your points.'] });
    raf = requestAnimationFrame(frame);
    return { destroy(){ cancelAnimationFrame(raf); unkeys(); if (rep) rep.close(); if (how) how.close(); cv.destroy(); k.destroy(); } };
  }

  function cover(){
    let r = '<rect width="512" height="512" fill="#faf8f3"/><rect width="512" height="150" fill="#efe9db"/><line x1="0" y1="150" x2="512" y2="150" stroke="#1a1a1a" stroke-width="5"/>';
    r += '<path d="M200 150 L312 150 L560 512 L-48 512Z" fill="#fff" stroke="#1a1a1a" stroke-width="6"/>';
    r += '<path d="M237 150 L168 512 M275 150 L344 512" stroke="#d9d4c8" stroke-width="5" fill="none"/>';
    r += '<rect x="86" y="268" width="96" height="88" fill="#c4503e" stroke="#1a1a1a" stroke-width="6"/><path d="M86 268 L182 356 M182 268 L86 356" stroke="#1a1a1a" stroke-width="5"/>';
    r += '<rect x="222" y="206" width="52" height="38" fill="#3b6ea8" stroke="#1a1a1a" stroke-width="5"/>';
    r += '<rect x="346" y="318" width="100" height="34" fill="#d67d2c" stroke="#1a1a1a" stroke-width="6"/>';
    r += '<circle cx="256" cy="320" r="14" fill="#e3b23c" stroke="#1a1a1a" stroke-width="5"/><circle cx="256" cy="372" r="18" fill="#e3b23c" stroke="#1a1a1a" stroke-width="5"/>';
    r += '<rect x="226" y="410" width="84" height="84" fill="#1a1a1a"/><rect x="242" y="428" width="52" height="34" fill="#faf8f3"/>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade) { if (window.Arcade.css) window.Arcade.css(CSS); if (window.Arcade.kit) window.Arcade.kit.paper.add('lane-runner'); }
  Arcade.register({
    id: 'lane-runner', title: 'Lane Runner', tagline: 'Swap lanes. Jump. Slide.', cat: 'arcade',
    how: 'Swipe left and right to change lane, up to jump low bars, down to slide under high bars. Red blocks and blue trains must be dodged. Coins add points, a shield takes one hit, a magnet pulls in coins, and x2 doubles your score. The run keeps getting faster.',
    colors: ['#c4503e', '#3b6ea8'], kind: 'solo', modes: [],
    options: [
      { id: 'pace', label: 'Speed', hint: 'How fast the run goes.', type: 'select', choices: [{ v: 'slow', label: 'Relaxed' }, { v: 'normal', label: 'Normal' }, { v: 'fast', label: 'Fast' }], default: 'normal' },
      { id: 'shield', label: 'Start with a shield', hint: 'Your first hit is free. Good for learning the lanes.', type: 'toggle', default: false },
      { id: 'shake', label: 'Screen shake', hint: 'A small shake when you crash or lose the shield.', type: 'toggle', default: true },
      { id: 'sound', label: 'Sound effects', hint: 'Turn the sounds off or on.', type: 'toggle', default: true },
      { id: 'control', label: 'Controls', hint: 'Swipe and tap together, or only one of them.', type: 'select', choices: [{ v: 'both', label: 'Both' }, { v: 'swipe', label: 'Swipe only' }, { v: 'tap', label: 'Tap only' }], default: 'both' }],
    cover, mount,
    sim: { LW, LH, SHIFT, JUMP, SLIDE, JH, BUF, MAG_T, X2_T, VMAX, VMIN, T_BLOCK, T_LOW, T_HIGH, T_TRAIN, create, step, act, height, speedAt, diffAt, gapTime, expand, freeMask, blocks }
  });
})();
