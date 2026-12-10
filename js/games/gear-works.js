/* Gear Works: an idle factory. Buy machines, hit milestone bonuses, then Recalibrate for permanent Blueprints and start again faster.
   Endless: every prestige makes the next one bigger. Offline progress is counted when you come back.
   G.sim is pure (no DOM, no clock) so tests can play hours in a second. */
(function(){
  'use strict';
  const INK = '#1a1a1a', COL = ['#8e897d', '#3b6ea8', '#4d8a5c', '#e3b23c', '#c4503e', '#76589e', '#d67d2c', '#2f8c88', '#55524b', '#1a1a1a'];
  const GROW = 1.15, BP_BONUS = .08, OD_LEN = 20, OD_CD = 240, OD_MULT = 3, SAVE_KEY = 'gw';
  const MAC = [
    { n: 'Hand Press', cost: 15, rate: .1 }, { n: 'Belt Line', cost: 120, rate: 1 }, { n: 'Lathe', cost: 1300, rate: 8 }, { n: 'Stamper', cost: 14000, rate: 47 },
    { n: 'Furnace', cost: 160000, rate: 260 }, { n: 'Assembler', cost: 1.8e6, rate: 1500 }, { n: 'Turbine', cost: 2.2e7, rate: 9000 }, { n: 'Foundry', cost: 3e8, rate: 55000 },
    { n: 'Reactor', cost: 4.5e9, rate: 3.6e5 }, { n: 'Core', cost: 7e10, rate: 2.5e6 }
  ];
  const MILE = [10, 25, 50, 100, 150, 200, 250, 300, 400, 500, 600, 800, 1000, 1500, 2000];
  const mile = n => { let m = 1; for (const t of MILE) if (n >= t) m *= 2; return m; };
  const nextMile = n => MILE.find(t => t > n) || 0;
  // tune-ups: three per machine, needs a number owned, costs cogs
  const TUNE = [{ own: 5, cost: 80, mult: 2, n: 'Oil' }, { own: 25, cost: 4000, mult: 2, n: 'Overclock' }, { own: 75, cost: 200000, mult: 3, n: 'Retool' }];
  const tuneCost = (i, lv) => MAC[i].cost * TUNE[lv].cost / 15 * (lv ? 1 : .8);
  const ALL = [
    { n: 'Lubricant', cost: 2e3, mult: 1.25 }, { n: 'Better Steel', cost: 5e4, mult: 1.25 }, { n: 'Night Lamps', cost: 1e6, mult: 1.5 }, { n: 'Control Room', cost: 2e7, mult: 1.5 },
    { n: 'Power Grid', cost: 4e8, mult: 2 }, { n: 'Robot Arms', cost: 8e9, mult: 2 }, { n: 'Smart Belts', cost: 2e11, mult: 2 }, { n: 'Clean Room', cost: 5e12, mult: 2.5 }, { n: 'Fusion Feed', cost: 1e14, mult: 3 }
  ];
  // blueprint shop: permanent, costs blueprints. max = levels
  const SHOP = [
    { id: 'warm', n: 'Warm Start', info: 'Begin each run with extra cogs', max: 5, cost: l => 2 * Math.pow(2.2, l), eff: l => l ? [0, 200, 5000, 1e5, 2e6, 5e7][l] : 0 },
    { id: 'disc', n: 'Bulk Order', info: 'Machines cost 4% less per level', max: 8, cost: l => 3 * Math.pow(2, l), eff: l => 1 - .04 * l },
    { id: 'night', n: 'Night Shift', info: 'Offline output 40% up to 100%, longer cap', max: 6, cost: l => 2 * Math.pow(2.4, l), eff: l => .4 + .1 * l },
    { id: 'auto', n: 'Auto Feeder', info: 'Buys machines for you, two more kinds per level', max: 5, cost: l => 6 * Math.pow(2.6, l), eff: l => l * 2 },
    { id: 'crank', n: 'Strong Crank', info: 'Crank gives more per tap', max: 6, cost: l => 1 * Math.pow(2.2, l), eff: l => 1 + l }
  ];
  const shopLv = (s, id) => s.sh[id] || 0;

  /* ---------- pure rules ---------- */
  function fresh(){ return { c: 0, run: 0, tot: 0, m: new Array(MAC.length).fill(0), mu: new Array(MAC.length).fill(0), up: 0, bp: 0, bpAll: 0, sh: {}, od: 0, odcd: 0, prest: 0, taps: 0, t: 0, ts: 0, best: 0 }; }
  const upMult = s => { let m = 1; ALL.forEach((u, i) => { if (s.up & (1 << i)) m *= u.mult; }); return m; };
  const bpMult = s => 1 + .3 * Math.pow(s.bpAll, .6);
  const odMult = s => s.od > 0 ? OD_MULT : 1;
  function machineRate(s, i){ const n = s.m[i]; let m = 1; for (let k = 0; k < (s.mu[i] || 0); k++) m *= TUNE[k].mult; return MAC[i].rate * n * mile(n) * m; }
  const baseRate = s => { let t = 0; for (let i = 0; i < MAC.length; i++) t += machineRate(s, i); return t * upMult(s) * bpMult(s); };
  const cps = s => baseRate(s) * odMult(s);
  const discount = s => SHOP[1].eff(shopLv(s, 'disc'));
  function cost(s, i, n){ const owned = s.m[i]; return Math.ceil(MAC[i].cost * Math.pow(GROW, owned) * (Math.pow(GROW, n) - 1) / (GROW - 1) * discount(s)); }
  function maxBuy(s, i){ let n = 0, lo = 0, hi = 2000; if (cost(s, i, 1) > s.c) return 0; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (cost(s, i, mid) <= s.c) lo = mid; else hi = mid - 1; } return lo; }
  function buy(s, i, n){
    if (!(i >= 0 && i < MAC.length) || !(n >= 1)) return 0;
    n = Math.floor(n); const c = cost(s, i, n);
    if (c > s.c) return 0; s.c -= c; s.m[i] += n; return n;
  }
  function buyUp(s, k){ const u = ALL[k]; if (!u || (s.up & (1 << k)) || s.c < u.cost) return false; s.c -= u.cost; s.up |= 1 << k; return true; }
  function buyTune(s, i){ const lv = s.mu[i] || 0, t = TUNE[lv]; if (!t || s.m[i] < t.own || s.c < tuneCost(i, lv)) return false; s.c -= tuneCost(i, lv); s.mu[i] = lv + 1; return true; }
  const tapValue = s => (1 + baseRate(s) * .04) * SHOP[4].eff(shopLv(s, 'crank'));
  function tap(s){ const v = tapValue(s); s.c += v; s.run += v; s.tot += v; s.taps++; return v; }
  function overdrive(s){ if (s.od > 0 || s.odcd > 0) return false; s.od = OD_LEN; s.odcd = OD_CD; return true; }
  function autoBuy(s){
    const tiers = SHOP[3].eff(shopLv(s, 'auto')); if (!tiers) return;
    for (let i = Math.min(MAC.length, tiers) - 1; i >= 0; i--) { const n = Math.min(10, maxBuy(s, i)); if (n) buy(s, i, n); }
  }
  function advance(s, dt){
    if (!(dt > 0)) return;
    const r = cps(s) * dt; s.c += r; s.run += r; s.tot += r; s.t += dt;
    if (s.od > 0) s.od = Math.max(0, s.od - dt);
    if (s.odcd > 0) s.odcd = Math.max(0, s.odcd - dt);
    autoBuy(s);
  }
  const offlineCap = s => (6 + 2 * shopLv(s, 'night')) * 3600;
  function offline(s, away){
    away = Math.max(0, Math.min(away, offlineCap(s)));
    const r = baseRate(s) * away * SHOP[2].eff(shopLv(s, 'night'));
    s.c += r; s.run += r; s.tot += r; return r;
  }
  const pgain = s => s.run >= 1e6 ? Math.max(0, Math.floor(Math.sqrt(s.tot / 2.5e5)) - s.bpAll) : 0;
  function prestige(s){
    const g = pgain(s); if (g < 1) return 0;
    const keep = { bp: s.bp + g, bpAll: s.bpAll + g, sh: s.sh, tot: s.tot, prest: s.prest + 1, taps: s.taps, t: s.t, ts: s.ts, best: Math.max(s.best, cps(s)) };
    const n = fresh(); Object.assign(n, keep); n.c = SHOP[0].eff(shopLv(n, 'warm'));
    for (const k of Object.keys(s)) delete s[k]; Object.assign(s, n); return g;
  }
  function buyShop(s, id){
    const it = SHOP.find(x => x.id === id), l = it ? shopLv(s, id) : 0;
    if (!it || l >= it.max || s.bp < Math.ceil(it.cost(l))) return false;
    s.bp -= Math.ceil(it.cost(l)); s.sh[id] = l + 1; return true;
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
  const fmtTime = sec => sec < 60 ? Math.round(sec) + 's' : sec < 3600 ? Math.floor(sec / 60) + 'm ' + Math.round(sec % 60) + 's' : Math.floor(sec / 3600) + 'h ' + Math.floor(sec % 3600 / 60) + 'm';

  /* ---------- drawing ---------- */
  function gearPath(g, x, y, r, teeth, rot){
    g.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const a = rot + i * Math.PI / teeth, rr = i % 2 ? r * .8 : r;
      const a0 = a - Math.PI / teeth * .5, a1 = a + Math.PI / teeth * .5;
      g.lineTo(x + Math.cos(a0) * rr, y + Math.sin(a0) * rr); g.lineTo(x + Math.cos(a1) * rr, y + Math.sin(a1) * rr);
    }
    g.closePath();
  }
  function drawGear(g, x, y, r, teeth, rot, fill, dashed){
    gearPath(g, x, y, r, teeth, rot);
    if (dashed) { g.setLineDash([4, 3]); g.lineWidth = 1.6; g.strokeStyle = '#8e897d'; g.stroke(); g.setLineDash([]); return; }
    g.fillStyle = fill; g.fill(); g.lineWidth = 2.4; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke();
    g.beginPath(); g.arc(x, y, r * .32, 0, 7); g.fillStyle = '#faf8f3'; g.fill(); g.lineWidth = 2; g.stroke();
  }

  /* ---------- screen ---------- */
  const CSS = `.g-gear-works .gw-wrap{width:100%;max-width:460px;height:100%;display:flex;flex-direction:column;gap:6px;min-height:0}
.g-gear-works .gw-top{flex:none;display:flex;align-items:center;gap:10px}
.g-gear-works .gw-big{flex:1;text-align:left}
.g-gear-works .gw-big b{display:block;font:700 30px/1.05 Georgia,serif;font-variant-numeric:tabular-nums}
.g-gear-works .gw-big span{font-size:12.5px;color:#6f6b63}
.g-gear-works .gw-crank{flex:none;width:92px;height:56px;border:1.5px solid #1a1a1a;border-radius:10px;background:#1a1a1a;color:#faf8f3;font:700 13px system-ui,sans-serif;cursor:pointer;line-height:1.2}
.g-gear-works .gw-crank small{display:block;font:600 11px system-ui,sans-serif;opacity:.8}
.g-gear-works .gw-crank:active{transform:translateY(1px)}
.g-gear-works .gw-cv{flex:none;display:block;width:100%;border:1.5px solid #1a1a1a;border-radius:8px;background:#fff}
.g-gear-works .gw-tabs{flex:none;display:flex;gap:6px}
.g-gear-works .gw-tab{flex:1;min-height:38px;border:1.5px solid #1a1a1a;border-radius:999px;background:transparent;font:600 13px system-ui,sans-serif;color:#1a1a1a;cursor:pointer;position:relative}
.g-gear-works .gw-tab.on{background:#1a1a1a;color:#faf8f3}
.g-gear-works .gw-tab i{position:absolute;right:8px;top:6px;width:7px;height:7px;border-radius:50%;background:#c4503e}
.g-gear-works .gw-amt{flex:none;display:flex;gap:6px;align-items:center;font:600 12px system-ui,sans-serif;color:#6f6b63}
.g-gear-works .gw-amt button{min-width:44px;min-height:30px;border:1.5px solid #bdb6a5;border-radius:999px;background:#fff;font:600 12px system-ui,sans-serif;color:#1a1a1a;cursor:pointer}
.g-gear-works .gw-amt button.on{border-color:#1a1a1a;background:#1a1a1a;color:#faf8f3}
.g-gear-works .gw-list{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:6px;padding-bottom:6px}
.g-gear-works .gw-row{display:flex;align-items:center;gap:10px;padding:8px 10px;border:1.5px solid #d9d4c8;border-radius:10px;background:#fff;text-align:left;cursor:pointer;font:inherit;color:#1a1a1a;width:100%}
.g-gear-works .gw-row.ok{border-color:#1a1a1a}
.g-gear-works .gw-row:disabled{opacity:.55;cursor:default}
.g-gear-works .gw-row .ic{flex:none;width:34px;height:34px}
.g-gear-works .gw-row .tx{flex:1;min-width:0}
.g-gear-works .gw-row b{display:block;font:700 14px system-ui,sans-serif}
.g-gear-works .gw-row small{display:block;font-size:11.5px;color:#6f6b63;line-height:1.3}
.g-gear-works .gw-row .pr{flex:none;font:700 13px Georgia,serif;text-align:right;font-variant-numeric:tabular-nums}
.g-gear-works .gw-card{padding:12px;border:1.5px solid #1a1a1a;border-radius:10px;background:#faf8f3;font-size:13.5px}
.g-gear-works .gw-card h4{margin:0 0 4px;font:700 17px Georgia,serif}
.g-gear-works .gw-btn{min-height:42px;padding:0 16px;border:1.5px solid #1a1a1a;border-radius:999px;background:#1a1a1a;color:#faf8f3;font:600 14px system-ui,sans-serif;cursor:pointer;margin-top:8px}
.g-gear-works .gw-btn:disabled{opacity:.35}
.g-gear-works .gw-away{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(250,248,243,.9);z-index:5}
.g-gear-works .gw-away .gw-card{max-width:300px;text-align:center}
.g-gear-works .kit-stage{padding:6px 10px}`;

  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit, k = kit.frame(el); k.root.classList.add('g-gear-works');
    const how = A.ui.howTo(el, { title: 'Gear Works', key: 'gear-works', steps: ['Buy machines. Each one makes cogs every second, even when you are away.', 'Owning 10, 25, 50, 100 of one machine doubles that machine. Tune-ups double it again.', 'Turn the crank for a quick boost. Overdrive triples output for 20 seconds.', 'When growth slows, Recalibrate. You trade this run for Blueprints: a permanent boost and new upgrades.'] });
    let s = Object.assign(fresh(), ctx.save.get(SAVE_KEY, null) || {});
    if (!s.m || s.m.length !== MAC.length) s = fresh();
    s.mu = s.mu || new Array(MAC.length).fill(0); s.sh = s.sh || {};
    const nowSec = () => Date.now() / 1000;
    let tab = 'mac', amt = ctx.save.get('amt', 1), raf = 0, last = performance.now(), acc = 0, saveT = 0, uiT = 0, belt = 0, rot = 0, away = null, bumps = [], rows = [], rowSig = '', fx = [];
    const wrap = document.createElement('div'); wrap.className = 'gw-wrap'; k.stage.append(wrap);
    // offline progress
    if (s.ts) { const gone = nowSec() - s.ts; if (gone > 30) { const before = s.c, r = offline(s, gone); away = { gone: Math.min(gone, offlineCap(s)), r }; } }
    s.ts = nowSec();
    // layout
    const top = document.createElement('div'); top.className = 'gw-top';
    const big = document.createElement('div'); big.className = 'gw-big'; const bigN = document.createElement('b'), bigS = document.createElement('span'); big.append(bigN, bigS);
    const crank = document.createElement('button'); crank.type = 'button'; crank.className = 'gw-crank'; const crankS = document.createElement('small'); crank.append('Crank', crankS);
    top.append(big, crank);
    const cvs = document.createElement('canvas'); cvs.className = 'gw-cv'; const CW = 420, CH = 170; cvs.width = CW * 2; cvs.height = CH * 2; cvs.style.aspectRatio = CW + '/' + CH;
    const tabs = document.createElement('div'); tabs.className = 'gw-tabs';
    const tb = {}; for (const [id, label] of [['mac', 'Machines'], ['up', 'Upgrades'], ['bp', 'Blueprints']]) { const b = document.createElement('button'); b.type = 'button'; b.className = 'gw-tab'; b.textContent = label; b.onclick = () => { tab = id; ctx.sfx('tap'); rowSig = ''; refresh(true); }; tabs.append(b); tb[id] = b; }
    const amtBar = document.createElement('div'); amtBar.className = 'gw-amt'; amtBar.append('Buy');
    const amtB = []; for (const v of [1, 10, 100, 'Max']) { const b = document.createElement('button'); b.type = 'button'; b.textContent = v === 'Max' ? 'Max' : 'x' + v; b.onclick = () => { amt = v; ctx.save.set('amt', v); ctx.sfx('tap'); refresh(true); }; amtBar.append(b); amtB.push([b, v]); }
    const list = document.createElement('div'); list.className = 'gw-list';
    wrap.append(top, cvs, tabs, amtBar, list);
    if (away && away.r > 0) {
      const o = document.createElement('div'); o.className = 'gw-away'; const c = document.createElement('div'); c.className = 'gw-card';
      c.innerHTML = '<h4>Welcome back</h4><div></div>'; c.lastChild.textContent = 'Away for ' + fmtTime(away.gone) + ' at ' + Math.round(SHOP[2].eff(shopLv(s, 'night')) * 100) + '% output. The machines made ' + fmt(away.r) + ' cogs.';
      const b = document.createElement('button'); b.type = 'button'; b.className = 'gw-btn'; b.textContent = 'Collect'; b.onclick = () => { o.remove(); ctx.sfx('good'); }; c.append(b); o.append(c); el.append(o); ctx.sfx('good');
    }
    crank.onclick = () => { const v = tap(s); ctx.sfx('tick'); bumps.push({ t: 0, v }); refresh(); };

    const icon = i => { const c = document.createElement('canvas'); c.width = c.height = 68; c.className = 'ic'; const g = c.getContext('2d'); drawGear(g, 34, 34, 28, 6 + i, .2, COL[i], false); return c; };
    function build(){
      list.textContent = ''; rows = [];
      const mk = (iconEl, title, sub, onClick) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'gw-row';
        const tx = document.createElement('div'); tx.className = 'tx'; const t = document.createElement('b'), sm = document.createElement('small'); tx.append(t, sm);
        const pr = document.createElement('div'); pr.className = 'pr';
        if (iconEl) b.append(iconEl); b.append(tx, pr); b.onclick = onClick; list.append(b);
        const r = { b, t, sm, pr }; rows.push(r); return r;
      };
      if (tab === 'mac') MAC.forEach((m, i) => { const r = mk(icon(i), m.n, '', () => { const n = amt === 'Max' ? maxBuy(s, i) : amt; if (buy(s, i, n)) { ctx.sfx('place'); fx.push({ i, t: 0 }); } else ctx.sfx('bad'); refresh(true); }); r.i = i; });
      else if (tab === 'up') {
        ALL.forEach((u, q) => { const r = mk(null, u.n, 'All machines x' + u.mult, () => { if (buyUp(s, q)) ctx.sfx('good'); else ctx.sfx('bad'); refresh(true); }); r.q = q; r.kind = 'all'; });
        MAC.forEach((m, i) => { const r = mk(icon(i), '', '', () => { if (buyTune(s, i)) ctx.sfx('good'); else ctx.sfx('bad'); refresh(true); }); r.i = i; r.kind = 'tune'; });
      } else {
        const card = document.createElement('div'); card.className = 'gw-card'; const h = document.createElement('h4'), p = document.createElement('div'), bt = document.createElement('button');
        bt.type = 'button'; bt.className = 'gw-btn'; card.append(h, p, bt); list.append(card); rows.push({ card: 1, h, p, bt });
        bt.onclick = () => { const g = pgain(s); if (g < 1) { ctx.sfx('bad'); return; } if (confirmPrestige()) { prestige(s); ctx.sfx('win'); save(); rowSig = ''; refresh(true); } };
        SHOP.forEach(it => { const r = mk(null, it.n, it.info, () => { if (buyShop(s, it.id)) ctx.sfx('good'); else ctx.sfx('bad'); refresh(true); }); r.id = it.id; });
      }
      for (const [b, v] of amtB) b.style.display = tab === 'mac' ? '' : 'none'; amtBar.style.display = tab === 'mac' ? '' : 'none';
    }
    let armed = 0;
    function confirmPrestige(){ if (armed && performance.now() - armed < 4000) { armed = 0; return true; } armed = performance.now(); refresh(true); return false; }
    function refresh(force){
      const sig = tab; if (sig !== rowSig) { rowSig = sig; build(); force = true; }
      bigN.textContent = fmt(s.c) + ' cogs'; bigS.textContent = fmt(cps(s)) + ' per second' + (s.od > 0 ? ' (overdrive ' + Math.ceil(s.od) + 's)' : '') + (s.bpAll ? ' | ' + s.bp + ' blueprints' : '');
      crankS.textContent = '+' + fmt(tapValue(s));
      k.stats([['Cogs/s', fmt(cps(s))], ['Total', fmt(s.tot)], ['Runs', s.prest + 1]]);
      for (const id in tb) tb[id].classList.toggle('on', id === tab);
      tb.bp.innerHTML = 'Blueprints'; if (pgain(s) >= 1) { const d = document.createElement('i'); tb.bp.append(d); }
      for (const [b, v] of amtB) b.classList.toggle('on', v === amt);
      k.note('Cogs are earned every second. Spend them on the machine that pays back fastest.');
      for (const r of rows) {
        if (r.card) {
          const g = pgain(s);
          r.h.textContent = 'Recalibrate'; r.p.textContent = g >= 1 ? 'Reset this run for ' + g + ' more blueprint' + (g === 1 ? '' : 's') + '. Blueprints boost all output forever (now x' + fmt(bpMult(s)) + '). You keep blueprints and shop upgrades.' : 'Earn 1M cogs in one run to Recalibrate. This run: ' + fmt(s.run) + '.';
          r.bt.disabled = g < 1; r.bt.textContent = armed && performance.now() - armed < 4000 ? 'Tap again to confirm' : 'Recalibrate for ' + g; continue;
        }
        if (tab === 'mac') {
          const i = r.i, m = MAC[i], n = amt === 'Max' ? Math.max(1, maxBuy(s, i)) : amt, c = cost(s, i, n), mm = mile(s.m[i]), nm = nextMile(s.m[i]);
          r.t.textContent = m.n + '  x' + s.m[i];
          const each = m.rate * mm * tuneMult(s, i) * upMult(s) * bpMult(s);
          r.sm.textContent = 'Each makes ' + fmt(each) + '/s' + (s.m[i] ? ', all ' + fmt(machineRate(s, i) * upMult(s) * bpMult(s)) + '/s' : '') + (nm ? '. x2 at ' + nm : '');
          r.pr.textContent = (amt === 'Max' ? 'Buy ' + maxBuy(s, i) + '\n' : '') + fmt(c); r.pr.style.whiteSpace = 'pre';
          r.b.disabled = c > s.c; r.b.classList.toggle('ok', c <= s.c);
        } else if (tab === 'up') {
          if (r.kind === 'all') { const have = s.up & (1 << r.q), u = ALL[r.q]; r.t.textContent = u.n; r.sm.textContent = 'All machines x' + u.mult; r.pr.textContent = have ? 'Owned' : fmt(u.cost); r.b.disabled = !!have || s.c < u.cost; r.b.classList.toggle('ok', !have && s.c >= u.cost); r.b.style.display = ''; }
          else { const lv = s.mu[r.i] || 0, t = TUNE[lv]; if (!t) { r.b.style.display = 'none'; continue; } r.b.style.display = ''; const c = tuneCost(r.i, lv); r.t.textContent = MAC[r.i].n + ': ' + t.n; r.sm.textContent = 'Output x' + t.mult + (s.m[r.i] < t.own ? '. Needs ' + t.own + ' owned' : ''); r.pr.textContent = fmt(c); r.b.disabled = s.m[r.i] < t.own || s.c < c; r.b.classList.toggle('ok', !r.b.disabled); }
        } else {
          const it = SHOP.find(x => x.id === r.id), l = shopLv(s, it.id);
          r.t.textContent = it.n + '  ' + l + '/' + it.max; r.pr.textContent = l >= it.max ? 'Max' : Math.ceil(it.cost(l)) + ' BP'; r.b.disabled = l >= it.max || s.bp < Math.ceil(it.cost(l)); r.b.classList.toggle('ok', !r.b.disabled);
        }
      }
      const od = document.createElement('div');
      k.buttons([{ label: 'Rules', onClick: () => how.show() }, { label: s.od > 0 ? 'Overdrive ' + Math.ceil(s.od) + 's' : s.odcd > 0 ? 'Overdrive ' + fmtTime(s.odcd) : 'Overdrive x3', disabled: s.od > 0 || s.odcd > 0, primary: !(s.od > 0 || s.odcd > 0), onClick: () => { if (overdrive(s)) ctx.sfx('whoosh'); refresh(true); } }]);
    }
    const tuneMult = (s2, i) => { let m = 1; for (let q = 0; q < (s2.mu[i] || 0); q++) m *= TUNE[q].mult; return m; };
    function save(){ s.ts = nowSec(); ctx.save.set(SAVE_KEY, s); }
    // diagram
    function draw(){
      const g = cvs.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, CW, CH); g.fillStyle = '#fff'; g.fillRect(0, 0, CW, CH);
      const cols = 5, cw = CW / cols, rh = (CH - 26) / 2, pos = i => { const row = i < 5 ? 0 : 1, c = row ? 4 - (i - 5) : i; return [cw * (c + .5) - (row ? 0 : 0), rh * (row + .5) - 4]; };
      // belts
      g.strokeStyle = INK; g.lineWidth = 2; g.lineJoin = 'round';
      const pts = MAC.map((m, i) => pos(i));
      g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke();
      // flow dots
      const total = baseRate(s);
      for (let i = 0; i + 1 < MAC.length; i++) {
        if (!s.m[i]) continue;
        const a = pts[i], b = pts[i + 1], n = Math.min(5, 1 + Math.floor(Math.log10(1 + s.m[i])));
        for (let q = 0; q < n; q++) { const t = ((belt * .5 + q / n) % 1); g.fillStyle = COL[i]; g.beginPath(); g.arc(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 3.4, 0, 7); g.fill(); g.lineWidth = 1.4; g.strokeStyle = INK; g.stroke(); }
      }
      // gears
      MAC.forEach((m, i) => {
        const [x, y] = pos(i), r = 15 + i * 1.1, own = s.m[i] > 0, dir = i % 2 ? -1 : 1;
        let sc = 1; const f = fx.find(q => q.i === i); if (f) sc = 1 + .25 * Math.sin(Math.min(1, f.t / .3) * Math.PI);
        drawGear(g, x, y, r * sc, 6 + i, own ? rot * dir * (1.2 - i * .06) : 0, COL[i], !own);
        g.fillStyle = INK; g.font = '700 11px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(own ? 'x' + s.m[i] : m.n.split(' ')[0], x, y + r + 12);
      });
      // output tray
      g.fillStyle = '#efe9d8'; g.fillRect(CW / 2 - 70, CH - 22, 140, 18); g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(CW / 2 - 70, CH - 22, 140, 18); g.fillStyle = INK; g.font = '700 11px Georgia,serif'; g.textAlign = 'center'; g.fillText('Output bin: ' + fmt(total) + '/s', CW / 2, CH - 9);
      for (const b of bumps) { g.globalAlpha = 1 - b.t / .7; g.fillStyle = INK; g.font = '700 13px Georgia,serif'; g.fillText('+' + fmt(b.v), CW / 2, CH / 2 - b.t * 40); g.globalAlpha = 1; }
    }
    function frame(now){
      raf = requestAnimationFrame(frame);
      const dt = Math.min(1, (now - last) / 1000); last = now;
      advance(s, dt); belt += dt; rot += dt * (s.od > 0 ? 2.4 : 1.2);
      for (const b of bumps) b.t += dt; bumps = bumps.filter(b => b.t < .7); for (const f of fx) f.t += dt; fx = fx.filter(f => f.t < .3);
      uiT += dt; saveT += dt;
      if (uiT > .25) { uiT = 0; refresh(); }
      if (saveT > 5) { saveT = 0; save(); }
      draw();
    }
    const vis = () => { if (document.hidden) save(); else { const gone = nowSec() - (s.ts || nowSec()); if (gone > 20) offline(s, gone); s.ts = nowSec(); } };
    document.addEventListener('visibilitychange', vis);
    refresh(true); raf = requestAnimationFrame(frame);
    return { destroy(){ cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); save(); how.close(); el.querySelectorAll('.gw-away').forEach(n => n.remove()); k.destroy(); } };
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
    how: 'An idle factory. Buy machines that make cogs every second, even while you are away. Hit milestones for double output, then Recalibrate for permanent Blueprints and a faster next run. It never ends.',
    colors: ['#e3b23c', '#1a1a1a'], kind: 'solo', modes: [],
    cover, mount,
    sim: { MAC, ALL, TUNE, SHOP, GROW, fresh, cps, baseRate, cost, maxBuy, buy, buyUp, buyTune, tuneCost, tap, tapValue, advance, offline, offlineCap, prestige, pgain, buyShop, overdrive, fmt, fmtTime, mile, machineRate, upMult, bpMult, autoBuy }
  });
})();
