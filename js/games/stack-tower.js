/* Stack Up: one tap stacks a sliding block. What hangs over is cut off; perfect drops build a streak that wins width back. */
(function(){
  'use strict';
  const SIZE = 100, TALL = 22, TOL = 3.5, SWING = 135;
  const HUES = ['#c4503e', '#d67d2c', '#e3b23c', '#4d8a5c', '#2f8c88', '#3b6ea8', '#76589e'];

  /* ---------- rules ---------- */
  function create(o){
    o = o || {};
    const s = { sp: { slow: .8, fast: 1.25 }[o.speed] || 1, tol: { easy: 6, hard: 2 }[o.window] || TOL, stack: [{ x: 0, z: 0, w: SIZE, d: SIZE }], cur: null, over: false, streak: 0, bestStreak: 0, perfects: 0 };
    spawn(s);
    return s;
  }
  const height = s => s.stack.length - 1;
  function spawn(s){
    const top = s.stack[s.stack.length - 1], axis = s.stack.length % 2 ? 'x' : 'z';
    s.cur = { x: top.x, z: top.z, w: top.w, d: top.d, axis, v: 1 };
    s.cur[axis] = top[axis] - SWING;
  }
  const speed = s => (118 + Math.min(150, height(s) * 3.2)) * (s.sp || 1);
  function step(s, dt){
    if (s.over) return;
    const c = s.cur, a = c.axis, mid = s.stack[s.stack.length - 1][a];
    c[a] += c.v * speed(s) * dt;
    if (c[a] > mid + SWING) { c[a] = 2 * (mid + SWING) - c[a]; c.v = -1; }
    if (c[a] < mid - SWING) { c[a] = 2 * (mid - SWING) - c[a]; c.v = 1; }
  }
  // returns { perfect, cut (the falling piece or null), grew, miss }
  function drop(s){
    if (s.over) return null;
    const c = s.cur, top = s.stack[s.stack.length - 1], a = c.axis, len = a === 'x' ? 'w' : 'd';
    const off = c[a] - top[a];
    const b = { x: c.x, z: c.z, w: c.w, d: c.d };
    if (Math.abs(off) <= (s.tol || TOL)) {
      b.x = top.x; b.z = top.z;
      s.streak++; s.perfects++; s.bestStreak = Math.max(s.bestStreak, s.streak);
      let grew = false;
      if (s.streak >= 4 && b[len] < SIZE) {
        const add = Math.min(8, SIZE - b[len]);
        b[len] += add; b[a] += b[a] > 0 ? -add / 2 : add / 2; grew = true;
      }
      s.stack.push(b); spawn(s);
      return { perfect: true, cut: null, grew, miss: false };
    }
    s.streak = 0;
    const keep = c[len] - Math.abs(off);
    if (keep <= 0) { s.over = true; return { perfect: false, cut: b, grew: false, miss: true }; }
    const cut = { x: b.x, z: b.z, w: b.w, d: b.d };
    b[len] = keep; b[a] = top[a] + off / 2;
    cut[len] = Math.abs(off); cut[a] = b[a] + Math.sign(off) * (keep + Math.abs(off)) / 2;
    s.stack.push(b); spawn(s);
    return { perfect: false, cut, grew: false, miss: false };
  }

  /* ---------- drawing: flat isometric, three tones per block ---------- */
  function tone(hex, k){
    const n = parseInt(hex.slice(1), 16);
    const f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
    return 'rgb(' + f(n >> 16) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')';
  }
  const mix = (a, b, t) => { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16); const f = s => Math.round(((p >> s) & 255) * (1 - t) + ((q >> s) & 255) * t); return '#' + ((1 << 24) | (f(16) << 16) | (f(8) << 8) | f(0)).toString(16).slice(1); };
  const colorOf = i => { const t = i / 6; return mix(HUES[Math.floor(t) % HUES.length], HUES[(Math.floor(t) + 1) % HUES.length], t % 1); };
  const CX = .866, CY = .5;
  function block(g, b, y, h, color, P){
    const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, z0 = b.z - b.d / 2, z1 = b.z + b.d / 2;
    const face = (pts, fill) => { g.beginPath(); for (const p of pts) { const q = P(p[0], p[1], p[2]); g.lineTo(q[0], q[1]); } g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = fill; g.lineWidth = .8; g.stroke(); };
    face([[x0, y + h, z0], [x1, y + h, z0], [x1, y + h, z1], [x0, y + h, z1]], tone(color, .16));
    face([[x0, y + h, z1], [x1, y + h, z1], [x1, y, z1], [x0, y, z1]], color);
    face([[x1, y + h, z0], [x1, y + h, z1], [x1, y, z1], [x1, y, z0]], tone(color, -.24));
  }
  function projector(w, h, camY){
    const k = Math.min(w / 330, h / 520);
    return (x, y, z) => [w / 2 + (x - z) * CX * k, h * .52 + ((x + z) * CY - (y - camY)) * k];
  }

  const CSS = `.g-stack-tower{touch-action:none;cursor:pointer}
.g-stack-tower .kit-stage{padding:0}`;

  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit;
    const k = kit.frame(el); k.root.classList.add('g-stack-tower');
    const O = ctx.opts || {};
    let s = create(O), raf = 0, last = performance.now(), camY = 0, falling = [], rings = [], word = null, rep = null, best = ctx.best.get() || 0, flash = 0, zoom = 0, history = [SIZE];
    const hud = () => k.stats([['Height', height(s)], ['Best', Math.max(best, height(s))], ['Streak', s.streak]]);
    function restart(){ if (rep) rep.close(); rep = null; s = create(O); camY = 0; falling = []; rings = []; word = null; zoom = 0; history = [SIZE]; hud(); }
    function tap(){
      if (s.over) return;
      const level = s.stack.length, r = drop(s);
      if (!r) return;
      if (r.cut) falling.push({ b: r.cut, y: level * TALL, vy: 0, t: 0, color: colorOf(level), off: r.miss ? 0 : Math.sign((r.cut.x - s.stack[s.stack.length - 1].x) || (r.cut.z - s.stack[s.stack.length - 1].z)), axis: r.cut.w < r.cut.d ? 'x' : 'z' });
      if (r.miss) return finish();
      const top = s.stack[s.stack.length - 1];
      history.push(Math.round(Math.min(top.w, top.d)));
      if (r.perfect) {
        rings.push({ b: top, y: level * TALL, t: 0 });
        word = { text: r.grew ? 'Perfect, wider' : s.streak > 1 ? 'Perfect x' + s.streak : 'Perfect', t: 0 };
        ctx.sfx(s.streak > 2 ? 'good' : 'pop');
      } else ctx.sfx('place');
      hud();
    }
    function finish(){
      ctx.sfx('lose');
      const n = height(s), isBest = n > best;
      if (isBest) { best = n; ctx.best.set(n); }
      rep = A.ui.report(el, { title: isBest ? 'New best: ' + n : 'Height ' + n, series: history.length > 5 ? [{ name: 'Width', color: '#3b6ea8', data: history }] : [], xLabel: 'Block', yLabel: 'Narrowest side', stats: [['Best', best], ['Perfect drops', s.perfects], ['Longest streak', s.bestStreak]], buttons: [{ label: 'Play again', primary: true, onClick: restart }] });
      hud();
    }
    const cv = kit.canvas(k.stage, (g, w, h) => {
      g.fillStyle = flash > 0 ? '#fff' : '#faf8f3'; g.fillRect(0, 0, w, h);
      let P = projector(w, h, camY);
      if (zoom > 0) {                                          // pull back to show the whole tower at the end
        const tall = s.stack.length * TALL, k0 = Math.min(w / 330, h / 520), fit = Math.min(k0, h * .62 / (tall + 140));
        const kk = k0 + (fit - k0) * zoom, cy = camY + (tall / 2 - camY) * zoom;
        P = (x, y, z) => [w / 2 + (x - z) * CX * kk, h * (.52 - .09 * zoom) + ((x + z) * CY - (y - cy)) * kk];
      }
      const from = zoom > 0 ? 0 : Math.max(0, s.stack.length - 22);
      // the base runs down off the screen
      if (!from) block(g, s.stack[0], -600, 600, '#8b867b', P);
      for (let i = from; i < s.stack.length; i++) block(g, s.stack[i], i * TALL, TALL, i ? colorOf(i) : '#8b867b', P);
      for (const r of rings) {
        const e = r.t / .45, m = 4 + e * 26;
        const b = r.b, pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => P(b.x + a * (b.w / 2 + m), r.y, b.z + c * (b.d / 2 + m)));
        g.beginPath(); pts.forEach(p => g.lineTo(p[0], p[1])); g.closePath(); g.strokeStyle = '#1a1a1a'; g.globalAlpha = 1 - e; g.lineWidth = 3; g.stroke(); g.globalAlpha = 1;
      }
      for (const f of falling) { g.globalAlpha = Math.max(0, 1 - f.t * 1.2); block(g, f.b, f.y, TALL, f.color, P); g.globalAlpha = 1; }
      if (!s.over) block(g, s.cur, s.stack.length * TALL, TALL, colorOf(s.stack.length), P);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (!s.over) { g.fillStyle = '#1a1a1a'; g.font = '700 54px Georgia, serif'; g.fillText(String(height(s)), w / 2, 50); }
      if (word) { g.globalAlpha = Math.max(0, 1 - word.t / .8); g.fillStyle = '#1a1a1a'; g.font = '700 18px system-ui, sans-serif'; g.fillText(word.text, w / 2, 98 - word.t * 16); g.globalAlpha = 1; }
      if (!height(s) && !s.over) { g.fillStyle = '#6f6b63'; g.font = '15px system-ui, sans-serif'; g.fillText('Tap or press space to drop', w / 2, h - 22); }
    });
    cv.el.addEventListener('pointerdown', e => { e.preventDefault(); tap(); });
    const unkeys = kit.keys((key, down) => { if (down && (key === ' ' || key === 'Enter' || key === 'ArrowDown')) { if (s.over) restart(); else tap(); } });
    function frame(now){
      raf = requestAnimationFrame(frame);
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      step(s, dt);
      camY += (Math.max(0, (s.stack.length - 3) * TALL) - camY) * Math.min(1, dt * 7);
      for (const f of falling) { f.t += dt; f.vy += 900 * dt; f.y -= f.vy * dt; if (f.off) f.b[f.axis] += f.off * 40 * dt; }
      falling = falling.filter(f => f.t < 1);
      for (const r of rings) r.t += dt;
      rings = rings.filter(r => r.t < .45);
      if (word) { word.t += dt; if (word.t > .8) word = null; }
      if (s.over) zoom = Math.min(1, zoom + dt * 1.6);
      cv.redraw();
    }
    hud();
    raf = requestAnimationFrame(frame);
    return { destroy(){ cancelAnimationFrame(raf); unkeys(); if (rep) rep.close(); cv.destroy(); k.destroy(); } };
  }

  function cover(){
    let r = '<rect width="512" height="512" fill="#faf8f3"/>';
    const P = (x, y, z) => [256 + (x - z) * CX * 1.7, 330 + ((x + z) * CY - y) * 1.7];
    const bl = (x, z, y, color) => {
      const f = (pts, fill) => { r += `<path d="M${pts.map(p => P(p[0], p[1], p[2]).map(v => v.toFixed(0)).join(' ')).join('L')}Z" fill="${fill}"/>`; };
      const a = x - 50, b = x + 50, c = z - 50, d = z + 50;
      f([[a, y + 34, c], [b, y + 34, c], [b, y + 34, d], [a, y + 34, d]], tone(color, .16));
      f([[a, y + 34, d], [b, y + 34, d], [b, y, d], [a, y, d]], color);
      f([[b, y + 34, c], [b, y + 34, d], [b, y, d], [b, y, c]], tone(color, -.24));
    };
    ['#c4503e', '#d67d2c', '#e3b23c', '#4d8a5c', '#2f8c88'].forEach((c, i) => bl(0, 0, i * 34 - 40, c));
    bl(-62, 0, 150, '#3b6ea8');
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade && window.Arcade.css) window.Arcade.css(CSS);
  Arcade.register({
    id: 'stack-tower', title: 'Stack Up', tagline: 'One tap. Line them up.', cat: 'arcade',
    how: 'Tap to drop the sliding block on the tower. Whatever hangs over is cut off. Land four perfect drops in a row to start winning width back.',
    colors: ['#d67d2c', '#6b3a10'], kind: 'solo', modes: [],
    options: [
      { id: 'speed', label: 'Block speed', type: 'select', choices: [{ v: 'slow', label: 'Slow' }, { v: 'normal', label: 'Normal' }, { v: 'fast', label: 'Fast' }], default: 'normal' },
      { id: 'window', label: 'Perfect drop window', hint: 'How close counts as perfect.', type: 'select', choices: [{ v: 'easy', label: 'Wide' }, { v: 'normal', label: 'Normal' }, { v: 'hard', label: 'Tight' }], default: 'normal' }
    ],
    cover, mount,
    sim: { SIZE, TOL, create, step, drop, height }
  });
})();
