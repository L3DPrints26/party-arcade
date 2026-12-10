/* Go: 9x9, 13x13 or 19x19. Real captures, simple ko, area scoring, handicap stones. Five computer levels. */
(function(){
  'use strict';
  const A = Arcade;
  const NAMES = ['Black', 'White'];

  /* ---------- board engine (0 empty, 1 black, 2 white) ---------- */
  const NBC = {}, DGC = {};
  function nbrs(n){
    if (NBC[n]) return NBC[n];
    const a = [], d = [];
    for (let i = 0; i < n * n; i++) {
      const x = i % n, y = (i / n) | 0, l = [], g = [];
      if (x > 0) l.push(i - 1); if (x < n - 1) l.push(i + 1); if (y > 0) l.push(i - n); if (y < n - 1) l.push(i + n);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([dx, dy]) => { const X = x + dx, Y = y + dy; g.push(X < 0 || Y < 0 || X >= n || Y >= n ? -1 : Y * n + X); });
      a.push(l); d.push(g);
    }
    DGC[n] = d;
    return NBC[n] = a;
  }
  const MARK = new Int32Array(361), STK = new Int32Array(361), GRP = new Int32Array(361), CAPL = new Int32Array(361);
  let STAMP = 0, GN = 0, CAPN = 0, NEWKO = -1;
  // flood the chain at i; returns its liberties, fills GRP[0..GN)
  function chain(b, nb, i){
    STAMP++;
    const c = b[i]; let sp = 0, gn = 0, libs = 0;
    STK[sp++] = i; MARK[i] = STAMP;
    while (sp) {
      const p = STK[--sp]; GRP[gn++] = p;
      const l = nb[p];
      for (let k = 0; k < l.length; k++) {
        const q = l[k];
        if (MARK[q] === STAMP) continue;
        if (b[q] === 0) { MARK[q] = STAMP; libs++; } else if (b[q] === c) { MARK[q] = STAMP; STK[sp++] = q; }
      }
    }
    GN = gn;
    return libs;
  }
  // play color c at i on board b (mutates). Returns stones captured, or -1 if illegal. Captures land in CAPL[0..CAPN), ko point in NEWKO.
  function tryMove(b, nb, i, c, ko){
    if (b[i] !== 0 || i === ko) return -1;
    const o = 3 - c, l = nb[i];
    b[i] = c; CAPN = 0; NEWKO = -1;
    for (let k = 0; k < l.length; k++) {
      const q = l[k];
      if (b[q] === o && chain(b, nb, q) === 0) { const gn = GN; for (let g = 0; g < gn; g++) { CAPL[CAPN++] = GRP[g]; b[GRP[g]] = 0; } }
    }
    const libs = chain(b, nb, i);
    if (libs === 0) { b[i] = 0; return -1; }
    if (CAPN === 1 && GN === 1 && libs === 1) NEWKO = CAPL[0];
    return CAPN;
  }
  function isEye(b, nb, i, c){
    const l = nb[i];
    for (let k = 0; k < l.length; k++) if (b[l[k]] !== c) return false;
    const d = DGC[Math.sqrt(b.length) | 0][i]; let bad = 0, off = 0;
    for (let k = 0; k < 4; k++) { if (d[k] < 0) off++; else if (b[d[k]] === 3 - c) bad++; }
    return off ? bad === 0 : bad < 2;
  }
  // who owns each point by area: stones, plus empty regions that touch one color only
  function owners(b, n){
    const nb = nbrs(n), N = n * n, own = new Int8Array(N), seen = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      if (b[i]) { own[i] = b[i]; continue; }
      if (seen[i]) continue;
      const reg = [i]; seen[i] = 1; let touch = 0;
      for (let h = 0; h < reg.length; h++) { const l = nb[reg[h]]; for (let k = 0; k < l.length; k++) { const q = l[k]; if (b[q]) touch |= b[q]; else if (!seen[q]) { seen[q] = 1; reg.push(q); } } }
      if (touch === 1 || touch === 2) reg.forEach(q => { own[q] = touch; });
    }
    return own;
  }
  function area(b, n){
    const own = owners(b, n); let bl = 0, wh = 0;
    for (let i = 0; i < own.length; i++) { if (own[i] === 1) bl++; else if (own[i] === 2) wh++; }
    return { b: bl, w: wh };
  }
  function playout(b, n, color, ko){
    const nb = nbrs(n), N = n * n, limit = N * 2;
    let passes = 0, moves = 0;
    while (passes < 2 && moves < limit) {
      const start = (Math.random() * N) | 0; let mv = -1;
      for (let t = 0; t < N; t++) {
        const i = (start + t) % N;
        if (b[i] !== 0 || isEye(b, nb, i, color)) continue;
        if (tryMove(b, nb, i, color, ko) >= 0) { mv = i; break; }
      }
      if (mv < 0) { passes++; ko = -1; } else { passes = 0; ko = NEWKO; }
      color = 3 - color; moves++;
    }
    return b;
  }
  const toBoard = str => { const b = new Int8Array(str.length); for (let i = 0; i < b.length; i++) b[i] = str.charCodeAt(i) - 48; return b; };
  const fromBoard = b => { let s = ''; for (let i = 0; i < b.length; i++) s += b[i]; return s; };

  // dead stone guess: play out many random games from the final position, a chain is dead if it rarely stays its own color's area
  function ownership(b0, n, color, K){
    const N = n * n, acc = new Float32Array(N);
    for (let k = 0; k < K; k++) { const b = playout(b0.slice(), n, color, -1), o = owners(b, n); for (let i = 0; i < N; i++) acc[i] += o[i] === 1 ? 1 : o[i] === 2 ? -1 : 0; }
    for (let i = 0; i < N; i++) acc[i] /= K;
    return acc;
  }
  function deadChains(b, n){
    const nb = nbrs(n), K = n <= 9 ? 220 : n <= 13 ? 110 : 50, acc = ownership(b, n, 1, K), dead = [], seen = new Uint8Array(n * n);
    for (let i = 0; i < n * n; i++) {
      if (!b[i] || seen[i]) continue;
      chain(b, nb, i);
      const list = Array.from(GRP.subarray(0, GN)); list.forEach(q => { seen[q] = 1; });
      const sign = b[i] === 1 ? 1 : -1, avg = list.reduce((a, q) => a + acc[q] * sign, 0) / list.length;
      if (avg < -0.15) dead.push(...list);
    }
    return dead;
  }
  function finalScore(s){
    const n = s.n, b = toBoard(s.b);
    s.dead.forEach(i => { b[i] = 0; });
    const a = area(b, n);
    s.sc = { b: a.b, w: a.w, komi: s.komi, diff: a.b - a.w - s.komi };
    return s.sc;
  }

  /* ---------- setup ---------- */
  function star(n){ const a = n === 9 ? 2 : 3, m = (n - 1) / 2, c = n - 1 - a; return { tl: [a, a], tr: [c, a], bl: [a, c], br: [c, c], l: [a, m], r: [c, m], t: [m, a], bt: [m, c], mid: [m, m] }; }
  function handicap(n, h){
    const s = star(n), sets = { 2: ['tr', 'bl'], 3: ['tr', 'bl', 'br'], 4: ['tr', 'bl', 'br', 'tl'], 5: ['tr', 'bl', 'br', 'tl', 'mid'], 6: ['tr', 'bl', 'br', 'tl', 'l', 'r'], 7: ['tr', 'bl', 'br', 'tl', 'l', 'r', 'mid'], 8: ['tr', 'bl', 'br', 'tl', 'l', 'r', 't', 'bt'], 9: ['tr', 'bl', 'br', 'tl', 'l', 'r', 't', 'bt', 'mid'] };
    return (sets[h] || []).map(k => s[k][1] * n + s[k][0]);
  }
  function init(players, opts){
    opts = opts || {};
    const n = [9, 13, 19].includes(+opts.size) ? +opts.size : 9, h = Math.max(0, Math.min(9, +opts.handicap || 0));
    const b = new Int8Array(n * n), hs = h >= 2 ? handicap(n, h) : [];
    hs.forEach(i => { b[i] = 1; });
    return { n, b: fromBoard(b), turn: hs.length ? 1 : 0, cap: [0, 0], ko: -1, pass: 0, last: null, mv: 0, over: false, komi: hs.length ? 0.5 : 7.5, hc: hs.length, dead: [], sc: null, win: null, why: '', strict: opts.scoring === 'strict', seq: 0 };
  }
  const maxMoves = n => n * n * 2;
  function end(s, why){
    s.over = true; s.why = why;
    if (why === 'pass') {
      if (!s.strict) { s.dead = deadChains(toBoard(s.b), s.n); }
      finalScore(s); s.win = s.sc.diff > 0 ? 0 : 1;
    }
  }
  function action(s, p, a){
    if (!a || s.over || p !== s.turn) return null;
    if (a.k === 'resign') { s.win = 1 - p; end(s, 'resign'); s.win = 1 - p; s.seq++; return s; }
    if (a.k === 'pass') {
      s.pass++; s.last = { p, at: -1, caps: [] }; s.mv++; s.ko = -1; s.turn = 1 - p; s.seq++;
      if (s.pass >= 2) end(s, 'pass');
      return s;
    }
    if (a.k !== 'play' || !Number.isInteger(a.at) || a.at < 0 || a.at >= s.n * s.n) return null;
    const b = toBoard(s.b), nb = nbrs(s.n);
    const caps = tryMove(b, nb, a.at, p + 1, s.ko);
    if (caps < 0) return null;
    s.last = { p, at: a.at, caps: Array.from(CAPL.subarray(0, CAPN)) };
    s.cap[p] += caps; s.ko = NEWKO; s.b = fromBoard(b); s.pass = 0; s.mv++; s.turn = 1 - p; s.seq++;
    return s;
  }
  function result(s){
    if (!s.over) return null;
    const w = s.win, name = NAMES[w];
    if (s.why === 'resign') return { winner: w, draw: false, text: NAMES[1 - w] + ' resigned', scores: [s.sc ? s.sc.b : 0, s.sc ? s.sc.w : 0] };
    const m = Math.abs(s.sc.diff);
    return { winner: w, draw: false, text: name + ' wins by ' + (m % 1 ? m.toFixed(1) : m), scores: [s.sc.b, s.sc.w] };
  }
  // legal move for the human UI: returns null or a reason
  function whyNot(s, at){
    const b = toBoard(s.b);
    if (b[at]) return 'Taken';
    if (at === s.ko) return 'Ko: play elsewhere first';
    return tryMove(b, nbrs(s.n), at, s.turn + 1, s.ko) < 0 ? 'No liberties' : null;
  }

  /* ---------- computer ---------- */
  const PLAYOUTS = [0, 0, 0, 0, 300, 1300], CAP_MS = [0, 0, 0, 0, 450, 900];
  function candidates(b, n, color, ko, forTree){
    const nb = nbrs(n), N = n * n, out = [], hasNear = new Uint8Array(N);
    if (forTree) for (let i = 0; i < N; i++) if (b[i]) { const x = i % n, y = (i / n) | 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < n && Y < n && Math.abs(dx) + Math.abs(dy) <= 2) hasNear[Y * n + X] = 1; } }
    for (let i = 0; i < N; i++) {
      if (b[i] || i === ko || isEye(b, nb, i, color)) continue;
      if (forTree) { const x = i % n, y = (i / n) | 0; if ((x === 0 || y === 0 || x === n - 1 || y === n - 1) && !hasNear[i]) continue; }
      out.push(i);
    }
    return out;
  }
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  function heuristicMove(s, p, level){
    const n = s.n, nb = nbrs(n), b = toBoard(s.b), c = p + 1;
    let cand = candidates(b, n, c, s.ko, false);
    if (!cand.length) return -1;
    if (level === 1 || (level === 2 && Math.random() < .4)) {
      const inner = cand.filter(i => { const x = i % n, y = (i / n) | 0; return x > 0 && y > 0 && x < n - 1 && y < n - 1; });
      const pool = inner.length && Math.random() < .8 ? inner : cand;
      for (let t = 0; t < 12; t++) { const i = pool[(Math.random() * pool.length) | 0], t2 = b.slice(); if (tryMove(t2, nb, i, c, s.ko) >= 0) return i; }
      return -1;
    }
    let best = -1, bs = -1e9;
    const mid = (n - 1) / 2;
    for (const i of cand) {
      const t = b.slice(), caps = tryMove(t, nb, i, c, s.ko);
      if (caps < 0) continue;
      const libs = chain(t, nb, i); let sc = caps * 10 + (libs === 1 && caps === 0 ? -9 : libs >= 3 ? 1 : 0);
      const l = nb[i]; let touch = 0;
      for (let k = 0; k < l.length; k++) {
        const q = l[k];
        if (!b[q]) continue; touch++;
        if (b[q] === c) { if (chain(b, nb, q) === 1) sc += level === 2 && Math.random() < .5 ? 0 : libs > 1 ? 7 : -3; }
        else { if (chain(b, nb, q) === 2) sc += 3; }
      }
      const x = i % n, y = (i / n) | 0, line = Math.min(x, y, n - 1 - x, n - 1 - y);
      sc += touch ? 1 : 0; sc -= line === 0 ? 4 : line === 1 ? 1 : 0; sc += line >= 2 && line <= 3 ? .6 : 0;
      sc -= (Math.abs(x - mid) + Math.abs(y - mid)) * (s.mv < 12 ? .25 : .05); sc += Math.random() * (level === 2 ? 5 : 1.4);
      if (sc > bs) { bs = sc; best = i; }
    }
    return best;
  }
  // a search that can run in slices (so the page keeps moving while the computer thinks)
  function mctsJob(s, p, diff, budget){
    const n = s.n, nb = nbrs(n), base = toBoard(s.b), color = p + 1;
    const scale = n === 9 ? 1 : n === 13 ? .6 : .35;
    const target = Math.max(8, Math.round(PLAYOUTS[diff] * scale * (budget || 1))), capMs = budget ? 1e9 : CAP_MS[diff];
    const mk = (mv, parent, mover, b, ko) => ({ mv, parent, mover, ko, kids: [], untried: null, w: 0, v: 0, b });
    const root = mk(-1, null, 3 - color, base, s.ko);
    let iters = 0, spent = 0, finished = false;
    const job = {
      done: () => finished,
      step(ms){
        const t0 = performance.now();
        while (!finished) {
          if (iters >= target || spent + (performance.now() - t0) >= capMs) { finished = true; break; }
          if (performance.now() - t0 >= ms) break;
          iterate(); iters++;
        }
        spent += performance.now() - t0;
      },
      finish(){ while (!finished) job.step(50); },
      result(){
        job.finish();
        if (!root.kids.length) return -1;
        let best = root.kids[0];
        for (const k of root.kids) if (k.v > best.v) best = k;
        job.winrate = best.w / best.v;
        return best.mv;
      }
    };
    function iterate(){
      let node = root;
      for (;;) {
        const c = 3 - node.mover;
        if (!node.untried) node.untried = shuffle(candidates(node.b, n, c, node.ko, true));
        if (node.untried.length) {
          let child = null;
          while (node.untried.length) {
            const mv = node.untried.pop(), t = node.b.slice();
            if (tryMove(t, nb, mv, c, node.ko) >= 0) { child = mk(mv, node, c, t, NEWKO); break; }
          }
          if (child) { node.kids.push(child); node = child; }
          break;
        }
        if (!node.kids.length) break;
        let best = null, bv = -1;
        const lg = Math.log(node.v + 1);
        for (const kid of node.kids) { const u = kid.w / kid.v + .6 * Math.sqrt(lg / kid.v); if (u > bv) { bv = u; best = kid; } }
        node = best;
      }
      const fin = playout(node.b.slice(), n, 3 - node.mover, node.ko), a = area(fin, n), blackWins = a.b - a.w - s.komi > 0;
      for (let q = node; q; q = q.parent) { q.v++; if ((q.mover === 1) === blackWins) q.w++; }
    }
    return job;
  }
  let JOB = null;
  const jobKey = (s, diff, budget) => s.b + '|' + s.turn + '|' + s.ko + '|' + s.mv + '|' + diff + '|' + (budget || 0);
  function getJob(s, p, diff, budget){
    const key = jobKey(s, diff, budget);
    if (!JOB || JOB.key !== key) JOB = { key, job: mctsJob(s, p, diff, budget) };
    return JOB.job;
  }
  function ai(s, p, diff, budget){
    if (s.over || s.turn !== p) return null;
    diff = diff || 3;
    const n = s.n, b = toBoard(s.b);
    if (s.mv >= maxMoves(n)) return { k: 'pass' };
    if (diff <= 3) {
      const mv = heuristicMove(s, p, diff);
      if (mv < 0) return { k: 'pass' };
      if (s.pass && diff >= 2) { const a = area(b, n), d = a.b - a.w - s.komi; if ((p === 0 && d > 0) || (p === 1 && d < 0)) return { k: 'pass' }; }
      return { k: 'play', at: mv };
    }
    if (s.pass) {
      // the other side passed: end the game when we are ahead after clearing the dead stones
      const dead = deadChains(b, n); dead.forEach(i => { b[i] = 0; });
      const a = area(b, n), d = a.b - a.w - s.komi;
      if ((p === 0 && d > 0) || (p === 1 && d < 0)) return { k: 'pass' };
    }
    const job = getJob(s, p, diff, budget), mv = job.result();
    if (mv < 0) return { k: 'pass' };
    // pass instead of a hopeless or pointless move late in the game
    if (job.winrate < .02 && s.mv > n * n / 2) return { k: 'pass' };
    return { k: 'play', at: mv };
  }

  /* ---------- undo against the computer ---------- */
  function withUndo(G){
    const i0 = G.init, a0 = G.action;
    G.init = function(players, opts){
      const s = i0.call(this, players, opts);
      if (!(opts && opts.undo === false) && players.length === 2 && players.filter(q => q.bot).length === 1) { s.hu = players[0].bot ? 1 : 0; s.un = []; }
      return s;
    };
    G.action = function(s, p, a){
      if (a && a.k === 'undo') {
        if (!s.un || !s.un.length || p !== s.hu || s.turn !== p || s.over) return null;
        const back = JSON.parse(s.un.pop()); back.un = s.un; back.undone = (s.undone || 0) + 1; return back;
      }
      const un = s.un;
      if (!un || p !== s.hu) return a0.call(this, s, p, a);
      delete s.un; const snap = JSON.stringify(s); s.un = un;
      const out = a0.call(this, s, p, a);
      if (out) { out.un = un; un.push(snap); if (un.length > 8) un.shift(); }
      return out;
    };
  }

  /* ---------- view ---------- */
  A.css(`
.g-go .kit-stage{padding:6px}
.g-go .kit-note{min-height:22px}
.g-go .go-tag{display:inline-block;width:11px;height:11px;border-radius:50%;border:1.5px solid var(--ink);vertical-align:-1px;margin-right:6px}`);

  function mount(el, ctx){
    const O = ctx.opts || {};
    const K = A.kit, wrap = document.createElement('div');
    wrap.className = 'g-go'; wrap.style.cssText = 'position:absolute;inset:0'; el.append(wrap);
    const k = K.frame(wrap);
    let s = null, sel = -1, hover = -1, anims = [], raf = 0, tm = 0, shake = 0;
    const mine = () => !!s && !s.over && ctx.isMine(s.turn) && !(ctx.players[s.turn] && ctx.players[s.turn].bot);
    const geo = (w, h) => { const n = s.n, m = Math.min(w, h), pad = m * .055, step = (m - pad * 2) / (n - 1); return { n, m, pad, step, ox: (w - m) / 2, oy: (h - m) / 2 }; };
    const pos = (gm, i) => [gm.ox + gm.pad + (i % gm.n) * gm.step, gm.oy + gm.pad + ((i / gm.n) | 0) * gm.step];

    const c = K.canvas(k.stage, draw, 1);
    function draw(g, w, h){
      g.clearRect(0, 0, w, h);
      if (!s) return;
      const gm = geo(w, h), n = gm.n, r = gm.step * .47, now = performance.now();
      g.fillStyle = '#efe3c1'; g.fillRect(gm.ox, gm.oy, gm.m, gm.m);
      g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.strokeRect(gm.ox + 1, gm.oy + 1, gm.m - 2, gm.m - 2);
      g.lineWidth = 1; g.beginPath();
      for (let i = 0; i < n; i++) {
        const o = gm.pad + i * gm.step;
        g.moveTo(gm.ox + gm.pad, gm.oy + o); g.lineTo(gm.ox + gm.m - gm.pad, gm.oy + o);
        g.moveTo(gm.ox + o, gm.oy + gm.pad); g.lineTo(gm.ox + o, gm.oy + gm.m - gm.pad);
      }
      g.stroke();
      g.fillStyle = '#1a1a1a';
      const st = star(n); Object.keys(st).forEach(key => { if (n === 9 && ['l', 'r', 't', 'bt'].includes(key)) return; const [x, y] = pos(gm, st[key][1] * n + st[key][0]); g.beginPath(); g.arc(x, y, Math.max(2, gm.step * .09), 0, 7); g.fill(); });
      const b = s.b, dead = new Set(s.dead || []);
      const stone = (x, y, col, rad, alpha) => {
        g.globalAlpha = alpha; g.fillStyle = col === 1 ? '#1a1a1a' : '#faf8f3'; g.strokeStyle = '#1a1a1a'; g.lineWidth = 1.5;
        g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); g.stroke(); g.globalAlpha = 1;
      };
      for (let i = 0; i < n * n; i++) {
        const col = b.charCodeAt(i) - 48; if (!col) continue;
        const [x, y] = pos(gm, i); let rad = r, al = 1;
        const an = anims.find(a => a.at === i && a.kind === 'put');
        if (an) { const t = Math.min(1, (now - an.t0) / 150); rad = r * (.6 + .4 * t); al = .5 + .5 * t; if (t >= 1) an.done = true; }
        if (dead.has(i)) al = .35;
        stone(x, y, col, rad, al);
        if (dead.has(i)) { g.strokeStyle = '#c4503e'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - r * .5, y - r * .5); g.lineTo(x + r * .5, y + r * .5); g.moveTo(x + r * .5, y - r * .5); g.lineTo(x - r * .5, y + r * .5); g.stroke(); }
      }
      anims.filter(a => a.kind === 'cap').forEach(a => { const t = Math.min(1, (now - a.t0) / 260); const [x, y] = pos(gm, a.at); stone(x, y, a.col, r * (1 - .3 * t), 1 - t); if (t >= 1) a.done = true; });
      if (s.over && s.sc) {
        const bb = toBoard(b); (s.dead || []).forEach(i => { bb[i] = 0; });
        const own = owners(bb, n);
        for (let i = 0; i < n * n; i++) if (!bb[i] && own[i]) { const [x, y] = pos(gm, i); g.fillStyle = own[i] === 1 ? '#1a1a1a' : '#faf8f3'; g.strokeStyle = '#1a1a1a'; g.lineWidth = 1.2; const q = gm.step * .17; g.fillRect(x - q, y - q, q * 2, q * 2); g.strokeRect(x - q, y - q, q * 2, q * 2); }
      }
      if (O.ko !== false && s.ko >= 0 && !s.over) { const [x, y] = pos(gm, s.ko), q = gm.step * .2; g.strokeStyle = '#c4503e'; g.lineWidth = 2; g.strokeRect(x - q, y - q, q * 2, q * 2); }
      if (O.lastmark === true && s.last && s.last.at >= 0) { const [x, y] = pos(gm, s.last.at); g.strokeStyle = '#c4503e'; g.lineWidth = 2.4; g.beginPath(); g.arc(x, y, r * .5, 0, 7); g.stroke(); }
      // the point under the finger or mouse: ghost stone, or a cross when the move is illegal
      const aim = sel >= 0 ? sel : hover;
      if (O.hints !== false && aim >= 0 && mine() && b.charCodeAt(aim) === 48) {
        const [x, y] = pos(gm, aim), ok = !whyNot(s, aim);
        if (ok) stone(x, y, s.turn + 1, r, .45);
        else { g.strokeStyle = '#c4503e'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - r * .4, y - r * .4); g.lineTo(x + r * .4, y + r * .4); g.moveTo(x + r * .4, y - r * .4); g.lineTo(x - r * .4, y + r * .4); g.stroke(); }
      }
      if (shake > now) { g.fillStyle = 'rgba(196,80,62,.12)'; g.fillRect(gm.ox, gm.oy, gm.m, gm.m); }
    }
    function loop(){
      anims = anims.filter(a => !a.done);
      c.redraw();
      raf = anims.length || shake > performance.now() ? requestAnimationFrame(loop) : 0;
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    function cellAt(e){
      const p = c.point(e), gm = geo(c.w, c.h);
      const x = Math.round((p.x - gm.ox - gm.pad) / gm.step), y = Math.round((p.y - gm.oy - gm.pad) / gm.step);
      if (x < 0 || y < 0 || x >= gm.n || y >= gm.n) return -1;
      return y * gm.n + x;
    }
    function tryPlay(i){
      const why = whyNot(s, i);
      if (why) { ctx.sfx('bad'); shake = performance.now() + 300; k.note(why); kick(); return; }
      sel = -1; hover = -1; ctx.send({ k: 'play', at: i });
    }
    c.el.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || !mine()) return; const i = cellAt(e); if (i !== hover) { hover = i; c.redraw(); } });
    c.el.addEventListener('pointerleave', () => { hover = -1; c.redraw(); });
    c.el.addEventListener('pointerdown', e => {
      if (!mine()) return;
      const i = cellAt(e); if (i < 0 || s.b.charCodeAt(i) - 48) return;
      if (e.pointerType === 'mouse') return tryPlay(i);
      if (sel === i) return tryPlay(i);
      sel = i; ctx.sfx('tap'); const why = whyNot(s, i); k.note(why || 'Tap again to play here'); paintButtons(); c.redraw();
    });

    const who = p => (p === 0 ? 'Black' : 'White');
    function paintButtons(){
      if (!s || s.over) { k.buttons([]); return; }
      const list = [];
      if (mine() && sel >= 0 && !whyNot(s, sel)) list.push({ label: 'Play here', primary: true, onClick: () => tryPlay(sel) });
      if (s.un) list.push({ label: 'Undo', disabled: !(s.un.length && mine()), onClick: () => ctx.send({ k: 'undo' }) });
      list.push({ label: 'Pass', disabled: !mine(), onClick: () => { sel = -1; ctx.send({ k: 'pass' }); } });
      list.push({ label: 'Resign', disabled: !mine(), onClick: () => { if (confirmResign) { confirmResign = false; ctx.send({ k: 'resign' }); } else { confirmResign = true; paintButtons(); k.note('Tap Resign again to give up'); setTimeout(() => { confirmResign = false; if (s && !s.over) paintButtons(); }, 2500); } } });
      list[list.length - 1].label = confirmResign ? 'Sure?' : 'Resign';
      k.buttons(list);
    }
    let confirmResign = false;
    function note(){
      if (s.over) { const r = result(s); return k.note(r.text + (s.strict ? '' : (s.dead.length ? '. Dead stones are crossed out' : ''))); }
      const tm = ctx.players[s.turn] && ctx.players[s.turn].bot;
      if (s.last && s.last.at < 0) return k.note(who(s.last.p) + ' passed' + (mine() ? '. Pass too to end the game' : ''));
      if (tm) return k.note(who(s.turn) + ' is thinking');
      k.note(mine() && ctx.me >= 0 ? 'Your move, ' + who(s.turn) : who(s.turn) + ' to play');
    }
    function stats(){
      k.stats([['Move', s.mv], ['Black took', s.cap[0]], ['White took', s.cap[1]], ['Komi', s.komi]]);
    }
    function pondering(){
      clearTimeout(tm);
      if (!s || s.over || ctx.me > 0) return;
      const pl = ctx.players[s.turn]; if (!pl || !pl.bot || s.mv >= maxMoves(s.n)) return;
      const d = Math.round(+pl.diff); const diff = d >= 1 && d <= 5 ? d : 3;
      if (diff < 4 || s.pass) return;
      const job = getJob(s, s.turn, diff);
      (function pump(){ if (job.done()) return; job.step(7); tm = setTimeout(pump, 6); })();
    }

    ctx.onState((next, prev) => {
      const had = s; s = next; sel = -1; hover = -1;
      if (prev && next.seq !== prev.seq) {
        if (next.last && next.last.at >= 0) {
          anims.push({ kind: 'put', at: next.last.at, t0: performance.now() });
          next.last.caps.forEach(i => anims.push({ kind: 'cap', at: i, col: 3 - (next.last.p + 1), t0: performance.now() }));
          ctx.sfx(next.last.caps.length ? 'pop' : 'place');
        } else if (next.last) ctx.sfx('tap');
      } else if (had && next.un && had.un && next.un.length < had.un.length) ctx.sfx('whoosh');
      anims = anims.filter(a => a.t0 > performance.now() - 400);
      stats(); note(); paintButtons(); c.redraw(); kick();
      pondering();
    });
    return { destroy(){ clearTimeout(tm); cancelAnimationFrame(raf); c.destroy(); k.destroy(); wrap.remove(); } };
  }

  const G = {
    id: 'go', title: 'Go', tagline: 'Surround stones, claim the board', cat: 'classic', kind: 'turn', look: 'paper', pace: 700,
    players: { min: 2, max: 2 }, modes: ['ai', 'local', 'party'],
    how: 'Take turns placing stones on the points. Surround a stone or group so it has no empty neighbors and it is captured. You may not retake a ko right away. When both players pass, area is counted: stones plus the empty points only you surround. White gets komi. Black plays first, handicap stones go to Black.',
    colors: ['#c9a96a', '#3a2e17'],
    options: [
      { id: 'size', label: 'Board', hint: 'Smaller boards play faster', type: 'select', choices: [{ v: 9, label: '9 x 9' }, { v: 13, label: '13 x 13' }, { v: 19, label: '19 x 19' }], default: 9 },
      { id: 'handicap', label: 'Handicap', hint: 'Extra Black stones, White moves first', type: 'select', choices: [{ v: 0, label: 'None' }, { v: 2, label: '2 stones' }, { v: 3, label: '3 stones' }, { v: 4, label: '4 stones' }, { v: 5, label: '5 stones' }, { v: 6, label: '6 stones' }, { v: 7, label: '7 stones' }, { v: 8, label: '8 stones' }, { v: 9, label: '9 stones' }], default: 0 },
      { id: 'hints', label: 'Move hints', hint: 'Show a ghost stone where you will play, or a cross when the move is not allowed', type: 'toggle', default: true },
      { id: 'ko', label: 'Mark ko point', hint: 'Show the point you may not retake right away', type: 'toggle', default: true },
      { id: 'lastmark', label: 'Mark the last move', hint: 'Draw a ring on the stone just played', type: 'toggle', default: false },
      { id: 'undo', label: 'Allow undo vs computer', hint: 'Take back moves when playing the computer', type: 'toggle', default: true },
      { id: 'scoring', label: 'Dead stones', hint: 'Automatic removes stones that cannot live. Strict counts the board as it stands', type: 'select', choices: [{ v: 'auto', label: 'Automatic' }, { v: 'strict', label: 'Strict' }], default: 'auto' }
    ],
    cover(){
      const P = 66, o = 70;
      let lines = '';
      for (let i = 0; i < 7; i++) lines += `<path d="M${o} ${o + i * P}H${o + 6 * P}M${o + i * P} ${o}V${o + 6 * P}" stroke="#1a1a1a" stroke-width="4"/>`;
      const st = (x, y, w) => `<circle cx="${o + x * P}" cy="${o + y * P}" r="29" fill="${w ? '#faf8f3' : '#1a1a1a'}" stroke="#1a1a1a" stroke-width="5"/>`;
      return `<svg viewBox="0 0 512 512"><rect width="512" height="512" fill="#faf8f3"/><rect x="22" y="22" width="468" height="468" rx="6" fill="#efe3c1" stroke="#1a1a1a" stroke-width="6"/><g transform="translate(23 23) scale(.95)">${lines}` +
        st(2, 1, 0) + st(3, 1, 1) + st(1, 2, 0) + st(2, 2, 1) + st(3, 2, 0) + st(4, 2, 1) + st(2, 3, 0) + st(3, 3, 1) + st(4, 3, 0) + st(3, 4, 0) + st(4, 4, 1) + st(5, 4, 0) + st(1, 4, 1) + st(2, 4, 1) +
        `<circle cx="${o + 4 * P}" cy="${o + 4 * P}" r="14" fill="none" stroke="#c4503e" stroke-width="6"/></g></svg>`;
    },
    init, action, result, ai, mount,
    _: { nbrs, tryMove, owners, area, toBoard, fromBoard, handicap, whyNot, deadChains, chain, isEye, getCaps: () => Array.from(CAPL.subarray(0, CAPN)) }
  };
  withUndo(G);
  A.register(G);
})();
