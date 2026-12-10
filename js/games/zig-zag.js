/* Zig Zag: a ball rolls along a narrow path and turns on every tap. Turn at the corner or fall. Gaps are hopped on their own. */
(function(){
  'use strict';
  const LW = 360, LH = 640, HW = .95, PERFECT = .22, HOPPRE = .7, TX = 27, TY = 16, DEPTH = 15, BUF = 12, FALL = 34, PSX = 180, PSY = 450;
  const INK = '#1a1a1a', PAPER = '#faf8f3';
  function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* ---------- rules ---------- */
  let SPD = 1;
  const speedAt = k => Math.min(9.5, 4.4 + .1 * k) * SPD;
  const tierAt = k => Math.min(1, k / 60);
  const minLeg = sp => Math.max(.55 * sp, 2 * HW + 1.2);       // seconds between two corner windows never drop below 0.55
  function create(seed){
    const s = { seed: seed | 0, r: rng((seed | 0) * 7919 + 3), legs: [], cur: 0, m: 0, u: 0, v: 0, tick: 0, started: false, over: false, fall: 0, air: false, buf: 0, score: 0, turns: 0, perfects: 0, streak: 0, best: 0, gems: 0, errs: [], ev: [], sp: speedAt(0), lastErr: 0 };
    s.legs.push({ k: 0, ax: 0, x: 0, y: 0, L: 7, gaps: [], gems: [] });
    extend(s);
    return s;
  }
  function extend(s){
    while (s.legs.length < s.cur + 26) {
      const p = s.legs[s.legs.length - 1], k = p.k + 1, ax = k % 2, sp = speedAt(k), r = s.r;
      const x = p.ax === 0 ? p.x + p.L : p.x, y = p.ax === 1 ? p.y + p.L : p.y;
      const wantGap = k >= 3 && r() < .1 + .45 * tierAt(k), gl = 1 + Math.round(r() * 5) / 10;
      let L = minLeg(sp) + r() * (2.4 + 2.2 * (1 - tierAt(k)));
      const gaps = [];
      if (wantGap) { const a = 1.9 + Math.round(r() * 8) / 10, need = a + gl + HOPPRE + .6 + HW; if (L < need + .3) L = need + .3 + r(); gaps.push([a, a + gl]); }
      const gems = [];
      if (r() < .5) { let sGem = 1.4 + r() * (L - 2.6); if (!gaps.length || sGem < gaps[0][0] - 1.3 || sGem > gaps[0][1] + 1.3) gems.push({ s: Math.round(sGem * 10) / 10, got: false }); }
      s.legs.push({ k, ax, x, y, L: Math.ceil(L * 10) / 10, gaps, gems });
    }
  }
  const alongOf = (leg, u, v) => leg.ax === 0 ? [u - leg.x, v - leg.y] : [v - leg.y, u - leg.x];
  function onGround(s){
    for (let k = Math.max(0, s.cur - 1); k <= s.cur + 1; k++) {
      const leg = s.legs[k]; if (!leg) continue;
      const [a, p] = alongOf(leg, s.u, s.v);
      if (Math.abs(p) > HW || a < -HW || a > leg.L + HW) continue;
      let hole = false; for (const [g0, g1] of leg.gaps) if (a > g0 && a < g1) hole = true;
      if (!hole) return true;
    }
    return false;
  }
  function turn(s){
    const leg = s.legs[s.cur];
    if (s.m !== leg.ax) { return; }
    const [a] = alongOf(leg, s.u, s.v), e = a - leg.L;
    s.m ^= 1;
    if (Math.abs(e) <= HW) {
      s.cur++; s.turns++; s.score += 1; s.errs.push(Math.round(Math.abs(e) * 100) / 100); s.lastErr = e;
      const perfect = Math.abs(e) <= PERFECT;
      if (perfect) { s.perfects++; s.streak++; s.best = Math.max(s.best, s.streak); s.score += 1; } else s.streak = 0;
      s.ev.push({ t: 'turn', perfect, e, streak: s.streak });
      extend(s);
    } else s.ev.push({ t: 'turn', off: true, e });
  }
  function tap(s){
    if (s.over || s.fall) return;
    if (!s.started) { s.started = true; return; }
    if (s.air) { s.buf = BUF; return; }
    turn(s);
  }
  function step(s){
    if (s.over) return;
    s.ev.length = 0; s.tick++;
    if (!s.started) return;
    const sp = speedAt(s.cur); s.sp = sp;
    if (!s.fall && s.buf > 0 && !s.air) { s.buf = 0; turn(s); } else if (s.buf > 0) s.buf--;
    s.u += s.m === 0 ? sp / 60 : 0; s.v += s.m === 1 ? sp / 60 : 0;
    if (s.fall) { if (++s.fall > FALL) { s.over = true; s.ev.push({ t: 'over' }); } return; }
    // hop over a gap: the ball is in the air from a little before the gap to a little after it
    const leg = s.legs[s.cur], was = s.air; s.air = false;
    if (s.m === leg.ax) { const [a] = alongOf(leg, s.u, s.v); for (const [g0, g1] of leg.gaps) if (a >= g0 - HOPPRE && a < g1 + HOPPRE) { s.air = true; s.hop = (a - (g0 - HOPPRE)) / (g1 - g0 + 2 * HOPPRE); } }
    if (s.air && !was) s.ev.push({ t: 'hop' });
    if (!s.air && was) s.ev.push({ t: 'land' });
    if (!s.air && !onGround(s)) { s.fall = 1; s.ev.push({ t: 'fall' }); return; }
    // gems on the leg
    for (let k = s.cur; k <= s.cur + 1; k++) { const l = s.legs[k]; if (!l) continue; for (const g of l.gems) if (!g.got) { const gu = l.ax === 0 ? l.x + g.s : l.x, gv = l.ax === 1 ? l.y + g.s : l.y; if (Math.hypot(gu - s.u, gv - s.v) < .6) { g.got = true; s.gems++; s.score += 3; s.ev.push({ t: 'gem' }); } } }
    s.dist = s.u + s.v;
    while (s.legs.length < s.cur + 26) extend(s);
  }

  /* ---------- drawing: flat path with a thin side face, seen from a low angle ---------- */
  const proj = (u, v, pu, pv) => [PSX + ((u - pu) - (v - pv)) * TX, PSY - ((u - pu) + (v - pv)) * TY];
  function quad(g, pts, fill, stroke){ g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.stroke(); } }
  function drawPath(g, s, pu, pv){
    const from = Math.max(0, s.cur - 3), to = Math.min(s.legs.length - 1, s.cur + 14);
    g.lineWidth = 2; g.lineJoin = 'round';
    for (let k = to; k >= from; k--) {
      const leg = s.legs[k], segs = []; let a0 = -HW;
      for (const [g0, g1] of leg.gaps) { segs.push([a0, g0]); a0 = g1; } segs.push([a0, leg.L + HW]);
      const P = (a, p) => leg.ax === 0 ? proj(leg.x + a, leg.y + p, pu, pv) : proj(leg.x + p, leg.y + a, pu, pv);
      for (const [a, b] of segs) {
        const c = [P(a, -HW), P(b, -HW), P(b, HW), P(a, HW)];
        // side faces: the two edges that face the camera (lower on screen)
        const down = c.map(p => [p[0], p[1] + DEPTH]);
        quad(g, [c[3], c[0], down[0], down[3]], '#bdb6a5', INK);
        quad(g, [c[0], c[1], down[1], down[0]], '#bdb6a5', INK);
        quad(g, [c[2], c[3], down[3], down[2]], '#bdb6a5', INK);
        quad(g, [c[1], c[2], down[2], down[1]], '#bdb6a5', INK);
      }
      for (const [a, b] of segs) {
        const c = [P(a, -HW), P(b, -HW), P(b, HW), P(a, HW)];
        quad(g, c, '#fff', INK);
        g.strokeStyle = '#e4dfd2'; g.lineWidth = 1;
        for (let t = Math.ceil(a); t < b; t += 1) { const q0 = P(t, -HW), q1 = P(t, HW); g.beginPath(); g.moveTo(q0[0], q0[1]); g.lineTo(q1[0], q1[1]); g.stroke(); }
        g.lineWidth = 2;
      }
      for (const gm of leg.gems) if (!gm.got) { const [x, y] = P(gm.s, 0); g.fillStyle = '#d67d2c'; g.strokeStyle = INK; g.lineWidth = 2; quad(g, [[x, y - 14], [x + 8, y - 6], [x, y + 2], [x - 8, y - 6]], '#d67d2c', INK); }
    }
  }

  const CSS = `.g-zig-zag{touch-action:none}
.g-zig-zag .kit-stage{padding:0}`;

  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit;
    SPD = { slow: .85, fast: 1.15 }[(ctx.opts || {}).speed] || 1;
    const O = ctx.opts || {};
    if (O.sound === false) ctx = Object.assign({}, ctx, { sfx(){} });
    const k = kit.frame(el); k.root.classList.add('g-zig-zag');
    let s = create((Date.now() & 0xffff) + 1), raf = 0, last = performance.now(), acc = 0, rep = null, best = ctx.best.get() || 0, pops = [], rings = [], shake = 0, dirT = 0, how = null;
    const hud = () => k.stats([['Score', s.score], ['Best', Math.max(best, s.score)], ['Streak', s.streak]]);
    function restart(){ if (rep) { rep.close(); rep = null; } s = create((Date.now() & 0xffff) + 1); pops = []; rings = []; shake = 0; dirT = 0; hud(); k.note('Tap to turn at every corner'); }
    function finish(){
      const isBest = s.score > best;
      if (isBest) { best = s.score; ctx.best.set(s.score); }
      ctx.sfx('lose');
      rep = A.ui.report(el, { title: isBest ? 'New best: ' + s.score : s.score + ' points', sub: s.turns + ' turns', series: s.errs.length > 5 ? [{ name: 'Distance from the corner', color: '#3b6ea8', data: s.errs }] : [], xLabel: 'Corner', yLabel: 'How far from the corner when you tapped (tiles)', stats: [['Best', best], ['Turns', s.turns], ['Perfect', s.perfects], ['Longest perfect run', s.best], ['Gems', s.gems]], buttons: [{ label: 'Play again', primary: true, onClick: restart }] });
      hud();
    }
    function press(){
      if (s.over) return;
      const started = s.started; tap(s); if (!started) k.note('');
    }
    function drain(){
      for (const e of s.ev) {
        if (e.t === 'turn') {
          if (e.off) { ctx.sfx('bad'); continue; }
          ctx.sfx(e.perfect ? 'pop' : 'tap'); dirT = 0;
          if (O.words !== false) pops.push({ text: e.perfect ? (e.streak > 1 ? 'Perfect x' + e.streak : 'Perfect') : e.e < 0 ? 'Early' : 'Late', t: 0, c: e.perfect ? '#4d8a5c' : '#6f6b63' });
          rings.push({ u: s.legs[s.cur].x, v: s.legs[s.cur].y, t: 0 });
        } else if (e.t === 'gem') ctx.sfx('good');
        else if (e.t === 'hop') ctx.sfx('whoosh');
        else if (e.t === 'fall') { shake = 8; }
        else if (e.t === 'over') finish();
      }
      hud();
    }
    const cv = kit.canvas(k.stage, (g, w, h) => {
      const S = w / LW; g.save(); g.scale(S, S);
      const al = s.over ? 0 : acc * 60, sp = s.started ? s.sp : 0;
      const pu = s.u + (s.m === 0 ? sp / 60 * al : 0), pv = s.v + (s.m === 1 ? sp / 60 * al : 0);
      const sx = shake && O.shake !== false ? Math.sin(shake * 2.9) * shake * .5 : 0; g.translate(sx, 0);
      g.fillStyle = PAPER; g.fillRect(-10, 0, LW + 20, LH);
      // faint far lines slide by to show speed
      g.strokeStyle = '#ece7da'; g.lineWidth = 1;
      for (let i = -12; i < 14; i++) { const o = (((pu + pv) % 3) + 3) % 3, y = PSY - (i * 3 - o) * TY * 2; g.beginPath(); g.moveTo(0, y); g.lineTo(LW, y); g.stroke(); }
      drawPath(g, s, pu, pv);
      for (const r of rings) { const [x, y] = proj(r.u, r.v, pu, pv); g.globalAlpha = 1 - r.t / .4; g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); g.ellipse(x, y, 10 + r.t * 60, (10 + r.t * 60) * .6, 0, 0, 6.2832); g.stroke(); g.globalAlpha = 1; }
      // ball
      let by = PSY, scale = 1, rise = 0;
      if (s.air) { const hp = Math.min(1, Math.max(0, s.hop + (sp / 60 * al) / 3)); rise = Math.sin(hp * Math.PI) * 30; }
      if (s.fall) { const f = (s.fall + al) / FALL; by = PSY + f * f * 150; scale = Math.max(.2, 1 - f * .6); }
      g.fillStyle = 'rgba(26,26,26,.22)'; if (!s.fall) { g.beginPath(); g.ellipse(PSX, PSY + 3, 12 - rise * .12, 6 - rise * .06, 0, 0, 6.2832); g.fill(); }
      g.save(); g.translate(PSX, by - 10 - rise); g.scale(scale, scale);
      g.fillStyle = INK; g.beginPath(); g.arc(0, 0, 11.5, 0, 6.2832); g.fill();
      g.strokeStyle = PAPER; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 6, s.m ? 3.4 : -.3, s.m ? 5.2 : 1.5); g.stroke();
      g.restore();
      for (const p of pops) { g.globalAlpha = Math.max(0, 1 - p.t / .7); g.fillStyle = p.c; g.font = '700 18px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(p.text, LW / 2, 150 - p.t * 30); g.globalAlpha = 1; }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK; g.font = '700 50px Georgia, serif'; g.globalAlpha = .9; g.fillText(String(s.score), LW / 2, 84); g.globalAlpha = 1;
      if (!s.started) { g.fillStyle = PAPER; g.fillRect(24, 214, LW - 48, 112); g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(24, 214, LW - 48, 112); g.fillStyle = INK; g.font = '700 26px Georgia, serif'; g.fillText('Zig Zag', LW / 2, 250); g.fillStyle = '#6f6b63'; g.font = '14px system-ui, sans-serif'; g.fillText('Tap to start, then tap at every corner', LW / 2, 280); g.fillText('Close to the middle of a corner is perfect', LW / 2, 302); }
      g.restore();
    }, LW / LH);
    cv.el.addEventListener('pointerdown', e => { e.preventDefault(); press(); });
    const unkeys = kit.keys((key, down) => { if (!down) return; if (s.over) { if (key === 'Enter' || key === ' ') restart(); return; } if (key === ' ' || key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'Enter') press(); });
    function frame(now){
      raf = requestAnimationFrame(frame);
      acc += Math.min(.1, (now - last) / 1000); last = now;
      while (acc >= 1 / 60) {
        acc -= 1 / 60;
        step(s); drain();
        for (const p of pops) p.t += 1 / 60; pops = pops.filter(p => p.t < .7);
        for (const r of rings) r.t += 1 / 60; rings = rings.filter(r => r.t < .4);
        if (shake > 0) shake--;
      }
      cv.redraw();
    }
    hud(); k.note('Tap to turn at every corner');
    how = A.ui.howTo(el, { title: 'Zig Zag', key: 'zig-zag', steps: ['The ball rolls by itself. Tap to turn it, once at every corner of the path.', 'Tap when the ball is over the corner. A little early or late still works, but the ball falls if it leaves the path.', 'Gaps are hopped automatically, and taps during a hop wait for the landing. Orange gems are worth three points.'] });
    raf = requestAnimationFrame(frame);
    return { destroy(){ cancelAnimationFrame(raf); unkeys(); if (rep) rep.close(); if (how) how.close(); cv.destroy(); k.destroy(); } };
  }

  function cover(){
    let r = '<rect width="512" height="512" fill="#faf8f3"/>';
    const P = (u, v) => [256 + (u - v) * 36, 430 - (u + v) * 21];
    const tile = (pts, fill) => `<path d="M${pts.map(p => p[0].toFixed(0) + ' ' + p[1].toFixed(0)).join('L')}Z" fill="${fill}" stroke="#1a1a1a" stroke-width="6" stroke-linejoin="round"/>`;
    const slab = (u0, v0, u1, v1) => {
      const w = 1.1, ua = Math.min(u0, u1) - (u0 === u1 ? w : 0), ub = Math.max(u0, u1) + (u0 === u1 ? w : 0), va = Math.min(v0, v1) - (v0 === v1 ? w : 0), vb = Math.max(v0, v1) + (v0 === v1 ? w : 0);
      const c = [P(ua, va), P(ub, va), P(ub, vb), P(ua, vb)];
      const d = c.map(p => [p[0], p[1] + 20]);
      r += tile([c[3], c[0], d[0], d[3]], '#bdb6a5') + tile([c[0], c[1], d[1], d[0]], '#bdb6a5') + tile([c[1], c[2], d[2], d[1]], '#bdb6a5');
      return c;
    };
    const legs = [[0, 0, 0, 3.6], [0, 3.6, 3.4, 3.6], [3.4, 3.6, 3.4, 7.2]];
    const tops = [];
    for (let i = legs.length - 1; i >= 0; i--) tops.push(slab(...legs[i]));
    tops.forEach(c => { r += tile(c, '#ffffff'); });
    const b = P(0, 1.2);
    r += `<ellipse cx="${b[0].toFixed(0)}" cy="${(b[1] + 6).toFixed(0)}" rx="26" ry="11" fill="#1a1a1a" opacity=".22"/><circle cx="${b[0].toFixed(0)}" cy="${(b[1] - 22).toFixed(0)}" r="26" fill="#1a1a1a"/><path d="M${(b[0] - 11).toFixed(0)} ${(b[1] - 22).toFixed(0)} A12 12 0 0 1 ${(b[0] + 5).toFixed(0)} ${(b[1] - 33).toFixed(0)}" stroke="#faf8f3" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    const gm = P(1.8, 3.6); r += tile([[gm[0], gm[1] - 34], [gm[0] + 15, gm[1] - 18], [gm[0], gm[1] - 2], [gm[0] - 15, gm[1] - 18]], '#d67d2c');
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade) { if (window.Arcade.css) window.Arcade.css(CSS); if (window.Arcade.kit) window.Arcade.kit.paper.add('zig-zag'); }
  Arcade.register({
    id: 'zig-zag', title: 'Zig Zag', tagline: 'One tap. Turn at every corner.', cat: 'arcade',
    how: 'The ball rolls along a narrow path and turns every time you tap. Tap at each corner, ideally right over it. Miss the corner and the ball falls. Gaps are hopped on their own, and the path gets faster.',
    colors: ['#ffffff', '#1a1a1a'], kind: 'solo', modes: [],
    options: [
      { id: 'speed', label: 'Ball speed', hint: 'Faster is harder. Best score is shared.', type: 'select', choices: [{ v: 'slow', label: 'Slow' }, { v: 'normal', label: 'Normal' }, { v: 'fast', label: 'Fast' }], default: 'normal' },
      { id: 'words', label: 'Show Perfect, Early, Late', hint: 'Words that tell you how close your tap was to the corner.', type: 'toggle', default: true },
      { id: 'shake', label: 'Screen shake', hint: 'A small shake when the ball falls.', type: 'toggle', default: true },
      { id: 'sound', label: 'Sound effects', hint: 'Turn the sounds off or on.', type: 'toggle', default: true }
    ],
    cover, mount,
    sim: { HW, PERFECT, HOPPRE, BUF, FALL, speedAt, tierAt, minLeg, create, step, tap, onGround, extend }
  });
})();
