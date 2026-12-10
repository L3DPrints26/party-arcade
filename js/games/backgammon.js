/* Backgammon: full rules, hits, bar, bearing off, gammons, optional doubling cube. Five computer levels. */
(function(){
  'use strict';
  const A = Arcade;
  const NAMES = ['White', 'Black'];

  /* ---------- rules. White (0) moves from point 24 down to 1, Black (1) from point 1 up to 24. Index i = point i+1. ---------- */
  const cnt = (st, i, q) => q === 0 ? Math.max(st.pts[i], 0) : Math.max(-st.pts[i], 0);
  const pip = (p, i) => p === 0 ? i + 1 : 24 - i;
  const sig = st => st.pts.join() + '|' + st.bar + '|' + st.off;
  const clone = st => ({ pts: st.pts.slice(), bar: st.bar.slice(), off: st.off.slice() });
  const startPts = () => { const a = new Array(24).fill(0); a[23] = 2; a[12] = 5; a[7] = 3; a[5] = 5; a[0] = -2; a[11] = -5; a[16] = -3; a[18] = -5; return a; };
  // single steps of side p with one die: [from, to], from -1 = bar, to -2 = bearing off
  function steps1(st, p, die){
    const out = [], dir = p === 0 ? -1 : 1, o = 1 - p;
    if (st.bar[p] > 0) { const to = p === 0 ? 24 - die : die - 1; if (cnt(st, to, o) < 2) out.push([-1, to]); return out; }
    let allHome = true, far = -1;
    for (let i = 0; i < 24; i++) {
      if (!cnt(st, i, p)) continue;
      if (p === 0 ? i > 5 : i < 18) allHome = false;
      far = Math.max(far, pip(p, i));
    }
    for (let i = 0; i < 24; i++) {
      if (!cnt(st, i, p)) continue;
      const to = i + dir * die;
      if (to >= 0 && to <= 23) { if (cnt(st, to, o) < 2) out.push([i, to]); }
      else if (allHome) { const need = pip(p, i); if (die === need || (die > need && far <= need)) out.push([i, -2]); }
    }
    return out;
  }
  function step(st, p, from, to){
    const n = clone(st), o = 1 - p, sgn = p === 0 ? 1 : -1;
    if (from < 0) n.bar[p]--; else n.pts[from] -= sgn;
    if (to === -2) n.off[p]++;
    else { if (cnt(n, to, o) === 1) { n.pts[to] = 0; n.bar[o]++; } n.pts[to] += sgn; }
    return n;
  }
  const MEMO = new Map();
  function maxUse(st, p, dice){
    if (!dice.length) return 0;
    const key = sig(st) + '/' + p + '/' + dice.join('');
    const hit = MEMO.get(key); if (hit !== undefined) return hit;
    let best = 0;
    const seen = new Set();
    for (let di = 0; di < dice.length && best < dice.length; di++) {
      const d = dice[di]; if (seen.has(d)) continue; seen.add(d);
      const list = steps1(st, p, d); if (!list.length) continue;
      const rest = dice.slice(); rest.splice(di, 1);
      for (const [f, t] of list) { const v = 1 + maxUse(step(st, p, f, t), p, rest); if (v > best) best = v; if (best === dice.length) break; }
    }
    if (MEMO.size > 60000) MEMO.clear();
    MEMO.set(key, best);
    return best;
  }
  // moves that may start the rest of this turn: the whole roll must be used if it can be, else the larger die
  function legal(s){
    const st = s, p = s.turn, dice = s.dice;
    if (!dice.length || s.over) return [];
    const M = maxUse(st, p, dice), out = [];
    if (!M) return out;
    const seen = new Set();
    for (let di = 0; di < dice.length; di++) {
      const d = dice[di]; if (seen.has(d)) continue; seen.add(d);
      const rest = dice.slice(); rest.splice(di, 1);
      for (const [f, t] of steps1(st, p, d)) if (1 + maxUse(step(st, p, f, t), p, rest) === M) out.push({ from: f, to: t, die: d });
    }
    if (M === 1 && dice.length === 2 && dice[0] !== dice[1] && !s.played) {
      const big = Math.max(dice[0], dice[1]);
      if (out.some(m => m.die === big)) return out.filter(m => m.die === big);
    }
    return out;
  }
  const rollDie = () => 1 + Math.floor(Math.random() * 6);
  function init(players, opts){
    opts = opts || {};
    let a, b; do { a = rollDie(); b = rollDie(); } while (a === b);
    const s = { pts: startPts(), bar: [0, 0], off: [0, 0], turn: a > b ? 0 : 1, dice: [a, b], roll: [a, b], rolled: true, played: 0, openRoll: [a, b],
      cubeOn: !!opts.cube, cube: 1, owner: -1, offer: false, last: { p: a > b ? 0 : 1, roll: [a, b], moves: [], opening: true }, over: false, win: null, mult: 1, pointsWon: 0, why: '', seq: 0 };
    return s;
  }
  function endTurn(s){
    s.turn = 1 - s.turn; s.dice = []; s.rolled = false; s.played = 0;
  }
  function finish(s, p){
    const o = 1 - p, loser = o;
    let mult = 1;
    if (!s.off[loser]) {
      mult = 2;
      const homeLo = p === 0 ? 0 : 18;
      if (s.bar[loser] > 0 || s.pts.some((v, i) => i >= homeLo && i < homeLo + 6 && cnt(s, i, loser))) mult = 3;
    }
    s.over = true; s.win = p; s.mult = mult; s.pointsWon = s.cube * mult;
    s.why = NAMES[p] + ' bears off all fifteen' + (mult === 3 ? ' (backgammon)' : mult === 2 ? ' (gammon)' : '');
  }
  const canDouble = (s, p) => s.cubeOn && !s.over && !s.offer && !s.rolled && s.turn === p && (s.owner === -1 || s.owner === p) && s.cube < 64 && !s.openPending;
  function action(s, p, a){
    if (!a || s.over || p !== s.turn) return null;
    if (s.offer) {
      if (a.k === 'take') { s.cube *= 2; s.owner = p; s.offer = false; s.turn = 1 - p; s.seq++; s.last = { p, note: NAMES[p] + ' takes. Cube at ' + s.cube, moves: [] }; return s; }
      if (a.k === 'drop') { s.over = true; s.win = 1 - p; s.pointsWon = s.cube; s.mult = 1; s.why = NAMES[p] + ' passes the double'; s.seq++; return s; }
      return null;
    }
    if (a.k === 'double') {
      if (!canDouble(s, p)) return null;
      s.offer = true; s.turn = 1 - p; s.seq++; s.last = { p, note: NAMES[p] + ' doubles to ' + s.cube * 2, moves: [] };
      return s;
    }
    if (a.k === 'roll') {
      if (s.rolled) return null;
      const x = rollDie(), y = rollDie();
      s.roll = [x, y]; s.dice = x === y ? [x, x, x, x] : [x, y]; s.rolled = true; s.played = 0; s.seq++;
      s.last = { p, roll: [x, y], moves: [] };
      if (!legal(s).length) { s.last.blocked = true; endTurn(s); }
      return s;
    }
    if (a.k !== 'move' || !s.rolled) return null;
    const m = legal(s).find(q => q.from === a.from && q.die === a.die);
    if (!m) return null;
    const hit = m.to >= 0 && cnt(s, m.to, 1 - p) === 1;
    const n = step(s, p, m.from, m.to);
    s.pts = n.pts; s.bar = n.bar; s.off = n.off;
    const di = s.dice.indexOf(m.die); s.dice.splice(di, 1);
    s.played++; s.seq++;
    s.last.moves.push({ from: m.from, to: m.to, hit, die: m.die });
    if (s.off[p] === 15) { s.dice = []; finish(s, p); return s; }
    if (!s.dice.length || !legal(s).length) endTurn(s);
    return s;
  }
  function result(s){
    if (!s.over) return null;
    return { winner: s.win, draw: false, text: s.why + (s.pointsWon > 1 || s.cubeOn ? '. ' + s.pointsWon + (s.pointsWon === 1 ? ' point' : ' points') : ''), scores: s.win === 0 ? [s.pointsWon, 0] : [0, s.pointsWon] };
  }
  const pips = (st, p) => { let n = st.bar[p] * 25; for (let i = 0; i < 24; i++) n += cnt(st, i, p) * pip(p, i); return n; };

  /* ---------- computer ---------- */
  const SHOT = [0, 11, 12, 14, 15, 15, 17, 6, 6, 5, 3, 2, 3];
  function evaluate(st, p, deep){
    const o = 1 - p;
    let sc = (pips(st, o) - pips(st, p)) + (st.off[p] - st.off[o]) * 2;
    let lowO = 99, highP = -1;
    // contact: some White checker still has to pass some Black checker
    let w = -1, b = 99;
    for (let i = 0; i < 24; i++) { if (st.pts[i] > 0) w = Math.max(w, i); if (st.pts[i] < 0) b = Math.min(b, i); }
    void lowO; void highP;
    const contact = st.bar[0] > 0 || st.bar[1] > 0 || w > b;
    if (!contact) return sc;
    // exposed single checkers
    const attackers = (q, i) => { // distances from the enemy checkers of side q's opponent that can reach point i
      const out = [];
      const e = 1 - q;
      if (st.bar[e] > 0) { const d = e === 0 ? 24 - i : i + 1; if (d <= 12) out.push(d); }
      for (let j = 0; j < 24; j++) if (cnt(st, j, e)) { const d = e === 0 ? j - i : i - j; if (d > 0 && d <= 12) out.push(d); }
      return out;
    };
    const shot = (q, i) => { const ds = attackers(q, i); if (!ds.length) return 0; return Math.min(1, ds.reduce((a, d) => a + SHOT[d] / 36, 0) * .8); };
    let run = 0, best = 0;
    for (let k = 0; k < 24; k++) {
      const i = p === 0 ? 23 - k : k;     // walk from my starting side toward home
      const c = cnt(st, i, p), e = cnt(st, i, o);
      if (c === 1) sc -= shot(p, i) * (25 - pip(p, i) + 10) * (deep ? 1 : 1.2);
      if (e === 1) sc += shot(o, i) * (25 - pip(o, i) + 10) * .55;
      if (c >= 2) {
        const home = p === 0 ? i <= 5 : i >= 18, mid = p === 0 ? i <= 11 : i >= 12;
        sc += home ? 4 : mid ? 2.6 : 1.4;
        run++; if (run > best) best = run;
        if (c > 4) sc -= (c - 4) * 1.6;
      } else run = 0;
    }
    if (best >= 3) sc += best * best * 1.1;
    sc -= st.bar[p] * 11; sc += st.bar[o] * 9;
    return sc;
  }
  // every complete way to play the dice: [{ moves: [[from, die]], st }]
  function sequences(st, p, dice){
    const leaves = new Map(), seen = new Set();
    let max = 0;
    (function rec(cur, rem, moves){
      const key = sig(cur) + '/' + rem.join();
      if (seen.has(key)) return; seen.add(key);
      let any = false; const tried = new Set();
      for (let di = 0; di < rem.length; di++) {
        const d = rem[di]; if (tried.has(d)) continue; tried.add(d);
        const list = steps1(cur, p, d); if (!list.length) continue;
        any = true;
        const nrem = rem.slice(); nrem.splice(di, 1);
        for (const [f, t] of list) rec(step(cur, p, f, t), nrem, moves.concat([[f, d]]));
      }
      if (!any) { const k = sig(cur); const old = leaves.get(k); if (!old || moves.length > old.moves.length || (moves.length === 1 && old.moves.length === 1 && moves[0][1] > old.moves[0][1])) leaves.set(k, { moves, st: cur }); if (moves.length > max) max = moves.length; }
    })(st, dice, []);
    let list = [...leaves.values()].filter(l => l.moves.length === max);
    if (max === 1 && dice.length === 2 && dice[0] !== dice[1]) { const big = Math.max(...dice), l2 = list.filter(l => l.moves[0][1] === big); if (l2.length) list = l2; }
    return list;
  }
  function rolls(){ const out = []; for (let a = 1; a <= 6; a++) for (let b = a; b <= 6; b++) out.push({ d: a === b ? [a, a, a, a] : [a, b], w: a === b ? 1 : 2 }); return out; }
  const ROLLS = rolls();
  function pickSequence(s, p, diff, budget){
    const dice = s.dice.slice(), st = { pts: Int8Array.from(s.pts), bar: s.bar.slice(), off: s.off.slice() };
    const list = sequences(st, p, dice);
    if (!list.length) return null;
    if (diff === 1) return list[(Math.random() * list.length) | 0];
    let best = null, bv = -1e9;
    const scored = list.map(l => {
      let v;
      if (diff === 2) {
        const hits = l.moves.filter(m => { return false; }).length; void hits;
        v = (l.st.bar[1 - p] - st.bar[1 - p]) * 9 + (l.st.off[p] - st.off[p]) * 5 + (pips(st, p) - pips(l.st, p)) * .2 + Math.random() * 14;
        for (let i = 0; i < 24; i++) if (cnt(l.st, i, p) === 1) v -= 5;
      } else if (diff === 3) v = evaluate(l.st, p, false) * .5 + Math.random() * 18;
      else v = evaluate(l.st, p, false) + Math.random() * (diff === 4 ? 22 : 0.01);
      return { l, v };
    });
    scored.sort((a, b) => b.v - a.v);
    if (diff >= 5 && scored.length > 1) {
      const top = scored.slice(0, Math.max(2, Math.round(7 * (budget || 1))));
      top.forEach(c => {
        let tot = 0;
        for (const r of ROLLS) {
          const reply = sequences(c.l.st, 1 - p, r.d);
          if (!reply.length) { tot += r.w * evaluate(c.l.st, p, true); continue; }
          let rb = null, rv = -1e9;
          for (const q of reply) { const v = evaluate(q.st, 1 - p, true); if (v > rv) { rv = v; rb = q; } }
          tot += r.w * evaluate(rb.st, p, true);
        }
        c.v = tot / 36;
      });
      top.sort((a, b) => b.v - a.v);
      return top[0].l;
    }
    for (const c of scored) if (c.v > bv) { bv = c.v; best = c.l; }
    return best;
  }
  const winChance = (s, p) => { const d = pips(s, 1 - p) - pips(s, p), avg = (pips(s, 0) + pips(s, 1)) / 2; return 1 / (1 + Math.exp(-1.7 * d / (.13 * avg + 4))); };
  let PLAN = null;
  function ai(s, p, diff, budget){
    if (s.over || s.turn !== p) return null;
    diff = diff || 3;
    if (s.offer) return { k: winChance(s, p) >= (diff >= 4 ? .25 : .05) ? 'take' : 'drop' };
    if (!s.rolled) {
      if (canDouble(s, p) && diff >= 3 && s.mv !== 0) { const w = winChance(s, p); if (w >= (diff === 3 ? .8 : .72) && w < .92 && (s.bar[0] + s.bar[1] === 0)) return { k: 'double' }; }
      return { k: 'roll' };
    }
    const key = sig(s) + '/' + s.dice.join('');
    if (PLAN && PLAN.key === key && PLAN.moves.length) { const m = PLAN.moves.shift(); return advance(s, p, m); }
    const pick = pickSequence(s, p, diff, budget);
    if (!pick) return null;
    PLAN = { moves: pick.moves.slice() };
    return advance(s, p, PLAN.moves.shift());
  }
  function advance(s, p, m){
    // remember the position we expect after this move, so the next call can continue the same plan
    const st = step({ pts: Int8Array.from(s.pts), bar: s.bar.slice(), off: s.off.slice() }, p, m[0], steps1({ pts: Int8Array.from(s.pts), bar: s.bar.slice(), off: s.off.slice() }, p, m[1]).find(x => x[0] === m[0])[1]);
    const rest = s.dice.slice(); rest.splice(rest.indexOf(m[1]), 1);
    PLAN.key = sig(st) + '/' + rest.join('');
    return { k: 'move', from: m[0], die: m[1] };
  }

  /* ---------- undo a move of your own turn (never a roll) ---------- */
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
      if (!un) return a0.call(this, s, p, a);
      let snap = null;
      if (p === s.hu && a && a.k === 'move') { delete s.un; snap = JSON.stringify(s); s.un = un; }
      const out = a0.call(this, s, p, a);
      if (out) { out.un = un; if (snap) un.push(snap); if (out.turn !== p || out.over || (a && a.k !== 'move')) un.length = 0; }
      return out;
    };
  }

  /* ---------- view ---------- */
  const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
  A.css(`.g-backgammon .kit-stage{padding:6px 4px}.g-backgammon .kit-note{min-height:38px;font-size:13px;white-space:pre-line}`);
  const ptName = (p, i) => i === -1 ? 'bar' : i === -2 ? 'off' : String(pip(p, i));
  const moveText = last => last.moves.map(m => ptName(last.p, m.from) + '/' + ptName(last.p, m.to) + (m.hit ? '*' : '')).join(', ');

  function mount(el, ctx){
    const K = A.kit, wrap = document.createElement('div');
    wrap.className = 'g-backgammon'; wrap.style.cssText = 'position:absolute;inset:0'; el.append(wrap);
    const k = K.frame(wrap);
    let s = null, sel = null, anims = [], raf = 0, rolling = 0;
    const O = ctx.opts || {}, flip = () => ctx.me === 1;
    const mine = () => !!s && !s.over && ctx.isMine(s.turn) && !(ctx.players[s.turn] && ctx.players[s.turn].bot);
    const RATIO = 14 / 11.8;
    // column and row of a point, in drawing space (row 0 = top)
    function slot(i){
      let col, row;
      if (i < 12) { row = 1; col = i < 6 ? 12 - i : 11 - i; } else { row = 0; col = i < 18 ? i - 12 : i - 11; }
      if (flip()) { col = 12 - col; row = 1 - row; }
      return { col, row };
    }
    const c = K.canvas(k.stage, draw, RATIO);
    const geo = (w, h) => { const u = Math.min(w / 14, h / 11.8); return { u, ox: (w - u * 14) / 2, oy: (h - u * 11.8) / 2 }; };
    function checker(g, x, y, r, p, ghost){
      g.globalAlpha = ghost ? .45 : 1;
      g.fillStyle = p === 0 ? '#faf8f3' : '#1a1a1a'; g.strokeStyle = '#1a1a1a'; g.lineWidth = 1.8;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke();
      g.lineWidth = 1; g.strokeStyle = p === 0 ? '#1a1a1a' : '#faf8f3'; g.beginPath(); g.arc(x, y, r * .6, 0, 7); g.stroke();
      g.globalAlpha = 1;
    }
    function drawDie(g, x, y, sz, v, used){
      g.fillStyle = used ? '#e6e0d0' : '#fffdf8'; g.strokeStyle = '#1a1a1a'; g.lineWidth = 2;
      g.beginPath(); g.roundRect ? g.roundRect(x, y, sz, sz, sz * .16) : g.rect(x, y, sz, sz); g.fill(); g.stroke();
      g.fillStyle = used ? '#9a958a' : '#1a1a1a';
      PIPS[v].forEach(q => { g.beginPath(); g.arc(x + sz * (.24 + (q % 3) * .26), y + sz * (.24 + Math.floor(q / 3) * .26), sz * .07, 0, 7); g.fill(); });
    }
    const dests = () => {
      if (!s || !mine() || !sel) return [];
      return legal(s).filter(m => m.from === sel.from);
    };
    function draw(g, w, h){
      g.clearRect(0, 0, w, h);
      if (!s) return;
      const gm = geo(w, h), u = gm.u, now = performance.now(), r = u * .45;
      const X = col => gm.ox + col * u, bh = 11.8 * u;
      // board
      g.fillStyle = '#efe3c1'; g.fillRect(X(0), gm.oy, u * 13, bh);
      g.fillStyle = '#d9cdb2'; g.fillRect(X(6), gm.oy, u, bh);
      g.fillStyle = '#e6dcc4'; g.fillRect(X(13), gm.oy, u, bh);
      g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.strokeRect(X(0) + 1, gm.oy + 1, u * 14 - 2, bh - 2); g.beginPath(); g.moveTo(X(6), gm.oy); g.lineTo(X(6), gm.oy + bh); g.moveTo(X(7), gm.oy); g.lineTo(X(7), gm.oy + bh); g.moveTo(X(13), gm.oy); g.lineTo(X(13), gm.oy + bh); g.stroke();
      const ds = O.hints === false ? [] : dests(), destSet = new Map(ds.map(m => [m.to, m]));
      const lastPts = new Set(); if (O.lastmark === true && s.last && s.last.moves) s.last.moves.forEach(m => { if (m.from >= 0) lastPts.add(m.from); if (m.to >= 0) lastPts.add(m.to); });
      const legalAll = mine() ? legal(s) : [], movable = new Set(O.hints === false ? [] : legalAll.map(m => m.from));
      for (let i = 0; i < 24; i++) {
        const sl = slot(i), x = X(sl.col), top = sl.row === 0, y0 = top ? gm.oy : gm.oy + bh, y1 = top ? gm.oy + 5 * u : gm.oy + bh - 5 * u;
        g.fillStyle = (i % 2) ? '#c8b98f' : '#a6966b';
        g.beginPath(); g.moveTo(x + 1, y0); g.lineTo(x + u - 1, y0); g.lineTo(x + u / 2, y1); g.closePath(); g.fill();
        g.strokeStyle = '#1a1a1a'; g.lineWidth = 1; g.stroke();
        if (lastPts.has(i)) { g.strokeStyle = '#c4503e'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x + 1, y0); g.lineTo(x + u - 1, y0); g.lineTo(x + u / 2, y1); g.closePath(); g.stroke(); }
        if (destSet.has(i)) { g.fillStyle = 'rgba(77,138,92,.35)'; g.beginPath(); g.moveTo(x + 1, y0); g.lineTo(x + u - 1, y0); g.lineTo(x + u / 2, y1); g.closePath(); g.fill(); g.strokeStyle = '#4d8a5c'; g.lineWidth = 2.4; g.stroke(); }
        const n = Math.abs(s.pts[i]), p = s.pts[i] > 0 ? 0 : 1;
        if (!n) continue;
        const sp = n <= 5 ? .92 * u : (5 * u - .92 * u) / (n - 1);
        let shown = n; const an = anims.find(a => a.to === i && a.t0 + 280 > now); if (an) shown = n - 1;
        for (let q = 0; q < shown; q++) checker(g, x + u / 2, top ? gm.oy + u * .5 + q * sp : gm.oy + bh - u * .5 - q * sp, r, p);
        if (n > 5) { g.fillStyle = p === 0 ? '#1a1a1a' : '#faf8f3'; g.font = '700 ' + Math.round(u * .5) + 'px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; const q = shown - 1; g.fillText(n, x + u / 2, top ? gm.oy + u * .5 + q * sp : gm.oy + bh - u * .5 - q * sp); }
        if (sel && sel.from === i) { const q = n - 1, yy = top ? gm.oy + u * .5 + q * sp : gm.oy + bh - u * .5 - q * sp; g.strokeStyle = '#4d8a5c'; g.lineWidth = 3; g.beginPath(); g.arc(x + u / 2, yy, r * 1.22, 0, 7); g.stroke(); }
        else if (movable.has(i) && !sel) { const q = n - 1, yy = top ? gm.oy + u * .5 + q * sp : gm.oy + bh - u * .5 - q * sp; g.strokeStyle = '#4d8a5c'; g.lineWidth = 2; g.beginPath(); g.arc(x + u / 2, yy, r * 1.2, 0, 7); g.stroke(); }
      }
      // bar: White sits low, Black high (swapped when the board is turned)
      for (let p = 0; p < 2; p++) {
        const n = s.bar[p]; if (!n) continue;
        const low = (p === 0) !== flip();
        for (let q = 0; q < n; q++) checker(g, X(6) + u / 2, low ? gm.oy + bh - u * 1.3 - q * u * .9 : gm.oy + u * 1.3 + q * u * .9, r, p);
        if (mine() && s.turn === p && movable.has(-1)) { const yy = low ? gm.oy + bh - u * 1.3 : gm.oy + u * 1.3; g.strokeStyle = sel && sel.from === -1 ? '#4d8a5c' : '#4d8a5c'; g.lineWidth = sel && sel.from === -1 ? 3 : 2; g.beginPath(); g.arc(X(6) + u / 2, yy, r * 1.2, 0, 7); g.stroke(); }
      }
      // tray
      for (let p = 0; p < 2; p++) {
        const n = s.off[p], low = (p === 0) !== flip();
        for (let q = 0; q < n; q++) { const yy = low ? gm.oy + bh - u * .3 - q * u * .22 : gm.oy + u * .3 + q * u * .22; g.fillStyle = p === 0 ? '#faf8f3' : '#1a1a1a'; g.strokeStyle = '#1a1a1a'; g.lineWidth = 1.2; g.fillRect(X(13) + u * .12, yy - u * .09, u * .76, u * .18); g.strokeRect(X(13) + u * .12, yy - u * .09, u * .76, u * .18); }
      }
      if (destSet.has(-2)) { g.strokeStyle = '#4d8a5c'; g.lineWidth = 3; g.fillStyle = 'rgba(77,138,92,.3)'; g.fillRect(X(13), gm.oy + bh / 2 * ((s.turn === 0) !== flip() ? 1 : 0), u, bh / 2); g.strokeRect(X(13) + 1.5, gm.oy + bh / 2 * ((s.turn === 0) !== flip() ? 1 : 0) + 1.5, u - 3, bh / 2 - 3); }
      // dice in the middle of the right half
      const dcx = X(7) + u * 3, dy = gm.oy + bh / 2 - u * .75;
      const faces = rolling > now ? [1 + ((now / 70) | 0) % 6, 1 + ((now / 90 + 2) | 0) % 6] : s.roll;
      const rem = s.dice.slice();
      if (s.rolled || (s.last && s.last.roll)) {
        const list = s.roll[0] === s.roll[1] ? [0, 1, 2, 3] : [0, 1];
        list.forEach(q => {
          const v = s.roll[0] === s.roll[1] ? faces[0] : faces[q];
          const idx = rem.indexOf(v), used = !(rolling > now) && (idx < 0 ? true : (rem.splice(idx, 1), false));
          const sz = u * 1.25, n = list.length, px = dcx - (n * sz + (n - 1) * u * .2) / 2 + q * (sz + u * .2);
          drawDie(g, px, dy + (rolling > now ? Math.sin(now / 40 + q) * 3 : 0), sz, v, used);
        });
      }
      // cube
      if (s.cubeOn) {
        const cy = s.owner === -1 ? gm.oy + bh / 2 - u * .45 : ((s.owner === 0) !== flip() ? gm.oy + bh - u * 2.2 : gm.oy + u * 1.3);
        const cx = X(6) + u * .1, sz = u * .8;
        g.fillStyle = '#fffdf8'; g.strokeStyle = s.offer ? '#c4503e' : '#1a1a1a'; g.lineWidth = 2; g.fillRect(cx, cy, sz, sz); g.strokeRect(cx, cy, sz, sz);
        g.fillStyle = '#1a1a1a'; g.font = '700 ' + Math.round(sz * .55) + 'px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.owner === -1 && s.cube === 1 ? '64' : s.offer ? s.cube * 2 : s.cube, cx + sz / 2, cy + sz / 2 + 1);
      }
      // a checker in flight
      anims.forEach(a => {
        const t = (now - a.t0) / 280; if (t >= 1 || t < 0) return;
        const e = 1 - (1 - t) * (1 - t);
        g.fillStyle = 'rgba(0,0,0,0)';
        checker(g, a.fx + (a.tx - a.fx) * e, a.fy + (a.ty - a.fy) * e - Math.sin(t * Math.PI) * u * .5, r, a.p);
      });
    }
    function loop(){
      const now = performance.now();
      anims = anims.filter(a => now - a.t0 < 300);
      c.redraw();
      raf = anims.length || rolling > now ? requestAnimationFrame(loop) : 0;
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    function pointAt(e){
      const p = c.point(e), gm = geo(c.w, c.h), u = gm.u, bh = 11.8 * u;
      const col = Math.floor((p.x - gm.ox) / u);
      if (col === 13) return { tray: true };
      if (col === 6) return { bar: true };
      if (col < 0 || col > 12) return null;
      const row = p.y < gm.oy + bh / 2 ? 0 : 1;
      for (let i = 0; i < 24; i++) { const sl = slot(i); if (sl.col === col && sl.row === row) return { i }; }
      return null;
    }
    c.el.addEventListener('pointerdown', e => {
      if (!mine() || !s.rolled) return;
      const hit = pointAt(e); if (!hit) return;
      const all = legal(s);
      if (sel) {
        const opts = all.filter(m => m.from === sel.from);
        let to = hit.tray ? -2 : hit.i;
        let cand = opts.filter(m => m.to === to);
        if (cand.length) {
          // with two dice reaching the same place pick the smaller; off the board prefers the exact one
          cand.sort((a, b) => a.die - b.die);
          const m = hit.tray ? (cand.find(q => q.die === (s.turn === 0 ? sel.from + 1 : 24 - sel.from)) || cand[0]) : cand[0];
          sel = null; ctx.send({ k: 'move', from: m.from, die: m.die }); return;
        }
      }
      const from = hit.bar ? -1 : hit.i;
      if (from != null && !hit.tray && all.some(m => m.from === from)) {
        if (sel && sel.from === from) sel = null; else { sel = { from }; ctx.sfx('tap'); }
        c.redraw(); paintButtons(); return;
      }
      if (sel) { sel = null; c.redraw(); paintButtons(); }
      ctx.sfx('bad');
    });
    function paintButtons(){
      if (!s || s.over) { k.buttons([]); return; }
      const list = [], me = mine(), p = s.turn;
      if (me && s.offer) { list.push({ label: 'Take', primary: true, onClick: () => ctx.send({ k: 'take' }) }, { label: 'Pass', onClick: () => ctx.send({ k: 'drop' }) }); }
      else if (me && !s.rolled) {
        list.push({ label: 'Roll dice', primary: true, onClick: () => ctx.send({ k: 'roll' }) });
        if (canDouble(s, p)) list.push({ label: 'Double to ' + s.cube * 2, onClick: () => ctx.send({ k: 'double' }) });
      }
      if (s.un) list.push({ label: 'Undo move', disabled: !(me && s.un.length), onClick: () => { sel = null; ctx.send({ k: 'undo' }); } });
      k.buttons(list);
    }
    function note(){
      const l = s.last;
      if (s.over) return k.note(s.why + (s.cubeOn ? '. ' + s.pointsWon + ' point' + (s.pointsWon > 1 ? 's' : '') : ''));
      const who = NAMES[s.turn], you = mine() && ctx.me >= 0;
      const bot = ctx.players[s.turn] && ctx.players[s.turn].bot;
      let head = '';
      if (s.offer) head = bot ? who + ' is thinking about the double' : (you ? 'You are doubled to ' : who + ' is doubled to ') + s.cube * 2 + '. Take or pass?';
      else if (!s.rolled) head = bot ? who + ' to roll' : (you ? 'Your turn, ' + who + ': roll' : who + ' to roll');
      else if (bot) head = who + ' is playing';
      else head = (you ? 'Your move, ' : who + ' to move, ') + 'dice left: ' + s.dice.join(' ');
      if (!l) return k.note(s.openRoll ? 'Opening roll ' + s.openRoll[0] + ' and ' + s.openRoll[1] + ': ' + NAMES[s.turn] + ' starts. ' + head : head);
      let prev = '';
      if (l.opening && !l.moves.length) prev = 'Opening roll: White ' + s.openRoll[0] + ', Black ' + s.openRoll[1] + '. ' + NAMES[l.p] + ' starts';
      else if (l.note) prev = l.note;
      else if (l.blocked) prev = NAMES[l.p] + ' rolled ' + l.roll[0] + '-' + l.roll[1] + ' and cannot move';
      else if (l.roll && (l.p !== s.turn || s.over || !s.rolled)) prev = NAMES[l.p] + ' ' + l.roll[0] + '-' + l.roll[1] + ': ' + moveText(l);
      else if (l.roll && l.moves.length) prev = 'So far ' + moveText(l);
      k.note((prev ? prev + '\n' : '') + head);
    }
    ctx.onState((next, prev) => {
      s = next; if (!prev || next.seq !== prev.seq) sel = null;
      if (prev && next.seq !== prev.seq) {
        const l = next.last;
        if (l && l.roll && !prev.rolled && next.seq > prev.seq) { rolling = performance.now() + 450; ctx.sfx('deal'); }
        if (l && l.moves && l.moves.length && next.seq > prev.seq && l.moves.length > (prev.rolled && prev.last ? prev.last.moves.length : 0)) {
          const m = l.moves[l.moves.length - 1], gm = geo(c.w, c.h), u = gm.u, bh = 11.8 * u;
          const posOf = (idx, p, n) => {
            if (idx === -1) { const low = (p === 0) !== flip(); return [gm.ox + 6.5 * u, low ? gm.oy + bh - u * 1.3 : gm.oy + u * 1.3]; }
            if (idx === -2) { const low = (p === 0) !== flip(); return [gm.ox + 13.5 * u, low ? gm.oy + bh - u : gm.oy + u]; }
            const sl = slot(idx), top = sl.row === 0, sp = n <= 5 ? .92 * u : (5 * u - .92 * u) / Math.max(1, n - 1), q = Math.max(0, n - 1);
            return [gm.ox + (sl.col + .5) * u, top ? gm.oy + u * .5 + q * sp : gm.oy + bh - u * .5 - q * sp];
          };
          const a = posOf(m.from, l.p, Math.abs(prev.pts[m.from] || 0)), b = posOf(m.to, l.p, Math.abs(next.pts[m.to] || 1));
          anims.push({ fx: a[0], fy: a[1], tx: b[0], ty: b[1], to: m.to, p: l.p, t0: performance.now() });
          ctx.sfx(m.hit ? 'pop' : m.to === -2 ? 'good' : 'place');
        }
        if (next.offer || (l && l.note)) ctx.sfx('tap');
      }
      k.stats((O.pips === false ? [] : [['White pips', pips(s, 0)], ['Black pips', pips(s, 1)]]).concat([['Off', s.off[0] + ' - ' + s.off[1]]]).concat(s.cubeOn ? [['Cube', s.cube]] : []));
      note(); paintButtons(); c.redraw(); kick();
    });
    return { destroy(){ cancelAnimationFrame(raf); c.destroy(); k.destroy(); wrap.remove(); } };
  }

  const G = {
    id: 'backgammon', title: 'Backgammon', tagline: 'Roll, race, hit, bear off', cat: 'dice', kind: 'turn', look: 'paper', pace: 600,
    players: { min: 2, max: 2 }, modes: ['ai', 'local', 'party'],
    how: 'Roll two dice and move checkers by each number. White goes from point 24 down to 1, Black from 1 up to 24. A lone checker you land on is hit and must re-enter from the bar. Points with two or more checkers are blocked. Bring all fifteen home, then bear them off. First to bear off all wins.',
    colors: ['#8a6a3c', '#2a1d0e'],
    options: [
      { id: 'cube', label: 'Doubling cube', hint: 'Offer to double the stakes before you roll. The other side may take or pass', type: 'toggle', default: false },
      { id: 'hints', label: 'Legal move hints', hint: 'Ring the checkers you can move and light up where they can land', type: 'toggle', default: true },
      { id: 'pips', label: 'Show pip counts', hint: 'Show how far each side still has to go', type: 'toggle', default: true },
      { id: 'lastmark', label: 'Mark the last move', hint: 'Outline the points the last move used', type: 'toggle', default: false },
      { id: 'undo', label: 'Allow undo vs computer', hint: 'Take back a move before you finish your turn', type: 'toggle', default: true }
    ],
    cover(){
      const tri = (x, up, c) => `<path d="M${x} ${up ? 400 : 112}l36 ${up ? -230 : 230}l36 ${up ? 230 : -230}z" fill="${c}" stroke="#1a1a1a" stroke-width="5" stroke-linejoin="round"/>`;
      let t = ''; for (let i = 0; i < 5; i++) { t += tri(48 + i * 84, true, i % 2 ? '#a6966b' : '#d8c9a3'); t += tri(48 + i * 84, false, i % 2 ? '#d8c9a3' : '#a6966b'); }
      const ch = (x, y, w) => `<circle cx="${x}" cy="${y}" r="31" fill="${w ? '#faf8f3' : '#1a1a1a'}" stroke="#1a1a1a" stroke-width="6"/><circle cx="${x}" cy="${y}" r="18" fill="none" stroke="${w ? '#1a1a1a' : '#faf8f3'}" stroke-width="3"/>`;
      const die = (x, y, v, rot) => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-46" y="-46" width="92" height="92" rx="16" fill="#fffdf8" stroke="#1a1a1a" stroke-width="6"/>` + PIPS[v].map(q => `<circle cx="${(q % 3 - 1) * 24}" cy="${(Math.floor(q / 3) - 1) * 24}" r="8" fill="${v === 1 ? '#c4503e' : '#1a1a1a'}"/>`).join('') + '</g>';
      return `<svg viewBox="0 0 512 512"><rect width="512" height="512" fill="#faf8f3"/><rect x="20" y="96" width="472" height="320" rx="6" fill="#efe3c1" stroke="#1a1a1a" stroke-width="7"/>` + t +
        ch(84, 372, 1) + ch(84, 308, 1) + ch(84, 244, 1) + ch(252, 372, 0) + ch(252, 308, 0) + ch(420, 140, 1) + ch(420, 204, 1) + ch(168, 140, 0) + ch(168, 204, 0) + ch(168, 268, 0) +
        die(300, 256, 5, -10) + die(386, 290, 3, 14) + '</svg>';
    },
    init, action, result, ai, mount,
    _: { legal, steps1, step, maxUse, sequences, pips, cnt, evaluate, startPts }
  };
  withUndo(G);
  A.register(G);
})();
