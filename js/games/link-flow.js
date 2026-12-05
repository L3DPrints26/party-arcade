(function () {
'use strict';
const COUNT = 150, PACK = 30;
const PACKS = ['Basics', 'Stonework', 'Overpass', 'Tunnels', 'Grand Mix'];
const PAL = ['#ff4d6d', '#22d3ee', '#fbbf24', '#34d399', '#a78bfa', '#fb923c', '#60a5fa', '#f472b6', '#a3e635', '#2dd4bf', '#e879f9', '#facc15', '#f87171', '#38bdf8', '#c084fc', '#4ade80'];
// Offline-verified attempt index per level (the first generated layout that has exactly one solution). Empty = attempt 0.
const ATT = '16,3,11,2,1,8,7,0,3,3,19,0,18,6,7,10,4,23,0,9,10,0,4,0,0,17,8,7,0,3,4,6,0,13,0,0,0,0,0,0,2,0,0,0,0,0,3,0,15,0,11,15,12,15,0,0,0,0,10,0,0,3,0,0,10,0,1,0,5,0,0,0,0,23,0,0,0,0,0,0,0,0,0,0,0,0,0,10,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,1,0,0';

/* ---------------- generation and rules (pure) ---------------- */
function rng(seed) {
  let a = seed >>> 0;
  return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function params(L) {
  const n = Math.round(5 + 7 * (L - 1) / 149);
  return {
    n,
    walls: L < 31 ? 0 : Math.min(Math.floor(n * n * 0.07), 1 + Math.floor((L - 31) / 10)),
    bridges: L < 61 ? 0 : Math.min(4, 1 + Math.floor((L - 61) / 22)),
    warps: L < 91 ? 0 : Math.min(3, 1 + Math.floor((L - 91) / 21)),
    avg: 5 + (n - 5) * 0.5
  };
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
.g-link-flow{position:absolute;inset:0;display:flex;flex-direction:column;color:#e8ecf8;user-select:none;-webkit-user-select:none;touch-action:manipulation;overflow:hidden}
.g-link-flow .mapw{position:absolute;inset:0;display:flex;flex-direction:column}
.g-link-flow .packs{flex:none;display:flex;gap:6px;overflow-x:auto;padding:8px 12px;border-bottom:1px solid rgba(160,180,255,.14);scrollbar-width:none}
.g-link-flow .pk{flex:none;display:flex;flex-direction:column;align-items:flex-start;min-height:44px;padding:5px 12px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);font-size:13px;font-weight:700;text-align:left}
.g-link-flow .pk small{font-weight:500;font-size:11px;color:#9aa6cf;font-variant-numeric:tabular-nums}
.g-link-flow .maph{position:relative;flex:1;min-height:0}
.g-link-flow .playw{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;gap:8px;padding:10px 12px 12px;background:radial-gradient(600px 380px at 50% 0,rgba(34,195,230,.14),transparent 70%)}
.g-link-flow.playing .playw{display:flex}.g-link-flow.playing .mapw{display:none}
.g-link-flow .top{display:flex;align-items:center;gap:10px;width:100%;max-width:480px}
.g-link-flow .top .ttl{flex:1;min-width:0;line-height:1.15}
.g-link-flow .top b{display:block;font-size:17px;letter-spacing:-.02em}
.g-link-flow .top span{font-size:12px;color:#9aa6cf}
.g-link-flow .mv{text-align:right;font-variant-numeric:tabular-nums;font-size:12px;color:#9aa6cf}
.g-link-flow .mv b{font-size:20px;color:#fff;display:block}
.g-link-flow .prog{width:100%;max-width:480px;height:6px;border-radius:3px;background:rgba(255,255,255,.08);overflow:hidden}
.g-link-flow .prog i{display:block;height:100%;width:0;background:linear-gradient(90deg,#22c3e6,#a78bfa);transition:width .2s ease}
.g-link-flow .stat{font-size:12.5px;color:#9aa6cf;font-variant-numeric:tabular-nums}
.g-link-flow canvas{flex:none;touch-action:none;border-radius:18px;box-shadow:0 18px 40px rgba(0,0,0,.45)}
.g-link-flow .tools{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
.g-link-flow .win{position:absolute;inset:0;z-index:10;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(4,7,18,.8);animation:lffade .25s ease}
.g-link-flow .wcard{width:100%;max-width:340px;padding:22px 20px 18px;border-radius:24px;text-align:center;background:linear-gradient(180deg,#1a2650,#0f1736);border:1px solid rgba(160,180,255,.26);box-shadow:0 24px 70px rgba(0,0,0,.6)}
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
  const mvBox = mk('div', 'mv', null, top), mvN = mk('b', null, '0', mvBox), mvP = mk('span', null, '', mvBox);
  const prog = mk('div', 'prog', null, playw), progI = mk('i', null, null, prog);
  const canvas = mk('canvas', null, null, playw), g = canvas.getContext('2d');
  const stat = mk('div', 'stat', '', playw);
  const tools = mk('div', 'tools', null, playw);
  const bUndo = mk('button', 'btn sm', 'Undo', tools), bHint = mk('button', 'btn sm', 'Hint', tools), bRe = mk('button', 'btn sm', 'Restart', tools), bHelp = mk('button', 'btn sm ghost', 'Help', tools), bFill = mk('button', 'btn sm ghost', '', tools);
  let pid = null, needFill = ctx.save.get('opt.fill', true) !== false, dead = false, lv = null, paths = [], cur = -1, stroking = false, off = [0, 0], lastPhys = null, moves = 0, hintUsed = false, solved = false, hist = [], snapStr = '', winT = 0, dirty = true, S = 40, OX = 0, OY = 0, raf = 0, dpr = 1, W = 0, H = 0;
  const sfx = n => { try { ctx.sfx(n); } catch (e) {} };

  const ls = Arcade.ui.levelSelect(mapH, { count: COUNT, save: ctx.save, cols: 5, title: 'Link Flow', onPick: startLevel });
  const how = Arcade.ui.howTo(root, { key: 'link-flow', title: 'How to play', steps: [
    'Drag from a glowing dot to the dot of the same color to draw a pipe.',
    'Pipes cannot cross or overlap. Drawing over another pipe cuts it.',
    'Fill every open square. A level is done when all pairs are linked and no square is empty.',
    'Dark blocks are walls. A bridge square lets two pipes cross, one across and one up and down. A ring pair is a tunnel: enter one ring and the pipe comes out of the other.'] });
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
    if (after !== snapStr) { hist.push(snapStr); moves++; sfx('place'); }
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
    t1.textContent = 'Level ' + L; t2.textContent = PACKS[pk] + '  ·  ' + lv.n + ' by ' + lv.n;
    mvP.textContent = 'moves, 3 stars at ' + Math.ceil(lv.k * 1.5);
    closeWin(); layout(); refreshUI(); dirty = true;
  }
  function restart() { if (!lv || solved) return; if (paths.some(p => p.length)) { hist.push(snap()); paths = lv.ends.map(() => []); moves++; refreshUI(); dirty = true; } }
  function undo() { if (!hist.length || solved) return; paths = JSON.parse(hist.pop()); moves = Math.max(0, moves - 1); sfx('tap'); refreshUI(); dirty = true; }
  function hint() {
    if (!lv || solved) return;
    const i = lv.sol.findIndex((s, k) => { const p = paths[k]; return !(p.length === s.length && (p.every((c, j) => c === s[j]) || p.every((c, j) => c === s[s.length - 1 - j]))); });
    if (i < 0) return;
    hist.push(snap()); hintUsed = true;
    const s = lv.sol[i], set = new Set(s.filter(c => lv.kind[c] !== 2));
    paths.forEach((p, k) => {
      if (k === i) return;
      const j = p.findIndex((c, t) => (lv.kind[c] !== 2 && set.has(c)) || (lv.kind[c] === 2 && s.indexOf(c) > 0 && (Math.abs(p[t] - p[t - 1]) === 1) === (Math.abs(s[s.indexOf(c)] - s[s.indexOf(c) - 1]) === 1)));
      if (j >= 0) { paths[k] = p.slice(0, Math.max(1, j)); fixTail(k); }
    });
    paths[i] = s.slice(); sfx('good'); moves++; refreshUI(); dirty = true; testWin();
  }
  function stars() { const k = lv.k; let st = moves <= Math.ceil(k * 1.5) ? 3 : moves <= k * 3 ? 2 : 1; if (hintUsed) st = Math.min(st, 2); return st; }
  let winEl = null;
  function closeWin() { if (winEl) { winEl.remove(); winEl = null; } }
  function showWin() {
    const st = stars(); ls.complete(lv.L, st); updPacks();
    const best = ctx.save.get('bm.' + lv.L, 0); if (!best || moves < best) ctx.save.set('bm.' + lv.L, moves);
    winEl = mk('div', 'win', null, playw); const card = mk('div', 'wcard', null, winEl);
    mk('h3', null, 'Level ' + lv.L + ' linked', card); mk('p', null, moves + ' moves' + (hintUsed ? ', hint used' : '') + (best && best <= moves ? '' : '. New best'), card);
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
    mvN.textContent = String(moves);
    let linked = 0, fill = 0, need = 0;
    const cov = new Uint8Array(lv.n * lv.n);
    lv.ends.forEach((e, i) => { const p = paths[i]; if (p.length > 1 && lv.endOf[p[p.length - 1]] === i && p[p.length - 1] !== p[0]) linked++; p.forEach(c => { if (lv.kind[c] !== 2) cov[c] = 1; }); });
    for (let c = 0; c < cov.length; c++) { if (lv.kind[c] === 0 || lv.kind[c] === 3) { need++; if (cov[c]) fill++; } }
    const pct = need ? Math.round(100 * fill / need) : 100;
    stat.textContent = linked === lv.k && pct < 100 && needFill ? 'All linked. Now fill every empty square.' : linked + ' of ' + lv.k + ' pipes linked  ·  ' + pct + '% filled';
    bFill.textContent = needFill ? 'Fill board: on' : 'Fill board: off';
    progI.style.width = pct + '%';
    bUndo.disabled = !hist.length; bUndo.style.opacity = hist.length ? 1 : .45;
  }

  /* ---- layout and draw ---- */
  function layout() {
    if (!lv) return;
    const w = ctx.size.w || host.clientWidth, h = ctx.size.h || host.clientHeight;
    const avail = Math.max(120, Math.min(w - 24, h - 196, 560));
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
  function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function draw(now) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = lv.n, kind = lv.kind;
    let bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#16224d'); bg.addColorStop(1, '#0a1230');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const fillCol = new Array(n * n).fill(null);
    paths.forEach((p, i) => p.forEach(c => { if (kind[c] !== 2) fillCol[c] = PAL[i]; }));
    const m = Math.max(1.5, S * .05);
    for (let c = 0; c < n * n; c++) {
      const x = X(c) * S, y = Y(c) * S;
      if (kind[c] === 1) {
        rr(x + m, y + m, S - 2 * m, S - 2 * m, S * .16); const wg = g.createLinearGradient(x, y, x + S, y + S); wg.addColorStop(0, '#5b6794'); wg.addColorStop(1, '#2b3358'); g.fillStyle = wg; g.fill();
        rr(x + m + S * .1, y + m + S * .1, S - 2 * m - S * .2, S - 2 * m - S * .2, S * .1); g.fillStyle = 'rgba(0,0,0,.22)'; g.fill();
        continue;
      }
      rr(x + m, y + m, S - 2 * m, S - 2 * m, S * .16); g.fillStyle = 'rgba(8,13,36,.85)'; g.fill();
      g.strokeStyle = 'rgba(160,180,255,.1)'; g.lineWidth = 1; g.stroke();
      if (fillCol[c]) { rr(x + m, y + m, S - 2 * m, S - 2 * m, S * .16); g.fillStyle = alpha(fillCol[c], .16); g.fill(); }
      if (kind[c] === 2) {
        g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x + S * .06, y + S * .36, S * .88, S * .28); g.fillRect(x + S * .36, y + S * .06, S * .28, S * .88);
        g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1.5; g.strokeRect(x + S * .36, y + S * .06, S * .28, S * .88); g.strokeRect(x + S * .06, y + S * .36, S * .88, S * .28);
      }
    }
    // portals (drawn under pipes)
    const seenP = {};
    for (let c = 0; c < n * n; c++) if (kind[c] === 3) {
      const [px, py] = cc(c); const pair = Math.min(c, lv.partner[c]); seenP[pair] = seenP[pair] == null ? Object.keys(seenP).length : seenP[pair];
      const hue = ['#e2e8f0', '#fcd34d', '#f9a8d4'][seenP[pair] % 3];
      g.save(); g.strokeStyle = hue; g.lineWidth = Math.max(2, S * .07);
      g.beginPath(); g.arc(px, py, S * .36, 0, 7); g.stroke(); g.globalAlpha = .6; g.lineWidth = Math.max(1.5, S * .05); g.beginPath(); g.arc(px, py, S * .22, 0, 7); g.stroke(); g.restore();
    }
    // pipes
    const cap = 'round';
    g.lineCap = cap; g.lineJoin = 'round';
    const pulse = solved ? .5 + .5 * Math.sin((now - winT) / 140) : 0;
    paths.forEach((p, i) => {
      if (p.length < 1) return;
      const col = PAL[i], rs = runs(p);
      g.save(); g.strokeStyle = alpha(col, .22 + pulse * .2); g.lineWidth = S * (.54 + pulse * .1); rs.forEach(strokeRun); g.strokeStyle = col; g.lineWidth = S * .38;
      rs.forEach(strokeRun); g.restore();
      g.strokeStyle = mix(col, .45); g.lineWidth = S * .14; g.globalAlpha = .75; rs.forEach(strokeRun); g.globalAlpha = 1;
    });
    // bridge overpasses: redraw the later pass on top with a casing
    for (let c = 0; c < n * n; c++) if (kind[c] === 2) {
      let top = null;
      paths.forEach((p, i) => { for (let j = 1; j < p.length - 1; j++) if (p[j] === c) top = { i, a: p[j - 1], b: p[j + 1] }; });
      if (!top) continue;
      const pts = [cc(top.a), cc(c), cc(top.b)].map(q => [(q[0] + cc(c)[0]) / 2, (q[1] + cc(c)[1]) / 2]);
      const ends = [[(cc(top.a)[0] + cc(c)[0]) / 2, (cc(top.a)[1] + cc(c)[1]) / 2], [(cc(top.b)[0] + cc(c)[0]) / 2, (cc(top.b)[1] + cc(c)[1]) / 2]];
      g.lineCap = 'butt'; g.strokeStyle = 'rgba(5,8,24,.9)'; g.lineWidth = S * .5; g.beginPath(); g.moveTo(ends[0][0], ends[0][1]); g.lineTo(ends[1][0], ends[1][1]); g.stroke();
      g.strokeStyle = PAL[top.i]; g.lineWidth = S * .38; g.beginPath(); g.moveTo(ends[0][0], ends[0][1]); g.lineTo(ends[1][0], ends[1][1]); g.stroke();
      g.strokeStyle = mix(PAL[top.i], .45); g.lineWidth = S * .14; g.globalAlpha = .75; g.stroke(); g.globalAlpha = 1; g.lineCap = cap;
    }
    // endpoints
    lv.ends.forEach((e, i) => {
      const col = PAL[i], p = paths[i], linked = p.length > 1 && lv.endOf[p[p.length - 1]] === i && p[p.length - 1] !== p[0];
      e.forEach(c => {
        const [px, py] = cc(c), r = S * (linked ? .31 : .34);
        g.save(); g.fillStyle = alpha(col, .22); g.beginPath(); g.arc(px, py, r * 1.28, 0, 7); g.fill();
        const rg = g.createRadialGradient(px - r * .35, py - r * .4, r * .1, px, py, r); rg.addColorStop(0, mix(col, .75)); rg.addColorStop(.55, col); rg.addColorStop(1, mix(col, .45, [0, 0, 0]));
        g.fillStyle = rg; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); g.restore();
        g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1.5; g.beginPath(); g.arc(px, py, r * .62, Math.PI * 1.1, Math.PI * 1.6); g.stroke();
      });
    });
    if (stroking && cur >= 0 && paths[cur].length) { const h = cc(paths[cur][paths[cur].length - 1]); g.fillStyle = alpha(PAL[cur], .35); g.beginPath(); g.arc(h[0], h[1], S * .5, 0, 7); g.fill(); }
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
  const ink = (id, a, b) => '<linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient>';
  let o = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>' +
    '<radialGradient id="lf-bg" cx=".5" cy=".25" r=".95"><stop offset="0" stop-color="#1b3b73"/><stop offset="1" stop-color="#060d26"/></radialGradient>' +
    '<linearGradient id="lf-pl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1c2a5c"/><stop offset="1" stop-color="#0a1233"/></linearGradient>' +
    '<filter id="lf-gl" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter><filter id="lf-bl"><feGaussianBlur stdDeviation="10"/></filter></defs>' +
    '<rect width="512" height="512" fill="url(#lf-bg)"/><ellipse cx="256" cy="458" rx="190" ry="20" fill="#000" opacity=".45" filter="url(#lf-bl)"/>' +
    '<rect x="56" y="64" width="400" height="392" rx="34" fill="url(#lf-pl)" stroke="rgba(160,190,255,.3)" stroke-width="2"/>';
  const S = 72, ox = 76, oy = 82;
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) o += '<rect x="' + (ox + x * S + 4) + '" y="' + (oy + y * S + 4) + '" width="' + (S - 8) + '" height="' + (S - 8) + '" rx="11" fill="rgba(5,9,28,.8)" stroke="rgba(160,180,255,.12)"/>';
  const P = (x, y) => (ox + (x + .5) * S) + ',' + (oy + (y + .5) * S);
  const pipes = [
    ['#22d3ee', [[0, 0], [2, 0], [2, 2], [0, 2]]], ['#f472b6', [[3, 0], [4, 0], [4, 3], [2, 3]]],
    ['#fbbf24', [[0, 4], [4, 4]]], ['#a3e635', [[0, 1], [1, 1]]], ['#a78bfa', [[3, 1], [3, 2]]]];
  pipes.forEach((q, i) => { o += '<polyline points="' + q[1].map(a => P(a[0], a[1])).join(' ') + '" fill="none" stroke="' + q[0] + '" stroke-width="30" stroke-linecap="round" stroke-linejoin="round" opacity=".85" filter="url(#lf-gl)"/>'; });
  pipes.forEach((q, i) => {
    const pts = q[1].map(a => P(a[0], a[1])).join(' ');
    o += '<polyline points="' + pts + '" fill="none" stroke="' + q[0] + '" stroke-width="28" stroke-linecap="round" stroke-linejoin="round"/><polyline points="' + pts + '" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>';
  });
  pipes.forEach((q, i) => {
    [q[1][0], q[1][q[1].length - 1]].forEach(a => {
      const [x, y] = P(a[0], a[1]).split(',').map(Number);
      o += '<circle cx="' + x + '" cy="' + (y + 3) + '" r="23" fill="#000" opacity=".35"/><circle cx="' + x + '" cy="' + y + '" r="22" fill="' + q[0] + '"/><circle cx="' + (x - 7) + '" cy="' + (y - 8) + '" r="9" fill="#fff" opacity=".5"/>';
    });
  });
  return o + '</svg>';
}

const G = {
  id: 'link-flow', title: 'Link Flow', tagline: 'Join the pairs. Fill every square.',
  how: 'Drag from a dot to the matching dot to lay a glowing pipe. Pipes may not cross, and every open square must end up filled. Later packs add walls, bridges and tunnels. 150 levels in five packs.',
  colors: ['#22c3e6', '#06303f'], kind: 'solo', cat: 'puzzle', players: { min: 1, max: 1 }, modes: [],
  cover, mount, core: { gen, genAttempt, check, solve, params, COUNT, PAL }
};
Arcade.register(G);
})();
