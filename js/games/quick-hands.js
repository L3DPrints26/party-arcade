/* Quick Hands: twelve tiny games of three to five seconds, chained with rising speed. Three misses and the run is over.
   Every game is pure logic (G.sim): the same bot that plays it in the tests is the proof it can be won at top speed. */
(function(){
  'use strict';
  const VW = 360, VH = 640, DT = 1 / 60;
  const BX = 20, BY = 150, BW = 320, BH = 380;                 // the box a microgame lives in (local coords 0..BW, 0..BH)
  const PAL = ['#c4503e', '#d67d2c', '#e3b23c', '#4d8a5c', '#2f8c88', '#3b6ea8', '#76589e'];
  const INK = '#1a1a1a', PAPER = '#faf8f3', MUTE = '#6f6b63';
  function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const ri = (r, a, b) => a + Math.floor(r() * (b - a + 1));
  const shuffle = (r, a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const inRect = (x, y, o) => x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h;
  const cellsOf = (cols, rows, pad) => { const w = (BW - pad * 2) / cols, h = (BH - pad * 2) / rows, out = []; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) out.push({ x: pad + i * w, y: pad + j * h, w, h, cx: pad + (i + .5) * w, cy: pad + (j + .5) * h }); return out; };
  const lift = st => st.jt < 0 ? 0 : 70 * 4 * (st.jt / .6) * (1 - st.jt / .6);
  const text = (g, s, x, y, font, col) => { g.fillStyle = col || INK; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); };

  /* ---------- the twelve games ---------- */
  // init(r, sp) -> state; step(st, dt); down(st, x, y); up(st); end(st) -> result at the time limit (default lose); bot(st, t) -> { d: [x,y] } | { u: 1 } | null
  // result st.res: 0 running, 1 won, -1 lost
  const GM = [
    { id: 'stop', prompt: 'Stop it', base: 3.4,
      init(r, sp){ const zw = Math.max(48, 80 - 14 * (sp - 1)); return { zw, zc: 20 + zw / 2 + r() * (280 - zw), x: 20 + r() * 280, dir: r() < .5 ? -1 : 1, v: Math.min(370, 190 * sp) }; },
      step(st, dt){ st.x += st.dir * st.v * dt; if (st.x > 300) { st.x = 600 - st.x; st.dir = -1; } if (st.x < 20) { st.x = 40 - st.x; st.dir = 1; } },
      down(st){ st.res = Math.abs(st.x - st.zc) <= st.zw / 2 ? 1 : -1; },
      bot(st){ return Math.abs(st.x - st.zc) <= st.zw / 2 - 5 ? { d: [160, 190] } : null; },
      window: st => st.zw / st.v,
      draw(g, st){ g.fillStyle = '#e4dfd2'; g.fillRect(20, 180, 280, 20); g.fillStyle = '#4d8a5c'; g.fillRect(st.zc - st.zw / 2, 176, st.zw, 28); g.strokeStyle = INK; g.lineWidth = 2.5; g.strokeRect(20, 180, 280, 20); g.strokeRect(st.zc - st.zw / 2, 176, st.zw, 28);
        g.fillStyle = INK; g.fillRect(st.x - 5, 160, 10, 60); } },
    { id: 'odd', prompt: 'Odd one out', base: 4.4,
      init(r, sp){ const n = sp < 1.5 ? 3 : sp < 2.1 ? 4 : 5, cells = cellsOf(n, n, 12), k = ri(r, 0, n * n - 1), variant = sp < 1.3 ? 0 : r() < .5 ? 0 : 1, c = ri(r, 0, 6); return { cells, k, variant, c, c2: (c + (variant ? 1 : 3)) % 7 }; },
      down(st, x, y){ const i = st.cells.findIndex(q => inRect(x, y, q)); if (i >= 0) st.res = i === st.k ? 1 : -1; },
      bot(st){ const q = st.cells[st.k]; return { d: [q.cx, q.cy] }; },
      draw(g, st){ st.cells.forEach((q, i) => { const odd = i === st.k, circle = odd && st.variant === 0, col = odd && st.variant === 1 ? PAL[st.c2] : PAL[st.c], s = Math.min(q.w, q.h) * .36;
        g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 2.2; g.beginPath(); if (circle) g.arc(q.cx, q.cy, s, 0, 7); else g.rect(q.cx - s, q.cy - s, s * 2, s * 2); g.fill(); g.stroke(); }); } },
    { id: 'count', prompt: 'Tap exactly', base: 4,
      init(r, sp){ const n = ri(r, 3, Math.min(9, 4 + Math.floor(sp * 2))); return { n, taps: 0, dur: Math.max(2.4, n * .32 + 1.1) }; },
      down(st){ st.taps++; if (st.taps > st.n) st.res = -1; },
      end(st){ return st.taps === st.n ? 1 : -1; },
      bot(st, t){ return st.taps < st.n && t >= st.taps * .15 + .05 ? { d: [160, 190] } : null; },
      draw(g, st){ text(g, String(st.n), 160, 150, '700 150px Georgia, serif');
        for (let i = 0; i < st.n; i++) { g.fillStyle = i < st.taps ? INK : '#e4dfd2'; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.arc(160 + (i - (st.n - 1) / 2) * 30, 290, 10, 0, 7); g.fill(); g.stroke(); } } },
    { id: 'hold', prompt: 'Hold, then let go', base: 4.2,
      init(r, sp){ const zw = Math.max(.15, .24 - .04 * (sp - 1)); return { zw, z0: .42 + r() * (.56 - zw), rate: .42 * sp, p: 0, held: false }; },
      step(st, dt){ if (st.held && !st.res) { st.p += st.rate * dt; if (st.p >= 1) { st.p = 1; st.res = -1; } } },
      down(st){ st.held = true; }, up(st){ if (st.held && !st.res) st.res = st.p >= st.z0 && st.p <= st.z0 + st.zw ? 1 : -1; },
      bot(st, t){ if (!st.held) return t > .1 ? { d: [160, 190] } : null; return st.p >= st.z0 + st.zw / 2 ? { u: 1 } : null; },
      window: st => st.zw / st.rate,
      draw(g, st){ g.fillStyle = '#e4dfd2'; g.fillRect(100, 40, 120, 300); g.fillStyle = '#4d8a5c'; g.fillRect(96, 340 - (st.z0 + st.zw) * 300, 128, st.zw * 300); g.fillStyle = INK; g.fillRect(100, 340 - st.p * 300, 120, st.p * 300);
        g.strokeStyle = INK; g.lineWidth = 2.5; g.strokeRect(100, 40, 120, 300); g.strokeRect(96, 340 - (st.z0 + st.zw) * 300, 128, st.zw * 300); } },
    { id: 'jump', prompt: 'Hop over it', base: 3.8,
      init(r, sp){ return { bx: 330 + r() * 50, bv: Math.min(380, 170 * sp), bw: 26 + ri(r, 0, 8), bh: 32 + ri(r, 0, 10), jt: -1, px: 60, pw: 24 }; },
      step(st, dt){ st.bx -= st.bv * dt; if (st.jt >= 0) { st.jt += dt; if (st.jt > .6) st.jt = -1; }
        if (st.res) return;
        if (st.bx < st.px + st.pw && st.bx + st.bw > st.px && lift(st) < st.bh - 4) st.res = -1; else if (st.bx + st.bw < st.px - 4) st.res = 1; },
      down(st){ if (st.jt < 0) st.jt = 0; },
      bot(st){ const tt = (st.bx - (st.px + st.pw)) / st.bv, od = (st.bw + st.pw) / st.bv; return st.jt < 0 && tt + od / 2 <= .3 ? { d: [160, 190] } : null; },
      window: st => .456 - (st.bw + st.pw) / st.bv,
      draw(g, st){ g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 250); g.lineTo(BW, 250); g.stroke();
        g.fillStyle = '#c4503e'; g.fillRect(st.bx, 250 - st.bh, st.bw, st.bh); g.lineWidth = 2.5; g.strokeRect(st.bx, 250 - st.bh, st.bw, st.bh);
        g.fillStyle = '#fff'; g.fillRect(st.px, 250 - 24 - lift(st), st.pw, 24); g.strokeRect(st.px, 250 - 24 - lift(st), st.pw, 24); } },
    { id: 'match', prompt: 'Same color', base: 4,
      init(r, sp){ const n = Math.min(6, 3 + Math.floor(sp * 1.2)), cols = shuffle(r, [0, 1, 2, 3, 4, 5, 6]).slice(0, n), cells = cellsOf(3, Math.ceil(n / 3), 20), k = ri(r, 0, n - 1); cells.forEach(q => { q.y += 40; q.cy += 40; }); return { cols, cells: cells.slice(0, n), k }; },
      down(st, x, y){ const i = st.cells.findIndex(q => Math.hypot(x - q.cx, y - q.cy) <= Math.min(q.w, q.h) * .44); if (i >= 0) st.res = i === st.k ? 1 : -1; },
      bot(st){ const q = st.cells[st.k]; return { d: [q.cx, q.cy] }; },
      draw(g, st){ g.fillStyle = PAL[st.cols[st.k]]; g.strokeStyle = INK; g.lineWidth = 3; g.fillRect(110, 14, 100, 62); g.strokeRect(110, 14, 100, 62);
        st.cells.forEach((q, i) => { g.fillStyle = PAL[st.cols[i]]; g.beginPath(); g.arc(q.cx, q.cy, Math.min(q.w, q.h) * .36, 0, 7); g.fill(); g.lineWidth = 2.2; g.stroke(); }); } },
    { id: 'biggest', prompt: 'Biggest circle', base: 4,
      init(r, sp){ const n = Math.min(6, 3 + Math.floor(sp * 1.3)), d = Math.max(4, 14 - 4 * (sp - 1)), cells = shuffle(r, cellsOf(2, 3, 14)).slice(0, n), top = 30 + r() * 8, rad = [];
        for (let i = 0; i < n - 1; i++) rad.push(top - d - r() * 9 - i * 2); rad.push(top);
        const rs = shuffle(r, rad); return { cells, rs, k: rs.indexOf(top), d }; },
      down(st, x, y){ const i = st.cells.findIndex((q, j) => Math.hypot(x - q.cx, y - q.cy) <= st.rs[j] + 6); if (i >= 0) st.res = i === st.k ? 1 : -1; },
      bot(st){ const q = st.cells[st.k]; return { d: [q.cx, q.cy] }; },
      draw(g, st){ st.cells.forEach((q, i) => { g.fillStyle = PAL[(i * 2 + 1) % 7]; g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); g.arc(q.cx, q.cy, st.rs[i], 0, 7); g.fill(); g.stroke(); }); } },
    { id: 'drop', prompt: 'Drop it in', base: 3.8,
      init(r, sp){ const bw = Math.max(58, 86 - 14 * (sp - 1)); return { bw, bx: 20 + bw / 2 + r() * (280 - bw), x: 20 + r() * 280, dir: r() < .5 ? -1 : 1, v: Math.min(330, 150 * sp), by: -1, vy: 0, bxball: 0 }; },
      step(st, dt){ if (st.res) return;
        if (st.by < 0) { st.x += st.dir * st.v * dt; if (st.x > 300) { st.x = 600 - st.x; st.dir = -1; } if (st.x < 20) { st.x = 40 - st.x; st.dir = 1; } }
        else { st.vy += 900 * dt; st.by += st.vy * dt; if (st.by >= 300) st.res = Math.abs(st.bxball - st.bx) <= st.bw / 2 ? 1 : -1; } },
      down(st){ if (st.by < 0) { st.by = 30; st.vy = 0; st.bxball = st.x; } },
      bot(st){ return st.by < 0 && Math.abs(st.x - st.bx) <= st.bw / 2 - 8 ? { d: [160, 190] } : null; },
      window: st => (st.bw - 16) / st.v,
      draw(g, st){ g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(10, 28); g.lineTo(310, 28); g.stroke(); g.fillStyle = INK; g.fillRect(st.x - 8, 20, 16, 16);
        g.fillStyle = '#3b6ea8'; g.lineWidth = 2.5; g.fillRect(st.bx - st.bw / 2, 316, st.bw, 40); g.strokeRect(st.bx - st.bw / 2, 316, st.bw, 40);
        const bx = st.by < 0 ? st.x : st.bxball, by = st.by < 0 ? 52 : st.by + 22; g.fillStyle = '#fff'; g.beginPath(); g.arc(bx, by, 10, 0, 7); g.fill(); g.stroke(); } },
    { id: 'go', prompt: 'Wait for green', base: 4,
      init(r, sp){ const d = .9 + r() * 1.4, w = Math.max(.5, .95 / Math.pow(sp, .6)); return { d, w, dur: Math.max(2.4, d + w + .25), t: 0 }; },
      step(st, dt){ st.t += dt; },
      down(st){ st.res = st.t >= st.d && st.t <= st.d + st.w ? 1 : -1; },
      bot(st){ return st.t >= st.d + .17 ? { d: [160, 190] } : null; },
      window: st => st.w,
      draw(g, st){ const late = st.t > st.d + st.w, go = st.t >= st.d && !late; g.fillStyle = late ? '#8b867b' : go ? '#4d8a5c' : '#c4503e'; g.strokeStyle = INK; g.lineWidth = 3.5; g.beginPath(); g.arc(160, 170, 100, 0, 7); g.fill(); g.stroke();
        text(g, late ? 'Late' : go ? 'GO' : 'Wait', 160, 172, '700 40px Georgia, serif', PAPER); } },
    { id: 'dont', prompt: 'Do not tap', base: 3,
      init(r){ const marks = []; for (let i = 0; i < 6; i++) marks.push({ at: .35 + i * .42 + r() * .15, c: ri(r, 0, 6), w: ['TAP', 'NOW', 'GO', 'HIT'][ri(r, 0, 3)] }); return { dur: 2.6 + r() * .6, marks, t: 0 }; },
      step(st, dt){ st.t += dt; }, down(st){ st.res = -1; }, end(){ return 1; }, bot(){ return null; },
      draw(g, st){ const m = st.marks.filter(q => st.t >= q.at && st.t < q.at + .3).pop(); g.strokeStyle = INK; g.lineWidth = 3; g.fillStyle = m ? PAL[m.c] : '#efeade'; g.fillRect(60, 80, 200, 200); g.strokeRect(60, 80, 200, 200);
        if (m) text(g, m.w, 160, 182, '700 54px Georgia, serif', PAPER); } },
    { id: 'order', prompt: 'Count up', base: 5,
      init(r, sp){ const n = 3 + Math.min(3, Math.floor(sp)), cells = shuffle(r, cellsOf(3, 3, 14)).slice(0, n); return { n, cells, next: 1 }; },
      down(st, x, y){ const i = st.cells.findIndex(q => Math.hypot(x - q.cx, y - q.cy) <= Math.min(q.w, q.h) * .46); if (i < 0) return; if (i + 1 === st.next) { st.next++; if (st.next > st.n) st.res = 1; } else if (i + 1 > st.next) st.res = -1; },
      bot(st, t){ const q = st.cells[st.next - 1]; return q && t >= (st.next - 1) * .2 + .1 ? { d: [q.cx, q.cy] } : null; },
      draw(g, st){ st.cells.forEach((q, i) => { const done = i + 1 < st.next; g.fillStyle = done ? '#e4dfd2' : '#fff'; g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); g.arc(q.cx, q.cy, Math.min(q.w, q.h) * .4, 0, 7); g.fill(); g.stroke();
        if (!done) text(g, String(i + 1), q.cx, q.cy + 1, '700 32px Georgia, serif'); }); } },
    { id: 'side', prompt: 'More dots', base: 4.4,
      init(r, sp){ const a = ri(r, 7, 14), diff = Math.max(2, Math.round(6 - 2.5 * (sp - 1))), b = a + diff, left = r() < .5, dl = left ? b : a, dr = left ? a : b;
        const mk = n => shuffle(r, Array.from({ length: 40 }, (_, i) => i)).slice(0, n).map(i => ({ x: 14 + (i % 5) * 26 + r() * 6, y: 14 + Math.floor(i / 5) * 44 + r() * 8 }));
        return { dl, dr, pl: mk(dl), pr: mk(dr), more: dl > dr ? 0 : 1 }; },
      down(st, x){ st.res = (x < 160 ? 0 : 1) === st.more ? 1 : -1; },
      bot(st){ return { d: [st.more ? 250 : 70, 190] }; },
      draw(g, st){ g.strokeStyle = INK; g.lineWidth = 2.5; g.strokeRect(6, 16, 148, 348); g.strokeRect(166, 16, 148, 348); g.fillStyle = INK;
        for (const p of st.pl) { g.beginPath(); g.arc(6 + p.x + 4, 16 + p.y + 10, 8, 0, 7); g.fill(); } for (const p of st.pr) { g.beginPath(); g.arc(166 + p.x + 4, 16 + p.y + 10, 8, 0, 7); g.fill(); } } }
  ];

  /* ---------- the chain ---------- */
  const speedFor = n => Math.min(2.5, 1 + n * .055);
  function create(seed, o){
    o = o || {};
    const lv = [1, 3, 5].includes(+o.lives) ? +o.lives : 3, pace = { slow: .8, fast: 1.25 }[o.pace] || 1, slack = o.time === 'long' ? 1.3 : o.time === 'short' ? .8 : 1;
    const c = { r: rng(seed), n: 0, played: 0, lives: lv, maxLives: lv, pace, slack, sp: 1, phase: 'intro', t: 0, g: 0, st: null, last: [], over: false, stats: GM.map(() => [0, 0]), introLen: .9, speedUps: 0, timeline: [], pending: null };
    next(c);
    return c;
  }
  function next(c){
    c.sp = Math.min(2.5, speedFor(c.n) * (c.pace || 1));
    let g; do g = Math.floor(c.r() * GM.length); while (c.last.includes(g));
    c.last.push(g); if (c.last.length > 4) c.last.shift();
    c.g = g; c.st = GM[g].init(c.r, c.sp); c.st.res = 0;
    c.dur = (c.st.dur || Math.max(2.4, Math.min(5, GM[g].base / (1 + (c.sp - 1) * .3)))) * (c.slack || 1);
    c.introLen = Math.max(.55, .95 / Math.sqrt(c.sp));
    c.phase = 'intro'; c.t = 0;
  }
  function resolve(c){
    c.played++; const win = c.st.res === 1;
    c.stats[c.g][win ? 0 : 1]++;
    const was = Math.floor(c.n / 6);
    if (win) c.n++; else c.lives--;
    c.timeline.push(c.n);
    c.phase = 'result'; c.t = 0;
    return win ? (Math.floor(c.n / 6) > was ? 'speed' : 'win') : 'lose';
  }
  // returns events: 'play', 'win', 'lose', 'speed', 'over'
  function step(c, dt){
    const ev = [];
    if (c.over) return ev;
    if (c.pending) { ev.push(c.pending); c.pending = null; }
    c.t += dt;
    if (c.phase === 'intro') { if (c.t >= c.introLen) { c.phase = 'play'; c.t = 0; ev.push('play'); } }
    else if (c.phase === 'play') {
      const G = GM[c.g], st = c.st;
      if (G.step) G.step(st, dt);
      if (!st.res && c.t >= c.dur) st.res = G.end ? G.end(st) : -1;
      if (st.res) ev.push(resolve(c));
    } else if (c.phase === 'result') {
      if (c.t >= .7) { if (c.lives <= 0) { c.over = true; ev.push('over'); } else next(c); }
    }
    return ev;
  }
  function down(c, x, y){
    if (c.phase !== 'play' || c.st.res) return;
    const G = GM[c.g]; if (G.down) G.down(c.st, x, y);
    if (c.st.res) c.pending = resolve(c);
  }
  function up(c){ if (c.phase !== 'play' || c.st.res) return; const G = GM[c.g]; if (G.up) G.up(c.st); if (c.st.res) c.pending = resolve(c); }
  function bot(c){
    if (c.phase !== 'play' || c.st.res) return;
    const a = GM[c.g].bot(c.st, c.t);
    if (a && a.d) down(c, a.d[0], a.d[1]); else if (a && a.u) up(c);
  }

  /* ---------- drawing ---------- */
  function draw(g, c, v){
    g.fillStyle = PAPER; g.fillRect(0, 0, VW, VH);
    const nl = c.maxLives || 3;
    for (let i = 0; i < nl; i++) { const lx = VW / 2 - nl * 14 + 4 + i * 28; g.fillStyle = i < c.lives ? INK : PAPER; g.strokeStyle = INK; g.lineWidth = 2.5; g.fillRect(lx, 24, 20, 20); g.strokeRect(lx, 24, 20, 20); }
    if (c.phase !== 'intro') text(g, GM[c.g].prompt, VW / 2, 84, '700 22px Georgia, serif');
    text(g, 'Speed x' + c.sp.toFixed(1) + '   Cleared ' + c.n, VW / 2, 114, '13px system-ui, sans-serif', MUTE);
    const fx = !v.rm, tt = c.t + (v.acc || 0), eo = u => 1 - Math.pow(1 - Math.min(1, Math.max(0, u)), 3);
    const frac = c.phase === 'intro' ? (fx ? eo(tt / (c.introLen * .8)) : 1) : c.phase === 'play' ? Math.max(0, 1 - tt / c.dur) : 0;   // the bar fills in the intro, then drains smoothly
    g.fillStyle = '#e4dfd2'; g.fillRect(BX, 128, BW, 8); g.fillStyle = c.phase === 'intro' ? '#bdb6a5' : INK; g.fillRect(BX, 128, BW * frac, 8);
    const shake = c.phase === 'result' && c.st.res < 0 ? Math.sin(c.t * 60) * 4 * Math.max(0, 1 - c.t / .4) : 0;
    // the game pops in as it starts and eases out as it ends
    let sc = 1, al = 1;
    if (fx) {
      if (c.phase === 'play' && c.t < .24) { const u = Math.min(1, tt / .24); sc = .84 + .16 * (1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2)); al = Math.min(1, u * 3); }
      else if (c.phase === 'result' && tt > .5) { const u = Math.min(1, (tt - .5) / .2); sc = 1 - .08 * u * u; al = 1 - .7 * u * u; }
    }
    g.save(); g.globalAlpha = al; g.translate(BX + shake + BW / 2, BY + BH / 2); g.scale(sc, sc); g.translate(-BW / 2, -BH / 2); g.beginPath(); g.rect(-4, -4, BW + 8, BH + 8); g.clip();
    GM[c.g].draw(g, c.st);
    for (const q of v.rings || []) { g.globalAlpha = al * (1 - q.t); g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.arc(q.x, q.y, 8 + eo(q.t) * 34, 0, 7); g.stroke(); }
    g.restore();
    g.strokeStyle = c.phase === 'result' ? (c.st.res === 1 ? '#4d8a5c' : '#c4503e') : '#d9d4c8'; g.lineWidth = c.phase === 'result' ? 5 : 1.5; g.strokeRect(BX - 4, BY - 4, BW + 8, BH + 8);
    if (c.phase === 'intro') { g.fillStyle = 'rgba(250,248,243,.8)'; g.fillRect(BX, BY, BW, BH); text(g, GM[c.g].prompt, VW / 2, BY + BH / 2, '700 34px Georgia, serif'); }
    if (c.phase === 'result') {
      const u = fx ? Math.min(1, tt / .26) : 1, s2 = 1 + 1.2 * (1 - eo(u)), ok = c.st.res === 1;     // the verdict is stamped down
      g.save(); g.globalAlpha = Math.min(1, u * 2.5); g.translate(VW / 2, BY + BH + 36); g.scale(s2, s2); text(g, ok ? 'Cleared' : 'Missed', 0, 0, '700 22px Georgia, serif', ok ? '#4d8a5c' : '#c4503e'); g.restore();
    }
    if (v.word) { g.globalAlpha = Math.max(0, 1 - v.word.t); text(g, v.word.text, VW / 2, 590 - v.word.t * 14, '700 20px system-ui, sans-serif'); g.globalAlpha = 1; }
    if (!c.played && c.phase !== 'play') text(g, 'Tap, hold or press space as each game asks', VW / 2, 610, '14px system-ui, sans-serif', MUTE);
  }

  const CSS = `.g-quick-hands{touch-action:none;cursor:pointer}.g-quick-hands .kit-stage{padding:0}`;

  function mount(el, ctx){
    const O = ctx.opts || {};
    if (O.sound === false) ctx = Object.assign({}, ctx, { sfx(){} });
    const A = window.Arcade, kit = A.kit;
    const k = kit.frame(el); k.root.classList.add('g-quick-hands');
    let c = create((Math.random() * 4e9) >>> 0, O), raf = 0, last = performance.now(), acc = 0, rep = null, reported = false;
    const v = { word: null, rings: [], acc: 0, rm: false };
    const ring = (x, y) => { if (!an.rm && c.phase === 'play') v.rings.push({ x, y, t: 0 }); };
    if (typeof window !== 'undefined') { window.__pl = window.__pl || {}; window.__pl['quick-hands'] = () => c; }   // read-only hook for the visual checks
    let best = ctx.save.get('best', 0) || 0, runs = ctx.save.get('runs', 0) || 0;
    const an = kit.anim(ctx, k.root); let shownN = 0;
    const hud = () => {
      k.stats([['Cleared', c.n], ['Best', Math.max(best, c.n)]]);
      const nb = k.root.querySelectorAll('.kit-stat b'), from = an.rm ? c.n : shownN; shownN = c.n;      // scores count up
      if (nb[0] && from < c.n) { nb[0].textContent = from; an.tween(260, t => { nb[0].textContent = Math.round(from + (c.n - from) * t); }, 'out'); an.play(nb[0], 'pop'); }
    };
    const how = A.ui.howTo(el, { title: 'Quick Hands', key: 'quick-hands', steps: ['A tiny game starts every few seconds. Read the word, then do it fast: tap, hold, wait or stay still.', 'Space works as a tap and keys 1 to 9 pick circles and tiles. A miss costs one of three squares.', 'Every six cleared games the speed goes up. Three misses end the run.'] });
    function restart(){ if (rep) rep.close(); rep = null; reported = false; c = create((Math.random() * 4e9) >>> 0, O); v.word = null; hud(); }
    function events(ev){
      for (const e of ev) {
        if (e === 'win') { ctx.sfx('good'); hud(); }
        else if (e === 'speed') { v.word = { text: 'Speed up', t: 0 }; ctx.sfx('win'); hud(); }
        else if (e === 'lose') ctx.sfx('bad');
        else if (e === 'play') ctx.sfx('tick');
        else if (e === 'over' && !reported) { ctx.sfx('lose'); finish(); }
      }
    }
    const cv = kit.canvas(k.stage, (g, w, h) => { g.save(); g.scale(w / VW, h / VH); draw(g, c, v); g.restore(); }, VW / VH);
    const pt = e => { const p = cv.point(e); return [p.x * VW / cv.w - BX, p.y * VH / cv.h - BY]; };
    cv.el.addEventListener('pointerdown', e => { e.preventDefault(); const [x, y] = pt(e); ring(x, y); down(c, x, y); });
    const release = () => up(c);
    cv.el.addEventListener('pointerup', release); cv.el.addEventListener('pointercancel', release);
    const unkeys = kit.keys((key, d) => {
      if (key === ' ' || key === 'Enter') { if (d) { ring(160, 190); down(c, 160, 190); } else up(c); }
      else if (d && '123456789'.includes(key) && c.st && c.st.cells) { const q = c.st.cells[+key - 1]; if (q) { ring(q.cx, q.cy); down(c, q.cx, q.cy); } }
    });
    k.buttons([{ label: 'Restart', onClick: restart }, { label: 'Help', onClick: () => how.show() }]);
    function finish(){
      reported = true; runs++; ctx.save.set('runs', runs);
      const isBest = c.n > best;
      if (isBest) { best = c.n; ctx.save.set('best', best); if (ctx.best) ctx.best.set(best); }
      const rate = GM.map((q, i) => ({ q, w: c.stats[i][0], l: c.stats[i][1] })).filter(o => o.w + o.l > 0).sort((a, b) => a.w / (a.w + a.l) - b.w / (b.w + b.l));
      rep = A.ui.report(el, { title: isBest && c.n ? 'New best: ' + c.n : c.n + ' cleared', sub: 'Top speed x' + c.sp.toFixed(1), series: c.timeline.length > 4 ? [{ name: 'Cleared', color: '#3b6ea8', data: c.timeline }] : [], xLabel: 'Game', yLabel: 'Cleared so far', stats: [['Best', best], ['Played', c.played], ['Toughest', rate.length ? rate[0].q.prompt : 'none'], ['Runs', runs]], buttons: [{ label: 'Play again', primary: true, onClick: restart }] });
      hud();
    }
    function frame(now){
      raf = requestAnimationFrame(frame);
      acc += Math.min(.1, (now - last) / 1000); last = now;
      let n = 0;
      while (acc >= DT && n++ < 6) {
        acc -= DT;
        events(step(c, DT));
        if (v.word) { v.word.t += DT; if (v.word.t > 1) v.word = null; }
        for (const q of v.rings) q.t += DT / .3; v.rings = v.rings.filter(q => q.t < 1);
      }
      if (acc > DT) acc = 0;
      v.acc = acc; v.rm = an.rm;
      cv.redraw();
    }
    hud();
    raf = requestAnimationFrame(frame);
    return { destroy(){ cancelAnimationFrame(raf); unkeys(); how.close(); if (rep) rep.close(); cv.destroy(); k.destroy(); } };
  }

  function cover(){
    let r = '<rect width="512" height="512" fill="#faf8f3"/>';
    const tile = (x, y, f) => { r += `<rect x="${x}" y="${y}" width="212" height="212" fill="#fff" stroke="#1a1a1a" stroke-width="8"/>${f}`; };
    tile(28, 28, '<rect x="52" y="124" width="108" height="14" fill="#e4dfd2" stroke="#1a1a1a" stroke-width="5"/><rect x="92" y="116" width="36" height="30" fill="#4d8a5c" stroke="#1a1a1a" stroke-width="5"/><rect x="104" y="96" width="10" height="70" fill="#1a1a1a"/>');
    tile(272, 28, '<circle cx="378" cy="134" r="64" fill="#4d8a5c" stroke="#1a1a1a" stroke-width="7"/>');
    tile(28, 272, '<rect x="52" y="420" width="140" height="6" fill="#1a1a1a"/><rect x="132" y="380" width="30" height="40" fill="#c4503e" stroke="#1a1a1a" stroke-width="5"/><rect x="62" y="342" width="30" height="30" fill="#fff" stroke="#1a1a1a" stroke-width="5"/>');
    tile(272, 272, '<circle cx="330" cy="334" r="26" fill="#e3b23c" stroke="#1a1a1a" stroke-width="6"/><circle cx="420" cy="334" r="34" fill="#3b6ea8" stroke="#1a1a1a" stroke-width="6"/><circle cx="376" cy="428" r="22" fill="#c4503e" stroke="#1a1a1a" stroke-width="6"/>');
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade && window.Arcade.css) window.Arcade.css(CSS);
  Arcade.register({
    id: 'quick-hands', title: 'Quick Hands', tagline: 'Twelve tiny games, getting faster.', cat: 'arcade', look: 'paper',
    how: 'A tiny game starts every few seconds: tap, hold, wait, count or pick. Clear it to keep going, miss it and lose one of three lives. The pace goes up every six games.',
    colors: ['#e3b23c', '#7a5a10'], kind: 'solo', modes: [],
    options: [
      { id: 'lives', label: 'Lives', hint: 'How many misses before the run ends.', type: 'select', choices: [{ v: 1, label: '1 life' }, { v: 3, label: '3 lives' }, { v: 5, label: '5 lives' }], default: 3 },
      { id: 'pace', label: 'Starting speed', hint: 'Slow is gentler. The pace still rises as you clear games.', type: 'select', choices: [{ v: 'slow', label: 'Slow' }, { v: 'normal', label: 'Normal' }, { v: 'fast', label: 'Fast' }], default: 'normal' },
      { id: 'time', label: 'Time per game', hint: 'Long gives you 30 percent more time on each tiny game.', type: 'select', choices: [{ v: 'short', label: 'Short' }, { v: 'normal', label: 'Normal' }, { v: 'long', label: 'Long' }], default: 'normal' },
      { id: 'sound', label: 'Sound effects', hint: 'Turn the sounds off or on.', type: 'toggle', default: true },
    ].concat(Arcade.kit ? [Arcade.kit.animOption] : []),
    cover, mount,
    sim: { GM, create, step, down, up, bot, speedFor, BX, BY, BW, BH, DT }
  });
})();
