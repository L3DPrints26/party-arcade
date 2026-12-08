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

// procedural textures: tiny inline SVGs, so there are no image files to load
function tex(w, h, body) { return 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '">' + body + '</svg>') + '")'; }
function grain(base, rgb, freq, strength, bias) {
  const f = '<filter id="n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="' + freq + '" numOctaves="3" seed="7" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 ' + rgb[0] + ' 0 0 0 0 ' + rgb[1] + ' 0 0 0 0 ' + rgb[2] + ' ' + strength + ' 0 0 0 ' + bias + '"/></filter>';
  return tex(320, 320, f + '<rect width="320" height="320" fill="' + base + '"/><rect width="320" height="320" filter="url(#n)"/>');
}
const DESK = grain('#5d3c24', [.14, .07, .02], '.004 .07', 2.2, -.7), PAPER = grain('#f7f3e6', [.45, .4, .3], '.6', .55, -.2);
const CSS = `
.g-dots-and-boxes{background:linear-gradient(rgba(10,8,14,.5),rgba(10,8,14,.22) 45%,rgba(10,8,14,.45)),${DESK};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;width:100%;height:100%;padding:8px;box-sizing:border-box;user-select:none;-webkit-user-select:none;touch-action:manipulation;color:#e8ecf8}
.g-dots-and-boxes .db-bar{display:flex;flex-wrap:wrap;gap:8px;width:100%;max-width:460px}
.g-dots-and-boxes .db-chip{flex:1 1 40%;display:flex;align-items:center;gap:8px;min-width:0;padding:7px 12px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);opacity:.65;transition:opacity .2s ease}
.g-dots-and-boxes .db-chip.on{opacity:1;background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.35);box-shadow:0 4px 18px rgba(0,0,0,.35)}
.g-dots-and-boxes .dot{width:16px;height:16px;border-radius:50%;flex:none;border:2px solid #fff}
.g-dots-and-boxes .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;font-size:14px}
.g-dots-and-boxes .you{font-size:10px;letter-spacing:.08em;text-transform:uppercase;padding:2px 6px;border-radius:6px;background:rgba(255,255,255,.16);flex:none}
.g-dots-and-boxes .sc{margin-left:auto;font-weight:800;font-size:20px;font-variant-numeric:tabular-nums}
.g-dots-and-boxes .sc.pop{animation:dbpop .35s ease}
.g-dots-and-boxes .msg{font-size:15px;font-weight:600;min-height:20px;text-align:center}
.g-dots-and-boxes .pad{position:relative;flex:none;border-radius:4px 4px 8px 8px;background:linear-gradient(90deg,transparent 5.2%,rgba(214,70,70,.45) 5.2% 5.55%,transparent 5.55%),repeating-linear-gradient(transparent 0 21px,rgba(70,130,205,.2) 21px 22px),linear-gradient(115deg,rgba(255,255,255,.35),rgba(0,0,0,.07)),${PAPER};box-shadow:0 2px 0 #e3dcc6,0 4px 0 #cbc3aa,1px 6px 0 #ece6d3,0 18px 30px rgba(0,0,0,.55);padding:2.5%;box-sizing:border-box;margin-top:8px}
.g-dots-and-boxes .pad::before{content:"";position:absolute;left:3%;right:3%;top:-9px;height:20px;pointer-events:none;background:radial-gradient(circle at 50% 15px,#3a322a 0 3px,transparent 3.5px) 0 0/22px 20px repeat-x}
.g-dots-and-boxes .pad::after{content:"";position:absolute;left:3%;right:3%;top:-9px;height:16px;pointer-events:none;background:linear-gradient(90deg,transparent 0 8px,#5d636b 8px,#f1f4f7 10.5px,#7c838c 13px,transparent 13px) 0 0/22px 16px repeat-x;border-radius:6px}
.g-dots-and-boxes svg{display:block;width:100%;height:100%;overflow:visible}
.g-dots-and-boxes .hit:focus{outline:none}
.g-dots-and-boxes .base{stroke:rgba(70,70,80,.16);stroke-width:2.5;stroke-linecap:round;stroke-dasharray:3 9;fill:none}
.g-dots-and-boxes .ln{stroke-width:8;stroke-linecap:round;stroke-dasharray:100;stroke-dashoffset:0;fill:none}
.g-dots-and-boxes .ln.draw{animation:dbdraw .26s ease-out}
.g-dots-and-boxes .ln.hov{stroke-width:8;opacity:.5}
.g-dots-and-boxes .hit{fill:transparent;cursor:pointer}
.g-dots-and-boxes .hit.done{cursor:default}
.g-dots-and-boxes .bx{transform-box:fill-box;transform-origin:center}
.g-dots-and-boxes .bx.fill{animation:dbfill .38s cubic-bezier(.2,1.4,.4,1)}
.g-dots-and-boxes .pt{fill:#1f2128}
.g-dots-and-boxes .mark{stroke:#ffe14d;stroke-opacity:.6;stroke-width:24;stroke-linecap:round}
.g-dots-and-boxes .bx text{paint-order:stroke;stroke:#f7f3e6;stroke-width:9;font:700 44px "Segoe Print","Bradley Hand",cursive;text-anchor:middle;dominant-baseline:central}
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
// ballpoint pen colors
const PENS = ['#1c4fb8', '#c62f1f', '#1c7a3a', '#7b3aa8'];
// what a player writes in a box they close: an initial, made unique
function initials(names) {
  const first = names.map(n => { const m = String(n).trim(), num = /(\d+)$/.exec(m); return (m.charAt(0).toUpperCase() || 'P') + (num ? num[1] : ''); });
  return first.map((t, i) => first.indexOf(t) === first.lastIndexOf(t) ? t : t + (i + 1));
}

function mount(host, ctx) {
  const np = Math.min(4, Math.max(2, ctx.players.length));
  const size = SIZES.indexOf(+(ctx.opts && ctx.opts.size)) >= 0 ? +ctx.opts.size : 5;
  setSize(size);
  const nl = NL, nb = NB;
  const col = PENS.slice(0, np);
  const ini = initials(Array.from({ length: np }, (_, i) => ctx.name(i)));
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
  const gb = sv('g', {}, svg), gm = sv('g', {}, svg), gl = sv('g', {}, svg), gd = sv('g', {}, svg), gh = sv('g', {}, svg);
  const boxes = [], lines = [], hits = [];
  // pencil hatching in each player's pen color, used to shade the boxes they close
  const defs = sv('defs', {}, svg);
  col.forEach((c, i) => { const p = sv('pattern', { id: 'dbHatch' + i, width: 11, height: 11, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(' + (38 + i * 31) + ')' }, defs); sv('line', { x1: 2, y1: -1, x2: 2.8, y2: 12, stroke: c, 'stroke-width': 3, 'stroke-linecap': 'round' }, p); });
  // a ruled-by-hand line: a slight bow that is the same every time for the same line
  const wob = (l, k) => ((Math.sin(l * 12.9898 + k * 78.233) * 43758.5453) % 1) * 4.5;
  const stroke = l => { const g = lineGeom(l); return 'M' + (g.x1 + wob(l, 1) * .4) + ' ' + (g.y1 + wob(l, 2) * .4) + 'Q' + ((g.x1 + g.x2) / 2 + wob(l, 3)) + ' ' + ((g.y1 + g.y2) / 2 + wob(l, 4)) + ' ' + (g.x2 + wob(l, 5) * .4) + ' ' + (g.y2 + wob(l, 6) * .4); };
  for (let bi = 0; bi < nb; bi++) {
    const r = Math.floor(bi / size), c = bi % size;
    const g = sv('g', { class: 'bx', opacity: 0 }, gb);
    sv('rect', { x: 50 + c * 100 + 9, y: 50 + r * 100 + 9, width: 82, height: 82, rx: 9, 'fill-opacity': .62 }, g);
    sv('text', { x: 100 + c * 100, y: 100 + r * 100 }, g);
    boxes.push(g);
  }
  for (let l = 0; l < nl; l++) {
    const g = lineGeom(l);
    sv('line', { class: 'base', x1: g.x1, y1: g.y1, x2: g.x2, y2: g.y2 }, gl);
    lines.push(sv('path', { class: 'ln', d: stroke(l), pathLength: 100, opacity: 0 }, gl));
  }
  for (let r = 0; r <= size; r++) for (let c = 0; c <= size; c++) sv('circle', { class: 'pt', cx: 50 + c * 100, cy: 50 + r * 100, r: 9 }, gd);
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
        filled.add(bi); e.firstChild.setAttribute('fill', 'url(#dbHatch' + o + ')'); e.lastChild.setAttribute('fill', col[o]); e.lastChild.textContent = ini[o]; e.setAttribute('opacity', 1);
        if (animate) { got++; e.classList.remove('fill'); void e.getBoundingClientRect(); e.classList.add('fill'); }
      }
    }
    // highlighter under everything the last player drew in their turn
    gm.textContent = '';
    for (const l of s.rec || []) { const g = lineGeom(l); sv('line', { class: 'mark', x1: g.x1, y1: g.y1, x2: g.x2, y2: g.y2 }, gm); }
    if (animate) ctx.sfx(got ? 'good' : 'place');
    chips.forEach((ch, i) => {
      const t = String(s.sc[i]);
      if (ch.sc.textContent !== t) { ch.sc.textContent = t; if (animate) { ch.sc.classList.remove('pop'); void ch.sc.offsetWidth; ch.sc.classList.add('pop'); } }
      ch.c.classList.toggle('on', !R && s.turn === i);
    });
    let note = '';
    if (s.last >= 0 && ctx.me >= 0 && s.by !== ctx.me) note = ctx.name(s.by) + (s.got ? ' took ' + s.got + (s.got === 1 ? ' box' : ' boxes') : ' drew the highlighted line') + '. ';
    if (R) msg.textContent = R.text;
    else if (ctx.me >= 0) msg.textContent = s.turn === ctx.me ? (s.lastBox ? 'You closed a box. Draw again' : note + 'Your turn') : ctx.name(s.turn) + (s.lastBox ? ' closed a box and goes again' : "'s turn");
    else msg.textContent = s.lastBox ? ctx.name(s.turn) + ' closed a box. Draw again' : ctx.name(s.turn) + "'s turn";
    if (R && animate) later(() => ctx.sfx('win'), 500);
  }
  layout();
  ctx.onResize(() => { if (!dead) layout(); });
  ctx.onState(onState);
  return { destroy() { dead = true; timers.forEach(clearTimeout); root.remove(); } };
}

function cover() {
  const X = i => 106 + i * 100;
  let o = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#2f5d62"/><rect x="48" y="52" width="416" height="416" rx="8" fill="#000" opacity=".25"/><rect x="48" y="44" width="416" height="416" rx="8" fill="#f6f1e2"/>';
  const box = (c, r, k, t) => '<rect x="' + (X(c) + 8) + '" y="' + (X(r) + 8) + '" width="84" height="84" fill="' + k + '" opacity=".18"/><path transform="translate(' + (X(c) + 50) + ' ' + (X(r) + 50) + ')" d="' + t + '" fill="none" stroke="' + k + '" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>';
  const ln = (a, b, c, d, k) => '<path d="M' + X(a) + ' ' + X(b) + 'L' + X(c) + ' ' + X(d) + '" stroke="' + k + '" stroke-width="12" stroke-linecap="round"/>';
  const B = '#1c4fb8', R = '#c62f1f';
  o += box(0, 0, B, 'M-18 22L0 -22L18 22M-10 7H10') + box(1, 1, R, 'M-13 -22V22H3C22 22 22 0 3 0H-13H1C18 0 18 -22 1 -22Z') + ln(0, 0, 1, 0, B) + ln(0, 0, 0, 1, R) + ln(1, 0, 1, 1, B) + ln(0, 1, 1, 1, R) + ln(1, 1, 2, 1, R) + ln(1, 1, 1, 2, B) + ln(2, 1, 2, 2, R) + ln(1, 2, 2, 2, B) + ln(2, 0, 3, 0, B) + ln(3, 2, 3, 3, R) + ln(0, 3, 1, 3, B);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o += '<circle cx="' + X(c) + '" cy="' + X(r) + '" r="11" fill="#23232b"/>';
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
    return { size, l: Array(NL).fill(-1), bx: Array(NB).fill(-1), sc: Array(np).fill(0), turn: 0, np, n: 0, last: -1, lastBox: 0, by: -1, rec: [], got: 0, over: false, nm: players.slice(0, np).map(p => String(p.name || 'Player')) };
  },
  action(s, p, a) {
    if (!a || s.over || p !== s.turn) return null;
    const l = a.l;
    setSize(sizeOf(s));
    if (!Number.isInteger(l) || l < 0 || l >= NL || s.l[l] >= 0) return null;
    if (s.by !== p) { s.rec = []; s.got = 0; }
    s.by = p; s.rec.push(l);
    s.l[l] = p; s.n++; s.last = l;
    let got = 0;
    for (const bi of BOXES_OF[l]) if (s.bx[bi] < 0 && sideCount(s.l, bi) === 4) { s.bx[bi] = p; s.sc[p]++; got++; }
    s.lastBox = got; s.got += got;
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

/* After-game report: records one value per player from every state this device receives, then graphs it. */
function matchReport(mount, result, cfg) {
  return function (el, ctx) {
    const view = mount.call(this, el, ctx) || {}, end = view.destroy, t0 = Date.now(), T = {};
    let lines = null, prev = null, last = 0, rep = null, timer = 0, done = false;
    const bump = (k, i, n) => { T[k] = T[k] || {}; T[k][i] = (T[k][i] || 0) + n; };
    const top = (k, i, n) => { T[k] = T[k] || {}; T[k][i] = Math.max(T[k][i] || 0, n); };
    const of = (k, i) => (T[k] && T[k][i]) || 0;
    ctx.onState(s => {
      if (done) return;
      const res = result(s), now = Date.now();
      if (cfg.watch) cfg.watch(s, prev, { T, bump, top, of });
      prev = s;
      if (cfg.every && !res && lines && now - last < cfg.every) return;
      const v = cfg.sample(s);
      if (v) { last = now; if (!lines) lines = v.map(() => []); v.forEach((x, i) => lines[i].push(x)); }
      if (!res) return;
      done = true;
      timer = setTimeout(() => {
        const me = ctx.me, who = me >= 0 ? me : res.winner >= 0 ? res.winner : 0, secs = Math.round((now - t0) / 1000);
        const names = cfg.names || ctx.players.map((p, i) => ctx.name(i));
        const mine = res.team ? res.team.members.indexOf(me) >= 0 : res.winner === me;
        const data = lines || [];
        rep = Arcade.ui.report(el, {
          title: res.draw ? 'Draw' : me >= 0 && mine ? 'You win' : res.team ? res.team.name + ' wins' : me >= 0 && res.winner >= 0 && ctx.players.length === 2 ? 'You lose' : res.winner >= 0 ? ctx.name(res.winner) + ' wins' : 'Game over',
          sub: res.text, yLabel: cfg.y, xLabel: cfg.x,
          series: data.map((d, i) => ({ name: names[i], color: (cfg.colors && cfg.colors[i]) || (ctx.players[i] && ctx.players[i].color) || ['#60a5fa', '#f87171', '#34d399', '#fbbf24'][i % 4], data: d })),
          stats: cfg.stats(s, { who, of, data, names, time: Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'), my: t => (me >= 0 ? 'Your ' + t : names[who] + ' ' + t) }),
          buttons: [{ label: 'Continue', primary: true, onClick: () => rep.close() }]
        });
      }, cfg.every ? 550 : 940);
    });
    view.destroy = () => { done = true; clearTimeout(timer); if (rep) rep.close(); if (end) end.call(view); };
    return view;
  };
}
G.mount = matchReport(G.mount, s => G.result(s), {
  y: 'Boxes claimed', x: 'Lines drawn',
  sample: s => s.sc.slice(),
  watch: (s, prev, h) => { if (s.by >= 0) h.top('run', s.by, s.got); },
  stats: (s, r) => [['Lines drawn', s.n], [r.my('boxes'), s.sc[r.who]], [r.my('best turn'), r.of('run', r.who)], ['Game time', r.time]]
});
})();
