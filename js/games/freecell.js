/* FreeCell: numbered deals (the classic 1 to 1,000,000), a solver that checks deals and gives hints, supermoves. */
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

// ---------- rules ----------
// Columns hold card ids bottom to top. cells: 4 slots (null or id). f[suit] = cards on that foundation.
const UNSOLVABLE = [11982, 146692, 186216, 455889, 495505, 512118, 517776, 781948];
function deal(seed) {
  let st = seed >>> 0;
  const rnd = () => { st = (Math.imul(st, 214013) + 2531011) & 0x7fffffff; return st >> 16; };
  const SU = [3, 2, 1, 0];   // classic order clubs, diamonds, hearts, spades -> our suit index
  const deck = Array.from({ length: 52 }, (_, i) => SU[i & 3] * 13 + (i >> 2));
  const cols = [[], [], [], [], [], [], [], []];
  for (let i = 0, left = 52; i < 52; i++) {
    const j = rnd() % left, c = deck[j]; deck[j] = deck[--left]; cols[i % 8].push(c);
  }
  return { cols, cells: [null, null, null, null], f: [0, 0, 0, 0] };
}
const stackOn = (top, c) => isRed(top) !== isRed(c) && rank(top) === rank(c) + 1;
const freeCells = g => g.cells.filter(x => x == null).length;
const maxMove = (g, toEmpty) => (freeCells(g) + 1) * Math.pow(2, g.cols.filter(c => !c.length).length - (toEmpty ? 1 : 0));
function seqStart(col) {
  let i = col.length - 1;
  while (i > 0 && stackOn(col[i - 1], col[i])) i--;
  return i;
}
function stackFrom(g, from) {
  if (from.p === 'k') return g.cells[from.i] == null ? [] : [g.cells[from.i]];
  return g.cols[from.i].slice(from.n);
}
function canMove(g, from, to) {
  const s = stackFrom(g, from);
  if (!s.length) return false;
  if (from.p === 'c' && from.n < seqStart(g.cols[from.i])) return false;
  if (to.p === 'f') return s.length === 1 && g.f[suit(s[0])] === rank(s[0]);
  if (to.p === 'k') return s.length === 1 && g.cells[to.i] == null && !(from.p === 'k' && from.i === to.i);
  if (from.p === 'c' && to.i === from.i) return false;
  const col = g.cols[to.i];
  if (!col.length) return s.length <= maxMove(g, true);
  return stackOn(col[col.length - 1], s[0]) && s.length <= maxMove(g, false);
}
function move(g, from, to) {
  if (!canMove(g, from, to)) return false;
  const s = stackFrom(g, from);
  if (from.p === 'k') g.cells[from.i] = null; else g.cols[from.i].length = from.n;
  if (to.p === 'f') g.f[suit(s[0])]++;
  else if (to.p === 'k') g.cells[to.i] = s[0];
  else g.cols[to.i].push(...s);
  return true;
}
// a card that can go home without ever hurting the player
function safeHome(g) {
  const src = [];
  g.cols.forEach((c, i) => { if (c.length) src.push({ p: 'c', i, n: c.length - 1 }); });
  g.cells.forEach((c, i) => { if (c != null) src.push({ p: 'k', i }); });
  for (const from of src) {
    const c = stackFrom(g, from)[0], r = rank(c), s = suit(c);
    if (g.f[s] !== r) continue;
    const o = isRed(c) ? [0, 3] : [1, 2];
    if (r <= 1 || (g.f[o[0]] >= r && g.f[o[1]] >= r)) return { from, to: { p: 'f' } };
  }
  return null;
}
function homeAny(g) {
  const src = [];
  g.cols.forEach((c, i) => { if (c.length) src.push({ p: 'c', i, n: c.length - 1 }); });
  g.cells.forEach((c, i) => { if (c != null) src.push({ p: 'k', i }); });
  for (const from of src) if (canMove(g, from, { p: 'f' })) return { from, to: { p: 'f' } };
  return null;
}
const total = g => g.f[0] + g.f[1] + g.f[2] + g.f[3];
function canFinish(g) {
  if (total(g) === 52) return false;
  const c = JSON.parse(JSON.stringify(g));
  for (let h = homeAny(c); h; h = homeAny(c)) move(c, h.from, h.to);
  return total(c) === 52;
}
function bestTarget(g, from) {
  const s = stackFrom(g, from);
  if (!s.length) return null;
  if (s.length === 1 && canMove(g, from, { p: 'f' })) return { p: 'f' };
  let empty = -1;
  for (let i = 0; i < 8; i++) {
    if (!canMove(g, from, { p: 'c', i })) continue;
    if (g.cols[i].length) return { p: 'c', i };
    if (empty < 0) empty = i;
  }
  if (s.length === 1 && from.p === 'c') { const k = g.cells.indexOf(null); if (k >= 0 && (g.cols[from.i].length > 1 || empty < 0)) return { p: 'k', i: k }; }
  if (empty >= 0 && !(from.p === 'c' && from.n === 0)) return { p: 'c', i: empty };
  return null;
}

// ---------- solver: best-first search over single card moves ----------
class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(n) { const a = this.a; a.push(n); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p].pri <= a[i].pri) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() { const a = this.a, top = a[0], last = a.pop(); if (a.length) { a[0] = last; let i = 0; for (;;) { let l = 2 * i + 1, r = l + 1, m = i; if (l < a.length && a[l].pri < a[m].pri) m = l; if (r < a.length && a[r].pri < a[m].pri) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } } return top; }
}
function heur(cols, cells, f) {
  let h = 5 * (52 - f[0] - f[1] - f[2] - f[3]) + cells.length * 1.5;
  for (const col of cols) for (let i = 1; i < col.length; i++) if (!stackOn(col[i - 1], col[i])) h += 2;
  for (let s = 0; s < 4; s++) {
    if (f[s] >= 13) continue;
    const need = s * 13 + f[s];
    for (const col of cols) { const i = col.indexOf(need); if (i >= 0) { h += 2 * (col.length - 1 - i); break; } }
  }
  return h;
}
const keyOf = (cols, cells, f) => cols.map(c => String.fromCharCode(...c.map(x => x + 48))).sort().join('|') + '#' + cells.slice().sort((a, b) => a - b).join(',') + '#' + f.join(',');
class Solver {
  constructor(g, limit) {
    this.limit = limit || 200000; this.heap = new Heap(); this.seen = new Set(); this.count = 0; this.result = null;
    const root = { cols: g.cols.map(c => c.slice()), cells: g.cells.filter(x => x != null), f: g.f.slice(), par: null, mv: [], d: 0 };
    this.homeSafe(root);
    root.pri = heur(root.cols, root.cells, root.f);
    this.seen.add(keyOf(root.cols, root.cells, root.f)); this.heap.push(root);
  }
  // push every safe card home (recorded as moves)
  homeSafe(n) {
    for (let again = true; again;) {
      again = false;
      const srcs = n.cols.map((c, i) => c.length ? [c[c.length - 1], 'c', i] : null).filter(Boolean).concat(n.cells.map((c, i) => [c, 'k', i]));
      for (const [c, t, i] of srcs) {
        const r = rank(c), s = suit(c);
        if (n.f[s] !== r) continue;
        const o = isRed(c) ? [0, 3] : [1, 2];
        if (r <= 1 || (n.f[o[0]] >= r && n.f[o[1]] >= r)) {
          if (t === 'c') n.cols[i].pop(); else n.cells.splice(i, 1);
          n.f[s]++; n.mv.push({ c, to: 'f' }); again = true; break;
        }
      }
    }
  }
  child(n, c, t, i, to, ti) {
    const cols = n.cols.map(x => x.slice()), cells = n.cells.slice(), f = n.f.slice();
    if (t === 'c') cols[i].pop(); else cells.splice(i, 1);
    if (to === 'f') f[suit(c)]++; else if (to === 'k') cells.push(c); else cols[ti].push(c);
    const ch = { cols, cells, f, par: n, mv: [{ c, to: to === 'c' ? ti : to }], d: n.d + 1 };
    this.homeSafe(ch);
    const k = keyOf(cols, cells, f);
    if (this.seen.has(k)) return;
    this.seen.add(k);
    ch.pri = heur(cols, cells, f) + ch.d * .2;
    this.heap.push(ch);
  }
  // run up to n expansions; returns 'solved', 'none' (search space exhausted) or 'more'
  step(n) {
    while (n-- > 0) {
      if (!this.heap.size) return this.result = 'none';
      if (this.count++ > this.limit) return 'limit';
      const nd = this.heap.pop();
      if (nd.f[0] + nd.f[1] + nd.f[2] + nd.f[3] === 52) { this.goal = nd; return this.result = 'solved'; }
      const free = 4 - nd.cells.length;
      let emptyDone = false;
      const place = (c, t, i) => {
        if (nd.f[suit(c)] === rank(c)) this.child(nd, c, t, i, 'f');
        emptyDone = false;
        nd.cols.forEach((col, j) => {
          if (t === 'c' && j === i) return;
          if (col.length) { if (stackOn(col[col.length - 1], c)) this.child(nd, c, t, i, 'c', j); }
          else if (!emptyDone && !(t === 'c' && nd.cols[i].length === 1)) { emptyDone = true; this.child(nd, c, t, i, 'c', j); }
        });
        if (t === 'c' && free > 0) this.child(nd, c, t, i, 'k');
      };
      nd.cols.forEach((col, i) => { if (col.length) place(col[col.length - 1], 'c', i); });
      nd.cells.forEach((c, i) => place(c, 'k', i));
    }
    return 'more';
  }
  path() { const out = []; for (let n = this.goal; n; n = n.par) out.unshift(n.mv); return [].concat(...out); }
}
function solve(g, limit) {
  const s = new Solver(g, limit);
  let r;
  do { r = s.step(2000); } while (r === 'more');
  return r === 'solved' ? { ok: true, path: s.path(), nodes: s.count } : { ok: r === 'none' ? false : null, nodes: s.count };
}
// turn the solver's first move into a move on the real board
function moveFor(g, m) {
  let from = null;
  g.cols.forEach((c, i) => { if (c.length && c[c.length - 1] === m.c) from = { p: 'c', i, n: c.length - 1 }; });
  if (!from) g.cells.forEach((c, i) => { if (c === m.c) from = { p: 'k', i }; });
  if (!from) return null;
  const to = m.to === 'f' ? { p: 'f' } : m.to === 'k' ? { p: 'k', i: g.cells.indexOf(null) } : { p: 'c', i: m.to };
  return canMove(g, from, to) ? { from, to } : null;
}

// ---------- view ----------
Arcade.css(CARDCSS('.g-freecell') + `
.g-freecell .pick{position:absolute;inset:0;background:rgba(250,248,243,.96);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:20px;text-align:center;z-index:900}
.g-freecell .pick h3{margin:0;font:700 24px Georgia,serif}
.g-freecell .pick input{width:190px;min-height:46px;border:1.5px solid #1a1a1a;border-radius:10px;background:#fff;font:700 22px Georgia,serif;text-align:center;color:#1a1a1a}
.g-freecell .pick p{margin:0;color:#6f6b63;font-size:13px;max-width:280px}
.g-freecell .pick .row{display:flex;gap:8px}
.g-freecell .pick button{min-height:44px;min-width:92px;border:1.5px solid #1a1a1a;border-radius:999px;background:transparent;font:600 14px system-ui;color:#1a1a1a;cursor:pointer}
.g-freecell .pick button.go{background:#1a1a1a;color:#faf8f3}
`);

function mount(host, ctx) {
  if (ctx.opts && ctx.opts.sound === false) ctx = Object.assign({}, ctx, { sfx() {} });
  const autoOn = !(ctx.opts && ctx.opts.auto === false);
  let check = '', solverRun = null;
  const wonDeals = () => ctx.save.get('wonDeals', []);
  const isNo = s => UNSOLVABLE.includes(s);
  function checkDeal(sh) {
    clearTimeout(solverRun); solverRun = null;
    const g = sh.g;
    if (isNo(g.seed)) { check = 'Known unsolvable'; return; }
    check = 'Checking';
    const s = new Solver(g, 400000);
    const slice = () => {
      if (sh.g !== g || sh.dead) return;
      const r = s.step(400);
      if (r === 'more') { solverRun = setTimeout(slice, 8); return; }
      check = r === 'solved' ? 'Solvable' : r === 'none' ? 'No solution' : 'Not checked';
      sh.root.querySelector('.hud span:nth-child(2)').textContent = check;
    };
    solverRun = setTimeout(slice, 30);
  }
  // pick a deal that the solver confirms
  function freshSeed() {
    for (let k = 0; k < 8; k++) {
      const seed = 1 + Math.floor(Math.random() * 1000000);
      if (isNo(seed)) continue;
      const r = solve(deal(seed), 12000);
      if (r.ok) return seed;
    }
    return 1 + Math.floor(Math.random() * 32000);
  }
  function autoPlay(sh) {
    if (!autoOn || sh.auto || sh.g.won) return;
    const step = () => {
      sh.auto = 0; sh.T.locked = false;
      const h = safeHome(sh.g);
      if (!h || sh.g.won) { sh.render(); return; }
      sh.auto = 1; sh.T.locked = true;
      sh.act(g => move(g, h.from, h.to) && 'good', true);
      if (sh.g.won) { sh.auto = 0; sh.T.locked = false; return; }
      sh.later(step, 140);
    };
    sh.later(step, 220);
  }
  function finish(sh) {
    if (sh.auto) return;
    const step = () => {
      const h = homeAny(sh.g);
      if (!h || sh.g.won) { sh.auto = 0; sh.T.locked = false; sh.render(); return; }
      sh.auto = 1; sh.T.locked = true;
      sh.act(g => move(g, h.from, h.to) && 'good', true);
      if (!sh.g.won) sh.later(step, 90);
    };
    step();
  }
  function openPick(sh) {
    const box = mk('div', 'pick', null, sh.root);
    mk('h3', null, 'Pick a deal', box);
    const inp = mk('input', null, null, box); inp.type = 'number'; inp.min = 1; inp.max = 1000000; inp.placeholder = '1 to 1000000'; inp.inputMode = 'numeric';
    const msg = mk('p', null, 'Every number is the same deal for everyone. Deal 1 and deal 164 are good first ones.', box);
    const row = mk('div', 'row', null, box);
    const close = () => box.remove();
    mk('button', null, 'Cancel', row).onclick = close;
    const go = mk('button', 'go', 'Deal', row);
    inp.oninput = () => { const n = +inp.value; msg.textContent = isNo(n) ? 'This deal cannot be solved. You can still play it.' : wonDeals().includes(n) ? 'You have won this deal.' : 'Every number is the same deal for everyone.'; };
    go.onclick = () => { const n = Math.floor(+inp.value); if (!(n >= 1 && n <= 1000000)) { msg.textContent = 'Type a number from 1 to 1000000.'; return; } close(); sh.start(n); };
    inp.focus();
  }

  const sh = Solo(host, ctx, {
    cls: 'g-freecell', id: 'freecell', title: 'FreeCell', n: 52, faceOf: i => i, progressLabel: 'Cards on the foundations',
    how: ['Move every card to the four foundations, ace up to king, one suit each.', 'Build the columns downward in alternating colors. The four cells each hold one card. Any card can go on an empty column.', 'Tap a card to send it to its best place, or drag it. Moving several cards at once works as long as you have free cells and empty columns. Hint shows a real solution.'],
    variant: () => 'std',
    valid: g => Array.isArray(g.cols) && g.cols.length === 8,
    deal: seed => deal(seed),
    newSeed: () => freshSeed(), firstSeed: () => freshSeed(),
    progress: g => total(g), won: g => total(g) === 52,
    score: g => g.ms, lowBest: true,
    hud: (g, sh) => ['Deal ' + g.seed, check, mmss(g.ms)],
    report: (g, st) => [['Best time', st.best ? mmss(st.best) : '-'], ['Cards home', total(g)]],
    origin: sh => ({ x: sh.W / 2, y: -sh.T.ch }),
    onStart: sh => { checkDeal(sh); autoPlay(sh); },
    onWin: g => { const w = wonDeals(); if (!w.includes(g.seed)) { w.push(g.seed); ctx.save.set('wonDeals', w.slice(-500)); } },
    layout(sh) {
      const g = sh.g, T = sh.T, W = sh.W, H = sh.H;
      const gap = Math.max(3, Math.round(W * .012));
      T.cw = Math.floor(Math.min((W - 8 - 7 * gap) / 8, H / 6.4, 92)); T.ch = Math.round(T.cw * 1.42);
      const left = Math.round((W - 8 * T.cw - 7 * gap) / 2), top = 6, tTop = top + T.ch + 14;
      const cx = i => left + i * (T.cw + gap);
      sh.cx = cx; sh.tTop = tTop; sh.top = top;
      if (!T.slots.k0) { for (let i = 0; i < 4; i++) T.slot('k' + i); for (let i = 0; i < 4; i++) T.slot('f' + i, '<svg viewBox="0 0 100 100"><path d="' + SUITP[i] + '" fill="#1a1a1a"/></svg>'); for (let i = 0; i < 8; i++) T.slot('c' + i); }
      for (let i = 0; i < 4; i++) { T.slotAt('k' + i, cx(i), top, T.cw, T.ch); T.slotAt('f' + i, cx(4 + i), top, T.cw, T.ch); }
      for (let i = 0; i < 8; i++) T.slotAt('c' + i, cx(i), tTop, T.cw, T.ch);
      g.cells.forEach((c, i) => { if (c != null) T.place(c, cx(i), top, 20); });
      g.f.forEach((n, s) => { for (let r = 0; r < n; r++) T.place(s * 13 + r, cx(4 + s), top, 10 + r); });
      g.cols.forEach((col, i) => {
        let du = Math.round(T.ch * .36);
        const room = H - tTop - T.ch - 4;
        if ((col.length - 1) * du > room && col.length > 1) du = Math.max(Math.round(T.ch * .16), Math.floor(room / (col.length - 1)));
        col.forEach((c, n) => T.place(c, cx(i), tTop + n * du, 30 + n));
      });
    },
    hint(g, sh) {
      if (check === 'Known unsolvable') return null;
      let m = null;
      const r = solve(g, 20000);
      if (r.ok && r.path.length) m = moveFor(g, r.path[0]);
      if (!m) { const h = homeAny(g); if (h) m = h; }
      if (!m) return null;
      const list = [{ id: stackFrom(g, m.from)[0] }];
      if (m.to.p === 'c' && g.cols[m.to.i].length) list.push({ id: g.cols[m.to.i][g.cols[m.to.i].length - 1] });
      else list.push({ slot: m.to.p === 'f' ? 'f' + suit(list[0].id) : m.to.p + m.to.i });
      return list;
    },
    buttons(sh) {
      const b = sh.btn('Finish', () => finish(sh), 'go');
      sh.btn('Deal #', () => openPick(sh));
      sh.fin = b;
    },
    after(sh) { sh.fin.style.display = !sh.g.won && (ctx.opts || {}).finish !== false && canFinish(sh.g) ? '' : 'none'; sh.fin.disabled = !!sh.auto; },
    handlers(sh) {
      const g = () => sh.g;
      const find = id => {
        const G = g();
        const k = G.cells.indexOf(id); if (k >= 0) return { p: 'k', i: k };
        for (let i = 0; i < 8; i++) { const n = G.cols[i].indexOf(id); if (n >= 0) return { p: 'c', i, n }; }
        return null;
      };
      const run = (from, to) => { const ok = sh.act(G => move(G, from, to) && (to.p === 'f' ? 'good' : 'place')); if (ok) autoPlay(sh); return ok; };
      return {
        grab: id => { const f = find(id); if (!f) return null; if (f.p === 'c' && f.n < seqStart(g().cols[f.i])) { sh.T.shake(id); ctx.sfx('bad'); return null; } return stackFrom(g(), f); },
        tap: id => {
          const from = find(id), to = from && bestTarget(g(), from);
          if (!to || !run(from, to)) { sh.T.shake(id); ctx.sfx('bad'); }
        },
        drop: (ids, x, y) => {
          const from = find(ids[0]), T = sh.T, G = g();
          const targets = [];
          for (let i = 0; i < 8; i++) targets.push({ to: { p: 'c', i }, x: sh.cx(i), y: sh.tTop, w: T.cw, h: sh.H - sh.tTop });
          for (let i = 0; i < 4; i++) { targets.push({ to: { p: 'k', i }, x: sh.cx(i), y: sh.top, w: T.cw, h: T.ch }); targets.push({ to: { p: 'f' }, x: sh.cx(4 + i), y: sh.top, w: T.cw, h: T.ch }); }
          const ok = targets.filter(t => canMove(G, from, t.to));
          const t = T.overlap(x, y, ok);
          return t ? run(from, t.to) : false;
        }
      };
    }
  });
  if (!check) { checkDeal(sh); autoPlay(sh); }
  return { destroy() { clearTimeout(solverRun); sh.destroy(); } };
}

function cover() { return coverSVG([13 * 3 + 12, 13 + 11, 13 * 2 + 10, 0], '#faf8f3'); }

Arcade.register({
  id: 'freecell', title: 'FreeCell', tagline: 'Numbered deals, nearly all can be won.',
  how: 'Move all 52 cards to the foundations, ace to king in each suit. Build columns downward in alternating colors, and park single cards in the four cells. Every deal number is the same for everyone, and the solver can check a deal and give hints.',
  colors: ['#4d8a5c', '#1f3d27'], kind: 'solo', cat: 'cards', look: 'paper',
  options: [...(Arcade.kit ? [Arcade.kit.animOption] : []), { id: 'auto', label: 'Auto-play safe cards', hint: 'Sends cards to the foundations when it can never hurt you.', type: 'toggle', default: true },
    { id: 'hints', label: 'Show the Hint button', hint: 'Turn off to play without any help.', type: 'toggle', default: true },
    { id: 'undo', label: 'Allow undo', hint: 'Turn off for a stricter game where moves cannot be taken back.', type: 'toggle', default: true },
    { id: 'timer', label: 'Show the timer', hint: 'Hide the clock if it makes you rush.', type: 'toggle', default: true },
    { id: 'sound', label: 'Sound effects', hint: 'Card sounds on or off.', type: 'toggle', default: true },
    { id: 'finish', label: 'Finish button', hint: 'Shows a button that plays out the rest once the win is certain.', type: 'toggle', default: true }],
  cover, mount,
  logic: { deal, move, canMove, maxMove, safeHome, bestTarget, canFinish, solve, Solver, moveFor, UNSOLVABLE }
});
})();
