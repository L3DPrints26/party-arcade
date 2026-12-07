/* Blockfall: a modern falling-blocks puzzle. Guideline rules (7-bag, SRS with wall kicks, hold, ghost, lock delay, T-spins, back-to-back, combos, perfect clear).
   Modes: Marathon (30 levels), Sprint (40 lines), Ultra (2 minutes), Challenge (30 puzzle levels with stars). */
(function () {
  'use strict';
  const A = typeof Arcade !== 'undefined' ? Arcade : null;
  if (A && A.css) A.css(`
.g-blockfall{position:absolute;inset:0;overflow:hidden;overflow:clip;touch-action:none;user-select:none;-webkit-user-select:none;background:#070c1c;color:#eef1ff;font-family:Inter,"Segoe UI",system-ui,sans-serif}
.g-blockfall canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}
.g-blockfall .bf-menu{position:absolute;inset:0;display:flex;flex-direction:column}
.g-blockfall .bf-top{flex:none;display:flex;gap:6px;align-items:center;padding:10px 12px 0}
.g-blockfall .bf-top .seg{flex:1;min-width:0}.g-blockfall .bf-top .seg .btn{flex:1 1 0;min-width:0;min-height:44px;padding:0 2px;font-size:12.5px;white-space:nowrap}
.g-blockfall .bf-help{width:44px;padding:0;flex:none}
.g-blockfall .bf-chal{flex:none;margin-left:auto}.g-blockfall .bf-opts{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
.g-blockfall .bf-body{position:relative;flex:1;min-height:0}
.g-blockfall .bf-panel{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:20px;text-align:center;overflow:auto}
.g-blockfall .bf-panel h2{font-size:30px;font-weight:800;letter-spacing:-.03em;margin:0}
.g-blockfall .bf-panel p{max-width:330px;color:#9aa6cf;line-height:1.45;margin:0;font-size:15px}
.g-blockfall .bf-big{font-size:48px;font-weight:800;letter-spacing:-.04em;font-variant-numeric:tabular-nums;line-height:1}
.g-blockfall .bf-lbl{font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#69759f}
.g-blockfall .bf-step{display:flex;align-items:center;gap:12px}.g-blockfall .bf-step b{min-width:56px;font-size:22px;font-variant-numeric:tabular-nums}
.g-blockfall .bf-step .btn{width:48px;padding:0}
.g-blockfall .bf-ov{position:absolute;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(4,7,18,.78)}
.g-blockfall .bf-card{width:100%;max-width:360px;padding:22px 18px 18px;border-radius:26px;background:linear-gradient(180deg,#1b2766,#0f1736);border:1px solid rgba(160,180,255,.26);box-shadow:0 24px 70px rgba(0,0,0,.6);text-align:center;animation:bfPop .35s cubic-bezier(.22,.8,.24,1)}
.g-blockfall .bf-card h3{margin:0 0 4px;font-size:26px;font-weight:800;letter-spacing:-.03em}
.g-blockfall .bf-card .sub{color:#9aa6cf;font-size:14px;margin-bottom:12px}
.g-blockfall .bf-stars{display:flex;justify-content:center;gap:8px;margin:6px 0 12px}
.g-blockfall .bf-stars svg{width:46px;height:46px;fill:rgba(160,180,255,.2);transform:scale(.5);opacity:.4}
.g-blockfall .bf-stars svg.f{fill:#ffc857;filter:drop-shadow(0 0 10px rgba(255,200,87,.6));animation:bfStar .5s cubic-bezier(.3,1.6,.5,1) forwards}
.g-blockfall .bf-rows{display:grid;gap:6px;margin:0 0 14px;text-align:left;font-size:14px}
.g-blockfall .bf-rows div{display:flex;justify-content:space-between;gap:10px;padding:8px 12px;border-radius:12px;background:rgba(160,180,255,.08)}
.g-blockfall .bf-rows div.ok{background:rgba(61,220,151,.12);color:#b6f3d6}
.g-blockfall .bf-rows b{font-variant-numeric:tabular-nums}
.g-blockfall .bf-btns{display:grid;gap:8px}.g-blockfall .bf-btns.two{grid-template-columns:1fr 1fr}
@keyframes bfPop{from{opacity:0;transform:translateY(14px) scale(.96)}to{opacity:1;transform:none}}
@keyframes bfStar{to{transform:scale(1);opacity:1}}
`);

  // ---------- rules ----------
  const W = 10, HT = 40, VIS = 20, LOCK = 0.5, ARE = 0.3;
  const NAMES = 'IOTSZJL';
  const COL = { I: '#22d3ee', O: '#facc15', T: '#a855f7', S: '#22c55e', Z: '#ef4444', J: '#3b82f6', L: '#f97316', G: '#64748b' };
  const COLS = ['', COL.I, COL.O, COL.T, COL.S, COL.Z, COL.J, COL.L, COL.G];
  const CI = { I: 1, O: 2, T: 3, S: 4, Z: 5, J: 6, L: 7 };
  const BASE = { T: [[1, 0], [0, 1], [1, 1], [2, 1]], S: [[1, 0], [2, 0], [0, 1], [1, 1]], Z: [[0, 0], [1, 0], [1, 1], [2, 1]], J: [[0, 0], [0, 1], [1, 1], [2, 1]], L: [[2, 0], [0, 1], [1, 1], [2, 1]], I: [[0, 1], [1, 1], [2, 1], [3, 1]], O: [[1, 0], [2, 0], [1, 1], [2, 1]] };
  const BOX = { I: 4, O: 4, T: 3, S: 3, Z: 3, J: 3, L: 3 };
  const SHAPES = {};
  for (const t of NAMES) {
    SHAPES[t] = [BASE[t]];
    for (let r = 1; r < 4; r++) SHAPES[t].push(t === 'O' ? BASE.O : SHAPES[t][r - 1].map(([x, y]) => [BOX[t] - 1 - y, x]));
  }
  // SRS wall kicks, listed as in the guideline (x right, y UP); applied with y flipped.
  const KJ = { '01': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]], '10': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]], '12': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]], '21': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]], '23': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]], '32': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]], '30': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]], '03': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]] };
  const KI = { '01': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]], '10': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]], '12': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]], '21': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]], '23': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]], '32': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]], '30': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]], '03': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]] };
  const kicks = (t, from, to) => t === 'O' ? [[0, 0]] : (t === 'I' ? KI : KJ)['' + from + to];
  const gravity = lv => Math.pow(0.8 - (lv - 1) * 0.007, lv - 1);   // seconds per row (guideline curve)
  const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const LINE_PTS = [0, 100, 300, 500, 800], TS_PTS = [400, 800, 1200, 1600], MINI_PTS = [100, 200, 400], PC_PTS = [0, 800, 1200, 1800, 2000];

  function chDef(n) {
    const r = mulberry(n * 104729 + 7), kind = n % 10 === 0 ? 'boss' : n % 5 === 0 ? 'mix' : ['dig', 'limit', 'rise'][(n - 1) % 3];
    const d = { n, kind, level: 1 + Math.floor((n - 1) / 4), garb: [], goalLines: 0, dig: false, pieces: 0, rise: 0 };
    let g = 0;
    if (kind === 'dig') { g = Math.min(14, 3 + Math.floor(n * 0.4)); d.dig = true; d.text = 'Clear all ' + g + ' garbage lines'; d.par = { pcs: Math.ceil(g * 1.6) + 4, sec: 40 + g * 7 }; }
    else if (kind === 'limit') { g = Math.floor(n / 6); d.goalLines = 6 + Math.floor(n * 0.9); d.pieces = Math.ceil(d.goalLines * 2.5 * 1.35) + 2; d.text = 'Clear ' + d.goalLines + ' lines with only ' + d.pieces + ' pieces'; d.par = { pcs: Math.ceil(d.goalLines * 2.5 * 1.15), sec: 30 + d.goalLines * 4 }; }
    else if (kind === 'rise') { d.goalLines = 8 + Math.floor(n * 0.9); d.rise = Math.max(4, 11 - Math.floor(n / 4)); d.text = 'Clear ' + d.goalLines + ' lines. The floor rises every ' + d.rise + ' pieces'; d.par = { pcs: Math.ceil(d.goalLines * 3), sec: 40 + d.goalLines * 5 }; }
    else if (kind === 'mix') { g = Math.min(14, 6 + Math.floor(n / 5) * 2); d.dig = true; d.pieces = Math.ceil(g * 3.6) + 10; d.text = 'Clear all ' + g + ' garbage lines in ' + d.pieces + ' pieces'; d.par = { pcs: Math.ceil(g * 2.2) + 4, sec: 50 + g * 6 }; }
    else { g = Math.min(12, 6 + n / 10 * 2); d.dig = true; d.rise = 10; d.text = 'Clear all ' + g + ' garbage lines while the floor rises'; d.par = { pcs: Math.ceil(g * 2) + 8, sec: 80 + g * 6 }; }
    let hole = Math.floor(r() * W);
    for (let i = 0; i < g; i++) {
      if (r() < 0.7) hole = clampI(hole + (r() < 0.5 ? -1 : 1) * (1 + Math.floor(r() * 3)), 0, W - 1); else hole = Math.floor(r() * W);
      const row = Array(W).fill(8); row[hole] = 0; if (n > 14 && r() < 0.25) row[(hole + 3 + Math.floor(r() * 4)) % W] = 0;
      d.garb.push(row);
    }
    d.seed = n * 977 + 3;
    return d;
  }
  const clampI = (v, a, b) => v < a ? a : v > b ? b : v;

  function createGame(o) {
    o = o || {};
    const rng = o.rng || Math.random, mode = o.mode || 'marathon', ch = o.challenge ? chDef(o.challenge) : null;
    const G = {
      mode, ch, b: Array.from({ length: HT }, () => Array(W).fill(0)), bag: [], next: [], hold: null, holdUsed: false, cur: null,
      score: 0, lines: 0, level: ch ? ch.level : (o.level || 1), startLevel: o.level || 1, combo: -1, maxCombo: 0, b2b: false, pieces: 0, t: 0, over: 0, why: '',
      lockT: 0, lockN: 0, touched: false, lowY: 0, gAcc: 0, soft: false, lastRot: false, lastKick: 0, are: 0, ev: [], lastLock: null, tspins: 0, tetrises: 0, pcs: 0, rises: 0, sinceRise: 0, garbCleared: 0, time: 0
    };
    const ev = (k, d) => { if (G.ev.length < 60) G.ev.push(Object.assign({ k }, d || {})); };
    G.ev = [];
    if (ch) { ch.garb.forEach((row, i) => { G.b[HT - ch.garb.length + i] = row.slice(); }); }
    function fill() { while (G.next.length < 6) { if (!G.bag.length) { G.bag = NAMES.split(''); for (let i = 6; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = G.bag[i]; G.bag[i] = G.bag[j]; G.bag[j] = t; } } G.next.push(G.bag.pop()); } }
    function hit(t, r, x, y) {
      const sh = SHAPES[t][r];
      for (let i = 0; i < 4; i++) { const cx = x + sh[i][0], cy = y + sh[i][1]; if (cx < 0 || cx >= W || cy >= HT || cy < 0 || G.b[cy][cx]) return true; }
      return false;
    }
    G.collide = (p, dx, dy, r) => hit(p.t, r == null ? p.r : r, p.x + (dx || 0), p.y + (dy || 0));
    G.cells = p => SHAPES[p.t][p.r].map(c => [p.x + c[0], p.y + c[1]]);
    G.ghostY = () => { if (!G.cur) return 0; let d = 0; while (!G.collide(G.cur, 0, d + 1)) d++; return G.cur.y + d; };
    function spawn(t) {
      G.cur = { t, r: 0, x: 3, y: 18 }; G.lastRot = false; G.lockT = 0; G.lockN = 0; G.gAcc = 0; G.touched = false;
      if (G.collide(G.cur)) { G.over = -1; G.why = 'Blocked out'; ev('over'); return false; }
      if (!G.collide(G.cur, 0, 1)) G.cur.y++;
      G.lowY = G.cur.y; G.pieces++; return true;
    }
    function nextPiece() { fill(); const t = G.next.shift(); fill(); return spawn(t); }
    function grounded() { return G.cur && G.collide(G.cur, 0, 1); }
    function bumpLock() { if (G.touched || grounded()) { G.touched = true; if (G.lockN < 15) { G.lockN++; G.lockT = 0; } } else G.lockT = 0; }
    G.move = dx => {
      if (!G.cur || G.over) return false;
      if (G.collide(G.cur, dx, 0)) return false;
      G.cur.x += dx; G.lastRot = false; bumpLock(); ev('move'); return true;
    };
    G.rotate = d => {
      if (!G.cur || G.over) return false;
      const p = G.cur, to = (p.r + d + 4) & 3, tbl = kicks(p.t, p.r, to);
      for (let i = 0; i < tbl.length; i++) {
        const dx = tbl[i][0], dy = -tbl[i][1];
        if (!hit(p.t, to, p.x + dx, p.y + dy)) { p.r = to; p.x += dx; p.y += dy; G.lastRot = true; G.lastKick = i; if (p.y > G.lowY) { G.lowY = p.y; G.lockN = 0; G.touched = false; } bumpLock(); ev('rot', { kick: i }); return true; }
      }
      return false;
    };
    G.softStep = () => {
      if (!G.cur || G.over || G.collide(G.cur, 0, 1)) return false;
      G.cur.y++; G.score += 1; G.lastRot = false; if (G.cur.y > G.lowY) { G.lowY = G.cur.y; G.lockN = 0; G.touched = false; } return true;
    };
    G.hardDrop = () => {
      if (!G.cur || G.over) return 0;
      const y0 = G.cur.y; let d = 0; while (!G.collide(G.cur, 0, 1)) { G.cur.y++; d++; }
      if (d) { G.score += 2 * d; G.lastRot = false; }
      ev('drop', { from: y0, to: G.cur.y, t: G.cur.t, x: G.cur.x, r: G.cur.r });
      lock(); return d;
    };
    G.holdPiece = () => {
      if (!G.cur || G.over || G.holdUsed) return false;
      const t = G.cur.t; G.holdUsed = true;
      if (G.hold) { const h = G.hold; G.hold = t; const used = G.pieces; spawn(h); G.pieces = used; } else { G.hold = t; const used = G.pieces; nextPiece(); G.pieces = used; }
      G.holdUsed = true; ev('hold'); return true;
    };
    function corners(p) {
      const cs = [[p.x, p.y], [p.x + 2, p.y], [p.x, p.y + 2], [p.x + 2, p.y + 2]];
      return cs.map(([x, y]) => x < 0 || x >= W || y >= HT || y < 0 || G.b[y][x] !== 0);
    }
    G.tspinKind = p => {   // 'tspin' | 'mini' | null. Three-corner rule plus the guideline front-corner / kick exception.
      if (p.t !== 'T' || !G.lastRot) return null;
      const c = corners(p); if (c.filter(Boolean).length < 3) return null;
      const front = [[0, 1], [1, 3], [2, 3], [0, 2]][p.r];
      if (c[front[0]] && c[front[1]]) return 'tspin';
      return G.lastKick === 4 ? 'tspin' : 'mini';
    };
    function lock() {
      const p = G.cur; if (!p) return;
      const ts = G.tspinKind(p), cells = G.cells(p);
      for (const [x, y] of cells) G.b[y][x] = CI[p.t];
      const lockOut = cells.every(c => c[1] < VIS);
      const full = []; for (let y = 0; y < HT; y++) if (G.b[y].every(v => v)) full.push(y);
      const n = full.length, lv = G.level;
      let pts = 0, tag = '';
      if (n) {
        G.combo++; G.maxCombo = Math.max(G.maxCombo, G.combo);
        pts = ts === 'tspin' ? TS_PTS[n] : ts === 'mini' ? MINI_PTS[n] : LINE_PTS[n];
        pts *= lv;
        const hard = n === 4 || !!ts;
        if (hard && G.b2b) pts = Math.floor(pts * 1.5);
        const wasB2B = hard && G.b2b;
        G.b2b = hard;
        if (G.combo > 0) pts += 50 * G.combo * lv;
        if (n === 4) G.tetrises++;
        tag = ts ? (ts === 'mini' ? 'T-Spin Mini ' : 'T-Spin ') + ['', 'Single', 'Double', 'Triple'][n] : ['', 'Single', 'Double', 'Triple', 'Tetris'][n];
        G.lastLock = { n, ts, b2b: wasB2B, combo: G.combo, pc: false, pts, tag };
      } else {
        G.combo = -1;
        if (ts) { pts = (ts === 'tspin' ? TS_PTS[0] : MINI_PTS[0]) * lv; tag = ts === 'mini' ? 'T-Spin Mini' : 'T-Spin'; }
        G.lastLock = { n: 0, ts, b2b: false, combo: -1, pc: false, pts, tag };
      }
      if (ts) G.tspins++;
      const clearedRows = full.map(y => G.b[y].slice());
      for (let i = full.length - 1; i >= 0; i--) G.b.splice(full[i], 1);
      for (let i = 0; i < n; i++) G.b.unshift(Array(W).fill(0));
      if (n && G.b.every(r => r.every(v => !v))) {
        const bonus = (G.lastLock.b2b && n === 4 ? 3200 : PC_PTS[n]) * lv; pts += bonus; G.lastLock.pc = true; G.pcs++;
      }
      G.score += pts; G.lastLock.pts = pts;
      G.lines += n; G.garbCleared += clearedRows.filter(r => r.some(v => v === 8)).length;
      G.cur = null; G.holdUsed = false; G.lockT = 0;
      ev('lock', { cells, t: p.t });
      if (n || ts) ev('clear', Object.assign({ rows: full, colors: clearedRows }, G.lastLock));
      if (!ch && mode === 'marathon') { const nl = Math.min(30, G.startLevel + Math.floor(G.lines / 10)); if (nl > G.level) { G.level = nl; ev('level', { level: nl }); } }
      if (ch) { G.sinceRise++; if (ch.rise && G.sinceRise >= ch.rise) { G.sinceRise = 0; G.addGarbage(1); } }
      // end conditions
      if (lockOut && !G.over) { G.over = -1; G.why = 'Locked out'; ev('over'); }
      if (!G.over) checkGoal();
      if (!G.over) { if (n) G.are = ARE; else if (!nextPiece()) return; }
    }
    function checkGoal() {
      if (mode === 'sprint' && G.lines >= 40) win();
      else if (mode === 'marathon' && !o.endless && !ch && G.lines >= (31 - G.startLevel) * 10) win();
      else if (ch) {
        const hasG = G.b.some(r => r.some(v => v === 8));
        const okDig = !ch.dig || !hasG, okLines = !ch.goalLines || G.lines >= ch.goalLines;
        if (okDig && okLines) win();
        else if (ch.pieces && G.pieces >= ch.pieces && !G.cur) { G.over = -1; G.why = 'Out of pieces'; ev('over'); }
      }
    }
    function win() { G.over = 1; G.time = G.t; ev('win'); }
    G.addGarbage = n => {
      for (let i = 0; i < n; i++) {
        if (G.b[0].some(v => v)) { G.over = -1; G.why = 'Floor rose too high'; ev('over'); return; }
        const row = Array(W).fill(8), hole = Math.floor(rng() * W); row[hole] = 0;
        G.b.shift(); G.b.push(row);
        if (G.cur) { while (G.collide(G.cur) && G.cur.y > -2) G.cur.y--; if (G.collide(G.cur)) { G.over = -1; ev('over'); return; } }
      }
      ev('rise');
    };
    G.tick = dt => {
      if (G.over) return;
      G.t += dt;
      if (mode === 'ultra' && G.t >= 120) { G.t = 120; G.time = 120; G.over = 1; ev('win'); return; }
      if (!G.cur) { if (G.are > 0) { G.are -= dt; if (G.are <= 0) { G.are = 0; nextPiece(); } } return; }
      const sec = Math.max(1e-6, gravity(G.level)), cps = (1 / sec) * (G.soft ? 20 : 1);
      G.gAcc += dt * Math.min(cps, 2000);
      while (G.gAcc >= 1 && G.cur && !G.collide(G.cur, 0, 1)) { G.cur.y++; G.gAcc -= 1; G.lastRot = false; if (G.soft) G.score++; if (G.cur.y > G.lowY) { G.lowY = G.cur.y; G.lockN = 0; G.touched = false; } }
      if (G.cur && G.collide(G.cur, 0, 1)) { G.gAcc = Math.min(G.gAcc, 0.99); G.touched = true; G.lockT += dt; if (G.lockT >= LOCK || G.lockN >= 15) lock(); } else G.lockT = 0;
    };
    G.start = () => { fill(); nextPiece(); return G; };
    G.remaining = () => ch && ch.pieces ? Math.max(0, ch.pieces - G.pieces + (G.cur ? 1 : 0)) : null;
    G.stars = () => { if (G.over !== 1) return 0; if (!ch) return 0; const s2 = G.pieces <= ch.par.pcs; return 1 + (s2 ? 1 : 0) + (s2 && G.t <= ch.par.sec ? 1 : 0); };
    return G;
  }

  // ---------- bot (tests, and a reference player) ----------
  function evalBoard(b, landH, eroded) {
    let top = HT; for (let y = 0; y < HT && top === HT; y++) if (b[y].some(v => v)) top = y;
    let rowT = 0, colT = 0, holes = 0, wells = 0;
    for (let y = top; y < HT; y++) { let prev = 1; for (let x = 0; x < W; x++) { const f = b[y][x] ? 1 : 0; if (f !== prev) rowT++; prev = f; } if (!prev) rowT++; }
    for (let x = 0; x < W; x++) {
      let prev = 0, seen = false;
      for (let y = top; y < HT; y++) { const f = b[y][x] ? 1 : 0; if (f !== prev) colT++; prev = f; if (f) seen = true; else if (seen) holes++; }
      if (!prev) colT++;
    }
    for (let x = 0; x < W; x++) { let run = 0; for (let y = top; y < HT; y++) { const f = b[y][x]; const l = x === 0 || b[y][x - 1], r = x === W - 1 || b[y][x + 1]; if (!f && l && r) { run++; wells += run; } else run = 0; } }
    return -4.5 * landH + 3.4 * eroded - 3.2 * rowT - 9.3 * colT - 7.9 * holes - 3.4 * wells;
  }
  function botPlace(G) {
    const p = G.cur; let best = null;
    for (let r = 0; r < (p.t === 'O' ? 1 : 4); r++) for (let x = -2; x < W; x++) {
      if (G.collide(p, x - p.x, 0, r)) continue;
      let y = p.y; while (!G.collide(p, x - p.x, y + 1 - p.y, r)) y++;
      const sh = SHAPES[p.t][r], bd = G.b.map(row => row.slice());
      sh.forEach(c => { bd[y + c[1]][x + c[0]] = 1; });
      let er = 0, cl = 0; const keep = [];
      for (let yy = 0; yy < HT; yy++) { if (bd[yy].every(v => v)) { cl++; sh.forEach(c => { if (y + c[1] === yy) er++; }); } else keep.push(bd[yy]); }
      while (keep.length < HT) keep.unshift(Array(W).fill(0));
      let sc = evalBoard(keep, HT - (y + 1.5), cl * er);
      if (G.ch && G.ch.dig) sc -= 7 * keep.filter(row => row.some(v => v === 8)).length;
      if (!best || sc > best.sc) best = { r, x, sc };
    }
    return best;
  }
  function botPiece(G) {
    if (!G.cur) { G.tick(ARE + 0.01); return; }
    const b = botPlace(G);
    if (b) { for (let i = 0; i < b.r; i++) if (!G.rotate(1)) break; let guard = 0; while (G.cur.x !== b.x && guard++ < 14) { if (!G.move(G.cur.x < b.x ? 1 : -1)) break; } }
    G.hardDrop(); if (!G.cur && !G.over) G.tick(ARE + 0.01);
  }

  // ---------- rendering ----------
  const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  const mix = (h, a) => { const c = hex(h), t = a < 0 ? 0 : 255, p = Math.abs(a); return 'rgb(' + c.map(v => Math.round(v + (t - v) * p)).join(',') + ')'; };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };
  function paintBlock(g, x, y, s, color, a) {
    const r = Math.max(2, s * 0.17);
    g.save(); if (a != null) g.globalAlpha = a;
    const gr = g.createLinearGradient(x, y, x + s * 0.3, y + s); gr.addColorStop(0, mix(color, 0.45)); gr.addColorStop(0.5, color); gr.addColorStop(1, mix(color, -0.45));
    rr(g, x + 0.5, y + 0.5, s - 1, s - 1, r); g.fillStyle = gr; g.fill();
    g.save(); rr(g, x + 0.5, y + 0.5, s - 1, s - 1, r); g.clip();
    g.fillStyle = 'rgba(255,255,255,.34)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s, y); g.lineTo(x + s - s * 0.2, y + s * 0.2); g.lineTo(x + s * 0.2, y + s * 0.2); g.lineTo(x + s * 0.2, y + s - s * 0.2); g.lineTo(x, y + s); g.closePath(); g.fill();
    g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.moveTo(x + s, y + s); g.lineTo(x, y + s); g.lineTo(x + s * 0.2, y + s - s * 0.2); g.lineTo(x + s - s * 0.2, y + s - s * 0.2); g.lineTo(x + s - s * 0.2, y + s * 0.2); g.lineTo(x + s, y); g.closePath(); g.fill();
    const sh = g.createLinearGradient(x, y, x, y + s * 0.5); sh.addColorStop(0, 'rgba(255,255,255,.28)'); sh.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sh; g.fillRect(x, y, s, s * 0.5);
    g.restore();
    rr(g, x + 0.5, y + 0.5, s - 1, s - 1, r); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1; g.stroke();
    g.restore();
  }

  const game = {
    id: 'blockfall',
    title: 'Blockfall',
    tagline: 'Stack, spin, clear. Endless.',
    how: 'Drag to move a falling piece, tap to rotate, flick down to drop it. Fill rows to clear them. Classic is endless with a start speed you choose; Sprint, Ultra and 30 Challenges are extra.',
    colors: ['#38bdf8', '#0b1c52'],
    kind: 'solo',
    cat: 'arcade',
    players: { min: 1, max: 1 },
    modes: [],
    core: { createGame, chDef, SHAPES, KJ, KI, kicks, gravity, botPiece, botPlace, W, HT, VIS, NAMES, BASE, BOX, LINE_PTS, TS_PTS },

    cover() {
      const P = { c: ['#a5f3fc', '#22d3ee', '#0e7490'], y: ['#fef08a', '#facc15', '#a16207'], p: ['#e9d5ff', '#a855f7', '#6b21a8'], g: ['#bbf7d0', '#22c55e', '#166534'], r: ['#fecaca', '#ef4444', '#991b1b'], b: ['#bfdbfe', '#3b82f6', '#1e3a8a'], o: ['#fed7aa', '#f97316', '#9a3412'] };
      const defs = Object.keys(P).map(k => `<linearGradient id="bf${k}" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="${P[k][0]}"/><stop offset=".5" stop-color="${P[k][1]}"/><stop offset="1" stop-color="${P[k][2]}"/></linearGradient>`).join('');
      const S = 36, X0 = 76, Y0 = 52;
      const cellAt = (c, r) => [X0 + c * S, Y0 + r * S];
      const blk = (c, r, k, sh) => { const [x, y] = cellAt(c, r); return (sh ? `<rect x="${x + 3}" y="${y + 9}" width="${S - 6}" height="${S - 6}" rx="8" fill="#000" opacity=".4" filter="url(#bfs)"/>` : '') + `<rect x="${x + 1}" y="${y + 1}" width="${S - 2}" height="${S - 2}" rx="7" fill="url(#bf${k})" stroke="#000" stroke-opacity=".4"/><path d="M${x + 4} ${y + 4}H${x + S - 5}L${x + S - 10} ${y + 10}H${x + 10}V${y + S - 5}L${x + 4} ${y + S - 4}Z" fill="#fff" opacity=".3"/><rect x="${x + 6}" y="${y + 3}" width="${S - 14}" height="6" rx="3" fill="#fff" opacity=".3"/>`; };
      const ghost = (c, r, k) => { const [x, y] = cellAt(c, r); return `<rect x="${x + 3}" y="${y + 3}" width="${S - 6}" height="${S - 6}" rx="7" fill="${P[k][1]}" fill-opacity=".14" stroke="${P[k][1]}" stroke-opacity=".8" stroke-width="2.5"/>`; };
      const Lp = [[2, 0], [0, 1], [1, 1], [2, 1]], Tp = [[1, 0], [0, 1], [1, 1], [2, 1]];
      let stack = '';
      const rowsA = [[9, 'r o o b g g p p . y'], [10, 'r r o b b g g p c c']];
      rowsA.forEach(([r, str]) => str.split(' ').forEach((k, c) => { if (k !== '.') stack += blk(c, r, k, r === 9); }));
      const grid = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `<path d="M${X0 + i * S} ${Y0}V${Y0 + 11 * S}"/>`).join('') + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => `<path d="M${X0} ${Y0 + i * S}H${X0 + 10 * S}"/>`).join('');
      return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><defs>${defs}
<linearGradient id="bfa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16256b"/><stop offset="1" stop-color="#060a2a"/></linearGradient>
<radialGradient id="bfl" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="#38bdf8" stop-opacity=".4"/><stop offset="1" stop-color="#38bdf8" stop-opacity="0"/></radialGradient>
<linearGradient id="bfk" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e0f2fe" stop-opacity="0"/><stop offset=".5" stop-color="#e0f2fe" stop-opacity=".9"/><stop offset="1" stop-color="#e0f2fe" stop-opacity="0"/></linearGradient>
<linearGradient id="bft" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f97316" stop-opacity="0"/><stop offset="1" stop-color="#fdba74" stop-opacity=".55"/></linearGradient>
<filter id="bfs" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur stdDeviation="5"/></filter><filter id="bfg" x="-50%" y="-50%" width="200%" height="400%"><feGaussianBlur stdDeviation="9"/></filter></defs>
<rect width="512" height="512" fill="url(#bfa)"/><rect width="512" height="512" fill="url(#bfl)"/>
<rect x="${X0 - 14}" y="${Y0 - 14}" width="${10 * S + 28}" height="${11 * S + 28}" rx="24" fill="#0a1245" fill-opacity=".8" stroke="#6b86ff" stroke-opacity=".45" stroke-width="3"/>
<g stroke="#8aa0ff" stroke-opacity=".13">${grid}</g>
<rect x="${X0 + 6 * S}" y="${Y0 + 1 * S}" width="${3 * S}" height="${6 * S}" fill="url(#bft)"/>
${Lp.map(([c, r]) => ghost(5 + c, 7 + r, 'o')).join('')}
<g transform="rotate(-9 140 150)" opacity=".5">${Tp.map(([c, r]) => blk(0 + c, 1 + r, 'p', true)).join('')}</g>
${Lp.map(([c, r]) => blk(5 + c, 1 + r, 'o', true)).join('')}
<rect x="${X0}" y="${Y0 + 9 * S + 2}" width="${10 * S}" height="${S - 4}" fill="#38bdf8" opacity=".45" filter="url(#bfg)"/>
${stack}
<rect x="${X0 + 40}" y="${Y0 + 9 * S + 12}" width="${10 * S - 80}" height="12" rx="6" fill="url(#bfk)"/>
</svg>`;
    },

    mount(el, ctx) {
      const D = document, save = ctx.save || { get: (k, d) => d, set() { } };
      const root = D.createElement('div'); root.className = 'g-blockfall'; el.appendChild(root);
      const cv = D.createElement('canvas'), c = cv.getContext('2d'); cv.style.display = 'none'; root.appendChild(cv);
      const mk = (tag, cls, txt) => { const e = D.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
      const MODES = [['marathon', 'Classic'], ['sprint', 'Sprint'], ['ultra', 'Ultra']];
      let VW = 360, VH = 640, dpr = 1, land = false, cell = 24, bx = 0, by = 0, sh = 0, pc = 14, btnY = 0, btnH = 0;
      let G = null, screen = 'menu', mode = 'marathon', paused = false, raf = 0, last = 0, destroyed = false, ls = null, how = null, ov = null, shown = 0, curCh = 0;
      let ghostOn = save.get('bf.ghost', true) !== false, parts = [], pops = [], shake = 0, flashA = 0, lockFx = [], trails = [], rowOff = new Array(HT).fill(0), clearFx = [], lvFlash = 0, showBtns = save.get('bf.btns', true) !== false, startLv = save.get('bf.startLv', 1) | 0 || 1;
      const sfxAt = {}, sfx = (n, gap) => { const t = performance.now(); if (t - (sfxAt[n] || 0) < (gap || 30)) return; sfxAt[n] = t; try { ctx.sfx && ctx.sfx(n); } catch (e) { } };
      const blk = {};
      const sprite = (color, s) => { const k = color + s; if (blk[k]) return blk[k]; const cs = D.createElement('canvas'); cs.width = cs.height = Math.ceil(s * dpr); const g = cs.getContext('2d'); g.scale(dpr, dpr); paintBlock(g, 0, 0, s, color); return (blk[k] = cs); };
      const drawBlock = (g, x, y, s, color, a, dw, dh) => { const n = Math.max(4, Math.round(s)), sp = sprite(color, n); if (a != null) g.globalAlpha = a; g.drawImage(sp, x, y, dw == null ? n : dw, dh == null ? n : dh); if (a != null) g.globalAlpha = 1; };

      // menu
      const menu = mk('div', 'bf-menu'), top = mk('div', 'bf-top'), seg = mk('div', 'seg'), bHelp = mk('button', 'btn sm bf-help', '?'), body = mk('div', 'bf-body');
      bHelp.setAttribute('aria-label', 'How to play');
      const mBtn = {}; MODES.forEach(([id, nm]) => { const b = mk('button', 'btn sm', nm); b.onclick = () => { sfx('tap'); setMode(id); }; mBtn[id] = b; seg.appendChild(b); });
      const bChal = mk('button', 'btn sm bf-chal', 'Challenges'); bChal.onclick = () => { sfx('tap'); setMode(mode === 'challenge' ? 'marathon' : 'challenge'); };
      top.append(seg, bChal, bHelp); menu.append(top, body); root.appendChild(menu);
      const panel = mk('div', 'bf-panel'), lsHost = mk('div'); lsHost.style.cssText = 'position:absolute;inset:0';
      body.append(panel, lsHost);
      const DESC = { marathon: ['Classic', 'Endless play. Pick a starting speed; it gets faster every 10 lines until the stack reaches the top.'], sprint: ['Sprint', 'Clear 40 lines as fast as you can. Your best time is saved.'], ultra: ['Ultra', 'Two minutes on the clock. Score as many points as you can.'] };
      function bestText(m) {
        if (m === 'sprint') { const t = save.get('bf.sprint', 0); return t ? fmt(t) : '--'; }
        const v = save.get('bf.' + m, 0); return v ? (v | 0).toLocaleString() : '--';
      }
      function setMode(m) {
        mode = m; bChal.textContent = m === 'challenge' ? 'Back' : 'Challenges'; seg.style.display = m === 'challenge' ? 'none' : '';
        MODES.forEach(([id]) => mBtn[id].classList.toggle('sel', id === m));
        lsHost.style.display = m === 'challenge' ? '' : 'none'; panel.style.display = m === 'challenge' ? 'none' : '';
        if (m === 'challenge') return;
        panel.textContent = '';
        panel.append(mk('h2', '', DESC[m][0]), mk('p', '', DESC[m][1]), mk('div', 'bf-lbl', m === 'sprint' ? 'Best time' : 'Best score'), mk('div', 'bf-big', bestText(m)));
        if (m === 'marathon') {
          const st = mk('div', 'bf-step'), lab = mk('b', '', '' + startLv), mi = mk('button', 'btn', '-'), pl = mk('button', 'btn', '+');
          mi.onclick = () => { startLv = Math.max(1, startLv - 1); save.set('bf.startLv', startLv); lab.textContent = '' + startLv; sfx('tap'); }; pl.onclick = () => { startLv = Math.min(20, startLv + 1); save.set('bf.startLv', startLv); lab.textContent = '' + startLv; sfx('tap'); };
          mi.setAttribute('aria-label', 'Lower start level'); pl.setAttribute('aria-label', 'Raise start level');
          st.append(mk('span', 'bf-lbl', 'Start speed'), mi, lab, pl); panel.append(st);
        }
        const go = mk('button', 'btn primary lg', 'Play ' + DESC[m][0]); go.onclick = () => { sfx('tap'); startRun(m); }; panel.append(go);
        const opts = mk('div', 'bf-opts'), tg = (label, get, set) => { const b = mk('button', 'btn sm ghost', label + (get() ? ': on' : ': off')); b.onclick = () => { set(!get()); b.textContent = label + (get() ? ': on' : ': off'); sfx('tap'); }; opts.append(b); };
        tg('Ghost piece', () => ghostOn, v => { ghostOn = v; save.set('bf.ghost', v); }); tg('Touch buttons', () => showBtns, v => { showBtns = v; save.set('bf.btns', v); }); panel.append(opts);
      }
      if (A && A.ui && A.ui.levelSelect) ls = A.ui.levelSelect(lsHost, { count: 30, save, cols: 5, title: 'Challenges', onPick: l => startRun('challenge', l) });
      const howSteps = ['Drag sideways to move the piece. It follows your finger.', 'Tap to rotate. Use the buttons for rotate left, hold and drop.', 'Flick down to drop instantly. Drag down slowly for a soft drop. Flick up to hold a piece.', 'Fill whole rows to clear them. Four at once is a Tetris. Spin a T into a tight gap for a T-Spin.', 'Keyboard: arrows move, Up or X rotate, Z rotate left, Space drop, C hold, P pause.'];
      const mkHow = () => { try { how = A && A.ui && A.ui.howTo ? A.ui.howTo(root, { title: 'How to play', steps: howSteps, key: 'blockfall' }) : null; } catch (e) { how = null; } };
      bHelp.onclick = () => { if (how) how.show(); };
      setMode(mode); mkHow();
      const bgCv = D.createElement('canvas');

      const fmt = s => { const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(2); };
      function fit() {
        const sz = ctx.size && ctx.size.w ? ctx.size : { w: el.clientWidth, h: el.clientHeight };
        VW = Math.max(200, sz.w | 0); VH = Math.max(240, sz.h | 0); dpr = Math.min(2, window.devicePixelRatio || 1);
        cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
        land = VW > VH * 1.15; for (const k in blk) delete blk[k];
        if (land) { pc = Math.max(10, Math.min(24, Math.floor((VH - 40) / 18))); cell = Math.max(12, Math.floor((VH - 16) / 20)); btnH = 0; sh = 0; bx = Math.round((VW - 10 * cell) / 2); by = Math.round((VH - 20 * cell) / 2); }
        else {
          pc = Math.max(10, Math.min(18, Math.floor((VW - 110) / 16))); sh = Math.round(pc * 4 + 14);
          btnH = showBtns ? Math.max(44, Math.min(60, Math.round(VH * 0.075))) : 0;
          cell = Math.max(12, Math.floor(Math.min((VW - 16) / 10, (VH - sh - btnH - 14) / 20)));
          bx = Math.round((VW - 10 * cell) / 2); by = sh + 6 + Math.max(0, Math.floor((VH - sh - btnH - 14 - 20 * cell) / 2));
          btnY = VH - btnH - 6;
        }
      }
      fit(); if (ctx.onResize) ctx.onResize(fit);

      // flow
      function startRun(m, n) {
        closeOv(); parts = []; pops = []; shake = 0; flashA = 0; lockFx = []; trails = []; clearFx = []; rowOff.fill(0); paused = false; shown = 0;
        mode = m; curCh = n || 0;
        G = createGame({ mode: m, level: m === 'marathon' ? startLv : 1, challenge: m === 'challenge' ? n : 0, rng: Math.random, endless: true }).start();
        screen = 'play'; menu.style.display = 'none'; cv.style.display = 'block'; fit();
        introT = 3.5; last = performance.now(); if (!raf) raf = requestAnimationFrame(frame);
        if (G.ch) pops.push({ s: G.ch.text, t: 2.6, big: 0, y: 0.3 });
      }
      let introT = 0;
      function toMenu() { closeOv(); screen = 'menu'; G = null; cv.style.display = 'none'; menu.style.display = ''; if (ls) ls.refresh(); setMode(mode); }
      function closeOv() { if (ov) { ov.remove(); ov = null; } }
      const starSvg = f => `<svg viewBox="0 0 24 24" class="${f ? 'f' : ''}"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2 6.3 20.3l1.2-6.4L2.8 9.5l6.4-.8z"/></svg>`;
      function card(html, btns) {
        closeOv(); ov = mk('div', 'bf-ov'); const cd = mk('div', 'bf-card'); cd.innerHTML = html;
        const row = mk('div', 'bf-btns' + (btns.length > 2 ? '' : ' two'));
        btns.forEach(b => { const e = mk('button', 'btn ' + (b.p ? 'primary ' : '') + 'lg block', b.t); e.onclick = () => { sfx('tap'); b.f(); }; row.appendChild(e); });
        cd.appendChild(row); ov.appendChild(cd); root.appendChild(ov);
        cd.querySelectorAll('.bf-stars svg.f').forEach((s, i) => { s.style.animationDelay = (0.25 + i * 0.22) + 's'; });
      }
      function finish() {
        const g = G, row = (a, b, ok) => `<div${ok ? ' class="ok"' : ''}><span>${a}</span><b>${b}</b></div>`;
        const stats = row('Score', g.score.toLocaleString()) + row('Lines', g.lines) + row('Time', fmt(g.t)) + row('Level', g.level) + (g.tspins ? row('T-Spins', g.tspins) : '') + (g.tetrises ? row('Tetrises', g.tetrises) : '') + (g.maxCombo > 0 ? row('Best combo', g.maxCombo) : '');
        let sub = '', nb = false;
        if (g.mode === 'marathon' || g.mode === 'ultra') { const prev = save.get('bf.' + g.mode, 0) | 0; if (g.score > prev) { save.set('bf.' + g.mode, g.score); nb = true; if (g.mode === 'marathon') try { ctx.best && ctx.best.set(g.score); } catch (e) { } } }
        if (g.mode === 'sprint' && g.over === 1) { const prev = save.get('bf.sprint', 0); if (!prev || g.time < prev) { save.set('bf.sprint', +g.time.toFixed(2)); nb = true; } }
        if (g.mode === 'challenge') {
          if (g.over === 1) {
            const st = g.stars(); if (ls) ls.complete(curCh, st); const ch = g.ch;
            card(`<h3>Challenge ${curCh} cleared</h3><div class="sub">${ch.text}</div><div class="bf-stars">${[1, 2, 3].map(i => starSvg(i <= st)).join('')}</div><div class="bf-rows">${row('Pieces used', g.pieces + ' / par ' + ch.par.pcs, g.pieces <= ch.par.pcs)}${row('Time', fmt(g.t) + ' / par ' + fmt(ch.par.sec), g.pieces <= ch.par.pcs && g.t <= ch.par.sec)}${row('Score', g.score.toLocaleString())}</div>`,
              [curCh < 30 ? { t: 'Next challenge', p: 1, f: () => startRun('challenge', curCh + 1) } : { t: 'Challenge map', p: 1, f: toMenu }, { t: 'Replay', f: () => startRun('challenge', curCh) }, ...(curCh < 30 ? [{ t: 'Challenge map', f: toMenu }] : [])]);
          } else card(`<h3>Challenge failed</h3><div class="sub">${g.why}</div><div class="bf-rows">${row('Lines', g.lines)}${row('Pieces', g.pieces)}</div>`, [{ t: 'Try again', p: 1, f: () => startRun('challenge', curCh) }, { t: 'Challenge map', f: toMenu }]);
          return;
        }
        const head = g.mode === 'sprint' ? (g.over === 1 ? 'Sprint complete' : 'Game over') : g.mode === 'ultra' ? 'Time' : g.over === 1 ? 'Marathon complete' : 'Game over';
        card(`<h3>${head}</h3><div class="sub">${nb ? 'New best' : g.why || DESC[g.mode][0]}</div><div class="bf-rows">${stats}</div>`, [{ t: 'Play again', p: 1, f: () => startRun(g.mode) }, { t: 'Menu', f: toMenu }]);
        sfx(g.over === 1 || nb ? 'win' : 'lose');
      }
      function pauseCard() {
        if (!G || G.over || paused) return; paused = true;
        card('<h3>Paused</h3><div class="sub">' + (G.mode === 'challenge' ? 'Challenge ' + curCh : DESC[G.mode][0]) + '</div>', [{ t: 'Resume', p: 1, f: resume }, { t: 'Restart', f: () => startRun(G.mode, curCh) }, { t: showBtns ? 'Buttons: on' : 'Buttons: off', f: () => { showBtns = !showBtns; save.set('bf.btns', showBtns); fit(); pauseCard2(); } }, { t: 'Quit', f: toMenu }]);
      }
      const pauseCard2 = () => { paused = false; pauseCard(); };
      function resume() { paused = false; closeOv(); last = performance.now(); }

      // game events to effects
      const SCORE_TXT = ['', 'Single', 'Double', 'Triple', 'Tetris'];
      function handleEvents() {
        for (const e of G.ev) {
          if (e.k === 'move') sfx('tick', 40);
          else if (e.k === 'rot') sfx('flip', 40);
          else if (e.k === 'hold') sfx('deal');
          else if (e.k === 'drop') {
            if (e.to > e.from) { shake = Math.max(shake, 3); sfx('whoosh', 60); trails.push({ t: 0.18, from: e.from, to: e.to, ty: e.t, x: e.x, r: e.r }); }
          } else if (e.k === 'lock') {
            sfx('place'); lockFx.push({ t: 0.2, cells: e.cells });
          } else if (e.k === 'clear') {
            const big = e.n === 4 || e.ts, rows = e.rows;
            if (e.n) {
              sfx(e.n === 4 ? 'win' : 'pop'); if (big) sfx('good');
              clearFx.push({ rows, colors: e.colors, t: 0.36, big: e.n === 4 });
              shake = Math.max(shake, 3 + e.n * 2.5);
              rows.forEach(y => { for (let x = 0; x < W; x++) burstCell(x, y, COLS[e.colors[rows.indexOf(y)][x]] || '#fff', e.n === 4 ? 3 : 1.6); });
              const sorted = rows.slice().sort((a, b) => a - b), map = new Array(HT).fill(0);
              for (let yo = 0; yo < HT; yo++) { if (sorted.includes(yo)) continue; const cnt = sorted.filter(r => r > yo).length; if (cnt) map[yo + cnt] = cnt; }
              rowOff = map;
            }
            let txt = e.tag; if (e.b2b) txt = 'Back-to-back ' + txt;
            if (txt) pops.push({ s: txt, t: 1.3, big: e.n === 4 || e.ts ? 1 : 0, y: 0 });
            if (e.combo > 0) pops.push({ s: 'Combo x' + e.combo, t: 1.0, big: 0, y: 1 }), sfx('good');
            if (e.pc) { pops.push({ s: 'Perfect Clear', t: 1.8, big: 1, y: 2 }); flashA = 1; shake = 10; sfx('win'); }
            if (e.ts) sfx('good');
          } else if (e.k === 'level') { sfx('win'); lvFlash = 1; pops.push({ s: 'Level ' + e.level, t: 1.3, big: 1, y: 0 }); }
          else if (e.k === 'over') { sfx('lose'); shake = 8; }
          else if (e.k === 'rise') { shake = Math.max(shake, 6); sfx('bad'); }
        }
        G.ev.length = 0;
      }
      function burstCell(x, y, col, n) { for (let i = 0; i < 2 + n && parts.length < 400; i++) parts.push({ x: x + 0.5, y: y + 0.5, vx: (Math.random() - 0.5) * 9, vy: (Math.random() - 0.7) * 9, life: 0.5 + Math.random() * 0.5, col, s: 0.12 + Math.random() * 0.14 }); }

      // drawing
      const boardPx = (x, y) => [bx + x * cell, by + (y - VIS) * cell];
      function drawMini(g, t, ox, oy, s, a) {
        if (!t) return; const sh0 = SHAPES[t][0]; let minx = 9, maxx = 0, miny = 9, maxy = 0; sh0.forEach(([x, y]) => { minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); });
        const w = (maxx - minx + 1) * s, h = (maxy - miny + 1) * s;
        sh0.forEach(([x, y]) => drawBlock(g, ox + (x - minx) * s - w / 2, oy + (y - miny) * s - h / 2, s, COL[t], a));
      }
      function box(g, x, y, w, h, label) {
        g.fillStyle = 'rgba(8,14,50,.7)'; rr(g, x, y, w, h, 12); g.fill(); g.strokeStyle = 'rgba(138,160,255,.28)'; g.lineWidth = 1; g.stroke();
        if (label) { g.fillStyle = 'rgba(160,180,255,.7)'; g.font = '700 10px Inter,system-ui,sans-serif'; g.textAlign = 'center'; g.fillText(label, x + w / 2, y + 12); }
      }
      function render(dt, t) {
        const g = c; g.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (bgCv.width !== cv.width || bgCv.height !== cv.height) { bgCv.width = cv.width; bgCv.height = cv.height; paintBg(bgCv.getContext('2d')); }
        g.drawImage(bgCv, 0, 0, VW, VH);
        render2(t);
      }
      function paintBg(g) {
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        const bgg = g.createLinearGradient(0, 0, 0, VH); bgg.addColorStop(0, '#101a5e'); bgg.addColorStop(1, '#04061c'); g.fillStyle = bgg; g.fillRect(0, 0, VW, VH);
        const rg = g.createRadialGradient(VW / 2, VH * 0.35, 20, VW / 2, VH * 0.35, Math.max(VW, VH) * 0.7); rg.addColorStop(0, 'rgba(56,189,248,.16)'); rg.addColorStop(1, 'rgba(56,189,248,0)'); g.fillStyle = rg; g.fillRect(0, 0, VW, VH);
      }
      function render2(t) {
        const g = c;
        const sx = shake > 0.2 ? (Math.random() - 0.5) * shake : 0, sy = shake > 0.2 ? (Math.random() - 0.5) * shake : 0;
        g.save(); g.translate(sx, sy);
        const bw = cell * 10, bh = cell * 20;
        // board
        g.fillStyle = 'rgba(0,0,0,.45)'; rr(g, bx - 4, by - 4 + 6, bw + 8, bh + 8, 14); g.fill();
        g.fillStyle = 'rgba(4,8,38,.86)'; rr(g, bx - 3, by - 3, bw + 6, bh + 6, 12); g.fill();
        g.strokeStyle = lvFlash > 0 ? 'rgba(255,255,255,' + (0.4 + lvFlash * 0.6) + ')' : 'rgba(138,160,255,.35)'; g.lineWidth = lvFlash > 0 ? 3 : 1.5; g.stroke();
        g.save(); rr(g, bx, by, bw, bh, 8); g.clip();
        g.strokeStyle = 'rgba(138,160,255,.08)'; g.lineWidth = 1; g.beginPath();
        for (let i = 1; i < 10; i++) { g.moveTo(bx + i * cell + 0.5, by); g.lineTo(bx + i * cell + 0.5, by + bh); } for (let i = 1; i < 20; i++) { g.moveTo(bx, by + i * cell + 0.5); g.lineTo(bx + bw, by + i * cell + 0.5); } g.stroke();
        // locked cells
        for (let y = VIS - 1; y < HT; y++) for (let x = 0; x < W; x++) { const v = G.b[y][x]; if (!v) continue; const off = rowOff[y] || 0; drawBlock(g, bx + x * cell, by + (y - VIS - off) * cell, cell, COLS[v]); }
        // clearing rows
        for (const f of clearFx) {
          const p = 1 - f.t / 0.36;
          f.rows.forEach((y, i) => {
            const py = by + (y - VIS) * cell;
            for (let x = 0; x < W; x++) { const v = f.colors[i][x]; if (!v) continue; const wv = Math.max(0, 1 - p * 1.6), cx = bx + (x + 0.5) * cell; g.globalAlpha = Math.max(0, 1 - p); drawBlock(g, cx - cell * wv / 2, py + cell * (1 - wv) / 2, cell, COLS[v], null, Math.max(0.5, cell * wv), Math.max(0.5, cell * wv)); }
            g.globalAlpha = 1; const a = Math.sin(Math.min(1, p * 1.4) * Math.PI); g.fillStyle = 'rgba(255,255,255,' + (0.85 * a) + ')'; g.fillRect(bx + bw * (0.5 - p * 0.55), py, bw * p * 1.1, cell);
          });
        }
        // ghost and piece
        if (G.cur && !G.over) {
          const gy = G.ghostY(), cur = G.cur;
          if (ghostOn) for (const [x, y] of G.cells({ t: cur.t, r: cur.r, x: cur.x, y: gy })) { if (y < VIS - 1) continue; const px = bx + x * cell, py = by + (y - VIS) * cell; g.fillStyle = COL[cur.t]; g.globalAlpha = 0.16; rr(g, px + 1, py + 1, cell - 2, cell - 2, 5); g.fill(); g.globalAlpha = 0.75; g.strokeStyle = COL[cur.t]; g.lineWidth = 1.6; rr(g, px + 1.5, py + 1.5, cell - 3, cell - 3, 5); g.stroke(); g.globalAlpha = 1; }
          const lk = G.lockT > 0 ? Math.min(1, G.lockT / LOCK) : 0;
          for (const [x, y] of G.cells(cur)) { if (y < VIS - 1) continue; drawBlock(g, bx + x * cell, by + (y - VIS) * cell, cell, COL[cur.t]); if (lk > 0) { g.fillStyle = 'rgba(255,255,255,' + (lk * 0.35) + ')'; rr(g, bx + x * cell + 1, by + (y - VIS) * cell + 1, cell - 2, cell - 2, 5); g.fill(); } }
        }
        for (const f of lockFx) { g.fillStyle = 'rgba(255,255,255,' + (f.t / 0.2 * 0.7) + ')'; for (const [x, y] of f.cells) if (y >= VIS - 1) { rr(g, bx + x * cell + 1, by + (y - VIS) * cell + 1, cell - 2, cell - 2, 5); g.fill(); } }
        for (const tr of trails) { const a = tr.t / 0.18; const cs = G.cells({ t: tr.ty, r: tr.r, x: tr.x, y: tr.from }); const seen = {}; cs.forEach(([x, y]) => { if (!seen[x] || y < seen[x]) seen[x] = y; }); for (const x in seen) { const y0 = seen[x], y1 = y0 + (tr.to - tr.from); const gr = g.createLinearGradient(0, by + (y0 - VIS) * cell, 0, by + (y1 - VIS) * cell); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,' + 0.26 * a + ')'); g.fillStyle = gr; g.fillRect(bx + x * cell + cell * 0.2, by + (y0 - VIS) * cell, cell * 0.6, (y1 - y0) * cell); } }
        for (const p of parts) { g.globalAlpha = Math.min(1, p.life * 2.5); g.fillStyle = p.col; g.fillRect(bx + p.x * cell - p.s * cell / 2, by + (p.y - VIS) * cell - p.s * cell / 2, p.s * cell, p.s * cell); } g.globalAlpha = 1;
        g.restore();
        // popups
        for (const p of pops) {
          const a = Math.min(1, p.t * 2.2, (1.6 - Math.max(0, 1.6 - p.t)) * 3), k = 1 + (p.big ? 0.2 : 0) * Math.min(1, (1.3 - p.t) * 8 + 1);
          g.save(); g.globalAlpha = Math.max(0, Math.min(1, p.t * 2.5)); g.textAlign = 'center'; g.fillStyle = p.big ? '#fff' : '#bfe3ff'; 
          const fs = Math.min(cell * (p.big ? 1.15 : 0.8), p.big ? 34 : 22); g.font = '800 ' + fs + 'px Inter,system-ui,sans-serif';
          const maxW = bw - 10; let txt = p.s; while (g.measureText(txt).width > maxW && fs > 8) { g.font = '800 ' + (parseFloat(g.font.slice(4)) - 1) + 'px Inter,system-ui,sans-serif'; if (parseFloat(g.font.slice(4)) < 9) break; }
          g.fillText(txt, bx + bw / 2, by + bh * 0.36 + (p.y || 0) * cell * 1.25 - (1.3 - Math.min(1.3, p.t)) * 12); g.restore();
        }
        // previews and hud
        drawHud(g, t);
        // controls reminder for the first few seconds of a run
        if (introT > 0) {
          const lines = matchMedia('(pointer: coarse)').matches ? ['Drag left or right to move', 'Tap to rotate', 'Flick down to drop, up to hold'] : ['Left / Right  move', 'Up or X  turn right, Z  turn left', 'Space  drop, Down  soft drop', 'C  hold, P  pause'];
          g.save(); g.globalAlpha = Math.min(1, introT); g.textAlign = 'center'; g.font = '600 13px system-ui,sans-serif';
          const hh = lines.length * 20 + 14, hy = by + bh * 0.5 - hh / 2; g.fillStyle = 'rgba(4,8,30,.85)'; rr(g, bx + 6, hy, bw - 12, hh, 10); g.fill();
          g.fillStyle = '#e6edff'; lines.forEach((l, i) => g.fillText(l, bx + bw / 2, hy + 22 + i * 20, bw - 24)); g.restore();
        }
        g.restore();
        if (flashA > 0.02) { g.fillStyle = 'rgba(255,255,255,' + flashA * 0.4 + ')'; g.fillRect(0, 0, VW, VH); }
      }
      function drawHud(g, t) {
        const bw = cell * 10, T = G.mode;
        const lines = T === 'sprint' ? Math.max(0, 40 - G.lines) : G.lines;
        const stats = [['SCORE', G.score.toLocaleString()], ['LEVEL', String(G.level)], [T === 'sprint' ? 'LEFT' : 'LINES', String(lines)]];
        const timeTxt = T === 'ultra' ? fmt(Math.max(0, 120 - G.t)) : fmt(G.t);
        if (!land) {
          const hw = pc * 4 + 14, y0 = 6, hh = sh - 6;
          box(g, 8, y0, hw, hh, 'HOLD'); drawMini(g, G.hold, 8 + hw / 2, y0 + 14 + (hh - 14) / 2, pc, G.holdUsed ? 0.4 : 1);
          const bwn = Math.max(120, VW - 8 - (8 + hw + 8 + 92));
          box(g, VW - 8 - bwn, y0, bwn, hh, 'NEXT'); const slot = bwn / 3;
          for (let i = 0; i < 3; i++) drawMini(g, G.next[i], VW - 8 - bwn + slot * (i + 0.5), y0 + 14 + (hh - 14) / 2, Math.min(pc, slot / 4.4), 1);
          const cx = 8 + hw + 8, cw = VW - 8 - bwn - 8 - cx;
          g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '800 ' + Math.min(26, cw / 5.5) + 'px Inter,system-ui,sans-serif'; g.fillText(G.score.toLocaleString(), cx + cw / 2, y0 + 28);
          g.font = '700 11px Inter,system-ui,sans-serif'; g.fillStyle = 'rgba(190,205,255,.75)'; g.fillText('LV ' + G.level + '   ' + (T === 'sprint' ? lines + ' LEFT' : G.lines + ' LINES'), cx + cw / 2, y0 + 46);
          g.fillStyle = '#9fe0ff'; g.font = '700 13px Inter,system-ui,sans-serif'; g.fillText(timeTxt, cx + cw / 2, y0 + 64);
          if (G.ch) { const r = G.remaining(); g.fillStyle = '#ffd166'; g.font = '700 11px Inter,system-ui,sans-serif'; g.fillText(r != null ? r + ' PIECES LEFT' : (G.ch.dig ? 'GARBAGE: ' + G.b.reduce((a, row) => a + (row.some(v => v === 8) ? 1 : 0), 0) : G.lines + '/' + G.ch.goalLines), cx + cw / 2, y0 + 80); }
          drawButtons(g);
        } else {
          const lw = bx - 16, y0 = by;
          box(g, 8, y0, lw, pc * 4 + 22, 'HOLD'); drawMini(g, G.hold, 8 + lw / 2, y0 + 14 + (pc * 4 + 8) / 2, Math.min(pc, lw / 4.4), G.holdUsed ? 0.4 : 1);
          const rx = bx + cell * 10 + 8, rw = VW - rx - 8; box(g, rx, y0, rw, pc * 11.5, 'NEXT');
          for (let i = 0; i < 3; i++) drawMini(g, G.next[i], rx + rw / 2, y0 + 20 + pc * (2 + i * 3.4), Math.min(pc, rw / 4.4), 1);
          g.textAlign = 'left'; let yy = y0 + pc * 4 + 52; stats.forEach(([k, v]) => { g.fillStyle = 'rgba(160,180,255,.7)'; g.font = '700 10px Inter,system-ui,sans-serif'; g.fillText(k, 12, yy); g.fillStyle = '#fff'; g.font = '800 ' + Math.min(24, lw / 5) + 'px Inter,system-ui,sans-serif'; g.fillText(v, 12, yy + 22); yy += 46; });
          g.fillStyle = '#9fe0ff'; g.font = '700 14px Inter,system-ui,sans-serif'; g.fillText(timeTxt, 12, yy + 4);
          if (G.ch) { const r = G.remaining(); g.fillStyle = '#ffd166'; g.font = '700 11px Inter,system-ui,sans-serif'; g.fillText(r != null ? r + ' pieces left' : (G.ch.dig ? 'Clear the garbage' : G.lines + '/' + G.ch.goalLines + ' lines'), rx + 2, y0 + pc * 11.5 + 20); }
        }
        const px = VW - 28, py = VH - 28;
        if (land) { g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.arc(px, py, 16, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(px - 5, py - 7, 3.6, 14); g.fillRect(px + 2, py - 7, 3.6, 14); }
      }
      const BTN = ['hold', 'rotl', 'rotr', 'drop', 'pause'];
      function btnRects() { const n = 5, gap = 8, w = (VW - 16 - gap * (n - 1)) / n; return BTN.map((k, i) => ({ k, x: 8 + i * (w + gap), y: btnY, w, h: btnH })); }
      function drawButtons(g) {
        if (!showBtns || land) return;
        btnRects().forEach(b => {
          g.fillStyle = 'rgba(20,32,100,.8)'; rr(g, b.x, b.y, b.w, b.h, 14); g.fill(); g.strokeStyle = 'rgba(138,160,255,.35)'; g.lineWidth = 1; g.stroke();
          g.fillStyle = '#9fb2ee'; g.font = '700 10px system-ui,sans-serif'; g.textAlign = 'center'; g.fillText({ hold: 'HOLD', rotl: 'TURN L', rotr: 'TURN R', drop: 'DROP', pause: 'PAUSE' }[b.k], b.x + b.w / 2, b.y + b.h - 6);
          g.save(); g.translate(b.x + b.w / 2, b.y + b.h / 2 - 6); g.scale(0.85, 0.85); g.strokeStyle = '#dbe6ff'; g.fillStyle = '#dbe6ff'; g.lineWidth = 2.4; g.lineCap = 'round'; g.lineJoin = 'round';
          if (b.k === 'hold') { g.strokeRect(-8, -8, 16, 16); g.beginPath(); g.moveTo(-3, 3); g.lineTo(0, -4); g.lineTo(3, 3); g.stroke(); }
          else if (b.k === 'rotl' || b.k === 'rotr') { const s = b.k === 'rotr' ? 1 : -1; g.scale(s, 1); g.beginPath(); g.arc(0, 1, 9, Math.PI * 1.1, Math.PI * 2.2); g.stroke(); g.beginPath(); g.moveTo(8, -9); g.lineTo(9, -1); g.lineTo(1, -2); g.stroke(); }
          else if (b.k === 'drop') { g.beginPath(); g.moveTo(0, -9); g.lineTo(0, 7); g.moveTo(-7, 1); g.lineTo(0, 8); g.lineTo(7, 1); g.moveTo(-9, 11); g.lineTo(9, 11); g.stroke(); }
          else { g.fillRect(-6, -8, 4, 16); g.fillRect(2, -8, 4, 16); }
          g.restore();
        });
      }

      // frame
      const keys = {}, dasS = { dir: 0, t: 0, rep: 0 };
      function frame(ts) {
        raf = 0;
        if (destroyed || screen !== 'play') return;
        raf = requestAnimationFrame(frame);
        const dt = Math.min(0.05, (ts - last) / 1000); last = ts;
        if (screen !== 'play' || !G) return;
        if (!paused) {
          // keyboard DAS / ARR
          const dir = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0);
          if (dir !== dasS.dir) { dasS.dir = dir; dasS.t = 0; dasS.rep = 0; if (dir) G.move(dir); }
          else if (dir) { dasS.t += dt; if (dasS.t > 0.15) { dasS.rep += dt; while (dasS.rep >= 0.032) { dasS.rep -= 0.032; G.move(dir); } } }
          G.soft = !!(keys.ArrowDown || keys.s || softTouch);
          const steps = Math.max(1, Math.ceil(dt / 0.016)); for (let i = 0; i < steps && !G.over; i++) G.tick(dt / steps);
          if (introT > 0) introT -= dt;
          shake *= Math.pow(0.002, dt); flashA = Math.max(0, flashA - dt * 2.5); lvFlash = Math.max(0, lvFlash - dt * 1.5);
          for (const p of parts) { p.life -= dt; p.vy += 22 * dt; p.x += p.vx * dt; p.y += p.vy * dt; } parts = parts.filter(p => p.life > 0);
          for (const f of clearFx) f.t -= dt; clearFx = clearFx.filter(f => f.t > 0);
          for (const f of lockFx) f.t -= dt; lockFx = lockFx.filter(f => f.t > 0);
          for (const f of trails) f.t -= dt; trails = trails.filter(f => f.t > 0);
          for (const p of pops) p.t -= dt; pops = pops.filter(p => p.t > 0);
          const clr = clearFx.length ? 0 : 1; for (let y = 0; y < HT; y++) if (rowOff[y] > 0) rowOff[y] = clr ? Math.max(0, rowOff[y] - dt * 22) : rowOff[y];
        }
        handleEvents();
        if (ov && (paused || shown === 2)) return;
        render(paused ? 0 : dt, performance.now() / 1000);
        if (G.over && !ov && !shown) { shown = 1; setTimeout(() => { if (!destroyed && screen === 'play' && G && shown === 1) { shown = 2; finish(); } }, G.over === 1 ? 600 : 800); }
      }

      // input: gestures on the canvas
      let drag = null, softTouch = false;
      const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      function doBtn(k) { if (!G || G.over) return; if (k === 'hold') G.holdPiece(); else if (k === 'rotl') G.rotate(-1); else if (k === 'rotr') G.rotate(1); else if (k === 'drop') G.hardDrop(); else if (k === 'pause') pauseCard(); }
      cv.addEventListener('pointerdown', e => {
        if (screen !== 'play' || paused || !G) return;
        const [x, y] = pos(e);
        if (land && x > VW - 46 && y > VH - 46) { pauseCard(); return; }
        if (showBtns && !land) { const b = btnRects().find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h); if (b) { doBtn(b.k); return; } }
        if (!land && y < sh + 4) { if (x < 8 + pc * 4 + 14) G.holdPiece(); else pauseCard(); return; }
        try { cv.setPointerCapture(e.pointerId); } catch (er) { }
        drag = { id: e.pointerId, sx: x, sy: y, px: G.cur ? G.cur.x : 0, t: performance.now(), moved: 0, done: false, ly: y, hist: [[performance.now(), x, y]], softAcc: 0 };
      });
      cv.addEventListener('pointermove', e => {
        if (!drag || drag.id !== e.pointerId || !G || paused || G.over) return;
        const [x, y] = pos(e), now = performance.now(); drag.hist.push([now, x, y]); while (drag.hist.length > 2 && now - drag.hist[0][0] > 110) drag.hist.shift();
        drag.moved = Math.max(drag.moved, Math.hypot(x - drag.sx, y - drag.sy));
        if (drag.done) return;
        // flick detection over the last ~100ms
        const h0 = drag.hist[0], dtm = Math.max(16, now - h0[0]), vy = (y - h0[2]) / dtm, vx = (x - h0[1]) / dtm;
        if (vy > 1.05 && y - h0[2] > 34 && Math.abs(vy) > Math.abs(vx) * 1.6) { G.hardDrop(); drag.done = true; return; }
        if (vy < -1.1 && h0[2] - y > 40 && Math.abs(vy) > Math.abs(vx) * 1.6) { G.holdPiece(); drag.done = true; return; }
        if (!G.cur) return;
        const tgt = drag.px + Math.round((x - drag.sx) / (cell * 0.95));
        let guard = 0; while (G.cur && G.cur.x < tgt && guard++ < 12 && G.move(1)); guard = 0; while (G.cur && G.cur.x > tgt && guard++ < 12 && G.move(-1));
        const dy = y - drag.ly; if (dy > 0) { drag.softAcc += dy; while (drag.softAcc >= cell * 0.9) { drag.softAcc -= cell * 0.9; G.softStep(); } } else drag.softAcc = 0; drag.ly = y;
      });
      const up = e => {
        if (!drag || drag.id !== e.pointerId) return;
        if (!drag.done && drag.moved < 10 && performance.now() - drag.t < 260 && G && !paused) G.rotate(1);
        drag = null;
      };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      const onKey = e => {
        const k = e.key; keys[k.length === 1 ? k.toLowerCase() : k] = true;
        if (screen !== 'play' || !G) return;
        if (e.repeat && (k === ' ' || k === 'ArrowUp' || k === 'x' || k === 'X' || k === 'z' || k === 'Z' || k === 'c' || k === 'C' || k === 'Control' || k === 'Shift')) { e.preventDefault(); return; }
        if (paused) { if (k === 'p' || k === 'P' || k === 'Escape') resume(); return; }
        if (k === 'ArrowUp' || k === 'x' || k === 'X') { G.rotate(1); e.preventDefault(); }
        else if (k === 'z' || k === 'Z' || k === 'Control') G.rotate(-1);
        else if (k === ' ') { G.hardDrop(); e.preventDefault(); }
        else if (k === 'c' || k === 'C' || k === 'Shift') G.holdPiece();
        else if (k === 'p' || k === 'P' || k === 'Escape') pauseCard();
        if (k.startsWith('Arrow')) e.preventDefault();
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
