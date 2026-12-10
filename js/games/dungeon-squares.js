/* Dungeon Squares: a turn-based roguelike on a small grid. You are a shape, monsters are shapes, and every monster moves by its own rule.
   8 floors, 11 monster kinds including 2 bosses, items, 3 heroes, permadeath. Dead runs unlock heroes and items for later runs.
   G.sim is the whole game as pure functions so tests can run thousands of floors. */
(function(){
  'use strict';
  const W = 9, H = 11, FLOORS = 8;
  const C = { ink: '#1a1a1a', mute: '#6f6b63', ground: '#ece7da', tile: '#f3efe4', wall: '#55524b', paper: '#faf8f3', red: '#c4503e', blue: '#3b6ea8', green: '#4d8a5c', yellow: '#e3b23c', purple: '#76589e', orange: '#d67d2c', teal: '#2f8c88' };
  const D8 = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]], D4 = D8.slice(0, 4), DG = D8.slice(4);
  const KN = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];

  // hp, dmg, cost = budget points, from = first floor it can appear on
  const MON = {
    pawn: { name: 'Pawn', hp: 2, dmg: 1, cost: 1, from: 1, color: C.red, rule: 'Steps toward you, hits next to it (not diagonally).' },
    slime: { name: 'Slime', hp: 4, dmg: 1, cost: 1, from: 1, color: '#8a9a3c', rule: 'Slow: moves every other turn.' },
    rook: { name: 'Rook', hp: 3, dmg: 2, cost: 2, from: 2, color: '#3a3731', rule: 'Charges along a row or column and hits on arrival.' },
    archer: { name: 'Archer', hp: 2, dmg: 2, cost: 2, from: 3, color: C.green, rule: 'Lines up, aims one turn, then shoots down the line. Step aside.' },
    bishop: { name: 'Bishop', hp: 3, dmg: 2, cost: 2, from: 5, color: C.purple, rule: 'Moves and hits only diagonally.' },
    bomber: { name: 'Bomber', hp: 1, dmg: 3, cost: 2, from: 5, color: C.orange, rule: 'Lights a fuse when close. Bursts next turn, hurting everyone around it.' },
    knight: { name: 'Knight', hp: 3, dmg: 2, cost: 2, from: 6, color: '#a0522d', rule: 'Jumps in an L, over walls.' },
    wisp: { name: 'Wisp', hp: 3, dmg: 2, cost: 3, from: 7, color: '#6a8fa0', rule: 'Drifts through walls.' },
    spawner: { name: 'Nest', hp: 5, dmg: 0, cost: 3, from: 7, color: C.teal, rule: 'Never moves. Makes a pawn every 5 turns.' },
    warden: { name: 'Warden', hp: 26, dmg: 3, cost: 99, from: 99, color: C.ink, boss: 1, rule: 'Charges like a rook and calls pawns.' },
    core: { name: 'Core', hp: 36, dmg: 3, cost: 99, from: 99, color: C.red, boss: 1, rule: 'Fires along its row and column every third turn. Calls bishops.' }
  };
  const ITEMS = {
    potion: { name: 'Potion', info: 'Heals 6.', use: 1, color: C.red },
    shield: { name: 'Shield', info: 'Blocks the next 5 damage.', use: 1, color: C.blue },
    bomb: { name: 'Bomb', info: 'Hits every monster within 2 squares for 4.', use: 1, color: C.ink },
    blink: { name: 'Blink', info: 'Jump to a safe square far away.', use: 1, color: C.purple },
    freeze: { name: 'Freeze', info: 'Monsters skip 3 turns.', use: 1, color: C.teal },
    sword: { name: 'Sword', info: '+1 attack for the run.', use: 0, color: C.orange },
    plate: { name: 'Plate', info: '+1 armor for the run.', use: 0, color: '#8a867b' },
    heart: { name: 'Heart', info: '+3 max health and heal 3.', use: 0, color: C.red }
  };
  const BASE_POOL = ['potion', 'potion', 'shield', 'sword', 'plate', 'heart'];
  const UNLOCK_ITEMS = [['bomb', 3, 'Reach floor 3'], ['blink', 5, 'Reach floor 5'], ['freeze', 7, 'Reach floor 7']];
  const HEROES = {
    brick: { name: 'Brick', shape: 'square', hp: 14, atk: 2, arm: 1, info: 'Sturdy. Starts with 1 armor.', need: null },
    dart: { name: 'Dart', shape: 'triangle', hp: 9, atk: 2, arm: 0, info: 'Spear: hits a monster 2 squares away in a straight line.', need: ['floor', 4, 'Reach floor 4'] },
    orb: { name: 'Orb', shape: 'circle', hp: 8, atk: 2, arm: 0, info: 'Shoots a line up to 4 squares for 3 damage. 3 turn wait.', need: ['floor', 6, 'Reach floor 6'] }
  };

  function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function roll(s){ s.rs = (s.rs + 0x6D2B79F5) | 0; let t = Math.imul(s.rs ^ (s.rs >>> 15), 1 | s.rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  const seedNum = str => { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

  /* ---------- floors ---------- */
  function bfs(wall, sx, sy){
    const d = new Array(W * H).fill(-1); d[sy * W + sx] = 0; const q = [[sx, sy]];
    for (let i = 0; i < q.length; i++) { const [x, y] = q[i]; for (const [dx, dy] of D4) { const nx = x + dx, ny = y + dy; if (inb(nx, ny) && !wall[ny * W + nx] && d[ny * W + nx] < 0) { d[ny * W + nx] = d[y * W + x] + 1; q.push([nx, ny]); } } }
    return d;
  }
  const clearLine = (s, a, b, ignoreId) => {
    // straight line between two cells has no wall or other monster in between
    const dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y);
    if (dx && dy || !(dx || dy)) return false;
    let x = a.x + dx, y = a.y + dy;
    while (x !== b.x || y !== b.y) { if (s.wall[y * W + x] || s.en.some(e => e.x === x && e.y === y && e.id !== ignoreId)) return false; x += dx; y += dy; }
    return true;
  };
  function genFloor(s){
    const f = s.floor;
    for (let att = 0; att < 200; att++) {
      const wall = new Array(W * H).fill(0), nb = 7 + Math.floor(roll(s) * 5) + Math.min(3, Math.floor(f / 3));
      for (let i = 0; i < nb; i++) {
        const bw = 1 + Math.floor(roll(s) * 3), bh = 1 + Math.floor(roll(s) * 2), flip = roll(s) < .5, x0 = Math.floor(roll(s) * W), y0 = Math.floor(roll(s) * H);
        for (let y = 0; y < (flip ? bw : bh); y++) for (let x = 0; x < (flip ? bh : bw); x++) if (inb(x0 + x, y0 + y)) wall[(y0 + y) * W + x0 + x] = 1;
      }
      const starts = []; for (let y = H - 3; y < H; y++) for (let x = 0; x < W; x++) if (!wall[y * W + x]) starts.push([x, y]);
      if (!starts.length) continue;
      const [sx, sy] = starts[Math.floor(roll(s) * starts.length)];
      let d = bfs(wall, sx, sy);
      for (let i = 0; i < wall.length; i++) if (!wall[i] && d[i] < 0) wall[i] = 1;     // cut off pockets
      const far = []; for (let i = 0; i < d.length; i++) if (d[i] >= 8) far.push(i);
      if (far.length < 3 || d.filter(v => v >= 0).length < 40) continue;
      far.sort((a, b) => d[b] - d[a]);
      const st = far[Math.floor(roll(s) * Math.min(4, far.length))];
      return { wall, sx, sy, stairs: [st % W, Math.floor(st / W)], d };
    }
    throw new Error('dungeon-squares: no floor');
  }
  function fill(s){
    const g = genFloor(s), f = s.floor;
    s.wall = g.wall; s.stairs = g.stairs; s.p.x = g.sx; s.p.y = g.sy; s.en = []; s.items = []; s.fx = []; s.dist = g.d; s.frozen = 0;
    const taken = new Set([g.sy * W + g.sx, g.stairs[1] * W + g.stairs[0]]);
    const cells = []; for (let i = 0; i < g.d.length; i++) if (g.d[i] >= 0 && !taken.has(i)) cells.push(i);
    const pick = (ok) => { for (let t = 0; t < 80; t++) { const c = cells[Math.floor(roll(s) * cells.length)]; if (!taken.has(c) && ok(c)) { taken.add(c); return c; } } return -1; };
    let id = s.nid || 1;
    const add = (t, c) => { const m = MON[t]; s.en.push({ id: id++, t, x: c % W, y: Math.floor(c / W), hp: m.hp, mx: m.hp, cd: 0, aim: 0, fuse: 0 }); };
    const far = c => g.d[c] >= 5;
    const noLine = c => { const x = c % W, y = Math.floor(c / W); return !((x === g.sx || y === g.sy) && clearLine({ wall: g.wall, en: [] }, { x, y }, { x: g.sx, y: g.sy })); };
    if (f === 4 || f === 8) {
      const boss = f === 4 ? 'warden' : 'core';
      const c = pick(cc => g.d[cc] >= 6 && noLine(cc)); if (c >= 0) add(boss, c);
      s.locked = 1;
      for (let i = 0; i < (f === 4 ? 2 : 2); i++) { const cc = pick(cx => far(cx) && noLine(cx)); if (cc >= 0) add(f === 4 ? 'pawn' : 'bishop', cc); }
    } else {
      s.locked = 0;
      let budget = 3 + Math.round(f * 2.5);
      const avail = Object.keys(MON).filter(t => !MON[t].boss && MON[t].from <= f);
      for (let n = 0; n < 12 && budget > 0; n++) {
        const t = avail[Math.floor(roll(s) * avail.length)], m = MON[t];
        if (m.cost > budget) continue;
        const c = pick(cc => far(cc) && (t !== 'archer' || noLine(cc)) && (t !== 'spawner' || g.d[cc] >= 6));
        if (c >= 0) { add(t, c); budget -= m.cost; }
      }
    }
    s.nid = id;
    // items: reachable, not next to the start
    const pool = BASE_POOL.concat(UNLOCK_ITEMS.filter(u => s.meta.items.includes(u[0])).map(u => u[0]));
    const n = 2 + (roll(s) < .5 ? 1 : 0) + (f > 5 ? 1 : 0);
    for (let i = 0; i < n; i++) { const c = pick(cc => g.d[cc] >= 2); if (c >= 0) { let t = pool[Math.floor(roll(s) * pool.length)]; if (i === 0 && f % 2 === 1) t = 'potion'; s.items.push({ x: c % W, y: Math.floor(c / W), t }); } }
  }

  /* ---------- run ---------- */
  function newRun(seed, hero, meta, o){
    o = o || {};
    const h = HEROES[hero] || HEROES.brick;
    const s = { seed: String(seed), rs: seedNum(seed) || 1, hero, floor: 1, turn: 0, over: 0, kills: 0, nid: 1, log: [], hist: [], cd: 0,
      meta: { items: (meta && meta.items) || [] },
      p: { x: 0, y: 0, hp: h.hp, mx: h.hp, atk: h.atk, arm: h.arm, sh: 0, inv: [] } };
    const extra = [0, 3, 6].includes(+o.extraHp) ? +o.extraHp : 0;
    s.p.hp += extra; s.p.mx += extra;
    if (o.potion) s.p.inv.push('potion');
    fill(s); s.hist.push(s.p.hp);
    return s;
  }
  const monAt = (s, x, y) => s.en.find(e => e.x === x && e.y === y);
  const itemAt = (s, x, y) => s.items.findIndex(i => i.x === x && i.y === y);
  const passable = (s, x, y) => inb(x, y) && !s.wall[y * W + x];
  const open = (s, x, y, ghost) => inb(x, y) && (ghost || !s.wall[y * W + x]) && !monAt(s, x, y) && !(s.p.x === x && s.p.y === y) && !(s.stairs[0] === x && s.stairs[1] === y && s.locked && false);

  function hurt(s, dmg, from){
    let d = Math.max(1, dmg - s.p.arm);
    if (s.p.sh > 0) { const b = Math.min(s.p.sh, d); s.p.sh -= b; d -= b; }
    s.p.hp -= d; s.fx.push({ k: 'hit', x: s.p.x, y: s.p.y, n: d, p: 1 });
    if (s.p.hp <= 0) { s.over = 1; s.log.push('Slain by a ' + (from || 'monster') + ' on floor ' + s.floor); }
    return d;
  }
  function kill(s, e){
    s.en = s.en.filter(o => o !== e); s.kills++; s.fx.push({ k: 'die', x: e.x, y: e.y, t: e.t });
    if (MON[e.t].boss) { s.locked = 0; s.en = s.en.filter(o => o.t === 'warden' || o.t === 'core'); if (e.t === 'core') { s.over = 2; s.log.push('The Core is broken'); } }
  }
  function damage(s, e, n){ e.hp -= n; s.fx.push({ k: 'hit', x: e.x, y: e.y, n, p: 0 }); if (e.hp <= 0) kill(s, e); }

  // cells a monster will hit this coming turn if the player stands there (it attacks instead of moving whenever it can)
  function reach(s, e){
    const out = [], add = (x, y) => { if (inb(x, y)) out.push(y * W + x); };
    const t = e.t, line = (range, ignoreWall) => { for (const [dx, dy] of D4) for (let k = 1; k <= range; k++) { const x = e.x + dx * k, y = e.y + dy * k; if (!inb(x, y) || s.wall[y * W + x]) break; const o = monAt(s, x, y); if (o) break; add(x, y); } };
    if (t === 'pawn' || t === 'slime') { if (t === 'slime' && (s.turn + e.id) % 2) return out; for (const [dx, dy] of D4) add(e.x + dx, e.y + dy); }
    else if (t === 'rook' || t === 'warden') { line(t === 'rook' ? 5 : 6); }
    else if (t === 'bishop') for (const [dx, dy] of DG) add(e.x + dx, e.y + dy);
    else if (t === 'knight') for (const [dx, dy] of KN) add(e.x + dx, e.y + dy);
    else if (t === 'wisp') for (const [dx, dy] of D8) add(e.x + dx, e.y + dy);
    else if (t === 'archer') { if (e.aim) line(6); else for (const [dx, dy] of D4) add(e.x + dx, e.y + dy); }
    else if (t === 'bomber') { if (e.fuse) for (const [dx, dy] of D8) add(e.x + dx, e.y + dy); }
    else if (t === 'core') { if ((s.turn + 1) % 3 === 0) line(12); for (const [dx, dy] of D4) add(e.x + dx, e.y + dy); }
    if (t === 'warden') for (const [dx, dy] of D4) add(e.x + dx, e.y + dy);
    return out;
  }
  function threats(s){
    const t = new Set(); if (s.frozen > 0) return t;
    for (const e of s.en) for (const c of reach(s, e)) t.add(c);
    return t;
  }

  function stepToward(s, e, moves, ghost){
    // the move that gets closest to the player (by walking distance, or straight distance for ghosts)
    const dm = s.dm || (s.dm = bfs(s.wall, s.p.x, s.p.y));
    let best = null, bv = ghost ? cheb(e, s.p) * 10 + Math.abs(e.x - s.p.x) + Math.abs(e.y - s.p.y) : (dm[e.y * W + e.x] < 0 ? 999 : dm[e.y * W + e.x]) * 10;
    for (const [dx, dy] of moves) {
      const x = e.x + dx, y = e.y + dy; if (!open(s, x, y, ghost)) continue;
      const v = ghost ? cheb({ x, y }, s.p) * 10 + Math.abs(x - s.p.x) + Math.abs(y - s.p.y) : (dm[y * W + x] < 0 ? 999 : dm[y * W + x]) * 10 + (Math.abs(x - s.p.x) + Math.abs(y - s.p.y)) * .1;
      if (v < bv - .001 || (best && Math.abs(v - bv) < .001 && roll(s) < .5)) { bv = v; best = [x, y]; }
    }
    if (best) { s.fx.push({ k: 'move', id: e.id, x: e.x, y: e.y }); e.x = best[0]; e.y = best[1]; return true; }
    return false;
  }
  function act(s, e){
    const p = s.p, t = e.t, m = MON[t], adj4 = Math.abs(e.x - p.x) + Math.abs(e.y - p.y) === 1, adj8 = cheb(e, p) === 1;
    const hit = () => { s.fx.push({ k: 'lunge', x: e.x, y: e.y, tx: p.x, ty: p.y }); hurt(s, m.dmg, m.name.toLowerCase()); };
    if (t === 'pawn') { if (adj4) hit(); else stepToward(s, e, D4); }
    else if (t === 'slime') { if ((s.turn + e.id) % 2 === 0) { if (adj4) hit(); else stepToward(s, e, D4); } }
    else if (t === 'rook' || t === 'warden') {
      const range = t === 'rook' ? 5 : 6, aligned = (e.x === p.x || e.y === p.y) && clearLine(s, e, p, e.id);
      if (t === 'warden') { e.cd++; if (e.cd % 4 === 0) { const sp = D4.map(([dx, dy]) => [e.x + dx, e.y + dy]).filter(c => open(s, c[0], c[1])); if (sp.length) { const c = sp[Math.floor(roll(s) * sp.length)]; s.en.push({ id: s.nid++, t: 'pawn', x: c[0], y: c[1], hp: 2, mx: 2, cd: 0, aim: 0, fuse: 0 }); return; } } }
      if (adj4) hit();
      else if (aligned && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) <= range + 1) {
        const dx = Math.sign(p.x - e.x), dy = Math.sign(p.y - e.y), d = Math.abs(p.x - e.x) + Math.abs(p.y - e.y);
        s.fx.push({ k: 'move', id: e.id, x: e.x, y: e.y }); e.x += dx * (d - 1); e.y += dy * (d - 1); hit();
      } else stepToward(s, e, D4);
    }
    else if (t === 'bishop') { if (adj8 && DG.some(([dx, dy]) => e.x + dx === p.x && e.y + dy === p.y)) hit(); else stepToward(s, e, DG); }
    else if (t === 'knight') {
      const land = KN.find(([dx, dy]) => e.x + dx === p.x && e.y + dy === p.y);
      if (land) { hit(); return; }
      let best = null, bv = Infinity;
      for (const [dx, dy] of KN) { const x = e.x + dx, y = e.y + dy; if (!open(s, x, y)) continue; const v = Math.abs(x - p.x) + Math.abs(y - p.y) + roll(s) * .2; if (v < bv) { bv = v; best = [x, y]; } }
      if (best) { s.fx.push({ k: 'move', id: e.id, x: e.x, y: e.y }); e.x = best[0]; e.y = best[1]; }
    }
    else if (t === 'wisp') { if (adj8) hit(); else stepToward(s, e, D8, true); }
    else if (t === 'archer') {
      const aligned = (e.x === p.x || e.y === p.y) && clearLine(s, e, p, e.id), d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
      if (e.aim) { e.aim = 0; if (aligned && d <= 6) { s.fx.push({ k: 'shot', x: e.x, y: e.y, tx: p.x, ty: p.y }); hurt(s, m.dmg, 'archer'); } return; }
      if (adj4) { hit(); return; }
      if (aligned && d >= 2 && d <= 6) { e.aim = 1; return; }
      if (d <= 2) { // back away
        let best = null, bv = -1; for (const [dx, dy] of D4) { const x = e.x + dx, y = e.y + dy; if (open(s, x, y)) { const v = Math.abs(x - p.x) + Math.abs(y - p.y); if (v > bv) { bv = v; best = [x, y]; } } }
        if (best && bv > d) { s.fx.push({ k: 'move', id: e.id, x: e.x, y: e.y }); e.x = best[0]; e.y = best[1]; return; }
      }
      // try to line up
      let best = null, bv = 99;
      for (const [dx, dy] of D4) { const x = e.x + dx, y = e.y + dy; if (!open(s, x, y)) continue; const al = (x === p.x || y === p.y), v = (al ? 0 : 50) + Math.abs(x - p.x) + Math.abs(y - p.y) + roll(s); if (v < bv) { bv = v; best = [x, y]; } }
      if (best) { s.fx.push({ k: 'move', id: e.id, x: e.x, y: e.y }); e.x = best[0]; e.y = best[1]; }
    }
    else if (t === 'bomber') {
      if (e.fuse) {
        s.fx.push({ k: 'boom', x: e.x, y: e.y });
        for (const o of s.en.slice()) if (o !== e && cheb(o, e) <= 1) damage(s, o, 3);
        if (cheb(e, p) <= 1) hurt(s, 3, 'bomber');
        s.en = s.en.filter(o => o !== e); return;
      }
      if (adj8) { e.fuse = 1; s.fx.push({ k: 'fuse', x: e.x, y: e.y }); } else stepToward(s, e, D4);
    }
    else if (t === 'spawner') {
      e.cd++; if (e.cd % 5 === 0) { const sp = D4.map(([dx, dy]) => [e.x + dx, e.y + dy]).filter(c => open(s, c[0], c[1])); if (sp.length) { const c = sp[Math.floor(roll(s) * sp.length)]; s.en.push({ id: s.nid++, t: 'pawn', x: c[0], y: c[1], hp: 2, mx: 2, cd: 0, aim: 0, fuse: 0 }); s.fx.push({ k: 'spawn', x: c[0], y: c[1] }); } }
    }
    else if (t === 'core') {
      e.cd++;
      if (e.cd % 3 === 0) {
        s.fx.push({ k: 'shot', x: e.x, y: e.y, tx: p.x, ty: p.y });
        if ((e.x === p.x || e.y === p.y) && clearLine(s, e, p, e.id)) hurt(s, m.dmg, 'core');
        for (const o of s.en.slice()) if (o !== e && (o.x === e.x || o.y === e.y) && o.t !== 'bishop' && false) damage(s, o, 1);
        return;
      }
      if (e.cd % 6 === 2 && s.en.length < 5) { const sp = D4.map(([dx, dy]) => [e.x + dx, e.y + dy]).filter(c => open(s, c[0], c[1])); if (sp.length) { const c = sp[Math.floor(roll(s) * sp.length)]; s.en.push({ id: s.nid++, t: 'bishop', x: c[0], y: c[1], hp: 3, mx: 3, cd: 0, aim: 0, fuse: 0 }); s.fx.push({ k: 'spawn', x: c[0], y: c[1] }); return; } }
      if (adj4) hit(); else if (e.cd % 2) stepToward(s, e, D4);
    }
  }

  // actions: {k:'move',dx,dy} (attacks if a monster is there) {k:'wait'} {k:'use',i} {k:'shoot',x,y}
  function actions(s){
    const out = [{ k: 'wait' }];
    for (const [dx, dy] of D8) { const x = s.p.x + dx, y = s.p.y + dy; if (passable(s, x, y)) out.push({ k: 'move', dx, dy }); }
    if (s.hero === 'orb' && !s.cd) for (const e of s.en) if ((e.x === s.p.x || e.y === s.p.y) && Math.abs(e.x - s.p.x) + Math.abs(e.y - s.p.y) <= 4 && clearLine(s, s.p, e, e.id)) out.push({ k: 'shoot', x: e.x, y: e.y });
    s.p.inv.forEach((t, i) => out.push({ k: 'use', i }));
    return out;
  }
  function step(s, a){
    if (s.over || !a) return null;
    s.fx = []; s.dm = null;
    const p = s.p;
    if (a.k === 'move') {
      if (!(Math.abs(a.dx) <= 1 && Math.abs(a.dy) <= 1 && (a.dx || a.dy))) return null;
      const x = p.x + a.dx, y = p.y + a.dy;
      if (!passable(s, x, y)) return null;
      let e = monAt(s, x, y);
      if (!e && s.hero === 'dart' && (a.dx === 0 || a.dy === 0)) { const m2 = monAt(s, x + a.dx, y + a.dy); if (m2 && passable(s, x, y) && passable(s, m2.x, m2.y)) e = m2; }
      if (e) { s.fx.push({ k: 'lunge', x: p.x, y: p.y, tx: e.x, ty: e.y, p: 1 }); damage(s, e, p.atk); }
      else {
        s.fx.push({ k: 'move', id: 'p', x: p.x, y: p.y }); p.x = x; p.y = y;
        const ii = itemAt(s, x, y);
        if (ii >= 0) pickup(s, ii);
        if (x === s.stairs[0] && y === s.stairs[1] && !s.locked && s.floor < FLOORS) { descend(s); return s; }
      }
    } else if (a.k === 'wait') { /* nothing */ }
    else if (a.k === 'use') {
      const t = p.inv[a.i]; if (!t) return null;
      if (!useItem(s, t)) return null;
      p.inv.splice(a.i, 1);
    } else if (a.k === 'shoot') {
      if (s.hero !== 'orb' || s.cd) return null;
      const e = monAt(s, a.x, a.y);
      if (!e || !((e.x === p.x || e.y === p.y) && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) <= 4 && clearLine(s, p, e, e.id))) return null;
      s.fx.push({ k: 'shot', x: p.x, y: p.y, tx: e.x, ty: e.y, p: 1 }); damage(s, e, 3); s.cd = 3;
    } else return null;
    if (s.cd > 0 && a.k !== 'shoot') s.cd--;
    if (!s.over) enemies(s);
    s.turn++;
    if (s.hero === 'orb' && a.k === 'shoot') { /* cooldown already set */ }
    return s;
  }
  function enemies(s){
    if (s.frozen > 0) { s.frozen--; return; }
    const order = s.en.slice().sort((a, b) => cheb(a, s.p) - cheb(b, s.p) || a.id - b.id);
    for (const e of order) { if (s.over) break; if (!s.en.includes(e)) continue; act(s, e); }
  }
  function pickup(s, ii){
    const it = s.items.splice(ii, 1)[0], d = ITEMS[it.t];
    s.fx.push({ k: 'pick', x: it.x, y: it.y });
    if (d.use) { if (s.p.inv.length < 3) s.p.inv.push(it.t); else { /* full: use potion at once, else leave it */ if (it.t === 'potion' && s.p.hp < s.p.mx) { useItem(s, 'potion'); } else s.items.push(it); } }
    else useItem(s, it.t);
  }
  function useItem(s, t){
    const p = s.p;
    if (t === 'potion') { if (p.hp >= p.mx) return false; p.hp = Math.min(p.mx, p.hp + 6); s.fx.push({ k: 'heal', x: p.x, y: p.y }); }
    else if (t === 'shield') p.sh += 5;
    else if (t === 'bomb') { s.fx.push({ k: 'boom', x: p.x, y: p.y }); for (const e of s.en.slice()) if (cheb(e, p) <= 2) damage(s, e, 4); }
    else if (t === 'blink') {
      const th = threats(s), dm = bfs(s.wall, p.x, p.y), c = [];
      for (let i = 0; i < dm.length; i++) if (dm[i] >= 4 && !monAt(s, i % W, Math.floor(i / W)) && !th.has(i) && itemAt(s, i % W, Math.floor(i / W)) < 0) c.push(i);
      if (!c.length) return false;
      const i = c[Math.floor(roll(s) * c.length)]; s.fx.push({ k: 'move', id: 'p', x: p.x, y: p.y }); p.x = i % W; p.y = Math.floor(i / W);
    }
    else if (t === 'freeze') s.frozen = 3;
    else if (t === 'sword') p.atk++;
    else if (t === 'plate') p.arm++;
    else if (t === 'heart') { p.mx += 3; p.hp = Math.min(p.mx, p.hp + 3); }
    return true;
  }
  function descend(s){
    s.floor++; s.nid = s.nid || 1; s.p.hp = Math.min(s.p.mx, s.p.hp + 2); s.p.sh = 0; s.cd = 0;
    fill(s); s.hist.push(s.p.hp); s.fx.push({ k: 'floor' });
  }
  const result = s => s.over === 2 ? { won: true, floor: s.floor } : s.over === 1 ? { won: false, floor: s.floor } : null;

  // meta progress after a run: returns { meta, news: [text] }
  function settle(meta, s){
    const m = JSON.parse(JSON.stringify(meta || { best: 0, runs: 0, wins: 0, heroes: ['brick'], items: [] })), news = [];
    m.runs++; if (s.over === 2) m.wins++; m.best = Math.max(m.best, s.over === 2 ? FLOORS + 1 : s.floor);
    for (const [h, d] of Object.entries(HEROES)) if (d.need && !m.heroes.includes(h) && m.best >= d.need[1]) { m.heroes.push(h); news.push(d.name + ' is now playable'); }
    for (const [it, fl] of UNLOCK_ITEMS) if (!m.items.includes(it) && m.best >= fl) { m.items.push(it); news.push(ITEMS[it].name + ' can now appear'); }
    return { meta: m, news };
  }

  /* ---------- screen ---------- */
  const CSS = `.g-dungeon-squares .ds-inv{flex:none;display:flex;gap:6px;justify-content:center;padding:6px 8px 0;min-height:52px}
.g-dungeon-squares .ds-i{display:flex;align-items:center;gap:6px;min-width:84px;min-height:44px;padding:2px 10px 2px 6px;border:1.5px solid #1a1a1a;border-radius:10px;background:#fff;color:#1a1a1a;font:600 12px system-ui,sans-serif;cursor:pointer;text-align:left}
.g-dungeon-squares .ds-i.empty{border-color:#d9d4c8;border-style:dashed;color:#bdb6a5;cursor:default}
.g-dungeon-squares .ds-i small{display:block;color:#6f6b63;font-weight:400;font-size:10px;line-height:1.1}
.g-dungeon-squares .ds-i canvas{width:30px;height:30px;flex:none}
.g-dungeon-squares .kit-stage{padding:4px}
.g-dungeon-squares .ds-menu{align-self:stretch;width:100%;max-width:440px;margin:0 auto;overflow:auto;display:flex;flex-direction:column;gap:10px;padding:6px 4px}
.g-dungeon-squares .ds-h{display:flex;align-items:center;gap:12px;padding:10px 12px;border:1.5px solid #1a1a1a;border-radius:12px;background:#fff;color:#1a1a1a;font:inherit;text-align:left;cursor:pointer}
.g-dungeon-squares .ds-h.lock{border-color:#d9d4c8;color:#8e897d;cursor:default}
.g-dungeon-squares .ds-h canvas{width:46px;height:46px;flex:none}
.g-dungeon-squares .ds-h b{font:700 18px Georgia,serif;display:block}
.g-dungeon-squares .ds-h span{font-size:12px;color:#6f6b63}
.g-dungeon-squares .ds-seed{display:flex;gap:8px;align-items:center;font-size:13px;color:#6f6b63}
.g-dungeon-squares .ds-seed input{flex:1;min-width:0;min-height:40px;padding:0 10px;border:1.5px solid #1a1a1a;border-radius:8px;background:#fff;font:600 14px system-ui,sans-serif;color:#1a1a1a}
.g-dungeon-squares .ds-sub{font-size:12px;color:#6f6b63;text-align:center}`;

  function shapeAt(g, kind, x, y, r, fillC, ink){
    g.fillStyle = fillC; g.strokeStyle = C.ink; g.lineWidth = ink || 2.5; g.lineJoin = 'round'; g.beginPath();
    if (kind === 'square') g.rect(x - r * .85, y - r * .85, r * 1.7, r * 1.7);
    else if (kind === 'circle') g.arc(x, y, r, 0, 7);
    else if (kind === 'triangle') { g.moveTo(x, y - r); g.lineTo(x + r * 1.05, y + r * .85); g.lineTo(x - r * 1.05, y + r * .85); g.closePath(); }
    else if (kind === 'diamond') { g.moveTo(x, y - r * 1.1); g.lineTo(x + r, y); g.lineTo(x, y + r * 1.1); g.lineTo(x - r, y); g.closePath(); }
    else if (kind === 'wide') g.rect(x - r * 1.0, y - r * .6, r * 2, r * 1.2);
    else if (kind === 'hex') { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); }
    else if (kind === 'house') { g.moveTo(x - r * .8, y + r * .85); g.lineTo(x - r * .8, y - r * .2); g.lineTo(x, y - r * .95); g.lineTo(x + r * .8, y - r * .2); g.lineTo(x + r * .8, y + r * .85); g.closePath(); }
    else if (kind === 'star') { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, rr = i % 2 ? r * .62 : r * 1.1; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); }
    g.fill(); g.stroke();
  }
  const MSHAPE = { pawn: 'square', slime: 'circle', rook: 'wide', archer: 'triangle', bishop: 'diamond', bomber: 'circle', knight: 'house', wisp: 'circle', spawner: 'hex', warden: 'square', core: 'star' };
  function drawMon(g, e, x, y, u, t){
    const m = MON[e.t], r = u * (m.boss ? .42 : .3);
    if (e.t === 'wisp') { g.setLineDash([4, 3]); shapeAt(g, 'circle', x, y, r, '#e8f1f4', 2.5); g.setLineDash([]); }
    else shapeAt(g, MSHAPE[e.t], x, y, r, m.color, m.boss ? 3.5 : 2.5);
    if (e.t === 'bomber') { g.strokeStyle = C.ink; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * .4, y - r * 1.4); g.stroke(); if (e.fuse) { g.fillStyle = C.yellow; g.beginPath(); g.arc(x + r * .4, y - r * 1.4, r * .3, 0, 7); g.fill(); g.stroke(); } }
    if (e.t === 'archer' && e.aim) { g.strokeStyle = C.green; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r * 1.4, 0, 7); g.stroke(); }
    if (e.t === 'core') { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r * .35, 0, 7); g.fill(); }
    if (e.hp < e.mx || m.boss) { const bw = u * (m.boss ? .8 : .56), by = y + r + u * .09; g.fillStyle = C.ink; g.fillRect(x - bw / 2, by, bw, u * .08); g.fillStyle = '#8fc27a'; g.fillRect(x - bw / 2 + 1, by + 1, (bw - 2) * Math.max(0, e.hp) / e.mx, u * .08 - 2); }
  }
  function drawItem(g, t, x, y, u){
    const d = ITEMS[t], r = u * .2;
    if (t === 'potion') { shapeAt(g, 'circle', x, y + r * .2, r, d.color, 2.2); g.fillStyle = '#fff'; g.fillRect(x - r * .12, y - r * .5, r * .24, r * .9); g.fillRect(x - r * .45, y - r * .12, r * .9, r * .24); }
    else if (t === 'shield') shapeAt(g, 'house', x, y, r * 1.1, d.color, 2.2);
    else if (t === 'bomb') { shapeAt(g, 'circle', x, y + r * .2, r, d.color, 2.2); g.strokeStyle = C.ink; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, y - r * .8); g.lineTo(x + r * .5, y - r * 1.3); g.stroke(); }
    else if (t === 'blink') shapeAt(g, 'diamond', x, y, r, d.color, 2.2);
    else if (t === 'freeze') shapeAt(g, 'hex', x, y, r * 1.1, d.color, 2.2);
    else if (t === 'sword') { g.save(); g.translate(x, y); g.rotate(-.7); g.fillStyle = d.color; g.strokeStyle = C.ink; g.lineWidth = 2.2; g.fillRect(-r * .15, -r * 1.1, r * .3, r * 1.6); g.strokeRect(-r * .15, -r * 1.1, r * .3, r * 1.6); g.fillRect(-r * .55, r * .35, r * 1.1, r * .22); g.strokeRect(-r * .55, r * .35, r * 1.1, r * .22); g.restore(); }
    else if (t === 'plate') shapeAt(g, 'square', x, y, r, d.color, 2.2);
    else shapeAt(g, 'star', x, y, r, d.color, 2.2);
  }
  function icon(t, size){
    const c = document.createElement('canvas'); c.width = c.height = size * 2; const g = c.getContext('2d'); g.scale(2, 2); drawItem(g, t, size / 2, size / 2, size * 1.4); return c;
  }
  function heroIcon(k, size){
    const c = document.createElement('canvas'); c.width = c.height = size * 2; const g = c.getContext('2d'); g.scale(2, 2); shapeAt(g, HEROES[k].shape, size / 2, size / 2 + 1, size * .32, C.paper, 3.5); g.fillStyle = C.ink; g.beginPath(); g.arc(size / 2, size / 2 + 1, size * .08, 0, 7); g.fill(); return c;
  }

  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit;
    let k = null, cv = null, s = null, raf = 0, last = 0, rep = null, invEl = null, overlay = (ctx.opts || {}).danger !== false, ghosts = {}, floats = [], shake = 0, walk = null, walkT = 0, flash = [], unkeys = null, key = '';
    const how = A.ui.howTo(el, { title: 'Dungeon Squares', key: 'dungeon-squares', steps: ['Tap a square next to you to step or attack. Tap farther away to walk there. Diagonals work.', 'Every monster moves by its own rule. Red shading shows where something will hit you next turn, so stand outside it.', 'Pick up items by walking over them. Tap an item slot to use it. Find the stairs to go down. Eight floors.', 'If you fall, the run is over. Deeper runs unlock new heroes and items.'] });
    const getMeta = () => ctx.save.get('meta', { best: 0, runs: 0, wins: 0, heroes: ['brick'], items: [] });

    function stop(){
      cancelAnimationFrame(raf); raf = 0; walk = null;
      if (rep) rep.close(); rep = null;
      if (cv) cv.destroy(); cv = null;
      if (k) k.destroy(); k = null;
      if (unkeys) unkeys(); unkeys = null;
    }
    function menu(){
      stop(); el.textContent = '';
      const meta = getMeta();
      k = kit.frame(el); k.root.classList.add('g-dungeon-squares');
      k.stats([['Best floor', meta.best ? Math.min(FLOORS, meta.best) : '-'], ['Runs', meta.runs], ['Wins', meta.wins]]);
      const box = document.createElement('div'); box.className = 'ds-menu';
      const seed = document.createElement('div'); seed.className = 'ds-seed';
      const lab = document.createElement('span'); lab.textContent = 'Seed'; const inp = document.createElement('input'); inp.type = 'text'; inp.maxLength = 16; inp.placeholder = 'random'; inp.value = ctx.save.get('seed', '');
      seed.append(lab, inp);
      const run = ctx.save.get('run', null);
      if (run && !run.over) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'ds-h'; b.append(heroIcon(run.hero, 46));
        const t = document.createElement('div'); const bb = document.createElement('b'); bb.textContent = 'Continue run'; const sp = document.createElement('span'); sp.textContent = HEROES[run.hero].name + ', floor ' + run.floor + ', ' + run.p.hp + ' health';
        t.append(bb, sp); b.append(t); b.onclick = () => { ctx.sfx('tap'); begin(run); }; box.append(b);
      }
      const OP = ctx.opts || {};
      for (const [id, d] of Object.entries(HEROES)) {
        if (HEROES[OP.hero] && meta.heroes.includes(OP.hero) && OP.hero !== id) continue;
        const ok = meta.heroes.includes(id), b = document.createElement('button'); b.type = 'button'; b.className = 'ds-h' + (ok ? '' : ' lock');
        b.append(heroIcon(id, 46)); const t = document.createElement('div'); const bb = document.createElement('b'); bb.textContent = d.name; const sp = document.createElement('span'); sp.textContent = ok ? d.hp + ' health, ' + d.atk + ' attack. ' + d.info : 'Locked. ' + d.need[2] + ' to unlock.';
        t.append(bb, sp); b.append(t);
        if (ok) b.onclick = () => { ctx.sfx('tap'); const sd = inp.value.trim() || String(Math.floor(Math.random() * 1e6)); ctx.save.set('seed', inp.value.trim()); ctx.save.set('run', null); begin(newRun(sd, id, meta, OP)); };
        box.append(b);
      }
      box.append(seed);
      const note = document.createElement('div'); note.className = 'ds-sub';
      note.textContent = 'Items found so far: ' + (BASE_POOL.length ? 5 : 0) + ' of 8 kinds' ; note.textContent = 'Items unlocked: ' + (5 + meta.items.length) + ' of 8. Same seed, same dungeon.';
      box.append(note);
      k.stage.append(box);
      k.buttons([{ label: 'How to play', onClick: () => how.show() }]);
      how.show();
    }
    function begin(state){
      stop(); el.textContent = '';
      s = state; ghosts = {}; floats = []; flash = []; walk = null; key = '';
      k = kit.frame(el); k.root.classList.add('g-dungeon-squares');
      invEl = document.createElement('div'); invEl.className = 'ds-inv'; k.root.insertBefore(invEl, k.root.lastChild);
      cv = kit.canvas(k.stage, draw, W / H);
      cv.el.addEventListener('pointerdown', tap);
      unkeys = kit.keys((key2, down) => {
        if (!down || !s || s.over) return;
        const m = { ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0], w: [0, -1], d: [1, 0], s: [0, 1], a: [-1, 0], e: [1, -1], c: [1, 1], z: [-1, 1], q: [-1, -1] }[key2];
        if (m) go({ k: 'move', dx: m[0], dy: m[1] }); else if (key2 === ' ' || key2 === '.') go({ k: 'wait' }); else if (key2 >= '1' && key2 <= '3') go({ k: 'use', i: +key2 - 1 });
      });
      last = performance.now(); raf = requestAnimationFrame(frame);
      info(true); showBanner();
    }
    function showBanner(){ const f = s.floor; k.note(f === 4 ? 'Floor 4: the Warden guards the stairs.' : f === 8 ? 'Floor 8: break the Core.' : 'Floor ' + f); }
    function go(a){
      if (!s || s.over || how && el.querySelector('.howto')) return false;
      const before = s.p.hp, fl = s.floor, ents = s.en.map(e => [e.id, e.x, e.y]), pp = [s.p.x, s.p.y];
      const ns = step(s, a);
      if (!ns) { ctx.sfx('bad'); return false; }
      for (const f of s.fx) {
        if (f.k === 'move') ghosts[f.id] = { x: f.x, y: f.y, t: 0 };
        else if (f.k === 'hit') { floats.push({ x: f.x, y: f.y, text: '-' + f.n, t: 0, c: f.p ? C.red : C.ink }); flash.push({ x: f.x, y: f.y, t: 0 }); if (f.p) shake = .22; ctx.sfx(f.p ? 'bad' : 'pop'); }
        else if (f.k === 'heal') { floats.push({ x: f.x, y: f.y, text: '+', t: 0, c: C.green }); ctx.sfx('good'); }
        else if (f.k === 'pick') ctx.sfx('good');
        else if (f.k === 'boom') { flash.push({ x: f.x, y: f.y, t: 0, big: 1 }); ctx.sfx('whoosh'); }
        else if (f.k === 'floor') { ctx.sfx('deal'); ghosts = {}; }
        else if (f.k === 'shot') ctx.sfx('whoosh');
      }
      if (s.p.hp < before) walk = null;
      if (s.floor === fl) ctx.sfx(a.k === 'move' ? 'tap' : 'tick');
      s.log = s.log.slice(-3);
      if (s.floor !== fl) { ctx.save.set('run', s); showBanner(); } else if (!s.over) ctx.save.set('run', s);
      info();
      if (s.over) finish();
      return true;
    }
    function tap(e){
      e.preventDefault();
      if (!s || s.over || el.querySelector('.howto')) return;
      const p = cv.point(e), u = cv.w / W, x = Math.floor(p.x / u), y = Math.floor(p.y / u);
      if (!inb(x, y)) return;
      walk = null;
      const dx = x - s.p.x, dy = y - s.p.y;
      if (!dx && !dy) { go({ k: 'wait' }); return; }
      if (s.hero === 'orb' && !s.cd && monAt(s, x, y) && (dx === 0 || dy === 0) && Math.abs(dx + dy) <= 4 && (Math.abs(dx) > 1 || Math.abs(dy) > 1)) { if (go({ k: 'shoot', x, y })) return; }
      if (Math.max(Math.abs(dx), Math.abs(dy)) === 1) { go({ k: 'move', dx, dy }); return; }
      if (s.wall[y * W + x]) { ctx.sfx('bad'); return; }
      // walk there along the shortest path, one step per beat, stopping when something dangerous is close
      const dm = bfs(s.wall, x, y);
      if (dm[s.p.y * W + s.p.x] < 0) { ctx.sfx('bad'); return; }
      walk = { x, y }; walkT = 0;
    }
    function walkStep(){
      if (!walk || s.over) { walk = null; return; }
      if (s.en.some(e => cheb(e, s.p) <= 2) && walk.fresh) { walk = null; return; }
      walk.fresh = 1;
      const dm = bfs(s.wall, walk.x, walk.y);
      let best = null, bv = dm[s.p.y * W + s.p.x];
      if (bv <= 0) { walk = null; return; }
      for (const [dx, dy] of D4) { const nx = s.p.x + dx, ny = s.p.y + dy; if (passable(s, nx, ny) && !monAt(s, nx, ny) && dm[ny * W + nx] >= 0 && dm[ny * W + nx] < bv) { bv = dm[ny * W + nx]; best = [dx, dy]; } }
      if (!best || !go({ k: 'move', dx: best[0], dy: best[1] })) walk = null;
    }
    function info(force){
      const p = s.p;
      k.stats([['Health', p.hp + '/' + p.mx + (p.sh ? ' +' + p.sh : '')], ['Floor', s.floor + '/' + FLOORS], ['Attack', p.atk + (p.arm ? ' / ' + p.arm + ' armor' : '')]]);
      const sig = JSON.stringify([p.inv, s.hero === 'orb' ? s.cd : 0, overlay, s.over]);
      if (sig === key && !force) return; key = sig;
      invEl.textContent = '';
      for (let i = 0; i < 3; i++) {
        const t = p.inv[i], b = document.createElement('button'); b.type = 'button'; b.className = 'ds-i' + (t ? '' : ' empty');
        if (t) { b.append(icon(t, 30)); const tx = document.createElement('span'); tx.textContent = ITEMS[t].name; const sm = document.createElement('small'); sm.textContent = ITEMS[t].info; tx.append(sm); b.append(tx); b.onclick = () => { walk = null; go({ k: 'use', i }); }; }
        else b.textContent = 'Empty';
        invEl.append(b);
      }
      const btns = [{ label: 'Wait', onClick: () => go({ k: 'wait' }) }, { label: overlay ? 'Danger: on' : 'Danger: off', on: overlay, onClick: () => { overlay = !overlay; info(true); cv.redraw(); } }, { label: 'Help', onClick: () => how.show() }];
      if (s.hero === 'orb') btns.unshift({ label: s.cd ? 'Shot ' + s.cd : 'Shot ready', disabled: true });
      k.buttons(btns);
    }
    function finish(){
      const r = settle(getMeta(), s); ctx.save.set('meta', r.meta); ctx.save.set('run', null);
      if (s.over === 2) { ctx.sfx('win'); if (ctx.best && (ctx.best.get() || 0) < 1) ctx.best.set(1); } else ctx.sfx('lose');
      const won = s.over === 2;
      rep = A.ui.report(el, { title: won ? 'The Core is broken' : 'Fell on floor ' + s.floor, sub: (HEROES[s.hero].name) + (r.news.length ? ' - ' + r.news.join(', ') : ''),
        series: [{ name: 'Health at each floor', color: C.red, data: s.hist }], xLabel: 'floor', yLabel: 'health',
        stats: [['Floor', s.floor], ['Monsters beaten', s.kills], ['Turns', s.turn], ['Seed', s.seed]],
        buttons: [{ label: 'New run', primary: true, onClick: menu }] });
    }
    function frame(now){
      raf = requestAnimationFrame(frame);
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      let dirty = false;
      for (const id in ghosts) { ghosts[id].t += dt; dirty = true; if (ghosts[id].t > .11) delete ghosts[id]; }
      for (const f of floats) { f.t += dt; dirty = true; } floats = floats.filter(f => f.t < .6);
      for (const f of flash) { f.t += dt; dirty = true; } flash = flash.filter(f => f.t < .25);
      if (shake > 0) { shake -= dt; dirty = true; }
      if (walk) { walkT += dt; if (walkT > .13) { walkT = 0; walkStep(); dirty = true; } }
      if (dirty) cv.redraw();
    }
    function draw(g, w, h){
      const u = w / W;
      g.clearRect(0, 0, w, h); g.fillStyle = C.ground; g.fillRect(0, 0, w, h);
      if (!s) return;
      g.save();
      if (shake > 0) g.translate(Math.sin(shake * 120) * 3, 0);
      const th = overlay ? threats(s) : null;
      for (let i = 0; i < W * H; i++) {
        const x = (i % W) * u, y = Math.floor(i / W) * u;
        if (s.wall[i]) { g.fillStyle = C.wall; g.fillRect(x, y, u, u); g.strokeStyle = '#3a3731'; g.lineWidth = 1.5; g.strokeRect(x + .75, y + .75, u - 1.5, u - 1.5); g.strokeStyle = 'rgba(250,248,243,.18)'; g.beginPath(); g.moveTo(x + u * .15, y + u * .85); g.lineTo(x + u * .85, y + u * .15); g.stroke(); }
        else { g.fillStyle = (i % W + Math.floor(i / W)) % 2 ? C.tile : '#e8e2d2'; g.fillRect(x, y, u, u); }
        if (th && th.has(i) && !s.wall[i]) { g.save(); g.beginPath(); g.rect(x, y, u, u); g.clip(); g.strokeStyle = 'rgba(196,80,62,.55)'; g.lineWidth = 2; g.beginPath(); for (let q = -u; q < u * 2; q += u * .3) { g.moveTo(x + q, y + u); g.lineTo(x + q + u, y); } g.stroke(); g.restore(); }
      }
      // stairs
      const sx = s.stairs[0] * u, sy = s.stairs[1] * u;
      g.strokeStyle = C.ink; g.lineWidth = 2.5; g.fillStyle = s.locked ? '#cbbf9f' : '#fff'; g.fillRect(sx + u * .12, sy + u * .12, u * .76, u * .76); g.strokeRect(sx + u * .12, sy + u * .12, u * .76, u * .76);
      for (let q = 1; q < 4; q++) { g.beginPath(); g.moveTo(sx + u * .12, sy + u * (.12 + q * .19)); g.lineTo(sx + u * (.12 + q * .19), sy + u * (.12 + q * .19)); g.stroke(); }
      if (s.locked) { g.beginPath(); g.moveTo(sx + u * .25, sy + u * .25); g.lineTo(sx + u * .75, sy + u * .75); g.moveTo(sx + u * .75, sy + u * .25); g.lineTo(sx + u * .25, sy + u * .75); g.stroke(); }
      for (const it of s.items) drawItem(g, it.t, (it.x + .5) * u, (it.y + .5) * u, u);
      const lerp = (id, x, y) => { const gh = ghosts[id]; if (!gh) return [x, y]; const f = 1 - gh.t / .11, e = f * f; return [x + (gh.x - x) * e, y + (gh.y - y) * e]; };
      for (const e of s.en) { const [ex, ey] = lerp(e.id, e.x, e.y); drawMon(g, e, (ex + .5) * u, (ey + .5) * u, u); }
      const [px, py] = lerp('p', s.p.x, s.p.y);
      shapeAt(g, HEROES[s.hero].shape, (px + .5) * u, (py + .5) * u + 1, u * .31, C.paper, 3.5);
      g.fillStyle = C.ink; g.beginPath(); g.arc((px + .5) * u, (py + .5) * u + 1, u * .07, 0, 7); g.fill();
      if (s.p.sh) { g.strokeStyle = C.blue; g.lineWidth = 3; g.beginPath(); g.arc((px + .5) * u, (py + .5) * u, u * .42, 0, 7); g.stroke(); }
      for (const f of flash) { g.globalAlpha = (1 - f.t / .25) * .8; g.fillStyle = '#fff'; if (f.big) g.fillRect((f.x - 1) * u, (f.y - 1) * u, u * 3, u * 3); else g.fillRect(f.x * u, f.y * u, u, u); g.globalAlpha = 1; }
      for (const f of floats) { g.globalAlpha = 1 - f.t / .6; g.fillStyle = f.c; g.font = '700 ' + Math.round(u * .45) + 'px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeText(f.text, (f.x + .5) * u, (f.y + .3 - f.t * .6) * u); g.fillText(f.text, (f.x + .5) * u, (f.y + .3 - f.t * .6) * u); g.globalAlpha = 1; }
      g.restore();
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, H * u - 2);
    }
    menu();
    return { destroy(){ stop(); how.close(); el.textContent = ''; } };
  }

  function cover(){
    let r = '<rect width="512" height="512" fill="#ece7da"/>';
    for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) r += `<rect x="${x * 86}" y="${y * 86}" width="86" height="86" fill="${(x + y) % 2 ? '#f3efe4' : '#e8e2d2'}"/>`;
    const wall = (x, y, w, h) => `<rect x="${x * 86}" y="${y * 86}" width="${w * 86}" height="${h * 86}" fill="#55524b" stroke="#3a3731" stroke-width="4"/>`;
    r += wall(0, 0, 2, 1) + wall(4, 1, 1, 2) + wall(1, 3, 2, 1) + wall(5, 4, 1, 2) + wall(3, 5, 1, 1);
    r += '<g stroke="#c4503e" stroke-width="5" opacity=".6">' + [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => `<path d="M${258 + i * 12} 258L${258 + i * 12 + 80} 178"/>`).join('') + '</g>';
    const S = (d, extra) => `<path d="${d}" stroke="#1a1a1a" stroke-width="9" stroke-linejoin="round" ${extra}/>`;
    r += `<rect x="${86 * 2 + 14}" y="${86 * 4 + 14}" width="58" height="58" fill="#faf8f3" stroke="#1a1a1a" stroke-width="10"/><circle cx="${86 * 2 + 43}" cy="${86 * 4 + 43}" r="9" fill="#1a1a1a"/>`;
    r += `<rect x="${86 * 3 + 14}" y="${86 * 2 + 14}" width="58" height="58" fill="#c4503e" stroke="#1a1a1a" stroke-width="10"/>`;
    r += S(`M${86 * 5 + 43} ${86 * 2 + 14}l32 58h-64z`, 'fill="#4d8a5c"');
    r += S(`M${86 * 1 + 43} ${86 * 1 + 10}l34 33-34 33-34-33z`, 'fill="#76589e"');
    r += `<circle cx="${86 * 4 + 43}" cy="${86 * 5 + 43}" r="28" fill="#d67d2c" stroke="#1a1a1a" stroke-width="9"/><path d="M${86 * 4 + 43} ${86 * 5 + 15}l14-24" stroke="#1a1a1a" stroke-width="9" stroke-linecap="round"/>`;
    r += `<rect x="${86 * 0 + 12}" y="${86 * 3 + 12}" width="62" height="62" fill="#fff" stroke="#1a1a1a" stroke-width="8"/><path d="M${12 + 8} ${86 * 3 + 30}H${12 + 30}M${12 + 8} ${86 * 3 + 44}H${12 + 44}M${12 + 8} ${86 * 3 + 58}H${12 + 58}" stroke="#1a1a1a" stroke-width="6"/>`;
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade) { if (window.Arcade.css) window.Arcade.css(CSS); if (window.Arcade.kit && window.Arcade.kit.paper) window.Arcade.kit.paper.add('dungeon-squares'); }
  Arcade.register({
    id: 'dungeon-squares', title: 'Dungeon Squares', tagline: 'Eight floors. One life.', cat: 'arcade',
    how: 'Step through eight floors of a small dungeon where every monster moves by its own rule. Shaded squares show where you would be hit. Collect items, find the stairs, and beat the two bosses. Dying is permanent, but deeper runs unlock new heroes and items.',
    colors: ['#55524b', '#1a1a1a'], kind: 'solo', modes: [],
    options: [
      { id: 'hero', label: 'Hero', hint: 'Pick now, or choose at the start of each run (locked heroes are still asked for)', type: 'select', choices: [{ v: 'ask', label: 'Choose each run' }, { v: 'brick', label: 'Brick' }, { v: 'dart', label: 'Dart' }, { v: 'orb', label: 'Orb' }], default: 'ask' },
      { id: 'danger', label: 'Show danger squares', hint: 'Red shading on squares a monster can hit next turn', type: 'toggle', default: true },
      { id: 'extraHp', label: 'Extra health', hint: 'Added to your hero for new runs', type: 'select', choices: [{ v: 0, label: 'None' }, { v: 3, label: '+3' }, { v: 6, label: '+6' }], default: 0 },
      { id: 'potion', label: 'Start with a potion', hint: 'One free potion in your pack', type: 'toggle', default: false }
    ],
    cover, mount,
    sim: { W, H, FLOORS, MON, ITEMS, HEROES, newRun, step, actions, threats, reach, bfs, result, settle, monAt, passable, clearLine, seedNum, inb, D4, D8, BASE_POOL, UNLOCK_ITEMS }
  });
})();
