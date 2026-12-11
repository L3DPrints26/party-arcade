/* Party Arcade: online parties (host authoritative, through js/relay.js) and lobby UI. */
(function(){
  'use strict';
  const A = window.Arcade, h = A.h, $ = s => document.querySelector(s);
  const P = A.party = {};
  let S = null, joinKeys = null;

  const newId = () => Math.random().toString(36).slice(2, 10);
  const tx = (c, m) => { try { if (c && c.open) c.send(m); } catch (e) { console.warn(e); } };
  const errText = e => e && /network|server-error|socket/.test(e.type) ? 'Could not reach the connection service. Check your internet and try again.'
    : 'Connection problem. Please try again.';
  const partyGames = () => A.games.filter(g => g.modes.includes('party'));
  const nextColor = ms => A.PALETTE.find(c => !ms.some(m => m.color === c)) || A.PALETTE[ms.length % A.PALETTE.length];
  const humans = () => S.members.filter(m => !m.bot && !m.away);

  function cleanup(){
    if (!S) return;
    S.leaving = true; clearInterval(S.sweep); clearInterval(S.hb); clearTimeout(S.rc);
    if (S.session) S.session.destroy(); if (S.cs) S.cs.destroy();
    try { S.peer && S.peer.destroy(); } catch (e) {}
    if (joinKeys) { removeEventListener('keydown', joinKeys); joinKeys = null; }
    A.showLatency(null); A.chat.hide(); S = null;
  }
  function toHub(){ cleanup(); A.closeLayer(); history.replaceState(null, '', '#/'); A.refreshHub(); }
  function fail(title, text){ toHub(); A.alert(title, text); }

  /* ================= HOST ================= */
  P.host = function(gameId, opts){
    if (S) {
      if (S.role === 'host') { if (gameId) setGame(gameId, opts); showLobby(); } else A.toast('Only the host picks the game');
      return;
    }
    S = { role: 'host', cid: newId(), members: [], game: gameId && A.byId[gameId] ? gameId : null, tries: 0, view: 'lobby', opts: {}, pf: { cat: 'all', q: '' } };
    if (S.game) S.opts = Object.assign(A.getOpts(A.byId[S.game]), opts || {});
    S.members.push({ cid: S.cid, name: A.profile.name, color: A.PALETTE[0], ready: true, host: true });
    A.setLayer(h('div', { class: 'screen center' }, h('div', { class: 'spinner' }), 'Opening your party'));
    openHostPeer();
  };
  function openHostPeer(){
    const st = S, code = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
    const peer = A.Relay('pa-' + code); st.peer = peer; st.code = code;
    const to = setTimeout(() => { if (S === st && !st.open) fail('No connection', 'Could not reach the connection service. Check your internet and try again.'); }, 12000);
    peer.on('open', () => {
      clearTimeout(to); st.open = true;
      peer.on('connection', onHostConn);
      st.sweep = setInterval(sweep, 3000);
      showLobby();
    });
    peer.on('error', e => {
      if (S !== st) return;
      if (!st.open) {
        clearTimeout(to);
        if (e.type === 'unavailable-id' && st.tries++ < 10) { try { peer.destroy(); } catch (x) {} openHostPeer(); }
        else fail('No connection', errText(e));
      } else console.warn('peer error', e);
    });
    peer.on('disconnected', () => { if (S === st && !st.leaving) setTimeout(() => { try { peer.reconnect(); } catch (e) {} }, 1000); });
  }
  function onHostConn(conn){
    const md = conn.metadata || {};
    conn.on('open', () => {
      if (md.ch === 'rt') { const m = S && S.members.find(x => x.cid === md.cid); if (m) m.rt = conn; else conn.close(); }
    });
    conn.on('data', m => onHostMsg(conn, md, m));
    const gone = () => dropConn(conn);
    conn.on('close', gone); conn.on('error', gone);
  }
  function dropConn(conn){
    if (!S) return;
    const m = S.members.find(x => x.conn === conn || x.rt === conn);
    if (!m) return;
    if (m.rt === conn) { m.rt = null; return; }
    m.conn = null; m.away = true; m.dropAt = Date.now(); lobbyChanged();
  }
  function sweep(){
    const now = Date.now(); let ch = false;
    S.members.forEach(m => { if (m.conn && !m.bot && !m.host && now - m.seen > 15000) { try { m.conn.close(); } catch (e) {} m.conn = null; m.away = true; m.dropAt = now; ch = true; } });
    if (!S.session) { const n = S.members.length; S.members = S.members.filter(m => !(m.away && now - m.dropAt > 25000)); if (S.members.length !== n) ch = true; }
    if (ch) lobbyChanged();
  }
  function uniqueName(n){
    let name = n || 'Guest', i = 2; const base = name.slice(0, 11);
    while (S.members.some(m => m.name === name)) name = base + ' ' + i++;
    return name;
  }
  function onHostMsg(conn, md, m){
    if (!S || !m) return;
    if (m.t === 'hello') {
      let mem = S.members.find(x => x.cid === md.cid);
      if (mem) { if (mem.conn && mem.conn !== conn) try { mem.conn.close(); } catch (e) {} mem.conn = conn; mem.away = false; mem.seen = Date.now(); }
      else {
        if (humans().length >= 8) { tx(conn, { t: 'err', msg: 'This party is full.' }); setTimeout(() => conn.close(), 400); return; }
        mem = { cid: md.cid, name: uniqueName(A.cleanName(m.name)), color: nextColor(S.members), ready: false, conn, seen: Date.now() };
        S.members.push(mem); A.sfx('good'); A.toast(mem.name + ' joined');
      }
      tx(conn, { t: 'welcome', code: S.code });
      lobbyChanged();
      if (S.run) sendStart(mem);
      return;
    }
    const mem = S.members.find(x => x.conn === conn);
    if (!mem) return;
    mem.seen = Date.now();
    if (m.t === 'ping') tx(conn, { t: 'pong', ts: m.ts });
    else if (m.t === 'chat') { if (Date.now() - (mem.said || 0) > 400) { mem.said = Date.now(); chatAll(mem, m.text); } }
    else if (m.t === 'a') { const r = S.run; if (r) { const i = r.players.findIndex(p => p.id === mem.cid); if (i >= 0) r.act(i, m.a); } }
    else if (m.t === 'name') { mem.name = uniqueName(A.cleanName(m.name) || mem.name); lobbyChanged(); }
    else if (m.t === 'ready') { mem.ready = !!m.r; lobbyChanged(); }
    else if (m.t === 'bye') {
      try { conn.close(); } catch (e) {}
      if (S.run) { mem.conn = null; mem.away = true; mem.dropAt = Date.now(); } else { S.members = S.members.filter(x => x !== mem); A.toast(mem.name + ' left'); }
      lobbyChanged();
    }
  }
  // the host passes every comment on to the whole party
  function chatAll(mem, text){
    const msg = { t: 'chat', name: mem.name, color: mem.color, text: String(text || '').slice(0, 80) };
    S.members.forEach(m => tx(m.conn, msg));
    A.chat.receive(msg);
  }
  const lobbyMsg = () => ({ t: 'lobby', code: S.code, game: S.game, playing: !!S.run,
    opts: S.opts || {},
    members: S.members.map(m => ({ cid: m.cid, name: m.name, color: m.color, ready: !!m.ready, bot: !!m.bot, away: !!m.away, host: !!m.host, diff: m.bot ? m.diff : undefined })) });
  function lobbyChanged(){
    const msg = lobbyMsg();
    S.members.forEach(m => tx(m.conn, msg));
    renderLobby();
  }
  function setGame(id, opts){ const g = A.byId[id]; if (!g) return; S.game = id; S.opts = Object.assign(A.getOpts(g), opts || {}); lobbyChanged(); }
  function sendStart(m){
    const r = S.run, i = r.players.findIndex(p => p.id === m.cid);
    if (i < 0 || !m.conn) return;
    tx(m.conn, { t: 'start', rid: r.rid, game: r.g.id, players: r.players, me: i, seq: r.seq, opts: r.opts, st: r.view(i) });
    if (r.over) tx(m.conn, { t: 'end', rid: r.rid, res: r.res });
  }
  const net = {
    start(run){ S.run = run; run.players.forEach(p => { const m = S.members.find(x => x.cid === p.id); if (m && !m.host && !m.bot) sendStart(m); }); },
    update(run, fin){
      const rt = run.g.kind === 'realtime' && !fin, shared = run.g.redact ? null : run.view(-1);
      run.players.forEach((p, i) => {
        const m = S.members.find(x => x.cid === p.id);
        if (!m || m.host || m.bot || !m.conn) return;
        tx(rt && m.rt && m.rt.open ? m.rt : m.conn, { t: 's', rid: run.rid, seq: run.seq, st: shared || run.view(i) });
      });
    },
    end(run, res){ S.members.forEach(m => { if (!m.host && !m.bot) tx(m.conn, { t: 'end', rid: run.rid, res }); }); }
  };
  function startGame(){
    const g = A.byId[S.game]; if (!g) return;
    const active = S.members.filter(m => !m.away);
    const players = active.map(m => ({ id: m.cid, name: m.name, color: m.color, bot: !!m.bot, diff: m.bot ? m.diff : undefined }));
    if (players.length < g.players.min || players.length > g.players.max) return;
    if (S.session) S.session.destroy();
    S.view = 'game';
    S.session = A.hostSession(g, players, { mode: 'party', meId: S.cid, net, onLobby: backToLobby, opts: S.opts });
    lobbyChanged();
  }
  function backToLobby(){
    if (S.session) S.session.destroy();
    S.session = null; S.run = null; S.view = 'lobby';
    S.members = S.members.filter(m => !m.away);
    S.members.forEach(m => tx(m.conn, { t: 'tolobby' }));
    A.showLatency(null); showLobby(); lobbyChanged();
  }
  function addBot(){
    const used = S.members.filter(m => m.bot).map(m => m.name);
    const nm = A.BOTNAMES.find(n => !used.includes('Bot ' + n)) || 'Bot ' + (used.length + 1);
    const g = A.byId[S.game];
    S.members.push({ cid: 'bot-' + newId(), name: nm.startsWith('Bot') ? nm : 'Bot ' + nm, color: nextColor(S.members), bot: true, ready: true, diff: g ? A.getDiff(g) : 3 });
    lobbyChanged();
  }

  /* ================= GUEST ================= */
  function dial(){
    const st = S, code = st.code;
    const peer = A.Relay(); st.peer = peer;
    const to = setTimeout(() => dialFail('Could not connect. Check your internet and try again.'), 14000);
    peer.on('open', () => {
      if (S !== st) return;
      const conn = peer.connect('pa-' + code, { reliable: true, serialization: 'json', metadata: { cid: st.cid, ch: 'main' } });
      st.conn = conn;
      conn.on('open', () => { clearTimeout(to); st.lastPong = Date.now(); tx(conn, { t: 'hello', name: A.profile.name }); });
      conn.on('data', onGuestMsg);
      const gone = () => { if (S === st && st.conn === conn && !st.leaving) { clearTimeout(to); st.joined ? reconnect() : dialFail('Lost the connection. Please try again.'); } };
      conn.on('close', gone); conn.on('error', gone);
    });
    peer.on('error', e => {
      clearTimeout(to);
      if (S !== st) return;
      dialFail(e.type === 'peer-unavailable' ? 'No party found with code ' + code + '. Check the digits.' : errText(e));
    });
  }
  function dialFail(msg){
    if (!S) return;
    if (S.joined) { reconnect(); return; }
    const hk = S.failHook; try { S.peer && S.peer.destroy(); } catch (e) {}
    A.chat.hide(); S = null; if (hk) hk(msg);
  }
  function reconnect(){
    if (!S || S.rc || S.leaving) return;
    if (++S.retry > 5) { fail('Lost connection', 'You were disconnected from the party.'); return; }
    banner('Reconnecting');
    S.rc = setTimeout(() => {
      if (!S) return; S.rc = 0;
      const old = S.peer; S.conn = null; S.rt = null; try { old && old.destroy(); } catch (e) {}
      dial();
    }, 700 * S.retry);
  }
  function banner(t){ const l = $('#layer'); let b = l.querySelector('.banner'); if (!t) { b && b.remove(); return; } if (!b) { b = h('div', { class: 'banner' }); l.append(b); } b.textContent = t; }
  function startHb(){
    clearInterval(S.hb); const st = S;
    st.hb = setInterval(() => {
      if (S !== st || !st.conn || !st.conn.open) return;
      if (Date.now() - st.lastPong > 14000) { const c = st.conn; st.conn = null; try { c.close(); } catch (e) {} reconnect(); return; }
      tx(st.conn, { t: 'ping', ts: performance.now() });
    }, 2000);
  }
  function openRt(){
    if (S.rt || !S.peer || S.peer.destroyed) return;
    const c = S.rt = S.peer.connect('pa-' + S.code, { reliable: false, serialization: 'json', metadata: { cid: S.cid, ch: 'rt' } });
    c.on('data', onGuestMsg); c.on('close', () => { if (S && S.rt === c) S.rt = null; });
  }
  function onGuestMsg(m){
    if (!S || !m) return;
    switch (m.t) {
      case 'chat': A.chat.receive(m); break;
      case 'welcome': S.joined = true; S.retry = 0; S.lastPong = Date.now(); banner(null); startHb(); break;
      case 'lobby': S.lobby = m; if (S.view !== 'game') { S.view = 'lobby'; renderLobby(); } break;
      case 'start': {
        const g = A.byId[m.game]; if (!g) return;
        if (!S.cs) { S.view = 'game'; S.cs = A.clientSession(g, m, { send: a => tx(S.conn, { t: 'a', a }), onLeave: P.leave, onLobby: () => { const cs = S.cs; S.cs = null; S.view = 'lobby'; cs.destroy(); showLobby(); } }); }
        else S.cs.onMsg(m);
        if (g.kind === 'realtime') openRt();
        break;
      }
      case 's': case 'end': S.cs && S.cs.onMsg(m); break;
      case 'tolobby': if (S.cs) { S.cs.destroy(); S.cs = null; } S.view = 'lobby'; showLobby(); break;
      case 'pong': {
        S.lastPong = Date.now(); const d = performance.now() - m.ts;
        S.rtt = S.rtt ? S.rtt * .6 + d * .4 : d; A.showLatency(Math.round(S.rtt)); break;
      }
      case 'err': fail('Cannot join', m.msg); break;
      case 'bye': fail('Party ended', 'The host closed the party.'); break;
    }
  }
  P.rename = () => {
    if (!S) return;
    if (S.role === 'host') { S.members[0].name = A.profile.name; lobbyChanged(); } else tx(S.conn, { t: 'name', name: A.profile.name });
  };
  P.leave = () => {
    if (!S) return;
    if (S.role === 'host') S.members.forEach(m => tx(m.conn, { t: 'bye' })); else tx(S.conn, { t: 'bye' });
    S.leaving = true; setTimeout(toHub, 200);
  };
  document.addEventListener('visibilitychange', () => {
    if (S && S.role === 'host' && !document.hidden && S.peer && S.peer.disconnected && !S.peer.destroyed) { try { S.peer.reconnect(); } catch (e) {} }
    if (!S || S.role !== 'client' || document.hidden || !S.joined) return;
    if (!S.conn || !S.conn.open) reconnect(); else tx(S.conn, { t: 'ping', ts: performance.now() });
  });

  /* ================= UI ================= */
  P.joinUI = function(code){
    if (S) { A.toast('You are already in a party'); return; }
    showJoin('', code);
  };
  function showJoin(msg, auto){
    A.closeModals();
    let val = (auto || '').slice(0, 4), busy = false;
    const cells = h('div', { class: 'cells' }, [0, 1, 2, 3].map(() => h('div', { class: 'cell' })));
    const say = h('div', { class: 'join-msg' });
    const paint = () => { [...cells.children].forEach((c, i) => { c.textContent = val[i] || ''; c.className = 'cell' + (i === val.length ? ' on' : '') + (val[i] ? ' fill' : ''); }); };
    const note = (t, err) => { say.className = 'join-msg' + (err ? ' err' : ''); say.textContent = t || ''; if (err) { cells.classList.remove('shake'); void cells.offsetWidth; cells.classList.add('shake'); A.sfx('bad'); } };
    const press = k => {
      if (busy) return;
      if (k === 'del') val = val.slice(0, -1); else if (val.length < 4) val += k; else return;
      A.sfx('tap'); note(''); paint();
      if (val.length === 4) go();
    };
    const go = () => {
      busy = true; say.className = 'join-msg'; say.textContent = ''; say.append(h('span', { class: 'spinner', style: 'width:18px;height:18px;border-width:2px' }), 'Connecting');
      S = { role: 'client', cid: newId(), code: val, retry: 0, view: 'join' };
      const st = S;
      st.failHook = m => { busy = false; val = ''; paint(); note(m, true); };
      dial();
    };
    const keys = h('div', { class: 'keypad' }, ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(k => h('button', { class: 'key', onclick: () => press(k) }, k)),
      h('span'), h('button', { class: 'key', onclick: () => press('0') }, '0'), h('button', { class: 'key', 'aria-label': 'Delete', onclick: () => press('del') }, A.ico('bs')));
    A.setLayer(h('div', { class: 'screen' },
      h('div', { class: 'bar' }, h('button', { class: 'icon-btn', 'aria-label': 'Back', onclick: () => { cleanup(); A.closeLayer(); } }, A.ico('back')), h('div', { class: 'title' }, 'Join a party')),
      h('div', { class: 'join-body' }, h('h2', {}, 'Enter the code'), cells, say, keys)));
    if (joinKeys) removeEventListener('keydown', joinKeys);
    joinKeys = e => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del'); };
    addEventListener('keydown', joinKeys);
    paint(); if (msg) note(msg, true);
    if (val.length === 4) go();
  }
  function showLobby(){ if (!S) return; S.view = 'lobby'; if (joinKeys) { removeEventListener('keydown', joinKeys); joinKeys = null; } renderLobby(true); }
  function botDiff(m, host){
    if (!host) return h('div', { class: 'bot-diff ro' }, 'Difficulty: ' + A.DIFFS[(m.diff || 3) - 1]);
    const mem = S.members.find(x => x.cid === m.cid);
    return h('div', { class: 'bot-diff' }, A.ui.diffPicker(m.diff || 3, v => { if (mem) mem.diff = v; const g = A.byId[S.game]; if (g) A.setDiff(g, v); lobbyChanged(); }, true));
  }
  // Game picker: persistent element (keeps scroll and search while the lobby re-renders).
  function picker(sel){
    if (!S.picker) {
      const games = partyGames(), grid = h('div', { class: 'picks' }), box = h('div', { class: 'picker' });
      const f = A.ui.gameFilter(games, S.pf, () => paint());
      const paint = () => {
        const shown = games.filter(f.match); grid.textContent = '';
        shown.forEach(x => { const cv = h('div', { class: 'cover' }); A.ui.lazy(cv, () => A.fillCover(cv, x));
          grid.append(h('button', { class: 'pick', 'data-id': x.id, onclick: () => { A.sfx('tap'); setGame(x.id); } }, cv, x.title)); });
        if (!shown.length) grid.append(h('p', { class: 'empty' }, 'No games match.'));
        mark();
      };
      const mark = () => grid.querySelectorAll('.pick').forEach(b => b.classList.toggle('on', b.dataset.id === S.game));
      box.append(f.el, grid); S.picker = { el: box, grid, mark, paint }; paint();
    }
    const p = S.picker, top = p.grid.scrollTop; p.mark();
    requestAnimationFrame(() => { p.grid.scrollTop = top; });
    return p.el;
  }
  function link(){ return location.origin + location.pathname + '#/join/' + S.code; }
  function renderLobby(force){
    if (!S || S.view !== 'lobby') return;
    const host = S.role === 'host', L = host ? lobbyMsg() : S.lobby;
    if (!L) { if (force) A.setLayer(h('div', { class: 'screen center' }, h('div', { class: 'spinner' }), 'Joining')); return; }
    A.chat.show(text => { if (!S) return; if (S.role === 'host') chatAll(S.members[0], text); else tx(S.conn, { t: 'chat', text }); });
    const old = $('.lobby-scroll'), st = old ? old.scrollTop : 0;
    const ae = document.activeElement, keep = ae && ae.classList && ae.classList.contains('gf-search') && S.picker && S.picker.el.contains(ae) ? { s: ae.selectionStart, e: ae.selectionEnd } : null;
    const g = A.byId[L.game], mine = S.cid;
    const act = L.members.filter(m => !m.away), n = act.length;
    const rows = L.members.map(m => h('div', { class: 'prow' + (m.away ? ' away' : '') },
      h('span', { class: 'avatar', style: `background:${m.color}` }, m.name.replace(/^Bot /, '').slice(0, 1).toUpperCase()),
      h('div', { class: 'nm' }, m.cid === mine ? h('button', { onclick: A.promptName, title: 'Change name' }, m.name) : m.name),
      h('div', { class: 'chips' }, m.cid === mine ? h('span', { class: 'chip accent' }, 'You') : null, m.host ? h('span', { class: 'chip' }, 'Host') : null,
        m.bot ? h('span', { class: 'chip' }, 'Bot') : null, m.away ? h('span', { class: 'chip warn' }, 'Reconnecting') : (!m.host && !m.bot && m.ready ? h('span', { class: 'chip good' }, 'Ready') : null)),
      host && m.bot ? h('button', { class: 'icon-btn', 'aria-label': 'Remove bot', style: 'width:36px;height:36px', onclick: () => { S.members = S.members.filter(x => x.cid !== m.cid); lobbyChanged(); } }, A.ico('x')) : null,
      m.bot ? botDiff(m, host) : null));
    let mid, foot, optsPanel = null;
    const defs = g ? A.optDefs(g) : [], lo = host ? S.opts : (L.opts || {});
    const chipTxt = defs.map(o => { const v = lo[o.id]; if (o.type === 'select') return ((o.choices || []).find(c => c.v === v) || {}).label; if (o.type === 'number') return (o.label || o.id) + ' ' + v; return !!v !== !!o.default ? (v ? o.label : 'No ' + String(o.label || o.id).toLowerCase()) : null; }).filter(Boolean);
    const upNext = g ? h('div', { class: 'panel gcard', style: '--gc:' + g.colors[1] }, A.coverEl(g), h('div', {}, h('small', {}, 'Up next'), h('h3', {}, g.title), h('p', {}, g.tagline),
      !host && chipTxt.length ? h('div', { class: 'optchips' }, chipTxt.map(t => h('span', { class: 'chip' }, t))) : null)) : null;
    if (defs.length && host) {
      optsPanel = h('div', { class: 'panel' }, h('div', { class: 'sec-h' }, 'Game options', h('span', { class: 'chip' }, 'Saved for next time')),
        A.ui.optionsForm(g, S.opts, o => { A.saveOpts(g, o); lobbyChanged(); }));
    }
    if (host) {
      mid = h('div', { class: 'panel' }, h('div', { class: 'sec-h' }, 'Pick a game', h('span', { class: 'count' }, String(partyGames().length))), partyGames().length ? picker(L.game) : h('p', { class: 'msg', style: 'color:var(--muted)' }, 'No party games available.'));
      const cap = g ? g.players.max : 8;
      let reason = !g ? 'Pick a game to start.' : n < g.players.min ? `${g.title} needs ${g.players.min} players. Add a bot or wait for friends.` : n > g.players.max ? `${g.title} takes up to ${g.players.max} players.` : '';
      const others = act.filter(m => !m.host && !m.bot);
      if (!reason && others.length) { const rd = others.filter(m => m.ready).length; reason = rd === others.length ? 'Everyone is ready.' : rd + ' of ' + others.length + ' friends ready.'; }
      foot = h('div', { class: 'in' }, h('div', { class: 'row' },
        h('button', { class: 'btn', disabled: n >= cap, onclick: addBot }, A.ico('plus'), 'Add bot'),
        h('button', { class: 'btn primary', disabled: !g || n < g.players.min || n > g.players.max, onclick: startGame }, g ? 'Start ' + g.title : 'Start')),
        h('div', { class: 'hint' }, reason));
    } else {
      const me = L.members.find(m => m.cid === mine);
      mid = g ? null
        : h('div', { class: 'panel' }, h('div', { class: 'sec-h' }, 'Game'), h('p', { style: 'color:var(--muted)' }, 'The host is picking a game.'));
      foot = h('div', { class: 'in' }, h('button', { class: 'btn lg ' + (me && me.ready ? '' : 'primary'), onclick: () => { const r = !(me && me.ready); tx(S.conn, { t: 'ready', r }); A.sfx('tap'); } }, me && me.ready ? 'Ready. Tap to undo' : 'I am ready'),
        h('div', { class: 'hint' }, L.playing ? 'A game is in progress. You will join the next one.' : 'Waiting for the host to start.'));
    }
    const share = async () => {
      const url = link(), data = { title: 'Party Arcade', text: 'Join my party. Code ' + S.code, url };
      try { if (navigator.share) { await navigator.share(data); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(url); A.toast('Link copied'); } catch (e) { A.toast(url); }
    };
    const screen = h('div', { class: 'screen' },
      h('div', { class: 'bar' }, h('button', { class: 'icon-btn', 'aria-label': 'Leave party', onclick: async () => { if (await A.confirm(host ? 'Close the party?' : 'Leave the party?', host ? 'Everyone will be disconnected.' : 'You can join again with the code.', host ? 'Close party' : 'Leave')) P.leave(); } }, A.ico('back')),
        h('div', { class: 'title' }, 'Party lobby'), host ? null : A.latBadge(), A.muteBtnEl()),
      h('div', { class: 'lobby-scroll' }, h('div', { class: 'lobby-in' },
        h('div', { class: 'lobby-col' },
        h('div', { class: 'panel code-card' }, h('small', {}, 'Party code. Friends enter it under Join a party.'), h('div', { class: 'code' }, [...String(S.code)].map(d => h('span', {}, d))),
          h('button', { class: 'btn sm', onclick: share }, A.ico('share'), 'Share link')),
        h('div', { class: 'panel' }, h('div', { class: 'sec-h' }, 'Players', h('span', { class: 'count' }, String(n))), h('div', { class: 'plist' }, rows))),
        h('div', { class: 'lobby-col' }, upNext, optsPanel, mid))),
      h('div', { class: 'lobby-foot' }, foot));
    A.setLayer(screen);
    $('.lobby-scroll').scrollTop = st;
    if (keep) { const i = S.picker.el.querySelector('.gf-search'); try { i.focus({ preventScroll: true }); i.setSelectionRange(keep.s, keep.e); } catch (e) {} }
    if (!host && S.rtt) A.showLatency(Math.round(S.rtt));
    if (S.banner) banner(S.banner);
  }
})();
