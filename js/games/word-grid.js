/* Word Grid: two teams, 25 words, one secret key. 4 to 8 players.
   Each team has a spymaster who sees which words belong to whom and gives a one word clue and a number.
   The teammates tap words they think match. Find all of your team's words first; avoid the black word.

   Network: the key (who owns each word) is only sent to the two spymasters until the game ends.
   Everyone else gets '?' for every word that has not been turned over yet. */
(function(){
  'use strict';
  const A = Arcade;
  if (A.kit && A.kit.paper) A.kit.paper.add('word-grid');

  // 470 plain nouns, several with more than one meaning so clues have something to bite on
  const WORDS = 'apple banana cherry lemon grape melon peach plum berry coconut carrot potato onion pepper tomato pumpkin corn bread cheese butter honey sugar salt cookie cake pizza soup salad pasta rice egg milk juice dog cat horse cow pig sheep goat duck chicken rabbit mouse lion tiger bear wolf fox deer monkey elephant giraffe zebra whale shark dolphin octopus crab turtle frog snake lizard eagle owl parrot penguin bat bee ant spider butterfly worm car bus train plane boat ship truck bike rocket wagon taxi tractor submarine helicopter scooter canoe sled ambulance house castle tower bridge tunnel church school hospital library museum farm barn tent cabin palace pyramid lighthouse windmill garage hotel mall stadium airport station factory sun moon star planet comet cloud rain snow storm wind thunder lightning rainbow fog ice fire smoke wave tide tree flower leaf grass bush root seed branch forest jungle desert island mountain hill valley river lake ocean beach cave volcano cliff canyon swamp meadow glacier waterfall table chair bed couch lamp clock mirror window door stairs shelf drawer carpet curtain pillow blanket towel bucket broom ladder hammer saw drill nail screw wrench shovel axe rope chain lock key magnet battery pencil pen paper book notebook ruler eraser scissors glue tape stapler backpack calculator map globe shirt pants dress skirt jacket coat hat cap scarf glove sock shoe boot belt tie button zipper pocket guitar piano drum violin trumpet flute harp bell whistle microphone ball net racket goal puck bow arrow helmet skate ski kite trophy medal flag king queen prince princess knight wizard witch giant dragon fairy ghost pirate robot alien ninja cowboy clown doctor nurse teacher farmer pilot chef baker artist driver judge police firefighter soldier sailor heart brain bone muscle skin tooth tongue eye ear nose finger thumb knee elbow gold silver copper iron diamond crystal pearl jewel crown ring camera phone computer keyboard screen printer radio television speaker spoon fork knife plate bowl cup glass bottle jar kettle pan toaster oven fridge bank market store theater circus carnival park playground zoo aquarium spring summer winter autumn night morning noon holiday birthday party treasure anchor compass telescope parachute balloon umbrella lantern candle torch web nest hive cage fence gate path road trail ticket stamp coin engine wheel brake pedal wing tail horn switch cable plug bulb sword shield armor spear dagger cannon bark pitch jam mint tag bolt crane mole seal pitcher note pool check date fall fan file letter light match model organ palm pass pound press rock roll round row scale spot stick strike temple tick tire trunk yard cell bar block board band cast deck drop field figure fly hawk jet jack kid knot lap lead mail mass nut pad pipe plot post pupil ray rose season sink slip spike square staff state stream suit swing track trip tube'.split(' ');
  const TEAM = ['Red', 'Blue'], TEAM_COLOR = ['#c4503e', '#3b6ea8'];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ---------- rules (run on the host) ---------- */
  const teamOf = p => p % 2;
  function roles(s, players){
    s.spy = [0, 1].map(t => { const mine = players.map((pl, i) => i).filter(i => teamOf(i) === t); const human = mine.find(i => !players[i].bot); return human != null ? human : mine[0]; });
  }
  const isSpy = (s, p) => s.spy.includes(p);
  // a team member who may tap words: everyone except the spymaster (unless the team has nobody else)
  const guessers = (s, t) => { const g = []; for (let p = 0; p < s.n; p++) if (teamOf(p) === t && p !== s.spy[t]) g.push(p); return g.length ? g : [s.spy[t]]; };
  const canGuess = (s, p) => teamOf(p) === s.turnTeam && guessers(s, s.turnTeam).includes(p);
  function setTurn(s){ s.turn = s.phase === 'clue' ? s.spy[s.turnTeam] : guessers(s, s.turnTeam)[0]; }
  function init(players, opts){
    opts = opts || {};
    const n = players.length, start = opts.first === 'red' ? 0 : opts.first === 'blue' ? 1 : Math.floor(Math.random() * 2);
    const big = [7, 8, 9].includes(+opts.count) ? +opts.count : 9;      // words the starting team has; the other team has one fewer
    const idx = shuffle(WORDS.map((_, i) => i)).slice(0, 25);
    const key = [];
    for (let i = 0; i < big; i++) key.push('rb'[start]);
    for (let i = 0; i < big - 1; i++) key.push('rb'[1 - start]);
    for (let i = 0; i < 25 - 2 * big; i++) key.push("n");
    key.push(opts.assassin === false ? 'n' : 'k');
    const s = { n, local: players.every(p => /^l\d$/.test(p.id)), words: idx, key: shuffle(key).join(''), rev: '0'.repeat(25), left: [start === 0 ? big : big - 1, start === 1 ? big : big - 1], start, big, extra: opts.extra !== false,
      turnTeam: start, phase: 'clue', clue: null, guesses: 0, made: 0, turn: 0, winner: -1, why: '', log: [], turns: [0, 0], seq: 0 };
    roles(s, players);
    setTurn(s);
    return s;
  }
  // clues: one word, no board word still in play, and not inside one (or containing one)
  function checkClue(s, raw, num){
    const w = String(raw == null ? '' : raw).trim().toLowerCase();
    if (!/^[a-z]{2,18}$/.test(w)) return 'Use one word, letters only';
    for (let i = 0; i < 25; i++) {
      if (s.rev[i] === '1') continue;
      const b = WORDS[s.words[i]];
      if (w === b || (w.length >= 3 && (b.includes(w) || (b.length >= 3 && w.includes(b))))) return 'The clue cannot match a word on the board (' + b + ')';
    }
    if (!Number.isInteger(num) || num < 1 || num > 9) return 'Pick a number from 1 to 9';
    if (num > s.left[s.turnTeam]) return 'Your team only has ' + s.left[s.turnTeam] + ' words left';
    return '';
  }
  function endTurn(s){
    s.turnTeam = 1 - s.turnTeam; s.phase = 'clue'; s.clue = null; s.guesses = 0; s.made = 0; setTurn(s);
  }
  function win(s, t, why){ s.winner = t; s.why = why; s.phase = 'over'; s.rev = '1'.repeat(25); }
  function action(s, p, a){
    if (!a || s.phase === 'over' || !(p >= 0 && p < s.n)) return null;
    if (a.k === 'clue') {
      if (s.phase !== 'clue' || p !== s.spy[s.turnTeam]) return null;
      if (checkClue(s, a.w, a.n)) return null;
      s.clue = { w: String(a.w).trim().toLowerCase(), n: a.n }; s.phase = 'guess'; s.guesses = a.n + (s.extra === false ? 0 : 1); s.made = 0; s.turns[s.turnTeam]++;
      s.log = s.log.concat([{ t: s.turnTeam, w: s.clue.w, n: a.n, h: [] }]).slice(-6);
      setTurn(s); s.seq++;
      return s;
    }
    if (a.k === 'pick') {
      if (s.phase !== 'guess' || !canGuess(s, p) || !Number.isInteger(a.i) || a.i < 0 || a.i > 24 || s.rev[a.i] === '1') return null;
      const c = s.key[a.i], t = s.turnTeam;
      s.rev = s.rev.slice(0, a.i) + '1' + s.rev.slice(a.i + 1);
      s.made++; s.guesses--; s.log[s.log.length - 1].h.push([a.i, c]);
      s.seq++;
      if (c === 'k') { win(s, 1 - t, 'assassin'); return s; }
      if (c === 'r' || c === 'b') {
        const owner = c === 'r' ? 0 : 1;
        s.left[owner]--;
        if (s.left[owner] === 0) { win(s, owner, 'found'); return s; }
        if (owner !== t) { endTurn(s); return s; }
        if (s.guesses <= 0) endTurn(s);
        return s;
      }
      endTurn(s);
      return s;
    }
    if (a.k === 'pass') {
      if (s.phase !== 'guess' || !canGuess(s, p) || s.made < 1) return null;
      endTurn(s); s.seq++;
      return s;
    }
    return null;
  }
  function redact(s, p){
    const o = { n: s.n, local: s.local, words: s.words, rev: s.rev, left: s.left, start: s.start, big: s.big, turnTeam: s.turnTeam, phase: s.phase, clue: s.clue, guesses: s.guesses, made: s.made,
      turn: s.turn, winner: s.winner, why: s.why, log: s.log, turns: s.turns, spy: s.spy, seq: s.seq };
    const sees = isSpy(s, p) || s.phase === 'over';
    o.key = s.key.split('').map((c, i) => sees || s.rev[i] === '1' ? c : '?').join('');
    return o;
  }
  function result(s){
    if (s.phase !== 'over') return null;
    const w = s.winner, first = [...Array(s.n).keys()].find(i => teamOf(i) === w);
    return { winner: first, draw: false, text: TEAM[w] + ' team wins' + (s.why === 'assassin' ? ' (the other team turned over the black word)' : ''), scores: [...Array(s.n).keys()].map(i => (teamOf(i) === s.start ? s.big : s.big - 1) - s.left[teamOf(i)]) };
  }

  /* ---------- view ---------- */
  A.css(`
.g-word-grid [hidden]{display:none!important}
.g-word-grid .kit-stage{flex-direction:column;align-items:center;justify-content:flex-start;gap:8px;padding:6px 10px 2px;overflow:hidden}
.g-word-grid .wg-teams{flex:none;display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;max-width:480px}
.g-word-grid .wg-team{border:1.5px solid var(--ink);border-radius:6px;padding:5px 8px;background:var(--tile);font-size:12px;line-height:1.35;min-width:0}
.g-word-grid .wg-team.on{background:#f0ecdf}
.g-word-grid .wg-team h4{margin:0 0 2px;display:flex;justify-content:space-between;align-items:baseline;font:700 13px system-ui}
.g-word-grid .wg-team h4 b{font:700 22px Georgia,serif;font-variant-numeric:tabular-nums}
.g-word-grid .wg-team h4 i{width:10px;height:10px;display:inline-block;margin-right:6px}
.g-word-grid .wg-team span{display:inline-block;margin-right:7px;white-space:nowrap}
.g-word-grid .wg-team span.me{font-weight:700;text-decoration:underline}
.g-word-grid .wg-team span.sp::after{content:" (spy)";color:var(--mute)}
.g-word-grid .wg-board{flex:none;display:grid;grid-template-columns:repeat(5,1fr);gap:5px;width:100%;max-width:480px}
.g-word-grid .wg-w{position:relative;height:clamp(50px,8vh,64px);padding:0 2px;border:1.5px solid var(--ink);border-radius:5px;background:var(--tile);color:var(--ink);font:700 12px system-ui,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center;overflow:hidden;cursor:pointer;touch-action:manipulation;transition:transform .12s}
.g-word-grid .wg-w:disabled{cursor:default}
.g-word-grid .wg-w:not(:disabled):active{transform:scale(.97)}
.g-word-grid .wg-w.k0::before,.g-word-grid .wg-w.k1::before,.g-word-grid .wg-w.kk::before{content:"";position:absolute;left:0;top:0;bottom:0;width:7px}
.g-word-grid .wg-w.k0::before{background:var(--red)}.g-word-grid .wg-w.k1::before{background:var(--blue)}.g-word-grid .wg-w.kk::before{background:var(--ink)}
.g-word-grid .wg-w.kn{border-color:var(--line)}
.g-word-grid .wg-w.r0{background:var(--red);border-color:var(--red);color:#fff;animation:wg-flip .3s ease-out}
.g-word-grid .wg-w.r1{background:var(--blue);border-color:var(--blue);color:#fff;animation:wg-flip .3s ease-out}
.g-word-grid .wg-w.rn{background:#e6dcc2;border-color:#bdb6a5;color:#6f6b63;animation:wg-flip .3s ease-out}
.g-word-grid .wg-w.rk{background:var(--ink);color:#fff;animation:wg-flip .3s ease-out}
.g-word-grid .wg-w.r0::before,.g-word-grid .wg-w.r1::before,.g-word-grid .wg-w.rn::before,.g-word-grid .wg-w.rk::before{display:none}
.g-word-grid .wg-w.old{animation:none}
@keyframes wg-flip{0%{transform:perspective(500px) rotateX(90deg)}100%{transform:perspective(500px) rotateX(0)}}
.g-word-grid .wg-w.r0,.g-word-grid .wg-w.r1,.g-word-grid .wg-w.rn,.g-word-grid .wg-w.rk{backface-visibility:hidden}
.g-word-grid .wg-w.fresh{animation:wg-flip .34s cubic-bezier(.2,.7,.3,1)}
.g-word-grid .wg-clue{flex:none;width:100%;max-width:480px;display:flex;flex-direction:column;gap:6px;align-items:center;min-height:84px;justify-content:center;text-align:center}
.g-word-grid .wg-now{font-size:14px;color:var(--mute)}
.g-word-grid .wg-now b{color:var(--ink);font:700 22px Georgia,serif;text-transform:uppercase;letter-spacing:.04em}
.g-word-grid .wg-form{display:flex;gap:6px;width:100%}
.g-word-grid .wg-form input{flex:1;min-width:0;height:44px;padding:0 12px;border:1.5px solid var(--ink);border-radius:6px;background:var(--tile);font:600 17px system-ui;color:var(--ink);text-transform:lowercase}
.g-word-grid .wg-form select{width:64px;height:44px;border:1.5px solid var(--ink);border-radius:6px;background:var(--tile);font:700 17px Georgia,serif;color:var(--ink)}
.g-word-grid .wg-err{min-height:18px;font-size:13px;color:var(--red)}
.g-word-grid .wg-over{position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:20px;background:rgba(250,248,243,.97);text-align:center}
.g-word-grid .wg-over h3{margin:0;font:700 26px Georgia,serif}
.g-word-grid .wg-over p{margin:0;color:var(--mute);max-width:320px}`);

  function mount(el, ctx){
    const K = A.kit, wrap = document.createElement('div');
    wrap.className = 'g-word-grid'; wrap.style.cssText = 'position:absolute;inset:0'; el.append(wrap);
    const k = K.frame(wrap), an = K.anim(ctx, wrap);
    const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
    const teams = mk('div', 'wg-teams'), board = mk('div', 'wg-board'), clueBox = mk('div', 'wg-clue'), over = mk('div', 'wg-over');
    k.stage.append(teams, board, clueBox, over);
    let s = null, peek = false, ckey = '', err = '', passed = false, reported = false, prevRev = '', lastTurnTeam = -1, prevLeft = [], lastClueId = '';
    const local = () => !!s && s.local;
    const nameOf = p => p === ctx.me ? 'You' : ctx.name(p);
    const isSpyMe = () => !!s && ctx.me >= 0 && s.spy.includes(ctx.me);
    const meTeam = () => ctx.me >= 0 ? ctx.me % 2 : -1;
    const myClue = () => s.phase === 'clue' && (local() ? true : ctx.me === s.spy[s.turnTeam]);
    const myGuess = () => s.phase === 'guess' && (local() ? true : canGuess(s, ctx.me));
    const sees = () => s.phase === 'over' || (local() ? peek : isSpyMe());

    function paintTeams(){
      teams.textContent = '';
      for (let t = 0; t < 2; t++) {
        const d = mk('div', 'wg-team' + (s.phase !== 'over' && t === s.turnTeam ? ' on' : ''));
        const h = mk('h4'); const nm = mk('span'); const sw = mk('i'); sw.style.background = TEAM_COLOR[t]; nm.append(sw, document.createTextNode(TEAM[t])); nm.style.margin = '0';
        const cnt = mk('b', '', String(prevLeft[t] != null ? prevLeft[t] : s.left[t])); cnt._kaV = prevLeft[t] != null ? prevLeft[t] : s.left[t];
        h.append(nm, cnt); d.append(h);
        if (prevLeft[t] != null && prevLeft[t] !== s.left[t]) an.play(cnt, 'pop');
        an.count(cnt, s.left[t], null, 300); prevLeft[t] = s.left[t];
        if (t === s.turnTeam && s.phase !== 'over' && lastTurnTeam !== t && lastTurnTeam !== -1) an.play(d, 'pulse');
        for (let p = 0; p < s.n; p++) if (p % 2 === t) d.append(mk('span', (p === ctx.me ? 'me' : '') + (s.spy[t] === p ? ' sp' : ''), nameOf(p)));
        teams.append(d);
      }
    }
    function paintBoard(){
      const show = sees(), can = myGuess() && !(local() && peek);
      board.textContent = '';
      for (let i = 0; i < 25; i++) {
        const w = WORDS[s.words[i]], open = s.rev[i] === '1', c = s.key[i];
        const b = mk('button', 'wg-w', w); b.type = 'button';
        b.style.fontSize = Math.max(9, Math.min(14, Math.floor(58 / (w.length * .56)))) + 'px';
        if (open) b.className += ' r' + (c === 'r' ? '0' : c === 'b' ? '1' : c) + (prevRev[i] === '1' || !prevRev ? ' old' : ' fresh');
        else if (show && c !== '?') b.className += ' k' + (c === 'r' ? '0' : c === 'b' ? '1' : c);
        b.disabled = open || !can;
        b.onclick = () => { if (!can) return; ctx.sfx('tap'); ctx.send({ k: 'pick', i }); };
        board.append(b);
      }
    }
    function paintClue(){
      const id = [s.phase, s.turnTeam, s.clue && s.clue.w, s.guesses, s.made, err, peek, passed].join('|');
      if (id === ckey) return;
      ckey = id; clueBox.textContent = '';
      const slide = id.split('|').slice(0, 4).join('|') !== lastClueId; lastClueId = id.split('|').slice(0, 4).join('|'); if (slide) setTimeout(() => an.play(clueBox, 'slidein', 300), 0);
      if (s.phase === 'over') return;
      const team = TEAM[s.turnTeam], col = TEAM_COLOR[s.turnTeam];
      if (s.phase === 'clue') {
        if (myClue() && !(local() && !passed)) {
          const who = mk('div', 'wg-now', local() ? ctx.name(s.spy[s.turnTeam]) + ' (' + team + ' spymaster), give a clue' : 'Your clue for the ' + team + ' team');
          const form = mk('form', 'wg-form'), inp = mk('input'), sel = mk('select'), go = mk('button', 'kit-btn primary', 'Give clue');
          inp.placeholder = 'One word'; inp.maxLength = 18; inp.autocomplete = 'off'; inp.autocapitalize = 'off'; inp.spellcheck = false; inp.setAttribute('autocorrect', 'off'); inp.setAttribute('aria-label', 'Clue word');
          for (let i = 1; i <= Math.min(9, s.left[s.turnTeam]); i++) sel.append(mk('option', '', String(i)));
          sel.setAttribute('aria-label', 'Number of words'); go.type = 'submit'; go.style.minWidth = '96px';
          ['keydown', 'keyup', 'keypress'].forEach(t => inp.addEventListener(t, e => e.stopPropagation()));
          form.append(inp, sel, go);
          form.onsubmit = e => {
            e.preventDefault();
            const bad = checkClue(s, inp.value, +sel.value);
            if (bad) { err = bad; ctx.sfx('bad'); ckey = ''; paintClue(); const f = clueBox.querySelector('input'); if (f) { f.value = inp.value; f.focus(); } return; }
            err = ''; ctx.sfx('place'); ctx.send({ k: 'clue', w: inp.value.trim().toLowerCase(), n: +sel.value });
          };
          clueBox.append(who, form, mk('div', 'wg-err', err));
        } else if (local() && !passed) {
          const b = mk('button', 'kit-btn primary', 'I am ' + ctx.name(s.spy[s.turnTeam])); b.type = 'button';
          b.onclick = () => { passed = true; ctx.sfx('tap'); ckey = ''; paintClue(); };
          clueBox.append(mk('div', 'wg-now', 'Pass the device to the ' + team + ' spymaster'), b);
        } else {
          clueBox.append(mk('div', 'wg-now', ctx.name(s.spy[s.turnTeam]) + ' (' + team + ' spymaster) is thinking of a clue'));
        }
      } else {
        const now = mk('div', 'wg-now'); now.append(document.createTextNode(team + ' team: '), mk('b', '', s.clue.w + ' ' + s.clue.n));
        clueBox.append(now, mk('div', 'wg-now', s.guesses + (s.guesses === 1 ? ' guess' : ' guesses') + ' left' + (myGuess() ? '. Tap a word.' : '. ' + (local() ? '' : 'The ' + team + ' team is guessing.'))));
      }
    }
    function paintControls(){
      if (s.phase === 'over') return k.buttons([]);
      const list = [];
      if (myGuess() && s.made > 0) list.push({ label: 'End turn', onClick: () => ctx.send({ k: 'pass' }) });
      if (local()) {
        const btns = k.buttons(list.concat([{ label: 'Hold to see the key', on: peek }])), kb = btns[btns.length - 1];
        const down = e => { e.preventDefault(); peek = true; paintBoard(); paintClue(); kb.classList.add('on'); };
        const up = () => { if (!peek) return; peek = false; paintBoard(); kb.classList.remove('on'); };
        kb.onclick = null;
        kb.addEventListener('pointerdown', down);
        ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => kb.addEventListener(t, up));
        kb.addEventListener('contextmenu', e => e.preventDefault());
        return;
      }
      k.buttons(list);
    }
    function paintOver(){
      over.hidden = s.phase !== 'over';
      if (over.hidden) return;
      over.textContent = ''; an.play(over, 'slidein');
      const col = TEAM_COLOR[s.winner];
      const h = mk('h3', '', TEAM[s.winner] + ' team wins'); h.style.color = col;
      over.append(h, mk('p', '', s.why === 'assassin' ? 'The ' + TEAM[1 - s.winner] + ' team turned over the black word.' : 'They found every one of their words.'));
      const b = mk('button', 'kit-btn', 'Look at the board'); b.type = 'button'; b.onclick = () => { over.hidden = true; ctx.sfx('tap'); };
      over.append(b);
    }
    function stats(){
      k.stats([[TEAM[0] + ' left', s.left[0]], [TEAM[1] + ' left', s.left[1]]]);
      const t = TEAM[s.turnTeam];
      k.note(s.phase === 'over' ? '' : ctx.me >= 0 ? (meTeam() === s.turnTeam ? 'Your team: ' : 'Other team: ') + t + (s.phase === 'clue' ? ' is giving a clue' : ' is guessing') : t + (s.phase === 'clue' ? ': clue time' : ': guessing time'));
    }
    function finish(){
      reported = true;
      const total = t => (t === s.start ? s.big : s.big - 1);
      const mineWon = ctx.me >= 0 ? meTeam() === s.winner : null;
      if (mineWon) ctx.save.set('turns', Math.min(ctx.save.get('turns', 99), s.turns[s.winner]));
      ctx.sfx(mineWon === false ? 'lose' : 'win');
      A.ui.report(wrap, {
        title: TEAM[s.winner] + ' team wins',
        sub: s.why === 'assassin' ? 'The other team turned over the black word' : s.turns[s.winner] + ' clues given' + (mineWon ? '. Your fewest: ' + ctx.save.get('turns', s.turns[s.winner]) : ''),
        stats: [0, 1].map(t => [TEAM[t] + ' words found', (total(t) - s.left[t]) + ' of ' + total(t)])
      });
    }

    ctx.onState(next => {
      const prev = s;
      s = next;
      if (prev && prev.turnTeam !== s.turnTeam && s.local) passed = false;
      if (!prev || prev.phase === 'over') passed = false;
      err = s.phase === 'guess' ? '' : err;
      paintTeams(); paintBoard(); ckey = ''; paintClue(); paintControls(); paintOver(); stats();
      if (prev && s.seq !== prev.seq) {
        if (s.rev !== prev.rev) {
          const i = [...s.rev].findIndex((c, j) => c === '1' && prev.rev[j] !== '1'), c = s.key[i], t = prev.turnTeam;
          ctx.sfx(c === 'k' ? 'lose' : (c === 'r' ? 0 : c === 'b' ? 1 : -1) === t ? 'good' : 'bad');
        } else if (s.phase === 'guess' && prev.phase === 'clue') ctx.sfx('deal');
        else if (s.phase === 'clue' && prev.phase === 'guess') ctx.sfx('whoosh');
      }
      prevRev = s.rev; lastTurnTeam = s.turnTeam;
      if (s.phase === 'over' && !reported) finish();
    });
    return { destroy(){ k.destroy(); wrap.remove(); } };
  }

  A.register({
    id: 'word-grid', title: 'Word Grid', tagline: 'Two teams, one secret key, one-word clues', cat: 'party', kind: 'turn', look: 'paper',
    players: { min: 4, max: 8 }, modes: ['local', 'party'],
    how: 'Two teams share a grid of 25 words. Each team has a spymaster who sees which words are theirs and gives a one word clue plus a number. Teammates tap words that fit. Turn over all your words first, and never the black one.',
    colors: ['#76589e', '#2a1a45'],
    options: [
      ...(A.kit ? [A.kit.animOption] : []),
      { id: 'first', label: 'Who goes first', hint: 'The team that goes first has one more word to find', type: 'select', choices: [{ v: 'random', label: 'Random' }, { v: 'red', label: 'Red' }, { v: 'blue', label: 'Blue' }], default: 'random' },
      { id: 'count', label: 'Words per team', hint: 'Fewer words makes a shorter game (starting team count)', type: 'select', choices: [{ v: 7, label: '7' }, { v: 8, label: '8' }, { v: 9, label: '9' }], default: 9 },
      { id: 'extra', label: 'Bonus guess', hint: 'Guessers get one more guess than the clue number', type: 'toggle', default: true },
      { id: 'assassin', label: 'Black word', hint: 'Turning it over loses the game', type: 'toggle', default: true }
    ],
    cover(){
      const pal = ['#c4503e', '#3b6ea8', '#e6dcc2', '#c4503e', '#3b6ea8', '#3b6ea8', '#e6dcc2', '#c4503e', '#1a1a1a', '#e6dcc2', '#c4503e', '#3b6ea8', '#e6dcc2', '#3b6ea8', '#c4503e', '#e6dcc2', '#3b6ea8', '#c4503e', '#e6dcc2', '#3b6ea8', '#c4503e', '#e6dcc2', '#3b6ea8', '#c4503e', '#e6dcc2'];
      return '<svg viewBox="0 0 512 512"><rect width="512" height="512" fill="#faf8f3"/>' + pal.map((c, i) => `<rect x="${56 + (i % 5) * 80}" y="${56 + Math.floor(i / 5) * 80}" width="68" height="68" rx="8" fill="${c}" stroke="#1a1a1a" stroke-width="5"/><rect x="${70 + (i % 5) * 80}" y="${86 + Math.floor(i / 5) * 80}" width="40" height="7" fill="${c === '#e6dcc2' ? '#1a1a1a' : '#fff'}"/>`).join('') + '</svg>';
    },
    init, action, redact, result, mount,
    _: { WORDS, checkClue }
  });
})();
