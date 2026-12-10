/* Gin Rummy: two players, ten cards each, make sets and runs, knock or go gin. Five bot levels. */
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
    if (stuck && sh.hist.length) buttons.push({ label: 'Undo', onClick: () => sh.undo() });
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

const val = c => Math.min(10, rank(c) + 1);
const sum = l => l.reduce((a, c) => a + val(c), 0);

/* ---------- melds and deadwood ---------- */
function candidates(hand) {
  const idx = new Map(hand.map((c, i) => [c, i])), out = [];
  const add = cards => { let m = 0; cards.forEach(c => { m |= 1 << idx.get(c); }); out.push({ cards, mask: m, v: sum(cards), low: Math.min(...cards.map(c => idx.get(c))) }); };
  const byR = {};
  hand.forEach(c => (byR[rank(c)] = byR[rank(c)] || []).push(c));
  for (const r in byR) {
    const a = byR[r];
    if (a.length === 3) add(a.slice());
    if (a.length === 4) { add(a.slice()); for (let k = 0; k < 4; k++) add(a.filter((_, i) => i !== k)); }
  }
  for (let s = 0; s < 4; s++) {
    const a = hand.filter(c => suit(c) === s).sort((x, y) => rank(x) - rank(y));
    for (let i = 0; i < a.length; i++) {
      let j = i;
      while (j + 1 < a.length && rank(a[j + 1]) === rank(a[j]) + 1) j++;
      for (let x = i; x <= j; x++) for (let y = x + 2; y <= j; y++) add(a.slice(x, y + 1));
      i = j;
    }
  }
  return out;
}
// the arrangement with the least deadwood
function best(hand) {
  const n = hand.length, ms = candidates(hand), memo = new Map();
  const rec = (i, used) => {
    if (i >= n) return { v: 0, pick: [] };
    if (used >> i & 1) return rec(i + 1, used);
    const key = used * 16 + i;
    if (memo.has(key)) return memo.get(key);
    let b = rec(i + 1, used);
    for (const m of ms) if (m.low === i && !(m.mask & used)) { const r = rec(i + 1, used | m.mask); if (r.v + m.v > b.v) b = { v: r.v + m.v, pick: [m].concat(r.pick) }; }
    memo.set(key, b);
    return b;
  };
  const r = rec(0, 0), meldCards = new Set();
  r.pick.forEach(m => m.cards.forEach(c => meldCards.add(c)));
  const dead = hand.filter(c => !meldCards.has(c));
  return { dw: sum(dead), melds: r.pick.map(m => m.cards.slice().sort((a, b) => suit(a) - suit(b) || rank(a) - rank(b))), dead };
}
const dwOf = hand => best(hand).dw;
// cards the defender can add to the knocker's melds
function layoff(melds, hand, dead, defMelds) {
  const ms = melds.map(m => m.slice()), laid = [];
  const fits = (m, c) => {
    if (m.every(x => rank(x) === rank(m[0]))) return m.length === 3 && rank(c) === rank(m[0]) && !m.some(x => suit(x) === suit(c));
    const s = suit(m[0]), rs = m.map(rank), lo = Math.min(...rs), hi = Math.max(...rs);
    return suit(c) === s && (rank(c) === lo - 1 || rank(c) === hi + 1);
  };
  const pool = dead.slice();
  // spare end cards of long melds can go as well
  defMelds.forEach(m => { if (m.length >= 4) { if (m.every(x => rank(x) === rank(m[0]))) pool.push(m[m.length - 1]); else { const s = m.slice().sort((a, b) => rank(a) - rank(b)); pool.push(s[0], s[s.length - 1]); } } });
  for (let again = true; again;) {
    again = false;
    for (const c of pool) {
      if (laid.includes(c)) continue;
      const m = ms.find(x => fits(x, c));
      if (m) { m.push(c); laid.push(c); again = true; }
    }
  }
  return laid;
}

/* ---------- game ---------- */
function newHand(s) {
  const d = shuffle(Array.from({ length: 52 }, (_, i) => i), Math.random);
  s.hands = [d.slice(0, 10), d.slice(10, 20)]; s.disc = [d[20]]; s.stock = d.slice(21);
  s.phase = 'first'; s.firstPass = 0; s.turn = 1 - s.dealer; s.drawn = null; s.drewFrom = null; s.took = [[], []]; s.res = null;
}
function init(players, opts) {
  const o = opts || {};
  const s = { n: 2, dealer: 0, round: 0, goal: +o.goal > 0 ? +o.goal : 100, km: o.knock === 'gin' ? 0 : 10, under: +o.under === 10 ? 10 : 25, scores: [0, 0], won: [0, 0], hist: [[0], [0]], bots: [0, 1].map(i => !!(players[i] && players[i].bot)), seq: 0, over: false, final: null };
  newHand(s);
  return s;
}
function scoreHand(s, p, hand, big) {
  const q = 1 - p, kb = best(hand), db = best(s.hands[q]);
  const gin = kb.dw === 0, res = { knocker: p, gin: gin && !big, big: !!big, kMelds: kb.melds, kDead: kb.dead, kDW: kb.dw, dMelds: db.melds, dDead: db.dead, lay: [], hands: p === 0 ? [hand.slice(), s.hands[q].slice()] : [s.hands[q].slice(), hand.slice()] };
  let dDW = db.dw;
  if (!gin) { res.lay = layoff(kb.melds, s.hands[q], db.dead, db.melds); dDW = sum(db.dead.filter(c => !res.lay.includes(c))) + (res.lay.length ? 0 : 0); }
  res.dDW = dDW;
  if (gin || big) { res.winner = p; res.pts = (big ? 31 : 25) + dDW; }
  else if (kb.dw < dDW) { res.winner = p; res.pts = dDW - kb.dw; }
  else { res.winner = q; res.pts = kb.dw - dDW + (s.under == null ? 25 : s.under); res.under = true; }
  return res;
}
function finishHand(s, res) {
  s.res = res; s.phase = 'show';
  if (res.winner != null) { s.scores[res.winner] += res.pts; s.won[res.winner]++; }
  s.hist.forEach((h, i) => h.push(s.scores[i]));
  s.hands = res.hands ? res.hands.map(h => h.slice()) : s.hands;
  if (s.scores.some(v => v >= s.goal)) {
    const w = s.scores[0] === s.scores[1] ? (res.winner != null ? res.winner : 0) : s.scores[0] > s.scores[1] ? 0 : 1;
    const l = 1 - w, fin = s.scores.slice();
    fin[w] += 100 + (s.won[l] === 0 ? 100 : 0);
    fin[0] += 25 * s.won[0]; fin[1] += 25 * s.won[1];
    s.final = { fin, w, shutout: s.won[l] === 0 };
    s.over = true; s.phase = 'over';
  }
  s.turn = s.bots[0] && !s.bots[1] ? 1 : 0;
}
function action(s, p, a) {
  if (!a || s.over || !(p === 0 || p === 1)) return null;
  const hand = s.hands[p];
  if (s.phase === 'show') {
    if (a.k !== 'next') return null;
    s.dealer = 1 - s.dealer; s.round++; s.seq++; newHand(s); return s;
  }
  if (p !== s.turn) return null;
  if (s.phase === 'first') {
    if (a.k === 'take') { hand.push(s.disc.pop()); s.took[p].push(hand[hand.length - 1]); s.drawn = hand[hand.length - 1]; s.drewFrom = 'discard'; s.phase = 'discard'; s.seq++; return s; }
    if (a.k === 'pass') {
      s.firstPass++; s.seq++;
      if (s.firstPass >= 2) { s.phase = 'draw'; s.turn = 1 - s.dealer; } else s.turn = 1 - p;
      return s;
    }
    return null;
  }
  if (s.phase === 'draw') {
    if (a.k !== 'draw') return null;
    if (a.from === 'stock') { if (!s.stock.length) return null; const c = s.stock.pop(); hand.push(c); s.drawn = c; s.drewFrom = 'stock'; }
    else if (a.from === 'discard') { if (!s.disc.length) return null; const c = s.disc.pop(); hand.push(c); s.took[p].push(c); s.drawn = c; s.drewFrom = 'discard'; }
    else return null;
    s.phase = 'discard'; s.seq++; return s;
  }
  if (s.phase === 'discard') {
    const noBack = c => !(s.drewFrom === 'discard' && c === s.drawn);
    if (a.k === 'discard') {
      if (!hand.includes(a.c) || !noBack(a.c)) return null;
      s.hands[p] = hand.filter(c => c !== a.c); s.disc.push(a.c); s.took[p] = s.took[p].filter(c => c !== a.c);
      s.seq++; s.drawn = null; s.drewFrom = null;
      if (s.stock.length <= 2) { finishHand(s, { winner: null, pts: 0, draw: true, hands: s.hands.map(h => h.slice()) }); return s; }
      s.phase = 'draw'; s.turn = 1 - p; return s;
    }
    if (a.k === 'knock') {
      if (a.c == null) {                                   // big gin: all eleven cards fit in melds
        if (hand.length !== 11 || dwOf(hand) !== 0) return null;
        s.seq++; finishHand(s, scoreHand(s, p, hand.slice(), true)); return s;
      }
      if (!hand.includes(a.c) || !noBack(a.c)) return null;
      const rest = hand.filter(c => c !== a.c);
      if (dwOf(rest) > (s.km == null ? 10 : s.km)) return null;
      s.disc.push(a.c); s.hands[p] = rest; s.seq++;
      finishHand(s, scoreHand(s, p, rest.slice(), false)); return s;
    }
    return null;
  }
  return null;
}
function result(s) {
  if (!s.over) return null;
  const f = s.final;
  return { winner: f.w, draw: false, text: 'Final score ' + f.fin[f.w] + ' to ' + f.fin[1 - f.w], scores: f.fin.slice() };
}
function redact(s, p) {
  const c = JSON.parse(JSON.stringify(s));
  if (c.phase !== 'show' && c.phase !== 'over') c.hands = c.hands.map((h, q) => q === p ? h : h.map(() => -1));
  c.stock = c.stock.map(() => -1);
  if (c.drewFrom === 'stock' && c.turn !== p) c.drawn = null;
  return c;
}

/* ---------- bots ---------- */
function unseenOf(v, p) {
  const known = new Set(v.hands[p]); v.disc.forEach(c => known.add(c));
  const out = []; for (let c = 0; c < 52; c++) if (!known.has(c)) out.push(c);
  return out;
}
// how many of the unseen cards would complete something for these cards
function outs(hand, unseen, cur) {
  let n = 0;
  for (const c of unseen) if (dwOf(hand.concat([c])) < cur) n++;
  return n;
}
// cheap measure of how close the loose cards are to melds
function near(dead, unseen) {
  let v = 0;
  const un = new Set(unseen);
  for (let i = 0; i < dead.length; i++) for (let j = i + 1; j < dead.length; j++) {
    const a = dead[i], b = dead[j];
    if (rank(a) === rank(b)) v += [0, 1, 2, 3].filter(s => s !== suit(a) && s !== suit(b) && un.has(rank(a) + 13 * s)).length * 1.2;
    else if (suit(a) === suit(b) && Math.abs(rank(a) - rank(b)) <= 2) { const lo = Math.min(rank(a), rank(b)), hi = Math.max(rank(a), rank(b)); const need = hi - lo === 1 ? [lo - 1, hi + 1].filter(r => r >= 0 && r <= 12) : [lo + 1]; v += need.filter(r => un.has(suit(a) * 13 + r)).length * 1.1; }
  }
  return v;
}
function bestDiscard(hand, v, p, lvl, avoid, lastDrawn) {
  const r = Math.random;
  let opts = hand.filter(c => !(v.drewFrom === 'discard' && c === v.drawn));
  if (!opts.length) opts = hand;
  if (lvl === 1) return opts[Math.floor(r() * opts.length)];
  if (lvl === 2) { const b = best(hand); const d = b.dead.filter(c => opts.includes(c)); return (d.length ? d : opts).reduce((a, c) => val(c) > val(a) ? c : a); }
  const un = unseenOf(v, p);
  let pick = null, pv = 1e9;
  const scored = opts.map(c => { const rest = hand.filter(x => x !== c), b = best(rest); return { c, rest, b }; }).sort((a, b) => a.b.dw - b.b.dw);
  const lim = lvl === 5 ? 5 : scored.length;
  for (let i = 0; i < Math.min(lim, scored.length); i++) {
    const { c, rest, b } = scored[i];
    let x = b.dw;
    if (lvl >= 3) x -= near(b.dead, un) * (lvl === 3 ? .8 : 1.1);
    if (lvl >= 4 && avoid) {
      // do not hand the other player what they just picked up or are collecting
      for (const t of avoid) { if (rank(c) === rank(t)) x += 4; else if (suit(c) === suit(t) && Math.abs(rank(c) - rank(t)) === 1) x += 3; else if (suit(c) === suit(t) && Math.abs(rank(c) - rank(t)) === 2) x += 1; }
    }
    if (lvl === 5 && b.dw > 0) x -= outs(rest, un, b.dw) * .35;
    if (x < pv) { pv = x; pick = c; }
  }
  return pick;
}
const SLIP = [0, 1, .2, .09, .035, 0];                  // how often each level makes a careless choice
function aiAct(s, p, lvl) {
  const v = redact(s, p), hand = v.hands[p], opp = 1 - p, r = Math.random;
  if (v.phase === 'show') return { k: 'next' };
  const myDW = () => dwOf(hand);
  const top = v.disc[v.disc.length - 1];
  const avoid = v.took[opp];
  if (v.phase === 'first' || v.phase === 'draw') {
    const first = v.phase === 'first';
    if (top == null) return first ? { k: 'pass' } : { k: 'draw', from: 'stock' };
    let take;
    if (lvl === 1) take = r() < .4;
    else {
      const un = unseenOf(v, p);
      const cur = myDW(), with11 = hand.concat([top]), b = best(with11);
      // what is left after throwing the least useful card away
      let after = 99, bestRest = null;
      for (const c of with11) { if (c === top) continue; const x = dwOf(with11.filter(y => y !== c)); if (x < after) after = x; }
      const gain = cur - after;
      if (lvl === 2) take = gain >= 3 && b.melds.some(m => m.includes(top));
      else if (lvl === 3) take = gain >= 2 || (b.melds.some(m => m.includes(top)) && gain >= 0);
      else {
        const useful = b.melds.some(m => m.includes(top));
        take = useful && gain >= 0 || gain >= 3;
        if (lvl === 5 && !useful) take = false;
        if (lvl >= 4 && useful && cur <= 6 && gain < 1 && lvl === 5) take = false;
      }
      if (first && !take && lvl <= 2 && r() < .1) take = true;
    }
    if (lvl > 1 && r() < SLIP[lvl]) take = !take;
    if (first) return take ? { k: 'take' } : { k: 'pass' };
    return { k: 'draw', from: take ? 'discard' : 'stock' };
  }
  if (v.phase === 'discard') {
    if (hand.length === 11 && dwOf(hand) === 0 && lvl >= 2) return { k: 'knock', c: null };
    let c = bestDiscard(hand, v, p, lvl, avoid);
    if (lvl > 1 && r() < SLIP[lvl]) { const o = hand.filter(x => !(v.drewFrom === 'discard' && x === v.drawn)); c = o[Math.floor(r() * o.length)]; }
    const rest = hand.filter(x => x !== c), dw = dwOf(rest);
    if (dw <= (v.km == null ? 10 : v.km)) {
      const lowOpp = v.took[opp].length;
      let go;
      if (lvl === 1) go = r() < .3;
      else if (lvl === 2) go = true;
      else if (lvl === 3) go = true;
      else {
        // chase gin while it is cheap, knock early when the other player has not collected much
        go = !(dw >= 8 && lowOpp >= 3);
      }
      if (go) return { k: 'knock', c };
    }
    return { k: 'discard', c };
  }
  return null;
}
function ai(s, p, diff) {
  if (s.over) return null;
  if (s.phase === 'show') return s.turn === p ? { k: 'next' } : null;
  if (s.turn !== p) return null;
  return aiAct(s, p, Math.max(1, Math.min(5, Math.round(diff || 3))));
}

/* ---------- view ---------- */
Arcade.css(CARDCSS('.g-gin-rummy') + `
.g-gin-rummy .hud{padding:6px 8px 4px;gap:4px}
.g-gin-rummy .chip{flex:1;min-width:0;text-align:center;padding:2px 2px 4px;border-bottom:3px solid transparent}
.g-gin-rummy .chip.turn{border-bottom-color:#1a1a1a}
.g-gin-rummy .chip b{display:block;font:700 20px/1.1 Georgia,serif;color:#1a1a1a}
.g-gin-rummy .chip i{display:block;font-style:normal;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.g-gin-rummy .chip em{display:block;font-style:normal;font-size:11px;color:#6f6b63}
.g-gin-rummy .msg{position:absolute;left:0;right:0;top:8px;text-align:center;font:600 14px system-ui,sans-serif;z-index:600;pointer-events:none;padding:0 10px}
.g-gin-rummy .msg span{display:inline-block;padding:5px 12px;background:#faf8f3;border:1.5px solid #1a1a1a;border-radius:16px;max-width:100%}
.g-gin-rummy .msg span:empty{display:none}
.g-gin-rummy .lab{position:absolute;font:600 12px system-ui,sans-serif;color:#6f6b63;pointer-events:none}
.g-gin-rummy .pile{position:absolute;left:0;top:0;border:1.5px dashed #bdb6a5;border-radius:6px;display:grid;place-items:center;font:700 13px system-ui;color:#6f6b63}
.g-gin-rummy .hand-cover{position:absolute;inset:0;z-index:800;background:#faf8f3;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;padding:20px}
.g-gin-rummy .hand-cover h3{margin:0;font:700 24px Georgia,serif}
.g-gin-rummy .hand-cover button{min-height:46px;padding:0 24px;border:1.5px solid #1a1a1a;border-radius:999px;background:#1a1a1a;color:#faf8f3;font:600 15px system-ui;cursor:pointer}
.g-gin-rummy .bar{flex-wrap:wrap}
.g-gin-rummy .bar button{max-width:150px}
`);

function mount(el, ctx) {
  if (ctx.opts && ctx.opts.sound === false) ctx = Object.assign({}, ctx, { sfx() {} });
  const dwOn = !(ctx.opts && ctx.opts.deadwood === false);
  const hintsOn = !(ctx.opts && ctx.opts.hints === false);
  const root = mk('div', 'g-gin-rummy', null, el), hud = mk('div', 'hud', null, root);
  const tbl = mk('div', 'tbl', null, root), bar = mk('div', 'bar', null, root), msg = mk('div', 'msg', null, tbl), msgT = mk('span', null, '', msg);
  const T = CardTable(tbl, 64, i => i < 52 ? i : null);          // 52 to 62: backs for the other hand, 63: the stock
  const OPP = 52, STOCK = 63;
  const chips = [0, 1, 2].map(() => { const c = mk('div', 'chip', null, hud); mk('i', null, '', c); mk('b', null, '', c); mk('em', null, '', c); return c; });
  const labMine = mk('div', 'lab', null, tbl), labStock = mk('div', 'lab', null, tbl), labDisc = mk('div', 'lab', null, tbl), labOpp = mk('div', 'lab', null, tbl);
  const btn = (fn) => { const b = mk('button', null, '', bar); b.type = 'button'; b.onclick = () => { ctx.sfx('tap'); fn(); }; return b; };
  let s = null, prev = null, sel = null, timers = [], dead = false, shown = -1, cover = null, reported = false, noteUntil = 0, dealFlag = true, hintCards = null;
  const bA = btn(() => aBtn()), bB = btn(() => bBtn()), bC = btn(() => cBtn());
  const later = (fn, ms) => { const t = setTimeout(() => { if (!dead) fn(); }, ms); timers.push(t); return t; };
  const nm = p => ctx.me >= 0 && p === ctx.me ? 'You' : ctx.name(p).replace(/^Bot /, '');
  const base = () => ctx.me >= 0 ? ctx.me : (shown >= 0 ? shown : s.turn);
  const mineTurn = () => !!s && !s.over && s.phase !== 'show' && (ctx.me >= 0 ? s.turn === ctx.me : shown === s.turn);
  const hidden = () => ctx.me < 0 && s.phase !== 'show' && s.phase !== 'over' && shown !== s.turn;
  const placeSz = (id, x, y, z, down, w, h) => { T.place(id, x, y, z, down); const e = T.els[id]; e.style.width = w + 'px'; e.style.height = h + 'px'; };
  function note(t, ms) { msgT.textContent = t || ''; noteUntil = Date.now() + (ms || 0); if (ms) later(paintMsg, ms + 30); }
  function paintMsg() {
    if (!s || Date.now() < noteUntil) return;
    let t = '';
    const mt = mineTurn(), nameT = nm(s.turn);
    if (s.phase === 'show') t = s.res.draw ? 'Nobody wins this hand' : (s.res.winner === base() ? 'You score ' : nm(s.res.winner) + ' scores ') + s.res.pts + (s.res.gin ? ', gin' : s.res.big ? ', big gin' : s.res.under ? ', undercut' : '');
    else if (s.phase === 'over') t = 'Game over';
    else if (s.phase === 'first') t = mt ? 'Take the first card or pass' : nameT + ' is deciding';
    else if (s.phase === 'draw') t = mt ? 'Draw from the deck or take the discard' : nameT + ' is thinking';
    else if (s.phase === 'discard') t = mt ? 'Pick a card to discard' : nameT + ' is thinking';
    msgT.textContent = t;
  }
  function layoutHand(hand) {
    // melds together, loose cards after them
    const b = best(hand), order = [], groups = [];
    b.melds.sort((x, y) => suit(x[0]) - suit(y[0]) || rank(x[0]) - rank(y[0])).forEach(m => { groups.push(m.length); order.push(...m); });
    const dead = b.dead.slice().sort((x, y) => rank(x) - rank(y) || suit(x) - suit(y));
    order.push(...dead);
    return { order, groups, dead: b.dw, nDead: dead.length, nMeld: order.length - dead.length };
  }
  function chipsPaint() {
    chips.forEach(c => c.classList.remove('turn'));
    const b = base(), o = 1 - b, ord = [b, o];
    ord.forEach((q, i) => { const c = chips[i]; c.classList.toggle('turn', !s.over && s.phase !== 'show' && s.turn === q); c.children[0].textContent = nm(q); c.children[1].textContent = s.scores[q]; c.children[2].textContent = s.won[q] + ' hands won'; });
    chips[2].children[0].textContent = 'Hand ' + (s.round + 1); chips[2].children[1].textContent = s.goal; chips[2].children[2].textContent = 'play to';
  }
  function sync() {
    if (!s) return;
    if (dealFlag) { T.k = 0; T.origin = { x: tbl.clientWidth / 2, y: tbl.clientHeight * .4 }; }
    const W = tbl.clientWidth || ctx.size.w, H = tbl.clientHeight || ctx.size.h - 150;
    T.cw = Math.floor(Math.min(60, W * .15)); T.ch = Math.round(T.cw * 1.42);
    const sw = Math.round(T.cw * .72), sh = Math.round(sw * 1.42);
    const v = base(), o = 1 - v, show = s.phase === 'show' || s.phase === 'over', hide = hidden();
    const used = new Set();
    // centre: stock and discard pile
    const cy = H * .36, sx = W / 2 - T.cw - 12, dx = W / 2 + 12;
    const place = (id, x, y, z, down, w, h, from) => { used.add(id); if (w) placeSz(id, x, y, z, down, w, h); else { T.place(id, x, y, z, down, from); T.els[id].style.width = T.cw + 'px'; T.els[id].style.height = T.ch + 'px'; } };
    if (s.stock.length) place(STOCK, sx, cy, 10, true);
    s.disc.slice(-3).forEach((c, k, a) => place(c, dx + (k - (a.length - 1)) * 4, cy + (k - (a.length - 1)) * 2, 10 + k, false, 0, 0, T.els[c]._on ? null : { x: W / 2 - T.cw / 2, y: 40 }));
    labStock.style.cssText = 'left:' + sx + 'px;top:' + (cy + T.ch + 4) + 'px;width:' + T.cw + 'px;text-align:center'; labStock.textContent = s.stock.length + ' left';
    labDisc.style.cssText = 'left:' + dx + 'px;top:' + (cy + T.ch + 4) + 'px;width:' + T.cw + 'px;text-align:center'; labDisc.textContent = 'discard';
    // the other hand across the table: backs, or open cards when the hand is over
    const oh = s.hands[o], ow = show ? sw : Math.round(sw * .85), oStep = Math.min(ow * .5, (W - 24 - ow) / Math.max(1, oh.length - 1));
    if (show) {
      const lay = layoutHand(oh.filter(c => c >= 0));
      const st = Math.min(ow * .62, (W - 16 - ow) / Math.max(1, lay.order.length - 1)), x0 = (W - (ow + st * (lay.order.length - 1))) / 2;
      lay.order.forEach((c, i) => place(c, Math.round(x0 + i * st), 40, 20 + i, false, ow, Math.round(ow * 1.42)));
    } else oh.forEach((_, i) => place(OPP + i, Math.round((W - (ow + oStep * (oh.length - 1))) / 2 + i * oStep), 44, 20 + i, true, ow, Math.round(ow * 1.42)));
    labOpp.style.cssText = 'left:0;right:0;top:' + (44 + Math.round(ow * 1.42) + 3) + 'px;text-align:center';
    labOpp.textContent = show ? nm(o) + (s.res && s.res.knocker === o ? ' knocked' : '') + ' · ' + (s.res && s.res.knocker === o ? s.res.kDW : s.res && s.res.dDW != null ? s.res.dDW : dwOf(oh.filter(c => c >= 0))) + ' deadwood' : nm(o) + ' · ' + oh.length + ' cards';
    // my hand
    const mh = s.hands[v].filter(c => c >= 0);
    if (!hide && mh.length) {
      const lay = layoutHand(mh), gapN = (lay.groups.length ? lay.groups.length : 0) + (lay.nDead && lay.nMeld ? 0 : 0), gap = 7;
      const total = lay.order.length, st = Math.min(T.cw * .62, (W - 16 - T.cw - gap * Math.max(0, lay.groups.length)) / Math.max(1, total - 1));
      const width = T.cw + st * (total - 1) + gap * lay.groups.length;
      let x = (W - width) / 2, hy = H - T.ch - 14, gi = 0, left = lay.groups[0] || 0;
      lay.order.forEach((c, i) => {
        if (gi < lay.groups.length && left === 0) { gi++; left = lay.groups[gi] || 0; x += gap; }
        place(c, Math.round(x), hy - (sel === c ? 20 : 0), 40 + i, false, 0, 0, T.els[c]._on || dealFlag ? null : { x: sx, y: cy });
        const e = T.els[c]; e.classList.toggle('sel', sel === c); e.classList.toggle('dim', false);
        x += st; left--;
      });
      if (lay.groups.length && gi < lay.groups.length && left === 0) x += 0;
      labMine.style.cssText = 'left:0;right:0;top:' + (hy - 40) + 'px;text-align:center'; labMine.textContent = (s.phase === 'show' ? 'You' : 'Your hand') + (s.phase !== 'show' && !dwOn ? '' : ' · deadwood ' + (s.phase === 'show' && s.res && s.res.knocker === v ? s.res.kDW : lay.dead));
      if (s.phase === 'show' && s.res) labMine.textContent = nm(v) + (s.res.knocker === v ? ' knocked' : '') + ' · ' + (s.res.knocker === v ? s.res.kDW : s.res.dDW) + ' deadwood';
    } else labMine.textContent = '';
    // hand cards and everything else that left the table
    for (let c = 0; c < 64; c++) { const e = T.els[c]; if (!used.has(c) && e._on) { T.hide(c); } }
    if (dealFlag) { T.origin = null; dealFlag = false; }
    chipsPaint(); paintMsg(); buttons(mh);
  }
  const canKnockWith = c => { const rest = s.hands[base()].filter(x => x !== c); return rest.length === 10 && dwOf(rest) <= (s.km == null ? 10 : s.km) && !(s.drewFrom === 'discard' && c === s.drawn); };
  function buttons(mh) {
    const set = (b, label, fn, dis) => { b.style.display = label ? '' : 'none'; b.textContent = label || ''; b.disabled = !!dis; b.className = ''; };
    aBtn.f = bBtn.f = cBtn.f = null;
    const mt = mineTurn();
    set(bA, ''); set(bB, ''); set(bC, '');
    if (s.over) return;
    if (s.phase === 'show') { set(bA, 'Next hand'); bA.className = 'go'; aBtn.f = () => ctx.send({ k: 'next' }); return; }
    if (!mt || hidden()) { set(bA, 'Waiting'); bA.disabled = true; return; }
    if (s.phase === 'first') { set(bA, 'Take ' + (s.disc.length ? RANKS[rank(s.disc[s.disc.length - 1])] : '')); bA.className = 'go'; aBtn.f = () => ctx.send({ k: 'take' }); set(bB, 'Pass'); bBtn.f = () => ctx.send({ k: 'pass' }); }
    else if (s.phase === 'draw') { set(bA, 'Draw deck'); bA.className = 'go'; aBtn.f = () => ctx.send({ k: 'draw', from: 'stock' }); set(bB, 'Take discard'); bBtn.f = () => ctx.send({ k: 'draw', from: 'discard' }); if (hintsOn) { set(bC, 'Hint'); cBtn.f = hint; } }
    else if (s.phase === 'discard') {
      const big = mh.length === 11 && dwOf(mh) === 0;
      set(bA, sel != null ? 'Discard ' + RANKS[rank(sel)] : 'Discard', null, sel == null || (s.drewFrom === 'discard' && sel === s.drawn)); bA.className = 'go'; aBtn.f = () => { const c = sel; sel = null; ctx.send({ k: 'discard', c }); };
      if (big) { set(bB, 'Big gin'); bBtn.f = () => ctx.send({ k: 'knock', c: null }); }
      else { const kn = sel != null && canKnockWith(sel); const gin = kn && dwOf(mh.filter(x => x !== sel)) === 0; set(bB, gin ? 'Gin' : 'Knock', null, !kn); bBtn.f = () => { const c = sel; sel = null; ctx.send({ k: 'knock', c }); }; }
      if (hintsOn) { set(bC, 'Hint'); cBtn.f = hint; }
    }
  }
  const aBtn = () => aBtn.f && aBtn.f(), bBtn = () => bBtn.f && bBtn.f(), cBtn = () => cBtn.f && cBtn.f();
  function hint() {
    const v = base(), a = ai(Object.assign(redact(s, v), { turn: v }), v, 4);
    if (!a) return;
    if (a.k === 'discard' || a.k === 'knock') { sel = a.c; note(a.k === 'knock' ? 'You can knock here' : 'Try discarding this one', 2200); }
    else if (a.k === 'draw') { note(a.from === 'discard' ? 'Take the discard' : 'Draw from the deck', 2200); const top = s.disc[s.disc.length - 1]; if (a.from === 'discard' && top != null) T.flash([{ id: top }], 1600, later); else T.flash([{ id: STOCK }], 1600, later); }
    else if (a.k === 'take') note('Take the first card', 2200); else if (a.k === 'pass') note('Pass on it', 2200);
    sync();
  }
  function handCover() {
    if (cover) { cover.remove(); cover = null; }
    if (ctx.me >= 0 || !s || s.over || s.phase === 'show') return;
    if (shown === s.turn) return;
    const need = s.turn;
    cover = mk('div', 'hand-cover', null, root);
    mk('h3', null, 'Pass the device to ' + ctx.name(need), cover);
    mk('button', null, 'Show my hand', cover).onclick = () => { shown = need; cover.remove(); cover = null; sync(); };
  }
  function tapCard(id) {
    if (!s || s.over) return;
    if (id === STOCK || (s.disc.length && id === s.disc[s.disc.length - 1] && s.phase !== 'discard')) {
      if (!mineTurn()) return;
      if (s.phase === 'draw') ctx.send({ k: 'draw', from: id === STOCK ? 'stock' : 'discard' });
      else if (s.phase === 'first' && id !== STOCK) ctx.send({ k: 'take' });
      return;
    }
    if (!s.hands[base()].includes(id) || !mineTurn() || s.phase !== 'discard') { if (s.hands[base()].includes(id)) T.shake(id); return; }
    if (s.drewFrom === 'discard' && id === s.drawn) { T.shake(id); note('You cannot throw back the card you just took', 1800); ctx.sfx('bad'); return; }
    if (sel === id) { aBtn(); return; }
    sel = id; ctx.sfx('tap'); sync();
  }
  T.bind({
    grab: id => s && (id === STOCK || s.hands[base()].includes(id) || id === s.disc[s.disc.length - 1]) ? [id] : null,
    canDrag: id => s && mineTurn() && (id === STOCK || id === s.disc[s.disc.length - 1] ? s.phase === 'draw' : s.hands[base()].includes(id) && s.phase === 'discard'),
    tap: tapCard,
    drop: (ids, x, y) => {
      const id = ids[0], H = tbl.clientHeight;
      if (id === STOCK || id === s.disc[s.disc.length - 1]) { if (y > H * .45 && s.phase === 'draw') { ctx.send({ k: 'draw', from: id === STOCK ? 'stock' : 'discard' }); return true; } return false; }
      if (s.phase === 'discard' && y < H * .62 && !(s.drewFrom === 'discard' && id === s.drawn)) { sel = null; ctx.send({ k: 'discard', c: id }); return true; }
      return false;
    }
  }, () => sync(), ctx.sfx);

  function finish() {
    if (reported) return; reported = true;
    const f = s.final, w = f.w;
    ctx.sfx(ctx.me < 0 || w === ctx.me ? 'win' : 'lose');
    const stats = [[nm(0), f.fin[0]], [nm(1), f.fin[1]], ['Hands won', s.won[0] + ' to ' + s.won[1]]];
    let sub = (f.shutout ? 'Shutout. ' : '') + 'Includes game and hand bonuses';
    if (ctx.me >= 0) {
      const st = ctx.save.get('stats', { played: 0, won: 0, best: 0 });
      st.played++; if (w === ctx.me) st.won++; if (f.fin[ctx.me] > st.best) st.best = f.fin[ctx.me];
      ctx.save.set('stats', st); sub += '. Games won ' + st.won + ' of ' + st.played; stats.push(['Best total', st.best]);
    }
    Arcade.ui.report(root, { title: ctx.me < 0 ? ctx.name(w) + ' wins' : w === ctx.me ? 'You win' : nm(w) + ' wins', sub, series: [0, 1].map(p => ({ name: nm(p), color: ['#3b6ea8', '#c4503e'][p], data: s.hist[p] })), xLabel: 'Hand', yLabel: 'Score', stats });
  }
  ctx.onState((next) => {
    prev = s; s = next;
    if (!prev || prev.round !== s.round) { sel = null; dealFlag = true; }
    if (prev && (prev.turn !== s.turn || prev.phase !== s.phase)) { if (ctx.me < 0) shown = -1; if (prev.phase !== 'discard' || s.phase !== 'discard') sel = null; }
    if (prev && prev.phase !== s.phase) {
      if (s.phase === 'discard') ctx.sfx(prev.phase === 'draw' && s.drewFrom === 'stock' ? 'flip' : 'deal');
      if (prev.phase === 'discard' && s.phase === 'draw') ctx.sfx('place');
      if (s.phase === 'show') ctx.sfx(s.res && s.res.winner != null && (ctx.me < 0 || s.res.winner === ctx.me) ? 'good' : 'bad');
    }
    if (prev && prev.phase === 'first' && s.phase === 'draw') note('Both passed. The deck is next.', 1800);
    if (prev && s.phase !== 'show' && s.phase !== 'over' && prev.turn !== s.turn && prev.phase === 'discard' && s.phase === 'draw') {
      const top = s.disc[s.disc.length - 1], o = 1 - base();
      if (prev.turn === o && prev.drewFrom === 'discard') note(nm(o) + ' took the ' + cardName(prev.drawn), 2200);
    }
    handCover();
    sync();
    if (s.over) later(finish, 2200);
  });
  ctx.onResize(() => { if (!dead) sync(); });
  const how = Arcade.ui.howTo(root, { title: 'Gin Rummy', key: 'gin-rummy', steps: ['Make sets (three or four of a kind) and runs (three or more in a row of one suit). Aces are low. Cards that are not in a meld are deadwood.', 'Each turn, draw from the deck or take the top discard, then throw one card away. You cannot throw back the card you just took.', 'Knock when your deadwood is 10 or less. Gin means no deadwood and scores a bonus. If the other player has less or equal deadwood, they undercut you.'] });
  return { destroy() { dead = true; timers.forEach(clearTimeout); how.close(); root.remove(); } };
}

function cover() { return coverSVG([13 + 0, 13 + 1, 13 + 2, 13 * 3 + 0, 12], '#faf8f3'); }

Arcade.register({
  id: 'gin-rummy', title: 'Gin Rummy', tagline: 'Make melds, knock before they do.',
  how: 'Two players, ten cards each. Draw and discard to make sets and runs. Knock when your leftover cards are worth 10 or less, or go gin with none left. Lowest deadwood scores the difference, and an undercut scores extra.',
  colors: ['#3b6ea8', '#13294a'], kind: 'turn', cat: 'cards', look: 'paper', players: { min: 2, max: 2 }, modes: ['ai', 'local', 'party'], pace: 900,
  options: [{ id: 'goal', label: 'Play to', hint: 'The game ends when a player reaches this score.', type: 'select', choices: [{ v: 50, label: '50 points' }, { v: 100, label: '100 points' }, { v: 150, label: '150 points' }], default: 100 },
    { id: 'knock', label: 'Knocking', hint: 'Standard lets you knock with 10 or less unmatched points. Gin only needs a perfect hand.', type: 'select', choices: [{ v: 'standard', label: 'Standard (10 or less)' }, { v: 'gin', label: 'Gin only' }], default: 'standard' },
    { id: 'under', label: 'Undercut bonus', hint: 'Extra points when the other player beats a knock.', type: 'select', choices: [{ v: 25, label: '25 points' }, { v: 10, label: '10 points' }], default: 25 },
    { id: 'deadwood', label: 'Show my deadwood count', hint: 'Shows the points in your cards that are not in a set or run.', type: 'toggle', default: true },
    { id: 'hints', label: 'Show the Hint button', hint: 'Turn off to play without any help.', type: 'toggle', default: true },
    { id: 'sound', label: 'Sound effects', hint: 'Turn the sounds off or on.', type: 'toggle', default: true }],
  init, action, ai, redact, result, cover, mount,
  _: { best, dwOf, candidates, layoff, scoreHand, val }
});
})();
