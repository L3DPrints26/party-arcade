(function () {
'use strict';
/* ---------------- rules ---------------- */
// board: array of n*n numbers, tile k belongs at index k-1, 0 is the blank (last index when solved)
const PLAN = [[25, 3], [25, 4], [25, 4], [25, 5], [25, 6]];
const COUNT = PLAN.reduce((a, p) => a + p[0], 0);
const PACKS = ['3 by 3', '4 by 4, easy', '4 by 4, hard', '5 by 5', '6 by 6'];
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const goal = n => { const b = []; for (let i = 1; i < n * n; i++) b.push(i); b.push(0); return b; };
const isGoal = b => { for (let i = 0; i < b.length - 1; i++) if (b[i] !== i + 1) return false; return b[b.length - 1] === 0; };
const NB = {};
function nbrs(n) {
  if (NB[n]) return NB[n];
  const out = [];
  for (let i = 0; i < n * n; i++) { const r = (i / n) | 0, c = i % n, a = []; if (r > 0) a.push(i - n); if (c > 0) a.push(i - 1); if (c < n - 1) a.push(i + 1); if (r < n - 1) a.push(i + n); out.push(a); }
  return NB[n] = out;
}
// tap tile i: the whole run between it and the blank slides one step toward the blank.
// Returns the source indices of the tiles that moved (each now sits one step on), or null.
function slide(b, n, i) {
  const z = b.indexOf(0);
  if (i === z || i < 0 || i >= b.length) return null;
  const r = (i / n) | 0, c = i % n, zr = (z / n) | 0, zc = z % n;
  if (r !== zr && c !== zc) return null;
  const step = r === zr ? (zc > c ? 1 : -1) : (zr > r ? n : -n), moved = [];
  let k = z;
  while (k !== i) { b[k] = b[k - step]; moved.push(k - step); k -= step; }
  b[i] = 0;
  return moved;
}
// parity check: a position can be solved when this is true
function solvable(b, n) {
  let inv = 0;
  for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) if (b[i] && b[j] && b[i] > b[j]) inv++;
  const z = b.indexOf(0), rowFromBottom = n - ((z / n) | 0);
  return n % 2 ? inv % 2 === 0 : (inv + rowFromBottom) % 2 === 1;
}
// 3 by 3: every position, with its exact distance from solved
let T3 = null;
function table3() {
  if (T3) return T3;
  const dist = new Map(), layers = [], nb = nbrs(3), g = '123456780';
  dist.set(g, 0);
  let cur = [g];
  while (cur.length) {
    layers.push(cur);
    const nx = [];
    for (const s of cur) {
      const z = s.indexOf('0'), d = dist.get(s) + 1;
      for (const q of nb[z]) { const a = s.split(''); a[z] = a[q]; a[q] = '0'; const t = a.join(''); if (!dist.has(t)) { dist.set(t, d); nx.push(t); } }
    }
    cur = nx;
  }
  return T3 = { dist, layers };
}
const manh = (t, p, n) => t ? Math.abs((((t - 1) / n) | 0) - ((p / n) | 0)) + Math.abs((t - 1) % n - p % n) : 0;
// optimal solution by iterative deepening with a node cap. Returns a list of tile indices to tap, one blank step each, or null.
function ida(start, n, cap) {
  const b = start.slice(), nb = nbrs(n), N = n * n;
  let h = 0; for (let p = 0; p < N; p++) h += manh(b[p], p, n);
  let z = b.indexOf(0), nodes = 0, aborted = false;
  const path = [];
  function dfs(g, bound, last) {
    if (h === 0) return -1;
    const f = g + h;
    if (f > bound) return f;
    if (++nodes > cap) { aborted = true; return Infinity; }
    let min = Infinity;
    for (const q of nb[z]) {
      if (q === last) continue;
      const t = b[q], dh = manh(t, z, n) - manh(t, q, n), oz = z;
      b[z] = t; b[q] = 0; z = q; h += dh; path.push(q);
      const r = dfs(g + 1, bound, oz);
      if (r === -1) return -1;
      path.pop(); h -= dh; z = oz; b[q] = t; b[oz] = 0;
      if (r < min) min = r;
      if (aborted) return min;
    }
    return min;
  }
  let bound = h;
  while (bound < 200) {
    const r = dfs(0, bound, -1);
    if (r === -1) return path.slice();
    if (aborted || r === Infinity) return null;
    bound = r;
  }
  return null;
}
// quick, not always shortest: weighted A*
function wastar(start, n, w, cap) {
  const N = n * n, nb = nbrs(n);
  const open = [], seen = new Map();
  const hf = b => { let h = 0; for (let p = 0; p < N; p++) h += manh(b[p], p, n); return h; };
  const push = o => { open.push(o); let i = open.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (open[p].f <= o.f) break; open[i] = open[p]; i = p; } open[i] = o; };
  const pop = () => {
    const top = open[0], last = open.pop();
    if (open.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1].f < open[c].f) c++; if (open[c].f >= last.f) break; open[i] = open[c]; i = c; } open[i] = last; }
    return top;
  };
  const h0 = hf(start);
  push({ b: start.slice(), g: 0, h: h0, f: w * h0, prev: null, q: -1, z: start.indexOf(0) });
  seen.set(start.join(','), 0);
  let nodes = 0;
  while (open.length && nodes++ < cap) {
    const o = pop();
    if (o.h === 0) { const p = []; for (let x = o; x.prev; x = x.prev) p.push(x.q); return p.reverse(); }
    for (const q of nb[o.z]) {
      const b = o.b.slice(), t = b[q]; b[o.z] = t; b[q] = 0;
      const key = b.join(','), g = o.g + 1;
      if (seen.has(key) && seen.get(key) <= g) continue;
      seen.set(key, g);
      const h = o.h + manh(t, o.z, n) - manh(t, q, n);
      push({ b, g, h, f: g + w * h, prev: o, q, z: q });
    }
  }
  return null;
}
// next tile to tap, from any position. n = 3 is exact, others use the solvers, then fall back to any move that gets a tile closer.
function hint(b, n) {
  const z = b.indexOf(0);
  if (n === 3) {
    const { dist } = table3(), d = dist.get(b.join('')), s = b.join('');
    for (const q of nbrs(3)[z]) { const a = s.split(''); a[z] = a[q]; a[q] = '0'; if (dist.get(a.join('')) === d - 1) return q; }
  }
  const p = (n === 4 ? ida(b, n, 60000) : null) || wastar(b, n, 2, 20000) || wastar(b, n, 8, 30000);
  if (p && p.length) return p[0];
  let best = -1, bd = 0;
  for (const q of nbrs(n)[z]) { const d = manh(b[q], q, n) - manh(b[q], z, n); if (d > bd) { bd = d; best = q; } }
  return best >= 0 ? best : nbrs(n)[z][0];
}
function planOf(level) {
  let i = level - 1;
  for (let k = 0; k < PLAN.length; k++) { if (i < PLAN[k][0]) return { pack: k, n: PLAN[k][1], i, len: PLAN[k][0] }; i -= PLAN[k][0]; }
  return { pack: PLAN.length - 1, n: 6, i: PLAN[PLAN.length - 1][0] - 1, len: PLAN[PLAN.length - 1][0] };
}
const WALK = { 1: [16, 32], 2: [30, 54], 3: [30, 100], 4: [40, 140] };
// level -> { level, n, b, par, grade }. Same every time.
function makeLevel(level) {
  const P = planOf(level), n = P.n, rng = rngFrom(level * 7919 + 13), t = P.len > 1 ? P.i / (P.len - 1) : 0;
  if (n === 3) {
    const { dist, layers } = table3(), d = Math.min(layers.length - 1, Math.round(6 + t * 24)), L = layers[d];
    const s = L[(rng() * L.length) | 0];
    return { level, n, b: s.split('').map(Number), par: d, grade: d, exact: true };
  }
  const walk = P.pack === 0 ? 0 : Math.round(WALK[P.pack][0] + t * (WALK[P.pack][1] - WALK[P.pack][0]));
  const nb = nbrs(n);
  let b, tries = 0, sol;
  do {
    b = goal(n); let z = n * n - 1, last = -1; sol = [];
    for (let s = 0; s < walk; s++) {
      const opts = nb[z].filter(q => q !== last), q = opts[(rng() * opts.length) | 0];
      b[z] = b[q]; b[q] = 0; sol.push(z); last = z; z = q;
    }
    sol.reverse();                       // tiles to tap, in order, to undo the scramble
  } while (isGoal(b) && ++tries < 5);
  let par = null, exact = false;
  if (n === 4) { const p = ida(b, 4, 250000); if (p) { par = p.length; exact = true; } }
  if (par == null) { const p = n < 6 ? wastar(b, n, 2, n === 4 ? 40000 : 15000) : null; par = Math.min(walk, p ? p.length : walk); }
  return { level, n, b, par, grade: par, exact, sol };
}
const starsFor = (moves, par, hints, n) => {
  const s = moves <= Math.ceil(par * (n > 4 ? 1.8 : 1.3)) + 2 ? 3 : moves <= par * 2 + 6 ? 2 : 1;
  return hints ? Math.min(s, 2) : s;
};

/* ---------------- UI ---------------- */
const CSS = `
.g-slide-tiles{position:absolute;inset:0;background:#faf8f3;color:#1a1a1a;--bg:#faf8f3;--surface:#fff;--surface-2:#fff;--surface-3:#e8e3d7;--line:#d9d4c8;--text:#1a1a1a;--muted:#6f6b63;--faint:#9a958b;--accent:#1a1a1a;--on-accent:#faf8f3;--display:Georgia,"Times New Roman",serif}
.g-slide-tiles .pane{position:absolute;inset:0}
.g-slide-tiles .btn{background:transparent;color:#1a1a1a;box-shadow:inset 0 0 0 1.5px #1a1a1a;border-radius:999px;min-height:42px}
.g-slide-tiles .btn.primary{background:#1a1a1a;color:#faf8f3}
.g-slide-tiles .ls-title,.g-slide-tiles .ls-tab b,.g-slide-tiles .rp-bar-t b,.g-slide-tiles .rp-card h3,.g-slide-tiles .howto-card h3{font-stretch:normal}
.g-slide-tiles .ls-tab b{font-size:15px}
.g-slide-tiles .lv{min-height:56px;border-radius:6px;background:#fff;box-shadow:inset 0 0 0 1px #d9d4c8}
.g-slide-tiles .lv.done{background:#ebe6d9}
.g-slide-tiles .lv.cur{box-shadow:inset 0 0 0 2px #1a1a1a}
.g-slide-tiles .lv-c{font-size:20px}
.g-slide-tiles .rp-bar{border-top:1.5px solid #1a1a1a;border-radius:0}
.g-slide-tiles .howto-card{border:1.5px solid #1a1a1a;border-radius:10px}
.g-slide-tiles .kit-btn{min-width:56px;padding:0 10px}
.g-slide-tiles canvas{cursor:pointer}
`;
const ease = t => 1 - Math.pow(1 - t, 3);
const PAL = ['#c4503e', '#3b6ea8', '#e3b23c', '#4d8a5c', '#76589e', '#d67d2c', '#2f8c88', '#f1ede3', '#ffffff'];
// a flat picture, different for every level, drawn once and cut into tiles
function drawPicture(level, size) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), rng = rngFrom(level * 101 + 7), pick = () => PAL[(rng() * 7) | 0];
  const bg = ['#f1ede3', '#e4dfd2', '#dfe9ef'][(rng() * 3) | 0];
  g.fillStyle = bg; g.fillRect(0, 0, size, size);
  g.lineWidth = Math.max(2, size / 90); g.strokeStyle = '#1a1a1a'; g.lineJoin = 'round';
  const S = size, used = [];
  for (let k = 0; k < 11; k++) {
    let col; do { col = pick(); } while (used.slice(-2).includes(col)); used.push(col);
    g.fillStyle = col; g.beginPath();
    const x = rng() * S, y = rng() * S, r = S * (.12 + rng() * .22), kind = (rng() * 4) | 0;
    if (kind === 0) g.arc(x, y, r, 0, 7);
    else if (kind === 1) g.rect(x - r, y - r * .7, r * 2, r * 1.4);
    else if (kind === 2) { g.moveTo(x, y - r); g.lineTo(x + r, y + r * .8); g.lineTo(x - r, y + r * .8); g.closePath(); }
    else { g.moveTo(x - r, y); g.lineTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.closePath(); }
    g.fill(); g.stroke();
  }
  g.beginPath(); g.moveTo(0, S * (.3 + rng() * .4)); g.lineTo(S, S * (.3 + rng() * .4)); g.stroke();
  return c;
}

function mount(el, ctx) {
  const A = window.Arcade, K = A.kit, col = K.colors;
  const mk = cls => { const e = document.createElement('div'); e.className = cls; el.append(e); return e; };
  const root = mk('g-slide-tiles'), mapPane = document.createElement('div'), playPane = document.createElement('div');
  mapPane.className = playPane.className = 'pane'; root.append(mapPane, playPane); playPane.hidden = true;
  const kit = K.frame(playPane);
  const O = ctx.opts || {};
  let level = 0, n = 3, b = [], par = 0, moves = 0, hist = [], hints = 0, undos = 0, pic = O.style ? O.style === 'picture' : !!ctx.save.get('pic', false), picture = null;
  let anim = null, hl = null, shake = null, raf = 0, alive = true, done = false, report = null, timer = 0, began = 0, down = null, help = null;
  const ls = A.ui.levelSelect(mapPane, { count: COUNT, pack: 25, packs: PACKS, save: ctx.save, title: 'Slide Tiles', onPick: l => start(l) });

  function persist() { if (level && !done) ctx.save.set('play', { level, b, par, moves, hist, hints, undos }); }
  function ui() {
    kit.stats([['Level', level], ['Moves', moves]].concat(O.par === false ? [] : [['Par', par]]));
    kit.note(done ? '' : (hints ? 'Hint used' : ''));
    if (done) return;
    kit.buttons([{ label: 'Levels', onClick: leave }]
      .concat(O.undo === false ? [] : [{ label: 'Undo', disabled: !hist.length, onClick: undo }])
      .concat(O.hints === false ? [] : [{ label: 'Hint', onClick: hint1 }])
      .concat([{ label: 'Restart', onClick: () => start(level, true) }]));
  }
  function closeReport() { clearTimeout(timer); if (report) { report.close(); report = null; } kit.root.style.bottom = ''; }
  function start(l, fresh) {
    closeReport();
    level = l; done = false; anim = hl = shake = null;
    const saved = ctx.save.get('play', null);
    if (!fresh && saved && saved.level === l) ({ b, par, moves, hist, hints, undos } = saved), n = Math.round(Math.sqrt(b.length));
    else { const L = makeLevel(l); n = L.n; b = L.b.slice(); par = L.par; moves = 0; hist = []; hints = 0; undos = 0; }
    picture = null; began = Date.now();
    mapPane.hidden = true; playPane.hidden = false;
    ui(); persist(); how(); kick();
  }
  function leave() { closeReport(); persist(); level = 0; playPane.hidden = true; mapPane.hidden = false; ls.refresh(); }
  function how() { if (!help) help = A.ui.howTo(playPane, { key: 'slide-tiles', title: 'How to play', steps: ['Tap a tile next to the blank to slide it in. Tap further along the row and the whole row slides.', 'Put the tiles in order, 1 first and the blank last. Fewer moves earn more stars.', 'Picture mode shows a drawing cut into pieces. Hint shows the next move.'] }); }
  function undo() {
    if (done || !hist.length) return;
    const h = hist.pop(); b = h.b; moves = Math.max(0, moves - h.mv); undos++; anim = hl = null;
    ui(); persist(); kick();
  }
  function hint1() { if (done) return; hl = { i: hint(b, n), t: performance.now() }; hints++; ctx.sfx('tap'); ui(); persist(); kick(); }
  function tap(i) {
    if (done || i < 0) return;
    const before = b.slice(), m = slide(b, n, i), now = performance.now();
    if (!m) { shake = { i, t: now }; ctx.sfx('bad'); kick(); return; }
    hist.push({ b: before, mv: m.length });
    moves += m.length; hl = null;
    anim = { t: now, moved: m }; anim.step = (() => { const z = before.indexOf(0), r = (i / n) | 0; return r === ((z / n) | 0) ? (z > i ? 1 : -1) : (z > i ? n : -n); })();
    ctx.sfx('tap'); ui(); persist();
    if (isGoal(b)) finish();
    kick();
  }
  function finish() {
    done = true; ctx.save.set('play', null); kit.note('');
    const stars = starsFor(moves, par, hints, n); ls.complete(level, stars);
    const secs = Math.round((Date.now() - began) / 1000), L = level;
    timer = setTimeout(() => {
      if (!alive || level !== L) return;
      ctx.sfx('win'); kit.buttons([]);
      report = A.ui.report(playPane, {
        title: 'Level ' + L + ' solved', sub: moves + ' moves, par ' + par + ' ' + '•'.repeat(stars),
        stats: [['Moves', moves], ['Par', par], ['Time', Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0')], ['Hints', hints]],
        buttons: (L < COUNT ? [{ label: 'Next level', primary: true, onClick: () => start(L + 1, true) }] : []).concat([{ label: 'Levels', onClick: leave }])
      });
      requestAnimationFrame(() => { if (report && report.el) kit.root.style.bottom = report.el.offsetHeight + 'px'; });
    }, 380);
  }

  let geo = null;
  function draw(g, w, h) {
    if (!b.length) return;
    const now = performance.now(), size = Math.min(w, h) - 14, cell = size / n, ox = (w - size) / 2, oy = (h - size) / 2, gap = Math.max(2, cell * .04);
    geo = { ox, oy, cell, size };
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#e4dfd2'; g.beginPath(); g.roundRect(ox - 4, oy - 4, size + 8, size + 8, 8); g.fill();
    g.strokeStyle = col.ink; g.lineWidth = 1.5; g.beginPath(); g.roundRect(ox - 4, oy - 4, size + 8, size + 8, 8); g.stroke();
    if (pic && !picture) picture = drawPicture(level, n * 64);
    const q = anim ? Math.min(1, (now - anim.t) / 110) : 1, e = ease(q);
    const fs = Math.max(12, cell * (n > 4 ? .42 : .5));
    for (let p = 0; p < b.length; p++) {
      const t = b[p]; if (!t) continue;
      let r = (p / n) | 0, c = p % n, dx = 0, dy = 0;
      if (anim && q < 1 && anim.moved.includes(p - anim.step)) { const k = 1 - e; dx = -(anim.step === 1 ? 1 : anim.step === -1 ? -1 : 0) * k * cell; dy = -(anim.step === n ? 1 : anim.step === -n ? -1 : 0) * k * cell; }
      if (shake && shake.i === p) dx += Math.sin((now - shake.t) / 22) * 4 * Math.max(0, 1 - (now - shake.t) / 200);
      const x = ox + c * cell + gap / 2 + dx, y = oy + r * cell + gap / 2 + dy, s = cell - gap, home = t === p + 1;
      g.save(); g.beginPath(); g.roundRect(x, y, s, s, Math.min(8, s * .12)); g.clip();
      if (pic) {
        const sx = ((t - 1) % n) * 64, sy = (((t - 1) / n) | 0) * 64;
        g.drawImage(picture, sx, sy, 64, 64, x, y, s, s);
      } else { g.fillStyle = home && O.home !== false ? '#e3dcc8' : '#fff'; g.fillRect(x, y, s, s); }
      g.restore();
      g.strokeStyle = col.ink; g.lineWidth = 1.5; g.beginPath(); g.roundRect(x, y, s, s, Math.min(8, s * .12)); g.stroke();
      if (hl && hl.i === p && now - hl.t < 2600) { g.lineWidth = 4; g.strokeStyle = col.red; g.beginPath(); g.roundRect(x + 2, y + 2, s - 4, s - 4, Math.min(6, s * .1)); g.stroke(); }
      g.fillStyle = col.ink; g.textAlign = pic ? 'left' : 'center'; g.textBaseline = 'middle';
      if (pic) { g.font = '700 ' + Math.max(10, cell * .22) + 'px Georgia,serif'; g.fillStyle = '#fff'; g.strokeStyle = col.ink; g.lineWidth = 3; g.strokeText(t, x + s * .1, y + s * .2); g.fillText(t, x + s * .1, y + s * .2); }
      else { g.font = '700 ' + fs + 'px Georgia,"Times New Roman",serif'; g.fillText(t, x + s / 2, y + s / 2 + fs * .04); }
    }
  }
  const cv = K.canvas(kit.stage, draw);
  function frame() {
    raf = 0; const now = performance.now();
    if (anim && now - anim.t >= 110) anim = null;
    if (shake && now - shake.t >= 200) shake = null;
    cv.redraw();
    if (hl && now - hl.t >= 2600) hl = null;
    if (anim || shake || hl) kick();
  }
  function kick() { if (!raf && alive) raf = requestAnimationFrame(frame); }
  const cellAt = p => { if (!geo) return -1; const c = Math.floor((p.x - geo.ox) / geo.cell), r = Math.floor((p.y - geo.oy) / geo.cell); return c < 0 || r < 0 || c >= n || r >= n ? -1 : r * n + c; };
  cv.el.addEventListener('pointerdown', e => { e.preventDefault(); const p = cv.point(e); down = { i: cellAt(p), x: p.x, y: p.y }; });
  cv.el.addEventListener('pointerup', e => {
    e.preventDefault(); if (!down) return;
    const p = cv.point(e), d = down; down = null;
    if (d.i < 0) return;
    const dx = p.x - d.x, dy = p.y - d.y;
    if (Math.hypot(dx, dy) < 10 || !geo) return tap(d.i);
    // a swipe pushes the tile in that direction when the blank is that way
    const z = b.indexOf(0), r = (d.i / n) | 0, c = d.i % n, zr = (z / n) | 0, zc = z % n;
    const horiz = Math.abs(dx) > Math.abs(dy), ok = horiz ? (r === zr && Math.sign(zc - c) === Math.sign(dx)) : (c === zc && Math.sign(zr - r) === Math.sign(dy));
    if (ok) tap(d.i); else { shake = { i: d.i, t: performance.now() }; ctx.sfx('bad'); kick(); }
  });
  cv.el.addEventListener('pointercancel', () => { down = null; });
  const unkey = K.keys((k, dn) => {
    if (!dn || !level || done) return;
    const z = b.indexOf(0), r = (z / n) | 0, c = z % n;
    if (k === 'ArrowLeft' && c < n - 1) tap(z + 1); else if (k === 'ArrowRight' && c > 0) tap(z - 1);
    else if (k === 'ArrowUp' && r < n - 1) tap(z + n); else if (k === 'ArrowDown' && r > 0) tap(z - n);
    else if ((k === 'u' || k === 'z') && O.undo !== false) undo(); else if (k === 'h' && O.hints !== false) hint1(); else if (k === 'r') start(level, true);
  });
  return { destroy() { alive = false; cancelAnimationFrame(raf); clearTimeout(timer); unkey(); cv.destroy(); help && help.close(); ls.destroy(); root.remove(); } };
}

const SPEC = {
  id: 'slide-tiles', title: 'Slide Tiles', tagline: 'Slide the tiles back into order', cat: 'puzzle', kind: 'solo', look: 'paper',
  how: 'Tap a tile beside the blank to slide it in, or swipe it. Put the numbers in order, or rebuild the picture. Boards from 3 by 3 to 6 by 6, 125 levels, each graded by a solver.',
  colors: ['#3b6ea8', '#1d3a5c'], players: { min: 1, max: 1 }, modes: [],
  options: [
    { id: 'style', label: 'Tile style', hint: 'Plain numbers, or a drawing cut into pieces', type: 'select', choices: [{ v: 'numbers', label: 'Numbers' }, { v: 'picture', label: 'Picture' }], default: 'numbers' },
    { id: 'home', label: 'Shade tiles in place', hint: 'Tiles already in the right spot get a darker color', type: 'toggle', default: true },
    { id: 'hints', label: 'Hint button', hint: 'Shows the next move. Using it caps the stars at 2', type: 'toggle', default: true },
    { id: 'undo', label: 'Undo button', hint: 'Take back moves', type: 'toggle', default: true },
    { id: 'par', label: 'Show par moves', hint: 'The move count needed for three stars', type: 'toggle', default: true }
  ],
  cover() {
    let t = '';
    const v = [[1, 2, 3], [4, 5, 6], [7, 0, 8]], fill = ['#c4503e', '#e3b23c', '#3b6ea8', '#4d8a5c', '#76589e', '#d67d2c', '#2f8c88', '#faf8f3'];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const k = v[r][c]; if (!k) continue;
      t += `<rect x="${60 + c * 130}" y="${60 + r * 130}" width="118" height="118" rx="10" fill="${fill[k - 1]}" stroke="#1a1a1a" stroke-width="6"/><text x="${119 + c * 130}" y="${142 + r * 130}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="64" fill="${k === 8 ? '#1a1a1a' : '#fff'}">${k}</text>`;
    }
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}</svg>`;
  },
  mount
};
SPEC.logic = { PLAN, COUNT, goal, isGoal, slide, solvable, table3, ida, wastar, hint, makeLevel, planOf, starsFor, rngFrom, nbrs };
if (typeof document !== 'undefined') Arcade.css(CSS);
Arcade.register(SPEC);
})();
