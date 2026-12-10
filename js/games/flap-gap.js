/* Gap Hop: one tap hops. Fly the paper dart through the gaps. Six obstacle sets open up as the run goes on.
   The simulation is pure and runs at 60 Hz (G.sim). A hop always sets the same upward speed, so every hop is identical. */
(function(){
  'use strict';
  const VW = 360, VH = 640, FLOOR = 592, DT = 1 / 60;
  const PX = 96, HALF = 10;                 // player column and half size of the hit box
  const GRAV = 1650, JUMP = 410, FALL = 620;
  const ROD = 56;
  const OBW = 58;                           // pillar width
  const SPACE = 206;                        // distance between pillar left edges
  const SETS = [
    { name: 'Columns', from: 0, color: '#4d8a5c' },
    { name: 'Sliders', from: 5, color: '#3b6ea8' },
    { name: 'Doors', from: 12, color: '#d67d2c' },
    { name: 'Steps', from: 20, color: '#76589e' },
    { name: 'Twins', from: 30, color: '#2f8c88' },
    { name: 'Swings', from: 42, color: '#c4503e' }
  ];

  /* ---------- rules ---------- */
  function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const TUNE = { sp: 1, gap: 0 };            // set from the menu options in mount(); neutral by default so the tests see the normal game
  const speedAt = k => (128 + Math.min(62, k * 1.3)) * TUNE.sp;
  const gapAt = k => Math.max(118, 160 - k * .7) + TUNE.gap;
  const setsAt = k => SETS.filter(s => s.from <= k).length;      // how many sets are open at obstacle k

  function create(seed){
    const s = { seed: seed >>> 0, r: rng(seed), t: 0, started: false, over: false, dead: 0, y: 300, vy: 0, score: 0, hops: 0, k: 0, obs: [], lastGy: 300, bank: [], banner: null, maxSet: 1, tilt: 0 };
    s.next = 340;                           // x of the next obstacle
    while (s.next < VW + 160) spawn(s);
    return s;
  }
  function pickSet(s, k){
    const n = setsAt(k);
    for (let i = 1; i < SETS.length; i++) if (SETS[i].from === k) return i;   // the first obstacle after an unlock is always the new set
    // weights: the newest set counts double
    const w = []; let sum = 0;
    for (let i = 0; i < n; i++) { const x = i === n - 1 && n > 1 ? 2 : 1; w.push(x); sum += x; }
    let u = s.r() * sum;
    for (let i = 0; i < n; i++) { u -= w[i]; if (u < 0) return i; }
    return n - 1;
  }
  function spawn(s){
    const k = s.k++, set = pickSet(s, k), gh0 = gapAt(k);
    let gh = gh0, wide = OBW;
    if (set === 2) gh = gh0 + 20;                       // doors close to 0.72 of this
    if (set === 4) gh = gh0 + 100;                       // twins split it with a block
    if (set === 5) gh = gh0 + 44;
    if (set === 3) { wide = 118; gh = gh0 + 16; }
    const lo = 96 + gh / 2, hi = FLOOR - 70 - gh / 2;
    let gy = Math.min(hi, Math.max(lo, s.lastGy + (s.r() * 2 - 1) * 150));
    if (set === 1) gy = Math.min(hi - 30, Math.max(lo + 30, gy));
    s.lastGy = gy;
    const o = { x: s.next, w: wide, set, gy, gh, age: 0, ph: s.r() * 6.283, dir: s.r() < .5 ? -1 : 1, passed: false, k, seen: false };
    if (set === 3) o.step = (s.r() < .5 ? -1 : 1) * 34;
    s.obs.push(o);
    s.next += SPACE + (set === 3 ? 60 : 0);
  }
  // the solid parts of an obstacle right now: rects {x,y,w,h} and one optional bar {cx,cy,len,ang}
  function parts(o){
    const out = { rects: [], bar: null };
    let gy = o.gy, gh = o.gh;
    if (o.set === 1) gy = o.gy + 30 * Math.sin(o.age * 1.7 + o.ph);
    if (o.set === 2) gh = o.gh * (.86 - .14 * Math.cos(o.age * 2.2 + o.ph));
    const add = (x, w, a, b) => { if (b > a) out.rects.push({ x, y: a, w, h: b - a }); };
    if (o.set === 3) {
      const half = o.w / 2, ga = o.gy - o.step / 2, gb = o.gy + o.step / 2;
      add(o.x, half, 0, ga - gh / 2); add(o.x, half, ga + gh / 2, FLOOR);
      add(o.x + half, half, 0, gb - gh / 2); add(o.x + half, half, gb + gh / 2, FLOOR);
    } else {
      add(o.x, o.w, 0, gy - gh / 2); add(o.x, o.w, gy + gh / 2, FLOOR);
      if (o.set === 4) add(o.x, o.w, gy - 16, gy + 16);
    }
    if (o.set === 5) {                                  // a rod hangs from the top (dir 1) or stands on the bottom (dir -1) and swings
      const px = o.x + o.w / 2, py = o.dir > 0 ? gy - gh / 2 : gy + gh / 2, a = 1.0 * Math.sin(o.age * 2.2 + o.ph);
      out.bar = { px, py, tx: px + Math.sin(a) * ROD, ty: py + o.dir * Math.cos(a) * ROD };
    }
    return out;
  }
  function hits(s, o){
    const L = PX - HALF, R = PX + HALF, T = s.y - HALF, B = s.y + HALF;
    if (R < o.x - 2 || L > o.x + o.w + 2) return false;
    const p = parts(o);
    for (const r of p.rects) if (R > r.x && L < r.x + r.w && B > r.y && T < r.y + r.h) return true;
    if (p.bar) {                                   // distance from the player's centre to the rod
      const b = p.bar, ex = b.tx - b.px, ey = b.ty - b.py, qx0 = PX - b.px, qy0 = s.y - b.py;
      const u = Math.max(0, Math.min(1, (qx0 * ex + qy0 * ey) / (ex * ex + ey * ey)));
      if (Math.hypot(b.px + ex * u - PX, b.py + ey * u - s.y) < 5 + HALF * .8) return true;
    }
    return false;
  }
  function hop(s){
    if (s.over) return false;
    s.started = true; s.vy = -JUMP; s.hops++;
    return true;
  }
  // one 1/60 s step; returns events: 'pass', 'die', 'set'
  function step(s){
    const ev = [];
    if (s.over) { s.dead++; s.vy = Math.min(FALL, s.vy + GRAV * DT); s.y = Math.min(FLOOR - HALF, s.y + s.vy * DT); return ev; }
    if (!s.started) { s.y = 300 + Math.sin(s.t * 4) * 7; s.t += DT; return ev; }
    const k = s.score, sp = speedAt(k);
    s.t += DT;
    s.vy = Math.min(FALL, s.vy + GRAV * DT); s.y += s.vy * DT;
    s.tilt += ((s.vy / FALL) * .75 - s.tilt) * .25;
    if (s.y < HALF) { s.y = HALF; if (s.vy < 0) s.vy = 0; }
    for (const o of s.obs) {
      o.x -= sp * DT; o.age += DT;
      if (!o.seen && o.x < VW) { o.seen = true; if (o.set > 0 && o.k === SETS[o.set].from) { s.banner = { text: 'Set ' + (o.set + 1) + ': ' + SETS[o.set].name, t: 0 }; ev.push('set'); } s.maxSet = Math.max(s.maxSet, o.set + 1); }
      if (!o.passed && o.x + o.w < PX - HALF) { o.passed = true; s.score++; ev.push('pass'); }
    }
    s.next -= sp * DT;
    while (s.obs.length && s.obs[0].x + s.obs[0].w < -20) s.obs.shift();
    while (s.next < VW + 160) spawn(s);
    for (const o of s.obs) if (hits(s, o)) { s.over = true; s.vy = -160; ev.push('die'); return ev; }
    if (s.y > FLOOR - HALF) { s.y = FLOOR - HALF; s.over = true; s.vy = -120; ev.push('die'); }
    return ev;
  }
  // a simple pilot for the tests: aims a little under the middle of the next gap
  function pilot(s, skill){
    const o = s.obs.find(q => q.x + q.w > PX - HALF - 2) || s.obs[0];
    let target = o.gy + (o.set === 1 ? 30 * Math.sin(o.age * 1.7 + o.ph) : 0);
    if (o.set === 5) { const lo = o.dir > 0 ? o.gy - o.gh / 2 + ROD + 12 : o.gy - o.gh / 2, hi = o.dir > 0 ? o.gy + o.gh / 2 : o.gy + o.gh / 2 - ROD - 12; target = (lo + hi) / 2; }
    if (o.set === 4) { if (!o.side) o.side = s.y > o.gy ? 1 : -1; target = o.gy + o.side * (o.gh / 2 + 16) / 2; }
    const lead = s.y + s.vy * .02 + (skill || 0);
    return lead > target + 24;
  }

  /* ---------- drawing ---------- */
  const INK = '#1a1a1a', PAPER = '#faf8f3';
  function drawObs(g, o){
    const p = parts(o), col = SETS[o.set].color;
    g.lineWidth = 2; g.strokeStyle = INK; g.fillStyle = col;
    for (const r of p.rects) {
      g.fillRect(r.x, r.y, r.w, r.h); g.strokeRect(r.x, r.y, r.w, r.h);
    }
    // a flat cap on every edge facing the gap, plus short ink dashes so each set reads at a glance
    g.fillStyle = 'rgba(255,255,255,.28)';
    for (const r of p.rects) { g.fillRect(r.x + 6, Math.max(0, r.y) + 4, 6, Math.max(0, r.h - 8)); }
    if (p.bar) {
      const b = p.bar; g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 10; g.beginPath(); g.moveTo(b.px, b.py); g.lineTo(b.tx, b.ty); g.stroke();
      g.fillStyle = PAPER; g.lineWidth = 2; g.beginPath(); g.arc(b.px, b.py, 6, 0, 7); g.fill(); g.stroke(); g.lineCap = 'butt';
    }
  }
  function draw(g, s, extra){
    g.fillStyle = PAPER; g.fillRect(0, 0, VW, VH);
    // ground
    g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(0, FLOOR); g.lineTo(VW, FLOOR); g.stroke();
    g.lineWidth = 1; g.strokeStyle = '#d9d4c8';
    const off = (s.started ? s.t * speedAt(s.score) : 0) % 24;
    for (let x = -off; x < VW; x += 24) { g.beginPath(); g.moveTo(x, FLOOR + 6); g.lineTo(x - 10, FLOOR + 18); g.stroke(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e4dfd2'; g.font = '700 96px Georgia, serif'; g.fillText(String(s.score), VW / 2, 270);
    for (const o of s.obs) drawObs(g, o);
    // the dart
    const sh = s.over && s.dead > 2 ? 0 : 1;
    g.save(); g.translate(PX, s.y); g.rotate(s.over ? Math.min(1.4, s.dead / 20) : s.tilt);
    g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 2.5; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(15, 0); g.lineTo(-12, -11); g.lineTo(-6, 0); g.lineTo(-12, 11); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(15, 0); g.lineTo(-6, 0); g.stroke();
    g.restore();
    // hop marks
    for (const m of extra.marks) { g.globalAlpha = Math.max(0, 1 - m.t / .35); g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.arc(m.x, m.y, 8 + m.t * 60, 0, 7); g.stroke(); }
    g.globalAlpha = 1;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    // set pips
    for (let i = 0; i < SETS.length; i++) { g.fillStyle = i < s.maxSet ? SETS[i].color : '#e4dfd2'; g.fillRect(VW / 2 - 45 + i * 16, 112, 12, 5); }
    if (s.banner) { g.globalAlpha = Math.max(0, 1 - s.banner.t / 1.6); g.fillStyle = INK; g.font = '700 17px system-ui, sans-serif'; g.fillText(s.banner.text, VW / 2, 142); g.globalAlpha = 1; }
    if (!s.started) { g.fillStyle = '#6f6b63'; g.font = '15px system-ui, sans-serif'; g.fillText('Tap or press space to hop', VW / 2, 420); }
  }

  const CSS = `.g-flap-gap{touch-action:none;cursor:pointer}.g-flap-gap .kit-stage{padding:0}`;

  /* ---------- the game ---------- */
  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit;
    const o = ctx.opts || {};
    TUNE.sp = { slow: .85, normal: 1, fast: 1.15 }[o.speed] || 1; TUNE.gap = { wide: 24, normal: 0, tight: -12 }[o.gap] || 0;
    if (o.sound === false) ctx = Object.assign({}, ctx, { sfx(){} });
    const k = kit.frame(el); k.root.classList.add('g-flap-gap');
    let s = create((Math.random() * 4e9) >>> 0), raf = 0, last = performance.now(), acc = 0, rep = null, reported = false;
    const extra = { marks: [] };
    if (typeof window !== 'undefined') { window.__pl = window.__pl || {}; window.__pl['flap-gap'] = () => s; }   // read-only hook for the visual checks
    let best = ctx.save.get('best', 0) || 0, runs = ctx.save.get('runs', 0) || 0, maxSet = ctx.save.get('sets', 1) || 1;
    const hud = () => k.stats([['Score', s.score], ['Best', Math.max(best, s.score)]]);
    const how = A.ui.howTo(el, { title: 'Gap Hop', key: 'flap-gap', steps: ['Tap anywhere or press space to hop. Every hop is the same height.', 'Fly through the gaps. Touching a pillar or the ground ends the run.', 'New obstacle sets open up as your score climbs. The dots show how many you have seen.'] });
    function restart(){ if (rep) rep.close(); rep = null; reported = false; s = create((Math.random() * 4e9) >>> 0); extra.marks = []; hud(); }
    function press(){
      if (s.over) { if (s.dead > 40 && !rep) restart(); return; }
      if (hop(s)) { ctx.sfx('tap'); extra.marks.push({ x: PX, y: s.y, t: 0 }); }
    }
    const cv = kit.canvas(k.stage, (g, w, h) => { g.save(); g.scale(w / VW, h / VH); draw(g, s, extra); g.restore(); }, VW / VH);
    const onDown = e => { e.preventDefault(); press(); };
    cv.el.addEventListener('pointerdown', onDown);
    const unkeys = kit.keys((key, down) => { if (down && (key === ' ' || key === 'ArrowUp' || key === 'Enter' || key === 'w')) press(); });
    k.buttons([{ label: 'Restart', onClick: restart }, { label: 'Help', onClick: () => how.show() }]);
    function finish(){
      reported = true;
      runs++; ctx.save.set('runs', runs);
      maxSet = Math.max(maxSet, s.maxSet); ctx.save.set('sets', maxSet);
      const isBest = s.score > best;
      if (isBest) { best = s.score; ctx.save.set('best', best); if (ctx.best) ctx.best.set(best); }
      rep = A.ui.report(el, { title: isBest && s.score ? 'New best: ' + s.score : 'Score ' + s.score, sub: 'Set ' + s.maxSet + ' of 6: ' + SETS[s.maxSet - 1].name, stats: [['Best', best], ['Hops', s.hops], ['Sets seen', maxSet + ' of 6'], ['Runs', runs]], buttons: [{ label: 'Hop again', primary: true, onClick: restart }] });
      hud();
    }
    function frame(now){
      raf = requestAnimationFrame(frame);
      acc += Math.min(.1, (now - last) / 1000); last = now;
      let n = 0;
      while (acc >= DT && n++ < 6) {
        acc -= DT;
        const was = s.score, ev = step(s);
        for (const m of extra.marks) m.t += DT;
        extra.marks = extra.marks.filter(m => m.t < .35);
        if (s.banner) { s.banner.t += DT; if (s.banner.t > 1.6) s.banner = null; }
        if (ev.includes('pass')) { ctx.sfx(s.score % 10 === 0 ? 'good' : 'pop'); }
        if (ev.includes('set')) ctx.sfx('good');
        if (ev.includes('die')) ctx.sfx('bad');
        if (s.score !== was) hud();
        if (s.over && s.dead === 36 && !reported) { ctx.sfx('lose'); finish(); }
      }
      if (acc > DT) acc = 0;
      cv.redraw();
    }
    hud();
    raf = requestAnimationFrame(frame);
    return { destroy(){ TUNE.sp = 1; TUNE.gap = 0; cancelAnimationFrame(raf); unkeys(); how.close(); if (rep) rep.close(); cv.destroy(); k.destroy(); } };
  }

  function cover(){
    let r = '<rect width="512" height="512" fill="#faf8f3"/>';
    const pill = (x, a, b, c) => { r += `<rect x="${x}" y="-4" width="92" height="${a + 4}" fill="${c}" stroke="#1a1a1a" stroke-width="5"/><rect x="${x}" y="${b}" width="92" height="${520 - b}" fill="${c}" stroke="#1a1a1a" stroke-width="5"/>`; };
    pill(40, 150, 300, '#4d8a5c'); pill(220, 90, 250, '#d67d2c'); pill(400, 200, 350, '#3b6ea8');
    r += '<g transform="translate(300 190) rotate(-14)"><path d="M62 0L-48 -44L-24 0L-48 44Z" fill="#fff" stroke="#1a1a1a" stroke-width="8" stroke-linejoin="round"/><path d="M62 0L-24 0" stroke="#1a1a1a" stroke-width="8"/></g>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade && window.Arcade.css) window.Arcade.css(CSS);
  Arcade.register({
    id: 'flap-gap', title: 'Gap Hop', tagline: 'Tap to hop through the gaps.', cat: 'arcade', look: 'paper',
    how: 'Tap or press space to hop. Fly through the gaps and score a point for each one. Six sets of obstacles open up as your score climbs.',
    colors: ['#4d8a5c', '#24432d'], kind: 'solo', modes: [],
    options: [
      { id: 'gap', label: 'Gap size', hint: 'Wide forgives, tight is for experts', type: 'select', choices: [{ v: 'wide', label: 'Wide' }, { v: 'normal', label: 'Normal' }, { v: 'tight', label: 'Tight' }], default: 'normal' },
      { id: 'speed', label: 'Speed', hint: 'How fast the pillars scroll', type: 'select', choices: [{ v: 'slow', label: 'Relaxed' }, { v: 'normal', label: 'Normal' }, { v: 'fast', label: 'Fast' }], default: 'normal' },
      { id: 'sound', label: 'Sound', hint: 'Hop and score sounds', type: 'toggle', default: true }
    ],
    cover, mount,
    sim: { VW, FLOOR, PX, HALF, SETS, create, step, hop, pilot, parts, hits, setsAt, speedAt, gapAt, SPACE, DT }
  });
})();
