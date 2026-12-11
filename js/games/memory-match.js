/* Memory Match: find the gem pairs. Match to score and go again. */
(function () {
  'use strict';
  // board choices by number of pairs: [columns, rows]
  var BOARDS = { 8: [4, 4], 10: [5, 4], 15: [6, 5] }, REVEALS = { short: 1100, normal: 1700, long: 2800 };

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
    ['M32 3Q36 28 61 32Q36 36 32 61Q28 36 3 32Q28 28 32 3Z', '#64748b', '#1f2937'],
    ['M32 7L58 52L32 41L6 52Z', '#d6a77a', '#7c4a1e'],
    ['M9 9H55L37 32L55 55H9L27 32Z', '#818cf8', '#3730a3'],
    ['M32 6L51 14L58 32L51 50L32 58L13 50L6 32L13 14Z', '#fb7185', '#be123c']
  ];
  function gem(f, uid) {
    var g = GEMS[f], id = 'mg' + (uid || '') + f;
    return '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="' + id + '" x1=".15" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="' + g[1] + '"/><stop offset="1" stop-color="' + g[2] + '"/></linearGradient></defs>' +
      '<path d="' + g[0] + '" fill="' + g[2] + '" stroke="' + g[2] + '" stroke-width="2.5" stroke-linejoin="round" fill-rule="evenodd"/>' +
      '</svg>';
  }
  function backArt() {
    return '<svg viewBox="0 0 64 80" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">' +
      '<rect width="64" height="80" fill="#1f4e9c"/><rect x="5" y="5" width="54" height="70" rx="4" fill="none" stroke="#fff" stroke-width="2"/>' +
      '<path d="M32 24L45 40L32 56L19 40Z" fill="none" stroke="#fff" stroke-width="2"/><path d="M32 32L39 40L32 48L25 40Z" fill="#fff"/></svg>';
  }
  function cover() {
    var z = 128, o = 52, faces = { '0,0': 3, '2,2': 3, '1,1': 6 };
    var out = '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#1d6b4f"/>';
    for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) {
      var x = o + c * (z + 12), y = o + r * (z + 12), k = r + ',' + c, up = k in faces;
      out += '<rect x="' + x + '" y="' + (y + 6) + '" width="' + z + '" height="' + z + '" rx="16" fill="#000" opacity=".25"/><rect x="' + x + '" y="' + y + '" width="' + z + '" height="' + z + '" rx="16" fill="' + (up ? '#fbfaf5' : '#fff') + '"/>';
      if (up) out += '<path transform="translate(' + (x + 22) + ' ' + (y + 22) + ') scale(1.32)" d="' + GEMS[faces[k]][0] + '" fill="' + GEMS[faces[k]][2] + '" fill-rule="evenodd"/>';
      else out += '<rect x="' + (x + 7) + '" y="' + (y + 7) + '" width="' + (z - 14) + '" height="' + (z - 14) + '" rx="11" fill="#1f4e9c"/><path d="M' + (x + 64) + ' ' + (y + 36) + 'l28 28-28 28-28-28z" fill="none" stroke="#fff" stroke-width="5"/><path d="M' + (x + 64) + ' ' + (y + 50) + 'l14 14-14 14-14-14z" fill="#fff"/>';
    }
    return out + '</svg>';
  }

  /* ---------------- client ---------------- */
  var CSS = '.g-memory-match{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;overflow:hidden;color:#fff;font-family:Inter,"Segoe UI",system-ui,sans-serif;background:#1d6b4f;user-select:none;-webkit-user-select:none;touch-action:manipulation}' +
    '.g-memory-match .sb{display:flex;gap:8px;justify-content:center;padding:12px 10px 4px;width:100%;box-sizing:border-box}' +
    '.g-memory-match .pl{flex:1;max-width:120px;min-width:0;padding:6px 8px;border-radius:12px;background:#134a36;border:3px solid transparent;text-align:center}' +
    '.g-memory-match .pl.turn{border-color:#ffd51f;background:#0d3527}' +
    '.g-memory-match .pl b{display:block;font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.g-memory-match .pl b::before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--pc);margin-right:5px}' +
    '.g-memory-match .pl span{font-size:24px;font-weight:800;line-height:1.1;display:inline-block}' +
    '.g-memory-match .pl span.bump{animation:mmbump .45s}' +
    '.g-memory-match .msg{font-size:15px;font-weight:700;min-height:22px;margin:4px 10px;padding:5px 16px;border-radius:18px;text-align:center}.g-memory-match .msg.me{background:#ffd51f;color:#1c1500}' +
    '.g-memory-match .gridw{flex:1;display:flex;align-items:center;justify-content:center;width:100%;min-height:0}' +
    '.g-memory-match .mm-grid{display:grid;gap:8px}' +
    '.g-memory-match .tl{position:relative;perspective:700px;cursor:pointer}' +
    '.g-memory-match .tl .in{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .3s cubic-bezier(.3,.7,.2,1)}' +
    '.g-memory-match .tl.up .in{transform:rotateY(180deg)}' +
    '.g-memory-match .fc{position:absolute;inset:0;border-radius:11px;backface-visibility:hidden;-webkit-backface-visibility:hidden;overflow:hidden}' +
    '.g-memory-match .bk{border:3px solid #fff;box-shadow:0 2px 4px rgba(0,0,0,.4)}' +
    '.g-memory-match .bk svg{width:100%;height:100%;display:block}' +
    '.g-memory-match .ft{transform:rotateY(180deg);background:#fbfaf5;border:3px solid #fbfaf5;box-shadow:0 2px 4px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center}' +
    '.g-memory-match .ft svg{width:78%;height:78%;}' +
    '.g-memory-match .tl.ok .ft{border:5px solid var(--oc);background:#e4e1d6}' +
    '.g-memory-match .tl.ok{cursor:default;animation:mmpop .3s}' +
    '.g-memory-match .tl.miss .ft{border-color:#d72600}' +
    '.g-memory-match .tl.shk{animation:mmshake .28s}' +
    '.g-memory-match .mm-foot{font-size:12px;opacity:.75;padding:4px 0 max(12px,env(safe-area-inset-bottom))}' +
    '@keyframes mmbump{0%{transform:scale(1)}40%{transform:scale(1.5)}100%{transform:scale(1)}}@keyframes mmpop{0%{transform:scale(1)}40%{transform:scale(1.12)}100%{transform:scale(1)}}@keyframes mmshake{0%,100%{translate:0}25%{translate:-5px}75%{translate:5px}}';

  function mount(el, ctx) {
    Arcade.css(CSS);
    var root = document.createElement('div');
    root.className = 'g-memory-match';
    el.appendChild(root); Arcade.kit.anim(ctx, root);
    root.innerHTML = '<div class="sb"></div><div class="msg"></div><div class="gridw"><div class="mm-grid"></div></div><div class="mm-foot"></div>';
    var sbEl = root.querySelector('.sb'), msgEl = root.querySelector('.msg'), gridEl = root.querySelector('.mm-grid'), footEl = root.querySelector('.mm-foot'), gw = root.querySelector('.gridw');
    var PAL = ['#5cf0ff', '#ffb347', '#ff7bd0', '#9bff6a'];
    var PAIRS = ctx.opts && BOARDS[ctx.opts.pairs] ? +ctx.opts.pairs : 15, N = PAIRS * 2, COLS = BOARDS[PAIRS][0], ROWS = BOARDS[PAIRS][1];
    var REVEAL_MS = REVEALS[ctx.opts && ctx.opts.reveal] || 1700;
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
      if (s.rv) { ctx.send({ k: 'next', s: s.rv.s }); return; } // tap to flip a miss back early
      if (over(s) || s.st[i] !== 0 || !ctx.isMine(s.turn)) { ctx.sfx('bad'); shake(d); return; }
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
      var m, mover = ctx.me >= 0 && s.turn === ctx.me ? 'You' : ctx.name(s.turn);
      if (over(s)) m = result(s).text;
      else if (s.rv) m = mover + ': no match';
      else if (L.k === 'match' && s.first < 0) m = mover + ' found a pair and ' + (mover === 'You' ? 'go' : 'goes') + ' again';
      else if (ctx.isMine(s.turn)) m = s.first >= 0 ? 'Now find its partner' : (ctx.me < 0 ? ctx.name(s.turn) + ': flip two tiles' : 'Your turn: flip two tiles');
      else m = ctx.name(s.turn) + '\u2019s turn';
      msgEl.textContent = m; msgEl.className = 'msg' + (!over(s) && !s.rv && ctx.isMine(s.turn) ? ' me' : '');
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
  y: 'Pairs found', x: 'Flips',
  sample: s => s.scores.slice(),
  watch: (s, prev, h) => {
    if (!prev) return;
    if (s.rv && !prev.rv) { h.bump('miss', s.turn, 1); h.T.run = h.T.run || {}; h.T.run[s.turn] = 0; }
    s.scores.forEach((v, i) => { if (v > prev.scores[i]) { h.bump('run', i, 1); h.top('best', i, h.of('run', i)); } });
  },
  stats: (s, r) => [[r.my('pairs'), s.scores[r.who]], [r.my('misses'), r.of('miss', r.who)], [r.my('best streak'), r.of('best', r.who)], ['Game time', r.time]]
};
  Arcade.register({
    id: 'memory-match', title: 'Memory Match', tagline: 'Flip two. Find the pairs.',
    how: 'On your turn flip two tiles. If the shapes match you keep the pair, score a point and go again. If not, they flip back and the next player goes. Whoever finds the most pairs wins.',
    colors: ['#1f4e9c', '#1d6b4f'], kind: 'turn', anyFirst: true, cat: 'party', players: { min: 2, max: 4 }, modes: ['ai', 'local', 'party'],
    options: [
      ...(Arcade.kit ? [Arcade.kit.animOption] : []),
      { id: 'pairs', label: 'Board', type: 'select', choices: [{ v: 8, label: '16 tiles' }, { v: 10, label: '20 tiles' }, { v: 15, label: '30 tiles' }], default: 15 },
      { id: 'reveal', label: 'Time to look', hint: 'How long a miss stays face up.', type: 'select', choices: [{ v: 'short', label: 'Short' }, { v: 'normal', label: 'Normal' }, { v: 'long', label: 'Long' }], default: 'normal' }
    ],
    cover: cover, init: init, action: action, ai: ai, redact: redact, result: result, mount: matchReport(mount, result, REPORT)
  });
})();
