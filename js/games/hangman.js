/* Hangman: guess the hidden word one letter at a time before the drawing is finished. Six slips and it is over.
   One player: the game picks words. Two or more: players take turns picking a hidden word for the others,
   who guess letters in turn. A right letter keeps your turn.

   Network: only the player who is picking sees the word; everyone else gets the blanks and the letters tried. */
(function(){
  'use strict';
  const A = Arcade;
  if (A.kit && A.kit.paper) A.kit.paper.add('hangman');

  // 10 themes, about 70 words each; every word is plain letters, 4 to 13 of them
  const THEMES = [
    ['Animals', 'elephant giraffe penguin dolphin octopus kangaroo cheetah gorilla hamster rabbit squirrel hedgehog raccoon flamingo peacock pelican parrot sparrow woodpecker hummingbird crocodile alligator iguana chameleon tortoise salamander jellyfish seahorse starfish lobster dragonfly butterfly caterpillar grasshopper ladybug scorpion beaver otter walrus reindeer buffalo antelope leopard panther lemur sloth armadillo anteater platypus koala wombat porcupine badger donkey sheep rooster turkey goose swan eagle falcon vulture ostrich mongoose camel llama zebra bumblebee firefly cockatoo flounder seagull stingray bluebird chipmunk gazelle'],
    ['Food', 'sandwich pancake spaghetti broccoli cucumber pineapple strawberry blueberry raspberry watermelon cantaloupe avocado mushroom cauliflower spinach cabbage lettuce potato tomato pumpkin zucchini celery radish pepper onion garlic noodle burrito taco pizza hamburger sausage omelet waffle muffin cupcake brownie cookie pretzel popcorn pudding custard yogurt cereal oatmeal granola pasta lasagna meatball chicken bagel biscuit cracker sherbet lemonade smoothie milkshake chocolate caramel marshmallow peanut almond walnut cashew coconut mango papaya apricot cherry noodles pretzels pancakes tangerine pomegranate nectarine blackberry cranberry apple'],
    ['Places', 'library museum airport station stadium hospital bakery theater playground aquarium farmhouse lighthouse castle pyramid volcano waterfall island harbor bridge tunnel market village kingdom desert jungle canyon glacier meadow prairie mountain valley beach campsite cabin barn cottage mansion tower fountain garden orchard vineyard factory restaurant pharmacy gallery cinema carnival circus skyscraper downtown suburb neighborhood playhouse lagoon peninsula savanna tundra rainforest archipelago continent country capital border highway crosswalk lakeside seashore marketplace boulevard stagecoach pasture mountainside courtyard fairground'],
    ['Sports and games', 'soccer baseball basketball football hockey tennis volleyball badminton swimming diving rowing archery fencing karate judo wrestling boxing bowling golf skiing snowboard skating cycling running marathon sprinting hurdles gymnastics trampoline surfing sailing kayaking climbing hiking camping fishing skateboard scooter lacrosse cricket rugby softball handball racquet goalie referee umpire coach captain champion trophy medal tournament scoreboard whistle helmet jersey sneakers dribble tackle touchdown penalty offside serve rally dodgeball tetherball baseline bleachers finishing racetrack touchline sidelines kickoff paddle goalpost halftime'],
    ['Nature', 'forest river ocean thunder lightning blizzard tornado hurricane rainbow sunshine moonlight twilight sunrise sunset blossom branch acorn pinecone seaweed coral reef pebble boulder cliff cavern geyser iceberg swamp marsh stream puddle raindrop snowflake icicle frost breeze whirlwind avalanche earthquake eruption magma crystal mineral fossil sandstone granite sapling redwood maple willow cactus orchid tulip daisy sunflower lavender clover fern moss sandstorm snowstorm raincloud woodland shoreline thicket evergreen dewdrop moonbeam rapids'],
    ['Around the house', 'kitchen bedroom bathroom hallway basement attic garage balcony staircase doorway window curtain carpet blanket pillow mattress bookshelf wardrobe dresser cupboard drawer mirror lantern chimney fireplace sofa armchair stool table desk lamp clock toaster blender kettle microwave freezer dishwasher refrigerator vacuum broom bucket sponge towel faucet shower bathtub doorbell mailbox fence doormat hammock rooftop porch patio shed ladder toolbox hammer wrench screwdriver flashlight battery thermostat bookcase doorknob windowsill nightstand pantry closet carport laundry flowerpot'],
    ['School', 'teacher student classroom homework notebook pencil eraser marker crayon scissors ruler backpack lunchbox locker gymnasium cafeteria recess lesson subject science history geography grammar spelling reading writing arithmetic fraction decimal triangle rectangle diameter calendar dictionary encyclopedia atlas diploma graduate principal counselor substitute assignment project experiment microscope chalkboard whiteboard textbook worksheet quiz exam grade report folder binder stapler highlighter protractor compass alphabet sentence paragraph chapter classmate homeroom pencils sharpener teammates semester vocabulary multiply subtract addition'],
    ['Space and science', 'planet galaxy asteroid comet meteor eclipse universe satellite telescope astronaut spaceship rocket orbit gravity weightless nebula supernova constellation crater mercury venus jupiter saturn neptune uranus observatory laboratory chemistry physics biology molecule atom electron proton neutron magnet circuit engine robot computer keyboard internet software thermometer barometer prism lens dinosaur skeleton muscle neuron oxygen carbon hydrogen helium spacewalk moonrise sunspot starlight stardust planetary galactic cosmos solar lunar capsule rover mission'],
    ['Music and art', 'guitar piano violin trumpet clarinet trombone saxophone drums flute harp banjo ukulele xylophone tambourine harmonica melody rhythm chorus concert orchestra conductor singer dancer ballet painter sculptor pottery canvas easel palette portrait sketch cartoon costume stage actor director script comedy mystery fantasy adventure novel poetry author illustrator photograph camera mural collage origami watercolor charcoal pastel statue composer lyrics trumpets drummer pianist cellist guitarist poster sticker mosaic sketchbook paintbrush'],
    ['Jobs and hobbies', 'doctor nurse dentist pilot farmer baker chef firefighter carpenter plumber electrician mechanic engineer scientist architect librarian cashier musician artist writer reporter lawyer judge police detective explorer sailor lifeguard gardener veterinarian pharmacist barber tailor driver mailman builder miner fisherman collecting gardening knitting painting cooking baking drawing dancing singing juggling magician puppeteer inventor mathematician geologist biologist blacksmith shepherd locksmith florist cartoonist animator programmer coastguard']
  ];
  const WORDS = [], THEME_OF = [];
  THEMES.forEach((t, i) => t[1].split(' ').forEach(w => { WORDS.push(w); THEME_OF.push(i); }));
  const MAX_MISS = 6, REVEAL_MS = 6000, REROLLS = 3;
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ---------- rules (run on the host) ---------- */
  const maskOf = (word, guessed) => word.split('').map(c => guessed.includes(c) ? c : '_').join('');
  const lenOk = (s, w) => s.len === 'short' ? w.length <= 6 : s.len === 'long' ? w.length >= 8 : true;
  const freeLetter = s => { if (s.free && s.word) s.guessed = s.word[0]; };
  function offer(s){
    const pool = []; WORDS.forEach((w, i) => { if ((s.theme < 0 || THEME_OF[i] === s.theme) && !s.used.includes(i) && lenOk(s, w)) pool.push(i); });
    if (pool.length < 3) { s.used = []; return offer(s); }
    shuffle(pool);
    const picks = pool.slice(0, 3);
    picks.forEach(i => s.used.push(i));
    s.choices = picks.map(i => WORDS[i]); s.chTheme = picks.map(i => THEME_OF[i]);
  }
  function startRound(s){
    s.guessed = ''; s.miss = 0; s.last = null; s.rerolls = 0; s.end = 0; s.verdict = '';
    if (s.solo) { s.setter = -1; offer(s); s.word = s.choices[0]; s.wTheme = s.chTheme[0]; s.choices = []; s.phase = 'guess'; s.turn = 0; freeLetter(s); }
    else { s.setter = s.turnNo % s.n; s.word = ''; s.phase = 'pick'; s.turn = s.setter; offer(s); }
  }
  function init(players, opts){
    opts = opts || {};
    const n = players.length, solo = n === 1;
    const s = { n, solo, local: players.every(p => /^l\d$/.test(p.id)), rounds: Math.max(1, Math.min(5, +opts.rounds || 2)), words: Math.max(3, Math.min(30, +opts.words || 10)),
      theme: opts.theme == null || opts.theme === 'all' ? -1 : +opts.theme, turnNo: 0, scores: Array(n).fill(0), hist: players.map(() => [0]), gain: Array(n).fill(0),
      maxMiss: [4, 6, 8].includes(+opts.misses) ? +opts.misses : MAX_MISS, len: ['short', 'long'].includes(opts.len) ? opts.len : 'any', free: !!opts.free, showTheme: opts.showTheme !== false,
      used: [], solved: 0, run: 0, top: 0, wins: 0, seq: 0, wTheme: 0 };
    s.total = solo ? s.words : s.rounds * n;
    startRound(s);
    return s;
  }
  const nextGuesser = (s, p) => { let q = p; do { q = (q + 1) % s.n; } while (q === s.setter); return q; };
  function endRound(s, won, who){
    s.phase = 'reveal'; s.verdict = won ? 'solved' : 'hanged';
    const bonus = Array(s.n).fill(0);
    if (won) { if (!s.solo) bonus[who] += 30; s.solved++; s.run++; s.top = Math.max(s.top, s.run); }
    else { if (!s.solo && s.setter >= 0) bonus[s.setter] += 40; s.run = 0; }
    // letters scored during the round were added as they were guessed; these are the round-end bonuses
    s.scores = s.scores.map((v, i) => v + bonus[i]); s.gain = s.gain.map((v, i) => v + bonus[i]);
    s.hist.forEach((h, i) => h.push(s.scores[i]));
    s.end = s.local || s.solo ? 0 : Date.now() + REVEAL_MS;
    s.seq++;
  }
  function action(s, p, a){
    if (!a || s.phase === 'over' || !(p >= 0 && p < s.n)) return null;
    if (a.k === 'pick') {
      if (s.phase !== 'pick' || p !== s.setter || !Number.isInteger(a.i) || !s.choices[a.i]) return null;
      s.word = s.choices[a.i]; s.wTheme = s.chTheme[a.i]; s.choices = []; s.phase = 'guess'; s.turn = nextGuesser(s, s.setter); freeLetter(s); s.seq++;
      return s;
    }
    if (a.k === 'roll') {
      if (s.phase !== 'pick' || p !== s.setter || s.rerolls >= REROLLS) return null;
      s.rerolls++; offer(s); s.seq++;
      return s;
    }
    if (a.k === 'guess') {
      const ch = String(a.ch || '').toLowerCase();
      if (s.phase !== 'guess' || p !== s.turn || !/^[a-z]$/.test(ch) || s.guessed.includes(ch)) return null;
      s.guessed += ch;
      const c = s.word.split('').filter(x => x === ch).length;
      s.last = { p, ch, hit: c }; s.seq++;
      if (c) {
        const pts = 10 * c; s.scores[p] += pts; s.gain[p] += pts;
        if (!s.word.split('').some(x => !s.guessed.includes(x))) endRound(s, true, p);
      } else {
        s.miss++;
        if (s.miss >= s.maxMiss) endRound(s, false, -1);
        else if (!s.solo) s.turn = nextGuesser(s, p);
      }
      return s;
    }
    if (a.k === 'next') {
      if (s.phase !== 'reveal' || (!s.local && !s.solo && Date.now() < s.end - 200)) return null;
      s.turnNo++;
      if (s.turnNo >= s.total) { s.phase = 'over'; s.end = 0; s.seq++; return s; }
      s.gain = Array(s.n).fill(0);
      startRound(s); s.seq++;
      return s;
    }
    return null;
  }
  // bots choose letters by how common they are among the words that still fit; weaker bots guess at random more often
  function fits(s, w){
    if (w.length !== s.word.length) return false;
    for (let i = 0; i < w.length; i++) { const known = s.guessed.includes(s.word[i]); if (known ? w[i] !== s.word[i] : s.guessed.includes(w[i])) return false; }
    return true;
  }
  function ai(s, p, diff){
    diff = Math.max(1, Math.min(5, Math.round(diff) || 3));
    if (s.phase === 'pick' && p === s.setter) return { k: 'pick', i: Math.floor(Math.random() * s.choices.length) };
    if (s.phase === 'reveal') return { k: 'next' };
    if (s.phase !== 'guess' || p !== s.turn) return null;
    const free = 'abcdefghijklmnopqrstuvwxyz'.split('').filter(c => !s.guessed.includes(c));
    if (!free.length) return null;
    if (Math.random() < [.55, .35, .15, .05, 0][diff - 1]) return { k: 'guess', ch: free[Math.floor(Math.random() * free.length)] };
    // a bot only knows part of the word list, so it can be surprised
    const know = [3, 5, 6, 7, 8][diff - 1], cnt = {};
    WORDS.forEach(w => { if ((w.charCodeAt(1) * 31 + w.length * 7 + w.charCodeAt(w.length - 1)) % 10 < know && fits(s, w)) new Set(w.split('')).forEach(c => { if (!s.guessed.includes(c)) cnt[c] = (cnt[c] || 0) + 1; }); });
    const ORDER = 'etaoinsrhldcumfpgwybvkxjqz';
    let best = free.slice().sort((a, b) => (cnt[b] || 0) - (cnt[a] || 0) || ORDER.indexOf(a) - ORDER.indexOf(b));
    if (diff <= 3 && Math.random() < .3) best = best.slice(1);
    return { k: 'guess', ch: best[0] };
  }
  function redact(s, p){
    const o = { n: s.n, solo: s.solo, local: s.local, rounds: s.rounds, total: s.total, turnNo: s.turnNo, setter: s.setter, turn: s.turn, phase: s.phase, theme: s.theme, wTheme: s.wTheme,
      guessed: s.guessed, miss: s.miss, last: s.last, scores: s.scores, gain: s.gain, hist: s.hist, solved: s.solved, run: s.run, top: s.top, verdict: s.verdict, rerolls: s.rerolls, seq: s.seq, len: s.word.length, maxMiss: s.maxMiss, showTheme: s.showTheme };
    const knows = p === s.setter || s.phase === 'reveal' || s.phase === 'over';
    o.word = knows ? s.word : '';
    o.mask = s.word ? maskOf(s.word, s.guessed) : '';
    o.choices = p === s.setter && s.phase === 'pick' ? s.choices : [];
    o.chTheme = o.choices.length ? s.chTheme : [];
    if (s.end) o.left = Math.max(0, s.end - Date.now());
    return o;
  }
  function result(s){
    if (s.phase !== 'over') return null;
    if (s.solo) return { winner: null, draw: false, text: s.solved + ' of ' + s.total + ' words solved', scores: s.scores.slice() };
    const top = Math.max(...s.scores), w = s.scores.map((v, i) => v === top ? i : -1).filter(i => i >= 0);
    return { winner: w.length === 1 ? w[0] : null, draw: w.length > 1, text: w.length > 1 ? 'Tied at ' + top : 'Winning score ' + top, scores: s.scores.slice() };
  }

  /* ---------- view ---------- */
  const SEAT = ['#3b6ea8', '#c4503e', '#4d8a5c', '#76589e', '#d67d2c', '#2f8c88', '#e3b23c', '#1a1a1a'];
  const ROWS = ['qwertyuio', 'pasdfghjk', 'lzxcvbnm'];
  // gallows and figure on a 160 x 190 sheet; each part of the figure is one stroke that draws itself in
  const FIG = ['<circle cx="105" cy="50" r="14"/>', '<path d="M105 64V112"/>', '<path d="M105 76L84 100"/>', '<path d="M105 76L126 100"/>', '<path d="M105 112L87 148"/>', '<path d="M105 112L123 148"/>'];

  A.css(`
.g-hangman [hidden]{display:none!important}
.g-hangman .kit-stage{flex-direction:column;align-items:center;justify-content:flex-start;gap:8px;padding:6px 12px 2px;overflow:hidden}
.g-hangman .hg-top{flex:none;display:flex;align-items:center;justify-content:center;gap:16px;width:100%;max-width:480px;min-height:0}
.g-hangman .hg-fig{flex:none;height:clamp(130px,27vh,210px);aspect-ratio:160/190}
.g-hangman .hg-fig *{fill:none;stroke:var(--ink);stroke-width:5;stroke-linecap:round;stroke-linejoin:round}
.g-hangman .hg-fig.bad *{stroke:var(--red)}
.g-hangman .hg-fig .gal *{stroke-dasharray:1;stroke-dashoffset:1}
.g-hangman .hg-fig .gal.on *{stroke-dashoffset:0;transition:stroke-dashoffset .26s ease-out;transition-delay:var(--d,0s)}
.g-hangman .hg-k.hit,.g-hangman .hg-k.miss{transition:background .18s,color .18s}
.g-hangman .hg-fig .pt *{stroke-dasharray:1;stroke-dashoffset:1;transition:stroke-dashoffset .3s ease-out}
.g-hangman .hg-fig .pt.on *{stroke-dashoffset:0}
.g-hangman .hg-info{display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--mute);min-width:90px}
.g-hangman .hg-info b{font:700 24px Georgia,serif;color:var(--ink)}
.g-hangman .hg-info i{font-style:normal;display:flex;gap:3px;margin-top:3px}
.g-hangman .hg-info i u{width:10px;height:10px;border:1.5px solid var(--ink);border-radius:50%;text-decoration:none}
.g-hangman .hg-info i u.x{background:var(--red);border-color:var(--red)}
.g-hangman .hg-word{flex:none;display:flex;justify-content:center;gap:5px;width:100%;min-height:50px;padding-top:4px}
.g-hangman .hg-l{width:var(--w,32px);height:46px;display:flex;align-items:flex-end;justify-content:center;border-bottom:3px solid var(--ink);font:700 clamp(20px,6.4vw,30px) Georgia,serif;text-transform:uppercase;padding-bottom:2px}
.g-hangman .hg-l.pop{animation:hg-pop .28s ease-out}
.g-hangman .hg-l.lost{color:var(--red)}
@keyframes hg-pop{0%{transform:translateY(8px);opacity:0}100%{transform:none;opacity:1}}
.g-hangman .hg-msg{flex:none;min-height:22px;text-align:center;font-size:14px;color:var(--mute)}
.g-hangman .hg-msg b{color:var(--ink)}
.g-hangman .hg-strip{flex:none;display:flex;flex-wrap:wrap;justify-content:center;gap:6px;max-width:480px}
.g-hangman .hg-p{display:flex;align-items:center;gap:7px;padding:3px 9px;border:1px solid var(--line);border-radius:6px;background:var(--tile);font-size:12px;white-space:nowrap;max-width:150px}
.g-hangman .hg-p span{overflow:hidden;text-overflow:ellipsis}
.g-hangman .hg-p b{font:700 13px Georgia,serif}
.g-hangman .hg-p.turn{border-color:var(--ink);background:#f0ecdf}
.g-hangman .hg-p.set::after{content:"picked";font-size:10px;color:var(--mute);text-transform:uppercase;letter-spacing:.06em}
.g-hangman .hg-kb{flex:none;display:grid;grid-template-columns:repeat(9,1fr);gap:5px;width:100%;max-width:440px;margin-top:auto;padding-bottom:4px}
.g-hangman .hg-k{height:clamp(40px,6.4vh,48px);border:1.5px solid var(--ink);border-radius:6px;background:var(--tile);color:var(--ink);font:700 16px Georgia,serif;text-transform:uppercase;cursor:pointer;padding:0;touch-action:manipulation}
.g-hangman .hg-k:active{background:#f0ecdf}
.g-hangman .hg-k.hit{background:var(--green);color:#fff;border-color:var(--green)}
.g-hangman .hg-k.miss{background:transparent;color:#b5afa1;border-color:var(--line);text-decoration:line-through}
.g-hangman .hg-k:disabled{cursor:default}
.g-hangman .hg-k:disabled:not(.hit):not(.miss){opacity:.4}
.g-hangman .hg-over{position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:20px;background:rgba(250,248,243,.97);text-align:center}
.g-hangman .hg-over h3{margin:0;font:700 26px Georgia,serif}
.g-hangman .hg-over p{margin:0;color:var(--mute);max-width:320px}
.g-hangman .hg-over .kit-btn{min-width:200px}
.g-hangman .hg-over .big{font:700 40px Georgia,serif;letter-spacing:.08em;text-transform:uppercase}
.g-hangman .hg-gains{display:grid;grid-template-columns:1fr auto;gap:2px 18px;font-size:14px;text-align:left}
.g-hangman .hg-ch{display:flex;flex-direction:column;align-items:center;gap:1px;line-height:1.1}
.g-hangman .hg-ch small{font-weight:400;font-size:11px;opacity:.7}`);

  function mount(el, ctx){
    const K = A.kit, wrap = document.createElement('div');
    wrap.className = 'g-hangman'; wrap.style.cssText = 'position:absolute;inset:0'; el.append(wrap);
    const k = K.frame(wrap), an = K.anim(ctx, wrap);
    const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
    const NS = 'http://www.w3.org/2000/svg';
    const top = mk('div', 'hg-top'), figWrap = mk('div'), info = mk('div', 'hg-info'), word = mk('div', 'hg-word'), msg = mk('div', 'hg-msg'), strip = mk('div', 'hg-strip'), kb = mk('div', 'hg-kb'), over = mk('div', 'hg-over');
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 160 190'); svg.setAttribute('class', 'hg-fig'); svg.setAttribute('role', 'img');
    svg.innerHTML = '<g class="gal">' + ['M10 180H110', 'M35 180V12H105', 'M35 42L65 12', 'M105 12V36'].map((d, i) => '<path pathLength="1" style="--d:' + (i * .22) + 's" d="' + d + '"/>').join('') + '</g>' + FIG.map(f => '<g class="pt">' + f.replace(/(<\w+ )/, '$1pathLength="1" ') + '</g>').join('');
    figWrap.append(svg); top.append(figWrap, info);
    const keyBtns = {};
    ROWS.forEach(r => r.split('').forEach(c => { const b = mk('button', 'hg-k', c); b.type = 'button'; b.onclick = () => guess(c); kb.append(b); keyBtns[c] = b; }));
    k.stage.append(top, word, msg, strip, kb, over);
    let s = null, passed = false, deadline = 0, nextAt = 0, askedAt = 0, key = '', reported = false, shownLen = 0, lastGuess = '';
    const solo = () => ctx.players.length === 1, local = () => !!s && s.local;
    const nameOf = p => ctx.players.length === 1 ? 'You' : p === ctx.me ? 'You' : ctx.name(p);
    const myTurn = () => !!s && s.phase === 'guess' && (local() ? true : ctx.me === s.turn);
    const setterMe = () => !!s && s.phase === 'pick' && (local() ? passed : ctx.me === s.setter);

    function guess(c){
      if (!myTurn() || s.guessed.includes(c)) return;
      ctx.sfx('tap'); ctx.send({ k: 'guess', ch: c });
    }
    let galKey = -1;
    function paintFig(){
      const gal = svg.children[0];
      if (galKey !== s.turnNo) {
        galKey = s.turnNo; gal.classList.remove('on'); void gal.getBoundingClientRect();
        gal.querySelectorAll('path').forEach((pp, i) => pp.style.setProperty('--d', an.rm ? '0s' : (i * .22) + 's'));
        gal.classList.add('on');
      }
      [...svg.children].slice(1).forEach((g, i) => g.classList.toggle('on', i < (s.miss >= (s.maxMiss || MAX_MISS) ? 6 : Math.floor(s.miss * 6 / (s.maxMiss || MAX_MISS)))));
      svg.classList.toggle('bad', s.verdict === 'hanged');
      svg.setAttribute('aria-label', s.miss + ' of ' + (s.maxMiss || MAX_MISS) + ' wrong');
    }
    function paintInfo(){
      info.textContent = '';
      const dots = mk('i');
      for (let i = 0; i < (s.maxMiss || MAX_MISS); i++) dots.append(mk('u', i < s.miss ? 'x' : ''));
      const theme = s.word && s.phase !== 'pick' && (s.showTheme !== false || s.phase === 'reveal' || s.phase === 'over') ? THEMES[s.wTheme][0] : '';
      info.append(mk('span', '', 'Theme'), mk('b', '', theme || '...'), mk('span', '', s.len ? s.len + ' letters' : ''), dots);
    }
    function paintWord(){
      const shown = s.phase === 'reveal' || s.phase === 'over' ? s.word : s.mask;
      const letters = shown || '';
      const w = Math.max(18, Math.min(32, Math.floor((k.stage.clientWidth - 24 - 5 * (letters.length - 1)) / Math.max(1, letters.length))));
      word.style.setProperty('--w', w + 'px');
      const fresh = s.last && s.last.hit ? s.last.ch : '';
      word.textContent = '';
      letters.split('').forEach((c, i) => {
        const open = c !== '_', lost = (s.phase === 'reveal') && !s.guessed.includes(c) && c !== '_' && s.verdict === 'hanged';
        const cell = mk('div', 'hg-l' + (lost ? ' lost' : '') + (open && c === fresh && s.seq !== shownLen ? ' pop' : ''), open ? c : '');
        word.append(cell);
      });
      shownLen = s.seq;
    }
    function paintKeys(){
      const can = myTurn();
      Object.keys(keyBtns).forEach(c => {
        const used = s.guessed.includes(c), hit = used && s.word && s.word.includes(c), b = keyBtns[c];
        // guessers do not know the word, so a letter is marked right when it appears in the blanks
        const inMask = used && s.mask.includes(c);
        b.className = 'hg-k' + (used ? (inMask ? ' hit' : ' miss') : '');
        b.disabled = used || !can;
      });
    }
    function paintStrip(){
      strip.textContent = '';
      strip.hidden = solo();
      if (solo()) return;
      for (let p = 0; p < s.n; p++) {
        const c = mk('div', 'hg-p' + (s.phase === 'guess' && p === s.turn ? ' turn' : '') + (p === s.setter ? ' set' : ''));
        c.append(mk('span', '', nameOf(p)), mk('b', '', String(s.scores[p])));
        strip.append(c);
      }
    }
    function paintMsg(){
      msg.textContent = '';
      if (s.phase === 'guess') {
        if (solo()) msg.append(document.createTextNode(s.run > 1 ? 'Words in a row: ' + s.run : 'Pick a letter'));
        else if (local()) msg.append(mk('b', '', ctx.name(s.turn)), document.createTextNode(', pick a letter'));
        else if (ctx.me === s.turn) msg.append(mk('b', '', 'Your turn'), document.createTextNode('. A right letter keeps it'));
        else msg.append(document.createTextNode(ctx.name(s.turn) + ' is guessing'));
        if (s.last && s.last.ch && !solo()) msg.append(document.createTextNode('.  ' + nameOf(s.last.p) + ' tried ' + s.last.ch.toUpperCase() + (s.last.hit ? ': ' + s.last.hit + ' in the word' : ': not in the word')));
      }
    }
    function btn(label, cls, fn){ const b = mk('button', cls, label); b.type = 'button'; b.onclick = () => { ctx.sfx('tap'); fn(); }; return b; }
    function paintOver(){
      const id = [s.turnNo, s.phase, passed, s.choices ? s.choices.join() : '', s.rerolls].join('|');
      if (id === key) return;
      key = id; over.textContent = '';
      over.hidden = true; an.play(over, 'slidein');
      if (s.phase === 'pick') {
        over.hidden = false;
        if (local() && !passed) {
          over.append(mk('h3', '', 'Pass to ' + ctx.name(s.setter)), mk('p', '', 'Only ' + ctx.name(s.setter) + ' looks at the next screen.'), btn('I am ' + ctx.name(s.setter), 'kit-btn primary', () => { passed = true; key = ''; paintOver(); }));
        } else if (setterMe()) {
          over.append(mk('h3', '', 'Pick a word for the others'), mk('p', '', 'Everyone else sees only blanks and the theme.'));
          s.choices.forEach((w, i) => { const b = btn('', 'kit-btn', () => { passed = false; ctx.sfx('place'); ctx.send({ k: 'pick', i }); }); const t = mk('span', 'hg-ch'); t.append(document.createTextNode(w), mk('small', '', THEMES[s.chTheme[i]][0])); b.append(t); over.append(b); });
          if (s.rerolls < REROLLS) over.append(btn('Show other words (' + (REROLLS - s.rerolls) + ' left)', 'kit-btn', () => ctx.send({ k: 'roll' })));
        } else over.append(mk('h3', '', ctx.name(s.setter) + ' is picking a word'), mk('p', '', 'Get ready to guess.'));
      } else if (s.phase === 'reveal') {
        over.hidden = false;
        over.append(mk('p', '', s.verdict === 'solved' ? 'Solved. The word was' : 'Out of guesses. The word was'), mk('div', 'big', s.word));
        const g = mk('div', 'hg-gains');
        s.gain.forEach((v, p) => { if (v) { g.append(mk('span', '', nameOf(p) + (p === s.setter && s.verdict === 'hanged' ? ' (picked it)' : '')), mk('b', '', '+' + v)); } });
        if (g.firstChild) over.append(g);
        const last = s.turnNo + 1 >= s.total;
        over.append(btn(last ? 'Final scores' : 'Next word', 'kit-btn primary', () => ctx.send({ k: 'next' })));
      }
    }
    function stats(){
      const me = ctx.me >= 0 ? ctx.me : null;
      if (solo()) k.stats([['Solved', s.solved], ['Streak', s.run], ['Word', Math.min(s.total, s.turnNo + 1) + '/' + s.total]]);
      else k.stats([[me != null ? 'Score' : 'Leader', me != null ? s.scores[me] : Math.max(...s.scores)], ['Round', Math.min(s.total, s.turnNo + 1) + '/' + s.total]]);
    }
    function tickClock(){
      if (!s || !nextAt) return;
      const now = performance.now();
      if (now >= nextAt + (ctx.me > 0 ? 900 + ctx.me * 200 : 0) && now - askedAt > 900) { askedAt = now; ctx.send({ k: 'next' }); }
    }

    ctx.onState(next => {
      const prev = s;
      s = next;
      // on one device the state arrives whole (nothing is redacted), so work out the blanks here
      if (s.mask == null) { s.mask = s.word ? maskOf(s.word, s.guessed) : ''; s.len = s.word.length; }
      const now = performance.now();
      const left = s.left != null ? s.left : null;
      nextAt = s.phase === 'reveal' && left != null && !s.local && !solo() ? now + left + 80 : 0;
      if (prev && (s.turnNo !== prev.turnNo)) passed = false;
      paintFig(); paintInfo(); paintWord(); paintKeys(); paintStrip(); paintMsg(); paintOver(); stats();
      k.buttons([]);
      if (prev && s.seq !== prev.seq) {
        if (s.last && (!prev.last || s.guessed !== prev.guessed)) { ctx.sfx(s.last.hit ? 'good' : 'bad'); if (!s.last.hit) an.play(figWrap, 'nudge'); else an.play(keyBtns[s.last.ch], 'pulse'); }
        if (s.phase === 'reveal' && prev.phase !== 'reveal') setTimeout(() => ctx.sfx(s.verdict === 'solved' ? 'win' : 'lose'), 250);
        if (s.phase === 'guess' && prev.phase === 'pick') ctx.sfx('deal');
      }
      if (s.phase === 'over' && !reported) finish();
      tickClock();
    });
    function finish(){
      reported = true;
      if (solo()) { ctx.save.set('best', Math.max(s.solved, ctx.save.get('best', 0))); ctx.save.set('streak', Math.max(s.top, ctx.save.get('streak', 0))); }
      A.ui.report(wrap, {
        title: solo() ? s.solved + ' of ' + s.total + ' solved' : 'Final scores',
        sub: solo() ? 'Longest run ' + s.top + '. Best ' + ctx.save.get('best', 0) + ' solved in one game' : '',
        series: s.hist.map((d, p) => ({ name: nameOf(p), color: SEAT[p % 8], data: d })),
        xLabel: 'Word', yLabel: 'Score',
        stats: solo() ? [['Solved', s.solved], ['Longest run', s.top]] : s.scores.map((v, p) => [nameOf(p), v])
      });
    }
    const unkey = K.keys((key2, down) => {
      if (!down || !s) return;
      if (/^[a-z]$/.test(key2)) guess(key2);
      else if (key2 === 'Enter' && s.phase === 'reveal') ctx.send({ k: 'next' });
    });
    const timer = setInterval(tickClock, 150);
    return { destroy(){ clearInterval(timer); unkey(); k.destroy(); wrap.remove(); } };
  }

  A.register({
    id: 'hangman', title: 'Hangman', tagline: 'Guess the word before the drawing ends', cat: 'party', kind: 'turn', look: 'paper',
    players: { min: 1, max: 8 }, modes: ['ai', 'local', 'party'],
    how: 'Guess letters to fill in the hidden word; six wrong letters finish the drawing. Alone, the game picks the words. With friends, each player takes a turn picking a secret word and the others guess in turn: a right letter keeps your turn and scores 10 for each time it appears.',
    colors: ['#8a5a36', '#3a2310'],
    options: [
      ...(A.kit ? [A.kit.animOption] : []),
      { id: 'theme', label: 'Theme', type: 'select', choices: [{ v: 'all', label: 'Every theme' }].concat(THEMES.map((t, i) => ({ v: i, label: t[0] }))), default: 'all' },
      { id: 'rounds', label: 'Rounds', hint: 'Everyone picks once per round', type: 'select', choices: [{ v: 1, label: '1' }, { v: 2, label: '2' }, { v: 3, label: '3' }, { v: 5, label: '5' }], default: 2 },
      { id: 'misses', label: 'Wrong letters allowed', hint: 'Fewer is harder', type: 'select', choices: [{ v: 4, label: '4' }, { v: 6, label: '6' }, { v: 8, label: '8' }], default: 6 },
      { id: 'len', label: 'Word length', hint: 'Short is up to 6 letters, long is 8 or more', type: 'select', choices: [{ v: 'any', label: 'Any' }, { v: 'short', label: 'Short' }, { v: 'long', label: 'Long' }], default: 'any' },
      { id: 'showTheme', label: 'Show the theme', hint: 'Tell guessers which theme the word is from', type: 'toggle', default: true },
      { id: 'free', label: 'Free first letter', hint: 'The first letter starts revealed', type: 'toggle', default: false },
      { id: 'words', label: 'Words when playing alone', type: 'select', choices: [{ v: 5, label: '5' }, { v: 10, label: '10' }, { v: 20, label: '20' }], default: 10 }
    ],
    cover(){
      return '<svg viewBox="0 0 512 512"><rect width="512" height="512" fill="#faf8f3"/><g fill="none" stroke="#1a1a1a" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"><path d="M96 440H280M150 440V70H340M150 140L220 70M340 70V120"/>' +
        '<circle cx="340" cy="160" r="40"/><path d="M340 200V300M340 230L290 280M340 230L390 280"/></g>' +
        ['T', 'R', 'E', 'E'].map((c, i) => `<rect x="${290 + (i % 2) * 0}" y="0" width="0" height="0"/>`).join('') +
        [0, 1, 2, 3].map(i => `<rect x="${108 + i * 90}" y="460" width="70" height="8" fill="#1a1a1a"/>`).join('') + '</svg>';
    },
    init, action, redact, ai, result, mount,
    _: { THEMES, WORDS, maskOf, fits }
  });
})();
