/* Party Arcade UI kit: difficulty picker, game options, filters, lazy covers, level select, how-to overlay, per-game saves. */
(function(){
  'use strict';
  const A = window.Arcade, h = A.h, store = A.store;
  const U = A.ui = {};
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  /* ---------- per-game save (ctx.save) ---------- */
  A.saveFor = id => {
    const key = 'pa.save.' + id;
    const read = () => { try { const d = JSON.parse(localStorage.getItem(key) || '{}'); return d && typeof d === 'object' ? d : {}; } catch (e) { return {}; } };
    return {
      get(k, fallback){ const d = read(); return has(d, k) ? d[k] : fallback; },
      set(k, v){ try { const d = read(); d[k] = v; localStorage.setItem(key, JSON.stringify(d)); } catch (e) {} }
    };
  };

  /* ---------- difficulty ---------- */
  const DIFFS = A.DIFFS = ['Beginner', 'Easy', 'Normal', 'Hard', 'Expert'];
  A.getDiff = g => { const v = +store.get('diff.' + g.id, 3); return v >= 1 && v <= 5 ? Math.round(v) : 3; };
  A.setDiff = (g, v) => store.set('diff.' + g.id, v);
  U.diffPicker = (val, onChange, compact) => {
    const el = h('div', { class: 'diff' + (compact ? ' compact' : ''), role: 'radiogroup', 'aria-label': 'Difficulty' });
    const paint = () => [...el.children].forEach((b, i) => { b.classList.toggle('on', i + 1 === val); b.classList.toggle('lit', i + 1 <= val); b.setAttribute('aria-checked', String(i + 1 === val)); });
    DIFFS.forEach((n, i) => el.append(h('button', { class: 'dstep', role: 'radio', onclick: () => { if (val === i + 1) return; val = i + 1; paint(); A.sfx('tap'); onChange(val); } }, h('i'), h('span', {}, n))));
    paint(); return el;
  };

  /* ---------- options ---------- */
  A.optDefs = g => Array.isArray(g.options) ? g.options.filter(o => o && o.id) : [];
  function clean(o, v){
    if (o.type === 'toggle') return typeof v === 'boolean' ? v : !!o.default;
    if (o.type === 'select') { const ch = o.choices || []; return ch.some(c => c.v === v) ? v : (o.default !== undefined ? o.default : ch[0] && ch[0].v); }
    if (o.type === 'number') {
      const mn = o.min != null ? o.min : 0, mx = o.max != null ? o.max : 99, st = o.step || 1;
      let n = Number(v); if (!isFinite(n)) n = o.default != null ? o.default : mn;
      n = Math.round((n - mn) / st) * st + mn; return Math.min(mx, Math.max(mn, +n.toFixed(6)));
    }
    return v;
  }
  A.getOpts = g => {
    const saved = store.get('opts.' + g.id, {}) || {}, r = {};
    A.optDefs(g).forEach(o => { r[o.id] = clean(o, has(saved, o.id) ? saved[o.id] : o.default); });
    return r;
  };
  A.saveOpts = (g, opts) => store.set('opts.' + g.id, opts);
  const optText = (o, v) => o.type === 'toggle' ? (v ? 'On' : 'Off') : o.type === 'select' ? ((o.choices || []).find(c => c.v === v) || {}).label || String(v) : String(v);
  A.optSummary = (g, opts) => A.optDefs(g).map(o => ({ label: o.label || o.id, value: optText(o, opts && has(opts, o.id) ? opts[o.id] : o.default) }));
  // values is mutated in place; onChange(values) after each edit. readonly shows plain text.
  U.optionsForm = (g, values, onChange, readonly) => {
    const form = h('div', { class: 'opts' });
    A.optDefs(g).forEach(o => {
      const row = h('div', { class: 'opt' }), text = h('div', { class: 'opt-t' }, h('b', {}, o.label || o.id), o.hint ? h('small', {}, o.hint) : null);
      const set = v => { values[o.id] = clean(o, v); onChange && onChange(values); };
      let ctl;
      if (readonly) ctl = h('span', { class: 'opt-ro' }, optText(o, values[o.id]));
      else if (o.type === 'toggle') {
        ctl = h('button', { class: 'switch' + (values[o.id] ? ' on' : ''), role: 'switch', 'aria-checked': String(!!values[o.id]), 'aria-label': o.label, onclick: e => { A.sfx('tap'); set(!values[o.id]); e.currentTarget.classList.toggle('on', values[o.id]); e.currentTarget.setAttribute('aria-checked', String(values[o.id])); } }, h('i'));
      } else if (o.type === 'select') {
        ctl = h('div', { class: 'seg opt-seg' }, (o.choices || []).map(c => h('button', { class: c.v === values[o.id] ? 'on' : '', onclick: e => { A.sfx('tap'); set(c.v); ctl.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.currentTarget)); } }, c.label)));
        row.classList.add('stack');
      } else if (o.type === 'number') {
        const mn = o.min != null ? o.min : 0, mx = o.max != null ? o.max : 99, st = o.step || 1, val = h('output', {}, String(values[o.id]));
        const dec = h('button', { class: 'step', 'aria-label': 'Decrease', onclick: () => bump(-st) }, '−'), inc = h('button', { class: 'step', 'aria-label': 'Increase', onclick: () => bump(st) }, '+');
        const bump = d => { A.sfx('tap'); set(values[o.id] + d); paint(); };
        const paint = () => { val.textContent = String(values[o.id]); dec.disabled = values[o.id] <= mn; inc.disabled = values[o.id] >= mx; };
        paint(); ctl = h('div', { class: 'stepper' }, dec, val, inc);
      }
      row.append(text, ctl); form.append(row);
    });
    return form;
  };

  /* ---------- categories, filters, lazy covers ---------- */
  const CATS = A.CATS = [['all', 'All'], ['party', 'Party'], ['cards', 'Cards'], ['dice', 'Dice'], ['puzzle', 'Puzzle'], ['classic', 'Classic'], ['arcade', 'Arcade']];
  const CLASSICS = ['four-in-a-row', 'reversi', 'checkers', 'dots-and-boxes'];
  A.catOf = g => {
    if (typeof g.cat === 'string' && g.cat && g.cat !== 'all') return g.cat;
    if (g.link) return 'puzzle';
    if (CLASSICS.includes(g.id)) return 'classic';
    if (g.kind === 'solo') return 'puzzle';
    return g.modes && g.modes.includes('party') ? 'party' : 'puzzle';
  };
  const catLabel = A.catLabel = id => (CATS.find(c => c[0] === id) || [0, id.charAt(0).toUpperCase() + id.slice(1)])[1];
  let io = null;
  U.lazy = (el, fn) => {
    if (!('IntersectionObserver' in window)) { fn(); return; }
    if (!io) io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); const f = e.target._lz; e.target._lz = null; f && f(); } }), { rootMargin: '500px 0px' });
    el._lz = fn; io.observe(el);
  };
  const SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>';

  /* ---------- tags, favorites, sorting (derived here, no per-game fields) ---------- */
  const IDS = s => s.split(' ');
  const STRATEGY = IDS('chess go checkers reversi hex mills gomoku territory-war frontier fleet-battle backgammon mancala block-claim ultimate-tic-tac-toe chain-reaction dots-and-boxes tower-defense lane-defense star-defender sky-guard rail-builder liars-dice spell-duel mastermind four-in-a-row');
  const WORDY = IDS('hangman word-grid trivia-night draw-guess typing-race math-sprint');
  // newest first; games not listed follow in reverse load order
  const NEWEST = IDS('gear-works auto-squads frontier tangram rock-drift word-grid road-hop water-sort brick-pong maze-chase square-jump gin-rummy dots-and-boxes four-in-a-row killer-sudoku lane-defense star-battle hearts brick-builder masyu zig-zag skyscrapers golf-solitaire tripeaks gravity-flip pyramid spider freecell lane-runner territory-war dodge-field nurikabe tile-beats futoshiki crazy-eights block-claim backgammon quick-hands card-climb mastermind flood-it trivia-night mills peg-solitaire');
  const TAGS = A.TAGS = [['solo', 'Solo'], ['two', '2 players'], ['party3', 'Party (3+)'], ['kbd', 'Same keyboard'], ['puzzle', 'Puzzle'], ['arcade', 'Arcade'], ['board', 'Board / Cards'], ['word', 'Word / Trivia'], ['strategy', 'Strategy']];
  const tagCache = {};
  A.tagsOf = g => {
    if (tagCache[g.id]) return tagCache[g.id];
    const t = [], cat = A.catOf(g), pl = g.players || { min: 1, max: 1 }, m = g.modes || [];
    const solo = g.link || g.kind === 'solo' || pl.min <= 1;
    if (solo) t.push('solo');
    if (!g.link && g.kind !== 'solo' && pl.min <= 2 && pl.max >= 2) t.push('two');
    if (!g.link && g.kind !== 'solo' && m.includes('party') && pl.max >= 3) t.push('party3');
    if (!g.link && g.kind === 'realtime' && m.includes('local')) t.push('kbd');
    if (cat === 'puzzle') t.push('puzzle');
    if (cat === 'arcade') t.push('arcade');
    if (['classic', 'cards', 'dice'].includes(cat)) t.push('board');
    if (WORDY.includes(g.id)) t.push('word');
    if (STRATEGY.includes(g.id)) t.push('strategy');
    return tagCache[g.id] = t;
  };
  const tagLabel = id => (TAGS.find(t => t[0] === id) || [0, id])[1];
  const favs = () => store.get('fav', []) || [];
  A.isFav = id => favs().includes(id);
  A.toggleFav = id => { const f = favs(), i = f.indexOf(id); if (i >= 0) f.splice(i, 1); else f.unshift(id); store.set('fav', f); return i < 0; };
  const hayOf = g => (g.title + ' ' + (g.tagline || '') + ' ' + catLabel(A.catOf(g)) + ' ' + A.tagsOf(g).map(tagLabel).join(' ')).toLowerCase();
  const searchOk = (g, q) => { const w = String(q || '').toLowerCase().split(/\s+/).filter(Boolean); if (!w.length) return true; const hay = g._hay || (g._hay = hayOf(g)); return w.every(x => hay.includes(x)); };
  const SORTS = [['suggested', 'Suggested'], ['az', 'A to Z'], ['new', 'Newest'], ['players', 'Players needed']];
  A.SORTS = SORTS;
  const loadIdx = {}; let loadN = 0;
  const order = g => { if (!(g.id in loadIdx)) loadIdx[g.id] = loadN++; return loadIdx[g.id]; };
  // Suggested = favorites, then recently played, then the normal order.
  A.sortGames = (list, how) => {
    const rec = store.get('recent', []) || [], fv = favs(), rank = g => (fv.includes(g.id) ? 0 : 1000) + (rec.includes(g.id) ? rec.indexOf(g.id) : 100);
    const idx = new Map(list.map((g, i) => [g, i])), pn = g => g.link ? 1 : (g.kind === 'solo' ? 1 : (g.players || { min: 1 }).min);
    const nw = g => { const i = NEWEST.indexOf(g.id); return i >= 0 ? i : 1000 + (999 - order(g)); };
    const cmp = {
      suggested: (a, b) => rank(a) - rank(b),
      az: (a, b) => a.title.localeCompare(b.title),
      new: (a, b) => nw(a) - nw(b),
      players: (a, b) => pn(a) - pn(b) || ((a.players || {}).max || 1) - ((b.players || {}).max || 1)
    }[how] || (() => 0);
    return list.slice().sort((a, b) => cmp(a, b) || idx.get(a) - idx.get(b));
  };
  const GROUPS = [['solo', 'two', 'party3', 'kbd'], ['puzzle', 'arcade', 'board', 'word', 'strategy']];
  // st = { cat, q, sort, f[] }. Within a group the chips are OR, between groups AND. 'fav' narrows to favorites.
  const passes = (g, st) => {
    if (st.cat !== 'all' && A.catOf(g) !== st.cat) return false;
    const f = st.f || [], tg = A.tagsOf(g);
    if (f.includes('fav') && !A.isFav(g.id)) return false;
    for (const grp of GROUPS) { const on = grp.filter(x => f.includes(x)); if (on.length && !on.some(x => tg.includes(x))) return false; }
    return searchOk(g, st.q);
  };
  A.hubActive = st => !!((st.f && st.f.length) || String(st.q || '').trim() || st.cat !== 'all' || (st.sort && st.sort !== 'suggested'));

  // The party game picker keeps the simple version: search + category tabs.
  U.gameFilter = (games, st, onChange) => {
    const present = new Set(games.map(A.catOf));
    if (st.cat !== 'all' && !present.has(st.cat)) st.cat = 'all';
    const input = h('input', { class: 'gf-search', type: 'search', placeholder: 'Search games', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Search games', value: st.q || '' });
    input.addEventListener('input', () => { st.q = input.value; onChange(); });
    const chips = h('div', { class: 'gf-chips' });
    const paint = () => [...chips.children].forEach(b => b.classList.toggle('on', b.dataset.c === st.cat));
    const extra = [...present].filter(c => !CATS.some(k => k[0] === c)).map(c => [c, catLabel(c)]);
    CATS.concat(extra).forEach(([id, label]) => {
      if (id !== 'all' && !present.has(id)) return;
      chips.append(h('button', { class: 'gchip', 'data-c': id, onclick: () => { st.cat = id; paint(); A.sfx('tap'); onChange(); } }, label));
    });
    paint();
    const ic = h('span', { class: 'gf-ic' }); ic.innerHTML = SEARCH;
    return {
      el: h('div', { class: 'gf' }, h('div', { class: 'gf-box' }, ic, input), chips),
      match: g => (st.cat === 'all' || A.catOf(g) === st.cat) && searchOk(g, st.q)
    };
  };

  // The hub bar: search, sort and a Filters button that opens wrapped chips (no sideways scrolling).
  U.hubFilter = (games, st, onChange) => {
    const present = new Set(games.map(A.catOf));
    if (st.cat !== 'all' && !present.has(st.cat)) st.cat = 'all';
    st.f = Array.isArray(st.f) ? st.f : []; st.sort = SORTS.some(x => x[0] === st.sort) ? st.sort : 'suggested';
    const input = h('input', { class: 'gf-search', type: 'search', placeholder: 'Search', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Search games, tags or descriptions', value: st.q || '' });
    input.addEventListener('input', () => { st.q = input.value; onChange(); });
    const sort = h('select', { class: 'gf-sort', 'aria-label': 'Sort games' }, SORTS.map(([v, l]) => h('option', { value: v }, l)));
    sort.value = st.sort; sort.addEventListener('change', () => { st.sort = sort.value; A.sfx('tap'); onChange(); });
    const badge = h('i', { class: 'gf-n' });
    let open = st.f.length > 0;
    const fbtn = h('button', { class: 'gf-fbtn', 'aria-expanded': String(open), onclick: () => { open = !open; A.sfx('tap'); paint(); } }, h('span', {}, 'Filters'), badge);
    const panel = h('div', { class: 'gf-panel' });
    const chips = h('div', { class: 'gf-chips' });
    const paintTabs = () => [...chips.children].forEach(b => b.classList.toggle('on', b.dataset.c === st.cat));
    const extra = [...present].filter(c => !CATS.some(k => k[0] === c)).map(c => [c, catLabel(c)]);
    CATS.concat(extra).forEach(([id, label]) => {
      if (id !== 'all' && !present.has(id)) return;
      chips.append(h('button', { class: 'gchip', 'data-c': id, onclick: () => { st.cat = id; paintTabs(); A.sfx('tap'); onChange(); } }, label));
    });
    const mkChip = (id, label) => h('button', { class: 'fchip', 'data-f': id, 'aria-pressed': 'false', onclick: () => {
      const i = st.f.indexOf(id); if (i >= 0) st.f.splice(i, 1); else st.f.push(id);
      A.sfx('tap'); paint(); onChange();
    } }, label);
    GROUPS.forEach((grp, gi) => panel.append(h('div', { class: 'fgrp' }, grp.map(id => mkChip(id, tagLabel(id))), gi === 1 ? mkChip('fav', 'Favorites') : null)));
    const clear = h('button', { class: 'fclear', onclick: () => { st.f.length = 0; paint(); onChange(); } }, 'Clear filters');
    panel.append(clear);
    function paint(){
      paintTabs();
      panel.querySelectorAll('.fchip').forEach(b => { const on = st.f.includes(b.dataset.f); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      panel.classList.toggle('open', open); fbtn.setAttribute('aria-expanded', String(open));
      fbtn.classList.toggle('has', st.f.length > 0); badge.textContent = st.f.length ? String(st.f.length) : '';
      clear.hidden = !st.f.length;
    }
    paint();
    const ic = h('span', { class: 'gf-ic' }); ic.innerHTML = SEARCH;
    return {
      el: h('div', { class: 'gf' }, h('div', { class: 'gf-row' }, h('div', { class: 'gf-box' }, ic, input), sort, fbtn), chips),
      panel, match: g => passes(g, st), repaint: paint
    };
  };

  /* ---------- level select ---------- */
  function ensurePositioned(el){ try { if (getComputedStyle(el).position === 'static') el.style.position = 'relative'; } catch (e) {} }
  // Every level is open. They are grouped into packs; a game may pass preview(level) -> SVG to show each layout.
  U.levelSelect = (el, o) => {
    const count = Math.max(1, o.count | 0 || 100), per = Math.max(5, o.pack | 0 || 20), save = o.save;
    const get = (k, d) => { try { const v = save ? save.get(k, d) : d; return v == null ? d : v; } catch (e) { return d; } };
    const put = (k, v) => { try { save && save.set(k, v); } catch (e) {} };
    const unlocked = () => count;
    const starsOf = (l, map) => Math.max(0, Math.min(3, (o.stars ? o.stars(l) : map[l]) | 0));
    const current = () => Math.max(1, Math.min(count, get('lv.cur', 1) | 0));
    const packs = Math.ceil(count / per);
    const packName = i => (o.packs && o.packs[i]) || ['Starter', 'Easy', 'Medium', 'Tricky', 'Hard', 'Very hard', 'Expert', 'Master', 'Extreme', 'Insane'][Math.min(9, Math.floor(i * 10 / Math.max(10, packs)))] + (packs > 10 ? ' ' + (i + 1) : '');
    ensurePositioned(el);
    const root = h('div', { class: 'ls' });
    // The top bar already names the game, so do not repeat it.
    const bar0 = el.closest && el.closest('.play'), shown = bar0 && bar0.querySelector('.bar .title');
    const title = h('div', { class: 'ls-title' }, o.title && !(shown && shown.textContent === o.title) ? o.title : 'Levels'), prog = h('div', { class: 'ls-prog' });
    const cont = h('button', { class: 'btn primary sm', onclick: () => pick(current()) }, 'Play');
    const tabs = h('div', { class: 'ls-tabs' }), scroller = h('div', { class: 'ls-scroll' }), grid = h('div', { class: 'ls-grid' + (o.preview ? ' art' : '') });
    scroller.append(grid);
    const bar = h('i');
    root.append(h('div', { class: 'ls-head' }, h('div', {}, title, prog, h('div', { class: 'ls-bar' }, bar)), cont), tabs, scroller);
    el.append(root);
    let pack = Math.floor((current() - 1) / per);
    function pick(l){ if (l < 1 || l > count) return; put('lv.cur', l); A.sfx('tap'); o.onPick && o.onPick(l); }
    function render(){
      const cur = current(), sm = get('lv.stars', {}) || {};
      let done = 0;
      for (let l = 1; l <= count; l++) if (starsOf(l, sm)) done++;
      tabs.textContent = '';
      for (let i = 0; i < packs; i++) {
        let n = 0, size = 0;
        for (let l = i * per + 1; l <= Math.min(count, (i + 1) * per); l++) { size++; if (starsOf(l, sm)) n++; }
        tabs.append(h('button', { class: 'ls-tab' + (i === pack ? ' on' : ''), onclick: () => { pack = i; A.sfx('tap'); render(); scroller.scrollTop = 0; } }, h('b', {}, packName(i)), h('span', {}, n + '/' + size)));
      }
      grid.textContent = '';
      for (let l = pack * per + 1; l <= Math.min(count, (pack + 1) * per); l++) {
        const s = starsOf(l, sm), b = h('button', { class: 'lv' + (s ? ' done' : '') + (l === cur ? ' cur' : ''), 'data-l': String(l), 'aria-label': 'Level ' + l + (s ? ', solved' : '') });
        if (o.preview) { const art = h('span', { class: 'lv-art' }); U.lazy(art, () => { try { art.innerHTML = o.preview(l); } catch (e) { console.warn(e); } }); b.append(art); }
        b.append(h('span', { class: 'lv-c' }, String(l)));
        if (s) b.append(h('span', { class: 'lv-s' }, A.ico('check')));
        grid.append(b);
      }
      prog.textContent = `${done} of ${count} solved`;
      bar.style.width = (done / count * 100) + '%';
      cont.textContent = 'Play level ' + cur;
      const on = tabs.querySelector('.on'); if (on) requestAnimationFrame(() => { tabs.scrollLeft = on.offsetLeft - tabs.clientWidth / 2 + on.clientWidth / 2; });
    }
    grid.addEventListener('click', e => { const b = e.target.closest('.lv'); if (b) pick(+b.dataset.l); });
    render();
    return {
      el: root, refresh: render, unlocked, current, starsOf: l => starsOf(l, get('lv.stars', {}) || {}),
      // Call when a level is finished. Keeps the best star count and moves the current marker on.
      complete(level, stars){
        const sm = get('lv.stars', {}) || {}; stars = Math.max(0, Math.min(3, stars | 0));
        if (stars > (sm[level] | 0)) { sm[level] = stars; put('lv.stars', sm); }
        if (level >= (get('lv.unlocked', 1) | 0)) put('lv.unlocked', Math.min(count, level + 1));
        put('lv.cur', Math.min(count, level + 1));
        pack = Math.floor((current() - 1) / per);
        render();
      },
      destroy(){ root.remove(); }
    };
  };

  /* ---------- after-game report: line graph and stats ---------- */
  // A.ui.report(el, { title, sub, series:[{ name, color, data:[numbers] }], xLabel, yLabel,
  //   stats:[[label, value]], buttons:[{ label, primary, onClick }] }) -> { el, close() }
  // Nothing pops up over a finished board. In a match the numbers wait behind the Stats button of the end bar;
  // in solo games a small bar holds the game's own buttons plus Stats.
  U.report = (el, o) => {
    if (A.match) { if (!A.match.off) { A.match.stats = o; if (A.match.refresh) A.match.refresh(); } return { el: null, close(){} }; }
    ensurePositioned(el);
    const api = { el: null, close(){ if (api.el) { api.el.remove(); api.el = null; } } };
    const hasStats = (o.stats && o.stats.length) || (o.series && o.series.length);
    api.el = h('div', { class: 'rp-bar', role: 'status' },
      h('div', { class: 'rp-bar-t' }, h('b', {}, o.title || 'Done'), o.sub ? h('span', {}, o.sub) : null),
      h('div', { class: 'rp-btns' }, (o.buttons || []).map(b => h('button', { class: 'btn' + (b.primary ? ' primary' : ''), onclick: () => { A.sfx('tap'); b.onClick && b.onClick(); } }, b.label)),
        hasStats ? h('button', { class: 'btn ghost', onclick: () => U.statsCard(el, o) }, 'Stats') : null));
    el.append(api.el);
    return api;
  };
  U.statsCard = (el, o) => {
    ensurePositioned(el);
    const W = 320, H = 150, L = 8, series = (o.series || []).filter(s => s.data && s.data.length);
    const max = Math.max(1, ...series.map(s => Math.max(...s.data))), min = Math.min(0, ...series.map(s => Math.min(...s.data)));
    const n = Math.max(2, ...series.map(s => s.data.length));
    const x = i => L + i * (W - 2 * L) / (n - 1), y = v => H - 10 - (v - min) / (max - min || 1) * (H - 22);
    let svg = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${o.yLabel || 'Progress'} over ${o.xLabel || 'time'}">`;
    for (let k = 0; k <= 3; k++) { const gy = y(min + (max - min) * k / 3).toFixed(1); svg += `<line x1="${L}" x2="${W - L}" y1="${gy}" y2="${gy}" stroke="currentColor" stroke-opacity=".14"/>`; }
    series.forEach(s => {
      const d = s.data.length === 1 ? [s.data[0], s.data[0]] : s.data;
      svg += `<polyline fill="none" stroke="${s.color || '#4fc3ff'}" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke" points="${d.map((v, i) => x(i).toFixed(1) + ',' + y(v).toFixed(1)).join(' ')}"/>`;
    });
    const graph = h('div', { class: 'rp-graph' }); graph.innerHTML = svg + '</svg>';
    const api = { el: null, close(){ if (api.el) { api.el.remove(); api.el = null; } } };
    api.el = h('div', { class: 'rp', role: 'dialog', 'aria-label': o.title || 'Results' }, h('div', { class: 'rp-card' },
      h('h3', {}, o.title || 'Results'), o.sub ? h('p', { class: 'rp-sub' }, o.sub) : null,
      series.length ? h('div', {}, o.yLabel ? h('div', { class: 'rp-axis' }, o.yLabel) : null, graph,
        h('div', { class: 'rp-key' }, series.length > 1 ? series.map(s => h('span', {}, h('i', { style: 'background:' + (s.color || '#4fc3ff') }), s.name)) : null, o.xLabel ? h('em', {}, o.xLabel) : null)) : null,
      h('div', { class: 'rp-stats' }, (o.stats || []).map(p => h('div', {}, h('b', {}, String(p[1])), h('span', {}, p[0])))),
      h('div', { class: 'rp-btns' }, h('button', { class: 'btn primary', onclick: () => api.close() }, 'Close'))));
    el.append(api.el);
    return api;
  };

  /* ---------- how to play (first run) ---------- */
  U.howTo = (el, o) => {
    const key = 'how.' + (o.key || o.title || 'x');
    let box = null;
    const api = {
      show(){
        if (box) return; ensurePositioned(el);
        const done = () => { store.set(key, true); api.close(); };
        box = h('div', { class: 'howto', role: 'dialog', 'aria-label': o.title || 'How to play' },
          h('div', { class: 'howto-card' }, h('h3', {}, o.title || 'How to play'),
            h('ol', {}, (o.steps || []).map((s, i) => h('li', {}, h('span', { class: 'n' }, String(i + 1)), h('span', {}, s)))),
            h('button', { class: 'btn primary block', onclick: done }, 'Got it')));
        el.append(box);
      },
      close(){ if (box) { box.remove(); box = null; } }
    };
    if (!store.get(key, false)) api.show();
    return api;
  };
})();
