// Aura Wars: an Auralux-style swarm strategy game. Planets make lights; drag a circle round them and send them.
(function () {
'use strict';
const W = 900, H = 1200, DT = 1 / 30;
const CLAIM = 30, HP = 30, UP = [0, 40, 60], RATE = [0, .9, 1.6, 2.4], SPEED = 95, HIT = 9, TOTAL = 360;
const LEVELS = 100;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sunR = s => s.l >= 3 ? 52 : s.l === 2 ? 44 : 36;

function rng(seed) { let a = (seed >>> 0) || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- maps: every seat gets the same layout, turned round the middle ---------- */
function layout(seats, neutrals, seed) {
  const R = rng(seed), cx = W / 2, cy = H / 2;
  const turn = (p, k) => {
    if (seats === 2) return k ? [W - p[0], H - p[1]] : p;
    const a = k * 2 * Math.PI / seats, dx = (p[0] - cx) / (cx - 90), dy = (p[1] - cy) / (cy - 90);
    return [cx + (dx * Math.cos(a) - dy * Math.sin(a)) * (cx - 90), cy + (dx * Math.sin(a) + dy * Math.cos(a)) * (cy - 90)];
  };
  const home = seats === 2 ? [cx + (R() - .5) * 360, H - 130] : seats === 4 ? [130, H - 150] : [cx, H - 120];
  const suns = [], homes = [];
  for (let k = 0; k < seats; k++) { const p = turn(home, k); homes.push(suns.length); suns.push({ x: p[0], y: p[1] }); }
  const free = p => p[0] > 80 && p[0] < W - 80 && p[1] > 80 && p[1] < H - 80 && suns.every(s => Math.hypot(s.x - p[0], s.y - p[1]) > 150);
  let made = 0;
  for (let t = 0; t < 500 && made < neutrals; t++) {
    const p = [90 + R() * (W - 180), cy + R() * (cy - 90)], set = [];
    for (let k = 0; k < seats; k++) set.push(turn(p, k));
    if (set.every(free) && set.every((a, i) => set.every((b, j) => i === j || Math.hypot(a[0] - b[0], a[1] - b[1]) > 150))) { set.forEach(q => suns.push({ x: q[0], y: q[1] })); made++; }
  }
  if (R() < .6 && free([cx, cy])) suns.push({ x: cx, y: cy });
  return { suns: suns.map(s => ({ x: Math.round(s.x), y: Math.round(s.y), o: -1, l: 0, h: 0, u: 0, c: -1, a: 0 })), homes };
}

/* ---------- rules ---------- */
function create(n, active, cfg) {
  const seats = Math.max(2, active.length), m = layout(seats, cfg.neutrals, cfg.seed);
  const S = { t: 0, n, suns: m.suns, u: [], live: Array(n).fill(false), cap: Math.floor(TOTAL / seats), rate: cfg.rate || 1, boost: cfg.boost || [], limit: cfg.limit || 420, w: null, bot: Array(n).fill(0), seed: cfg.seed, k: 0 };
  active.forEach((p, i) => {
    const s = S.suns[m.homes[i]];
    s.o = p; s.l = 1; s.h = HP; S.live[p] = true;
    for (let j = 0; j < 24; j++) spawn(S, p, s);
  });
  return S;
}
function jitter(S) { S.k = (S.k + 1) % 100000; const a = S.k * 2.39996, r = 8 + (S.k * 37 % 46); return [Math.cos(a) * r, Math.sin(a) * r]; }
function spawn(S, p, s) {
  const j = jitter(S);
  // [x, y, owner, goal x, goal y, goal planet, vx, vy]
  S.u.push([s.x + j[0], s.y + j[1], p, s.x + j[0] * 1.7, s.y + j[1] * 1.7, -1, 0, 0]);
}
const countOf = (S, p) => { let c = 0; for (const u of S.u) if (u[2] === p) c++; return c; };

// move every light of player p inside the circle to (tx, ty); aiming at a planet feeds or attacks it
function order(S, p, a) {
  if (!a || a.k !== 'go' || S.w !== null || !S.live[p]) return false;
  const v = [a.x, a.y, a.r, a.tx, a.ty];
  if (!v.every(Number.isFinite) || a.r < 0 || a.r > 3000) return false;
  const tx = clamp(a.tx, 0, W), ty = clamp(a.ty, 0, H), part = clamp(Number.isFinite(a.part) ? a.part : 1, .05, 1);
  let target = -1;
  for (let i = 0; i < S.suns.length; i++) { const s = S.suns[i]; if (Math.hypot(s.x - tx, s.y - ty) < sunR(s) + 22) { target = i; break; } }
  const mine = S.u.filter(u => u[2] === p && (u[0] - a.x) ** 2 + (u[1] - a.y) ** 2 <= a.r * a.r);
  const take = Math.round(mine.length * part);
  if (!take) return false;
  for (let i = 0; i < take; i++) {
    const u = mine[i], j = jitter(S);
    if (target >= 0) { const s = S.suns[target]; u[3] = s.x + j[0] * .3; u[4] = s.y + j[1] * .3; }
    else { u[3] = tx + j[0] * .8; u[4] = ty + j[1] * .8; }
    u[5] = target;
  }
  return true;
}
// a light reaches the planet it was sent to: returns true when it is used up
function arrive(S, u, s) {
  const p = u[2];
  if (s.o === p) {
    if (s.h < HP) { s.h++; return true; }
    if (s.l < 3) { if (++s.u >= UP[s.l]) { s.l++; s.u = 0; s.a = S.t; } return true; }
    return false;
  }
  if (s.o >= 0) { s.u = 0; if (--s.h <= 0) { s.o = -1; s.l = 0; s.h = 0; s.c = -1; s.a = S.t; } return true; }
  if (s.c !== p && s.h > 0) { s.h--; return true; }
  s.c = p;
  if (++s.h >= CLAIM) { s.o = p; s.l = 1; s.h = HP; s.u = 0; s.a = S.t; }
  return true;
}
function advance(S, dt) {
  if (S.w !== null) return S;
  S.t += dt;
  const dead = new Set(), have = Array(S.n).fill(0);
  for (const u of S.u) have[u[2]]++;
  S.suns.forEach(s => {
    if (s.o < 0) return;
    s.p = (s.p || 0) + dt * RATE[s.l] * S.rate * (1 + (S.boost[s.o] || 0));
    while (s.p >= 1) { s.p -= 1; if (have[s.o] < S.cap) { spawn(S, s.o, s); have[s.o]++; } }
  });
  const cell = 24, grid = new Map();
  for (const u of S.u) {
    const dx = u[3] - u[0], dy = u[4] - u[1], d = Math.hypot(dx, dy);
    if (d > 3) { const v = Math.min(SPEED, d * 3 + 12); u[6] = dx / d * v; u[7] = dy / d * v; u[0] += u[6] * dt; u[1] += u[7] * dt; }
    else if (u[5] >= 0 && S.suns[u[5]].o === u[2] && S.suns[u[5]].l === 3 && S.suns[u[5]].h >= HP) { const s = S.suns[u[5]], j = jitter(S); u[3] = s.x + j[0] * 1.8; u[4] = s.y + j[1] * 1.8; u[5] = -1; }
    else { const j = jitter(S); u[3] += j[0] * .12; u[4] += j[1] * .12; u[6] *= .5; u[7] *= .5; }
    if (u[5] >= 0) { const s = S.suns[u[5]]; if (Math.hypot(s.x - u[0], s.y - u[1]) < sunR(s) * .8 && arrive(S, u, s)) { dead.add(u); continue; } }
    const key = (u[0] / cell | 0) + 64 * (u[1] / cell | 0);
    let g = grid.get(key); if (!g) grid.set(key, g = []); g.push(u);
  }
  // enemy lights that touch cancel each other, one for one
  for (const [key, g] of grid) for (const u of g) {
    if (dead.has(u)) continue;
    outer: for (const off of [0, 1, 63, 64, 65]) {
      const o = grid.get(key + off); if (!o) continue;
      for (const v of o) if (v[2] !== u[2] && !dead.has(v) && Math.abs(u[0] - v[0]) < HIT && Math.abs(u[1] - v[1]) < HIT) { dead.add(u); dead.add(v); break outer; }
    }
  }
  if (dead.size) S.u = S.u.filter(u => !dead.has(u));
  // who is still in it
  for (let p = 0; p < S.n; p++) if (S.live[p] && !S.suns.some(s => s.o === p) && countOf(S, p) < 1) S.live[p] = false;
  const left = S.live.map((v, i) => v ? i : -1).filter(i => i >= 0);
  if (left.length <= 1) S.w = left.length ? left[0] : -1;
  else if (S.t >= S.limit) {
    const score = p => S.suns.reduce((n, s) => n + (s.o === p ? s.l * 60 : 0), 0) + countOf(S, p);
    const best = left.slice().sort((a, b) => score(b) - score(a));
    S.w = score(best[0]) === score(best[1]) ? -1 : best[0];
  }
  return S;
}

/* ---------- computer player ---------- */
const BRAIN = [null, { every: 5, part: .45, slip: .6 }, { every: 3.4, part: .6, slip: .35 }, { every: 2.2, part: .75, slip: .15 }, { every: 1.4, part: .85, slip: .05 }, { every: .9, part: .95, slip: 0 }];
function think(S, p, diff) {
  const B = BRAIN[clamp(diff | 0 || 3, 1, 5)];
  if (S.w !== null || !S.live[p] || S.t < S.bot[p]) return null;
  S.bot[p] = S.t + B.every * (.8 + ((S.k * 13 + p * 7) % 10) / 25);
  const mine = S.u.filter(u => u[2] === p);
  if (mine.length < 8) return null;
  // the biggest group is the one around the planet or point with most lights nearby
  let from = null, most = 0;
  for (let i = 0; i < mine.length; i += Math.max(1, mine.length / 12 | 0)) {
    const a = mine[i]; let c = 0;
    for (const b of mine) if (Math.abs(a[0] - b[0]) < 110 && Math.abs(a[1] - b[1]) < 110) c++;
    if (c > most) { most = c; from = a; }
  }
  // full up, or far ahead: throw everything at the weakest enemy planet
  const theirs = S.u.length - mine.length;
  if (diff >= 2 && (mine.length > S.cap * .8 || mine.length > theirs * 1.8 + 30)) {
    let weak = null, w = 1e9;
    for (const s of S.suns) if (s.o >= 0 && s.o !== p) { const v = s.h + s.l * 15 + Math.hypot(s.x - mine[0][0], s.y - mine[0][1]) * .04; if (v < w) { w = v; weak = s; } }
    if (!weak) { const u = S.u.find(x => x[2] !== p); if (u) weak = { x: u[0], y: u[1] }; }
    if (weak) return { k: 'go', x: W / 2, y: H / 2, r: 3000, tx: weak.x, ty: weak.y, part: diff >= 4 ? .95 : .8 };
  }
  const send = most * B.part;
  let best = null, score = -1e9;
  for (const s of S.suns) {
    const d = Math.hypot(s.x - from[0], s.y - from[1]);
    let guard = 0;
    for (const u of S.u) if (u[2] !== p && Math.abs(u[0] - s.x) < 100 && Math.abs(u[1] - s.y) < 100) guard++;
    let v;
    if (s.o === p) {
      if (guard > 6) v = 120 + guard;                          // defend
      else if (s.h < HP) v = 55;
      else if (s.l < 3) v = send >= 14 ? 62 - s.l * 8 : -50;   // upgrade
      else continue;
    } else if (s.o < 0) v = 90 - (CLAIM - s.h) * .3 - guard + (send > CLAIM - s.h ? 25 : -20);
    else v = (send > s.h + guard + 6 ? 110 : 10) - s.h * .4 - guard - s.l * 4;
    v -= d * .07;
    if (B.slip) v += (((S.k + s.x * 7 + s.y) % 101) / 101 - .5) * 220 * B.slip;
    if (v > score) { score = v; best = s; }
  }
  // nobody left to take on a planet: hunt the stray lights
  if (!S.suns.some(s => s.o !== p)) best = null;
  const foe = S.u.find(u => u[2] !== p);
  const t = best || (foe ? { x: foe[0], y: foe[1] } : null);
  return t ? { k: 'go', x: from[0], y: from[1], r: 150, tx: t.x, ty: t.y, part: B.part } : null;
}

/* ---------- what the screen needs (small, for the network) ---------- */
function snapshot(S) {
  const u = new Array(S.u.length * 5);
  for (let i = 0, j = 0; i < S.u.length; i++) { const a = S.u[i]; u[j++] = a[0] | 0; u[j++] = a[1] | 0; u[j++] = a[6] | 0; u[j++] = a[7] | 0; u[j++] = a[2]; }
  return { t: Math.round(S.t * 100) / 100, n: S.n, u, w: S.w, live: S.live, limit: S.limit,
    suns: S.suns.map(s => [s.x, s.y, s.o, s.l, s.h, s.l && s.l < 3 ? Math.round(s.u / UP[s.l] * 100) : 0, s.c]) };
}

/* ---------- campaign ---------- */
function level(L) {
  L = clamp(L | 0, 1, LEVELS);
  const foes = L < 12 ? 1 : L < 25 ? (L % 4 === 0 ? 2 : 1) : L < 55 ? 1 + (L % 3 === 0 ? 1 : 0) + (L % 7 === 0 ? 1 : 0) : 1 + L % 3;
  const diff = clamp(1 + Math.floor((L - 1) / 17), 1, 5);
  const boost = L < 6 ? 0 : clamp((L - 40) / 200, 0, .25);
  return { L, foes, diff, neutrals: foes === 1 ? (L < 4 ? 2 : L < 10 ? 3 : 3 + (L * 7) % 4) : 2 + (L * 5) % 2, seed: 4000 + L * 131, boost };
}
function campaignState(L) {
  const c = level(L), n = c.foes + 1, boost = Array(n).fill(c.boost);
  boost[0] = L <= 3 ? .35 : 0;
  return create(n, [...Array(n).keys()], { neutrals: c.neutrals, seed: c.seed, boost, limit: 600 });
}

/* ---------- screen ---------- */
Arcade.css(`
.g-aura-wars{position:absolute;inset:0;overflow:hidden;background:#07080d;touch-action:none;user-select:none;-webkit-user-select:none}
.g-aura-wars canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.g-aura-wars .top{position:absolute;left:8px;right:8px;top:8px;display:flex;gap:6px;align-items:center;justify-content:space-between;pointer-events:none;color:#fff;font:700 13px/1.3 system-ui,sans-serif}
.g-aura-wars .top button{pointer-events:auto;min-height:40px;padding:0 14px;border-radius:10px;border:1px solid #333a4d;background:#12141d;color:#fff;font:700 13px system-ui,sans-serif}
.g-aura-wars .score{display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end}
.g-aura-wars .score i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px}
.g-aura-wars .tip{position:absolute;left:12px;right:12px;bottom:12px;text-align:center;color:#c9d0e4;font:600 14px system-ui,sans-serif;pointer-events:none}
.g-aura-wars .over{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(4,5,10,.75);padding:20px}
.g-aura-wars .card{width:100%;max-width:320px;display:grid;gap:10px;text-align:center;color:#fff;background:#12141d;border:1px solid #333a4d;border-radius:16px;padding:22px;font:600 14px system-ui,sans-serif}
.g-aura-wars .card h3{margin:0;font-size:24px}
`);

// shared view: draws snapshots and turns drags and taps into orders
function view(el, opt) {
  const root = document.createElement('div'); root.className = 'g-aura-wars';
  const cv = document.createElement('canvas'), top = document.createElement('div'), left = document.createElement('div'), score = document.createElement('div'), tip = document.createElement('div');
  top.className = 'top'; score.className = 'score'; tip.className = 'tip';
  tip.textContent = 'Drag a circle round your lights, then tap where to send them. Double tap sends all.';
  top.append(left, score); root.append(cv, top, tip); el.append(root);
  const g = cv.getContext('2d');
  let snap = null, at = 0, w = 0, h = 0, dpr = 1, sc = 1, ox = 0, oy = 0, flip = false, wide = false;
  let sel = null, drag = null, lastTap = { t: 0, x: 0, y: 0 }, ping = null, raf = 0, dead = false, sprites = [], labelled = '';
  const me = () => opt.me();
  const col = p => p < 0 ? '#5b6275' : opt.colors[p];
  function dot(c) {
    const s = document.createElement('canvas'); s.width = s.height = 24;
    const x = s.getContext('2d');
    x.fillStyle = c; x.globalAlpha = .25; x.beginPath(); x.arc(12, 12, 11, 0, 7); x.fill();
    x.globalAlpha = 1; x.beginPath(); x.arc(12, 12, 6, 0, 7); x.fill();
    x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.arc(12, 12, 2.4, 0, 7); x.fill();
    return s;
  }
  sprites = opt.colors.map(dot);
  function resize() {
    w = root.clientWidth; h = root.clientHeight; dpr = Math.min(1.5, window.devicePixelRatio || 1);
    cv.width = Math.max(2, w * dpr | 0); cv.height = Math.max(2, h * dpr | 0);
    wide = w > h * 1.1;                                    // turn the map on its side on wide screens
    const mw = wide ? H : W, mh = wide ? W : H;
    sc = Math.min(w / mw, (h - 64) / mh); ox = (w - mw * sc) / 2; oy = 48 + (h - 64 - mh * sc) / 2;
  }
  // map <-> screen; the player's own side is kept at the bottom (or left)
  const toScreen = (x, y) => { if (flip) { x = W - x; y = H - y; } return wide ? [ox + (H - y) * sc, oy + x * sc] : [ox + x * sc, oy + y * sc]; };
  const toMap = (px, py) => { let x = wide ? (py - oy) / sc : (px - ox) / sc, y = wide ? H - (px - ox) / sc : (py - oy) / sc; if (flip) { x = W - x; y = H - y; } return [x, y]; };
  const pos = e => { const r = root.getBoundingClientRect(); return toMap(e.clientX - r.left, e.clientY - r.top); };
  const inSel = (u, i) => sel && u[i + 4] === me() && (u[i] - sel.x) ** 2 + (u[i + 1] - sel.y) ** 2 <= sel.r * sel.r;
  root.addEventListener('pointerdown', e => {
    if (e.target !== cv || !snap || me() < 0 || e.button > 0) return;
    e.preventDefault(); const p = pos(e); drag = { x: p[0], y: p[1], r: 0, id: e.pointerId };
    try { cv.setPointerCapture(e.pointerId); } catch (x) {}
  });
  root.addEventListener('pointermove', e => { if (drag && e.pointerId === drag.id) { const p = pos(e); drag.r = Math.hypot(p[0] - drag.x, p[1] - drag.y); } });
  const release = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (e.type === 'pointercancel') return;
    if (d.r > 30) {                                        // a circle: select what is inside
      sel = { x: d.x, y: d.y, r: d.r };
      if (!has()) sel = null; else opt.sfx('tap');
      return;
    }
    const now = performance.now(), twice = now - lastTap.t < 350 && Math.hypot(d.x - lastTap.x, d.y - lastTap.y) < 60;
    lastTap = { t: now, x: d.x, y: d.y };
    if (twice) { go({ x: W / 2, y: H / 2, r: 3000 }, d.x, d.y); return; }
    if (sel) { go(sel, d.x, d.y); return; }
    for (const s of snap.suns) if (s[2] === me() && Math.hypot(s[0] - d.x, s[1] - d.y) < 80) { sel = { x: s[0], y: s[1], r: 110 }; opt.sfx('tap'); }
  };
  root.addEventListener('pointerup', release); root.addEventListener('pointercancel', release);
  const has = () => { const u = snap.u; for (let i = 0; i < u.length; i += 5) if (inSel(u, i)) return true; return false; };
  function go(from, tx, ty) {
    opt.send({ k: 'go', x: Math.round(from.x), y: Math.round(from.y), r: Math.round(from.r), tx: Math.round(tx), ty: Math.round(ty) });
    ping = { x: tx, y: ty, t: performance.now() }; sel = null; opt.sfx('whoosh'); tip.textContent = '';
  }
  function draw(now) {
    if (dead) return;
    raf = requestAnimationFrame(draw);
    if (!snap) return;
    flip = me() >= 0 && snap.home === true;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#07080d'; g.fillRect(0, 0, w, h);
    const late = Math.min(.12, (now - at) / 1000);
    for (const s of snap.suns) {
      const p = toScreen(s[0], s[1]), r = sunR({ l: s[3] }) * sc, c = col(s[2]);
      g.lineWidth = Math.max(1.5, 3 * sc);
      if (s[2] < 0) {
        g.strokeStyle = '#3a4052'; g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.stroke();
        if (s[4] > 0) { g.strokeStyle = col(s[6]); g.lineWidth = Math.max(2, 7 * sc); g.beginPath(); g.arc(p[0], p[1], r, -1.57, -1.57 + 6.283 * s[4] / CLAIM); g.stroke(); }
        continue;
      }
      g.fillStyle = c; g.globalAlpha = .22; g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.fill();
      g.globalAlpha = 1; g.beginPath(); g.arc(p[0], p[1], r * (.34 + .13 * s[3]), 0, 7); g.fill();
      g.strokeStyle = c;
      for (let k = 0; k < s[3]; k++) { g.beginPath(); g.arc(p[0], p[1], r - k * 5 * sc, 0, 7 * s[4] / HP); g.stroke(); }
      if (s[5] > 0) { g.strokeStyle = '#fff'; g.beginPath(); g.arc(p[0], p[1], r + 7 * sc, -1.57, -1.57 + 6.283 * s[5] / 100); g.stroke(); }
    }
    const u = snap.u, size = Math.max(7, 20 * sc), counts = Array(snap.n).fill(0);
    let picked = 0;
    for (let i = 0; i < u.length; i += 5) {
      const p = toScreen(u[i] + u[i + 2] * late, u[i + 1] + u[i + 3] * late);
      counts[u[i + 4]]++;
      g.drawImage(sprites[u[i + 4]], p[0] - size / 2, p[1] - size / 2, size, size);
      if (inSel(u, i)) { picked++; g.strokeStyle = '#fff'; g.lineWidth = 1; g.strokeRect(p[0] - size / 3, p[1] - size / 3, size / 1.5, size / 1.5); }
    }
    const ring = drag && drag.r > 30 ? drag : sel;
    if (ring) {
      const p = toScreen(ring.x, ring.y);
      g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.setLineDash([6, 6]); g.beginPath(); g.arc(p[0], p[1], ring.r * sc, 0, 7); g.stroke(); g.setLineDash([]);
      if (sel && !drag) { g.fillStyle = '#fff'; g.font = '700 14px system-ui,sans-serif'; g.textAlign = 'center'; g.fillText(picked + ' picked', p[0], p[1] - ring.r * sc - 8); }
    }
    if (ping && now - ping.t < 450) { const p = toScreen(ping.x, ping.y), k = (now - ping.t) / 450; g.strokeStyle = 'rgba(255,255,255,' + (1 - k) + ')'; g.lineWidth = 2; g.beginPath(); g.arc(p[0], p[1], 8 + k * 26, 0, 7); g.stroke(); }
    const text = counts.join(',');
    if (text !== labelled) {
      labelled = text; score.textContent = '';
      for (let p = 0; p < snap.n; p++) {
        if (!snap.live[p] && !counts[p]) continue;
        const e = document.createElement('span'), i = document.createElement('i'); i.style.background = opt.colors[p];
        e.append(i, document.createTextNode((p === me() ? 'You ' : opt.name(p) + ' ') + counts[p])); score.append(e);
      }
    }
  }
  resize(); raf = requestAnimationFrame(draw);
  return {
    root, left, tip, resize,
    push(s) { snap = s; at = performance.now(); },
    destroy() { dead = true; cancelAnimationFrame(raf); root.remove(); }
  };
}

// online and vs computer: the host runs the rules, this only draws
function mount(el, ctx) {
  let sound = null;
  const v = view(el, { me: () => ctx.me, colors: ctx.players.map(p => p.color), name: p => ctx.name(p), sfx: n => ctx.sfx(n), send: a => ctx.send(a) });
  ctx.onState(s => {
    const owners = s.suns.map(x => x[2]).join();
    if (sound !== null && owners !== sound) ctx.sfx('pop');
    sound = owners; v.push(s);
  });
  ctx.onResize(v.resize);
  return v;
}

// 100 levels against the computer, run on this device
function campaign(el, ctx) {
  const UI = Arcade.ui;
  const holder = document.createElement('div'); holder.style.cssText = 'position:absolute;inset:0';
  el.append(holder);
  const COLORS = ['#4fc3ff', '#ff6b5e', '#ffd23f', '#7ee081'];
  let v = null, S = null, timer = 0, L = 0, how = null;
  const map = UI.levelSelect(holder, { count: LEVELS, save: ctx.save, title: 'Aura Wars', onPick: start });
  function stop() { clearInterval(timer); timer = 0; if (v) v.destroy(); v = null; }
  function back() { stop(); holder.style.display = ''; map.refresh(); }
  function start(n) {
    stop(); L = n; holder.style.display = 'none';
    const c = level(n); S = campaignState(n);
    v = view(el, { me: () => 0, colors: COLORS, name: () => 'Rival', sfx: x => ctx.sfx(x), send: a => { order(S, 0, a); } });
    const btn = document.createElement('button'); btn.textContent = 'Level ' + n + '  ·  Levels'; btn.onclick = back; v.left.append(btn);
    if (n > 3) v.tip.textContent = '';
    let last = performance.now(), acc = 0, owners = '';
    timer = setInterval(() => {
      const now = performance.now(); acc += Math.min(.1, (now - last) / 1000); last = now;
      if (document.hidden || (how && holder.parentNode && el.querySelector('.howto'))) { acc = 0; return; }
      while (acc >= DT) {
        for (let p = 1; p < S.n; p++) { const a = think(S, p, c.diff); if (a) order(S, p, a); }
        advance(S, DT); acc -= DT;
      }
      const o = S.suns.map(x => x.o).join(); if (owners && o !== owners) ctx.sfx('pop'); owners = o;
      v.push(snapshot(S));
      if (S.w !== null) finish();
    }, 1000 / 30);
    v.push(snapshot(S));
  }
  function finish() {
    clearInterval(timer); timer = 0;
    const won = S.w === 0, secs = Math.round(S.t), stars = !won ? 0 : secs < 120 ? 3 : secs < 240 ? 2 : 1;
    if (won) { map.complete(L, stars); const best = ctx.best.get() | 0; if (L > best) ctx.best.set(L); }
    ctx.sfx(won ? 'win' : 'lose');
    const o = document.createElement('div'); o.className = 'over';
    const card = document.createElement('div'); card.className = 'card'; o.append(card);
    const h = document.createElement('h3'); h.textContent = won ? 'Level ' + L + ' won' : 'Overrun';
    const p = document.createElement('div'); p.textContent = won ? secs + ' seconds · ' + stars + (stars === 1 ? ' star' : ' stars') : 'Take empty planets early, then upgrade.';
    card.append(h, p);
    const add = (label, fn) => { const b = document.createElement('button'); b.className = 'btn'; b.textContent = label; b.onclick = fn; card.append(b); };
    if (won && L < LEVELS) add('Next level', () => start(L + 1));
    add(won ? 'Replay' : 'Try again', () => start(L)); add('Levels', back);
    v.root.append(o);
  }
  how = UI.howTo(el, { title: 'How to play', key: 'aura-wars', steps: ['Your planets keep making lights.', 'Drag a circle round some lights, then tap where to send them. Double tap sends everything.', 'Send lights into an empty ring to claim it, or into your own planet to upgrade it.', 'Enemy lights cancel yours one for one. Take every planet.'] });
  ctx.onResize(() => { if (v) v.resize(); });
  return { destroy() { stop(); if (how) how.close(); map.destroy(); holder.remove(); }, start, state: () => S };
}

function cover() {
  let dots = '';
  const R = rng(7), cloud = (cx, cy, rx, c, n) => { for (let i = 0; i < n; i++) { const a = R() * 6.283, r = rx * (.55 + R() * .6); dots += `<circle cx="${(cx + Math.cos(a) * r).toFixed(0)}" cy="${(cy + Math.sin(a) * r).toFixed(0)}" r="7" fill="${c}"/>`; } };
  cloud(160, 360, 100, '#4fc3ff', 46); cloud(372, 150, 90, '#ff6b5e', 38);
  for (let i = 0; i < 20; i++) { const t = i / 20; dots += `<circle cx="${(190 + t * 140 + (R() - .5) * 44).toFixed(0)}" cy="${(330 - t * 140 + (R() - .5) * 44).toFixed(0)}" r="7" fill="${i < 13 ? '#4fc3ff' : '#ff6b5e'}"/>`; }
  const sun = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity=".25"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="8"/><circle cx="${x}" cy="${y}" r="${r * .55}" fill="${c}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#07080d"/>${sun(160, 360, 66, '#4fc3ff')}${sun(372, 150, 58, '#ff6b5e')}<circle cx="130" cy="120" r="40" fill="none" stroke="#3a4052" stroke-width="8"/><circle cx="400" cy="400" r="40" fill="none" stroke="#3a4052" stroke-width="8"/>${dots}</svg>`;
}

Arcade.register({
  id: 'aura-wars',
  title: 'Aura Wars',
  tagline: 'Swarm of lights. Take every planet.',
  how: 'Your planets make lights. Drag a circle round them, then tap where to send them. Claim empty rings, upgrade your planets and wipe out the other colors.',
  colors: ['#2b8fd6', '#0a1020'],
  cat: 'arcade',
  kind: 'realtime',
  players: { min: 2, max: 4 },
  modes: ['ai', 'party'],
  options: [
    { id: 'rivals', label: 'Computer rivals', hint: 'When playing vs computer', type: 'select', choices: [{ v: 1, label: '1' }, { v: 2, label: '2' }, { v: 3, label: '3' }], default: 1 },
    { id: 'size', label: 'Map', type: 'select', choices: [{ v: 2, label: 'Small' }, { v: 4, label: 'Medium' }, { v: 6, label: 'Large' }], default: 4 },
    { id: 'speed', label: 'Light speed', hint: 'How fast planets make lights', type: 'select', choices: [{ v: 1, label: 'Calm' }, { v: 1.5, label: 'Normal' }, { v: 2.2, label: 'Frantic' }], default: 1.5 }
  ],
  cover,
  mount,
  campaign,
  campaignLabel: '100 levels',
  init(players, opts) {
    opts = opts || {};
    const rivals = opts.rivals || 1;
    let bots = 0;
    const active = [];
    players.forEach((p, i) => { if (p.bot && /^b\d/.test(p.id) && ++bots > rivals) return; active.push(i); });
    const per = active.length > 2 ? Math.max(1, Math.round((opts.size || 4) / 2)) : (opts.size || 4);
    return create(players.length, active, { neutrals: per, seed: 1 + Math.floor(Math.random() * 1e6), rate: opts.speed || 1.5 });
  },
  action(s, p, a) { return order(s, p, a) ? s : null; },
  tick(s, dt) { advance(s, Math.min(.05, dt)); },
  ai(s, p, diff) { return think(s, p, diff); },
  redact(s) { return snapshot(s); },
  result(s) {
    if (s.w === null) return null;
    return { winner: s.w < 0 ? null : s.w, draw: s.w < 0, text: s.w < 0 ? 'Nobody came out ahead' : 'Planets taken in ' + Math.round(s.t) + ' seconds' };
  },
  sim: { create, order, advance, think, snapshot, layout, level, campaignState, LEVELS, TOTAL }
});
})();
