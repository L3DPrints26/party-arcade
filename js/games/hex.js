/* Hex: 11x11 board. Red joins top to bottom, Blue joins left to right. Optional swap rule. Five computer levels. */
(function(){
  'use strict';
  const A = Arcade;
  const NAMES = ['Red', 'Blue'], COL = ['#c4503e', '#3b6ea8'];

  /* ---------- rules ---------- */
  const NBC = {};
  function nbrs(n){
    if (NBC[n]) return NBC[n];
    const a = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const l = [];
      [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, 1], [1, -1]].forEach(([dr, dc]) => { const R = r + dr, C = c + dc; if (R >= 0 && C >= 0 && R < n && C < n) l.push(R * n + C); });
      a.push(l);
    }
    return NBC[n] = a;
  }
  // winning chain for player p (0 red: top to bottom, 1 blue: left to right) or null
  function connected(b, n, p){
    const nb = nbrs(n), col = p + 1, prev = new Int16Array(n * n).fill(-2), q = [];
    for (let i = 0; i < n; i++) { const s = p === 0 ? i : i * n; if (b[s] === col) { prev[s] = -1; q.push(s); } }
    for (let h = 0; h < q.length; h++) {
      const x = q[h];
      if (p === 0 ? (x / n | 0) === n - 1 : x % n === n - 1) { const path = []; for (let y = x; y >= 0; y = prev[y]) path.push(y); return path; }
      const l = nb[x];
      for (let k = 0; k < l.length; k++) { const y = l[k]; if (b[y] === col && prev[y] === -2) { prev[y] = x; q.push(y); } }
    }
    return null;
  }
  const toBoard = str => { const b = new Int8Array(str.length); for (let i = 0; i < b.length; i++) b[i] = str.charCodeAt(i) - 48; return b; };
  const fromBoard = b => { let s = ''; for (let i = 0; i < b.length; i++) s += b[i]; return s; };
  function init(players, opts){
    opts = opts || {};
    const n = [7, 9, 11, 13].includes(+opts.size) ? +opts.size : 11;
    return { n, b: '0'.repeat(n * n), turn: 0, swap: opts.swap !== false, mv: 0, last: null, over: false, win: null, path: [], seq: 0 };
  }
  const canSwap = s => s.swap && s.mv === 1 && !s.over && s.turn === 1;
  function action(s, p, a){
    if (!a || s.over || p !== s.turn) return null;
    const n = s.n;
    if (a.k === 'swap') {
      if (!canSwap(s)) return null;
      const b = toBoard(s.b), i = s.last.at, r = (i / n) | 0, c = i % n, j = c * n + r;
      b[i] = 0; b[j] = 2;
      s.b = fromBoard(b); s.last = { p, at: j, swap: true }; s.mv++; s.turn = 0; s.seq++;
      return s;
    }
    if (a.k !== 'play' || !Number.isInteger(a.at) || a.at < 0 || a.at >= n * n || s.b.charCodeAt(a.at) !== 48) return null;
    s.b = s.b.slice(0, a.at) + (p + 1) + s.b.slice(a.at + 1);
    s.last = { p, at: a.at }; s.mv++; s.seq++;
    const path = connected(toBoard(s.b), n, p);
    if (path) { s.over = true; s.win = p; s.path = path; } else s.turn = 1 - p;
    return s;
  }
  function result(s){
    if (!s.over) return null;
    return { winner: s.win, draw: false, text: NAMES[s.win] + ' connects ' + (s.win === 0 ? 'top to bottom' : 'left to right') };
  }
  const edge = (n, i) => Math.min(i % n, (i / n) | 0, n - 1 - (i % n), n - 1 - ((i / n) | 0));

  /* ---------- computer ---------- */
  // fewest empty cells still needed to join the player's two sides (opponent stones block)
  function need(b, n, p){
    const nb = nbrs(n), col = p + 1, opp = 3 - col, d = new Int16Array(n * n).fill(999), q = [];
    // 0-1 BFS with a deque built from two arrays
    let cur = [], nxt = [];
    for (let i = 0; i < n; i++) { const s = p === 0 ? i : i * n; if (b[s] === opp) continue; d[s] = b[s] === col ? 0 : 1; (d[s] ? nxt : cur).push(s); }
    void q;
    let lvl = 0, best = 999;
    while (cur.length || nxt.length) {
      if (!cur.length) { cur = nxt; nxt = []; lvl++; }
      const x = cur.pop();
      if (d[x] !== lvl) { if (d[x] < lvl) continue; }
      const end = p === 0 ? (x / n | 0) === n - 1 : x % n === n - 1;
      if (end) { best = Math.min(best, d[x]); if (best <= lvl) return best; }
      const l = nb[x];
      for (let k = 0; k < l.length; k++) {
        const y = l[k]; if (b[y] === opp) continue;
        const w = d[x] + (b[y] === col ? 0 : 1);
        if (w < d[y]) { d[y] = w; (b[y] === col ? cur : nxt).push(y); }
      }
    }
    return best;
  }
  function greedy(s, p, level){
    const n = s.n, b = toBoard(s.b), N = n * n; let best = -1, bs = -1e9;
    const mid = (n - 1) / 2;
    for (let i = 0; i < N; i++) {
      if (b[i]) continue;
      b[i] = p + 1;
      const mine = need(b, n, p), his = need(b, n, 1 - p);
      b[i] = 0;
      let sc = (his - mine) * 3 - (Math.abs((i % n) - mid) + Math.abs(((i / n) | 0) - mid)) * .08 + Math.random() * (level === 2 ? 8 : 5.5);
      if (level === 2 && Math.random() < .25) sc = Math.random() * 6;
      if (sc > bs) { bs = sc; best = i; }
    }
    return best;
  }
  function randomMove(s){
    const n = s.n, b = s.b, free = [];
    for (let i = 0; i < n * n; i++) if (b.charCodeAt(i) === 48) free.push(i);
    const near = free.filter(i => { for (const q of nbrs(n)[i]) if (b.charCodeAt(q) !== 48) return true; return false; });
    const pool = near.length && Math.random() < .7 ? near : free;
    return pool[(Math.random() * pool.length) | 0];
  }
  const PLAYOUTS = [0, 0, 0, 0, 700, 2600], CAP_MS = [0, 0, 0, 0, 450, 900];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  // random fill of the empty cells; the player to move gets the first half. Returns true if red wins.
  function playout(b, n, toMove){
    const free = [];
    for (let i = 0; i < b.length; i++) if (!b[i]) free.push(i);
    shuffle(free);
    const half = (free.length + 1) >> 1;
    for (let k = 0; k < free.length; k++) b[free[k]] = (k < half) === (toMove === 0) ? 1 : 2;
    return !!connected(b, n, 0);
  }
  function mctsJob(s, p, diff, budget){
    const n = s.n, N = n * n, base = toBoard(s.b), mid = (n - 1) / 2;
    const scale = n >= 13 ? .55 : n === 11 ? 1 : n === 9 ? 1.4 : 2;
    const target = Math.max(8, Math.round(PLAYOUTS[diff] * scale * (budget || 1))), capMs = budget ? 1e9 : CAP_MS[diff];
    const mk = (mv, parent, mover, b) => ({ mv, parent, mover, b, kids: [], untried: null, w: 0, v: 0 });
    const root = mk(-1, null, 1 - p, base);
    let iters = 0, spent = 0, finished = false;
    const order = b => {
      const out = [];
      for (let i = 0; i < N; i++) if (!b[i]) {
        let near = 0; for (const q of nbrs(n)[i]) if (b[q]) near++;
        out.push([i, -(Math.abs((i % n) - mid) + Math.abs(((i / n) | 0) - mid)) * .12 + near * .5 + Math.random() * .3]);
      }
      return out.sort((x, y) => x[1] - y[1]).map(x => x[0]);   // best candidate last, so pop() takes it first
    };
    const rootOrder = () => {
      const b = base.slice(), out = [];
      for (let i = 0; i < N; i++) if (!b[i]) { b[i] = p + 1; out.push([i, (need(b, n, 1 - p) - need(b, n, p)) * 3 - (Math.abs((i % n) - mid) + Math.abs(((i / n) | 0) - mid)) * .08]); b[i] = 0; }
      return out.sort((x, y) => x[1] - y[1]).slice(-14).map(x => x[0]);
    };
    function iterate(){
      let node = root;
      for (;;) {
        const mover = 1 - node.mover;
        if (!node.untried) node.untried = node === root ? rootOrder() : order(node.b).slice(-16);
        if (node.untried.length) {
          const mv = node.untried.pop(), t = node.b.slice(); t[mv] = mover + 1;
          const child = mk(mv, node, mover, t); node.kids.push(child); node = child; break;
        }
        if (!node.kids.length) break;
        let best = null, bv = -1; const lg = Math.log(node.v + 1);
        for (const kid of node.kids) { const u = kid.w / kid.v + .55 * Math.sqrt(lg / kid.v); if (u > bv) { bv = u; best = kid; } }
        node = best;
        if (connected(node.b, n, node.mover)) break;
      }
      const red = connected(node.b, n, 0) ? true : connected(node.b, n, 1) ? false : playout(node.b.slice(), n, 1 - node.mover);
      for (let q = node; q; q = q.parent) { q.v++; if ((q.mover === 0) === red) q.w++; }
    }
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
      result(){
        while (!finished) job.step(50);
        let best = root.kids[0];
        for (const k of root.kids) if (k.v > best.v) best = k;
        return best.mv;
      }
    };
    return job;
  }
  let JOB = null;
  function getJob(s, p, diff, budget){
    const key = s.b + '|' + s.turn + '|' + diff + '|' + (budget || 0);
    if (!JOB || JOB.key !== key) JOB = { key, job: mctsJob(s, p, diff, budget) };
    return JOB.job;
  }
  function ai(s, p, diff, budget){
    if (s.over || s.turn !== p) return null;
    diff = diff || 3;
    if (canSwap(s)) {
      // take over a strong opening, leave a weak one
      const e = edge(s.n, s.last.at);
      if (diff >= 3 ? e >= 2 : Math.random() < .35) return { k: 'swap' };
    }
    if (s.mv === 0 && s.swap && diff >= 3) {
      const n = s.n, pool = [];
      for (let i = 0; i < n * n; i++) if (edge(n, i) <= 1 && edge(n, i) >= (diff >= 4 ? 1 : 0)) pool.push(i);
      return { k: 'play', at: pool[(Math.random() * pool.length) | 0] };
    }
    if (diff === 1) return { k: 'play', at: randomMove(s) };
    if (diff <= 3) return { k: 'play', at: greedy(s, p, diff) };
    return { k: 'play', at: getJob(s, p, diff, budget).result() };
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
        const back = JSON.parse(s.un.pop()); back.un = s.un; return back;
      }
      const un = s.un;
      if (!un || p !== s.hu) return a0.call(this, s, p, a);
      delete s.un; const snap = JSON.stringify(s); s.un = un;
      const out = a0.call(this, s, p, a);
      if (out) { out.un = un; un.push(snap); if (un.length > 12) un.shift(); }
      return out;
    };
  }

  /* ---------- view ---------- */
  A.css(`.g-hex .kit-stage{padding:6px}.g-hex .kit-note{min-height:22px}`);
  function mount(el, ctx){
    const O = ctx.opts || {};
    const K = A.kit, wrap = document.createElement('div');
    wrap.className = 'g-hex'; wrap.style.cssText = 'position:absolute;inset:0'; el.append(wrap);
    const k = K.frame(wrap);
    let s = null, sel = -1, hover = -1, anims = [], raf = 0, tm = 0;
    const mine = () => !!s && !s.over && ctx.isMine(s.turn) && !(ctx.players[s.turn] && ctx.players[s.turn].bot);
    const SQ = Math.sqrt(3);
    function geo(w, h){
      const n = s.n, pad = 6, sw = (w - pad * 2) / (SQ * (n + (n - 1) / 2) + 1.2), sh = (h - pad * 2) / (1.5 * (n - 1) + 2 + 1.2), r = Math.min(sw, sh);
      const W = r * SQ * (n + (n - 1) / 2), H = r * (1.5 * (n - 1) + 2);
      return { n, r, x0: (w - W) / 2 + r * SQ / 2, y0: (h - H) / 2 + r, W, H };
    }
    const ctr = (gm, i) => { const row = (i / gm.n) | 0, col = i % gm.n; return [gm.x0 + gm.r * SQ * (col + row / 2), gm.y0 + gm.r * 1.5 * row]; };
    const hexPath = (g, x, y, r) => { g.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3 + Math.PI / 6; g.lineTo(x + r * Math.cos(a - Math.PI / 6), y + r * Math.sin(a - Math.PI / 6)); } g.closePath(); };
    const c = K.canvas(k.stage, draw);
    function draw(g, w, h){
      g.clearRect(0, 0, w, h);
      if (!s) return;
      const gm = geo(w, h), n = gm.n, r = gm.r, now = performance.now();
      // side bands
      const band = (col, pts) => { g.fillStyle = col; g.strokeStyle = '#1a1a1a'; g.lineWidth = 1.5; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); g.stroke(); };
      const tl = ctr(gm, 0), tr = ctr(gm, n - 1), bl = ctr(gm, n * (n - 1)), br = ctr(gm, n * n - 1), e = r * 2.1, hw = r * SQ / 2;
      band(COL[0], [[tl[0] - hw, tl[1] - r * .5 - e * .2], [tr[0] + hw, tr[1] - r * .5 - e * .2], [tr[0] + hw, tr[1] - r * .5], [tl[0] - hw, tl[1] - r * .5]]);
      band(COL[0], [[bl[0] - hw, bl[1] + r * .5], [br[0] + hw, br[1] + r * .5], [br[0] + hw, br[1] + r * .5 + e * .2], [bl[0] - hw, bl[1] + r * .5 + e * .2]]);
      band(COL[1], [[tl[0] - hw - e * .2, tl[1] - r * .5], [tl[0] - hw, tl[1] - r * .5], [bl[0] - hw, bl[1] + r * .5], [bl[0] - hw - e * .2, bl[1] + r * .5]]);
      band(COL[1], [[tr[0] + hw, tr[1] - r * .5], [tr[0] + hw + e * .2, tr[1] - r * .5], [br[0] + hw + e * .2, br[1] + r * .5], [br[0] + hw, br[1] + r * .5]]);
      const path = new Set(s.path || []);
      for (let i = 0; i < n * n; i++) {
        const [x, y] = ctr(gm, i), v = s.b.charCodeAt(i) - 48;
        hexPath(g, x, y, r * 1.0);
        g.fillStyle = '#fffdf8'; g.fill(); g.strokeStyle = '#1a1a1a'; g.lineWidth = 1; g.stroke();
        if (v) {
          let rad = r * .66, al = 1;
          const an = anims.find(a => a.at === i);
          if (an) { const t = Math.min(1, (now - an.t0) / 160); rad = r * (.4 + .26 * t); al = .4 + .6 * t; if (t >= 1) an.done = true; }
          g.globalAlpha = al; g.fillStyle = COL[v - 1]; g.strokeStyle = '#1a1a1a'; g.lineWidth = 1.6;
          g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); g.stroke(); g.globalAlpha = 1;
          if (path.has(i)) { g.strokeStyle = '#faf8f3'; g.lineWidth = 2.2; g.beginPath(); g.arc(x, y, rad * .55, 0, 7); g.stroke(); }
        }
      }
      if (O.lastmark === true && s.last) { const [x, y] = ctr(gm, s.last.at); g.fillStyle = '#faf8f3'; g.strokeStyle = '#1a1a1a'; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, r * .2, 0, 7); g.fill(); g.stroke(); }
      const aim = sel >= 0 ? sel : hover;
      if (O.hints !== false && aim >= 0 && mine() && s.b.charCodeAt(aim) === 48) { const [x, y] = ctr(gm, aim); g.globalAlpha = .5; g.fillStyle = COL[s.turn]; g.strokeStyle = '#1a1a1a'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r * .62, 0, 7); g.fill(); g.stroke(); g.globalAlpha = 1; }
    }
    function loop(){ anims = anims.filter(a => !a.done); c.redraw(); raf = anims.length ? requestAnimationFrame(loop) : 0; }
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    function cellAt(e){
      const p = c.point(e), gm = geo(c.w, c.h);
      let best = -1, bd = 1e9;
      for (let i = 0; i < gm.n * gm.n; i++) { const [x, y] = ctr(gm, i), d = (x - p.x) ** 2 + (y - p.y) ** 2; if (d < bd) { bd = d; best = i; } }
      return bd <= (gm.r * 1.05) ** 2 ? best : -1;
    }
    function play(i){ sel = -1; hover = -1; ctx.send({ k: 'play', at: i }); }
    c.el.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || !mine()) return; const i = cellAt(e); if (i !== hover) { hover = i; c.redraw(); } });
    c.el.addEventListener('pointerleave', () => { hover = -1; c.redraw(); });
    c.el.addEventListener('pointerdown', e => {
      if (!mine()) return;
      const i = cellAt(e); if (i < 0 || s.b.charCodeAt(i) !== 48) return;
      if (e.pointerType === 'mouse' || sel === i) return play(i);
      sel = i; ctx.sfx('tap'); k.note('Tap again to place here'); paintButtons(); c.redraw();
    });
    function paintButtons(){
      if (!s || s.over) { k.buttons([]); return; }
      const list = [];
      if (sel >= 0) list.push({ label: 'Place here', primary: true, onClick: () => play(sel) });
      if (canSwap(s) && mine()) list.push({ label: 'Swap sides', primary: sel < 0, onClick: () => ctx.send({ k: 'swap' }) });
      if (s.un) list.push({ label: 'Undo', disabled: !(s.un.length && mine()), onClick: () => ctx.send({ k: 'undo' }) });
      k.buttons(list);
    }
    function note(){
      if (s.over) return k.note(result(s).text);
      const bot = ctx.players[s.turn] && ctx.players[s.turn].bot, goal = s.turn === 0 ? 'top to bottom' : 'left to right';
      if (bot) return k.note(NAMES[s.turn] + ' is thinking');
      if (canSwap(s) && mine()) return k.note('Swap to take over Red\'s first move, or play on');
      k.note((mine() && ctx.me >= 0 ? 'Your move, ' : '') + NAMES[s.turn] + (mine() && ctx.me >= 0 ? '' : ' to play') + ', ' + goal);
    }
    function pondering(){
      clearTimeout(tm);
      if (!s || s.over || ctx.me > 0) return;
      const pl = ctx.players[s.turn]; if (!pl || !pl.bot) return;
      const d = Math.round(+pl.diff), diff = d >= 1 && d <= 5 ? d : 3;
      if (diff < 4 || canSwap(s) || s.mv === 0) return;
      const job = getJob(s, s.turn, diff);
      (function pump(){ if (job.done()) return; job.step(7); tm = setTimeout(pump, 6); })();
    }
    ctx.onState((next, prev) => {
      s = next; sel = -1; hover = -1;
      if (prev && next.seq !== prev.seq && next.last) { anims.push({ at: next.last.at, t0: performance.now() }); ctx.sfx(next.last.swap ? 'whoosh' : 'place'); }
      k.stats([['Stones', s.b.length - (s.b.match(/0/g) || []).length], ['Red', 'top-bottom'], ['Blue', 'left-right']]);
      note(); paintButtons(); c.redraw(); kick(); pondering();
    });
    return { destroy(){ clearTimeout(tm); cancelAnimationFrame(raf); c.destroy(); k.destroy(); wrap.remove(); } };
  }

  const G = {
    id: 'hex', title: 'Hex', tagline: 'Join your two sides first', cat: 'classic', kind: 'turn', look: 'paper', pace: 700,
    players: { min: 2, max: 2 }, modes: ['ai', 'local', 'party'],
    how: 'Red joins the top and bottom edges, Blue joins the left and right edges. Take turns placing one stone on any empty cell. Stones never move. Someone always wins. With the swap rule, Blue may take over the first stone instead of moving.',
    colors: ['#c4503e', '#3b6ea8'],
    options: [
      { id: 'swap', label: 'Swap rule', hint: 'After Red\'s first move, Blue may swap sides. Keeps the first move fair', type: 'toggle', default: true },
      { id: 'hints', label: 'Placement preview', hint: 'Show a ghost stone where you are about to play', type: 'toggle', default: true },
      { id: 'lastmark', label: 'Mark the last move', hint: 'Put a dot on the stone just placed', type: 'toggle', default: false },
      { id: 'undo', label: 'Allow undo vs computer', hint: 'Take back moves when playing the computer', type: 'toggle', default: true },
      { id: 'size', label: 'Board', hint: '11 x 11 is the standard size', type: 'select', choices: [{ v: 7, label: '7 x 7' }, { v: 9, label: '9 x 9' }, { v: 11, label: '11 x 11' }, { v: 13, label: '13 x 13' }], default: 11 }
    ],
    cover(){
      const R = 33, SQ3 = Math.sqrt(3), cell = (r, c, v) => {
        const x = 118 + R * SQ3 * (c + r / 2), y = 130 + R * 1.5 * r;
        const pts = [0, 1, 2, 3, 4, 5].map(k => { const a = Math.PI / 3 * k - Math.PI / 6 + Math.PI / 3; return (x + R * Math.cos(a)).toFixed(1) + ',' + (y + R * Math.sin(a)).toFixed(1); }).join(' ');
        return `<polygon points="${pts}" fill="#fffdf8" stroke="#1a1a1a" stroke-width="3"/>` + (v ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${R * .62}" fill="${v === 1 ? '#c4503e' : '#3b6ea8'}" stroke="#1a1a1a" stroke-width="4"/>` : '');
      };
      let g = '';
      const stones = { '0,2': 1, '1,2': 1, '2,1': 1, '3,1': 1, '4,0': 1, '1,3': 2, '2,3': 2, '3,3': 2, '2,4': 2, '4,2': 2 };
      for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) g += cell(r, c, stones[r + ',' + c] || 0);
      return `<svg viewBox="0 0 512 512"><rect width="512" height="512" fill="#faf8f3"/>` +
        `<path d="M70 70L450 70L440 100L80 100Z" fill="#c4503e" stroke="#1a1a1a" stroke-width="5" transform="translate(30 -6)"/><path d="M60 400L400 400L390 430L50 430Z" fill="#c4503e" stroke="#1a1a1a" stroke-width="5" transform="translate(60 40)"/>` + `<g transform="translate(40 40)">${g}</g></svg>`;
    },
    init, action, result, ai, mount,
    _: { connected, need, nbrs, toBoard, fromBoard, canSwap }
  };
  withUndo(G);
  A.register(G);
})();
