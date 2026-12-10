/* Frontier: a small turn-based 4X. Found cities, gather food, wood, stone and gold, research 20 techs, raise armies and take the map.
   You win by conquest or by the highest score after 40 rounds. Solo against 1 to 3 computer rivals, five difficulty levels.
   G.sim is pure so tests can play whole games and rank the bots. */
(function(){
  'use strict';
  const COLORS = ['#c4503e', '#3b6ea8', '#4d8a5c', '#e3b23c'], INK = '#1a1a1a', RES = ['Food', 'Wood', 'Stone', 'Gold'];
  const SHAPE = { scout: 'circle', spear: 'square', archer: 'triangle', knight: 'diamond', legion: 'square2', catapult: 'hex', settler: 'ring' };
  const UT = {
    scout: { n: 'Scout', hp: 6, atk: 2, def: 1, mv: 4, rng: 1, cost: [2, 1, 0, 0], info: 'Fast and weak.' },
    spear: { n: 'Spear', hp: 10, atk: 3, def: 3, mv: 2, rng: 1, cost: [3, 2, 0, 0], info: 'Cheap, solid defender.' },
    archer: { n: 'Archer', hp: 8, atk: 4, def: 1, mv: 2, rng: 2, cost: [2, 3, 0, 0], tech: 'archery', info: 'Shoots 2 tiles. No counter.' },
    knight: { n: 'Knight', hp: 12, atk: 5, def: 3, mv: 3, rng: 1, cost: [4, 0, 0, 2], tech: 'horses', info: 'Fast, hits hard.' },
    legion: { n: 'Legion', hp: 12, atk: 5, def: 5, mv: 2, rng: 1, cost: [3, 0, 2, 2], tech: 'iron', info: 'Tough front line.' },
    catapult: { n: 'Catapult', hp: 8, atk: 6, def: 0, mv: 1, rng: 2, cost: [0, 4, 3, 0], tech: 'siege', siege: 1, info: 'Breaks cities. Slow.' },
    settler: { n: 'Settler', hp: 4, atk: 0, def: 0, mv: 2, rng: 0, cost: [5, 2, 0, 0], info: 'Founds a new city.' }
  };
  const UKINDS = Object.keys(UT);
  const BT = {
    farm: { n: 'Farm', cost: [0, 4, 0, 0], info: '+2 food' }, mill: { n: 'Mill', cost: [2, 2, 0, 0], info: '+2 wood' }, quarry: { n: 'Quarry', cost: [2, 3, 0, 0], info: '+2 stone' },
    market: { n: 'Market', cost: [0, 3, 2, 0], info: '+3 gold' }, walls: { n: 'Walls', cost: [0, 2, 5, 0], tech: 'walls', info: '+10 city hp, +2 defense' }
  };
  const BKINDS = Object.keys(BT);
  const TECH = [
    { id: 'irrigation', n: 'Irrigation', cost: 20, info: 'Plains give +1 food' }, { id: 'logging', n: 'Logging', cost: 20, info: 'Forests give +1 wood' },
    { id: 'masonry', n: 'Masonry', cost: 25, info: 'Hills give +1 stone' }, { id: 'prospect', n: 'Prospecting', cost: 25, info: 'Ore gives +1 gold' },
    { id: 'granary', n: 'Granary', cost: 35, req: ['irrigation'], info: 'Each city +2 food' }, { id: 'carpentry', n: 'Carpentry', cost: 35, req: ['logging'], info: 'Each city +2 wood' },
    { id: 'engineering', n: 'Engineering', cost: 40, req: ['masonry'], info: 'Each city +2 stone' }, { id: 'trade', n: 'Trade', cost: 40, req: ['prospect'], info: 'Each city +3 gold' },
    { id: 'banking', n: 'Banking', cost: 70, req: ['trade'], info: 'Markets give +3 more gold' }, { id: 'surveying', n: 'Surveying', cost: 30, info: 'Settlers and scouts +1 move' },
    { id: 'archery', n: 'Archery', cost: 25, info: 'Unlocks archers' }, { id: 'horses', n: 'Horseback', cost: 30, info: 'Unlocks knights' },
    { id: 'bronze', n: 'Bronze', cost: 35, info: 'All units +1 attack' }, { id: 'iron', n: 'Iron', cost: 60, req: ['bronze'], info: 'Unlocks legions. +1 defense' },
    { id: 'siege', n: 'Siege', cost: 50, req: ['masonry', 'bronze'], info: 'Unlocks catapults' }, { id: 'walls', n: 'Fortification', cost: 30, req: ['masonry'], info: 'Unlocks city walls' },
    { id: 'tactics', n: 'Tactics', cost: 60, req: ['horses', 'bronze'], info: 'All units +1 move' }, { id: 'fortify', n: 'Fieldcraft', cost: 45, req: ['bronze'], info: 'Defenders in forest and hills +1 defense' },
    { id: 'writing', n: 'Writing', cost: 30, info: '+1 gold per city, +3 score' }, { id: 'medicine', n: 'Medicine', cost: 45, req: ['writing'], info: 'Units heal 3 more per turn' }
  ];
  const TI = {}; TECH.forEach((t, i) => { TI[t.id] = i; });
  const has = (s, p, id) => !!(s.tech[p] & (1 << TI[id]));
  const TCOST = { p: 1, f: 2, h: 2, o: 1, w: 99 };
  const TDEF = { p: 1, f: 1.4, h: 1.6, o: 1, w: 1 };
  const START = [[1, 1], [-2, -2], [-2, 1], [1, -2]];

  /* ---------- map ---------- */
  const mul = a => () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  function makeMap(W, H, seed){
    const r = mul(seed), g = new Array(W * H).fill('p');
    for (let i = 0; i < W * H; i++) { const x = r(); g[i] = x < .1 ? 'w' : x < .28 ? 'f' : x < .42 ? 'h' : x < .5 ? 'o' : 'p'; }
    for (let i = 0; i < W * H; i++) g[W * H - 1 - i] = g[i];            // half-turn symmetry keeps it fair
    const at = (x, y) => y * W + x;
    for (const [sx, sy] of START) {
      const x0 = sx < 0 ? W + sx : sx, y0 = sy < 0 ? H + sy : sy;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const x = x0 + dx, y = y0 + dy; if (x >= 0 && y >= 0 && x < W && y < H && g[at(x, y)] === 'w' && Math.max(Math.abs(dx), Math.abs(dy)) <= 1) g[at(x, y)] = 'p'; }
      g[at(x0, y0)] = 'p';
      const put = (ch, dx, dy) => { const x = x0 + dx, y = y0 + dy; if (x >= 0 && y >= 0 && x < W && y < H) { g[at(x, y)] = ch; g[W * H - 1 - at(x, y)] = ch; } };
      const sgn = x0 < W / 2 ? 1 : -1, sgy = y0 < H / 2 ? 1 : -1;
      put('f', sgn, 0); put('h', 0, sgy); put('o', sgn, sgy);
    }
    // water must not cut the map: turn water that separates land into plains
    for (let guard = 0; guard < 40; guard++) {
      const seen = new Set(), st = []; const x0 = 1, y0 = 1; st.push(at(x0, y0)); seen.add(at(x0, y0));
      while (st.length) { const v = st.pop(), x = v % W, y = (v / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const q = at(nx, ny); if (g[q] !== 'w' && !seen.has(q)) { seen.add(q); st.push(q); } } }
      let bad = -1; for (let i = 0; i < W * H; i++) if (g[i] !== 'w' && !seen.has(i)) { bad = i; break; }
      if (bad < 0) break;
      // open the nearest water tile that touches the main land
      let best = -1, bd = 1e9; for (let i = 0; i < W * H; i++) if (g[i] === 'w') { const x = i % W, y = (i / W) | 0; let near = false, far = false; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const q = at(nx, ny); if (seen.has(q)) near = true; else if (g[q] !== 'w') far = true; } if (near && far) { const d = Math.abs(x - bad % W) + Math.abs(y - ((bad / W) | 0)); if (d < bd) { bd = d; best = i; } } }
      if (best < 0) break; g[best] = 'p'; g[W * H - 1 - best] = 'p';
    }
    return g.join('');
  }

  /* ---------- rules ---------- */
  const SIZES = { small: [8, 8], medium: [10, 10] };
  const ter = (s, x, y) => s.g[y * s.W + x];
  const inb = (s, x, y) => x >= 0 && y >= 0 && x < s.W && y < s.H;
  const cheb = (a, b, c, d) => Math.max(Math.abs(a - c), Math.abs(b - d));
  const cityAt = (s, x, y) => s.cities.find(c => c.x === x && c.y === y);
  const unitAt = (s, x, y) => s.units.find(u => u.x === x && u.y === y);
  function init(players, opts){
    opts = opts || {};
    const np = players.length, [W, H] = SIZES[opts.size] || SIZES.small, seed = (Math.random() * 4294967296) >>> 0;
    const want = Math.max(2, Math.min(4, +opts.seats || 2)), active = players.map((p, i) => i);
    for (let i = np - 1; i >= 0 && active.length > want; i--) if (players[i].bot && active.length > 2) active.splice(active.indexOf(i), 1);
    const s = { W, H, g: makeMap(W, H, seed), np, turn: active[0], round: 1, cap: 40, cities: [], units: [], res: players.map(() => [6, 6, 2, 10]), tech: players.map(() => 0), alive: players.map((p, i) => active.indexOf(i) >= 0), nid: 1, ev: null, nx: 0, sc: players.map(() => 0), h: [], over: false };
    active.forEach((p, k) => {
      const [sx, sy] = START[k], x = sx < 0 ? W + sx : sx, y = sy < 0 ? H + sy : sy;
      s.cities.push({ id: s.nid++, p, x, y, hp: 20, b: 0, act: 0, hit: 0 });
      s.units.push(mk(s, p, 'spear', x + (x < W / 2 ? 1 : -1), y)); s.units.push(mk(s, p, 'scout', x, y + (y < H / 2 ? 1 : -1)));
    });
    for (const u of s.units) if (ter(s, u.x, u.y) === 'w') { u.x = s.cities.find(c => c.p === u.p).x; u.y = s.cities.find(c => c.p === u.p).y; }
    s.h.push(scores(s)); beginTurn(s, s.turn);
    return s;
  }
  function mk(s, p, k, x, y){ const d = UT[k]; return { id: s.nid++, p, k, x, y, hp: d.hp, mv: d.mv, ac: 0 }; }
  const mvOf = (s, p, k) => UT[k].mv + (has(s, p, 'tactics') ? 1 : 0) + (has(s, p, 'surveying') && (k === 'settler' || k === 'scout') ? 1 : 0);
  const atkOf = (s, p, k) => UT[k].atk + (has(s, p, 'bronze') ? 1 : 0);
  function income(s, p){
    const r = [0, 0, 0, 0];
    for (const c of s.cities) {
      if (c.p !== p) continue;
      r[0] += 1; r[1] += 2; r[3] += 1;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue; const x = c.x + dx, y = c.y + dy; if (!inb(s, x, y)) continue; const t = ter(s, x, y);
        if (t === 'p') r[0] += 1 + (has(s, p, 'irrigation') ? 1 : 0); else if (t === 'f') r[1] += 1 + (has(s, p, 'logging') ? 1 : 0);
        else if (t === 'h') r[2] += 1 + (has(s, p, 'masonry') ? 1 : 0); else if (t === 'o') r[3] += 1 + (has(s, p, 'prospect') ? 1 : 0); else if (t === 'w') r[0] += 1;
      }
      if (c.b & 1) r[0] += 2; if (c.b & 2) r[1] += 2; if (c.b & 4) r[2] += 2; if (c.b & 8) r[3] += 3 + (has(s, p, 'banking') ? 3 : 0);
      if (has(s, p, 'granary')) r[0] += 2; if (has(s, p, 'carpentry')) r[1] += 2; if (has(s, p, 'engineering')) r[2] += 2; if (has(s, p, 'trade')) r[3] += 3; if (has(s, p, 'writing')) r[3] += 1;
    }
    return r;
  }
  const bIdx = k => BKINDS.indexOf(k) < 0 ? -1 : [1, 2, 4, 8, 16][BKINDS.indexOf(k)];
  const cityMax = c => 20 + (c.b & 16 ? 10 : 0);
  function beginTurn(s, p){
    const inc = income(s, p); for (let i = 0; i < 4; i++) s.res[p][i] += inc[i];
    for (const c of s.cities) if (c.p === p) { c.act = 0; if (!c.hit) c.hp = Math.min(cityMax(c), c.hp + 3); c.hit = 0; }
    for (const u of s.units) if (u.p === p) {
      const rested = u.mv === mvOf(s, p, u.k) && !u.ac; const c = cityAt(s, u.x, u.y);
      if (rested && u.hp < UT[u.k].hp) u.hp = Math.min(UT[u.k].hp, u.hp + 2 + (c && c.p === p ? 2 : 0) + (has(s, p, 'medicine') ? 3 : 0));
      u.mv = mvOf(s, p, u.k); u.ac = 0;
    }
  }
  const scores = s => s.sc.map((_, p) => !s.alive[p] ? 0 : s.cities.filter(c => c.p === p).length * 10 + TECH.filter(t => has(s, p, t.id)).length * 3 + (has(s, p, 'writing') ? 3 : 0) + s.units.filter(u => u.p === p && u.k !== 'settler').length + s.sc[p]);
  const canPay = (res, cost) => cost.every((c, i) => res[i] >= c);
  const pay = (res, cost) => { for (let i = 0; i < 4; i++) res[i] -= cost[i]; };
  const unlocked = (s, p, k) => !UT[k].tech || has(s, p, UT[k].tech);
  const techOpen = (s, p, id) => { const t = TECH[TI[id]]; return !has(s, p, id) && (t.req || []).every(r => has(s, p, r)); };

  // tiles a unit can reach this turn: Map(index -> cost), without ending on occupied tiles
  function reach(s, u){
    const dist = new Map([[u.y * s.W + u.x, 0]]), q = [[u.x, u.y]], out = new Map();
    while (q.length) {
      q.sort((a, b) => dist.get(a[1] * s.W + a[0]) - dist.get(b[1] * s.W + b[0]));
      const [x, y] = q.shift(), d0 = dist.get(y * s.W + x);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (!inb(s, nx, ny)) continue;
        const t = ter(s, nx, ny); if (t === 'w') continue;
        const k = ny * s.W + nx, nd = d0 + TCOST[t];
        if (nd > u.mv && !(d0 < u.mv && nd > u.mv && d0 === 0 && false)) { if (!(d0 < u.mv)) continue; }
        // a unit with movement left may always step onto an adjacent tile (like most strategy games)
        const e = unitAt(s, nx, ny), c = cityAt(s, nx, ny);
        if (e && e.p !== u.p) continue;
        if (c && c.p !== u.p && !(c.hp <= 0 && UT[u.k].rng === 1 && UT[u.k].atk > 0 && !e)) continue;
        if (dist.has(k) && dist.get(k) <= nd) continue;
        dist.set(k, nd);
        if (!(c && c.p !== u.p)) q.push([nx, ny]);
        if (!e) out.set(k, nd);
      }
    }
    return out;
  }
  const defOf = (s, e, x, y) => {
    const p = e.p, t = ter(s, x, y); let d = UT[e.k].def + (has(s, p, 'iron') && e.k !== 'settler' ? 1 : 0);
    d *= TDEF[t]; if ((t === 'f' || t === 'h') && has(s, p, 'fortify')) d += 1;
    return d;
  };
  function damage(s, att, target){ // target: {unit} or {city}
    const a = atkOf(s, att.p, att.k) * 1.3;
    if (target.unit) { const u = target.unit, c = cityAt(s, u.x, u.y); let d = defOf(s, u, u.x, u.y); if (c && c.p === u.p) d += 1.5 + (c.b & 16 ? 2 : 0); return Math.max(1, Math.round(a - d * .6)); }
    const c = target.city; return Math.max(1, Math.round((a - (3 + (c.b & 16 ? 2 : 0)) * .6) * (UT[att.k].siege ? 2 : 1)));
  }
  function kill(s, u, by){ s.units.splice(s.units.indexOf(u), 1); if (by != null) s.sc[by] += 1; }
  function checkDead(s){
    for (let p = 0; p < s.np; p++) if (s.alive[p] && !s.cities.some(c => c.p === p) && !s.units.some(u => u.p === p && u.k === 'settler')) { s.alive[p] = false; s.units = s.units.filter(u => u.p !== p); }
  }
  function action(s, p, a){
    if (!a || s.over || p !== s.turn || !s.alive[p]) return null;
    if (a.t === 'turn') { // a whole bot turn in one message
      let n = 0; for (const sub of a.a || []) { if (n++ > 60) break; if (sub.t === 'turn') continue; if (sub.t === 'end') break; action(s, p, sub); }
      return action(s, p, { t: 'end' });
    }
    const u = a.u != null ? s.units.find(q => q.id === a.u && q.p === p) : null;
    if (a.t === 'move') {
      if (!u || !Number.isInteger(a.x) || !Number.isInteger(a.y) || !inb(s, a.x, a.y)) return null;
      const r = reach(s, u), k = a.y * s.W + a.x; if (!r.has(k)) return null;
      const c = cityAt(s, a.x, a.y), from = [u.x, u.y];
      u.mv = Math.max(0, u.mv - r.get(k)); u.x = a.x; u.y = a.y;
      if (c && c.p !== p) { // walk in: take it
        const old = c.p; c.p = p; c.hp = 6; c.b &= ~16; c.act = 3; s.sc[p] += 5; u.mv = 0; checkDead(s);
        s.nx++; s.ev = { k: 'take', x: c.x, y: c.y, p, q: old, i: s.nx }; return s;
      }
      s.nx++; s.ev = { k: 'move', u: u.id, from, i: s.nx }; return s;
    }
    if (a.t === 'atk') {
      if (!u || u.ac || !Number.isInteger(a.x) || !Number.isInteger(a.y) || !inb(s, a.x, a.y) || !UT[u.k].atk) return null;
      const d = cheb(u.x, u.y, a.x, a.y); if (d < 1 || d > UT[u.k].rng) return null;
      const e = unitAt(s, a.x, a.y), c = cityAt(s, a.x, a.y);
      if (e && e.p !== p) {
        const dmg = damage(s, u, { unit: e }); e.hp -= dmg; let back = 0;
        if (e.hp <= 0) kill(s, e, p);
        else if (d === 1 && UT[e.k].atk) { back = Math.max(1, Math.round(atkOf(s, e.p, e.k) - UT[u.k].def * .6)); u.hp -= back; if (u.hp <= 0) kill(s, u, e.p); }
        u.ac = 1; u.mv = 0; s.nx++; s.ev = { k: 'atk', f: [u.x, u.y], x: a.x, y: a.y, d: dmg, b: back, p, i: s.nx }; checkDead(s); return s;
      }
      if (c && c.p !== p && !e) {
        const dmg = damage(s, u, { city: c }); c.hp -= dmg; c.hit = 1; u.ac = 1; u.mv = 0;
        s.nx++; s.ev = { k: 'atk', f: [u.x, u.y], x: a.x, y: a.y, d: dmg, b: 0, p, i: s.nx };
        if (c.hp <= 0 && UT[u.k].rng === 1) { const old = c.p; c.p = p; c.hp = 6; c.b &= ~16; c.act = 3; u.x = c.x; u.y = c.y; s.sc[p] += 5; s.ev = { k: 'take', x: c.x, y: c.y, p, q: old, i: s.nx }; checkDead(s); }
        else if (c.hp < 0) c.hp = 0;
        return s;
      }
      return null;
    }
    if (a.t === 'found') {
      if (!u || u.k !== 'settler' || u.mv < 1 && false) return null;
      if (ter(s, u.x, u.y) === 'w' || s.cities.some(c => cheb(c.x, c.y, u.x, u.y) < 3) || s.cities.filter(c => c.p === p).length >= 5) return null;
      s.cities.push({ id: s.nid++, p, x: u.x, y: u.y, hp: 14, b: 0, act: 3, hit: 0 }); kill(s, u, null); s.nx++; s.ev = { k: 'found', x: u.x, y: u.y, p, i: s.nx }; return s;
    }
    if (a.t === 'train') {
      const c = s.cities.find(q => q.id === a.c && q.p === p), d = UT[a.k];
      if (!c || !d || (c.act & 1) || !unlocked(s, p, a.k) || !canPay(s.res[p], d.cost) || s.units.filter(q => q.p === p).length >= 14) return null;
      let spot = null;
      for (let dy = -1; dy <= 1 && !spot; dy++) for (let dx = -1; dx <= 1 && !spot; dx++) { const x = c.x + dx, y = c.y + dy; if (inb(s, x, y) && ter(s, x, y) !== 'w' && !unitAt(s, x, y) && !cityAt(s, x, y)) spot = [x, y]; }
      if (!spot && !unitAt(s, c.x, c.y)) spot = [c.x, c.y];
      if (!spot) return null;
      pay(s.res[p], d.cost); c.act |= 1; const nu = mk(s, p, a.k, spot[0], spot[1]); nu.mv = 0; nu.ac = 1; s.units.push(nu); s.nx++; s.ev = { k: 'train', x: spot[0], y: spot[1], p, i: s.nx }; return s;
    }
    if (a.t === 'build') {
      const c = s.cities.find(q => q.id === a.c && q.p === p), d = BT[a.k], bit = bIdx(a.k);
      if (!c || !d || (c.act & 2) || (c.b & bit) || (d.tech && !has(s, p, d.tech)) || !canPay(s.res[p], d.cost)) return null;
      pay(s.res[p], d.cost); c.act |= 2; c.b |= bit; if (a.k === 'walls') c.hp += 10; s.nx++; s.ev = { k: 'build', x: c.x, y: c.y, p, i: s.nx }; return s;
    }
    if (a.t === 'tech') {
      const id = a.k; if (TI[id] == null || !techOpen(s, p, id) || s.res[p][3] < TECH[TI[id]].cost) return null;
      s.res[p][3] -= TECH[TI[id]].cost; s.tech[p] |= 1 << TI[id]; s.nx++; s.ev = { k: 'tech', p, id, i: s.nx }; return s;
    }
    if (a.t === 'end') {
      let nx = p, wrapped = false;
      for (let k = 0; k < s.np; k++) { const q = (nx + 1) % s.np; if (q <= nx) wrapped = true; nx = q; if (s.alive[nx]) break; }
      if (wrapped) { s.round++; s.h.push(scores(s)); }
      s.turn = nx; s.nx++; s.ev = { k: 'end', p, i: s.nx }; beginTurn(s, nx); return s;
    }
    return null;
  }
  function result(s){
    const live = []; for (let i = 0; i < s.np; i++) if (s.alive[i]) live.push(i);
    const sc = scores(s);
    if (live.length === 1) return { winner: live[0], draw: false, text: 'Conquest', scores: sc };
    if (s.round > s.cap) { let b = live[0]; for (const i of live) if (sc[i] > sc[b]) b = i; return { winner: b, draw: false, text: 'Highest score after ' + s.cap + ' rounds', scores: sc }; }
    return null;
  }

  /* ---------- bots ---------- */
  // exp: cities wanted, eco: builds economy, tech: research order quality, war: army sense, aggr: when it attacks, rand: mistakes
  const LEVELS = [null,
    { exp: 1, eco: 0, tech: 0, war: 0, rand: .6, hold: 0, gath: 0 },
    { exp: 1, eco: 1, tech: 1, war: 1, rand: .46, hold: 1, gath: 3 },
    { exp: 2, eco: 2, tech: 2, war: 2, rand: .16, hold: 1, gath: 4 },
    { exp: 2, eco: 2, tech: 3, war: 3, rand: .09, hold: 1, gath: 4 },
    { exp: 2, eco: 3, tech: 4, war: 3, rand: 0, hold: 1, gath: 5 }];
  const TECH_ORDER = [[], ['irrigation', 'logging'], ['irrigation', 'logging', 'prospect', 'masonry', 'granary', 'bronze', 'archery'], ['irrigation', 'prospect', 'logging', 'masonry', 'granary', 'trade', 'bronze', 'archery', 'carpentry', 'horses', 'iron'],
    ['irrigation', 'prospect', 'trade', 'masonry', 'bronze', 'granary', 'archery', 'logging', 'horses', 'carpentry', 'iron', 'engineering', 'siege', 'banking', 'tactics', 'walls']];
  const rr = Math.random;
  function powerOf(s, u){ const d = UT[u.k]; return (d.atk + 1) * (d.hp ? u.hp / d.hp : 1) * 2 + d.def * .6 + (d.rng > 1 ? 1 : 0); }
  function ai(s, p, diff){
    const L = LEVELS[Math.max(1, Math.min(5, diff || 3))], acts = [], me = s.cities.filter(c => c.p === p), mine = s.units.filter(u => u.p === p);
    const sim = JSON.parse(JSON.stringify(s)); // plan on a copy so the real state is only changed by the real action
    const run = a => { const r = action(sim, p, a); if (r) acts.push(a); return !!r; };
    const foes = s.units.filter(u => u.p !== p && s.alive[u.p]), foeCities = s.cities.filter(c => c.p !== p && s.alive[c.p]);
    // research
    const order = TECH_ORDER[L.tech] || [];
    if (rr() >= L.rand) for (const id of order) if (techOpen(sim, p, id)) { if (sim.res[p][3] >= TECH[TI[id]].cost + (L.eco ? 0 : 0)) run({ t: 'tech', k: id }); break; }
    // settlers
    for (const u of sim.units.filter(q => q.p === p && q.k === 'settler')) {
      let best = null, bv = -1e9;
      for (let y = 0; y < sim.H; y++) for (let x = 0; x < sim.W; x++) {
        const t = ter(sim, x, y); if (t === 'w' || sim.cities.some(c => cheb(c.x, c.y, x, y) < 3)) continue;
        const d = cheb(u.x, u.y, x, y); if (d > 7) continue;
        let v = -d * 1.2; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = inb(sim, x + dx, y + dy) ? ter(sim, x + dx, y + dy) : 'w'; v += q === 'p' ? 1 : q === 'f' ? 1 : q === 'h' ? 1.3 : q === 'o' ? 1.8 : .6; }
        const fd = Math.min(99, ...foeCities.map(c => cheb(c.x, c.y, x, y))); if (fd < 4) v -= 4;
        if (v > bv) { bv = v; best = [x, y]; }
      }
      if (best) { if (u.x === best[0] && u.y === best[1]) run({ t: 'found', u: u.id }); else { stepToward(sim, u, best[0], best[1], run); if (u.x === best[0] && u.y === best[1]) run({ t: 'found', u: u.id }); } }
    }
    // cities: settle, build economy, train soldiers
    for (const c of sim.cities.filter(q => q.p === p)) {
      const ncity = sim.cities.filter(q => q.p === p).length, nset = sim.units.filter(q => q.p === p && q.k === 'settler').length;
      const army = sim.units.filter(q => q.p === p && q.k !== 'settler' && q.k !== 'scout').length;
      if (L.eco && !(c.act & 2) && sim.round >= 2) {
        const want = L.eco >= 3 ? ['mill', 'market', 'quarry', 'walls'] : L.eco >= 2 ? ['mill', 'market'] : ['mill'];
        for (const b of want) { if (b === 'walls' && !(foes.some(f => cheb(f.x, f.y, c.x, c.y) < 5))) continue; if (!(c.b & bIdx(b)) && run({ t: 'build', c: c.id, k: b })) break; }
      }
      if (c.act & 1) continue;
      if (rr() < L.rand * .5) { run({ t: 'train', c: c.id, k: pick(['spear', 'scout']) }); continue; }
      if (ncity + nset < L.exp && sim.round > 1 && army >= (L.war ? 1 : 0) && run({ t: 'train', c: c.id, k: 'settler' })) continue;
      const choices = []; const mix = L.war >= 2;
      for (const k of ['knight', 'legion', 'catapult', 'archer', 'spear', 'scout']) if (unlocked(sim, p, k)) choices.push(k);
      let order;
      if (!L.war) order = ['spear', 'spear', 'scout'];
      else if (L.war === 1) order = ['spear', 'archer', 'spear', 'knight'].filter(k => unlocked(sim, p, k));
      else {
        const cnt = k => sim.units.filter(q => q.p === p && q.k === k).length;
        order = [];
        if (unlocked(sim, p, 'catapult') && cnt('catapult') < 1 + Math.floor(army / 4) && foeCities.length) order.push('catapult');
        if (unlocked(sim, p, 'legion') && cnt('legion') < 3) order.push('legion');
        if (unlocked(sim, p, 'knight') && cnt('knight') < 3) order.push('knight');
        if (unlocked(sim, p, 'archer') && cnt('archer') < 1 + (cnt('spear') + cnt('legion'))) order.push('archer');
        order.push('spear');
      }
      for (const k of order) if (run({ t: 'train', c: c.id, k })) break;
    }
    // units
    const order2 = sim.units.filter(q => q.p === p && q.k !== 'settler').sort((a, b) => UT[b.k].rng - UT[a.k].rng);
    for (const u of order2) {
      if (!sim.units.includes(u)) continue;
      const myCity = sim.cities.filter(c => c.p === p);
      if (rr() < L.rand * .6) { wander(sim, u, run); continue; }
      const army = sim.units.filter(q => q.p === p && q.k !== 'settler' && q.k !== 'scout').length;
      const gath = L.gath;
      const home = myCity.length ? nearest(myCity, u) : null;
      const committed = foeCities.some(c => sim.units.some(q => q.p === p && q.k !== 'settler' && cheb(q.x, q.y, c.x, c.y) <= 3));
      const going = !gath || army >= gath || committed || sim.round >= 30;
      // 1. fight what is in reach (when not marching, only near home)
      const tg = bestTarget(sim, p, u, L);
      if (tg && (going || !home || cheb(tg.x, tg.y, home.x, home.y) <= 4)) {
        if (tg.moveTo) run({ t: 'move', u: u.id, x: tg.moveTo[0], y: tg.moveTo[1] });
        if (sim.units.includes(u)) run({ t: 'atk', u: u.id, x: tg.x, y: tg.y });
        continue;
      }
      // 2. hold home when threatened
      const threatened = myCity.find(c => !unitAt(sim, c.x, c.y) && sim.units.some(f => f.p !== p && sim.alive[f.p] && cheb(f.x, f.y, c.x, c.y) <= 3));
      if (L.hold && threatened && cheb(u.x, u.y, threatened.x, threatened.y) <= u.mv + 3) { stepToward(sim, u, threatened.x, threatened.y, run); continue; }
      if (L.hold && u.hp < UT[u.k].hp * .5 && home) { stepToward(sim, u, home.x, home.y, run); continue; }
      // 3. gather, then advance on the best enemy city together
      if (!L.war && rr() < .5) { wander(sim, u, run); continue; }
      if (!going) { if (home && cheb(u.x, u.y, home.x, home.y) > 2) stepToward(sim, u, home.x, home.y, run); continue; }
      if (foeCities.length) {
        const goal = foeCities.slice().sort((a, b) => cheb(u.x, u.y, a.x, a.y) + (L.war >= 2 ? a.hp / 8 : 0) - cheb(u.x, u.y, b.x, b.y) - (L.war >= 2 ? b.hp / 8 : 0))[0];
        stepToward(sim, u, goal.x, goal.y, run, L.war >= 3 ? 1 : 0);
      }
    }
    // spend leftovers on economy buildings late
    return { t: 'turn', a: acts };
  }
  const pick = a => a[Math.floor(rr() * a.length)];
  const nearest = (list, u) => list.slice().sort((a, b) => cheb(u.x, u.y, a.x, a.y) - cheb(u.x, u.y, b.x, b.y))[0];
  function wander(s, u, run){ const r = [...reach(s, u).keys()]; if (r.length) { const k = pick(r); run({ t: 'move', u: u.id, x: k % s.W, y: (k / s.W) | 0 }); } }
  function stepToward(s, u, gx, gy, run, avoid){
    if (u.mv <= 0) return;
    const r = reach(s, u); let best = null, bd = cheb(u.x, u.y, gx, gy) * 10 + (ter(s, u.x, u.y) === 'h' ? -1 : 0);
    for (const [k] of r) { const x = k % s.W, y = (k / s.W) | 0; let d = cheb(x, y, gx, gy) * 10 + Math.abs(x - gx) + Math.abs(y - gy); const t = ter(s, x, y); if (avoid && (t === 'h' || t === 'f')) d -= 3; if (d < bd) { bd = d; best = [x, y]; } }
    if (best) run({ t: 'move', u: u.id, x: best[0], y: best[1] });
  }
  // the best attack this unit can make now (maybe after a step); returns {x,y,moveTo?}
  function bestTarget(s, p, u, L){
    const d = UT[u.k]; if (!d.atk || u.ac) return null;
    const spots = [[u.x, u.y]]; if (u.mv > 0) for (const [k] of reach(s, u)) spots.push([k % s.W, (k / s.W) | 0]);
    let best = null, bv = L.war ? 0 : -9;
    for (const [sx, sy] of spots) {
      for (const e of s.units) if (e.p !== p && s.alive[e.p] && cheb(sx, sy, e.x, e.y) <= d.rng && cheb(sx, sy, e.x, e.y) >= 1) {
        const dmg = damage(s, u, { unit: e }), kills = dmg >= e.hp, back = d.rng > 1 || kills ? 0 : Math.max(1, Math.round(atkOf(s, e.p, e.k) - UT[u.k].def * .6));
        let v = dmg * (UT[e.k].atk ? 1 : .5) + (kills ? 6 : 0) - back * (L.war >= 2 ? 1.1 : .2) + (ter(s, sx, sy) === 'h' ? .5 : 0);
        if (L.war >= 3 && !kills && back >= u.hp) v -= 8; if (e.k === 'settler') v += 4;
        if (v > bv) { bv = v; best = { x: e.x, y: e.y, moveTo: sx === u.x && sy === u.y ? null : [sx, sy] }; }
      }
      for (const c of s.cities) if (c.p !== p && s.alive[c.p] && cheb(sx, sy, c.x, c.y) <= d.rng && !unitAt(s, c.x, c.y)) {
        const dmg = damage(s, u, { city: c }); let v = dmg * (d.siege ? 1.6 : 1.1) + (dmg >= c.hp && d.rng === 1 ? 14 : 0);
        if (v > bv) { bv = v; best = { x: c.x, y: c.y, moveTo: sx === u.x && sy === u.y ? null : [sx, sy] }; }
      }
    }
    // do not charge a strong garrison on low levels' good days
    return best;
  }

  /* ---------- screen ---------- */
  const CSS = `.g-frontier .fr-panel{flex:none;display:flex;gap:6px;overflow-x:auto;padding:6px 10px 2px;scrollbar-width:none;min-height:58px;align-items:stretch}
.g-frontier .fr-panel::-webkit-scrollbar{display:none}
.g-frontier .fr-b{flex:none;min-width:70px;padding:5px 9px;border:1.5px solid #1a1a1a;border-radius:8px;background:#fff;font:600 12px system-ui,sans-serif;color:#1a1a1a;text-align:center;cursor:pointer}
.g-frontier .fr-b small{display:block;font:500 10.5px system-ui,sans-serif;color:#6f6b63;margin-top:1px}
.g-frontier .fr-b:disabled{opacity:.35}
.g-frontier .fr-i{flex:1 0 100%;font-size:12.5px;color:#6f6b63;align-self:center;text-align:center}
.g-frontier .kit-stage{padding:4px}
.fr-tech{position:fixed;inset:0;z-index:60;max-width:520px;margin:0 auto;font-family:system-ui,sans-serif;color:#1a1a1a;background:#faf8f3;display:flex;flex-direction:column;padding:12px;gap:8px}
.fr-tech h3{margin:0;font:700 20px Georgia,serif}
.fr-tl{flex:1;overflow:auto;display:flex;flex-direction:column;gap:6px}
.fr-t{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 10px;border:1.5px solid #d9d4c8;border-radius:10px;background:#fff;font:inherit;color:#1a1a1a;text-align:left;cursor:pointer}
.fr-t.ok{border-color:#1a1a1a}.fr-t.got{background:#efe9d8}.fr-t:disabled{opacity:.5}
.fr-t b{display:block;font:700 13.5px system-ui,sans-serif}.fr-t small{display:block;color:#6f6b63;font-size:11.5px}
.fr-t span{font:700 14px Georgia,serif}`;

  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit, k = kit.frame(el); k.root.classList.add('g-frontier');
    const how = A.ui.howTo(el, { title: 'Frontier', key: 'frontier', steps: ['Cities make food, wood, stone and gold from the land around them. Tap a city to train units or build.', 'Tap a unit, then a highlighted tile to move, or a red ring to attack. Settlers found new cities.', 'Spend gold on techs. Better farms, armies and walls come from the tech list.', 'Take every enemy city, or have the highest score after 40 rounds.'] });
    const panel = document.createElement('div'); panel.className = 'fr-panel'; k.root.insertBefore(panel, k.root.lastChild);
    let cur = null, sel = null, raf = 0, rep = null, doneShown = false, lastNx = -1, tween = {}, pops = [], pulse = [], flash = {}, hint = '';
    const cv = kit.canvas(k.stage, draw, 1);
    const mineTurn = () => cur && !cur.over && ctx.isMine(cur.turn) && !(ctx.players[cur.turn] || {}).bot;
    function geom(w, h){ const u = Math.min(w / cur.W, h / cur.H); return { u, ox: (w - u * cur.W) / 2, oy: (h - u * cur.H) / 2 }; }
    function draw(g, w, h){
      g.clearRect(0, 0, w, h); g.fillStyle = '#faf8f3'; g.fillRect(0, 0, w, h);
      if (!cur) return;
      const { u, ox, oy } = geom(w, h), S = cur, now = performance.now();
      const tx = x => ox + x * u, ty = y => oy + y * u;
      for (let y = 0; y < S.H; y++) for (let x = 0; x < S.W; x++) {
        const t = ter(S, x, y), px = tx(x), py = ty(y);
        g.fillStyle = t === 'w' ? '#dce8ee' : '#f1ede3'; g.fillRect(px, py, u, u);
        g.strokeStyle = '#d9d4c8'; g.lineWidth = 1; g.strokeRect(px, py, u, u);
        if (t === 'f') { g.fillStyle = '#4d8a5c'; for (const [a, b] of [[.3, .35], [.7, .4], [.5, .72]]) { g.beginPath(); g.moveTo(px + u * a, py + u * (b - .2)); g.lineTo(px + u * (a + .14), py + u * (b + .12)); g.lineTo(px + u * (a - .14), py + u * (b + .12)); g.closePath(); g.fill(); g.lineWidth = 1.3; g.strokeStyle = INK; g.stroke(); } }
        else if (t === 'h') { g.fillStyle = '#b8a688'; g.beginPath(); g.moveTo(px + u * .12, py + u * .78); g.quadraticCurveTo(px + u * .35, py + u * .15, px + u * .58, py + u * .78); g.fill(); g.lineWidth = 1.5; g.strokeStyle = INK; g.stroke(); g.beginPath(); g.moveTo(px + u * .45, py + u * .78); g.quadraticCurveTo(px + u * .66, py + u * .38, px + u * .9, py + u * .78); g.fill(); g.stroke(); }
        else if (t === 'o') { g.fillStyle = '#e3b23c'; g.beginPath(); g.moveTo(px + u * .5, py + u * .22); g.lineTo(px + u * .74, py + u * .5); g.lineTo(px + u * .5, py + u * .78); g.lineTo(px + u * .26, py + u * .5); g.closePath(); g.fill(); g.lineWidth = 1.5; g.strokeStyle = INK; g.stroke(); }
        else if (t === 'w') { g.strokeStyle = '#7fa3b8'; g.lineWidth = 1.5; g.beginPath(); for (const yy of [.35, .65]) { g.moveTo(px + u * .15, py + u * yy); g.quadraticCurveTo(px + u * .3, py + u * (yy - .1), px + u * .45, py + u * yy); g.quadraticCurveTo(px + u * .6, py + u * (yy + .1), px + u * .8, py + u * yy); } g.stroke(); }
      }
      for (const c of S.cities) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = c.x + dx, y = c.y + dy; if (inb(S, x, y)) { g.fillStyle = COLORS[c.p]; g.globalAlpha = .13; g.fillRect(tx(x), ty(y), u, u); g.globalAlpha = 1; } }
      // reach
      let rs = null, tg = [];
      if (sel && sel.u) { const un = S.units.find(q => q.id === sel.u); if (un) { rs = reach(S, un); tg = targets(un); } }
      if (rs) for (const [kk] of rs) { const x = kk % S.W, y = (kk / S.W) | 0; g.fillStyle = INK; g.globalAlpha = .55; g.beginPath(); g.arc(tx(x) + u / 2, ty(y) + u / 2, u * .1, 0, 7); g.fill(); g.globalAlpha = 1; }
      // cities
      for (const c of S.cities) {
        const x = tx(c.x) + u / 2, y = ty(c.y) + u / 2, r = u * .38;
        g.beginPath(); g.moveTo(x - r, y + r * .8); g.lineTo(x - r, y - r * .1); g.lineTo(x, y - r * .95); g.lineTo(x + r, y - r * .1); g.lineTo(x + r, y + r * .8); g.closePath();
        g.fillStyle = COLORS[c.p]; g.fill(); g.lineWidth = 2.6; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke();
        if (c.b & 16) { g.lineWidth = 3; g.strokeRect(x - r - 3, y - r * 1.05, r * 2 + 6, r * 2); }
        g.fillStyle = '#fff'; g.font = '700 ' + Math.round(u * .3) + 'px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = INK; g.strokeText(String(Math.max(0, c.hp)), x, y + r * .25); g.fillText(String(Math.max(0, c.hp)), x, y + r * .25);
        if (sel && sel.c === c.id) { g.lineWidth = 3; g.strokeStyle = INK; g.strokeRect(tx(c.x) + 1.5, ty(c.y) + 1.5, u - 3, u - 3); }
        const f = flash[c.x + ',' + c.y]; if (f && now - f < 400) { g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(tx(c.x) + 3, ty(c.y) + 3, u - 6, u - 6); }
      }
      // units
      for (const un of S.units) {
        const tw = tween[un.id]; let fx = un.x, fy = un.y;
        if (tw) { const a = Math.min(1, (now - tw.t0) / 240), e = 1 - Math.pow(1 - a, 3); fx = tw.x + (un.x - tw.x) * e; fy = tw.y + (un.y - tw.y) * e; if (a >= 1) delete tween[un.id]; }
        const x = tx(fx) + u / 2, y = ty(fy) + u / 2 + (cityAt(S, un.x, un.y) ? u * .08 : 0), r = u * .27 * (un.k === 'scout' ? .8 : un.k === 'catapult' ? 1.05 : 1);
        shape(g, SHAPE[un.k], x, y, r, COLORS[un.p], un.p === S.turn && un.mv > 0 && !un.ac && un.k !== 'settler' || un.p === S.turn && un.k === 'settler' && un.mv > 0 ? 1 : 0);
        const bw = u * .56, by = y + r + 2; g.fillStyle = '#fff'; g.fillRect(x - bw / 2, by, bw, 4); g.fillStyle = un.hp / UT[un.k].hp > .5 ? '#4d8a5c' : '#c4503e'; g.fillRect(x - bw / 2, by, bw * un.hp / UT[un.k].hp, 4); g.lineWidth = 1; g.strokeStyle = INK; g.strokeRect(x - bw / 2, by, bw, 4);
        if (sel && sel.u === un.id) { g.lineWidth = 3; g.strokeStyle = INK; g.strokeRect(tx(un.x) + 1.5, ty(un.y) + 1.5, u - 3, u - 3); }
      }
      for (const t2 of tg) { g.strokeStyle = '#c4503e'; g.lineWidth = 3; g.beginPath(); g.arc(tx(t2[0]) + u / 2, ty(t2[1]) + u / 2, u * .44, 0, 7); g.stroke(); }
      for (const pl of pulse) { const a = (now - pl.t0) / 300; if (a < 1) { g.strokeStyle = COLORS[pl.p]; g.globalAlpha = 1 - a; g.lineWidth = 3; g.beginPath(); g.moveTo(tx(pl.f[0]) + u / 2, ty(pl.f[1]) + u / 2); g.lineTo(tx(pl.x) + u / 2, ty(pl.y) + u / 2); g.stroke(); g.globalAlpha = 1; } }
      for (const q of pops) { const a = (now - q.t0) / 800; if (a < 1) { g.globalAlpha = 1 - a; g.font = '700 ' + Math.round(u * .4) + 'px Georgia,serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = '#fff'; g.strokeText(q.text, tx(q.x) + u / 2, ty(q.y) + u * .3 - a * u * .5); g.fillStyle = q.c; g.fillText(q.text, tx(q.x) + u / 2, ty(q.y) + u * .3 - a * u * .5); g.globalAlpha = 1; } }
    }
    function shape(g, kind, x, y, r, col, active){
      g.beginPath();
      if (kind === 'circle' || kind === 'ring') g.arc(x, y, r, 0, 7);
      else if (kind === 'square' || kind === 'square2') g.rect(x - r * .85, y - r * .85, r * 1.7, r * 1.7);
      else if (kind === 'triangle') { g.moveTo(x, y - r * 1.05); g.lineTo(x + r, y + r * .8); g.lineTo(x - r, y + r * .8); g.closePath(); }
      else if (kind === 'diamond') { g.moveTo(x, y - r * 1.1); g.lineTo(x + r * 1.1, y); g.lineTo(x, y + r * 1.1); g.lineTo(x - r * 1.1, y); g.closePath(); }
      else { for (let i = 0; i < 6; i++) g.lineTo(x + Math.cos(i * 1.0472) * r * 1.05, y + Math.sin(i * 1.0472) * r * 1.05); g.closePath(); }
      g.fillStyle = kind === 'ring' ? '#fff' : col; g.fill(); g.lineWidth = active ? 3.2 : 2.2; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke();
      if (kind === 'ring') { g.beginPath(); g.arc(x, y, r * .5, 0, 7); g.fillStyle = col; g.fill(); g.lineWidth = 1.6; g.stroke(); }
      if (kind === 'square2') { g.beginPath(); g.rect(x - r * .4, y - r * .4, r * .8, r * .8); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.5; g.stroke(); }
    }
    function targets(un){
      const S = cur, d = UT[un.k], out = [];
      if (!d.atk || un.ac) return out;
      for (const e of S.units) if (e.p !== un.p && cheb(un.x, un.y, e.x, e.y) <= d.rng) out.push([e.x, e.y]);
      for (const c of S.cities) if (c.p !== un.p && cheb(un.x, un.y, c.x, c.y) <= d.rng && !unitAt(S, c.x, c.y)) out.push([c.x, c.y]);
      return out;
    }
    const costText = c => c.map((v, i) => v ? v + RES[i][0].toLowerCase() : '').filter(Boolean).join(' ');
    function renderPanel(){
      panel.textContent = '';
      if (!cur) return;
      const mk2 = (label, sub, fn, dis) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'fr-b'; b.textContent = label; const sm = document.createElement('small'); sm.textContent = sub || ''; b.append(sm); b.disabled = !!dis; b.onclick = fn; panel.append(b); };
      const note = t => { const d = document.createElement('div'); d.className = 'fr-i'; d.textContent = t; panel.append(d); };
      const p = cur.turn, mine = mineTurn();
      if (!mine) { note(cur.over ? '' : (ctx.name(p) + ' is moving...')); return; }
      if (sel && sel.c) {
        const c = cur.cities.find(q => q.id === sel.c); if (!c) { sel = null; return renderPanel(); }
        for (const kd of UKINDS) { const d = UT[kd]; if (!unlocked(cur, p, kd)) continue; mk2('Train ' + d.n, costText(d.cost), () => { ctx.send({ t: 'train', c: c.id, k: kd }); }, c.act || !canPay(cur.res[p], d.cost)); }
        for (const kd of BKINDS) { const d = BT[kd]; if (d.tech && !has(cur, p, d.tech) || c.b & bIdx(kd)) continue; mk2('Build ' + d.n, costText(d.cost) + ' ' + d.info, () => { ctx.send({ t: 'build', c: c.id, k: kd }); }, c.act || !canPay(cur.res[p], d.cost)); }
        if (!panel.children.length) note('Nothing left to build here.');
      } else if (sel && sel.u) {
        const un = cur.units.find(q => q.id === sel.u); if (!un) { sel = null; return renderPanel(); }
        note(UT[un.k].n + ' ' + un.hp + '/' + UT[un.k].hp + ' hp, ' + atkOf(cur, p, un.k) + ' atk, moves ' + un.mv + '. ' + UT[un.k].info);
        if (un.k === 'settler') mk2('Found city', 'here', () => ctx.send({ t: 'found', u: un.id }), cur.cities.some(c => cheb(c.x, c.y, un.x, un.y) < 3) || ter(cur, un.x, un.y) === 'w');
      } else note(hint || 'Tap a city or a unit. Gold buys techs.');
    }
    function refresh(){
      if (!cur) return;
      const p = ctx.me >= 0 ? ctx.me : cur.turn, inc = income(cur, p);
      k.stats(RES.map((n, i) => [n + ' +' + inc[i], cur.res[p][i]]));
      const res = result(cur);
      k.note(res ? res.text + ': ' + ctx.name(res.winner) + ' wins' : (mineTurn() ? 'Your turn, round ' : ctx.name(cur.turn) + ', round ') + Math.min(cur.round, cur.cap) + ' of ' + cur.cap);
      const b = [{ label: 'Rules', onClick: () => how.show() }];
      if (!res) { b.push({ label: 'Techs', onClick: () => techs() }); b.push({ label: 'End turn', primary: true, disabled: !mineTurn(), onClick: () => { sel = null; ctx.send({ t: 'end' }); } }); }
      k.buttons(b); renderPanel();
    }
    function techs(){
      const o = document.createElement('div'); o.className = 'fr-tech'; const h = document.createElement('h3'); h.textContent = 'Techs';
      const tl = document.createElement('div'); tl.className = 'fr-tl'; const close = document.createElement('button'); close.type = 'button'; close.textContent = 'Close'; close.style.cssText = 'min-height:44px;border:1.5px solid #1a1a1a;border-radius:999px;background:#1a1a1a;color:#faf8f3;font:600 14px system-ui,sans-serif'; close.onclick = () => o.remove();
      const p = ctx.me >= 0 ? ctx.me : cur.turn;
      TECH.forEach(t => {
        const b = document.createElement('button'); b.type = 'button'; const got = has(cur, p, t.id), open = techOpen(cur, p, t.id), can = open && cur.res[p][3] >= t.cost && mineTurn();
        b.className = 'fr-t' + (got ? ' got' : can ? ' ok' : ''); b.disabled = got || !can;
        const l = document.createElement('div'); const bb = document.createElement('b'); bb.textContent = t.n; const sm = document.createElement('small'); sm.textContent = t.info + (t.req && !got ? '. Needs ' + t.req.map(r => TECH[TI[r]].n).join(', ') : ''); l.append(bb, sm);
        const c = document.createElement('span'); c.textContent = got ? 'Done' : t.cost + ' gold'; b.append(l, c);
        b.onclick = () => { ctx.send({ t: 'tech', k: t.id }); o.remove(); }; tl.append(b);
      });
      o.append(h, tl, close); el.append(o);
    }
    function finish(){
      if (doneShown) return; const res = result(cur); if (!res) return; doneShown = true;
      const win = res.winner === ctx.me; ctx.sfx(win ? 'win' : 'lose');
      const rec = ctx.save.get('rec', { w: 0, l: 0 }); rec[win ? 'w' : 'l']++; ctx.save.set('rec', rec);
      const series = ctx.players.map((pl, i) => ({ name: ctx.name(i), color: COLORS[i], data: cur.h.map(r => r[i]) })).filter((x, i) => cur.alive[i] || x.data.some(v => v));
      rep = A.ui.report(el, { title: ctx.name(res.winner) + ' wins', sub: res.text, series, xLabel: 'round', yLabel: 'score', stats: [['Rounds', Math.min(cur.round, cur.cap)], ['Your score', res.scores[ctx.me] || 0], ['Record', rec.w + '-' + rec.l]], buttons: [] });
    }
    ctx.onState((s, prev) => {
      const old = cur; cur = JSON.parse(JSON.stringify(s));
      if (!prev || s.nx < lastNx) { doneShown = false; if (rep) { rep.close(); rep = null; } sel = null; tween = {}; }
      if (old && s.nx !== lastNx) {
        const now = performance.now();
        for (const un of cur.units) { const o = old.units.find(q => q.id === un.id); if (o && (o.x !== un.x || o.y !== un.y)) tween[un.id] = { x: o.x, y: o.y, t0: now }; }
        const ev = s.ev;
        if (ev) {
          if (ev.k === 'atk') { pulse.push({ f: ev.f, x: ev.x, y: ev.y, p: ev.p, t0: now }); pops.push({ x: ev.x, y: ev.y, text: '-' + ev.d, c: '#c4503e', t0: now }); if (ev.b) pops.push({ x: ev.f[0], y: ev.f[1], text: '-' + ev.b, c: '#6f6b63', t0: now + 150 }); ctx.sfx('pop'); }
          else if (ev.k === 'take') { flash[ev.x + ',' + ev.y] = now; ctx.sfx(ev.p === ctx.me ? 'good' : 'bad'); }
          else if (ev.k === 'found' || ev.k === 'build') { flash[ev.x + ',' + ev.y] = now; ctx.sfx('place'); }
          else if (ev.k === 'train') { pops.push({ x: ev.x, y: ev.y, text: '+', c: '#4d8a5c', t0: now }); ctx.sfx('place'); }
          else if (ev.k === 'move') ctx.sfx('tap'); else if (ev.k === 'tech') ctx.sfx('good');
        }
      }
      lastNx = s.nx;
      if (sel && sel.u && !cur.units.some(q => q.id === sel.u)) sel = null;
      if (sel && sel.u) { const un = cur.units.find(q => q.id === sel.u); if (un.p !== cur.turn) sel = null; }
      refresh(); cv.redraw(); finish();
    });
    function frame(){ raf = requestAnimationFrame(frame); const now = performance.now(); pops = pops.filter(q => now - q.t0 < 800); pulse = pulse.filter(q => now - q.t0 < 300); if (pops.length || pulse.length || Object.keys(tween).length || Object.keys(flash).length) cv.redraw(); for (const kk in flash) if (now - flash[kk] > 400) delete flash[kk]; }
    cv.el.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (!cur || !mineTurn()) return;
      const p = cv.point(e), { u, ox, oy } = geom(cv.w, cv.h), x = Math.floor((p.x - ox) / u), y = Math.floor((p.y - oy) / u);
      if (!inb(cur, x, y)) { sel = null; refresh(); cv.redraw(); return; }
      const me = cur.turn, un = unitAt(cur, x, y), c = cityAt(cur, x, y);
      if (sel && sel.u) {
        const su = cur.units.find(q => q.id === sel.u);
        if (su && (!un || un.p !== me) && (!c || c.p !== me || !un)) {
          if (targets(su).some(t => t[0] === x && t[1] === y)) { ctx.send({ t: 'atk', u: su.id, x, y }); return; }
          const r = reach(cur, su); if (r.has(y * cur.W + x)) { ctx.send({ t: 'move', u: su.id, x, y }); sel = { u: su.id }; return; }
          // melee unit stepping into an empty enemy city
          if (c && c.p !== me && c.hp <= 0 && r.has(y * cur.W + x)) { ctx.send({ t: 'move', u: su.id, x, y }); return; }
        }
      }
      if (un && un.p === me) { sel = { u: un.id }; ctx.sfx('tap'); }
      else if (c && c.p === me) { sel = { c: c.id }; ctx.sfx('tap'); }
      else if (un || c) { hint = un ? UT[un.k].n + ' ' + un.hp + '/' + UT[un.k].hp + ' hp' : 'City, ' + c.hp + ' hp'; sel = null; }
      else { if (sel) ctx.sfx('bad'); sel = null; hint = ''; }
      refresh(); cv.redraw();
    });
    raf = requestAnimationFrame(frame);
    return { destroy(){ cancelAnimationFrame(raf); if (rep) rep.close(); how.close(); el.querySelectorAll('.fr-tech').forEach(n => n.remove()); cv.destroy(); k.destroy(); } };
  }

  function cover(){
    let r = '<rect width="512" height="512" fill="#faf8f3"/>';
    const T = 64, g = ['pppfhpow', 'pfpphpop', 'pcpwwppf', 'ppphwpff', 'fppwpppp', 'ohppfhpc', 'pfpppfpp', 'pppohppp'];
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const ch = g[y][x], px = x * T, py = y * T;
      r += `<rect x="${px}" y="${py}" width="${T}" height="${T}" fill="${ch === 'w' ? '#dce8ee' : '#f1ede3'}" stroke="#d9d4c8" stroke-width="2"/>`;
      if (ch === 'f') r += `<path d="M${px + 32} ${py + 12}l16 34h-32z" fill="#4d8a5c" stroke="#1a1a1a" stroke-width="4" stroke-linejoin="round"/>`;
      if (ch === 'h') r += `<path d="M${px + 8} ${py + 50}Q${px + 26} ${py + 8} ${px + 46} ${py + 50}Z" fill="#b8a688" stroke="#1a1a1a" stroke-width="4"/>`;
      if (ch === 'o') r += `<path d="M${px + 32} ${py + 14}l18 18-18 18-18-18z" fill="#e3b23c" stroke="#1a1a1a" stroke-width="4"/>`;
      if (ch === 'c') r += `<path d="M${px + 8} ${py + 54}V${py + 28}L${px + 32} ${py + 8}L${px + 56} ${py + 28}V${py + 54}Z" fill="#c4503e" stroke="#1a1a1a" stroke-width="5" stroke-linejoin="round"/>`;
    }
    r += `<rect x="${3 * T + 14}" y="${4 * T + 14}" width="36" height="36" fill="#3b6ea8" stroke="#1a1a1a" stroke-width="5"/><path d="M${5 * T + 32} ${6 * T + 12}l22 36h-44z" fill="#4d8a5c" stroke="#1a1a1a" stroke-width="5" stroke-linejoin="round"/><path d="M${4 * T + 32} ${2 * T + 8}l24 24-24 24-24-24z" fill="#c4503e" stroke="#1a1a1a" stroke-width="5" stroke-linejoin="round"/>`;
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade) { if (window.Arcade.css) window.Arcade.css(CSS); if (window.Arcade.kit && window.Arcade.kit.paper) window.Arcade.kit.paper.add('frontier'); }
  Arcade.register({
    id: 'frontier', title: 'Frontier', tagline: 'Found cities. Research. Take the map.', cat: 'classic', pace: 700,
    how: 'A small strategy game. Found cities, gather food, wood, stone and gold, research 20 techs, train units and take enemy cities. Win by conquest or by the highest score after 40 rounds. Play against one to three computer rivals.',
    colors: ['#c4503e', '#1a1a1a'], kind: 'turn', players: { min: 2, max: 4 }, modes: ['ai'],
    options: [
      { id: 'seats', label: 'Rivals', hint: 'Computer opponents', type: 'select', choices: [{ v: 2, label: '1 rival' }, { v: 3, label: '2 rivals' }, { v: 4, label: '3 rivals' }], default: 2 },
      { id: 'size', label: 'Map', hint: 'Small is quick', type: 'select', choices: [{ v: 'small', label: 'Small 8x8' }, { v: 'medium', label: 'Medium 10x10' }], default: 'small' }
    ],
    init, action, ai, result, cover, mount,
    sim: { UT, BT, TECH, TI, LEVELS, init, action, ai, result, income, reach, scores, has, techOpen, makeMap, damage, cityAt, unitAt, ter, SIZES }
  });
})();
