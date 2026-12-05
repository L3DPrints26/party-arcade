/* Color Clash: a shedding card game. Match color or value, empty your hand first. */
(function () {
  'use strict';
  var COL = ['#f0545a', '#2f8cf0', '#2fb673', '#f5b62e'];
  var LIGHT = ['#ff8f8f', '#7cc0ff', '#7ae6ac', '#ffe08a'];
  var DARKC = ['#8c1f2c', '#143f8f', '#0d6038', '#9a6406'];
  var CNAME = ['Ember', 'Tide', 'Moss', 'Sun'];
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
      deck: deck, disc: [t], hands: hands, turn: 0, dir: 1, color: t[0],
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
      var got = drawCards(s, p, 1);
      ev(s, 'draw', p, { q: got });
      if (got && playable(s, h[h.length - 1])) s.drawn = h.length - 1;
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
      if (!playable(s, c)) return null;
      if (c[0] === 4 && !(a.col === 0 || a.col === 1 || a.col === 2 || a.col === 3)) return null;
      h.splice(i, 1); s.disc.push(c);
      s.drawn = -1; s.vuln = -1; s.moves++;
      s.color = c[0] === 4 ? a.col : c[0];
      var extra = { c: c, col: s.color }, steps = 1, q;
      if (h.length === 0) { s.winner = p; ev(s, 'play', p, extra); return s; }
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
    var h = s.hands[p], i, legal = [];
    if (s.vuln >= 0 && s.vuln !== p && Math.random() < CATP[diff]) return { k: 'catch' };
    if (s.drawn >= 0) {
      if (!playable(s, h[s.drawn])) return { k: 'pass' };
      if (diff >= 4 && h[s.drawn][0] === 4 && h.length > 3 && Math.random() < 0.7) return { k: 'pass' };
      return mkPlay(s, p, s.drawn, diff);
    }
    for (i = 0; i < h.length; i++) if (playable(s, h[i])) legal.push(i);
    if (!legal.length) return { k: 'draw' };
    // stacking: when a penalty is pending, every level adds to it if it can
    if (s.pend > 0) return mkPlay(s, p, legal[Math.floor(Math.random() * legal.length)], diff);
    if (diff === 1 && Math.random() < 0.12) return { k: 'draw' };
    if (Math.random() < MIST[diff] || diff === 1) return mkPlay(s, p, legal[Math.floor(Math.random() * legal.length)], diff);
    var nx = nxt(s, p, 1), nc = s.hands[nx].length, best = -1, bs = -1e9, cnt = [0, 0, 0, 0];
    for (i = 0; i < h.length; i++) if (h[i][0] < 4) cnt[h[i][0]]++;
    var wilds = h.filter(function (c) { return c[0] === 4; }).length;
    for (var k = 0; k < legal.length; k++) {
      i = legal[k];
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
    if (best < 0) best = legal[0];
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
  function starPts(x, y, r) {
    var pts = [];
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
      pts.push((x + Math.cos(a) * rr).toFixed(1) + ',' + (y + Math.sin(a) * rr).toFixed(1));
    }
    return pts.join(' ');
  }
  function pip(c, x, y, r, f) {
    if (c === 0) return '<path d="M' + x + ' ' + (y - r) + 'L' + (x + r) + ' ' + (y + r * 0.8) + 'L' + (x - r) + ' ' + (y + r * 0.8) + 'Z" fill="' + f + '"/>';
    if (c === 1) return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + f + '"/>';
    if (c === 2) return '<rect x="' + (x - r * 0.9) + '" y="' + (y - r * 0.9) + '" width="' + r * 1.8 + '" height="' + r * 1.8 + '" rx="' + r * 0.3 + '" fill="' + f + '"/>';
    return '<polygon points="' + starPts(x, y, r * 1.15) + '" fill="' + f + '"/>';
  }
  var HEX = 'M50 24L80 42V108L50 126L20 108V42Z';
  function diamond(cx, cy, r) {
    var q = [[0, -1, 1, 0], [1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1]], s = '';
    for (var i = 0; i < 4; i++) {
      s += '<path d="M' + cx + ' ' + cy + 'L' + (cx + q[i][0] * r) + ' ' + (cy + q[i][1] * r) + 'L' + (cx + q[i][2] * r) + ' ' + (cy + q[i][3] * r) + 'Z" fill="' + COL[i] + '" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>';
    }
    return s;
  }
  function glyph(v) {
    var W = 'stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"';
    if (v === BLOCK) return '<circle cx="50" cy="75" r="21" ' + W + '/><path d="M35 90L65 60" ' + W + '/>';
    if (v === TURN) return '<path d="M30 62H68M58 51L69 62L58 73M70 90H32M42 79L31 90L42 101" ' + W + '/>';
    if (v === PULL) return '<rect x="30" y="48" width="26" height="38" rx="5" fill="#fff" opacity=".55" transform="rotate(-10 43 67)"/><rect x="44" y="52" width="26" height="38" rx="5" fill="#fff" transform="rotate(8 57 71)"/><text x="50" y="114" text-anchor="middle" font-size="19" font-weight="800" fill="#fff">+2</text>';
    if (v === PRISM) return diamond(50, 75, 29);
    return diamond(50, 68, 23) + '<text x="50" y="114" text-anchor="middle" font-size="19" font-weight="800" fill="#fff">+4</text>';
  }
  var VTXT = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
  function face(c) {
    var wild = c[0] === 4, k = c[0], v = c[1], g = '';
    var field;
    if (wild) {
      field = '<clipPath id="ccw"><rect x="7" y="7" width="86" height="136" rx="9"/></clipPath><g clip-path="url(#ccw)"><rect x="7" y="7" width="43" height="68" fill="' + COL[0] + '"/><rect x="50" y="7" width="43" height="68" fill="' + COL[1] + '"/><rect x="7" y="75" width="43" height="68" fill="' + COL[3] + '"/><rect x="50" y="75" width="43" height="68" fill="' + COL[2] + '"/></g>';
    } else {
      field = '<rect x="7" y="7" width="86" height="136" rx="9" fill="url(#ccg' + k + ')"/>';
    }
    var defs = wild ? '' : '<linearGradient id="ccg' + k + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + LIGHT[k] + '"/><stop offset=".45" stop-color="' + COL[k] + '"/><stop offset="1" stop-color="' + DARKC[k] + '"/></linearGradient>';
    var mid;
    if (v < 10) {
      mid = '<text x="50" y="92" text-anchor="middle" font-size="52" font-weight="900" fill="#fff" font-family="Trebuchet MS,Segoe UI,Arial,sans-serif">' + VTXT[v] + '</text>' +
        ((v === 6 || v === 9) ? '<rect x="38" y="99" width="24" height="4" rx="2" fill="' + LIGHT[k] + '"/>' : '');
    } else mid = glyph(v);
    var label = v < 10 ? VTXT[v] : (v === BLOCK ? 'B' : v === TURN ? 'T' : v === PULL ? '+2' : v === PRISM ? '' : '+4');
    var corner = function (rot) {
      return '<g transform="' + rot + '"><text x="17" y="25" text-anchor="middle" font-size="' + (label.length > 1 ? 13 : 16) + '" font-weight="900" fill="#fff" font-family="Trebuchet MS,Segoe UI,Arial,sans-serif">' + label + '</text>' +
        (wild ? '<polygon points="17,31 23,37 17,43 11,37" fill="#fff"/>' : pip(k, 17, 38, 5.5, '#fff')) + '</g>';
    };
    g = '<svg viewBox="0 0 100 150" xmlns="http://www.w3.org/2000/svg"><defs>' + defs +
      '<linearGradient id="ccb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2150"/><stop offset="1" stop-color="#0f0b24"/></linearGradient></defs>' +
      '<rect x="1.5" y="1.5" width="97" height="147" rx="13" fill="url(#ccb)" stroke="rgba(255,255,255,.35)" stroke-width="1.2"/>' + field +
      '<path d="' + HEX + '" fill="rgba(12,7,34,.8)" stroke="rgba(255,255,255,.55)" stroke-width="1.5" stroke-linejoin="round"/>' + mid +
      corner('') + corner('rotate(180 50 75)') +
      '<path d="M7 7H93V52Q50 36 7 66Z" fill="#fff" opacity=".14"/></svg>';
    return g;
  }
  function back() {
    return '<svg viewBox="0 0 100 150" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="ccbk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6d3fd6"/><stop offset="1" stop-color="#25104f"/></linearGradient></defs>' +
      '<rect x="1.5" y="1.5" width="97" height="147" rx="13" fill="#120a2a" stroke="rgba(255,255,255,.35)" stroke-width="1.2"/><rect x="7" y="7" width="86" height="136" rx="9" fill="url(#ccbk)"/>' +
      '<g fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2"><circle cx="50" cy="75" r="30"/><circle cx="50" cy="75" r="20"/><path d="M50 30L80 75L50 120L20 75Z"/></g>' +
      '<circle cx="50" cy="75" r="9" fill="#fff" opacity=".85"/><path d="M7 7H93V52Q50 36 7 66Z" fill="#fff" opacity=".12"/></svg>';
  }
  function cover() {
    var cards = [[-38, 2], [-19, 0], [0, 1], [19, 3], [38, 4]], s = '';
    cards.forEach(function (c) {
      var k = c[1], fill = k < 4 ? 'url(#cvg' + k + ')' : '#241a4d';
      s += '<g transform="rotate(' + c[0] + ' 256 560)" filter="url(#cvs)"><rect x="176" y="150" width="160" height="236" rx="20" fill="#130c2c" stroke="#fff" stroke-opacity=".4" stroke-width="2"/>' +
        '<rect x="188" y="162" width="136" height="212" rx="13" fill="' + fill + '"/>';
      if (k === 4) {
        s += '<clipPath id="cvw"><rect x="188" y="162" width="136" height="212" rx="13"/></clipPath><g clip-path="url(#cvw)"><rect x="188" y="162" width="68" height="106" fill="' + COL[0] + '"/><rect x="256" y="162" width="68" height="106" fill="' + COL[1] + '"/><rect x="188" y="268" width="68" height="106" fill="' + COL[3] + '"/><rect x="256" y="268" width="68" height="106" fill="' + COL[2] + '"/></g>';
      }
      s += '<path d="M256 188L302 216V320L256 348L210 320V216Z" fill="#0d0723" opacity=".82" stroke="#fff" stroke-opacity=".6" stroke-width="2.5"/>';
      s += k < 4 ? pip(k, 256, 268, 26, '#fff') : '<polygon points="256,236 288,268 256,300 224,268" fill="#fff"/>';
      s += '<path d="M188 162H324V240Q256 214 188 256Z" fill="#fff" opacity=".16"/></g>';
    });
    var defs = '';
    for (var k = 0; k < 4; k++) defs += '<linearGradient id="cvg' + k + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + LIGHT[k] + '"/><stop offset=".5" stop-color="' + COL[k] + '"/><stop offset="1" stop-color="' + DARKC[k] + '"/></linearGradient>';
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><defs>' + defs +
      '<radialGradient id="cvbg" cx=".5" cy=".42" r=".8"><stop offset="0" stop-color="#5a2fb8"/><stop offset=".6" stop-color="#2a1262"/><stop offset="1" stop-color="#10062d"/></radialGradient>' +
      '<radialGradient id="cvglow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#b58cff" stop-opacity=".55"/><stop offset="1" stop-color="#b58cff" stop-opacity="0"/></radialGradient>' +
      '<filter id="cvs" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="10" stdDeviation="10" flood-color="#05010f" flood-opacity=".6"/></filter></defs>' +
      '<rect width="512" height="512" fill="url(#cvbg)"/><ellipse cx="256" cy="300" rx="250" ry="200" fill="url(#cvglow)"/>' + s + '</svg>';
  }

  /* ---------------- client ---------------- */
  var CSS = '.g-color-clash{position:absolute;inset:0;display:flex;flex-direction:column;overflow:hidden;color:#fff;font-family:Inter,"Segoe UI",system-ui,sans-serif;background:radial-gradient(120% 80% at 50% 30%,#3a1d7a 0%,#1d0f45 55%,#0e0724 100%);user-select:none;-webkit-user-select:none;touch-action:manipulation}' +
    '.g-color-clash .opps{display:flex;justify-content:center;gap:10px;padding:10px 8px 0;min-height:84px}' +
    '.g-color-clash .opp{flex:1;max-width:130px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);border-radius:14px;padding:7px 8px;text-align:center;transition:box-shadow .2s,border-color .2s,background .2s}' +
    '.g-color-clash .opp.turn{border-color:#ffd966;box-shadow:0 0 0 2px rgba(255,217,102,.35),0 0 22px rgba(255,217,102,.35);background:rgba(255,255,255,.12)}' +
    '.g-color-clash .opp b{display:block;font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.g-color-clash .bk{position:relative;height:34px;margin-top:5px}' +
    '.g-color-clash .bk i{position:absolute;top:0;width:22px;height:33px;border-radius:4px;box-shadow:0 2px 4px rgba(0,0,0,.4)}' +
    '.g-color-clash .bk i svg{width:100%;height:100%;display:block}' +
    '.g-color-clash .cnt{font-size:12px;opacity:.85;margin-top:2px}.g-color-clash .cnt.one{color:#ffd966;font-weight:700;opacity:1}' +
    '.g-color-clash .table{flex:1;position:relative;min-height:150px}' +
    '.g-color-clash .deck,.g-color-clash .pile{position:absolute;top:50%;width:76px;height:114px;margin-top:-57px}' +
    '.g-color-clash .deck{left:calc(50% - 94px);cursor:pointer}.g-color-clash .pile{left:calc(50% + 18px)}' +
    '.g-color-clash .deck .st{position:absolute;inset:0;filter:drop-shadow(0 4px 6px rgba(0,0,0,.5))}.g-color-clash .st svg,.g-color-clash .pile svg{width:100%;height:100%;display:block}' +
    '.g-color-clash .deck .st:nth-child(1){transform:translate(-3px,3px)}.g-color-clash .deck .st:nth-child(2){transform:translate(-1.5px,1.5px)}' +
    '.g-color-clash .deck small{position:absolute;left:0;right:0;bottom:-20px;text-align:center;font-size:12px;opacity:.75}' +
    '.g-color-clash .pile .pc{position:absolute;inset:0;filter:drop-shadow(0 4px 8px rgba(0,0,0,.55))}' +
    '.g-color-clash .ring{position:absolute;left:calc(50% + 6px);top:50%;width:100px;height:140px;margin:-70px 0 0 0;border-radius:22px;transition:box-shadow .3s;pointer-events:none}' +
    '.g-color-clash .cur{position:absolute;left:calc(50% + 18px);width:76px;top:calc(50% + 66px);text-align:center;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:5px}' +
    '.g-color-clash .cur svg{width:14px;height:14px}' +
    '.g-color-clash .dir{position:absolute;left:50%;top:10px;margin-left:-22px;width:44px;height:20px;opacity:.55;transition:transform .35s}' +
    '.g-color-clash .msg{text-align:center;font-size:14px;font-weight:600;min-height:20px;padding:0 12px;opacity:.95}' +
    '.g-color-clash .acts{display:flex;justify-content:center;gap:10px;min-height:52px;align-items:center;padding:4px 10px}' +
    '.g-color-clash .acts button{min-height:44px;padding:0 20px;border-radius:22px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.1);color:#fff;font:700 14px/1 inherit;cursor:pointer}' +
    '.g-color-clash .acts button.hot{background:linear-gradient(180deg,#ffd966,#f0a81c);color:#2a1a00;border-color:#ffe9a8;box-shadow:0 0 18px rgba(255,200,60,.5)}' +
    '.g-color-clash .acts button.bad{background:linear-gradient(180deg,#ff6a72,#d92b3d);border-color:#ff9aa2}' +
    '.g-color-clash .hand{position:relative;height:150px;flex:none;margin-bottom:max(8px,env(safe-area-inset-bottom))}' +
    '.g-color-clash .hc{position:absolute;bottom:22px;transform-origin:50% 100%;transition:transform .22s cubic-bezier(.2,.8,.2,1),opacity .2s;cursor:pointer;border-radius:12% / 8%;box-shadow:0 5px 9px rgba(0,0,0,.45)}' +
    '.g-color-clash .hc svg{width:100%;height:100%;display:block}' +
    '.g-color-clash .hc.dim{opacity:.5}.g-color-clash .hc.ok{box-shadow:0 0 12px rgba(255,255,255,.6),0 5px 9px rgba(0,0,0,.45)}' +
    '.g-color-clash .fly{position:absolute;left:0;top:0;z-index:30;pointer-events:none;border-radius:12% / 8%;box-shadow:0 8px 14px rgba(0,0,0,.45)}.g-color-clash .fly svg{width:100%;height:100%;display:block}' +
    '.g-color-clash .sheet{position:absolute;inset:0;z-index:40;background:rgba(8,3,22,.72);display:flex;align-items:flex-end;justify-content:center}' +
    '.g-color-clash .sheet[hidden]{display:none}' +
    '.g-color-clash .sheet .in{width:100%;max-width:440px;background:#1b1040;border-radius:22px 22px 0 0;padding:18px 16px max(20px,env(safe-area-inset-bottom));border-top:1px solid rgba(255,255,255,.2);animation:ccup .25s cubic-bezier(.2,.8,.2,1)}' +
    '.g-color-clash .sheet h3{margin:0 0 14px;text-align:center;font-size:15px;font-weight:700;opacity:.9}' +
    '.g-color-clash .sheet .g4{display:grid;grid-template-columns:1fr 1fr;gap:10px}' +
    '.g-color-clash .sheet button{min-height:64px;border:0;border-radius:16px;color:#fff;font:800 16px/1 inherit;display:flex;align-items:center;justify-content:center;gap:10px;cursor:pointer;box-shadow:inset 0 2px 0 rgba(255,255,255,.35),0 4px 10px rgba(0,0,0,.4)}' +
    '.g-color-clash .sheet button svg{width:22px;height:22px}' +
    '.g-color-clash .toast{position:absolute;left:50%;top:44%;z-index:35;transform:translate(-50%,-50%);padding:8px 16px;border-radius:20px;background:rgba(20,10,50,.9);border:1px solid rgba(255,255,255,.3);font-weight:700;font-size:14px;pointer-events:none;animation:ccfade 1.4s forwards}' +
    '@keyframes ccup{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}@keyframes ccfade{0%{opacity:0;transform:translate(-50%,-30%)}15%{opacity:1;transform:translate(-50%,-50%)}80%{opacity:1}100%{opacity:0}}' +
    '@keyframes ccshake{0%,100%{translate:0}25%{translate:-6px}75%{translate:6px}}.g-color-clash .shake{animation:ccshake .28s}' +
    '@media(min-width:700px){.g-color-clash .deck{left:calc(50% - 110px)}.g-color-clash .pile{left:calc(50% + 34px)}.g-color-clash .ring{left:calc(50% + 22px)}.g-color-clash .cur{left:calc(50% + 34px)}}';

  function mount(el, ctx) {
    Arcade.css(CSS);
    var root = document.createElement('div');
    root.className = 'g-color-clash';
    el.appendChild(root);
    root.innerHTML = '<div class="opps"></div><div class="table"><div class="ring"></div><div class="dir"></div><div class="deck"></div><div class="pile"></div><div class="cur"></div></div><div class="msg"></div><div class="acts"></div><div class="hand"></div><div class="sheet" hidden></div>';
    var q = function (c) { return root.querySelector('.' + c); };
    var oppsEl = q('opps'), deckEl = q('deck'), pileEl = q('pile'), ringEl = q('ring'), curEl = q('cur'), dirEl = q('dir'), msgEl = q('msg'), actsEl = q('acts'), handEl = q('hand'), sheetEl = q('sheet');
    var me = ctx.me >= 0 ? ctx.me : 0;
    var S = null, armed = false, lastN = -1, tapPt = null, dead = false, timers = [], chips = {};
    dirEl.innerHTML = '<svg viewBox="0 0 44 20" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10H38M30 3L38 10L30 17"/></svg>';
    function later(f, ms) { var t = setTimeout(function () { if (!dead) f(); }, ms); timers.push(t); }
    function rel(r) { var b = root.getBoundingClientRect(); return { x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height / 2 }; }
    function pt(e) { return rel(e.getBoundingClientRect()); }
    function fly(html, a, b, w, h, dur, delay, cb, rot) {
      var f = document.createElement('div');
      f.className = 'fly'; f.style.width = w + 'px'; f.style.height = h + 'px'; f.innerHTML = html; root.appendChild(f);
      var from = 'translate(' + (a.x - w / 2) + 'px,' + (a.y - h / 2) + 'px) rotate(0deg) scale(.8)';
      var to = 'translate(' + (b.x - w / 2) + 'px,' + (b.y - h / 2) + 'px) rotate(' + (rot || 0) + 'deg) scale(1)';
      f.style.transform = from;
      var an = f.animate([{ transform: from }, { transform: to }], { duration: dur, delay: delay || 0, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' });
      an.onfinish = function () { f.remove(); if (cb && !dead) cb(); };
    }
    function toast(t) { var d = document.createElement('div'); d.className = 'toast'; d.textContent = t; root.appendChild(d); later(function () { d.remove(); }, 1400); }
    function shake(e) { e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake'); }

    function renderOpps(s) {
      oppsEl.textContent = ''; chips = {};
      for (var p = 0; p < s.n; p++) {
        if (p === me) continue;
        var d = document.createElement('div');
        d.className = 'opp' + (s.turn === p && s.winner < 0 ? ' turn' : '');
        var b = document.createElement('b'); b.textContent = ctx.name(p); d.appendChild(b);
        var bk = document.createElement('div'); bk.className = 'bk';
        var cnt = s.hands[p].length, shown = Math.min(cnt, 7), w = 22 + (shown - 1) * 9;
        var h = '';
        for (var i = 0; i < shown; i++) h += '<i style="left:calc(50% - ' + (w / 2) + 'px + ' + i * 9 + 'px)">' + back() + '</i>';
        bk.innerHTML = h; d.appendChild(bk);
        var c = document.createElement('div'); c.className = 'cnt' + (cnt === 1 ? ' one' : '');
        c.textContent = cnt + (cnt === 1 ? ' card' : ' cards'); d.appendChild(c);
        oppsEl.appendChild(d); chips[p] = d;
      }
    }
    function order(h) {
      var ix = h.map(function (_, i) { return i; });
      ix.sort(function (a, b) { return (h[a][0] - h[b][0]) || (h[a][1] - h[b][1]); });
      return ix;
    }
    function renderHand(s, prev, newDelay) {
      var h = s.hands[me], n = h.length, W = handEl.clientWidth || 360;
      handEl.textContent = '';
      var cw = Math.min(78, Math.max(56, W * 0.2)), ch = cw * 1.5;
      var step = n > 1 ? Math.min(cw * 0.78, (W - cw - 30) / (n - 1)) : 0;
      var total = step * (n - 1) + cw, x0 = (W - total) / 2;
      var prevLen = prev && prev.hands[me] ? prev.hands[me].length : (prev ? n : 0);
      var myTurn = s.turn === me && s.winner < 0, dk = pt(deckEl), ix = order(h), k;
      for (k = 0; k < ix.length; k++) {
        (function (k, i) {
          var c = h[i], e = document.createElement('div');
          var mid = k - (n - 1) / 2, rot = mid * Math.min(4, 26 / Math.max(n, 1)), dy = mid * mid * (n > 8 ? 0.4 : 0.9);
          var ok = myTurn && playable(s, c) && (s.drawn < 0 || s.drawn === i);
          var base = 'translateY(' + (dy + (ok ? -14 : 0)) + 'px) rotate(' + rot + 'deg)';
          e.className = 'hc' + (ok ? ' ok' : (myTurn ? ' dim' : ''));
          e.style.cssText = 'left:' + (x0 + k * step) + 'px;width:' + cw + 'px;height:' + ch + 'px;transform:' + base + ';z-index:' + k;
          e.innerHTML = face(c);
          e.onclick = function (ev) {
            tapPt = pt(e);
            if (!ok) { ctx.sfx('bad'); shake(e); return; }
            if (c[0] === 4) { openSheet(i); return; }
            ctx.sfx('tap'); ctx.send({ k: 'play', i: i, uno: armed && n === 2 });
          };
          handEl.appendChild(e);
          if (i >= prevLen) {
            var r = e.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
            var b = root.getBoundingClientRect();
            var dx = dk.x + b.left - cx, dyy = dk.y + b.top - cy;
            var kk = i - prevLen;
            e.animate([{ transform: 'translate(' + dx + 'px,' + dyy + 'px) rotate(0deg) scale(.75)', opacity: 0.2 }, { transform: base, opacity: 1 }], { duration: 420, delay: (newDelay || 0) + kk * 70, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
          }
        })(k, ix[k]);
      }
    }
    function openSheet(i) {
      var h = '<div class="in"><h3>Choose the next color</h3><div class="g4">';
      for (var c = 0; c < 4; c++) h += '<button data-c="' + c + '" style="background:linear-gradient(180deg,' + LIGHT[c] + ',' + COL[c] + ' 55%,' + DARKC[c] + ')"><svg viewBox="0 0 20 20">' + pip(c, 10, 10, 8, '#fff') + '</svg>' + CNAME[c] + '</button>';
      sheetEl.innerHTML = h + '</div></div>'; sheetEl.hidden = false;
      sheetEl.onclick = function (e) {
        var b = e.target.closest ? e.target.closest('button') : null;
        if (b) {
          var col = +b.getAttribute('data-c');
          sheetEl.hidden = true; ctx.sfx('tap');
          ctx.send({ k: 'play', i: i, col: col, uno: armed && S && S.hands[me].length === 2 });
        } else if (e.target === sheetEl) sheetEl.hidden = true;
      };
    }
    function renderTable(s) {
      var t = top(s);
      pileEl.innerHTML = '<div class="pc">' + face(t) + '</div>';
      ringEl.style.boxShadow = '0 0 0 3px ' + COL[s.color] + ',0 0 30px 6px ' + COL[s.color] + '99';
      curEl.innerHTML = '<svg viewBox="0 0 20 20">' + pip(s.color, 10, 10, 8, COL[s.color]) + '</svg><span style="color:' + LIGHT[s.color] + '">' + CNAME[s.color] + '</span>';
      var dk = '';
      for (var i = 0; i < 3; i++) dk += '<div class="st">' + back() + '</div>';
      deckEl.innerHTML = dk + '<small>' + s.deck.length + '</small>';
      dirEl.style.transform = s.dir < 0 ? 'scaleX(-1)' : 'none';
    }
    function renderActs(s) {
      actsEl.textContent = '';
      var mine = s.hands[me].length, add = function (t, cls, f) { var b = document.createElement('button'); b.textContent = t; b.className = cls || ''; b.onclick = f; actsEl.appendChild(b); };
      if (s.winner >= 0) return;
      if (s.turn === me && s.pend > 0) add('Draw ' + s.pend, 'bad', function () { ctx.sfx('tap'); ctx.send({ k: 'draw' }); });
      if (s.turn === me && s.drawn >= 0) add('Keep and pass', '', function () { ctx.sfx('tap'); ctx.send({ k: 'pass' }); });
      if (s.vuln === me) add('Last card', 'hot', function () { ctx.sfx('good'); ctx.send({ k: 'uno' }); });
      else if (s.turn === me && mine === 2) add(armed ? 'Last card: set' : 'Last card', armed ? 'hot' : '', function () { armed = !armed; ctx.sfx('tap'); renderActs(S); });
      if (s.vuln >= 0 && s.vuln !== me) add('Catch ' + ctx.name(s.vuln), 'bad', function () { ctx.send({ k: 'catch' }); });
    }
    function renderMsg(s) {
      var m;
      if (s.winner >= 0) m = ctx.name(s.winner) + ' wins';
      else if (s.pend > 0) m = s.turn === me ? 'Draw ' + s.pend + ' or stack a ' + (s.pk === PULL ? '+2' : '+4')
        : ctx.name(s.turn) + ' must draw ' + s.pend + ' or stack';
      else if (s.turn === me) m = s.drawn >= 0 ? 'Play the card you drew, or pass' : 'Your turn';
      else m = ctx.name(s.turn) + ' is thinking';
      msgEl.textContent = m;
    }
    function animate(s, prev) {
      var L = s.last;
      if (!L || L.n === lastN) return;
      lastN = L.n;
      if (L.k === 'deal') {
        ctx.sfx('deal');
        var k, i;
        for (var p = 0; p < s.n; p++) {
          if (p === me || !chips[p]) continue;
          for (i = 0; i < 5; i++) fly(back(), pt(deckEl), pt(chips[p]), 22, 33, 420, 200 + i * 80 + p * 40);
        }
        return;
      }
      if (!prev) return;
      var src = function (p) { return p === me ? (tapPt || { x: handEl.getBoundingClientRect().left - root.getBoundingClientRect().left + handEl.clientWidth / 2, y: handEl.getBoundingClientRect().top - root.getBoundingClientRect().top + 60 }) : (chips[p] ? pt(chips[p]) : pt(deckEl)); };
      var pc = pileEl.querySelector('.pc');
      if (L.k === 'play') {
        ctx.sfx(L.c[1] >= 10 ? 'whoosh' : 'place');
        if (pc) pc.style.visibility = 'hidden';
        var rot = (Math.random() - 0.5) * 8;
        fly(face(L.c), src(L.p), pt(pileEl), 76, 114, 320, 0, function () { if (pc) pc.style.visibility = ''; }, rot);
        if (L.tq && L.t !== me && chips[L.t]) for (var j = 0; j < L.tq; j++) fly(back(), pt(deckEl), pt(chips[L.t]), 22, 33, 380, 380 + j * 90);
        if (L.tq) later(function () { ctx.sfx('deal'); }, 400);
        if (L.pend) toast('Draw ' + L.pend + ' pending');
        else if (L.again) toast(L.c[1] === BLOCK ? (L.p === me ? 'Skip: you play again' : 'Skip: ' + ctx.name(L.p) + ' plays again') : (L.p === me ? 'Reverse: you play again' : 'Reverse: ' + ctx.name(L.p) + ' plays again'));
        else if (L.c[1] === TURN) toast('Turnabout');
        else if (L.c[1] === BLOCK) toast('Block');
      } else if (L.k === 'draw') {
        ctx.sfx('deal');
        if (L.p !== me && chips[L.p]) fly(back(), pt(deckEl), pt(chips[L.p]), 22, 33, 380, 0);
      } else if (L.k === 'take') {
        ctx.sfx('bad'); toast(ctx.name(L.p) + ' draws ' + L.q);
        if (L.p !== me && chips[L.p]) for (var m = 0; m < Math.min(L.q, 6); m++) fly(back(), pt(deckEl), pt(chips[L.p]), 22, 33, 380, m * 90);
      } else if (L.k === 'catch') { ctx.sfx(L.by === me ? 'good' : 'bad'); toast(ctx.name(L.p) + ' caught, draws 2'); }
      else if (L.k === 'uno') { ctx.sfx('pop'); toast(ctx.name(L.p) + ': Last card'); }
    }
    function render(s, prev) {
      if (dead) return;
      if (armed && !(s.turn === me && s.hands[me].length === 2)) armed = false;
      var first = !prev;
      renderOpps(s); renderTable(s);
      var delay = 0;
      if (first) delay = 150;
      else if (s.last.k === 'play' && s.last.tq && s.last.t === me) delay = 420;
      else if (s.last.k === 'take' && s.last.p === me) delay = 120;
      renderHand(s, prev, delay);
      renderActs(s); renderMsg(s);
      animate(s, prev);
      if (s.winner >= 0 && lastN >= 0 && (!prev || prev.winner < 0)) { /* result shown by platform */ }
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

  Arcade.register({
    id: 'color-clash', title: 'Color Clash', tagline: 'Match the color. Empty your hand.',
    how: 'Play a card that matches the color or the symbol of the top card. Prism cards go on anything and set the color. Optional rule: stack draw cards, +2 on +2 and +4 on +4. With two players, Skip and Reverse both give you another turn. Tap Last card when you hold one card, or an opponent can catch you and make you draw two. First to empty their hand wins.',
    colors: ['#7c3aed', '#2a1060'], kind: 'turn', cat: 'cards', players: { min: 2, max: 4 }, modes: ['ai', 'party'],
    options: [{ id: 'stack', label: 'Stack draw cards', hint: '+2 on +2 and +4 on +4 only, any color. No crossing types.', type: 'toggle', default: false },
      { id: 'hand', label: 'Starting cards', type: 'select', choices: [{ v: 5, label: '5 cards' }, { v: 7, label: '7 cards' }, { v: 10, label: '10 cards' }], default: 7 }],
    cover: cover, init: init, action: action, ai: ai, redact: redact, result: result, mount: mount
  });
})();
