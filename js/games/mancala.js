(function () {
'use strict';
/* pits: 0..5 side A, 6 store A, 7..12 side B, 13 store B. Sowing runs counter-clockwise (index +1), skipping the opponent's store. */

/* ---------------- rules ---------------- */
function sowMove(pits, p, k, capture) {
  const o0 = p * 7, store = o0 + 6, oppStore = (1 - p) * 7 + 6;
  let i = o0 + k, n = pits[i]; pits[i] = 0; const path = [];
  while (n > 0) { i = (i + 1) % 14; if (i === oppStore) continue; pits[i]++; path.push(i); n--; }
  const extra = i === store; let cap = null;
  if (!extra && capture && i >= o0 && i < o0 + 6 && pits[i] === 1) {
    const opp = 12 - i;
    if (pits[opp] > 0) { cap = { pit: i, opp, amt: pits[opp] + 1 }; pits[store] += pits[opp] + 1; pits[opp] = 0; pits[i] = 0; }
  }
  let a = 0, b = 0; for (let j = 0; j < 6; j++) { a += pits[j]; b += pits[7 + j]; }
  let sweep = null;
  if (a === 0 || b === 0) { sweep = [a, b]; pits[6] += a; pits[13] += b; for (let j = 0; j < 6; j++) { pits[j] = 0; pits[7 + j] = 0; } }
  return { path, extra, cap, sweep };
}

/* ---------------- AI ---------------- */
const EV = (pits, p) => {
  let mine = 0, theirs = 0; const o = 1 - p;
  for (let j = 0; j < 6; j++) { mine += pits[p * 7 + j]; theirs += pits[o * 7 + j]; }
  return (pits[p * 7 + 6] - pits[o * 7 + 6]) * 10 + (mine - theirs) * 0.6;
};
function order(pits, p, capture) {
  const out = [];
  for (let k = 0; k < 6; k++) {
    const n = pits[p * 7 + k]; if (!n) continue;
    let sc = 0; const dist = 6 - k;
    if (n === dist || (n - dist) % 13 === 0) sc = 100;
    else { const e = (k + n) % 13; if (capture && n < 13 && k + n < 6 && pits[p * 7 + k + n] === 0 && pits[12 - (p * 7 + k + n)] > 0) sc = 50 + pits[12 - (p * 7 + k + n)]; else if (k + n >= 6) sc = 5; }
    out.push([k, sc + k * 0.01]);
  }
  out.sort((a, b) => b[1] - a[1]);
  return out.map(x => x[0]);
}
let deadline = 0, timeUp = false, nodes = 0;
function negamax(pits, turn, me, depth, alpha, beta, capture) {
  // returns value from the point of view of `turn`
  if ((++nodes & 1023) === 0 && Date.now() > deadline) timeUp = true;
  if (timeUp) return 0;
  const ks = order(pits, turn, capture);
  if (!ks.length) return EV(pits, turn);
  if (depth === 0) return EV(pits, turn);
  let best = -Infinity;
  for (const k of ks) {
    const np = pits.slice(), r = sowMove(np, turn, k, capture);
    let v;
    if (r.sweep) { const d = (np[turn * 7 + 6] - np[(1 - turn) * 7 + 6]); v = d * 100; }
    else if (r.extra) v = negamax(np, turn, me, depth - 1, alpha, beta, capture);
    else v = -negamax(np, 1 - turn, me, depth - 1, -beta, -alpha, capture);
    if (timeUp) return 0;
    if (v > best) best = v; if (v > alpha) alpha = v; if (alpha >= beta) break;
  }
  return best;
}
function aiMove(s, p, diff, budget) {
  diff = diff || 3;
  const legal = []; for (let k = 0; k < 6; k++) if (s.pits[p * 7 + k] > 0) legal.push(k);
  if (!legal.length) return null;
  const rnd = () => legal[Math.floor(Math.random() * legal.length)];
  const cap = s.cap, pick = ks => ks[Math.floor(Math.random() * ks.length)];
  if (diff === 1) return { k: rnd() };
  if (diff === 2) {
    if (Math.random() < .55) return { k: rnd() };
    let best = -1, bk = []; for (const k of legal) { const np = s.pits.slice(), r = sowMove(np, p, k, cap); const g = np[p * 7 + 6] + (r.extra ? 3 : 0); if (g > best) { best = g; bk = [k]; } else if (g === best) bk.push(k); }
    return { k: pick(bk) };
  }
  const depth = [0, 0, 0, 3, 5, 14][diff], blunder = [0, 0, 0, .38, .13, 0][diff];
  if (Math.random() < blunder) return { k: rnd() };
  deadline = Date.now() + (budget || (diff === 5 ? 260 : 120)); nodes = 0;
  let ks = order(s.pits, p, cap), best = ks[0];
  const maxD = diff === 5 ? 14 : depth;
  for (let d = 1; d <= maxD; d++) {
    timeUp = false; let bk = null, bv = -Infinity, alpha = -Infinity;
    for (const k of ks) {
      const np = s.pits.slice(), r = sowMove(np, p, k, cap); let v;
      if (r.sweep) v = (np[p * 7 + 6] - np[(1 - p) * 7 + 6]) * 100;
      else if (r.extra) v = negamax(np, p, p, d - 1, alpha, Infinity, cap);
      else v = -negamax(np, 1 - p, p, d - 1, -Infinity, -alpha, cap);
      if (timeUp) break;
      v += Math.random() * .01;
      if (v > bv) { bv = v; bk = k; } if (v > alpha) alpha = v;
    }
    if (timeUp || bk == null) break;
    best = bk; ks = [bk].concat(ks.filter(x => x !== bk));
    if (Math.abs(bv) > 500) break;
  }
  return { k: best };
}

/* ---------------- UI ---------------- */
const CSS = `
.g-mancala{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;width:100%;height:100%;padding:8px;box-sizing:border-box;user-select:none;-webkit-user-select:none;touch-action:manipulation;color:#f3ece2}
.g-mancala .bar{display:flex;gap:8px;width:100%;max-width:460px}
.g-mancala .chip{flex:1;display:flex;align-items:center;gap:8px;min-width:0;padding:8px 12px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);opacity:.65;transition:all .2s ease}
.g-mancala .chip.on{opacity:1;background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.35);box-shadow:0 4px 18px rgba(0,0,0,.35)}
.g-mancala .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;font-size:14px;flex:1}
.g-mancala .sc{font-variant-numeric:tabular-nums;font-weight:800;font-size:18px}
.g-mancala .you{font-size:10px;letter-spacing:.08em;text-transform:uppercase;padding:2px 6px;border-radius:6px;background:rgba(255,255,255,.16);flex:none}
.g-mancala .msg{font-size:15px;font-weight:600;min-height:22px;text-align:center;display:flex;gap:8px;align-items:center;justify-content:center}
.g-mancala .xt{display:none;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;background:linear-gradient(180deg,#5eead4,#14b8a6);color:#042f2e;box-shadow:0 0 16px rgba(45,212,191,.6);animation:mxp 1s ease-in-out infinite alternate}
.g-mancala .xt.on{display:inline-block}
.g-mancala canvas{flex:none;touch-action:manipulation}
@keyframes mxp{from{transform:scale(1)}to{transform:scale(1.07)}}
@keyframes mxs{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
.g-mancala canvas.shake{animation:mxs .25s ease}
`;
if (typeof Arcade !== 'undefined' && Arcade.css) Arcade.css(CSS);
function mk(tag, cls, txt, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; }
const GLASS = ['#2dd4bf', '#f59e0b', '#f472b6', '#818cf8', '#38bdf8', '#a3e635', '#f87171'];

function mount(host, ctx) {
  const root = mk('div', 'g-mancala', null, host), bar = mk('div', 'bar', null, root);
  const chips = [0, 1].map(i => { const c = mk('div', 'chip', null, bar); mk('span', 'nm', ctx.name(i), c); if (ctx.me === i) mk('span', 'you', 'You', c); return { el: c, sc: mk('span', 'sc', '0', c) }; });
  const msgRow = mk('div', 'msg', null, root), msg = mk('span', null, '', msgRow), xt = mk('span', 'xt', 'Extra turn', msgRow);
  const cv = mk('canvas', null, null, root), g = cv.getContext('2d');
  const persp = ctx.me >= 0 ? ctx.me : 0;
  const UW = 960, UH = 420, COLW = 120;
  let portrait = true, K = .6, CW = 0, CH = 0, dpr = 1, board = null, cur = null, disp = Array(14).fill(0), first = true, lastN = -1, dead = false, busy = false, queue = [], sprite = null, hand = null, flash = null, hot = -1, raf = 0, dirty = true, timers = [];
  const sfx = n => { try { ctx.sfx(n); } catch (e) {} };
  const later = (fn, ms) => { timers.push(setTimeout(() => { if (!dead) fn(); }, ms)); };
  // board-space position of a pit index for this viewer (horizontal layout, units)
  function slot(idx) {
    const owner = idx < 7 ? 0 : 1, i = idx % 7, mine = owner === persp;
    if (i === 6) return { u: mine ? 60 + 120 * 7 : 60, v: UH / 2, store: true };
    return { u: 60 + 120 * (mine ? i + 1 : 6 - i), v: mine ? 295 : 125, store: false };
  }
  const toXY = (u, v) => portrait ? [v * K, (UW - u) * K] : [u * K, v * K];
  function layout() {
    const w = ctx.size.w, h = ctx.size.h;
    portrait = h > w * 1.05;
    const availW = Math.min(w - 16, 640), availH = Math.max(200, h - 150);
    K = portrait ? Math.min(availW / UH, availH / UW) : Math.min(availW / UW, availH / UH);
    CW = Math.round((portrait ? UH : UW) * K); CH = Math.round((portrait ? UW : UH) * K);
    dpr = Math.min(2.5, window.devicePixelRatio || 1);
    cv.width = CW * dpr; cv.height = CH * dpr; cv.style.width = CW + 'px'; cv.style.height = CH + 'px'; board = null; dirty = true;
  }
  function rr(q, x, y, w, h, r) { q.beginPath(); q.moveTo(x + r, y); q.arcTo(x + w, y, x + w, y + h, r); q.arcTo(x + w, y + h, x, y + h, r); q.arcTo(x, y + h, x, y, r); q.arcTo(x, y, x + w, y, r); q.closePath(); }
  function pitShape(q, s, rad) { // bowl in screen px
    const [cx, cy] = toXY(s.u, s.v);
    if (s.store) { const rx = (portrait ? 160 : 50) * K, ry = (portrait ? 50 : 160) * K; q.beginPath(); q.ellipse(cx, cy, rx, ry, 0, 0, 7); }
    else { q.beginPath(); q.arc(cx, cy, 50 * K, 0, 7); }
  }
  function makeBoard() {
    const o = document.createElement('canvas'); o.width = CW * dpr; o.height = CH * dpr; const q = o.getContext('2d'); q.scale(dpr, dpr);
    // wood
    let gr = q.createLinearGradient(0, 0, CW, CH); gr.addColorStop(0, '#7a4a26'); gr.addColorStop(.5, '#6a3d1d'); gr.addColorStop(1, '#4e2b12');
    rr(q, 0, 0, CW, CH, 30 * K); q.fillStyle = gr; q.fill(); q.save(); rr(q, 0, 0, CW, CH, 30 * K); q.clip();
    let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 110; i++) {
      const long = portrait ? CH : CW, wide = portrait ? CW : CH, a0 = rnd() * wide, amp = 1 + rnd() * 3, f = .008 + rnd() * .02, ph = rnd() * 6;
      q.strokeStyle = rnd() < .55 ? 'rgba(30,12,2,' + (.06 + rnd() * .12) + ')' : 'rgba(255,200,130,' + (.04 + rnd() * .07) + ')'; q.lineWidth = .6 + rnd() * 1.8; q.beginPath();
      for (let t = 0; t <= long; t += 8) { const a = a0 + Math.sin(t * f + ph) * amp; if (portrait) (t ? q.lineTo(a, t) : q.moveTo(a, t)); else (t ? q.lineTo(t, a) : q.moveTo(t, a)); } q.stroke();
    }
    const vg = q.createRadialGradient(CW / 2, CH / 2, Math.min(CW, CH) * .3, CW / 2, CH / 2, Math.max(CW, CH) * .7); vg.addColorStop(0, 'rgba(255,190,110,.12)'); vg.addColorStop(1, 'rgba(0,0,0,.35)'); q.fillStyle = vg; q.fillRect(0, 0, CW, CH);
    q.restore();
    // carved frame (engraved: dark line with a light line offset)
    const inset = 14 * K; q.lineWidth = 3 * K;
    q.strokeStyle = 'rgba(255,215,160,.28)'; rr(q, inset + 1.5, inset + 1.5, CW - 2 * inset, CH - 2 * inset, 22 * K); q.stroke();
    q.strokeStyle = 'rgba(20,8,0,.6)'; rr(q, inset, inset, CW - 2 * inset, CH - 2 * inset, 22 * K); q.stroke();
    // carved center line with notches
    const a = toXY(60 + 120, UH / 2), b = toXY(60 + 120 * 6, UH / 2);
    q.strokeStyle = 'rgba(20,8,0,.45)'; q.lineWidth = 2.4 * K; q.beginPath(); q.moveTo(a[0], a[1]); q.lineTo(b[0], b[1]); q.stroke();
    q.strokeStyle = 'rgba(255,215,160,.2)'; q.beginPath(); q.moveTo(a[0] + 1.2, a[1] + 1.2); q.lineTo(b[0] + 1.2, b[1] + 1.2); q.stroke();
    for (let i = 0; i < 6; i++) { const m = toXY(60 + 120 * (i + 1), UH / 2); q.save(); q.translate(m[0], m[1]); q.rotate(Math.PI / 4); q.fillStyle = 'rgba(20,8,0,.45)'; q.fillRect(-6 * K, -6 * K, 12 * K, 12 * K); q.fillStyle = 'rgba(255,215,160,.22)'; q.fillRect(-4 * K + 1, -4 * K + 1, 8 * K, 8 * K); q.restore(); }
    // bowls
    for (let idx = 0; idx < 14; idx++) {
      const s = slot(idx), [cx, cy] = toXY(s.u, s.v);
      q.save(); pitShape(q, s); q.fillStyle = 'rgba(255,200,140,.28)'; q.translate(1.5, 2); q.fill(); q.restore();
      q.save(); pitShape(q, s); q.clip();
      const rr2 = Math.max(s.store ? 160 * K : 50 * K, 1), bg = q.createRadialGradient(cx - 14 * K, cy - 18 * K, 4 * K, cx, cy, rr2 * 1.1);
      bg.addColorStop(0, '#5b3318'); bg.addColorStop(.6, '#3a1e0a'); bg.addColorStop(1, '#1d0d03'); q.fillStyle = bg; q.fillRect(cx - rr2 - 4, cy - rr2 - 4, 2 * rr2 + 8, 2 * rr2 + 8);
      q.restore();
      q.save(); pitShape(q, s); q.lineWidth = 3 * K; q.strokeStyle = 'rgba(0,0,0,.65)'; q.stroke(); q.restore();
      q.save(); pitShape(q, s); q.clip(); pitShape(q, s); q.lineWidth = 9 * K; q.strokeStyle = 'rgba(0,0,0,.45)'; q.translate(3 * K, 4 * K); q.stroke(); q.restore();
    }
    board = o;
  }
  // stones of a pit: deterministic layout. returns [{x,y,c,r}] in screen px
  function stoneList(idx, n) {
    const s = slot(idx), [cx, cy] = toXY(s.u, s.v), out = [];
    if (!n) return out;
    if (s.store) {
      const sr = Math.max(7, 15 - Math.floor(n / 9)) * K, step = sr * 2.05, per = 3;
      for (let i = 0; i < n; i++) {
        const row = Math.floor(i / per), col = i % per, off = (col - 1) * step + (row % 2 ? step / 2 : 0) * (col === 2 ? -1 : 1) * .5;
        const along = ((row % 2 ? 1 : -1) * Math.ceil(row / 2)) * step * .9, jx = ((i * 37) % 7 - 3) * .5 * K, jy = ((i * 53) % 7 - 3) * .5 * K;
        out.push(portrait ? { x: cx + along + jx, y: cy + off + jy, c: GLASS[(idx * 5 + i * 3) % 7], r: sr } : { x: cx + off + jx, y: cy + along + jy, c: GLASS[(idx * 5 + i * 3) % 7], r: sr });
      }
      return out;
    }
    const sr = Math.max(7, 17 - n * .55) * K, R = 42 * K;
    for (let i = 0; i < n; i++) {
      const ang = i * 2.39996 + idx * 1.3, rad = Math.min(R - sr, sr * 1.5 * Math.sqrt(i + .1));
      out.push({ x: cx + Math.cos(ang) * rad, y: cy + Math.sin(ang) * rad, c: GLASS[(idx * 5 + i * 3) % 7], r: sr });
    }
    return out;
  }
  function glass(x, y, r, col, a) {
    g.save(); g.globalAlpha = a == null ? 1 : a;
    g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(x + r * .15, y + r * .25, r * .95, r * .85, 0, 0, 7); g.fill();
    const gr = g.createRadialGradient(x - r * .3, y - r * .35, r * .1, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.75)'); gr.addColorStop(.25, col); gr.addColorStop(.85, col); gr.addColorStop(1, 'rgba(0,0,0,.55)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.globalAlpha *= .55; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - r * .33, y - r * .4, r * .3, r * .17, -.7, 0, 7); g.fill();
    g.globalAlpha *= .6; g.fillStyle = '#fff'; g.beginPath(); g.arc(x + r * .38, y + r * .4, r * .1, 0, 7); g.fill();
    g.restore();
  }
  function draw(now) {
    if (!board) makeBoard();
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, CW, CH); g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 24; g.shadowOffsetY = 12; g.drawImage(board, 0, 0, CW, CH); g.restore();
    let anim = false;
    for (let idx = 0; idx < 14; idx++) {
      const s = slot(idx), [cx, cy] = toXY(s.u, s.v), n = disp[idx];
      // engraved count
      g.save(); g.font = '800 ' + Math.round((s.store ? 34 : 22) * K) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,225,180,.28)';
      if (s.store) g.fillText(String(n), cx, cy); g.restore();
      if (flash && flash.pits.indexOf(idx) >= 0) { const t = (now - flash.t0) / flash.dur; if (t < 1) { g.save(); g.shadowColor = '#ffe08a'; g.shadowBlur = 22 * K; g.strokeStyle = 'rgba(255,224,138,' + (1 - t) + ')'; g.lineWidth = 5 * K; if (s.store) g.ellipse(cx, cy, (portrait ? 160 : 50) * K, (portrait ? 50 : 160) * K, 0, 0, 7); else g.arc(cx, cy, 50 * K, 0, 7); g.stroke(); g.restore(); anim = true; } }
      stoneList(idx, n).forEach(st => glass(st.x, st.y, st.r, st.c));
      if (!s.store && n > 0) { g.save(); g.font = '700 ' + Math.round(15 * K) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const bx = cx + (portrait ? 0 : 0), by = cy + (idx < 7 === (persp === 0) ? 1 : -1) * 0; g.restore(); }
    }
    // playable highlight
    if (cur && !cur.over && !busy && ctx.isMine(cur.turn)) {
      const pulse = .5 + .5 * Math.sin(now / 300);
      for (let k = 0; k < 6; k++) { const idx = cur.turn * 7 + k; if (!cur.pits[idx]) continue; const [cx, cy] = toXY(slot(idx).u, slot(idx).v); g.save(); g.strokeStyle = 'rgba(94,234,212,' + (.35 + .4 * pulse) + ')'; g.lineWidth = 3 * K; g.shadowColor = '#2dd4bf'; g.shadowBlur = 14 * K; g.beginPath(); g.arc(cx, cy, 52 * K, 0, 7); g.stroke(); g.restore(); if (hot === idx) { g.fillStyle = 'rgba(94,234,212,.2)'; g.beginPath(); g.arc(cx, cy, 50 * K, 0, 7); g.fill(); } }
      anim = true;
    }
    if (cur && !cur.over && cur.mv && cur.mv.extra && !busy) { const [cx, cy] = toXY(slot(cur.turn * 7 + 6).u, slot(cur.turn * 7 + 6).v); g.save(); g.strokeStyle = 'rgba(94,234,212,.9)'; g.lineWidth = 4 * K; g.shadowColor = '#2dd4bf'; g.shadowBlur = 20 * K; g.beginPath(); g.ellipse(cx, cy, (portrait ? 160 : 50) * K + 4, (portrait ? 50 : 160) * K + 4, 0, 0, 7); g.stroke(); g.restore(); anim = true; }
    if (sprite) {
      const t = Math.min(1, (now - sprite.t0) / sprite.dur), e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const a = toXY(slot(sprite.from).u, slot(sprite.from).v), b = sprite.to === 'x' ? sprite.pos : toXY(slot(sprite.to).u, slot(sprite.to).v);
      const x = a[0] + (b[0] - a[0]) * e, y = a[1] + (b[1] - a[1]) * e - Math.sin(t * Math.PI) * 26 * K;
      glass(x, y, 15 * K * (1 + .25 * Math.sin(t * Math.PI)), sprite.c);
      if (hand != null && hand > 0) { g.save(); g.font = '800 ' + Math.round(14 * K) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 4; g.fillText(String(hand), x, y - 22 * K); g.restore(); }
      anim = true;
    }
    for (let k = 0; k < 14; k++) { /* count badges for pits */
      const s = slot(k); if (s.store) continue; const [cx, cy] = toXY(s.u, s.v);
      g.save(); g.font = '700 ' + Math.max(11, Math.round(15 * K)) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const mine = (k < 7) === (persp === 0), ox = portrait ? (mine ? 1 : -1) * 0 : 0, oy = portrait ? 0 : 0;
      const bxx = portrait ? cx + (mine ? 1 : -1) * 0 : cx, byy = portrait ? cy + 58 * K : cy + (mine ? 1 : -1) * 62 * K;
      g.fillStyle = 'rgba(255,235,205,.85)'; g.fillText(String(disp[k]), bxx, byy); g.restore();
    }
    if (anim || busy) dirty = true;
  }
  function loop(now) { raf = requestAnimationFrame(loop); if (dirty) { dirty = false; draw(now); } }
  raf = requestAnimationFrame(loop);

  /* ---- animation of one move ---- */
  function playMove(prevPits, s, done) {
    const mv = s.mv, steps = [], src = mv.p * 7 + mv.k;
    let from = src, n = prevPits[src];
    steps.push({ dur: 140, run() { disp[src] = 0; hand = n; sprite = null; sfx('tap'); } });
    mv.path.forEach((idx, j) => {
      steps.push({ dur: 150, run() { const col = stoneList(idx, disp[idx] + 1).pop().c; sprite = { from: from, to: idx, t0: performance.now(), dur: 150, c: col }; hand = n - j - 1; }, end() { disp[idx]++; sprite = null; sfx('tick'); } });
      from = idx;
    });
    if (mv.cap) {
      const st = mv.p * 7 + 6;
      steps.push({ dur: 420, run() { flash = { t0: performance.now(), dur: 420, pits: [mv.cap.pit, mv.cap.opp] }; sfx('pop'); } });
      steps.push({ dur: 380, run() { disp[st] += mv.cap.amt; disp[mv.cap.pit] = 0; disp[mv.cap.opp] = 0; flash = { t0: performance.now(), dur: 380, pits: [st] }; sfx('good'); } });
    }
    if (mv.sweep) steps.push({ dur: 420, run() { for (let i = 0; i < 14; i++) disp[i] = s.pits[i]; flash = { t0: performance.now(), dur: 420, pits: [6, 13] }; sfx('whoosh'); } });
    steps.push({ dur: 60, run() { for (let i = 0; i < 14; i++) disp[i] = s.pits[i]; hand = null; sprite = null; } });
    let i = 0;
    const next = () => {
      if (dead) return; if (i >= steps.length) { done(); return; }
      const st = steps[i++]; st.run(); dirty = true;
      later(() => { if (st.end) st.end(); dirty = true; next(); }, st.dur);
    };
    next();
  }
  function paint(s) {
    const R = G.result(s);
    chips.forEach((c, i) => { c.el.classList.toggle('on', !R && s.turn === i); c.sc.textContent = String(disp[i * 7 + 6]); });
    xt.classList.toggle('on', !R && !!(s.mv && s.mv.extra));
    if (R) msg.textContent = R.text;
    else if (s.mv && s.mv.extra) msg.textContent = ctx.me >= 0 ? (s.turn === ctx.me ? 'Your move again' : ctx.name(s.turn) + ' moves again') : ctx.name(s.turn) + ' moves again';
    else if (ctx.me >= 0) msg.textContent = s.turn === ctx.me ? 'Your turn' : ctx.name(s.turn) + "'s turn";
    else msg.textContent = ctx.name(s.turn) + "'s turn";
  }
  function process() {
    if (busy || !queue.length || dead) return;
    const s = queue.shift(), prevS = cur;
    if (!prevS || !s.mv || s.n !== lastN + 1) { cur = s; lastN = s.n; for (let i = 0; i < 14; i++) disp[i] = s.pits[i]; paint(s); dirty = true; process(); return; }
    busy = true; const before = disp.slice(); cur = s; lastN = s.n; paint(s);
    // keep the scoreboard from running ahead of the animation
    chips.forEach((c, i) => { c.sc.textContent = String(before[i * 7 + 6]); });
    playMove(before, s, () => { busy = false; paint(s); if (G.result(s)) sfx(G.result(s).winner === ctx.me ? 'win' : G.result(s).winner == null ? 'tap' : 'lose'); dirty = true; process(); });
  }
  function onState(s) {
    if (first) { first = false; cur = null; lastN = -2; }
    queue.push(JSON.parse(JSON.stringify(s))); process();
  }
  function pitAt(e) {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * (CW / r.width), y = (e.clientY - r.top) * (CH / r.height);
    for (let k = 0; k < 14; k++) { const s = slot(k); if (s.store) continue; const [cx, cy] = toXY(s.u, s.v); if (Math.hypot(x - cx, y - cy) < 56 * K) return k; }
    return -1;
  }
  cv.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const k = pitAt(e); if (k !== hot) { hot = k; dirty = true; } });
  cv.addEventListener('pointerleave', () => { hot = -1; dirty = true; });
  cv.addEventListener('pointerdown', e => {
    if (!cur || cur.over || busy || queue.length) return;
    const k = pitAt(e); if (k < 0) return;
    if (!ctx.isMine(cur.turn) || Math.floor(k / 7) !== cur.turn || !cur.pits[k]) { sfx('bad'); cv.classList.remove('shake'); void cv.offsetWidth; cv.classList.add('shake'); return; }
    sfx('tap'); ctx.send({ k: k % 7 });
  });
  layout(); ctx.onResize(() => { if (!dead) layout(); }); ctx.onState(onState);
  return { destroy() { dead = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout); root.remove(); } };
}

function cover() {
  let o = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>' +
    '<radialGradient id="mc-bg" cx=".5" cy=".3" r=".95"><stop offset="0" stop-color="#0f5c4e"/><stop offset="1" stop-color="#04201b"/></radialGradient>' +
    '<linearGradient id="mc-wd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a5a30"/><stop offset=".5" stop-color="#6a3d1d"/><stop offset="1" stop-color="#47260f"/></linearGradient>' +
    '<radialGradient id="mc-bw" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#5b3318"/><stop offset=".7" stop-color="#2e1807"/><stop offset="1" stop-color="#150902"/></radialGradient>' +
    '<filter id="mc-bl"><feGaussianBlur stdDeviation="10"/></filter></defs>' +
    '<rect width="512" height="512" fill="url(#mc-bg)"/><ellipse cx="256" cy="440" rx="215" ry="26" fill="#000" opacity=".5" filter="url(#mc-bl)"/>' +
    '<rect x="26" y="130" width="460" height="260" rx="40" fill="url(#mc-wd)" stroke="rgba(255,220,170,.35)" stroke-width="3"/>';
  for (let i = 0; i < 9; i++) o += '<path d="M30 ' + (146 + i * 28) + ' q 110 ' + (i % 2 ? 6 : -6) + ' 226 0 t 226 0" fill="none" stroke="rgba(25,10,0,.18)" stroke-width="2.2"/>';
  o += '<rect x="42" y="146" width="428" height="228" rx="28" fill="none" stroke="rgba(25,10,0,.55)" stroke-width="3"/>';
  const col = ['#2dd4bf', '#f59e0b', '#f472b6', '#818cf8', '#38bdf8', '#a3e635', '#f87171'];
  const stone = (x, y, r, c) => '<ellipse cx="' + (x + 3) + '" cy="' + (y + 5) + '" rx="' + r + '" ry="' + (r * .9) + '" fill="#000" opacity=".4"/><circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/><circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="url(#gl)" opacity=".001"/><ellipse cx="' + (x - r * .33) + '" cy="' + (y - r * .4) + '" rx="' + (r * .32) + '" ry="' + (r * .18) + '" transform="rotate(-40 ' + (x - r * .33) + ' ' + (y - r * .4) + ')" fill="#fff" opacity=".8"/><circle cx="' + (x + r * .4) + '" cy="' + (y + r * .4) + '" r="' + (r * .1) + '" fill="#fff" opacity=".4"/><circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="2"/>';
  const pit = (x, y, r, n, ci) => {
    let s = '<circle cx="' + (x + 2) + '" cy="' + (y + 3) + '" r="' + (r + 2) + '" fill="rgba(255,210,150,.3)"/><circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="url(#mc-bw)" stroke="rgba(0,0,0,.6)" stroke-width="3"/>';
    for (let i = 0; i < n; i++) { const a = i * 2.4 + ci, d = i ? 15 * Math.sqrt(i) * .9 : 0; s += stone(x + Math.cos(a) * d, y + Math.sin(a) * d, 11, col[(ci + i * 3) % 7]); }
    return s;
  };
  for (let i = 0; i < 6; i++) { o += pit(122 + i * 54, 218, 26, [4, 3, 5, 0, 4, 2][i], i); o += pit(122 + i * 54, 302, 26, [4, 4, 1, 6, 4, 3][i], i + 2); }
  o += '<ellipse cx="82" cy="260" rx="26" ry="84" fill="url(#mc-bw)" stroke="rgba(0,0,0,.6)" stroke-width="3"/><ellipse cx="430" cy="260" rx="26" ry="84" fill="url(#mc-bw)" stroke="rgba(0,0,0,.6)" stroke-width="3"/>';
  for (let i = 0; i < 7; i++) o += stone(430 + (i % 2 ? 8 : -8), 206 + i * 17, 10, col[(i * 2) % 7]);
  for (let i = 0; i < 5; i++) o += stone(82 + (i % 2 ? 7 : -7), 230 + i * 17, 10, col[(i * 3 + 1) % 7]);
  return o + '</svg>';
}

const G = {
  id: 'mancala', title: 'Mancala', tagline: 'Sow the seeds. Take the lead.',
  how: 'Pick one of your pits and sow its stones one by one, counter-clockwise, into the next pits and your own store. End in your store to move again. End in an empty pit on your side to capture the stones across from it. The game ends when a side is empty. Most stones in the store wins.',
  colors: ['#14b8a6', '#052e2b'], kind: 'turn', cat: 'classic', players: { min: 2, max: 2 }, modes: ['ai', 'local', 'party'],
  options: [
    { id: 'seeds', label: 'Seeds per pit', hint: 'More seeds make longer, wilder turns.', type: 'select', choices: [{ v: 3, label: '3' }, { v: 4, label: '4' }, { v: 5, label: '5' }, { v: 6, label: '6' }], default: 4 },
    { id: 'capture', label: 'Capture rule', hint: 'Ending in your own empty pit takes the stones across from it.', type: 'toggle', default: true }
  ],
  cover, mount,
  init(players, opts) {
    const n = opts && +opts.seeds >= 3 && +opts.seeds <= 6 ? Math.round(+opts.seeds) : 4, pits = Array(14).fill(n); pits[6] = 0; pits[13] = 0;
    return { pits, turn: 0, n: 0, mv: null, over: false, seeds: n, cap: !opts || opts.capture !== false, nm: players.slice(0, 2).map(p => String(p.name || 'Player')) };
  },
  action(s, p, a) {
    if (!a || s.over || p !== s.turn) return null;
    const k = a.k;
    if (!Number.isInteger(k) || k < 0 || k > 5 || !s.pits[p * 7 + k]) return null;
    const r = sowMove(s.pits, p, k, s.cap);
    s.n++; s.mv = { p, k, path: r.path, extra: r.extra, cap: r.cap, sweep: r.sweep };
    if (r.sweep) { s.over = true; s.mv.extra = false; } else if (!r.extra) s.turn = 1 - p;
    return s;
  },
  ai(s, p, diff, budget) { return aiMove(s, p, diff == null ? 3 : diff, budget); },
  result(s) {
    if (!s.over) return null;
    const a = s.pits[6], b = s.pits[13];
    if (a === b) return { winner: null, draw: true, text: 'Tied ' + a + ' to ' + b, scores: [a, b] };
    const w = a > b ? 0 : 1;
    return { winner: w, draw: false, text: s.nm[w] + ' wins ' + Math.max(a, b) + ' to ' + Math.min(a, b), scores: [a, b] };
  },
  core: { sowMove }
};
Arcade.register(G);
})();
