/* Paint Turf: everyone paints the tiles they walk over. Repainting a tile steals it. When the clock runs out the biggest patch wins.
   Fixed step, cell to cell movement; the state is one flat array of tiles. Power-ups: dash, splash, freeze. */
(function(){
  'use strict';
  const W = 13, H = 17, BASE = 4.4, WALL = 9, NONE = 8;
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  const COLORS = ['#3b6ea8', '#c4503e', '#4d8a5c', '#d67d2c'], TINT = ['#bcd0e6', '#ebc0b8', '#bddac5', '#f0d0ab'], NAMES = ['Blue', 'Red', 'Green', 'Orange'];
  const SPAWN = [[0, 0], [W - 1, H - 1], [W - 1, 0], [0, H - 1]];
  const PUN = ['D', 'P', 'F'], PUCOL = ['#e3b23c', '#76589e', '#2f8c88'];
  const ix = (x, y) => y * W + x;
  const oob = (x, y) => x < 0 || y < 0 || x >= W || y >= H;
  const MAPS = {
    open: [],
    pillars: (() => { const o = []; for (let x = 2; x < W; x += 4) for (let y = 2; y < H; y += 4) o.push([x, y]); return o; })(),
    walls: (() => { const o = []; for (let i = 0; i < 4; i++) { o.push([2 + i, 4], [W - 3 - i, 4], [2 + i, H - 5], [W - 3 - i, H - 5]); } for (let i = 0; i < 5; i++) o.push([6, 6 + i]); o.push([3, 8], [W - 4, 8]); return o; })()
  };
  function rnd(s){ s.rs = (Math.imul(s.rs, 1664525) + 1013904223) >>> 0; return s.rs / 4294967296; }
  const minds = new WeakMap();
  const cellOf = r => r.m > .5 ? [r.x + r.dx, r.y + r.dy] : [r.x, r.y];
  const speedOf = r => BASE * (r.v || 1) * (r.sp > 0 ? 1.55 : 1);

  function paint(s, p, x, y){
    if (oob(x, y)) return;
    const c = ix(x, y), old = s.t[c];
    if (old === WALL || old === p) return;
    if (!s.steal && old < 4) return;
    if (old < 4) s.cn[old]--;
    s.t[c] = p; s.cn[p]++;
  }
  function setRound(s){
    s.t = new Array(W * H).fill(NONE);
    MAPS[s.map].forEach(([x, y]) => { s.t[ix(x, y)] = WALL; });
    s.cn = s.pl.map(() => 0);
    s.pl = s.pl.map((_, i) => ({ x: SPAWN[i][0], y: SPAWN[i][1], dx: 0, dy: 0, m: 0, d: -1, f: 2, sp: 0, fz: 0, v: s.spd }));
    s.pl.forEach((r, i) => paint(s, i, r.x, r.y));
    s.pu = []; s.pt = 3; s.left = s.len; s.phase = 'count'; s.cd = 3; s.th = [s.cn.slice()]; s.ts = 3;
  }
  function init(players, opts){
    opts = opts || {};
    const s = { spd: { slow: .8, normal: 1, fast: 1.25 }[opts.speed] || 1, steal: opts.steal !== false, items: opts.items !== false, n: players.length, len: +opts.time || 60, rounds: +opts.rounds || 1, map: MAPS[opts.map] ? opts.map : 'pillars', rs: 777 + players.length * 31, round: 1, sc: players.map(() => 0), tot: players.map(() => 0), last: -1, phase: 'count', cd: 0, left: 0, pt: 0, ts: 0, names: players.map((p, i) => p.name || NAMES[i]), pl: players.map(() => ({})), t: [], cn: [], pu: [], th: [] };
    if (opts.map === 'rotate') s.map = 'pillars';
    setRound(s);
    return s;
  }
  function action(s, p, a){
    const r = s.pl[p];
    if (!r || !a || a.k !== 'in' || s.phase === 'over' || !(a.d >= -1 && a.d <= 3) || r.d === a.d) return null;
    r.d = a.d; return s;
  }
  function arrive(s, p, r){
    paint(s, p, r.x, r.y);
    const k = s.pu.findIndex(u => u[0] === r.x && u[1] === r.y);
    if (k < 0) return;
    const type = s.pu[k][2]; s.pu.splice(k, 1); s.ev = (s.ev || 0) + 1;
    if (type === 0) r.sp = 5;
    else if (type === 1) { for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) if (Math.abs(dx) + Math.abs(dy) <= 3) paint(s, p, r.x + dx, r.y + dy); }
    else s.pl.forEach((o, i) => { if (i !== p) o.fz = 1.6; });
  }
  function move(s, p, r, dt){
    if (r.fz > 0) { r.fz -= dt; return; }
    let left = speedOf(r) * dt;
    for (let g = 0; g < 6 && left > 1e-9; g++) {
      if (r.m > 0) {
        if (r.d >= 0 && DX[r.d] === -r.dx && DY[r.d] === -r.dy && (r.dx || r.dy)) { r.x += r.dx; r.y += r.dy; r.dx = -r.dx; r.dy = -r.dy; r.m = 1 - r.m; r.f = r.d; }
        const need = 1 - r.m;
        if (left < need) { r.m += left; return; }
        left -= need; r.x += r.dx; r.y += r.dy; r.m = 0; r.dx = 0; r.dy = 0; arrive(s, p, r);
        continue;
      }
      if (r.d < 0) return;
      r.f = r.d;
      const nx = r.x + DX[r.d], ny = r.y + DY[r.d];
      if (oob(nx, ny) || s.t[ix(nx, ny)] === WALL) return;
      r.dx = DX[r.d]; r.dy = DY[r.d]; r.m = 1e-6;
    }
  }
  function endRound(s){
    const top = Math.max(...s.cn), who = s.cn.map((v, i) => v === top ? i : -1).filter(i => i >= 0);
    s.last = who.length === 1 ? who[0] : -1;
    if (s.last >= 0) s.sc[s.last]++;
    s.cn.forEach((v, i) => { s.tot[i] += v; });
    s.phase = 'between'; s.cd = 2.4;
  }
  function tick(s, dt){
    if (s.phase === 'over') return;
    if (s.phase === 'count') { s.cd -= dt; if (s.cd <= 0) s.phase = 'play'; return; }
    if (s.phase === 'between') {
      s.cd -= dt;
      if (s.cd > 0) return;
      if (s.round >= s.rounds) { s.phase = 'over'; return; }
      s.round++; setRound(s); return;
    }
    s.left -= dt;
    s.pl.forEach((r, i) => { if (r.sp > 0) r.sp -= dt; move(s, i, r, dt); });
    s.pt -= dt;
    if (s.pt <= 0 && s.items && s.pu.length < 3) {
      s.pt = 4.5 + rnd(s) * 3;
      for (let tries = 0; tries < 20; tries++) {
        const x = Math.floor(rnd(s) * W), y = Math.floor(rnd(s) * H);
        if (s.t[ix(x, y)] !== WALL && !s.pu.some(u => u[0] === x && u[1] === y) && !s.pl.some(r => r.x === x && r.y === y)) { s.pu.push([x, y, Math.floor(rnd(s) * 3)]); break; }
      }
    }
    if ((s.ts -= dt) <= 0) { s.ts += 3; s.th.push(s.cn.slice()); }
    if (s.left <= 0) { s.left = 0; s.th.push(s.cn.slice()); endRound(s); }
  }
  function result(s){
    if (s.phase !== 'over') return null;
    const key = i => s.sc[i] * 1000 + s.tot[i], top = Math.max(...s.sc.map((_, i) => key(i))), who = s.sc.map((_, i) => key(i) === top ? i : -1).filter(i => i >= 0);
    const pct = i => Math.round(s.cn[i] * 100 / free(s));
    return { winner: who.length === 1 ? who[0] : null, draw: who.length > 1, text: who.length > 1 ? 'Dead even' : s.names[who[0]] + ' wins with ' + (s.rounds > 1 ? s.sc[who[0]] + ' rounds' : pct(who[0]) + '%'), scores: s.rounds > 1 ? s.sc.slice() : s.cn.slice() };
  }
  const free = s => s.t.reduce((n, v) => n + (v === WALL ? 0 : 1), 0);

  /* ---------- bots ---------- */
  function think(s, p, diff){
    const r = s.pl[p], [cx, cy] = cellOf(r);
    const gain = (c, simp) => { const v = s.t[c]; return v === WALL ? -9 : v === p ? 0 : v === NONE ? 3 : (diff >= 4 ? 3.4 : 2.6); };
    const open = [0, 1, 2, 3].filter(d => { const x = cx + DX[d], y = cy + DY[d]; return !oob(x, y) && s.t[ix(x, y)] !== WALL; });
    if (!open.length) return -1;
    if (diff === 1) {
      if (Math.random() < .12) return -1;
      if (open.includes(r.d) && Math.random() > .22) return r.d;
      return open[Math.floor(Math.random() * open.length)];
    }
    if (diff === 5) {
      // look a few steps ahead for the path that repaints the most, never walking back on itself
      let best = open[0], bv = -1e9;
      const seen = new Set();
      const dfs = (x, y, depth, back, acc, first) => {
        if (depth === 0) { if (acc > bv || (acc === bv && Math.random() < .3)) { bv = acc; best = first; } return; }
        let any = false;
        for (let d = 0; d < 4; d++) {
          if (d === back) continue;
          const nx = x + DX[d], ny = y + DY[d];
          if (oob(nx, ny) || s.t[ix(nx, ny)] === WALL) continue;
          const c = ix(nx, ny), fresh = !seen.has(c); any = true;
          let v = fresh ? gain(c) : 0;
          if (fresh && s.pu.some(u => u[0] === nx && u[1] === ny)) v += 4;
          if (first >= 0 && d === (back + 2) % 4) v += .0;
          seen.add(c); dfs(nx, ny, depth - 1, (d + 2) % 4, acc + v - (depth > 4 && d !== (back + 2) % 4 ? 0 : 0), first < 0 ? d : first); if (fresh) seen.delete(c);
        }
        if (!any) { if (acc > bv) { bv = acc; best = first; } }
      };
      seen.add(ix(cx, cy));
      dfs(cx, cy, 8, (r.f + 2) % 4, 0, -1);
      // when everything near is already mine, head for the closest unpainted or enemy tile
      if (bv <= 0.01) return toward(s, p, cx, cy, diff, true);
      return best;
    }
    const d3 = toward(s, p, cx, cy, diff, false);
    if (diff === 2 && Math.random() < .2) return open[Math.floor(Math.random() * open.length)];
    return d3;
  }
  // first step of the shortest path to the best nearby tile
  function toward(s, p, cx, cy, diff, any){
    const prev = new Int16Array(W * H).fill(-1), dist = new Int16Array(W * H).fill(-1), q = [[cx, cy]], first = new Int8Array(W * H).fill(-1);
    dist[ix(cx, cy)] = 0;
    let best = -1, bv = -1e9;
    for (let h = 0; h < q.length; h++) {
      const [x, y] = q[h], c = ix(x, y), dd = dist[c];
      if (h > 0) {
        const t = s.t[c];
        let v = t === NONE ? 3 : t !== p ? (diff >= 4 ? 3.4 : 2.6) : 0;
        if (diff >= 3 && s.pu.some(u => u[0] === x && u[1] === y)) v += diff >= 4 ? 5 : 3;
        const sc = v - dd * (diff >= 4 ? .9 : 1.1) + (diff >= 4 && first[c] === s.pl[p].f ? .8 : 0) + (diff === 3 ? Math.random() * .6 : 0);
        if (v > 0 && sc > bv) { bv = sc; best = c; }
        if (v > 0 && dd > 14) break;
      }
      for (let d = 0; d < 4; d++) {
        const nx = x + DX[d], ny = y + DY[d];
        if (oob(nx, ny)) continue;
        const n = ix(nx, ny);
        if (s.t[n] === WALL || dist[n] >= 0) continue;
        dist[n] = dd + 1; first[n] = h === 0 ? d : first[c]; q.push([nx, ny]);
      }
    }
    return best >= 0 ? first[best] : -1;
  }
  function ai(s, p, diff){
    const r = s.pl[p];
    if (s.phase !== 'play' || !r || r.fz > 0) return null;
    let m = minds.get(s); if (!m) minds.set(s, m = {});
    if (m.round !== s.round) { m.round = s.round; m.next = []; }
    diff = diff || 3;
    const now = s.len - s.left;
    if ((m.next[p] || 0) > now) return null;
    m.next[p] = now + [.42, .26, .14, .08, .04][diff - 1] * (.7 + Math.random() * .6);
    const d = think(s, p, diff);
    return d !== r.d ? { k: 'in', d } : null;
  }

  /* ---------- screen ---------- */
  const CSS = `.g-paint-turf .pt-pads{flex:none;display:flex;flex-wrap:wrap;justify-content:center;gap:6px 18px;padding:2px 8px calc(8px + env(safe-area-inset-bottom))}
.g-paint-turf .pt-dp{display:grid;grid-template-columns:repeat(3,var(--bs,50px));grid-template-rows:repeat(2,var(--bs,50px));gap:3px}
.g-paint-turf .pt-dp button{border:2px solid var(--c);border-radius:10px;background:#fff;color:#1a1a1a;font:700 20px/1 system-ui,sans-serif;touch-action:none;cursor:pointer;padding:0}
.g-paint-turf .pt-dp button.down{background:var(--c);color:#fff}`;
  const KEYSETS = [
    { dirs: { KeyW: 0, KeyD: 1, KeyS: 2, KeyA: 3 }, label: 'WASD' },
    { dirs: { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 }, label: 'Arrow keys' },
    { dirs: { KeyI: 0, KeyL: 1, KeyK: 2, KeyJ: 3 }, label: 'IJKL' },
    { dirs: { Numpad8: 0, Numpad6: 1, Numpad5: 2, Numpad4: 3 }, label: 'Numpad 8 4 5 6' }
  ];
  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit;
    const k = kit.frame(el); k.root.classList.add('g-paint-turf');
    const pads = document.createElement('div'); pads.className = 'pt-pads'; k.root.append(pads);
    let s = null, prev = null, got = 0, raf = 0, bursts = [], reported = false, built = 0;
    const local = ctx.me < 0;
    const mine = local ? ctx.players.map((p, i) => p.bot ? -1 : i).filter(i => i >= 0) : [ctx.me];
    const send = (p, d) => { const a = { k: 'in', d }; if (local) ctx.send(a, p); else ctx.send(a); };
    const held = {};
    const setDir = (p, key, down) => {
      const h = held[p] || (held[p] = []), i = h.indexOf(key);
      if (down && i < 0) h.push(key); else if (!down && i >= 0) h.splice(i, 1);
      send(p, h.length ? h[h.length - 1] : -1);
    };
    const unkeys = kit.keys((_, down, e) => {
      const c = e.code;
      if (local) mine.forEach((p, n) => { const st = KEYSETS[n]; if (st && st.dirs[c] != null) setDir(p, st.dirs[c], down); });
      else { const d = KEYSETS[0].dirs[c] != null ? KEYSETS[0].dirs[c] : KEYSETS[1].dirs[c]; if (d != null) setDir(ctx.me, d, down); }
    });
    // swipe anywhere (one player on this screen): steer toward the swipe, lift to stop
    let sw = null;
    k.stage.style.touchAction = 'none';
    k.stage.addEventListener('pointerdown', e => { sw = { x: e.clientX, y: e.clientY, d: -1 }; });
    k.stage.addEventListener('pointermove', e => {
      if (!sw || mine.length !== 1) return;
      const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 14) return;
      const d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
      if (d !== sw.d) { sw.d = d; send(mine[0], d); }
      sw.x = e.clientX; sw.y = e.clientY;
    });
    const swEnd = () => { if (sw && sw.d >= 0 && mine.length === 1 && !(held[mine[0]] || []).length) send(mine[0], -1); sw = null; };
    addEventListener('pointerup', swEnd);
    function buildPads(){
      if (built) return; built = 1;
      if (mine.length > 2) { pads.style.display = 'grid'; pads.style.gridTemplateColumns = 'repeat(2,auto)'; }
      const bs = mine.length > 2 ? 34 : 54;
      for (const p of mine) {
        const dp = document.createElement('div'); dp.className = 'pt-dp'; dp.style.setProperty('--c', COLORS[p]); dp.style.setProperty('--bs', bs + 'px');
        const cell = (d, label, col, row) => {
          const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.style.gridColumn = col; b.style.gridRow = row;
          b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('down'); setDir(p, d, true); });
          const off = () => { if (b.classList.contains('down')) { b.classList.remove('down'); setDir(p, d, false); } };
          b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
          dp.append(b);
        };
        cell(0, '↑', 2, 1); cell(3, '←', 1, 2); cell(2, '↓', 2, 2); cell(1, '→', 3, 2);
        pads.append(dp);
      }
    }
    const cv = kit.canvas(k.stage, (g, w, h) => {
      if (!s) return;
      const bar = 10, u = Math.min(w / W, (h - bar) / H), ox = (w - u * W) / 2, oy = bar + (h - bar - u * H) / 2, now = performance.now(), age = Math.min(.08, (now - got) / 1000);
      g.fillStyle = '#fff'; g.fillRect(ox, oy, u * W, u * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const v = s.t[ix(x, y)], X = ox + x * u, Y = oy + y * u;
        if (v === WALL) { g.fillStyle = '#4a4741'; g.fillRect(X, Y, u, u); g.fillStyle = '#6a665d'; g.fillRect(X + u * .1, Y + u * .1, u * .8, u * .2); continue; }
        if (v < 4) { g.fillStyle = TINT[v]; g.fillRect(X, Y, u, u); g.fillStyle = COLORS[v]; g.globalAlpha = .55; g.fillRect(X + u * .4, Y + u * .4, u * .2, u * .2); g.globalAlpha = 1; }
      }
      g.strokeStyle = '#d9d4c8'; g.lineWidth = 1; g.beginPath();
      for (let x = 0; x <= W; x++) { g.moveTo(ox + x * u, oy); g.lineTo(ox + x * u, oy + u * H); }
      for (let y = 0; y <= H; y++) { g.moveTo(ox, oy + y * u); g.lineTo(ox + u * W, oy + y * u); }
      g.stroke();
      for (const [x, y, t] of s.pu) {
        const X = ox + x * u, Y = oy + y * u, bob = Math.sin(now / 220 + x) * u * .04;
        g.fillStyle = '#fff'; g.fillRect(X + u * .14, Y + u * .14 + bob, u * .72, u * .72); g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.strokeRect(X + u * .14, Y + u * .14 + bob, u * .72, u * .72);
        g.fillStyle = PUCOL[t]; g.fillRect(X + u * .26, Y + u * .26 + bob, u * .48, u * .48);
        g.fillStyle = '#1a1a1a'; g.font = '700 ' + Math.round(u * .38) + 'px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(PUN[t], X + u / 2, Y + u / 2 + 1 + bob);
      }
      s.pl.forEach((r, i) => {
        const f = r.m > 0 && r.fz <= 0 ? Math.min(1, r.m + speedOf(r) * age) : 0, X = ox + (r.x + r.dx * f) * u, Y = oy + (r.y + r.dy * f) * u;
        if (r.sp > 0) { g.fillStyle = COLORS[i]; g.globalAlpha = .35; g.fillRect(X + u * .12 - r.dx * u * .35, Y + u * .12 - r.dy * u * .35, u * .76, u * .76); g.globalAlpha = 1; }
        g.fillStyle = COLORS[i]; g.fillRect(X + u * .1, Y + u * .1, u * .8, u * .8); g.strokeStyle = '#1a1a1a'; g.lineWidth = 2.5; g.strokeRect(X + u * .1, Y + u * .1, u * .8, u * .8);
        const cx = X + u / 2 + DX[r.f] * u * .2, cy = Y + u / 2 + DY[r.f] * u * .2;
        g.fillStyle = '#fff'; g.fillRect(cx - u * .12, cy - u * .12, u * .24, u * .24); g.strokeRect(cx - u * .12, cy - u * .12, u * .24, u * .24);
        if (r.fz > 0) { g.strokeStyle = '#2f8c88'; g.lineWidth = 3; g.setLineDash([4, 3]); g.strokeRect(X + 1, Y + 1, u - 2, u - 2); g.setLineDash([]); }
      });
      bursts = bursts.filter(b => now - b.t < 400);
      for (const b of bursts) {
        const t = (now - b.t) / 400; g.strokeStyle = b.c; g.lineWidth = 3; g.globalAlpha = 1 - t;
        const rr = u * (.6 + t * (b.big ? 3 : 1.4)); g.strokeRect(ox + (b.x + .5) * u - rr, oy + (b.y + .5) * u - rr, rr * 2, rr * 2); g.globalAlpha = 1;
      }
      g.strokeStyle = '#1a1a1a'; g.lineWidth = 3; g.strokeRect(ox, oy, u * W, u * H);
      // clock bar
      g.fillStyle = '#e4dfd2'; g.fillRect(0, 0, w, 6); g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, w * Math.max(0, s.left - (s.phase === 'play' ? age : 0)) / s.len, 6);
      const banner = (big, lines, color) => {
        const bh = u * (2.4 + lines.length * .85);
        g.fillStyle = 'rgba(250,248,243,.95)'; g.fillRect(ox, h / 2 - bh / 2, u * W, bh); g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.strokeRect(ox, h / 2 - bh / 2, u * W, bh);
        g.fillStyle = color || '#1a1a1a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 ' + Math.round(u * 1.3) + 'px Georgia,serif'; g.fillText(big, w / 2, h / 2 - bh / 2 + u * 1.05);
        lines.forEach((l, n) => { g.fillStyle = l.c || '#1a1a1a'; g.font = '600 ' + Math.round(u * .62) + 'px system-ui,sans-serif'; g.fillText(l.t, w / 2, h / 2 - bh / 2 + u * 2.1 + n * u * .85); });
      };
      if (s.phase === 'count') {
        const rows = (local ? mine : [ctx.me]).map((p, n) => ({ t: NAMES[p] + ':  ' + (local ? KEYSETS[n].label : 'WASD, arrows or swipe'), c: COLORS[p] }));
        banner(s.cd > 1 ? (s.rounds > 1 ? 'Round ' + s.round : 'Paint it') : String(Math.max(1, Math.ceil(s.cd))), rows, null);
      } else if (s.phase === 'between' || s.phase === 'over') banner(s.last >= 0 ? NAMES[s.last] + ' takes it' : 'Tie', [{ t: s.cn.map((v, i) => NAMES[i] + ' ' + Math.round(v * 100 / free(s)) + '%').join('   ') }], s.last >= 0 ? COLORS[s.last] : null);
    }, (W + .4) / (H + 1));
    const loop = () => { raf = requestAnimationFrame(loop); cv.redraw(); };
    raf = requestAnimationFrame(loop);
    ctx.onState((st) => {
      prev = s; s = st; got = performance.now(); buildPads();
      const fr = free(s);
      k.stats(s.cn.map((v, i) => [!local && i === ctx.me ? 'You' : String(ctx.name(i)).slice(0, 10), Math.round(v * 100 / fr) + '%']));
      k.note(s.phase === 'play' ? Math.ceil(s.left) + ' s left' + (s.rounds > 1 ? '  |  Round ' + s.round + ' of ' + s.rounds : '') : '');
      if (prev && prev.round === s.round && prev.phase === 'play') {
        if ((s.ev || 0) > (prev.ev || 0)) { ctx.sfx('good'); s.pl.forEach((r, i) => { if (r.sp > prev.pl[i].sp || (r.fz === 0 && prev.pl[i].fz === 0)) { } }); s.pl.forEach((r, i) => bursts.push({ x: r.x, y: r.y, c: COLORS[i], t: got, big: true })); }
        if (Math.floor(s.left) !== Math.floor(prev.left) && s.left < 4 && s.left > 0) ctx.sfx('tick');
      }
      if (prev && prev.phase === 'count' && s.phase === 'play') ctx.sfx('place');
      if (prev && prev.phase !== 'between' && s.phase === 'between') ctx.sfx(s.last >= 0 && (local || s.last === ctx.me) ? 'win' : 'bad');
      if (s.phase === 'over' && !reported) {
        reported = true; const r = result(s);
        if (!local && r.winner === ctx.me) ctx.save.set('wins', ctx.save.get('wins', 0) + 1);
        const hist = s.th;
        A.ui.report(el, { title: r.text, series: hist.length > 3 ? s.cn.map((_, i) => ({ name: ctx.name(i), color: COLORS[i], data: hist.map(c => Math.round(c[i] * 100 / fr)) })) : [], xLabel: 'Time', yLabel: 'Percent painted', stats: [['Painted', Math.round(s.cn[local ? 0 : ctx.me] * 100 / fr) + '%'], ['Your match wins', ctx.save.get('wins', 0)]] });
      }
    });
    return { destroy(){ cancelAnimationFrame(raf); unkeys(); removeEventListener('pointerup', swEnd); cv.destroy(); k.destroy(); } };
  }

  function cover(){
    const tile = (x, y, c) => `<rect x="${x * 64}" y="${y * 64}" width="64" height="64" fill="${c}"/>`;
    let t = '';
    const map = ['bbbbxrrr', 'bbbbbrrr', 'bbbbbbrr', 'bbbbxrrr', 'ggggoorr', 'ggxgoooo', 'gggggooo', 'ggggxooo'];
    const col = { b: '#bcd0e6', r: '#ebc0b8', g: '#bddac5', o: '#f0d0ab' };
    map.forEach((row, y) => [...row].forEach((c, x) => { t += c === 'x' ? tile(x, y, '#4a4741') : tile(x, y, col[c]); }));
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>' + t +
      '<path d="M0 0H512V512H0Z" fill="none" stroke="#1a1a1a" stroke-width="10"/>' +
      '<rect x="68" y="196" width="56" height="56" fill="#3b6ea8" stroke="#1a1a1a" stroke-width="8"/><rect x="388" y="68" width="56" height="56" fill="#c4503e" stroke="#1a1a1a" stroke-width="8"/><rect x="68" y="388" width="56" height="56" fill="#4d8a5c" stroke="#1a1a1a" stroke-width="8"/><rect x="388" y="388" width="56" height="56" fill="#d67d2c" stroke="#1a1a1a" stroke-width="8"/></svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade && window.Arcade.css) window.Arcade.css(CSS);
  Arcade.register({
    id: 'paint-turf', title: 'Paint Turf', tagline: 'Paint more ground than the rest.', cat: 'arcade',
    how: 'Walk over tiles to paint them in your color. Walking over someone else\'s tiles steals them. Grab D for a speed burst, P to splash paint around you and F to freeze the others for a moment. Biggest patch when the clock ends wins.',
    colors: ['#4d8a5c', '#1d3a26'], kind: 'realtime', players: { min: 2, max: 4 }, modes: ['ai', 'local', 'party'],
    options: [
      { id: 'time', label: 'Round time', type: 'select', choices: [{ v: 45, label: '45 seconds' }, { v: 60, label: '60 seconds' }, { v: 90, label: '90 seconds' }], default: 60 },
      { id: 'rounds', label: 'Rounds', type: 'select', choices: [{ v: 1, label: '1' }, { v: 3, label: '3' }, { v: 5, label: '5' }], default: 1 },
      { id: 'speed', label: 'Speed', hint: 'How fast everyone walks', type: 'select', choices: [{ v: 'slow', label: 'Relaxed' }, { v: 'normal', label: 'Normal' }, { v: 'fast', label: 'Quick' }], default: 'normal' },
      { id: 'steal', label: 'Steal tiles', hint: 'Walking over a tile someone else painted takes it. Off means painted tiles stay put', type: 'toggle', default: true },
      { id: 'items', label: 'Power-ups', hint: 'Dash, splash and freeze pick-ups appear on the map', type: 'toggle', default: true },
      { id: 'map', label: 'Map', type: 'select', choices: [{ v: 'pillars', label: 'Pillars' }, { v: 'open', label: 'Open' }, { v: 'walls', label: 'Walls' }], default: 'pillars' }
    ],
    init, action, tick, ai, result, cover, mount, W, H
  });
})();
