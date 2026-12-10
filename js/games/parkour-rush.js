/* Parkour Rush: momentum racing. Auto-run, jump / slide / item. 30 hand-built tracks, 60 Hz fixed step, deterministic. */
(function () {
  'use strict';

  // jitter-smoothed playback of the ~30/s snapshots (uneven network arrival must not show on screen)
  function smoother() {
    const q = []; let iv = 50, jit = 0, last = 0, seen = 0;
    return {
      push(s, now) {
        let ts = now;
        if (q.length) {
          const d = now - last;
          if (d < 250) { const c = Math.max(8, Math.min(130, d)); iv += (c - iv) * (seen++ < 10 ? 0.3 : 0.05); jit += (Math.abs(c - iv) - jit) * 0.1; }
          ts = q[q.length - 1].ts + iv; ts += (now - ts) * 0.1;
          if (Math.abs(now - ts) > 150) { ts = now; q.length = 0; }
        }
        last = now; q.push({ s: s, ts: ts }); if (q.length > 8) q.shift();
      },
      // the two snapshots to blend and how far between them (a little past 1 when a packet is late)
      at(now) {
        const n = q.length; if (!n) return null;
        if (n < 2) return { a: q[0].s, b: q[0].s, t: 1 };
        const rt = now - iv - Math.min(70, jit * 2);
        let i = 1; while (i < n - 1 && q[i].ts < rt) i++;
        const a = q[i - 1], b = q[i];
        return { a: a.s, b: b.s, t: Math.max(0, Math.min(1.25, (rt - a.ts) / (b.ts - a.ts || 33))) };
      }
    };
  }
  Arcade.css(`
.g-parkour-rush{position:relative;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:#0b1020;margin:0 auto}
.g-parkour-rush canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
.g-parkour-rush .pk-pick{position:absolute;inset:0;z-index:5;background:var(--bg,#0b1020);touch-action:pan-y;color:var(--text,#fff)}
`);

  const FS = 1 / 60, G = 2400, JV = 820, CUT = 470, PH = 44, SH = 22, HW = 13, COY = 0.1, JBUF = 0.12;
  const WALLT = 0.5, WALLV = 500, ZIPV = 760, RAMPV = 1000, DEATHY = 1050, LIM = 170, CELL = 200, MMAX = 240, REACH = 340;
  const PCOL = ['#2563eb', '#dc2626', '#eab308', '#16a34a'];
  const ITEMS = ['', 'Rocket', 'Zap', 'Mine', 'Shield'];

  const TH = [
    { n: 'Rooftops', sky: ['#3d7fd0', '#ffc59a'], top: '#f3e7cf', face: '#a8503c', deep: '#4a221d', acc: '#ffe9ac' },
    { n: 'Warehouse', sky: ['#2c3850', '#11151f'], top: '#e8b93f', face: '#47536f', deep: '#1d2231', acc: '#ffcf55' },
    { n: 'Jungle Ruins', sky: ['#7fd3c0', '#e8f0a8'], top: '#6fc443', face: '#80693f', deep: '#352a1c', acc: '#fff6b0' },
    { n: 'Night City', sky: ['#0a0630', '#4b1670'], top: '#26f2ff', face: '#1c1250', deep: '#08041e', acc: '#ff3ec9' },
    { n: 'Ice Caves', sky: ['#123a6b', '#7fc4ea'], top: '#f4fcff', face: '#6aa8d8', deep: '#244c7e', acc: '#bff2ff' },
    { n: 'Factory', sky: ['#2b1512', '#d4602a'], top: '#ffa53f', face: '#4a3a36', deep: '#1c1311', acc: '#ffb066' }
  ];

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hash = (a) => { const x = Math.sin(a * 78.233 + 1.7) * 43758.5453; return x - Math.floor(x); };
  const vT = (x, n) => 430 + 60 * (n - 1) / 29 + Math.min(60, x * 0.006);
  const airT = (dy) => { dy = Math.max(dy, -100); return (JV + Math.sqrt(JV * JV + 2 * G * dy)) / G; };

  // ---------- tracks (identical on every device) ----------
  // gap f [dy] | wall h (vault) | tall h (wall run) | tower h (wall jump) | spk w | beam w | crate h | ramp f | boost
  // lift | slider | zip len | swing (grapple) | saw | ball | fork len (top road) | sky len (ramp to high road)
  // hill dy [len] (positive = downhill) | up n | down n | drop h | stones n | orb | flat w
  const COUNT = 30, PACK = 5;
  const TRACKS = [
    // Rooftops: speed and the basics
    ['First Run', 'gap', 'flat 250, gap .5, boost, gap .6, hill 120, gap .65, wall 55, hill -80, boost, gap .7 40, fork 700, ramp .6, gap .75, hill 160, boost, gap .8'],
    ['Downtown Drop', 'hill', 'hill 140, gap .6, hill 120 600, wall 70, boost, gap .8 90, hill -100, spk 80, hill 180 700, gap .85, tall 180, hill 130, fork 800, hill 90, boost, gap .9'],
    ['Top Road', 'fork', 'fork 800, gap .65, wall 65, fork 900, hill 110, spk 90, sky 900, gap .7, up 3, fork 700, down 4, ramp .75, sky 1000, boost, gap .8'],
    ['Fire Escape', 'tall', 'tall 170, hill 130, tall 200, gap .65, up 4, tall 190, drop 150, boost, tower 320, hill 150, wall 80, tall 220, gap .7, tower 340, hill 100'],
    ['Crane Swing', 'swing', 'boost, swing, hill 110, gap .7, swing, wall 70, fork 700, swing, spk 90, hill -90, swing, hill 170, boost, swing, gap .85'],
    // Warehouse: slides, crates and saws
    ['Duck and Go', 'beam', 'beam 120, hill 100, beam 160, gap .6, beam 200, boost, beam 140, wall 60, hill 140 700, beam 260, spk 90, fork 700, beam 220, gap .75, beam 180'],
    ['Saw Floor', 'saw', 'saw, gap .6, saw, beam 160, hill 110, saw, saw, boost, wall 70, saw, fork 800, gap .75, saw, hill -80, saw, ramp .8, saw'],
    ['Wrecking Crew', 'ball', 'ball, hill 120, ball, gap .65, saw, ball, beam 180, boost, ball, tall 200, ball, ball, hill 140, swing, ball'],
    ['Crate Drop', 'crate', 'crate 70, boost, crate 80, gap .65, crate 80, beam 150, crate 90, sky 900, crate 90, saw, crate 100, hill 130, crate 80, gap .8, crate 100'],
    ['Night Shift', 'crate', 'zip 650, crate 90, beam 200, ball, gap .75, tower 330, saw, crate 90, up 4, beam 170, down 4, boost, crate 90, swing, beam 220, saw'],
    // Jungle Ruins: wall jumps and ramps
    ['Temple Wall', 'tower', 'tall 190, tower 320, hill 160 800, tower 340, gap .7, tall 220, spk 90, tower 360, drop 180, boost, tower 320, hill 130, tall 240'],
    ['Springboard', 'ramp', 'ramp .6, boost, ramp .7, hill 120, ramp .8, wall 70, sky 900, ramp .85, saw, ramp .75, hill -90, ramp .9, sky 1000, boost, ramp .95'],
    ['Vine Swing', 'swing', 'swing, swing, hill 100, ball, swing, tall 200, swing, boost, ramp .8, swing, up 3, swing, down 3, swing'],
    ['Stepping Stones', 'stones', 'stones 3, hill 110, stones 4, saw, stones 3, tower 320, stones 4, boost, ramp .75, stones 3, hill -90, stones 5, fork 700, stones 4'],
    ['Idol Escape', 'crate', 'hill 170 800, crate 90, ramp .8, stones 3, ball, tower 350, crate 90, swing, boost, crate 100, sky 900, saw, hill 140, crate 90, gap .9, tall 240'],
    // Night City: boost pads and zip lines
    ['Boost Lane', 'boost', 'boost, gap .7, boost, wall 60, gap .8, boost, spk 100, boost, hill 130, boost, gap .9, fork 900, boost, gap .95, boost, ramp .9, boost, gap .9'],
    ['Wire Work', 'zip', 'zip 600, gap .65, zip 700, wall 70, zip 750, saw, zip 650, beam 170, sky 900, zip 850, tower 330, zip 700, hill 130, zip 800'],
    ['Neon Heights', 'fork', 'sky 1000, zip 700, fork 900, swing, boost, sky 900, ball, fork 800, ramp .85, saw, sky 1100, hill 120, fork 900, boost, gap .9'],
    ['High Wire', 'zip', 'up 4, zip 800, spk 90, zip 700, tall 210, swing, zip 800, up 3, zip 750, crate 90, down 5, zip 850, boost, swing, zip 700'],
    ['Skyline Sprint', 'swing', 'boost, swing, zip 750, hill 160, swing, beam 200, boost, spk 110, ramp .85, tower 340, swing, boost, gap .9, swing, saw, stones 3, swing'],
    // Ice Caves: air jumps and moving ledges
    ['Second Wind', 'orb', 'orb, hill 130, orb, wall 70, orb, orb, saw, orb, hill 170 800, boost, orb, up 3, orb, down 3, orb, fork 700, orb'],
    ['Ice Lifts', 'lift', 'lift, boost, lift, hill 110, lift, lift, ball, lift, drop 150, lift, tall 210, hill -90, lift, swing, lift, lift'],
    ['Glacier Slide', 'hill', 'hill 180 900, gap .8, hill 160 700, beam 220, hill 120, slider, hill -110, hill 200 900, saw, boost, gap .9 70, hill -100, ramp .85, hill 220 1000, orb, hill 140, gap .95'],
    ['Crevasse', 'orb', 'gap .85, orb, stones 3, orb, lift, gap .9 60, swing, orb, drop 170, stones 4, slider, orb, tower 340, orb, hill 150, gap .95'],
    ['Avalanche', 'crate', 'hill 190 800, crate 90, crate 90, hill 140, orb, crate 100, slider, hill 170 700, crate 90, ball, crate 100, boost, orb, stones 3, hill 120, crate 100, saw'],
    // Factory: everything
    ['Assembly Line', 'saw', 'saw, lift, beam 200, slider, saw, boost, saw, crate 90, slider, sky 900, beam 220, saw, lift, orb, saw, zip 750, saw'],
    ['The Press', 'crate', 'crate 90, beam 160, crate 100, tower 330, crate 100, ball, crate 100, saw, crate 90, tall 220, crate 100, beam 220, boost, crate 110, swing, crate 100'],
    ['Scrapyard', 'stones', 'stones 4, ramp .85, ball, tall 240, stones 3, zip 750, wall 100, gap .9 60, beam 230, stones 4, orb, ramp .9, saw, swing, stones 5, hill 160, boost'],
    ['Overtime', 'boost', 'boost, gap .9, slider, boost, saw, zip 850, crate 100, boost, ramp .9, tower 360, beam 240, boost, orb, sky 1100, ball, boost, swing, lift, gap .95'],
    ['Meltdown', 'ball', 'ball, beam 220, tower 370, gap .95, orb, zip 850, crate 110, saw, stones 4, slider, ramp .9, ball, swing, wall 100, lift, boost, ball, hill 180, spk 120, swing, crate 100, tower 340, saw, ball']
  ];

  const TR = {};
  function gen(n) {
    n = clamp(n | 0 || 1, 1, COUNT);
    if (TR[n]) return TR[n];
    const def = TRACKS[n - 1], th = ((n - 1) / PACK) | 0;
    const E = [], cps = [[170, 600]], fbs = [], marks = [], boxes = [];
    let x = 0, y = 600, lastCp = 0, lastBox = 0, idx = 0;
    const sol = (a, b, w, h) => { E.push({ t: 0, x: a, y: b, w: w, h: h || 900 }); };
    let floor = null; // level ground stays one piece, so no seams show
    const run = (len) => { if (floor && floor.y === y && Math.abs(floor.x + floor.w - x) < 0.5) floor.w += len; else { sol(x, y, len); floor = E[E.length - 1]; } x += len; };
    const add = (o) => E.push(o);
    x = -500; run(1200);
    def[2].split(', ').forEach((piece) => {
      const a = piece.split(' '), k = a[0], p = +a[1] || 0, v = vT(x, n), lead = 130 + v * 0.22;
      idx++;
      if (x - lastCp > 2600) { run(120); cps.push([x - 40, y]); run(150); lastCp = x; }
      if (x - lastBox > 2000) { run(60); boxes.push(E.length); add({ t: 15, x: x, y: y - 34 }); run(90); lastBox = x; }
      const m = { k: k, x: x };
      switch (k) {
        case 'flat': run(p); break;
        case 'gap': { run(lead); const dy = clamp(y + (+a[2] || 0), 400, 760) - y, gm = 0.82 * v * airT(dy); m.x = x; x += gm * p; y += dy; run(260); break; }
        case 'spk': run(lead); m.x = x; add({ t: 1, x: x, y: y - 18, w: p, h: 18 }); run(p); run(200); break;
        case 'wall': run(lead); m.x = x; run(44); sol(x - 44, y - p, 44, p); run(200); break;
        case 'tall': case 'tower': run(lead); m.x = x; run(70); sol(x - 70, y - p, 70, p); run(330); break;
        case 'beam': run(lead); m.x = x; add({ t: 2, x: x, y: y - 200, w: p, h: 174 }); run(p); run(200); break;
        case 'ramp': run(lead); m.x = x; add({ t: 4, x: x, y: y, w: 100 }); run(100); x += Math.max(80, 0.85 * v * (2 * RAMPV / G) * p - 100); run(320); break;
        case 'boost': run(80); m.x = x; add({ t: 5, x: x, y: y, w: 130 }); run(380); break;
        case 'lift': case 'slider': {
          run(lead); const hz = k === 'slider', g1 = 0.3 * v * airT(0) + 20; m.x = x;
          add({ t: 3, x: x + g1, y: y, w: 180, h: 18, a: hz ? 45 : 0, b: hz ? 0 : 55, c: 2.4 + hash(n * 31 + idx), e: hash(n + idx * 7) });
          x += 2 * g1 + 180; run(250); break;
        }
        case 'zip': { run(lead); m.x = x; add({ t: 6, x: x - 30, y: y - 140, a: x + p + 10, b: y - 78 }); x += p - 30; run(420); break; }
        case 'swing': { run(lead); m.x = x; add({ t: 11, x: x + 250, y: y - 275 }); x += 560; run(420); break; }
        case 'crate': {
          run(lead); const trig = x + 40, xb = trig + 1.25 * v; m.x = x;
          fbs.push(E.length); add({ t: 7, x: xb, y: y, w: 64, h: p, a: trig });
          run(xb - x + 64); run(240); break;
        }
        case 'saw': run(lead); m.x = x; add({ t: 9, x: x + 40, y: y - 52, b: 30, r: 20, c: 1.5 + hash(n * 13 + idx) * 0.6, e: hash(n * 5 + idx * 3) }); run(80); run(220); break;
        case 'ball': run(lead); m.x = x; add({ t: 10, x: x + 160, y: y - 282, l: 230, a: 0.75, r: 24, c: 2.1 + hash(n * 17 + idx) * 0.5, e: hash(n * 3 + idx * 11) }); run(320); run(200); break;
        case 'fork': { // top road: boost pads. Bottom road: mud and spikes.
          run(lead); m.x = x; add({ t: 12, x: x + 30, y: y - 108, w: p }); add({ t: 5, x: x + 130, y: y - 108, w: 130 }); add({ t: 5, x: x + p - 220, y: y - 108, w: 130 });
          add({ t: 13, x: x + 130, y: y, w: p - 230 }); add({ t: 1, x: x + p * 0.55, y: y - 18, w: 56, h: 18 }); run(p + 30); run(300); break;
        }
        case 'sky': { // a ramp throws you to the high road; miss it and take the slow floor
          run(lead); m.x = x; add({ t: 4, x: x, y: y, w: 100 }); add({ t: 12, x: x + 260, y: y - 175, w: p - 260 }); add({ t: 5, x: x + 420, y: y - 175, w: 130 }); add({ t: 5, x: x + p - 200, y: y - 175, w: 130 });
          add({ t: 13, x: x + 330, y: y, w: p - 480 }); add({ t: 9, x: x + p * 0.62, y: y - 52, b: 30, r: 20, c: 1.7, e: hash(n + idx) }); run(p); run(320); break;
        }
        case 'hill': {
          const y2 = clamp(y + p, 400, 760); if (Math.abs(y2 - y) < 20) { run(300); break; }
          run(120); m.x = x; const w = Math.max(+a[2] || 460, Math.abs(y2 - y) * 2.2);
          add({ t: 14, x: x, y: y, w: w, y2: y2 }); x += w; y = y2; floor = null; run(200); break;
        }
        case 'up': case 'down': for (let i = 0; i < p; i++) { run(150); y = clamp(y + (k === 'up' ? -52 : 52), 400, 760); } run(170); break;
        case 'drop': run(160); y = Math.min(760, y + p); run(260); break;
        case 'stones': { run(lead); m.x = x; for (let i = 0; i < p; i++) { const dy = clamp(y + (i % 2 ? 36 : -36), 398, 762) - y; x += 0.34 * v * airT(dy); y += dy; run(i === p - 1 ? 300 : 210); } break; }
        case 'orb': { run(lead); m.x = x; add({ t: 8, x: x + v * 0.36, y: y - 130, r: 62 }); x += 0.9 * v; run(300); break; }
        default: throw new Error('unknown piece ' + k);
      }
      m.y = y; marks.push(m);
    });
    run(300);
    const fy = y, fx = x + 120; run(1200);
    const cells = []; // spatial grid: each element sits in every cell it can reach
    E.forEach((e, i) => {
      let x0 = e.x, x1 = e.x + (e.w || 0);
      if (e.t === 3) { x0 -= e.a; x1 += e.a; } else if (e.t === 6) x1 = e.a; else if (e.t === 8 || e.t === 9 || e.t === 15) { x0 -= e.r || 24; x1 += e.r || 24; } else if (e.t === 10) { x0 -= e.l; x1 += e.l; } else if (e.t === 11) { x0 -= REACH; x1 += REACH; }
      x0 -= 20; x1 += 20;
      for (let c = Math.max(0, Math.floor(x0 / CELL)); c <= Math.floor(x1 / CELL); c++) (cells[c] || (cells[c] = [])).push(i);
    });
    let par = 0; for (let px = 0; px < fx; px += 100) par += 100 / (vT(px, n) + 90);
    return (TR[n] = { n: n, name: def[0], key: def[1], marks: marks, E: E, cps: cps, fbs: fbs, boxes: boxes, fx: fx, fy: fy, cells: cells, th: th, len: fx, par: par + 1.5 });
  }
  const NONE = [];
  const cellAt = (T, x) => T.cells[Math.max(0, (x / CELL) | 0)] || NONE;

  // square SVG: three consecutive stretches of the real track, starting where this level's idea shows up
  function preview(n) {
    const T = gen(n), th = TH[T.th], W = 600, H = 200, f = (v) => Math.round(v);
    const first = T.marks.find((m) => m.k === T.key) || T.marks[0], start = Math.min(first.x, T.fx - W * 3);
    const rect = (x, y, w, h, c) => '<rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(w) + '" height="' + f(h) + '" fill="' + c + '"/>';
    const path = (d, fill, stroke, sw) => '<path d="' + d + '" fill="' + fill + '"' + (stroke ? ' stroke="' + stroke + '" stroke-width="' + sw + '"' : '') + '/>';
    const dot = (x, y, r, c) => '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + r + '" fill="' + c + '" stroke="#fff" stroke-width="8"/>';
    let out = '<svg viewBox="0 0 ' + W + ' ' + H * 3 + '" xmlns="http://www.w3.org/2000/svg">';
    for (let row = 0; row < 3; row++) {
      const x0 = start - 140 + row * W, here = T.E.filter((e) => e.t === 0 && e.h === 900 && e.x < x0 + W && e.x + e.w > x0).map((e) => e.y);
      const y0 = (here.length ? Math.max(...here) : 600) - H + 40;
      let s = rect(x0, y0, W, H, th.sky[0]) + rect(x0, y0 + H * 0.55, W, H * 0.45, th.sky[1]);
      for (const e of T.E) {
        const right = e.t === 6 ? e.a : e.x + (e.w || e.l || 40) + 60; if (right < x0 || e.x - (e.l || 60) > x0 + W) continue;
        if (e.t === 0) s += rect(e.x, e.y, e.w + 1, Math.max(1, Math.min(e.h, y0 + H - e.y)), th.face) + rect(e.x, e.y, e.w + 1, 16, th.top);
        else if (e.t === 14) s += path('M' + f(e.x) + ' ' + f(e.y) + 'L' + f(e.x + e.w) + ' ' + f(e.y2) + 'V' + f(y0 + H) + 'H' + f(e.x) + 'z', th.face) + path('M' + f(e.x) + ' ' + f(e.y + 6) + 'L' + f(e.x + e.w) + ' ' + f(e.y2 + 6), 'none', th.top, 15);
        else if (e.t === 1) { let d = ''; for (let q = e.x; q < e.x + e.w - 10; q += 28) d += 'M' + f(q) + ' ' + f(e.y + 18) + 'l14 -46l14 46z'; s += path(d, '#e5231b', '#fff', 4); }
        else if (e.t === 2) s += rect(e.x, e.y, e.w, e.h, '#2b3350') + rect(e.x, e.y + e.h - 40, e.w, 40, '#ffd23f') + rect(e.x, e.y + e.h - 14, e.w, 14, '#1a1a22');
        else if (e.t === 3) s += rect(e.x, e.y, e.w, 30, '#fff');
        else if (e.t === 4) s += path('M' + f(e.x) + ' ' + f(e.y) + 'l' + e.w + ' -70v70z', '#ff8a1f');
        else if (e.t === 5) s += rect(e.x, e.y - 22, e.w, 24, '#34d47a');
        else if (e.t === 6) s += path('M' + f(e.x) + ' ' + f(e.y) + 'L' + f(e.a) + ' ' + f(e.b), 'none', '#fff', 14);
        else if (e.t === 7) s += rect(e.x - 8, e.y - 200, e.w + 16, e.h, '#4b546e') + path('M' + f(e.x + e.w / 2) + ' ' + f(e.y - 200 + e.h) + 'v50m-24 -26l24 26l24 -26', 'none', '#fff', 12);
        else if (e.t === 8) s += dot(e.x, e.y, 30, '#f2a81d');
        else if (e.t === 9) s += dot(e.x, e.y, 34, '#e5231b');
        else if (e.t === 10) s += path('M' + f(e.x) + ' ' + f(y0) + 'L' + f(e.x - 90) + ' ' + f(e.y + 200), 'none', '#fff', 9) + dot(e.x - 90, e.y + 200, 40, '#1a1a22');
        else if (e.t === 11) s += dot(e.x, Math.max(y0 + 30, e.y), 24, '#22d3ee') + path('M' + f(e.x) + ' ' + f(Math.max(y0 + 30, e.y)) + 'l-130 150', 'none', '#fff', 10);
        else if (e.t === 12) s += rect(e.x, e.y, e.w, 24, th.top);
        else if (e.t === 13) s += rect(e.x, e.y, e.w, 18, '#5a3d1e');
      }
      out += '<svg x="0" y="' + row * H + '" width="' + W + '" height="' + H + '" viewBox="' + f(x0) + ' ' + f(y0) + ' ' + W + ' ' + H + '">' + s + '</svg>' + (row ? rect(0, row * H - 3, W, 6, '#0b1020') : '');
    }
    return out + '</svg>';
  }

  // ---------- physics ----------
  const mvPos = (e, t) => { const s = Math.sin(6.2832 * (t / e.c + e.e)); return [e.x + e.a * s, e.y + e.b * s]; };
  function hazPos(e, t) { // saw (9) bobs up and down, wrecking ball (10) swings
    const s = Math.sin(6.2832 * (t / e.c + e.e));
    if (e.t === 9) return [e.x, e.y + e.b * s];
    const th = e.a * s; return [e.x + e.l * Math.sin(th), e.y + e.l * Math.cos(th)];
  }
  function fbTop(e, t0, t) { // falling block top y; null if not triggered
    if (t0 == null) return null;
    const k = (t - t0 - 0.1) / 0.35;
    return e.y - e.h - (k >= 1 ? 0 : 520 - (k <= 0 ? 0 : 520 * k * k));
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
    P.x = c[0]; P.y = c[1]; P.u = P.v = P.m = P.sl = P.wl = P.ws = P.wu = P.zp = P.gp = P.st = P.bo = P.jb = P.jp = P.aj = P.mv = P.de = P.rb = P.rl = P.fl = P.kc = 0; P.g = 1; P.iv = 0.8;
    if (P.fails > 2) P.sh = 4; // stuck on one spot: lend a shield
  }
  const kill = (P, em) => { P.fails = P.fc === P.cp ? P.fails + 1 : 1; P.fc = P.cp; P.de = 0.55; P.u = P.m = P.sl = P.wl = P.zp = P.gp = P.rl = P.fl = 0; if (em) em(3); };
  const gain = (P, v) => { P.m = clamp(P.m + v, 0, MMAX); };
  function hurt(P, em) { // spikes, saws, balls, beams and falling crates; a shield takes one hit
    if (P.iv > 0) return false;
    if (P.sh > 0) { P.sh = 0; P.iv = 1; if (em) em(19); return false; }
    kill(P, em); return true;
  }
  const jumpOff = (P, v) => { P.v = v; P.g = 0; P.co = 0; P.jb = 0; P.sl = 0; P.mv = 0; P.jp = 1; };

  function step(T, t, P, fb, h, em) {
    if (P.de > 0) { P.de -= h; if (P.de <= 0) respawn(T, P); return; }
    const E = T.E;
    for (let i = 0; i < T.fbs.length; i++) { const e = E[T.fbs[i]]; if (fb[T.fbs[i]] == null && P.x >= e.a) fb[T.fbs[i]] = t; }
    const jh = P.fin ? 0 : P.j, dh = P.fin ? 0 : P.d, pressD = dh && !P.dp; P.dp = dh;
    P.co = P.g ? COY : Math.max(0, P.co - h);
    for (const k of ['jb', 'bo', 'st', 'zc', 'rb', 'rl', 'fl', 'iv', 'sh', 'scd']) if (P[k] > 0) P[k] = Math.max(0, P[k] - h);
    if (P.fin) P.jb = 0;
    gain(P, -22 * h);
    if (pressD && !P.g) P.rb = 0.2; // slide pressed just before touchdown: perfect landing
    if (P.mv) { const e = E[P.mv - 1], a = mvPos(e, t), b = mvPos(e, t + h); P.x += b[0] - a[0]; P.y += b[1] - a[1]; }
    if (P.zp) { // zip line
      const z = E[P.zp - 1], dx = z.a - z.x, dy = z.b - z.y, len = Math.hypot(dx, dy);
      P.x += ZIPV * dx / len * h; const s = (P.x - z.x) / dx; P.y = z.y + s * dy + PH; P.g = 0; P.mv = 0; P.u = ZIPV * dx / len; gain(P, 60 * h);
      if (P.jb > 0) { P.zp = 0; P.zc = 0.35; jumpOff(P, -JV * 0.75); if (em) em(1); }
      else if (s >= 1) { P.zp = 0; P.zc = 0.35; P.v = ZIPV * dy / len; }
      return;
    }
    if (P.gp) { // grapple swing: hold through the bottom, launch at the end
      const e = E[P.gp - 1]; P.ga += P.gw / P.gr * h * (1 + 0.25 * Math.cos(P.ga));
      P.x = e.x + P.gr * Math.sin(P.ga); P.y = e.y + P.gr * Math.cos(P.ga) + 40; P.u = P.gw * Math.cos(P.ga); P.v = -P.gw * Math.sin(P.ga);
      if (P.ga >= 0.85 || (!jh && P.ga > 0.2)) { P.gp = 0; P.zc = 0.4; P.u = P.gw * 1.1; P.v = -660; P.jp = 0; P.fl = 0.45; P.jb = 0; gain(P, P.ga >= 0.8 ? 80 : 30); if (em) em(6); }
      return;
    }
    if (dh && P.g) {
      if (!P.sl) { P.sl = 1; if (P.scd <= 0 && P.rl <= 0 && P.st <= 0) { gain(P, 55); P.scd = 1.5; if (em) em(17); } }
    } else P.sl = 0;
    const ph = P.sl || P.rl > 0 ? SH : PH;
    // horizontal speed: base pace plus whatever momentum has been earned
    let tv = (vT(P.x, T.n) + P.m * 0.9) * P.sk * P.cu * (P.bo > 0 ? 1.18 : 1) * (P.st > 0 ? 0.5 : 1) * (P.fin ? 0.3 : 1);
    if (P.mud) tv *= 0.66;
    P.u += clamp(tv - P.u, -1700 * h, 1500 * h);
    if (P.jb > 0) {
      if (P.g || P.co > 0) { jumpOff(P, -JV); P.rl = 0; if (em) em(1); }
      else if (P.ws && P.kc < 3) { jumpOff(P, -790); P.jp = 0; P.u = -170; P.ws = 0; P.wl = 0; P.wu = 0; P.kc++; P.fl = 0.4; gain(P, 35); if (em) em(12); }
      else if (P.aj > 0) { jumpOff(P, -JV * 0.86); P.aj = 0; P.fl = 0.45; if (em) em(10); }
    }
    if (!jh && P.jp && P.v < -CUT) P.v = -CUT;
    if (P.v >= 0) P.jp = 0;
    if (P.wl > 0) { P.v = -WALLV; P.wl -= h; if (!jh) P.wl = 0; }
    else { P.v += G * h; if (dh && !P.g) P.v += 3600 * h; if (P.ws && P.v > 150) P.v = 150; if (P.v > 1300) P.v = 1300; }
    const wasWall = P.wl > 0, wasG = P.g, before = P.u; let hit = 0, dx = P.u * h;
    while (Math.abs(dx) > 1e-6) {
      const c = clamp(dx, -8, 8); dx -= c; P.x += c;
      const w = solidHit(T, fb, t, P, ph);
      if (w) {
        if (P.y - w.y <= 14 && P.y - w.y > 0) { P.y = w.y; if (solidHit(T, fb, t, P, ph)) { P.x -= c; hit = 1; break; } continue; }
        P.x = c > 0 ? w.x - HW - 0.01 : w.x + w.w + HW + 0.01; hit = 1; break;
      }
    }
    if (hit) {
      P.u = 0;
      if (jh || P.jb > 0) { if (!P.wu && P.wl <= 0) { P.wl = WALLT; P.wu = 1; if (em) em(9); } }
      else if (wasG && before > 200) { P.st = 0.5; P.m = 0; if (em) em(18); }
      P.ws = 1;
    } else {
      if (wasWall && P.wl > 0) { P.wl = 0; P.v = -300; P.u = Math.max(P.u, tv * 0.9); P.fl = 0.35; gain(P, 30); }
      if (P.ws && P.u > 0) P.ws = 0;
    }
    // vertical move
    const prevFeet = P.y, fall = P.v; let dy = P.v * h, landed = 0; P.mv = 0;
    while (Math.abs(dy) > 1e-6) {
      const c = clamp(dy, -8, 8); dy -= c; P.y += c;
      const w = solidHit(T, fb, t, P, ph);
      if (w) { if (c > 0) { P.y = w.y; landed = 1; } else { P.y = w.y + w.h + ph; P.wl = 0; } P.v = 0; break; }
    }
    let cl = cellAt(T, P.x);
    if (P.v >= 0 || landed) for (let i = 0; i < cl.length; i++) {
      const e = E[cl[i]];
      if (e.t === 3) {
        const m = mvPos(e, t + h);
        if (!landed && P.x + HW > m[0] && P.x - HW < m[0] + e.w && prevFeet <= m[1] + 4 && P.y >= m[1]) { P.y = m[1]; P.v = 0; landed = 1; P.mv = cl[i] + 1; }
      } else if (e.t === 12) {
        if (!landed && P.x + HW > e.x && P.x - HW < e.x + e.w && prevFeet <= e.y + 1 && P.y >= e.y) { P.y = e.y; P.v = 0; landed = 1; }
      } else if (e.t === 14 && P.x >= e.x && P.x <= e.x + e.w) {
        const sy = e.y + (e.y2 - e.y) * (P.x - e.x) / e.w;
        if (P.y >= sy - (wasG ? 18 : 0) && P.y - sy < 46) {
          P.y = sy; P.v = 0; landed = 1;
          const k = (e.y2 - e.y) / e.w; gain(P, k > 0 ? (P.sl ? 300 : 90) * h * k * 2.4 : 60 * h * k);
        }
      }
    }
    if (landed) {
      if (!wasG) {
        if (P.rb > 0 && fall > 260) { gain(P, 85); P.rl = 0.34; P.rb = 0; if (em) em(11); }
        else if (fall > 1000) { P.m *= 0.4; if (em) em(2); }
        else if (fall > 200 && em) em(2);
        P.fl = 0;
      }
      P.g = 1; P.jp = 0; P.aj = 0; P.ws = 0; P.wu = 0; P.kc = 0; P.wl = 0;
    } else P.g = 0;
    // objects
    cl = cellAt(T, P.x);
    const bx0 = P.x - HW + 3, bx1 = P.x + HW - 3, by0 = P.y - (P.sl || P.rl > 0 ? SH : PH) + 3, by1 = P.y - 2;
    P.mud = 0;
    for (let i = 0; i < cl.length; i++) {
      const j = cl[i], e = E[j];
      switch (e.t) {
        case 1: case 2: if (bx1 > e.x && bx0 < e.x + e.w && by1 > e.y + 2 && by0 < e.y + e.h && hurt(P, em)) return; break;
        case 7: { const tp = fbTop(e, fb[j], t); if (tp != null && t - fb[j] - 0.45 < 0 && bx1 > e.x && bx0 < e.x + e.w && by1 > tp && by0 < tp + e.h && hurt(P, em)) return; break; }
        case 9: case 10: { const q = hazPos(e, t); if (Math.hypot(q[0] - clamp(q[0], bx0, bx1), q[1] - clamp(q[1], by0, by1)) < e.r - 3 && hurt(P, em)) return; break; }
        case 5: if (P.g && P.x > e.x && P.x < e.x + e.w && Math.abs(P.y - e.y) < 3) { if (P.bo <= 0 && em) em(5); P.bo = 0.8; P.m = Math.max(P.m, 190); } break;
        case 4: if (P.g && P.x > e.x && P.x < e.x + e.w && Math.abs(P.y - e.y) < 3) { P.v = -RAMPV; P.g = 0; P.jp = 0; P.sl = 0; P.fl = 0.6; gain(P, 40); if (em) em(6); } break;
        case 8: if (!P.g && Math.hypot(e.x - P.x, e.y - (P.y - 22)) < e.r + 14 && P.ob !== j) { P.aj = 1; P.ob = j; } break;
        case 13: if (P.g && P.x > e.x && P.x < e.x + e.w && Math.abs(P.y - e.y) < 3) { P.mud = 1; gain(P, -250 * h); } break;
        case 6: if (!P.g && P.zc <= 0) {
          const s = (P.x - e.x) / (e.a - e.x); if (s >= 0 && s <= 1 && Math.abs(P.y - PH - (e.y + s * (e.b - e.y))) < 30) { P.zp = j + 1; P.sl = P.wl = P.aj = P.fl = 0; if (em) em(7); }
        } break;
        case 11: if (!P.g && jh && P.zc <= 0 && P.x < e.x - 20) {
          const hx = P.x - e.x, hy = P.y - 40 - e.y, r = Math.hypot(hx, hy);
          if (hy > 40 && r < REACH) { P.gp = j + 1; P.gr = clamp(r, 150, 300); P.ga = Math.atan2(hx, hy); P.gw = Math.max(P.u, vT(P.x, T.n)); P.sl = P.wl = P.aj = P.fl = 0; if (em) em(13); }
        } break;
        case 15: if (P.items && !P.it && P.box < e.x && Math.abs(P.x - e.x) < 34 && Math.abs(P.y - 24 - e.y) < 60) { P.box = e.x; P.it = -1; if (em) em(14); } break;
      }
    }
    if (P.y > DEATHY) { kill(P, em); return; }
    for (let i = P.cp + 1; i < T.cps.length; i++) if (P.x >= T.cps[i][0]) { P.cp = i; if (em) em(4); } else break;
    if (!P.fin && P.x >= T.fx) { P.fin = t + h; P.it = 0; if (em) em(8); }
  }

  // ---------- race items ----------
  function useItem(S, i, em) {
    const P = S.P[i], it = P.it; if (!it || P.fin || P.de > 0) return;
    P.it = 0; em(16, i);
    if (it === 1) { P.bo = 1.5; P.m = MMAX; }
    else if (it === 4) P.sh = 7;
    else if (it === 3) { S.mn.push([Math.round(P.x - 30), Math.round(P.y), i]); if (S.mn.length > 4) S.mn.shift(); }
    else { // zap the closest rival ahead (or the closest at all if you lead)
      let best = -1, bd = 1e9;
      S.P.forEach((Q, j) => { if (j === i || Q.fin || Q.de > 0) return; const d = Q.x > P.x ? Q.x - P.x : 1e5 + P.x - Q.x; if (d < bd) { bd = d; best = j; } });
      if (best >= 0) { const Q = S.P[best]; S.zl = [i, best, Math.round(S.t * 100) / 100]; if (Q.sh > 0) { Q.sh = 0; em(19, best); } else { Q.st = 0.9; Q.m = 0; Q.u *= 0.4; Q.bo = 0; Q.gp = Q.zp = Q.wl = 0; em(15, best); } }
    }
  }
  function rollItem(S, i) { // trailing runners get stronger items
    const P = S.P[i], ahead = S.P.filter((Q) => Q !== P && Q.x > P.x).length, r = hash(S.k * 3.7 + i * 11 + P.x * 0.01);
    if (S.P.length < 2) return r < 0.6 ? 1 : 4;
    if (!ahead) return r < 0.45 ? 3 : r < 0.75 ? 4 : 1;
    return r < 0.42 ? 1 : r < 0.8 ? 2 : r < 0.9 ? 3 : 4;
  }

  // ---------- bots ----------
  // n: think every n ticks, hz: lookahead, m: miss chance, sk: top pace, pl: perfect landings, sb: slide boosts, top: takes high roads, use: item delay
  const BOT = {
    1: { n: 5, hz: 0.55, m: 0.2, sk: 0.86, pl: 0, sb: 0, top: 0, use: 4 }, 2: { n: 3, hz: 0.7, m: 0.1, sk: 0.91, pl: 0.1, sb: 0.1, top: 0.15, use: 2.8 },
    3: { n: 2, hz: 0.85, m: 0.04, sk: 0.95, pl: 0.35, sb: 0.35, top: 0.45, use: 1.8 }, 4: { n: 2, hz: 1, m: 0.012, sk: 0.98, pl: 0.65, sb: 0.7, top: 0.8, use: 1.1 },
    5: { n: 1, hz: 1.1, m: 0.003, sk: 1, pl: 0.9, sb: 0.95, top: 1, use: 0.6 }, 9: { n: 1, hz: 1.2, m: 0, sk: 1, pl: 1, sb: 1, top: 1, use: 0.4 }
  };
  const SEQ = [[[], []], [[], [[0, 0.45]]], [[], [[0, 0.9]]], [[[0, 0.12]], []], [[[0, 0.25]], []], [[[0, 0.9]], []], [[[0, 1.6]], []],
    [[[0, 0.18], [0.34, 0.9]], []], [[[0, 0.18], [0.5, 1.2]], []], [[[0, 0.3], [0.36, 1.4]], []], [[[0, 0.55], [0.6, 1.6]], []], [[[0, 0.6], [0.7, 1.6]], []], [[[0, 0.4], [0.46, 0.9], [0.96, 1.6]], []], [[[0.03, 1.6]], []], [[[0, 0.05]], []]];
  [0.05, 0.1, 0.16, 0.24, 0.34, 0.45].forEach((t) => { SEQ.push([[[t, t + 0.14]], []]); SEQ.push([[[t, t + 0.9]], []]); SEQ.push([[], [[t, t + 0.4]]]); });
  const inIv = (iv, t) => { for (let i = 0; i < iv.length; i++) if (t >= iv[i][0] && t < iv[i][1]) return 1; return 0; };

  // play a button plan forward on a copy: -1 dies, -2 crashes into something, else distance covered
  function simulate(T, S, P, seq, H) {
    const Q = Object.assign({}, P), fb = Object.assign({}, S.fb), n = Math.round(H / FS); let t = S.t, bad = 0;
    Q.iv = 0; Q.sh = 0; Q.items = 0;
    const em = (ty) => { if (ty === 18) bad = 1; };
    for (let i = 0; i < n; i++) {
      const tt = i * FS, nj = inIv(seq[0], tt), nd = inIv(seq[1], tt);
      if (nj && !Q.j) Q.jb = JBUF; Q.j = nj; Q.d = nd;
      step(T, t, Q, fb, FS, em); t += FS;
      if (Q.de > 0) return -1;
      if (Q.fin) return 1e6;
    }
    const far = Q.x - P.x > 0.4 * vT(P.x, T.n) * H, climbing = Q.y < P.y - 90 || Q.wl > 0 || Q.gp || Q.zp;
    return bad || !(far || climbing) ? -2 : Math.max(1, Q.x - P.x);
  }

  function think(S, p, df) {
    const P = S.P[p], B = BOT[df], T = gen(S.tr), r = hash(S.k * 31 + p * 7), HZ = (q) => B.hz * (q[0].length > 1 || (q[0][0] && q[0][0][1] > 1) ? 1.55 : 1.05);
    const out = (j, d) => (j === P.j && d === P.d ? null : { k: 'in', p: p, j: j, d: d, u: 0 });
    const ok = (seq, h) => simulate(T, S, P, seq, h || HZ(seq)) > 0;
    const hold = [P.j ? [[0, 1.6]] : [], P.d ? [[0, 0.5]] : []];
    if (!P.g) {
      if (P.gp) return out(1, 0);
      // perfect landing: tap slide when the ground is almost here
      if (P.v > 240 && !P.d && !P.ws && hash(Math.round(P.x / 300) + p * 17) < B.pl) {
        const Q = Object.assign({}, P), fb = Object.assign({}, S.fb); let near = false; Q.j = P.j; Q.d = 0; Q.items = 0;
        for (let i = 0; i < 8 && !near; i++) { step(T, S.t + i * FS, Q, fb, FS, null); near = !!Q.g && Q.de <= 0; }
        if (near && ok([P.j ? [[0, 0.3]] : [], [[0, 0.2]]], 0.7)) return out(P.j, 1);
      }
      if (P.j && !P.ws && r >= B.m && ok(hold)) return null;
      if (P.d && ok(hold)) return null;
    }
    if (P.j && P.g && P.wl <= 0) return out(0, P.d);
    let pick = SEQ[0];
    if (!ok(SEQ[0])) {
      let found = false;
      for (let i = 1; i < SEQ.length; i++) if (ok(SEQ[i])) { pick = SEQ[i]; found = true; break; }
      if (!found) for (let i = 1; i < SEQ.length; i++) if (ok(SEQ[i], 0.45)) { pick = SEQ[i]; found = true; break; }
      if (!found) pick = P.g || P.ws ? SEQ[5] : SEQ[6];
      if (r < B.m && hash(Math.round(P.x / 260) * 3 + p) < 0.5) pick = SEQ[0];
    } else if (P.g) {
      const c = cellAt(T, P.x + 150);
      const road = c.some((i) => { const e = T.E[i]; return e.t === 12 && e.y < P.y - 60 && e.y > P.y - 130 && e.x - P.x < 150 && e.x - P.x > -150; });
      if (road && hash(S.tr * 7 + Math.round(P.x / 900) + p) < B.top && ok(SEQ[5], 1)) pick = SEQ[5];
      else if (P.scd <= 0 && hash(Math.round(P.x / 350) * 5 + p) < B.sb && ok(SEQ[1], 0.9)) pick = SEQ[1];
    }
    let j = inIv(pick[0], 0); const d = inIv(pick[1], 0);
    if (j && P.j && !P.g && (P.ws || P.aj)) j = 0; // let go so the next press kicks off the wall
    return out(j, d);
  }

  const COVER = `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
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

  // ---------- game ----------
  const fmt = (t) => { t = Math.max(0, t); const m = Math.floor(t / 60); return m + ':' + (t - m * 60 < 10 ? '0' : '') + (t - m * 60).toFixed(1); };
  const runner = (n, i, sk, race) => ({ x: gen(n).cps[0][0] - i * 14, y: 600, u: 0, v: 0, m: 0, g: 1, co: COY, jb: 0, j: 0, d: 0, dp: 0, sl: 0, wl: 0, ws: 0, wu: 0, kc: 0, aj: 0, ob: -1, zp: 0, zc: 0, gp: 0, ga: 0, gr: 0, gw: 0, bo: 0, st: 0, de: 0, cp: 0, fin: 0, jp: 0, mv: 0, mud: 0, rb: 0, rl: 0, fl: 0, iv: 0, sh: 0, scd: 0, it: 0, itT: 0, use: 0, uh: 0, box: 0, items: race, sk: sk, cu: 1, fails: 0, fc: -1 });
  const game = {
    id: 'parkour-rush',
    title: 'Parkour Rush',
    tagline: 'Race flat out. Chain moves. Win.',
    how: 'Your runner never stops. Tap or hold to jump, slide under things, and tap slide just before landing for a burst of speed. Hold jump to run up walls (tap again to wall jump) and to swing from hooks. In a race, grab boxes and use them on your rivals.',
    colors: ['#14b8a6', '#0b1d3a'],
    cat: 'arcade',
    kind: 'realtime',
    players: { min: 1, max: 4 },
    modes: ['ai', 'local', 'party'],
    options: [
      { id: 'track', label: 'Track', hint: 'Track number, 1 to 30. Later tracks are harder.', type: 'number', min: 1, max: 30, default: 1 },
      { id: 'race', label: 'Mode', hint: 'Time trial: no items, you against the ghosts', type: 'select', choices: [{ v: 'race', label: 'Race' }, { v: 'trial', label: 'Time trial' }], default: 'race' }
    ],

    cover() {
      return COVER;
    },

    init(players, opts) {
      opts = opts || {};
      const n = clamp(Math.round(+opts.track) || 1, 1, COUNT), race = opts.race === 'trial' ? 0 : 1;
      const sk = players.map((pl) => (pl && pl.bot ? (BOT[pl.diff] || BOT[3]).sk : 1));
      return { tr: n, race: race, cd: 3.2, hold: 0, t: 0, k: 0, ov: 0, en: 0, ev: [], fb: {}, mn: [], zl: null, acc: 0, sk: sk, P: players.map((pl, i) => runner(n, i, sk[i], race)) };
    },

    action(S, p, a) {
      if (!a) return null;
      // before the start, the host (player 0) can pause the countdown and choose the track
      if (a.k === 'hold' || a.k === 'tr') {
        if (p > 0 || S.t > 0 || S.ov) return null;
        if (a.k === 'hold') S.hold = a.v ? 1 : 0;
        else { const n = Math.round(+a.n); if (!(n >= 1 && n <= COUNT)) return null; S.tr = n; S.hold = 0; S.cd = 3.2; S.fb = {}; S.P = S.P.map((q, i) => runner(n, i, S.sk[i], S.race)); }
        return S;
      }
      if (a.k !== 'in') return null;
      const i = (a.p >= 0 && a.p < S.P.length && a.p === (a.p | 0)) ? a.p : p, P = S.P[i];
      if (!P) return null;
      const j = a.j ? 1 : 0, d = a.d ? 1 : 0, u = a.u ? 1 : 0;
      if (j && !P.j && S.cd <= 0) P.jb = JBUF;
      if (u && !P.uh && S.cd <= 0) P.use = 1;
      P.j = j; P.d = d; P.uh = u;
      return S;
    },

    tick(S, dt) {
      if (S.ov || S.hold) return;
      dt = clamp(dt, 0, 0.1); S.k++; S.acc += dt;
      const T = gen(S.tr);
      const em = (ty, i) => { const P = S.P[i]; S.en++; S.ev.push([S.en, ty, Math.round(P.x), Math.round(P.y), i]); if (S.ev.length > 10) S.ev.shift(); };
      while (S.acc >= FS - 1e-9) {
        S.acc -= FS;
        if (S.cd > 0) { S.cd = Math.max(0, S.cd - FS); continue; }
        S.t += FS;
        let lead = 0; for (const P of S.P) lead = Math.max(lead, P.x);
        S.P.forEach((P, i) => {
          // keep races close: a small catch-up for whoever trails, and slipstream behind a rival
          P.cu = S.race ? 1 + clamp((lead - P.x - 150) / 5000, 0, 0.08) : 1;
          if (S.race && !P.fin && S.P.some((Q) => Q !== P && Q.x - P.x > 24 && Q.x - P.x < 230 && Math.abs(Q.y - P.y) < 70 && Q.de <= 0)) gain(P, 55 * FS);
          step(T, S.t, P, S.fb, FS, (ty) => em(ty, i));
          if (P.it === -1) { P.it = rollItem(S, i); P.itT = 0; }
          if (P.it) P.itT += FS;
          if (P.use) { P.use = 0; useItem(S, i, em); }
          for (let m = S.mn.length - 1; m >= 0; m--) {
            const q = S.mn[m];
            if (q[2] !== i && P.de <= 0 && Math.abs(P.x - q[0]) < 20 && Math.abs(P.y - q[1]) < 30) { S.mn.splice(m, 1); if (P.sh > 0) { P.sh = 0; em(19, i); } else { P.st = 0.8; P.m = 0; P.u *= 0.35; P.bo = 0; em(15, i); } }
          }
        });
        let ft = 1e9, left = 0;
        for (const P of S.P) { if (P.fin) ft = Math.min(ft, P.fin); else left++; }
        if (S.race) { if (ft < 1e9 && (S.t - ft > 3.5 || (!left && S.t - ft > 1.2))) S.ov = 1; }
        else if (S.P[0].fin && S.t - S.P[0].fin > 1.2) S.ov = 1;
        if (S.t >= LIM) S.ov = 1;
        if (S.ov) break;
      }
    },

    ai(S, p, diff) {
      if (S.cd > 0 || S.ov) return null;
      const P = S.P[p]; if (!P || P.fin || P.de > 0) return null;
      let df = diff === 9 ? 9 : clamp(Math.round(diff) || 3, 1, 5);
      if (df < 9 && P.fails > 1 && P.fc === P.cp) df = Math.min(5, df + P.fails); // a bot that keeps dying here sharpens up
      const B = BOT[df];
      const use = P.it > 0 && P.itT > B.use && !P.uh;
      if ((S.k + p) % B.n && !use) return P.uh ? { k: 'in', p: p, j: P.j, d: P.d, u: 0 } : null;
      const a = think(S, p, df);
      if (use) return { k: 'in', p: p, j: a ? a.j : P.j, d: a ? a.d : P.d, u: 1 };
      return a || (P.uh ? { k: 'in', p: p, j: P.j, d: P.d, u: 0 } : null);
    },

    redact(S) {
      const r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 100) / 100, on = (x) => (x > 0 ? 1 : 0);
      const c = { tr: S.tr, race: S.race, cd: r2(S.cd), hold: S.hold, t: r2(S.t), k: S.k, ov: S.ov, en: S.en, ev: S.ev, fb: {}, mn: S.mn, zl: S.zl };
      for (const k in S.fb) c.fb[k] = r2(S.fb[k]);
      c.P = S.P.map((P) => {
        const o = { x: r1(P.x), y: r1(P.y), u: Math.round(P.u), v: Math.round(P.v), g: P.g, j: P.j, d: P.d, cp: P.cp };
        // flags only when set, to keep party packets small
        for (const k of ['sl', 'wl', 'ws', 'zp', 'gp', 'bo', 'de', 'st', 'rl', 'sh', 'it']) { const v = k === 'zp' || k === 'gp' || k === 'it' ? P[k] : on(P[k]); if (v) o[k] = v; }
        if (P.fl > 0) o.fl = r2(P.fl);
        if (P.fin) o.fin = r2(P.fin);
        return o;
      });
      return c;
    },

    result(S) {
      if (!S.ov) return null;
      let w = -1, bt = 1e9, bx = -1;
      S.P.forEach((P, i) => { if (P.fin && P.fin < bt) { bt = P.fin; w = i; } });
      const sc = S.P.map((P) => Math.round(clamp(P.x / gen(S.tr).fx, 0, 1) * 100));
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
      const FONT = (w, px) => w + ' ' + Math.round(px) + 'px ui-sans-serif,system-ui,sans-serif';
      const disc = (k, x, y, r, f) => { k.fillStyle = f; k.beginPath(); k.arc(x, y, r, 0, 6.283); k.fill(); };
      const box = (k, x, y, w, h, f) => { k.fillStyle = f; k.fillRect(x, y, w, h); };
      const poly = (k, pts, f) => { k.fillStyle = f; k.beginPath(); k.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) k.lineTo(pts[i], pts[i + 1]); k.fill(); };
      const line = (k, x1, y1, x2, y2, f, w) => { k.strokeStyle = f; k.lineWidth = w; k.beginPath(); k.moveTo(x1, y1); k.lineTo(x2, y2); k.stroke(); };
      function fit() {
        const sz = ctx.size || { w: el.clientWidth, h: el.clientHeight };
        VW = Math.max(120, sz.w | 0); VH = Math.max(120, sz.h | 0); dpr = Math.min(1.5, window.devicePixelRatio || 1, Math.max(1, Math.sqrt((ctx.me < 0 ? 10e5 : 14e5) / (VW * VH))));
        root.style.width = VW + 'px'; root.style.height = VH + 'px'; cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
      }
      fit(); if (ctx.onResize) ctx.onResize(fit);

      // ---- scenery: three tiling parallax layers per place, painted once ----
      const LW = 1200, LH = 640, art = {};
      const HAZE = [['#9a9fd0', '#6f6fa6', '#4a4678'], ['#27324a', '#313d58', '#1b2234'], ['#66ad98', '#3c8466', '#1f5a45'], ['#2a1566', '#1d0f52', '#120838'], ['#4f8cc4', '#346aa6', '#224c84'], ['#7a3424', '#55251d', '#341815']];
      function paint(th, L) {
        const t = D.createElement('canvas'); t.width = LW; t.height = LH; const k = t.getContext('2d'), col = HAZE[th][L];
        const R = (i) => hash(i * 1.37 + th * 31 + L * 7.3);
        const each = (n, fn) => { for (let i = 0; i < n; i++) { const x = (i + R(i) * 0.6) * LW / n; fn(x, i); if (x > LW - 300) fn(x - LW, i); } };
        const windows = (x, y, w, h, i, on, p) => { for (let wy = y + 14; wy < h + y - 10 && wy < LH; wy += 24) for (let wx = x + 10; wx < x + w - 12; wx += 20) if (hash(i * 13 + (wx - x) * 0.7 + wy) > p) box(k, wx, wy, 8, 12, on); };
        if (th === 0 || th === 3) {
          const night = th === 3;
          each([13, 9, 6][L], (x, i) => {
            const w = [70, 100, 150][L] * (0.7 + R(i + 40) * 0.6), h = [170, 160, 100][L] + R(i + 80) * [170, 200, 190][L], y = LH - h - 60;
            box(k, x, y, w, h + 60, col); box(k, x, y, 5, h + 60, 'rgba(255,255,255,0.07)'); box(k, x + w - 14, y, 14, h + 60, 'rgba(0,0,0,0.12)');
            if (night) {
              const neon = R(i + 5) > 0.5 ? '#ff3ec9' : '#26f2ff';
              windows(x, y, w, h, i, L === 0 ? 'rgba(180,170,255,0.35)' : 'rgba(255,214,130,0.55)', 0.7);
              if (L) { box(k, x, y, w, 4, neon); if (R(i + 9) > 0.45) { k.shadowColor = neon; k.shadowBlur = 16; box(k, x + w * 0.3, y + 30, 16, 90, neon); k.shadowBlur = 0; } }
            } else {
              if (L) windows(x, y, w, h, i, L === 1 ? 'rgba(255,230,180,0.4)' : 'rgba(255,214,150,0.55)', 0.5);
              box(k, x - 4, y - 6, w + 8, 8, col);
              if (R(i + 3) > 0.55 && L) { const bx = x + w * 0.25; line(k, bx + 6, y - 4, bx, y - 34, col, 5); line(k, bx + 34, y - 4, bx + 40, y - 34, col, 5); box(k, bx - 2, y - 78, 44, 46, col); poly(k, [bx - 6, y - 76, bx + 20, y - 98, bx + 46, y - 76], col); }
              else if (R(i + 4) > 0.4) { line(k, x + w * 0.7, y, x + w * 0.7, y - 60, col, 3); line(k, x + w * 0.7 - 10, y - 44, x + w * 0.7 + 10, y - 44, col, 3); }
            }
          });
        } else if (th === 1) {
          if (L === 0) { box(k, 0, 90, LW, LH - 90, col); each(7, (x) => { box(k, x, 150, 90, 120, '#8fa6c8'); box(k, x + 43, 150, 4, 120, col); box(k, x, 208, 90, 4, col); poly(k, [x, 270, x + 90, 270, x + 200, 560, x + 60, 560], 'rgba(170,200,240,0.09)'); }); }
          else if (L === 1) each(5, (x, i) => { for (const px of [0, 150]) box(k, x + px, 220, 8, 420, col); for (let y = 280; y < 600; y += 80) { box(k, x, y, 158, 8, col); for (let b = 0; b < 3; b++) if (R(i * 9 + y + b) > 0.3) { const bw = 38, bh = 30 + R(b + y + i) * 34; box(k, x + 12 + b * 46, y - bh, bw, bh, '#6b5a45'); box(k, x + 12 + b * 46, y - bh * 0.6, bw, 5, '#8a7552'); } } });
          else { for (let x = 0; x < LW; x += 100) { line(k, x, 40, x + 50, 96, col, 7); line(k, x + 50, 96, x + 100, 40, col, 7); } box(k, 0, 34, LW, 12, col); box(k, 0, 92, LW, 12, col); each(4, (x) => { line(k, x, 100, x, 190, '#0e121c', 4); poly(k, [x - 28, 214, x - 12, 188, x + 12, 188, x + 28, 214], '#0e121c'); const g = k.createLinearGradient(0, 214, 0, 480); g.addColorStop(0, 'rgba(255,214,120,0.28)'); g.addColorStop(1, 'rgba(255,214,120,0)'); poly(k, [x - 24, 214, x + 24, 214, x + 130, 480, x - 130, 480], g); disc(k, x, 214, 9, '#ffe6a8'); }); }
        } else if (th === 2) {
          if (L === 0) { each(4, (x, i) => poly(k, [x - 220, LH, x, 230 + R(i) * 120, x + 240, LH], col)); for (let s = 0; s < 6; s++) box(k, 420 + s * 22, 250 + s * 42, 260 - s * 44 + 0, 42, '#4f9484'); box(k, 520, 214, 60, 40, '#4f9484'); }
          else if (L === 1) { each(11, (x, i) => { const y = 380 + R(i) * 90; box(k, x - 7, y, 14, LH - y, '#2c5c46'); for (const [dx, dy, r] of [[0, -20, 62], [-48, 8, 44], [46, 6, 48], [8, -54, 40]]) { disc(k, x + dx, y + dy, r, col); disc(k, x + dx - r * 0.25, y + dy - r * 0.3, r * 0.5, 'rgba(255,255,190,0.09)'); } }); each(3, (x) => { box(k, x + 40, 330, 34, 320, '#7d8f74'); box(k, x + 32, 318, 50, 16, '#8fa183'); for (let y = 350; y < 600; y += 30) box(k, x + 40, y, 34, 3, 'rgba(0,0,0,0.2)'); }); }
          else each(6, (x, i) => { box(k, x, 0, 26 + R(i) * 20, LH, col); for (let v = 0; v < 3; v++) { const vx = x + 40 + v * 34, len = 100 + R(i + v * 5) * 220; k.strokeStyle = col; k.lineWidth = 4; k.beginPath(); k.moveTo(vx, 0); k.quadraticCurveTo(vx + 18, len * 0.6, vx - 4, len); k.stroke(); for (let y = 40; y < len; y += 52) { poly(k, [vx + 5, y, vx + 24, y + 5, vx + 12, y + 14], col); poly(k, [vx + 7, y + 22, vx - 11, y + 28, vx + 3, y + 36], col); } } for (let q = 0; q < 5; q++) disc(k, x + q * 30 - 40, 4, 44, col); });
        } else if (th === 4) {
          if (L === 0) each(5, (x, i) => { const y = 200 + R(i) * 140; poly(k, [x - 210, LH, x, y, x + 220, LH], col); poly(k, [x - 55, y + (LH - y) * 0.26, x, y, x + 58, y + (LH - y) * 0.26, x + 20, y + 60, x - 10, y + 90], '#d8f2ff'); });
          else if (L === 1) each(10, (x, i) => { const h = 120 + R(i) * 220; poly(k, [x - 34, LH, x - 12, LH - h, x + 8, LH - h - 30, x + 36, LH], col); poly(k, [x - 12, LH - h, x + 8, LH - h - 30, x, LH], 'rgba(255,255,255,0.16)'); });
          else { box(k, 0, 0, LW, 40, col); each(18, (x, i) => { const h = 50 + R(i) * 150; poly(k, [x - 22, 36, x + 22, 36, x + 2, 36 + h], col); poly(k, [x - 6, 36, x + 6, 36, x + 1, 36 + h * 0.8], 'rgba(210,245,255,0.3)'); }); each(5, (x, i) => { const h = 60 + R(i + 30) * 60; poly(k, [x, 600, x + 18, 600 - h, x + 40, 600], '#8fe6f5'); poly(k, [x + 24, 600, x + 52, 600 - h * 0.6, x + 62, 600], '#4fb9d8'); box(k, x - 40, 600, 150, 40, col); }); }
        } else {
          if (L === 0) each(6, (x, i) => { const h = 220 + R(i) * 180; poly(k, [x, LH, x + 10, LH - h, x + 46, LH - h, x + 56, LH], col); box(k, x + 8, LH - h, 40, 10, '#c9543a'); for (let q = 0; q < 6; q++) disc(k, x + 28 + q * 22 + R(q + i) * 10, LH - h - 26 - q * 22, 18 + q * 6, 'rgba(60,30,28,' + (0.45 - q * 0.06) + ')'); });
          else if (L === 1) { box(k, 0, 520, LW, 120, col); each(5, (x, i) => { const h = 130 + R(i) * 110; k.fillStyle = col; k.beginPath(); k.roundRect(x, 540 - h, 110, h + 40, 40); k.fill(); for (let y = 560 - h; y < 520; y += 36) box(k, x, y, 110, 5, 'rgba(255,150,80,0.18)'); box(k, x + 110, 540 - h * 0.6, 150, 18, col); disc(k, x + 55, 580 - h, 7, '#ffc36b'); }); }
          else each(5, (x, i) => { const r = 54 + R(i) * 40, y = 130 + R(i + 3) * 120; k.fillStyle = col; k.beginPath(); for (let q = 0; q < 24; q++) { const a = q / 24 * 6.283, rr = q % 2 ? r : r * 1.2; k.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } k.arc(x, y, r * 0.45, 6.283, 0, true); k.fill(); box(k, x - 6, 0, 12, y - r, col); box(k, x + 120, 0, 20, LH, col); for (let yy = 40; yy < LH; yy += 40) line(k, x + 120, yy, x + 140, yy + 40, 'rgba(255,160,90,0.2)', 3); });
        }
        tint(k, th, LW, LH);
        return t;
      }
      const tint = (k, th, w, h) => { k.globalCompositeOperation = 'source-atop'; box(k, 0, 0, w, h, th === 3 || th === 1 ? 'rgba(10,8,30,0.12)' : 'rgba(255,255,255,0.1)'); k.globalCompositeOperation = 'source-over'; };
      const skies = {};
      function sky(vw, vh, T) {
        const key = T.th + ':' + (vw | 0) + 'x' + (vh | 0); if (skies[key]) return skies[key];
        const th = TH[T.th], s = D.createElement('canvas'); s.width = Math.max(1, vw | 0); s.height = Math.max(1, vh | 0); const k = s.getContext('2d');
        const g = k.createLinearGradient(0, 0, 0, vh); g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]); box(k, 0, 0, vw, vh, g);
        if (T.th === 3 || T.th === 4) for (let i = 0; i < 70; i++) box(k, hash(i * 3.1) * vw, hash(i * 7.7) * vh * 0.55, 1.6, 1.6, 'rgba(255,255,255,' + (0.3 + hash(i) * 0.6) + ')');
        const sx = vw * 0.76, sy = vh * 0.2, r = Math.min(vw, vh) * 0.07;
        if (T.th !== 1) { const gl = k.createRadialGradient(sx, sy, 0, sx, sy, r * 4); gl.addColorStop(0, 'rgba(255,240,200,0.55)'); gl.addColorStop(1, 'rgba(255,240,200,0)'); box(k, 0, 0, vw, vh, gl); disc(k, sx, sy, r, T.th === 3 || T.th === 4 ? '#eaf3ff' : th.acc); }
        if (T.th === 0 || T.th === 2) for (const [px, py, q] of [[0.16, 0.14, 1], [0.5, 0.3, 0.7], [0.9, 0.38, 0.9]]) { const u = r * q; for (const [dx, dy, m] of [[-1.3, 0.15, 0.7], [0, -0.3, 1.1], [1.3, 0.1, 0.85], [0.2, 0.3, 1]]) disc(k, vw * px + dx * u, vh * py + dy * u, m * u, 'rgba(255,255,255,0.3)'); }
        tint(k, T.th, s.width, s.height);
        return (skies[key] = s);
      }
      function scenery(vx, vy, vw, vh, camx, camy, T) {
        c.drawImage(sky(vw, vh, T), vx, vy, vw, vh);
        const z = Math.max(vh, vw * 0.6) / 700, tiles = art[T.th] || (art[T.th] = [0, 1, 2].map((L) => paint(T.th, L)));
        const fac = [0.08, 0.2, 0.42], base = [0.74, 0.84, 0.96];
        for (let L = 0; L < 3; L++) {
          const w = LW * z, h = LH * z, y = vy + vh * base[L] - h - (camy - 600) * fac[L] * z * 0.5;
          const hang = L === 2 && (T.th === 1 || T.th === 2 || T.th === 4 || T.th === 5); // ceiling pieces stay at the top
          const yy = hang ? Math.min(vy, y) : y;
          let x = vx - ((camx * fac[L] * z) % w + w) % w;
          for (; x < vx + vw; x += w) c.drawImage(tiles[L], x, yy, w + 1, h);
          if (yy + h < vy + vh) box(c, vx, yy + h - 1, vw, vy + vh - yy - h + 2, HAZE[T.th][L]);
        }
      }

      const streaks = {}; let vig = null;
      function streak(col) {
        if (streaks[col]) return streaks[col];
        const t = D.createElement('canvas'); t.width = 128; t.height = 6; const k = t.getContext('2d'), g = k.createLinearGradient(0, 0, 128, 0);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, col); box(k, 0, 0, 128, 6, g); return (streaks[col] = t);
      }
      function vignette(vw, vh) { // soft, so a quarter-size picture stretched up looks the same
        const w = Math.max(2, (vw / 4) | 0), h = Math.max(2, (vh / 4) | 0);
        if (vig && vig.width === w && vig.height === h) return vig;
        vig = D.createElement('canvas'); vig.width = w; vig.height = h; const k = vig.getContext('2d');
        const g = k.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.72);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.38)'); box(k, 0, 0, w, h, g); return vig;
      }

      const grounds = [];
      function ground(ti) {
        if (grounds[ti]) return grounds[ti];
        const t = D.createElement('canvas'); t.width = t.height = 120; const k = t.getContext('2d');
        box(k, 0, 0, 120, 120, TH[ti].face);
        const dk = 'rgba(0,0,0,0.24)', lt = 'rgba(255,255,255,0.12)';
        if (ti === 0) { for (let y = 0; y < 120; y += 12) { box(k, 0, y, 120, 1.5, dk); for (let x = (y / 12 % 2) * 15; x < 120; x += 30) box(k, x, y, 1.5, 12, dk); } box(k, 33, 36, 54, 48, '#e9e2d3'); box(k, 37, 40, 46, 40, '#3d5a73'); box(k, 59, 40, 3, 40, '#e9e2d3'); box(k, 37, 40, 46, 12, 'rgba(255,255,255,0.18)'); }
        else if (ti === 1) { for (let x = 0; x < 120; x += 20) { box(k, x, 0, 6, 120, lt); box(k, x + 10, 0, 5, 120, dk); } box(k, 0, 56, 120, 6, 'rgba(0,0,0,0.35)'); }
        else if (ti === 2) { for (let y = 0; y < 120; y += 30) { box(k, 0, y, 120, 3, dk); box(k, 0, y + 3, 120, 3, lt); for (let x = (y / 30 % 2) * 30; x < 120; x += 60) box(k, x, y, 3, 30, dk); } box(k, 8, 33, 22, 7, '#4f8a3c'); box(k, 74, 93, 30, 6, '#4f8a3c'); }
        else if (ti === 3) { for (let y = 14; y < 120; y += 30) for (let x = 10; x < 120; x += 30) box(k, x, y, 14, 18, (x * 7 + y * 3) % 11 < 4 ? '#ffd57a' : '#2c2168'); }
        else if (ti === 4) { poly(k, [0, 0, 50, 0, 10, 70], 'rgba(255,255,255,0.28)'); poly(k, [120, 20, 120, 120, 40, 120], 'rgba(0,40,90,0.16)'); box(k, 70, 30, 3, 34, lt); }
        else { box(k, 0, 0, 120, 3, dk); box(k, 0, 60, 120, 3, dk); box(k, 0, 0, 3, 120, dk); box(k, 60, 0, 3, 120, dk); for (const x of [10, 50, 70, 110]) for (const y of [10, 50, 70, 110]) box(k, x - 2, y - 2, 4, 4, 'rgba(255,255,255,0.3)'); }
        return (grounds[ti] = c.createPattern(t, 'repeat'));
      }

      // ---- state, events, picker ----
      const sm = smoother(), pred = [];
      let cur = null, sa = null, sb = null, lastEv = -1, lastCd = 9, doneSave = false, banner = '', bannerT = 0, shake = 0;
      const cams = [], parts = [], pops = [], poses = [], lines = [], rank = [];
      const spawn = (x, y, n, col, sp, up, r) => { for (let i = 0; i < n && parts.length < 220; i++) { const a = Math.random() * 6.283, s = (0.2 + Math.random()) * sp; parts.push({ x: x, y: y, u: Math.cos(a) * s, v: Math.sin(a) * s - (up || 0), l: 1, col: col, r: (r || 2) * (0.7 + Math.random()) }); } };
      const pop = (p, text, col) => { for (let i = pops.length - 1; i >= 0; i--) if (pops[i].p === p) pops.splice(i, 1); pops.push({ p: p, text: text, col: col || '#fff', t: 0 }); };
      function saveProg(P) {
        const t = P.fin, best = sv.get('best', {}) || {}, sm = sv.get('lv.stars', {}) || {}, nb = !best[cur.tr] || t < best[cur.tr];
        if (nb) { best[cur.tr] = Math.round(t * 100) / 100; sv.set('best', best); }
        sm[cur.tr] = 1; sv.set('lv.stars', sm);
        sv.set('lv.cur', Math.min(COUNT, cur.tr + 1));
        banner = 'Finished in ' + fmt(t) + (nb ? '  New best' : ''); bannerT = 4;
      }
      // the host chooses a track before the countdown (player 0, or anyone in pass and play)
      let pick = null, pickBox = null, asked = false;
      const closePick = () => { if (pick) { pick.destroy(); pick = null; } if (pickBox) { pickBox.remove(); pickBox = null; } };
      function openPick() {
        if (!(Arcade.ui && Arcade.ui.levelSelect)) return;
        pickBox = D.createElement('div'); pickBox.className = 'pk-pick'; root.appendChild(pickBox);
        for (const ev of ['pointerdown', 'pointermove', 'pointerup']) pickBox.addEventListener(ev, (e) => e.stopPropagation());
        ctx.send({ k: 'hold', v: 1 }, Math.max(0, me));
        pick = Arcade.ui.levelSelect(pickBox, { count: COUNT, pack: PACK, packs: TH.map((t) => t.n), preview: preview, save: sv, title: 'Pick a track', onPick: (n) => { ctx.send({ k: 'tr', n: n }, Math.max(0, me)); closePick(); } });
      }
      function onEvents(s) {
        if (lastEv < 0) { lastEv = s.en; return; }
        for (const e of s.ev) {
          if (e[0] <= lastEv) continue; lastEv = e[0];
          const ty = e[1], x = e[2], y = e[3], p = e[4], mine = me < 0 || p === me, col = cols(p), sfx = (n) => { if (mine) ctx.sfx(n); };
          if (ty === 1) { sfx('tap'); spawn(x, y, 5, 'rgba(235,228,214,0.8)', 90, 40, 3); }
          else if (ty === 2) { spawn(x, y, 9, 'rgba(225,216,200,0.8)', 130, 30, 3.5); if (mine) shake = Math.max(shake, 2); }
          else if (ty === 3) { sfx('bad'); if (mine) shake = 10; spawn(x, y - 20, 30, col, 340, 90, 3); }
          else if (ty === 4) { sfx('good'); if (mine) pop(p, 'Checkpoint', '#8fffc0'); }
          else if (ty === 5) { sfx('whoosh'); spawn(x, y - 10, 12, '#4dffa0', 220, 0); if (mine) pop(p, 'Boost', '#4dffa0'); }
          else if (ty === 6 || ty === 7 || ty === 10) { sfx('whoosh'); spawn(x, y - 10, 9, '#bdf3ff', 180, 0); }
          else if (ty === 8) { sfx(p === me ? 'win' : 'good'); spawn(x, y - 30, 50, col, 420, 140, 3.5); }
          else if (ty === 9) spawn(x + 12, y - 20, 6, 'rgba(225,216,200,0.8)', 80, 20, 3);
          else if (ty === 11) { sfx('good'); spawn(x, y, 16, '#ffe36b', 240, 60); if (mine) { pop(p, 'Perfect landing', '#ffe36b'); shake = 3; } }
          else if (ty === 12) { sfx('pop'); spawn(x + 12, y - 10, 10, '#fff', 160, 0); if (mine) pop(p, 'Wall jump'); }
          else if (ty === 13) { sfx('place'); if (mine) pop(p, 'Hold to swing', '#7de8ff'); }
          else if (ty === 14) { sfx('flip'); spawn(x, y - 30, 14, '#ffe36b', 220, 60); }
          else if (ty === 15) { sfx('bad'); if (mine) { shake = 9; pop(p, 'Hit', '#ff8080'); } spawn(x, y - 25, 22, '#ffe36b', 260, 40); }
          else if (ty === 16) sfx('whoosh');
          else if (ty === 17) { spawn(x - 10, y, 10, 'rgba(235,228,214,0.8)', 120, 50, 3.5); if (mine) pop(p, 'Slide boost'); }
          else if (ty === 18) { sfx('bad'); if (mine) shake = 5; spawn(x + 12, y - 20, 8, '#fff', 150, 0); }
          else if (ty === 19) { sfx('pop'); spawn(x, y - 25, 20, '#7de8ff', 260, 0); if (mine) pop(p, 'Shield broke', '#7de8ff'); }
        }
      }
      const humans = () => (me >= 0 ? [me] : ctx.players.map((p, i) => i).filter((i) => !ctx.players[i].bot));
      ctx.onState((s) => {
        const prv = cur; cur = s; sm.push(s, performance.now());
        if (prv && prv.tr !== s.tr) { pred.length = 0; }
        if (!asked) { asked = true; if (me <= 0 && s.t === 0 && s.cd > 0) openPick(); }
        onEvents(s);
        if (s.cd > 0 && !s.hold) { const cc = Math.ceil(s.cd); if (cc !== lastCd && cc <= 3) ctx.sfx('tick'); lastCd = cc; } else lastCd = 0;
        // call out overtakes
        if (s.race && s.t > 1.5) for (const i of humans()) for (let j = 0; j < s.P.length; j++) {
          if (j === i) continue; const d = s.P[i].x - s.P[j].x, key = i * 4 + j, was = rank[key];
          if (Math.abs(d) < 30) continue;
          if (was !== undefined && was !== d > 0) { if (d > 0) { pop(i, 'Passed ' + nm(j).slice(0, 10), '#8fffc0'); ctx.sfx('good'); } else if (!s.P[i].de) pop(i, nm(j).slice(0, 10) + ' passed you', '#ffb4a0'); }
          rank[key] = d > 0;
        }
        // pass and play (me < 0): the first human to finish counts
        const fin = me >= 0 ? s.P[me] : s.P.filter((P, i) => P.fin && !(ctx.players[i] && ctx.players[i].bot)).sort((a, b) => a.fin - b.fin)[0];
        if (!doneSave && fin && fin.fin) { doneSave = true; try { saveProg(fin); } catch (e) { } }
      });

      // ---- input: left side jumps, right side slides, the round button uses an item ----
      const nv = () => (me >= 0 ? 1 : Math.max(2, ctx.players.length));
      const inp = [], ptrs = {}, itemBtn = [];
      for (let i = 0; i < 4; i++) inp.push({ j: 0, d: 0, u: 0, kj: 0, kd: 0, ku: 0, sj: 0, sd: 0, su: 0 });
      function push(p) {
        const q = inp[p], j = (q.kj || q.sj) ? 1 : 0, d = (q.kd || q.sd) ? 1 : 0, u = (q.ku || q.su) ? 1 : 0;
        if (j === q.j && d === q.d && u === q.u) return;
        if (j && !q.j && cur && cur.cd <= 0 && cur.P[p] && cur.P[p].g && !cur.P[p].st && !cur.P[p].de) pred[p] = { t: performance.now(), y: cur.P[p].y };
        q.j = j; q.d = d; q.u = u; ctx.send({ k: 'in', p: p, j: j, d: d, u: u }, p);
      }
      function recalc() {
        for (let i = 0; i < 4; i++) inp[i].sj = inp[i].sd = inp[i].su = 0;
        for (const id in ptrs) { const q = ptrs[id]; inp[q.p]['s' + q.z] = 1; }
        for (let i = 0; i < 4; i++) push(i);
      }
      root.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        const rc = root.getBoundingClientRect(), x = e.clientX - rc.left, y = e.clientY - rc.top;
        const p = me >= 0 ? me : Math.min(nv() - 1, Math.max(0, (y / (rc.height / nv())) | 0)), b = itemBtn[p];
        ptrs[e.pointerId] = { p: p, z: b && Math.hypot(x - b.x, y - b.y) < b.r + 10 ? 'u' : x > rc.width * 0.62 ? 'd' : 'j', sy: e.clientY };
        try { root.setPointerCapture(e.pointerId); } catch (x2) { }
        recalc();
      });
      root.addEventListener('pointermove', (e) => { const q = ptrs[e.pointerId]; if (q && q.z === 'j' && e.clientY - q.sy > 34) { q.z = 'd'; recalc(); } });
      const up = (e) => { delete ptrs[e.pointerId]; recalc(); };
      root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
      root.addEventListener('contextmenu', (e) => e.preventDefault());
      const KM = me >= 0 ? [{ j: ['Space', 'ArrowUp', 'KeyW'], d: ['ArrowDown', 'KeyS'], u: ['KeyE', 'KeyD', 'ArrowRight', 'Enter', 'ShiftLeft', 'ShiftRight'] }]
        : [{ j: ['KeyW', 'Space'], d: ['KeyS'], u: ['KeyD', 'ShiftLeft'] }, { j: ['ArrowUp'], d: ['ArrowDown'], u: ['ArrowRight', 'Enter', 'ShiftRight'] }, { j: ['KeyI'], d: ['KeyK'], u: ['KeyL'] }, { j: ['Numpad8'], d: ['Numpad5'], u: ['Numpad6'] }];
      function key(e, v) {
        for (let i = 0; i < KM.length; i++) {
          const p = me >= 0 ? me : i;
          for (const z of ['j', 'd', 'u']) if (KM[i][z].indexOf(e.code) >= 0) { e.preventDefault(); if (!e.repeat) { inp[p]['k' + z] = v; push(p); } }
        }
      }
      const kd = (e) => { if (!pickBox) key(e, 1); }, ku = (e) => key(e, 0);
      const onBlur = () => { for (let i = 0; i < 4; i++) { inp[i].kj = inp[i].kd = inp[i].ku = 0; push(i); } };
      window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('blur', onBlur);
      // jump, slide, item as printed on screen for each player on one keyboard
      const KN = [['W', 'S', 'D'], ['Up', 'Down', 'Right'], ['I', 'K', 'L'], ['Pad 8', 'Pad 5', 'Pad 6']];

      // ---- runner: a jointed figure that eases from pose to pose ----
      const lerp = (a, b, t) => a + (b - a) * t;
      const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = (v) => Math.round(clamp(k < 0 ? v * (1 + k) : v + (255 - v) * k, 0, 255)); return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')'; };
      // pose = hip, chest, head, front foot, back foot, front hand, back hand
      function target(P, ph, sp, t) {
        if (P.st) { const w = Math.sin(t * 22) * 6; return [-2, -19, -7, -32, -10, -42, 12, -4, -9, -1, 8, -44 + w, -20, -40 - w]; }
        if (P.zp || P.gp) return [-4, -24, 0, -38, 3, -47, -2, -5, -13, -9, 3, -58, -3, -57];
        if (P.wl || (P.ws && !P.g)) { const w = P.wl ? Math.sin(t * 20) * 8 : 0; return [0, -23, 0, -37, -2, -47, 11, -14 + w, 9, -4 - w, 11, -48 - w, 8, -36 + w]; }
        if (P.sl) return [-3, -9, -11, -18, -13, -28, 21, -4, 10, -2, 6, -12, -24, -7];
        if (!P.g) return P.v < 0 ? [0, -23, 4, -36, 8, -46, 11, -14, -12, -8, 15, -42, -12, -30] : [0, -22, 2, -35, 5, -45, 9, -3, -6, -8, 13, -45, -13, -41];
        const s = Math.sin(ph), co = Math.cos(ph), A = 12 + sp * 7, lean = 4 + sp * 8, bob = Math.abs(co) * 2.5;
        return [0, -20 - bob, lean, -33 - bob, lean + 4, -43 - bob, co * A, Math.min(0, s * (11 + sp * 8)) - 1, -co * A, Math.min(0, -s * (11 + sp * 8)) - 1, lean - co * (11 + sp * 5), -27 - Math.max(0, -co) * 10 - bob, lean + co * (11 + sp * 5), -27 - Math.max(0, co) * 10 - bob];
      }
      function limb(x1, y1, x2, y2, len, bend, col, w) { // two bones with a bent joint
        const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy) || 1, h = Math.sqrt(Math.max(0, len * len - d * d / 4)) * bend;
        c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 + dx / 2 + dy / d * h, y1 + dy / 2 - dx / d * h); c.lineTo(x2, y2); c.stroke();
      }
      function figure(i, x, y, P, dt, t, alpha) {
        const sp = clamp((P.u - 380) / 380, 0, 1);
        let R = poses[i]; const ph = x * 0.036 + i * 2, goal = target(P, ph, sp, t);
        if (!R) R = poses[i] = { p: goal.slice(), roll: 0 };
        const k = Math.min(1, dt * 22); for (let q = 0; q < goal.length; q++) R.p[q] += (goal[q] - R.p[q]) * k;
        const spin = P.rl ? 15 : P.fl ? 13 : 0;
        if (spin) R.roll = (R.roll + dt * spin) % 6.283; else if (R.roll) { R.roll += dt * 15; if (R.roll >= 6.283) R.roll = 0; }
        const col = cols(i), dark = shade(col, -0.45), lite = shade(col, 0.4), p = R.roll ? [0, -22, 6, -30, 12, -34, 9, -12, 3, -10, 12, -20, 8, -18] : R.p;
        c.save(); c.translate(x, y); c.globalAlpha = alpha * 0.3;
        if (P.g) { c.fillStyle = '#000'; c.beginPath(); c.ellipse(0, 1, 18, 4.5, 0, 0, 6.283); c.fill(); }
        c.globalAlpha = alpha; c.scale(1.42, 1.42); c.lineCap = 'round'; c.lineJoin = 'round';
        if (R.roll) { const cy = P.rl ? -14 : -24; c.translate(0, cy); c.rotate(R.roll); c.translate(0, 24); }
        const [hx, hy, cx, cy, ex, ey, ax, ay, bx, by, mx, my, nx, ny] = p;
        // scarf streams out behind with speed
        c.strokeStyle = lite; c.lineWidth = 4; c.beginPath(); c.moveTo(cx - 1, cy - 2); const w = Math.sin(t * 18 + i) * 3; c.quadraticCurveTo(cx - 12 - sp * 10, cy - 4 + w, cx - 18 - sp * 22, cy + (P.v > 200 ? -12 : 2) - w); c.stroke();
        limb(hx, hy, bx, by, 12, 1, dark, 7.5); limb(cx, cy, nx, ny, 9.5, -1, dark, 5.5);
        line(c, hx, hy, cx, cy, '#0a1428', 14.5); line(c, hx, hy, cx, cy, col, 11.5); line(c, hx - 1, hy - 2, cx - 1, cy, lite, 3);
        limb(hx, hy, ax, ay, 12, 1, col, 7.5);
        disc(c, ax + 2, ay, 3.6, '#fff'); disc(c, bx + 2, by, 3.4, '#cdd4e8');
        disc(c, ex, ey, 9.2, '#0a1428'); disc(c, ex, ey, 8, col); disc(c, ex - 2.5, ey - 3, 3, lite);
        c.fillStyle = '#0a1428'; c.beginPath(); c.roundRect(ex + 0.5, ey - 3.5, 8.5, 5.5, 2.5); c.fill(); box(c, ex + 4, ey - 2.5, 4, 1.5, '#9ff3ff');
        limb(cx, cy, mx, my, 9.5, -1, lite, 5.5);
        c.restore();
        if (P.sh) { c.strokeStyle = 'rgba(125,232,255,0.85)'; c.lineWidth = 3; c.beginPath(); c.arc(x, y - 28, 38 + Math.sin(t * 8) * 2, 0, 6.283); c.stroke(); disc(c, x, y - 28, 38, 'rgba(125,232,255,0.14)'); }
        if (P.st) for (let q = 0; q < 3; q++) disc(c, x + Math.cos(t * 9 + q * 2.1) * 20, y - 64 + Math.sin(t * 9 + q * 2.1) * 5, 3.5, '#ffe36b');
      }
      function icon(k, it, x, y, r) { // item symbols
        k.save(); k.translate(x, y); k.scale(r / 16, r / 16); k.lineCap = 'round'; k.lineJoin = 'round';
        if (it === 1) { poly(k, [-11, 3, -2, -7, 12, -12, 7, 2, -3, 11, -4, 4], '#fff'); poly(k, [-8, 5, -14, 14, -5, 8], '#ffb347'); disc(k, 3, -3, 2.6, '#e5484d'); }
        else if (it === 2) poly(k, [3, -15, -10, 3, -1, 3, -4, 15, 10, -4, 1, -4], '#ffe36b');
        else if (it === 3) { for (let q = 0; q < 8; q++) line(k, 0, 0, Math.cos(q * 0.785) * 14, Math.sin(q * 0.785) * 14, '#fff', 3); disc(k, 0, 0, 9, '#1b1f2e'); disc(k, 0, 0, 3.5, '#ff5a5a'); }
        else { poly(k, [0, -13, 11, -8, 9, 5, 0, 13, -9, 5, -11, -8], '#7de8ff'); poly(k, [0, -8, 6, -5, 5, 3, 0, 8], '#fff'); }
        k.restore();
      }

      // ---- world ----
      function drawWorld(T, th, idx, e, tt, left, top, ybot, foc) {
        if (e.t === 1) {
          c.fillStyle = '#e4e9f6'; c.beginPath(); for (let x = e.x; x < e.x + e.w - 4; x += 14) { c.moveTo(x, e.y + 18); c.lineTo(x + 7, e.y - 2); c.lineTo(x + 14, e.y + 18); } c.fill();
          c.fillStyle = '#ff4d4d'; c.beginPath(); for (let x = e.x; x < e.x + e.w - 4; x += 14) { c.moveTo(x + 3, e.y + 18); c.lineTo(x + 7, e.y + 5); c.lineTo(x + 11, e.y + 18); } c.fill();
        } else if (e.t === 2) { // hanging duct: the only way through is underneath
          const yb = e.y + e.h; box(c, e.x + 10, e.y - 700, 8, 704, '#2b3350'); box(c, e.x + e.w - 18, e.y - 700, 8, 704, '#2b3350');
          box(c, e.x, e.y, e.w, e.h, '#323b57'); for (let y = e.y + 8; y < yb - 50; y += 30) { box(c, e.x + 6, y, e.w - 12, 16, '#252c44'); box(c, e.x + 6, y, e.w - 12, 3, '#4a5576'); }
          c.save(); c.beginPath(); c.rect(e.x, yb - 40, e.w, 40); c.clip(); box(c, e.x, yb - 40, e.w, 40, '#ffd23f');
          for (let x = e.x - 40; x < e.x + e.w; x += 32) poly(c, [x, yb, x + 16, yb, x + 40, yb - 40, x + 24, yb - 40], '#1a1a22'); c.restore();
          c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 3; c.strokeRect(e.x, e.y, e.w, e.h);
        } else if (e.t === 3) {
          const m = mvPos(e, tt); c.fillStyle = th.deep; c.beginPath(); c.roundRect(m[0], m[1], e.w, e.h, 6); c.fill(); box(c, m[0], m[1], e.w, 7, th.top);
          disc(c, m[0] + 20, m[1] + e.h + 6, 7, 'rgba(255,200,90,0.8)'); disc(c, m[0] + e.w - 20, m[1] + e.h + 6, 7, 'rgba(255,200,90,0.8)');
        } else if (e.t === 4) {
          poly(c, [e.x, e.y, e.x + e.w, e.y - 34, e.x + e.w, e.y], '#ff8a1f'); line(c, e.x, e.y, e.x + e.w, e.y - 34, '#ffe0a8', 5);
          for (let q = 0; q < 3; q++) line(c, e.x + 36 + q * 20, e.y - 4, e.x + 48 + q * 20, e.y - 13 - q * 4, '#7a3800', 4);
        } else if (e.t === 5) {
          box(c, e.x, e.y - 6, e.w, 7, '#0f3324'); const o = (tt * 90) % 26; c.lineCap = 'round';
          for (let x = e.x + o; x < e.x + e.w - 14; x += 26) { line(c, x, e.y - 22, x + 11, e.y - 13, '#4dffa0', 4.5); line(c, x + 11, e.y - 13, x, e.y - 4, '#4dffa0', 4.5); }
          box(c, e.x, e.y - 6, e.w, 3, '#4dffa0');
        } else if (e.t === 6) {
          line(c, e.x, e.y, e.a, e.b, '#10162a', 5); line(c, e.x, e.y - 1, e.a, e.b - 1, '#eef2ff', 2.5);
          box(c, e.x - 4, e.y - 8, 8, 148, '#5b6482'); box(c, e.a - 4, e.b - 8, 8, 60, '#5b6482'); disc(c, e.x, e.y, 7, th.acc);
        } else if (e.t === 7) {
          const t0 = cur.fb[idx], y = fbTop(e, t0, tt);
          if (y != null) { box(c, e.x, y, e.w, e.h, '#9a6a35'); box(c, e.x + 5, y + 5, e.w - 10, e.h - 10, '#c08a48'); line(c, e.x + 6, y + 6, e.x + e.w - 6, y + e.h - 6, '#9a6a35', 8); line(c, e.x + e.w - 6, y + 6, e.x + 6, y + e.h - 6, '#9a6a35', 8); }
          else if (cur.P[foc].x > e.a - 700) { const a = 0.35 + 0.3 * Math.sin(tt * 18); box(c, e.x, e.y - 4, e.w, 5, 'rgba(255,60,40,' + a + ')'); poly(c, [e.x + 14, e.y - 190, e.x + e.w - 14, e.y - 190, e.x + e.w / 2, e.y - 164], 'rgba(255,90,60,' + (a + 0.3) + ')'); }
        } else if (e.t === 8) {
          const y = e.y + Math.sin(tt * 4) * 4; disc(c, e.x, y, 30, 'rgba(255,200,80,0.25)'); disc(c, e.x, y, 19, '#fff'); disc(c, e.x, y, 15, '#f2a81d');
          line(c, e.x - 8, y + 3, e.x, y - 6, '#fff', 4); line(c, e.x, y - 6, e.x + 8, y + 3, '#fff', 4);
        } else if (e.t === 9) {
          const q = hazPos(e, tt); line(c, e.x, e.y - 52, e.x, e.y + 56, 'rgba(20,24,40,0.55)', 7);
          c.save(); c.translate(q[0], q[1]); c.rotate(tt * 14); c.beginPath(); for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283, r = i % 2 ? e.r - 4 : e.r + 4; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fillStyle = '#dfe5f2'; c.fill(); c.strokeStyle = '#ff3b30'; c.lineWidth = 3; c.stroke(); disc(c, 0, 0, 9, '#ff3b30'); disc(c, 0, 0, 3.5, '#1a1a22'); c.restore();
        } else if (e.t === 10) {
          const q = hazPos(e, tt); line(c, e.x, e.y - 700, e.x, e.y, 'rgba(20,24,40,0.5)', 8); line(c, e.x, e.y, q[0], q[1], '#222838', 6);
          c.setLineDash([6, 8]); line(c, e.x, e.y, q[0], q[1], '#c3c9da', 3); c.setLineDash([]);
          disc(c, q[0], q[1], e.r + 3, '#ff5a3c'); disc(c, q[0], q[1], e.r, '#2a2f42'); disc(c, q[0] - 8, q[1] - 8, 7, '#7e879f'); disc(c, e.x, e.y, 9, '#8791ad');
        } else if (e.t === 11) {
          const P = cur.P[foc], near = !P.gp && P.x > e.x - 520 && P.x < e.x - 20;
          line(c, e.x, e.y - 700, e.x, e.y, '#2a3148', 7); disc(c, e.x, e.y, 15, '#10162a'); disc(c, e.x, e.y, 11, '#26f2ff'); disc(c, e.x, e.y, 5, '#fff');
          if (near) { const r = 24 + (tt * 40) % 22; c.strokeStyle = 'rgba(38,242,255,' + (1 - (r - 24) / 22) + ')'; c.lineWidth = 3; c.beginPath(); c.arc(e.x, e.y, r, 0, 6.283); c.stroke(); }
        } else if (e.t === 12) {
          for (let x = e.x + 20; x < e.x + e.w; x += 170) line(c, x, e.y + 14, x - 14, e.y + 44, th.deep, 6);
          box(c, e.x, e.y, e.w, 16, th.deep); box(c, e.x, e.y, e.w, 6, th.top); box(c, e.x, e.y + 16, e.w, 3, 'rgba(0,0,0,0.35)');
          for (let x = e.x + 10; x < e.x + e.w - 20; x += 40) box(c, x, e.y + 9, 20, 3, th.acc);
        } else if (e.t === 13) {
          box(c, e.x, e.y - 5, e.w, 16, '#4a2f16'); box(c, e.x, e.y - 5, e.w, 4, '#7a5228');
          for (let x = e.x + 14; x < e.x + e.w - 8; x += 34) disc(c, x, e.y - 3 + Math.sin(tt * 3 + x) * 1.5, 6, '#5f3f1d');
        } else if (e.t === 15) {
          if (!cur.race || cur.P[foc].x > e.x + 20) return;
          const y = e.y + Math.sin(tt * 5 + e.x) * 4; c.save(); c.translate(e.x, y); c.rotate(Math.sin(tt * 2 + e.x) * 0.2);
          disc(c, 0, 0, 27, 'rgba(255,227,107,0.28)'); c.fillStyle = '#ffb81f'; c.beginPath(); c.roundRect(-16, -16, 32, 32, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke();
          poly(c, [0, -9, 9, 0, 0, 9, -9, 0], '#fff'); c.restore();
        }
      }
      function drawGround(T, th, e, ybot) {
        const slope = e.t === 14, x0 = e.x, x1 = e.x + e.w, y0 = e.y, y1 = slope ? e.y2 : e.y, bot = slope ? ybot + 10 : Math.min(y0 + e.h, ybot + 10);
        poly(c, [x0, y0, x1, y1, x1, bot, x0, bot], ground(T.th));
        poly(c, [x0, y0 + 130, x1, y1 + 130, x1, Math.max(y1 + 130, bot), x0, Math.max(y0 + 130, bot)], 'rgba(0,0,0,0.3)');
        poly(c, [x0, y0 + 300, x1, y1 + 300, x1, Math.max(y1 + 300, bot), x0, Math.max(y0 + 300, bot)], 'rgba(0,0,0,0.3)');
        if (!slope) { box(c, x1 - 6, y0, 6, bot - y0, 'rgba(0,0,0,0.3)'); box(c, x0, y0, 3, bot - y0, 'rgba(255,255,255,0.2)'); }
        poly(c, [x0 - 1, y0, x1 + 1, y1, x1 + 1, y1 + 10, x0 - 1, y0 + 10], th.top);
        line(c, x0, y0 + 1, x1, y1 + 1, 'rgba(255,255,255,0.5)', 2); line(c, x0, y0 + 11.5, x1, y1 + 11.5, 'rgba(0,0,0,0.32)', 3);
        if (slope && y1 > y0) for (let x = x0 + 60; x < x1 - 40; x += 90) { const y = y0 + (y1 - y0) * (x - x0) / e.w, k = (y1 - y0) / e.w; line(c, x, y + 24, x + 14, y + 34 + k * 14, th.acc, 4); line(c, x + 14, y + 34 + k * 14, x - 4, y + 38 - k * 4, th.acc, 4); }
        if (!slope && e.h < 500) { c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 3; c.strokeRect(x0 + 1.5, y0 + 1.5, e.w - 3, e.h - 3); if (e.h > 150) for (let y = y0 + 40; y < y0 + e.h - 20; y += 46) { line(c, x0 + 6, y + 14, x0 + 18, y, th.acc, 4); line(c, x0 + 18, y, x0 + 30, y + 14, th.acc, 4); } }
      }

      const pos = (i, tI) => {
        const a = sa.P[i], b = sb.P[i], p = Math.abs(b.x - a.x) > 300 ? [b.x, b.y] : [lerp(a.x, b.x, tI), lerp(a.y, b.y, tI)], q = pred[i];
        if (q) { const tau = (performance.now() - q.t) / 1000; if (tau > 0.5 || cur.P[i].de) pred[i] = null; else p[1] = Math.min(p[1], q.y - Math.max(0, JV * tau - G * tau * tau / 2)); }
        return p;
      };
      // what my own runner looks like right now: my buttons count before the host answers
      const shown = (i) => {
        const P = cur.P[i], q = pred[i];
        if (q && P.g) return Object.assign({}, P, { g: 0, v: -JV + G * (performance.now() - q.t) / 1000 });
        if (inp[i].d && P.g && !P.sl) return Object.assign({}, P, { sl: 1 });
        return P;
      };
      const ORD = ['1st', '2nd', '3rd', '4th'];
      function view(vx, vy, vw, vh, foc, ci, dt, tI, tt, now) {
        const T = gen(cur.tr), th = TH[T.th], F = cur.P[foc], fp = pos(foc, tI), t = now / 1000;
        const fast = clamp((F.u - vT(F.x, cur.tr) + 20) / 260, 0, 1);
        let cam = cams[ci]; if (!cam || cam.tr !== cur.tr || Math.abs(cam.x - fp[0]) > 600) cam = cams[ci] = { x: fp[0], y: fp[1], z: 1, tr: cur.tr };
        cam.z += (1 - fast * 0.2 - (F.gp || F.zp ? 0.1 : 0) - cam.z) * Math.min(1, dt * 2.5);
        const s = Math.max(0.2, Math.min(vw / 530, vh / 380)) * cam.z;
        cam.x += (fp[0] + clamp(F.u, 0, 900) * 0.09 - cam.x) * Math.min(1, dt * 12); cam.y += (fp[1] - cam.y) * Math.min(1, dt * 5);
        cam.y = clamp(cam.y, fp[1] - vh * 0.2 / s, fp[1] + vh * 0.2 / s);
        const left = cam.x - vw * (vw < vh ? 0.22 : 0.3) / s, top = cam.y - vh * (vw < vh ? 0.65 : 0.62) / s;
        c.save(); c.beginPath(); c.rect(vx, vy, vw, vh); c.clip();
        scenery(vx, vy, vw, vh, left, cam.y, T);
        c.save(); c.translate(vx - left * s + (Math.random() - 0.5) * shake, vy - top * s + (Math.random() - 0.5) * shake); c.scale(s, s);
        const rx0 = left - 60, rx1 = left + vw / s + 60, ybot = top + vh / s + 20;
        const seen = {}, rest = [];
        for (let q = Math.max(0, Math.floor(rx0 / CELL)); q <= Math.floor(rx1 / CELL); q++) for (const idx of T.cells[q] || NONE) {
          if (seen[idx]) continue; seen[idx] = 1; const e = T.E[idx];
          if (e.t === 0 || e.t === 14) drawGround(T, th, e, ybot); else rest.push(idx);
        }
        for (const idx of rest) drawWorld(T, th, idx, T.E[idx], tt, left, top, ybot, foc);
        for (let i = 1; i < T.cps.length; i++) {
          const q = T.cps[i]; if (q[0] < rx0 || q[0] > rx1) continue;
          box(c, q[0] - 2, q[1] - 90, 4, 90, '#e4e9f6'); poly(c, [q[0] + 2, q[1] - 90, q[0] + 38, q[1] - 78, q[0] + 2, q[1] - 64], F.cp >= i ? '#4dffa0' : '#8791ad');
        }
        if (T.fx > rx0 - 100 && T.fx < rx1 + 100) {
          const fy = T.fy;
          box(c, T.fx - 46, fy - 170, 9, 170, '#e8ecf8'); box(c, T.fx + 37, fy - 170, 9, 170, '#e8ecf8');
          for (let yy = 0; yy < 3; yy++) for (let xx = 0; xx < 12; xx++) box(c, T.fx - 54 + xx * 9, fy - 196 + yy * 9, 9, 9, (xx + yy) & 1 ? '#111' : '#fff');
          for (let yy = 0; yy < 2; yy++) for (let xx = 0; xx < 8; xx++) box(c, T.fx - 32 + xx * 8, fy + yy * 8, 8, 8, (xx + yy) & 1 ? '#111' : '#fff');
        }
        for (const m of cur.mn) { icon(c, 3, m[0], m[1] - 11, 14); if (Math.sin(tt * 12) > 0) disc(c, m[0], m[1] - 11, 4, '#ff3b30'); }
        // rivals first, then the one this camera follows
        const n = cur.P.length;
        for (let k = 0; k < n; k++) {
          const i = (k + foc + 1) % n, P = cur.P[i]; if (P.de) continue;
          const pp = pos(i, tI), isF = i === foc;
          if (pp[0] < rx0 - 80 || pp[0] > rx1 + 80) continue;
          if (ci === 0 && P.g && Math.abs(P.u) > 150 && Math.random() < dt * (P.sl ? 45 : 16)) spawn(pp[0] - 10, pp[1] - 2, 1, P.sl ? 'rgba(255,214,120,0.9)' : 'rgba(230,224,210,0.65)', P.sl ? 90 : 35, 30, P.sl ? 2 : 3.5);
          if (P.bo || P.u > 640) {
            const col = P.bo ? cols(i) : '#ffffff';
            const img = streak(col);
            for (let q = 0; q < 3; q++) { c.globalAlpha = 0.5 - q * 0.1; c.drawImage(img, pp[0] - 130, pp[1] - 17 - q * 15, 116, 6); }
            c.globalAlpha = 1;
          }
          if (P.zp) line(c, pp[0] - 6, pp[1] - 82, pp[0] + 6, pp[1] - 82, '#fff', 6);
          if (P.gp) { const a = T.E[P.gp - 1]; line(c, a.x, a.y, pp[0], pp[1] - 80, '#0a1428', 5); line(c, a.x, a.y, pp[0], pp[1] - 80, '#bdf8ff', 2.5); }
          figure(i, pp[0], pp[1], shown(i), ci === 0 ? dt : 0, t, isF || cur.race ? 1 : 0.5);
          if (!isF) { c.font = FONT(800, 13 / Math.max(s, 0.5)); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,0.6)'; const ty = pp[1] - 86 - i * 15; c.strokeText(nm(i).slice(0, 10), pp[0], ty); c.fillStyle = '#fff'; c.fillText(nm(i).slice(0, 10), pp[0], ty); }
          else if (n > 1) { poly(c, [pp[0] - 9, pp[1] - 96, pp[0] + 9, pp[1] - 96, pp[0], pp[1] - 83], '#fff'); }
        }
        if (cur.zl && cur.t - cur.zl[2] < 0.35) { // lightning from the attacker to the target
          const a = pos(cur.zl[0], tI), b = pos(cur.zl[1], tI); c.lineJoin = 'round';
          for (const [col, w] of [['#ffe36b', 8], ['#fff', 3]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(a[0], a[1] - 30); for (let q = 1; q < 6; q++) c.lineTo(lerp(a[0], b[0], q / 6), lerp(a[1], b[1], q / 6) - 30 + (hash(q + Math.floor(t * 30)) - 0.5) * 50); c.lineTo(b[0], b[1] - 30); c.stroke(); }
        }
        for (let i = parts.length - 1; i >= 0; i--) {
          const q = parts[i]; if (ci === 0) { q.l -= dt * 1.9; if (q.l <= 0) { parts.splice(i, 1); continue; } q.x += q.u * dt; q.y += q.v * dt; q.v += 400 * dt; }
          c.globalAlpha = Math.max(0, q.l); disc(c, q.x, q.y, q.r, q.col);
        }
        c.globalAlpha = 1; c.restore();
        // rushing air
        const wind = F.de ? 0 : clamp((F.u - 520) / 280, 0, 1);
        let L = lines[ci]; if (!L) L = lines[ci] = [];
        if (Math.random() < wind * dt * 45) L.push({ x: 1.1, y: Math.random(), l: 0.1 + Math.random() * 0.2 });
        for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; q.x -= dt * 3.2; if (q.x + q.l < 0) { L.splice(i, 1); continue; } c.globalAlpha = 0.5; line(c, vx + q.x * vw, vy + q.y * vh, vx + (q.x + q.l) * vw, vy + q.y * vh, '#fff', 2); }
        c.globalAlpha = 1;
        if (wind > 0.1) { c.globalAlpha = wind; c.drawImage(vignette(vw, vh), vx, vy, vw, vh); c.globalAlpha = 1; }
        hud(vx, vy, vw, vh, foc, T, F, dt);
        if (F.de) box(c, vx, vy, vw, vh, 'rgba(255,40,40,0.22)');
        c.restore();
      }
      const label = (text, x, y, size, col, align) => { c.font = FONT(900, size); c.textAlign = align || 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = Math.max(3, size * 0.2); c.strokeStyle = 'rgba(8,12,28,0.75)'; c.strokeText(text, x, y); c.fillStyle = col || '#fff'; c.fillText(text, x, y); };
      function hud(vx, vy, vw, vh, foc, T, F, dt) {
        const n = cur.P.length, fs = clamp(vh * 0.045, 13, 22), small = vh < 360;
        if (n > 1) {
          let place = 1; for (let i = 0; i < n; i++) if (i !== foc && (cur.P[i].fin ? !F.fin || cur.P[i].fin < F.fin : !F.fin && cur.P[i].x > F.x)) place++;
          label(ORD[place - 1], vx + 12, vy + 8 + fs, fs * 1.7, place === 1 ? '#ffe36b' : '#fff', 'left');
        }
        label(fmt(F.fin || cur.t), vx + vw - 12, vy + 8 + fs * 0.6, fs, '#fff', 'right');
        label(Math.round(Math.abs(F.u) / 18) + ' mph', vx + vw - 12, vy + 8 + fs * 1.9, fs * 0.85, F.u > 620 ? '#ffe36b' : '#cfe3ff', 'right');
        const bw = vw - 24, by = vy + 14 + fs * 2.7;
        box(c, vx + 12, by - 1, bw, 7, 'rgba(8,12,28,0.45)'); box(c, vx + 12, by + 1, bw, 3, 'rgba(255,255,255,0.35)'); box(c, vx + 12 + bw - 2, by - 5, 3, 15, '#fff');
        for (let k = 0; k < n; k++) { const i = (k + foc + 1) % n, x = vx + 12 + bw * clamp(cur.P[i].x / T.fx, 0, 1); disc(c, x, by + 2.5, i === foc ? 7 : 5, '#fff'); disc(c, x, by + 2.5, i === foc ? 5 : 3.5, cols(i)); }
        const coarse = matchMedia('(pointer: coarse)').matches, bh = Math.max(small ? 24 : 40, Math.min(58, vh * 0.085)), y = vy + vh - bh - 8;
        const human = me >= 0 ? foc === me : !(ctx.players[foc] && ctx.players[foc].bot);
        if (human) [[vx + 8, vw * 0.62 - 12, coarse ? 'JUMP' : 'JUMP  ' + (me < 0 ? KN[foc][0] : 'Space'), 'j'], [vx + vw * 0.62 + 4, vw * 0.38 - 12, coarse ? 'SLIDE' : 'SLIDE  ' + (me < 0 ? KN[foc][1] : 'Down'), 'd']].forEach((b) => {
          const held = inp[foc] && inp[foc][b[3]];
          c.fillStyle = held ? 'rgba(255,255,255,0.38)' : 'rgba(8,12,28,0.32)'; c.beginPath(); c.roundRect(b[0], y, b[1], bh, 14); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1.5; c.stroke();
          label(b[2], b[0] + b[1] / 2, y + bh / 2, Math.min(16, fs * 0.9));
        });
        itemBtn[foc] = null;
        if (F.it > 0 && human) {
          const r = small ? 22 : 36, x = vx + vw - r - 14, iy = y - r - 12;
          itemBtn[foc] = { x: x, y: iy, r: r };
          disc(c, x, iy, r + 4 + Math.sin(performance.now() / 120) * 2, '#ffe36b'); disc(c, x, iy, r, '#1b2442'); icon(c, F.it, x, iy, r * 0.62);
          label(ITEMS[F.it] + (coarse ? '' : '  (' + (me < 0 ? KN[foc][2] : 'E') + ')'), x + r, iy - r - 13, fs * 0.8, '#ffe36b', 'right');
        }
        if (me < 0 && cur.cd > 0 && !coarse) label(nm(foc).slice(0, 10) + ':  ' + KN[foc][0] + ' jump, ' + KN[foc][1] + ' slide, ' + KN[foc][2] + ' item', vx + vw / 2, vy + vh * 0.5, clamp(vh * 0.07, 13, 24), '#fff');
        for (let i = pops.length - 1; i >= 0; i--) {
          const q = pops[i]; if (q.p !== foc) continue; q.t += dt; if (q.t > 1.1) { pops.splice(i, 1); continue; }
          c.globalAlpha = clamp((1.1 - q.t) * 3, 0, 1); label(q.text, vx + vw / 2, vy + Math.max(by - vy + 22, vh * 0.2) - q.t * 14, fs * (1.15 + Math.max(0, 0.15 - q.t) * 3), q.col); c.globalAlpha = 1;
        }
      }
      const TIPS = {
        gap: 'Tap slide just before you land for a speed burst', hill: 'Slide down hills to pick up speed', fork: 'Jump to the high road. It is faster', tall: 'Hold jump to run up walls. Tap again to wall jump', tower: 'Run up, then tap jump again to wall jump', swing: 'Hold jump at a hook and let it carry you', beam: 'Slide under the low beams', saw: 'Jump the saws or slide under them', ball: 'Time the wrecking balls: over or under', crate: 'Watch for the red marks. Crates fall there', ramp: 'Ramps launch you. Land with a slide tap', boost: 'Chain boosts and landings to keep top speed', zip: 'Jump up to catch the wires', orb: 'Touch an orb in the air to jump again', lift: 'The ledges move. Time your jump', stones: 'Short hops: let go early'
      };
      let raf = 0, dead = false, lastT = performance.now();
      function frame(now) {
        if (dead) return; raf = requestAnimationFrame(frame);
        const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000)); lastT = now;
        c.setTransform(dpr, 0, 0, dpr, 0, 0); box(c, 0, 0, VW, VH, '#0b1020');
        if (!cur || pickBox) return;
        shake = Math.max(0, shake - dt * 24);
        const fr = sm.at(now); sa = fr.a.tr === cur.tr ? fr.a : cur; sb = fr.b.tr === cur.tr ? fr.b : cur;
        const tI = fr.t, tt = lerp(sa.t, sb.t, tI);
        if (me >= 0) view(0, 0, VW, VH, me, 0, dt, tI, tt, now);
        else { const n = cur.P.length, h = VH / n; for (let i = 0; i < n; i++) { view(0, i * h, VW, h, i, i, dt, tI, tt, now); if (i) box(c, 0, i * h - 1, VW, 2, '#000'); } }
        const T = gen(cur.tr), u = Math.min(VW, VH);
        if (cur.cd > 0 && !cur.hold && me < 0) label(String(Math.min(3, Math.ceil(cur.cd))), VW / 2, VH / 2, u * 0.16);
        else if (cur.cd > 0 && !cur.hold) {
          const nn = Math.min(3, Math.ceil(cur.cd)), sc = 1 + Math.max(0, 0.35 - (Math.ceil(cur.cd) - cur.cd)) * 1.2, best = (sv.get('best', {}) || {})[cur.tr];
          label(String(nn), VW / 2, VH * 0.3, u * 0.24 * sc);
          label(cur.tr + '. ' + T.name, VW / 2, VH * 0.7, u * 0.065);
          label((best ? 'Best ' + fmt(best) : 'No time yet') + '   Par ' + fmt(T.par), VW / 2, VH * 0.7 + u * 0.075, u * 0.04, '#cfe3ff');
          c.font = FONT(700, u * 0.038);
          const words = TIPS[T.key].split(' '), rows = ['']; for (const w of words) { const r = rows[rows.length - 1]; if (r && c.measureText(r + ' ' + w).width > VW - 40) rows.push(w); else rows[rows.length - 1] = r ? r + ' ' + w : w; }
          rows.forEach((r, i) => label(r, VW / 2, VH * 0.7 + u * (0.15 + i * 0.052), u * 0.038, '#ffe36b'));
        } else if (cur.t > 0 && cur.t < 0.7) { c.globalAlpha = clamp((0.7 - cur.t) * 3, 0, 1); label('GO', VW / 2, VH * 0.3, u * 0.22, '#8fffc0'); c.globalAlpha = 1; }
        if (bannerT > 0) { bannerT -= dt; c.globalAlpha = clamp(bannerT, 0, 1); label(banner, VW / 2, VH * 0.33, u * 0.055, '#ffe36b'); c.globalAlpha = 1; }
      }
      raf = requestAnimationFrame(frame);
      return {
        destroy() {
          dead = true; closePick(); cancelAnimationFrame(raf); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', onBlur);
          if (root.parentNode) root.parentNode.removeChild(root);
        }
      };
    }
  };
  game._gen = gen; game._step = step; game._bot = BOT; game._preview = preview; game._count = COUNT;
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
  watch: (s, prev, h) => { for (const e of s.ev) if (e[0] > (h.T.seen || 0)) { if (e[1] === 3) h.bump('fell', e[4], 1); if (e[1] === 11) h.bump('perfect', e[4], 1); } h.T.seen = s.en; s.P.forEach((p, i) => h.top('fast', i, Math.round(p.u / 18))); },
  stats: (s, r) => [['Track', s.tr], [r.my('time'), s.P[r.who].fin ? fmt(s.P[r.who].fin) : 'Not finished'], [r.my('falls'), r.of('fell', r.who)], [r.my('perfect landings'), r.of('perfect', r.who)], [r.my('top speed'), r.of('fast', r.who) + ' mph']]
});
})();
