/* Math Sprint: quick mental-math duels. Everyone gets the same questions at their own pace, they get harder
   as you go, and the first to the goal wins. 2 to 8 players, bots at five speeds.

   Network: the host makes each player's current question and keeps the answers. A device only sees its own
   question; wrong answers freeze that player for a moment, so guessing does not pay. */
(function(){
  'use strict';
  const A = Arcade;
  if (A.kit && A.kit.paper) A.kit.paper.add('math-sprint');

  const LOCK_S = 1.4, COUNT_S = 3.5, LIMIT_S = 150, MAX_LEVEL = 9;
  const BOT_BASE = [6.5, 4.6, 3.2, 2.2, 1.5];     // seconds a bot needs for a level 0 question
  const BOT_SLIP = [.3, .2, .11, .05, .02];       // chance that a bot answers wrong
  const START = { easy: 0, normal: 0, hard: 2 }, STEP = { easy: 4, normal: 3, hard: 2 };

  /* ---------- the questions ---------- */
  function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // level 0 is gentle (sums up to 20); level 9 mixes all four operations in two steps
  // ops (optional): 'addsub' or 'muldiv' keep only that kind of question; anything else is the normal mix
  function problem(level, r, ops){
    if (ops !== 'addsub' && ops !== 'muldiv') return problem0(level, r);
    for (let i = 0; i < 40; i++) {
      const q = problem0(ops === 'addsub' ? Math.min(6, level) : Math.max(3, level), r), has = /[×÷]/.test(q.t);
      if (ops === 'muldiv' ? has : !has) return q;
    }
    return problem0(level, r);
  }
  function problem0(level, r){
    const ri = (a, b) => a + Math.floor(r() * (b - a + 1)), pickOne = a => a[Math.floor(r() * a.length)];
    const add = (lo, hi, lo2, hi2) => { const a = ri(lo, hi), b = ri(lo2, hi2); return { t: a + ' + ' + b, a: a + b }; };
    const sub = (lo, hi, lo2, hi2) => { let a = ri(lo, hi), b = ri(lo2, hi2); if (b > a) [a, b] = [b, a]; return { t: a + ' − ' + b, a: a - b }; };
    const mul = (lo, hi, lo2, hi2) => { const a = ri(lo, hi), b = ri(lo2, hi2); return { t: a + ' × ' + b, a: a * b }; };
    const div = (lo, hi, lo2, hi2) => { const b = ri(lo, hi), q = ri(lo2, hi2); return { t: b * q + ' ÷ ' + b, a: q }; };
    switch (Math.max(0, Math.min(MAX_LEVEL, level))) {
      case 0: return pickOne([() => add(2, 12, 2, 9), () => sub(8, 20, 2, 9)])();
      case 1: return pickOne([() => add(10, 40, 3, 19), () => sub(20, 60, 4, 19)])();
      case 2: return pickOne([() => mul(2, 5, 2, 9), () => add(20, 70, 10, 29), () => sub(30, 90, 5, 39)])();
      case 3: return pickOne([() => mul(3, 9, 3, 9), () => add(30, 80, 15, 49), () => sub(50, 99, 14, 49), () => div(2, 5, 2, 9)])();
      case 4: return pickOne([() => div(2, 9, 2, 9), () => mul(6, 9, 4, 9), () => add(50, 99, 25, 74), () => sub(60, 150, 29, 79)])();
      case 5: return pickOne([() => add(100, 500, 20, 300), () => sub(200, 900, 60, 500), () => mul(11, 12, 3, 12), () => div(3, 9, 5, 12)])();
      case 6: return pickOne([() => mul(11, 25, 3, 9), () => div(3, 12, 5, 15), () => add(250, 800, 100, 399), () => sub(400, 999, 111, 389)])();
      case 7: { const b = ri(2, 9), c = ri(2, 9), a = ri(2, 30); return pickOne([{ t: a + ' + ' + b + ' × ' + c, a: a + b * c }, { t: b * c + a + ' − ' + b + ' × ' + c, a: a }, mul(12, 19, 3, 9)]); }
      case 8: return pickOne([() => mul(12, 19, 6, 15), () => div(6, 15, 8, 19), () => mul(21, 35, 4, 9), () => sub(500, 1500, 177, 777)])();
      default: {
        const a = ri(2, 12), b = ri(2, 12), c = ri(2, 9);
        return pickOne([{ t: '(' + a + ' + ' + b + ') × ' + c, a: (a + b) * c }, { t: a * c + ' ÷ ' + c + ' + ' + b + ' × ' + c, a: a + b * c }, { t: '(' + (a + b + c) + ' − ' + b + ') × ' + c, a: (a + c) * c }]);
      }
    }
  }
  const levelAt = (s, i) => Math.min(MAX_LEVEL, START[s.diff] + Math.floor(i / STEP[s.diff]));
  function assign(s, p){
    const pr = problem(levelAt(s, s.idx[p]), rng(s.seed + s.idx[p] * 7919), s.ops);
    s.cur[p] = pr.t; s.ans[p] = pr.a; s.since[p] = s.t;
    if (s.bot[p]) {
      const d = s.bd[p];
      s.nxt[p] = s.t + BOT_BASE[d - 1] * (1 + levelAt(s, s.idx[p]) * .2) * (.7 + Math.random() * .6);
    }
  }

  /* ---------- rules (run on the host) ---------- */
  function init(players, opts){
    opts = opts || {};
    const n = players.length, diff = START[opts.diff] != null ? opts.diff : 'normal';
    const ops = opts.ops === 'addsub' || opts.ops === 'muldiv' ? opts.ops : 'all', lockS = [.7, 1.4, 3].includes(+opts.lock) ? +opts.lock : LOCK_S, limit = [90, 150, 240].includes(+opts.limit) ? +opts.limit : LIMIT_S;
    const s = { n, ops, lockS, limit, goal: Math.max(5, Math.min(40, +opts.goal || 15)), diff, phase: 'count', cd: COUNT_S, t: 0, seed: Math.floor(Math.random() * 1e9),
      bot: players.map(p => !!p.bot), bd: players.map(p => Math.max(1, Math.min(5, Math.round(+p.diff) || 3))),
      idx: Array(n).fill(0), score: Array(n).fill(0), streak: Array(n).fill(0), top: Array(n).fill(0), miss: Array(n).fill(0), lk: Array(n).fill(0),
      cur: Array(n).fill(''), ans: Array(n).fill(0), since: Array(n).fill(0), nxt: Array(n).fill(0), ev: Array(n).fill(0), evk: Array(n).fill(''), at: Array(n).fill(0), seq: 0 };
    for (let p = 0; p < n; p++) assign(s, p);
    return s;
  }
  function action(s, p, a){
    if (!a || a.k !== 'a' || s.phase !== 'race' || !(p >= 0 && p < s.n)) return null;
    const v = a.v;
    if (!Number.isInteger(v) || v < 0 || v > 99999 || s.lk[p] > 0) return null;
    if (v === s.ans[p]) {
      s.score[p]++; s.streak[p]++; s.top[p] = Math.max(s.top[p], s.streak[p]); s.idx[p]++; s.ev[p]++; s.evk[p] = 'ok';
      if (s.score[p] >= s.goal) { s.phase = 'done'; s.at[p] = s.t; s.winner = p; }
      else assign(s, p);
    } else {
      s.streak[p] = 0; s.miss[p]++; s.lk[p] = s.lockS; s.ev[p]++; s.evk[p] = 'no';
      if (s.bot[p]) s.nxt[p] = s.t + s.lockS + BOT_BASE[s.bd[p] - 1] * .5 * (.7 + Math.random() * .6);
    }
    s.seq++;
    return s;
  }
  function ai(s, p, diff){
    if (s.phase !== 'race' || s.lk[p] > 0 || s.t < s.nxt[p]) return null;
    const d = Math.max(1, Math.min(5, Math.round(diff) || s.bd[p]));
    if (Math.random() < BOT_SLIP[d - 1]) return { k: 'a', v: Math.max(0, s.ans[p] + (Math.random() < .5 ? -1 : 1) * (1 + Math.floor(Math.random() * 10))) };
    return { k: 'a', v: s.ans[p] };
  }
  function tick(s, dt){
    if (s.phase === 'count') { s.cd -= dt; s.seq++; if (s.cd <= 0) { s.phase = 'race'; s.t = 0; for (let p = 0; p < s.n; p++) assign(s, p); } return; }
    if (s.phase !== 'race') return;
    s.t += dt;
    for (let p = 0; p < s.n; p++) if (s.lk[p] > 0) s.lk[p] = Math.max(0, s.lk[p] - dt);
    if (s.t >= s.limit) { s.phase = 'done'; const top = Math.max(...s.score), w = s.score.indexOf(top); s.winner = s.score.filter(v => v === top).length === 1 ? w : -1; s.at.fill(s.t); }
  }
  function redact(s, p){
    const o = { n: s.n, lockS: s.lockS, limit: s.limit, ops: s.ops, goal: s.goal, diff: s.diff, phase: s.phase, cd: s.cd, t: s.t, bot: s.bot, idx: s.idx, score: s.score, streak: s.streak, top: s.top, miss: s.miss,
      lk: s.lk, ev: s.ev, evk: s.evk, at: s.at, winner: s.winner, seq: s.seq };
    o.cur = s.cur.map((c, i) => i === p ? c : '');
    o.lvl = levelAt(s, s.idx[Math.max(0, p)]);
    return o;
  }
  function result(s){
    if (s.phase !== 'done') return null;
    const w = s.winner != null ? s.winner : -1;
    return { winner: w >= 0 ? w : null, draw: w < 0, text: w < 0 ? 'Tied at the time limit' : s.score[w] >= s.goal ? 'First to ' + s.goal + ' in ' + s.at[w].toFixed(1) + ' seconds' : 'Most answers at the time limit', scores: s.score.slice() };
  }

  /* ---------- view ---------- */
  const SEAT = ['#3b6ea8', '#c4503e', '#4d8a5c', '#76589e', '#d67d2c', '#2f8c88', '#e3b23c', '#1a1a1a'];
  const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

  A.css(`
.g-math-sprint [hidden]{display:none!important}
.g-math-sprint .kit-note:empty{display:block;min-height:22px}
.g-math-sprint .kit-stage{flex-direction:column;align-items:stretch;justify-content:flex-start;gap:10px;padding:10px 14px 4px}
.g-math-sprint .ms-lanes{flex:none;width:100%;max-width:460px;margin:0 auto;display:grid;gap:5px}
.g-math-sprint .ms-lane{display:grid;grid-template-columns:78px 1fr 34px;align-items:center;gap:8px;height:22px;font-size:12px}
.g-math-sprint .ms-lane .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--mute)}
.g-math-sprint .ms-lane.me .nm{color:var(--ink);font-weight:700}
.g-math-sprint .ms-lane .tk{position:relative;height:100%;border:1.5px solid var(--ink);background:var(--tile)}
.g-math-sprint .ms-lane .tk i{position:absolute;left:0;top:0;bottom:0;width:0;transition:width .18s ease-out}
.g-math-sprint .ms-lane .wp{text-align:right;font:700 13px Georgia,serif;font-variant-numeric:tabular-nums}
.g-math-sprint .ms-q{flex:1;min-height:120px;width:100%;max-width:460px;margin:0 auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;border:1.5px solid var(--ink);border-radius:6px;background:var(--tile);position:relative}
.g-math-sprint .ms-q small{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--mute)}
.g-math-sprint .ms-prob{font:700 clamp(34px,11vw,56px)/1.1 Georgia,"Times New Roman",serif;font-variant-numeric:tabular-nums;text-align:center;padding:0 8px}
.g-math-sprint .ms-ans{min-width:150px;height:54px;display:flex;align-items:center;justify-content:center;border-bottom:3px solid var(--ink);font:700 36px Georgia,serif;font-variant-numeric:tabular-nums}
.g-math-sprint .ms-ans.empty{color:#b5afa1}
.g-math-sprint .ms-q.ok{background:#e1ecdd;border-color:var(--green)}
.g-math-sprint .ms-q.no{background:#f3dcd6;border-color:var(--red);}
@keyframes ms-shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
.g-math-sprint .ms-lock{position:absolute;left:0;right:0;bottom:0;height:5px;background:var(--red);transform-origin:left}
.g-math-sprint .ms-cover{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;background:rgba(250,248,243,.95);text-align:center}
.g-math-sprint .ms-cover b{font:700 80px/1 Georgia,serif}
.g-math-sprint .ms-cover span{color:var(--mute);font-size:14px;padding:0 20px}
.g-math-sprint .ms-pad{flex:none;width:100%;max-width:340px;margin:0 auto;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding-bottom:6px}
.g-math-sprint .ms-pad button{height:clamp(44px,7.2vh,58px);border:1.5px solid var(--ink);border-radius:6px;background:var(--tile);color:var(--ink);font:700 22px Georgia,serif;cursor:pointer;touch-action:manipulation}
.g-math-sprint .ms-pad button:active{background:#f0ecdf}
.g-math-sprint .ms-pad button.go{background:var(--ink);color:var(--paper);font:700 16px system-ui}
.g-math-sprint .ms-pad button.fn{font:700 16px system-ui;background:var(--paper)}
.g-math-sprint .ms-pad button:disabled{opacity:.35}`);

  function mount(el, ctx){
    const K = A.kit, wrap = document.createElement('div');
    wrap.className = 'g-math-sprint'; wrap.style.cssText = 'position:absolute;inset:0'; el.append(wrap);
    const k = K.frame(wrap), an = K.anim(ctx, wrap);
    const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
    const lanesEl = mk('div', 'ms-lanes'), qBox = mk('div', 'ms-q'), lab = mk('small'), prob = mk('div', 'ms-prob'), ans = mk('div', 'ms-ans empty'), lock = mk('div', 'ms-lock'), cover = mk('div', 'ms-cover'), pad = mk('div', 'ms-pad');
    qBox.append(lab, prob, ans, lock, cover);
    k.stage.append(lanesEl, qBox, pad);
    let shown = null, s = null, typed = '', lanes = [], phase = '', evSeen = [], reported = false, flashT = 0, lastLvl = -1;
    const nameOf = p => p === ctx.me ? 'You' : ctx.name(p).replace(/^Bot /, '');
    const keys = [];
    ['7', '8', '9', '4', '5', '6', '1', '2', '3', 'Clear', '0', 'Go'].forEach(label => {
      const b = mk('button', label === 'Go' ? 'go' : label === 'Clear' ? 'fn' : '', label); b.type = 'button';
      b.onclick = () => { if (label === 'Go') submit(); else if (label === 'Clear') { typed = typed.slice(0, -1); paintAns(); ctx.sfx('tap'); } else digit(label); };
      pad.append(b); keys.push(b);
    });
    const live = () => !!s && s.phase === 'race' && ctx.me >= 0 && s.lk[ctx.me] <= 0;
    function digit(d){ if (!live() || typed.length >= 5) return; typed += d; ctx.sfx('tap'); paintAns(); }
    function submit(){
      if (!live() || !typed) return;
      ctx.send({ k: 'a', v: +typed }); typed = ''; paintAns();
    }
    function paintAns(){ ans.textContent = typed || '?'; ans.classList.toggle('empty', !typed); }

    function build(){
      lanesEl.textContent = ''; lanes = []; evSeen = Array(s.n).fill(0);
      for (let p = 0; p < s.n; p++) {
        const r = mk('div', 'ms-lane' + (p === ctx.me ? ' me' : '')), tk = mk('div', 'tk'), bar = mk('i'), sc = mk('div', 'wp', '0');
        bar.style.background = SEAT[p % 8]; tk.append(bar); r.append(mk('div', 'nm', nameOf(p)), tk, sc); lanesEl.append(r);
        lanes.push({ bar, sc });
      }
      pad.style.display = ctx.me < 0 ? 'none' : '';
    }
    function paint(){
      lanes.forEach((l, p) => { l.bar.style.width = Math.min(100, 100 * s.score[p] / s.goal) + '%'; if (l.sc._kaV !== s.score[p] && l.sc._kaV != null) an.play(l.sc, 'pop'); an.count(l.sc, s.score[p], v => String(Math.round(v)), 240); });
      const me = ctx.me;
      const q = me >= 0 && s.phase !== 'count' ? s.cur[me] : '';
      if (q !== prob.textContent) { prob.textContent = q; if (q && shown !== null) { an.play(prob, 'slidein', 300); } } shown = q;
      lab.textContent = s.phase === 'race' ? 'First to ' + s.goal + '  /  level ' + (s.lvl + 1) : 'First to ' + s.goal;
      keys.forEach(b => b.disabled = !live() && s.phase === 'race' && b.textContent !== 'Clear');
      const lk = me >= 0 ? s.lk[me] : 0;
      lock.style.display = lk > 0 ? '' : 'none'; lock.style.transition = an.rm ? 'none' : 'transform .12s linear'; lock.style.transform = 'scaleX(' + (lk / (s.lockS || 1.4)).toFixed(2) + ')';
      cover.hidden = s.phase === 'race';
      if (s.phase !== 'race') {
        cover.textContent = '';
        if (s.phase === 'count') cover.append(mk('b', '', String(Math.max(1, Math.ceil(s.cd - .5)))), mk('span', '', 'Answer with the number pad or your keyboard, then Go'));
        else { const w = s.winner; cover.append(mk('b', '', w === ctx.me ? 'You won' : w >= 0 ? nameOf(w) : 'Tie'), mk('span', '', w >= 0 ? s.score[w] + ' right' + (s.score[w] >= s.goal ? ' in ' + s.at[w].toFixed(1) + ' seconds' : '') : '')); }
      }
      k.stats([['Right', me >= 0 ? s.score[me] + '/' + s.goal : ''], ['Streak', me >= 0 ? s.streak[me] : 0], ['Time', s.phase === 'race' ? Math.floor(s.t) + 's' : '0s']]);
      k.note(lk > 0 ? 'Wrong answer. Hold on a moment' : s.phase === 'race' && s.lvl !== lastLvl && s.lvl > 0 && s.idx[Math.max(0, me)] % 3 === 0 ? 'Questions get harder' : '');
      lastLvl = s.lvl;
    }
    function feedback(){
      if (ctx.me < 0) return;
      const p = ctx.me;
      if (s.ev[p] !== evSeen[p]) {
        evSeen[p] = s.ev[p];
        qBox.classList.remove('ok', 'no'); void qBox.offsetWidth;
        qBox.classList.add(s.evk[p]);
        if (s.evk[p] === 'ok') an.play(qBox, 'pulse'); else an.play(qBox, 'shake');
        clearTimeout(flashT); flashT = setTimeout(() => qBox.classList.remove('ok', 'no'), 380);
        if (s.evk[p] === 'ok') { ctx.sfx(s.streak[p] && s.streak[p] % 5 === 0 ? 'win' : 'good'); typed = ''; paintAns(); } else { ctx.sfx('bad'); typed = ''; paintAns(); }
      }
    }
    function report(){
      if (reported) return;
      reported = true;
      const order = s.score.map((v, i) => i).sort((a, b) => (b === s.winner) - (a === s.winner) || s.score[b] - s.score[a]);
      const mine = ctx.me >= 0 ? order.indexOf(ctx.me) : -1;
      const best = ctx.save.get('streak', 0);
      if (ctx.me >= 0) ctx.save.set('streak', Math.max(best, s.top[ctx.me]));
      ctx.sfx(s.winner === ctx.me ? 'win' : 'lose');
      A.ui.report(wrap, {
        title: s.winner === ctx.me ? 'You won' : mine >= 0 ? 'You finished ' + ORD[mine] : 'Race over',
        sub: ctx.me >= 0 ? s.score[ctx.me] + ' right, ' + s.miss[ctx.me] + ' wrong, best streak ' + s.top[ctx.me] : '',
        stats: order.map(p => [nameOf(p) + ', streak ' + s.top[p] + ', ' + s.miss[p] + ' wrong', s.score[p]])
      });
    }
    ctx.onState(next => {
      const first = !s;
      s = next;
      if (first || lanes.length !== s.n) build();
      if (s.phase !== phase) {
        if (s.phase === 'race') { ctx.sfx('whoosh'); typed = ''; paintAns(); }
        phase = s.phase;
      }
      if (s.phase === 'count') { const sec = Math.ceil(s.cd - .5); if (sec !== lastLvl && sec > 0) { lastLvl = sec; ctx.sfx('tick'); } }
      paint(); feedback();
      if (s.phase === 'done') report();
    });
    paintAns();
    const unkey = K.keys((key, down) => {
      if (!down || !s) return;
      if (/^[0-9]$/.test(key)) digit(key);
      else if (key === 'Backspace') { typed = typed.slice(0, -1); paintAns(); }
      else if (key === 'Enter' || key === ' ') submit();
    });
    return { destroy(){ clearTimeout(flashT); unkey(); k.destroy(); wrap.remove(); } };
  }

  A.register({
    id: 'math-sprint', title: 'Math Sprint', tagline: 'Fast mental math, first to the goal', cat: 'arcade', kind: 'realtime', look: 'paper',
    players: { min: 2, max: 8 }, modes: ['ai', 'party'],
    how: 'Everyone answers the same kind of question at their own pace: adding, subtracting, multiplying and dividing, harder with every few answers. A wrong answer freezes you for a moment. First to the goal wins.',
    colors: ['#3b6ea8', '#12294a'],
    options: [
      ...(A.kit ? [A.kit.animOption] : []),
      { id: 'goal', label: 'Questions to win', type: 'select', choices: [{ v: 10, label: '10' }, { v: 15, label: '15' }, { v: 20, label: '20' }, { v: 30, label: '30' }], default: 15 },
      { id: 'ops', label: 'Kinds of questions', hint: 'Mix everything, or practice one kind', type: 'select', choices: [{ v: 'all', label: 'All four' }, { v: 'addsub', label: 'Add and subtract' }, { v: 'muldiv', label: 'Times and divide' }], default: 'all' },
      { id: 'limit', label: 'Time limit', hint: 'Most answers wins if nobody reaches the goal', type: 'select', choices: [{ v: 90, label: '90 sec' }, { v: 150, label: '150 sec' }, { v: 240, label: '4 min' }], default: 150 },
      { id: 'lock', label: 'Wrong answer freeze', hint: 'How long you wait after a miss', type: 'select', choices: [{ v: .7, label: 'Short' }, { v: 1.4, label: 'Normal' }, { v: 3, label: 'Long' }], default: 1.4 },
      { id: 'diff', label: 'Questions', type: 'select', choices: [{ v: 'easy', label: 'Gentle ramp' }, { v: 'normal', label: 'Normal ramp' }, { v: 'hard', label: 'Starts harder' }], default: 'normal' }
    ],
    cover(){
      const tile = (x, y, c, s) => `<rect x="${x}" y="${y}" width="160" height="160" rx="12" fill="${c}" stroke="#1a1a1a" stroke-width="8"/><text x="${x + 80}" y="${y + 118}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="110" fill="${c === '#e3b23c' ? '#1a1a1a' : '#fff'}">${s}</text>`;
      return '<svg viewBox="0 0 512 512"><rect width="512" height="512" fill="#faf8f3"/>' + tile(80, 80, '#c4503e', '+') + tile(272, 80, '#3b6ea8', '−') + tile(80, 272, '#4d8a5c', '×') + tile(272, 272, '#e3b23c', '÷') + '</svg>';
    },
    init, action, tick, ai, redact, result, mount,
    _: { problem, rng, levelAt, MAX_LEVEL }
  });
})();
