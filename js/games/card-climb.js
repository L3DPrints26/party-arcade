/* Card Climb: a deck-building roguelike. Pick a deck, climb a branching map through three acts, fight with cards, find relics, beat three bosses.
   G.sim holds the whole game as plain functions on plain data so tests can play full runs from a seed. */
(function(){
  'use strict';
  const C = { ink: '#1a1a1a', mute: '#6f6b63', ground: '#ece7da', paper: '#faf8f3', red: '#c4503e', blue: '#3b6ea8', green: '#4d8a5c', yellow: '#e3b23c', purple: '#76589e', orange: '#d67d2c', teal: '#2f8c88' };
  const ROWS = 6;

  /* ---------- cards ---------- */
  // [id, name, cost (-1 = X), type a/s/p/u, rarity s/c/u/r, deck, effects, upgrade patch]
  // effects: d damage, h hits, aoe all enemies, b block, dr draw, en energy, vul weak psn (on target), str strength, hp heal, self lose health,
  //          ex exhaust, bd damage = block, dblb double block, dblp double poison, ramp +dmg each play, x X-cost hits, pw power {plate strT draw thorn venom keep selfT}
  const RAW = [
    ['strike', 'Strike', 1, 'a', 's', 'any', { d: 6 }, { d: 9 }],
    ['defend', 'Defend', 1, 's', 's', 'any', { b: 5 }, { b: 8 }],
    ['jab', 'Jab', 0, 'a', 'c', 'any', { d: 4 }, { d: 6 }],
    ['cleave', 'Cleave', 1, 'a', 'c', 'any', { d: 7, aoe: 1 }, { d: 10 }],
    ['quickstep', 'Quickstep', 0, 's', 'c', 'any', { b: 3, dr: 1 }, { b: 5 }],
    ['focus', 'Focus', 1, 's', 'c', 'any', { dr: 2 }, { dr: 3 }],
    ['adrenal', 'Adrenaline', 0, 's', 'u', 'any', { en: 2, ex: 1 }, { ex: 0 }],
    ['bandage', 'Bandage', 1, 's', 'c', 'any', { hp: 4, ex: 1 }, { hp: 7 }],
    ['taunt', 'Taunt', 1, 's', 'c', 'any', { vul: 2 }, { vul: 3 }],
    ['sunder', 'Sunder', 1, 'a', 'c', 'any', { d: 5, weak: 1 }, { d: 8, weak: 2 }],
    ['slam', 'Slam', 2, 'a', 'c', 'any', { d: 14 }, { d: 19 }],
    ['barrage', 'Barrage', -1, 'a', 'u', 'any', { d: 4, x: 1 }, { d: 6 }],
    ['rally', 'Rally', 2, 's', 'c', 'any', { b: 12 }, { b: 17 }],
    ['gambit', 'Gambit', 1, 's', 'u', 'any', { dr: 3, self: 3 }, { dr: 4, self: 2 }],
    // Ironbound: block and strength
    ['bash', 'Bash', 2, 'a', 's', 'iron', { d: 8, vul: 2 }, { d: 11, vul: 3 }],
    ['ram', 'Ram', 1, 'a', 'u', 'iron', { bd: 1 }, { c: 0 }],
    ['entrench', 'Entrench', 2, 's', 'u', 'iron', { dblb: 1 }, { c: 1 }],
    ['rouse', 'Rouse', 1, 's', 'c', 'iron', { str: 1, b: 3 }, { str: 1, b: 7 }],
    ['quake', 'Quake', 2, 'a', 'u', 'iron', { d: 11, aoe: 1 }, { d: 15 }],
    ['platestrike', 'Plate Strike', 2, 'a', 'c', 'iron', { d: 10, b: 10 }, { d: 13, b: 13 }],
    ['aegis', 'Aegis', 2, 'p', 'r', 'iron', { pw: { plate: 3 } }, { pw: { plate: 4 } }],
    ['fury', 'Fury', 3, 'p', 'r', 'iron', { pw: { strT: 2 } }, { c: 2 }],
    ['bastion', 'Bastion', 3, 'p', 'r', 'iron', { pw: { keep: 1 } }, { c: 2 }],
    ['thornmail', 'Thorn Mail', 1, 'p', 'u', 'iron', { pw: { thorn: 3 } }, { pw: { thorn: 5 } }],
    ['pummel', 'Pummel', 1, 'a', 'c', 'iron', { d: 3, h: 4 }, { d: 4, h: 4 }],
    ['shrugoff', 'Shrug Off', 1, 's', 'c', 'iron', { b: 8, dr: 1 }, { b: 11 }],
    ['rampage', 'Rampage', 1, 'a', 'u', 'iron', { d: 8, ramp: 5 }, { ramp: 8 }],
    ['colossus', 'Colossus', 3, 'a', 'r', 'iron', { d: 34, ex: 1 }, { d: 44 }],
    ['glare', 'Glare', 0, 's', 'c', 'iron', { weak: 1, aoe: 1 }, { weak: 2 }],
    ['wall', 'Wall', 2, 's', 'c', 'iron', { b: 14 }, { b: 20 }],
    // Emberkin: fast, hurts you and them
    ['flare', 'Flare', 1, 'a', 's', 'ember', { d: 6, aoe: 1 }, { d: 9 }],
    ['lash', 'Lash', 0, 'a', 'c', 'ember', { d: 6, self: 1 }, { d: 9 }],
    ['inferno', 'Inferno', 2, 'a', 'u', 'ember', { d: 14, aoe: 1, self: 3 }, { d: 19 }],
    ['tinder', 'Tinder', 0, 's', 'u', 'ember', { self: 2, en: 2 }, { self: 1 }],
    ['ignite', 'Ignite', 1, 'a', 'c', 'ember', { d: 7, psn: 3 }, { psn: 5 }],
    ['fireball', 'Fireball', 3, 'a', 'u', 'ember', { d: 20, aoe: 1 }, { d: 27 }],
    ['twinflame', 'Twin Flame', 1, 'a', 'c', 'ember', { d: 5, h: 2 }, { d: 7 }],
    ['ashcloud', 'Ash Cloud', 1, 's', 'c', 'ember', { b: 5, weak: 2, aoe: 1 }, { b: 8, weak: 3 }],
    ['cinders', 'Cinders', 1, 's', 'u', 'ember', { psn: 4, aoe: 1 }, { psn: 6 }],
    ['overheat', 'Overheat', 2, 'p', 'r', 'ember', { pw: { strT: 2, selfT: 1 } }, { c: 1 }],
    ['embercoat', 'Ember Coat', 1, 'p', 'u', 'ember', { pw: { thorn: 4 } }, { pw: { thorn: 6 } }],
    ['rekindle', 'Rekindle', 1, 's', 'c', 'ember', { hp: 8, ex: 1 }, { hp: 12 }],
    ['meteor', 'Meteor', -1, 'a', 'r', 'ember', { d: 6, x: 1, aoe: 1 }, { d: 9 }],
    ['reckless', 'Reckless Swing', 1, 'a', 'c', 'ember', { d: 16, self: 4 }, { d: 21 }],
    ['furnace', 'Furnace', 2, 'p', 'r', 'ember', { pw: { draw: 1 } }, { c: 1 }],
    ['branding', 'Branding', 1, 'a', 'c', 'ember', { d: 6, vul: 2 }, { d: 8, vul: 3 }],
    ['cauterize', 'Cauterize', 1, 's', 'c', 'ember', { b: 10, self: 3 }, { b: 14 }],
    // Tidecaller: poison, draw, control
    ['toxin', 'Toxin', 1, 's', 's', 'tide', { psn: 4 }, { psn: 6 }],
    ['barb', 'Barb', 0, 'a', 'c', 'tide', { d: 3, psn: 2 }, { d: 4, psn: 3 }],
    ['miasma', 'Miasma', 2, 's', 'u', 'tide', { psn: 6, aoe: 1 }, { psn: 9 }],
    ['frailty', 'Frailty', 1, 's', 'c', 'tide', { weak: 2, vul: 1 }, { weak: 3, vul: 2 }],
    ['catalyst', 'Catalyst', 1, 's', 'u', 'tide', { dblp: 1, ex: 1 }, { c: 0 }],
    ['ripple', 'Ripple', 0, 's', 'c', 'tide', { dr: 2 }, { dr: 3 }],
    ['undertow', 'Undertow', 1, 'a', 'c', 'tide', { d: 8, dr: 1 }, { d: 11 }],
    ['fogbank', 'Fog Bank', 1, 's', 'c', 'tide', { b: 7, psn: 2 }, { b: 10, psn: 3 }],
    ['flood', 'Flood', 2, 's', 'u', 'tide', { vul: 2, weak: 2, aoe: 1 }, { c: 1 }],
    ['wave', 'Wave', 1, 'a', 'c', 'tide', { d: 7, dr: 1 }, { d: 10 }],
    ['siphon', 'Siphon', 1, 'a', 'u', 'tide', { d: 7, hp: 3 }, { d: 10, hp: 4 }],
    ['venomwell', 'Venom Well', 1, 'p', 'r', 'tide', { pw: { venom: 2 } }, { pw: { venom: 3 } }],
    ['foresight', 'Foresight', 1, 'p', 'u', 'tide', { pw: { draw: 1 } }, { c: 0 }],
    ['plague', 'Plague', 3, 's', 'r', 'tide', { psn: 10, aoe: 1, ex: 1 }, { c: 2 }],
    ['sting', 'Sting', 1, 'a', 'c', 'tide', { d: 6, psn: 3 }, { d: 8, psn: 4 }],
    ['ebb', 'Ebb', 0, 's', 'u', 'tide', { b: 4, en: 1, ex: 1 }, { b: 7 }],
    ['weight', 'Dead Weight', 0, 'u', 'x', 'any', {}, {}]
  ];
  const CARDS = {};
  for (const r of RAW) CARDS[r[0]] = { id: r[0], name: r[1], cost: r[2], type: r[3], rar: r[4], deck: r[5], e: r[6], up: r[7] };
  const DECKS = {
    iron: { name: 'Ironbound', info: 'Block, strength and big hits.', hp: 84, relic: 'vial', start: ['strike', 'strike', 'strike', 'strike', 'strike', 'defend', 'defend', 'defend', 'defend', 'bash'], color: C.blue, shape: 'square' },
    ember: { name: 'Emberkin', info: 'Fast area damage that costs you health.', hp: 80, relic: 'lens', start: ['strike', 'strike', 'strike', 'strike', 'strike', 'defend', 'defend', 'defend', 'defend', 'flare'], color: C.red, shape: 'triangle' },
    tide: { name: 'Tidecaller', info: 'Poison, draw and debuffs.', hp: 74, relic: 'fang', start: ['strike', 'strike', 'strike', 'strike', 'strike', 'defend', 'defend', 'defend', 'defend', 'toxin'], color: C.teal, shape: 'circle' }
  };
  const defOf = id => {
    const up = id.endsWith('+'), c = CARDS[up ? id.slice(0, -1) : id];
    if (!c) throw new Error('card ' + id);
    if (!up) return Object.assign({ plus: false }, c);
    const e = Object.assign({}, c.up.pw ? Object.assign({}, c.e, { pw: undefined }) : c.e);
    for (const k in c.up) if (k !== 'c') e[k] = c.up[k];
    if (!e.pw) delete e.pw;
    return Object.assign({}, c, { name: c.name + '+', cost: c.up.c != null ? c.up.c : c.cost, e, plus: true });
  };
  function cardText(d){
    const e = d.e, p = [], tg = e.aoe ? ' to ALL enemies' : '';
    if (d.type === 'u') return 'Cannot be played.';
    if (e.self) p.push('Lose ' + e.self + ' health.');
    if (e.bd) p.push('Deal damage equal to your Block.');
    if (e.d) p.push('Deal ' + e.d + ' damage' + (e.x ? ' X times' : e.h ? ' ' + e.h + ' times' : '') + tg + '.');
    if (e.ramp) p.push('+' + e.ramp + ' damage each play this fight.');
    if (e.vul) p.push('Apply ' + e.vul + ' Vulnerable' + tg + '.');
    if (e.weak) p.push('Apply ' + e.weak + ' Weak' + tg + '.');
    if (e.psn) p.push('Apply ' + e.psn + ' Poison' + tg + '.');
    if (e.dblp) p.push('Double its Poison.');
    if (e.b) p.push('Gain ' + e.b + ' Block.');
    if (e.dblb) p.push('Double your Block.');
    if (e.dr) p.push('Draw ' + e.dr + '.');
    if (e.en) p.push('Gain ' + e.en + ' Energy.');
    if (e.str) p.push('Gain ' + e.str + ' Strength.');
    if (e.hp) p.push('Heal ' + e.hp + '.');
    if (e.pw) { const w = e.pw; if (w.plate) p.push('Each turn gain ' + w.plate + ' Block.'); if (w.strT) p.push('Each turn gain ' + w.strT + ' Strength.'); if (w.selfT) p.push('Each turn lose ' + w.selfT + ' health.'); if (w.draw) p.push('Draw 1 extra card each turn.'); if (w.thorn) p.push('Attackers take ' + w.thorn + ' damage.'); if (w.venom) p.push('Each turn apply ' + w.venom + ' Poison to ALL enemies.'); if (w.keep) p.push('Block is not lost each turn.'); }
    if (e.ex) p.push('Exhaust.');
    return p.join(' ');
  }
  const TYPE = { a: 'Attack', s: 'Skill', p: 'Power', u: 'Curse' };

  /* ---------- relics ---------- */
  const RELICS = {
    vial: { name: 'Healing Vial', info: 'Heal 6 after each fight.', rar: 's' },
    lens: { name: 'Cracked Lens', info: 'Enemies start with 2 Vulnerable.', rar: 's' },
    fang: { name: 'Viper Fang', info: 'Enemies start with 1 Poison.', rar: 's' },
    weights: { name: 'Training Weights', info: 'Start each fight with 1 Strength.', rar: 'c' },
    plating: { name: 'Plating', info: 'Start each fight with 6 Block.', rar: 'c' },
    lantern: { name: 'Lantern', info: '+1 Energy on the first turn.', rar: 'c' },
    coin: { name: 'Lucky Coin', info: '+15 gold after each fight.', rar: 'c' },
    ring: { name: 'Thorn Ring', info: 'Attackers take 2 damage.', rar: 'c' },
    ledger: { name: 'Ledger', info: 'Shop prices 25% lower.', rar: 'c' },
    root: { name: 'Heartroot', info: '+12 max health.', rar: 'r' },
    anvil: { name: 'Anvil', info: 'Upgrade a random card now.', rar: 'r' },
    satchel: { name: 'Satchel', info: 'Draw 1 extra card each turn.', rar: 'r' },
    marble: { name: 'Marbles', info: 'Enemies start with 2 Weak.', rar: 'r' },
    crown: { name: 'Crown', info: '+1 Energy each turn, draw 1 less.', rar: 'b' },
    bellows: { name: 'Bellows', info: '+2 Strength each fight, -10 max health.', rar: 'b' },
    prism: { name: 'Prism', info: 'Draw 2 extra cards, but start fights with Dead Weight.', rar: 'b' }
  };

  /* ---------- enemies ---------- */
  // moves cycle in order. a = damage, h = hits, b = block, bf = strength gain, w/v = weak/vulnerable on you, p = poison on you
  const FOES = {
    mite: { name: 'Mite', hp: 12, shape: 'circle', color: '#8a9a3c', moves: [{ a: 5 }, { a: 5 }, { b: 5 }] },
    thornbush: { name: 'Thorn Bush', hp: 20, shape: 'hex', color: C.green, moves: [{ bf: 1 }, { a: 7 }, { a: 7 }] },
    jackal: { name: 'Jackal', hp: 13, shape: 'triangle', color: C.orange, moves: [{ a: 3, h: 2 }, { a: 3, h: 2 }, { w: 1 }] },
    slimeling: { name: 'Slimeling', hp: 22, shape: 'circle', color: '#a9b85a', moves: [{ a: 8 }, { w: 1, b: 4 }, { a: 5 }] },
    moth: { name: 'Moth', hp: 18, shape: 'diamond', color: C.purple, moves: [{ v: 1 }, { a: 7 }, { b: 7, a: 3 }] },
    brute: { name: 'Brute', hp: 32, shape: 'square', color: '#55524b', moves: [{ a: 11 }, { b: 8 }, { a: 15 }] },
    wisp: { name: 'Wisp', hp: 24, shape: 'ring', color: '#6a8fa0', moves: [{ p: 3 }, { a: 6 }, { p: 3, b: 5 }] },
    shaman: { name: 'Shaman', hp: 26, shape: 'house', color: '#a0522d', moves: [{ bf: 2 }, { a: 8 }, { v: 2 }] },
    sentry: { name: 'Sentry', hp: 36, shape: 'wide', color: '#3a3731', moves: [{ b: 10 }, { a: 12 }, { a: 12 }] },
    knight: { name: 'Hollow Knight', hp: 58, shape: 'square', color: '#3a3731', elite: 1, moves: [{ a: 14 }, { b: 12, bf: 1 }, { a: 9, h: 2 }, { a: 18 }] },
    warlock: { name: 'Warlock', hp: 50, shape: 'triangle', color: C.purple, elite: 1, moves: [{ w: 2, v: 2 }, { a: 11 }, { p: 5 }, { a: 16 }] },
    colossus: { name: 'Colossus', hp: 62, shape: 'wide', color: C.red, elite: 1, moves: [{ b: 15 }, { a: 20 }, { a: 8, h: 2, bf: 1 }] },
    treant: { name: 'Old Treant', hp: 92, shape: 'hex', color: C.green, boss: 1, moves: [{ bf: 1 }, { a: 8, h: 2 }, { b: 14, a: 6 }, { a: 18 }] },
    siren: { name: 'Siren', hp: 105, shape: 'diamond', color: C.teal, boss: 1, moves: [{ p: 4 }, { a: 12 }, { w: 1, v: 1 }, { a: 7, h: 2 }, { b: 15 }] },
    king: { name: 'Hollow King', hp: 96, shape: 'star', color: C.ink, boss: 1, moves: [{ a: 14 }, { a: 7, h: 3 }, { w: 1, v: 1 }, { bf: 2, b: 12 }, { a: 22 }] }
  };
  const ACT = { hp: [1, 1.4, 1.8], dmg: [1, 1.2, 1.4] };
  const FIGHTS = [
    [[['mite'], ['jackal'], ['thornbush'], ['mite', 'mite'], ['slimeling'], ['jackal', 'mite']], ['knight'], 'treant'],
    [[['moth', 'mite'], ['brute'], ['wisp'], ['shaman', 'jackal'], ['moth', 'moth'], ['slimeling', 'thornbush']], ['warlock'], 'siren'],
    [[['sentry'], ['brute', 'moth'], ['wisp', 'shaman'], ['sentry', 'mite'], ['brute', 'wisp'], ['shaman', 'shaman']], ['colossus'], 'king']
  ];

  /* ---------- rng and helpers ---------- */
  function roll(r){ r.rs = (r.rs + 0x6D2B79F5) | 0; let t = Math.imul(r.rs ^ (r.rs >>> 15), 1 | r.rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const rint = (r, n) => Math.floor(roll(r) * n);
  const pickOf = (r, a) => a[rint(r, a.length)];
  const seedNum = str => { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) || 1; };
  const shuffle = (r, a) => { for (let i = a.length - 1; i > 0; i--) { const j = rint(r, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const has = (r, id) => r.relics.includes(id);

  /* ---------- the map ---------- */
  function genMap(r){
    const rows = [];
    for (let i = 0; i < ROWS; i++) {
      const lanes = shuffle(r, [0, 1, 2, 3]).slice(0, i === 0 ? 3 : 3 + rint(r, 2)).sort((a, b) => a - b);
      rows.push(lanes.map(x => ({ x, t: 'f', to: [] })));
    }
    rows.push([{ x: 1.5, t: 'b', to: [] }]);
    for (let i = 0; i < ROWS; i++) {
      const next = rows[i + 1];
      rows[i].forEach(n => {
        const near = next.map((m, j) => [Math.abs(m.x - n.x), j]).sort((a, b) => a[0] - b[0] || roll(r) - .5);
        n.to.push(near[0][1]);
        if (i < ROWS - 1 && near[1] && near[1][0] <= 1 && roll(r) < .45) n.to.push(near[1][1]);
        if (i === ROWS - 1) n.to = [0];
      });
      next.forEach((m, j) => { if (!rows[i].some(n => n.to.includes(j))) { const from = rows[i].map(n => [Math.abs(n.x - m.x), n]).sort((a, b) => a[0] - b[0])[0][1]; from.to.push(j); } });
    }
    for (let i = 1; i < ROWS; i++) for (const n of rows[i]) {
      const q = roll(r);
      n.t = i === ROWS - 1 ? 'r' : q < .46 ? 'f' : q < .66 ? 'q' : q < .78 ? (i >= 2 ? 'e' : 'f') : q < .88 ? 'r' : q < .96 ? 's' : 't';
    }
    if (!rows.slice(2, 5).some(row => row.some(n => n.t === 'e'))) pickOf(r, rows[2 + rint(r, 3)]).t = 'e';
    if (!rows.slice(1, 5).some(row => row.some(n => n.t === 's'))) { const n = pickOf(r, rows[1 + rint(r, 4)]); if (n.t !== 'e') n.t = 's'; }
    if (!rows.slice(1, 5).some(row => row.some(n => n.t === 'r'))) { const n = pickOf(r, rows[3 + rint(r, 2)]); if (n.t !== 'e' && n.t !== 's') n.t = 'r'; }
    return rows;
  }

  /* ---------- run ---------- */
  function newRun(seed, deck, o){
    const id = deck in DECKS ? deck : 'iron', d = DECKS[id];
    o = o || {};
    const hp = Math.round(d.hp * ({ frail: .8, normal: 1, sturdy: 1.25 }[o.health] || 1)), gold = [30, 60, 120].includes(+o.gold) ? +o.gold : 60;
    const r = { seed: String(seed), rs: seedNum(seed), deck: id, hp, mx: hp, gold, cards: d.start.slice(), relics: [d.relic], act: 1, map: null, at: null, phase: 'map', c: null, reward: null, shop: null, ev: null, over: 0, stats: { fights: 0, elites: 0, bosses: 0, turns: 0 }, hist: [hp] };
    r.map = genMap(r);
    return r;
  }
  const nextNodes = r => r.at ? r.map[r.at.r][r.at.i].to.map(i => ({ r: r.at.r + 1, i })) : r.map[0].map((n, i) => ({ r: 0, i }));
  function choose(r, row, i){
    if (r.phase !== 'map' || r.over) return false;
    if (!nextNodes(r).some(n => n.r === row && n.i === i)) return false;
    r.at = { r: row, i };
    const t = r.map[row][i].t;
    r.hist.push(r.hp);
    if (t === 'f' || t === 'e' || t === 'b') startCombat(r, t);
    else if (t === 'r') r.phase = 'rest';
    else if (t === 's') { r.phase = 'shop'; r.shop = makeShop(r); }
    else if (t === 'q') { r.phase = 'event'; r.ev = { id: pickOf(r, Object.keys(EVENTS)) }; }
    else if (t === 't') { r.phase = 'reward'; r.reward = { gold: 0, cards: null, relics: [randRelic(r, ['c', 'r'])].filter(Boolean), kind: 't' }; }
    return true;
  }
  const pool = (r, rar) => Object.values(CARDS).filter(c => c.rar === rar && (c.deck === r.deck || c.deck === 'any'));
  function cardChoices(r, kind){
    const out = [], w = kind === 'f' ? [.6, .37] : kind === 'e' ? [.4, .5] : [0, .4];
    for (let n = 0; out.length < 3 && n < 40; n++) {
      const q = roll(r), rar = q < w[0] ? 'c' : q < w[0] + w[1] ? 'u' : 'r';
      const c = pickOf(r, pool(r, rar));
      if (c && !out.includes(c.id)) out.push(c.id);
    }
    return out;
  }
  function randRelic(r, rars){
    const left = Object.keys(RELICS).filter(id => rars.includes(RELICS[id].rar) && !has(r, id));
    return left.length ? pickOf(r, left) : null;
  }

  /* ---------- combat ---------- */
  function mkFoe(r, id, type, act){
    const f = FOES[type], hp = Math.round(f.hp * ACT.hp[act - 1]);
    return { id, t: type, hp, mx: hp, blk: 0, st: {}, mi: rint(r, 2), dead: 0 };
  }
  function startCombat(r, kind){
    const act = r.act, F = FIGHTS[act - 1];
    let types;
    if (kind === 'b') types = [F[2]]; else if (kind === 'e') types = F[1]; else types = pickOf(r, r.at.r <= 1 ? F[0].slice(0, 3) : F[0]);
    const c = { en: types.map((t, i) => mkFoe(r, i, t, act)), hand: [], draw: shuffle(r, r.cards.slice()), disc: [], exh: [], energy: 0, blk: 0, st: {}, pw: {}, turn: 0, over: 0, kind, ramp: {} };
    if (has(r, 'prism')) c.draw.splice(rint(r, c.draw.length + 1), 0, 'weight');
    r.c = c; r.phase = 'combat';
    for (const e of c.en) {
      if (has(r, 'lens')) e.st.vul = (e.st.vul || 0) + 2;
      if (has(r, 'marble')) e.st.weak = (e.st.weak || 0) + 2;
      if (has(r, 'fang')) e.st.psn = (e.st.psn || 0) + 1;
    }
    if (has(r, 'weights')) c.st.str = 1;
    if (has(r, 'bellows')) c.st.str = (c.st.str || 0) + 2;
    if (has(r, 'ring')) c.pw.thorn = 2;
    startTurn(r);
  }
  const energyMax = r => 3 + (has(r, 'crown') ? 1 : 0);
  function draw(r, n){
    const c = r.c;
    for (let i = 0; i < n; i++) {
      if (c.hand.length >= 10) break;
      if (!c.draw.length) { if (!c.disc.length) break; c.draw = shuffle(r, c.disc); c.disc = []; }
      c.hand.push(c.draw.pop());
    }
  }
  function startTurn(r){
    const c = r.c; c.turn++; r.stats.turns++;
    if (!c.pw.keep) c.blk = 0;
    c.energy = energyMax(r) + (c.turn === 1 && has(r, 'lantern') ? 1 : 0);
    if (c.turn === 1 && has(r, 'plating')) c.blk += 6;
    const p = c.pw;
    if (c.st.psn) { r.hp -= c.st.psn; c.st.psn--; if (!c.st.psn) delete c.st.psn; }
    if (p.plate) c.blk += p.plate;
    if (p.strT) c.st.str = (c.st.str || 0) + p.strT;
    if (p.selfT) r.hp -= p.selfT;
    if (p.venom) for (const e of c.en) if (!e.dead) e.st.psn = (e.st.psn || 0) + p.venom;
    draw(r, 5 + (p.draw || 0) + (has(r, 'satchel') ? 1 : 0) + (has(r, 'prism') ? 2 : 0) - (has(r, 'crown') ? 1 : 0));
    if (r.hp <= 0) lose(r);
    else checkEnd(r);
  }
  function dmgTo(base, srcSt, tgtSt){
    let d = base + (srcSt.str || 0);
    if (srcSt.weak) d *= .75;
    if (tgtSt.vul) d *= 1.5;
    return Math.max(0, Math.floor(d));
  }
  function hitFoe(e, d){
    const b = Math.min(e.blk, d); e.blk -= b; d -= b;
    e.hp -= d;
    if (e.hp <= 0) { e.hp = 0; e.dead = 1; }
    return d;
  }
  const alive = c => c.en.filter(e => !e.dead);
  const needsTarget = d => !d.e.aoe && !!(d.e.d || d.e.bd || d.e.vul || d.e.weak || d.e.psn || d.e.dblp);
  function canPlay(r, hi){
    const c = r.c; if (!c || c.over || r.phase !== 'combat') return false;
    const id = c.hand[hi]; if (!id) return false;
    const d = defOf(id); if (d.type === 'u') return false;
    return d.cost < 0 || c.energy >= d.cost;
  }
  function play(r, hi, ti){
    if (!canPlay(r, hi)) return false;
    const c = r.c, id = c.hand[hi], d = defOf(id), e = d.e, targets = alive(c);
    let tgt = null;
    if (needsTarget(d)) { tgt = ti != null && c.en[ti] && !c.en[ti].dead ? c.en[ti] : targets[0]; if (!tgt) return false; }
    const x = d.cost < 0 ? c.energy : 0;
    c.energy -= d.cost < 0 ? c.energy : d.cost;
    c.hand.splice(hi, 1);
    const list = e.aoe ? targets : tgt ? [tgt] : [];
    if (e.self) r.hp -= e.self;
    if (e.bd) hitFoe(tgt, dmgTo(c.blk, c.st, tgt.st));
    if (e.d) {
      const hits = e.x ? x : (e.h || 1), base = e.d + (e.ramp ? (c.ramp[d.id] || 0) : 0);
      for (let i = 0; i < hits; i++) for (const t of list) if (!t.dead) hitFoe(t, dmgTo(base, c.st, t.st));
      if (e.ramp) c.ramp[d.id] = (c.ramp[d.id] || 0) + e.ramp;
    }
    for (const t of list) {
      if (t.dead) continue;
      if (e.vul) t.st.vul = (t.st.vul || 0) + e.vul;
      if (e.weak) t.st.weak = (t.st.weak || 0) + e.weak;
      if (e.psn) t.st.psn = (t.st.psn || 0) + e.psn;
      if (e.dblp && t.st.psn) t.st.psn *= 2;
    }
    if (e.b) c.blk += e.b;
    if (e.dblb) c.blk *= 2;
    if (e.str) c.st.str = (c.st.str || 0) + e.str;
    if (e.hp) r.hp = Math.min(r.mx, r.hp + e.hp);
    if (e.en) c.energy += e.en;
    if (e.pw) for (const k in e.pw) c.pw[k] = k === 'keep' ? 1 : (c.pw[k] || 0) + e.pw[k];
    if (d.type !== 'p') { if (e.ex) c.exh.push(id); else c.disc.push(id); }
    if (e.dr) draw(r, e.dr);
    if (r.hp <= 0) { lose(r); return true; }
    checkEnd(r);
    return true;
  }
  function endTurn(r){
    const c = r.c; if (!c || c.over || r.phase !== 'combat') return false;
    c.disc.push(...c.hand); c.hand = [];
    for (const e of c.en) {
      if (e.dead || c.over) continue;
      e.blk = 0;
      if (e.st.psn) { e.hp -= e.st.psn; e.st.psn--; if (!e.st.psn) delete e.st.psn; if (e.hp <= 0) { e.hp = 0; e.dead = 1; continue; } }
      const m = FOES[e.t].moves[e.mi % FOES[e.t].moves.length];
      if (m.a) {
        const per = Math.max(0, Math.floor((m.a * ACT.dmg[r.act - 1] + (e.st.str || 0)) * (e.st.weak ? .75 : 1) * (c.st.vul ? 1.5 : 1)));
        for (let h = 0; h < (m.h || 1); h++) {
          let d = per;
          const b = Math.min(c.blk, d); c.blk -= b; d -= b; r.hp -= d;
          if (c.pw.thorn && !e.dead) { e.hp -= c.pw.thorn; if (e.hp <= 0) { e.hp = 0; e.dead = 1; } }
        }
      }
      if (m.b) e.blk += Math.round(m.b * (1 + (r.act - 1) * .2));
      if (m.bf) e.st.str = (e.st.str || 0) + m.bf;
      if (m.w) c.st.weak = (c.st.weak || 0) + m.w;
      if (m.v) c.st.vul = (c.st.vul || 0) + m.v;
      if (m.p) c.st.psn = (c.st.psn || 0) + m.p;
      e.mi++;
      if (r.hp <= 0) { lose(r); return true; }
    }
    for (const o of [c.st, ...c.en.map(e => e.st)]) for (const k of ['weak', 'vul']) if (o[k]) { o[k]--; if (!o[k]) delete o[k]; }
    if (checkEnd(r)) return true;
    startTurn(r);
    return true;
  }
  function lose(r){ r.over = 1; r.phase = 'over'; if (r.c) r.c.over = 1; }
  function checkEnd(r){
    const c = r.c;
    if (!c) return false;
    if (c.over) return true;
    if (r.hp <= 0) { lose(r); return true; }
    if (alive(c).length) return false;
    c.over = 2;
    const kind = c.kind;
    r.stats.fights++; if (kind === 'e') r.stats.elites++; if (kind === 'b') r.stats.bosses++;
    if (has(r, 'vial')) r.hp = Math.min(r.mx, r.hp + 6);
    const gold = (kind === 'b' ? 50 : kind === 'e' ? 25 + rint(r, 11) : 10 + rint(r, 11)) + (has(r, 'coin') ? 15 : 0);
    r.gold += gold;
    const rew = { gold, cards: cardChoices(r, kind), relics: [], kind };
    if (kind === 'e') rew.relics = [randRelic(r, ['c', 'r'])].filter(Boolean);
    if (kind === 'b') rew.relics = shuffle(r, Object.keys(RELICS).filter(id => RELICS[id].rar === 'b' && !has(r, id))).slice(0, 3);
    if (kind === 'b' && r.act === 3) { r.over = 2; r.phase = 'over'; r.reward = null; return true; }
    r.reward = rew; r.phase = 'reward';
    return true;
  }

  /* ---------- rewards, rest, shop, events ---------- */
  function addRelic(r, id){
    if (!id || has(r, id)) return;
    r.relics.push(id);
    if (id === 'root') { r.mx += 12; r.hp += 12; }
    if (id === 'bellows') { r.mx -= 10; r.hp = Math.min(r.hp, r.mx); }
    if (id === 'anvil') upgradeRandom(r);
  }
  function upgradeRandom(r){ const c = r.cards.map((x, i) => i).filter(i => !r.cards[i].endsWith('+') && r.cards[i] !== 'weight'); if (c.length) r.cards[pickOf(r, c)] += '+'; }
  function takeCard(r, id){ if (r.phase !== 'reward' || !r.reward || !r.reward.cards || !r.reward.cards.includes(id)) return false; r.cards.push(id); r.reward.cards = null; return true; }
  function takeRelic(r, id){ if (r.phase !== 'reward' || !r.reward || !r.reward.relics.includes(id)) return false; addRelic(r, id); r.reward.relics = []; return true; }
  function leave(r){
    if (r.phase === 'reward' && r.reward && r.reward.kind === 'b') { r.act++; r.map = genMap(r); r.at = null; r.hp = Math.min(r.mx, r.hp + Math.round(r.mx * .4)); }
    r.phase = 'map'; r.reward = null; r.shop = null; r.ev = null; r.c = null;
    return true;
  }
  function rest(r, what, idx){
    if (r.phase !== 'rest') return false;
    if (what === 'heal') r.hp = Math.min(r.mx, r.hp + Math.round(r.mx * .32));
    else if (what === 'up') { if (!r.cards[idx] || r.cards[idx].endsWith('+') || r.cards[idx] === 'weight') return false; r.cards[idx] += '+'; }
    else return false;
    return leave(r);
  }
  const price = (r, base) => Math.round(base * (has(r, 'ledger') ? .75 : 1));
  function makeShop(r){
    const cards = [], seen = new Set();
    for (let n = 0; cards.length < 5 && n < 60; n++) {
      const q = roll(r), rar = q < .55 ? 'c' : q < .85 ? 'u' : 'r';
      const own = cards.length < 3 ? pool(r, rar).filter(c => c.deck !== 'any') : pool(r, rar).filter(c => c.deck === 'any');
      const c = own.length ? pickOf(r, own) : null;
      if (c && !seen.has(c.id)) { seen.add(c.id); cards.push({ id: c.id, price: price(r, { c: 48, u: 78, r: 130 }[c.rar] + rint(r, 14)) }); }
    }
    const rel = randRelic(r, ['c', 'r']);
    return { cards, relic: rel ? { id: rel, price: price(r, 140) } : null, remove: price(r, 70), removed: 0 };
  }
  function buy(r, what, i){
    const sh = r.shop; if (r.phase !== 'shop' || !sh) return false;
    if (what === 'card') { const c = sh.cards[i]; if (!c || r.gold < c.price) return false; r.gold -= c.price; r.cards.push(c.id); sh.cards.splice(i, 1); return true; }
    if (what === 'relic') { if (!sh.relic || r.gold < sh.relic.price) return false; r.gold -= sh.relic.price; addRelic(r, sh.relic.id); sh.relic = null; return true; }
    if (what === 'remove') { const cost = sh.remove + sh.removed * 25; if (r.gold < cost || !r.cards[i] || r.cards.length <= 5) return false; r.gold -= cost; r.cards.splice(i, 1); sh.removed++; return true; }
    return false;
  }
  const EVENTS = {
    well: { name: 'Quiet Well', text: 'A stone well, cool and still.', opts: [['Drink: heal a third', { heal: .33 }], ['Throw in 20 gold: +8 max health', { gold: -20, mx: 8 }], ['Walk on', {}]] },
    forge: { name: 'Abandoned Forge', text: 'The coals are still warm.', opts: [['Work the anvil: upgrade a random card', { up: 1 }], ['Take the scrap: +45 gold', { gold: 45 }]] },
    shrine: { name: 'Shrine of Cards', text: 'A shrine offers a deal.', opts: [['Pray: gain a card, lose 7 health', { card: 1, hp: -7 }], ['Offer a Strike: gain 25 gold', { rm: 1, gold: 25 }], ['Ignore it', {}]] },
    thief: { name: 'Hooded Thief', text: 'A figure blocks the path and holds out a hand.', opts: [['Pay 30 gold: gain a relic', { gold: -30, relic: 1 }], ['Fight past: lose 10 health, gain 40 gold', { hp: -10, gold: 40 }], ['Turn back', {}]] },
    mirror: { name: 'Cracked Mirror', text: 'Your reflection offers something.', opts: [['Reach in: upgrade a card, lose 6 health', { up: 1, hp: -6 }], ['Smash it: gain 25 gold', { gold: 25 }]] },
    camp: { name: 'Old Campfire', text: 'Someone left a fire burning.', opts: [['Rest: heal a quarter', { heal: .25 }], ['Cook: +5 max health', { mx: 5 }]] },
    cursed: { name: 'Whispering Chest', text: 'The lid hums softly.', opts: [['Open it: gain a relic and Dead Weight', { relic: 1, curse: 1 }], ['Leave it', {}]] }
  };
  function event(r, oi){
    if (r.phase !== 'event' || !r.ev) return false;
    const o = EVENTS[r.ev.id].opts[oi]; if (!o) return false;
    const f = o[1];
    if (f.gold && r.gold + f.gold < 0) return false;
    if (f.gold) r.gold += f.gold;
    if (f.hp) r.hp += f.hp;
    if (r.hp <= 0) { lose(r); return true; }
    if (f.mx) { r.mx += f.mx; r.hp += f.mx; }
    if (f.heal) r.hp = Math.min(r.mx, r.hp + Math.round(r.mx * f.heal));
    if (f.card) r.cards.push(pickOf(r, pool(r, roll(r) < .7 ? 'c' : 'u')).id);
    if (f.up) upgradeRandom(r);
    if (f.rm) { const i = r.cards.indexOf('strike'); if (i >= 0) r.cards.splice(i, 1); else if (f.gold) r.gold -= f.gold; }
    if (f.curse) r.cards.push('weight');
    if (f.relic) addRelic(r, randRelic(r, ['c', 'r']));
    return leave(r);
  }
  function intentText(r, e){
    const m = FOES[e.t].moves[e.mi % FOES[e.t].moves.length], p = [];
    if (m.a) { const per = Math.max(0, Math.floor((m.a * ACT.dmg[r.act - 1] + (e.st.str || 0)) * (e.st.weak ? .75 : 1) * (r.c.st.vul ? 1.5 : 1))); p.push('Attack ' + per + (m.h > 1 ? ' x' + m.h : '')); }
    if (m.b) p.push('Block');
    if (m.bf) p.push('Grow stronger');
    if (m.w) p.push('Weaken you');
    if (m.v) p.push('Expose you');
    if (m.p) p.push('Poison you');
    return p.join(' + ');
  }
  const incoming = r => { let t = 0; for (const e of r.c.en) { if (e.dead) continue; const m = FOES[e.t].moves[e.mi % FOES[e.t].moves.length]; if (m.a) t += Math.max(0, Math.floor((m.a * ACT.dmg[r.act - 1] + (e.st.str || 0)) * (e.st.weak ? .75 : 1) * (r.c.st.vul ? 1.5 : 1))) * (m.h || 1); } return t; };

  /* ---------- screen ---------- */
  const CSS = `.g-card-climb .kit-stage{align-items:stretch;justify-content:flex-start;flex-direction:column;overflow:auto;padding:6px 8px}
.g-card-climb .cc-relics{flex:none;display:flex;gap:4px;justify-content:center;flex-wrap:wrap;padding:4px 8px 0}
.g-card-climb .cc-rl{width:26px;height:26px;border:1.5px solid #1a1a1a;border-radius:7px;background:#fff;font:700 12px Georgia,serif;color:#1a1a1a;padding:0;cursor:pointer}
.g-card-climb .cc-foes{display:flex;gap:6px;justify-content:center;flex-wrap:wrap;padding:4px 0}
.g-card-climb .cc-foe{position:relative;width:104px;padding:6px 4px 6px;border:1.5px solid #d9d4c8;border-radius:12px;background:#fff;text-align:center;color:#1a1a1a;font:inherit;cursor:default}
.g-card-climb .cc-foe.pick{border-color:#1a1a1a;box-shadow:inset 0 0 0 1px #1a1a1a;cursor:pointer}
.g-card-climb .cc-foe.dead{opacity:.18}
.g-card-climb .cc-foe canvas{width:46px;height:46px;display:block;margin:0 auto}
.g-card-climb .cc-foe b{display:block;font:700 13px Georgia,serif}
.g-card-climb .cc-it{font:600 12px system-ui,sans-serif;color:#c4503e;min-height:15px}
.g-card-climb .cc-bar{height:8px;border:1.5px solid #1a1a1a;border-radius:4px;background:#fff;margin:3px 6px;position:relative;overflow:hidden}
.g-card-climb .cc-bar i{position:absolute;left:0;top:0;bottom:0;background:#c4503e}
.g-card-climb .cc-hp{font:600 11px system-ui,sans-serif;color:#6f6b63}
.g-card-climb .cc-st{display:flex;gap:3px;justify-content:center;flex-wrap:wrap;min-height:16px}
.g-card-climb .cc-chip{padding:0 5px;border:1px solid #1a1a1a;border-radius:8px;font:600 10px system-ui,sans-serif;background:#faf8f3;color:#1a1a1a}
.g-card-climb .cc-blk{display:inline-block;padding:0 6px;border-radius:6px;background:#3b6ea8;color:#fff;font:700 11px system-ui,sans-serif;margin-left:4px}
.g-card-climb .cc-mid{flex:none;text-align:center;font-size:13px;color:#6f6b63;min-height:34px;padding:4px 6px}
.g-card-climb .cc-me{flex:none;display:flex;align-items:center;gap:8px;padding:4px 6px;border-top:1px solid #d9d4c8;position:relative}
.g-card-climb .cc-me .cc-bar{margin:3px 0}
.g-card-climb .cc-en{width:40px;height:40px;border-radius:50%;border:2px solid #1a1a1a;background:#e3b23c;font:700 16px Georgia,serif;display:flex;align-items:center;justify-content:center;flex:none;color:#1a1a1a}
.g-card-climb .cc-hand{flex:none;display:flex;gap:4px;overflow-x:auto;padding:14px 4px 8px;justify-content:safe center;min-height:140px}
.g-card-climb .cc-card{position:relative;flex:1 1 0;max-width:70px;min-width:58px;height:116px;padding:4px 4px 3px;border:1.5px solid #1a1a1a;border-radius:8px;background:#fff;color:#1a1a1a;text-align:left;font:inherit;cursor:pointer;display:flex;flex-direction:column;transition:transform .12s}
.g-card-climb .cc-card.sel{transform:translateY(-12px);box-shadow:0 0 0 2px #1a1a1a}
.g-card-climb .cc-card.off{opacity:.45}
.g-card-climb .cc-cost{position:absolute;left:-6px;top:-8px;width:22px;height:22px;border-radius:50%;border:1.5px solid #1a1a1a;background:#e3b23c;font:700 12px Georgia,serif;display:flex;align-items:center;justify-content:center}
.g-card-climb .cc-nm{font:700 11px/1.1 Georgia,serif;text-align:center;padding:2px 0 3px;border-bottom:1px solid #d9d4c8;margin-left:10px}
.g-card-climb .cc-ty{font-size:8.5px;color:#6f6b63;text-align:center;padding:2px 0}
.g-card-climb .cc-tx{font-size:10px;line-height:1.2;flex:1;overflow:hidden}
.g-card-climb .cc-card.a{border-top:6px solid #c4503e}.g-card-climb .cc-card.s{border-top:6px solid #3b6ea8}.g-card-climb .cc-card.p{border-top:6px solid #76589e}.g-card-climb .cc-card.u{border-top:6px solid #8e897d}
.g-card-climb .cc-card.plus{background:#f3f7ee}
.g-card-climb .cc-card.big{width:92px;height:140px}
.g-card-climb .cc-card.big .cc-tx{font-size:11px}
.g-card-climb .cc-card.big .cc-nm{font-size:12.5px}
.g-card-climb .cc-menu{width:100%;max-width:440px;margin:0 auto;display:flex;flex-direction:column;gap:10px;padding:4px 0}
.g-card-climb .cc-box{display:flex;gap:12px;align-items:center;padding:10px 12px;border:1.5px solid #1a1a1a;border-radius:12px;background:#fff;color:#1a1a1a;font:inherit;text-align:left;cursor:pointer}
.g-card-climb .cc-box b{font:700 17px Georgia,serif;display:block}
.g-card-climb .cc-box span{font-size:12px;color:#6f6b63}
.g-card-climb .cc-box:disabled{opacity:.4;cursor:default}
.g-card-climb .cc-box canvas{width:44px;height:44px;flex:none}
.g-card-climb .cc-row{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
.g-card-climb .cc-h{font:700 20px Georgia,serif;text-align:center;margin:6px 0 2px}
.g-card-climb .cc-sub{font-size:13px;color:#6f6b63;text-align:center;margin-bottom:4px}
.g-card-climb .cc-seed{display:flex;gap:8px;align-items:center;font-size:13px;color:#6f6b63}
.g-card-climb .cc-seed input{flex:1;min-width:0;min-height:40px;padding:0 10px;border:1.5px solid #1a1a1a;border-radius:8px;background:#fff;font:600 14px system-ui,sans-serif;color:#1a1a1a}
.g-card-climb .cc-buy{display:flex;flex-direction:column;align-items:center;gap:3px;font:600 12px system-ui,sans-serif}
.g-card-climb .cc-buy button.kit-btn{min-height:32px;min-width:0;padding:0 10px;font-size:12px}
.g-card-climb .cc-map{width:100%;max-width:420px;margin:0 auto;display:block}
.g-card-climb .cc-map g.go{cursor:pointer}
.g-card-climb .cc-pop{position:absolute;pointer-events:none;font:700 18px Georgia,serif;animation:ccpop .7s ease-out forwards;text-shadow:0 0 3px #fff,0 0 3px #fff;z-index:2}
@keyframes ccpop{from{opacity:1;transform:translateY(0)}to{opacity:0;transform:translateY(-26px)}}
.g-card-climb .hit{animation:cchit .22s}
@keyframes cchit{0%,100%{transform:translateX(0)}25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}`;

  function shapeIcon(kind, color, size){
    const cv = document.createElement('canvas'); cv.width = cv.height = size * 2; const g = cv.getContext('2d'); g.scale(2, 2);
    const x = size / 2, y = size / 2 + 1, r = size * .36;
    g.fillStyle = color; g.strokeStyle = C.ink; g.lineWidth = 2.5; g.lineJoin = 'round'; g.beginPath();
    if (kind === 'square') g.rect(x - r * .9, y - r * .9, r * 1.8, r * 1.8);
    else if (kind === 'circle' || kind === 'ring') g.arc(x, y, r, 0, 7);
    else if (kind === 'triangle') { g.moveTo(x, y - r); g.lineTo(x + r * 1.1, y + r * .85); g.lineTo(x - r * 1.1, y + r * .85); g.closePath(); }
    else if (kind === 'diamond') { g.moveTo(x, y - r * 1.15); g.lineTo(x + r, y); g.lineTo(x, y + r * 1.15); g.lineTo(x - r, y); g.closePath(); }
    else if (kind === 'wide') g.rect(x - r * 1.15, y - r * .65, r * 2.3, r * 1.3);
    else if (kind === 'hex') { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); }
    else if (kind === 'house') { g.moveTo(x - r * .8, y + r * .85); g.lineTo(x - r * .8, y - r * .2); g.lineTo(x, y - r * .95); g.lineTo(x + r * .8, y - r * .2); g.lineTo(x + r * .8, y + r * .85); g.closePath(); }
    else { for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * .55 : r * 1.15; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); }
    g.fill(); g.stroke();
    if (kind === 'ring') { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r * .45, 0, 7); g.fill(); g.stroke(); }
    return cv;
  }
  const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit, SV = 'http://www.w3.org/2000/svg';
    let k = null, r = null, sel = -1, rep = null, deckView = null, prev = null;
    const how = A.ui.howTo(el, { title: 'Card Climb', key: 'card-climb', steps: ['Each turn you get 3 energy and 5 cards. Tap a card to play it. Attacks that need a target ask you to tap an enemy.', 'The red text under each enemy shows what it will do next. Block absorbs damage and goes away each turn.', 'Press End turn when you are done. After each fight, add a card to your deck, or skip it to keep the deck lean.', 'Climb the map through three acts. Rest sites heal or upgrade, shops sell cards and relics, and each act ends with a boss.'] });
    const O = ctx.opts || {};
    const meta = () => ctx.save.get('meta', { runs: 0, wins: 0, bestAct: 0, decks: {} });
    const store = () => ctx.save.set('run', r);

    function stop(){
      if (rep) rep.close(); rep = null;
      if (deckView) deckView.remove(); deckView = null;
      if (k) k.destroy(); k = null;
    }
    function frame(){
      stop(); el.textContent = '';
      k = kit.frame(el); k.root.classList.add('g-card-climb');
      return k;
    }
    function menu(){
      frame(); r = null;
      const m = meta();
      k.stats([['Runs', m.runs], ['Wins', m.wins], ['Best act', m.bestAct || '-']]);
      const box = h('div', 'cc-menu');
      const saved = ctx.save.get('run', null);
      if (saved && !saved.over) {
        const b = h('button', 'cc-box'); b.type = 'button'; b.append(shapeIcon(DECKS[saved.deck].shape, DECKS[saved.deck].color, 44));
        const t = h('div'); t.append(h('b', '', 'Continue run'), h('span', '', DECKS[saved.deck].name + ', act ' + saved.act + ', ' + saved.hp + ' health, seed ' + saved.seed));
        b.append(t); b.onclick = () => { ctx.sfx('tap'); r = saved; route(); }; box.append(b);
      }
      box.append(h('div', 'cc-sub', 'Pick a starting deck'));
      const inp = h('input'); inp.type = 'text'; inp.maxLength = 16; inp.placeholder = 'random'; inp.value = ctx.save.get('seed', '');
      for (const [id, d] of Object.entries(DECKS)) {
        if (DECKS[O.deck] && O.deck !== id) continue;
        const b = h('button', 'cc-box'); b.type = 'button'; b.append(shapeIcon(d.shape, d.color, 44));
        const t = h('div'); const w = (m.decks[id] || 0);
        t.append(h('b', '', d.name), h('span', '', d.info + ' ' + d.hp + ' health.' + (w ? ' Wins: ' + w : '')));
        b.append(t);
        b.onclick = () => { ctx.sfx('tap'); const sd = inp.value.trim() || String(Math.floor(Math.random() * 1e6)); ctx.save.set('seed', inp.value.trim()); r = newRun(sd, id, O); store(); route(); };
        box.append(b);
      }
      const sr = h('div', 'cc-seed'); sr.append(h('span', '', 'Seed'), inp); box.append(sr);
      box.append(h('div', 'cc-sub', 'The same seed gives the same map. 64 cards, 16 relics, 15 enemies, 3 bosses.'));
      k.stage.append(box);
      k.buttons([{ label: 'How to play', onClick: () => how.show() }]);
      how.show();
    }
    function top(){
      k.stats([['Health', r.hp + '/' + r.mx], ['Gold', r.gold], ['Act', r.act + '/3']]);
      const rl = h('div', 'cc-relics');
      for (const id of r.relics) { const b = h('button', 'cc-rl', RELICS[id].name[0]); b.type = 'button'; b.title = RELICS[id].name + ': ' + RELICS[id].info; b.onclick = () => { ctx.sfx('tap'); k.note(RELICS[id].name + ': ' + RELICS[id].info); }; rl.append(b); }
      k.root.insertBefore(rl, k.stage);
    }
    function route(){
      if (r.over) return finish();
      if (r.phase === 'map') mapScreen();
      else if (r.phase === 'combat') combat(true);
      else if (r.phase === 'reward') rewardScreen();
      else if (r.phase === 'rest') restScreen();
      else if (r.phase === 'shop') shopScreen();
      else if (r.phase === 'event') eventScreen();
      else menu();
    }

    /* map */
    const NODE = { f: ['F', '#fff'], e: ['E', '#c4503e'], r: ['R', '#4d8a5c'], s: ['S', '#e3b23c'], q: ['?', '#3b6ea8'], t: ['T', '#d67d2c'], b: ['B', '#1a1a1a'] };
    function mapScreen(){
      frame(); top(); k.note('Act ' + r.act + ': choose where to go next');
      const W = 300, rowH = 62, H = (ROWS + 1) * rowH + 24;
      const svg = document.createElementNS(SV, 'svg'); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('class', 'cc-map');
      const pos = (row, n) => [30 + n.x * 80, H - 30 - row * rowH];
      const avail = nextNodes(r);
      const mk = (name, attrs, parent) => { const n = document.createElementNS(SV, name); for (const a in attrs) n.setAttribute(a, attrs[a]); (parent || svg).append(n); return n; };
      r.map.forEach((row, ri) => row.forEach(n => n.to.forEach(j => { const a = pos(ri, n), b = pos(ri + 1, r.map[ri + 1][j]); const on = r.at && r.at.r === ri && r.map[ri][r.at.i] === n; mk('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: '#1a1a1a', 'stroke-width': on ? 3 : 1.5, 'stroke-dasharray': on ? '' : '4 4', opacity: on ? 1 : .45 }); })));
      r.map.forEach((row, ri) => row.forEach((n, i) => {
        const [x, y] = pos(ri, n), can = avail.some(a => a.r === ri && a.i === i), here = r.at && r.at.r === ri && r.at.i === i, done = (r.at && ri < r.at.r) || here;
        const g = mk('g', { class: can ? 'go' : '' });
        const [letter, col] = NODE[n.t];
        mk('circle', { cx: x, cy: y, r: n.t === 'b' ? 24 : 17, fill: done ? '#ddd6c5' : col, stroke: '#1a1a1a', 'stroke-width': can ? 4 : 2, opacity: can || done ? 1 : .55 }, g);
        const t = mk('text', { x, y: y + 5, 'text-anchor': 'middle', 'font-family': 'Georgia,serif', 'font-weight': 700, 'font-size': n.t === 'b' ? 18 : 15, fill: n.t === 'f' || done ? '#1a1a1a' : '#fff' }, g); t.textContent = letter;
        if (can) { g.addEventListener('click', () => { ctx.sfx('tap'); choose(r, ri, i); store(); route(); }); mk('circle', { cx: x, cy: y, r: 25, fill: 'none', stroke: '#1a1a1a', 'stroke-width': 1.5, 'stroke-dasharray': '3 3' }, g); }
      }));
      k.stage.append(svg);
      k.stage.append(h('div', 'cc-sub', 'F fight   E elite   R rest   S shop   ? event   T treasure   B boss'));
      k.buttons([{ label: 'Deck', onClick: showDeck }, { label: 'Menu', onClick: menu }]);
      const cur = svg.querySelector('g.go'); if (cur) setTimeout(() => cur.scrollIntoView && cur.scrollIntoView({ block: 'center' }), 30);
    }

    /* cards */
    function cardEl(id, opts){
      const d = defOf(id), b = h('button', 'cc-card ' + d.type + (d.plus ? ' plus' : '') + (opts && opts.big ? ' big' : '')); b.type = 'button';
      b.append(h('span', 'cc-cost', d.cost < 0 ? 'X' : String(d.cost)), h('div', 'cc-nm', d.name), h('div', 'cc-ty', TYPE[d.type]), h('div', 'cc-tx', cardText(d)));
      return b;
    }
    function showDeck(){
      if (deckView) { deckView.remove(); deckView = null; return; }
      deckView = h('div'); deckView.style.cssText = 'position:absolute;inset:0;background:#faf8f3;z-index:5;overflow:auto;padding:10px;display:flex;flex-direction:column;gap:8px';
      deckView.append(h('div', 'cc-h', 'Your deck: ' + r.cards.length + ' cards'));
      const row = h('div', 'cc-row');
      for (const id of r.cards.slice().sort((a, b) => defOf(a).type.localeCompare(defOf(b).type) || a.localeCompare(b))) { const c = cardEl(id, { big: 1 }); c.disabled = true; row.append(c); }
      deckView.append(row);
      const cl = h('button', 'kit-btn primary', 'Close'); cl.type = 'button'; cl.style.alignSelf = 'center'; cl.onclick = () => { deckView.remove(); deckView = null; }; deckView.append(cl);
      k.root.append(deckView);
    }
    function pickCard(title, filter, done){
      frame(); top(); k.note(title);
      const row = h('div', 'cc-row'); row.style.paddingTop = '6px';
      r.cards.forEach((id, i) => { if (!filter(id)) return; const c = cardEl(id, { big: 1 }); c.onclick = () => { ctx.sfx('tap'); done(i); }; row.append(c); });
      k.stage.append(row); k.buttons([{ label: 'Back', onClick: route }]);
    }

    /* combat */
    function pop(parent, text, color){ const p = h('div', 'cc-pop', text); p.style.color = color; p.style.left = '40%'; p.style.top = '4px'; parent.append(p); setTimeout(() => p.remove(), 750); }
    function combat(fresh){
      if (fresh || !k || !k.root.classList.contains('cc-combat')) { frame(); k.root.classList.add('cc-combat'); prev = null; sel = -1; }
      else { k.stage.textContent = ''; const old = k.root.querySelector('.cc-relics'); if (old) old.remove(); }
      top();
      const c = r.c, targeting = sel >= 0 && c.hand[sel] && needsTarget(defOf(c.hand[sel]));
      const foes = h('div', 'cc-foes');
      c.en.forEach((e, i) => {
        const f = FOES[e.t], b = h('button', 'cc-foe' + (e.dead ? ' dead' : '') + (targeting && !e.dead ? ' pick' : '')); b.type = 'button';
        b.append(shapeIcon(f.shape, f.color, 46), h('b', '', f.name));
        const bar = h('div', 'cc-bar'); const fill = h('i'); fill.style.width = (100 * e.hp / e.mx) + '%'; bar.append(fill);
        const hp = h('div', 'cc-hp', e.hp + '/' + e.mx); if (e.blk) hp.append(h('span', 'cc-blk', String(e.blk)));
        b.append(bar, hp);
        const st = h('div', 'cc-st'); for (const sk of ['str', 'weak', 'vul', 'psn']) if (e.st[sk]) st.append(h('span', 'cc-chip', { str: 'Str ', weak: 'Weak ', vul: 'Vuln ', psn: 'Poison ' }[sk] + e.st[sk])); b.append(st);
        b.append(h('div', 'cc-it', e.dead ? '' : O.intents === false ? '?' : intentText(r, e)));
        b.onclick = () => { if (e.dead || sel < 0 || !needsTarget(defOf(c.hand[sel]))) return; playCard(sel, i); };
        if (prev && prev.foes[i] != null && prev.foes[i] > e.hp) { b.classList.add('hit'); pop(b, '-' + (prev.foes[i] - e.hp), C.ink); }
        foes.append(b);
      });
      k.stage.append(foes);
      k.stage.append(h('div', 'cc-mid', c.over ? '' : targeting ? 'Choose a target for ' + defOf(c.hand[sel]).name : 'Turn ' + c.turn + '   Draw pile ' + c.draw.length + '   Discard ' + c.disc.length + (O.intents === false ? '' : '   Incoming damage ' + incoming(r))));
      const me = h('div', 'cc-me');
      me.append(h('div', 'cc-en', c.energy + '/' + energyMax(r)));
      const mb = h('div'); mb.style.flex = '1';
      const bar = h('div', 'cc-bar'); const fill = h('i'); fill.style.width = Math.max(0, 100 * r.hp / r.mx) + '%'; bar.append(fill);
      const line = h('div', 'cc-hp', 'Health ' + Math.max(0, r.hp) + '/' + r.mx); if (c.blk) line.append(h('span', 'cc-blk', 'Block ' + c.blk));
      const st = h('div', 'cc-st'); st.style.justifyContent = 'flex-start';
      for (const sk of ['str', 'weak', 'vul', 'psn']) if (c.st[sk]) st.append(h('span', 'cc-chip', { str: 'Str ', weak: 'Weak ', vul: 'Vuln ', psn: 'Poison ' }[sk] + c.st[sk]));
      const pwn = { plate: 'Aegis', strT: 'Fury', draw: 'Draw+', thorn: 'Thorns', venom: 'Venom', keep: 'Bastion', selfT: 'Burn' };
      for (const pk in c.pw) st.append(h('span', 'cc-chip', pwn[pk] + (c.pw[pk] > 1 ? ' ' + c.pw[pk] : '')));
      mb.append(bar, line, st); me.append(mb);
      if (prev && prev.hp > r.hp) { me.classList.add('hit'); pop(me, '-' + (prev.hp - r.hp), C.red); }
      k.stage.append(me);
      const hand = h('div', 'cc-hand');
      c.hand.forEach((id, i) => {
        const b = cardEl(id);
        if (!canPlay(r, i)) b.classList.add('off'); if (i === sel) b.classList.add('sel');
        b.onclick = () => tapCard(i);
        hand.append(b);
      });
      k.stage.append(hand);
      k.buttons([{ label: 'End turn', primary: true, onClick: end, disabled: !!c.over }, { label: 'Deck', onClick: showDeck }, { label: 'Menu', onClick: menu }]);
      k.note(c.kind === 'b' ? FOES[c.en[0].t].name + ', the act boss' : c.kind === 'e' ? 'Elite fight' : '');
      prev = { hp: r.hp, foes: c.en.map(e => e.hp) };
      if (c.over) setTimeout(() => { if (r && r.c === c && k) { store(); route(); } }, 650);
    }
    function tapCard(i){
      const c = r.c;
      if (c.over) return;
      if (!canPlay(r, i)) { ctx.sfx('bad'); return; }
      if (needsTarget(defOf(c.hand[i])) && alive(c).length > 1) { sel = sel === i ? -1 : i; ctx.sfx('tap'); combat(); return; }
      playCard(i, null);
    }
    function playCard(i, ti){
      const d = defOf(r.c.hand[i]);
      if (!play(r, i, ti)) { ctx.sfx('bad'); return; }
      ctx.sfx(d.type === 'a' ? 'pop' : d.type === 'p' ? 'good' : 'place');
      sel = -1; store(); if (r.over) { route(); return; } combat();
    }
    function end(){
      if (!r.c || r.c.over) return;
      ctx.sfx('whoosh'); sel = -1; endTurn(r); store();
      if (r.over) { route(); return; }
      combat();
    }

    /* after the fight */
    function rewardScreen(){
      frame(); top(); const rw = r.reward;
      const box = h('div', 'cc-menu');
      box.append(h('div', 'cc-h', rw.kind === 'b' ? 'Boss defeated' : rw.kind === 't' ? 'Treasure' : 'Victory'), h('div', 'cc-sub', rw.gold ? '+' + rw.gold + ' gold' : ''));
      if (rw.relics.length) {
        box.append(h('div', 'cc-sub', rw.kind === 'b' ? 'Choose a boss relic' : 'Take a relic'));
        for (const id of rw.relics) { const b = h('button', 'cc-box'); b.type = 'button'; const t = h('div'); t.append(h('b', '', RELICS[id].name), h('span', '', RELICS[id].info)); b.append(t); b.onclick = () => { takeRelic(r, id); ctx.sfx('good'); store(); rewardScreen(); }; box.append(b); }
      }
      if (rw.cards) {
        box.append(h('div', 'cc-sub', 'Add a card to your deck, or skip'));
        const row = h('div', 'cc-row');
        for (const id of rw.cards) { const c = cardEl(id, { big: 1 }); c.onclick = () => { takeCard(r, id); ctx.sfx('deal'); store(); rewardScreen(); }; row.append(c); }
        box.append(row);
      }
      k.stage.append(box);
      const more = rw.cards || rw.relics.length;
      k.buttons([{ label: more ? 'Skip and continue' : 'Continue', primary: !more, onClick: () => { leave(r); store(); route(); } }, { label: 'Deck', onClick: showDeck }]);
    }
    function restScreen(){
      frame(); top(); k.note('A quiet place to rest');
      const box = h('div', 'cc-menu'); box.append(h('div', 'cc-h', 'Rest site'));
      const gain = Math.min(r.mx - r.hp, Math.round(r.mx * .32));
      const a = h('button', 'cc-box'); a.type = 'button'; const ta = h('div'); ta.append(h('b', '', 'Rest'), h('span', '', 'Heal ' + gain + ' health.')); a.append(ta); a.onclick = () => { rest(r, 'heal'); ctx.sfx('good'); store(); route(); };
      const b = h('button', 'cc-box'); b.type = 'button'; const tb = h('div'); tb.append(h('b', '', 'Upgrade a card'), h('span', '', 'Pick one to make stronger.')); b.append(tb);
      b.onclick = () => pickCard('Choose a card to upgrade', id => !id.endsWith('+') && id !== 'weight', i => { rest(r, 'up', i); ctx.sfx('good'); store(); route(); });
      box.append(a, b); k.stage.append(box); k.buttons([{ label: 'Deck', onClick: showDeck }]);
    }
    function shopScreen(){
      frame(); top(); const sh = r.shop;
      const box = h('div', 'cc-menu'); box.append(h('div', 'cc-h', 'Shop'), h('div', 'cc-sub', 'You have ' + r.gold + ' gold'));
      const row = h('div', 'cc-row');
      sh.cards.forEach((c, i) => {
        const w = h('div', 'cc-buy'); const ce = cardEl(c.id, { big: 1 }); ce.disabled = true; const bb = h('button', 'kit-btn', c.price + ' gold'); bb.type = 'button'; bb.disabled = r.gold < c.price;
        bb.onclick = () => { if (buy(r, 'card', i)) { ctx.sfx('good'); store(); shopScreen(); } }; w.append(ce, bb); row.append(w);
      });
      box.append(row);
      if (sh.relic) { const b = h('button', 'cc-box'); b.type = 'button'; b.disabled = r.gold < sh.relic.price; const t = h('div'); t.append(h('b', '', RELICS[sh.relic.id].name + ' - ' + sh.relic.price + ' gold'), h('span', '', RELICS[sh.relic.id].info)); b.append(t); b.onclick = () => { if (buy(r, 'relic')) { ctx.sfx('good'); store(); shopScreen(); } }; box.append(b); }
      const cost = sh.remove + sh.removed * 25, rm = h('button', 'cc-box'); rm.type = 'button'; rm.disabled = r.gold < cost || r.cards.length <= 5;
      const trm = h('div'); trm.append(h('b', '', 'Remove a card - ' + cost + ' gold'), h('span', '', 'Thin the deck so good cards come up more often.')); rm.append(trm);
      rm.onclick = () => pickCard('Choose a card to remove', () => true, i => { if (buy(r, 'remove', i)) { ctx.sfx('good'); store(); shopScreen(); } });
      box.append(rm); k.stage.append(box);
      k.buttons([{ label: 'Leave shop', primary: true, onClick: () => { leave(r); store(); route(); } }, { label: 'Deck', onClick: showDeck }]);
    }
    function eventScreen(){
      frame(); top(); const ev = EVENTS[r.ev.id];
      const box = h('div', 'cc-menu'); box.append(h('div', 'cc-h', ev.name), h('div', 'cc-sub', ev.text));
      ev.opts.forEach((o, i) => { const b = h('button', 'cc-box'); b.type = 'button'; b.disabled = !!(o[1].gold && o[1].gold < 0 && r.gold + o[1].gold < 0); b.append(h('b', '', o[0])); b.onclick = () => { if (event(r, i)) { ctx.sfx('good'); store(); route(); } }; box.append(b); });
      k.stage.append(box); k.buttons([{ label: 'Deck', onClick: showDeck }]);
    }
    function finish(){
      const won = r.over === 2, m = meta();
      m.runs++; if (won) { m.wins++; m.decks[r.deck] = (m.decks[r.deck] || 0) + 1; } m.bestAct = Math.max(m.bestAct, won ? 3 : r.act);
      ctx.save.set('meta', m); ctx.save.set('run', null);
      if (won && ctx.best && (ctx.best.get() || 0) < m.wins) ctx.best.set(m.wins);
      ctx.sfx(won ? 'win' : 'lose');
      frame(); top();
      const box = h('div', 'cc-menu'); box.append(h('div', 'cc-h', won ? 'You beat the Hollow King' : 'Defeated in act ' + r.act), h('div', 'cc-sub', DECKS[r.deck].name + ', seed ' + r.seed));
      k.stage.append(box);
      rep = A.ui.report(el, { title: won ? 'Climb complete' : 'Run over', sub: DECKS[r.deck].name + ', ' + r.stats.fights + ' fights', series: [{ name: 'Health along the map', color: C.red, data: r.hist.map(x => Math.max(0, x)) }], xLabel: 'map step', yLabel: 'health', stats: [['Fights won', r.stats.fights], ['Elites', r.stats.elites], ['Bosses', r.stats.bosses], ['Cards', r.cards.length], ['Relics', r.relics.length], ['Seed', r.seed]], buttons: [{ label: 'New run', primary: true, onClick: menu }] });
      k.buttons([]);
    }
    menu();
    return { destroy(){ stop(); how.close(); el.textContent = ''; } };
  }

  function cover(){
    let s = '<rect width="512" height="512" fill="#ece7da"/>';
    const card = (x, y, rot, col, sh) => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-84" y="-122" width="168" height="244" rx="12" fill="#fff" stroke="#1a1a1a" stroke-width="8"/><rect x="-84" y="-122" width="168" height="38" rx="12" fill="${col}" stroke="#1a1a1a" stroke-width="8"/><circle cx="-72" cy="-110" r="22" fill="#e3b23c" stroke="#1a1a1a" stroke-width="6"/>${sh}<path d="M-56 70H56M-56 92H30" stroke="#1a1a1a" stroke-width="7" stroke-linecap="round"/></g>`;
    s += card(150, 270, -16, '#4d8a5c', '<circle cx="0" cy="-10" r="40" fill="#4d8a5c" stroke="#1a1a1a" stroke-width="8"/>');
    s += card(360, 270, 14, '#3b6ea8', '<rect x="-38" y="-48" width="76" height="76" fill="#3b6ea8" stroke="#1a1a1a" stroke-width="8"/>');
    s += card(256, 250, 0, '#c4503e', '<path d="M0 -58L50 28H-50Z" fill="#c4503e" stroke="#1a1a1a" stroke-width="8" stroke-linejoin="round"/>');
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + s + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade) { if (window.Arcade.css) window.Arcade.css(CSS); if (window.Arcade.kit && window.Arcade.kit.paper) window.Arcade.kit.paper.add('card-climb'); }
  Arcade.register({
    id: 'card-climb', title: 'Card Climb', tagline: 'Build a deck. Climb the map.', cat: 'cards',
    how: 'Fight with cards through a branching map of three acts. Pick one of three starting decks, add cards and relics after each fight, rest or upgrade at camps, and beat a boss at the end of every act. Your run saves, and a seed gives the same map every time.',
    colors: ['#76589e', '#2a1d3d'], kind: 'solo', modes: [],
    options: [
      { id: 'deck', label: 'Starting deck', hint: 'Pick one now, or choose at the start of each run', type: 'select', choices: [{ v: 'ask', label: 'Choose each run' }, { v: 'iron', label: 'Ironbound' }, { v: 'ember', label: 'Emberkin' }, { v: 'tide', label: 'Tidecaller' }], default: 'ask' },
      { id: 'health', label: 'Starting health', hint: 'Applies to new runs', type: 'select', choices: [{ v: 'frail', label: 'Low (80%)' }, { v: 'normal', label: 'Normal' }, { v: 'sturdy', label: 'High (125%)' }], default: 'normal' },
      { id: 'gold', label: 'Starting gold', hint: 'Applies to new runs', type: 'select', choices: [{ v: 30, label: '30' }, { v: 60, label: '60' }, { v: 120, label: '120' }], default: 60 },
      { id: 'intents', label: 'Show enemy plans', hint: 'Off hides what each enemy will do next', type: 'toggle', default: true }
    ],
    cover, mount,
    sim: { CARDS, DECKS, RELICS, FOES, FIGHTS, EVENTS, ROWS, defOf, cardText, newRun, nextNodes, choose, play, endTurn, canPlay, takeCard, takeRelic, leave, rest, buy, event, intentText, incoming, alive, needsTarget, has }
  });
})();
