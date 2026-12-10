/* Grid Tag: chase and tag in a maze. One player is the hunter. Touch a runner and you swap: they become the hunter, you get a head start.
   Every second you spend as a runner scores. Power-ups: sprint and freeze. Fixed step, cell to cell movement, seeded maze. */
(function(){
  'use strict';
  const W = 15, H = 19, RUN = 4, HUNT = 4.35, TAGD = .72;
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  const COLORS = ['#3b6ea8', '#c4503e', '#4d8a5c', '#d67d2c'], NAMES = ['Blue', 'Red', 'Green', 'Orange'];
  const SPAWN = [[1, 1], [W - 2, H - 2], [W - 2, 1], [1, H - 2]];
  const ix = (x, y) => y * W + x;
  const oob = (x, y) => x < 0 || y < 0 || x >= W || y >= H;
  function rnd(s){ s.rs = (Math.imul(s.rs, 1664525) + 1013904223) >>> 0; return s.rs / 4294967296; }
  const minds = new WeakMap();
  const cellOf = r => r.m > .5 ? [r.x + r.dx, r.y + r.dy] : [r.x, r.y];
  const posOf = r => [r.x + r.dx * r.m, r.y + r.dy * r.m];

  function makeMaze(s){
    const t = new Array(W * H).fill(1), cw = (W - 1) / 2, ch = (H - 1) / 2, seen = new Array(cw * ch).fill(false), stack = [[0, 0]];
    seen[0] = true; t[ix(1, 1)] = 0;
    while (stack.length) {
      const [cx, cy] = stack[stack.length - 1], opts = [];
      for (let d = 0; d < 4; d++) { const nx = cx + DX[d], ny = cy + DY[d]; if (nx >= 0 && ny >= 0 && nx < cw && ny < ch && !seen[ny * cw + nx]) opts.push(d); }
      if (!opts.length) { stack.pop(); continue; }
      const d = opts[Math.floor(rnd(s) * opts.length)], nx = cx + DX[d], ny = cy + DY[d];
      seen[ny * cw + nx] = true; t[ix(2 * nx + 1, 2 * ny + 1)] = 0; t[ix(cx * 2 + 1 + DX[d], cy * 2 + 1 + DY[d])] = 0;
      stack.push([nx, ny]);
    }
    // knock out some walls so there are loops to run around
    const cand = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      if (t[ix(x, y)] !== 1) continue;
      const a = !t[ix(x - 1, y)] && !t[ix(x + 1, y)] && t[ix(x, y - 1)] && t[ix(x, y + 1)], b = !t[ix(x, y - 1)] && !t[ix(x, y + 1)] && t[ix(x - 1, y)] && t[ix(x + 1, y)];
      if (a || b) cand.push(ix(x, y));
    }
    for (let i = 0; i < Math.floor(cw * ch * .4) && cand.length; i++) t[cand.splice(Math.floor(rnd(s) * cand.length), 1)[0]] = 0;
    return t;
  }
  function init(players, opts){
    opts = opts || {};
    const s = { n: players.length, len: +opts.time || 90, rs: 31337 + players.length * 17, phase: 'count', cd: 3, left: 0, it: 0, fr: players.map(() => 0), tg: players.map(() => 0), th: [], ts: 3, last: -1, names: players.map((p, i) => p.name || NAMES[i]), pl: [], t: [], pu: [], pt: 4, pw: opts.items !== false, hm: { slow: .85, normal: 1, fast: 1.12 }[opts.hunter] || 1, gr: { short: .5, normal: 1, long: 1.6 }[opts.grace] || 1 };
    s.t = makeMaze(s); s.left = s.len;
    s.it = Math.floor(rnd(s) * s.n);
    if (opts.first === 'seat1') s.it = 0;
    s.pl = players.map((_, i) => ({ x: SPAWN[i][0], y: SPAWN[i][1], dx: 0, dy: 0, m: 0, d: -1, f: 2, st: i === s.it ? 5 : 0, im: 0, sp: 0 }));
    s.th = [s.fr.slice()];
    return s;
  }
  function action(s, p, a){
    const r = s.pl[p];
    if (!r || !a || a.k !== 'in' || s.phase === 'over' || !(a.d >= -1 && a.d <= 3) || r.d === a.d) return null;
    r.d = a.d; return s;
  }
  const wall = (s, x, y) => oob(x, y) || s.t[ix(x, y)] === 1;
  function arrive(s, p, r){
    const k = s.pu.findIndex(u => u[0] === r.x && u[1] === r.y);
    if (k < 0) return;
    const type = s.pu[k][2]; s.pu.splice(k, 1); s.ev = (s.ev || 0) + 1;
    if (type === 0) r.sp = 4;
    else if (p === s.it) s.pl.forEach((o, i) => { if (i !== p) o.st = Math.max(o.st, 1.3); });
    else s.pl[s.it].st = Math.max(s.pl[s.it].st, 2.2);
  }
  function move(s, p, r, dt){
    if (r.st > 0) return;
    let left = (p === s.it ? HUNT * (s.hm || 1) : RUN) * (r.sp > 0 ? 1.45 : 1) * dt;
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
      if (wall(s, nx, ny)) return;
      r.dx = DX[r.d]; r.dy = DY[r.d]; r.m = 1e-6;
    }
  }
  function tick(s, dt){
    if (s.phase === 'over') return;
    if (s.phase === 'count') { s.cd -= dt; if (s.cd <= 0) { s.phase = 'play'; s.pl[s.it].st = 2; } return; }
    s.left -= dt;
    s.pl.forEach((r, i) => { if (r.st > 0) r.st -= dt; if (r.im > 0) r.im -= dt; if (r.sp > 0) r.sp -= dt; if (i !== s.it) s.fr[i] += dt; move(s, i, r, dt); });
    // tag
    const h = s.pl[s.it];
    if (h.st <= 0) {
      const hp = posOf(h);
      for (let i = 0; i < s.n; i++) {
        if (i === s.it) continue;
        const r = s.pl[i], rp = posOf(r);
        if (r.im <= 0 && Math.hypot(hp[0] - rp[0], hp[1] - rp[1]) < TAGD) {
          h.im = 1.6 * (s.gr || 1); r.st = 1.5 * (s.gr || 1); r.im = 0; s.tg[s.it]++; s.last = s.it; s.it = i; s.ev2 = (s.ev2 || 0) + 1; break;
        }
      }
    }
    if (s.pw) {
      s.pt -= dt;
      if (s.pt <= 0 && s.pu.length < 2) {
        s.pt = 6 + rnd(s) * 4;
        for (let k = 0; k < 30; k++) {
          const x = 1 + Math.floor(rnd(s) * (W - 2)), y = 1 + Math.floor(rnd(s) * (H - 2));
          if (!wall(s, x, y) && !s.pu.some(u => u[0] === x && u[1] === y) && !s.pl.some(r => Math.abs(r.x - x) + Math.abs(r.y - y) < 4)) { s.pu.push([x, y, Math.floor(rnd(s) * 2)]); break; }
        }
      }
    }
    if ((s.ts -= dt) <= 0) { s.ts += 3; s.th.push(s.fr.map(v => Math.round(v))); }
    if (s.left <= 0) { s.left = 0; s.th.push(s.fr.map(v => Math.round(v))); s.phase = 'over'; }
  }
  function result(s){
    if (s.phase !== 'over') return null;
    const q = s.fr.map(v => Math.round(v * 10)), top = Math.max(...q), who = q.map((v, i) => v === top ? i : -1).filter(i => i >= 0);
    return { winner: who.length === 1 ? who[0] : null, draw: who.length > 1, text: who.length > 1 ? 'Tied on free time' : s.names[who[0]] + ' stayed free longest (' + Math.round(s.fr[who[0]]) + ' s)', scores: s.fr.map(v => Math.round(v)) };
  }

  /* ---------- bots ---------- */
  function bfs(s, sx, sy){
    const dist = new Int16Array(W * H).fill(-1), first = new Int8Array(W * H).fill(-1), q = [[sx, sy]];
    dist[ix(sx, sy)] = 0;
    for (let h = 0; h < q.length; h++) {
      const [x, y] = q[h], c = ix(x, y);
      for (let d = 0; d < 4; d++) {
        const nx = x + DX[d], ny = y + DY[d];
        if (wall(s, nx, ny) || dist[ix(nx, ny)] >= 0) continue;
        dist[ix(nx, ny)] = dist[c] + 1; first[ix(nx, ny)] = h === 0 ? d : first[c]; q.push([nx, ny]);
      }
    }
    return { dist, first, q };
  }
  const exits = (s, x, y) => [0, 1, 2, 3].filter(d => !wall(s, x + DX[d], y + DY[d])).length;
  function think(s, p, diff){
    const r = s.pl[p], [cx, cy] = cellOf(r), me = bfs(s, cx, cy), open = [0, 1, 2, 3].filter(d => !wall(s, cx + DX[d], cy + DY[d]));
    if (!open.length) return -1;
    if (p === s.it) {
      const foes = s.pl.map((o, i) => ({ o, i })).filter(e => e.i !== p && e.o.im <= 0);
      if (!foes.length) return -1;
      let tg = null, bd = 1e9;
      foes.forEach(e => { const [x, y] = cellOf(e.o); let d = me.dist[ix(x, y)]; if (diff === 1) d += Math.random() * 12; else if (diff === 2) d += Math.random() * 5; if (d < bd) { bd = d; tg = e.o; } });
      if (diff === 1 && Math.random() < .35) return open[Math.floor(Math.random() * open.length)];
      let [tx, ty] = cellOf(tg);
      const lead = diff >= 4 ? 2 : 0;
      for (let k = 0; k < lead && (tg.dx || tg.dy || tg.d >= 0); k++) { const d = tg.m > 0 ? tg.f : tg.d; if (d < 0) break; const nx = tx + DX[d], ny = ty + DY[d]; if (wall(s, nx, ny)) break; tx = nx; ty = ny; }
      const f = me.first[ix(tx, ty)];
      return f >= 0 ? f : -1;
    }
    const h = s.pl[s.it], [hx, hy] = cellOf(h), hd = bfs(s, hx, hy), lag = Math.max(0, h.st) * RUN;
    const here = hd.dist[ix(cx, cy)] + lag;
    if (diff === 1) {
      if (here <= 3 && Math.random() < .55) { let b = open[0], bv = -1; open.forEach(d => { const v = hd.dist[ix(cx + DX[d], cy + DY[d])] + Math.random() * 4; if (v > bv) { bv = v; b = d; } }); return b; }
      if (open.includes(r.d) && Math.random() > .25) return r.d;
      return open[Math.floor(Math.random() * open.length)];
    }
    if (diff === 2) {
      if (here <= 6) { let b = open[0], bv = -1; open.forEach(d => { const v = hd.dist[ix(cx + DX[d], cy + DY[d])] + Math.random() * 2.5; if (v > bv) { bv = v; b = d; } }); return b; }
      if (open.includes(r.d) && Math.random() > .15) return r.d;
      return open[Math.floor(Math.random() * open.length)];
    }
    const R = [0, 0, 0, 9, 13, 18][diff];
    let best = -1, bs = -1e9;
    for (const [x, y] of me.q) {
      const c = ix(x, y), dm = me.dist[c];
      if (dm === 0 || dm > R) continue;
      const dh = hd.dist[c] + lag, margin = dh - dm;
      let v = margin * 2 + Math.min(dh, 14) * (diff >= 4 ? .8 : .4);
      if (margin <= 0) v -= 40;
      if (diff >= 4 && exits(s, x, y) <= 1) v -= 7;
      if (s.pu.some(u => u[0] === x && u[1] === y)) v += margin > 1 ? (diff >= 4 ? 9 : 4) : 0;
      if (diff === 3) v += Math.random() * 3;
      if (v > bs) { bs = v; best = c; }
    }
    return best >= 0 ? me.first[best] : open[Math.floor(Math.random() * open.length)];
  }
  function ai(s, p, diff){
    const r = s.pl[p];
    if (s.phase !== 'play' || !r) return null;
    diff = diff || 3;
    let m = minds.get(s); if (!m) minds.set(s, m = { next: [] });
    const now = s.len - s.left;
    if ((m.next[p] || 0) > now) return null;
    m.next[p] = now + [.4, .26, .17, .12, .045][diff - 1] * (.7 + Math.random() * .6);
    let d = think(s, p, diff);
    if (diff === 4 && Math.random() < .06) d = Math.floor(Math.random() * 4);
    return d !== r.d ? { k: 'in', d } : null;
  }

  /* ---------- screen ---------- */
  const CSS = `.g-grid-tag .gt-pads{flex:none;display:flex;flex-wrap:wrap;justify-content:center;gap:6px 18px;padding:2px 8px calc(8px + env(safe-area-inset-bottom))}
.g-grid-tag .gt-dp{display:grid;grid-template-columns:repeat(3,var(--bs,50px));grid-template-rows:repeat(2,var(--bs,50px));gap:3px}
.g-grid-tag .gt-dp button{border:2px solid var(--c);border-radius:10px;background:#fff;color:#1a1a1a;font:700 20px/1 system-ui,sans-serif;touch-action:none;cursor:pointer;padding:0}
.g-grid-tag .gt-dp button.down{background:var(--c);color:#fff}`;
  const KEYSETS = [
    { dirs: { KeyW: 0, KeyD: 1, KeyS: 2, KeyA: 3 }, label: 'WASD' },
    { dirs: { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 }, label: 'Arrow keys' },
    { dirs: { KeyI: 0, KeyL: 1, KeyK: 2, KeyJ: 3 }, label: 'IJKL' },
    { dirs: { Numpad8: 0, Numpad6: 1, Numpad5: 2, Numpad4: 3 }, label: 'Numpad 8 4 5 6' }
  ];
  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit;
    const k = kit.frame(el); k.root.classList.add('g-grid-tag');
    const pads = document.createElement('div'); pads.className = 'gt-pads'; k.root.append(pads);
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
        const dp = document.createElement('div'); dp.className = 'gt-dp'; dp.style.setProperty('--c', COLORS[p]); dp.style.setProperty('--bs', bs + 'px');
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
    const spd = (i) => (i === s.it ? HUNT * (s.hm || 1) : RUN) * (s.pl[i].sp > 0 ? 1.45 : 1);
    const cv = kit.canvas(k.stage, (g, w, h) => {
      if (!s) return;
      const bar = 8, u = Math.min(w / W, (h - bar) / H), ox = (w - u * W) / 2, oy = bar + (h - bar - u * H) / 2, now = performance.now(), age = Math.min(.08, (now - got) / 1000);
      g.fillStyle = '#fff'; g.fillRect(ox, oy, u * W, u * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (s.t[ix(x, y)] === 1) {
        g.fillStyle = '#4a4741'; g.fillRect(ox + x * u, oy + y * u, u + .5, u + .5);
      }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (s.t[ix(x, y)] === 1 && !(x === 0 || y === 0 || x === W - 1 || y === H - 1)) { g.fillStyle = '#6a665d'; g.fillRect(ox + x * u + u * .1, oy + y * u + u * .1, u * .8, u * .16); }
      for (const [x, y, t] of s.pu) {
        const X = ox + x * u, Y = oy + y * u;
        g.fillStyle = '#fff'; g.fillRect(X + u * .14, Y + u * .14, u * .72, u * .72); g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.strokeRect(X + u * .14, Y + u * .14, u * .72, u * .72);
        g.fillStyle = t === 0 ? '#e3b23c' : '#2f8c88'; g.fillRect(X + u * .26, Y + u * .26, u * .48, u * .48);
        g.fillStyle = '#1a1a1a'; g.font = '700 ' + Math.round(u * .4) + 'px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t === 0 ? 'S' : 'F', X + u / 2, Y + u / 2 + 1);
      }
      // runners first, hunter on top
      const order = s.pl.map((_, i) => i).sort((a, b) => (a === s.it) - (b === s.it));
      for (const i of order) {
        const r = s.pl[i], f = r.m > 0 && r.st <= 0 ? Math.min(1, r.m + spd(i) * age) : r.m, X = ox + (r.x + r.dx * f) * u, Y = oy + (r.y + r.dy * f) * u, hunter = i === s.it;
        const z = hunter ? .86 : .7, o = (1 - z) / 2;
        g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(X + u * o, Y + u * (o + z) - u * .04, u * z, u * .08);
        g.globalAlpha = r.im > 0 ? .55 + .2 * Math.sin(now / 80) : 1;
        g.fillStyle = COLORS[i]; g.fillRect(X + u * o, Y + u * o, u * z, u * z);
        g.strokeStyle = '#1a1a1a'; g.lineWidth = hunter ? 4 : 2.5; g.strokeRect(X + u * o, Y + u * o, u * z, u * z);
        g.globalAlpha = 1;
        if (hunter) { const q = u * .12 + Math.sin(now / 150) * u * .03; g.strokeStyle = '#c4503e'; g.lineWidth = 2; g.strokeRect(X + u * o - q, Y + u * o - q, u * z + q * 2, u * z + q * 2); }
        const cx = X + u / 2 + DX[r.f] * u * .16, cy = Y + u / 2 + DY[r.f] * u * .16;
        g.fillStyle = hunter ? '#1a1a1a' : '#fff'; g.fillRect(cx - u * .1, cy - u * .1, u * .2, u * .2);
        if (r.st > 0) { g.strokeStyle = '#2f8c88'; g.lineWidth = 3; g.setLineDash([4, 3]); g.strokeRect(X + 1, Y + 1, u - 2, u - 2); g.setLineDash([]); }
        if (r.sp > 0) { g.fillStyle = COLORS[i]; g.fillRect(X + u * .3 - r.dx * u * .5, Y + u * .3 - r.dy * u * .5, u * .4, u * .4); }
        if (hunter) { g.fillStyle = '#c4503e'; g.font = '700 ' + Math.round(u * .5) + 'px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText('IT', X + u / 2, Y - u * .12); }
      }
      bursts = bursts.filter(b => now - b.t < 450);
      for (const b of bursts) { const t = (now - b.t) / 450; g.strokeStyle = b.c; g.lineWidth = 3; g.globalAlpha = 1 - t; const rr = u * (.6 + t * 2.2); g.strokeRect(ox + b.x * u + u / 2 - rr, oy + b.y * u + u / 2 - rr, rr * 2, rr * 2); g.globalAlpha = 1; }
      g.strokeStyle = '#1a1a1a'; g.lineWidth = 3; g.strokeRect(ox, oy, u * W, u * H);
      g.fillStyle = '#e4dfd2'; g.fillRect(0, 0, w, 6); g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, w * Math.max(0, s.left) / s.len, 6);
      if (s.phase === 'count') {
        const rows = (local ? mine : [ctx.me]).map((p, n) => ({ t: NAMES[p] + ':  ' + (local ? KEYSETS[n].label : 'WASD, arrows or swipe'), c: COLORS[p] }));
        rows.unshift({ t: NAMES[s.it] + ' is the hunter. Runners score while free.', c: '#6f6b63' });
        const bh = u * (3 + rows.length * .9), y0 = h / 2 - bh / 2;
        g.fillStyle = 'rgba(250,248,243,.96)'; g.fillRect(ox, y0, u * W, bh); g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.strokeRect(ox, y0, u * W, bh);
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1a1a1a'; g.font = '700 ' + Math.round(u * 1.5) + 'px Georgia,serif'; g.fillText(s.cd > 1 ? 'Grid Tag' : String(Math.max(1, Math.ceil(s.cd))), w / 2, y0 + u * 1.3);
        rows.forEach((l, n) => { g.fillStyle = l.c; g.font = '600 ' + Math.round(u * .55) + 'px system-ui,sans-serif'; g.fillText(l.t, w / 2, y0 + u * 2.7 + n * u * .9); });
      }
    }, (W + .4) / (H + 1));
    const loop = () => { raf = requestAnimationFrame(loop); cv.redraw(); };
    raf = requestAnimationFrame(loop);
    ctx.onState(st => {
      prev = s; s = st; got = performance.now(); buildPads();
      k.stats(s.fr.map((v, i) => [(!local && i === ctx.me ? 'You' : String(ctx.name(i)).slice(0, 10)) + (i === s.it ? ' (it)' : ''), Math.round(v) + 's']));
      k.note(s.phase === 'play' ? Math.ceil(s.left) + ' s left' : '');
      if (prev && prev.phase === 'play') {
        if ((s.ev2 || 0) > (prev.ev2 || 0)) { const r = s.pl[s.it]; bursts.push({ x: r.x, y: r.y, c: COLORS[s.it], t: got }); ctx.sfx(local || s.it === ctx.me ? 'bad' : 'pop'); }
        if ((s.ev || 0) > (prev.ev || 0)) ctx.sfx('good');
        if (Math.floor(s.left) !== Math.floor(prev.left) && s.left < 4 && s.left > 0) ctx.sfx('tick');
      }
      if (prev && prev.phase === 'count' && s.phase === 'play') ctx.sfx('place');
      if (s.phase === 'over' && !reported) {
        reported = true; const r = result(s);
        ctx.sfx(r.winner != null && (local || r.winner === ctx.me) ? 'win' : 'lose');
        if (!local && r.winner === ctx.me) ctx.save.set('wins', ctx.save.get('wins', 0) + 1);
        A.ui.report(el, { title: r.text, series: s.th.length > 3 ? s.fr.map((_, i) => ({ name: ctx.name(i), color: COLORS[i], data: s.th.map(c => c[i]) })) : [], xLabel: 'Time', yLabel: 'Seconds free', stats: [['Tags', s.tg.reduce((a, b) => a + b, 0)], ['Your match wins', ctx.save.get('wins', 0)]] });
      }
    });
    return { destroy(){ cancelAnimationFrame(raf); unkeys(); removeEventListener('pointerup', swEnd); cv.destroy(); k.destroy(); } };
  }

  function cover(){
    const rows = ['###############', '#.....#.......#', '#.###.#.#####.#', '#.#.....#.....#', '#.#.#####.###.#', '#...#.......#.#', '###.#.#####.#.#', '#.....#...#...#', '###############'];
    let t = '';
    rows.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') t += `<rect x="${x * 34 + 1}" y="${y * 34 + 103}" width="35" height="35" fill="#4a4741"/>`; }));
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/><rect x="1" y="103" width="510" height="306" fill="#fff"/>' + t +
      '<rect x="206" y="110" width="22" height="22" fill="#3b6ea8" stroke="#1a1a1a" stroke-width="5"/><rect x="40" y="216" width="22" height="22" fill="#4d8a5c" stroke="#1a1a1a" stroke-width="5"/>' +
      '<rect x="92" y="213" width="42" height="42" fill="#c4503e" stroke="#1a1a1a" stroke-width="8"/><rect x="86" y="207" width="54" height="54" fill="none" stroke="#c4503e" stroke-width="4"/>' +
      '<rect x="410" y="342" width="22" height="22" fill="#d67d2c" stroke="#1a1a1a" stroke-width="5"/></svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade && window.Arcade.css) window.Arcade.css(CSS);
  Arcade.register({
    id: 'grid-tag', title: 'Grid Tag', tagline: 'Run the maze. Do not be it.', cat: 'arcade',
    how: 'One player is the hunter. Touch a runner and you swap: they are it, and you get a head start. Every second you spend as a runner scores. Grab S for a sprint, or F to freeze the hunter. Most free time wins.',
    colors: ['#c4503e', '#4a1a12'], kind: 'realtime', players: { min: 2, max: 4 }, modes: ['ai', 'local', 'party'],
    options: [
      { id: 'time', label: 'Match time', type: 'select', choices: [{ v: 60, label: '60 seconds' }, { v: 90, label: '90 seconds' }, { v: 120, label: '2 minutes' }], default: 90 },
      { id: 'first', label: 'First hunter', hint: 'Pick a random hunter or always start with the first seat', type: 'select', choices: [{ v: 'random', label: 'Random' }, { v: 'seat1', label: 'First seat' }], default: 'random' },
      { id: 'hunter', label: 'Hunter speed', hint: 'How much faster the hunter is than the runners', type: 'select', choices: [{ v: 'slow', label: 'Slower' }, { v: 'normal', label: 'Normal' }, { v: 'fast', label: 'Faster' }], default: 'normal' },
      { id: 'grace', label: 'Head start after a tag', hint: 'How long the new hunter waits and the old one is safe', type: 'select', choices: [{ v: 'short', label: 'Short' }, { v: 'normal', label: 'Normal' }, { v: 'long', label: 'Long' }], default: 'normal' },
      { id: 'items', label: 'Power-ups', hint: 'Sprint and freeze', type: 'toggle', default: true }
    ],
    init, action, tick, ai, result, cover, mount, W, H
  });
})();
