/* Typing Race: type the same text as everyone else. 2 to 8 players, bots at five speeds.
   Each device checks its own typing and only reports how far it got (and how many slips). The host keeps the
   clock, the countdown and the finish order, and rejects progress that would need superhuman speed. */
(function(){
  'use strict';
  const A = Arcade;
  if (A.kit && A.kit.paper) A.kit.paper.add('typing-race');

  // sentences written for this game, one per line
  const SENTENCES = `
The quick brown fox jumps over the lazy dog.
A small boat drifted slowly across the quiet lake.
We built a snowman in the yard and gave him a scarf.
Please close the door before the cat runs outside.
The bus was late, so we waited under a big umbrella.
My brother makes the best pancakes on Saturday mornings.
Clouds rolled in from the west and the wind picked up.
She found an old key hidden in the garden shed.
The library is quiet, and the shelves smell like paper.
He packed a sandwich, an apple, and a bottle of water.
Birds sing at sunrise, long before the town wakes up.
The puppy chased its tail until it fell over.
A warm blanket makes a rainy day feel cozy.
Our team practiced every afternoon until the field turned dark.
The moon looked huge and orange above the hills.
Turn left at the red barn and follow the dirt road.
I forgot my lunch, so my friend shared half of hers.
The train whistled twice and rolled out of the station.
Fresh bread cooled on the kitchen counter all morning.
Nobody noticed the tiny frog sitting on the lily pad.
Every sunny weekend, we ride our bikes to the river.
The teacher wrote the date on the board in blue marker.
A gentle breeze made the tall grass wave like the sea.
He tied his shoes twice, just to be sure.
The museum had a skeleton of a huge dinosaur.
Snow fell all night, and school was closed the next day.
She painted a bright yellow sun on the garage door.
The farmer fed the chickens and then milked the cows.
My grandmother knits warm socks for everyone in the family.
We counted fifty stars before the clouds covered the sky.
The soup was hot, so I waited a minute before eating.
A rainbow stretched across the valley after the storm.
Dad said we could stay up late if we finished our chores.
The robot beeped, turned around, and rolled across the floor.
Maya practiced the piano for twenty minutes every day.
The garden is full of tomatoes, peppers, and sunflowers.
He climbed the hill slowly, stopping to look at the view.
Our dog loves to splash in puddles after the rain.
The store opens at nine and closes at six.
A lighthouse stood at the edge of the rocky coast.
Pick a card, look at it, and put it back in the deck.
The cookies were gone before anyone could ask for one.
My sister drew a map of our neighborhood for the school project.
A tall ship sailed into the harbor at dawn.
They played board games all evening while it stormed outside.
The water in the pool was cold, but we jumped in anyway.
Please write your name at the top of the page.
The little robot learned to climb stairs one step at a time.
Leaves crunched under our boots as we walked through the woods.
I like to read a chapter of my book before bed.
The cafe on the corner serves warm cinnamon rolls.
We watched the fireworks from the roof of the old garage.
A butterfly landed on my hand and stayed for a moment.
The baker got up before sunrise to make the bread.
Her backpack was so full that the zipper would not close.
It took three tries to get the kite up in the air.
The class planted a tree to celebrate the end of the year.
He wore his lucky socks to the big game.
The creek froze solid, and we slid across it in our boots.
A map, a flashlight, and a compass were all we needed.
The cat napped in a patch of sunshine on the carpet.
Somebody left a surprise on the porch with a bow on top.
The hikers reached the top just as the sun came out.
I traded my red marbles for a blue one with a swirl.
Mom says that practice makes progress, not perfect.
The waves rolled in and washed away our sand castle.
A friendly neighbor lent us a ladder to fix the roof.
The whole town gathered in the square for the parade.
The coach blew the whistle, and everyone ran to the line.
Our teacher reads a story out loud after lunch.
There is a secret path behind the old oak tree.
The lemonade stand made twelve dollars on the first day.
He built a tiny house for the birds out of scrap wood.
The scientist peered through the microscope and smiled.
The firefighter slid down the pole in two seconds.
We took a photo of the whole family in front of the lake.
The mountain air was cold and smelled like pine.
Seven turtles sat in a row on a floating log.
She whispered the answer so nobody else could hear.
The game ended in a tie, and both teams cheered.
A single candle lit up the whole room.
After the movie, we talked about it all the way home.
The wind knocked over the trash cans again last night.
He keeps a jar of coins on his desk for emergencies.
The painter mixed blue and yellow to make the perfect green.
Our school has a garden where students grow vegetables.
Their tent was bright orange so it could be seen from far away.
Two horses trotted along the fence and then galloped away.
The snow globe on the shelf has a tiny village inside.
The detective found a clue under the rug.
Whenever it thunders, the dog hides under the bed.
My favorite part of the trip was the boat ride.
We watched the sunset until the sky turned purple.
She learned to swim when she was only five years old.
The magician pulled a coin from behind my ear.
It is important to drink water when you play outside.
The farmer's market has fresh peaches in the summer.
He drew a dragon on every page of his notebook.
A spider spun a perfect web between two branches.
The old clock in the hall strikes every hour.
We found shells of all sizes on the beach.
She tapped her pencil on the desk while she thought.
The pizza arrived hot, and the box smelled wonderful.
A good friend listens carefully and shares a laugh.
The squirrel stuffed its cheeks with nuts and ran up the tree.
Mix the flour, eggs, and milk, and then stir for a minute.
Lightning flashed, and the thunder shook the windows.
The rocket counted down from ten and lifted off.
I never knew a puddle could be so deep.
The pirate map showed an X beside a palm tree.
Grandpa tells the best stories about when he was young.
A cool drink tastes great after a long, hot walk.
We lined up the dominoes and knocked them all down.
The camp counselor taught us how to build a fire safely.
Nobody can beat my record on the first level.
The stars look brighter when you are far from the city.
The wheel on my bike squeaks every time I turn.
Our neighbors have a pond with orange fish.
A kind note in your lunch can make the whole day better.
She dropped the ball, picked it up, and kept playing.
The bridge is closed, so we must take the long way around.
He is saving his allowance to buy a telescope.
A tiny seed can grow into a very tall tree.
The race starts in one minute, so find your place.
Birds fly south when the weather turns cold.
The lantern glowed softly in the dark tent.
The cheetah can run faster than any other land animal.
A calm voice helps when you feel nervous.
The sandwiches were cut into triangles for the picnic.
They lost the game by one point and still shook hands.
The trail curves around the lake and ends at a waterfall.
The new student introduced herself and everyone clapped.
We cleaned the whole house before the guests arrived.
Honey never spoils, even after thousands of years.
An octopus has three hearts and blue blood.
A day on Venus is longer than a year on Venus.
The tallest tree in the world is a redwood in California.
Sound travels faster through water than through air.
Bananas are berries, but strawberries are not.
Sharks have been swimming in the oceans for hundreds of millions of years.
The human heart beats about one hundred thousand times each day.
A group of crows is called a murder.
Saturn is so light that it would float in a giant bathtub.
Lightning is hotter than the surface of the sun.
Penguins cannot fly, but they swim very well.
The Great Wall of China is thousands of miles long.
Honeybees visit millions of flowers to make a small jar of honey.
The moon is slowly moving away from Earth every year.
Rainbows are really full circles, but we only see part of them.
Kangaroos cannot walk backward easily.
Giraffes have the same number of neck bones as humans.
Your fingernails grow faster than your toenails.
A cloud can weigh more than a hundred elephants.
Mount Everest is the highest mountain above sea level.
Dolphins sleep with half of their brain awake.
The Sahara is the largest hot desert on Earth.
Ants can lift many times their own body weight.
Sunflowers turn their heads to follow the sun.
Owls cannot move their eyes, so they turn their heads instead.
The first airplane flight lasted only twelve seconds.
Octopuses can squeeze through any space larger than their beak.
Typing fast is a skill that gets better with a little practice every day.
Keep your eyes on the screen and let your fingers find the keys.
Slow and steady is the secret to becoming a fast typist.
Place your fingers on the home row and breathe.
Accuracy first, speed second, and soon you will have both.
The more you practice, the more your hands remember.
A short break can help your hands and your eyes.
Good posture makes long typing sessions much easier.
Every expert was once a beginner who kept going.
Mistakes are just a chance to try again.
Read ahead a few letters, and your hands will follow.
Do not look down at the keyboard unless you have to.
Rhythm matters more than raw speed when you type.
Try to keep a steady pace from the first word to the last.
A lazy river wound through the green fields.
Jack quickly mixed five dozen big jugs of purple liquid.
Pack my box with five dozen liquor jugs, said the quiet wizard.
How vexingly quick daft zebras jump over the fence.
The five boxing wizards jump quickly across the stage.
Sphinx of black quartz, judge my vow.
A wizard's job is to vex chumps quickly in fog.
Waltz, bad nymph, for quick jigs vex me.
Crazy Fredrick bought many very exquisite opal jewels.
We promptly judged antique ivory buckles for the next prize.
Few black taxis drive up major roads on quiet hazy nights.
Amazingly few discotheques provide jukeboxes.
The jovial zookeeper quickly fixed the big wet gate.
Six big devils from Japan quickly forgave my pox.
Quick zephyrs blow, vexing daft Jim.
My team won the trophy after a long and exciting season.
The goalie dove to the left and stopped the shot.
She ran the last lap faster than anyone thought she could.
The crowd stood up and cheered when the buzzer sounded.
He practiced his free throws until it was too dark to see.
The umpire called strike three, and the inning was over.
A good teammate shares the ball and cheers for everyone.
We stretched, jogged one lap, and then began the drill.
The swimmer touched the wall first by a fingertip.
Our relay team set a new school record this year.
The skateboarder landed the trick on her fourth try.
The referee checked the clock and blew the final whistle.
Practice your serve against the wall for ten minutes.
The cyclists raced up the steep hill in a tight pack.
They carried the canoe down to the water and pushed off.
Cold lemonade, a shady tree, and a good book make a perfect afternoon.
The old bridge creaked as we crossed it one by one.
She hummed a tune while she washed the dishes.
The path ahead split into three, and we chose the middle one.
A tiny light blinked in the distance and then disappeared.
There was a knock at the door, but nobody was there.
The balloon floated higher and higher until we lost sight of it.
We shared a blanket and watched the rain from the porch.
The cave was dark and cool, and our voices echoed.
He stirred the paint slowly until the color was smooth.
Every morning she feeds the ducks at the pond.
The sled slid down the hill faster than we expected.
Wet footprints led from the pool to the kitchen.
The garden gate squeaked, and the dog barked twice.
A basket of apples sat on the table by the window.
The tide came in, and our footprints vanished.
We tiptoed down the hall so we would not wake the baby.
The campfire crackled, and sparks floated up into the dark.
The pilot said we would land in about ten minutes.
The pencil case was full of pens, erasers, and stickers.
She laughed so hard that she had to sit down.
The ice cream truck played its tune down the street.
I read the instructions twice before I built the shelf.
He carefully carried the tray of glasses across the room.
The rain stopped, and a double rainbow appeared.
At noon the bell rang, and the whole school ran outside.
The parrot learned to say hello and good morning.
We set up chairs for the show and waited for the lights to dim.
The mail carrier waved as she walked up our driveway.
The goats climbed onto the roof of the little shed.
The scarecrow wore a straw hat and an old blue coat.
A flock of geese flew over the town in a perfect V.
Lena planted bean seeds in a paper cup by the window.
The soccer ball bounced off the post and rolled into the net.
We painted the fence white, and it took the whole weekend.
Open the box carefully, because the glass inside can break.
There are twenty-six letters in the English alphabet.
The bakery sold out of blueberry muffins by eight o'clock.
Our class took a trip to the science museum on Tuesday.
He whistled all the way home from the bus stop.
Two kittens curled up together in the laundry basket.
A neat desk helps you find your things quickly.
Fold the paper in half, then fold it in half again.
Please remember to turn off the lights when you leave.
The mountain lake was so clear we could see every stone.
My uncle taught me how to cast a fishing line.
The conductor raised her baton, and the music began.
Shadows grew long as the afternoon turned to evening.
She wrapped the gift in newspaper and tied it with string.
The hot air balloon drifted gently over the farms.
A mouse peeked out of the hole, looked around, and darted back.
We dug a deep hole in the sand and filled it with water.
The sign said to keep off the grass.
The students wrote letters to a class in another country.
He fixed the flat tire in less than ten minutes.
The wind chimes rang softly in the evening breeze.
A school of silver fish flashed past the diver.
She checked the map twice before she picked a trail.
Can you see the tiny boat way out on the horizon?
What do you get when you cross a snowman with a shark?
Why did the scarecrow win an award? He was outstanding in his field.
How many apples can you carry at one time without dropping them?
Which path should we take through the maze?
Where did I put my keys, my wallet, and my phone?
Did you hear that strange noise coming from the attic?
Who left the cookie jar open on the counter?
Is it going to rain, or will the sun come out again?
When the bell rings, line up quietly by the door.
Do you want to play outside or build something with blocks?
Can we have pasta for dinner tonight?
Why do cats purr when they are happy?
The answer is on page forty-two, near the bottom.
Remember to bring a hat, sunscreen, and plenty of water.
Wait for the green light before you cross the street.
Read the question carefully before you pick an answer.
Always look both ways, even on a quiet street.
Be kind to the new kid, because someday you were new too.
Take your time, check your work, and try again.
Share your toys, and your friends will share theirs.
Clean up your mess before you start a new project.
Say please and thank you, and people will smile.
Pack the heavy books at the bottom of your bag.
Save your game before you close the program.
The password must have at least eight characters.
Click the button once and wait for the page to load.
The computer restarted after it installed the update.
She uploaded the photos from the trip to a shared folder.
The robot arm picked up the block and set it on the shelf.
The printer jammed again, so we used a pencil and paper.
Every program starts with a clear idea and a few simple steps.
Please save your work often so you never lose it.
A bug in the code made the character walk through the wall.
The game loaded in seconds and the music started right away.
A cold glass of milk goes well with a warm cookie.
The mail truck stopped at every house on our street.
Tomorrow we will paint the shed and plant the bean rows.
Two small boats raced across the pond with paper sails.
`.trim().split('\n');

  // word lists, 8 themes
  const WORD_THEMES = {
    home: 'table chair lamp door window carpet kitchen pillow blanket mirror shelf stairs garden fence roof bucket towel basket candle clock',
    nature: 'river forest mountain valley meadow breeze thunder blossom pebble canyon island desert glacier harbor sunrise sunset puddle branch rainbow',
    animals: 'rabbit turtle dolphin penguin giraffe monkey donkey beaver falcon salmon spider panther walrus gecko badger otter pelican lizard cricket hornet',
    food: 'bread butter honey pepper lemon carrot noodle pancake cookie yogurt tomato cheese melon peanut waffle pretzel cherry biscuit cereal pickle',
    school: 'pencil marker folder notebook lesson science history reading spelling recess teacher student project homework library locker lunch history answer chapter diagram',
    sports: 'soccer tennis hockey archery rowing cycling skating surfing diving karate goalie referee stadium tournament champion practice trophy sprint relay penalty',
    tech: 'keyboard monitor program network browser battery pixel screen cursor folder update server laptop wireless button symbol password website download backup camera',
    action: 'jump climb swing glide sprint wander whisper gather balance tumble unlock carry follow polish borrow delight explore capture arrive notice'
  };
  const WORDS = [];
  Object.keys(WORD_THEMES).forEach(k => WORD_THEMES[k].split(' ').forEach(w => { if (w && !WORDS.includes(w)) WORDS.push(w); }));
  const COMMON = 'the of and to in is you that it he was for on are as with his they at be this from have or by one had not but what all were when we there can an your which their said if do will each about how up out them then she many some so these would other into has more her two like him see time could no make than first been its who now people my made over did down only way find use may water long little very after words called just where most know get through back much before go good new write our me man too any day same right look think also around another came come work three word must because does part even place well such here take why help put different away again off went old number great tell men say small every found still between name should home big give air line set own under read last never us left end along while might next sound below saw something thought both few those always show large often together asked house don\'t world going want school important until form food keep children feet land side without boy once animal life enough took sometimes four head above kind began almost live page got earth need far hand high year mother light country father let night picture being study second soon story since white ever paper hard near sentence better best across during today however sure knew try told young sun thing whole hear example heard several change answer room sea against top turned learn point city play toward five using himself usually';
  const COMMON_WORDS = COMMON.split(' ').filter(w => /^[a-z]{2,9}$/.test(w));

  const LEVELS = [22, 38, 55, 75, 100];          // typing speed of the five bot levels, in words per minute
  const ACC = [.88, .92, .95, .97, .985];
  const COUNT_S = 3.5;
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ---------- the text ---------- */
  function makeText(kind, size){
    const goal = { short: 70, medium: 130, long: 220 }[size] || 130;
    let out = '';
    const sentence = () => { let t, g = 0; do { t = pick(SENTENCES); } while (out.includes(t) && ++g < 20); return t; };
    const words = n => {
      const themed = Math.random() < .5 ? WORD_THEMES[pick(Object.keys(WORD_THEMES))].split(' ') : COMMON_WORDS;
      const w = []; for (let i = 0; i < n; i++) w.push(pick(themed)); return w.join(' ');
    };
    if (kind === 'words') out = words(Math.round(goal / 5.6));
    else if (kind === 'mixed') { out = sentence(); out += ' ' + words(Math.round((goal - out.length) / 5.6)); }
    else { out = sentence(); while (out.length < goal - 25) out += ' ' + sentence(); }
    return out.trim().slice(0, 300);
  }

  /* ---------- rules (run on the host) ---------- */
  function init(players, opts){
    opts = opts || {};
    const n = players.length;
    let txt = makeText(opts.kind || 'sentences', opts.size || 'medium');
    if (opts.punct === false) { const plain = txt.replace(/[^A-Za-z' ]+/g, ' ').replace(/ +/g, ' ').trim(); if (plain.length > 20) txt = plain; }
    const lim = [1, 1.5, 2.5].includes(+opts.limit) ? +opts.limit : 1.5, cd = opts.count === 'quick' ? 1.5 : COUNT_S;
    const wp = players.map(p => {
      if (!p.bot) return 0;
      const d = Math.max(1, Math.min(5, Math.round(+p.diff) || 3));
      return Math.round(LEVELS[d - 1] * (.9 + Math.random() * .2));
    });
    const acc = players.map((p, i) => wp[i] ? ACC[Math.max(1, Math.min(5, Math.round(+p.diff) || 3)) - 1] : 0);
    return { n, txt, len: txt.length, phase: 'count', cd, cs: !!opts.caps, t: 0, limit: Math.max(45, Math.round(txt.length * lim)),
      bot: players.map(p => !!p.bot), wp, ac: acc, pos: Array(n).fill(0), err: Array(n).fill(0), fin: Array(n).fill(0), wpm: Array(n).fill(0), acc: Array(n).fill(100), order: [], seq: 0 };
  }
  function finish(s, p){
    if (s.fin[p]) return;
    s.fin[p] = Math.max(.5, s.t);
    s.order.push(p);
    s.wpm[p] = Math.round(s.len / 5 / (s.fin[p] / 60));
    s.acc[p] = Math.round(100 * s.len / (s.len + s.err[p]));
  }
  function action(s, p, a){
    if (!a || a.k !== 'in' || s.phase !== 'race' || !(p >= 0 && p < s.n) || s.fin[p]) return null;
    let pos = Math.floor(+a.pos), err = Math.floor(+a.err);
    if (!(pos >= 0 && pos <= s.len) || !(err >= 0)) return null;
    // 28 characters a second is a bit over 330 words a minute: faster than any person types
    if (pos > s.t * 28 + 6 || pos < s.pos[p]) return null;
    s.pos[p] = pos; s.err[p] = Math.min(Math.max(err, s.err[p]), pos * 3 + 20); s.seq++;
    if (pos >= s.len) finish(s, p);
    return s;
  }
  // bots: a steady pace with a little wobble, mistakes in proportion to their accuracy
  function ai(s, p, diff){
    if (s.phase !== 'race' || s.fin[p]) return null;
    const wpm = s.wp[p] || LEVELS[(diff || 3) - 1], cps = wpm * 5 / 60, start = .35 + (5 - (diff || 3)) * .12;
    const t = Math.max(0, s.t - start);
    const wob = 1 + .1 * Math.sin(t * 1.7 + p * 2.3) + .05 * Math.sin(t * 4.1 + p);
    const pos = Math.min(s.len, Math.floor(cps * t * wob));
    if (pos <= s.pos[p]) return null;
    const ac = s.ac[p] || ACC[(diff || 3) - 1];
    return { k: 'in', pos, err: Math.round(pos * (1 - ac) / ac) };
  }
  function tick(s, dt){
    if (s.phase === 'count') { s.cd -= dt; s.seq++; if (s.cd <= 0) { s.phase = 'race'; s.t = 0; } return; }
    if (s.phase !== 'race') return;
    s.t += dt; s.seq++;
    // over when every person has finished (bots still running finish behind them) or time is up
    const people = s.bot.map((b, i) => b ? -1 : i).filter(i => i >= 0);
    if (s.t >= s.limit || (people.length ? people.every(i => s.fin[i]) : s.fin.every(Boolean))) s.phase = 'done';
  }
  const rank = s => {
    const idx = s.pos.map((_, i) => i);
    idx.sort((a, b) => (s.fin[a] && s.fin[b]) ? s.order.indexOf(a) - s.order.indexOf(b) : s.fin[a] ? -1 : s.fin[b] ? 1 : s.pos[b] - s.pos[a]);
    return idx;
  };
  function result(s){
    if (s.phase !== 'done') return null;
    const r = rank(s), w = r[0];
    return { winner: w, draw: false, text: s.fin[w] ? 'Finished in ' + s.fin[w].toFixed(1) + ' seconds, ' + s.wpm[w] + ' WPM' : 'Furthest at the time limit',
      scores: s.pos.map((_, i) => s.fin[i] ? s.wpm[i] : 0) };
  }

  /* ---------- view ---------- */
  const SEAT = ['#3b6ea8', '#c4503e', '#4d8a5c', '#76589e', '#d67d2c', '#2f8c88', '#e3b23c', '#1a1a1a'];
  const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

  A.css(`
.g-typing-race [hidden]{display:none!important}
.g-typing-race .kit-note:empty{display:block;min-height:22px}
.g-typing-race .kit-stage{flex-direction:column;align-items:stretch;justify-content:flex-start;gap:12px;padding:10px 14px 6px}
.g-typing-race .tr-lanes{flex:none;width:100%;max-width:560px;margin:0 auto;display:grid;gap:5px}
.g-typing-race .tr-lane{display:grid;grid-template-columns:78px 1fr 58px;align-items:center;gap:8px;height:26px;font-size:12px}
.g-typing-race .tr-lane .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--mute)}
.g-typing-race .tr-lane.me .nm{color:var(--ink);font-weight:700}
.g-typing-race .tr-lane .tk{position:relative;height:100%;border:1.5px solid var(--ink);background:var(--tile)}
.g-typing-race .tr-lane .tk i{position:absolute;left:0;top:0;bottom:0;width:0}
.g-typing-race .tr-lane .tk b{position:absolute;right:0;top:0;bottom:0;width:10px;display:block}
.g-typing-race .tr-lane .tk b svg{display:block;width:100%;height:100%}
.g-typing-race .tr-car{position:absolute;top:50%;left:0;width:22px;height:13px;margin-top:-8px;border:1.5px solid #1a1a1a;border-radius:3px 6px 3px 3px;z-index:2}
.g-typing-race .tr-car::before,.g-typing-race .tr-car::after{content:"";position:absolute;bottom:-5px;width:6px;height:6px;border-radius:50%;background:#1a1a1a}
.g-typing-race .tr-car::before{left:2px}.g-typing-race .tr-car::after{right:2px}
.g-typing-race .tr-car s{position:absolute;right:100%;height:2px;background:#1a1a1a;opacity:0;transition:opacity .12s;margin-right:3px}
.g-typing-race .tr-car s:nth-child(1){top:2px;width:10px}.g-typing-race .tr-car s:nth-child(2){top:8px;width:7px}
.g-typing-race .tr-dust{position:absolute;bottom:3px;width:6px;height:6px;border-radius:50%;background:#bdb6a5;animation:tr-puff .42s ease-out forwards;pointer-events:none}
@keyframes tr-puff{from{transform:translate(0,0) scale(.5);opacity:.8}to{transform:translate(-12px,-5px) scale(1.7);opacity:0}}
.g-typing-race .tr-hud{flex:none;width:100%;max-width:560px;margin:0 auto;display:flex;gap:8px;align-items:center;font-size:12px}
.g-typing-race .tr-bd{border:1.5px solid #1a1a1a;background:var(--tile);padding:2px 8px;border-radius:4px;position:relative;white-space:nowrap}
.g-typing-race .tr-bd b{font:700 14px Georgia,serif;font-variant-numeric:tabular-nums;margin-left:4px}
.g-typing-race .tr-bd.st{background:var(--yellow)}
.g-typing-race .tr-bd.st[hidden]{display:none}
.g-typing-race .tr-bd.gg{margin-left:auto;min-width:96px}
.g-typing-race .tr-bd.gg i{position:absolute;left:0;bottom:0;height:3px;background:#1a1a1a;width:0;transition:width .3s cubic-bezier(.2,.8,.3,1)}
.g-typing-race .tr-fly{position:absolute;z-index:5;pointer-events:none;border:1.5px solid #1a1a1a;background:#fff;border-radius:4px;padding:0 6px;font:500 15px/20px ui-monospace,Consolas,monospace;white-space:pre;transform-origin:0 0}
.g-typing-race .tr-caret{position:absolute;left:0;top:0;background:var(--yellow);border-radius:2px;z-index:0;pointer-events:none;transition:transform .12s cubic-bezier(.2,.8,.3,1),width .12s,background .1s}
.g-typing-race .ka-hit{animation:tr-hit .24s cubic-bezier(.2,.8,.3,1)}
.g-typing-race .ka-miss{animation:tr-miss .22s ease-in-out}
@keyframes tr-hit{0%{transform:translateY(-3px) scale(1.35);color:#4d8a5c}100%{transform:none;color:#1a1a1a}}
@keyframes tr-miss{0%{transform:translateX(-2px);color:#c4503e}40%{transform:translateX(2px);color:#c4503e}100%{transform:none}}
.g-typing-race .tr-pod{position:absolute;inset:0;z-index:3;background:#faf8f3;padding:8px 12px;overflow:auto;display:flex;flex-direction:column;gap:4px;justify-content:center}
.g-typing-race .tr-prow{display:grid;grid-template-columns:34px 14px 1fr auto;gap:8px;align-items:center;font-size:13px;border:1.5px solid #1a1a1a;background:#fff;padding:2px 8px;animation:ka-slidein .26s cubic-bezier(.2,.8,.3,1) both}
.g-typing-race .tr-prow:first-child{background:var(--yellow)}
.g-typing-race .tr-prow i{width:12px;height:12px;border:1.5px solid #1a1a1a;display:block}
.g-typing-race .tr-prow b{font:700 14px Georgia,serif}
.g-typing-race .tr-prow em{font-style:normal;font-weight:700;font-variant-numeric:tabular-nums}
.g-typing-race .tr-lane .wp{text-align:right;font:700 13px Georgia,serif;font-variant-numeric:tabular-nums}
.g-typing-race .tr-lane.fin .wp{color:var(--green)}
.g-typing-race .tr-box{position:relative;flex:1;min-height:150px;width:100%;max-width:560px;margin:0 auto;border:1.5px solid var(--ink);border-radius:6px;background:var(--tile);overflow:hidden;cursor:text}
.g-typing-race .tr-box.off{border-style:dashed}
.g-typing-race .tr-text{position:absolute;inset:0;padding:14px 16px;overflow:hidden;font:500 20px/1.65 ui-monospace,Consolas,"Courier New",monospace;color:#9a958a;word-break:normal}
.g-typing-race .tr-w{display:inline-block;white-space:pre}
.g-typing-race .tr-c{display:inline-block;position:relative;z-index:1}
.g-typing-race .tr-c.ok{color:#1a1a1a}
.g-typing-race .tr-box.slip .tr-caret{background:var(--red)}
.g-typing-race .tr-box.slip .tr-c.cur{color:#fff}
.g-typing-race .tr-in{position:absolute;left:0;top:0;width:100%;height:100%;opacity:0;border:0;padding:0;font-size:16px}
.g-typing-race .tr-cover{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;background:rgba(250,248,243,.94);text-align:center;pointer-events:none}
.g-typing-race .tr-cover b{font:700 76px/1 Georgia,serif}
.g-typing-race .tr-cover span{color:var(--mute);font-size:14px}
.g-typing-race .tr-cover.go b{font-size:44px}
.g-typing-race .tr-cover b{display:block}`);

  function mount(el, ctx){
    const K = A.kit, wrap = document.createElement('div');
    wrap.className = 'g-typing-race'; wrap.style.cssText = 'position:absolute;inset:0'; el.append(wrap);
    const k = K.frame(wrap), an = K.anim(ctx, wrap);
    const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
    const lanesEl = mk('div', 'tr-lanes'), box = mk('div', 'tr-box off'), textEl = mk('div', 'tr-text'), cover = mk('div', 'tr-cover'), input = mk('input', 'tr-in'), caret = mk('div', 'tr-caret'), pod = mk('div', 'tr-pod');
    input.type = 'text'; input.autocomplete = 'off'; input.autocapitalize = 'off'; input.spellcheck = false; input.setAttribute('autocorrect', 'off'); input.setAttribute('aria-label', 'Type here');
    const hud = mk('div', 'tr-hud'), wB = mk('div', 'tr-bd', 'Words'), wN = mk('b', '', '0'), wT = mk('span', '', '/0'), stB = mk('div', 'tr-bd st', 'Streak'), stN = mk('b', '', '0'),
      gB = mk('div', 'tr-bd gg', 'WPM'), gN = mk('b', '', '0'), gI = mk('i');
    wB.append(wN, wT); stB.append(stN); stB.hidden = true; gB.append(gN, gI); hud.append(wB, stB, gB);
    pod.hidden = true;
    box.append(textEl, cover, pod, input);
    k.stage.append(hud, lanesEl, box);
    let s = null, me = { pos: 0, err: 0 }, spans = [], lanes = [], shown = [], reported = false, phase = '', lastSent = 0, pending = 0, slipT = 0, lastBad = 0, raf = 0, tNow = 0, clockAt = 0, streak = 0, words = 0, coverKey = '', podBuilt = false, scrollStop = null, lastT = 0;
    const nameOf = p => p === ctx.me ? 'You' : ctx.name(p).replace(/^Bot /, '');
    const norm = c => c === '’' ? '\'' : s && s.cs ? c : c.toLowerCase();

    function build(){
      lanesEl.textContent = ''; lanes = [];
      for (let p = 0; p < s.n; p++) {
        const r = mk('div', 'tr-lane' + (p === ctx.me ? ' me' : '')), nm = mk('div', 'nm', nameOf(p)), tk = mk('div', 'tk'), bar = mk('i'), end = mk('b'), wp = mk('div', 'wp', ''), car = mk('div', 'tr-car'), puffT = 0;
        bar.style.background = SEAT[p % 8]; bar.style.opacity = '.35'; car.style.background = SEAT[p % 8]; car.append(mk('s'), mk('s'));
        end.innerHTML = '<svg viewBox="0 0 10 26" preserveAspectRatio="none"><rect width="10" height="26" fill="#fff"/>' + [0, 1, 2, 3, 4].map(i => '<rect x="' + (i % 2 ? 5 : 0) + '" y="' + i * 5.2 + '" width="5" height="5.2" fill="#1a1a1a"/>').join('') + '</svg>';
        tk.append(bar, car, end); r.append(nm, tk, wp); lanesEl.append(r);
        lanes.push({ r, bar, car, tk, end, wp, v: 0, fin: false, puffT });
      }
      spans = []; textEl.textContent = ''; textEl.append(caret); words = 0; wN.textContent = '0'; wN._kaV = 0; wT.textContent = '/' + s.txt.split(' ').length;
      let word = null;
      for (let i = 0; i < s.txt.length; i++) {
        if (!word) { word = mk('span', 'tr-w'); textEl.append(word); }
        const c = mk('span', 'tr-c', s.txt[i]); spans.push(c); word.append(c);
        if (s.txt[i] === ' ') word = null;
      }
      paintText();
    }
    function paintText(){
      spans.forEach((c, i) => { c.classList.toggle('ok', i < me.pos); c.classList.toggle('cur', i === me.pos); });
      const c = spans[Math.min(me.pos, spans.length - 1)];
      if (!c) return;
      caret.style.width = c.offsetWidth + 'px'; caret.style.height = c.offsetHeight + 'px';
      caret.style.transform = 'translate(' + c.offsetLeft + 'px,' + c.offsetTop + 'px)';
      const w = c.parentNode, top = Math.max(0, w.offsetTop - 30);
      if (Math.abs(textEl.scrollTop - top) > 4) {
        if (scrollStop) scrollStop();
        const from = textEl.scrollTop;
        scrollStop = an.tween(180, t => { textEl.scrollTop = from + (top - from) * t; }, 'out');
      }
    }
    function fly(word){
      const wr = wrap.getBoundingClientRect(), a = word.getBoundingClientRect(), b = wN.getBoundingClientRect();
      const done = () => { words++; an.count(wN, words, null, 200); an.play(wB, 'pop', 260); };
      if (an.rm) { done(); return; }
      const f = mk('div', 'tr-fly', word.textContent.trim()); f.style.left = (a.left - wr.left) + 'px'; f.style.top = (a.top - wr.top) + 'px'; wrap.append(f);
      const dx = b.left - a.left + 6, dy = b.top - a.top;
      an.tween(280, t => { f.style.transform = 'translate(' + dx * t + 'px,' + dy * t + 'px) scale(' + (1 - .55 * t) + ')'; f.style.opacity = String(1 - .6 * t * t); }, 'inout', () => { f.remove(); done(); });
    }
    function setStreak(n){
      streak = n;
      stB.hidden = n < 5; if (n >= 5) { stN.textContent = String(n); if (n % 10 === 0) { an.play(stB, 'pulse', 320); ctx.sfx('good'); } else if (n === 5) an.play(stB, 'pop', 260); }
    }
    const racing = () => !!s && s.phase === 'race' && ctx.me >= 0 && !s.fin[ctx.me] && me.pos < s.len;
    function flush(force){
      const now = performance.now();
      if (!force && now - lastSent < 90) { if (!pending) pending = setTimeout(() => { pending = 0; flush(true); }, 90); return; }
      lastSent = now; clearTimeout(pending); pending = 0;
      ctx.send({ k: 'in', pos: me.pos, err: me.err });
    }
    function type(chars){
      if (!racing()) return;
      for (const ch of chars) {
        if (me.pos >= s.len) break;
        if (norm(ch) === norm(s.txt[me.pos])) {
          const c = spans[me.pos]; me.pos++; an.play(c, 'hit', 260); setStreak(streak + 1);
          if (s.txt[me.pos - 1] === ' ' || me.pos >= s.len) fly(c.parentNode);
        }
        else if (ch !== '\n') { me.err++; if (streak >= 5) an.play(stB, 'shake', 300); setStreak(0); an.play(spans[me.pos], 'miss', 240); an.play(k.stage, 'nudge', 180); slipT = performance.now(); box.classList.add('slip'); if (performance.now() - lastBad > 160) { lastBad = performance.now(); ctx.sfx('bad'); } setTimeout(() => box.classList.remove('slip'), 160); }
      }
      paintText();
      if (me.pos >= s.len) { flush(true); ctx.sfx('win'); input.blur(); } else flush(false);
    }
    input.addEventListener('input', () => { const v = input.value; input.value = ''; type(v); });
    ['keydown', 'keyup', 'keypress'].forEach(t => input.addEventListener(t, e => e.stopPropagation()));
    box.addEventListener('pointerdown', () => { setTimeout(() => input.focus(), 0); });
    input.addEventListener('focus', () => box.classList.remove('off'));
    input.addEventListener('blur', () => { if (s && s.phase !== 'done') box.classList.add('off'); });

    function liveWpm(p){
      if (s.fin[p]) return s.wpm[p];
      const pos = p === ctx.me ? me.pos : s.pos[p];
      return s.t > 1.5 && pos > 4 ? Math.round(pos / 5 / (s.t / 60)) : 0;
    }
    function paintLanes(dt, now){
      lanes.forEach((l, p) => {
        const pos = p === ctx.me ? me.pos : s.pos[p], target = Math.min(1, pos / s.len), prev = l.v;
        if (an.rm || !dt) l.v = target; else l.v += (target - l.v) * (1 - Math.exp(-dt * (p === ctx.me ? 22 : 7)));
        if (Math.abs(target - l.v) < .0005) l.v = target;
        const px = l.v * 32, pct = l.v * 100, sp = dt ? (l.v - prev) / dt : 0;
        l.car.style.left = 'calc(' + pct.toFixed(2) + '% - ' + px.toFixed(1) + 'px)';
        l.bar.style.width = 'calc(' + pct.toFixed(2) + '% - ' + px.toFixed(1) + 'px + ' + (l.v > 0 ? 22 : 0) + 'px)';
        if (!an.rm) {
          const on = sp > .035 ? '1' : '0';
          if (l.car.firstChild.style.opacity !== on) { l.car.firstChild.style.opacity = on; l.car.lastChild.style.opacity = on; }
          if (sp > .02 && now - l.puffT > 120) {
            l.puffT = now; const d = mk('div', 'tr-dust'); d.style.left = 'calc(' + pct.toFixed(2) + '% - ' + px.toFixed(1) + 'px + 2px)'; l.tk.append(d); setTimeout(() => d.remove(), 450);
          }
        }
        const fin = s.fin[p];
        if (fin && !l.fin) { an.play(l.end, 'pop', 300); an.play(l.wp, 'stamp', 300); if (p !== ctx.me) ctx.sfx('pop'); }
        l.fin = !!fin;
        l.r.classList.toggle('fin', !!fin);
        const txt = fin ? ORD[s.order.indexOf(p)] + ' ' + s.wpm[p] : s.phase === 'race' ? String(liveWpm(p)) : '';
        if (l.wp.textContent !== txt) l.wp.textContent = txt;
      });
    }
    function paintCover(){
      const show = s.phase === 'count' || (s.phase === 'race' && s.t < .6) || (s.phase === 'race' && ctx.me >= 0 && s.fin[ctx.me]);
      if (s.phase === 'done') { cover.hidden = true; podium(); return; }
      cover.hidden = !show;
      if (!show) { coverKey = ''; return; }
      const mine = ctx.me >= 0 && s.fin[ctx.me];
      const key = s.phase === 'count' ? 'c' + Math.max(1, Math.ceil(s.cd - .5)) : mine ? 'f' + s.order.indexOf(ctx.me) : 'go';
      if (key === coverKey) return;
      coverKey = key; cover.className = 'tr-cover'; cover.textContent = '';
      let big;
      if (s.phase === 'count') { big = mk('b', '', key.slice(1)); cover.append(big, mk('span', '', 'Tap the text to open the keyboard')); }
      else if (!mine) { cover.classList.add('go'); big = mk('b', '', 'GO'); big.style.fontSize = '64px'; cover.append(big); }
      else { cover.classList.add('go'); big = mk('b', '', ORD[s.order.indexOf(ctx.me)]); cover.append(big, mk('span', '', 'Waiting for the others')); }
      an.play(big, 'stamp', 300);
      if (s.phase === 'count' || !mine) ctx.sfx(key === 'go' ? 'whoosh' : 'tick');
    }
    function podium(){
      if (podBuilt) return;
      podBuilt = true; pod.hidden = false; pod.textContent = ''; input.blur();
      rank(s).forEach((p, i) => {
        const row = mk('div', 'tr-prow'), sw = mk('i'), val = mk('em', '', s.fin[p] ? '0 WPM' : Math.round(100 * s.pos[p] / s.len) + '%');
        sw.style.background = SEAT[p % 8]; row.style.animationDelay = (i * 90) + 'ms';
        row.append(mk('b', '', s.fin[p] ? ORD[s.order.indexOf(p)] : '-'), sw, mk('span', '', nameOf(p) + (p === ctx.me ? ' (you)' : '')), val);
        if (p === ctx.me) row.style.outline = '2px solid #1a1a1a';
        pod.append(row);
        if (s.fin[p]) { val._kaV = 0; setTimeout(() => { an.count(val, s.wpm[p], v => Math.round(v) + ' WPM', 380); }, i * 90 + 180); }
      });
    }
    function stats(){
      const w = ctx.me >= 0 ? liveWpm(ctx.me) : 0, total = me.pos + me.err;
      an.count(gN, s.phase === 'count' ? 0 : w, null, 300); gI.style.width = Math.min(100, w / 120 * 100) + '%';
      k.stats([['WPM', s.phase === 'count' ? 0 : w], ['Accuracy', total ? Math.round(100 * me.pos / total) + '%' : '100%'], ['Done', Math.round(100 * Math.min(1, me.pos / s.len)) + '%']]);
    }
    function frame(now){
      raf = requestAnimationFrame(frame);
      if (!s) return;
      const dt = lastT ? Math.min(.1, (now - lastT) / 1000) : 0; lastT = now;
      paintLanes(dt, now);
    }
    function finishReport(){
      if (reported) return;
      reported = true;
      const r = rank(s), mine = ctx.me >= 0 && s.fin[ctx.me], place = r.indexOf(ctx.me);
      let best = ctx.save.get('best', 0);
      if (mine) { if (s.wpm[ctx.me] > best) best = s.wpm[ctx.me]; ctx.save.set('best', best); }
      if (!mine) ctx.sfx('lose');
      A.ui.report(wrap, {
        title: mine ? 'You finished ' + ORD[s.order.indexOf(ctx.me)] : place === 0 ? 'You led, no finish' : 'Race over',
        sub: mine ? s.wpm[ctx.me] + ' WPM, ' + s.acc[ctx.me] + '% accurate. Best ' + best + ' WPM' : 'Best ' + best + ' WPM',
        stats: r.map(p => [nameOf(p) + (s.fin[p] ? ', ' + s.acc[p] + '% accurate' : ', did not finish'), s.fin[p] ? s.wpm[p] + ' WPM' : Math.round(100 * s.pos[p] / s.len) + '%'])
      });
    }

    ctx.onState(next => {
      const first = !s;
      s = next;
      if (first || spans.length !== s.len) { me = { pos: 0, err: 0 }; build(); }
      if (s.phase !== phase) {
        if (s.phase === 'race') { me = { pos: 0, err: 0 }; streak = 0; stB.hidden = true; paintText(); input.disabled = false; setTimeout(() => input.focus(), 0); }
        phase = s.phase;
      }
      if (ctx.me >= 0 && s.fin[ctx.me] && me.pos < s.len) { me.pos = s.len; paintText(); }
      paintCover(); stats();
      k.note(s.phase === 'race' && ctx.me >= 0 && !s.fin[ctx.me] ? 'Wrong keys do not count. Type the highlighted letter.' : s.phase === 'count' ? 'Get ready' : '');
      if (s.phase === 'done') finishReport();
    });
    frame();
    return { destroy(){ cancelAnimationFrame(raf); if (scrollStop) scrollStop(); clearTimeout(pending); k.destroy(); wrap.remove(); } };
  }

  A.register({
    id: 'typing-race', title: 'Typing Race', tagline: 'Type the text first and cleanly', cat: 'arcade', kind: 'realtime', look: 'paper',
    players: { min: 2, max: 8 }, modes: ['ai', 'party'],
    how: 'Everyone gets the same text. Type it letter by letter; a wrong key does not move you on. Capital letters do not matter unless you turn that option on. First to the end wins, and your words per minute and accuracy are shown afterward.',
    colors: ['#2f8c88', '#0f3a38'],
    options: [
      ...(A.kit && A.kit.animOption ? [A.kit.animOption] : []),
      { id: 'kind', label: 'Text', type: 'select', choices: [{ v: 'sentences', label: 'Sentences' }, { v: 'words', label: 'Word lists' }, { v: 'mixed', label: 'Mixed' }], default: 'sentences' },
      { id: 'punct', label: 'Punctuation', hint: 'Off gives plain words and apostrophes only, no commas or periods', type: 'toggle', default: true },
      { id: 'caps', label: 'Capital letters count', hint: 'On means a lowercase letter will not match a capital', type: 'toggle', default: false },
      { id: 'limit', label: 'Time limit', hint: 'How long the race lasts if nobody finishes', type: 'select', choices: [{ v: 1, label: 'Tight' }, { v: 1.5, label: 'Normal' }, { v: 2.5, label: 'Roomy' }], default: 1.5 },
      { id: 'count', label: 'Countdown', type: 'select', choices: [{ v: 'normal', label: 'Normal' }, { v: 'quick', label: 'Quick' }], default: 'normal' },
      { id: 'size', label: 'Length', type: 'select', choices: [{ v: 'short', label: 'Short' }, { v: 'medium', label: 'Medium' }, { v: 'long', label: 'Long' }], default: 'medium' }
    ],
    cover(){
      const key = (x, y, c, t) => `<rect x="${x}" y="${y}" width="84" height="84" rx="12" fill="${c}" stroke="#1a1a1a" stroke-width="6"/><text x="${x + 42}" y="${y + 58}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="44" fill="#1a1a1a">${t}</text>`;
      return '<svg viewBox="0 0 512 512"><rect width="512" height="512" fill="#faf8f3"/>' + key(74, 90, '#fff', 'T') + key(176, 90, '#e3b23c', 'Y') + key(278, 90, '#fff', 'P') + key(380, 90, '#fff', 'E') +
        '<rect x="62" y="260" width="388" height="40" fill="#fff" stroke="#1a1a1a" stroke-width="6"/><rect x="62" y="260" width="250" height="40" fill="#3b6ea8" stroke="#1a1a1a" stroke-width="6"/>' +
        '<rect x="62" y="330" width="388" height="40" fill="#fff" stroke="#1a1a1a" stroke-width="6"/><rect x="62" y="330" width="170" height="40" fill="#c4503e" stroke="#1a1a1a" stroke-width="6"/>' +
        '<rect x="62" y="400" width="388" height="40" fill="#fff" stroke="#1a1a1a" stroke-width="6"/><rect x="62" y="400" width="110" height="40" fill="#4d8a5c" stroke="#1a1a1a" stroke-width="6"/></svg>';
    },
    init, action, tick, ai, result, mount,
    _: { SENTENCES, WORDS, WORD_THEMES, makeText, LEVELS }
  });
})();
