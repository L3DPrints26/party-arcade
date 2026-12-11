/* Party Arcade core: registry, helpers, hub, sheets, play screen, sessions.

   PLATFORM HELPERS (full docs: ARCH.md, "Platform helpers"; code in js/ui.js)
   ctx.save.get(key, fallback) / ctx.save.set(key, value)
       All game kinds. JSON in localStorage, one namespace per game. Never throws.
   Arcade.ui.levelSelect(el, { count, save: ctx.save, cols: 5, title, onPick(level), stars(level)? })
       Renders a level map into el (el should have a height, e.g. the mount el). Returns
       { complete(level, stars 0-3), refresh(), unlocked(), current(), starsOf(level), destroy() }.
       Progress lives in ctx.save keys lv.unlocked, lv.cur, lv.stars. Call complete() when a level ends.
   Arcade.ui.howTo(el, { title, steps: ['..'], key })
       Shows a one-time overlay inside el (remembered under key). Returns { show(), close() }.
   ai(state, p, diff): diff 1..5. init(players, opts): opts from the game's options array. ctx.opts too. */
(function(){
  'use strict';
  const A = window.Arcade = window.Arcade || {};
  Object.assign(A, { games: [], byId: {}, links: [], stats: { rx: 0 } });

  /* ---------- helpers ---------- */
  function h(tag, props){
    const e = document.createElement(tag);
    for (const k in props || {}) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'style') e.style.cssText = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (let i = 2; i < arguments.length; i++) {
      const c = arguments[i];
      (Array.isArray(c) ? c : [c]).forEach(x => { if (x != null && x !== false) e.append(x.nodeType ? x : document.createTextNode(x)); });
    }
    return e;
  }
  A.h = h;
  const $ = s => document.querySelector(s);
  const store = {
    get(k, d){ try { const v = localStorage.getItem('pa.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v){ try { localStorage.setItem('pa.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  A.store = store;
  // Colors setting: Calm (default) softens saturation everywhere; Vivid is the original look.
  A.getLook = () => store.get('look', 'calm') === 'vivid' ? 'vivid' : 'calm';
  A.setLook = v => { store.set('look', v === 'vivid' ? 'vivid' : 'calm'); document.documentElement.classList.toggle('calm', A.getLook() === 'calm'); };
  A.setLook(A.getLook());
  A.css = s => document.head.appendChild(h('style', {}, s));
  A.register = g => {
    if (!g || !g.id || A.byId[g.id]) return;
    g.modes = g.modes || []; g.players = g.players || { min: 1, max: 1 };
    g.colors = g.colors || ['#5a6cff', '#1c2a6b'];
    A.byId[g.id] = g; A.games.push(g);
  };
  const coverCache = {};
  A.coverHTML = g => coverCache[g.id] || (coverCache[g.id] = (() => { try { return g.cover(); } catch (e) { console.error(e); return ''; } })());
  // Tiles use small ready-made pictures, so the browser never has to draw the vector art while scrolling.
  A.fillCover = (el, g) => {
    el.textContent = '';
    el.append(h('img', { src: 'previews/thumbs/' + g.id + '.jpg?v=3d', alt: '', draggable: 'false', decoding: 'async', onerror: () => { el.innerHTML = A.coverHTML(g); } }));
  };
  function lum(hex){
    let c = String(hex).replace('#', ''); if (c.length === 3) c = c.replace(/./g, '$&$&');
    const v = [0, 2, 4].map(i => { const x = parseInt(c.substr(i, 2), 16) / 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); });
    return .2126 * v[0] + .7152 * v[1] + .0722 * v[2];
  }
  const ink = hex => lum(hex) > .3 ? '#17181a' : '#fff';
  A.accentStyle = g => `--accent:${g.colors[0]};--accent-2:${g.colors[1]};--on-accent:${ink(g.colors[0])}`;
  function coverEl(g, cls){
    const e = h('div', { class: 'cover ' + (cls || '') });
    A.fillCover(e, g); return e;
  }
  A.coverEl = coverEl;

  /* ---------- profile ---------- */
  A.PALETTE = ['#6d8dff', '#ff7a6b', '#3ddc97', '#ffc857', '#b196ff', '#35d4ee', '#ff8ac4', '#b6ec52'];
  A.BOTNAMES = ['Ada', 'Ben', 'Cleo', 'Dax', 'Eli', 'Faye', 'Gus', 'Hana'];
  A.cleanName = n => String(n || '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);
  let myName = A.cleanName(store.get('name', ''));
  if (!myName) { myName = 'Player ' + (1000 + Math.floor(Math.random() * 9000)); store.set('name', myName); }
  A.profile = { get name(){ return myName; }, set(n){ n = A.cleanName(n); if (n) { myName = n; store.set('name', n); if (A.party && A.party.rename) A.party.rename(); } } };

  /* ---------- icons ---------- */
  const ICONS = {
    back: '<path d="M15 5l-7 7 7 7" />', x: '<path d="M6 6l12 12M18 6L6 18" />',
    on: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" fill="currentColor" stroke="none"/><path d="M15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11" />',
    off: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" fill="currentColor" stroke="none"/><path d="M16 9.5l5 5M21 9.5l-5 5" />',
    ext: '<path d="M9 5H5v14h14v-4M13 5h6v6M19 5l-8 8" />', copy: '<rect x="8" y="8" width="11" height="11" rx="2"/><path d="M5 15V6a1 1 0 011-1h9"/>',
    share: '<path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6" />', plus: '<path d="M12 5v14M5 12h14" />', del: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5" />', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>', heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0112 7.4a4.3 4.3 0 017.5 2.4C19.5 15.4 12 20 12 20z"/>', bs: '<path d="M20 6H9l-5 6 5 6h11z"/><path d="M12 10l4 4M16 10l-4 4"/>'
  };
  const ico = n => { const s = h('span', { style: 'display:contents' }); s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]}</svg>`; return s; };
  A.ico = ico;
  function muteBtn(){
    const b = h('button', { class: 'icon-btn', 'aria-label': 'Toggle sound', onclick: () => { A.setMute(!A.isMuted()); A.sfx('tap'); } });
    const paint = () => { b.textContent = ''; b.append(ico(A.isMuted() ? 'off' : 'on')); };
    paint(); A.onMute(paint); return b;
  }
  A.muteBtnEl = muteBtn;

  /* ---------- toasts, modals ---------- */
  A.toast = (msg, kind) => {
    const t = h('div', { class: 'toast ' + (kind || '') }, msg); $('#toasts').append(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 2600);
  };
  const modals = [];
  function modal(build, opts){
    opts = opts || {};
    const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', style: opts.style || '' });
    const scrim = h('div', { class: 'scrim', onclick: e => { if (e.target === scrim) api.close(); } }, sheet);
    let closed = false;
    const api = { el: sheet, close(silent){
      if (closed) return; closed = true;
      modals.splice(modals.indexOf(api), 1);
      scrim.classList.add('out'); setTimeout(() => scrim.remove(), 220);
      if (!silent && opts.onClose) opts.onClose();
    } };
    build(sheet, api); modals.push(api); $('#modals').append(scrim);
    requestAnimationFrame(() => requestAnimationFrame(() => scrim.classList.add('in')));
    return api;
  }
  A.modal = modal;
  addEventListener('keydown', e => { if (e.key === 'Escape' && modals.length) modals[modals.length - 1].close(); });
  A.closeModals = () => modals.slice().forEach(m => m.close(true));
  A.confirm = (title, text, ok) => new Promise(res => {
    let done = false; const fin = v => { if (!done) { done = true; res(v); } };
    modal((el, m) => el.append(h('h3', {}, title), h('p', { class: 'msg' }, text),
      h('div', { class: 'row' }, h('button', { class: 'btn ghost', onclick: () => { fin(false); m.close(); } }, 'Cancel'),
        h('button', { class: 'btn primary', onclick: () => { fin(true); m.close(); } }, ok || 'OK'))), { onClose: () => fin(false) });
  });
  A.alert = (title, text, then) => modal((el, m) => el.append(h('h3', {}, title), h('p', { class: 'msg' }, text || ''),
    h('button', { class: 'btn primary block', onclick: () => m.close() }, 'OK')), { onClose: then });
  function promptName(){
    modal((el, m) => {
      const inp = h('input', { class: 'field', maxlength: 14, value: A.profile.name, autocomplete: 'off', spellcheck: 'false' });
      const save = () => { A.profile.set(inp.value); m.close(); A.refreshName(); };
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') save(); });
      el.append(h('h3', {}, 'Your name'), h('p', { class: 'msg' }, 'Shown to other players. Up to 14 characters.'), inp,
        h('div', { class: 'row' }, h('button', { class: 'btn ghost', onclick: () => m.close() }, 'Cancel'), h('button', { class: 'btn primary', onclick: save }, 'Save')));
      setTimeout(() => { inp.focus(); inp.select(); }, 280);
    });
  }
  A.promptName = promptName;

  /* ---------- full screen layer ---------- */
  A.setLayer = el => { const l = $('#layer'); l.textContent = ''; l.removeAttribute('style'); l.append(el); $('#hub').style.visibility = 'hidden'; document.documentElement.style.overflow = 'hidden'; };
  A.closeLayer = () => { $('#layer').textContent = ''; $('#hub').style.visibility = ''; document.documentElement.style.overflow = ''; };
  const lats = new Set();
  A.latBadge = () => { const e = h('span', { class: 'lat hidden' }); lats.add(e); return e; };
  A.showLatency = ms => lats.forEach(e => {
    if (!e.isConnected) { lats.delete(e); return; }
    e.classList.toggle('hidden', ms == null);
    if (ms != null) { e.textContent = ms + ' ms'; e.className = 'lat' + (ms > 160 ? ' bad' : ms > 70 ? ' mid' : ''); }
  });

  function openPlay(g, o){
    o = o || {};
    A.noteRecent(g.id);
    const area = h('div', { class: 'play-area' });
    const ui = { area, onBack: null };
    ui.root = h('div', { class: 'play' + (g.look === 'paper' || (A.kit && A.kit.paper.has(g.id)) ? ' look-paper' : ''), style: A.accentStyle(g) },
      h('div', { class: 'bar' }, h('button', { class: 'icon-btn', 'aria-label': 'Leave', onclick: () => ui.onBack && ui.onBack() }, ico('back')),
        h('div', { class: 'title' }, g.title), o.lat ? A.latBadge() : null, muteBtn()), area);
    A.setLayer(ui.root);
    ui.clearResult = () => { if (ui.res) { ui.res.remove(); ui.res = null; } };
    ui.showResult = r => {
      ui.clearResult();
      const m = A.match;
      const stats = h('button', { class: 'btn ghost', onclick: () => { if (m && m.stats) A.ui.statsCard(ui.root, m.stats); } }, 'Stats');
      const showStats = () => { stats.hidden = !(m && m.stats); };
      if (m) m.refresh = showStats;
      showStats();
      const card = h('div', { class: 'result-card' }, h('div', { class: 'result-head ' + r.tone }, r.head),
        r.text ? h('p', { class: 'result-text' }, r.text) : null,
        r.scores ? h('div', { class: 'scores' }, r.scores.map(s => h('div', {}, h('span', { class: 'avatar', style: `background:${s.color}` }, s.name.slice(0, 1).toUpperCase()), s.name, h('b', {}, String(s.score))))) : null,
        h('div', { class: 'result-actions' }, r.buttons.map(b => b.wait ? h('div', { class: 'wait' }, h('span', { class: 'spinner', style: 'width:16px;height:16px;border-width:2px' }), b.wait) : h('button', { class: 'btn ' + (b.cls || ''), onclick: b.fn }, b.label)), stats));
      ui.res = h('div', { class: 'result dock' }, card);
      ui.root.append(ui.res);
    };
    return ui;
  }
  A.openPlay = openPlay;
  A.noteRecent = id => { const r = (store.get('recent', []) || []).filter(x => x !== id); r.unshift(id); store.set('recent', r.slice(0, 10)); };
  function failScreen(ui, text, back){
    ui.area.textContent = '';
    ui.area.append(h('div', { class: 'failbox' }, h('h3', {}, 'This game could not start'), h('p', {}, text || 'Something went wrong. Try another game.'), h('button', { class: 'btn primary', onclick: back }, 'Back')));
  }

  /* ---------- game view (mount + ctx) ---------- */
  function mountGame(g, ui, info){
    const cbs = [], rs = [], size = { w: 0, h: 0 };
    let cur = null, prev = null, inst = null;
    const measure = () => { const r = ui.area.getBoundingClientRect(); size.w = Math.round(r.width); size.h = Math.round(r.height); };
    const ro = new ResizeObserver(() => { measure(); rs.forEach(f => { try { f(size); } catch (e) { console.error(e); } }); });
    ro.observe(ui.area); measure();
    const save = A.saveFor(g.id), opts = info.opts || {};
    const ctx = info.solo ? { sfx: A.sfx, best: info.best, save, opts, diff: 3, onResize: f => rs.push(f), back: info.back, size } : {
      me: info.me, players: info.players, size, sfx: A.sfx, save, opts,
      isMine: p => info.mode === 'local' ? (g.kind === 'turn' ? !!cur && cur.turn === p : true) : p === info.me,
      send: (a, p) => info.send(a, p),
      onState: fn => { cbs.push(fn); if (cur) fn(cur, prev); },
      onResize: f => rs.push(f),
      name: p => (info.players[p] && info.players[p].name) || 'Player'
    };
    ui.area.textContent = '';
    try { inst = g.mount(ui.area, ctx); } catch (e) { console.error(e); inst = null; failScreen(ui, '', () => ui.onBack && ui.onBack()); }
    return {
      push(s){ prev = cur; cur = s; cbs.slice().forEach(f => { try { f(s, prev); } catch (e) { console.error(e); } }); },
      destroy(){ ro.disconnect(); cbs.length = 0; try { inst && inst.destroy && inst.destroy(); } catch (e) { console.error(e); } ui.area.textContent = ''; }
    };
  }

  function resultInfo(res, players, me){
    let head, tone = 'win';
    if (res.draw) { head = 'Draw'; tone = ''; }
    else if (res.team) { const mine = me >= 0 && res.team.members.includes(me); head = mine ? 'You win' : me >= 0 ? 'You lose' : res.team.name + ' wins'; tone = me >= 0 && !mine ? 'lose' : 'win'; }
    else if (res.winner == null || res.winner < 0) { head = 'Game over'; tone = ''; }
    else if (res.winner === me) head = 'You win';
    else if (me >= 0 && players.length === 2) { head = 'You lose'; tone = 'lose'; }
    else head = (players[res.winner] ? players[res.winner].name : 'Player') + ' wins';
    A.sfx(res.team ? (tone === 'lose' ? 'lose' : 'win') : res.draw || res.winner == null ? 'good' : res.winner === me || me < 0 ? 'win' : 'lose');
    const scores = res.scores && res.scores.length === players.length
      ? players.map((p, i) => ({ name: p.name, color: p.color, score: res.scores[i] })).sort((a, b) => b.score - a.score) : null;
    return { head, tone, text: res.text, scores };
  }

  /* ---------- sessions ---------- */
  const NO_STATS = ['four-in-a-row', 'gomoku', 'ultimate-tic-tac-toe'];   // a graph says nothing in these
  // Host session: runs the rules locally. mode 'ai' | 'local' | 'party'.
  A.hostSession = function(g, players, o){
    const local = o.mode === 'local';
    const ui = openPlay(g, { lat: false });
    let run = null, gv = null, rt = 0, dead = false, first = null, rounds = 0;
    const wins = {};
    const S = { ui, get run(){ return run; } };
    S.destroy = () => { dead = true; A.match = null; clearTimeout(rt); if (run) run.destroy(); if (gv) gv.destroy(); run = gv = null; if (A.active === S) A.active = null; };
    const exit = () => { S.destroy(); A.closeLayer(); history.replaceState(null, '', '#/'); A.refreshHub(); };
    S.exit = exit;
    ui.onBack = async () => {
      if (o.mode === 'party') { if (await A.confirm('End the game?', 'Everyone goes back to the party lobby.', 'End game')) o.onLobby(); }
      else pause();
    };
    // Offline games stop while the menu is open.
    function pause(){
      if (!run || run.over) { exit(); return; }
      const r = run; r.stop();
      const resume = () => { if (!dead && r === run && !r.over) r.start(); };
      modal((el, m) => el.append(h('h3', {}, 'Paused'), h('p', { class: 'msg' }, g.title),
        h('div', { class: 'stack-btns' },
          h('button', { class: 'btn lg primary', onclick: () => m.close() }, 'Resume'),
          h('button', { class: 'btn', onclick: () => { m.close(true); begin(); } }, 'Restart'),
          h('button', { class: 'btn ghost', onclick: () => { m.close(true); exit(); } }, 'Leave game'))), { onClose: resume });
    }
    function begin(){
      clearTimeout(rt); if (run) run.destroy(); if (gv) gv.destroy(); run = gv = null; ui.clearResult();
      const me = local ? -1 : players.findIndex(p => p.id === o.meId);
      A.match = NO_STATS.includes(g.id) ? { off: true } : {};
      try { run = new A.Run(g, players, {
        update: (r, fin) => { if (r !== run || dead || !gv) return; gv.push(r.view(local ? -1 : me)); if (o.net) o.net.update(r, fin); },
        end: (r, res) => {
          // running score across rematches; whoever lost starts the next round
          rounds++;
          const w = res.team ? res.team.members : res.winner >= 0 ? [res.winner] : [];
          w.forEach(i => { wins[players[i].id] = (wins[players[i].id] || 0) + 1; });
          if (rounds > 1) res = Object.assign({}, res, { text: (res.text ? res.text + ' \u00b7 ' : '') + 'Wins: ' + players.map(p => p.name + ' ' + (wins[p.id] || 0)).join(', ') });
          first = players.length === 2 && w.length === 1 ? 1 - w[0] : ((first || 0) + 1) % players.length;
          if (o.net) o.net.end(r, res);
          rt = setTimeout(() => {
            if (dead || r !== run) return;
            const ri = resultInfo(res, players, me);
            ri.buttons = [{ label: 'Rematch', cls: 'primary', fn: rematch },
              { label: o.mode === 'party' ? 'Back to lobby' : 'Back to games', fn: o.mode === 'party' ? o.onLobby : exit }];
            ui.showResult(ri);
          }, g.kind === 'turn' ? 1000 : 600);
        }
      }, first == null ? o.opts : Object.assign({}, o.opts, { first })); } catch (e) {
        console.error(e); run = null; ui.area.textContent = '';
        failScreen(ui, 'The game failed to set up. Try again or pick another game.', () => o.mode === 'party' ? o.onLobby() : exit());
        return;
      }
      gv = mountGame(g, ui, { players, me, mode: o.mode, opts: run.opts, send: (a, p) => { if (run) run.act(p != null ? p : (local ? run.state.turn : me), a); } });
      if (o.net) o.net.start(run);
      gv.push(run.view(local ? -1 : me));
      run.start();
    }
    // everyone keeps their seat (and so their color); only games with anyFirst change who moves first
    function rematch(){ begin(); }
    S.rematch = rematch;
    if (o.mode !== 'party') A.active = S;
    begin();
    return S;
  };

  // Client session (party guest): renders only.
  A.clientSession = function(g, m, o){
    const ui = openPlay(g, { lat: true });
    let gv = null, rid = null, last = -1, players = null, me = -1, dead = false, rt = 0;
    const S = { ui, destroy(){ dead = true; A.match = null; clearTimeout(rt); if (gv) gv.destroy(); } };
    ui.onBack = async () => { if (await A.confirm('Leave the party?', 'You will disconnect from this party.', 'Leave')) o.onLeave(); };
    function setup(msg){
      if (gv) gv.destroy(); ui.clearResult(); clearTimeout(rt);
      rid = msg.rid; last = msg.seq; players = msg.players; me = msg.me;
      A.match = NO_STATS.includes(g.id) ? { off: true } : {};
      gv = mountGame(g, ui, { players, me, mode: 'party', opts: msg.opts, send: a => o.send(a) });
      gv.push(msg.st);
    }
    S.onMsg = msg => {
      if (dead) return;
      if (msg.t === 'start') { if (msg.rid === rid && gv) { me = msg.me; if (msg.seq >= last) { last = msg.seq; gv.push(msg.st); } } else setup(msg); }
      else if (msg.rid !== rid) return;
      else if (msg.t === 's') { A.stats.rx++; if (msg.seq > last) { last = msg.seq; gv.push(msg.st); } }
      else if (msg.t === 'end') {
        clearTimeout(rt);
        rt = setTimeout(() => {
          if (dead) return;
          const ri = resultInfo(msg.res, players, me);
          ri.buttons = [{ wait: 'Waiting for the host' }, { label: 'Party lobby', fn: o.onLobby }];
          ui.showResult(ri);
        }, g.kind === 'turn' ? 1000 : 600);
      }
    };
    setup(m);
    return S;
  };

  function playSolo(g, opts){
    A.closeModals();
    const ui = openPlay(g);
    let gv = null;
    const S = { destroy(){ if (gv) gv.destroy(); gv = null; if (A.active === S) A.active = null; } };
    const exit = () => { S.destroy(); A.closeLayer(); history.replaceState(null, '', '#/'); A.refreshHub(); };
    ui.onBack = exit; A.active = S;
    gv = mountGame(g, ui, { solo: true, back: exit, opts, best: { get: () => store.get('best.' + g.id, null), set: v => store.set('best.' + g.id, v) } });
  }
  function seats(g, n){
    return Array.from({ length: n }, (_, i) => ({ id: 'l' + i, name: 'Player ' + (i + 1), color: A.PALETTE[i], bot: false }));
  }
  function playAI(g, diff, opts){
    A.closeModals();
    const max = g.players.max, n = max <= 4 ? max : 2, ps = [{ id: 'me', name: A.profile.name, color: A.PALETTE[0], bot: false }];
    for (let i = 1; i < n; i++) ps.push({ id: 'b' + i, name: 'Bot ' + A.BOTNAMES[i - 1], color: A.PALETTE[i], bot: true, diff });
    history.replaceState(null, '', '#/');
    A.hostSession(g, ps, { mode: 'ai', meId: 'me', opts });
  }
  function playLocal(g, n, opts){
    A.closeModals(); history.replaceState(null, '', '#/');
    A.hostSession(g, seats(g, n), { mode: 'local', opts });
  }

  /* ---------- game page ---------- */
  function showSheet(g){
    modal((el, m) => {
      el.classList.add('game');
      const best = g.kind === 'solo' ? store.get('best.' + g.id, null) : null;
      const pl = g.players, pc = pl.min === pl.max ? pl.min + ' players' : pl.min + ' to ' + pl.max + ' players';
      const defs = A.optDefs(g), opts = A.getOpts(g);
      let n = pl.min, diff = A.getDiff(g), mode = null;
      const modes = [];
      if (g.kind !== 'solo') {
        if (g.campaign) modes.push(['campaign', g.campaignLabel ? g.campaignLabel.replace(/^./, c => c.toUpperCase()) : 'Levels', 'On your own']);
        if (g.modes.includes('ai')) modes.push(['ai', 'vs computer', 'Five difficulties']);
        if (g.modes.includes('local')) modes.push(g.kind === 'realtime' ? ['local', 'Same keyboard', 'Two or more here'] : ['local', 'Pass and play', 'One device']);
        if (g.modes.includes('party')) modes.push(['party', 'Online party', '4 digit code']);
      }
      const setup = h('div', { class: 'setup' }), btns = {};
      const saveO = () => A.saveOpts(g, opts);
      const go = h('button', { class: 'btn lg primary block', onclick: () => {
        saveO();
        if (mode === 'solo') playSolo(g, opts);
        else if (mode === 'campaign') playSolo(Object.assign({}, g, { kind: 'solo', mount: g.campaign }), opts);
        else if (mode === 'ai') playAI(g, diff, opts);
        else if (mode === 'local') playLocal(g, n, opts);
        else if (mode === 'party') { m.close(true); history.replaceState(null, '', '#/'); A.party.host(g.id, Object.assign({}, opts)); }
      } });
      const LABEL = { solo: 'Play', campaign: 'Play', ai: 'Start game', local: g.kind === 'realtime' ? 'Start together' : 'Start pass and play', party: 'Create party' };
      function renderSetup(){
        setup.textContent = '';
        go.textContent = LABEL[mode] || 'Play';
        const box = h('div', { class: 'setup-in' });
        if (mode === 'ai') box.append(h('div', { class: 'sec-h' }, 'Computer difficulty'), A.ui.diffPicker(diff, v => { diff = v; A.setDiff(g, v); }));
        if (mode === 'local' && pl.min < pl.max) {
          const seg = h('div', { class: 'seg' });
          for (let k = pl.min; k <= Math.min(pl.max, 6); k++) seg.append(h('button', { class: k === n ? 'on' : '', onclick: e => { n = k; seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.currentTarget)); } }, String(k)));
          box.append(h('div', { class: 'sec-h' }, 'Players'), seg);
        }
        if (defs.length && !(mode === 'campaign' && g.campaignOptions === false)) box.append(h('div', { class: 'sec-h' }, 'Options'), A.ui.optionsForm(g, opts, saveO));
        if (box.firstChild) setup.append(box);
      }
      const choose = k => { mode = k; Object.keys(btns).forEach(x => { btns[x].classList.toggle('sel', x === k); btns[x].setAttribute('aria-pressed', String(x === k)); }); renderSetup(); };
      const list = modes.length > 1 ? h('div', { class: 'modes', style: '--n:' + (modes.length === 4 ? 2 : modes.length) }, modes.map(([k, label, sub]) => btns[k] = h('button', { class: 'mode', onclick: () => { A.sfx('tap'); choose(k); } }, h('b', {}, label), h('small', {}, sub)))) : null;
      el.append(h('button', { class: 'icon-btn sheet-x', 'aria-label': 'Close', onclick: () => m.close() }, ico('x')),
        h('div', { class: 'gs-scroll' },
          h('div', { class: 'gs-head' }, coverEl(g), h('div', { class: 'gs-info' }, h('h2', {}, g.title), h('p', { class: 'tag' }, g.tagline),
            h('div', { class: 'gs-meta' }, h('span', {}, g.kind === 'solo' ? '1 player' : pc), best != null ? h('span', {}, 'Best ' + best) : null))),
          h('div', { class: 'gs-body' }, list, setup, h('p', { class: 'how' }, g.how))),
        h('div', { class: 'gs-foot' }, go));
      choose(g.kind === 'solo' || !modes.length ? 'solo' : modes[0][0]);
    }, { style: '--gc:' + g.colors[1], onClose: () => { if (/^#\/play\//.test(location.hash)) history.replaceState(null, '', '#/'); } });
  }

  /* ---------- settings ---------- */
  function showSettings(){
    modal((el, m) => {
      const seg = h('div', { class: 'seg' }), paint = () => [...seg.children].forEach(b => b.classList.toggle('on', b.dataset.v === A.getLook()));
      [['calm', 'Calm'], ['vivid', 'Vivid']].forEach(([v, l]) => seg.append(h('button', { 'data-v': v, onclick: () => { A.setLook(v); A.sfx('tap'); paint(); } }, l)));
      const snd = h('button', { class: 'switch' + (A.isMuted() ? '' : ' on'), role: 'switch', 'aria-label': 'Sound', 'aria-checked': String(!A.isMuted()), onclick: e => { A.setMute(!A.isMuted()); e.currentTarget.classList.toggle('on', !A.isMuted()); e.currentTarget.setAttribute('aria-checked', String(!A.isMuted())); A.sfx('tap'); } }, h('i'));
      el.append(h('button', { class: 'icon-btn sheet-x', 'aria-label': 'Close', onclick: () => m.close() }, ico('x')),
        h('div', { class: 'gs-scroll' }, h('div', { class: 'gs-body' }, h('h2', { class: 'set-h' }, 'Settings'),
          h('div', { class: 'opts' },
            h('div', { class: 'opt stack' }, h('div', { class: 'opt-t' }, h('b', {}, 'Colors'), h('small', {}, 'Calm tones down the colors in menus and games. Vivid is the full color look.')), seg),
            h('div', { class: 'opt' }, h('div', { class: 'opt-t' }, h('b', {}, 'Sound')), snd)))));
      paint();
    });
  }
  A.showSettings = showSettings;

  /* ---------- hub ---------- */
  function lazyCover(g){
    const cv = h('div', { class: 'cover' });
    A.ui.lazy(cv, () => A.fillCover(cv, g));
    return cv;
  }
  function tile(g, rail){
    const fav = h('button', { class: 'fav' + (A.isFav(g.id) ? ' on' : ''), 'aria-label': 'Favorite ' + g.title, 'aria-pressed': String(A.isFav(g.id)), onclick: e => {
      e.stopPropagation(); const on = A.toggleFav(g.id); A.sfx('tap');
      fav.classList.toggle('on', on); fav.setAttribute('aria-pressed', String(on)); A.refreshHub();
    } }, ico('heart'));
    return h('div', { class: 'tw' + (rail ? ' rail-tile' : '') },
      h('button', { class: 'tile', onclick: () => { location.hash = '#/play/' + g.id; } },
        lazyCover(g), h('div', { class: 'tile-body' }, h('div', { class: 'tile-title' }, g.title), rail ? null : h('div', { class: 'tile-tag' }, g.tagline))), fav);
  }
  A.tileEl = tile;
  function linkTile(l){
    const cv = h('div', { class: 'cover' }, h('img', { src: l.img, alt: '', loading: 'lazy' }), h('span', { class: 'ext' }, ico('ext')));
    return h('a', { class: 'tile', href: l.url, target: '_blank', rel: 'noopener' }, cv,
      h('div', { class: 'tile-body' }, h('div', { class: 'tile-title' }, l.title), h('div', { class: 'tile-tag' }, l.tagline)));
  }
  // The big banner: the last game played, or a different game each day for a first visit.
  function feature(recent){
    let g = recent[0];
    const again = !!g;
    if (!g) { const pool = A.games.filter(x => x.modes.includes('party')); const l = pool.length ? pool : A.games; g = l[Math.floor(Date.now() / 864e5) % l.length]; }
    if (!g) return null;
    return h('button', { class: 'feature', style: '--gc:' + g.colors[1], onclick: () => { location.hash = '#/play/' + g.id; } },
      h('span', { class: 'feature-t' }, h('span', { class: 'feature-k' }, again ? 'Jump back in' : 'Today\u2019s pick'), h('b', {}, g.title),
        h('span', { class: 'feature-d' }, g.tagline), h('span', { class: 'feature-go' }, 'Play')),
      coverEl(g));
  }
  const MARK = '<svg class="mark" viewBox="0 0 30 30"><rect width="14" height="14" rx="3" fill="#e5483a"/><circle cx="23" cy="7" r="7" fill="#f4f3ef"/><circle cx="7" cy="23" r="7" fill="#f4f3ef"/><rect x="16" y="16" width="14" height="14" rx="3" fill="#f4f3ef"/></svg>';
  // Section for each category on the front page. Small related categories share one; unknown ones get their own.
  const SECTIONS = [['Arcade', ['arcade']], ['Classics', ['classic']], ['Party, cards and dice', ['party', 'cards', 'dice']], ['Puzzles', ['puzzle']]];
  const hubSt = { cat: store.get('hub.cat', 'all'), q: '', sort: store.get('hub.sort', 'suggested'), f: store.get('hub.f', []) };
  let hubList = null, hubFilter = null, hubFront = null;
  const hubItems = () => A.games.concat(A.links.map(l => ({ link: true, id: 'link-' + l.title, cat: 'puzzle', title: l.title, tagline: l.tagline, _l: l })));
  function renderList(){
    if (!hubList) return;
    const ok = hubFilter.match, plain = hubSt.cat === 'all' && !hubSt.q.trim() && !hubSt.f.length && hubSt.sort === 'suggested';
    store.set('hub.cat', hubSt.cat); store.set('hub.sort', hubSt.sort); store.set('hub.f', hubSt.f);
    const mk = g => g.link ? linkTile(g._l) : tile(g);
    const section = (title, list, body) => h('section', { class: 'section' }, h('h2', {}, title, h('small', {}, String(list.length))), body || h('div', { class: 'grid' }, list.map(mk)));
    const rail = (title, list) => h('section', { class: 'section' }, h('h2', {}, title), h('div', { class: 'rail' }, list.map(g => tile(g, true))));
    const rec = (store.get('recent', []) || []).map(id => A.byId[id]).filter(Boolean).slice(0, 9);
    const fv = (store.get('fav', []) || []).map(id => A.byId[id]).filter(Boolean);
    const f = feature(rec);
    hubFront.firstChild.textContent = ''; if (f) hubFront.firstChild.append(f);
    const frag = document.createDocumentFragment();
    const shown = hubItems().filter(ok);
    if (plain) {
      if (fv.length) frag.append(rail('Favorites', fv));
      if (rec.length > 1) frag.append(rail('Recently played', rec.slice(1)));
      const known = SECTIONS.reduce((a, s) => a.concat(s[1]), []);
      const extra = [...new Set(shown.map(A.catOf))].filter(c => !known.includes(c)).map(c => [A.catLabel(c), [c]]);
      SECTIONS.concat(extra).forEach(([t, cats]) => { const l = A.sortGames(shown.filter(g => cats.includes(A.catOf(g))), 'suggested'); if (l.length) frag.append(section(t, l)); });
    } else if (shown.length) {
      const sl = (A.SORTS.find(x => x[0] === hubSt.sort) || [0, ''])[1], filtered = hubSt.q.trim() || hubSt.f.length;
      const title = filtered ? 'Results' : hubSt.cat !== 'all' ? A.catLabel(hubSt.cat) : 'All games';
      frag.append(section(title + (hubSt.sort !== 'suggested' ? ', ' + sl.toLowerCase() : ''), shown, h('div', { class: 'grid' }, A.sortGames(shown, hubSt.sort).map(mk))));
    }
    if (!shown.length) frag.append(h('p', { class: 'empty' }, 'No games match. Try another word or clear the filters.'));
    hubList.textContent = ''; hubList.append(frag);
  }
  function renderHub(){
    const hub = $('#hub'), sc = window.scrollY;
    const name = h('button', { class: 'namechip', onclick: promptName, 'aria-label': 'Change your name' }, h('span', { class: 'avatar', style: 'background:' + A.PALETTE[0] }, A.profile.name.slice(0, 1).toUpperCase()), h('span', {}, A.profile.name));
    A.refreshName = renderHub;
    const mk = h('span', { style: 'display:contents' }); mk.innerHTML = MARK;
    hubFilter = A.ui.hubFilter(hubItems(), hubSt, renderList);
    hubList = h('div', { class: 'hub-list' });
    hubFront = h('div', { class: 'front' }, h('div', { style: 'display:grid' }),
      h('div', { class: 'together' },
        h('div', { class: 'together-h' }, h('h2', {}, 'Play together'), h('p', {}, 'One person hosts. Everyone else joins on their own phone with the code.')),
        h('button', { class: 'btn primary', onclick: () => A.party.host() }, 'Host a party'),
        h('button', { class: 'btn', onclick: () => A.party.joinUI() }, 'Join a party')));
    hub.textContent = '';
    hub.append(h('header', { class: 'top' }, h('div', { class: 'brand' }, mk, h('h1', {}, 'Party Arcade')), h('div', { class: 'right' }, name, muteBtn(), h('button', { class: 'icon-btn', 'aria-label': 'Settings', onclick: showSettings }, ico('gear')))),
      hubFront, hubFilter.el, hubFilter.panel, hubList);
    renderList();
    window.scrollTo(0, sc);
  }
  A.refreshHub = () => { if ($('#hub').firstChild) renderList(); };

  // Leaves a running offline game (ai, local, solo) because the address changed.
  A.leaveActive = () => { const s = A.active; if (!s) return false; A.active = null; try { s.destroy(); } catch (e) { console.error(e); } A.closeLayer(); return true; };
  function route(){
    const m = location.hash.match(/^#\/play\/([\w-]+)/), j = location.hash.match(/^#\/join\/(\d{4})/);
    A.closeModals();
    if (A.leaveActive()) A.refreshHub();
    if (j) { history.replaceState(null, '', '#/'); A.party.joinUI(j[1]); }
    else if (m && A.byId[m[1]] && !$('#layer').firstChild) showSheet(A.byId[m[1]]);
  }
  A.boot = () => { renderHub(); addEventListener('hashchange', route); route(); };
})();
