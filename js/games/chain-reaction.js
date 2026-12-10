/* Chain Reaction: put orbs in cells. A cell that holds as many orbs as it has neighbors bursts and sends one orb to each neighbor,
   turning them to your color. 2 to 4 players, two board sizes, five bot levels. G.sim is pure so tests can play whole games. */
(function(){
  'use strict';
  const COLORS = ['#c4503e', '#3b6ea8', '#4d8a5c', '#e3b23c'], INK = '#1a1a1a';
  const SIZES = { '4x5': [4, 5], '5x6': [5, 6], '6x9': [6, 9], '8x12': [8, 12] };
  const geoms = {};
  function geom(w, h){
    const key = w + 'x' + h; if (geoms[key]) return geoms[key];
    const nb = [], cap = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const l = [];
      if (y > 0) l.push((y - 1) * w + x);
      if (x < w - 1) l.push(y * w + x + 1);
      if (y < h - 1) l.push((y + 1) * w + x);
      if (x > 0) l.push(y * w + x - 1);
      nb.push(l); cap.push(l.length);
    }
    return (geoms[key] = { w, h, nb, cap });
  }

  function init(players, opts){
    const sz = SIZES[opts && opts.size] || SIZES['5x6'], g = geom(sz[0], sz[1]), np = Math.max(2, Math.min(4, players.length));
    return { w: sz[0], h: sz[1], np, o: new Array(g.cap.length).fill(-1), n: new Array(g.cap.length).fill(0), turn: opts && opts.first === 'random' ? Math.floor(Math.random() * np) : 0, moved: new Array(np).fill(false),
      alive: new Array(np).fill(true), moves: 0, last: null, hist: [new Array(np).fill(0)] };
  }

  // Burst every full cell, wave after wave. Stops early when one player owns every orb (all others have already moved).
  // Returns the waves: [{ ex: [cells], o, n }] snapshots are only kept when `keep` is true.
  function settle(o, n, g, p, moved, keep){
    const waves = [], np = moved.length;
    let ex = [];
    for (let i = 0; i < n.length; i++) if (n[i] >= g.cap[i]) ex.push(i);
    for (let step = 0; ex.length && step < 600; step++) {
      for (const c of ex) { n[c] -= g.cap[c]; if (n[c] === 0) o[c] = -1; }
      for (const c of ex) for (const q of g.nb[c]) { n[q]++; o[q] = p; }
      if (keep) waves.push({ ex, o: o.slice(), n: n.slice() });
      let others = 0;
      for (let i = 0; i < n.length; i++) if (n[i] > 0 && o[i] !== p) others++;
      if (!others) { let all = true; for (let q = 0; q < np; q++) if (q !== p && !moved[q]) all = false; if (all) break; }
      const next = [];
      for (let i = 0; i < n.length; i++) if (n[i] >= g.cap[i]) next.push(i);
      ex = next;
    }
    return waves;
  }
  const counts = (s) => { const t = new Array(s.np).fill(0); for (let i = 0; i < s.n.length; i++) if (s.o[i] >= 0) t[s.o[i]] += s.n[i]; return t; };
  const legal = (s, p, c) => Number.isInteger(c) && c >= 0 && c < s.n.length && (s.o[c] === -1 || s.o[c] === p);

  function action(s, p, a){
    if (!a || s.over || p !== s.turn || !s.alive[p] || !legal(s, p, a.c)) return null;
    const g = geom(s.w, s.h);
    s.o[a.c] = p; s.n[a.c]++; s.moved[p] = true;
    settle(s.o, s.n, g, p, s.moved, false);
    const t = counts(s);
    for (let q = 0; q < s.np; q++) if (s.moved[q] && t[q] === 0) s.alive[q] = false;
    s.moves++; s.last = { c: a.c, p }; s.hist.push(t);
    let nx = p;
    for (let k = 0; k < s.np; k++) { nx = (nx + 1) % s.np; if (s.alive[nx]) break; }
    s.turn = nx;
    return s;
  }
  function result(s){
    const live = []; for (let i = 0; i < s.np; i++) if (s.alive[i]) live.push(i);
    if (live.length === 1) return { winner: live[0], draw: false, text: 'Last player standing', scores: counts(s) };
    if (s.moves >= 900) { const t = counts(s), best = Math.max(...t); return { winner: t.indexOf(best), draw: false, text: 'Most orbs after 900 moves', scores: t }; }
    return null;
  }
  // animation helper for the UI: waves that action() ran for the move `last` on the state before it
  function replay(prev, c, p){
    const g = geom(prev.w, prev.h), o = prev.o.slice(), n = prev.n.slice(), moved = prev.moved.slice();
    o[c] = p; n[c]++; moved[p] = true;
    return settle(o, n, g, p, moved, true);
  }

  /* ---------- bots ---------- */
  // score from player p's point of view: orbs, and cells that are one orb from bursting next to enemies
  function evaluate(o, n, g, p, moved, np){
    let mine = 0, theirs = 0, danger = 0;
    for (let i = 0; i < n.length; i++) {
      if (!n[i]) continue;
      if (o[i] === p) {
        mine += n[i];
        if (n[i] === g.cap[i] - 1) { let threat = false; for (const q of g.nb[i]) if (o[q] >= 0 && o[q] !== p && n[q] === g.cap[q] - 1) threat = true; if (threat) danger += 2 + (4 - g.cap[i]); else danger -= .25; }
      } else theirs += n[i];
    }
    if (!theirs && mine) { let all = true; for (let q = 0; q < np; q++) if (q !== p && !moved[q]) all = false; if (all) return 1e5; }
    if (!mine) { if (moved[p]) return -1e5; }
    return mine - theirs / Math.max(1, np - 1) - danger;
  }
  function children(o, n, g, who, moved, np, me){
    const out = [];
    for (let c = 0; c < n.length; c++) {
      if (o[c] !== -1 && o[c] !== who) continue;
      const o2 = o.slice(), n2 = n.slice(), m2 = moved.slice();
      o2[c] = who; n2[c]++; m2[who] = true;
      settle(o2, n2, g, who, m2, false);
      out.push({ c, o: o2, n: n2, m: m2, v: evaluate(o2, n2, g, me, m2, np) });
    }
    return out;
  }
  const nextOf = (alive, who, moved, o, n, np) => {
    // the next player who is still in the game (players who have not moved yet are in)
    for (let k = 1; k <= np; k++) { const q = (who + k) % np; if (!moved[q]) return q; let has = false; for (let i = 0; i < n.length; i++) if (n[i] && o[i] === q) { has = true; break; } if (has) return q; }
    return who;
  };
  function search(o, n, g, who, moved, np, me, depth, alpha, beta, K){
    const ch = children(o, n, g, who, moved, np, me);
    if (!ch.length) return 0;
    if (depth <= 1) { let b = who === me ? -Infinity : Infinity; for (const x of ch) b = who === me ? Math.max(b, x.v) : Math.min(b, x.v); return b; }
    ch.sort((a, b) => who === me ? b.v - a.v : a.v - b.v);
    let best = who === me ? -Infinity : Infinity;
    for (const x of ch.slice(0, K)) {
      let v;
      if (Math.abs(x.v) >= 1e5) v = x.v;
      else v = search(x.o, x.n, g, nextOf(null, who, x.m, x.o, x.n, np), x.m, np, me, depth - 1, alpha, beta, K);
      if (who === me) { if (v > best) best = v; if (best > alpha) alpha = best; } else { if (v < best) best = v; if (best < beta) beta = best; }
      if (beta <= alpha) break;
    }
    return best;
  }
  const LEVELS = [null, { rand: 1 }, { depth: 1, noise: 5, rand: .25 }, { depth: 1, noise: 1.2 }, { depth: 2, K: 9, noise: .3 }, { depth: 3, K: 12, noise: 0 }];
  function ai(s, p, diff){
    const L = LEVELS[Math.max(1, Math.min(5, diff || 3))], g = geom(s.w, s.h), moves = [];
    for (let c = 0; c < s.n.length; c++) if (legal(s, p, c)) moves.push(c);
    if (!moves.length) return null;
    if (L.rand && Math.random() < L.rand) return { c: moves[Math.floor(Math.random() * moves.length)] };
    const ch = children(s.o, s.n, g, p, s.moved, s.np, p);
    let bestC = ch[0].c, bestV = -Infinity;
    const order = L.depth > 1 ? ch.slice().sort((a, b) => b.v - a.v).slice(0, L.K + 4) : ch;
    for (const x of order) {
      let v = x.v;
      if (L.depth > 1 && Math.abs(v) < 1e5) v = search(x.o, x.n, g, nextOf(null, p, x.m, x.o, x.n, s.np), x.m, s.np, p, L.depth, -Infinity, Infinity, L.K);
      v += (Math.random() - .5) * 2 * L.noise;
      if (v > bestV) { bestV = v; bestC = x.c; }
    }
    return { c: bestC };
  }

  /* ---------- screen ---------- */
  const CSS = `.g-chain-reaction .cr-chips{flex:none;display:flex;justify-content:center;gap:8px;padding:8px 10px 2px;flex-wrap:wrap}
.g-chain-reaction .cr-chip{display:flex;align-items:center;gap:6px;padding:4px 10px 4px 6px;border:1.5px solid #d9d4c8;border-radius:999px;background:#fff;font:600 13px system-ui,sans-serif;color:#1a1a1a;max-width:46%}
.g-chain-reaction .cr-chip i{width:16px;height:16px;border-radius:50%;border:2px solid #1a1a1a;flex:none}
.g-chain-reaction .cr-chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.g-chain-reaction .cr-chip b{font:700 14px Georgia,serif;font-variant-numeric:tabular-nums}
.g-chain-reaction .cr-chip.turn{border-color:#1a1a1a;box-shadow:inset 0 0 0 1px #1a1a1a}
.g-chain-reaction .cr-chip.out{opacity:.4;text-decoration:line-through}
.g-chain-reaction .kit-stage{padding:6px}
.g-chain-reaction .kit-note{min-height:26px;font-weight:600;color:#1a1a1a}`;

  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit;
    const k = kit.frame(el); k.root.classList.add('g-chain-reaction');
    const chips = document.createElement('div'); chips.className = 'cr-chips';
    k.root.insertBefore(chips, k.stage);
    const O = ctx.opts || {}, markLast = !!O.mark, showNear = O.critical !== false, spd = { fast: .6, normal: 1, slow: 1.6 }[O.speed] || 1;
    const size = SIZES[ctx.opts && ctx.opts.size] || SIZES['5x6'], W = size[0], H = size[1], g = geom(W, H);
    const how = A.ui.howTo(el, { title: 'Chain Reaction', key: 'chain-reaction', steps: ['Tap an empty cell or one of your own to add an orb of your color.', 'A cell bursts when its orbs equal its neighbors: 2 in a corner, 3 on an edge, 4 inside.', 'A burst sends one orb to each neighbor and turns them to your color. Bursts can chain.', 'You are out when you lose every orb after your first move. Last player left wins.'] });
    let cur = null, disp = null, anim = null, queue = [], raf = 0, dead = false, shake = null, rep = null, hover = -1, doneShown = false;
    const chipEls = [];
    for (let i = 0; i < ctx.players.length; i++) {
      const c = document.createElement('div'); c.className = 'cr-chip';
      const dot = document.createElement('i'); dot.style.background = COLORS[i];
      const nm = document.createElement('span'); nm.textContent = ctx.name(i) + (ctx.me === i && ctx.name(i) !== 'You' ? ' (you)' : '');
      const n = document.createElement('b'); n.textContent = '0';
      c.append(dot, nm, n); chips.append(c); chipEls.push({ c, n });
    }
    k.buttons([{ label: 'Rules', onClick: () => how.show() }]);
    const cv = kit.canvas(k.stage, draw, W / H);
    const ease = t => 1 - Math.pow(1 - t, 3);

    function orbAt(gc, x, y, r, col, a){
      gc.fillStyle = col; gc.strokeStyle = INK; gc.lineWidth = Math.max(1.5, r * .16); gc.globalAlpha = a == null ? 1 : a;
      gc.beginPath(); gc.arc(x, y, r, 0, 7); gc.fill(); gc.stroke(); gc.globalAlpha = 1;
    }
    const spots = (n, u) => {
      const d = u * .2;
      return n === 1 ? [[0, 0]] : n === 2 ? [[-d, 0], [d, 0]] : n === 3 ? [[0, -d], [-d, d * .8], [d, d * .8]] : [[-d, -d], [d, -d], [-d, d], [d, d]];
    };
    function draw(gc, w, h){
      const u = w / W;
      gc.clearRect(0, 0, w, h);
      gc.fillStyle = '#fff'; gc.fillRect(0, 0, w, h);
      const st = disp || cur; if (!st) return;
      const turnCol = cur && !cur.over ? COLORS[cur.turn] : INK;
      for (let i = 0; i < W * H; i++) {
        const x = (i % W) * u, y = Math.floor(i / W) * u, o = st.o[i], n = st.n[i];
        let ox = 0, oy = 0;
        if (shake && shake.c === i) { ox = Math.sin(shake.t * 50) * 3 * (1 - shake.t / .3); }
        if (o >= 0) { gc.fillStyle = COLORS[o]; gc.globalAlpha = .13; gc.fillRect(x, y, u, u); gc.globalAlpha = 1; }
        let cnt = n;
        const burst = anim && anim.ex.indexOf(i) >= 0;
        if (burst) cnt = Math.max(0, n - g.cap[i] * 1);
        if (o >= 0 || burst) {
          const r = u * .14, near = showNear && cnt === g.cap[i] - 1 && !burst;
          const pts = spots(Math.max(1, cnt || 1), u);
          if (cnt) for (let q = 0; q < Math.min(4, cnt); q++) orbAt(gc, x + u / 2 + pts[q][0] + ox, y + u / 2 + pts[q][1], r, COLORS[o], 1);
          if (near) { gc.strokeStyle = COLORS[o]; gc.lineWidth = 2; gc.setLineDash([3, 3]); gc.strokeRect(x + 4, y + 4, u - 8, u - 8); gc.setLineDash([]); }
        }
      }
      // grid
      gc.strokeStyle = INK; gc.lineWidth = 1.5; gc.beginPath();
      for (let i = 0; i <= W; i++) { gc.moveTo(i * u, 0); gc.lineTo(i * u, H * u); }
      for (let j = 0; j <= H; j++) { gc.moveTo(0, j * u); gc.lineTo(W * u, j * u); }
      gc.stroke();
      gc.lineWidth = 3; gc.strokeStyle = turnCol; gc.strokeRect(1.5, 1.5, w - 3, H * u - 3);
      // flying orbs
      if (anim) {
        const k2 = ease(Math.min(1, anim.t / anim.d)), r = u * .14;
        for (const c of anim.ex) {
          const cx = (c % W + .5) * u, cy = (Math.floor(c / W) + .5) * u;
          for (const q of g.nb[c]) { const qx = (q % W + .5) * u, qy = (Math.floor(q / W) + .5) * u; orbAt(gc, cx + (qx - cx) * k2, cy + (qy - cy) * k2, r, COLORS[anim.p], 1); }
        }
      }
      if (hover >= 0 && cur && !cur.over && !anim && ctx.isMine(cur.turn) && legal(cur, cur.turn, hover)) {
        gc.strokeStyle = COLORS[cur.turn]; gc.lineWidth = 3; gc.strokeRect((hover % W) * u + 2, Math.floor(hover / W) * u + 2, u - 4, u - 4);
      }
      if (markLast && cur && cur.last && !anim) { const c = cur.last.c; gc.fillStyle = INK; gc.fillRect((c % W) * u + 3, Math.floor(c / W) * u + 3, 7, 7); }
    }
    function info(){
      if (!cur) return;
      const t = counts(cur), res = result(cur);
      chipEls.forEach((ch, i) => { ch.n.textContent = String(t[i]); ch.c.classList.toggle('turn', !res && cur.turn === i); ch.c.classList.toggle('out', !cur.alive[i]); });
      const who = ctx.me === cur.turn && ctx.me >= 0 ? 'Your turn' : ctx.name(cur.turn) + (ctx.me < 0 ? ', your turn' : "'s turn");
      k.note(res ? res.text + (res.winner != null ? ': ' + ctx.name(res.winner) + ' wins' : '') : (anim || queue.length) ? '' : who);
    }
    function finish(){
      if (doneShown) return; doneShown = true;
      const res = result(cur);
      if (!res) return;
      ctx.sfx(res.winner === ctx.me || ctx.me < 0 ? 'win' : 'lose');
      const series = ctx.players.map((p, i) => ({ name: ctx.name(i), color: COLORS[i], data: cur.hist.map(h => h[i]) }));
      rep = A.ui.report(el, { title: ctx.name(res.winner) + ' wins', sub: cur.moves + ' moves', series, xLabel: 'moves', yLabel: 'orbs', stats: ctx.players.map((p, i) => [ctx.name(i) + ' orbs', res.scores[i]]), buttons: [] });
    }
    let last = performance.now();
    function frame(now){
      raf = requestAnimationFrame(frame);
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      let dirty = false;
      if (shake) { shake.t += dt; dirty = true; if (shake.t > .3) shake = null; }
      if (anim) {
        anim.t += dt; dirty = true;
        if (anim.t >= anim.d) {
          disp = { o: anim.w.o, n: anim.w.n }; anim = null;
          if (queue.length) next(); else { disp = null; info(); finish(); }
        }
      }
      if (dirty) { cv.redraw(); }
    }
    function next(){
      const q = queue.shift();
      if (q.snap) { disp = null; anim = null; cv.redraw(); info(); return; }
      anim = { ex: q.w.ex, w: q.w, t: 0, d: Math.max(.14, .24 - queue.length * .008) * spd, p: q.p };
      ctx.sfx('pop'); info();
    }
    ctx.onState((s, prev) => {
      cur = JSON.parse(JSON.stringify(s));
      const fresh = !prev || prev.moves + 1 !== s.moves || !s.last;
      if (fresh) { queue = []; anim = null; disp = null; doneShown = false; if (rep) { rep.close(); rep = null; } cv.redraw(); info(); if (result(cur)) finish(); return; }
      const waves = replay(prev, s.last.c, s.last.p);
      ctx.sfx('place');
      disp = { o: prev.o.slice(), n: prev.n.slice() }; disp.o[s.last.c] = s.last.p; disp.n[s.last.c]++;
      queue = waves.map(w => ({ w, p: s.last.p })); queue.push({ snap: 1 });
      if (!anim) next(); else cv.redraw();
    });
    const cellOf = e => { const p = cv.point(e), c = Math.floor(p.x / (cv.w / W)) + Math.floor(p.y / (cv.h / H)) * W; return p.x >= 0 && p.y >= 0 && p.x < cv.w && p.y < cv.h ? c : -1; };
    cv.el.addEventListener('pointermove', e => { const c = cellOf(e); if (c !== hover) { hover = c; if (!anim) cv.redraw(); } });
    cv.el.addEventListener('pointerleave', () => { hover = -1; });
    cv.el.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (!cur || cur.over || result(cur) || anim || queue.length || !ctx.isMine(cur.turn)) return;
      const c = cellOf(e);
      if (c < 0) return;
      if (!legal(cur, cur.turn, c)) { ctx.sfx('bad'); shake = { c, t: 0 }; return; }
      hover = -1; ctx.sfx('tap'); ctx.send({ c });
    });
    raf = requestAnimationFrame(frame);
    return { destroy(){ dead = true; cancelAnimationFrame(raf); if (rep) rep.close(); how.close(); cv.destroy(); k.destroy(); } };
  }

  function cover(){
    const cell = 96, ox = 16, oy = 16, W = 5, H = 5, cols = ['#c4503e', '#3b6ea8', '#4d8a5c'];
    let r = '<rect width="512" height="512" fill="#faf8f3"/><rect x="16" y="16" width="480" height="480" fill="#fff" stroke="#1a1a1a" stroke-width="6"/>';
    const own = { '0,0': [0, 2], '1,0': [0, 3], '0,1': [0, 3], '3,0': [1, 2], '4,0': [1, 2], '3,1': [1, 3], '4,1': [1, 1], '2,2': [0, 3], '1,2': [0, 2], '2,1': [0, 3], '2,3': [1, 3], '1,3': [2, 2], '1,4': [2, 3], '2,4': [2, 2], '0,4': [2, 1], '4,3': [2, 1], '3,4': [1, 2], '3,3': [1, 2], '4,4': [2, 2] };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const px = ox + x * cell, py = oy + y * cell, o = own[x + ',' + y];
      if (o) r += `<rect x="${px}" y="${py}" width="${cell}" height="${cell}" fill="${cols[o[0]]}" opacity=".16"/>`;
      r += `<rect x="${px}" y="${py}" width="${cell}" height="${cell}" fill="none" stroke="#1a1a1a" stroke-width="3"/>`;
      if (o) {
        const d = 20, pts = o[1] === 1 ? [[0, 0]] : o[1] === 2 ? [[-d, 0], [d, 0]] : [[0, -d], [-d, d * .8], [d, d * .8]];
        for (const [dx, dy] of pts) r += `<circle cx="${px + cell / 2 + dx}" cy="${py + cell / 2 + dy}" r="15" fill="${cols[o[0]]}" stroke="#1a1a1a" stroke-width="4"/>`;
      }
    }
    r += '<g stroke="#1a1a1a" stroke-width="8" fill="#1a1a1a"><path d="M256 208H330M330 208l-16-14M330 208l-16 14" fill="none" stroke-linecap="round"/><path d="M256 208V134M256 134l-14 16M256 134l14 16" fill="none" stroke-linecap="round"/></g>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade) { if (window.Arcade.css) window.Arcade.css(CSS); if (window.Arcade.kit && window.Arcade.kit.paper) window.Arcade.kit.paper.add('chain-reaction'); }
  Arcade.register({
    id: 'chain-reaction', title: 'Chain Reaction', tagline: 'Burst cells. Convert the board.', cat: 'classic',
    how: 'Add an orb to an empty cell or one of yours. A cell bursts when its orbs equal its neighbors (2 in corners, 3 on edges, 4 inside), spreading to the next cells and taking them over. Wipe out everyone else.',
    colors: ['#c4503e', '#1a1a1a'], kind: 'turn', players: { min: 2, max: 4 }, modes: ['ai', 'local', 'party'],
    options: [
      { id: 'size', label: 'Board', hint: 'Small is quick, large is a long fight', type: 'select', choices: [{ v: '4x5', label: 'Tiny 4 x 5' }, { v: '5x6', label: '5 x 6' }, { v: '6x9', label: '6 x 9' }, { v: '8x12', label: 'Huge 8 x 12' }], default: '5x6' },
      { id: 'first', label: 'Who goes first', hint: 'Seat colors stay the same either way', type: 'select', choices: [{ v: 'seat1', label: 'Seat 1' }, { v: 'random', label: 'Random' }], default: 'seat1' },
      { id: 'critical', label: 'Show cells about to burst', hint: 'A dashed box on cells one orb from bursting', type: 'toggle', default: true },
      { id: 'speed', label: 'Burst speed', hint: 'How fast chain reactions play out', type: 'select', choices: [{ v: 'fast', label: 'Fast' }, { v: 'normal', label: 'Normal' }, { v: 'slow', label: 'Slow' }], default: 'normal' },
      { id: 'mark', label: 'Mark the last move', hint: 'Put a small dot on the cell played last', type: 'toggle', default: false }
    ],
    init, action, ai, result, cover, mount,
    sim: { geom, settle, counts, legal, replay, evaluate, LEVELS, SIZES }
  });
})();
