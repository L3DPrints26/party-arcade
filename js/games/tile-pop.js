/* Tile Pop: tap a group of matching tiles to clear it, columns fall and slide together. 120 boards, a score goal on each,
   combos for big groups, unlimited undo. All rules live in the sim so they can be tested in Node. */
(function(){
  'use strict';
  const W = 360, H = 560, LEVELS = 120;
  const INK = '#1a1a1a', PAPER = '#faf8f3';
  const PAL = ['#c4503e', '#3b6ea8', '#4d8a5c', '#e3b23c', '#76589e', '#2f8c88'];
  const rand = s => { s.seed = (s.seed + 0x6D2B79F5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  /* ---------- rules ---------- */
  const params = level => ({ cols: 7 + Math.min(3, Math.floor((level - 1) / 30)), rows: 9 + Math.min(4, Math.floor((level - 1) / 30)), n: Math.min(6, 3 + Math.floor(level / 22)), f: .55 + .35 * (level - 1) / (LEVELS - 1) });
  function group(s, x, y){
    const col = s.cols[x] && s.cols[x][y]; if (!col) return [];
    const c = col.c, seen = new Set([x * 64 + y]), q = [[x, y]], out = [];
    while (q.length) {
      const [a, b] = q.pop(); out.push([a, b]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const p = a + dx, r = b + dy, k = p * 64 + r;
        if (p < 0 || p >= s.cols.length || r < 0 || r >= s.cols[p].length || seen.has(k) || s.cols[p][r].c !== c) continue;
        seen.add(k); q.push([p, r]);
      }
    }
    return out;
  }
  const hasMoves = s => { for (let x = 0; x < s.cols.length; x++) for (let y = 0; y < s.cols[x].length; y++) { const c = s.cols[x][y].c; if ((s.cols[x][y + 1] && s.cols[x][y + 1].c === c) || (s.cols[x + 1] && s.cols[x + 1][y] && s.cols[x + 1][y].c === c)) return true; } return false; };
  const left = s => s.cols.reduce((n, c) => n + c.length, 0);
  const points = (s, n) => Math.round((n - 2) * (n - 2) * (1 + .25 * Math.min(8, s.combo)));
  function allGroups(s){
    const seen = new Set(), out = [];
    for (let x = 0; x < s.cols.length; x++) for (let y = 0; y < s.cols[x].length; y++) {
      if (seen.has(x * 64 + y)) continue;
      const g = group(s, x, y); for (const [a, b] of g) seen.add(a * 64 + b);
      if (g.length >= 2) out.push(g);
    }
    return out;
  }
  // test pilot / hint: mode 0 = biggest group, 1 = smallest group (keeps colors together), 2 = smallest, ties by lowest tile
  function choose(s, mode){
    const gs = allGroups(s); if (!gs.length) return null;
    let best = gs[0];
    for (const g of gs) {
      if (mode === 0 ? g.length > best.length : g.length < best.length || (g.length === best.length && mode === 2 && Math.min(...g.map(p => p[1])) < Math.min(...best.map(p => p[1])))) best = g;
    }
    return best[0];
  }
  function solve(level, o){   // greedy best over a few styles, used to set a fair goal
    let top = 0;
    for (const mode of [0, 1, 2]) {
      const s = make(level, true);
      let g = 0; while (g++ < 400) { const m = choose(s, mode); if (!m) break; move(s, m[0], m[1]); }
      top = Math.max(top, s.score);
    }
    return top;
  }
  function make(level, bare, o){
    level = Math.max(1, Math.min(LEVELS, level | 0 || 1));
    const p = params(level), s = { level, seed: level * 104729 + 7, cols: [], nid: 1, score: 0, combo: 0, moves: 0, undo: [], done: false, won: false, stars: 0, target: 0, t2: 0, t3: 0, best: 0, n: p.n, w: p.cols, h: p.rows, ev: [], cleared: false };
    const off = level % 6, tmp = [];
    for (let x = 0; x < p.cols; x++) { tmp.push([]); for (let y = 0; y < p.rows; y++) {
      const lf = x > 0 ? tmp[x - 1][y] : -1, dn = y > 0 ? tmp[x][y - 1] : -1, r = rand(s);
      tmp[x].push(r < .28 && lf >= 0 ? lf : r < .5 && dn >= 0 ? dn : (Math.floor(rand(s) * p.n) + off) % 6);
    } }
    s.cols = tmp.map(col => col.map(c => ({ c, id: s.nid++ })));
    if (!bare) {
      s.best = solve(level);
      s.target = Math.max(10, Math.floor(s.best * p.f * ([.85, 1, 1.15][(o && o.goal | 0)] || 1)));
      s.t3 = Math.max(s.target + 1, Math.min(Math.round(s.target * 1.45), Math.round(s.best * 1.03)));
      s.t2 = Math.max(s.target, Math.min(Math.round(s.target * 1.2), Math.round((s.target + s.t3) / 2)));
    }
    return s;
  }
  function move(s, x, y){
    if (s.done) return null;
    const g = group(s, x, y); if (g.length < 2) return null;
    s.undo.push({ cols: s.cols.map(c => c.slice()), score: s.score, combo: s.combo, moves: s.moves, nid: s.nid });
    const gone = g.map(([a, b]) => ({ x: a, y: b, c: s.cols[a][b].c, id: s.cols[a][b].id }));
    const byCol = {}; for (const [a, b] of g) (byCol[a] = byCol[a] || []).push(b);
    for (const a in byCol) for (const b of byCol[a].sort((u, v) => v - u)) s.cols[a].splice(b, 1);
    s.cols = s.cols.filter(c => c.length);
    const gain = points(s, g.length);
    s.combo = g.length >= 4 ? s.combo + 1 : 0;
    s.score += gain; s.moves++;
    let cleared = false;
    if (!s.cols.length) { s.score += 1000; cleared = true; s.cleared = true; }
    const ev = { t: 'pop', gone, gain, n: g.length, combo: s.combo, cleared };
    s.ev.push(ev);
    if (!hasMoves(s)) finish(s);
    return ev;
  }
  function finish(s){
    s.done = true; s.won = s.target ? s.score >= s.target : false;
    s.stars = !s.won ? 0 : s.score >= s.t3 || s.cleared ? 3 : s.score >= s.t2 ? 2 : 1;
    s.ev.push({ t: 'end' });
  }
  function end(s){ if (!s.done) finish(s); }
  function undo(s){
    const u = s.undo.pop(); if (!u) return false;
    s.cols = u.cols; s.score = u.score; s.combo = u.combo; s.moves = u.moves; s.done = false; s.won = false; s.stars = 0; s.cleared = false;
    s.ev.push({ t: 'undo' });
    return true;
  }

  /* ---------- drawing ---------- */
  function glyph(g, c, x, y, q){
    g.fillStyle = INK; g.strokeStyle = INK; g.lineWidth = Math.max(1.5, q * .09);
    const a = q * .2;
    [() => g.fillRect(x - a * .6, y - a * .6, a * 1.2, a * 1.2), () => g.fillRect(x - a * 1.3, y - a * .4, a * 2.6, a * .8), () => { g.beginPath(); g.arc(x, y, a, 0, 6.283); g.stroke(); }, () => { g.beginPath(); g.moveTo(x, y - a * 1.3); g.lineTo(x + a, y); g.lineTo(x, y + a * 1.3); g.lineTo(x - a, y); g.closePath(); g.fill(); }, () => { g.fillRect(x - a * 1.3, y - a * .6, a, a * 1.2); g.fillRect(x + a * .3, y - a * .6, a, a * 1.2); }, () => { g.beginPath(); g.moveTo(x - a, y + a); g.lineTo(x + a, y - a); g.stroke(); }][c % 6]();
  }
  function tile(g, c, x, y, size, sc, lift){
    const q = size * sc - 4; if (q <= 1) return;
    const r = Math.min(7, q / 4);
    g.beginPath(); g.roundRect ? g.roundRect(x - q / 2, y - q / 2 - lift, q, q, r) : g.rect(x - q / 2, y - q / 2 - lift, q, q);
    g.fillStyle = PAL[c]; g.fill(); g.strokeStyle = INK; g.lineWidth = lift ? 3 : 2; g.stroke();
    if (sc > .7) glyph(g, c, x, y - lift, q);
  }
  const CSS = '.g-tile-pop{touch-action:none}.g-tile-pop .kit-stage{padding:4px}';

  function mount(el, ctx){
    const A = window.Arcade, K = A.kit;
    const O = ctx.opts || {}, mk = l => make(l, false, { goal: O.goal == null ? 1 : +O.goal });
    let map = null, view = null;
    const open = () => { if (view) { view.destroy(); view = null; } if (!map) map = A.ui.levelSelect(el, { count: LEVELS, save: ctx.save, cols: 5, title: 'Tile Pop', onPick: play }); else { map.el.style.display = ''; map.refresh(); } };
    function play(level){
      if (view) { view.destroy(); view = null; }
      map.el.style.display = 'none';
      const k = K.frame(el); k.root.classList.add('g-tile-pop');
      const how = A.ui.howTo(el, { title: 'Tile Pop', key: 'tile-pop', steps: ['Tap a group of two or more matching tiles that touch. Tap it again to clear it.', 'Big groups score far more: a group of n is worth (n - 2) squared. Groups of four or more chain into a combo.', 'Tiles fall and empty columns slide together. Reach the goal score before no moves are left. Undo is free.'] });
      let s = mk(level), raf = 0, last = performance.now(), acc = 0, rep = null, vis = new Map(), bits = [], sel = null, cur = [0, 0], shake = null, word = null, ended = false, hintG = null, shown = '', hover = null;
      const geo = () => { const cell = Math.floor(Math.min((W - 16) / s.w, (H - 150) / s.h)); return { cell, x0: (W - s.w * cell) / 2, y0: H - 34 - cell * .0, bottom: H - 44 }; };
      const posOf = (x, y) => { const q = geo(); return [q.x0 + (x + .5) * q.cell, q.bottom - (y + .5) * q.cell]; };
      const syncVis = (snap) => {
        s.cols.forEach((col, x) => col.forEach((t, y) => { let v = vis.get(t.id); if (!v) { v = { x, y: snap ? y : y + 14, vy: 0, sq: 0, sc: 1 }; vis.set(t.id, v); } v.tx = x; v.ty = y; }));
        const live = new Set(); s.cols.forEach(col => col.forEach(t => live.add(t.id)));
        for (const id of vis.keys()) if (!live.has(id)) vis.delete(id);
      };
      syncVis(true); s.cols.forEach((col, x) => col.forEach((t, y) => { const v = vis.get(t.id); v.y = y + 9 + x * .6 + y * .25; }));
      const hud = () => { const key = [s.score, left(s), s.level, s.target].join(); if (key === shown) return; shown = key; k.stats([['Level', s.level], ['Score', s.score], ['Goal', s.target], ['Left', left(s)]]); };
      const hintNow = () => { if (O.hints === false) return; const m = choose(s, 1); hintG = m ? { g: group(s, m[0], m[1]), t: 90 } : null; };
      const buttons = () => k.buttons([...(O.undo === false ? [] : [{ label: 'Undo', disabled: !s.undo.length, onClick: doUndo }]), ...(O.hints === false ? [] : [{ label: 'Hint', onClick: hintNow }]), s.score >= s.target && !s.done ? { label: 'Finish', primary: true, onClick: () => { end(s); events(); } } : { label: 'Restart', onClick: () => restart() }, { label: 'Levels', onClick: open }]);
      function restart(l){ if (rep) rep.close(); rep = null; s = mk(l || s.level); vis = new Map(); syncVis(true); s.cols.forEach((col, x) => col.forEach((t, y) => { const v = vis.get(t.id); v.y = y + 9 + x * .6 + y * .25; })); bits = []; sel = null; ended = false; hintG = null; word = null; shown = ''; hud(); buttons(); }
      function doUndo(){ if (O.undo === false) return; if (ended) { if (rep) rep.close(); rep = null; ended = false; } if (undo(s)) { ctx.sfx('flip'); vis = new Map(); syncVis(true); sel = null; hud(); buttons(); } }
      function tryMove(x, y){
        const ev = move(s, x, y);
        if (!ev) { ctx.sfx('bad'); shake = { x, y, t: 0 }; return; }
        sel = null; hintG = null;
        events(); syncVis(false); hud(); buttons();
      }
      function events(){
        for (const e of s.ev) {
          if (e.t === 'pop') {
            ctx.sfx(e.n >= 6 ? 'good' : 'pop');
            for (const t of e.gone) bits.push({ x: t.x, y: t.y, c: t.c, t: 0 });
            if (e.n >= 4) word = { text: e.n + ' tiles +' + e.gain + (e.combo > 1 ? '  combo x' + e.combo : ''), t: 0 };
            if (e.cleared) word = { text: 'Board cleared +1000', t: 0 };
          } else if (e.t === 'end') setTimeout(finish, 350);
        }
        s.ev.length = 0;
      }
      function finish(){
        if (ended) return; ended = true;
        if (s.won) {
          ctx.sfx('win'); map.complete(s.level, s.stars);
          const total = Object.values(ctx.save.get('lv.stars', {}) || {}).reduce((a, b) => a + b, 0); if (total > (ctx.best.get() || 0)) ctx.best.set(total);
          const hs = ctx.save.get('hs', {}) || {}; if ((hs[s.level] || 0) < s.score) { hs[s.level] = s.score; ctx.save.set('hs', hs); }
          rep = A.ui.report(el, { title: 'Level ' + s.level + ' cleared', sub: '★'.repeat(s.stars) + '  ' + s.score + ' points, goal ' + s.target, stats: [['Score', s.score], ['Goal', s.target], ['Moves', s.moves], ['Tiles left', left(s)]], buttons: [s.level < LEVELS ? { label: 'Next level', primary: true, onClick: () => restart(s.level + 1) } : null, { label: 'Undo', onClick: doUndo }, { label: 'Levels', onClick: open }].filter(Boolean) });
        } else {
          ctx.sfx('lose');
          rep = A.ui.report(el, { title: 'No moves left', sub: s.score + ' of ' + s.target + ' points', stats: [['Score', s.score], ['Goal', s.target], ['Tiles left', left(s)]], buttons: [...(O.undo === false ? [] : [{ label: 'Undo', primary: true, onClick: doUndo }]), { label: 'Restart', primary: O.undo === false, onClick: () => restart() }, { label: 'Levels', onClick: open }] });
        }
      }
      const cv = K.canvas(k.stage, (g, w, h) => {
        const u = w / W; g.save(); g.scale(u, u);
        g.fillStyle = PAPER; g.fillRect(0, 0, W, H); g.lineJoin = 'round';
        const q = geo(), picked = new Set((sel ? sel.g : hover && hover.g || []).map(p => s.cols[p[0]][p[1]].id)), hinted = new Set(hintG ? hintG.g.map(p => s.cols[p[0]] && s.cols[p[0]][p[1]] && s.cols[p[0]][p[1]].id) : []);
        g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(q.x0 - 4, q.bottom + 3); g.lineTo(q.x0 + s.w * q.cell + 4, q.bottom + 3); g.stroke();
        s.cols.forEach((col, x) => col.forEach((t, y) => {
          const v = vis.get(t.id); if (!v) return;
          let cx = q.x0 + (v.x + .5) * q.cell, cy = q.bottom - (v.y + .5) * q.cell;
          const on = picked.has(t.id), sq = v.sq > 0 ? 1 - v.sq * .12 : 1;
          if (shake && shake.x === x && shake.y === y) cx += Math.sin(shake.t * 2.2) * 4 * (1 - shake.t / 14);
          g.save(); g.translate(cx, cy + q.cell * (1 - sq) * .5); g.scale(1 + (1 - sq) * .6, sq);
          tile(g, t.c, 0, 0, q.cell, 1, on ? 3 : 0);
          if (hinted.has(t.id) && Math.floor(hintG.t / 12) % 2) { g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(-q.cell / 2 + 3, -q.cell / 2 + 3, q.cell - 6, q.cell - 6); }
          g.restore();
        }));
        for (const b of bits) { const [px, py] = posOf(b.x, b.y), e = b.t / 9; g.globalAlpha = 1 - e; tile(g, b.c, px, py, q.cell, 1 - e, 0); g.globalAlpha = 1; for (let i = 0; i < 4; i++) { const a = i * 1.57 + .8, d = q.cell * (.3 + e * .7); g.fillStyle = INK; g.fillRect(px + Math.cos(a) * d - 2, py + Math.sin(a) * d - 2, 4 * (1 - e), 4 * (1 - e)); } }
        g.textAlign = 'center'; g.textBaseline = 'middle';
        const grp = sel ? sel.g : hover ? hover.g : null;
        if (O.preview !== false && grp && grp.length >= 2) { g.fillStyle = INK; g.font = '700 16px system-ui, sans-serif'; g.fillText(grp.length + ' tiles = ' + points(s, grp.length) + (sel ? '   tap again to clear' : ''), W / 2, 26); }
        else if (!(O.preview !== false && grp && grp.length >= 2) && !s.moves && !s.done) { g.fillStyle = '#6f6b63'; g.font = '14px system-ui, sans-serif'; g.fillText('Goal ' + s.target + ' points. Tap a group, tap again to clear.', W / 2, 26); }
        if (word) { g.globalAlpha = Math.max(0, 1 - word.t / 1.2); g.fillStyle = INK; g.font = '700 20px Georgia, serif'; g.fillText(word.text, W / 2, 62 - word.t * 12); g.globalAlpha = 1; }
        g.restore();
      }, W / H);
      const cellAt = e => { const p = cv.point(e), u = W / cv.w, q = geo(), x = Math.floor((p.x * u - q.x0) / q.cell), y = Math.floor((q.bottom - p.y * u) / q.cell); return x >= 0 && x < s.cols.length && y >= 0 && y < s.cols[x].length ? [x, y] : null; };
      cv.el.addEventListener('pointerdown', e => {
        e.preventDefault(); if (s.done) return;
        const c = cellAt(e); if (!c) { sel = null; return; }
        const g = group(s, c[0], c[1]);
        if (g.length < 2) { ctx.sfx('bad'); shake = { x: c[0], y: c[1], t: 0 }; sel = null; return; }
        if (e.pointerType === 'mouse' || O.confirm === false || (sel && sel.g.some(p => p[0] === c[0] && p[1] === c[1]))) tryMove(c[0], c[1]);
        else { sel = { g }; ctx.sfx('tap'); }
      });
      cv.el.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || s.done) return; const c = cellAt(e); const g = c ? group(s, c[0], c[1]) : []; hover = g.length >= 2 ? { g } : null; });
      cv.el.addEventListener('pointerleave', () => { hover = null; });
      const unkeys = K.keys((key, down) => {
        if (!down || s.done) { if (down && key === 'u') doUndo(); return; }
        if (key === 'u') return doUndo();
        if (key === 'h') { hintNow(); return; }
        const dx = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0, dy = key === 'ArrowUp' ? 1 : key === 'ArrowDown' ? -1 : 0;
        if (dx || dy) { cur[0] = Math.max(0, Math.min(s.cols.length - 1, cur[0] + dx)); cur[1] = Math.max(0, Math.min(s.cols[cur[0]].length - 1, cur[1] + dy)); cur[1] = Math.min(cur[1], s.cols[cur[0]].length - 1); const g = group(s, cur[0], cur[1]); sel = g.length >= 2 ? { g } : null; }
        if (key === ' ' || key === 'Enter') { if (s.cols[cur[0]] && s.cols[cur[0]][cur[1]]) tryMove(cur[0], cur[1]); cur[0] = Math.min(cur[0], s.cols.length - 1); cur[1] = Math.min(cur[1], Math.max(0, (s.cols[cur[0]] || []).length - 1)); }
      });
      function frame(now){
        raf = requestAnimationFrame(frame);
        acc += Math.min(.1, (now - last) / 1000); last = now;
        while (acc >= 1 / 60) {
          acc -= 1 / 60;
          for (const v of vis.values()) {
            v.x += (v.tx - v.x) * .28; if (Math.abs(v.tx - v.x) < .004) v.x = v.tx;
            if (v.y > v.ty) { v.vy += .05; v.y -= v.vy; if (v.y <= v.ty) { v.y = v.ty; if (v.vy > .35) v.sq = 1; v.vy = 0; } }
            if (v.sq > 0) v.sq = Math.max(0, v.sq - .18);
          }
          for (const b of bits) b.t++; bits = bits.filter(b => b.t < 9);
          if (shake && ++shake.t > 14) shake = null;
          if (word && (word.t += 1 / 60) > 1.2) word = null;
          if (hintG && --hintG.t <= 0) hintG = null;
        }
        cv.redraw();
      }
      hud(); buttons();
      raf = requestAnimationFrame(frame);
      view = { destroy(){ cancelAnimationFrame(raf); unkeys(); how.close(); if (rep) rep.close(); cv.destroy(); k.destroy(); } };
    }
    open();
    return { destroy(){ if (view) view.destroy(); if (map) map.destroy(); } };
  }

  /* ---------- cover ---------- */
  function cover(){
    let r = '<rect width="512" height="512" fill="#faf8f3"/>';
    const grid = ['00112', '03112', '33442', '34445', '34255', '30225'];
    grid.forEach((row, y) => [...row].forEach((ch, x) => { const c = +ch, gone = (x === 1 && y === 3) || (x === 2 && y === 3) || (x === 2 && y === 2); if (gone) return; r += `<rect x="${52 + x * 80}" y="${42 + y * 74}" width="72" height="66" rx="9" fill="${PAL[c]}" stroke="#1a1a1a" stroke-width="6"/>`; }));
    r += '<rect x="132" y="190" width="72" height="66" rx="9" fill="none" stroke="#1a1a1a" stroke-width="5" stroke-dasharray="10 9"/>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade) { if (window.Arcade.css) window.Arcade.css(CSS); if (window.Arcade.kit) window.Arcade.kit.paper.add('tile-pop'); }
  Arcade.register({
    id: 'tile-pop', title: 'Tile Pop', tagline: '120 boards. Clear big groups.', cat: 'puzzle',
    how: 'Tap a group of two or more matching tiles, then tap it again to clear it. Columns fall and slide together. A group of n tiles scores (n - 2) squared, and groups of four or more build a combo. Reach the goal score before the moves run out. Undo is free.',
    colors: ['#d67d2c', '#6b3a10'], kind: 'solo', modes: [],
    options: [
      { id: 'goal', label: 'Goal score', hint: 'How many points each level asks for', type: 'select', choices: [{ v: 0, label: 'Easier' }, { v: 1, label: 'Normal' }, { v: 2, label: 'Harder' }], default: 1 },
      { id: 'preview', label: 'Show group score', hint: 'Show how many tiles and points a group is worth before you clear it', type: 'toggle', default: true },
      { id: 'confirm', label: 'Tap twice to clear', hint: 'First tap picks a group, second tap clears it. Off clears with one tap', type: 'toggle', default: true },
      { id: 'hints', label: 'Hint button', hint: 'Flash a group to try', type: 'toggle', default: true },
      { id: 'undo', label: 'Undo', hint: 'Allow taking back moves', type: 'toggle', default: true }
    ],
    cover, mount,
    sim: { W, H, LEVELS, make, move, undo, end, group, allGroups, choose, solve, hasMoves, left, points, params }
  });
})();
