(function () {
'use strict';
const COUNT = 120, PACK = 20;
const PACKS = ['Loading Dock', 'Back Room', 'Aisle Six', 'Cold Store', 'Cargo Hold', 'Master Floor'];
// Offline-chosen layout attempt per level and the proven optimal move count (par) per level, comma separated.
const ATT = '1,2,7,1,1,0,7,3,6,5,1,2,2,2,1,6,4,3,2,6,0,1,2,1,5,3,2,4,5,5,7,3,3,2,7,5,3,5,1,4,0,1,1,7,7,6,3,3,2,2,0,7,6,6,0,5,1,5,7,2,2,2,6,0,0,7,7,5,5,3,3,5,0,7,2,6,1,2,4,0,6,0,2,6,6,3,3,0,2,3,3,7,0,5,1,2,4,4,0,7,4,2,3,2,3,0,1,2,1,4,1,4,4,6,4,3,3,7,3,7';
const PAR = '11,12,14,10,12,9,11,17,12,13,18,21,23,22,22,24,24,24,27,28,22,25,21,25,31,26,21,32,30,29,28,45,33,42,33,34,31,33,35,40,34,46,31,39,44,40,45,46,27,43,56,50,44,36,39,36,58,46,38,45,37,35,40,39,47,54,40,48,43,55,49,57,31,41,47,45,56,40,48,64,48,50,48,39,42,39,43,52,48,51,43,56,59,44,44,54,52,39,45,52,48,51,53,51,49,59,49,64,45,68,41,52,53,43,41,66,68,44,59,41';

/* ---------------- generation and rules (pure) ---------------- */
function rng(seed) {
  let a = seed >>> 0;
  return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function params(L) {
  const seg = Math.floor((L - 1) / 10), crates = [1, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 4][seg];
  const w = 5 + Math.min(4, Math.floor((seg + 1) / 2)), h = Math.min(8, 5 + Math.floor((seg + 2) / 3));
  return { seg, crates, w, h, obst: Math.floor(w * h * (0.04 + 0.012 * seg)), pulls: crates * (3 + seg * 2) + ((L - 1) % 10) * 2 + 2 };
}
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
function tryGen(L, seed) {
  const P = params(L), R = rng(seed), ri = k => Math.floor(R() * k);
  const W = P.w + 2, Hh = P.h + 2, N = W * Hh, D = dd(W);
  const wall = new Uint8Array(N).fill(1);
  for (let y = 1; y <= P.h; y++) for (let x = 1; x <= P.w; x++) wall[y * W + x] = 0;
  const lv = { L, w: W, h: Hh, wall, tgt: new Uint8Array(N), targets: [], crates: [], player: 0 };
  const floorList = () => { const o = []; for (let c = 0; c < N; c++) if (!wall[c]) o.push(c); return o; };
  for (let t = 0; t < P.obst; t++) {
    const fl = floorList(), c = fl[ri(fl.length)]; wall[c] = 1;
    const rest = floorList(), fr = flood(lv, rest[0]);
    if (rest.some(x => fr[x] < 0)) wall[c] = 0;
  }
  const fl = floorList();
  const tg = new Set(); let guard = 0;
  while (tg.size < P.crates && guard++ < 500) tg.add(fl[ri(fl.length)]);
  if (tg.size < P.crates) return null;
  lv.targets = Array.from(tg); lv.targets.forEach(c => lv.tgt[c] = 1);
  const dist = boxDist(lv);
  let crates = lv.targets.slice(), player = fl.find(c => !tg.has(c));
  const blockedOf = () => { const b = new Uint8Array(N); crates.forEach(c => b[c] = 1); return b; };
  let last = null, did = 0;
  for (let k = 0; k < P.pulls; k++) {
    const bl = blockedOf(), reach = flood(lv, player, bl), cand = [];
    crates.forEach((c, i) => {
      for (let d = 0; d < 4; d++) {
        const a = c + D[d], b = c + 2 * D[d];
        if (reach[a] < 0 || wall[b] || bl[b]) continue;
        if (last && last[0] === i && last[1] === (d ^ 1)) continue;
        cand.push([i, d, dist[a] - dist[c] > 0 ? 5 : dist[a] - dist[c] === 0 ? 1.5 : .4]);
      }
    });
    if (!cand.length) break;
    // prefer pulls that carry a crate farther from its nearest target, so the puzzle needs real work
    let tot = 0; cand.forEach(x => tot += x[2]);
    let r = R() * tot, pick = cand[cand.length - 1]; for (const x of cand) { r -= x[2]; if (r <= 0) { pick = x; break; } }
    crates[pick[0]] += D[pick[1]]; player = crates[pick[0]] + D[pick[1]]; last = [pick[0], pick[1]]; did++;
  }
  const reach = flood(lv, player, blockedOf()), spots = floorList().filter(c => reach[c] >= 0 && !crates.includes(c));
  lv.player = spots[ri(spots.length)];
  const off = crates.filter(c => !lv.tgt[c]).length;
  if (did < Math.max(2, Math.floor(P.pulls / 2)) || off < Math.ceil(P.crates * 0.75)) return null;
  lv.crates = crates; lv.pulls = did;
  return lv;
}
function genAttempt(L, attempt) {
  for (let t = 0; t < 400; t++) { const lv = tryGen(L, L * 100003 + attempt * 7919 + t * 131 + 5); if (lv) return lv; }
  throw new Error('level generation failed ' + L);
}
const attOf = L => { const a = ATT ? +ATT.split(',')[L - 1] : 0; return a > 0 ? a : 0; };
const parOf = L => { const a = PAR ? +PAR.split(',')[L - 1] : 0; return a > 0 ? a : 0; };
function gen(L) { const lv = genAttempt(L, attOf(L)); lv.par = parOf(L) || Math.max(6, lv.pulls * 3); return lv; }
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
.g-crate-push .mapw{position:absolute;inset:0;display:flex;flex-direction:column}
.g-crate-push .packs{flex:none;display:flex;gap:6px;overflow-x:auto;padding:8px 12px;border-bottom:1px solid rgba(160,180,255,.14);scrollbar-width:none}
.g-crate-push .pk{flex:none;display:flex;flex-direction:column;align-items:flex-start;min-height:44px;padding:5px 12px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);font-size:13px;font-weight:700;text-align:left}
.g-crate-push .pk small{font-weight:500;font-size:11px;color:#9aa6cf;font-variant-numeric:tabular-nums}
.g-crate-push .maph{position:relative;flex:1;min-height:0}
.g-crate-push .playw{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;gap:8px;padding:10px 12px 12px;background:radial-gradient(600px 380px at 50% 0,rgba(249,115,22,.16),transparent 70%)}
.g-crate-push.playing .playw{display:flex}.g-crate-push.playing .mapw{display:none}
.g-crate-push .top{display:flex;align-items:center;gap:10px;width:100%;max-width:480px}
.g-crate-push .top .ttl{flex:1;min-width:0;line-height:1.15}
.g-crate-push .top b{display:block;font-size:17px;letter-spacing:-.02em}
.g-crate-push .top span{font-size:12px;color:#b9a994}
.g-crate-push .mv{text-align:right;font-variant-numeric:tabular-nums;font-size:12px;color:#b9a994}
.g-crate-push .mv b{font-size:20px;color:#fff;display:block}
.g-crate-push canvas{flex:none;touch-action:none;border-radius:16px;box-shadow:0 18px 40px rgba(0,0,0,.5)}
.g-crate-push .ctl{display:flex;align-items:center;justify-content:center;gap:22px;width:100%;max-width:480px}
.g-crate-push .pad{display:grid;grid-template-columns:repeat(3,54px);grid-template-rows:repeat(2,54px);gap:6px}
.g-crate-push .pad button{border-radius:14px;background:linear-gradient(180deg,#3a3028,#241d17);border:1px solid rgba(255,220,170,.22);box-shadow:0 4px 0 #14100c,0 8px 14px rgba(0,0,0,.4);display:grid;place-items:center;color:#ffd9a3;transition:transform .08s}
.g-crate-push .pad button:active{transform:translateY(3px);box-shadow:0 1px 0 #14100c}
.g-crate-push .pad svg{width:24px;height:24px}
.g-crate-push .side{display:grid;gap:8px}
.g-crate-push .win{position:absolute;inset:0;z-index:10;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(10,6,3,.82);animation:cpfade .25s ease}
.g-crate-push .wcard{width:100%;max-width:340px;padding:22px 20px 18px;border-radius:24px;text-align:center;background:linear-gradient(180deg,#3a2a1c,#1d1510);border:1px solid rgba(255,200,140,.26);box-shadow:0 24px 70px rgba(0,0,0,.6)}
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
  const mapw = mk('div', 'mapw', null, root), packBar = mk('div', 'packs', null, mapw), mapH = mk('div', 'maph', null, mapw);
  const playw = mk('div', 'playw', null, root);
  const top = mk('div', 'top', null, playw), backB = mk('button', 'btn sm', 'Levels', top);
  const ttl = mk('div', 'ttl', null, top), t1 = mk('b', null, '', ttl), t2 = mk('span', null, '', ttl);
  const mvBox = mk('div', 'mv', null, top), mvN = mk('b', null, '0', mvBox), mvP = mk('span', null, '', mvBox);
  const canvas = mk('canvas', null, null, playw), g = canvas.getContext('2d');
  const ctl = mk('div', 'ctl', null, playw), pad = mk('div', 'pad', null, ctl), side = mk('div', 'side', null, ctl);
  const bPad = mk('button', 'btn sm ghost', ''), bUndo = mk('button', 'btn sm', 'Undo', side), bRe = mk('button', 'btn sm', 'Restart', side), bHelp = mk('button', 'btn sm ghost', 'How to play', side);
  side.appendChild(bPad);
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
  let dead = false, lv = null, st = null, face = 2, hist = [], moves = 0, solved = false, queue = [], anim = null, S = 40, OX = 0, OY = 0, W = 0, H = 0, dpr = 1, raf = 0, dirty = true, bump = null, winT = 0, par = 0;
  const sfx = n => { try { ctx.sfx(n); } catch (e) {} };

  const ls = Arcade.ui.levelSelect(mapH, { count: COUNT, save: ctx.save, cols: 5, title: 'Crate Push', onPick: startLevel });
  const how = Arcade.ui.howTo(root, { key: 'crate-push', title: 'How to play', steps: [
    'Swipe anywhere on the floor, or use the arrows, to walk. Tap a floor tile to walk there.',
    'Walk into a crate to push it. You can push one crate at a time and never pull.',
    'Park every crate on a glowing target spot.',
    'Stuck? Undo is unlimited, and Restart resets the room. Fewer moves earn more stars.'] });
  const chips = PACKS.map((nm, i) => {
    const b = mk('button', 'pk', nm, packBar), sm = mk('small', null, '', b);
    b.addEventListener('click', () => { const t = mapH.querySelector('.lv[data-l="' + (i * PACK + 1) + '"]'); if (t) t.scrollIntoView({ block: 'center', behavior: 'smooth' }); });
    return sm;
  });
  function updPacks() { chips.forEach((sm, i) => { let d = 0; for (let l = i * PACK + 1; l <= (i + 1) * PACK; l++) if (ls.starsOf(l) > 0) d++; sm.textContent = d + ' of ' + PACK; }); }
  updPacks();

  /* ---- play state ---- */
  function startLevel(L) {
    if (dead) return;
    lv = gen(L); par = lv.par; restartState(); root.classList.add('playing');
    t1.textContent = 'Level ' + L; t2.textContent = PACKS[Math.floor((L - 1) / PACK)] + '  ·  ' + lv.crates.length + (lv.crates.length > 1 ? ' crates' : ' crate');
    closeWin(); layout(); dirty = true;
  }
  function restartState() { st = { p: lv.player, c: lv.crates.slice() }; hist = []; moves = 0; solved = false; queue = []; anim = null; face = 2; refresh(); dirty = true; }
  function refresh() { mvN.textContent = String(moves); mvP.textContent = 'moves, par ' + par; bUndo.style.opacity = hist.length ? 1 : .45; }
  function pump() {
    if (anim || solved || !lv) return;
    while (queue.length) {
      const d = queue.shift(), r = step(lv, st, d);
      face = d;
      if (!r) { sfx('bad'); bump = { t0: performance.now(), d }; queue = []; dirty = true; return; }
      hist.push({ p: st.p, c: st.c.slice(), f: face, m: moves });
      anim = { t0: performance.now(), dur: r.ci >= 0 ? 150 : 110, p0: st.p, p1: r.p, ci: r.ci, c0: r.ci >= 0 ? st.c[r.ci] : -1, c1: r.ci >= 0 ? r.c[r.ci] : -1 };
      st = { p: r.p, c: r.c }; moves++; refresh(); sfx(r.ci >= 0 ? 'place' : 'tick'); dirty = true; return;
    }
  }
  function undo() { if (!hist.length || solved) return; const h = hist.pop(); st = { p: h.p, c: h.c }; face = h.f; moves = h.m; queue = []; anim = null; sfx('tap'); refresh(); dirty = true; }
  function onAnimEnd() {
    if (anim.ci >= 0 && lv.tgt[anim.c1] && !lv.tgt[anim.c0]) sfx('good');
    anim = null;
    if (isWin(lv, st.c)) { solved = true; winT = performance.now(); sfx('win'); setTimeout(() => { if (!dead) showWin(); }, 700); return; }
    pump();
  }
  let winEl = null;
  function closeWin() { if (winEl) { winEl.remove(); winEl = null; } }
  function stars() { return moves <= par + Math.max(2, Math.ceil(par * 0.12)) ? 3 : moves <= Math.ceil(par * 1.6) + 6 ? 2 : 1; }
  function showWin() {
    const s = stars(); ls.complete(lv.L, s); updPacks();
    const best = ctx.save.get('bm.' + lv.L, 0); if (!best || moves < best) ctx.save.set('bm.' + lv.L, moves);
    winEl = mk('div', 'win', null, playw); const card = mk('div', 'wcard', null, winEl);
    mk('h3', null, 'Room cleared', card); mk('p', null, moves + ' moves. Best possible: ' + par + (best && best < moves ? '. Your best: ' + best : ''), card);
    const row = mk('div', 'stars', null, card);
    for (let i = 1; i <= 3; i++) { const sp = mk('span', null, null, row); sp.innerHTML = STAR.replace('CLR', i <= s ? 'url(#cps)' : 'rgba(255,255,255,.08)').replace('STR', i <= s ? '#b45309' : 'rgba(255,255,255,.2)'); if (i <= s) { sp.firstChild.classList.add('on'); sp.firstChild.style.animationDelay = (i * 0.18) + 's'; } }
    const wb = mk('div', 'wb', null, card);
    if (lv.L < COUNT) mk('button', 'btn primary block', 'Next level', wb).addEventListener('click', () => startLevel(lv.L + 1));
    mk('button', 'btn', 'Play again', wb).addEventListener('click', () => startLevel(lv.L));
    mk('button', 'btn ghost', 'Level map', wb).addEventListener('click', toMap);
  }
  function toMap() { closeWin(); root.classList.remove('playing'); ls.refresh(); updPacks(); lv = null; }

  /* ---- layout ---- */
  function layout() {
    if (!lv) return;
    const w = ctx.size.w || host.clientWidth, h = ctx.size.h || host.clientHeight;
    const availW = Math.min(w - 20, 560), availH = Math.max(150, h - 64 - 58 - 130 - 24);
    S = Math.max(14, Math.floor(Math.min(availW / lv.w, availH / (lv.h + 0.45))));
    W = S * lv.w; H = Math.round(S * (lv.h + 0.45)); OX = 0; OY = Math.round(S * 0.45);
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
    const hh = S * .3, b = box(x, y, hh, 0, '#7d86a8', '#555d7e', '#434a68', '#2a2f46', S * .08);
    g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1; g.strokeRect(b.px + .5, b.py + .5, b.w - 1, b.d - 1);
    g.strokeStyle = 'rgba(0,0,0,.28)'; g.beginPath(); const fy = b.py + b.d;
    g.moveTo(b.px, fy + hh * .5); g.lineTo(b.px + b.w, fy + hh * .5); g.moveTo(b.px + b.w * .5, fy); g.lineTo(b.px + b.w * .5, fy + hh * .5); g.moveTo(b.px + b.w * .25, fy + hh * .5); g.lineTo(b.px + b.w * .25, fy + hh); g.moveTo(b.px + b.w * .75, fy + hh * .5); g.lineTo(b.px + b.w * .75, fy + hh); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(b.px + 2, b.py + 2, b.w - 4, 2);
  }
  function drawCrate(x, y, on, now) {
    const hh = S * .46, ins = S * .09;
    g.save();
    if (on) { g.fillStyle = 'rgba(255,190,70,.28)'; g.beginPath(); g.arc(x + S / 2, y + S / 2, S * .62, 0, 7); g.fill(); }
    const b = box(x, y, hh, ins, on ? '#ffd98a' : '#d3995a', on ? '#e8a23c' : '#a8702f', on ? '#d88a22' : '#8a5724', on ? '#9a5a10' : '#5b3818', S * .07);
    g.restore();
    g.strokeStyle = on ? 'rgba(120,60,0,.55)' : 'rgba(50,25,5,.5)'; g.lineWidth = Math.max(1, S * .035);
    g.strokeRect(b.px + b.w * .12, b.py + b.d * .12, b.w * .76, b.d * .76);
    g.beginPath(); g.moveTo(b.px + b.w * .12, b.py + b.d * .12); g.lineTo(b.px + b.w * .88, b.py + b.d * .88); g.moveTo(b.px + b.w * .88, b.py + b.d * .12); g.lineTo(b.px + b.w * .12, b.py + b.d * .88); g.stroke();
    g.strokeStyle = 'rgba(40,20,5,.4)'; g.beginPath(); g.moveTo(b.px, b.py + b.d + hh * .5); g.lineTo(b.px + b.w, b.py + b.d + hh * .5); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(b.px + 2, b.py + 1.5); g.lineTo(b.px + b.w - 2, b.py + 1.5); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.strokeRect(b.px + .5, b.py + .5, b.w - 1, b.d + hh - 1);
  }
  function drawPlayer(x, y, f, t) {
    const cx = x + S / 2, base = y + S * .86, bob = Math.sin(t / 220) * S * .012;
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(cx, base, S * .3, S * .1, 0, 0, 7); g.fill();
    const w = S * .5, hgt = S * .66, x0 = cx - w / 2, y0 = base - hgt + bob;
    rr(x0, y0, w, hgt, w * .45); let gr = g.createLinearGradient(x0, y0, x0 + w, y0); gr.addColorStop(0, '#7fd0ff'); gr.addColorStop(.55, '#2f86e6'); gr.addColorStop(1, '#16478f'); g.fillStyle = gr; g.fill();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.stroke();
    const fx = [1, -1, 0, 0][f] * S * .07, fyy = [0, 0, 1, -1][f] * S * .05;
    rr(cx - S * .17 + fx, y0 + hgt * .18 + fyy, S * .34, S * .15, S * .07); g.fillStyle = '#0b2447'; g.fill();
    g.save(); g.fillStyle = '#9ff8ff'; rr(cx - S * .12 + fx, y0 + hgt * .18 + S * .035 + fyy, S * .24, S * .07, S * .035); g.fill(); g.restore();
    g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x0 + w * .15, y0 + hgt * .5, w * .18, hgt * .3);
    g.fillStyle = '#ffb347'; g.fillRect(x0 + w * .1, y0 + hgt * .78, w * .8, hgt * .06);
  }
  const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  function draw(now) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const Wc = lv.w, Hc = lv.h, wall = lv.wall;
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#2a211a'); bg.addColorStop(1, '#16110d'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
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
      const [x, y] = cell(c), px = x * S + OX, py = y * S + OY, chk = (x + y) & 1;
      const fg = g.createLinearGradient(px, py, px + S, py + S); fg.addColorStop(0, chk ? '#5a5047' : '#524940'); fg.addColorStop(1, chk ? '#4b4239' : '#443c34');
      g.fillStyle = fg; g.fillRect(px, py, S, S);
      g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 1; g.strokeRect(px + .5, py + .5, S - 1, S - 1);
      g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(px + 1, py + 1, S - 2, 2);
      if (wall[c - Wc]) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(px, py, S, S * .22); }
    }
    for (let c = 0; c < wall.length; c++) if (wall[c]) { const [x, y] = cell(c); drawWall(x * S + OX, y * S + OY); }
    // targets
    for (const tcell of lv.targets) {
      const [x, y] = cell(tcell), cx = x * S + OX + S / 2, cy = y * S + OY + S / 2, on = st.c.indexOf(tcell) >= 0, p = .55 + .25 * Math.sin(now / 420 + x);
      g.save(); g.strokeStyle = 'rgba(255,170,70,' + (on ? .9 : p) + ')'; g.lineWidth = Math.max(2, S * .07);
      g.beginPath(); g.arc(cx, cy, S * .3, 0, 7); g.stroke(); g.restore();
      g.fillStyle = 'rgba(255,170,70,' + (on ? .4 : .25) + ')'; g.beginPath(); g.moveTo(cx, cy - S * .13); g.lineTo(cx + S * .13, cy); g.lineTo(cx, cy + S * .13); g.lineTo(cx - S * .13, cy); g.closePath(); g.fill();
    }
    // shadows of movers
    cr.forEach(c => { g.fillStyle = 'rgba(0,0,0,.32)'; rr(c[0] * S + OX + S * .12, c[1] * S + OY + S * .2, S * .84, S * .78, S * .1); g.fill(); });
    // sorted objects
    const objs = [];
    cr.forEach((c, i) => { const on = !!lv.tgt[st.c[i]] && !(anim && anim.ci === i && t < 1); objs.push([c[1], 1, () => drawCrate(c[0] * S + OX, c[1] * S + OY, on || (anim && anim.ci === i && t >= 1 && lv.tgt[st.c[i]]), now)]); });
    objs.push([pp[1] + .01, 2, () => drawPlayer(pp[0] * S + OX, pp[1] * S + OY, face, now)]);
    objs.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    objs.forEach(o => o[2]());
    if (solved) { const k = Math.min(1, (now - winT) / 700); g.fillStyle = 'rgba(255,200,110,' + (.18 * (1 - k)) + ')'; g.fillRect(0, 0, W, H); }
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
  bHelp.addEventListener('click', () => how.show());
  ctx.onResize(() => { if (!dead) layout(); });
  return { destroy() { dead = true; cancelAnimationFrame(raf); window.removeEventListener('keydown', key); try { how.close(); ls.destroy(); } catch (e) {} root.remove(); } };
}

function cover() {
  const top = (x, y, w, d) => x + ',' + y + ' ' + (x + w) + ',' + (y + d) + ' ' + x + ',' + (y + 2 * d) + ' ' + (x - w) + ',' + (y + d);
  const cube = (cx, cy, s, h, c) => {
    const a = [cx, cy - h], r = [cx + s, cy + s / 2 - h], l = [cx - s, cy + s / 2 - h], b = [cx, cy + s - h];
    return '<polygon points="' + l + ' ' + b + ' ' + [b[0], b[1] + h] + ' ' + [l[0], l[1] + h] + '" fill="' + c[2] + '"/>' +
      '<polygon points="' + b + ' ' + r + ' ' + [r[0], r[1] + h] + ' ' + [b[0], b[1] + h] + '" fill="' + c[3] + '"/>' +
      '<polygon points="' + a + ' ' + r + ' ' + b + ' ' + l + '" fill="' + c[0] + '"/>' +
      '<polyline points="' + [l[0] + 8, l[1] + 4 + h * 0] + ' ' + [b[0], b[1] - 8] + ' ' + [r[0] - 8, r[1] + 4] + '" fill="none" stroke="' + c[1] + '" stroke-width="3" opacity=".7"/>' +
      '<line x1="' + (cx - s * .5) + '" y1="' + (cy + s * .25 - h) + '" x2="' + (cx + s * .5) + '" y2="' + (cy + s * .25 - h) + '" stroke="' + c[1] + '" stroke-width="2.5" opacity=".6"/>' +
      '<line x1="' + l[0] + '" y1="' + (l[1] + h * .5) + '" x2="' + b[0] + '" y2="' + (b[1] + h * .5) + '" stroke="#2a1505" stroke-width="2" opacity=".45"/>' +
      '<line x1="' + b[0] + '" y1="' + (b[1] + h * .5) + '" x2="' + r[0] + '" y2="' + (r[1] + h * .5) + '" stroke="#2a1505" stroke-width="2" opacity=".45"/>';
  };
  let o = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><radialGradient id="cp-bg" cx=".5" cy=".3" r=".95"><stop offset="0" stop-color="#7a3a12"/><stop offset="1" stop-color="#1c0d05"/></radialGradient>' +
    '<filter id="cp-bl"><feGaussianBlur stdDeviation="9"/></filter><radialGradient id="cp-gw"><stop offset="0" stop-color="#ffcf70" stop-opacity=".9"/><stop offset="1" stop-color="#ff8a1f" stop-opacity="0"/></radialGradient></defs>' +
    '<rect width="512" height="512" fill="url(#cp-bg)"/>';
  // iso floor 4x4 around (256, 250)
  const ox = 256, oy = 118, s = 56;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const x = ox + (i - j) * s, y = oy + (i + j) * s / 2, c = (i + j) % 2 ? '#5b5047' : '#4d443c';
    o += '<polygon points="' + x + ',' + y + ' ' + (x + s) + ',' + (y + s / 2) + ' ' + x + ',' + (y + s) + ' ' + (x - s) + ',' + (y + s / 2) + '" fill="' + c + '" stroke="rgba(0,0,0,.35)" stroke-width="2"/>';
  }
  const at = (i, j) => [ox + (i - j) * s, oy + (i + j) * s / 2 + s / 2];
  const t1 = at(2, 1), t2 = at(1, 2);
  o += '<ellipse cx="' + t1[0] + '" cy="' + t1[1] + '" rx="40" ry="20" fill="url(#cp-gw)"/><ellipse cx="' + t1[0] + '" cy="' + t1[1] + '" rx="30" ry="15" fill="none" stroke="#ffb15a" stroke-width="4"/>';
  o += '<ellipse cx="' + t2[0] + '" cy="' + t2[1] + '" rx="30" ry="15" fill="none" stroke="#ffb15a" stroke-width="4" opacity=".8"/>';
  const c1 = at(1, 0), c2 = at(3, 3), c3 = at(2, 1);
  o += '<ellipse cx="' + (c1[0] + 8) + '" cy="' + (c1[1] + 14) + '" rx="46" ry="22" fill="#000" opacity=".4" filter="url(#cp-bl)"/>';
  o += cube(c3[0], c3[1] + 6, 34, 36, ['#ffd98a', '#7a3f08', '#d88a22', '#a8620f']);
  o += '<ellipse cx="' + (c2[0] + 8) + '" cy="' + (c2[1] + 14) + '" rx="46" ry="22" fill="#000" opacity=".4" filter="url(#cp-bl)"/>';
  o += cube(c1[0], c1[1] + 6, 34, 36, ['#d3995a', '#5b3818', '#8a5724', '#5b3818']);
  o += cube(c2[0], c2[1] + 6, 34, 36, ['#d3995a', '#5b3818', '#8a5724', '#5b3818']);
  // wall block back corner
  const w1 = at(0, 0);
  o += cube(w1[0], w1[1] - 4, 38, 44, ['#8791b3', '#5b6384', '#434a68', '#2a2f46']);
  return o + '</svg>';
}

const G = {
  id: 'crate-push', title: 'Crate Push', tagline: 'Shove every crate onto its spot.',
  how: 'Push crates around the warehouse floor and park each one on a glowing target. You can push but never pull, so plan ahead. 120 rooms in six packs, with unlimited undo.',
  colors: ['#f97316', '#431a07'], kind: 'solo', cat: 'puzzle', players: { min: 1, max: 1 }, modes: [],
  cover, mount, core: { gen, genAttempt, params, solveOpt, step, walk, isWin, boxDist, COUNT }
};
Arcade.register(G);
})();
