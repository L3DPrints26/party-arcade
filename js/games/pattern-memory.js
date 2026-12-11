/* Pattern Memory: watch a pattern, then repeat it. It grows by one each round.
   Four modes: colors (the pads move, only the color counts), positions (a 3 by 3 grid), sounds (pads look the same,
   only the pitch tells them apart) and reverse (repeat it backwards). Play solo, or pass the device around:
   the pattern is shared, it grows after every good turn, and whoever slips is out. The rules are pure (G.sim). */
(function(){
  'use strict';
  const VW = 360, VH = 640, DT = 1 / 60;
  const MODES = [
    { id: 'colors', name: 'Colors', hint: 'Pads move every round. Remember the color.', n: 4 },
    { id: 'positions', name: 'Positions', hint: 'Nine tiles. Remember where.', n: 9 },
    { id: 'sounds', name: 'Sounds', hint: 'Pads look alike. Remember the pitch.', n: 4 },
    { id: 'reverse', name: 'Reverse', hint: 'Repeat it backwards.', n: 4 }
  ];
  const COLORS = ['#c4503e', '#3b6ea8', '#e3b23c', '#4d8a5c'];
  const NAMES = ['Red', 'Blue', 'Yellow', 'Green'];
  const FREQ4 = [262, 330, 392, 523], FREQ9 = [262, 294, 330, 392, 440, 523, 587, 659, 784];
  const INK = '#1a1a1a', PAPER = '#faf8f3';
  const modeOf = id => MODES.find(m => m.id === id) || MODES[0];

  function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* ---------- rules ---------- */
  // seconds between pattern items: starts slow and speeds up to a floor
  const TUNE = { sp: 1, sound: true };       // set from the menu options in mount(); neutral by default
  const stepTime = len => Math.max(.3, .68 - len * .017) * TUNE.sp;
  const flashTime = len => stepTime(len) * .62;
  function create(modeId, players, seed){
    const mode = modeOf(modeId), n = Math.max(1, Math.min(4, players | 0 || 1));
    const s = { mode: mode.id, items: mode.n, players: n, seed: seed >>> 0, r: rng(seed), seq: [], len: mode.id === 'reverse' ? 2 : 1, cur: 0, alive: new Array(n).fill(true), scores: new Array(n).fill(0), pos: 0, phase: 'watch', over: false, winner: -1, turns: 0, perm: [0, 1, 2, 3], mistakes: 0, reason: '' };
    prepare(s);
    return s;
  }
  // grow the pattern to the current length; never three of the same item in a row
  function prepare(s){
    while (s.seq.length < s.len) {
      let x = Math.floor(s.r() * s.items);
      const L = s.seq.length;
      if (L >= 2 && s.seq[L - 1] === x && s.seq[L - 2] === x) x = (x + 1 + Math.floor(s.r() * (s.items - 1))) % s.items;
      s.seq.push(x);
    }
    s.pos = 0; s.phase = 'watch';
    if (s.mode === 'colors') {                                       // the pads take new places every round
      const p = [0, 1, 2, 3];
      for (let i = 3; i > 0; i--) { const j = Math.floor(s.r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
      s.perm = p;
    }
  }
  // what the player has to press next
  const expected = s => s.mode === 'reverse' ? s.seq[s.len - 1 - s.pos] : s.seq[s.pos];
  // item: pad index (a color, tile or pitch number, not the on-screen position). Returns 'ok', 'done' or 'wrong'
  function press(s, item){
    if (s.over || s.phase !== 'input') return null;
    if (item !== expected(s)) {
      s.alive[s.cur] = false; s.mistakes++; s.phase = 'out';
      const left = s.alive.map((a, i) => a ? i : -1).filter(i => i >= 0);
      if (s.players === 1 || left.length <= 1) { s.over = true; s.winner = s.players === 1 ? -1 : (left.length ? left[0] : -1); }
      s.reason = 'Needed ' + label(s, expected(s));
      return 'wrong';
    }
    s.pos++;
    if (s.pos >= s.len) {
      s.scores[s.cur] = Math.max(s.scores[s.cur], s.len); s.turns++;
      s.phase = 'next';
      return 'done';
    }
    return 'ok';
  }
  // after a finished turn: the pattern grows and the next player who is still in comes up
  function advance(s){
    if (s.over) return;
    if (s.phase === 'next') s.len++;
    let c = s.cur; for (let i = 0; i < s.players; i++) { c = (c + 1) % s.players; if (s.alive[c]) break; }
    s.cur = c; prepare(s);
  }
  function label(s, item){ return s.mode === 'positions' ? 'tile ' + (item + 1) : s.mode === 'sounds' ? 'pitch ' + (item + 1) : NAMES[item]; }
  // when each item of the pattern is shown during the watch phase: [{ item, from, to }] in seconds, then the end time
  function plan(s){
    const st = stepTime(s.len), out = [];
    for (let i = 0; i < s.len; i++) out.push({ item: s.mode === 'reverse' ? s.seq[i] : s.seq[i], from: .55 + i * st, to: .55 + i * st + flashTime(s.len) });
    return { items: out, end: .55 + s.len * st + .15 };
  }
  const bestKey = (m, p) => p > 1 ? 'best.' + m + '.2' : 'best.' + m;

  /* ---------- geometry (virtual 360 x 640) ---------- */
  // rectangles of the pads for the mode, in screen order; pad k of the screen shows item itemAt(k)
  function layout(mode){
    const out = [];
    if (mode === 'positions') for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) out.push({ x: 18 + c * 112, y: 170 + r * 112, w: 104, h: 104 });
    else if (mode === 'sounds') for (let c = 0; c < 4; c++) out.push({ x: 18 + c * 84, y: 190, w: 76, h: 330 });
    else for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) out.push({ x: 24 + c * 164, y: 190 + r * 164, w: 148, h: 148 });
    return out;
  }
  const itemAt = (s, k) => s.mode === 'colors' ? s.perm[k] : k;
  const padOf = (s, item) => s.mode === 'colors' ? s.perm.indexOf(item) : item;
  function hit(s, x, y){ const L = layout(s.mode); for (let k = 0; k < L.length; k++) { const r = L[k]; if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return k; } return -1; }

  /* ---------- sound ---------- */
  let ac = null;
  function tone(freq, dur){
    try {
      const A = window.Arcade;
      if (!TUNE.sound || (A && A.isMuted && A.isMuted())) return;
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
      o.type = 'triangle'; o.frequency.value = freq;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.2, t + .015); g.gain.exponentialRampToValueAtTime(.001, t + dur);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + .02);
    } catch (e) {}
  }
  const freqOf = (s, item) => s.items === 9 ? FREQ9[item] : FREQ4[item];

  /* ---------- drawing ---------- */
  function draw(g, s, v){
    g.fillStyle = PAPER; g.fillRect(0, 0, VW, VH);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const L = layout(s.mode);
    for (let k = 0; k < L.length; k++) {
      const r0 = L[k], item = itemAt(s, k), lv = (v.lv && v.lv[item]) || 0, lit = lv > .5, shake = v.wrong === item && v.shakeT > 0 ? Math.sin(v.shakeT * 70) * 5 * Math.min(1, v.shakeT / .3) : 0;
      const gw = lv * 3, r = { x: r0.x - gw, y: r0.y - gw, w: r0.w + gw * 2, h: r0.h + gw * 2 };    // a lit pad swells a little
      const fillFor = on => {
        let f = '#fff';
        if (s.mode === 'colors' || s.mode === 'reverse') f = on || v.phase === 'input' ? COLORS[item] : tint(COLORS[item]);
        else f = on ? INK : '#fff';
        if (s.mode === 'colors' && v.phase !== 'input') f = '#efeade';       // pads are blank while the pattern plays
        return f;
      };
      g.fillStyle = fillFor(false); g.strokeStyle = INK; g.lineWidth = 2.5;
      g.beginPath(); g.rect(r.x + shake, r.y, r.w, r.h); g.fill(); g.stroke();
      if (lv > .01) { g.globalAlpha = lv; g.fillStyle = fillFor(true); g.lineWidth = 2.5 + 1.5 * lv; g.fill(); g.stroke(); g.globalAlpha = 1; }
      if (v.labels && (s.mode === 'colors' || s.mode === 'reverse') && (lit || v.phase === 'input')) { g.fillStyle = INK; g.font = '700 26px system-ui, sans-serif'; g.fillText(NAMES[item][0], r.x + r.w / 2 + shake, r.y + r.h / 2); }
      if (s.mode === 'positions') { g.fillStyle = lit ? PAPER : '#e4dfd2'; g.font = '600 15px system-ui, sans-serif'; g.fillText(String(item + 1), r.x + r.w / 2 + shake, r.y + r.h / 2); }
      if (s.mode === 'sounds') { g.fillStyle = lit ? PAPER : '#c9c2b2'; for (let q = 0; q < item + 1; q++) { g.beginPath(); g.arc(r.x + r.w / 2, r.y + r.h - 24 - q * 16, 4.5, 0, 7); g.fill(); } }
    }
    // top: whose turn and what to do
    g.fillStyle = INK; g.font = '700 22px Georgia, serif';
    const who = s.players > 1 ? 'Player ' + (s.cur + 1) : '';
    g.fillText(v.title || '', VW / 2, 62);
    g.fillStyle = '#6f6b63'; g.font = '14px system-ui, sans-serif'; g.fillText(v.sub || '', VW / 2, 92);
    // progress dots
    const n = s.len, w = Math.min(14, 300 / n), x0 = VW / 2 - (n * w) / 2;
    for (let i = 0; i < n; i++) { g.fillStyle = i < s.pos ? INK : '#e4dfd2'; g.fillRect(x0 + i * w + 1, 128, Math.max(2, w - 3), 6); }
    // colors mode: the pattern shows as a swatch above the pads, because the pads are blank
    if (s.mode === 'colors' && v.phase === 'watch') {
      const sl = (v.lv && v.ll != null && v.lv[v.ll]) || 0;
      g.fillStyle = '#efeade'; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.rect(VW / 2 - 42, 540, 84, 66); g.fill(); g.stroke();
      if (sl > .01) { g.globalAlpha = sl; g.fillStyle = COLORS[v.ll]; g.fill(); g.stroke(); g.globalAlpha = 1; }
    }
    if (s.mode === 'sounds' && v.phase === 'watch') {
      const sl = (v.lv && v.ll != null && v.lv[v.ll]) || 0;
      g.strokeStyle = INK; g.lineWidth = 3; g.fillStyle = PAPER; g.beginPath(); g.arc(VW / 2, 572, 22, 0, 7); g.fill(); g.stroke();
      if (sl > .01) { g.globalAlpha = sl; g.fillStyle = INK; g.fill(); g.globalAlpha = 1; }
    }
    if (v.msg) { g.fillStyle = PAPER; g.fillRect(0, VH / 2 - 54, VW, 108); g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(0, VH / 2 - 54); g.lineTo(VW, VH / 2 - 54); g.moveTo(0, VH / 2 + 54); g.lineTo(VW, VH / 2 + 54); g.stroke(); g.fillStyle = INK; g.font = '700 24px Georgia, serif'; g.fillText(v.msg[0], VW / 2, VH / 2 - 14); g.fillStyle = '#6f6b63'; g.font = '15px system-ui, sans-serif'; g.fillText(v.msg[1] || '', VW / 2, VH / 2 + 22); }
  }
  const tint = hex => { const n = parseInt(hex.slice(1), 16), f = v => Math.round(v + (255 - v) * .62); return 'rgb(' + f(n >> 16) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')'; };

  const CSS = `.g-pattern-memory{touch-action:manipulation}.g-pattern-memory .kit-stage{padding:0}
.pm-setup{position:absolute;inset:0;z-index:5;background:#faf8f3;color:#1a1a1a;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:20px;font:15px/1.35 system-ui,sans-serif}
.pm-setup h2{font:700 26px Georgia,serif;margin:0}.pm-setup p{margin:0;color:#6f6b63;text-align:center}
.pm-modes{display:grid;grid-template-columns:1fr 1fr;gap:10px;width:100%;max-width:340px}
.pm-mode{border:1.5px solid #1a1a1a;border-radius:10px;background:#fff;color:#1a1a1a;padding:12px 10px;text-align:left;cursor:pointer;font:inherit;min-height:84px}
.pm-mode b{display:block;font:700 17px Georgia,serif}.pm-mode span{font-size:12px;color:#6f6b63;display:block;margin-top:2px}.pm-mode i{font-style:normal;font-size:12px;display:block;margin-top:6px}
.pm-mode.on{background:#1a1a1a;color:#faf8f3}.pm-mode.on span{color:#d9d4c8}
.pm-row{display:flex;gap:8px;align-items:center}`;

  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit;
    const o = ctx.opts || {};
    TUNE.sp = { slow: 1.3, normal: 1, fast: .75 }[o.speed] || 1; TUNE.sound = o.sound !== false;
    const k = kit.frame(el); k.root.classList.add('g-pattern-memory');
    let s = null, raf = 0, last = performance.now(), acc = 0, rep = null, reported = false;
    const v = { labels: !!o.labels, phase: 'watch', lit: -1, litT: 0, title: '', sub: '', msg: null, wrong: -1, shakeT: 0 };
    if (typeof window !== 'undefined') { window.__pl = window.__pl || {}; window.__pl['pattern-memory'] = () => s; }   // read-only hook for the visual checks
    let pl = null, clock = 0, cfg = { mode: MODES.some(m => m.id === o.mode) ? o.mode : ctx.save.get('mode', 'colors'), players: Math.max(1, Math.min(4, parseInt(o.players, 10) || 1)) }, setup = null, fired = 0, hist = [], endT = 0;
    const an = kit.anim(ctx, k.root); let shownLen = null;
    const how = A.ui.howTo(el, { title: 'Pattern Memory', key: 'pattern-memory', steps: ['Watch the pattern, then tap it back in the same order.', 'It grows by one every round. In Reverse mode, tap it backwards.', 'With two or more players the pattern is shared. Whoever slips is out.'] });
    const best = (m, p) => ctx.save.get(bestKey(m, p), 0) || 0;
    const hud = () => {
      if (!s) { k.stats([]); return; }
      k.stats(s.players === 1 ? [['Round', s.len], ['Best', Math.max(best(s.mode, 1), s.scores[0])]] : s.alive.map((a, i) => ['P' + (i + 1), a ? s.scores[i] : 'out']));
      const nb = s.players === 1 && k.root.querySelector('.kit-stat b');          // the round counter counts up
      if (nb) { const from = shownLen == null || an.rm ? s.len : shownLen; shownLen = s.len; if (from < s.len) { nb.textContent = from; an.tween(260, t => { nb.textContent = Math.round(from + (s.len - from) * t); }, 'out'); an.play(nb, 'pop'); } }
    };

    function showSetup(){
      if (rep) rep.close(); rep = null; if (setup) setup.remove();
      setup = document.createElement('div'); setup.className = 'pm-setup';
      const h = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
      setup.append(h('h2', '', 'Pattern Memory'), h('p', '', 'Watch, then repeat. Pick a mode.'));
      const grid = h('div', 'pm-modes');
      for (const m of MODES) {
        const b = h('button', 'pm-mode' + (cfg.mode === m.id ? ' on' : '')); b.type = 'button';
        b.append(h('b', '', m.name), h('span', '', m.hint), h('i', '', 'Best ' + best(m.id, 1)));
        b.onclick = () => { cfg.mode = m.id; A.sfx('tap'); grid.querySelectorAll('.pm-mode').forEach((q, i) => q.classList.toggle('on', MODES[i].id === cfg.mode)); };
        grid.append(b);
      }
      const row = h('div', 'pm-row'), lab = h('span', '', 'Players: ' + cfg.players);
      const minus = h('button', 'kit-btn', '-'), plus = h('button', 'kit-btn', '+'); minus.type = plus.type = 'button'; minus.style.minWidth = plus.style.minWidth = '48px';
      const upd = () => { lab.textContent = 'Players: ' + cfg.players + (cfg.players > 1 ? ' (pass and play)' : ''); };
      minus.onclick = () => { cfg.players = Math.max(1, cfg.players - 1); A.sfx('tap'); upd(); }; plus.onclick = () => { cfg.players = Math.min(4, cfg.players + 1); A.sfx('tap'); upd(); };
      row.append(minus, lab, plus);
      const go = h('button', 'kit-btn primary', 'Start'); go.type = 'button'; go.style.minWidth = '160px'; go.onclick = () => { A.sfx('tap'); begin(); };
      setup.append(grid, row, go);
      el.append(setup);
    }
    function begin(){
      if (setup) { setup.remove(); setup = null; }
      ctx.save.set('mode', cfg.mode);
      if (rep) rep.close(); rep = null; reported = false; hist = [];
      s = create(cfg.mode, cfg.players, (Math.random() * 4e9) >>> 0);
      startTurn(); hud();
    }
    function startTurn(){
      pl = plan(s); clock = 0; fired = 0; v.phase = 'watch'; v.lit = -1; v.litT = 0; v.wrong = -1; v.msg = null;
      v.title = s.players > 1 ? 'Player ' + (s.cur + 1) : 'Round ' + s.len;
      v.sub = s.mode === 'sounds' ? 'Listen' : 'Watch';
      if (s.mode === 'sounds' && A.isMuted && A.isMuted()) v.sub = 'Sound is off. Turn it on to play this mode.';
      if (s.players > 1) v.msg = [v.title, 'Tap to start your turn'], v.hold = true; else v.hold = false;
      hud();
    }
    const cv = kit.canvas(k.stage, (g, w, h) => { g.save(); g.scale(w / VW, h / VH); draw(g, s || create('colors', 1, 1), v); g.restore(); }, VW / VH);
    function pressItem(item){
      const was = s.phase, r = press(s, item);
      if (!r) return;
      v.lit = item; v.litT = .2; tone(freqOf(s, item), .28);
      if (r === 'wrong') {
        ctx.sfx('bad'); v.wrong = item; v.shakeT = an.rm ? 0 : .4; v.phase = 'out';
        v.title = s.players > 1 ? 'Player ' + (s.cur + 1) + ' is out' : 'Round ' + s.len + ' missed'; v.sub = s.reason;
        endT = s.over ? 1.1 : 1.3; v.next = s.over ? 'finish' : 'turn';
      } else if (r === 'done') {
        ctx.sfx(s.len % 5 === 0 ? 'good' : 'pop'); hist.push(s.len);
        v.phase = 'between'; v.sub = 'Good'; endT = .7; v.next = 'turn';
        hud();
      }
      if (s.over && r === 'wrong') hud();
    }
    function onPoint(e){
      e.preventDefault();
      if (!s || setup) return;
      if (v.hold) { v.hold = false; v.msg = null; clock = 0; ctx.sfx('tap'); return; }
      if (v.phase !== 'input') return;
      const p = cv.point(e), pad = hit(s, p.x * VW / cv.w, p.y * VH / cv.h);
      if (pad >= 0) pressItem(itemAt(s, pad));
    }
    cv.el.addEventListener('pointerdown', onPoint);
    const unkeys = kit.keys((key, down) => {
      if (!down || !s || setup) return;
      if (v.hold && (key === ' ' || key === 'Enter')) { v.hold = false; v.msg = null; clock = 0; return; }
      if (v.phase !== 'input') return;
      const n = '123456789'.indexOf(key);
      if (n >= 0 && n < s.items) { pressItem(s.mode === 'colors' ? s.perm[n] : n); return; }
    });
    k.buttons([{ label: 'Setup', onClick: showSetup }, { label: 'Help', onClick: () => how.show() }]);
    function finishAll(){
      reported = true;
      if (s.players === 1) {
        const sc = s.scores[0], key = bestKey(s.mode, 1), isBest = sc > best(s.mode, 1);
        if (isBest) { ctx.save.set(key, sc); if (ctx.best) ctx.best.set(sc); }
        rep = A.ui.report(el, { title: isBest && sc ? 'New best: ' + sc : 'Longest pattern: ' + sc, sub: modeOf(s.mode).name, series: hist.length > 3 ? [{ name: 'Pattern length', color: '#3b6ea8', data: hist }] : [], xLabel: 'Round', yLabel: 'Length', stats: [['Best', Math.max(sc, best(s.mode, 1))], ['Mode', modeOf(s.mode).name]], buttons: [{ label: 'Play again', primary: true, onClick: begin }, { label: 'Setup', onClick: showSetup }] });
      } else {
        const top = Math.max(...s.scores);
        rep = A.ui.report(el, { title: s.winner >= 0 ? 'Player ' + (s.winner + 1) + ' wins' : 'Everyone is out', sub: modeOf(s.mode).name, stats: s.scores.map((q, i) => ['Player ' + (i + 1), q]).concat([['Longest', top]]), buttons: [{ label: 'Play again', primary: true, onClick: begin }, { label: 'Setup', onClick: showSetup }] });
      }
      hud();
    }
    function frame(now){
      raf = requestAnimationFrame(frame);
      acc += Math.min(.1, (now - last) / 1000); last = now;
      let n = 0;
      while (acc >= DT && n++ < 6) {
        acc -= DT;
        if (!s || setup) continue;
        if (v.litT > 0) v.litT -= DT; if (v.shakeT > 0) v.shakeT -= DT;
        if (!v.lv) v.lv = {};
        if (v.lit >= 0) v.ll = v.lit;
        for (let q = 0; q < s.items; q++) { const on = v.lit === q && v.litT > 0 ? 1 : 0, cur = v.lv[q] || 0; v.lv[q] = an.rm ? on : cur + (on - cur) * (1 - Math.exp(-DT * (on ? 36 : 11))); }
        if (v.phase === 'watch' && !v.hold) {
          clock += DT;
          while (fired < pl.items.length && clock >= pl.items[fired].from) { const it = pl.items[fired++]; v.lit = it.item; v.litT = it.to - it.from; if (!(s.mode === 'sounds' && A.isMuted && A.isMuted())) tone(freqOf(s, it.item), Math.min(.4, it.to - it.from + .06)); }
          if (clock >= pl.end) { v.phase = 'input'; s.phase = 'input'; v.sub = s.mode === 'reverse' ? 'Repeat it backwards' : 'Your turn'; v.title = s.players > 1 ? 'Player ' + (s.cur + 1) : 'Round ' + s.len; v.lit = -1; }
        } else if (v.phase === 'between' || v.phase === 'out') {
          endT -= DT;
          if (endT <= 0) {
            if (v.next === 'finish') { v.next = ''; if (!reported) { ctx.sfx('lose'); finishAll(); } }
            else if (v.next === 'turn') { v.next = ''; advance(s); startTurn(); }
          }
        }
      }
      if (acc > DT) acc = 0;
      cv.redraw();
    }
    begin();
    raf = requestAnimationFrame(frame);
    return { destroy(){ TUNE.sp = 1; TUNE.sound = true; cancelAnimationFrame(raf); unkeys(); how.close(); if (rep) rep.close(); if (setup) setup.remove(); cv.destroy(); k.destroy(); } };
  }

  function cover(){
    let r = '<rect width="512" height="512" fill="#faf8f3"/>';
    const pad = (x, y, c, lit) => { r += `<rect x="${x}" y="${y}" width="206" height="206" fill="${lit ? c : '#e8e2d2'}" stroke="#1a1a1a" stroke-width="8"/>`; };
    pad(36, 36, '#c4503e', false); pad(270, 36, '#3b6ea8', true); pad(36, 270, '#e3b23c', false); pad(270, 270, '#4d8a5c', false);
    r += '<circle cx="256" cy="256" r="44" fill="#faf8f3" stroke="#1a1a1a" stroke-width="8"/><path d="M240 236L276 256L240 276Z" fill="#1a1a1a"/>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade && window.Arcade.css) window.Arcade.css(CSS);
  Arcade.register({
    id: 'pattern-memory', title: 'Pattern Memory', tagline: 'Watch it. Repeat it.', cat: 'arcade', look: 'paper',
    how: 'A pattern plays, then you tap it back. It grows by one each round. Pick colors, positions, sounds or reverse, play solo or pass the device around.',
    colors: ['#3b6ea8', '#1d3a5c'], kind: 'solo', modes: [],
    options: [
      { id: 'mode', label: 'Mode', hint: 'Colors, Positions, Sounds, or Reverse (repeat it backwards)', type: 'select', choices: MODES.map(m => ({ v: m.id, label: m.name })), default: 'colors' },
      { id: 'players', label: 'Players', hint: 'More than one means pass and play: whoever slips is out', type: 'select', choices: [{ v: 1, label: '1' }, { v: 2, label: '2' }, { v: 3, label: '3' }, { v: 4, label: '4' }], default: 1 },
      { id: 'speed', label: 'Pattern speed', hint: 'How fast the pattern plays', type: 'select', choices: [{ v: 'slow', label: 'Slow' }, { v: 'normal', label: 'Normal' }, { v: 'fast', label: 'Fast' }], default: 'normal' },
      { id: 'labels', label: 'Color letters', hint: 'Write R, B, Y, G on the colored pads (color-blind help)', type: 'toggle', default: false },
      { id: 'sound', label: 'Sound', hint: 'Pad tones (the Sounds mode needs them)', type: 'toggle', default: true },
    ].concat(Arcade.kit ? [Arcade.kit.animOption] : []),
    cover, mount,
    sim: { MODES, create, press, advance, expected, plan, stepTime, flashTime, layout, hit, itemAt, padOf, prepare, bestKey, DT }
  });
})();
