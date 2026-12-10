/* Wall Riders: 2 to 4 riders leave solid trails; last one moving takes the round. Grid based and deterministic.
   State keeps only trail corners, so party updates stay tiny; the occupancy grid is rebuilt from them when needed. */
(function(){
  'use strict';
  const W = 36, H = 44, SPEED = 10, BOOST = 17;
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];                 // up, right, down, left
  const COLORS = ['#3b6ea8', '#c4503e', '#4d8a5c', '#d67d2c'], NAMES = ['Blue', 'Red', 'Green', 'Orange'];
  const SPAWN = [[12, 39, 0], [23, 4, 2], [3, 15, 1], [32, 28, 3]];
  const ARENAS = [
    { id: 'open', name: 'Open floor', walls: [] },
    { id: 'pillars', name: 'Pillars', walls: [[7, 9, 3, 3], [26, 9, 3, 3], [7, 32, 3, 3], [26, 32, 3, 3], [16, 20, 4, 4]] },
    { id: 'cross', name: 'Crossfire', walls: [[5, 21, 10, 2], [21, 21, 10, 2], [17, 8, 2, 9], [17, 27, 2, 9]] },
    { id: 'slalom', name: 'Slalom', walls: [[0, 12, 18, 1], [18, 31, 18, 1], [9, 21, 18, 1]] },
    { id: 'core', name: 'The block', walls: [[13, 16, 10, 12]] },
    { id: 'corners', name: 'Four rooms', walls: [[6, 8, 5, 1], [6, 8, 1, 6], [25, 8, 5, 1], [29, 8, 1, 6], [6, 35, 5, 1], [6, 30, 1, 6], [25, 35, 5, 1], [29, 30, 1, 6]] }
  ];
  const grids = new WeakMap(), minds = new WeakMap();

  function gridOf(s){
    let c = grids.get(s);
    if (c && c.round === s.round) return c.g;
    const g = new Uint8Array(W * H);
    for (const [x, y, w, h] of ARENAS[s.arena].walls) for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) g[(y + j) * W + x + i] = 9;
    s.pl.forEach((p, n) => {
      const path = p.c.concat(p.x, p.y);
      let x = path[0], y = path[1];
      g[y * W + x] = n + 1;
      for (let k = 2; k < path.length; k += 2) {
        while (x !== path[k] || y !== path[k + 1]) { x += Math.sign(path[k] - x); y += Math.sign(path[k + 1] - y); g[y * W + x] = n + 1; }
      }
    });
    grids.set(s, { round: s.round, g });
    return g;
  }
  const blocked = (g, x, y) => x < 0 || y < 0 || x >= W || y >= H || g[y * W + x] !== 0;

  function setRound(s){
    s.arena = s.pick < 0 ? (s.round - 1) % ARENAS.length : s.pick;
    s.pl = s.pl.map((_, i) => { const [x, y, d] = SPAWN[i]; return { x, y, d, q: [], a: 1, e: 1, b: 0, m: 0, c: [x, y] }; });
    s.phase = 'count'; s.cd = 2.2;
    grids.delete(s);
  }
  function init(players, opts){
    opts = opts || {};
    const pick = ARENAS.findIndex(a => a.id === opts.arena);
    const s = { n: players.length, target: +opts.target || 5, boost: opts.boost !== false, sp: opts.speed === 'slow' ? .8 : opts.speed === 'fast' ? 1.25 : 1, pick, arena: 0, round: 1, sc: players.map(() => 0), hist: players.map(() => [0]), phase: 'count', cd: 0, last: -1, pl: players.map(() => ({})), names: players.map((p, i) => p.name || NAMES[i]) };
    setRound(s);
    return s;
  }
  function action(s, p, a){
    const r = s.pl[p];
    if (!r || !a || a.k !== 'in' || s.phase === 'over') return null;
    let changed = false;
    if (a.d === 0 || a.d === 1 || a.d === 2 || a.d === 3) {
      if (r.a) {
        const base = r.q.length ? r.q[r.q.length - 1] : r.d;
        if (a.d !== base && a.d !== (base + 2) % 4) {
          if (r.q.length >= 2) r.q[1] = a.d; else r.q.push(a.d);
          changed = true;
        }
      }
    }
    if (typeof a.b === 'boolean' && s.boost && !!r.b !== a.b) { r.b = a.b ? 1 : 0; changed = true; }
    return changed ? s : null;
  }

  function advance(s, movers){
    const g = gridOf(s), next = [];
    for (const i of movers) {
      const r = s.pl[i];
      if (r.q.length) { const d = r.q.shift(); if (d !== r.d) { if (r.c[r.c.length - 2] !== r.x || r.c[r.c.length - 1] !== r.y) r.c.push(r.x, r.y); r.d = d; } }
      next[i] = [r.x + DX[r.d], r.y + DY[r.d]];
    }
    const dead = movers.filter(i => {
      const [x, y] = next[i];
      return blocked(g, x, y) || movers.some(j => j !== i && next[j][0] === x && next[j][1] === y);
    });
    for (const i of movers) {
      const r = s.pl[i];
      r.m -= 1;
      if (dead.includes(i)) { r.a = 0; r.m = 0; r.b = 0; continue; }
      [r.x, r.y] = next[i];
      g[r.y * W + r.x] = i + 1;
    }
  }
  function endRound(s){
    const alive = s.pl.map((r, i) => r.a ? i : -1).filter(i => i >= 0);
    s.last = alive.length === 1 ? alive[0] : -1;
    if (s.last >= 0) s.sc[s.last]++;
    s.sc.forEach((v, i) => s.hist[i].push(v));
    s.phase = 'between'; s.cd = 1.6;
  }
  function tick(s, dt){
    if (s.phase === 'over') return;
    if (s.phase === 'count') { s.cd -= dt; if (s.cd <= 0) s.phase = 'play'; return; }
    if (s.phase === 'between') {
      s.cd -= dt;
      if (s.cd > 0) return;
      if (Math.max(...s.sc) >= s.target || s.round >= s.target * s.n + 8) { s.phase = 'over'; return; }
      s.round++; setRound(s); return;
    }
    s.pl.forEach(r => {
      if (!r.a) return;
      const boosting = r.b && r.e > 0;
      r.e = Math.max(0, Math.min(1, r.e + (boosting ? -.55 : .09) * dt));
      if (r.e === 0) r.b = 0;
      r.m += (boosting ? BOOST : SPEED) * (s.sp || 1) * dt;
    });
    for (;;) {
      const movers = s.pl.map((r, i) => r.a && r.m >= 1 ? i : -1).filter(i => i >= 0);
      if (!movers.length) break;
      advance(s, movers);
      if (s.pl.filter(r => r.a).length <= 1) { endRound(s); return; }
    }
  }
  function result(s){
    if (s.phase !== 'over') return null;
    const top = Math.max(...s.sc), who = s.sc.map((v, i) => v === top ? i : -1).filter(i => i >= 0);
    return { winner: who.length === 1 ? who[0] : null, draw: who.length > 1, text: who.length > 1 ? 'Tied after ' + s.round + ' rounds' : s.names[who[0]] + ' takes it ' + s.sc.join(' to '), scores: s.sc.slice() };
  }

  /* ---------- bots ---------- */
  function ray(g, x, y, d){ let n = 0; while (!blocked(g, x + DX[d], y + DY[d])) { x += DX[d]; y += DY[d]; n++; } return n; }
  const queue = new Int32Array(W * H), seen = new Uint8Array(W * H);
  function area(g, x, y){
    if (blocked(g, x, y)) return 0;
    seen.fill(0);
    let head = 0, tail = 0; queue[tail++] = y * W + x; seen[y * W + x] = 1;
    while (head < tail) {
      const c = queue[head++], cx = c % W, cy = (c / W) | 0;
      for (let d = 0; d < 4; d++) { const nx = cx + DX[d], ny = cy + DY[d], n = ny * W + nx; if (!blocked(g, nx, ny) && !seen[n]) { seen[n] = 1; queue[tail++] = n; } }
    }
    return tail;
  }
  const owner = new Int8Array(W * H), dist = new Int16Array(W * H);
  // who reaches each free square first: my squares minus the best opponent's
  function territory(g, mine, others){
    owner.fill(0); dist.fill(-1);
    let head = 0, tail = 0;
    const seed = (x, y, who, d) => { const n = y * W + x; if (blocked(g, x, y)) return; if (dist[n] < 0) { dist[n] = d; owner[n] = who; queue[tail++] = n; } };
    for (let i = 0; i < others.length; i++) for (let d = 0; d < 4; d++) seed(others[i].x + DX[d], others[i].y + DY[d], i + 2, 1);
    seed(mine[0], mine[1], 1, 1);
    const count = new Array(others.length + 2).fill(0);
    while (head < tail) {
      const c = queue[head++], cx = c % W, cy = (c / W) | 0;
      count[owner[c]]++;
      for (let d = 0; d < 4; d++) { const nx = cx + DX[d], ny = cy + DY[d]; if (blocked(g, nx, ny)) continue; const n = ny * W + nx; if (dist[n] < 0) { dist[n] = dist[c] + 1; owner[n] = owner[c]; queue[tail++] = n; } }
    }
    return count[1] - Math.max(0, ...count.slice(2));
  }
  function think(s, p, diff){
    const g = gridOf(s), r = s.pl[p];
    const options = [r.d, (r.d + 3) % 4, (r.d + 1) % 4].map(d => ({ d, x: r.x + DX[d], y: r.y + DY[d] }));
    const open = options.filter(o => !blocked(g, o.x, o.y));
    if (!open.length) return { d: r.d };
    const others = s.pl.filter((o, i) => i !== p && o.a);
    if (diff === 1) {
      // sees one square ahead, wanders, sometimes freezes
      if (Math.random() < .035) return { d: options[1 + (Math.random() < .5 ? 1 : 0)].d };
      if (blocked(g, options[0].x, options[0].y) && Math.random() > .18) return { d: open[Math.floor(Math.random() * open.length)].d };
      return { d: r.d };
    }
    if (diff === 2) {
      if (Math.random() < .012) return { d: options[Math.floor(Math.random() * 3)].d };
      if (ray(g, r.x, r.y, r.d) > 2) return { d: r.d };
      return { d: open.reduce((a, b) => ray(g, r.x, r.y, b.d) > ray(g, r.x, r.y, a.d) ? b : a).d };
    }
    const risky = (x, y) => others.some(o => Math.abs(o.x - x) + Math.abs(o.y - y) === 1);
    let best = null, bv = -1e9;
    for (const o of open) {
      const room = area(g, o.x, o.y);
      let walls = 0; for (let d = 0; d < 4; d++) if (blocked(g, o.x + DX[d], o.y + DY[d])) walls++;
      let v;
      if (diff === 3) v = Math.min(room, 160) + (o.d === r.d ? 3 : 0) + Math.random() * 14;
      else {
        g[o.y * W + o.x] = p + 1;
        const land = territory(g, [o.x, o.y], others);
        g[o.y * W + o.x] = 0;
        v = room * (diff === 4 ? 2 : 4) + land * (diff === 4 ? .5 : 1) + walls * (diff === 4 ? 1 : 6) + (diff === 4 ? Math.random() * 40 : 0);
        if (risky(o.x, o.y) && Math.random() < (diff === 4 ? .7 : 1)) v -= diff === 4 ? 250 : 600;
      }
      if (v > bv) { bv = v; best = o; }
    }
    // spend boost only on a long clear straight, and only the strongest does it to get ahead
    let b = false;
    if (diff === 5 && best.d === r.d && r.e > .5 && ray(g, r.x, r.y, r.d) > 8 && others.some(o => Math.abs(o.x - r.x) + Math.abs(o.y - r.y) < 12)) b = true;
    return { d: best.d, b };
  }
  function ai(s, p, diff){
    const r = s.pl[p];
    if (s.phase !== 'play' || !r || !r.a || r.q.length) return null;
    let m = minds.get(s); if (!m) minds.set(s, m = []);
    const key = s.round * 1e6 + r.y * W + r.x;
    if (m[p] === key) return r.b && r.e < .15 ? { k: 'in', b: false } : null;
    m[p] = key;
    const want = think(s, p, diff || 3), a = { k: 'in' };
    if (want.d !== r.d) a.d = want.d;
    if (s.boost && !!want.b !== !!r.b) a.b = !!want.b;
    return a.d != null || a.b != null ? a : null;
  }

  /* ---------- screen ---------- */
  const CSS = `.g-light-cycles .lc-pads{flex:none;display:flex;flex-wrap:wrap;justify-content:center;gap:6px;padding:4px 8px calc(10px + env(safe-area-inset-bottom))}
.g-light-cycles .lc-pad{display:flex;gap:4px;flex:1 1 44%;max-width:340px}
.g-light-cycles .lc-pad button{flex:1;min-height:52px;border:2px solid var(--c);border-radius:10px;background:#fff;color:#1a1a1a;font:700 14px system-ui,sans-serif;touch-action:none;cursor:pointer}
.g-light-cycles .lc-pad button.down{background:var(--c);color:#fff}
.g-light-cycles .lc-pad button.arrow{font:700 24px/1 system-ui,sans-serif}`;

  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit;
    const k = kit.frame(el); k.root.classList.add('g-light-cycles');
    const pads = document.createElement('div'); pads.className = 'lc-pads'; k.root.append(pads);
    let s = null, got = 0, raf = 0, bursts = [], reported = false, built = '';
    const local = ctx.me < 0;
    const mine = local ? ctx.players.map((p, i) => p.bot ? -1 : i).filter(i => i >= 0) : [ctx.me];
    const send = (p, a) => { a.k = 'in'; if (local) ctx.send(a, p); else ctx.send(a); };
    const heading = p => s.pl[p].q.length ? s.pl[p].q[s.pl[p].q.length - 1] : s.pl[p].d;
    const steer = (p, d) => { if (!s || !s.pl[p] || !s.pl[p].a) return; const h = heading(p); if (d !== h && d !== (h + 2) % 4) { send(p, { d }); ctx.sfx('tick'); } };
    const turn = (p, side) => { if (s && s.pl[p]) steer(p, (heading(p) + side + 4) % 4); };
    const boost = (p, on) => { if (s && s.boost) { if (on) ctx.sfx('whoosh'); send(p, { b: on }); } };

    function buildPads(){
      if (!s || built === String(s.boost)) return;
      built = String(s.boost); pads.textContent = '';
      for (const p of mine) {
        if (p < 0) continue;
        const row = document.createElement('div'); row.className = 'lc-pad'; row.style.setProperty('--c', COLORS[p]);
        const add = (label, cls, down, up) => {
          const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.className = cls;
          b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('down'); down(); });
          const off = () => { if (!b.classList.contains('down')) return; b.classList.remove('down'); if (up) up(); };
          b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
          row.append(b);
        };
        add('↶', 'arrow', () => turn(p, -1));
        if (s.boost) add('Boost', '', () => boost(p, true), () => boost(p, false));
        add('↷', 'arrow', () => turn(p, 1));
        pads.append(row);
      }
    }
    const SETS = [
      { KeyW: 0, KeyD: 1, KeyS: 2, KeyA: 3, boost: ['ShiftLeft', 'KeyQ'] },
      { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, boost: ['ShiftRight', 'Enter'] },
      { KeyI: 0, KeyL: 1, KeyK: 2, KeyJ: 3, boost: ['KeyU', 'KeyO'] },
      { Numpad8: 0, Numpad6: 1, Numpad5: 2, Numpad4: 3, boost: ['Numpad0', 'NumpadAdd'] }
    ];
    const unkeys = kit.keys((_, down, e) => {
      const code = e.code;
      if (local) {
        mine.forEach((p, n) => {
          const set = SETS[n];
          if (!set) return;
          if (set.boost.includes(code)) boost(p, down); else if (down && set[code] != null) steer(p, set[code]);
        });
      } else {
        if (['Space', 'ShiftLeft', 'ShiftRight'].includes(code)) boost(ctx.me, down);
        else if (down) { const d = SETS[0][code] != null ? SETS[0][code] : SETS[1][code]; if (d != null) steer(ctx.me, d); }
      }
    });
    // swipe anywhere on the floor (one player on this screen)
    let sw = null;
    k.stage.style.touchAction = 'none';
    k.stage.addEventListener('pointerdown', e => { sw = { x: e.clientX, y: e.clientY }; });
    k.stage.addEventListener('pointermove', e => {
      if (!sw || mine.length !== 1) return;
      const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
      steer(mine[0], Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
      sw = { x: e.clientX, y: e.clientY };
    });
    const swEnd = () => { sw = null; };
    addEventListener('pointerup', swEnd);

    const cv = kit.canvas(k.stage, (g, w, h) => {
      if (!s) return;
      const u = w / W, now = performance.now();
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ece8de'; g.lineWidth = 1;
      for (let x = 0; x <= W; x += 3) { g.beginPath(); g.moveTo(x * u, 0); g.lineTo(x * u, h); g.stroke(); }
      for (let y = 2; y <= H; y += 3) { g.beginPath(); g.moveTo(0, y * u); g.lineTo(w, y * u); g.stroke(); }
      g.fillStyle = '#4a4741';
      for (const [x, y, ww, hh] of ARENAS[s.arena].walls) g.fillRect(x * u, y * u, ww * u + .5, hh * u + .5);
      g.strokeStyle = '#1a1a1a'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3);
      const age = Math.min(.12, (now - got) / 1000);
      s.pl.forEach((r, i) => {
        let hx = r.x, hy = r.y;
        const d = r.q.length ? r.q[0] : r.d;
        if (r.a && s.phase === 'play') {
          const speed = (r.b && r.e > 0 ? BOOST : SPEED) * (s.sp || 1), f = Math.min(1, r.m + speed * age);
          const nx = r.x + DX[d], ny = r.y + DY[d];
          if (nx >= 0 && ny >= 0 && nx < W && ny < H) { hx += DX[d] * f; hy += DY[d] * f; }
        }
        g.globalAlpha = r.a ? 1 : .35;
        g.strokeStyle = COLORS[i]; g.lineWidth = u * .72; g.lineCap = 'square'; g.lineJoin = 'miter';
        g.beginPath();
        for (let n = 0; n < r.c.length; n += 2) g.lineTo((r.c[n] + .5) * u, (r.c[n + 1] + .5) * u);
        g.lineTo((r.x + .5) * u, (r.y + .5) * u); g.lineTo((hx + .5) * u, (hy + .5) * u);
        g.stroke();
        const cx = (hx + .5) * u, cy = (hy + .5) * u, face = r.a ? d : r.d;
        g.save(); g.translate(cx, cy); g.rotate(face * Math.PI / 2);
        g.fillStyle = '#1a1a1a'; g.fillRect(-u * .75, -u * 1.05, u * 1.5, u * 2.1);
        g.fillStyle = COLORS[i]; g.fillRect(-u * .5, -u * .8, u, u * 1.6);
        g.fillStyle = '#fff'; g.fillRect(-u * .3, -u * .65, u * .6, u * .4);
        if (r.a && r.b && r.e > 0) { g.fillStyle = COLORS[i]; g.fillRect(-u * 1.3, u * .5, u * .3, u * 1.4); g.fillRect(u, u * .5, u * .3, u * 1.4); }
        g.restore();
        g.globalAlpha = 1;
        if (r.a && s.boost && mine.includes(i)) {
          g.fillStyle = '#1a1a1a'; g.fillRect(cx - u * 1.5, cy + u * 1.5, u * 3, u * .45);
          g.fillStyle = '#e3b23c'; g.fillRect(cx - u * 1.5 + 1, cy + u * 1.5 + 1, (u * 3 - 2) * r.e, u * .45 - 2);
        }
      });
      bursts = bursts.filter(b => now - b.t < 450);
      for (const b of bursts) {
        const t = (now - b.t) / 450;
        g.fillStyle = COLORS[b.p]; g.globalAlpha = 1 - t;
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = u * (1 + t * 5), q = u * (1 - t * .6); g.fillRect((b.x + .5) * u + Math.cos(a) * d - q / 2, (b.y + .5) * u + Math.sin(a) * d - q / 2, q, q); }
        g.globalAlpha = 1;
      }
      const banner = (big, small, color) => {
        const bh = u * 9;
        g.fillStyle = 'rgba(250,248,243,.93)'; g.fillRect(0, h / 2 - bh / 2, w, bh);
        g.fillStyle = color || '#1a1a1a'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '700 ' + Math.round(u * 3.4) + 'px Georgia, serif'; g.fillText(big, w / 2, h / 2 - u * 1.2);
        g.fillStyle = '#6f6b63'; g.font = Math.round(u * 1.7) + 'px system-ui, sans-serif'; g.fillText(small, w / 2, h / 2 + u * 2.2);
      };
      if (s.phase === 'count') {
        const you = !local && s.pl[ctx.me] ? 'You are ' + NAMES[ctx.me].toLowerCase() : local ? mine.map((p, n) => NAMES[p] + ': ' + ['WASD', 'arrows', 'IJKL', 'numpad'][n]).join('   ') : '';
        banner(s.cd > 1.4 ? ARENAS[s.arena].name : String(Math.max(1, Math.ceil(s.cd * 2))), you, !local && ctx.me >= 0 ? COLORS[ctx.me] : null);
      } else if (s.phase === 'between' || s.phase === 'over') banner(s.last >= 0 ? NAMES[s.last] + ' scores' : 'Crash', 'First to ' + s.target, s.last >= 0 ? COLORS[s.last] : null);
    }, W / H);

    const loop = () => { raf = requestAnimationFrame(loop); cv.redraw(); };
    raf = requestAnimationFrame(loop);

    ctx.onState((st, prev) => {
      s = st; got = performance.now();
      buildPads();
      k.stats(s.sc.map((v, i) => [!local && i === ctx.me ? 'You' : String(ctx.name(i)).slice(0, 10), v]));
      if (prev && prev.round === s.round) s.pl.forEach((r, i) => { if (!r.a && prev.pl[i].a) { bursts.push({ x: r.x, y: r.y, p: i, t: got }); ctx.sfx('pop'); } });
      if (prev && prev.phase !== 'between' && s.phase === 'between') ctx.sfx(s.last >= 0 && (local || s.last === ctx.me) ? 'good' : 'bad');
      if (prev && prev.phase === 'count' && s.phase === 'play') ctx.sfx('place');
      if (s.phase === 'over' && !reported) {
        reported = true;
        const r = result(s);
        if (!local && r.winner === ctx.me) ctx.save.set('wins', ctx.save.get('wins', 0) + 1);
        A.ui.report(el, { title: r.text, series: s.round > 3 ? s.hist.map((d, i) => ({ name: ctx.name(i), color: COLORS[i], data: d })) : [], xLabel: 'Round', yLabel: 'Rounds won', stats: [['Rounds', s.round], ['Your match wins', ctx.save.get('wins', 0)]] });
      }
    });

    return { destroy(){ cancelAnimationFrame(raf); unkeys(); removeEventListener('pointerup', swEnd); cv.destroy(); k.destroy(); } };
  }

  function cover(){
    const trail = (d, c) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="30" stroke-linecap="square"/>`;
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>' +
      trail('M64 512V352H224V224H128V112H304', '#3b6ea8') + trail('M448 0V160H336V288H416V400H280', '#c4503e') +
      '<rect x="296" y="86" width="76" height="52" fill="#3b6ea8" stroke="#1a1a1a" stroke-width="10"/><rect x="204" y="374" width="76" height="52" fill="#c4503e" stroke="#1a1a1a" stroke-width="10"/></svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade && window.Arcade.css) window.Arcade.css(CSS);
  Arcade.register({
    id: 'light-cycles', title: 'Wall Riders', tagline: 'Cut them off. Do not crash.', cat: 'arcade',
    how: 'Your bike never stops and leaves a solid wall behind it. Make the others hit a wall before you do, and use boost to get there first.',
    colors: ['#3b6ea8', '#162c47'], kind: 'realtime', players: { min: 2, max: 4 }, modes: ['ai', 'local', 'party'],
    options: [
      { id: 'target', label: 'First to', type: 'select', choices: [{ v: 3, label: '3' }, { v: 5, label: '5' }, { v: 7, label: '7' }], default: 5 },
      { id: 'arena', label: 'Arena', type: 'select', choices: [{ v: 'all', label: 'Rotate' }].concat(ARENAS.map(a => ({ v: a.id, label: a.name }))), default: 'all' },
      { id: 'boost', label: 'Boost', hint: 'Short bursts of speed', type: 'toggle', default: true },
      { id: 'speed', label: 'Speed', hint: 'How fast the bikes move.', type: 'select', choices: [{ v: 'slow', label: 'Slow' }, { v: 'normal', label: 'Normal' }, { v: 'fast', label: 'Fast' }], default: 'normal' }
    ],
    init, action, tick, ai, result, cover, mount, ARENAS, W, H
  });
})();
