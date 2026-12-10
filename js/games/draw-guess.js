/* Draw and Guess: one player draws a secret word, everyone else guesses it. 2 to 8 players.
   Online: guesses are typed. One device: pass it to the artist, the others shout, the artist taps who got it.

   Network: the whole drawing stays on the host. Each update carries only the newest few stroke batches
   (a batch is [newStroke, color, size, x, y, ...] on a 1000 x 1000 sheet); a device that missed some asks
   for them with {k:'sync'}. The secret word is removed for anyone who must not see it. */
(function(){
  'use strict';
  const A = Arcade;

  const WORDS = ('cat,dog,fish,bird,cow,pig,horse,sheep,goat,duck,chicken,rabbit,mouse,frog,snake,turtle,lion,tiger,bear,elephant,giraffe,zebra,monkey,panda,koala,kangaroo,penguin,owl,eagle,parrot,flamingo,swan,peacock,shark,whale,dolphin,octopus,crab,lobster,jellyfish,starfish,snail,worm,ant,bee,butterfly,spider,ladybug,caterpillar,dragonfly,' +
    'bat,fox,wolf,deer,moose,camel,hippo,rhino,crocodile,lizard,dinosaur,unicorn,dragon,hedgehog,squirrel,raccoon,skunk,otter,seal,walrus,hamster,puppy,kitten,' +
    'apple,banana,orange,grapes,strawberry,watermelon,pineapple,cherry,lemon,peach,pear,carrot,corn,potato,tomato,onion,broccoli,mushroom,pumpkin,pepper,bread,cheese,egg,bacon,pizza,hamburger,hot dog,taco,sandwich,spaghetti,soup,salad,popcorn,pretzel,cookie,cake,cupcake,donut,ice cream,lollipop,candy cane,chocolate,pancake,waffle,honey,milk,juice,coffee,sushi,french fries,' +
    'house,castle,tent,igloo,barn,lighthouse,windmill,bridge,tower,pyramid,church,school,hospital,hotel,museum,library,farm,zoo,park,playground,garden,beach,island,volcano,mountain,river,waterfall,lake,ocean,desert,forest,cave,road,tunnel,skyscraper,cabin,treehouse,doghouse,birdhouse,fountain,' +
    'sun,moon,star,cloud,rain,snow,lightning,rainbow,tornado,wind,fire,tree,flower,leaf,grass,cactus,palm tree,rose,sunflower,tulip,acorn,pine cone,rock,shell,snowflake,snowman,puddle,iceberg,comet,planet,' +
    'car,bus,truck,train,airplane,helicopter,boat,ship,submarine,rocket,bicycle,motorcycle,scooter,skateboard,tractor,ambulance,fire truck,police car,taxi,canoe,sailboat,hot air balloon,parachute,sled,wagon,golf cart,race car,monster truck,spaceship,ferry,' +
    'chair,table,bed,couch,lamp,clock,mirror,window,door,stairs,ladder,bathtub,toilet,sink,shower,fridge,oven,microwave,toaster,blender,television,computer,keyboard,phone,camera,radio,headphones,flashlight,candle,light bulb,fan,vacuum,broom,mop,bucket,sponge,soap,toothbrush,toothpaste,comb,towel,pillow,blanket,curtain,rug,shelf,drawer,mailbox,trash can,chimney,' +
    'cup,mug,plate,bowl,fork,spoon,knife,pot,pan,kettle,bottle,jar,straw,napkin,lunch box,' +
    'hammer,saw,screwdriver,wrench,drill,nail,screw,axe,shovel,rake,wheelbarrow,paintbrush,scissors,glue,tape,stapler,ruler,pencil,pen,crayon,marker,eraser,notebook,book,backpack,envelope,stamp,map,compass,magnet,magnifying glass,telescope,microscope,thermometer,hourglass,battery,plug,key,lock,rope,' +
    'hat,cap,crown,helmet,glasses,sunglasses,shirt,pants,shorts,dress,skirt,jacket,sweater,scarf,gloves,mittens,socks,shoes,boots,sandals,belt,tie,bow tie,watch,ring,necklace,earrings,umbrella,purse,wallet,pajamas,swimsuit,mask,cape,' +
    'ball,soccer ball,basketball,baseball,football,tennis racket,golf club,bowling pin,hockey stick,surfboard,skis,ice skates,roller skates,kite,yo-yo,robot,teddy bear,doll,puzzle,dice,chess,balloon,present,trophy,medal,flag,drum,guitar,piano,violin,trumpet,flute,whistle,bell,microphone,swing,slide,seesaw,sandbox,trampoline,' +
    'eye,ear,nose,mouth,tooth,tongue,hand,foot,finger,thumb,arm,leg,knee,elbow,hair,beard,mustache,brain,heart,bone,skeleton,footprint,fingerprint,' +
    'king,queen,princess,knight,pirate,cowboy,astronaut,firefighter,police officer,doctor,nurse,teacher,chef,farmer,clown,wizard,witch,ghost,mermaid,ninja,superhero,alien,vampire,mummy,zombie,angel,fairy,giant,baby,scarecrow,' +
    'running,jumping,swimming,sleeping,eating,dancing,singing,reading,writing,fishing,camping,skiing,surfing,climbing,crying,laughing,sneezing,yawning,waving,clapping,juggling,painting,cooking,digging,flying,' +
    'treasure,anchor,sword,shield,bow and arrow,target,magic wand,potion,spider web,pumpkin pie,birthday,fireworks,campfire,traffic light,stop sign,parking meter,fire hydrant,bench,fence,gate,well,nest,beehive,aquarium,cage,leash,collar,saddle,horseshoe,ski lift,roller coaster,ferris wheel,carousel,escalator,elevator,calendar,newspaper,money,piggy bank,shopping cart').split(',');

  const COLORS = ['#1a1a1a', '#c4503e', '#d67d2c', '#e3b23c', '#4d8a5c', '#3b6ea8', '#76589e', '#8a5a36', '#ffffff'];
  const SIZES = [8, 18, 50];
  const ERASER = 8, PICK_MS = 15000, SHOW_MS = 6000, MAX_OPS = 1600, MAX_PTS = 40;

  /* ---------- rules (run on the host) ---------- */
  const norm = t => String(t || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(a|an|the) /, '');
  const squash = t => norm(t).replace(/ /g, '');
  function oneOff(a, b){
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
    return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
  }
  // 'got' | 'close' | 'no'
  function judge(guess, word){
    const g = squash(guess), w = squash(word);
    if (!g) return 'no';
    if (g === w || (' ' + norm(guess) + ' ').includes(' ' + norm(word) + ' ')) return 'got';
    if (w.length >= 3 && g.includes(w)) return 'close';
    if (g.length >= 4 && w.includes(g)) return 'close';
    return w.length >= 4 && oneOff(g, w) ? 'close' : 'no';
  }
  const maskOf = (word, shown) => word.split('').map((c, i) => c === ' ' || c === '-' ? c : shown.includes(i) ? c : '_').join('');

  function offer(s){
    const picks = [];
    while (picks.length < 3) {
      const i = Math.floor(Math.random() * WORDS.length);
      if (!s.used.includes(i) && !picks.includes(i)) picks.push(i);
    }
    picks.forEach(i => s.used.push(i));
    if (s.used.length > WORDS.length - 20) s.used = [];
    return picks.map(i => WORDS[i]);
  }
  function startTurn(s){
    s.turn = s.turnNo % s.n; s.round = Math.floor(s.turnNo / s.n) + 1;
    s.phase = 'pick'; s.word = ''; s.shown = []; s.ink = []; s.feed = []; s.sync = null;
    s.got = Array(s.n).fill(false); s.gain = Array(s.n).fill(0);
    s.choices = offer(s);
    s.end = s.local ? 0 : Date.now() + PICK_MS;
  }
  function startDraw(s, i){
    s.word = s.choices[i]; s.phase = 'draw'; s.choices = []; s.end = Date.now() + s.time * 1000;
  }
  function endTurn(s){
    s.phase = 'reveal'; s.end = s.local ? 0 : Date.now() + SHOW_MS;
    s.hist.forEach((h, p) => h.push(s.scores[p]));
  }
  function nextTurn(s){
    s.turnNo++;
    if (s.turnNo >= s.rounds * s.n) { s.phase = 'over'; s.end = 0; return; }
    startTurn(s);
  }
  function award(s, p){
    const share = Math.max(0, Math.min(1, (s.end - Date.now()) / (s.time * 1000)));
    const pts = 100 + Math.round(share * 20) * 10;
    s.got[p] = true; s.gain[p] += pts; s.scores[p] += pts;
    s.gain[s.turn] += 60; s.scores[s.turn] += 60;
  }
  // when the next letter is given away, in ms before the end
  function nextHint(s){
    const letters = s.word.replace(/[^a-z]/g, '').length, plan = letters >= 7 ? [.5, .3, .15] : letters >= 5 ? [.45, .2] : letters >= 4 ? [.3] : [];
    if (s.noHint) return null;
    return s.shown.length < plan.length ? plan[s.shown.length] * s.time * 1000 : null;
  }

  function init(players, opts){
    const s = { n: players.length, local: players.every(p => /^l\d$/.test(p.id)), rounds: Math.max(1, Math.min(5, (opts && +opts.rounds) || 3)),
      time: (opts && +opts.time) || 80, noHint: !!(opts && opts.hints === false), turnNo: 0, turn: 0, scores: players.map(() => 0), hist: players.map(() => [0]), used: [], fid: 0 };
    startTurn(s);
    return s;
  }
  const int = (v, max) => Math.max(0, Math.min(max, Math.round(+v) || 0));
  function action(s, p, a){
    if (!a || s.phase === 'over' || !(p >= 0 && p < s.n)) return null;
    const drawer = p === s.turn, now = Date.now();
    if (a.k === 'sync') {
      if (!(a.from >= 0 && a.from < s.ink.length)) return null;
      s.sync = { p, from: int(a.from, MAX_OPS) };
      return s;
    }
    s.sync = null;
    if (a.k === 'pick') {
      if (!drawer || s.phase !== 'pick' || !s.choices[a.i]) return null;
      startDraw(s, a.i);
      return s;
    }
    if (a.k === 'ink') {
      const op = a.op;
      if (!drawer || s.phase !== 'draw' || !Array.isArray(op) || s.ink.length >= MAX_OPS) return null;
      if (op[0] === 2 || op[0] === 3) { s.ink.push([op[0]]); return s; }
      if ((op[0] !== 0 && op[0] !== 1) || op.length < 5 || op.length > 3 + MAX_PTS * 2 || op.length % 2 === 0) return null;
      s.ink.push([op[0], int(op[1], ERASER), int(op[2], 2)].concat(op.slice(3).map(v => int(v, 999))));
      return s;
    }
    if (a.k === 'guess') {
      if (s.local || drawer || s.phase !== 'draw' || s.got[p]) return null;
      const text = String(a.text || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 30);
      if (!text) return null;
      const v = judge(text, s.word);
      s.feed.push({ id: ++s.fid, p, k: v === 'got' ? 'got' : v === 'close' ? 'close' : 'say', t: v === 'got' ? '' : text });
      if (s.feed.length > 8) s.feed.shift();
      if (v === 'got') {
        award(s, p);
        if (s.got.every((g, i) => g || i === s.turn)) endTurn(s);
      }
      return s;
    }
    if (a.k === 'got') {          // one device: the artist says who guessed it
      if (!s.local || !drawer || s.phase !== 'draw') return null;
      if (a.who >= 0) { if (!(a.who < s.n) || a.who === s.turn) return null; award(s, a.who | 0); }
      endTurn(s);
      return s;
    }
    if (a.k === 'next') {
      if (!s.local || s.phase !== 'reveal') return null;
      nextTurn(s);
      return s;
    }
    if (a.k === 'time') {
      if (!s.end) return null;
      const left = s.end - now;
      if (s.phase === 'draw') {
        const h = nextHint(s);
        if (left <= 250) { endTurn(s); return s; }
        if (h != null && left <= h + 250) {
          const hidden = s.word.split('').map((c, i) => /[a-z]/.test(c) && !s.shown.includes(i) ? i : -1).filter(i => i >= 0);
          s.shown.push(hidden[Math.floor(Math.random() * hidden.length)]);
          return s;
        }
        return null;
      }
      if (left > 250) return null;
      if (s.phase === 'pick') startDraw(s, Math.floor(Math.random() * 3)); else nextTurn(s);
      return s;
    }
    return null;
  }
  function redact(s, p){
    const o = { n: s.n, local: s.local, rounds: s.rounds, round: s.round, time: s.time, turn: s.turn, turnNo: s.turnNo, phase: s.phase,
      scores: s.scores, got: s.got, gain: s.gain };
    const knows = p === s.turn || s.got[p] || s.phase === 'reveal' || s.phase === 'over';
    o.word = knows ? s.word : '';
    o.mask = maskOf(s.word, s.shown);
    o.choices = p === s.turn ? s.choices : [];
    o.feed = s.feed.filter(f => f.k !== 'close' || f.p === p);
    if (s.end) {
      o.left = Math.max(0, s.end - Date.now());
      const h = s.phase === 'draw' ? nextHint(s) : null;
      o.next = h != null ? Math.max(0, o.left - h) : o.left;
    }
    if (s.phase === 'over') o.hist = s.hist;
    const n = s.ink.length;
    let from = Math.max(0, n - 4), to = n;
    if (s.sync && s.sync.p === p) {
      from = s.sync.from; to = from;
      for (let size = 0; to < n && size < 6000; to++) size += s.ink[to].length * 4;
    }
    o.inkN = n; o.inkFrom = from; o.ink = s.ink.slice(from, to);
    return o;
  }
  function result(s){
    if (s.phase !== 'over') return null;
    const top = Math.max(...s.scores), w = s.scores.map((v, i) => v === top ? i : -1).filter(i => i >= 0);
    return { winner: w.length === 1 ? w[0] : null, draw: w.length > 1, text: w.length > 1 ? 'Tied at ' + top : 'Winning score ' + top, scores: s.scores.slice() };
  }

  /* ---------- view ---------- */
  A.css(`
.g-draw-guess .kit-stage{padding:0;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto;grid-template-areas:'top' 'board' 'side';justify-content:stretch;align-content:stretch;align-items:stretch;justify-items:stretch}
.g-draw-guess .dg-top{grid-area:top;min-width:0;border-bottom:1px solid var(--line)}
.g-draw-guess .dg-head{display:flex;align-items:center;gap:12px;padding:8px 12px 4px;min-height:48px}
.g-draw-guess .dg-time{flex:none;width:48px;font:700 26px Georgia,serif;font-variant-numeric:tabular-nums}
.g-draw-guess .dg-time.low{color:var(--red)}
.g-draw-guess .dg-word{flex:1;min-width:0;text-align:center;font:700 24px/1.2 Georgia,serif;overflow-wrap:anywhere}
.g-draw-guess .dg-word.blanks{font-family:ui-monospace,Consolas,monospace;letter-spacing:.22em;white-space:pre-wrap}
.g-draw-guess .dg-word small{display:block;font:12px system-ui;color:var(--mute);letter-spacing:0}
.g-draw-guess .dg-round{flex:none;width:48px;text-align:right;font-size:12px;color:var(--mute)}
.g-draw-guess .dg-players{display:flex;gap:6px;overflow-x:auto;padding:2px 12px 8px;scrollbar-width:none}
.g-draw-guess .dg-p{flex:1 0 auto;display:flex;align-items:center;justify-content:center;gap:6px;padding:3px 9px;border:1px solid var(--line);border-radius:6px;background:var(--tile);font-size:12px;white-space:nowrap;max-width:150px}
.g-draw-guess .dg-p span{overflow:hidden;text-overflow:ellipsis;max-width:80px}
.g-draw-guess .dg-p b{font:700 14px Georgia,serif;font-variant-numeric:tabular-nums}
.g-draw-guess .dg-p.drawer{border-color:var(--ink);border-width:2px;padding:2px 8px}
.g-draw-guess .dg-p.got{background:var(--green);border-color:var(--green);color:#fff}
.g-draw-guess .dg-board{grid-area:board;position:relative;min-height:0;min-width:0;display:flex;align-items:center;justify-content:center;padding:8px}
.g-draw-guess .dg-board canvas{background:#fff;outline:1.5px solid var(--ink);border-radius:2px;touch-action:none}
.g-draw-guess .dg-board canvas.mine{cursor:crosshair}
.g-draw-guess .dg-over{position:absolute;inset:8px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:12px;background:rgba(250,248,243,.97);text-align:center;overflow:auto;animation:dg-in .16s ease-out}
@keyframes dg-in{from{opacity:0;transform:scale(.97)}}
.g-draw-guess .dg-over[hidden],.g-draw-guess [hidden]{display:none!important}
.g-draw-guess .dg-over h3{margin:0;font:700 26px/1.15 Georgia,serif}
.g-draw-guess .dg-over p{margin:0;color:var(--mute)}
.g-draw-guess .dg-choice{min-width:200px;min-height:48px;font:700 19px Georgia,serif;border-radius:8px}
.g-draw-guess .dg-gains{display:grid;grid-template-columns:auto auto;gap:3px 18px;text-align:left}
.g-draw-guess .dg-gains b{text-align:right;font-family:Georgia,serif}
.g-draw-guess .dg-side{grid-area:side;min-width:0;display:flex;flex-direction:column;gap:8px;padding:0 10px calc(10px + env(safe-area-inset-bottom))}
.g-draw-guess .dg-feed{height:78px;display:flex;flex-direction:column;justify-content:flex-end;overflow:hidden;font-size:14px;line-height:1.35}
.g-draw-guess .dg-line{flex:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;animation:dg-in .14s}
.g-draw-guess .dg-line b{margin-right:6px}
.g-draw-guess .dg-line.got{color:var(--green);font-weight:700}
.g-draw-guess .dg-line.close{color:var(--orange)}
.g-draw-guess form{display:flex;gap:8px}
.g-draw-guess input{flex:1;min-width:0;height:44px;padding:0 12px;border:1.5px solid var(--ink);border-radius:8px;background:#fff;color:var(--ink);font:16px system-ui;user-select:text;-webkit-user-select:text}
.g-draw-guess input:disabled{border-color:var(--line);background:transparent}
.g-draw-guess .dg-tools{display:flex;flex-direction:column;gap:8px;align-items:center}
.g-draw-guess .dg-row{display:flex;gap:6px;justify-content:center;flex-wrap:wrap;width:100%}
.g-draw-guess .dg-sw{flex:1;min-width:0;max-width:40px;aspect-ratio:1;align-self:center;border-radius:50%;border:1.5px solid var(--ink);padding:0;cursor:pointer;transition:transform .1s}
.g-draw-guess .dg-sw.on{box-shadow:0 0 0 2px var(--paper),0 0 0 4.5px var(--ink)}
.g-draw-guess .dg-t{min-width:44px;height:44px;display:flex;align-items:center;justify-content:center;border:1.5px solid var(--line);border-radius:8px;background:var(--tile);color:var(--ink);font:600 13px system-ui;padding:0 10px;cursor:pointer}
.g-draw-guess .dg-t.on{border-color:var(--ink);background:var(--ink);color:var(--paper)}
.g-draw-guess .dg-t i{display:block;border-radius:50%;background:currentColor}
.g-draw-guess .dg-who{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;align-items:center}
.g-draw-guess .dg-who>span{width:100%;text-align:center;font-size:13px;color:var(--mute)}
@media(min-width:760px) and (min-aspect-ratio:1/1){
  .g-draw-guess .kit-stage{grid-template-columns:minmax(0,1fr) 360px;grid-template-rows:auto minmax(0,1fr);grid-template-areas:'top top' 'board side'}
  .g-draw-guess .dg-side{justify-content:flex-end;border-left:1px solid var(--line);padding:10px 14px 14px}
  .g-draw-guess .dg-feed{flex:1;height:auto;min-height:0}
}`);

  function mount(el, ctx){
    const K = A.kit, wrap = document.createElement('div');
    wrap.className = 'g-draw-guess'; wrap.style.cssText = 'position:absolute;inset:0'; el.append(wrap);
    const k = K.frame(wrap);
    const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
    const btn = (cls, text, fn) => { const b = mk('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };
    const local = ctx.me < 0;

    const top = mk('div', 'dg-top'), head = mk('div', 'dg-head'), time = mk('div', 'dg-time'), word = mk('div', 'dg-word'), round = mk('div', 'dg-round');
    head.append(time, word, round);
    const strip = mk('div', 'dg-players');
    top.append(head, strip);
    const holder = mk('div', 'dg-board'), over = mk('div', 'dg-over');
    const side = mk('div', 'dg-side'), feed = mk('div', 'dg-feed'), form = mk('form'), input = mk('input'), send = mk('button', 'kit-btn primary', 'Guess');
    input.maxLength = 30; input.autocomplete = 'off'; input.spellcheck = false; input.setAttribute('autocapitalize', 'off'); input.enterKeyHint = 'send';
    input.setAttribute('aria-label', 'Your guess'); send.type = 'submit';
    form.append(input, send);
    const tools = mk('div', 'dg-tools'), who = mk('div', 'dg-who');
    side.append(feed, form, tools, who);
    k.stage.append(top, holder, side);

    let s = null, strokes = [], have = 0, turnNo = -1, color = 0, size = 1, pen = null, flushT = 0, deadline = 0, nextAt = 0, askedAt = 0, syncAt = 0;
    let frame = 0, passed = false, peek = false, seenFeed = 0, overKey = '', toolsKey = '', whoKey = '', reported = false, lastSec = -1;

    const board = K.canvas(holder, paint, 1);
    const cv = board.el;
    holder.append(over);

    const drawing = () => !!s && s.phase === 'draw' && (local || s.turn === ctx.me);
    const nameOf = p => p === ctx.me ? 'You' : ctx.name(p);

    /* ----- the sheet ----- */
    function line(g, w, st){
      const u = w / 1000, p = st.p;
      g.strokeStyle = COLORS[st.c]; g.fillStyle = COLORS[st.c]; g.lineWidth = Math.max(1, SIZES[st.w] * u); g.lineCap = g.lineJoin = 'round';
      if (p.length === 2) { g.beginPath(); g.arc(p[0] * u, p[1] * u, g.lineWidth / 2, 0, 7); g.fill(); return; }
      // curves through the middle of each step, so finger drawings look smooth
      g.beginPath(); g.moveTo(p[0] * u, p[1] * u);
      for (let i = 2; i < p.length - 2; i += 2) g.quadraticCurveTo(p[i] * u, p[i + 1] * u, (p[i] + p[i + 2]) * u / 2, (p[i + 1] + p[i + 3]) * u / 2);
      g.lineTo(p[p.length - 2] * u, p[p.length - 1] * u);
      g.stroke();
    }
    function paint(g, w, h){ g.clearRect(0, 0, w, h); strokes.forEach(st => line(g, w, st)); }
    // one whole repaint per frame keeps the line edges clean
    function refresh(){ if (!frame) frame = requestAnimationFrame(() => { frame = 0; board.redraw(); }); }
    function apply(op){
      if (op[0] === 2) strokes = [];
      else if (op[0] === 3) strokes.pop();
      else if (op[0] === 1 || !strokes.length) strokes.push({ c: op[1], w: op[2], p: op.slice(3) });
      else strokes[strokes.length - 1].p.push(...op.slice(3));
      refresh();
    }
    function push(op){
      if (have >= MAX_OPS) return;
      have++;
      ctx.send({ k: 'ink', op });
    }
    function flush(){
      clearTimeout(flushT); flushT = 0;
      if (!pen || !pen.buf.length) return;
      const op = [pen.fresh ? 1 : 0, pen.c, pen.w].concat(pen.buf);
      pen.fresh = false; pen.buf = []; push(op);
    }
    const spot = e => { const p = board.point(e); return [Math.max(0, Math.min(999, Math.round(p.x * 1000 / board.w))), Math.max(0, Math.min(999, Math.round(p.y * 1000 / board.w)))]; };
    function dot(pt){
      strokes[strokes.length - 1].p.push(pt[0], pt[1]); refresh();
      pen.buf.push(pt[0], pt[1]); pen.last = pt;
      if (pen.buf.length >= MAX_PTS * 2) flush();
      else if (!flushT) flushT = setTimeout(flush, 160);
    }
    cv.addEventListener('pointerdown', e => {
      if (!drawing() || pen || e.button > 0) return;
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch (x) {}
      const pt = spot(e), c = color, w = size;
      pen = { id: e.pointerId, c, w, buf: [pt[0], pt[1]], last: pt, fresh: true };
      strokes.push({ c, w, p: [pt[0], pt[1]] }); refresh();
      flushT = setTimeout(flush, 160);
    });
    cv.addEventListener('pointermove', e => {
      if (!pen || e.pointerId !== pen.id) return;
      const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      (list.length ? list : [e]).forEach(ev => {
        const pt = spot(ev);
        if (pen && Math.hypot(pt[0] - pen.last[0], pt[1] - pen.last[1]) >= 6) dot(pt);
      });
    });
    const lift = e => { if (!pen || e.pointerId !== pen.id) return; flush(); pen = null; };
    cv.addEventListener('pointerup', lift);
    cv.addEventListener('pointercancel', lift);
    function wipe(code){
      if (!drawing() || pen) return;
      ctx.sfx(code === 2 ? 'whoosh' : 'tap');
      apply([code]); push([code]);
    }

    /* ----- panels ----- */
    function buildTools(){
      const key = drawing() ? 'on' + color + ':' + size : 'off';
      if (key === toolsKey) return;
      toolsKey = key; tools.textContent = '';
      tools.hidden = !drawing();
      if (!drawing()) return;
      const swatches = mk('div', 'dg-row'), row = mk('div', 'dg-row');
      COLORS.slice(0, ERASER).forEach((c, i) => {
        const b = btn('dg-sw' + (i === color ? ' on' : ''), '', () => { color = i; ctx.sfx('tap'); buildTools(); });
        b.style.background = c; b.setAttribute('aria-label', ['Black', 'Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple', 'Brown'][i]);
        swatches.append(b);
      });
      SIZES.forEach((_, i) => {
        const b = btn('dg-t' + (i === size ? ' on' : ''), '', () => { size = i; ctx.sfx('tap'); buildTools(); });
        const d = mk('i'); d.style.width = d.style.height = [5, 11, 22][i] + 'px'; b.append(d);
        b.setAttribute('aria-label', ['Thin', 'Medium', 'Thick'][i] + ' line');
        row.append(b);
      });
      row.append(btn('dg-t' + (color === ERASER ? ' on' : ''), 'Eraser', () => { color = ERASER; if (size === 0) size = 2; ctx.sfx('tap'); buildTools(); }),
        btn('dg-t', 'Undo', () => wipe(3)), btn('dg-t', 'Clear', () => wipe(2)));
      tools.append(swatches, row);
    }
    function buildWho(){
      const key = local && s.phase === 'draw' ? 'who' + s.turnNo : '';
      who.hidden = !key;
      if (key === whoKey) return;
      whoKey = key; who.textContent = '';
      if (!key) return;
      who.append(mk('span', '', 'Tap whoever says it first'));
      for (let p = 0; p < s.n; p++) if (p !== s.turn) who.append(btn('kit-btn', ctx.name(p), () => ctx.send({ k: 'got', who: p })));
      who.append(btn('kit-btn', 'Nobody', () => ctx.send({ k: 'got', who: -1 })));
    }
    function buildOver(){
      const key = [s.turnNo, s.phase, passed, s.word, s.choices.join()].join('|');
      if (key === overKey) return;
      overKey = key; over.textContent = '';
      const artist = s.turn === ctx.me;
      over.hidden = s.phase === 'draw';
      if (s.phase === 'pick') {
        if (local && !passed) {
          over.append(mk('h3', '', 'Pass to ' + ctx.name(s.turn)), mk('p', '', 'Only the artist looks at the next screen.'),
            btn('kit-btn primary', 'I am ' + ctx.name(s.turn), () => { passed = true; ctx.sfx('tap'); buildOver(); }));
        } else if (local || artist) {
          over.append(mk('h3', '', 'Pick a word to draw'));
          s.choices.forEach((w, i) => over.append(btn('kit-btn dg-choice', w, () => { ctx.sfx('place'); ctx.send({ k: 'pick', i }); })));
        } else over.append(mk('h3', '', ctx.name(s.turn) + ' is picking a word'), mk('p', '', 'Get ready to guess.'));
      } else if (s.phase === 'reveal' || s.phase === 'over') {
        over.append(mk('p', '', 'The word was'), mk('h3', '', s.word));
        const gains = mk('div', 'dg-gains');
        s.gain.map((g, p) => [g, p]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).forEach(([g, p]) => gains.append(mk('span', '', nameOf(p) + (p === s.turn ? ' (drew)' : '')), mk('b', '', '+' + g)));
        over.append(gains.firstChild ? gains : mk('p', '', 'Nobody got it.'));
        if (local && s.phase === 'reveal') over.append(btn('kit-btn primary', s.turnNo + 1 >= s.rounds * s.n ? 'Final scores' : 'Next artist', () => ctx.send({ k: 'next' })));
      }
    }
    function buildWord(){
      word.classList.remove('blanks');
      word.textContent = '';
      const artist = s.turn === ctx.me;
      if (s.phase === 'pick') word.textContent = local ? ctx.name(s.turn) + ' draws' : artist ? 'Your turn to draw' : ctx.name(s.turn) + ' draws';
      else if (s.phase === 'draw' && local) {
        if (peek) word.textContent = s.word;
        else { word.classList.add('blanks'); word.textContent = maskOf(s.word, []); }
        const b = mk('small', '', 'Artist: hold here to see the word'); word.append(b);
      } else if (s.word) {
        word.textContent = s.word;
        if (s.phase === 'draw') word.append(mk('small', '', artist ? 'Draw it. No letters or numbers.' : 'You got it'));
      } else {
        word.classList.add('blanks'); word.textContent = s.mask;
        const n = mk('small', '', s.mask.split(' ').map(x => x.replace(/-/g, '').length).join(' + ') + ' letters'); word.append(n);
      }
    }
    const hold = on => e => { if (!local || !s || s.phase !== 'draw') return; if (e) e.preventDefault(); peek = on; buildWord(); };
    word.addEventListener('pointerdown', hold(true));
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => word.addEventListener(t, hold(false)));
    word.addEventListener('contextmenu', e => e.preventDefault());

    function buildFeed(){
      const fresh = s.feed.filter(f => f.id > seenFeed);
      fresh.forEach(f => {
        const l = mk('div', 'dg-line ' + f.k);
        if (f.k === 'got') l.textContent = nameOf(f.p) + ' got it';
        else { l.append(mk('b', '', nameOf(f.p)), document.createTextNode(f.t + (f.k === 'close' ? '  (so close)' : ''))); }
        feed.append(l); seenFeed = f.id;
        if (f.k === 'got') ctx.sfx(f.p === ctx.me ? 'good' : 'pop');
        else if (f.p === ctx.me) ctx.sfx(f.k === 'close' ? 'tick' : 'tap');
      });
      while (feed.children.length > 30) feed.firstChild.remove();
    }
    function buildStrip(){
      strip.textContent = '';
      for (let p = 0; p < s.n; p++) {
        const c = mk('div', 'dg-p' + (p === s.turn ? ' drawer' : '') + (s.got[p] && s.phase !== 'over' ? ' got' : ''));
        c.append(mk('span', '', nameOf(p)), mk('b', '', String(s.scores[p])));
        strip.append(c);
      }
    }
    function tickClock(){
      if (!s) return;
      const now = performance.now(), left = deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : null;
      time.textContent = left == null || s.phase === 'over' ? '' : String(left);
      const low = s.phase === 'draw' && left != null && left <= 10;
      time.classList.toggle('low', low);
      if (low && left !== lastSec && left > 0) ctx.sfx('tick');
      lastSec = left;
      // whoever notices tells the host; the host's own device goes first
      if (nextAt && now >= nextAt + (ctx.me > 0 ? 1200 + ctx.me * 200 : 0) && now - askedAt > 900) { askedAt = now; ctx.send({ k: 'time' }); }
    }

    ctx.onState(next => {
      const prev = s;
      s = next;
      const newTurn = s.turnNo !== turnNo;
      if (newTurn) {
        turnNo = s.turnNo; strokes = []; have = 0; passed = false; peek = false; pen = null; clearTimeout(flushT); flushT = 0;
        feed.textContent = ''; color = 0; size = 1; input.value = ''; board.redraw();
      }
      const now = performance.now();
      const left = s.left != null ? s.left : s.end ? Math.max(0, s.end - Date.now()) : null;
      deadline = left != null ? now + left : 0;
      let wait = s.next != null ? s.next : left;
      if (s.next == null && s.phase === 'draw' && left != null) { const h = nextHint(s); if (h != null) wait = Math.max(0, left - h); }
      nextAt = wait != null ? now + wait + 60 : 0;

      const from = s.inkFrom || 0, n = s.inkN != null ? s.inkN : (s.ink || []).length;
      if (from > have) { if (n > have && now - syncAt > 600) { syncAt = now; ctx.send({ k: 'sync', from: have }); } }
      else for (let i = have - from; i < s.ink.length; i++) { have++; apply(s.ink[i]); }
      // still behind after a catch-up chunk: ask for the next one
      if (have < n && from <= have && s.inkFrom != null) { syncAt = now; setTimeout(() => ctx.send({ k: 'sync', from: have }), 60); }

      if (prev && (newTurn || prev.phase !== s.phase)) {
        if (s.phase === 'draw') ctx.sfx('deal');
        if (s.phase === 'reveal') { if (pen) pen = null; ctx.sfx(s.gain.some(Boolean) ? 'good' : 'bad'); }
      }
      round.textContent = s.phase === 'over' ? '' : s.round + ' of ' + s.rounds;
      buildWord(); buildStrip(); buildFeed(); buildOver(); buildTools(); buildWho();
      cv.classList.toggle('mine', drawing());
      const guessing = !local && s.turn !== ctx.me;
      form.hidden = local || !guessing;
      feed.hidden = local;
      const can = guessing && s.phase === 'draw' && !s.got[ctx.me];
      input.disabled = send.disabled = !can;
      input.placeholder = can ? 'Type your guess' : s.got[ctx.me] ? 'You got it' : 'Wait for the drawing';
      tickClock();
      if (s.phase === 'over' && !reported) {
        reported = true;
        const hist = s.hist || [];
        A.ui.report(wrap, { title: 'Final scores', series: hist.map((d, p) => ({ name: ctx.name(p), color: ctx.players[p].color, data: d })), xLabel: 'Drawing', yLabel: 'Score',
          stats: s.scores.map((v, p) => [ctx.name(p), v]) });
      }
    });

    // typing must not reach anything else
    ['keydown', 'keyup', 'keypress'].forEach(t => input.addEventListener(t, e => e.stopPropagation()));
    form.addEventListener('submit', e => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text || input.disabled) return;
      input.value = ''; ctx.send({ k: 'guess', text }); input.focus();
    });
    const unkey = K.keys((key, down) => {
      if (!down || !drawing()) return;
      if (key === 'z') wipe(3);
      else if ('123'.includes(key)) { size = +key - 1; buildTools(); }
      else if (key === 'e') { color = ERASER; buildTools(); }
    });
    const timer = setInterval(tickClock, 200);
    return { destroy(){ clearInterval(timer); clearTimeout(flushT); cancelAnimationFrame(frame); unkey(); board.destroy(); k.destroy(); wrap.remove(); } };
  }

  A.register({
    id: 'draw-guess', title: 'Draw and Guess', tagline: 'One draws, everyone else guesses', cat: 'party', kind: 'turn',
    players: { min: 2, max: 8 }, modes: ['party', 'local'],
    how: 'Take turns drawing a secret word while everyone else guesses it. Faster guesses score more, and the artist scores for every player who gets it.',
    colors: ['#d67d2c', '#5a2f0b'],
    options: [
      { id: 'rounds', label: 'Rounds', hint: 'Everyone draws once per round', type: 'number', min: 1, max: 5, default: 3 },
      { id: 'time', label: 'Drawing time', type: 'select', choices: [{ v: 60, label: '60 sec' }, { v: 80, label: '80 sec' }, { v: 120, label: '2 min' }], default: 80 },
      { id: 'hints', label: 'Reveal letters over time', hint: 'Shows some letters of the word as the clock runs down', type: 'toggle', default: true }
    ],
    cover(){
      return '<svg viewBox="0 0 512 512"><rect width="512" height="512" fill="#d67d2c"/><rect x="62" y="62" width="388" height="388" rx="10" fill="#fff" stroke="#1a1a1a" stroke-width="8"/>' +
        '<g fill="none" stroke="#1a1a1a" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"><path d="M130 280L256 170l126 110"/><path d="M160 262v126h192V262"/><path d="M226 388v-70h60v70"/></g>' +
        '<circle cx="370" cy="140" r="34" fill="none" stroke="#e3b23c" stroke-width="16"/></svg>';
    },
    init, action, redact, result, mount,
    _: { WORDS, judge, maskOf, nextHint }
  });
})();
