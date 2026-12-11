(function () {
'use strict';
/* ---------------- rules ---------------- */
// Against the computer: crack its secret code, 60 levels. With two players: each sets a code for the other, fewest guesses wins.
const PER = 10;
// [pegs, [fewest colors, most colors], repeats allowed, spare guesses over the solver's count]
const PLAN = [[3, [4, 5], true, 5], [4, [5, 6], true, 5], [4, [6, 7], false, 4], [5, [6, 7], true, 4], [5, [7, 8], false, 3], [6, [6, 7], true, 3]];
const COUNT = PLAN.length * PER;
const PACKS = ['3 pegs', '4 pegs', '4 pegs, no repeats', '5 pegs', '5 pegs, no repeats', '6 pegs'];
const PRESETS = { easy: { len: 3, colors: 5, max: 8 }, classic: { len: 4, colors: 6, max: 10 }, hard: { len: 5, colors: 7, max: 12 } };
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// black = right color in the right place, white = right color in the wrong place
function feedback(secret, guess) {
  let b = 0; const cs = {}, cg = {};
  for (let i = 0; i < secret.length; i++) { if (secret[i] === guess[i]) b++; else { cs[secret[i]] = (cs[secret[i]] || 0) + 1; cg[guess[i]] = (cg[guess[i]] || 0) + 1; } }
  let w = 0; for (const c in cg) w += Math.min(cg[c], cs[c] || 0);
  return [b, w];
}
function valid(code, cfg) {
  if (!Array.isArray(code) || code.length !== cfg.len) return false;
  for (const c of code) if (!Number.isInteger(c) || c < 0 || c >= cfg.colors) return false;
  return cfg.rep || new Set(code).size === code.length;
}
function randomCode(cfg, rng) {
  const out = [];
  while (out.length < cfg.len) { const c = (rng() * cfg.colors) | 0; if (cfg.rep || !out.includes(c)) out.push(c); }
  return out;
}
function allCodes(cfg) {
  const out = [], cur = [];
  (function go() {
    if (cur.length === cfg.len) { out.push(cur.slice()); return; }
    for (let c = 0; c < cfg.colors; c++) { if (!cfg.rep && cur.includes(c)) continue; cur.push(c); go(); cur.pop(); }
  })();
  return out;
}
const fits = (code, rows) => rows.every(r => { const f = feedback(code, r.g); return f[0] === r.b && f[1] === r.w; });
// codes that agree with every clue so far
const consistent = (cands, rows) => cands.filter(c => fits(c, rows));
// the solver's choice: among a spread of consistent codes, the one that splits the rest best
function choose(cands, cfg, rows) {
  const left = consistent(cands, rows);
  if (!left.length) return null;
  if (!rows.length) { const g = []; for (let i = 0; i < cfg.len; i++) g.push(cfg.rep ? ((i / 2) | 0) % cfg.colors : i % cfg.colors); if (valid(g, cfg)) return g; }
  const stepA = Math.max(1, Math.floor(left.length / 30)), stepB = Math.max(1, Math.floor(left.length / 250));
  let best = left[0], bs = -1;
  for (let a = 0; a < left.length; a += stepA) {
    const seen = new Set();
    for (let b = 0; b < left.length; b += stepB) seen.add(feedback(left[b], left[a]).join());
    if (seen.size > bs) { bs = seen.size; best = left[a]; }
  }
  return best;
}
// play the solver against a secret. Returns the guesses it made.
function solveSim(cfg, secret, cands) {
  cands = cands || allCodes(cfg);
  const rows = [], list = [];
  for (let i = 0; i < 30; i++) {
    const g = choose(cands, cfg, rows); if (!g) return null;
    const f = feedback(secret, g); rows.push({ g, b: f[0], w: f[1] }); list.push(g);
    if (f[0] === cfg.len) return list;
  }
  return null;
}
const LV = {};
// level -> { level, cfg: { len, colors, rep, max }, secret, par }. Same every time.
function makeLevel(level) {
  if (LV[level]) return LV[level];
  const pack = Math.min(PLAN.length - 1, Math.floor((level - 1) / PER)), i = (level - 1) % PER, [len, [c0, c1], rep, slack] = PLAN[pack];
  const colors = Math.round(c0 + (c1 - c0) * i / (PER - 1)), rng = rngFrom(level * 48271 + 3);
  const cfg = { len, colors, rep, max: 12 }, secret = randomCode(cfg, rng);
  const par = solveSim(cfg, secret).length;
  cfg.max = Math.min(12, par + slack - (i >= PER / 2 ? 1 : 0));
  return LV[level] = { level, cfg, secret, par };
}
const starsFor = (n, par, helps) => { const s = n <= par + 1 ? 3 : n <= par + 2 ? 2 : 1; return helps ? Math.min(2, s) : s; };

/* ---------------- game (host side) ---------------- */
function init(players, opts) {
  opts = opts || {};
  const humans = players.filter(p => !p.bot).length, bots = players.length - humans;
  if (humans === 1 && bots === 1) {
    const me = players.findIndex(p => !p.bot);
    return { mode: 'solo', turn: me, breaker: me, setter: 1 - me, phase: 'guess', lvl: 0, cfg: { len: 4, colors: 6, rep: true, max: 10 }, secret: null, rows: [], par: 0, status: 'idle', round: 1, scores: [0, 0], used: 0 };
  }
  const pre = PRESETS[opts.preset] || PRESETS.classic, cfg = { len: pre.len, colors: pre.colors, rep: opts.rep !== false, max: Math.max(6, Math.min(14, pre.max + (opts.guesses === 'more' ? 4 : opts.guesses === 'fewer' ? -3 : 0))) };
  return { mode: 'duel', turn: 0, setter: 0, breaker: 1, phase: 'set', cfg, secret: null, rows: [], round: 1, scores: [0, 0], status: 'play' };
}
function action(s, p, a) {
  if (!a || p !== s.turn) return null;
  if (s.mode === 'solo') {
    if (a.k === 'lvl') {
      const n = a.n | 0; if (n < 1 || n > COUNT) return null;
      const L = makeLevel(n);
      s.lvl = n; s.cfg = Object.assign({}, L.cfg); s.secret = L.secret.slice(); s.par = L.par; s.rows = []; s.status = 'play'; s.used = 0;
      for (const g of (Array.isArray(a.replay) ? a.replay.slice(0, s.cfg.max) : [])) { if (!valid(g, s.cfg)) break; const f = feedback(s.secret, g); s.rows.push({ g: g.slice(), b: f[0], w: f[1] }); if (f[0] === s.cfg.len) { s.status = 'won'; break; } }
      if (s.status === 'play' && s.rows.length >= s.cfg.max) s.status = 'lost';
      return s;
    }
    if (s.status !== 'play') return null;
    if (a.k === 'undo') { if (!s.rows.length) return null; s.rows.pop(); s.used++; return s; }
    if (a.k === 'guess') {
      if (!valid(a.code, s.cfg)) return null;
      const f = feedback(s.secret, a.code); s.rows.push({ g: a.code.slice(), b: f[0], w: f[1] });
      if (f[0] === s.cfg.len) s.status = 'won'; else if (s.rows.length >= s.cfg.max) s.status = 'lost';
      return s;
    }
    if (a.k === 'help') { s.used++; return s; }
    return null;
  }
  if (s.phase === 'set' && a.k === 'set') {
    if (!valid(a.code, s.cfg)) return null;
    s.secret = a.code.slice(); s.rows = []; s.phase = 'guess'; s.turn = s.breaker; return s;
  }
  if (s.phase === 'guess' && a.k === 'guess') {
    if (!valid(a.code, s.cfg)) return null;
    const f = feedback(s.secret, a.code); s.rows.push({ g: a.code.slice(), b: f[0], w: f[1] });
    const won = f[0] === s.cfg.len;
    if (won || s.rows.length >= s.cfg.max) { s.scores[s.breaker] += won ? s.rows.length : s.cfg.max + 1; s.won = won; s.phase = 'review'; }
    return s;
  }
  if (s.phase === 'review' && a.k === 'next') {
    if (s.round >= 2) return null;                 // the game is over after round 2
    s.round = 2; s.setter = s.breaker; s.breaker = 1 - s.setter; s.turn = s.setter; s.phase = 'set'; s.secret = null; s.rows = []; s.won = false;
    return s;
  }
  return null;
}
// the breaker never sees the secret until the round is over
function redact(s, p) {
  const c = JSON.parse(JSON.stringify(s));
  const shown = s.phase === 'review' || s.status === 'won' || s.status === 'lost';
  if (c.secret && !shown && p !== s.setter) c.secret = null;
  if (s.mode === 'solo' && !shown) c.secret = null;
  return c;
}
function result(s) {
  if (s.mode !== 'duel' || s.phase !== 'review' || s.round < 2) return null;
  const [a, b] = s.scores, win = a === b ? null : (a < b ? 0 : 1);
  return { winner: win, draw: win == null, text: win == null ? 'Tied on guesses' : 'Fewer guesses wins', scores: [a, b] };
}
function ai(s, p, diff) {
  diff = diff || 3;
  if (s.mode === 'solo') return null;
  if (s.phase === 'set') return { k: 'set', code: randomCode(s.cfg, Math.random) };
  if (s.phase === 'review') return { k: 'next' };
  const cands = allCodes(s.cfg), pick = consistent(cands, s.rows);
  if (!pick.length || Math.random() < (5 - diff) * .07) return { k: 'guess', code: randomCode(s.cfg, Math.random) };
  return { k: 'guess', code: diff >= 4 ? choose(cands, s.cfg, s.rows) : pick[(Math.random() * pick.length) | 0] };
}

/* ---------------- UI ---------------- */
const PAL = ['#c4503e', '#3b6ea8', '#e3b23c', '#4d8a5c', '#76589e', '#d67d2c', '#2f8c88', '#8a6a4a'];
const GLYPH = [
  '<circle cx="12" cy="12" r="5"/>', '<rect x="7.5" y="7.5" width="9" height="9"/>', '<path d="M12 6.5 18 17H6z"/>', '<path d="M12 5.5 18.5 12 12 18.5 5.5 12z"/>',
  '<path d="M10 6h4v4h4v4h-4v4h-4v-4H6v-4h4z"/>', '<path d="M6 10.5h12v3H6z"/>', '<path d="M12 5.5l1.9 4.2 4.6.5-3.4 3.1.9 4.5-4-2.3-4 2.3.9-4.5-3.4-3.1 4.6-.5z"/>', '<path d="M7 7l10 10M17 7 7 17" fill="none" stroke-width="3"/>'
];
const CSS = `
.g-mastermind{position:absolute;inset:0;background:#faf8f3;color:#1a1a1a;--bg:#faf8f3;--surface:#fff;--surface-2:#fff;--surface-3:#e8e3d7;--line:#d9d4c8;--text:#1a1a1a;--muted:#6f6b63;--faint:#9a958b;--accent:#1a1a1a;--on-accent:#faf8f3;--display:Georgia,"Times New Roman",serif}
.g-mastermind .pane{position:absolute;inset:0}
.g-mastermind .btn{background:transparent;color:#1a1a1a;box-shadow:inset 0 0 0 1.5px #1a1a1a;border-radius:999px;min-height:42px}
.g-mastermind .btn.primary{background:#1a1a1a;color:#faf8f3}
.g-mastermind .ls-title,.g-mastermind .ls-tab b,.g-mastermind .rp-bar-t b,.g-mastermind .rp-card h3,.g-mastermind .howto-card h3{font-stretch:normal}
.g-mastermind .ls-tab b{font-size:15px}
.g-mastermind .lv{min-height:56px;border-radius:6px;background:#fff;box-shadow:inset 0 0 0 1px #d9d4c8}
.g-mastermind .lv.done{background:#ebe6d9}
.g-mastermind .lv.cur{box-shadow:inset 0 0 0 2px #1a1a1a}
.g-mastermind .lv-c{font-size:20px}
.g-mastermind .rp-bar{border-top:1.5px solid #1a1a1a;border-radius:0}
.g-mastermind .howto-card{border:1.5px solid #1a1a1a;border-radius:10px}
.g-mastermind .kit-stage{align-items:flex-start;padding:6px}
.g-mastermind .cb-board{display:flex;flex-direction:column;gap:5px;align-items:center;width:100%}
.g-mastermind .cb-row{display:flex;align-items:center;gap:calc(var(--pr)*.18);padding:2px 8px;border-radius:calc(var(--pr)*.6);border:1.5px solid transparent}
.g-mastermind .cb-row.act{border-color:#1a1a1a;background:#fff}
.g-mastermind .cb-row.top{border-bottom:1.5px solid #1a1a1a;border-radius:0;margin-bottom:3px;padding-bottom:6px}
.g-mastermind .cb-n{width:calc(var(--pr)*.6);text-align:right;font:600 calc(var(--pr)*.34)/1 Georgia,serif;color:#6f6b63}
.g-mastermind .cb-peg{margin:0;width:var(--pr);height:var(--pr);border-radius:50%;border:1.5px solid #1a1a1a;background:#faf8f3;display:flex;align-items:center;justify-content:center;padding:0;flex:none;font:700 calc(var(--pr)*.5) Georgia,serif;color:#6f6b63}
.g-mastermind .cb-peg.empty{border-color:#bdb6a5;border-style:dashed}
.g-mastermind .cb-peg.sel{border-style:solid;border-color:#1a1a1a;box-shadow:0 0 0 2px #faf8f3,0 0 0 4px #1a1a1a}
.g-mastermind .cb-peg svg{width:62%;height:62%;fill:#fff;stroke:#1a1a1a;stroke-width:1.2}
.g-mastermind .cb-peg.pop{animation:cbpop 140ms ease-out}
@keyframes cbpop{from{transform:scale(.6)}to{transform:scale(1)}}
.g-mastermind .cb-fb{display:grid;grid-template-columns:repeat(var(--fc),1fr);gap:3px;margin-left:calc(var(--pr)*.25)}
.g-mastermind .cb-fb i{width:calc(var(--pr)*.34);height:calc(var(--pr)*.34);border-radius:50%;border:1.5px solid #bdb6a5;display:block}
.g-mastermind .cb-fb i.b{background:#1a1a1a;border-color:#1a1a1a}
.g-mastermind .cb-fb i.w{background:#fff;border-color:#1a1a1a}
.g-mastermind .cb-pal{flex:none;display:flex;flex-wrap:wrap;justify-content:center;gap:8px;padding:6px 12px}
.g-mastermind .cb-sw{margin:0;width:46px;height:46px;border:1.5px solid #1a1a1a;border-radius:50%;padding:0;cursor:pointer;display:flex;align-items:center;justify-content:center}
.g-mastermind .cb-sw:active{transform:translateY(2px)}
.g-mastermind .cb-sw svg{width:28px;height:28px;fill:#fff;stroke:#1a1a1a;stroke-width:1.2}
.g-mastermind .cb-sw[disabled]{opacity:.3;cursor:default}
.g-mastermind .cb-cover{position:absolute;inset:0;z-index:5;background:#faf8f3;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;text-align:center}
.g-mastermind .cb-cover p{margin:0;font:700 22px/1.25 Georgia,serif;max-width:300px}
`;

function mount(el, ctx) {
  const A = window.Arcade, K = A.kit, O = ctx.opts || {};
  const mk = (cls, tag) => { const e = document.createElement(tag || 'div'); e.className = cls; return e; };
  const root = mk('g-mastermind'), mapPane = mk('pane'), playPane = mk('pane');
  el.append(root); root.append(mapPane, playPane);
  const an = K.anim(ctx, root); let shownKey = null, shownN = 0;
  const kit = K.frame(playPane), board = mk('cb-board'), pal = mk('cb-pal');
  kit.stage.append(board); kit.root.insertBefore(pal, kit.root.querySelector('.kit-controls'));
  let st = null, cur = [], selSlot = -1, popAt = -1, help = null, report = null, timer = 0, alive = true, inLevels = true, ack = {}, lastKey = '', pr = 34, helps = 0, undos = 0, began = 0, doneLvl = 0;
  const solo = () => st && st.mode === 'solo';
  const nm = p => ctx.name(p);
  let ls = null;
  function ensureMap() {
    if (ls || !mapPane) return;
    ls = A.ui.levelSelect(mapPane, { count: COUNT, pack: PER, packs: PACKS, save: ctx.save, title: 'Code Breaker', onPick: l => { const sv = ctx.save.get('play', null); ctx.send({ k: 'lvl', n: l, replay: sv && sv.lvl === l ? sv.rows : [] }); helps = sv && sv.lvl === l ? sv.helps | 0 : 0; undos = 0; began = Date.now(); doneLvl = 0; inLevels = false; cur = []; selSlot = -1; render(); } });
  }
  function closeReport() { clearTimeout(timer); if (report) { report.close(); report = null; } kit.root.style.bottom = ''; }
  function peg(c, cls) {
    const b = mk('cb-peg' + (c == null ? ' empty' : '') + (cls ? ' ' + cls : ''), 'button'); b.type = 'button';
    if (c != null) { b.style.background = PAL[c]; if (O.shapes !== false) b.innerHTML = '<svg viewBox="0 0 24 24">' + GLYPH[c] + '</svg>'; }
    return b;
  }
  function fbEl(r, len) {
    const f = mk('cb-fb'); f.style.setProperty('--fc', Math.ceil(len / 2));
    for (let i = 0; i < len; i++) f.append(mk(i < r.b ? 'b' : i < r.b + r.w ? 'w' : '', 'i'));
    return f;
  }
  const mineNow = () => st && ctx.isMine(st.turn) && ((solo() && st.status === 'play') || (!solo() && (st.phase === 'set' || st.phase === 'guess')));
  function fill(c) {
    if (!mineNow()) return;
    const len = st.cfg.len;
    if (!st.cfg.rep && cur.includes(c)) { ctx.sfx('bad'); return; }
    let i = selSlot >= 0 && selSlot < len ? selSlot : cur.findIndex(x => x == null); if (i < 0 && cur.length < len) i = cur.length;
    if (i < 0 || i >= len) { ctx.sfx('bad'); return; }
    cur[i] = c; popAt = i; selSlot = -1;
    const next = Array.from({ length: len }, (_, k) => cur[k]).findIndex(x => x == null); if (next < 0) selSlot = -1;
    ctx.sfx('tap'); render();
  }
  function clearSlot(i) { if (!mineNow()) return; if (cur[i] != null) { cur[i] = null; selSlot = i; ctx.sfx('tap'); } else selSlot = selSlot === i ? -1 : i; render(); }
  const full = () => st && cur.length >= st.cfg.len && Array.from({ length: st.cfg.len }, (_, k) => cur[k]).every(x => x != null);
  function submit() {
    if (!mineNow() || !full()) return;
    const code = cur.slice(0, st.cfg.len); cur = []; selSlot = -1;
    ctx.sfx('place'); ctx.send({ k: !solo() && st.phase === 'set' ? 'set' : 'guess', code });
  }
  function hint() {
    if (!mineNow() || !solo()) return;
    const pick = consistent(allCodes(st.cfg), st.rows);
    if (!pick.length) return;
    cur = pick[(Math.random() * pick.length) | 0].slice(); helps++; ctx.send({ k: 'help' }); ctx.sfx('good'); render();
  }
  function undo() { if (solo() && st.status === 'play' && st.rows.length) { cur = []; undos++; ctx.send({ k: 'undo' }); ctx.sfx('tap'); } }
  function sizeIt() {
    if (!st) return;
    const H = kit.stage.clientHeight, W = kit.stage.clientWidth, rows = st.cfg.max + 1;
    pr = Math.max(20, Math.min(42, Math.floor(Math.min((H - 16) / rows - 13, (W - 70) / (st.cfg.len + 1.9) - 8))));
    board.style.setProperty('--pr', pr + 'px');
  }
  function revealed() { return st.phase === 'review' || st.status === 'won' || st.status === 'lost' || (!solo() && st.secret && ctx.me >= 0 && ctx.me === st.setter); }
  function cover() {
    if (ctx.me >= 0 || solo() || !st) return null;
    const key = st.round + st.phase; if (ack[key] || (st.phase !== 'set' && !(st.phase === 'guess' && !st.rows.length))) return null;
    if (st.round === 1 && st.phase === 'set') return null;
    return { key, text: st.phase === 'set' ? nm(st.setter) + ' sets the next code. ' + nm(st.breaker) + ', look away.' : 'Code locked. Pass the device to ' + nm(st.breaker) + '.' };
  }
  function render() {
    if (!st) return;
    const p = cover();
    [...playPane.querySelectorAll('.cb-cover')].forEach(n => n.remove());
    if (p) { const c = mk('cb-cover'), t = mk('', 'p'), b = mk('btn primary', 'button'); t.textContent = p.text; b.textContent = 'Ready'; b.onclick = () => { ack[p.key] = 1; render(); }; c.append(t, b); playPane.append(c); }
    mapPane.hidden = !(solo() && inLevels); playPane.hidden = solo() && inLevels;
    if (solo() && inLevels) return;
    sizeIt();
    const len = st.cfg.len, max = st.cfg.max, setting = !solo() && st.phase === 'set', mine = mineNow();
    board.textContent = '';
    const top = mk('cb-row top'), n0 = mk('cb-n', 'span'); n0.textContent = ''; top.append(n0);
    for (let i = 0; i < len; i++) { const sh = revealed() && st.secret; const b = sh ? peg(st.secret[i]) : peg(null); if (!sh) { b.classList.remove('empty'); b.textContent = '?'; b.style.borderStyle = 'solid'; } top.append(b); }
    board.append(top);
    const rk = st.lvl + ':' + st.round, grow = shownKey === rk && st.rows.length > shownN ? shownN : st.rows.length;
    st.rows.forEach((r, i) => {
      const row = mk('cb-row'), n = mk('cb-n', 'span'); n.textContent = i + 1; row.append(n); r.g.forEach(c => row.append(peg(c))); const fb = fbEl(r, len); row.append(fb); board.append(row);
      if (i >= grow && !an.rm) {
        const d = (e, name, ms, ex) => { e.style.animationDelay = ms + 'ms'; e.style.animationFillMode = 'backwards'; an.play(e, name, 600 + ms); };
        [...row.querySelectorAll('.cb-peg')].forEach((e, k) => d(e, 'drop', k * 60));
        const base = len * 60 + 120; [...fb.children].forEach((e, k) => { if (e.className) d(e, 'pop', base + k * 70); });
        if (r.b < len) { row.style.animationDelay = base + len * 70 + 60 + 'ms'; an.play(row, 'shake', 900); }
        setTimeout(() => ctx.sfx && alive && ctx.sfx('pop'), base);
      }
    });
    shownKey = rk; shownN = st.rows.length;
    const live = !setting ? st.rows.length < max && (solo() ? st.status === 'play' : st.phase === 'guess') : true;
    if (live) {
      const row = mk('cb-row act'), n = mk('cb-n', 'span'); n.textContent = setting ? 'Set' : st.rows.length + 1; row.append(n);
      for (let i = 0; i < len; i++) { const b = peg(cur[i] == null ? null : cur[i], (selSlot === i ? 'sel ' : '') + (popAt === i ? 'pop' : '')); b.onclick = () => clearSlot(i); row.append(b); }
      row.append(fbEl({ b: 0, w: 0 }, len)); board.append(row);
      for (let i = st.rows.length + (setting ? 0 : 1); i < max; i++) { const rr = mk('cb-row'), nn = mk('cb-n', 'span'); nn.textContent = i + 1; rr.append(nn); for (let k = 0; k < len; k++) rr.append(peg(null)); rr.append(fbEl({ b: 0, w: 0 }, len)); rr.style.opacity = .55; board.append(rr); }
    }
    popAt = -1;
    [...pal.children].forEach((b, c) => { b.disabled = !mine || (!st.cfg.rep && cur.includes(c)); });
    // stats, note, buttons
    if (solo()) kit.stats([['Level', st.lvl], ['Guesses', st.rows.length + ' of ' + max]].concat(O.par === false ? [] : [['Par', st.par]]));
    else kit.stats([['Round', st.round + ' of 2'], [nm(0), st.scores[0] || '-'], [nm(1), st.scores[1] || '-']]);
    let note = '';
    if (solo()) note = st.status === 'lost' ? 'Out of guesses. The code is shown above.' : st.status === 'won' ? '' : 'Black peg: right color, right place. White: right color, wrong place.';
    else if (st.phase === 'set') note = mine ? 'Set a secret code for ' + nm(st.breaker) + ', then lock it.' : 'Waiting for ' + nm(st.setter) + ' to set the code.';
    else if (st.phase === 'guess') note = mine ? nm(st.breaker) + ', break the code.' : 'Waiting for ' + nm(st.breaker) + ' to guess.';
    else note = st.won ? nm(st.breaker) + ' cracked it in ' + st.rows.length + '.' : nm(st.breaker) + ' ran out of guesses.';
    kit.note(note);
    const bt = [];
    if (solo()) {
      bt.push({ label: 'Levels', onClick: () => { inLevels = true; closeReport(); if (ls) ls.refresh(); render(); } });
      if (st.status === 'play') { if (O.undo !== false) bt.push({ label: 'Undo', disabled: !st.rows.length, onClick: undo }); if (O.hints !== false) bt.push({ label: 'Hint', onClick: hint }); bt.push({ label: 'Clear', disabled: !cur.length, onClick: () => { cur = []; selSlot = -1; render(); } }, { label: 'Guess', primary: true, disabled: !full(), onClick: submit }); }
      else bt.push({ label: 'Retry', onClick: () => ctx.send({ k: 'lvl', n: st.lvl }) });
    } else if (st.phase === 'set' || st.phase === 'guess') {
      if (mine) bt.push({ label: 'Clear', disabled: !cur.length, onClick: () => { cur = []; selSlot = -1; render(); } }, { label: setting ? 'Lock code' : 'Guess', primary: true, disabled: !full(), onClick: submit });
    } else if (st.phase === 'review' && st.round < 2 && ctx.isMine(st.turn)) bt.push({ label: 'Next round', primary: true, onClick: () => ctx.send({ k: 'next' }) });
    kit.buttons(bt);
  }
  function ended(prev) {
    if (solo() && prev && prev.status === 'play' && (st.status === 'won' || st.status === 'lost') && st.lvl === prev.lvl) {
      const won = st.status === 'won', n = st.rows.length, secs = Math.round((Date.now() - began) / 1000), L = st.lvl, stars = won ? starsFor(n, st.par, helps) : 0;
      ctx.save.set('play', null);
      if (won) { ensureMap(); ls.complete(L, stars); ctx.sfx('win'); } else ctx.sfx('lose');
      timer = setTimeout(() => {
        if (!alive || !st || st.lvl !== L || inLevels) return;
        report = A.ui.report(playPane, {
          title: won ? 'Code broken' : 'Out of guesses', sub: won ? n + ' guesses, par ' + st.par : 'The code was shown above',
          stats: [['Guesses', n], ['Par', st.par], ['Time', Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0')], ['Hints', helps]],
          buttons: (won && L < COUNT ? [{ label: 'Next level', primary: true, onClick: () => { closeReport(); ctx.send({ k: 'lvl', n: L + 1 }); helps = 0; undos = 0; began = Date.now(); } }] : [{ label: 'Retry', primary: true, onClick: () => { closeReport(); ctx.send({ k: 'lvl', n: L }); helps = 0; } }]).concat([{ label: 'Levels', onClick: () => { closeReport(); inLevels = true; ls && ls.refresh(); render(); } }])
        });
        requestAnimationFrame(() => { if (report && report.el) kit.root.style.bottom = report.el.offsetHeight + 'px'; });
      }, 600);
    }
    if (!solo() && st.phase === 'review' && st.round >= 2 && (!prev || prev.phase !== 'review' || prev.round < 2)) {
      A.ui.report(playPane, { title: 'Final', sub: nm(0) + ' ' + st.scores[0] + ', ' + nm(1) + ' ' + st.scores[1] + ' guesses in total', stats: [[nm(0), st.scores[0]], [nm(1), st.scores[1]]], buttons: [] });
    }
  }
  const sw = [];
  function buildPal() {
    pal.textContent = ''; const n = st.cfg.colors;
    for (let c = 0; c < n; c++) { const b = mk('cb-sw', 'button'); b.type = 'button'; b.style.background = PAL[c]; b.setAttribute('aria-label', 'Color ' + (c + 1)); if (O.shapes !== false) b.innerHTML = '<svg viewBox="0 0 24 24">' + GLYPH[c] + '</svg>'; b.onclick = () => fill(c); pal.append(b); }
  }
  ctx.onState((s, prev) => {
    const first = !st; st = s;
    if (first) { ensureMap(); if (solo()) { const sv = ctx.save.get('play', null); if (sv && sv.lvl) ls.refresh(); } }
    const key = s.cfg.colors + ',' + s.cfg.len + ',' + s.cfg.rep; if (key !== lastKey) { lastKey = key; buildPal(); }
    if (solo() && s.lvl && (!prev || prev.lvl !== s.lvl || prev.status !== s.status) && s.status === 'play') { cur = []; selSlot = -1; closeReport(); }
    if (solo() && s.status === 'play' && s.lvl) ctx.save.set('play', { lvl: s.lvl, rows: s.rows.map(r => r.g), helps });
    if (!solo() && prev && (prev.phase !== s.phase)) { cur = []; selSlot = -1; }
    if (!help) help = A.ui.howTo(playPane, { key: 'mastermind', title: 'How to play', steps: solo() ? ['The computer hides a code of colored pegs. Tap colors to fill a row, then tap Guess.', 'Each guess gets black pegs (right color, right place) and white pegs (right color, wrong place).', 'Crack it before you run out of rows. Hint fills a guess that fits every clue so far.'] : ['One player sets a secret code and locks it. The other breaks it with the clues.', 'Black peg: right color, right place. White peg: right color, wrong place.', 'Then you swap. Fewer guesses over the two rounds wins.'] });
    ended(prev); render();
  });
  const ro = new ResizeObserver(() => render()); ro.observe(kit.stage);
  const unkey = K.keys((k, dn) => {
    if (!dn || !st || (solo() && inLevels)) return;
    if (k >= '1' && k <= '8' && +k <= st.cfg.colors) fill(+k - 1); else if (k === 'Backspace') { for (let i = cur.length - 1; i >= 0; i--) if (cur[i] != null) { cur[i] = null; break; } render(); } else if (k === 'Enter') submit();
  });
  return { destroy() { alive = false; clearTimeout(timer); ro.disconnect(); unkey(); help && help.close(); ls && ls.destroy(); root.remove(); } };
}

const SPEC = {
  id: 'mastermind', title: 'Code Breaker', tagline: 'Crack the hidden color code', cat: 'puzzle', kind: 'turn', look: 'paper',
  how: 'Guess the hidden row of colored pegs. Each guess scores black pegs for the right color in the right place and white pegs for the right color in the wrong place. Crack the computer\'s code over 60 levels, or set codes for a friend and compare guesses.',
  colors: ['#8a6a4a', '#3d2c1b'], players: { min: 2, max: 2 }, modes: ['ai', 'local', 'party'],
  options: [
    { id: 'preset', label: 'Code size', hint: 'For two players: pegs, colors and guesses', type: 'select', choices: [{ v: 'easy', label: '3 pegs, 5 colors' }, { v: 'classic', label: '4 pegs, 6 colors' }, { v: 'hard', label: '5 pegs, 7 colors' }], default: 'classic' },
    { id: 'rep', label: 'Repeated colors', hint: 'Allow the same color twice in a code', type: 'toggle', default: true },
    { id: 'guesses', label: 'Guesses allowed', hint: 'For two players: how many rows the breaker gets', type: 'select', choices: [{ v: 'fewer', label: 'Fewer' }, { v: 'standard', label: 'Standard' }, { v: 'more', label: 'More' }], default: 'standard' },
    { id: 'shapes', label: 'Shapes on pegs', hint: 'A shape on every color so they are easy to tell apart', type: 'toggle', default: true },
    { id: 'hints', label: 'Hint button', hint: 'Against the computer: fills a guess that fits the clues. Costs stars', type: 'toggle', default: true },
    { id: 'undo', label: 'Undo button', hint: 'Against the computer: take back your last guess', type: 'toggle', default: true },
    { id: 'par', label: 'Show par guesses', hint: 'Against the computer: the guess count needed for three stars', type: 'toggle', default: true },
  ].concat(Arcade.kit ? [Arcade.kit.animOption] : []),
  cover() {
    const rows = [[0, 1, 2, 1], [3, 0, 1, 2], [1, 2, 0, 3]], fb = [[2, 1], [1, 2], [4, 0]];
    let t = '';
    rows.forEach((r, y) => {
      r.forEach((c, x) => { t += `<circle cx="${96 + x * 74}" cy="${150 + y * 100}" r="30" fill="${PAL[c]}" stroke="#1a1a1a" stroke-width="6"/>`; });
      for (let i = 0; i < 4; i++) { const cx = 420 + (i % 2) * 28, cy = 136 + y * 100 + ((i / 2) | 0) * 28, f = fb[y]; t += `<circle cx="${cx}" cy="${cy}" r="10" fill="${i < f[0] ? '#1a1a1a' : i < f[0] + f[1] ? '#fff' : 'none'}" stroke="#1a1a1a" stroke-width="4"/>`; }
    });
    t += '<path d="M60 64H380" stroke="#1a1a1a" stroke-width="6"/>';
    for (let x = 0; x < 4; x++) t += `<circle cx="${96 + x * 74}" cy="${64}" r="0"/>`;
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}</svg>`;
  },
  init, action, ai, redact, result, mount
};
SPEC.logic = { PLAN, PER, COUNT, PRESETS, feedback, valid, randomCode, allCodes, consistent, choose, solveSim, makeLevel, starsFor, rngFrom, fits };
if (typeof document !== 'undefined') Arcade.css(CSS);
Arcade.register(SPEC);
})();
