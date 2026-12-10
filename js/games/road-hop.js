/* Road Hop: endless lane crosser. Every lane is a pure function of (seed, row, time), so a race only has to send the hoppers. */
(function(){
  'use strict';
  const W = 9, HOP = .13;
  const DIRS = [[0, 1], [-1, 0], [0, -1], [1, 0]];            // forward, left, back, right
  const COLORS = ['#ffffff', '#e3b23c', '#d9739a', '#7fb3d9'], CARS = ['#c4503e', '#3b6ea8', '#e3b23c', '#76589e', '#f4f1e8'];

  const hash = (a, b, c) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul((c || 0) + 0x165667b1, 0x27d4eb2f); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h ^= h >>> 13; return (h >>> 0) / 4294967296; };

  /* ---------- lanes ---------- */
  const cache = new Map();
  function lanes(seed){ let c = cache.get(seed); if (!c) { cache.set(seed, c = { list: [], seed }); if (cache.size > 12) cache.delete(cache.keys().next().value); } return c; }
  function lane(seed, y){
    const c = lanes(seed);
    if (y < 0) return { type: 'grass', trees: [] };
    while (c.list.length <= y) grow(c);
    return c.list[y];
  }
  function grow(c){
    const y = c.list.length, seed = c.seed, r = k => hash(seed, y, k);
    const hard = Math.min(1, y / 160);
    if (!c.run || c.run.left <= 0) {
      const prev = c.run ? c.run.type : 'grass';
      let type = 'grass';
      if (y >= 3) {
        const roll = r(1);
        type = prev === 'grass' ? (roll < .55 ? 'road' : roll < .82 ? 'river' : 'rail') : roll < .45 + hard * .2 ? (prev === 'road' ? 'river' : 'road') : roll < .52 + hard * .22 ? 'rail' : 'grass';
      }
      const max = { grass: 2, road: 2 + Math.floor(hard * 3), river: 1 + Math.floor(hard * 3), rail: 1 }[type];
      c.run = { type, left: y < 3 ? 3 : 1 + Math.floor(r(2) * max) };
    }
    const type = c.run.type; c.run.left--;
    const L = { type };
    if (type === 'grass') {
      L.trees = [];
      // a free column always lines up with the one below, so grass can never wall you in
      const keep = c.gap == null ? 4 : Math.max(0, Math.min(W - 1, c.gap + Math.floor(r(3) * 3) - 1));
      if (y > 2) for (let x = 0; x < W; x++) if (x !== keep && x !== c.gap && r(10 + x) < .2) L.trees.push(x);
      c.gap = keep;
    } else {
      const dir = (y > 0 && c.list[y - 1].type === type ? -c.list[y - 1].dir : r(4) < .5 ? 1 : -1);
      L.dir = dir;
      if (type === 'road') {
        L.speed = (1.5 + r(5) * 1.4 + hard * 1.7) * dir;
        const truck = r(6) < .25;
        L.len = truck ? 2.4 : 1.35;
        L.gap = L.len + 2.8 + r(7) * 2.6 - hard * .8;
        L.off = r(8) * L.gap; L.color = CARS[Math.floor(r(9) * CARS.length)];
      } else if (type === 'river') {
        L.speed = (1 + r(5) * .9 + hard * .9) * dir;
        L.len = Math.max(1.8, 3.4 - hard * 1.3 - r(6) * .7);
        L.gap = L.len + 1.3 + r(7) * .9 + hard * .5;
        L.off = r(8) * L.gap;
      } else {
        L.period = 6 + r(5) * 5 - hard * 1.5;
        L.off = r(8) * L.period;
        L.len = 12; L.speed = 28 * dir;
      }
    }
    c.list.push(L);
  }
  // left edges of the cars or logs on screen at time t (a few spares on both sides)
  function movers(L, t){
    const out = [], shift = ((L.off + L.speed * t) % L.gap + L.gap) % L.gap;
    for (let x = shift - L.gap * 2; x < W + 2; x += L.gap) if (x + L.len > -2) out.push(x);
    return out;
  }
  // rail: seconds since the cycle began; the warning shows in the last second before the train
  function train(L, t){
    const p = ((t + L.off) % L.period + L.period) % L.period;
    const run = (W + L.len + 4) / Math.abs(L.speed);
    const x = p < run ? (L.dir > 0 ? -L.len - 2 + p * L.speed : W + 2 + p * L.speed) : null;
    return { x, warn: p > L.period - 1.1 || p < run };
  }
  // does a hopper standing at x (center = x + .5) die here? returns the cause, or '' if safe
  function danger(seed, y, x, t){
    const L = lane(seed, y), c = x + .5;
    if (L.type === 'road') return movers(L, t).some(a => c + .28 > a && c - .28 < a + L.len) ? 'car' : '';
    if (L.type === 'rail') { const tr = train(L, t); return tr.x != null && c + .28 > tr.x && c - .28 < tr.x + L.len ? 'train' : ''; }
    if (L.type === 'river') return movers(L, t).some(a => c > a - .12 && c < a + L.len + .12) ? '' : 'water';
    return '';
  }

  /* ---------- rules ---------- */
  const hopper = () => ({ x: 4, y: 0, fx: 4, fy: 0, h: 0, d: 0, dead: 0, why: '', best: 0, q: -1, deaths: 0, safe: 0 });
  function create(seed, n, goal, solo){
    return { seed, t: 0, wait: solo ? 0 : 2.5, goal, solo: !!solo, cam: 0, pl: Array.from({ length: n }, hopper), over: false, win: -1 };
  }
  function init(players, opts){
    const s = create((Math.random() * 1e9) | 0, players.length, +(opts && opts.goal) || 60);
    s.names = players.map(p => p.name);
    return s;
  }
  function startHop(s, p, d){
    const [dx, dy] = DIRS[d], nx = p.x + dx, ny = p.y + dy;
    p.d = d;
    if (ny < 0 || ny < p.best - 4) return false;
    const L = lane(s.seed, ny);
    let tx = L.type === 'river' ? nx : Math.round(nx);
    if (tx < -.4 || tx > W - .6) return false;
    tx = Math.max(0, Math.min(W - 1, tx));
    if (L.type === 'grass' && L.trees.includes(tx)) return false;
    p.fx = p.x; p.fy = p.y; p.x = tx; p.y = ny; p.h = HOP;
    return true;
  }
  function action(s, i, a){
    const p = s.pl[i];
    if (!p || !a || a.k !== 'in' || !DIRS[a.d] || s.over || s.wait > 0 || p.dead > 0) return null;
    if (p.h > 0) { p.q = a.d; return s; }
    return startHop(s, p, a.d) ? s : null;
  }
  function kill(s, p, why){
    p.dead = s.solo ? 1e9 : 1.5; p.why = why; p.deaths++; p.q = -1; p.h = 0;
  }
  function tick(s, dt){
    if (s.over) return;
    if (s.wait > 0) { s.wait -= dt; s.t += dt; return; }
    s.t += dt;
    for (let i = 0; i < s.pl.length; i++) {
      const p = s.pl[i];
      if (p.dead > 0) {
        p.dead -= dt;
        if (p.dead <= 0) {                                    // back on the last safe grass
          let y = Math.max(0, p.y - 1); while (y > 0 && lane(s.seed, y).type !== 'grass') y--;
          const L = lane(s.seed, y); let x = 4; for (let k = 0; k < W; k++) { const c = 4 + (k % 2 ? 1 : -1) * Math.ceil(k / 2); if (c >= 0 && c < W && !L.trees.includes(c)) { x = c; break; } }
          Object.assign(p, { x, y, fx: x, fy: y, dead: 0, why: '', h: 0, safe: .8 });
          p.best = Math.max(y, Math.min(p.best, y + 3));
        }
        continue;
      }
      if (p.safe > 0) p.safe -= dt;
      if (p.h > 0) {
        p.h -= dt;
        // cars and trains can hit you mid hop
        const row = p.h > HOP / 2 ? p.fy : p.y, L = lane(s.seed, row);
        if (L.type === 'road' || L.type === 'rail') { const why = danger(s.seed, row, p.h > HOP / 2 ? p.fx : p.x, s.t); if (why) { p.y = row; if (row === p.fy) p.x = p.fx; kill(s, p, why); continue; } }
        if (p.h > 0) continue;
        p.h = 0;
        if (p.y > p.best) p.best = p.y;
      }
      const L = lane(s.seed, p.y);
      const why = danger(s.seed, p.y, p.x, s.t);
      if (why) { kill(s, p, why); continue; }
      if (L.type === 'river') {
        p.x += L.speed * dt; p.fx = p.x;
        if (p.x < -.6 || p.x > W - .4) { kill(s, p, 'water'); continue; }
      }
      if (p.q >= 0) { const d = p.q; p.q = -1; startHop(s, p, d); }
    }
    if (s.solo) {
      const p = s.pl[0];
      if (p.dead > 0) { s.over = true; return; }
      // the screen creeps up; fall off the bottom and the run ends
      if (p.best > 0) s.cam += dt * (.34 + Math.min(.5, p.best / 300));
      s.cam = Math.max(s.cam, p.y);
      if (p.y + .5 < s.cam - 1.8) { kill(s, p, 'slow'); s.over = true; }
      return;
    }
    const done = s.pl.findIndex(p => p.best >= s.goal && !p.dead);
    if (done >= 0) { s.over = true; s.win = done; return; }
    if (s.t > 40 + s.goal * 2) {
      const top = Math.max(...s.pl.map(p => p.best)), who = s.pl.filter(p => p.best === top);
      s.over = true; s.win = who.length === 1 ? s.pl.indexOf(who[0]) : -1;
    }
  }
  function result(s){
    if (!s.over) return null;
    return { winner: s.win >= 0 ? s.win : null, draw: s.win < 0, text: s.win >= 0 ? (s.names ? s.names[s.win] : 'Player') + ' got there first' : 'Time ran out, level at the front', scores: s.pl.map(p => p.best) };
  }

  /* ---------- bots ---------- */
  const SKILL = [null,
    { think: .62, blind: .22, look: 0 }, { think: .42, blind: .11, look: .08 }, { think: .28, blind: .05, look: .12 },
    { think: .2, blind: .02, look: .18 }, { think: .05, blind: .002, look: .24 }];
  const minds = new WeakMap();
  function safeAt(s, x, y, from, until){
    for (let t = from; t <= until + 1e-6; t += .05) {
      const L = lane(s.seed, y);
      const px = L.type === 'river' ? x + L.speed * (t - from) : x;
      if (px < -.4 || px > W - .6 || danger(s.seed, y, px, s.t + t)) return false;
    }
    return true;
  }
  function ai(s, i, diff){
    const p = s.pl[i], k = SKILL[diff] || SKILL[3];
    if (!p || p.dead > 0 || p.h > 0 || s.wait > 0 || s.over) return null;
    let m = minds.get(s); if (!m) minds.set(s, m = []);
    if (m[i] > s.t && (diff < 4 || safeAt(s, p.x, p.y, 0, .15))) return null;
    const here = lane(s.seed, p.y);
    const order = [0, p.x < 4 ? 3 : 1, p.x < 4 ? 1 : 3, 2];
    const find = look => {
      for (const d of order) {
        const [dx, dy] = DIRS[d], ny = p.y + dy;
        if (ny < 0 || ny < p.best - 4) continue;
        const L = lane(s.seed, ny), nx = L.type === 'river' ? p.x + dx : Math.round(p.x + dx);
        if (nx < 0 || nx > W - 1 || (L.type === 'grass' && L.trees.includes(nx))) continue;
        if (!safeAt(s, nx, ny, L.type === 'river' ? HOP : .04, HOP + (L.type === 'river' ? .02 : look))) continue;
        if (d !== 0 && L.type === 'grass' && here.type === 'grass' && ahead(s, nx, ny) <= ahead(s, p.x, p.y)) continue;
        return d;
      }
      return -1;
    };
    let pick = find(k.look);
    // about to be run over where it stands: anything that gets out of the way will do
    if (pick < 0 && diff > 2 && !safeAt(s, p.x, p.y, 0, .3)) {
      m[i] = 0;
      pick = find(0);
    }
    if (pick < 0 && here.type === 'grass') {                  // walk around a tree toward the nearest way forward
      const cx = Math.round(p.x);
      let best = 99;
      for (let x = 0; x < W; x++) if (ahead(s, x, p.y) > 0 && Math.abs(x - cx) < best && clear(here, cx, x)) { best = Math.abs(x - cx); pick = x > cx ? 3 : 1; }
      if (best === 0) pick = -1;
    }
    if (Math.random() < k.blind) pick = 0;
    if (pick < 0) { m[i] = s.t + .05; return null; }
    m[i] = s.t + k.think * (.7 + Math.random() * .6);
    return { k: 'in', d: pick };
  }
  const ahead = (s, x, y) => { const L = lane(s.seed, y + 1); return L.type === 'grass' && L.trees.includes(Math.round(x)) ? 0 : 1; };
  const clear = (L, a, b) => { for (let x = Math.min(a, b); x <= Math.max(a, b); x++) if (L.trees.includes(x)) return false; return true; };

  /* ---------- drawing ---------- */
  function box(g, x, y, w, h, top, side, lift){
    g.fillStyle = side; g.fillRect(x, y - lift + h, w, lift);
    g.fillStyle = top; g.fillRect(x, y - lift, w, h);
  }
  function drawBird(g, cx, cy, u, color, d, z, squash){
    const s = u * .62;
    g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(cx - s / 2, cy - s * .2, s, s * .62);
    const y = cy - z - s * .55, w = s * (1 + squash), h = s * .78 * (1 - squash);
    box(g, cx - w / 2, y, w, h, color, '#b9b2a2', s * .26);
    const top = y - s * .26;
    g.fillStyle = '#c4503e'; g.fillRect(cx - s * .09, top - s * .14, s * .18, s * .22);
    const [dx, dy] = DIRS[d];
    g.fillStyle = '#d67d2c';
    if (d === 0) g.fillRect(cx - s * .13, top - s * .02, s * .26, s * .14);
    else g.fillRect(cx + dx * w * .55 - s * .13, top + h * .45 - dy * h * .45, s * .26, s * .18);
    g.fillStyle = '#1a1a1a';
    const ey = d === 2 ? top + h * .55 : top + h * .26;
    if (d === 1) g.fillRect(cx - s * .28, ey, s * .12, s * .12);
    else if (d === 3) g.fillRect(cx + s * .16, ey, s * .12, s * .12);
    else { g.fillRect(cx - s * .27, ey, s * .12, s * .12); g.fillRect(cx + s * .15, ey, s * .12, s * .12); }
  }
  // draws the world into the rectangle (ox, 0, w, h), looking at row cam
  function drawView(g, s, ox, w, h, cam, t, me){
    const u = w / W, rows = Math.ceil(h / u) + 2;
    g.save(); g.beginPath(); g.rect(ox, 0, w, h); g.clip(); g.translate(ox, 0);
    const top = y => h - (y - cam + 1.8) * u;                 // screen y of the top edge of row y
    const first = Math.floor(cam) - 3;
    for (let y = first + rows + 2; y >= first; y--) {
      const L = lane(s.seed, y), ty = top(y);
      g.fillStyle = L.type === 'grass' ? (y % 2 ? '#93bd6c' : '#9cc675') : L.type === 'road' ? '#56565a' : L.type === 'river' ? '#6aa6c9' : '#b3a58b';
      g.fillRect(0, ty, w, u + 1);
      if (y < 0) { g.fillStyle = '#86ae61'; g.fillRect(0, ty, w, u + 1); }
      if (L.type === 'road' && lane(s.seed, y + 1).type === 'road') { g.fillStyle = '#cfcbbd'; for (let x = .15; x < W; x += 1.5) g.fillRect(x * u, ty - 1, u * .6, 2); }
      if (L.type === 'rail') {
        g.fillStyle = '#7a6a52'; for (let x = .15; x < W; x += .55) g.fillRect(x * u, ty + u * .14, u * .22, u * .72);
        g.fillStyle = '#3f3d39'; g.fillRect(0, ty + u * .27, w, u * .08); g.fillRect(0, ty + u * .66, w, u * .08);
      }
      if (!s.solo && y === s.goal) for (let x = 0; x < W * 2; x++) for (let k = 0; k < 2; k++) { g.fillStyle = (x + k) % 2 ? '#1a1a1a' : '#fff'; g.fillRect(x * u / 2, ty + k * u / 2, u / 2 + .5, u / 2 + .5); }
    }
    for (let y = first + rows + 2; y >= first; y--) {
      const L = lane(s.seed, y), ty = top(y);
      if (L.type === 'grass') for (const x of L.trees) {
        box(g, x * u + u * .38, ty + u * .55, u * .24, u * .2, '#8a6240', '#6d4d32', u * .1);
        box(g, x * u + u * .14, ty + u * .2, u * .72, u * .5, '#4d8a5c', '#376b44', u * (.38 + hash(s.seed, y, x) * .25));
      }
      if (L.type === 'river') for (const a of movers(L, t)) box(g, a * u, ty + u * .26, L.len * u, u * .58, '#a9784e', '#7d5636', u * .12);
      if (L.type === 'road') for (const a of movers(L, t)) {
        const cx = a * u, cw = L.len * u;
        g.fillStyle = '#1a1a1a'; g.fillRect(cx + u * .12, ty + u * .74, u * .26, u * .16); g.fillRect(cx + cw - u * .38, ty + u * .74, u * .26, u * .16);
        box(g, cx, ty + u * .3, cw, u * .42, L.color, 'rgba(0,0,0,.55)', u * .14);
        const cab = L.dir > 0 ? cx + cw - u * .62 : cx + u * .14;
        box(g, cab, ty + u * .3, u * .48, u * .34, '#fff', '#c9c4b8', u * .28);
        g.fillStyle = '#34506b'; g.fillRect(L.dir > 0 ? cab + u * .34 : cab + u * .04, ty + u * .06, u * .1, u * .26);
      }
      if (L.type === 'rail') {
        const tr = train(L, t);
        g.fillStyle = '#1a1a1a'; g.fillRect(u * .3, ty - u * .12, u * .12, u * .6);
        g.fillStyle = tr.warn && Math.floor(t * 8) % 2 ? '#e0412f' : '#6f6b63'; g.fillRect(u * .2, ty - u * .3, u * .32, u * .26);
        if (tr.x != null) for (let k = 0; k < 4; k++) box(g, (tr.x + k * 3.02) * u, ty + u * .2, u * 2.9, u * .52, '#c4503e', '#7c2f24', u * .34);
      }
      // hoppers on this row, so things in front cover them
      s.pl.forEach((p, i) => {
        const hop = p.h > 0 ? p.h / HOP : 0;
        const py = p.y + (p.fy - p.y) * hop, px = p.x + (p.fx - p.x) * hop;
        if (Math.round(py) !== y) return;
        const cx = (px + .5) * u, cy = top(py) + u * .62;
        if (!s.solo && i !== me) g.globalAlpha = .45;
        if (p.dead > 0) {
          if (p.why === 'water') { g.strokeStyle = '#fff'; g.lineWidth = 3; const r = u * (.25 + (t * 2) % .35); g.strokeRect(cx - r, cy - r * .6, r * 2, r * 1.2); }
          else { g.fillStyle = COLORS[i]; g.fillRect(cx - u * .42, cy - u * .1, u * .84, u * .24); g.fillStyle = '#c4503e'; g.fillRect(cx - u * .08, cy - u * .1, u * .16, u * .24); }
        } else if (!(p.safe > 0 && Math.floor(t * 12) % 2)) drawBird(g, cx, cy, u, COLORS[i], p.d, hop ? Math.sin(Math.PI * hop) * u * .42 : 0, hop > .8 ? .14 : 0);
        g.globalAlpha = 1;
      });
    }
    g.restore();
  }

  /* ---------- screens ---------- */
  const CSS = `.g-road-hop{touch-action:none}
.g-road-hop .kit-stage{padding:6px;touch-action:none}`;
  const KEYSETS = [
    { KeyW: 0, KeyA: 1, KeyS: 2, KeyD: 3 }, { ArrowUp: 0, ArrowLeft: 1, ArrowDown: 2, ArrowRight: 3 },
    { KeyI: 0, KeyJ: 1, KeyK: 2, KeyL: 3 }, { Numpad8: 0, Numpad4: 1, Numpad5: 2, Numpad6: 3 }
  ];
  // swipe to move, a plain tap hops forward. who(clientX) picks the player.
  function gestures(el, who, go){
    const down = new Map();
    const start = e => { if (!e.target.closest('button')) down.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
    const end = e => {
      const a = down.get(e.pointerId); down.delete(e.pointerId);
      if (!a) return;
      const dx = e.clientX - a.x, dy = e.clientY - a.y;
      go(who(a.x), Math.max(Math.abs(dx), Math.abs(dy)) < 18 ? 0 : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 1) : (dy > 0 ? 2 : 0));
    };
    const cancel = e => down.delete(e.pointerId);
    el.addEventListener('pointerdown', start); addEventListener('pointerup', end); addEventListener('pointercancel', cancel);
    return () => { removeEventListener('pointerup', end); removeEventListener('pointercancel', cancel); };
  }

  function mountRace(el, ctx){
    const A = window.Arcade, kit = A.kit;
    const k = kit.frame(el); k.root.classList.add('g-road-hop');
    const local = ctx.me < 0;
    const mine = local ? ctx.players.map((p, i) => p.bot ? -1 : i).filter(i => i >= 0) : [ctx.me];
    let s = null, got = 0, raf = 0, cams = [], reported = false, history = [], nextMark = 0;
    const send = (p, d) => { if (!s || s.wait > 0 || s.over || !s.pl[p] || s.pl[p].dead > 0) return; if (local) ctx.send({ k: 'in', d }, p); else ctx.send({ k: 'in', d }); };
    const unkeys = kit.keys((_, down, e) => {
      if (!down) return;
      if (local) mine.forEach((p, n) => { const d = KEYSETS[n] && KEYSETS[n][e.code]; if (d != null) send(p, d); });
      else { const d = KEYSETS[0][e.code] != null ? KEYSETS[0][e.code] : e.code === 'Space' ? 0 : KEYSETS[1][e.code]; if (d != null) send(ctx.me, d); }
    });
    const views = () => local ? mine : [ctx.me];
    const cv = kit.canvas(k.stage, (g, w, h) => {
      if (!s) return;
      const list = views(), n = list.length, gap = 4, vw = (w - gap * (n - 1)) / n;
      const age = Math.min(.1, (performance.now() - got) / 1000);
      g.fillStyle = '#faf8f3'; g.fillRect(0, 0, w, h);
      list.forEach((p, i) => {
        const me = s.pl[p];
        cams[p] = cams[p] == null ? me.y : cams[p] + (me.y - cams[p]) * .12;
        const ox = i * (vw + gap), u = vw / W;
        // a taller view than one screen needs shows more road ahead
        drawView(g, s, ox, vw, h, cams[p] - Math.max(0, h / u - 13) * .25, s.t + age, p);
        g.textAlign = 'center'; g.textBaseline = 'middle';
        if (local) {
          g.fillStyle = '#1a1a1a'; g.fillRect(ox, 0, vw, 22);
          g.fillStyle = COLORS[p]; g.font = '700 12px system-ui, sans-serif';
          g.fillText(ctx.name(p) + '  ' + me.best + '  (' + ['WASD', 'arrows', 'IJKL', 'numpad'][i] + ')', ox + vw / 2, 12, vw - 6);
        }
        if (s.wait > 0) {
          g.fillStyle = 'rgba(250,248,243,.94)'; g.fillRect(ox, h * .3, vw, 74);
          g.fillStyle = '#1a1a1a'; g.font = '700 30px Georgia, serif'; g.fillText(String(Math.ceil(s.wait)), ox + vw / 2, h * .3 + 26);
          g.fillStyle = '#6f6b63'; g.font = '13px system-ui, sans-serif'; g.fillText('First to row ' + s.goal, ox + vw / 2, h * .3 + 56, vw - 8);
        }
      });
    }, null);
    // keep each view a sensible shape on wide screens
    const shape = () => { const n = views().length || 1; k.stage.style.maxWidth = Math.min(1400, n * Math.max(240, k.root.clientHeight * .56)) + 'px'; k.stage.style.width = '100%'; k.stage.style.margin = '0 auto'; };
    const ro = new ResizeObserver(shape); ro.observe(k.root); shape();
    const off = gestures(k.stage, x => { const r = k.stage.getBoundingClientRect(); return mine[Math.max(0, Math.min(mine.length - 1, Math.floor((x - r.left) / r.width * mine.length)))]; }, send);
    const loop = () => { raf = requestAnimationFrame(loop); cv.redraw(); };
    raf = requestAnimationFrame(loop);
    ctx.onState((st, prev) => {
      s = st; got = performance.now();
      const lead = s.pl.map((p, i) => i).sort((a, b) => s.pl[b].best - s.pl[a].best);
      k.stats(lead.map(i => [!local && i === ctx.me ? 'You' : String(ctx.name(i)).slice(0, 10), s.pl[i].best + '/' + s.goal]));
      if (s.wait <= 0 && s.t - 2.5 >= nextMark) { nextMark += 2; history.push(s.pl.map(p => p.best)); }
      if (prev) s.pl.forEach((p, i) => {
        const q = prev.pl[i];
        if (!mine.includes(i)) return;
        if (p.dead > 0 && !(q.dead > 0)) ctx.sfx('bad');
        else if (p.h > q.h) ctx.sfx('tick');
      });
      if (prev && prev.wait > 0 && s.wait <= 0) ctx.sfx('good');
      if (s.over && !reported) {
        reported = true;
        history.push(s.pl.map(p => p.best));
        if (!local && s.win === ctx.me) ctx.save.set('wins', ctx.save.get('wins', 0) + 1);
        A.ui.report(el, { title: result(s).text, series: history.length > 3 ? s.pl.map((_, i) => ({ name: ctx.name(i), color: ['#8b867b', '#e3b23c', '#d9739a', '#3b6ea8'][i], data: history.map(r => r[i]) })) : [], xLabel: 'Time', yLabel: 'Rows', stats: [['Time', Math.round(s.t - 2.5) + 's'], ['Your squashes', local ? s.pl.reduce((a, p) => a + p.deaths, 0) : s.pl[ctx.me].deaths]] });
      }
    });
    return { destroy(){ cancelAnimationFrame(raf); ro.disconnect(); off(); unkeys(); cv.destroy(); k.destroy(); } };
  }

  function mountSolo(el, ctx){
    const A = window.Arcade, kit = A.kit;
    const k = kit.frame(el); k.root.classList.add('g-road-hop');
    let s = create(1, 1, 0, true), raf = 0, last = performance.now(), acc = 0, rep = null, cam = 0, best = ctx.save.get('best', 0), ended = 0;
    const restart = () => { if (rep) rep.close(); rep = null; s = create((Math.random() * 1e9) | 0, 1, 0, true); cam = 0; ended = 0; hud(); };
    const hud = () => k.stats([['Rows', s.pl[0].best], ['Best', Math.max(best, s.pl[0].best)]]);
    const go = d => { if (!s.over && !el.querySelector('.rp-bar') && action(s, 0, { k: 'in', d })) ctx.sfx('tick'); };
    const unkeys = kit.keys((key, down, e) => {
      if (!down) return;
      if (s.over) { if (key === ' ' || key === 'Enter') restart(); return; }
      const d = KEYSETS[0][e.code] != null ? KEYSETS[0][e.code] : e.code === 'Space' ? 0 : KEYSETS[1][e.code];
      if (d != null) go(d);
    });
    const cv = kit.canvas(k.stage, (g, w, h) => {
      const u = w / W;
      drawView(g, s, 0, w, h, cam - Math.max(0, h / u - 13) * .25, s.t, 0);
      if (!s.pl[0].best && !s.over) {
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 15px system-ui, sans-serif';
        g.fillStyle = 'rgba(250,248,243,.94)'; g.fillRect(0, h * .24, w, 40);
        g.fillStyle = '#1a1a1a'; g.fillText('Tap to hop. Swipe to sidestep.', w / 2, h * .24 + 21, w - 10);
      }
    }, 9 / 14);
    const off = gestures(k.stage, () => 0, (_, d) => go(d));
    k.buttons([{ label: 'New run', onClick: restart }]);
    restart();
    function finish(){
      const p = s.pl[0], isBest = p.best > best;
      if (isBest) { best = p.best; ctx.save.set('best', best); if (ctx.best) ctx.best.set(best); }
      const why = { car: 'Hit by a car', train: 'Hit by the train', water: 'Fell in the river', slow: 'Left behind' }[p.why] || '';
      rep = A.ui.report(el, { title: isBest ? 'New best: ' + p.best : p.best + ' rows', sub: why, stats: [['Best', best], ['Time', Math.round(s.t) + 's']], buttons: [{ label: 'Hop again', primary: true, onClick: restart }] });
      hud();
    }
    function frame(now){
      raf = requestAnimationFrame(frame);
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      acc += dt;
      while (acc >= 1 / 60) {
        acc -= 1 / 60;
        if (!s.over) {
          const before = s.pl[0].best;
          tick(s, 1 / 60);
          if (s.pl[0].best !== before) hud();
          if (s.over) { ctx.sfx('bad'); ended = .7; }
        } else {
          s.t += 1 / 60;                                       // traffic keeps moving after a crash
          if (ended > 0) { ended -= 1 / 60; if (ended <= 0) finish(); }
        }
      }
      cam += (s.cam - cam) * Math.min(1, dt * 9);
      cv.redraw();
    }
    raf = requestAnimationFrame(frame);
    return { destroy(){ cancelAnimationFrame(raf); off(); unkeys(); if (rep) rep.close(); cv.destroy(); k.destroy(); } };
  }

  function cover(){
    let r = '<rect width="512" height="512" fill="#9cc675"/><rect y="96" width="512" height="96" fill="#6aa6c9"/><rect y="256" width="512" height="160" fill="#56565a"/>';
    for (let x = 20; x < 512; x += 110) r += `<rect x="${x}" y="332" width="54" height="8" fill="#cfcbbd"/>`;
    r += '<rect x="60" y="116" width="200" height="54" fill="#a9784e"/><rect x="330" y="116" width="150" height="54" fill="#a9784e"/><rect x="300" y="268" width="170" height="52" fill="#c4503e"/><rect x="30" y="354" width="150" height="50" fill="#3b6ea8"/>';
    r += '<rect x="212" y="410" width="96" height="76" fill="#fff"/><rect x="212" y="486" width="96" height="18" fill="#b9b2a2"/><rect x="246" y="388" width="28" height="30" fill="#c4503e"/><rect x="240" y="404" width="40" height="20" fill="#d67d2c"/><rect x="228" y="432" width="16" height="16" fill="#1a1a1a"/><rect x="276" y="432" width="16" height="16" fill="#1a1a1a"/>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade && window.Arcade.css) window.Arcade.css(CSS);
  Arcade.register({
    id: 'road-hop', title: 'Road Hop', tagline: 'Cross roads, rivers and tracks.', cat: 'arcade',
    how: 'Tap to hop forward and swipe to move sideways or back. Dodge cars and trains, ride logs over the water, and race friends to the line.',
    colors: ['#4d8a5c', '#24432d'], kind: 'realtime', players: { min: 2, max: 4 }, modes: ['ai', 'local', 'party'],
    campaignLabel: 'Endless run', campaign: mountSolo, campaignOptions: false,
    options: [{ id: 'goal', label: 'Race to row', hint: 'How far you have to hop to win.', type: 'select', choices: [{ v: 15, label: '15' }, { v: 30, label: '30' }, { v: 60, label: '60' }, { v: 120, label: '120' }], default: 60 }],
    init, action, tick, ai, result, cover, mount: mountRace,
    sim: { W, create, lane, movers, train, danger }
  });
})();
