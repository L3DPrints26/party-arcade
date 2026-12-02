(function () {
'use strict';
// Fleet Duel: hide a fleet on a 10x10 sea, then trade shots until one fleet is sunk.
const SZ = 10, NC = 100;
const SETS = {
  classic: [['Flagship', 5], ['Cruiser', 4], ['Frigate', 3], ['Submarine', 3], ['Scout', 2]],
  mini: [['Corvette', 3], ['Cutter', 3], ['Launch', 2], ['Skiff', 2], ['Dinghy', 2]]
};
const rint = n => Math.floor(Math.random() * n);
const coord = c => String.fromCharCode(65 + (c % SZ)) + (((c / SZ) | 0) + 1);
function cellsOf(l, x, y, r) { const o = []; for (let k = 0; k < l; k++) o.push(r ? (y + k) * SZ + x : y * SZ + x + k); return o; }
function fits(l, x, y, r) { return Number.isInteger(x) && Number.isInteger(y) && (r === 0 || r === 1) && x >= 0 && y >= 0 && (r ? y + l <= SZ && x < SZ : x + l <= SZ && y < SZ); }
function validFleet(setName, f) {
  const set = SETS[setName]; if (!set || !Array.isArray(f) || f.length !== set.length) return false;
  const occ = new Set();
  for (let i = 0; i < set.length; i++) {
    const a = f[i]; if (!Array.isArray(a) || a.length !== 3 || !fits(set[i][1], a[0], a[1], a[2])) return false;
    for (const c of cellsOf(set[i][1], a[0], a[1], a[2])) { if (occ.has(c)) return false; occ.add(c); }
  }
  return true;
}
function touching(setName, f) {
  const set = SETS[setName], owner = new Array(NC).fill(-1);
  f.forEach((a, i) => cellsOf(set[i][1], a[0], a[1], a[2]).forEach(c => { owner[c] = i; }));
  for (let c = 0; c < NC; c++) if (owner[c] >= 0) {
    const x = c % SZ, y = (c / SZ) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= SZ || ny >= SZ) continue;
      const o = owner[ny * SZ + nx]; if (o >= 0 && o !== owner[c]) return true;
    }
  }
  return false;
}
function randomFleet(setName, level) {
  const set = SETS[setName] || SETS.classic;
  const one = () => {
    const occ = new Set(), f = [];
    for (let i = 0; i < set.length; i++) {
      const l = set[i][1];
      for (let t = 0; t < 400; t++) {
        const r = rint(2), x = rint(r ? SZ : SZ - l + 1), y = rint(r ? SZ - l + 1 : SZ), cs = cellsOf(l, x, y, r);
        if (cs.some(c => occ.has(c))) continue;
        cs.forEach(c => occ.add(c)); f.push([x, y, r]); break;
      }
    }
    return f.length === set.length ? f : null;
  };
  level = level || 1;
  let best = null, bestS = -1;
  const tries = level >= 5 ? 60 : level >= 3 ? 40 : 1;
  for (let t = 0; t < tries; t++) {
    const f = one(); if (!f) continue;
    if (level >= 3 && touching(setName, f)) continue;
    let sc = Math.random();
    if (level >= 5) { // spread ships apart and avoid the center cluster
      for (let i = 0; i < f.length; i++) for (let j = i + 1; j < f.length; j++) sc += (Math.abs(f[i][0] - f[j][0]) + Math.abs(f[i][1] - f[j][1])) * .08;
    }
    if (sc > bestS) { bestS = sc; best = f; }
    if (level < 5 && best) break;
  }
  while (!best) best = one();
  return best;
}

// ---------- rules ----------
function shipsLeft(s, q) { return s.sunk[q].filter(x => !x).length; }
function cellsSunk(s, q) { const set = SETS[s.set], r = new Set(); s.fl[q] && s.fl[q].forEach((a, i) => { if (a && s.sunk[q][i]) cellsOf(set[i][1], a[0], a[1], a[2]).forEach(c => r.add(c)); }); return r; }
function setTurn(s, t) { s.turn = t; s.shots = s.salvo ? shipsLeft(s, t) : 1; }
function pickPlacer(s) {
  for (let i = 0; i < 2; i++) if (!s.rd[i] && s.bot[i]) return i;
  for (let i = 0; i < 2; i++) if (!s.rd[i]) return i;
  return 0;
}

// ---------- bots ----------
function neighbors(c) {
  const x = c % SZ, y = (c / SZ) | 0, o = [];
  if (x > 0) o.push(c - 1); if (x < SZ - 1) o.push(c + 1); if (y > 0) o.push(c - SZ); if (y < SZ - 1) o.push(c + SZ);
  return o;
}
function chooseShot(s, p, diff) {
  const o = 1 - p, sh = s.sh[o], set = SETS[s.set];
  const free = []; for (let c = 0; c < NC; c++) if (!sh[c]) free.push(c);
  if (!free.length) return -1;
  const rndFree = () => free[rint(free.length)];
  if (diff <= 1) return rndFree();
  const resolved = cellsSunk(s, o);
  const hits = []; for (let c = 0; c < NC; c++) if (sh[c] === 2 && !resolved.has(c)) hits.push(c);
  const remain = set.filter((_, i) => !s.sunk[o][i]).map(x => x[1]);
  if (diff <= 3) {
    if (diff === 2 && Math.random() < .2) return rndFree();
    if (hits.length) {
      let cand = [];
      if (hits.length >= 2) { // extend along a line when two hits align
        const hs = new Set(hits);
        for (const h of hits) for (const d of [1, SZ]) {
          if (hs.has(h + d) && (d === 1 ? (h % SZ) < SZ - 1 : true)) {
            let a = h; while (hs.has(a - d) && (d === 1 ? a % SZ > 0 : true)) a -= d;
            let b = h + d; while (hs.has(b + d) && (d === 1 ? b % SZ < SZ - 1 : true)) b += d;
            const e1 = a - d, e2 = b + d;
            if (e1 >= 0 && (d !== 1 || a % SZ > 0) && !sh[e1]) cand.push(e1);
            if (e2 < NC && (d !== 1 || b % SZ < SZ - 1) && !sh[e2]) cand.push(e2);
          }
        }
      }
      if (!cand.length) for (const h of hits) for (const n of neighbors(h)) if (!sh[n]) cand.push(n);
      if (cand.length) return cand[rint(cand.length)];
    }
    if (diff === 3) { const par = free.filter(c => ((c % SZ) + ((c / SZ) | 0)) % 2 === 0); if (par.length) return par[rint(par.length)]; }
    return rndFree();
  }
  // probability density
  const lens = diff >= 5 ? remain : set.map(x => x[1]);
  const hset = new Set(hits), w = new Float64Array(NC);
  for (const l of lens) for (let r = 0; r < 2; r++) for (let y = 0; y < (r ? SZ - l + 1 : SZ); y++) for (let x = 0; x < (r ? SZ : SZ - l + 1); x++) {
    const cs = cellsOf(l, x, y, r); let ok = true, hc = 0;
    for (const c of cs) { if (sh[c] === 1 || resolved.has(c)) { ok = false; break; } if (hset.has(c)) hc++; }
    if (!ok) continue;
    if (hits.length && !hc) continue;
    const wt = hc ? Math.pow(12, hc - 1) * 4 : 1;
    for (const c of cs) if (!sh[c]) w[c] += wt;
  }
  let bestV = -1, pool = [];
  for (const c of free) { if (w[c] > bestV + 1e-9) { bestV = w[c]; pool = [c]; } else if (Math.abs(w[c] - bestV) <= 1e-9) pool.push(c); }
  if (bestV <= 0) return rndFree();
  if (diff === 4 && Math.random() < .07) return rndFree();
  return pool[rint(pool.length)];
}

// ---------- ui ----------
const CSS = `
.g-fleet-battle{display:flex;flex-direction:column;align-items:center;gap:8px;width:100%;height:100%;padding:8px;box-sizing:border-box;color:#e6f0fa;user-select:none;-webkit-user-select:none;touch-action:manipulation;overflow:hidden}
.g-fleet-battle .bar{display:flex;gap:8px;width:100%;max-width:560px}
.g-fleet-battle .chip{flex:1;min-width:0;padding:7px 11px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.09);opacity:.7;transition:all .2s ease}
.g-fleet-battle .chip.on{opacity:1;background:rgba(255,255,255,.12);border-color:#5ec8ff;box-shadow:0 0 16px -4px #5ec8ff}
.g-fleet-battle .chip .nm{font-weight:600;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.g-fleet-battle .pips{display:flex;gap:3px;margin-top:4px}
.g-fleet-battle .pips i{height:6px;border-radius:3px;background:linear-gradient(#9fd8ff,#4a97d6);box-shadow:0 0 4px rgba(94,200,255,.5)}
.g-fleet-battle .pips i.x{background:#2b3a4e;box-shadow:none}
.g-fleet-battle .msg{font-size:15px;font-weight:600;text-align:center;min-height:20px}
.g-fleet-battle .boards{display:flex;gap:10px;align-items:flex-start;justify-content:center;flex-wrap:wrap}
.g-fleet-battle .bw{display:flex;flex-direction:column;align-items:center;gap:3px}
.g-fleet-battle .lab{font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:#8fb0cc}
.g-fleet-battle svg.sea{display:block;border-radius:14px;box-shadow:0 10px 24px rgba(0,0,0,.5),0 0 0 1px rgba(255,255,255,.12);touch-action:none}
.g-fleet-battle .acts{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;width:100%}
.g-fleet-battle button.b{min-height:44px;min-width:44px;padding:0 16px;border-radius:14px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.09);color:#fff;font-size:15px;font-weight:600;cursor:pointer}
.g-fleet-battle button.b:disabled{opacity:.35;cursor:default}
.g-fleet-battle button.go{background:linear-gradient(#34a8ff,#1366c4);border-color:#5ec8ff}
.g-fleet-battle button.fire{background:linear-gradient(#ff7a59,#d4381b);border-color:#ff9a7e}
.g-fleet-battle .tray{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}
.g-fleet-battle .tr{padding:5px 7px;border-radius:10px;border:2px solid transparent;background:rgba(255,255,255,.06);line-height:0;cursor:grab;touch-action:none}
.g-fleet-battle .tr.sel{border-color:#5ec8ff;background:rgba(94,200,255,.14)}
.g-fleet-battle .tr.done{opacity:.4}
.g-fleet-battle .stats{font-size:12px;color:#8fb0cc;text-align:center}
.g-fleet-battle .waves{animation:fbwave 5s linear infinite alternate}
.g-fleet-battle .waves.b{animation-duration:7s;animation-direction:alternate-reverse}
.g-fleet-battle .fx{transform-box:fill-box;transform-origin:center}
.g-fleet-battle .ring{animation:fbring .9s ease-out both}
.g-fleet-battle .drop{animation:fbdrop .7s ease-out both}
.g-fleet-battle .burst{animation:fbburst .6s ease-out both}
.g-fleet-battle .spark{animation:fbspark .6s ease-out both}
.g-fleet-battle .smoke{animation:fbsmoke 1.6s ease-out both}
.g-fleet-battle .flame{transform-box:fill-box;transform-origin:center;animation:fbflame .5s ease-in-out infinite alternate}
.g-fleet-battle .wreck{filter:brightness(.45) saturate(.3);transform:translateY(3px)}
.g-fleet-battle .sinking{animation:fbsink 1.1s ease-in both}
.g-fleet-battle .shake{animation:fbshake .25s ease}
.g-fleet-battle .aim{animation:fbaim 2.4s linear infinite;transform-box:fill-box;transform-origin:center}
@keyframes fbwave{from{transform:translateX(0)}to{transform:translateX(-80px)}}
@keyframes fbring{from{transform:scale(.2);opacity:.9}to{transform:scale(3.2);opacity:0}}
@keyframes fbdrop{from{transform:translate(0,0) scale(1);opacity:1}60%{opacity:1}to{transform:translate(var(--dx),var(--dy)) scale(.3);opacity:0}}
@keyframes fbburst{from{transform:scale(.2);opacity:1}to{transform:scale(2.6);opacity:0}}
@keyframes fbspark{from{transform:scale(.2);opacity:1}to{transform:scale(1.8);opacity:0}}
@keyframes fbsmoke{from{transform:translate(0,0) scale(.5);opacity:.7}to{transform:translate(var(--dx),-22px) scale(2.2);opacity:0}}
@keyframes fbflame{from{transform:scale(.85)}to{transform:scale(1.12)}}
@keyframes fbsink{0%{filter:brightness(1.8)}40%{transform:translateY(2px) rotate(2deg)}100%{filter:brightness(.45) saturate(.3);transform:translateY(3px)}}
@keyframes fbshake{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
@keyframes fbaim{to{transform:rotate(360deg)}}
`;
if (typeof Arcade !== 'undefined' && Arcade.css) Arcade.css(CSS);
function mk(tag, cls, txt, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; }
const NS = 'http://www.w3.org/2000/svg';
const DEFS = '<svg width="0" height="0" style="position:absolute"><defs>' +
  '<linearGradient id="fbSea" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b86b8"/><stop offset=".55" stop-color="#0c5a8f"/><stop offset="1" stop-color="#06304f"/></linearGradient>' +
  '<radialGradient id="fbLight" cx=".25" cy=".2" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
  '<linearGradient id="fbHull" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9b6c6"/><stop offset=".5" stop-color="#6c7b8e"/><stop offset="1" stop-color="#3f4b5b"/></linearGradient>' +
  '<linearGradient id="fbDeck" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8d2de"/><stop offset="1" stop-color="#8794a6"/></linearGradient>' +
  '<radialGradient id="fbHit" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6c2"/><stop offset=".35" stop-color="#ffb02e"/><stop offset=".75" stop-color="#e5391a"/><stop offset="1" stop-color="#e5391a" stop-opacity="0"/></radialGradient>' +
  '<radialGradient id="fbSmoke" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#555" stop-opacity=".9"/><stop offset="1" stop-color="#222" stop-opacity="0"/></radialGradient>' +
  '<filter id="fbGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs></svg>';
function hull(l, idx, cls) {
  const L = 32 * l - 6;
  let o = '<g class="' + (cls || '') + '"><path d="M4 2H' + (L - 16) + 'Q' + (L - 4) + ' 3 ' + L + ' 11Q' + (L - 4) + ' 19 ' + (L - 16) + ' 20H4Q0 20 0 16V6Q0 2 4 2Z" fill="url(#fbHull)" stroke="rgba(0,0,0,.5)"/>' +
    '<rect x="5" y="6" width="' + (L - 22) + '" height="10" rx="4" fill="url(#fbDeck)" stroke="rgba(0,0,0,.25)" stroke-width=".8"/><rect x="6" y="3.2" width="' + (L - 24) + '" height="1.6" rx=".8" fill="#fff" opacity=".4"/>';
  if (l >= 3) o += '<circle cx="14" cy="11" r="3.6" fill="#6f7c8d" stroke="rgba(0,0,0,.4)" stroke-width=".7"/><circle cx="' + (L - 30) + '" cy="11" r="3.6" fill="#6f7c8d" stroke="rgba(0,0,0,.4)" stroke-width=".7"/>';
  o += '<rect x="' + (L * .4) + '" y="7" width="' + Math.min(18, L * .26) + '" height="8" rx="2.2" fill="#e8eef5" stroke="rgba(0,0,0,.4)" stroke-width=".8"/><rect x="' + (L * .4 + 3) + '" y="9" width="5" height="4" rx="1" fill="#2d3a4d"/>';
  if (l >= 4) o += '<ellipse cx="' + (L * .62) + '" cy="11" rx="3" ry="3.6" fill="#b4403a" stroke="rgba(0,0,0,.4)" stroke-width=".7"/>';
  return o + '</g>';
}
function shipSvg(l, idx, x, y, r, cls) {
  return '<g transform="' + (r ? 'translate(' + (x * 32 + 27) + ' ' + (y * 32 + 3) + ') rotate(90)' : 'translate(' + (x * 32 + 3) + ' ' + (y * 32 + 5) + ')') + '">' + hull(l, idx, cls) + '</g>';
}
function wavePath(y, a) { let d = 'M-80 ' + y; for (let i = 0; i < 12; i++) d += 'q20 ' + (i % 2 ? a : -a) + ' 40 0'; return d; }

function makeBoard(parent) {
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'sea'); svg.setAttribute('viewBox', '-16 -16 336 336');
  let o = '<defs><clipPath id="fbclip' + Math.random().toString(36).slice(2, 6) + '"/></defs><rect x="-16" y="-16" width="336" height="336" fill="#071f35"/><rect width="320" height="320" fill="url(#fbSea)"/>';
  o += '<g class="waves"><path d="' + wavePath(30, 5) + '" stroke="#fff" stroke-opacity=".13" stroke-width="2" fill="none"/><path d="' + wavePath(140, 5) + '" stroke="#fff" stroke-opacity=".1" stroke-width="2" fill="none"/><path d="' + wavePath(250, 5) + '" stroke="#fff" stroke-opacity=".12" stroke-width="2" fill="none"/></g>';
  o += '<g class="waves b"><path d="' + wavePath(85, 4) + '" stroke="#fff" stroke-opacity=".09" stroke-width="2" fill="none"/><path d="' + wavePath(195, 4) + '" stroke="#fff" stroke-opacity=".11" stroke-width="2" fill="none"/><path d="' + wavePath(295, 4) + '" stroke="#fff" stroke-opacity=".09" stroke-width="2" fill="none"/></g>';
  o += '<rect width="320" height="320" fill="url(#fbLight)"/>';
  let g = '';
  for (let i = 0; i <= SZ; i++) g += 'M' + i * 32 + ' 0V320M0 ' + i * 32 + 'H320';
  o += '<path d="' + g + '" stroke="#fff" stroke-opacity=".2" stroke-width="1" fill="none"/>';
  let lb = '';
  for (let i = 0; i < SZ; i++) lb += '<text x="' + (i * 32 + 16) + '" y="-5" text-anchor="middle" font-size="10" fill="#9ec3de" font-family="system-ui,sans-serif">' + String.fromCharCode(65 + i) + '</text><text x="-8" y="' + (i * 32 + 20) + '" text-anchor="middle" font-size="10" fill="#9ec3de" font-family="system-ui,sans-serif">' + (i + 1) + '</text>';
  o += lb + '<g class="ships"></g><g class="marks"></g><g class="ghost"></g><g class="fxl"></g><g class="aiml"></g><rect class="hit" width="320" height="320" fill="transparent"/>';
  svg.innerHTML = o; parent.appendChild(svg);
  const q = c => svg.querySelector('.' + c);
  return { svg, ships: q('ships'), marks: q('marks'), ghost: q('ghost'), fx: q('fxl'), aim: q('aiml'), hit: q('hit') };
}
function cellXY(c) { return [(c % SZ) * 32 + 16, ((c / SZ) | 0) * 32 + 16]; }
function markSvg(v) { return v === 1 ? '<circle r="6" fill="rgba(255,255,255,.28)" stroke="rgba(255,255,255,.8)" stroke-width="1.5"/><circle r="2" fill="#fff" opacity=".8"/>' : '<g class="flame"><circle r="11" fill="url(#fbHit)"/></g><circle r="3.2" fill="#fff6c2"/>'; }

function mount(host, ctx) {
  const me = ctx.me, opp = me === 0 ? 1 : 0;
  const root = mk('div', 'g-fleet-battle', null, host); root.insertAdjacentHTML('afterbegin', DEFS);
  const bar = mk('div', 'bar', null, root);
  const chips = [0, 1].map(i => { const c = mk('div', 'chip', null, bar); mk('div', 'nm', ctx.name(i) + (ctx.me === i ? ' (you)' : ''), c); mk('div', 'pips', null, c); return c; });
  const msg = mk('div', 'msg', '', root), boardsEl = mk('div', 'boards', null, root), acts = mk('div', 'acts', null, root), tray = mk('div', 'tray', null, root), stats = mk('div', 'stats', '', root);
  const wE = mk('div', 'bw', null, boardsEl), wM = mk('div', 'bw', null, boardsEl);
  const labE = mk('div', 'lab', 'Enemy waters', wE), E = makeBoard(wE), labM = mk('div', 'lab', 'Your fleet', wM), M = makeBoard(wM);
  let cur = null, prevSh = null, dead = false, aim = -1, fleet = null, selI = 0, selR = 0, drag = null, ghostInfo = null, setKey = 'classic', lastN = -1, firstSeen = true;
  const timers = [];
  const later = (fn, ms) => { const t = setTimeout(() => { if (!dead) fn(); }, ms); timers.push(t); };
  const sizes = () => {
    const w = ctx.size.w - 16, h = ctx.size.h;
    let e, m;
    if (cur && cur.ph !== 'place') {
      if (w >= 700) { e = m = Math.max(200, Math.min((w - 20) / 2, h - 170)); }
      else { m = Math.max(110, Math.min(170, h - 480)); e = Math.max(190, Math.min(w, h - m - 230)); }
    } else { e = 0; m = Math.max(220, Math.min(w, h - 300, 460)); }
    return [Math.round(e), Math.round(m)];
  };
  function layout() {
    const [e, m] = sizes();
    wE.style.display = e ? '' : 'none'; E.svg.style.width = E.svg.style.height = e + 'px'; M.svg.style.width = M.svg.style.height = m + 'px';
    labE.style.display = labM.style.display = cur && cur.ph === 'place' ? 'none' : '';
  }
  // ---- fx ----
  function addFx(b, html, ms) { const g = document.createElementNS(NS, 'g'); g.innerHTML = html; b.fx.appendChild(g); later(() => g.remove(), ms); }
  function splash(b, c) {
    const [x, y] = cellXY(c); let h = '<g transform="translate(' + x + ' ' + y + ')">';
    for (let k = 0; k < 3; k++) h += '<circle class="fx ring" style="animation-delay:' + k * .16 + 's" r="9" fill="none" stroke="#fff" stroke-width="2"/>';
    for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28 + .3; h += '<circle class="fx drop" style="--dx:' + Math.cos(a) * 20 + 'px;--dy:' + (Math.sin(a) * 20 - 6) + 'px" r="2.3" fill="#e8f6ff"/>'; }
    addFx(b, h + '</g>', 1300);
  }
  function boom(b, c, big) {
    const [x, y] = cellXY(c); let h = '<g transform="translate(' + x + ' ' + y + ')"><circle class="fx burst" r="' + (big ? 18 : 13) + '" fill="url(#fbHit)"/>';
    for (let k = 0; k < 8; k++) h += '<line class="fx spark" x1="' + Math.cos(k * .785) * 6 + '" y1="' + Math.sin(k * .785) * 6 + '" x2="' + Math.cos(k * .785) * 16 + '" y2="' + Math.sin(k * .785) * 16 + '" stroke="#ffd36b" stroke-width="2" stroke-linecap="round"/>';
    for (let k = 0; k < 3; k++) h += '<circle class="fx smoke" style="--dx:' + (k - 1) * 8 + 'px;animation-delay:' + k * .15 + 's" r="7" fill="url(#fbSmoke)"/>';
    addFx(b, h + '</g>', 2000);
  }
  // ---- drawing ----
  function drawShips(b, list) { b.ships.innerHTML = list.map(s => shipSvg(s.l, s.i, s.x, s.y, s.r, s.sunk ? (s.fresh ? 'sinking' : 'wreck') : '') ).join(''); }
  function drawMarks(b, sh) { let h = ''; for (let c = 0; c < NC; c++) if (sh[c]) { const [x, y] = cellXY(c); h += '<g transform="translate(' + x + ' ' + y + ')">' + markSvg(sh[c]) + '</g>'; } b.marks.innerHTML = h; }
  function shipList(s, q, hideUnsunk, freshSet) {
    const set = SETS[s.set], out = [];
    (s.fl[q] || []).forEach((a, i) => { if (!a) return; const sunk = !!s.sunk[q][i]; if (hideUnsunk && !sunk) return; out.push({ i, l: set[i][1], x: a[0], y: a[1], r: a[2], sunk, fresh: sunk && freshSet && freshSet.has(i) }); });
    return out;
  }
  function pips(i, s) { const c = chips[i].querySelector('.pips'); c.textContent = ''; const set = SETS[s.set]; set.forEach((sp, k) => { const e = mk('i', s.sunk[i][k] ? 'x' : '', null, c); e.style.width = sp[1] * 6 + 'px'; }); }
  // ---- placement ----
  function curFleet() { return fleet || (fleet = SETS[setKey].map(() => null)); }
  function occupied(skip) { const o = new Set(); curFleet().forEach((a, i) => { if (a && i !== skip) cellsOf(SETS[setKey][i][1], a[0], a[1], a[2]).forEach(c => o.add(c)); }); return o; }
  function clampPos(i, x, y, r) { const l = SETS[setKey][i][1]; return [Math.max(0, Math.min(r ? SZ - 1 : SZ - l, x)), Math.max(0, Math.min(r ? SZ - l : SZ - 1, y))]; }
  function okPlace(i, x, y, r) { if (!fits(SETS[setKey][i][1], x, y, r)) return false; const occ = occupied(i); return cellsOf(SETS[setKey][i][1], x, y, r).every(c => !occ.has(c)); }
  function drawPlace() {
    const f = curFleet(), set = SETS[setKey];
    const list = []; f.forEach((a, i) => { if (a && !(drag && drag.i === i && drag.lift)) list.push({ i, l: set[i][1], x: a[0], y: a[1], r: a[2] }); });
    drawShips(M, list); M.marks.innerHTML = '';
    let gh = '';
    if (ghostInfo) { const g = ghostInfo, l = set[g.i][1]; gh = '<g opacity=".75">' + shipSvg(l, g.i, g.x, g.y, g.r, '') + '</g>' + cellsOf(l, g.x, g.y, g.r).map(c => '<rect x="' + (c % SZ) * 32 + '" y="' + ((c / SZ | 0) * 32) + '" width="32" height="32" fill="' + (g.ok ? '#34d399' : '#f87171') + '" opacity=".3"/>').join(''); }
    M.ghost.innerHTML = gh;
  }
  function placeUI() {
    acts.textContent = ''; tray.textContent = '';
    const f = curFleet(), set = SETS[setKey], all = f.every(Boolean);
    msg.textContent = all ? 'Fleet ready. Tap Ready when you like it' : 'Place your fleet: drag ships, tap a ship to turn it';
    set.forEach((sp, i) => {
      const t = mk('div', 'tr' + (i === selI ? ' sel' : '') + (f[i] ? ' done' : ''), null, tray);
      t.innerHTML = '<svg width="' + (sp[1] * 14 + 4) + '" height="20" viewBox="0 0 ' + (32 * sp[1]) + ' 28"><g transform="translate(0 3)">' + hull(sp[1], i) + '</g></svg>';
      t.title = sp[0];
      t.addEventListener('pointerdown', e => { e.preventDefault(); selI = i; startDrag(e, i, 0, false); placeUI(); });
    });
    const rot = mk('button', 'b', 'Rotate', acts); rot.onclick = () => rotateSel();
    mk('button', 'b', 'Randomize', acts).onclick = () => { ctx.sfx('tap'); fleet = G.randomFleet(setKey, 1).map(a => a.slice()); selI = 0; drawPlace(); placeUI(); };
    mk('button', 'b', 'Clear', acts).onclick = () => { fleet = set.map(() => null); selI = 0; drawPlace(); placeUI(); };
    const go = mk('button', 'b go', 'Ready', acts); go.disabled = !all;
    go.onclick = () => { if (all) { ctx.sfx('good'); ctx.send({ k: 'ready', f: curFleet() }); } };
  }
  function rotateSel() {
    const f = curFleet(), a = f[selI];
    if (!a) { selR ^= 1; ctx.sfx('tap'); return; }
    let nx = a[0], ny = a[1], nr = a[2] ^ 1; [nx, ny] = clampPos(selI, nx, ny, nr);
    if (okPlace(selI, nx, ny, nr)) { f[selI] = [nx, ny, nr]; ctx.sfx('tap'); } else { ctx.sfx('bad'); M.svg.classList.remove('shake'); void M.svg.getBoundingClientRect(); M.svg.classList.add('shake'); }
    drawPlace(); placeUI();
  }
  function cellAt(b, e) { const r = b.svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 336 - 16, y = (e.clientY - r.top) / r.height * 336 - 16; return [Math.floor(x / 32), Math.floor(y / 32)]; }
  function startDrag(e, i, k, lift) {
    const a = curFleet()[i];
    drag = { i, r: a ? a[2] : selR, k, lift, moved: false, from: a ? a.slice() : null, sx: e.clientX, sy: e.clientY };
    window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
  }
  function onMove(e) {
    if (!drag) return;
    if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 6) drag.moved = true;
    if (!drag.moved) return;
    drag.lift = true;
    const [cx, cy] = cellAt(M, e), i = drag.i;
    const [x, y] = clampPos(i, drag.r ? cx : cx - drag.k, drag.r ? cy - drag.k : cy, drag.r);
    ghostInfo = { i, x, y, r: drag.r, ok: okPlace(i, x, y, drag.r) }; drawPlace();
  }
  function onUp(e) {
    window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
    if (!drag) return;
    const d = drag; drag = null; const f = curFleet();
    if (d.moved && ghostInfo) { if (ghostInfo.ok) { f[d.i] = [ghostInfo.x, ghostInfo.y, ghostInfo.r]; ctx.sfx('place'); selI = d.i; const nx = f.findIndex(a => !a); if (nx >= 0) selI = nx; } else ctx.sfx('bad'); }
    else if (!d.moved && d.from) { selI = d.i; rotateSel(); ghostInfo = null; return; }
    else if (!d.moved) selI = d.i;
    ghostInfo = null; drawPlace(); placeUI();
  }
  M.hit.addEventListener('pointerdown', e => {
    if (!cur || cur.ph !== 'place' || cur.rd[me]) return;
    const [cx, cy] = cellAt(M, e), f = curFleet(), set = SETS[setKey];
    for (let i = 0; i < f.length; i++) if (f[i]) {
      const cs = cellsOf(set[i][1], f[i][0], f[i][1], f[i][2]);
      if (cs.includes(cy * SZ + cx)) { e.preventDefault(); selI = i; startDrag(e, i, f[i][2] ? cy - f[i][1] : cx - f[i][0], true); placeUI(); return; }
    }
    // tap empty water: place the selected ship there
    if (f[selI]) { const nx = f.findIndex(a => !a); if (nx >= 0) selI = nx; else return; }
    const [x, y] = clampPos(selI, cx, cy, selR);
    if (okPlace(selI, x, y, selR)) { f[selI] = [x, y, selR]; ctx.sfx('place'); const nx = f.findIndex(a => !a); if (nx >= 0) selI = nx; drawPlace(); placeUI(); }
    else { ctx.sfx('bad'); M.svg.classList.remove('shake'); void M.svg.getBoundingClientRect(); M.svg.classList.add('shake'); }
  });
  // ---- play ----
  E.hit.addEventListener('click', e => {
    if (!cur || cur.ph !== 'play' || !ctx.isMine(cur.turn)) return;
    const [x, y] = cellAt(E, e); if (x < 0 || y < 0 || x >= SZ || y >= SZ) return;
    const c = y * SZ + x;
    if (cur.sh[opp][c]) { ctx.sfx('bad'); E.svg.classList.remove('shake'); void E.svg.getBoundingClientRect(); E.svg.classList.add('shake'); return; }
    if (aim === c) { fire(); return; }
    aim = c; ctx.sfx('tap'); drawAim(); playUI(cur);
  });
  function drawAim() { E.aim.innerHTML = aim >= 0 ? '<g transform="translate(' + cellXY(aim).join(' ') + ')"><g class="aim"><circle r="13" fill="none" stroke="#ffd36b" stroke-width="2" stroke-dasharray="6 5"/></g><path d="M-18 0H-8M8 0H18M0-18V-8M0 8V18" stroke="#ffd36b" stroke-width="2" stroke-linecap="round"/></g>' : ''; }
  function fire() { if (aim < 0) return; const c = aim; aim = -1; drawAim(); ctx.send({ k: 'fire', c }); }
  function playUI(s) {
    acts.textContent = ''; tray.textContent = '';
    const mine = s.ph === 'play' && ctx.isMine(s.turn);
    if (mine) {
      const b = mk('button', 'b fire', aim >= 0 ? 'Fire at ' + coord(aim) : 'Pick a target', acts); b.disabled = aim < 0; b.onclick = fire;
    }
  }
  function status(s) {
    const R = G.result(s), L = s.last;
    let t = '';
    if (L) {
      const who = L.p === me ? 'You' : ctx.name(L.p), sp = L.p === me ? '' : 's';
      t = L.r === 's' ? who + ' sank the ' + SETS[s.set][L.i][0] + ' (' + coord(L.c) + '). ' : L.r === 'h' ? who + ' hit' + sp + ' at ' + coord(L.c) + '. ' : who + ' missed' + (L.p === me ? '' : '') + ' at ' + coord(L.c) + '. ';
    }
    if (R) return R.text;
    if (s.ph === 'place') return '';
    const my = ctx.isMine(s.turn);
    return t + (my ? 'Your turn: ' + s.shots + (s.shots === 1 ? ' shot' : ' shots') + ' left' : ctx.name(s.turn) + ' is aiming');
  }
  function renderPlay(s, prev) {
    const sunkNow = (q, p2) => { const o = new Set(); s.sunk[q].forEach((v, i) => { if (v && !(p2 && p2.sunk && p2.sunk[q][i])) o.add(i); }); return o; };
    const animate = prev && prev.ph === 'play' && s.n === prev.n + 1;
    const freshE = animate ? sunkNow(opp, prev) : null, freshM = animate ? sunkNow(me, prev) : null;
    drawShips(M, shipList(s, me, false, freshM)); drawMarks(M, s.sh[me]);
    drawShips(E, shipList(s, opp, s.ph !== 'over', freshE)); drawMarks(E, s.sh[opp]);
    if (animate && s.last) {
      const L = s.last, b = L.p === me ? E : M, c = L.c;
      if (L.r === 'm') { splash(b, c); ctx.sfx(L.p === me ? 'pop' : 'tick'); }
      else {
        boom(b, c, L.r === 's'); ctx.sfx(L.p === me ? 'good' : 'bad');
        if (L.r === 's') { const set = SETS[s.set]; const a = s.fl[L.p === me ? opp : me][L.i]; if (a) cellsOf(set[L.i][1], a[0], a[1], a[2]).forEach((cc, k) => later(() => boom(b, cc, true), 120 + k * 140)); later(() => ctx.sfx(L.p === me ? 'win' : 'lose'), 300); }
      }
    }
  }
  function onState(s, prev) {
    if (dead) return;
    cur = s; setKey = s.set;
    pips(0, s); pips(1, s);
    chips.forEach((c, i) => c.classList.toggle('on', s.ph === 'play' && s.turn === i));
    layout();
    if (s.ph === 'place') {
      boardsEl.style.justifyContent = 'center';
      if (!s.rd[me]) { if (!fleet) fleet = SETS[setKey].map(() => null); drawPlace(); placeUI(); }
      else { acts.textContent = ''; tray.textContent = ''; msg.textContent = 'Fleet locked in. Waiting for ' + ctx.name(opp); M.ghost.innerHTML = ''; drawShips(M, shipList(s, me, false)); }
      stats.textContent = '';
    } else {
      M.ghost.innerHTML = '';
      if (!prev || prev.ph === 'place') aim = -1;
      renderPlay(s, prev); playUI(s); if (aim >= 0 && s.sh[opp][aim]) aim = -1; drawAim();
      msg.textContent = status(s);
      const st = s.st; stats.textContent = 'Your shots ' + st[me][0] + ', hits ' + st[me][1] + '   |   Their shots ' + st[opp][0] + ', hits ' + st[opp][1];
    }
    if (s.ph === 'place' && !s.rd[me]) msg.textContent = fleet && fleet.every(Boolean) ? 'Fleet ready. Tap Ready when you like it' : 'Place your fleet: drag ships, tap a ship to turn it';
  }
  layout();
  ctx.onResize(() => { if (!dead) layout(); });
  ctx.onState(onState);
  return { destroy() { dead = true; timers.forEach(clearTimeout); window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); root.remove(); } };
}

function cover() {
  const ship = (x, y, rot, l, s) => '<g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ') scale(' + s + ')"><ellipse cx="' + l / 2 + '" cy="30" rx="' + (l / 2 + 16) + '" ry="9" fill="#000" opacity=".3" filter="url(#bl)"/>' +
    '<path d="M' + (l - 40) + ' 10Q' + (l + 20) + ' 14 ' + (l + 20) + ' 26Q' + (l + 20) + ' 38 ' + (l - 40) + ' 42" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="2"/>' +
    '<path d="M6 8H' + (l - 24) + 'Q' + (l + 2) + ' 12 ' + l + ' 26Q' + (l + 2) + ' 40 ' + (l - 24) + ' 44H6Q0 44 0 38V14Q0 8 6 8Z" fill="url(#h)" stroke="rgba(0,0,0,.5)" stroke-width="2"/>' +
    '<rect x="10" y="16" width="' + (l - 44) + '" height="20" rx="8" fill="url(#d)" stroke="rgba(0,0,0,.3)"/><rect x="' + (l * .42) + '" y="17" width="' + l * .24 + '" height="18" rx="5" fill="#eef3f8" stroke="rgba(0,0,0,.4)" stroke-width="1.5"/><rect x="' + (l * .46) + '" y="22" width="12" height="8" rx="2" fill="#2d3a4d"/>' +
    '<circle cx="' + (l * .2) + '" cy="26" r="8" fill="#6f7c8d" stroke="rgba(0,0,0,.45)" stroke-width="1.5"/><circle cx="' + (l * .8 - 14) + '" cy="26" r="8" fill="#6f7c8d" stroke="rgba(0,0,0,.45)" stroke-width="1.5"/><rect x="12" y="10" width="' + (l - 48) + '" height="3" rx="1.5" fill="#fff" opacity=".4"/></g>';
  let o = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>' +
    '<linearGradient id="s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2aa3d6"/><stop offset=".5" stop-color="#0c5c92"/><stop offset="1" stop-color="#031c36"/></linearGradient>' +
    '<radialGradient id="l" cx=".3" cy=".2" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9c5d3"/><stop offset=".5" stop-color="#72829a"/><stop offset="1" stop-color="#3a4656"/></linearGradient>' +
    '<linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d6dee8"/><stop offset="1" stop-color="#8996a8"/></linearGradient>' +
    '<radialGradient id="f" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6c2"/><stop offset=".4" stop-color="#ffb02e"/><stop offset=".8" stop-color="#e5391a"/><stop offset="1" stop-color="#e5391a" stop-opacity="0"/></radialGradient>' +
    '<filter id="bl"><feGaussianBlur stdDeviation="5"/></filter></defs><rect width="512" height="512" fill="url(#s)"/>';
  let w = ''; for (let i = 0; i < 8; i++) w += '<path d="M-20 ' + (40 + i * 66) + ' q32 -14 64 0 t64 0 t64 0 t64 0 t64 0 t64 0 t64 0 t64 0 t64 0" stroke="#fff" stroke-opacity="' + (.07 + (i % 3) * .03) + '" stroke-width="3" fill="none"/>';
  o += w + '<rect width="512" height="512" fill="url(#l)"/>';
  let g = ''; for (let i = 1; i < 8; i++) g += 'M' + i * 64 + ' 0V512M0 ' + i * 64 + 'H512';
  o += '<path d="' + g + '" stroke="#fff" stroke-opacity=".12" stroke-width="2" fill="none"/>';
  o += ship(60, 120, -8, 200, 1) + ship(250, 250, 12, 170, .9) + ship(70, 360, 4, 130, .85);
  o += '<g transform="translate(400 150)"><circle r="62" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3"/><circle r="40" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="3"/><circle r="22" fill="#fff" opacity=".85"/><circle r="30" fill="url(#f)" opacity=".9"/></g>' +
    '<g transform="translate(330 380)"><circle r="46" fill="url(#f)"/><circle r="22" fill="#fff6c2"/><g stroke="#ffd36b" stroke-width="5" stroke-linecap="round"><path d="M0 -60V-44M0 60V44M-60 0H-44M60 0H44M42 -42L32 -32M-42 42L-32 32M42 42L32 32M-42 -42L-32 -32"/></g></g>' +
    '<g transform="translate(330 380)" fill="none" stroke="#ffd36b" stroke-width="4" opacity=".9"><circle r="76"/><path d="M-96 0H-60M60 0H96M0 -96V-60M0 60V96"/></g></svg>';
  return o;
}

const G = {
  id: 'fleet-battle', title: 'Fleet Duel', tagline: 'Hide your fleet. Sink theirs.',
  how: 'Place five ships on your sea, then take turns firing at hidden squares on the enemy grid. A red flare is a hit, a white splash is a miss. Sink every enemy ship before yours go down. Salvo mode gives you one shot per ship you have left.',
  colors: ['#1e88c9', '#06223d'], kind: 'turn', cat: 'classic', players: { min: 2, max: 2 }, modes: ['ai', 'party'],
  options: [
    { id: 'salvo', label: 'Salvo', hint: 'Fire as many shots per turn as you have ships left.', type: 'toggle', default: false },
    { id: 'set', label: 'Ship set', hint: 'Classic uses 5, 4, 3, 3, 2. Mini uses smaller ships.', type: 'select', choices: [{ v: 'classic', label: 'Classic' }, { v: 'mini', label: 'Mini' }], default: 'classic' }],
  cover, mount, randomFleet, validFleet, SETS,
  init(players, opts) {
    const set = opts && opts.set === 'mini' ? 'mini' : 'classic', n = SETS[set].length;
    const s = { ph: 'place', turn: 0, shots: 1, set, salvo: !!(opts && opts.salvo), fl: [null, null], rd: [false, false], bot: players.slice(0, 2).map(p => !!(p && p.bot)),
      sh: [Array(NC).fill(0), Array(NC).fill(0)], sunk: [Array(n).fill(false), Array(n).fill(false)], last: null, st: [[0, 0], [0, 0]], n: 0, over: false, win: -1,
      nm: players.slice(0, 2).map(p => String((p && p.name) || 'Player')) };
    s.turn = pickPlacer(s);
    return s;
  },
  action(s, p, a) {
    if (!a || s.over || !(p === 0 || p === 1)) return null;
    if (s.ph === 'place') {
      if (a.k !== 'ready' || s.rd[p] || !validFleet(s.set, a.f)) return null;
      s.fl[p] = a.f.map(x => [x[0], x[1], x[2]]); s.rd[p] = true; s.n++;
      if (s.rd[0] && s.rd[1]) { s.ph = 'play'; s.n = 0; setTurn(s, 0); } else s.turn = pickPlacer(s);
      return s;
    }
    if (s.ph !== 'play' || a.k !== 'fire' || p !== s.turn) return null;
    const c = a.c, o = 1 - p;
    if (!Number.isInteger(c) || c < 0 || c >= NC || s.sh[o][c]) return null;
    const set = SETS[s.set]; let hit = -1;
    for (let i = 0; i < set.length && hit < 0; i++) { const f = s.fl[o][i]; if (cellsOf(set[i][1], f[0], f[1], f[2]).includes(c)) hit = i; }
    s.st[p][0]++; s.n++;
    if (hit < 0) { s.sh[o][c] = 1; s.last = { p, c, r: 'm' }; }
    else {
      s.sh[o][c] = 2; s.st[p][1]++; s.last = { p, c, r: 'h', i: hit };
      const f = s.fl[o][hit];
      if (cellsOf(set[hit][1], f[0], f[1], f[2]).every(x => s.sh[o][x] === 2)) { s.sunk[o][hit] = true; s.last.r = 's'; }
      if (s.sunk[o].every(Boolean)) { s.over = true; s.ph = 'over'; s.win = p; return s; }
    }
    s.shots--;
    if (s.shots <= 0) setTurn(s, o);
    return s;
  },
  ai(s, p, diff) {
    diff = Math.max(1, Math.min(5, Math.round(diff) || 3));
    if (s.ph === 'place') return s.rd[p] ? null : { k: 'ready', f: randomFleet(s.set, diff) };
    if (s.ph !== 'play' || s.turn !== p) return null;
    const c = chooseShot(s, p, diff);
    return c >= 0 ? { k: 'fire', c } : null;
  },
  redact(s, p) {
    const c = JSON.parse(JSON.stringify(s));
    if (s.ph === 'over') return c;
    for (let q = 0; q < 2; q++) if (q !== p) c.fl[q] = s.fl[q] ? s.fl[q].map((f, i) => (s.ph === 'play' && s.sunk[q][i]) ? f : null) : null;
    return c;
  },
  result(s) {
    if (!s.over) return null;
    const w = s.win;
    return { winner: w, draw: false, text: s.nm[w] + ' sank the whole fleet in ' + s.st[w][0] + ' shots', scores: [s.sunk[1].filter(Boolean).length, s.sunk[0].filter(Boolean).length] };
  }
};
Arcade.register(G);
})();
