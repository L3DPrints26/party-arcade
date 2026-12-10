/* Pyramid: remove pairs of cards that add up to 13, kings go alone. Clear all 28 cards of the pyramid. */
(function () {
'use strict';
/*CARDS*/
// Shared card kit for the card games (paper look). tools/o-build.js copies it into each game between the CARDS markers.
// Card id 0..51: suit = id / 13 (0 spades, 1 hearts, 2 diamonds, 3 clubs), rank = id % 13 (0 = ace).
const suit = c => (c / 13) | 0, rank = c => c % 13, isRed = c => suit(c) === 1 || suit(c) === 2;
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], SUITN = ['Spades', 'Hearts', 'Diamonds', 'Clubs'];
const cardName = c => RANKS[rank(c)] + ' of ' + SUITN[suit(c)];
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = (t + Math.imul(t ^ t >>> 7, 61 | t)) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function shuffle(d, r) { for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), x = d[i]; d[i] = d[j]; d[j] = x; } return d; }
const mk = (tag, cls, txt, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; };
const mmss = ms => { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

/* ---------- card art: flat color, ink lines ---------- */
const SUITP = [
  'M50 8C38 28 10 40 10 62c0 13 10 21 21 21 7 0 13-3 16-8-1 8-4 13-9 17h24c-5-4-8-9-9-17 3 5 9 8 16 8 11 0 21-8 21-21C90 40 62 28 50 8z',
  'M50 90C38 74 8 58 8 34 8 20 18 11 30 11c9 0 17 6 20 14 3-8 11-14 20-14 12 0 22 9 22 23 0 24-30 40-42 56z',
  'M50 5C60 22 72 37 86 50 72 63 60 78 50 95 40 78 28 63 14 50 28 37 40 22 50 5z',
  'M50 8c-11 0-19 9-19 19 0 5 2 9 4 12-3-2-6-3-10-3-11 0-19 8-19 19s8 19 19 19c9 0 16-5 19-12 0 13-3 22-9 30h30c-6-8-9-17-9-30 3 7 10 12 19 12 11 0 19-8 19-19s-8-19-19-19c-4 0-7 1-10 3 2-3 4-7 4-12 0-10-8-19-19-19z'
];
const INK = '#17191f', RED = '#c4503e', SUITCOL = [INK, RED, RED, INK];
const pip = (s, x, y, size, flip) => '<path d="' + SUITP[s] + '" fill="' + SUITCOL[s] + '" transform="translate(' + x + ' ' + y + ') ' + (flip ? 'rotate(180) ' : '') + 'scale(' + size / 100 + ') translate(-50 -50)"/>';
const PL = 30, PM = 50, PR = 70;
const LAYOUT = [null,
  [[PM, 52], [PM, 122]], [[PM, 52], [PM, 87], [PM, 122]], [[PL, 52], [PR, 52], [PL, 122], [PR, 122]], [[PL, 52], [PR, 52], [PM, 87], [PL, 122], [PR, 122]],
  [[PL, 52], [PR, 52], [PL, 87], [PR, 87], [PL, 122], [PR, 122]], [[PL, 52], [PR, 52], [PM, 69], [PL, 87], [PR, 87], [PL, 122], [PR, 122]],
  [[PL, 52], [PR, 52], [PM, 69], [PL, 87], [PR, 87], [PM, 105], [PL, 122], [PR, 122]],
  [[PL, 51], [PR, 51], [PL, 75], [PR, 75], [PM, 87], [PL, 99], [PR, 99], [PL, 123], [PR, 123]],
  [[PL, 51], [PR, 51], [PM, 63], [PL, 75], [PR, 75], [PL, 99], [PR, 99], [PM, 111], [PL, 123], [PR, 123]]];
function court(s, r) {
  const col = SUITCOL[s], tint = s === 1 || s === 2 ? '#f6e4df' : '#e6e8ec';
  let o = '<rect x="21" y="34" width="58" height="80" rx="3" fill="' + tint + '" stroke="' + col + '" stroke-width="1.6"/><path d="M21 74h58" stroke="' + col + '" stroke-width=".8" opacity=".35"/>';
  if (r === 12) o += '<path d="M33 56l3-14 7 8 7-12 7 12 7-8 3 14z" fill="' + col + '"/>';
  else if (r === 11) o += '<path d="M33 54q17-22 34 0z" fill="none" stroke="' + col + '" stroke-width="2.4" stroke-linejoin="round"/><circle cx="50" cy="40" r="3.2" fill="' + col + '"/><circle cx="36" cy="49" r="2.4" fill="' + col + '"/><circle cx="64" cy="49" r="2.4" fill="' + col + '"/>';
  else o += '<path d="M50 38l8 9-8 9-8-9z" fill="' + col + '"/>';
  return o + '<text x="50" y="97" text-anchor="middle" font-family="Georgia,\'Times New Roman\',serif" font-weight="700" font-size="42" fill="' + col + '">' + RANKS[r] + '</text>' + pip(s, 30, 106, 11) + pip(s, 70, 106, 11);
}
const faceCache = [];
function faceSVG(c) {
  if (faceCache[c]) return faceCache[c];
  const s = suit(c), r = rank(c), ten = r === 9, col = SUITCOL[s];
  let o = '<svg viewBox="0 0 100 140" role="img" aria-label="' + cardName(c) + '"><text x="' + (ten ? 5 : 8) + '" y="33" font-family="Georgia,\'Times New Roman\',serif" font-weight="700" font-size="36" fill="' + col + '"' + (ten ? ' textLength="42" lengthAdjust="spacingAndGlyphs"' : '') + '>' + RANKS[r] + '</text>' + pip(s, 79, 22, 26);
  if (r === 0) o += pip(s, 50, 88, 56);
  else if (r < 10) o += LAYOUT[r].map(p => pip(s, p[0], p[1], r > 7 ? 21 : 24, p[1] > 90)).join('');
  else o += court(s, r);
  return (faceCache[c] = o + '</svg>');
}
const BACKSVG = (() => {
  let o = '<svg viewBox="0 0 100 140" preserveAspectRatio="none"><rect width="100" height="140" fill="#fbf8f0"/><rect x="6" y="6" width="88" height="128" rx="3" fill="#3b6ea8"/><clipPath id="bkc"><rect x="6" y="6" width="88" height="128"/></clipPath><g clip-path="url(#bkc)" stroke="#9db9d9" stroke-width="1.2">';
  for (let k = -140; k <= 100; k += 14) o += '<path d="M' + k + ' 6l140 140M' + (k + 140) + ' 6l-140 140"/>';
  return o + '</g><rect x="12" y="12" width="76" height="116" rx="2" fill="none" stroke="#fbf8f0" stroke-width="1.6"/></svg>';
})();

/* ---------- card table: absolutely placed cards, drag and tap ---------- */
const CARDCSS = c => `
${c}{position:absolute;inset:0;display:flex;flex-direction:column;background:#faf8f3;color:#1a1a1a;font:15px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;user-select:none;-webkit-user-select:none;touch-action:manipulation;overflow:hidden}
${c} *{box-sizing:border-box}
${c} .hud{flex:none;display:flex;justify-content:space-between;gap:8px;padding:8px 14px 6px;font:600 13px system-ui,sans-serif;color:#6f6b63;font-variant-numeric:tabular-nums;border-bottom:1px solid #d9d4c8}
${c} .hud b{color:#1a1a1a;font-weight:700}
${c} .tbl{position:relative;flex:1;min-height:0;touch-action:none;overflow:hidden}
${c} .slot{position:absolute;left:0;top:0;border:1.5px dashed #bdb6a5;border-radius:6px;display:grid;place-items:center;color:#bdb6a5;font:700 18px Georgia,serif;transition:transform .2s}
${c} .slot svg{width:46%;opacity:.55}
${c} .slot.hint{border:2px solid #e3b23c;background:#f7ecc8}
${c} .card{position:absolute;left:0;top:0;visibility:hidden;transition:transform .24s cubic-bezier(.2,.7,.3,1);will-change:transform;cursor:pointer}
${c} .card.on{visibility:visible}
${c} .card.drag{transition:none}
${c} .card .in{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .22s ease}
${c} .card.dn .in{transform:rotateY(180deg)}
${c} .card .fc,${c} .card .bk{position:absolute;inset:0;border-radius:6px;border:1.5px solid #1a1a1a;background:#fff;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden}
${c} .card .bk{transform:rotateY(180deg);background:#fbf8f0}
${c} .card svg{display:block;width:100%;height:100%}
${c} .card.hint .fc,${c} .card.hint .bk{outline:3px solid #e3b23c;outline-offset:1px}
${c} .card.sel .fc{outline:3px solid #3b6ea8;outline-offset:1px}
${c} .card.dim .fc{filter:saturate(.3) brightness(.9)}
${c} .card.shake{animation:cdsh .22s ease}
@keyframes cdsh{25%{translate:-4px 0}75%{translate:4px 0}}
${c} .bar{flex:none;display:flex;gap:8px;padding:8px 10px calc(10px + env(safe-area-inset-bottom));justify-content:center;border-top:1px solid #d9d4c8}
${c} .bar button{flex:1;max-width:124px;min-height:44px;padding:0 4px;border:1.5px solid #1a1a1a;border-radius:999px;background:transparent;color:#1a1a1a;font:600 13px system-ui,sans-serif;cursor:pointer}
${c} .bar button:active{transform:translateY(1px)}
${c} .bar button.go{background:#1a1a1a;color:#faf8f3}
${c} .bar button:disabled{opacity:.3;cursor:default}
`;

function CardTable(tbl, n, faceOf) {
  const els = [], pos = [], T = { els, pos, cw: 50, ch: 70, origin: null, k: 0, locked: false };
  for (let id = 0; id < n; id++) {
    const e = mk('div', 'card dn', null, tbl), inn = mk('div', 'in', null, e);
    const f = faceOf(id);
    if (f != null) mk('div', 'fc', null, inn).innerHTML = faceSVG(f); else mk('div', 'fc', null, inn);
    mk('div', 'bk', null, inn).innerHTML = BACKSVG;
    e.dataset.c = id; els.push(e); pos.push({ x: 0, y: 0 });
  }
  T.place = (id, x, y, z, down, from) => {
    const e = els[id];
    e.style.width = T.cw + 'px'; e.style.height = T.ch + 'px'; e.style.zIndex = z;
    if (!e._on) {
      e._on = 1; e.classList.add('on');
      const f = from || T.origin;
      e.style.transition = 'none';
      if (f) { e.style.transform = 'translate(' + f.x + 'px,' + f.y + 'px)'; e.style.transitionDelay = ''; }
      else e.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      e.classList.toggle('dn', !!down);
      void e.offsetWidth;
      e.style.transition = '';
      if (f && !from) e.style.transitionDelay = (T.k++ * 12) + 'ms';
    } else e.classList.toggle('dn', !!down);
    e.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    pos[id].x = x; pos[id].y = y;
  };
  T.hide = id => { const e = els[id]; e._on = 0; e.classList.remove('on'); };
  T.reset = () => { T.k = 0; els.forEach(e => { e.getAnimations && e.getAnimations().forEach(a => a.cancel()); e._on = 0; e.classList.remove('on', 'sel', 'hint', 'drag', 'dim'); e.style.transitionDelay = ''; }); };
  T.slots = {};
  T.slot = (key, art, label) => {
    const e = mk('div', 'slot', null, tbl); if (art) e.innerHTML = art; else if (label) e.textContent = label;
    e._key = key; T.slots[key] = e; return e;
  };
  T.slotAt = (key, x, y, w, h) => { const s = T.slots[key]; s.style.width = w + 'px'; s.style.height = h + 'px'; s.style.transform = 'translate(' + x + 'px,' + y + 'px)'; };
  T.shake = id => { const e = els[id]; e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake'); };
  T.flash = (list, ms, later) => {
    list.forEach((r, k) => { const e = r.slot != null ? T.slots[r.slot] : els[r.id]; e.classList.add('hint'); e.dataset.h = k; });
    later(() => list.forEach(r => (r.slot != null ? T.slots[r.slot] : els[r.id]).classList.remove('hint')), ms || 1500);
  };
  // pointer handling: h.grab(id) -> [ids] | null, h.tap(id), h.drop(ids, x, y) -> bool, h.slotTap(key)
  T.bind = (h, relayout, sfx) => {
    let drag = null;
    tbl.addEventListener('pointerdown', e => {
      if (T.locked || drag) return;
      const ce = e.target.closest('.card');
      if (!ce) { const sl = e.target.closest('.slot'); if (sl && sl._key != null && h.slotTap) h.slotTap(sl._key); return; }
      const id = +ce.dataset.c, st = h.grab(id);
      if (!st || !st.length) return;
      e.preventDefault();
      drag = { id, st, x: e.clientX, y: e.clientY, moved: false, pid: e.pointerId, base: st.map(k => ({ x: pos[k].x, y: pos[k].y })) };
      try { tbl.setPointerCapture(e.pointerId); } catch (x) {}
    });
    tbl.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.pid) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 7) return;
      if (!drag.moved && h.canDrag && !h.canDrag(drag.id)) return;
      drag.moved = true; drag.dx = dx; drag.dy = dy;
      drag.st.forEach((k, i) => { const el = els[k]; el.classList.add('drag'); el.style.zIndex = 400 + i; el.style.transform = 'translate(' + (drag.base[i].x + dx) + 'px,' + (drag.base[i].y + dy) + 'px)'; });
    });
    const up = e => {
      if (!drag || e.pointerId !== drag.pid) return;
      const d = drag; drag = null;
      d.st.forEach(k => els[k].classList.remove('drag'));
      if (e.type === 'pointercancel') { relayout(); return; }
      if (!d.moved) { h.tap(d.id); return; }
      if (!h.drop(d.st, d.base[0].x + d.dx, d.base[0].y + d.dy)) { relayout(); sfx('bad'); }
    };
    tbl.addEventListener('pointerup', up); tbl.addEventListener('pointercancel', up);
  };
  // the target (with .x .y .w .h) a card dropped at x,y overlaps most
  T.overlap = (x, y, targets) => {
    let best = null, area = 0;
    targets.forEach(t => { const a = Math.max(0, Math.min(x + T.cw, t.x + t.w) - Math.max(x, t.x)) * Math.max(0, Math.min(y + T.ch, t.y + t.h) - Math.max(y, t.y)); if (a > area) { area = a; best = t; } });
    return best;
  };
  T.cascade = (ids, W, H) => {
    ids.forEach((id, k) => {
      const e = els[id], p = pos[id], dx = (k % 7 - 3) * 36;
      if (e.animate) e.animate([{ transform: 'translate(' + p.x + 'px,' + p.y + 'px)', opacity: 1 }, { transform: 'translate(' + (p.x + dx) + 'px,' + (H - T.ch) + 'px) rotate(' + dx / 5 + 'deg)', offset: .6, opacity: 1 }, { transform: 'translate(' + (p.x + dx * 1.6) + 'px,' + (H + T.ch) + 'px) rotate(' + dx / 3 + 'deg)', opacity: 1 }], { duration: 1000, delay: k * 26, easing: 'ease-in', fill: 'forwards' });
    });
  };
  return T;
}

/* ---------- solo game frame: hud, buttons, undo, stats, report, hints ---------- */
// c: { cls, id, title, n, faceOf(id), variant(opts), deal(seed, opts), layout(sh), hud(g), progress(g), won(g), stuck(g), hint(g), handlers(sh), buttons(sh), how, report(g, sh) }
function Solo(host, ctx, c) {
  const root = mk('div', c.cls, null, host), hud = mk('div', 'hud', null, root);
  const hs = [mk('span', null, '', hud), mk('span', null, '', hud), mk('span', null, '', hud)];
  const tbl = mk('div', 'tbl', null, root), bar = mk('div', 'bar', null, root);
  const T = CardTable(tbl, c.n, c.faceOf);
  const sh = { ctx, root, tbl, T, g: null, hist: [], dead: false, rep: null, W: 0, H: 0, auto: 0 };
  const timers = [];
  const later = (fn, ms) => { const t = setTimeout(() => { if (!sh.dead) fn(); }, ms); timers.push(t); return t; };
  sh.later = later;
  const opts = ctx.opts || {}, variant = c.variant ? c.variant(opts) : 'x';
  sh.variant = variant;
  sh.stats = () => Object.assign({ played: 0, won: 0, best: 0 }, (ctx.save.get('stats', {}) || {})[variant]);
  sh.setStats = s => { const a = ctx.save.get('stats', {}) || {}; a[variant] = s; ctx.save.set('stats', a); };
  const META = ['ms', 'undos', 'moves', 'line', 'seed', 'counted', 'won'];
  const snap = () => JSON.stringify(sh.g, (k, v) => META.includes(k) ? undefined : v);
  const persist = () => ctx.save.set('game', { v: variant, g: sh.g, hist: sh.hist.slice(-80) });
  sh.persist = persist;
  const btn = (label, fn, cls) => { const b = mk('button', cls || null, label, bar); b.type = 'button'; b.addEventListener('click', () => { ctx.sfx('tap'); fn(b); }); return b; };
  sh.btn = btn;
  sh.size = () => { sh.W = tbl.clientWidth || (ctx.size && ctx.size.w) || 360; sh.H = tbl.clientHeight || ((ctx.size && ctx.size.h) || 640) - 110; };
  sh.render = () => {
    sh.size(); c.layout(sh);
    const t = c.hud(sh.g, sh); hs.forEach((s, i) => { if (s.innerHTML !== t[i]) s.innerHTML = t[i] || ''; });
    bUndo.disabled = !sh.hist.length || sh.g.won || !!sh.auto;
    bHint.disabled = sh.g.won || !!sh.auto;
    if (c.after) c.after(sh);
  };
  sh.act = (fn, auto) => {
    const g = sh.g;
    if (g.won) return false;
    const s = snap(), r = fn(g);
    if (!r) return false;
    if (!auto) { g.moves++; if (!g.counted) { g.counted = true; const st = sh.stats(); st.played++; sh.setStats(st); } }
    sh.hist.push([s, auto ? 1 : 0]); if (sh.hist.length > 600) sh.hist.shift();
    g.line.push(c.progress(g)); g.won = c.won(g);
    ctx.sfx(typeof r === 'string' ? r : 'place');
    sh.render(); persist();
    if (g.won) win(); else if (!sh.auto && c.stuck && c.stuck(g)) later(() => { if (!sh.g.won && c.stuck(sh.g)) showReport(false, true); }, 500);
    return true;
  };
  sh.undo = () => {
    if (opts.undo === false) return;
    if (!sh.hist.length || sh.g.won || sh.auto) return;
    if (sh.rep) { sh.rep.close(); sh.rep = null; }
    let s;
    do { s = sh.hist.pop(); } while (s[1] && sh.hist.length);
    Object.assign(sh.g, JSON.parse(s[0]));
    sh.g.undos++; sh.g.line.push(c.progress(sh.g));
    ctx.sfx('flip'); sh.render(); persist();
  };
  function showReport(won, stuck) {
    if (sh.rep) sh.rep.close();
    if (stuck && c.onStuck) c.onStuck(sh.g, sh);
    const g = sh.g, st = sh.stats(), extra = c.report ? c.report(g, st) : [];
    const buttons = [];
    if (stuck && sh.hist.length && opts.undo !== false) buttons.push({ label: 'Undo', onClick: () => sh.undo() });
    buttons.push({ label: 'New deal', primary: true, onClick: () => sh.start(c.newSeed ? c.newSeed(sh) : 1 + Math.floor(Math.random() * 99999)) }, { label: 'Replay', onClick: () => sh.start(g.seed) });
    sh.rep = Arcade.ui.report(host, {
      title: won ? 'You win' : stuck ? 'No more moves' : 'Deal over', sub: c.title + ', deal ' + g.seed, xLabel: 'Moves', yLabel: c.progressLabel || 'Progress',
      series: [{ name: c.progressLabel || 'Progress', color: '#3b6ea8', data: g.line }],
      stats: [['Time', mmss(g.ms)], ['Moves', g.moves], ['Undos', g.undos]].concat(extra, [['Deals won', st.won + ' of ' + st.played]]),
      buttons
    });
  }
  sh.showReport = showReport;
  function win() {
    const g = sh.g, st = sh.stats();
    st.won++; if (c.score) { const sc = c.score(g); st.best = st.best ? (c.lowBest ? Math.min(st.best, sc) : Math.max(st.best, sc)) : sc; }
    else if (!st.best || g.ms < st.best) st.best = g.ms;
    sh.setStats(st); ctx.save.set('game', null); if (c.onWin) c.onWin(g, sh);
    const b = ctx.best && ctx.best.get ? ctx.best.get() : null;
    if (ctx.best && ctx.best.set && c.score) { const sc = c.score(g); if (b == null || (c.lowBest ? sc < b : sc > b)) ctx.best.set(sc); }
    ctx.sfx('win');
    later(() => { T.cascade(T.els.map((e, i) => i).filter(i => T.els[i]._on), sh.W, sh.H); }, 350);
    later(() => showReport(true), 2500);
  }
  sh.start = seed => {
    if (sh.rep) { sh.rep.close(); sh.rep = null; }
    sh.auto = 0; T.reset();
    const g = c.deal(seed, opts); g.seed = seed; g.moves = 0; g.undos = 0; g.ms = 0; g.won = false; g.counted = false;
    sh.g = g; g.line = [c.progress(g)]; sh.hist = [];
    sh.size(); if (c.origin) T.origin = c.origin(sh);
    sh.render(); T.origin = null; ctx.sfx('deal'); persist();
    if (c.onStart) c.onStart(sh);
    later(() => T.els.forEach(e => { e.style.transitionDelay = ''; }), c.n * 12 + 500);
  };
  const bUndo = btn('Undo', () => sh.undo());
  const bHint = btn('Hint', () => {
    const g = sh.g; if (g.won) return;
    const h = c.hint(g, sh);
    if (!h || !h.length) { ctx.sfx('bad'); return; }
    ctx.sfx('tap'); T.flash(h, 1500, later);
  });
  if (opts.hint === false) bHint.style.display = 'none';
  if (opts.undo === false) bUndo.style.display = 'none';
  if (opts.timer === false) hs[2].style.display = 'none';
  if (c.buttons) c.buttons(sh);
  btn('Restart', () => sh.start(sh.g.seed));
  btn('New deal', () => { if (sh.g.moves && !sh.g.won) showReport(false); else sh.start(c.newSeed ? c.newSeed(sh) : 1 + Math.floor(Math.random() * 99999)); });
  const H = c.handlers(sh);
  T.bind(H, () => sh.render(), ctx.sfx);
  const clock = setInterval(() => {
    const g = sh.g; if (!g) return;
    const now = Date.now(), dt = Math.min(2000, now - (sh.last || now)); sh.last = now;
    if (g.moves && !g.won && !document.hidden && !sh.rep) { g.ms += dt; const t = c.hud(g, sh); if (hs[2].innerHTML !== t[2]) hs[2].innerHTML = t[2]; }
  }, 500);
  const saved = ctx.save.get('game', null);
  if (saved && saved.g && saved.v === variant && !saved.g.won && (!c.valid || c.valid(saved.g))) { sh.g = saved.g; sh.hist = saved.hist || []; sh.render(); }
  else sh.start(c.firstSeed ? c.firstSeed(sh) : 1 + Math.floor(Math.random() * 99999));
  ctx.onResize(() => { if (!sh.dead) sh.render(); });
  requestAnimationFrame(() => { if (!sh.dead) sh.render(); });
  const how = Arcade.ui.howTo(host, { title: c.title, key: c.id, steps: c.how });
  sh.destroy = () => { sh.dead = true; if (sh.g && sh.g.moves && !sh.g.won) persist(); clearInterval(clock); timers.forEach(clearTimeout); how.close(); if (sh.rep) sh.rep.close(); root.remove(); };
  return sh;
}

// 512 square cover: a fan of cards on paper
function coverSVG(ids, bg) {
  const w = 170, n = ids.length;
  let o = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="' + (bg || '#faf8f3') + '"/>';
  ids.forEach((c, i) => {
    const a = (i - (n - 1) / 2) * 17, inner = faceSVG(c).replace(/^<svg[^>]*>|<\/svg>$/g, '');
    o += '<g transform="translate(256 470) rotate(' + a + ') translate(' + (-w / 2) + ' ' + (-w * 1.4 - 70) + ')"><rect width="' + w + '" height="' + w * 1.4 + '" rx="12" fill="#fff" stroke="#1a1a1a" stroke-width="4"/><g transform="scale(' + w / 100 + ')">' + inner + '</g></g>';
  });
  return o + '</svg>';
}
/*ENDCARDS*/

const val = c => rank(c) + 1;
const rowOf = i => { let r = 0; while ((r + 1) * (r + 2) / 2 <= i) r++; return r; };
const posOf = i => i - rowOf(i) * (rowOf(i) + 1) / 2;
const idxOf = (r, k) => r * (r + 1) / 2 + k;
function deal(seed, passes) {
  const d = shuffle(Array.from({ length: 52 }, (_, i) => i), rng(seed));
  return { py: d.slice(0, 28), stock: d.slice(28), waste: [], passes: [1, 2, 3].includes(+passes) ? +passes : 3, pass: 1, pyOut: 0, wOut: 0 };
}
// is the pyramid card at index i free (nothing on top of it)?
function free(g, i) {
  if (g.py[i] == null) return false;
  const r = rowOf(i);
  if (r === 6) return true;
  const k = posOf(i);
  return g.py[idxOf(r + 1, k)] == null && g.py[idxOf(r + 1, k + 1)] == null;
}
const cardAt = (g, ref) => ref.t === 'p' ? (free(g, ref.i) ? g.py[ref.i] : null) : (g.waste.length ? g.waste[g.waste.length - 1] : null);
function canPair(g, a, b) {
  const ca = cardAt(g, a), cb = b ? cardAt(g, b) : null;
  if (ca == null) return false;
  if (!b) return val(ca) === 13;
  if (cb == null || (a.t === b.t && a.i === b.i)) return false;
  return val(ca) + val(cb) === 13;
}
function take(g, ref) { if (ref.t === 'p') { g.py[ref.i] = null; g.pyOut++; } else { g.waste.pop(); g.wOut++; } }
function remove(g, a, b) {
  if (!canPair(g, a, b || null)) return false;
  take(g, a); if (b) take(g, b);
  return true;
}
const canDraw = g => g.stock.length > 0 || (g.waste.length > 0 && g.pass < g.passes);
function draw(g) {
  if (g.stock.length) g.waste.push(g.stock.pop());
  else if (g.waste.length && g.pass < g.passes) { g.stock = g.waste.reverse(); g.waste = []; g.pass++; }
  else return false;
  return true;
}
const open = g => { const o = []; for (let i = 0; i < 28; i++) if (free(g, i)) o.push({ t: 'p', i }); if (g.waste.length) o.push({ t: 'w' }); return o; };
function pairs(g) {
  const o = open(g), out = [];
  for (let a = 0; a < o.length; a++) {
    if (canPair(g, o[a])) out.push([o[a]]);
    for (let b = a + 1; b < o.length; b++) if (canPair(g, o[a], o[b])) out.push([o[a], o[b]]);
  }
  return out;
}
const cleared = g => g.py.every(c => c == null);
const score = g => g.pyOut * 10 + g.wOut * 5 + (cleared(g) ? 200 : 0);
const stuck = g => !cleared(g) && !pairs(g).length && !canDraw(g);
function hint(g) {
  const p = pairs(g);
  // prefer taking from the pyramid, and pairs that free the most
  p.sort((x, y) => y.filter(r => r.t === 'p').length - x.filter(r => r.t === 'p').length);
  if (p.length) return { pair: p[0] };
  return canDraw(g) ? { draw: true } : null;
}

Arcade.css(CARDCSS('.g-pyramid'));

function mount(host, ctx) {
  if (ctx.opts && ctx.opts.sound === false) ctx = Object.assign({}, ctx, { sfx() {} });
  const passes = [1, 2, 3].includes(+(ctx.opts || {}).passes) ? +ctx.opts.passes : 3;
  let sel = null;
  const sh = Solo(host, ctx, {
    cls: 'g-pyramid', id: 'pyramid', title: 'Pyramid', n: 52, faceOf: i => i, progressLabel: 'Pyramid cards removed',
    how: ['Remove two free cards that add up to 13. Ace is 1, jack 11, queen 12. A king is 13 and goes alone.', 'A pyramid card is free when no card overlaps it. You can also use the top card of the waste pile.', 'Tap the deck for a new card. Clear all 28 pyramid cards to win.'],
    variant: () => 'p' + passes,
    valid: g => g.passes === passes && Array.isArray(g.py),
    deal: seed => deal(seed, passes),
    progress: g => g.pyOut, won: cleared, stuck, score,
    hud: g => ['Deal ' + g.seed, 'Score ' + score(g) + (passes > 1 ? ' · pass ' + g.pass + '/' + g.passes : ''), mmss(g.ms)],
    report: (g, st) => [['Score', score(g)], ['Cards left', 28 - g.pyOut], ['Best score', st.best || '-']],
    origin: sh => ({ x: sh.W * .15, y: sh.H }),
    layout(sh) {
      const g = sh.g, T = sh.T, W = sh.W, H = sh.H, gap = 4;
      T.cw = Math.floor(Math.min((W - 10) / 7 - gap, H / 6.2, 76)); T.ch = Math.round(T.cw * 1.42);
      const sy = Math.round(T.ch * .56), top = 10;
      const pyH = 6 * sy + T.ch, by = Math.max(top + pyH + 16, H - T.ch - 12);
      sh.by = by;
      if (!T.slots.s) { T.slot('s', '<svg viewBox="0 0 24 24" fill="none" stroke="#bdb6a5" stroke-width="2.4" stroke-linecap="round"><path d="M20 12a8 8 0 11-2.6-5.9M20 4v4h-4"/></svg>'); T.slot('w'); }
      const sx = Math.round(W / 2 - T.cw - 8), wx = Math.round(W / 2 + 8);
      T.slotAt('s', sx, by, T.cw, T.ch); T.slotAt('w', wx, by, T.cw, T.ch);
      g.py.forEach((id, i) => {
        const r = rowOf(i), k = posOf(i), x = Math.round(W / 2 - (r + 1) * (T.cw + gap) / 2 + gap / 2 + k * (T.cw + gap));
        if (id != null) T.place(id, x, top + r * sy, 20 + r * 2 + (k & 1), false);
      });
      const gone = [];
      for (let id = 0; id < 52; id++) if (!g.py.includes(id) && !g.stock.includes(id) && !g.waste.includes(id)) gone.push(id);
      gone.forEach((id, n) => T.place(id, W / 2 - T.cw / 2, -T.ch - 30, 5 + n, false));
      g.stock.forEach((id, n) => T.place(id, sx, by, 10 + n, true));
      g.waste.forEach((id, n) => T.place(id, wx, by, 10 + n, false));
      T.els.forEach((e, id) => e.classList.remove('sel'));
      if (sel) { const id = refId(g, sel); if (id != null) T.els[id].classList.add('sel'); else sel = null; }
    },
    hint(g) {
      const h = hint(g);
      if (!h) return null;
      if (h.draw) return g.stock.length ? [{ id: g.stock[g.stock.length - 1] }] : [{ slot: 's' }];
      return h.pair.map(r => ({ id: cardAt(g, r) }));
    },
    handlers(sh) {
      const g = () => sh.g;
      const clear = () => { sel = null; };
      const doDraw = () => { if (!canDraw(g())) { ctx.sfx('bad'); return; } clear(); sh.act(G => draw(G) && 'deal'); };
      return {
        grab: id => [id],
        canDrag: () => false,
        slotTap: key => { if (key === 's') doDraw(); },
        tap: id => {
          const G = g();
          if (G.stock.includes(id)) return doDraw();
          let ref = null;
          const i = G.py.indexOf(id);
          if (i >= 0) ref = { t: 'p', i }; else if (G.waste[G.waste.length - 1] === id) ref = { t: 'w' };
          if (!ref || cardAt(G, ref) == null) { sh.T.shake(id); ctx.sfx('bad'); return; }
          if (canPair(G, ref)) { clear(); sh.act(X => remove(X, ref) && 'good'); return; }
          if (sel && sel.t === ref.t && sel.i === ref.i) { clear(); sh.render(); ctx.sfx('tap'); return; }
          if (sel && canPair(G, sel, ref)) { const a = sel; clear(); sh.act(X => remove(X, a, ref) && 'good'); return; }
          sel = ref; sh.render(); ctx.sfx('tap');
        },
        drop: () => false
      };
    }
  });
  function refId(g, r) { return cardAt(g, r); }
  return { destroy() { sh.destroy(); } };
}

function cover() { return coverSVG([12, 13 + 0, 13 * 2 + 12, 13 * 3 + 11], '#faf8f3'); }

Arcade.register({
  id: 'pyramid', title: 'Pyramid', tagline: 'Pair cards that add up to 13.',
  how: 'Remove two uncovered cards that add up to 13, ace counts 1, jack 11, queen 12. A king goes alone. Draw from the deck one card at a time, and clear the whole pyramid to win.',
  colors: ['#d67d2c', '#4a2a0d'], kind: 'solo', cat: 'cards', look: 'paper',
  options: [{ id: 'hint', label: 'Hint button', hint: 'Shows a pair you can remove.', type: 'toggle', default: true },
    { id: 'undo', label: 'Undo button', hint: 'Turn off for a stricter game.', type: 'toggle', default: true },
    { id: 'passes', label: 'Passes through the deck', hint: 'Fewer passes is harder.', type: 'select', choices: [{ v: 1, label: '1 pass' }, { v: 2, label: '2 passes' }, { v: 3, label: '3 passes' }], default: 3 },
    { id: 'timer', label: 'Show the timer', hint: 'Hide the clock if it makes you rush.', type: 'toggle', default: true },
    { id: 'sound', label: 'Sound effects', hint: 'Card sounds on or off.', type: 'toggle', default: true }],
  cover, mount,
  logic: { deal, free, canPair, remove, draw, canDraw, pairs, hint, score, cleared, stuck, rowOf, posOf }
});
})();
