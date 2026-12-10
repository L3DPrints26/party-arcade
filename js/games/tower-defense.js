/* Hold the Line: grid tower defense. 6 towers with a branching third level, 10 enemy types, 15 maps.
   The simulation (G.sim) is pure and fixed-step, so tests can play every map in Node. */
(function(){
  'use strict';
  const W = 8, H = 11, STEP = 1 / 30;
  const C = { ink: '#1a1a1a', mute: '#6f6b63', ground: '#ece7da', grid: '#e0d9c8', road: '#cbbf9f', rock: '#a59f92', paper: '#faf8f3',
    red: '#c4503e', blue: '#3b6ea8', green: '#4d8a5c', yellow: '#e3b23c', purple: '#76589e', orange: '#d67d2c', teal: '#2f8c88' };

  // lv[0] = build, lv[1] = upgrade, br = the two choices for level 3
  const TOWERS = {
    dart: { name: 'Dart', info: 'Fast single shots. Hits air.', color: C.blue,
      lv: [{ cost: 50, dmg: 9, rate: 2, range: 2.2 }, { cost: 45, dmg: 15, rate: 2.3, range: 2.4 }],
      br: [{ name: 'Gatling', info: 'Fires very fast', cost: 120, dmg: 13, rate: 7, range: 2.4 }, { name: 'Sniper', info: 'Long range, beats armor', cost: 130, dmg: 120, rate: .7, range: 4.5, pierce: 1, strong: 1 }] },
    cannon: { name: 'Cannon', info: 'Splash damage. Ground only.', color: C.ink,
      lv: [{ cost: 90, dmg: 24, rate: .8, range: 2.3, splash: .9, ground: 1 }, { cost: 75, dmg: 42, rate: .85, range: 2.5, splash: 1, ground: 1 }],
      br: [{ name: 'Mortar', info: 'Huge blast, long range', cost: 170, dmg: 130, rate: .5, range: 4, splash: 1.6, min: 1.2, ground: 1 }, { name: 'Shredder', info: 'Strips armor', cost: 150, dmg: 55, rate: 1.2, range: 2.6, splash: 1.1, strip: 3, ground: 1 }] },
    frost: { name: 'Frost', info: 'Slows everything near it.', color: C.teal,
      lv: [{ cost: 70, dmg: 3, rate: 1, range: 1.7, slow: .35, pulse: 1 }, { cost: 60, dmg: 6, rate: 1, range: 2, slow: .45, pulse: 1 }],
      br: [{ name: 'Freezer', info: 'Stops enemies in bursts', cost: 130, dmg: 10, rate: 1, range: 2.1, slow: .5, pulse: 1, stun: .8, every: 3 }, { name: 'Brittle', info: 'Slowed take +35% damage', cost: 130, dmg: 12, rate: 1, range: 2.2, slow: .45, pulse: 1, brittle: 1 }] },
    tesla: { name: 'Tesla', info: 'Lightning jumps between foes.', color: C.purple,
      lv: [{ cost: 130, dmg: 18, rate: 1.1, range: 2.2, chain: 3 }, { cost: 100, dmg: 30, rate: 1.15, range: 2.4, chain: 4 }],
      br: [{ name: 'Storm', info: 'Jumps to 8 targets', cost: 200, dmg: 42, rate: 1.2, range: 2.6, chain: 8 }, { name: 'Zapper', info: 'One big stunning bolt', cost: 190, dmg: 160, rate: .8, range: 2.6, chain: 1, stun: .4 }] },
    laser: { name: 'Laser', info: 'Beam heats up. Ignores armor.', color: C.red,
      lv: [{ cost: 160, dps: 22, range: 2.4, beam: 1, ramp: 3 }, { cost: 120, dps: 40, range: 2.6, beam: 1, ramp: 3 }],
      br: [{ name: 'Prism', info: 'Three beams', cost: 220, dps: 48, range: 2.7, beam: 3, ramp: 2.5 }, { name: 'Focus', info: 'Melts bosses', cost: 220, dps: 70, range: 3, beam: 1, ramp: 5 }] },
    beacon: { name: 'Beacon', info: 'Powers up the towers around it.', color: C.yellow,
      lv: [{ cost: 100, boost: .2, range: 1.5, support: 1 }, { cost: 90, boost: .32, range: 1.5, support: 1 }],
      br: [{ name: 'Amplifier', info: '+55% damage, +reach', cost: 180, boost: .55, reach: .15, range: 1.5, support: 1 }, { name: 'Mint', info: '+35 coins every wave', cost: 160, boost: .32, income: 35, range: 1.5, support: 1 }] }
  };
  const TYPES = Object.keys(TOWERS);

  const FOES = {
    grunt: { name: 'Walker', hp: 42, speed: 1, reward: 5, cost: 1, gap: .7, color: C.red, r: .24 },
    runner: { name: 'Runner', hp: 28, speed: 1.85, reward: 5, cost: .85, gap: .45, color: C.orange, r: .22 },
    swarm: { name: 'Swarm', hp: 16, speed: 1.3, reward: 2, cost: .45, gap: .24, color: '#8a5a3c', r: .15 },
    tank: { name: 'Tank', hp: 170, speed: .62, armor: 7, reward: 15, cost: 3.5, gap: 1.2, lives: 2, color: '#55524b', r: .33 },
    flyer: { name: 'Flyer', hp: 36, speed: 1.05, reward: 7, cost: 1.3, gap: .6, air: 1, color: C.blue, r: .25 },
    shield: { name: 'Shielded', hp: 55, shield: 70, speed: .9, reward: 10, cost: 2.1, gap: .8, color: C.teal, r: .26 },
    splitter: { name: 'Splitter', hp: 110, speed: .8, reward: 8, cost: 2.6, gap: 1, split: 3, color: C.green, r: .31 },
    mini: { name: 'Mini', hp: 28, speed: 1.35, reward: 2, cost: 0, gap: .3, color: C.green, r: .16 },
    healer: { name: 'Medic', hp: 95, speed: .85, reward: 13, cost: 2.6, gap: 1.1, heal: .07, color: '#d9739a', r: .26 },
    ghost: { name: 'Phantom', hp: 85, speed: 1.15, reward: 11, cost: 2.1, gap: .7, immune: 1, color: C.purple, r: .25 },
    boss: { name: 'Boss', hp: 1100, speed: .55, armor: 4, reward: 90, cost: 14, gap: 3, lives: 8, color: C.ink, r: .42 }
  };

  // Paths are corner points on an 8 x 11 grid (may start or end just off the board). rocks block building. hp = balance factor.
  const MAPS = [
    { name: 'First Bend', hp: 1, paths: [[1,-1, 1,3, 6,3, 6,7, 1,7, 1,11]] },
    { name: 'Zigzag', hp: 1, paths: [[-1,1, 6,1, 6,4, 1,4, 1,7, 6,7, 6,9, 3,9, 3,11]] },
    { name: 'Long Hall', hp: 1, paths: [[0,-1, 0,9, 3,9, 3,1, 6,1, 6,11]] },
    { name: 'Spiral', hp: 1, paths: [[-1,0, 7,0, 7,10, 0,10, 0,2, 5,2, 5,8, 2,8, 2,4, 3,4, 3,6]] },
    { name: 'Twin Gates', hp: 1, paths: [[1,-1, 1,4, 3,4, 3,11], [6,-1, 6,4, 3,4, 3,11]] },
    { name: 'Crossroads', hp: 1, paths: [[-1,2, 5,2, 5,8, 2,8, 2,5, 8,5]] },
    { name: 'Rock Garden', hp: 1, rocks: [2,3, 3,4, 5,4, 2,5, 4,5, 0,0, 7,0, 5,1, 3,7, 2,8, 7,7, 0,9], paths: [[4,-1, 4,2, 1,2, 1,6, 6,6, 6,9, 4,9, 4,11]] },
    { name: 'Mirror', hp: 1, rocks: [0,5, 7,5], paths: [[-1,2, 3,2, 3,8, -1,8], [8,2, 4,2, 4,8, 8,8]] },
    { name: 'Switchback', hp: 1, paths: [[-1,0, 6,0, 6,2, 1,2, 1,4, 6,4, 6,6, 1,6, 1,8, 6,8, 6,11]] },
    { name: 'The Knot', hp: 1, rocks: [1,1, 6,9], paths: [[3,-1, 3,3, 0,3, 0,7, 7,7, 7,3, 5,3, 5,11]] },
    { name: 'Pincer', hp: 1, rocks: [1,2, 6,2, 2,8], paths: [[-1,0, 3,0, 3,5, 4,5, 4,11], [8,9, 6,9, 6,5, 4,5, 4,11]] },
    { name: 'Hourglass', hp: 1, rocks: [1,3, 5,5, 2,5, 6,7], paths: [[0,-1, 0,1, 6,1, 6,3, 3,3, 3,7, 1,7, 1,9, 7,9, 7,11]] },
    { name: 'Short Cut', hp: 1, rocks: [0,2, 4,3, 3,7, 7,8], paths: [[2,-1, 2,5, 5,5, 5,11]] },
    { name: 'Comb', hp: 1, rocks: [0,10, 4,5], paths: [[-1,1, 1,1, 1,9, 3,9, 3,1, 5,1, 5,9, 7,9, 7,-1]] },
    { name: 'Last Stand', hp: 1, rocks: [0,6, 7,9, 5,4, 3,1], paths: [[1,-1, 1,3, 4,3, 4,7, 2,7, 2,11], [8,1, 6,1, 6,7, 2,7, 2,11]] }
  ];
  // balance factors found by letting the test bot play (tests/tower-defense.test.js)
  const HP = [.82, 1.55, 1.34, 1.46, .6, .85, .61, .52, 1.17, .85, .66, .73, .45, .62, .57];

  function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------- map geometry ---------- */
  const cache = [];
  function geom(i){
    if (cache[i]) return cache[i];
    const m = MAPS[i], road = new Set(), rocks = new Set();
    const lane = pts => {
      const seg = []; let len = 0;
      for (let k = 0; k + 3 < pts.length; k += 2) {
        const x = pts[k], y = pts[k + 1], dx = Math.sign(pts[k + 2] - x), dy = Math.sign(pts[k + 3] - y), l = Math.abs(pts[k + 2] - x) + Math.abs(pts[k + 3] - y);
        seg.push({ x, y, dx, dy, at: len, l }); len += l;
        for (let j = 0; j <= l; j++) road.add((x + dx * j) + ',' + (y + dy * j));
      }
      return { seg, len, pts };
    };
    const lanes = m.paths.map(lane);
    for (let k = 0; m.rocks && k < m.rocks.length; k += 2) rocks.add(m.rocks[k] + ',' + m.rocks[k + 1]);
    // flyers cut the corners: straight hops between the entrance, two points along the road, and the exit
    const air = lanes.map(l => {
      const at = d => { let k = l.seg.length - 1; while (k > 0 && l.seg[k].at > d) k--; const q = l.seg[k]; return [q.x + q.dx * (d - q.at), q.y + q.dy * (d - q.at)]; };
      const cl = (v, n) => Math.max(-.5, Math.min(n - .5, v)), pts = [0, l.len / 3, l.len * 2 / 3, l.len].map(d => { const p = at(d); return [cl(p[0], W), cl(p[1], H)]; });
      let len = 0; const seg = [];
      for (let k = 0; k < 3; k++) { const [x, y] = pts[k], n = Math.hypot(pts[k + 1][0] - x, pts[k + 1][1] - y) || .01; seg.push({ x, y, dx: (pts[k + 1][0] - x) / n, dy: (pts[k + 1][1] - y) / n, at: len }); len += n; }
      return { seg, len };
    });
    return (cache[i] = { lanes, road, rocks, air });
  }
  function pos(s, e){
    const g = geom(s.map), seg = (FOES[e.type].air ? g.air : g.lanes)[e.lane].seg;
    let k = seg.length - 1; while (k > 0 && seg[k].at > e.d) k--;
    const q = seg[k], t = e.d - q.at;
    return [q.x + q.dx * t, q.y + q.dy * t];
  }
  const lenOf = (s, e) => FOES[e.type].air ? geom(s.map).air[e.lane].len : geom(s.map).lanes[e.lane].len;

  /* ---------- waves ---------- */
  const UNLOCK = [['runner', 0], ['tank', 0], ['swarm', 1], ['flyer', 2], ['shield', 3], ['splitter', 4], ['healer', 5], ['ghost', 6]];
  const waveCount = map => Math.min(20, 12 + Math.floor(map / 2));
  function wave(map, w){
    const r = rng(map * 1009 + w * 31 + 7), total = waveCount(map);
    const open = ['grunt'];
    UNLOCK.forEach(([t, m], i) => { if (map >= m && w >= (m === map ? 2 : Math.min(i + 1, 5))) open.push(t); });
    let budget = 7 + w * 2.6 + w * w * .09;
    const out = [], boss = w === total - 1 || (total >= 14 && w === (total >> 1));
    const add = (type, share) => { const n = Math.max(1, Math.round(share / FOES[type].cost)); out.push([type, Math.min(n, type === 'swarm' ? 40 : 26)]); };
    // the wave right after a new enemy unlocks always shows it off
    const fresh = UNLOCK.find(([t, m]) => m === map && m > 0 && w === 2);
    const pick = () => open[Math.floor(r() * open.length)];
    const a = fresh ? fresh[0] : w === 0 ? 'grunt' : w === 1 ? 'runner' : pick();
    if (boss) { out.push(['boss', w === total - 1 && map >= 7 ? 2 : 1]); budget *= .55; }
    if (w < 3) add(a, budget);
    else { let b = pick(); if (b === a) b = 'grunt'; add(a, budget * .6); add(b, budget * .4); }
    return out;
  }
  const hpScale = (map, w) => (1 + .13 * w + .016 * w * w) * (1 + map * .035) * HP[map] * MAPS[map].hp;

  /* ---------- simulation ---------- */
  function create(map){
    return { map, coins: 210 + map * 6, lives: 20, wave: 0, waves: waveCount(map), towers: [], foes: [], queue: [], t: 0, running: false, over: 0, nid: 1, fx: [], kills: 0, built: 0, leaks: [] };
  }
  const buildable = (s, x, y) => x >= 0 && y >= 0 && x < W && y < H && !geom(s.map).road.has(x + ',' + y) && !geom(s.map).rocks.has(x + ',' + y) && !s.towers.some(t => t.x === x && t.y === y);
  const stat = t => t.lv < 2 ? TOWERS[t.type].lv[t.lv] : TOWERS[t.type].br[t.br];
  function build(s, x, y, type){
    const def = TOWERS[type];
    if (s.over || !def || !buildable(s, x, y) || s.coins < def.lv[0].cost) return null;
    s.coins -= def.lv[0].cost;
    const t = { id: s.nid++, type, x, y, lv: 0, br: -1, cd: 0, spent: def.lv[0].cost, n: 0, aim: -Math.PI / 2, heat: 0, lock: 0, beams: [] };
    s.towers.push(t); s.built++;
    return t;
  }
  function upgradeCost(t, br){ const d = TOWERS[t.type]; return t.lv === 0 ? d.lv[1].cost : t.lv === 1 && d.br[br] ? d.br[br].cost : Infinity; }
  function upgrade(s, t, br){
    const cost = upgradeCost(t, br);
    if (s.over || !s.towers.includes(t) || s.coins < cost) return false;
    s.coins -= cost; t.spent += cost;
    if (t.lv === 0) t.lv = 1; else { t.lv = 2; t.br = br; }
    return true;
  }
  const sellValue = t => Math.floor(t.spent * .7);
  function sell(s, t){
    const i = s.towers.indexOf(t);
    if (s.over || i < 0) return false;
    s.coins += sellValue(t); s.towers.splice(i, 1);
    return true;
  }
  function startWave(s){
    if (s.over || s.running || s.wave >= s.waves) return false;
    const list = wave(s.map, s.wave), lanes = MAPS[s.map].paths.length;
    s.queue = []; let at = 0, n = 0;
    for (const [type, count] of list) {
      for (let i = 0; i < count; i++) { s.queue.push({ type, at, lane: n++ % lanes }); at += FOES[type].gap; }
      at += .8;
    }
    s.t = 0; s.running = true;
    return true;
  }
  function spawn(s, type, lane, d){
    const f = FOES[type], k = hpScale(s.map, s.wave);
    const e = { id: s.nid++, type, lane, d: d || 0, hp: f.hp * k, max: f.hp * k, sh: (f.shield || 0) * k, shMax: (f.shield || 0) * k, quiet: 0, slow: 0, slowT: 0, stun: 0, brittle: 0, strip: 0, x: 0, y: 0 };
    [e.x, e.y] = pos(s, e);
    s.foes.push(e);
  }
  function damage(s, e, amount, pierce){
    if (e.hp <= 0) return;
    if (e.brittle && e.slowT > 0) amount *= 1.35;
    if (!pierce) { const armor = Math.max(0, (FOES[e.type].armor || 0) * (1 + s.wave * .09) - e.strip); if (armor) amount = Math.max(amount * .15, amount - armor); }
    e.quiet = 0;
    if (e.sh > 0) { const used = Math.min(e.sh, amount); e.sh -= used; amount -= used; }
    e.hp -= amount;
  }
  function boostFor(s, t){
    let b = 0, reach = 0;
    for (const o of s.towers) {
      if (o.type !== 'beacon' || o === t) continue;
      const st = stat(o);
      if (Math.hypot(o.x - t.x, o.y - t.y) <= st.range) { b = Math.max(b, st.boost); reach = Math.max(reach, st.reach || 0); }
    }
    return [1 + b, 1 + reach];
  }
  function targets(s, t, st, range){
    const list = [];
    for (const e of s.foes) {
      if (e.hp <= 0 || (st.ground && FOES[e.type].air)) continue;
      const d = Math.hypot(e.x - t.x, e.y - t.y);
      if (d <= range && d >= (st.min || 0)) list.push(e);
    }
    const left = e => lenOf(s, e) - e.d;
    if (st.strong) list.sort((a, b) => (b.hp + b.sh) - (a.hp + a.sh)); else list.sort((a, b) => left(a) - left(b));
    return list;
  }
  const slowIt = (e, amount, time, brittle) => { if (FOES[e.type].immune) return; if (amount >= e.slow || e.slowT <= 0) e.slow = amount; e.slowT = Math.max(e.slowT, time); if (brittle) e.brittle = 1; };
  const stunIt = (e, time) => { if (!FOES[e.type].immune) e.stun = Math.max(e.stun, e.type === 'boss' ? time * .35 : time); };

  function fire(s, t, dt){
    const st = stat(t);
    if (st.support) return;
    const [mult, reach] = boostFor(s, t), range = st.range * reach;
    t.cd -= dt;
    if (st.beam) {
      const list = targets(s, t, st, range).slice(0, st.beam);
      t.beams = list.map(e => e.id);
      if (!list.length) { t.heat = 0; t.lock = 0; return; }
      if (t.lock !== list[0].id) { t.lock = list[0].id; t.heat = st.beam > 1 ? t.heat * .5 : 0; }
      t.heat = Math.min(1, t.heat + dt / 3);
      t.aim = Math.atan2(list[0].y - t.y, list[0].x - t.x);
      for (const e of list) damage(s, e, st.dps * (1 + (st.ramp - 1) * t.heat) * mult * dt, true);
      return;
    }
    if (t.cd > 0) return;
    const list = targets(s, t, st, range);
    if (!list.length) return;
    t.cd = 1 / st.rate;
    const e = list[0];
    t.aim = Math.atan2(e.y - t.y, e.x - t.x); t.n++;
    if (st.pulse) {
      const stun = st.stun && t.n % st.every === 0;
      for (const o of list) { slowIt(o, st.slow, 1.2, st.brittle); damage(s, o, st.dmg * mult); if (stun) stunIt(o, st.stun); }
      s.fx.push({ k: 'ring', x: t.x, y: t.y, r: range, c: stun ? C.blue : C.teal, t: .35, d: .35 });
    } else if (st.splash) {
      const x = e.x, y = e.y;
      for (const o of s.foes) if (o.hp > 0 && !FOES[o.type].air && Math.hypot(o.x - x, o.y - y) <= st.splash) { if (st.strip) o.strip += st.strip; damage(s, o, st.dmg * mult); }
      s.fx.push({ k: 'line', a: [t.x, t.y], b: [x, y], c: C.ink, w: .09, t: .08, d: .08 }, { k: 'ring', x, y, r: st.splash, c: C.orange, t: .22, d: .22, fill: 1 });
    } else if (st.chain) {
      let cur = e; const hit = new Set(), pts = [[t.x, t.y]]; let dmg = st.dmg * mult;
      for (let i = 0; i < st.chain && cur; i++) {
        hit.add(cur); pts.push([cur.x, cur.y]); damage(s, cur, dmg); if (st.stun) stunIt(cur, st.stun); dmg *= st.chain > 4 ? .87 : .75;
        let next = null, nd = 1.6;
        for (const o of s.foes) if (o.hp > 0 && !hit.has(o)) { const d = Math.hypot(o.x - cur.x, o.y - cur.y); if (d < nd) { nd = d; next = o; } }
        cur = next;
      }
      s.fx.push({ k: 'bolt', pts, c: C.purple, t: .14, d: .14 });
    } else {
      damage(s, e, st.dmg * mult, st.pierce);
      s.fx.push({ k: 'line', a: [t.x, t.y], b: [e.x, e.y], c: st.pierce ? C.ink : C.blue, w: st.pierce ? .07 : .09, t: .09, d: .09, dart: !st.pierce });
    }
  }

  function step(s, dt){
    for (const f of s.fx) f.t -= dt;
    if (s.fx.length) s.fx = s.fx.filter(f => f.t > 0);
    if (!s.running || s.over) return;
    s.t += dt;
    while (s.queue.length && s.queue[0].at <= s.t) { const q = s.queue.shift(); spawn(s, q.type, q.lane); }
    for (const e of s.foes) {
      const f = FOES[e.type];
      e.quiet += dt;
      if (e.shMax && e.quiet > 2.5) e.sh = Math.min(e.shMax, e.sh + e.shMax * .5 * dt);
      if (f.heal) for (const o of s.foes) if (o !== e && o.hp > 0 && o.hp < o.max && Math.hypot(o.x - e.x, o.y - e.y) < 1.5) o.hp = Math.min(o.max, o.hp + o.max * f.heal * dt * (o.type === 'boss' ? .2 : 1));
      if (e.stun > 0) e.stun -= dt;
      else e.d += f.speed * (e.slowT > 0 ? 1 - e.slow : 1) * dt;
      if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) e.brittle = 0; }
      [e.x, e.y] = pos(s, e);
      if (e.d >= lenOf(s, e)) { e.gone = true; s.lives -= f.lives || 1; s.leaks.push(e.type); }
    }
    s.foes = s.foes.filter(e => !e.gone);
    for (const t of s.towers) fire(s, t, dt);
    for (const e of s.foes) if (e.hp <= 0) {
      const f = FOES[e.type];
      s.coins += f.reward; s.kills++;
      s.fx.push({ k: 'burst', x: e.x, y: e.y, c: f.color, r: f.r, t: .28, d: .28 });
      if (f.split) for (let i = 0; i < f.split; i++) spawn(s, 'mini', e.lane, Math.max(0, e.d - i * .28));
    }
    s.foes = s.foes.filter(e => e.hp > 0);
    if (s.lives <= 0) { s.lives = 0; s.over = -1; s.running = false; return; }
    if (!s.queue.length && !s.foes.length) {
      s.running = false; s.coins += 18 + s.wave * 3;
      for (const t of s.towers) { s.coins += stat(t).income || 0; t.beams = []; t.heat = 0; }
      s.wave++;
      if (s.wave >= s.waves) s.over = 1;
    }
  }
  const stars = s => s.over !== 1 ? 0 : s.lives >= 19 ? 3 : s.lives >= 10 ? 2 : 1;

  /* ---------- drawing ---------- */
  function poly(g, x, y, r, n, a){ g.beginPath(); for (let i = 0; i < n; i++) { const q = a + i * 2 * Math.PI / n; g.lineTo(x + r * Math.cos(q), y + r * Math.sin(q)); } g.closePath(); }
  function drawFoe(g, e, x, y, u){
    const f = FOES[e.type], r = f.r * u;
    g.fillStyle = f.color; g.strokeStyle = C.ink; g.lineWidth = Math.max(1, u * .035);
    const t = e.type;
    if (t === 'grunt') { g.beginPath(); g.rect(x - r * .9, y - r * .9, r * 1.8, r * 1.8); }
    else if (t === 'runner') poly(g, x, y, r * 1.2, 3, -Math.PI / 2);
    else if (t === 'swarm' || t === 'mini') { g.beginPath(); g.arc(x, y, r, 0, 7); }
    else if (t === 'tank') poly(g, x, y, r * 1.1, 8, Math.PI / 8);
    else if (t === 'flyer') { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 1.5, y + r * .7); g.lineTo(x, y + r * .15); g.lineTo(x - r * 1.5, y + r * .7); g.closePath(); }
    else if (t === 'shield') poly(g, x, y, r, 4, Math.PI / 4);
    else if (t === 'splitter') poly(g, x, y, r * 1.05, 6, 0);
    else if (t === 'healer') { g.beginPath(); g.arc(x, y, r, 0, 7); }
    else if (t === 'ghost') poly(g, x, y, r * 1.2, 4, 0);
    else poly(g, x, y, r, 10, 0);
    g.globalAlpha = t === 'ghost' ? .75 : 1; g.fill(); g.stroke(); g.globalAlpha = 1;
    if (t === 'healer') { g.fillStyle = '#fff'; g.fillRect(x - r * .6, y - r * .18, r * 1.2, r * .36); g.fillRect(x - r * .18, y - r * .6, r * .36, r * 1.2); }
    if (t === 'tank') { g.fillStyle = '#8b867b'; g.fillRect(x - r * .45, y - r * .45, r * .9, r * .9); }
    if (t === 'boss') { g.fillStyle = C.red; poly(g, x, y, r * .5, 4, 0); g.fill(); }
    if (e.sh > 0) { g.strokeStyle = C.teal; g.lineWidth = u * .06; g.beginPath(); g.arc(x, y, r * 1.45, 0, 7); g.stroke(); }
    if (e.slowT > 0) { g.fillStyle = '#fff'; g.fillRect(x - r * .22, y - r * .22, r * .44, r * .44); }
  }
  function drawTower(g, t, x, y, u){
    const d = TOWERS[t.type], r = u * .5;
    g.fillStyle = '#fff'; g.strokeStyle = C.ink; g.lineWidth = Math.max(1, u * .045);
    g.beginPath(); g.rect(x - r * .82, y - r * .82, r * 1.64, r * 1.64); g.fill(); g.stroke();
    g.save(); g.translate(x, y); g.fillStyle = d.color; g.strokeStyle = d.color;
    const a = t.aim == null ? -Math.PI / 2 : t.aim, big = t.lv === 2;
    if (t.type === 'dart') {
      g.rotate(a);
      if (big && t.br === 0) { g.fillRect(0, -r * .34, r * .78, r * .2); g.fillRect(0, r * .14, r * .78, r * .2); }
      else g.fillRect(0, -r * .1, r * (big ? .98 : .72), r * .2);
      g.beginPath(); g.arc(0, 0, r * (t.lv ? .42 : .34), 0, 7); g.fill();
    } else if (t.type === 'cannon') {
      g.rotate(a);
      g.fillRect(0, -r * (big && t.br === 0 ? .32 : .2), r * (big && t.br === 1 ? .8 : .7), r * (big && t.br === 0 ? .64 : .4));
      g.beginPath(); g.arc(0, 0, r * (t.lv ? .5 : .42), 0, 7); g.fill();
      if (big && t.br === 1) { g.fillStyle = C.orange; g.fillRect(r * .6, -r * .24, r * .16, r * .48); }
    } else if (t.type === 'frost') {
      g.lineWidth = r * (t.lv ? .18 : .14);
      for (let i = 0; i < 3; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(-r * .58, 0); g.lineTo(r * .58, 0); g.stroke(); }
      if (big) { g.fillStyle = t.br === 0 ? C.blue : C.ink; poly(g, 0, 0, r * .26, 6, 0); g.fill(); }
    } else if (t.type === 'tesla') {
      g.lineWidth = r * .13;
      g.beginPath(); g.arc(0, 0, r * .55, 0, 7); g.stroke();
      if (t.lv) { g.beginPath(); g.arc(0, 0, r * .3, 0, 7); g.stroke(); }
      g.beginPath(); g.arc(0, 0, r * (big && t.br === 1 ? .28 : .13), 0, 7); g.fill();
      if (big && t.br === 0) for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.fillRect(r * .5, -r * .07, r * .28, r * .14); }
    } else if (t.type === 'laser') {
      g.rotate(a);
      poly(g, 0, 0, r * (t.lv ? .62 : .52), 3, 0); g.fill();
      if (big) { g.fillStyle = C.ink; if (t.br === 0) for (let i = -1; i <= 1; i++) g.fillRect(r * .5, i * r * .24 - r * .06, r * .24, r * .12); else g.fillRect(r * .4, -r * .09, r * .4, r * .18); }
    } else {
      poly(g, 0, 0, r * (t.lv ? .62 : .5), 4, -Math.PI / 2); g.fill();
      g.fillStyle = C.ink; if (big && t.br === 1) { g.beginPath(); g.arc(0, 0, r * .2, 0, 7); g.stroke(); g.fill(); } else { poly(g, 0, 0, r * (big ? .3 : .17), 4, -Math.PI / 2); g.fill(); }
    }
    g.restore();
    // level pips
    g.fillStyle = C.ink;
    for (let i = 0; i <= t.lv; i++) g.fillRect(x - r * .72 + i * r * .22, y + r * .56, r * .14, r * .14);
  }
  function drawBoard(g, s, w, h, sel, time){
    const u = w / W, gm = geom(s.map);
    const cx = x => (x + .5) * u;
    g.fillStyle = C.ground; g.fillRect(0, 0, w, h);
    g.strokeStyle = C.grid; g.lineWidth = 1;
    for (let x = 1; x < W; x++) { g.beginPath(); g.moveTo(x * u, 0); g.lineTo(x * u, h); g.stroke(); }
    for (let y = 1; y < H; y++) { g.beginPath(); g.moveTo(0, y * u); g.lineTo(w, y * u); g.stroke(); }
    g.lineCap = 'square'; g.lineJoin = 'miter'; g.strokeStyle = C.road; g.lineWidth = u * .86;
    for (const l of gm.lanes) { g.beginPath(); for (let k = 0; k < l.pts.length; k += 2) g.lineTo(cx(l.pts[k]), cx(l.pts[k + 1])); g.stroke(); }
    // arrows along the road
    g.fillStyle = '#a8997a';
    for (const l of gm.lanes) for (let d = 1.5; d < l.len - .6; d += 2) {
      let k = l.seg.length - 1; while (k > 0 && l.seg[k].at > d) k--;
      const q = l.seg[k], x = cx(q.x + q.dx * (d - q.at)), y = cx(q.y + q.dy * (d - q.at));
      poly(g, x, y, u * .1, 3, Math.atan2(q.dy, q.dx)); g.fill();
    }
    for (const l of gm.lanes) {
      const p = l.pts, n = p.length, mark = (x, y, c) => { g.fillStyle = c; const px = Math.max(0, Math.min(W - 1, x)), py = Math.max(0, Math.min(H - 1, y)); g.fillRect(cx(px) - u * .32, cx(py) - u * .32, u * .64, u * .64); };
      mark(p[0], p[1], C.red); mark(p[n - 2], p[n - 1], C.ink);
      const ex = cx(Math.max(0, Math.min(W - 1, p[n - 2]))), ey = cx(Math.max(0, Math.min(H - 1, p[n - 1])));
      g.fillStyle = C.paper; g.fillRect(ex - u * .13, ey - u * .13, u * .26, u * .26);
    }
    // the flight path shows whenever flyers are coming
    if (s.wave < s.waves && wave(s.map, s.wave).some(q => FOES[q[0]].air)) {
      g.strokeStyle = C.blue; g.lineWidth = 2; g.setLineDash([3, 7]); g.lineCap = 'butt';
      for (const l of gm.air) { g.beginPath(); for (const q of l.seg) g.lineTo(cx(q.x), cx(q.y)); const q = l.seg[2]; g.lineTo(cx(q.x + q.dx * (l.len - q.at)), cx(q.y + q.dy * (l.len - q.at))); g.stroke(); }
      g.setLineDash([]);
    }
    for (const k of gm.rocks) {
      const [x, y] = k.split(',').map(Number);
      g.fillStyle = C.rock; poly(g, cx(x), cx(y) + u * .03, u * .36, 6, .3 * (x + y)); g.fill();
      g.fillStyle = '#bdb7aa'; poly(g, cx(x) - u * .06, cx(y) - u * .06, u * .17, 5, x); g.fill();
    }
    for (const t of s.towers) drawTower(g, t, cx(t.x), cx(t.y), u);
    if (sel) {
      const t = sel.tower, def = t ? stat(t) : sel.type ? TOWERS[sel.type].lv[0] : null;
      g.strokeStyle = C.ink; g.lineWidth = 2;
      if (sel.x != null) g.strokeRect(sel.x * u + 2, sel.y * u + 2, u - 4, u - 4);
      if (def && sel.x != null) {
        const reach = t ? boostFor(s, t)[1] : 1;
        g.fillStyle = 'rgba(26,26,26,.07)'; g.beginPath(); g.arc(cx(sel.x), cx(sel.y), def.range * reach * u, 0, 7); g.fill();
        g.setLineDash([5, 4]); g.lineWidth = 1.5; g.stroke(); g.setLineDash([]);
        if (!t) { g.globalAlpha = .55; drawTower(g, { type: sel.type, lv: 0 }, cx(sel.x), cx(sel.y), u); g.globalAlpha = 1; }
      }
    }
    for (const e of s.foes) {
      const x = cx(e.x), y = cx(e.y), f = FOES[e.type];
      if (f.air) { g.fillStyle = 'rgba(26,26,26,.18)'; g.beginPath(); g.ellipse(x, y + u * .34, u * .2, u * .08, 0, 0, 7); g.fill(); }
      drawFoe(g, e, x, y + (f.air ? Math.sin(time * 6 + e.id) * u * .05 : 0), u);
      if (e.hp < e.max) { const bw = u * Math.max(.45, f.r * 2), by = y - f.r * u - u * .17; g.fillStyle = C.ink; g.fillRect(x - bw / 2, by, bw, u * .08); g.fillStyle = '#8fc27a'; g.fillRect(x - bw / 2 + 1, by + 1, (bw - 2) * e.hp / e.max, u * .08 - 2); }
    }
    g.lineCap = 'round';
    for (const t of s.towers) if (t.beams && t.beams.length) for (const id of t.beams) {
      const e = s.foes.find(o => o.id === id); if (!e) continue;
      g.strokeStyle = C.red; g.lineWidth = u * (.05 + .09 * t.heat); g.beginPath(); g.moveTo(cx(t.x), cx(t.y)); g.lineTo(cx(e.x), cx(e.y)); g.stroke();
      g.fillStyle = C.red; g.beginPath(); g.arc(cx(e.x), cx(e.y), u * (.06 + .06 * t.heat), 0, 7); g.fill();
    }
    for (const f of s.fx) {
      const k = Math.max(0, f.t / f.d);
      g.strokeStyle = g.fillStyle = f.c;
      if (f.k === 'line') {
        const ax = cx(f.a[0]), ay = cx(f.a[1]), bx = cx(f.b[0]), by = cx(f.b[1]), a = f.dart ? 1 - k : 0, b = f.dart ? Math.min(1, 1.45 - k) : 1;
        g.lineWidth = u * f.w; g.beginPath(); g.moveTo(ax + (bx - ax) * a, ay + (by - ay) * a); g.lineTo(ax + (bx - ax) * b, ay + (by - ay) * b); g.stroke();
      } else if (f.k === 'bolt') {
        g.lineWidth = u * .07; g.beginPath(); g.moveTo(cx(f.pts[0][0]), cx(f.pts[0][1]));
        for (let i = 1; i < f.pts.length; i++) { const a = f.pts[i - 1], b = f.pts[i]; g.lineTo(cx((a[0] + b[0]) / 2 + (i % 2 ? .18 : -.18)), cx((a[1] + b[1]) / 2 - (i % 2 ? .18 : -.18))); g.lineTo(cx(b[0]), cx(b[1])); }
        g.stroke();
      } else if (f.k === 'ring') {
        g.beginPath(); g.arc(cx(f.x), cx(f.y), f.r * u * (1 - k * .6), 0, 7);
        if (f.fill) { g.globalAlpha = .35 * k; g.fill(); }
        g.globalAlpha = k; g.lineWidth = 2; g.stroke(); g.globalAlpha = 1;
      } else {
        g.globalAlpha = k;
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .6, d = (1 - k) * u * .5, q = f.r * u * .6 * k; g.fillRect(cx(f.x) + Math.cos(a) * d - q / 2, cx(f.y) + Math.sin(a) * d - q / 2, q, q); }
        g.globalAlpha = 1;
      }
    }
  }

  /* ---------- screen ---------- */
  const CSS = `.g-tower-defense .td-wave{flex:none;display:flex;align-items:center;justify-content:center;gap:12px;min-height:30px;padding:6px 10px 0;font-size:13px;color:#6f6b63;white-space:nowrap;overflow:hidden}
.g-tower-defense .td-wave span{display:inline-flex;align-items:center;gap:3px;color:#1a1a1a;font-weight:600}
.g-tower-defense .td-wave canvas{width:22px;height:22px}
.g-tower-defense .td-panel{flex:none;height:92px;display:flex;align-items:stretch;justify-content:center;gap:5px;padding:4px 8px}
.g-tower-defense .td-b{flex:1;max-width:96px;min-width:0;border:1.5px solid #d9d4c8;border-radius:10px;background:#fff;color:#1a1a1a;font:600 12px/1.2 system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:3px;cursor:pointer;overflow:hidden}
.g-tower-defense .td-b.on{border-color:#1a1a1a;box-shadow:inset 0 0 0 1px #1a1a1a}
.g-tower-defense .td-b:disabled{opacity:.4}
.g-tower-defense .td-b canvas{width:34px;height:34px}
.g-tower-defense .td-b small{font-weight:400;font-size:11px;color:#6f6b63;text-align:center}
.g-tower-defense .td-b.wide{max-width:150px}
.g-tower-defense .td-info{flex:1;max-width:130px;display:flex;flex-direction:column;justify-content:center;font-size:12px;color:#6f6b63;min-width:0}
.g-tower-defense .td-info b{font:700 16px Georgia,serif;color:#1a1a1a}
.g-tower-defense .kit-stage{padding:6px}
.g-tower-defense .td-maps{align-self:stretch;width:100%;max-width:520px;overflow:auto;display:grid;grid-template-columns:repeat(3,1fr);grid-auto-rows:max-content;gap:8px;padding:4px 2px;position:relative}
.g-tower-defense .td-maps button{display:flex;flex-direction:column;align-items:center;gap:5px;padding:8px 4px;border:1.5px solid #d9d4c8;border-radius:10px;background:#fff;color:#1a1a1a;font:600 12px system-ui,sans-serif;cursor:pointer}
.g-tower-defense .td-maps button.now{border:2.5px solid #1a1a1a}
.g-tower-defense .td-maps button:disabled{opacity:.38;cursor:default}
.g-tower-defense .td-pic{width:64px;height:88px}
.g-tower-defense .td-stars{display:flex;gap:3px}
.g-tower-defense .td-stars i{width:8px;height:8px;transform:rotate(45deg);border:1.5px solid #1a1a1a}
.g-tower-defense .td-stars i.on{background:#e3b23c}
.g-tower-defense .kit-controls{padding-top:4px}
.g-tower-defense .kit-btn{min-width:64px;padding:0 14px}`;

  function icon(size, paint){
    const c = document.createElement('canvas'), d = 2;
    c.width = c.height = size * d; const g = c.getContext('2d'); g.scale(d, d); paint(g, size); return c;
  }

  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit;
    let sel = null, k = null, cv = null, s = null, raf = 0, last = 0, acc = 0, speed = [1, 2, 4].includes(+(ctx.opts || {}).speed) ? +ctx.opts.speed : ctx.save.get('speed', 1), paused = false, time = 0, rep = null, waveEl, panel, key = '', unkeys = null;
    const how = A.ui.howTo(el, { title: 'Hold the Line', key: 'tower-defense', steps: ['Pick a tower below, then tap a free square next to the road.', 'Press Start wave. Enemies that reach the black gate cost you lives.', 'Tap a tower to upgrade or sell it. The third level splits into two choices.', 'Cannons cannot hit flyers. Lasers and snipers cut through armor.'] });

    // map picker: a small picture of every road
    function map(){
      stop();
      el.textContent = '';
      k = kit.frame(el); k.root.classList.add('g-tower-defense');
      const got = ctx.save.get('lv.stars', {}), open = ctx.save.get('lv.unlocked', 1);
      k.stats([['Held', Object.keys(got).length + '/' + MAPS.length]]);
      const list = document.createElement('div'); list.className = 'td-maps';
      let current = null;
      MAPS.forEach((m, i) => {
        const b = document.createElement('button'); b.type = 'button'; b.disabled = i + 1 > open;
        const pic = icon(64, g => { g.canvas.height = 176; g.setTransform(2, 0, 0, 2, 0, 0); drawBoard(g, create(i), 64, 88, null, 0); });
        pic.className = 'td-pic';
        const name = document.createElement('b'); name.textContent = (i + 1) + '. ' + m.name;
        const st = document.createElement('span'); st.className = 'td-stars';
        if (got[i + 1]) st.textContent = 'Held';
        b.append(pic, name, st);
        b.onclick = () => { ctx.sfx('tap'); play(i + 1); };
        if (i + 1 === open) { b.classList.add('now'); current = b; }
        list.append(b);
      });
      k.stage.append(list);
      if (current) list.scrollTop = Math.max(0, current.offsetTop - list.clientHeight / 2);
      how.show();
    }
    function stop(){
      cancelAnimationFrame(raf); raf = 0;
      if (rep) rep.close(); rep = null;
      if (cv) cv.destroy(); cv = null;
      if (k) k.destroy(); k = null;
      if (unkeys) unkeys(); unkeys = null;
    }
    function play(level){
      stop();
      el.textContent = '';
      s = create(level - 1); sel = { type: 'dart' }; paused = false; key = ''; acc = 0;
      k = kit.frame(el); k.root.classList.add('g-tower-defense');
      waveEl = document.createElement('div'); waveEl.className = 'td-wave';
      panel = document.createElement('div'); panel.className = 'td-panel';
      k.root.insertBefore(waveEl, k.stage);
      k.root.insertBefore(panel, k.root.lastChild);
      cv = kit.canvas(k.stage, (g, w, h) => drawBoard(g, s, w, h, sel, time), W / H);
      cv.el.addEventListener('pointerdown', tap);
      unkeys = kit.keys((key2, down) => {
        if (!down) return;
        if (key2 === ' ') go();
        else if (key2 === 'f') faster();
        else if (key2 >= '1' && key2 <= '6') { sel = { type: TYPES[+key2 - 1] }; refresh(); }
        else if (key2 === 'Escape') { sel = null; refresh(); }
      });
      refresh();
      last = performance.now(); raf = requestAnimationFrame(frame);
    }
    function tap(e){
      e.preventDefault();
      if (s.over) return;
      const p = cv.point(e), u = cv.w / W, x = Math.floor(p.x / u), y = Math.floor(p.y / u);
      const t = s.towers.find(o => o.x === x && o.y === y);
      if (t) { sel = { tower: t, x, y }; ctx.sfx('tap'); }
      else if (buildable(s, x, y)) {
        const type = sel && sel.type;
        // first tap previews the reach, second tap on the same square builds
        if (type && sel.x === x && sel.y === y) {
          if (build(s, x, y, type)) { ctx.sfx('place'); sel = { type }; } else ctx.sfx('bad');
        } else { sel = { type: type || (sel && sel.pick) || 'dart', x, y }; ctx.sfx('tap'); }
      } else sel = sel && sel.type ? { type: sel.type } : null;
      refresh();
    }
    function go(){
      if (s.over) return;
      if (s.running) { paused = !paused; refresh(); return; }
      if (startWave(s)) { paused = false; ctx.sfx('whoosh'); refresh(); }
    }
    function faster(){ speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; ctx.save.set('speed', speed); refresh(); }
    function button(cls, label, sub, ic, fn, disabled){
      const b = document.createElement('button'); b.type = 'button'; b.className = 'td-b ' + cls; b.disabled = !!disabled;
      if (ic) b.append(ic);
      if (label) b.append(document.createTextNode(label));
      if (sub) { const m = document.createElement('small'); m.textContent = sub; b.append(m); }
      b.onclick = fn; panel.append(b); return b;
    }
    function refresh(){
      if (!s) return;
      k.stats([['Lives', s.lives], ['Coins', s.coins], ['Wave', Math.min(s.waves, s.wave + 1) + '/' + s.waves]]);
      const t = sel && sel.tower;
      const sig = [s.wave, s.running, speed, paused, s.over, t ? t.id + ':' + t.lv : sel && sel.type, sel && sel.x != null, t ? [0, 1].map(b => s.coins >= upgradeCost(t, b)) : TYPES.map(n => s.coins >= TOWERS[n].lv[0].cost)].join('|');
      if (sig !== key) {
        key = sig;
        waveEl.textContent = '';
        if (!s.over && s.wave < s.waves) {
          waveEl.append(document.createTextNode(s.running ? 'Now' : 'Next'));
          for (const [type, n] of wave(s.map, s.wave)) {
            const sp = document.createElement('span');
            sp.append(icon(22, (g, z) => drawFoe(g, { type }, z / 2, z / 2, z * Math.min(1.9, .45 / FOES[type].r))), document.createTextNode(n + ' ' + FOES[type].name));
            if (FOES[type].air) sp.title = 'Flies over the road';
            waveEl.append(sp);
          }
        }
        panel.textContent = '';
        if (t) {
          const def = TOWERS[t.type], info = document.createElement('div'); info.className = 'td-info';
          const nm = document.createElement('b'); nm.textContent = t.lv === 2 ? def.br[t.br].name : def.name + (t.lv ? ' II' : '');
          const tx = document.createElement('span'); tx.textContent = t.lv === 2 ? def.br[t.br].info : def.info;
          info.append(nm, tx); panel.append(info);
          const up = br => { if (upgrade(s, t, br)) { ctx.sfx('good'); s.fx.push({ k: 'ring', x: t.x, y: t.y, r: .9, c: C.ink, t: .3, d: .3 }); refresh(); } };
          if (t.lv === 0) button('wide', 'Upgrade', def.lv[1].cost + ' coins', null, () => up(0), s.coins < def.lv[1].cost);
          if (t.lv === 1) def.br.forEach((b, i) => button('wide', b.name + ' ' + b.cost, b.info, null, () => up(i), s.coins < b.cost));
          button('', 'Sell', '+' + sellValue(t), null, () => { sell(s, t); ctx.sfx('deal'); sel = null; refresh(); });
        } else for (const n of TYPES) {
          const d = TOWERS[n];
          button(sel && sel.type === n ? 'on' : '', d.name, String(d.lv[0].cost), icon(34, (g, z) => drawTower(g, { type: n, lv: 0 }, z / 2, z / 2, z * 1.12)), () => {
            const at = sel && sel.x != null && !sel.tower ? { x: sel.x, y: sel.y } : {};
            sel = Object.assign({ type: n }, at); ctx.sfx('tap'); refresh();
          });
        }
        k.buttons([
          { label: s.running ? (paused ? 'Resume' : 'Pause') : 'Start wave', primary: !s.running || paused, onClick: go, disabled: !!s.over },
          { label: speed + 'x speed', onClick: faster },
          { label: 'Maps', onClick: map }
        ]);
      }
      cv.redraw();
    }
    function finish(){
      const won = s.over === 1, st = stars(s), n = s.map + 1;
      ctx.sfx(won ? 'win' : 'lose');
      if (won) {
        const all = ctx.save.get('lv.stars', {}); all[n] = Math.max(all[n] || 0, st); ctx.save.set('lv.stars', all);
        if (n >= ctx.save.get('lv.unlocked', 1)) ctx.save.set('lv.unlocked', Math.min(MAPS.length, n + 1));
        ctx.save.set('lv.cur', Math.min(MAPS.length, n + 1));
        const total = Object.values(all).reduce((a, b) => a + b, 0);
        if (ctx.best && total > (ctx.best.get() || 0)) ctx.best.set(total);
      }
      const buttons = [{ label: 'Retry', primary: !won, onClick: () => play(n) }, { label: 'Maps', onClick: map }];
      if (won && n < MAPS.length) buttons.unshift({ label: 'Next map', primary: true, onClick: () => play(n + 1) });
      rep = A.ui.report(el, { title: won ? MAPS[s.map].name + ' held' : 'The gate fell', sub: won ? s.lives + ' lives left' : 'Wave ' + (s.wave + 1) + ' of ' + s.waves, stats: [['Kills', s.kills], ['Towers built', s.built], ['Lives', s.lives]], buttons });
    }
    function frame(now){
      raf = requestAnimationFrame(frame);
      const dt = Math.min(.1, (now - last) / 1000); last = now;
      if (paused || (how && el.querySelector('.howto'))) return;
      time += dt;
      acc += dt * (s.running ? speed : 1);
      let moved = false;
      const lives = s.lives, over = s.over, running = s.running;
      while (acc >= STEP) { step(s, STEP); acc -= STEP; moved = true; }
      if (!moved) return;
      if (s.lives < lives) ctx.sfx('bad');
      if (running && !s.running && !s.over) ctx.sfx('good');
      refresh();
      if (s.over && !over) finish();
    }
    map();
    return { destroy(){ stop(); how.close(); el.textContent = ''; } };
  }

  function cover(){
    let r = '<rect width="512" height="512" fill="#ece7da"/><path d="M96 0V176H352V352H160V512" fill="none" stroke="#cbbf9f" stroke-width="96"/>';
    const t = (x, y, c) => `<rect x="${x}" y="${y}" width="104" height="104" fill="#fff" stroke="#1a1a1a" stroke-width="8"/><circle cx="${x + 52}" cy="${y + 52}" r="26" fill="${c}"/><path d="M${x + 52} ${y + 52}l-46 40" stroke="${c}" stroke-width="18"/>`;
    r += t(228, 36, '#3b6ea8') + t(388, 212, '#c4503e') + t(204, 224, '#1a1a1a') + t(20, 312, '#2f8c88');
    r += '<rect x="68" y="60" width="56" height="56" fill="#c4503e" stroke="#1a1a1a" stroke-width="6"/><path d="M200 146l34 56h-68z" fill="#d67d2c" stroke="#1a1a1a" stroke-width="6"/>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade && window.Arcade.css) window.Arcade.css(CSS);
  Arcade.register({
    id: 'tower-defense', title: 'Hold the Line', tagline: 'Build towers. Stop every wave.', cat: 'arcade',
    how: 'Place towers beside the road to stop each wave before it reaches the gate. Six towers, each with two final upgrades, across 15 maps.',
    colors: ['#4d8a5c', '#1f3a27'], kind: 'solo', modes: [],
    options: [
      { id: 'speed', label: 'Game speed', hint: 'You can still change it with the speed button.', type: 'select', choices: [{ v: 1, label: '1x' }, { v: 2, label: '2x' }, { v: 4, label: '4x' }], default: 1 }
    ],
    cover, mount,
    sim: { W, H, STEP, TOWERS, TYPES, FOES, MAPS, HP, geom, create, build, upgrade, upgradeCost, sell, sellValue, startWave, step, wave, waveCount, buildable, stat, stars }
  });
})();
