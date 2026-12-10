/* Color Clash: a shedding card game. Match color or value, empty your hand first. */
(function () {
  'use strict';
  var COL = ['#d72600', '#0956bf', '#379711', '#ecb500'];
  var CNAME = ['Red', 'Blue', 'Green', 'Yellow'];
  var BLOCK = 10, TURN = 11, PULL = 12, PRISM = 13, PRISM4 = 14;

  /* ---------------- rules (pure) ---------------- */
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function mkDeck() {
    var d = [], c, v, i;
    for (c = 0; c < 4; c++) {
      d.push([c, 0]);
      for (v = 1; v <= 12; v++) { d.push([c, v]); d.push([c, v]); }
    }
    for (i = 0; i < 4; i++) { d.push([4, PRISM]); d.push([4, PRISM4]); }
    return d;
  }
  function top(s) { return s.disc[s.disc.length - 1]; }
  function playable(s, c) {
    var t = top(s);
    if (s.pend > 0) return c[1] === s.pk;
    if (c[0] === 4) return true;
    if (c[0] === s.color) return true;
    return t[0] !== 4 && c[1] === t[1];
  }
  // Official rule: Wild Draw Four only when you hold no card of the current color (stacking +4 on +4 is exempt).
  function legal(s, h, c) {
    if (!playable(s, c)) return false;
    return !(c[1] === PRISM4 && !s.pend && h.some(function (x) { return x[0] === s.color; }));
  }
  function nxt(s, from, steps) {
    return (((from + s.dir * steps) % s.n) + s.n) % s.n;
  }
  function drawCards(s, p, k) {
    var got = 0;
    for (var i = 0; i < k; i++) {
      if (!s.deck.length) {
        if (s.disc.length <= 1) break;
        var t = s.disc.pop();
        s.deck = shuffle(s.disc);
        s.disc = [t];
      }
      s.hands[p].push(s.deck.pop());
      got++;
    }
    return got;
  }
  function ev(s, k, p, extra) {
    var o = { n: (s.last ? s.last.n : 0) + 1, k: k, p: p };
    if (extra) for (var x in extra) o[x] = extra[x];
    s.last = o;
  }
  function init(players, opts) {
    var n = players.length, deck = shuffle(mkDeck()), hands = [], i, r, t;
    for (i = 0; i < n; i++) hands.push([]);
    var deal = [5, 7, 10].indexOf(+(opts && opts.hand)) >= 0 ? +opts.hand : 7;
    for (r = 0; r < deal; r++) for (i = 0; i < n; i++) hands[i].push(deck.pop());
    for (;;) {
      t = deck.pop();
      if (t[0] < 4 && t[1] < 10) break;
      deck.unshift(t);
    }
    return {
      n: n, names: players.map(function (p) { return p.name; }),
      deck: deck, disc: [t], hands: hands, until: !!(opts && opts.until), by: -1, turn: 0, dir: 1, color: t[0],
      drawn: -1, vuln: -1, winner: -1, moves: 0, stack: !!(opts && opts.stack), pend: 0, pk: 0, last: { n: 0, k: 'deal', p: -1 }
    };
  }
  function action(s, p, a) {
    if (!a || s.winner >= 0 || s.moves >= 600) return null;
    if (typeof p !== 'number' || p < 0 || p >= s.n) return null;
    var h = s.hands[p];
    if (a.k === 'uno') {
      if (s.vuln !== p) return null;
      s.vuln = -1; ev(s, 'uno', p); return s;
    }
    if (a.k === 'catch') {
      if (s.vuln < 0 || s.vuln === p) return null;
      var v = s.vuln; s.vuln = -1;
      drawCards(s, v, 2); ev(s, 'catch', v, { by: p }); return s;
    }
    if (p !== s.turn) return null;
    if (a.k === 'draw') {
      if (s.drawn >= 0) return null;
      s.vuln = -1; s.moves++;
      if (s.pend > 0) {
        var owed = s.pend, took = drawCards(s, p, owed);
        s.pend = 0; s.pk = 0; s.turn = nxt(s, p, 1);
        ev(s, 'take', p, { q: took, owed: owed });
        return s;
      }
      var got = drawCards(s, p, 1), more = got;
      // house rule: keep drawing until something can be played
      while (s.until && more && !legal(s, h, h[h.length - 1])) { more = drawCards(s, p, 1); got += more; }
      ev(s, 'draw', p, { q: got });
      if (got && legal(s, h, h[h.length - 1])) s.drawn = h.length - 1;
      else s.turn = nxt(s, p, 1);
      return s;
    }
    if (a.k === 'pass') {
      if (s.drawn < 0) return null;
      s.drawn = -1; s.turn = nxt(s, p, 1); ev(s, 'pass', p); return s;
    }
    if (a.k === 'play') {
      var i = a.i;
      if (typeof i !== 'number' || i % 1 !== 0 || i < 0 || i >= h.length) return null;
      if (s.drawn >= 0 && i !== s.drawn) return null;
      var c = h[i];
      if (!legal(s, h, c)) return null;
      if (c[0] === 4 && !(a.col === 0 || a.col === 1 || a.col === 2 || a.col === 3)) return null;
      h.splice(i, 1); s.disc.push(c); s.by = p;
      s.drawn = -1; s.vuln = -1; s.moves++;
      s.color = c[0] === 4 ? a.col : c[0];
      var extra = { c: c, col: s.color }, steps = 1, q;
      if (h.length === 0) {
        // a draw card played as the last card still makes the next player draw
        if (c[1] === PULL || c[1] === PRISM4) {
          extra.t = nxt(s, p, 1); extra.tq = drawCards(s, extra.t, s.pend + (c[1] === PULL ? 2 : 4)); s.pend = 0; s.pk = 0;
        }
        s.winner = p; ev(s, 'play', p, extra); return s;
      }
      if (h.length === 1 && !a.uno) s.vuln = p;
      if (c[1] === BLOCK) steps = 2;
      else if (c[1] === TURN) { s.dir = -s.dir; if (s.n === 2) steps = 2; }
      if (s.n === 2 && (c[1] === BLOCK || c[1] === TURN)) extra.again = 1;
      else if (s.stack && (c[1] === PULL || c[1] === PRISM4)) {
        s.pend += c[1] === PULL ? 2 : 4; s.pk = c[1];
        extra.pend = s.pend;
      } else if (c[1] === PULL || c[1] === PRISM4) {
        q = nxt(s, p, 1);
        extra.t = q; extra.tq = drawCards(s, q, c[1] === PULL ? 2 : 4);
        steps = 2;
      }
      s.turn = nxt(s, p, steps);
      ev(s, 'play', p, extra);
      return s;
    }
    return null;
  }
  var UNOP = { 1: 0.15, 2: 0.45, 3: 0.8, 4: 0.95, 5: 1 }, CATP = { 1: 0.03, 2: 0.2, 3: 0.5, 4: 0.85, 5: 1 }, MIST = { 1: 0.35, 2: 0.35, 3: 0.15, 4: 0.03, 5: 0 };
  // unseen[c]: cards of color c that are neither in the discard pile nor in this bot's hand (card counting)
  function unseenCounts(s, h) {
    var u = [25, 25, 25, 25, 8], i;
    for (i = 0; i < s.disc.length; i++) u[s.disc[i][0]]--;
    for (i = 0; i < h.length; i++) u[h[i][0]]--;
    return u;
  }
  function pickColor(s, h, skip, diff) {
    var cnt = [0, 0, 0, 0], i, b = -1, bc = -1e9, u = null;
    for (i = 0; i < h.length; i++) if (i !== skip && h[i][0] < 4) cnt[h[i][0]]++;
    if (diff <= 1) return Math.floor(Math.random() * 4);
    if (diff >= 5) u = unseenCounts(s, h);
    for (i = 0; i < 4; i++) {
      var sc = cnt[i] * (diff >= 3 ? 1 : 0.3) + Math.random() * (diff >= 4 ? 0.3 : 1.2);
      if (u) sc -= u[i] * 0.06;
      if (sc > bc) { bc = sc; b = i; }
    }
    return b;
  }
  function mkPlay(s, p, i, diff) {
    var h = s.hands[p], o = { k: 'play', i: i };
    if (h[i][0] === 4) o.col = pickColor(s, h, i, diff);
    if (h.length === 2 && Math.random() < UNOP[diff]) o.uno = true;
    return o;
  }
  function ai(s, p, diff) {
    if (s.winner >= 0 || s.turn !== p) return null;
    diff = UNOP[diff] ? diff : 3;
    var h = s.hands[p], i, moves = [];
    if (s.vuln >= 0 && s.vuln !== p && Math.random() < CATP[diff]) return { k: 'catch' };
    if (s.drawn >= 0) {
      if (!legal(s, h, h[s.drawn])) return { k: 'pass' };
      if (diff >= 4 && h[s.drawn][0] === 4 && h.length > 3 && Math.random() < 0.7) return { k: 'pass' };
      return mkPlay(s, p, s.drawn, diff);
    }
    for (i = 0; i < h.length; i++) if (legal(s, h, h[i])) moves.push(i);
    if (!moves.length) return { k: 'draw' };
    // stacking: when a penalty is pending, every level adds to it if it can
    if (s.pend > 0) return mkPlay(s, p, moves[Math.floor(Math.random() * moves.length)], diff);
    if (diff === 1 && Math.random() < 0.12) return { k: 'draw' };
    if (Math.random() < MIST[diff] || diff === 1) return mkPlay(s, p, moves[Math.floor(Math.random() * moves.length)], diff);
    var nx = nxt(s, p, 1), nc = s.hands[nx].length, best = -1, bs = -1e9, cnt = [0, 0, 0, 0];
    for (i = 0; i < h.length; i++) if (h[i][0] < 4) cnt[h[i][0]]++;
    var wilds = h.filter(function (c) { return c[0] === 4; }).length;
    for (var k = 0; k < moves.length; k++) {
      i = moves[k];
      var c = h[i], sc = Math.random() * (diff >= 4 ? 1 : 2);
      if (diff === 2) { sc += c[0] === 4 ? -10 : 10; if (best >= 0 && Math.random() < 0.5) continue; }
      else {
        if (c[0] === 4) sc += (c[1] === PRISM4 && nc <= 2) ? 40 : -40;
        else {
          sc += 10 + (c[1] < 10 ? c[1] * 0.5 : 0) + cnt[c[0]] * 2;
          if (nc <= 3 && (c[1] === PULL || c[1] === BLOCK || (c[1] === TURN && s.n === 2))) sc += 25;
        }
        if (h.length <= 2) sc += 60;
        if (diff >= 4) {
          // prefer plays that leave the hand able to continue (same color or same symbol)
          var rest = 0, nc2 = c[0] === 4 ? pickColor(s, h, i, diff) : c[0];
          for (var j = 0; j < h.length; j++) if (j !== i && (h[j][0] === 4 || h[j][0] === nc2 || (c[0] < 4 && h[j][1] === c[1]))) rest++;
          sc += rest * 3;
          if (s.n === 2 && (c[1] === BLOCK || c[1] === TURN)) sc += 12;
          if (c[0] === 4 && wilds >= 2 && h.length > 3) sc -= 8;
          if (diff >= 5 && c[0] < 4) { var u = unseenCounts(s, h); sc -= u[c[0]] * 0.1; }
        }
      }
      if (sc > bs) { bs = sc; best = i; }
    }
    if (best < 0) best = moves[0];
    return mkPlay(s, p, best, diff);
  }
  function redact(s, p) {
    var r = JSON.parse(JSON.stringify(s)); // pend / pk / stack are public information and stay in the copy
    r.deck = new Array(s.deck.length).fill(0);
    if (s.winner < 0 && s.moves < 600) {
      r.hands = s.hands.map(function (h, q) { return q === p ? h.slice() : new Array(h.length).fill(null); });
    }
    return r;
  }
  function result(s) {
    var w = s.winner;
    if (w < 0 && s.moves >= 600) {
      w = 0;
      for (var i = 1; i < s.n; i++) if (s.hands[i].length < s.hands[w].length) w = i;
    }
    if (w < 0) return null;
    return {
      winner: w, draw: false,
      text: s.winner >= 0 ? s.names[w] + ' played their last card' : s.names[w] + ' had the fewest cards',
      scores: s.hands.map(function (h) { return h.length; })
    };
  }

  /* ---------------- art ---------------- */
  var FONT = 'font-family="Arial Black,Arial,Helvetica,sans-serif" font-weight="900"';
  function txt(x, y, size, fill, t, sw) {
    return '<text x="' + x + '" y="' + y + '" text-anchor="middle" font-size="' + size + '" ' + FONT + ' font-style="italic" fill="' + fill + '"' +
      (sw ? ' stroke="#111" stroke-width="' + sw + '" paint-order="stroke" stroke-linejoin="round"' : '') + '>' + t + '</text>';
  }
  function miniCard(x, y, w, h, fill) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="3" fill="' + fill + '" stroke="#111" stroke-width="2"/>';
  }
  // the symbol of an action card, centred on (50,75)
  function symbol(v, fill) {
    if (v === BLOCK) return '<g fill="none"><circle cx="50" cy="75" r="19" stroke="#111" stroke-width="13"/><path d="M37 88L63 62" stroke="#111" stroke-width="13"/><circle cx="50" cy="75" r="19" stroke="' + fill + '" stroke-width="8"/><path d="M37 88L63 62" stroke="' + fill + '" stroke-width="8"/></g>';
    if (v === TURN) {
      var a = 'M31 80C31 66 40 58 55 57V49L73 63L55 77V69C46 69 42 73 41 84Z', st = ' fill="' + fill + '" stroke="#111" stroke-width="3" stroke-linejoin="round"';
      return '<g transform="rotate(-18 50 75)"><path d="' + a + '" transform="translate(-2 -6)"' + st + '/><path d="' + a + '" transform="rotate(180 50 75) translate(-2 -6)"' + st + '/></g>';
    }
    if (v === PULL) return miniCard(33, 55, 23, 34, fill) + miniCard(44, 63, 23, 34, fill);
    return '';
  }
  function face(c) {
    var wild = c[0] === 4, k = c[0], v = c[1];
    var base = wild ? '#17171a' : COL[k], mid, corner;
    var s = '<svg viewBox="0 0 100 150" xmlns="http://www.w3.org/2000/svg"><rect x="1" y="1" width="98" height="148" rx="11" fill="#fff" stroke="#9a9a9a" stroke-width="1"/><rect x="7" y="7" width="86" height="136" rx="7" fill="' + base + '"/>';
    if (wild) {
      var q = ['M50 75L50 25A31 50 0 0 1 81 75Z', 'M50 75L81 75A31 50 0 0 1 50 125Z', 'M50 75L50 125A31 50 0 0 1 19 75Z', 'M50 75L19 75A31 50 0 0 1 50 25Z'], qc = [COL[1], COL[2], COL[3], COL[0]];
      s += '<g transform="rotate(35 50 75)">' + q.map(function (d, i) { return '<path d="' + d + '" fill="' + qc[i] + '"/>'; }).join('') + '<ellipse cx="50" cy="75" rx="31" ry="50" fill="none" stroke="#fff" stroke-width="3"/></g>';
    } else s += '<ellipse cx="50" cy="75" rx="33" ry="56" fill="#fff" transform="rotate(35 50 75)"/>';
    if (v < 10) {
      mid = txt(48, 95, 58, base, v, 5) + (v === 6 || v === 9 ? '<rect x="35" y="101" width="28" height="6" fill="' + base + '" stroke="#111" stroke-width="2"/>' : '');
      corner = txt(19, 30, 21, '#fff', v, 3) + (v === 6 || v === 9 ? '<rect x="13" y="33" width="11" height="2.5" fill="#fff"/>' : '');
    } else if (v === PRISM) {
      mid = ''; corner = '<ellipse cx="18" cy="23" rx="7" ry="11" transform="rotate(35 18 23)" fill="' + COL[1] + '" stroke="#fff" stroke-width="2"/>';
    } else if (v === PRISM4) {
      mid = miniCard(40, 48, 20, 30, COL[1]) + miniCard(54, 57, 20, 30, COL[2]) + miniCard(27, 63, 20, 30, COL[3]) + miniCard(41, 73, 20, 30, COL[0]);
      corner = txt(20, 29, 18, '#fff', '+4', 3);
    } else {
      mid = symbol(v, base);
      corner = v === PULL ? txt(20, 29, 18, '#fff', '+2', 3) : '<g transform="translate(18 23) scale(.4) translate(-50 -75)">' + symbol(v, '#fff') + '</g>';
    }
    return s + mid + '<g>' + corner + '</g><g transform="rotate(180 50 75)">' + corner + '</g></svg>';
  }
  function back() {
    return '<svg viewBox="0 0 100 150" xmlns="http://www.w3.org/2000/svg"><rect x="1" y="1" width="98" height="148" rx="11" fill="#fff" stroke="#9a9a9a" stroke-width="1"/><rect x="7" y="7" width="86" height="136" rx="7" fill="#17171a"/>' +
      '<ellipse cx="50" cy="75" rx="32" ry="55" fill="' + COL[0] + '" transform="rotate(35 50 75)"/><g transform="rotate(-20 50 75)">' + txt(48, 84, 24, COL[3], 'CLASH', 5) + '</g></svg>';
  }
  function cover() {
    var cards = [[-32, [2, 12]], [-16, [3, 11]], [0, [0, 7]], [16, [1, 10]], [32, [4, 14]]];
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#12603a"/><ellipse cx="256" cy="256" rx="230" ry="200" fill="#17734a"/>' +
      cards.map(function (c) { return '<g transform="rotate(' + c[0] + ' 256 560)"><rect x="180" y="146" width="160" height="236" rx="18" fill="#000" opacity=".25"/>' + face(c[1]).replace('<svg ', '<svg x="176" y="138" width="160" height="240" ') + '</g>'; }).join('') + '</svg>';
  }

  /* ---------------- client ---------------- */
  var CSS = [
    '{position:absolute;inset:0;display:flex;flex-direction:column;overflow:hidden;color:#fff;font-family:Inter,"Segoe UI",system-ui,sans-serif;background:radial-gradient(110% 80% at 50% 40%,#ffa524 0,#dd4a17 45%,#7c1710 100%);user-select:none;-webkit-user-select:none;touch-action:manipulation}',
    ' .opps{display:flex;justify-content:center;gap:8px;padding:10px 8px 0}',
    ' .opp{flex:1;max-width:140px;min-width:0;background:rgba(45,6,2,.55);border:3px solid var(--pc);border-radius:14px;padding:5px 6px 6px;text-align:center;transition:transform .2s}',
    ' .opp.turn{background:var(--pc);transform:translateY(3px) scale(1.05);box-shadow:0 0 0 3px #fff,0 8px 20px rgba(60,5,0,.5)}',
    ' .opp b,.opp .cnt,.opp .said{text-shadow:0 1px 2px rgba(0,0,0,.7)}',
    ' .opp b{display:block;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    ' .bk{position:relative;height:36px;margin-top:4px}',
    ' .bk i{position:absolute;top:0;width:23px;height:35px}',
    ' svg{display:block}',
    ' .bk i svg{width:100%;height:100%}',
    ' .cnt{font-size:12px;margin-top:3px;font-weight:600}',
    ' .cnt.one{color:#fff35a;font-weight:900}',
    ' .said{font-size:11px;line-height:14px;min-height:28px;margin-top:3px;color:#fff}',
    ' .table{flex:1;position:relative;min-height:170px}',
    ' .deck{position:absolute;top:50%;left:calc(50% - 102px);width:84px;height:126px;margin-top:-70px;cursor:pointer;border-radius:10px}',
    ' .pile{position:absolute;top:50%;left:calc(50% + 18px);width:84px;height:126px;margin-top:-70px}',
    ' .halo{position:absolute;left:50%;top:50%;width:300px;height:230px;margin:-119px 0 0 -150px;border-radius:50%;background:radial-gradient(closest-side,var(--cur),transparent);opacity:.9;transition:background .3s;pointer-events:none}',
    ' .under{position:absolute;inset:0;filter:brightness(.8) drop-shadow(0 2px 2px rgba(0,0,0,.4))}',
    ' .tag{position:absolute;left:50%;bottom:calc(100% + 8px);translate:-50% 0;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:3px 12px;border-radius:12px;border:2px solid #fff;font-size:13px;font-weight:800;text-shadow:0 1px 2px rgba(0,0,0,.7);z-index:2}',
    ' .tag:empty{display:none}',
    ' .st::after,.pc::after,.hc::after,.fly::after{content:"";position:absolute;inset:0;border-radius:11%/7.5%;background:linear-gradient(118deg,rgba(255,255,255,.34),rgba(255,255,255,.06) 38%,transparent 52%,rgba(0,0,0,.18));box-shadow:inset 0 0 0 1px rgba(255,255,255,.5),0 2px 0 #c9c2b4,0 3px 0 #8d867a;pointer-events:none}',
    ' .deck.can{outline:4px solid #fff;outline-offset:6px}',
    ' .st{position:absolute;inset:0;filter:drop-shadow(0 2px 3px rgba(0,0,0,.45))}',
    ' .pc{position:absolute;inset:0;filter:drop-shadow(0 2px 3px rgba(0,0,0,.45))}',
    ' .st svg{width:100%;height:100%}',
    ' .pile svg{width:100%;height:100%}',
    ' .st:nth-child(1){transform:translate(-6px,6px)}',
    ' .st:nth-child(2){transform:translate(-3px,3px)}',
    ' .deck small{position:absolute;left:-10px;right:-10px;top:calc(100% + 11px);text-align:center;font-size:13px;font-weight:700}',
    ' .cur{position:absolute;left:calc(50% + 18px);width:84px;top:calc(50% + 66px);text-align:center;font-size:13px;font-weight:800;border-radius:12px;line-height:22px;border:2px solid #fff;box-sizing:border-box}',
    ' .dir{position:absolute;left:8px;right:8px;top:6px;text-align:center;font-size:12px;color:#fff;font-weight:700}',
    ' .log{text-align:center;font-size:14px;min-height:20px;padding:0 12px;color:#ffe9d6;font-weight:600}',
    ' .msg{align-self:center;text-align:center;font-size:15px;font-weight:800;margin:6px 10px 0;padding:6px 18px;border-radius:18px;background:rgba(45,6,2,.6)}',
    ' .msg.me{background:#fff;color:#2a0b02;box-shadow:0 6px 18px rgba(60,5,0,.45)}',
    ' .acts{display:flex;justify-content:center;flex-wrap:wrap;gap:10px;min-height:56px;align-items:center;padding:4px 10px}',
    ' .acts button{min-height:44px;padding:0 20px;border-radius:22px;border:2px solid #fff;background:transparent;color:#fff;font:800 14px/1 inherit;cursor:pointer}',
    ' .acts button.hot{background:#ffd51f;color:#1c1500;border-color:#ffd51f}',
    ' .acts button.bad{background:#d72600}',
    ' .hand{position:relative;height:158px;flex:none;margin-bottom:max(8px,env(safe-area-inset-bottom))}',
    ' .hand.two{height:214px}',
    ' .hc{position:absolute;transition:transform .15s;cursor:pointer;filter:drop-shadow(0 2px 3px rgba(0,0,0,.4))}',
    ' .hc svg{width:100%;height:100%}',
    ' .hc.dim{filter:brightness(.55)}',
    ' .fly{position:absolute;left:0;top:0;z-index:30;pointer-events:none;filter:drop-shadow(0 6px 8px rgba(0,0,0,.45))}',
    ' .fly svg{width:100%;height:100%}',
    ' .sheet{position:absolute;inset:0;z-index:40;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center}',
    ' .sheet[hidden]{display:none}',
    ' .sheet .in{width:280px;background:#17171a;border:3px solid #fff;border-radius:18px;padding:16px}',
    ' .sheet h3{margin:0 0 12px;text-align:center;font-size:16px}',
    ' .sheet .g4{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
    ' .sheet button{min-height:76px;border:0;border-radius:12px;font:800 17px/1 inherit;cursor:pointer}',
    ' .toast{position:absolute;left:50%;top:40%;z-index:35;transform:translate(-50%,-50%);padding:10px 20px;border-radius:12px;background:#17171a;border:3px solid #fff;font-weight:800;font-size:16px;white-space:nowrap;pointer-events:none;animation:ccfade 1.7s forwards}'
  ].map(function (r) { return '.g-color-clash' + (r.charAt(0) === '{' ? '' : '') + r; }).join('') +
    '@keyframes ccfade{0%{opacity:0;scale:.8}12%{opacity:1;scale:1}85%{opacity:1}100%{opacity:0}}' +
    '@keyframes ccshake{0%,100%{translate:0}25%{translate:-6px}75%{translate:6px}}.g-color-clash .shake{animation:ccshake .28s}';
  // sideways phones: smaller seats, piles and hand so everything stays on screen
  CSS += ['.said,.bk,.log,.dir{display:none}', '.table{min-height:100px}', '.deck,.pile{margin-top:-62px;scale:.7}', '.deck small{display:none}', '.cur{top:calc(50% + 42px);line-height:18px}',
    '.msg{position:absolute;left:10px;bottom:112px;z-index:5;margin:0}', '.acts{position:absolute;right:10px;bottom:106px;z-index:5}', '.hand,.hand.two{height:104px}'
  ].map(function (r) { return '.g-color-clash.short ' + r.replace(/,\./g, ',.g-color-clash.short .'); }).join('');
  var INK = ['#fff', '#fff', '#fff', '#1c1500'];

  function cardName(c, col) {
    var v = c[1];
    if (c[0] === 4) return (v === PRISM4 ? 'Wild Draw Four' : 'Wild') + ', chose ' + CNAME[col];
    return CNAME[c[0]] + ' ' + (v === BLOCK ? 'Skip' : v === TURN ? 'Reverse' : v === PULL ? 'Draw Two' : v);
  }

  function mount(el, ctx) {
    Arcade.css(CSS);
    var OPT = ctx.opts || {}, showHints = OPT.hints !== false, markLast = OPT.last === true;
    var root = document.createElement('div');
    root.className = 'g-color-clash';
    el.appendChild(root);
    root.innerHTML = '<div class="opps"></div><div class="table"><div class="halo"></div><div class="dir"></div><div class="deck"></div><div class="pile"></div><div class="cur"></div></div><div class="log"></div><div class="msg"></div><div class="acts"></div><div class="hand"></div><div class="sheet" hidden></div>';
    var q = function (c) { return root.querySelector('.' + c); };
    var oppsEl = q('opps'), deckEl = q('deck'), pileEl = q('pile'), curEl = q('cur'), dirEl = q('dir'), logEl = q('log'), msgEl = q('msg'), actsEl = q('acts'), handEl = q('hand'), sheetEl = q('sheet');
    var me = ctx.me >= 0 ? ctx.me : 0;
    // each seat keeps its own color for the whole session
    var SEAT = ['#2563eb', '#16a34a', '#9333ea', '#0f766e'];
    function seat(p) { var c = ctx.players && ctx.players[p] && ctx.players[p].color; return /^#[0-9a-f]{6}$/i.test(c || '') ? c : SEAT[p % 4]; }
    var S = null, armed = false, lastN = -1, tapPt = null, dead = false, timers = [], chips = {}, said = {};
    function later(f, ms) { var t = setTimeout(function () { if (!dead) f(); }, ms); timers.push(t); }
    function pt(e) { var r = e.getBoundingClientRect(), b = root.getBoundingClientRect(); return { x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height / 2 }; }
    function fly(html, a, b, w, h, dur, delay, cb) {
      var f = document.createElement('div');
      f.className = 'fly'; f.style.width = w + 'px'; f.style.height = h + 'px'; f.innerHTML = html; root.appendChild(f);
      var from = 'translate(' + (a.x - w / 2) + 'px,' + (a.y - h / 2) + 'px)', to = 'translate(' + (b.x - w / 2) + 'px,' + (b.y - h / 2) + 'px)';
      f.style.transform = from;
      var an = f.animate([{ transform: from + ' rotate(-18deg) scale(.9)' }, { transform: to + ' translateY(-34px) rotate(4deg) scale(1.2)', offset: .75 }, { transform: to }], { duration: dur, delay: delay || 0, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'both' });
      an.onfinish = function () { f.remove(); if (cb && !dead) cb(); };
    }
    function toast(t) { var old = root.querySelector('.toast'); if (old) old.remove(); var d = document.createElement('div'); d.className = 'toast'; d.textContent = t; root.appendChild(d); later(function () { d.remove(); }, 1700); }
    function shake(e) { e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake'); }
    function who(p) { return p === me ? 'You' : ctx.name(p); }
    function draws(p, k) { return who(p) + (p === me ? ' draw ' : ' draws ') + k; }
    function canMove(s) { var h = s.hands[me]; return h.some(function (c) { return legal(s, h, c); }); }

    // one plain sentence about the last thing that happened
    function note(s) {
      var L = s.last, t = '', short = '';
      if (!L || L.k === 'deal' || !markLast) return;
      if (L.k === 'play') {
        short = 'played ' + cardName(L.c, L.col); t = who(L.p) + ' ' + short;
        if (L.tq) t += '. ' + draws(L.t, L.tq);
      } else if (L.k === 'draw') { short = 'drew a card'; t = who(L.p) + ' ' + short; }
      else if (L.k === 'take') { short = 'drew ' + L.q + ' cards'; t = who(L.p) + ' ' + short; }
      else if (L.k === 'pass') { short = 'drew and passed'; t = who(L.p) + ' ' + short; }
      else if (L.k === 'uno') { short = 'called last card'; t = who(L.p) + ' ' + short; }
      else if (L.k === 'catch') { short = 'caught, drew 2'; t = (L.p === me ? 'You were' : ctx.name(L.p) + ' was') + ' caught without calling and drew 2'; }
      logEl.textContent = t;
      said[L.p] = short;
    }
    function renderOpps(s) {
      oppsEl.textContent = ''; chips = {};
      // seats in turn order, starting after you
      for (var k = 1; k < s.n; k++) {
        var p = (me + k) % s.n;
        var d = document.createElement('div');
        d.className = 'opp' + (s.turn === p && s.winner < 0 ? ' turn' : '');
        d.style.setProperty('--pc', seat(p));
        var b = document.createElement('b'); b.textContent = ctx.name(p); d.appendChild(b);
        var bk = document.createElement('div'); bk.className = 'bk';
        var cnt = s.hands[p].length, shown = Math.min(cnt, 7), w = 23 + (shown - 1) * 9, h = '';
        for (var i = 0; i < shown; i++) h += '<i style="left:calc(50% - ' + (w / 2) + 'px + ' + i * 9 + 'px)">' + back() + '</i>';
        bk.innerHTML = h; d.appendChild(bk);
        var c = document.createElement('div'); c.className = 'cnt' + (cnt === 1 ? ' one' : '');
        c.textContent = cnt + (cnt === 1 ? ' card' : ' cards'); d.appendChild(c);
        var sd = document.createElement('div'); sd.className = 'said'; sd.textContent = said[p] || ''; d.appendChild(sd);
        oppsEl.appendChild(d); chips[p] = d;
      }
    }
    function order(h) {
      var ix = h.map(function (_, i) { return i; });
      ix.sort(function (a, b) { return (h[a][0] - h[b][0]) || (h[a][1] - h[b][1]); });
      return ix;
    }
    function whyNot(s, c) {
      if (s.turn !== me) return 'Not your turn';
      if (s.pend > 0) return 'Stack a +' + (s.pk === PULL ? 2 : 4) + ' or draw ' + s.pend;
      if (s.drawn >= 0) return 'Only the card you drew';
      if (c[1] === PRISM4) return 'You still have a ' + CNAME[s.color] + ' card';
      return 'Match ' + CNAME[s.color] + ' or the symbol';
    }
    function renderHand(s, prev, newDelay) {
      var h = s.hands[me], n = h.length, W = handEl.clientWidth || 360;
      handEl.textContent = '';
      var short = root.clientHeight < 460;
      root.classList.toggle('short', short);
      var rows = 1, cw = short ? 54 : Math.min(80, Math.max(58, W * 0.2));
      if (!short && n > 1 && (W - cw - 16) / (n - 1) < 30) { rows = 2; cw = 62; }
      handEl.classList.toggle('two', rows === 2);
      var ch = cw * 1.5, per = Math.ceil(n / rows);
      var prevLen = prev && prev.hands[me] ? prev.hands[me].length : (prev ? n : 0);
      var myTurn = s.turn === me && s.winner < 0, dk = pt(deckEl);
      order(h).forEach(function (i, k) {
        var row = Math.floor(k / per), inRow = row === rows - 1 ? n - per * row : per, col = k - per * row;
        var step = inRow > 1 ? Math.min(cw * 0.8, (W - cw - 16) / (inRow - 1)) : 0;
        var x0 = (W - step * (inRow - 1) - cw) / 2;
        var c = h[i], e = document.createElement('div');
        var ok = myTurn && legal(s, h, c) && (s.drawn < 0 || s.drawn === i);
        var base = 'translateY(' + (ok && showHints ? -14 : 0) + 'px)';
        e.className = 'hc' + (showHints ? (ok ? ' ok' : (myTurn ? ' dim' : '')) : '');
        e.style.cssText = 'left:' + (x0 + col * step) + 'px;top:' + (20 + row * 90) + 'px;width:' + cw + 'px;height:' + ch + 'px;transform:' + base + ';z-index:' + k;
        e.innerHTML = face(c);
        e.onclick = function () {
          tapPt = pt(e);
          if (!ok) { ctx.sfx('bad'); shake(e); toast(whyNot(s, c)); return; }
          if (c[0] === 4) { openSheet(i); return; }
          ctx.sfx('tap'); ctx.send({ k: 'play', i: i, uno: armed && n === 2 });
        };
        handEl.appendChild(e);
        if (i >= prevLen) {
          var r = e.getBoundingClientRect(), b = root.getBoundingClientRect();
          var dx = dk.x + b.left - r.left - r.width / 2, dy = dk.y + b.top - r.top - r.height / 2;
          e.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: base }], { duration: 450, delay: (newDelay || 0) + (i - prevLen) * 120, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'backwards' });
        }
      });
    }
    function openSheet(i) {
      var h = '<div class="in"><h3>Choose a color</h3><div class="g4">';
      for (var c = 0; c < 4; c++) h += '<button data-c="' + c + '" style="background:' + COL[c] + ';color:' + INK[c] + '">' + CNAME[c] + '</button>';
      sheetEl.innerHTML = h + '</div></div>'; sheetEl.hidden = false;
      sheetEl.onclick = function (e) {
        var b = e.target.closest ? e.target.closest('button') : null;
        if (b) {
          sheetEl.hidden = true; ctx.sfx('tap');
          ctx.send({ k: 'play', i: i, col: +b.getAttribute('data-c'), uno: armed && S && S.hands[me].length === 2 });
        } else if (e.target === sheetEl) sheetEl.hidden = true;
      };
    }
    function renderTable(s) {
      // the last few discards stay visible under the top card, and the tag says who played it
      var n3 = s.disc.length, under = '';
      for (var u = Math.max(0, n3 - 4); u < n3 - 1; u++) under += '<div class="under" style="rotate:' + ((u * 47) % 31 - 15) + 'deg">' + face(s.disc[u]) + '</div>';
      pileEl.innerHTML = under + '<div class="pc">' + face(top(s)) + '</div><div class="tag"></div>';
      if (s.by >= 0) { var tg = pileEl.querySelector('.tag'); tg.textContent = who(s.by); tg.style.background = seat(s.by); }
      q('halo').style.setProperty('--cur', COL[s.color]);
      curEl.textContent = CNAME[s.color];
      curEl.style.background = COL[s.color]; curEl.style.color = INK[s.color];
      var dk = '';
      for (var i = 0; i < 3; i++) dk += '<div class="st">' + back() + '</div>';
      deckEl.innerHTML = dk + '<small>Draw pile</small>';
      deckEl.classList.toggle('can', s.winner < 0 && s.turn === me && s.drawn < 0 && !canMove(s));
      var n = nxt(s, s.turn, 1);
      dirEl.textContent = s.n > 2 && s.winner < 0 ? 'Next up: ' + (n === me ? 'you' : ctx.name(n)) : '';
    }
    function renderActs(s) {
      actsEl.textContent = '';
      var mine = s.hands[me].length, add = function (t, cls, f) { var b = document.createElement('button'); b.textContent = t; b.className = cls || ''; b.onclick = f; actsEl.appendChild(b); };
      if (s.winner >= 0) return;
      var send = function (k, snd) { return function () { ctx.sfx(snd || 'tap'); ctx.send({ k: k }); }; };
      if (s.turn === me && s.pend > 0) add('Draw ' + s.pend + ' cards', 'bad', send('draw'));
      else if (s.turn === me && s.drawn < 0) add('Draw a card', '', send('draw'));
      if (s.turn === me && s.drawn >= 0) add('Keep it and pass', '', send('pass'));
      if (s.vuln === me) add('Call last card', 'hot', send('uno', 'good'));
      else if (s.turn === me && mine === 2) add(armed ? 'Last card called' : 'Call last card', armed ? 'hot' : '', function () { armed = !armed; ctx.sfx('tap'); renderActs(S); });
      if (s.vuln >= 0 && s.vuln !== me) add('Catch ' + ctx.name(s.vuln), 'bad', send('catch'));
    }
    function renderMsg(s) {
      var m, mine = s.turn === me && s.winner < 0;
      if (s.winner >= 0) m = s.winner === me ? 'You win' : ctx.name(s.winner) + ' wins';
      else if (s.pend > 0) m = mine ? 'Stack a +' + (s.pk === PULL ? 2 : 4) + ' or draw ' + s.pend : ctx.name(s.turn) + ' must stack or draw ' + s.pend;
      else if (mine) m = s.drawn >= 0 ? 'Play the card you drew, or pass' : (canMove(s) ? 'Your turn' : 'No match. Draw a card');
      else m = ctx.name(s.turn) + '’s turn';
      msgEl.textContent = m;
      msgEl.className = 'msg' + (mine ? ' me' : '');
    }
    function animate(s, prev) {
      var L = s.last;
      if (!L || L.n === lastN) return;
      lastN = L.n;
      if (L.k === 'deal') {
        ctx.sfx('deal');
        Object.keys(chips).forEach(function (p) { for (var i = 0; i < 5; i++) fly(back(), pt(deckEl), pt(chips[p]), 23, 35, 420, 150 + i * 90); });
        return;
      }
      if (!prev) return;
      var src = function (p) { if (p !== me) return chips[p] ? pt(chips[p]) : pt(deckEl); return tapPt || pt(handEl); };
      var flyBacks = function (p, k, delay) { if (p !== me && chips[p]) for (var j = 0; j < Math.min(k, 6); j++) fly(back(), pt(deckEl), pt(chips[p]), 23, 35, 450, delay + j * 120); };
      var pc = pileEl.querySelector('.pc');
      if (L.k === 'play') {
        ctx.sfx(L.c[1] >= 10 ? 'whoosh' : 'place');
        // keep showing the old card until the new one lands on it
        if (pc && prev.disc.length) pc.innerHTML = face(prev.disc[prev.disc.length - 1]);
        fly(face(L.c), src(L.p), pt(pileEl), 84, 126, 520, 0, function () { if (pc) pc.innerHTML = face(L.c); });
        tapPt = null;
        if (L.tq) { flyBacks(L.t, L.tq, 560); later(function () { ctx.sfx('deal'); }, 560); }
        if (L.pend) toast('+' + L.pend + ' stacked');
        else if (L.again) toast(L.p === me ? 'You go again' : ctx.name(L.p) + ' goes again');
        else if (L.c[1] === BLOCK) toast('Skip');
        else if (L.c[1] === TURN) toast('Reverse');
        else if (L.tq) toast(draws(L.t, L.tq));
      } else if (L.k === 'draw') { ctx.sfx('deal'); flyBacks(L.p, 1, 0); }
      else if (L.k === 'take') { ctx.sfx('bad'); toast(draws(L.p, L.q)); flyBacks(L.p, L.q, 0); }
      else if (L.k === 'catch') { ctx.sfx(L.by === me ? 'good' : 'bad'); toast((L.p === me ? 'You are' : ctx.name(L.p) + ' is') + ' caught: draw 2'); }
      else if (L.k === 'uno') { ctx.sfx('pop'); toast('Last card'); }
    }
    function render(s, prev) {
      if (dead) return;
      if (armed && !(s.turn === me && s.hands[me].length === 2)) armed = false;
      if (s.turn !== me) sheetEl.hidden = true;
      if (prev) note(s); else logEl.textContent = 'Match the color or symbol of the top card';
      renderOpps(s); renderTable(s);
      var delay = 0;
      if (!prev) delay = 150;
      else if (s.last.k === 'play' && s.last.tq && s.last.t === me) delay = 560;
      renderHand(s, prev, delay);
      renderActs(s); renderMsg(s);
      animate(s, prev);
    }
    ctx.onState(function (s, prev) { S = s; render(s, prev); });
    if (ctx.onResize) ctx.onResize(function () { if (S) renderHand(S, S, 0); });
    deckEl.onclick = function () {
      if (!S) return;
      if (S.turn === me && S.winner < 0 && S.drawn < 0) { ctx.send({ k: 'draw' }); }
      else { ctx.sfx('bad'); shake(deckEl); }
    };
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
  y: 'Cards in hand', x: 'Turns',
  sample: s => s.hands.map(h => h.length),
  watch: (s, prev, h) => { if (prev) s.hands.forEach((c, i) => { if (c.length > prev.hands[i].length) h.bump('drew', i, c.length - prev.hands[i].length); }); },
  stats: (s, r) => [['Turns', s.moves], [r.my('cards drawn'), r.of('drew', r.who)], [r.my('biggest hand'), Math.max(0, ...(r.data[r.who] || []))], ['Game time', r.time]]
};
  Arcade.register({
    id: 'color-clash', title: 'Color Clash', tagline: 'Match the color. Empty your hand.',
    how: 'Match the color, number or symbol of the top card, or draw. Wild sets the color. Wild Draw Four only works when you have no card of the current color. Optional rule: stack draw cards, +2 on +2 and +4 on +4. With two players, Skip and Reverse both give you another turn. Tap Last card when you hold one card, or an opponent can catch you and make you draw two. First to empty their hand wins.',
    colors: ['#d72600', '#145c3a'], kind: 'turn', anyFirst: true, cat: 'cards', players: { min: 2, max: 4 }, modes: ['ai', 'party'],
    options: [{ id: 'stack', label: 'Stack draw cards', hint: '+2 on +2 and +4 on +4 only, any color. No crossing types.', type: 'toggle', default: false },
      { id: 'until', label: 'Draw until you can play', type: 'toggle', default: false },
      { id: 'hints', label: 'Show playable cards', hint: 'Lift cards you can play and dim the rest', type: 'toggle', default: true },
      { id: 'last', label: 'Mark the last move', hint: 'Show a line and tag about what the last player did', type: 'toggle', default: false },
      { id: 'hand', label: 'Starting cards', type: 'select', choices: [{ v: 5, label: '5 cards' }, { v: 7, label: '7 cards' }, { v: 10, label: '10 cards' }], default: 7 }],
    cover: cover, init: init, action: action, ai: ai, redact: redact, result: result, mount: matchReport(mount, result, REPORT)
  });
})();
