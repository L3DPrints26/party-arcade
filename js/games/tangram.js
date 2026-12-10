(function () {
'use strict';
/* ---------------- geometry ---------------- */
// The seven classic pieces on one scale (the small triangle has legs of 2). Turns come in 45 degree steps.
const BASE = {
  L: [[0, 0], [4, 0], [0, 4]], M: [[0, 0], [4, 0], [2, 2]], S: [[0, 0], [2, 0], [0, 2]],
  Q: [[0, 0], [2, 0], [2, 2], [0, 2]], P: [[0, 0], [2, 0], [4, 2], [2, 2]]
};
const SET = ['L', 'L', 'M', 'S', 'S', 'Q', 'P'];           // piece id -> type
const COLORS = ['#3b6ea8', '#4d8a5c', '#e3b23c', '#c4503e', '#d67d2c', '#76589e', '#2f8c88'];
const CEN = {};
for (const t in BASE) { const v = BASE[t]; let a = 0, cx = 0, cy = 0; for (let i = 0; i < v.length; i++) { const p = v[i], q = v[(i + 1) % v.length], c = p[0] * q[1] - q[0] * p[1]; a += c; cx += (p[0] + q[0]) * c; cy += (p[1] + q[1]) * c; } CEN[t] = [cx / (3 * a), cy / (3 * a)]; }
const EPS = 1e-6;
function verts(p) {
  const a = p.r * Math.PI / 4, c = Math.cos(a), s = Math.sin(a), cen = CEN[p.t];
  return BASE[p.t].map(([x, y]) => { x -= cen[0]; y -= cen[1]; if (p.f) x = -x; return [x * c - y * s + p.x, x * s + y * c + p.y]; });
}
const area = v => { let a = 0; for (let i = 0; i < v.length; i++) { const p = v[i], q = v[(i + 1) % v.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };
// true when the two convex shapes share area (touching edges or corners is fine)
function overlap(A, B, tol) {
  tol = tol == null ? 1e-4 : tol;
  for (const V of [A, B]) for (let i = 0; i < V.length; i++) {
    const p = V[i], q = V[(i + 1) % V.length], nx = q[1] - p[1], ny = p[0] - q[0], l = Math.hypot(nx, ny) || 1;
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const v of A) { const d = (v[0] * nx + v[1] * ny) / l; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
    for (const v of B) { const d = (v[0] * nx + v[1] * ny) / l; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
    if (a1 <= b0 + tol || b1 <= a0 + tol) return false;
  }
  return true;
}
function inside(poly, x, y, tol) {
  tol = tol || 0; let sgn = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, c = ((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) / l;
    if (c < -tol) { if (sgn > 0) return false; sgn = -1; } else if (c > tol) { if (sgn < 0) return false; sgn = 1; }
  }
  // orientation check: a point inside has the same sign for every edge
  return true;
}
// every point of the piece (corners, edge middles, middle) lies in the silhouette
function within(sil, p, tol) {
  const v = verts(p), pts = [];
  v.forEach((q, i) => { const n = v[(i + 1) % v.length]; pts.push(q, [(q[0] + n[0]) / 2, (q[1] + n[1]) / 2]); });
  pts.push([p.x, p.y]);
  return pts.every(pt => sil.some(s => inside(verts(s), pt[0], pt[1], tol)));
}
const samePoly = (a, b, tol) => a.length === b.length && a.every(p => b.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < tol));
// solved: every piece is inside the silhouette and no two overlap. The areas add up to the silhouette, so that means it is filled.
function solved(sil, ps, tol) {
  tol = tol || .03;
  const vs = ps.map(verts);
  for (let i = 0; i < ps.length; i++) {
    if (!within(sil, ps[i], tol)) return false;
    for (let j = i + 1; j < ps.length; j++) if (overlap(vs[i], vs[j], tol)) return false;
  }
  return true;
}
/* ---------------- silhouettes ---------------- */
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// build a silhouette by laying pieces edge to edge. Returns placements or null.
function assemble(ids, rng) {
  const placed = [{ t: SET[ids[0]], x: 0, y: 0, r: (rng() * 8) | 0, f: 0 }];
  for (let k = 1; k < ids.length; k++) {
    const t = SET[ids[k]], cands = [], vq = placed.map(verts);
    placed.forEach((q, qi) => {
      const V = vq[qi];
      for (let e = 0; e < V.length; e++) {
        const a = V[e], b = V[(e + 1) % V.length], ex = b[0] - a[0], ey = b[1] - a[1];
        for (let r = 0; r < 8; r++) for (let f = 0; f < (t === 'P' ? 2 : 1); f++) {
          const w = verts({ t, x: 0, y: 0, r, f });
          for (let g = 0; g < w.length; g++) {
            const c = w[g], d = w[(g + 1) % w.length], fx = d[0] - c[0], fy = d[1] - c[1];
            if (Math.abs(ex * fy - ey * fx) > 1e-6 || ex * fx + ey * fy >= 0) continue;
            for (const [tx, ty] of [[b[0] - c[0], b[1] - c[1]], [a[0] - d[0], a[1] - d[1]]]) {
              const cand = { t, x: tx, y: ty, r, f }, cv = verts(cand);
              if (!vq.some(o => overlap(o, cv, 1e-5))) cands.push(cand);
            }
          }
        }
      }
    });
    if (!cands.length) return null;
    placed.push(cands[(rng() * cands.length) | 0]);
  }
  return placed;
}
// no gaps that are closed off from the outside
function hasHole(ps) {
  const vs = ps.map(verts); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  vs.forEach(v => v.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }));
  const st = .25, W = Math.ceil((x1 - x0) / st) + 4, H = Math.ceil((y1 - y0) / st) + 4, fill = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = x0 + (i - 1.5) * st, y = y0 + (j - 1.5) * st; if (vs.some(v => inside(v, x, y, 1e-6))) fill[j * W + i] = 1; }
  const seen = new Uint8Array(W * H), stack = [0]; seen[0] = 1;
  while (stack.length) { const k = stack.pop(), i = k % W, j = (k / W) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ni = i + a, nj = j + b; if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue; const n = nj * W + ni; if (!seen[n] && !fill[n]) { seen[n] = 1; stack.push(n); } } }
  for (let k = 0; k < W * H; k++) if (!fill[k] && !seen[k]) return true;
  return false;
}
// [pieces, guide lines shown]
const PLAN = [[3, true], [4, true], [5, true], [5, false], [6, false], [7, true], [7, false]];
const PER = 10, COUNT = PLAN.length * PER;
const PACKS = ['3 pieces', '4 pieces', '5 pieces', '5, no guides', '6, no guides', '7 pieces', '7, no guides'];
const LV = {};
// level -> { level, ids (piece ids used), sol (placements by ids order), guides }. Same every time.
function makeLevel(level) {
  if (LV[level]) return LV[level];
  const pack = Math.min(PLAN.length - 1, Math.floor((level - 1) / PER)), [k, guides] = PLAN[pack], rng = rngFrom(level * 9973 + 41);
  for (let attempt = 0; attempt < 400; attempt++) {
    const all = [0, 1, 2, 3, 4, 5, 6]; for (let i = 6; i > 0; i--) { const j = (rng() * (i + 1)) | 0; [all[i], all[j]] = [all[j], all[i]]; }
    const ids = all.slice(0, k).sort((a, b) => a - b), order = ids.slice().sort(() => rng() - .5);
    const ps = assemble(order, rng);
    if (!ps || hasHole(ps)) continue;
    // back to ids order, then move the whole picture so its top left sits at the origin
    const byId = {}; order.forEach((id, i) => { byId[id] = ps[i]; });
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    ps.forEach(p => verts(p).forEach(q => { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }));
    const sol = ids.map(id => Object.assign({ id }, byId[id], { x: byId[id].x - x0, y: byId[id].y - y0 }));
    const w = x1 - x0, h = y1 - y0;
    if (Math.max(w / h, h / w) > 2.6) continue;                      // keep it phone friendly
    return LV[level] = { level, ids, sol, guides, w, h };
  }
  throw new Error('no silhouette for level ' + level);
}
// a rough fingerprint so tests can tell silhouettes apart whatever the position
function signature(L) {
  const pts = []; L.sol.forEach(p => verts(p).forEach(q => pts.push(q)));
  const key = pts.map(q => Math.round(q[0] * 4) + ',' + Math.round(q[1] * 4)).sort().join(' ');
  return L.ids.join('') + '|' + key.length + '|' + Math.round(L.w * 10) + 'x' + Math.round(L.h * 10) + '|' + L.sol.map(p => Math.round(Math.hypot(p.x - L.w / 2, p.y - L.h / 2) * 10)).sort((a, b) => a - b).join('.');
}
// nearest corner to corner snap that keeps the piece inside the silhouette and off the others. Returns a moved copy or null.
function snap(sil, ps, i, reach) {
  const p = ps[i], mine = verts(p), others = ps.filter((_, j) => j !== i), targets = [];
  sil.forEach(s => verts(s).forEach(q => targets.push(q))); others.forEach(o => verts(o).forEach(q => targets.push(q)));
  const opts = [];
  for (const v of mine) for (const t of targets) { const dx = t[0] - v[0], dy = t[1] - v[1], d = Math.hypot(dx, dy); if (d <= reach) opts.push([d, dx, dy]); }
  opts.sort((a, b) => a[0] - b[0]);
  const seen = new Set();
  for (const [d, dx, dy] of opts) {
    const key = Math.round(dx * 50) + ',' + Math.round(dy * 50); if (seen.has(key)) continue; seen.add(key);
    const q = Object.assign({}, p, { x: p.x + dx, y: p.y + dy });
    if (within(sil, q, 1e-4) && !others.some(o => overlap(verts(o), verts(q), .3))) return q;
  }
  return null;
}
const starsFor = hints => hints === 0 ? 3 : hints <= 2 ? 2 : 1;

/* ---------------- UI ---------------- */
const CSS = `
.g-tangram{position:absolute;inset:0;background:#faf8f3;color:#1a1a1a;--bg:#faf8f3;--surface:#fff;--surface-2:#fff;--surface-3:#e8e3d7;--line:#d9d4c8;--text:#1a1a1a;--muted:#6f6b63;--faint:#9a958b;--accent:#1a1a1a;--on-accent:#faf8f3;--display:Georgia,"Times New Roman",serif}
.g-tangram .pane{position:absolute;inset:0}
.g-tangram .btn{background:transparent;color:#1a1a1a;box-shadow:inset 0 0 0 1.5px #1a1a1a;border-radius:999px;min-height:42px}
.g-tangram .btn.primary{background:#1a1a1a;color:#faf8f3}
.g-tangram .ls-title,.g-tangram .ls-tab b,.g-tangram .rp-bar-t b,.g-tangram .rp-card h3,.g-tangram .howto-card h3{font-stretch:normal}
.g-tangram .ls-tab b{font-size:15px}
.g-tangram .lv{min-height:56px;border-radius:6px;background:#fff;box-shadow:inset 0 0 0 1px #d9d4c8}
.g-tangram .lv.done{background:#ebe6d9}
.g-tangram .lv.cur{box-shadow:inset 0 0 0 2px #1a1a1a}
.g-tangram .lv-c{font-size:20px}
.g-tangram .rp-bar{border-top:1.5px solid #1a1a1a;border-radius:0}
.g-tangram .howto-card{border:1.5px solid #1a1a1a;border-radius:10px}
.g-tangram .kit-btn{min-width:56px;padding:0 10px}
.g-tangram .kit-stage{padding:4px}
.g-tangram canvas{cursor:grab}
`;
const ease = t => 1 - Math.pow(1 - t, 3);

function mount(el, ctx) {
  const A = window.Arcade, K = A.kit, col = K.colors;
  const mk = cls => { const e = document.createElement('div'); e.className = cls; el.append(e); return e; };
  const root = mk('g-tangram'), mapPane = document.createElement('div'), playPane = document.createElement('div');
  mapPane.className = playPane.className = 'pane'; root.append(mapPane, playPane); playPane.hidden = true;
  const kit = K.frame(playPane), O = ctx.opts || {};
  let level = 0, L = null, ps = [], hist = [], hints = 0, undos = 0, sel = -1, drag = null, ghost = null, anim = {}, raf = 0, alive = true, done = false, report = null, timer = 0, began = 0, help = null, lay = null;
  const ls = A.ui.levelSelect(mapPane, { count: COUNT, pack: PER, packs: PACKS, save: ctx.save, title: 'Tangram', onPick: l => start(l) });

  function persist() { if (level && !done) ctx.save.set('play', { level, ps: ps.map(p => ({ id: p.id, x: p.x, y: p.y, r: p.r, f: p.f })), hints }); }
  const silOf = () => L.sol;
  function ui() {
    kit.stats([['Level', level], ['Pieces', L.ids.length]].concat(O.hints === false ? [] : [['Hints', hints]]));
    kit.note(done ? '' : 'Drag pieces into the shape. Tap a piece to turn it.');
    if (done) return;
    const isP = sel >= 0 && ps[sel] && ps[sel].t === 'P';
    kit.buttons([{ label: 'Levels', onClick: leave }]
      .concat(O.undo === false ? [] : [{ label: 'Undo', disabled: !hist.length, onClick: undo }])
      .concat(O.hints === false ? [] : [{ label: 'Hint', onClick: hint1 }])
      .concat([{ label: 'Flip', disabled: !isP, onClick: flip }, { label: 'Restart', onClick: () => start(level, true) }]));
  }
  function closeReport() { clearTimeout(timer); if (report) { report.close(); report = null; } kit.root.style.bottom = ''; }
  function layout(w, h) {
    // pick a scale where the picture and the tray both fit; tray positions are in world units
    let s = Math.min(46, (w - 8) / (L.w + 1.2)), tray = null, sx = 0, sy = 0;
    for (; s >= 8; s -= .5) {
      const W = w / s - .8, items = ps.map(p => { const v = verts(Object.assign({}, p, { x: 0, y: 0 })), xs = v.map(q => q[0]), ys = v.map(q => q[1]); return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), ox: -Math.min(...xs), oy: -Math.min(...ys) }; });
      let x = .4, y = 0, rowH = 0; const pos = [];
      items.forEach(it => { if (x + it.w > W + .4 && x > .4) { x = .4; y += rowH + .5; rowH = 0; } pos.push([x + it.ox, y + it.oy]); x += it.w + .5; rowH = Math.max(rowH, it.h); });
      const th = y + rowH;
      if (L.h + th + 1.6 <= h / s) { tray = { pos, th }; break; }
    }
    if (!tray) { s = 8; tray = { pos: ps.map((_, i) => [1 + i, L.h + 3]), th: 3 }; }
    const total = L.h + 1.2 + tray.th, top = (h / s - total) / 2;
    sx = (w / s - L.w) / 2; sy = Math.max(.4, top);
    return { s, sx, sy, trayY: sy + L.h + 1.2, tray };
  }
  function homePositions() { ps.forEach((p, i) => { p.x = lay.tray.pos[i][0] - lay.sx; p.y = lay.trayY + lay.tray.pos[i][1] - lay.sy; }); }
  function start(l, fresh) {
    closeReport();
    level = l; done = false; sel = -1; drag = null; ghost = null; anim = {}; lay = null;
    L = makeLevel(l);
    const rng = rngFrom(l * 31 + 7), saved = ctx.save.get('play', null);
    ps = L.ids.map(id => ({ id, t: SET[id], x: 0, y: 0, r: (rng() * 8) | 0, f: SET[id] === 'P' && rng() < .5 ? 1 : 0, home: true }));
    hist = []; hints = 0; undos = 0;
    if (!fresh && saved && saved.level === l && saved.ps.length === ps.length) { saved.ps.forEach((q, i) => Object.assign(ps[i], q, { t: SET[q.id], home: false })); hints = saved.hints | 0; }
    began = Date.now(); mapPane.hidden = true; playPane.hidden = false;
    ui(); how(); redo(); kick();
  }
  function redo() { lay = null; kick(); }
  function leave() { closeReport(); persist(); level = 0; playPane.hidden = true; mapPane.hidden = false; ls.refresh(); }
  function how() { if (!help) help = A.ui.howTo(playPane, { key: 'tangram', title: 'How to play', steps: ['Drag each piece into the grey shape. Tap a piece to turn it 45 degrees.', 'Pieces snap to corners when you let go close to one. The parallelogram can be flipped.', 'Fill the shape with no overlap and no piece outside. Hint places one piece for you.'] }); }
  function push(i) { hist.push({ i, p: { x: ps[i].x, y: ps[i].y, r: ps[i].r, f: ps[i].f } }); }
  function undo() { if (done || !hist.length) return; const h = hist.pop(); Object.assign(ps[h.i], h.p); anim[h.i] = performance.now(); undos++; ctx.sfx('tap'); ui(); persist(); kick(); }
  function flip() { if (sel < 0) return; push(sel); ps[sel].f ^= 1; ctx.sfx('tap'); after(); }
  function hint1() {
    if (done || !lay) return;
    const sil = silOf(), free = sil.filter(s => !ps.some(p => p.t === s.t && samePoly(verts(p), verts(s), .05)));
    if (!free.length) return;
    // prefer a slot whose piece is not yet inside anywhere else
    const slot = free[0], cands = ps.filter(p => p.t === slot.t && !sil.some(s => s.t === p.t && samePoly(verts(p), verts(s), .05)));
    if (!cands.length) return;
    const p = cands[0], i = ps.indexOf(p);
    push(i); Object.assign(p, { x: slot.x, y: slot.y, r: slot.r, f: slot.f, home: false }); anim[i] = performance.now(); ghost = { poly: verts(slot), t: performance.now() };
    hints++; sel = -1; ctx.sfx('good'); after();
  }
  function after() { ui(); persist(); if (!done && solved(silOf(), ps)) finish(); kick(); }
  function finish() {
    done = true; ctx.save.set('play', null); sel = -1; kit.buttons([]); kit.note('');
    const stars = starsFor(hints); ls.complete(level, stars);
    const secs = Math.round((Date.now() - began) / 1000), Lv = level;
    timer = setTimeout(() => {
      if (!alive || level !== Lv) return;
      ctx.sfx('win');
      report = A.ui.report(playPane, {
        title: 'Level ' + Lv + ' assembled', sub: hints ? hints + ' hint' + (hints > 1 ? 's' : '') : 'No hints',
        stats: [['Time', Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0')], ['Hints', hints], ['Undos', undos]],
        buttons: (Lv < COUNT ? [{ label: 'Next level', primary: true, onClick: () => start(Lv + 1, true) }] : []).concat([{ label: 'Levels', onClick: leave }])
      });
      requestAnimationFrame(() => { if (report && report.el) kit.root.style.bottom = report.el.offsetHeight + 'px'; });
    }, 450);
  }

  function draw(g, w, h) {
    if (!L) return;
    if (!lay || lay.w !== w || lay.h !== h) { const first = !lay; lay = Object.assign(layout(w, h), { w, h }); if (ps.some(p => p.home)) { homePositions(); ps.forEach(p => { p.home = false; }); } }
    const { s, sx, sy } = lay, now = performance.now(), X = x => x * s, sil = silOf();
    g.clearRect(0, 0, w, h); g.save(); g.translate(sx * s, sy * s);
    const path = v => { g.beginPath(); v.forEach((q, i) => i ? g.lineTo(X(q[0]), X(q[1])) : g.moveTo(X(q[0]), X(q[1]))); g.closePath(); };
    // the grey shape with a single ink outline around the whole thing
    g.lineJoin = 'round';
    g.strokeStyle = col.ink; g.lineWidth = 5; sil.forEach(p => { path(verts(p)); g.stroke(); });
    g.fillStyle = g.strokeStyle = '#d9d4c8'; g.lineWidth = 4; sil.forEach(p => { path(verts(p)); g.fill(); g.stroke(); });
    if (O.guides === 'always' || (O.guides !== 'never' && L.guides)) { g.strokeStyle = '#a9a291'; g.lineWidth = 1.5; g.setLineDash([5, 4]); sil.forEach(p => { path(verts(p)); g.stroke(); }); g.setLineDash([]); }
    if (ghost && now - ghost.t < 1400) { path(ghost.poly); g.strokeStyle = col.red; g.lineWidth = 3.5; g.stroke(); }
    // pieces, the one being held on top
    const order = ps.map((_, i) => i).sort((a, b) => (a === (drag && drag.i) ? 1 : 0) - (b === (drag && drag.i) ? 1 : 0));
    for (const i of order) {
      const p = ps[i], held = drag && drag.i === i;
      let v = verts(p);
      const t = anim[i] ? Math.min(1, (now - anim[i]) / 140) : 1;
      if (t < 1) { /* short pop: scale about the centroid */ const k = 1 + .08 * Math.sin(t * Math.PI); v = v.map(q => [p.x + (q[0] - p.x) * k, p.y + (q[1] - p.y) * k]); }
      path(v); g.fillStyle = COLORS[p.id]; g.fill();
      g.strokeStyle = col.ink; g.lineWidth = held || sel === i ? 3.5 : 2; g.stroke();
    }
    g.restore();
  }
  const cv = K.canvas(kit.stage, draw);
  function frame() {
    raf = 0; const now = performance.now();
    for (const k in anim) if (now - anim[k] > 150) delete anim[k];
    if (ghost && now - ghost.t > 1400) ghost = null;
    cv.redraw();
    if (Object.keys(anim).length || ghost || drag) kick();
  }
  function kick() { if (!raf && alive) raf = requestAnimationFrame(frame); }
  const world = e => { const p = cv.point(e); return { x: p.x / lay.s - lay.sx, y: p.y / lay.s - lay.sy }; };
  cv.el.addEventListener('pointerdown', e => {
    e.preventDefault(); if (!lay || done) return;
    const q = world(e); let hit = -1;
    for (let i = ps.length - 1; i >= 0 && hit < 0; i--) if (inside(verts(ps[i]), q.x, q.y, .12)) hit = i;
    if (hit < 0) { sel = -1; ui(); kick(); return; }
    const p = ps.splice(hit, 1)[0]; ps.push(p);            // raise it
    hist.forEach(h => { if (h.i === hit) h.i = ps.length - 1; else if (h.i > hit) h.i--; });
    const i = ps.length - 1;
    drag = { i, dx: p.x - q.x, dy: p.y - q.y, sx: q.x, sy: q.y, moved: false, from: { x: p.x, y: p.y, r: p.r, f: p.f } };
    sel = i; ctx.sfx('tap'); cv.el.setPointerCapture && cv.el.setPointerCapture(e.pointerId); ui(); kick();
  });
  cv.el.addEventListener('pointermove', e => {
    if (!drag) return; const q = world(e), p = ps[drag.i];
    if (!drag.moved && Math.hypot(q.x - drag.sx, q.y - drag.sy) * lay.s < 7) return;
    drag.moved = true; p.x = q.x + drag.dx; p.y = q.y + drag.dy; kick();
  });
  function release() {
    if (!drag) return; const d = drag, p = ps[d.i]; drag = null;
    if (!d.moved) { hist.push({ i: d.i, p: d.from }); p.r = (p.r + 1) & 7; anim[d.i] = performance.now(); ctx.sfx('tap'); after(); return; }
    hist.push({ i: d.i, p: d.from });
    const sn = snap(silOf(), ps, d.i, O.snap === 'strong' ? .9 : .5);
    if (sn) { Object.assign(p, sn); ctx.sfx('place'); } else ctx.sfx('tick');
    anim[d.i] = performance.now(); after();
  }
  cv.el.addEventListener('pointerup', e => { e.preventDefault(); release(); });
  cv.el.addEventListener('pointercancel', release);
  const unkey = K.keys((k, dn) => {
    if (!dn || !level || done) return;
    if ((k === 'r' || k === ' ') && sel >= 0) { push(sel); ps[sel].r = (ps[sel].r + 1) & 7; anim[sel] = performance.now(); after(); }
    else if (k === 'f') flip(); else if ((k === 'u' || k === 'z') && O.undo !== false) undo(); else if (k === 'h' && O.hints !== false) hint1();
  });
  return { destroy() { alive = false; cancelAnimationFrame(raf); clearTimeout(timer); unkey(); cv.destroy(); help && help.close(); ls.destroy(); root.remove(); } };
}

const SPEC = {
  id: 'tangram', title: 'Tangram', tagline: 'Fill the shape with seven pieces', cat: 'puzzle', kind: 'solo', look: 'paper',
  how: 'Drag the flat pieces into the grey silhouette until it is filled with nothing overlapping. Tap a piece to turn it. 70 silhouettes, from three pieces up to the full set of seven, each built from the pieces so it can always be filled.',
  colors: ['#d67d2c', '#6b3a0e'], players: { min: 1, max: 1 }, modes: [],
  options: [
    { id: 'guides', label: 'Guide lines', hint: 'Dashed lines inside the shape that show where each piece goes. Per level follows the level', type: 'select', choices: [{ v: 'level', label: 'Per level' }, { v: 'always', label: 'Always' }, { v: 'never', label: 'Never' }], default: 'level' },
    { id: 'snap', label: 'Snap to corners', hint: 'How far a piece jumps to a nearby corner when you let go', type: 'select', choices: [{ v: 'normal', label: 'Normal' }, { v: 'strong', label: 'Strong' }], default: 'normal' },
    { id: 'hints', label: 'Hint button', hint: 'Places one piece for you. Using it costs stars', type: 'toggle', default: true },
    { id: 'undo', label: 'Undo button', hint: 'Take back a move', type: 'toggle', default: true }
  ],
  cover() {
    // level 66: the seven pieces filling an arrow
    const D = [[[4, 2.828], [4, 6.828], [0, 2.828]], [[5.414, 8.243], [5.414, 4.243], [9.414, 8.243]], [[0, 2.828], [2.828, 0], [2.828, 2.828]], [[8, 9.657], [6.586, 8.243], [9.414, 8.243]],
      [[1.414, 1.414], [0, 0], [2.828, 0]], [[8.243, 4.243], [6.828, 5.657], [5.414, 4.243], [6.828, 2.828]], [[5.414, 8.243], [4, 6.828], [4, 4], [5.414, 5.414]]];
    const out = D.map((v, i) => `<polygon points="${v.map(q => Math.round(q[0] * 40 + 66) + ',' + Math.round(q[1] * 40 + 62)).join(' ')}" fill="${COLORS[i]}" stroke="#1a1a1a" stroke-width="7" stroke-linejoin="round"/>`);
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${out.join('')}</svg>`;
  },
  mount
};
SPEC.logic = { BASE, SET, PLAN, PER, COUNT, verts, area, overlap, inside, within, solved, assemble, hasHole, makeLevel, signature, snap, starsFor, rngFrom, samePoly };
if (typeof document !== 'undefined') Arcade.css(CSS);
Arcade.register(SPEC);
})();
