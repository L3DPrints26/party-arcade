/* Brick Pong: paddle-and-ball brick breaker. 120 campaign levels in 8 worlds, a boss every 15th level, plus an endless Versus Wall rally mode. */
(function () {
  'use strict';
  const A = typeof Arcade !== 'undefined' ? Arcade : null;
  if (A && A.css) A.css(`
.g-brick-pong{position:absolute;inset:0;overflow:hidden;overflow:clip;touch-action:none;user-select:none;-webkit-user-select:none;background:#070c1c;color:#eef1ff;font-family:Inter,"Segoe UI",system-ui,sans-serif}
.g-brick-pong canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.g-brick-pong .bp-menu{position:absolute;inset:0;display:flex;flex-direction:column}
.g-brick-pong .bp-top{flex:none;display:flex;gap:8px;align-items:center;padding:10px 12px 0}
.g-brick-pong .bp-top .seg{flex:1;min-width:0}.g-brick-pong .bp-top .seg .btn{flex:1 1 0;min-width:0;min-height:44px;padding:0 4px}
.g-brick-pong .bp-help{width:44px;padding:0;flex:none}
.g-brick-pong .bp-ls{position:relative;flex:1;min-height:0}
.g-brick-pong .bp-wall{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center;overflow:auto}
.g-brick-pong .bp-wall h2{font-size:30px;font-weight:800;letter-spacing:-.03em;margin:0}
.g-brick-pong .bp-wall p{max-width:330px;color:#9aa6cf;line-height:1.45;margin:0;font-size:15px}
.g-brick-pong .bp-big{font-size:54px;font-weight:800;letter-spacing:-.04em;font-variant-numeric:tabular-nums;line-height:1}
.g-brick-pong .bp-lbl{font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#69759f}
.g-brick-pong .bp-ov{position:absolute;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(4,7,18,.78)}
.g-brick-pong .bp-card{width:100%;max-width:360px;padding:22px 18px 18px;border-radius:26px;background:linear-gradient(180deg,#1b2766,#0f1736);border:1px solid rgba(160,180,255,.26);box-shadow:0 24px 70px rgba(0,0,0,.6);text-align:center;animation:bpPop .35s cubic-bezier(.22,.8,.24,1)}
.g-brick-pong .bp-card h3{margin:0 0 4px;font-size:26px;font-weight:800;letter-spacing:-.03em}
.g-brick-pong .bp-card .sub{color:#9aa6cf;font-size:14px;margin-bottom:12px}
.g-brick-pong .bp-stars{display:flex;justify-content:center;gap:8px;margin:6px 0 12px}
.g-brick-pong .bp-stars svg{width:46px;height:46px;fill:rgba(160,180,255,.2);transform:scale(.5);opacity:.4}
.g-brick-pong .bp-stars svg.f{fill:#ffc857;filter:drop-shadow(0 0 10px rgba(255,200,87,.6));animation:bpStar .5s cubic-bezier(.3,1.6,.5,1) forwards}
.g-brick-pong .bp-rows{display:grid;gap:6px;margin:0 0 14px;text-align:left;font-size:14px}
.g-brick-pong .bp-rows div{display:flex;justify-content:space-between;gap:10px;padding:8px 12px;border-radius:12px;background:rgba(160,180,255,.08)}
.g-brick-pong .bp-rows div.ok{background:rgba(61,220,151,.12);color:#b6f3d6}
.g-brick-pong .bp-rows b{font-variant-numeric:tabular-nums}
.g-brick-pong .bp-btns{display:grid;gap:8px}.g-brick-pong .bp-btns.two{grid-template-columns:1fr 1fr}
@keyframes bpPop{from{opacity:0;transform:translateY(14px) scale(.96)}to{opacity:1;transform:none}}
@keyframes bpStar{to{transform:scale(1);opacity:1}}
`);

  // ---------- constants ----------
  const FW = 360, FH = 640, C = 10, BW = 32, BH = 18, GX = 20, GY = 80, TOP = 46, PADY = 590, PADH = 12, BR = 6, SHY = 622;
  const H = 1 / 120;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const HP = { n: 1, '2': 2, '3': 3, a: 4, x: 1, c: 1, r: 2, g: 1, k: 2, S: 1, L: 2, i: 1e9 };
  const INTRO = { '2': 4, '3': 7, x: 10, m: 14, a: 17, c: 20, g: 24, r: 28, o: 32, v: 36, S: 40, k: 46, i: 50 };
  const WORLDS = [
    { name: 'Neon Grid', bg: ['#0b1450', '#04051a'], pal: ['#22d3ee', '#60a5fa', '#a78bfa', '#f472b6', '#34d399'], acc: '#22d3ee', boss: 'Prism Warden' },
    { name: 'Foundry', bg: ['#3a1608', '#0d0503'], pal: ['#fb923c', '#f59e0b', '#ef4444', '#fbbf24', '#f97316'], acc: '#fb923c', boss: 'Slag Titan' },
    { name: 'Deep Reef', bg: ['#05324a', '#010b16'], pal: ['#2dd4bf', '#38bdf8', '#22d3ee', '#818cf8', '#5eead4'], acc: '#2dd4bf', boss: 'Abyss Lantern' },
    { name: 'Overgrowth', bg: ['#0e3a1a', '#030b06'], pal: ['#4ade80', '#a3e635', '#34d399', '#facc15', '#22c55e'], acc: '#4ade80', boss: 'Thorn Sovereign' },
    { name: 'Glacier', bg: ['#16406a', '#050e1c'], pal: ['#bae6fd', '#7dd3fc', '#c7d2fe', '#e0f2fe', '#a5f3fc'], acc: '#7dd3fc', boss: 'Frost Engine' },
    { name: 'Dunes', bg: ['#4a2f12', '#150b04'], pal: ['#fcd34d', '#f59e0b', '#fb7185', '#fdba74', '#f0abfc'], acc: '#fcd34d', boss: 'Sun Colossus' },
    { name: 'Void', bg: ['#2a0e52', '#07020f'], pal: ['#c084fc', '#a78bfa', '#f472b6', '#818cf8', '#e879f9'], acc: '#c084fc', boss: 'Null Eclipse' },
    { name: 'Core', bg: ['#4a0c18', '#0f0205'], pal: ['#f87171', '#fb7185', '#fbbf24', '#fed7aa', '#f43f5e'], acc: '#f87171', boss: 'The Core' }
  ];
  const PU = { multi: '#38bdf8', wide: '#4ade80', laser: '#f87171', sticky: '#facc15', slow: '#a78bfa', fire: '#fb923c', shield: '#2dd4bf', life: '#f472b6' };
  const PU_W = [['multi', 20], ['wide', 16], ['laser', 12], ['sticky', 12], ['slow', 10], ['fire', 10], ['shield', 12], ['life', 4]];
  const PU_NAME = { multi: 'Multi-ball', wide: 'Wide paddle', laser: 'Lasers', sticky: 'Catch', slow: 'Slow ball', fire: 'Fireball', shield: 'Shield', life: 'Extra life' };

  // ---------- level generation ----------
  const PATS = [
    ['#####', '#####', '#####', '#####'],
    ['....#', '...##', '..###', '.####', '#####'],
    ['#####', '.####', '..###', '...##', '....#'],
    ['....#', '...##', '..###', '.####', '..###', '...##', '....#'],
    ['.###.', '#####', '#####', '.####', '..###', '...##', '....#'],
    ['..###', '.##..', '##...', '##...', '.##..', '..###'],
    ['....#', '....#', '..###', '#####', '.####', '..###', '.##.#', '##...'],
    ['#..##', '#.###', '#####', '#####'],
    ['#.#.#', '#####', '#####', '.####', '.####', '#####'],
    ['....#', '...##', '..###', '...##', '..###', '.####', '....#', '....#'],
    ['#####', '.####', '..###', '...##', '....#', '...##', '..###', '.####', '#####'],
    ['##...', '.##..', '..##.', '...##', '...##', '..##.', '.##..', '##...'],
    ['#....', '.#...', '..#..', '...#.', '....#'],
    ['#####', '.....', '#####', '.....', '#####'],
    ['#.#.#', '.#.#.', '#.#.#', '.#.#.', '#.#.#', '.#.#.'],
    ['#....', '##...', '###..', '####.', '#####'],
    ['..###', '..###', '#####', '#####', '..###', '..###'],
    ['#####', '#....', '#....', '#....', '#####'],
    ['....#', '...##', '...##', '..###', '..###', '..###', '.#.##', '##..#'],
    ['#.#.#', '#.#.#', '#.#.#', '#.#.#', '#.#.#'],
    ['###..', '..###', '###..', '..###', '###..'],
    ['.#.#.', '#####', '.###.', '..#..', '.###.', '#####'],
    'disc', 'donut', 'wave', 'noise'
  ];
  const NPAT = PATS.length;
  function patHalf(i, rng) {
    const p = PATS[i];
    if (Array.isArray(p)) return p.slice();
    const out = [];
    if (p === 'disc' || p === 'donut') {
      for (let r = 0; r < 9; r++) { let s = ''; for (let c = 0; c < 5; c++) { const d = Math.hypot((c + 0.5 - 5) / 5, (r - 4) / 4.6); s += d <= 1 && (p === 'disc' || d > 0.5) ? '#' : '.'; } out.push(s); }
    } else if (p === 'wave') {
      for (let r = 0; r < 7; r++) { let s = ''; for (let c = 0; c < 5; c++) { const t = 2 + Math.round(1.6 * Math.sin(c * 0.95)); s += r >= t - 1 && r <= t + 1 ? '#' : '.'; } out.push(s); }
    } else { for (let r = 0; r < 6; r++) { let s = ''; for (let c = 0; c < 5; c++) s += rng() < 0.72 ? '#' : '.'; out.push(s); } }
    return out;
  }
  function shuffle(a, rng) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  const NB4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  // Reachability: which cells can the ball ever touch. The ball can hit a brick next to open space; a destroyed brick becomes open space.
  // Steel (i) never opens, locked bricks (L) open only after a switch (S) has been hit.
  function flood(cells, R, blockL) {
    const W = C + 2, vis = new Uint8Array(W * (R + 2)), q = [];
    const blocked = (r, c) => { if (r < 0 || c < 0 || r >= R || c >= C) return false; const ch = cells[r][c]; return ch === 'i' || (blockL && ch === 'L'); };
    for (let r = -1; r <= R; r++) for (let c = -1; c <= C; c++) if (r < 0 || c < 0 || r === R || c === C) { vis[(r + 1) * W + c + 1] = 1; q.push([r, c]); }
    while (q.length) {
      const [r, c] = q.pop();
      for (const d of NB4) { const nr = r + d[0], nc = c + d[1]; if (nr < -1 || nc < -1 || nr > R || nc > C || vis[(nr + 1) * W + nc + 1] || blocked(nr, nc)) continue; vis[(nr + 1) * W + nc + 1] = 1; q.push([nr, nc]); }
    }
    return (r, c) => vis[(r + 1) * W + c + 1] === 1;
  }
  function analyse(lv) {
    const R = lv.R, cells = lv.cells, bad = [], p = [];
    let hasL = false, sOK = false;
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (cells[r][c] === 'L') hasL = true;
    const f1 = flood(cells, R, true);
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (cells[r][c] === 'S' && f1(r, c)) sOK = true;
    const f2 = flood(cells, R, false);
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const ch = cells[r][c];
      if ('.ovi'.includes(ch)) continue;
      if (!f2(r, c)) bad.push([r, c]);
    }
    if (hasL && !sOK) p.push('locked bricks without a reachable switch');
    const shield = [];
    for (let c = 0; c < C; c++) { let seen = false; for (let r = 0; r < R; r++) { const ch = cells[r][c]; if (ch === 'i') { if (seen) shield.push([r, c]); } else if (!'.ov'.includes(ch)) seen = true; } }
    shield.forEach(([r, c]) => p.push('steel shields a brick from below at ' + r + ',' + c));
    return { bad, problems: p, hasL, sOK, shield };
  }
  function fixReach(lv) {
    for (let it = 0; it < 4; it++) {
      const a = analyse(lv);
      if (!a.bad.length && !a.problems.length) break;
      a.shield.forEach(([r, c]) => { lv.cells[r][c] = 'n'; });
      a.bad.forEach(([r, c]) => { lv.cells[r][c] = '.'; });
      if (a.hasL && !a.sOK) for (let r = 0; r < lv.R; r++) for (let c = 0; c < C; c++) if (lv.cells[r][c] === 'L') lv.cells[r][c] = '2';
    }
  }
  function checkLevel(lv) {
    const problems = [];
    let req = 0, i = 0;
    if (lv.boss) {
      const B = lv.bossDef;
      if (!B || !(B.per >= 3) || B.weak < 1) problems.push('boss missing weak points');
      if (B && B.y + B.h / 2 > 200) problems.push('boss too low');
      req = 1;
    } else {
      const a = analyse(lv);
      a.bad.forEach(([r, c]) => problems.push('unreachable ' + lv.cells[r][c] + ' at ' + r + ',' + c));
      problems.push(...a.problems);
      for (let r = 0; r < lv.R; r++) for (let c = 0; c < C; c++) { const ch = lv.cells[r][c]; if (!'.ovi'.includes(ch)) req++; if (ch === 'i') i++; }
      if (req < 6) problems.push('too few bricks');
      lv.portals.forEach(p => { if (lv.cells[p[0]][p[1]] !== 'o' || lv.cells[p[2]][p[3]] !== 'o') problems.push('portal pair broken'); });
    }
    return { ok: !problems.length, req, problems };
  }

  function genLevel(n) {
    const w = Math.floor((n - 1) / 15), j = (n - 1) % 15 + 1, W = WORLDS[w], rng = mulberry(n * 7919 + 101);
    const lv = { n, w, j, boss: j === 15, name: W.name, rows: {}, portals: [], wells: [], sp: 292 + n * 1.15, R: 0, cells: [], cols: [] };
    const has = t => n >= INTRO[t];
    if (lv.boss) {
      lv.R = 9;
      for (let r = 0; r < 9; r++) { lv.cells.push(Array(C).fill('.')); lv.cols.push(Array(C).fill(0)); }
      for (let r = 5; r < 8; r++) for (const c of [1, 2, 7, 8]) { lv.cells[r][c] = w >= 3 && r === 5 ? '3' : '2'; lv.cols[r][c] = (r + c) % 5; }
      lv.cells[5][1] = lv.cells[5][8] = 'x';
      if (w >= 1) lv.cells[7][2] = lv.cells[7][7] = 'r';
      lv.bossDef = { per: 3 + Math.floor(w * 0.5), w: 150, h: 52, y: 106, weak: 3, spd: 1 + w * 0.07 };
      lv.req = 1; lv.par = 120 + w * 12; lv.comboT = 12;
      return lv;
    }
    const perm = shuffle(Array.from({ length: NPAT }, (_, i) => i), mulberry(w * 131 + 7));
    const pi = n <= 3 ? n - 1 : perm[(j - 1) % NPAT];
    let half = patHalf(pi, rng);
    if (n > 3 && rng() < 0.3) half.reverse();
    if (half.length <= 5 && w >= 2) half = half.concat(['.....'], half);
    half = half.slice(0, 11);
    const R = half.length; lv.R = R;
    const cells = lv.cells, cols = lv.cols, style = Math.floor(rng() * 4);
    for (let r = 0; r < R; r++) {
      cells.push([]); cols.push([]);
      const full = half[r] + half[r].split('').reverse().join('');
      for (let c = 0; c < C; c++) { cells[r].push(full[c] === '#' ? 'n' : '.'); const cm = Math.min(c, C - 1 - c); cols[r].push(style === 0 ? r % 5 : style === 1 ? cm % 5 : style === 2 ? (r + cm) % 5 : Math.floor(r / 2) % 5); }
    }
    const setH = (r, c, ch) => { cells[r][c] = ch; cells[r][C - 1 - c] = ch; };
    let cand = [];
    for (let r = 0; r < R; r++) for (let c = 0; c < 5; c++) if (cells[r][c] !== '.') cand.push([r, c]);
    // hit-point tiers
    if (has('2')) {
      const ts = Math.floor(rng() * 3), sc = cand.map(([r, c]) => [ts === 0 ? 1 - r / R : ts === 1 ? c / 4 : rng(), r, c]).sort((a, b) => b[0] - a[0]);
      const k = Math.round(sc.length * clamp(0.1 + (n - 3) * 0.006 + (has('3') ? 0.05 : 0), 0, 0.55));
      sc.slice(0, k).forEach((e, i) => setH(e[1], e[2], has('3') && i < k * 0.4 && rng() < 0.7 ? '3' : '2'));
    }
    shuffle(cand, rng);
    let used = 0;
    const take = () => { while (used < cand.length) { const [r, c] = cand[used++]; if ('n23'.includes(cells[r][c])) return [r, c]; } return null; };
    const count = t => n === INTRO[t] || n === INTRO[t] + 1 ? 3 + Math.min(3, w) : (rng() < 0.55 ? 1 + Math.floor(rng() * (1 + w * 0.7)) : 0);
    const cap = Math.floor(cand.length * 0.4);
    let sp = 0;
    const put = (t, k) => { for (let i = 0; i < k && sp < cap; i++) { const p = take(); if (!p) break; setH(p[0], p[1], t); sp++; } };
    if (has('x')) put('x', count('x'));
    if (has('a')) put('a', count('a'));
    if (has('g')) put('g', count('g') * 2);
    if (has('r')) put('r', count('r'));
    if (has('c')) {
      const groups = count('c') > 0 ? 1 + (w > 2 ? 1 : 0) : 0;
      for (let gI = 0; gI < groups; gI++) {
        const p = take(); if (!p) break;
        let fr = [p]; const size = 3 + (w >> 1);
        for (let s = 0; s < size && fr.length; s++) {
          const [r, c] = fr.shift(); if (!'n23'.includes(cells[r][c])) continue; setH(r, c, 'c');
          NB4.forEach(d => { const nr = r + d[0], nc = c + d[1]; if (nr >= 0 && nr < R && nc >= 0 && nc < 5 && 'n23'.includes(cells[nr][nc])) fr.push([nr, nc]); });
        }
      }
    }
    if (has('S') && (n === INTRO.S || rng() < 0.4)) {
      const colMax = {}; cand.forEach(([r, c]) => { if (cells[r][c] !== '.') colMax[c] = Math.max(colMax[c] == null ? -1 : colMax[c], r); });
      const cs = Object.keys(colMax).map(Number); const sc = cs[Math.floor(rng() * cs.length)];
      if (sc != null) { const r0 = colMax[sc]; setH(r0, sc, 'S'); let k = 3 + Math.floor(rng() * 3); for (let i = 0; i < cand.length && k > 0; i++) { const [r, c] = cand[i]; if (r < r0 && 'n23'.includes(cells[r][c])) { setH(r, c, 'L'); k--; } } }
    }
    if (has('k')) {
      const k = Math.min(3, count('k'));
      for (let i = 0; i < k; i++) { const p = take(); if (!p) break; const [r, c] = p; setH(r, c, 'k'); [r - 1, r + 1].forEach(rr => { if (rr >= 0 && rr < R) { if (cells[rr][c] !== '.' && !'ik'.includes(cells[rr][c])) { setH(rr, c, '.'); } } }); }
    }
    if (has('o') && (n === INTRO.o || rng() < 0.5)) { const p = cand[Math.floor(rng() * Math.min(cand.length, 12))]; if (p && p[1] <= 3 && p[0] > 0) { setH(p[0], p[1], 'o'); lv.portals.push([p[0], p[1], p[0], C - 1 - p[1]]); } }
    if (has('v') && (n === INTRO.v || rng() < 0.4)) { const p = cand[Math.floor(rng() * cand.length)]; if (p && cells[p[0]][p[1]] !== 'o' && 'n23'.includes(cells[p[0]][p[1]])) { const dir = rng() < 0.6 ? -1 : 1; setH(p[0], p[1], 'v'); lv.wells.push([p[0], p[1], dir], [p[0], C - 1 - p[1], dir]); } }
    if (has('i') && (n === INTRO.i || rng() < 0.6)) {
      // steel only sits above the top brick of a column, so nothing is ever shielded from below
      const free = [];
      for (let c = 0; c < 5; c++) { let top = -1; for (let r = 0; r < R; r++) if (cells[r][c] !== '.') { top = r; break; } if (top >= 1 && cells[top - 1][c] === '.') free.push([top - 1, c]); else if (top === 0) free.push([0, c]); }
      shuffle(free, rng).slice(0, 2 + Math.floor(rng() * (2 + w))).forEach(([r, c]) => setH(r, c, 'i'));
    }
    if (has('m') && (n === INTRO.m || rng() < 0.5)) {
      const k = Math.min(3, 1 + Math.floor(rng() * (1 + w * 0.4)));
      const rowsOK = []; for (let r = 0; r < R; r++) { const row = cells[r].join(''); if (!/[ovk]/.test(row) && row.replace(/\./g, '').length >= 4) rowsOK.push(r); }
      shuffle(rowsOK, rng).slice(0, k).forEach((r, i) => { lv.rows[r] = { amp: 12 + Math.min(6, w * 1.5), spd: 0.9 + rng() * 0.7, ph: (i % 2) * Math.PI }; });
    }
    fixReach(lv);
    let req = 0; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (!'.ovi'.includes(cells[r][c])) req++;
    lv.req = req; lv.par = Math.round(28 + req * 1.8); lv.comboT = clamp(Math.round(req * 0.3), 6, 24);
    return lv;
  }
  function genPong(seed) {
    const rng = mulberry(seed * 31 + 5), lv = { n: 0, w: 0, pong: true, name: 'Versus Wall', rows: {}, portals: [], wells: [], sp: 300, R: 4, cells: [], cols: [], req: 0 };
    for (let r = 0; r < 4; r++) {
      lv.cells.push([]); lv.cols.push([]);
      for (let c = 0; c < 5; c++) { const t = r === 0 ? '2' : (rng() < 0.12 ? 'x' : 'n'); lv.cells[r][c] = lv.cells[r][C - 1 - c] = t; lv.cols[r][c] = lv.cols[r][C - 1 - c] = (r + c) % 5; }
    }
    return lv;
  }

  // ---------- simulation ----------
  function circRect(b, k) {
    if (k.ch === 'k') {
      const cx = k.x + k.w / 2, cy = k.y + k.h / 2, a = k.ang, ca = Math.cos(a), sa = Math.sin(a);
      const dx = b.x - cx, dy = b.y - cy, lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca, hx = 15, hy = 5;
      const px = clamp(lx, -hx, hx), py = clamp(ly, -hy, hy), ex = lx - px, ey = ly - py, d2 = ex * ex + ey * ey;
      if (d2 >= BR * BR) return null;
      let nx, ny, pen;
      if (d2 > 1e-6) { const d = Math.sqrt(d2); nx = ex / d; ny = ey / d; pen = BR - d; } else { nx = 0; ny = ly < 0 ? -1 : 1; pen = hy + BR - Math.abs(ly); }
      return { nx: nx * ca - ny * sa, ny: nx * sa + ny * ca, pen };
    }
    const cx = clamp(b.x, k.x, k.x + k.w), cy = clamp(b.y, k.y, k.y + k.h), dx = b.x - cx, dy = b.y - cy, d2 = dx * dx + dy * dy;
    if (d2 >= BR * BR) return null;
    if (d2 > 1e-6) { const d = Math.sqrt(d2); return { nx: dx / d, ny: dy / d, pen: BR - d }; }
    const l = b.x - k.x, r = k.x + k.w - b.x, t = b.y - k.y, bo = k.y + k.h - b.y, m = Math.min(l, r, t, bo);
    if (m === l) return { nx: -1, ny: 0, pen: l + BR }; if (m === r) return { nx: 1, ny: 0, pen: r + BR };
    return m === t ? { nx: 0, ny: -1, pen: t + BR } : { nx: 0, ny: 1, pen: bo + BR };
  }

  function createSim(lv, o) {
    o = o || {};
    const rng = o.rng || Math.random, pong = !!lv.pong, isBoss = !!lv.boss;
    const S = {
      lv, pong, t: 0, acc: 0, lives: isBoss ? 5 : 3, lost: 0, score: 0, combo: 0, maxCombo: 0, rally: 0, ramp: 0, over: 0, winT: 0, idle: 0, launched: false,
      pad: { x: FW / 2, w: 64, vx: 0, sq: 0, inv: 0 }, target: FW / 2, balls: [], caps: [], shots: [], bullets: [], bricks: [], ev: [],
      fx: { wide: 0, laser: 0, sticky: 0, slow: 0, fire: 0, shield: 0 }, sw: false, left: 0, boss: null, wells: [], ports: [], laserCd: 0, sched: [], resp: []
    };
    const ev = (k, x, y, a, b) => { if (S.ev.length < 90) S.ev.push({ k, x, y, a, b }); };
    const grid = Array.from({ length: lv.R }, () => Array(C).fill(null));
    for (let r = 0; r < lv.R; r++) for (let c = 0; c < C; c++) {
      const ch = lv.cells[r][c]; if (ch === '.' || ch === 'o' || ch === 'v') continue;
      const k = { ch, r, c, bx: GX + c * BW, by: GY + r * BH, x: GX + c * BW, y: GY + r * BH, w: BW, h: BH, hp: HP[ch], mhp: HP[ch], col: lv.cols[r][c], req: !(ch === 'i' || isBoss || pong), dead: false, hit: 0, lh: -9, gp: (c % 2) * 1.7, mv: lv.rows[r] || null, ang: 0, sp: 0 };
      S.bricks.push(k); grid[r][c] = k; if (k.req) S.left++;
    }
    S.grid = grid;
    lv.portals.forEach(p => { const a = { x: GX + p[1] * BW + BW / 2, y: GY + p[0] * BH + BH / 2 }, b = { x: GX + p[3] * BW + BW / 2, y: GY + p[2] * BH + BH / 2 }; a.to = b; b.to = a; S.ports.push(a, b); });
    lv.wells.forEach(w => S.wells.push({ x: GX + w[1] * BW + BW / 2, y: GY + w[0] * BH + BH / 2, dir: w[2] }));
    if (isBoss) {
      const d = lv.bossDef;
      S.boss = { x: FW / 2, y: d.y, w: d.w, h: d.h, hp: d.per * 3, max: d.per * 3, per: d.per, ph: 0, dir: 1, spd: d.spd, cd: 2.6, flash: 0, cool: 0, stun: 0, dead: false, wk: [] };
      bossWeak(S.boss);
    }
    function bossWeak(B) {
      B.wk = B.ph === 0 ? [{ ox: 0, oy: B.h / 2 - 4, r: 19, open: true }] : B.ph === 1 ? [-46, 46].map(ox => ({ ox, oy: B.h / 2 - 4, r: 17, open: false })) : [-56, 0, 56].map(ox => ({ ox, oy: B.h / 2 - 4, r: 15, open: false }));
    }
    const baseSp = lv.sp;
    const spd = () => baseSp * (pong ? Math.min(2.1, 1 + S.rally * 0.022) : Math.min(1.45, 1 + S.ramp * 0.012)) * (S.fx.slow > 0 ? 0.7 : 1);
    S.speed = spd;
    function serve() { S.balls = [{ x: S.pad.x, y: PADY - BR, vx: 0, vy: 0, stuck: true, off: 0, pc: 0, hold: 0, dead: false }]; S.launched = false; }
    S.launch = () => {
      let any = false;
      for (const b of S.balls) if (b.stuck) { b.stuck = false; b.hold = 0; const rel = clamp(b.off / (S.pad.w / 2), -1, 1); let a = rel * 1.0; if (Math.abs(a) < 0.12) a = (rng() < 0.5 ? -1 : 1) * 0.22; const sp = spd(); b.vx = Math.sin(a) * sp; b.vy = -Math.cos(a) * sp; any = true; }
      if (any) { S.launched = true; ev('launch', S.pad.x, PADY); }
      return any;
    };
    S.setTarget = x => { S.target = x; };
    serve();

    function pickType() { let t = 0; const bag = S.lives >= 5 ? PU_W.filter(p => p[0] !== 'life') : PU_W; bag.forEach(p => t += p[1]); let r = rng() * t; for (const p of bag) { if ((r -= p[1]) < 0) return p[0]; } return 'multi'; }
    function apply(t, x, y) {
      const F = S.fx;
      if (t === 'multi') {
        const src = S.balls.filter(b => !b.stuck).slice(0, 3); if (!src.length && S.balls[0]) src.push(S.balls[0]);
        src.forEach(b => { if (S.balls.length >= 9) return; const sp = Math.hypot(b.vx, b.vy) || spd(), a0 = Math.atan2(b.vx, -b.vy) || 0; for (const da of [-0.4, 0.4]) { const a = a0 + da; S.balls.push({ x: b.x, y: b.y, vx: Math.sin(a) * sp, vy: -Math.cos(a) * sp, stuck: false, off: 0, pc: 0, hold: 0, dead: false }); } if (b.stuck) { b.stuck = false; b.vx = 0.2 * sp; b.vy = -0.98 * sp; } });
      } else if (t === 'life') S.lives = Math.min(5, S.lives + 1);
      else if (t === 'shield') F.shield = 25;
      else F[t] = { wide: 14, laser: 10, sticky: 14, slow: 9, fire: 8 }[t];
      S.score += 50; ev('pu', x, y, t);
    }
    function breakBrick(k, src) {
      k.dead = true; grid[k.r][k.c] = null; if (k.req) S.left--;
      const cx = k.x + k.w / 2, cy = k.y + k.h / 2;
      S.score += Math.round(10 * (1 + Math.min(4, Math.floor(S.combo / 6)) * 0.25)) + (pong ? Math.floor(S.rally / 5) * 2 : 0);
      ev('break', cx, cy, k.col, k.ch);
      if (k.ch !== 'i' && rng() < (pong ? 0.1 : isBoss ? 0.3 : 0.15)) S.caps.push({ x: cx, y: cy, t: pickType(), ph: rng() * 6 });
      if (k.ch === 'x') { ev('boom', cx, cy); for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const nb = grid[k.r + dr] && grid[k.r + dr][k.c + dc]; if (nb && !nb.dead) S.sched.push({ at: S.t + 0.08, k: nb, d: 1, src: 'boom' }); } }
      if (k.ch === 'c') for (const d of NB4) { const nb = grid[k.r + d[0]] && grid[k.r + d[0]][k.c + d[1]]; if (nb && !nb.dead && nb.ch === 'c') S.sched.push({ at: S.t + 0.07, k: nb, d: 99, src: 'chain' }); }
      if (k.ch === 'S' && !S.sw) { S.sw = true; S.bricks.forEach(b => { if (b.ch === 'L' && !b.dead) b.ch = '2'; }); ev('switch', cx, cy); }
      if (pong) S.resp.push({ at: S.t + 7, k });
    }
    function damage(k, d, src) {
      if (k.dead) return false;
      const cx = k.x + k.w / 2, cy = k.y + k.h / 2;
      if (k.ch === 'i' || (k.ch === 'L' && !S.sw) || (k.ch === 'a' && src === 'laser')) { ev('thud', cx, cy); return false; }
      if (src === 'fire') d = 99;
      k.hp -= d; k.hit = 0.12; k.lh = S.t; S.idle = 0;
      if (src !== 'boom' && src !== 'chain') { S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo); }
      S.score += 1;
      if (k.hp <= 0) breakBrick(k, src); else ev('hit', cx, cy, k.col, k.ch);
      return true;
    }
    S.damage = damage;
    const solid = k => !k.dead && (k.ch !== 'g' || ((S.t + k.gp) % 3.4) < 2.1);
    S.solid = solid;
    function hurtBoss(d) {
      const B = S.boss; if (B.dead || B.cool > 0) return;
      B.hp -= d; S.idle = 0; B.flash = 0.18; B.cool = 0.22; S.score += 100; ev('bosshit', B.x, B.y + B.h / 2);
      if (B.hp <= 0) { B.dead = true; B.hp = 0; S.bullets.length = 0; ev('bossdead', B.x, B.y); S.score += 1000; return; }
      const ph = Math.min(2, Math.floor((B.max - B.hp) / B.per));
      if (ph > B.ph) { B.ph = ph; bossWeak(B); B.stun = 1; B.cd = 2; S.bullets.length = 0; ev('phase', B.x, B.y, ph); S.caps.push({ x: B.x - 30, y: B.y + 30, t: 'multi', ph: 0 }, { x: B.x + 30, y: B.y + 30, t: rng() < 0.5 ? 'laser' : 'fire', ph: 0 }); }
    }
    function fireBoss(B) {
      const tx = S.pad.x, sp = 145 + lv.w * 7 + B.ph * 14;
      const y0 = B.y + B.h / 2, mk = (x, arrive) => S.bullets.push({ x, y: y0, vx: Math.sin(Math.atan2(arrive - x, PADY - y0)) * sp, vy: Math.cos(Math.atan2(arrive - x, PADY - y0)) * sp });
      const side = rng() < 0.5 ? -1 : 1;
      if (B.ph === 0) { mk(B.x, B.x + (tx - B.x) * 0.5); B.cd = 2.5; }
      else if (B.ph === 1) { mk(B.x - 40, tx); mk(B.x + 40, tx + side * 105); B.cd = 2.3; }
      else { mk(B.x, tx - 120); mk(B.x, tx); mk(B.x, tx + 120); B.cd = 2.0; }
      ev('bossfire', B.x, B.y + B.h / 2);
    }
    function loseLife() {
      S.lives--; S.lost++; S.combo = 0; S.ramp = Math.max(0, S.ramp - 10); if (pong) S.rally = 0;
      S.fx.wide = S.fx.laser = S.fx.sticky = S.fx.slow = S.fx.fire = 0; S.bullets.length = 0; S.caps.length = 0;
      ev('lose', S.pad.x, FH);
      if (S.lives <= 0) { S.over = -1; ev('over', 0, 0); } else serve();
    }

    function hitBricks(b) {
      for (let it = 0; it < 2; it++) {
        let best = null, bp = 0;
        for (const k of S.bricks) {
          if (k.dead) continue;
          if (b.x < k.x - 17 || b.x > k.x + k.w + 17 || b.y < k.y - 17 || b.y > k.y + k.h + 17) continue;
          if (!solid(k)) continue;
          const r = circRect(b, k); if (r && r.pen > bp) { bp = r.pen; best = [k, r]; }
        }
        if (!best) return;
        const [k, r] = best, fire = S.fx.fire > 0, pierce = fire && k.ch !== 'i' && !(k.ch === 'L' && !S.sw);
        if (!pierce) { b.x += r.nx * (r.pen + 0.02); b.y += r.ny * (r.pen + 0.02); const dn = b.vx * r.nx + b.vy * r.ny; if (dn < 0) { b.vx -= 2 * dn * r.nx; b.vy -= 2 * dn * r.ny; } keepDir(b); }
        damage(k, 1, pierce ? 'fire' : 'ball');
        if (pierce) return;
      }
    }
    function keepDir(b) {
      const m = Math.hypot(b.vx, b.vy) || 1, minV = 0.26 * m;
      if (Math.abs(b.vy) < minV) { const sy = b.vy < 0 ? -1 : (b.vy > 0 ? 1 : -1); b.vy = sy * minV; b.vx = (b.vx < 0 ? -1 : 1) * Math.sqrt(m * m - minV * minV); }
    }
    function moveBall(b, h) {
      const P = S.pad, sp = spd();
      if (b.stuck) {
        b.off = clamp(b.off, -P.w / 2 + 3, P.w / 2 - 3); b.x = P.x + b.off; b.y = PADY - BR;
        if (b.hold > 0) { b.hold -= h; if (b.hold <= 0) { const sv = S.balls; S.balls = [b]; S.launch(); S.balls = sv; } }
        return;
      }
      b.pc = Math.max(0, b.pc - h);
      for (const w of S.wells) { const dx = w.x - b.x, dy = w.y - b.y, d = Math.hypot(dx, dy); if (d < 72 && d > 9) { const f = (1 - d / 72) * w.dir * 520; b.vx += dx / d * f * h; b.vy += dy / d * f * h; } }
      if (S.idle > 14 && !pong && (S.left > 0 || (isBoss && !S.boss.dead))) { const tk = isBoss ? { x: S.boss.x - 16, y: S.boss.y + S.boss.h / 2 } : S.bricks.find(k => k.req && !k.dead); if (tk) { const a = Math.atan2(tk.x + 16 - b.x, -(tk.y - b.y)), c = Math.atan2(b.vx, -b.vy); let d = a - c; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; const na = c + clamp(d, -0.7 * h, 0.7 * h), m = Math.hypot(b.vx, b.vy); b.vx = Math.sin(na) * m; b.vy = -Math.cos(na) * m; } }
      let m = Math.hypot(b.vx, b.vy) || 1; b.vx *= sp / m; b.vy *= sp / m; keepDir(b);
      const n = Math.max(1, Math.ceil(sp * h / 2.5));
      for (let i = 0; i < n && !b.dead; i++) {
        b.px = b.x; b.py = b.y; const hh = h / n;
        b.x += b.vx * hh; b.y += b.vy * hh;
        if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx); ev('wall', b.x, b.y); } else if (b.x > FW - BR) { b.x = FW - BR; b.vx = -Math.abs(b.vx); ev('wall', b.x, b.y); }
        if (b.y < TOP + BR) { b.y = TOP + BR; b.vy = Math.abs(b.vy); keepDir(b); if (pong) { S.rally += 2; S.score += 5 * Math.min(S.rally, 40); ev('back', b.x, b.y, S.rally); } else ev('wall', b.x, b.y); }
        if (S.fx.shield > 0 && b.vy > 0 && b.y + BR >= SHY) { b.y = SHY - BR; b.vy = -Math.abs(b.vy); S.fx.shield = 0; ev('shield', b.x, SHY); }
        // paddle
        const top = PADY, hw = P.w / 2 + BR * 0.6;
        if (b.vy > 0 && b.y + BR >= top && b.py + BR <= top + 4 && b.y - BR < top + PADH && Math.abs(b.x - P.x) <= hw) {
          const rel = clamp((b.x - P.x) / hw, -1, 1), a = rel * 1.13;
          b.y = top - BR; S.ramp++; S.combo = 0; P.sq = 1; if (pong) S.rally++;
          if (S.fx.sticky > 0) { b.stuck = true; b.off = b.x - P.x; b.hold = 2.4; b.vx = b.vy = 0; ev('catch', b.x, top); break; }
          const s2 = spd(); b.vx = Math.sin(a) * s2; b.vy = -Math.cos(a) * s2; ev('pad', b.x, top, rel);
        }
        for (const p of S.ports) if (b.pc <= 0 && (b.x - p.x) ** 2 + (b.y - p.y) ** 2 < 100) { b.pc = 0.35; ev('portal', p.x, p.y); b.x = p.to.x; b.y = p.to.y; ev('portal', b.x, b.y); break; }
        if (S.boss && !S.boss.dead) {
          const B = S.boss, k = { x: B.x - B.w / 2, y: B.y - B.h / 2, w: B.w, h: B.h, ch: 'b' }, r = circRect(b, k);
          if (r) {
            b.x += r.nx * (r.pen + 0.02); b.y += r.ny * (r.pen + 0.02); const dn = b.vx * r.nx + b.vy * r.ny; if (dn < 0) { b.vx -= 2 * dn * r.nx; b.vy -= 2 * dn * r.ny; keepDir(b); }
            let hit = false; for (const wp of B.wk) if (wp.open && Math.hypot(b.x - (B.x + wp.ox), b.y - (B.y + wp.oy)) < wp.r + BR + 9) hit = true;
            if (hit) hurtBoss(S.fx.fire > 0 ? 2 : 1); else ev('thud', b.x, b.y);
          }
        }
        if (S.bricks.length) hitBricks(b);
        if (b.y - BR > FH) { b.dead = true; }
      }
    }

    function phys(h) {
      S.t += h; const P = S.pad, F = S.fx;
      for (const k in F) if (F[k] > 0) F[k] = Math.max(0, F[k] - h);
      P.w += ((F.wide > 0 ? 100 : 64) - P.w) * Math.min(1, h * 16);
      const nx = clamp(S.target, P.w / 2, FW - P.w / 2); P.vx = (nx - P.x) / h; P.x = nx; P.sq = Math.max(0, P.sq - h * 6); P.inv = Math.max(0, P.inv - h);
      S.idle += h;
      for (const k of S.bricks) {
        if (k.dead) continue;
        if (k.hit > 0) k.hit -= h;
        if (k.mv) k.x = k.bx + k.mv.amp * Math.sin(k.mv.spd * S.t + k.mv.ph);
        if (k.ch === 'k') k.ang = S.t * 1.8 + k.c;
        if (k.ch === 'r' && k.hp < k.mhp && S.t - k.lh > 3) { k.hp++; k.lh = S.t - 1.5; ev('heal', k.x + 16, k.y + 9); }
      }
      if (S.boss && !S.boss.dead) {
        const B = S.boss; B.flash = Math.max(0, B.flash - h); B.cool = Math.max(0, B.cool - h); B.stun = Math.max(0, B.stun - h);
        const sp = [38, 64, 92][B.ph] * B.spd; B.x += B.dir * sp * h; if (B.x > FW - B.w / 2 - 8) { B.x = FW - B.w / 2 - 8; B.dir = -1; } if (B.x < B.w / 2 + 8) { B.x = B.w / 2 + 8; B.dir = 1; }
        B.wk.forEach((w, i) => { if (B.ph === 1) w.open = Math.floor(S.t / 1.6) % 2 === i; else if (B.ph === 2) w.open = Math.floor(S.t / 1.0) % 3 === i; else w.open = true; });
        if (S.launched && !B.stun) { B.cd -= h; if (B.cd <= 0) fireBoss(B); }
      }
      if (S.sched.length) { const due = S.sched.filter(e => e.at <= S.t); if (due.length) { S.sched = S.sched.filter(e => e.at > S.t); due.forEach(e => damage(e.k, e.d, e.src)); } }
      if (S.resp.length && S.resp[0].at <= S.t) { const e = S.resp.shift(), k = e.k; if (!grid[k.r][k.c]) { k.dead = false; k.hp = k.mhp; k.hit = 0.2; grid[k.r][k.c] = k; ev('spawn', k.x + 16, k.y + 9); } else S.resp.push({ at: S.t + 2, k }); }
      for (const b of S.balls) moveBall(b, h);
      if (S.balls.some(b => b.dead)) { S.balls = S.balls.filter(b => !b.dead); if (!S.balls.length && !S.over) loseLife(); }
      // capsules
      for (const c of S.caps) {
        c.y += 115 * h;
        if (c.y > PADY - 8 && c.y < PADY + PADH + 10 && Math.abs(c.x - P.x) < P.w / 2 + 16) { c.got = true; apply(c.t, c.x, c.y); }
        else if (c.y > FH + 20) c.got = true;
      }
      if (S.caps.some(c => c.got)) S.caps = S.caps.filter(c => !c.got);
      // lasers
      if (F.laser > 0) { S.laserCd -= h; if (S.laserCd <= 0 && S.launched) { S.laserCd = 0.3; S.shots.push({ x: P.x - P.w / 2 + 6, y: PADY }, { x: P.x + P.w / 2 - 6, y: PADY }); ev('laser', P.x, PADY); } }
      if (S.shots.length) {
        for (const s of S.shots) {
          s.y -= 760 * h;
          if (s.y < TOP) { s.dead = true; continue; }
          for (const bu of S.bullets) if (!bu.dead && Math.abs(bu.x - s.x) < 8 && Math.abs(bu.y - s.y) < 10) { bu.dead = true; s.dead = true; ev('hit', bu.x, bu.y, 3, 'n'); }
          if (s.dead) continue;
          let top = null; for (const k of S.bricks) if (!k.dead && s.x > k.x && s.x < k.x + k.w && s.y > k.y && s.y < k.y + k.h && solid(k)) { if (!top || k.y > top.y) top = k; }
          if (top) { damage(top, 1, 'laser'); s.dead = true; continue; }
          const B = S.boss; if (B && !B.dead && Math.abs(s.x - B.x) < B.w / 2 && s.y < B.y + B.h / 2 && s.y > B.y - B.h / 2) { s.dead = true; if (B.wk.some(w => w.open && Math.abs(s.x - (B.x + w.ox)) < w.r)) hurtBoss(0.5); else ev('thud', s.x, s.y); }
        }
        S.shots = S.shots.filter(s => !s.dead);
      }
      if (S.bullets.length) {
        for (const bu of S.bullets) {
          bu.x += bu.vx * h; bu.y += bu.vy * h;
          if (bu.y > PADY - 4 && bu.y < PADY + PADH + 4 && Math.abs(bu.x - P.x) < P.w / 2 + 4 && !bu.dead) {
            bu.dead = true;
            if (F.shield > 0) { F.shield = 0; ev('shield', bu.x, SHY); }
            else if (P.inv <= 0) { P.inv = 2; S.lives--; S.lost++; S.combo = 0; ev('hurt', bu.x, PADY); if (S.lives <= 0) { S.over = -1; ev('over', 0, 0); } }
          }
          if (bu.y > FH + 10 || bu.x < -10 || bu.x > FW + 10) bu.dead = true;
        }
        S.bullets = S.bullets.filter(b => !b.dead);
      }
      if (!S.over && ((isBoss && S.boss.dead) || (!isBoss && !pong && S.left <= 0))) { S.winT += h; if (S.winT >= (isBoss ? 1.5 : 0.7)) { S.over = 1; ev('win', 0, 0); } }
    }
    S.step = dt => {
      if (S.over) return;
      S.acc += Math.min(dt, 0.05);
      while (S.acc >= H && !S.over) { S.acc -= H; phys(H); }
    };
    S.stars = () => {
      if (S.over !== 1) return 0;
      const okLives = S.lost <= (isBoss ? 2 : 1), okFast = S.t <= lv.par || S.maxCombo >= lv.comboT;
      return 1 + (okLives ? 1 : 0) + (okLives && okFast ? 1 : 0);
    };
    return S;
  }

  // ---------- bot (used by the tests and for validating that every level can be cleared) ----------
  function newBot(rng) { return { wait: 0, tx: FW / 2, lastRamp: -1, x: FW / 2, rng: rng || Math.random }; }
  function botStep(S, st, dt, maxSpeed) {
    const P = S.pad; let bt = null;
    for (const b of S.balls) if (!b.stuck && b.vy > 0 && (!bt || b.y > bt.y)) bt = b;
    if (!bt) for (const b of S.balls) if (!b.stuck) bt = b;
    const stuck = S.balls.find(b => b.stuck);
    if (S.ramp !== st.lastRamp || !st.tx) {
      st.lastRamp = S.ramp; const alive = S.bricks.filter(k => k.req && !k.dead);
      if (S.boss && !S.boss.dead) {
        const B = S.boss, T = 1.2, idx = B.ph === 1 ? Math.floor((S.t + T) / 1.6) % 2 : B.ph === 2 ? Math.floor((S.t + T) / 1.0) % 3 : 0, w = B.wk[idx] || B.wk[0];
        const spd = [38, 64, 92][B.ph] * B.spd; let bx = B.x + B.dir * spd * T; if (bx > FW - B.w / 2 - 8) bx = 2 * (FW - B.w / 2 - 8) - bx; if (bx < B.w / 2 + 8) bx = 2 * (B.w / 2 + 8) - bx;
        st.tx = bx + w.ox; st.ty = B.y + 30;
      }
      else if (alive.length) { const k = alive[Math.floor(st.rng() * alive.length)]; st.tx = k.x + 16; st.ty = k.y + 9; } else { st.tx = FW / 2; st.ty = 200; }
    }
    let want = P.x;
    if (stuck) {
      st.wait += dt; want = P.x; if (st.wait > 0.3) { S.launch(); st.wait = 0; }
    } else if (bt) {
      const t = (PADY - BR - bt.y) / Math.max(1, bt.vy); let xl = bt.vx !== 0 || bt.vy > 0 ? bt.x + bt.vx * (bt.vy > 0 ? t : 0) : bt.x;
      if (bt.vy <= 0) xl = bt.x; else { const W2 = FW - 2 * BR, u = (((xl - BR) % (2 * W2)) + 2 * W2) % (2 * W2); xl = BR + (u <= W2 ? u : 2 * W2 - u); }
      const ang = Math.atan2(st.tx - xl, Math.max(60, PADY - st.ty)), rel = clamp(ang / 1.13, -0.8, 0.8);
      want = xl - rel * (P.w / 2 + BR * 0.6) * 0.9;
      if (S.fx.sticky > 0 && S.balls.some(b => b.stuck)) S.launch();
    }
    const eta = bt && bt.vy > 0 ? (PADY - bt.y) / bt.vy : 9;
    let lo = P.w / 2, hi = FW - P.w / 2;
    for (const bu of S.bullets) {
      if (bu.vy <= 0 || bu.y > PADY + PADH + 6) continue; const tb = Math.max(0, (PADY - bu.y) / bu.vy); if (tb > 0.9) continue;
      if (eta < tb - 0.08 && eta < 0.7) continue;
      const xb = bu.x + bu.vx * tb, half = P.w / 2 + 7;
      if (st.x <= xb) hi = Math.min(hi, xb - half); else lo = Math.max(lo, xb + half);
    }
    if (lo > hi) { const m = (lo + hi) / 2; lo = hi = m; }
    want = clamp(want, lo, hi);
    want = clamp(want, P.w / 2, FW - P.w / 2);
    const step = (maxSpeed || 1500) * dt; st.x += clamp(want - st.x, -step, step); S.setTarget(st.x);
  }

  // ---------- rendering helpers ----------
  const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  const shade = (h, a) => { const c = hex(h), t = a < 0 ? 0 : 255, p = Math.abs(a); return 'rgb(' + c.map(v => Math.round(v + (t - v) * p)).join(',') + ')'; };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };

  function drawBrick(g, ch, col, hp, mhp, W) {
    let base = W.pal[col % 5];
    if (ch === 'a') base = '#94a3b8'; else if (ch === 'x') base = '#f97316'; else if (ch === 'c') base = '#facc15'; else if (ch === 'r') base = '#4ade80'; else if (ch === 'S') base = '#fbbf24'; else if (ch === 'L') base = '#475569'; else if (ch === 'i') base = '#334155';
    const x = 0.5, y = 0.5, w = BW - 1, h = BH - 1;
    g.save();
    const gr = g.createLinearGradient(0, 0, 0, BH); gr.addColorStop(0, shade(base, 0.4)); gr.addColorStop(0.45, base); gr.addColorStop(1, shade(base, -0.42));
    rr(g, x, y, w, h, 4); g.fillStyle = gr; g.fill();
    g.clip(); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, 0, BW, BH * 0.42); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, BH - 3, BW, 3); g.restore();
    rr(g, x, y, w, h, 4); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1; g.stroke();
    g.save(); g.beginPath(); g.moveTo(4, 1.5); g.lineTo(BW - 4, 1.5); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; g.stroke(); g.restore();
    const cx = BW / 2, cy = BH / 2;
    if (ch === '2' || ch === '3' || ch === 'r' || ch === 'a') {
      rr(g, 2.5, 2.5, BW - 5, BH - 5, 3); g.strokeStyle = 'rgba(255,255,255,.38)'; g.lineWidth = 1; g.stroke();
      const pips = ch === 'a' ? 4 : mhp; for (let i = 0; i < pips; i++) { g.fillStyle = i < hp ? 'rgba(255,255,255,.92)' : 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(cx + (i - (pips - 1) / 2) * 5, cy + 0.5, 1.6, 0, 7); g.fill(); }
    }
    if (ch === 'a') { g.fillStyle = 'rgba(20,30,50,.7)'; [[4, 4], [BW - 4, 4], [4, BH - 4], [BW - 4, BH - 4]].forEach(p => { g.beginPath(); g.arc(p[0], p[1], 1.3, 0, 7); g.fill(); }); }
    if (ch === 'x') { g.fillStyle = '#1c0a02'; g.beginPath(); g.arc(cx, cy + 1, 4.6, 0, 7); g.fill(); g.strokeStyle = '#fde68a'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(cx + 2, cy - 3); g.lineTo(cx + 5, cy - 6); g.stroke(); g.fillStyle = '#fde047'; g.beginPath(); g.arc(cx + 5.5, cy - 6.5, 1.6, 0, 7); g.fill(); }
    if (ch === 'c') { g.fillStyle = '#3b2a00'; g.beginPath(); g.moveTo(cx + 2, 2.5); g.lineTo(cx - 4, cy + 1); g.lineTo(cx, cy + 1); g.lineTo(cx - 2, BH - 2.5); g.lineTo(cx + 4, cy - 1); g.lineTo(cx, cy - 1); g.closePath(); g.fill(); }
    if (ch === 'r') { g.strokeStyle = 'rgba(255,255,255,.0)'; }
    if (ch === 'S') { g.fillStyle = '#7c2d12'; g.beginPath(); g.arc(cx, cy, 4.5, 0, 7); g.fill(); g.fillStyle = '#fff7d6'; g.beginPath(); g.arc(cx - 1, cy - 1, 1.8, 0, 7); g.fill(); }
    if (ch === 'L') { g.fillStyle = '#fbbf24'; rr(g, cx - 4.5, cy - 1, 9, 6.5, 1.5); g.fill(); g.strokeStyle = '#fbbf24'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy - 1, 3, Math.PI, 0); g.stroke(); g.fillStyle = '#3b2a00'; g.fillRect(cx - 0.8, cy + 1, 1.6, 2.4); }
    if (ch === 'i') { g.save(); rr(g, x, y, w, h, 4); g.clip(); g.strokeStyle = 'rgba(250,204,21,.38)'; g.lineWidth = 3; for (let i = -BH; i < BW + BH; i += 9) { g.beginPath(); g.moveTo(i, BH); g.lineTo(i + BH, 0); g.stroke(); } g.restore(); }
    if (hp < mhp && ch !== 'i') { g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx - 6, 1); g.lineTo(cx - 2, 7); g.lineTo(cx - 6, 11); g.lineTo(cx - 3, BH - 1); g.moveTo(cx + 8, 2); g.lineTo(cx + 5, 8); g.stroke(); }
  }

  function icon(g, t, s) {
    g.save(); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = s * 0.28; g.lineCap = 'round'; g.lineJoin = 'round';
    if (t === 'multi') { [[-0.55, 0.35], [0.55, 0.35], [0, -0.55]].forEach(p => { g.beginPath(); g.arc(p[0] * s, p[1] * s, s * 0.3, 0, 7); g.fill(); }); }
    else if (t === 'wide') { g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.moveTo(-s * 0.55, -s * 0.45); g.lineTo(-s, 0); g.lineTo(-s * 0.55, s * 0.45); g.moveTo(s * 0.55, -s * 0.45); g.lineTo(s, 0); g.lineTo(s * 0.55, s * 0.45); g.stroke(); }
    else if (t === 'laser') { g.beginPath(); g.moveTo(-s * 0.5, s * 0.8); g.lineTo(-s * 0.5, -s * 0.7); g.moveTo(s * 0.5, s * 0.8); g.lineTo(s * 0.5, -s * 0.7); g.stroke(); }
    else if (t === 'sticky') { g.beginPath(); g.arc(0, -s * 0.15, s * 0.6, 0, 7); g.stroke(); g.beginPath(); g.arc(0, s * 0.7, s * 0.2, 0, 7); g.fill(); }
    else if (t === 'slow') { g.beginPath(); g.arc(0, 0, s * 0.8, 0, 7); g.stroke(); g.beginPath(); g.moveTo(0, -s * 0.5); g.lineTo(0, 0); g.lineTo(s * 0.4, s * 0.25); g.stroke(); }
    else if (t === 'fire') { g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * 0.9, -s * 0.1, s * 0.5, s * 0.6); g.quadraticCurveTo(0, s * 1.0, -s * 0.5, s * 0.6); g.quadraticCurveTo(-s * 0.8, 0, -s * 0.1, -s * 0.3); g.quadraticCurveTo(0, -s * 0.6, 0, -s); g.fill(); }
    else if (t === 'shield') { g.beginPath(); g.moveTo(0, -s * 0.9); g.lineTo(s * 0.75, -s * 0.5); g.quadraticCurveTo(s * 0.75, s * 0.5, 0, s * 0.95); g.quadraticCurveTo(-s * 0.75, s * 0.5, -s * 0.75, -s * 0.5); g.closePath(); g.stroke(); }
    else if (t === 'life') { g.beginPath(); g.moveTo(-s * 0.7, 0); g.lineTo(s * 0.7, 0); g.moveTo(0, -s * 0.7); g.lineTo(0, s * 0.7); g.stroke(); }
    g.restore();
  }

  function paintBg(g, w, vw, vh) {
    const gr = g.createLinearGradient(0, 0, 0, vh); gr.addColorStop(0, w.bg[0]); gr.addColorStop(1, w.bg[1]); g.fillStyle = gr; g.fillRect(-1000, -400, vw + 2000, vh + 800);
    const wi = WORLDS.indexOf(w), rg = mulberry(wi * 977 + 3);
    g.save(); g.globalAlpha = 0.16; g.strokeStyle = w.acc; g.fillStyle = w.acc; g.lineWidth = 1.2;
    if (wi === 0) { for (let x = -400; x <= 760; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, FH); g.stroke(); } for (let y = 0; y <= FH; y += 40) { g.beginPath(); g.moveTo(-400, y); g.lineTo(760, y); g.stroke(); } }
    else if (wi === 1) { for (let i = 0; i < 5; i++) { const x = rg() * 360, y = rg() * 640, r = 40 + rg() * 70; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); for (let t = 0; t < 12; t++) { const a = t / 12 * 6.283; g.beginPath(); g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(x + Math.cos(a) * (r + 10), y + Math.sin(a) * (r + 10)); g.lineWidth = 5; g.stroke(); } g.lineWidth = 1.2; } }
    else if (wi === 2) { for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(rg() * 700 - 170, rg() * 640, 3 + rg() * 14, 0, 7); g.stroke(); } g.globalAlpha = 0.06; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(i * 120 - 60, 0); g.lineTo(i * 120, 0); g.lineTo(i * 120 + 120, 640); g.lineTo(i * 120 + 40, 640); g.fill(); } }
    else if (wi === 3) { for (let i = 0; i < 22; i++) { g.save(); g.translate(rg() * 700 - 170, rg() * 640); g.rotate(rg() * 6); g.beginPath(); g.ellipse(0, 0, 8 + rg() * 26, 4 + rg() * 8, 0, 0, 7); g.stroke(); g.restore(); } }
    else if (wi === 4) { for (let i = 0; i < 16; i++) { const x = rg() * 700 - 170, y = rg() * 640, s = 30 + rg() * 70; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s, y + rg() * s); g.lineTo(x + rg() * s * 0.6, y + s); g.closePath(); g.stroke(); } }
    else if (wi === 5) { g.globalAlpha = 0.1; g.beginPath(); g.arc(180, 160, 90, 0, 7); g.fill(); g.globalAlpha = 0.16; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-400, 380 + i * 55); for (let x = -400; x <= 760; x += 20) g.lineTo(x, 380 + i * 55 + Math.sin(x * 0.02 + i) * 16); g.stroke(); } }
    else if (wi === 6) { for (let i = 0; i < 80; i++) { g.globalAlpha = 0.1 + rg() * 0.35; g.fillRect(rg() * 700 - 170, rg() * 640, 1.6, 1.6); } g.globalAlpha = 0.14; g.beginPath(); g.ellipse(180, 330, 150, 46, -0.4, 0, 7); g.stroke(); g.beginPath(); g.ellipse(180, 330, 90, 28, -0.4, 0, 7); g.stroke(); }
    else { for (let i = 1; i < 9; i++) { g.beginPath(); g.arc(180, 330, i * 48, 0, 7); g.stroke(); } const hg = g.createRadialGradient(180, 330, 0, 180, 330, 260); hg.addColorStop(0, 'rgba(255,170,120,.5)'); hg.addColorStop(1, 'rgba(255,170,120,0)'); g.globalAlpha = 0.35; g.fillStyle = hg; g.fillRect(-400, 0, 1160, 640); }
    g.restore();
  }

  // ---------- the game ----------
  const game = {
    id: 'brick-pong',
    title: 'Brick Pong',
    tagline: '120 levels. Bosses. Break it all.',
    how: 'Drag to slide the paddle and tap to launch. Bounce the ball into the bricks and catch the power-ups they drop. Clear 120 levels in 8 worlds and beat a boss every 15 levels, or switch to Versus Wall for an endless rally.',
    colors: ['#f97316', '#3b0f5c'],
    kind: 'solo',
    cat: 'arcade',
    players: { min: 1, max: 1 },
    modes: [],
    core: { genLevel, genPong, checkLevel, createSim, botStep, newBot, WORLDS, INTRO, HP, FW, FH, PADY, BR, C },

    cover() {
      let bricks = '';
      const cols = [['#fdba74', '#f97316', '#9a3412'], ['#f9a8d4', '#ec4899', '#831843'], ['#fde68a', '#f59e0b', '#92400e'], ['#c4b5fd', '#8b5cf6', '#4c1d95']];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
        if ((r === 2 && (c === 2 || c === 3)) || (r === 3 && c === 3)) continue;
        const x = 36 + c * 74 + r * 2, y = 50 + r * 40, k = (r + c) % 4;
        bricks += `<rect x="${x}" y="${y + 7}" width="68" height="30" rx="7" fill="#000" opacity=".42" filter="url(#bpb)"/><rect x="${x}" y="${y}" width="68" height="30" rx="7" fill="url(#bg${k})" stroke="#000" stroke-opacity=".4"/><rect x="${x + 4}" y="${y + 3}" width="60" height="9" rx="4" fill="#fff" opacity=".35"/>`;
      }
      let defs = cols.map((c, i) => `<linearGradient id="bg${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset=".5" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient>`).join('');
      return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><defs>${defs}
<linearGradient id="bpa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4c1d95"/><stop offset="1" stop-color="#12062b"/></linearGradient>
<radialGradient id="bpl" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#f97316" stop-opacity=".5"/><stop offset="1" stop-color="#f97316" stop-opacity="0"/></radialGradient>
<radialGradient id="bpn" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#67e8f9"/><stop offset="1" stop-color="#0e7490"/></radialGradient>
<linearGradient id="bpp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0f2fe"/><stop offset=".45" stop-color="#38bdf8"/><stop offset="1" stop-color="#0c4a6e"/></linearGradient>
<linearGradient id="bpt" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#67e8f9" stop-opacity=".9"/><stop offset="1" stop-color="#67e8f9" stop-opacity="0"/></linearGradient>
<filter id="bpb" x="-30%" y="-30%" width="160%" height="200%"><feGaussianBlur stdDeviation="5"/></filter><filter id="bpg" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="12"/></filter></defs>
<rect width="512" height="512" fill="url(#bpa)"/><rect width="512" height="512" fill="url(#bpl)"/>
<g transform="translate(256 256) rotate(-5) translate(-256 -256)">${bricks}</g>
<g fill="#fdba74" opacity=".95"><rect x="236" y="222" width="12" height="9" rx="2" transform="rotate(24 242 226)"/><rect x="270" y="248" width="9" height="7" rx="2" transform="rotate(-30 274 252)"/><rect x="214" y="260" width="8" height="6" rx="2" transform="rotate(50 218 263)"/><rect x="292" y="224" width="10" height="7" rx="2" fill="#f9a8d4" transform="rotate(12 297 228)"/></g>
<path d="M330 420 C310 340 280 300 252 262" stroke="url(#bpt)" stroke-width="26" stroke-linecap="round" fill="none" opacity=".8"/>
<circle cx="252" cy="262" r="30" fill="#22d3ee" opacity=".7" filter="url(#bpg)"/>
<circle cx="252" cy="262" r="19" fill="url(#bpn)" stroke="#ecfeff" stroke-opacity=".8" stroke-width="2"/><ellipse cx="246" cy="255" rx="7" ry="4" fill="#fff" opacity=".8"/>
<ellipse cx="256" cy="470" rx="130" ry="14" fill="#000" opacity=".5" filter="url(#bpb)"/>
<rect x="150" y="436" width="212" height="30" rx="15" fill="#38bdf8" opacity=".5" filter="url(#bpg)"/>
<rect x="150" y="436" width="212" height="30" rx="15" fill="url(#bpp)" stroke="#e0f2fe" stroke-opacity=".7" stroke-width="2"/><rect x="164" y="440" width="184" height="9" rx="4.5" fill="#fff" opacity=".55"/>
</svg>`;
    },

    mount(el, ctx) {
      const D = document, save = ctx.save || { get: (k, d) => d, set() {} };
      const root = D.createElement('div'); root.className = 'g-brick-pong'; el.appendChild(root);
      const cv = D.createElement('canvas'), c = cv.getContext('2d'), bgc = D.createElement('canvas'), bgx = bgc.getContext('2d');
      cv.style.display = 'none'; root.appendChild(cv);
      const mk = (tag, cls, txt) => { const e = D.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
      let VW = 360, VH = 640, dpr = 1, sc = 1, ox = 0, oy = 0, bgWorld = -1, sprites = {}, spKey = '';
      let mode = save.get('bp.mode', 'campaign'), screen = 'menu', sim = null, lvNum = 0, paused = false, raf = 0, last = 0, introT = 0, destroyed = false, ls = null, how = null, ov = null;
      let shake = 0, flash = 0, flashCol = '#f00', wallFl = 0, parts = [], rings = [], texts = [], trails = new Map(), amb = [], bestFlag = false;
      const keys = {}, sfxAt = {};
      const sfx = (n, gap) => { const t = performance.now(); if (t - (sfxAt[n] || 0) < (gap || 45)) return; sfxAt[n] = t; try { ctx.sfx && ctx.sfx(n); } catch (e) { } };
      for (let i = 0; i < 26; i++) amb.push({ x: Math.random() * FW, y: Math.random() * FH, s: 0.5 + Math.random() * 1.8, v: 6 + Math.random() * 16 });

      // menu
      const menu = mk('div', 'bp-menu'), top = mk('div', 'bp-top'), seg = mk('div', 'seg');
      const bCam = mk('button', 'btn sm', 'Campaign'), bWall = mk('button', 'btn sm', 'Versus Wall'), bHelp = mk('button', 'btn sm bp-help', '?');
      bHelp.setAttribute('aria-label', 'How to play');
      seg.append(bCam, bWall); top.append(seg, bHelp);
      const lsHost = mk('div', 'bp-ls'), wallPanel = mk('div', 'bp-wall');
      menu.append(top, lsHost, wallPanel); root.appendChild(menu);
      const wBest = mk('div', 'bp-big'), wLast = mk('div', 'bp-lbl'), wPlay = mk('button', 'btn primary lg', 'Play Versus Wall');
      wallPanel.append(mk('h2', '', 'Versus Wall'), mk('p', '', 'The back wall fires every ball straight back. Each return makes the rally faster and bricks grow back. Score attack with three lives.'), mk('div', 'bp-lbl', 'Best score'), wBest, wLast, wPlay);
      function setMode(m) {
        mode = m; save.set('bp.mode', m);
        bCam.classList.toggle('sel', m === 'campaign'); bWall.classList.toggle('sel', m === 'wall');
        lsHost.style.display = m === 'campaign' ? '' : 'none'; wallPanel.style.display = m === 'wall' ? '' : 'none';
        const b = save.get('bp.wall', 0) | 0; wBest.textContent = b.toLocaleString(); wLast.textContent = save.get('bp.wallRally', 0) ? 'Best rally ' + save.get('bp.wallRally', 0) : 'No score yet';
      }
      bCam.onclick = () => { sfx('tap'); setMode('campaign'); }; bWall.onclick = () => { sfx('tap'); setMode('wall'); };
      wPlay.onclick = () => { sfx('tap'); startRun('wall', 0); };
      if (A && A.ui && A.ui.levelSelect) ls = A.ui.levelSelect(lsHost, { count: 120, save, cols: 5, title: 'Brick Pong', onPick: l => startRun('campaign', l) });
      const howSteps = ['Drag anywhere to slide the paddle. Tap to launch the ball.', 'Where the ball lands on the paddle sets its angle. Hit the edge for a sharp angle.', 'Catch falling capsules: multi-ball, wide paddle, lasers, catch, slow, fireball, shield, extra life.', 'Clear every breakable brick for stars. Fewer lost lives, speed and combos earn more stars.', 'Every 15th level is a boss. Hit its glowing weak points and dodge its shots.'];
      const mkHow = () => { try { how = A && A.ui && A.ui.howTo ? A.ui.howTo(root, { title: 'How to play', steps: howSteps, key: 'brick-pong' }) : null; } catch (e) { how = null; } };
      bHelp.onclick = () => { if (how) how.show(); };
      setMode(mode); mkHow();

      // layout
      function fit() {
        const sz = ctx.size && ctx.size.w ? ctx.size : { w: el.clientWidth, h: el.clientHeight };
        VW = Math.max(160, sz.w | 0); VH = Math.max(200, sz.h | 0); dpr = Math.min(2, window.devicePixelRatio || 1);
        cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr); bgc.width = cv.width; bgc.height = cv.height;
        sc = Math.min(VW / FW, VH / FH); ox = (VW - FW * sc) / 2; oy = (VH - FH * sc) / 2; bgWorld = -1; sprites = {};
      }
      fit(); if (ctx.onResize) ctx.onResize(fit);
      function worldOf() { return WORLDS[sim && !sim.pong ? sim.lv.w : 0]; }
      function ensureBg() {
        const wi = sim ? (sim.pong ? 6 : sim.lv.w) : 0; if (bgWorld === wi) return; bgWorld = wi;
        bgx.setTransform(1, 0, 0, 1, 0, 0); bgx.clearRect(0, 0, bgc.width, bgc.height);
        bgx.setTransform(sc * dpr, 0, 0, sc * dpr, ox * dpr, oy * dpr); paintBg(bgx, WORLDS[wi], FW, FH);
        bgx.setTransform(1, 0, 0, 1, 0, 0);
      }
      function sprite(k, W) {
        const key = k.ch + k.col + '_' + k.hp + (W.name), s = sprites[key]; if (s) return s;
        const cs = D.createElement('canvas'), z = sc * dpr; cs.width = Math.ceil(BW * z) + 2; cs.height = Math.ceil(BH * z) + 2;
        const g = cs.getContext('2d'); g.scale(z, z); drawBrick(g, k.ch, k.col, k.hp, k.mhp, W); return (sprites[key] = cs);
      }

      // particles
      function burst(x, y, col, n, spd, size, grav) { for (let i = 0; i < n && parts.length < 420; i++) { const a = Math.random() * 6.283, v = spd * (0.35 + Math.random() * 0.8); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - spd * 0.2, life: 0.4 + Math.random() * 0.5, max: 0.9, s: size * (0.5 + Math.random()), col, g: grav == null ? 520 : grav, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14 }); } }
      const ring = (x, y, col, r, life) => { if (rings.length < 30) rings.push({ x, y, col, r, life: life || 0.4, max: life || 0.4 }); };
      const floatText = (x, y, s, col) => { if (texts.length < 12) texts.push({ x, y, s, col, life: 0.9 }); };
      const brickCol = (k, W) => k === 'x' ? '#f97316' : k === 'a' ? '#cbd5e1' : W.pal[k % 5];

      function handleEvents() {
        const W = worldOf();
        for (const e of sim.ev) {
          switch (e.k) {
            case 'launch': sfx('whoosh'); break;
            case 'pad': sfx('place'); ring(e.x, e.y, W.acc, 6, 0.3); burst(e.x, e.y, W.acc, 6, 160, 2, 200); shake = Math.max(shake, 1.5); break;
            case 'catch': sfx('place'); break;
            case 'wall': sfx('tap', 80); burst(e.x, e.y, '#fff', 3, 70, 1.6, 0); break;
            case 'back': sfx('tap', 60); wallFl = 1; burst(e.x, e.y, W.acc, 6, 120, 2, 0); if (e.a % 5 === 0) floatText(e.x, e.y + 24, 'Rally ' + e.a, '#fff'); break;
            case 'hit': sfx('tap'); burst(e.x, e.y, brickCol(e.a, W), 4, 110, 2, 300); break;
            case 'thud': sfx('tick', 70); burst(e.x, e.y, '#cbd5e1', 3, 90, 1.5, 100); break;
            case 'break': sfx('pop', 35); burst(e.x, e.y, brickCol(e.a, W), 11, 210, 3.4); ring(e.x, e.y, brickCol(e.a, W), 5, 0.3); shake = Math.max(shake, 1.8); if (sim.combo > 0 && sim.combo % 8 === 0) floatText(e.x, e.y - 8, 'x' + sim.combo, '#ffd166'); break;
            case 'boom': sfx('bad'); burst(e.x, e.y, '#fb923c', 26, 300, 3.4); burst(e.x, e.y, '#fde047', 14, 220, 2.4); ring(e.x, e.y, '#fb923c', 10, 0.5); ring(e.x, e.y, '#fde047', 6, 0.35); shake = Math.max(shake, 6); break;
            case 'pu': sfx('good'); ring(e.x, e.y, PU[e.a], 8, 0.5); burst(e.x, e.y, PU[e.a], 12, 180, 2.4, 100); floatText(e.x, e.y - 14, PU_NAME[e.a], PU[e.a]); break;
            case 'lose': sfx('lose'); flash = 1; flashCol = '#ef4444'; shake = Math.max(shake, 9); burst(sim.pad.x, FH - 20, '#ef4444', 18, 260, 3); break;
            case 'hurt': sfx('bad'); flash = 0.8; flashCol = '#ef4444'; shake = Math.max(shake, 8); burst(e.x, e.y, '#ef4444', 14, 220, 3); break;
            case 'laser': sfx('tick', 110); break;
            case 'shield': sfx('good'); ring(e.x, SHY, '#2dd4bf', 10, 0.5); burst(e.x, SHY, '#2dd4bf', 12, 200, 2.4, 100); break;
            case 'portal': sfx('flip', 80); ring(e.x, e.y, '#67e8f9', 4, 0.35); burst(e.x, e.y, '#67e8f9', 8, 130, 2, 0); break;
            case 'switch': sfx('good'); ring(e.x, e.y, '#fbbf24', 8, 0.6); burst(e.x, e.y, '#fbbf24', 16, 220, 2.6); floatText(e.x, e.y - 12, 'Locks open', '#fbbf24'); shake = Math.max(shake, 3); break;
            case 'heal': burst(e.x, e.y, '#4ade80', 3, 40, 1.6, -40); break;
            case 'spawn': ring(e.x, e.y, W.acc, 4, 0.3); break;
            case 'bosshit': sfx('pop'); sfx('bad', 100); burst(e.x, e.y, '#fff', 18, 280, 3); ring(e.x, e.y, '#fde047', 10, 0.45); shake = Math.max(shake, 7); break;
            case 'phase': sfx('win'); flash = 0.9; flashCol = '#ffffff'; shake = Math.max(shake, 12); ring(e.x, e.y, W.acc, 20, 0.8); burst(e.x, e.y, W.acc, 40, 340, 3.6); floatText(FW / 2, 250, 'Phase ' + (e.a + 1), '#fff'); break;
            case 'bossdead': sfx('win'); flash = 1; flashCol = '#ffffff'; shake = 16; for (let i = 0; i < 6; i++) { burst(e.x + (Math.random() - 0.5) * 120, e.y + (Math.random() - 0.5) * 40, W.pal[i % 5], 26, 340, 4); ring(e.x + (Math.random() - 0.5) * 120, e.y, W.pal[i % 5], 14, 0.9); } break;
            case 'bossfire': sfx('whoosh', 120); break;
            case 'win': sfx('win'); break;
          }
        }
        sim.ev.length = 0;
      }

      // drawing
      function drawField(g, W, t) {
        // panel and rails
        g.fillStyle = 'rgba(0,0,0,.30)'; g.fillRect(0, TOP, FW, FH - TOP);
        const rg = g.createLinearGradient(0, 0, 0, FH); rg.addColorStop(0, W.acc); rg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = rg; g.globalAlpha = 0.5; g.fillRect(-2, TOP, 2.5, FH); g.fillRect(FW - 0.5, TOP, 2.5, FH); g.globalAlpha = 1;
        const wallA = sim.pong ? 0.55 + 0.45 * wallFl : 0.7, wc = sim.pong ? '#fff' : W.acc;
        g.fillStyle = wc; g.globalAlpha = wallA; g.fillRect(0, TOP - 3, FW, 3); g.globalAlpha = 0.18 + (sim.pong ? 0.5 * wallFl : 0); const wg = g.createLinearGradient(0, TOP, 0, TOP + 36); wg.addColorStop(0, W.acc); wg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = wg; g.fillRect(0, TOP, FW, 36); g.globalAlpha = 1;
        if (sim.pong) { g.globalAlpha = 0.5; g.fillStyle = W.acc; for (let x = 0; x < FW; x += 24) g.fillRect(x + 4, TOP - 8, 14, 3); g.globalAlpha = 1; }
        // wells and portals
        sim.wells.forEach(w => { const gr = g.createRadialGradient(w.x, w.y, 2, w.x, w.y, 72); const col = w.dir < 0 ? '244,114,182' : '129,140,248'; gr.addColorStop(0, 'rgba(' + col + ',.45)'); gr.addColorStop(1, 'rgba(' + col + ',0)'); g.fillStyle = gr; g.beginPath(); g.arc(w.x, w.y, 72, 0, 7); g.fill(); g.strokeStyle = 'rgba(' + col + ',.8)'; g.lineWidth = 1.5; for (let i = 0; i < 3; i++) { const f = ((t * 0.7 + i / 3) % 1); const r = w.dir < 0 ? 8 + f * 40 : 48 - f * 40; g.globalAlpha = 1 - f; g.beginPath(); g.arc(w.x, w.y, r, 0, 7); g.stroke(); } g.globalAlpha = 1; g.fillStyle = '#fff'; g.beginPath(); g.arc(w.x, w.y, 3, 0, 7); g.fill(); });
        sim.ports.forEach((p, i) => { const col = i % 2 ? '#fb923c' : '#22d3ee'; g.save(); g.translate(p.x, p.y); g.fillStyle = col; g.globalAlpha = 0.25; g.beginPath(); g.arc(0, 0, 17, 0, 7); g.fill(); g.globalAlpha = 1; g.strokeStyle = col; g.lineWidth = 2.4; g.rotate(t * 3); g.beginPath(); g.ellipse(0, 0, 14, 7, 0, 0.3, 5.5); g.stroke(); g.rotate(-t * 5); g.lineWidth = 1.6; g.beginPath(); g.ellipse(0, 0, 8, 4, 0, 0.5, 5.2); g.stroke(); g.restore(); });
      }
      function drawBricks(g, W, t) {
        for (const k of sim.bricks) {
          if (k.dead) continue;
          let a = 1;
          if (k.ch === 'g') { const ph = (t + k.gp) % 3.4; a = ph < 1.9 ? 1 : ph < 2.1 ? 1 - (ph - 1.9) / 0.2 * 0.8 : ph < 3.15 ? 0.2 : 0.2 + (ph - 3.15) / 0.25 * 0.8; }
          if (k.ch === 'k') {
            g.save(); g.translate(k.x + 16, k.y + 9); g.rotate(k.ang); const gr = g.createLinearGradient(0, -5, 0, 5); gr.addColorStop(0, '#fde68a'); gr.addColorStop(1, '#b45309'); rr(g, -15, -5, 30, 10, 5); g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(0,0,0,.5)'; g.stroke(); g.fillStyle = '#fff'; g.globalAlpha = 0.5; g.fillRect(-12, -3.5, 24, 2); g.globalAlpha = 1; g.fillStyle = '#7c2d12'; g.beginPath(); g.arc(0, 0, 3.6, 0, 7); g.fill(); if (k.hp < k.mhp) { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 1.4, 0, 7); g.fill(); } g.restore();
            if (k.hit > 0) { g.fillStyle = 'rgba(255,255,255,' + k.hit * 4 + ')'; g.beginPath(); g.arc(k.x + 16, k.y + 9, 14, 0, 7); g.fill(); }
            continue;
          }
          const s = sprite(k, W), sp = k.hit > 0 ? 1 + k.hit * 0.5 : 1;
          g.globalAlpha = a;
          if (sp !== 1) { g.save(); g.translate(k.x + 16, k.y + 9); g.scale(sp, sp); g.drawImage(s, -16, -9, BW + 2 / (sc * dpr), BH + 2 / (sc * dpr)); g.restore(); }
          else g.drawImage(s, k.x, k.y, s.width / (sc * dpr), s.height / (sc * dpr));
          if (k.hit > 0) { g.fillStyle = 'rgba(255,255,255,' + Math.min(0.7, k.hit * 5) + ')'; rr(g, k.x + 0.5, k.y + 0.5, BW - 1, BH - 1, 4); g.fill(); }
          if (k.ch === 'g') { g.strokeStyle = 'rgba(255,255,255,.6)'; g.setLineDash([3, 3]); g.lineWidth = 1; rr(g, k.x + 0.5, k.y + 0.5, BW - 1, BH - 1, 4); g.stroke(); g.setLineDash([]); }
          if (k.ch === 'x' && ((t * 3 + k.c) % 2) < 1) { g.fillStyle = 'rgba(253,224,71,.28)'; g.beginPath(); g.arc(k.x + 21.5, k.y + 3, 4, 0, 7); g.fill(); }
          if (k.ch === 'c') { g.globalAlpha = 0.35 + 0.3 * Math.sin(t * 6 + k.c); g.strokeStyle = '#fef08a'; g.lineWidth = 1.6; rr(g, k.x - 0.5, k.y - 0.5, BW + 1, BH + 1, 5); g.stroke(); }
          if (k.ch === 'r' && k.hp < k.mhp) { g.globalAlpha = 0.5 + 0.4 * Math.sin(t * 8); g.strokeStyle = '#86efac'; g.lineWidth = 1.5; rr(g, k.x, k.y, BW, BH, 4); g.stroke(); }
          g.globalAlpha = 1;
        }
      }
      function drawBoss(g, W, t) {
        const B = sim.boss; if (!B || B.dead) return;
        const x = B.x - B.w / 2, y = B.y - B.h / 2, p = W.pal;
        g.save(); g.fillStyle = 'rgba(0,0,0,.4)'; rr(g, x + 4, y + 10, B.w, B.h, 16); g.fill();
        const gr = g.createLinearGradient(0, y, 0, y + B.h); gr.addColorStop(0, shade(p[0], 0.25)); gr.addColorStop(0.5, shade(p[0], -0.25)); gr.addColorStop(1, shade(p[0], -0.65));
        rr(g, x, y, B.w, B.h, 16); g.fillStyle = gr; g.fill(); g.strokeStyle = shade(p[0], 0.5); g.lineWidth = 2; g.stroke();
        g.clip(); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x, y, B.w, B.h * 0.38);
        g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.5; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(x + i * B.w / 5, y); g.lineTo(x + i * B.w / 5 - 10, y + B.h); g.stroke(); }
        const cg = g.createRadialGradient(B.x, B.y - 4, 2, B.x, B.y - 4, 22); cg.addColorStop(0, '#fff'); cg.addColorStop(0.4, p[1]); cg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = cg; g.globalAlpha = 0.6 + 0.3 * Math.sin(t * 4); g.beginPath(); g.arc(B.x, B.y - 4, 22, 0, 7); g.fill(); g.globalAlpha = 1;
        if (B.flash > 0) { g.fillStyle = 'rgba(255,255,255,' + B.flash * 4 + ')'; g.fillRect(x, y, B.w, B.h); }
        g.restore();
        B.wk.forEach(w => { const wx = B.x + w.ox, wy = B.y + w.oy; if (w.open) { const pl = 0.6 + 0.4 * Math.sin(t * 10); g.fillStyle = 'rgba(253,224,71,' + (0.35 * pl) + ')'; g.beginPath(); g.arc(wx, wy, w.r + 6, 0, 7); g.fill(); const wg = g.createRadialGradient(wx, wy, 1, wx, wy, w.r); wg.addColorStop(0, '#fff'); wg.addColorStop(0.5, '#fde047'); wg.addColorStop(1, '#f97316'); g.fillStyle = wg; g.beginPath(); g.arc(wx, wy, w.r - 2, 0, 7); g.fill(); } else { g.fillStyle = '#1e293b'; g.beginPath(); g.arc(wx, wy, w.r - 3, 0, 7); g.fill(); g.strokeStyle = '#64748b'; g.lineWidth = 2; g.stroke(); } });
        const bw = 150, bx = FW - 10 - bw; g.fillStyle = 'rgba(0,0,0,.5)'; rr(g, bx, 53, bw, 8, 4); g.fill(); g.fillStyle = W.acc; rr(g, bx, 53, Math.max(2, bw * B.hp / B.max), 8, 4); g.fill();
        g.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 1; i < 3; i++) g.fillRect(bx + bw * i / 3 - 0.5, 53, 1, 8);
      }
      function drawPaddle(g, W, t) {
        const P = sim.pad, w = P.w, x = P.x - w / 2, y = PADY, sq = P.sq, hh = PADH * (1 - sq * 0.25);
        if (P.inv > 0 && Math.floor(t * 14) % 2) g.globalAlpha = 0.4;
        g.fillStyle = 'rgba(0,0,0,.4)'; rr(g, x + 2, y + 9, w, hh, 6); g.fill();
        const col = sim.fx.sticky > 0 ? PU.sticky : sim.fx.laser > 0 ? PU.laser : W.acc;
        g.save(); glow(g, P.x, y + PADH / 2, w * 0.6, col, 0.35);
        const gr = g.createLinearGradient(0, y, 0, y + hh); gr.addColorStop(0, shade(col, 0.7)); gr.addColorStop(0.45, col); gr.addColorStop(1, shade(col, -0.5));
        rr(g, x, y + (PADH - hh), w, hh, 6); g.fillStyle = gr; g.fill(); g.restore();
        g.fillStyle = 'rgba(255,255,255,.55)'; rr(g, x + 5, y + 2 + (PADH - hh), w - 10, 3, 1.5); g.fill();
        if (sim.fx.laser > 0) { g.fillStyle = '#fecaca'; g.fillRect(x + 3, y - 6, 6, 8); g.fillRect(x + w - 9, y - 6, 6, 8); }
        g.globalAlpha = 1;
        if (sim.fx.shield > 0) { const a = Math.min(1, sim.fx.shield / 3); g.fillStyle = 'rgba(45,212,191,' + (0.25 * a) + ')'; g.fillRect(0, SHY - 2, FW, 6); g.fillStyle = 'rgba(153,246,228,' + (0.9 * a) + ')'; g.fillRect(0, SHY, FW, 2); }
      }
      const glows = new Map(); // one pre-rendered glow per color
      function glow(g, x, y, r, col, a) {
        let sp = glows.get(col);
        if (!sp) { sp = document.createElement('canvas'); sp.width = sp.height = 64; const k = sp.getContext('2d'), gr = k.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); k.fillStyle = gr; k.fillRect(0, 0, 64, 64); glows.set(col, sp); }
        const op = g.globalCompositeOperation, al = g.globalAlpha; g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(sp, x - r, y - r, r * 2, r * 2); g.globalCompositeOperation = op; g.globalAlpha = al;
      }
      function drawBalls(g, W) {
        const fire = sim.fx.fire > 0, bc = fire ? '#fb923c' : '#e0f2fe';
        for (const b of sim.balls) {
          let tr = trails.get(b); if (!tr) { tr = []; trails.set(b, tr); }
          if (!b.stuck) { tr.push([b.x, b.y]); if (tr.length > 12) tr.shift(); } else tr.length = 0;
          for (let i = 0; i < tr.length; i++) { const f = i / tr.length; glow(g, tr[i][0], tr[i][1], BR * (0.4 + f), fire ? '#f97316' : W.acc, 0.5 * f); }
          glow(g, b.x, b.y, BR * 3.2, fire ? '#f97316' : W.acc, 0.7);
          const gr = g.createRadialGradient(b.x - 2, b.y - 2, 0.5, b.x, b.y, BR); gr.addColorStop(0, '#fff'); gr.addColorStop(0.5, bc); gr.addColorStop(1, fire ? '#c2410c' : shade(W.acc, -0.35));
          g.fillStyle = gr; g.beginPath(); g.arc(b.x, b.y, BR, 0, 7); g.fill();
        }
        for (const k of [...trails.keys()]) if (!sim.balls.includes(k)) trails.delete(k);
      }
      function drawCaps(g, t) {
        for (const q of sim.caps) { const col = PU[q.t]; g.save(); g.translate(q.x, q.y); glow(g, 0, 0, 24, col, 0.55); const gr = g.createLinearGradient(0, -8, 0, 8); gr.addColorStop(0, shade(col, 0.5)); gr.addColorStop(0.5, col); gr.addColorStop(1, shade(col, -0.45)); rr(g, -17, -8, 34, 16, 8); g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.2; g.stroke(); icon(g, q.t, 5.2); g.restore(); }
        for (const s of sim.shots) { g.fillStyle = '#fecaca'; g.fillRect(s.x - 1.2, s.y - 8, 2.4, 14); glow(g, s.x, s.y, 9, '#f87171', 0.8); }
        for (const b of sim.bullets) { glow(g, b.x, b.y, 14, '#fb7185', 0.9); g.fillStyle = '#fff'; g.beginPath(); g.arc(b.x, b.y, 3.4, 0, 7); g.fill(); g.strokeStyle = '#f43f5e'; g.lineWidth = 2; g.stroke(); }
      }
      function drawParts(g, dt) {
        for (const p of parts) { p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; }
        parts = parts.filter(p => p.life > 0);
        for (const p of parts) { const a = Math.min(1, p.life / 0.35); g.globalAlpha = a; g.fillStyle = p.col; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillRect(-p.s / 2, -p.s / 2, p.s, p.s); g.restore(); }
        g.globalAlpha = 1;
        for (const r of rings) { r.life -= dt; const f = 1 - r.life / r.max; g.strokeStyle = r.col; g.globalAlpha = Math.max(0, 1 - f); g.lineWidth = 3 * (1 - f) + 0.5; g.beginPath(); g.arc(r.x, r.y, r.r + f * 34, 0, 7); g.stroke(); }
        rings = rings.filter(r => r.life > 0); g.globalAlpha = 1;
        for (const q of texts) { q.life -= dt; q.y -= 22 * dt; g.globalAlpha = Math.min(1, q.life * 2); g.fillStyle = q.col; g.font = '800 13px Inter,system-ui,sans-serif'; g.textAlign = 'center'; g.fillText(q.s, q.x, q.y); }
        texts = texts.filter(q => q.life > 0); g.globalAlpha = 1;
      }
      function drawHud(g, W) {
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, FW, TOP - 3);
        for (let i = 0; i < Math.min(5, sim.lives); i++) { const x = 14 + i * 22, gr = g.createLinearGradient(0, 16, 0, 26); gr.addColorStop(0, shade(W.acc, 0.6)); gr.addColorStop(1, shade(W.acc, -0.4)); rr(g, x, 17, 18, 8, 4); g.fillStyle = gr; g.fill(); }
        g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '800 20px Inter,system-ui,sans-serif'; g.fillText(sim.score.toLocaleString(), FW / 2, 24);
        g.font = '700 10px Inter,system-ui,sans-serif'; g.fillStyle = 'rgba(255,255,255,.55)';
        g.fillText(sim.pong ? 'RALLY ' + sim.rally : (sim.lv.boss ? 'BOSS ' + (sim.lv.n) : 'LEVEL ' + sim.lv.n) + '  -  ' + (sim.lv.boss ? W.boss : W.name).toUpperCase(), FW / 2, 38);
        g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(FW - 24, 22, 15, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(FW - 29, 15, 3.6, 14); g.fillRect(FW - 22, 15, 3.6, 14);
        // power-up chips
        let cx = 10; const F = sim.fx, dur = { wide: 14, laser: 10, sticky: 14, slow: 9, fire: 8, shield: 25 };
        for (const k in dur) if (F[k] > 0) { const col = PU[k]; g.save(); g.translate(cx + 14, TOP + 14); g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 11.5, 0, 7); g.stroke(); g.strokeStyle = col; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, 11.5, -1.57, -1.57 + 6.283 * F[k] / dur[k]); g.stroke(); icon(g, k, 5); g.restore(); cx += 32; }
        if (sim.combo >= 3 && !sim.boss) { g.textAlign = 'right'; g.font = '800 14px Inter,system-ui,sans-serif'; g.fillStyle = '#ffd166'; g.fillText('COMBO x' + sim.combo, FW - 10, TOP + 22); }
        g.textAlign = 'left';
      }
      function render(dt, t) {
        ensureBg();
        c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(bgc, 0, 0);
        const W = worldOf(), shk = save.get('bp.shake', true), sx = shk && shake > 0.2 ? (Math.random() - 0.5) * shake : 0, sy = shk && shake > 0.2 ? (Math.random() - 0.5) * shake : 0;
        c.setTransform(sc * dpr, 0, 0, sc * dpr, (ox + sx * sc) * dpr, (oy + sy * sc) * dpr);
        c.save(); c.beginPath(); c.rect(-400, -100, FW + 800, FH + 200); c.clip();
        c.fillStyle = 'rgba(255,255,255,.5)'; for (const a of amb) { a.y -= a.v * dt; if (a.y < 0) { a.y = FH; a.x = Math.random() * FW; } c.globalAlpha = 0.12 + a.s * 0.1; c.fillRect(a.x, a.y, a.s, a.s); } c.globalAlpha = 1;
        c.restore();
        drawField(c, W, t); drawBricks(c, W, t); drawBoss(c, W, t); drawCaps(c, t); drawPaddle(c, W, t); drawBalls(c, W); drawParts(c, dt); drawHud(c, W);
        if (flash > 0.01) { c.globalAlpha = flash * 0.35; c.fillStyle = flashCol; c.fillRect(-400, -100, FW + 800, FH + 200); c.globalAlpha = 1; }
        if (!sim.launched && !sim.over && !paused) { c.textAlign = 'center'; c.fillStyle = 'rgba(255,255,255,' + (0.55 + 0.35 * Math.sin(t * 4)) + ')'; c.font = '700 14px Inter,system-ui,sans-serif'; c.fillText(isTouch ? 'Tap to launch' : 'Click or press Space to launch', FW / 2, PADY - 38); c.textAlign = 'left'; }
        if (introT > 0) {
          const a = Math.min(1, introT * 1.6, (1.8 - introT) * 3); c.globalAlpha = Math.max(0, a); c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = '800 34px Inter,system-ui,sans-serif';
          c.fillText(sim.pong ? 'Versus Wall' : (sim.lv.boss ? 'Boss: ' + W.boss : 'Level ' + sim.lv.n), FW / 2, 360 - (1.8 - introT) * 6); c.font = '600 15px Inter,system-ui,sans-serif'; c.fillStyle = W.acc;
          c.fillText(sim.pong ? 'Keep the rally alive' : W.name, FW / 2, 386); c.globalAlpha = 1; c.textAlign = 'left';
        }
      }

      // flow
      let isTouch = false;
      const rng0 = () => Math.random();
      function startRun(kind, n) {
        closeOv(); parts = []; rings = []; texts = []; trails.clear(); shake = 0; flash = 0; paused = false; bestFlag = false;
        sim = createSim(kind === 'wall' ? genPong((Math.random() * 1e6) | 0) : genLevel(n), { rng: rng0 });
        lvNum = kind === 'wall' ? 0 : n; screen = 'play'; bgWorld = -1; menu.style.display = 'none'; cv.style.display = 'block'; introT = 1.8;
        sim.setTarget(FW / 2); last = performance.now(); if (!raf) raf = requestAnimationFrame(frame);
      }
      function toMenu() { closeOv(); screen = 'menu'; sim = null; cv.style.display = 'none'; menu.style.display = ''; if (ls) ls.refresh(); setMode(mode); }
      function closeOv() { if (ov) { ov.remove(); ov = null; } }
      const starSvg = f => `<svg viewBox="0 0 24 24" class="${f ? 'f' : ''}"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2 6.3 20.3l1.2-6.4L2.8 9.5l6.4-.8z"/></svg>`;
      const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
      function card(html, btns) {
        closeOv(); ov = mk('div', 'bp-ov'); const cd = mk('div', 'bp-card'); cd.innerHTML = html; const row = mk('div', 'bp-btns' + (btns.length > 2 ? '' : ' two'));
        btns.forEach(b => { const e = mk('button', 'btn ' + (b.p ? 'primary ' : '') + 'lg block', b.t); e.onclick = () => { sfx('tap'); b.f(); }; row.appendChild(e); });
        cd.appendChild(row); ov.appendChild(cd); root.appendChild(ov);
        const st = cd.querySelectorAll('.bp-stars svg.f'); st.forEach((s, i) => { s.style.animationDelay = (0.25 + i * 0.22) + 's'; });
      }
      function finish() {
        const W = worldOf();
        if (sim.pong) {
          const sc0 = sim.score, prev = save.get('bp.wall', 0) | 0, nb = sc0 > prev;
          if (nb) { save.set('bp.wall', sc0); try { ctx.best && ctx.best.set(sc0); } catch (e) { } }
          const rp = Math.max(save.get('bp.wallRally', 0) | 0, sim.rally); save.set('bp.wallRally', Math.max(rp, sim.maxRally || 0));
          card(`<h3>Run over</h3><div class="sub">${nb ? 'New best score' : 'Nice rally'}</div><div class="bp-rows"><div><span>Score</span><b>${sc0.toLocaleString()}</b></div><div><span>Best</span><b>${Math.max(prev, sc0).toLocaleString()}</b></div><div><span>Longest combo</span><b>${sim.maxCombo}</b></div></div>`, [{ t: 'Play again', p: 1, f: () => startRun('wall', 0) }, { t: 'Back', f: () => { toMenu(); } }]);
          sfx(nb ? 'win' : 'lose'); return;
        }
        if (sim.over === 1) {
          const stars = sim.stars(), lv = sim.lv;
          if (ls) ls.complete(lvNum, stars);
          const fast = sim.t <= lv.par, cmb = sim.maxCombo >= lv.comboT;
          card(`<h3>${lv.boss ? 'Boss defeated' : 'Level cleared'}</h3><div class="sub">${lv.boss ? W.boss : 'Level ' + lvNum + ' - ' + W.name}</div><div class="bp-stars">${[1, 2, 3].map(i => starSvg(i <= stars)).join('')}</div>
<div class="bp-rows"><div class="ok"><span>Level cleared</span><b>Done</b></div><div class="${sim.lost <= (lv.boss ? 2 : 1) ? 'ok' : ''}"><span>Lose at most ${lv.boss ? 'two lives' : 'one life'}</span><b>${sim.lives} left</b></div><div class="${sim.lost <= (lv.boss ? 2 : 1) && (fast || cmb) ? 'ok' : ''}"><span>Fast or big combo</span><b>${mmss(sim.t)} / ${mmss(lv.par)}, x${sim.maxCombo}/${lv.comboT}</b></div><div><span>Score</span><b>${sim.score.toLocaleString()}</b></div></div>`,
            [lvNum < 120 ? { t: 'Next level', p: 1, f: () => startRun('campaign', lvNum + 1) } : { t: 'Level map', p: 1, f: toMenu }, { t: 'Replay', f: () => startRun('campaign', lvNum) }, ...(lvNum < 120 ? [{ t: 'Level map', f: toMenu }] : [])]);
        } else {
          card(`<h3>Out of lives</h3><div class="sub">${sim.lv.boss ? W.boss + ' wins this round' : 'Level ' + lvNum + ' - ' + (sim.left) + ' bricks left'}</div>`, [{ t: 'Try again', p: 1, f: () => startRun('campaign', lvNum) }, { t: 'Level map', f: toMenu }]);
        }
      }
      function pauseCard() {
        if (!sim || sim.over || paused) return; paused = true;
        card('<h3>Paused</h3><div class="sub">' + (sim.pong ? 'Versus Wall' : 'Level ' + lvNum) + '</div>', [{ t: 'Resume', p: 1, f: resume }, { t: sim.pong ? 'Quit run' : 'Restart', f: () => sim.pong ? finishQuit() : startRun('campaign', lvNum) }, ...(sim.pong ? [] : [{ t: 'Level map', f: toMenu }]),
          { t: save.get('bp.shake', true) ? 'Shake: on' : 'Shake: off', f: () => { save.set('bp.shake', !save.get('bp.shake', true)); paused = false; pauseCard(); } },
          { t: 'Finger speed: ' + save.get('bp.sens', 1.15) + 'x', f: () => { const s = [1, 1.15, 1.5, 2]; save.set('bp.sens', s[(s.indexOf(save.get('bp.sens', 1.15)) + 1) % s.length]); paused = false; pauseCard(); } }]);
      }
      function finishQuit() { sim.over = -1; paused = false; finish(); }
      function resume() { paused = false; closeOv(); last = performance.now(); }

      function frame(ts) {
        raf = 0;
        if (destroyed || screen !== 'play') return;
        raf = requestAnimationFrame(frame);
        const dt = Math.min(0.05, (ts - last) / 1000); last = ts;
        if (screen !== 'play' || !sim) return;
        if (!paused) {
          const mv = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0);
          if (mv) { sim.setTarget(clamp(sim.target + mv * 560 * dt, 0, FW)); }
          sim.step(dt);
          if (introT > 0) introT -= dt; wallFl = Math.max(0, wallFl - dt * 4); shake *= Math.pow(0.0008, dt); flash = Math.max(0, flash - dt * 2.5);
          if (sim.maxRally == null || sim.rally > sim.maxRally) sim.maxRally = sim.rally;
        }
        handleEvents();
        if (ov && (paused || (sim && sim.shown === 2))) return;
        render(paused ? 0 : dt, performance.now() / 1000);
        if (sim.over && !ov && !sim.shown) { sim.shown = 1; setTimeout(() => { if (!destroyed && screen === 'play' && sim && sim.shown === 1) { sim.shown = 2; finish(); } }, sim.over === 1 ? 500 : 650); }
      }

      // input
      let drag = null;
      const fx = e => { const r = cv.getBoundingClientRect(); return (e.clientX - r.left - ox) / sc; };
      const fy = e => { const r = cv.getBoundingClientRect(); return (e.clientY - r.top - oy) / sc; };
      cv.addEventListener('pointerdown', e => {
        if (screen !== 'play' || paused || !sim) return;
        isTouch = e.pointerType === 'touch';
        const x = fx(e), y = fy(e);
        if (x > FW - 44 && y < 44 && x < FW + 40) { pauseCard(); return; }
        try { cv.setPointerCapture(e.pointerId); } catch (er) { }
        drag = { id: e.pointerId, sx: x, px: sim.target, t: performance.now(), moved: 0, touch: isTouch };
        if (!isTouch) { sim.setTarget(x); if (sim.launch()) { } }
      });
      cv.addEventListener('pointermove', e => {
        if (screen !== 'play' || paused || !sim) return;
        const x = fx(e);
        if (e.pointerType === 'touch' || (drag && drag.touch)) { if (!drag || drag.id !== e.pointerId) return; drag.moved = Math.max(drag.moved, Math.abs(x - drag.sx)); sim.setTarget(clamp(drag.px + (x - drag.sx) * save.get('bp.sens', 1.15), 0, FW)); }
        else sim.setTarget(clamp(x, 0, FW));
      });
      const up = e => { if (drag && drag.id === e.pointerId) { if (drag.touch && drag.moved < 10 && performance.now() - drag.t < 350 && sim) sim.launch(); drag = null; } };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      const onKey = e => {
        const k = e.key; if (k.length === 1) { keys[k.toLowerCase()] = true; } else keys[k] = true;
        if (screen !== 'play' || !sim) return;
        if (k === ' ' || k === 'Enter' || k === 'ArrowUp') { if (!paused) sim.launch(); e.preventDefault(); }
        if (k === 'ArrowLeft' || k === 'ArrowRight') e.preventDefault();
        if (k === 'p' || k === 'P' || k === 'Escape') { paused ? resume() : pauseCard(); }
      };
      const onKeyUp = e => { const k = e.key; keys[k.length === 1 ? k.toLowerCase() : k] = false; };
      const onVis = () => { if (D.hidden && screen === 'play') pauseCard(); };
      window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKeyUp); D.addEventListener('visibilitychange', onVis);

      return {
        destroy() {
          destroyed = true; cancelAnimationFrame(raf); raf = 0;
          window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKeyUp); D.removeEventListener('visibilitychange', onVis);
          try { ls && ls.destroy(); } catch (e) { } try { how && how.close(); } catch (e) { }
          root.remove();
        }
      };
    }
  };
  if (A && A.register) A.register(game);
})();
