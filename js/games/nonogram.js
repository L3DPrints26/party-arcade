(function () {
'use strict';
/* ---------------- pictures ---------------- */
// Hand drawn. Every one is checked to be solvable one row or column at a time, so no guessing is ever needed.
const PICS = /*PICS*/`
Letter A|.###./##.##/#####/##.##/##.##
Mushroom|.###./#####/#####/.###./.###.
Ghost|.###./#.#.#/#####/#####/#.#.#
Crown|#.#.#/#####/#####/#####/.....
House|..#../.###./#####/##.##/##.##
Hourglass|#####/.###./..#../.###./#####
Flag|#####/####./#####/#..../#....
Smile|##.##/##.##/...../#...#/#####
Invader|.###./#.#.#/#####/.#.#./#...#
Tree|..#../.###./#####/..#../.###.
Fish|...../#.##./#####/#.##./.....
Plus|..#../..#../#####/..#../..#..
Heart|.#.#./#####/#####/.###./..#..
Cup|...../####./#####/####./.##..
Boat|.##../.###./.#.../#####/.###.
Umbrella|.###./#####/..#../#.#../###..
Anchor|.###./..#../#.#.#/#.#.#/.###.
Lamp|.###./#####/..#../..#../.###.
Bell|..#../.###./.###./#####/..#..
Diamond|..#../.###./#####/.###./..#..
Chair|#..../#..../#####/#...#/#...#
Candle|..#../.##../..#../.###./.###.
Arrow|..#../.###./#.#.#/..#../..#..
Note|..###/..#.#/..#../###../###..
Key|.##../#..#./.##../..#../..##.
Crown|........../#...##...#/##..##..##/###.##.###/##########/###.##.###/##########/........../##########/##########
Burger|..######../.##.##.##./##########/........../##########/#.#.#.#.#./##########/........../##########/.########.
Hat|........../...####.../..######../..######../..######../..#....#../..######../##########/##########/..........
Glasses|........../........../#........#/##########/#..####..#/#..#..#..#/#..#..#..#/####..####/........../..........
Pig|.##....##./.########./##########/##.####.##/##########/###....###/##.#..#.##/###....###/.########./..######..
Apple|.....##.../....##..../..##.###../.#########/##########/##########/##########/##########/.########./..###.##..
Teapot|....##..../..######../...####.../..######.#/.########./##########/#.########/.#########/..######../.########.
Shirt|.###..###./##########/##########/###.##.###/..######../..######../..##.###../..######../..######../..######..
Train|##...####./##....##../##....##../######.###/#....#####/#....#####/##########/##########/.##.##.##./.##.##.##.
Skull|..######../.########./##########/#..####..#/#..####..#/##########/.###..###./..######../..#.##.#../..#.##.#..
Padlock|...####.../..##..##../..#....#../..#....#../##########/##########/####..####/####..####/####..####/##########
Gift|.##....##./#..#..#..#/.##.##.##./##########/##########/.###..###./.###..###./.###..###./.###..###./.########.
Drum|##......##/.##....##./..##..##../..######../##########/#.######.#/#.#.##.#.#/##.####.##/##########/..######..
Cat|#......#../##....##../########../##.##.##../########../###..###../########.#/..####...#/.######..#/##########
Truck|........../######..../######..../######.##./######.#.#/######.###/##########/##########/.##....##./.##....##.
Trophy|##########/#.######.#/#.######.#/##.####.##/.########./...####.../....##..../....##..../..######../.########.
Frog|.##....##./#..#..#..#/#.##..##.#/##########/##########/#........#/##......##/.########./##.####.##/###.##.###
Owl|##......##/###....###/##########/#..####..#/#.#.##.#.#/#..#..#..#/##########/#.#.#.#.##/.########./..##..##..
Snail|........../..####..../.######.../###..###../##.##.##.#/##.#..##.#/###.#####./.####..###/..########/##########
Butterfly|.#......#./..#....#../###.##.###/##########/##.####.##/####..####/.########./.###..###./###....###/##......##
Pumpkin|.....##.../....##..../.###.####./##########/##.####.##/#...##...#/##########/#.#....#.#/##..##..##/.########.
Boot|.#####..../.#...#..../.#####..../.#####..../.##.##..../.#####..../.########./##########/##########/##.##..###
Whale|...#.#..../....#...../....#...../..#####..#/.#######.#/##########/##.#######/##########/.########./..#####...
Coffee|..#..#..../.#..#...../..#..#..../........../########../##########/########.#/##########/.######.../##########
Rabbit|..##..##../..##..##../..##..##../..######../.########./.#.####.#./.########./..###.##../.##....##./.########.
Cup cake|....##..../....##..../...####.../..######../.###.####./##########/##########/.#.#.#.##./.##.#.#.#./..######..
Camera|........../..####..../##########/###....###/##..##..##/##.####.##/##..##..##/###....###/##########/..........
Bike|........../......###./.###...#../..#######./...##..#../.####.####/##.###.#.#/#..#####.#/##.##.##.#/.###...###
Turtle|........../...####.../..#.##.#../.##.##.##./.########./##########/##.##.##.#/.########./..##..##../..........
Rocket|....##..../...####.../...#..#.../...#..#.../...####.../..######../.########./##########/##.#..#.##/##..##..##
Controller|........../........../.########./##.####.##/#...##.#.#/##.####.##/##########/###....###/##......##/..........
Sailboat|....#...../....##..../...###..../..####..../.#####..../######..../....#...../##########/.########./..######..
Envelope|........../##########/###....###/#.##..##.#/#..####..#/#...##...#/#........#/##########/........../..........
Lighthouse|....##..../###.##.###/...####.../....##..../...####.../...#..#.../...####.../..#....#../..######../##########
Magnet|..######../.########./###....###/##......##/##......##/##......##/##......##/........../##......##/##......##
Music|...#######/...#######/...#.....#/...#.....#/...#.....#/...#.....#/.###...###/####..####/###...###./..........
Key|........../.###....../##.##...../#...######/#...######/##.##..#.#/.###...#.#/........../........../..........
Fox|##......##/###....###/####..####/##########/##.####.##/##.####.##/..######../.#.####.#./..##..##../....##....
Sock|..#####.../..#...#.../..#####.../..#####.../..#####.../..######../..#######./.#########/.########./..#####...
Bird|......###./.....##.##/.....#####/#....####./##..####../##########/.########./..######../....#..#../...##.##..
Car|........../........../...#####../..##..#.#./.###..#..#/##########/##########/##########/.###..###./..#....#..
Mouse|.##....##./####..####/####..####/.########./..#.##.#../..######../.###..###./..##..##../...####.../..........
Ice cream|...####.../..######../.########./.########./##########/.#.#.#.#../..#.#.#.../..##.##.../...#.#..../....#.....
Pine|....##..../...####.../..######../...####.../..######../.########./..######../##########/....##..../....##....
Cactus|....##..../....##..../.#..##..../##..##..#./##..##..##/##..##..##/######..##/.#########/....##..../..######..
Pizza|##########/##########/.#..####../.#..##..#./..####..#./..##.###../...#..#.../...####.../....##..../....#.....
Balloon|..####..../.######.../###.####../##.#####../########../.######.../..####..../...##...../....##..../...##.....
Hourglass|##########/.#......#./.#.####.#./..#.##.#../...#..#.../...#..#.../..#....#../.#..##..#./.#.####.#./##########
Flower|...###..../..#####.../.###.###../.##...##../.###.###../..#####.../...###..../....#.###./.##.####../..#####...
Plane|....##..../....##..../....##..../...####.../..######../##########/###.##.###/....##..../..######../..#....#..
Light bulb|...####.../..######../.###..###./.##....##./.###..###./..##..##../...####.../...#..#.../...####.../....##....
Hammer|..######../.########./##########/##..##..##/....##..../....##..../....##..../....##..../....##..../....##....
Penguin|...####.../..######../.##.##.##./.###..###./.#......#./##......##/##......##/.#......#./..######../.###..###.
Cherry|......###./....###.../...##.#.../..#...#.../..#...#.../.###..#.../#####.###./#####.####/.###.#####/......###.
Carrot|.......##./.....#.##./......##../....######/...#####.#/..##.###../..####.#../.###.##.../####....../##........
Banana|......##../......##../.......##./......###./......####/.....####./....#####./..######../#######.../.####.....
Duck|...####.../..##.##.../..######../#######.../..#####.../...###..../..#######./.#########/.########./..######..
Moon|...####.../..###...../.###....#./###......./###......./###......./###.....##/.###...###/..#######./...####...
Guitar|........##/.......###/......###./.....##.../..#.##..../.#####..../##..###.../##..####../######..../.####.....
Scissors|##......##/.##....##./..##..##../...####.../....##..../...####.../.###..###./##.#..#.##/#..#..#..#/.##....##.
Birthday cake|...#...#...#.../..##..##..##.../..#...#...#..../..##..##..##.../..##..##..##.../.############../.############../.#..##..##..#../.#..##..##..#../.############../##############./##############./#.##.##.##.###./##############./###############
Ladybug|..###.....###../....#.....#..../.....#####...../....#######..../...#########.../..####.#.####../.######.######./##..###.###..##/##..###.###..##/#######.#######/#######.#######/###..##.##..###/.##..##.##..##./..#####.#####../....###.###....
Mushroom|.....#####...../...#########.../..####..#####../.####....#####./.#####..######./###############/##..######..###/#....####....##/##..######..###/###############/....#######..../....##.#.##..../....##.#.##..../....#######..../.....#####.....
Spider|.......#......./.......#......./.......#......./.....#####...../.###########.#./##.#########.##/#.###.###.###.#/..###########../#############.#/##..#######..##/#.###########.#/..##.#####.##../.##...###...##./##...........##/#.............#
Lion|...#########.../.#############./###.#.....#.###/##.#########.##/###.#######.###/##.##..#..##.##/##.##..#..##.##/###.#######.###/##.####.####.##/###.##...##.###/.##.###.###.##./.###.#####.###./..###.....###../...#########.../.....#####.....
Castle|#.#.#.....#.#.#/#####.....#####/.###...#...###./.###..###..###./.###...#...###./.#############./.#############./.##.##.#.##.##./.##.##.#.##.##./.#############./.######.######./.#####...#####./.####.....####./.####.....####./###############
Snowman|.....#####...../.....#####...../...#########.../.....#####...../....##.#.##..../....#######..../###.##...##.#../.####...###.##./...#########.../..#####.#####../.#############./.######.######./.#############./..###########../....#######....
Steam ship|.....####....../...######....../...##........../.......##..##../.......##..##../......########./......########./....###########/....#.#.#.#.#.#/....###########/###############/##.#.#.#.#.#.##/###############/.#############./..###########..
Crab|.##.........##./##...........##/##.#.......#.##/####.......####/.###..#.#..###./..##..#.#..##../...#########.../..###########../###############/##.#########.##/#.###.....###.#/..###########../.##.#######.##./##.##.....##.##/...#.......#...
Palm tree|...###...###.../.#############./###.#######.###/##...#####...##/....#######..../...###.##.###../...##..##..##../......##......./......##......./.....##......../.....##......../.....###......./....#######..../..###########../###############
Anchor|......###....../.....#...#...../.....#...#...../......###....../...#########.../......###....../......###....../#.....###.....#/##....###....##/###...###...###/####..###..####/##.##.###.##.##/##...#####...##/###############/.....#####.....
Robot|.......#......./......###....../...#########.../...#.......#.../..##.##.##.##../..##.##.##.##../...#.......#.../...#.#####.#.../...#########.../.....##.##...../.#############./##.#.......#.##/##.#.#.#.#.#.##/...#########.../...###...###...
Bicycle|.............../.............../.........####../...####....#.../.....#.....#.../....########.../....###...##.../..#####..#####./.#######..####./##..##.##.##.##/##.###.######.#/##..#######..##/.#.##..##.#..#./.####......###./..##........##.
Giraffe|.......#.#...../.......#.#...../......#####..../......##.###.../......#########/......####..##./......###....../.....###......./.....###......./...#####......./.#########...../##########...../#.########...../..##...##....../..##...##......
Eiffel tower|.......#......./.......#......./......###....../......###....../......###....../......###....../.....#####...../.....##.##...../....###.###..../....#######..../...#########.../...###...###.../..###.....###../.####.....####./######...######
Panda|.###.......###./#####.....#####/###############/##############./..###########../.#############./.##..#####..##./##..#.###.#..##/##....###....##/###..##.##..###/.######.######./.#####...#####./..##.#####.##../...###...###.../....#######....
Octopus|.....#####...../...#########.../..###########../..###########../..#..#####..#../..#..#####..#../..###########../...#########.../..###########../.##.##.#.##.##./##..##.#.##..##/#...#..#..#...#/.#..#..#..#..#./##..##.#.##..##/.....#...#.....
Dinosaur|........######./.......##.#####/.......########/.......########/.......####..../.......#######./#.....####...../#....#####...../##..########.../###########.#../###########..../.#########...../..#######....../...###.##....../...##...##.....
Cottage|.........##..../......#..##..../.....###.##..../....##.#####.../...##...####.../..##..#..###.../.##..###..##.../##...###...##../#############../.#.........#.../.#.##...##.#.#./.#.##.#.##.####/.#....#....####/.#....#....#.#./###############
Mountain|...........##../..........####./..........####./...........##../.....#........./....###......../...#####......./..#.###.#..#.../.#...#...####../##.......##.##./##......##...##/###....###....#/####..#########/###############/###############
Horse|.........#.#.../.........###.../........####.../.......######../......###.####./.....#########./....########.#./....#####....../#..######....../##########...../.#########...../...#######...../...##...##...../...#.....#...../..##....##.....
Shark|.............../.......#......./......##......./.....###......./....########.../#..##########../##.#####.#####./##############./.#########.#.#./.####.####...../##.....########/##..........##./#............../.............../...............
Car|.............../.............../.....#######.../....##..#..##../...##...#...##./..##....#....##/.##############/###############/##...######...#/#..#..####..#../#.###.####.###./..###......###./...#........#../.............../...............
Globe|.....#####...../...#########.../..####..#####../.###......####./.##.......#.##./###......#####./####....######./######..#######/#######..##..##/#######......##/.#####......##./.#####.....###./..###.....###../...##....###.../.....#####.....
Cat face|#.............#/##...........##/###.........###/#.##.......##.#/#..#########..#/#.............#/#..###...###..#/#.##.##.##.##.#/#..###...###..#/#......#......#/##....###....##/.#..#..#..#..#./.##..##.##..##./..##.......##../...#########...
Windmill|##...........##/###.........###/.###.......###./..###.....###../...###...###.../....###.###..../.....#####...../......###....../.....#####...../....#######..../...##.###.##.../..##..###..##../.....#...#...../.....#.#.#...../..###########..
Headphones|.....#####...../...#########.../..###.....###../.##.........##./.#...........#./##...........##/#.............#/####.......####/####.......####/##.#.......#.##/##.#.......#.##/####.......####/.##.........##./.............../...............
Hot air balloon|.....#####...../...##.###.##.../..##..###..##../.##..#####..##./.##..#####..##./.##..#####..##./.##..#####..##./..##..###..##../...##.###.##.../....#.###.#..../.....#...#...../.....#...#...../.....#####...../.....#####...../.....#####.....
`/*END*/.trim().split('\n').filter(Boolean).map(line => {
  const [name, art] = line.split('|'), rows = art.split('/');
  return { name, n: rows.length, sol: rows.map(r => Array.from(r, c => c === '#' ? 1 : 0)) };
});
const COUNT = PICS.length;

/* ---------------- rules ---------------- */
function runs(line) {
  const out = []; let n = 0;
  for (const v of line) { if (v === 1) n++; else if (n) { out.push(n); n = 0; } }
  if (n) out.push(n);
  return out;
}
function cluesOf(grid) { return { rows: grid.map(runs), cols: grid[0].map((_, c) => runs(grid.map(r => r[c]))) }; }
// What one line forces. cells: 1 filled, 0 empty, -1 unknown. Returns the narrowed line, or null when impossible.
function solveLine(cells, clue) {
  const n = cells.length, k = clue.length, memo = new Map();
  const canFill = new Uint8Array(n), canEmpty = new Uint8Array(n);
  // can blocks i.. be laid out from position p onward
  const fits = (p, i) => {
    const key = p * 32 + i;
    if (memo.has(key)) return memo.get(key);
    let ok = false;
    if (p >= n) ok = i === k;
    else {
      if (cells[p] !== 1 && fits(p + 1, i)) { ok = true; canEmpty[p] = 1; }
      if (i < k) {
        const end = p + clue[i];
        let room = end <= n && (end === n || cells[end] !== 1);
        for (let q = p; room && q < end; q++) if (cells[q] === 0) room = false;
        if (room && fits(Math.min(n, end + 1), i + 1)) { ok = true; for (let q = p; q < end; q++) canFill[q] = 1; if (end < n) canEmpty[end] = 1; }
      }
    }
    memo.set(key, ok);
    return ok;
  };
  if (!fits(0, 0)) return null;
  return cells.map((v, i) => canFill[i] && canEmpty[i] ? -1 : canFill[i] ? 1 : 0);
}
function lineSolve(rows, cols) {
  const h = rows.length, w = cols.length, grid = rows.map(() => new Array(w).fill(-1));
  let changed = true, passes = 0;
  while (changed) {
    changed = false; passes++;
    for (let r = 0; r < h; r++) {
      const next = solveLine(grid[r], rows[r]);
      if (!next) return { grid, passes, broken: true };
      next.forEach((v, c) => { if (v !== grid[r][c]) { grid[r][c] = v; changed = true; } });
    }
    for (let c = 0; c < w; c++) {
      const next = solveLine(grid.map(r => r[c]), cols[c]);
      if (!next) return { grid, passes, broken: true };
      next.forEach((v, r) => { if (v !== grid[r][c]) { grid[r][c] = v; changed = true; } });
    }
  }
  return { grid, passes };
}
// marks: 0 blank, 1 filled, 2 crossed
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
function isSolved(marks, clues) {
  const g = marks.map(r => r.map(v => v === 1 ? 1 : 0)), c = cluesOf(g);
  return c.rows.every((r, i) => same(r, clues.rows[i])) && c.cols.every((r, i) => same(r, clues.cols[i]));
}

/* ---------------- UI ---------------- */
const CSS = `
.g-nonogram{position:absolute;inset:0;background:#faf8f3;color:#1a1a1a;--bg:#faf8f3;--surface:#fff;--surface-2:#fff;--surface-3:#e8e3d7;--line:#d9d4c8;--text:#1a1a1a;--muted:#6f6b63;--faint:#9a958b;--accent:#1a1a1a;--on-accent:#faf8f3;--display:Georgia,"Times New Roman",serif}
.g-nonogram .pane{position:absolute;inset:0}
.g-nonogram .btn{background:transparent;color:#1a1a1a;box-shadow:inset 0 0 0 1.5px #1a1a1a;border-radius:999px;min-height:42px}
.g-nonogram .btn.primary{background:#1a1a1a;color:#faf8f3}
.g-nonogram .ls-title,.g-nonogram .ls-tab b,.g-nonogram .rp-bar-t b,.g-nonogram .rp-card h3,.g-nonogram .howto-card h3{font-stretch:normal}
.g-nonogram .ls-tab b{font-size:15px}
.g-nonogram .ls-grid.art{grid-template-columns:repeat(4,minmax(0,1fr))}
.g-nonogram .ls-grid.art .lv{border-radius:6px;background:#fff;box-shadow:inset 0 0 0 1px #d9d4c8}
.g-nonogram .ls-grid.art .lv.cur{box-shadow:inset 0 0 0 2px #1a1a1a}
.g-nonogram .ls-grid.art .lv-c{font-size:14px}
.g-nonogram .lv-art{background:#faf8f3;border-radius:3px}
.g-nonogram .lv-s{display:none}
.g-nonogram .rp-bar{border-top:1.5px solid #1a1a1a;border-radius:0}
.g-nonogram .howto-card{border:1.5px solid #1a1a1a;border-radius:10px}
.g-nonogram .kit-controls{gap:6px}
.g-nonogram .kit-btn{padding:0 14px;min-width:0}
.g-nonogram canvas{cursor:pointer}
`;
const ease = t => 1 - Math.pow(1 - t, 3);
const PACKS = (() => {
  const out = [], seen = {};
  for (let i = 0; i < COUNT; i += 25) {
    const a = PICS[i].n, b = PICS[Math.min(COUNT, i + 25) - 1].n, name = a === b ? a + ' x ' + a : a + ' and ' + b;
    seen[name] = (seen[name] || 0) + 1;
    out.push(seen[name] > 1 ? name + ', part ' + seen[name] : name);
  }
  return out;
})();

function picture(p, color) {
  let t = '';
  p.sol.forEach((row, r) => row.forEach((v, c) => { if (v) t += `M${c} ${r}h1v1h-1z`; }));
  return `<svg viewBox="-1 -1 ${p.n + 2} ${p.n + 2}" xmlns="http://www.w3.org/2000/svg"><path d="${t}" fill="${color}"/></svg>`;
}
// level tile: the size until it has been solved, then the picture
function preview(l, solved) {
  const p = PICS[l - 1];
  if (solved) return picture(p, '#1a1a1a');
  return `<svg viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg"><text x="30" y="35" text-anchor="middle" font-family="Georgia,serif" font-size="13" fill="#9a958b">${p.n} x ${p.n}</text></svg>`;
}

function mount(el, ctx) {
  const A = window.Arcade, K = A.kit, col = K.colors;
  const root = document.createElement('div'), mapPane = document.createElement('div'), playPane = document.createElement('div');
  root.className = 'g-nonogram'; mapPane.className = playPane.className = 'pane';
  root.append(mapPane, playPane); el.append(root); playPane.hidden = true;
  const kit = K.frame(playPane);
  const OPT = ctx.opts || {}, _kb = kit.buttons, _ks = kit.stats;
  kit.buttons = l => _kb.call(kit, OPT.hints === false ? l.filter(b => b.label !== 'Check') : l);
  kit.stats = l => _ks.call(kit, OPT.timer === false ? l.filter(x => x[0] !== 'Time') : l);
  let level = 0, pic = null, clues = null, marks = [], history = [], mode = 1, stroke = null, cursor = null, hover = null, done = false, doneT = 0, checks = 0, seconds = 0, pops = new Map(), wrong = null, raf = 0, alive = true, report = null, timer = 0, help = null;
  let G = { x: 0, y: 0, s: 20 };

  const ls = A.ui.levelSelect(mapPane, { count: COUNT, pack: 25, packs: PACKS, save: ctx.save, title: 'Nonogram', preview: l => preview(l, ls ? ls.starsOf(l) > 0 : !!(ctx.save.get('lv.stars', {}) || {})[l]), onPick: l => start(l) });

  const clock = setInterval(() => { if (level && !done && !document.hidden) { seconds++; stats(); if (seconds % 5 === 0) persist(); } }, 1000);
  const time = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  function stats() { kit.stats([['Level', level], ['Size', pic.n + ' x ' + pic.n], ['Time', time(seconds)]]); }
  const persist = () => { if (level && !done) ctx.save.set('play.' + level, { marks, seconds, checks }); };
  function buttons() {
    if (done) return;
    kit.buttons([
      { label: 'Fill', on: mode === 1, onClick: () => setMode(1) },
      { label: 'Cross', on: mode === 2, onClick: () => setMode(2) },
      { label: 'Undo', disabled: !history.length, onClick: undo },
      { label: 'Check', onClick: check },
      { label: 'Levels', onClick: leave }
    ]);
  }
  function setMode(m) { mode = m; buttons(); }
  function closeReport() { clearTimeout(timer); if (report) { report.close(); report = null; } kit.root.style.bottom = ''; }
  function start(l, fresh) {
    closeReport();
    level = l; pic = PICS[l - 1]; clues = cluesOf(pic.sol); done = false; history = []; stroke = null; cursor = null; wrong = null; pops.clear(); mode = OPT.tool === 'cross' ? 2 : 1;
    const saved = !fresh && ctx.save.get('play.' + l, null);
    const ok = saved && saved.marks && saved.marks.length === pic.n;
    marks = ok ? saved.marks : pic.sol.map(r => r.map(() => 0));
    seconds = ok ? saved.seconds | 0 : 0; checks = ok ? saved.checks | 0 : 0;
    mapPane.hidden = true; playPane.hidden = false;
    kit.note(''); stats(); buttons(); kick();
    if (!help) help = A.ui.howTo(playPane, { key: 'nonogram', title: 'How to play', steps: ['The numbers show the runs of filled squares in that row or column, in order, with at least one gap between runs.', 'Tap or drag to fill. Switch to Cross to mark squares you know are empty (or right click).', 'Every puzzle can be solved by logic alone. Finish it to see the picture.'] });
  }
  function leave() { persist(); closeReport(); level = 0; playPane.hidden = true; mapPane.hidden = false; ls.refresh(); }
  function undo() {
    if (done || !history.length) return;
    for (const [r, c, v] of history.pop()) marks[r][c] = v;
    buttons(); persist(); kick();
  }
  // removes fills that are not part of the picture
  function check() {
    if (done) return;
    const bad = [];
    marks.forEach((row, r) => row.forEach((v, c) => { if (v === 1 && !pic.sol[r][c]) bad.push([r, c]); }));
    checks++;
    if (!bad.length) { kit.note('No mistakes so far'); ctx.sfx('good'); }
    else {
      history.push(bad.map(([r, c]) => [r, c, 1]));
      bad.forEach(([r, c]) => (marks[r][c] = 2));
      wrong = { cells: bad, t: performance.now() };
      kit.note(bad.length + (bad.length === 1 ? ' square was wrong' : ' squares were wrong')); ctx.sfx('bad');
    }
    setTimeout(() => { if (alive && !done) kit.note(''); }, 1800);
    buttons(); persist(); kick();
  }
  function finish() {
    done = true; doneT = performance.now(); stroke = null;
    ctx.save.set('play.' + level, null);
    ls.complete(level, checks ? 2 : 3);
    const L = level;
    kit.note(pic.name);
    timer = setTimeout(() => {
      if (!alive || level !== L) return;
      ctx.sfx('win'); kit.buttons([]);
      report = A.ui.report(playPane, {
        title: pic.name, sub: 'Level ' + L + ' solved in ' + time(seconds),
        stats: [['Time', time(seconds)], ['Checks used', checks]],
        buttons: (L < COUNT ? [{ label: 'Next level', primary: true, onClick: () => start(L + 1) }] : []).concat([{ label: 'Levels', onClick: leave }])
      });
      requestAnimationFrame(() => { if (report && report.el) kit.root.style.bottom = report.el.offsetHeight + 'px'; });
    }, 450);
  }

  /* drawing */
  function layout(g, w, h) {
    const n = pic.n;
    const rowLen = Math.max(1, ...clues.rows.map(r => r.length)), colLen = Math.max(1, ...clues.cols.map(r => r.length));
    // clue room in cell units
    const cw = n === 15 ? .62 : .58, ch = n === 15 ? .72 : .66;
    const left = Math.max(1.6, rowLen * cw + .35), top = Math.max(1.4, colLen * ch + .25);
    const s = Math.floor(Math.min((w - 2) / (n + left), (h - 2) / (n + top), 54));
    G = { s, left: left * s, top: top * s, cw: cw * s, ch: ch * s };
    G.x = Math.round((w - (G.left + n * s)) / 2 + G.left); G.y = Math.round((h - (G.top + n * s)) / 2 + G.top);
    // the grid itself stays centred when there is room
    const centred = Math.round((w - n * s) / 2);
    if (centred - G.left >= 0) G.x = centred;
  }
  function draw(g, w, h) {
    if (!pic) return;
    layout(g, w, h);
    const now = performance.now(), n = pic.n, { y, s } = G, size = n * s;
    g.clearRect(0, 0, w, h);
    const reveal = done ? Math.min(1, (now - doneT) / 300) : 0;
    // the finished picture slides to the middle
    const x = Math.round(G.x + ((w - size) / 2 - G.x) * ease(reveal));
    g.fillStyle = col.tile; g.fillRect(x, y, size, size);
    const at = stroke ? stroke.last : cursor || hover;
    if (at && !done) {
      g.fillStyle = '#efeadc';
      g.fillRect(x - G.left, y + at[0] * s, G.left + size, s);
      g.fillRect(x + at[1] * s, y - G.top, s, G.top + size);
    }
    // clues
    const font = Math.max(9, Math.min(19, s * (n === 15 ? .6 : .55)));
    g.font = '600 ' + font + 'px system-ui,sans-serif'; g.textBaseline = 'middle';
    g.globalAlpha = 1 - reveal;
    for (let i = 0; i < n; i++) {
      const row = marks[i].map(v => v === 1 ? 1 : 0), column = marks.map(r => r[i] === 1 ? 1 : 0);
      const rc = clues.rows[i].length ? clues.rows[i] : [0], cc = clues.cols[i].length ? clues.cols[i] : [0];
      g.textAlign = 'center';
      g.fillStyle = same(runs(row), clues.rows[i]) ? '#bdb7a9' : col.ink;
      rc.forEach((v, k) => g.fillText(v, x - (rc.length - k - .5) * G.cw - 3, y + (i + .5) * s + 1));
      g.fillStyle = same(runs(column), clues.cols[i]) ? '#bdb7a9' : col.ink;
      cc.forEach((v, k) => g.fillText(v, x + (i + .5) * s, y - (cc.length - k - .5) * G.ch - 3));
    }
    g.globalAlpha = 1;
    // cells
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const v = marks[r][c], px = x + c * s, py = y + r * s;
      if (v === 1) {
        const p = pops.get(r * n + c), q = p ? Math.min(1, (now - p) / 100) : 1;
        const d = s * (.6 + .4 * ease(q));
        const inset = done ? 1 - reveal : 1;   // gaps close up to show the picture
        g.fillStyle = col.ink; g.fillRect(px + (s - d) / 2 + inset, py + (s - d) / 2 + inset, d - inset * 2 + (done ? .5 * reveal : 0), d - inset * 2 + (done ? .5 * reveal : 0));
      } else if (v === 2 && reveal < 1) {
        g.globalAlpha = 1 - reveal;
        g.strokeStyle = '#8f897c'; g.lineWidth = 1.5; const a = s * .3;
        g.beginPath(); g.moveTo(px + a, py + a); g.lineTo(px + s - a, py + s - a); g.moveTo(px + s - a, py + a); g.lineTo(px + a, py + s - a); g.stroke();
        g.globalAlpha = 1;
      }
    }
    if (wrong && now - wrong.t < 600) {
      g.globalAlpha = 1 - (now - wrong.t) / 600; g.fillStyle = col.red;
      wrong.cells.forEach(([r, c]) => g.fillRect(x + c * s + 1, y + r * s + 1, s - 2, s - 2));
      g.globalAlpha = 1;
    }
    // grid lines, heavier every five
    g.globalAlpha = 1 - reveal;
    for (let i = 0; i <= n; i++) {
      const heavy = i % 5 === 0;
      g.fillStyle = heavy ? col.ink : '#cfc9bb';
      const t = heavy ? 1.5 : 1;
      g.fillRect(x + i * s - t / 2, y, t, size); g.fillRect(x, y + i * s - t / 2, size, t);
    }
    g.globalAlpha = 1;
    if (done) { g.strokeStyle = col.ink; g.lineWidth = 1.5; g.strokeRect(x - 4, y - 4, size + 8, size + 8); }
    if (cursor && !done) { g.strokeStyle = col.orange; g.lineWidth = 2.5; g.strokeRect(x + cursor[1] * s + 2, y + cursor[0] * s + 2, s - 4, s - 4); }
    if (stroke && stroke.count > 1) {
      const [r, c] = stroke.last, bx = x + (c + .5) * s, by = y + r * s - Math.max(34, s * 1.6);
      g.fillStyle = col.ink; g.beginPath(); g.arc(bx, by, 14, 0, 7); g.fill();
      g.fillStyle = col.paper; g.textAlign = 'center'; g.font = '700 15px system-ui,sans-serif'; g.fillText(stroke.count, bx, by + 1);
    }
  }
  const cv = K.canvas(kit.stage, draw);
  function frame() {
    raf = 0; cv.redraw();
    const now = performance.now();
    for (const [k, t] of pops) if (now - t > 120) pops.delete(k);
    if (pops.size || (done && now - doneT < 320) || (wrong && now - wrong.t < 620)) kick();
  }
  function kick() { if (!raf && alive) raf = requestAnimationFrame(frame); }

  /* input */
  function set(r, c, v) {
    const old = marks[r][c];
    if (old === v) return false;
    marks[r][c] = v;
    stroke.changes.push([r, c, old]);
    if (v === 1) pops.set(r * pic.n + c, performance.now());
    return true;
  }
  function cellAt(p, clamp) {
    let r = Math.floor((p.y - G.y) / G.s), c = Math.floor((p.x - G.x) / G.s);
    if (clamp) { r = Math.max(0, Math.min(pic.n - 1, r)); c = Math.max(0, Math.min(pic.n - 1, c)); }
    return r >= 0 && c >= 0 && r < pic.n && c < pic.n ? [r, c] : null;
  }
  // a drag paints the same thing as its first square and stays in one row or column
  function begin(r, c, tool) {
    const now = marks[r][c], value = now === tool ? 0 : tool;
    stroke = { r, c, value, from: now, axis: null, last: [r, c], count: 1, changes: [] };
    if (set(r, c, value)) ctx.sfx(value === 1 ? 'tap' : 'tick');
  }
  function extend(r, c) {
    if (!stroke.axis && (r !== stroke.r || c !== stroke.c)) stroke.axis = Math.abs(r - stroke.r) > Math.abs(c - stroke.c) ? 'col' : 'row';
    if (stroke.axis === 'row') r = stroke.r; else if (stroke.axis === 'col') c = stroke.c;
    if (r === stroke.last[0] && c === stroke.last[1]) return;
    stroke.last = [r, c];
    const len = Math.max(Math.abs(r - stroke.r), Math.abs(c - stroke.c));
    stroke.count = len + 1;
    let any = false;
    for (let i = 0; i <= len; i++) {
      const rr = stroke.r + Math.sign(r - stroke.r) * i, cc = stroke.c + Math.sign(c - stroke.c) * i;
      // only paint squares that look like the first one did
      if (marks[rr][cc] === stroke.from) any = set(rr, cc, stroke.value) || any;
    }
    if (any) ctx.sfx('tick');
  }
  function end() {
    if (!stroke) return;
    const changes = stroke.changes;
    stroke = null;
    if (changes.length) {
      history.push(changes);
      if (history.length > 200) history.shift();
      buttons(); persist();
      if (isSolved(marks, clues)) finish();
    }
    kick();
  }
  cv.el.addEventListener('contextmenu', e => e.preventDefault());
  cv.el.addEventListener('pointerdown', e => {
    if (done || stroke) return;
    const at = cellAt(cv.point(e));
    if (!at) return;
    e.preventDefault(); cv.el.setPointerCapture(e.pointerId);
    cursor = null;
    begin(at[0], at[1], e.button === 2 ? 2 : mode);
    stroke.id = e.pointerId; kick();
  });
  cv.el.addEventListener('pointermove', e => {
    if (stroke) { if (e.pointerId === stroke.id) { const at = cellAt(cv.point(e), true); extend(at[0], at[1]); kick(); } return; }
    if (e.pointerType === 'mouse' && pic) { const at = cellAt(cv.point(e)); if (String(at) !== String(hover)) { hover = at; kick(); } }
  });
  cv.el.addEventListener('pointerleave', () => { hover = null; kick(); });
  cv.el.addEventListener('pointerup', end);
  cv.el.addEventListener('pointercancel', end);
  const unkey = K.keys((k, down) => {
    if (!down || !level || done) return;
    if (k.startsWith('Arrow')) {
      cursor = !cursor ? [0, 0] : [(cursor[0] + (k === 'ArrowDown' ? 1 : k === 'ArrowUp' ? -1 : 0) + pic.n) % pic.n, (cursor[1] + (k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? -1 : 0) + pic.n) % pic.n];
    } else if (cursor && (k === ' ' || k === 'Enter' || k === 'x')) { begin(cursor[0], cursor[1], k === 'x' ? 2 : 1); end(); }
    else if (k === 'z' || k === 'u' || k === 'Backspace') undo();
    else if (k === 'f') setMode(1);
    else if (k === 'c') setMode(2);
    kick();
  });
  return { destroy() { alive = false; persist(); cancelAnimationFrame(raf); clearTimeout(timer); clearInterval(clock); unkey(); cv.destroy(); help && help.close(); ls.destroy(); root.remove(); } };
}

const SPEC = {
  id: 'nonogram', title: 'Nonogram', tagline: 'Fill squares to find the picture', cat: 'puzzle', kind: 'solo',
  how: 'The numbers tell you the runs of filled squares in each row and column. Work them out to uncover a picture. No guessing needed.',
  options: [
    { id: 'tool', label: 'Starting tool', hint: 'Tap fills a square, or marks it with a cross. You can switch while playing.', type: 'select', choices: [{ v: 'fill', label: 'Fill' }, { v: 'cross', label: 'Cross' }], default: 'fill' },
    { id: 'timer', label: 'Show timer', hint: 'Turn off to play without a clock in view.', type: 'toggle', default: true },
    { id: 'hints', label: 'Check button', hint: 'Shows a button that checks your picture for mistakes.', type: 'toggle', default: true }
  ],
  colors: ['#6f6b63', '#1a1a1a'], players: { min: 1, max: 1 }, modes: [],
  cover() {
    const rows = ['.#.#.', '#####', '#####', '.###.', '..#..'];
    let t = '';
    rows.forEach((row, r) => [...row].forEach((ch, c) => { t += `<rect x="${116 + c * 68}" y="${116 + r * 68}" width="68" height="68" fill="${ch === '#' ? '#1a1a1a' : '#fff'}" stroke="#d9d4c8" stroke-width="3"/>`; }));
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}<rect x="116" y="116" width="340" height="340" fill="none" stroke="#1a1a1a" stroke-width="6"/></svg>`;
  },
  mount
};
SPEC.logic = { PICS, COUNT, runs, cluesOf, solveLine, lineSolve, isSolved };
if (typeof document !== 'undefined') Arcade.css(CSS);
Arcade.register(SPEC);
})();
