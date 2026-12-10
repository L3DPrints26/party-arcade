(function () {
'use strict';
/* ---------------- rules ---------------- */
// Each move recolors the region that touches the top left corner. Make the whole board one color within the move limit.
// [board size, fewest colors, most colors], 24 levels each
const PLAN = [[6, 3, 5], [8, 4, 5], [10, 4, 6], [12, 5, 6], [14, 5, 6]];
const PER = 24, COUNT = PLAN.length * PER;
const PACKS = ['6 by 6', '8 by 8', '10 by 10', '12 by 12', '14 by 14'];
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const solved = g => { for (let i = 1; i < g.length; i++) if (g[i] !== g[0]) return false; return true; };
// cells of the corner region (same color, connected)
function region(g, n) {
  const c = g[0], seen = new Uint8Array(g.length), st = [0], out = [];
  seen[0] = 1;
  while (st.length) {
    const i = st.pop(); out.push(i);
    const r = (i / n) | 0, x = i % n;
    if (r > 0 && !seen[i - n] && g[i - n] === c) { seen[i - n] = 1; st.push(i - n); }
    if (r < n - 1 && !seen[i + n] && g[i + n] === c) { seen[i + n] = 1; st.push(i + n); }
    if (x > 0 && !seen[i - 1] && g[i - 1] === c) { seen[i - 1] = 1; st.push(i - 1); }
    if (x < n - 1 && !seen[i + 1] && g[i + 1] === c) { seen[i + 1] = 1; st.push(i + 1); }
  }
  return out;
}
// play color c on g (changes g). Returns false when the move changes nothing.
function play(g, n, c) {
  if (c === g[0]) return false;
  for (const i of region(g, n)) g[i] = c;
  return true;
}
// Beam search for a short solution. Returns a list of colors. Not proven shortest, but it is what par is based on.
function solve(start, n, k, beam) {
  beam = beam || 24;
  let cur = [{ g: Array.from(start), path: [], size: region(start, n).length }];
  for (let depth = 0; depth < 250; depth++) {
    for (const s of cur) if (solved(s.g)) return s.path;
    const next = [], seen = new Set();
    for (const s of cur) {
      const touch = new Set(), reg = region(s.g, n);
      for (const i of reg) {
        const r = (i / n) | 0, x = i % n;
        if (r > 0) touch.add(s.g[i - n]); if (r < n - 1) touch.add(s.g[i + n]); if (x > 0) touch.add(s.g[i - 1]); if (x < n - 1) touch.add(s.g[i + 1]);
      }
      for (const c of touch) {
        if (c === s.g[0]) continue;
        const g = s.g.slice(); play(g, n, c);
        const key = g.join('');
        if (seen.has(key)) continue; seen.add(key);
        next.push({ g, path: s.path.concat(c), size: region(g, n).length });
      }
    }
    if (!next.length) return null;
    next.sort((a, b) => b.size - a.size);
    cur = next.slice(0, beam);
  }
  return null;
}
function planOf(level) {
  const pack = Math.min(PLAN.length - 1, Math.floor((level - 1) / PER)), i = (level - 1) - pack * PER, [n, k0, k1] = PLAN[pack];
  return { pack, i, n, k: Math.round(k0 + (k1 - k0) * i / (PER - 1)) };
}
const cache = {};
// level -> { level, n, k, grid, par, limit, sol }. Same every time.
function makeLevel(level, beam) {
  if (cache[level]) return cache[level];
  const P = planOf(level), rng = rngFrom(level * 15485863 + 5), grid = [];
  for (let i = 0; i < P.n * P.n; i++) grid.push((rng() * P.k) | 0);
  const sol = solve(grid, P.n, P.k, beam || 28) || [], par = sol.length;
  return cache[level] = { level, n: P.n, k: P.k, grid, par, limit: Math.ceil(par * 1.25) + 2, sol };
}
const starsFor = (moves, par, hints) => { const s = moves <= par ? 3 : moves <= par + Math.ceil(par * .15) + 1 ? 2 : 1; return hints ? Math.min(2, s) : s; };

/* ---------------- UI ---------------- */
const PAL = ['#c4503e', '#3b6ea8', '#e3b23c', '#4d8a5c', '#76589e', '#d67d2c'];
// a different small flat shape on each color so the colors can be told apart without seeing hue
const GLYPH = [
  '<circle cx="12" cy="12" r="5"/>', '<rect x="7.5" y="7.5" width="9" height="9"/>', '<path d="M12 6.5 18 17H6z"/>',
  '<path d="M12 5.5 18.5 12 12 18.5 5.5 12z"/>', '<path d="M10 6h4v4h4v4h-4v4h-4v-4H6v-4h4z"/>', '<path d="M6 10.5h12v3H6z"/>'
];
const CSS = `
.g-flood-it{position:absolute;inset:0;background:#faf8f3;color:#1a1a1a;--bg:#faf8f3;--surface:#fff;--surface-2:#fff;--surface-3:#e8e3d7;--line:#d9d4c8;--text:#1a1a1a;--muted:#6f6b63;--faint:#9a958b;--accent:#1a1a1a;--on-accent:#faf8f3;--display:Georgia,"Times New Roman",serif}
.g-flood-it .pane{position:absolute;inset:0}
.g-flood-it .btn{background:transparent;color:#1a1a1a;box-shadow:inset 0 0 0 1.5px #1a1a1a;border-radius:999px;min-height:42px}
.g-flood-it .btn.primary{background:#1a1a1a;color:#faf8f3}
.g-flood-it .ls-title,.g-flood-it .ls-tab b,.g-flood-it .rp-bar-t b,.g-flood-it .rp-card h3,.g-flood-it .howto-card h3{font-stretch:normal}
.g-flood-it .ls-tab b{font-size:15px}
.g-flood-it .lv{min-height:56px;border-radius:6px;background:#fff;box-shadow:inset 0 0 0 1px #d9d4c8}
.g-flood-it .lv.done{background:#ebe6d9}
.g-flood-it .lv.cur{box-shadow:inset 0 0 0 2px #1a1a1a}
.g-flood-it .lv-c{font-size:20px}
.g-flood-it .rp-bar{border-top:1.5px solid #1a1a1a;border-radius:0}
.g-flood-it .howto-card{border:1.5px solid #1a1a1a;border-radius:10px}
.g-flood-it canvas{cursor:pointer}
.g-flood-it .fl-pal{flex:none;display:flex;justify-content:center;gap:10px;padding:6px 12px}
.g-flood-it .fl-sw{margin:0;width:48px;height:48px;border:1.5px solid #1a1a1a;border-radius:8px;padding:0;cursor:pointer;display:flex;align-items:center;justify-content:center;position:relative;transition:transform 80ms}
.g-flood-it .fl-sw:active{transform:translateY(2px)}
.g-flood-it .fl-sw svg{width:30px;height:30px;fill:#fff;stroke:#1a1a1a;stroke-width:1.2}
.g-flood-it .fl-sw[disabled]{opacity:.35;cursor:default}
.g-flood-it .fl-sw.cur::after{content:"";position:absolute;bottom:-7px;left:14px;right:14px;height:3px;background:#1a1a1a}
`;
const ease = t => 1 - Math.pow(1 - t, 3);

function mount(el, ctx) {
  const A = window.Arcade, K = A.kit, col = K.colors;
  const mk = cls => { const e = document.createElement('div'); e.className = cls; el.append(e); return e; };
  const root = mk('g-flood-it'), mapPane = document.createElement('div'), playPane = document.createElement('div');
  mapPane.className = playPane.className = 'pane'; root.append(mapPane, playPane); playPane.hidden = true;
  const kit = K.frame(playPane), O = ctx.opts || {};
  const pal = document.createElement('div'); pal.className = 'fl-pal'; kit.root.insertBefore(pal, kit.root.querySelector('.kit-controls'));
  let level = 0, n = 6, k = 3, grid = [], from = [], at = [], par = 0, limit = 0, moves = 0, hist = [], hints = 0, hl = -1, hlT = 0, sol = null;
  let raf = 0, alive = true, done = false, report = null, timer = 0, began = 0, help = null, geo = null, cursorSw = -1;
  const ls = A.ui.levelSelect(mapPane, { count: COUNT, pack: PER, packs: PACKS, save: ctx.save, title: 'Flood It', onPick: l => start(l) });

  function persist() { if (level && !done) ctx.save.set('play', { level, grid, hist, moves, hints }); }
  function swatches() {
    pal.textContent = '';
    for (let c = 0; c < k; c++) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'fl-sw'; b.style.background = PAL[c]; b.setAttribute('aria-label', 'Color ' + (c + 1));
      b.innerHTML = '<svg viewBox="0 0 24 24">' + GLYPH[c] + '</svg>'; b.onclick = () => pick(c); pal.append(b);
    }
  }
  function ui() {
    kit.stats([['Level', level], ['Moves', moves + (limit < 900 ? ' of ' + limit : '')]].concat(O.par === false ? [] : [['Par', par]]));
    const out = !done && moves >= limit && !solved(grid);
    kit.note(out ? 'Out of moves. Undo or restart.' : '');
    [...pal.children].forEach((b, c) => { b.classList.toggle('cur', c === grid[0]); b.disabled = done || out || c === grid[0]; });
    if (done) { kit.buttons([]); return; }
    kit.buttons([{ label: 'Levels', onClick: leave }]
      .concat(O.undo === false ? [] : [{ label: 'Undo', disabled: !hist.length, onClick: undo }])
      .concat(O.hints === false ? [] : [{ label: 'Hint', disabled: out, onClick: hint1 }])
      .concat([{ label: 'Restart', onClick: () => start(level, true) }]));
  }
  function closeReport() { clearTimeout(timer); if (report) { report.close(); report = null; } kit.root.style.bottom = ''; }
  function start(l, fresh) {
    closeReport();
    level = l; done = false; hl = -1;
    const L = makeLevel(l), saved = ctx.save.get('play', null);
    n = L.n; k = L.k; par = L.par; limit = O.limit === 'none' ? 999 : O.limit === 'more' ? Math.ceil(L.limit * 1.5) : L.limit; sol = L.sol;
    if (!fresh && saved && saved.level === l) ({ grid, hist, moves, hints } = saved);
    else { grid = L.grid.slice(); hist = []; moves = 0; hints = 0; }
    from = grid.slice(); at = grid.map(() => 0);
    began = Date.now(); mapPane.hidden = true; playPane.hidden = false;
    swatches(); ui(); persist(); how(); kick();
  }
  function leave() { closeReport(); persist(); level = 0; playPane.hidden = true; mapPane.hidden = false; ls.refresh(); }
  function how() { if (!help) help = A.ui.howTo(playPane, { key: 'flood-it', title: 'How to play', steps: ['Tap a color below, or tap any square. The block in the top left corner turns that color.', 'It swallows every touching square of the same color, so the block keeps growing.', 'Make the whole board one color before you run out of moves. Par is what the solver needed.'] }); }
  function setGrid(g, ripple) {
    const now = performance.now(), old = grid;
    from = old.slice(); grid = g;
    // squares that changed ripple outward from the corner
    const reg = new Set(region(grid, n));
    at = grid.map((c, i) => {
      if (c === old[i]) return 0;
      const d = (((i / n) | 0) + (i % n));
      return now + (ripple ? d * 12 : 0);
    });
    void reg;
  }
  function pick(c) {
    if (done || c === grid[0] || moves >= limit) { if (!done && c !== grid[0]) ctx.sfx('bad'); return; }
    hist.push(grid.slice()); const g = grid.slice(); play(g, n, c);
    moves++; hl = -1; setGrid(g, true); ctx.sfx('pop');
    ui(); persist();
    if (solved(grid)) finish();
    kick();
  }
  function undo() {
    if (done || !hist.length) return;
    setGrid(hist.pop(), false); moves = Math.max(0, moves - 1); hl = -1; ctx.sfx('tap'); ui(); persist(); kick();
  }
  function hint1() {
    if (done) return;
    const s = solve(grid, n, k, 28), c = s && s.length ? s[0] : -1;
    hints++; hl = c; hlT = performance.now(); ctx.sfx('tap');
    [...pal.children].forEach((b, i) => { b.style.outline = i === c ? '4px solid #1a1a1a' : ''; b.style.outlineOffset = '2px'; });
    setTimeout(() => [...pal.children].forEach(b => { b.style.outline = ''; }), 2200);
    kit.note('Hint: try the marked color'); kick();
  }
  function finish() {
    done = true; ctx.save.set('play', null);
    const stars = starsFor(moves, par, hints); ls.complete(level, stars);
    const secs = Math.round((Date.now() - began) / 1000), L = level;
    timer = setTimeout(() => {
      if (!alive || level !== L) return;
      ctx.sfx('win'); kit.buttons([]);
      report = A.ui.report(playPane, {
        title: 'Level ' + L + ' flooded', sub: moves + ' moves, par ' + par,
        stats: [['Moves', moves], ['Par', par], ['Time', Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0')], ['Hints', hints]],
        buttons: (L < COUNT ? [{ label: 'Next level', primary: true, onClick: () => start(L + 1, true) }] : []).concat([{ label: 'Levels', onClick: leave }])
      });
      requestAnimationFrame(() => { if (report && report.el) kit.root.style.bottom = report.el.offsetHeight + 'px'; });
    }, 450);
  }

  function draw(g, w, h) {
    if (!grid.length) return;
    const now = performance.now(), size = Math.min(w, h) - 6, cell = size / n, ox = (w - size) / 2, oy = (h - size) / 2;
    geo = { ox, oy, cell, size };
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < grid.length; i++) {
      const x = ox + (i % n) * cell, y = oy + ((i / n) | 0) * cell, c = now >= at[i] ? grid[i] : from[i];
      g.fillStyle = PAL[c]; g.fillRect(x, y, cell + .5, cell + .5);
      if (O.shapes === true) {
        const cx = x + cell / 2, cy = y + cell / 2, r = cell * .22; g.fillStyle = 'rgba(255,255,255,.9)'; g.strokeStyle = '#1a1a1a'; g.lineWidth = 1.2; g.beginPath();
        if (c === 0) g.arc(cx, cy, r, 0, 7); else if (c === 1) g.rect(cx - r, cy - r, r * 2, r * 2);
        else if (c === 2) { g.moveTo(cx, cy - r); g.lineTo(cx + r, cy + r * .8); g.lineTo(cx - r, cy + r * .8); g.closePath(); }
        else if (c === 3) { g.moveTo(cx, cy - r * 1.15); g.lineTo(cx + r * 1.15, cy); g.lineTo(cx, cy + r * 1.15); g.lineTo(cx - r * 1.15, cy); g.closePath(); }
        else if (c === 4) { g.rect(cx - r, cy - r * .35, r * 2, r * .7); g.rect(cx - r * .35, cy - r, r * .7, r * 2); } else g.rect(cx - r, cy - r * .35, r * 2, r * .7);
        g.fill(); g.stroke();
      }
    }
    // thin paper lines between squares
    g.strokeStyle = 'rgba(250,248,243,.55)'; g.lineWidth = 1; g.beginPath();
    for (let i = 1; i < n; i++) { g.moveTo(ox + i * cell, oy); g.lineTo(ox + i * cell, oy + size); g.moveTo(ox, oy + i * cell); g.lineTo(ox + size, oy + i * cell); }
    g.stroke();
    // ink line around the corner block
    const reg = new Uint8Array(grid.length); region(grid, n).forEach(i => { reg[i] = 1; });
    g.strokeStyle = col.ink; g.lineWidth = 3; g.lineCap = 'square'; g.beginPath();
    for (let i = 0; i < grid.length; i++) {
      if (!reg[i]) continue;
      const r = (i / n) | 0, x = i % n, x0 = ox + x * cell, y0 = oy + r * cell;
      if (r === 0 || !reg[i - n]) { g.moveTo(x0, y0); g.lineTo(x0 + cell, y0); }
      if (r === n - 1 || !reg[i + n]) { g.moveTo(x0, y0 + cell); g.lineTo(x0 + cell, y0 + cell); }
      if (x === 0 || !reg[i - 1]) { g.moveTo(x0, y0); g.lineTo(x0, y0 + cell); }
      if (x === n - 1 || !reg[i + 1]) { g.moveTo(x0 + cell, y0); g.lineTo(x0 + cell, y0 + cell); }
    }
    g.stroke();
    g.lineWidth = 1.5; g.lineCap = 'butt'; g.strokeRect(ox, oy, size, size);
  }
  const cv = K.canvas(kit.stage, draw);
  function frame() {
    raf = 0; const now = performance.now();
    cv.redraw();
    if (at.some(t => t > now - 1 && t > 0)) kick();
  }
  function kick() { if (!raf && alive) raf = requestAnimationFrame(frame); }
  cv.el.addEventListener('pointerdown', e => {
    e.preventDefault(); if (!geo || done) return;
    const p = cv.point(e), c = Math.floor((p.x - geo.ox) / geo.cell), r = Math.floor((p.y - geo.oy) / geo.cell);
    if (c >= 0 && r >= 0 && c < n && r < n) pick(grid[r * n + c]);
  });
  const unkey = K.keys((key, dn) => {
    if (!dn || !level) return;
    if (key >= '1' && key <= '6' && +key <= k) pick(+key - 1); else if ((key === 'u' || key === 'z') && O.undo !== false) undo(); else if (key === 'h' && O.hints !== false) hint1(); else if (key === 'r') start(level, true);
  });
  return { destroy() { alive = false; cancelAnimationFrame(raf); clearTimeout(timer); unkey(); cv.destroy(); help && help.close(); ls.destroy(); root.remove(); } };
}

const SPEC = {
  id: 'flood-it', title: 'Flood It', tagline: 'Grow one color across the board', cat: 'puzzle', kind: 'solo', look: 'paper',
  how: 'Pick a color and the corner block turns that color, swallowing every touching square of it. Fill the board with one color before you run out of moves. 120 boards, with par moves from a solver.',
  colors: ['#4d8a5c', '#1d3d27'], players: { min: 1, max: 1 }, modes: [],
  options: [
    { id: 'limit', label: 'Move limit', hint: 'Normal is a little above par. More gives you room to explore. None removes the limit', type: 'select', choices: [{ v: 'normal', label: 'Normal' }, { v: 'more', label: 'More moves' }, { v: 'none', label: 'No limit' }], default: 'normal' },
    { id: 'shapes', label: 'Shapes on squares', hint: 'Draw a shape on every square so colors are easy to tell apart', type: 'toggle', default: false },
    { id: 'hints', label: 'Hint button', hint: 'Shows a good next color. Using it costs stars', type: 'toggle', default: true },
    { id: 'undo', label: 'Undo button', hint: 'Take back a move', type: 'toggle', default: true },
    { id: 'par', label: 'Show par moves', hint: 'The move count the solver needed', type: 'toggle', default: true }
  ],
  cover() {
    const rows = ['00112', '01122', '11223', '12233', '22333'], pc = ['#3b6ea8', '#e3b23c', '#c4503e', '#4d8a5c'];
    let t = '';
    rows.forEach((r, y) => [...r].forEach((c, x) => { t += `<rect x="${56 + x * 80}" y="${56 + y * 80}" width="80" height="80" fill="${pc[+c]}"/>`; }));
    t += '<path d="M56 56H216V136H296V216H136V296H56z" fill="none" stroke="#1a1a1a" stroke-width="8"/>';
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}<rect x="56" y="56" width="400" height="400" fill="none" stroke="#1a1a1a" stroke-width="6"/></svg>`;
  },
  mount
};
SPEC.logic = { PLAN, PER, COUNT, region, play, solved, solve, planOf, makeLevel, starsFor, rngFrom };
if (typeof document !== 'undefined') Arcade.css(CSS);
Arcade.register(SPEC);
})();
