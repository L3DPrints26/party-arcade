/* Dice Poker: five dice, three rolls, thirteen boxes. 1 to 4 players, five bot levels. */
(function(){
  'use strict';
  const A = Arcade;
  const CATS = ['Ones', 'Twos', 'Threes', 'Fours', 'Fives', 'Sixes', 'Three of a kind', 'Four of a kind', 'Full house', 'Small straight', 'Large straight', 'Five of a kind', 'Chance'];
  const HINTS = ['Sum of ones', 'Sum of twos', 'Sum of threes', 'Sum of fours', 'Sum of fives', 'Sum of sixes', 'Sum of all', 'Sum of all', '25', '30', '40', '50', 'Sum of all'];
  const FIVE = 11, BONUS_AT = 63, BONUS = 35;

  /* ---------- scoring ---------- */
  const counts = d => { const c = [0, 0, 0, 0, 0, 0, 0]; d.forEach(v => c[v]++); return c; };
  const isFive = d => d[0] > 0 && d.every(v => v === d[0]);
  // joker: an extra five of a kind, with its own box already used, counts as a full house or straight
  function rawScore(cat, d, joker){
    const c = counts(d), sum = d.reduce((a, b) => a + b, 0), most = Math.max(...c.slice(1));
    if (cat < 6) return c[cat + 1] * (cat + 1);
    if (cat === 6) return most >= 3 ? sum : 0;
    if (cat === 7) return most >= 4 ? sum : 0;
    if (cat === 8) return joker || (c.includes(3) && c.includes(2)) || most === 5 ? 25 : 0;
    const run = n => { let k = 0; for (let v = 1; v <= 6; v++) { k = c[v] ? k + 1 : 0; if (k >= n) return true; } return false; };
    if (cat === 9) return joker || run(4) ? 30 : 0;
    if (cat === 10) return joker || run(5) ? 40 : 0;
    if (cat === FIVE) return most === 5 ? 50 : 0;
    return sum;
  }
  // Which boxes may this roll go in, and for how much?
  function options(card, dice){
    const out = {};
    const joker = isFive(dice) && card[FIVE] != null;
    let open = card.map((v, i) => v == null ? i : -1).filter(i => i >= 0);
    if (joker) {
      const upper = dice[0] - 1;
      if (card[upper] == null) open = [upper];
      else if (open.some(i => i >= 6)) open = open.filter(i => i >= 6);
    }
    open.forEach(i => { out[i] = rawScore(i, dice, joker); });
    return out;
  }
  const upperSum = card => card.slice(0, 6).reduce((a, v) => a + (v || 0), 0);
  const total = (card, extra) => card.reduce((a, v) => a + (v || 0), 0) + (upperSum(card) >= BONUS_AT ? BONUS : 0) + (extra || 0);

  /* ---------- bot: exact odds within a turn ---------- */
  const HANDS = [], KEEPS = [];             // sorted dice lists: all 252 hands, all 462 things you can keep
  const handIndex = {}, keepIndex = {};
  (function build(){
    const rec = (start, cur) => {
      const key = cur.join('');
      keepIndex[key] = KEEPS.length; KEEPS.push(cur.slice());
      if (cur.length === 5) { handIndex[key] = HANDS.length; HANDS.push(cur.slice()); return; }
      for (let v = start; v <= 6; v++) { cur.push(v); rec(v, cur); cur.pop(); }
    };
    rec(1, []);
  })();
  let ODDS = null, SUBS = null;
  function tables(){
    if (ODDS) return;
    // ODDS[keep] = [[hand, probability]]
    ODDS = KEEPS.map(k => {
      const n = 5 - k.length, m = {}, tot = Math.pow(6, n);
      for (let x = 0; x < tot; x++) {
        const d = k.slice(); let v = x;
        for (let i = 0; i < n; i++) { d.push(v % 6 + 1); v = Math.floor(v / 6); }
        const h = handIndex[d.sort().join('')];
        m[h] = (m[h] || 0) + 1 / tot;
      }
      return Object.keys(m).map(h => [+h, m[h]]);
    });
    SUBS = HANDS.map(h => {
      const set = new Set();
      for (let mask = 0; mask < 32; mask++) set.add(keepIndex[h.filter((_, i) => mask >> i & 1).join('')]);
      return [...set];
    });
  }
  // What a box is normally worth if saved for later.
  const PAR = [.5, 4, 7, 10, 13, 16, 22, 9, 20, 25, 25, 9, 23];
  function worth(card, dice, cat, pts, level){
    if (level <= 2) return pts;
    let u = pts - PAR[cat] * (level === 3 ? .6 : 1);
    if (cat < 6 && level >= 4) {
      const need = BONUS_AT - upperSum(card);
      if (need > 0) u += (pts - 3 * (cat + 1)) * (level === 5 ? 1.2 : .45) + (pts >= need ? BONUS : 0);
    }
    if (isFive(dice) && card[FIVE] === 50) u += 100;
    return u;
  }
  function bestBox(card, dice, level){
    const o = options(card, dice);
    let best = null, val = -Infinity;
    for (const k in o) { const v = worth(card, dice, +k, o[k], level); if (v > val) { val = v; best = +k; } }
    return { cat: best, val };
  }
  // Keep the dice with the best expected outcome. rolls = rolls still to come.
  function bestKeep(card, dice, rolls, level){
    tables();
    let value = HANDS.map(h => bestBox(card, h, level).val);
    const keepValue = v => ODDS.map(list => list.reduce((a, [h, p]) => a + v[h] * p, 0));
    let kv = keepValue(value);
    if (rolls > 1 && level >= 4) { value = HANDS.map((h, i) => Math.max(...SUBS[i].map(k => kv[k]))); kv = keepValue(value); }
    const subs = SUBS[handIndex[dice.slice().sort().join('')]];
    let best = subs[0];
    subs.forEach(k => { if (kv[k] > kv[best]) best = k; });
    return KEEPS[best];
  }
  const holdFor = (dice, keep) => { const left = keep.slice(); return dice.map(v => { const i = left.indexOf(v); if (i < 0) return false; left.splice(i, 1); return true; }); };

  function ai(s, p, diff){
    if (s.over || s.turn !== p) return null;
    diff = diff || 3;
    const a = think(s, p, diff);
    // rolling with every die kept is not a move
    return a.k === 'roll' && s.rolls && a.hold.every(Boolean) ? { k: 'score', cat: bestBox(s.cards[p], s.dice, diff).cat } : a;
  }
  function think(s, p, diff){
    if (!s.rolls) return { k: 'roll', hold: [false, false, false, false, false] };
    const card = s.cards[p], dice = s.dice, left = 3 - s.rolls, r = Math.random;
    const c = counts(dice);
    let common = 6;
    for (let v = 6; v >= 1; v--) if (c[v] > c[common]) common = v;
    if (diff === 1) {
      // beginner: often settles early, keeps matching dice, picks a box without much thought
      if (left && r() < .65) return { k: 'roll', hold: dice.map(v => v === common ? r() > .2 : r() < .15) };
      const o = options(card, dice), keys = Object.keys(o).map(Number);
      const scoring = keys.filter(k => o[k] > 0).sort((a, b) => o[b] - o[a]);
      const pick = scoring.length && r() < .65 ? scoring[0] : (scoring.length ? scoring : keys)[Math.floor(r() * (scoring.length || keys.length))];
      return { k: 'score', cat: pick };
    }
    if (diff === 2) {
      const have = options(card, dice);
      // easy: chases matching numbers only, and sometimes drops a die it should have kept
      if (left && !((have[10] || 0) > 0 || (have[FIVE] || 0) > 0 || (have[8] || 0) > 0)) return { k: 'roll', hold: dice.map(v => v === common && r() > .2) };
      return { k: 'score', cat: bestBox(card, dice, 2).cat };
    }
    // normal goes with its gut half the time; hard slips now and then
    const gut = r() < (diff === 3 ? .5 : diff === 4 ? .3 : 0);
    if (left) {
      const keep = gut ? dice.filter(v => v === common) : bestKeep(card, dice, left, diff);
      if (keep.length < 5) return { k: 'roll', hold: holdFor(dice, keep) };
    }
    return { k: 'score', cat: bestBox(card, dice, gut && diff === 3 ? 2 : diff).cat };
  }

  /* ---------- rules ---------- */
  function init(players){
    return { n: players.length, turn: 0, round: 1, rolls: 0, dice: [1, 2, 3, 4, 5], held: [false, false, false, false, false], seq: 0,
      cards: players.map(() => Array(13).fill(null)), extra: players.map(() => 0), hist: players.map(() => [0]), last: null, over: false };
  }
  function action(s, p, a){
    if (!a || s.over || p !== s.turn) return null;
    if (a.k === 'roll') {
      if (s.rolls >= 3 || !Array.isArray(a.hold)) return null;
      const hold = s.dice.map((_, i) => s.rolls > 0 && !!a.hold[i]);
      if (hold.every(Boolean)) return null;
      s.dice = s.dice.map((v, i) => hold[i] ? v : 1 + Math.floor(Math.random() * 6));
      s.held = hold; s.rolls++; s.seq++; s.last = null;
      return s;
    }
    if (a.k === 'score') {
      if (!s.rolls) return null;
      const card = s.cards[p], o = options(card, s.dice);
      if (!Number.isInteger(a.cat) || o[a.cat] == null) return null;
      const bonus = isFive(s.dice) && card[FIVE] === 50 ? 100 : 0;
      card[a.cat] = o[a.cat]; s.extra[p] += bonus;
      s.hist[p].push(total(card, s.extra[p]));
      s.last = { p, cat: a.cat, pts: o[a.cat], bonus };
      s.rolls = 0; s.held = [false, false, false, false, false]; s.seq++;
      s.turn = (p + 1) % s.n;
      if (s.turn === 0) s.round++;
      if (s.cards.every(c => c.every(v => v != null))) { s.over = true; s.round = 13; }
      return s;
    }
    return null;
  }
  function result(s){
    if (!s.over) return null;
    const scores = s.cards.map((c, i) => total(c, s.extra[i]));
    if (s.n === 1) return { winner: null, draw: false, text: 'You scored ' + scores[0], scores };
    const top = Math.max(...scores), w = scores.map((v, i) => v === top ? i : -1).filter(i => i >= 0);
    return { winner: w.length === 1 ? w[0] : null, draw: w.length > 1, text: w.length > 1 ? 'Tied at ' + top : 'Winning score ' + top, scores };
  }

  /* ---------- view ---------- */
  const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
  const SEAT = ['#3b6ea8', '#c4503e', '#4d8a5c', '#76589e'];

  A.css(`
.g-dice-poker .kit-stage{padding:6px 10px 0;align-items:stretch;flex-direction:column;justify-content:flex-start}
.g-dice-poker .dp-card{flex:1;min-height:0;width:100%;max-width:520px;margin:0 auto;display:grid;border-top:2px solid var(--ink);border-bottom:2px solid var(--ink)}
.g-dice-poker .dp-row{display:grid;grid-template-columns:minmax(0,1.7fr) repeat(var(--n),minmax(0,1fr));min-height:0;border-bottom:1px solid var(--line)}
.g-dice-poker .dp-row:last-child{border-bottom:0}
.g-dice-poker .dp-row.sep{border-bottom:1.5px solid var(--ink)}
.g-dice-poker .dp-name{display:flex;align-items:center;gap:8px;padding:0 4px;overflow:hidden;white-space:nowrap}
.g-dice-poker .dp-name small{color:var(--mute);font-size:11px;overflow:hidden;text-overflow:ellipsis}
.g-dice-poker .dp-cell{display:flex;align-items:center;justify-content:center;border:0;border-left:1px solid var(--line);background:transparent;padding:0;margin:0;min-width:0;font:600 16px Georgia,serif;color:var(--ink);font-variant-numeric:tabular-nums;overflow:hidden;white-space:nowrap}
.g-dice-poker .dp-cell.turn{background:#f0ecdf}
.g-dice-poker .dp-cell.can{color:#9a958a;cursor:pointer;font-weight:400}
.g-dice-poker .dp-cell.can.pos{color:var(--blue);font-weight:700}
.g-dice-poker .dp-cell.can:hover{background:#e8e2d0}
.g-dice-poker .dp-cell.pick{background:var(--ink)!important;color:var(--paper)!important}
.g-dice-poker .dp-cell.fresh{animation:dp-in .6s ease-out}
@keyframes dp-in{0%{background:var(--yellow)}60%{background:var(--yellow)}100%{background:transparent}}
.g-dice-poker .dp-head .dp-cell{font:600 12px system-ui;padding:0 3px;border-bottom:3px solid transparent}
.g-dice-poker .dp-head .dp-cell span{overflow:hidden;text-overflow:ellipsis}
.g-dice-poker .dp-total .dp-cell{font-size:20px;font-weight:700}
.g-dice-poker .dp-total .dp-name{font-weight:700}
.g-dice-poker .dp-dice{flex:none;display:flex;justify-content:center;gap:10px;padding:14px 0 6px}
.g-dice-poker .dp-die{width:min(58px,15vw);aspect-ratio:1;display:grid;grid-template:repeat(3,1fr)/repeat(3,1fr);padding:7px;border:2px solid var(--ink);border-radius:11px;background:var(--tile);cursor:pointer;transition:transform .18s cubic-bezier(.2,.9,.3,1.25)}
.g-dice-poker .dp-die i{place-self:center;width:72%;aspect-ratio:1;border-radius:50%}
.g-dice-poker .dp-die i.on{background:var(--ink)}
.g-dice-poker .dp-die.held{background:var(--yellow);transform:translateY(-8px)}
.g-dice-poker .dp-die.blank{border-style:dashed;border-color:#b5afa1;background:transparent}
.g-dice-poker .dp-die.blank i{visibility:hidden}
.g-dice-poker .dp-die.rolling{animation:dp-roll .36s both}
@keyframes dp-roll{0%{transform:translateY(0) rotate(0);animation-timing-function:cubic-bezier(.2,.7,.3,1)}45%{transform:translateY(-18px) rotate(calc(var(--r,200deg)*.8));animation-timing-function:cubic-bezier(.5,0,.8,.5)}75%{transform:translateY(2px) rotate(var(--r,200deg));animation-timing-function:ease-out}90%{transform:translateY(-3px) rotate(calc(var(--r,200deg) + 6deg))}100%{transform:translateY(0) rotate(calc(var(--r,200deg) + 360deg))}}
.g-dice-poker .kit-note{min-height:27px}
.g-dice-poker .kit-btn.primary{min-width:150px}`);

  function mount(el, ctx){
    const K = A.kit, wrap = document.createElement('div');
    wrap.className = 'g-dice-poker'; wrap.style.cssText = 'position:absolute;inset:0'; el.append(wrap);
    const k = K.frame(wrap), an = K.anim(ctx, wrap), O = ctx.opts || {}, showPts = O.hints !== false, markLast = O.last === true;
    const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
    const card = mk('div', 'dp-card'), tray = mk('div', 'dp-dice');
    k.stage.append(card, tray);
    let s = null, hold = [false, false, false, false, false], pick = null, timers = [], reported = false, drawn = '';
    const dice = [0, 1, 2, 3, 4].map(i => {
      const d = mk('button', 'dp-die blank'); d.type = 'button';
      for (let j = 0; j < 9; j++) d.append(mk('i'));
      d.onclick = () => toggle(i);
      tray.append(d); return d;
    });
    const face = (i, v) => [...dice[i].children].forEach((c, j) => c.classList.toggle('on', PIPS[v].includes(j)));
    const mine = () => !!s && !s.over && ctx.isMine(s.turn) && !(ctx.players[s.turn] && ctx.players[s.turn].bot);

    function toggle(i){
      if (!mine() || !s.rolls || s.rolls >= 3) return;
      hold[i] = !hold[i]; ctx.sfx('tap'); paintDice(); paintControls();
    }
    function roll(){
      if (!mine() || s.rolls >= 3) return;
      if (s.rolls && hold.every(Boolean)) return ctx.sfx('bad');
      pick = null;
      ctx.send({ k: 'roll', hold: hold.slice() });
    }
    function choose(cat){
      if (!mine() || !s.rolls) return;
      if (options(s.cards[s.turn], s.dice)[cat] == null) return;
      if (pick === cat) return confirm();
      pick = cat; ctx.sfx('tap'); paintCard(); paintControls();
    }
    function confirm(){ if (pick != null && mine()) { const c = pick; pick = null; ctx.send({ k: 'score', cat: c }); } }

    function paintDice(){
      dice.forEach((d, i) => {
        const blank = !s.rolls;
        d.classList.toggle('blank', blank);
        d.classList.toggle('held', !blank && (mine() ? hold[i] : s.held[i]));
        d.setAttribute('aria-label', blank ? 'Die' : 'Die showing ' + s.dice[i]);
      });
    }
    const nameOf = p => ctx.players.length === 1 ? 'Score' : p === ctx.me ? 'You' : ctx.name(p).replace(/^Bot /, '');
    function row(cls, label, hint){
      const r = mk('div', 'dp-row' + (cls ? ' ' + cls : ''));
      const n = mk('div', 'dp-name', label);
      if (hint) n.append(mk('small', '', hint));
      r.append(n); card.append(r); return r;
    }
    function paintCard(){
      const opts = !s.over && s.rolls ? options(s.cards[s.turn], s.dice) : {};
      card.textContent = '';
      card.style.setProperty('--n', s.n);
      card.style.gridTemplateRows = 'repeat(16,minmax(0,1fr))';
      const head = row('dp-head sep', '');
      head.firstChild.textContent = s.over ? 'Final' : 'Round ' + Math.min(13, s.round) + ' of 13';
      head.firstChild.style.cssText = 'font-size:12px;color:var(--mute)';
      for (let p = 0; p < s.n; p++) {
        const c = mk('div', 'dp-cell' + (p === s.turn && !s.over ? ' turn' : ''));
        c.append(mk('span', '', nameOf(p)));
        if (p === s.turn && !s.over) c.style.borderBottomColor = SEAT[p];
        head.append(c);
      }
      const cats = (from, to) => {
        for (let i = from; i < to; i++) {
          const r = row(i === 12 ? 'sep' : '', CATS[i], s.n < 3 ? HINTS[i] : '');
          for (let p = 0; p < s.n; p++) {
            const v = s.cards[p][i], can = p === s.turn && v == null && opts[i] != null && mine();
            const showing = p === s.turn && v == null && opts[i] != null;
            const c = mk(can ? 'button' : 'div', 'dp-cell' + (p === s.turn && !s.over ? ' turn' : ''));
            if (v != null) c.textContent = v;
            else if (showing) { c.classList.add('can'); if (showPts) { c.textContent = opts[i]; if (opts[i] > 0) c.classList.add('pos'); } }
            if (can) { c.type = 'button'; c.onclick = () => choose(i); c.setAttribute('aria-label', CATS[i] + ' ' + opts[i]); if (pick === i) c.classList.add('pick'); }
            if (markLast && s.last && s.last.p === p && s.last.cat === i && drawn !== 'l' + s.seq) c.classList.add('fresh');
            r.append(c);
          }
        }
      };
      cats(0, 6);
      const b = row('sep', 'Bonus', '35 at 63');
      for (let p = 0; p < s.n; p++) {
        const u = upperSum(s.cards[p]), c = mk('div', 'dp-cell' + (p === s.turn && !s.over ? ' turn' : ''), u >= BONUS_AT ? '+35' : u + '/63');
        if (u < BONUS_AT) c.style.cssText = 'font:12px system-ui;color:var(--mute)';
        b.append(c);
      }
      cats(6, 13);
      const t = row('dp-total', 'Total');
      for (let p = 0; p < s.n; p++) t.append(mk('div', 'dp-cell' + (p === s.turn && !s.over ? ' turn' : ''), String(total(s.cards[p], s.extra[p]))));
      drawn = 'l' + s.seq;
    }
    function paintControls(){
      if (s.over) { k.buttons([]); return; }
      if (!mine()) { k.buttons([{ label: nameOf(s.turn) + ' is rolling', disabled: true }]); return; }
      const list = [];
      if (s.rolls < 3) list.push({ label: s.rolls ? 'Roll again (' + (3 - s.rolls) + ')' : 'Roll', primary: pick == null, onClick: roll, disabled: s.rolls > 0 && hold.every(Boolean) });
      if (pick != null) list.push({ label: 'Score ' + options(s.cards[s.turn], s.dice)[pick], primary: true, onClick: confirm });
      else if (s.rolls === 3) list.push({ label: 'Pick a box above', disabled: true });
      k.buttons(list);
    }
    function note(){
      const l = s.last;
      if (s.over) return k.note('');
      if (markLast && l && l.p !== s.turn) return k.note((l.p === ctx.me ? 'You' : nameOf(l.p)) + ' scored ' + l.pts + ' in ' + CATS[l.cat] + (l.bonus ? ', plus 100 bonus' : ''));
      if (mine() && s.rolls && s.rolls < 3) return k.note(isFive(s.dice) ? 'Five of a kind' : 'Tap dice to keep them');
      if (mine() && !s.rolls) return k.note(s.n > 1 && ctx.me < 0 ? ctx.name(s.turn) + ', your turn' : 'Your turn');
      k.note(mine() && isFive(s.dice) ? 'Five of a kind' : '');
    }
    function finish(){
      if (reported) return;
      reported = true;
      const scores = s.cards.map((c, i) => total(c, s.extra[i]));
      if (s.n === 1) { const best = Math.max(scores[0], ctx.save.get('best', 0)); ctx.save.set('best', best); ctx.sfx('win'); }
      A.ui.report(wrap, {
        title: s.n === 1 ? scores[0] + ' points' : 'Final scores',
        sub: s.n === 1 ? 'Best ' + ctx.save.get('best', 0) : '',
        series: scores.map((_, p) => ({ name: nameOf(p), color: ['#6d9fd8', '#e0705e', '#6fb381', '#a58ad0'][p], data: s.hist[p] })),
        xLabel: 'Round', yLabel: 'Score',
        stats: scores.map((v, p) => [nameOf(p), v])
      });
    }

    ctx.onState((next, prev) => {
      const rolled = prev && next.seq !== prev.seq && next.rolls > 0;
      const scored = prev && next.seq !== prev.seq && next.rolls === 0;
      s = next;
      if (rolled) hold = s.held.slice();
      if (!s.rolls) { hold = [false, false, false, false, false]; pick = null; }
      timers.forEach(clearTimeout); timers = [];
      paintDice();
      dice.forEach((d, i) => {
        d.classList.remove('rolling');
        if (rolled && !s.held[i]) {
          d.style.setProperty('--r', (i % 2 ? -1 : 1) * (160 + Math.floor(Math.random() * 90)) + 'deg'); void d.offsetWidth; if (!an.rm) d.classList.add('rolling');
          [0, 70, 140].forEach(t => timers.push(setTimeout(() => face(i, 1 + Math.floor(Math.random() * 6)), t)));
          timers.push(setTimeout(() => face(i, s.dice[i]), 230 + i * 22)); timers.push(setTimeout(() => d.classList.remove('rolling'), 380 + i * 22));
        } else face(i, s.dice[i]);
      });
      if (rolled) { ctx.sfx('deal'); if (isFive(s.dice)) timers.push(setTimeout(() => ctx.sfx('good'), 320)); }
      if (scored) { ctx.sfx(s.last && s.last.pts ? 'place' : 'bad'); if (s.last && s.last.bonus) ctx.sfx('win'); }
      if (rolled) {
        // numbers appear when the dice land
        const rolls = s.rolls; s.rolls = 0; paintCard(); s.rolls = rolls;
        k.buttons([{ label: 'Rolling', disabled: true }]);
        timers.push(setTimeout(() => { paintCard(); paintControls(); note(); }, 340));
      } else { paintCard(); paintControls(); note(); }
      if (s.over) finish();
    });

    const unkey = K.keys((key, down) => {
      if (!down || !s) return;
      if (key === ' ' || key === 'r') roll();
      else if ('12345'.includes(key)) toggle(+key - 1);
      else if (key === 'Enter') confirm();
    });
    return { destroy(){ timers.forEach(clearTimeout); unkey(); k.destroy(); wrap.remove(); } };
  }

  A.register({
    id: 'dice-poker', title: 'Dice Poker', tagline: 'Five dice, three rolls, 13 boxes', cat: 'dice', kind: 'turn',
    players: { min: 1, max: 4 }, modes: ['ai', 'local', 'party'], pace: 650,
    how: 'Roll up to three times, keeping any dice you like, then score the result in one empty box. Thirteen rounds; 63 or more in the number boxes adds 35.',
    colors: ['#3b6ea8', '#132c4a'],
    cover(){
      const die = (x, y, rot, v, c) => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-70" y="-70" width="140" height="140" rx="26" fill="${c}" stroke="#1a1a1a" stroke-width="7"/>` +
        PIPS[v].map(i => `<circle cx="${(i % 3 - 1) * 36}" cy="${(Math.floor(i / 3) - 1) * 36}" r="13" fill="#1a1a1a"/>`).join('') + '</g>';
      return '<svg viewBox="0 0 512 512"><rect width="512" height="512" fill="#faf8f3"/>' + die(132, 150, -12, 5, '#fff') + die(330, 128, 9, 5, '#e3b23c') + die(250, 282, -4, 5, '#fff') + die(130, 390, 14, 5, '#e3b23c') + die(385, 372, -16, 5, '#fff') + '</svg>';
    },
    options: [
      ...(Arcade.kit ? [Arcade.kit.animOption] : []),
      { id: 'hints', label: 'Show points for open boxes', hint: 'Numbers appear in each box you could score in', type: 'toggle', default: true },
      { id: 'last', label: 'Mark the last move', hint: 'Flash the box just scored and say who scored it', type: 'toggle', default: false }
    ],
    init, action, result, ai, mount,
    _: { CATS, rawScore, options, total, upperSum, bestKeep }
  });
})();
