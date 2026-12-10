/* Rail Builder: lay straight, curved and crossing track so every train reaches its gate and stops at its stations.
   90 levels made from a hidden solution, so each is solvable by construction. tests/rail-builder.test.js replays every solution and
   also solves the one-train levels from scratch with a search that never sees the stored answer. */
(function(){
  'use strict';
  const COUNT = 90;
  const C = { ink: '#1a1a1a', mute: '#6f6b63', ground: '#ece7da', grid: '#ddd6c5', rock: '#a59f92', paper: '#faf8f3' };
  const COLS = ['#c4503e', '#3b6ea8', '#4d8a5c'], NAMES = ['Red', 'Blue', 'Green'];
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];       // N E S W
  const OPEN = { s: [[0, 2], [1, 3]], c: [[0, 1], [1, 2], [2, 3], [3, 0]], x: [[0, 1, 2, 3]] };
  const opens = p => OPEN[p.t][p.t === 'x' ? 0 : p.r % (p.t === 's' ? 2 : 4)];

  function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------- simulation ---------- */
  // grid cell: null | 'R' | { t:'s'|'c'|'x', r, lock?, st? (station color) }. def.trains: [{x,y,d,gx,gy,g}] gate g = the side of the gate cell that opens
  function run(def, grid){
    const w = def.w, h = def.h;
    const T = def.trains.map((t, i) => ({ i, x: t.x, y: t.y, h: t.d, vis: new Set(), done: false, trail: [[t.x, t.y]] }));
    const need = def.trains.map((t, i) => { const n = new Set(); grid.forEach((p, k) => { if (p && p !== 'R' && p.st === i) n.add(k); }); return n; });
    const isEnd = (x, y) => def.trains.some(t => (t.x === x && t.y === y) || (t.gx === x && t.gy === y));
    for (let tick = 0; tick < 400; tick++) {
      const before = T.map(t => [t.x, t.y]);
      for (const t of T) {
        if (t.done) continue;
        const nx = t.x + DX[t.h], ny = t.y + DY[t.h];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) return { ok: false, why: 'derail', x: t.x, y: t.y, train: t.i, trails: T.map(q => q.trail) };
        const tr = def.trains[t.i];
        if (nx === tr.gx && ny === tr.gy) {
          t.x = nx; t.y = ny; t.trail.push([nx, ny]);
          if ((t.h + 2) % 4 !== tr.g) return { ok: false, why: 'derail', x: nx, y: ny, train: t.i, trails: T.map(q => q.trail) };
          for (const k of need[t.i]) if (!t.vis.has(k)) return { ok: false, why: 'missed', x: k % w, y: Math.floor(k / w), train: t.i, trails: T.map(q => q.trail) };
          t.done = true; continue;
        }
        const p = grid[ny * w + nx];
        if (!p || p === 'R' || isEnd(nx, ny) || !opens(p).includes((t.h + 2) % 4)) return { ok: false, why: 'derail', x: nx, y: ny, train: t.i, trails: T.map(q => q.trail) };
        t.x = nx; t.y = ny; t.trail.push([nx, ny]);
        if (p.t !== 'x') { const o = opens(p); t.h = o[0] === (t.h + 2) % 4 ? o[1] : o[0]; }
        if (p.st === t.i) t.vis.add(ny * w + nx);
      }
      for (const a of T) for (const b of T) {
        if (a.i >= b.i || (a.done && a.trail.length <= tick + 1 && false)) continue;
        const aLive = a.trail.length === tick + 2, bLive = b.trail.length === tick + 2;
        if (!aLive || !bLive) continue;
        const same = a.x === b.x && a.y === b.y, swap = a.x === before[b.i][0] && a.y === before[b.i][1] && b.x === before[a.i][0] && b.y === before[a.i][1];
        const p = grid[a.y * w + a.x];
        if (swap || (same && !(p && p.t === 'x' && a.h % 2 !== b.h % 2))) return { ok: false, why: 'crash', x: a.x, y: a.y, train: a.i, trails: T.map(q => q.trail) };
      }
      if (T.every(t => t.done)) return { ok: true, trails: T.map(q => q.trail) };
    }
    return { ok: false, why: 'loop', x: T[0].x, y: T[0].y, train: 0, trails: T.map(q => q.trail) };
  }

  /* ---------- level generator ---------- */
  const defs = {};
  function levelDef(L){
    if (defs[L]) return defs[L];
    for (let attempt = 0; attempt < 80; attempt++) { const d = gen(L, attempt); if (d) return (defs[L] = d); }
    throw new Error('rail-builder: no level ' + L);
  }
  function gen(L, attempt){
    const r = rng(L * 104729 + attempt * 7919 + 3);
    const w = L < 14 ? 5 : L < 34 ? 6 : L < 60 ? 7 : 8, h = Math.min(9, w + (L % 3 === 0 ? 1 : 0));
    const nT = L <= 24 ? 1 : L <= 54 ? 2 : 3;
    const cells = new Array(w * h).fill(null), reserved = new Set(), trains = [], sol = new Array(w * h).fill(null);
    const paths = [];
    const inb = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
    for (let ti = 0; ti < nT; ti++) {
      const minL = Math.round(4 + L / 8 + r() * 2) , goal = Math.min(minL, Math.floor(w * h * .4 / nT));
      let done = null;
      for (let tries = 0; tries < 40 && !done; tries++) {
        // depot on the border, heading inward
        const side = Math.floor(r() * 4), pos = Math.floor(r() * (side % 2 ? h : w));
        let x = side === 0 ? pos : side === 2 ? pos : side === 1 ? w - 1 : 0, y = side === 0 ? 0 : side === 2 ? h - 1 : pos;
        const d = side === 0 ? 2 : side === 1 ? 3 : side === 2 ? 0 : 1;
        if (reserved.has(y * w + x)) continue;
        const x1 = x + DX[d], y1 = y + DY[d];
        if (!inb(x1, y1) || reserved.has(y1 * w + x1) || sol[y1 * w + x1]) continue;
        const local = new Map(), path = []; let nodes = 0;
        function searchPath(sx, sy, sh){
          local.clear(); path.length = 0; nodes = 0;
          const go = (cx, cy, hd, len) => {
            if (++nodes > 5000) return false;
            const k = cy * w + cx, ex = sol[k];
            let crossing = false;
            if (local.has(k)) {
              const lo = local.get(k); if (lo.t === 's' && lo.axis !== hd % 2 && !lo.x) crossing = 'self'; else return false;
            }
            if (ex) { if (ex.t !== 's' || ex.axis === hd % 2) return false; crossing = true; }
            if (reserved.has(k)) return false;
            const opts = [hd, (hd + 1) % 4, (hd + 3) % 4];
            if (crossing) opts.length = 1;
            else { if (r() < .5) opts.push(opts.shift()); if (r() < .3) opts.reverse(); }
            for (const nh of opts) {
              if (nh !== hd && crossing) continue;
              const ent = { x: cx, y: cy, hi: hd, ho: nh, cross: crossing };
              const prev = local.get(k);
              if (crossing === 'self') prev.x = true; else if (!crossing) local.set(k, { t: nh === hd ? 's' : 'c', axis: hd % 2 });
              path.push(ent);
              if (path.length >= goal) {
                const gx = cx + DX[nh], gy = cy + DY[nh], gk = gy * w + gx;
                if (inb(gx, gy) && !sol[gk] && !local.has(gk) && !reserved.has(gk) && !(gx === x && gy === y)) { done = { gx, gy, g: (nh + 2) % 4 }; return true; }
              }
              const nx = cx + DX[nh], ny = cy + DY[nh];
              if (inb(nx, ny) && !(nx === x && ny === y) && go(nx, ny, nh, len + 1)) return true;
              path.pop();
              if (crossing === 'self') prev.x = false; else if (!crossing) { if (prev) local.set(k, prev); else local.delete(k); }
            }
            return false;
          };
          return go(sx, sy, sh, 0);
        }
        searchPath(x1, y1, d);
        if (done) {
          // commit
          for (const e of path) {
            const k = e.y * w + e.x;
            if (e.cross) { sol[k].t = 'x'; sol[k].x = true; continue; }
            if (e.hi === e.ho) sol[k] = { t: 's', r: e.hi % 2, axis: e.hi % 2 };
            else { const a = (e.hi + 2) % 4, b = e.ho; sol[k] = { t: 'c', r: (a + 1) % 4 === b ? a : b, axis: -1 }; }
          }
          reserved.add(y * w + x); reserved.add(done.gy * w + done.gx);
          trains.push({ x, y, d, gx: done.gx, gy: done.gy, g: done.g });
          paths.push(path.map(e => e.y * w + e.x));
        }
      }
      if (!done) return null;
    }
    // stations on straight cells of each train (never on crossings)
    const nSt = Math.min(3, 1 + Math.floor(L / 18));
    for (let ti = 0; ti < nT; ti++) {
      const cand = paths[ti].filter(k => sol[k] && sol[k].t === 's').filter((k, i, a) => a.indexOf(k) === i);
      for (let n = 0; n < nSt && cand.length; n++) { const k = cand.splice(Math.floor(r() * cand.length), 1)[0]; sol[k].st = ti; sol[k].lock = true; }
    }
    // hints: some of the other pieces are already on the board
    const hintRate = Math.max(0, .45 - L / 130);
    const grid = new Array(w * h).fill(null), inv = { s: 0, c: 0, x: 0 };
    for (let k = 0; k < sol.length; k++) {
      const p = sol[k]; if (!p) continue;
      const q = { t: p.t, r: p.t === 'x' ? 0 : p.r };
      if (p.st != null) { q.st = p.st; q.lock = true; grid[k] = q; }
      else if (r() < hintRate) { q.lock = true; grid[k] = q; }
      else inv[p.t]++;
    }
    if (inv.s + inv.c + inv.x < Math.min(6, 3 + Math.floor(L / 5))) return null;
    // rocks on a share of the free cells
    const free = []; for (let k = 0; k < sol.length; k++) if (!sol[k] && !reserved.has(k)) free.push(k);
    for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [free[i], free[j]] = [free[j], free[i]]; }
    const rocks = Math.floor(free.length * Math.min(.38, .12 + L / 280));
    for (let i = 0; i < rocks; i++) grid[free[i]] = 'R';
    const answer = sol.map(p => p ? { t: p.t, r: p.t === 'x' ? 0 : p.r, st: p.st, lock: !!(grid[sol.indexOf(p)] && grid[sol.indexOf(p)].lock) } : null);
    for (let k = 0; k < answer.length; k++) { if (grid[k] === 'R') answer[k] = 'R'; else if (answer[k] && answer[k].st == null) delete answer[k].st; }
    const def = { L, w, h, trains, grid, inv, answer, pieces: inv.s + inv.c + inv.x };
    const res = run(def, answer);
    return res.ok ? def : null;
  }

  /* ---------- player moves ---------- */
  function create(L){
    const d = levelDef(L);
    return { lv: L, grid: JSON.parse(JSON.stringify(d.grid)), inv: Object.assign({}, d.inv), fails: 0, runs: 0, done: false, moves: 0 };
  }
  const endsAt = (d, x, y) => d.trains.some(t => (t.x === x && t.y === y) || (t.gx === x && t.gy === y));
  // orientation that links up with the most neighbors
  function autoR(d, s, x, y, type){
    let best = 0, bs = -99;
    const rots = type === 's' ? 2 : type === 'c' ? 4 : 1;
    for (let r = 0; r < rots; r++) {
      let sc = 0;
      for (const side of opens({ t: type, r })) {
        const nx = x + DX[side], ny = y + DY[side];
        if (nx < 0 || ny < 0 || nx >= d.w || ny >= d.h) { sc -= 1; continue; }
        const q = s.grid[ny * d.w + nx], face = (side + 2) % 4;
        let link = false;
        for (const t of d.trains) { if (t.x === nx && t.y === ny && t.d === face) link = true; if (t.gx === nx && t.gy === ny && t.g === face) link = true; }
        if (q && q !== 'R' && opens(q).includes(face)) link = true;
        sc += link ? 3 : (q === 'R' ? -2 : 0);
      }
      if (sc > bs) { bs = sc; best = r; }
    }
    return best;
  }
  function place(d, s, k, type){
    if (s.done || s.grid[k] || !(s.inv[type] > 0)) return false;
    const x = k % d.w, y = Math.floor(k / d.w);
    if (endsAt(d, x, y)) return false;
    s.grid[k] = { t: type, r: autoR(d, s, x, y, type) }; s.inv[type]--; s.moves++; return true;
  }
  function rotate(s, k){ const p = s.grid[k]; if (!p || p === 'R' || p.lock || p.t === 'x') return false; p.r = (p.r + 1) % (p.t === 's' ? 2 : 4); s.moves++; return true; }
  function remove(s, k){ const p = s.grid[k]; if (!p || p === 'R' || p.lock) return false; s.grid[k] = null; s.inv[p.t]++; s.moves++; return true; }
  function attempt(d, s){
    const res = run(d, s.grid); s.runs++;
    if (res.ok) s.done = true; else s.fails++;
    return res;
  }
  const stars = s => s.fails === 0 ? 3 : s.fails <= 2 ? 2 : 1;
  // first cell of the hidden answer that is missing or wrong (for the Hint button)
  function hintCell(d, s){
    for (let k = 0; k < d.answer.length; k++) {
      const a = d.answer[k]; if (!a || a === 'R') continue;
      const p = s.grid[k];
      if (!p || p.t !== a.t || (a.t !== 'x' && (p.r % (a.t === 's' ? 2 : 4)) !== a.r)) return k;
    }
    return -1;
  }

  /* ---------- solver used by the tests: sees only the puzzle, never d.answer ---------- */
  function solveOne(d){
    const t = d.trains[0], w = d.w, h = d.h;
    const st = new Set(); d.grid.forEach((p, k) => { if (p && p !== 'R' && p.st === 0) st.add(k); });
    const inv = Object.assign({}, d.inv), placed = new Map(); let nodes = 0;
    const out = d.grid.slice();
    const rec = (x, y, hd, vis) => {
      if (++nodes > 400000) return false;
      const nx = x + DX[hd], ny = y + DY[hd];
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) return false;
      if (nx === t.gx && ny === t.gy) { if ((hd + 2) % 4 !== t.g) return false; for (const k of st) if (!vis.has(k)) return false; return true; }
      const k = ny * w + nx, g = d.grid[k];
      if (g === 'R' || endsAt(d, nx, ny) || placed.has(k)) return false;
      if (g) {
        if (!opens(g).includes((hd + 2) % 4)) return false;
        const o = opens(g), nh = g.t === 'x' ? hd : (o[0] === (hd + 2) % 4 ? o[1] : o[0]);
        const v2 = new Set(vis); if (g.st === 0) v2.add(k);
        return rec(nx, ny, nh, v2);
      }
      if (st.has(k)) return false;
      for (const [type, nhs] of [['s', [hd]], ['c', [(hd + 1) % 4, (hd + 3) % 4]]]) {
        if (inv[type] <= 0) continue;
        for (const nh of nhs) {
          inv[type]--; placed.set(k, { t: type, hd, nh });
          if (rec(nx, ny, nh, vis)) return true;
          inv[type]++; placed.delete(k);
        }
      }
      return false;
    };
    if (!rec(t.x, t.y, t.d, new Set())) return null;
    for (const [k, v] of placed) {
      if (v.hd === v.nh) out[k] = { t: 's', r: v.hd % 2 };
      else { const a = (v.hd + 2) % 4, b = v.nh; out[k] = { t: 'c', r: (a + 1) % 4 === b ? a : b }; }
    }
    return out;
  }

  /* ---------- drawing ---------- */
  function drawTrack(g, p, cx, cy, u, col){
    g.strokeStyle = col || C.ink; g.lineCap = 'butt';
    const o = opens(p), half = u / 2;
    const pt = s => [cx + DX[s] * half, cy + DY[s] * half];
    const ties = (ax, ay, bx, by, n) => { for (let i = 0; i < n; i++) { const f = (i + .5) / n, x = ax + (bx - ax) * f, y = ay + (by - ay) * f, a = Math.atan2(by - ay, bx - ax) + Math.PI / 2; g.beginPath(); g.moveTo(x - Math.cos(a) * u * .17, y - Math.sin(a) * u * .17); g.lineTo(x + Math.cos(a) * u * .17, y + Math.sin(a) * u * .17); g.stroke(); } };
    g.lineWidth = Math.max(1.5, u * .04);
    const lines = p.t === 'x' ? [[0, 2], [1, 3]] : p.t === 's' ? [o] : null;
    if (lines) { for (const [a, b] of lines) { const A = pt(a), B = pt(b); ties(A[0], A[1], B[0], B[1], 4); g.lineWidth = u * .1; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.stroke(); g.lineWidth = Math.max(1.5, u * .04); } return; }
    const a = o[0], b = o[1], corner = [cx + (DX[a] + DX[b]) * half, cy + (DY[a] + DY[b]) * half];
    const A = pt(a), B = pt(b), a0 = Math.atan2(A[1] - corner[1], A[0] - corner[0]), a1 = Math.atan2(B[1] - corner[1], B[0] - corner[0]);
    let dd = a1 - a0; while (dd > Math.PI) dd -= 2 * Math.PI; while (dd < -Math.PI) dd += 2 * Math.PI;
    for (let i = 0; i < 4; i++) { const an = a0 + dd * (i + .5) / 4, x = corner[0] + Math.cos(an) * half, y = corner[1] + Math.sin(an) * half; g.beginPath(); g.moveTo(x - Math.cos(an) * u * .17, y - Math.sin(an) * u * .17); g.lineTo(x + Math.cos(an) * u * .17, y + Math.sin(an) * u * .17); g.stroke(); }
    g.lineWidth = u * .1; g.beginPath(); g.arc(corner[0], corner[1], half, a0, a0 + dd, dd < 0); g.stroke();
  }
  function drawTrainShape(g, x, y, u, col, ang, kind){
    g.save(); g.translate(x, y); g.rotate(ang);
    g.fillStyle = col; g.strokeStyle = C.ink; g.lineWidth = Math.max(2, u * .05); g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-u * .3, -u * .17); g.lineTo(u * .18, -u * .17); g.lineTo(u * .33, 0); g.lineTo(u * .18, u * .17); g.lineTo(-u * .3, u * .17); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }

  /* ---------- screen ---------- */
  const CSS = `.g-rail-builder .rb-tray{flex:none;display:flex;gap:6px;justify-content:center;padding:6px 8px 2px;flex-wrap:wrap}
.g-rail-builder .rb-t{display:flex;align-items:center;gap:6px;min-height:44px;padding:2px 12px 2px 6px;border:1.5px solid #d9d4c8;border-radius:10px;background:#fff;color:#1a1a1a;font:600 13px system-ui,sans-serif;cursor:pointer}
.g-rail-builder .rb-t.on{border-color:#1a1a1a;box-shadow:inset 0 0 0 1px #1a1a1a}
.g-rail-builder .rb-t:disabled{opacity:.4}
.g-rail-builder .rb-t canvas{width:32px;height:32px}
.g-rail-builder .rb-t b{font:700 15px Georgia,serif;font-variant-numeric:tabular-nums;min-width:12px}
.g-rail-builder .kit-stage{padding:6px}`;

  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit;
    const O = ctx.opts || {}, showHint = O.hint !== false, runSpeed = { slow: 2.8, normal: 5, fast: 9 }[O.speed] || 5;
    if (O.sound === false) ctx = Object.assign({}, ctx, { sfx(){} });
    let k = null, cv = null, d = null, s = null, tool = 's', raf = 0, last = 0, runAnim = null, sheet = null, rep = null, trayEl = null, mark = null, hintK = -1, hintT = 0, key = '', time = 0;
    const how = A.ui.howTo(el, { title: 'Rail Builder', key: 'rail-builder', steps: ['Pick a piece below, then tap an empty square to place it. It turns to join its neighbors. Tap a placed piece to turn it.', 'Every train must run from its start to the gate of the same color and pass each station of its color.', 'You only get the pieces shown in the tray. Rocks and the dark pieces cannot move.', 'Press Run to watch. Fewer failed runs means more stars.'] });
    function menu(){
      stop(); el.textContent = '';
      sheet = A.ui.levelSelect(el, { count: COUNT, save: ctx.save, cols: 6, title: 'Rail Builder', onPick: n => play(n) });
      how.show();
    }
    function stop(){
      cancelAnimationFrame(raf); raf = 0;
      if (rep) rep.close(); rep = null;
      if (sheet) sheet.destroy(); sheet = null;
      if (cv) cv.destroy(); cv = null;
      if (k) k.destroy(); k = null;
    }
    const save = () => ctx.save.set('run', { lv: s.lv, s });
    function play(L, fresh){
      stop(); el.textContent = '';
      d = levelDef(L);
      const run0 = ctx.save.get('run', null);
      s = !fresh && run0 && run0.lv === L && run0.s && !run0.s.done ? run0.s : create(L);
      runAnim = null; mark = null; hintK = -1; key = ''; tool = s.inv.s > 0 ? 's' : s.inv.c > 0 ? 'c' : 'x';
      k = kit.frame(el); k.root.classList.add('g-rail-builder');
      trayEl = document.createElement('div'); trayEl.className = 'rb-tray';
      k.root.insertBefore(trayEl, k.root.lastChild);
      cv = kit.canvas(k.stage, draw, d.w / d.h);
      cv.el.addEventListener('pointerdown', tap);
      last = performance.now(); raf = requestAnimationFrame(frame);
      info(true);
    }
    function tap(e){
      e.preventDefault();
      if (!s || s.done || runAnim || el.querySelector('.howto')) return;
      const p = cv.point(e), u = cv.w / d.w, x = Math.floor(p.x / u), y = Math.floor(p.y / u);
      if (x < 0 || y < 0 || x >= d.w || y >= d.h) return;
      const kk = y * d.w + x, cell = s.grid[kk]; mark = null;
      let ok = false;
      if (tool === 'e') ok = remove(s, kk);
      else if (cell && cell !== 'R') ok = rotate(s, kk);
      else if (!cell) ok = place(d, s, kk, tool);
      ctx.sfx(ok ? (cell && tool !== 'e' ? 'tap' : 'place') : 'bad');
      if (ok) { save(); info(); }
      cv.redraw();
    }
    function toolBtn(id, label, count){
      const b = document.createElement('button'); b.type = 'button'; b.className = 'rb-t' + (tool === id ? ' on' : ''); b.disabled = id !== 'e' && count < 1 && false;
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d'); g.scale(2, 2);
      if (id === 'e') { g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(9, 9); g.lineTo(23, 23); g.moveTo(23, 9); g.lineTo(9, 23); g.stroke(); }
      else drawTrack(g, { t: id, r: id === 'c' ? 1 : 1 }, 16, 16, 30);
      b.append(c, document.createTextNode(label));
      if (id !== 'e') { const n = document.createElement('b'); n.textContent = String(count); b.append(n); }
      b.onclick = () => { tool = id; ctx.sfx('tap'); info(true); };
      return b;
    }
    function info(force){
      const sig = JSON.stringify([s.inv, tool, s.fails, s.runs, !!runAnim]);
      k.stats([['Level', s.lv], ['Failed runs', s.fails], ['Pieces left', s.inv.s + s.inv.c + s.inv.x]]);
      if (sig === key && !force) return; key = sig;
      trayEl.textContent = '';
      trayEl.append(toolBtn('s', 'Straight', s.inv.s), toolBtn('c', 'Curve', s.inv.c));
      if (d.inv.x || d.answer.some(p => p && p.t === 'x')) trayEl.append(toolBtn('x', 'Cross', s.inv.x));
      trayEl.append(toolBtn('e', 'Pick up', 0));
      k.buttons([{ label: runAnim ? 'Running' : 'Run', primary: true, disabled: !!runAnim, onClick: go }, { label: 'Hint', onClick: hint, disabled: !!runAnim, hidden: !showHint }, { label: 'Clear', onClick: () => { if (runAnim) return; const b = s.lv; s = create(b); save(); mark = null; info(true); cv.redraw(); }, disabled: !!runAnim }, { label: 'Levels', onClick: menu }].filter(b => !b.hidden));
    }
    function hint(){
      hintK = hintCell(d, s); hintT = 1.6;
      k.note(hintK < 0 ? 'Everything matches. Press Run.' : 'A piece is missing or turned wrong here.');
      ctx.sfx('tap'); cv.redraw();
    }
    function go(){
      if (runAnim || s.done) return;
      const res = attempt(d, s); mark = null; hintK = -1; k.note('');
      runAnim = { res, t: 0, speed: runSpeed }; ctx.sfx('whoosh'); save(); info(true);
    }
    function ended(){
      const res = runAnim.res; runAnim = null;
      if (res.ok) {
        ctx.sfx('win'); ctx.save.set('run', null);
        const st = stars(s), all = ctx.save.get('lv.stars', {}); all[s.lv] = Math.max(all[s.lv] || 0, st); ctx.save.set('lv.stars', all);
        if (s.lv >= ctx.save.get('lv.unlocked', 1)) ctx.save.set('lv.unlocked', Math.min(COUNT, s.lv + 1));
        ctx.save.set('lv.cur', Math.min(COUNT, s.lv + 1));
        const buttons = [{ label: 'Levels', onClick: menu }];
        if (s.lv < COUNT) buttons.unshift({ label: 'Next level', primary: true, onClick: () => play(s.lv + 1, true) });
        rep = A.ui.report(el, { title: 'Level ' + s.lv + ' done', sub: st + (st === 1 ? ' star' : ' stars') + ' - ' + (s.fails ? s.fails + ' failed run' + (s.fails > 1 ? 's' : '') : 'first run'), stats: [['Trains', d.trains.length], ['Pieces placed', d.pieces], ['Failed runs', s.fails]], buttons });
      } else {
        ctx.sfx('lose'); mark = { x: res.x, y: res.y, why: res.why };
        k.note({ derail: 'The train left the track.', crash: 'Two trains crashed.', missed: 'A station was skipped.', loop: 'The train never arrived.' }[res.why]);
        save();
      }
      info(true); cv.redraw();
    }
    function frame(now){
      raf = requestAnimationFrame(frame);
      const dt = Math.min(.05, (now - last) / 1000); last = now; time += dt;
      if (hintT > 0) { hintT -= dt; if (hintT <= 0) { hintK = -1; } cv.redraw(); }
      if (!runAnim) return;
      runAnim.t += dt * runAnim.speed;
      const total = Math.max(...runAnim.res.trails.map(t => t.length)) - 1 + (runAnim.res.ok ? 0 : .4);
      if (runAnim.t >= total + .5) ended(); else cv.redraw();
    }
    function draw(g, w, h){
      const u = w / d.w;
      g.clearRect(0, 0, w, h); g.fillStyle = C.ground; g.fillRect(0, 0, w, h);
      g.strokeStyle = C.grid; g.lineWidth = 1; g.beginPath();
      for (let i = 0; i <= d.w; i++) { g.moveTo(i * u, 0); g.lineTo(i * u, d.h * u); }
      for (let j = 0; j <= d.h; j++) { g.moveTo(0, j * u); g.lineTo(d.w * u, j * u); }
      g.stroke();
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, d.h * u - 2);
      if (!s) return;
      for (let kk = 0; kk < s.grid.length; kk++) {
        const p = s.grid[kk], x = kk % d.w, y = Math.floor(kk / d.w), cx = (x + .5) * u, cy = (y + .5) * u;
        if (!p) continue;
        if (p === 'R') {
          g.fillStyle = C.rock; g.strokeStyle = C.ink; g.lineWidth = 2.5; g.lineJoin = 'round'; g.beginPath();
          g.moveTo(cx - u * .32, cy + u * .26); g.lineTo(cx - u * .2, cy - u * .24); g.lineTo(cx + u * .1, cy - u * .32); g.lineTo(cx + u * .32, cy - u * .04); g.lineTo(cx + u * .24, cy + u * .28); g.closePath(); g.fill(); g.stroke();
          continue;
        }
        if (p.st != null) { g.fillStyle = '#fff'; g.fillRect(x * u + 3, y * u + 3, u - 6, u - 6); g.strokeStyle = COLS[p.st]; g.lineWidth = 3; g.strokeRect(x * u + 3, y * u + 3, u - 6, u - 6); }
        else if (p.lock) { g.fillStyle = '#e4dfd2'; g.fillRect(x * u + 3, y * u + 3, u - 6, u - 6); }
        drawTrack(g, p, cx, cy, u, p.lock ? C.ink : '#3a3731');
        if (p.st != null) { g.fillStyle = COLS[p.st]; g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.rect(cx - u * .13, cy - u * .13, u * .26, u * .26); g.fill(); g.stroke(); }
      }
      d.trains.forEach((t, i) => {
        // depot: square with the exit side open; gate: ring
        let cx = (t.x + .5) * u, cy = (t.y + .5) * u;
        g.fillStyle = COLS[i]; g.strokeStyle = C.ink; g.lineWidth = 2.5; g.beginPath(); g.rect(cx - u * .34, cy - u * .34, u * .68, u * .68); g.fill(); g.stroke();
        g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx + DX[t.d] * u * .26, cy + DY[t.d] * u * .26); g.lineTo(cx - DY[t.d] * u * .14 - DX[t.d] * u * .1, cy + DX[t.d] * u * .14 - DY[t.d] * u * .1); g.lineTo(cx + DY[t.d] * u * .14 - DX[t.d] * u * .1, cy - DX[t.d] * u * .14 - DY[t.d] * u * .1); g.closePath(); g.fill();
        drawTrack(g, { t: 's', r: t.d % 2 }, cx + DX[t.d] * u * .5, cy + DY[t.d] * u * .5, u * .5, C.ink);
        cx = (t.gx + .5) * u; cy = (t.gy + .5) * u;
        g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, u * .34, 0, 7); g.fill(); g.stroke();
        g.strokeStyle = COLS[i]; g.lineWidth = u * .09; g.beginPath(); g.arc(cx, cy, u * .2, 0, 7); g.stroke();
        g.strokeStyle = C.ink; g.lineWidth = 2.5; g.beginPath(); g.arc(cx, cy, u * .34, 0, 7); g.stroke();
        g.fillStyle = '#fff'; g.fillRect(cx + DX[t.g] * u * .3 - u * .1, cy + DY[t.g] * u * .3 - u * .1, u * .2, u * .2);
        drawTrack(g, { t: 's', r: t.g % 2 }, cx + DX[t.g] * u * .5, cy + DY[t.g] * u * .5, u * .5, C.ink);
      });
      if (hintK >= 0) { g.strokeStyle = C.ink; g.lineWidth = 3.5; g.setLineDash([6, 4]); g.strokeRect((hintK % d.w) * u + 3, Math.floor(hintK / d.w) * u + 3, u - 6, u - 6); g.setLineDash([]); }
      if (runAnim) {
        runAnim.res.trails.forEach((tr, i) => {
          const f = Math.min(runAnim.t, tr.length - 1), a = Math.floor(f), b = Math.min(tr.length - 1, a + 1), q = f - a;
          if (runAnim.t >= tr.length - 1 + .15 && runAnim.res.ok) return;
          const ax = (tr[a][0] + .5) * u, ay = (tr[a][1] + .5) * u, bx = (tr[b][0] + .5) * u, by = (tr[b][1] + .5) * u;
          if (!runAnim.res.ok && runAnim.res.train === i && f >= tr.length - 1 && runAnim.t > tr.length - 1) { /* stopped at the failure */ }
          const ang = a === b ? Math.atan2(DY[d.trains[i].d], DX[d.trains[i].d]) : Math.atan2(by - ay, bx - ax);
          drawTrainShape(g, ax + (bx - ax) * q, ay + (by - ay) * q, u, COLS[i], ang);
        });
      }
      if (mark) {
        const cx = (mark.x + .5) * u, cy = (mark.y + .5) * u;
        g.strokeStyle = C.ink; g.lineWidth = Math.max(3, u * .08); g.lineCap = 'round'; g.beginPath();
        g.moveTo(cx - u * .28, cy - u * .28); g.lineTo(cx + u * .28, cy + u * .28); g.moveTo(cx + u * .28, cy - u * .28); g.lineTo(cx - u * .28, cy + u * .28); g.stroke();
      }
    }
    menu();
    return { destroy(){ stop(); how.close(); el.textContent = ''; } };
  }

  function cover(){
    let r = '<rect width="512" height="512" fill="#ece7da"/>';
    for (let i = 1; i < 5; i++) r += `<path d="M${i * 102.4} 0V512M0 ${i * 102.4}H512" stroke="#ddd6c5" stroke-width="3"/>`;
    const tie = (x, y, a) => { const c = Math.cos(a) * 24, s = Math.sin(a) * 24; return `<path d="M${x - c} ${y - s}L${x + c} ${y + s}" stroke="#1a1a1a" stroke-width="6"/>`; };
    let ties = ''; for (let i = 0; i < 6; i++) ties += tie(60 + i * 56, 154, Math.PI / 2);
    for (let i = 0; i < 4; i++) ties += tie(412 + 0, 150 + i * 0, 0);
    r += ties;
    r += '<path d="M10 154H360A96 96 0 0 1 456 250V360A96 96 0 0 1 360 456H190A60 60 0 0 1 130 396V330" fill="none" stroke="#1a1a1a" stroke-width="22" stroke-linecap="round"/>';
    r += '<path d="M10 154H360A96 96 0 0 1 456 250V360A96 96 0 0 1 360 456H190A60 60 0 0 1 130 396V330" fill="none" stroke="#faf8f3" stroke-width="7" stroke-dasharray="14 26"/>';
    r += '<rect x="20" y="104" width="70" height="100" fill="#c4503e" stroke="#1a1a1a" stroke-width="7"/>';
    r += '<path d="M180 120l60 0 28 34-28 34h-60z" fill="#3b6ea8" stroke="#1a1a1a" stroke-width="7" stroke-linejoin="round"/>';
    r += '<rect x="302" y="104" width="86" height="100" fill="#fff" stroke="#c4503e" stroke-width="9"/><rect x="333" y="136" width="26" height="26" fill="#c4503e" stroke="#1a1a1a" stroke-width="5"/>';
    r += '<circle cx="130" cy="290" r="58" fill="#fff" stroke="#1a1a1a" stroke-width="7"/><circle cx="130" cy="290" r="32" fill="none" stroke="#c4503e" stroke-width="14"/>';
    r += '<path d="M330 380l36-30 36 30-12 44h-48z" fill="#a59f92" stroke="#1a1a1a" stroke-width="6" stroke-linejoin="round"/>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade) { if (window.Arcade.css) window.Arcade.css(CSS); if (window.Arcade.kit && window.Arcade.kit.paper) window.Arcade.kit.paper.add('rail-builder'); }
  Arcade.register({
    id: 'rail-builder', title: 'Rail Builder', tagline: 'Lay track. Get every train home.', cat: 'puzzle',
    how: 'Lay straight, curved and crossing track with the pieces you are given so each train runs from its start to the gate of its color and stops at its stations on the way. 90 levels, from one train to three.',
    colors: ['#3b6ea8', '#17304f'], kind: 'solo', modes: [],
    options: [
      { id: 'hint', label: 'Hint button', hint: 'Shows a Hint button that points at a wrong or missing piece', type: 'toggle', default: true },
      { id: 'speed', label: 'Train speed', hint: 'How fast the trains run when you press Run', type: 'select', choices: [{ v: 'slow', label: 'Slow' }, { v: 'normal', label: 'Normal' }, { v: 'fast', label: 'Fast' }], default: 'normal' },
      { id: 'sound', label: 'Sound', hint: 'Placing and running sounds', type: 'toggle', default: true }
    ],
    cover, mount,
    sim: { COUNT, DX, DY, opens, run, levelDef, create, place, rotate, remove, attempt, stars, hintCell, solveOne, endsAt }
  });
})();
