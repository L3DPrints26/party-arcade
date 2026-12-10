(function () {
'use strict';
/* ---------------- rules ---------------- */
const CAP = 4;
// Levels are seeded shuffles. Every seed here was checked with solve() and ordered by how often careless play fails.
const SEEDS = /*SEEDS*/'rv rx rz s3 s8 sc sg sm sq st sv t0 t3 sk to ty u1 uj u2 u4 ud tn u3 ta tb uh te t8 tt u5 x0 x8 up w8 ux vt v7 vd um vu vz vi wm va w1 wr vm wk w7 vw vf ut w4 v2 uv x5 uz vx w6 vq z9 z6 z2 zd yb z3 ye yc xr zf xn z8 zc z4 yy y8 z0 xi yn yg zo ya zb y4 y1 za zp yd xt y7 12d 11a 10x 10k 105 11s 129 11c zy 10p 114 10b 120 10y 125 123 11u 10n 10z 101 112 117 107 10r 11p 10e 11t 124 zz 11k 14b 142 13l 130 14a 14o 14n 148 143 134 13w 12y 140 13h 12g 14v 145 12j 14i 12w 12x 13j 13a 12m 13m 13y 14y 144 14j 12v 16u 17i 165 167 16i 15s 16m 177 170 16q 15w 15p 17l 16a 17e 16o 15j 16g 17c 15z 17m 15l 16r 169 17p 15n 178 154 161 17f 1a1 185 19a 183 18r 19i 18h 19b 19o 17y 188 19t 189 195 19k 18b 19p 1a4 1ac 18j 19c 17s 18s 190 1a0 181 18k 18w 194 19s 1bt 1b8 1cl 1at 1bx 1c7 1ah 1b2 1as 1b5 1cd 1ag 1am 1bi 1c0 1ch 1aj 1ar 1aw 1b7 1bd 1bh 1br 1bv 1c1 1c5 1cb 1cm 1cp 1cv'/*END*/.split(' ').filter(Boolean).map(s => parseInt(s, 36));
// [number of levels, colors]
const PLAN = [[4, 3], [10, 4], [16, 5], [30, 6], [30, 7], [30, 8], [30, 9], [30, 10], [30, 11], [30, 12]];
const COUNT = PLAN.reduce((a, p) => a + p[0], 0);
function colorsOf(level) { let n = 0; for (const [len, c] of PLAN) if (level <= (n += len)) return c; return 12; }
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// tubes are arrays of color numbers, bottom first
function build(seed, colors) {
  const rng = rngFrom(seed), units = [];
  for (let c = 0; c < colors; c++) for (let i = 0; i < CAP; i++) units.push(c);
  for (let i = units.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; [units[i], units[j]] = [units[j], units[i]]; }
  const tubes = [];
  for (let c = 0; c < colors; c++) tubes.push(units.slice(c * CAP, c * CAP + CAP));
  tubes.push([], []);
  return tubes;
}
const makeLevel = level => ({ level, colors: colorsOf(level), tubes: build(SEEDS[level - 1] || level, colorsOf(level)) });
const topRun = t => { let n = 0; while (n < t.length && t[t.length - 1 - n] === t[t.length - 1]) n++; return n; };
const isDone = t => t.length === CAP && topRun(t) === CAP;
const solved = tubes => tubes.every(t => !t.length || isDone(t));
// how many units would move, 0 when the pour is not allowed
function canPour(tubes, a, b) {
  const s = tubes[a], d = tubes[b];
  if (a === b || !s || !d || !s.length || d.length >= CAP) return 0;
  if (d.length && d[d.length - 1] !== s[s.length - 1]) return 0;
  return Math.min(topRun(s), CAP - d.length);
}
function pour(tubes, a, b) {
  const n = canPour(tubes, a, b);
  for (let i = 0; i < n; i++) tubes[b].push(tubes[a].pop());
  return n;
}
// moves worth trying: skips pours that change nothing
function moves(tubes) {
  const out = [];
  for (let a = 0; a < tubes.length; a++) {
    const s = tubes[a];
    if (!s.length || isDone(s)) continue;
    const run = topRun(s);
    let usedEmpty = false;
    for (let b = 0; b < tubes.length; b++) {
      const n = canPour(tubes, a, b);
      if (!n) continue;
      const d = tubes[b];
      if (!d.length) { if (usedEmpty || run === s.length) continue; usedEmpty = true; }
      out.push([a, b, (d.length ? 10 : 0) + (n === run ? 5 : 0) + (d.length + n === CAP ? 3 : 0)]);
    }
  }
  return out.sort((x, y) => y[2] - x[2]);
}
// depth first search with a memory of positions already tried. Returns a list of [from, to] or null.
function solve(start, limit) {
  const tubes = start.map(t => t.slice()), seen = new Set(), path = [];
  let nodes = limit || 200000;
  const key = () => tubes.map(t => t.map(c => String.fromCharCode(97 + c)).join('')).sort().join(',');
  const go = () => {
    if (solved(tubes)) return true;
    const k = key();
    if (seen.has(k) || --nodes < 0) return false;
    seen.add(k);
    for (const [a, b] of moves(tubes)) {
      const n = pour(tubes, a, b);
      path.push([a, b]);
      if (go()) return true;
      path.pop();
      for (let i = 0; i < n; i++) tubes[a].push(tubes[b].pop());
    }
    return false;
  };
  return go() ? path : null;
}

/* ---------------- UI ---------------- */
const PAL = ['#c4503e', '#3566b0', '#ecc94b', '#2f7a4a', '#7d55a6', '#e08a2e', '#7cc0d8', '#e493ae', '#9dbb45', '#8c5a3c', '#a6a29a', '#26305c'];
const PACKS = ['3 to 5 colors', '6 colors', '7 colors', '8 colors', '9 colors', '10 colors', '11 colors', '12 colors'];
const CSS = `
.g-water-sort{position:absolute;inset:0;background:#faf8f3;color:#1a1a1a;--bg:#faf8f3;--surface:#fff;--surface-2:#fff;--surface-3:#e8e3d7;--line:#d9d4c8;--text:#1a1a1a;--muted:#6f6b63;--faint:#9a958b;--accent:#1a1a1a;--on-accent:#faf8f3;--display:Georgia,"Times New Roman",serif}
.g-water-sort .pane{position:absolute;inset:0}
.g-water-sort .btn{background:transparent;color:#1a1a1a;box-shadow:inset 0 0 0 1.5px #1a1a1a;border-radius:999px;min-height:42px}
.g-water-sort .btn.primary{background:#1a1a1a;color:#faf8f3}
.g-water-sort .ls-title,.g-water-sort .ls-tab b,.g-water-sort .rp-bar-t b,.g-water-sort .rp-card h3,.g-water-sort .howto-card h3{font-stretch:normal}
.g-water-sort .ls-tab b{font-size:15px}
.g-water-sort .lv{min-height:56px;border-radius:6px;background:#fff;box-shadow:inset 0 0 0 1px #d9d4c8}
.g-water-sort .lv.done{background:#ebe6d9}
.g-water-sort .lv.cur{box-shadow:inset 0 0 0 2px #1a1a1a}
.g-water-sort .lv-c{font-size:20px}
.g-water-sort .rp-bar{border-top:1.5px solid #1a1a1a;border-radius:0}
.g-water-sort .howto-card{border:1.5px solid #1a1a1a;border-radius:10px}
.g-water-sort canvas{cursor:pointer}
`;
const ease = t => 1 - Math.pow(1 - t, 3);

function mount(el, ctx) {
  const A = window.Arcade, K = A.kit, col = K.colors, O = ctx.opts || {};
  const mk = (cls) => { const e = document.createElement('div'); e.className = cls; el.append(e); return e; };
  const root = mk('g-water-sort'), mapPane = document.createElement('div'), playPane = document.createElement('div');
  mapPane.className = playPane.className = 'pane'; root.append(mapPane, playPane); playPane.hidden = true;
  const kit = K.frame(playPane);
  let level = 0, tubes = [], history = [], extra = false, pours = 0, undos = 0, sel = -1, selT = 0, anim = null, shake = null, caps = {}, raf = 0, alive = true, done = false, report = null, timer = 0, began = 0, cursor = -1, slots = [];

  const ls = A.ui.levelSelect(mapPane, { count: COUNT, pack: 30, packs: PACKS, save: ctx.save, title: 'Water Sort', onPick: l => start(l) });

  function persist() { if (level && !done) ctx.save.set('play', { level, tubes, history, extra, pours, undos }); }
  function ui() {
    kit.stats([['Level', level], ['Pours', pours]]);
    const stuck = !done && !moves(tubes).length;
    kit.note(stuck ? (extra ? 'No moves left. Undo or restart.' : (O.extra === false ? 'No moves left. Undo or restart.' : 'No moves left. Undo or add a tube.')) : '');
    if (done) return;
    kit.buttons([
      { label: 'Levels', onClick: leave },
      { label: 'Undo', disabled: !history.length, onClick: undo }
    ].concat(O.extra === false && !extra ? [] : [{ label: 'Add tube', disabled: extra, onClick: addTube }], [{ label: 'Restart', onClick: () => start(level, true) }]));
  }
  function closeReport() { clearTimeout(timer); if (report) { report.close(); report = null; } kit.root.style.bottom = ''; }
  function start(l, fresh) {
    closeReport();
    level = l; done = false; sel = -1; anim = shake = null; caps = {}; cursor = -1;
    const saved = ctx.save.get('play', null);
    if (!fresh && saved && saved.level === l) ({ tubes, history, extra, pours, undos } = saved);
    else { tubes = makeLevel(l).tubes; history = []; extra = false; pours = 0; undos = 0; }
    began = Date.now();
    mapPane.hidden = true; playPane.hidden = false;
    ui(); persist(); how(); kick();
  }
  function leave() { closeReport(); persist(); level = 0; playPane.hidden = true; mapPane.hidden = false; ls.refresh(); }
  let help = null;
  function how() { if (!help) help = A.ui.howTo(playPane, { key: 'water-sort', title: 'How to play', steps: ['Tap a tube, then tap another to pour the top color into it.', 'You can only pour onto the same color, or into an empty tube.', 'Finish when every color has its own tube. You get one extra tube per level if you need it.'] }); }
  function undo() {
    if (done || !history.length) return;
    const [a, b, n] = history.pop();
    for (let i = 0; i < n; i++) tubes[a].push(tubes[b].pop());
    undos++; pours = Math.max(0, pours - 1); sel = -1; anim = null; caps = {};
    ui(); persist(); kick();
  }
  function addTube() { if (done || extra) return; extra = true; tubes.push([]); sel = -1; anim = null; ui(); persist(); kick(); }

  function tapTube(i) {
    if (done || i < 0) return;
    const now = performance.now();
    anim = null;                       // a fast player never waits for the last pour
    if (sel < 0) {
      if (!tubes[i].length || isDone(tubes[i])) return;
      sel = i; selT = now; ctx.sfx('tap');
    } else if (sel === i) { sel = -1; ctx.sfx('tap'); }
    else {
      const a = sel, n = canPour(tubes, a, i);
      if (n) {
        const color = tubes[a][tubes[a].length - 1];
        pour(tubes, a, i); history.push([a, i, n]); pours++; sel = -1;
        anim = { a, b: i, n, color, t: now };
        ctx.sfx('flip');
        if (isDone(tubes[i])) { caps[i] = now + 240; setTimeout(() => alive && ctx.sfx('good'), 240); }
        ui(); persist();
        if (solved(tubes)) finish();
      } else if (tubes[i].length && !isDone(tubes[i])) { sel = i; selT = now; ctx.sfx('tap'); }
      else { shake = { i: a, t: now }; sel = -1; ctx.sfx('bad'); }
    }
    kick();
  }
  function finish() {
    done = true; ctx.save.set('play', null); kit.note('');
    ls.complete(level, extra ? 2 : 3);
    const secs = Math.round((Date.now() - began) / 1000), L = level;
    timer = setTimeout(() => {
      if (!alive || level !== L) return;
      ctx.sfx('win'); kit.buttons([]);
      report = A.ui.report(playPane, {
        title: 'Level ' + L + ' sorted', sub: pours + ' pours' + (extra ? ', with the extra tube' : ''),
        stats: [['Pours', pours], ['Time', Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0')], ['Undos', undos]],
        buttons: (L < COUNT ? [{ label: 'Next level', primary: true, onClick: () => start(L + 1, true) }] : []).concat([{ label: 'Levels', onClick: leave }])
      });
      requestAnimationFrame(() => { if (report && report.el) kit.root.style.bottom = report.el.offsetHeight + 'px'; });
    }, 520);
  }

  /* drawing */
  function layout(w, h) {
    const n = tubes.length;
    let best = null;
    for (let rows = 1; rows <= 3; rows++) {
      const per = Math.ceil(n / rows), slot = w / per, rowH = h / rows;
      // tube height is about 3.9 widths, plus room to lift it
      const tw = Math.min(slot * .72, (rowH - 8) / 4.7, 54);
      if (!best || tw > best.tw + .5) best = { rows, per, tw };
    }
    const { rows, per, tw } = best, th = tw * 3.6, slot = Math.min(w / per, tw * 1.7), rowH = th + tw * 1.15;
    const y0 = (h - rows * rowH) / 2 + tw * .85;
    slots = [];
    for (let i = 0; i < n; i++) {
      const r = (i / per) | 0, inRow = Math.min(per, n - r * per), x0 = (w - inRow * slot) / 2;
      slots.push({ x: x0 + (i % per) * slot + (slot - tw) / 2, y: y0 + r * rowH, w: tw, h: th, hx: x0 + (i % per) * slot, hw: slot, hy: y0 + r * rowH - tw * .8, hh: rowH });
    }
  }
  function outline(g, x, y, w, h) {
    const r = w * .46;
    g.beginPath();
    g.moveTo(x, y); g.lineTo(x, y + h - r);
    g.arcTo(x, y + h, x + r, y + h, r); g.lineTo(x + w - r, y + h);
    g.arcTo(x + w, y + h, x + w, y + h - r, r); g.lineTo(x + w, y);
  }
  // units: color per layer, the top layer may be partly full
  function tube(g, x, y, w, h, units, partial) {
    const unit = (h - w * .35) / CAP, pad = 3;
    g.fillStyle = col.tile; outline(g, x, y, w, h); g.fill();
    g.save(); outline(g, x + pad, y, w - pad * 2, h - pad); g.clip();
    let level0 = y + h - pad;
    // one rectangle per band of color, so there are no seams inside it
    let band = 0;
    units.forEach((c, i) => {
      band += unit * Math.max(0, partial && i >= partial.from ? partial.amount(i - partial.from) : 1);
      if (i + 1 < units.length && units[i + 1] === c) return;
      if (band > 0) { g.fillStyle = PAL[c]; g.fillRect(x, level0 - band, w, band + (level0 > y + h - pad - 1 ? pad + 1 : 0)); }
      level0 -= band; band = 0;
    });
    g.restore();
    g.strokeStyle = col.ink; g.lineWidth = 1.5; outline(g, x, y, w, h); g.stroke();
    g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x + w + 3, y); g.stroke();
  }
  function draw(g, w, h) {
    if (!tubes.length) return;
    layout(w, h);
    const now = performance.now();
    g.clearRect(0, 0, w, h);
    const q = anim ? Math.min(1, (now - anim.t) / 300) : 1;
    const flow = anim ? Math.max(0, Math.min(1, (q - .3) / .45)) : 1;
    const cap = (i, x, y, s) => {
      const k = caps[i] ? ease(Math.max(0, Math.min(1, (now - caps[i]) / 130))) : 1;
      if (k > 0) { g.fillStyle = col.ink; g.beginPath(); g.roundRect(x - 3, y - s.w * .22 - (1 - k) * 10, s.w + 6, s.w * .22, 3); g.fill(); }
    };
    tubes.forEach((t, i) => {
      const s = slots[i];
      let x = s.x, y = s.y, partial = null;
      if (O.targets !== false && sel >= 0 && sel !== i && !anim && canPour(tubes, sel, i)) { g.fillStyle = col.ink; g.beginPath(); g.arc(x + s.w / 2, s.y + s.h + 10, 3.5, 0, 7); g.fill(); }
      if (cursor === i) { g.fillStyle = col.ink; g.fillRect(x + s.w * .2, s.y + s.h + 7, s.w * .6, 3); }
      if (anim && i === anim.a) return;               // drawn last, on top of the others
      if (sel === i) y -= s.w * .45 * ease(Math.min(1, (now - selT) / 100));
      if (shake && shake.i === i) x += Math.sin((now - shake.t) / 22) * 5 * Math.max(0, 1 - (now - shake.t) / 200);
      if (anim && i === anim.b) partial = { from: t.length - anim.n, amount: k => Math.max(0, Math.min(1, flow * anim.n - k)) };
      tube(g, x, y, s.w, s.h, t, partial);
      if (isDone(t) && !(anim && anim.b === i && q < .8)) cap(i, x, y, s);
    });
    if (!anim) return;
    // the poured tube moves over to the other one, tips, and goes back
    const a = slots[anim.a], b = slots[anim.b], t = tubes[anim.a];
    const dir = Math.abs(b.x - a.x) < 1 ? (a.x < w / 2 ? -1 : 1) : Math.sign(b.x - a.x);
    const lip = dir > 0 ? a.w : 0;
    const m = q < .3 ? ease(q / .3) : q > .75 ? 1 - ease((q - .75) / .25) : 1;
    const sx = a.x + lip, sy = a.y - a.w * .45, tx = b.x + b.w / 2 - dir * b.w * .1, ty = b.y - b.w * .04;
    const px = sx + (tx - sx) * m, py = sy + (ty - sy) * m;
    if (flow > 0 && flow < 1) {
      const fill = b.y + b.h - 3 - (tubes[anim.b].length - anim.n + flow * anim.n) * (b.h - b.w * .35) / CAP;
      g.fillStyle = PAL[anim.color]; g.fillRect(px + dir * 1 - b.w * .07, py, b.w * .14, Math.max(0, fill - py));
    }
    g.save(); g.translate(px, py); g.rotate(dir * .95 * m);
    tube(g, -lip, 0, a.w, a.h, t.concat(Array(anim.n).fill(anim.color)), { from: t.length, amount: k => Math.max(0, Math.min(1, (1 - flow) * anim.n - k)) });
    g.restore();
  }
  const cv = K.canvas(kit.stage, draw);
  function frame() {
    raf = 0;
    const now = performance.now();
    if (anim && now - anim.t >= 300) anim = null;
    if (shake && now - shake.t >= 200) shake = null;
    cv.redraw();
    if (anim || shake || (sel >= 0 && now - selT < 110) || Object.values(caps).some(t => now - t < 140)) kick();
  }
  function kick() { if (!raf && alive) raf = requestAnimationFrame(frame); }
  cv.el.addEventListener('pointerdown', e => {
    e.preventDefault();
    const p = cv.point(e);
    cursor = -1;
    tapTube(slots.findIndex(s => p.x >= s.hx && p.x < s.hx + s.hw && p.y >= s.hy && p.y < s.hy + s.hh));
  });
  const unkey = K.keys((k, down) => {
    if (!down || !level) return;
    const n = tubes.length;
    if (k === 'ArrowRight') cursor = (cursor + 1) % n;
    else if (k === 'ArrowLeft') cursor = (cursor + n - 1 + (cursor < 0)) % n;
    else if ((k === 'Enter' || k === ' ') && cursor >= 0) tapTube(cursor);
    else if (k >= '1' && k <= '9') tapTube(+k - 1 < n ? +k - 1 : -1);
    else if (k === 'u' || k === 'z' || k === 'Backspace') undo();
    else if (k === 'r') start(level, true);
    kick();
  });
  return { destroy() { alive = false; cancelAnimationFrame(raf); clearTimeout(timer); unkey(); cv.destroy(); help && help.close(); ls.destroy(); root.remove(); } };
}

const SPEC = {
  id: 'water-sort', title: 'Water Sort', tagline: 'Pour until each tube is one color', cat: 'puzzle', kind: 'solo',
  how: 'Tap a tube, then another, to pour the top color onto a matching color or into an empty tube. Sort every color. 240 levels.',
  colors: ['#2f8c88', '#154240'], players: { min: 1, max: 1 }, modes: [],
  cover() {
    let t = '';
    [[0, 2, 1, 0], [1, 1, 3, 2], [3, 3], [2, 0, 4, 4]].forEach((tube, i) => {
      const x = 66 + i * 104;
      tube.forEach((c, k) => { t += `<rect x="${x}" y="${356 - k * 62}" width="68" height="62" fill="${PAL[c]}"/>`; });
      t += `<path d="M${x} 130V418H${x + 68}V130" fill="none" stroke="#1a1a1a" stroke-width="7"/>`;
    });
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}</svg>`;
  },
  options: [
    { id: 'targets', label: 'Show where I can pour', hint: 'Marks tubes that can take the color you picked up.', type: 'toggle', default: true },
    { id: 'extra', label: 'Extra tube button', hint: 'Lets you add one empty tube when you are stuck. Using it costs a star.', type: 'toggle', default: true }
  ],
  mount
};
SPEC.logic = { CAP, COUNT, PLAN, SEEDS, colorsOf, build, makeLevel, topRun, isDone, solved, canPour, pour, moves, solve, rngFrom };
if (typeof document !== 'undefined') Arcade.css(CSS);
Arcade.register(SPEC);
})();
