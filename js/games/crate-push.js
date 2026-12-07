(function () {
'use strict';
// Rooms in the usual crate puzzle text form, one row per "|": # wall, - outside, space floor, . goal, $ crate,
// * crate on goal, @ keeper, + keeper on goal. Searched and filtered offline, then trimmed so no floor is wasted.
const ROOMS = [
'######|#@   #|# $  #|#  . #|######',
'#######|#.    #|# $#  #|#  $ .#|#  @###|#####--',
'#######|#.    #|####$ #|#.#  ##|#   ##-|#$###--|#@#----|###----',
'###---|#.###-|#  .#-|# $##-|#$ #--|# ####|#   @#|######',
'-#####-|##.$@#-|#   ##-|# $ #--|# # ###|#    .#|#######',
'--#####|--#@$.#|###$ ##|#    .#|#   ###|#####--',
'######|#    #|# #$$#|#@# .#|#.   #|######',
'#######-|#    .#-|#  $.###|# $#   #|#  ###@#|####-###',
'######-|#. $ ##|#.#$ @#|#    ##|#  ###-|####---',
'#####----|#.  #####|#     $ #|#  ##$# #|#####.#@#|----#####',
'--####-|### @#-|#  $$#-|#$#  ##|#.#. .#|#######',
'--####|--#  #|--#$ #|--#  #|###$ #|#+   #|#.   #|######',
'---#####|####   #|#  $ $ #|#   #.@#|######.#|-----###',
'-###--|##.#--|#. #--|#  #--|#$$###|# @$.#|######',
'######|#.   #|#.   #|##$$##|-# @#-|-####-',
'#######|#.##  #|# ##$ #|#  @$ #|#   . #|#######',
'#######|#@$  .#|### ###|--#   #|-###$ #|-#. $ #|-#.   #|-######',
'########-|#      ##|#@.## $ #|# $##.  #|# $   .##|########-',
'-####|-#  #|-# .#|##$ #|#+$ #|##  #|-#  #|-####',
'######-|#.#@ ##|#  $$.#|#  $ .#|##  ###|-####--',
'-###--|-#.#--|-# ###|-# $ #|-# $.#|###@ #|#. $ #|######',
'-########|-#  # $.#|-#  $ ###|-#.   ##-|####$ .#-|#@   ###-|######---',
'-###-----|##@######|# $#   .#|#.    $ #|# $.##  #|#########',
'-######-|##    #-|# $$ $##|#  #+..#|##   ###|-#####--',
'####---|#  ####|#   $ #|# ##  #|#.##$ #|#..$@##|######-',
'#######-|#@.   ##|# # $$ #|# .  # #|# $   .#|########',
'-#####|##  .#|#. .##|##$ #-|# $$#-|#@  #-|#####-',
'########|#    $+#|#   #$.#|#  #  *#|#      #|########',
'######-|#    #-|# #  ##|#  $*+#|#   $.#|#######',
'--####--|### @###|#  $$  #|#   *  #|####..##|---####-',
'########|#   ##+#|#  .$ $#|### #  #|--#.#$ #|--#    #|--######',
'#####--|#.*@###|## #  #|##$#  #|#  $  #|# .   #|#######',
'#########|#  .    #|#  $*$. #|####@#  #|---###  #|-----####',
'########|#      #|#   $$ #|#+#$ # #|#.#    #|#.######|###-----',
'########|#   +..#|#   $$##|# $#  #-|#  #  #-|#######-',
'-#####-|-#  @#-|-#  $#-|###$ ##|#  *. #|#  .  #|#######',
'#####----|#  @#####|# $$#   #|##      #|-#.. ####|-# $##---|-#. #----|-####----',
'########|#+$    #|# $$ #.#|###  # #|--#.   #|--#    #|--######',
'-####--|-#..#--|##*.###|#   $@#|#  $ ##|# $###-|#  #---|####---',
'----####|#####  #|#  .   #|# $  $*#|#.###  #|#####  #|---#@  #|---#####',
'-#######|-#..   #|-###   #|--###  #|-## $ ##|##   $@#|#. $ ###|######--',
'---####--|---# +###|####$ #.#|#  $ *$ #|# .     #|#########',
'#####-###|#   ###.#|#     $.#|###  $$*#|--#### .#|-----# @#|-----####',
'---####|---#  #|---#$.#|--##..#|###@$ #|#  $  #|#    ##|######-',
'#######|#..+  #|### $ #|#   $##|#  $  #|###   #|--#####',
'#########|#...##@ #|##*  ## #|-#   ## #|-##$$ $ #|--#    ##|--######-',
'----####|#####  #|#@$ $  #|#.$    #|#.#  ###|#.#  #--|######--',
'#########|#    ##+#|# $  # *#|### $$..#|--##    #|---######',
'#########|#+.*    #|# .##   #|# $ $ $##|#   #  #-|########-',
'#######|#.... #|# $$$ #|#  # ##|#   $@#|##  ###|-####--',
'########|# @$ . #|#  $ . #|#  ##*.#|#  # $ #|####   #|---#####',
'####-###|#  ###.#|# $  *.#|#    $ #|#  ### #|#  #@  #|########',
'-----###|######@#|#  .$. #|#  $# ##|## . $.#|-# $ ###|-##  #--|--####--',
'--#####-|--#  @#-|###$#$##|#      #|# $  # #|### ...#|--######',
'---####|####  #|# .$. #|# #.$ #|#@ $ ##|#   ##-|#####--',
'#########|#  #  ..#|# $#$ ..#|#    #@##|###  $$#-|--#    #-|--######-',
'#####---|#   ####|#   #..#|##$ $..#|-#   $$#|-#  ##@#|-#######',
'#######|#  .+.#|# $.###|##$$###|#     #|#   $ #|#  ####|####---',
'-####---|-# @###-|##  #.#-|# $$ *##|#   $. #|#### . #|---#####',
'#######|# *...#|#  ####|#  #  #|##$   #|#@$$  #|#   ###|#####--'
];
// proven fewest moves for each room (checked by tests/crate-push.test.js)
const PAR = [5,10,12,12,18,13,16,21,13,12,15,26,18,11,12,17,23,16,17,16,25,25,26,28,33,34,24,29,22,25,37,38,30,59,32,32,43,45,36,38,42,37,43,42,53,58,66,48,43,61,60,69,59,72,56,74,70,60,58,68];
const COUNT = ROOMS.length, PACK = 12;
const PACKS = ['Loading Dock', 'Back Room', 'Aisle Six', 'Cold Store', 'Master Floor'];

/* ---------------- generation and rules (pure) ---------------- */
// directions: 0 right, 1 left, 2 down, 3 up (index d^1 is the opposite)
const dd = W => [1, -1, W, -W];
function flood(lv, from, blocked) {
  const W = lv.w, D = dd(W), reach = new Int32Array(lv.wall.length).fill(-1), q = [from]; reach[from] = 0;
  for (let h = 0; h < q.length; h++) {
    const c = q[h];
    for (let k = 0; k < 4; k++) { const o = c + D[k]; if (reach[o] < 0 && !lv.wall[o] && !(blocked && blocked[o])) { reach[o] = reach[c] + 1; q.push(o); } }
  }
  return reach;
}
function gen(L) {
  const rows = ROOMS[L - 1].split('|'), w = rows[0].length, h = rows.length, N = w * h;
  const lv = { L, w, h, wall: new Uint8Array(N), out: new Uint8Array(N), tgt: new Uint8Array(N), targets: [], crates: [], player: 0, par: PAR[L - 1] };
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const c = y * w + x;
    if (ch === '#' || ch === '-') { lv.wall[c] = 1; if (ch === '-') lv.out[c] = 1; return; }
    if (ch === '.' || ch === '*' || ch === '+') { lv.tgt[c] = 1; lv.targets.push(c); }
    if (ch === '$' || ch === '*') lv.crates.push(c);
    if (ch === '@' || ch === '+') lv.player = c;
  }));
  return lv;
}
// obvious dead ends right after a push: a crate where it can never reach a goal, or wedged in a 2 by 2 block
function stuck(lv, crates, c, dist) {
  if (dist[c] >= 1e9) return true;
  const W = lv.w, has = x => crates.indexOf(x) >= 0, solid = x => lv.wall[x] || has(x);
  return [0, -1, -W, -W - 1].some(o => { const q = [c + o, c + o + 1, c + o + W, c + o + W + 1]; return q.every(solid) && q.some(x => has(x) && !lv.tgt[x]); });
}
// small picture of a room for the level screen
function preview(L) {
  const lv = gen(L), m = Math.max(lv.w, lv.h), ox = (m - lv.w) / 2, oy = (m - lv.h) / 2;
  let t = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + m + ' ' + m + '"><rect width="' + m + '" height="' + m + '" fill="#2b2620"/>';
  const rect = (x, y, w, h, fill) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + fill + '"/>';
  for (let c = 0; c < lv.wall.length; c++) {
    if (lv.out[c]) continue;
    const x = c % lv.w + ox, y = ((c / lv.w) | 0) + oy;
    t += rect(x, y, 1.03, 1.03, lv.wall[c] ? '#a4442c' : '#cdbb96');
    if (lv.tgt[c]) t += '<path d="M' + (x + .5) + ' ' + (y + .2) + 'l.3 .3-.3 .3-.3-.3z" fill="#c8281e"/>';
    if (lv.crates.includes(c)) t += rect(x + .1, y + .1, .8, .8, lv.tgt[c] ? '#2f7d32' : '#7a4a1d') + rect(x + .27, y + .27, .46, .46, lv.tgt[c] ? '#58b85c' : '#c98a42');
    if (c === lv.player) t += '<circle cx="' + (x + .5) + '" cy="' + (y + .5) + '" r=".36" fill="#2763b8"/><circle cx="' + (x + .5) + '" cy="' + (y + .5) + '" r=".2" fill="#f2c21a"/>';
  }
  return t + '</svg>';
}
function isWin(lv, crates) { return crates.every(c => lv.tgt[c]); }
// One step of the player. st = { p, c:[crate cells] }. Returns { p, c, ci (pushed crate index or -1) } or null when blocked.
function step(lv, st, d) {
  const D = dd(lv.w), np = st.p + D[d];
  if (lv.wall[np]) return null;
  const ci = st.c.indexOf(np);
  if (ci < 0) return { p: np, c: st.c, ci: -1 };
  const nn = np + D[d];
  if (lv.wall[nn] || st.c.indexOf(nn) >= 0) return null;
  const c = st.c.slice(); c[ci] = nn; return { p: np, c, ci };
}
// shortest walk (no pushing) from a to b; returns array of directions or null
function walk(lv, crates, a, b) {
  const D = dd(lv.w), bl = new Uint8Array(lv.wall.length); crates.forEach(c => bl[c] = 1);
  const prev = new Int32Array(lv.wall.length).fill(-2), pd = new Int8Array(lv.wall.length); prev[a] = -1;
  const q = [a];
  for (let h = 0; h < q.length; h++) {
    const c = q[h]; if (c === b) break;
    for (let k = 0; k < 4; k++) { const o = c + D[k]; if (prev[o] === -2 && !lv.wall[o] && !bl[o]) { prev[o] = c; pd[o] = k; q.push(o); } }
  }
  if (prev[b] === -2) return null;
  const out = []; for (let c = b; c !== a; c = prev[c]) out.push(pd[c]);
  return out.reverse();
}
// crate-only distance (pushes) from every cell to the nearest target, ignoring other crates; 1e9 = dead square
function boxDist(lv) {
  const D = dd(lv.w), dist = new Int32Array(lv.wall.length).fill(1e9), q = [];
  lv.targets.forEach(t => { dist[t] = 0; q.push(t); });
  for (let h = 0; h < q.length; h++) {
    const c = q[h];
    for (let k = 0; k < 4; k++) { const v = c + D[k], pl = c + 2 * D[k]; if (!lv.wall[v] && !lv.wall[pl] && dist[v] === 1e9) { dist[v] = dist[c] + 1; q.push(v); } }
  }
  return dist;
}
// A* over (crates, player after a push) with exact walking costs: returns the optimal number of single moves and the move list.
function solveOpt(lv, cap) {
  const W = lv.w, N = lv.wall.length, D = dd(W), dist = boxDist(lv), INF = 1e9;
  const sortN = (a, b) => a - b;
  const c0 = lv.crates.slice().sort(sortN);
  let h0 = 0; for (const c of c0) { if (dist[c] >= INF) return null; h0 += dist[c]; }
  const nodes = [{ c: c0, p: lv.player, g: 0, h: h0, par: -1, via: null }];
  const best = new Map([[c0.join(',') + '|' + lv.player, 0]]);
  const heap = [[h0, 0, 0]];
  const push = e => { heap.push(e); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] < e[0] || (heap[p][0] === e[0] && heap[p][1] >= e[1])) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
  const pop = () => {
    const top = heap[0], e = heap.pop();
    if (heap.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= heap.length) break; if (k + 1 < heap.length && (heap[k + 1][0] < heap[k][0] || (heap[k + 1][0] === heap[k][0] && heap[k + 1][1] > heap[k][1]))) k++; if (e[0] < heap[k][0] || (e[0] === heap[k][0] && e[1] >= heap[k][1])) break; heap[i] = heap[k]; i = k; } heap[i] = e; }
    return top;
  };
  const dd2 = new Int32Array(N), qq = new Int32Array(N);
  let expanded = 0;
  while (heap.length) {
    const [f, , id] = pop(), nd = nodes[id];
    if (nd.dead) continue;
    if (best.get(nd.c.join(',') + '|' + nd.p) < nd.g) continue;
    if (nd.h === 0) {
      // rebuild move list
      const seq = []; const chain = []; for (let k = id; k > 0; k = nodes[k].par) chain.push(k); chain.reverse();
      let crates = c0.slice(), p = lv.player;
      for (const k of chain) {
        const v = nodes[k].via, w = walk(lv, crates, p, v.stand); w.forEach(d => seq.push(d)); seq.push(v.d);
        crates = crates.slice(); crates[crates.indexOf(v.from)] = v.from + D[v.d]; p = v.from;
      }
      return { moves: nd.g, pushes: chain.length, seq, expanded };
    }
    if (++expanded > cap) return { moves: -1, capped: true, expanded };
    dd2.fill(-1); const bl = new Uint8Array(N); nd.c.forEach(c => bl[c] = 1);
    let qh = 0, qt = 0; qq[qt++] = nd.p; dd2[nd.p] = 0;
    while (qh < qt) { const c = qq[qh++]; for (let k = 0; k < 4; k++) { const o = c + D[k]; if (dd2[o] < 0 && !lv.wall[o] && !bl[o]) { dd2[o] = dd2[c] + 1; qq[qt++] = o; } } }
    for (let i = 0; i < nd.c.length; i++) {
      const c = nd.c[i];
      for (let d = 0; d < 4; d++) {
        const stand = c - D[d], dest = c + D[d];
        if (dd2[stand] < 0 || lv.wall[dest] || bl[dest] || dist[dest] >= INF) continue;
        const nc = nd.c.slice(); nc[i] = dest; nc.sort(sortN);
        const g = nd.g + dd2[stand] + 1, key = nc.join(',') + '|' + c;
        const old = best.get(key); if (old !== undefined && old <= g) continue;
        best.set(key, g);
        const h = nd.h - dist[c] + dist[dest];
        nodes.push({ c: nc, p: c, g, h, par: id, via: { from: c, d, stand } });
        push([g + h, -g, nodes.length - 1]);
      }
    }
  }
  return null;
}

/* ---------------- UI ---------------- */
const CSS = `
.g-crate-push{position:absolute;inset:0;display:flex;flex-direction:column;color:#f3ece2;user-select:none;-webkit-user-select:none;touch-action:manipulation;overflow:hidden}
.g-crate-push .mapw{position:absolute;inset:0}
.g-crate-push .playw{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;gap:8px;padding:10px 12px 12px;background:#2b2620}
.g-crate-push.playing .playw{display:flex}.g-crate-push.playing .mapw{display:none}
.g-crate-push .top{display:flex;align-items:center;gap:10px;width:100%;max-width:480px}
.g-crate-push .top .ttl{flex:1;min-width:0;line-height:1.15}
.g-crate-push .top b{display:block;font-size:17px;letter-spacing:-.02em}
.g-crate-push .top span{font-size:12px;color:#b9a994}
.g-crate-push .mv{text-align:right;font-variant-numeric:tabular-nums;font-size:12px;color:#b9a994}
.g-crate-push .mv b{font-size:20px;color:#fff;display:block}
.g-crate-push canvas{flex:none;touch-action:none;border-radius:4px}
.g-crate-push .ctl{display:flex;align-items:center;justify-content:center;gap:22px;width:100%;max-width:480px}
.g-crate-push .pad{display:grid;grid-template-columns:repeat(3,54px);grid-template-rows:repeat(2,54px);gap:6px}
.g-crate-push .pad button{border-radius:12px;background:#4a4036;border:0;box-shadow:0 4px 0 #14100c;display:grid;place-items:center;color:#fff;transition:transform .08s}
.g-crate-push .pad button:active{transform:translateY(3px);box-shadow:0 1px 0 #14100c}
.g-crate-push .pad svg{width:24px;height:24px}
.g-crate-push .side{display:grid;grid-template-columns:auto auto;gap:8px}
.g-crate-push .side .wide{grid-column:1/-1}
.g-crate-push .msg{min-height:18px;margin:-2px 0;font-size:13px;text-align:center;color:#ffd166}
.g-crate-push .win{position:absolute;inset:0;z-index:10;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(10,6,3,.82);animation:cpfade .25s ease}
.g-crate-push .wcard{width:100%;max-width:340px;padding:22px 20px 18px;border-radius:24px;text-align:center;background:#2b2620;border:1px solid rgba(255,200,140,.26);box-shadow:0 24px 70px rgba(0,0,0,.6)}
.g-crate-push .wcard h3{margin:0 0 4px;font-size:24px;font-weight:800;letter-spacing:-.03em}
.g-crate-push .wcard p{margin:0 0 12px;color:#c9b8a2;font-size:14px}
.g-crate-push .stars{display:flex;justify-content:center;gap:8px;margin:6px 0 10px}
.g-crate-push .stars svg{width:44px;height:44px}
.g-crate-push .wb{display:grid;gap:8px}
@keyframes cpfade{from{opacity:0}to{opacity:1}}
@keyframes cppop{0%{transform:scale(.3);opacity:0}70%{transform:scale(1.2)}100%{transform:scale(1);opacity:1}}
.g-crate-push .stars svg.on{animation:cppop .45s ease both}
`;
if (typeof Arcade !== 'undefined' && Arcade.css) Arcade.css(CSS);
function mk(tag, cls, txt, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; }
const STAR = '<svg viewBox="0 0 24 24"><defs><linearGradient id="cps" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset="1" stop-color="#f59e0b"/></linearGradient></defs><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z" fill="CLR" stroke="STR" stroke-width="1.2" stroke-linejoin="round"/></svg>';
const ARROWS = ['M9 5l7 7-7 7', 'M15 5l-7 7 7 7', 'M5 9l7 7 7-7', 'M5 15l7-7 7 7'];

function mount(host, ctx) {
  const root = mk('div', 'g-crate-push', null, host);
  const mapw = mk('div', 'mapw', null, root);
  // the rooms changed, so progress is kept under new keys and old stars do not land on different puzzles
  const prog = { get: (k, d) => ctx.save.get('v2.' + k, d), set: (k, v) => ctx.save.set('v2.' + k, v) };
  const playw = mk('div', 'playw', null, root);
  const top = mk('div', 'top', null, playw), backB = mk('button', 'btn sm', 'Levels', top);
  const ttl = mk('div', 'ttl', null, top), t1 = mk('b', null, '', ttl), t2 = mk('span', null, '', ttl);
  const mvBox = mk('div', 'mv', null, top), mvN = mk('b', null, '0', mvBox), mvP = mk('span', null, '', mvBox);
  const canvas = mk('canvas', null, null, playw), g = canvas.getContext('2d');
  const msg = mk('div', 'msg', '', playw);
  const ctl = mk('div', 'ctl', null, playw), pad = mk('div', 'pad', null, ctl), side = mk('div', 'side', null, ctl);
  const bUndo = mk('button', 'btn sm', 'Undo', side), bRe = mk('button', 'btn sm', 'Restart', side), bHint = mk('button', 'btn sm', 'Hint', side), bHelp = mk('button', 'btn sm ghost', 'Help', side);
  const bPad = mk('button', 'btn sm ghost wide', '', side);
  const padText = () => { const on = ctx.save.get('opt.pad', true); pad.style.display = on ? '' : 'none'; bPad.textContent = on ? 'Arrows: on' : 'Arrows: off'; };
  bPad.addEventListener('click', () => { ctx.save.set('opt.pad', !ctx.save.get('opt.pad', true)); padText(); layout(); });
  padText();
  // d-pad layout: up in the middle of the top row, left/down/right below
  const pb = {};
  [[3, 2, 1], [1, 1, 2], [2, 2, 2], [0, 3, 2]].forEach(([d, col, row]) => {
    const b = mk('button', null, null, pad); b.style.gridColumn = col; b.style.gridRow = row; b.setAttribute('aria-label', ['Right', 'Left', 'Down', 'Up'][d]);
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="' + ARROWS[d] + '"/></svg>';
    b.addEventListener('pointerdown', e => { e.preventDefault(); queue.push(d); pump(); });
    pb[d] = b;
  });
  let pushes = 0, dead = false, lv = null, st = null, face = 2, hist = [], moves = 0, solved = false, queue = [], anim = null, S = 40, OX = 0, OY = 0, W = 0, H = 0, dpr = 1, raf = 0, dirty = true, bump = null, winT = 0, par = 0, hinted = false, tip = null, dist = null;
  const sfx = n => { try { ctx.sfx(n); } catch (e) {} };

  const ls = Arcade.ui.levelSelect(mapw, { count: COUNT, pack: PACK, packs: PACKS, preview, save: prog, title: 'Crate Push', onPick: startLevel });
  const how = Arcade.ui.howTo(root, { key: 'crate-push', title: 'How to play', steps: [
    'Swipe anywhere on the floor, or use the arrows, to walk. Tap a floor tile to walk there.',
    'Walk into a crate to push it. You can push one crate at a time and never pull.',
    'Put every crate on a red goal mark. A crate turns green when it is on one.',
    'Stuck? Undo is unlimited, and Hint marks the next push. Fewer moves without hints earn more stars.'] });
  /* ---- play state ---- */
  function startLevel(L) {
    if (dead) return;
    lv = gen(L); par = lv.par; dist = boxDist(lv); hinted = false; restartState(); root.classList.add('playing');
    t1.textContent = 'Level ' + L; t2.textContent = PACKS[Math.floor((L - 1) / PACK)] + '  ·  ' + lv.crates.length + (lv.crates.length > 1 ? ' crates' : ' crate');
    closeWin(); layout(); dirty = true;
  }
  function restartState() { st = { p: lv.player, c: lv.crates.slice() }; hist = []; moves = 0; pushes = 0; solved = false; queue = []; anim = null; face = 2; tip = null; msg.textContent = ''; refresh(); dirty = true; }
  function refresh() { mvN.textContent = String(moves); mvP.textContent = 'moves (best ' + par + '), ' + pushes + (pushes === 1 ? ' push' : ' pushes'); bUndo.style.opacity = hist.length ? 1 : .45; }
  function pump() {
    if (anim || solved || !lv) return;
    while (queue.length) {
      const d = queue.shift(), r = step(lv, st, d);
      face = d;
      if (!r) { sfx('bad'); bump = { t0: performance.now(), d }; queue = []; dirty = true; return; }
      hist.push({ p: st.p, c: st.c.slice(), f: face, m: moves, u: pushes });
      if (r.ci >= 0) pushes++;
      tip = null; if (r.ci >= 0) msg.textContent = stuck(lv, r.c, r.c[r.ci], dist) ? 'That crate is stuck. Tap Undo.' : '';
      anim = { t0: performance.now(), dur: r.ci >= 0 ? 150 : 110, p0: st.p, p1: r.p, ci: r.ci, c0: r.ci >= 0 ? st.c[r.ci] : -1, c1: r.ci >= 0 ? r.c[r.ci] : -1 };
      st = { p: r.p, c: r.c }; moves++; refresh(); sfx(r.ci >= 0 ? 'place' : 'tick'); dirty = true; return;
    }
  }
  function undo() { if (!hist.length || solved) return; const h = hist.pop(); st = { p: h.p, c: h.c }; face = h.f; moves = h.m; pushes = h.u; queue = []; anim = null; tip = null; msg.textContent = ''; sfx('tap'); refresh(); dirty = true; }
  // next push of a shortest finish from the current position
  function hint() {
    if (!lv || solved || anim) return;
    queue = [];
    const r = solveOpt(Object.assign({}, lv, { crates: st.c.slice(), player: st.p }), 120000);
    tip = null; dirty = true;
    if (!r || r.moves < 0) { msg.textContent = r ? 'Too far to work out from here. Try Undo.' : 'No way to finish from here. Tap Undo.'; sfx('bad'); return; }
    let s = { p: st.p, c: st.c };
    for (const d of r.seq) { const n = step(lv, s, d); if (n.ci >= 0) { tip = { c: s.c[n.ci], d }; break; } s = n; }
    hinted = true; msg.textContent = 'Push the marked crate in the arrow direction.'; sfx('good');
  }
  function onAnimEnd() {
    if (anim.ci >= 0 && lv.tgt[anim.c1] && !lv.tgt[anim.c0]) sfx('good');
    anim = null;
    if (isWin(lv, st.c)) { solved = true; winT = performance.now(); sfx('win'); setTimeout(() => { if (!dead) showWin(); }, 700); return; }
    pump();
  }
  let winEl = null;
  function closeWin() { if (winEl) { winEl.remove(); winEl = null; } }
  function stars() { const s = moves <= par + Math.max(2, Math.ceil(par * 0.12)) ? 3 : moves <= Math.ceil(par * 1.6) + 6 ? 2 : 1; return hinted ? Math.min(2, s) : s; }
  function showWin() {
    const s = stars(); ls.complete(lv.L, s); msg.textContent = '';
    const best = prog.get('bm.' + lv.L, 0); if (!best || moves < best) prog.set('bm.' + lv.L, moves);
    winEl = mk('div', 'win', null, playw); const card = mk('div', 'wcard', null, winEl);
    mk('h3', null, 'Room cleared', card); mk('p', null, moves + ' moves. Best possible: ' + par + (best && best < moves ? '. Your best: ' + best : ''), card);
    const row = mk('div', 'stars', null, card);
    for (let i = 1; i <= 3; i++) { const sp = mk('span', null, null, row); sp.innerHTML = STAR.replace('CLR', i <= s ? 'url(#cps)' : 'rgba(255,255,255,.08)').replace('STR', i <= s ? '#b45309' : 'rgba(255,255,255,.2)'); if (i <= s) { sp.firstChild.classList.add('on'); sp.firstChild.style.animationDelay = (i * 0.18) + 's'; } }
    const wb = mk('div', 'wb', null, card);
    if (lv.L < COUNT) mk('button', 'btn primary block', 'Next level', wb).addEventListener('click', () => startLevel(lv.L + 1));
    mk('button', 'btn', 'Play again', wb).addEventListener('click', () => startLevel(lv.L));
    mk('button', 'btn ghost', 'Level map', wb).addEventListener('click', toMap);
  }
  function toMap() { closeWin(); root.classList.remove('playing'); ls.refresh(); lv = null; }

  /* ---- layout ---- */
  function layout() {
    if (!lv) return;
    const w = ctx.size.w || host.clientWidth, h = ctx.size.h || host.clientHeight;
    const availW = Math.min(w - 20, 560), availH = Math.max(150, h - 64 - 58 - 130 - 50);
    S = Math.max(14, Math.min(64, Math.floor(Math.min(availW / lv.w, availH / lv.h))));
    W = S * lv.w; H = S * lv.h; OX = 0; OY = 0;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = W + 'px'; canvas.style.height = H + 'px'; dirty = true;
  }

  /* ---- drawing ---- */
  const light = (c, t) => { const n = parseInt(c.slice(1), 16); return 'rgb(' + [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.round(t >= 0 ? v + (255 - v) * t : v * (1 + t))).join(',') + ')'; };
  function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function box(x, y, h, inset, topA, topB, frontA, frontB, r) {
    const px = x + inset, w = S - 2 * inset, py = y + inset - h, d = S - 2 * inset;
    rr(px, py + d, w, h, r * .5); let f = g.createLinearGradient(0, py + d, 0, py + d + h); f.addColorStop(0, frontA); f.addColorStop(1, frontB); g.fillStyle = f; g.fill();
    rr(px, py, w, d, r); f = g.createLinearGradient(px, py, px + w, py + d); f.addColorStop(0, topA); f.addColorStop(1, topB); g.fillStyle = f; g.fill();
    return { px, py, w, d };
  }
  function drawWall(x, y) {
    g.fillStyle = '#6e2c1e'; g.fillRect(x, y, S, S);
    const h = S / 3, m = Math.max(1, S * .045);
    for (let row = 0; row < 3; row++) {
      const cuts = row === 1 ? [0, .5, 1] : [0, .25, .75, 1];
      for (let i = 0; i < cuts.length - 1; i++) {
        const a = cuts[i] * S, b = cuts[i + 1] * S, l = cuts[i] === 0 ? 0 : m / 2, rt = cuts[i + 1] === 1 ? 0 : m / 2;
        g.fillStyle = '#a4442c'; g.fillRect(x + a + l, y + row * h + m / 2, b - a - l - rt, h - m);
        g.fillStyle = 'rgba(255,215,180,.16)'; g.fillRect(x + a + l, y + row * h + m / 2, b - a - l - rt, Math.max(1, S * .045));
      }
    }
  }
  function drawCrate(x, y, on) {
    const i = S * .06, w = S - 2 * i, e = S * .14;
    g.fillStyle = on ? '#2f7d32' : '#7a4a1d'; g.fillRect(x + i, y + i, w, w);
    g.fillStyle = on ? '#58b85c' : '#c98a42'; g.fillRect(x + i + e, y + i + e, w - 2 * e, w - 2 * e);
    g.strokeStyle = on ? '#2f7d32' : '#7a4a1d'; g.lineWidth = S * .11; g.beginPath(); g.moveTo(x + i + e, y + S - i - e); g.lineTo(x + S - i - e, y + i + e); g.stroke();
    g.strokeStyle = '#000'; g.globalAlpha = .45; g.lineWidth = 1; g.strokeRect(x + i + .5, y + i + .5, w - 1, w - 1); g.strokeRect(x + i + e, y + i + e, w - 2 * e, w - 2 * e); g.globalAlpha = 1;
    g.fillStyle = '#2b1a0a'; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { g.beginPath(); g.arc(x + i + e / 2 + a * (w - e), y + i + e / 2 + b * (w - e), S * .025, 0, 7); g.fill(); }
  }
  // the warehouse keeper from above: overalls, arms toward where he is heading, yellow hard hat
  function drawPlayer(x, y, f) {
    g.save(); g.translate(x + S / 2, y + S / 2); g.rotate([-Math.PI / 2, Math.PI / 2, 0, Math.PI][f]);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(0, S * .04, S * .4, S * .29, 0, 0, 7); g.fill();
    g.strokeStyle = '#e0a97e'; g.lineWidth = S * .11; g.lineCap = 'round'; g.beginPath(); g.moveTo(-S * .27, 0); g.lineTo(-S * .21, S * .3); g.moveTo(S * .27, 0); g.lineTo(S * .21, S * .3); g.stroke();
    g.fillStyle = '#2763b8'; g.beginPath(); g.ellipse(0, 0, S * .36, S * .22, 0, 0, 7); g.fill();
    g.fillStyle = '#f2c21a'; g.beginPath(); g.arc(0, S * .01, S * .2, 0, 7); g.fill();
    g.strokeStyle = '#8a6a00'; g.lineWidth = Math.max(1, S * .03); g.stroke(); g.beginPath(); g.moveTo(0, -S * .17); g.lineTo(0, S * .19); g.stroke();
    g.restore();
  }
  const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  function draw(now) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const Wc = lv.w, Hc = lv.h, wall = lv.wall;
    g.fillStyle = '#2b2620'; g.fillRect(0, 0, W, H);
    // display positions
    let t = 1; if (anim) { t = Math.min(1, (now - anim.t0) / anim.dur); }
    const e = ease(t), cell = c => [c % Wc, (c / Wc) | 0];
    let pp = cell(st.p).slice(), cr = st.c.map(c => cell(c).slice());
    if (anim) {
      const a = cell(anim.p0), b = cell(anim.p1); pp = [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];
      if (anim.ci >= 0) { const c0 = cell(anim.c0), c1 = cell(anim.c1); cr[anim.ci] = [c0[0] + (c1[0] - c0[0]) * e, c0[1] + (c1[1] - c0[1]) * e]; }
    } else if (bump) {
      const k = (now - bump.t0) / 160; if (k < 1) { const s = Math.sin(k * Math.PI) * .14; pp[0] += [1, -1, 0, 0][bump.d] * s; pp[1] += [0, 0, 1, -1][bump.d] * s; dirty = true; } else bump = null;
    }
    // floor
    for (let c = 0; c < wall.length; c++) {
      if (wall[c]) continue;
      const [x, y] = cell(c), px = x * S + OX, py = y * S + OY;
      g.fillStyle = (x + y) & 1 ? '#cdbb96' : '#c6b38d'; g.fillRect(px, py, S, S);
    }
    for (let c = 0; c < wall.length; c++) if (wall[c] && !lv.out[c]) { const [x, y] = cell(c); drawWall(x * S + OX, y * S + OY); }
    // walls shade the floor below them
    g.fillStyle = 'rgba(60,35,15,.22)'; for (let c = Wc; c < wall.length; c++) if (!wall[c] && wall[c - Wc]) { const [x, y] = cell(c); g.fillRect(x * S + OX, y * S + OY, S, S * .13); }
    // goal marks
    for (const tcell of lv.targets) {
      const [x, y] = cell(tcell), cx = x * S + OX + S / 2, cy = y * S + OY + S / 2;
      g.fillStyle = '#c8281e'; g.beginPath(); g.moveTo(cx, cy - S * .2); g.lineTo(cx + S * .2, cy); g.lineTo(cx, cy + S * .2); g.lineTo(cx - S * .2, cy); g.closePath(); g.fill();
    }
    // sorted objects
    const objs = [];
    cr.forEach((c, i) => { const on = !!lv.tgt[st.c[i]] && !(anim && anim.ci === i && t < 1); objs.push([c[1], 1, () => drawCrate(c[0] * S + OX, c[1] * S + OY, on || (anim && anim.ci === i && t >= 1 && lv.tgt[st.c[i]]), now)]); });
    objs.push([pp[1] + .01, 2, () => drawPlayer(pp[0] * S + OX, pp[1] * S + OY, face, now)]);
    objs.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    objs.forEach(o => o[2]());
    if (tip) {
      const [x, y] = cell(tip.c), cx = x * S + OX + S / 2, cy = y * S + OY + S / 2;
      g.save(); g.translate(cx, cy); g.rotate([0, Math.PI, Math.PI / 2, -Math.PI / 2][tip.d]);
      g.strokeStyle = '#ffe45c'; g.lineWidth = Math.max(3, S * .09); g.strokeRect(-S * .46, -S * .46, S * .92, S * .92);
      g.fillStyle = '#ffe45c'; g.strokeStyle = '#3b2a00'; g.lineWidth = 2; g.beginPath(); g.moveTo(S * .34, 0); g.lineTo(-S * .04, -S * .27); g.lineTo(-S * .04, -S * .1); g.lineTo(-S * .3, -S * .1); g.lineTo(-S * .3, S * .1); g.lineTo(-S * .04, S * .1); g.lineTo(-S * .04, S * .27); g.closePath(); g.fill(); g.stroke(); g.restore();
    }
    if (solved) { const k = Math.min(1, (now - winT) / 700); g.fillStyle = 'rgba(255,255,255,' + (.3 * (1 - k)) + ')'; g.fillRect(0, 0, W, H); }
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (!lv || !root.classList.contains('playing')) return;
    if (anim && now - anim.t0 >= anim.dur) { draw(now); onAnimEnd(); dirty = true; }
    // draw only while something is moving or after a change
    const moving = anim || bump || (solved && now - winT < 800);
    if (moving || dirty) { dirty = false; draw(now); if (bump && now - bump.t0 > 160) bump = null; }
  }
  raf = requestAnimationFrame(loop);

  /* ---- input ---- */
  let ptr = null;
  canvas.addEventListener('pointerdown', e => { if (!lv) return; e.preventDefault(); ptr = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false }; try { canvas.setPointerCapture(e.pointerId); } catch (er) {} });
  canvas.addEventListener('pointermove', e => {
    if (!ptr || !lv) return; e.preventDefault();
    const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y, th = Math.max(22, S * .7);
    if (Math.hypot(dx, dy) >= th) {
      const d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 1) : (dy > 0 ? 2 : 3);
      queue.length = Math.min(queue.length, 1); queue.push(d); ptr.x = e.clientX; ptr.y = e.clientY; ptr.moved = true; pump();
    }
  });
  const upf = e => {
    if (!ptr || !lv) return; const p = ptr; ptr = null;
    if (p.moved || performance.now() - p.t > 450 || solved) return;
    const r = canvas.getBoundingClientRect(), cx = Math.floor((e.clientX - r.left - OX) / S), cy = Math.floor((e.clientY - r.top - OY) / S);
    if (cx < 0 || cy < 0 || cx >= lv.w || cy >= lv.h) return;
    const target = cy * lv.w + cx; if (lv.wall[target] || target === st.p) return;
    const path = walk(lv, st.c, st.p, target);
    if (path && path.length) { queue = path; pump(); } else sfx('bad');
  };
  canvas.addEventListener('pointerup', upf); canvas.addEventListener('pointercancel', () => { ptr = null; });
  function key(e) {
    if (dead || !lv) return;
    const m = { ArrowRight: 0, ArrowLeft: 1, ArrowDown: 2, ArrowUp: 3, d: 0, a: 1, s: 2, w: 3 };
    if (e.key in m) { e.preventDefault(); queue.push(m[e.key]); pump(); } else if (e.key === 'z' || e.key === 'u') undo();
  }
  window.addEventListener('keydown', key);
  backB.addEventListener('click', toMap); bUndo.addEventListener('click', undo);
  bRe.addEventListener('click', () => { if (lv && !solved && (hist.length)) { restartState(); sfx('tap'); } });
  bHelp.addEventListener('click', () => how.show()); bHint.addEventListener('click', hint);
  ctx.onResize(() => { if (!dead) layout(); });
  return { destroy() { dead = true; cancelAnimationFrame(raf); window.removeEventListener('keydown', key); try { how.close(); ls.destroy(); } catch (e) {} root.remove(); } };
}

function cover() {
  const S = 64, map = ['########', '#      #', '# .$ . #', '#  $@  #', '# .  * #', '#  $   #', '#      #', '########'];
  let o = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#c9b690"/>';
  map.forEach((row, r) => [...row].forEach((ch, c) => {
    const x = c * S, y = r * S;
    if (ch === '#') o += `<rect x="${x}" y="${y}" width="64" height="64" fill="#d8cfc0"/><path d="M${x} ${y + 2}h15v18h-15zM${x + 18} ${y + 2}h28v18h-28zM${x + 49} ${y + 2}h15v18h-15zM${x} ${y + 23}h30v18h-30zM${x + 33} ${y + 23}h31v18h-31zM${x} ${y + 44}h15v18h-15zM${x + 18} ${y + 44}h28v18h-28zM${x + 49} ${y + 44}h15v18h-15z" fill="#a4442c"/>`;
    if (ch === '.') o += `<path d="M${x + 32} ${y + 18}l14 14-14 14-14-14z" fill="#c8281e"/>`;
    if (ch === '$' || ch === '*') { const on = ch === '*'; o += `<rect x="${x + 4}" y="${y + 4}" width="56" height="56" fill="${on ? '#2f7d32' : '#7a4a1d'}"/><rect x="${x + 13}" y="${y + 13}" width="38" height="38" fill="${on ? '#58b85c' : '#c98a42'}"/><path d="M${x + 13} ${y + 51}l38-38" stroke="${on ? '#2f7d32' : '#7a4a1d'}" stroke-width="8"/>`; }
    if (ch === '@') o += `<ellipse cx="${x + 32}" cy="${y + 32}" rx="24" ry="15" fill="#2763b8"/><circle cx="${x + 32}" cy="${y + 32}" r="13" fill="#f2c21a" stroke="#8a6a00" stroke-width="2"/>`;
  }));
  return o + '</svg>';
}

const G = {
  id: 'crate-push', title: 'Crate Push', tagline: 'Shove every crate onto its spot.',
  how: 'Push crates around the warehouse floor and put each one on a goal mark. You can push but never pull, so plan ahead. 60 tight rooms that get steadily harder, with undo and hints.',
  colors: ['#a4442c', '#3b1d10'], kind: 'solo', cat: 'puzzle', players: { min: 1, max: 1 }, modes: [],
  cover, mount, core: { gen, solveOpt, step, walk, isWin, boxDist, stuck, preview, COUNT, ROOMS }
};
Arcade.register(G);
})();
