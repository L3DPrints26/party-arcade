(function () {
'use strict';
/* ---------------- rules ---------------- */
// A piece is a 4 bit mask of open sides: 1 up, 2 right, 4 down, 8 left. A tap turns it a quarter clockwise.
// Solved when every opening meets an opening next to it and everything is joined to the source.
const N = 1, E = 2, S = 4, W = 8;
const rot = (m, k) => { for (let i = (k === undefined ? 1 : k) & 3; i > 0; i--) m = ((m << 1) & 15) | (m >> 3); return m; };
const bits = m => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1);
const turns = m => { const s = new Set(); for (let k = 0; k < 4; k++) s.add(rot(m, k)); return [...s]; };
// [width, height] at the first and last level of each pack
const PLAN = [[[3, 3], [4, 4]], [[4, 4], [5, 5]], [[5, 5], [6, 6]], [[6, 6], [7, 7]], [[7, 7], [8, 8]], [[7, 9], [8, 10]]];
const PER = 25, COUNT = PLAN.length * PER;
const PACKS = ['Starter', 'Easy', 'Medium', 'Tricky', 'Hard', 'Expert'];
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// which cells carry power from the source, and whether the board is solved
function check(m, w, h, src) {
  const n = w * h, on = new Uint8Array(n), st = [src];
  on[src] = 1;
  let loose = 0;
  for (let i = 0; i < n; i++) {
    const x = i % w, y = (i / w) | 0;
    if ((m[i] & N) && (y === 0 || !(m[i - w] & S))) loose++;
    if ((m[i] & W) && (x === 0 || !(m[i - 1] & E))) loose++;
    if ((m[i] & E) && (x === w - 1 || !(m[i + 1] & W))) loose++;
    if ((m[i] & S) && (y === h - 1 || !(m[i + w] & N))) loose++;
  }
  while (st.length) {
    const i = st.pop(), x = i % w, y = (i / w) | 0;
    if ((m[i] & N) && y > 0 && (m[i - w] & S) && !on[i - w]) { on[i - w] = 1; st.push(i - w); }
    if ((m[i] & S) && y < h - 1 && (m[i + w] & N) && !on[i + w]) { on[i + w] = 1; st.push(i + w); }
    if ((m[i] & W) && x > 0 && (m[i - 1] & E) && !on[i - 1]) { on[i - 1] = 1; st.push(i - 1); }
    if ((m[i] & E) && x < w - 1 && (m[i + 1] & W) && !on[i + 1]) { on[i + 1] = 1; st.push(i + 1); }
  }
  let all = true; for (let i = 0; i < n; i++) if (!on[i]) all = false;
  return { on, loose, win: all && loose === 0 };
}
// count the ways to turn the pieces so the board is solved (stops at cap). Returns { count, first, capped }.
function solutions(m0, w, h, src, cap) {
  const n = w * h, opts = m0.map(turns), cur = new Array(n);
  let count = 0, first = null, nodes = 0, capped = false;
  const ok = (i, m) => {
    const x = i % w, y = (i / w) | 0;
    if ((x === 0 && (m & W)) || (y === 0 && (m & N)) || (x === w - 1 && (m & E)) || (y === h - 1 && (m & S))) return false;
    if (x > 0 && !!(m & W) !== !!(cur[i - 1] & E)) return false;
    if (y > 0 && !!(m & N) !== !!(cur[i - w] & S)) return false;
    return true;
  };
  (function go(i) {
    if (count >= cap || capped) return;
    if (i === n) { if (check(cur, w, h, src).win) { count++; if (!first) first = cur.slice(); } return; }
    for (const m of opts[i]) if (ok(i, m)) { cur[i] = m; if (++nodes > 3e6) { capped = true; return; } go(i + 1); }
  })(0);
  return { count, first, capped };
}
// a random tree over the grid (plus a few extra links so some pieces become crosses and tees)
function tree(w, h, rng, loops) {
  const n = w * h, m = new Array(n).fill(0), seen = new Uint8Array(n), list = [], src = (rng() * n) | 0;
  seen[src] = 1; list.push(src);
  const nbrs = i => { const x = i % w, y = (i / w) | 0, o = []; if (y > 0) o.push([i - w, N, S]); if (x < w - 1) o.push([i + 1, E, W]); if (y < h - 1) o.push([i + w, S, N]); if (x > 0) o.push([i - 1, W, E]); return o; };
  let left = n - 1;
  while (left > 0) {
    const i = rng() < .55 ? list[list.length - 1] : list[(rng() * list.length) | 0];
    const o = nbrs(i).filter(q => !seen[q[0]]);
    if (!o.length) { if (list[list.length - 1] === i) list.pop(); else list.splice(list.indexOf(i), 1); if (!list.length) break; continue; }
    const q = o[(rng() * o.length) | 0];
    m[i] |= q[1]; m[q[0]] |= q[2]; seen[q[0]] = 1; list.push(q[0]); left--;
  }
  for (let i = 0; i < n; i++) for (const q of nbrs(i)) if (q[0] > i && !(m[i] & q[1]) && rng() < loops) { m[i] |= q[1]; m[q[0]] |= q[2]; }
  return { m, src };
}
function planOf(level) {
  const pack = Math.min(PLAN.length - 1, Math.floor((level - 1) / PER)), i = level - 1 - pack * PER, t = i / (PER - 1), [a, b] = PLAN[pack];
  return { pack, i, w: Math.round(a[0] + (b[0] - a[0]) * t), h: Math.round(a[1] + (b[1] - a[1]) * t), loops: .03 + pack * .012 + t * .02 };
}
const cache = {};
// level -> { level, w, h, src, sol, start, par, unique }. Same every time. Many pieces start in the wrong place.
function makeLevel(level) {
  if (cache[level]) return cache[level];
  const P = planOf(level), rng = rngFrom(level * 2654435761 + 11);
  let best = null;
  for (let tries = 0; tries < 14; tries++) {
    const t = tree(P.w, P.h, rng, P.loops), r = solutions(t.m, P.w, P.h, t.src, 2);
    if (!r.count) continue;
    if (!best || r.count < best.count) best = { t, count: r.count };
    if (r.count === 1) break;
  }
  const t = best.t, n = P.w * P.h;
  let start;
  do { start = t.m.map(m => rot(m, (rng() * 4) | 0)); } while (check(start, P.w, P.h, t.src).win);
  let par = 0;
  for (let i = 0; i < n; i++) { let k = 0; while (rot(start[i], k) !== t.m[i]) k++; par += k; }
  return cache[level] = { level, w: P.w, h: P.h, src: t.src, sol: t.m, start, par, unique: best.count === 1 };
}
const starsFor = (taps, par, helps) => { const s = taps <= par ? 3 : taps <= Math.ceil(par * 1.35) + 2 ? 2 : 1; return helps ? Math.min(2, s) : s; };

/* ---------------- UI ---------------- */
const CSS = `
.g-pipe-fit{position:absolute;inset:0;background:#faf8f3;color:#1a1a1a;--bg:#faf8f3;--surface:#fff;--surface-2:#fff;--surface-3:#e8e3d7;--line:#d9d4c8;--text:#1a1a1a;--muted:#6f6b63;--faint:#9a958b;--accent:#1a1a1a;--on-accent:#faf8f3;--display:Georgia,"Times New Roman",serif}
.g-pipe-fit .pane{position:absolute;inset:0}
.g-pipe-fit .btn{background:transparent;color:#1a1a1a;box-shadow:inset 0 0 0 1.5px #1a1a1a;border-radius:999px;min-height:42px}
.g-pipe-fit .btn.primary{background:#1a1a1a;color:#faf8f3}
.g-pipe-fit .ls-title,.g-pipe-fit .ls-tab b,.g-pipe-fit .rp-bar-t b,.g-pipe-fit .rp-card h3,.g-pipe-fit .howto-card h3{font-stretch:normal}
.g-pipe-fit .ls-tab b{font-size:15px}
.g-pipe-fit .lv{min-height:56px;border-radius:6px;background:#fff;box-shadow:inset 0 0 0 1px #d9d4c8}
.g-pipe-fit .lv.done{background:#ebe6d9}
.g-pipe-fit .lv.cur{box-shadow:inset 0 0 0 2px #1a1a1a}
.g-pipe-fit .lv-c{font-size:20px}
.g-pipe-fit .rp-bar{border-top:1.5px solid #1a1a1a;border-radius:0}
.g-pipe-fit .howto-card{border:1.5px solid #1a1a1a;border-radius:10px}
.g-pipe-fit canvas{cursor:pointer}
`;
const ease = t => 1 - Math.pow(1 - t, 3);

function mount(el, ctx) {
  const A = window.Arcade, K = A.kit, col = K.colors;
  const mk = cls => { const e = document.createElement('div'); e.className = cls; el.append(e); return e; };
  const root = mk('g-pipe-fit'), mapPane = document.createElement('div'), playPane = document.createElement('div');
  mapPane.className = playPane.className = 'pane'; root.append(mapPane, playPane); playPane.hidden = true;
  const kit = K.frame(playPane), O = ctx.opts || {};
  let level = 0, w = 3, h = 3, src = 0, m = [], sol = [], par = 0, taps = 0, hist = [], helps = 0, spin = {}, hl = {}, shake = null, raf = 0, alive = true, done = false, report = null, timer = 0, began = 0, help = null, geo = null, win = null;
  const ls = A.ui.levelSelect(mapPane, { count: COUNT, pack: PER, packs: PACKS, save: ctx.save, title: 'Pipe Fit', onPick: l => start(l) });

  function persist() { if (level && !done) ctx.save.set('play', { level, m, hist, taps, helps }); }
  function ui() {
    win = check(m, w, h, src);
    const lit = win.on.reduce((a, b) => a + b, 0);
    kit.stats([['Level', level], ['Turns', taps]].concat(O.par === false ? [] : [['Par', par]], O.power === false ? [] : [['Powered', lit + '/' + w * h]]));
    kit.note('');
    if (done) return;
    kit.buttons([{ label: 'Levels', onClick: leave }]
      .concat(O.undo === false ? [] : [{ label: 'Undo', disabled: !hist.length, onClick: undo }])
      .concat(O.hints === false ? [] : [{ label: 'Hint', onClick: hint1 }])
      .concat([{ label: 'Restart', onClick: () => start(level, true) }]));
  }
  function closeReport() { clearTimeout(timer); if (report) { report.close(); report = null; } kit.root.style.bottom = ''; }
  function start(l, fresh) {
    closeReport();
    level = l; done = false; spin = {}; hl = {}; shake = null;
    const L = makeLevel(l), saved = ctx.save.get('play', null);
    w = L.w; h = L.h; src = L.src; sol = L.sol; par = L.par;
    if (!fresh && saved && saved.level === l && saved.m.length === w * h) ({ m, hist, taps, helps } = saved);
    else { m = L.start.slice(); hist = []; taps = 0; helps = 0; }
    began = Date.now(); mapPane.hidden = true; playPane.hidden = false;
    ui(); persist(); how(); kick();
  }
  function leave() { closeReport(); persist(); level = 0; playPane.hidden = true; mapPane.hidden = false; ls.refresh(); }
  function how() { if (!help) help = A.ui.howTo(playPane, { key: 'pipe-fit', title: 'How to play', steps: ['Tap a piece to turn it a quarter turn clockwise.', 'Connect every pipe end to another, with nothing left open, so power reaches every piece from the round source.', 'Powered pipes turn blue. Fewer turns earn more stars. Hint fixes one piece.'] }); }
  function turn(i, k, back) {
    m[i] = rot(m[i], k); spin[i] = { t: performance.now(), k: back ? -k : k === 3 ? -1 : k };
  }
  function tap(i) {
    if (done || i < 0) return;
    if (bits(m[i]) === 4) { shake = { i, t: performance.now() }; ctx.sfx('tick'); kick(); return; }
    const kk = O.dir === 'ccw' ? 3 : 1; turn(i, kk); hist.push([i, kk, 1]); taps++; ctx.sfx('tap'); hl = {};
    after();
  }
  function undo() {
    if (done || !hist.length) return;
    const [i, k, tp] = hist.pop(); turn(i, 4 - k, true); if (tp === 1 || (tp === undefined && k === 1)) taps = Math.max(0, taps - 1); ctx.sfx('tap'); after();
  }
  function hint1() {
    if (done) return;
    const bad = []; for (let i = 0; i < m.length; i++) if (m[i] !== sol[i] && bits(m[i]) !== 4) bad.push(i);
    if (!bad.length) return;
    const i = bad[(Math.random() * bad.length) | 0]; let k = 0; while (rot(m[i], k) !== sol[i]) k++;
    turn(i, k); hist.push([i, k]); helps++; hl = {}; hl[i] = performance.now(); ctx.sfx('good'); after();
  }
  function after() { ui(); persist(); if (win.win) finish(); kick(); }
  function finish() {
    done = true; ctx.save.set('play', null); kit.buttons([]);
    const stars = starsFor(taps, par, helps); ls.complete(level, stars);
    const secs = Math.round((Date.now() - began) / 1000), L = level;
    timer = setTimeout(() => {
      if (!alive || level !== L) return;
      ctx.sfx('win');
      report = A.ui.report(playPane, {
        title: 'Level ' + L + ' connected', sub: taps + ' turns, par ' + par,
        stats: [['Turns', taps], ['Par', par], ['Time', Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0')], ['Hints', helps]],
        buttons: (L < COUNT ? [{ label: 'Next level', primary: true, onClick: () => start(L + 1, true) }] : []).concat([{ label: 'Levels', onClick: leave }])
      });
      requestAnimationFrame(() => { if (report && report.el) kit.root.style.bottom = report.el.offsetHeight + 'px'; });
    }, 520);
  }

  function arms(g, mask, c, lw) {
    g.lineWidth = lw; g.lineCap = 'butt'; g.beginPath();
    if (mask & N) { g.moveTo(0, 0); g.lineTo(0, -c / 2 - .5); } if (mask & E) { g.moveTo(0, 0); g.lineTo(c / 2 + .5, 0); }
    if (mask & S) { g.moveTo(0, 0); g.lineTo(0, c / 2 + .5); } if (mask & W) { g.moveTo(0, 0); g.lineTo(-c / 2 - .5, 0); }
    g.stroke();
  }
  function draw(g, W, H) {
    if (!m.length) return;
    const now = performance.now(), c = Math.min(W / w, H / h, 96), ox = (W - c * w) / 2, oy = (H - c * h) / 2;
    geo = { ox, oy, c };
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#fff'; g.fillRect(ox, oy, c * w, c * h);
    g.strokeStyle = col.line; g.lineWidth = 1; g.beginPath();
    for (let i = 1; i < w; i++) { g.moveTo(ox + i * c, oy); g.lineTo(ox + i * c, oy + c * h); }
    for (let i = 1; i < h; i++) { g.moveTo(ox, oy + i * c); g.lineTo(ox + c * w, oy + i * c); }
    g.stroke();
    const place = (i, fn) => {
      const x = ox + (i % w + .5) * c, y = oy + (((i / w) | 0) + .5) * c;
      let a = 0, dx = 0;
      const s = spin[i];
      if (s) { const q = Math.min(1, (now - s.t) / 130); a = -s.k * (Math.PI / 2) * (1 - ease(q)); }
      if (shake && shake.i === i) dx = Math.sin((now - shake.t) / 22) * 3 * Math.max(0, 1 - (now - shake.t) / 200);
      g.save(); g.translate(x + dx, y); g.rotate(a); fn(); g.restore();
    };
    const lw = c * .3, inner = c * .17;
    // ink outline of all pipes first, so joins stay clean, then the colored fill
    for (let i = 0; i < m.length; i++) place(i, () => { g.strokeStyle = col.ink; arms(g, m[i], c, lw); g.fillStyle = col.ink; g.beginPath(); g.arc(0, 0, lw / 2, 0, 7); g.fill(); });
    for (let i = 0; i < m.length; i++) place(i, () => {
      const lit = win.on[i] && O.power !== false, f = lit ? col.blue : '#cfc9ba';
      g.strokeStyle = f; arms(g, m[i], c, inner); g.fillStyle = f; g.beginPath(); g.arc(0, 0, inner / 2, 0, 7); g.fill();
    });
    // source and sinks
    for (let i = 0; i < m.length; i++) place(i, () => {
      if (i === src) { g.fillStyle = col.orange; g.strokeStyle = col.ink; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, c * .27, 0, 7); g.fill(); g.stroke(); g.fillStyle = col.ink; g.beginPath(); g.arc(0, 0, c * .08, 0, 7); g.fill(); }
      else if (bits(m[i]) === 1) { g.fillStyle = win.on[i] && O.power !== false ? col.green : '#fff'; g.strokeStyle = col.ink; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, c * .2, 0, 7); g.fill(); g.stroke(); }
    });
    for (const k in hl) { const t = now - hl[k]; if (t < 900) { const i = +k, x = ox + (i % w) * c, y = oy + ((i / w) | 0) * c; g.strokeStyle = col.red; g.lineWidth = 3; g.strokeRect(x + 2, y + 2, c - 4, c - 4); } }
    g.strokeStyle = col.ink; g.lineWidth = 1.5; g.strokeRect(ox, oy, c * w, c * h);
  }
  const cv = K.canvas(kit.stage, draw);
  function frame() {
    raf = 0; const now = performance.now();
    for (const k in spin) if (now - spin[k].t > 140) delete spin[k];
    if (shake && now - shake.t > 200) shake = null;
    for (const k in hl) if (now - hl[k] > 900) delete hl[k];
    cv.redraw();
    if (Object.keys(spin).length || shake || Object.keys(hl).length) kick();
  }
  function kick() { if (!raf && alive) raf = requestAnimationFrame(frame); }
  cv.el.addEventListener('pointerdown', e => {
    e.preventDefault(); if (!geo) return;
    const p = cv.point(e), x = Math.floor((p.x - geo.ox) / geo.c), y = Math.floor((p.y - geo.oy) / geo.c);
    tap(x >= 0 && y >= 0 && x < w && y < h ? y * w + x : -1);
  });
  const unkey = K.keys((k, dn) => { if (dn && level && (k === 'u' || k === 'z') && O.undo !== false) undo(); else if (dn && level && k === 'h' && O.hints !== false) hint1(); else if (dn && level && k === 'r') start(level, true); });
  return { destroy() { alive = false; cancelAnimationFrame(raf); clearTimeout(timer); unkey(); cv.destroy(); help && help.close(); ls.destroy(); root.remove(); } };
}

const SPEC = {
  id: 'pipe-fit', title: 'Pipe Fit', tagline: 'Turn pipes until power reaches all', cat: 'puzzle', kind: 'solo', look: 'paper',
  how: 'Tap a piece to turn it. Join every pipe end to another so power flows from the round source to every piece, with nothing left open. 150 levels from 3 by 3 up to 8 by 10.',
  colors: ['#3b6ea8', '#1d3a5c'], players: { min: 1, max: 1 }, modes: [],
  options: [
    { id: 'power', label: 'Show powered pipes', hint: 'Pipes that power reaches turn blue. Off keeps them all grey', type: 'toggle', default: true },
    { id: 'dir', label: 'Turn direction', hint: 'Which way a tap turns a piece', type: 'select', choices: [{ v: 'cw', label: 'Clockwise' }, { v: 'ccw', label: 'Counterclockwise' }], default: 'cw' },
    { id: 'hints', label: 'Hint button', hint: 'Fixes one piece. Using it costs stars', type: 'toggle', default: true },
    { id: 'undo', label: 'Undo button', hint: 'Take back turns', type: 'toggle', default: true },
    { id: 'par', label: 'Show par turns', hint: 'The turn count needed for three stars', type: 'toggle', default: true }
  ],
  cover() {
    const b = '#1a1a1a', f = '#3b6ea8';
    const p = (x, y, d) => `<path d="${d}" transform="translate(${x} ${y})" fill="none" stroke="${b}" stroke-width="64" stroke-linecap="butt"/>`;
    const q = (x, y, d, c) => `<path d="${d}" transform="translate(${x} ${y})" fill="none" stroke="${c}" stroke-width="34" stroke-linecap="butt"/>`;
    const segs = [[116, 116, 'M0 0H88'], [116, 116, 'M0 0V88'], [256, 116, 'M-52 0H52'], [256, 116, 'M0 0V52'], [396, 116, 'M-88 0H0V88'], [116, 256, 'M0 -52V52'], [256, 256, 'M-52 0H52M0 -52V52'], [396, 256, 'M0 -52V52'], [116, 396, 'M0 -88V0H88'], [256, 396, 'M-52 0H52'], [396, 396, 'M-52 0H0']];
    let t = '<rect x="46" y="46" width="420" height="420" fill="#fff" stroke="#1a1a1a" stroke-width="6"/>';
    segs.forEach(s => { t += p(s[0], s[1], s[2]); }); segs.forEach(s => { t += q(s[0], s[1], s[2], f); });
    t += `<circle cx="116" cy="116" r="40" fill="#d67d2c" stroke="${b}" stroke-width="8"/><circle cx="396" cy="396" r="28" fill="#4d8a5c" stroke="${b}" stroke-width="8"/>`;
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}</svg>`;
  },
  mount
};
SPEC.logic = { PLAN, PER, COUNT, N, E, S, W, rot, bits, turns, check, solutions, tree, planOf, makeLevel, starsFor, rngFrom };
if (typeof document !== 'undefined') Arcade.css(CSS);
Arcade.register(SPEC);
})();
