/* Hearts: four players, pass three cards, avoid hearts and the queen of spades. Bots fill empty seats, five levels. */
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

const QS = 11, C2 = 40, GO = [0, 1, 3, 2];               // ids; suit order of the sorted hand: spades, hearts, clubs, diamonds
const str = c => rank(c) === 0 ? 13 : rank(c);            // ace is high in this game
const pts = c => suit(c) === 1 ? 1 : c === QS ? 13 : 0;
const DIRS = ['left', 'right', 'across', 'none'];
const sortHand = h => h.sort((a, b) => GO.indexOf(suit(a)) - GO.indexOf(suit(b)) || str(a) - str(b));

/* ---------- rules ---------- */
function newHand(s) {
  const d = shuffle(Array.from({ length: 52 }, (_, i) => i), Math.random);
  s.hands = [0, 1, 2, 3].map(p => sortHand(d.slice(p * 13, p * 13 + 13)));
  s.dir = s.noPass ? 3 : s.round % 4; s.passed = [false, false, false, false]; s.give = [null, null, null, null]; s.recv = [null, null, null, null];
  s.trick = []; s.nt = 0; s.broken = false; s.taken = [[], [], [], []];
  s.voids = [[false, false, false, false], [false, false, false, false], [false, false, false, false], [false, false, false, false]];
  if (s.dir === 3) startPlay(s); else { s.phase = 'pass'; nextPasser(s); }
}
function startPlay(s) {
  s.phase = 'play';
  s.turn = s.hands.findIndex(h => h.includes(C2)); s.lead = s.turn;
}
// who should act next while cards are being passed: bots first so they pass while people think
function nextPasser(s) {
  const open = [0, 1, 2, 3].filter(p => !s.passed[p]);
  s.turn = open.find(p => s.bots[p]) != null ? open.find(p => s.bots[p]) : open[0];
}
function legal(s, p) {
  const hand = s.hands[p], t = s.trick;
  if (!t.length) {
    if (s.nt === 0) return hand.includes(C2) ? [C2] : hand.slice();
    if (!s.broken) { const nh = hand.filter(c => suit(c) !== 1); if (nh.length) return nh; }
    return hand.slice();
  }
  const led = suit(t[0].c), follow = hand.filter(c => suit(c) === led);
  if (follow.length) return follow;
  if (s.nt === 0) { const clean = hand.filter(c => !pts(c)); if (clean.length) return clean; }
  return hand.slice();
}
const winnerOf = t => { const led = suit(t[0].c); let w = t[0]; for (const x of t) if (suit(x.c) === led && str(x.c) > str(w.c)) w = x; return w.p; };
function handScores(s) {
  const got = s.taken.map(l => l.reduce((a, c) => a + pts(c), 0));
  const moon = got.findIndex(v => v === 26);
  return { got, moon, add: moon >= 0 ? got.map((_, p) => s.moonSub ? (p === moon ? -26 : 0) : (p === moon ? 0 : 26)) : got };
}
function endHand(s) {
  const r = handScores(s);
  s.scores = s.scores.map((v, p) => v + r.add[p]);
  s.hist.forEach((h, p) => h.push(s.scores[p]));
  s.handEnd = { round: s.round, add: r.add, moon: r.moon, seq: s.seq + 1 };
  const top = Math.max(...s.scores), low = Math.min(...s.scores);
  if (top >= s.goal && s.scores.filter(v => v === low).length === 1) { s.phase = 'over'; s.over = true; return; }
  s.round++; newHand(s);
}
function action(s, p, a) {
  if (!a || s.over || !(p >= 0 && p < 4)) return null;
  if (a.k === 'pass') {
    if (s.phase !== 'pass' || s.passed[p] || !Array.isArray(a.cards) || a.cards.length !== 3) return null;
    const c = a.cards;
    if (new Set(c).size !== 3 || !c.every(x => s.hands[p].includes(x))) return null;
    s.give[p] = c.slice(); s.passed[p] = true; s.seq++;
    if (s.passed.every(Boolean)) {
      const off = [1, 3, 2][s.dir];
      for (let q = 0; q < 4; q++) s.hands[q] = s.hands[q].filter(x => !s.give[q].includes(x));
      for (let q = 0; q < 4; q++) { const to = (q + off) % 4; s.hands[to].push(...s.give[q]); s.recv[to] = s.give[q].slice(); }
      s.hands.forEach(sortHand);
      startPlay(s);
    } else nextPasser(s);
    return s;
  }
  if (a.k === 'play') {
    if (s.phase !== 'play' || p !== s.turn || !legal(s, p).includes(a.c)) return null;
    const c = a.c;
    if (s.trick.length && suit(c) !== suit(s.trick[0].c)) s.voids[p][suit(s.trick[0].c)] = true;
    s.hands[p] = s.hands[p].filter(x => x !== c);
    s.trick.push({ p, c }); s.seq++;
    if (suit(c) === 1) s.broken = true;
    if (s.trick.length < 4) { s.turn = (p + 1) % 4; return s; }
    const w = winnerOf(s.trick);
    s.taken[w].push(...s.trick.map(x => x.c));
    s.last = { cards: s.trick.slice(), winner: w, seq: s.seq };
    s.trick = []; s.nt++;
    if (s.nt === 13) { s.hands = [[], [], [], []]; endHand(s); } else { s.turn = w; s.lead = w; }
    return s;
  }
  return null;
}
function init(players, opts) {
  const o = opts || {};
  const s = { n: 4, round: 0, goal: +o.goal > 0 ? +o.goal : 100, noPass: o.passing === 'none', moonSub: o.moon === 'minus', scores: [0, 0, 0, 0], hist: [[0], [0], [0], [0]], bots: [0, 1, 2, 3].map(i => !!(players[i] && players[i].bot)), seq: 0, over: false, handEnd: null, last: null };
  newHand(s);
  return s;
}
function result(s) {
  if (!s.over) return null;
  const low = Math.min(...s.scores), w = s.scores.indexOf(low);
  return { winner: w, draw: false, text: 'Lowest score wins with ' + low, scores: s.scores.slice() };
}
function redact(s, p) {
  const c = JSON.parse(JSON.stringify(s));
  c.hands = c.hands.map((h, q) => q === p ? h : h.map(() => -1));
  c.give = c.give.map((g, q) => q === p ? g : null);
  c.recv = c.recv.map((g, q) => q === p ? g : null);
  return c;
}

/* ---------- bots ---------- */
const mine = (s, p) => s.hands[p].filter(c => c >= 0);
// everything this seat has no way of knowing is left out of the picture
function seen(s, p) {
  const out = new Set(mine(s, p));
  s.taken.forEach(l => l.forEach(c => out.add(c)));
  s.trick.forEach(x => out.add(x.c));
  return out;
}
function passScore(h, c, lvl) {
  const sc = suit(c), cnt = h.filter(x => suit(x) === sc).length, hasQ = h.includes(QS);
  let v = str(c);
  if (c === QS) return cnt >= 5 && lvl >= 4 ? 8 : 100;
  if (sc === 0 && str(c) >= 12 && !hasQ && lvl >= 3) v += cnt <= 4 ? 45 : 0;
  if (sc === 0 && str(c) >= 12 && hasQ) v += 20;
  if (sc === 1) v += str(c) >= 10 ? 38 : (lvl >= 4 && cnt <= 2 ? 4 : -6);
  if (sc !== 1 && str(c) >= 12) v += 20;
  if (lvl >= 4 && sc !== 1 && sc !== 0 && cnt <= 2) v += 14 * (3 - cnt);
  if (c === C2 && lvl >= 4) v -= 6;
  return v;
}
function aiPass(s, p, lvl) {
  const h = mine(s, p);
  if (lvl === 1) return shuffle(h.slice(), Math.random).slice(0, 3);
  if (lvl === 2) return h.slice().sort((a, b) => str(b) - str(a)).slice(0, 3);
  return h.slice().sort((a, b) => passScore(h, b, lvl) - passScore(h, a, lvl)).slice(0, 3);
}
// quick policy used by the middle levels and inside the expert's look-ahead
function policy(sim, p, ok) {
  const hand = sim.hands[p], t = sim.trick;
  let L = ok(sim, p);
  if (L.length === 1) return L[0];
  if (!t.length) {
    const nh = L.filter(c => suit(c) !== 1), pool = nh.length ? nh : L;
    // lead the lowest card, but keep spades down while holding the queen
    let best = pool[0], bv = 1e9;
    for (const c of pool) {
      let v = str(c);
      if (suit(c) === 0 && (hand.includes(QS) || str(c) >= 12) && !sim.qsGone) v += 30;
      if (v < bv) { bv = v; best = c; }
    }
    return best;
  }
  const led = suit(t[0].c), follow = L.filter(c => suit(c) === led);
  if (follow.length) {
    let w = t[0].c; for (const x of t) if (suit(x.c) === led && str(x.c) > str(w)) w = x.c;
    const ducks = follow.filter(c => str(c) < str(w)), points = t.some(x => pts(x.c) > 0), last = t.length === 3;
    if (ducks.length) return ducks.reduce((a, b) => str(b) > str(a) ? b : a);
    // forced to win: with points in it or someone still to play take it cheaply, else throw the highest
    if (points || !last) return follow.reduce((a, b) => str(b) < str(a) ? b : a);
    return follow.reduce((a, b) => str(b) > str(a) ? b : a);
  }
  if (L.includes(QS)) return QS;
  const hearts = L.filter(c => suit(c) === 1);
  if (hearts.length) return hearts.reduce((a, b) => str(b) > str(a) ? b : a);
  return L.reduce((a, b) => str(b) > str(a) ? b : a);
}
const okLegal = (sim, p) => {
  const hand = sim.hands[p], t = sim.trick;
  if (!t.length) {
    if (sim.nt === 0) return hand.includes(C2) ? [C2] : hand;
    if (!sim.broken) { const nh = hand.filter(c => suit(c) !== 1); if (nh.length) return nh; }
    return hand;
  }
  const led = suit(t[0].c), f = hand.filter(c => suit(c) === led);
  if (f.length) return f;
  if (sim.nt === 0) { const clean = hand.filter(c => !pts(c)); if (clean.length) return clean; }
  return hand;
};
function simFrom(s, p, hands) {
  return { hands, trick: s.trick.map(x => ({ p: x.p, c: x.c })), nt: s.nt, broken: s.broken, got: s.taken.map(l => l.reduce((a, c) => a + pts(c), 0)), turn: s.turn, qsGone: s.taken.some(l => l.includes(QS)) || s.trick.some(x => x.c === QS), tk: s.taken.map(l => l.length / 4) };
}
function simPlay(sim, p, c) {
  sim.hands[p] = sim.hands[p].filter(x => x !== c);
  sim.trick.push({ p, c });
  if (suit(c) === 1) sim.broken = true;
  if (c === QS) sim.qsGone = true;
  if (sim.trick.length < 4) { sim.turn = (p + 1) % 4; return; }
  const w = winnerOf(sim.trick);
  sim.got[w] += sim.trick.reduce((a, x) => a + pts(x.c), 0); sim.tk[w]++;
  sim.trick = []; sim.nt++; sim.turn = w;
}
function rollout(sim) {
  while (sim.hands.some(h => h.length) || sim.trick.length) { const p = sim.turn; if (!sim.hands[p].length) { sim.turn = (p + 1) % 4; continue; } simPlay(sim, p, policy(sim, p, okLegal)); }
  const moon = sim.got.findIndex(v => v === 26);
  return moon >= 0 ? sim.got.map((_, i) => i === moon ? 0 : 26) : sim.got;
}
function sample(s, p, unseen) {
  const need = [0, 1, 2, 3].map(q => q === p ? 0 : s.hands[q].length);
  const pool = shuffle(unseen.slice(), Math.random), hands = [[], [], [], []];
  hands[p] = mine(s, p).slice();
  // cards this seat passed on are known to sit with the receiver until played
  const off = s.dir < 3 ? [1, 3, 2][s.dir] : 0, to = (p + off) % 4;
  if (s.dir < 3 && s.give[p]) for (const c of s.give[p]) { const i = pool.indexOf(c); if (i >= 0 && need[to] > 0) { pool.splice(i, 1); hands[to].push(c); need[to]--; } }
  const rest = [];
  for (const c of pool) {
    const cand = [1, 2, 3].map(k => (p + k) % 4).filter(q => need[q] > 0 && !s.voids[q][suit(c)]);
    if (!cand.length) { rest.push(c); continue; }
    // weight by how many cards a seat still needs
    let tot = 0; cand.forEach(q => tot += need[q]);
    let r = Math.random() * tot, q = cand[0];
    for (const x of cand) { r -= need[x]; if (r <= 0) { q = x; break; } }
    hands[q].push(c); need[q]--;
  }
  for (const c of rest) { const q = [1, 2, 3].map(k => (p + k) % 4).find(x => need[x] > 0); if (q != null) { hands[q].push(c); need[q]--; } }
  return hands;
}
function aiPlay(s, p, lvl) {
  const v = redact(s, p), L = legal(v, p), r = Math.random;
  if (L.length === 1) return L[0];
  if (lvl === 1) return r() < .75 ? L[Math.floor(r() * L.length)] : policy(simFrom(v, p, v.hands.map(h => h.filter(c => c >= 0))), p, okLegal);
  const base = () => policy(simFrom(v, p, v.hands.map((h, q) => q === p ? h.slice() : [])), p, okLegal);
  if (lvl === 2) return r() < .4 ? L[Math.floor(r() * L.length)] : base();
  if (lvl === 3) return r() < .06 ? L[Math.floor(r() * L.length)] : base();
  // levels 4 and 5 count cards and look ahead with sampled deals
  const sn = seen(v, p), unseen = []; for (let c = 0; c < 52; c++) if (!sn.has(c)) unseen.push(c);
  const N = lvl === 5 ? 36 : 5;
  const tot = new Map(L.map(c => [c, 0]));
  for (let k = 0; k < N; k++) {
    const hands = sample(v, p, unseen);
    for (const c of L) {
      const sim = simFrom(v, p, hands.map(h => h.slice()));
      sim.turn = p; simPlay(sim, p, c);
      const res = rollout(sim);
      // my points, and a little for what the others take: a quiet hand beats a lucky one
      tot.set(c, tot.get(c) + res[p] - (lvl === 5 ? .12 : .05) * (res[0] + res[1] + res[2] + res[3] - res[p]) / 3);
    }
  }
  let best = L[0], bv = 1e9;
  for (const c of L) { const x = tot.get(c) + (lvl === 4 ? (Math.random() - .5) * N * 1.2 : 0); if (x < bv) { bv = x; best = c; } }
  return best;
}
function ai(s, p, diff) {
  if (s.over) return null;
  const lvl = Math.max(1, Math.min(5, Math.round(diff || 3)));
  if (s.phase === 'pass') return s.passed[p] || s.turn !== p ? null : { k: 'pass', cards: aiPass(redact(s, p), p, lvl) };
  if (s.phase === 'play' && s.turn === p) return { k: 'play', c: aiPlay(s, p, lvl) };
  return null;
}

/* ---------- view ---------- */
const CSS = CARDCSS('.g-hearts') + `
.g-hearts .hud{padding:6px 8px 4px;gap:4px}
.g-hearts .chip{flex:1;min-width:0;text-align:center;padding:2px 2px 4px;border-bottom:3px solid transparent;transition:border-color .2s}
.g-hearts .chip.turn{border-bottom-color:#1a1a1a}
.g-hearts .chip b{display:block;font:700 20px/1.1 Georgia,serif;color:#1a1a1a}
.g-hearts .chip i{display:block;font-style:normal;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.g-hearts .chip em{display:block;font-style:normal;font-size:11px;color:#6f6b63}
.g-hearts .msg{position:absolute;left:0;right:0;top:8px;text-align:center;font:600 14px system-ui,sans-serif;color:#1a1a1a;z-index:600;pointer-events:none;padding:0 12px}
.g-hearts .msg span{display:inline-block;padding:5px 12px;background:#faf8f3;border:1.5px solid #1a1a1a;border-radius:999px;max-width:100%}
.g-hearts .msg span:empty{display:none}
.g-hearts .hand-cover{position:absolute;inset:0;z-index:800;background:#faf8f3;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;padding:20px}
.g-hearts .hand-cover h3{margin:0;font:700 24px Georgia,serif}
.g-hearts .hand-cover button{min-height:46px;padding:0 24px;border:1.5px solid #1a1a1a;border-radius:999px;background:#1a1a1a;color:#faf8f3;font:600 15px system-ui;cursor:pointer}
.g-hearts .card.up{transform-origin:50% 100%}
`;
Arcade.css(CSS);

function mount(el, ctx) {
  if (ctx.opts && ctx.opts.sound === false) ctx = Object.assign({}, ctx, { sfx() {} });
  const hintsOn = !(ctx.opts && ctx.opts.hints === false), dimOn = !(ctx.opts && ctx.opts.legal === false);
  const root = mk('div', 'g-hearts', null, el), hud = mk('div', 'hud', null, root);
  const tbl = mk('div', 'tbl', null, root), bar = mk('div', 'bar', null, root), msg = mk('div', 'msg', null, tbl), msgT = mk('span', null, '', msg);
  const T = CardTable(tbl, 52, i => i);
  const chips = [0, 1, 2, 3].map(() => { const c = mk('div', 'chip', null, hud); mk('i', null, '', c); mk('b', null, '', c); mk('em', null, '', c); return c; });
  const btn = (label, fn, cls) => { const b = mk('button', cls || null, label, bar); b.type = 'button'; b.onclick = () => { ctx.sfx('tap'); fn(); }; return b; };
  const bHint = btn('Hint', () => hint()), bGo = btn('', () => go(), 'go');
  let s = null, prev = null, sel = [], ghost = [], timers = [], dead = false, cover = null, shown = -1, reported = false, noteUntil = 0, dealFlag = true;
  const later = (fn, ms) => { const t = setTimeout(() => { if (!dead) fn(); }, ms); timers.push(t); return t; };
  const isBot = p => !!(ctx.players[p] && ctx.players[p].bot);
  const nm = p => ctx.me >= 0 && p === ctx.me ? 'You' : ctx.name(p).replace(/^Bot /, '');
  const base = () => ctx.me >= 0 ? ctx.me : (shown >= 0 ? shown : s.turn);       // whose hand is at the bottom
  const slotOf = q => (q - base() + 4) % 4;
  const myTurn = () => !!s && !s.over && s.phase === 'play' && (ctx.me >= 0 ? s.turn === ctx.me : shown === s.turn);
  const canPassNow = () => !!s && s.phase === 'pass' && (ctx.me >= 0 ? !s.passed[ctx.me] : shown >= 0 && shown === s.turn && !s.passed[shown]);
  const geo = () => {
    const W = tbl.clientWidth || ctx.size.w, H = tbl.clientHeight || ctx.size.h - 150;
    T.cw = Math.floor(Math.min(64, W * .165)); T.ch = Math.round(T.cw * 1.42);
    const cx = W / 2, cy = H * .4;
    return { W, H, cx, cy, trick: [
      { x: cx - T.cw / 2, y: cy + T.ch * .08 }, { x: cx - T.cw * 1.55, y: cy - T.ch * .5 }, { x: cx - T.cw / 2, y: cy - T.ch * 1.08 }, { x: cx + T.cw * .55, y: cy - T.ch * .5 }],
      from: [{ x: cx - T.cw / 2, y: H }, { x: -T.cw * 1.5, y: cy - T.ch * .5 }, { x: cx - T.cw / 2, y: -T.ch * 1.5 }, { x: W + T.cw * .5, y: cy - T.ch * .5 }] };
  };
  const reason = c => {
    const L = legal(s, base());
    if (L.includes(c)) return '';
    if (!s.trick.length) return s.nt === 0 ? 'Lead the 2 of clubs' : 'Hearts are not broken yet';
    if (s.hands[base()].some(x => suit(x) === suit(s.trick[0].c))) return 'Follow suit';
    return 'No points on the first trick';
  };
  function note(t, ms) { msgT.textContent = t || ''; noteUntil = Date.now() + (ms || 0); if (ms) later(paintMsg, ms + 30); }
  function paintMsg() {
    if (!s || Date.now() < noteUntil) return;
    let t = '';
    if (s.over) t = 'Game over';
    else if (s.phase === 'pass') {
      const tgt = ctx.me >= 0 ? nm((ctx.me + [1, 3, 2][s.dir]) % 4) : '';
      t = canPassNow() ? 'Pick 3 cards to pass ' + DIRS[s.dir] + (tgt ? ' to ' + tgt : '') : (ctx.me >= 0 && s.passed[ctx.me] ? 'Waiting for the others' : '');
    } else if (s.phase === 'play') t = myTurn() ? (s.nt === 0 && !s.trick.length ? 'You lead the 2 of clubs' : 'Your turn') : nm(s.turn) + ' is thinking';
    msgT.textContent = t;
  }
  function chipsPaint() {
    const b = base(), add = s.phase === 'play' || s.phase === 'pass' ? handScores(s).got : [0, 0, 0, 0];
    for (let k = 0; k < 4; k++) {
      const q = (b + k) % 4, c = chips[k];
      c.classList.toggle('turn', !s.over && s.turn === q);
      c.children[0].textContent = nm(q); c.children[1].textContent = s.scores[q];
      c.children[2].textContent = (add[q] ? '+' + add[q] + ' this hand' : '') + (s.hands[q].length && ctx.me !== q ? (add[q] ? ' · ' : '') + s.hands[q].length + ' cards' : '');
    }
  }
  function handCover() {
    if (cover) { cover.remove(); cover = null; }
    if (ctx.me >= 0 || !s || s.over) return;
    const need = s.turn;
    if (shown === need) return;
    cover = mk('div', 'hand-cover', null, root);
    mk('h3', null, 'Pass the device to ' + ctx.name(need), cover);
    const b = mk('button', null, 'Show my hand', cover); b.onclick = () => { shown = need; cover.remove(); cover = null; sel = []; sync(); };
  }
  function sync() {
    if (!s) return;
    if (dealFlag) { T.k = 0; T.origin = { x: tbl.clientWidth / 2, y: -T.ch * 1.5 }; }
    const G = geo(), v = base(), hand = s.hands[v].filter(c => c >= 0), hidden = ctx.me < 0 && shown !== s.turn;
    const step = Math.min(T.cw * .62, (G.W - 16 - T.cw) / Math.max(1, hand.length - 1)), x0 = (G.W - (T.cw + step * (hand.length - 1))) / 2, hy = G.H - T.ch - 10;
    const L = myTurn() && dimOn ? legal(s, v) : null;
    const inTrick = new Set(s.trick.map(x => x.c)), inGhost = new Set(ghost.map(x => x.c));
    for (let c = 0; c < 52; c++) {
      const e = T.els[c], hi = hand.indexOf(c);
      if (hi >= 0 && !hidden && !inGhost.has(c)) { e._leaving = 0; T.place(c, Math.round(x0 + hi * step), hy - (sel.includes(c) ? 22 : 0), 20 + hi, false); e.classList.toggle('sel', sel.includes(c)); e.classList.toggle('dim', !!L && !L.includes(c)); }
      else if (inTrick.has(c)) { const x = s.trick.find(t => t.c === c), k = s.trick.indexOf(x); T.place(c, G.trick[slotOf(x.p)].x, G.trick[slotOf(x.p)].y, 100 + k, false, G.from[slotOf(x.p)]); e.classList.remove('sel', 'dim'); }
      else if (inGhost.has(c) && ghost.sweeping == null) { const x = ghost.find(t => t.c === c), k = ghost.indexOf(x); T.place(c, G.trick[slotOf(x.p)].x, G.trick[slotOf(x.p)].y, 90 + k, false, G.from[slotOf(x.p)]); e.classList.remove('sel', 'dim'); }
      else if (inGhost.has(c)) { const f = G.from[slotOf(ghost.sweeping)]; T.place(c, f.x, f.y, 90, false); }
      else if (e._on && !e._leaving) { e._leaving = 1; e.classList.remove('sel', 'dim'); T.place(c, T.pos[c].x, -T.ch * 2, 5, false); later(() => { T.hide(c); e._leaving = 0; }, 340); }
    }
    if (dealFlag) { T.origin = null; dealFlag = false; }
    chipsPaint(); paintMsg();
    // buttons
    const pass = canPassNow();
    bGo.style.display = s.over ? 'none' : '';
    bHint.style.display = s.over || hidden || !hintsOn ? 'none' : '';
    if (pass) { bGo.textContent = 'Pass ' + sel.length + ' of 3'; bGo.disabled = sel.length !== 3; }
    else if (myTurn()) { bGo.textContent = sel.length ? 'Play ' + RANKS[rank(sel[0])] : 'Tap a card'; bGo.disabled = !sel.length; }
    else { bGo.textContent = s.phase === 'pass' ? 'Waiting' : 'Not your turn'; bGo.disabled = true; }
    bHint.disabled = !(pass || myTurn());
  }
  function go() {
    if (!s) return;
    if (canPassNow() && sel.length === 3) { const cards = sel.slice(); sel = []; ctx.send({ k: 'pass', cards }); ctx.sfx('place'); }
    else if (myTurn() && sel.length === 1) { const c = sel[0]; sel = []; ctx.send({ k: 'play', c }); }
  }
  function hint() {
    if (!s) return;
    const v = base(), a = ai(redact(s, v), v, 4);
    if (!a) return;
    if (a.k === 'pass') sel = a.cards.slice(); else sel = [a.c];
    sync();
  }
  function tapCard(c) {
    if (!s || s.over) return;
    const v = base();
    if (!s.hands[v].includes(c)) return;
    if (canPassNow()) {
      if (sel.includes(c)) sel = sel.filter(x => x !== c); else if (sel.length < 3) sel.push(c); else { ctx.sfx('bad'); T.shake(c); return; }
      ctx.sfx('tap'); sync(); return;
    }
    if (!myTurn()) { T.shake(c); return; }
    const why = reason(c);
    if (why) { ctx.sfx('bad'); T.shake(c); note(why, 1600); return; }
    if (sel[0] === c) { go(); return; }
    sel = [c]; ctx.sfx('tap'); sync();
  }
  T.bind({
    grab: id => s && s.hands[base()].includes(id) ? [id] : null,
    tap: tapCard,
    drop: (ids, x, y) => {
      const c = ids[0], G = geo();
      if (canPassNow()) { tapCard(c); return false; }
      if (myTurn() && y < G.H - T.ch * 2.1) { if (reason(c)) { note(reason(c), 1600); return false; } sel = [c]; go(); return true; }
      return false;
    }
  }, () => sync(), ctx.sfx);

  function finish() {
    if (reported) return; reported = true;
    const r = result(s), w = r.winner;
    ctx.sfx(ctx.me < 0 || w === ctx.me ? 'win' : 'lose');
    if (ctx.me >= 0) {
      const st = ctx.save.get('stats', { played: 0, won: 0, best: 0 });
      st.played++; if (w === ctx.me) st.won++;
      if (!st.best || s.scores[ctx.me] < st.best) st.best = s.scores[ctx.me];
      ctx.save.set('stats', st);
      Arcade.ui.report(root, { title: w === ctx.me ? 'You win' : nm(w) + ' wins', sub: 'Lowest score wins. Games won ' + st.won + ' of ' + st.played, series: s.scores.map((_, p) => ({ name: nm(p), color: ['#3b6ea8', '#c4503e', '#4d8a5c', '#76589e'][p], data: s.hist[p] })), xLabel: 'Hand', yLabel: 'Score', stats: s.scores.map((v, p) => [nm(p), v]).concat([['Best finish', st.best]]) });
    } else Arcade.ui.report(root, { title: ctx.name(w) + ' wins', sub: 'Lowest score wins', series: s.scores.map((_, p) => ({ name: nm(p), color: ['#3b6ea8', '#c4503e', '#4d8a5c', '#76589e'][p], data: s.hist[p] })), xLabel: 'Hand', yLabel: 'Score', stats: s.scores.map((v, p) => [nm(p), v]) });
  }
  ctx.onState((next, old) => {
    prev = s; s = next;
    const newTrick = s.last && (!prev || !prev.last || prev.last.seq !== s.last.seq) && (!old || true);
    if (!prev || prev.round !== s.round) { sel = []; dealFlag = true; }
    if (s.recv && s.recv[base()] && (!prev || !prev.recv || !prev.recv[base()])) { const got = s.recv[base()]; sel = []; later(() => note('You received ' + got.map(cardName).join(', '), 3200), 100); }
    if (newTrick && prev) {
      // show the last card where it landed, then sweep the trick to whoever took it
      ghost = s.last.cards.map(x => ({ p: x.p, c: x.c })); ghost.sweeping = null;
      const w = s.last.winner;
      later(() => { ghost.sweeping = w; sync(); ctx.sfx('whoosh'); }, 720);
      later(() => { ghost.forEach(x => T.hide(x.c)); ghost = []; sync(); }, 1120);
      if (s.last.cards.some(x => x.c === QS) && w !== undefined) later(() => note(nm(w) + (w === ctx.me ? ' take' : ' takes') + ' the queen of spades', 2400), 700);
    }
    if (s.handEnd && (!prev || !prev.handEnd || prev.handEnd.seq !== s.handEnd.seq) && prev) {
      const h = s.handEnd, line = h.moon >= 0 ? nm(h.moon) + (h.moon === ctx.me ? ' shoot' : ' shoots') + ' the moon' : h.add.map((v, p) => nm(p) + ' ' + v).join(', ');
      later(() => note('Hand ' + (h.round + 1) + ': ' + line, 4200), 1250);
    }
    if (prev && ctx.me >= 0 && prev.hands[base()].length !== s.hands[base()].length) { /* own card left: nothing */ }
    if (ctx.me < 0 && (!prev || prev.turn !== s.turn || prev.phase !== s.phase)) { shown = -1; sel = []; }
    handCover();
    if (prev && s.trick.length > prev.trick.length && s.trick[s.trick.length - 1].p !== ctx.me) ctx.sfx('deal');
    if (prev && s.phase === 'play' && prev.phase === 'pass') ctx.sfx('flip');
    sync();
    if (s.over) later(finish, 1700);
  });
  ctx.onResize(() => { if (!dead) sync(); });
  const how = Arcade.ui.howTo(root, { title: 'Hearts', key: 'hearts', steps: ['Take as few points as you can. Every heart is 1 point and the queen of spades is 13. The lowest score wins when someone reaches the limit.', 'Pass three cards at the start of each hand. Then follow the suit that was led if you can. The highest card of the led suit takes the trick.', 'Hearts cannot be led until one has been played. Taking all 26 points shoots the moon and gives everyone else 26.'] });
  return { destroy() { dead = true; timers.forEach(clearTimeout); how.close(); root.remove(); } };
}

function cover() { return coverSVG([13 + 12, 13 + 11, 13 + 10, 13 + 0, 11], '#faf8f3'); }

Arcade.register({
  id: 'hearts', title: 'Hearts', tagline: 'Dodge the hearts and the queen.',
  how: 'Four players. Pass three cards, then play tricks and follow suit. Every heart costs 1 point and the queen of spades costs 13. Lowest score wins. Take every point in a hand to shoot the moon.',
  colors: ['#c4503e', '#4a1d16'], kind: 'turn', cat: 'cards', look: 'paper', players: { min: 4, max: 4 }, modes: ['ai', 'local', 'party'], pace: 900,
  options: [{ id: 'goal', label: 'Play to', hint: 'The game ends when someone reaches this score.', type: 'select', choices: [{ v: 50, label: '50 points' }, { v: 100, label: '100 points' }, { v: 150, label: '150 points' }], default: 100 },
    { id: 'hints', label: 'Show the Hint button', hint: 'Turn off to play without any help.', type: 'toggle', default: true },
    { id: 'passing', label: 'Card passing', hint: 'Rotate left, right, across and hold, or never pass.', type: 'select', choices: [{ v: 'rotate', label: 'Rotate each hand' }, { v: 'none', label: 'No passing' }], default: 'rotate' },
    { id: 'moon', label: 'Shooting the moon', hint: 'Take every point in a hand: either everyone else gets 26, or you get minus 26.', type: 'select', choices: [{ v: 'plus', label: 'Others get +26' }, { v: 'minus', label: 'You get -26' }], default: 'plus' },
    { id: 'legal', label: 'Dim cards you cannot play', hint: 'Grays out cards that break the rules on your turn.', type: 'toggle', default: true },
    { id: 'sound', label: 'Sound effects', hint: 'Turn the sounds off or on.', type: 'toggle', default: true }],
  init, action, ai, redact, result, cover, mount,
  _: { legal, handScores, newHand, aiPass, aiPlay, winnerOf, pts }
});
})();
