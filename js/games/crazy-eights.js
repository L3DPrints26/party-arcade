/* Crazy Eights: standard 52-card deck, 2 to 6 players. Match the suit or rank of the top card, eights are wild. First to empty their hand wins. */
(function(){
  'use strict';
  const A = Arcade;
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const SUITS = ['spades', 'hearts', 'diamonds', 'clubs'], RED = [false, true, true, false];
  const rank = c => c % 13, suit = c => Math.floor(c / 13);
  const points = c => { const r = rank(c); return r === 7 ? 50 : r === 0 ? 1 : r >= 9 ? 10 : r + 1; };
  const cardName = c => RANKS[rank(c)] + ' of ' + SUITS[suit(c)];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; };

  /* ---------- rules ---------- */
  function init(players, opts){
    opts = opts || {};
    const np = Math.max(2, Math.min(6, players.length));
    const per = opts.deal === '7' ? 7 : opts.deal === '5' ? 5 : np === 2 ? 7 : 5;
    const deck = shuffle(Array.from({ length: 52 }, (_, i) => i));
    const hands = Array.from({ length: np }, () => []);
    for (let i = 0; i < per; i++) for (let p = 0; p < np; p++) hands[p].push(deck.pop());
    let top = deck.pop();
    const under = [];
    while (rank(top) === 7) { under.push(top); top = deck.pop(); }       // an eight on the first card is buried
    deck.unshift(...under);
    return { np, names: players.slice(0, np).map(q => String(q.name || 'Player').replace(/^Bot /, 'Bot ')), hands, deck, disc: [top], suit: suit(top), turn: opts.first === 'random' ? Math.floor(Math.random() * np) : 0, dir: 1, drawn: 0, passes: 0, last: null, over: false, win: null, why: '',
      draw: ['until', 'three', 'one'].includes(opts.draw) ? opts.draw : 'until', special: !!opts.special, voids: Array.from({ length: np }, () => [false, false, false, false]), moves: 0, seq: 0 };
  }
  const playable = (s, c) => rank(c) === 7 || suit(c) === s.suit || rank(c) === rank(s.disc[s.disc.length - 1]);
  const legalCards = (s, p) => s.hands[p].filter(c => playable(s, c));
  function refill(s){
    if (!s.deck.length && s.disc.length > 1) { const top = s.disc.pop(); s.deck = shuffle(s.disc); s.disc = [top]; }
    return s.deck.length > 0;
  }
  const canDraw = s => s.deck.length > 0 || s.disc.length > 1;
  const limit = s => s.draw === 'one' ? 1 : s.draw === 'three' ? 3 : 99;
  const next = (s, p, steps) => (((p + s.dir * (steps || 1)) % s.np) + s.np) % s.np;
  function finish(s, win, why){ s.over = true; s.win = win; s.why = why; }
  function blocked(s){
    const pts = s.hands.map(h => h.reduce((a, c) => a + points(c), 0)), low = Math.min(...pts), w = pts.map((v, i) => v === low ? i : -1).filter(i => i >= 0);
    s.over = true; s.win = w.length === 1 ? w[0] : null; s.why = 'Nobody can play. Lowest hand wins';
  }
  function action(s, p, a){
    if (!a || s.over || p !== s.turn) return null;
    const out = act(s, p, a);
    if (out && !out.over && ++out.moves > 900) { out.passes = 0; blocked(out); out.why = 'The game ran long. Lowest hand wins'; }
    return out;
  }
  function act(s, p, a){
    const hand = s.hands[p];
    if (a.k === 'play') {
      const i = hand.indexOf(a.c);
      if (i < 0 || !playable(s, a.c)) return null;
      let want = suit(a.c);
      if (rank(a.c) === 7) { if (!Number.isInteger(a.suit) || a.suit < 0 || a.suit > 3) return null; want = a.suit; }
      hand.splice(i, 1); s.disc.push(a.c); s.suit = want; s.drawn = 0; s.passes = 0; s.seq++;
      s.voids[p][suit(a.c)] = false;
      s.last = { p, k: 'play', c: a.c, suit: want, extra: '' };
      if (!hand.length) { finish(s, p, (s.names[p] || 'Player') + ' went out'); return s; }
      let to = next(s, p);
      if (s.special) {
        const r = rank(a.c);
        if (r === 11) { s.last.extra = 'skip'; to = next(s, p, 2); }
        else if (r === 0) { s.dir = -s.dir; s.last.extra = s.np === 2 ? 'skip' : 'reverse'; to = s.np === 2 ? p : next(s, p); }
        else if (r === 1) { s.last.extra = 'draw2'; const v = to; for (let k = 0; k < 2; k++) if (refill(s)) s.hands[v].push(s.deck.pop()); to = next(s, v); }
      }
      s.turn = to;
      return s;
    }
    if (a.k === 'draw') {
      if (legalCards(s, p).length || !refill(s) || s.drawn >= limit(s)) return null;
      const c = s.deck.pop(); hand.push(c); s.drawn++; s.passes = 0; s.seq++;
      s.voids[p][s.suit] = true;
      s.last = { p, k: 'draw', n: s.drawn };
      if (!playable(s, c) && s.drawn >= limit(s)) { s.turn = next(s, p); s.drawn = 0; s.last.pass = true; }
      return s;
    }
    if (a.k === 'pass') {
      if (legalCards(s, p).length || (canDraw(s) && s.drawn < limit(s))) return null;
      s.passes++; s.drawn = 0; s.seq++; s.last = { p, k: 'pass' };
      if (s.passes >= s.np) { blocked(s); return s; }
      s.turn = next(s, p);
      return s;
    }
    return null;
  }
  function result(s){
    if (!s.over) return null;
    const scores = s.hands.map(h => h.reduce((a, c) => a + points(c), 0));
    return { winner: s.win, draw: s.win == null, text: s.why, scores };
  }
  // what a player may see: its own hand, only the sizes of the others and of the stock
  function redact(s, p){
    const t = JSON.parse(JSON.stringify(s));
    t.hands = t.hands.map((h, i) => i === p ? h : h.map(() => null));
    t.deck = t.deck.map(() => null);
    return t;
  }

  /* ---------- computer ---------- */
  const countSuit = (hand, su, skip) => hand.filter(c => c !== skip && suit(c) === su && rank(c) !== 7).length;
  function bestSuit(hand, level, s, p){
    let best = 0, bv = -1;
    for (let su = 0; su < 4; su++) {
      let v = countSuit(hand, su) + Math.random() * .5;
      if (level >= 5) { const nx = next(s, p); if (s.voids[nx][su]) v += 1.6; }
      if (v > bv) { bv = v; best = su; }
    }
    return best;
  }
  function ai(s, p, diff){
    if (s.over || s.turn !== p) return null;
    diff = diff || 3;
    const hand = s.hands[p], legal = legalCards(s, p);
    if (!legal.length) return canDraw(s) && s.drawn < limit(s) ? { k: 'draw' } : { k: 'pass' };
    const rand = a => a[(Math.random() * a.length) | 0];
    // lower levels slip: they sometimes play any legal card and name any suit
    if (Math.random() < [0, 1, .55, .3, .12, 0][diff]) { const c = rand(legal); return { k: 'play', c, suit: rank(c) === 7 ? (Math.random() * 4) | 0 : undefined }; }
    const others = legal.filter(c => rank(c) !== 7), eights = legal.filter(c => rank(c) === 7);
    const out = c => ({ k: 'play', c, suit: rank(c) === 7 ? bestSuit(hand.filter(h => h !== c), diff, s, p) : undefined });
    if (!others.length) return out(eights[0]);
    // keep eights for a pinch, shed the card that leaves the most ways to follow
    const smallest = s.hands.reduce((m, h, i) => i === p ? m : Math.min(m, h.length), 99);
    if (eights.length && (hand.length <= 2 || smallest <= 1)) return out(eights[0]);
    const nx = next(s, p);
    const score = c => {
      const rest = hand.filter(h => h !== c);
      const follow = rest.filter(h => rank(h) === 7 || suit(h) === suit(c) || rank(h) === rank(c)).length;
      let v = follow * 1.2 + countSuit(rest, suit(c)) * .6 + points(c) * .06;
      if (diff >= 5 && s.voids[nx][suit(c)]) v += 2.2;
      if (diff >= 5 && s.special && (rank(c) === 11 || rank(c) === 1 || rank(c) === 0)) v += 1.5;
      return v + Math.random() * .05;
    };
    return out(others.map(c => ({ c, v: score(c) })).sort((x, y) => y.v - x.v)[0].c);
  }

  /* ---------- view ---------- */
  const SUIT_SVG = [
    'M12 1.5C12 1.5 3 9 3 14c0 3 2.5 4.5 4.5 4.5 2 0 3.3-1 3.7-2-.2 2.5-.7 4.500-3.200 6h8c-2.500-1.500-3-3.500-3.200-6 .4 1 1.700 2 3.700 2 2 0 4.500-1.500 4.500-4.500C21 9 12 1.500 12 1.500z',
    'M12 21C5 15 2 11 2 7.500 2 4.500 4.500 2.500 7 2.500c2 0 4 1.300 5 3.500 1-2.200 3-3.500 5-3.500 2.500 0 5 2 5 5C22 11 19 15 12 21z',
    'M12 1.500 21 12 12 22.500 3 12z',
    'M12 2a5 5 0 0 0-3.500 8.500A5 5 0 1 0 11 18l-2 4.500h6L13 18a5 5 0 1 0 2.500-7.500A5 5 0 0 0 12 2z'
  ];
  const suitSvg = (su, cls) => '<svg class="' + (cls || 'ce-s') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + SUIT_SVG[su] + '" fill="' + (RED[su] ? '#c4503e' : '#1a1a1a') + '"/></svg>';
  A.css(`
.g-crazy-eights .kit-stage{flex-direction:column;justify-content:space-between;align-items:stretch;padding:8px 8px 4px;gap:6px;overflow:hidden}
.g-crazy-eights .ce-opps{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}
.g-crazy-eights .ce-opp{display:flex;align-items:center;gap:7px;padding:5px 10px;border:1.5px solid var(--line);border-radius:10px;background:#fff;font-size:13px;min-width:0}
.g-crazy-eights .ce-opp.turn{border-color:var(--ink);background:#f0ecdf}
.g-crazy-eights .ce-opp b{font:700 18px Georgia,serif;font-variant-numeric:tabular-nums}
.g-crazy-eights .ce-opp span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:92px}
.g-crazy-eights .ce-mid{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;gap:26px}
.g-crazy-eights .ce-pile{position:relative;text-align:center;font-size:12px;color:var(--mute)}
.g-crazy-eights .ce-pile>div{margin-top:5px}
.g-crazy-eights .ce-card{position:relative;width:62px;height:88px;border:1.5px solid var(--ink);border-radius:8px;background:#fff;color:var(--ink);font:700 17px/1 Georgia,serif;flex:none;padding:0;display:block;text-align:left}
.g-crazy-eights .ce-card .r{position:absolute;left:.35em;top:.3em}
.g-crazy-eights .ce-card .s{width:.9em;height:.9em;position:absolute;left:.3em;top:1.4em}
.g-crazy-eights .ce-card .m{position:absolute;right:.4em;bottom:.35em;width:1.8em;height:1.8em}
.g-crazy-eights .ce-mid .ce-card{width:84px;height:118px;font-size:23px;border-radius:10px}
.g-crazy-eights .ce-card.red{color:#c4503e}
.g-crazy-eights .ce-card.back{background:repeating-linear-gradient(45deg,#fff 0 6px,#e8e2d2 6px 7px);color:transparent}
.g-crazy-eights .ce-card.back::after{content:"";position:absolute;inset:6px;border:1.5px solid var(--ink);border-radius:4px}
.g-crazy-eights .ce-stock{cursor:pointer}
.g-crazy-eights .ce-stock.can{box-shadow:0 0 0 3px #4d8a5c}
.g-crazy-eights .ce-card.in{animation:ce-in .22s ease-out}
@keyframes ce-in{from{transform:translateY(-34px) scale(.86);opacity:.2}to{transform:none;opacity:1}}
.g-crazy-eights .ce-want{display:inline-flex;align-items:center;gap:5px;font:600 12px system-ui;color:var(--ink)}
.g-crazy-eights .ce-want .ce-s{width:15px;height:15px}
.g-crazy-eights .ce-hand{flex:none;display:flex;justify-content:center;align-items:flex-end;min-height:118px;padding:16px 4px 14px;position:relative}
.g-crazy-eights .ce-hand .ce-card{margin-left:var(--ov,-22px);cursor:pointer;transition:transform .12s;box-shadow:-2px 0 0 rgba(0,0,0,.05)}
.g-crazy-eights .ce-hand .ce-card:first-child{margin-left:0}
.g-crazy-eights .ce-hand .ce-card{font-size:17px}
.g-crazy-eights .ce-hand .ce-card.ok{transform:translateY(-12px)}
.g-crazy-eights .ce-hand .ce-card.no{background:#ece7da;color:#8e897d;cursor:default}
.g-crazy-eights .ce-hand .ce-card.no svg{opacity:.4}
.g-crazy-eights .ce-hand .ce-card.sel{transform:translateY(-22px);border-width:2.5px}
.g-crazy-eights .ce-veil{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:var(--paper);z-index:3;text-align:center;padding:10px}
.g-crazy-eights .ce-veil p{margin:0;font:700 18px Georgia,serif}
.g-crazy-eights .ce-suits{display:flex;gap:8px;justify-content:center;padding:6px 0}
.g-crazy-eights .ce-suits button{width:54px;height:54px;border:1.5px solid var(--ink);border-radius:10px;background:#fff;cursor:pointer;padding:9px}
.g-crazy-eights .ce-suits .ce-s{width:100%;height:100%}
.g-crazy-eights .kit-note{min-height:22px}`);
  function mount(el, ctx){
    const K = A.kit, wrap = document.createElement('div');
    wrap.className = 'g-crazy-eights'; wrap.style.cssText = 'position:absolute;inset:0'; el.append(wrap);
    const O = ctx.opts || {}, HINT = O.hints !== false, MARK = O.mark === true;
    const k = K.frame(wrap), mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
    const opps = mk('div', 'ce-opps'), mid = mk('div', 'ce-mid'), hand = mk('div', 'ce-hand');
    k.stage.append(opps, mid, hand);
    let s = null, pick = null, shown = -1, veilFor = -2, prevTop = null;
    const viewer = () => ctx.me >= 0 ? ctx.me : s.turn;
    const mine = () => !!s && !s.over && ctx.isMine(s.turn) && !(ctx.players[s.turn] && ctx.players[s.turn].bot);
    function cardEl(c, cls){
      const d = mk(cls === 'back' || c == null ? 'div' : 'button', 'ce-card' + (c == null || cls === 'back' ? ' back' : RED[suit(c)] ? ' red' : ''));
      if (c != null && cls !== 'back') {
        d.type = 'button'; d.setAttribute('aria-label', cardName(c));
        d.append(mk('span', 'r', RANKS[rank(c)]));
        const sm = mk('span'); sm.innerHTML = suitSvg(suit(c), 'ce-s s'); d.append(sm.firstChild);
        const bg = mk('span'); bg.innerHTML = suitSvg(suit(c), 'ce-s m'); d.append(bg.firstChild);
      }
      return d;
    }
    function paint(){
      opps.textContent = '';
      for (let p = 0; p < s.np; p++) {
        if (p === viewer() && !(ctx.me < 0 && false)) continue;
        const o = mk('div', 'ce-opp' + (p === s.turn && !s.over ? ' turn' : ''));
        o.append(mk('span', '', ctx.name(p).replace(/^Bot /, '')), mk('b', '', String(s.hands[p].length)));
        opps.append(o);
      }
      mid.textContent = '';
      const stock = mk('div', 'ce-pile'), sc = cardEl(null, 'back');
      sc.classList.add('ce-stock');
      const canTake = mine() && !legalCards(s, s.turn).length && canDraw(s) && s.drawn < limit(s);
      if (canTake && HINT) sc.classList.add('can');
      sc.onclick = () => { if (canTake) ctx.send({ k: 'draw' }); else ctx.sfx('bad'); };
      stock.append(sc, mk('div', '', 'Draw pile ' + (s.deck.length + Math.max(0, s.disc.length - 1))));
      const top = s.disc[s.disc.length - 1], pile = mk('div', 'ce-pile'), tc = cardEl(top);
      tc.tabIndex = -1; tc.style.cursor = 'default';
      if (prevTop !== s.disc.length) { tc.classList.add('in'); prevTop = s.disc.length; }
      pile.append(tc);
      const want = mk('div', '');
      if (rank(top) === 7 || suit(top) !== s.suit) { const w = mk('span', 'ce-want'); w.innerHTML = 'Suit ' + suitSvg(s.suit, 'ce-s'); want.append(w); } else want.textContent = 'Discard';
      pile.append(want);
      mid.append(stock, pile);
      // hand
      const who = viewer();
      hand.textContent = '';
      const cards = s.hands[who] || [];
      const sorted = cards.slice().sort((a, b) => suit(a) - suit(b) || rank(a) - rank(b));
      const W = hand.clientWidth || 340, nC = sorted.length, ov = nC < 2 || 62 * nC + 6 * (nC - 1) <= W - 8 ? 6 : Math.max(-50, -(62 * nC - (W - 8)) / (nC - 1));
      hand.style.setProperty('--ov', ov + 'px');
      const my = mine() && who === s.turn;
      sorted.forEach(c => {
        const d = cardEl(c);
        const ok = my && playable(s, c);
        d.classList.add(!my ? 'no' : HINT ? (ok ? 'ok' : 'no') : 'ok');
        if (pick === c) d.classList.add('sel');
        d.onclick = () => {
          if (!my) return;
          if (!ok) { ctx.sfx('bad'); k.note('That card does not match the suit or rank'); return; }
          if (rank(c) === 7) { pick = pick === c ? null : c; ctx.sfx('tap'); paint(); paintSuits(); return; }
          ctx.send({ k: 'play', c });
        };
        hand.append(d);
      });
      if (ctx.me < 0 && !s.over && veilFor !== s.turn) {
        const v = mk('div', 'ce-veil'); v.append(mk('p', '', 'Pass the device to ' + ctx.name(s.turn)));
        const b = mk('button', 'kit-btn primary', 'Show my hand'); b.type = 'button'; b.onclick = () => { veilFor = s.turn; ctx.sfx('tap'); v.remove(); paint(); };
        v.append(b); hand.append(v);
      }
    }
    function paintSuits(){
      const old = hand.querySelector('.ce-suits'); if (old) old.remove();
      if (pick == null) { paintButtons(); return; }
      const box = mk('div', 'ce-suits');
      for (let su = 0; su < 4; su++) { const b = mk('button'); b.type = 'button'; b.setAttribute('aria-label', 'Choose ' + SUITS[su]); b.innerHTML = suitSvg(su); b.onclick = () => { const c = pick; pick = null; ctx.send({ k: 'play', c, suit: su }); }; box.append(b); }
      k.note('Eight is wild. Choose the suit'); k.buttons([{ label: 'Cancel', onClick: () => { pick = null; paint(); paintButtons(); note(); } }]);
      hand.parentElement.insertBefore(box, hand);
    }
    function paintButtons(){
      document.querySelectorAll('.g-crazy-eights .ce-suits').forEach(n => n.remove());
      if (!s || s.over || !mine()) { k.buttons([]); return; }
      const legal = legalCards(s, s.turn).length;
      if (!legal && !(canDraw(s) && s.drawn < limit(s))) k.buttons([{ label: 'Pass', primary: true, onClick: () => ctx.send({ k: 'pass' }) }]);
      else k.buttons([]);
    }
    function note(){
      if (s.over) return k.note(s.why);
      const l = s.last, who = s.turn;
      let head = '';
      if (mine()) {
        const legal = legalCards(s, who).length;
        head = !legal ? (canDraw(s) && s.drawn < limit(s) ? 'No play. Tap the draw pile' : 'No play and nothing to draw. Pass') : (ctx.me < 0 ? ctx.name(who) + ', your play' : 'Your play');
      } else if (ctx.players[who] && ctx.players[who].bot) head = ctx.name(who) + ' is thinking';
      else head = ctx.name(who) + ' to play';
      let prev = '';
      if (l && l.k === 'play') prev = ctx.name(l.p) + ' played ' + cardName(l.c) + (rank(l.c) === 7 ? ' and chose ' + SUITS[l.suit] : '') + (l.extra === 'skip' ? ', next player skipped' : l.extra === 'reverse' ? ', direction reversed' : l.extra === 'draw2' ? ', next player draws two' : '');
      else if (l && l.k === 'draw') prev = ctx.name(l.p) + ' drew ' + (l.n === 1 ? 'a card' : l.n + ' cards') + (l.pass ? ' and passes' : '');
      else if (l && l.k === 'pass') prev = ctx.name(l.p) + ' passed';
      if (!MARK) prev = '';
      k.note(prev && mine() ? head + '. ' + prev : prev ? prev : head);
    }
    ctx.onState((next, prev) => {
      s = next;
      if (prev && next.seq !== prev.seq) { pick = null; const l = next.last; ctx.sfx(l && l.k === 'draw' ? 'flip' : l && l.k === 'play' ? (rank(l.c) === 7 ? 'good' : 'place') : 'tap'); }
      if (ctx.me < 0 && prev && prev.turn !== next.turn) veilFor = -2;
      shown = s.turn;
      k.stats(s.draw === 'until' && false ? [] : [['Cards', s.hands[viewer()] ? s.hands[viewer()].length : 0]].concat(s.special ? [['Direction', s.dir > 0 ? 'Left' : 'Right']] : []));
      paint(); paintButtons(); note();
    });
    void shown;
    const ro = new ResizeObserver(() => { if (s) paint(); }); ro.observe(hand);
    return { destroy(){ ro.disconnect(); k.destroy(); wrap.remove(); } };
  }

  const G = {
    id: 'crazy-eights', title: 'Crazy Eights', tagline: 'Match the card, empty your hand', cat: 'cards', kind: 'turn', look: 'paper', pace: 700,
    players: { min: 2, max: 6 }, modes: ['ai', 'local', 'party'],
    how: 'Play a card that matches the suit or the rank of the top card. An eight is wild: play it any time and name the next suit. If you cannot play, draw. The first player to get rid of every card wins.',
    colors: ['#c4503e', '#4a1810'],
    options: [
      { id: 'draw', label: 'When you cannot play', hint: 'Draw until you can play, draw up to three, or draw just one', type: 'select', choices: [{ v: 'until', label: 'Draw until you can play' }, { v: 'three', label: 'Draw up to three' }, { v: 'one', label: 'Draw one' }], default: 'until' },
      { id: 'deal', label: 'Cards dealt', hint: 'Standard is seven for two players, five for more', type: 'select', choices: [{ v: 'auto', label: 'Standard' }, { v: '7', label: 'Seven each' }, { v: '5', label: 'Five each' }], default: 'auto' },
      { id: 'hints', label: 'Show playable cards', hint: 'Lift cards you can play and glow the draw pile when you must draw', type: 'toggle', default: true },
      { id: 'mark', label: 'Mark the last move', hint: 'Say in the message bar what the last player just played or drew', type: 'toggle', default: false },
      { id: 'first', label: 'Who goes first', hint: 'The first seat always starts, or pick a random seat', type: 'select', choices: [{ v: 'seat1', label: 'First seat' }, { v: 'random', label: 'Random' }], default: 'seat1' },
      { id: 'special', label: 'Action cards', hint: 'Queen skips, Ace reverses, Two makes the next player draw two', type: 'toggle', default: false }
    ],
    cover(){
      const card = (x, y, rot, c, su, r) => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-66" y="-92" width="132" height="184" rx="14" fill="#fffdf8" stroke="#1a1a1a" stroke-width="7"/>` +
        `<text x="-48" y="-52" font-family="Georgia,serif" font-weight="700" font-size="44" fill="${c}">${r}</text><g transform="translate(-48 -40) scale(1)">${'<g transform="scale(1.3)"><path d="' + SUIT_SVG[su] + '" fill="' + c + '"/></g>'}</g>` +
        `<g transform="translate(-6 8) scale(3.2)"><path d="${SUIT_SVG[su]}" fill="${c}"/></g></g>`;
      return `<svg viewBox="0 0 512 512"><rect width="512" height="512" fill="#faf8f3"/>` + card(170, 270, -16, '#1a1a1a', 3, '8') + card(256, 250, -2, '#c4503e', 1, '8') + card(342, 270, 14, '#1a1a1a', 0, '8') + `</svg>`;
    },
    init, action, result, ai, redact, mount,
    _: { rank, suit, points, playable, legalCards, shuffle }
  };
  A.register(G);
})();
