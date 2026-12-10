(function () {
'use strict';
/* ---------------- rules ---------------- */
// A move jumps a peg over a neighbor peg into an empty hole beyond it. The neighbor is taken off. End with one peg.
const SQ = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const SHAPES = {
  triangle: { name: 'Triangle', tri: 5 },
  plus: { name: 'Small cross', rows: ['.###.', '#####', '#####', '#####', '.###.'] },
  diamond: { name: 'Diamond', rows: ['...#...', '..###..', '.#####.', '#######', '.#####.', '..###..', '...#...'] },
  english: { name: 'English cross', rows: ['..###..', '..###..', '#######', '#######', '#######', '..###..', '..###..'] },
  french: { name: 'French cross', rows: ['..###..', '.#####.', '#######', '#######', '#######', '.#####.', '..###..'] }
};
const ORDER = ['triangle', 'plus', 'diamond', 'english', 'french'];
// [fewest pegs, most pegs] over the 25 levels of each board
const RANGE = { triangle: [4, 11], plus: [5, 14], diamond: [5, 15], english: [6, 20], french: [6, 22] };
// full boards with one hole (checked with the solver in tests)
const CLASSIC = [['triangle', 0], ['english', 7], ['english', 16], ['english', 2]];
const PER = 25, COUNT = ORDER.length * PER + CLASSIC.length;
const PACKS = ['Triangle', 'Small cross', 'Diamond', 'English cross', 'French cross', 'Classic'];
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const GEO = {}, POW = Array.from({ length: 40 }, (_, i) => Math.pow(2, i));
function geometry(id) {
  if (GEO[id]) return GEO[id];
  const S = SHAPES[id], cells = [], at = new Map();
  let dirs;
  if (S.tri) {
    dirs = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1]];
    for (let r = 0; r < S.tri; r++) for (let c = 0; c <= r; c++) { at.set(r + ',' + c, cells.length); cells.push({ u: r, v: c, x: c - r / 2, y: r * .866 }); }
  } else {
    dirs = SQ.map(d => [d[1], d[0]]);
    S.rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '#') { at.set(r + ',' + c, cells.length); cells.push({ u: r, v: c, x: c, y: r }); } }));
  }
  const lines = [];
  cells.forEach((c, a) => dirs.forEach(([du, dv]) => {
    const b = at.get((c.u + du) + ',' + (c.v + dv)), d = at.get((c.u + 2 * du) + ',' + (c.v + 2 * dv));
    if (b != null && d != null) lines.push([a, b, d]);
  }));
  const xs = cells.map(c => c.x), ys = cells.map(c => c.y);
  return GEO[id] = { id, n: cells.length, cells, lines, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}
const count = pegs => { let k = 0; for (const v of pegs) k += v; return k; };
const movesOf = (geo, pegs) => geo.lines.filter(([a, b, c]) => pegs[a] && pegs[b] && !pegs[c]);
function jump(pegs, m) { pegs[m[0]] = 0; pegs[m[1]] = 0; pegs[m[2]] = 1; }
function unjump(pegs, m) { pegs[m[0]] = 1; pegs[m[1]] = 1; pegs[m[2]] = 0; }
// search for a way to leave one peg. Returns { path, nodes } or null (no way, or cap reached).
function solve(geo, start, cap) {
  const st = start.slice(), dead = new Set(), path = [];
  let mask = 0, nodes = 0;
  st.forEach((v, i) => { if (v) mask += POW[i]; });
  const lim = cap || 400000;
  function go(left) {
    if (left === 1) return true;
    if (dead.has(mask)) return false;
    if (++nodes > lim) throw 0;
    for (const m of geo.lines) {
      if (st[m[0]] && st[m[1]] && !st[m[2]]) {
        jump(st, m); mask += POW[m[2]] - POW[m[0]] - POW[m[1]]; path.push(m);
        if (go(left - 1)) return true;
        path.pop(); unjump(st, m); mask -= POW[m[2]] - POW[m[0]] - POW[m[1]];
      }
    }
    dead.add(mask);
    return false;
  }
  try { return go(count(st)) ? { path: path.slice(), nodes } : { path: null, nodes }; } catch (e) { return { path: null, nodes, capped: true }; }
}
// Build backwards from one peg: every step puts a peg back the way a jump would have taken it away,
// so the result can always be solved.
function build(geo, k, rng) {
  for (let tries = 0; tries < 200; tries++) {
    const pegs = Array(geo.n).fill(0);
    pegs[(rng() * geo.n) | 0] = 1;
    let n = 1;
    while (n < k) {
      const opts = geo.lines.filter(([a, b, c]) => pegs[c] && !pegs[a] && !pegs[b]);
      if (!opts.length) break;
      const m = opts[(rng() * opts.length) | 0];
      pegs[m[2]] = 0; pegs[m[0]] = 1; pegs[m[1]] = 1; n++;
    }
    if (n === k) return pegs;
  }
  return null;
}
function planOf(level) {
  if (level > ORDER.length * PER) return { pack: ORDER.length, classic: CLASSIC[level - ORDER.length * PER - 1] };
  const pack = Math.floor((level - 1) / PER), i = (level - 1) % PER, r = RANGE[ORDER[pack]];
  return { pack, shape: ORDER[pack], k: Math.round(r[0] + (r[1] - r[0]) * i / (PER - 1)), i };
}
function makeLevel(level) {
  const P = planOf(level);
  if (P.classic) {
    const geo = geometry(P.classic[0]), pegs = Array(geo.n).fill(1); pegs[P.classic[1]] = 0;
    return { level, shape: P.classic[0], pegs, k: geo.n - 1 };
  }
  const geo = geometry(P.shape), rng = rngFrom(level * 104729 + 17);
  let pegs = null, k = P.k;
  while (!pegs && k > 2) { pegs = build(geo, k, rng); if (!pegs) k--; }
  return { level, shape: P.shape, pegs, k };
}
const starsFor = help => help === 0 ? 3 : help <= 3 ? 2 : 1;

/* ---------------- UI ---------------- */
const CSS = `
.g-peg-solitaire{position:absolute;inset:0;background:#faf8f3;color:#1a1a1a;--bg:#faf8f3;--surface:#fff;--surface-2:#fff;--surface-3:#e8e3d7;--line:#d9d4c8;--text:#1a1a1a;--muted:#6f6b63;--faint:#9a958b;--accent:#1a1a1a;--on-accent:#faf8f3;--display:Georgia,"Times New Roman",serif}
.g-peg-solitaire .pane{position:absolute;inset:0}
.g-peg-solitaire .btn{background:transparent;color:#1a1a1a;box-shadow:inset 0 0 0 1.5px #1a1a1a;border-radius:999px;min-height:42px}
.g-peg-solitaire .btn.primary{background:#1a1a1a;color:#faf8f3}
.g-peg-solitaire .ls-title,.g-peg-solitaire .ls-tab b,.g-peg-solitaire .rp-bar-t b,.g-peg-solitaire .rp-card h3,.g-peg-solitaire .howto-card h3{font-stretch:normal}
.g-peg-solitaire .ls-tab b{font-size:15px}
.g-peg-solitaire .lv{min-height:56px;border-radius:6px;background:#fff;box-shadow:inset 0 0 0 1px #d9d4c8}
.g-peg-solitaire .lv.done{background:#ebe6d9}
.g-peg-solitaire .lv.cur{box-shadow:inset 0 0 0 2px #1a1a1a}
.g-peg-solitaire .lv-c{font-size:20px}
.g-peg-solitaire .rp-bar{border-top:1.5px solid #1a1a1a;border-radius:0}
.g-peg-solitaire .howto-card{border:1.5px solid #1a1a1a;border-radius:10px}
.g-peg-solitaire canvas{cursor:pointer}
`;
const ease = t => 1 - Math.pow(1 - t, 3);

function mount(el, ctx) {
  const A = window.Arcade, K = A.kit, col = K.colors;
  const mk = cls => { const e = document.createElement('div'); e.className = cls; el.append(e); return e; };
  const root = mk('g-peg-solitaire'), mapPane = document.createElement('div'), playPane = document.createElement('div');
  mapPane.className = playPane.className = 'pane'; root.append(mapPane, playPane); playPane.hidden = true;
  const kit = K.frame(playPane), O = ctx.opts || {};
  let level = 0, geo = null, pegs = [], hist = [], helps = 0, sel = -1, anim = null, shake = null, hl = null, drag = null, raf = 0, alive = true, done = false, report = null, timer = 0, began = 0, help = null, lay = null, known = 0;
  const ls = A.ui.levelSelect(mapPane, { count: COUNT, pack: PER, packs: PACKS, save: ctx.save, title: 'Peg Solitaire', onPick: l => start(l) });

  function persist() { if (level && !done) ctx.save.set('play', { level, pegs, hist, helps }); }
  function ui() {
    const left = count(pegs), stuck = !done && left > 1 && !movesOf(geo, pegs).length;
    kit.stats([['Level', level], ['Pegs left', left]]);
    kit.note(stuck && O.stuck !== false ? 'No moves left. Undo or restart.' : '');
    if (done) return;
    kit.buttons([{ label: 'Levels', onClick: leave }]
      .concat(O.undo === false ? [] : [{ label: 'Undo', disabled: !hist.length, onClick: undo }])
      .concat(O.hints === false ? [] : [{ label: 'Hint', onClick: hint1 }])
      .concat([{ label: 'Restart', onClick: () => start(level, true) }]));
  }
  function closeReport() { clearTimeout(timer); if (report) { report.close(); report = null; } kit.root.style.bottom = ''; }
  function start(l, fresh) {
    closeReport();
    level = l; done = false; sel = -1; anim = hl = shake = drag = null;
    const L = makeLevel(l), saved = ctx.save.get('play', null);
    geo = geometry(L.shape);
    if (!fresh && saved && saved.level === l && saved.pegs.length === geo.n) ({ pegs, hist, helps } = saved);
    else { pegs = L.pegs.slice(); hist = []; helps = 0; }
    began = Date.now(); mapPane.hidden = true; playPane.hidden = false;
    ui(); persist(); how(); kick();
  }
  function leave() { closeReport(); persist(); level = 0; playPane.hidden = true; mapPane.hidden = false; ls.refresh(); }
  function how() { if (!help) help = A.ui.howTo(playPane, { key: 'peg-solitaire', title: 'How to play', steps: ['Tap a peg, then tap the empty hole it can jump into. Or drag the peg there.', 'A jump goes over one neighbor peg and takes it off the board.', 'Finish with one peg left. Hint shows a move, and it tells you when a position is stuck.'] }); }
  function undo() {
    if (done || !hist.length) return;
    const m = hist.pop(); unjump(pegs, m); helps++; sel = -1; anim = hl = null; ctx.sfx('tap');
    ui(); persist(); kick();
  }
  function hint1() {
    if (done) return;
    const r = solve(geo, pegs, 1500000); helps++; ctx.sfx('tap');
    if (r.path && r.path.length) { hl = { m: r.path[0], t: performance.now() }; sel = -1; kit.note(''); }
    else if (r.capped) { hl = null; kit.note('Too many options to check. Make a move and try again.'); }
    else { hl = null; kit.note(movesOf(geo, pegs).length ? 'No way to finish from here. Undo some moves.' : 'No moves left. Undo or restart.'); }
    kick();
  }
  function doJump(m) {
    jump(pegs, m); hist.push(m); sel = -1; hl = null; drag = null;
    anim = { m, t: performance.now() }; ctx.sfx('place');
    ui(); persist();
    if (count(pegs) === 1) finish();
    kick();
  }
  function targetsOf(a) { return movesOf(geo, pegs).filter(m => m[0] === a); }
  function tapCell(i) {
    if (done) return;
    if (sel >= 0 && i >= 0) { const m = targetsOf(sel).find(x => x[2] === i); if (m) return doJump(m); }
    if (i >= 0 && pegs[i] && targetsOf(i).length) { sel = sel === i ? -1 : i; ctx.sfx('tap'); }
    else if (i >= 0 && pegs[i]) { shake = { i, t: performance.now() }; sel = -1; ctx.sfx('bad'); }
    else sel = -1;
    kick();
  }
  function finish() {
    done = true; ctx.save.set('play', null); kit.note('');
    const stars = starsFor(helps); ls.complete(level, stars);
    const secs = Math.round((Date.now() - began) / 1000), L = level;
    timer = setTimeout(() => {
      if (!alive || level !== L) return;
      ctx.sfx('win'); kit.buttons([]);
      report = A.ui.report(playPane, {
        title: 'Level ' + L + ' solved', sub: hist.length + ' jumps' + (helps ? ', ' + helps + ' undo or hint' : ', no help'),
        stats: [['Jumps', hist.length], ['Time', Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0')], ['Undo or hint', helps]],
        buttons: (L < COUNT ? [{ label: 'Next level', primary: true, onClick: () => start(L + 1, true) }] : []).concat([{ label: 'Levels', onClick: leave }])
      });
      requestAnimationFrame(() => { if (report && report.el) kit.root.style.bottom = report.el.offsetHeight + 'px'; });
    }, 420);
  }

  function draw(g, w, h) {
    if (!geo) return;
    const now = performance.now(), gw = geo.x1 - geo.x0 + 1, gh = geo.y1 - geo.y0 + 1, u = Math.min(w / (gw + .3), h / (gh + .3), 74);
    const ox = (w - (gw - 1) * u) / 2 - geo.x0 * u, oy = (h - (gh - 1) * u) / 2 - geo.y0 * u;
    lay = { u, ox, oy };
    const px = i => ox + geo.cells[i].x * u, py = i => oy + geo.cells[i].y * u;
    g.clearRect(0, 0, w, h);
    // board plate: thick ink line around every hole
    g.fillStyle = '#e4dfd2'; g.strokeStyle = col.ink; g.lineWidth = 1.5;
    const R = u * .45;
    g.beginPath(); geo.cells.forEach((c, i) => { g.moveTo(px(i) + R, py(i)); g.arc(px(i), py(i), R, 0, 7); }); g.fill();
    g.fillStyle = '#faf8f3'; g.beginPath(); geo.cells.forEach((c, i) => { g.moveTo(px(i) + u * .17, py(i)); g.arc(px(i), py(i), u * .17, 0, 7); }); g.fill();
    g.beginPath(); geo.cells.forEach((c, i) => { g.moveTo(px(i) + u * .17, py(i)); g.arc(px(i), py(i), u * .17, 0, 7); }); g.stroke();
    const q = anim ? Math.min(1, (now - anim.t) / 130) : 1, e = ease(q);
    const targets = sel >= 0 ? (O.targets === false ? [] : targetsOf(sel)) : (hl ? [hl.m] : []);
    for (const m of targets) {
      const hi = hl && hl.m === m;
      g.fillStyle = hi ? col.red : col.ink; g.beginPath(); g.arc(px(m[2]), py(m[2]), u * .15, 0, 7); g.fill();
    }
    const peg = (x, y, r, fill, lift) => {
      g.fillStyle = fill; g.strokeStyle = col.ink; g.lineWidth = 2;
      g.beginPath(); g.arc(x, y - lift, r, 0, 7); g.fill(); g.stroke();
    };
    for (let i = 0; i < geo.n; i++) {
      if (!pegs[i]) continue;
      let x = px(i), y = py(i), lift = 0, r = u * .36, fill = col.blue;
      if (anim && q < 1 && i === anim.m[2]) { const a = anim.m[0]; x = px(a) + (x - px(a)) * e; y = py(a) + (y - py(a)) * e; lift = Math.sin(q * Math.PI) * u * .22; }
      if (i === sel) { lift = u * .1 * ease(Math.min(1, (now - (selT || 0)) / 90)); }
      if (shake && shake.i === i) x += Math.sin((now - shake.t) / 22) * 4 * Math.max(0, 1 - (now - shake.t) / 200);
      if (drag && drag.i === i && drag.moved) { x = drag.x; y = drag.y; lift = u * .18; }
      if (hl && hl.m[0] === i) { g.strokeStyle = col.red; g.lineWidth = 4; g.beginPath(); g.arc(x, y, r + 5, 0, 7); g.stroke(); }
      if (i === sel) fill = '#2d527f';
      peg(x, y, r, fill, lift);
    }
    if (anim && q < 1) {            // the taken peg shrinks away
      const b = anim.m[1], s = 1 - e;
      if (s > .02) peg(px(b), py(b), u * .36 * s, col.blue, 0);
    }
  }
  let selT = 0;
  const cv = K.canvas(kit.stage, draw);
  function frame() {
    raf = 0; const now = performance.now();
    if (anim && now - anim.t >= 130) anim = null;
    if (shake && now - shake.t >= 200) shake = null;
    if (hl && now - hl.t >= 3500) hl = null;
    cv.redraw();
    if (anim || shake || hl || drag || (sel >= 0 && now - selT < 100)) kick();
  }
  function kick() { if (!raf && alive) raf = requestAnimationFrame(frame); }
  const cellAt = (p, slack) => {
    if (!lay) return -1; let best = -1, bd = (lay.u * (slack || .5)) ** 2;
    geo.cells.forEach((c, i) => { const d = (lay.ox + c.x * lay.u - p.x) ** 2 + (lay.oy + c.y * lay.u - p.y) ** 2; if (d < bd) { bd = d; best = i; } });
    return best;
  };
  cv.el.addEventListener('pointerdown', e => {
    e.preventDefault(); const p = cv.point(e), i = cellAt(p, .62);
    if (done) return;
    drag = i >= 0 && pegs[i] ? { i, sx: p.x, sy: p.y, x: p.x, y: p.y, moved: false, wasSel: sel === i } : { i: -1 };
    if (drag.i >= 0 && sel !== i && targetsOf(i).length) { sel = i; selT = performance.now(); ctx.sfx('tap'); }
    else if (drag.i >= 0 && !targetsOf(i).length && sel < 0) { shake = { i, t: performance.now() }; ctx.sfx('bad'); }
    drag.tapI = i;
    kick();
  });
  cv.el.addEventListener('pointermove', e => {
    if (!drag || drag.i < 0) return;
    const p = cv.point(e); drag.x = p.x; drag.y = p.y;
    if (!drag.moved && Math.hypot(p.x - drag.sx, p.y - drag.sy) > 8 && sel === drag.i) drag.moved = true;
    if (drag.moved) kick();
  });
  cv.el.addEventListener('pointerup', e => {
    e.preventDefault(); const d = drag; drag = null; if (!d || done) { kick(); return; }
    const p = cv.point(e), i = cellAt(p, .62);
    if (d.i >= 0 && d.moved) {
      const m = i >= 0 ? targetsOf(d.i).find(x => x[2] === i) : null;
      if (m) doJump(m); else { sel = d.i; ctx.sfx('bad'); }
    } else if (d.i >= 0 && d.wasSel) sel = -1;
    else if (d.i >= 0) { /* selected on press */ }
    else tapCell(i);
    kick();
  });
  cv.el.addEventListener('pointercancel', () => { drag = null; kick(); });
  return { destroy() { alive = false; cancelAnimationFrame(raf); clearTimeout(timer); cv.destroy(); help && help.close(); ls.destroy(); root.remove(); } };
}

const SPEC = {
  id: 'peg-solitaire', title: 'Peg Solitaire', tagline: 'Jump pegs until one is left', cat: 'puzzle', kind: 'solo', look: 'paper',
  how: 'Jump a peg over its neighbor into an empty hole and take the neighbor off. Clear the board down to one peg. Five board shapes and 129 puzzles, each built backwards so it can always be solved.',
  colors: ['#d67d2c', '#6b3a0e'], players: { min: 1, max: 1 }, modes: [],
  options: [
    { id: 'targets', label: 'Show where a peg can jump', hint: 'Dots on the holes a selected peg may jump into', type: 'toggle', default: true },
    { id: 'hints', label: 'Hint button', hint: 'Shows a winning move. Using it costs stars', type: 'toggle', default: true },
    { id: 'undo', label: 'Undo button', hint: 'Take back a jump. Using it costs stars', type: 'toggle', default: true },
    { id: 'stuck', label: 'Warn when stuck', hint: 'Say when no jumps are left', type: 'toggle', default: true }
  ],
  cover() {
    const holes = [[0, 2], [0, 3], [1, 1], [1, 2], [1, 3], [1, 4], [2, 0], [2, 1], [2, 2], [2, 3], [2, 4], [2, 5], [3, 1], [3, 2], [3, 3], [3, 4], [4, 2], [4, 3]];
    const full = new Set(['0,2', '1,1', '1,3', '2,2', '2,4', '3,1', '3,3', '4,2', '2,0']);
    let t = '';
    holes.forEach(([r, c]) => {
      const x = 76 + c * 72 + (r % 2 ? 0 : 0), y = 90 + r * 80;
      t += `<circle cx="${x}" cy="${y}" r="26" fill="#e4dfd2" stroke="#1a1a1a" stroke-width="5"/>`;
      if (full.has(r + ',' + c)) t += `<circle cx="${x}" cy="${y}" r="28" fill="#3b6ea8" stroke="#1a1a1a" stroke-width="6"/>`;
    });
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}</svg>`;
  },
  mount
};
SPEC.logic = { SHAPES, ORDER, RANGE, CLASSIC, PER, COUNT, geometry, count, movesOf, jump, unjump, solve, build, planOf, makeLevel, starsFor, rngFrom };
if (typeof document !== 'undefined') Arcade.css(CSS);
Arcade.register(SPEC);
})();
