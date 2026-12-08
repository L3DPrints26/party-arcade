/* Parkour Rush: automatic runner, 30 hand-built tracks, race or time trial. Fixed-step physics (60 Hz), deterministic track generation. */
(function () {
  'use strict';
  Arcade.css(`
.g-parkour-rush{position:relative;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:#0b1020;margin:0 auto}
.g-parkour-rush canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
.g-parkour-rush .pk-pick{position:absolute;inset:0;z-index:5;background:var(--bg,#0b1020);touch-action:pan-y;color:var(--text,#fff)}
`);

  const FS = 1 / 60, G = 2400, JV = 820, CUT = 470, PH = 44, SH = 22, HW = 13, COY = 0.1, JBUF = 0.12;
  const WALLT = 0.7, WALLV = 480, ZIPV = 560, RAMPV = 980, DEATHY = 1000, LIM = 170, CELL = 200;
  const PCOL = ['#2563eb', '#dc2626', '#eab308', '#16a34a'];

  const TH = [
    { n: 'Rooftops', sky: ['#79c3ee', '#c9e8f8'], lay: ['#a7c4d6', '#7f9db3', '#5d7c93'], kind: ['bld', 'bld', 'bld'], top: '#e9e2d3', face: '#a8503c', deep: '#5c2a22', acc: '#fff3c4' },
    { n: 'Warehouse', sky: ['#3f4c62', '#171d2a'], lay: ['#2e394d', '#262f40', '#1c2331'], kind: ['bld', 'pipe', 'bld'], top: '#e0b84e', face: '#46506a', deep: '#222838', acc: '#ffcf55' },
    { n: 'Jungle Ruins', sky: ['#b8f29a', '#1f5a48'], lay: ['#4d9a62', '#2e7551', '#1b5240'], kind: ['tree', 'col', 'tree'], top: '#7ccf4f', face: '#7a6644', deep: '#3b3022', acc: '#d7ff9a' },
    { n: 'Night City', sky: ['#2a0f66', '#05031a'], lay: ['#3a1a7a', '#2a1360', '#1a0c45'], kind: ['bld', 'bld', 'bld'], top: '#26f2ff', face: '#1a1048', deep: '#0b0626', acc: '#ff3ec9' },
    { n: 'Ice Caves', sky: ['#cdeeff', '#2c5a96'], lay: ['#8cc2ea', '#5f9bd0', '#3d78b4'], kind: ['tri', 'tri', 'tri'], top: '#f2fbff', face: '#79b3de', deep: '#3a6aa0', acc: '#ffffff' },
    { n: 'Factory', sky: ['#7a4630', '#1b1210'], lay: ['#4a302a', '#382420', '#271a18'], kind: ['bld', 'pipe', 'bld'], top: '#f0963c', face: '#463632', deep: '#231a18', acc: '#ffb066' }
  ];

  function rng(s) { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function vT(x, n) { const d = (n - 1) / 29; return Math.min(355 + 115 * d, 285 + 50 * d + x * 0.005); }
  function airT(dy) { dy = Math.max(dy, -100); return (JV + Math.sqrt(JV * JV + 2 * G * dy)) / G; }

  // ---------- tracks (hand-built, identical on every device) ----------
  // Pieces: gap f [dy] (f = share of the longest jump), wall h, tall h, spk w, beam w, crate h, ramp f, boost, lift, slider, zip len,
  // up n, down n, drop h, stones n, orb, flat w. Each pack teaches one thing, each track has one idea.
  const COUNT = 30, PACK = 5;
  const TRACKS = [
    // Rooftops: jumping
    ['First Run', 'gap', 'flat 200, gap .4, gap .45, gap .45, gap .55, gap .5 -50, gap .5 50, gap .6, gap .55, gap .65, gap .45, gap .45, gap .7'],
    ['Vents', 'wall', 'wall 50, wall 50, gap .5, wall 65, wall 65, gap .55, wall 80, gap .5, wall 50, wall 80, gap .65, wall 95, gap .5, wall 60'],
    ['Stairwells', 'up', 'up 4, down 4, gap .55, up 3, gap .6 60, down 3, wall 60, drop 140, up 5, gap .6 70, down 4, gap .65'],
    ['Spike Strip', 'spk', 'spk 60, spk 70, gap .5, spk 81, wall 60, spk 87, spk 60, gap .6, spk 92, up 3, spk 98, down 3, spk 76, spk 76, gap .65'],
    ['Block Party', 'gap', 'gap .6, wall 70, spk 81, gap .7, up 3, gap .6 60, wall 90, spk 87, gap .5 -60, gap .5 -60, drop 160, spk 98, wall 60, gap .75'],
    // Warehouse: sliding and falling crates
    ['Duck', 'beam', 'beam 116, beam 132, gap .5, beam 164, beam 140, wall 60, beam 196, gap .55, beam 148, beam 148, spk 81, beam 200'],
    ['Over Under', 'beam', 'wall 60, beam 140, wall 70, beam 156, gap .55, beam 140, wall 80, beam 180, spk 81, beam 140, gap .65, wall 60, beam 200'],
    ['Crawlspace', 'beam', 'beam 200, spk 76, beam 200, up 3, beam 196, down 3, beam 200, gap .6, beam 164, beam 164, spk 92, beam 200'],
    ['Crate Drop', 'crate', 'crate 70, gap .5, crate 70, crate 80, beam 148, crate 90, spk 81, crate 80, wall 60, crate 90, crate 70, gap .65, crate 100'],
    ['Night Shift', 'crate', 'beam 164, crate 80, gap .65, wall 80, beam 196, spk 92, crate 90, up 4, beam 148, down 4, crate 90, gap .7, beam 180, wall 90'],
    // Jungle Ruins: wall runs and ramps
    ['Temple Wall', 'tall', 'tall 170, gap .5, tall 190, spk 76, tall 200, wall 70, tall 220, gap .55, tall 200, down 4, tall 240'],
    ['Springboard', 'ramp', 'ramp .55, ramp .6, spk 87, ramp .7, wall 70, ramp .75, ramp .65, gap .6, ramp .85, spk 92, ramp .9'],
    ['Old Steps', 'tall', 'up 4, tall 180, down 4, ramp .7, tall 220, spk 87, up 3, ramp .8, drop 160, tall 240, gap .65, wall 90'],
    ['Stepping Stones', 'stones', 'stones 2, gap .5, stones 3, spk 81, stones 3, tall 190, stones 4, ramp .7, stones 3, wall 70, stones 4'],
    ['Idol Escape', 'tall', 'ramp .75, stones 3, tall 220, beam 164, spk 98, ramp .85, tall 250, stones 3, crate 90, gap .75, wall 100, ramp .8, tall 230'],
    // Night City: speed pads and zip lines
    ['Boost Lane', 'boost', 'boost, gap .55, boost, wall 60, gap .65, boost, spk 103, boost, gap .75, beam 164, boost, gap .8, boost, wall 80, gap .7'],
    ['Wire Work', 'zip', 'zip 420, gap .5, zip 480, wall 70, zip 520, spk 87, zip 460, beam 164, zip 600, gap .65, zip 520'],
    ['Express', 'boost', 'boost, ramp .8, boost, zip 520, gap .65, boost, beam 180, spk 103, boost, ramp .9, zip 480, boost, gap .8, wall 90'],
    ['High Wire', 'zip', 'up 4, zip 560, spk 87, zip 520, tall 200, zip 560, up 2, zip 560, crate 90, zip 580, gap .7, zip 500'],
    ['Skyline Sprint', 'zip', 'boost, gap .7, zip 560, wall 90, beam 196, boost, spk 109, ramp .85, tall 220, zip 600, boost, gap .8, crate 90, stones 3, gap .75'],
    // Ice Caves: air jumps and moving ledges
    ['Second Wind', 'orb', 'orb, gap .5, orb, wall 70, orb, orb, spk 87, orb, gap .65, orb, up 3, orb, down 3, orb'],
    ['Ice Lifts', 'lift', 'lift, gap .55, lift, wall 70, lift, lift, spk 87, lift, drop 150, lift, gap .65, lift'],
    ['Drift', 'slider', 'slider, spk 81, slider, gap .6, slider, slider, beam 164, slider, wall 80, lift, slider, gap .7'],
    ['Crevasse', 'orb', 'gap .75, orb, stones 3, orb, lift, gap .75 60, orb, drop 170, stones 4, slider, orb, gap .8'],
    ['Avalanche', 'crate', 'down 5, crate 90, crate 90, up 4, orb, crate 100, slider, down 4, crate 90, spk 103, crate 100, orb, stones 3, crate 100'],
    // Factory: everything
    ['Assembly Line', 'lift', 'lift, beam 180, slider, beam 196, spk 103, lift, crate 90, slider, wall 90, beam 200, lift, orb, beam 164'],
    ['The Press', 'crate', 'crate 90, beam 148, crate 100, wall 90, crate 100, crate 100, spk 109, crate 90, tall 220, crate 100, beam 196, crate 110, gap .75, crate 100'],
    ['Scrapyard', 'stones', 'stones 4, ramp .85, spk 109, tall 240, stones 3, zip 520, wall 100, gap .8 60, beam 200, stones 4, orb, ramp .9, spk 109'],
    ['Overtime', 'boost', 'boost, gap .8, slider, boost, spk 114, zip 600, crate 100, boost, ramp .9, tall 250, beam 200, boost, orb, lift, gap .85, wall 100'],
    ['Meltdown', 'spk', 'spk 109, beam 196, tall 250, gap .85, orb, zip 600, crate 110, spk 114, stones 4, slider, ramp .9, beam 200, wall 110, lift, boost, spk 120, gap .85, crate 100, tall 260, orb']
  ];

  const TR = {};
  function gen(n) {
    n = clamp(n | 0 || 1, 1, COUNT);
    if (TR[n]) return TR[n];
    const def = TRACKS[n - 1], th = ((n - 1) / PACK) | 0, d = (n - 1) / (COUNT - 1), R = rng(n * 7919 + 101);
    const E = [], cps = [[170, 600]], fbs = [], marks = [];
    let x = 0, y = 600, lastCp = 0;
    const sol = (a, b, w, h) => { E.push({ t: 0, x: a, y: b, w: w, h: h || 900 }); };
    let floor = null; // ground in one piece wherever it is level, so no seams show
    const run = (len) => { if (floor && floor.y === y && Math.abs(floor.x + floor.w - x) < 0.5) floor.w += len; else { sol(x, y, len); floor = E[E.length - 1]; } x += len; };
    x = -500; run(1100);
    def[2].split(', ').forEach((piece) => {
      const a = piece.split(' '), k = a[0], p = +a[1] || 0, v = vT(x, n), lead = 150 + v * 0.1;
      if (x - lastCp > 2400) { run(110); cps.push([x - 40, y]); run(90); lastCp = x; }
      const m = { k: k, x: x };
      switch (k) {
        case 'flat': run(p); break;
        case 'gap': { run(lead); const dy = clamp(y + (+a[2] || 0), 444, 756) - y, gm = 0.62 * v * airT(dy); m.x = x; x += gm * p; y += dy; run(250); break; }
        case 'spk': run(lead); m.x = x; E.push({ t: 1, x: x, y: y - 18, w: p, h: 18 }); run(p); run(230); break;
        case 'wall': run(lead); m.x = x; run(44); sol(x - 44, y - p, 44, p); run(220); break;
        case 'tall': run(lead); m.x = x; run(60); sol(x - 60, y - p, 60, p); run(270); break;
        case 'beam': run(lead); m.x = x; E.push({ t: 2, x: x, y: y - 70, w: p, h: 44 }); run(p); run(230); break;
        case 'ramp': run(lead); m.x = x; E.push({ t: 4, x: x, y: y, w: 100 }); run(100); x += Math.max(60, 0.8 * v * (2 * RAMPV / G) * p - 100); run(260); break;
        case 'boost': run(90); m.x = x; E.push({ t: 5, x: x, y: y, w: 120 }); run(520); break;
        case 'lift': case 'slider': {
          run(lead); const hz = k === 'slider', per = 2.4 + R(), g1 = 0.28 * v * airT(0) + 20; m.x = x;
          E.push({ t: 3, x: x + g1, y: y, w: 150, h: 18, a: hz ? 45 : 0, b: hz ? 0 : 55, c: per, e: R() });
          x += 2 * g1 + 150; run(230); break;
        }
        case 'zip': { run(lead); const drop = 90; m.x = x; E.push({ t: 6, x: x - 30, y: y - 140, a: x + p + 10, b: y - 140 + drop }); x += p - 30; y = Math.max(444, y + drop - 100); run(380); break; }
        case 'crate': {
          run(lead); const trig = x + 40, xb = trig + 1.5 * v * 0.75; m.x = x;
          fbs.push(E.length); E.push({ t: 7, x: xb, y: y, w: 64, h: p, a: trig });
          run(xb - x + 64); run(250); break;
        }
        case 'up': case 'down': for (let i = 0; i < p; i++) { run(150); y = clamp(y + (k === 'up' ? -52 : 52), 444, 756); } run(160); break;
        case 'drop': run(160); y = Math.min(756, y + p); run(220); break;
        case 'stones': { run(lead); m.x = x; for (let i = 0; i < p; i++) { const dy = clamp(y + (i % 2 ? 34 : -34), 440, 758) - y; x += 0.62 * v * airT(dy) * 0.52; y += dy; run(130); } run(170); break; }
        case 'orb': { run(lead); m.x = x; E.push({ t: 8, x: x + v * 0.27, y: y - 150, r: 34 }); x += 0.66 * v; run(260); break; }
        default: throw new Error('unknown piece ' + k);
      }
      m.y = y; marks.push(m);
    });
    run(260);
    const fy = y, fx = x + 120; run(1000);
    // spatial grid (each element registered in every 200px cell it can reach, padded)
    const cells = [];
    E.forEach((e, i) => {
      let x0 = e.x, x1 = e.x + (e.w || 0);
      if (e.t === 3) { x0 -= e.a; x1 += e.a; } else if (e.t === 6) { x0 = Math.min(e.x, e.a); x1 = Math.max(e.x, e.a); } else if (e.t === 8) { x0 -= e.r; x1 += e.r; }
      x0 -= 20; x1 += 20;
      for (let c = Math.max(0, Math.floor(x0 / CELL)); c <= Math.floor(x1 / CELL); c++) (cells[c] || (cells[c] = [])).push(i);
    });
    let par = 0; for (let px = 0; px < fx; px += 100) par += 100 / vT(px, n);
    return (TR[n] = { n: n, name: def[0], key: def[1], marks: marks, E: E, cps: cps, fbs: fbs, fx: fx, fy: fy, cells: cells, th: th, len: fx, par: par * 1.04 + 1.5 });
  }
  const NONE = [];
  const cellAt = (T, x) => T.cells[Math.max(0, (x / CELL) | 0)] || NONE;

  // square SVG: three consecutive stretches of the real track, starting where this level's idea shows up
  function preview(n) {
    const T = gen(n), th = TH[T.th], key = T.key, W = 760, H = 253, f = (v) => Math.round(v);
    const mine = T.marks.filter((m) => m.k === key), all = mine.length ? mine : T.marks;
    let start = all[0].x, score = -1;
    all.forEach((m) => { const s = T.marks.filter((o) => o.x >= m.x - 90 && o.x < m.x + W * 3 - 300).reduce((q, o) => q + (o.k === key ? 4 : o.k === 'flat' ? 0 : 1), 0); if (s > score && m.x + W * 2 < T.fx) { score = s; start = m.x; } });
    const rect = (x, y, w, h, c) => '<rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(w) + '" height="' + f(h) + '" fill="' + c + '"/>';
    let out = '<svg viewBox="0 0 ' + W + ' ' + H * 3 + '" xmlns="http://www.w3.org/2000/svg">';
    for (let row = 0; row < 3; row++) {
      const x0 = start - 130 + row * W, here = T.E.filter((e) => e.t === 0 && e.h === 900 && e.x < x0 + W && e.x + e.w > x0).map((e) => e.y);
      const y0 = (here.length ? Math.max(...here) : 600) - H + 50;
      let s = rect(x0, y0, W, H, th.sky[0]);
      for (const e of T.E) {
        const right = e.t === 6 ? e.a : e.x + (e.w || e.r || 0) + 60; if (right < x0 || e.x - 60 > x0 + W) continue;
        if (e.t === 0) s += rect(e.x, e.y, e.w + 1, Math.min(e.h, y0 + H - e.y), th.face) + rect(e.x, e.y, e.w + 1, 16, th.top);
        else if (e.t === 1) { let d = ''; for (let q = e.x; q < e.x + e.w - 10; q += 30) d += 'M' + f(q) + ' ' + f(e.y + 18) + 'l15 -48l15 48z'; s += '<path d="' + d + '" fill="#e5231b" stroke="#fff" stroke-width="4"/>'; }
        else if (e.t === 2) s += rect(e.x + e.w / 2 - 6, y0, 12, e.y - y0, '#222838') + rect(e.x, e.y - 6, e.w, e.h + 6, '#ffd23f') + rect(e.x, e.y + e.h - 14, e.w, 14, '#1a1a22');
        else if (e.t === 3) s += rect(e.x, e.y, e.w, 34, '#fff') + '<path d="M' + f(e.x + e.w / 2) + ' ' + f(e.y - 70) + (e.b ? 'v52m-22 -30l22 -22l22 22' : 'm-52 40h104m-22 -22l22 22l-22 22') + '" fill="none" stroke="#ffd23f" stroke-width="14"/>';
        else if (e.t === 4) s += '<path d="M' + f(e.x) + ' ' + f(e.y) + 'l' + e.w + ' -66v66z" fill="#ff8a1f"/>';
        else if (e.t === 5) s += rect(e.x, e.y - 24, e.w, 28, '#34d47a') + '<path d="M' + f(e.x + 30) + ' ' + f(e.y - 64) + 'l26 20l-26 20m36 -40l26 20l-26 20" fill="none" stroke="#34d47a" stroke-width="13"/>';
        else if (e.t === 6) s += '<path d="M' + f(e.x) + ' ' + f(e.y) + 'L' + f(e.a) + ' ' + f(e.b) + '" stroke="#fff" stroke-width="16"/>' + rect(e.x - 9, e.y - 10, 18, 150, '#8791ad') + rect(e.a - 9, e.b - 10, 18, 150, '#8791ad');
        else if (e.t === 7) s += rect(e.x - 8, e.y - 180, e.w + 16, e.h, '#4b546e') + rect(e.x + 4, e.y - 180 + e.h / 2 - 10, e.w - 8, 20, '#ffd23f') + '<path d="M' + f(e.x + e.w / 2) + ' ' + f(e.y - 180 + e.h) + 'v50m-24 -26l24 26l24 -26" fill="none" stroke="#fff" stroke-width="12"/>';
        else if (e.t === 8) s += '<circle cx="' + f(e.x) + '" cy="' + f(e.y) + '" r="34" fill="#f2a81d" stroke="#fff" stroke-width="12"/>';
      }
      out += '<svg x="0" y="' + row * H + '" width="' + W + '" height="' + H + '" viewBox="' + f(x0) + ' ' + f(y0) + ' ' + W + ' ' + H + '">' + s + '</svg>' + (row ? rect(0, row * H - 3, W, 6, '#0b1020') : '');
    }
    return out + '</svg>';
  }

  // ---------- physics ----------
  function mvPos(e, t) {
    const w = 6.2832 * (t / e.c + e.e), s = Math.sin(w);
    return [e.x + e.a * s, e.y + e.b * s];
  }
  function fbTop(e, t0, t) { // falling block top y; null if not triggered
    if (t0 == null) return null;
    const k = (t - t0 - 0.1) / 0.35;
    if (k <= 0) return e.y - e.h - 520;
    if (k >= 1) return e.y - e.h;
    return e.y - e.h - 520 + 520 * k * k;
  }
  function solidHit(T, fb, t, P, ph) {
    const l = P.x - HW, r = P.x + HW, top = P.y - ph, bot = P.y, c = cellAt(T, P.x);
    for (let i = 0; i < c.length; i++) {
      const e = T.E[c[i]];
      if (e.t === 0) { if (r > e.x && l < e.x + e.w && bot > e.y + 0.01 && top < e.y + e.h - 0.01) return e; }
      else if (e.t === 7) { const t0 = fb[c[i]]; if (t0 != null && t - t0 - 0.45 >= 0 && r > e.x && l < e.x + e.w && bot > e.y - e.h + 0.01 && top < e.y - 0.01) return { x: e.x, y: e.y - e.h, w: e.w, h: e.h }; }
    }
    return null;
  }
  function respawn(T, P) {
    const c = T.cps[P.cp];
    P.x = c[0]; P.y = c[1]; P.u = 0; P.v = 0; P.g = 1; P.sl = 0; P.wl = 0; P.zp = 0; P.st = 0; P.bo = 0; P.jb = 0; P.jp = 0; P.aj = 0; P.mv = 0; P.de = 0;
  }
  function kill(P, em) { P.de = 0.5; P.u = 0; P.sl = 0; P.wl = 0; P.zp = 0; if (em) em(3); }

  function step(T, t, P, fb, h, em) {
    if (P.de > 0) { P.de -= h; if (P.de <= 0) respawn(T, P); return; }
    const E = T.E;
    for (let i = 0; i < T.fbs.length; i++) { const e = E[T.fbs[i]]; if (fb[T.fbs[i]] == null && P.x >= e.a) fb[T.fbs[i]] = t; }
    const jh = P.fin ? 0 : P.j, dh = P.fin ? 0 : P.d;
    P.co = P.g ? COY : Math.max(0, P.co - h); P.jb = Math.max(0, P.jb - h); P.bo = Math.max(0, P.bo - h); P.st = Math.max(0, P.st - h); P.zc = Math.max(0, P.zc - h);
    if (P.fin) P.jb = 0;
    // moving platform carry
    if (P.mv) { const e = E[P.mv - 1], a = mvPos(e, t), b = mvPos(e, t + h); P.x += b[0] - a[0]; P.y += b[1] - a[1]; }
    // zip line
    if (P.zp) {
      const z = E[P.zp - 1], dx = z.a - z.x, dy = z.b - z.y, len = Math.hypot(dx, dy);
      P.x += ZIPV * dx / len * h; const s = (P.x - z.x) / dx; P.y = z.y + s * dy + PH; P.g = 0; P.mv = 0;
      if (P.jb > 0) { P.zp = 0; P.zc = 0.35; P.v = -JV * 0.75; P.u = ZIPV * dx / len; P.jb = 0; P.jp = 1; if (em) em(1); }
      else if (s >= 1) { P.zp = 0; P.zc = 0.35; P.u = ZIPV * dx / len; P.v = ZIPV * dy / len; }
      return;
    }
    if (dh && P.g) P.sl = 1; else if (!dh || !P.g) P.sl = 0;
    const ph = P.sl ? SH : PH;
    // horizontal speed
    const tv = vT(P.x, T.n) * (P.bo > 0 ? 1.32 : 1) * (P.st > 0 ? 0.55 : 1) * (P.fin ? 0.3 : 1) * (P.sl ? 1.04 : 1);
    P.u += clamp(tv - P.u, -1800 * h, 900 * h);
    // jump
    if (P.jb > 0) {
      if (P.g || P.co > 0) { P.v = -JV; P.g = 0; P.co = 0; P.jb = 0; P.sl = 0; P.jp = 1; P.mv = 0; if (em) em(1); }
      else if (P.aj > 0 && P.wl <= 0) { P.v = -JV * 0.85; P.aj = 0; P.jb = 0; P.jp = 1; if (em) em(10); }
    }
    if (!jh && P.jp && P.v < -CUT) P.v = -CUT;
    if (P.v >= 0) P.jp = 0;
    // vertical velocity
    if (P.wl > 0) { P.v = -WALLV; P.wl -= h; if (!jh) P.wl = 0; }
    else { P.v += G * h; if (dh && !P.g) P.v += 3600 * h; if (P.v > 1250) P.v = 1250; }
    // horizontal move
    const wasWall = P.wl > 0; let hit = 0, dx = P.u * h;
    while (Math.abs(dx) > 1e-6) {
      const c = clamp(dx, -8, 8); dx -= c; P.x += c;
      const w = solidHit(T, fb, t, P, ph);
      if (w) {
        if (P.y - w.y <= 14 && P.y - w.y > 0) { P.y = w.y; if (solidHit(T, fb, t, P, ph)) { P.x -= c; hit = 1; break; } continue; }
        P.x = c > 0 ? w.x - HW - 0.01 : w.x + w.w + HW + 0.01; hit = 1; break;
      }
    }
    if (hit) {
      if (jh || P.jb > 0) { if (P.wl <= 0) { P.wl = WALLT; if (em) em(9); } P.u = 0; }
      else { P.st = 0.45; P.u = 0; }
    } else if (wasWall && P.wl > 0) { P.wl = 0; P.v = -260; P.u = Math.max(P.u, tv * 0.9); }
    // vertical move
    const prevFeet = P.y; let dy = P.v * h, landed = 0; P.mv = 0;
    while (Math.abs(dy) > 1e-6) {
      const c = clamp(dy, -8, 8); dy -= c; P.y += c;
      const w = solidHit(T, fb, t, P, ph);
      if (w) {
        if (c > 0) { P.y = w.y; P.v = 0; landed = 1; } else { P.y = w.y + w.h + ph; P.v = 0; P.wl = 0; }
        break;
      }
    }
    if (!landed && P.v >= 0) {
      const cl = cellAt(T, P.x);
      for (let i = 0; i < cl.length; i++) {
        const e = E[cl[i]]; if (e.t !== 3) continue;
        const m = mvPos(e, t + h);
        if (P.x + HW > m[0] && P.x - HW < m[0] + e.w && prevFeet <= m[1] + 4 && P.y >= m[1]) { P.y = m[1]; P.v = 0; landed = 1; P.mv = cl[i] + 1; break; }
      }
    }
    if (landed) { if (!P.g && P.v === 0 && em) em(2); P.g = 1; P.jp = 0; P.aj = 0; } else P.g = 0;
    // objects
    const cl = cellAt(T, P.x), bx0 = P.x - HW + 3, bx1 = P.x + HW - 3, by0 = P.y - ph + 3, by1 = P.y - 2;
    for (let i = 0; i < cl.length; i++) {
      const e = E[cl[i]];
      switch (e.t) {
        case 1: if (bx1 > e.x && bx0 < e.x + e.w && by1 > e.y + 2 && by0 < e.y + e.h) { kill(P, em); return; } break;
        case 2: if (bx1 > e.x && bx0 < e.x + e.w && by1 > e.y && by0 < e.y + e.h) { kill(P, em); return; } break;
        case 7: { const tp = fbTop(e, fb[cl[i]], t); if (tp != null && t - fb[cl[i]] - 0.45 < 0 && bx1 > e.x && bx0 < e.x + e.w && by1 > tp && by0 < tp + e.h) { kill(P, em); return; } break; }
        case 5: if (P.g && P.x > e.x && P.x < e.x + e.w && Math.abs(P.y - e.y) < 3) { if (P.bo <= 0 && em) em(5); P.bo = 1.1; } break;
        case 4: if (P.g && P.x > e.x && P.x < e.x + e.w && Math.abs(P.y - e.y) < 3) { P.v = -RAMPV; P.g = 0; P.jp = 0; if (em) em(6); } break;
        case 8: { const nx = clamp(e.x, P.x - HW, P.x + HW), ny = clamp(e.y, P.y - ph, P.y); if (Math.hypot(e.x - nx, e.y - ny) < e.r && !P.g) P.aj = 1; break; }
        case 6: if (!P.g && P.zc <= 0) {
          const s = (P.x - e.x) / (e.a - e.x); if (s >= 0 && s <= 1 && Math.abs(P.y - PH - (e.y + s * (e.b - e.y))) < 28) { P.zp = cl[i] + 1; P.sl = 0; P.wl = 0; P.aj = 0; if (em) em(7); }
        } break;
      }
    }
    if (P.y > DEATHY) { kill(P, em); return; }
    for (let i = P.cp + 1; i < T.cps.length; i++) if (P.x >= T.cps[i][0]) { P.cp = i; if (em) em(4); } else break;
    if (!P.fin && P.x >= T.fx) { P.fin = t + h; if (em) em(8); }
  }

  const BOT = { 1: { n: 6, hz: 0.5, m: 0.22, rj: 0.03 }, 2: { n: 4, hz: 0.65, m: 0.12, rj: 0.012 }, 3: { n: 3, hz: 0.9, m: 0.05, rj: 0.004 }, 4: { n: 2, hz: 1.1, m: 0.015, rj: 0.001 }, 5: { n: 1, hz: 1.2, m: 0.006, rj: 0 }, 9: { n: 1, hz: 1.4, m: 0, rj: 0 } };
  const SEQ = [ // [jump intervals], [slide intervals]
    [[], []], [[[0, 0.12]], []], [[[0, 0.25]], []], [[[0, 0.9]], []], [[[0, 0.18], [0.34, 0.46]], []], [[[0, 0.18], [0.44, 0.9]], []], [[[0, 0.18], [0.28, 0.4]], []], [[[0, 0.18], [0.4, 0.55]], []], [[[0, 0.14], [0.3, 0.8]], []], [[], [[0, 0.5]]], [[], [[0, 0.9]]], [[[0, 0.06]], []], [[[0, 0.4]], []]
  ];
  [0.04, 0.08, 0.13, 0.2, 0.28, 0.36, 0.45].forEach((t) => { SEQ.push([[[t, t + 0.12]], []]); SEQ.push([[[t, t + 0.6]], []]); });
  const inIv = (iv, t) => { for (let i = 0; i < iv.length; i++) if (t >= iv[i][0] && t < iv[i][1]) return 1; return 0; };
  function hash(a) { const x = Math.sin(a * 78.233 + 1.7) * 43758.5453; return x - Math.floor(x); }

  function simulate(T, S, P, seq, H) {
    const Q = Object.assign({}, P), fb = Object.assign({}, S.fb), n = Math.round(H / FS); let t = S.t;
    for (let i = 0; i < n; i++) {
      const tt = i * FS, nj = inIv(seq[0], tt), nd = inIv(seq[1], tt);
      if (nj && !Q.j) Q.jb = JBUF; Q.j = nj; Q.d = nd;
      step(T, t, Q, fb, FS, null); t += FS;
      if (Q.de > 0) return -1 - (n - i) * 0; // died
      if (Q.fin) return 1e6;
    }
    return Q.x - P.x > 0.45 * vT(P.x, T.n) * H ? Q.x - P.x : -2;
  }

  // ---------- game ----------
  const fmt = (t) => { t = Math.max(0, t); const m = Math.floor(t / 60); return m + ':' + (t - m * 60 < 10 ? '0' : '') + (t - m * 60).toFixed(1); };
  const runner = (n, i) => ({ x: gen(n).cps[0][0] - i * 12, y: 600, u: 0, v: 0, g: 1, co: COY, jb: 0, j: 0, d: 0, sl: 0, wl: 0, aj: 0, zp: 0, zc: 0, bo: 0, st: 0, de: 0, cp: 0, fin: 0, jp: 0, mv: 0 });
  const game = {
    id: 'parkour-rush',
    title: 'Parkour Rush',
    tagline: 'Sprint, vault and slide to the line.',
    how: 'Your runner moves on its own. Tap or hold to jump (hold longer to jump higher), swipe down or use the slide zone to slide under beams. Hold jump into a tall wall to run up it. Reach the finish first, or beat the ghost in a time trial. Thirty hand-built tracks in six places.',
    colors: ['#14b8a6', '#0b1d3a'],
    cat: 'arcade',
    kind: 'realtime',
    players: { min: 1, max: 4 },
    modes: ['ai', 'local', 'party'],
    options: [
      { id: 'race', label: 'Mode', hint: 'Time trial: you against the ghosts', type: 'select', choices: [{ v: 'race', label: 'Race' }, { v: 'trial', label: 'Time trial' }], default: 'race' }
    ],

    cover() {
      return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
<defs>
<linearGradient id="pk1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a4c"/><stop offset="0.55" stop-color="#b13b7a"/><stop offset="1" stop-color="#1b1450"/></linearGradient>
<linearGradient id="pk2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b2a7a"/><stop offset="1" stop-color="#150f3a"/></linearGradient>
<linearGradient id="pk3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#23304f"/><stop offset="1" stop-color="#0a0f22"/></linearGradient>
<linearGradient id="pk4" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#22d3ee" stop-opacity="0"/><stop offset="1" stop-color="#9ff3ff" stop-opacity="0.9"/></linearGradient>
<radialGradient id="pk5" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff2b8"/><stop offset="1" stop-color="#ff9a5a" stop-opacity="0"/></radialGradient>
<radialGradient id="pk6" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#d8fbff"/><stop offset="0.5" stop-color="#22d3ee"/><stop offset="1" stop-color="#0b5f86"/></radialGradient>
<filter id="pkb" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="8"/></filter>
</defs>
<rect width="512" height="512" fill="url(#pk1)"/>
<circle cx="360" cy="190" r="150" fill="url(#pk5)"/>
<circle cx="360" cy="190" r="62" fill="#ffe7a8"/>
<g fill="url(#pk2)"><path d="M0 330 L40 250 L60 250 L60 210 L110 210 L110 280 L150 280 L150 230 L210 230 L210 300 L260 300 L260 250 L320 250 L320 310 L380 310 L380 220 L440 220 L440 290 L512 290 V512 H0Z"/></g>
<g fill="#ffd9a0" opacity="0.5"><rect x="70" y="225" width="8" height="8"/><rect x="90" y="225" width="8" height="8"/><rect x="160" y="250" width="8" height="8"/><rect x="190" y="250" width="8" height="8"/><rect x="395" y="240" width="8" height="8"/><rect x="415" y="240" width="8" height="8"/></g>
<path d="M0 392 H214 L222 380 H512 V512 H0Z" fill="url(#pk3)"/>
<path d="M0 392 H214 L222 380 H512" fill="none" stroke="#7de8ff" stroke-width="5" stroke-linejoin="round"/>
<path d="M0 400 H206" stroke="#22d3ee" stroke-opacity="0.4" stroke-width="10" filter="url(#pkb)"/>
<path d="M330 380 H512 V512 H330Z" fill="#0a0f22"/>
<path d="M330 380 H512" stroke="#7de8ff" stroke-width="5"/>
<path d="M330 380 V512" stroke="#7de8ff" stroke-opacity="0.5" stroke-width="4"/>
<g stroke="#ffb07a" stroke-width="3" opacity="0.45"><path d="M0 440 H190"/><path d="M0 470 H190"/></g>
<rect x="60" y="270" width="250" height="14" rx="7" fill="url(#pk4)" transform="rotate(-10 185 277)" opacity="0.75"/>
<ellipse cx="256" cy="448" rx="70" ry="10" fill="#000" opacity="0.35" filter="url(#pkb)"/>
<g transform="translate(262 232) rotate(-14)">
<path d="M-70 -24 Q-110 -30 -150 -8 Q-110 -22 -72 -8Z" fill="#f43f9e"/>
<path d="M-40 18 Q-80 44 -96 72" stroke="#0b4f74" stroke-width="22" stroke-linecap="round" fill="none"/>
<path d="M-6 26 Q22 54 56 46" stroke="#0e7aa8" stroke-width="22" stroke-linecap="round" fill="none"/>
<path d="M6 -26 Q44 -50 78 -34" stroke="#0b4f74" stroke-width="18" stroke-linecap="round" fill="none"/>
<rect x="-44" y="-44" width="82" height="76" rx="30" fill="url(#pk6)"/>
<path d="M-30 -30 Q0 -44 30 -30" stroke="#fff" stroke-opacity="0.55" stroke-width="6" stroke-linecap="round" fill="none"/>
<path d="M-48 -4 Q-18 8 36 -6" stroke="#0b5f86" stroke-opacity="0.6" stroke-width="5" fill="none"/>
<circle cx="52" cy="-62" r="27" fill="url(#pk6)"/>
<path d="M36 -70 Q62 -80 76 -58 Q60 -52 36 -56Z" fill="#06223a"/>
<path d="M44 -66 Q60 -72 68 -64" stroke="#7de8ff" stroke-width="3" fill="none" stroke-linecap="round"/>
<path d="M-8 -30 Q22 -34 44 -22" stroke="#e8fcff" stroke-opacity="0.5" stroke-width="5" fill="none" stroke-linecap="round"/>
</g>
<g fill="#fff" opacity="0.7"><circle cx="410" cy="352" r="4"/><circle cx="430" cy="366" r="3"/><circle cx="452" cy="344" r="2.5"/></g>
</svg>`;
    },

    init(players, opts) {
      opts = opts || {};
      const n = clamp(Math.round(+opts.track) || 1, 1, COUNT);
      return { tr: n, race: opts.race === 'trial' ? 0 : 1, cd: 3.2, hold: 0, t: 0, k: 0, ov: 0, w: -1, ft: 0, en: 0, ev: [], fb: {}, acc: 0, P: players.map((pl, i) => runner(n, i)) };
    },

    action(S, p, a) {
      if (!a) return null;
      // before the start, the host (player 0) can pause the countdown and choose the track
      if (a.k === 'hold' || a.k === 'tr') {
        if (p > 0 || S.t > 0 || S.ov) return null;
        if (a.k === 'hold') S.hold = a.v ? 1 : 0;
        else { const n = Math.round(+a.n); if (!(n >= 1 && n <= COUNT)) return null; S.tr = n; S.hold = 0; S.cd = 3.2; S.fb = {}; S.P = S.P.map((q, i) => runner(n, i)); }
        return S;
      }
      if (a.k !== 'in') return null;
      const i = (a.p >= 0 && a.p < S.P.length && a.p === (a.p | 0)) ? a.p : p, P = S.P[i];
      if (!P) return null;
      const j = a.j ? 1 : 0, d = a.d ? 1 : 0;
      if (j && !P.j && S.cd <= 0) P.jb = JBUF;
      P.j = j; P.d = d;
      return S;
    },

    tick(S, dt) {
      if (S.ov || S.hold) return;
      dt = clamp(dt, 0, 0.1); S.k++; S.acc += dt;
      const T = gen(S.tr);
      while (S.acc >= FS - 1e-9) {
        S.acc -= FS;
        if (S.cd > 0) { S.cd -= FS; if (S.cd <= 0) { S.cd = 0; } continue; }
        S.t += FS;
        for (let i = 0; i < S.P.length; i++) {
          step(T, S.t, S.P[i], S.fb, FS, (ty) => { S.en++; S.ev.push([S.en, ty, Math.round(S.P[i].x), Math.round(S.P[i].y), i]); if (S.ev.length > 8) S.ev.shift(); });
        }
        let fw = -1, ft = 1e9;
        S.P.forEach((P, i) => { if (P.fin && P.fin < ft) { ft = P.fin; fw = i; } });
        if (S.race) { if (fw >= 0 && S.t - ft > 2) S.ov = 1; }
        else if (S.P[0].fin && S.t - S.P[0].fin > 1.2) S.ov = 1;
        if (S.t >= LIM) S.ov = 1;
        if (S.ov) break;
      }
    },

    ai(S, p, diff) {
      if (S.cd > 0 || S.ov) return null;
      const P = S.P[p]; if (!P || P.fin || P.de > 0) return null;
      const df = diff === 9 ? 9 : clamp(Math.round(diff) || 3, 1, 5), B = BOT[df];
      if ((S.k + p) % B.n) return null;
      if (P.j && P.g && P.wl <= 0 && P.u > 50) return { k: 'in', p: p, j: 0, d: P.d };
      const T = gen(S.tr), r = hash(S.k * 31 + p * 7);
      const hzf = B.hz / 1.4, HZ = (q) => hzf * (q[0].length ? 1.3 : q[1].length ? q[1][0][1] + 0.5 : 0.7);
      if ((P.j || P.d) && !P.g) { const keep = [P.j ? [[0, 0.9]] : [], P.d ? [[0, 0.9]] : []]; if (simulate(T, S, P, keep, 1.2 * hzf) >= 0 && r >= B.m) return null; }
      let pick = SEQ[0], ok = simulate(T, S, P, SEQ[0], HZ(SEQ[0]));
      if (ok < 0) {
        let best = -9;
        for (let i = 1; i < SEQ.length; i++) { const q = simulate(T, S, P, SEQ[i], HZ(SEQ[i])); if (q > 0) { pick = SEQ[i]; best = q; break; } }
        if (best < 0) pick = SEQ[3];
        if (r < B.m) pick = SEQ[0];
      } else if (r > 1 - B.rj) pick = SEQ[2];
      const j = inIv(pick[0], 0), d = inIv(pick[1], 0);
      if (j === P.j && d === P.d) return null;
      return { k: 'in', p: p, j: j, d: d };
    },

    redact(S) {
      const r1 = (x) => Math.round(x * 10) / 10, c = {};
      for (const k in S) if (k !== 'acc') c[k] = S[k];
      c.cd = Math.round(S.cd * 100) / 100; c.t = Math.round(S.t * 100) / 100;
      c.fb = {}; for (const k in S.fb) c.fb[k] = Math.round(S.fb[k] * 100) / 100;
      c.P = S.P.map((P) => ({ x: r1(P.x), y: r1(P.y), u: Math.round(P.u), v: Math.round(P.v), g: P.g, sl: P.sl, wl: P.wl > 0 ? 1 : 0, zp: P.zp, bo: P.bo > 0 ? 1 : 0, de: P.de > 0 ? 1 : 0, cp: P.cp, fin: P.fin ? Math.round(P.fin * 100) / 100 : 0, st: P.st > 0 ? 1 : 0, j: P.j, d: P.d }));
      return c;
    },

    result(S) {
      if (!S.ov) return null;
      let w = -1, bt = 1e9, bx = -1;
      S.P.forEach((P, i) => { if (P.fin && P.fin < bt) { bt = P.fin; w = i; } });
      const sc = S.P.map((P) => Math.round(Math.min(1, P.x / gen(S.tr).fx) * 100));
      if (w < 0) { S.P.forEach((P, i) => { if (P.x > bx) { bx = P.x; w = i; } }); return { winner: w, draw: false, text: 'Time up. Track ' + S.tr, scores: sc }; }
      return { winner: w, draw: false, text: 'Track ' + S.tr + ' in ' + fmt(bt), scores: sc };
    },

    mount(el, ctx) {
      const D = document, root = D.createElement('div'); root.className = 'g-parkour-rush';
      const cv = D.createElement('canvas'); root.appendChild(cv); el.appendChild(root);
      const c = cv.getContext('2d');
      let VW = 300, VH = 300, dpr = 1;
      const me = ctx.me, cols = (i) => (ctx.players && ctx.players[i] && ctx.players[i].color) || PCOL[i % 4];
      const nm = (i) => (ctx.name ? ctx.name(i) : 'P' + (i + 1));
      const sv = ctx.save || { get: (k, f) => f, set() { } };
      const skies = new Map();
      function sky(vw, vh, th) {
        const key = th.n + vw + 'x' + vh; let s = skies.get(key); if (s) return s;
        s = D.createElement('canvas'); s.width = Math.max(1, Math.round(vw)); s.height = Math.max(1, Math.round(vh)); const k = s.getContext('2d');
        const g = k.createLinearGradient(0, 0, 0, vh); g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]); k.fillStyle = g; k.fillRect(0, 0, vw, vh);
        k.fillStyle = th.acc; k.globalAlpha = 0.9; k.beginPath(); k.arc(vw * 0.76, vh * 0.17, Math.min(vw, vh) * 0.055, 0, 6.283); k.fill(); k.globalAlpha = 1; if (th === TH[0] || th === TH[2] || th === TH[4]) { k.fillStyle = 'rgba(255,255,255,0.7)'; k.beginPath(); for (const [px, py, r] of [[0.18, 0.2, 1], [0.52, 0.34, 0.7], [0.92, 0.42, 0.85]]) { const u = Math.min(vw, vh) * 0.05 * r; for (const [dx, dy, q] of [[-1.4, 0, 0.8], [0, -0.5, 1.2], [1.4, 0, 0.9]]) { k.moveTo(vw * px + dx * u + q * u, vh * py + dy * u); k.arc(vw * px + dx * u, vh * py + dy * u, q * u, 0, 6.283); } k.rect(vw * px - 1.5 * u, vh * py, 3 * u, 0.9 * u); } k.fill(); }
        skies.set(key, s); return s;
      }
      function fit() {
        const sz = ctx.size || { w: el.clientWidth, h: el.clientHeight };
        VW = Math.max(120, sz.w | 0); VH = Math.max(120, sz.h | 0); skies.clear(); dpr = Math.min(1.5, window.devicePixelRatio || 1);
        root.style.width = VW + 'px'; root.style.height = VH + 'px'; cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
      }
      fit(); if (ctx.onResize) ctx.onResize(fit);

      let cur = null, prv = null, tc = 0, tp = 0, iv = 33, lastEv = -1, lastCd = 9, doneSave = false, banner = '', bannerT = 0, shake = 0;
      const cams = [], parts = [];
      const spawn = (x, y, n, col, sp, up) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = (0.2 + Math.random()) * sp; parts.push({ x: x, y: y, u: Math.cos(a) * s, v: Math.sin(a) * s - (up || 0), l: 1, col: col, r: 1.5 + Math.random() * 2.5 }); } };
      function saveProg(P) {
        const t = P.fin;
        
        const best = sv.get('best', {}) || {}, sm = sv.get('lv.stars', {}) || {}, nb = !best[cur.tr] || t < best[cur.tr];
        if (nb) { best[cur.tr] = Math.round(t * 100) / 100; sv.set('best', best); }
        sm[cur.tr] = 1; sv.set('lv.stars', sm);
        sv.set('lv.cur', Math.min(COUNT, cur.tr + 1));
        banner = 'Finished in ' + fmt(t) + (nb ? '  New best' : ''); bannerT = 6;
      }
      // the host chooses a track before the countdown (player 0, or anyone in pass and play)
      let pick = null, pickBox = null, asked = false;
      const closePick = () => { if (pick) { pick.destroy(); pick = null; } if (pickBox) { pickBox.remove(); pickBox = null; } };
      function openPick() {
        if (!(Arcade.ui && Arcade.ui.levelSelect)) return;
        pickBox = D.createElement('div'); pickBox.className = 'pk-pick'; root.appendChild(pickBox);
        for (const ev of ['pointerdown', 'pointermove', 'pointerup']) pickBox.addEventListener(ev, (e) => e.stopPropagation());
        ctx.send({ k: 'hold', v: 1 });
        pick = Arcade.ui.levelSelect(pickBox, { count: COUNT, pack: PACK, packs: TH.map((t) => t.n), preview: preview, save: sv, title: 'Pick a track', onPick: (n) => { ctx.send({ k: 'tr', n: n }); closePick(); } });
      }
      function onEvents(s) {
        if (lastEv < 0) { lastEv = s.en; return; }
        for (const e of s.ev) {
          if (e[0] <= lastEv) continue; lastEv = e[0];
          const mine = me < 0 || e[4] === me, col = cols(e[4]), ty = e[1];
          if (ty === 1 || ty === 10) { if (mine) ctx.sfx('tap'); spawn(e[2], e[3], 4, '#e8e4dc', 90, 40); }
          else if (ty === 2) { spawn(e[2], e[3], 5, '#d9d4c8', 100, 30); }
          else if (ty === 3) { if (mine) { ctx.sfx('bad'); shake = 8; } spawn(e[2], e[3] - 20, 24, col, 300, 80); }
          else if (ty === 4) { if (mine) ctx.sfx('good'); }
          else if (ty === 5 || ty === 6 || ty === 7) { if (mine) ctx.sfx('whoosh'); spawn(e[2], e[3] - 10, 8, '#7de8ff', 200, 0); }
          else if (ty === 8) { if (mine) ctx.sfx(e[4] === me ? 'win' : 'good'); spawn(e[2], e[3] - 30, 40, col, 380, 120); }
          else if (ty === 9) { spawn(e[2] + 10, e[3] - 20, 3, '#d9d4c8', 70, 20); }
        }
      }
      ctx.onState((s) => {
        prv = cur; cur = s; tp = tc; tc = performance.now();
        if (prv) iv = clamp(iv * 0.8 + (tc - tp) * 0.2, 20, 100);
        if (!asked) { asked = true; if (me <= 0 && s.t === 0 && s.cd > 0) openPick(); }
        onEvents(s);
        if (s.cd > 0 && !s.hold) { const cc = Math.ceil(s.cd); if (cc !== lastCd && cc <= 3) ctx.sfx('tick'); lastCd = cc; } else lastCd = 0;
        // pass and play (me < 0): the first human to finish counts
        const fin = me >= 0 ? s.P[me] : s.P.filter((P, i) => P.fin && !(ctx.players[i] && ctx.players[i].bot)).sort((a, b) => a.fin - b.fin)[0];
        if (!doneSave && fin && fin.fin) { doneSave = true; try { saveProg(fin); } catch (e) { } }
      });

      // ---- input ----
      const nv = () => (me >= 0 ? 1 : Math.max(2, ctx.players.length));
      const inp = [], ptrs = {};
      for (let i = 0; i < 4; i++) inp.push({ j: 0, d: 0, kj: 0, kd: 0, sj: 0, sd: 0 });
      function push(p) {
        const q = inp[p], j = (q.kj || q.sj) ? 1 : 0, d = (q.kd || q.sd) ? 1 : 0;
        if (j === q.j && d === q.d) return; q.j = j; q.d = d; ctx.send({ k: 'in', p: p, j: j, d: d });
      }
      function recalc() {
        for (let i = 0; i < 4; i++) { inp[i].sj = 0; inp[i].sd = 0; }
        for (const id in ptrs) { const q = ptrs[id]; if (q.z === 'd') inp[q.p].sd = 1; else inp[q.p].sj = 1; }
        for (let i = 0; i < 4; i++) push(i);
      }
      function zone(e) {
        const rc = root.getBoundingClientRect(), x = e.clientX - rc.left, y = e.clientY - rc.top;
        const p = me >= 0 ? me : Math.min(nv() - 1, Math.max(0, (y / (rc.height / nv())) | 0));
        return { p: p, z: x > rc.width * 0.7 ? 'd' : 'j', x: e.clientX, y: e.clientY };
      }
      root.addEventListener('pointerdown', (e) => { e.preventDefault(); const z = zone(e); z.sy = e.clientY; ptrs[e.pointerId] = z; try { root.setPointerCapture(e.pointerId); } catch (x) { } recalc(); });
      root.addEventListener('pointermove', (e) => { const q = ptrs[e.pointerId]; if (!q) return; if (q.z === 'j' && e.clientY - q.sy > 34) { q.z = 'd'; recalc(); } });
      const up = (e) => { delete ptrs[e.pointerId]; recalc(); };
      root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
      root.addEventListener('contextmenu', (e) => e.preventDefault());
      const KM = me >= 0 ? [{ j: ['Space', 'ArrowUp', 'KeyW'], d: ['ArrowDown', 'KeyS'] }]
        : [{ j: ['KeyW'], d: ['KeyS'] }, { j: ['ArrowUp'], d: ['ArrowDown'] }, { j: ['KeyI'], d: ['KeyK'] }, { j: ['Numpad8'], d: ['Numpad5'] }];
      function key(e, v) {
        for (let i = 0; i < KM.length; i++) {
          const p = me >= 0 ? me : i;
          if (KM[i].j.indexOf(e.code) >= 0) { inp[p].kj = v; push(p); e.preventDefault(); }
          if (KM[i].d.indexOf(e.code) >= 0) { inp[p].kd = v; push(p); e.preventDefault(); }
        }
      }
      const kd = (e) => { if (!e.repeat && !pickBox) key(e, 1); }, ku = (e) => key(e, 0);
      window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);

      // ---- drawing ----
      const lerp = (a, b, t) => a + (b - a) * t;
      const tiles = [];
      function ground(ti) {
        if (tiles[ti]) return tiles[ti];
        const t = D.createElement('canvas'); t.width = t.height = 120; const k = t.getContext('2d');
        const box = (x, y, w, h, f) => { k.fillStyle = f; k.fillRect(x, y, w, h); };
        box(0, 0, 120, 120, TH[ti].face);
        const dk = 'rgba(0,0,0,0.24)', lt = 'rgba(255,255,255,0.12)';
        if (ti === 0) { for (let y = 0; y < 120; y += 12) { box(0, y, 120, 1.5, dk); for (let x = (y / 12 % 2) * 15; x < 120; x += 30) box(x, y, 1.5, 12, dk); } box(33, 36, 54, 48, '#e9e2d3'); box(37, 40, 46, 40, '#3d5a73'); box(59, 40, 3, 40, '#e9e2d3'); box(37, 40, 46, 12, 'rgba(255,255,255,0.18)'); }
        else if (ti === 1) { for (let x = 0; x < 120; x += 20) { box(x, 0, 6, 120, lt); box(x + 10, 0, 5, 120, dk); } box(0, 56, 120, 6, 'rgba(0,0,0,0.35)'); }
        else if (ti === 2) { for (let y = 0; y < 120; y += 30) { box(0, y, 120, 3, dk); box(0, y + 3, 120, 3, lt); for (let x = (y / 30 % 2) * 30; x < 120; x += 60) box(x, y, 3, 30, dk); } box(8, 33, 22, 7, '#4f8a3c'); box(74, 93, 30, 6, '#4f8a3c'); }
        else if (ti === 3) { for (let y = 14; y < 120; y += 30) for (let x = 10; x < 120; x += 30) box(x, y, 14, 18, (x * 7 + y * 3) % 11 < 4 ? '#ffd57a' : '#2c2168'); }
        else if (ti === 4) { k.fillStyle = 'rgba(255,255,255,0.28)'; k.beginPath(); k.moveTo(0, 0); k.lineTo(50, 0); k.lineTo(10, 70); k.fill(); k.fillStyle = 'rgba(0,40,90,0.16)'; k.beginPath(); k.moveTo(120, 20); k.lineTo(120, 120); k.lineTo(40, 120); k.fill(); box(70, 30, 3, 34, lt); }
        else { box(0, 0, 120, 3, dk); box(0, 60, 120, 3, dk); box(0, 0, 3, 120, dk); box(60, 0, 3, 120, dk); for (const x of [10, 50, 70, 110]) for (const y of [10, 50, 70, 110]) box(x - 2, y - 2, 4, 4, 'rgba(255,255,255,0.3)'); }
        return (tiles[ti] = c.createPattern(t, 'repeat'));
      }
      function layers(vx, vy, vw, vh, left, top, s, th, T) {
        c.drawImage(sky(vw, vh, th), vx, vy, vw, vh);
        if (T.th === 3 || T.th === 5) { c.fillStyle = 'rgba(255,255,255,0.5)'; for (let i = 0; i < 30; i++) { const hx = hash(i * 3.1) * vw, hy = hash(i * 7.7) * vh * 0.5; c.fillRect(vx + hx, vy + hy, 1.5, 1.5); } }
        const fac = [0.12, 0.26, 0.45], sp = [260, 200, 150], base = [0.62, 0.72, 0.8];
        for (let L = 0; L < 3; L++) {
          c.fillStyle = th.lay[L]; const stp = sp[L], i0 = Math.floor((left * fac[L]) / stp) - 1, n = Math.ceil(vw / s / stp) + 3;
          const gy = vy + vh * base[L] - (top > 0 ? 0 : 0);
          for (let i = i0; i < i0 + n; i++) {
            const hh = 60 + hash(i * 1.3 + L * 9.1) * 150 * (L === 0 ? 1.4 : 1), ww = stp * (0.55 + hash(i * 2.9 + L) * 0.4), x = vx + (i * stp - left * fac[L]) * s, k = th.kind[L];
            const bh = hh * s; c.beginPath();
            if (k === 'tri') { c.moveTo(x, gy); c.lineTo(x + ww * s * 0.5, gy - bh * 1.2); c.lineTo(x + ww * s, gy); }
            else if (k === 'tree') { c.rect(x + ww * s * 0.45, gy - bh * 0.5, ww * s * 0.1, bh * 0.5); c.ellipse(x + ww * s * 0.5, gy - bh * 0.6, ww * s * 0.5, bh * 0.45, 0, 0, 6.283); }
            else if (k === 'col') { c.rect(x + ww * s * 0.3, gy - bh, ww * s * 0.25, bh); c.rect(x + ww * s * 0.2, gy - bh - 8 * s, ww * s * 0.45, 8 * s); }
            else if (k === 'pipe') { c.rect(x, gy - bh * 0.6, ww * s, 16 * s); c.rect(x + ww * s * 0.4, gy - bh * 0.6, 16 * s, bh * 0.6); c.rect(x, gy - bh * 0.3, ww * s * 0.6, 10 * s); }
            else c.rect(x, gy - bh, ww * s, bh + 400);
            c.fill();
            if (k === 'bld' && L > 0) { c.fillStyle = (T.th === 3 ? (hash(i) > 0.5 ? 'rgba(255,62,201,0.7)' : 'rgba(38,242,255,0.7)') : 'rgba(255,220,150,0.35)'); for (let wy = 10; wy < hh - 8; wy += 22) for (let wx = 8; wx < ww - 10; wx += 20) if (hash(i * 13 + wx * 0.7 + wy) > 0.55) c.fillRect(x + wx * s, gy - bh + wy * s, 6 * s, 9 * s); c.fillStyle = th.lay[L]; }
          }
        }
      }
      function runnerDraw(x, y, col, ph, st, alpha, name, own, lift) {
        c.save(); c.translate(x, y); c.globalAlpha = alpha;
        const air = !st.g, sl = st.sl, wl = st.wl;
        c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(0, 1, 15, 4, 0, 0, 6.283); c.fill();
        c.lineCap = 'round'; c.lineJoin = 'round';
        const dark = shade(col, -0.35), lite = shade(col, 0.45);
        if (wl) c.rotate(-0.1);
        if (sl) {
          c.strokeStyle = dark; c.lineWidth = 8; c.beginPath(); c.moveTo(-8, -9); c.lineTo(-24, -4); c.moveTo(-6, -6); c.lineTo(-22, -2); c.stroke();
          const g = c.createLinearGradient(-6, -20, 6, 0); g.addColorStop(0, lite); g.addColorStop(1, col);
          c.fillStyle = g; c.beginPath(); c.ellipse(0, -10, 17, 8, -0.25, 0, 6.283); c.fill();
          c.fillStyle = lite; c.beginPath(); c.arc(15, -13, 7, 0, 6.283); c.fill(); c.fillStyle = '#0a1a2e'; c.fillRect(15, -16, 7, 4);
        } else {
          const sw = air ? 0.7 : Math.sin(ph), sw2 = air ? -0.5 : -sw;
          const leg = (s2, cc) => { c.strokeStyle = cc; c.lineWidth = 7; c.beginPath(); c.moveTo(0, -20); c.quadraticCurveTo(7 * s2 + (air ? 6 : 3), -11, 13 * s2 + (air ? 2 : 0), -2 - Math.max(0, -s2) * 9 - (air ? 6 : 0)); c.stroke(); };
          const arm = (s2, cc) => { c.strokeStyle = cc; c.lineWidth = 6; c.beginPath(); c.moveTo(1, -32); c.quadraticCurveTo(-4 * s2 + 4, -26, -11 * s2 + 4, -26 + Math.abs(s2) * 3); c.stroke(); };
          leg(sw2, dark); arm(sw, dark);
          c.save(); c.translate(0, -22); c.rotate(0.18 + (air ? 0.1 : 0)); c.translate(0, 22);
          const g = c.createLinearGradient(-8, -38, 8, -14); g.addColorStop(0, lite); g.addColorStop(1, col);
          c.fillStyle = g; c.beginPath(); c.roundRect(-8, -38, 16, 22, 8); c.fill();
          c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(-3, -36, 3, 14);
          c.fillStyle = lite; c.beginPath(); c.arc(3, -42, 7.5, 0, 6.283); c.fill();
          c.fillStyle = '#0a1a2e'; c.beginPath(); c.roundRect(3, -46, 8, 5, 2.5); c.fill();
          c.restore();
          leg(sw, col); arm(sw2, col);
        }
        c.restore();
        if (name) { c.globalAlpha = 0.9; c.fillStyle = '#fff'; c.font = '700 11px ui-sans-serif,system-ui,sans-serif'; c.textAlign = 'center'; c.fillText(name, x, y - 62 - (lift || 0)); c.globalAlpha = 1; }
      }
      function shade(hex, k) {
        const n = parseInt(hex.slice(1), 16), f = (v) => Math.round(clamp(k < 0 ? v * (1 + k) : v + (255 - v) * k, 0, 255));
        return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')';
      }
      function pos(i, tI) { const a = (prv || cur).P[i], b = cur.P[i]; if (Math.abs(b.x - a.x) > 300) return [b.x, b.y]; return [lerp(a.x, b.x, tI), lerp(a.y, b.y, tI)]; }

      function view(vx, vy, vw, vh, foc, ci, now, dt, tI, tt) {
        const T = gen(cur.tr), th = TH[T.th], s = Math.min(vw / 560, vh / 440);
        const fp = pos(foc, tI), fu = cur.P[foc].u;
        let cam = cams[ci]; if (!cam) cam = cams[ci] = { x: fp[0], y: fp[1], la: 0 };
        if (Math.abs(cam.x - fp[0]) > 500) { cam.x = fp[0]; cam.y = fp[1]; }
        cam.la += (clamp(fu * 0.3, 0, 200) - cam.la) * Math.min(1, dt * 3);
        cam.x += (fp[0] + cam.la - cam.x) * Math.min(1, dt * 10); cam.y += (fp[1] - cam.y) * Math.min(1, dt * 4);
        const left = cam.x - vw * 0.3 / s, top = cam.y - vh * 0.62 / s;
        c.save(); c.beginPath(); c.rect(vx, vy, vw, vh); c.clip();
        layers(vx, vy, vw, vh, left, top, s, th, T);
        c.translate(vx - left * s + (Math.random() - 0.5) * shake, vy - top * s + (Math.random() - 0.5) * shake); c.scale(s, s);
        const rx0 = left - 60, rx1 = left + vw / s + 60, ybot = top + vh / s + 20;
        // elements
        const c0 = Math.max(0, Math.floor(rx0 / CELL)), c1 = Math.floor(rx1 / CELL), seen = {};
        for (let ci2 = c0; ci2 <= c1; ci2++) {
          const cl = T.cells[ci2]; if (!cl) continue;
          for (const idx of cl) {
            if (seen[idx]) continue; seen[idx] = 1; const e = T.E[idx];
            if (e.t === 0) {
              const hh = Math.min(e.h, ybot - e.y + 10);
              c.fillStyle = ground(T.th); c.fillRect(e.x, e.y, e.w, hh);
              if (hh > 130) { c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(e.x, e.y + 130, e.w, hh - 130); }
              // darker sides so every gap and wall reads clearly
              c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(e.x + e.w - 6, e.y, 6, hh); c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(e.x, e.y, 3, hh);
              c.fillStyle = th.top; c.fillRect(e.x - 2, e.y, e.w + 4, 9); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(e.x - 2, e.y, e.w + 4, 2); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(e.x, e.y + 9, e.w, 3);
              if (e.h < 400) { c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 3; c.strokeRect(e.x + 1.5, e.y + 1.5, e.w - 3, e.h - 3); }
            } else if (e.t === 1) {
              c.fillStyle = '#d7dcea'; c.beginPath(); for (let xx = e.x; xx < e.x + e.w - 4; xx += 14) { c.moveTo(xx, e.y + 18); c.lineTo(xx + 7, e.y); c.lineTo(xx + 14, e.y + 18); } c.fill();
              c.fillStyle = '#ff5a5a'; c.beginPath(); for (let xx = e.x; xx < e.x + e.w - 4; xx += 14) { c.moveTo(xx + 3, e.y + 18); c.lineTo(xx + 7, e.y + 6); c.lineTo(xx + 11, e.y + 18); } c.fill();
            } else if (e.t === 2) {
              c.fillStyle = '#394057'; c.fillRect(e.x + 6, e.y - 900, 6, 900 + 4); c.fillRect(e.x + e.w - 12, e.y - 900, 6, 904);
              c.save(); c.beginPath(); c.roundRect(e.x, e.y, e.w, e.h, 6); c.clip(); c.fillStyle = '#ffd23f'; c.fillRect(e.x, e.y, e.w, e.h);
              c.fillStyle = '#1a1a22'; for (let xx = e.x - 40; xx < e.x + e.w; xx += 32) { c.beginPath(); c.moveTo(xx, e.y + e.h); c.lineTo(xx + 16, e.y + e.h); c.lineTo(xx + 40, e.y); c.lineTo(xx + 24, e.y); c.fill(); } c.restore();
            } else if (e.t === 3) {
              const m = mvPos(e, tt);
              const g = c.createLinearGradient(0, m[1], 0, m[1] + e.h); g.addColorStop(0, th.top); g.addColorStop(1, th.deep); c.fillStyle = g; c.beginPath(); c.roundRect(m[0], m[1], e.w, e.h, 6); c.fill();
              c.fillStyle = th.acc; c.globalAlpha = 0.6; c.fillRect(m[0] + 10, m[1] + e.h - 4, e.w - 20, 3); c.globalAlpha = 1;
            } else if (e.t === 4) {
              const g = c.createLinearGradient(e.x, 0, e.x + e.w, 0); g.addColorStop(0, th.face); g.addColorStop(1, th.top); c.fillStyle = g; c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(e.x + e.w, e.y - 30); c.lineTo(e.x + e.w, e.y); c.fill();
            } else if (e.t === 5) {
              c.fillStyle = '#1a2a22'; c.fillRect(e.x, e.y - 4, e.w, 4); c.strokeStyle = '#4dffa0'; c.lineWidth = 4;
              const o = (tt * 60) % 24; for (let xx = e.x + 6; xx < e.x + e.w - 14; xx += 24) { c.beginPath(); c.moveTo(xx + o % 24 * 0, e.y - 2); c.lineTo(xx + 10, e.y - 12 - 0); c.lineTo(xx + 20, e.y - 2); c.stroke(); }
            } else if (e.t === 6) {
              c.strokeStyle = '#cfd6ea'; c.lineWidth = 3; c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(e.a, e.b); c.stroke();
              c.fillStyle = '#5b6482'; c.fillRect(e.x - 4, e.y - 6, 8, 100); c.fillRect(e.a - 4, e.b - 6, 8, 100);
              c.strokeStyle = th.acc; c.lineWidth = 2; c.globalAlpha = 0.5; c.beginPath(); c.moveTo(e.x, e.y + 4); c.lineTo(e.a, e.b + 4); c.stroke(); c.globalAlpha = 1;
            } else if (e.t === 7) {
              const t0 = cur.fb[idx], tp = fbTop(e, t0, tt);
              if (tp != null) {
                const k = t0 == null ? 0 : (tt - t0 - 0.1) / 0.35;
                const g = c.createLinearGradient(0, tp, 0, tp + e.h); g.addColorStop(0, '#8a93ad'); g.addColorStop(1, '#3a4058'); c.fillStyle = g; c.beginPath(); c.roundRect(e.x, tp, e.w, e.h, 6); c.fill();
                c.fillStyle = '#ffd23f'; for (let yy = 8; yy < e.h - 6; yy += 16) c.fillRect(e.x + 8, tp + yy, e.w - 16, 5);
                if (k > 0 && k < 1) { c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(e.x + e.w / 2, tp - 40); c.lineTo(e.x + e.w / 2, tp); c.stroke(); }
              } else if (cur.P[foc].x > e.a - 600) { c.fillStyle = 'rgba(255,200,60,0.25)'; c.fillRect(e.x, top, e.w, 6); }
            } else if (e.t === 8) {
              const oy = e.y + Math.sin(tt * 4) * 4, disc = (r, f) => { c.fillStyle = f; c.beginPath(); c.arc(e.x, oy, r, 0, 6.283); c.fill(); };
              disc(e.r * 0.68, '#fff'); disc(e.r * 0.55, '#f2a81d'); c.strokeStyle = '#fff'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(e.x - 8, oy + 3); c.lineTo(e.x, oy - 6); c.lineTo(e.x + 8, oy + 3); c.stroke();
            }
          }
        }
        // checkpoints and finish
        for (let i = 1; i < T.cps.length; i++) {
          const q = T.cps[i]; if (q[0] < rx0 || q[0] > rx1) continue; const on = cur.P[foc].cp >= i;
          c.fillStyle = '#c6cce0'; c.fillRect(q[0] - 2, q[1] - 90, 4, 90); c.fillStyle = on ? '#4dffa0' : '#7a82a0'; c.beginPath(); c.moveTo(q[0] + 2, q[1] - 90); c.lineTo(q[0] + 36, q[1] - 78); c.lineTo(q[0] + 2, q[1] - 64); c.fill();
        }
        if (T.fx > rx0 - 100 && T.fx < rx1 + 100) {
          c.fillStyle = '#e8ecf8'; c.fillRect(T.fx - 4, top, 8, 2000);
          for (let yy = 0; yy < 5; yy++) for (let xx = 0; xx < 8; xx++) { c.fillStyle = (xx + yy) & 1 ? '#111' : '#fff'; c.fillRect(T.fx - 32 + xx * 8, top + 20 + yy * 8, 8, 8); }
          const gg = c.createLinearGradient(T.fx - 120, 0, T.fx, 0); gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(1, 'rgba(255,255,255,0.25)'); c.fillStyle = gg; c.fillRect(T.fx - 120, top, 120, 2000);
        }
        // particles
        for (let i = parts.length - 1; i >= 0; i--) {
          const q = parts[i]; if (ci === 0) { q.l -= dt * 1.8; if (q.l <= 0) { parts.splice(i, 1); continue; } q.x += q.u * dt; q.y += q.v * dt; q.v += 500 * dt; }
          c.globalAlpha = Math.max(0, q.l); c.fillStyle = q.col; c.beginPath(); c.arc(q.x, q.y, q.r, 0, 6.283); c.fill();
        } c.globalAlpha = 1;
        // runners
        const n = cur.P.length;
        for (let k = 0; k < n; k++) {
          const i = (k + foc + 1) % n, P = cur.P[i]; if (P.de) continue;
          const pp = pos(i, tI), isF = i === foc, ghost = cur.race ? !isF : i !== 0 && !isF, ph = pp[0] * 0.032 + i;
          if (P.g && !P.sl && Math.abs(P.u) > 100 && ci === 0 && Math.random() < dt * 14) spawn(pp[0] - 8, pp[1], 1, 'rgba(230,224,210,0.7)', 40, 25);
          if (P.bo) { c.strokeStyle = 'rgba(125,232,255,0.5)'; c.lineWidth = 3; for (let q = 0; q < 3; q++) { c.beginPath(); c.moveTo(pp[0] - 20 - q * 14, pp[1] - 12 - q * 9); c.lineTo(pp[0] - 60 - q * 14, pp[1] - 12 - q * 9); c.stroke(); } }
          if (P.zp) { const z = T.E[P.zp - 1]; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(pp[0], pp[1] - 44); c.lineTo(pp[0], pp[1] - 62); c.stroke(); }
          runnerDraw(pp[0], pp[1], cols(i), ph, P, isF ? 1 : (ghost ? 0.5 : 0.8), isF ? '' : nm(i).slice(0, 10), isF, i * 13);
        }
        c.restore();
        // HUD
        const P0 = cur.P[foc];
        c.save(); c.beginPath(); c.rect(vx, vy, vw, vh); c.clip(); c.textBaseline = 'top';
        const fs = clamp(vh * 0.05, 13, 22);
        c.font = '800 ' + fs + 'px ui-sans-serif,system-ui,sans-serif'; c.textAlign = 'left'; c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillText(fmt(P0.fin || cur.t), vx + 13, vy + 11); c.fillStyle = '#fff';
        c.fillText(fmt(P0.fin || cur.t), vx + 12, vy + 10);
        if (n > 1) { let rank = 1; for (let i = 0; i < n; i++) if (i !== foc && (cur.P[i].fin ? !P0.fin || cur.P[i].fin < P0.fin : !P0.fin && cur.P[i].x > P0.x)) rank++; c.textAlign = 'right'; c.fillText(cur.race ? 'Place ' + rank + '/' + n : 'Ghost ' + (rank > 1 ? 'ahead' : 'behind'), vx + vw - 12, vy + 10); }
        c.shadowBlur = 0;
        const bw = vw - 24, by = vy + 12 + fs * 1.4;
        c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(vx + 12, by, bw, 4);
        for (let i = 0; i < n; i++) { c.fillStyle = cols(i); c.beginPath(); c.arc(vx + 12 + bw * Math.min(1, cur.P[i].x / T.fx), by + 2, i === foc ? 5 : 3.5, 0, 6.283); c.fill(); }
        // on-screen controls: the left side jumps, the right side slides
        {
          const coarse = matchMedia('(pointer: coarse)').matches, bh = Math.max(34, Math.min(50, vh * 0.08)), y = vy + vh - bh - 8;
          [[vx + 8, vw * 0.7 - 12, coarse ? 'JUMP  (hold = higher)' : 'JUMP  Space / Up', 'j'], [vx + vw * 0.7 + 4, vw * 0.3 - 12, coarse ? 'SLIDE' : 'SLIDE  Down', 'd']].forEach((b) => {
            const held = foc < 4 && inp[foc] && inp[foc][b[3]];
            c.fillStyle = held ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.38)'; c.beginPath(); c.roundRect(b[0], y, b[1], bh, 10); c.fill();
            c.fillStyle = '#fff'; c.font = '700 ' + Math.min(14, fs * 0.85) + 'px ui-sans-serif,system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b[2], b[0] + b[1] / 2, y + bh / 2, b[1] - 8);
          });
        }
        if (P0.de) { c.fillStyle = 'rgba(255,60,60,0.18)'; c.fillRect(vx, vy, vw, vh); }
        c.restore();
      }

      let raf = 0, dead = false, lastT = performance.now(), ghostFlash = 0;
      function frame(now) {
        if (dead) return; raf = requestAnimationFrame(frame);
        const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
        c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#0b1020'; c.fillRect(0, 0, VW, VH);
        if (!cur) return;
        shake = Math.max(0, shake - dt * 22);
        const tI = prv ? Math.min(1.2, (now - tc) / iv) : 1, tt = lerp((prv || cur).t, cur.t, tI);
        if (me >= 0) view(0, 0, VW, VH, me, 0, now, dt, tI, tt);
        else { const n = cur.P.length, h = VH / n; for (let i = 0; i < n; i++) { view(0, i * h, VW, h, i, i, now, dt, tI, tt); if (i) { c.fillStyle = '#000'; c.fillRect(0, i * h - 1, VW, 2); } } }
        const T = gen(cur.tr), th = TH[T.th];
        c.textAlign = 'center'; c.textBaseline = 'middle';
        if (cur.cd > 0 && !cur.hold) {
          const nn = Math.ceil(cur.cd), fr = nn - cur.cd, sc = 1 + Math.max(0, 0.35 - fr) * 1.2;
          c.save(); c.translate(VW / 2, VH * 0.4); c.scale(sc, sc); c.font = '900 ' + Math.min(VW, VH) * 0.3 + 'px ui-sans-serif,system-ui,sans-serif'; c.lineWidth = 10; c.strokeStyle = 'rgba(0,0,0,0.5)'; c.strokeText(String(Math.min(3, nn)), 0, 0); c.fillStyle = '#fff'; c.fillText(String(Math.min(3, nn)), 0, 0); c.restore();
          const stt = (sv.get('lv.stars', {}) || {})[cur.tr] || 0, bb = (sv.get('best', {}) || {})[cur.tr];
          c.font = '800 ' + Math.min(VW, VH) * 0.052 + 'px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = '#fff'; c.shadowColor = '#000'; c.shadowBlur = 8;
          c.fillText(cur.tr + '. ' + T.name, VW / 2, VH * 0.62);
          c.font = '600 ' + Math.min(VW, VH) * 0.04 + 'px ui-sans-serif,system-ui,sans-serif'; c.globalAlpha = 0.85;
          c.fillText((stt ? 'Solved   ' : '') + (bb ? 'Best ' + fmt(bb) : 'No time yet') + '   Par ' + fmt(T.par), VW / 2, VH * 0.62 + Math.min(VW, VH) * 0.07); c.globalAlpha = 1; c.shadowBlur = 0;
        }
        if (bannerT > 0) { bannerT -= dt; c.globalAlpha = Math.min(1, bannerT); c.font = '800 ' + Math.min(VW, VH) * 0.05 + 'px ui-sans-serif,system-ui,sans-serif'; c.fillStyle = '#fff'; c.shadowColor = '#000'; c.shadowBlur = 10; c.fillText(banner, VW / 2, VH * 0.3); c.shadowBlur = 0; c.globalAlpha = 1; }
      }
      raf = requestAnimationFrame(frame);
      return {
        destroy() {
          dead = true; closePick(); cancelAnimationFrame(raf); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku);
          if (root.parentNode) root.parentNode.removeChild(root);
        }
      };
    }
  };
  game._gen = gen; game._step = step; game._preview = preview; game._count = COUNT;
  Arcade.register(game);

/* After-game report: records one value per player from every state this device receives, then graphs it. */
function matchReport(mount, result, cfg) {
  return function (el, ctx) {
    const view = mount.call(this, el, ctx) || {}, end = view.destroy, t0 = Date.now(), T = {};
    let lines = null, prev = null, last = 0, rep = null, timer = 0, done = false;
    const bump = (k, i, n) => { T[k] = T[k] || {}; T[k][i] = (T[k][i] || 0) + n; };
    const top = (k, i, n) => { T[k] = T[k] || {}; T[k][i] = Math.max(T[k][i] || 0, n); };
    const of = (k, i) => (T[k] && T[k][i]) || 0;
    ctx.onState(s => {
      if (done) return;
      const res = result(s), now = Date.now();
      if (cfg.watch) cfg.watch(s, prev, { T, bump, top, of });
      prev = s;
      if (cfg.every && !res && lines && now - last < cfg.every) return;
      const v = cfg.sample(s);
      if (v) { last = now; if (!lines) lines = v.map(() => []); v.forEach((x, i) => lines[i].push(x)); }
      if (!res) return;
      done = true;
      timer = setTimeout(() => {
        const me = ctx.me, who = me >= 0 ? me : res.winner >= 0 ? res.winner : 0, secs = Math.round((now - t0) / 1000);
        const names = cfg.names || ctx.players.map((p, i) => ctx.name(i));
        const mine = res.team ? res.team.members.indexOf(me) >= 0 : res.winner === me;
        const data = lines || [];
        rep = Arcade.ui.report(el, {
          title: res.draw ? 'Draw' : me >= 0 && mine ? 'You win' : res.team ? res.team.name + ' wins' : me >= 0 && res.winner >= 0 && ctx.players.length === 2 ? 'You lose' : res.winner >= 0 ? ctx.name(res.winner) + ' wins' : 'Game over',
          sub: res.text, yLabel: cfg.y, xLabel: cfg.x,
          series: data.map((d, i) => ({ name: names[i], color: (cfg.colors && cfg.colors[i]) || (ctx.players[i] && ctx.players[i].color) || ['#60a5fa', '#f87171', '#34d399', '#fbbf24'][i % 4], data: d })),
          stats: cfg.stats(s, { who, of, data, names, time: Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'), my: t => (me >= 0 ? 'Your ' + t : names[who] + ' ' + t) }),
          buttons: [{ label: 'Continue', primary: true, onClick: () => rep.close() }]
        });
      }, cfg.every ? 550 : 940);
    });
    view.destroy = () => { done = true; clearTimeout(timer); if (rep) rep.close(); if (end) end.call(view); };
    return view;
  };
}
game.mount = matchReport(game.mount, s => game.result(s), {
  y: 'Distance along the track (%)', x: 'Race time', every: 500,
  sample: s => (s.cd > 0 || !s.t ? null : s.P.map(p => Math.round(Math.max(0, Math.min(1, p.x / gen(s.tr).fx)) * 100))),
  watch: (s, prev, h) => { for (const e of s.ev) if (e[1] === 3 && e[0] > (h.T.seen || 0)) h.bump('fell', e[4], 1); h.T.seen = s.en; },
  stats: (s, r) => [['Track', s.tr], [r.my('time'), s.P[r.who].fin ? fmt(s.P[r.who].fin) : 'Not finished'], [r.my('falls'), r.of('fell', r.who)], ['Race length', fmt(s.t)]]
});
})();
