(function () {
'use strict';
/* ---------------- engine ---------------- */
function rng(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const VARIANTS = {
  plus: { name: 'Plus', offs: [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]] },
  x: { name: 'Diagonal', offs: [[0, 0], [-1, -1], [-1, 1], [1, -1], [1, 1]] },
  knight: { name: 'Knight', offs: [[0, 0], [-2, -1], [-2, 1], [2, -1], [2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2]] },
  king: { name: 'Block', offs: [[0, 0], [-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]] },
  line: { name: 'Row and column', offs: null }
};
// stage table: size, variant, states, blocked cells, scramble presses [lo, hi]. Every level is the original
// 5 by 5 plus-shaped puzzle; the only thing that grows is how many presses it takes.
const STAGES = [[2, 3], [3, 4], [3, 5], [4, 6], [5, 7], [5, 8], [6, 9], [7, 10], [7, 11], [8, 12], [9, 12], [10, 13], [10, 14], [11, 15], [12, 15]]
  .map(range => [5, 'plus', 2, 0, range]);
function affected(spec, r, c) {
  const n = spec.n, out = [];
  if (spec.variant === 'line') { for (let k = 0; k < n; k++) { out.push(r * n + k); if (k !== r) out.push(k * n + c); } }
  else for (const [dr, dc] of VARIANTS[spec.variant].offs) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < n && cc >= 0 && cc < n) out.push(rr * n + cc); }
  const bl = spec.blocked; return out.filter(i => !bl[i]);
}
function pressMap(spec) { const m = []; for (let i = 0; i < spec.n * spec.n; i++) m.push(spec.blocked[i] ? [] : affected(spec, (i / spec.n) | 0, i % spec.n)); return m; }
function applyPress(spec, map, state, i) { const p = spec.p; if (spec.blocked[i]) return false; for (const j of map[i]) state[j] = (state[j] + 1) % p; return true; }
// Solve A x = s over GF(p); returns { x (min weight), weight, nullity } or null when unsolvable.
function solve(spec, map, state) {
  const p = spec.p, n2 = spec.n * spec.n, act = []; for (let i = 0; i < n2; i++) if (!spec.blocked[i]) act.push(i);
  const N = act.length, idx = new Int16Array(n2).fill(-1); act.forEach((c, k) => idx[c] = k);
  const M = []; for (let r = 0; r < N; r++) M.push(new Int8Array(N + 1));
  act.forEach((pc, col) => { for (const cell of map[pc]) M[idx[cell]][col] = 1; });
  act.forEach((c, r) => { M[r][N] = (p - state[c] % p) % p; });
  const inv = p === 2 ? [0, 1] : [0, 1, 2], piv = []; let row = 0;
  for (let col = 0; col < N && row < N; col++) {
    let s = -1; for (let r = row; r < N; r++) if (M[r][col]) { s = r; break; } if (s < 0) continue;
    [M[row], M[s]] = [M[s], M[row]]; const iv = inv[M[row][col]]; for (let k = col; k <= N; k++) M[row][k] = (M[row][k] * iv) % p;
    for (let r = 0; r < N; r++) if (r !== row && M[r][col]) { const f = M[r][col]; for (let k = col; k <= N; k++) M[r][k] = ((M[r][k] - f * M[row][k]) % p + p) % p; }
    piv.push(col); row++;
  }
  for (let r = row; r < N; r++) if (M[r][N]) return null;
  const free = []; { const ps = new Set(piv); for (let c = 0; c < N; c++) if (!ps.has(c)) free.push(c); }
  const x0 = new Int8Array(N); piv.forEach((c, r) => x0[c] = M[r][N]);
  const basis = free.map(fc => { const v = new Int8Array(N); v[fc] = 1; piv.forEach((c, r) => v[c] = ((p - M[r][fc]) % p)); return v; });
  let best = null, bw = 1e9; const cur = Int8Array.from(x0);
  const wt = () => { let w = 0; for (let k = 0; k < N; k++) w += cur[k]; return w; };
  (function rec(i) {
    if (i === basis.length) { const w = wt(); if (w < bw) { bw = w; best = Int8Array.from(cur); } return; }
    const b = basis[i]; for (let t = 0; t < p; t++) { rec(i + 1); for (let k = 0; k < N; k++) cur[k] = (cur[k] + b[k]) % p; }
  })(0);
  const x = new Int8Array(n2); act.forEach((c, k) => x[c] = best[k]);
  return { x, weight: bw, nullity: free.length };
}
function makeLevel(L) {
  const st = ((L - 1) / 10) | 0, k = (L - 1) % 10, [n, variant, p, nb, [lo, hi]] = STAGES[st];
  const scr = Math.round(lo + (hi - lo) * k / 9), N2 = n * n;
  for (let attempt = 0; attempt < 40; attempt++) {
    const r = rng(L * 9973 + attempt * 131 + 7), blocked = new Uint8Array(N2);
    for (let b = 0; b < nb; b++) blocked[(r() * N2) | 0] = 1;
    const spec = { n, variant, p, blocked, level: L }, map = pressMap(spec), state = new Int8Array(N2);
    const act = []; for (let i = 0; i < N2; i++) if (!blocked[i]) act.push(i);
    if (act.length < 6) continue;
    const used = new Set(); while (used.size < Math.min(scr, act.length)) used.add(act[(r() * act.length) | 0]);
    let presses = 0; for (const i of used) { const times = p === 2 ? 1 : 1 + ((r() * 2) | 0); for (let t = 0; t < times; t++) applyPress(spec, map, state, i); presses += (p - times) % p || 0; }
    if (!state.some(v => v)) continue;
    const sol = solve(spec, map, state); if (!sol) continue;
    if (sol.weight < Math.max(2, Math.floor(scr * 0.5))) continue;
    return { spec, map, state: Array.from(state), min: sol.weight, nullity: sol.nullity, scramble: presses, seed: L };
  }
  throw new Error('level generation failed ' + L);
}
function hintPress(spec, map, state, prefer) {
  const s = solve(spec, map, Int8Array.from(state)); if (!s || !s.weight) return -1;
  const c = []; for (let i = 0; i < s.x.length; i++) if (s.x[i]) c.push(i);
  return c.includes(prefer) ? prefer : c[0];
}
const starsFor = (moves, min) => moves <= min ? 3 : moves <= min + Math.max(2, Math.ceil(min * 0.4)) ? 2 : 1;

/* ---------------- UI ---------------- */
const CSS = `
.g-lights-out-quest{position:absolute;inset:0;color:#eee;font-family:var(--font);user-select:none;-webkit-user-select:none}
.g-lights-out-quest .lo-map{position:absolute;inset:0}
.g-lights-out-quest .lo-game{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;gap:12px;padding:8px 10px calc(12px + var(--bot));background:#34363b}
.g-lights-out-quest.playing .lo-game{display:flex}.g-lights-out-quest.playing .lo-map{display:none}
.g-lights-out-quest .lo-top{display:flex;align-items:center;justify-content:space-between;width:100%;gap:6px}
.g-lights-out-quest .lo-top b{font-size:18px}
.g-lights-out-quest .lo-stats{display:flex;gap:10px;width:100%;max-width:420px}
.g-lights-out-quest .lo-stat{flex:1;padding:6px 10px;border-radius:8px;background:#111;text-align:center;font-variant-numeric:tabular-nums}
.g-lights-out-quest .lo-stat b{display:block;font:700 26px/1.2 Consolas,"Courier New",monospace;color:#ff3b2f}.g-lights-out-quest .lo-stat small{font-size:12px;color:#bbb}
.g-lights-out-quest .lo-wrap{flex:1;min-height:0;display:grid;place-items:center;width:100%}
.g-lights-out-quest .lo-board{display:grid;padding:14px;border-radius:22px;background:#0d0d0f;border:4px solid #55585f;box-shadow:0 8px 18px rgba(0,0,0,.45)}
.g-lights-out-quest .lt{position:relative;border:0;padding:0;border-radius:12px;background:#4a1512;box-shadow:inset 0 -4px 0 rgba(0,0,0,.45),inset 0 2px 0 rgba(255,255,255,.12);touch-action:manipulation;cursor:pointer}
.g-lights-out-quest .lt.s1{background:#ff3b2f;box-shadow:inset 0 -4px 0 #b51d14,inset 0 2px 0 #ff9a90,0 0 8px #ff3b2f}
.g-lights-out-quest .lt:active{transform:translateY(2px)}
.g-lights-out-quest .lt.hint::after{content:'';position:absolute;inset:-5px;border-radius:14px;border:4px solid #ffd51f;animation:lohint 1s ease-in-out infinite}@keyframes lohint{50%{opacity:.3}}
.g-lights-out-quest .lo-tools{display:flex;gap:8px;width:100%;max-width:420px}
.g-lights-out-quest .tl{flex:1;min-height:52px;display:flex;align-items:center;justify-content:center;gap:6px;border-radius:12px;background:#55585f;border:0;color:#fff;font-size:15px;font-weight:700}.g-lights-out-quest .tl[disabled]{opacity:.4}
.g-lights-out-quest .tl svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.g-lights-out-quest .lo-over{position:absolute;inset:0;z-index:15;display:grid;place-items:center;padding:20px;background:rgba(0,0,0,.7)}
.g-lights-out-quest .lo-card{width:100%;max-width:340px;padding:22px 18px 18px;border-radius:16px;text-align:center;background:#1c1d21;border:3px solid #55585f}
.g-lights-out-quest .lo-card h3{font-size:24px;margin:0 0 4px}.g-lights-out-quest .lo-card p{margin:0 0 12px;color:#bbb;font-size:14px}
.g-lights-out-quest .stars{display:flex;justify-content:center;gap:8px;margin:10px 0 14px}.g-lights-out-quest .stars svg{width:44px;height:44px;fill:#45474d}.g-lights-out-quest .stars svg.f{fill:#ffd51f}
.g-lights-out-quest .lo-card .row{display:grid;gap:8px}
`;
const STAR = '<svg viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2 6.3 20.3l1.2-6.4L2.8 9.5l6.4-.8z"/></svg>';
const IC = { undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>', redo: '<path d="M4 4v6h6"/><path d="M5.5 15a8 8 0 100-6"/>', hint: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z"/>', help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-1 .7-1.5 1.2-1.5 2.5M12 17.5h.01"/>' };
const svg = k => '<svg viewBox="0 0 24 24">' + IC[k] + '</svg>';

function mount(el, ctx) {
  const A = window.Arcade, save = ctx.save;
  const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const root = mk('div', 'g-lights-out-quest'); el.append(root);
  const map = mk('div', 'lo-map'), game = mk('div', 'lo-game'); root.append(map, game);
  let ls, how = null, alive = true, lv = null, state = null, moves = 0, undoStack = [], hintCell = -1, cellsEl = [], locked = false, size = { w: ctx.size.w, h: ctx.size.h };
  ls = A.ui.levelSelect(map, { count: 150, save, cols: 5, title: 'Lights Out', onPick: l => start(l) });
  const top = mk('div', 'lo-top'), bBack = mk('button', 'btn ghost sm', 'Map'), bHelp = mk('button', 'btn ghost sm', 'Help'), tT = mk('b');
  top.append(bBack, tT, bHelp);
  const stats = mk('div', 'lo-stats'), sMoves = mk('div', 'lo-stat'), sTarget = mk('div', 'lo-stat'); stats.append(sMoves, sTarget);
  const wrap = mk('div', 'lo-wrap'), board = mk('div', 'lo-board'); wrap.append(board);
  const tools = mk('div', 'lo-tools');
  const tb = (k, l, f) => { const b = mk('button', 'tl'); b.innerHTML = svg(k) + '<span>' + l + '</span>'; b.onclick = () => { ctx.sfx('tap'); f(); }; tools.append(b); return b; };
  const bUndo = tb('undo', 'Undo', undo); tb('redo', 'Restart', () => start(lv.spec.level, true)); tb('hint', 'Hint', hint);
  game.append(top, stats, wrap, tools);
  const mkHow = () => { if (!how) how = A.ui.howTo(game, { key: 'lights', title: 'How to play', steps: ['Pressing a button flips it and the buttons above, below, left and right of it.', 'Turn all 25 lights off.', 'Par is the fewest presses possible. Hint shows a press that gets you closer.'] }); };
  bBack.onclick = leave; bHelp.onclick = () => { mkHow(); how.show(); };

  function layout() {
    if (!lv) return; const n = lv.spec.n, gap = n >= 8 ? 4 : n >= 6 ? 6 : 8;
    const bs = Math.max(200, Math.min(size.w - 28, size.h - 240, 460)), cs = (bs - 24 - gap * (n - 1)) / n;
    board.style.gridTemplateColumns = `repeat(${n},${cs}px)`; board.style.gridAutoRows = cs + 'px'; board.style.gap = gap + 'px';
  }
  ctx.onResize(s => { size = { w: s.w, h: s.h }; layout(); });
  function paint() {
    cellsEl.forEach((e, i) => { const v = state[i]; e.className = 'lt' + ' s' + v + (hintCell === i ? ' hint' : ''); });
    sMoves.innerHTML = '<b>' + moves + '</b><small>Presses</small>'; sTarget.innerHTML = '<b>' + lv.min + '</b><small>Par</small>';
    bUndo.disabled = !undoStack.length;
  }
  function press(i) {
    if (!lv || locked || lv.spec.blocked[i]) return;
    applyPress(lv.spec, lv.map, state, i); moves++; undoStack.push(i); hintCell = -1; ctx.sfx('tap');
    paint(); persist();
    if (!state.some(v => v)) win();
  }
  function undo() { if (!undoStack.length || locked) return; const i = undoStack.pop(), p = lv.spec.p; for (const j of lv.map[i]) state[j] = (state[j] + p - 1) % p; moves = Math.max(0, moves - 1); hintCell = -1; paint(); persist(); }
  function hint() { if (!lv || locked) return; const h = hintPress(lv.spec, lv.map, state, hintCell); hintCell = h; paint(); }
  function persist() { if (lv && !locked) save.set('play', { level: lv.spec.level, state: state.slice(), moves, undo: undoStack.slice() }); }
  function win() {
    locked = true; save.set('play', null); const stars = starsFor(moves, lv.min); ctx.sfx('win'); ls.complete(lv.spec.level, stars);
    const bm = save.get('best.moves', {}); if (!bm[lv.spec.level] || moves < bm[lv.spec.level]) { bm[lv.spec.level] = moves; save.set('best.moves', bm); }
    setTimeout(() => { if (!alive) return; const sp = lv.spec, ov = mk('div', 'lo-over'), card = mk('div', 'lo-card'); ov.append(card);
      card.append(mk('h3', '', 'Level ' + sp.level + ' clear'), mk('p', '', moves + ' presses. ' + (moves <= lv.min ? 'That is the fewest possible.' : 'It can be done in ' + lv.min + '.')));
      const st = mk('div', 'stars'); for (let i = 0; i < 3; i++) { const w = mk('span'); w.innerHTML = STAR; const s = w.firstChild; s.style.setProperty('--i', i); if (i < stars) s.classList.add('f'); st.append(s); } card.append(st);
      const row = mk('div', 'row');
      if (sp.level < 150) { const n = mk('button', 'btn primary lg', 'Next level'); n.onclick = () => { ov.remove(); start(sp.level + 1, true); }; row.append(n); }
      const r = mk('button', 'btn', 'Play again'); r.onclick = () => { ov.remove(); start(sp.level, true); }; row.append(r);
      const m = mk('button', 'btn ghost', 'Level map'); m.onclick = () => { ov.remove(); leave(); }; row.append(m); card.append(row); game.append(ov); }, 650);
  }
  function start(L, fresh) {
    const o = game.querySelector('.lo-over'); if (o) o.remove();
    lv = makeLevel(L); state = Int8Array.from(lv.state); moves = 0; undoStack = []; hintCell = -1; locked = false;
    const pr = save.get('play', null);
    if (!fresh && pr && pr.level === L) { state = Int8Array.from(pr.state); moves = pr.moves | 0; undoStack = pr.undo || []; }
    root.classList.add('playing'); mkHow();
    const sp = lv.spec, n = sp.n; board.textContent = ''; cellsEl = [];
    for (let i = 0; i < n * n; i++) { const b = mk('button', 'lt'); b.setAttribute('aria-label', 'Tile ' + ((i / n | 0) + 1) + ',' + (i % n + 1));
      b.onclick = () => press(i); board.append(b); cellsEl.push(b); }
    tT.textContent = 'Level ' + sp.level;
    layout(); paint();
  }
  function leave() { persist(); root.classList.remove('playing'); lv = null; const o = game.querySelector('.lo-over'); if (o) o.remove(); ls.refresh(); }
  return { destroy() { alive = false; how && how.close(); ls && ls.destroy(); root.remove(); } };
}

const SPEC = {
  id: 'lights-out-quest', title: 'Lights Out', tagline: 'Turn off all 25 lights', cat: 'puzzle', kind: 'solo',
  how: 'Pressing a button flips it and its four neighbors. Turn all 25 lights off, in as few presses as you can. 150 levels.',
  colors: ['#c62418', '#2a0b09'], players: { min: 1, max: 1 }, modes: [],
  cover() {
    const lit = '0010001110110110111000100'; let t = '';
    for (let i = 0; i < 25; i++) { const x = 72 + (i % 5) * 76, y = 72 + ((i / 5) | 0) * 76, on = lit[i] === '1'; t += `<rect x="${x}" y="${y}" width="64" height="64" rx="13" fill="${on ? '#b51d14' : '#2c0c0a'}"/><rect x="${x}" y="${y}" width="64" height="57" rx="13" fill="${on ? '#ff3b2f' : '#4a1512'}"/>`; }
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#34363b"/><rect x="44" y="44" width="424" height="424" rx="40" fill="#0d0d0f" stroke="#55585f" stroke-width="10"/>${t}</svg>`;
  },
  mount
};
SPEC.logic = { rng, makeLevel, solve, pressMap, applyPress, affected, hintPress, starsFor, STAGES, VARIANTS };
if (typeof document !== 'undefined') Arcade.css(CSS);
Arcade.register(SPEC);
})();
