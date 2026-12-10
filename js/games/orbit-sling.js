/* Orbit Sling: your shape circles an anchor. Tap to let go and it flies straight on, tangent to the circle.
   Land inside the next ring and it starts circling there. Reach the goal. 60 hand-tuned levels and an endless chain.
   Pure geometry on a fixed 60 Hz step (G.sim): the same release frame always gives the same flight, and the tests
   search every level for a route where each release has at least a tenth of a second to hit. */
(function(){
  'use strict';
  const VW = 360, VH = 640, DT = 1 / 60, TAU = Math.PI * 2;
  const V = 230, SHIP = 5, FLYMAX = 270, WY = 74;       // flight speed, ship radius, longest flight, world offset on screen
  const LEVELS = 60;
  const INK = '#1a1a1a', PAPER = '#faf8f3', MUTE = '#6f6b63';
  function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* ---------- the sixty levels ---------- */
  // Twelve hand-drawn layouts, each played in five forms: plain, mirrored and quicker, stretched with hazards,
  // tight rings turning the other way, and one sliding anchor. x, y, ring radius; the last anchor is the goal.
  const BASES = [
    { name: 'Ladder', a: [[180, 500, 48], [110, 370, 44], [250, 250, 44], [180, 110, 48]], hz: [[180, 310, 16]], mv: 1 },
    { name: 'Zigzag', a: [[70, 490, 46], [290, 410, 44], [70, 310, 44], [290, 210, 44], [180, 90, 50]], hz: [[180, 360, 14], [180, 160, 14]], mv: 2 },
    { name: 'Long jump', a: [[180, 510, 54], [180, 310, 44], [180, 100, 52]], hz: [[110, 410, 20], [250, 210, 20]], mv: 1 },
    { name: 'Triangle', a: [[100, 500, 44], [260, 500, 44], [180, 360, 42], [100, 220, 42], [260, 220, 42], [180, 90, 48]], hz: [[180, 520, 14]], mv: 2 },
    { name: 'Staircase', a: [[60, 500, 44], [140, 400, 40], [220, 310, 40], [290, 210, 40], [200, 100, 46]], hz: [[230, 410, 14]], mv: 3 },
    { name: 'Slalom', a: [[90, 500, 44], [270, 420, 42], [90, 330, 42], [270, 240, 42], [90, 150, 42], [210, 70, 48]], hz: [[180, 460, 22], [180, 280, 22], [150, 110, 18]], mv: 3 },
    { name: 'Cluster', a: [[180, 510, 42], [110, 430, 34], [250, 400, 34], [180, 320, 34], [110, 230, 34], [250, 200, 34], [180, 100, 46]], hz: [[180, 450, 16], [180, 230, 16]], mv: 3 },
    { name: 'Wide swing', a: [[60, 500, 46], [300, 400, 46], [60, 300, 46], [300, 200, 46], [160, 90, 50]], hz: [[180, 450, 18], [180, 250, 18]], mv: 2 },
    { name: 'Diamond', a: [[180, 510, 46], [70, 390, 40], [290, 390, 40], [180, 270, 40], [70, 150, 40], [290, 150, 40], [180, 60, 46]], hz: [[180, 390, 16], [180, 150, 16]], mv: 3 },
    { name: 'Gates', a: [[90, 500, 44], [270, 430, 40], [90, 340, 40], [270, 250, 40], [90, 160, 40], [200, 70, 48]], hz: [[180, 470, 24], [180, 300, 24], [180, 120, 20]], mv: 4 },
    { name: 'Stepping stones', a: [[180, 510, 40], [90, 430, 30], [270, 430, 30], [180, 340, 30], [90, 250, 30], [270, 250, 30], [180, 160, 30], [180, 70, 42]], hz: [[180, 430, 16], [180, 250, 16]], mv: 3 },
    { name: 'Finale', a: [[60, 520, 44], [300, 470, 38], [80, 370, 36], [290, 310, 36], [80, 230, 36], [290, 160, 36], [180, 70, 46]], hz: [[180, 420, 22], [190, 270, 22], [180, 110, 16]], mv: 3 }
  ];
  const FORM = [
    { w: 2.2, rs: 1, sc: 1, mirror: false, hz: false, dir: 1, mv: false },
    { w: 2.5, rs: 1, sc: 1, mirror: true, hz: false, dir: 1, mv: false },
    { w: 2.6, rs: .92, sc: 1.06, mirror: false, hz: true, dir: 1, mv: false },
    { w: 3.0, rs: .86, sc: 1, mirror: true, hz: true, dir: -1, mv: false },
    { w: 2.8, rs: .9, sc: 1.03, mirror: false, hz: true, dir: 1, mv: true }
  ];
  const aimFor = n => n <= 10 ? 230 : n <= 30 ? 150 : 95;
  function levelDef(n){
    const B = BASES[Math.floor((n - 1) / 5)], F = FORM[(n - 1) % 5];
    const mapP = (x, y) => { x = 180 + (F.mirror ? 180 - x : x - 180) * F.sc; y = 300 + (y - 300) * F.sc; return [Math.max(36, Math.min(324, x)), Math.max(40, Math.min(530, y))]; };
    const anchors = B.a.map((q, i) => { const p = mapP(q[0], q[1]); return { x: p[0], y: p[1], r: Math.max(24, q[2] * F.rs), w: F.w, goal: i === B.a.length - 1, mv: null, per: 240, ph: 0 }; });
    if (F.mv) { const m = anchors[B.mv]; m.mv = [B.mv % 2 ? 34 : 0, B.mv % 2 ? 0 : 30]; m.per = 240; m.ph = n * .7; }
    const hazards = F.hz ? B.hz.map(q => { const p = mapP(q[0], q[1]); return { x: p[0], y: p[1], r: q[2] * (F.rs > .9 ? 1 : 1.0), mv: null }; }) : [];
    return { name: B.name, anchors, hazards, dir: F.dir, aim: aimFor(n) };
  }

  /* ---------- rules ---------- */
  // a.per is in frames, t in frames below
  function posOf(a, tf){ if (!a.mv) return a; const q = Math.sin(tf * TAU / a.per + a.ph); return { x: a.x + a.mv[0] * q, y: a.y + a.mv[1] * q }; }
  function fromDef(def, extra){
    const s = Object.assign({ anchors: def.anchors, hazards: def.hazards, aim: def.aim, cur: 0, dir: def.dir, ang: -Math.PI / 2, phase: 'orbit', tf: 0, x: 0, y: 0, vx: 0, vy: 0, fly: 0, leaving: -1, hops: 0, taps: 0, why: '', endless: false, goal: def.anchors.findIndex(a => a.goal) }, extra || {});
    place(s);
    return s;
  }
  function place(s){ const a = s.anchors[s.cur], p = posOf(a, s.tf); s.x = p.x + Math.cos(s.ang) * a.r; s.y = p.y + Math.sin(s.ang) * a.r; }
  const create = n => { const s = fromDef(levelDef(n), { level: n }); return s; };

  function release(s){
    if (s.phase !== 'orbit') return false;
    s.taps++;
    s.vx = -Math.sin(s.ang) * s.dir * V * DT; s.vy = Math.cos(s.ang) * s.dir * V * DT;
    s.phase = 'fly'; s.fly = 0; s.leaving = s.cur;
    return true;
  }
  // returns 'capture', 'win', 'die' or ''
  function step(s){
    let ev = '';
    if (s.phase === 'orbit') {
      const a = s.anchors[s.cur]; s.ang += s.dir * a.w * DT * (s.spin || 1); place(s);
    } else if (s.phase === 'fly') {
      s.x += s.vx; s.y += s.vy; s.fly += V * DT;
      for (let i = 0; i < s.anchors.length; i++) {
        const a = s.anchors[i];
        if (Math.abs(a.y - s.y) > 360) continue;
        const p = posOf(a, s.tf), d = Math.hypot(s.x - p.x, s.y - p.y);
        if (i === s.leaving) { if (d > a.r + 6) s.leaving = -1; continue; }
        if (d <= a.r) {
          s.cur = i; s.ang = Math.atan2(s.y - p.y, s.x - p.x);
          const cr = (s.x - p.x) * s.vy - (s.y - p.y) * s.vx; s.dir = cr >= 0 ? 1 : -1;
          s.hops++; s.phase = 'orbit'; place(s);
          if (a.goal) { s.phase = 'won'; ev = 'win'; } else ev = 'capture';
          if (s.onCapture) s.onCapture(s, i);
          break;
        }
      }
      if (s.phase === 'fly') {
        for (const h of s.hazards) { const p = posOf(h, s.tf); if (Math.hypot(s.x - p.x, s.y - p.y) <= h.r + SHIP) { s.phase = 'dead'; s.why = 'Hit a hazard'; ev = 'die'; break; } }
        if (s.phase === 'fly' && s.fly > FLYMAX) { s.phase = 'dead'; s.why = 'Lost in space'; ev = 'die'; }
        if (s.phase === 'fly' && !s.endless && (s.x < -40 || s.x > VW + 40 || s.y < -40 || s.y > 600)) { s.phase = 'dead'; s.why = 'Left the page'; ev = 'die'; }
        if (s.phase === 'fly' && s.endless && (s.x < -90 || s.x > VW + 90)) { s.phase = 'dead'; s.why = 'Left the page'; ev = 'die'; }
      }
    }
    s.tf++;
    return ev;
  }

  /* ---------- solving (tests and the endless builder) ---------- */
  const fork = s => Object.assign({}, s, { onCapture: null });
  // flights from every release frame of the current orbit; returns runs [{ idx, from, len }] with idx -1 for a miss
  function windows(s, maxK, stride){
    const a = s.anchors[s.cur], period = Math.ceil(TAU / (a.w * DT)), out = [], states = [], gap = stride || 1;
    for (let k = 0; k < Math.min(maxK || period, period); k += gap) {
      const f = fork(s); for (let i = 0; i < k; i++) step(f);
      if (!release(f)) break;
      let res = -1, g = 0;
      while (g++ < 260) { const e = step(f); if (e === 'capture' || e === 'win') { res = f.cur; break; } if (e === 'die') break; }
      states.push({ idx: res, k, f: res >= 0 ? f : null });
      const last = out[out.length - 1];
      if (last && last.idx === res) last.len += gap; else out.push({ idx: res, from: k, len: gap });
    }
    return { runs: out, states, period };
  }
  // is there a chain of releases to the goal where each has a window of at least minLen frames? returns { route, minWindow } or null
  function solve(s0, minLen){
    const start = fork(s0); const seen = new Set(), queue = [{ s: start, route: [], minW: 999 }]; let n = 0;
    while (queue.length && n++ < 900) {
      const q = queue.shift(), w = windows(q.s);
      for (const r of w.runs) {
        if (r.idx < 0 || r.len < minLen) continue;
        const k = r.from + Math.floor(r.len / 2), st = w.states.find(z => z.k === k);
        if (!st || !st.f) continue;
        const nxt = st.f, route = q.route.concat([{ from: q.s.cur, to: r.idx, len: r.len }]), minW = Math.min(q.minW, r.len);
        if (nxt.phase === 'won' || nxt.anchors[nxt.cur].goal) return { route, minWindow: minW };
        const key = r.idx + '|' + nxt.dir + '|' + (nxt.anchors.some(a => a.mv) ? Math.floor((nxt.tf % 240) / 20) : 0);
        if (seen.has(key)) continue; seen.add(key);
        nxt.phase = 'orbit';
        queue.push({ s: nxt, route, minW });
      }
    }
    return null;
  }

  /* ---------- the endless chain ---------- */
  function createEndless(seed){
    const r = rng(seed);
    const first = { x: 180, y: 420, r: 46, w: 2.2, goal: false, mv: null, per: 240, ph: 0 };
    const s = fromDef({ anchors: [first], hazards: [], dir: 1, aim: 110 }, { endless: true, r, level: 0, best: 0, score: 0 });
    while (s.anchors.length < 4) grow(s);
    s.onCapture = (st, i) => { st.score = st.hops; while (st.anchors.length < i + 4) grow(st); };
    return s;
  }
  function grow(s){
    const n = s.anchors.length, prev = s.anchors[n - 1], r = s.r, hop = n;
    for (let tries = 0; tries < 40; tries++) {
      const ang = -Math.PI / 2 + (r() * 2 - 1) * (.55 + Math.min(.5, hop * .01)), dist = 135 + Math.min(95, hop * 2.2) + r() * 30;
      const x = prev.x + Math.cos(ang) * dist, y = prev.y + Math.sin(ang) * dist;
      if (x < 50 || x > VW - 50) continue;
      const a = { x, y, r: Math.max(26, 44 - hop * .35 - r() * 6), w: 2 + r() * 1.2, goal: false, mv: null, per: 240, ph: 0 };
      const hz = [];
      if (hop > 3 && r() < Math.min(.7, .15 + hop * .02)) {
        const mx = (prev.x + x) / 2, my = (prev.y + y) / 2, nx = -(y - prev.y) / dist, ny = (x - prev.x) / dist, off = (r() < .5 ? -1 : 1) * (30 + r() * 30);
        hz.push({ x: mx + nx * off, y: my + ny * off, r: 14 + r() * 8, mv: null });
      }
      // a quick check: from the previous anchor, in both turning directions, some release lands in the new ring with 6 free frames
      const base = Math.max(0, n - 5), test = { anchors: s.anchors.slice(base).concat([a]), hazards: s.hazards.filter(h => Math.abs(h.y - prev.y) < 420).concat(hz), cur: n - 1 - base, phase: 'orbit', tf: 0, ang: 0, dir: 1, x: 0, y: 0, vx: 0, vy: 0, fly: 0, leaving: -1, taps: 0, hops: 0, endless: true };
      let ok = true;
      for (const d of [1, -1]) { test.dir = d; place(test); const w = windows(test, 0, 2); if (!w.runs.some(q => q.idx === n - base && q.len >= 6)) { ok = false; break; } }
      if (!ok) continue;
      s.anchors.push(a); for (const h of hz) s.hazards.push(h);
      return a;
    }
    const a = { x: Math.max(60, Math.min(300, prev.x)), y: prev.y - 140, r: 40, w: 2, goal: false, mv: null, per: 240, ph: 0 };
    s.anchors.push(a); return a;
  }
  const stars = s => s.attempts <= 1 ? 3 : s.attempts <= 3 ? 2 : 1;

  /* ---------- drawing ---------- */
  function draw(g, s, v){
    g.fillStyle = PAPER; g.fillRect(0, 0, VW, VH);
    const cam = s.endless ? v.cam : 0;
    g.save(); g.translate(0, WY + cam);
    // faint grid dots
    g.fillStyle = '#e4dfd2'; for (let y = -600; y < 700; y += 40) for (let x = 20; x < VW; x += 40) g.fillRect(x, y - (cam % 40), 2, 2);
    g.lineCap = 'round';
    s.anchors.forEach((a, i) => {
      const p = posOf(a, s.tf);
      if (p.y + WY + cam < -60 || p.y + WY + cam > VH + 60) return;
      const cur = i === s.cur && s.phase === 'orbit';
      g.strokeStyle = cur ? INK : '#bdb6a5'; g.lineWidth = cur ? 2 : 1.4; g.setLineDash(cur ? [] : [4, 5]); g.beginPath(); g.arc(p.x, p.y, a.r, 0, 7); g.stroke(); g.setLineDash([]);
      if (a.goal) { g.fillStyle = '#4d8a5c'; g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); g.arc(p.x, p.y, 15, 0, 7); g.fill(); g.stroke(); g.fillStyle = PAPER; g.beginPath(); g.arc(p.x, p.y, 6, 0, 7); g.fill(); g.strokeStyle = '#4d8a5c'; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y, a.r, 0, 7); g.stroke(); }
      else { g.fillStyle = cur ? INK : '#fff'; g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); g.arc(p.x, p.y, 9, 0, 7); g.fill(); g.stroke(); }
    });
    for (const h of s.hazards) {
      const p = posOf(h, s.tf); if (p.y + WY + cam < -60 || p.y + WY + cam > VH + 60) continue;
      g.fillStyle = INK; for (let k = 0; k < 10; k++) { const an = k / 10 * TAU, c = Math.cos(an), d = Math.sin(an); g.beginPath(); g.moveTo(p.x + c * (h.r - 2) - d * 4, p.y + d * (h.r - 2) + c * 4); g.lineTo(p.x + c * (h.r + 6), p.y + d * (h.r + 6)); g.lineTo(p.x + c * (h.r - 2) + d * 4, p.y + d * (h.r - 2) - c * 4); g.fill(); }
      g.beginPath(); g.arc(p.x, p.y, h.r, 0, 7); g.fill(); g.fillStyle = PAPER; g.beginPath(); g.arc(p.x, p.y, 3, 0, 7); g.fill();
    }
    // the aim line: dots along the tangent while orbiting
    if (s.phase === 'orbit' && !v.hideAim) {
      const L = s.aim, dx = -Math.sin(s.ang) * s.dir, dy = Math.cos(s.ang) * s.dir;
      g.fillStyle = INK; for (let d = 14; d < L; d += 12) { g.globalAlpha = 1 - d / L * .8; g.beginPath(); g.arc(s.x + dx * d, s.y + dy * d, 1.8, 0, 7); g.fill(); } g.globalAlpha = 1;
    }
    // trail
    g.strokeStyle = INK; g.lineWidth = 1.5;
    for (let i = 1; i < v.trail.length; i++) { g.globalAlpha = i / v.trail.length * .55; g.beginPath(); g.moveTo(v.trail[i - 1][0], v.trail[i - 1][1]); g.lineTo(v.trail[i][0], v.trail[i][1]); g.stroke(); }
    g.globalAlpha = 1;
    // the ship: a small square turned along its heading
    if (s.phase !== 'dead' || v.deadT < .08) {
      const head = s.phase === 'fly' ? Math.atan2(s.vy, s.vx) : s.ang + s.dir * Math.PI / 2;
      g.save(); g.translate(s.x, s.y); g.rotate(head);
      g.fillStyle = '#d67d2c'; g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -7); g.lineTo(-6, 7); g.closePath(); g.fill(); g.stroke(); g.restore();
    }
    for (const q of v.bits) { g.globalAlpha = Math.max(0, 1 - q.t / .7); g.fillStyle = '#d67d2c'; g.strokeStyle = INK; g.lineWidth = 1.2; g.fillRect(q.x - 4, q.y - 4, 8, 8); g.strokeRect(q.x - 4, q.y - 4, 8, 8); }
    g.globalAlpha = 1;
    for (const p of v.pops) { g.globalAlpha = Math.max(0, 1 - p.t / .3); g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, 8 + p.t * 90, 0, 7); g.stroke(); }
    g.globalAlpha = 1;
    g.restore();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = INK; g.font = '700 22px Georgia, serif';
    g.fillText(s.endless ? String(s.score) : 'Level ' + s.level + ' ' + (v.name || ''), VW / 2, 34);
    g.fillStyle = MUTE; g.font = '13px system-ui, sans-serif';
    g.fillText(s.endless ? 'hops' : 'Taps ' + s.taps + '   Attempt ' + (s.attempts || 1), VW / 2, 58);
    if (!s.taps && s.phase === 'orbit') { g.fillStyle = MUTE; g.font = '15px system-ui, sans-serif'; g.fillText('Tap to let go', VW / 2, 94); }
  }

  const CSS = `.g-orbit-sling{touch-action:none;cursor:pointer}.g-orbit-sling .kit-stage{padding:0}.os-endless{margin:6px 12px 0;min-height:40px}`;

  function preview(n){
    const d = levelDef(n); let r = '<svg viewBox="0 0 360 580" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="360" height="580" fill="#faf8f3"/>';
    d.hazards.forEach(h => { r += `<circle cx="${h.x}" cy="${h.y + 10}" r="${h.r + 6}" fill="#1a1a1a"/>`; });
    d.anchors.forEach((a, i) => { r += `<circle cx="${a.x}" cy="${a.y + 10}" r="${a.r}" fill="none" stroke="#bdb6a5" stroke-width="6"/><circle cx="${a.x}" cy="${a.y + 10}" r="${a.goal ? 28 : 20}" fill="${a.goal ? '#4d8a5c' : i ? '#fff' : '#d67d2c'}" stroke="#1a1a1a" stroke-width="9"/>`; });
    return r + '</svg>';
  }

  function mount(el, ctx){
    const O = ctx.opts || {}, SPIN = { slow: .8, fast: 1.2 }[O.spin] || 1;
    if (O.sound === false) ctx = Object.assign({}, ctx, { sfx(){} });
    const A = window.Arcade, kit = A.kit;
    const k = kit.frame(el); k.root.classList.add('g-orbit-sling'); k.root.style.display = 'none';
    let s = create(1), raf = 0, last = performance.now(), acc = 0, rep = null, reported = false, endT = 0, menu = null, attempts = 1;
    const v = { trail: [], bits: [], pops: [], cam: 0, deadT: 0, name: '', hideAim: O.aim === false };
    if (typeof window !== 'undefined') { window.__pl = window.__pl || {}; window.__pl['orbit-sling'] = () => s; }   // read-only hook for the visual checks
    const how = A.ui.howTo(el, { title: 'Orbit Sling', key: 'orbit-sling', steps: ['Your shape circles an anchor. Tap or press space to let go. It flies straight, the way it was moving.', 'Fly into the next ring and it starts circling there. Reach the green goal.', 'Dark spiked circles end the flight, and so does flying too far. Clear a level on the first try for three stars.'] });
    const best = () => ctx.save.get('endless', 0) || 0;
    const hud = () => { if (s.endless) k.stats([['Hops', s.score], ['Best', Math.max(best(), s.score)]]); else k.stats([['Level', s.level], ['Stars', (menu ? menu.starsOf(s.level) : 0) + ' of 3'], ['Taps', s.taps]]); };
    function begin(n, endless){
      if (rep) rep.close(); rep = null; reported = false; endT = 0;
      if (endless) { s = createEndless((Math.random() * 4e9) >>> 0); s.attempts = 1; attempts = 1; v.name = ''; }
      else { s = create(n); s.attempts = attempts; v.name = levelDef(n).name; }
      s.spin = SPIN;
      v.trail = []; v.bits = []; v.pops = []; v.cam = s.endless ? -(s.y - 360) + 0 : 0; v.deadT = 0;
      if (menu) menu.el.style.display = 'none';
      k.root.style.display = ''; hud(); cv.redraw();
    }
    const start = n => { attempts = 1; begin(n); };
    const retry = () => { if (s.endless) begin(0, true); else { attempts++; begin(s.level); } };
    function toMenu(){ if (rep) rep.close(); rep = null; k.root.style.display = 'none'; menu.el.style.display = ''; menu.refresh(); }
    const cv = kit.canvas(k.stage, (g, w, h) => { g.save(); g.scale(w / VW, h / VH); draw(g, s, v); g.restore(); }, VW / VH);
    function press(){
      if (s.phase === 'dead') { if (endT > .45) retry(); return; }
      if (s.phase === 'orbit' && release(s)) { ctx.sfx('whoosh'); }
    }
    cv.el.addEventListener('pointerdown', e => { e.preventDefault(); press(); });
    const unkeys = kit.keys((key, down) => { if (down && (key === ' ' || key === 'Enter' || key === 'ArrowUp')) press(); });
    k.buttons([{ label: 'Levels', onClick: toMenu }, { label: 'Restart', onClick: () => { if (s.endless) begin(0, true); else { attempts++; begin(s.level); } } }, { label: 'Help', onClick: () => how.show() }]);
    menu = A.ui.levelSelect(el, { count: LEVELS, save: ctx.save, cols: 5, title: 'Orbit Sling', preview, onPick: start });
    const eb = document.createElement('button'); eb.type = 'button'; eb.className = 'btn sm os-endless'; eb.textContent = 'Endless chain, best ' + best();
    eb.onclick = () => { A.sfx('tap'); begin(0, true); };
    menu.el.insertBefore(eb, menu.el.querySelector('.ls-tabs'));
    function finish(){
      reported = true;
      if (!s.endless) {
        const won = s.phase === 'won', st = won ? stars(s) : 0;
        if (won) { menu.complete(s.level, st); hud(); }
        rep = A.ui.report(el, won
          ? { title: 'Level ' + s.level + ' done, ' + st + (st === 1 ? ' star' : ' stars'), sub: s.taps + ' taps, attempt ' + s.attempts, stats: [['Stars', st], ['Taps', s.taps], ['Attempts', s.attempts]], buttons: [s.level < LEVELS ? { label: 'Next level', primary: true, onClick: () => start(s.level + 1) } : { label: 'Levels', primary: true, onClick: toMenu }, { label: 'Replay', onClick: () => start(s.level) }, { label: 'Levels', onClick: toMenu }] }
          : { title: s.why || 'Missed', sub: 'Level ' + s.level + ', attempt ' + s.attempts, stats: [['Taps', s.taps]], buttons: [{ label: 'Try again', primary: true, onClick: retry }, { label: 'Levels', onClick: toMenu }] });
      } else {
        const isBest = s.score > best();
        if (isBest) { ctx.save.set('endless', s.score); if (ctx.best) ctx.best.set(s.score); eb.textContent = 'Endless chain, best ' + s.score; }
        rep = A.ui.report(el, { title: isBest && s.score ? 'New best: ' + s.score : s.score + ' hops', sub: s.why, stats: [['Best', Math.max(best(), s.score)], ['Taps', s.taps]], buttons: [{ label: 'Go again', primary: true, onClick: () => begin(0, true) }, { label: 'Levels', onClick: toMenu }] });
        hud();
      }
    }
    function frame(now){
      raf = requestAnimationFrame(frame);
      const dt = Math.min(.1, (now - last) / 1000); last = now;
      if (k.root.style.display === 'none') return;
      acc += dt; let n = 0;
      while (acc >= DT && n++ < 6) {
        acc -= DT;
        const ev = step(s);
        if (s.phase === 'fly' || (s.phase === 'orbit' && s.tf % 3 === 0)) { v.trail.push([s.x, s.y]); if (v.trail.length > 18) v.trail.shift(); }
        if (ev === 'capture') { ctx.sfx('pop'); v.pops.push({ x: s.x, y: s.y, t: 0 }); v.trail = []; hud(); }
        else if (ev === 'win') { ctx.sfx('win'); v.pops.push({ x: s.x, y: s.y, t: 0 }); endT = 0; }
        else if (ev === 'die') { ctx.sfx('bad'); for (let q = 0; q < 9; q++) v.bits.push({ x: s.x, y: s.y, vx: Math.cos(q * .7) * 120, vy: Math.sin(q * .7) * 120, t: 0 }); v.deadT = 0; }
        for (const q of v.bits) { q.t += DT; q.x += q.vx * DT; q.y += q.vy * DT; } v.bits = v.bits.filter(q => q.t < .7);
        for (const p of v.pops) p.t += DT; v.pops = v.pops.filter(p => p.t < .3);
        if (s.phase === 'dead' || s.phase === 'won') { endT += DT; v.deadT += DT; if (!reported && endT > (s.phase === 'won' ? .5 : .6)) { if (s.phase === 'dead') ctx.sfx('lose'); finish(); } }
      }
      if (acc > DT) acc = 0;
      if (s.endless) { const target = -(posOf(s.anchors[s.cur], s.tf).y - 400); v.cam += (target - v.cam) * Math.min(1, dt * 5); }
      cv.redraw();
    }
    raf = requestAnimationFrame(frame);
    return { destroy(){ cancelAnimationFrame(raf); unkeys(); how.close(); if (rep) rep.close(); menu.destroy(); cv.destroy(); k.destroy(); } };
  }

  function cover(){
    let r = '<rect width="512" height="512" fill="#faf8f3"/>';
    const ring = (x, y, R, goal) => { r += `<circle cx="${x}" cy="${y}" r="${R}" fill="none" stroke="#1a1a1a" stroke-opacity=".55" stroke-width="5" stroke-dasharray="${goal ? '' : '10 12'}"/><circle cx="${x}" cy="${y}" r="${goal ? 30 : 20}" fill="${goal ? '#4d8a5c' : '#fff'}" stroke="#1a1a1a" stroke-width="8"/>`; };
    ring(120, 400, 92); ring(300, 250, 84); ring(150, 112, 84, true);
    r += '<path d="M168 330 L226 296" stroke="#1a1a1a" stroke-width="6" stroke-dasharray="2 16" stroke-linecap="round"/><g transform="translate(240 262) rotate(-32)"><path d="M24 0L-16 -18L-16 18Z" fill="#d67d2c" stroke="#1a1a1a" stroke-width="8" stroke-linejoin="round"/></g>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade && window.Arcade.css) window.Arcade.css(CSS);
  Arcade.register({
    id: 'orbit-sling', title: 'Orbit Sling', tagline: 'Let go at the right moment.', cat: 'arcade', look: 'paper',
    how: 'Your shape circles an anchor. Tap to let go and it flies straight to the next ring, where it starts circling again. Reach the goal in 60 levels, then keep going in the endless chain.',
    colors: ['#d67d2c', '#6b3a10'], kind: 'solo', modes: [],
    options: [
      { id: 'aim', label: 'Show the aim dots', hint: 'Dots along the path your shape takes if you let go now.', type: 'toggle', default: true },
      { id: 'spin', label: 'Orbit speed', hint: 'Slow gives you more time to let go. Fast is harder.', type: 'select', choices: [{ v: 'slow', label: 'Slow' }, { v: 'normal', label: 'Normal' }, { v: 'fast', label: 'Fast' }], default: 'normal' },
      { id: 'sound', label: 'Sound effects', hint: 'Turn the sounds off or on.', type: 'toggle', default: true }
    ],
    cover, mount,
    sim: { LEVELS, V, FLYMAX, levelDef, create, createEndless, grow, release, step, windows, solve, fork, posOf, stars, BASES, DT }
  });
})();
