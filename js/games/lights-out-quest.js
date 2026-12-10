(function () {
'use strict';
/* ---------------- levels and engine ---------------- */
// Every level is a symmetric picture on the classic 5 by 5 board, picked offline: no two are rotations, mirrors or
// near copies of each other, and they are ordered by the fewest presses needed (1 up to the maximum of 15).
// Each entry is the 25 lights as bits (bit 0 = top left), written in base 36.
const DATA = '3ic 7mf4 1e3rc 8kq e41 3y7 3iep 34kb 2s222 2s7ld 2pjap cjuj 2rr3z 6sbjl 2p5gb 8tp0k aatq 9137f 963ch 6s0pr aizu 33zgx c63j 2s1td 95pi3 b5hun 34a0v jfjlr a7un 33ru6 ddw2n 2l3ou b8fmn cmkx 2s7fo f88l 40o98 67nqq dq24b 6uu9d 6g0dx 6uwmz db88v 6um3j 6l5nj jfsl js2in at3kh ay0q9 4iun0 9cwdx 95se7 6g5xb h5ccb 2kxqm 2pj72 6itf2 jp4jj 7q4f jmvhx m3jz 9aaqj m96j 90ssf 9aatb hdvy7 3ib2 mdi3 92ywe 6nq96 ap3m9 dnmnp 31944 d4c9h f4ww 8u5mn aypkv jnim 96372 2le2s 6ksa2 am5n5 34des dq4tx cmqo diy7p deehh 6v7xm b1igh b7y7l jae8 h72nv 2wyw4 a5ds dbgid 6s3my b59pt hgttn jw2gv jz6rj'.split(' ');
const COUNT = DATA.length, PACK = 20;
const PACKS = ['Sparks', 'Shapes', 'Figures', 'Knots', 'Blackout'];
const PLUS = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]];
function affected(spec, r, c) {
  const n = spec.n, out = [];
  for (const [dr, dc] of PLUS) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < n && cc >= 0 && cc < n) out.push(rr * n + cc); }
  return out;
}
function pressMap(spec) { const m = []; for (let i = 0; i < spec.n * spec.n; i++) m.push(affected(spec, (i / spec.n) | 0, i % spec.n)); return m; }
function applyPress(spec, map, state, i) { for (const j of map[i]) state[j] ^= 1; return true; }
// Solve A x = s over GF(2); returns { x (fewest presses), weight, nullity } or null when unsolvable.
function solve(spec, map, state) {
  const N = spec.n * spec.n, M = [];
  for (let r = 0; r < N; r++) M.push(new Uint8Array(N + 1));
  for (let col = 0; col < N; col++) for (const cell of map[col]) M[cell][col] = 1;
  for (let r = 0; r < N; r++) M[r][N] = state[r] & 1;
  const piv = []; let row = 0;
  for (let col = 0; col < N && row < N; col++) {
    let s = -1; for (let r = row; r < N; r++) if (M[r][col]) { s = r; break; }
    if (s < 0) continue;
    [M[row], M[s]] = [M[s], M[row]];
    for (let r = 0; r < N; r++) if (r !== row && M[r][col]) for (let k = col; k <= N; k++) M[r][k] ^= M[row][k];
    piv.push(col); row++;
  }
  for (let r = row; r < N; r++) if (M[r][N]) return null;
  const free = []; { const ps = new Set(piv); for (let c = 0; c < N; c++) if (!ps.has(c)) free.push(c); }
  let best = null, bw = 1e9;
  for (let mask = 0; mask < (1 << free.length); mask++) {
    const x = new Uint8Array(N); free.forEach((c, i) => { x[c] = (mask >> i) & 1; });
    piv.forEach((c, r) => { let v = M[r][N]; for (const fc of free) v ^= M[r][fc] & x[fc]; x[c] = v; });
    let w = 0; for (let k = 0; k < N; k++) w += x[k];
    if (w < bw) { bw = w; best = x; }
  }
  return { x: best, weight: bw, nullity: free.length };
}
function stateOf(L) { const bits = parseInt(DATA[L - 1], 36), out = []; for (let i = 0; i < 25; i++) out.push((bits >> i) & 1); return out; }
function makeLevel(L) {
  const spec = { n: 5, level: L }, map = pressMap(spec), state = stateOf(L), sol = solve(spec, map, state);
  return { spec, map, state, min: sol.weight, nullity: sol.nullity };
}
// small picture of the starting lights for the level screen
function preview(L) {
  const st = stateOf(L); let t = '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100" fill="#0d0d0f"/>';
  for (let i = 0; i < 25; i++) { const x = 6 + (i % 5) * 18, y = 6 + ((i / 5) | 0) * 18; t += '<rect x="' + (x + 1) + '" y="' + (y + 1) + '" width="14" height="14" rx="3" fill="' + (st[i] ? '#ff3b2f' : '#3d1411') + '"/>'; }
  return t + '</svg>';
}
function hintPress(spec, map, state, prefer) {
  const s = solve(spec, map, Int8Array.from(state)); if (!s || !s.weight) return -1;
  const c = []; for (let i = 0; i < s.x.length; i++) if (s.x[i]) c.push(i);
  return c.includes(prefer) ? prefer : c[0];
}

/* ---------------- UI ---------------- */
const CSS = `
.g-lights-out-quest{position:absolute;inset:0;color:#eee;font-family:var(--font);user-select:none;-webkit-user-select:none}
.g-lights-out-quest .lo-map{position:absolute;inset:0}
.g-lights-out-quest .lo-game{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;gap:12px;padding:8px 10px calc(12px + var(--bot));background:radial-gradient(120% 80% at 40% 20%,#44474e,#25272c)}
.g-lights-out-quest.playing .lo-game{display:flex}.g-lights-out-quest.playing .lo-map{display:none}
.g-lights-out-quest .lo-top{display:flex;align-items:center;justify-content:space-between;width:100%;gap:6px}
.g-lights-out-quest .lo-top b{font-size:18px}
.g-lights-out-quest .lo-stats{display:flex;gap:10px;width:100%;max-width:420px}
.g-lights-out-quest .lo-stat{flex:1;padding:6px 10px;border-radius:8px;background:#111;text-align:center;font-variant-numeric:tabular-nums}
.g-lights-out-quest .lo-stat b{display:block;font:700 26px/1.2 Consolas,"Courier New",monospace;color:#ff3b2f}.g-lights-out-quest .lo-stat small{font-size:12px;color:#bbb}
.g-lights-out-quest .lo-wrap{flex:1;min-height:0;display:grid;place-items:center;width:100%}
.g-lights-out-quest .lo-board{display:grid;padding:14px;border-radius:30px;background:radial-gradient(130% 100% at 30% 15%,#2b2d33,#0b0b0d 70%);border:7px solid #6a6e77;border-color:#8d929c #565a63 #3c3f46 #6a6e77;box-shadow:0 0 0 2px #222429,inset 0 5px 12px rgba(0,0,0,.8),0 16px 30px rgba(0,0,0,.6)}
.g-lights-out-quest .lt{position:relative;border:0;padding:0;border-radius:24%;background:radial-gradient(circle at 36% 28%,rgba(255,255,255,.3),transparent 32%),radial-gradient(circle,#561a16 30%,#2d0b09 100%);box-shadow:0 0 0 3px #050506,0 4px 0 3px #050506,inset 0 -5px 7px rgba(0,0,0,.55),inset 0 2px 1px rgba(255,255,255,.18);touch-action:manipulation;cursor:pointer}
.g-lights-out-quest .lt.s1{background:radial-gradient(circle at 36% 26%,rgba(255,255,255,.75),transparent 26%),radial-gradient(circle,#ffb09a 0,#ff3b2f 40%,#b3160c 100%);box-shadow:0 0 0 3px #050506,0 4px 0 3px #050506,0 0 22px 5px rgba(255,59,47,.6),inset 0 -5px 7px rgba(110,0,0,.55)}
.g-lights-out-quest .lt:active{transform:translateY(2px)}
.g-lights-out-quest .lt{transition:box-shadow .16s ease}
.g-lights-out-quest .lt.flip{animation:loflip .22s ease}@keyframes loflip{45%{transform:scale(.9)}}
.g-lights-out-quest .lt.hint::after{content:'';position:absolute;inset:-5px;border-radius:14px;border:4px solid #ffd51f;animation:lohint 1s ease-in-out infinite}@keyframes lohint{50%{opacity:.3}}
.g-lights-out-quest .lo-tools{display:flex;gap:8px;width:100%;max-width:420px}
.g-lights-out-quest .tl{flex:1;min-height:52px;display:flex;align-items:center;justify-content:center;gap:6px;border-radius:12px;background:#55585f;border:0;color:#fff;font-size:15px;font-weight:700}.g-lights-out-quest .tl[disabled]{opacity:.4}
.g-lights-out-quest .tl svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.g-lights-out-quest .lo-over{position:absolute;inset:0;z-index:15;display:grid;place-items:center;padding:20px;background:rgba(0,0,0,.7)}
.g-lights-out-quest .lo-card{width:100%;max-width:340px;padding:22px 18px 18px;border-radius:16px;text-align:center;background:#1c1d21;border:3px solid #55585f}
.g-lights-out-quest .lo-card h3{font-size:24px;margin:0 0 4px}.g-lights-out-quest .lo-card p{margin:0 0 12px;color:#bbb;font-size:14px}
.g-lights-out-quest .lo-card .row{display:grid;gap:8px}
`;
const IC = { undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>', redo: '<path d="M4 4v6h6"/><path d="M5.5 15a8 8 0 100-6"/>', hint: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z"/>', help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-1 .7-1.5 1.2-1.5 2.5M12 17.5h.01"/>' };
const svg = k => '<svg viewBox="0 0 24 24">' + IC[k] + '</svg>';

function mount(el, ctx) {
  const A = window.Arcade;
  // the level set changed, so progress is kept under new keys and old stars do not land on different puzzles
  const lsSave = { get: (k, d) => ctx.save.get('v2.' + k, d), set: (k, v) => ctx.save.set('v2.' + k, v) }, save = lsSave;
  const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const root = mk('div', 'g-lights-out-quest'); el.append(root);
  const map = mk('div', 'lo-map'), game = mk('div', 'lo-game'); root.append(map, game);
  let ls, how = null, alive = true, lv = null, state = null, moves = 0, undoStack = [], hintCell = -1, cellsEl = [], locked = false, size = { w: ctx.size.w, h: ctx.size.h };
  ls = A.ui.levelSelect(map, { count: COUNT, pack: PACK, packs: PACKS, preview, save: lsSave, title: 'Lights Out', onPick: l => start(l) });
  const top = mk('div', 'lo-top'), bBack = mk('button', 'btn ghost sm', 'Map'), bHelp = mk('button', 'btn ghost sm', 'Help'), tT = mk('b');
  top.append(bBack, tT, bHelp);
  const stats = mk('div', 'lo-stats'), sMoves = mk('div', 'lo-stat'), sTarget = mk('div', 'lo-stat'); stats.append(sMoves, sTarget);
  const wrap = mk('div', 'lo-wrap'), board = mk('div', 'lo-board'); wrap.append(board);
  const tools = mk('div', 'lo-tools');
  const tb = (k, l, f) => { const b = mk('button', 'tl'); b.innerHTML = svg(k) + '<span>' + l + '</span>'; b.onclick = () => { ctx.sfx('tap'); f(); }; tools.append(b); return b; };
  const bUndo = tb('undo', 'Undo', undo); tb('redo', 'Restart', () => start(lv.spec.level, true)); const bHintT = tb('hint', 'Hint', hint); if (ctx.opts && ctx.opts.hints === false) bHintT.style.display = 'none';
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
    cellsEl.forEach((e, i) => { const v = state[i], was = e.dataset.v; e.className = 'lt s' + v + (hintCell === i ? ' hint' : ''); e.dataset.v = v; if (was !== undefined && was !== String(v)) { void e.offsetWidth; e.classList.add('flip'); } });
    sMoves.innerHTML = '<b>' + moves + '</b><small>Presses</small>'; sTarget.innerHTML = '<b>' + lv.min + '</b><small>Par</small>';
    bUndo.disabled = !undoStack.length;
  }
  let trace = [], began = 0, undos = 0, hints = 0;
  const lit = () => state.reduce((a, v) => a + (v ? 1 : 0), 0);
  function press(i) {
    if (!lv || locked) return;
    applyPress(lv.spec, lv.map, state, i); trace.push(lit()); moves++; undoStack.push(i); hintCell = -1; ctx.sfx('tap');
    paint(); persist();
    if (!state.some(v => v)) win();
  }
  function undo() { if (!undoStack.length || locked) return; applyPress(lv.spec, lv.map, state, undoStack.pop()); trace.push(lit()); undos++; moves = Math.max(0, moves - 1); hintCell = -1; paint(); persist(); }
  function hint() { if (!lv || locked) return; hints++; const h = hintPress(lv.spec, lv.map, state, hintCell); hintCell = h; paint(); }
  function persist() { if (lv && !locked) save.set('play', { level: lv.spec.level, state: state.slice(), moves, undo: undoStack.slice() }); }
  function win() {
    locked = true; save.set('play', null); ctx.sfx('win'); ls.complete(lv.spec.level, 1);
    const bm = save.get('best.moves', {}); if (!bm[lv.spec.level] || moves < bm[lv.spec.level]) { bm[lv.spec.level] = moves; save.set('best.moves', bm); }
    const secs = Math.round((Date.now() - began) / 1000);
    setTimeout(() => {
      if (!alive || !lv) return;
      const L = lv.spec.level;
      A.ui.report(game, {
        title: 'Level ' + L + ' clear', sub: moves <= lv.min ? 'That is the fewest presses possible' : 'It can be done in ' + lv.min,
        yLabel: 'Lights on', xLabel: 'Presses', series: [{ name: 'Lights', color: '#ff4d3d', data: trace.slice() }],
        stats: [['Presses', moves], ['Par', lv.min], ['Time', Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0')]].concat(undos ? [['Undos', undos]] : []).concat(hints ? [['Hints', hints]] : []),
        buttons: (L < COUNT ? [{ label: 'Next level', primary: true, onClick: () => start(L + 1, true) }] : []).concat([{ label: 'Play again', onClick: () => start(L, true) }, { label: 'Level map', onClick: leave }])
      });
    }, 650);
  }
  function start(L, fresh) {
    const o = game.querySelector('.rp'); if (o) o.remove();
    lv = makeLevel(L); state = Int8Array.from(lv.state); moves = 0; undoStack = []; hintCell = -1; locked = false;
    const pr = save.get('play', null);
    if (!fresh && pr && pr.level === L) { state = Int8Array.from(pr.state); moves = pr.moves | 0; undoStack = pr.undo || []; }
    trace = [lit()]; began = Date.now(); undos = 0; hints = 0;
    root.classList.add('playing'); mkHow();
    const sp = lv.spec, n = sp.n; board.textContent = ''; cellsEl = [];
    for (let i = 0; i < n * n; i++) { const b = mk('button', 'lt'); b.setAttribute('aria-label', 'Tile ' + ((i / n | 0) + 1) + ',' + (i % n + 1));
      b.onclick = () => press(i); board.append(b); cellsEl.push(b); }
    tT.textContent = 'Level ' + sp.level + ' · ' + PACKS[((sp.level - 1) / PACK) | 0];
    layout(); paint();
  }
  function leave() { persist(); root.classList.remove('playing'); lv = null; const o = game.querySelector('.rp'); if (o) o.remove(); ls.refresh(); }
  return { destroy() { alive = false; how && how.close(); ls && ls.destroy(); root.remove(); } };
}

const SPEC = {
  id: 'lights-out-quest', title: 'Lights Out', tagline: 'Turn off all 25 lights', cat: 'puzzle', kind: 'solo',
  how: 'Pressing a button flips it and its four neighbors. Turn all 25 lights off, in as few presses as you can. 100 picture puzzles.',
  options: [{ id: 'hints', label: 'Show the Hint button', hint: 'Turn off to play without any help.', type: 'toggle', default: true }],
  colors: ['#c62418', '#2a0b09'], players: { min: 1, max: 1 }, modes: [],
  cover() {
    const lit = '0010001110110110111000100'; let t = '';
    for (let i = 0; i < 25; i++) { const x = 72 + (i % 5) * 76, y = 72 + ((i / 5) | 0) * 76, on = lit[i] === '1'; t += `<rect x="${x}" y="${y}" width="64" height="64" rx="13" fill="${on ? '#b51d14' : '#2c0c0a'}"/><rect x="${x}" y="${y}" width="64" height="57" rx="13" fill="${on ? '#ff3b2f' : '#4a1512'}"/>`; }
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#34363b"/><rect x="44" y="44" width="424" height="424" rx="40" fill="#0d0d0f" stroke="#55585f" stroke-width="10"/>${t}</svg>`;
  },
  mount
};
SPEC.logic = { makeLevel, solve, pressMap, applyPress, affected, hintPress, preview, COUNT };
if (typeof document !== 'undefined') Arcade.css(CSS);
Arcade.register(SPEC);
})();
