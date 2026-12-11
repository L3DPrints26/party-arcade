/* Mahjong Match: mahjong solitaire. Eight stacked layouts, numbered deals that can always be cleared.
   Positions are in half tiles {x, y, z}; a tile covers 2 x 2. A tile is free when nothing lies on it and
   its left or right side is open. Faces: 0-8 dots, 9-17 bamboo, 18-26 characters, 27-30 winds,
   31-33 dragons, 34-37 flowers, 38-41 seasons (any flower matches any flower, same for seasons). */
(function(){
  'use strict';
  const A = Arcade;

  /* ---------- layouts (portrait first: at most 8 tiles wide) ---------- */
  // rows(z, dx, dy, [..]) : each string is a row of tiles, '#' = tile, columns are one tile (2 half units).
  function rows(z, x0, y0, list){
    const out = [];
    list.forEach((s, r) => { for (let c = 0; c < s.length; c++) if (s[c] === '#') out.push({ x: x0 + c * 2, y: y0 + r * 2, z }); });
    return out;
  }
  const block = (z, x0, y0, w, h) => rows(z, x0, y0, Array(h).fill('#'.repeat(w)));
  const LAYOUTS = [
    { id: 'steps', name: 'Steps', tiles: () => [].concat(
      block(0, 0, 0, 6, 4), block(1, 2, 2, 4, 2), block(2, 4, 2, 2, 2)) },
    { id: 'gate', name: 'Gate', tiles: () => [].concat(
      rows(0, 0, 0, ['######', '######', '##..##', '##..##', '##..##', '##..##', '######']),
      rows(1, 2, 0, ['####', '#..#', '#..#', '#..#', '#..#', '#..#', '####']), rows(2, 3, 0, ['#.#']), rows(2, 3, 12, ['#.#'])) },
    { id: 'pyramid', name: 'Pyramid', tiles: () => [].concat(
      block(0, 0, 0, 7, 8), block(1, 2, 2, 5, 6), block(2, 4, 4, 3, 4), block(3, 6, 6, 1, 2)) },
    { id: 'cross', name: 'Cross', tiles: () => [].concat(
      rows(0, 0, 0, ['..###..', '..###..', '..###..', '#######', '#######', '#######', '..###..', '..###..', '..###..']),
      rows(1, 2, 2, ['.###.', '.###.', '#####', '#####', '#####', '.###.', '.###.']),
      rows(2, 4, 4, ['###', '###', '###', '###', '###']), block(3, 5, 7, 2, 2)) },
    { id: 'towers', name: 'Towers', tiles: () => {
      const t = [].concat(block(0, 0, 0, 8, 10));
      [[2, 2], [10, 2], [2, 12], [10, 12]].forEach(([x, y]) => t.push(...block(1, x, y, 2, 3), ...block(2, x, y + 1, 2, 2), ...block(3, x + 1, y + 2, 1, 1)));
      return t.concat(block(1, 6, 8, 2, 2));
    } },
    { id: 'butterfly', name: 'Butterfly', tiles: () => [].concat(
      rows(0, 0, 0, ['##....##', '###..###', '########', '.######.', '...##...', '.######.', '########', '###..###', '##....##']),
      rows(1, 0, 2, ['##....##', '###..###', '.######.', '...##...', '.######.', '###..###', '##....##']),
      rows(2, 2, 4, ['#....#', '##..##', '..##..', '##..##', '#....#']),
      rows(3, 6, 8, ['##'])) },
    { id: 'turtle', name: 'Turtle', tiles: () => [].concat(
      rows(0, 0, 0, ['.######.', '..####..', '.######.', '########', '########', '########', '########', '.######.', '..####..', '.######.']),
      block(1, 2, 4, 6, 6), block(2, 4, 6, 4, 4), block(3, 6, 8, 2, 2), [{ x: 7, y: 9, z: 4 }]) },
    { id: 'fortress', name: 'Fortress', tiles: () => [].concat(
      block(0, 0, 0, 8, 11),
      rows(1, 0, 0, ['########', '#......#', '#......#', '#..##..#', '#.####.#', '#.####.#', '#.####.#', '#..##..#', '#......#', '#......#', '########']),
      rows(2, 0, 0, ['##....##', '........', '........', '........', '...##...', '...##...', '...##...', '........', '........', '........', '##....##'])) }
  ];
  LAYOUTS.sort((a, b) => a.tiles().length - b.tiles().length);
  // sorted bottom first; an odd count drops its last top tile
  function layout(i){
    const t = LAYOUTS[i].tiles();
    if (t.length % 2) t.pop();
    return t.sort((a, b) => a.z - b.z || (a.x + a.y) - (b.x + b.y) || a.x - b.x);
  }

  /* ---------- rules ---------- */
  const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const shuffleArr = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  const group = f => f >= 38 ? 38 : f >= 34 ? 34 : f;
  const match = (a, b) => group(a) === group(b);

  function links(tiles){
    return tiles.map((t, i) => {
      const up = [], left = [], right = [];
      tiles.forEach((o, j) => {
        if (i === j) return;
        const dx = o.x - t.x, dy = o.y - t.y;
        if (o.z > t.z && Math.abs(dx) < 2 && Math.abs(dy) < 2) up.push(j);
        if (o.z === t.z && Math.abs(dy) < 2) { if (dx === -2) left.push(j); if (dx === 2) right.push(j); }
      });
      return { up, left, right };
    });
  }
  const isFree = (L, alive, i) => alive[i] && !L[i].up.some(j => alive[j]) && (!L[i].left.some(j => alive[j]) || !L[i].right.some(j => alive[j]));
  const freeList = (L, alive) => alive.map((_, i) => i).filter(i => isFree(L, alive, i));

  // An order of free pairs that empties the positions in `alive`, or null.
  function pairOrder(L, alive, r){
    for (let attempt = 0; attempt < 200; attempt++) {
      const a = alive.slice(), order = [];
      let left = a.filter(Boolean).length;
      while (left) {
        const f = freeList(L, a);
        if (f.length < 2) break;
        // taking from the top first keeps the pile from ending in a single stack
        shuffleArr(f, r);
        if (r() < .6) f.sort((x, y) => L[y].up.length - L[x].up.length || (L[x].left.length + L[x].right.length) - (L[y].left.length + L[y].right.length));
        const i = f[0], j = f[1 + Math.floor(r() * (f.length - 1))];
        a[i] = a[j] = false; left -= 2; order.push([i, j]);
      }
      if (!left) return order;
    }
    return null;
  }
  // Pairs of faces for a deal of n tiles.
  function pairSet(n, r){
    const pairs = [];
    for (let f = 0; f < 34; f++) pairs.push([f, f], [f, f]);
    pairs.push([34, 35], [36, 37], [38, 39], [40, 41]);
    if (n >= 144) { const out = pairs.slice(); while (out.length < n / 2) out.push(...pairs.slice(0, n / 2 - out.length)); return shuffleArr(out, r); }
    // smaller boards use both pairs of fewer faces
    const kinds = shuffleArr(Array.from({ length: 34 }, (_, i) => i), r);
    const out = [];
    for (let k = 0; out.length < n / 2; k++) {
      const f = kinds[k % 34];
      out.push([f, f]);
      if (out.length < n / 2) out.push([f, f]);
    }
    return shuffleArr(out, r);
  }
  // Faces are laid on along a removal order, so there is always at least one way to clear the board.
  function deal(i, n){
    const tiles = layout(i), L = links(tiles), r = rng(i * 100003 + n * 7919 + 17);
    const order = pairOrder(L, tiles.map(() => true), r);
    const pairs = pairSet(tiles.length, r), faces = Array(tiles.length);
    order.forEach(([a, b], k) => { faces[a] = pairs[k][0]; faces[b] = pairs[k][1]; });
    return { tiles, L, faces, order };
  }
  // New faces for the tiles that are left, again guaranteed clearable. null if the shape can no longer be cleared.
  function reshuffle(L, alive, faces, r){
    const order = pairOrder(L, alive, r);
    if (!order) return null;
    const groups = {};
    alive.forEach((on, i) => { if (on) (groups[group(faces[i])] = groups[group(faces[i])] || []).push(faces[i]); });
    const pairs = [];
    Object.values(groups).forEach(list => { for (let k = 0; k < list.length; k += 2) pairs.push([list[k], list[k + 1]]); });
    shuffleArr(pairs, r);
    const out = faces.slice();
    order.forEach(([a, b], k) => { out[a] = pairs[k][0]; out[b] = pairs[k][1]; });
    return out;
  }
  function movesOf(L, alive, faces){
    const f = freeList(L, alive), out = [];
    for (let a = 0; a < f.length; a++) for (let b = a + 1; b < f.length; b++) if (match(faces[f[a]], faces[f[b]])) out.push([f[a], f[b]]);
    return out;
  }
  // Random play-outs: can the board still be cleared? Returns the pair to play, or null.
  function rollout(L, alive, faces, first, r){
    const a = alive.slice();
    a[first[0]] = a[first[1]] = false;
    for (;;) {
      const m = movesOf(L, a, faces);
      if (!m.length) return !a.some(Boolean);
      // pairs where all four of a kind are open can always be taken
      let pick = m[Math.floor(r() * m.length)];
      const open = m.length > 1 && r() < .7 ? m.slice().sort((p, q) => weight(L, a, q) - weight(L, a, p))[0] : pick;
      a[open[0]] = a[open[1]] = false;
    }
  }
  const weight = (L, alive, p) => p.reduce((s, i) => s + L[i].left.filter(j => alive[j]).length + L[i].right.filter(j => alive[j]).length + 1, 0);
  function hintFor(L, alive, faces, r){
    const m = movesOf(L, alive, faces);
    if (!m.length) return null;
    m.sort((p, q) => weight(L, alive, q) - weight(L, alive, p));
    const t0 = Date.now();
    for (let round = 0; round < 40 && Date.now() - t0 < 150; round++)
      for (const p of m) if (rollout(L, alive, faces, p, r)) return { pair: p, safe: true };
    return { pair: m[0], safe: false };
  }

  /* ---------- drawing ---------- */
  const INK = '#1a1a1a', RED = '#c4503e', GREEN = '#3f7d50', BLUE = '#2f5f97';
  const CN = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
  const SERIF = 'Georgia,"Times New Roman",serif';
  const CJK = '"KaiTi","STKaiti","Kaiti SC","Songti SC","SimSun",serif';
  const DOTS = [[[.5, .5]], [[.5, .27], [.5, .73]], [[.25, .22], [.5, .5], [.75, .78]], [[.28, .27], [.72, .27], [.28, .73], [.72, .73]],
    [[.26, .22], [.74, .22], [.5, .5], [.26, .78], [.74, .78]], [[.3, .2], [.7, .2], [.3, .5], [.7, .5], [.3, .8], [.7, .8]],
    [[.22, .13], [.5, .23], [.78, .33], [.3, .6], [.7, .6], [.3, .85], [.7, .85]],
    [[.3, .15], [.7, .15], [.3, .385], [.7, .385], [.3, .615], [.7, .615], [.3, .85], [.7, .85]],
    [[.2, .2], [.5, .2], [.8, .2], [.2, .5], [.5, .5], [.8, .5], [.2, .8], [.5, .8], [.8, .8]]];
  const STICKS = [null, [[.5, .27], [.5, .73]], [[.5, .27], [.3, .73], [.7, .73]], [[.3, .27], [.7, .27], [.3, .73], [.7, .73]],
    [[.22, .27], [.78, .27], [.5, .5], [.22, .73], [.78, .73]], [[.22, .27], [.5, .27], [.78, .27], [.22, .73], [.5, .73], [.78, .73]],
    [[.5, .17], [.22, .5], [.5, .5], [.78, .5], [.22, .83], [.5, .83], [.78, .83]],
    [[.2, .27], [.4, .27], [.6, .27], [.8, .27], [.2, .73], [.4, .73], [.6, .73], [.8, .73]],
    [[.22, .18], [.5, .18], [.78, .18], [.22, .5], [.5, .5], [.78, .5], [.22, .82], [.5, .82], [.78, .82]]];

  // Draws a face inside the box (0,0,w,h).
  function face(g, f, w, h){
    const label = (txt, color, size, x, y, font, weight) => { g.fillStyle = color; g.font = (weight || 700) + ' ' + size + 'px ' + font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, x, y); };
    const ix = w * .08, iy = h * .08, iw = w * .84, ih = h * .84;
    if (f < 9) {
      const pts = DOTS[f], r = f === 0 ? iw * .36 : f < 3 ? iw * .19 : f < 6 ? iw * .17 : iw * .135;
      pts.forEach(([x, y], i) => {
        const col = f === 0 ? RED : [BLUE, GREEN, RED][(f === 6 ? (i < 3 ? 1 : 2) : f === 8 ? Math.floor(i / 3) : f === 4 && i === 2 ? 2 : f === 2 ? i : i % 2)];
        const cx = ix + x * iw, cy = iy + y * ih;
        g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fillStyle = col; g.fill();
        g.beginPath(); g.arc(cx, cy, r * (f === 0 ? .62 : .42), 0, 7); g.fillStyle = '#fffdf8'; g.fill();
        g.beginPath(); g.arc(cx, cy, r * (f === 0 ? .3 : .18), 0, 7); g.fillStyle = col; g.fill();
      });
    } else if (f < 18) {
      const n = f - 9;
      if (n === 0) {   // one of bamboo is a single large stalk with leaves
        g.fillStyle = GREEN; g.fillRect(w * .44, h * .16, w * .12, h * .68);
        g.fillStyle = '#fffdf8'; g.fillRect(w * .44, h * .38, w * .12, h * .035); g.fillRect(w * .44, h * .6, w * .12, h * .035);
        g.fillStyle = RED;
        [[-1, .3], [1, .46], [-1, .66]].forEach(([d, y]) => { g.beginPath(); g.moveTo(w * .5, h * y); g.quadraticCurveTo(w * (.5 + d * .24), h * (y - .2), w * (.5 + d * .36), h * (y - .12)); g.quadraticCurveTo(w * (.5 + d * .22), h * (y + .01), w * .5, h * y); g.fill(); });
        return;
      }
      const sw = n >= 6 ? iw * .11 : iw * .14, sh = n >= 6 || n === 1 ? (n === 6 || n === 8 ? ih * .26 : ih * .36) : n === 4 ? ih * .27 : ih * .36;
      STICKS[n].forEach(([x, y], i) => {
        const col = (n === 4 && i === 2) || (n === 6 && i === 0) || (n === 8 && i % 3 === 1) ? RED : GREEN;
        const cx = ix + x * iw, cy = iy + y * ih;
        g.fillStyle = col; g.beginPath(); g.roundRect(cx - sw / 2, cy - sh / 2, sw, sh, sw / 2); g.fill();
        g.fillStyle = '#fffdf8'; g.fillRect(cx - sw / 2, cy - Math.max(1, sh * .05), sw, Math.max(1, sh * .1));
      });
    } else if (f < 27) {
      const n = f - 18;
      label(CN[n], INK, w * .56, w * .5, h * .33, CJK);
      label('萬', RED, w * .5, w * .5, h * .72, CJK);
      label(String(n + 1), INK, w * .22, w * .85, h * .14, SERIF);
    } else if (f < 31) {
      label('ESWN'[f - 27], INK, w * .72, w * .5, h * .52, SERIF);
      label(['東', '南', '西', '北'][f - 27], '#8a857b', w * .24, w * .8, h * .16, CJK);
    } else if (f === 31) label('中', RED, w * .74, w * .5, h * .52, CJK);
    else if (f === 32) label('發', GREEN, w * .74, w * .5, h * .52, CJK);
    else if (f === 33) {
      g.strokeStyle = BLUE; g.lineWidth = w * .07; g.strokeRect(w * .2, h * .16, w * .6, h * .68);
      g.lineWidth = w * .03; g.strokeRect(w * .31, h * .25, w * .38, h * .5);
    } else {
      const n = (f - 34) % 4 + 1, cx = w * .5, cy = h * .57, r = w * .3;
      if (f < 38) {   // flower
        g.fillStyle = RED;
        for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5 - Math.PI / 2; g.beginPath(); g.arc(cx + Math.cos(a) * r * .62, cy + Math.sin(a) * r * .62, r * .46, 0, 7); g.fill(); }
        g.fillStyle = '#e3b23c'; g.beginPath(); g.arc(cx, cy, r * .36, 0, 7); g.fill();
      } else {        // season: a sun
        g.fillStyle = '#d67d2c'; g.beginPath(); g.arc(cx, cy, r * .55, 0, 7); g.fill();
        g.strokeStyle = '#d67d2c'; g.lineWidth = w * .07; g.lineCap = 'round';
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(cx + Math.cos(a) * r * .82, cy + Math.sin(a) * r * .82); g.lineTo(cx + Math.cos(a) * r * 1.12, cy + Math.sin(a) * r * 1.12); g.stroke(); }
      }
      label(String(n), INK, w * .26, w * .19, h * .17, SERIF);
      label(f < 38 ? 'F' : 'S', '#8a857b', w * .22, w * .82, h * .17, SERIF);
    }
  }

  const RATIO = 1.3;   // tile height / width

  function preview(i){
    const t = layout(i);
    const mx = Math.max(...t.map(p => p.x)) + 2, my = Math.max(...t.map(p => p.y)) + 2;
    const tw = 10, th = 13, W = mx * tw / 2 + 8, H = my * th / 2 + 8;
    const box = Math.max(W, H);
    let s = `<svg viewBox="${(W - box) / 2 - 4} ${(H - box) / 2 - 4} ${box} ${box}">`;
    t.forEach(p => { s += `<rect x="${p.x * tw / 2 - p.z * 1.6}" y="${p.y * th / 2 - p.z * 1.6}" width="${tw}" height="${th}" rx="1.5" fill="${['#e9e4d8', '#f4f0e6', '#fffdf8', '#fff', '#fff'][p.z]}" stroke="#1a1a1a" stroke-width=".9"/>`; });
    return s + '</svg>';
  }

  A.css(`
.g-mahjong-match .mm-pick{position:absolute;inset:0;overflow:auto;padding:16px 14px 28px}
.g-mahjong-match .mm-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;max-width:640px;margin:14px auto 0}
@media(min-width:640px){.g-mahjong-match .mm-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
.g-mahjong-match .mm-card{display:block;padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--tile);color:var(--ink);font:inherit;text-align:left;cursor:pointer}
.g-mahjong-match .mm-card svg{display:block;width:100%;height:auto}
.g-mahjong-match .mm-card b{display:block;margin-top:8px;font:700 18px Georgia,serif}
.g-mahjong-match .mm-card span{display:block;font-size:12px;color:var(--mute)}
.g-mahjong-match .mm-head{max-width:640px;margin:0 auto}
.g-mahjong-match .mm-head p{margin:4px 0 0;color:var(--mute)}
.g-mahjong-match .kit-stage{padding:6px}
.g-mahjong-match .kit-controls{gap:6px;padding-left:6px;padding-right:6px}
.g-mahjong-match .kit-btn{min-width:0;padding:0 11px;font-size:13px}`);

  const clock = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

  function mount(el, ctx){
    const K = A.kit, wrap = document.createElement('div');
    wrap.className = 'g-mahjong-match kit'; el.append(wrap);
    const an = K.anim(ctx, wrap);
    let game = null, picker = null, how = null;

    function showPicker(){
      if (game) { game.destroy(); game = null; }
      if (picker) picker.remove();
      picker = document.createElement('div'); picker.className = 'mm-pick';
      const head = document.createElement('div'); head.className = 'mm-head';
      const h = document.createElement('h2'); h.className = 'kit-title'; h.textContent = 'Layouts';
      const sub = document.createElement('p'); sub.textContent = 'Smallest first. Every deal can be cleared.';
      head.append(h, sub);
      const grid = document.createElement('div'); grid.className = 'mm-grid';
      const done = ctx.save.get('done', {}) || {}, best = ctx.save.get('best', {}) || {};
      LAYOUTS.forEach((l, i) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'mm-card';
        b.innerHTML = preview(i);
        const name = document.createElement('b'); name.textContent = l.name;
        const info = document.createElement('span');
        info.textContent = layout(i).length + ' tiles' + (done[l.id] ? ', cleared ' + done[l.id] : '') + (best[l.id] ? ', best ' + clock(best[l.id]) : '');
        b.append(name, info);
        b.onclick = () => { ctx.sfx('tap'); play(i, (done[l.id] || 0) + 1); };
        grid.append(b);
      });
      picker.append(head, grid); wrap.append(picker);
    }

    function play(li, number){
      if (game) game.destroy();
      if (picker) { picker.remove(); picker = null; }
      const k = K.frame(wrap), id = LAYOUTS[li].id;
      const D = deal(li, number), tiles = D.tiles, L = D.L;
      let faces = D.faces.slice(), alive = tiles.map(() => true), history = [], sel = -1, hint = [], hints = 0, shuffles = 0, over = false, report = null, secs = 0, shake = null, leaving = [], selAt = 0, raf = 0, dealt = performance.now();
      const resume = ctx.save.get('game', null);
      if (resume && resume.id === id && resume.n === number && resume.alive.length === tiles.length) {
        faces = resume.faces; alive = resume.alive.map(Boolean); history = resume.history; secs = resume.secs; hints = resume.hints; shuffles = resume.shuffles;
        dealt = 0;
      }
      const rand = rng(Date.now() | 0);
      const mx = Math.max(...tiles.map(t => t.x)) + 2, my = Math.max(...tiles.map(t => t.y)) + 2, mz = Math.max(...tiles.map(t => t.z));
      let tw = 0, th = 0, ox = 0, oy = 0, lift = 0, sprites = {};

      const showBlocked = !(ctx.opts && ctx.opts.free === false), hintsOn = !(ctx.opts && ctx.opts.hints === false);
      const keep = () => ctx.save.set('game', over || !history.length ? null : { id, n: number, faces, alive: alive.map(Number), history, secs, hints, shuffles });
      const left = () => alive.filter(Boolean).length;
      function stats(){ k.stats([['Tiles', left()]].concat(hintsOn ? [['Open pairs', movesOf(L, alive, faces).length]] : [], [['Time', clock(secs)]])); }
      function buttons(){
        k.buttons([
          { label: 'Undo', onClick: undo, disabled: !history.length || over },
          ...(hintsOn ? [{ label: 'Hint', onClick: showHint, disabled: over }] : []),
          { label: 'Shuffle', onClick: doShuffle, disabled: over },
          { label: 'Restart', onClick: () => { ctx.save.set('game', null); play(li, number); }, disabled: !history.length },
          { label: 'Layouts', onClick: showPicker }
        ]);
      }

      const board = K.canvas(k.stage, draw);
      const cv = board.el;
      cv.style.cursor = 'pointer';

      function metrics(w, h){
        const depth = .11;   // thickness of one layer, in tile widths
        tw = Math.min(w / (mx / 2 + depth * (mz + 1) + .05), h / (my / 2 * RATIO + depth * (mz + 1) + .05), 76);
        tw = Math.floor(tw);
        th = Math.round(tw * RATIO); lift = Math.max(2, Math.round(tw * depth));
        ox = Math.round((w - (mx / 2 * tw + lift)) / 2 + lift * mz / 2);
        oy = Math.round((h - (my / 2 * th + lift)) / 2 + lift * mz / 2);
      }
      function posOf(i){ return { x: ox + tiles[i].x * tw / 2 - tiles[i].z * lift, y: oy + tiles[i].y * th / 2 - tiles[i].z * lift }; }
      function sprite(f){
        const key = f + ':' + tw;
        if (sprites[key]) return sprites[key];
        const d = Math.min(2, window.devicePixelRatio || 1), c = document.createElement('canvas');
        c.width = Math.ceil(tw * d); c.height = Math.ceil(th * d);
        const g = c.getContext('2d'); g.scale(d, d); face(g, f, tw, th);
        return sprites[key] = c;
      }
      function tile(g, i, x, y, state){
        const r = Math.max(3, tw * .1);
        // side of the block
        g.fillStyle = '#b9a67e'; g.strokeStyle = INK; g.lineWidth = 1.2;
        g.beginPath(); g.roundRect(x + lift, y + lift, tw - 1, th - 1, r); g.fill(); g.stroke();
        g.fillStyle = state.sel ? '#f6dc8e' : state.blocked ? '#e4dfd3' : '#fffdf8';
        g.beginPath(); g.roundRect(x, y, tw - 1, th - 1, r); g.fill(); g.stroke();
        g.save();
        if (state.blocked) g.globalAlpha = .62;
        g.drawImage(sprite(faces[i]), x, y, tw, th);
        g.restore();
        if (state.sel || state.hint) {
          g.strokeStyle = state.sel ? INK : RED; g.lineWidth = Math.max(2.5, tw * .07);
          g.beginPath(); g.roundRect(x + 1, y + 1, tw - 3, th - 3, r); g.stroke();
        }
      }
      function draw(g, w, h){
        const now = performance.now();
        if (tw === 0 || draw.w !== w || draw.h !== h) { draw.w = w; draw.h = h; metrics(w, h); sprites = {}; }
        g.clearRect(0, 0, w, h);
        let busy = false;
        if (an.rm) { dealt = 0; shake = null; leaving = []; }
        tiles.forEach((t, i) => {
          if (!alive[i]) return;
          const p = posOf(i);
          let x = p.x, y = p.y;
          if (dealt) {
            // layers drop in one after another
            const f = Math.min(1, Math.max(0, (now - dealt - t.z * 55 - (t.x + t.y) * 3) / 140));
            if (f < 1) busy = true;
            if (f <= 0) return;
            y -= (1 - f) * (1 - f) * 18; g.globalAlpha = f;
          }
          if (shake && shake.i === i) { const f = (now - shake.t) / 220; if (f < 1) { x += Math.sin(f * 22) * 4 * (1 - f); busy = true; } else shake = null; }
          if (i === sel && !an.rm) { const f = Math.min(1, (now - selAt) / 130); y -= 4 * (1 - Math.pow(1 - f, 3)); if (f < 1) busy = true; }
          tile(g, i, x, y, { sel: i === sel, hint: hint.includes(i), blocked: showBlocked && !isFree(L, alive, i) });
          g.globalAlpha = 1;
        });
        leaving = leaving.filter(l => now - l.t < 260);
        leaving.forEach(l => {
          // slide toward the partner, swell a little, then fade
          const f = (now - l.t) / 260, e = 1 - Math.pow(1 - f, 3), p = posOf(l.i), q = posOf(l.o), s = 1 + .2 * Math.sin(Math.min(1, f * 1.3) * Math.PI);
          g.save(); g.globalAlpha = f < .6 ? 1 : 1 - (f - .6) / .4; g.translate(p.x + (q.x - p.x) * e * .45 + tw / 2, p.y + (q.y - p.y) * e * .45 + th / 2); g.scale(s, s);
          tile(g, l.i, -tw / 2, -th / 2, { sel: true }); g.restore(); busy = true;
        });
        if (busy) { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => board.redraw()); }
        else dealt = 0;
      }
      function pick(pt){
        for (let i = tiles.length - 1; i >= 0; i--) {   // top layers are last
          if (!alive[i]) continue;
          const p = posOf(i);
          if (pt.x >= p.x && pt.x < p.x + tw && pt.y >= p.y && pt.y < p.y + th) return i;
        }
        // the visible side edge counts too
        for (let i = tiles.length - 1; i >= 0; i--) {
          if (!alive[i]) continue;
          const p = posOf(i);
          if (pt.x >= p.x && pt.x < p.x + tw + lift && pt.y >= p.y && pt.y < p.y + th + lift) return i;
        }
        return -1;
      }
      function tap(i){
        if (over || i < 0) { sel = -1; board.redraw(); return; }
        if (!isFree(L, alive, i)) { if (!an.rm) shake = { i, t: performance.now() }; ctx.sfx('bad'); board.redraw(); return; }
        if (sel === i) sel = -1;
        else if (sel >= 0 && match(faces[sel], faces[i])) {
          const a = sel;
          alive[a] = alive[i] = false; history.push([a, i]); sel = -1; hint = [];
          const t = performance.now(); if (!an.rm) leaving.push({ i: a, o: i, t }, { i, o: a, t });
          ctx.sfx('place'); setTimeout(() => ctx.sfx('pop'), 60);
          k.note(''); stats(); buttons(); keep(); check();
        } else { sel = i; selAt = performance.now(); ctx.sfx('tap'); }
        board.redraw();
      }
      cv.addEventListener('pointerdown', e => { e.preventDefault(); tap(pick(board.point(e))); });
      function undo(){
        if (over || !history.length) return;
        const m = history.pop();
        if (m.shuffle) faces = m.shuffle; else { alive[m[0]] = alive[m[1]] = true; }
        sel = -1; hint = []; k.note(''); if (report) { report.close(); report = null; }
        ctx.sfx('flip'); stats(); buttons(); keep(); board.redraw();
      }
      function showHint(){
        const h = hintFor(L, alive, faces, rand);
        if (!h) return k.note('No open pairs. Shuffle or undo.');
        hints++; hint = h.pair; sel = -1;
        k.note(h.safe ? '' : 'This may be a dead end. Undo or shuffle if you get stuck.');
        keep(); board.redraw();
      }
      function doShuffle(){
        const next = reshuffle(L, alive, faces, rand);
        if (!next) return k.note('These tiles cannot all be freed. Undo a few moves.');
        history.push({ shuffle: faces }); faces = next; shuffles++; sel = -1; hint = [];
        dealt = performance.now(); ctx.sfx('deal'); k.note(''); stats(); buttons(); keep(); board.redraw();
      }
      function check(){
        if (!left()) {
          over = true; keep(); ctx.sfx('win');
          const done = ctx.save.get('done', {}) || {}, best = ctx.save.get('best', {}) || {};
          done[id] = Math.max(done[id] || 0, number); ctx.save.set('done', done);
          if (!best[id] || secs < best[id]) { best[id] = Math.max(1, secs); ctx.save.set('best', best); }
          buttons();
          report = A.ui.report(wrap, { title: 'Cleared', sub: LAYOUTS[li].name + ' in ' + clock(secs),
            stats: [['Time', clock(secs)], ['Best', clock(best[id])], ['Hints', hints], ['Shuffles', shuffles]],
            buttons: [{ label: 'Next deal', primary: true, onClick: () => play(li, number + 1) }, { label: 'Layouts', onClick: showPicker }] });
        } else if (!movesOf(L, alive, faces).length) {
          ctx.sfx('bad'); k.note('No open pairs left. Shuffle or undo.');
        }
      }
      const unkey = K.keys((key, down) => {
        if (!down) return;
        if (key === 'z' || key === 'u' || key === 'Backspace') undo();
        else if (key === 'h' && !over) showHint();
        else if (key === 's' && !over) doShuffle();
        else if (key === 'Escape') { sel = -1; board.redraw(); }
      });
      const timer = setInterval(() => { if (!over && !document.hidden && history.length) { secs++; stats(); } }, 1000);
      stats(); buttons();
      k.note(LAYOUTS[li].name + ', deal ' + number);
      if (dealt) ctx.sfx('deal');
      board.redraw();
      game = { destroy(){ keep(); clearInterval(timer); cancelAnimationFrame(raf); unkey(); board.destroy(); k.destroy(); if (report) report.close(); } };
    }

    const resume = ctx.save.get('game', null), ri = resume ? LAYOUTS.findIndex(l => l.id === resume.id) : -1;
    if (ri >= 0) play(ri, resume.n); else showPicker();
    how = A.ui.howTo(wrap, { title: 'Mahjong Match', key: 'mahjong-match', steps: [
      'Tap two matching tiles to take them off. Clear the whole stack.',
      'A tile is open when nothing is on top of it and its left or right side is free. Blocked tiles are shaded.',
      'Any flower (F) matches any flower. Any season (S) matches any season.'] });
    return { destroy(){ if (game) game.destroy(); if (how) how.close(); wrap.remove(); } };
  }

  A.register({
    id: 'mahjong-match', title: 'Mahjong Match', tagline: 'Pair the tiles, clear the stack', cat: 'puzzle', kind: 'solo',
    how: 'Remove matching tiles two at a time. Only tiles with nothing on top and one side open can be taken. Eight layouts, and every deal can be cleared.',
    colors: ['#4d8a5c', '#173a25'],
    options: [
      ...(A.kit ? [A.kit.animOption] : []),
      { id: 'free', label: 'Show which tiles are free', hint: 'Tiles that cannot be taken yet look dimmed.', type: 'toggle', default: true },
      { id: 'hints', label: 'Hint button and open pairs', hint: 'Turn off to play without any help.', type: 'toggle', default: true }],
    cover(){
      const t = (x, y, mark) => `<rect x="${x + 14}" y="${y + 14}" width="150" height="194" rx="18" fill="#b9a67e" stroke="#1a1a1a" stroke-width="6"/><rect x="${x}" y="${y}" width="150" height="194" rx="18" fill="#fffdf8" stroke="#1a1a1a" stroke-width="6"/>` + mark(x + 75, y + 97);
      const dots = (x, y) => [[-32, -48, '#2f5f97'], [0, 0, '#c4503e'], [32, 48, '#3f7d50']].map(([dx, dy, c]) => `<circle cx="${x + dx}" cy="${y + dy}" r="24" fill="${c}"/><circle cx="${x + dx}" cy="${y + dy}" r="9" fill="#fffdf8"/>`).join('');
      const sticks = (x, y) => [[0, -45], [-32, 45], [32, 45]].map(([dx, dy]) => `<rect x="${x + dx - 11}" y="${y + dy - 34}" width="22" height="68" rx="11" fill="#3f7d50"/><rect x="${x + dx - 11}" y="${y + dy - 4}" width="22" height="8" fill="#fffdf8"/>`).join('');
      return '<svg viewBox="0 0 512 512"><rect width="512" height="512" fill="#4d8a5c"/>' + t(60, 90, dots) + t(290, 90, dots) + t(175, 250, sticks) + '</svg>';
    },
    mount,
    _: { LAYOUTS, layout, links, isFree, deal, reshuffle, movesOf, match, pairOrder, hintFor, rng }
  });
})();
