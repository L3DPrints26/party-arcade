/* Blast Grid: Bomberman style arena. Players are colored squares; drop bombs, break crates, grab power-ups, be the last one standing.
   Fixed step, cell to cell movement (state keeps the cell, the heading and how far along the step is), seeded random only. */
(function(){
  'use strict';
  const W = 11, H = 13, FUSE = 2.2, FLAME = .5, SD_AT = 70;
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  const COLORS = ['#3b6ea8', '#c4503e', '#4d8a5c', '#d67d2c'], NAMES = ['Blue', 'Red', 'Green', 'Orange'];
  const SPAWN = [[0, 0], [W - 1, H - 1], [W - 1, 0], [0, H - 1]];
  const PU = ['B', 'R', 'S'], PUTXT = ['More bombs', 'Longer blasts', 'Faster'];
  const pill = (x, y) => x % 2 === 1 && y % 2 === 1;
  const oob = (x, y) => x < 0 || y < 0 || x >= W || y >= H;
  const ix = (x, y) => y * W + x;
  function rnd(s){ s.rs = (Math.imul(s.rs, 1664525) + 1013904223) >>> 0; return s.rs / 4294967296; }
  const SPIRAL = (() => {
    const out = []; let x0 = 0, y0 = 0, x1 = W - 1, y1 = H - 1;
    while (x0 <= x1 && y0 <= y1) {
      for (let x = x0; x <= x1; x++) out.push([x, y0]);
      for (let y = y0 + 1; y <= y1; y++) out.push([x1, y]);
      if (y1 > y0) for (let x = x1 - 1; x >= x0; x--) out.push([x, y1]);
      if (x1 > x0) for (let y = y1 - 1; y > y0; y--) out.push([x0, y]);
      x0++; y0++; x1--; y1--;
    }
    return out.filter(c => !pill(c[0], c[1]));
  })();
  const minds = new WeakMap();

  const solid = (s, x, y) => oob(x, y) || pill(x, y) || s.g[ix(x, y)] > 0;
  const bombAt = (s, x, y) => s.b.some(b => b[0] === x && b[1] === y);
  const cellOf = r => r.m > .5 ? [r.x + r.dx, r.y + r.dy] : [r.x, r.y];
  const speedOf = r => 3.5 + .55 * r.sp;

  function setRound(s){
    s.g = new Array(W * H).fill(0);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (pill(x, y)) continue;
      const near = SPAWN.some(([sx, sy]) => Math.abs(x - sx) + Math.abs(y - sy) <= 2);
      if (!near && rnd(s) < s.dens) s.g[ix(x, y)] = 1;
    }
    s.pl = s.pl.map((_, i) => ({ x: SPAWN[i][0], y: SPAWN[i][1], dx: 0, dy: 0, m: 0, d: -1, f: 2, a: 1, nb: s.snb, br: s.sbr, sp: 0 }));
    s.b = []; s.fl = []; s.pu = []; s.t = 0; s.sd = 0; s.sdt = 0;
    s.phase = 'count'; s.cd = 3;
  }
  function init(players, opts){
    opts = opts || {};
    const dens = { few: .4, some: .62, lots: .8 }[opts.crates] || .62;
    const s = { sdAt: { slow: 100, normal: SD_AT, fast: 45 }[opts.walls] || SD_AT, snb: Math.max(1, Math.min(3, +opts.bombs || 1)), sbr: Math.max(2, Math.min(5, +opts.range || 2)), n: players.length, target: +opts.target || 3, items: opts.items !== false, dens, rs: 12345 + players.length * 77, round: 1, sc: players.map(() => 0), hist: players.map(() => [0]), last: -1, phase: 'count', cd: 0, t: 0, names: players.map((p, i) => p.name || NAMES[i]), pl: players.map(() => ({})), g: [], b: [], fl: [], pu: [], sd: 0, sdt: 0 };
    setRound(s);
    return s;
  }
  function drop(s, p){
    const r = s.pl[p]; if (!r.a) return false;
    const [cx, cy] = cellOf(r);
    if (bombAt(s, cx, cy) || s.b.filter(b => b[2] === p).length >= r.nb) return false;
    s.b.push([cx, cy, p, FUSE, r.br]);
    return true;
  }
  function action(s, p, a){
    const r = s.pl[p];
    if (!r || !a || a.k !== 'in' || s.phase === 'over') return null;
    let ch = false;
    if (a.d !== undefined && a.d >= -1 && a.d <= 3 && r.d !== a.d) { r.d = a.d; ch = true; }
    if (a.b && s.phase === 'play' && drop(s, p)) ch = true;
    return ch ? s : null;
  }
  // one player along the grid: finishes the step it started, turns around freely, picks the next step from the held key
  function move(s, r, dt){
    let left = speedOf(r) * dt;
    for (let g = 0; g < 6 && left > 1e-9; g++) {
      if (r.m > 0) {
        if (r.d >= 0 && DX[r.d] === -r.dx && DY[r.d] === -r.dy && (r.dx || r.dy)) { r.x += r.dx; r.y += r.dy; r.dx = -r.dx; r.dy = -r.dy; r.m = 1 - r.m; r.f = r.d; }
        const need = 1 - r.m;
        if (left < need) { r.m += left; return; }
        left -= need; r.x += r.dx; r.y += r.dy; r.m = 0; r.dx = 0; r.dy = 0;
        const k = s.pu.findIndex(u => u[0] === r.x && u[1] === r.y);
        if (k >= 0) { const t = s.pu[k][2]; s.pu.splice(k, 1); if (t === 0) r.nb = Math.min(5, r.nb + 1); else if (t === 1) r.br = Math.min(7, r.br + 1); else r.sp = Math.min(4, r.sp + 1); s.ev = (s.ev || 0) + 1; }
        continue;
      }
      if (r.d < 0) return;
      r.f = r.d;
      const nx = r.x + DX[r.d], ny = r.y + DY[r.d];
      if (solid(s, nx, ny) || bombAt(s, nx, ny)) return;
      r.dx = DX[r.d]; r.dy = DY[r.d]; r.m = 1e-6;
    }
  }
  function boom(s, first){
    const todo = [first], hit = new Set(), fresh = [];
    while (todo.length) {
      const b = todo.pop(); if (!s.b.includes(b)) continue;
      s.b.splice(s.b.indexOf(b), 1);
      const add = (x, y) => { s.fl.push([x, y, FLAME]); hit.add(ix(x, y)); };
      add(b[0], b[1]);
      for (let d = 0; d < 4; d++) for (let k = 1; k <= b[4]; k++) {
        const x = b[0] + DX[d] * k, y = b[1] + DY[d] * k;
        if (oob(x, y) || pill(x, y) || s.g[ix(x, y)] === 2) break;
        add(x, y);
        if (s.g[ix(x, y)] === 1) { s.g[ix(x, y)] = 0; if (s.items && rnd(s) < .32) fresh.push([x, y, Math.floor(rnd(s) * 3)]); s.ev = (s.ev || 0) + 1; break; }
        const other = s.b.find(o => o[0] === x && o[1] === y);
        if (other) { todo.push(other); break; }
      }
    }
    s.pu = s.pu.filter(u => !hit.has(ix(u[0], u[1]))).concat(fresh);
  }
  function endRound(s){
    const alive = s.pl.map((r, i) => r.a ? i : -1).filter(i => i >= 0);
    s.last = alive.length === 1 ? alive[0] : -1;
    if (s.last >= 0) s.sc[s.last]++;
    s.sc.forEach((v, i) => s.hist[i].push(v));
    s.phase = 'between'; s.cd = 2;
  }
  function tick(s, dt){
    if (s.phase === 'over') return;
    if (s.phase === 'count') { s.cd -= dt; if (s.cd <= 0) s.phase = 'play'; return; }
    if (s.phase === 'between') {
      s.cd -= dt;
      if (s.cd > 0) return;
      if (Math.max(...s.sc) >= s.target || s.round >= s.target * s.n + 6) { s.phase = 'over'; return; }
      s.round++; setRound(s); return;
    }
    s.t += dt;
    s.pl.forEach(r => { if (r.a) move(s, r, dt); });
    for (const b of s.b.slice()) { b[3] -= dt; if (b[3] <= 0 && s.b.includes(b)) boom(s, b); }
    s.fl.forEach(f => { f[2] -= dt; }); s.fl = s.fl.filter(f => f[2] > 0);
    if (s.t > s.sdAt && s.sd < SPIRAL.length) {
      s.sdt -= dt;
      while (s.sdt <= 0 && s.sd < SPIRAL.length) {
        const [x, y] = SPIRAL[s.sd++]; s.sdt += .3; s.g[ix(x, y)] = 2;
        s.b = s.b.filter(b => b[0] !== x || b[1] !== y); s.pu = s.pu.filter(u => u[0] !== x || u[1] !== y);
        s.pl.forEach(r => { if (r.a) { const c = cellOf(r); if (c[0] === x && c[1] === y) r.a = 0; } });
      }
    }
    s.pl.forEach(r => { if (r.a) { const c = cellOf(r); if (s.fl.some(f => f[0] === c[0] && f[1] === c[1])) { r.a = 0; r.d = -1; } } });
    if (s.pl.filter(r => r.a).length <= 1) endRound(s);
  }
  function result(s){
    if (s.phase !== 'over') return null;
    const top = Math.max(...s.sc), who = s.sc.map((v, i) => v === top ? i : -1).filter(i => i >= 0);
    return { winner: who.length === 1 ? who[0] : null, draw: who.length > 1, text: who.length > 1 ? 'Tied after ' + s.round + ' rounds' : s.names[who[0]] + ' wins ' + s.sc.join(' to '), scores: s.sc.slice() };
  }

  /* ---------- bots ---------- */
  function blast(s, b, out){
    out.push(ix(b[0], b[1]));
    for (let d = 0; d < 4; d++) for (let k = 1; k <= b[4]; k++) {
      const x = b[0] + DX[d] * k, y = b[1] + DY[d] * k;
      if (oob(x, y) || pill(x, y) || s.g[ix(x, y)] === 2) break;
      out.push(ix(x, y));
      if (s.g[ix(x, y)] === 1 || bombAt(s, x, y)) break;
    }
  }
  // d0/d1: when each square starts and stops burning (seconds from now), chain reactions included
  function danger(s, extra){
    const d0 = new Float32Array(W * H).fill(99), d1 = new Float32Array(W * H);
    const bs = extra ? s.b.concat([extra]) : s.b, te = bs.map(b => b[3]), cells = [];
    const saved = s.b; s.b = bs;
    bs.forEach(b => { const o = []; blast(s, b, o); cells.push(o); });
    for (let it = 0; it < 3; it++) bs.forEach((b, i) => cells[i].forEach(c => bs.forEach((o, j) => { if (j !== i && ix(o[0], o[1]) === c && te[i] < te[j]) te[j] = te[i]; })));
    s.b = saved;
    cells.forEach((o, i) => o.forEach(c => { if (te[i] < d0[c]) d0[c] = te[i]; d1[c] = Math.max(d1[c], te[i] + FLAME); }));
    s.fl.forEach(f => { const c = ix(f[0], f[1]); d0[c] = 0; d1[c] = Math.max(d1[c], f[2]); });
    return { d0, d1 };
  }
  const okAt = (dg, c, t, hs) => t + hs < dg.d0[c] - .1 || t - hs > dg.d1[c] + .03;
  // earliest safe arrival at each square and the first step to take
  function bfs(s, r, dg, blockedBomb){
    const [sx, sy] = cellOf(r), spd = speedOf(r), tm = new Float32Array(W * H).fill(-1), first = new Int8Array(W * H).fill(-1);
    const q = [[sx, sy]]; tm[ix(sx, sy)] = 0;
    for (let h = 0; h < q.length; h++) {
      const [x, y] = q[h], t = tm[ix(x, y)] + 1 / spd;
      for (let d = 0; d < 4; d++) {
        const nx = x + DX[d], ny = y + DY[d];
        if (solid(s, nx, ny) || tm[ix(nx, ny)] >= 0 || (blockedBomb && bombAt(s, nx, ny))) continue;
        if (!okAt(dg, ix(nx, ny), t, .5 / spd)) continue;
        tm[ix(nx, ny)] = t; first[ix(nx, ny)] = h === 0 ? d : first[ix(x, y)]; q.push([nx, ny]);
      }
    }
    return { tm, first, q };
  }
  function think(s, p, diff){
    const r = s.pl[p], [cx, cy] = cellOf(r), c0 = ix(cx, cy), me = { d: r.d, b: false };
    const dg = danger(s), reach = bfs(s, r, dg, true);
    const foes = s.pl.map((o, i) => ({ o, i })).filter(e => e.i !== p && e.o.a);
    const sloppy = diff === 1 ? .5 : diff === 2 ? .15 : diff === 4 ? .08 : 0;
    const hot = dg.d0[c0] < (diff >= 4 ? 2.4 : 1.6);
    if (hot && Math.random() >= sloppy) {
      let best = -1, bt = 1e9;
      for (const [x, y] of reach.q) { const c = ix(x, y); if (c !== c0 && dg.d0[c] > 50 && reach.tm[c] < bt) { bt = reach.tm[c]; best = c; } }
      if (best >= 0) me.d = reach.first[best];
      else { let bd = -1, bv = -1; for (let d = 0; d < 4; d++) { const nx = cx + DX[d], ny = cy + DY[d]; if (!solid(s, nx, ny) && !bombAt(s, nx, ny) && dg.d1[ix(nx, ny)] <= 0 + .01) { bd = d; } } me.d = bd >= 0 ? bd : r.d; }
      return me;
    }
    // should a bomb go here
    const mine = s.b.filter(b => b[2] === p).length;
    if (mine < r.nb && !bombAt(s, cx, cy) && true) {
      const test = [cx, cy, p, FUSE, r.br], cells = []; blast(s, test, cells);
      const crateHit = cells.some(c => s.g[c] === 1), foeHit = foes.some(e => { const f = cellOf(e.o); return cells.includes(ix(f[0], f[1])); });
      const want = diff === 1 ? (crateHit || Math.random() < .08) && Math.random() < .6 : diff === 2 ? crateHit : crateHit || (foeHit && diff >= 3);
      if (want) {
        let safe = diff <= 1, away = -1;
        if (!safe) {
          const dg2 = danger(s, test), r2 = bfs(s, r, dg2, true);
          let bt = 1e9;
          for (const [x, y] of r2.q) { const c = ix(x, y); if (c !== c0 && dg2.d0[c] > 50 && r2.tm[c] < bt) { bt = r2.tm[c]; away = r2.first[c]; } }
          safe = away >= 0;
        }
        if (safe) { me.b = true; if (away >= 0) me.d = away; return me; }
      }
    }
    // go somewhere useful
    if (Math.random() < (diff === 1 ? .35 : diff === 2 ? .12 : 0)) { me.d = Math.floor(Math.random() * 4); return me; }
    let best = -1, bs = -1e9;
    for (const [x, y] of reach.q) {
      const c = ix(x, y); if (c === c0) continue;
      let v = -reach.tm[c] * 3;
      if (diff >= 3) { for (let d = 0; d < 4; d++) { const nx = x + DX[d], ny = y + DY[d]; if (!oob(nx, ny) && s.g[ix(nx, ny)] === 1) { v += 4; break; } } }
      else if (diff === 2) { for (let d = 0; d < 4; d++) { const nx = x + DX[d], ny = y + DY[d]; if (!oob(nx, ny) && s.g[ix(nx, ny)] === 1) { v += 3; break; } } }
      if (diff >= 3 && s.pu.some(u => u[0] === x && u[1] === y)) v += diff >= 4 ? 8 : 4;
      if (diff >= 4) foes.forEach(e => { const f = cellOf(e.o); v += Math.max(0, 5 - Math.abs(f[0] - x) - Math.abs(f[1] - y)) * (diff === 5 ? 1.6 : .8); });
      if (diff === 1) v += Math.random() * 6;
      if (v > bs) { bs = v; best = c; }
    }
    me.d = best >= 0 ? reach.first[best] : -1;
    return me;
  }
  function ai(s, p, diff){
    const r = s.pl[p];
    if (s.phase !== 'play' || !r || !r.a) return null;
    let m = minds.get(s); if (!m) minds.set(s, m = {});
    if (m.round !== s.round) { m.round = s.round; m.next = []; }
    diff = diff || 3;
    if ((m.next[p] || 0) > s.t) return null;
    m.next[p] = s.t + [.55, .38, .24, .15, .05][diff - 1] * (.7 + Math.random() * .6);
    const w = think(s, p, diff), a = { k: 'in' };
    if (w.d !== r.d) a.d = w.d;
    if (w.b) a.b = true;
    return a.d !== undefined || a.b ? a : null;
  }

  /* ---------- screen ---------- */
  const CSS = `.g-blast-grid .bg-pads{flex:none;display:flex;flex-wrap:wrap;justify-content:center;gap:6px 12px;padding:2px 8px calc(8px + env(safe-area-inset-bottom))}
.g-blast-grid .bg-pad{display:flex;gap:8px;align-items:center}
.g-blast-grid .bg-dp{display:grid;grid-template-columns:repeat(3,var(--bs,46px));grid-template-rows:repeat(2,var(--bs,46px));gap:3px}
.g-blast-grid .bg-pad button{border:2px solid var(--c);border-radius:10px;background:#fff;color:#1a1a1a;font:700 20px/1 system-ui,sans-serif;touch-action:none;cursor:pointer;padding:0}
.g-blast-grid .bg-pad button.down{background:var(--c);color:#fff}
.g-blast-grid .bg-pad .act{width:calc(var(--bs,46px)*1.5);height:calc(var(--bs,46px)*2 + 3px);font-size:15px}`;
  const KEYSETS = [
    { dirs: { KeyW: 0, KeyD: 1, KeyS: 2, KeyA: 3 }, act: ['KeyQ'], label: 'WASD + Q' },
    { dirs: { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 }, act: ['Enter'], label: 'Arrows + Enter' },
    { dirs: { KeyI: 0, KeyL: 1, KeyK: 2, KeyJ: 3 }, act: ['KeyU'], label: 'IJKL + U' },
    { dirs: { Numpad8: 0, Numpad6: 1, Numpad5: 2, Numpad4: 3 }, act: ['Numpad0'], label: 'Numpad 8456 + 0' }
  ];

  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit;
    const k = kit.frame(el); k.root.classList.add('g-blast-grid');
    const pads = document.createElement('div'); pads.className = 'bg-pads'; k.root.append(pads);
    let s = null, prev = null, got = 0, raf = 0, bursts = [], reported = false, built = 0;
    const local = ctx.me < 0;
    const mine = local ? ctx.players.map((p, i) => p.bot ? -1 : i).filter(i => i >= 0) : [ctx.me];
    const send = (p, a) => { a.k = 'in'; if (local) ctx.send(a, p); else ctx.send(a); };
    const held = {};
    const setDir = (p, key, down) => {
      const h = held[p] || (held[p] = []), i = h.indexOf(key);
      if (down && i < 0) h.push(key); else if (!down && i >= 0) h.splice(i, 1);
      send(p, { d: h.length ? h[h.length - 1] : -1 });
    };
    const bomb = p => { send(p, { b: true }); };
    const sets = local ? mine.map((p, n) => KEYSETS[n]) : [null];
    const unkeys = kit.keys((_, down, e) => {
      const c = e.code;
      if (local) mine.forEach((p, n) => { const st = KEYSETS[n]; if (!st) return; if (st.dirs[c] != null) setDir(p, st.dirs[c], down); else if (down && st.act.includes(c)) bomb(p); });
      else {
        const d = KEYSETS[0].dirs[c] != null ? KEYSETS[0].dirs[c] : KEYSETS[1].dirs[c];
        if (d != null) setDir(ctx.me, d, down); else if (down && (c === 'Space' || c === 'KeyQ' || c === 'Enter' || c === 'ShiftLeft' || c === 'ShiftRight')) bomb(ctx.me);
      }
    });
    function buildPads(){
      if (built) return; built = 1;
      const bs = mine.length > 2 ? 34 : 52;
      for (const p of mine) {
        const row = document.createElement('div'); row.className = 'bg-pad'; row.style.setProperty('--c', COLORS[p]); row.style.setProperty('--bs', bs + 'px');
        const dp = document.createElement('div'); dp.className = 'bg-dp';
        const cell = (d, label, col, rowN) => {
          const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.style.gridColumn = col; b.style.gridRow = rowN;
          b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('down'); setDir(p, d, true); });
          const off = () => { if (b.classList.contains('down')) { b.classList.remove('down'); setDir(p, d, false); } };
          b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
          dp.append(b);
        };
        cell(0, '↑', 2, 1); cell(3, '←', 1, 2); cell(2, '↓', 2, 2); cell(1, '→', 3, 2);
        const a = document.createElement('button'); a.type = 'button'; a.className = 'act'; a.textContent = 'Bomb';
        a.addEventListener('pointerdown', e => { e.preventDefault(); a.classList.add('down'); bomb(p); });
        const off = () => a.classList.remove('down');
        a.addEventListener('pointerup', off); a.addEventListener('pointercancel', off); a.addEventListener('pointerleave', off);
        row.append(dp, a); pads.append(row);
      }
    }
    // draw a square player at a smoothed position
    const posOf = (r, age) => { const f = r.m > 0 ? Math.min(1, r.m + speedOf(r) * age) : 0; return [r.x + r.dx * f, r.y + r.dy * f]; };
    const cv = kit.canvas(k.stage, (g, w, h) => {
      if (!s) return;
      const u = Math.min(w / W, h / H), ox = (w - u * W) / 2, oy = (h - u * H) / 2, now = performance.now(), age = Math.min(.08, (now - got) / 1000);
      g.fillStyle = '#fff'; g.fillRect(ox, oy, u * W, u * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const X = ox + x * u, Y = oy + y * u;
        if ((x + y) % 2) { g.fillStyle = '#f6f3ea'; g.fillRect(X, Y, u, u); }
        if (pill(x, y)) { g.fillStyle = '#4a4741'; g.fillRect(X, Y, u, u); g.fillStyle = '#6a665d'; g.fillRect(X + u * .12, Y + u * .12, u * .76, u * .22); }
        else if (s.g[ix(x, y)] === 1) {
          g.fillStyle = '#e4d6b4'; g.fillRect(X + 1, Y + 1, u - 2, u - 2); g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.strokeRect(X + 2, Y + 2, u - 4, u - 4);
          g.beginPath(); g.moveTo(X + 2, Y + 2); g.lineTo(X + u - 2, Y + u - 2); g.moveTo(X + u - 2, Y + 2); g.lineTo(X + 2, Y + u - 2); g.lineWidth = 1; g.stroke();
        } else if (s.g[ix(x, y)] === 2) { g.fillStyle = '#1a1a1a'; g.fillRect(X, Y, u, u); }
      }
      for (const [x, y, t] of s.pu) {
        const X = ox + x * u, Y = oy + y * u;
        g.fillStyle = '#fff'; g.fillRect(X + u * .12, Y + u * .12, u * .76, u * .76); g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.strokeRect(X + u * .12, Y + u * .12, u * .76, u * .76);
        g.fillStyle = ['#c4503e', '#e3b23c', '#3b6ea8'][t]; g.fillRect(X + u * .24, Y + u * .24, u * .52, u * .52);
        g.fillStyle = '#1a1a1a'; g.font = '700 ' + Math.round(u * .4) + 'px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(PU[t], X + u / 2, Y + u / 2 + 1);
      }
      for (const [x, y, t, o, ] of s.b.map(b => [b[0], b[1], b[3], b[2]])) {
        const X = ox + (x + .5) * u, Y = oy + (y + .5) * u, pulse = 1 + .1 * Math.sin((FUSE - t) * (8 + (FUSE - t) * 6));
        g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(X, Y, u * .36 * pulse, 0, 7); g.fill();
        g.fillStyle = COLORS[o]; g.fillRect(X - u * .12, Y - u * .12, u * .24, u * .24);
        g.fillStyle = '#e3b23c'; g.fillRect(X + u * .1, Y - u * .5, u * .14, u * .2);
      }
      for (const [x, y, t] of s.fl) {
        const q = Math.min(1, t / FLAME), X = ox + x * u, Y = oy + y * u, m = u * (.5 - .4 * q);
        g.fillStyle = '#d67d2c'; g.fillRect(X + m * .4, Y + m * .4, u - m * .8, u - m * .8);
        g.fillStyle = '#e3b23c'; g.fillRect(X + m, Y + m, u - m * 2, u - m * 2);
        g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.strokeRect(X + m * .4, Y + m * .4, u - m * .8, u - m * .8);
      }
      s.pl.forEach((r, i) => {
        if (!r.a) return;
        const [px, py] = posOf(r, age), X = ox + px * u, Y = oy + py * u, bob = r.m > 0 ? Math.sin(r.m * Math.PI) * u * .05 : 0;
        g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(X + u * .14, Y + u * .84, u * .72, u * .08);
        g.fillStyle = COLORS[i]; g.fillRect(X + u * .12, Y + u * .1 - bob, u * .76, u * .76); g.strokeStyle = '#1a1a1a'; g.lineWidth = 2.5; g.strokeRect(X + u * .12, Y + u * .1 - bob, u * .76, u * .76);
        g.fillStyle = '#fff'; const f = r.f, cx = X + u / 2 + DX[f] * u * .2, cy = Y + u * .48 - bob + DY[f] * u * .2;
        g.fillRect(cx - u * .13, cy - u * .13, u * .26, u * .26); g.strokeRect(cx - u * .13, cy - u * .13, u * .26, u * .26);
      });
      bursts = bursts.filter(b => now - b.t < 420);
      for (const b of bursts) {
        const t = (now - b.t) / 420; g.fillStyle = b.c; g.globalAlpha = 1 - t;
        for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .4, d = u * (.2 + t * .8), q = u * .22 * (1 - t); g.fillRect(ox + (b.x + .5) * u + Math.cos(a) * d - q / 2, oy + (b.y + .5) * u + Math.sin(a) * d - q / 2, q, q); }
        g.globalAlpha = 1;
      }
      g.strokeStyle = '#1a1a1a'; g.lineWidth = 3; g.strokeRect(ox, oy, u * W, u * H);
      if (s.phase === 'play' && s.t > s.sdAt - 8 && s.t < s.sdAt + 3 && Math.floor(now / 300) % 2) { g.fillStyle = '#c4503e'; g.font = '700 ' + Math.round(u * .6) + 'px system-ui'; g.textAlign = 'center'; g.fillText('Walls closing in', w / 2, oy + u * .5); }
      const banner = (big, lines, color) => {
        const bh = u * (2.4 + lines.length * .85);
        g.fillStyle = 'rgba(250,248,243,.95)'; g.fillRect(ox, h / 2 - bh / 2, u * W, bh); g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.strokeRect(ox, h / 2 - bh / 2, u * W, bh);
        g.fillStyle = color || '#1a1a1a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 ' + Math.round(u * 1.3) + 'px Georgia,serif'; g.fillText(big, w / 2, h / 2 - bh / 2 + u * 1.05);
        lines.forEach((l, n) => { g.fillStyle = l.c || '#1a1a1a'; g.font = '600 ' + Math.round(u * .62) + 'px system-ui,sans-serif'; g.fillText(l.t, w / 2, h / 2 - bh / 2 + u * 2.1 + n * u * .85); });
      };
      if (s.phase === 'count') {
        const rows = (local ? mine : [ctx.me]).map((p, n) => ({ t: NAMES[p] + ':  ' + (local ? KEYSETS[n].label : 'WASD or arrows, Space = bomb'), c: COLORS[p] }));
        banner(s.cd > 1 ? 'Round ' + s.round : String(Math.max(1, Math.ceil(s.cd))), rows.length ? rows : [{ t: 'First to ' + s.target }], null);
      } else if (s.phase === 'between' || s.phase === 'over') banner(s.last >= 0 ? NAMES[s.last] + ' takes it' : 'Everyone is out', [{ t: 'First to ' + s.target + ' round wins' }], s.last >= 0 ? COLORS[s.last] : null);
    }, W / H);
    const loop = () => { raf = requestAnimationFrame(loop); cv.redraw(); };
    raf = requestAnimationFrame(loop);
    ctx.onState((st, pv) => {
      prev = s; s = st; got = performance.now(); buildPads();
      k.stats(s.sc.map((v, i) => [!local && i === ctx.me ? 'You' : String(ctx.name(i)).slice(0, 10), v]));
      if (prev && prev.round === s.round && prev.phase === 'play') {
        s.pl.forEach((r, i) => { if (!r.a && prev.pl[i].a) { bursts.push({ x: prev.pl[i].x, y: prev.pl[i].y, c: COLORS[i], t: got }); ctx.sfx('pop'); } });
        if (s.b.length > prev.b.length) ctx.sfx('place');
        if (s.fl.length > prev.fl.length) ctx.sfx('whoosh');
        if ((s.ev || 0) > (prev.ev || 0)) ctx.sfx('good');
        prev.g.forEach((v, c) => { if (v === 1 && s.g[c] === 0) bursts.push({ x: c % W, y: (c / W) | 0, c: '#b9a77a', t: got }); });
      }
      if (prev && prev.phase !== 'between' && s.phase === 'between') ctx.sfx(s.last >= 0 && (local || s.last === ctx.me) ? 'win' : 'bad');
      if (s.phase === 'over' && !reported) {
        reported = true; const r = result(s);
        if (!local && r.winner === ctx.me) ctx.save.set('wins', ctx.save.get('wins', 0) + 1);
        A.ui.report(el, { title: r.text, series: s.round > 2 ? s.hist.map((d, i) => ({ name: ctx.name(i), color: COLORS[i], data: d })) : [], xLabel: 'Round', yLabel: 'Rounds won', stats: [['Rounds', s.round], ['Your match wins', ctx.save.get('wins', 0)]] });
      }
    });
    return { destroy(){ cancelAnimationFrame(raf); unkeys(); cv.destroy(); k.destroy(); } };
  }

  function cover(){
    let cr = '';
    [[2, 1], [4, 1], [1, 3], [3, 3], [5, 3]].forEach(([x, y]) => { cr += `<rect x="${40 + x * 64}" y="${40 + y * 64}" width="64" height="64" fill="#e4d6b4" stroke="#1a1a1a" stroke-width="8"/>`; });
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>' +
      '<rect x="104" y="104" width="64" height="64" fill="#4a4741"/><rect x="232" y="104" width="64" height="64" fill="#4a4741"/><rect x="104" y="232" width="64" height="64" fill="#4a4741"/><rect x="232" y="232" width="64" height="64" fill="#4a4741"/>' + cr +
      '<g fill="#e3b23c" stroke="#1a1a1a" stroke-width="8"><rect x="296" y="296" width="64" height="64"/><rect x="360" y="296" width="64" height="64"/><rect x="232" y="296" width="64" height="64"/><rect x="296" y="360" width="64" height="64"/><rect x="296" y="232" width="64" height="64"/></g>' +
      '<circle cx="328" cy="328" r="22" fill="#1a1a1a"/>' +
      '<rect x="60" y="364" width="64" height="64" fill="#3b6ea8" stroke="#1a1a1a" stroke-width="8"/><rect x="388" y="76" width="64" height="64" fill="#c4503e" stroke="#1a1a1a" stroke-width="8"/></svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade && window.Arcade.css) window.Arcade.css(CSS);
  Arcade.register({
    id: 'blast-grid', title: 'Blast Grid', tagline: 'Crates, bombs, last one standing.', cat: 'arcade',
    how: 'Drop bombs to break crates and trap the others. Blasts travel in straight lines and set off other bombs. Pick up power-ups for more bombs, longer blasts and speed. After a while the walls close in.',
    colors: ['#e3b23c', '#4a3a10'], kind: 'realtime', players: { min: 2, max: 4 }, modes: ['ai', 'local', 'party'],
    options: [
      { id: 'target', label: 'First to', type: 'select', choices: [{ v: 2, label: '2 rounds' }, { v: 3, label: '3 rounds' }, { v: 5, label: '5 rounds' }], default: 3 },
      { id: 'crates', label: 'Crates', type: 'select', choices: [{ v: 'few', label: 'Few' }, { v: 'some', label: 'Some' }, { v: 'lots', label: 'Lots' }], default: 'some' },
      { id: 'items', label: 'Power-ups', hint: 'Crates can hide items', type: 'toggle', default: true },
      { id: 'bombs', label: 'Starting bombs', hint: 'How many bombs each player can have out at once', type: 'select', choices: [{ v: 1, label: 'One' }, { v: 2, label: 'Two' }, { v: 3, label: 'Three' }], default: 1 },
      { id: 'range', label: 'Blast length', hint: 'How far a blast reaches at the start', type: 'select', choices: [{ v: 2, label: 'Short' }, { v: 3, label: 'Medium' }, { v: 5, label: 'Long' }], default: 2 },
      { id: 'walls', label: 'Walls closing in', hint: 'How soon the arena starts filling with walls to end stalemates', type: 'select', choices: [{ v: 'slow', label: 'Late' }, { v: 'normal', label: 'Normal' }, { v: 'fast', label: 'Early' }], default: 'normal' }
    ],
    init, action, tick, ai, result, cover, mount, W, H
  });
})();
