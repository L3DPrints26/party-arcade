/* Color Gate: bars of color slide down. Tap to switch your shape to the next color so it matches each bar as it passes.
   The simulation is pure and fixed at 60 Hz (G.sim). The gap between two bars is always long enough for the taps
   it needs, so every pattern can be played, and the tight ones leave only a short window. */
(function(){
  'use strict';
  const VW = 360, VH = 640, DT = 1 / 60, PY = 510, HH = 15, R = 19;
  const COLORS = ['#c4503e', '#3b6ea8', '#e3b23c', '#4d8a5c'];
  const NAMES = ['Red', 'Blue', 'Yellow', 'Green'];
  const INK = '#1a1a1a', PAPER = '#faf8f3';

  function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* ---------- rules ---------- */
  const TUNE = { sp: 1 };                    // set from the menu options in mount(); neutral by default
  const speedAt = n => (165 + Math.min(165, n * 3.4)) * TUNE.sp;
  const colorsAt = n => n < 6 ? 2 : n < 24 ? 3 : 4;
  const tierAt = n => n < 6 ? 0 : n < 14 ? 1 : n < 24 ? 2 : n < 38 ? 3 : n < 55 ? 4 : 5;
  const TIERS = ['Singles', 'Three colors', 'Pairs', 'Four colors', 'Quick runs', 'Bursts'];
  const need = (from, to, nc) => (to - from + nc) % nc;               // taps to get from one color to the next
  // clear space (px) between two bars so the taps fit: leave the first bar, tap, arrive at the second
  const clearFor = (speed, taps, slack) => 2 * HH + speed * (taps ? (.12 + .165 * taps) * slack : .05);

  function create(seed){
    const s = { r: rng(seed), t: 0, bands: [], color: 0, score: 0, gen: 0, taps: 0, over: false, dead: 0, topY: 150, lastC: 0, hits: 0, window: 0, tight: 0, pops: [] };
    fill(s);
    return s;
  }
  function addBand(s, c, h, slack){
    const speed = speedAt(s.gen) * 1.12, nc = colorsAt(s.gen), taps = c === s.lastC ? 0 : need(s.lastC, c, nc);
    const clear = s.gen === 0 ? 260 : clearFor(speed, taps, slack) + (c === s.lastC ? 70 : 0);
    const y = s.topY - clear - h;
    s.bands.push({ y, h, c, passed: false, taps, slack, nc, clear, idx: s.gen });
    s.topY = y; s.lastC = c; s.gen++;
  }
  function pattern(s){
    const r = s.r, n = s.gen, t = tierAt(n), nc = colorsAt(n), pick = () => Math.floor(r() * nc), other = c => (c + 1 + Math.floor(r() * (nc - 1))) % nc;
    const hh = () => 34 + Math.floor(r() * 5) * 6;
    const easy = 1.9 - Math.min(.5, n * .014);                       // comfortable spacing that tightens
    if (t === 0) { addBand(s, other(s.lastC), hh(), 2.2); return; }
    if (t === 1) { addBand(s, r() < .85 ? other(s.lastC) : s.lastC, hh(), easy); return; }
    if (t === 2) { const a = other(s.lastC); addBand(s, a, hh(), easy); addBand(s, other(a), 28, 1.45); return; }
    if (t === 3) {
      if (r() < .45) { const a = (s.lastC + 1) % nc; addBand(s, a, hh(), easy); addBand(s, (a + 1) % nc, 26, 1.3); addBand(s, (a + 2) % nc, 26, 1.3); }
      else addBand(s, other(s.lastC), hh(), easy);
      return;
    }
    if (t === 4) {
      const k = r(), a = (s.lastC + 2 + Math.floor(r() * 2)) % nc;           // a jump of two or three taps
      if (k < .5) { addBand(s, a, 24, 1.15); addBand(s, other(a), 24, 1.25); }
      else { addBand(s, a, hh(), 1.35); addBand(s, (a + 1) % nc, 24, 1.15); addBand(s, (a + 3) % nc, 24, 1.15); }
      return;
    }
    // bursts: four or five quick bars, then a long calm one
    const len = 4 + Math.floor(r() * 2); let c = s.lastC;
    for (let i = 0; i < len; i++) { c = r() < .7 ? (c + 1) % nc : other(c); addBand(s, c, 22 + Math.floor(r() * 3) * 4, 1.05 + r() * .12); }
    addBand(s, other(c), 80, 1.6);
  }
  function fill(s){ while (s.topY > -700) pattern(s); }

  // the color cycle has the size the next bar needs
  const cycleOf = s => { for (const b of s.bands) if (!b.passed) return b.nc; return colorsAt(s.score); };
  function tap(s){ if (s.over) return false; s.color = (s.color + 1) % cycleOf(s); s.taps++; s.lastTap = s.t; s.pops.push({ t: 0 }); return true; }
  // which bar the shape touches (overlap more than 2 px), or null
  function touching(s, b){ const o = Math.min(b.y + b.h, PY + HH) - Math.max(b.y, PY - HH); return o > 2; }
  function step(s){
    const ev = [];
    if (s.over) { s.dead++; return ev; }
    s.t++;
    const sp = speedAt(s.score) * DT;
    for (const b of s.bands) {
      b.y += sp;
      if (touching(s, b) && b.c !== s.color) { s.over = true; s.hit = b; ev.push('die'); return ev; }
      if (!b.passed && b.y > PY + HH) { b.passed = true; s.score++; ev.push('pass'); if (colorsAt(s.score) > colorsAt(s.score - 1) || tierAt(s.score) > tierAt(s.score - 1)) ev.push('tier'); }
    }
    s.topY += sp;
    while (s.bands.length && s.bands[0].y > VH + 40) s.bands.shift();
    for (const p of s.pops) p.t += DT; s.pops = s.pops.filter(p => p.t < .25);
    fill(s);
    return ev;
  }
  // timing window of a switch: seconds between leaving bar a and touching bar b (what a player has to tap in)
  function windowBetween(a, b, speed){ return (a.y - (b.y + b.h) - 2 * HH) / speed; }
  // test pilot: waits until the shape is clear of every bar, then switches toward the next bar's color, `lag` frames slower than a perfect tapper
  function pilot(s, lag){
    let ahead = null;
    for (const b of s.bands) if (!b.passed && (!ahead || b.y > ahead.y)) ahead = b;
    if (!ahead || touching(s, ahead) || ahead.c === s.color) return false;
    return s.t - (s.lastTap === undefined ? -99 : s.lastTap) >= 7 + (lag || 0);
  }

  /* ---------- drawing ---------- */
  function glyph(g, k, x, y, r, col){
    g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 3; g.beginPath();
    if (k === 0) g.arc(x, y, r, 0, 7);
    else if (k === 1) g.rect(x - r, y - r, r * 2, r * 2);
    else if (k === 2) { g.moveTo(x, y - r - 1); g.lineTo(x + r + 1, y + r); g.lineTo(x - r - 1, y + r); g.closePath(); }
    else { g.moveTo(x, y - r - 2); g.lineTo(x + r + 2, y); g.lineTo(x, y + r + 2); g.lineTo(x - r - 2, y); g.closePath(); }
    g.fill();
  }
  function draw(g, s, v){
    g.fillStyle = PAPER; g.fillRect(0, 0, VW, VH);
    // lane lines
    g.strokeStyle = '#e4dfd2'; g.lineWidth = 1; g.setLineDash([4, 8]); g.beginPath(); g.moveTo(VW / 2, 0); g.lineTo(VW / 2, VH); g.stroke(); g.setLineDash([]);
    for (const b of s.bands) {
      if (b.y > VH || b.y + b.h < 0) continue;
      g.fillStyle = COLORS[b.c]; g.fillRect(-3, b.y, VW + 6, b.h); g.strokeStyle = INK; g.lineWidth = 2.5; g.strokeRect(-3, b.y, VW + 6, b.h);
      const gr = Math.min(v.shapes ? 10 : 7, b.h / 2 - (v.shapes ? 3 : 5));
      if (gr > (v.shapes ? 2 : 3)) for (let x = 36; x < VW; x += (v.shapes ? 48 : 72)) glyph(g, b.c, x + (b.c * 11) % 30, b.y + b.h / 2, gr, 'rgba(250,248,243,.92)');
    }
    g.fillStyle = PAPER; g.fillRect(0, 0, VW, 116); g.strokeStyle = '#d9d4c8'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 116); g.lineTo(VW, 116); g.stroke();
    // shape and its pulse
    for (const p of s.pops) { g.strokeStyle = INK; g.globalAlpha = 1 - p.t / .25; g.lineWidth = 2; g.beginPath(); g.arc(VW / 2, PY, R + p.t * 120, 0, 7); g.stroke(); }
    g.globalAlpha = 1;
    if (!s.over || s.dead < 3) {
      g.fillStyle = COLORS[s.color]; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.arc(VW / 2, PY, R, 0, 7); g.fill(); g.stroke();
      glyph(g, s.color, VW / 2, PY, 7, 'rgba(250,248,243,.95)');
    }
    for (const q of v.bits) { g.fillStyle = q.c; g.strokeStyle = INK; g.lineWidth = 1.5; g.globalAlpha = Math.max(0, 1 - q.t / .8); g.fillRect(q.x - 5, q.y - 5, 10, 10); g.strokeRect(q.x - 5, q.y - 5, 10, 10); }
    g.globalAlpha = 1;
    // next color chip
    const nc = cycleOf(s), nx = (s.color + 1) % nc;
    if (v.next !== false) {
    g.fillStyle = PAPER; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.arc(VW / 2, PY + 62, 15, 0, 7); g.fill(); g.stroke();
    g.fillStyle = COLORS[nx]; g.beginPath(); g.arc(VW / 2, PY + 62, 10, 0, 7); g.fill();
    g.fillStyle = '#6f6b63'; g.font = '12px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('next', VW / 2, PY + 90);
    if (v.shapes) glyph(g, nx, VW / 2, PY + 62, 4, 'rgba(250,248,243,.95)');
    }
    g.fillStyle = INK; g.font = '700 54px Georgia, serif'; g.fillText(String(s.score), VW / 2, 52);
    g.fillStyle = '#6f6b63'; g.font = '13px system-ui, sans-serif'; g.fillText(TIERS[tierAt(s.score)] + ', ' + nc + ' colors', VW / 2, 92);
    if (v.word) { g.globalAlpha = Math.max(0, 1 - v.word.t / 1.4); g.fillStyle = INK; g.font = '700 17px system-ui, sans-serif'; g.fillText(v.word.text, VW / 2, 126 - v.word.t * 10); g.globalAlpha = 1; }
    if (!s.taps && s.t < 200) { g.fillStyle = '#6f6b63'; g.font = '15px system-ui, sans-serif'; g.fillText('Tap to switch color', VW / 2, PY - 70); }
  }

  const CSS = `.g-color-gate{touch-action:none;cursor:pointer}.g-color-gate .kit-stage{padding:0}`;

  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit;
    const o = ctx.opts || {};
    TUNE.sp = { slow: .8, normal: 1, fast: 1.2 }[o.speed] || 1;
    if (o.sound === false) ctx = Object.assign({}, ctx, { sfx(){} });
    const k = kit.frame(el); k.root.classList.add('g-color-gate');
    let s = create((Math.random() * 4e9) >>> 0), raf = 0, last = performance.now(), acc = 0, rep = null, reported = false;
    const v = { bits: [], word: null, shapes: !!o.shapes, next: o.next !== false };
    if (typeof window !== 'undefined') { window.__pl = window.__pl || {}; window.__pl['color-gate'] = () => s; }   // read-only hook for the visual checks
    let best = ctx.save.get('best', 0) || 0, runs = ctx.save.get('runs', 0) || 0, hist = [];
    const hud = () => k.stats([['Gates', s.score], ['Best', Math.max(best, s.score)]]);
    const how = A.ui.howTo(el, { title: 'Color Gate', key: 'color-gate', steps: ['Tap anywhere or press space to switch your shape to the next color.', 'Match every bar as it slides over you. A wrong color ends the run.', 'The small chip under the shape shows the next color. Bars get faster, closer and colorful.'] });
    function restart(){ if (rep) rep.close(); rep = null; reported = false; s = create((Math.random() * 4e9) >>> 0); v.bits = []; v.word = null; hist = []; hud(); }
    function press(){
      if (s.over) { if (s.dead > 45 && !rep) restart(); return; }
      if (tap(s)) ctx.sfx('tap');
    }
    const cv = kit.canvas(k.stage, (g, w, h) => { g.save(); g.scale(w / VW, h / VH); draw(g, s, v); g.restore(); }, VW / VH);
    cv.el.addEventListener('pointerdown', e => { e.preventDefault(); press(); });
    const unkeys = kit.keys((key, down) => { if (down && (key === ' ' || key === 'Enter' || key === 'ArrowUp')) press(); });
    k.buttons([{ label: 'Restart', onClick: restart }, { label: 'Help', onClick: () => how.show() }]);
    function finish(){
      reported = true; runs++; ctx.save.set('runs', runs);
      const isBest = s.score > best;
      if (isBest) { best = s.score; ctx.save.set('best', best); if (ctx.best) ctx.best.set(best); }
      const why = s.hit ? 'Shape was ' + NAMES[s.color].toLowerCase() + ', the bar was ' + NAMES[s.hit.c].toLowerCase() : '';
      rep = A.ui.report(el, { title: isBest && s.score ? 'New best: ' + s.score : s.score + ' gates', sub: why, series: hist.length > 4 ? [{ name: 'Taps per gate', color: '#3b6ea8', data: hist }] : [], xLabel: 'Gate', yLabel: 'Taps', stats: [['Best', best], ['Taps', s.taps], ['Level', TIERS[tierAt(s.score)]], ['Runs', runs]], buttons: [{ label: 'Play again', primary: true, onClick: restart }] });
      hud();
    }
    let tapsMark = 0;
    function frame(now){
      raf = requestAnimationFrame(frame);
      acc += Math.min(.1, (now - last) / 1000); last = now;
      let n = 0;
      while (acc >= DT && n++ < 6) {
        acc -= DT;
        const ev = step(s);
        for (const e of ev) {
          if (e === 'pass') { hist.push(s.taps - tapsMark); tapsMark = s.taps; ctx.sfx('pop'); hud(); }
          else if (e === 'tier') { v.word = { text: s.score < 6 ? '' : TIERS[tierAt(s.score)] + ', ' + colorsAt(s.score) + ' colors', t: 0 }; ctx.sfx('good'); }
          else if (e === 'die') { ctx.sfx('bad'); for (let q = 0; q < 10; q++) v.bits.push({ x: VW / 2, y: PY, vx: Math.cos(q * .63) * 150, vy: Math.sin(q * .63) * 150 - 80, t: 0, c: COLORS[s.color] }); }
        }
        if (v.word) { v.word.t += DT; if (v.word.t > 1.4) v.word = null; }
        for (const q of v.bits) { q.t += DT; q.vy += 700 * DT; q.x += q.vx * DT; q.y += q.vy * DT; }
        v.bits = v.bits.filter(q => q.t < .8);
        if (s.over && !reported && s.dead === 30) { ctx.sfx('lose'); finish(); }
      }
      if (acc > DT) acc = 0;
      cv.redraw();
    }
    hud();
    raf = requestAnimationFrame(frame);
    return { destroy(){ TUNE.sp = 1; cancelAnimationFrame(raf); unkeys(); how.close(); if (rep) rep.close(); cv.destroy(); k.destroy(); } };
  }

  function cover(){
    let r = '<rect width="512" height="512" fill="#faf8f3"/>';
    const bar = (y, h, c) => { r += `<rect x="-6" y="${y}" width="524" height="${h}" fill="${c}" stroke="#1a1a1a" stroke-width="6"/>`; };
    bar(60, 80, '#3b6ea8'); bar(200, 56, '#e3b23c'); bar(318, 90, '#c4503e');
    r += '<circle cx="256" cy="460" r="40" fill="#c4503e" stroke="#1a1a1a" stroke-width="8"/><circle cx="256" cy="460" r="14" fill="#faf8f3"/>';
    r += '<circle cx="110" cy="100" r="16" fill="#faf8f3"/><rect x="380" y="228" width="32" height="32" transform="translate(0 -14)" fill="#faf8f3"/>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade && window.Arcade.css) window.Arcade.css(CSS);
  Arcade.register({
    id: 'color-gate', title: 'Color Gate', tagline: 'Tap to match the color.', cat: 'arcade', look: 'paper',
    how: 'Bars of color slide down. Tap to switch your shape to the next color so it matches each bar as it passes. Bars come faster and in trickier patterns the longer you last.',
    colors: ['#c4503e', '#5a2018'], kind: 'solo', modes: [],
    options: [
      { id: 'speed', label: 'Speed', hint: 'How fast the bars slide down', type: 'select', choices: [{ v: 'slow', label: 'Relaxed' }, { v: 'normal', label: 'Normal' }, { v: 'fast', label: 'Fast' }], default: 'normal' },
      { id: 'next', label: 'Show next color', hint: 'A small chip under your shape shows the color a tap gives you', type: 'toggle', default: true },
      { id: 'shapes', label: 'Color-blind shapes', hint: 'Bigger shape marks on every bar and on the next chip', type: 'toggle', default: false },
      { id: 'sound', label: 'Sound', hint: 'Tap and score sounds', type: 'toggle', default: true }
    ],
    cover, mount,
    sim: { cycleOf, VW, VH, PY, HH, COLORS, create, step, tap, pilot, touching, need, clearFor, speedAt, colorsAt, tierAt, windowBetween, DT, TIERS }
  });
})();
