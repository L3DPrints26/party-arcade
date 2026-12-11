/* Spider: two decks, ten columns, build same-suit runs from king to ace. One, two or four suits. */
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
  const root = mk('div', c.cls, null, host), hud = mk('div', 'hud', null, root); Arcade.kit.anim(ctx, root);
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
  if (opts.hints === false) bHint.style.display = 'none';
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

// 104 card ids. codes[id] = the card (0..51) it shows. Suits in play: 1 (spades only), 2 (spades, hearts), 4.
const codesFor = suits => {
  const out = [];
  for (let k = 0; k < 8; k++) for (let c = 0; c < 13; c++) out.push((suits === 1 ? 0 : suits === 2 ? k % 2 : k % 4) * 13 + c);
  // two deck version for four suits: every suit twice
  if (suits === 4) { out.length = 0; for (let d = 0; d < 2; d++) for (let s = 0; s < 4; s++) for (let c = 0; c < 13; c++) out.push(s * 13 + c); }
  return out;
};
function deal(seed, suits) {
  suits = suits === 2 || suits === 4 ? suits : 1;
  const ids = shuffle(Array.from({ length: 104 }, (_, i) => i), rng(seed));
  const g = { suits, cols: [], down: [], stock: [], done: [] };
  let at = 0;
  for (let i = 0; i < 10; i++) { const n = i < 4 ? 6 : 5; g.cols.push(ids.slice(at, at + n)); g.down.push(n - 1); at += n; }
  g.stock = ids.slice(at);
  return g;
}
const sOf = (g, id) => suit(g.codes[id]), rOf = (g, id) => rank(g.codes[id]);
// the face-up run (same suit, descending) that ends the column, as a start index
function runStart(g, i) {
  const col = g.cols[i];
  let n = col.length - 1;
  if (n < 0) return 0;
  while (n > g.down[i] && sOf(g, col[n - 1]) === sOf(g, col[n]) && rOf(g, col[n - 1]) === rOf(g, col[n]) + 1) n--;
  return n;
}
function canMove(g, from, to) {
  const col = g.cols[from.i];
  if (!col || from.n < g.down[from.i] || from.n >= col.length || from.i === to) return false;
  if (from.n < runStart(g, from.i)) return false;
  const dest = g.cols[to];
  if (!dest.length) return true;
  return rOf(g, dest[dest.length - 1]) === rOf(g, col[from.n]) + 1;
}
// take away finished king to ace runs and turn up new cards
function settle(g) {
  for (let i = 0; i < 10; i++) {
    const col = g.cols[i];
    if (col.length >= 13 && col.length - 13 >= 0) {
      const base = col.length - 13;
      let ok = base >= g.down[i];
      for (let k = 0; ok && k < 13; k++) ok = sOf(g, col[base + k]) === sOf(g, col[base]) && rOf(g, col[base + k]) === 12 - k;
      if (ok) g.done.push(col.splice(base, 13));
    }
    if (g.down[i] >= col.length) g.down[i] = Math.max(0, col.length - 1);
  }
}
function move(g, from, to) {
  if (!canMove(g, from, to)) return false;
  const cards = g.cols[from.i].splice(from.n);
  g.cols[to].push(...cards);
  settle(g);
  return true;
}
const canDeal = g => g.stock.length >= 10 && g.cols.every(c => c.length);
function dealRow(g) {
  if (!canDeal(g)) return false;
  for (let i = 0; i < 10; i++) g.cols[i].push(g.stock.pop());
  settle(g);
  return true;
}
function allMoves(g) {
  const out = [];
  for (let i = 0; i < 10; i++) {
    const col = g.cols[i];
    for (let n = runStart(g, i); n < col.length; n++) for (let j = 0; j < 10; j++) if (canMove(g, { i, n }, j)) out.push({ from: { i, n }, to: j });
  }
  return out;
}
const connected = (g, a, b) => sOf(g, a) === sOf(g, b) && rOf(g, a) === rOf(g, b) + 1;
function scoreMove(g, m) {
  const col = g.cols[m.from.i], dest = g.cols[m.to], card = col[m.from.n];
  let s = 0;
  const top = dest.length ? dest[dest.length - 1] : null;
  if (top != null && sOf(g, top) === sOf(g, card)) s += 10;
  if (m.from.n > 0 && m.from.n === g.down[m.from.i]) s += 6;                        // turns a card up
  if (m.from.n > g.down[m.from.i] && connected(g, col[m.from.n - 1], card)) s -= 15;  // breaks a connection
  if (top == null) s -= 3;
  if (top == null && m.from.n === 0) s -= 20;
  s += (col.length - m.from.n) * .1;
  return s;
}
function hint(g) {
  let best = null, bs = 1;
  for (const m of allMoves(g)) { const s = scoreMove(g, m); if (s > bs) { bs = s; best = m; } }
  if (best) return { move: best };
  if (canDeal(g)) return { deal: true };
  if (g.stock.length >= 10) {
    // an empty column blocks the deal: fill it with the least harmful run
    let fill = null, fs = -1e9;
    for (const m of allMoves(g)) if (!g.cols[m.to].length && m.from.n > 0) { const s = scoreMove(g, m); if (s > fs) { fs = s; fill = m; } }
    if (fill) return { move: fill };
  }
  return null;
}
function bestTarget(g, from) {
  const col = g.cols[from.i];
  if (from.n > g.down[from.i] && connected(g, col[from.n - 1], col[from.n])) return -1;
  let best = -1, bs = -1e9;
  for (let j = 0; j < 10; j++) { if (!canMove(g, from, j)) continue; const s = scoreMove(g, { from, to: j }); if (s > bs) { bs = s; best = j; } }
  return best;
}
const progress = g => g.done.length * 13 + g.cols.reduce((a, col, i) => { let k = 0; for (let n = Math.max(1, g.down[i] + 1); n < col.length; n++) if (connected(g, col[n - 1], col[n])) k++; return a + k; }, 0);
const stuck = g => !g.stock.length && !allMoves(g).length;
const score = g => 500 + 100 * g.done.length - g.moves;

Arcade.css(CARDCSS('.g-spider'));

function mount(host, ctx) {
  if (ctx.opts && ctx.opts.sound === false) ctx = Object.assign({}, ctx, { sfx() {} });
  const suits = [1, 2, 4].includes(+(ctx.opts || {}).suits) ? +ctx.opts.suits : 1;
  const codes = codesFor(suits);
  const sh = Solo(host, ctx, {
    cls: 'g-spider', id: 'spider', title: 'Spider', n: 104, faceOf: id => codes[id], progressLabel: 'Cards in order',
    how: ['Build runs from king down to ace in one suit. A finished run leaves the table. Clear all eight runs to win.', 'You can lay any card on a card one rank higher, but you can only move cards that are one suit in a row.', 'When you are stuck, tap the pile to deal one card on every column. All columns need a card first.'],
    variant: () => 's' + suits,
    valid: g => g.suits === suits && Array.isArray(g.cols) && g.cols.length === 10,
    deal: seed => { const g = deal(seed, suits); g.codes = codes; return g; },
    progress, won: g => g.done.length === 8, stuck, score,
    hud: g => ['Deal ' + g.seed + ' · ' + suits + (suits === 1 ? ' suit' : ' suits'), 'Score ' + score(g), mmss(g.ms)],
    report: (g, st) => [['Score', score(g)], ['Runs', g.done.length], ['Best score', st.best || '-']],
    origin: sh => ({ x: sh.W - sh.T.cw * 1.2, y: sh.H }),
    layout(sh) {
      const g = sh.g, T = sh.T, W = sh.W, H = sh.H;
      g.codes = codes;
      const gap = 3;
      T.cw = Math.floor(Math.min((W - 6 - 9 * gap) / 10, H / 8, 80)); T.ch = Math.round(T.cw * 1.42);
      const left = Math.round((W - 10 * T.cw - 9 * gap) / 2), top = 6, tTop = top + T.ch + 12;
      const cx = i => left + i * (T.cw + gap);
      sh.cx = cx; sh.tTop = tTop;
      if (!T.slots.s) { for (let i = 0; i < 8; i++) T.slot('d' + i); T.slot('s'); for (let i = 0; i < 10; i++) T.slot('c' + i); }
      for (let i = 0; i < 8; i++) T.slotAt('d' + i, cx(i) - 0, top, T.cw, T.ch);
      T.slotAt('s', cx(9), top, T.cw, T.ch);
      for (let i = 0; i < 10; i++) T.slotAt('c' + i, cx(i), tTop, T.cw, T.ch);
      // slot row at the top is for finished runs, but only as many as there are suits to show: keep all 8 as outlines, shrink when narrow
      g.done.forEach((run, k) => run.forEach((id, r) => T.place(id, cx(k), top, 10 + r, false)));
      const sd = Math.min(5, g.stock.length / 10 | 0);
      g.stock.forEach((id, n) => T.place(id, cx(9) - (Math.ceil((g.stock.length - n) / 10) - 1) * Math.round(T.cw * .12), top, 10 + n, true));
      g.cols.forEach((col, i) => {
        const dd = Math.max(3, Math.round(T.ch * .1)); let du = Math.round(T.ch * .32);
        const room = H - tTop - T.ch - 4, up = col.length - g.down[i] - 1;
        if (g.down[i] * dd + up * du > room && up > 0) du = Math.max(Math.round(T.ch * .15), Math.floor((room - g.down[i] * dd) / up));
        let y = tTop;
        col.forEach((id, n) => { T.place(id, cx(i), y, 30 + n, n < g.down[i]); y += n < g.down[i] ? dd : du; });
      });
    },
    hint(g, sh) {
      const h = hint(g);
      if (!h) return null;
      if (h.deal) return g.stock.length ? [{ id: g.stock[g.stock.length - 1] }] : null;
      const m = h.move, dest = g.cols[m.to];
      return [{ id: g.cols[m.from.i][m.from.n] }, dest.length ? { id: dest[dest.length - 1] } : { slot: 'c' + m.to }];
    },
    handlers(sh) {
      const g = () => sh.g;
      const find = id => { const G = g(); for (let i = 0; i < 10; i++) { const n = G.cols[i].indexOf(id); if (n >= 0) return { i, n }; } return null; };
      const dealIt = () => { if (!canDeal(g())) { ctx.sfx('bad'); const G = g(); if (G.stock.length && G.cols.some(c => !c.length)) sh.T.flash(G.cols.map((c, i) => c.length ? null : { slot: 'c' + i }).filter(Boolean), 1200, sh.later); return; } sh.act(G => dealRow(G) && 'deal'); };
      return {
        grab: id => {
          const G = g(), f = find(id);
          if (!f) return G.stock.includes(id) ? [id] : null;
          if (f.n < G.down[f.i] || f.n < runStart(G, f.i)) { sh.T.shake(id); ctx.sfx('bad'); return null; }
          return G.cols[f.i].slice(f.n);
        },
        canDrag: id => !g().stock.includes(id),
        slotTap: key => { if (key === 's') dealIt(); },
        tap: id => {
          const G = g(), f = find(id);
          if (!f) { dealIt(); return; }
          const to = bestTarget(G, f);
          if (to < 0 || !sh.act(G2 => move(G2, f, to) && (G2.done.length > G.done.length ? 'good' : 'place'))) { sh.T.shake(id); ctx.sfx('bad'); }
        },
        drop: (ids, x, y) => {
          const G = g(), f = find(ids[0]), T = sh.T, targets = [];
          for (let j = 0; j < 10; j++) if (canMove(G, f, j)) targets.push({ j, x: sh.cx(j), y: sh.tTop, w: T.cw, h: sh.H - sh.tTop });
          const t = T.overlap(x, y, targets);
          return t ? sh.act(G2 => move(G2, f, t.j) && (G2.done.length > G.done.length ? 'good' : 'place')) : false;
        }
      };
    }
  });
  return { destroy() { sh.destroy(); } };
}

function cover() { return coverSVG([0, 12, 11, 10, 9], '#faf8f3'); }

Arcade.register({
  id: 'spider', title: 'Spider', tagline: 'Build runs from king to ace.',
  how: 'Two decks, ten columns. Lay a card on any card one rank higher, but only move cards that form one suit in a row. Build each suit from king down to ace to clear it. Tap the pile to deal a new row.',
  colors: ['#c4503e', '#4a1d16'], kind: 'solo', cat: 'cards', look: 'paper',
  options: [...(Arcade.kit ? [Arcade.kit.animOption] : []), { id: 'suits', label: 'Suits', hint: 'One suit is the easiest, four is a real puzzle.', type: 'select', choices: [{ v: 1, label: '1 suit' }, { v: 2, label: '2 suits' }, { v: 4, label: '4 suits' }], default: 1 },
    { id: 'hints', label: 'Hint button', hint: 'Shows a Hint button that points at a legal move.', type: 'toggle', default: true },
    { id: 'undo', label: 'Allow undo', hint: 'Turn off for a stricter game where moves cannot be taken back.', type: 'toggle', default: true },
    { id: 'timer', label: 'Show the timer', hint: 'Hide the clock if it makes you rush.', type: 'toggle', default: true },
    { id: 'sound', label: 'Sound effects', hint: 'Card sounds on or off.', type: 'toggle', default: true }],
  cover, mount,
  logic: { deal, codesFor, move, canMove, dealRow, canDeal, allMoves, hint, bestTarget, settle, runStart, score, progress }
});
})();
