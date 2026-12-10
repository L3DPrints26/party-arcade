/* Auto Squads: shape auto-battler for up to 8. Every round you shop at the same time, set up a squad of shapes, and the fight plays out
   by itself. Three of the same shape merge into a stronger star. Last player standing wins. State is compact: boards are 8 numbers,
   and fights are replayed on every device from the two boards (the battle code is deterministic). */
(function(){
  'use strict';
  const INK = '#1a1a1a', FW = 12, DT = .1, BENCH = 6, SLOTS = 8, SHOP = 5;
  const PCOL = ['#c4503e', '#3b6ea8', '#4d8a5c', '#e3b23c', '#76589e', '#d67d2c', '#2f8c88', '#8e897d'];
  const BOTN = ['Ada', 'Ben', 'Cleo', 'Dax', 'Eli', 'Faye', 'Gus', 'Hana'];
  // role: front or back row. cost doubles as the tier price.
  const U = [null,
    { n: 'Block', shape: 'square', tier: 1, cost: 2, hp: 70, atk: 6, as: 1, rng: 1.1, spd: 1.4, front: 1, col: '#8e897d', info: 'Sturdy melee front line.' },
    { n: 'Dart', shape: 'triangle', tier: 1, cost: 2, hp: 38, atk: 8, as: 1, rng: 3.6, spd: 1.2, col: '#3b6ea8', info: 'Shoots from the back row.' },
    { n: 'Spike', shape: 'diamond', tier: 1, cost: 2, hp: 34, atk: 6, as: 1.5, rng: 1, spd: 2.4, front: 1, col: '#c4503e', info: 'Fast, fragile melee.' },
    { n: 'Wall', shape: 'hex', tier: 2, cost: 3, hp: 140, atk: 4, as: .9, rng: 1.1, spd: 1, armor: 2, front: 1, col: '#4d8a5c', info: 'Armor 2 shrugs off small hits.' },
    { n: 'Ring', shape: 'circle', tier: 2, cost: 3, hp: 45, atk: 3, as: .8, rng: 3, spd: 1.2, heal: 10, col: '#2f8c88', info: 'Heals the weakest friend.' },
    { n: 'Bomb', shape: 'octagon', tier: 2, cost: 3, hp: 40, atk: 11, as: .6, rng: 3.2, spd: 1.1, splash: 1.1, col: '#d67d2c', info: 'Blast also hits nearby foes.' },
    { n: 'Star', shape: 'star', tier: 3, cost: 4, hp: 60, atk: 6, as: 1, rng: 1.3, spd: 1.3, aura: .15, front: 1, col: '#e3b23c', info: 'Every friend hits 15% harder.' },
    { n: 'Titan', shape: 'big', tier: 4, cost: 5, hp: 280, atk: 16, as: .8, rng: 1.2, spd: .9, front: 1, col: '#76589e', info: 'Huge and strong.' }
  ];
  const NT = U.length - 1, mult = st => Math.pow(1.8, st - 1), typeOf = e => (e / 10) | 0, starOf = e => e % 10;
  const cap = r => Math.min(SLOTS, 2 + Math.floor((r + 1) / 2));

  /* ---------- the fight: deterministic, so every device can replay it ---------- */
  const slotPos = (k, side) => { const x = 5.3 - (k >> 2) * 1.1; return [side ? FW - x : x, .5 + (k & 3)]; };
  function battle(ba, bb){
    const us = [], aura = [1, 1];
    [ba, bb].forEach((bd, side) => bd.forEach((e, k) => {
      if (!e) return;
      const t = typeOf(e), st = starOf(e), d = U[t], m = mult(st), p = slotPos(k, side);
      us.push({ id: us.length, side, t, st, k, x: p[0], y: p[1], hp: d.hp * m, mx: d.hp * m, atk: d.atk * m, cd: .3 + k * .02, alive: true, fl: 0 });
      if (d.aura) aura[side] += d.aura + (st - 1) * .05;
    }));
    for (const u of us) u.atk *= aura[u.side];
    return { us, t: 0, done: false, w: -1, ev: [] };
  }
  function step(b){
    if (b.done) return;
    b.t += DT;
    for (const u of b.us) {
      if (!u.alive) continue;
      const d = U[u.t]; u.cd -= DT; if (u.fl > 0) u.fl -= DT;
      if (d.heal) {
        let w = null, wr = 1;
        for (const a of b.us) if (a.alive && a.side === u.side && a.hp < a.mx) { const r = a.hp / a.mx, dist = Math.hypot(a.x - u.x, a.y - u.y); if (dist <= d.rng + 1 && r < wr) { wr = r; w = a; } }
        if (w) { if (u.cd <= 0) { w.hp = Math.min(w.mx, w.hp + d.heal * mult(u.st)); u.cd = 1.2; b.ev.push([u.id, w.id, 1]); } continue; }
      }
      let tg = null, bd = 1e9;
      for (const a of b.us) if (a.alive && a.side !== u.side) { const dist = Math.hypot(a.x - u.x, a.y - u.y); if (dist < bd - 1e-9) { bd = dist; tg = a; } }
      if (!tg) continue;
      if (bd <= d.rng) {
        if (u.cd <= 0) {
          u.cd = 1 / d.as; u.fl = .12;
          const hit = (o, f) => { o.hp -= Math.max(1, u.atk * f - (U[o.t].armor || 0)); };
          hit(tg, 1);
          if (d.splash) for (const a of b.us) if (a.alive && a.side !== u.side && a !== tg && Math.hypot(a.x - tg.x, a.y - tg.y) <= d.splash) hit(a, .6);
          b.ev.push([u.id, tg.id, 0]);
        }
      } else {
        const mv = Math.min(d.spd * DT, bd - d.rng * .9);
        if (mv > 0) { u.x += (tg.x - u.x) / bd * mv; u.y += (tg.y - u.y) / bd * mv; }
      }
    }
    for (const u of b.us) if (u.alive && u.hp <= 0) u.alive = false;
    const na = b.us.filter(u => u.alive && !u.side).length, nb = b.us.filter(u => u.alive && u.side).length;
    if (!na || !nb || b.t >= 40) {
      b.done = true;
      if (!na && !nb) b.w = 2;
      else if (!nb) b.w = 0; else if (!na) b.w = 1;
      else { const ha = b.us.reduce((s, u) => s + (u.alive && !u.side ? u.hp : 0), 0), hb = b.us.reduce((s, u) => s + (u.alive && u.side ? u.hp : 0), 0); b.w = Math.abs(ha - hb) < 1 ? 2 : ha > hb ? 0 : 1; }
      b.sv = b.us.filter(u => u.alive && u.side === (b.w === 1 ? 1 : 0)).length;
    }
    return b;
  }
  function fight(ba, bb){ const b = battle(ba, bb); let n = 0; while (!b.done && n++ < 500) step(b); return { w: b.w, sv: b.sv || 0, t: b.t }; }

  /* ---------- rules ---------- */
  const rnd = s => { s.seed = (s.seed + 0x6D2B79F5) >>> 0; let t = s.seed; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const ODDS = r => r <= 2 ? [100, 0, 0, 0] : r <= 4 ? [70, 30, 0, 0] : r <= 6 ? [40, 45, 15, 0] : r <= 9 ? [25, 40, 30, 5] : [15, 30, 35, 20];
  function offers(s){
    const w = ODDS(s.r), out = [];
    for (let i = 0; i < SHOP; i++) {
      let x = rnd(s) * 100, tier = 1; for (let k = 0; k < 4; k++) { if (x < w[k]) { tier = k + 1; break; } x -= w[k]; }
      const pool = []; for (let t = 1; t <= NT; t++) if (U[t].tier === tier) pool.push(t);
      out.push(pool[Math.floor(rnd(s) * pool.length)] * 10 + 1);
    }
    return out;
  }
  function init(players, opts){
    opts = opts || {};
    const fill = opts.fill !== false, total = fill ? 8 : Math.max(2, players.length), n = Math.max(players.length, total);
    const s = { r: 1, ph: 'shop', tm: 0, tf: 0, st: +opts.time || 30, seed: (Math.random() * 4294967296) >>> 0, np: n, hp: players.length, hu: players.filter(p => !p.bot).length, nm: [], pl: [], fights: [], elim: [], hist: [], over: false, cap: 22 };
    s.tf = s.tm = s.st + 6;
    for (let i = 0; i < n; i++) {
      const p = players[i], vb = !p;
      s.nm.push(p ? String(p.name || 'Player').slice(0, 14) : 'Bot ' + BOTN[(i - players.length) % BOTN.length]);
      s.pl.push({ l: 30, g: 10, bd: new Array(SLOTS).fill(0), bn: new Array(BENCH).fill(0), sh: [], rd: 0, ws: 0, bot: vb || !!p.bot ? 1 : 0, vb: vb ? 1 : 0, d: vb ? Math.max(1, Math.min(5, Math.round(+opts.bots || firstDiff(players) || 3))) : Math.max(1, Math.min(5, Math.round(+p.diff || 3))), bt: 1 + Math.random() * 2, out: 0 });
    }
    for (const p of s.pl) p.sh = offers(s);
    s.hist.push(s.pl.map(p => p.l));
    return s;
  }
  const firstDiff = players => { const b = players.find(p => p.bot); return b ? b.diff : 3; };
  const alive = s => { const a = []; s.pl.forEach((p, i) => { if (!p.out) a.push(i); }); return a; };
  const get = (p, k) => k < SLOTS ? p.bd[k] : p.bn[k - SLOTS];
  const put = (p, k, v) => { if (k < SLOTS) p.bd[k] = v; else p.bn[k - SLOTS] = v; };
  const onBoard = p => p.bd.filter(Boolean).length;
  function merge(p){
    for (let guard = 0; guard < 10; guard++) {
      const seen = {}; let hit = null;
      for (let k = 0; k < SLOTS + BENCH; k++) { const e = get(p, k); if (!e || starOf(e) >= 3) continue; (seen[e] = seen[e] || []).push(k); if (seen[e].length === 3) { hit = e; break; } }
      if (!hit) return;
      const ks = seen[hit]; put(p, ks[0], hit + 1); put(p, ks[1], 0); put(p, ks[2], 0);
    }
  }
  function action(s, i, a){
    const p = s.pl[i];
    if (!p || !a || s.over || p.out || s.ph !== 'shop') return null;
    const ok = x => Number.isInteger(x) && x >= 0 && x < SLOTS + BENCH;
    if (a.t === 'buy') {
      const e = p.sh[a.i]; if (!e || p.g < U[typeOf(e)].cost) return null;
      let k = -1; for (let q = SLOTS; q < SLOTS + BENCH; q++) if (!get(p, q)) { k = q; break; }
      if (k < 0 && onBoard(p) < cap(s.r)) for (let q = 0; q < SLOTS; q++) if (!get(p, q)) { k = q; break; }
      if (k < 0) { // a full bench still lets you complete a merge
        const same = []; for (let q = 0; q < SLOTS + BENCH; q++) if (get(p, q) === e) same.push(q);
        if (same.length < 2) return null; put(p, same[0], e + 1); put(p, same[1], 0); p.g -= U[typeOf(e)].cost; p.sh[a.i] = 0; merge(p); return tick1(s, p);
      }
      p.g -= U[typeOf(e)].cost; p.sh[a.i] = 0; put(p, k, e); merge(p); return tick1(s, p);
    }
    if (a.t === 'mv') {
      if (!ok(a.a) || !ok(a.b) || a.a === a.b) return null;
      const x = get(p, a.a), y = get(p, a.b); if (!x) return null;
      if (a.b < SLOTS && a.a >= SLOTS && !y && onBoard(p) >= cap(s.r)) return null;
      put(p, a.a, y); put(p, a.b, x); return tick1(s, p);
    }
    if (a.t === 'sell') { if (!ok(a.k) || !get(p, a.k)) return null; const e = get(p, a.k); p.g += U[typeOf(e)].cost * Math.pow(3, starOf(e) - 1); put(p, a.k, 0); return tick1(s, p); }
    if (a.t === 'roll') { if (p.g < 1) return null; p.g -= 1; const t = offers(s); p.sh = t; return tick1(s, p); }
    if (a.t === 'rd') { p.rd = p.rd ? 0 : 1; return s; }
    return null;
  }
  function tick1(s, p){ if (p.bot) p.bt = BOT_PACE[Math.max(1, Math.min(5, p.d))] * (.6 + Math.random() * .8); return s; }

  function startFight(s){
    const a = alive(s), order = a.slice();
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    s.fights = []; let maxT = 4;
    for (let i = 0; i + 1 < order.length; i += 2) { const x = order[i], y = order[i + 1], r = fight(s.pl[x].bd, s.pl[y].bd); s.fights.push({ a: x, b: y, ba: s.pl[x].bd.slice(), bb: s.pl[y].bd.slice(), w: r.w, sv: r.sv }); maxT = Math.max(maxT, r.t); }
    if (order.length % 2) { // odd one out meets a copy of someone else's squad
      const x = order[order.length - 1], others = a.filter(q => q !== x), g = others.length ? others[Math.floor(rnd(s) * others.length)] : x, r = fight(s.pl[x].bd, s.pl[g].bd);
      s.fights.push({ a: x, b: -1, ba: s.pl[x].bd.slice(), bb: s.pl[g].bd.slice(), w: r.w, sv: r.sv, gh: g }); maxT = Math.max(maxT, r.t);
    }
    s.ph = 'fight'; s.tf = s.tm = Math.min(18, maxT / 3 + 3.5);
    for (const p of s.pl) p.rd = 0;
  }
  function endRound(s){
    const dmgOf = f => 2 + f.sv + Math.floor(s.r / 3);
    for (const f of s.fights) {
      const sides = [[f.a, f.w === 0], [f.b, f.w === 1]];
      for (const [i, won] of sides) {
        if (i < 0) continue; const p = s.pl[i];
        if (f.w === 2) { p.l -= 1; p.ws = 0; }
        else if (won) { p.ws++; p.g += 1; }
        else { p.l -= dmgOf(f); p.ws = 0; }
      }
    }
    const dead = []; s.pl.forEach((p, i) => { if (!p.out && p.l <= 0) dead.push(i); });
    dead.sort((x, y) => s.pl[y].l - s.pl[x].l);
    for (const i of dead) { s.elim.push(i); s.pl[i].out = s.elim.length; }
    s.hist.push(s.pl.map(p => Math.max(0, p.l)));
    for (const p of s.pl) if (!p.out) p.g += 5 + Math.min(3, Math.floor(p.g / 10)) + (p.ws >= 3 ? 1 : 0);
    s.r++; s.ph = 'shop'; s.fights = [];
    s.tf = s.tm = s.st;
    for (const p of s.pl) { p.rd = 0; if (!p.out) p.sh = offers(s); p.bt = .6 + Math.random() * 2; }
    if (result(s)) s.over = true;
  }
  function tick(s, dt){
    if (s.over) return;
    s.tf -= dt; s.tm = Math.max(0, Math.round(s.tf * 10) / 10);
    if (s.ph === 'shop') {
      for (let i = 0; i < s.pl.length; i++) {
        const p = s.pl[i]; if (p.out || !p.bot) continue;
        p.bt -= dt;
        if (p.vb && p.bt <= 0 && !p.rd) { const a = botMove(s, i, p.d) || { t: 'rd' }; if (!action(s, i, a)) { p.rd = 1; } }
      }
      const live = alive(s);
      if (s.tf <= 0 || live.every(i => s.pl[i].rd)) startFight(s);
    } else if (s.tf <= 0) endRound(s);
    return s;
  }
  function placements(s){
    const n = s.np, out = new Array(n).fill(0), live = alive(s).sort((a, b) => s.pl[b].l - s.pl[a].l);
    live.forEach((i, k) => { out[i] = k + 1; });
    s.elim.forEach((i, k) => { out[i] = n - k; });
    return out;
  }
  function result(s){
    const live = alive(s), humans = !s.hu || s.pl.some((p, i) => !p.bot && !p.out && i < s.hp);
    if (live.length > 1 && s.r <= s.cap && humans) return null;
    const pl = placements(s), win = pl.indexOf(1);
    return { winner: win, draw: false, text: live.length <= 1 ? 'Last squad standing' : humans ? 'Best squad after ' + s.cap + ' rounds' : 'Squad eliminated', scores: pl };
  }
  function redact(s, me){
    const c = JSON.parse(JSON.stringify(s)); delete c.tf; c.seed = 0;
    c.pl.forEach((p, i) => { if (i !== me) { p.bn = null; p.sh = null; p.g = null; p.bt = 0; } else p.bt = 0; });
    return c;
  }

  /* ---------- bots ---------- */
  const BOT_PACE = [0, 3.2, 2.3, 1.5, 1, .7];
  const pow = e => { const d = U[typeOf(e)]; return (d.hp * .1 + d.atk * d.as + (d.heal || 0) * .6 + (d.aura ? 6 : 0)) * mult(starOf(e)) * (d.splash ? 1.2 : 1); };
  const rows = [[1, 2, 0, 3], [5, 6, 4, 7]];
  function bestSlot(p, e, smart){
    const front = U[typeOf(e)].front ? 1 : 0, order = smart ? (front ? [1, 2, 0, 3, 5, 6, 4, 7] : [5, 6, 4, 7, 1, 2, 0, 3]) : [0, 1, 2, 3, 4, 5, 6, 7];
    for (const k of order) if (!p.bd[k]) return k;
    return -1;
  }
  function botMove(s, i, d){
    const p = s.pl[i], c = cap(s.r), R = Math.random, free = []; // bench slots
    const benchFree = []; for (let k = SLOTS; k < SLOTS + BENCH; k++) if (!get(p, k)) benchFree.push(k);
    const benchUnits = []; for (let k = SLOTS; k < SLOTS + BENCH; k++) if (get(p, k)) benchUnits.push(k);
    const nb = onBoard(p);
    const affordable = p.sh.map((e, q) => e && p.g >= U[typeOf(e)].cost ? q : -1).filter(q => q >= 0);
    if (d === 1) {
      const x = R();
      if (x < .5 && affordable.length && benchFree.length) return { t: 'buy', i: affordable[Math.floor(R() * affordable.length)] };
      if (x < .8 && benchUnits.length && nb < c) { const k = bestSlot(p, get(p, benchUnits[0]), false); if (k >= 0) return { t: 'mv', a: benchUnits[0], b: k }; }
      if (x < .86) return { t: 'roll' };
      return R() < .35 ? null : { t: 'mv', a: Math.floor(R() * 14), b: Math.floor(R() * 14) };
    }
    if (d === 2) {
      if (benchUnits.length && nb < c) { const k = bestSlot(p, get(p, benchUnits[0]), false); if (k >= 0) return { t: 'mv', a: benchUnits[0], b: k }; }
      if (affordable.length && benchFree.length) { affordable.sort((a, b) => U[typeOf(p.sh[a])].cost - U[typeOf(p.sh[b])].cost); return { t: 'buy', i: affordable[0] }; }
      return null;
    }
    // owned counts for merge planning
    const own = {}; for (let k = 0; k < SLOTS + BENCH; k++) { const e = get(p, k); if (e) own[e] = (own[e] || 0) + 1; }
    const types = {}; for (const e in own) types[typeOf(+e)] = (types[typeOf(+e)] || 0) + own[e];
    // 1. fill the board, strongest first
    if (benchUnits.length && nb < c) {
      benchUnits.sort((a, b) => pow(get(p, b)) - pow(get(p, a)));
      const k = bestSlot(p, get(p, benchUnits[0]), true); if (k >= 0) return { t: 'mv', a: benchUnits[0], b: k };
    }
    // 2. swap a stronger bench unit in
    if (d >= 4 && benchUnits.length) {
      let weak = -1, wv = 1e9; for (let k = 0; k < SLOTS; k++) { const e = get(p, k); if (e && pow(e) < wv) { wv = pow(e); weak = k; } }
      const top = benchUnits.slice().sort((a, b) => pow(get(p, b)) - pow(get(p, a)))[0];
      if (weak >= 0 && pow(get(p, top)) > wv * 1.15) return { t: 'mv', a: top, b: weak };
    }
    // 3. buy: merges first, then matching types, then good value
    const scoreOffer = q => {
      const e = p.sh[q], t = typeOf(e), dd = U[t];
      let v = dd.cost * (d >= 4 ? 1.1 : 1) + pow(e) * (d >= 5 ? .14 : .05);
      if (own[e] === 2) v += 40; else if (own[e] === 1) v += d >= 4 ? 14 : 8; else if (own[e + 1]) v += 5;
      if (types[t] && d >= 3) v += 3;
      if (d >= 9) { // keep a healer and a back line
        const has = r => Object.keys(types).some(x => U[+x][r]);
        if (dd.heal && !has('heal') && s.r >= 3) v += 6;
        if (!dd.front && !dd.heal && Object.keys(types).filter(x => !U[+x].front && !U[+x].heal).length < 2) v += 4;
      }
      if (d >= 3 && !U[t].front && !U[t].heal && s.r < 2) v -= 1;
      return v;
    };
    const full = nb >= c, reserve = d >= 5 ? (s.r >= 3 && full ? (p.g >= 30 ? 30 : p.g >= 20 ? 20 : p.g >= 10 ? 10 : 0) : 0) : 0;
    const buyable = affordable.filter(q => p.g - U[typeOf(p.sh[q])].cost >= reserve || own[p.sh[q]] === 2).sort((a, b) => scoreOffer(b) - scoreOffer(a));
    const canHold = benchFree.length > 0 || (nb < c);
    if (buyable.length && (canHold || own[p.sh[buyable[0]]] >= 2)) {
      const q = buyable[0], worth = scoreOffer(q);
      if (!(d >= 4 && worth < 4.5 && nb >= c && benchFree.length < 2)) return { t: 'buy', i: q };
    }
    // 4. sell the weakest benched unit when full and an upgrade is waiting
    if (d >= 4 && !benchFree.length && nb >= c && affordable.length) {
      const wk = benchUnits.filter(k => own[get(p, k)] < 2).sort((a, b) => pow(get(p, a)) - pow(get(p, b)))[0];
      if (wk != null && pow(get(p, wk)) < pow(p.sh[affordable[0]]) * .7) return { t: 'sell', k: wk };
    }
    // 5. reroll to look for pairs
    if (d >= 3 && p.g - reserve >= (d >= 5 ? 5 : d >= 4 ? 8 : 10) && (benchFree.length || nb < c)) return { t: 'roll' };
    return null;
  }
  function ai(s, i, diff){
    const p = s.pl[i];
    if (!p || p.out || s.ph !== 'shop' || p.rd || p.bt > 0) return null;
    p.d = Math.max(1, Math.min(5, diff || p.d || 3));
    return botMove(s, i, p.d) || { t: 'rd' };
  }

  /* ---------- screen ---------- */
  function shapePts(shape, r){
    const P = [], n = { square: 4, triangle: 3, diamond: 4, hex: 6, circle: 28, octagon: 8, big: 4 }[shape];
    if (shape === 'star') { for (let i = 0; i < 10; i++) { const a = -1.5708 + i * .6283, q = i % 2 ? .45 : 1; P.push([Math.cos(a) * r * q * 1.1, Math.sin(a) * r * q * 1.1]); } return P; }
    const rot = shape === 'square' || shape === 'big' ? .7854 : shape === 'diamond' ? 0 : shape === 'triangle' ? -1.5708 : shape === 'octagon' ? .3927 : 0;
    const rr = shape === 'square' ? r * 1.4 : shape === 'big' ? r * 1.55 : shape === 'triangle' ? r * 1.15 : r;
    for (let i = 0; i < n; i++) { const a = rot + i * 6.2832 / n; P.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
    return P;
  }
  const svgUnit = (e, size) => {
    const d = U[typeOf(e)], st = starOf(e), pts = shapePts(d.shape, 10).map(q => (q[0] + 16).toFixed(1) + ',' + (q[1] + 14).toFixed(1)).join(' ');
    let pips = ''; for (let i = 0; i < st; i++) pips += `<circle cx="${16 + (i - (st - 1) / 2) * 6}" cy="29.5" r="2" fill="#1a1a1a"/>`;
    const inner = d.shape === 'big' ? `<polygon points="${shapePts('square', 5).map(q => (q[0] + 16).toFixed(1) + ',' + (q[1] + 14).toFixed(1)).join(' ')}" fill="#faf8f3" stroke="#1a1a1a" stroke-width="1.5"/>` : '';
    return `<svg viewBox="0 0 32 32" width="${size}" height="${size}"><polygon points="${pts}" fill="${d.col}" stroke="#1a1a1a" stroke-width="2.2" stroke-linejoin="round"/>${inner}${pips}</svg>`;
  };
  const CSS = `.g-auto-squads .as-wrap{width:100%;max-width:440px;height:100%;display:flex;flex-direction:column;gap:6px;overflow:hidden}
.g-auto-squads .as-chips{flex:none;display:flex;gap:4px;overflow-x:auto;scrollbar-width:none;padding:2px 0}
.g-auto-squads .as-chips::-webkit-scrollbar{display:none}
.g-auto-squads .as-chip{flex:none;min-width:44px;padding:3px 6px;border:1.5px solid #d9d4c8;border-radius:8px;background:#fff;font:600 11px system-ui,sans-serif;text-align:center;color:#1a1a1a;cursor:pointer}
.g-auto-squads .as-chip b{display:block;font:700 15px Georgia,serif}
.g-auto-squads .as-chip i{display:block;height:3px;border-radius:2px;margin-top:2px}
.g-auto-squads .as-chip.me{border-color:#1a1a1a}.g-auto-squads .as-chip.out{opacity:.35}.g-auto-squads .as-chip.view{background:#efe9d8}
.g-auto-squads .as-grid{display:grid;gap:5px}
.g-auto-squads .as-cell{position:relative;aspect-ratio:1;max-height:62px;border:1.5px solid #1a1a1a;border-radius:6px;background:#fff;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer}
.g-auto-squads .as-cell.lock{background:#efe9d8;border-style:dashed;border-color:#bdb6a5}
.g-auto-squads .as-cell.sel{background:#1a1a1a}
.g-auto-squads .as-cell.pop{animation:aspop .25s ease-out}
@keyframes aspop{0%{transform:scale(.7)}60%{transform:scale(1.1)}100%{transform:scale(1)}}
.g-auto-squads .as-lab{font:600 11px system-ui,sans-serif;color:#6f6b63;display:flex;justify-content:space-between}
.g-auto-squads .as-shop{display:grid;grid-template-columns:repeat(5,1fr);gap:5px}
.g-auto-squads .as-card{border:1.5px solid #1a1a1a;border-radius:8px;background:#fff;padding:4px 0 3px;font:700 12px Georgia,serif;color:#1a1a1a;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:1px;min-height:68px}
.g-auto-squads .as-card small{font:600 10px system-ui,sans-serif;color:#6f6b63}
.g-auto-squads .as-card:disabled{opacity:.3}
.g-auto-squads .as-info{flex:none;min-height:32px;font-size:12.5px;color:#6f6b63;text-align:center}
.g-auto-squads .as-bar{height:5px;background:#e4dfd2;border-radius:3px;overflow:hidden;flex:none}.g-auto-squads .as-bar i{display:block;height:100%;background:#1a1a1a}
.g-auto-squads .as-fight{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;gap:6px}
.g-auto-squads .as-fight canvas{display:block;border:1.5px solid #1a1a1a;border-radius:6px;background:#fff;touch-action:none}
.g-auto-squads .kit-stage{padding:6px 10px}`;

  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit, k = kit.frame(el); k.root.classList.add('g-auto-squads');
    const how = A.ui.howTo(el, { title: 'Auto Squads', key: 'auto-squads', steps: ['Every round you shop at the same time. Tap a card to buy a shape for your bench.', 'Tap a bench shape, then a board slot, to place it. Front row takes hits, back row shoots and heals.', 'Three of the same shape merge into a stronger star. Spend coins, but keep some: every 10 saved earns extra.', 'Squads fight on their own. The loser takes damage. Last squad standing wins.'] });
    const wrap = document.createElement('div'); wrap.className = 'as-wrap'; k.stage.append(wrap);
    let cur = null, selSlot = -1, sig = '', raf = 0, rep = null, doneShown = false, fv = null, viewP = -1, shopSel = -1, lastPh = '', last = performance.now(), acc = 0, fightKey = '', parts = [];
    const me = () => ctx.me, name = i => (cur && cur.nm[i]) || ctx.name(i) || ('P' + (i + 1));
    function render(force){
      if (!cur) return;
      const mi = me(), p = cur.pl[mi];
      const s2 = [cur.ph, cur.r, cur.over, p && JSON.stringify([p.bd, p.bn, p.sh, p.g, p.rd, p.l, p.out]), cur.pl.map(q => q.l + ',' + q.out).join(), cur.ph === 'fight' ? viewP : '', selSlot, shopSel].join('|');
      if (s2 === sig && !force) { timer(); return; }
      sig = s2;
      wrap.textContent = '';
      chips();
      if (cur.ph === 'fight' || cur.over) fightView(); else shopView(p);
      k.stats(p ? [['Coins', p.g], ['Life', Math.max(0, p.l)], ['Round', cur.r]] : [['Round', cur.r]]);
      buttons(p); timer();
    }
    function timer(){
      if (!cur) return;
      const bar = wrap.querySelector('.as-bar i'); if (bar) bar.style.width = Math.max(0, Math.min(100, cur.tm / (cur.ph === 'shop' ? cur.st : 12) * 100)) + '%';
      const p = cur.pl[me()];
      k.note(cur.over ? '' : cur.ph === 'shop' ? (p && p.out ? 'You are out. Watching.' : 'Shop: ' + Math.ceil(cur.tm) + 's. Board slots: ' + (p ? onBoard(p) : 0) + '/' + cap(cur.r)) : 'Fight');
    }
    function chips(){
      const row = document.createElement('div'); row.className = 'as-chips';
      cur.pl.forEach((q, i) => {
        const c = document.createElement('div'); c.className = 'as-chip' + (i === me() ? ' me' : '') + (q.out ? ' out' : '') + (cur.ph === 'fight' && viewP === i ? ' view' : '');
        const nm = document.createElement('span'); nm.textContent = (name(i) + (i === me() ? ' *' : '')).slice(0, 8);
        const b = document.createElement('b'); b.textContent = Math.max(0, q.l);
        const bar = document.createElement('i'); bar.style.background = PCOL[i % 8]; bar.style.width = Math.max(0, q.l) / 30 * 100 + '%';
        c.append(nm, b, bar); c.onclick = () => { if (cur.ph === 'fight') { viewP = i; sig = ''; render(); } }; row.append(c);
      });
      wrap.append(row);
    }
    function cell(e, k2, extra){
      const c = document.createElement('button'); c.type = 'button'; c.className = 'as-cell' + (selSlot === k2 ? ' sel' : '') + (extra || '');
      if (e) { c.innerHTML = svgUnit(e, 40); c.title = U[typeOf(e)].n; }
      return c;
    }
    function shopView(p){
      const bar = document.createElement('div'); bar.className = 'as-bar'; bar.append(document.createElement('i')); wrap.append(bar);
      if (!p || p.out) { const m = document.createElement('div'); m.className = 'as-info'; m.textContent = p ? 'Eliminated in place ' + placements(cur)[me()] + '. The rest play on.' : 'Waiting.'; wrap.append(m); return; }
      const c = cap(cur.r);
      const l1 = document.createElement('div'); l1.className = 'as-lab'; l1.innerHTML = '<span>Board (front row on top)</span><span></span>'; l1.lastChild.textContent = onBoard(p) + '/' + c; wrap.append(l1);
      const g1 = document.createElement('div'); g1.className = 'as-grid'; g1.style.gridTemplateColumns = 'repeat(4,1fr)';
      let shown = 0;
      for (let q = 0; q < SLOTS; q++) {
        const e = p.bd[q], b = cell(e, q, !e && onBoard(p) >= c ? ' lock' : '');
        b.onclick = () => slotTap(q); g1.append(b);
      }
      wrap.append(g1);
      const l2 = document.createElement('div'); l2.className = 'as-lab'; l2.innerHTML = '<span>Bench</span><span>Tap a shape, then where it goes</span>'; wrap.append(l2);
      const g2 = document.createElement('div'); g2.className = 'as-grid'; g2.style.gridTemplateColumns = 'repeat(6,1fr)';
      for (let q = 0; q < BENCH; q++) { const b = cell(p.bn[q], SLOTS + q); b.onclick = () => slotTap(SLOTS + q); g2.append(b); }
      wrap.append(g2);
      const l3 = document.createElement('div'); l3.className = 'as-lab'; l3.innerHTML = '<span>Shop</span><span>Reroll costs 1</span>'; wrap.append(l3);
      const sh = document.createElement('div'); sh.className = 'as-shop';
      p.sh.forEach((e, q) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'as-card'; b.disabled = !e;
        if (e) { b.innerHTML = svgUnit(e, 34); const t = document.createElement('span'); t.textContent = U[typeOf(e)].n; const c2 = document.createElement('small'); c2.textContent = U[typeOf(e)].cost + ' coins'; b.append(t, c2); b.style.opacity = p.g < U[typeOf(e)].cost ? .5 : 1; }
        b.onclick = () => { if (!e) return; if (shopSel === q) { buy(q); } else { shopSel = q; info(e); render(true); ctx.sfx('tap'); } };
        sh.append(b);
      });
      wrap.append(sh);
      const inf = document.createElement('div'); inf.className = 'as-info'; inf.id = 'as-info'; wrap.append(inf);
      inf.textContent = selSlot >= 0 && get(p, selSlot) ? unitLine(get(p, selSlot)) : shopSel >= 0 && p.sh[shopSel] ? unitLine(p.sh[shopSel]) + '. Tap again to buy.' : 'Tap a card to see it, tap again to buy.';
    }
    const unitLine = e => { const d = U[typeOf(e)], m = mult(starOf(e)); return d.n + ' ' + '*'.repeat(starOf(e)) + ': ' + Math.round(d.hp * m) + ' hp, ' + Math.round(d.atk * m) + ' attack. ' + d.info; };
    function info(){}
    function buy(q){ shopSel = -1; if (!ctx.isMine(me())) return; const before = JSON.stringify(cur.pl[me()].bn); ctx.send({ t: 'buy', i: q }); ctx.sfx('place'); }
    function slotTap(q){
      const p = cur.pl[me()]; if (!p) return;
      shopSel = -1;
      if (selSlot < 0) { if (get(p, q)) { selSlot = q; ctx.sfx('tap'); render(true); } return; }
      if (selSlot === q) { selSlot = -1; render(true); return; }
      const from = selSlot; selSlot = -1; ctx.sfx('tap'); ctx.send({ t: 'mv', a: from, b: q }); render(true);
    }
    function buttons(p){
      const list = [{ label: 'Rules', onClick: () => how.show() }];
      if (cur.ph === 'shop' && p && !p.out && !cur.over) {
        list.push({ label: 'Reroll 1', disabled: p.g < 1, onClick: () => { ctx.sfx('whoosh'); ctx.send({ t: 'roll' }); } });
        list.push({ label: 'Sell', disabled: selSlot < 0 || !get(p, selSlot), onClick: () => { if (selSlot >= 0) { const q = selSlot; selSlot = -1; ctx.sfx('pop'); ctx.send({ t: 'sell', k: q }); } } });
        list.push({ label: p.rd ? 'Not ready' : 'Ready', primary: !p.rd, onClick: () => ctx.send({ t: 'rd' }) });
      }
      k.buttons(list);
    }
    /* fight playback */
    function fightView(){
      const box = document.createElement('div'); box.className = 'as-fight'; wrap.append(box);
      const bar = document.createElement('div'); bar.className = 'as-bar'; bar.style.width = '100%'; bar.append(document.createElement('i')); box.append(bar);
      if (cur.over) { const m = document.createElement('div'); m.className = 'as-info'; const r = result(cur); m.textContent = r ? r.text : ''; box.append(m); return; }
      if (viewP < 0 || !cur.pl[viewP] || cur.pl[viewP].out && !cur.fights.some(f => f.a === viewP || f.b === viewP)) viewP = cur.pl[me()] && !cur.pl[me()].out ? me() : alive(cur)[0];
      const f = cur.fights.find(x => x.a === viewP || x.b === viewP);
      const head = document.createElement('div'); head.className = 'as-info'; box.append(head);
      if (!f) { head.textContent = 'Watching. No fight for this player this round.'; fv = null; return; }
      const mine = f.a === viewP, ba = mine ? f.ba : f.bb, bb = mine ? f.bb : f.ba;
      const oppName = mine ? (f.b < 0 ? 'a copy of ' + name(f.gh) : name(f.b)) : name(f.a);
      head.textContent = name(viewP) + ' vs ' + oppName; const title = head.textContent;
      const cvs = document.createElement('canvas'); const w = Math.min(wrap.clientWidth || 340, 340); cvs.width = w; cvs.height = Math.round(w * 1.12); cvs.style.width = w + 'px'; cvs.style.height = cvs.height + 'px'; box.append(cvs);
      const key = cur.r + ':' + viewP + ':' + JSON.stringify([f.ba, f.bb]);
      if (!fv || fv.key !== key) { fv = { key, b: mine ? battle(f.ba, f.bb) : battle(f.bb, f.ba), mine, done: false, res: f, t0: performance.now(), shown: false }; parts = []; acc = 0; const el0 = (cur.ph === 'fight' ? Math.max(0, (Math.min(18, 9) - Math.min(cur.tm, 18))) : 0); }
      fv.cv = cvs; fv.head = head; fv.f = f; fv.side = mine ? 0 : 1; fv.title = title;
      drawFight();
    }
    const proj = (u, w, h) => { const flip = fv.side === 1, x = flip ? FW - u.x : u.x; return [(flip ? 4 - u.y : u.y) * w / 4, h - (x - 1.6) * h / 8.8]; };
    function drawFight(){
      if (!fv || !fv.cv || !fv.cv.isConnected) return;
      const g = fv.cv.getContext('2d'), w = fv.cv.width, h = fv.cv.height, sy = w / 4, b = fv.b, mineSide = fv.side;
      g.clearRect(0, 0, w, h); g.fillStyle = '#faf8f3'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#d9d4c8'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.setLineDash([5, 5]); g.stroke(); g.setLineDash([]);
      const live = b.us.filter(u => u.alive).sort((p, q) => proj(p, w, h)[1] - proj(q, w, h)[1]);
      for (const u of live) {
        const d = U[u.t], r = sy * .27 * (d.shape === 'big' ? 1.25 : 1) * (u.fl > 0 ? 1.15 : 1), q = proj(u, w, h), px = q[0], py = q[1], pts = shapePts(d.shape, r);
        g.beginPath(); pts.forEach((c, i) => i ? g.lineTo(px + c[0], py + c[1]) : g.moveTo(px + c[0], py + c[1])); g.closePath();
        g.fillStyle = d.col; g.fill(); g.lineWidth = u.side === mineSide ? 3 : 1.6; g.strokeStyle = INK; g.setLineDash(u.side === mineSide ? [] : [4, 3]); g.lineJoin = 'round'; g.stroke(); g.setLineDash([]);
        for (let i = 0; i < u.st; i++) { g.beginPath(); g.arc(px + (i - (u.st - 1) / 2) * 7, py + r + 7, 2.4, 0, 7); g.fillStyle = INK; g.fill(); }
        const bw = r * 2; g.fillStyle = '#fff'; g.fillRect(px - bw / 2, py - r - 11, bw, 5); g.fillStyle = u.side === mineSide ? '#4d8a5c' : '#c4503e'; g.fillRect(px - bw / 2, py - r - 11, bw * Math.max(0, u.hp / u.mx), 5); g.strokeStyle = INK; g.lineWidth = 1; g.strokeRect(px - bw / 2, py - r - 11, bw, 5);
      }
      for (const q of parts) { const a = 1 - q.t / .25; g.globalAlpha = Math.max(0, a); g.strokeStyle = q.heal ? '#4d8a5c' : INK; g.lineWidth = 3; g.beginPath(); g.moveTo(q.x1, q.y1); g.lineTo(q.x2, q.y2); g.stroke(); g.globalAlpha = 1; }
      if (b.done && fv.head) {
        const win = (b.w === 0 && fv.side === 0) || (b.w === 1 && fv.side === 1);
        fv.head.textContent = fv.title + ': ' + (b.w === 2 ? 'draw' : win ? 'won' : 'lost');
        if (!fv.shown) { fv.shown = true; if (fv.res && (fv.res.a === me() || fv.res.b === me())) ctx.sfx(b.w === 2 ? 'tap' : win ? 'win' : 'lose'); }
      }
    }
    function frame(now){
      raf = requestAnimationFrame(frame);
      const dt = Math.min(.1, (now - last) / 1000); last = now;
      if (!fv || !cur || cur.ph !== 'fight' || fv.b.done) { if (fv) for (const q of parts) q.t += dt; parts = parts.filter(q => q.t < .25); if (fv && parts.length) drawFight(); return; }
      acc += dt * 3;
      let n = 0;
      while (acc >= DT && n++ < 12) {
        acc -= DT; step(fv.b);
        if (fv.cv) for (const e of fv.b.ev) { const a = fv.b.us[e[0]], t = fv.b.us[e[1]]; if (a && t) { const A1 = proj(a, fv.cv.width, fv.cv.height), B1 = proj(t, fv.cv.width, fv.cv.height); parts.push({ x1: A1[0], y1: A1[1], x2: B1[0], y2: B1[1], t: 0, heal: e[2] }); } }
        fv.b.ev = [];
      }
      for (const q of parts) q.t += dt; parts = parts.filter(q => q.t < .25);
      drawFight();
    }
    ctx.onState((s, prev) => {
      cur = JSON.parse(JSON.stringify(s));
      if (!prev || prev.r > s.r) { doneShown = false; if (rep) { rep.close(); rep = null; } fv = null; viewP = -1; selSlot = -1; sig = ''; }
      if (prev && prev.ph !== s.ph) { sig = ''; fv = null; if (s.ph === 'fight') ctx.sfx('whoosh'); }
      if (prev && s.ph === 'shop' && prev.ph === 'fight') { const p = s.pl[me()], q = prev.pl[me()]; if (p && q && p.l < q.l) ctx.sfx('bad'); }
      if (prev && cur.pl[me()] && prev.pl[me()] && JSON.stringify(prev.pl[me()].bn) !== JSON.stringify(cur.pl[me()].bn)) { /* merge pop handled by redraw */ }
      render();
      if (s.over) finish();
    });
    function finish(){
      if (doneShown) return; doneShown = true;
      const res = result(cur); if (!res) return;
      const pl = res.scores, mine = pl[me()] || 0;
      ctx.sfx(mine === 1 ? 'win' : 'lose');
      const rec = ctx.save.get('rec', { games: 0, wins: 0, best: 0 }); rec.games++; if (mine === 1) rec.wins++; if (!rec.best || mine < rec.best) rec.best = mine; ctx.save.set('rec', rec);
      const series = cur.pl.map((p, i) => ({ name: name(i), color: PCOL[i % 8], data: cur.hist.map(h => h[i]) }));
      rep = A.ui.report(el, { title: mine === 1 ? 'Your squad wins' : 'Place ' + mine + ' of ' + cur.np, sub: res.text, series, xLabel: 'round', yLabel: 'life', stats: [['Your place', mine], ['Rounds', cur.r - (cur.ph === 'shop' ? 1 : 0)], ['Best place', rec.best], ['Wins', rec.wins]], buttons: [] });
    }
    raf = requestAnimationFrame(frame);
    return { destroy(){ cancelAnimationFrame(raf); if (rep) rep.close(); how.close(); k.destroy(); } };
  }

  function cover(){
    let r = '<rect width="512" height="512" fill="#faf8f3"/><path d="M256 40V472" stroke="#d9d4c8" stroke-width="5" stroke-dasharray="14 12"/>';
    const sh = (x, y, s, i, c) => {
      const d = U[i], pts = shapePts(d.shape, s).map(q => (q[0] + x).toFixed(1) + ',' + (q[1] + y).toFixed(1)).join(' ');
      return `<polygon points="${pts}" fill="${c || d.col}" stroke="#1a1a1a" stroke-width="7" stroke-linejoin="round"/>`;
    };
    r += sh(130, 340, 52, 1) + sh(220, 400, 52, 3) + sh(130, 440, 42, 2) + sh(70, 400, 42, 5) + sh(196, 330, 38, 4);
    r += sh(390, 130, 52, 8) + sh(310, 90, 42, 6) + sh(440, 60, 42, 7) + sh(300, 170, 36, 2, '#faf8f3') + sh(380, 200, 34, 1, '#faf8f3');
    r += '<path d="M180 250L240 210M332 262L272 302" stroke="#1a1a1a" stroke-width="9" stroke-linecap="round"/>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade) { if (window.Arcade.css) window.Arcade.css(CSS); if (window.Arcade.kit && window.Arcade.kit.paper) window.Arcade.kit.paper.add('auto-squads'); }
  Arcade.register({
    id: 'auto-squads', title: 'Auto Squads', tagline: 'Merge shapes. Squads fight alone.', cat: 'party',
    how: 'Shop each round with up to eight players at once. Buy shapes, set your front and back rows, and three of a kind merge into a star. Squads fight by themselves and the loser takes damage. Last squad standing wins. Computer players fill empty seats.',
    colors: ['#3b6ea8', '#1a1a1a'], kind: 'realtime', players: { min: 2, max: 8 }, modes: ['ai', 'party'],
    options: [
      { id: 'fill', label: 'Fill empty seats with computer players', hint: 'Always eight squads in the lobby', type: 'toggle', default: true },
      { id: 'time', label: 'Shop time', hint: 'Seconds to shop each round', type: 'select', choices: [{ v: 20, label: '20 s' }, { v: 30, label: '30 s' }, { v: 45, label: '45 s' }], default: 30 }
    ],
    init, action, tick, ai, redact, result, cover, mount,
    sim: { U, init, action, tick, ai, result, battle, step, fight, offers, cap, merge, placements, botMove, alive, startFight, endRound, BOT_PACE }
  });
})();
