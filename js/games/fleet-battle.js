(function () {
'use strict';
// Fleet Duel: hide a fleet on a 10x10 sea, then trade shots until one fleet is sunk.
const SZ = 10, NC = 100;
const SETS = {
  classic: [['Carrier', 5], ['Battleship', 4], ['Cruiser', 3], ['Submarine', 3], ['Destroyer', 2]],
  mini: [['Corvette', 3], ['Cutter', 3], ['Launch', 2], ['Skiff', 2], ['Dinghy', 2]]
};
const rint = n => Math.floor(Math.random() * n);
const coord = c => String.fromCharCode(65 + ((c / SZ) | 0)) + ((c % SZ) + 1);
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
.g-fleet-battle{background:radial-gradient(120% 90% at 50% 40%,#1b6fb0 0,#0c3c6e 55%,#04182f 100%);display:flex;flex-direction:column;align-items:center;gap:8px;width:100%;height:100%;padding:8px;box-sizing:border-box;color:#e6f0fa;user-select:none;-webkit-user-select:none;touch-action:manipulation;overflow:hidden}
.g-fleet-battle .bar{display:flex;gap:8px;width:100%;max-width:560px}
.g-fleet-battle .chip{flex:1;min-width:0;padding:7px 11px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.09);opacity:.7;transition:all .2s ease}
.g-fleet-battle .chip.on{opacity:1;background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.55)}
.g-fleet-battle .chip .nm{font-weight:600;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.g-fleet-battle .pips{display:flex;gap:3px;margin-top:4px}
.g-fleet-battle .pips i{box-shadow:inset 0 1px 0 rgba(255,255,255,.35);height:6px;border-radius:3px;background:#a9b2bd}
.g-fleet-battle .pips i.x{background:#c62f1f}
.g-fleet-battle .msg{font-size:15px;font-weight:600;text-align:center;min-height:20px}
.g-fleet-battle .boards{display:flex;gap:10px;align-items:flex-start;justify-content:center;flex-wrap:wrap}
.g-fleet-battle .bw{display:flex;flex-direction:column;align-items:center;gap:3px}
.g-fleet-battle .lab{font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:#8fb0cc}
.g-fleet-battle svg.sea{display:block;border-radius:10px;box-shadow:0 3px 0 #1d242c,0 12px 22px rgba(0,0,0,.5);touch-action:none}
.g-fleet-battle .acts{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;width:100%}
.g-fleet-battle button.b{min-height:44px;min-width:44px;padding:0 16px;border-radius:14px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.09);color:#fff;font-size:15px;font-weight:600;cursor:pointer}
.g-fleet-battle button.b:disabled{opacity:.35;cursor:default}
.g-fleet-battle button.go{background:#1f6fbf;border-color:#5b9bd8}
.g-fleet-battle button.fire{background:#c62f1f;border-color:#e06a5c}
.g-fleet-battle .tray{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}
.g-fleet-battle .tr{padding:5px 7px;border-radius:10px;border:2px solid transparent;background:rgba(255,255,255,.06);line-height:0;cursor:grab;touch-action:none}
.g-fleet-battle .tr.sel{border-color:#5ec8ff;background:rgba(94,200,255,.14)}
.g-fleet-battle .tr.done{opacity:.4}
.g-fleet-battle .fx{transform-box:fill-box;transform-origin:center}
.g-fleet-battle .ring{animation:fbring .9s ease-out both}
.g-fleet-battle .drop{animation:fbdrop .7s ease-out both}
.g-fleet-battle .burst{animation:fbburst .6s ease-out both}
.g-fleet-battle .spark{animation:fbspark .6s ease-out both}
.g-fleet-battle .smoke{animation:fbsmoke 1.6s ease-out both}
.g-fleet-battle .wreck{filter:brightness(.45) saturate(.3);transform:translateY(3px)}
.g-fleet-battle .sinking{animation:fbsink 1.1s ease-in both}
.g-fleet-battle .shake{animation:fbshake .25s ease}
.g-fleet-battle .flame{animation:fbflame .5s ease-in-out infinite alternate}
.g-fleet-battle .lastshot{animation:fblast 1s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.g-fleet-battle .splashword{position:absolute;left:50%;top:42%;z-index:20;translate:-50% -50%;padding:10px 24px;border-radius:16px;border:4px solid #fff;font:900 28px system-ui,sans-serif;color:#fff;white-space:nowrap;pointer-events:none;animation:fbword 1.3s ease both}
@keyframes fblast{50%{transform:scale(1.18)}}
@keyframes fbword{0%{opacity:0;scale:.4}15%{opacity:1;scale:1.08}25%{scale:1}80%{opacity:1}100%{opacity:0}}
.g-fleet-battle .aim{animation:fbaim 1.2s ease-out 1;transform-box:fill-box;transform-origin:center}
@keyframes fbring{from{transform:scale(.2);opacity:.9}to{transform:scale(3.2);opacity:0}}
@keyframes fbdrop{from{transform:translate(0,0) scale(1);opacity:1}60%{opacity:1}to{transform:translate(var(--dx),var(--dy)) scale(.3);opacity:0}}
@keyframes fbburst{from{transform:scale(.2);opacity:1}to{transform:scale(2.6);opacity:0}}
@keyframes fbspark{from{transform:scale(.2);opacity:1}to{transform:scale(1.8);opacity:0}}
@keyframes fbsmoke{from{transform:translate(0,0) scale(.5);opacity:.7}to{transform:translate(var(--dx),-22px) scale(2.2);opacity:0}}
@keyframes fbflame{from{transform:scale(.85)}to{transform:scale(1.12)}}
@keyframes fbsink{0%{filter:brightness(1.8)}40%{transform:translateY(2px) rotate(2deg)}100%{filter:brightness(.45) saturate(.3);transform:translateY(3px)}}
@keyframes fbshake{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
@keyframes fbaim{to{transform:rotate(360deg)}}
.g-fleet-battle .chip{border:3px solid var(--pc);opacity:1;background:rgba(0,10,22,.45)}
.g-fleet-battle .chip.on{background:var(--pc);color:#04121f;box-shadow:0 0 18px var(--pc)}
.g-fleet-battle .chip.on .pips i{background:#04121f}.g-fleet-battle .chip.on .pips i.x{background:#b3160c}
.g-fleet-battle .msg{font-size:16px;font-weight:800}
.g-fleet-battle.short{gap:4px;padding:4px}.g-fleet-battle.short .lab{display:none}.g-fleet-battle.short .chip{padding:2px 8px}
`;
if (typeof Arcade !== 'undefined' && Arcade.css) Arcade.css(CSS);
function mk(tag, cls, txt, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; }
const NS = 'http://www.w3.org/2000/svg';
const DEFS = '<svg width="0" height="0" style="position:absolute"><defs>' +
  '<radialGradient id="fbSea" cx=".4" cy=".3" r=".85"><stop offset="0" stop-color="#2f86b8"/><stop offset=".55" stop-color="#155a8c"/><stop offset="1" stop-color="#072c4d"/></radialGradient>' +
  '<pattern id="fbWave" width="53" height="37" patternUnits="userSpaceOnUse"><path d="M3 9q5-4 10 0t10 0M29 27q5-4 10 0t9 0" fill="none" stroke="#bfe6ff" stroke-opacity=".22" stroke-width="1.3" stroke-linecap="round"/><path d="M32 8q4 3 9 0M6 29q5 3 10 0" fill="none" stroke="#021b30" stroke-opacity=".35" stroke-width="1.6" stroke-linecap="round"/></pattern>' +
  '<linearGradient id="fbSteel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d3d9df"/><stop offset=".45" stop-color="#97a2ad"/><stop offset="1" stop-color="#4d5863"/></linearGradient>' +
  '<linearGradient id="fbFrame" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6c7885"/><stop offset=".5" stop-color="#3c4550"/><stop offset="1" stop-color="#252c35"/></linearGradient>' +
  '<radialGradient id="fbHit" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6c2"/><stop offset=".35" stop-color="#ffb02e"/><stop offset=".75" stop-color="#e5391a"/><stop offset="1" stop-color="#e5391a" stop-opacity="0"/></radialGradient>' +
  '<radialGradient id="fbSmoke" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#555" stop-opacity=".9"/><stop offset="1" stop-color="#222" stop-opacity="0"/></radialGradient></defs></svg>';
const ART = 'img/sprites/fleet-battle/';
const SIDE = ['#37b6ff', '#ff9a1f'];   // one color per seat, for names and last-shot markers
// rendered ship, one square per length; local origin sits 3,5 inside the first square (see shipSvg)
function hull(l, idx, cls) {
  const name = l === 3 && idx === 3 ? 's3s' : 's' + l;
  return '<g class="' + (cls || '') + '"><ellipse cx="' + (16 * l - 1) + '" cy="15" rx="' + (15 * l) + '" ry="11" fill="#00111f" opacity=".35"/><image href="' + ART + name + '.png" x="-3" y="-5" width="' + 32 * l + '" height="32"/></g>';
}
function shipSvg(l, idx, x, y, r, cls) {
  return '<g transform="' + (r ? 'translate(' + (x * 32 + 27) + ' ' + (y * 32 + 3) + ') rotate(90)' : 'translate(' + (x * 32 + 3) + ' ' + (y * 32 + 5) + ')') + '">' + hull(l, idx, cls) + '</g>';
}

function makeBoard(parent) {
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'sea'); svg.setAttribute('viewBox', '-16 -16 336 336');
  let o = '<rect x="-16" y="-16" width="336" height="336" fill="url(#fbFrame)"/><rect x="-14.5" y="-14.5" width="333" height="333" rx="8" fill="none" stroke="#aab6c3" stroke-opacity=".35"/>' +
    '<rect width="320" height="320" fill="url(#fbSea)"/><rect width="320" height="320" fill="url(#fbWave)"/><rect x="-1.5" y="-1.5" width="323" height="323" fill="none" stroke="#10161d" stroke-width="3"/>';
  let g = '';
  for (let i = 0; i <= SZ; i++) g += 'M' + i * 32 + ' 0V320M0 ' + i * 32 + 'H320';
  o += '<path d="' + g + '" stroke="#bfe0f7" stroke-opacity=".28" stroke-width="1" fill="none"/>';
  for (let c = 0; c < NC; c++) o += '<circle cx="' + ((c % SZ) * 32 + 16) + '" cy="' + (((c / SZ) | 0) * 32 + 16) + '" r="3.2" fill="#052338" stroke="#8cc7ee" stroke-opacity=".4" stroke-width=".8"/>';
  let lb = '';
  for (let i = 0; i < SZ; i++) lb += '<text x="' + (i * 32 + 16) + '" y="-4" text-anchor="middle" font-size="12" font-weight="700" fill="#e8edf3" font-family="system-ui,sans-serif">' + (i + 1) + '</text><text x="-8" y="' + (i * 32 + 20) + '" text-anchor="middle" font-size="12" font-weight="700" fill="#e8edf3" font-family="system-ui,sans-serif">' + String.fromCharCode(65 + i) + '</text>';
  o += lb + '<g class="ships"></g><g class="marks"></g><g class="ghost"></g><g class="fxl"></g><g class="aiml"></g><rect class="hit" width="320" height="320" fill="transparent"/>';
  svg.innerHTML = o; parent.appendChild(svg);
  const q = c => svg.querySelector('.' + c);
  return { svg, ships: q('ships'), marks: q('marks'), ghost: q('ghost'), fx: q('fxl'), aim: q('aiml'), hit: q('hit') };
}
function cellXY(c) { return [(c % SZ) * 32 + 16, ((c / SZ) | 0) * 32 + 16]; }
function markSvg(v) {
  return (v === 2 ? '<circle class="fx flame" r="15" fill="url(#fbHit)" opacity=".8"/>' : '<circle r="11" fill="none" stroke="#e8f6ff" stroke-opacity=".5" stroke-width="1.5"/>') +
    '<image href="' + ART + (v === 1 ? 'miss' : 'hit') + '.png" x="-11" y="-11" width="22" height="22"/>';
}
function mount(host, ctx) {
  const markLast = !!(ctx.opts && ctx.opts.mark);
  const me = ctx.me, opp = me === 0 ? 1 : 0;
  const root = mk('div', 'g-fleet-battle', null, host); root.insertAdjacentHTML('afterbegin', DEFS);
  const bar = mk('div', 'bar', null, root);
  const chips = [0, 1].map(i => { const c = mk('div', 'chip', null, bar); c.style.setProperty('--pc', SIDE[i]); mk('div', 'nm', ctx.name(i) + (ctx.me === i && ctx.name(i) !== 'You' ? ' (you)' : ''), c); mk('div', 'pips', null, c); return c; });
  const msg = mk('div', 'msg', '', root), boardsEl = mk('div', 'boards', null, root), acts = mk('div', 'acts', null, root), tray = mk('div', 'tray', null, root);
  const wE = mk('div', 'bw', null, boardsEl), wM = mk('div', 'bw', null, boardsEl);
  const labE = mk('div', 'lab', 'Their ocean: fire here', wE), E = makeBoard(wE), labM = mk('div', 'lab', 'Your ships', wM), M = makeBoard(wM);
  let cur = null, prevSh = null, dead = false, aim = -1, fleet = null, selI = 0, selR = 0, drag = null, ghostInfo = null, setKey = 'classic', lastN = -1, firstSeen = true;
  const timers = [];
  const later = (fn, ms) => { const t = setTimeout(() => { if (!dead) fn(); }, ms); timers.push(t); };
  const sizes = () => {
    const w = ctx.size.w - 16, h = ctx.size.h;
    let e, m;
    if (cur && cur.ph !== 'place') {
      root.classList.toggle('short', h < 480);
      if (w >= 700 || (h < 480 && w > h)) { e = m = h < 480 ? Math.max(150, Math.min((w - 20) / 2, h - 160)) : Math.max(200, Math.min((w - 20) / 2, h - 170)); }
      else { m = Math.max(120, Math.min(230, h - 500)); e = Math.max(190, Math.min(w, h - m - 190)); }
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
  // last shot: a big square in the shooter's color
  function ring(b, c, p) { const [x, y] = cellXY(c); b.marks.insertAdjacentHTML('beforeend', '<g transform="translate(' + x + ' ' + y + ')"><g class="lastshot"><rect x="-17" y="-17" width="34" height="34" rx="9" fill="none" stroke="#fff" stroke-width="7"/><rect x="-17" y="-17" width="34" height="34" rx="9" fill="none" stroke="' + SIDE[p] + '" stroke-width="4.5"/></g></g>'); }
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
      t.innerHTML = '<svg width="' + (sp[1] * 14 + 4) + '" height="20" viewBox="-3 -5 ' + (32 * sp[1]) + ' 32">' + hull(sp[1], i) + '</svg>';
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
    const R = G.result(s);
    if (R) return R.text;
    if (s.ph === 'place') return '';
    return ctx.isMine(s.turn) ? (s.salvo ? 'Your turn: ' + s.shots + (s.shots === 1 ? ' shot' : ' shots') + ' left' : 'Your turn') : ctx.name(s.turn) + ' is aiming';
  }
  function renderPlay(s, prev) {
    const sunkNow = (q, p2) => { const o = new Set(); s.sunk[q].forEach((v, i) => { if (v && !(p2 && p2.sunk && p2.sunk[q][i])) o.add(i); }); return o; };
    const animate = prev && prev.ph === 'play' && s.n === prev.n + 1;
    const freshE = animate ? sunkNow(opp, prev) : null, freshM = animate ? sunkNow(me, prev) : null;
    drawShips(M, shipList(s, me, false, freshM)); drawMarks(M, s.sh[me]);
    drawShips(E, shipList(s, opp, s.ph !== 'over', freshE)); drawMarks(E, s.sh[opp]);
    if (s.last && markLast) ring(s.last.p === me ? E : M, s.last.c, s.last.p);
    if (animate && s.last) {
      const L = s.last, b = L.p === me ? E : M, c = L.c;
      root.querySelectorAll('.splashword').forEach(e => e.remove());
      const word = mk('div', 'splashword', L.r === 's' ? SETS[s.set][L.i][0] + ' sunk' : L.r === 'h' ? 'Hit' : 'Miss', root);
      word.style.background = L.r === 'm' ? '#2c5f86' : '#d92d20'; if (markLast) word.style.borderColor = SIDE[L.p];
      later(() => word.remove(), 1350);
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
    } else {
      M.ghost.innerHTML = '';
      if (!prev || prev.ph === 'place') aim = -1;
      renderPlay(s, prev); playUI(s); if (aim >= 0 && s.sh[opp][aim]) aim = -1; drawAim();
      msg.textContent = status(s);
    }
    if (s.ph === 'place' && !s.rd[me]) msg.textContent = fleet && fleet.every(Boolean) ? 'Fleet ready. Tap Ready when you like it' : 'Place your fleet: drag ships, tap a ship to turn it';
  }
  layout();
  ctx.onResize(() => { if (!dead) layout(); });
  ctx.onState(onState);
  return { destroy() { dead = true; timers.forEach(clearTimeout); window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); root.remove(); } };
}

function cover() {
  let o = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#39434f"/><rect x="40" y="40" width="432" height="432" fill="#2a74b0"/>';
  let g = ''; for (let i = 0; i <= 6; i++) g += 'M' + (40 + i * 72) + ' 40V472M40 ' + (40 + i * 72) + 'H472';
  o += '<path d="' + g + '" stroke="#bfe0f7" stroke-opacity=".55" stroke-width="3"/>';
  const at = (c, r) => [76 + c * 72, 76 + r * 72];
  for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) { const p = at(c, r); o += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="7" fill="#13476f"/>'; }
  const ship = (x, y, l, rot) => { const L = l * 72 - 14; let s = '<g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ')"><path d="M-14 -24H' + (L - 70) + 'Q' + (L - 36) + ' -20 ' + (L - 30) + ' 0Q' + (L - 36) + ' 20 ' + (L - 70) + ' 24H-14Q-30 22 -30 0Q-30 -22 -14 -24Z" fill="#9aa3ad" stroke="#454d57" stroke-width="5"/>'; for (let i = 0; i < l; i++) s += '<circle cx="' + i * 72 + '" cy="0" r="8" fill="#3b424b"/>'; return s + '</g>'; };
  o += ship(76, 148, 4, 0) + ship(364, 220, 3, 90) + ship(148, 364, 2, 0);
  const peg = (c, r, hit) => { const p = at(c, r); return '<ellipse cx="' + (p[0] + 3) + '" cy="' + (p[1] + 7) + '" rx="21" ry="18" fill="#000" opacity=".3"/><circle cx="' + p[0] + '" cy="' + p[1] + '" r="20" fill="' + (hit ? '#d92d20' : '#f2f4f6') + '" stroke="' + (hit ? '#7d130c' : '#98a2ad') + '" stroke-width="5"/><circle cx="' + (p[0] - 6) + '" cy="' + (p[1] - 6) + '" r="5" fill="#fff" opacity=".6"/>'; };
  return o + peg(1, 1, true) + peg(2, 1, true) + peg(4, 3, true) + peg(0, 3, false) + peg(5, 0, false) + peg(2, 2, false) + peg(3, 5, false) + '</svg>';
}

const G = {
  id: 'fleet-battle', title: 'Fleet Duel', tagline: 'Hide your fleet. Sink theirs.',
  how: 'Place five ships on your sea, then take turns firing at hidden squares on the enemy grid. A red peg is a hit and a white peg is a miss. Sink every enemy ship before yours go down. Salvo mode gives you one shot per ship you have left.',
  colors: ['#1e88c9', '#06223d'], kind: 'turn', cat: 'classic', players: { min: 2, max: 2 }, modes: ['ai', 'party'],
  options: [
    { id: 'salvo', label: 'Salvo', hint: 'Fire as many shots per turn as you have ships left.', type: 'toggle', default: false },
    { id: 'set', label: 'Ship set', hint: 'Classic uses 5, 4, 3, 3, 2. Mini uses smaller ships.', type: 'select', choices: [{ v: 'classic', label: 'Classic' }, { v: 'mini', label: 'Mini' }], default: 'classic' },
    { id: 'again', label: 'Shoot again on a hit', hint: 'A hit earns another shot in the same turn.', type: 'toggle', default: false },
    { id: 'mark', label: 'Mark the last shot', hint: 'Outline the most recent shot on the boards.', type: 'toggle', default: false }],
  cover, mount, randomFleet, validFleet, SETS,
  init(players, opts) {
    const set = opts && opts.set === 'mini' ? 'mini' : 'classic', n = SETS[set].length;
    const s = { ph: 'place', turn: 0, shots: 1, go: opts && opts.first === 1 ? 1 : 0, set, salvo: !!(opts && opts.salvo), again: !!(opts && opts.again), fl: [null, null], rd: [false, false], bot: players.slice(0, 2).map(p => !!(p && p.bot)),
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
      if (s.rd[0] && s.rd[1]) { s.ph = 'play'; s.n = 0; setTurn(s, s.go || 0); } else s.turn = pickPlacer(s);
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
    if (!(s.again && hit >= 0)) s.shots--;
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
  y: 'Hits landed', x: 'Shots fired',
  sample: s => (s.ph === 'place' ? null : [s.st[0][1], s.st[1][1]]),
  stats: (s, r) => [[r.my('shots'), s.st[r.who][0]], [r.my('accuracy'), (s.st[r.who][0] ? Math.round(100 * s.st[r.who][1] / s.st[r.who][0]) : 0) + '%'], [r.my('ships sunk'), s.sunk[1 - r.who].filter(Boolean).length], ['Game time', r.time]]
});
})();
