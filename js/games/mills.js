/* Mills: Nine Men's Morris and its 3, 6 and 12 men cousins. Place your men, slide them, make a mill, remove an enemy man. */
(function(){
  'use strict';
  const A = Arcade;
  const NAMES = ['White', 'Black'];

  /* ---------- boards ---------- */
  const LAY = {};
  function layout(men){
    if (LAY[men]) return LAY[men];
    const pts = [], idx = {}, lines = [], edges = [];
    const add = (x, y) => { const k = x + ',' + y; if (!(k in idx)) { idx[k] = pts.length; pts.push([x, y]); } return idx[k]; };
    const line = (a, mill) => { const l = a.map(([x, y]) => add(x, y)); if (mill) lines.push(l); for (let i = 0; i + 1 < l.length; i++) edges.push([l[i], l[i + 1]]); };
    if (men === 3) {
      for (let i = 0; i < 3; i++) { line([[0, i * 3], [3, i * 3], [6, i * 3]], true); line([[i * 3, 0], [i * 3, 3], [i * 3, 6]], true); }
      line([[0, 0], [3, 3], [6, 6]], true); line([[6, 0], [3, 3], [0, 6]], true);
    } else {
      const rings = men === 6 ? [0, 2] : [0, 1, 2];
      rings.forEach(a => {
        const b = 6 - a, m = 3;
        line([[a, a], [m, a], [b, a]], true); line([[a, b], [m, b], [b, b]], true); line([[a, a], [a, m], [a, b]], true); line([[b, a], [b, m], [b, b]], true);
      });
      if (men === 6) { line([[3, 0], [3, 2]], false); line([[3, 6], [3, 4]], false); line([[0, 3], [2, 3]], false); line([[6, 3], [4, 3]], false); }
      else {
        line([[3, 0], [3, 1], [3, 2]], true); line([[3, 4], [3, 5], [3, 6]], true); line([[0, 3], [1, 3], [2, 3]], true); line([[4, 3], [5, 3], [6, 3]], true);
        if (men === 12) { line([[0, 0], [1, 1], [2, 2]], true); line([[6, 0], [5, 1], [4, 2]], true); line([[0, 6], [1, 5], [2, 4]], true); line([[6, 6], [5, 5], [4, 4]], true); }
      }
    }
    const n = pts.length, adj = pts.map(() => []), through = pts.map(() => []);
    edges.forEach(([a, b]) => { if (!adj[a].includes(b)) adj[a].push(b); if (!adj[b].includes(a)) adj[b].push(a); });
    lines.forEach(l => l.forEach(i => through[i].push(l)));
    return LAY[men] = { men, n, pts, lines, adj, through, edges };
  }

  /* ---------- rules on a lightweight position: { b: Int8Array, hand: [h0, h1], on: [o0, o1], t } ---------- */
  const inMill = (L, b, i, c) => L.through[i].some(l => b[l[0]] === c && b[l[1]] === c && b[l[2]] === c);
  function flying(L, st, c, fly){ return fly && L.men > 3 && st.hand[c] === 0 && st.on[c] === 3; }
  // every way to put or move a man for side c, without the removal
  function steps(L, st, c, fly){
    const out = [], b = st.b;
    if (st.hand[c] > 0) { for (let i = 0; i < L.n; i++) if (!b[i]) out.push([-1, i]); return out; }
    const fl = flying(L, st, c, fly);
    for (let i = 0; i < L.n; i++) {
      if (b[i] !== c + 1) continue;
      if (fl) { for (let j = 0; j < L.n; j++) if (!b[j]) out.push([i, j]); }
      else for (const j of L.adj[i]) if (!b[j]) out.push([i, j]);
    }
    return out;
  }
  // opposing men that may be taken: not in a mill, unless all of them are
  function takeable(L, b, c){
    const o = 2 - c, all = [], free = [];
    for (let i = 0; i < L.n; i++) if (b[i] === o) { all.push(i); if (!inMill(L, b, i, o)) free.push(i); }
    return free.length ? free : all;
  }
  function applyStep(L, st, c, from, to){
    const b = st.b.slice();
    if (from >= 0) b[from] = 0;
    b[to] = c + 1;
    const hand = st.hand.slice(), on = st.on.slice();
    if (from < 0) { hand[c]--; on[c]++; }
    return { b, hand, on, t: 1 - c };
  }

  /* ---------- game state ---------- */
  function init(players, opts){
    opts = opts || {};
    const men = [3, 6, 9, 12].includes(+opts.men) ? +opts.men : 9, L = layout(men);
    return { men, fly: opts.fly !== false, b: '0'.repeat(L.n), hand: [men, men], on: [0, 0], turn: opts.first === 'random' ? Math.floor(Math.random() * 2) : opts.first === 'black' ? 1 : 0, pend: false, last: null, over: false, win: null, draw: false, why: '', rep: {}, idle: 0, seq: 0 };
  }
  const pos = s => ({ b: Int8Array.from(s.b, ch => +ch), hand: s.hand.slice(), on: s.on.slice(), t: s.turn });
  const str = b => Array.prototype.join.call(b, '');
  function endIf(s, L){
    // the side to move has lost when it is down to two men or cannot move
    const c = s.turn, st = pos(s);
    if (s.men > 3 && s.hand[c] + s.on[c] < 3) { s.over = true; s.win = 1 - c; s.why = NAMES[c] + ' has two men left'; return; }
    if (!steps(L, st, c, s.fly).length) { s.over = true; s.win = 1 - c; s.why = NAMES[c] + ' cannot move'; return; }
    if (!s.hand[0] && !s.hand[1]) {
      const key = s.b + s.turn + s.on.join(), n = (s.rep[key] || 0) + 1; s.rep[key] = n;
      if (n >= 3) { s.over = true; s.draw = true; s.why = 'The same position came up three times'; }
      else if (++s.idle >= 80) { s.over = true; s.draw = true; s.why = 'No man taken in 80 moves'; }
    }
  }
  function action(s, p, a){
    if (!a || s.over || p !== s.turn) return null;
    const L = layout(s.men), st = pos(s), b = st.b;
    if (s.pend) {
      if (a.k !== 'remove' || !Number.isInteger(a.at) || !takeable(L, b, p).includes(a.at)) return null;
      b[a.at] = 0; s.on[1 - p]--;
      s.b = str(b); s.last.rem = a.at; s.pend = false; s.idle = 0; s.turn = 1 - p; s.seq++;
      endIf(s, L);
      return s;
    }
    let from = -1, to;
    if (a.k === 'place') {
      if (s.hand[p] <= 0 || !Number.isInteger(a.at) || a.at < 0 || a.at >= L.n || b[a.at]) return null;
      to = a.at;
    } else if (a.k === 'move') {
      if (s.hand[p] > 0 || !Number.isInteger(a.from) || !Number.isInteger(a.to) || a.from < 0 || a.to < 0 || a.from >= L.n || a.to >= L.n) return null;
      if (b[a.from] !== p + 1 || b[a.to]) return null;
      if (!flying(L, st, p, s.fly) && !L.adj[a.from].includes(a.to)) return null;
      from = a.from; to = a.to;
    } else return null;
    const n = applyStep(L, st, p, from, to);
    s.b = str(n.b); s.hand = n.hand; s.on = n.on; s.seq++;
    const mill = inMill(L, n.b, to, p + 1);
    s.last = { p, from, to, rem: -1, mill: mill ? L.through[to].find(l => l.every(i => n.b[i] === p + 1)) : null };
    if (mill && s.men === 3) { s.over = true; s.win = p; s.why = NAMES[p] + ' made three in a row'; return s; }
    if (mill) { s.pend = true; return s; }
    s.turn = 1 - p;
    endIf(s, L);
    return s;
  }
  function result(s){
    if (!s.over) return null;
    if (s.draw) return { winner: null, draw: true, text: s.why };
    return { winner: s.win, draw: false, text: s.why };
  }
  const legal = s => {   // for the view: what may be tapped now
    const L = layout(s.men), st = pos(s), p = s.turn;
    if (s.pend) return { remove: takeable(L, st.b, p) };
    const out = {}, list = steps(L, st, p, s.fly);
    list.forEach(([f, t]) => { (out[f] = out[f] || []).push(t); });
    return { steps: out, place: s.hand[p] > 0 };
  };

  /* ---------- computer: alpha-beta over whole turns (a step plus the man it removes) ---------- */
  let NODES = 0, LIMIT = 0;
  function turnMoves(L, st, c, fly, men){
    const out = [];
    for (const [f, t] of steps(L, st, c, fly)) {
      const n = applyStep(L, st, c, f, t);
      if (men > 3 && inMill(L, n.b, t, c + 1)) {
        for (const r of takeable(L, n.b, c)) { const b2 = n.b.slice(); b2[r] = 0; const on = n.on.slice(); on[1 - c]--; out.push({ f, t, r, st: { b: b2, hand: n.hand, on, t: 1 - c }, w: 3 }); }
      } else out.push({ f, t, r: -1, st: n, w: men === 3 && inMill(L, n.b, t, c + 1) ? 9 : 0 });
    }
    return out.sort((x, y) => y.w - x.w);
  }
  // can side c fill the empty point of this line in one move (placing, flying or sliding a man that is not part of the line)?
  function reach(L, st, l, c, fly){
    const hole = l.find(i => !st.b[i]);
    if (st.hand[c] > 0) return true;
    if (flying(L, st, c, fly)) return true;
    return L.adj[hole].some(j => st.b[j] === c + 1 && !l.includes(j));
  }
  function evalPos(L, st, c, fly){
    const o = 1 - c, tot = st.hand[c] + st.on[c], toto = st.hand[o] + st.on[o];
    let sc = (tot - toto) * 14;
    const mine = steps(L, st, c, fly).length, his = steps(L, st, o, fly).length;
    sc += (mine - his) * (st.hand[c] + st.hand[o] ? 1 : 2.2);
    if (!his && !st.hand[o]) sc += 60;
    if (!mine && !st.hand[c]) sc -= 60;
    for (const l of L.lines) {
      let a = 0, bb = 0, e = 0;
      for (const i of l) { const v = st.b[i]; if (v === c + 1) a++; else if (v === o + 1) bb++; else e++; }
      if (a === 2 && e === 1) { sc += 5 + (reach(L, st, l, c, fly) ? 16 : 0); } else if (bb === 2 && e === 1) { sc -= 4 + (reach(L, st, l, o, fly) ? 7 : 0); }
      else if (a === 1 && e === 2) sc += .6; else if (bb === 1 && e === 2) sc -= .6;
    }
    return sc;
  }
  function search(L, st, c, depth, alpha, beta, fly, men){
    NODES++;
    const tot = st.hand[c] + st.on[c];
    if (men > 3 && tot < 3) return -1000 - depth;
    const mv = turnMoves(L, st, c, fly, men);
    if (!mv.length) return -1000 - depth;
    if (depth <= 0 || NODES > LIMIT) return evalPos(L, st, c, fly);
    let best = -1e9;
    for (const m of mv) {
      if (m.w >= 9) return 1000 + depth;
      const v = -search(L, m.st, 1 - c, depth - 1, -beta, -alpha, fly, men);
      if (v > best) best = v;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  }
  const DEPTH = [0, 0, 2, 3, 4, 6], NODE_CAP = [0, 0, 600, 2500, 9000, 30000];
  function choose(s, p, diff, budget){
    const L = layout(s.men), st = pos(s), fly = s.fly;
    let cands;
    if (s.pend) {
      cands = takeable(L, st.b, p).map(r => { const b2 = st.b.slice(); b2[r] = 0; const on = st.on.slice(); on[1 - p]--; return { r, st: { b: b2, hand: st.hand, on, t: 1 - p } }; });
    } else cands = turnMoves(L, st, p, fly, s.men);
    if (!cands.length) return null;
    if (diff === 1) {
      const mills = cands.filter(m => m.w >= 3 || s.pend);
      const pool = mills.length && Math.random() < .6 ? mills : cands;
      return pool[(Math.random() * pool.length) | 0];
    }
    LIMIT = Math.round(NODE_CAP[diff] * (budget || 1));
    const noise = diff === 2 ? 12 : diff === 3 ? 6 : diff === 4 ? 1.5 : 0.2;
    let bestM = null;
    // deepen while the node budget lasts
    for (let d = 1; d <= DEPTH[diff]; d++) {
      NODES = 0; let bv = -1e9, bm = null, done = true;
      for (const m of cands) {
        const v = -search(L, m.st, 1 - p, d - 1, -1e9, 1e9, fly, s.men) + (m.w >= 9 ? 2000 : 0) + Math.random() * noise;
        if (NODES > LIMIT) { done = false; break; }
        if (v > bv) { bv = v; bm = m; }
      }
      if (bm && (done || !bestM)) bestM = bm;
      if (!done) break;
      if (bv > 900) break;
    }
    return bestM || cands[0];
  }
  function ai(s, p, diff, budget){
    if (s.over || s.turn !== p) return null;
    const m = choose(s, p, diff || 3, budget);
    if (!m) return null;
    if (s.pend) return { k: 'remove', at: m.r };
    return m.f < 0 ? { k: 'place', at: m.t } : { k: 'move', from: m.f, to: m.t };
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
      if (out) { out.un = un; un.push(snap); if (un.length > 20) un.shift(); }
      return out;
    };
  }

  /* ---------- view ---------- */
  A.css(`.g-mills .kit-stage{padding:8px}.g-mills .kit-note{min-height:22px}`);
  function mount(el, ctx){
    const K = A.kit, wrap = document.createElement('div');
    wrap.className = 'g-mills'; wrap.style.cssText = 'position:absolute;inset:0'; el.append(wrap);
    const k = K.frame(wrap), O = ctx.opts || {}, HINT = O.hints !== false, MARK = O.mark === true;
    let s = null, sel = -1, anims = [], raf = 0, shake = 0;
    const mine = () => !!s && !s.over && ctx.isMine(s.turn) && !(ctx.players[s.turn] && ctx.players[s.turn].bot);
    const geo = (w, h) => { const m = Math.min(w, h), pad = m * .09, u = (m - pad * 2) / 6, ox = (w - m) / 2 + pad, oy = (h - m) / 2 + pad; return { u, ox, oy, m, X: x => ox + x * u, Y: y => oy + y * u }; };
    const c = K.canvas(k.stage, draw, 1);
    function draw(g, w, h){
      g.clearRect(0, 0, w, h);
      if (!s) return;
      const L = layout(s.men), gm = geo(w, h), now = performance.now(), r = gm.u * .31;
      g.fillStyle = '#efe3c1'; g.fillRect((w - gm.m) / 2, (h - gm.m) / 2, gm.m, gm.m);
      g.strokeStyle = '#1a1a1a'; g.lineWidth = 1.5; g.strokeRect((w - gm.m) / 2 + 1, (h - gm.m) / 2 + 1, gm.m - 2, gm.m - 2);
      g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath();
      L.edges.forEach(([a, b]) => { g.moveTo(gm.X(L.pts[a][0]), gm.Y(L.pts[a][1])); g.lineTo(gm.X(L.pts[b][0]), gm.Y(L.pts[b][1])); });
      g.stroke();
      const lg = mine() ? legal(s) : { steps: {}, remove: [] };
      const targets = new Set(!HINT ? [] : sel >= 0 && lg.steps && lg.steps[sel] ? lg.steps[sel] : lg.steps && lg.steps[-1] && sel < 0 ? lg.steps[-1] : []);
      const rem = new Set(HINT ? lg.remove || [] : []), movable = new Set(HINT && lg.steps ? Object.keys(lg.steps).map(Number).filter(i => i >= 0) : []);
      if (MARK && s.last && s.last.mill && !s.over) { g.strokeStyle = '#c4503e'; g.lineWidth = 4; g.beginPath(); s.last.mill.forEach((i, j) => j ? g.lineTo(gm.X(L.pts[i][0]), gm.Y(L.pts[i][1])) : g.moveTo(gm.X(L.pts[i][0]), gm.Y(L.pts[i][1]))); g.stroke(); }
      for (let i = 0; i < L.n; i++) {
        const x = gm.X(L.pts[i][0]), y = gm.Y(L.pts[i][1]), v = s.b.charCodeAt(i) - 48;
        if (!v) {
          g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(x, y, r * .22, 0, 7); g.fill();
          if (targets.has(i)) { g.strokeStyle = '#4d8a5c'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r * .62, 0, 7); g.stroke(); g.fillStyle = 'rgba(77,138,92,.28)'; g.fill(); }
          if (MARK && s.last && s.last.from === i) { g.strokeStyle = '#c4503e'; g.lineWidth = 2; g.setLineDash([4, 4]); g.beginPath(); g.arc(x, y, r * .8, 0, 7); g.stroke(); g.setLineDash([]); }
          continue;
        }
        let rad = r, y2 = y;
        const an = anims.find(a => a.to === i);
        if (an) { const t = Math.min(1, (now - an.t0) / 220), e = 1 - (1 - t) * (1 - t); const fx = an.from >= 0 ? gm.X(L.pts[an.from][0]) : x, fy = an.from >= 0 ? gm.Y(L.pts[an.from][1]) : y; if (an.from < 0) rad = r * (.5 + .5 * e); const px = fx + (x - fx) * e, py = fy + (y - fy) * e; if (t >= 1) an.done = true; g.fillStyle = v === 1 ? '#faf8f3' : '#1a1a1a'; g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.beginPath(); g.arc(px, py, rad, 0, 7); g.fill(); g.stroke(); continue; }
        if (sel === i) y2 = y - 3;
        g.fillStyle = v === 1 ? '#faf8f3' : '#1a1a1a'; g.strokeStyle = '#1a1a1a'; g.lineWidth = 2;
        g.beginPath(); g.arc(x, y2, rad, 0, 7); g.fill(); g.stroke();
        if (v === 2) { g.strokeStyle = '#faf8f3'; g.lineWidth = 1; g.beginPath(); g.arc(x, y2, rad * .62, 0, 7); g.stroke(); } else { g.strokeStyle = '#1a1a1a'; g.lineWidth = 1; g.beginPath(); g.arc(x, y2, rad * .62, 0, 7); g.stroke(); }
        if (MARK && s.last && s.last.to === i) { g.fillStyle = '#c4503e'; g.beginPath(); g.arc(x, y2, rad * .2, 0, 7); g.fill(); }
        if (sel === i) { g.strokeStyle = '#4d8a5c'; g.lineWidth = 3; g.beginPath(); g.arc(x, y2, rad * 1.25, 0, 7); g.stroke(); }
        else if (rem.has(i)) { g.strokeStyle = '#c4503e'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, rad * 1.25, 0, 7); g.stroke(); }
        else if (movable.has(i) && sel < 0) { g.strokeStyle = '#4d8a5c'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, rad * 1.22, 0, 7); g.stroke(); }
      }
      anims.filter(a => a.rem != null && a.rem >= 0 && !a.done2).forEach(a => {
        const t = Math.min(1, (now - a.t0 - 260) / 240); if (t < 0) return; if (t >= 1) { a.done2 = true; return; }
        const x = gm.X(L.pts[a.rem][0]), y = gm.Y(L.pts[a.rem][1]); g.globalAlpha = 1 - t; g.fillStyle = a.remCol === 1 ? '#faf8f3' : '#1a1a1a'; g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r * (1 + .3 * t), 0, 7); g.fill(); g.stroke(); g.globalAlpha = 1;
      });
      if (shake > now) { g.fillStyle = 'rgba(196,80,62,.12)'; g.fillRect((w - gm.m) / 2, (h - gm.m) / 2, gm.m, gm.m); }
    }
    function loop(){
      const now = performance.now();
      anims = anims.filter(a => now - a.t0 < 560);
      c.redraw();
      raf = anims.length || shake > now ? requestAnimationFrame(loop) : 0;
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    const bad = msg => { ctx.sfx('bad'); shake = performance.now() + 280; if (msg) k.note(msg); kick(); };
    function pointAt(e){
      const L = layout(s.men), p = c.point(e), gm = geo(c.w, c.h);
      let best = -1, bd = 1e9;
      for (let i = 0; i < L.n; i++) { const d = (gm.X(L.pts[i][0]) - p.x) ** 2 + (gm.Y(L.pts[i][1]) - p.y) ** 2; if (d < bd) { bd = d; best = i; } }
      return bd <= (gm.u * .55) ** 2 ? best : -1;
    }
    c.el.addEventListener('pointerdown', e => {
      if (!mine()) return;
      const i = pointAt(e); if (i < 0) return;
      const lg = legal(s), v = s.b.charCodeAt(i) - 48;
      if (s.pend) { if (lg.remove.includes(i)) { ctx.send({ k: 'remove', at: i }); return; } return bad(v === s.turn + 1 ? 'Take one of the other color' : v ? 'That man is in a mill. Take another' : ''); }
      if (lg.place) { if (!v) ctx.send({ k: 'place', at: i }); else bad('Place on an empty point'); return; }
      if (v === s.turn + 1) { if (lg.steps[i]) { sel = sel === i ? -1 : i; ctx.sfx('tap'); c.redraw(); } else bad(fl() ? '' : 'That man is blocked'); return; }
      if (sel >= 0 && !v && lg.steps[sel] && lg.steps[sel].includes(i)) { const f = sel; sel = -1; ctx.send({ k: 'move', from: f, to: i }); return; }
      if (!v && sel < 0) return bad('Tap one of your men first');
      bad();
    });
    const fl = () => s && s.fly && s.men > 3 && !s.hand[s.turn] && s.on[s.turn] === 3;
    function paintButtons(){
      if (!s || s.over || !s.un) { k.buttons([]); return; }
      k.buttons([{ label: 'Undo', disabled: !(s.un.length && mine()), onClick: () => ctx.send({ k: 'undo' }) }]);
    }
    function note(){
      if (s.over) return k.note(s.why);
      const who = NAMES[s.turn], you = mine() && ctx.me >= 0;
      if (ctx.players[s.turn] && ctx.players[s.turn].bot) return k.note(who + (s.pend ? ' made a mill' : ' is thinking'));
      if (s.pend) return k.note((you ? 'Mill. ' : who + ' made a mill. ') + 'Remove one ' + NAMES[1 - s.turn] + ' man');
      if (s.hand[s.turn]) return k.note((you ? 'Your move, ' : '') + who + (you ? '' : ' to play') + ': place a man (' + s.hand[s.turn] + ' left)');
      k.note((you ? 'Your move, ' : '') + who + (you ? '' : ' to play') + (fl() ? ': three men left, so you can fly' : ': slide a man to a neighbor'));
    }
    ctx.onState((next, prev) => {
      const had = s; s = next; sel = -1;
      if (prev && next.seq !== prev.seq && next.last) {
        const l = next.last;
        if (had && had.pend && l.rem >= 0 && prev.pend) { anims.push({ to: -9, from: -9, rem: l.rem, remCol: 3 - (l.p + 1), t0: performance.now() }); ctx.sfx('pop'); }
        else { anims.push({ to: l.to, from: l.from, t0: performance.now() }); ctx.sfx(l.mill ? 'good' : 'place'); }
      }
      k.stats([['White', s.hand[0] + s.on[0]], ['Black', s.hand[1] + s.on[1]], ['To place', s.hand[0] + '-' + s.hand[1]]]);
      note(); paintButtons(); c.redraw(); kick();
    });
    return { destroy(){ cancelAnimationFrame(raf); c.destroy(); k.destroy(); wrap.remove(); } };
  }

  const G = {
    id: 'mills', title: 'Mills', tagline: 'Three in a row takes a man', cat: 'classic', kind: 'turn', look: 'paper', pace: 650,
    players: { min: 2, max: 2 }, modes: ['ai', 'local', 'party'],
    how: 'White starts. Place your men one at a time, then slide them along the lines to an empty neighbor. Three in a row is a mill: remove one enemy man that is not in a mill. You lose with two men left or no legal move. With three men you may fly anywhere.',
    colors: ['#a8794a', '#3a2412'],
    options: [
      { id: 'men', label: 'Men each', hint: 'Nine is the classic game. Three is quick and has no removing', type: 'select', choices: [{ v: 3, label: '3 men' }, { v: 6, label: '6 men' }, { v: 9, label: '9 men' }, { v: 12, label: '12 men' }], default: 9 },
      { id: 'fly', label: 'Flying', hint: 'With three men left you may jump to any empty point', type: 'toggle', default: true },
      { id: 'hints', label: 'Show legal moves', hint: 'Green rings on men you can move and points they can reach, red rings on men you may take', type: 'toggle', default: true },
      { id: 'mark', label: 'Mark the last move', hint: 'Show where the last man moved and the last mill', type: 'toggle', default: false },
      { id: 'first', label: 'Who starts', hint: 'White starts the classic game', type: 'select', choices: [{ v: 'white', label: 'White' }, { v: 'black', label: 'Black' }, { v: 'random', label: 'Random' }], default: 'white' },
      { id: 'undo', label: 'Allow undo', hint: 'Take back moves when playing the computer', type: 'toggle', default: true }
    ],
    cover(){
      const L = layout(9), X = x => 66 + x * 63.3, Y = y => 66 + y * 63.3;
      let d = '';
      L.edges.forEach(([a, b]) => { d += `M${X(L.pts[a][0])} ${Y(L.pts[a][1])}L${X(L.pts[b][0])} ${Y(L.pts[b][1])}`; });
      const man = (i, w) => `<circle cx="${X(L.pts[i][0])}" cy="${Y(L.pts[i][1])}" r="23" fill="${w ? '#faf8f3' : '#1a1a1a'}" stroke="#1a1a1a" stroke-width="5"/>`;
      const at = (x, y) => L.pts.findIndex(p => p[0] === x && p[1] === y);
      return `<svg viewBox="0 0 512 512"><rect width="512" height="512" fill="#faf8f3"/><rect x="24" y="24" width="464" height="464" rx="6" fill="#efe3c1" stroke="#1a1a1a" stroke-width="6"/><path d="${d}" stroke="#1a1a1a" stroke-width="6" stroke-linecap="round" fill="none"/>` +
        `<path d="M${X(0)} ${Y(0)}H${X(6)}" stroke="#c4503e" stroke-width="12" stroke-linecap="round"/>` +
        [[0, 0, 1], [3, 0, 1], [6, 0, 1], [3, 1, 0], [1, 3, 0], [5, 5, 1], [3, 5, 0], [0, 6, 0], [6, 3, 1], [2, 2, 1], [4, 4, 0]].map(([x, y, w]) => man(at(x, y), w)).join('') + '</svg>';
    },
    init, action, result, ai, mount,
    _: { layout, legal, takeable, inMill, pos }
  };
  withUndo(G);
  A.register(G);
})();
