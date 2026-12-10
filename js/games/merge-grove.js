/* Merge Grove: a calm merge puzzle. Open a crate to get a small piece, join two equal pieces to make the next size, hand finished pieces
   to the orders at the top. No timers, no lives. 72 levels, every one checked by a bot in tests/merge-grove.test.js. */
(function(){
  'use strict';
  const W = 5, H = 6, COUNT = 72, MAXT = 6;
  const C = { ink: '#1a1a1a', mute: '#6f6b63', line: '#d9d4c8', paper: '#faf8f3', ground: '#ece7da' };
  // chain: a family of pieces. shape is drawn with the tier shown as a number.
  const CHAINS = {
    bloom: { name: 'Bloom', color: '#c4503e', shape: 'circle', tiers: ['Seed', 'Sprout', 'Bud', 'Flower', 'Bouquet', 'Garland'] },
    stone: { name: 'Stone', color: '#8a867b', shape: 'square', tiers: ['Pebble', 'Rock', 'Slab', 'Block', 'Arch', 'Tower'] },
    wood: { name: 'Wood', color: '#d67d2c', shape: 'triangle', tiers: ['Twig', 'Stick', 'Plank', 'Beam', 'Frame', 'Cabin'] },
    water: { name: 'Water', color: '#3b6ea8', shape: 'diamond', tiers: ['Drop', 'Puddle', 'Pond', 'Pool', 'Lake', 'Sea'] },
    leaf: { name: 'Leaf', color: '#4d8a5c', shape: 'hex', tiers: ['Bud', 'Leaf', 'Branch', 'Bush', 'Tree', 'Grove'] }
  };
  const ORDER = ['bloom', 'stone', 'wood', 'water', 'leaf'];
  const units = t => 1 << (t - 1);

  function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------- levels ---------- */
  const defs = {};
  function levelDef(L){
    if (defs[L]) return defs[L];
    const r = rng(L * 7919 + 13);
    const nCh = L <= 4 ? 1 : L <= 14 ? 2 : L <= 34 ? 3 : L <= 54 ? 4 : 5;
    const pool = ORDER.slice(); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    if (L === 1) pool.unshift(...pool.splice(pool.indexOf('bloom'), 1));
    const active = pool.slice(0, nCh);
    const maxT = Math.min(MAXT, 2 + Math.floor((L + 4) / 12));
    const nOrd = Math.min(6, 2 + Math.floor(L / 14) + (r() < .5 ? 1 : 0));
    const cap = 10 + L * 2.3, orders = [];
    let total = 0;
    for (let i = 0; i < nOrd; i++) {
      const c = active[i % nCh];
      let t = i === 0 ? maxT : 2 + Math.floor(r() * (maxT - 1)), n = t <= 3 && r() < .5 ? 2 : 1;
      if (total + units(t) * n > cap) n = 1;
      if (total + units(t) > cap && t > 2) t--;
      total += units(t) * n;
      orders.push({ c, t, n });
    }
    // rocks block cells until a merge happens next to them
    const free = []; for (let i = 0; i < W * H; i++) free.push(i);
    for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [free[i], free[j]] = [free[j], free[i]]; }
    const rocks = L > 10 ? Math.min(7, Math.floor((L - 4) / 9)) : 0;
    const board = new Array(W * H).fill(null);
    for (let i = 0; i < rocks; i++) board[free.pop()] = 'R';
    const starters = L > 6 ? Math.min(5, Math.floor(L / 12) + 1) : 0;
    let credit = 0;
    for (let i = 0; i < starters; i++) { const c = orders[Math.floor(r() * orders.length)].c, t = 1 + Math.floor(r() * 2); board[free.pop()] = { c, t }; credit += units(t); }
    return (defs[L] = { L, active, orders, board, need: total, par: Math.max(2, total - credit) });
  }

  /* ---------- rules ---------- */
  function create(L){
    const d = levelDef(L);
    return { lv: L, rs: L * 31 + 7, board: JSON.parse(JSON.stringify(d.board)), orders: d.orders.map(o => ({ c: o.c, t: o.t, n: o.n, got: 0 })), spawns: 0, merges: 0, moves: 0, done: false };
  }
  function roll(s){ s.rs = (s.rs + 0x6D2B79F5) | 0; let t = Math.imul(s.rs ^ (s.rs >>> 15), 1 | s.rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const emptyCells = s => { const e = []; for (let i = 0; i < s.board.length; i++) if (!s.board[i]) e.push(i); return e; };
  const isPiece = x => x && x !== 'R';
  function spawn(s, chain){
    if (s.done || !CHAINS[chain]) return -1;
    const e = emptyCells(s); if (!e.length) return -1;
    const at = e[Math.floor(roll(s) * e.length)];
    s.board[at] = { c: chain, t: 1 }; s.spawns++; s.moves++;
    return at;
  }
  const canMerge = (s, a, b) => a !== b && isPiece(s.board[a]) && isPiece(s.board[b]) && s.board[a].c === s.board[b].c && s.board[a].t === s.board[b].t && s.board[a].t < MAXT;
  // merge piece a into b. Returns the cells of rocks that broke, or null when illegal.
  function merge(s, a, b){
    if (s.done || !canMerge(s, a, b)) return null;
    const t = s.board[b].t + 1; s.board[a] = null; s.board[b] = { c: s.board[b].c, t };
    s.merges++; s.moves++;
    const broke = [], x = b % W, y = Math.floor(b / W);
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; if (s.board[ny * W + nx] === 'R') { s.board[ny * W + nx] = null; broke.push(ny * W + nx); } }
    return broke;
  }
  function move(s, a, b){
    if (s.done || a === b || !isPiece(s.board[a]) || s.board[b]) return false;
    s.board[b] = s.board[a]; s.board[a] = null; s.moves++; return true;
  }
  // give the order the nearest matching piece (first found)
  function deliver(s, oi, from){
    const o = s.orders[oi]; if (!o || s.done || o.got >= o.n) return -1;
    let at = from != null && isPiece(s.board[from]) && s.board[from].c === o.c && s.board[from].t === o.t ? from : -1;
    if (at < 0) for (let i = 0; i < s.board.length; i++) { const p = s.board[i]; if (isPiece(p) && p.c === o.c && p.t === o.t) { at = i; break; } }
    if (at < 0) return -1;
    s.board[at] = null; o.got++;
    if (s.orders.every(q => q.got >= q.n)) s.done = true;
    return at;
  }
  function stars(s){ const par = levelDef(s.lv).par; return s.spawns <= Math.ceil(par * 1.25) ? 3 : s.spawns <= Math.ceil(par * 1.7) ? 2 : 1; }
  function stuck(s){
    if (s.done || emptyCells(s).length) return false;
    for (let a = 0; a < s.board.length; a++) for (let b = a + 1; b < s.board.length; b++) if (canMerge(s, a, b)) return false;
    for (const o of s.orders) if (o.got < o.n) for (const p of s.board) if (isPiece(p) && p.c === o.c && p.t === o.t) return false;
    return true;
  }
  // what is still missing, in spawn units, per chain (used by the helper hint and the test bot)
  function deficit(s){
    const need = {}, have = {};
    for (const o of s.orders) if (o.got < o.n) { need[o.c] = (need[o.c] || 0) + (o.n - o.got) * units(o.t); }
    const maxNeed = {}; for (const o of s.orders) if (o.got < o.n) maxNeed[o.c] = Math.max(maxNeed[o.c] || 0, o.t);
    for (const p of s.board) if (isPiece(p) && maxNeed[p.c] && p.t <= maxNeed[p.c]) have[p.c] = (have[p.c] || 0) + units(p.t);
    const out = {}; for (const c in need) out[c] = need[c] - (have[c] || 0);
    return { out, maxNeed };
  }
  // the next sensible thing to do: { k: 'deliver'|'merge'|'spawn', ... } or null (used for the Hint button and the test bot)
  function hint(s){
    if (s.done) return null;
    const { out, maxNeed } = deficit(s);
    for (let i = 0; i < s.orders.length; i++) { const o = s.orders[i]; if (o.got < o.n && s.board.some(p => isPiece(p) && p.c === o.c && p.t === o.t)) return { k: 'deliver', o: i }; }
    let best = null;
    for (let a = 0; a < s.board.length; a++) for (let b = a + 1; b < s.board.length; b++) if (canMerge(s, a, b) && s.board[a].t < (maxNeed[s.board[a].c] || 0)) { if (!best || s.board[a].t < s.board[best.a].t) best = { k: 'merge', a, b }; }
    if (best) return best;
    let pick = null;
    for (const c in out) if (out[c] > 0 && (!pick || out[c] > out[pick])) pick = c;
    if (pick && emptyCells(s).length) return { k: 'spawn', c: pick };
    return null;
  }
  function apply(s, h){
    if (h.k === 'deliver') return deliver(s, h.o) >= 0;
    if (h.k === 'merge') return merge(s, h.a, h.b) != null;
    return spawn(s, h.c) >= 0;
  }

  /* ---------- drawing ---------- */
  function shapePath(g, kind, x, y, r){
    g.beginPath();
    if (kind === 'circle') g.arc(x, y, r, 0, 7);
    else if (kind === 'square') g.rect(x - r * .9, y - r * .9, r * 1.8, r * 1.8);
    else if (kind === 'triangle') { g.moveTo(x, y - r); g.lineTo(x + r * 1.05, y + r * .8); g.lineTo(x - r * 1.05, y + r * .8); g.closePath(); }
    else if (kind === 'diamond') { g.moveTo(x, y - r * 1.1); g.lineTo(x + r, y); g.lineTo(x, y + r * 1.1); g.lineTo(x - r, y); g.closePath(); }
    else { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); }
  }
  function drawPiece(g, c, t, x, y, u, k){
    const ch = CHAINS[c], r = u * (.2 + t * .04) * (k == null ? 1 : k);
    g.fillStyle = ch.color; g.strokeStyle = C.ink; g.lineWidth = Math.max(1.5, u * .035); g.lineJoin = 'round';
    shapePath(g, ch.shape, x, y, r); g.fill(); g.stroke();
    if (t >= 4) { g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, u * .02); shapePath(g, ch.shape, x, y, r * .68); g.stroke(); }
    g.fillStyle = '#fff'; g.font = '700 ' + Math.round(r * .8) + 'px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(t), x, y + r * .06);
  }
  function icon(c, t, size){
    const cv = document.createElement('canvas'), d = 2; cv.width = cv.height = size * d; cv.style.width = cv.style.height = size + 'px';
    const g = cv.getContext('2d'); g.scale(d, d); drawPiece(g, c, t, size / 2, size / 2, size * 1.35, 1); return cv;
  }

  /* ---------- screen ---------- */
  const CSS = `.g-merge-grove .mg-orders{flex:none;display:flex;gap:6px;padding:8px 8px 2px;justify-content:center;flex-wrap:wrap}
.g-merge-grove .mg-o{position:relative;display:flex;align-items:center;gap:4px;padding:3px 8px 3px 3px;border:1.5px solid #d9d4c8;border-radius:10px;background:#fff;color:#1a1a1a;font:600 13px system-ui,sans-serif;cursor:pointer}
.g-merge-grove .mg-o.ready{border-color:#1a1a1a;box-shadow:inset 0 0 0 1px #1a1a1a}
.g-merge-grove .mg-o.done{opacity:.4;cursor:default}
.g-merge-grove .mg-o small{color:#6f6b63;font-weight:400;display:block;font-size:11px;line-height:1.1}
.g-merge-grove .mg-o b{font:700 14px Georgia,serif;font-variant-numeric:tabular-nums}
.g-merge-grove .mg-crates{flex:none;display:flex;gap:8px;justify-content:center;padding:4px 8px}
.g-merge-grove .mg-c{display:flex;align-items:center;gap:6px;min-height:46px;padding:2px 14px 2px 6px;border:1.5px solid #1a1a1a;border-radius:10px;background:#fff;color:#1a1a1a;font:600 13px system-ui,sans-serif;cursor:pointer}
.g-merge-grove .mg-c:active{transform:translateY(1px)}
.g-merge-grove .mg-c small{color:#6f6b63;font-weight:400}
.g-merge-grove .kit-stage{padding:6px}`;

  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit;
    const O = ctx.opts || {}, showHintBtn = O.hint !== false, showReady = O.ready !== false;
    if (O.sound === false) ctx = Object.assign({}, ctx, { sfx(){} });
    let k = null, cv = null, s = null, sel = -1, raf = 0, last = 0, anims = [], rep = null, sheet = null, orderEl = null, crateEl = null, drag = null, hl = null, key = '';
    const how = A.ui.howTo(el, { title: 'Merge Grove', key: 'merge-grove', steps: ['Tap a crate to get a small piece. Join two equal pieces by dragging one onto the other, or tap one then the other.', 'Equal pieces make the next size up. Stones break when you merge next to them.', 'Tap an order at the top to hand it a matching piece. Finish every order to clear the level.', 'No timer. Fewer crates opened means more stars.'] });

    function menu(){
      stop();
      el.textContent = '';
      sheet = A.ui.levelSelect(el, { count: COUNT, save: ctx.save, cols: 6, title: 'Merge Grove', onPick: n => play(n) });
      how.show();
    }
    function stop(){
      cancelAnimationFrame(raf); raf = 0;
      if (rep) rep.close(); rep = null;
      if (sheet) sheet.destroy(); sheet = null;
      if (cv) cv.destroy(); cv = null;
      if (k) k.destroy(); k = null;
    }
    function save(){ ctx.save.set('run', { lv: s.lv, s }); }
    function play(L, fresh){
      stop(); el.textContent = '';
      const run = ctx.save.get('run', null);
      s = !fresh && run && run.lv === L && run.s && !run.s.done ? run.s : create(L); sel = -1; anims = []; key = '';
      k = kit.frame(el); k.root.classList.add('g-merge-grove');
      orderEl = document.createElement('div'); orderEl.className = 'mg-orders';
      crateEl = document.createElement('div'); crateEl.className = 'mg-crates';
      k.root.insertBefore(orderEl, k.stage); k.root.insertBefore(crateEl, k.root.lastChild);
      cv = kit.canvas(k.stage, draw, W / H);
      cv.el.addEventListener('pointerdown', down); cv.el.addEventListener('pointermove', moveEv);
      cv.el.addEventListener('pointerup', up); cv.el.addEventListener('pointercancel', () => { drag = null; cv.redraw(); });
      last = performance.now(); raf = requestAnimationFrame(frame);
      info(true);
    }
    const cellAt = e => { const p = cv.point(e), u = cv.w / W, x = Math.floor(p.x / u), y = Math.floor(p.y / u); return x >= 0 && y >= 0 && x < W && y < H ? { c: y * W + x, p } : null; };
    function down(e){
      e.preventDefault();
      if (!s || s.done || how && el.querySelector('.howto')) return;
      const q = cellAt(e); if (!q) return;
      const p = s.board[q.c];
      if (sel >= 0 && sel !== q.c) {
        if (canMerge(s, sel, q.c)) { doMerge(sel, q.c); sel = -1; return; }
        if (!p) { const from = sel; if (move(s, from, q.c)) { anims.push({ k: 'slide', a: from, b: q.c, t: 0, d: .12, piece: s.board[q.c] }); ctx.sfx('place'); save(); } sel = -1; info(); cv.redraw(); return; }
      }
      if (isPiece(p)) { sel = sel === q.c ? -1 : q.c; drag = { c: q.c, x: q.p.x, y: q.p.y, moved: false }; ctx.sfx('tap'); }
      else { ctx.sfx('bad'); sel = -1; }
      cv.redraw();
    }
    function moveEv(e){
      if (!drag) return;
      const q = cv.point(e); if (Math.hypot(q.x - drag.x, q.y - drag.y) > 8) { drag.moved = true; drag.x = q.x; drag.y = q.y; cv.redraw(); }
    }
    function up(e){
      if (!drag) return;
      const d = drag; drag = null;
      if (!d.moved) { cv.redraw(); return; }
      const q = cellAt(e);
      if (q && q.c !== d.c) {
        if (canMerge(s, d.c, q.c)) { doMerge(d.c, q.c); sel = -1; return; }
        if (!s.board[q.c]) { const piece = s.board[d.c]; if (move(s, d.c, q.c)) { anims.push({ k: 'slide', a: d.c, b: q.c, t: 0, d: .1, piece }); ctx.sfx('place'); sel = -1; save(); } }
        else ctx.sfx('bad');
      }
      cv.redraw();
    }
    function doMerge(a, b){
      const piece = s.board[a], broke = merge(s, a, b);
      anims.push({ k: 'slide', a, b, t: 0, d: .12, piece }, { k: 'pop', c: b, t: -.12, d: .2 });
      for (const r of broke) anims.push({ k: 'rock', c: r, t: -.12, d: .25 });
      ctx.sfx(s.board[b].t >= 4 ? 'good' : 'pop'); save(); info(); cv.redraw();
    }
    function crate(c){
      if (!s || s.done) return;
      const at = spawn(s, c);
      if (at < 0) { ctx.sfx('bad'); return; }
      anims.push({ k: 'pop', c: at, t: 0, d: .2 }); ctx.sfx('deal'); save(); info(); cv.redraw();
    }
    function order(i){
      if (!s || s.done) return;
      const at = deliver(s, i, sel >= 0 ? sel : null);
      if (at < 0) { ctx.sfx('bad'); return; }
      anims.push({ k: 'out', c: at, t: 0, d: .2, piece: null }); sel = -1; ctx.sfx('good'); save(); info(); cv.redraw();
      if (s.done) finish();
    }
    function info(force){
      const { out } = deficit(s);
      const sig = JSON.stringify([s.orders.map(o => o.got), s.board.map(p => isPiece(p) ? p.c + p.t : 0), s.spawns]);
      k.stats([['Level', s.lv], ['Crates', s.spawns], ['Par', levelDef(s.lv).par]]);
      if (sig === key && !force) return; key = sig;
      orderEl.textContent = '';
      s.orders.forEach((o, i) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'mg-o' + (o.got >= o.n ? ' done' : '');
        const ready = o.got < o.n && s.board.some(p => isPiece(p) && p.c === o.c && p.t === o.t); if (ready && showReady) b.classList.add('ready');
        b.append(icon(o.c, o.t, 34));
        const tx = document.createElement('span'); const nm = document.createElement('b'); nm.textContent = o.got + '/' + o.n;
        const sm = document.createElement('small'); sm.textContent = CHAINS[o.c].tiers[o.t - 1];
        tx.append(nm, sm); b.append(tx); b.onclick = () => order(i); orderEl.append(b);
      });
      crateEl.textContent = '';
      for (const c of levelDef(s.lv).active) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'mg-c';
        b.append(icon(c, 1, 34)); const tx = document.createElement('span'); tx.textContent = CHAINS[c].name; b.append(tx);
        b.onclick = () => crate(c); crateEl.append(b);
      }
      k.buttons([{ label: 'Hint', onClick: showHint }, { label: 'Restart', onClick: () => play(s.lv, true) }, { label: 'Levels', onClick: menu }].filter(b => showHintBtn || b.label !== 'Hint'));
    }
    function showHint(){
      const h = hint(s);
      if (!h) { ctx.sfx('bad'); k.note(stuck(s) ? 'Board is full with no merges. Restart the level.' : 'Open a crate.'); return; }
      hl = h; setTimeout(() => { hl = null; if (cv) cv.redraw(); }, 1400);
      k.note(h.k === 'deliver' ? 'A finished piece is ready for an order.' : h.k === 'merge' ? 'These two can merge.' : 'Open the ' + CHAINS[h.c].name + ' crate.');
      cv.redraw();
    }
    function finish(){
      const st = stars(s), d = levelDef(s.lv);
      ctx.sfx('win');
      ctx.save.set('run', null);
      const sh = A.ui.levelSelect ? null : null;
      const all = ctx.save.get('lv.stars', {}); all[s.lv] = Math.max(all[s.lv] || 0, st); ctx.save.set('lv.stars', all);
      if (s.lv >= ctx.save.get('lv.unlocked', 1)) ctx.save.set('lv.unlocked', Math.min(COUNT, s.lv + 1));
      ctx.save.set('lv.cur', Math.min(COUNT, s.lv + 1));
      const buttons = [{ label: 'Levels', onClick: menu }];
      if (s.lv < COUNT) buttons.unshift({ label: 'Next level', primary: true, onClick: () => play(s.lv + 1, true) });
      rep = A.ui.report(el, { title: 'Level ' + s.lv + ' done', sub: st + (st === 1 ? ' star' : ' stars') + ' - ' + s.spawns + ' crates, par ' + d.par, stats: [['Crates opened', s.spawns], ['Par', d.par], ['Merges', s.merges], ['Stars', st]], buttons });
    }
    function frame(now){
      raf = requestAnimationFrame(frame);
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      if (!anims.length) return;
      for (const a of anims) a.t += dt;
      anims = anims.filter(a => a.t < a.d);
      cv.redraw();
    }
    function draw(g, w, h){
      const u = w / W;
      g.clearRect(0, 0, w, h);
      g.fillStyle = C.ground; g.fillRect(0, 0, w, h);
      for (let i = 0; i < W * H; i++) {
        const x = (i % W) * u, y = Math.floor(i / W) * u;
        g.fillStyle = (i % W + Math.floor(i / W)) % 2 ? '#f3efe4' : '#e8e2d2'; g.fillRect(x, y, u, u);
      }
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, H * u - 2);
      if (!s) return;
      const hiding = new Set(), sliding = anims.filter(a => a.k === 'slide'); for (const a of sliding) hiding.add(a.b);
      for (let i = 0; i < s.board.length; i++) {
        const p = s.board[i], x = (i % W + .5) * u, y = (Math.floor(i / W) + .5) * u;
        if (p === 'R') {
          g.fillStyle = '#b9b2a0'; g.strokeStyle = C.ink; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x - u * .36, y + u * .3); g.lineTo(x - u * .24, y - u * .26); g.lineTo(x + u * .08, y - u * .36); g.lineTo(x + u * .36, y - u * .05); g.lineTo(x + u * .28, y + u * .32); g.closePath(); g.fill(); g.stroke();
          continue;
        }
        if (!p) continue;
        const pop = anims.find(a => a.k === 'pop' && a.c === i);
        if (hiding.has(i)) continue;
        if (drag && drag.moved && drag.c === i) continue;
        let kk = 1; if (pop) kk = pop.t < 0 ? 0 : .55 + .45 * (1 - Math.pow(1 - pop.t / pop.d, 3)) + Math.sin(pop.t / pop.d * Math.PI) * .12;
        if (kk > 0) drawPiece(g, p.c, p.t, x, y, u, kk);
        if (sel === i) { g.strokeStyle = C.ink; g.lineWidth = 3; g.setLineDash([6, 4]); g.strokeRect((i % W) * u + 3, Math.floor(i / W) * u + 3, u - 6, u - 6); g.setLineDash([]); }
      }
      for (const a of sliding) {
        const f = Math.min(1, a.t / a.d), e = 1 - Math.pow(1 - f, 3), ax = (a.a % W + .5) * u, ay = (Math.floor(a.a / W) + .5) * u, bx = (a.b % W + .5) * u, by = (Math.floor(a.b / W) + .5) * u;
        if (a.piece) drawPiece(g, a.piece.c, a.piece.t, ax + (bx - ax) * e, ay + (by - ay) * e, u, 1);
      }
      for (const a of anims) if (a.k === 'rock' && a.t > 0) { g.globalAlpha = 1 - a.t / a.d; g.fillStyle = '#b9b2a0'; const x = (a.c % W + .5) * u, y = (Math.floor(a.c / W) + .5) * u; for (let q = 0; q < 4; q++) { const an = q * 1.57 + .5, dd = a.t / a.d * u * .4; g.fillRect(x + Math.cos(an) * dd - 5, y + Math.sin(an) * dd - 5, 10, 10); } g.globalAlpha = 1; }
      if (hl) {
        g.strokeStyle = C.ink; g.lineWidth = 4;
        const cells = hl.k === 'merge' ? [hl.a, hl.b] : [];
        for (const c of cells) g.strokeRect((c % W) * u + 2, Math.floor(c / W) * u + 2, u - 4, u - 4);
      }
      if (drag && drag.moved && s.board[drag.c]) drawPiece(g, s.board[drag.c].c, s.board[drag.c].t, drag.x, drag.y - u * .15, u, 1.1);
    }
    menu();
    return { destroy(){ stop(); how.close(); el.textContent = ''; } };
  }

  function cover(){
    let r = '<rect width="512" height="512" fill="#ece7da"/>';
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) r += `<rect x="${26 + x * 92}" y="${26 + y * 92}" width="92" height="92" fill="${(x + y) % 2 ? '#f3efe4' : '#e8e2d2'}"/>`;
    r += '<rect x="26" y="26" width="460" height="460" fill="none" stroke="#1a1a1a" stroke-width="6"/>';
    const P = (x, y, c, t) => { const f = CHAINS[c], rr = 20 + t * 5.5, cx = 26 + x * 92 + 46, cy = 26 + y * 92 + 46;
      let sh;
      if (f.shape === 'circle') sh = `<circle cx="${cx}" cy="${cy}" r="${rr}"`;
      else if (f.shape === 'square') sh = `<rect x="${cx - rr * .9}" y="${cy - rr * .9}" width="${rr * 1.8}" height="${rr * 1.8}"`;
      else if (f.shape === 'triangle') sh = `<path d="M${cx} ${cy - rr}L${cx + rr * 1.05} ${cy + rr * .8}L${cx - rr * 1.05} ${cy + rr * .8}Z"`;
      else if (f.shape === 'diamond') sh = `<path d="M${cx} ${cy - rr * 1.1}L${cx + rr} ${cy}L${cx} ${cy + rr * 1.1}L${cx - rr} ${cy}Z"`;
      else sh = `<path d="${[0, 1, 2, 3, 4, 5].map(i => (i ? 'L' : 'M') + (cx + Math.cos(i * 1.047 + .52) * rr).toFixed(1) + ' ' + (cy + Math.sin(i * 1.047 + .52) * rr).toFixed(1)).join('')}Z"`;
      return sh + ` fill="${f.color}" stroke="#1a1a1a" stroke-width="5" stroke-linejoin="round"/><text x="${cx}" y="${cy + 9}" font-family="Georgia,serif" font-weight="700" font-size="${rr * .8}" fill="#fff" text-anchor="middle">${t}</text>`; };
    r += P(1, 1, 'bloom', 2) + P(2, 1, 'bloom', 2) + P(3, 2, 'wood', 4) + P(0, 3, 'stone', 3) + P(2, 3, 'water', 5) + P(4, 4, 'leaf', 6) + P(1, 4, 'wood', 1) + P(4, 0, 'stone', 1);
    r += '<path d="M178 118H206M206 118l-12-10M206 118l-12 10" stroke="#1a1a1a" stroke-width="7" fill="none" stroke-linecap="round"/>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade) { if (window.Arcade.css) window.Arcade.css(CSS); if (window.Arcade.kit && window.Arcade.kit.paper) window.Arcade.kit.paper.add('merge-grove'); }
  Arcade.register({
    id: 'merge-grove', title: 'Merge Grove', tagline: 'Join pieces. Fill the orders.', cat: 'puzzle',
    how: 'Open crates to get small pieces and join two equal ones to make the next size. Hand the finished pieces to the orders at the top. No timer: take as long as you like. Fewer crates means more stars.',
    colors: ['#4d8a5c', '#1f3a27'], kind: 'solo', modes: [],
    options: [
      { id: 'hint', label: 'Hint button', hint: 'Shows a Hint button that points at a merge, crate or order', type: 'toggle', default: true },
      { id: 'ready', label: 'Glow ready orders', hint: 'Orders glow when you already hold the piece they need', type: 'toggle', default: true },
      { id: 'sound', label: 'Sound', hint: 'Crate and merge sounds', type: 'toggle', default: true }
    ],
    cover, mount,
    sim: { W, H, COUNT, MAXT, CHAINS, levelDef, create, spawn, merge, move, deliver, canMerge, hint, apply, stars, stuck, deficit }
  });
})();
