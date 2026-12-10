(function () {
'use strict';
/* ---------------- rules ---------------- */
const N = 8, CELLS = N * N;
const PAL = ['#c4503e', '#3b6ea8', '#4d8a5c', '#e3b23c', '#76589e', '#d67d2c', '#2f8c88'];
// [rows of the shape, color, weight]
const SHAPES = [
  ['#', 6, 5], ['##', 6, 5], ['#/#', 6, 5], ['###', 3, 6], ['#/#/#', 3, 6],
  ['####', 1, 4], ['#/#/#/#', 1, 4], ['#####', 0, 2], ['#/#/#/#/#', 0, 2],
  ['##/##', 3, 8], ['###/###/###', 0, 2.5], ['###/###', 4, 4], ['##/##/##', 4, 4],
  ['##/#.', 2, 3], ['##/.#', 2, 3], ['#./##', 2, 3], ['.#/##', 2, 3],
  ['#./#./##', 5, 1.6], ['.#/.#/##', 5, 1.6], ['##/#./#.', 5, 1.6], ['##/.#/.#', 5, 1.6],
  ['###/#..', 5, 1.6], ['###/..#', 5, 1.6], ['#../###', 5, 1.6], ['..#/###', 5, 1.6],
  ['###/.#.', 4, 2], ['.#./###', 4, 2], ['#./##/#.', 4, 2], ['.#/##/.#', 4, 2],
  ['.##/##.', 2, 1.6], ['##./.##', 2, 1.6], ['#./##/.#', 2, 1.6], ['.#/##/#.', 2, 1.6],
  ['###/#../#..', 1, 1.4], ['###/..#/..#', 1, 1.4], ['#../#../###', 1, 1.4], ['..#/..#/###', 1, 1.4]
];
const PIECES = SHAPES.map(([s, color, wt]) => {
  const rows = s.split('/'), cells = [];
  rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '#') cells.push([r, c]); }));
  return { cells, h: rows.length, w: rows[0].length, color, wt };
});
const fits = (b, pi, r, c) => {
  const p = PIECES[pi];
  if (r < 0 || c < 0 || r + p.h > N || c + p.w > N) return false;
  for (const [dr, dc] of p.cells) if (b[(r + dr) * N + c + dc]) return false;
  return true;
};
const fitsAnywhere = (b, pi) => { for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (fits(b, pi, r, c)) return true; return false; };
// Rows and columns that would be full once piece pi sits at r,c.
function fullLines(b, pi, r, c) {
  const t = b.slice();
  if (pi != null) for (const [dr, dc] of PIECES[pi].cells) t[(r + dr) * N + c + dc] = 1;
  const rows = [], cols = [];
  for (let i = 0; i < N; i++) {
    let fr = true, fc = true;
    for (let j = 0; j < N; j++) { if (!t[i * N + j]) fr = false; if (!t[j * N + i]) fc = false; }
    if (fr) rows.push(i); if (fc) cols.push(i);
  }
  return { rows, cols };
}
// Put the piece down and clear full lines. Returns what was cleared.
function stamp(b, pi, r, c) {
  for (const [dr, dc] of PIECES[pi].cells) b[(r + dr) * N + c + dc] = PIECES[pi].color + 1;
  const { rows, cols } = fullLines(b), gone = new Map();
  for (const i of rows) for (let j = 0; j < N; j++) gone.set(i * N + j, b[i * N + j]);
  for (const i of cols) for (let j = 0; j < N; j++) gone.set(j * N + i, b[j * N + i]);
  for (const k of gone.keys()) b[k] = 0;
  return { lines: rows.length + cols.length, gone: [...gone] };
}
// True when all the pieces can be placed one after another in some order.
function canPlaceAll(board, list, budget) {
  let nodes = budget || 6000;
  const go = (b, left) => {
    if (!left.length) return true;
    const seen = new Set();
    for (let i = 0; i < left.length; i++) {
      const pi = left[i]; if (seen.has(pi)) continue; seen.add(pi);
      const rest = left.filter((_, j) => j !== i);
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        if (!fits(b, pi, r, c)) continue;
        if (--nodes < 0) return false;
        const t = b.slice(); stamp(t, pi, r, c);
        if (go(t, rest)) return true;
      }
    }
    return false;
  };
  return go(board, list);
}
// Bigger pieces get more common as the score grows.
function pick(score, rng) {
  const heat = Math.min(1, score / 4000);
  const w = PIECES.map(p => p.wt * (p.cells.length >= 5 ? .55 + heat * .9 : p.cells.length <= 2 ? 1.15 - heat * .7 : 1));
  let x = rng() * w.reduce((a, v) => a + v, 0);
  for (let i = 0; i < w.length; i++) if ((x -= w[i]) <= 0) return i;
  return 0;
}
function deal(b, score, rng) {
  for (let t = 0; t < 40; t++) { const set = [pick(score, rng), pick(score, rng), pick(score, rng)]; if (canPlaceAll(b, set)) return set; }
  // crowded board: only little pieces, down to single squares, which can always be placed
  for (let t = 0; t < 40; t++) { const set = [0, 1, 2].map(() => (rng() * 5) | 0); if (canPlaceAll(b, set)) return set; }
  return [0, 0, 0];
}
function newGame(rng) {
  const b = new Array(CELLS).fill(0);
  return { b, tray: deal(b, 0, rng || Math.random), score: 0, combo: 0, quiet: 0, lines: 0, best: 0, moves: 0, over: false };
}
const LINE_PTS = [0, 10, 30, 60, 100, 150, 210];
function place(s, slot, r, c, rng) {
  const pi = s.tray[slot];
  if (s.over || pi == null || !fits(s.b, pi, r, c)) return null;
  const res = stamp(s.b, pi, r, c);
  let pts = PIECES[pi].cells.length;
  s.tray[slot] = null; s.moves++;
  res.allClear = false;
  if (res.lines) {
    s.combo++; s.quiet = 0; s.lines += res.lines; s.best = Math.max(s.best, s.combo);
    res.bonus = LINE_PTS[Math.min(6, res.lines)] * s.combo;
    if (s.b.every(v => !v)) { res.bonus += 300; res.allClear = true; }
    pts += res.bonus;
  } else if (++s.quiet >= 3) s.combo = 0;   // a combo survives two placements without a clear
  s.score += pts; res.points = pts; res.combo = s.combo;
  res.dealt = s.tray.every(v => v == null);
  if (res.dealt) s.tray = deal(s.b, s.score, rng || Math.random);
  s.over = !s.tray.some(v => v != null && fitsAnywhere(s.b, v));
  return res;
}

/* ---------------- UI ---------------- */
const CSS = `
.g-block-fit{position:absolute;inset:0;background:#faf8f3;color:#1a1a1a;--surface:#fff;--surface-2:#fff;--surface-3:#e8e3d7;--line:#d9d4c8;--text:#1a1a1a;--muted:#6f6b63;--faint:#9a958b;--accent:#1a1a1a;--on-accent:#faf8f3;--display:Georgia,"Times New Roman",serif}
.g-block-fit .btn{background:transparent;color:#1a1a1a;box-shadow:inset 0 0 0 1.5px #1a1a1a;border-radius:999px;min-height:42px}
.g-block-fit .btn.primary{background:#1a1a1a;color:#faf8f3}
.g-block-fit .rp-bar{border-top:1.5px solid #1a1a1a;border-radius:0}
.g-block-fit .rp-bar-t b,.g-block-fit .rp-card h3,.g-block-fit .howto-card h3{font-stretch:normal}
.g-block-fit .howto-card{border:1.5px solid #1a1a1a;border-radius:10px}
.g-block-fit canvas{cursor:grab}
`;
const ease = t => 1 - Math.pow(1 - t, 3);

function mount(el, ctx) {
  const A = window.Arcade, K = A.kit, col = K.colors;
  const root = document.createElement('div'); root.className = 'g-block-fit'; el.append(root);
  const kit = K.frame(root), O = ctx.opts || {};
  let s = load() || newGame(), best = Number(ctx.best.get()) || 0;
  let drag = null, back = null, pops = [], clears = [], floats = [], dealt = 0, raf = 0, alive = true, report = null, overTimer = 0, armed = 0, kb = null;
  let G = { x: 0, y: 0, cell: 40, trayY: 0, slotW: 100 };

  function load() {
    const d = ctx.save.get('game', null);
    return d && Array.isArray(d.b) && d.b.length === CELLS && Array.isArray(d.tray) && !d.over ? d : null;
  }
  const persist = () => ctx.save.set('game', s.over ? null : s);
  function stats() { kit.stats([['Score', s.score], ['Best', Math.max(best, s.score)], ['Combo', s.combo > 1 ? 'x' + s.combo : '-']]); }
  function buttons() {
    kit.buttons([{ label: armed ? 'Tap again to restart' : 'New game', onClick: () => {
      if (!armed && s.moves) { armed = setTimeout(() => { armed = 0; if (alive && !report) buttons(); }, 2500); buttons(); return; }
      restart();
    } }, { label: 'Rules', onClick: () => how.show() }]);
  }
  function restart() {
    clearTimeout(armed); clearTimeout(overTimer); armed = 0;
    if (report) { report.close(); report = null; kit.root.style.bottom = ''; }
    s = newGame(); drag = back = kb = null; pops = []; clears = []; floats = []; dealt = performance.now();
    persist(); stats(); buttons(); ctx.sfx('deal'); kick();
  }

  /* drawing */
  function geometry(w, h) {
    const cell = Math.floor(Math.min((w - 4) / N, (h - 8) / (N + 3.5)));
    const bw = cell * N, total = bw + cell * 3.3;
    G = { cell, x: Math.round((w - bw) / 2), y: Math.round(Math.max(2, (h - total) / 2)), slotW: bw / 3 };
    G.trayY = G.y + bw + cell * .35;
  }
  function block(g, x, y, size, color, alpha, scale) {
    const k = scale == null ? 1 : scale, d = size * k - Math.max(2, size * .07);
    if (d <= 0) return;
    g.globalAlpha = alpha == null ? 1 : alpha; g.fillStyle = color;
    g.beginPath(); g.roundRect(x + (size - d) / 2, y + (size - d) / 2, d, d, Math.max(2, size * .09)); g.fill();
    g.globalAlpha = 1;
  }
  function piece(g, pi, x, y, size, alpha, color) {
    const p = PIECES[pi];
    for (const [r, c] of p.cells) block(g, x + c * size, y + r * size, size, color || PAL[p.color], alpha);
  }
  const slotRect = i => ({ x: G.x + G.slotW * i, y: G.trayY, w: G.slotW, h: G.cell * 3 });
  function trayPos(i, pi) {
    const p = PIECES[pi], size = G.cell * .52, rc = slotRect(i);
    return { x: rc.x + (rc.w - p.w * size) / 2, y: rc.y + (rc.h - p.h * size) / 2, size };
  }
  // where the held piece is drawn: lifted well clear of the finger
  function heldPos(d) {
    const p = PIECES[s.tray[d.slot]];
    const lift = d.touch ? (O.lift === false ? G.cell * .35 : G.cell * 1.5) : G.cell * .35;
    return { x: d.x - p.w * G.cell / 2, y: d.y - lift - p.h * G.cell + (d.touch ? 0 : p.h * G.cell / 2) };
  }
  function target() {
    if (kb) return fits(s.b, s.tray[kb.slot], kb.r, kb.c) ? { slot: kb.slot, r: kb.r, c: kb.c } : null;
    if (!drag) return null;
    const pos = heldPos(drag), pi = s.tray[drag.slot];
    const c = Math.round((pos.x - G.x) / G.cell), r = Math.round((pos.y - G.y) / G.cell);
    return fits(s.b, pi, r, c) ? { slot: drag.slot, r, c } : null;
  }

  function draw(g, w, h) {
    geometry(w, h);
    const now = performance.now(), { x, y, cell } = G, bw = cell * N;
    g.clearRect(0, 0, w, h);
    g.fillStyle = col.tile; g.fillRect(x, y, bw, bw);
    g.strokeStyle = col.line; g.lineWidth = 1; g.beginPath();
    for (let i = 1; i < N; i++) { g.moveTo(x + i * cell + .5, y); g.lineTo(x + i * cell + .5, y + bw); g.moveTo(x, y + i * cell + .5); g.lineTo(x + bw, y + i * cell + .5); }
    g.stroke();
    const t = O.guide === false ? null : target();
    let hot = null, hotColor = null;
    if (t) { const pi = s.tray[t.slot], f = fullLines(s.b, pi, t.r, t.c); hotColor = PAL[PIECES[pi].color]; hot = k => f.rows.includes((k / N) | 0) || f.cols.includes(k % N); }
    for (let k = 0; k < CELLS; k++) {
      if (!s.b[k]) continue;
      let sc = 1;
      const pop = pops.find(p => p.k === k);
      if (pop) { const q = Math.min(1, (now - pop.t) / 120); sc = .78 + .22 * ease(q) + Math.sin(q * Math.PI) * .08; }
      block(g, x + (k % N) * cell, y + ((k / N) | 0) * cell, cell, hot && hot(k) ? hotColor : PAL[s.b[k] - 1], 1, sc);
    }
    if (t) {
      const pi = s.tray[t.slot];
      for (const [dr, dc] of PIECES[pi].cells) { const k = (t.r + dr) * N + t.c + dc; block(g, x + (t.c + dc) * cell, y + (t.r + dr) * cell, cell, hotColor, hot(k) ? 1 : .34); }
    }
    for (const c of clears) {
      const q = (now - c.t) / 170;
      block(g, x + (c.k % N) * cell, y + ((c.k / N) | 0) * cell, cell, PAL[c.v - 1], 1 - Math.max(0, q) * .6, 1 - ease(Math.max(0, Math.min(1, q))));
    }
    g.strokeStyle = col.ink; g.lineWidth = 1.5; g.strokeRect(x - .5, y - .5, bw + 1, bw + 1);

    const rise = Math.min(1, (now - dealt) / 160);
    for (let i = 0; i < 3; i++) {
      const pi = s.tray[i];
      if (pi == null || (drag && drag.slot === i) || (back && back.slot === i)) continue;
      const p = trayPos(i, pi), usable = fitsAnywhere(s.b, pi);
      piece(g, pi, p.x, p.y + (1 - ease(rise)) * 18, p.size, (usable ? 1 : .28) * rise);
      if (kb && kb.slot === i) { const rc = slotRect(i); g.strokeStyle = col.ink; g.lineWidth = 1.5; g.strokeRect(rc.x + 6, rc.y + 4, rc.w - 12, rc.h - 8); }
    }
    if (back) {
      const q = ease(Math.min(1, (now - back.t) / 130)), pi = s.tray[back.slot], to = trayPos(back.slot, pi);
      const size = cell + (to.size - cell) * q;
      piece(g, pi, back.x + (to.x - back.x) * q, back.y + (to.y - back.y) * q, size);
    }
    if (drag) {
      // grows from tray size to board size in the first 100 ms
      const q = ease(Math.min(1, (now - drag.t) / 100)), pi = s.tray[drag.slot], to = heldPos(drag), from = trayPos(drag.slot, pi);
      const size = from.size + (cell - from.size) * q;
      piece(g, pi, from.x + (to.x - from.x) * q, from.y + (to.y - from.y) * q, size, t ? .96 : .9);
    }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const f of floats) {
      const q = (now - f.t) / 800;
      if (q < 0) continue;
      g.globalAlpha = q > .65 ? Math.max(0, 1 - (q - .65) / .35) : 1;
      g.font = '700 ' + Math.round(cell * f.size) + 'px Georgia,serif';
      const fx = Math.max(x + g.measureText(f.text).width / 2 + 6, Math.min(x + bw - g.measureText(f.text).width / 2 - 6, f.x));
      const fy = f.y - ease(Math.min(1, q * 3)) * cell * .4;
      g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = col.paper; g.strokeText(f.text, fx, fy);
      g.fillStyle = col.ink; g.fillText(f.text, fx, fy);
      g.globalAlpha = 1;
    }
  }
  const cv = K.canvas(kit.stage, draw);
  function frame() {
    raf = 0;
    const now = performance.now();
    pops = pops.filter(p => now - p.t < 130); clears = clears.filter(c => now - c.t < 170); floats = floats.filter(f => now - f.t < 800);
    if (back && now - back.t >= 130) back = null;
    cv.redraw();
    if (pops.length || clears.length || floats.length || back || now - dealt < 180 || (drag && now - drag.t < 120)) kick();
  }
  function kick() { if (!raf && alive) raf = requestAnimationFrame(frame); }

  /* moves */
  function commit(slot, r, c) {
    const pi = s.tray[slot], res = place(s, slot, r, c);
    if (!res) return false;
    const now = performance.now();
    for (const [dr, dc] of PIECES[pi].cells) pops.push({ k: (r + dr) * N + c + dc, t: now });
    if (res.lines) {
      const mr = r + PIECES[pi].h / 2, mc = c + PIECES[pi].w / 2;
      pops = [];
      for (const [k, v] of res.gone) clears.push({ k, v, t: now + Math.hypot(((k / N) | 0) + .5 - mr, (k % N) + .5 - mc) * 22 });
      const fx = G.x + mc * G.cell, fy = G.y + mr * G.cell;
      floats.push({ text: '+' + res.points, x: fx, y: fy, t: now, size: .6 });
      if (res.allClear) floats.push({ text: 'Board clear', x: G.x + G.cell * 4, y: G.y + G.cell * 3, t: now + 120, size: .85 });
      else if (res.combo > 1) floats.push({ text: 'Combo x' + res.combo, x: fx, y: fy - G.cell * .95, t: now + 90, size: .7 });
      ctx.sfx('pop'); if (res.combo > 1 || res.lines > 1) setTimeout(() => alive && ctx.sfx('good'), 110);
    } else ctx.sfx('place');
    if (res.dealt) { dealt = now + 60; setTimeout(() => alive && ctx.sfx('deal'), 120); }
    if (s.score > best) { best = s.score; ctx.best.set(best); s.record = true; }
    persist(); stats();
    if (s.over) finish();
    return true;
  }
  function finish() {
    kit.note('');
    overTimer = setTimeout(() => {
      if (!alive) return;
      ctx.sfx('lose'); kit.buttons([]);
      report = A.ui.report(root, {
        title: 'No room left', sub: s.score + ' points' + (s.record ? ', a new best' : ''),
        stats: [['Score', s.score], ['Best', best], ['Lines cleared', s.lines], ['Longest combo', s.best], ['Pieces placed', s.moves]],
        buttons: [{ label: 'Play again', primary: true, onClick: restart }]
      });
      requestAnimationFrame(() => { if (report && report.el) kit.root.style.bottom = report.el.offsetHeight + 'px'; });
    }, 900);
  }

  /* input */
  const c = cv.el;
  c.addEventListener('pointerdown', e => {
    if (s.over || drag || e.button > 0) return;
    const p = cv.point(e);
    if (p.y < G.trayY - G.cell * .3) return;
    const slot = Math.max(0, Math.min(2, Math.floor((p.x - G.x) / G.slotW)));
    if (s.tray[slot] == null) return;
    e.preventDefault(); c.setPointerCapture(e.pointerId);
    back = null; kb = null;
    drag = { slot, x: p.x, y: p.y, id: e.pointerId, touch: e.pointerType !== 'mouse', t: performance.now(), last: '' };
    ctx.sfx('tap'); kick();
  });
  c.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const p = cv.point(e); drag.x = p.x; drag.y = p.y;
    const t = target(), key = t ? t.r + ',' + t.c : '';
    if (key && key !== drag.last) ctx.sfx('tick');
    drag.last = key; kick();
  });
  const drop = (e, cancelled) => {
    if (!drag || e.pointerId !== drag.id) return;
    const t = !cancelled && target(), d = drag, from = heldPos(drag);
    drag = null;
    if (!t || !commit(t.slot, t.r, t.c)) back = { slot: d.slot, x: from.x, y: from.y, t: performance.now() };
    kick();
  };
  c.addEventListener('pointerup', e => drop(e, false));
  c.addEventListener('pointercancel', e => drop(e, true));
  const unkey = K.keys((k, down) => {
    if (!down || s.over || drag) return;
    if (k >= '1' && k <= '3' && s.tray[k - 1] != null) kb = { slot: k - 1, r: kb ? kb.r : 3, c: kb ? kb.c : 3 };
    else if (kb && k.startsWith('Arrow')) { kb.r += k === 'ArrowDown' ? 1 : k === 'ArrowUp' ? -1 : 0; kb.c += k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? -1 : 0; }
    else if (kb && (k === 'Enter' || k === ' ')) { if (commit(kb.slot, kb.r, kb.c)) kb = null; else ctx.sfx('bad'); }
    else if (k === 'Escape') kb = null;
    if (kb) { const p = PIECES[s.tray[kb.slot]]; if (p) { kb.r = Math.max(0, Math.min(N - p.h, kb.r)); kb.c = Math.max(0, Math.min(N - p.w, kb.c)); } }
    kick();
  });

  stats(); buttons();
  const how = A.ui.howTo(root, { key: 'block-fit', title: 'How to play', steps: ['Drag the pieces onto the board. All three before you get new ones.', 'Fill a whole row or column to clear it.', 'Clearing again within three pieces builds a combo that multiplies the points.'] });
  persist(); dealt = performance.now(); kick();
  return { destroy() { alive = false; cancelAnimationFrame(raf); clearTimeout(armed); clearTimeout(overTimer); unkey(); cv.destroy(); how.close(); root.remove(); } };
}

const SPEC = {
  id: 'block-fit', title: 'Block Fit', tagline: 'Fill rows and columns to clear them', cat: 'puzzle', kind: 'solo',
  how: 'Drag three pieces at a time onto an 8 by 8 board. Full rows and columns clear. Clear again within three pieces to build a combo.',
  colors: ['#3b6ea8', '#1f3c5e'], players: { min: 1, max: 1 }, modes: [],
  cover() {
    const rows = ['......', '..dd..', '.....a', 'bb...a', 'bbccca', 'eecfff'], C = { a: PAL[0], b: PAL[3], c: PAL[1], d: PAL[4], e: PAL[2], f: PAL[5] };
    let t = '';
    rows.forEach((row, r) => [...row].forEach((ch, c) => { t += `<rect x="${64 + c * 64}" y="${64 + r * 64}" width="58" height="58" rx="6" fill="${C[ch] || '#fff'}" stroke="${C[ch] ? 'none' : '#d9d4c8'}"/>`; }));
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}</svg>`;
  },
  options: [
    { id: 'guide', label: 'Show landing spot', hint: 'Preview where the piece lands and which lines clear', type: 'toggle', default: true },
    { id: 'lift', label: 'Lift piece above finger', hint: 'On touch screens, so your finger does not cover it', type: 'toggle', default: true }
  ],
  mount
};
SPEC.logic = { N, PIECES, fits, fitsAnywhere, fullLines, stamp, canPlaceAll, deal, newGame, place };
if (typeof document !== 'undefined') Arcade.css(CSS);
Arcade.register(SPEC);
})();
