/* Gear Works: an idle workshop. Craft by hand, buy machines, fill orders, research new kit, tune the gears, then Recalibrate for permanent Blueprints.
   Save format v2: key 'gw' (same as v1). migrate() pads old saves with defaults, nothing is lost. The sim section is pure (no DOM, no clock) so tests play hours in a second. */
(function(){
  'use strict';
  const INK = '#1a1a1a', PAPER = '#faf8f3', Y = '#e3b23c', B = '#3b6ea8', Gn = '#4d8a5c', R = '#c4503e', O = '#d67d2c', T = '#2f8c88', GR = '#bdb6a5';
  const COL = [GR, B, Gn, Y, R, T, O, B, Gn, R, '#c9962e', T, O, B, Gn];
  const GROW = 1.15, OD_LEN = 20, OD_CD = 240, OD_MULT = 3, GB_MULT = 7, SAVE_KEY = 'gw', VER = 2, PG_MIN = 5e10, PG_DIV = 1e7;
  const MAC = [
    { n: 'Hand Press', cost: 15, rate: .1, d: 'A lever and a lot of hope.' }, { n: 'Belt Line', cost: 120, rate: 1, d: 'Moves things from here to there.' }, { n: 'Lathe', cost: 1300, rate: 8, d: 'Spins until it is round.' }, { n: 'Stamper', cost: 14000, rate: 47, d: 'Ka-chunk, ka-chunk, ka-chunk.' },
    { n: 'Furnace', cost: 160000, rate: 260, d: 'Warm. Very warm.' }, { n: 'Assembler', cost: 1.8e6, rate: 1500, d: 'Has two arms and no complaints.' }, { n: 'Turbine', cost: 2.2e7, rate: 9000, d: 'Loud, fast, a bit proud.' }, { n: 'Foundry', cost: 3e8, rate: 55000, d: 'Pours liquid metal into shapes.' },
    { n: 'Reactor', cost: 4.5e9, rate: 3.6e5, d: 'Do not lean on it.' }, { n: 'Core', cost: 7e10, rate: 2.5e6, d: 'Gears that make gears.' },
    { n: 'Smelter', cost: 3e5, rate: .6, o: 'br', rq: 'smelt', d: 'Melts scrap into brass.' }, { n: 'Coiler', cost: 4e7, rate: .35, o: 'sp', rq: 'coil', d: 'Winds springs. Boing.' },
    { n: 'Clock Mill', cost: 1e12, rate: 2e7, rc: 150, rr: 'br', rq: 'clock', d: 'Time is money, so it makes both.' }, { n: 'Tick Engine', cost: 1.6e13, rate: 1.6e8, rc: 250, rr: 'sp', rq: 'tick', d: 'Never skips a beat.' },
    { n: 'Orrery', cost: 2.5e14, rate: 1.3e9, rc: 1500, rr: 'br', rq: 'orrery', d: 'A tiny sky that pays rent.' }
  ];
  const NM = MAC.length;
  const MILE = [10, 25, 50, 100, 150, 200, 250, 300, 400, 500, 600, 800, 1000, 1500, 2000];
  const mile = n => { let m = 1; for (const t of MILE) if (n >= t) m *= 2; return m; };
  const nextMile = n => MILE.find(t => t > n) || 0;
  const TUNE = [{ own: 5, cost: 80, mult: 2, n: 'Oil' }, { own: 25, cost: 4000, mult: 2, n: 'Overclock' }, { own: 75, cost: 200000, mult: 3, n: 'Retool' }];
  const tuneCost = (i, lv) => MAC[i].cost * TUNE[lv].cost / 15 * (lv ? 1 : .8);
  const ALL = [
    { n: 'Lubricant', cost: 2e3, mult: 1.25 }, { n: 'Better Steel', cost: 5e4, mult: 1.25 }, { n: 'Night Lamps', cost: 1e6, mult: 1.5 }, { n: 'Control Room', cost: 2e7, mult: 1.5 },
    { n: 'Power Grid', cost: 4e8, mult: 2 }, { n: 'Robot Arms', cost: 8e9, mult: 2 }, { n: 'Smart Belts', cost: 2e11, mult: 2 }, { n: 'Clean Room', cost: 5e12, mult: 2.5 }, { n: 'Fusion Feed', cost: 1e14, mult: 3 },
    { n: 'Brass Fittings', cost: 2e15, mult: 2 }, { n: 'Spring Steel', cost: 4e16, mult: 2 }, { n: 'Master Clock', cost: 1e18, mult: 3 }, { n: 'Overtime', cost: 5e19, mult: 3 }, { n: 'Perpetual Motion', cost: 1e22, mult: 4 }, { n: 'Gear of Gears', cost: 5e24, mult: 5 }
  ];
  const SHOP = [
    { id: 'warm', n: 'Warm Start', info: 'Begin each run with extra cogs', max: 5, cost: l => 2 * Math.pow(2.2, l), eff: l => l ? [0, 200, 5000, 1e5, 2e6, 5e7][l] : 0 },
    { id: 'disc', n: 'Bulk Order', info: 'Machines cost 4% less per level', max: 8, cost: l => 3 * Math.pow(2, l), eff: l => 1 - .04 * l },
    { id: 'night', n: 'Night Shift', info: 'Better offline output and cap', max: 6, cost: l => 2 * Math.pow(2.4, l), eff: l => .4 + .1 * l },
    { id: 'auto', n: 'Auto Feeder', info: 'Auto-buys 2 more kinds per level', max: 5, cost: l => 6 * Math.pow(2.6, l), eff: l => l * 2 },
    { id: 'crank', n: 'Strong Crank', info: 'Hand crafting gives more per tap', max: 6, cost: l => 1 * Math.pow(2.2, l), eff: l => 1 + l },
    { id: 'clerk', n: 'Order Clerk', info: 'Orders pay 15% more per level', max: 5, cost: l => 20 * Math.pow(2.1, l) },
    { id: 'lucky', n: 'Lucky Charm', info: 'Golden gears: sooner, longer', max: 5, cost: l => 20 * Math.pow(2.2, l) },
    { id: 'tuner', n: 'Tuning Fork', info: 'Tune ready 12% sooner', max: 5, cost: l => 25 * Math.pow(2.2, l) },
    { id: 'combo', n: 'Combo Master', info: 'Bigger combo cap and window', max: 5, cost: l => 20 * Math.pow(2.3, l) },
    { id: 'steam', n: 'Steam Boost', info: 'Brass and springs +25% per level', max: 5, cost: l => 30 * Math.pow(2.2, l) },
    { id: 'spark', n: 'Spark Plugs', info: 'Overdrive +4s, cools faster', max: 5, cost: l => 25 * Math.pow(2.3, l) },
    { id: 'bright', n: 'Bright Ideas', info: 'Research 6% cheaper per level', max: 5, cost: l => 30 * Math.pow(2.4, l) },
    { id: 'core', n: 'Heavy Core', info: 'All output +10% per level', max: 6, cost: l => 60 * Math.pow(2.6, l) }
  ];
  // research: permanent. c = cogs, br = brass, sp = springs
  const RS = [
    { id: 'hand', n: 'Hand Tools', d: 'Craft x2, longer combos', c: 4e3 },
    { id: 'orderq', n: 'Order Desk', d: 'One more order slot', c: 2e4 },
    { id: 'smelt', n: 'Smelting', d: 'Unlocks the Smelter (brass)', c: 2e5 },
    { id: 'autob', n: 'Auto-Buy I', d: 'Auto-buys 4 cheapest machines', c: 1.5e6, req: ['hand'] },
    { id: 'tuneR', n: 'Tuning Fork', d: 'Tune the Gears twice as often', c: 3e6, req: ['hand'] },
    { id: 'ordr', n: 'Courier Bikes', d: 'Orders pay 25% more', c: 5e6, req: ['orderq'] },
    { id: 'coil', n: 'Coil Winding', d: 'Unlocks the Coiler (springs)', c: 4e7, br: 120, req: ['smelt'] },
    { id: 'alloy', n: 'Alloys', d: 'Brass and springs x2', c: 1.2e8, br: 300, req: ['smelt'] },
    { id: 'gold', n: 'Lucky Horseshoe', d: 'Golden gears show up more', c: 2e8, br: 400, req: ['hand'] },
    { id: 'night', n: 'Night Ledger', d: 'Away: more output, +4h cap', c: 5e8, br: 600, req: ['smelt'] },
    { id: 'autot', n: 'Auto-Tune', d: 'Buys tune-ups for you', c: 2e9, br: 1500, req: ['autob'] },
    { id: 'autoo', n: 'Auto-Deliver', d: 'Fills orders for you', c: 4e9, br: 2000, sp: 400, req: ['ordr', 'coil'] },
    { id: 'od2', n: 'Overdrive Mk2', d: 'Overdrive 30s, cools in 150s', c: 8e9, br: 2500, sp: 600, req: ['tuneR', 'coil'] },
    { id: 'autob2', n: 'Auto-Buy II', d: 'Auto-buys 6 more machines', c: 3e10, br: 5000, sp: 1500, req: ['autob', 'coil'] },
    { id: 'clock', n: 'Clockwork', d: 'Unlocks the Clock Mill', c: 1e11, br: 8000, sp: 3000, req: ['autob2'] },
    { id: 'tick', n: 'Tick Engines', d: 'Unlocks the Tick Engine', c: 2e12, br: 4e4, sp: 1.5e4, req: ['clock'] },
    { id: 'orrery', n: 'Orrery Plans', d: 'Unlocks the Orrery', c: 3e13, br: 2.5e5, sp: 8e4, req: ['tick', 'alloy'] }
  ];
  const shopLv = (s, id) => s.sh[id] || 0;
  const has = (s, id) => !!s.rs[id];
  const owned = s => s.m.reduce((a, b) => a + b, 0), kinds = s => s.m.filter(n => n > 0).length, rsN = s => Object.keys(s.rs).length, perks = s => Object.keys(s.sh).reduce((a, k) => a + (s.sh[k] || 0), 0);
  const ACH = [
    ['tap1', 'First Spark', 'Craft by hand once', s => s.taps >= 1], ['tap100', 'Hand Crafter', 'Craft 100 times', s => s.taps >= 100], ['tap1k', 'Sore Thumb', 'Craft 1,000 times', s => s.taps >= 1000], ['tap5k', 'Thumb of Steel', 'Craft 5,000 times', s => s.taps >= 5000],
    ['cmb10', 'On a Roll', 'Reach a combo of 10', s => s.cmax >= 10], ['cmb25', 'Unstoppable', 'Reach a combo of 25', s => s.cmax >= 25],
    ['own10', 'Small Shop', 'Own 10 machines', s => owned(s) >= 10], ['own100', 'Busy Floor', 'Own 100 machines', s => owned(s) >= 100], ['own500', 'Machine Hall', 'Own 500 machines', s => owned(s) >= 500],
    ['kind5', 'Variety Pack', 'Own 5 kinds of machine', s => kinds(s) >= 5], ['kind10', 'Full Floor', 'Own 10 kinds', s => kinds(s) >= 10], ['kind15', 'One of Each', 'Own all 15 kinds', s => kinds(s) >= 15],
    ['c1k', 'Pocket Change', 'Make 1,000 cogs in total', s => s.tot >= 1e3], ['c1m', 'Cog Millionaire', 'Make 1 million cogs', s => s.tot >= 1e6], ['c1b', 'Billion Dollar Shop', 'Make 1 billion cogs', s => s.tot >= 1e9], ['c1t', 'Sprocket Tycoon', 'Make 1 trillion cogs', s => s.tot >= 1e12], ['c1q', 'Past Counting', 'Make 1 quadrillion cogs', s => s.tot >= 1e15],
    ['ord1', 'Open for Business', 'Fill an order', s => s.ordN >= 1], ['ord10', 'Regular Supplier', 'Fill 10 orders', s => s.ordN >= 10], ['ord50', 'Trusted Name', 'Fill 50 orders', s => s.ordN >= 50],
    ['res1', 'Back to School', 'Finish a research', s => rsN(s) >= 1], ['res8', 'Lab Coat', 'Finish 8 researches', s => rsN(s) >= 8], ['res17', 'Know It All', 'Finish all research', s => rsN(s) >= RS.length],
    ['tune1', 'Tuned Up', 'Play Tune the Gears', s => s.tn >= 1], ['perf1', 'Perfect Pitch', 'Hit a perfect tune', s => s.pf >= 1], ['perf5', 'Golden Ear', 'Hit 5 perfect tunes', s => s.pf >= 5],
    ['gold1', 'Shiny', 'Catch a golden gear', s => s.goldN >= 1], ['gold10', 'Gold Digger', 'Catch 10 golden gears', s => s.goldN >= 10], ['fix1', 'Handy', 'Fix a breakdown', s => s.fix >= 1], ['fix10', 'Fix-It Shop', 'Fix 10 breakdowns', s => s.fix >= 10],
    ['pres1', 'Fresh Start', 'Recalibrate once', s => s.prest >= 1], ['pres5', 'Old Hand', 'Recalibrate 5 times', s => s.prest >= 5], ['mile100', 'Hundred Club', 'Own 100 of one machine', s => Math.max(...s.m) >= 100], ['perk5', 'Shopper', 'Buy 5 perk levels', s => perks(s) >= 5]
  ].map(a => ({ id: a[0], n: a[1], d: a[2], f: a[3] }));
  const WHO = ['The Tiny Bakery', 'Clock Society', 'A Very Slow Train', 'The Toy Museum', 'Windmill No. 4', 'Night Ferry', 'The Cheese Elevator', 'Puppet Theater', 'The Lighthouse', 'Pigeon Post', 'Lost and Found', 'The Moon Base'];
  const WHAT = ['gears for a music box', 'wheels for a small train', 'a clock that is always late', 'teeth for a giant zipper', 'a hundred tiny hinges', 'springs for a bouncy chair', 'cogs for a very tall door', 'bolts, no questions', 'parts for a robot hat', 'a rush on sprockets', 'one (1) perfect gear', 'gizmos for a gadget'];
  const NOTES = ['Out of tea.', 'Oil is not a snack.', 'Wrench: still lost.', 'Mind the gap.', 'Be kind to gears.', 'Lunch at never.', 'It is not a bug. It is a gear.', 'Please do not lick the lathe.', 'Back in 5 clanks.', 'Ask nicely. Then ask the wrench.'];

  /* ---------- pure rules ---------- */
  const zeros = () => new Array(NM).fill(0);
  function fresh(){ return { v: VER, c: 0, br: 0, sp: 0, run: 0, tot: 0, m: zeros(), mu: zeros(), up: 0, bp: 0, bpAll: 0, sh: {}, od: 0, odcd: 0, prest: 0, taps: 0, t: 0, ts: 0, best: 0, rs: {}, ac: {}, ord: [], ordT: 20, ordN: 0, ordId: 0, ordMiss: 0, combo: 0, comboT: 0, cmax: 0, tcd: 100, tb: 0, tbm: 1, pf: 0, tn: 0, gold: null, goldN: 0, gb: 0, brk: null, fix: 0, evT: 70 }; }
  // old saves (v1: 10 machines, no research or orders) load into the new shape; every old field is kept
  function migrate(raw){
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.m)) return fresh();
    const s = Object.assign(fresh(), raw), pad = a => { const r = zeros(); for (let i = 0; i < NM; i++) r[i] = Math.max(0, +(a || [])[i] || 0); return r; };
    s.m = pad(raw.m); s.mu = pad(raw.mu);
    for (const k of ['c', 'br', 'sp', 'run', 'tot', 'bp', 'bpAll', 'prest', 'taps', 't', 'ts', 'best', 'up', 'od', 'odcd']) if (!isFinite(s[k]) || s[k] < 0) s[k] = 0;
    for (const k of ['sh', 'rs', 'ac']) if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])) s[k] = {};
    if (!Array.isArray(s.ord)) s.ord = []; s.gold = null; s.brk = null;
    if (!(raw.v >= 2)) { s.tcd = 40; s.ordT = 8; s.evT = 45; }
    s.v = VER; checkAch(s); return s;
  }
  const medals = s => Object.keys(s.ac).length;
  const unlocked = (s, i) => !MAC[i].rq || has(s, MAC[i].rq);
  const upMult = s => { let m = 1; ALL.forEach((u, i) => { if (s.up & (1 << i)) m *= u.mult; }); return m; };
  const bpMult = s => 1 + .3 * Math.pow(s.bpAll, .6);
  const boost = s => 1 + (s.od > 0 ? OD_MULT - 1 : 0) + (s.tb > 0 ? s.tbm - 1 : 0) + (s.gb > 0 ? GB_MULT - 1 : 0);
  function machineRate(s, i){ const n = s.m[i]; if (!n || (s.brk && s.brk.i === i)) return 0; let m = 1; for (let k = 0; k < (s.mu[i] || 0); k++) m *= TUNE[k].mult; return MAC[i].rate * n * mile(n) * m; }
  const sideMult = s => (has(s, 'alloy') ? 2 : 1) * (1 + .25 * shopLv(s, 'steam'));
  function rate(s, o){ let t = 0; for (let i = 0; i < NM; i++) if ((MAC[i].o || 'c') === o) t += machineRate(s, i); return o === 'c' ? t * upMult(s) * bpMult(s) * (1 + .01 * medals(s)) * (1 + .1 * shopLv(s, 'core')) : t * sideMult(s); }
  const baseRate = s => rate(s, 'c'), cps = s => baseRate(s) * boost(s);
  const discount = s => SHOP[1].eff(shopLv(s, 'disc'));
  const geo = (base, owned, n, d) => base * Math.pow(GROW, owned) * (Math.pow(GROW, n) - 1) / (GROW - 1) * d;
  const cost = (s, i, n) => Math.ceil(geo(MAC[i].cost, s.m[i], n, discount(s)));
  const cost2 = (s, i, n) => MAC[i].rc ? Math.ceil(geo(MAC[i].rc, s.m[i], n, discount(s))) : 0;
  const canPay = (s, i, n) => cost(s, i, n) <= s.c && cost2(s, i, n) <= (s[MAC[i].rr] || 0);
  function maxBuy(s, i){ if (!unlocked(s, i) || !canPay(s, i, 1)) return 0; let lo = 1, hi = 2000; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (canPay(s, i, mid)) lo = mid; else hi = mid - 1; } return lo; }
  function buy(s, i, n){
    if (!(i >= 0 && i < NM) || !(n >= 1) || !unlocked(s, i)) return 0;
    n = Math.floor(n); if (!canPay(s, i, n)) return 0;
    s.c -= cost(s, i, n); if (MAC[i].rr) s[MAC[i].rr] -= cost2(s, i, n); s.m[i] += n; return n;
  }
  function buyUp(s, k){ const u = ALL[k]; if (!u || (s.up & (1 << k)) || s.c < u.cost) return false; s.c -= u.cost; s.up |= 1 << k; return true; }
  function buyTune(s, i){ const lv = s.mu[i] || 0, t = TUNE[lv]; if (!t || s.m[i] < t.own || s.c < tuneCost(i, lv)) return false; s.c -= tuneCost(i, lv); s.mu[i] = lv + 1; return true; }
  const rsMul = s => 1 - .06 * shopLv(s, 'bright');
  const rsOpen = (s, r) => !s.rs[r.id] && (r.req || []).every(q => s.rs[q]);
  const rsCost = (s, r, k) => Math.ceil((r[k] || 0) * rsMul(s));
  const rsCan = (s, r) => rsOpen(s, r) && s.c >= rsCost(s, r, 'c') && s.br >= rsCost(s, r, 'br') && s.sp >= rsCost(s, r, 'sp');
  function buyRes(s, id){ const r = RS.find(x => x.id === id); if (!r || !rsCan(s, r)) return false; s.c -= rsCost(s, r, 'c'); s.br -= rsCost(s, r, 'br'); s.sp -= rsCost(s, r, 'sp'); s.rs[id] = 1; return true; }
  const comboCap = s => 25 + 5 * shopLv(s, 'combo'), comboWin = s => 1 + (has(s, 'hand') ? .4 : 0) + .15 * shopLv(s, 'combo');
  const tapValue = s => (1 + baseRate(s) * .04) * SHOP[4].eff(shopLv(s, 'crank')) * (has(s, 'hand') ? 2 : 1);
  function tap(s){
    s.combo = s.comboT > 0 ? Math.min(comboCap(s), s.combo + 1) : 1; s.comboT = comboWin(s); s.cmax = Math.max(s.cmax, s.combo);
    const v = tapValue(s) * (1 + .06 * (s.combo - 1)); s.c += v; s.run += v; s.tot += v; s.taps++; return v;
  }
  const odLen = s => (has(s, 'od2') ? 30 : OD_LEN) + 4 * shopLv(s, 'spark'), odCd = s => (has(s, 'od2') ? 150 : OD_CD) * (1 - .12 * shopLv(s, 'spark'));
  function overdrive(s){ if (s.od > 0 || s.odcd > 0) return false; s.od = odLen(s); s.odcd = odCd(s); return true; }
  function autoBuy(s){
    const tiers = SHOP[3].eff(shopLv(s, 'auto')) + (has(s, 'autob') ? 4 : 0) + (has(s, 'autob2') ? 6 : 0); if (!tiers) return;
    for (let i = Math.min(NM, tiers) - 1; i >= 0; i--) { const n = Math.min(10, maxBuy(s, i)); if (n) buy(s, i, n); }
  }
  // orders
  const slots = s => 3 + (has(s, 'orderq') ? 1 : 0), ordMult = s => (1 + .15 * shopLv(s, 'clerk')) * (has(s, 'ordr') ? 1.25 : 1);
  const pick = (a, r) => a[Math.floor(r() * a.length) % a.length];
  function genOrder(s, rnd){
    rnd = rnd || Math.random; const r = baseRate(s), ks = ['c', 'c', 'c', 'hand', 'hand'];
    if (has(s, 'smelt') && s.m[10] > 0) ks.push('br', 'br'); if (has(s, 'coil') && s.m[11] > 0) ks.push('sp', 'sp');
    const k = pick(ks, rnd), o = { id: ++s.ordId, k, who: pick(WHO, rnd), what: pick(WHAT, rnd) };
    if (k === 'c') { o.need = Math.max(30, r * (60 + rnd() * 60)); o.r = o.need * (1.4 + rnd() * .2); o.max = 240; }
    else if (k === 'hand') { o.need = 15 + Math.floor(rnd() * 15) + Math.min(30, Math.floor(s.taps / 300)); o.t0 = s.taps; o.r = Math.max(60, r * (30 + rnd() * 25)); o.max = 100 + o.need * 2; }
    else { o.need = Math.max(8, rate(s, k) * (50 + rnd() * 50)); o.r = Math.max(100, r * (40 + rnd() * 30)); o.max = 300; }
    o.left = o.max; return o;
  }
  const ordProg = (s, o) => o.k === 'c' ? s.c : o.k === 'br' ? s.br : o.k === 'sp' ? s.sp : s.taps - o.t0;
  const ordReady = (s, o) => ordProg(s, o) >= o.need;
  function deliver(s, id){
    const i = s.ord.findIndex(o => o.id === id); if (i < 0 || !ordReady(s, s.ord[i])) return 0;
    const o = s.ord[i]; if (o.k !== 'hand') s[o.k] -= o.need; const r = o.r * ordMult(s);
    s.c += r; s.run += r; s.tot += r; s.ord.splice(i, 1); s.ordN++; return r;
  }
  // tune the gears mini-game: pos 0..1, centre is .5
  const tuneCd = s => Math.max(40, 180 * (has(s, 'tuneR') ? .5 : 1) * (1 - .12 * shopLv(s, 'tuner')));
  const tuneReady = s => s.tcd <= 0;
  function tuneStart(s){ if (s.tcd > 0) return false; s.tcd = tuneCd(s); return true; }
  const TUNES = [{ w: .05, n: 'Perfect', mult: 5, secs: 40, lump: 30 }, { w: .14, n: 'Good', mult: 3, secs: 30, lump: 10 }, { w: .28, n: 'Close', mult: 2, secs: 20, lump: 5 }, { w: 9, n: 'Missed', mult: 1.5, secs: 10, lump: 0 }];
  function tuneApply(s, pos){
    const d = Math.abs(pos - .5), t = TUNES.find(x => d < x.w); s.tn++; if (t === TUNES[0]) s.pf++;
    s.tb = t.secs; s.tbm = t.mult; const g = baseRate(s) * t.lump; s.c += g; s.run += g; s.tot += g; return t;
  }
  // random events
  const evGap = (s, rnd) => (75 + rnd() * 75) * (has(s, 'gold') ? .75 : 1) * (1 - .08 * shopLv(s, 'lucky'));
  function spawnEvent(s, rnd){
    if (s.gold || s.brk) return;
    if (owned(s) >= 3 && rnd() < .4) { const i = Math.floor(rnd() * NM); if (s.m[i] > 0) s.brk = { i, hp: 3, life: 30 }; return; }
    const life = 9 + 1.5 * shopLv(s, 'lucky') + (has(s, 'gold') ? 3 : 0); s.gold = { life, max: life, y: rnd(), dir: rnd() < .5 ? 1 : -1 };
  }
  function goldClaim(s, rnd){
    rnd = rnd || Math.random; if (!s.gold) return null; s.gold = null; s.goldN++; const x = rnd(), r = baseRate(s);
    if (x < .35) { s.gb = 20; return { k: 'frenzy', txt: 'Gold rush: output x' + GB_MULT + ' for 20s' }; }
    if (x < .75 || !has(s, 'smelt')) { const g = Math.max(50, r * (45 + rnd() * 45)); s.c += g; s.run += g; s.tot += g; return { k: 'lump', v: g, txt: 'A pile of cogs' }; }
    const a = Math.max(20, rate(s, 'br') * (90 + rnd() * 90)), b = has(s, 'coil') ? Math.max(10, rate(s, 'sp') * (90 + rnd() * 90)) : 0; s.br += a; s.sp += b; return { k: 'bundle', v: a, txt: 'Brass' + (b ? ' and springs' : '') };
  }
  function fixTap(s){
    if (!s.brk) return null; if (--s.brk.hp > 0) return 'tap';
    const i = s.brk.i, g = machineRateRaw(s, i) * 15; s.brk = null; s.fix++; if ((MAC[i].o || 'c') === 'c') { s.c += g; s.run += g; s.tot += g; } return 'fixed';
  }
  function machineRateRaw(s, i){ const b = s.brk; s.brk = null; const v = machineRate(s, i) * ((MAC[i].o || 'c') === 'c' ? upMult(s) * bpMult(s) : 1); s.brk = b; return v; }
  function checkAch(s){ const out = []; for (const a of ACH) if (!s.ac[a.id] && a.f(s)) { s.ac[a.id] = 1; out.push(a); } return out; }
  function advance(s, dt, rnd){
    if (!(dt > 0)) return; rnd = rnd || Math.random;
    const r = cps(s) * dt; s.c += r; s.run += r; s.tot += r; s.t += dt;
    if (has(s, 'smelt') || s.m[10]) { s.br += rate(s, 'br') * dt; s.sp += rate(s, 'sp') * dt; }
    for (const k of ['od', 'odcd', 'tb', 'gb', 'tcd']) if (s[k] > 0) s[k] = Math.max(0, s[k] - dt);
    if (s.comboT > 0) { s.comboT -= dt; if (s.comboT <= 0) s.combo = 0; }
    s.evT -= dt; if (s.evT <= 0) { s.evT = evGap(s, rnd); spawnEvent(s, rnd); }
    if (s.gold && (s.gold.life -= dt) <= 0) s.gold = null; if (s.brk && (s.brk.life -= dt) <= 0) s.brk = null;
    s.ordT -= dt; if (s.ordT <= 0) { if (s.ord.length < slots(s)) { s.ord.push(genOrder(s, rnd)); s.ordT = 35 + rnd() * 35; } else s.ordT = 8; }
    for (const o of s.ord) o.left -= dt; const n0 = s.ord.length; s.ord = s.ord.filter(o => o.left > 0); s.ordMiss += n0 - s.ord.length;
    autoBuy(s);
    if (has(s, 'autot')) for (let i = 0; i < NM; i++) { const lv = s.mu[i] || 0; if (TUNE[lv] && s.m[i] >= TUNE[lv].own && tuneCost(i, lv) <= s.c * .5) buyTune(s, i); }
    if (has(s, 'autoo')) for (const o of s.ord.slice()) if (ordReady(s, o)) deliver(s, o.id);
  }
  const offlineCap = s => (6 + 2 * shopLv(s, 'night') + (has(s, 'night') ? 4 : 0)) * 3600, offlineEff = s => Math.min(1, SHOP[2].eff(shopLv(s, 'night')) + (has(s, 'night') ? .2 : 0));
  function offline(s, away){
    away = Math.max(0, Math.min(away, offlineCap(s))); const e = offlineEff(s), r = baseRate(s) * away * e;
    s.c += r; s.run += r; s.tot += r; s.br += rate(s, 'br') * away * e; s.sp += rate(s, 'sp') * away * e; return r;
  }
  const pgain = s => s.run >= PG_MIN ? Math.max(0, Math.floor(Math.sqrt(s.tot / PG_DIV)) - s.bpAll) : 0;
  function prestige(s){
    const g = pgain(s); if (g < 1) return 0;
    const n = fresh(); for (const k of ['sh', 'tot', 'taps', 't', 'ts', 'rs', 'ac', 'ordN', 'ordMiss', 'cmax', 'pf', 'tn', 'goldN', 'fix']) n[k] = s[k];
    n.bp = s.bp + g; n.bpAll = s.bpAll + g; n.prest = s.prest + 1; n.best = Math.max(s.best, cps(s)); n.c = SHOP[0].eff(shopLv(n, 'warm'));
    for (const k of Object.keys(s)) delete s[k]; Object.assign(s, n); return g;
  }
  function buyShop(s, id){
    const it = SHOP.find(x => x.id === id), l = it ? shopLv(s, id) : 0;
    if (!it || l >= it.max || s.bp < Math.ceil(it.cost(l))) return false;
    s.bp -= Math.ceil(it.cost(l)); s.sh[id] = l + 1; return true;
  }
  // "what should I do next": one plain sentence and the tab it points to
  function bestBuy(s, afford){
    let best = null; const b0 = baseRate(s), add = (c, gain, w) => { if (gain > 0 && (!afford || c <= s.c && (!w.r2 || s[w.rr] >= w.r2)) && (!best || c / gain < best.pay)) best = Object.assign(w, { c, pay: c / gain }); };
    for (let i = 0; i < NM; i++) if (unlocked(s, i) && !MAC[i].o) { s.m[i]++; const g = baseRate(s) - b0; s.m[i]--; add(cost(s, i, 1), g, { tab: 'mac', i, kind: 'mac', r2: cost2(s, i, 1), rr: MAC[i].rr }); }
    ALL.forEach((u, q) => { if (s.up & (1 << q)) return; s.up |= 1 << q; const g = baseRate(s) - b0; s.up &= ~(1 << q); add(u.cost, g, { tab: 'up', q, kind: 'up', name: u.n }); });
    for (let i = 0; i < NM; i++) { const lv = s.mu[i] || 0; if (!TUNE[lv] || s.m[i] < TUNE[lv].own) continue; s.mu[i] = lv + 1; const g = baseRate(s) - b0; s.mu[i] = lv; add(tuneCost(i, lv), g, { tab: 'up', i, kind: 'tune', name: MAC[i].n + ' ' + TUNE[lv].n }); }
    return best;
  }
  function hint(s){
    if (s.gold) return { tab: null, txt: 'A golden gear is flying by. Tap it.' };
    if (s.brk) return { tab: null, txt: MAC[s.brk.i].n + ' is jammed. Tap it 3 times.' };
    if (tuneReady(s) && s.t > 90) return { tab: 'tune', txt: 'Tune the gears for a big boost.' };
    if (s.ord.some(o => ordReady(s, o))) return { tab: 'ord', txt: 'An order is ready. Deliver it.' };
    if (pgain(s) >= Math.max(5, s.bpAll)) return { tab: 'pres', txt: 'Recalibrate: +' + pgain(s) + ' blueprints.' };
    const r = RS.find(x => rsCan(s, x) && !MAC.some(m => m.rq === x.id && false)); if (r && s.t > 120 && r.c <= s.c * .8) return { tab: 'res', txt: 'Research ' + r.n + '.' };
    for (let i = 10; i < NM; i++) if (unlocked(s, i) && s.m[i] === 0 && canPay(s, i, 1)) return { tab: 'mac', txt: 'Build your first ' + MAC[i].n + '.' };
    let b = bestBuy(s); if (!b) return { tab: 'mac', txt: 'Tap the big gear to craft.' };
    if (b.c > s.c && (b.c - s.c) / Math.max(1e-9, cps(s)) > 20) { const a = bestBuy(s, true); if (a && a.pay < b.pay * 3) b = a; }
    const name = b.kind === 'mac' ? MAC[b.i].n : b.name;
    if (b.c <= s.c && (!b.r2 || s[b.rr] >= b.r2)) return { tab: b.tab, txt: (b.kind === 'mac' ? 'Buy a ' : 'Buy ') + name + '. Pays back in ' + fmtTime(b.pay) + '.', buy: b };
    const eta = (b.c - s.c) / Math.max(1e-9, cps(s) + tapValue(s) * 1.5); return { tab: b.tab, txt: 'Next: ' + name + ' in about ' + fmtTime(eta) + (s.t < 600 ? '. Tap the gear to craft.' : ''), buy: b };
  }
  const NAMES = ['K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
  function fmt(n){
    if (!isFinite(n)) return 'Max';
    if (n < 0) return '-' + fmt(-n);
    if (n < 1e3) return n < 10 ? (Math.floor(n * 100) / 100).toString() : n < 100 ? (Math.floor(n * 10) / 10).toString() : String(Math.floor(n));
    const e = Math.floor(Math.log10(n) / 3);
    if (e > NAMES.length) return n.toExponential(2).replace('e+', 'e');
    const v = n / Math.pow(1000, e);
    return (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : v.toFixed(0)) + NAMES[e - 1];
  }
  const fmtTime = sec => !isFinite(sec) ? 'a while' : sec < 60 ? Math.max(1, Math.round(sec)) + 's' : sec < 3600 ? Math.floor(sec / 60) + 'm ' + Math.round(sec % 60) + 's' : Math.floor(sec / 3600) + 'h ' + Math.floor(sec % 3600 / 60) + 'm';

  /* ---------- drawing ---------- */
  const box = (g, x, y, w, h, f, lw) => { g.fillStyle = f; g.fillRect(x, y, w, h); g.lineWidth = lw || 1.6; g.strokeStyle = INK; g.lineJoin = 'round'; g.strokeRect(x, y, w, h); };
  const circ = (g, x, y, r, f, lw) => { g.beginPath(); g.arc(x, y, r, 0, 7); if (f) { g.fillStyle = f; g.fill(); } g.lineWidth = lw || 1.6; g.strokeStyle = INK; g.stroke(); };
  const line = (g, x1, y1, x2, y2, lw) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineWidth = lw || 1.6; g.strokeStyle = INK; g.lineCap = 'round'; g.stroke(); };
  function gearPath(g, x, y, r, teeth, rot){
    g.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const a = rot + i * Math.PI / teeth, rr = i % 2 ? r * .8 : r, a0 = a - Math.PI / teeth * .5, a1 = a + Math.PI / teeth * .5;
      g.lineTo(x + Math.cos(a0) * rr, y + Math.sin(a0) * rr); g.lineTo(x + Math.cos(a1) * rr, y + Math.sin(a1) * rr);
    }
    g.closePath();
  }
  function drawGear(g, x, y, r, teeth, rot, fill, lw, hub){
    gearPath(g, x, y, r, teeth, rot); g.fillStyle = fill; g.fill(); g.lineWidth = lw || 1.8; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke();
    if (hub !== false) circ(g, x, y, r * .3, PAPER, lw ? lw * .8 : 1.5);
  }
  // machine pictures: origin is the bottom centre, about 34 wide and 34 tall, p is the animation phase
  const MD = [
    (g, p, c) => { box(g, -13, -7, 26, 7, GR); box(g, -3, -26, 6, 19, '#8e897d'); box(g, -10, -31 + (Math.sin(p * 2) + 1) * 3, 20, 7, c); },
    (g, p, c) => { box(g, -16, -10, 32, 10, '#55524b'); for (const x of [-11, 11]) { circ(g, x, -10, 5, GR); line(g, x, -10, x + Math.cos(p * 3) * 4, -10 + Math.sin(p * 3) * 4); } box(g, -12 + (p * 5 % 22), -17, 7, 7, c, 1.4); },
    (g, p, c) => { box(g, -16, -9, 32, 9, GR); box(g, -11, -21, 22, 11, c); for (let i = 0; i < 3; i++) { const x = -9 + ((p * 6 + i * 6) % 18); line(g, x, -20, x, -11, 1.1); } box(g, 11, -23, 5, 13, '#8e897d'); },
    (g, p, c) => { box(g, -14, -34, 4, 34, GR); box(g, 10, -34, 4, 34, GR); box(g, -14, -34, 28, 5, GR); box(g, -7, -28 + Math.abs(Math.sin(p * 3)) * 15, 14, 9, c); box(g, -14, -4, 28, 4, '#55524b'); },
    (g, p, c) => { box(g, 4, -37, 7, 18, GR); box(g, -13, -22, 26, 22, c); box(g, -8, -13, 12, 11, INK); const f = Math.sin(p * 9) * 2; g.beginPath(); g.moveTo(-6, -3); g.lineTo(-2, -9 - f); g.lineTo(2, -3); g.closePath(); g.fillStyle = Y; g.fill(); g.lineWidth = 1; g.stroke(); },
    (g, p, c) => { box(g, -14, -8, 28, 8, GR); const a = -1.3 + Math.sin(p * 2) * .5, b = a + .9 + Math.cos(p * 2) * .6, ex = Math.cos(a) * 15, ey = -8 + Math.sin(a) * 15; line(g, 0, -8, ex, ey, 4); line(g, ex, ey, ex + Math.cos(b) * 12, ey + Math.sin(b) * 12, 4); circ(g, 0, -8, 4, c); circ(g, ex + Math.cos(b) * 12, ey + Math.sin(b) * 12, 3, c); },
    (g, p, c) => { box(g, -6, -4, 12, 4, GR); circ(g, 0, -17, 14, PAPER); for (let i = 0; i < 4; i++) { const a = p * 4 + i * Math.PI / 2; g.beginPath(); g.moveTo(0, -17); g.lineTo(Math.cos(a) * 12, -17 + Math.sin(a) * 12); g.lineTo(Math.cos(a + .6) * 10, -17 + Math.sin(a + .6) * 10); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = 1.3; g.stroke(); } circ(g, 0, -17, 3, INK); },
    (g, p, c) => { box(g, -15, -6, 30, 6, GR); g.beginPath(); g.moveTo(-13, -30); g.lineTo(13, -30); g.lineTo(8, -8); g.lineTo(-8, -8); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = 1.6; g.stroke(); g.beginPath(); g.ellipse(0, -30, 13, 3.5, 0, 0, 7); g.fillStyle = O; g.fill(); g.stroke(); circ(g, 1, -3 - ((p * 3) % 1) * 2, 1.8, O, 1); },
    (g, p, c) => { box(g, -10, -30, 20, 30, c); for (const y of [-22, -12]) line(g, -10, y, 10, y, 1.1); circ(g, 0, -16, 5 + Math.sin(p * 3) * 1.5, Y); circ(g, Math.cos(p * 2) * 15, -16 + Math.sin(p * 2) * 4, 2.4, PAPER, 1.3); },
    (g, p, c) => { box(g, -14, -5, 28, 5, GR); drawGear(g, 0, -20, 14, 8, p, c, 1.6); drawGear(g, 0, -20, 7, 6, -p * 1.7, Y, 1.3, false); },
    (g, p, c) => { g.beginPath(); g.ellipse(0, -14, 14, 12, 0, 0, 7); g.fillStyle = '#55524b'; g.fill(); g.lineWidth = 1.6; g.stroke(); g.beginPath(); g.ellipse(0, -18, 11, 4, 0, 0, 7); g.fillStyle = c; g.fill(); g.stroke(); for (let i = 0; i < 3; i++) circ(g, -5 + i * 5, -18 - ((p + i * .3) % 1) * 7, 1.8, c, 1); line(g, -9, -3, -11, 0); line(g, 9, -3, 11, 0); },
    (g, p, c) => { box(g, -14, -4, 28, 4, GR); box(g, -13, -30, 4, 26, '#8e897d'); box(g, 9, -30, 4, 26, '#8e897d'); const k = 1 + Math.sin(p * 3) * .15; g.beginPath(); for (let i = 0; i <= 8; i++) { const y = -6 - i * 2.8 * k; g.lineTo(i % 2 ? 8 : -8, y); } g.lineWidth = 2.2; g.strokeStyle = INK; g.stroke(); g.lineWidth = .8; g.strokeStyle = c; g.stroke(); },
    (g, p, c) => { box(g, -14, -30, 28, 30, c); circ(g, 0, -17, 10, PAPER); line(g, 0, -17, Math.cos(p * 2) * 8, -17 + Math.sin(p * 2) * 8); line(g, 0, -17, Math.cos(p * .2) * 5, -17 + Math.sin(p * .2) * 5, 2.2); drawGear(g, 9, -5, 5, 6, p * 2, Y, 1.2, false); },
    (g, p, c) => { box(g, -14, -5, 28, 5, GR); box(g, -13, -33, 26, 4, GR); box(g, -13, -33, 4, 28, GR); box(g, 9, -33, 4, 28, GR); const x = Math.sin(p * 2) * 8; line(g, 0, -29, x, -10, 1.6); circ(g, x, -9, 4.5, c); },
    (g, p, c) => { box(g, -8, -6, 16, 6, GR); box(g, -3, -16, 6, 10, GR); circ(g, 0, -22, 4.5, Y); g.beginPath(); g.ellipse(0, -22, 14, 6, 0, 0, 7); g.lineWidth = 1; g.strokeStyle = INK; g.stroke(); circ(g, Math.cos(p * 2) * 14, -22 + Math.sin(p * 2) * 6, 3, c, 1.3); circ(g, Math.cos(p * 3.3 + 2) * 9, -22 + Math.sin(p * 3.3 + 2) * 4, 2.4, B, 1.2); }
  ];

  const CSS = `.g-gear-works .kit-stage{padding:0;align-items:stretch;justify-content:stretch}
.g-gear-works .gw{position:relative;width:100%;height:100%;display:flex;flex-direction:column;min-height:0;font:13px/1.25 system-ui,-apple-system,"Segoe UI",sans-serif;color:#1a1a1a}
.g-gear-works .gw button{font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.g-gear-works .gw-top{flex:none;display:flex;align-items:center;gap:8px;padding:6px 10px;border-bottom:1.5px solid #1a1a1a;background:#faf8f3}
.g-gear-works .gw-res{flex:1;min-width:0}
.g-gear-works .gw-res b{display:block;font:700 24px/1 Georgia,serif;font-variant-numeric:tabular-nums;white-space:nowrap}
.g-gear-works .gw-res span{font-size:11.5px;color:#6f6b63;white-space:nowrap}
.g-gear-works .gw-chip{flex:none;padding:3px 8px;border:1.5px solid #1a1a1a;border-radius:8px;background:#fff;text-align:center;font:700 13px Georgia,serif;line-height:1.1}
.g-gear-works .gw-chip small{display:block;font:600 9.5px system-ui,sans-serif;color:#6f6b63}
.g-gear-works .gw-ib{flex:none;width:44px;height:44px;border:1.5px solid #1a1a1a;border-radius:10px;background:#fff;font:700 15px Georgia,serif;display:flex;align-items:center;justify-content:center}
.g-gear-works .gw-main{flex:1;min-height:0;display:flex;flex-direction:column}
.g-gear-works .gw-scene{position:relative;flex:1;min-height:170px;overflow:hidden;touch-action:none}
.g-gear-works .gw-cv{position:absolute;inset:0;width:100%;height:100%;display:block}
.g-gear-works .gw-fab{position:absolute;bottom:8px;min-width:76px;height:46px;padding:0 10px;border:2px solid #1a1a1a;border-radius:12px;background:#faf8f3;font:700 13px/1.1 system-ui,sans-serif;text-align:center;box-shadow:0 2px 0 #1a1a1a}
.g-gear-works .gw-fab small{display:block;font:600 10.5px system-ui,sans-serif;color:#6f6b63}
.g-gear-works .gw-fab.rdy{background:#e3b23c}.g-gear-works .gw-fab.rdy small{color:#1a1a1a}
.g-gear-works .gw-fab.on{background:#c4503e;color:#faf8f3}.g-gear-works .gw-fab.on small{color:#faf8f3}
.g-gear-works .gw-fab:active{transform:translateY(2px);box-shadow:none}
.g-gear-works .gw-toasts{position:absolute;top:6px;left:0;right:0;display:flex;flex-direction:column;align-items:center;gap:4px;pointer-events:none}
.g-gear-works .gw-toast{padding:5px 12px;border:1.5px solid #1a1a1a;border-radius:999px;background:#faf8f3;font:600 12.5px system-ui,sans-serif;animation:gwt 2.8s forwards}
@keyframes gwt{0%{transform:translateY(-8px);opacity:0}8%{transform:none;opacity:1}85%{opacity:1}100%{opacity:0}}
.g-gear-works .gw-detail{position:absolute;left:8px;right:8px;bottom:62px;max-width:360px;margin:0 auto;padding:10px 12px;border:2px solid #1a1a1a;border-radius:12px;background:#faf8f3;box-shadow:0 3px 0 #1a1a1a}
.g-gear-works .gw-detail h4{margin:0 0 2px;font:700 16px Georgia,serif}
.g-gear-works .gw-detail p{margin:0 0 6px;font-size:12.5px;color:#4a463f}
.g-gear-works .gw-row{display:flex;gap:8px}
.g-gear-works .gw button.gw-btn{flex:1;min-height:44px;padding:0 12px;border:1.5px solid #1a1a1a;border-radius:10px;background:#1a1a1a;color:#faf8f3;font:700 14px system-ui,sans-serif}
.g-gear-works .gw button.gw-btn.ghost{background:#fff;color:#1a1a1a}
.g-gear-works .gw button.gw-btn:disabled{opacity:.35}
.g-gear-works .gw-side{flex:none;display:flex;flex-direction:column;gap:6px;padding:6px 8px 0;border-top:1.5px solid #1a1a1a;background:#f3eee2}
.g-gear-works .gw-hint{display:flex;align-items:center;gap:8px;min-height:34px;padding:4px 12px;border:1.5px solid #1a1a1a;border-radius:999px;background:#e3b23c;text-align:left;font:600 12.5px system-ui,sans-serif;overflow:hidden}
.g-gear-works .gw-hint i{flex:none;width:8px;height:8px;border-radius:50%;background:#1a1a1a;animation:gwp 1.2s infinite}
@keyframes gwp{50%{transform:scale(1.6)}}
.g-gear-works .gw-hint span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.g-gear-works .gw-ph{flex:none;display:flex;align-items:center;gap:6px;height:32px}
.g-gear-works .gw-ph .lbl{flex:1;font:700 12px system-ui,sans-serif;color:#6f6b63}
.g-gear-works .gw-seg{display:flex;gap:4px}
.g-gear-works .gw-seg button{min-width:42px;height:32px;border:1.5px solid #bdb6a5;border-radius:999px;background:#fff;font:700 12px system-ui,sans-serif}
.g-gear-works .gw-seg button.on{border-color:#1a1a1a;background:#1a1a1a;color:#faf8f3}
.g-gear-works .gw-pg{display:flex;align-items:center;gap:2px;font:600 12px system-ui,sans-serif;color:#6f6b63}
.g-gear-works .gw-pg button{width:38px;height:32px;border:1.5px solid #1a1a1a;border-radius:8px;background:#fff;font:700 16px system-ui,sans-serif;line-height:1}
.g-gear-works .gw-pg button:disabled{opacity:.3}
.g-gear-works .gw-grid{flex:none;height:186px;display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:58px;grid-auto-flow:dense;gap:6px;align-content:start}
.g-gear-works .gw-c{position:relative;display:flex;align-items:center;gap:7px;padding:5px 8px;border:1.5px solid #bdb6a5;border-radius:10px;background:#fff;text-align:left;overflow:hidden;min-width:0}
.g-gear-works .gw-c.ok{border-color:#1a1a1a;box-shadow:0 2px 0 #1a1a1a}
.g-gear-works .gw-c.dim{opacity:.55}
.g-gear-works .gw-c.done{background:#ece5d3;border-style:dashed}
.g-gear-works .gw-c:active{transform:translateY(1px)}
.g-gear-works .gw-c.wide{grid-column:1/-1}
.g-gear-works .gw-c canvas{flex:none;width:34px;height:34px}
.g-gear-works .gw-c .tx{flex:1;min-width:0}
.g-gear-works .gw-c b{display:block;font:700 12.5px/1.15 system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.g-gear-works .gw-c small{display:block;font:11px/1.2 system-ui,sans-serif;color:#6f6b63;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.g-gear-works .gw-c .pr{flex:none;max-width:44%;text-align:right;font:700 12px/1.15 Georgia,serif;white-space:pre-line}
.g-gear-works .gw-c .bar{position:absolute;left:0;bottom:0;height:4px;background:#4d8a5c}
.g-gear-works .gw-tabs{flex:none;display:flex;gap:4px;padding:2px 0 calc(6px + env(safe-area-inset-bottom))}
.g-gear-works .gw-tab{position:relative;flex:1;min-height:46px;border:1.5px solid #1a1a1a;border-radius:10px;background:transparent;font:700 11.5px system-ui,sans-serif;padding:0 2px}
.g-gear-works .gw-tab.on{background:#1a1a1a;color:#faf8f3}
.g-gear-works .gw-tab i{position:absolute;right:5px;top:4px;width:9px;height:9px;border-radius:50%;background:#c4503e;border:1.5px solid #faf8f3}
.g-gear-works .gw.wide .gw-main{flex-direction:row}
.g-gear-works .gw.wide .gw-side{width:min(440px,44%);border-top:0;border-left:1.5px solid #1a1a1a;padding:8px 10px 0}
.g-gear-works .gw.wide .gw-scene{min-height:0}
.g-gear-works .gw.wide .gw-grid{flex:1;height:auto;min-height:0}
.g-gear-works .gw.wide .gw-grid{grid-auto-rows:76px}
.g-gear-works .gw.wide .gw-c{padding:8px 12px}
.g-gear-works .gw.wide .gw-c b{font-size:14px}
.g-gear-works .gw.wide .gw-c small{font-size:12px}
.g-gear-works .gw.wide .gw-c canvas{width:42px;height:42px}
@media (max-height:690px){.g-gear-works .gw:not(.wide) .gw-grid{height:122px}}
.g-gear-works .gw-ov{position:absolute;inset:0;z-index:6;display:flex;align-items:center;justify-content:center;padding:10px;background:rgba(250,248,243,.94)}
.g-gear-works .gw-pop{width:100%;max-width:380px;max-height:100%;overflow:hidden;padding:12px;border:2px solid #1a1a1a;border-radius:14px;background:#faf8f3;box-shadow:0 3px 0 #1a1a1a;text-align:center}
.g-gear-works .gw-pop h4{margin:0 0 4px;font:700 18px Georgia,serif}
.g-gear-works .gw-ach{display:grid;grid-template-columns:repeat(6,1fr);gap:5px;margin:8px 0}
.g-gear-works .gw-ach button{position:relative;aspect-ratio:1;border:1.5px solid #bdb6a5;border-radius:10px;background:#fff;padding:0;display:flex;align-items:center;justify-content:center}
.g-gear-works .gw-ach button.on{border-color:#1a1a1a;background:#e3b23c}
.g-gear-works .gw-ach canvas{width:70%;height:70%}
.g-gear-works .gw-bar{position:relative;height:38px;margin:10px 0;border:2px solid #1a1a1a;border-radius:8px;background:#ece5d3;overflow:hidden}
.g-gear-works .gw-bar div{position:absolute;top:0;bottom:0}
.g-gear-works .gw-bar .nd{width:6px;margin-left:-3px;background:#1a1a1a;border-radius:3px;top:-2px;bottom:-2px}
@media (prefers-reduced-motion:reduce){.g-gear-works .gw-hint i{animation:none}}`;

  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit, k = kit.frame(el); k.root.classList.add('g-gear-works');
    const O = Object.assign({ tips: true, anim: 'full', sound: true }, ctx.opts || {}), FULL = O.anim !== 'reduced';
    const how = A.ui.howTo(el, { title: 'Gear Works', key: 'gear-works-2', steps: ['Tap the big gear to craft. Tap fast to build a combo.', 'Buy machines. They work all day, and they show up in the shop as you buy them.', 'Fill orders, do research, and tap golden gears. Fix machines that jam. Hold any card to read more.', 'Every few minutes, Tune the Gears for a big boost. When growth slows, Recalibrate for permanent Blueprints.'] });
    const nowSec = () => Date.now() / 1000;
    let s = migrate(ctx.save.get(SAVE_KEY, null)), away = null;
    if (s.ts) { const gone = nowSec() - s.ts; if (gone > 30) away = { gone: Math.min(gone, offlineCap(s)), r: offline(s, gone), e: offlineEff(s) }; }
    s.ts = nowSec();
    let tab = 'mac', amt = ctx.save.get('amt', 1); if (amt === 100) amt = 'Max'; if (![1, 10, 'Max'].includes(amt)) amt = 1;
    const page = { mac: 0, up: 0, ord: 0, res: 0, pres: 0 };
    let raf = 0, last = performance.now(), saveT = 0, uiT = 0, belt = 0, rot = 0, spin = 0, press = 0, shake = 0, noteI = 0, noteT = 0, armed = 0, gridSig = '', cards = [], parts = [], detail = -1, items = [], tuneRun = null, hintNow = null, ovEl = null;
    const ph = new Array(NM).fill(0), V = { w: 360, h: 320, sc: 1, ox: 0, oy: 0, d: 1 };
    const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
    const btn = (cls, text, fn) => { const b = h('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };
    // sound: the arcade synth for simple cues plus a tiny clank of our own
    let ac = null;
    function blip(f, d, type, v, to){ if (!O.sound || A.isMuted()) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v || .05, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d + .02); } catch (e) {} }
    const sx = n => { if (O.sound) ctx.sfx(n); };
    const SND = { clank: c => { blip(520 + c * 28, .07, 'square', .04, 180); blip(1400 + c * 40, .03, 'triangle', .03); }, buy: () => { blip(150, .12, 'sawtooth', .06, 70); blip(900, .05, 'triangle', .04); }, ding: () => { blip(880, .25, 'sine', .08); blip(1320, .35, 'sine', .05); }, jam: () => blip(110, .3, 'sawtooth', .06, 60), fix: () => blip(300, .1, 'square', .05, 500), gold: () => { [660, 880, 1320].forEach((f, i) => setTimeout(() => blip(f, .2, 'sine', .07), i * 70)); } };

    /* ---------- DOM ---------- */
    const wrap = h('div', 'gw'); k.stage.append(wrap);
    const top = h('div', 'gw-top'), res = h('div', 'gw-res'), cogN = h('b'), cogS = h('span'); res.append(cogN, cogS);
    const chBr = h('div', 'gw-chip'), chSp = h('div', 'gw-chip'); chBr.append('', h('small', '', 'brass')); chSp.append('', h('small', '', 'springs'));
    const bAch = btn('gw-ib', '', () => openAch()), bHow = btn('gw-ib', '?', () => how.show()); bAch.append(awardIcon());
    top.append(res, chBr, chSp, bAch, bHow);
    const main = h('div', 'gw-main'), scene = h('div', 'gw-scene'), cvs = h('canvas', 'gw-cv'); scene.append(cvs);
    const fOd = btn('gw-fab', '', () => { if (overdrive(s)) { sx('whoosh'); burst(180, 206, 14); shake = FULL ? 4 : 0; toast('Overdrive: output x' + OD_MULT); } else sx('bad'); refresh(); }); fOd.style.left = '8px';
    const fTn = btn('gw-fab', '', () => openTune()); fTn.style.right = '8px';
    const toasts = h('div', 'gw-toasts'), det = h('div', 'gw-detail'); det.hidden = true;
    scene.append(fOd, fTn, toasts, det);
    const side = h('div', 'gw-side'), hintB = btn('gw-hint', '', () => onHint()), hi = h('i'), hs = h('span'); hintB.append(hi, hs);
    const phd = h('div', 'gw-ph'), lbl = h('div', 'lbl'), seg = h('div', 'gw-seg'), pg = h('div', 'gw-pg');
    const segB = [1, 10, 'Max'].map(v => { const b = btn('', v === 'Max' ? 'Max' : 'x' + v, () => { amt = v; ctx.save.set('amt', v); sx('tap'); refresh(); }); seg.append(b); return [b, v]; });
    const pPrev = btn('', '‹', () => { page[tab]--; sx('tap'); refresh(); }), pTxt = h('span'), pNext = btn('', '›', () => { page[tab]++; sx('tap'); refresh(); }); pTxt.style.minWidth = '30px'; pTxt.style.textAlign = 'center'; pg.append(pPrev, pTxt, pNext);
    phd.append(lbl, seg, pg);
    const grid = h('div', 'gw-grid'), tabsEl = h('div', 'gw-tabs'), tb = {};
    for (const [id, name] of [['mac', 'Machines'], ['up', 'Upgrades'], ['ord', 'Orders'], ['res', 'Research'], ['pres', 'Prestige']]) { const b = btn('gw-tab', name, () => setTab(id)); tabsEl.append(b); tb[id] = b; }
    side.append(hintB, phd, grid, tabsEl); main.append(scene, side); wrap.append(top, main);
    function setTab(id){ tab = id; sx('tap'); detail = -1; refresh(); }
    function awardIcon(){ const c = h('canvas'); c.width = c.height = 52; c.style.cssText = 'width:26px;height:26px'; const g = c.getContext('2d'); g.scale(2, 2); g.beginPath(); g.moveTo(6, 3); g.lineTo(20, 3); g.lineTo(18, 13); g.quadraticCurveTo(13, 20, 8, 13); g.closePath(); g.fillStyle = Y; g.fill(); g.lineWidth = 1.8; g.strokeStyle = INK; g.stroke(); line(g, 13, 17, 13, 22, 2); line(g, 8, 23, 18, 23, 2); return c; }
    function toast(t){ if (!O.tips && t.length > 0 && !/^(Golden|Gold|Overdrive|Order|Fixed|Perfect|Good|Close|Missed|New)/.test(t)) return; const n = h('div', 'gw-toast', t); toasts.append(n); while (toasts.children.length > 2) toasts.firstChild.remove(); setTimeout(() => n.remove(), 2800); }

    // icons for cards
    function icon(draw){ const c = h('canvas'); c.width = c.height = 68; const g = c.getContext('2d'); g.translate(34, 56); g.scale(1.45, 1.45); draw(g); return c; }
    const icoM = i => icon(g => MD[i](g, .6, COL[i]));
    const icoG = col => icon(g => drawGear(g, 0, -17, 15, 8, .2, col, 1.8));
    const icoPaper = () => icon(g => { box(g, -13, -32, 26, 32, '#fff'); for (const y of [-25, -18, -11]) line(g, -8, y, 8, y, 1.4); circ(g, 8, -6, 3, R, 1.2); });
    const icoBlue = () => icon(g => { box(g, -15, -30, 30, 28, B); g.strokeStyle = PAPER; g.lineWidth = 1; for (const x of [-5, 5]) { g.beginPath(); g.moveTo(x, -30); g.lineTo(x, -2); g.stroke(); } for (const y of [-21, -11]) { g.beginPath(); g.moveTo(-15, y); g.lineTo(15, y); g.stroke(); } circ(g, 0, -16, 6, null, 1.6); });
    const icoStar = col => icon(g => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 7 : 15; g.lineTo(Math.cos(a) * r, -16 + Math.sin(a) * r); } g.closePath(); g.fillStyle = col; g.fill(); g.lineWidth = 1.8; g.strokeStyle = INK; g.stroke(); });
    const icoLock = () => icon(g => { box(g, -11, -20, 22, 18, GR); g.beginPath(); g.arc(0, -20, 7, Math.PI, 0); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke(); });

    /* ---------- tabs content ---------- */
    const needTxt = (c, rr, c2) => fmt(c) + (rr ? '\n' + fmt(c2) + ' ' + (rr === 'br' ? 'brass' : 'springs') : '');
    function listMac(){
      const out = [];
      for (let i = NM - 1; i >= 0; i--) {
        const m = MAC[i], n = amt === 'Max' ? Math.max(1, maxBuy(s, i)) : amt;
        if (!unlocked(s, i)) { const r = RS.find(x => x.id === m.rq); if (s.tot >= m.cost * .05 && r && rsOpen(s, r)) out.push({ key: 'l' + i, ico: icoLock, title: m.n, sub: 'Research ' + (r ? r.n : 'more'), price: 'Locked', can: false, dim: true, tap: () => setTab('res') }); continue; }
        if (!(s.m[i] > 0 || i === 0 || s.m[Math.max(0, i - 1)] > 0 && i < 10 || s.c >= cost(s, i, 1) * .25 || m.o)) continue;
        const per = m.rate * mile(s.m[i]) * tuneMul(i) * ((m.o ? sideMult(s) : upMult(s) * bpMult(s) * (1 + .01 * medals(s))) ), nm = nextMile(s.m[i]), unit = m.o === 'br' ? ' brass/s' : m.o === 'sp' ? ' springs/s' : '/s';
        const c = cost(s, i, n), c2 = cost2(s, i, n), can = canPay(s, i, n) && (amt !== 'Max' || maxBuy(s, i) > 0);
        out.push({ key: 'm' + i, ico: () => icoM(i), title: m.n, info: m.d + ' You own ' + s.m[i] + '. Each makes ' + fmt(per) + unit + (nm ? '. Output x2 at ' + nm + ' owned.' : '.'), sub: s.m[i] ? 'x' + s.m[i] + '  ' + fmt(per) + ' each' + unit + (nm ? ', x2 at ' + nm : '') : m.d, price: (amt === 'Max' ? 'Buy ' + maxBuy(s, i) + '\n' : n > 1 ? 'x' + n + '\n' : '') + needTxt(c, m.rr, c2), can, tap: () => buyMac(i, amt === 'Max' ? maxBuy(s, i) : amt) });
      }
      return out;
    }
    const tuneMul = i => { let m = 1; for (let q = 0; q < (s.mu[i] || 0); q++) m *= TUNE[q].mult; return m; };
    function listUp(){
      const out = [];
      ALL.forEach((u, q) => { if (s.up & (1 << q)) return; out.push({ key: 'u' + q, ico: () => icoG(Y), title: u.n, sub: 'All output x' + u.mult, price: fmt(u.cost), cost: u.cost, can: s.c >= u.cost, tap: () => { if (buyUp(s, q)) { good('buy'); fxBuy(); } else sx('bad'); refresh(); } }); });
      MAC.forEach((m, i) => { const lv = s.mu[i] || 0, t = TUNE[lv]; if (!t || !s.m[i]) return; const c = tuneCost(i, lv), ok = s.m[i] >= t.own; out.push({ key: 't' + i, ico: () => icoM(i), title: m.n + ': ' + t.n, sub: ok ? m.n + ' output x' + t.mult : 'Needs ' + t.own + ' owned', price: fmt(c), cost: c, can: ok && s.c >= c, dim: !ok, tap: () => { if (buyTune(s, i)) { good('buy'); fxBuy(slot(i).x, slot(i).y); } else sx('bad'); refresh(); } }); });
      out.sort((a, b) => a.cost - b.cost); const shown = out.filter((x, j) => j < 6 || x.cost <= s.c * 40);
      return shown.length ? shown : [{ key: 'none', ico: icoLock, title: 'All upgrades owned', sub: 'Nothing left to buy here', price: '', can: false, dim: true }];
    }
    function listOrd(){
      const out = s.ord.map(o => { const rdy = ordReady(s, o), p = ordProg(s, o), unit = o.k === 'c' ? ' cogs' : o.k === 'br' ? ' brass' : o.k === 'sp' ? ' springs' : ' crafts'; return { key: 'o' + o.id, wide: true, ico: icoPaper, title: o.who, info: o.who + ' wants ' + o.what + '.', sub: o.what + '. ' + (o.k === 'hand' ? 'Craft ' + Math.min(o.need, Math.floor(p)) + '/' + Math.floor(o.need) : 'Needs ' + fmt(o.need) + unit), price: (rdy ? 'Deliver\n' : fmt(Math.min(o.need, p)) + '/' + fmt(o.need) + '\n') + '+' + fmt(o.r * ordMult(s)), can: rdy, dim: !rdy, bar: o.left / o.max, tap: () => { const r = deliver(s, o.id); if (r) { good('ding'); burst(180, 206, 16); pop(180, 150, '+' + fmt(r), Y); toast('Order filled: +' + fmt(r) + ' cogs'); checkNew(); } else sx('bad'); refresh(); } }; });
      while (out.length < slots(s)) out.push({ key: 'e' + out.length, wide: true, ico: icoPaper, title: 'Empty slot', sub: 'Next customer in about ' + fmtTime(Math.max(1, s.ordT)), price: '', can: false, dim: true });
      return out;
    }
    function listRes(){
      const rows = RS.map(r => {
        const done = !!s.rs[r.id], open = rsOpen(s, r), cs = [rsCost(s, r, 'c') && fmt(rsCost(s, r, 'c')), rsCost(s, r, 'br') && fmt(rsCost(s, r, 'br')) + ' brass', rsCost(s, r, 'sp') && fmt(rsCost(s, r, 'sp')) + ' spr'].filter(Boolean).join('\n');
        return { key: 'r' + r.id, ico: icoBlue, title: r.n, info: r.d + (done ? ' Done.' : '') + (r.req ? ' Needs: ' + r.req.map(q => RS.find(x => x.id === q).n).join(', ') + '.' : ''), sub: done ? r.d : open ? r.d : 'Needs ' + r.req.filter(q => !s.rs[q]).map(q => RS.find(x => x.id === q).n).join(', '), price: done ? 'Done' : open ? cs : 'Locked', can: open && rsCan(s, r), done, dim: !done && !open, ord: done ? 2 : open ? 0 : 1, tap: () => { if (buyRes(s, r.id)) { good('good'); fxBuy(); toast('Researched ' + r.n); checkNew(); } else sx('bad'); refresh(); } };
      });
      return rows.sort((a, b) => a.ord - b.ord);
    }
    function listPres(){
      const g = pgain(s), a = armed && performance.now() - armed < 4000;
      const out = [{ key: 'pg', wide: true, ico: () => icoStar(Y), title: 'Recalibrate' + (s.bpAll ? '  (x' + fmt(bpMult(s)) + ', ' + s.bp + ' BP)' : ''), sub: g >= 1 ? 'Reset this run for ' + g + ' blueprint' + (g === 1 ? '' : 's') + '. You keep research, awards and perks.' : 'Make ' + fmt(PG_MIN) + ' cogs in one run. This run: ' + fmt(s.run) + '.', price: g >= 1 ? (a ? 'Tap again' : '+' + g + ' BP') : 'Locked', can: g >= 1, dim: g < 1, tap: () => { if (g < 1) { sx('bad'); return; } if (a) { armed = 0; doPrestige(); } else { armed = performance.now(); sx('tap'); } refresh(); } }];
      SHOP.forEach(it => { const l = shopLv(s, it.id), c = Math.ceil(it.cost(l)), mx = l >= it.max; out.push({ key: 'p' + it.id, ico: () => icoStar(mx ? GR : Gn), title: it.n, sub: 'Lv ' + l + '/' + it.max + '. ' + it.info, info: it.info + '. Level ' + l + ' of ' + it.max + '.', price: mx ? 'Max' : c + ' BP', can: !mx && s.bp >= c, done: mx, dim: !mx && s.bp < c, tap: () => { if (buyShop(s, it.id)) { good('good'); checkNew(); } else sx('bad'); refresh(); } }); });
      return out;
    }
    function buyMac(i, n){
      const before = s.m[i], b = buy(s, i, n);
      if (!b) { sx('bad'); return; }
      sx('place'); SND.buy(); const p = slot(i); fxBuy(p.x, p.y); pop(p.x, p.y - 30, '+' + b, Gn);
      const crossed = MILE.some(t => before < t && s.m[i] >= t);
      if (b >= 10 || crossed) { shake = FULL ? (crossed ? 7 : 4) : 0; toast(crossed ? MAC[i].n + ' milestone: output x2' : 'Bought ' + b + ' ' + MAC[i].n); }
      checkNew(); refresh();
    }
    function good(n){ if (n === 'buy') { sx('good'); SND.buy(); } else if (n === 'ding') { sx('good'); SND.ding(); } else sx(n); }
    function fxBuy(x, y){ if (x == null) { x = 180; y = 206; } burst(x, y, 8); ring.push({ x, y, t: 0 }); }
    function doPrestige(){ const g = prestige(s); if (g) { sx('win'); SND.gold(); save(); gridSig = ''; shake = FULL ? 8 : 0; toast('Recalibrated: +' + g + ' blueprints'); parts = []; ach(true); } }
    function checkNew(){ for (const a of checkAch(s)) { toast('New award: ' + a.n); SND.gold(); } }
    function ach(silent){ const n = checkAch(s); if (!silent) n.forEach(a => toast('New award: ' + a.n)); }
    function onHint(){
      if (!hintNow) return; sx('tap');
      if (hintNow.tab === 'tune') openTune(); else if (hintNow.tab) { setTab(hintNow.tab); const b = hintNow.buy; if (b && tab === 'mac') { refresh(); const pi = pagesNow.findIndex(pgx => pgx.some(x => x.key === 'm' + b.i)); if (pi >= 0) page.mac = pi; } refresh(); }
    }

    /* ---------- grid ---------- */
    let pagesNow = [];
    function paginate(list){
      const rowH = parseFloat(getComputedStyle(grid).gridAutoRows) || 58, rows = Math.max(1, Math.floor((grid.clientHeight + 6) / (rowH + 6))), cells = rows * 2, out = []; let cur = [], used = 0;
      for (const it of list) { const w = it.wide ? 2 : 1; if (used + w > cells) { out.push(cur); cur = []; used = 0; } cur.push(it); used += w; }
      out.push(cur); return out;
    }
    function build(list){
      pagesNow = paginate(list); const pages = pagesNow.length; page[tab] = Math.max(0, Math.min(page[tab], pages - 1));
      const slice = pagesNow[page[tab]], sig = tab + '|' + page[tab] + '|' + slice.map(x => x.key).join(',');
      pPrev.disabled = page[tab] <= 0; pNext.disabled = page[tab] >= pages - 1; pTxt.textContent = (page[tab] + 1) + '/' + pages; pg.style.visibility = pages > 1 ? '' : 'hidden';
      if (sig !== gridSig) {
        gridSig = sig; grid.textContent = ''; cards = [];
        for (const it of slice) {
          const b = h('button', 'gw-c' + (it.wide ? ' wide' : '')); b.type = 'button'; const ic = it.ico(), tx = h('div', 'tx'), t = h('b'), sm = h('small'), pr = h('div', 'pr'), bar = h('div', 'bar'); tx.append(t, sm); b.append(ic, tx, pr, bar);
          const c = { b, t, sm, pr, bar, key: it.key, it }; let lp = 0, fired = false;
          b.addEventListener('pointerdown', () => { fired = false; clearTimeout(lp); lp = setTimeout(() => { fired = true; showInfo(c.it); }, 450); });
          for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => clearTimeout(lp));
          b.addEventListener('contextmenu', e => { e.preventDefault(); showInfo(c.it); });
          b.onclick = () => { if (fired) { fired = false; return; } c.it.tap && c.it.tap(); }; cards.push(c); grid.append(b);
        }
      }
      slice.forEach((it, i) => { const c = cards[i]; c.it = it; if (c.t.textContent !== it.title) c.t.textContent = it.title; if (c.sm.textContent !== it.sub) c.sm.textContent = it.sub; if (c.pr.textContent !== it.price) c.pr.textContent = it.price; c.b.classList.toggle('ok', !!it.can); c.b.classList.toggle('dim', !it.can && !!it.dim); c.b.classList.toggle('done', !!it.done); c.bar.style.width = it.bar != null ? Math.max(0, it.bar * 100) + '%' : '0'; c.bar.style.background = it.bar != null && it.bar < .25 ? R : Gn; });
    }
    // hold a card (or right click) to read the full text
    function showInfo(it){
      detail = -1; det.hidden = false; det.textContent = ''; sx('tap');
      const row = h('div', 'gw-row'), go = btn('gw-btn', it.price ? (it.price.split('\n')[0] || 'Go') : 'Go', () => { det.hidden = true; it.tap && it.tap(); }); go.disabled = !it.can; if (!it.tap) go.style.display = 'none';
      row.append(go, btn('gw-btn ghost', 'Close', () => { det.hidden = true; })); det.append(h('h4', '', it.title), h('p', '', it.info || it.sub), row);
    }

    /* ---------- refresh (HUD, hint, grid) ---------- */
    function refresh(){
      cogN.textContent = fmt(s.c) + ' cogs'; const bo = boost(s);
      cogS.textContent = fmt(cps(s)) + ' per second' + (bo > 1 ? '  (x' + +bo.toFixed(1) + ' boost)' : '') + (s.bpAll ? '  |  ' + s.bp + ' BP' : '');
      const showB = has(s, 'smelt') || s.m[10] > 0, showS = has(s, 'coil') || s.m[11] > 0;
      chBr.style.display = showB ? '' : 'none'; chSp.style.display = showS ? '' : 'none'; chBr.firstChild.textContent = fmt(s.br); chSp.firstChild.textContent = fmt(s.sp);
      fOd.className = 'gw-fab' + (s.od > 0 ? ' on' : s.odcd <= 0 ? ' rdy' : ''); fOd.innerHTML = ''; fOd.append('Overdrive', h('small', '', s.od > 0 ? Math.ceil(s.od) + 's left' : s.odcd > 0 ? fmtTime(s.odcd) : 'x' + OD_MULT + ' ready'));
      fTn.className = 'gw-fab' + (s.tb > 0 ? ' on' : tuneReady(s) ? ' rdy' : ''); fTn.innerHTML = ''; fTn.append('Tune gears', h('small', '', s.tb > 0 ? 'x' + s.tbm + ' ' + Math.ceil(s.tb) + 's' : tuneReady(s) ? 'ready' : fmtTime(s.tcd)));
      hintNow = hint(s); hs.textContent = hintNow.txt; hintB.style.display = O.tips ? '' : 'none';
      let list; if (tab === 'mac') list = listMac(); else if (tab === 'up') list = listUp(); else if (tab === 'ord') list = listOrd(); else if (tab === 'res') list = listRes(); else list = listPres();
      lbl.textContent = tab === 'mac' ? 'Buy' : tab === 'up' ? 'Upgrades' : tab === 'ord' ? 'Orders: ' + s.ordN + ' filled' : tab === 'res' ? 'Research: ' + rsN(s) + '/' + RS.length : 'Perks';
      seg.style.display = tab === 'mac' ? '' : 'none'; segB.forEach(([b, v]) => b.classList.toggle('on', v === amt));
      build(list);
      for (const id in tb) tb[id].classList.toggle('on', id === tab);
      const dots = { mac: MAC.some((m, i) => unlocked(s, i) && !m.o && canPay(s, i, 1) && s.m[i] < 1e9) && listMac().some(x => x.can), up: listUp().some(x => x.can), ord: s.ord.some(o => ordReady(s, o)), res: RS.some(r => rsCan(s, r)), pres: pgain(s) >= Math.max(1, s.bpAll) };
      for (const id in tb) { const d = tb[id].querySelector('i'); if (dots[id] && id !== tab) { if (!d) tb[id].append(h('i')); } else if (d) d.remove(); }
      if (detail >= 0) showDetail(detail);
    }
    function showDetail(i){
      detail = i; det.hidden = false; det.textContent = ''; const m = MAC[i], n = s.m[i], nm = nextMile(n), lv = s.mu[i] || 0, t = TUNE[lv];
      const unit = m.o === 'br' ? ' brass/s' : m.o === 'sp' ? ' springs/s' : ' cogs/s', mult = m.o ? sideMult(s) : upMult(s) * bpMult(s) * (1 + .01 * medals(s));
      det.append(h('h4', '', m.n + '  x' + n), h('p', '', m.d + ' Makes ' + fmt(machineRateRaw(s, i) * (m.o ? sideMult(s) : (1 + .01 * medals(s)))) + unit + ' in all. ' + (nm ? 'Next bonus x2 at ' + nm + '. ' : '') + (t ? (n >= t.own ? t.n + ' tune-up is ready (Upgrades tab).' : t.n + ' tune-up needs ' + t.own + ' owned.') : 'Fully tuned.')));
      const row = h('div', 'gw-row'), b = btn('gw-btn', 'Buy 1  (' + fmt(cost(s, i, 1)) + ')', () => { buyMac(i, 1); }); b.disabled = !canPay(s, i, 1) || !unlocked(s, i); row.append(b, btn('gw-btn ghost', 'Close', () => { detail = -1; det.hidden = true; })); det.append(row);
    }

    /* ---------- scene ---------- */
    const CX = 180, CY = 206, RX = 148, RY = 84;
    const slot = i => { const a = Math.PI + (i + .5) * 2 * Math.PI / NM; return { x: CX + RX * Math.cos(a), y: CY + RY * Math.sin(a) + 9 }; };
    const pop = (x, y, txt, col) => parts.push({ t: 'num', x, y, txt, col: col || INK, life: 0, max: .9 });
    function burst(x, y, n){ if (!FULL) return; for (let q = 0; q < n; q++) { const a = Math.random() * 6.28, v = 40 + Math.random() * 90; parts.push({ t: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0, max: .35 + Math.random() * .3 }); } }
    let ring = [], gearCombo = 0;
    function craft(x, y){
      const v = tap(s); sx('tick'); SND.clank(s.combo); press = 1; spin += 1.1; gearCombo = s.combo;
      burst(x, y, 7); pop(x + (Math.random() * 16 - 8), y - 10, '+' + fmt(v), s.combo >= 10 ? O : INK);
      if (s.combo > 0 && s.combo % 10 === 0) { toast('Combo x' + s.combo); sx('good'); } if (s.taps === 1 || s.taps === 100 || s.taps === 1000) checkNew();
      if (hintNow && tab === 'ord' && s.ord.some(o => o.k === 'hand')) uiT = 1;
    }
    scene.addEventListener('pointerdown', e => {
      if (e.target !== cvs) return; const r = cvs.getBoundingClientRect(), x = (e.clientX - r.left - V.ox) / V.sc, y = (e.clientY - r.top - V.oy) / V.sc;
      if (s.gold) { const p = goldPos(); if (Math.hypot(x - p.x, y - p.y) < 30) { const g = goldClaim(s); SND.gold(); sx('win'); burst(p.x, p.y, 20); shake = FULL ? 5 : 0; toast('Golden gear! ' + g.txt + (g.v ? ' +' + fmt(g.v) : '')); pop(p.x, p.y, g.v ? '+' + fmt(g.v) : 'x' + GB_MULT, Y); checkNew(); refresh(); return; } }
      if (s.brk) { const bi = s.brk.i, p = slot(bi); if (Math.hypot(x - p.x, y - p.y + 12) < 28) { const r2 = fixTap(s); SND.fix(); burst(p.x, p.y - 12, 8); if (r2 === 'fixed') { sx('good'); toast('Fixed ' + MAC[bi].n + '. Bonus output paid out'); pop(p.x, p.y - 30, 'Fixed', Gn); checkNew(); } refresh(); return; } }
      if (Math.hypot(x - CX, y - CY) < 56) { craft(x, y); return; }
      for (let i = 0; i < NM; i++) if (s.m[i] > 0) { const p = slot(i); if (Math.abs(x - p.x) < 22 && y < p.y + 6 && y > p.y - 38) { sx('tap'); showDetail(i); return; } }
      if (x < 104 && y < 80) { noteI++; noteT = 0; sx('tick'); return; }
      det.hidden = true; detail = -1;
    });
    const goldPos = () => { const g = s.gold, f = 1 - g.life / g.max; return { x: g.dir > 0 ? 20 + f * 320 : 340 - f * 320, y: 100 + g.y * 190 + Math.sin(f * 14) * 14 }; };
    const stopKeys = kit.keys((key, down) => { if (down && (key === ' ' || key === 'Enter') && !ovEl) craft(CX, CY); else if (down && (key === ' ' || key === 'Enter') && tuneRun) stopNeedle(); });
    const ro = new ResizeObserver(() => { const r = scene.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1); V.w = r.width; V.h = r.height; V.d = d; cvs.width = Math.round(r.width * d); cvs.height = Math.round(r.height * d); V.sc = Math.min(V.w / 360, V.h / 320); V.ox = (V.w - 360 * V.sc) / 2; V.oy = (V.h - 320 * V.sc) / 2; wrap.classList.toggle('wide', wrap.clientWidth >= 820 && wrap.clientWidth / Math.max(1, wrap.clientHeight) > 1.2); gridSig = ''; });
    ro.observe(wrap); ro.observe(scene);

    function drawScene(g, dt){
      const sh = shake > .2 && FULL ? shake : 0; g.setTransform(V.d * V.sc, 0, 0, V.d * V.sc, V.d * (V.ox + (sh ? (Math.random() - .5) * sh : 0)), V.d * (V.oy + (sh ? (Math.random() - .5) * sh : 0)));
      g.fillStyle = '#d8b98a'; g.fillRect(-900, 96, 2200, 700); g.strokeStyle = '#c29d6b'; g.lineWidth = 1;
      for (let y = 112; y < 330; y += 22) { g.beginPath(); g.moveTo(-900, y); g.lineTo(1300, y); g.stroke(); }
      g.fillStyle = '#f1e6cc'; g.fillRect(-900, -900, 2200, 996); g.strokeStyle = '#e0d2b0'; for (let x = -900; x < 1300; x += 30) { g.beginPath(); g.moveTo(x, -900); g.lineTo(x, 90); g.stroke(); }
      g.fillStyle = '#a07a4a'; g.fillRect(-900, 90, 2200, 6); line(g, -900, 96, 1300, 96, 2);
      // window
      box(g, 262, 10, 88, 62, '#bfe0e6', 2); g.save(); g.beginPath(); g.rect(263, 11, 86, 60); g.clip(); circ(g, 330, 28, 10, Y, 1.6); for (let i = 0; i < 8; i++) { const a = rot * .15 + i * .785; line(g, 330 + Math.cos(a) * 13, 28 + Math.sin(a) * 13, 330 + Math.cos(a) * 18, 28 + Math.sin(a) * 18, 1.6); } g.restore(); line(g, 306, 10, 306, 72, 2); line(g, 262, 41, 350, 41, 2);
      // sign
      const sw = Math.sin(belt * .8) * .015; g.save(); g.translate(180, 2); g.rotate(sw); line(g, -50, 0, -50, 12, 1.4); line(g, 50, 0, 50, 12, 1.4); box(g, -62, 12, 124, 30, '#a07a4a', 2.2); box(g, -58, 16, 116, 22, '#e3b23c', 1.4); g.fillStyle = INK; g.font = '700 15px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GEAR WORKS', 0, 28); g.restore();
      // notice board
      box(g, 8, 8, 94, 64, '#c9a46a', 2.4); const note = NOTES[noteI % NOTES.length]; box(g, 14, 14, 82, 44, '#fff', 1.2); circ(g, 55, 14, 2.4, R, 1);
      g.fillStyle = INK; g.font = '600 9.5px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const words = note.split(' '); let ln = '', ly = 30; for (const w of words) { if (g.measureText(ln + ' ' + w).width > 74 && ln) { g.fillText(ln, 55, ly); ln = w; ly += 11; } else ln = ln ? ln + ' ' + w : w; } g.fillText(ln, 55, ly);
      box(g, 20, 60, 20, 9, '#faf8f3', 1); box(g, 44, 62, 18, 8, '#e3b23c', 1);
      // ticker
      box(g, -900, 76, 2200, 14, INK, 1.5); g.save(); g.beginPath(); g.rect(0, 76, 360, 14); g.clip(); const tk = tickerText(); g.fillStyle = PAPER; g.font = '600 9.5px system-ui,sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; const tw = g.measureText(tk).width + 40; const tx = -((belt * 28) % tw); g.fillText(tk, tx, 83.5); g.fillText(tk, tx + tw, 83.5); g.restore();
      // floor shadow + belt
      g.beginPath(); g.ellipse(CX, CY + 6, RX + 14, RY + 12, 0, 0, 7); g.fillStyle = 'rgba(160,122,74,.35)'; g.fill();
      g.beginPath(); g.ellipse(CX, CY, RX, RY, 0, 0, 7); g.lineWidth = 11; g.strokeStyle = INK; g.stroke(); g.lineWidth = 7; g.strokeStyle = '#6b665c'; g.stroke(); g.lineWidth = 7; g.strokeStyle = '#8e897d'; g.setLineDash([5, 9]); g.lineDashOffset = -belt * 22; g.stroke(); g.setLineDash([]);
      const nk = kinds(s), lvl = Math.min(14, nk * 2 + Math.floor(Math.log10(1 + s.tot)));
      for (let q = 0; q < lvl; q++) { const a = Math.PI + belt * .16 + q * 6.283 / Math.max(6, lvl); const idx = q % Math.max(1, nk); const own = []; s.m.forEach((n, i) => { if (n > 0) own.push(i); }); const c = own.length ? COL[own[idx % own.length]] : GR; box(g, CX + RX * Math.cos(a) - 3.5, CY + RY * Math.sin(a) - 3.5, 7, 7, c, 1.3); }
      // machines (sorted by y) and next-slot ghost
      const order = []; let ghost = -1; for (let i = 0; i < NM; i++) { if (s.m[i] > 0) order.push(i); else if (ghost < 0 && unlocked(s, i)) ghost = i; } order.sort((a, b) => slot(a).y - slot(b).y);
      if (ghost >= 0) { const p = slot(ghost); g.setLineDash([3, 3]); drawGear(g, p.x, p.y - 14, 12, 7, 0, 'rgba(250,248,243,.5)', 1.3, false); g.setLineDash([]); g.fillStyle = '#6f6b63'; g.font = '700 9px system-ui,sans-serif'; g.textAlign = 'center'; g.fillText(MAC[ghost].n, p.x, p.y + 10); }
      for (const i of order) {
        const p = slot(i), brk = s.brk && s.brk.i === i; g.save(); g.translate(p.x, p.y); if (brk) { g.translate(Math.sin(belt * 40) * 1.2, 0); g.globalAlpha = .75; }
        MD[i](g, ph[i], COL[i]); g.restore();
        g.fillStyle = PAPER; g.strokeStyle = INK; g.lineWidth = 1.2; const lab = 'x' + s.m[i]; g.font = '700 9px Georgia,serif'; const w = g.measureText(lab).width + 7; g.beginPath(); g.roundRect ? g.roundRect(p.x - w / 2, p.y + 1, w, 11, 4) : g.rect(p.x - w / 2, p.y + 1, w, 11); g.fill(); g.stroke(); g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lab, p.x, p.y + 7);
        if (brk) { circ(g, p.x + 12, p.y - 34, 8, R, 1.6); g.fillStyle = PAPER; g.font = '700 11px system-ui,sans-serif'; g.fillText('!', p.x + 12, p.y - 34); for (let q = 0; q < s.brk.hp; q++) circ(g, p.x - 8 + q * 8, p.y - 44, 2.4, Y, 1); }
      }
      // main gear
      const pr = 1 - .08 * press; g.beginPath(); g.ellipse(CX, CY + 48, 48, 9, 0, 0, 7); g.fillStyle = 'rgba(160,122,74,.5)'; g.fill();
      g.save(); g.translate(CX, CY); g.scale(pr, pr); drawGear(g, 0, 0, 50, 12, rot, Y, 2.8, false); circ(g, 0, 0, 34, '#f0c85c', 2); drawGear(g, 0, 0, 18, 8, -rot * 1.6, O, 2, false); circ(g, 0, 0, 6, PAPER, 2); g.restore();
      if (s.comboT > 0 && s.combo > 1) { const f = s.comboT / comboWin(s); g.beginPath(); g.arc(CX, CY, 60, -Math.PI / 2, -Math.PI / 2 + f * 6.283); g.lineWidth = 6; g.strokeStyle = INK; g.lineCap = 'round'; g.stroke(); g.lineWidth = 3.4; g.strokeStyle = s.combo >= 10 ? O : B; g.stroke(); box(g, CX - 21, CY - 10, 42, 20, PAPER, 1.8); g.fillStyle = INK; g.font = '700 14px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('x' + s.combo, CX, CY + 1); }
      else if (s.taps < 30 && O.tips) { g.fillStyle = INK; g.font = '700 11px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TAP TO CRAFT', CX, CY + 66); }
      // golden gear
      if (s.gold) { const p = goldPos(), bl = s.gold.life < 3 && Math.floor(belt * 8) % 2; if (!bl) { g.save(); g.translate(p.x, p.y); drawGear(g, 0, 0, 20 + Math.sin(belt * 6) * 1.5, 10, rot * 2, '#f2c94c', 2.2); g.restore(); } }
      // particles
      for (const q of parts) {
        const f = q.life / q.max;
        if (q.t === 'num') { g.globalAlpha = 1 - f * f; g.fillStyle = q.col; g.strokeStyle = PAPER; g.lineWidth = 3; g.font = '700 14px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const yy = q.y - f * 34; g.strokeText(q.txt, q.x, yy); g.fillText(q.txt, q.x, yy); g.globalAlpha = 1; }
        else if (q.t === 'spark') { g.globalAlpha = 1 - f; line(g, q.x, q.y, q.x - q.vx * .05, q.y - q.vy * .05, 2.2); g.strokeStyle = Y; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x - q.vx * .04, q.y - q.vy * .04); g.lineWidth = 1.4; g.stroke(); g.globalAlpha = 1; }
        else if (q.t === 'puff') { g.globalAlpha = .85 * (1 - f); circ(g, q.x, q.y, q.r * (1 + f), '#fff', 1.2); g.globalAlpha = 1; }
      }
      for (const r of ring) { const f = r.t / .4; g.globalAlpha = 1 - f; g.beginPath(); g.arc(r.x, r.y - 12, 8 + f * 26, 0, 7); g.lineWidth = 2.4; g.strokeStyle = INK; g.stroke(); g.globalAlpha = 1; }
    }
    let tkCache = '', tkSig = null;
    function tickerText(){
      const sig = s.ord.map(o => o.id).join(','); if (sig !== tkSig) { tkSig = sig; tkCache = s.ord.map(o => 'ORDER: ' + o.who + ' wants ' + o.what).concat(['Oil is not a snack', 'Open daily, even Tuesdays', 'Now hiring: more gears']).join('   //   ') + '   //   '; }
      return tkCache;
    }
    // per-machine animation speed grows with tune-ups and milestones; steam from hot machines
    function animate(dt){
      const sp = FULL ? 1 : .35; rot += dt * (.5 + Math.min(2.5, Math.log10(1 + cps(s)) * .25) + spin) * sp; spin *= Math.pow(.02, dt); belt += dt * (FULL ? 1 : .4); press = Math.max(0, press - dt * 6); shake *= Math.pow(.003, dt); noteT += dt; if (noteT > 14) { noteT = 0; noteI++; }
      for (let i = 0; i < NM; i++) { if (!s.m[i] || (s.brk && s.brk.i === i)) continue; const od = s.od > 0 || s.tb > 0 || s.gb > 0 ? 1.6 : 1; ph[i] += dt * (1.2 + .5 * (s.mu[i] || 0) + .25 * MILE.filter(t => s.m[i] >= t).length) * od * sp;
        if (FULL && (i === 4 || i === 6 || i === 7 || i === 10 || i === 8) && Math.random() < dt * (1.2 + .5 * (s.mu[i] || 0))) { const p = slot(i); parts.push({ t: 'puff', x: p.x + (i === 4 ? 8 : 0), y: p.y - (i === 4 ? 38 : 32), vx: 6 + Math.random() * 8, vy: -18 - Math.random() * 10, r: 3.5, life: 0, max: 1.1 }); }
      }
      if (s.brk && FULL && Math.random() < dt * 4) { const p = slot(s.brk.i); parts.push({ t: 'puff', x: p.x + Math.random() * 8 - 4, y: p.y - 24, vx: 4, vy: -24, r: 4, life: 0, max: .9 }); }
      for (const q of parts) { q.life += dt; if (q.t !== 'num') { q.x += (q.vx || 0) * dt; q.y += (q.vy || 0) * dt; if (q.t === 'spark') q.vy += 160 * dt; } } parts = parts.filter(q => q.life < q.max); if (parts.length > 160) parts.splice(0, parts.length - 160);
      for (const r of ring) r.t += dt; ring = ring.filter(r => r.t < .4);
    }

    /* ---------- tune the gears ---------- */
    function openTune(){
      if (ovEl) return; if (!tuneReady(s)) { sx('bad'); toast('Tune the Gears is ready in ' + fmtTime(s.tcd)); return; }
      tuneStart(s); sx('whoosh'); const o = h('div', 'gw-ov'), p = h('div', 'gw-pop'), bar = h('div', 'gw-bar'), nd = h('div', 'nd'), msg = h('p', '', 'Stop the needle in the middle.'); msg.style.cssText = 'margin:0 0 6px;font-size:13px;color:#4a463f';
      for (const [w, c] of [[.28, '#bdb6a5'], [.14, '#4d8a5c'], [.05, '#e3b23c']]) { const z = h('div'); z.style.cssText = 'left:' + (50 - w * 100) + '%;width:' + w * 200 + '%;background:' + c; bar.append(z); } bar.append(nd);
      const stop = btn('gw-btn', 'STOP', () => stopNeedle()); stop.style.cssText = 'width:100%;min-height:56px;font-size:18px';
      p.append(h('h4', '', 'Tune the gears'), msg, bar, stop); o.append(p); scene.append(o); ovEl = o; tuneRun = { t: 0, nd, msg, stop, done: false, sp: 3.4 + Math.min(1.5, s.prest * .15) };
      o.addEventListener('pointerdown', e => { if (e.target === o || e.target === bar) stopNeedle(); });
    }
    function stopNeedle(){
      const r = tuneRun; if (!r || r.done) return; r.done = true; const pos = .5 + .5 * Math.sin(r.t * r.sp), t = tuneApply(s, pos);
      r.msg.textContent = t.n + '! Output x' + t.mult + ' for ' + t.secs + 's' + (t.lump ? ', plus a pile of cogs.' : '.'); r.stop.disabled = true; sx(t.mult >= 3 ? 'win' : 'good'); if (t.mult >= 3) SND.gold(); shake = FULL && t.mult >= 5 ? 6 : 0; burst(CX, CY, t.mult >= 3 ? 24 : 6); checkNew();
      setTimeout(() => { if (ovEl && ovEl.parentNode) ovEl.remove(); ovEl = null; tuneRun = null; refresh(); }, 1500);
    }
    function openAch(){
      if (ovEl) return; const o = h('div', 'gw-ov'), p = h('div', 'gw-pop'), gr = h('div', 'gw-ach'), info = h('p', '', 'Tap a medal. Each one adds +1% output.'); info.style.cssText = 'margin:0 0 4px;font-size:12.5px;color:#4a463f;min-height:32px';
      ACH.forEach(a => { const b = btn(s.ac[a.id] ? 'on' : '', '', () => { info.textContent = a.n + ': ' + a.d + (s.ac[a.id] ? '  (earned)' : ''); sx('tap'); }), c = icon(g => { if (s.ac[a.id]) { circ(g, 0, -16, 13, Y, 2); drawGear(g, 0, -16, 9, 6, 0, O, 1.4, false); } else { circ(g, 0, -16, 13, '#ece5d3', 1.6); } }); c.style.cssText = 'width:70%;height:70%'; b.append(c); gr.append(b); });
      const done = ACH.filter(a => s.ac[a.id]).length; p.append(h('h4', '', 'Awards ' + done + '/' + ACH.length + '  (+' + done + '% output)'), gr, info, btn('gw-btn', 'Close', () => { o.remove(); ovEl = null; })); o.append(p); wrap.append(o); ovEl = o;
    }

    // welcome back
    if (away && away.r > 0) {
      const o = h('div', 'gw-ov'), c = h('div', 'gw-pop'); c.append(h('h4', '', 'Welcome back'), h('p', '', 'Away for ' + fmtTime(away.gone) + ' at ' + Math.round(away.e * 100) + '% output. The machines made ' + fmt(away.r) + ' cogs.'), btn('gw-btn', 'Collect', () => { o.remove(); ovEl = null; sx('good'); })); o.append(c); wrap.append(o); ovEl = o; sx('good');
    }
    function save(){ s.ts = nowSec(); ctx.save.set(SAVE_KEY, s); }
    function frame(now){
      raf = requestAnimationFrame(frame); const dt = Math.min(1, (now - last) / 1000); last = now;
      const wasGold = !!s.gold, wasBrk = s.brk ? s.brk.i : -1;
      advance(s, dt);
      if (!wasGold && s.gold) { toast('Golden gear! Catch it.'); SND.gold(); }
      if (s.brk && !(wasBrk === s.brk.i)) { toast(MAC[s.brk.i].n + ' jammed. Tap it to fix.'); SND.jam(); }
      if (tuneRun && !tuneRun.done) { tuneRun.t += dt; tuneRun.nd.style.left = (50 + 50 * Math.sin(tuneRun.t * tuneRun.sp)) + '%'; }
      animate(dt); uiT += dt; saveT += dt;
      if (uiT > .25) { uiT = 0; refresh(); ach(false); }
      if (saveT > 5) { saveT = 0; save(); }
      if (V.w > 0) drawScene(cvs.getContext('2d'), dt);
    }
    const vis = () => { if (document.hidden) save(); else { const gone = nowSec() - (s.ts || nowSec()); if (gone > 20) offline(s, gone); s.ts = nowSec(); last = performance.now(); } };
    document.addEventListener('visibilitychange', vis); window.addEventListener('pagehide', save);
    ach(true); refresh(); raf = requestAnimationFrame(frame);
    return { destroy(){ cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); window.removeEventListener('pagehide', save); ro.disconnect(); stopKeys(); save(); how.close(); k.destroy(); if (ac) try { ac.close(); } catch (e) {} },
      debug: { get s(){ return s; }, set s(v){ s = v; }, refresh, setTab, craft, ach, save } };
  }

  function cover(){
    let r = '<rect width="512" height="512" fill="#faf8f3"/>';
    const gear = (x, y, R, n, fill, rot) => {
      let d = ''; for (let i = 0; i < n * 2; i++) { const a = (rot || 0) + i * Math.PI / n, rr = i % 2 ? R * .8 : R, a0 = a - Math.PI / n * .5, a1 = a + Math.PI / n * .5; d += (i ? 'L' : 'M') + (x + Math.cos(a0) * rr).toFixed(1) + ' ' + (y + Math.sin(a0) * rr).toFixed(1) + 'L' + (x + Math.cos(a1) * rr).toFixed(1) + ' ' + (y + Math.sin(a1) * rr).toFixed(1); }
      return `<path d="${d}Z" fill="${fill}" stroke="#1a1a1a" stroke-width="8" stroke-linejoin="round"/><circle cx="${x}" cy="${y}" r="${R * .3}" fill="#faf8f3" stroke="#1a1a1a" stroke-width="7"/>`;
    };
    r += '<path d="M90 380H250L350 150H430" fill="none" stroke="#1a1a1a" stroke-width="8"/>';
    r += gear(180, 190, 110, 12, '#e3b23c', .1) + gear(340, 330, 80, 9, '#3b6ea8', .3) + gear(390, 130, 56, 8, '#c4503e', .2) + gear(90, 380, 48, 7, '#4d8a5c', 0);
    r += '<rect x="420" y="400" width="70" height="50" fill="#efe9d8" stroke="#1a1a1a" stroke-width="7"/>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">' + r + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade) { if (window.Arcade.css) window.Arcade.css(CSS); if (window.Arcade.kit && window.Arcade.kit.paper) window.Arcade.kit.paper.add('gear-works'); }
  Arcade.register({
    id: 'gear-works', title: 'Gear Works', tagline: 'Build a factory. Recalibrate. Repeat.', cat: 'arcade',
    how: 'An idle workshop. Tap the big gear to craft, buy machines that keep working while you are away, fill customer orders, research new kit, catch golden gears and Tune the Gears for big boosts. Recalibrate for permanent Blueprints and a faster next run.',
    options: [
      { id: 'tips', label: 'Show tips', hint: 'The "what next" chip and small pop-up notes', type: 'toggle', default: true },
      { id: 'anim', label: 'Animations', hint: 'Reduced turns off shake, sparks and steam', type: 'select', choices: [{ v: 'full', label: 'Full' }, { v: 'reduced', label: 'Reduced' }], default: 'full' },
      { id: 'sound', label: 'Sound', hint: 'Clanks, dings and chimes', type: 'toggle', default: true }
    ],
    colors: ['#e3b23c', '#1a1a1a'], kind: 'solo', modes: [],
    cover, mount,
    sim: { MAC, ALL, TUNE, SHOP, RS, ACH, TUNES, GROW, PG_MIN, VER, fresh, migrate, cps, baseRate, rate, boost, cost, cost2, maxBuy, buy, buyUp, buyTune, tuneCost, buyRes, rsCan, rsOpen, rsCost, tap, tapValue, advance, offline, offlineCap, offlineEff, prestige, pgain, buyShop, overdrive, tuneReady, tuneStart, tuneApply, tuneCd, genOrder, deliver, ordReady, ordProg, ordMult, slots, spawnEvent, goldClaim, fixTap, checkAch, hint, bestBuy, unlocked, fmt, fmtTime, mile, machineRate, upMult, bpMult, autoBuy, medals, canPay, owned, kinds }
  });
})();
