/* Block Claim: place all 21 shapes by touching your own at corners only. 2 to 4 players, five computer levels. */
(function(){
  'use strict';
  const A = Arcade;
  const CNAME = ['Blue', 'Yellow', 'Red', 'Green'], CCOL = ['#3b6ea8', '#e3b23c', '#c4503e', '#4d8a5c'];
  const RAW = ['#', '##', '###', '#./##', '####', '###/#..', '###/.#.', '##./.##', '##/##',
    '.##/##./.#.', '#####', '####/#...', '.###/##..', '##/##/#.', '###/.#./.#.', '#.#/###', '#../#../###', '#../##./.##', '.#./###/.#.', '####/.#..', '##./.#./.##'];
  const norm = cells => { const mx = Math.min(...cells.map(c => c[0])), my = Math.min(...cells.map(c => c[1])); return cells.map(c => [c[0] - mx, c[1] - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]); };
  const key = cells => cells.map(c => c.join(',')).join(';');
  const rot = cells => norm(cells.map(([x, y]) => [-y, x]));
  const flip = cells => norm(cells.map(([x, y]) => [-x, y]));
  const PIECES = RAW.map(r => {
    const cells = []; r.split('/').forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') cells.push([x, y]); }));
    const forms = [], seen = new Set();
    let c = norm(cells);
    for (let f = 0; f < 2; f++) { for (let i = 0; i < 4; i++) { const k = key(c); if (!seen.has(k)) { seen.add(k); forms.push(c); } c = rot(c); } c = flip(c); }
    return { size: cells.length, forms, idx: new Map(forms.map((f, i) => [key(f), i])) };
  });
  const TOTAL = PIECES.reduce((a, p) => a + p.size, 0);   // 89

  /* ---------- setup ---------- */
  const ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]], DIAG = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
  function setup(np, opts){
    const classic = (opts && opts.board === 'classic') || np > 2, n = classic ? 20 : 14;
    const corners = [[0, 0], [n - 1, 0], [n - 1, n - 1], [0, n - 1]];
    const starts = classic ? (np === 2 ? [corners[0], corners[2]] : corners.slice(0, np)) : [[4, 4], [9, 9]];
    return { n, starts };
  }
  function init(players, opts){
    const np = Math.max(2, Math.min(4, players.length)), { n, starts } = setup(np, opts);
    return { np, n, b: '0'.repeat(n * n), starts, used: Array.from({ length: np }, () => Array(PIECES.length).fill(0)), out: Array(np).fill(false), mono: Array(np).fill(false), turn: (opts && opts.first === 'random') ? Math.floor(Math.random() * np) : 0, last: null, over: false, scores: null, seq: 0 };
  }
  const colorOf = (np, p) => np === 2 ? (p ? 2 : 0) : p;
  const left = (s, p) => PIECES.reduce((a, pc, i) => a + (s.used[p][i] ? 0 : pc.size), 0);
  const cellsOf = (pc, f, x, y) => PIECES[pc].forms[f].map(([cx, cy]) => [cx + x, cy + y]);
  const firstMove = (s, p) => s.used[p].every(v => !v);
  // can this piece go here? returns true when every rule holds
  function fits(s, b, p, cells){
    const n = s.n, own = p + 1;
    let touch = false;
    const first = firstMove(s, p);
    for (const [x, y] of cells) {
      if (x < 0 || y < 0 || x >= n || y >= n || b[y * n + x] !== 48) return false;
      for (const [dx, dy] of ORTH) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < n && Y < n && b[Y * n + X] === 48 + own) return false; }
      if (first) { if (x === s.starts[p][0] && y === s.starts[p][1]) touch = true; }
      else for (const [dx, dy] of DIAG) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < n && Y < n && b[Y * n + X] === 48 + own) touch = true; }
    }
    return touch;
  }
  const bytes = s => { const a = new Uint8Array(s.b.length); for (let i = 0; i < a.length; i++) a[i] = s.b.charCodeAt(i); return a; };
  // cells where a new piece of p may touch (free corners, or the start square)
  function anchors(s, b, p){
    const n = s.n, own = p + 1, out = [];
    if (firstMove(s, p)) return b[s.starts[p][1] * n + s.starts[p][0]] === 48 ? [s.starts[p]] : [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (b[y * n + x] !== 48) continue;
      let ok = false, bad = false;
      for (const [dx, dy] of ORTH) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < n && Y < n && b[Y * n + X] === 48 + own) bad = true; }
      if (bad) continue;
      for (const [dx, dy] of DIAG) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < n && Y < n && b[Y * n + X] === 48 + own) ok = true; }
      if (ok) out.push([x, y]);
    }
    return out;
  }
  // all legal placements: [{ pc, f, x, y, cells }]
  function placements(s, p, b, only){
    b = b || bytes(s);
    const out = [], seen = new Set(), anc = anchors(s, b, p);
    if (!anc.length) return out;
    for (let pc = 0; pc < PIECES.length; pc++) {
      if (s.used[p][pc] || (only != null && only !== pc)) continue;
      PIECES[pc].forms.forEach((form, f) => {
        for (const [ax, ay] of anc) for (const [cx, cy] of form) {
          const x = ax - cx, y = ay - cy, k = pc + ',' + f + ',' + x + ',' + y;
          if (seen.has(k)) continue; seen.add(k);
          const cells = form.map(([qx, qy]) => [qx + x, qy + y]);
          if (fits(s, b, p, cells)) out.push({ pc, f, x, y, cells });
        }
      });
    }
    return out;
  }
  const canMove = (s, p) => {
    const b = bytes(s), anc = anchors(s, b, p);
    if (!anc.length) return false;
    for (let pc = 0; pc < PIECES.length; pc++) {
      if (s.used[p][pc]) continue;
      for (let f = 0; f < PIECES[pc].forms.length; f++) for (const [ax, ay] of anc) for (const [cx, cy] of PIECES[pc].forms[f]) if (fits(s, b, p, PIECES[pc].forms[f].map(([qx, qy]) => [qx + ax - cx, qy + ay - cy]))) return true;
    }
    return false;
  };
  function score(s){
    return s.used.map((u, p) => {
      const l = left(s, p);
      return -l + (l === 0 ? 15 + (s.mono[p] ? 5 : 0) : 0);
    });
  }
  function advance(s, from){
    for (let k = 1; k <= s.np; k++) {
      const q = (from + k) % s.np;
      if (s.out[q]) continue;
      if (canMove(s, q)) { s.turn = q; return; }
      s.out[q] = true;
    }
    s.over = true; s.scores = score(s);
  }
  function action(s, p, a){
    if (!a || s.over || p !== s.turn || a.k !== 'place') return null;
    const { pc, f, x, y } = a;
    if (!Number.isInteger(pc) || pc < 0 || pc >= PIECES.length || s.used[p][pc] || !Number.isInteger(f) || f < 0 || f >= PIECES[pc].forms.length || !Number.isInteger(x) || !Number.isInteger(y)) return null;
    const cells = cellsOf(pc, f, x, y), b = bytes(s);
    if (!fits(s, b, p, cells)) return null;
    cells.forEach(([cx, cy]) => { b[cy * s.n + cx] = 49 + p; });
    s.b = String.fromCharCode.apply(null, b);
    s.used[p][pc] = 1; s.mono[p] = pc === 0; s.last = { p, pc, cells }; s.seq++;
    if (!left(s, p)) s.out[p] = true;
    advance(s, p);
    return s;
  }
  function result(s){
    if (!s.over) return null;
    const top = Math.max(...s.scores), win = s.scores.map((v, i) => v === top ? i : -1).filter(i => i >= 0);
    const text = win.length === 1 ? CNAME[colorOf(s.np, win[0])] + ' wins with ' + (left(s, win[0]) ? left(s, win[0]) + ' squares left' : 'every shape placed') : 'Tied with ' + (left(s, win[0]) || 'no') + ' squares left';
    return { winner: win.length === 1 ? win[0] : null, draw: win.length > 1, text, scores: s.scores };
  }

  /* ---------- computer ---------- */
  function evalMove(s, p, m, b, level){
    const n = s.n, mid = (n - 1) / 2;
    const size = PIECES[m.pc].size;
    let sc = size * (level >= 4 ? 3.2 : 3);
    // a corner anchor created for me, and enemy corners covered
    const nb = b.slice();
    m.cells.forEach(([x, y]) => { nb[y * n + x] = 49 + p; });
    let gain = 0, block = 0;
    const own = p + 1;
    const free = (x, y) => x >= 0 && y >= 0 && x < n && y < n && nb[y * n + x] === 48;
    m.cells.forEach(([x, y]) => {
      for (const [dx, dy] of DIAG) {
        const X = x + dx, Y = y + dy;
        if (!free(X, Y)) continue;
        let bad = false; for (const [ox, oy] of ORTH) { const qx = X + ox, qy = Y + oy; if (qx >= 0 && qy >= 0 && qx < n && qy < n && nb[qy * n + qx] === 48 + own) bad = true; }
        if (!bad && !(b[Y * n + X] !== 48)) gain++;
      }
      for (let q = 0; q < s.np; q++) { if (q === p) continue; for (const [dx, dy] of DIAG) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < n && Y < n && b[Y * n + X] === 49 + q) block++; } }
    });
    const cx = m.cells.reduce((a, c) => a + c[0], 0) / size, cy = m.cells.reduce((a, c) => a + c[1], 0) / size;
    const toMid = Math.abs(cx - mid) + Math.abs(cy - mid);
    const early = s.used[p].filter(v => v).length < 8;
    sc += (level >= 4 ? gain * 0.6 + block * 0.6 : 0) - toMid * (early ? .45 : .08);
    if (m.pc === 0 && left(s, p) > 1) sc -= 14;      // keep the single square for the end
    return sc;
  }
  function ai(s, p, diff, budget){
    if (s.over || s.turn !== p) return null;
    diff = diff || 3;
    const b = bytes(s), list = placements(s, p, b);
    if (!list.length) return null;
    const out = m => ({ k: 'place', pc: m.pc, f: m.f, x: m.x, y: m.y });
    if (diff === 1) {
      const small = Math.min(...list.map(m => PIECES[m.pc].size)), pool = Math.random() < .45 ? list.filter(m => PIECES[m.pc].size <= small + 1) : list;
      return out(pool[(Math.random() * pool.length) | 0]);
    }
    if (diff === 2) {
      const big = Math.max(...list.map(m => PIECES[m.pc].size)), pool = Math.random() < .85 ? list.filter(m => PIECES[m.pc].size >= big - 1) : list;
      return out(pool[(Math.random() * pool.length) | 0]);
    }
    const noise = diff === 3 ? 24 : diff === 4 ? 14 : 0.01;
    let ranked = list.map(m => ({ m, v: evalMove(s, p, m, b, diff) + Math.random() * noise })).sort((x, y) => y.v - x.v);
    if (diff >= 4) {
      // look at what the best few leave: my own options against the enemies'
      ranked = ranked.slice(0, Math.max(3, Math.round((diff >= 5 ? 30 : 3) * (budget || 1))));
      ranked.forEach(r => {
        const t = JSON.parse(JSON.stringify({ n: s.n, b: s.b, starts: s.starts, used: s.used, np: s.np }));
        r.m.cells.forEach(([x, y]) => { const i = y * t.n + x; t.b = t.b.slice(0, i) + String(p + 1) + t.b.slice(i + 1); });
        t.used[p][r.m.pc] = 1;
        const nb = bytes(t), mine = anchors(t, nb, p).length;
        let theirs = 0;
        for (let q = 0; q < t.np; q++) if (q !== p && !s.out[q]) theirs += anchors(t, nb, q).length;
        r.v += mine * 1.1 - theirs * .8 / Math.max(1, t.np - 1);
      });
      ranked.sort((x, y) => y.v - x.v);
    }
    return out(ranked[0].m);
  }

  /* ---------- undo against the computer ---------- */
  function withUndo(G){
    const i0 = G.init, a0 = G.action;
    G.init = function(players, opts){
      const s = i0.call(this, players, opts);
      if (players.length === 2 && players.filter(q => q.bot).length === 1 && !(opts && opts.undo === false)) { s.hu = players[0].bot ? 1 : 0; s.un = []; }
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
      if (out) { out.un = un; un.push(snap); if (un.length > 10) un.shift(); }
      return out;
    };
  }

  /* ---------- view ---------- */
  A.css(`
.g-block-claim .kit-stage{flex-direction:column;justify-content:flex-start;padding:6px 8px 0;gap:6px}
.g-block-claim .bc-board{flex:1;min-height:0;width:100%;display:flex;align-items:center;justify-content:center}
.g-block-claim .bc-tray{flex:none;width:100%;max-width:440px;display:flex;flex-wrap:wrap;gap:4px;justify-content:center;max-height:150px;overflow:auto}
.g-block-claim .bc-pc{width:44px;height:44px;padding:0;border:1.5px solid var(--line);border-radius:8px;background:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center}
.g-block-claim .bc-pc.on{border-color:var(--ink);background:#f0ecdf}
.g-block-claim .bc-pc.gone{opacity:.18;pointer-events:none}
.g-block-claim .kit-note{min-height:22px}`);
  function mount(el, ctx){
    const K = A.kit, wrap = document.createElement('div');
    wrap.className = 'g-block-claim'; wrap.style.cssText = 'position:absolute;inset:0'; el.append(wrap);
    const k = K.frame(wrap), O = ctx.opts || {};
    const boardBox = document.createElement('div'); boardBox.className = 'bc-board';
    const tray = document.createElement('div'); tray.className = 'bc-tray';
    k.stage.append(boardBox, tray);
    let s = null, cur = null, ghost = null, ok = false, anchorsCache = null, anims = [], raf = 0;
    const mine = () => !!s && !s.over && ctx.isMine(s.turn) && !(ctx.players[s.turn] && ctx.players[s.turn].bot);
    const col = p => CCOL[colorOf(s.np, p)];
    const c = K.canvas(boardBox, draw, 1);
    function draw(g, w, h){
      g.clearRect(0, 0, w, h);
      if (!s) return;
      const n = s.n, m = Math.min(w, h), u = m / n, ox = (w - m) / 2, oy = (h - m) / 2, now = performance.now();
      g.fillStyle = '#fffdf8'; g.fillRect(ox, oy, m, m);
      g.strokeStyle = '#d9d4c8'; g.lineWidth = 1; g.beginPath();
      for (let i = 1; i < n; i++) { g.moveTo(ox + i * u, oy); g.lineTo(ox + i * u, oy + m); g.moveTo(ox, oy + i * u); g.lineTo(ox + m, oy + i * u); }
      g.stroke();
      // start squares
      s.starts.forEach(([x, y], p) => { if (firstMove(s, p)) { g.strokeStyle = col(p); g.lineWidth = 2; g.setLineDash([4, 3]); g.strokeRect(ox + x * u + 2, oy + y * u + 2, u - 4, u - 4); g.setLineDash([]); } });
      const lastSet = new Set(s.last ? s.last.cells.map(c2 => c2[1] * n + c2[0]) : []);
      for (let i = 0; i < n * n; i++) {
        const v = s.b.charCodeAt(i) - 48; if (!v) continue;
        const x = i % n, y = (i / n) | 0;
        let inset = 1;
        if (lastSet.has(i)) { const an = anims[0]; if (an) { const t = Math.min(1, (now - an.t0) / 220); inset = 1 + (1 - t) * u * .3; } }
        g.fillStyle = col(v - 1); g.fillRect(ox + x * u + inset, oy + y * u + inset, u - inset * 2, u - inset * 2);
      }
      g.strokeStyle = '#1a1a1a'; g.lineWidth = 1.4;
      for (let i = 0; i < n * n; i++) {
        const v = s.b.charCodeAt(i) - 48; if (!v) continue;
        const x = i % n, y = (i / n) | 0;
        const same = (X, Y) => X >= 0 && Y >= 0 && X < n && Y < n && s.b.charCodeAt(Y * n + X) === 48 + v;
        g.beginPath();
        if (!same(x, y - 1)) { g.moveTo(ox + x * u, oy + y * u); g.lineTo(ox + (x + 1) * u, oy + y * u); }
        if (!same(x, y + 1)) { g.moveTo(ox + x * u, oy + (y + 1) * u); g.lineTo(ox + (x + 1) * u, oy + (y + 1) * u); }
        if (!same(x - 1, y)) { g.moveTo(ox + x * u, oy + y * u); g.lineTo(ox + x * u, oy + (y + 1) * u); }
        if (!same(x + 1, y)) { g.moveTo(ox + (x + 1) * u, oy + y * u); g.lineTo(ox + (x + 1) * u, oy + (y + 1) * u); }
        g.stroke();
      }
      // board frame
      g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.strokeRect(ox + 1, oy + 1, m - 2, m - 2);
      if (O.mark === true && s.last && !s.over) {
        // mark the last piece with a white dot in each square
        s.last.cells.forEach(([x, y]) => { g.fillStyle = '#faf8f3'; g.beginPath(); g.arc(ox + (x + .5) * u, oy + (y + .5) * u, u * .13, 0, 7); g.fill(); });
      }
      if (mine()) {
        // free corners the next piece may touch
        (O.hints === false ? [] : anchorsCache || []).forEach(([x, y]) => { g.fillStyle = col(s.turn); g.globalAlpha = .55; g.beginPath(); g.arc(ox + (x + .5) * u, oy + (y + .5) * u, u * .16, 0, 7); g.fill(); g.globalAlpha = 1; });
        if (ghost && cur != null) {
          const cells = cellsOf(cur.pc, cur.f, ghost.x, ghost.y);
          g.globalAlpha = .62; g.fillStyle = ok ? col(s.turn) : '#c4503e';
          cells.forEach(([x, y]) => { if (x >= 0 && y >= 0 && x < n && y < n) g.fillRect(ox + x * u + 1, oy + y * u + 1, u - 2, u - 2); });
          g.globalAlpha = 1; g.strokeStyle = '#1a1a1a'; g.lineWidth = 1.6;
          cells.forEach(([x, y]) => { if (x >= 0 && y >= 0 && x < n && y < n) g.strokeRect(ox + x * u + 1, oy + y * u + 1, u - 2, u - 2); });
        }
      }
      if (s.over && s.last) { /* nothing more */ }
    }
    function loop(){ anims = anims.filter(a => performance.now() - a.t0 < 240); c.redraw(); raf = anims.length ? requestAnimationFrame(loop) : 0; }
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    // pick the legal spot for the chosen piece that covers the tapped square (or the nearest one)
    function snap(cx, cy){
      const n = s.n, b = bytes(s), form = PIECES[cur.pc].forms[cur.f];
      let best = null, bd = 1e9;
      for (let y = cy - 5; y <= cy + 1; y++) for (let x = cx - 5; x <= cx + 1; x++) {
        const cells = form.map(([qx, qy]) => [qx + x, qy + y]);
        if (!fits(s, b, s.turn, cells)) continue;
        const mx = cells.reduce((a, q) => a + q[0], 0) / cells.length + .5, my = cells.reduce((a, q) => a + q[1], 0) / cells.length + .5;
        const d = Math.hypot(mx - cx - .5, my - cy - .5) + (cells.some(q => q[0] === cx && q[1] === cy) ? 0 : 3);
        if (d < bd) { bd = d; best = { x, y }; }
      }
      if (best && bd < 6) { ghost = best; ok = true; return; }
      // nothing legal here: show the piece centered on the tap in red
      const mxs = form.map(q => q[0]), mys = form.map(q => q[1]);
      ghost = { x: cx - Math.round((Math.max(...mxs) + 1) / 2) + 1, y: cy - Math.round((Math.max(...mys) + 1) / 2) + 1 }; ok = false;
      void n;
    }
    let drag = false;
    function cellOf(e){ const p = c.point(e), m = Math.min(c.w, c.h), u = m / s.n, ox = (c.w - m) / 2, oy = (c.h - m) / 2; return [Math.floor((p.x - ox) / u), Math.floor((p.y - oy) / u)]; }
    c.el.addEventListener('pointerdown', e => {
      if (!mine()) return;
      if (!cur) { k.note('Pick a shape below first'); ctx.sfx('bad'); return; }
      const [x, y] = cellOf(e); if (x < 0 || y < 0 || x >= s.n || y >= s.n) return;
      drag = true; c.el.setPointerCapture && c.el.setPointerCapture(e.pointerId);
      snap(x, y); ctx.sfx('tap'); paintButtons(); note(); c.redraw();
    });
    c.el.addEventListener('pointermove', e => { if (!drag || !mine() || !cur) return; const [x, y] = cellOf(e); if (x < 0 || y < 0 || x >= s.n || y >= s.n) return; snap(x, y); c.redraw(); paintButtons(); });
    const up = () => { drag = false; };
    c.el.addEventListener('pointerup', up); c.el.addEventListener('pointercancel', up);

    const pcBtns = PIECES.map((pc, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'bc-pc'; b.setAttribute('aria-label', 'Shape of ' + pc.size);
      const cs = 6.5, W = 5 * cs, svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + W); svg.setAttribute('width', 34); svg.setAttribute('height', 34);
      const f = pc.forms[0], w = Math.max(...f.map(q => q[0])) + 1, h = Math.max(...f.map(q => q[1])) + 1, ox = (W - w * cs) / 2, oy = (W - h * cs) / 2;
      f.forEach(([x, y]) => { const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); r.setAttribute('x', ox + x * cs); r.setAttribute('y', oy + y * cs); r.setAttribute('width', cs); r.setAttribute('height', cs); r.setAttribute('fill', '#1a1a1a'); r.setAttribute('stroke', '#faf8f3'); r.setAttribute('stroke-width', .6); svg.append(r); });
      b.append(svg);
      b.onclick = () => { if (!mine() || s.used[s.turn][i]) return; cur = cur && cur.pc === i ? null : { pc: i, f: 0 }; ghost = null; ctx.sfx('tap'); paintTray(); paintButtons(); note(); c.redraw(); };
      tray.append(b); return b;
    });
    function paintTray(){
      const p = mine() ? s.turn : (ctx.me >= 0 ? ctx.me : s.turn);
      pcBtns.forEach((b, i) => {
        b.classList.toggle('gone', !!s.used[p][i]);
        b.classList.toggle('on', !!cur && cur.pc === i);
        b.querySelectorAll('rect').forEach(r => r.setAttribute('fill', s.used[p][i] ? '#6f6b63' : col(p)));
        b.querySelectorAll('rect').forEach(r => r.setAttribute('stroke', '#1a1a1a'));
      });
    }
    function turnForm(kind){
      if (!cur) return;
      const pc = PIECES[cur.pc], f = pc.forms[cur.f], g2 = kind === 'rot' ? rot(f) : flip(f), nf = pc.idx.get(key(g2));
      cur.f = nf; if (ghost) { const b = bytes(s), cells = cellsOf(cur.pc, cur.f, ghost.x, ghost.y); ok = fits(s, b, s.turn, cells); if (!ok) snap(ghost.x + 1, ghost.y + 1); }
      ctx.sfx('tap'); c.redraw(); paintButtons();
    }
    function place(){
      if (!cur || !ghost || !ok) return;
      const a = { k: 'place', pc: cur.pc, f: cur.f, x: ghost.x, y: ghost.y };
      cur = null; ghost = null; ctx.send(a);
    }
    function paintButtons(){
      if (!s || s.over) { k.buttons([]); return; }
      const list = [], me = mine();
      list.push({ label: 'Rotate', disabled: !me || !cur, onClick: () => turnForm('rot') }, { label: 'Flip', disabled: !me || !cur, onClick: () => turnForm('flip') });
      list.push({ label: 'Place', primary: true, disabled: !(me && cur && ghost && ok), onClick: place });
      if (s.un) list.push({ label: 'Undo', disabled: !(me && s.un.length), onClick: () => ctx.send({ k: 'undo' }) });
      k.buttons(list);
    }
    function note(){
      if (s.over) { const r = result(s); return k.note(r.text); }
      const who = CNAME[colorOf(s.np, s.turn)], you = mine() && ctx.me >= 0;
      if (ctx.players[s.turn] && ctx.players[s.turn].bot) return k.note(who + ' is thinking');
      if (!mine()) return k.note(who + ' to play');
      if (!cur) return k.note((you ? 'Your move, ' + who + '. ' : who + ' to play. ') + (firstMove(s, s.turn) ? 'Cover your dashed start square' : 'Pick a shape'));
      if (!ghost) return k.note('Tap the board where it should go');
      k.note(ok ? 'Drag to adjust, then Place' : 'It must touch your own shapes at a corner only, and cover its start square first');
    }
    ctx.onState((next, prev) => {
      s = next;
      if (prev && next.seq !== prev.seq) {
        anims = [{ t0: performance.now() }];
        ctx.sfx('place');
        cur = null; ghost = null;
        if (prev.turn !== next.turn && next.last && next.last.p !== next.turn) { /* turn passed */ }
      }
      if (cur && s.used[s.turn][cur.pc]) cur = null;
      if (!mine()) { cur = null; ghost = null; }
      anchorsCache = mine() ? anchors(s, bytes(s), s.turn) : null;
      k.stats(Array.from({ length: s.np }, (_, p) => [CNAME[colorOf(s.np, p)], left(s, p)]));
      paintTray(); paintButtons(); note(); c.redraw(); kick();
    });
    return { destroy(){ cancelAnimationFrame(raf); c.destroy(); k.destroy(); wrap.remove(); } };
  }

  const G = {
    id: 'block-claim', title: 'Block Claim', tagline: 'Fit every shape, touch at corners', cat: 'puzzle', kind: 'turn', look: 'paper', pace: 650,
    players: { min: 2, max: 4 }, modes: ['ai', 'local', 'party'],
    how: 'Each player has 21 shapes. Your first shape must cover your start square. After that, every new shape must touch one of your own shapes at a corner, never along an edge. It may touch other colors anywhere. When nobody can move, the fewest squares left wins. Placing all shapes scores a bonus.',
    colors: ['#3b6ea8', '#1a2c44'],
    options: [
      { id: 'board', label: 'Board', hint: 'Two players use a small 14 x 14 board. Classic is 20 x 20 for any number', type: 'select', choices: [{ v: 'auto', label: 'Fit the players' }, { v: 'classic', label: 'Classic 20 x 20' }], default: 'auto' },
      { id: 'hints', label: 'Show legal corners', hint: 'Dots on the free corners where your next shape may touch', type: 'toggle', default: true },
      { id: 'mark', label: 'Mark the last move', hint: 'Put white dots on the shape that was placed last', type: 'toggle', default: false },
      { id: 'first', label: 'Who goes first', hint: 'Seat one always starts, or pick a random seat', type: 'select', choices: [{ v: 'seat1', label: 'First seat' }, { v: 'random', label: 'Random' }], default: 'seat1' },
      { id: 'undo', label: 'Allow undo', hint: 'Take back moves when playing the computer', type: 'toggle', default: true }
    ],
    cover(){
      const u = 30, ox = 46, oy = 46;
      const sq = (x, y, c) => `<rect x="${ox + x * u}" y="${oy + y * u}" width="${u}" height="${u}" fill="${c}" stroke="#1a1a1a" stroke-width="3"/>`;
      const poly = (cells, c) => cells.map(([x, y]) => sq(x, y, c)).join('');
      let grid = '';
      for (let i = 0; i <= 14; i++) grid += `<path d="M${ox + i * u} ${oy}V${oy + 14 * u}M${ox} ${oy + i * u}H${ox + 14 * u}" stroke="#d9d4c8" stroke-width="2"/>`;
      return `<svg viewBox="0 0 512 512"><rect width="512" height="512" fill="#faf8f3"/><rect x="${ox}" y="${oy}" width="${14 * u}" height="${14 * u}" fill="#fffdf8"/>${grid}` +
        poly([[0, 0], [1, 0], [1, 1], [2, 1], [1, 2]], CCOL[0]) + poly([[2, 3], [3, 3], [3, 4], [4, 4]], CCOL[0]) + poly([[5, 4], [5, 5], [6, 5], [6, 6], [7, 6]], CCOL[0]) +
        poly([[13, 0], [12, 0], [12, 1], [11, 1], [11, 2]], CCOL[1]) + poly([[10, 3], [9, 3], [9, 4], [9, 5]], CCOL[1]) +
        poly([[13, 13], [12, 13], [11, 13], [11, 12], [13, 12]], CCOL[2]) + poly([[10, 10], [9, 10], [9, 11], [8, 11], [8, 12]], CCOL[2]) +
        poly([[0, 13], [0, 12], [1, 12], [1, 11], [2, 11]], CCOL[3]) + poly([[3, 10], [4, 10], [4, 9], [5, 9]], CCOL[3]) + `<rect x="${ox - 1}" y="${oy - 1}" width="${14 * u + 2}" height="${14 * u + 2}" fill="none" stroke="#1a1a1a" stroke-width="6"/></svg>`;
    },
    init, action, result, ai, mount,
    _: { PIECES, placements, canMove, anchors, fits, bytes, left, score, TOTAL, cellsOf }
  };
  withUndo(G);
  A.register(G);
})();
