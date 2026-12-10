/* Square Jump: a precision platformer. 42 single-screen levels in 7 worlds.
   The simulation is pure and runs at a fixed 60 Hz (G.sim), so every level is proven in tests/square-jump.test.js.
   Units: one tile is 16, the screen is 24 x 16 tiles, the player is a 12 x 12 square. */
(function(){
  'use strict';

  // Level text, in tiles:  P start, G goal, #x,y,w,h wall, ^ v spikes up/down (x,y,w), < > spikes pointing left/right (x,y,h),
  // c crumble (x,y,w,h), s spring (x,y), k key (x,y), L lock (x,y,w,h), m moving block (x,y,w,h,toX,toY,frames one way)
  const WORLDS = ['Hops', 'Walls', 'Dash', 'Crumble', 'Springs', 'Movers', 'Keys'];
  const LEVELS = [
    // Hops
    ['First steps', 'Hold jump for height. Tap it for a short hop.', 'P2,12 G21,12 #0,13,24,3 #8,11,2,2 #14,10,2,3'],
    ['Mind the gap', 'Falling costs nothing. You are back at once.', 'P2,11 G21,11 #0,12,7,4 #10,12,5,4 #19,12,5,4'],
    ['Stairs', '', 'P2,12 G22,4 #0,13,5,3 #7,11,3,5 #12,9,3,7 #17,7,2,9 #21,5,3,11'],
    ['Sharp', 'Red is bad.', 'P1,12 G22,12 #0,13,24,3 ^6,12,2 ^12,12,3 ^18,12,2'],
    ['Islands', '', 'P1,10 G22,7 #0,11,4,5 #7,10,2,6 #12,9,2,7 #17,11,2,5 #22,8,2,8 ^4,15,3 ^9,15,3 ^14,15,3 ^19,15,3'],
    ['Low roof', 'A full jump hits the roof. Tap.', 'P1,12 G22,12 #0,13,24,3 #5,0,14,10 v5,10,14 ^9,12,1 ^14,12,1'],
    // Walls
    ['Chimney', 'Press jump while touching a wall to kick off it.', 'P2,12 G21,3 #0,13,13,3 #8,0,2,11 #13,4,11,12'],
    ['One wall', 'You can climb a single wall. Jump, steer back, jump.', 'P2,13 G20,13 #0,14,24,2 #9,6,2,8'],
    ['The well', 'Hold toward a wall to slide down it slowly.', 'P2,2 G21,14 #0,3,6,13 #10,0,2,12 #6,15,18,1 >6,7,2 <9,10,2'],
    ['Cling', '', 'P1,11 G21,7 #0,12,5,4 #10,5,2,11 #17,8,7,8 ^5,15,5 ^12,15,5'],
    ['Three walls', '', 'P2,13 G21,13 #0,14,24,2 #5,9,1,5 #11,4,1,10 #17,0,1,11 ^15,13,2'],
    ['Spike chimney', 'Pick your wall.', 'P2,13 G21,4 #0,14,15,2 #8,0,2,12 #14,5,10,11 >10,6,2 <13,9,2'],
    // Dash
    ['Reach', 'Dash: Shift or X. Aim with the arrows. One per jump.', 'P1,11 G21,11 #0,12,6,4 #14,12,10,4 <13,12,3 ^6,15,7'],
    ['Up and over', 'Jump, then dash straight up.', 'P2,12 G20,6 #0,13,12,3 #12,7,12,9 <11,8,4'],
    ['Diagonal', 'Landing gives the dash back.', 'P1,12 G21,4 #0,13,5,3 #11,9,3,1 #19,5,5,1 ^5,15,19'],
    ['Thread it', '', 'P1,9 G21,9 #0,10,5,6 #16,10,8,6 #8,0,5,7 v8,7,5 #8,13,5,3 ^8,12,5 ^5,15,3 ^13,15,3'],
    ['Over the top', '', 'P2,12 G21,12 #0,13,24,3 #11,8,2,5 ^11,7,2 <10,8,5 >13,8,5'],
    ['Long way', '', 'P1,12 G22,8 #0,13,4,3 #11,12,2,1 <10,12,1 #20,9,4,1 <19,9,1 ^4,15,20'],
    // Crumble
    ['Keep moving', 'Pale blocks fall apart once you touch them.', 'P1,11 G22,11 #0,12,4,4 c4,12,5 c11,12,4 c17,12,3 #20,12,4,4 ^4,15,16'],
    ['Falling stairs', '', 'P1,12 G21,4 #0,13,4,3 c6,11,2 c10,9,2 c14,7,2 #18,5,6,11 ^4,15,14'],
    ['Soft chimney', '', 'P2,12 G21,4 #0,13,7,3 #7,0,2,10 c9,13,3 c12,5,1,8 #13,5,11,11 ^7,15,6'],
    ['Stepping stones', '', 'P1,11 G22,8 #0,12,3,4 c8,12,2 c15,10,2 #21,9,3,7 ^3,15,18'],
    ['Thin floor', '', 'P1,9 G22,9 #0,10,3,6 c3,10,18 #21,10,3,6 ^3,15,18 ^8,9,2 ^14,9,2 #3,0,18,6 v3,6,18'],
    ['Tower', '', 'P1,14 G21,2 #0,15,24,1 c4,12,3 c10,9,3 c4,6,3 c10,3,3 #17,3,7,1'],
    // Springs
    ['Spring', 'Yellow pads throw you high. Dash at the top.', 'P2,13 G20,4 #0,14,24,2 s8,13 #11,5,13,11 <10,6,8'],
    ['Bounce, bounce', '', 'P1,12 G21,4 #0,13,5,3 #10,13,2,3 s10,12 s11,12 #18,5,6,11 <17,6,8 ^5,15,5 ^12,15,5'],
    ['Over the wall', '', 'P2,13 G21,13 #0,14,24,2 s7,13 #11,6,2,8 ^11,5,2 <10,6,6 >13,6,6'],
    ['Spring climb', '', 'P1,13 G21,1 #0,14,11,2 s4,13 #8,5,3,9 <7,6,7 s9,4 #15,2,9,14 <14,3,11'],
    ['Posts', '', 'P1,11 G22,4 #0,12,3,4 #7,13,2,3 s7,12 s8,12 #14,13,2,3 s14,12 s15,12 #21,5,3,11 <20,6,9 ^3,15,4 ^9,15,5 ^16,15,4'],
    ['Launch', '', 'P1,13 G21,3 #0,14,8,2 s6,13 #17,4,7,1 ^8,15,16'],
    // Movers
    ['Ferry', 'Ride the purple blocks.', 'P1,11 G22,11 #0,12,4,4 #20,12,4,4 m4,12,3,1,17,12,150 ^4,15,16'],
    ['Lift', '', 'P2,13 G20,4 #0,14,24,2 m7,13,3,1,7,5,130 #11,5,13,9 <10,6,8'],
    ['Two ferries', '', 'P1,11 G22,8 #0,12,3,4 m3,12,3,1,9,12,100 m17,10,3,1,12,10,100 #21,9,3,7 ^3,15,18'],
    ['Sweeper', 'It does not stop for you.', 'P1,12 G22,12 #0,13,24,3 m6,11,2,2,16,11,90 #0,0,24,7 v5,7,14'],
    ['Rising', '', 'P2,13 G21,2 #0,14,9,2 m9,13,4,1,9,3,200 #14,3,10,13 <13,4,9 #6,0,2,11 >8,3,9'],
    ['Cross traffic', '', 'P1,11 G22,8 #0,12,3,4 m5,13,3,1,5,8,90 m11,7,3,1,11,12,90 m16,12,3,1,16,8,90 #21,9,3,7 ^3,15,18'],
    // Keys
    ['The key', 'Grab every key to open the striped wall.', 'P2,12 G21,12 #0,13,24,3 #8,9,3,1 k9,7 L17,0,1,13'],
    ['Both sides', '', 'P11,12 G11,2 #0,13,24,3 k1,8 #0,10,3,1 k22,8 #21,10,3,1 #7,9,2,1 #15,9,2,1 #10,3,4,1 L10,0,1,3 L13,0,1,3'],
    ['Up there', '', 'P2,13 G21,13 #0,14,24,2 #8,6,2,8 k8,4 ^10,13,3 L17,0,1,14'],
    ['Snatch', '', 'P1,10 G22,10 #0,11,5,5 #14,11,10,5 k10,6 ^5,15,9 L19,0,1,11'],
    ['Errands', '', 'P1,13 G22,13 #0,14,5,2 c7,12,3 k8,9 s13,13 #13,14,3,2 k14,6 #19,14,5,2 ^5,15,8 ^16,15,3 L20,0,1,14'],
    ['Last square', 'All of it.', 'P1,12 G22,2 #0,13,4,3 c6,12,2 #10,12,2,4 s10,11 k11,4 m14,9,3,1,14,13,80 ^4,15,16 k18,13 c17,14,3 #20,3,4,1 L20,0,1,3']
  ];
  // Finish times (seconds) for the third star, measured from the proven solutions.
  const PAR = [7,  6,  7,  7,  7,  7,  8,  12,  8,  11,  12,  8,  5,  6,  7,  6,  6,  7,  5,  6,  6,  6,  5,  7,  6,  6,  7,  6,  7,  6,  6,  6,  6,  5,  7,  6,  6,  11,  7,  10,  6,  10];

  const T = 16, W = 24, H = 16, SIZE = 12;
  const L = 1, R = 2, U = 4, D = 8, J = 16, X = 32; // input bits

  function build(n){
    const src = LEVELS[n], lv = { name: src[0], hint: src[1], dash: n >= 12, grid: new Array(W * H).fill(''), crumbles: [], keys: [], movers: [], start: null, goal: null };
    const put = (x, y, w, h, c) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < W && j < H) lv.grid[j * W + i] = c; };
    for (const tok of src[2].split(' ')) {
      const k = tok[0], a = tok.slice(1).split(',').map(Number), x = a[0], y = a[1];
      if (k === 'P') lv.start = [x, y];
      else if (k === 'G') lv.goal = [x, y];
      else if (k === '#') put(x, y, a[2], a[3], '#');
      else if (k === 'L') put(x, y, a[2], a[3], 'L');
      else if (k === '^' || k === 'v') put(x, y, a[2] || 1, 1, k);
      else if (k === '<' || k === '>') put(x, y, 1, a[2] || 1, k);
      else if (k === 's') put(x, y, 1, 1, 's');
      else if (k === 'c') for (let j = 0; j < (a[3] || 1); j++) for (let i = 0; i < (a[2] || 1); i++) { put(x + i, y + j, 1, 1, 'c' + lv.crumbles.length); lv.crumbles.push([x + i, y + j]); }
      else if (k === 'k') lv.keys.push([x, y]);
      else if (k === 'm') lv.movers.push({ x: x * T, y: y * T, w: a[2] * T, h: a[3] * T, dx: (a[4] - x) * T, dy: (a[5] - y) * T, n: a[6] });
    }
    lv.allKeys = (1 << lv.keys.length) - 1;
    return lv;
  }

  // ping-pong with a short rest at both ends
  function moverAt(m, t){
    const rest = 30, p = (t % ((m.n + rest) * 2));
    let f = p < rest ? 0 : p < rest + m.n ? (p - rest) / m.n : p < rest * 2 + m.n ? 1 : 1 - (p - rest * 2 - m.n) / m.n;
    return { x: m.x + m.dx * f, y: m.y + m.dy * f, w: m.w, h: m.h };
  }

  function start(lv){
    return { x: lv.start[0] * T + 2, y: lv.start[1] * T + 4, vx: 0, vy: 0, face: 1, ground: true, coy: 0, buf: 0, pj: false, px: false,
      dashes: lv.dash ? 1 : 0, dashT: 0, dx: 0, dy: 0, lock: 0, jumping: false, keys: 0, cr: new Array(lv.crumbles.length).fill(0), t: 0, freeze: 0, dead: false, won: false, ev: '' };
  }
  const copy = s => { const o = Object.assign({}, s); o.cr = s.cr.slice(); return o; };

  // what a tile does to a box: solid or not. Screen edges stop you but cannot be climbed.
  function solidTile(lv, s, i, j){
    if (i < 0 || i >= W || j < 0) return 'edge';
    if (j >= H) return '';
    const c = lv.grid[j * W + i];
    if (c === '#') return c;
    if (c === 'L') return s.keys === lv.allKeys ? '' : c;
    if (c[0] === 'c') return s.cr[+c.slice(1)] < 24 ? c : '';
    return '';
  }
  const hit = (x, y, w, h, r) => x < r.x + r.w && x + w > r.x && y < r.y + r.h && y + h > r.y;
  // first solid thing overlapping the box, as a rect
  function blocker(lv, s, ms, x, y, w, h){
    const i0 = Math.floor(x / T), i1 = Math.floor((x + w - .001) / T), j0 = Math.floor(y / T), j1 = Math.floor((y + h - .001) / T);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = solidTile(lv, s, i, j); if (c) return { x: i * T, y: j * T, w: T, h: T, c }; }
    for (const m of ms) if (hit(x, y, w, h, m)) return { x: m.x, y: m.y, w: m.w, h: m.h, c: 'm' };
    return null;
  }
  function touchCrumble(s, c){ if (c && c[0] === 'c') { const k = +c.slice(1); if (s.cr[k] === 0) s.cr[k] = 1; } }

  function moveX(lv, s, ms, d){
    if (!d) return;
    s.x += d;
    const b = blocker(lv, s, ms, s.x, s.y, SIZE, SIZE);
    if (!b) return;
    // dashing into the lip of a ledge: hop up over it
    if (s.dashT > 0 && s.dy === 0) for (let n = 1; n <= 5; n++) if (!blocker(lv, s, ms, s.x, s.y - n, SIZE, SIZE)) { s.y -= n; return; }
    s.x = d > 0 ? b.x - SIZE : b.x + b.w;
    touchCrumble(s, b.c);
    s.vx = 0;
  }
  function moveY(lv, s, ms, d){
    if (!d) return;
    s.y += d;
    const b = blocker(lv, s, ms, s.x, s.y, SIZE, SIZE);
    if (!b) return;
    // clipping a corner with your head: slide around it
    if (d < 0) for (let n = 1; n <= 5; n++) for (const k of [n, -n]) if (!blocker(lv, s, ms, s.x + k, s.y, SIZE, SIZE)) { s.x += k; return; }
    s.y = d > 0 ? b.y - SIZE : b.y + b.h;
    touchCrumble(s, b.c);
    s.vy = 0; s.jumping = false;
  }

  function step(lv, s, inp, rules){
    if (s.dead || s.won) return s;
    s.ev = '';
    const jp = !!(inp & J) && !s.pj, xp = !!(inp & X) && !s.px;
    s.pj = !!(inp & J); s.px = !!(inp & X);
    if (jp) s.buf = 7;
    if (s.freeze > 0) { s.freeze--; return s; }
    const t0 = s.t++;
    const ix = (inp & R ? 1 : 0) - (inp & L ? 1 : 0), iy = (inp & D ? 1 : 0) - (inp & U ? 1 : 0);

    // moving blocks carry and push
    let ms = [];
    if (lv.movers.length) {
      const was = lv.movers.map(m => moverAt(m, t0));
      ms = lv.movers.map(m => moverAt(m, s.t));
      for (let k = 0; k < ms.length; k++) {
        const a = was[k], b = ms[k], dx = b.x - a.x, dy = b.y - a.y;
        const riding = s.x < a.x + a.w && s.x + SIZE > a.x && Math.abs(s.y + SIZE - a.y) < .6 && s.vy >= 0;
        const others = ms.filter((_, q) => q !== k);
        if (riding) { s.y = b.y - SIZE; s.x += dx; const w = blocker(lv, s, others, s.x, s.y, SIZE, SIZE); if (w) { if (blocker(lv, s, others, s.x - dx, s.y, SIZE, SIZE)) { s.dead = true; return s; } s.x -= dx; } }
        else if (hit(s.x, s.y, SIZE, SIZE, b)) {
          if (dx > 0 && s.x + SIZE / 2 > a.x + a.w / 2) s.x = b.x + b.w;
          else if (dx < 0 && s.x + SIZE / 2 < a.x + a.w / 2) s.x = b.x - SIZE;
          else if (dy > 0 && s.y > a.y) s.y = b.y + b.h;
          else if (dy < 0) { s.y = b.y - SIZE; if (s.vy > 0) s.vy = 0; }
          else { s.x = s.x + SIZE / 2 < b.x + b.w / 2 ? b.x - SIZE : b.x + b.w; }
          if (blocker(lv, s, ms, s.x, s.y, SIZE, SIZE)) { s.dead = true; return s; }
        }
      }
    }

    const was = s.ground;
    s.ground = s.vy >= 0 && !!blocker(lv, s, ms, s.x, s.y + 1, SIZE, SIZE);
    if (s.ground) {
      s.coy = 6; touchCrumble(s, blocker(lv, s, ms, s.x, s.y + 1, SIZE, SIZE).c);
      if (lv.dash && s.dashT === 0) s.dashes = 1;
      if (!was) s.ev = 'land';
    } else if (s.coy > 0) s.coy--;

    let wall = 0, wallC = '';
    if (!s.ground && !(rules && rules.noWall)) {
      const near = side => { const b = blocker(lv, s, ms, side > 0 ? s.x + SIZE : s.x - 3, s.y + 1, 3, SIZE - 2); return b && b.c !== 'edge' ? b : null; };
      const r = near(1), l = near(-1);
      if (r && (!l || ix >= 0)) wall = 1; else if (l) wall = -1;
      if (wall) wallC = (wall > 0 ? r : l).c;
      if (wall && ix === wall) touchCrumble(s, wallC);
    }
    if (ix) s.face = ix;

    if (xp && s.dashes > 0 && s.dashT === 0 && !(rules && rules.noDash)) {
      let dx = ix, dy = iy;
      if (!dx && !dy) dx = s.face;
      const n = dx && dy ? Math.SQRT1_2 : 1;
      s.dx = dx * n; s.dy = dy * n; s.dashT = 10; s.dashes = 0; s.freeze = 2; s.jumping = false; s.lock = 0; s.ev = 'dash';
      s.vx = s.dx * 5; s.vy = s.dy * 5;
      return s;
    }

    let jumped = false;
    if (s.buf > 0) {
      if (s.coy > 0) { // normal jump, also out of a ground dash
        if (s.dashT > 0) s.vx = s.dx * 3.4; else if (ix) s.vx += ix * .4;
        s.vy = -5.3; jumped = true; if (s.dashT > 0) s.dashT = 0;
      } else if (wall && s.dashT === 0) {
        s.vy = -5.1; s.vx = -wall * 2.6; s.lock = 9; s.face = -wall; jumped = true; touchCrumble(s, wallC);
      }
      if (jumped) { s.buf = 0; s.coy = 0; s.jumping = true; s.ground = false; s.ev = 'jump'; }
    }
    if (s.buf > 0) s.buf--;

    if (s.dashT > 0) {
      s.dashT--;
      s.vx = s.dx * 5; s.vy = s.dy * 5;
      if (s.dashT === 0) { s.vx = s.dx * 2.4; s.vy = s.dy < 0 ? -2.2 : s.dy * 2.4; }
    } else {
      if (s.lock > 0) s.lock--;
      else {
        const goal = ix * 2;
        let a = s.ground ? .42 : .3;
        if (ix && Math.sign(s.vx) === ix && Math.abs(s.vx) > 2) a = s.ground ? .2 : .06; // keep extra speed
        if (s.vx < goal) s.vx = Math.min(goal, s.vx + a); else if (s.vx > goal) s.vx = Math.max(goal, s.vx - a);
      }
      if (!jumped) {
        let g = s.vy > 0 ? .34 : .27;
        if (Math.abs(s.vy) < .8 && (inp & J)) g *= .55;
        s.vy = Math.min(iy > 0 ? 6.4 : 5, s.vy + g);
      }
      if (s.jumping && !(inp & J) && !jumped && s.vy < -1.8) { s.vy = -1.8; s.jumping = false; }
      if (wall && ix === wall && s.vy > 1.1) { s.vy = 1.1; s.ev = 'slide'; }
    }

    moveX(lv, s, ms, s.vx);
    moveY(lv, s, ms, s.vy);

    for (let k = 0; k < s.cr.length; k++) {
      if (s.cr[k] > 0) { s.cr[k]++; if (s.cr[k] === 24) { s.cr[k] = -150; s.ev = 'crumble'; } else if (s.cr[k] > 24) s.cr[k] = 24; }
      else if (s.cr[k] < 0) { s.cr[k]++; if (s.cr[k] === 0) { const c = lv.crumbles[k]; if (hit(s.x, s.y, SIZE, SIZE, { x: c[0] * T, y: c[1] * T, w: T, h: T })) s.cr[k] = -1; } }
    }

    // things you touch
    const i0 = Math.floor(s.x / T), i1 = Math.floor((s.x + SIZE) / T), j0 = Math.floor(s.y / T), j1 = Math.floor((s.y + SIZE) / T);
    for (let j = Math.max(0, j0); j <= Math.min(H - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(W - 1, i1); i++) {
      const c = lv.grid[j * W + i], x = i * T, y = j * T;
      if (c === '^' && s.vy >= 0 && hit(s.x, s.y, SIZE, SIZE, { x: x + 2, y: y + 9, w: 12, h: 7 })) s.dead = true;
      else if (c === 'v' && s.vy <= 0 && hit(s.x, s.y, SIZE, SIZE, { x: x + 2, y, w: 12, h: 7 })) s.dead = true;
      else if (c === '<' && s.vx >= 0 && hit(s.x, s.y, SIZE, SIZE, { x: x + 9, y: y + 2, w: 7, h: 12 })) s.dead = true;
      else if (c === '>' && s.vx <= 0 && hit(s.x, s.y, SIZE, SIZE, { x, y: y + 2, w: 7, h: 12 })) s.dead = true;
      else if (c === 's' && s.vy >= 0 && hit(s.x, s.y, SIZE, SIZE, { x: x + 1, y: y + 9, w: 14, h: 7 })) {
        s.vy = -7.3; s.jumping = false; s.dashT = 0; s.coy = 0; s.ground = false; if (lv.dash) s.dashes = 1; s.ev = 'spring'; s.spring = j * W + i;
      }
    }
    for (let k = 0; k < lv.keys.length; k++) if (!(s.keys >> k & 1)) {
      const p = lv.keys[k];
      if (hit(s.x, s.y, SIZE, SIZE, { x: p[0] * T + 1, y: p[1] * T + 1, w: 14, h: 14 })) { s.keys |= 1 << k; s.ev = s.keys === lv.allKeys ? 'open' : 'key'; }
    }
    if (hit(s.x, s.y, SIZE, SIZE, { x: lv.goal[0] * T + 2, y: lv.goal[1] * T + 1, w: 12, h: 15 })) s.won = true;
    if (s.y > H * T + 8) s.dead = true;
    return s;
  }

  const sim = { T, W, H, SIZE, L, R, U, D, J, X, LEVELS, WORLDS, PAR, build, start, step, copy, moverAt };

  /* ---------------------------------------------------------------- drawing */
  const C = { bg: '#f1ede3', grid: '#e8e3d6', wall: '#23262d', edge: '#3a3f49', spike: '#c4503e', spring: '#e3b23c', crumble: '#b9a88a', mover: '#76589e', key: '#e3b23c', goal: '#4d8a5c', you: '#d67d2c', spent: '#3b6ea8', ink: '#1a1a1a' };

  function drawWorld(g, lv, s){
    g.fillStyle = C.bg; g.fillRect(0, 0, W * T, H * T);
    g.fillStyle = C.grid;
    for (let i = 4; i < W; i += 4) g.fillRect(i * T, 0, .5, H * T);
    for (let j = 4; j < H; j += 4) g.fillRect(0, j * T, W * T, .5);
    const open = s.keys === lv.allKeys;
    const gx = lv.goal[0] * T, gy = lv.goal[1] * T;
    g.fillStyle = C.goal; g.fillRect(gx + 2, gy + 1, 12, 15);
    g.fillStyle = C.bg; g.fillRect(gx + 5, gy + 4, 6, 12);
    for (const m of lv.movers) {
      g.strokeStyle = '#cfc5de'; g.lineWidth = 1.5; g.setLineDash([3, 4]);
      g.beginPath(); g.moveTo(m.x + m.w / 2, m.y + m.h / 2); g.lineTo(m.x + m.dx + m.w / 2, m.y + m.dy + m.h / 2); g.stroke(); g.setLineDash([]);
    }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const c = lv.grid[j * W + i]; if (!c) continue;
      const x = i * T, y = j * T;
      if (c === '#') {
        g.fillStyle = C.wall; g.fillRect(x, y, T + .3, T + .3);
        if (j > 0 && lv.grid[(j - 1) * W + i] !== '#') { g.fillStyle = C.edge; g.fillRect(x, y, T + .3, 3); }
      } else if (c === '^' || c === 'v' || c === '<' || c === '>') {
        g.fillStyle = C.spike; g.save(); g.translate(x + 8, y + 8); g.rotate(c === '^' ? 0 : c === 'v' ? Math.PI : c === '<' ? -Math.PI / 2 : Math.PI / 2);
        g.beginPath(); g.moveTo(-8, 8); g.lineTo(-4, 0); g.lineTo(0, 8); g.lineTo(4, 0); g.lineTo(8, 8); g.fill(); g.restore();
      } else if (c === 's') {
        const down = s.spring === j * W + i && s.springT > 0;
        g.fillStyle = C.ink; g.fillRect(x + 6, y + (down ? 9 : 13), 4, down ? 7 : 3);
        g.fillStyle = C.spring; g.fillRect(x + 1, y + (down ? 6 : 10), 14, 4);
      } else if (c === 'L') {
        if (open) { g.strokeStyle = C.line || '#cbbd92'; g.lineWidth = 1; g.setLineDash([2, 3]); g.strokeRect(x + 2, y + 2, 12, 12); g.setLineDash([]); }
        else { g.fillStyle = C.key; g.fillRect(x, y, T + .3, T + .3); g.save(); g.beginPath(); g.rect(x, y, T, T); g.clip(); g.strokeStyle = C.wall; g.lineWidth = 3; for (let k = -16; k < 32; k += 8) { g.beginPath(); g.moveTo(x + k, y + 16); g.lineTo(x + k + 16, y); g.stroke(); } g.restore(); }
      } else if (c[0] === 'c') {
        const v = s.cr[+c.slice(1)];
        if (v < 0 || v >= 24) { g.strokeStyle = '#d5ccb8'; g.lineWidth = 1; g.setLineDash([2, 3]); g.strokeRect(x + 1.5, y + 1.5, 13, 13); g.setLineDash([]); continue; }
        const sh = v > 0 ? ((v >> 1) % 2 ? 1 : -1) : 0;
        g.fillStyle = C.crumble; g.fillRect(x + .5 + sh, y + .5, 15, 15);
        g.strokeStyle = C.bg; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x + 4 + sh, y + 1); g.lineTo(x + 7 + sh, y + 7); g.lineTo(x + 5 + sh, y + 10); g.moveTo(x + 7 + sh, y + 7); g.lineTo(x + 12 + sh, y + 10); g.lineTo(x + 11 + sh, y + 15); g.stroke();
      }
    }
    for (const m of lv.movers) { const r = moverAt(m, s.t); g.fillStyle = C.mover; g.fillRect(r.x, r.y, r.w, r.h); g.strokeStyle = '#9a80c0'; g.lineWidth = 1.5; g.strokeRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6); }
    for (let k = 0; k < lv.keys.length; k++) if (!(s.keys >> k & 1)) {
      const p = lv.keys[k], cx = p[0] * T + 8, cy = p[1] * T + 8 + Math.sin(s.clock / 18) * 1.5;
      g.fillStyle = C.ink; g.beginPath(); g.moveTo(cx, cy - 7); g.lineTo(cx + 7, cy); g.lineTo(cx, cy + 7); g.lineTo(cx - 7, cy); g.fill();
      g.fillStyle = C.key; g.beginPath(); g.moveTo(cx, cy - 5); g.lineTo(cx + 5, cy); g.lineTo(cx, cy + 5); g.lineTo(cx - 5, cy); g.fill();
    }
  }

  /* ---------------------------------------------------------------- game */
  const fmt = f => (f / 60).toFixed(2);
  const KEYMAP = { ArrowLeft: L, a: L, ArrowRight: R, d: R, ArrowUp: U, w: U, ArrowDown: D, s: D, ' ': J, z: J, c: J, k: J, Shift: X, x: X, j: X };

  const css = `
.g-square-jump .kit-stage{padding:8px}
.g-square-jump canvas{outline:1.5px solid #1a1a1a}
.g-square-jump .sq-pad{flex:none;display:none;justify-content:space-between;align-items:center;padding:4px 14px;touch-action:none}
.g-square-jump.touch .sq-pad{display:flex}
.g-square-jump .sq-stick{position:relative;width:172px;height:132px;border:1.5px solid var(--ink);border-radius:16px;touch-action:none}
.g-square-jump .sq-stick i{position:absolute;width:0;height:0;border:11px solid transparent}
.g-square-jump .sq-stick i.l{left:12px;top:55px;border-right-color:var(--ink)}
.g-square-jump .sq-stick i.r{right:12px;top:55px;border-left-color:var(--ink)}
.g-square-jump .sq-stick i.u{left:75px;top:2px;border-bottom-color:var(--mute)}
.g-square-jump .sq-stick i.d{left:75px;bottom:2px;border-top-color:var(--mute)}
.g-square-jump .sq-stick i.on{filter:none;transform:scale(1.35)}
.g-square-jump .sq-acts{display:flex;align-items:flex-end;gap:12px}
.g-square-jump .sq-act{width:76px;height:76px;border:1.5px solid var(--ink);border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;touch-action:none}
.g-square-jump .sq-act.jump{width:96px;height:96px;margin-bottom:22px}
.g-square-jump .sq-act.on{background:var(--ink);color:var(--paper)}
.g-square-jump .sq-act.dim{opacity:.25}
@media (orientation:landscape) and (max-height:520px){
  .g-square-jump .kit-note{display:none}
  .g-square-jump.touch .sq-pad{position:absolute;left:0;right:0;bottom:8px;pointer-events:none;opacity:.7;z-index:2}
  .g-square-jump .sq-stick,.g-square-jump .sq-act{pointer-events:auto}
  .g-square-jump.touch .kit-stage{padding:4px 120px}
  .g-square-jump .kit-stats{padding:4px 12px 3px}
  .g-square-jump .kit-controls{position:absolute;left:0;right:0;bottom:0;padding:4px;pointer-events:none;z-index:3}
  .g-square-jump .kit-btn{pointer-events:auto;min-height:34px}
  .g-square-jump.touch .kit-stage{padding:4px 120px 44px}
}`;

  function mount(el, ctx){
    const A = window.Arcade, K = A.kit;
    let map = null, view = null, dead = false;

    function openMap(){
      if (view) { view.destroy(); view = null; }
      if (!map) map = A.ui.levelSelect(el, { count: LEVELS.length, save: ctx.save, title: 'Square Jump', pack: 6, packs: WORLDS, onPick: play });
      else { map.el.style.display = ''; map.refresh(); }
    }

    function play(num){
      if (view) { view.destroy(); view = null; }
      map.el.style.display = 'none';
      const lv = build(num - 1);
      const k = K.frame(el); k.root.classList.add('g-square-jump');
      const pad = document.createElement('div'); pad.className = 'sq-pad';
      pad.innerHTML = '<div class="sq-stick"><i class="l"></i><i class="r"></i><i class="u"></i><i class="d"></i></div><div class="sq-acts"><div class="sq-act dash">Dash</div><div class="sq-act jump">Jump</div></div>';
      k.root.insertBefore(pad, k.root.querySelector('.kit-controls'));
      const stick = pad.querySelector('.sq-stick'), bDash = pad.querySelector('.dash'), bJump = pad.querySelector('.jump');
      const O = ctx.opts || {}, touchy = O.pad === 'on' ? true : O.pad === 'off' ? false : matchMedia('(pointer:coarse)').matches;
      if (touchy) k.root.classList.add('touch');
      if (!lv.dash) bDash.classList.add('dim');

      let s = start(lv), deaths = 0, bits = new Set(), latch = 0, padBits = 0, running = false, acc = 0, last = 0, raf = 0;
      let deadT = 0, wonT = 0, shake = 0, squash = 0, clock = 0, rep = null;
      let parts = [], trail = [];
      let total = ctx.save.get('deaths', 0) | 0;
      const bests = ctx.save.get('best', {}) || {};

      const c = K.canvas(k.stage, draw, W / H);

      function hud(){
        k.stats([['Level', num], ['Time', fmt(s.t)], ['Best', bests[num] ? fmt(bests[num]) : '--'], ['Deaths', deaths]]);
      }
      const keysHint = touchy ? '' : num === 1 ? '  Arrows or A/D move, Space jumps.' : '';
      k.note(lv.name + (lv.hint && O.tips !== false ? '. ' + lv.hint : '') + keysHint);
      k.buttons([
        { label: 'Levels', onClick: openMap },
        { label: 'Restart', onClick: () => reset() }
      ]);

      function reset(){ s = start(lv); running = false; deadT = 0; wonT = 0; trail = []; if (rep) { rep.close(); rep = null; } hud(); }

      function burst(x, y, col){ for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; parts.push({ x, y, vx: Math.cos(a) * (1.2 + i % 3), vy: Math.sin(a) * (1.2 + i % 3), t: 22, c: col }); } }

      function tick(){
        clock++;
        for (const p of parts) { p.x += p.vx; p.y += p.vy; p.vx *= .88; p.vy *= .88; p.t--; }
        parts = parts.filter(p => p.t > 0);
        for (const q of trail) q.t--;
        trail = trail.filter(q => q.t > 0);
        if (shake > 0) shake--;
        if (squash > 0) squash--; else if (squash < 0) squash++;
        if (s.springT > 0) s.springT--;
        if (deadT > 0) { if (--deadT === 0) { s = start(lv); s.pj = !!((current()) & J); hud(); } return; }
        if (wonT > 0) return;
        const inp = current(); latch = 0;
        if (!running) { if (!inp) return; running = true; }
        step(lv, s, inp);
        if (s.ev === 'jump') { ctx.sfx('tick'); squash = -7; }
        else if (s.ev === 'land') { squash = 7; }
        else if (s.ev === 'dash') { ctx.sfx('whoosh'); shake = 4; }
        else if (s.ev === 'spring') { ctx.sfx('pop'); s.springT = 12; squash = -9; }
        else if (s.ev === 'key') ctx.sfx('good');
        else if (s.ev === 'open') ctx.sfx('win');
        else if (s.ev === 'crumble') ctx.sfx('flip');
        if (s.dashT > 0 && s.t % 2 === 0) trail.push({ x: s.x, y: s.y, t: 14 });
        if (s.dead) {
          deaths++; total++; ctx.save.set('deaths', total); ctx.sfx('place'); shake = 9;
          burst(s.x + 6, Math.min(s.y + 6, H * T - 4), C.you); deadT = 22; trail = []; hud();
        } else if (s.won) finish();
        else if (s.t % 3 === 0) hud();
      }

      function finish(){
        wonT = 1; ctx.sfx('good'); burst(s.x + 6, s.y + 6, C.goal);
        const time = s.t, old = bests[num];
        if (!old || time < old) { bests[num] = time; ctx.save.set('best', bests); }
        const par = PAR[num - 1] || 10;
        const stars = 1 + (deaths === 0 ? 1 : 0) + (time <= par * 60 ? 1 : 0);
        map.complete(num, stars); map.el.style.display = 'none';
        const done = Object.keys(ctx.save.get('lv.stars', {}) || {}).length;
        if (ctx.best) ctx.best.set(done + '/' + LEVELS.length);
        hud();
        const buttons = [{ label: 'Retry', onClick: () => { deaths = 0; reset(); } }, { label: 'Levels', onClick: openMap }];
        if (num < LEVELS.length) buttons.unshift({ label: 'Next level', primary: true, onClick: () => play(num + 1) });
        rep = A.ui.report(k.root, { title: fmt(time) + ' s', sub: (!old ? 'First clear' : time < old ? 'New best' : 'Best ' + fmt(old) + ' s') + (time <= par * 60 ? ', under par' : ', par ' + par.toFixed(1) + ' s') + (deaths ? ', ' + deaths + (deaths === 1 ? ' death' : ' deaths') : ', no deaths'),
          stats: [['Time', fmt(time) + ' s'], ['Deaths here', deaths], ['Deaths in all', total], ['Levels cleared', done + ' of ' + LEVELS.length]], buttons });
      }

      function draw(g, w, h){
        const sc = w / (W * T);
        g.save();
        g.scale(sc, sc);
        if (shake > 0) g.translate((shake % 2 ? 1 : -1) * shake * .25, (shake % 3 - 1) * shake * .2);
        s.clock = clock;
        drawWorld(g, lv, s);
        for (const q of trail) { g.globalAlpha = q.t / 30; g.fillStyle = C.spent; g.fillRect(q.x, q.y, SIZE, SIZE); }
        g.globalAlpha = 1;
        if (!s.dead && !s.won) {
          const q = squash / 7, sw = SIZE * (1 + q * .22), sh = SIZE * (1 - q * .22);
          const x = s.x + SIZE / 2 - sw / 2, y = s.y + SIZE - sh;
          g.fillStyle = lv.dash && !s.dashes ? C.spent : C.you; g.fillRect(x, y, sw, sh);
          g.strokeStyle = C.ink; g.lineWidth = 1.2; g.strokeRect(x + .6, y + .6, sw - 1.2, sh - 1.2);
          g.fillStyle = C.ink; g.fillRect(x + sw / 2 + s.face * 2 - 1, y + sh * .28, 2, 3.5);
        }
        for (const p of parts) { g.fillStyle = p.c; const r = 1 + p.t / 8; g.fillRect(p.x - r / 2, p.y - r / 2, r, r); }
        g.restore();
        if (lv.dash) bDash.classList.toggle('dim', !s.dashes);
      }

      function current(){ let v = padBits | latch; for (const key of bits) v |= KEYMAP[key]; return v; }

      function frame(now){
        raf = requestAnimationFrame(frame);
        acc += Math.min(100, now - (last || now)); last = now;
        while (acc >= 1000 / 60) { tick(); acc -= 1000 / 60; if (dead || !view) return; }
        c.redraw();
      }

      const offKeys = K.keys((key, down) => {
        if (down && key === 'r') { deaths += running && !s.won ? 1 : 0; reset(); return; }
        if (down && key === 'Escape') { openMap(); return; }
        if (down && wonT && (key === 'Enter' || key === 'n') && num < LEVELS.length) { play(num + 1); return; }
        if (!(key in KEYMAP)) return;
        if (down) { bits.add(key); latch |= KEYMAP[key] & (J | X); } else bits.delete(key);
      });
      const blur = () => { bits.clear(); pts.clear(); paintPad(); };
      addEventListener('blur', blur);

      // touch: the left box is a thumb stick, the two circles are buttons; fingers can slide between them
      const pts = new Map();
      function paintPad(){
        let v = 0;
        for (const p of pts.values()) {
          if (p.kind === 'stick') {
            const r = stick.getBoundingClientRect(), dx = p.x - (r.left + r.width / 2), dy = p.y - (r.top + r.height / 2);
            if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * .45) v |= dx < 0 ? L : R;
            if (Math.abs(dy) > 22 && Math.abs(dy) > Math.abs(dx) * .45) v |= dy < 0 ? U : D;
          } else {
            const jr = bJump.getBoundingClientRect(), dr = bDash.getBoundingClientRect();
            const jd = Math.hypot(p.x - jr.left - jr.width / 2, p.y - jr.top - jr.height / 2), dd = Math.hypot(p.x - dr.left - dr.width / 2, p.y - dr.top - dr.height / 2);
            v |= jd - jr.width / 2 < dd - dr.width / 2 ? J : X;
          }
        }
        latch |= v & ~padBits & (J | X);
        padBits = v;
        bJump.classList.toggle('on', !!(v & J)); bDash.classList.toggle('on', !!(v & X));
        ['l', 'r', 'u', 'd'].forEach((n, i) => stick.querySelector('.' + n).classList.toggle('on', !!(v & [L, R, U, D][i])));
      }
      const down = kind => e => { e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) {} pts.set(e.pointerId, { kind, x: e.clientX, y: e.clientY }); paintPad(); };
      const move = e => { const p = pts.get(e.pointerId); if (p) { p.x = e.clientX; p.y = e.clientY; paintPad(); } };
      const up = e => { if (pts.delete(e.pointerId)) paintPad(); };
      stick.addEventListener('pointerdown', down('stick'));
      bJump.addEventListener('pointerdown', down('act')); bDash.addEventListener('pointerdown', down('act'));
      pad.addEventListener('pointermove', move); pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
      pad.addEventListener('contextmenu', e => e.preventDefault());
      const firstTouch = e => { if (e.pointerType === 'touch' && O.pad !== 'off') k.root.classList.add('touch'); };
      k.root.addEventListener('pointerdown', firstTouch);

      hud();
      raf = requestAnimationFrame(frame);
      view = {
        peek: () => s,
        destroy(){ cancelAnimationFrame(raf); offKeys(); removeEventListener('blur', blur); if (rep) rep.close(); c.destroy(); k.destroy(); }
      };
      el.__sq = view;
    }

    openMap();
    return { destroy(){ dead = true; if (view) view.destroy(); view = null; if (map) map.destroy(); } };
  }

  const cover = () => '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#f1ede3"/>' +
    '<path fill="#23262d" d="M0 368h160v144H0zM352 256h160v256H352z"/><path fill="#c4503e" d="M160 512l32-64 32 64 32-64 32 64 32-64 32 64z"/>' +
    '<rect x="150" y="262" width="40" height="40" fill="#3b6ea8" opacity=".25"/><rect x="190" y="218" width="48" height="48" fill="#3b6ea8" opacity=".5"/>' +
    '<rect x="238" y="168" width="64" height="64" fill="#d67d2c" stroke="#1a1a1a" stroke-width="6"/><rect x="280" y="186" width="10" height="18" fill="#1a1a1a"/>' +
    '<path fill="#4d8a5c" d="M416 168h56v88h-56z"/><path fill="#f1ede3" d="M432 188h24v68h-24z"/></svg>';

  window.Arcade.css && window.Arcade.css(css);
  window.Arcade.register({
    id: 'square-jump', title: 'Square Jump', tagline: 'Tight jumps, one dash, 42 rooms', cat: 'arcade',
    how: 'Reach the green door. Jump, kick off walls and dash once in the air. Touching spikes or falling puts you straight back at the start of the room.',
    colors: ['#d67d2c', '#23262d'], kind: 'solo', players: { min: 1, max: 1 }, modes: [],
    options: [
      { id: 'tips', label: 'Room tips', hint: 'Shows a short tip under each room name.', type: 'toggle', default: true },
      { id: 'pad', label: 'On-screen buttons', hint: 'Auto shows them on touch screens only.', type: 'select', choices: [{ v: 'auto', label: 'Auto' }, { v: 'on', label: 'Show' }, { v: 'off', label: 'Hide' }], default: 'auto' }
    ],
    cover, mount, sim
  });
})();
