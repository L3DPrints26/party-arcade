(function () {
'use strict';
const COUNT = 150, PACK = 30;
const PACKS = ['5x5', '6x6', '7x7', '8x8', '9x9'];
const PAL = ['#ff0000', '#008d00', '#2147ff', '#eeee00', '#ff8000', '#00ffff', '#ff0ac9', '#a52a2a', '#8000a8', '#ffffff', '#a0a0a0', '#00ff00', '#bdb76b', '#00008b', '#008080', '#ff7fb0'];
// Attempt index per level for the generator (picked offline for a single solution where one was found).
const ATT = '16,3,11,2,1,8,7,27,3,3,19,6,8,6,2,6,2,7,3,2,8,0,11,3,2,6,9,9,1,6,1,32,4,8,39,2,5,2,3,11,4,16,10,8,1,9,18,1,6,10,31,12,7,12,5,5,0,3,39,8,227,30,119,331,322,0,128,0,4,0,5,241,305,126,73,30,213,167,107,0,0,0,68,208,71,0,58,167,0,50,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,243,0,0,68,0,176,0,0,268,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0';

/* ---------------- generation and rules (pure) ---------------- */
function rng(seed) {
  let a = seed >>> 0;
  return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function params(L) {
  const n = 5 + Math.floor((L - 1) / PACK);
  return { n, walls: 0, bridges: 0, warps: 0, avg: 5 + (n - 5) * 0.5 };
}
function nbCell(c, d, n) {
  const x = c % n, y = (c / n) | 0;
  const nx = x + (d === 0 ? 1 : d === 1 ? -1 : 0), ny = y + (d === 2 ? 1 : d === 3 ? -1 : 0);
  return nx < 0 || ny < 0 || nx >= n || ny >= n ? -1 : ny * n + nx;
}
// kind: 0 open, 1 wall, 2 bridge, 3 portal
function tryGen(L, seed) {
  const P = params(L), n = P.n, N = n * n, R = rng(seed), ri = k => Math.floor(R() * k);
  const kind = new Uint8Array(N), used = new Uint8Array(N), part = new Int16Array(N).fill(-1);
  const paths = [];
  for (let t = 0; t < P.bridges; t++) for (let a = 0; a < 80; a++) {
    const x = 1 + ri(n - 2), y = 1 + ri(n - 2), c = y * n + x, nb = [c - 1, c + 1, c - n, c + n];
    if (used[c] || nb.some(q => used[q])) continue;
    used[c] = 1; nb.forEach(q => used[q] = 1); kind[c] = 2;
    paths.push([c - 1, c, c + 1], [c - n, c, c + n]); break;
  }
  for (let t = 0; t < P.walls; t++) for (let a = 0; a < 60; a++) { const c = ri(N); if (used[c]) continue; used[c] = 1; kind[c] = 1; break; }
  for (let t = 0; t < P.warps; t++) for (let a = 0; a < 200; a++) {
    const c1 = ri(N), c2 = ri(N);
    if (used[c1] || used[c2] || Math.abs(c1 % n - c2 % n) + Math.abs(((c1 / n) | 0) - ((c2 / n) | 0)) < 4) continue;
    used[c1] = used[c2] = 1; kind[c1] = kind[c2] = 3; part[c1] = c2; part[c2] = c1; paths.push([c1, c2]); break;
  }
  for (let c = 0; c < N; c++) if (!used[c]) paths.push([c]);
  let total = 0; paths.forEach(p => total += p.length);
  const k = Math.max(2, Math.round(total / P.avg));
  let maxLen = Math.ceil(P.avg * 1.8), live = paths.length;
  for (let it = 0; it < N * 40 && live > k; it++) {
    const owner = new Int32Array(N).fill(-1);
    paths.forEach((p, i) => { if (p) { owner[p[0]] = i; owner[p[p.length - 1]] = i; } });
    const short = [], all = [];
    paths.forEach((p, i) => { if (p) { all.push(i); if (p.length < 3) short.push(i); } });
    let opts = [];
    for (const pool of [short, all]) {
      for (const i of pool) {
        const p = paths[i], ends = p.length === 1 ? [p[0]] : [p[0], p[p.length - 1]];
        for (const e of ends) for (let d = 0; d < 4; d++) {
          const f = nbCell(e, d, n); if (f < 0 || kind[f] === 1 || kind[f] === 2) continue;
          const q = owner[f]; if (q < 0 || q === i || paths[q].length + p.length > maxLen) continue;
          opts.push([i, e, f, q]);
        }
      }
      if (opts.length) break;
    }
    if (!opts.length) { if (live > PAL.length && maxLen < N) { maxLen = Math.ceil(maxLen * 1.5); continue; } break; }
    const [i, e, f, q] = opts[ri(opts.length)];
    let A = paths[i], B = paths[q];
    if (A[A.length - 1] !== e) A = A.slice().reverse();
    if (B[0] !== f) B = B.slice().reverse();
    paths[i] = A.concat(B); paths[q] = null; live--;
  }
  const sol = paths.filter(Boolean);
  if (sol.length < 2 || sol.length > PAL.length) return null;
  for (let i = 0; i < sol.length; i++) {
    const p = sol[i];
    if (p.length < 3 || kind[p[0]] > 1 || kind[p[p.length - 1]] > 1) return null;
    if (R() < 0.5) sol[i] = p.slice().reverse();
  }
  const lv = mkLevel(L, n, kind, part, sol);
  return check(lv, sol) ? lv : null;
}
function mkLevel(L, n, kind, part, sol) {
  const endOf = new Int8Array(n * n).fill(-1);
  const ends = sol.map((p, i) => { endOf[p[0]] = i; endOf[p[p.length - 1]] = i; return [p[0], p[p.length - 1]]; });
  return { L, n, kind, partner: part, endOf, ends, sol, k: sol.length };
}
function genAttempt(L, attempt) {
  for (let t = 0; t < 600; t++) { const lv = tryGen(L, L * 100003 + attempt * 7919 + t * 131 + 17); if (lv) return lv; }
  throw new Error('level generation failed ' + L);
}
function attemptOf(L) { return ATT ? (+ATT.split(',')[L - 1] || 0) : 0; }
function gen(L) { return genAttempt(L, attemptOf(L)); }

// Full rule check of a set of paths (arrays of cells including bridge cells): used for the win test, the generator and the solver.
function check(lv, paths) {
  const n = lv.n, N = n * n, kind = lv.kind, part = lv.partner;
  const occ = new Uint8Array(N), lane = new Uint8Array(N);
  for (let i = 0; i < lv.k; i++) {
    const p = paths[i]; if (!p || p.length < 2) return false;
    const a = lv.ends[i][0], b = lv.ends[i][1];
    if (!((p[0] === a && p[p.length - 1] === b) || (p[0] === b && p[p.length - 1] === a))) return false;
    for (let j = 0; j < p.length; j++) {
      const c = p[j]; if (kind[c] === 1) return false;
      if (j > 0) {
        const q = p[j - 1], adj = Math.abs(c % n - q % n) + Math.abs(((c / n) | 0) - ((q / n) | 0)) === 1;
        if (!adj && !(kind[c] === 3 && part[c] === q)) return false;
      }
      if (kind[c] === 2) {
        if (j === 0 || j === p.length - 1) return false;
        const d1 = c - p[j - 1], d2 = p[j + 1] - c;
        if (d1 !== d2 || (Math.abs(d1) !== 1 && Math.abs(d1) !== n)) return false;
        const ax = Math.abs(d1) === 1 ? 1 : 2;
        if (lane[c] & ax) return false; lane[c] |= ax;
      } else { if (occ[c]) return false; occ[c] = 1; }
      if (kind[c] === 3 && !((j > 0 && p[j - 1] === part[c]) || (j < p.length - 1 && p[j + 1] === part[c]))) return false;
    }
  }
  for (let c = 0; c < N; c++) {
    if ((kind[c] === 0 || kind[c] === 3) && !occ[c]) return false;
    if (kind[c] === 2 && lane[c] !== 3) return false;
  }
  return true;
}

// Exhaustive solver (counts up to `limit` solutions). Grows both ends of every pipe. Returns { sols, nodes, capped }.
function solve(lv, limit, cap) {
  const n = lv.n, N = n * n, K = lv.k, kind = lv.kind, part = lv.partner;
  const occ = new Int16Array(N).fill(-1), lane = new Uint8Array(N);
  const head = [], path = [], done = new Uint8Array(K);
  for (let i = 0; i < K; i++) for (let s = 0; s < 2; s++) { head.push(lv.ends[i][s]); path.push([lv.ends[i][s]]); occ[lv.ends[i][s]] = i; }
  const NB = new Int16Array(N * 4); for (let c = 0; c < N; c++) for (let d = 0; d < 4; d++) NB[c * 4 + d] = nbCell(c, d, n);
  const sols = []; let nodes = 0, capped = false;
  const free = c => occ[c] === -1 && kind[c] !== 1 && kind[c] !== 2;
  const isHead = (c, o) => { const i = occ[c]; return i >= 0 && !done[i] && (head[2 * i] === c || head[2 * i + 1] === c); };
  function genMoves(ag) {
    const out = [], h = head[ag], i = ag >> 1, other = head[ag ^ 1];
    for (let d = 0; d < 4; d++) {
      let t = NB[h * 4 + d]; if (t < 0 || kind[t] === 1) continue;
      const steps = [], lanes = []; let ok = true;
      while (kind[t] === 2) {
        const bit = d < 2 ? 1 : 2;
        if (lane[t] & bit) { ok = false; break; }
        lanes.push(t, bit); steps.push(t); t = NB[t * 4 + d];
        if (t < 0 || kind[t] === 1) { ok = false; break; }
      }
      if (!ok) continue;
      if (t === other) { out.push({ steps, lanes, join: true, to: h }); continue; }
      if (occ[t] !== -1) continue;
      steps.push(t);
      if (kind[t] === 3) { const b = part[t]; if (occ[b] !== -1) continue; steps.push(b); t = b; }
      out.push({ steps, lanes, join: false, to: t });
    }
    return out;
  }
  const seen = new Int32Array(N), q = new Int32Array(N); let stamp = 0;
  function prune() {
    for (let c = 0; c < N; c++) {
      if (!free(c)) continue;
      let cnt = 0;
      for (let d = 0; d < 4; d++) {
        const o = NB[c * 4 + d]; if (o < 0) continue;
        const kk = kind[o];
        if (kk === 1) continue;
        if (kk === 2) { if (lane[o] !== 3) cnt++; }
        else if (occ[o] === -1) cnt++;
        else if (isHead(o)) cnt++;
      }
      if (kind[c] === 3 && free(part[c])) cnt++;
      if (cnt < 2) return false;
    }
    const reach = new Uint8Array(N);
    for (let i = 0; i < K; i++) {
      if (done[i]) continue;
      const src = head[2 * i], dst = head[2 * i + 1];
      stamp++; let qh = 0, qt = 0; q[qt++] = src; seen[src] = stamp; let hit = false;
      while (qh < qt) {
        const c = q[qh++];
        for (let d = 0; d < 4; d++) {
          const o = NB[c * 4 + d]; if (o < 0 || seen[o] === stamp || kind[o] === 1) continue;
          if (o === dst) { hit = true; continue; }
          if (kind[o] === 2 ? lane[o] === 3 : occ[o] !== -1) continue;
          seen[o] = stamp; reach[o] = 1; q[qt++] = o;
        }
        if (kind[c] === 3 && seen[part[c]] !== stamp && free(part[c])) { seen[part[c]] = stamp; reach[part[c]] = 1; q[qt++] = part[c]; }
      }
      if (!hit) return false;
    }
    for (let c = 0; c < N; c++) if (free(c) && !reach[c]) return false;
    return true;
  }
  function rec() {
    if (++nodes > cap) { capped = true; return; }
    let ba = -1, bm = null;
    for (let i = 0; i < K; i++) {
      if (done[i]) continue;
      for (let s = 0; s < 2; s++) {
        const m = genMoves(2 * i + s);
        if (!bm || m.length < bm.length) { bm = m; ba = 2 * i + s; if (!m.length) return; }
      }
    }
    if (ba < 0) {
      for (let c = 0; c < N; c++) { if ((kind[c] === 0 || kind[c] === 3) && occ[c] < 0) return; if (kind[c] === 2 && lane[c] !== 3) return; }
      sols.push(Array.from({ length: K }, (_, i) => path[2 * i].concat(path[2 * i + 1].slice().reverse()))); return;
    }
    const ci = ba >> 1;
    for (const m of bm) {
      const old = head[ba];
      for (const c of m.steps) { path[ba].push(c); if (kind[c] !== 2) occ[c] = ci; }
      for (let t = 0; t < m.lanes.length; t += 2) lane[m.lanes[t]] |= m.lanes[t + 1];
      head[ba] = m.to; if (m.join) done[ci] = 1;
      if (prune()) rec();
      for (let t = 0; t < m.lanes.length; t += 2) lane[m.lanes[t]] &= ~m.lanes[t + 1];
      for (const c of m.steps) { path[ba].pop(); if (kind[c] !== 2) occ[c] = -1; }
      head[ba] = old; if (m.join) done[ci] = 0;
      if (sols.length >= limit || capped) return;
    }
  }
  if (prune()) rec();
  return { sols, nodes, capped };
}

/* ---------------- UI ---------------- */
const CSS = `
.g-link-flow{position:absolute;inset:0;display:flex;flex-direction:column;color:#fff;background:#000;user-select:none;-webkit-user-select:none;touch-action:manipulation;overflow:hidden}
.g-link-flow .mapw{position:absolute;inset:0;display:flex;flex-direction:column}
.g-link-flow .packs{flex:none;display:flex;gap:6px;overflow-x:auto;padding:8px 12px;border-bottom:1px solid #333;scrollbar-width:none}
.g-link-flow .pk{flex:none;display:flex;flex-direction:column;align-items:flex-start;min-height:44px;padding:5px 12px;border-radius:8px;background:#161616;border:1px solid #333;font-size:13px;font-weight:700;text-align:left}
.g-link-flow .pk small{font-weight:500;font-size:11px;color:#9aa6cf;font-variant-numeric:tabular-nums}
.g-link-flow .maph{position:relative;flex:1;min-height:0}
.g-link-flow .playw{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;gap:8px;padding:10px 12px 12px;background:#000}
.g-link-flow.playing .playw{display:flex}.g-link-flow.playing .mapw{display:none}
.g-link-flow .top{display:flex;align-items:center;gap:10px;width:100%;max-width:480px}
.g-link-flow .top .ttl{flex:1;min-width:0;line-height:1.15}
.g-link-flow .top b{display:block;font-size:17px;letter-spacing:-.02em}
.g-link-flow .top span{font-size:12px;color:#9aa6cf}
.g-link-flow .stat{display:flex;justify-content:space-between;gap:10px;width:100%;max-width:480px;font-size:15px;font-weight:700;font-variant-numeric:tabular-nums}
.g-link-flow .msg{min-height:18px;font-size:13px;color:#ffe45c}
.g-link-flow canvas{flex:none;touch-action:none}
.g-link-flow .tools{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
.g-link-flow .win{position:absolute;inset:0;z-index:10;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.75);animation:lffade .25s ease}
.g-link-flow .wcard{width:100%;max-width:340px;padding:22px 20px 18px;border-radius:14px;text-align:center;background:#161616;border:2px solid #555}
.g-link-flow .wcard h3{margin:0 0 4px;font-size:24px;font-weight:800;letter-spacing:-.03em}
.g-link-flow .wcard p{margin:0 0 12px;color:#9aa6cf;font-size:14px}
.g-link-flow .stars{display:flex;justify-content:center;gap:8px;margin:6px 0 10px}
.g-link-flow .stars svg{width:44px;height:44px}
.g-link-flow .wb{display:grid;gap:8px}
@keyframes lffade{from{opacity:0}to{opacity:1}}
@keyframes lfpop{0%{transform:scale(.3);opacity:0}70%{transform:scale(1.2)}100%{transform:scale(1);opacity:1}}
.g-link-flow .stars svg.on{animation:lfpop .45s ease both}
`;
if (typeof Arcade !== 'undefined' && Arcade.css) Arcade.css(CSS);

function mk(tag, cls, txt, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; }
function rgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function mix(h, t, to) { const c = rgb(h), o = to || [255, 255, 255]; return 'rgb(' + c.map((v, i) => Math.round(v + (o[i] - v) * t)).join(',') + ')'; }
function alpha(h, a) { return 'rgba(' + rgb(h).join(',') + ',' + a + ')'; }
const STAR = '<svg viewBox="0 0 24 24"><defs><linearGradient id="lfs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset="1" stop-color="#f59e0b"/></linearGradient></defs><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z" fill="CLR" stroke="STR" stroke-width="1.2" stroke-linejoin="round"/></svg>';

function mount(host, ctx) {
  const root = mk('div', 'g-link-flow', null, host);
  const mapw = mk('div', 'mapw', null, root), packBar = mk('div', 'packs', null, mapw), mapH = mk('div', 'maph', null, mapw);
  const playw = mk('div', 'playw', null, root);
  const top = mk('div', 'top', null, playw), backB = mk('button', 'btn sm', 'Levels', top);
  const ttl = mk('div', 'ttl', null, top), t1 = mk('b', null, '', ttl), t2 = mk('span', null, '', ttl);
  const stat = mk('div', 'stat', null, playw), sF = mk('span', null, '', stat), sM = mk('span', null, '', stat), sP = mk('span', null, '', stat);
  const canvas = mk('canvas', null, null, playw), g = canvas.getContext('2d');
  const msg = mk('div', 'msg', '', playw);
  const tools = mk('div', 'tools', null, playw);
  const bUndo = mk('button', 'btn sm', 'Undo', tools), bHint = mk('button', 'btn sm', 'Hint', tools), bRe = mk('button', 'btn sm', 'Restart', tools), bHelp = mk('button', 'btn sm ghost', 'Help', tools), bFill = mk('button', 'btn sm ghost', '', tools);
  let lastCol = -1, pid = null, needFill = ctx.save.get('opt.fill', true) !== false, dead = false, lv = null, paths = [], cur = -1, stroking = false, off = [0, 0], lastPhys = null, moves = 0, hintUsed = false, solved = false, hist = [], snapStr = '', winT = 0, dirty = true, S = 40, OX = 0, OY = 0, raf = 0, dpr = 1, W = 0, H = 0;
  const sfx = n => { try { ctx.sfx(n); } catch (e) {} };

  const ls = Arcade.ui.levelSelect(mapH, { count: COUNT, save: ctx.save, cols: 5, title: 'Link Flow', onPick: startLevel });
  const how = Arcade.ui.howTo(root, { key: 'link-flow', title: 'How to play', steps: [
    'Drag from a dot to the other dot of the same color to draw a pipe.',
    'Pipes cannot cross or overlap. Drawing over another pipe cuts it.',
    'Connect every color and cover the whole board.',
    'A move is counted each time you start drawing a different color. One move per color is a perfect solve.'] });
  const chips = PACKS.map((nm, i) => {
    const b = mk('button', 'pk', nm, packBar), sm = mk('small', null, '', b);
    b.addEventListener('click', () => { const t = mapH.querySelector('.lv[data-l="' + (i * PACK + 1) + '"]'); if (t) t.scrollIntoView({ block: 'center', behavior: 'smooth' }); });
    return sm;
  });
  function updPacks() { chips.forEach((sm, i) => { let d = 0; for (let l = i * PACK + 1; l <= (i + 1) * PACK; l++) if (ls.starsOf(l) > 0) d++; sm.textContent = d + ' of ' + PACK; }); }
  updPacks();

  /* ---- state helpers ---- */
  const X = c => c % lv.n, Y = c => (c / lv.n) | 0;
  const snap = () => JSON.stringify(paths);
  function occHit(c) { for (let i = 0; i < paths.length; i++) { const j = paths[i].indexOf(c); if (j >= 0) return { pi: i, idx: j }; } return null; }
  function laneHit(c, ax) {
    const n = lv.n;
    for (let i = 0; i < paths.length; i++) { const p = paths[i]; for (let j = 1; j < p.length - 1; j++) if (p[j] === c && (Math.abs(p[j] - p[j - 1]) === 1 ? 1 : 2) === ax) return { pi: i, idx: j }; }
    return null;
  }
  function fixTail(pi) {
    const p = paths[pi];
    for (;;) {
      const l = p.length; if (l <= 1) break; const c = p[l - 1];
      if (lv.kind[c] === 2 || (lv.kind[c] === 3 && p[l - 2] !== lv.partner[c])) { p.pop(); continue; }
      break;
    }
  }
  function cutTo(pi, len) {
    const p = paths[pi];
    if (pi === cur) for (let t = len; t < p.length - 1; t++) if (lv.kind[p[t + 1]] === 3 && lv.partner[p[t + 1]] === p[t] && lv.kind[p[t]] === 3) { off[0] -= X(p[t + 1]) - X(p[t]); off[1] -= Y(p[t + 1]) - Y(p[t]); }
    p.length = Math.max(1, len); fixTail(pi);
  }
  function tryStep(n) {
    const L = lv, nn = L.n, p = paths[cur]; if (!p || !p.length) return;
    const h = p[p.length - 1];
    if (n === h || L.kind[n] === 1) return;
    const j = p.indexOf(n);
    if (L.kind[n] !== 2 && j >= 0) {
      if (j < p.length - 1) { const before = p.length; cutTo(cur, j + 1); if (p.length < before) { dirty = true; sfx('tick'); } }
      return;
    }
    if (p.length > 1 && L.endOf[h] === cur && h !== p[0]) return;
    const hx = X(h), hy = Y(h), dx = X(n) - hx, dy = Y(n) - hy;
    if (Math.abs(dx) + Math.abs(dy) !== 1) return;
    let land = n; const cuts = []; const add = [n];
    if (L.kind[n] === 2) {
      const ax = dx ? 1 : 2, lx = X(n) + dx, ly = Y(n) + dy;
      if (lx < 0 || ly < 0 || lx >= nn || ly >= nn) return;
      land = ly * nn + lx; if (L.kind[land] === 1 || L.kind[land] === 2) return;
      const hit = laneHit(n, ax); if (hit) { if (hit.pi === cur) return; cuts.push(hit); }
      add.push(land);
    }
    const e = L.endOf[land];
    if (e >= 0 && (e !== cur || land === p[0])) return;
    if (L.kind[land] === 3) { const b = L.partner[land]; if (L.endOf[b] >= 0) return; add.push(b); }
    for (const c of add) {
      if (L.kind[c] === 2) continue;
      if (p.indexOf(c) >= 0) return;
      const o = occHit(c); if (o) { if (o.pi === cur) return; cuts.push(o); }
    }
    const byPi = {}; cuts.forEach(o => { byPi[o.pi] = Math.min(byPi[o.pi] == null ? 1e9 : byPi[o.pi], o.idx); });
    const cutKeys = Object.keys(byPi);
    cutKeys.forEach(k => cutTo(+k, byPi[k]));
    for (let t = 0; t < add.length; t++) {
      const c = add[t]; p.push(c);
      if (t > 0 && L.kind[c] === 3 && L.kind[add[t - 1]] === 3 && L.partner[c] === add[t - 1]) { off[0] += X(c) - X(add[t - 1]); off[1] += Y(c) - Y(add[t - 1]); }
    }
    dirty = true; sfx(cutKeys.length ? 'pop' : 'tick');
    if (L.endOf[p[p.length - 1]] === cur && p[p.length - 1] !== p[0]) sfx('good');
  }
  function snapIdx(p, j) {
    const c = p[j];
    if (lv.kind[c] === 2) return Math.min(p.length - 1, j + 1);
    if (lv.kind[c] === 3 && p[j + 1] === lv.partner[c]) return j + 1;
    return j;
  }
  const joined = (p, i) => p.length > 1 && lv.endOf[p[p.length - 1]] === i && p[p.length - 1] !== p[0];
  // Walk the pipe toward the cell under the finger, so diagonal or slightly sloppy drags never stall it.
  function walkTo(cx, cy) {
    for (let k = 0; k < lv.n * 2; k++) {
      const p = paths[cur], h = p[p.length - 1], tx = cx + off[0], ty = cy + off[1];
      if (tx < 0 || ty < 0 || tx >= lv.n || ty >= lv.n) return;
      const t = ty * lv.n + tx, dx = tx - X(h), dy = ty - Y(h), dist = Math.abs(dx) + Math.abs(dy);
      if (!dist) return;
      if (lv.kind[t] !== 2 && p.indexOf(t) >= 0) { tryStep(t); return; }
      if (dist > 4) return;
      const opt = [];
      if (dx) opt.push([h + Math.sign(dx), Math.abs(dx)]);
      if (dy) opt.push([h + Math.sign(dy) * lv.n, Math.abs(dy)]);
      const cost = c => { const o = occHit(c); return o && o.pi !== cur ? 1 : 0; };
      opt.sort((a, b) => cost(a[0]) - cost(b[0]) || b[1] - a[1]);
      let moved = false;
      for (const [c] of opt) { const len = p.length, last = p[len - 1]; tryStep(c); const q = paths[cur]; if (q.length !== len || q[q.length - 1] !== last) { moved = true; if (lv.kind[c] === 2 && dist === 1) return; break; } }
      if (!moved) return;
    }
  }
  function begin(c) {
    let ci = lv.endOf[c];
    const before = snap();
    if (ci >= 0) paths[ci] = [c];
    else { const o = occHit(c); if (!o) return false; ci = o.pi; const p = paths[ci]; paths[ci] = p.slice(0, snapIdx(p, o.idx) + 1); }
    cur = ci; off = [0, 0]; snapStr = before; stroking = true; dirty = true; return true;
  }
  function endStroke() {
    if (!stroking) return; stroking = false;
    const after = snap();
    if (after !== snapStr) { hist.push([snapStr, moves, lastCol]); if (cur !== lastCol) { moves++; lastCol = cur; } sfx('place'); }
    cur = -1; dirty = true; refreshUI(); testWin();
  }
  function testWin() {
    if (solved || !lv) return;
    if (check(lv, paths) || (!needFill && paths.every(joined))) { solved = true; winT = performance.now(); sfx('win'); setTimeout(() => { if (!dead) showWin(); }, 650); }
  }

  /* ---- level flow ---- */
  function startLevel(L) {
    if (dead) return;
    lv = gen(L); paths = lv.sol.map((s, i) => [s[0]]); paths = lv.ends.map(e => []);
    hist = []; moves = 0; hintUsed = false; solved = false; stroking = false; cur = -1;
    root.classList.add('playing');
    const pk = Math.floor((L - 1) / PACK);
    t1.textContent = 'Level ' + L; t2.textContent = PACKS[pk] + ' board';
    lastCol = -1;
    closeWin(); layout(); refreshUI(); dirty = true;
  }
  function restart() { if (!lv || solved) return; paths = lv.ends.map(() => []); hist = []; moves = 0; lastCol = -1; hintUsed = false; refreshUI(); dirty = true; }
  function undo() { if (!hist.length || solved) return; const h = hist.pop(); paths = JSON.parse(h[0]); moves = h[1]; lastCol = h[2]; sfx('tap'); refreshUI(); dirty = true; }
  function hint() {
    if (!lv || solved) return;
    const i = lv.sol.findIndex((s, k) => { const p = paths[k]; return !(p.length === s.length && (p.every((c, j) => c === s[j]) || p.every((c, j) => c === s[s.length - 1 - j]))); });
    if (i < 0) return;
    hist.push([snap(), moves, lastCol]); hintUsed = true;
    const s = lv.sol[i], set = new Set(s.filter(c => lv.kind[c] !== 2));
    paths.forEach((p, k) => {
      if (k === i) return;
      const j = p.findIndex((c, t) => (lv.kind[c] !== 2 && set.has(c)) || (lv.kind[c] === 2 && s.indexOf(c) > 0 && (Math.abs(p[t] - p[t - 1]) === 1) === (Math.abs(s[s.indexOf(c)] - s[s.indexOf(c) - 1]) === 1)));
      if (j >= 0) { paths[k] = p.slice(0, Math.max(1, j)); fixTail(k); }
    });
    paths[i] = s.slice(); sfx('good'); moves++; lastCol = i; refreshUI(); dirty = true; testWin();
  }
  function stars() { const k = lv.k; let st = moves <= k ? 3 : moves <= k * 2 ? 2 : 1; if (hintUsed) st = Math.min(st, 2); return st; }
  let winEl = null;
  function closeWin() { if (winEl) { winEl.remove(); winEl = null; } }
  function showWin() {
    const st = stars(); ls.complete(lv.L, st); updPacks();
    const best = ctx.save.get('bm.' + lv.L, 0); if (!best || moves < best) ctx.save.set('bm.' + lv.L, moves);
    winEl = mk('div', 'win', null, playw); const card = mk('div', 'wcard', null, winEl);
    mk('h3', null, moves <= lv.k && !hintUsed ? 'Perfect' : 'Level complete', card); mk('p', null, moves + ' moves' + (hintUsed ? ', hint used' : '') + (best && best <= moves ? '' : '. New best'), card);
    const row = mk('div', 'stars', null, card);
    for (let i = 1; i <= 3; i++) { const s = mk('span', null, null, row); s.innerHTML = STAR.replace('CLR', i <= st ? 'url(#lfs)' : 'rgba(255,255,255,.08)').replace('STR', i <= st ? '#b45309' : 'rgba(255,255,255,.2)'); const sv = s.firstChild; if (i <= st) { sv.classList.add('on'); sv.style.animationDelay = (i * 0.18) + 's'; } }
    const wb = mk('div', 'wb', null, card);
    if (lv.L < COUNT) mk('button', 'btn primary block', 'Next level', wb).addEventListener('click', () => startLevel(lv.L + 1));
    mk('button', 'btn', 'Play again', wb).addEventListener('click', () => startLevel(lv.L));
    mk('button', 'btn ghost', 'Level map', wb).addEventListener('click', toMap);
  }
  function toMap() { closeWin(); root.classList.remove('playing'); ls.refresh(); updPacks(); lv = null; }
  function refreshUI() {
    if (!lv) return;
    let linked = 0, fill = 0, need = 0;
    const cov = new Uint8Array(lv.n * lv.n);
    lv.ends.forEach((e, i) => { const p = paths[i]; if (joined(p, i)) linked++; p.forEach(c => { cov[c] = 1; }); });
    for (let c = 0; c < cov.length; c++) { need++; if (cov[c]) fill++; }
    const pct = need ? Math.floor(100 * fill / need) : 100, best = ctx.save.get('bm.' + lv.L, 0);
    sF.textContent = 'flows: ' + linked + '/' + lv.k; sM.textContent = 'moves: ' + moves + '  best: ' + (best || '-'); sP.textContent = 'pipe: ' + pct + '%';
    msg.textContent = linked === lv.k && pct < 100 && needFill ? 'All connected. Now cover every square.' : '';
    bFill.textContent = needFill ? 'Fill board: on' : 'Fill board: off';
    bUndo.disabled = !hist.length; bUndo.style.opacity = hist.length ? 1 : .45;
  }

  /* ---- layout and draw ---- */
  function layout() {
    if (!lv) return;
    const w = ctx.size.w || host.clientWidth, h = ctx.size.h || host.clientHeight;
    const avail = Math.max(120, Math.min(w - 24, h - 190, 560));
    S = Math.floor(avail / lv.n); W = S * lv.n; H = W;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    dirty = true; kick();
  }
  const cc = c => [(X(c) + .5) * S, (Y(c) + .5) * S];
  function runs(p) {
    const out = []; let cur2 = [p[0]];
    for (let j = 1; j < p.length; j++) {
      const a = p[j - 1], b = p[j];
      if (Math.abs(X(a) - X(b)) + Math.abs(Y(a) - Y(b)) === 1) cur2.push(b); else { out.push(cur2); cur2 = [b]; }
    }
    out.push(cur2); return out;
  }
  function strokeRun(cells) {
    const pts = cells.map(cc);
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    if (pts.length === 1) g.lineTo(pts[0][0] + .01, pts[0][1]);
    else {
      g.lineTo((pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2);
      for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
      g.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
    }
    g.stroke();
  }
  function draw(now) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = lv.n;
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    // finished or drawn pipes tint their squares, as in Flow
    paths.forEach((p, i) => { if (stroking && i === cur) return; g.fillStyle = alpha(PAL[i], .22); p.forEach(c => g.fillRect(X(c) * S, Y(c) * S, S, S)); });
    g.strokeStyle = '#6b6b45'; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i <= n; i++) { const q = Math.min(W - .5, i * S + .5); g.moveTo(q, 0); g.lineTo(q, H); g.moveTo(0, q); g.lineTo(W, q); }
    g.stroke();
    g.lineCap = 'round'; g.lineJoin = 'round';
    const pulse = solved ? .5 + .5 * Math.sin((now - winT) / 140) : 0;
    paths.forEach((p, i) => { if (p.length < 2) return; g.strokeStyle = PAL[i]; g.lineWidth = S * (.36 + pulse * .08); runs(p).forEach(strokeRun); });
    lv.ends.forEach((e, i) => e.forEach(c => { const [px, py] = cc(c); g.fillStyle = PAL[i]; g.beginPath(); g.arc(px, py, S * .36, 0, 7); g.fill(); }));
    if (stroking && cur >= 0 && paths[cur].length) { const h = cc(paths[cur][paths[cur].length - 1]); g.fillStyle = alpha(PAL[cur], .4); g.beginPath(); g.arc(h[0], h[1], S * .55, 0, 7); g.fill(); }
  }
  // draws only when something changed (and briefly after a win)
  function kick() { if (!raf && !dead) raf = requestAnimationFrame(loop); }
  function loop(now) {
    raf = 0;
    if (!lv || !root.classList.contains('playing')) return;
    const anim = solved && now - winT < 1200;
    if (dirty || anim) { draw(now); dirty = false; }
    if (anim) kick();
  }

  /* ---- input ---- */
  function cellAt(e) {
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    return { x, y, cx: Math.floor(x / S), cy: Math.floor(y / S) };
  }
  canvas.addEventListener('pointerdown', e => {
    if (!lv || solved || stroking) return; e.preventDefault();
    const p = cellAt(e); if (p.cx < 0 || p.cy < 0 || p.cx >= lv.n || p.cy >= lv.n) return;
    if (begin(p.cy * lv.n + p.cx)) { try { canvas.setPointerCapture(e.pointerId); } catch (er) {} pid = e.pointerId; lastPhys = p; sfx('tap'); kick(); }
  });
  canvas.addEventListener('pointermove', e => {
    if (!stroking || e.pointerId !== pid) return; e.preventDefault();
    const q = cellAt(e), a = lastPhys, dist = Math.hypot(q.x - a.x, q.y - a.y), steps = Math.max(1, Math.ceil(dist / (S * .22)));
    let lastC = a.cx + ',' + a.cy;
    for (let t = 1; t <= steps; t++) {
      const x = a.x + (q.x - a.x) * t / steps, y = a.y + (q.y - a.y) * t / steps, cx = Math.floor(x / S), cy = Math.floor(y / S), key = cx + ',' + cy;
      if (key === lastC) continue; lastC = key;
      walkTo(cx, cy);
    }
    lastPhys = q; if (dirty) { refreshUI(); kick(); }
  });
  const up = e => { if (e.pointerId !== pid) return; endStroke(); kick(); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('lostpointercapture', up);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  backB.addEventListener('click', toMap);
  bUndo.addEventListener('click', undo); bHint.addEventListener('click', hint); bRe.addEventListener('click', restart); bHelp.addEventListener('click', () => how.show());
  bFill.addEventListener('click', () => { needFill = !needFill; ctx.save.set('opt.fill', needFill); sfx('tap'); refreshUI(); testWin(); kick(); });
  [bUndo, bHint, bRe].forEach(b => b.addEventListener('click', kick));
  ctx.onResize(() => { if (!dead) layout(); });
  return { destroy() { dead = true; cancelAnimationFrame(raf); try { how.close(); ls.destroy(); } catch (e) {} root.remove(); } };
}

function cover() {
  const S = 80, o = 56, at = a => (o + (a[0] + .5) * S) + ',' + (o + (a[1] + .5) * S);
  let t = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#000"/>';
  for (let i = 0; i <= 5; i++) t += '<path d="M' + (o + i * S) + ' ' + o + 'v400M' + o + ' ' + (o + i * S) + 'h400" stroke="#6b6b45" stroke-width="3"/>';
  [['#ff0000', [[0, 0], [0, 4]]], ['#008d00', [[1, 0], [4, 0], [4, 1], [2, 1]]], ['#2147ff', [[1, 1], [1, 3], [3, 3]]], ['#eeee00', [[2, 2], [4, 2], [4, 4]]], ['#ff8000', [[1, 4], [3, 4]]]].forEach(q => {
    t += '<polyline points="' + q[1].map(at).join(' ') + '" fill="none" stroke="' + q[0] + '" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/>';
    [q[1][0], q[1][q[1].length - 1]].forEach(a => { const p = at(a).split(','); t += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="29" fill="' + q[0] + '"/>'; });
  });
  return t + '</svg>';
}

const G = {
  id: 'link-flow', title: 'Link Flow', tagline: 'Join the pairs. Fill every square.',
  how: 'Drag from a dot to the matching dot to draw a pipe. Connect every color without crossing and cover the whole board. 150 levels from 5x5 to 9x9.',
  colors: ['#2147ff', '#000000'], kind: 'solo', cat: 'puzzle', players: { min: 1, max: 1 }, modes: [],
  cover, mount, core: { gen, genAttempt, check, solve, params, COUNT, PAL }
};
Arcade.register(G);
})();
