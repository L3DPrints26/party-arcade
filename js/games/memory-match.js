/* Memory Match: find the gem pairs. Match to score and go again. */
(function () {
  'use strict';
  // board choices by number of pairs: [columns, rows]
  var BOARDS = { 8: [4, 4], 10: [5, 4], 15: [6, 5] }, REVEALS = { short: 800, normal: 1200, long: 2200 };

  /* ---------------- rules ---------------- */
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function init(players, opts) {
    var PAIRS = opts && BOARDS[opts.pairs] ? +opts.pairs : 15, N = PAIRS * 2;
    var pool = [], tiles = [], i;
    for (i = 0; i < 15; i++) pool.push(i);
    if (PAIRS < 15) shuffle(pool);
    for (i = 0; i < PAIRS; i++) { tiles.push(pool[i]); tiles.push(pool[i]); }
    shuffle(tiles);
    var st = [], own = [];
    for (i = 0; i < N; i++) { st.push(0); own.push(-1); }
    return {
      pairs: PAIRS, n: players.length, names: players.map(function (p) { return p.name; }),
      bots: players.map(function (p) { return !!p.bot; }),
      tiles: tiles, st: st, own: own, first: -1, scores: players.map(function () { return 0; }),
      turn: 0, rv: null, seq: 0, mem: players.map(function () { return {}; }), mt: players.map(function () { return {}; }), last: { n: 0, k: 'start' }
    };
  }
  function over(s) { return s.scores.reduce(function (a, b) { return a + b; }, 0) >= s.tiles.length / 2; }
  function resolve(s) {
    var r = s.rv;
    s.st[r.a] = 0; s.st[r.b] = 0; s.rv = null;
    s.turn = (s.turn + 1) % s.n;
    s.last = { n: s.last.n + 1, k: 'next' };
  }
  function action(s, p, a) {
    if (!a || over(s)) return null;
    if (a.k === 'next') {
      if (!s.rv || a.s !== s.rv.s) return null;
      resolve(s); return s;
    }
    if (a.k !== 'flip') return null;
    var i = a.i;
    if (typeof i !== 'number' || i % 1 !== 0 || i < 0 || i >= s.tiles.length) return null;
    if (s.rv) {
      resolve(s);
      if (p !== s.turn) return s;
    }
    if (p !== s.turn || s.st[i] !== 0) return null;
    s.st[i] = 1;
    var f = s.tiles[i], b;
    for (b = 0; b < s.n; b++) if (s.bots[b]) { s.mem[b][i] = f; s.mt[b][i] = s.last.n + 1; }
    if (s.first < 0) {
      s.first = i; s.last = { n: s.last.n + 1, k: 'flip', i: i, p: p };
      return s;
    }
    var first = s.first; s.first = -1;
    if (s.tiles[first] === f) {
      s.st[first] = 2; s.st[i] = 2; s.own[first] = p; s.own[i] = p; s.scores[p]++;
      for (b = 0; b < s.n; b++) { delete s.mem[b][first]; delete s.mem[b][i]; delete s.mt[b][first]; delete s.mt[b][i]; }
      s.last = { n: s.last.n + 1, k: 'match', i: i, a: first, p: p };
    } else {
      s.rv = { a: first, b: i, s: ++s.seq };
      s.last = { n: s.last.n + 1, k: 'miss', i: i, a: first, p: p };
    }
    return s;
  }
  function hiddenList(s) {
    var o = [];
    for (var i = 0; i < s.tiles.length; i++) if (s.st[i] === 0) o.push(i);
    return o;
  }
  var MEMP = { 1: 0.25, 2: 0.5, 3: 0.72, 4: 0.9, 5: 0.98 }, LAPSE = { 1: 0.3, 2: 0.14, 3: 0.05, 4: 0.015, 5: 0 };
  // deterministic per (bot, tile, sighting): the bot either kept that sighting in mind or it did not
  function recalls(p, i, stamp, prob) {
    var h = Math.imul(i + 1, 73856093) ^ Math.imul(stamp + 7, 19349663) ^ Math.imul(p + 3, 83492791);
    h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13;
    return ((h >>> 0) % 10000) / 10000 < prob;
  }
  function ai(s, p, diff) {
    if (over(s) || s.turn !== p || s.rv) return null;
    diff = MEMP[diff] ? diff : 3;
    var prob = MEMP[diff], hid = hiddenList(s), i, j;
    var m = {}, raw = s.mem[p] || {}, mt = s.mt[p] || {};
    for (i in raw) { if (s.st[+i] === 0 && recalls(p, +i, mt[i] || 0, prob)) m[i] = raw[i]; }
    if (Math.random() < LAPSE[diff]) m = {};
    if (s.first < 0) {
      var seen = {};
      for (i in m) {
        i = +i;
        if (seen[m[i]] !== undefined) return { k: 'flip', i: seen[m[i]] };
        seen[m[i]] = i;
      }
    } else {
      var f = s.tiles[s.first];
      for (j in m) { j = +j; if (j !== s.first && m[j] === f) return { k: 'flip', i: j }; }
    }
    var fresh = hid.filter(function (x) { return x !== s.first && m[x] === undefined; });
    if (!fresh.length) fresh = hid.filter(function (x) { return x !== s.first; });
    if (!fresh.length) return null;
    return { k: 'flip', i: fresh[Math.floor(Math.random() * fresh.length)] };
  }
  function redact(s) {
    var r = JSON.parse(JSON.stringify(s));
    r.tiles = s.tiles.map(function (f, i) { return s.st[i] === 0 ? -1 : f; });
    r.mem = null; r.mt = null;
    return r;
  }
  function result(s) {
    if (!over(s)) return null;
    var best = Math.max.apply(null, s.scores), w = [], i;
    for (i = 0; i < s.n; i++) if (s.scores[i] === best) w.push(i);
    if (w.length > 1) return { winner: null, draw: true, text: 'Tie at ' + best + ' pairs', scores: s.scores.slice() };
    return { winner: w[0], draw: false, text: s.names[w[0]] + ' wins with ' + best + ' pairs', scores: s.scores.slice() };
  }

  /* ---------------- art ---------------- */
  var GEMS = [
    ['M32 8A24 24 0 1 0 32.1 8Z', '#22d3ee', '#0e7490'],
    ['M18 10H46L56 20V44L46 54H18L8 44V20Z', '#34d399', '#047857'],
    ['M32 7L57 53H7Z', '#fb923c', '#c2410c'],
    ['M32 6L56 19V45L32 58L8 45V19Z', '#a78bfa', '#5b21b6'],
    ['M32 5L39.5 24L59 24.5L43.5 36.5L49 56L32 44.5L15 56L20.5 36.5L5 24.5L24.5 24Z', '#facc15', '#a16207'],
    ['M42 6A26 26 0 1 0 58 42A20 20 0 1 1 42 6Z', '#93c5fd', '#1d4ed8'],
    ['M23 7H41V23H57V41H41V57H23V41H7V23H23Z', '#f87171', '#b91c1c'],
    ['M32 5L58 24L48 56H16L6 24Z', '#f472b6', '#9d174d'],
    ['M32 4C43 21 54 30 54 41A22 22 0 0 1 10 41C10 30 21 21 32 4Z', '#38bdf8', '#0369a1'],
    ['M32 3L58 32L32 61L6 32Z', '#a3e635', '#4d7c0f'],
    ['M32 6A26 26 0 1 0 32.1 6ZM32 21A11 11 0 1 1 31.9 21Z', '#e879f9', '#86198f'],
    ['M32 3Q36 28 61 32Q36 36 32 61Q28 36 3 32Q28 28 32 3Z', '#f1f5f9', '#64748b'],
    ['M32 7L58 52L32 41L6 52Z', '#d6a77a', '#7c4a1e'],
    ['M9 9H55L37 32L55 55H9L27 32Z', '#818cf8', '#3730a3'],
    ['M32 6L51 14L58 32L51 50L32 58L13 50L6 32L13 14Z', '#fb7185', '#be123c']
  ];
  function gem(f, uid) {
    var g = GEMS[f], id = 'mg' + (uid || '') + f;
    return '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="' + id + '" x1=".15" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="' + g[1] + '"/><stop offset="1" stop-color="' + g[2] + '"/></linearGradient></defs>' +
      '<path d="' + g[0] + '" fill="url(#' + id + ')" stroke="' + g[2] + '" stroke-width="2.5" stroke-linejoin="round" fill-rule="evenodd"/>' +
      '<path d="' + g[0] + '" transform="translate(32 32) scale(.58) translate(-32 -32)" fill="#fff" fill-opacity=".2" stroke="#fff" stroke-opacity=".55" stroke-width="1.6" stroke-linejoin="round" fill-rule="evenodd"/>' +
      '<path d="M14 18L30 10L22 28Z" fill="#fff" fill-opacity=".38"/><circle cx="46" cy="46" r="2.4" fill="#fff" fill-opacity=".55"/></svg>';
  }
  function backArt() {
    return '<svg viewBox="0 0 64 80" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none"><defs><linearGradient id="mbk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1fb5ad"/><stop offset="1" stop-color="#0a4a55"/></linearGradient></defs>' +
      '<rect width="64" height="80" fill="url(#mbk)"/><rect x="5" y="5" width="54" height="70" rx="5" fill="none" stroke="#fbbf24" stroke-opacity=".7" stroke-width="1.6"/>' +
      '<path d="M32 22L46 40L32 58L18 40Z" fill="#fbbf24"/><path d="M32 22L46 40L32 40Z" fill="#fff" fill-opacity=".35"/><path d="M32 30L40 40L32 50L24 40Z" fill="#0a4a55" opacity=".55"/></svg>';
  }
  function cover() {
    var s = '', r, c, x, y, z = 132, gap = 18, o = 55, back = [[0, 1], [1, 0], [1, 2], [2, 1], [0, 2]];
    var faces = { '0,0': 3, '2,2': 3, '1,1': 6, '2,0': 11 }, glow = { '0,0': 1, '2,2': 1 };
    for (r = 0; r < 3; r++) for (c = 0; c < 3; c++) {
      x = o + c * (z + gap); y = o + r * (z + gap);
      var k = r + ',' + c;
      s += '<g filter="url(#mcs)"><rect x="' + x + '" y="' + y + '" width="' + z + '" height="' + z + '" rx="22" fill="' + (k in faces ? 'url(#mcf)' : 'url(#mck)') + '" stroke="' + (glow[k] ? '#fbbf24' : 'rgba(255,255,255,.35)') + '" stroke-width="' + (glow[k] ? 5 : 2) + '"/></g>';
      if (k in faces) {
        s += '<svg x="' + (x + 18) + '" y="' + (y + 18) + '" width="' + (z - 36) + '" height="' + (z - 36) + '" viewBox="0 0 64 64">' + gem(faces[k], 'c').replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '') + '</svg>';
      } else {
        s += '<path d="M' + (x + z / 2) + ' ' + (y + 34) + 'L' + (x + z - 38) + ' ' + (y + z / 2) + 'L' + (x + z / 2) + ' ' + (y + z - 34) + 'L' + (x + 38) + ' ' + (y + z / 2) + 'Z" fill="#fbbf24"/>' +
          '<path d="M' + (x + z / 2) + ' ' + (y + 34) + 'L' + (x + z - 38) + ' ' + (y + z / 2) + 'L' + (x + z / 2) + ' ' + (y + z / 2) + 'Z" fill="#fff" opacity=".4"/>' +
          '<rect x="' + (x + 9) + '" y="' + (y + 9) + '" width="' + (z - 18) + '" height="' + (z - 18) + '" rx="15" fill="none" stroke="#fbbf24" stroke-opacity=".6" stroke-width="3"/>';
      }
      s += '<path d="M' + (x + 12) + ' ' + (y + 6) + 'H' + (x + z - 12) + 'Q' + (x + z - 4) + ' ' + (y + 6) + ' ' + (x + z - 4) + ' ' + (y + 18) + 'V' + (y + 40) + 'Q' + (x + z / 2) + ' ' + (y + 20) + ' ' + (x + 4) + ' ' + (y + 52) + 'V' + (y + 18) + 'Q' + (x + 4) + ' ' + (y + 6) + ' ' + (x + 12) + ' ' + (y + 6) + 'Z" fill="#fff" opacity=".13"/>';
    }
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><defs>' +
      '<radialGradient id="mcb" cx=".5" cy=".4" r=".85"><stop offset="0" stop-color="#14808a"/><stop offset=".55" stop-color="#0a3d49"/><stop offset="1" stop-color="#031319"/></radialGradient>' +
      '<linearGradient id="mck" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1fb5ad"/><stop offset="1" stop-color="#0a4a55"/></linearGradient>' +
      '<linearGradient id="mcf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a3a52"/><stop offset="1" stop-color="#0c1626"/></linearGradient>' +
      '<filter id="mcs" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="9" stdDeviation="8" flood-color="#000" flood-opacity=".5"/></filter></defs>' +
      '<rect width="512" height="512" fill="url(#mcb)"/>' + s + '</svg>';
  }

  /* ---------------- client ---------------- */
  var CSS = '.g-memory-match{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;overflow:hidden;color:#e8fbff;font-family:Inter,"Segoe UI",system-ui,sans-serif;background:radial-gradient(120% 70% at 50% 20%,#0f6672 0%,#093746 50%,#041a22 100%);user-select:none;-webkit-user-select:none;touch-action:manipulation}' +
    '.g-memory-match .sb{display:flex;gap:8px;justify-content:center;padding:12px 10px 4px;width:100%;box-sizing:border-box}' +
    '.g-memory-match .pl{flex:1;max-width:120px;min-width:0;padding:6px 8px;border-radius:14px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);text-align:center;transition:all .2s}' +
    '.g-memory-match .pl.turn{border-color:var(--pc);box-shadow:0 0 0 2px var(--pc),0 0 20px -2px var(--pc);background:rgba(255,255,255,.13)}' +
    '.g-memory-match .pl b{display:block;font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.g-memory-match .pl b::before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--pc);margin-right:5px}' +
    '.g-memory-match .pl span{font-size:24px;font-weight:800;line-height:1.1;display:inline-block}' +
    '.g-memory-match .pl span.bump{animation:mmbump .45s}' +
    '.g-memory-match .msg{font-size:14px;font-weight:600;min-height:22px;padding:4px 10px;text-align:center}' +
    '.g-memory-match .gridw{flex:1;display:flex;align-items:center;justify-content:center;width:100%;min-height:0}' +
    '.g-memory-match .mm-grid{display:grid;gap:8px}' +
    '.g-memory-match .tl{position:relative;perspective:700px;cursor:pointer}' +
    '.g-memory-match .tl .in{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .5s cubic-bezier(.3,.7,.2,1)}' +
    '.g-memory-match .tl.up .in{transform:rotateY(180deg)}' +
    '.g-memory-match .fc{position:absolute;inset:0;border-radius:11px;backface-visibility:hidden;-webkit-backface-visibility:hidden;overflow:hidden}' +
    '.g-memory-match .bk{border:1.5px solid rgba(255,255,255,.35);box-shadow:0 4px 8px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.35)}' +
    '.g-memory-match .bk svg{width:100%;height:100%;display:block}' +
    '.g-memory-match .ft{transform:rotateY(180deg);background:linear-gradient(160deg,#27384f,#0d1727);border:1.5px solid rgba(255,255,255,.3);box-shadow:0 4px 8px rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center}' +
    '.g-memory-match .ft svg{width:78%;height:78%;}' +
    '.g-memory-match .tl.ok .ft{border-color:var(--oc);box-shadow:0 0 0 2px var(--oc),0 0 16px var(--oc)}' +
    '.g-memory-match .tl.ok{cursor:default;animation:mmpop .5s}' +
    '.g-memory-match .tl.miss .ft{border-color:#ff8a8a}' +
    '.g-memory-match .tl.shk{animation:mmshake .28s}' +
    '.g-memory-match .mm-foot{font-size:12px;opacity:.75;padding:4px 0 max(12px,env(safe-area-inset-bottom))}' +
    '@keyframes mmbump{0%{transform:scale(1)}40%{transform:scale(1.5)}100%{transform:scale(1)}}@keyframes mmpop{0%{transform:scale(1)}40%{transform:scale(1.12)}100%{transform:scale(1)}}@keyframes mmshake{0%,100%{translate:0}25%{translate:-5px}75%{translate:5px}}';

  function mount(el, ctx) {
    Arcade.css(CSS);
    var root = document.createElement('div');
    root.className = 'g-memory-match';
    el.appendChild(root);
    root.innerHTML = '<div class="sb"></div><div class="msg"></div><div class="gridw"><div class="mm-grid"></div></div><div class="mm-foot"></div>';
    var sbEl = root.querySelector('.sb'), msgEl = root.querySelector('.msg'), gridEl = root.querySelector('.mm-grid'), footEl = root.querySelector('.mm-foot'), gw = root.querySelector('.gridw');
    var PAL = ['#5cf0ff', '#ffb347', '#ff7bd0', '#9bff6a'];
    var PAIRS = ctx.opts && BOARDS[ctx.opts.pairs] ? +ctx.opts.pairs : 15, N = PAIRS * 2, COLS = BOARDS[PAIRS][0], ROWS = BOARDS[PAIRS][1];
    var REVEAL_MS = REVEALS[ctx.opts && ctx.opts.reveal] || 1200;
    var S = null, tiles = [], pls = [], face = [], timers = [], dead = false, rvTimer = 0, rvSeq = -1, built = false, hideT = {};
    function pcol(p) { var c = ctx.players && ctx.players[p] && ctx.players[p].color; return (c && /^#[0-9a-f]{6}$/i.test(c)) ? c : PAL[p % 4]; }
    function later(f, ms) { var t = setTimeout(function () { if (!dead) f(); }, ms); timers.push(t); return t; }
    function layout() {
      var W = gw.clientWidth || 360, H = gw.clientHeight || 520, gap = W < 420 ? 7 : 10;
      // turn the board sideways on wide screens
      var wide = W > H * 2; COLS = BOARDS[PAIRS][0]; ROWS = BOARDS[PAIRS][1];
      if (wide && PAIRS === 15) { COLS = 10; ROWS = 3; } else if (wide && PAIRS === 10) { COLS = 7; ROWS = 3; } else if (wide && PAIRS === 8) { COLS = 8; ROWS = 2; }
      var tw = Math.min((W - 24 - gap * (COLS - 1)) / COLS, ((H - 8 - gap * (ROWS - 1)) / ROWS) * 0.8, PAIRS < 15 ? 130 : 110), th = tw / 0.8;
      gridEl.style.gridTemplateColumns = 'repeat(' + COLS + ',' + tw + 'px)';
      gridEl.style.gridAutoRows = th + 'px'; gridEl.style.gap = gap + 'px';
    }
    function build(s) {
      var i, d;
      layout();
      for (i = 0; i < N; i++) {
        d = document.createElement('div'); d.className = 'tl';
        d.innerHTML = '<div class="in"><div class="fc bk">' + backArt() + '</div><div class="fc ft"></div></div>';
        (function (i, d) { d.onclick = function () { tap(i, d); }; })(i, d);
        gridEl.appendChild(d); tiles.push(d); face.push(-1);
        d.animate([{ opacity: 0, transform: 'translateY(14px) scale(.85)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: (i % COLS + Math.floor(i / COLS)) * 40, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
      }
      for (i = 0; i < s.n; i++) {
        d = document.createElement('div'); d.className = 'pl'; d.style.setProperty('--pc', pcol(i));
        d.innerHTML = '<b></b><span>0</span>'; d.querySelector('b').textContent = ctx.name(i);
        sbEl.appendChild(d); pls.push(d);
      }
      ctx.sfx('deal');
    }
    function shake(d) { d.classList.remove('shk'); void d.offsetWidth; d.classList.add('shk'); }
    function tap(i, d) {
      var s = S; if (!s) return;
      if (over(s) || s.rv || s.st[i] !== 0 || !ctx.isMine(s.turn)) { ctx.sfx('bad'); shake(d); return; }
      ctx.send({ k: 'flip', i: i });
    }
    function setFace(i, f) {
      if (f >= 0 && face[i] !== f) { tiles[i].querySelector('.ft').innerHTML = gem(f, i); face[i] = f; }
    }
    function render(s, prev) {
      var i, L = s.last, fresh = !prev || L.n !== prev.last.n;
      for (i = 0; i < N; i++) {
        var t = tiles[i], up = s.st[i] !== 0;
        if (up) {
          if (hideT[i]) { clearTimeout(hideT[i]); hideT[i] = 0; }
          setFace(i, s.tiles[i]);
          if (!t.classList.contains('up')) { void t.offsetWidth; t.classList.add('up'); if (prev) ctx.sfx('flip'); }
        } else if (t.classList.contains('up')) {
          t.classList.remove('up', 'miss');
          (function (i) { hideT[i] = setTimeout(function () { if (S && S.st[i] === 0) { tiles[i].querySelector('.ft').textContent = ''; face[i] = -1; } }, 650); })(i);
        }
        if (s.st[i] === 2 && !t.classList.contains('ok')) { t.style.setProperty('--oc', pcol(s.own[i])); t.classList.add('ok'); }
        t.classList.toggle('miss', !!(s.rv && (s.rv.a === i || s.rv.b === i)));
      }
      for (i = 0; i < s.n; i++) {
        var p = pls[i], sp = p.querySelector('span');
        p.classList.toggle('turn', s.turn === i && !over(s));
        if (+sp.textContent !== s.scores[i]) { sp.textContent = s.scores[i]; sp.classList.remove('bump'); void sp.offsetWidth; sp.classList.add('bump'); }
      }
      var m;
      if (over(s)) m = result(s).text;
      else if (s.rv) m = 'No match';
      else if (ctx.isMine(s.turn)) m = s.first >= 0 ? 'Now find its partner' : (ctx.me < 0 ? ctx.name(s.turn) + ': flip two tiles' : 'Your turn: flip two tiles');
      else m = ctx.name(s.turn) + ' is flipping';
      msgEl.textContent = m;
      var found = s.scores.reduce(function (a, b) { return a + b; }, 0);
      footEl.textContent = found + ' of ' + PAIRS + ' pairs found';
      if (prev && fresh && L.k === 'match') { ctx.sfx('good'); }
      if (prev && fresh && L.k === 'miss') ctx.sfx('tick');
      if (s.rv && s.rv.s !== rvSeq) {
        rvSeq = s.rv.s; var sq = s.rv.s;
        rvTimer = later(function () { if (S && S.rv && S.rv.s === sq) ctx.send({ k: 'next', s: sq }); }, REVEAL_MS);
      }
    }
    ctx.onState(function (s, prev) {
      if (dead) return;
      if (!built) { build(s); built = true; }
      S = s; render(s, prev);
    });
    if (ctx.onResize) ctx.onResize(layout);
    return { destroy: function () { dead = true; timers.forEach(clearTimeout); root.remove(); } };
  }

  Arcade.register({
    id: 'memory-match', title: 'Memory Match', tagline: 'Flip two. Find the gem pairs.',
    how: 'On your turn flip two tiles. If the gems match you keep the pair, score a point and go again. If not, they flip back and the next player goes. Whoever finds the most pairs wins.',
    colors: ['#14b8a6', '#0a3d49'], kind: 'turn', cat: 'party', players: { min: 2, max: 4 }, modes: ['ai', 'local', 'party'],
    options: [
      { id: 'pairs', label: 'Board', type: 'select', choices: [{ v: 8, label: '16 tiles' }, { v: 10, label: '20 tiles' }, { v: 15, label: '30 tiles' }], default: 15 },
      { id: 'reveal', label: 'Time to look', hint: 'How long a miss stays face up.', type: 'select', choices: [{ v: 'short', label: 'Short' }, { v: 'normal', label: 'Normal' }, { v: 'long', label: 'Long' }], default: 'normal' }
    ],
    cover: cover, init: init, action: action, ai: ai, redact: redact, result: result, mount: mount
  });
})();
