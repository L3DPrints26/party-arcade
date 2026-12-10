/* Hop Up: a square that never stops bouncing. Steer left and right, land on platforms, climb as high as you can.
   Drag anywhere on a phone (no tilt), arrow keys or A D on a keyboard. Fixed 60 Hz step; rules live in the sim so they can be tested in Node. */
(function(){
  'use strict';
  const W = 360, H = 600, GRAV = .36, JUMP = 10.6, SPRING = 18, BOOST_V = 13.5, BOOST_T = 80, HALF = 13, PT = 10, STEP = 10;
  const INK = '#1a1a1a', PAPER = '#faf8f3', GREEN = '#4d8a5c', BLUE = '#3b6ea8', RED = '#c4503e', YELLOW = '#e3b23c', TAN = '#d9c9a0';
  const TINT = ['#faf8f3', '#f5f1e4', '#eef2ea', '#f3ede8', '#eceff3', '#f6f0df'];
  const rand = s => { s.seed = (s.seed + 0x6D2B79F5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const metres = y => Math.max(0, Math.floor(y / STEP));
  const wrapDx = (a, b) => { let d = Math.abs(a - b); return Math.min(d, W - d); };

  /* ---------- rules ---------- */
  function create(o){
    o = o || {};
    const s = { plain: o.tricky === false, noHaz: o.hazards === false, gapK: o.gap === 1 ? .85 : 1, seed: (o.seed || 1) | 0, tick: 0, over: false, cam: 0, pcam: 0, topY: 40, lastX: W / 2, plats: [], hazards: [], items: [], ev: [], hist: [], p: { x: W / 2, px: W / 2, y: 53, py: 53, vx: 0, vy: JUMP, boost: 0, sq: 0 }, max: 0, zone: 0, jumps: 0, springs: 0, rockets: 0, id: 1 };
    s.plats.push({ id: s.id++, x: W / 2, px: W / 2, y: 40, w: W, t: 'n', life: 0, cx: W / 2, amp: 0, sp: 0, ph: 0 });
    fill(s);
    return s;
  }
  const level = s => metres(s.max);
  function fill(s){
    while (s.topY < s.cam + H + 400) addRow(s);
  }
  function addRow(s){
    const m = metres(s.topY), r = rand(s);
    const gmax = Math.min(132, 88 + m / 18), gap = (52 + rand(s) * (gmax - 52)) * (s.gapK || 1);
    const y = s.topY + gap, w = Math.max(44, Math.round(66 - m / 70));
    // next main platform is always reachable: close enough sideways to cross in one jump (screen edges wrap)
    let x = w / 2 + rand(s) * (W - w), tries = 0;
    while (wrapDx(x, s.lastX) > 170 && tries++ < 12) x = w / 2 + rand(s) * (W - w);
    if (wrapDx(x, s.lastX) > 170) x = s.lastX;
    let t = 'n', amp = 0;
    const pm = Math.min(.4, .04 + m / 1800), ps = Math.min(.09, .04 + m / 9000);
    if (!s.plain && m > 60 && r < pm) { const a = 30 + Math.min(50, m / 40), cx = Math.max(a + w / 2, Math.min(W - a - w / 2, x)); if (wrapDx(cx, s.lastX) <= 120) { t = 'm'; amp = a; x = cx; } }
    else if (!s.plain && r > 1 - ps) t = 's';
    s.plats.push({ id: s.id++, x, px: x, y, w, t, life: 0, cx: x, amp, sp: .018 + rand(s) * .02 + Math.min(.02, m / 8000), ph: rand(s) * 6.28 });
    // extras that are never the only way up
    if (m > 20 && rand(s) < Math.min(.4, .12 + m / 1500)) {
      const ey = s.topY + (y - s.topY) * (.3 + rand(s) * .4), ex = 30 + rand(s) * (W - 60);
      if (wrapDx(ex, x) > 40 && wrapDx(ex, s.lastX) > 40) s.plats.push({ id: s.id++, x: ex, px: ex, y: ey, w: 50, t: m > 250 && rand(s) < .5 && !s.plain ? 'v' : 'c', life: 0, cx: ex, amp: 0, sp: 0, ph: 0 });
    }
    if (!s.noHaz && m > 300 && rand(s) < Math.min(.45, (m - 300) / 1800)) {
      const hy = s.topY + (y - s.topY) * (.35 + rand(s) * .3), ex = 30 + rand(s) * (W - 60);
      const lineX = s.lastX + (x - s.lastX) * ((hy - s.topY) / (y - s.topY));
      if (wrapDx(ex, lineX) > 95 && wrapDx(ex, x) > 95 && wrapDx(ex, s.lastX) > 95) s.hazards.push({ x: ex, y: hy, w: 40 });
    }
    if (m > 120 && t !== 'm' && rand(s) < .03) s.items.push({ x, y: y + 22, kind: 'rocket', got: false });
    s.lastX = x; s.topY = y;
  }
  const platX = (p, tick) => p.t === 'm' ? p.cx + Math.sin(tick * p.sp + p.ph) * p.amp : p.x;
  function step(s, inp){
    if (s.over) return;
    s.tick++; inp = inp || {};
    const p = s.p; p.px = p.x; p.py = p.y; s.pcam = s.cam;
    // sideways: keys glide to a top speed, a drag moves the square directly
    const dir = inp.dir || 0;
    p.vx += (dir * 4.6 - p.vx) * .28;
    p.x += p.vx + (inp.mx || 0);
    if (p.x < -HALF) { p.x += W + 2 * HALF; p.px += W + 2 * HALF; } else if (p.x > W + HALF) { p.x -= W + 2 * HALF; p.px -= W + 2 * HALF; }
    // vertical
    if (p.boost > 0) { p.boost--; p.vy = BOOST_V; if (p.boost === 0) p.vy = 6; }
    else p.vy -= GRAV;
    p.y += p.vy;
    for (const q of s.plats) { q.px = q.x; if (q.t === 'm') q.x = platX(q, s.tick); if (q.life > 0) q.life--; }
    if (p.sq > 0) p.sq--;
    if (p.vy < 0 && p.boost <= 0) {
      for (const q of s.plats) {
        if (q.dead) continue;
        const top = q.y;
        if (p.py >= top - .01 && p.y <= top && Math.abs(p.x - q.x) < q.w / 2 + HALF - 3) {
          p.y = top; p.sq = 7; s.jumps++;
          if (q.t === 's') { p.vy = SPRING; s.springs++; q.life = 14; s.ev.push({ t: 'spring', x: q.x, y: top }); }
          else { p.vy = JUMP; s.ev.push({ t: 'jump', x: q.x, y: top }); }
          if (q.t === 'c') { q.dead = true; s.ev.push({ t: 'break', x: q.x, y: top, w: q.w }); }
          if (q.t === 'v') { q.dead = true; s.ev.push({ t: 'fade', x: q.x, y: top, w: q.w }); }
          break;
        }
      }
    }
    if (p.y > s.max) s.max = p.y;
    for (const it of s.items) if (!it.got && Math.abs(it.x - p.x) < 22 && Math.abs(it.y - (p.y + HALF)) < 24) { it.got = true; p.boost = BOOST_T; s.rockets++; s.ev.push({ t: 'rocket' }); }
    if (p.boost <= 0) for (const h of s.hazards) if (Math.abs(h.x - p.x) < h.w / 2 + HALF - 4 && p.y < h.y + 14 && p.y + 2 * HALF > h.y) { s.over = true; s.ev.push({ t: 'hit', x: p.x, y: p.y }); s.hist.push(metres(s.max)); s.ev.push({ t: 'over' }); return; }
    // camera follows upward only
    const want = p.y - H * .5; if (want > s.cam) s.cam = want;
    if (s.tick % 120 === 0) s.hist.push(metres(s.max));
    const z = Math.floor(level(s) / 250); if (z > s.zone) { s.zone = z; s.ev.push({ t: 'zone', z }); }
    fill(s);
    s.plats = s.plats.filter(q => q.y > s.cam - 120 && !q.dead);
    s.hazards = s.hazards.filter(h => h.y > s.cam - 120); s.items = s.items.filter(i => i.y > s.cam - 120 && !i.got);
    if (p.y < s.cam - 40) { s.over = true; s.ev.push({ t: 'fall' }); s.hist.push(metres(s.max)); s.ev.push({ t: 'over' }); }
  }
  // test pilot: head for the highest platform it can still reach before gravity wins, preferring solid ones
  function bot(s){
    const p = s.p; let best = null, bs = -1e9;
    const apex = p.vy > 0 ? p.y + p.vy * p.vy / (2 * GRAV) : p.y;
    for (const q of s.plats) {
      if (q.dead || q.y > apex - 4) continue;
      // time until the square is at q.y on its way down
      const dh = apex - q.y, t = (p.vy > 0 ? p.vy / GRAV : 0) + Math.sqrt(2 * dh / GRAV);
      const dx = wrapDx(q.x, p.x); if (dx > 4.3 * t * .85 + q.w / 2 - 6) continue;
      if (p.vy <= 0 && q.y > p.y) continue;
      const solid = q.t === 'n' || q.t === 'm' || q.t === 's';
      const sc = q.y - (solid ? 0 : 60) - dx * .15 + (q.t === 's' ? 30 : 0);
      if (sc > bs) { bs = sc; best = q; }
    }
    if (!best) return { dir: 0 };
    let d = best.x - p.x; if (d > W / 2) d -= W; if (d < -W / 2) d += W;
    return { dir: d > 10 ? 1 : d < -10 ? -1 : 0 };
  }

  /* ---------- drawing ---------- */
  const CSS = '.g-hop-up{touch-action:none}.g-hop-up .kit-stage{padding:4px}';
  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit;
    const k = kit.frame(el); k.root.classList.add('g-hop-up');
    const how = A.ui.howTo(el, { title: 'Hop Up', key: 'hop-up', steps: ['The square bounces by itself. Drag left and right anywhere on the screen to steer, or use the arrow keys.', 'Land on platforms from above. Blue ones slide, red ones break, dashed ones vanish, coils fling you up.', 'Leave one edge and you come back on the other side. Spiked bars end the run. Falling off the bottom does too.'] });
    const O = ctx.opts || {}, mk = () => create({ tricky: O.tricky, hazards: O.hazards, gap: O.gap == null ? 0 : +O.gap, seed: (Date.now() & 0xffff) | 1 }), SENS = [.9, 1.35, 1.9][O.steer == null ? 1 : +O.steer] || 1.35;
    let s = mk(), raf = 0, last = performance.now(), acc = 0, paused = false, rep = null, best = ctx.best.get() || 0, shown = '', al = 0, bits = [], word = null, keyDir = 0, pending = 0, lastX = null, sqv = 0;
    const hud = () => { const key = metres(s.max) + ':' + best; if (key === shown) return; shown = key; k.stats([['Height', metres(s.max) + ' m'], ['Best', Math.max(best, metres(s.max)) + ' m']]); };
    const buttons = () => k.buttons([{ label: paused ? 'Resume' : 'Pause', onClick: () => { paused = !paused; buttons(); } }, { label: 'Restart', onClick: () => restart() }, { label: 'Help', onClick: () => how.show() }]);
    function restart(){ if (rep) rep.close(); rep = null; s = mk(); bits = []; word = null; paused = false; pending = 0; shown = ''; buttons(); hud(); }
    function events(){
      for (const e of s.ev) {
        if (e.t === 'jump') ctx.sfx('tick');
        else if (e.t === 'spring') { ctx.sfx('good'); }
        else if (e.t === 'break') { ctx.sfx('place'); for (let i = 0; i < 6; i++) bits.push({ x: e.x + (i - 2.5) * e.w / 6, y: e.y, vx: (i - 2.5) * .5, vy: 1 + i % 2, life: 36 }); }
        else if (e.t === 'fade') ctx.sfx('tick');
        else if (e.t === 'rocket') { ctx.sfx('whoosh'); word = { text: 'Rocket', t: 0 }; }
        else if (e.t === 'zone') { ctx.sfx('win'); word = { text: 'Zone ' + (e.z + 1), t: 0 }; }
        else if (e.t === 'hit' || e.t === 'fall') ctx.sfx('bad');
        else if (e.t === 'over') finish();
      }
      s.ev.length = 0;
    }
    function finish(){
      ctx.sfx('lose'); const m = metres(s.max), isBest = m > best; if (isBest) { best = m; ctx.best.set(m); }
      rep = A.ui.report(el, { title: isBest ? 'New best: ' + m + ' m' : m + ' m', sub: 'Zone ' + (s.zone + 1), series: s.hist.length > 2 ? [{ name: 'Height', color: GREEN, data: s.hist }] : [], xLabel: 'Time', yLabel: 'Metres', stats: [['Best', best + ' m'], ['Bounces', s.jumps], ['Springs', s.springs], ['Rockets', s.rockets]], buttons: [{ label: 'Play again', primary: true, onClick: restart }] });
    }
    const L = (a, b) => a + (b - a) * al;
    const cv = kit.canvas(k.stage, (g, w, h) => {
      const u = w / W; g.save(); g.scale(u, u);
      const cam = L(s.pcam, s.cam), sy = y => H - (y - cam);
      g.fillStyle = TINT[s.zone % TINT.length]; g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(26,26,26,.07)'; g.lineWidth = 1;
      for (let y = -((cam % 40) + 40) % 40; y < H; y += 40) { g.beginPath(); g.moveTo(0, y + .5); g.lineTo(W, y + .5); g.stroke(); }
      for (let x = 40; x < W; x += 40) { g.beginPath(); g.moveTo(x + .5, 0); g.lineTo(x + .5, H); g.stroke(); }
      g.lineJoin = 'round'; g.textBaseline = 'middle';
      // height marks every 100 m and the best line
      g.font = '11px system-ui, sans-serif'; g.fillStyle = '#8e897d'; g.textAlign = 'left';
      for (let m = Math.max(100, Math.floor(cam / STEP / 100) * 100); m < (cam + H) / STEP; m += 100) { g.setLineDash([2, 5]); g.strokeStyle = '#bdb6a5'; g.beginPath(); g.moveTo(0, sy(m * STEP)); g.lineTo(W, sy(m * STEP)); g.stroke(); g.setLineDash([]); g.fillText(m + ' m', 6, sy(m * STEP) - 8); }
      if (best > 30 && best * STEP > cam && best * STEP < cam + H) { g.setLineDash([8, 6]); g.strokeStyle = RED; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, sy(best * STEP)); g.lineTo(W, sy(best * STEP)); g.stroke(); g.setLineDash([]); g.fillStyle = RED; g.textAlign = 'right'; g.fillText('best ' + best + ' m', W - 6, sy(best * STEP) - 8); g.textAlign = 'left'; }
      for (const q of s.plats) {
        const x = L(q.px, q.x), y = sy(q.y), x0 = x - q.w / 2; if (y < -20 || y > H + 20) continue;
        g.lineWidth = 2; g.strokeStyle = INK;
        if (q.t === 's') { const e = q.life > 0 ? Math.sin((14 - q.life) / 14 * 3.14) : 0, hgt = 10 + 8 * (1 - e) + e * 18; g.beginPath(); g.moveTo(x - 9, y); for (let i = 0; i < 5; i++) g.lineTo(x + (i % 2 ? 9 : -9), y - hgt * (i + 1) / 5); g.stroke(); g.fillStyle = INK; g.fillRect(x - 12, y - hgt - 3, 24, 5); }
        g.fillStyle = q.t === 'm' ? BLUE : q.t === 'c' ? TAN : q.t === 'v' ? '#fff' : q.t === 's' ? YELLOW : GREEN;
        g.fillRect(x0, y, q.w, PT); if (q.t === 'v' || q.t === 'c') g.setLineDash(q.t === 'c' ? [10, 4] : [4, 4]); g.strokeRect(x0, y, q.w, PT); g.setLineDash([]);
        if (q.t === 'c') { g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x, y + 6); g.lineTo(x + 4, y + 3); g.stroke(); }
      }
      for (const h of s.hazards) { const y = sy(h.y); g.fillStyle = INK; g.beginPath(); for (let i = 0; i < 4; i++) { const bx = h.x - h.w / 2 + i * h.w / 4; g.moveTo(bx, y + 14); g.lineTo(bx + h.w / 8, y); g.lineTo(bx + h.w / 4, y + 14); } g.fill(); g.fillRect(h.x - h.w / 2, y + 14, h.w, 3); }
      for (const it of s.items) { const y = sy(it.y); g.fillStyle = RED; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(it.x - 8, y + 12); g.lineTo(it.x - 8, y - 6); g.lineTo(it.x, y - 14); g.lineTo(it.x + 8, y - 6); g.lineTo(it.x + 8, y + 12); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.fillRect(it.x - 3, y - 4, 6, 6); }
      g.fillStyle = TAN; g.strokeStyle = INK; g.lineWidth = 1.5; for (const b of bits) { g.fillRect(b.x - 3, sy(b.y) - 3, 6, 5); }
      const p = s.p, px = L(p.px, p.x), py = sy(L(p.py, p.y));
      const st = p.sq > 0 ? p.sq / 7 : 0, stretch = p.boost > 0 ? .25 : Math.max(0, Math.min(.18, p.vy * .014));
      const sw = 1 + st * .28 - stretch * .5, sh = 1 - st * .26 + stretch;
      const copies = px < HALF ? [0, W] : px > W - HALF ? [0, -W] : [0];
      for (const ox of copies) {
        g.save(); g.translate(px + ox, py); g.scale(sw, sh);
        if (p.boost > 0) { g.fillStyle = INK; g.beginPath(); g.moveTo(-8, 2); g.lineTo(0, 22 + (s.tick % 4) * 3); g.lineTo(8, 2); g.fill(); }
        g.fillStyle = YELLOW; g.strokeStyle = INK; g.lineWidth = 2.5; g.fillRect(-HALF, -2 * HALF, 2 * HALF, 2 * HALF); g.strokeRect(-HALF, -2 * HALF, 2 * HALF, 2 * HALF);
        g.restore();
      }
      g.textAlign = 'center';
      if (word) { g.globalAlpha = Math.max(0, 1 - word.t / 1.4); g.fillStyle = INK; g.font = '700 24px Georgia, serif'; g.fillText(word.text, W / 2, 120 - word.t * 12); g.globalAlpha = 1; }
      if (s.tick < 240) { g.fillStyle = '#6f6b63'; g.font = '13px system-ui, sans-serif'; g.fillText('Drag left and right to steer. Arrow keys also work.', W / 2, H - 22); }
      if (paused) { g.fillStyle = 'rgba(250,248,243,.85)'; g.fillRect(0, 0, W, H); g.fillStyle = INK; g.font = '700 26px Georgia, serif'; g.fillText('Paused', W / 2, H / 2); }
      g.restore();
    }, W / H);
    cv.el.addEventListener('pointerdown', e => { e.preventDefault(); cv.el.setPointerCapture(e.pointerId); lastX = e.clientX; });
    cv.el.addEventListener('pointermove', e => { if (lastX == null) return; pending += (e.clientX - lastX) * (W / cv.w) * SENS; lastX = e.clientX; });
    const up = () => { lastX = null; };
    cv.el.addEventListener('pointerup', up); cv.el.addEventListener('pointercancel', up);
    const unkeys = kit.keys((key, down) => {
      if (key === 'ArrowLeft' || key === 'a') keyDir = down ? -1 : (keyDir === -1 ? 0 : keyDir);
      if (key === 'ArrowRight' || key === 'd') keyDir = down ? 1 : (keyDir === 1 ? 0 : keyDir);
      if (down && (key === 'p' || key === 'Escape')) { paused = !paused; buttons(); }
      if (down && (key === 'Enter' || key === ' ') && s.over) restart();
    });
    function frame(now){
      raf = requestAnimationFrame(frame);
      acc += Math.min(.1, (now - last) / 1000); last = now;
      while (acc >= 1 / 60) {
        acc -= 1 / 60;
        if (paused) continue;
        const mx = Math.max(-14, Math.min(14, pending * .45)); pending -= mx;
        step(s, { dir: keyDir, mx }); events();
        for (const b of bits) { b.x += b.vx; b.y -= b.vy; b.vy += .35; b.life--; }
        bits = bits.filter(b => b.life > 0);
        if (word && (word.t += 1 / 60) > 1.4) word = null;
        hud();
      }
      al = paused ? 1 : acc * 60;
      cv.redraw();
    }
    buttons(); hud();
    raf = requestAnimationFrame(frame);
    return { destroy(){ cancelAnimationFrame(raf); unkeys(); how.close(); if (rep) rep.close(); cv.destroy(); k.destroy(); } };
  }

  /* ---------- cover ---------- */
  function cover(){
    let r = '<rect width="512" height="512" fill="#faf8f3"/>';
    for (let i = 1; i < 13; i++) r += `<path d="M${i * 40} 0V512M0 ${i * 40}H512" stroke="#1a1a1a" stroke-opacity=".07" stroke-width="2"/>`;
    const plat = (x, y, w, f, dash) => `<rect x="${x}" y="${y}" width="${w}" height="26" fill="${f}" stroke="#1a1a1a" stroke-width="6"${dash ? ' stroke-dasharray="' + dash + '"' : ''}/>`;
    r += plat(60, 420, 170, GREEN) + plat(300, 340, 150, BLUE) + plat(110, 230, 150, GREEN) + plat(310, 130, 140, TAN, '22 9') + plat(170, 60, 120, GREEN);
    r += '<path d="M135 420 L150 404 L120 390 L150 376 L120 362" fill="none" stroke="#1a1a1a" stroke-width="6" stroke-linejoin="round"/>';
    r += `<path d="M232 210 Q256 300 258 330" stroke="#1a1a1a" stroke-width="5" stroke-dasharray="4 16" fill="none" stroke-linecap="round"/>`;
    r += '<rect x="226" y="250" width="68" height="68" fill="#e3b23c" stroke="#1a1a1a" stroke-width="8" transform="translate(30 -10)"/>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade) { if (window.Arcade.css) window.Arcade.css(CSS); if (window.Arcade.kit) window.Arcade.kit.paper.add('hop-up'); }
  Arcade.register({
    id: 'hop-up', title: 'Hop Up', tagline: 'Bounce. Steer. Climb.', cat: 'arcade',
    how: 'The square bounces on its own. Drag left and right anywhere to steer (or use the arrow keys) and land on platforms to keep climbing. Blue platforms slide, red ones break, dashed ones vanish, coils launch you, and spiked bars end the run.',
    colors: ['#e3b23c', '#5a4410'], kind: 'solo', modes: [],
    options: [
      { id: 'gap', label: 'Platform gaps', hint: 'Closer platforms make the climb forgiving', type: 'select', choices: [{ v: 0, label: 'Normal' }, { v: 1, label: 'Closer' }], default: 0 },
      { id: 'steer', label: 'Drag steering', hint: 'How far the square moves when you drag', type: 'select', choices: [{ v: 0, label: 'Gentle' }, { v: 1, label: 'Normal' }, { v: 2, label: 'Quick' }], default: 1 },
      { id: 'tricky', label: 'Tricky platforms', hint: 'Sliding, breaking and vanishing platforms. Off keeps them all solid', type: 'toggle', default: true },
      { id: 'hazards', label: 'Spike hazards', hint: 'Hazards that appear high up', type: 'toggle', default: true }
    ],
    cover, mount,
    sim: { W, H, JUMP, SPRING, create, step, bot, metres, addRow, wrapDx, level }
  });
})();
