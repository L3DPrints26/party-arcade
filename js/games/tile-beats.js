/* Tile Beats: tiles fall in four lanes. Tap the lowest tile; each tap plays the next note of a synthesized song. */
(function(){
  'use strict';
  const LW = 360, LH = 640, LANES = 4, CW = 90, RH = 150, LINE = 500, Y0 = 520;
  const PERFECT = .2 * RH, GOOD = .55 * RH, LEN = 64, ZEN_TIME = 30 * 60, PAST = 30;
  const INK = '#1a1a1a', PAPER = '#faf8f3';
  const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], mixo: [0, 2, 4, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11], pmaj: [0, 2, 4, 7, 9], pmin: [0, 3, 5, 7, 10], harm: [0, 2, 3, 5, 7, 8, 11] };
  const PROGS = [[0, 5, 3, 4], [0, 3, 4, 0], [5, 3, 0, 4], [0, 4, 5, 3], [0, 2, 3, 4], [3, 4, 0, 0]];
  // name, root note, scale, wave, chord loop, seed. Tempo (rows a second) rises with the list position.
  const RAW = [
    ['Paper Boats', 60, 'major', 'triangle', 0, 11], ['Slow Orchard', 57, 'pmaj', 'sine', 1, 22], ['Window Seat', 62, 'dorian', 'triangle', 2, 33],
    ['Copper Rain', 55, 'minor', 'sine', 3, 44], ['Loose Change', 64, 'mixo', 'square', 0, 55], ['Night Bus', 52, 'minor', 'triangle', 4, 66],
    ['Tin Roof', 60, 'pmin', 'square', 1, 77], ['Sunday Laundry', 65, 'major', 'triangle', 5, 88], ['Small Hours', 57, 'harm', 'sine', 2, 99],
    ['Corner Shop', 62, 'mixo', 'square', 3, 110], ['Long Weekend', 67, 'lydian', 'triangle', 0, 121], ['Salt Flats', 55, 'dorian', 'sine', 4, 132],
    ['Kite String', 69, 'pmaj', 'triangle', 1, 143], ['Back Porch', 58, 'major', 'square', 5, 154], ['Ferry Home', 53, 'minor', 'triangle', 2, 165],
    ['Cold Coffee', 60, 'pmin', 'sine', 3, 176], ['Moss and Stone', 64, 'harm', 'square', 0, 187], ['Last Train', 50, 'dorian', 'triangle', 4, 198],
    ['Open Window', 66, 'lydian', 'sine', 1, 209], ['Rooftop Clock', 59, 'mixo', 'square', 2, 220]
  ];
  const HUES = ['#3b6ea8', '#4d8a5c', '#c4503e', '#d67d2c', '#76589e', '#2f8c88'];
  const SONGS = RAW.map((r, i) => ({ id: i, name: r[0], root: r[1], scale: r[2], wave: r[3], prog: r[4], seed: r[5], rps: Math.round((2 + i * .18) * 100) / 100, hue: HUES[i % HUES.length] }));
  const level = sg => sg.rps < 2.8 ? 'Easy' : sg.rps < 3.9 ? 'Medium' : sg.rps < 4.8 ? 'Hard' : 'Expert';

  function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* ---------- the songs: 8 bars of 8 notes, built from a few motifs ---------- */
  const cache = {};
  function melody(si){
    if (cache[si]) return cache[si];
    const sg = SONGS[si], sc = SCALES[sg.scale], n = sc.length, r = rng(sg.seed * 977 + si);
    const toMidi = d => sg.root + 12 * Math.floor(d / n) + sc[((d % n) + n) % n];
    const motif = (start, end) => {
      const m = [start];
      for (let i = 1; i < 7; i++) { const st = [-2, -1, -1, 0, 1, 1, 2][Math.floor(r() * 7)]; m.push(Math.max(-2, Math.min(n + 2, m[i - 1] + st))); }
      m.push(end); return m;
    };
    const A = motif(r() < .5 ? 0 : 2, 2), A2 = A.slice(0, 6).concat([A[6] + (r() < .5 ? 1 : -1), 0]);
    const B = motif(Math.min(4, n - 1), Math.min(4, n - 1)), C = motif(1, 0);
    const bars = [A, A2, B, A2, A, B, A2, C];
    const prog = PROGS[sg.prog], deg = [], midi = [], harm = [], bass = [];
    bars.forEach((bar, b) => bar.forEach((d, j) => {
      deg.push(d); midi.push(toMidi(d)); harm.push(toMidi(d + 2));
      const root = prog[b % 4];
      bass.push(j === 0 ? toMidi(root) - 12 : j === 4 ? toMidi(root + 4) - 12 : 0);
    }));
    return (cache[si] = { deg, midi, harm, bass });
  }

  /* ---------- rules ---------- */
  function create(o){
    const s = { mode: o.mode, song: o.song, rows: [], idx: 0, off: 0, tick: 0, started: false, over: false, win: false, reason: '', score: 0, hits: 0, combo: 0, bestCombo: 0, perfects: 0, errs: [], tl: ZEN_TIME, wrong: null, last: -1, r: rng(SONGS[o.song].seed * 31 + (o.mode === 'arcade' ? 7 : 3)), mel: melody(o.song) };
    ensure(s, 8);
    return s;
  }
  function ensure(s, i){
    while (s.rows.length <= i) {
      const k = s.rows.length, slot = k % LEN, r = s.r;
      let l;
      if (k === 0) l = 1 + (r() < .5 ? 0 : 1);
      else { l = Math.floor(r() * LANES); if (l === s.last && r() > .12) l = (l + 1 + Math.floor(r() * 3)) % LANES; }
      s.last = l;
      const lanes = [l];
      if (s.mode === 'arcade' && k >= 20 && r() < Math.min(.34, (k - 20) * .01)) lanes.push((l + 1 + Math.floor(r() * 3)) % LANES);
      s.rows.push({ lanes, done: lanes.map(() => false), t: lanes.map(() => 0), note: s.mel.midi[slot], harm: s.mel.harm[slot], bass: s.mel.bass[slot] });
    }
  }
  const rowY = (s, i) => Y0 + s.off - i * RH;
  function rps(s){
    const b = SONGS[s.song].rps, m = s.speed || 1;
    if (s.mode === 'classic') return b * (1 + .3 * Math.min(1, s.idx / LEN)) * m;
    if (s.mode === 'arcade') return Math.min(9.5, 1.2 + b * .5 + .055 * s.idx) * m;
    return 0;
  }
  function step(s){
    if (s.over) return;
    s.tick++;
    for (const row of s.rows.slice(Math.max(0, s.idx - 3), s.idx + 2)) for (let k = 0; k < row.t.length; k++) if (row.done[k]) row.t[k]++;
    if (!s.started) return;
    if (s.mode === 'zen') {
      s.off += (s.idx * RH - s.off) * .3;
      if (--s.tl <= 0) { s.tl = 0; s.over = true; s.reason = 'time'; }
      return;
    }
    s.off += rps(s) * RH / 60;
    const row = s.rows[s.idx];
    if (rowY(s, s.idx) + RH / 2 > LH + PAST) { s.over = true; s.reason = 'miss'; s.wrong = { lane: row.lanes[row.done.indexOf(false)], row: s.idx, miss: true }; }
  }
  // a tap in a lane; returns an event or null (ignored)
  function tap(s, lane){
    if (s.over) return null;
    const i = s.idx; ensure(s, i + 8);
    const row = s.rows[i], y = rowY(s, i), zen = s.mode === 'zen';
    if (!zen && y + RH / 2 <= 0) return null;
    const k = row.lanes.indexOf(lane);
    if (k >= 0 && row.done[k]) return null;
    if (k < 0) {
      if (zen) { s.tl = Math.max(1, s.tl - 60); s.combo = 0; return { t: 'wrong', lane, soft: true }; }
      s.over = true; s.reason = 'wrong'; s.wrong = { lane, row: i };
      return { t: 'wrong', lane };
    }
    const first = !s.started; s.started = true;
    row.done[k] = true; row.t[k] = 0;
    s.hits++;
    let grade = 'good', pts = 2, e = 0;
    if (zen) { grade = 'tap'; pts = 1; }
    else {
      e = y - LINE;
      if (Math.abs(e) <= PERFECT) { grade = 'perfect'; pts = 3; } else if (Math.abs(e) <= GOOD) { grade = 'good'; pts = 2; } else { grade = e < 0 ? 'early' : 'late'; pts = 1; }
      s.errs.push(Math.round(Math.abs(e) / RH * 100));
    }
    if (grade === 'perfect') { s.perfects++; s.combo++; s.bestCombo = Math.max(s.bestCombo, s.combo); } else if (grade !== 'tap') s.combo = 0;
    s.score += pts;
    const ev = { t: 'hit', lane, grade, pts, e, note: row.note, harm: row.lanes.length > 1 ? row.harm : 0, bass: row.bass, first, row: i };
    if (row.done.every(Boolean)) {
      s.idx++;
      if (s.mode === 'classic' && s.idx >= LEN) { s.over = true; s.win = true; s.reason = 'done'; }
      ensure(s, s.idx + 8);
    }
    return ev;
  }
  const maxScore = () => LEN * 3;

  /* ---------- sound: a small synth, one note per tap ---------- */
  function makeAudio(){
    let ac = null, out = null;
    function ensureAc(){
      if (ac) { if (ac.state === 'suspended') ac.resume(); return ac; }
      const C = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!C) return null;
      ac = new C(); out = ac.createGain(); out.gain.value = .5;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
      out.connect(lp); lp.connect(ac.destination);
      return ac;
    }
    function note(m, dur, type, g){
      if (!m || (window.Arcade && Arcade.isMuted && Arcade.isMuted()) || !ensureAc()) return;
      const t = ac.currentTime, f = 440 * Math.pow(2, (m - 69) / 12);
      const o = ac.createOscillator(), e = ac.createGain(), fl = ac.createBiquadFilter();
      o.type = type; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = Math.min(6000, f * 5);
      e.gain.setValueAtTime(.0001, t); e.gain.exponentialRampToValueAtTime(g, t + .006); e.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.connect(fl); fl.connect(e); e.connect(out); o.start(t); o.stop(t + dur + .05);
    }
    return { note, ensure: ensureAc };
  }

  const CSS = `.g-tile-beats{touch-action:none}
.g-tile-beats .kit-stage{padding:0}
.g-tile-beats .tb-menu{position:absolute;inset:0;z-index:5;background:#faf8f3;display:flex;flex-direction:column;align-items:center;gap:10px;padding:14px 12px 8px;overflow:hidden}
.g-tile-beats .tb-modes{display:flex;gap:8px}
.g-tile-beats .tb-sub{color:#6f6b63;font-size:13px;text-align:center;min-height:18px}
.g-tile-beats .tb-list{flex:1;min-height:0;width:100%;max-width:420px;overflow:auto;display:grid;gap:6px;align-content:start;padding-bottom:8px}
.g-tile-beats .tb-row{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid #d9d4c8;border-radius:10px;background:#fff;color:#1a1a1a;font:inherit;text-align:left;cursor:pointer;min-height:48px}
.g-tile-beats .tb-row i{flex:none;width:12px;height:30px;border-radius:2px}
.g-tile-beats .tb-row b{flex:1;font:600 15px system-ui,sans-serif}
.g-tile-beats .tb-row span{font-size:12px;color:#6f6b63;text-align:right}`;

  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit;
    const k = kit.frame(el); k.root.classList.add('g-tile-beats');
    const au = makeAudio();
    const O = ctx.opts || {};
    let mode = ['classic', 'arcade', 'zen'].includes(O.mode) ? O.mode : ctx.save.get('mode', 'classic'), songIx = ctx.save.get('song', 0), s = null, raf = 0, last = performance.now(), acc = 0, rep = null, pops = [], press = [], menu = null, shake = 0, best = 0;
    const bkey = (m, i) => 'best.' + m + '.' + i;
    const getBest = (m, i) => ctx.save.get(bkey(m, i), 0);
    const hud = () => {
      if (!s) { k.stats([]); return; }
      k.stats(s.mode === 'zen' ? [['Taps', s.score], ['Best', Math.max(best, s.score)], ['Seconds', Math.ceil(s.tl / 60)]] : [['Score', s.score], ['Best', Math.max(best, s.score)], ['Streak', s.combo]]);
    };
    function showMenu(){
      if (rep) { rep.close(); rep = null; }
      s = null; hud(); k.note(''); k.buttons([]);
      if (menu) menu.remove();
      menu = document.createElement('div'); menu.className = 'tb-menu';
      const h = document.createElement('h2'); h.className = 'kit-title'; h.textContent = 'Tile Beats';
      const modes = document.createElement('div'); modes.className = 'tb-modes';
      const sub = document.createElement('div'); sub.className = 'tb-sub';
      const list = document.createElement('div'); list.className = 'tb-list';
      const blurb = { classic: 'Play the whole song. One wrong tap or miss ends it.', arcade: 'The song loops and speeds up, and some rows have two tiles.', zen: '30 seconds, no falling. Tap as many as you can. A wrong tap costs one second.' };
      const draw = () => {
        sub.textContent = blurb[mode];
        modes.textContent = '';
        for (const m of ['classic', 'arcade', 'zen']) {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'kit-btn' + (m === mode ? ' on' : ''); b.textContent = m[0].toUpperCase() + m.slice(1);
          b.onclick = () => { A.sfx('tap'); mode = m; ctx.save.set('mode', m); draw(); };
          modes.append(b);
        }
        list.textContent = '';
        for (const sg of SONGS) {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'tb-row';
          const sw = document.createElement('i'); sw.style.background = sg.hue;
          const nm = document.createElement('b'); nm.textContent = sg.name;
          const bs = getBest(mode, sg.id), sp = document.createElement('span'); sp.textContent = level(sg) + (bs ? '  Best ' + bs : '');
          b.append(sw, nm, sp);
          b.onclick = () => { A.sfx('tap'); songIx = sg.id; ctx.save.set('song', sg.id); start(); };
          list.append(b);
        }
      };
      draw();
      menu.append(h, modes, sub, list); k.stage.append(menu);
      const cur = list.children[songIx]; if (cur) cur.scrollIntoView({ block: 'center' });
    }
    function start(){
      if (menu) { menu.remove(); menu = null; }
      if (rep) { rep.close(); rep = null; }
      s = create({ mode, song: songIx }); s.speed = { slow: .8, fast: 1.2 }[O.speed] || 1; pops = []; press = []; shake = 0; acc = 0; last = performance.now();
      best = getBest(mode, songIx);
      k.note(SONGS[songIx].name + (mode === 'zen' ? '' : '  -  tap the first tile to start'));
      k.buttons([{ label: 'Songs', onClick: showMenu }, { label: 'Restart', onClick: start }]);
      hud();
    }
    function finish(){
      const sg = SONGS[songIx], isBest = s.score > best;
      if (isBest) { best = s.score; ctx.save.set(bkey(mode, songIx), s.score); }
      if (ctx.best && s.score > (ctx.best.get() || 0)) ctx.best.set(s.score);
      const title = s.reason === 'done' ? 'Song complete' : s.reason === 'time' ? 'Time. ' + s.score + ' taps' : s.reason === 'wrong' ? 'Wrong tile' : 'Missed a tile';
      ctx.sfx(s.win ? 'win' : 'lose');
      const pct = s.mode === 'classic' ? Math.round(s.idx / LEN * 100) + '% of the song' : null;
      rep = A.ui.report(el, {
        title: isBest && s.score ? 'New best: ' + s.score : title, sub: sg.name + (pct ? '  -  ' + pct : ''),
        series: s.errs.length > 5 ? [{ name: 'Distance from the line', color: '#3b6ea8', data: s.errs }] : [], xLabel: 'Tile', yLabel: 'How far from the line (percent of a tile)',
        stats: [['Score', s.score], ['Best', best], ['Tiles', s.hits], ['Perfect', s.perfects], ['Longest perfect run', s.bestCombo]],
        buttons: [{ label: 'Play again', primary: true, onClick: start }, { label: 'Songs', onClick: showMenu }]
      });
      hud();
    }
    function press1(lane){
      if (!s || s.over) return;
      const ev = tap(s, lane);
      press.push({ lane, t: 0 });
      if (!ev) return;
      if (ev.t === 'wrong') { ctx.sfx('bad'); shake = 10; pops.push({ x: lane * CW + CW / 2, y: 480, text: ev.soft ? '-1 second' : 'Wrong', t: 0, c: '#c4503e' }); if (s.over) finish(); hud(); return; }
      const sg = SONGS[s.song];
      if (O.sound !== false) au.note(ev.note, .55, sg.wave, .2); if (ev.harm && O.sound !== false) au.note(ev.harm, .5, sg.wave, .12); if (ev.bass && O.sound !== false) au.note(ev.bass, .8, 'sine', .22);
      pops.push({ x: lane * CW + CW / 2, y: Math.min(LINE, rowY(s, ev.row) - 10), text: O.grades === false ? '' : ev.grade === 'perfect' ? 'Perfect' : ev.grade === 'tap' ? '' : ev.grade[0].toUpperCase() + ev.grade.slice(1), t: 0, c: ev.grade === 'perfect' ? '#4d8a5c' : '#6f6b63' });
      if (ev.first) k.note(sg.name);
      if (s.over) finish();
      hud();
    }

    const cv = kit.canvas(k.stage, (g, w, h) => {
      const S = w / LW; g.save(); g.scale(S, S);
      g.fillStyle = PAPER; g.fillRect(0, 0, LW, LH);
      if (!s) { g.restore(); return; }
      const sg = SONGS[s.song], run = s.started && !s.over && s.mode !== 'zen';
      const al = run ? acc * 60 : 0, off = s.off + (run ? rps(s) * RH / 60 * al : 0);
      const sx = shake ? Math.sin(shake * 2.4) * shake * .6 : 0;
      g.translate(sx, 0);
      // lanes
      for (const p of press) { g.globalAlpha = .1 * (1 - p.t / .18); g.fillStyle = INK; g.fillRect(p.lane * CW, 0, CW, LH); }
      g.globalAlpha = 1; g.strokeStyle = '#d9d4c8'; g.lineWidth = 1;
      for (let l = 1; l < LANES; l++) { g.beginPath(); g.moveTo(l * CW, 0); g.lineTo(l * CW, LH); g.stroke(); }
      g.globalAlpha = .55; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(0, LINE); g.lineTo(LW, LINE); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      // tiles
      const lo = Math.max(0, s.idx - 2), hi = s.idx + 7;
      for (let i = lo; i <= hi; i++) {
        const row = s.rows[i]; if (!row) continue;
        if (s.mode === 'classic' && i >= LEN) continue;
        const y = Y0 + off - i * RH;
        if (y + RH / 2 < 0 || y - RH / 2 > LH) continue;
        for (let q = 0; q < row.lanes.length; q++) {
          const x = row.lanes[q] * CW + 3, ty = y - RH / 2 + 3;
          if (row.done[q]) {
            const f = Math.min(1, row.t[q] / 14);
            if (f >= 1) continue;
            g.globalAlpha = 1 - f; g.fillStyle = sg.hue; g.fillRect(x, ty + (RH - 6) * f * .5, CW - 6, (RH - 6) * (1 - f * .5));
            g.globalAlpha = 1; continue;
          }
          const bad = s.over && s.wrong && s.wrong.miss && s.wrong.row === i;
          g.fillStyle = bad ? '#c4503e' : INK; g.fillRect(x, ty, CW - 6, RH - 6);
          if (i === 0 && !s.started && O.guide !== false) { g.fillStyle = PAPER; g.font = '700 20px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.mode === 'zen' ? 'Start' : 'Tap', x + (CW - 6) / 2, y); }
        }
      }
      if (s.over && s.wrong && !s.wrong.miss) { g.fillStyle = '#c4503e'; g.globalAlpha = .85; g.fillRect(s.wrong.lane * CW + 3, rowY(s, s.idx) - RH / 2 + 3, CW - 6, RH - 6); g.globalAlpha = 1; }
      if (s.over && s.wrong && !s.wrong.miss) { g.strokeStyle = '#c4503e'; g.lineWidth = 3; g.strokeRect(s.wrong.lane * CW + 3, 480 - 40, CW - 6, 80); }
      g.translate(-sx, 0);
      // progress
      g.fillStyle = '#e4dfd2'; g.fillRect(0, 0, LW, 5); g.fillStyle = sg.hue;
      g.fillRect(0, 0, LW * (s.mode === 'classic' ? Math.min(1, s.idx / LEN) : s.mode === 'zen' ? 1 - s.tl / ZEN_TIME : Math.min(1, s.idx / 120)), 5);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = INK; g.globalAlpha = .9; g.font = '700 46px Georgia, serif'; g.fillText(String(s.score), LW / 2, 52); g.globalAlpha = 1;
      for (const p of pops) { if (!p.text) continue; g.globalAlpha = Math.max(0, 1 - p.t / .6); g.fillStyle = p.c; g.font = '700 17px system-ui, sans-serif'; g.fillText(p.text, p.x, p.y - p.t * 40); g.globalAlpha = 1; }
      g.restore();
    }, LW / LH);
    const lane = e => { const p = cv.point(e); return Math.max(0, Math.min(LANES - 1, Math.floor(p.x / cv.w * LANES))); };
    cv.el.addEventListener('pointerdown', e => { e.preventDefault(); if (s && s.over && !rep) return; press1(lane(e)); });
    const LK = { d: 0, f: 1, j: 2, k: 3, a: 0, s: 1, l: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3, 1: 0, 2: 1, 3: 2, 4: 3 };
    const unkeys = kit.keys((key, down) => {
      if (!down) return;
      if (s && s.over && key === 'Enter') { start(); return; }
      if (key === 'Escape') { showMenu(); return; }
      if (key in LK && s) press1(LK[key]);
    });
    function frame(now){
      raf = requestAnimationFrame(frame);
      acc += Math.min(.1, (now - last) / 1000); last = now;
      while (acc >= 1 / 60) {
        acc -= 1 / 60;
        if (s) { const was = s.over; step(s); if (s.over && !was) { ctx.sfx('bad'); shake = 10; finish(); } if (s.mode === 'zen' && s.tick % 6 === 0) hud(); }
        for (const p of pops) p.t += 1 / 60; pops = pops.filter(p => p.t < .6);
        for (const p of press) p.t += 1 / 60; press = press.filter(p => p.t < .18);
        if (shake > 0) shake--;
      }
      cv.redraw();
    }
    showMenu();
    raf = requestAnimationFrame(frame);
    return { destroy(){ cancelAnimationFrame(raf); unkeys(); if (rep) rep.close(); if (menu) menu.remove(); cv.destroy(); k.destroy(); } };
  }

  function cover(){
    let r = '<rect width="512" height="512" fill="#faf8f3"/>';
    for (let i = 1; i < 4; i++) r += `<line x1="${i * 128}" y1="0" x2="${i * 128}" y2="512" stroke="#d9d4c8" stroke-width="4"/>`;
    const t = (l, y, c) => `<rect x="${l * 128 + 10}" y="${y}" width="108" height="150" fill="${c}"/>`;
    r += t(1, -40, INK) + t(3, 90, INK) + t(0, 250, INK) + t(2, 360, '#3b6ea8') + t(2, 200, INK);
    r += '<rect x="138" y="360" width="108" height="150" fill="#3b6ea8" opacity="0"/>';
    r += '<line x1="0" y1="440" x2="512" y2="440" stroke="#1a1a1a" stroke-width="5" stroke-dasharray="14 14" opacity=".5"/>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade) { if (window.Arcade.css) window.Arcade.css(CSS); if (window.Arcade.kit) window.Arcade.kit.paper.add('tile-beats'); }
  Arcade.register({
    id: 'tile-beats', title: 'Tile Beats', tagline: 'Tap the tiles. Play the song.', cat: 'arcade',
    how: 'Tap the lowest black tile before it leaves the bottom. Each tap plays the next note of the song. A wrong tap or a missed tile ends the run. Classic plays one song through, Arcade loops and speeds up, Zen gives you 30 seconds with no falling.',
    colors: ['#1a1a1a', '#3b6ea8'], kind: 'solo', modes: [],
    options: [
      { id: 'mode', label: 'Mode', hint: 'Classic plays one song. Arcade speeds up. Zen has no misses.', type: 'select', choices: [{ v: 'classic', label: 'Classic' }, { v: 'arcade', label: 'Arcade' }, { v: 'zen', label: 'Zen' }], default: 'classic' },
      { id: 'speed', label: 'Tile speed', hint: 'Slow is easier to read. Fast is a real test.', type: 'select', choices: [{ v: 'slow', label: 'Slow' }, { v: 'normal', label: 'Normal' }, { v: 'fast', label: 'Fast' }], default: 'normal' },
      { id: 'sound', label: 'Play the song notes', hint: 'Each tap plays the next note. Turn off to play silently.', type: 'toggle', default: true },
      { id: 'grades', label: 'Show Perfect and Good', hint: 'Words that pop up after each tap.', type: 'toggle', default: true },
      { id: 'guide', label: 'Start tile label', hint: 'Writes Tap on the first tile.', type: 'toggle', default: true }
    ],
    cover, mount,
    sim: { LW, LH, RH, LINE, Y0, PERFECT, GOOD, LEN, ZEN_TIME, SONGS, SCALES, melody, create, step, tap, rowY, rps, maxScore }
  });
})();
