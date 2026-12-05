(function () {
'use strict';
const SIZES = [3, 5, 7];
// B x B boxes. Lines 0..NH-1 are horizontal (row*B+col), the rest vertical (row*D+col).
let B, D, NH, NL, NB, BOXES_OF;
const FIXED = ['#2dd4bf', '#fb7185', '#fbbf24', '#a78bfa'];
function sides(bi) {
  const r = Math.floor(bi / B), c = bi % B;
  return [r * B + c, (r + 1) * B + c, NH + r * D + c, NH + r * D + c + 1];
}
function setSize(n) {
  if (n === B) return;
  B = n; D = B + 1; NH = D * B; NL = NH * 2; NB = B * B;
  BOXES_OF = [];
  for (let l = 0; l < NL; l++) BOXES_OF.push([]);
  for (let bi = 0; bi < NB; bi++) for (const l of sides(bi)) BOXES_OF[l].push(bi);
}
setSize(5);
const sizeOf = s => SIZES.indexOf(+s.size) >= 0 ? +s.size : 5;
function sideCount(l, bi) { let n = 0; for (const x of sides(bi)) if (l[x] >= 0) n++; return n; }
function lineGeom(l) { // in viewBox units: dots at M + 100*k
  const M = 50;
  if (l < NH) { const r = Math.floor(l / B), c = l % B; return { x1: M + c * 100, y1: M + r * 100, x2: M + c * 100 + 100, y2: M + r * 100, h: true }; }
  const v = l - NH, r = Math.floor(v / D), c = v % D;
  return { x1: M + c * 100, y1: M + r * 100, x2: M + c * 100, y2: M + r * 100 + 100, h: false };
}
const rpick = a => a[Math.floor(Math.random() * a.length)];
function missingLine(l, bi) { for (const x of sides(bi)) if (l[x] < 0) return x; return -1; }
// boxes the next player would grab greedily after line x is drawn
function gift(l, x) {
  const c = l.slice(); c[x] = 1; let n = 0, again = true;
  for (const bi of BOXES_OF[x]) if (sideCount(c, bi) === 4) n++;
  if (n) return -1;
  while (again) {
    again = false;
    for (let bi = 0; bi < NB; bi++) if (sideCount(c, bi) === 3) { const m = missingLine(c, bi); c[m] = 1; again = true; for (const o of BOXES_OF[m]) if (sideCount(c, o) === 4) n++; break; }
  }
  return n;
}
// chain end with two boxes left: returns the line that hands both over (double-deal), or -1
function doubleDeal(s) {
  const l = s.l, cap = [];
  for (let bi = 0; bi < NB; bi++) if (s.bx[bi] < 0 && sideCount(l, bi) === 3) cap.push(bi);
  if (cap.length !== 1) return -1;
  const A = cap[0], m = missingLine(l, A);
  for (const B of BOXES_OF[m]) {
    if (B === A || s.bx[B] >= 0 || sideCount(l, B) !== 2) continue;
    const y = sides(B).find(x => l[x] < 0 && x !== m);
    if (y === undefined) continue;
    if (BOXES_OF[y].some(o => o !== B && s.bx[o] < 0 && sideCount(l, o) >= 2)) continue;
    return y;
  }
  return -1;
}
const LV = { 1: { take: 0.5, safe: 0.2 }, 2: { take: 1, safe: 0.65 }, 3: { take: 1, safe: 1, gift: 0 }, 4: { take: 1, safe: 1, gift: 1 }, 5: { take: 1, safe: 1, gift: 1, dd: 1 } };
function aiMove(s, p, diff) {
  setSize(sizeOf(s));
  const lv = LV[diff] || LV[3];
  const free = [];
  for (let l = 0; l < NL; l++) if (s.l[l] < 0) free.push(l);
  if (!free.length) return null;
  const takes = free.filter(l => BOXES_OF[l].some(bi => sideCount(s.l, bi) === 3));
  const safe = free.filter(l => BOXES_OF[l].every(bi => sideCount(s.l, bi) < 2));
  if (takes.length) {
    if (lv.dd) {
      const y = doubleDeal(s);
      let open = 0; for (let bi = 0; bi < NB; bi++) if (s.bx[bi] < 0) open++;
      if (y >= 0 && open - 2 >= 4 && !safe.length) return { l: y };
    }
    if (Math.random() < lv.take) return { l: rpick(takes) };
    return { l: rpick(free) };
  }
  if (safe.length && Math.random() < lv.safe) return { l: rpick(safe) };
  if (lv.gift) {
    let best = 99, pool = [];
    for (const l of free) { const g = gift(s.l, l); if (g < best) { best = g; pool = [l]; } else if (g === best) pool.push(l); }
    return { l: rpick(pool) };
  }
  if (lv.gift === 0) {
    let best = 99, pool = [];
    for (const l of free) {
      const g = BOXES_OF[l].filter(bi => sideCount(s.l, bi) === 2).length;
      if (g < best) { best = g; pool = [l]; } else if (g === best) pool.push(l);
    }
    return { l: rpick(pool) };
  }
  return { l: rpick(free) };
}

const CSS = `
.g-dots-and-boxes{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;width:100%;height:100%;padding:8px;box-sizing:border-box;user-select:none;-webkit-user-select:none;touch-action:manipulation;color:#e8ecf8}
.g-dots-and-boxes .db-bar{display:flex;flex-wrap:wrap;gap:8px;width:100%;max-width:460px}
.g-dots-and-boxes .db-chip{flex:1 1 40%;display:flex;align-items:center;gap:8px;min-width:0;padding:7px 12px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);opacity:.65;transition:opacity .2s ease}
.g-dots-and-boxes .db-chip.on{opacity:1;background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.35);box-shadow:0 4px 18px rgba(0,0,0,.35)}
.g-dots-and-boxes .dot{width:16px;height:16px;border-radius:5px;flex:none;box-shadow:inset 0 -2px 3px rgba(0,0,0,.3),inset 0 2px 2px rgba(255,255,255,.45)}
.g-dots-and-boxes .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;font-size:14px}
.g-dots-and-boxes .you{font-size:10px;letter-spacing:.08em;text-transform:uppercase;padding:2px 6px;border-radius:6px;background:rgba(255,255,255,.16);flex:none}
.g-dots-and-boxes .sc{margin-left:auto;font-weight:800;font-size:20px;font-variant-numeric:tabular-nums}
.g-dots-and-boxes .sc.pop{animation:dbpop .35s ease}
.g-dots-and-boxes .msg{font-size:15px;font-weight:600;min-height:20px;text-align:center}
.g-dots-and-boxes .pad{flex:none;border-radius:22px;background:linear-gradient(160deg,#10263a,#0a1826);box-shadow:0 18px 34px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.1);padding:2%;box-sizing:border-box}
.g-dots-and-boxes svg{display:block;width:100%;height:100%;overflow:visible}
.g-dots-and-boxes .hit:focus{outline:none}
.g-dots-and-boxes .base{stroke:rgba(255,255,255,.1);stroke-width:7;stroke-linecap:round}
.g-dots-and-boxes .ln{stroke-width:12;stroke-linecap:round;stroke-dasharray:100;stroke-dashoffset:0;}
.g-dots-and-boxes .ln.draw{animation:dbdraw .26s ease-out}
.g-dots-and-boxes .ln.hov{stroke-width:11;opacity:.5}
.g-dots-and-boxes .hit{fill:transparent;cursor:pointer}
.g-dots-and-boxes .hit.done{cursor:default}
.g-dots-and-boxes .bx{transform-box:fill-box;transform-origin:center}
.g-dots-and-boxes .bx.fill{animation:dbfill .38s cubic-bezier(.2,1.4,.4,1)}
.g-dots-and-boxes .pt{fill:#dfe9f5}
.g-dots-and-boxes .pt.sh{stroke:rgba(0,0,0,.45);stroke-width:3}
.g-dots-and-boxes .lastring{fill:none;stroke:#fff;stroke-width:3;stroke-linecap:round;opacity:.0}
.g-dots-and-boxes .shake{animation:dbshake .25s ease}
@keyframes dbdraw{from{stroke-dashoffset:100;opacity:.4}to{stroke-dashoffset:0;opacity:1}}
@keyframes dbfill{from{transform:scale(.2);opacity:0}to{transform:scale(1);opacity:1}}
@keyframes dbpop{0%{transform:scale(1)}40%{transform:scale(1.35)}100%{transform:scale(1)}}
@keyframes dbshake{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
/* short, wide screens (phone sideways): players and status on the left, board on the right */
.g-dots-and-boxes.side{display:grid;grid-template-columns:190px auto;grid-template-rows:1fr auto auto auto 1fr;justify-content:center;column-gap:12px;row-gap:6px;padding:4px}
.g-dots-and-boxes.side>.db-bar{grid-column:1;grid-row:2;flex-direction:column;flex-wrap:nowrap}
.g-dots-and-boxes.side>.msg{grid-column:1;grid-row:3}
.g-dots-and-boxes.side>.rule{grid-column:1;grid-row:4;text-align:center}
.g-dots-and-boxes.side>.pad{grid-column:2;grid-row:1/-1;align-self:center}
`;
if (typeof Arcade !== 'undefined' && Arcade.css) Arcade.css(CSS);

const NSV = 'http://www.w3.org/2000/svg';
function mk(tag, cls, txt, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; }
function sv(tag, attrs, parent) { const e = document.createElementNS(NSV, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
function rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(x => x + x).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function cdist(a, b) { const x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); }
function pick(players, fixed, bg) {
  const cols = players.map(p => p && p.color);
  if (cols.some(c => typeof c !== 'string' || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c))) return fixed.slice();
  for (let i = 0; i < cols.length; i++) for (let j = i + 1; j < cols.length; j++) if (cdist(cols[i], cols[j]) < 100) return fixed.slice();
  if (cols.some(c => cdist(c, bg) < 110)) return fixed.slice();
  return cols;
}

function mount(host, ctx) {
  const np = Math.min(4, Math.max(2, ctx.players.length));
  const size = SIZES.indexOf(+(ctx.opts && ctx.opts.size)) >= 0 ? +ctx.opts.size : 5;
  setSize(size);
  const nl = NL, nb = NB;
  const col = pick(ctx.players.slice(0, np), FIXED, '#0d1b2b');
  const root = mk('div', 'g-dots-and-boxes', null, host);
  const bar = mk('div', 'db-bar', null, root);
  const chips = [];
  for (let i = 0; i < np; i++) {
    const c = mk('div', 'db-chip', null, bar), d = mk('span', 'dot', null, c);
    d.style.background = col[i];
    mk('span', 'nm', ctx.name(i), c);
    if (ctx.me === i) mk('span', 'you', 'You', c);
    chips.push({ c, sc: mk('span', 'sc', '0', c) });
  }
  const msg = mk('div', 'msg', '', root);
  const pad = mk('div', 'pad', null, root);
  const svg = sv('svg', { viewBox: '-4 -4 ' + (size * 100 + 108) + ' ' + (size * 100 + 108) }, pad);
  const defs = sv('defs', {}, svg);
  col.forEach((c, i) => {
    const g = sv('linearGradient', { id: 'dbg' + i, x1: 0, y1: 0, x2: 1, y2: 1 }, defs);
    sv('stop', { offset: 0, 'stop-color': c, 'stop-opacity': .95 }, g); sv('stop', { offset: 1, 'stop-color': c, 'stop-opacity': .6 }, g);
  });
  const gb = sv('g', {}, svg), gl = sv('g', {}, svg), gd = sv('g', {}, svg), gh = sv('g', {}, svg);
  const boxes = [], lines = [], hits = [];
  for (let bi = 0; bi < nb; bi++) {
    const r = Math.floor(bi / size), c = bi % size;
    boxes.push(sv('rect', { class: 'bx', x: 50 + c * 100 + 8, y: 50 + r * 100 + 8, width: 84, height: 84, rx: 12, fill: 'none', opacity: 0 }, gb));
  }
  for (let l = 0; l < nl; l++) {
    const g = lineGeom(l);
    sv('line', { class: 'base', x1: g.x1, y1: g.y1, x2: g.x2, y2: g.y2 }, gl);
    lines.push(sv('line', { class: 'ln', x1: g.x1, y1: g.y1, x2: g.x2, y2: g.y2, pathLength: 100, opacity: 0 }, gl));
  }
  for (let r = 0; r <= size; r++) for (let c = 0; c <= size; c++) sv('circle', { class: 'pt sh', cx: 50 + c * 100, cy: 50 + r * 100, r: 9 }, gd);
  // each line owns the diamond between its two dots and the two box centres, so the whole board is tappable with no overlap
  for (let l = 0; l < nl; l++) {
    const g = lineGeom(l), mx = (g.x1 + g.x2) / 2, my = (g.y1 + g.y2) / 2;
    const pts = g.h ? [[g.x1, g.y1], [mx, my - 50], [g.x2, g.y2], [mx, my + 50]] : [[g.x1, g.y1], [mx + 50, my], [g.x2, g.y2], [mx - 50, my]];
    const h = sv('polygon', { class: 'hit', points: pts.map(p => p.join(',')).join(' ') }, gh);
    hits.push(h);
    h.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hover(l); });
    h.addEventListener('pointerleave', () => hover(-1));
    h.addEventListener('click', () => tap(l));
  }
  let cur = null, R = null, lastN = -1, first = true, dead = false, hov = -1;
  const timers = [], filled = new Set();
  const later = (fn, ms) => { timers.push(setTimeout(() => { if (!dead) fn(); }, ms)); };
  function layout() {
    const side = ctx.size.h < 480 && ctx.size.w > ctx.size.h * 1.4;
    root.classList.toggle('side', side);
    const s = Math.max(200, Math.floor(side ? Math.min(ctx.size.w - 220, ctx.size.h - 12) : Math.min(ctx.size.w - 12, ctx.size.h - (np > 2 ? 150 : 100), 640)));
    pad.style.width = pad.style.height = s + 'px';
  }
  function hover(l) {
    if (hov >= 0 && lines[hov] && cur && cur.l[hov] < 0) { lines[hov].classList.remove('hov'); lines[hov].setAttribute('opacity', 0); }
    hov = -1;
    if (l < 0 || !cur || R || cur.l[l] >= 0 || !ctx.isMine(cur.turn)) return;
    hov = l; const e = lines[l]; e.setAttribute('stroke', col[cur.turn]); e.setAttribute('opacity', .5); e.classList.add('hov');
  }
  function tap(l) {
    if (!cur || R || !ctx.isMine(cur.turn)) return;
    if (cur.l[l] >= 0) { ctx.sfx('bad'); pad.classList.remove('shake'); void pad.offsetWidth; pad.classList.add('shake'); return; }
    ctx.sfx('tap'); ctx.send({ l });
  }
  function onState(s) {
    setSize(size);
    cur = s;
    const animate = !first && s.n === lastN + 1;
    first = false; lastN = s.n;
    R = G.result(s);
    if (hov >= 0) { lines[hov].classList.remove('hov'); hov = -1; }
    let got = 0;
    for (let l = 0; l < nl; l++) {
      const e = lines[l], v = s.l[l];
      if (v < 0) { e.setAttribute('opacity', 0); e.classList.remove('draw', 'hov'); e.removeAttribute('stroke'); hits[l].classList.remove('done'); continue; }
      hits[l].classList.add('done');
      if (e.getAttribute('stroke') !== col[v] || e.getAttribute('opacity') !== '1') {
        e.setAttribute('stroke', col[v]); e.setAttribute('opacity', 1); e.classList.remove('hov');
        if (animate && l === s.last) { e.classList.remove('draw'); void e.getBoundingClientRect(); e.classList.add('draw'); }
      }
    }
    for (let bi = 0; bi < nb; bi++) {
      const o = s.bx[bi], e = boxes[bi];
      if (o < 0) { e.setAttribute('opacity', 0); e.classList.remove('fill'); filled.delete(bi); continue; }
      if (!filled.has(bi)) {
        filled.add(bi); e.setAttribute('fill', 'url(#dbg' + o + ')'); e.setAttribute('opacity', 1);
        if (animate) { got++; e.classList.remove('fill'); void e.getBoundingClientRect(); e.classList.add('fill'); }
      }
    }
    if (animate) ctx.sfx(got ? 'good' : 'place');
    chips.forEach((ch, i) => {
      const t = String(s.sc[i]);
      if (ch.sc.textContent !== t) { ch.sc.textContent = t; if (animate) { ch.sc.classList.remove('pop'); void ch.sc.offsetWidth; ch.sc.classList.add('pop'); } }
      ch.c.classList.toggle('on', !R && s.turn === i);
    });
    if (R) msg.textContent = R.text;
    else if (ctx.me >= 0) msg.textContent = s.turn === ctx.me ? (s.lastBox ? 'You closed a box. Go again' : 'Your turn') : ctx.name(s.turn) + "'s turn";
    else msg.textContent = ctx.name(s.turn) + "'s turn";
    if (R && animate) later(() => ctx.sfx('win'), 500);
  }
  layout();
  ctx.onResize(() => { if (!dead) layout(); });
  ctx.onState(onState);
  return { destroy() { dead = true; timers.forEach(clearTimeout); root.remove(); } };
}

function cover() {
  const T = '#2dd4bf', C = '#fb7185', M = 56, S = 80;
  let o = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>' +
    '<radialGradient id="bg" cx=".5" cy=".2" r="1"><stop offset="0" stop-color="#14566a"/><stop offset="1" stop-color="#071a2b"/></radialGradient>' +
    '<linearGradient id="tb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7cf0df"/><stop offset="1" stop-color="#0f9f8e"/></linearGradient>' +
    '<linearGradient id="cb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb0bb"/><stop offset="1" stop-color="#e0415b"/></linearGradient>' +
    '<radialGradient id="dt" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#9fb6cc"/></radialGradient>' +
    '<filter id="bl"><feGaussianBlur stdDeviation="5"/></filter></defs>' +
    '<rect width="512" height="512" fill="url(#bg)"/>' +
    '<rect x="26" y="26" width="460" height="460" rx="34" fill="#000" opacity=".28"/><rect x="26" y="26" width="460" height="460" rx="34" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="2"/>';
  const own = { 6: 't', 7: 't', 12: 't', 8: 'c', 13: 'c', 18: 'c', 16: 't', 17: 'c', 11: 't', 2: 'c', 20: 't', 21: 'c' }; // box index -> owner
  const pt = (r, c) => [M + c * S, M + r * S];
  const drawn = new Set(), segs = [];
  const seg = (a, b, col) => { const k = a + '-' + b; if (drawn.has(k)) return; drawn.add(k); segs.push([a, b, col]); };
  for (const bi in own) {
    const r = Math.floor(bi / 5), c = bi % 5, col = own[bi] === 't' ? T : C;
    o += '<rect x="' + (M + c * S + 7) + '" y="' + (M + r * S + 7) + '" width="' + (S - 14) + '" height="' + (S - 14) + '" rx="11" fill="url(#' + (own[bi] === 't' ? 'tb' : 'cb') + ')"/>' +
      '<rect x="' + (M + c * S + 12) + '" y="' + (M + r * S + 11) + '" width="' + (S - 24) + '" height="14" rx="7" fill="#fff" opacity=".22"/>';
    seg('h' + r + c, 'a', col); seg('h' + (r + 1) + c, 'a', col); seg('v' + r + c, 'a', col); seg('v' + r + (c + 1), 'a', col);
  }
  for (let r = 0; r < 6; r++) for (let c = 0; c < 5; c++) o += '<line x1="' + (M + c * S) + '" y1="' + (M + r * S) + '" x2="' + (M + c * S + S) + '" y2="' + (M + r * S) + '" stroke="#fff" stroke-opacity=".1" stroke-width="6" stroke-linecap="round"/>';
  for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) o += '<line x1="' + (M + c * S) + '" y1="' + (M + r * S) + '" x2="' + (M + c * S) + '" y2="' + (M + r * S + S) + '" stroke="#fff" stroke-opacity=".1" stroke-width="6" stroke-linecap="round"/>';
  for (const [a, , col] of segs) {
    const h = a[0] === 'h', r = +a[1], c = +a[2];
    const x1 = M + c * S, y1 = M + r * S, x2 = h ? x1 + S : x1, y2 = h ? y1 : y1 + S;
    o += '<line x1="' + x1 + '" y1="' + (y1 + 3) + '" x2="' + x2 + '" y2="' + (y2 + 3) + '" stroke="#000" stroke-opacity=".35" stroke-width="11" stroke-linecap="round"/>' +
      '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + col + '" stroke-width="10" stroke-linecap="round"/>' +
      '<line x1="' + x1 + '" y1="' + (y1 - 2) + '" x2="' + x2 + '" y2="' + (y2 - 2) + '" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>';
  }
  for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) o += '<circle cx="' + (M + c * S) + '" cy="' + (M + r * S + 2) + '" r="10" fill="#000" opacity=".35"/><circle cx="' + (M + c * S) + '" cy="' + (M + r * S) + '" r="9.5" fill="url(#dt)"/>';
  return o + '</svg>';
}

const G = {
  id: 'dots-and-boxes', title: 'Dots and Boxes', tagline: 'Close boxes. Claim the grid.',
  how: 'Take turns drawing one line between two neighboring dots. Draw the fourth side of a box to claim it and go again. When all lines are drawn, the player with the most boxes wins.',
  colors: ['#14b8a6', '#0b3b46'], kind: 'turn', cat: 'classic', players: { min: 2, max: 4 }, modes: ['ai', 'local', 'party'],
  options: [{ id: 'size', label: 'Grid', type: 'select', choices: [{ v: 3, label: '3 x 3 boxes' }, { v: 5, label: '5 x 5 boxes' }, { v: 7, label: '7 x 7 boxes' }], default: 5 }],
  cover, mount,
  init(players, opts) {
    const size = SIZES.indexOf(+(opts && opts.size)) >= 0 ? +opts.size : 5;
    setSize(size);
    const np = Math.min(4, Math.max(2, players.length));
    return { size, l: Array(NL).fill(-1), bx: Array(NB).fill(-1), sc: Array(np).fill(0), turn: 0, np, n: 0, last: -1, lastBox: 0, over: false, nm: players.slice(0, np).map(p => String(p.name || 'Player')) };
  },
  action(s, p, a) {
    if (!a || s.over || p !== s.turn) return null;
    const l = a.l;
    setSize(sizeOf(s));
    if (!Number.isInteger(l) || l < 0 || l >= NL || s.l[l] >= 0) return null;
    s.l[l] = p; s.n++; s.last = l;
    let got = 0;
    for (const bi of BOXES_OF[l]) if (s.bx[bi] < 0 && sideCount(s.l, bi) === 4) { s.bx[bi] = p; s.sc[p]++; got++; }
    s.lastBox = got;
    if (s.n === NL) s.over = true; else if (!got) s.turn = (p + 1) % s.np;
    return s;
  },
  ai(s, p, diff) { return aiMove(s, p, diff == null ? 3 : diff); },
  result(s) {
    if (!s.over) return null;
    const top = Math.max.apply(null, s.sc), ws = [];
    s.sc.forEach((v, i) => { if (v === top) ws.push(i); });
    const t = s.sc.join(' to ');
    if (ws.length > 1) return { winner: null, draw: true, text: 'Tie, ' + t, scores: s.sc.slice() };
    return { winner: ws[0], draw: false, text: s.nm[ws[0]] + ' wins ' + t, scores: s.sc.slice() };
  }
};
Arcade.register(G);
})();
