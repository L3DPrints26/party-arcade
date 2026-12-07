/* Brick Pong: paddle-and-ball brick breaker. 60 hand-built levels in 6 packs, each ending in a boss, plus an endless Versus Wall rally mode. */
(function () {
  'use strict';
  const A = typeof Arcade !== 'undefined' ? Arcade : null;
  if (A && A.css) A.css(`
.g-brick-pong{position:absolute;inset:0;overflow:hidden;overflow:clip;touch-action:none;user-select:none;-webkit-user-select:none;background:#070c1c;color:#eef1ff;font-family:Inter,"Segoe UI",system-ui,sans-serif}
.g-brick-pong canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.g-brick-pong .bp-menu{position:absolute;inset:0;display:flex;flex-direction:column}
.g-brick-pong .bp-top{flex:none;display:flex;gap:8px;align-items:center;padding:10px 12px 0}
.g-brick-pong .bp-top .seg{flex:1;min-width:0}.g-brick-pong .bp-top .seg .btn{flex:1 1 0;min-width:0;min-height:44px;padding:0 4px}
.g-brick-pong .bp-help{width:44px;padding:0;flex:none}
.g-brick-pong .bp-ls{position:relative;flex:1;min-height:0}
.g-brick-pong .bp-wall{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center;overflow:auto}
.g-brick-pong .bp-wall h2{font-size:30px;font-weight:800;letter-spacing:-.03em;margin:0}
.g-brick-pong .bp-wall p{max-width:330px;color:#9aa6cf;line-height:1.45;margin:0;font-size:15px}
.g-brick-pong .bp-big{font-size:54px;font-weight:800;letter-spacing:-.04em;font-variant-numeric:tabular-nums;line-height:1}
.g-brick-pong .bp-lbl{font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#69759f}
.g-brick-pong .bp-ov{position:absolute;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(4,7,18,.78)}
.g-brick-pong .bp-card{width:100%;max-width:360px;padding:22px 18px 18px;border-radius:26px;background:linear-gradient(180deg,#1b2766,#0f1736);border:1px solid rgba(160,180,255,.26);box-shadow:0 24px 70px rgba(0,0,0,.6);text-align:center;animation:bpPop .35s cubic-bezier(.22,.8,.24,1)}
.g-brick-pong .bp-card h3{margin:0 0 4px;font-size:26px;font-weight:800;letter-spacing:-.03em}
.g-brick-pong .bp-card .sub{color:#9aa6cf;font-size:14px;margin-bottom:12px}
.g-brick-pong .bp-stars{display:flex;justify-content:center;gap:8px;margin:6px 0 12px}
.g-brick-pong .bp-stars svg{width:46px;height:46px;fill:rgba(160,180,255,.2);transform:scale(.5);opacity:.4}
.g-brick-pong .bp-stars svg.f{fill:#ffc857;animation:bpStar .5s cubic-bezier(.3,1.6,.5,1) forwards}
.g-brick-pong .bp-rows{display:grid;gap:6px;margin:0 0 14px;text-align:left;font-size:14px}
.g-brick-pong .bp-rows div{display:flex;justify-content:space-between;gap:10px;padding:8px 12px;border-radius:12px;background:rgba(160,180,255,.08)}
.g-brick-pong .bp-rows div.ok{background:rgba(61,220,151,.12);color:#b6f3d6}
.g-brick-pong .bp-rows b{font-variant-numeric:tabular-nums}
.g-brick-pong .bp-btns{display:grid;gap:8px}.g-brick-pong .bp-btns.two{grid-template-columns:1fr 1fr}
@keyframes bpPop{from{opacity:0;transform:translateY(14px) scale(.96)}to{opacity:1;transform:none}}
@keyframes bpStar{to{transform:scale(1);opacity:1}}
`);

  // ---------- constants ----------
  const FW = 360, FH = 640, C = 10, BW = 32, BH = 18, GX = 20, GY = 80, TOP = 46, PADY = 590, PADH = 12, BR = 6, SHY = 622;
  const H = 1 / 120;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const HP = { n: 1, '2': 2, '3': 3, a: 4, x: 1, c: 1, r: 2, g: 1, k: 2, S: 1, L: 2, i: 1e9 };
  const INTRO = { '2': 4, x: 11, c: 15, i: 21, a: 25, m: 31, k: 35, o: 41, g: 44, v: 47, S: 51, r: 55 };
  const PAL = ['#d9453a', '#ec8a2f', '#efc93a', '#45ac4b', '#3678d4', '#35b6cf', '#8a5cc9', '#e66fa0', '#e8e6df', '#9a6a43', '#68758c'];
  const brickBase = (ch, col) => ({ a: '#aab6c6', x: '#a8261f', c: '#f2c230', r: '#2fbf8a', S: '#f0b429', L: '#4a5368', i: '#8d95a3' })[ch] || PAL[col % PAL.length];
  const WORLDS = [
    { name: 'First Serve', bg: '#141a2b', hull: '#55647f', acc: '#d9dde6' },
    { name: 'Demolition', bg: '#211512', hull: '#8a4b32', acc: '#d9dde6' },
    { name: 'Ironworks', bg: '#17191d', hull: '#6c7078', acc: '#d9dde6' },
    { name: 'Motion', bg: '#0f1d1c', hull: '#2f7d74', acc: '#d9dde6' },
    { name: 'Warp', bg: '#18122a', hull: '#6a4c9c', acc: '#d9dde6' },
    { name: 'The Vault', bg: '#1d1a10', hull: '#8c7433', acc: '#d9dde6' }
  ];
  const PU = { multi: '#38bdf8', wide: '#4ade80', laser: '#f87171', sticky: '#facc15', slow: '#a78bfa', fire: '#fb923c', shield: '#2dd4bf', life: '#f472b6' };
  const PU_W = [['multi', 20], ['wide', 16], ['laser', 12], ['sticky', 12], ['slow', 10], ['fire', 10], ['shield', 12], ['life', 4]];
  const PU_NAME = { multi: 'Multi-ball', wide: 'Wide paddle', laser: 'Lasers', sticky: 'Catch', slow: 'Slow ball', fire: 'Fireball', shield: 'Shield', life: 'Extra life' };

  // ---------- hand-built levels ----------
  // Lower case = one hit, upper case = two hits: r red, o orange, y yellow, g green, b blue, c cyan, p purple, k pink, w white, n brown, s slate.
  // * bomb, ~ fuse (chain), # steel, = armor, + regrows, ? flickers, @ locked, ! key switch, % spinner, 0 portal, v pull well, m push well.
  const COLORS = 'roygbcpkwns';
  const SPECIAL = { '*': 'x', '~': 'c', '#': 'i', '=': 'a', '+': 'r', '?': 'g', '@': 'L', '!': 'S', '%': 'k', '0': 'o', v: 'v', m: 'v' };
  const LV = (name, rows, move) => ({ name, rows: rows.split(' '), move: move || [] });
  const BOSS = (name, rows) => ({ name, rows: rows.split(' '), boss: true, move: [] });
  const LEVELS = [
    // First Serve: plain bricks, then two-hit bricks
    LV('Rainbow', '.rrrrrrrr. .oooooooo. .yyyyyyyy. .gggggggg.'),
    LV('Heart', '.rr....rr. rrrr..rrrr rkkrrrrrrr rkrrrrrrrr rrrrrrrrrr .rrrrrrrr. ..rrrrrr.. ...rrrr... ....rr....'),
    LV('Mushroom', '...rrrr... .rrwwrrrr. .rwwwwrrr. rrrwwrrwwr rrrrrrrwwr wrrrrrrrrw wwwwwwwwww ..nwwwwn.. ..wwwwww.. ...wwww...'),
    LV('Castle', 'S.S....S.S sss....sss sys.SS.sys ssssssssss syssyyssys sssSSSSsss sssnnnnsss sssnnnnsss'),
    LV('Goldfish', '...rr..... ..oooo..rr .ooyoyo.rr owoyoyoorr ooyoyooorr .ooyoyo.rr ..oooo..rr ...rr.....'),
    LV('Pine Tree', '....YY.... ....gg.... ...gggg... ..grggyg.. ...gggg... ..gygggg.. .gggggrgg. ..gggggg.. .gbggggyg. gggggggggg ....NN.... ....NN....'),
    LV('Invader', '..g....g.. ...g..g... ..gggggg.. .gg.gg.gg. gggggggggg g.gggggg.g g.g....g.g ...g..g...'),
    LV('Skyline', '....BB.... ....by.... .PP.bb.... .py.yb.GG. .pp.bb.gy. .yp.by.gg. .pp.bb.yg. ssssssssss'),
    LV('Crown', 'k...cc...k Y...YY...Y yy..yy..yy yyy.yy.yyy yyyyyyyyyy yrryccyrry yyyyyyyyyy OOOOOOOOOO'),
    BOSS('Gatekeeper', '.......... .......... .......... .......... .......... .......... bb......bb bb......bb BB......BB'),
    // Demolition: bombs, then fuses
    LV('Four Charges', 'bbb....ggg b*b....g*g bbb....ggg .......... ...RRRR... ...R**R... ...RRRR... .......... yyy....ppp y*y....p*p yyy....ppp'),
    LV('Big Bomb', '.......*y. ......n... .....n.... ....SS.... ..ssssss.. .swsssssS. sswsssssss ssss**ssss ssssssssss .ssssssss. ..ssssss..'),
    LV('Dynamite', '.y..yy..y. .n..nn..n. rr..rr..rr rr..rr..rr ww..ww..ww rr..rr..rr rr..rr..rr **..**..**'),
    LV('Rocket', '....rr.... ...rrrr... ...wwww... ...wccw... ...wccw... ...wwww... ..rwwwwr.. .rrwwwwrr. .rr.**.rr. ....oo.... ....yy....'),
    LV('Long Fuse', 'RRRRRRRRR~ ~~~~~~~~~~ ~OOOOOOOOO ~~~~~~~~~~ YYYYYYYYY~ ~~~~~~~~~~ ~GGGGGGGGG ~~~~~~~~~~'),
    LV('Thunderhead', '..wwwwww.. .wwwwwwww. wwwwwwwwww .SSSSSSSS. ....~~~... ...~~~.... ..~~~~~... ....~~.... ...~~..... ..~~...... ..~.......'),
    LV('Minefield', 'gggggggggg g*gg**gg*g gggggggggg .......... oooooooooo o*oo**oo*o oooooooooo'),
    LV('Bullseye', '..rrrrrr.. .rwwwwwwr. rwwrrrrwwr rwrrwwrrwr rwrw**wrwr rwrrwwrrwr rwwrrrrwwr .rwwwwwwr. ..rrrrrr..'),
    LV('Volcano', '..o....o.. ...y.oy... ....oo.... ...rrrr... ...nrrn... ..nn*rnn.. ..nrnnrn.. .nn*nn*nn. .nnnnnnnn. NNNNNNNNNN gggggggggg'),
    BOSS('Foreman', '.......... .......... .......... .......... .......... *oo....oo* ooo....ooo .......... ..~~~~~~..'),
    // Ironworks: steel, then armor
    LV('Girders', 'rrrrrrrrrr oooooooooo yyyyyyyyyy gggggggggg .......... ....##....'),
    LV('Funnel', 'bbbbbbbbbb cccccccccc bbbbbbbbbb cccccccccc .......... #........# .#......#. ..#....#..'),
    LV('Bell Jar', 'rrrrrrrrrr oooooooooo .......... ..######.. ..#yggy#.. ..#yggy#.. ..#....#..'),
    LV('Anchor', '....##.... ...#..#... ....##.... .bbbbbbbb. ....bb.... c...bb...c cc..bb..cc .c..bb..c. .cc.bb.cc. ..cccccc.. ....cc....'),
    LV('Knight Shield', 'SSSSSSSSSS SrrrwwrrrS SrrrwwrrrS Swww==wwwS Swww==wwwS SrrrwwrrrS .SrrwwrrS. ..SrwwrS.. ...SwwS... ....SS....'),
    LV('Broadsword', '....ww.... ...wwcc... ...wwcc... ...wwcc... ...wwcc... ...wwcc... Y..wwcc..Y YYYY==YYYY ....nn.... ....nn.... ...y==y...'),
    LV('Pinball', 'pppppppppp kkkkkkkkkk pppppppppp .......... .##....##. kk..pp..kk kk..pp..kk'),
    LV('Old Key', '...yyyy... ..yy..yy.. #.y....y.# ..yy..yy.. ...yyyy... ....YY.... #...YY...# ....YY.... ....YYyy.. #...YY...# ....YYyyy.'),
    LV('Strongbox', '.########. .#yyyyyy#. .#y====y#. .#y=rr=y#. .#y=rr=y#. .#yyyyyy#. .##....##.'),
    BOSS('Smelter', '.......... .......... .......... .......... .......... ##......## ==......== SS......SS ...#..#...'),
    // Motion: sliding rows, then spinners
    LV('Conveyor', '.rrr..rrr. .......... .ooo..ooo. .......... .yyy..yyy. .......... .ggg..ggg. .......... .bbb..bbb.', [[0, 4, 8], [2, 6]]),
    LV('High Tide', '.ww....ww. cccc..cccc bbbbbbbbbb .......... .ww....ww. cccc..cccc bbbbbbbbbb .......... .ww....ww. cccc..cccc bbbbbbbbbb', [[0, 1, 2, 8, 9, 10], [4, 5, 6]]),
    LV('Rush Hour', '.rr....yy. rrrr..yyyy .s.s..s.s. .......... ..gg..bb.. .gggg.bbbb ..s.s..s.s .......... .pp....oo. pppp..oooo .s.s..s.s.', [[0, 1, 2, 8, 9, 10], [4, 5, 6]]),
    LV('Saucer', '....cc.... ...cwcc... ..ccwccc.. .SSSSSSSS. SySkSSkSyS .SSSSSSSS. ..s....s.. ....yy.... ...y..y... ...y..y... ..yy..yy..', [[0, 1, 2, 3, 4, 5, 6], [7, 8, 9, 10]]),
    LV('Windmill', 'rr......ww rrr....www .rrr..www. ..rr..ww.. ....%%.... ..ww..rr.. .www..rrr. www....rrr ww......rr'),
    LV('Gearbox', '.ooo..ooo. oo.oooo.oo o.%.oo.%.o oo.oooo.oo .ooo..ooo. ...cccc... ..cc..cc.. ..c.%%.c.. ..cc..cc.. ...cccc...'),
    LV('Hourglass', 'nnnnnnnnnn .yyyyyyyy. ..yyyyyy.. ...yyyy... ....yy.... .%......%. ....yy.... ...y..y... ..y....y.. .y.yyyy.y. nnnnnnnnnn'),
    LV('Ringed Planet', '%..oooo..% ..oooooo.. ..OOOOOO.. .oooooooo. yyyyyyyyyy yyyyyyyyyy .OOOOOOOO. ..oooooo.. %..oooo..%', [[4, 5]]),
    LV('Clockwork', 'PPPPPPPPPP kkkkkkkkkk .......... .%..%%..%. .......... .cc.cc.cc. .......... .#..##..#. .......... .yy.yy.yy.', [[1, 9], [5]]),
    BOSS('Dynamo', '.......... .......... .......... .......... .......... .......... %........% .......... GGG....GGG'),
    // Warp: portals, flickering bricks, gravity wells
    LV('Wormhole', 'cccccccccc cbbbbbbbbc cbccccccbc cbbbbbbbbc cccccccccc .......... .......... 0........0'),
    LV('Atom', 'cc......cc ..c....c.. ...c..c... ....rr.... 0..rrrr..0 ....rr.... ...c..c... ..c....c.. cc......cc'),
    LV('Night Sky', '...yyy..w. .yyy...... yyy.....w. yyy..0.... yyy....... yyy...w..y .yyy....yy ...yyyyy.. w......... ....0...w.'),
    LV('Haunted House', '....pp.... ...pppp... ..pppppp.. .pppppppp. pppppppppp .s??ss??s. .s??ss??s. .ssssssss. .sss??sss. .sss??sss.'),
    LV('Blink', 'c?c?c?c?c? ?b?b?b?b?b c?c?c?c?c? ?b?b?b?b?b c?c?c?c?c? ?b?b?b?b?b'),
    LV('Curtain', 'RRRRRRRRRR RyyyyyyyyR RyyyyyyyyR RRRRRRRRRR .......... ?????????? .......... ??????????'),
    LV('Black Hole', '..pppppp.. .ppkkkkpp. ppk....kpp pk......kp pk..vv..kp pk......kp ppk....kpp .ppk..kpp. ..pp..pp..'),
    LV('Repulsors', 'gggg..gggg gGGg..gGGg gggg..gggg .......... ..m....m.. .......... yyyyyyyyyy oooooooooo'),
    LV('Spiral', 'bbbbbbbbbb .........b cccccccc.b c......c.b c.kkkk.c.b c.k.v..c.b c.k....c.b c.kkkkkc.b c........b ccccccccbb'),
    BOSS('Singularity', '.......... .......... .......... .......... .......... .......... 0.v....v.0 .......... ??pp..pp??'),
    // Vault: locks and keys, then regrowing bricks
    LV('Padlock', '...ssss... ..ss..ss.. ..s....s.. ..s....s.. .@@yyyy@@. .@@y..y@@. .@@y..y@@. .@@yyyy@@. .......... !!......!!'),
    LV('Treasure', '..nnnnnn.. .nyynnyyn. nnnnnnnnnn @@@@yy@@@@ nnnnyynnnn nyyyyyyyyn nyckrrkcyn nnnnnnnnnn .......... !........!'),
    LV('Keyhole', 'bbbbbbbbbb bbbbbbbbbb ....!!.... .......... @@@@..@@@@ .......... rrr....rrr'),
    LV('Diamond', '....!!.... .......... ..cccccc.. .cwcccccc. cwc@@@@ccc .c@@kk@@c. ..c@@@@c.. ...cccc... ....cc....'),
    LV('Garden', '.kk....pp. k++k..p++p .kk....pp. .g......g. .gg.yy.gg. ..gy++yg.. .g..yy..g. .g..gg..g. nnnnnnnnnn'),
    LV('Double Helix', 'rr......bb .rrwwwwbb. ..rr..bb.. ...rrbb... ....**.... ...bbrr... ..bb..rr.. .bbwwwwrr. bb......rr'),
    LV('Gem Safe', '.########. .#cckkcc#. .#kcGGck#. .#cGkkGc#. .#cckkcc#. .#@@@@@@#. .......... !........!'),
    LV('Phoenix', 'o........o oo......oo rooo..ooor rroooooorr .rroyyorr. ..rryyrr.. ...ryyr... ....++.... ...r..r... ..ro..or..'),
    LV('Throne Room', '#..yyyy..# #.y@@@@y.# ..y@++@y.. ..y@@@@y.. ..%.pp.%.. !........! .**....**. .rr.??.rr.'),
    BOSS('The Warden', '.......... .......... .......... .......... .......... #!......!# @@......@@ ++......++ ..**..**..')
  ];
  const COUNT = LEVELS.length, PACK = 10;
  if (LEVELS.some(l => l.rows.some(r => r.length !== C))) throw new Error('brick-pong: bad level row');

  const NB4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  // Reachability: which cells can the ball ever touch. The ball can hit a brick next to open space; a destroyed brick becomes open space.
  // Steel (i) never opens, locked bricks (L) open only after a switch (S) has been hit.
  function flood(cells, R, blockL) {
    const W = C + 2, vis = new Uint8Array(W * (R + 2)), q = [];
    const blocked = (r, c) => { if (r < 0 || c < 0 || r >= R || c >= C) return false; const ch = cells[r][c]; return ch === 'i' || (blockL && ch === 'L'); };
    for (let r = -1; r <= R; r++) for (let c = -1; c <= C; c++) if (r < 0 || c < 0 || r === R || c === C) { vis[(r + 1) * W + c + 1] = 1; q.push([r, c]); }
    while (q.length) {
      const [r, c] = q.pop();
      for (const d of NB4) { const nr = r + d[0], nc = c + d[1]; if (nr < -1 || nc < -1 || nr > R || nc > C || vis[(nr + 1) * W + nc + 1] || blocked(nr, nc)) continue; vis[(nr + 1) * W + nc + 1] = 1; q.push([nr, nc]); }
    }
    return (r, c) => vis[(r + 1) * W + c + 1] === 1;
  }
  function analyse(lv) {
    const R = lv.R, cells = lv.cells, bad = [], p = [];
    let hasL = false, sOK = false;
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (cells[r][c] === 'L') hasL = true;
    const f1 = flood(cells, R, true);
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (cells[r][c] === 'S' && f1(r, c)) sOK = true;
    const f2 = flood(cells, R, false);
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const ch = cells[r][c];
      if ('.ovi'.includes(ch)) continue;
      if (!f2(r, c)) bad.push([r, c]);
    }
    if (hasL && !sOK) p.push('locked bricks without a reachable switch');
    return { bad, problems: p, hasL, sOK };
  }
  function checkLevel(lv) {
    const problems = [];
    let req = 0, i = 0;
    if (lv.boss) {
      const B = lv.bossDef;
      if (!B || !(B.per >= 3) || B.weak < 1) problems.push('boss missing weak points');
      if (B && B.y + B.h / 2 > 200) problems.push('boss too low');
      req = 1;
    } else {
      const a = analyse(lv);
      a.bad.forEach(([r, c]) => problems.push('unreachable ' + lv.cells[r][c] + ' at ' + r + ',' + c));
      problems.push(...a.problems);
      for (let r = 0; r < lv.R; r++) for (let c = 0; c < C; c++) { const ch = lv.cells[r][c]; if (!'.ovi'.includes(ch)) req++; if (ch === 'i') i++; }
      if (req < 6) problems.push('too few bricks');
      lv.portals.forEach(p => { if (lv.cells[p[0]][p[1]] !== 'o' || lv.cells[p[2]][p[3]] !== 'o') problems.push('portal pair broken'); });
    }
    return { ok: !problems.length, req, problems };
  }

  function genLevel(n) {
    n = clamp(n | 0 || 1, 1, COUNT);
    const D = LEVELS[n - 1], w = Math.floor((n - 1) / PACK), R = D.rows.length;
    const lv = { n, w, j: (n - 1) % PACK + 1, boss: !!D.boss, name: D.name, rows: {}, portals: [], wells: [], sp: D.boss ? 285 + w * 12 : 262 + n * 1.5, R, cells: [], cols: [] };
    const ports = [];
    D.rows.forEach((row, r) => {
      lv.cells.push([]); lv.cols.push([]);
      for (let c = 0; c < C; c++) {
        const s = row[c], low = s.toLowerCase(), col = COLORS.indexOf(low);
        let ch = '.';
        if (SPECIAL[s]) ch = SPECIAL[s]; else if (col >= 0) ch = s === low ? 'n' : '2';
        lv.cells[r].push(ch);
        // special bricks keep a neighbouring colour so hit particles match the picture
        lv.cols[r].push(col >= 0 ? col : ch === 'g' ? 8 : ch === 'x' ? 0 : ch === 'c' ? 2 : 10);
        if (ch === 'o') ports.push([r, c]);
        if (ch === 'v') lv.wells.push([r, c, s === 'v' ? 1 : -1]);
      }
    });
    for (let i = 0; i + 1 < ports.length; i += 2) lv.portals.push([ports[i][0], ports[i][1], ports[i + 1][0], ports[i + 1][1]]);
    D.move.forEach((group, gi) => group.forEach(r => { lv.rows[r] = { amp: 18, spd: 1.1 + w * 0.05, ph: gi * Math.PI }; }));
    if (lv.boss) {
      lv.bossDef = { per: 3 + Math.floor(w * 0.5), w: 150, h: 52, y: 106, weak: 3, spd: 1 + w * 0.08 };
      lv.req = 1; lv.par = 110 + w * 12; lv.comboT = 10;
      return lv;
    }
    let req = 0; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (!'.ovi'.includes(lv.cells[r][c])) req++;
    lv.req = req; lv.par = Math.round(28 + req * 1.8); lv.comboT = clamp(Math.round(req * 0.3), 6, 24);
    return lv;
  }
  // square SVG of a level's real layout, for the level screen
  function preview(n) {
    const lv = genLevel(n), H0 = Math.max(lv.R * BH, 180), top = Math.max(8, (340 - lv.R * BH) / 2);
    let s = '<svg viewBox="-10 0 340 340" xmlns="http://www.w3.org/2000/svg"><rect x="-10" width="340" height="340" fill="' + WORLDS[lv.w].bg + '"/>';
    const rect = (x, y, w, h, f) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + f + '"/>';
    const dot = (x, y, r, f) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + f + '"/>';
    for (let r = 0; r < lv.R; r++) for (let c = 0; c < C; c++) {
      const ch = lv.cells[r][c]; if (ch === '.') continue;
      const x = c * BW, y = top + r * BH, cx = x + 16, cy = y + 9;
      if (ch === 'o') s += '<circle cx="' + cx + '" cy="' + cy + '" r="13" fill="none" stroke="#22d3ee" stroke-width="6"/>';
      else if (ch === 'v') s += '<circle cx="' + cx + '" cy="' + cy + '" r="15" fill="none" stroke="#f472b6" stroke-width="5"/>' + dot(cx, cy, 5, '#fff');
      else if (ch === 'k') s += '<rect x="' + (cx - 20) + '" y="' + (cy - 5) + '" width="40" height="10" rx="5" fill="#f2c14e" transform="rotate(-30 ' + cx + ' ' + cy + ')"/>';
      else {
        s += rect(x + 1, y + 1, BW - 2, BH - 2, brickBase(ch, lv.cols[r][c]));
        if (ch === '2') s += rect(x + 6, y + 6, BW - 12, BH - 12, 'rgba(0,0,0,.3)');
        else if (ch === 'x') s += dot(cx, cy, 6, '#140505');
        else if (ch === 'L') s += rect(cx - 5, cy - 4, 10, 9, '#fbbf24');
        else if (ch === 'S') s += dot(cx, cy, 6, '#7c2d12');
        else if (ch === 'r') s += rect(cx - 7, cy - 2, 14, 4, '#fff') + rect(cx - 2, cy - 7, 4, 14, '#fff');
        else if (ch === 'i') s += dot(x + 7, cy, 3, '#2b303a') + dot(x + 25, cy, 3, '#2b303a');
        else if (ch === 'g') s += rect(x + 5, y + 4, BW - 10, BH - 8, WORLDS[lv.w].bg);
      }
    }
    if (lv.boss) s += '<path d="M85 ' + (top + 8) + 'h150l12 14v24l-20 14H93l-20-14V' + (top + 22) + 'z" fill="' + WORLDS[lv.w].hull + '"/>' + dot(160, top + 50, 17, '#ffd23f') + dot(160, top + 50, 8, '#c81e1e');
    for (const r in lv.rows) s += '<path d="M-2 ' + (top + r * BH + 3) + 'l-8 6 8 6z M322 ' + (top + r * BH + 3) + 'l8 6-8 6z" fill="#fff" opacity=".7"/>';
    return s + '</svg>';
  }
  function genPong(seed) {
    const rng = mulberry(seed * 31 + 5), lv = { n: 0, w: 0, pong: true, name: 'Versus Wall', rows: {}, portals: [], wells: [], sp: 270, R: 4, cells: [], cols: [], req: 0 };
    for (let r = 0; r < 4; r++) {
      lv.cells.push([]); lv.cols.push([]);
      for (let c = 0; c < 5; c++) { const t = r === 0 ? '2' : (rng() < 0.12 ? 'x' : 'n'); lv.cells[r][c] = lv.cells[r][C - 1 - c] = t; lv.cols[r][c] = lv.cols[r][C - 1 - c] = (r + c) % 5; }
    }
    return lv;
  }

  // ---------- simulation ----------
  function circRect(b, k) {
    if (k.ch === 'k') {
      const cx = k.x + k.w / 2, cy = k.y + k.h / 2, a = k.ang, ca = Math.cos(a), sa = Math.sin(a);
      const dx = b.x - cx, dy = b.y - cy, lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca, hx = 15, hy = 5;
      const px = clamp(lx, -hx, hx), py = clamp(ly, -hy, hy), ex = lx - px, ey = ly - py, d2 = ex * ex + ey * ey;
      if (d2 >= BR * BR) return null;
      let nx, ny, pen;
      if (d2 > 1e-6) { const d = Math.sqrt(d2); nx = ex / d; ny = ey / d; pen = BR - d; } else { nx = 0; ny = ly < 0 ? -1 : 1; pen = hy + BR - Math.abs(ly); }
      return { nx: nx * ca - ny * sa, ny: nx * sa + ny * ca, pen };
    }
    const cx = clamp(b.x, k.x, k.x + k.w), cy = clamp(b.y, k.y, k.y + k.h), dx = b.x - cx, dy = b.y - cy, d2 = dx * dx + dy * dy;
    if (d2 >= BR * BR) return null;
    if (d2 > 1e-6) { const d = Math.sqrt(d2); return { nx: dx / d, ny: dy / d, pen: BR - d }; }
    const l = b.x - k.x, r = k.x + k.w - b.x, t = b.y - k.y, bo = k.y + k.h - b.y, m = Math.min(l, r, t, bo);
    if (m === l) return { nx: -1, ny: 0, pen: l + BR }; if (m === r) return { nx: 1, ny: 0, pen: r + BR };
    return m === t ? { nx: 0, ny: -1, pen: t + BR } : { nx: 0, ny: 1, pen: bo + BR };
  }

  function createSim(lv, o) {
    o = o || {};
    const rng = o.rng || Math.random, pong = !!lv.pong, isBoss = !!lv.boss;
    const S = {
      lv, pong, t: 0, acc: 0, lives: isBoss ? 5 : 3, lost: 0, score: 0, combo: 0, maxCombo: 0, rally: 0, ramp: 0, over: 0, winT: 0, idle: 0, launched: false,
      pad: { x: FW / 2, w: 64, vx: 0, sq: 0, inv: 0 }, target: FW / 2, balls: [], caps: [], shots: [], bullets: [], bricks: [], ev: [],
      fx: { wide: 0, laser: 0, sticky: 0, slow: 0, fire: 0, shield: 0 }, sw: false, left: 0, boss: null, wells: [], ports: [], laserCd: 0, sched: [], resp: []
    };
    const ev = (k, x, y, a, b) => { if (S.ev.length < 90) S.ev.push({ k, x, y, a, b }); };
    const grid = Array.from({ length: lv.R }, () => Array(C).fill(null));
    for (let r = 0; r < lv.R; r++) for (let c = 0; c < C; c++) {
      const ch = lv.cells[r][c]; if (ch === '.' || ch === 'o' || ch === 'v') continue;
      const k = { ch, r, c, bx: GX + c * BW, by: GY + r * BH, x: GX + c * BW, y: GY + r * BH, w: BW, h: BH, hp: HP[ch], mhp: HP[ch], col: lv.cols[r][c], req: !(ch === 'i' || isBoss || pong), dead: false, hit: 0, lh: -9, gp: (c % 2) * 1.7, mv: lv.rows[r] || null, ang: 0, sp: 0 };
      S.bricks.push(k); grid[r][c] = k; if (k.req) S.left++;
    }
    S.grid = grid;
    lv.portals.forEach(p => { const a = { x: GX + p[1] * BW + BW / 2, y: GY + p[0] * BH + BH / 2 }, b = { x: GX + p[3] * BW + BW / 2, y: GY + p[2] * BH + BH / 2 }; a.to = b; b.to = a; S.ports.push(a, b); });
    lv.wells.forEach(w => S.wells.push({ x: GX + w[1] * BW + BW / 2, y: GY + w[0] * BH + BH / 2, dir: w[2] }));
    if (isBoss) {
      const d = lv.bossDef;
      S.boss = { x: FW / 2, y: d.y, w: d.w, h: d.h, hp: d.per * 3, max: d.per * 3, per: d.per, ph: 0, dir: 1, spd: d.spd, cd: 2.6, flash: 0, cool: 0, stun: 0, dead: false, wk: [] };
      bossWeak(S.boss);
    }
    function bossWeak(B) {
      B.wk = B.ph === 0 ? [{ ox: 0, oy: B.h / 2 - 4, r: 19, open: true }] : B.ph === 1 ? [-46, 46].map(ox => ({ ox, oy: B.h / 2 - 4, r: 17, open: false })) : [-56, 0, 56].map(ox => ({ ox, oy: B.h / 2 - 4, r: 15, open: false }));
    }
    const baseSp = lv.sp;
    const spd = () => baseSp * (pong ? Math.min(1.75, 1 + S.rally * 0.018) : Math.min(lv.boss ? 1.45 : 1.3, 1 + S.ramp * (lv.boss ? 0.012 : 0.01))) * (S.fx.slow > 0 ? 0.7 : 1);
    S.speed = spd;
    function serve() { S.balls = [{ x: S.pad.x, y: PADY - BR, vx: 0, vy: 0, stuck: true, off: 0, pc: 0, hold: 0, dead: false }]; S.launched = false; }
    S.launch = () => {
      let any = false;
      for (const b of S.balls) if (b.stuck) { b.stuck = false; b.hold = 0; const rel = clamp(b.off / (S.pad.w / 2), -1, 1); let a = rel * 1.0; if (Math.abs(a) < 0.12) a = (rng() < 0.5 ? -1 : 1) * 0.22; const sp = spd(); b.vx = Math.sin(a) * sp; b.vy = -Math.cos(a) * sp; any = true; }
      if (any) { S.launched = true; ev('launch', S.pad.x, PADY); }
      return any;
    };
    S.setTarget = x => { S.target = x; };
    serve();

    function pickType() { let t = 0; const bag = S.lives >= 5 ? PU_W.filter(p => p[0] !== 'life') : PU_W; bag.forEach(p => t += p[1]); let r = rng() * t; for (const p of bag) { if ((r -= p[1]) < 0) return p[0]; } return 'multi'; }
    function apply(t, x, y) {
      const F = S.fx;
      if (t === 'multi') {
        const src = S.balls.filter(b => !b.stuck).slice(0, 3); if (!src.length && S.balls[0]) src.push(S.balls[0]);
        src.forEach(b => { if (S.balls.length >= 9) return; const sp = Math.hypot(b.vx, b.vy) || spd(), a0 = Math.atan2(b.vx, -b.vy) || 0; for (const da of [-0.4, 0.4]) { const a = a0 + da; S.balls.push({ x: b.x, y: b.y, vx: Math.sin(a) * sp, vy: -Math.cos(a) * sp, stuck: false, off: 0, pc: 0, hold: 0, dead: false }); } if (b.stuck) { b.stuck = false; b.vx = 0.2 * sp; b.vy = -0.98 * sp; } });
      } else if (t === 'life') S.lives = Math.min(5, S.lives + 1);
      else if (t === 'shield') F.shield = 25;
      else F[t] = { wide: 14, laser: 10, sticky: 14, slow: 9, fire: 8 }[t];
      S.score += 50; ev('pu', x, y, t);
    }
    function breakBrick(k, src) {
      k.dead = true; grid[k.r][k.c] = null; if (k.req) S.left--;
      const cx = k.x + k.w / 2, cy = k.y + k.h / 2;
      S.score += Math.round(10 * (1 + Math.min(4, Math.floor(S.combo / 6)) * 0.25)) + (pong ? Math.floor(S.rally / 5) * 2 : 0);
      ev('break', cx, cy, k.col, k.ch);
      if (k.ch !== 'i' && rng() < (pong ? 0.1 : isBoss ? 0.3 : 0.15)) S.caps.push({ x: cx, y: cy, t: pickType(), ph: rng() * 6 });
      if (k.ch === 'x') { ev('boom', cx, cy); for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const nb = grid[k.r + dr] && grid[k.r + dr][k.c + dc]; if (nb && !nb.dead) S.sched.push({ at: S.t + 0.08, k: nb, d: 1, src: 'boom' }); } }
      if (k.ch === 'c') for (const d of NB4) { const nb = grid[k.r + d[0]] && grid[k.r + d[0]][k.c + d[1]]; if (nb && !nb.dead && nb.ch === 'c') S.sched.push({ at: S.t + 0.07, k: nb, d: 99, src: 'chain' }); }
      if (k.ch === 'S' && !S.sw) { S.sw = true; S.bricks.forEach(b => { if (b.ch === 'L' && !b.dead) b.ch = '2'; }); ev('switch', cx, cy); }
      if (pong) S.resp.push({ at: S.t + 7, k });
    }
    function damage(k, d, src) {
      if (k.dead) return false;
      const cx = k.x + k.w / 2, cy = k.y + k.h / 2;
      if (k.ch === 'i' || (k.ch === 'L' && !S.sw) || (k.ch === 'a' && src === 'laser')) { ev('thud', cx, cy); return false; }
      if (src === 'fire') d = 99;
      k.hp -= d; k.hit = 0.12; k.lh = S.t; S.idle = 0;
      if (src !== 'boom' && src !== 'chain') { S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo); }
      S.score += 1;
      if (k.hp <= 0) breakBrick(k, src); else ev('hit', cx, cy, k.col, k.ch);
      return true;
    }
    S.damage = damage;
    const solid = k => !k.dead && (k.ch !== 'g' || ((S.t + k.gp) % 3.4) < 2.1);
    S.solid = solid;
    function hurtBoss(d) {
      const B = S.boss; if (B.dead || B.cool > 0) return;
      B.hp -= d; S.idle = 0; B.flash = 0.18; B.cool = 0.22; S.score += 100; ev('bosshit', B.x, B.y + B.h / 2);
      if (B.hp <= 0) { B.dead = true; B.hp = 0; S.bullets.length = 0; ev('bossdead', B.x, B.y); S.score += 1000; return; }
      const ph = Math.min(2, Math.floor((B.max - B.hp) / B.per));
      if (ph > B.ph) { B.ph = ph; bossWeak(B); B.stun = 1; B.cd = 2; S.bullets.length = 0; ev('phase', B.x, B.y, ph); S.caps.push({ x: B.x - 30, y: B.y + 30, t: 'multi', ph: 0 }, { x: B.x + 30, y: B.y + 30, t: rng() < 0.5 ? 'laser' : 'fire', ph: 0 }); }
    }
    function fireBoss(B) {
      const tx = S.pad.x, sp = 145 + lv.w * 7 + B.ph * 14;
      const y0 = B.y + B.h / 2, mk = (x, arrive) => S.bullets.push({ x, y: y0, vx: Math.sin(Math.atan2(arrive - x, PADY - y0)) * sp, vy: Math.cos(Math.atan2(arrive - x, PADY - y0)) * sp });
      const side = rng() < 0.5 ? -1 : 1;
      if (B.ph === 0) { mk(B.x, B.x + (tx - B.x) * 0.5); B.cd = 2.5; }
      else if (B.ph === 1) { mk(B.x - 40, tx); mk(B.x + 40, tx + side * 105); B.cd = 2.3; }
      else { mk(B.x, tx - 120); mk(B.x, tx); mk(B.x, tx + 120); B.cd = 2.0; }
      if (lv.w < 2) B.cd *= 1.4 - lv.w * 0.2; // the first bosses shoot less often
      ev('bossfire', B.x, B.y + B.h / 2);
    }
    function loseLife() {
      S.lives--; S.lost++; S.combo = 0; S.ramp = Math.max(0, S.ramp - 10); if (pong) S.rally = 0;
      S.fx.wide = S.fx.laser = S.fx.sticky = S.fx.slow = S.fx.fire = 0; S.bullets.length = 0; S.caps.length = 0;
      ev('lose', S.pad.x, FH);
      if (S.lives <= 0) { S.over = -1; ev('over', 0, 0); } else serve();
    }

    function hitBricks(b) {
      for (let it = 0; it < 2; it++) {
        let best = null, bp = 0;
        for (const k of S.bricks) {
          if (k.dead) continue;
          if (b.x < k.x - 17 || b.x > k.x + k.w + 17 || b.y < k.y - 17 || b.y > k.y + k.h + 17) continue;
          if (!solid(k)) continue;
          const r = circRect(b, k); if (r && r.pen > bp) { bp = r.pen; best = [k, r]; }
        }
        if (!best) return;
        const [k, r] = best, fire = S.fx.fire > 0, pierce = fire && k.ch !== 'i' && !(k.ch === 'L' && !S.sw);
        if (!pierce) { b.x += r.nx * (r.pen + 0.02); b.y += r.ny * (r.pen + 0.02); const dn = b.vx * r.nx + b.vy * r.ny; if (dn < 0) { b.vx -= 2 * dn * r.nx; b.vy -= 2 * dn * r.ny; } keepDir(b); }
        damage(k, 1, pierce ? 'fire' : 'ball');
        if (pierce) return;
      }
    }
    function keepDir(b) {
      const m = Math.hypot(b.vx, b.vy) || 1, minV = 0.26 * m;
      if (Math.abs(b.vy) < minV) { const sy = b.vy < 0 ? -1 : (b.vy > 0 ? 1 : -1); b.vy = sy * minV; b.vx = (b.vx < 0 ? -1 : 1) * Math.sqrt(m * m - minV * minV); }
    }
    // true when no steel or locked brick sits on the straight line between two points
    S.clearShot = (x0, y0, x1, y1) => {
      const walls = S.bricks.filter(k => !k.dead && (k.ch === 'i' || (k.ch === 'L' && !S.sw)));
      for (let i = 1; walls.length && i < 24; i++) { const x = x0 + (x1 - x0) * i / 24, y = y0 + (y1 - y0) * i / 24; if (walls.some(k => x > k.x - BR && x < k.x + k.w + BR && y > k.y - BR && y < k.y + k.h + BR)) return false; }
      return true;
    };
    function moveBall(b, h) {
      const P = S.pad, sp = spd();
      if (b.stuck) {
        b.off = clamp(b.off, -P.w / 2 + 3, P.w / 2 - 3); b.x = P.x + b.off; b.y = PADY - BR;
        if (b.hold > 0) { b.hold -= h; if (b.hold <= 0) { const sv = S.balls; S.balls = [b]; S.launch(); S.balls = sv; } }
        return;
      }
      b.pc = Math.max(0, b.pc - h);
      for (const w of S.wells) { const dx = w.x - b.x, dy = w.y - b.y, d = Math.hypot(dx, dy); if (d < 72 && d > 9) { const f = (1 - d / 72) * w.dir * 520; b.vx += dx / d * f * h; b.vy += dy / d * f * h; } }
      if (S.idle > 14 && !pong && (S.left > 0 || (isBoss && !S.boss.dead))) { const tk = isBoss ? { x: S.boss.x - 16, y: S.boss.y + S.boss.h / 2 } : S.bricks.find(k => k.req && !k.dead && S.clearShot(b.x, b.y, k.x + 16, k.y + 9)); if (tk) { const a = Math.atan2(tk.x + 16 - b.x, -(tk.y - b.y)), c = Math.atan2(b.vx, -b.vy); let d = a - c; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; const na = c + clamp(d, -0.7 * h, 0.7 * h), m = Math.hypot(b.vx, b.vy); b.vx = Math.sin(na) * m; b.vy = -Math.cos(na) * m; } }
      let m = Math.hypot(b.vx, b.vy) || 1; b.vx *= sp / m; b.vy *= sp / m; keepDir(b);
      const n = Math.max(1, Math.ceil(sp * h / 2.5));
      for (let i = 0; i < n && !b.dead; i++) {
        b.px = b.x; b.py = b.y; const hh = h / n;
        b.x += b.vx * hh; b.y += b.vy * hh;
        if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx); ev('wall', b.x, b.y); } else if (b.x > FW - BR) { b.x = FW - BR; b.vx = -Math.abs(b.vx); ev('wall', b.x, b.y); }
        if (b.y < TOP + BR) { b.y = TOP + BR; b.vy = Math.abs(b.vy); keepDir(b); if (pong) { S.rally += 2; S.score += 5 * Math.min(S.rally, 40); ev('back', b.x, b.y, S.rally); } else ev('wall', b.x, b.y); }
        if (S.fx.shield > 0 && b.vy > 0 && b.y + BR >= SHY) { b.y = SHY - BR; b.vy = -Math.abs(b.vy); S.fx.shield = 0; ev('shield', b.x, SHY); }
        // paddle
        const top = PADY, hw = P.w / 2 + BR * 0.6;
        if (b.vy > 0 && b.y + BR >= top && b.py + BR <= top + 4 && b.y - BR < top + PADH && Math.abs(b.x - P.x) <= hw) {
          const rel = clamp((b.x - P.x) / hw, -1, 1);
          let a = rel * 1.13; if (S.idle > 9) a += (rng() - 0.5) * 0.5; // nothing hit for a while: shake the ball out of a loop
          b.y = top - BR; S.ramp++; S.combo = 0; P.sq = 1; if (pong) S.rally++;
          if (S.fx.sticky > 0) { b.stuck = true; b.off = b.x - P.x; b.hold = 2.4; b.vx = b.vy = 0; ev('catch', b.x, top); break; }
          const s2 = spd(); b.vx = Math.sin(a) * s2; b.vy = -Math.cos(a) * s2; ev('pad', b.x, top, rel);
        }
        for (const p of S.ports) if (b.pc <= 0 && (b.x - p.x) ** 2 + (b.y - p.y) ** 2 < 100) { b.pc = 0.35; ev('portal', p.x, p.y); b.x = p.to.x; b.y = p.to.y; ev('portal', b.x, b.y); break; }
        if (S.boss && !S.boss.dead) {
          const B = S.boss, k = { x: B.x - B.w / 2, y: B.y - B.h / 2, w: B.w, h: B.h, ch: 'b' }, r = circRect(b, k);
          if (r) {
            b.x += r.nx * (r.pen + 0.02); b.y += r.ny * (r.pen + 0.02); const dn = b.vx * r.nx + b.vy * r.ny; if (dn < 0) { b.vx -= 2 * dn * r.nx; b.vy -= 2 * dn * r.ny; keepDir(b); }
            let hit = false; for (const wp of B.wk) if (wp.open && Math.hypot(b.x - (B.x + wp.ox), b.y - (B.y + wp.oy)) < wp.r + BR + 9) hit = true;
            if (hit) hurtBoss(S.fx.fire > 0 ? 2 : 1); else ev('thud', b.x, b.y);
          }
        }
        if (S.bricks.length) hitBricks(b);
        if (b.y - BR > FH) { b.dead = true; }
      }
    }

    function phys(h) {
      S.t += h; const P = S.pad, F = S.fx;
      for (const k in F) if (F[k] > 0) F[k] = Math.max(0, F[k] - h);
      P.w += ((F.wide > 0 ? 100 : 64) - P.w) * Math.min(1, h * 16);
      const nx = clamp(S.target, P.w / 2, FW - P.w / 2); P.vx = (nx - P.x) / h; P.x = nx; P.sq = Math.max(0, P.sq - h * 6); P.inv = Math.max(0, P.inv - h);
      S.idle += h;
      for (const k of S.bricks) {
        if (k.dead) continue;
        if (k.hit > 0) k.hit -= h;
        if (k.mv) k.x = k.bx + k.mv.amp * Math.sin(k.mv.spd * S.t + k.mv.ph);
        if (k.ch === 'k') k.ang = S.t * 1.8 + k.c;
        if (k.ch === 'r' && k.hp < k.mhp && S.t - k.lh > 3) { k.hp++; k.lh = S.t - 1.5; ev('heal', k.x + 16, k.y + 9); }
      }
      if (S.boss && !S.boss.dead) {
        const B = S.boss; B.flash = Math.max(0, B.flash - h); B.cool = Math.max(0, B.cool - h); B.stun = Math.max(0, B.stun - h);
        const sp = [38, 64, 92][B.ph] * B.spd; B.x += B.dir * sp * h; if (B.x > FW - B.w / 2 - 8) { B.x = FW - B.w / 2 - 8; B.dir = -1; } if (B.x < B.w / 2 + 8) { B.x = B.w / 2 + 8; B.dir = 1; }
        B.wk.forEach((w, i) => { if (B.ph === 1) w.open = Math.floor(S.t / 1.6) % 2 === i; else if (B.ph === 2) w.open = Math.floor(S.t / 1.0) % 3 === i; else w.open = true; });
        if (S.launched && !B.stun) { B.cd -= h; if (B.cd <= 0) fireBoss(B); }
      }
      if (S.sched.length) { const due = S.sched.filter(e => e.at <= S.t); if (due.length) { S.sched = S.sched.filter(e => e.at > S.t); due.forEach(e => damage(e.k, e.d, e.src)); } }
      if (S.resp.length && S.resp[0].at <= S.t) { const e = S.resp.shift(), k = e.k; if (!grid[k.r][k.c]) { k.dead = false; k.hp = k.mhp; k.hit = 0.2; grid[k.r][k.c] = k; ev('spawn', k.x + 16, k.y + 9); } else S.resp.push({ at: S.t + 2, k }); }
      for (const b of S.balls) moveBall(b, h);
      if (S.balls.some(b => b.dead)) { S.balls = S.balls.filter(b => !b.dead); if (!S.balls.length && !S.over) loseLife(); }
      // capsules
      for (const c of S.caps) {
        c.y += 115 * h;
        if (c.y > PADY - 8 && c.y < PADY + PADH + 10 && Math.abs(c.x - P.x) < P.w / 2 + 16) { c.got = true; apply(c.t, c.x, c.y); }
        else if (c.y > FH + 20) c.got = true;
      }
      if (S.caps.some(c => c.got)) S.caps = S.caps.filter(c => !c.got);
      // lasers
      if (F.laser > 0) { S.laserCd -= h; if (S.laserCd <= 0 && S.launched) { S.laserCd = 0.3; S.shots.push({ x: P.x - P.w / 2 + 6, y: PADY }, { x: P.x + P.w / 2 - 6, y: PADY }); ev('laser', P.x, PADY); } }
      if (S.shots.length) {
        for (const s of S.shots) {
          s.y -= 760 * h;
          if (s.y < TOP) { s.dead = true; continue; }
          for (const bu of S.bullets) if (!bu.dead && Math.abs(bu.x - s.x) < 8 && Math.abs(bu.y - s.y) < 10) { bu.dead = true; s.dead = true; ev('hit', bu.x, bu.y, 3, 'n'); }
          if (s.dead) continue;
          let top = null; for (const k of S.bricks) if (!k.dead && s.x > k.x && s.x < k.x + k.w && s.y > k.y && s.y < k.y + k.h && solid(k)) { if (!top || k.y > top.y) top = k; }
          if (top) { damage(top, 1, 'laser'); s.dead = true; continue; }
          const B = S.boss; if (B && !B.dead && Math.abs(s.x - B.x) < B.w / 2 && s.y < B.y + B.h / 2 && s.y > B.y - B.h / 2) { s.dead = true; if (B.wk.some(w => w.open && Math.abs(s.x - (B.x + w.ox)) < w.r)) hurtBoss(0.5); else ev('thud', s.x, s.y); }
        }
        S.shots = S.shots.filter(s => !s.dead);
      }
      if (S.bullets.length) {
        for (const bu of S.bullets) {
          bu.x += bu.vx * h; bu.y += bu.vy * h;
          if (bu.y > PADY - 4 && bu.y < PADY + PADH + 4 && Math.abs(bu.x - P.x) < P.w / 2 + 4 && !bu.dead) {
            bu.dead = true;
            if (F.shield > 0) { F.shield = 0; ev('shield', bu.x, SHY); }
            else if (P.inv <= 0) { P.inv = 2; S.lives--; S.lost++; S.combo = 0; ev('hurt', bu.x, PADY); if (S.lives <= 0) { S.over = -1; ev('over', 0, 0); } }
          }
          if (bu.y > FH + 10 || bu.x < -10 || bu.x > FW + 10) bu.dead = true;
        }
        S.bullets = S.bullets.filter(b => !b.dead);
      }
      if (!S.over && ((isBoss && S.boss.dead) || (!isBoss && !pong && S.left <= 0))) { S.winT += h; if (S.winT >= (isBoss ? 1.5 : 0.7)) { S.over = 1; ev('win', 0, 0); } }
    }
    S.step = dt => {
      if (S.over) return;
      S.acc += Math.min(dt, 0.05);
      while (S.acc >= H && !S.over) { S.acc -= H; phys(H); }
    };
    S.stars = () => {
      if (S.over !== 1) return 0;
      const okLives = S.lost <= (isBoss ? 2 : 1), okFast = S.t <= lv.par || S.maxCombo >= lv.comboT;
      return 1 + (okLives ? 1 : 0) + (okLives && okFast ? 1 : 0);
    };
    return S;
  }

  // ---------- bot (used by the tests and for validating that every level can be cleared) ----------
  function newBot(rng) { return { wait: 0, tx: FW / 2, lastRamp: -1, x: FW / 2, rng: rng || Math.random }; }
  function botStep(S, st, dt, maxSpeed) {
    const P = S.pad; let bt = null;
    for (const b of S.balls) if (!b.stuck && b.vy > 0 && (!bt || b.y > bt.y)) bt = b;
    if (!bt) for (const b of S.balls) if (!b.stuck) bt = b;
    const stuck = S.balls.find(b => b.stuck);
    if (S.ramp !== st.lastRamp || !st.tx) {
      st.lastRamp = S.ramp; const alive = S.bricks.filter(k => k.req && !k.dead);
      if (S.boss && !S.boss.dead) {
        const B = S.boss, T = 1.2, idx = B.ph === 1 ? Math.floor((S.t + T) / 1.6) % 2 : B.ph === 2 ? Math.floor((S.t + T) / 1.0) % 3 : 0, w = B.wk[idx] || B.wk[0];
        const spd = [38, 64, 92][B.ph] * B.spd; let bx = B.x + B.dir * spd * T; if (bx > FW - B.w / 2 - 8) bx = 2 * (FW - B.w / 2 - 8) - bx; if (bx < B.w / 2 + 8) bx = 2 * (B.w / 2 + 8) - bx;
        st.tx = bx + w.ox; st.ty = B.y + 30;
      }
      else if (alive.length) { const open = alive.filter(a => S.clearShot(P.x, PADY - 10, a.x + 16, a.y + 9)), from = open.length ? open : alive, k = from[Math.floor(st.rng() * from.length)]; st.tx = k.x + 16; st.ty = k.y + 9; if (!open.length || S.idle > 6) { st.tx = st.rng() * FW; st.ty = 100 + st.rng() * 300; } } else { st.tx = FW / 2; st.ty = 200; }
    }
    let want = P.x;
    if (stuck) {
      st.wait += dt; want = P.x; if (st.wait > 0.3) { S.launch(); st.wait = 0; }
    } else if (bt) {
      const t = (PADY - BR - bt.y) / Math.max(1, bt.vy); let xl = bt.vx !== 0 || bt.vy > 0 ? bt.x + bt.vx * (bt.vy > 0 ? t : 0) : bt.x;
      if (bt.vy <= 0) xl = bt.x; else { const W2 = FW - 2 * BR, u = (((xl - BR) % (2 * W2)) + 2 * W2) % (2 * W2); xl = BR + (u <= W2 ? u : 2 * W2 - u); }
      const ang = Math.atan2(st.tx - xl, Math.max(60, PADY - st.ty)), rel = clamp(ang / 1.13, -0.8, 0.8);
      want = xl - rel * (P.w / 2 + BR * 0.6) * 0.9;
      if (S.fx.sticky > 0 && S.balls.some(b => b.stuck)) S.launch();
    }
    const eta = bt && bt.vy > 0 ? (PADY - bt.y) / bt.vy : 9;
    let lo = P.w / 2, hi = FW - P.w / 2;
    for (const bu of S.bullets) {
      if (bu.vy <= 0 || bu.y > PADY + PADH + 6) continue; const tb = Math.max(0, (PADY - bu.y) / bu.vy); if (tb > 0.9) continue;
      if (eta < tb - 0.08 && eta < 0.7) continue;
      const xb = bu.x + bu.vx * tb, half = P.w / 2 + 7;
      if (st.x <= xb) hi = Math.min(hi, xb - half); else lo = Math.max(lo, xb + half);
    }
    if (lo > hi) { const m = (lo + hi) / 2; lo = hi = m; }
    want = clamp(want, lo, hi);
    want = clamp(want, P.w / 2, FW - P.w / 2);
    const step = (maxSpeed || 1500) * dt; st.x += clamp(want - st.x, -step, step); S.setTarget(st.x);
  }

  // ---------- rendering helpers ----------
  const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  const shade = (h, a) => { const c = hex(h), t = a < 0 ? 0 : 255, p = Math.abs(a); return 'rgb(' + c.map(v => Math.round(v + (t - v) * p)).join(',') + ')'; };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };

  function drawBrick(g, ch, col, hp, mhp) {
    const base = brickBase(ch, col), x = 1, y = 1, w = BW - 2, h = BH - 2, cx = BW / 2, cy = BH / 2;
    const bar = (a, b, c, d, f) => { g.fillStyle = f; g.fillRect(a, b, c, d); };
    const disc = (a, b, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(a, b, r, 0, 7); g.fill(); };
    rr(g, x, y, w, h, 3); g.fillStyle = base; g.fill();
    g.save(); g.clip();
    bar(x, y, w, 3, 'rgba(255,255,255,.34)'); bar(x, y + h - 3.5, w, 3.5, 'rgba(0,0,0,.28)'); bar(x, y, 1.5, h, 'rgba(255,255,255,.18)'); bar(x + w - 1.5, y, 1.5, h, 'rgba(0,0,0,.2)');
    if (ch === '2' || ch === '3') { rr(g, x + 4, y + 4, w - 8, h - 8, 2); g.fillStyle = hp > 1 ? 'rgba(0,0,0,.22)' : 'rgba(255,255,255,.18)'; g.fill(); if (hp > 1) { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; g.stroke(); } }
    if (ch === 'i') { [6, BW - 6].forEach(px => { disc(px, cy, 2.4, '#4d545f'); disc(px - 0.5, cy - 0.5, 1, '#d5dae2'); }); bar(11, cy - 1, 10, 2, 'rgba(0,0,0,.22)'); }
    if (ch === 'a') { g.strokeStyle = 'rgba(40,52,72,.55)'; g.lineWidth = 1.5; g.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7); for (let i = 0; i < 4; i++) bar(cx - 9.5 + i * 5, cy - 2, 3.5, 4, i < hp ? '#2b3850' : 'rgba(255,255,255,.55)'); }
    if (ch === 'x') { disc(cx - 1, cy + 1, 5, '#160606'); disc(cx - 3, cy - 1, 1.3, 'rgba(255,255,255,.6)'); g.strokeStyle = '#ffd98a'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(cx + 2, cy - 3); g.quadraticCurveTo(cx + 6, cy - 7, cx + 9, cy - 4); g.stroke(); disc(cx + 9, cy - 4, 1.7, '#fff2b0'); }
    if (ch === 'c') { g.fillStyle = '#4a3200'; g.beginPath(); g.moveTo(cx + 2, 2.5); g.lineTo(cx - 4, cy + 1); g.lineTo(cx, cy + 1); g.lineTo(cx - 2, BH - 2.5); g.lineTo(cx + 4, cy - 1); g.lineTo(cx, cy - 1); g.closePath(); g.fill(); }
    if (ch === 'r') { bar(cx - 5, cy - 1.5, 10, 3, '#fff'); bar(cx - 1.5, cy - 5, 3, 10, '#fff'); if (hp < mhp) bar(x, y, w, h, 'rgba(0,0,0,.25)'); }
    if (ch === 'S') { disc(cx - 5, cy, 3.6, '#5b3200'); disc(cx - 5, cy, 1.4, base); bar(cx - 2, cy - 1.2, 11, 2.4, '#5b3200'); bar(cx + 5, cy, 2, 4, '#5b3200'); }
    if (ch === 'L') { g.strokeStyle = '#fbbf24'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy - 1, 3, Math.PI, 0); g.stroke(); bar(cx - 4.5, cy - 1, 9, 6.5, '#fbbf24'); bar(cx - 0.8, cy + 1, 1.6, 2.4, '#3b2a00'); }
    if (hp < mhp && ch !== 'i' && ch !== 'r') { g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx - 8, 1); g.lineTo(cx - 4, 7); g.lineTo(cx - 8, 11); g.lineTo(cx - 5, BH - 1); g.moveTo(cx + 8, 2); g.lineTo(cx + 5, 8); g.lineTo(cx + 8, 12); g.stroke(); }
    g.restore();
  }

  function icon(g, t, s) {
    g.save(); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = s * 0.28; g.lineCap = 'round'; g.lineJoin = 'round';
    if (t === 'multi') { [[-0.55, 0.35], [0.55, 0.35], [0, -0.55]].forEach(p => { g.beginPath(); g.arc(p[0] * s, p[1] * s, s * 0.3, 0, 7); g.fill(); }); }
    else if (t === 'wide') { g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.moveTo(-s * 0.55, -s * 0.45); g.lineTo(-s, 0); g.lineTo(-s * 0.55, s * 0.45); g.moveTo(s * 0.55, -s * 0.45); g.lineTo(s, 0); g.lineTo(s * 0.55, s * 0.45); g.stroke(); }
    else if (t === 'laser') { g.beginPath(); g.moveTo(-s * 0.5, s * 0.8); g.lineTo(-s * 0.5, -s * 0.7); g.moveTo(s * 0.5, s * 0.8); g.lineTo(s * 0.5, -s * 0.7); g.stroke(); }
    else if (t === 'sticky') { g.beginPath(); g.arc(0, -s * 0.15, s * 0.6, 0, 7); g.stroke(); g.beginPath(); g.arc(0, s * 0.7, s * 0.2, 0, 7); g.fill(); }
    else if (t === 'slow') { g.beginPath(); g.arc(0, 0, s * 0.8, 0, 7); g.stroke(); g.beginPath(); g.moveTo(0, -s * 0.5); g.lineTo(0, 0); g.lineTo(s * 0.4, s * 0.25); g.stroke(); }
    else if (t === 'fire') { g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * 0.9, -s * 0.1, s * 0.5, s * 0.6); g.quadraticCurveTo(0, s * 1.0, -s * 0.5, s * 0.6); g.quadraticCurveTo(-s * 0.8, 0, -s * 0.1, -s * 0.3); g.quadraticCurveTo(0, -s * 0.6, 0, -s); g.fill(); }
    else if (t === 'shield') { g.beginPath(); g.moveTo(0, -s * 0.9); g.lineTo(s * 0.75, -s * 0.5); g.quadraticCurveTo(s * 0.75, s * 0.5, 0, s * 0.95); g.quadraticCurveTo(-s * 0.75, s * 0.5, -s * 0.75, -s * 0.5); g.closePath(); g.stroke(); }
    else if (t === 'life') { g.beginPath(); g.moveTo(-s * 0.7, 0); g.lineTo(s * 0.7, 0); g.moveTo(0, -s * 0.7); g.lineTo(0, s * 0.7); g.stroke(); }
    g.restore();
  }

  function paintBg(g, w) {
    g.fillStyle = w.bg; g.fillRect(-1000, -400, FW + 2000, FH + 800);
    // a quiet masonry pattern behind the playfield, painted once
    g.fillStyle = 'rgba(255,255,255,.028)';
    for (let r = 0, y = TOP; y < FH + 40; y += 30, r++) for (let x = (r % 2) * -30; x < FW; x += 60) { const a = Math.max(0, x + 1), b = Math.min(FW, x + 59); if (b > a) g.fillRect(a, y + 1, b - a, 28); }
  }

  // ---------- the game ----------
  const game = {
    id: 'brick-pong',
    title: 'Brick Pong',
    tagline: '60 levels. 6 bosses. Break it all.',
    how: 'Drag to slide the paddle and tap to launch. Bounce the ball into the bricks and catch the power-ups they drop. Clear 60 hand-built levels and beat a boss every 10 levels, or switch to Versus Wall for an endless rally.',
    colors: ['#d63a2f', '#101014'],
    kind: 'solo',
    cat: 'arcade',
    players: { min: 1, max: 1 },
    modes: [],
    core: { COUNT, PACK, preview, genLevel, genPong, checkLevel, createSim, botStep, newBot, WORLDS, INTRO, HP, FW, FH, PADY, BR, C },

    cover() {
      return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#101014"/><path d="M0 0H512V512H494V20H18V512H0z" fill="#7d828c"/><rect x="36" y="70" width="58" height="30" fill="#d63a2f"/><path d="M36 100V70H94l-5 5H41v20z" fill="#fff" opacity=".35"/><path d="M36 100l5-5H89V75l5-5v30z" fill="#000" opacity=".32"/><rect x="99" y="70" width="58" height="30" fill="#d63a2f"/><path d="M99 100V70H157l-5 5H104v20z" fill="#fff" opacity=".35"/><path d="M99 100l5-5H152V75l5-5v30z" fill="#000" opacity=".32"/><rect x="162" y="70" width="58" height="30" fill="#d63a2f"/><path d="M162 100V70H220l-5 5H167v20z" fill="#fff" opacity=".35"/><path d="M162 100l5-5H215V75l5-5v30z" fill="#000" opacity=".32"/><rect x="225" y="70" width="58" height="30" fill="#d63a2f"/><path d="M225 100V70H283l-5 5H230v20z" fill="#fff" opacity=".35"/><path d="M225 100l5-5H278V75l5-5v30z" fill="#000" opacity=".32"/><rect x="288" y="70" width="58" height="30" fill="#d63a2f"/><path d="M288 100V70H346l-5 5H293v20z" fill="#fff" opacity=".35"/><path d="M288 100l5-5H341V75l5-5v30z" fill="#000" opacity=".32"/><rect x="351" y="70" width="58" height="30" fill="#d63a2f"/><path d="M351 100V70H409l-5 5H356v20z" fill="#fff" opacity=".35"/><path d="M351 100l5-5H404V75l5-5v30z" fill="#000" opacity=".32"/><rect x="414" y="70" width="58" height="30" fill="#d63a2f"/><path d="M414 100V70H472l-5 5H419v20z" fill="#fff" opacity=".35"/><path d="M414 100l5-5H467V75l5-5v30z" fill="#000" opacity=".32"/><rect x="36" y="106" width="58" height="30" fill="#e8842a"/><path d="M36 136V106H94l-5 5H41v20z" fill="#fff" opacity=".35"/><path d="M36 136l5-5H89V111l5-5v30z" fill="#000" opacity=".32"/><rect x="99" y="106" width="58" height="30" fill="#e8842a"/><path d="M99 136V106H157l-5 5H104v20z" fill="#fff" opacity=".35"/><path d="M99 136l5-5H152V111l5-5v30z" fill="#000" opacity=".32"/><rect x="162" y="106" width="58" height="30" fill="#e8842a"/><path d="M162 136V106H220l-5 5H167v20z" fill="#fff" opacity=".35"/><path d="M162 136l5-5H215V111l5-5v30z" fill="#000" opacity=".32"/><rect x="225" y="106" width="58" height="30" fill="#e8842a"/><path d="M225 136V106H283l-5 5H230v20z" fill="#fff" opacity=".35"/><path d="M225 136l5-5H278V111l5-5v30z" fill="#000" opacity=".32"/><rect x="288" y="106" width="58" height="30" fill="#e8842a"/><path d="M288 136V106H346l-5 5H293v20z" fill="#fff" opacity=".35"/><path d="M288 136l5-5H341V111l5-5v30z" fill="#000" opacity=".32"/><rect x="351" y="106" width="58" height="30" fill="#e8842a"/><path d="M351 136V106H409l-5 5H356v20z" fill="#fff" opacity=".35"/><path d="M351 136l5-5H404V111l5-5v30z" fill="#000" opacity=".32"/><rect x="414" y="106" width="58" height="30" fill="#e8842a"/><path d="M414 136V106H472l-5 5H419v20z" fill="#fff" opacity=".35"/><path d="M414 136l5-5H467V111l5-5v30z" fill="#000" opacity=".32"/><rect x="36" y="142" width="58" height="30" fill="#eac435"/><path d="M36 172V142H94l-5 5H41v20z" fill="#fff" opacity=".35"/><path d="M36 172l5-5H89V147l5-5v30z" fill="#000" opacity=".32"/><rect x="99" y="142" width="58" height="30" fill="#eac435"/><path d="M99 172V142H157l-5 5H104v20z" fill="#fff" opacity=".35"/><path d="M99 172l5-5H152V147l5-5v30z" fill="#000" opacity=".32"/><rect x="162" y="142" width="58" height="30" fill="#eac435"/><path d="M162 172V142H220l-5 5H167v20z" fill="#fff" opacity=".35"/><path d="M162 172l5-5H215V147l5-5v30z" fill="#000" opacity=".32"/><rect x="225" y="142" width="58" height="30" fill="#eac435"/><path d="M225 172V142H283l-5 5H230v20z" fill="#fff" opacity=".35"/><path d="M225 172l5-5H278V147l5-5v30z" fill="#000" opacity=".32"/><rect x="288" y="142" width="58" height="30" fill="#eac435"/><path d="M288 172V142H346l-5 5H293v20z" fill="#fff" opacity=".35"/><path d="M288 172l5-5H341V147l5-5v30z" fill="#000" opacity=".32"/><rect x="351" y="142" width="58" height="30" fill="#eac435"/><path d="M351 172V142H409l-5 5H356v20z" fill="#fff" opacity=".35"/><path d="M351 172l5-5H404V147l5-5v30z" fill="#000" opacity=".32"/><rect x="414" y="142" width="58" height="30" fill="#eac435"/><path d="M414 172V142H472l-5 5H419v20z" fill="#fff" opacity=".35"/><path d="M414 172l5-5H467V147l5-5v30z" fill="#000" opacity=".32"/><rect x="36" y="178" width="58" height="30" fill="#3da843"/><path d="M36 208V178H94l-5 5H41v20z" fill="#fff" opacity=".35"/><path d="M36 208l5-5H89V183l5-5v30z" fill="#000" opacity=".32"/><rect x="99" y="178" width="58" height="30" fill="#3da843"/><path d="M99 208V178H157l-5 5H104v20z" fill="#fff" opacity=".35"/><path d="M99 208l5-5H152V183l5-5v30z" fill="#000" opacity=".32"/><rect x="162" y="178" width="58" height="30" fill="#3da843"/><path d="M162 208V178H220l-5 5H167v20z" fill="#fff" opacity=".35"/><path d="M162 208l5-5H215V183l5-5v30z" fill="#000" opacity=".32"/><rect x="288" y="178" width="58" height="30" fill="#3da843"/><path d="M288 208V178H346l-5 5H293v20z" fill="#fff" opacity=".35"/><path d="M288 208l5-5H341V183l5-5v30z" fill="#000" opacity=".32"/><rect x="351" y="178" width="58" height="30" fill="#3da843"/><path d="M351 208V178H409l-5 5H356v20z" fill="#fff" opacity=".35"/><path d="M351 208l5-5H404V183l5-5v30z" fill="#000" opacity=".32"/><rect x="414" y="178" width="58" height="30" fill="#3da843"/><path d="M414 208V178H472l-5 5H419v20z" fill="#fff" opacity=".35"/><path d="M414 208l5-5H467V183l5-5v30z" fill="#000" opacity=".32"/><rect x="36" y="214" width="58" height="30" fill="#2f74d0"/><path d="M36 244V214H94l-5 5H41v20z" fill="#fff" opacity=".35"/><path d="M36 244l5-5H89V219l5-5v30z" fill="#000" opacity=".32"/><rect x="99" y="214" width="58" height="30" fill="#2f74d0"/><path d="M99 244V214H157l-5 5H104v20z" fill="#fff" opacity=".35"/><path d="M99 244l5-5H152V219l5-5v30z" fill="#000" opacity=".32"/><rect x="162" y="214" width="58" height="30" fill="#2f74d0"/><path d="M162 244V214H220l-5 5H167v20z" fill="#fff" opacity=".35"/><path d="M162 244l5-5H215V219l5-5v30z" fill="#000" opacity=".32"/><rect x="288" y="214" width="58" height="30" fill="#2f74d0"/><path d="M288 244V214H346l-5 5H293v20z" fill="#fff" opacity=".35"/><path d="M288 244l5-5H341V219l5-5v30z" fill="#000" opacity=".32"/><rect x="351" y="214" width="58" height="30" fill="#2f74d0"/><path d="M351 244V214H409l-5 5H356v20z" fill="#fff" opacity=".35"/><path d="M351 244l5-5H404V219l5-5v30z" fill="#000" opacity=".32"/><rect x="414" y="214" width="58" height="30" fill="#2f74d0"/><path d="M414 244V214H472l-5 5H419v20z" fill="#fff" opacity=".35"/><path d="M414 244l5-5H467V219l5-5v30z" fill="#000" opacity=".32"/><circle cx="272" cy="318" r="17" fill="#fff"/><path d="M262 336l-34 52" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".3"/><rect x="150" y="414" width="160" height="30" rx="9" fill="#d9dde6"/><rect x="150" y="414" width="30" height="30" rx="9" fill="#d63a2f"/><rect x="280" y="414" width="30" height="30" rx="9" fill="#d63a2f"/></svg>';
    },

    mount(el, ctx) {
      const D = document, save = ctx.save || { get: (k, d) => d, set() {} };
      const root = D.createElement('div'); root.className = 'g-brick-pong'; el.appendChild(root);
      const cv = D.createElement('canvas'), c = cv.getContext('2d'), bgc = D.createElement('canvas'), bgx = bgc.getContext('2d');
      cv.style.display = 'none'; root.appendChild(cv);
      const mk = (tag, cls, txt) => { const e = D.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
      let VW = 360, VH = 640, dpr = 1, sc = 1, ox = 0, oy = 0, bgWorld = -1, sprites = {}, spKey = '';
      let mode = save.get('bp.mode', 'campaign'), screen = 'menu', sim = null, lvNum = 0, paused = false, raf = 0, last = 0, introT = 0, destroyed = false, ls = null, how = null, ov = null;
      let shake = 0, flash = 0, flashCol = '#f00', wallFl = 0, parts = [], rings = [], texts = [], trails = new Map(), bestFlag = false;
      const keys = {}, sfxAt = {};
      const sfx = (n, gap) => { const t = performance.now(); if (t - (sfxAt[n] || 0) < (gap || 45)) return; sfxAt[n] = t; try { ctx.sfx && ctx.sfx(n); } catch (e) { } };

      // menu
      const menu = mk('div', 'bp-menu'), top = mk('div', 'bp-top'), seg = mk('div', 'seg');
      const bCam = mk('button', 'btn sm', 'Campaign'), bWall = mk('button', 'btn sm', 'Versus Wall'), bHelp = mk('button', 'btn sm bp-help', '?');
      bHelp.setAttribute('aria-label', 'How to play');
      seg.append(bCam, bWall); top.append(seg, bHelp);
      const lsHost = mk('div', 'bp-ls'), wallPanel = mk('div', 'bp-wall');
      menu.append(top, lsHost, wallPanel); root.appendChild(menu);
      const wBest = mk('div', 'bp-big'), wLast = mk('div', 'bp-lbl'), wPlay = mk('button', 'btn primary lg', 'Play Versus Wall');
      wallPanel.append(mk('h2', '', 'Versus Wall'), mk('p', '', 'The back wall fires every ball straight back. Each return makes the rally faster and bricks grow back. Score attack with three lives.'), mk('div', 'bp-lbl', 'Best score'), wBest, wLast, wPlay);
      function setMode(m) {
        mode = m; save.set('bp.mode', m);
        bCam.classList.toggle('sel', m === 'campaign'); bWall.classList.toggle('sel', m === 'wall');
        lsHost.style.display = m === 'campaign' ? '' : 'none'; wallPanel.style.display = m === 'wall' ? '' : 'none';
        const b = save.get('bp.wall', 0) | 0; wBest.textContent = b.toLocaleString(); wLast.textContent = save.get('bp.wallRally', 0) ? 'Best rally ' + save.get('bp.wallRally', 0) : 'No score yet';
      }
      bCam.onclick = () => { sfx('tap'); setMode('campaign'); }; bWall.onclick = () => { sfx('tap'); setMode('wall'); };
      wPlay.onclick = () => { sfx('tap'); startRun('wall', 0); };
      if (A && A.ui && A.ui.levelSelect) ls = A.ui.levelSelect(lsHost, { count: COUNT, pack: PACK, packs: WORLDS.map(w => w.name), preview, save, title: 'Brick Pong', onPick: l => startRun('campaign', l) });
      const howSteps = ['Drag anywhere to slide the paddle. Tap to launch the ball.', 'Where the ball lands on the paddle sets its angle. Hit the edge for a sharp angle.', 'Catch falling capsules: multi-ball, wide paddle, lasers, catch, slow, fireball, shield, extra life.', 'Clear every breakable brick for stars. Fewer lost lives, speed and combos earn more stars.', 'Every 10th level is a boss. Hit its yellow cores and dodge its shots.'];
      const mkHow = () => { try { how = A && A.ui && A.ui.howTo ? A.ui.howTo(root, { title: 'How to play', steps: howSteps, key: 'brick-pong' }) : null; } catch (e) { how = null; } };
      bHelp.onclick = () => { if (how) how.show(); };
      setMode(mode); mkHow();

      // layout
      function fit() {
        const sz = ctx.size && ctx.size.w ? ctx.size : { w: el.clientWidth, h: el.clientHeight };
        VW = Math.max(160, sz.w | 0); VH = Math.max(200, sz.h | 0); dpr = Math.min(2, window.devicePixelRatio || 1);
        cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr); bgc.width = cv.width; bgc.height = cv.height;
        sc = Math.min(VW / FW, VH / FH); ox = (VW - FW * sc) / 2; oy = (VH - FH * sc) / 2; bgWorld = -1; sprites = {};
      }
      fit(); if (ctx.onResize) ctx.onResize(fit);
      function worldOf() { return WORLDS[sim && !sim.pong ? sim.lv.w : 0]; }
      function ensureBg() {
        const wi = sim ? (sim.pong ? 4 : sim.lv.w) : 0; if (bgWorld === wi) return; bgWorld = wi;
        bgx.setTransform(1, 0, 0, 1, 0, 0); bgx.clearRect(0, 0, bgc.width, bgc.height);
        bgx.setTransform(sc * dpr, 0, 0, sc * dpr, ox * dpr, oy * dpr); paintBg(bgx, WORLDS[wi]);
        bgx.setTransform(1, 0, 0, 1, 0, 0);
      }
      function sprite(k, W) {
        const key = k.ch + k.col + '_' + k.hp, s = sprites[key]; if (s) return s;
        const cs = D.createElement('canvas'), z = sc * dpr; cs.width = Math.ceil(BW * z) + 2; cs.height = Math.ceil(BH * z) + 2;
        const g = cs.getContext('2d'); g.scale(z, z); drawBrick(g, k.ch, k.col, k.hp, k.mhp); return (sprites[key] = cs);
      }

      // particles
      function burst(x, y, col, n, spd, size, grav) { for (let i = 0; i < n && parts.length < 420; i++) { const a = Math.random() * 6.283, v = spd * (0.35 + Math.random() * 0.8); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - spd * 0.2, life: 0.4 + Math.random() * 0.5, max: 0.9, s: size * (0.5 + Math.random()), col, g: grav == null ? 520 : grav, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14 }); } }
      const ring = (x, y, col, r, life) => { if (rings.length < 30) rings.push({ x, y, col, r, life: life || 0.4, max: life || 0.4 }); };
      const floatText = (x, y, s, col) => { if (texts.length < 12) texts.push({ x, y, s, col, life: 0.9 }); };
      const brickCol = (col, ch) => brickBase(ch, col);

      function handleEvents() {
        const W = worldOf();
        for (const e of sim.ev) {
          switch (e.k) {
            case 'launch': sfx('whoosh'); break;
            case 'pad': sfx('place'); ring(e.x, e.y, W.acc, 6, 0.3); burst(e.x, e.y, W.acc, 6, 160, 2, 200); shake = Math.max(shake, 1.5); break;
            case 'catch': sfx('place'); break;
            case 'wall': sfx('tap', 80); burst(e.x, e.y, '#fff', 3, 70, 1.6, 0); break;
            case 'back': sfx('tap', 60); wallFl = 1; burst(e.x, e.y, W.acc, 6, 120, 2, 0); if (e.a % 5 === 0) floatText(e.x, e.y + 24, 'Rally ' + e.a, '#fff'); break;
            case 'hit': sfx('tap'); burst(e.x, e.y, brickCol(e.a, e.b), 4, 110, 2, 300); break;
            case 'thud': sfx('tick', 70); burst(e.x, e.y, '#cbd5e1', 3, 90, 1.5, 100); break;
            case 'break': sfx('pop', 35); burst(e.x, e.y, brickCol(e.a, e.b), 11, 210, 3.4); ring(e.x, e.y, brickCol(e.a, e.b), 5, 0.3); shake = Math.max(shake, 1.8); if (sim.combo > 0 && sim.combo % 8 === 0) floatText(e.x, e.y - 8, 'x' + sim.combo, '#ffd166'); break;
            case 'boom': sfx('bad'); burst(e.x, e.y, '#fb923c', 26, 300, 3.4); burst(e.x, e.y, '#fde047', 14, 220, 2.4); ring(e.x, e.y, '#fb923c', 10, 0.5); ring(e.x, e.y, '#fde047', 6, 0.35); shake = Math.max(shake, 6); break;
            case 'pu': sfx('good'); ring(e.x, e.y, PU[e.a], 8, 0.5); burst(e.x, e.y, PU[e.a], 12, 180, 2.4, 100); floatText(e.x, e.y - 14, PU_NAME[e.a], PU[e.a]); break;
            case 'lose': sfx('lose'); flash = 1; flashCol = '#ef4444'; shake = Math.max(shake, 9); burst(sim.pad.x, FH - 20, '#ef4444', 18, 260, 3); break;
            case 'hurt': sfx('bad'); flash = 0.8; flashCol = '#ef4444'; shake = Math.max(shake, 8); burst(e.x, e.y, '#ef4444', 14, 220, 3); break;
            case 'laser': sfx('tick', 110); break;
            case 'shield': sfx('good'); ring(e.x, SHY, '#2dd4bf', 10, 0.5); burst(e.x, SHY, '#2dd4bf', 12, 200, 2.4, 100); break;
            case 'portal': sfx('flip', 80); ring(e.x, e.y, '#67e8f9', 4, 0.35); burst(e.x, e.y, '#67e8f9', 8, 130, 2, 0); break;
            case 'switch': sfx('good'); ring(e.x, e.y, '#fbbf24', 8, 0.6); burst(e.x, e.y, '#fbbf24', 16, 220, 2.6); floatText(e.x, e.y - 12, 'Locks open', '#fbbf24'); shake = Math.max(shake, 3); break;
            case 'heal': burst(e.x, e.y, '#4ade80', 3, 40, 1.6, -40); break;
            case 'spawn': ring(e.x, e.y, W.acc, 4, 0.3); break;
            case 'bosshit': sfx('pop'); sfx('bad', 100); burst(e.x, e.y, '#fff', 18, 280, 3); ring(e.x, e.y, '#fde047', 10, 0.45); shake = Math.max(shake, 7); break;
            case 'phase': sfx('win'); flash = 0.9; flashCol = '#ffffff'; shake = Math.max(shake, 12); ring(e.x, e.y, W.acc, 20, 0.8); burst(e.x, e.y, W.acc, 40, 340, 3.6); floatText(FW / 2, 250, 'Phase ' + (e.a + 1), '#fff'); break;
            case 'bossdead': sfx('win'); flash = 1; flashCol = '#ffffff'; shake = 16; for (let i = 0; i < 6; i++) { burst(e.x + (Math.random() - 0.5) * 120, e.y + (Math.random() - 0.5) * 40, PAL[i % 5], 26, 340, 4); ring(e.x + (Math.random() - 0.5) * 120, e.y, PAL[i % 5], 14, 0.9); } break;
            case 'bossfire': sfx('whoosh', 120); break;
            case 'win': sfx('win'); break;
          }
        }
        sim.ev.length = 0;
      }

      // drawing
      function drawField(g, W, t) {
        // riveted frame around the field
        const wallC = sim.pong && wallFl > 0.1 ? '#ffffff' : '#7d828c';
        g.fillStyle = '#7d828c'; g.fillRect(-8, TOP - 8, 8, FH - TOP + 8); g.fillRect(FW, TOP - 8, 8, FH - TOP + 8);
        g.fillStyle = wallC; g.fillRect(-8, TOP - 8, FW + 16, 8);
        g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-8, TOP - 8, FW + 16, 2); g.fillRect(-8, TOP - 8, 2, FH); g.fillRect(FW, TOP, 2, FH - TOP);
        g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(-2, TOP, 2, FH - TOP); g.fillRect(FW + 6, TOP - 8, 2, FH); g.fillRect(0, TOP - 2, FW, 2);
        for (let y = TOP + 20; y < FH; y += 48) { g.fillRect(-5.5, y, 3, 3); g.fillRect(FW + 2.5, y, 3, 3); }
        // wells and portals
        sim.wells.forEach(w => { const col = w.dir < 0 ? '244,114,182' : '129,140,248'; g.fillStyle = 'rgba(' + col + ',.1)'; g.beginPath(); g.arc(w.x, w.y, 72, 0, 7); g.fill(); g.strokeStyle = 'rgba(' + col + ',.8)'; g.lineWidth = 1.5; for (let i = 0; i < 3; i++) { const f = ((t * 0.7 + i / 3) % 1); const r = w.dir < 0 ? 8 + f * 40 : 48 - f * 40; g.globalAlpha = 1 - f; g.beginPath(); g.arc(w.x, w.y, r, 0, 7); g.stroke(); } g.globalAlpha = 1; g.fillStyle = '#fff'; g.beginPath(); g.arc(w.x, w.y, 3, 0, 7); g.fill(); });
        sim.ports.forEach((p, i) => { const col = i % 2 ? '#fb923c' : '#22d3ee'; g.save(); g.translate(p.x, p.y); g.fillStyle = col; g.globalAlpha = 0.25; g.beginPath(); g.arc(0, 0, 17, 0, 7); g.fill(); g.globalAlpha = 1; g.strokeStyle = col; g.lineWidth = 2.4; g.rotate(t * 3); g.beginPath(); g.ellipse(0, 0, 14, 7, 0, 0.3, 5.5); g.stroke(); g.rotate(-t * 5); g.lineWidth = 1.6; g.beginPath(); g.ellipse(0, 0, 8, 4, 0, 0.5, 5.2); g.stroke(); g.restore(); });
      }
      function drawBricks(g, W, t) {
        for (const k of sim.bricks) {
          if (k.dead) continue;
          let a = 1;
          if (k.ch === 'g') { const ph = (t + k.gp) % 3.4; a = ph < 1.9 ? 1 : ph < 2.1 ? 1 - (ph - 1.9) / 0.2 * 0.8 : ph < 3.15 ? 0.2 : 0.2 + (ph - 3.15) / 0.25 * 0.8; }
          if (k.ch === 'k') {
            g.save(); g.translate(k.x + 16, k.y + 9); g.rotate(k.ang); rr(g, -15, -5, 30, 10, 5); g.fillStyle = '#e2a93b'; g.fill(); g.strokeStyle = 'rgba(0,0,0,.5)'; g.stroke(); g.fillStyle = '#fff'; g.globalAlpha = 0.5; g.fillRect(-12, -3.5, 24, 2); g.globalAlpha = 1; g.fillStyle = '#7c2d12'; g.beginPath(); g.arc(0, 0, 3.6, 0, 7); g.fill(); if (k.hp < k.mhp) { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 1.4, 0, 7); g.fill(); } g.restore();
            if (k.hit > 0) { g.fillStyle = 'rgba(255,255,255,' + k.hit * 4 + ')'; g.beginPath(); g.arc(k.x + 16, k.y + 9, 14, 0, 7); g.fill(); }
            continue;
          }
          const s = sprite(k, W), sp = k.hit > 0 ? 1 + k.hit * 0.5 : 1;
          g.globalAlpha = a;
          if (sp !== 1) { g.save(); g.translate(k.x + 16, k.y + 9); g.scale(sp, sp); g.drawImage(s, -16, -9, BW + 2 / (sc * dpr), BH + 2 / (sc * dpr)); g.restore(); }
          else g.drawImage(s, k.x, k.y, s.width / (sc * dpr), s.height / (sc * dpr));
          if (k.hit > 0) { g.fillStyle = 'rgba(255,255,255,' + Math.min(0.7, k.hit * 5) + ')'; rr(g, k.x + 0.5, k.y + 0.5, BW - 1, BH - 1, 4); g.fill(); }
          if (k.ch === 'g') { g.strokeStyle = 'rgba(255,255,255,.6)'; g.setLineDash([3, 3]); g.lineWidth = 1; rr(g, k.x + 0.5, k.y + 0.5, BW - 1, BH - 1, 4); g.stroke(); g.setLineDash([]); }
          if (k.ch === 'x' && ((t * 3 + k.c) % 2) < 1) { g.fillStyle = '#ffffff'; g.fillRect(k.x + 24, k.y + 4, 2, 2); }
          
          if (k.ch === 'r' && k.hp < k.mhp) { g.globalAlpha = 0.5 + 0.4 * Math.sin(t * 8); g.strokeStyle = '#86efac'; g.lineWidth = 1.5; rr(g, k.x, k.y, BW, BH, 4); g.stroke(); }
          g.globalAlpha = 1;
        }
      }
      function drawBoss(g, W, t) {
        const B = sim.boss; if (!B || B.dead) return;
        const x = B.x - B.w / 2, y = B.y - B.h / 2, r = x + B.w, b = y + B.h;
        const hull = () => { g.beginPath(); g.moveTo(x + 14, y); g.lineTo(r - 14, y); g.lineTo(r, y + 14); g.lineTo(r, b - 14); g.lineTo(r - 18, b); g.lineTo(x + 18, b); g.lineTo(x, b - 14); g.lineTo(x, y + 14); g.closePath(); };
        g.save(); g.translate(3, 7); hull(); g.fillStyle = 'rgba(0,0,0,.4)'; g.fill(); g.translate(-3, -7);
        hull(); g.fillStyle = B.flash > 0 ? '#ffffff' : W.hull; g.fill(); g.clip();
        g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x, y, B.w, 8); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x, b - 12, B.w, 12);
        g.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 1; i < 5; i++) g.fillRect(x + i * B.w / 5 - 1, y, 2, B.h);
        g.fillRect(x, y + 17, B.w, 2);
        g.fillStyle = 'rgba(255,255,255,.4)'; for (let i = 0; i < 5; i++) { g.fillRect(x + i * B.w / 5 + 6, y + 11, 3, 3); g.fillRect(x + (i + 1) * B.w / 5 - 9, y + 11, 3, 3); }
        // eye slit tracks the paddle
        g.fillStyle = '#0c0e14'; g.fillRect(B.x - 30, y + 22, 60, 9);
        g.fillStyle = '#ff5a4a'; g.fillRect(B.x - 6 + clamp((sim.pad.x - B.x) / 6, -20, 20), y + 24, 12, 5);
        g.restore();
        B.wk.forEach(w => {
          const wx = B.x + w.ox, wy = B.y + w.oy, disc = (rad, f) => { g.fillStyle = f; g.beginPath(); g.arc(wx, wy, rad, 0, 7); g.fill(); };
          disc(w.r, '#14161d'); disc(w.r - 2.5, '#9aa1ad');
          if (w.open) { disc(w.r - 5, '#ffd23f'); disc((w.r - 5) * (0.5 + 0.08 * Math.sin(t * 9)), '#d62b1f'); disc(2.5, '#fff'); }
          else { disc(w.r - 5, '#3a404d'); g.fillStyle = '#14161d'; g.fillRect(wx - w.r + 5, wy - 1, (w.r - 5) * 2, 2); }
        });
        const bw = 150, bx = FW - 10 - bw; g.fillStyle = '#0c0e14'; g.fillRect(bx - 2, 51, bw + 4, 12); g.fillStyle = '#e2483a'; g.fillRect(bx, 53, Math.max(2, bw * B.hp / B.max), 8);
        g.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 1; i < 3; i++) g.fillRect(bx + bw * i / 3 - 0.5, 53, 1, 8);
      }
      function drawPaddle(g, W, t) {
        const P = sim.pad, w = P.w, x = P.x - w / 2, y = PADY, sq = P.sq, hh = PADH * (1 - sq * 0.25);
        if (P.inv > 0 && Math.floor(t * 14) % 2) g.globalAlpha = 0.4;
        const col = sim.fx.sticky > 0 ? PU.sticky : sim.fx.laser > 0 ? PU.laser : '#d9dde6', top = y + (PADH - hh);
        rr(g, x, top, w, hh, 4); g.fillStyle = col; g.fill();
        g.fillStyle = '#d63a2f'; rr(g, x, top, 11, hh, 4); g.fill(); rr(g, x + w - 11, top, 11, hh, 4); g.fill();
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 3, top + hh - 3, w - 6, 3);
        if (sim.fx.laser > 0) { g.fillStyle = '#fecaca'; g.fillRect(x + 3, y - 6, 6, 8); g.fillRect(x + w - 9, y - 6, 6, 8); }
        g.globalAlpha = 1;
        if (sim.fx.shield > 0) { const a = Math.min(1, sim.fx.shield / 3); g.fillStyle = 'rgba(45,212,191,' + (0.25 * a) + ')'; g.fillRect(0, SHY - 2, FW, 6); g.fillStyle = 'rgba(153,246,228,' + (0.9 * a) + ')'; g.fillRect(0, SHY, FW, 2); }
      }
      function drawBalls(g) {
        const col = sim.fx.fire > 0 ? '#ff8a2a' : '#ffffff';
        for (const b of sim.balls) {
          let tr = trails.get(b); if (!tr) { tr = []; trails.set(b, tr); }
          if (!b.stuck && sim.fx.fire > 0) { tr.push([b.x, b.y]); if (tr.length > 8) tr.shift(); } else tr.length = 0;
          g.fillStyle = col;
          for (let i = 0; i < tr.length; i++) { const f = i / tr.length; g.globalAlpha = f * 0.45; g.beginPath(); g.arc(tr[i][0], tr[i][1], BR * (0.4 + f * 0.6), 0, 7); g.fill(); }
          g.globalAlpha = 1; g.beginPath(); g.arc(b.x, b.y, BR, 0, 7); g.fill();
        }
        for (const k of [...trails.keys()]) if (!sim.balls.includes(k)) trails.delete(k);
      }
      function drawCaps(g, t) {
        for (const q of sim.caps) { const col = PU[q.t]; g.save(); g.translate(q.x, q.y); rr(g, -17, -8, 34, 16, 8); g.fillStyle = shade(col, -0.2); g.fill(); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.2; g.stroke(); icon(g, q.t, 5.2); g.restore(); }
        for (const s of sim.shots) { g.fillStyle = '#fecaca'; g.fillRect(s.x - 1.2, s.y - 8, 2.4, 14); }
        for (const b of sim.bullets) { g.fillStyle = '#fff'; g.beginPath(); g.arc(b.x, b.y, 3.4, 0, 7); g.fill(); g.strokeStyle = '#f43f5e'; g.lineWidth = 2; g.stroke(); }
      }
      function drawParts(g, dt) {
        for (const p of parts) { p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; }
        parts = parts.filter(p => p.life > 0);
        for (const p of parts) { const a = Math.min(1, p.life / 0.35); g.globalAlpha = a; g.fillStyle = p.col; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillRect(-p.s / 2, -p.s / 2, p.s, p.s); g.restore(); }
        g.globalAlpha = 1;
        for (const r of rings) { r.life -= dt; const f = 1 - r.life / r.max; g.strokeStyle = r.col; g.globalAlpha = Math.max(0, 1 - f); g.lineWidth = 3 * (1 - f) + 0.5; g.beginPath(); g.arc(r.x, r.y, r.r + f * 34, 0, 7); g.stroke(); }
        rings = rings.filter(r => r.life > 0); g.globalAlpha = 1;
        for (const q of texts) { q.life -= dt; q.y -= 22 * dt; g.globalAlpha = Math.min(1, q.life * 2); g.fillStyle = q.col; g.font = '800 13px Inter,system-ui,sans-serif'; g.textAlign = 'center'; g.fillText(q.s, q.x, q.y); }
        texts = texts.filter(q => q.life > 0); g.globalAlpha = 1;
      }
      function drawHud(g, W) {
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, FW, TOP - 3);
        g.fillStyle = '#d9dde6'; for (let i = 0; i < Math.min(5, sim.lives); i++) { rr(g, 12 + i * 22, 17, 17, 6, 2); g.fill(); }
        g.font = '700 9px system-ui,sans-serif'; g.fillStyle = 'rgba(255,255,255,.55)'; g.textAlign = 'left'; g.fillText('LIVES', 12, 36);
        g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '800 20px Inter,system-ui,sans-serif'; g.fillText(sim.score.toLocaleString(), FW / 2, 24);
        g.font = '700 10px Inter,system-ui,sans-serif'; g.fillStyle = 'rgba(255,255,255,.55)';
        g.fillText(sim.pong ? 'RALLY ' + sim.rally : (sim.lv.boss ? 'BOSS ' : 'LEVEL ') + sim.lv.n + '  -  ' + sim.lv.name.toUpperCase(), FW / 2, 38);
        g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(FW - 24, 22, 15, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(FW - 29, 15, 3.6, 14); g.fillRect(FW - 22, 15, 3.6, 14);
        // power-up chips
        let cx = 10; const F = sim.fx, dur = { wide: 14, laser: 10, sticky: 14, slow: 9, fire: 8, shield: 25 };
        for (const k in dur) if (F[k] > 0) { const col = PU[k]; g.save(); g.translate(cx + 14, TOP + 14); g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 11.5, 0, 7); g.stroke(); g.strokeStyle = col; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, 11.5, -1.57, -1.57 + 6.283 * F[k] / dur[k]); g.stroke(); icon(g, k, 5); g.restore(); cx += 32; }
        if (sim.combo >= 3 && !sim.boss) { g.textAlign = 'right'; g.font = '800 14px Inter,system-ui,sans-serif'; g.fillStyle = '#ffd166'; g.fillText('COMBO x' + sim.combo, FW - 10, TOP + 22); }
        g.textAlign = 'left';
      }
      function render(dt, t) {
        ensureBg();
        c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(bgc, 0, 0);
        const W = worldOf(), shk = save.get('bp.shake', true), sx = shk && shake > 0.2 ? (Math.random() - 0.5) * shake : 0, sy = shk && shake > 0.2 ? (Math.random() - 0.5) * shake : 0;
        c.setTransform(sc * dpr, 0, 0, sc * dpr, (ox + sx * sc) * dpr, (oy + sy * sc) * dpr);
        drawField(c, W, t); drawBricks(c, W, t); drawBoss(c, W, t); drawCaps(c, t); drawPaddle(c, W, t); drawBalls(c); drawParts(c, dt); drawHud(c, W);
        if (flash > 0.01) { c.globalAlpha = flash * 0.35; c.fillStyle = flashCol; c.fillRect(-400, -100, FW + 800, FH + 200); c.globalAlpha = 1; }
        if (!sim.launched && !sim.over && !paused) { c.textAlign = 'center'; c.fillStyle = 'rgba(255,255,255,' + (0.55 + 0.35 * Math.sin(t * 4)) + ')'; c.font = '700 14px Inter,system-ui,sans-serif'; c.fillText(isTouch ? 'Tap to launch' : 'Click or press Space to launch', FW / 2, PADY - 38); c.fillStyle = 'rgba(255,255,255,.6)'; c.font = '600 12px system-ui,sans-serif'; c.fillText(isTouch ? 'Drag anywhere to move the paddle' : 'Move the mouse or use the arrow keys', FW / 2, PADY - 20); c.textAlign = 'left'; }
        if (introT > 0) {
          const a = Math.min(1, introT * 1.6, (1.8 - introT) * 3); c.globalAlpha = Math.max(0, a); c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = '800 34px Inter,system-ui,sans-serif';
          c.fillText(sim.pong ? 'Versus Wall' : sim.lv.name, FW / 2, 400 - (1.8 - introT) * 6); c.font = '600 15px Inter,system-ui,sans-serif'; c.fillStyle = W.acc;
          c.fillText(sim.pong ? 'Keep the rally alive' : (sim.lv.boss ? 'Boss level ' : 'Level ') + sim.lv.n, FW / 2, 426); c.globalAlpha = 1; c.textAlign = 'left';
        }
      }

      // flow
      let isTouch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
      const rng0 = () => Math.random();
      function startRun(kind, n) {
        closeOv(); parts = []; rings = []; texts = []; trails.clear(); shake = 0; flash = 0; paused = false; bestFlag = false;
        sim = createSim(kind === 'wall' ? genPong((Math.random() * 1e6) | 0) : genLevel(n), { rng: rng0 });
        lvNum = kind === 'wall' ? 0 : n; screen = 'play'; bgWorld = -1; menu.style.display = 'none'; cv.style.display = 'block'; introT = 1.8;
        sim.setTarget(FW / 2); last = performance.now(); if (!raf) raf = requestAnimationFrame(frame);
      }
      function toMenu() { closeOv(); screen = 'menu'; sim = null; cv.style.display = 'none'; menu.style.display = ''; if (ls) ls.refresh(); setMode(mode); }
      function closeOv() { if (ov) { ov.remove(); ov = null; } }
      const starSvg = f => `<svg viewBox="0 0 24 24" class="${f ? 'f' : ''}"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2 6.3 20.3l1.2-6.4L2.8 9.5l6.4-.8z"/></svg>`;
      const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
      function card(html, btns) {
        closeOv(); ov = mk('div', 'bp-ov'); const cd = mk('div', 'bp-card'); cd.innerHTML = html; const row = mk('div', 'bp-btns' + (btns.length > 2 ? '' : ' two'));
        btns.forEach(b => { const e = mk('button', 'btn ' + (b.p ? 'primary ' : '') + 'lg block', b.t); e.onclick = () => { sfx('tap'); b.f(); }; row.appendChild(e); });
        cd.appendChild(row); ov.appendChild(cd); root.appendChild(ov);
        const st = cd.querySelectorAll('.bp-stars svg.f'); st.forEach((s, i) => { s.style.animationDelay = (0.25 + i * 0.22) + 's'; });
      }
      function finish() {
        const W = worldOf();
        if (sim.pong) {
          const sc0 = sim.score, prev = save.get('bp.wall', 0) | 0, nb = sc0 > prev;
          if (nb) { save.set('bp.wall', sc0); try { ctx.best && ctx.best.set(sc0); } catch (e) { } }
          const rp = Math.max(save.get('bp.wallRally', 0) | 0, sim.rally); save.set('bp.wallRally', Math.max(rp, sim.maxRally || 0));
          card(`<h3>Run over</h3><div class="sub">${nb ? 'New best score' : 'Nice rally'}</div><div class="bp-rows"><div><span>Score</span><b>${sc0.toLocaleString()}</b></div><div><span>Best</span><b>${Math.max(prev, sc0).toLocaleString()}</b></div><div><span>Longest combo</span><b>${sim.maxCombo}</b></div></div>`, [{ t: 'Play again', p: 1, f: () => startRun('wall', 0) }, { t: 'Back', f: () => { toMenu(); } }]);
          sfx(nb ? 'win' : 'lose'); return;
        }
        if (sim.over === 1) {
          const stars = sim.stars(), lv = sim.lv;
          if (ls) ls.complete(lvNum, stars);
          const fast = sim.t <= lv.par, cmb = sim.maxCombo >= lv.comboT;
          card(`<h3>${lv.boss ? 'Boss defeated' : 'Level cleared'}</h3><div class="sub">${lv.boss ? lv.name : 'Level ' + lvNum + ' - ' + lv.name}</div><div class="bp-stars">${[1, 2, 3].map(i => starSvg(i <= stars)).join('')}</div>
<div class="bp-rows"><div class="ok"><span>Level cleared</span><b>Done</b></div><div class="${sim.lost <= (lv.boss ? 2 : 1) ? 'ok' : ''}"><span>Lose at most ${lv.boss ? 'two lives' : 'one life'}</span><b>${sim.lives} left</b></div><div class="${sim.lost <= (lv.boss ? 2 : 1) && (fast || cmb) ? 'ok' : ''}"><span>Fast or big combo</span><b>${mmss(sim.t)} / ${mmss(lv.par)}, x${sim.maxCombo}/${lv.comboT}</b></div><div><span>Score</span><b>${sim.score.toLocaleString()}</b></div></div>`,
            [lvNum < COUNT ? { t: 'Next level', p: 1, f: () => startRun('campaign', lvNum + 1) } : { t: 'Level map', p: 1, f: toMenu }, { t: 'Replay', f: () => startRun('campaign', lvNum) }, ...(lvNum < COUNT ? [{ t: 'Level map', f: toMenu }] : [])]);
        } else {
          card(`<h3>Out of lives</h3><div class="sub">${sim.lv.boss ? sim.lv.name + ' wins this round' : 'Level ' + lvNum + ' - ' + (sim.left) + ' bricks left'}</div>`, [{ t: 'Try again', p: 1, f: () => startRun('campaign', lvNum) }, { t: 'Level map', f: toMenu }]);
        }
      }
      function pauseCard() {
        if (!sim || sim.over || paused) return; paused = true;
        card('<h3>Paused</h3><div class="sub">' + (sim.pong ? 'Versus Wall' : 'Level ' + lvNum) + '</div>', [{ t: 'Resume', p: 1, f: resume }, { t: sim.pong ? 'Quit run' : 'Restart', f: () => sim.pong ? finishQuit() : startRun('campaign', lvNum) }, ...(sim.pong ? [] : [{ t: 'Level map', f: toMenu }]),
          { t: save.get('bp.shake', true) ? 'Shake: on' : 'Shake: off', f: () => { save.set('bp.shake', !save.get('bp.shake', true)); paused = false; pauseCard(); } },
          { t: 'Finger speed: ' + save.get('bp.sens', 1.15) + 'x', f: () => { const s = [1, 1.15, 1.5, 2]; save.set('bp.sens', s[(s.indexOf(save.get('bp.sens', 1.15)) + 1) % s.length]); paused = false; pauseCard(); } }]);
      }
      function finishQuit() { sim.over = -1; paused = false; finish(); }
      function resume() { paused = false; closeOv(); last = performance.now(); }

      function frame(ts) {
        raf = 0;
        if (destroyed || screen !== 'play') return;
        raf = requestAnimationFrame(frame);
        const dt = Math.min(0.05, (ts - last) / 1000); last = ts;
        if (screen !== 'play' || !sim) return;
        if (!paused) {
          const mv = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0);
          if (mv) { sim.setTarget(clamp(sim.target + mv * 560 * dt, 0, FW)); }
          sim.step(dt);
          if (introT > 0) introT -= dt; wallFl = Math.max(0, wallFl - dt * 4); shake *= Math.pow(0.0008, dt); flash = Math.max(0, flash - dt * 2.5);
          if (sim.maxRally == null || sim.rally > sim.maxRally) sim.maxRally = sim.rally;
        }
        handleEvents();
        if (ov && (paused || (sim && sim.shown === 2))) return;
        render(paused ? 0 : dt, performance.now() / 1000);
        if (sim.over && !ov && !sim.shown) { sim.shown = 1; setTimeout(() => { if (!destroyed && screen === 'play' && sim && sim.shown === 1) { sim.shown = 2; finish(); } }, sim.over === 1 ? 500 : 650); }
      }

      // input
      let drag = null;
      const fx = e => { const r = cv.getBoundingClientRect(); return (e.clientX - r.left - ox) / sc; };
      const fy = e => { const r = cv.getBoundingClientRect(); return (e.clientY - r.top - oy) / sc; };
      cv.addEventListener('pointerdown', e => {
        if (screen !== 'play' || paused || !sim) return;
        isTouch = e.pointerType === 'touch';
        const x = fx(e), y = fy(e);
        if (x > FW - 44 && y < 44 && x < FW + 40) { pauseCard(); return; }
        try { cv.setPointerCapture(e.pointerId); } catch (er) { }
        drag = { id: e.pointerId, sx: x, px: sim.target, t: performance.now(), moved: 0, touch: isTouch };
        if (!isTouch) { sim.setTarget(x); if (sim.launch()) { } }
      });
      cv.addEventListener('pointermove', e => {
        if (screen !== 'play' || paused || !sim) return;
        const x = fx(e);
        if (e.pointerType === 'touch' || (drag && drag.touch)) { if (!drag || drag.id !== e.pointerId) return; drag.moved = Math.max(drag.moved, Math.abs(x - drag.sx)); sim.setTarget(clamp(drag.px + (x - drag.sx) * save.get('bp.sens', 1.15), 0, FW)); }
        else sim.setTarget(clamp(x, 0, FW));
      });
      const up = e => { if (drag && drag.id === e.pointerId) { if (drag.touch && drag.moved < 10 && performance.now() - drag.t < 350 && sim) sim.launch(); drag = null; } };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      const onKey = e => {
        const k = e.key; if (k.length === 1) { keys[k.toLowerCase()] = true; } else keys[k] = true;
        if (screen !== 'play' || !sim) return;
        if (k === ' ' || k === 'Enter' || k === 'ArrowUp') { if (!paused) sim.launch(); e.preventDefault(); }
        if (k === 'ArrowLeft' || k === 'ArrowRight') e.preventDefault();
        if (k === 'p' || k === 'P' || k === 'Escape') { paused ? resume() : pauseCard(); }
      };
      const onKeyUp = e => { const k = e.key; keys[k.length === 1 ? k.toLowerCase() : k] = false; };
      const onVis = () => { if (D.hidden && screen === 'play') pauseCard(); };
      window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKeyUp); D.addEventListener('visibilitychange', onVis);

      return {
        destroy() {
          destroyed = true; cancelAnimationFrame(raf); raf = 0;
          window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKeyUp); D.removeEventListener('visibilitychange', onVis);
          try { ls && ls.destroy(); } catch (e) { } try { how && how.close(); } catch (e) { }
          root.remove();
        }
      };
    }
  };
  if (A && A.register) A.register(game);
})();
