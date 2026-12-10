/* Spell Duel: wizards cast spell cards at each other. Last wizard standing wins. */
(function () {
  'use strict';
  var MAXHP = 20, HAND = 5, TURN_CAP = 160;
  var SP = {
    fireball: { n: 'Fireball', c: 6, q: 0, t: 1, d: 'Deal 4 damage to one wizard.', col: '#ff6a2b' },
    frost: { n: 'Frost Bolt', c: 5, q: 0, t: 1, d: 'Deal 2 damage. The target skips their next draw.', col: '#6fd8ff' },
    mend: { n: 'Mend', c: 5, q: 1, t: 0, d: 'Heal 4 health. Quick.', col: '#55f08a' },
    ward: { n: 'Ward', c: 4, q: 1, t: 0, d: 'Blocks the next spell cast at you. Quick.', col: '#4fd1ff' },
    mirror: { n: 'Mirror', c: 4, q: 1, t: 0, d: 'Reflects the next spell back at its caster. Quick.', col: '#d9e6ff' },
    siphon: { n: 'Siphon', c: 5, q: 0, t: 1, d: 'Steal 3 health from one wizard.', col: '#c24cff' },
    chain: { n: 'Chain Lightning', c: 4, q: 0, t: 0, d: 'Deal 2 damage to every other wizard.', col: '#8aa8ff' },
    hex: { n: 'Hex', c: 3, q: 0, t: 1, d: 'One wizard discards 2 random cards.', col: '#9bff6a' },
    swap: { n: 'Swap', c: 3, q: 0, t: 1, d: 'Trade hands with one wizard.', col: '#ff7bd0' },
    spark: { n: 'Spark', c: 5, q: 1, t: 1, d: 'Deal 1 damage. Quick.', col: '#ffe45c' },
    insight: { n: 'Insight', c: 4, q: 1, t: 0, d: 'Draw 2 cards. Quick.', col: '#ffd36b' }
  };
  var IDS = Object.keys(SP);
  // the few words printed on each card
  var SHORT = { fireball: '4 damage', frost: '2 damage, no draw', mend: 'Heal 4', ward: 'Blocks 1 spell', mirror: 'Bounces 1 spell', siphon: 'Steal 3 health', chain: '2 to everyone', hex: 'They lose 2 cards', swap: 'Trade hands', spark: '1 damage', insight: 'Draw 2' };

  /* ---------------- rules ---------------- */
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function fx(s, o) { s.fx.ev.push(o); }
  function log(s, t) { s.log.push(t); if (s.log.length > 6) s.log.shift(); }
  function draw(s, p, k) {
    for (var i = 0; i < k; i++) {
      if (!s.deck.length) {
        if (!s.disc.length) return;
        s.deck = shuffle(s.disc); s.disc = [];
      }
      s.hands[p].push(s.deck.pop());
    }
  }
  function init(players, opts) {
    var n = players.length, deck = [], i, p, max = [12, 20, 30].indexOf(+(opts && opts.hp)) >= 0 ? +opts.hp : MAXHP;
    IDS.forEach(function (id) { for (var k = 0; k < SP[id].c; k++) deck.push(id); });
    shuffle(deck);
    var s = {
      n: n, max: max, names: players.map(function (x) { return x.name; }), hp: [], hands: [], deck: deck, disc: [],
      alive: [], ward: [], mirror: [], skip: [], threat: [], turn: 0, phase: 'play', plays: 0, again: false,
      turns: 0, over: false, log: ['The duel begins.'], fx: { n: 0, ev: [] }
    };
    for (p = 0; p < n; p++) {
      s.hp.push(max); s.alive.push(true); s.ward.push(false); s.mirror.push(false); s.skip.push(false); s.threat.push(0);
      s.hands.push([]);
    }
    s.hl = [4, 5, 6].indexOf(+(opts && opts.hand)) >= 0 ? +opts.hand : HAND;
    for (i = 0; i < s.hl; i++) for (p = 0; p < n; p++) draw(s, p, 1);
    // the loser of the last duel starts
    var first = opts && opts.first;
    startTurn(s, first >= 0 && first < n && first % 1 === 0 ? first : 0);
    return s;
  }
  function startTurn(s, p) {
    s.turn = p; s.phase = 'play'; s.plays = 0; s.again = false;
    if (s.skip[p]) { s.skip[p] = false; log(s, s.names[p] + ' is frozen and skips the draw.'); }
    else draw(s, p, 1);
  }
  function aliveCount(s) { return s.alive.filter(Boolean).length; }
  function checkEnd(s) {
    if (aliveCount(s) <= 1) s.over = true;
    return s.over;
  }
  function endTurn(s) {
    if (checkEnd(s)) return;
    s.turns++;
    if (s.turns >= TURN_CAP) { s.over = true; return; }
    var p = s.turn;
    do { p = (p + 1) % s.n; } while (!s.alive[p]);
    startTurn(s, p);
  }
  function dmg(s, t, v) {
    if (!s.alive[t]) return 0;
    var d = Math.min(v, s.hp[t]); s.hp[t] -= d;
    fx(s, { t: 'hit', b: t, v: d, hp: s.hp[t] });
    if (s.hp[t] <= 0) {
      s.alive[t] = false; s.disc = s.disc.concat(s.hands[t]); s.hands[t] = [];
      fx(s, { t: 'ko', b: t }); log(s, s.names[t] + ' is defeated.');
    }
    return d;
  }
  function heal(s, t, v) {
    if (!s.alive[t]) return 0;
    var h = Math.min(v, s.max - s.hp[t]); s.hp[t] += h;
    fx(s, { t: 'heal', b: t, v: h, hp: s.hp[t] });
    return h;
  }
  function apply(s, a, t, id, refl) {
    var d;
    if (id === 'fireball') { d = dmg(s, t, 4); log(s, s.names[a] + ' hits ' + s.names[t] + ' with Fireball for ' + d + '.'); }
    else if (id === 'frost') { d = dmg(s, t, 2); if (s.alive[t]) { s.skip[t] = true; fx(s, { t: 'frost', b: t }); } log(s, s.names[a] + ' freezes ' + s.names[t] + ' for ' + d + '.'); }
    else if (id === 'spark') { d = dmg(s, t, 1); log(s, s.names[a] + ' sparks ' + s.names[t] + ' for ' + d + '.'); }
    else if (id === 'chain') { d = dmg(s, t, 2); log(s, 'Lightning hits ' + s.names[t] + ' for ' + d + '.'); }
    else if (id === 'siphon') {
      d = dmg(s, t, 3); if (d) heal(s, a, d);
      log(s, s.names[a] + ' siphons ' + d + ' from ' + s.names[t] + '.');
    } else if (id === 'hex') {
      var h = s.hands[t], k = Math.min(2, h.length);
      for (var i = 0; i < k; i++) s.disc.push(h.splice(Math.floor(Math.random() * h.length), 1)[0]);
      fx(s, { t: 'hexd', b: t, v: k }); log(s, s.names[t] + ' discards ' + k + ' cards.');
    } else if (id === 'swap') {
      if (!refl && a !== t) {
        var x = s.hands[a]; s.hands[a] = s.hands[t]; s.hands[t] = x;
        fx(s, { t: 'swap', a: a, b: t }); log(s, s.names[a] + ' swaps hands with ' + s.names[t] + '.');
      } else log(s, 'The swap fizzles.');
    }
  }
  function strike(s, a, t, id) {
    fx(s, { t: 'proj', s: id, a: a, b: t });
    s.threat[t]++;
    if (s.ward[t]) {
      s.ward[t] = false; fx(s, { t: 'block', b: t }); log(s, s.names[t] + "'s Ward blocks " + SP[id].n + '.'); return;
    }
    if (s.mirror[t]) {
      s.mirror[t] = false; fx(s, { t: 'refl', b: t }); log(s, s.names[t] + ' reflects ' + SP[id].n + '.');
      fx(s, { t: 'proj', s: id, a: t, b: a });
      apply(s, t, a, id, true); return;
    }
    apply(s, a, t, id, false);
  }
  function action(s, p, a) {
    if (!a || s.over || p !== s.turn || !s.alive[p]) return null;
    var h = s.hands[p];
    if (a.k === 'end') {
      if (s.phase !== 'play') return null;
      s.fx = { n: s.fx.n + 1, ev: [] };
      if (h.length > (s.hl || HAND)) s.phase = 'discard'; else endTurn(s);
      return s;
    }
    var i = a.i;
    if (typeof i !== 'number' || i % 1 !== 0 || i < 0 || i >= h.length) return null;
    if (a.k === 'discard') {
      if (s.phase !== 'discard') return null;
      s.fx = { n: s.fx.n + 1, ev: [] };
      s.disc.push(h.splice(i, 1)[0]);
      if (h.length <= (s.hl || HAND)) endTurn(s);
      return s;
    }
    if (a.k !== 'cast' || s.phase !== 'play') return null;
    if (s.plays >= 1 && !s.again) return null;
    var id = h[i], sp = SP[id], t = a.t;
    if (sp.t) {
      if (typeof t !== 'number' || t % 1 !== 0 || t < 0 || t >= s.n || t === p || !s.alive[t]) return null;
    }
    if (id === 'ward' && s.ward[p]) return null;
    if (id === 'mirror' && s.mirror[p]) return null;
    s.fx = { n: s.fx.n + 1, ev: [] };
    h.splice(i, 1); s.disc.push(id); s.plays++;
    fx(s, { t: 'cast', s: id, a: p });
    if (id === 'mend') { var m = heal(s, p, 4); log(s, s.names[p] + ' mends ' + m + '.'); }
    else if (id === 'ward') { s.ward[p] = true; fx(s, { t: 'wardup', b: p }); log(s, s.names[p] + ' raises a Ward.'); }
    else if (id === 'mirror') { s.mirror[p] = true; fx(s, { t: 'mirup', b: p }); log(s, s.names[p] + ' raises a Mirror.'); }
    else if (id === 'insight') { draw(s, p, 2); log(s, s.names[p] + ' draws 2 cards.'); }
    else if (id === 'chain') {
      log(s, s.names[p] + ' calls Chain Lightning.');
      for (var q = 0; q < s.n; q++) if (q !== p && s.alive[q]) strike(s, p, q, id);
    } else strike(s, p, t, id);
    if (s.threat[p] && (id === 'ward' || id === 'mirror')) s.threat[p] = 0;
    h = s.hands[p]; // Swap replaces the hand array
    if (checkEnd(s)) return s;
    if (!s.alive[p]) { endTurn(s); return s; }
    s.again = !!sp.q && s.plays < 2 && h.length > 0;
    if (!s.again) { if (h.length > (s.hl || HAND)) s.phase = 'discard'; else endTurn(s); }
    return s;
  }

  /* ---------------- AI ---------------- */
  var KEEP = { fireball: 8, siphon: 7, frost: 6, chain: 6, mend: 5, ward: 4, mirror: 4, spark: 4, hex: 3, insight: 3, swap: 2 };
  function others(s, p) { var o = []; for (var q = 0; q < s.n; q++) if (q !== p && s.alive[q]) o.push(q); return o; }
  var DMG = { fireball: 4, siphon: 3, frost: 2, spark: 1 };
  function burstOf(s, p) { var b = 0; s.hands[p].forEach(function (c) { b += DMG[c] || 0; }); return b; }
  function scoreCast(s, p, id, t) {
    var sc = 0, me = s.hp[p], j = Math.random() * LV.noise;
    var foes = others(s, p), burst = LV.cnt ? burstOf(s, p) : 0;
    if (id === 'fireball' || id === 'frost' || id === 'spark' || id === 'siphon') {
      var dm = id === 'fireball' ? 4 : id === 'frost' ? 2 : id === 'spark' ? 1 : 3;
      sc = { fireball: 10, frost: 7, spark: 5, siphon: 8 }[id];
      if (s.hp[t] <= dm) sc += 30;
      sc += (s.max - s.hp[t]) * 0.4;
      if (s.hp[t] === Math.min.apply(null, foes.map(function (q) { return s.hp[q]; }))) sc += 3;
      if (s.ward[t]) sc -= 12;
      if (s.mirror[t]) sc -= (id === 'spark' ? 3 : 14);
      if (id === 'siphon' && me < 14) sc += 4;
      if (LV.cnt && burst >= s.hp[t] - dm && s.hp[t] > dm) sc += 8 + LV.cnt * 3; // lethal next cast is within reach
      if (id === 'frost' && s.skip[t]) sc -= 4;
    } else if (id === 'chain') {
      sc = 3 + foes.length * 3.5;
      foes.forEach(function (q) { if (s.hp[q] <= 2) sc += 15; if (s.ward[q] || s.mirror[q]) sc -= 3; });
    } else if (id === 'mend') {
      var miss = s.max - me; sc = miss >= 4 ? 5 + miss * 0.7 : (miss >= 2 ? 1 : -100);
    } else if (id === 'ward') sc = s.ward[p] ? -100 : 3 + s.threat[p] * 6 + (me < 10 ? 4 : 0) + (LV.cnt ? PATK * 7 - 3 : 0);
    else if (id === 'mirror') sc = s.mirror[p] ? -100 : 2.5 + s.threat[p] * 5 + (me < 10 ? 3 : 0) + (LV.cnt ? PATK * 7 - 3.5 : 0);
    else if (id === 'hex') sc = 3 + s.hands[t].length * 1.2 + (s.hands[t].length >= 5 ? 2 : 0) - (s.ward[t] || s.mirror[t] ? 8 : 0);
    else if (id === 'swap') sc = (s.hands[t].length - s.hands[p].length) * 2.5 + 1 - (s.ward[t] || s.mirror[t] ? 8 : 0);
    else if (id === 'insight') sc = s.hands[p].length <= 4 ? 7 : 3;
    if (SP[id].q && s.plays === 0) sc += 2;
    return sc + j;
  }
  var LVS = { 1: { noise: 14, thr: -1e9, mis: 1, skip: 0.35, cnt: 0 }, 2: { noise: 8, thr: 1, mis: 0.42, skip: 0.3, cnt: 0 }, 3: { noise: 2.5, thr: 1, mis: 0.06, skip: 0.06, cnt: 0 }, 4: { noise: 1, thr: 1, mis: 0, cnt: 1 }, 5: { noise: 0.3, thr: 1, mis: 0, cnt: 2 } };
  var LV = LVS[3], PATK = 0;
  var ATK = ['fireball', 'frost', 'siphon', 'chain', 'spark'];
  // card counting: chance that a typical rival holds an attack spell, from what is not yet visible to this wizard
  function attackOdds(s, p) {
    var seen = {}, unseen = s.deck.length, A = 0, hs = 0, q;
    s.disc.forEach(function (c) { seen[c] = (seen[c] || 0) + 1; });
    s.hands[p].forEach(function (c) { seen[c] = (seen[c] || 0) + 1; });
    ATK.forEach(function (id) { A += Math.max(0, SP[id].c - (seen[id] || 0)); });
    for (q = 0; q < s.n; q++) if (q !== p && s.alive[q]) { unseen += s.hands[q].length; hs += s.hands[q].length; }
    if (!unseen) return 0;
    var foes = others(s, p).length || 1, avg = hs / foes;
    return 1 - Math.pow(1 - Math.min(1, A / unseen), avg);
  }
  function legalCasts(s, p) {
    var h = s.hands[p], foes = others(s, p), out = [];
    for (var i = 0; i < h.length; i++) {
      var id = h[i];
      if ((id === 'ward' && s.ward[p]) || (id === 'mirror' && s.mirror[p])) continue;
      if (SP[id].t) foes.forEach(function (f) { out.push({ k: 'cast', i: i, t: f }); }); else out.push({ k: 'cast', i: i });
    }
    return out;
  }
  function ai(s, p, diff) {
    if (s.over || s.turn !== p) return null;
    diff = LVS[diff] ? diff : 3;
    LV = LVS[diff]; PATK = LV.cnt ? attackOdds(s, p) : 0;
    var h = s.hands[p], i;
    if (s.phase === 'discard') {
      if (Math.random() < LV.mis * 0.6) return { k: 'discard', i: Math.floor(Math.random() * h.length) };
      var wi = 0, wv = 1e9;
      for (i = 0; i < h.length; i++) {
        var v = KEEP[h[i]] + Math.random() * (diff <= 2 ? 6 : 1);
        if (h[i] === 'mend' && s.hp[p] >= s.max - 2) v = 0;
        if ((h[i] === 'ward' && s.ward[p]) || (h[i] === 'mirror' && s.mirror[p])) v = 0.5;
        if (diff >= 5 && PATK < 0.25 && (h[i] === 'ward' || h[i] === 'mirror')) v -= 1.5;
        if (v < wv) { wv = v; wi = i; }
      }
      return { k: 'discard', i: wi };
    }
    var best = null, bs = LV.thr, foes = others(s, p);
    if (s.plays >= 1 && !s.again) return { k: 'end' };
    if (s.plays === 0 && Math.random() < (LV.skip || 0)) return { k: 'end' }; // forgets to cast this turn
    if (Math.random() < LV.mis) {
      var all = legalCasts(s, p);
      if (!all.length) return { k: 'end' };
      return all[Math.floor(Math.random() * all.length)];
    }
    for (i = 0; i < h.length; i++) {
      var id = h[i], sp = SP[id];
      if (sp.t) {
        for (var f = 0; f < foes.length; f++) {
          var sc = scoreCast(s, p, id, foes[f]);
          if (sc > bs) { bs = sc; best = { k: 'cast', i: i, t: foes[f] }; }
        }
      } else {
        var sc2 = scoreCast(s, p, id, -1);
        if (sc2 > bs) { bs = sc2; best = { k: 'cast', i: i }; }
      }
    }
    return best || { k: 'end' };
  }
  function redact(s, p) {
    var r = JSON.parse(JSON.stringify(s));
    r.deck = new Array(s.deck.length).fill(0);
    if (!s.over) r.hands = s.hands.map(function (h, q) { return q === p ? h.slice() : new Array(h.length).fill(null); });
    return r;
  }
  function result(s) {
    if (!s.over) return null;
    var w = -1, i, best = -1, tie = false;
    if (aliveCount(s) === 1) w = s.alive.indexOf(true);
    else if (aliveCount(s) > 1) {
      for (i = 0; i < s.n; i++) if (s.alive[i]) { if (s.hp[i] > best) { best = s.hp[i]; w = i; tie = false; } else if (s.hp[i] === best) tie = true; }
      if (tie) w = -1;
    }
    if (w < 0) return { winner: null, draw: true, text: 'The duel ends in a draw', scores: s.hp.slice() };
    return { winner: w, draw: false, text: s.names[w] + (aliveCount(s) === 1 ? ' is the last wizard standing' : ' has the most health'), scores: s.hp.slice() };
  }

  /* ---------------- art ---------------- */
  var GLYPH = {
    fireball: '<path d="M24 3C27 12 39 17 39 30C39 39 32 45 24 45C16 45 9 39 9 30C9 22 15 19 17 12C19 16 21 17 21 17C21 12 22 8 24 3Z" fill="url(#sdg)"/><path d="M24 22C26 27 31 29 31 34C31 39 28 42 24 42C20 42 17 39 17 34C17 29 22 27 24 22Z" fill="#fff5c4" opacity=".9"/>',
    frost: '<g stroke="url(#sdg)" stroke-width="4" stroke-linecap="round"><path d="M24 5V43M7.5 14.5L40.5 33.5M7.5 33.5L40.5 14.5"/></g><g stroke="#fff" stroke-width="2.5" stroke-linecap="round" fill="none"><path d="M19 9L24 14L29 9M19 39L24 34L29 39"/></g><path d="M24 18L30 24L24 30L18 24Z" fill="#fff"/>',
    mend: '<path d="M19 6H29V19H42V29H29V42H19V29H6V19H19Z" fill="url(#sdg)" stroke="#fff" stroke-opacity=".6" stroke-width="1.5" stroke-linejoin="round"/>',
    ward: '<path d="M24 4L41 10V24C41 33 34 40 24 45C14 40 7 33 7 24V10Z" fill="url(#sdg)" stroke="#fff" stroke-opacity=".7" stroke-width="1.8" stroke-linejoin="round"/><path d="M24 11V38M14 20H34" stroke="#fff" stroke-opacity=".75" stroke-width="2.5" stroke-linecap="round"/>',
    mirror: '<ellipse cx="24" cy="23" rx="13" ry="18" fill="url(#sdg)" stroke="#fff" stroke-width="3"/><path d="M16 14L30 36M13 24L24 38" stroke="#fff" stroke-opacity=".7" stroke-width="3" stroke-linecap="round"/><rect x="21" y="40" width="6" height="5" rx="1.5" fill="#fff"/>',
    siphon: '<path d="M24 4C31 15 38 22 38 31A14 14 0 0 1 10 31C10 22 17 15 24 4Z" fill="url(#sdg)"/><path d="M17 31A7 7 0 0 0 31 31" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="3" stroke-linecap="round"/><circle cx="24" cy="24" r="3" fill="#fff"/>',
    chain: '<path d="M28 3L11 26H23L18 45L37 20H25Z" fill="url(#sdg)" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/>',
    hex: '<path d="M3 24C11 11 37 11 45 24C37 37 11 37 3 24Z" fill="url(#sdg)" stroke="#fff" stroke-opacity=".7" stroke-width="2"/><circle cx="24" cy="24" r="6.5" fill="#14102a"/><path d="M24 14V34" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>',
    swap: '<g fill="none" stroke="url(#sdg)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 17H36M29 9L37 17L29 25M39 32H12M19 24L11 32L19 40"/></g>',
    spark: '<path d="M24 3L29 19L45 24L29 29L24 45L19 29L3 24L19 19Z" fill="url(#sdg)" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>',
    insight: '<path d="M24 4L41 19L24 44L7 19Z" fill="url(#sdg)" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/><path d="M7 19H41M24 4L16 19L24 44L32 19Z" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.6" stroke-linejoin="round"/>'
  };
  function lighten(hex) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    r = Math.min(255, r + 90); g = Math.min(255, g + 90); b = Math.min(255, b + 90);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  function glyphSvg(id, size) {
    var c = SP[id].col;
    return ('<svg viewBox="0 0 48 48" width="' + size + '" height="' + size + '"><defs><linearGradient id="sdg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + lighten(c) + '"/><stop offset="1" stop-color="' + c + '"/></linearGradient></defs>' + GLYPH[id] + '</svg>').split('sdg').join('sdg' + id);
  }
  function sigil(color) {
    var id = 'sdw' + color.slice(1);
    return '<svg viewBox="0 0 80 96"><defs>' +
      '<linearGradient id="' + id + 'r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + color + '"/><stop offset="1" stop-color="#160a36"/></linearGradient>' +
      '<radialGradient id="' + id + 'o"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="' + color + '"/><stop offset="1" stop-color="' + color + '" stop-opacity="0"/></radialGradient></defs>' +
      '<ellipse cx="40" cy="90" rx="30" ry="5.5" fill="#000" opacity=".45"/>' +
      '<path d="M65 91L63 30" stroke="#8a5a33" stroke-width="4" stroke-linecap="round"/><path d="M65 91L63 30" stroke="#c18a55" stroke-width="1.4" stroke-linecap="round"/>' +
      '<circle cx="63" cy="24" r="15" fill="url(#' + id + 'o)"/><circle cx="63" cy="24" r="5.5" fill="#fff"/>' +
      '<path d="M16 90C22 68 26 51 40 49C54 51 58 68 64 90Q52 94 40 90Q28 94 16 90Z" fill="url(#' + id + 'r)" stroke="#0c0522" stroke-width="1.5"/>' +
      '<path d="M40 52L36 90M27 70Q40 76 53 70" stroke="#ffd36b" stroke-width="2.2" fill="none"/>' +
      '<path d="M47 56Q58 60 66 56L66 65Q55 70 45 64Z" fill="url(#' + id + 'r)" stroke="#0c0522" stroke-width="1.2"/><circle cx="64.5" cy="59" r="4" fill="#f0c29a"/>' +
      '<circle cx="40" cy="41" r="11" fill="#f0c29a"/>' +
      '<path d="M28 43Q30 62 40 71Q50 62 52 43Q46 51 40 47Q34 51 28 43Z" fill="#eef0fb"/><path d="M33 48Q40 44 47 48Q40 51 33 48Z" fill="#cdd2ea"/>' +
      '<circle cx="35.5" cy="39" r="1.8" fill="#1a1030"/><circle cx="44.5" cy="39" r="1.8" fill="#1a1030"/><path d="M31 35L38 36M49 35L42 36" stroke="#eef0fb" stroke-width="2.2" stroke-linecap="round"/>' +
      '<path d="M23 33Q33 22 37 11Q41 1 55 5Q45 7 46 14Q49 25 57 33Z" fill="url(#' + id + 'r)" stroke="#0c0522" stroke-width="1.5" stroke-linejoin="round"/>' +
      '<ellipse cx="40" cy="33" rx="23" ry="5" fill="url(#' + id + 'r)" stroke="#0c0522" stroke-width="1.5"/>' +
      '<path d="M27 29Q40 33 53 29" stroke="#ffd36b" stroke-width="3" fill="none"/><path d="M38 14L40 19L45 20L41 23L42 28L38 25L34 28L35 23L31 20L36 19Z" fill="#ffe58a"/></svg>';
  }
  function cover() {
    var runes = '', i;
    for (i = 0; i < 16; i++) {
      var a = i * Math.PI / 8, cx = 256 + Math.cos(a) * 196, cy = 256 + Math.sin(a) * 196, k = i % 4, d;
      d = k === 0 ? 'M-9 9L0 -10L9 9Z' : k === 1 ? 'M-8 -8L8 8M8 -8L-8 8' : k === 2 ? 'M0 -10V10M-8 -3L0 -10L8 -3' : 'M-9 0A9 9 0 1 0 9 0M-9 0H9';
      runes += '<path d="' + d + '" transform="translate(' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ') rotate(' + (i * 22.5 + 90) + ')" fill="none" stroke="#5cf0ff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>';
    }
    var sp = '';
    [[84, 90, 5], [430, 120, 4], [60, 380, 3], [452, 410, 5], [140, 450, 3], [380, 60, 3], [470, 270, 2.5], [40, 240, 2.5]].forEach(function (s) {
      sp += '<path d="M' + s[0] + ' ' + (s[1] - s[2] * 3) + 'L' + (s[0] + s[2]) + ' ' + (s[1] - s[2]) + 'L' + (s[0] + s[2] * 3) + ' ' + s[1] + 'L' + (s[0] + s[2]) + ' ' + (s[1] + s[2]) + 'L' + s[0] + ' ' + (s[1] + s[2] * 3) + 'L' + (s[0] - s[2]) + ' ' + (s[1] + s[2]) + 'L' + (s[0] - s[2] * 3) + ' ' + s[1] + 'L' + (s[0] - s[2]) + ' ' + (s[1] - s[2]) + 'Z" fill="#bff8ff" opacity=".85"/>';
    });
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><defs>' +
      '<radialGradient id="sbg" cx=".5" cy=".5" r=".75"><stop offset="0" stop-color="#43208f"/><stop offset=".6" stop-color="#1c0b4a"/><stop offset="1" stop-color="#080218"/></radialGradient>' +
      '<radialGradient id="sorb" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="#f2ffff"/><stop offset=".22" stop-color="#7cf3ff"/><stop offset=".55" stop-color="#2b8bff"/><stop offset=".85" stop-color="#4a24c9"/><stop offset="1" stop-color="#220a73"/></radialGradient>' +
      '<radialGradient id="sglow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#47e6ff" stop-opacity=".75"/><stop offset=".6" stop-color="#7a4dff" stop-opacity=".25"/><stop offset="1" stop-color="#7a4dff" stop-opacity="0"/></radialGradient>' +
      '<filter id="sbl"><feGaussianBlur stdDeviation="5"/></filter></defs>' +
      '<rect width="512" height="512" fill="url(#sbg)"/><circle cx="256" cy="256" r="250" fill="url(#sglow)"/>' +
      '<circle cx="256" cy="256" r="196" fill="none" stroke="#5cf0ff" stroke-width="10" opacity=".45" filter="url(#sbl)"/>' +
      '<circle cx="256" cy="256" r="196" fill="none" stroke="#5cf0ff" stroke-width="3" opacity=".9"/><circle cx="256" cy="256" r="166" fill="none" stroke="#9a7bff" stroke-width="2" stroke-dasharray="6 10" opacity=".8"/>' + runes +
      '<ellipse cx="256" cy="420" rx="120" ry="18" fill="#000" opacity=".4" filter="url(#sbl)"/>' +
      '<circle cx="256" cy="256" r="118" fill="#47e6ff" opacity=".35" filter="url(#sbl)"/><circle cx="256" cy="256" r="104" fill="url(#sorb)"/>' +
      '<path d="M170 270C200 210 250 230 270 200C290 170 330 180 345 215C310 190 285 215 270 240C250 275 205 262 170 270Z" fill="#fff" opacity=".28"/>' +
      '<path d="M190 300C230 330 290 335 335 290C300 345 220 350 190 300Z" fill="#fff" opacity=".18"/>' +
      '<ellipse cx="222" cy="205" rx="40" ry="22" fill="#fff" opacity=".6" transform="rotate(-35 222 205)"/>' + sp + '</svg>';
  }

  /* ---------------- client ---------------- */
  var CSS = '.g-spell-duel{position:absolute;inset:0;display:flex;flex-direction:column;overflow:hidden;color:#f1ecff;font-family:Inter,"Segoe UI",system-ui,sans-serif;background:radial-gradient(110% 70% at 50% 25%,#34176f 0%,#190b43 55%,#0a0420 100%);user-select:none;-webkit-user-select:none;touch-action:manipulation}' +
    '.g-spell-duel .arena{position:relative;flex:1;min-height:200px;background:radial-gradient(60% 28% at 50% 86%,rgba(92,240,255,.16),transparent 70%),radial-gradient(50% 24% at 50% 24%,rgba(154,123,255,.14),transparent 70%)}' +
    '.g-spell-duel .wz{position:absolute;width:104px;transform:translate(-50%,-50%);text-align:center;transition:opacity .4s,filter .4s}' +
    '.g-spell-duel .wz .sg{width:clamp(56px,9.5vh,88px);aspect-ratio:80/96;margin:0 auto;position:relative;transition:filter .25s;animation:sdbob 2.8s ease-in-out infinite alternate}' +
    '.g-spell-duel .wz .sg svg{width:100%;height:100%;display:block}' +
    '.g-spell-duel .wz.turn .sg{filter:drop-shadow(0 0 6px #fff) drop-shadow(0 0 16px var(--wc))}' +
    '.g-spell-duel .wz.tg .sg{filter:drop-shadow(0 0 5px #ffd966) drop-shadow(0 0 18px #ffd966);animation:sdpulse .8s infinite alternate;cursor:pointer}' +
    '.g-spell-duel .wz.tg{cursor:pointer}' +
    '.g-spell-duel .wz.dead{opacity:.28;filter:grayscale(1)}' +
    '.g-spell-duel .wz b{display:block;font-size:12px;font-weight:700;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.g-spell-duel .hpb{position:relative;height:12px;border-radius:7px;background:rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.25);overflow:hidden;margin-top:2px}' +
    '.g-spell-duel .hpb i{position:absolute;left:0;top:0;bottom:0;border-radius:6px;transition:width .45s cubic-bezier(.2,.8,.2,1),background .3s}' +
    '.g-spell-duel .hpb span{position:absolute;inset:0;font-size:9px;font-weight:800;line-height:10px;text-shadow:0 1px 2px #000}' +
    '.g-spell-duel .stt{height:15px;margin-top:2px;display:flex;gap:3px;justify-content:center}' +
    '.g-spell-duel .stt u{text-decoration:none;font-size:9px;font-weight:800;padding:1px 5px;border-radius:8px;color:#071026}' +
    '.g-spell-duel .fxl{position:absolute;inset:0;pointer-events:none;overflow:hidden}' +
    '.g-spell-duel .orb{position:absolute;left:0;top:0;border-radius:50%}' +
    '.g-spell-duel .rg{position:absolute;left:0;top:0;width:60px;height:60px;border-radius:50%;margin:-30px 0 0 -30px}' +
    '.g-spell-duel .fn{position:absolute;left:0;top:0;font-size:22px;font-weight:900;text-shadow:0 2px 6px rgba(0,0,0,.8);white-space:nowrap}' +
    '.g-spell-duel .log{padding:5px 14px;min-height:42px;font-size:12px;line-height:1.35;color:#cdbfff;background:rgba(0,0,0,.25);border-top:1px solid rgba(255,255,255,.08)}' +
    '.g-spell-duel .log div{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:.55}.g-spell-duel .log div:last-child{opacity:1;color:#fff}' +
    '.g-spell-duel .info{padding:6px 12px 2px;text-align:center;font-size:13px;min-height:36px;font-weight:600}' +
    '.g-spell-duel .info small{display:block;font-weight:500;opacity:.8;font-size:12px}' +
    '.g-spell-duel .btns{display:flex;justify-content:center;gap:10px;min-height:48px;align-items:center}' +
    '.g-spell-duel .btns button{min-height:44px;padding:0 22px;border-radius:22px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.1);color:#fff;font:700 14px/1 inherit;cursor:pointer}' +
    '.g-spell-duel .btns button.hot{background:linear-gradient(180deg,#6ff3ff,#1fa6d6);color:#021a2a;border-color:#b9fbff;box-shadow:0 0 18px rgba(92,240,255,.45)}' +
    '.g-spell-duel .hand{display:flex;justify-content:center;gap:5px;padding:6px 8px max(18px,env(safe-area-inset-bottom));align-items:flex-end;min-height:110px}' +
    '.g-spell-duel .cd{position:relative;flex:none;border-radius:10px;background:linear-gradient(180deg,#2c2160,#140d33);border:1.5px solid var(--cc);box-shadow:0 4px 10px rgba(0,0,0,.5),inset 0 0 14px -6px var(--cc);cursor:pointer;transition:transform .2s cubic-bezier(.2,.8,.2,1),box-shadow .2s;text-align:center;overflow:hidden;animation:sdin .35s cubic-bezier(.2,.8,.2,1) backwards}' +
    '.g-spell-duel .cd.sel{transform:translateY(-16px);box-shadow:0 0 0 2px #fff,0 0 20px var(--cc),0 8px 14px rgba(0,0,0,.5)}' +
    '.g-spell-duel .cd.off{opacity:.55}' +
    '.g-spell-duel .cd .gl{margin:9% auto 0;width:54%}.g-spell-duel .cd .gl svg{width:100%;height:auto;display:block;filter:drop-shadow(0 0 5px var(--cc))}' +
    '.g-spell-duel .cd em{position:absolute;left:4px;top:3px;font-style:normal;font-size:10px;font-weight:900;color:var(--cc)}' +
    '.g-spell-duel .cd .qk{position:absolute;right:4px;top:4px;width:7px;height:7px;background:var(--cc);transform:rotate(45deg);border-radius:1px}' +
    '.g-spell-duel .cd .nm{position:absolute;left:2px;right:2px;bottom:3px;font-size:10px;font-weight:800;line-height:1.05}' +
    '.g-spell-duel .cd .nm small{display:block;margin-top:2px;font-size:9px;font-weight:600;color:var(--cc);line-height:1.1}' +
    '.g-spell-duel .cd .qk2{position:absolute;right:3px;top:3px;font-size:8px;font-weight:900;background:var(--cc);color:#0d0724;border-radius:5px;padding:1px 3px}' +
    '.g-spell-duel .cast{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(250px,64%);display:flex;gap:10px;align-items:center;padding:10px 12px;border-radius:14px;background:rgba(10,5,32,.92);border:2px solid var(--cc);box-shadow:0 0 26px -4px var(--cc);pointer-events:none;animation:sdpop .35s cubic-bezier(.2,1.4,.4,1)}' +
    '.g-spell-duel .cast svg{flex:none;width:46px;height:46px}.g-spell-duel .cast b{display:block;font-size:14px;line-height:1.2}.g-spell-duel .cast span{display:block;font-size:12px;color:#cdbfff;margin-top:3px;line-height:1.25}' +
    '@keyframes sdpop{from{transform:translate(-50%,-50%) scale(.6);opacity:0}}@keyframes sdbob{from{translate:0 0}to{translate:0 -5px}}' +
    '.g-spell-duel .shk{animation:sdshake .3s}' +
    '@keyframes sdpulse{from{transform:scale(1)}to{transform:scale(1.07)}}@keyframes sdin{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}' +
    '@keyframes sdshake{0%,100%{translate:0}20%{translate:-7px}60%{translate:7px}}';

  function mount(el, ctx) {
    Arcade.css(CSS);
    var root = document.createElement('div');
    root.className = 'g-spell-duel';
    var maxHp = MAXHP;
    el.appendChild(root);
    root.innerHTML = '<div class="arena"><div class="fxl"></div></div><div class="log"></div><div class="info"></div><div class="btns"></div><div class="hand"></div>';
    var arena = root.querySelector('.arena'), fxl = root.querySelector('.fxl'), logEl = root.querySelector('.log'), infoEl = root.querySelector('.info'), btnsEl = root.querySelector('.btns'), handEl = root.querySelector('.hand');
    var me = ctx.me >= 0 ? ctx.me : 0, S = null, sel = -1, wz = [], shown = [], lastFx = -1, dead = false, timers = [];
    var PAL = ['#5cf0ff', '#ff7bd0', '#ffd966', '#9bff6a'];
    function later(f, ms) { var t = setTimeout(function () { if (!dead) f(); }, ms); timers.push(t); }
    function pos(n, p) {
      var rel = (p - me + n) % n;
      var T = { 2: [[50, 76], [50, 24]], 3: [[50, 76], [22, 30], [78, 30]], 4: [[50, 76], [15, 50], [50, 23], [85, 50]] }[n] || [[50, 76], [50, 24]];
      return T[rel];
    }
    function center(p) { var r = wz[p].el, a = arena.getBoundingClientRect(), b = r.querySelector('.sg').getBoundingClientRect(); return { x: b.left - a.left + b.width / 2, y: b.top - a.top + b.height / 2 }; }
    function build(s) {
      for (var p = 0; p < s.n; p++) {
        var col = (ctx.players && ctx.players[p] && /^#[0-9a-f]{6}$/i.test(ctx.players[p].color || '')) ? ctx.players[p].color : PAL[p % 4];
        var d = document.createElement('div'), ps = pos(s.n, p);
        d.className = 'wz'; d.style.left = ps[0] + '%'; d.style.top = ps[1] + '%'; d.style.setProperty('--wc', col);
        d.innerHTML = '<div class="sg">' + sigil(col) + '</div><b></b><div class="hpb"><i></i><span></span></div><div class="stt"></div>';
        d.querySelector('b').textContent = ctx.name(p);
        (function (p) { d.onclick = function () { onWizard(p); }; })(p);
        arena.insertBefore(d, fxl);
        wz.push({ el: d, i: d.querySelector('.hpb i'), t: d.querySelector('.hpb span'), st: d.querySelector('.stt') });
      }
    }
    function setHp(p, v) {
      shown[p] = v;
      var w = wz[p], f = v / maxHp;
      w.i.style.width = (f * 100) + '%';
      w.i.style.background = f > 0.5 ? 'linear-gradient(180deg,#7dffa8,#1fb35b)' : f > 0.25 ? 'linear-gradient(180deg,#ffe27a,#d9a21b)' : 'linear-gradient(180deg,#ff8f8f,#d92b3d)';
      w.t.textContent = v;
    }
    function updWiz(s) {
      for (var p = 0; p < s.n; p++) {
        var w = wz[p];
        w.el.classList.toggle('dead', !s.alive[p]);
        w.el.classList.toggle('turn', s.turn === p && !s.over);
        var st = '';
        if (s.ward[p]) st += '<u style="background:#4fd1ff">Ward</u>';
        if (s.mirror[p]) st += '<u style="background:#d9e6ff">Mirror</u>';
        if (s.skip[p]) st += '<u style="background:#6fd8ff">Frozen</u>';
        w.st.innerHTML = st;
        w.el.classList.toggle('tg', targeting(s) && p !== me && s.alive[p]);
      }
    }
    function myTurn(s) { return s.turn === me && !s.over && s.alive[me]; }
    function targeting(s) { return myTurn(s) && s.phase === 'play' && sel >= 0 && s.hands[me][sel] && SP[s.hands[me][sel]].t; }
    function foes(s) { var o = []; for (var q = 0; q < s.n; q++) if (q !== me && s.alive[q]) o.push(q); return o; }
    function onWizard(p) {
      var s = S; if (!s || !targeting(s)) return;
      if (p === me || !s.alive[p]) { ctx.sfx('bad'); return; }
      ctx.sfx('tap'); var i = sel; sel = -1; ctx.send({ k: 'cast', i: i, t: p });
    }
    function renderHand(s, prev) {
      var h = s.hands[me], n = h.length, W = handEl.clientWidth || 370;
      var cw = Math.max(50, Math.min(80, (W - 16 - (n - 1) * 5) / Math.max(n, 1))), ch = cw * 1.65;
      var grew = prev && prev.hands[me] && n > prev.hands[me].length ? prev.hands[me].length : (prev ? 1e9 : 0);
      handEl.textContent = '';
      h.forEach(function (id, i) {
        var c = document.createElement('div'), sp = SP[id];
        c.className = 'cd' + (i === sel ? ' sel' : '') + (!myTurn(s) ? ' off' : '');
        c.style.cssText = 'width:' + cw + 'px;height:' + ch + 'px;--cc:' + sp.col + (i >= grew ? ';animation-delay:' + ((i - grew) * 80 + 150) + 'ms' : ';animation:none');
        c.innerHTML = (sp.q ? '<span class="qk2">+1</span>' : '') + '<div class="gl">' + glyphSvg(id, 48) + '</div><div class="nm">' + sp.n + '<small>' + SHORT[id] + '</small></div>';
        c.onclick = function () {
          if (!myTurn(s)) { ctx.sfx('bad'); c.classList.add('shk'); return; }
          if (s.phase === 'play' && s.plays >= 1 && !s.again) { ctx.sfx('bad'); c.classList.add('shk'); return; }
          ctx.sfx('tap'); sel = sel === i ? -1 : i; refresh();
        };
        handEl.appendChild(c);
      });
    }
    function renderUI(s) {
      var m = '', sub = '', id = sel >= 0 ? s.hands[me][sel] : null;
      if (s.over) { var r = result(s); m = r.text; }
      else if (!s.alive[me]) m = 'You were defeated. Watching the duel.';
      else if (!myTurn(s)) m = ctx.name(s.turn) + ' is casting';
      else if (s.phase === 'discard') { m = 'Too many cards (the limit is ' + (s.hl || HAND) + ')'; sub = id ? SP[id].n + ': ' + SP[id].d : 'Tap one to throw away'; }
      else if (s.again) { m = 'Quick spell. Cast one more or end your turn'; sub = id ? SP[id].n + ': ' + SP[id].d : ''; }
      else { m = 'Your turn: play one card'; sub = id ? SP[id].n + ': ' + SP[id].d : 'Tap a card to see what it does. Cards marked +1 let you play another.'; if (id && SP[id].t) sub += ' Now tap a wizard.'; }
      infoEl.innerHTML = '<div></div><small></small>'; infoEl.firstChild.textContent = m; infoEl.lastChild.textContent = sub;
      btnsEl.textContent = '';
      var add = function (t, hot, f) { var b = document.createElement('button'); b.textContent = t; if (hot) b.className = 'hot'; b.onclick = f; btnsEl.appendChild(b); };
      if (myTurn(s)) {
        if (s.phase === 'discard') { if (id) add('Discard ' + SP[id].n, true, function () { var i = sel; sel = -1; ctx.send({ k: 'discard', i: i }); }); }
        else {
          if (id && (!SP[id].t || foes(s).length === 1)) add('Cast ' + SP[id].n, true, function () { var i = sel; sel = -1; ctx.send({ k: 'cast', i: i, t: foes(s)[0] }); });
          if (!(s.plays >= 1 && !s.again) || s.again || s.plays >= 1) add(s.plays ? 'End turn' : 'Skip casting', false, function () { sel = -1; ctx.send({ k: 'end' }); });
        }
      }
      logEl.textContent = '';
      s.log.slice(-4).forEach(function (t) { var d = document.createElement('div'); d.textContent = t.replace(/^You (hit|freeze|spark|siphon|mend|raise|draw|call|swap|reflect|discard)s/, 'You $1').replace(/^You is/, 'You are').replace(/You's/g, 'Your'); logEl.appendChild(d); });
    }
    function refresh() { if (!S) return; renderHand(S, null); updWiz(S); renderUI(S); }

    /* effects */
    function spawn(cls, css, html) { var d = document.createElement('div'); d.className = cls; d.style.cssText = css; if (html) d.textContent = html; fxl.appendChild(d); return d; }
    function proj(a, b, col) {
      var A = center(a), B = center(b);
      for (var k = 0; k < 4; k++) {
        var sz = 34 - k * 6, o = spawn('orb', 'width:' + sz + 'px;height:' + sz + 'px;margin:' + (-sz / 2) + 'px 0 0 ' + (-sz / 2) + 'px;background:radial-gradient(circle,#fff,' + col + ' 55%,transparent 75%);box-shadow:0 0 ' + (18 - k * 3) + 'px ' + col + ';opacity:' + (1 - k * 0.22));
        var an = o.animate([{ transform: 'translate(' + A.x + 'px,' + A.y + 'px) scale(.6)' }, { transform: 'translate(' + B.x + 'px,' + B.y + 'px) scale(1)' }], { duration: 560, delay: k * 40, easing: 'cubic-bezier(.4,0,.8,.6)', fill: 'both' });
        (function (o) { an.onfinish = function () { o.remove(); }; })(o);
      }
    }
    function ring(p, col, grow) {
      var C = center(p), r = spawn('rg', 'border:3px solid ' + col + ';box-shadow:0 0 20px ' + col + ',inset 0 0 14px ' + col);
      var an = r.animate([{ transform: 'translate(' + C.x + 'px,' + C.y + 'px) scale(' + (grow ? 0.4 : 0.3) + ')', opacity: 1 }, { transform: 'translate(' + C.x + 'px,' + C.y + 'px) scale(' + (grow ? 1.5 : 1.8) + ')', opacity: 0 }], { duration: 520, easing: 'ease-out' });
      an.onfinish = function () { r.remove(); };
    }
    function glow(p, col) {
      var C = center(p), r = spawn('rg', 'background:radial-gradient(circle,' + col + 'cc,transparent 70%);width:80px;height:80px;margin:-40px 0 0 -40px');
      var an = r.animate([{ transform: 'translate(' + C.x + 'px,' + (C.y + 10) + 'px) scale(.6)', opacity: 0 }, { transform: 'translate(' + C.x + 'px,' + (C.y - 8) + 'px) scale(1.3)', opacity: 1, offset: 0.4 }, { transform: 'translate(' + C.x + 'px,' + (C.y - 22) + 'px) scale(1.5)', opacity: 0 }], { duration: 760, easing: 'ease-out' });
      an.onfinish = function () { r.remove(); };
    }
    function float(p, text, col, dy) {
      var C = center(p), d = spawn('fn', 'color:' + col, text);
      d.style.marginLeft = '-' + (text.length * 6) + 'px';
      var y0 = C.y - 20 + (dy || 0);
      // long spell names must stay on screen next to wizards near the edges
      var half = d.offsetWidth * 0.6 + 4, left = parseFloat(d.style.marginLeft) || 0, mid = d.offsetWidth / 2 + left;
      C = { x: Math.max(half - mid, Math.min(root.clientWidth - half - mid, C.x)), y: C.y };
      var an = d.animate([{ transform: 'translate(' + C.x + 'px,' + y0 + 'px) scale(.6)', opacity: 0 }, { transform: 'translate(' + C.x + 'px,' + (y0 - 18) + 'px) scale(1.15)', opacity: 1, offset: 0.25 }, { transform: 'translate(' + C.x + 'px,' + (y0 - 52) + 'px) scale(1)', opacity: 0 }], { duration: 1100, easing: 'ease-out' });
      an.onfinish = function () { d.remove(); };
    }
    function shake(p) { var e = wz[p].el.querySelector('.sg'); e.classList.remove('shk'); void e.offsetWidth; e.classList.add('shk'); }
    var banner = null;
    function announce(e, s) {
      if (banner) banner.remove();
      var sp = SP[e.s], aim = null;
      s.fx.ev.forEach(function (x) { if (!aim && x.t === 'proj' && x.a === e.a) aim = x.b; });
      var who = e.a === me ? 'You cast ' : ctx.name(e.a) + ' casts ';
      var on = e.s === 'chain' ? ' on everyone' : aim === null ? '' : aim === me ? ' on YOU' : ' on ' + ctx.name(aim);
      banner = document.createElement('div'); banner.className = 'cast'; banner.style.setProperty('--cc', sp.col);
      banner.innerHTML = glyphSvg(e.s, 46) + '<div><b></b><span></span></div>';
      banner.querySelector('b').textContent = who + sp.n + on;
      banner.querySelector('span').textContent = sp.d + (sp.q ? ' (Quick: may cast again.)' : '');
      arena.appendChild(banner);
      var mine = banner; later(function () { if (banner === mine) { mine.remove(); banner = null; } }, 2600);
    }
    function playFx(s) {
      var acc = 0, i;
      s.fx.ev.forEach(function (e) {
        var at = acc;
        (function (e) {
          later(function () {
            if (e.t === 'cast') { ctx.sfx('whoosh'); announce(e, s); }
            else if (e.t === 'proj') proj(e.a, e.b, SP[e.s].col);
            else if (e.t === 'hit') { if (e.v) { ring(e.b, '#ff6a6a'); float(e.b, '-' + e.v, '#ff7a7a'); shake(e.b); ctx.sfx(e.b === me ? 'bad' : 'pop'); } setHp(e.b, e.hp); }
            else if (e.t === 'heal') { if (e.v) { glow(e.b, '#55f08a'); float(e.b, '+' + e.v, '#7dffa8'); ctx.sfx('good'); } setHp(e.b, e.hp); }
            else if (e.t === 'wardup') { ring(e.b, '#4fd1ff', true); ctx.sfx('tick'); }
            else if (e.t === 'mirup') { ring(e.b, '#d9e6ff', true); ctx.sfx('tick'); }
            else if (e.t === 'block') { ring(e.b, '#4fd1ff', true); float(e.b, 'Blocked', '#8fe3ff'); ctx.sfx('tick'); }
            else if (e.t === 'refl') { ring(e.b, '#d9e6ff', true); float(e.b, 'Reflected', '#eef3ff'); ctx.sfx('tick'); }
            else if (e.t === 'frost') { glow(e.b, '#6fd8ff'); float(e.b, 'Frozen', '#9fe6ff', 18); }
            else if (e.t === 'hexd') { float(e.b, 'Discard ' + e.v, '#b9ff8f'); ctx.sfx('pop'); }
            else if (e.t === 'swap') { glow(e.a, '#ff7bd0'); glow(e.b, '#ff7bd0'); float(e.b, 'Swapped', '#ffa6e0'); ctx.sfx('flip'); }
            else if (e.t === 'ko') { ctx.sfx(e.b === me ? 'lose' : 'pop'); float(e.b, 'Defeated', '#fff'); }
          }, at);
        })(e);
        if (e.t === 'proj') acc += 580;
        else if (e.t === 'cast') acc += 750;
        else if (e.t === 'hit' || e.t === 'heal') acc += 260;
      });
      later(function () { for (var p = 0; p < s.n; p++) setHp(p, s.hp[p]); }, acc + 250);
    }

    ctx.onState(function (s, prev) {
      if (dead) return;
      maxHp = s.max || MAXHP;
      if (!wz.length) { build(s); for (var p = 0; p < s.n; p++) setHp(p, s.hp[p]); ctx.sfx('deal'); }
      S = s; sel = -1;
      renderHand(s, prev); updWiz(s); renderUI(s);
      if (prev && s.fx.n !== lastFx && s.fx.ev.length) playFx(s);
      else if (!prev || !s.fx.ev.length) for (var q = 0; q < s.n; q++) if (shown[q] !== s.hp[q]) setHp(q, s.hp[q]);
      lastFx = s.fx.n;
    });
    if (ctx.onResize) ctx.onResize(function () { if (S) renderHand(S, null); });
    return { destroy: function () { dead = true; timers.forEach(clearTimeout); root.remove(); } };
  }

/* After-game report: records one value per player from every state this device receives, then graphs it. */
function matchReport(mount, result, cfg) {
  return function (el, ctx) {
    const view = mount.call(this, el, ctx) || {}, end = view.destroy, t0 = Date.now(), T = {};
    let lines = null, prev = null, last = 0, rep = null, timer = 0, done = false;
    const bump = (k, i, n) => { T[k] = T[k] || {}; T[k][i] = (T[k][i] || 0) + n; };
    const top = (k, i, n) => { T[k] = T[k] || {}; T[k][i] = Math.max(T[k][i] || 0, n); };
    const of = (k, i) => (T[k] && T[k][i]) || 0;
    ctx.onState(s => {
      if (done) return;
      const res = result(s), now = Date.now();
      if (cfg.watch) cfg.watch(s, prev, { T, bump, top, of });
      prev = s;
      if (cfg.every && !res && lines && now - last < cfg.every) return;
      const v = cfg.sample(s);
      if (v) { last = now; if (!lines) lines = v.map(() => []); v.forEach((x, i) => lines[i].push(x)); }
      if (!res) return;
      done = true;
      timer = setTimeout(() => {
        const me = ctx.me, who = me >= 0 ? me : res.winner >= 0 ? res.winner : 0, secs = Math.round((now - t0) / 1000);
        const names = cfg.names || ctx.players.map((p, i) => ctx.name(i));
        const mine = res.team ? res.team.members.indexOf(me) >= 0 : res.winner === me;
        const data = lines || [];
        rep = Arcade.ui.report(el, {
          title: res.draw ? 'Draw' : me >= 0 && mine ? 'You win' : res.team ? res.team.name + ' wins' : me >= 0 && res.winner >= 0 && ctx.players.length === 2 ? 'You lose' : res.winner >= 0 ? ctx.name(res.winner) + ' wins' : 'Game over',
          sub: res.text, yLabel: cfg.y, xLabel: cfg.x,
          series: data.map((d, i) => ({ name: names[i], color: (cfg.colors && cfg.colors[i]) || (ctx.players[i] && ctx.players[i].color) || ['#60a5fa', '#f87171', '#34d399', '#fbbf24'][i % 4], data: d })),
          stats: cfg.stats(s, { who, of, data, names, time: Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'), my: t => (me >= 0 ? 'Your ' + t : names[who] + ' ' + t) }),
          buttons: [{ label: 'Continue', primary: true, onClick: () => rep.close() }]
        });
      }, cfg.every ? 550 : 940);
    });
    view.destroy = () => { done = true; clearTimeout(timer); if (rep) rep.close(); if (end) end.call(view); };
    return view;
  };
}
const REPORT = {
  y: 'Health', x: 'Actions',
  sample: s => s.hp.map(v => Math.max(0, v)),
  watch: (s, prev, h) => { if (prev) s.hp.forEach((v, i) => { const d = Math.max(0, v) - Math.max(0, prev.hp[i]); if (d < 0) h.bump('hurt', i, -d); else if (d > 0) h.bump('heal', i, d); }); },
  stats: (s, r) => [['Turns', s.turns], [r.my('damage taken'), r.of('hurt', r.who)], [r.my('health healed'), r.of('heal', r.who)], ['Game time', r.time]]
};
  Arcade.register({
    id: 'spell-duel', title: 'Spell Duel', tagline: 'Cast spells. Last wizard standing.',
    how: 'Knock the other wizards to 0 health. On your turn, play one card. A card marked +1 lets you play a second one. Keep at most 5 cards.', pace: 2800,
    colors: ['#22d3ee', '#2a0f6b'], kind: 'turn', cat: 'cards', players: { min: 2, max: 4 }, modes: ['ai', 'party'],
    options: [{ id: 'hp', label: 'Health', hint: 'Less health means a shorter duel', type: 'select', choices: [{ v: 12, label: 'Quick, 12' }, { v: 20, label: 'Normal, 20' }, { v: 30, label: 'Long, 30' }], default: 20 },
      { id: 'hand', label: 'Hand size', hint: 'Cards you start with and can hold at the end of your turn', type: 'select', choices: [{ v: 4, label: '4 cards' }, { v: 5, label: '5 cards' }, { v: 6, label: '6 cards' }], default: 5 }],
    cover: cover, init: init, action: action, ai: ai, redact: redact, result: result, mount: matchReport(mount, result, REPORT)
  });
})();
