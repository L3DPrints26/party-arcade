// Aura Wars: an Auralux-style swarm strategy game. Planets make lights; circle them and send them.
(function () {
'use strict';
const W = 900, H = 1200, DT = 1 / 30;
const CLAIM = 30, HP = 30, UP = [0, 40, 60], RATE = [0, 1.1, 1.9, 2.8], SPEED = 95, HIT = 9, CEILING = 1500;
const WORLDS = 12;
const PACE = { calm: .6, normal: 1, fast: 1.5 };
// the computer cannot give orders faster than a person: seconds between any two, per level
const HANDS = [0, 2.5, 2.1, 1.8, 1.1, .8];
// lights guarding their own planet are tougher: every GUARD-th hit on one of them, it survives
const GUARD = 4;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sunR = s => (s.l >= 3 ? 52 : s.l === 2 ? 44 : 36) + (s.f ? 14 : 0);
const claimCost = s => s.f ? CLAIM * 2 : CLAIM;

function rng(seed) { let a = (seed >>> 0) || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- universes ---------- */
// each universe adds one new thing; the last ones mix them
const UNIVERSES = [
  { name: 'First Light', note: 'Learn to swarm', color: '#4fc3ff', has: [] },
  { name: 'The Walls', note: 'Lights must go around', color: '#c7ccd9', has: ['wall'] },
  { name: 'Heavy Gravity', note: 'Wells drag lights in', color: '#b085ff', has: ['well'] },
  { name: 'Push Back', note: 'Repulsors shove lights away', color: '#ff9f5a', has: ['push'] },
  { name: 'Black Holes', note: 'Get too close and they eat you', color: '#8e6bff', has: ['hole'] },
  { name: 'Wormholes', note: 'Shortcuts across the map', color: '#4dffd2', has: ['warp'] },
  { name: 'Solar Wind', note: 'Currents carry lights sideways', color: '#ffe066', has: ['wind'] },
  { name: 'Orbits', note: 'Planets keep moving', color: '#7ee081', has: ['orbit'] },
  { name: 'Nebula', note: 'Thick clouds slow you down', color: '#ff7ac8', has: ['cloud'] },
  { name: 'Turnstiles', note: 'Spinning walls', color: '#ff6b5e', has: ['spin'] },
  { name: 'Fortresses', note: 'Giant planets, hard to take, worth it', color: '#ffc857', has: ['fort', 'wall'] },
  { name: 'Pulsars', note: 'Regular blasts wipe out lights', color: '#66e0ff', has: ['pulsar'] },
  { name: 'The Dark', note: 'You only see near your own', color: '#8a93ad', has: ['fog', 'wall'] },
  { name: 'Flipping Gravity', note: 'Pull turns to push and back', color: '#d58cff', has: ['flip'] },
  { name: 'Chaos', note: 'Everything at once', color: '#ff4f6d', has: ['mix'] }
];
const NEW = [
  'Open space. Claim grey planets, and feed the ones with a ring around them to upgrade them. A bigger planet makes lights faster.',
  'Solid walls. Lights have to fly around them, so the shortest line is not always the shortest trip.',
  'Gravity wells pull passing lights toward their middle and bend their path.',
  'Repulsors shove lights away. Go around, or send more than you think you need.',
  'Black holes swallow any light that gets too close.',
  'Wormholes work one way. Fly into the bright mouth and come out at the quiet ring.',
  'Bands of solar wind carry lights sideways while they cross.',
  'Some planets ride round the middle on fixed circles. Watch the path and send your lights when the planet is close.',
  'Thick clouds slow every light that flies through them.',
  'Long walls that spin. Time your attack for the gap.',
  'Giant planets cost twice as much to claim and make lights much faster.',
  'Pulsars blast everything inside their circle on a steady beat.',
  'You can only see what is near your own planets and lights.',
  'Wells switch between pulling and pushing every few seconds.',
  'A bit of everything from the other universes.'
];
/* ---------- maps ---------- */
// Every world is composed by hand: 'Name|symmetry|planets|things', in units from the middle of the map.
// Symmetry: m = mirrored both ways, r = turned half round, y = turned in thirds, v = mirrored left to right.
// The first planet (two for v) is a home; the rest are empty. '!' giant, '@' rides a circle round the middle ('@-' the other way).
// Things: W wall x1,y1,x2,y2 · T turnstile x,y,length,way · G pull / P push x,y,reach · H black hole x,y
// Q wormhole in x,y out x,y · V wind y,height,way,x,width · C cloud x,y,r · Z pulsar x,y,r
// One block per universe, one line per world. Everything written is copied round by the symmetry.
const MAPS = [
// 1
`One Road|m|0,470 0,230 0,0
Two Lanes|m|0,470 220,270 220,0
Diamond|m|0,470 0,240 300,0
Staircase|r|-230,460 20,340 240,170 0,0
Crossroads|m|0,470 0,210 210,0 0,0 280,350
Great Ring|m|0,470 0,290 260,260 340,0
Hourglass|m|0,470 280,430 150,230 0,0
Two Camps|m|0,470 190,390 200,200 0,0 330,0
Far Flanks|m|0,470 330,330 330,110 0,150
Honeycomb|m|0,470 200,350 100,170 300,170 0,0
Spiral|r|0,470 230,390 330,190 210,10 40,150
First Crown|m|0,470 220,400 0,280 220,180 0,90 330,0`,
// 2
`The Gate|m|0,470 220,260 0,130 330,430|W 90,0,360,0
The Spine|m|0,470 230,0 240,270 0,300|W 0,-190,0,190
Three Doors|m|0,470 0,0 350,0 180,230|W 110,0,260,0
Spoked Wheel|y|0,420 0,0 0,220 200,300|W 0,-130,0,-330
Switchback|r|-250,460 0,330 270,150 0,0 -290,290|W -450,170,90,170
The Keep|m|0,470 0,0 0,300 300,0 280,300|W -100,125,100,125
Three Lanes|m|0,470 0,0 300,0 270,260|W 150,-130,150,130 0,210,0,340
Courtyards|y|0,420 0,0 -200,300 200,300|W -90,200,90,200
Long Way Round|m|0,470 340,0 200,230 0,170 280,420|W -240,0,240,0
Slalom|m|0,470 0,140 300,130 200,390|W 170,270,450,270 -110,0,110,0
Strongrooms|m|0,470 250,200 0,0 250,430|W 160,95,360,95 -90,290,90,290
Four Wards|m|290,430 0,430 290,0 0,0 140,225|W 0,170,0,320 85,0,200,0`,
// 3
`The Sink|m|0,470 0,260 290,0 240,310|G 0,0
Twin Sinks|m|0,470 0,0 0,240 330,250|G 220,0
Slingshot|r|0,470 -250,300 0,160 280,60 270,350|G 170,230 -240,60
Eye of Three|y|0,420 0,210 -200,300 0,-300|G 0,0
Side Pull|m|0,470 0,0 0,230 230,360|G 330,0
The Orrery|m|0,470 0,290 260,230 300,0|G 0,0,260
Four Drains|m|0,470 0,0 0,250 320,0 330,380|G 190,200
Whirl Triangle|y|0,420 0,0 0,210 200,300|G 0,-230
The Ladder|m|0,470 260,0 260,250 0,0|G 0,215
The Pinch|m|0,470 340,0 300,250 0,260|G 130,0
Tide Pools|r|-220,460 60,340 300,200 0,0 -260,230|G -90,170 300,20
Maelstrom|m|290,430 0,430 320,0 130,150|G 0,0,250 150,290`,
// 4
`The Bumper|m|0,470 0,260 270,0 250,310|P 0,0
Gatekeepers|m|0,470 0,0 340,0 200,270|P 180,0
Front Yard|m|0,470 220,380 250,180 0,0|P 0,250
Three Shoves|y|0,420 0,0 0,220 200,300|P 0,-240
Side Rails|m|0,470 0,0 0,240 220,130 270,390|P 350,160
Pinball|m|0,470 0,0 0,260 330,0 320,380|P 180,190
Split Stream|m|0,470 0,300 270,230 330,0|P 0,0,300
Triple Guard|y|0,420 0,0 -200,300 200,300|P 0,170
The Funnel|m|0,470 0,0 0,220 330,130|P 170,300
Guarded Prize|m|0,470 0,0 340,0 0,310 290,340|P 175,165
Offset|r|-230,460 80,350 290,200 0,0 -270,200|P -90,200 230,30
Storm Front|m|290,430 0,430 320,0 0,0|P 0,200 170,0`,
// 5
`Event Horizon|m|0,470 0,260 250,0 250,310|H 0,0
Two Mouths|m|0,470 0,0 0,260 330,200|H 200,0
The Narrows|m|0,470 0,0 0,210 260,300|H 280,0
Hollow Heart|y|0,420 0,220 -200,300 200,300|H 0,0
The Pillar|m|0,470 240,0 250,260 0,0|H 0,230
Four Eyes|m|0,470 0,0 0,310 350,0 300,370|H 190,185
Diagonal|r|-240,460 60,380 280,240 0,0 -270,240|H -130,120 300,10
Three Pits|y|0,420 0,0 0,220 200,300|H 0,-220
Eclipse|m|0,470 0,290 260,250 330,0 0,110|H 160,0
The Gauntlet|m|0,470 340,0 340,230 200,400 0,0|H 150,170
Crossfire|r|0,470 240,380 -250,300 0,150 310,60|H 80,300 -190,60
Singularity|m|290,430 0,430 340,0 0,0 0,190 175,0|H 160,270`,
// 6
`Shortcut|m|0,470 0,240 230,220 0,0|Q 330,380,330,-110
Back Door|m|0,470 200,300 0,130 290,0|Q 340,200,200,-460
Grand Central|m|0,470 0,0 180,200 0,310|Q 350,320,140,0
Three Tunnels|y|0,420 0,0 0,220 200,300|Q -170,230,0,-330
Cross Over|r|0,470 250,360 0,230 -260,200 280,80|Q 340,200,-140,-390
The Long Wall|m|0,470 0,0 320,300 220,130|Q 150,400,330,-60
Outposts|m|0,470 330,440 330,0 0,250|Q 170,340,330,-150
Round Trip|y|0,420 0,0 -200,300 200,300|Q 0,200,0,-340
Leapfrog|m|0,470 0,150 260,150 260,380|Q 130,290,0,0
The Drain|m|0,470 0,310 270,240 350,0 130,100|Q 140,420,0,0
Mirror Gates|r|-230,460 90,370 290,220 0,0 -270,220|Q -100,230,320,-80
Switchboard|m|290,430 0,430 310,0 0,0 150,200|Q 350,250,-120,90`,
// 7
`First Breeze|r|0,470 0,260 270,260 -270,260 0,0|V 140,130,1
Headwinds|r|0,470 230,350 -230,350 300,0 0,150|V 250,140,-1
The Jet Stream|m|0,470 270,0 270,250 0,250|V 0,160,1
Crosswind Three|v|0,470 -300,-330 0,0 0,250 200,200 330,-100 0,-340|V -170,130,1,225,430 -170,130,-1,-225,430
Two Currents|r|0,470 300,330 -300,330 0,220 270,0|V 330,120,1 110,100,-1
Updraft Lanes|m|0,470 0,0 330,0 220,230 220,420|V 120,100,1,225,450 120,100,-1,-225,450
Trade Winds|r|-250,460 40,360 290,240 0,0 -290,200|V 280,130,-1 90,110,1
Three Gusts|v|0,470 -310,-340 0,190 230,330 0,-70 280,-110 0,-330|V 60,150,1,-220,440 60,150,-1,220,440
The Divide|m|0,470 0,300 280,250 150,130 340,0|V 0,150,1,-225,450 0,150,-1,225,450
Whirlwind|r|0,470 230,400 330,180 0,150 -310,260|V 290,110,1 60,90,-1
Gale Force|r|0,470 -280,370 280,370 0,230 300,30 -100,60|V 140,120,1 360,70,-1
Solar Storm|m|290,430 0,430 320,0 0,0 140,210|V 215,120,1,-230,440 215,120,-1,230,440`,
// 8
`First Orbit|r|0,470 230,0@ 270,390 -270,390
The Carousel|r|0,470 250,0@ 125,217@ -125,217@ 0,0
Two Wheels|r|0,470 120,0@ 0,300@- 280,420
Spinning Triad|y|0,420 185,0@ 0,0 200,300
Twin Rings|r|0,470 140,0@ 0,310@- 268,155@- 268,-155@-
Square Dance|m|0,470 198,198@ 0,0 300,430
Moon Pair|r|0,470 250,40@ 90,0@- 260,390 -260,390
Ferry Lines|y|0,420 150,0@ 0,-330 200,300
The Clock|r|0,470 300,0@ 150,260@ -150,260@ 0,110@- 110,0@- 300,390
Counter Spin|m|0,470 92,92@ 300,0@- 270,400
Gyroscope|r|0,470 310,0@ 219,219@ 0,310@ -219,219@ 140,0@-
Grand Orrery|m|290,430 0,0 170,0@ 0,170@ 0,430 340,0`,
// 9
`The Veil|m|0,470 0,250 270,250 290,0|C 0,0,150
Foggy Flanks|m|0,470 0,0 0,230 330,300|C 300,0,165
Clear Channel|m|0,470 0,140 260,360 340,0|C 200,150,130
Three Clouds|y|0,420 0,0 0,220 200,300|C 0,-230,130
Home Haze|m|0,470 220,200 320,0 0,0|C 0,300,140
Checkers|r|-210,460 90,360 280,180 0,0 -280,230|C -120,230,120 120,60,100 250,380,100
The Wide Murk|m|0,470 0,0 310,0 190,310|C 0,170,150 310,190,100
Cloud Ring|y|0,420 0,0 -200,300 200,300|C 0,180,110 0,-170,120
Hidden Garden|m|0,470 0,0 168,0 85,150 300,360|C 0,0,230
Thick and Thin|r|0,470 270,350 -270,350 0,200 300,0|C -150,170,170 330,170,100
Smoke Lanes|m|0,470 0,0 0,310 340,0 240,230|C 140,0,100 140,190,100
Great Nebula|m|290,430 0,430 320,0 0,0 140,210|C 0,0,160 0,300,100 210,0,90`,
// 10
`First Turn|m|0,470 230,200 290,0 0,230|T 0,0,260,1
Two Rotors|m|0,470 0,0 0,250 300,300|T 220,0,240,1
Revolving Doors|m|0,470 0,0 320,0 280,330|T 0,230,230,1
Triple Fan|y|0,420 0,0 0,220 200,300|T 0,-240,220,1
Cogwheels|m|0,470 0,0 0,300 340,0 340,380|T 175,190,210,1
The Mill|r|0,470 280,300 -280,300 0,140 300,0|T -110,250,200,1 160,150,150,-1
Paddle Wall|m|0,470 0,150 240,300 340,0|T 130,0,220,1
Propellers|y|0,420 0,0 -200,300 200,300|T 0,170,170,1
Threshing Floor|m|0,470 0,0 230,140 330,390|T 0,270,220,-1 340,0,180,1
Windmills|r|-230,460 70,370 290,230 0,0 -280,220|T -110,190,220,1 190,60,200,1
Clockwork|m|0,470 0,110 250,230 330,0 200,420|T 130,100,150,1
The Engine|m|290,430 0,430 320,0 130,140|T 0,0,200,1 0,275,190,1`,
// 11
`The Citadel|m|0,470 0,0! 240,250 300,0|W 90,130,200,40
Twin Forts|m|0,470 220,0! 0,230 290,330|W 0,-100,0,100
Behind the Line|m|0,470 0,210! 280,330 300,0|W 120,100,360,100
Three Castles|y|0,420 0,0 0,-250! 200,300|W -80,110,80,110
Gatehouse|m|0,470 0,0! 330,0 220,320|W 140,-110,140,110 70,200,230,200
Corner Keeps|m|0,470 320,320! 0,250 250,0 0,0|W 190,220,190,420
Warden|r|-230,460 0,0! 270,310 60,310 -300,170|W -150,150,40,150 170,-70,170,110
Siege Ring|y|0,420 0,0! -200,300 200,300|W 0,-150,0,-300 -90,220,90,220
Double Bastion|m|0,470 0,150! 280,0 270,330|W 130,50,130,260
The Rampart|m|0,470 330,0! 0,0! 220,260|W 165,-90,165,90 0,200,0,330
Inner Sanctum|m|0,470 0,0! 240,0! 150,290 320,420|W -90,140,90,140 180,120,300,165
Four Crowns|m|290,430 0,0! 0,330! 330,0 150,190|W 0,120,0,210 130,0,230,0`,
// 12
`First Pulse|m|0,470 0,260 280,200 300,0|Z 0,0,160
Two Beats|m|0,470 0,0 0,250 330,290|Z 210,0,150
Safe Harbor|m|0,470 0,0 300,330 150,200|Z 330,0,170
Triple Pulse|y|0,420 0,0 0,220 200,300|Z 0,-300,130
Heartbeat|m|0,470 260,0 230,260 0,0|Z 0,225,130
The Prize|m|0,470 0,0 330,0 160,280 300,420|Z 190,130,120
Lighthouse|r|-240,460 60,380 280,240 -280,220 0,0|Z -90,190,140 260,-10,120
Beacon Triad|y|0,420 -200,300 200,300 0,-230|Z 0,0,150
Strobe|m|0,470 0,0 0,310 330,0 290,350|Z 150,170,130
Sweep|r|0,470 270,360 -270,360 0,180 320,60|Z -170,190,140 120,0,100
Danger Close|m|0,470 220,390 260,190 0,160 340,0 0,0|Z 135,95,95
Supernova|m|290,430 0,430 340,0 0,200 180,0|Z 0,0,150 165,270,90`,
// 13
`Lights Out|m|0,470 0,230 260,200 0,0|W 100,90,330,90
Blind Corners|m|0,470 0,0 300,330 280,0|W 150,130,150,330
The Hallway|m|0,470 0,160 0,0 300,200 300,430|W 150,-200,150,200
Three Shadows|y|0,420 0,0 0,230 200,300|W 0,-120,0,-340 -70,140,70,140
Hide and Seek|r|-250,460 0,340 270,180 0,0 -280,260|W -450,150,-120,150 90,60,90,250
Catacombs|m|0,470 0,0 200,150 340,330 0,300|W 90,230,260,230 270,-80,270,80
The Curtain|m|0,470 0,180 250,250 350,0|W -150,0,150,0 270,110,450,110
Night Watch|y|0,420 -200,300 200,300 0,0|W 0,130,0,230 -70,-150,70,-150
Pitch Black|m|0,470 0,0 260,0 130,230 340,380|W 130,-100,130,100 0,120,0,330
Ambush|r|0,470 270,340 -270,340 0,170 280,0|W -200,230,-60,230 140,90,360,230
The Labyrinth|m|0,470 0,0 340,0 190,200 260,420|W 100,90,100,290 200,100,330,100 0,130,0,250
Midnight|m|290,430 0,430 320,0 0,0 140,215|W 0,130,0,290 80,0,210,0 310,200,450,200`,
// 14
`First Flip|m|0,470 0,260 280,200 290,0|G 0,0,250
Polarity|m|0,470 0,0 0,250 330,300|G 220,0
Push and Pull|r|0,470 270,300 -270,300 0,0|G 200,100 P -140,230
Alternating Three|y|0,420 0,0 0,220 200,300|G 0,-230
The Breathing Ring|m|0,470 0,290 260,240 330,0|G 0,0,260
Checkerboard|r|-230,460 90,370 290,200 0,0 -280,230|G -110,220 P 210,20
Opposites|m|0,470 0,0 330,0 220,330|G 0,230 P 175,0
Tides of Three|y|0,420 0,0 -200,300 200,300|P 0,170
Pendulum Wells|m|0,470 150,150 260,330 340,0|G 0,250 P 0,0
The Reversal|m|0,470 0,230 340,0 330,390 150,0|G 180,200 P 0,0
Inversion|r|0,470 250,360 -270,320 0,170 300,40|G 150,200 -180,50
Polar Finale|m|290,430 0,430 320,0 0,0|G 150,0 P 0,230`,
// 15
`Open Season|m|0,470 0,0! 250,250 330,0|W 90,140,210,140|G 190,0
Wind and Void|r|0,470 270,340 -270,340 0,210 270,0|V 120,110,1|H -100,0
The Short Fuse|m|0,470 0,0 230,200 0,300|Z 330,0,130|Q 330,380,200,-90
Chaos Triad|y|0,420 0,0 0,220 200,300|H 0,-230|C 0,0,120
Merry-Go-Round|r|0,470 260,0@ 130,225@ -130,225@ 0,0|G 290,330 -290,330
Pulse and Murk|m|0,470 0,0 0,250 330,260|Z 220,0,140|C 170,370,100
Meat Grinder|m|0,470 0,170 260,260 340,0|T 190,115,160,1|H 0,0
Wormfront|y|0,420 0,0! -200,300 200,300|W 0,-150,0,-320|Q 0,230,0,-370
Gravity Fort|m|0,470 0,0! 330,0 200,300|P 180,110|W -90,150,90,150
The Crucible|r|-240,460 60,370 280,230 0,0! -280,220|T -120,200,200,1|Z 270,20,110
Last Stand|m|0,470 0,310 260,200 340,0 0,110|H 150,0|C 130,330,90
Heat Death|m|290,430 0,430 340,0! 0,0! 140,220|H 170,0|T 0,285,180,1`
];

const SYM = {
  m: [[-1, 1], [1, -1], [1, 1], [-1, -1]], r: [[1, 1], [-1, -1]], v: [[1, 1], [-1, 1]],
  y: [0, 1, 2].map(k => k * 2 * Math.PI / 3)
};
const parsed = {};
function mapOf(u, w) {
  const key = u + '-' + w;
  if (parsed[key]) return parsed[key];
  const part = MAPS[u - 1].split('\n')[w - 1].split('|');
  const planets = part[2].trim().split(' ').map(t => {
    const m = /^(-?\d+),(-?\d+)(.*)$/.exec(t);
    return { x: +m[1], y: +m[2], f: m[3] === '!' ? 1 : 0, spin: m[3][0] === '@' ? (m[3] === '@-' ? -1 : 1) : 0 };
  });
  const things = [];
  let kind = '';
  for (const t of part.slice(3).join(' ').split(' ')) { if (/^[A-Z]$/.test(t)) kind = t; else if (t) things.push([kind, t.split(',').map(Number)]); }
  const sym = part[1], homes = sym === 'v' ? 2 : 1;
  const seats = copies(sym, planets.slice(0, homes).map(p => [p.x, p.y])).length;
  markUpgrades(planets, homes, sym, u, w);
  return (parsed[key] = { name: part[0], sym, planets, homes, seats, things });
}
// Only some planets can be upgraded. It is set on the written planet, so every side gets the same.
// Home planets can, except on world 7 from the third universe on: there the nearest empty one can instead.
function markUpgrades(planets, homes, sym, u, w) {
  const homeUp = !(u > 2 && w === 7), rest = planets.slice(homes);
  planets.forEach((p, i) => { p.g = i < homes ? (homeUp ? 1 : 0) : p.f || (i - homes + u + w) % 3 === 0 ? 1 : 0; });
  if (!homeUp) {
    const h = planets[0], far = p => Math.min(...copies(sym, [[p.x, p.y]]).map(q => Math.hypot(q[0] - h.x, q[1] - h.y)));
    rest.slice().sort((a, b) => far(a) - far(b))[0].g = 1;
  } else if (rest.length && !rest.some(p => p.g)) rest[(u + w) % rest.length].g = 1;
  // and something always stays plain
  if (planets.every(p => p.g)) rest.filter(p => !p.f).pop().g = 0;
}
// the places a point ends up, each with the transform that put it there
function moveBy(sym, k, x, y) {
  if (sym === 'y') { const c = Math.cos(SYM.y[k]), s = Math.sin(SYM.y[k]); return [x * c - y * s, x * s + y * c]; }
  return [x * SYM[sym][k][0], y * SYM[sym][k][1]];
}
function copies(sym, points) {
  const out = [];
  for (const p of points) for (let k = 0; k < SYM[sym].length; k++) {
    const q = moveBy(sym, k, p[0], p[1]);
    if (!out.some(o => Math.abs(o[0] - q[0]) < 3 && Math.abs(o[1] - q[1]) < 3)) out.push([q[0], q[1], k, p]);
  }
  return out;
}
// turn a written map into planets and things; `hard` (0..1) only changes how strong the things are
function build(map, hard, flip, fog) {
  const sym = map.sym, cx = W / 2, cy = sym === 'y' ? H / 2 + 40 : H / 2;
  const X = { walls: [], spins: [], wells: [], holes: [], warps: [], winds: [], clouds: [], pulsars: [], tracks: [], orbit: 0, flip: flip ? 8 : 0, fog: fog ? 1 : 0 };
  const at = (x, y) => [Math.round(cx + x), Math.round(cy + y)];
  const suns = [], homes = [];
  map.planets.forEach((p, i) => {
    for (const q of copies(sym, [[p.x, p.y]])) {
      const xy = at(q[0], q[1]), s = { x: xy[0], y: xy[1], o: -1, l: 0, h: 0, u: 0, c: -1, a: 0, f: p.f, g: p.g };
      if (p.spin) {
        // everything on one circle turns at the same speed, so the spacing never changes
        const d = Math.hypot(q[0], q[1]), speed = Math.round((.09 + hard * .04) * p.spin * 1000) / 1000;
        s.orb = [cx, cy, d, Math.atan2(q[1], q[0]), speed];
        if (!X.tracks.some(t => Math.abs(t[2] - d) < 3)) X.tracks.push([cx, cy, Math.round(d), speed]);
        X.orbit = 1;
      }
      if (i < map.homes) homes.push(suns.length);
      suns.push(s);
    }
  });
  const seen = {};
  const once = (kind, vals) => { const k = kind + vals.map(Math.round).join(); if (seen[k]) return false; return (seen[k] = true); };
  const n = SYM[sym].length;
  for (const [kind, v] of map.things) for (let k = 0; k < n; k++) {
    const move = (x, y) => moveBy(sym, k, x, y), p = move(v[0], v[1]), xy = at(p[0], p[1]);
    if (kind === 'W') {
      const q = move(v[2], v[3]), a = xy, b = at(q[0], q[1]), turned = a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);
      if (once('W', turned ? b.concat(a) : a.concat(b))) X.walls.push(a.concat(b));
    } else if (kind === 'Q') {
      const q = move(v[2], v[3]), b = at(q[0], q[1]);
      if (once('Q', xy.concat(b))) X.warps.push(xy.concat(b));
    } else if (kind === 'V') {
      // wind only follows the move from one player's side to the other
      if (k > 1 || (sym === 'v' && k) || sym === 'y') continue;
      const turn = k && sym === 'r' ? -1 : 1, wide = v[4] || W, x = W / 2 + (v[3] || 0) * turn, y = H / 2 + v[0] * (k ? -1 : 1);
      if (once('V', [x, y])) X.winds.push([Math.round(x - wide / 2), Math.round(y - v[1] / 2), wide, v[1], Math.round((40 + hard * 25) * v[2] * turn), 0]);
    } else if (once(kind, xy)) {
      if (kind === 'T') {
        const way = sym === 'm' ? SYM.m[k][0] * SYM.m[k][1] : sym === 'v' && k ? -1 : 1, d = move(1, 0);
        X.spins.push([xy[0], xy[1], v[2], Math.atan2(d[1], d[0]), (.35 + hard * .4) * v[3] * way]);
      }
      if (kind === 'G') X.wells.push([xy[0], xy[1], v[2] || 210, Math.round(48 + hard * 18)]);
      if (kind === 'P') X.wells.push([xy[0], xy[1], v[2] || 190, -Math.round(55 + hard * 20)]);
      if (kind === 'H') X.holes.push([xy[0], xy[1], 34 + Math.round(hard * 12)]);
      if (kind === 'C') X.clouds.push([xy[0], xy[1], v[2]]);
      if (kind === 'Z') X.pulsars.push([xy[0], xy[1], v[2], Math.round((9 - hard * 2.5) * 10) / 10, 0]);
    }
  }
  return { suns, homes, x: X };
}
// a map for a free-for-all or a computer match: right number of homes, size as asked
function pickMap(u, seats, size, seed) {
  const find = uu => { const out = []; for (let w = 1; w <= WORLDS; w++) { const m = mapOf(uu, w); if (m.seats === seats) out.push(m); } return out; };
  let list = find(u);
  // the first universe has no crowded maps of its own: borrow the wall maps without their walls
  if (!list.length) list = find(2).map(m => Object.assign({}, m, { things: [] }));
  const count = m => copies(m.sym, m.planets.map(p => [p.x, p.y])).length;
  list.sort((a, b) => count(a) - count(b));
  const third = Math.max(1, Math.round(list.length / 3)), from = size <= 2 ? 0 : size >= 6 ? list.length - third : Math.floor((list.length - third) / 2);
  return list[from + seed % third];
}

// distance from point to a segment
function segDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, t = clamp(((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(px - x1 - dx * t, py - y1 - dy * t);
}
const crosses = (ax, ay, bx, by, w) => {
  const d = (x1, y1, x2, y2, x3, y3) => (x2 - x1) * (y3 - y1) - (y2 - y1) * (x3 - x1);
  const a = d(w[0], w[1], w[2], w[3], ax, ay), b = d(w[0], w[1], w[2], w[3], bx, by);
  if (a * b > 0) return false;
  return d(ax, ay, bx, by, w[0], w[1]) * d(ax, ay, bx, by, w[2], w[3]) <= 0;
};

// walls right now, spinning ones included
function wallsOf(S) {
  const X = S.x;
  if (!X.spins.length) return X.walls;
  return X.walls.concat(X.spins.map(p => { const a = p[3] + p[4] * S.t, dx = Math.cos(a) * p[2] / 2, dy = Math.sin(a) * p[2] / 2; return [p[0] - dx, p[1] - dy, p[0] + dx, p[1] + dy]; }));
}
// where a light should head this instant to get to (gx, gy)
function route(S, walls, u, gx, gy) {
  let tx = gx, ty = gy;
  const X = S.x;
  if (X.warps.length && !(u[8] > S.t)) {
    let best = Math.hypot(gx - u[0], gy - u[1]) * .75;
    for (const w of X.warps) { const d = Math.hypot(w[0] - u[0], w[1] - u[1]) + Math.hypot(gx - w[2], gy - w[3]); if (d < best) { best = d; tx = w[0]; ty = w[1]; } }
  }
  for (let pass = 0; pass < 2; pass++) {
    let hit = null, near = 1e9;
    for (const w of walls) if (crosses(u[0], u[1], tx, ty, w)) { const d = segDist(u[0], u[1], w[0], w[1], w[2], w[3]); if (d < near) { near = d; hit = w; } }
    if (!hit) break;
    const len = Math.hypot(hit[2] - hit[0], hit[3] - hit[1]) || 1, ex = (hit[2] - hit[0]) / len * 30, ey = (hit[3] - hit[1]) / len * 30;
    const a = [hit[0] - ex, hit[1] - ey], b = [hit[2] + ex, hit[3] + ey];
    const cost = p => Math.hypot(p[0] - u[0], p[1] - u[1]) + Math.hypot(tx - p[0], ty - p[1]) + (p[0] < 8 || p[0] > W - 8 || p[1] < 8 || p[1] > H - 8 ? 1e5 : 0);
    const q = cost(a) < cost(b) ? a : b;
    tx = q[0]; ty = q[1];
  }
  for (const h of X.holes) {
    const keep = h[2] + 34;
    if (segDist(h[0], h[1], u[0], u[1], tx, ty) >= keep || Math.hypot(tx - h[0], ty - h[1]) < keep) continue;
    const dx = tx - u[0], dy = ty - u[1], d = Math.hypot(dx, dy) || 1, side = (h[0] - u[0]) * dy - (h[1] - u[1]) * dx > 0 ? 1 : -1;
    tx = h[0] - dy / d * side * (keep + 24); ty = h[1] + dx / d * side * (keep + 24);
  }
  return [tx, ty];
}

// put the moving planets where they belong at time S.t
function place(S) {
  for (const s of S.suns) {
    const o = s.orb;
    if (!o) continue;
    const a = o[3] + o[4] * S.t;
    s.x = o[0] + Math.cos(a) * o[2]; s.y = o[1] + Math.sin(a) * o[2];
  }
}

/* ---------- rules ---------- */
// a light: [x, y, owner, goal x, goal y, goal planet, vx, vy, warp cooldown, planet it circles, id, bounce until]
const AGGRO = 90, LEASH = 190, BOUNCE = .45;
function create(n, active, cfg) {
  const seats = Math.max(2, active.length), map = cfg.map || pickMap(1, seats, cfg.neutrals, cfg.seed);
  const m = build(map, cfg.hard || 0, cfg.flip, cfg.fog);
  const S = { t: 0, pace: cfg.pace || 1, held: 0, act: Array(n).fill(0), n, suns: m.suns, u: [], live: Array(n).fill(false), rate: cfg.rate || 1, boost: cfg.boost || [], limit: cfg.limit || 420, w: null, bot: Array(n).fill(0), feed: Array(n).fill(0), seen: Array(n).fill(0), st: Array.from({ length: n }, () => ({ taken: 0, up: 0, lost: 0 })), who: active.slice(), hist: [], every: 2, next: 2, alarm: null, fx: [], fxn: 0, seed: cfg.seed, k: 0, x: m.x };
  active.forEach((p, i) => {
    const s = S.suns[m.homes[i]];
    s.o = p; s.l = 1; s.h = HP; S.live[p] = true;
    for (let j = 0; j < 24; j++) spawn(S, p, m.homes[i]);
  });
  sample(S);
  return S;
}
function jitter(S) { S.k = (S.k + 1) % 100000; const a = S.k * 2.39996, r = 8 + (S.k * 37 % 46); return [Math.cos(a) * r, Math.sin(a) * r]; }
// where a light circling planet s belongs at time t: three tilted ellipses, like an atom
function orbitPoint(s, id, t) {
  const ring = id % 3, rot = ring * Math.PI / 3 + .5, a = sunR(s) + 26 + (id % 9) * 3.5, b = a * .38;
  const th = id * 2.39996 + t * (ring === 1 ? -1.05 : 1.05), x = Math.cos(th) * a, y = Math.sin(th) * b;
  return [s.x + x * Math.cos(rot) - y * Math.sin(rot), s.y + x * Math.sin(rot) + y * Math.cos(rot)];
}
function spawn(S, p, i) {
  const s = S.suns[i];
  jitter(S);
  const id = S.k, q = orbitPoint(s, id, S.t);
  S.u.push([(s.x + q[0]) / 2, (s.y + q[1]) / 2, p, q[0], q[1], -1, 0, 0, 0, i, id, 0]);
}
const countOf = (S, p) => { let c = 0; for (const u of S.u) if (u[2] === p) c++; return c; };
// one point of the strength graph: lights plus what each side's planets are worth
function sample(S) {
  const v = Array(S.n).fill(0);
  for (const u of S.u) v[u[2]]++;
  for (const s of S.suns) if (s.o >= 0) v[s.o] += s.l * CLAIM;
  S.hist.push(v);
  // long battles keep every other point, so the record stays small
  if (S.hist.length > 120) { S.hist = S.hist.filter((x, i) => i % 2 === 0); S.every *= 2; }
}

// send lights of player p: those circling the planets in a.from, plus those within a.r of (a.x, a.y)
function order(S, p, a) {
  if (!a || a.k !== 'go' || S.w !== null || !S.live[p]) return false;
  const r = a.r || 0, from = Array.isArray(a.from) ? a.from.slice(0, 40) : [];
  if (![a.x || 0, a.y || 0, r, a.tx, a.ty].every(Number.isFinite) || r < 0 || r > 3000) return false;
  const tx = clamp(a.tx, 0, W), ty = clamp(a.ty, 0, H), part = clamp(Number.isFinite(a.part) ? a.part : 1, .05, 1);
  let target = Number.isInteger(a.to) && S.suns[a.to] ? a.to : -1;
  if (target < 0) for (let i = 0; i < S.suns.length; i++) { const s = S.suns[i]; if (Math.hypot(s.x - tx, s.y - ty) < sunR(s) + 22) { target = i; break; } }
  let all = 0;
  const mine = [];
  for (const u of S.u) {
    if (u[2] !== p) continue;
    all++;
    if ((u[9] >= 0 && from.indexOf(u[9]) >= 0) || (r > 0 && (u[0] - a.x) ** 2 + (u[1] - a.y) ** 2 <= r * r)) mine.push(u);
  }
  const take = Math.round(mine.length * part);
  if (!take) return false;
  for (let i = 0; i < take; i++) {
    const u = mine[i], j = jitter(S);
    if (target >= 0) { const s = S.suns[target]; u[3] = s.x + j[0] * .3; u[4] = s.y + j[1] * .3; }
    else { u[3] = clamp(tx + j[0] * .8, 3, W - 3); u[4] = clamp(ty + j[1] * .8, 3, H - 3); }
    u[5] = target; u[9] = -1; u[11] = 0;
  }
  // a big move leaves home open, and the computer may notice
  if (take >= Math.max(14, all * .45)) S.alarm = { p, id: (S.alarm ? S.alarm.id : 0) + 1, t: S.t, to: target };
  return true;
}
// a light reaches the planet it was sent to: returns true when it is used up
function arrive(S, u, s) {
  const p = u[2];
  if (s.o === p) {
    if (s.h < HP) { s.h++; return true; }
    if (s.g && s.l < 3) { if (++s.u >= UP[s.l]) { s.l++; s.u = 0; s.a = S.t; S.st[p].up++; } return true; }
    return false;
  }
  if (s.o >= 0) { s.u = 0; if (--s.h <= 0) { s.o = -1; s.l = 0; s.h = 0; s.c = -1; s.a = S.t; } return true; }
  if (s.c !== p && s.h > 0) { s.h--; return true; }
  s.c = p;
  if (++s.h >= claimCost(s)) { s.o = p; s.l = 1; s.h = HP; s.u = 0; s.a = S.t; S.st[p].taken++; }
  return true;
}
const guarding = (S, u) => u[9] >= 0 && S.suns[u[9]].o === u[2];
const burst = (S, u) => { S.fx.push([u[0] | 0, u[1] | 0, u[2], ++S.fxn, S.t]); };
function advance(S, dt) {
  if (S.w !== null) return S;
  S.t += dt;
  const dead = new Set(), have = Array(S.n).fill(0);
  for (const u of S.u) have[u[2]]++;
  const X = S.x;
  if (X.orbit) place(S);
  S.suns.forEach((s, i) => {
    if (s.o < 0) return;
    s.p = (s.p || 0) + dt * RATE[s.l] * (s.f ? 1.8 : 1) * S.rate * (1 + (S.boost[s.o] || 0));
    while (s.p >= 1) { s.p -= 1; if (have[s.o] < CEILING) { spawn(S, s.o, i); have[s.o]++; } }
  });
  const walls = wallsOf(S), flip = X.flip && Math.floor(S.t / X.flip) % 2 ? -1 : 1;
  const blast = X.pulsars.filter(p => Math.floor((S.t + p[4]) / p[3]) !== Math.floor((S.t - dt + p[4]) / p[3]));
  const around = new Map();
  for (const u of S.u) { const key = (u[0] / AGGRO | 0) + 64 * (u[1] / AGGRO | 0); let g = around.get(key); if (!g) around.set(key, g = { m: 0, a: [] }); g.m |= 1 << u[2]; g.a.push(u); }
  // the closest enemy an idle light can see
  const spotted = u => {
    const cx = u[0] / AGGRO | 0, cy = u[1] / AGGRO | 0;
    let best = null, near = AGGRO * AGGRO;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const g = around.get(cx + i + 64 * (cy + j));
      if (!g || !(g.m & ~(1 << u[2]))) continue;
      const step = 1 + (g.a.length >> 5);
      for (let k = u[10] % step; k < g.a.length; k += step) { const v = g.a[k]; if (v[2] !== u[2]) { const d = (v[0] - u[0]) ** 2 + (v[1] - u[1]) ** 2; if (d < near) { near = d; best = v; } } }
    }
    return best;
  };
  const cell = 24, grid = new Map();
  for (const u of S.u) {
    const ox = u[0], oy = u[1];
    let speed = SPEED;
    for (const c of X.clouds) if ((u[0] - c[0]) ** 2 + (u[1] - c[1]) ** 2 < c[2] * c[2]) { speed = SPEED * .42; break; }
    if (u[9] >= 0) { const o = S.suns[u[9]].o; if (o >= 0 && o !== u[2]) { u[9] = -1; u[3] = u[0]; u[4] = u[1]; } }
    let goalX = u[3], goalY = u[4], top = speed, ease = 3, chasing = false;
    if (u[11] > S.t && u[9] >= 0) {
      // pushed into a full planet: spring back out
      const a = u[10] * 2.39996, v = 230 * (u[11] - S.t) / BOUNCE;
      u[0] += Math.cos(a) * v * dt; u[1] += Math.sin(a) * v * dt;
      goalX = u[0]; goalY = u[1];
    } else if (u[5] >= 0) {
      const s = S.suns[u[5]]; goalX = u[3] = s.x; goalY = u[4] = s.y;
    } else {
      const home = u[9] >= 0 ? S.suns[u[9]] : null, foe = spotted(u);
      if (foe && Math.hypot(foe[0] - (home ? home.x : u[3]), foe[1] - (home ? home.y : u[4])) < LEASH) { goalX = foe[0]; goalY = foe[1]; ease = 12; chasing = true; }
      else if (home) { const q = orbitPoint(home, u[10], S.t); goalX = u[3] = q[0]; goalY = u[4] = q[1]; top = speed * 1.35; ease = 9; }
    }
    const dx = goalX - u[0], dy = goalY - u[1], d = Math.hypot(dx, dy);
    if (d > (u[9] >= 0 || chasing ? .5 : 3)) {
      const far = d > 70 || u[5] >= 0;
      const t = far && (walls.length || X.warps.length || X.holes.length) ? route(S, walls, u, goalX, goalY) : [goalX, goalY];
      const ax = t[0] - u[0], ay = t[1] - u[1], ad = Math.hypot(ax, ay) || 1, v = Math.min(top, d * ease + (u[9] >= 0 ? 4 : 12));
      u[0] += ax / ad * Math.min(ad, v * dt); u[1] += ay / ad * Math.min(ad, v * dt);
    } else if (u[5] < 0 && u[9] < 0 && !chasing) {
      // arrived out in space: settle round one of your planets if it is close, otherwise float
      for (let i = 0; i < S.suns.length; i++) { const s = S.suns[i]; if (s.o === u[2] && (s.x - u[0]) ** 2 + (s.y - u[1]) ** 2 < (sunR(s) + 95) ** 2) { u[9] = i; break; } }
      if (u[9] < 0) { const j = jitter(S); u[3] += j[0] * .12; u[4] += j[1] * .12; }
    }
    // loose lights ride along with a moving planet they are heading round
    for (const g of X.wells) {
      const gx = g[0] - u[0], gy = g[1] - u[1], gd = Math.hypot(gx, gy);
      if (gd < g[2] && gd > 6) { const f = g[3] * flip * (1 - gd / g[2]) * dt / gd; u[0] += gx * f; u[1] += gy * f; }
    }
    for (const w of X.winds) if (u[1] > w[1] && u[1] < w[1] + w[3] && u[0] >= w[0] && u[0] <= w[0] + w[2] && d > 8) u[0] += w[4] * dt;
    let eaten = false;
    for (const h of X.holes) {
      const gx = h[0] - u[0], gy = h[1] - u[1], gd = Math.hypot(gx, gy);
      if (gd < h[2]) eaten = true;
      else if (gd < h[2] * 4) { const f = 30 * (1 - gd / (h[2] * 4)) * dt / gd; u[0] += gx * f; u[1] += gy * f; }
    }
    for (const p of blast) if ((u[0] - p[0]) ** 2 + (u[1] - p[1]) ** 2 < p[2] * p[2]) eaten = true;
    if (eaten) { dead.add(u); S.st[u[2]].lost++; burst(S, u); continue; }
    if (u[0] < 3) u[0] = 3; else if (u[0] > W - 3) u[0] = W - 3;
    if (u[1] < 3) u[1] = 3; else if (u[1] > H - 3) u[1] = H - 3;
    // walls are solid: slide along instead of passing through
    for (const w of walls) if (crosses(ox, oy, u[0], u[1], w)) {
      const len = Math.hypot(w[2] - w[0], w[3] - w[1]) || 1, tx = (w[2] - w[0]) / len, ty = (w[3] - w[1]) / len;
      const along = (u[0] - ox) * tx + (u[1] - oy) * ty;
      u[0] = ox + tx * along; u[1] = oy + ty * along;
      if (crosses(ox, oy, u[0], u[1], w)) { u[0] = ox; u[1] = oy; }
      break;
    }
    if (X.warps.length && !(u[8] > S.t) && u[9] < 0) for (const w of X.warps) {
      if ((u[0] - w[0]) ** 2 + (u[1] - w[1]) ** 2 > 900) continue;
      const aimed = u[5] < 0 && Math.hypot(u[3] - w[0], u[4] - w[1]) < 90, j = jitter(S);
      u[0] = w[2] + j[0] * .4; u[1] = w[3] + j[1] * .4; u[8] = S.t + 2;
      if (aimed) { u[3] = w[2] + j[0] * 1.6; u[4] = w[3] + j[1] * 1.6; }
      break;
    }
    u[6] = (u[0] - ox) / dt; u[7] = (u[1] - oy) / dt;
    if (Math.abs(u[6]) > 300 || Math.abs(u[7]) > 300) u[6] = u[7] = 0;
    if (u[5] >= 0) {
      const i = u[5], s = S.suns[i], full = s.o === u[2] && s.h >= HP && (s.l >= 3 || !s.g);
      if (Math.hypot(s.x - u[0], s.y - u[1]) < sunR(s) * (full ? .3 : .8)) {
        if (arrive(S, u, s)) { dead.add(u); continue; }
        u[5] = -1; u[9] = i; u[11] = S.t + BOUNCE;
      }
    }
    const key = (u[0] / cell | 0) + 64 * (u[1] / cell | 0);
    let g = grid.get(key); if (!g) { grid.set(key, g = []); g.m = 0; } g.m |= 1 << u[2]; g.push(u);
  }
  // two enemy lights that touch both disappear
  for (const [key, g] of grid) for (const u of g) {
    if (dead.has(u)) continue;
    outer: for (const off of [0, 1, 63, 64, 65]) {
      const o = grid.get(key + off); if (!o || !(o.m & ~(1 << u[2]))) continue;
      for (const v of o) if (v[2] !== u[2] && !dead.has(v) && Math.abs(u[0] - v[0]) < HIT && Math.abs(u[1] - v[1]) < HIT) {
        const hu = guarding(S, u), saved = hu !== guarding(S, v) && ++S.held % GUARD === 0 ? (hu ? u : v) : null;
        for (const q of [u, v]) if (q !== saved) { dead.add(q); S.st[q[2]].lost++; }
        burst(S, u); break outer;
      }
    }
  }
  if (dead.size) S.u = S.u.filter(u => !dead.has(u));
  while (S.fx.length && (S.fx[0][4] < S.t - .25 || S.fx.length > 60)) S.fx.shift();
  // who is still in it
  for (let p = 0; p < S.n; p++) if (S.live[p] && !S.suns.some(s => s.o === p) && countOf(S, p) < 1) S.live[p] = false;
  const left = S.live.map((v, i) => v ? i : -1).filter(i => i >= 0);
  if (left.length <= 1) S.w = left.length ? left[0] : -1;
  else if (S.t >= S.limit) {
    const score = p => S.suns.reduce((n, s) => n + (s.o === p ? s.l * 60 : 0), 0) + countOf(S, p);
    const best = left.slice().sort((a, b) => score(b) - score(a));
    S.w = score(best[0]) === score(best[1]) ? -1 : best[0];
  }
  if (S.w !== null) sample(S);
  else if (S.t >= S.next) { sample(S); S.next += S.every; }
  return S;
}

/* ---------- computer player ---------- */
// feed: how many lights must be waiting on a planet before it is upgraded. open: upgrades home before anything else.
const BRAIN = [null,
  { every: 5.2, part: .45, slip: .6, raid: 0, feed: 0, open: 0 },
  { every: 3.6, part: .6, slip: .35, raid: 45, feed: 32, open: 0 },
  { every: 2.4, part: .75, slip: .15, raid: 65, feed: 24, open: 20 },
  { every: 1.9, part: .75, slip: .1, raid: 80, feed: 18, open: 23, grab: 16 },
  { every: 1.5, part: .75, slip: .05, raid: 90, feed: 20, open: 26, grab: 30 }];
// lights of player p waiting round each planet, and enemy lights close to it
function around(S, p) {
  const force = S.suns.map(() => 0), threat = S.suns.map(() => 0);
  for (const u of S.u) {
    if (u[2] === p) { if (u[9] >= 0 && u[5] < 0) force[u[9]]++; }
    else for (let i = 0; i < S.suns.length; i++) if (Math.abs(u[0] - S.suns[i].x) < 150 && Math.abs(u[1] - S.suns[i].y) < 150) threat[i]++;
  }
  return { force, threat };
}
const canGrow = (s, p) => s.o === p && s.g && s.l < 3;
const feedOrder = (S, i) => ({ k: 'go', from: [i], to: i, tx: S.suns[i].x, ty: S.suns[i].y });
// someone just sent a big group away: hit their emptiest planet from one of ours close by
function raid(S, p, victim, busy) {
  const guard = S.suns.map(() => 0), force = S.suns.map(() => 0);
  for (const u of S.u) {
    if (u[2] === p) { if (u[9] >= 0) force[u[9]]++; }
    else if (u[2] === victim && u[5] < 0 && (u[9] >= 0 || Math.abs(u[3] - u[0]) + Math.abs(u[4] - u[1]) < 50)) for (let i = 0; i < S.suns.length; i++) if (Math.abs(u[0] - S.suns[i].x) < 120 && Math.abs(u[1] - S.suns[i].y) < 120) guard[i]++;
  }
  let best = null, score = 1e9;
  S.suns.forEach((t, j) => {
    if (t.o !== victim || j === busy) return;
    S.suns.forEach((s, i) => {
      if (force[i] < 10 || force[i] < guard[j] + 6) return;
      const v = Math.hypot(s.x - t.x, s.y - t.y) + guard[j] * 14 - force[i] * 2;
      if (v < score) { score = v; best = { k: 'go', from: [i], to: j, tx: t.x, ty: t.y, part: .9 }; }
    });
  });
  return best;
}
function think(S, p, diff) {
  const level = clamp(diff | 0 || 3, 1, 5);
  if (S.w !== null || !S.live[p] || S.t < S.act[p]) return null;
  const a = decide(S, p, level);
  if (a) S.act[p] = S.t + HANDS[level];
  return a;
}
function decide(S, p, level) {
  const B = BRAIN[level];
  const al = S.alarm;
  if (B.raid && al && al.p !== p && S.seen[p] !== al.id && S.t - al.t > 1.4 - level * .22 && S.t - al.t < 3) {
    S.seen[p] = al.id;
    if ((al.id * 37 + p * 53 + S.seed) % 100 < B.raid) { const a = raid(S, p, al.p, al.to); if (a) return a; }
  }
  // the opening: while it is quiet, push everything into the first upgrade
  if (S.t < B.open && S.suns.some(s => canGrow(s, p) && s.l === 1) && S.t >= S.feed[p]) {
    const i = S.suns.findIndex(s => canGrow(s, p) && s.l === 1);
    if (i >= 0) {
      const A = around(S, p);
      if (A.threat[i] <= 4) {
        S.feed[p] = S.t + 1.2;
        S.bot[p] = Math.max(S.bot[p], S.t + 1.3);          // nothing else leaves while it fills
        return A.force[i] >= 6 ? feedOrder(S, i) : null;
      }
    }
  } else if (B.feed && S.t >= S.feed[p]) {
    // later on: any quiet planet with lights to spare grows
    S.feed[p] = S.t + B.every;
    const A = around(S, p);
    let best = -1;
    S.suns.forEach((s, i) => { if (canGrow(s, p) && s.h >= HP && A.threat[i] <= 4 && A.force[i] >= B.feed && (best < 0 || s.l < S.suns[best].l || (s.l === S.suns[best].l && A.force[i] > A.force[best]))) best = i; });
    if (best >= 0) return feedOrder(S, best);
  }
  if (S.t < S.bot[p]) return null;
  S.bot[p] = S.t + B.every * (.8 + ((S.k * 13 + p * 7) % 10) / 25);
  const mine = S.u.filter(u => u[2] === p);
  if (mine.length < 8) return null;
  // the biggest group is the one around the planet or point with most lights nearby
  let from = null, most = 0;
  for (let i = 0; i < mine.length; i += Math.max(1, mine.length / 12 | 0)) {
    const a = mine[i]; let c = 0;
    for (const b of mine) if (Math.abs(a[0] - b[0]) < 110 && Math.abs(a[1] - b[1]) < 110) c++;
    if (c > most) { most = c; from = a; }
  }
  // full up, or far ahead: throw everything at the weakest enemy planet
  const theirs = S.u.length - mine.length;
  if (level >= 2 && (mine.length > 170 || mine.length > theirs * 1.8 + 30)) {
    let weak = null, w = 1e9;
    for (const s of S.suns) if (s.o >= 0 && s.o !== p) { const v = s.h + s.l * 15 + Math.hypot(s.x - mine[0][0], s.y - mine[0][1]) * .04; if (v < w) { w = v; weak = s; } }
    if (!weak) { const u = S.u.find(x => x[2] !== p); if (u) weak = { x: u[0], y: u[1] }; }
    if (weak) return { k: 'go', x: W / 2, y: H / 2, r: 3000, tx: weak.x, ty: weak.y, part: level >= 4 ? .85 : .8 };
  }
  const send = most * B.part;
  let best = null, score = -1e9, bestGuard = 0;
  for (const s of S.suns) {
    const d = Math.hypot(s.x - from[0], s.y - from[1]);
    let guard = 0;
    for (const u of S.u) if (u[2] !== p && Math.abs(u[0] - s.x) < 100 && Math.abs(u[1] - s.y) < 100) guard++;
    let v;
    if (s.o === p) {
      if (guard > 6) v = 120 + guard;                          // defend
      else if (s.h < HP) v = 55;
      else if (s.g && s.l < 3) v = send >= 14 && level > 1 ? 62 - s.l * 8 : -50;   // upgrade
      else continue;
    } else if (s.o < 0) v = 90 - (claimCost(s) - s.h) * .3 - guard + (send > claimCost(s) - s.h ? 25 : -20) + (s.f ? 12 : 0) + (B.grab || 0);
    else v = (send > s.h + guard + 6 ? 110 : 10) - s.h * .4 - guard - s.l * 4;
    v -= d * .07;
    if (B.slip) v += (((S.k + s.x * 7 + s.y) % 101) / 101 - .5) * 220 * B.slip;
    if (v > score) { score = v; best = s; bestGuard = guard; }
  }
  // nobody left to take on a planet: hunt the stray lights
  if (!S.suns.some(s => s.o !== p)) best = null;
  const foe = S.u.find(u => u[2] !== p);
  let t = best || (foe ? { x: foe[0], y: foe[1] } : null);
  if (!t) return null;
  // defending means standing guard beside the planet, not feeding it
  if (best && best.o === p && bestGuard > 6) t = { x: best.x, y: clamp(best.y + (best.y > H / 2 ? -1 : 1) * (sunR(best) + 45), 5, H - 5) };
  return { k: 'go', from: from[9] >= 0 ? [from[9]] : [], x: from[0], y: from[1], r: from[9] >= 0 ? 60 : 150, tx: t.x, ty: t.y, part: B.part };
}

/* ---------- what the screen needs (small, for the network) ---------- */
// a big battle is a thousand lights sent 30 times a second: seven characters each instead of about twenty
const CH = v => String.fromCharCode(v === 57 ? 126 : 35 + v);      // 57 would be a backslash, which JSON doubles
const NUM = (s, i) => { const c = s.charCodeAt(i); return c === 126 ? 57 : c - 35; };
function pack(u) {
  const out = [];
  for (let k = 0; k < u.length; k += 6) {
    const a = clamp(u[k], 0, 1023) | clamp(u[k + 1], 0, 2047) << 10 | u[k + 4] << 21;
    const b = clamp(Math.round(u[k + 2] / 6) + 32, 0, 63) | clamp(Math.round(u[k + 3] / 6) + 32, 0, 63) << 6 | (u[k + 5] + 1) << 12;
    out.push(CH(a & 63) + CH(a >> 6 & 63) + CH(a >> 12 & 63) + CH(a >> 18 & 63) + CH(b & 63) + CH(b >> 6 & 63) + CH(b >> 12 & 63));
  }
  return out.join('');
}
function unpack(s) {
  const u = new Array(s.length / 7 * 6);
  for (let i = 0, k = 0; i < s.length; i += 7, k += 6) {
    const a = NUM(s, i) | NUM(s, i + 1) << 6 | NUM(s, i + 2) << 12 | NUM(s, i + 3) << 18, b = NUM(s, i + 4) | NUM(s, i + 5) << 6 | NUM(s, i + 6) << 12;
    u[k] = a & 1023; u[k + 1] = a >> 10 & 2047; u[k + 2] = ((b & 63) - 32) * 6; u[k + 3] = ((b >> 6 & 63) - 32) * 6; u[k + 4] = a >> 21; u[k + 5] = (b >> 12) - 1;
  }
  return u;
}
function snapshot(S) {
  const u = new Array(S.u.length * 6), coming = S.suns.map(() => Array(S.n).fill(0));
  for (let i = 0, j = 0; i < S.u.length; i++) {
    const a = S.u[i];
    u[j++] = Math.round(a[0]); u[j++] = Math.round(a[1]); u[j++] = a[6] | 0; u[j++] = a[7] | 0; u[j++] = a[2]; u[j++] = a[9];
    if (a[5] >= 0) coming[a[5]][a[2]]++;
  }
  const X = S.x;
  const out = { t: Math.round(S.t * 100) / 100, k: S.pace, n: S.n, u, w: S.w, live: S.live, limit: S.limit,
    suns: S.suns.map((s, i) => [s.x | 0, s.y | 0, s.o, s.l, s.h, s.u, s.c, s.f, coming[i], s.g]),
    fx: S.fx.map(f => [f[0], f[1], f[2], f[3]]),
    x: { walls: wallsOf(S).map(w => w.map(Math.round)), wells: X.wells, holes: X.holes, warps: X.warps, winds: X.winds, clouds: X.clouds, pulsars: X.pulsars, tracks: X.tracks, spins: X.spins.map(p => [p[0], p[1], p[2]]), flip: X.flip, fog: X.fog } };
  // the whole battle record goes out once it is over, so every device can draw the graph
  if (S.w !== null) out.end = { t: Math.round(S.t / S.pace), w: S.w, who: S.who, hist: S.hist, st: S.st };
  return out;
}
// what Arcade.ui.report needs, seen from player me
function battle(end, me, name, color) {
  const clock = t => Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'), my = end.st[me] || { taken: 0, up: 0, lost: 0 };
  return {
    series: end.who.map(p => ({ name: name(p), color: color(p), data: end.hist.map(h => h[p]) })),
    xLabel: '0:00 to ' + clock(end.t), yLabel: 'Strength (lights and planets)',
    stats: [['Time', clock(end.t)], ['Planets taken', my.taken], ['Upgrades', my.up], ['Lights lost', my.lost]]
  };
}

/* ---------- worlds ---------- */
function worldInfo(u, w) {
  u = clamp(u | 0, 1, UNIVERSES.length); w = clamp(w | 0, 1, WORLDS);
  const map = mapOf(u, w), hard = ((u - 1) * WORLDS + w - 1) / (UNIVERSES.length * WORLDS - 1);
  return { u, w, name: map.name, foes: map.seats - 1, hard, seed: 4000 + u * 977 + w * 131, map,
    head: u === 1 && w <= 3 ? .35 : .08 };
}
const flips = u => UNIVERSES[u - 1].has[0] === 'flip', dark = u => UNIVERSES[u - 1].has[0] === 'fog';
function worldState(u, w) {
  const c = worldInfo(u, w), n = c.foes + 1, boost = Array(n).fill(0);
  boost[0] = c.head;
  return create(n, [...Array(n).keys()], { map: c.map, seed: c.seed, boost, limit: 600, hard: c.hard, flip: flips(c.u), fog: dark(c.u) });
}

// small picture of a world's layout
function preview(u, w) {
  const S = worldState(u, w), X = S.x, C = ['#4fc3ff', '#ff6b5e', '#ffd23f', '#7ee081'];
  const id = 'aw' + u + '-' + w;
  let o = '<defs>' + C.concat('#7d86a0').map((c, i) => `<radialGradient id="${id}p${i}" cx=".34" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".28" stop-color="${c}"/><stop offset="1" stop-color="#10121d"/></radialGradient>`).join('') + `<radialGradient id="${id}g"><stop offset=".35" stop-color="${UNIVERSES[u - 1].color}" stop-opacity=".28"/><stop offset="1" stop-color="${UNIVERSES[u - 1].color}" stop-opacity="0"/></radialGradient></defs><circle cx="620" cy="360" r="520" fill="url(#${id}g)"/>`;
  const star = rng(u * 100 + w);
  for (let i = 0; i < 40; i++) o += `<circle cx="${star() * W | 0}" cy="${star() * H | 0}" r="${2 + star() * 3 | 0}" fill="#cfd8ff" opacity=".5"/>`;
  const num = v => Math.round(v);
  // little arrow head pointing along (dx, dy)
  const head = (x, y, dx, dy, k, c) => `<path d="M${num(x - dx * k - dy * k)} ${num(y - dy * k + dx * k)}L${num(x)} ${num(y)}L${num(x - dx * k + dy * k)} ${num(y - dy * k - dx * k)}" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round"/>`;
  for (const c of X.clouds) o += `<circle cx="${c[0]}" cy="${c[1]}" r="${c[2]}" fill="#ff7ac8" opacity=".22"/><circle cx="${c[0]}" cy="${c[1]}" r="${c[2] * .6}" fill="#b45cff" opacity=".18"/>`;
  for (const v of X.winds) {
    o += `<rect x="${v[0]}" y="${v[1]}" width="${v[2]}" height="${v[3]}" fill="#ffe066" opacity=".13"/>`;
    const dir = v[4] > 0 ? 1 : -1;
    for (let x = v[0] + 70; x < v[0] + v[2] - 40; x += 150) o += head(x, v[1] + v[3] / 2, dir, 0, 22, 'rgba(255,230,120,.75)');
  }
  for (const t of X.tracks) {
    o += `<circle cx="${t[0]}" cy="${t[1]}" r="${t[2]}" fill="none" stroke="#aebbe0" stroke-width="6" opacity=".4"/>`;
    const way = t[3] > 0 ? 1 : -1;
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .55; o += head(t[0] + Math.cos(a) * t[2], t[1] + Math.sin(a) * t[2], -Math.sin(a) * way, Math.cos(a) * way, 20, '#aebbe0'); }
  }
  for (const g of X.wells) {
    const pull = g[3] > 0, c = pull ? '#b085ff' : '#ff9f5a';
    o += `<circle cx="${g[0]}" cy="${g[1]}" r="${g[2] * .6}" fill="${c}" fill-opacity=".1" stroke="${c}" stroke-width="7" stroke-dasharray="20 20"/><circle cx="${g[0]}" cy="${g[1]}" r="18" fill="${c}"/>`;
    for (let k = 0; k < 4; k++) { const dx = Math.round(Math.cos(k * Math.PI / 2)), dy = Math.round(Math.sin(k * Math.PI / 2)), d = pull ? 44 : 78; o += head(g[0] + dx * d, g[1] + dy * d, pull ? -dx : dx, pull ? -dy : dy, 17, c); }
  }
  for (const h of X.holes) o += `<circle cx="${h[0]}" cy="${h[1]}" r="${h[2] * 2.2}" fill="#7a4dff" opacity=".18"/><circle cx="${h[0]}" cy="${h[1]}" r="${h[2] + 8}" fill="#000" stroke="#a98bff" stroke-width="11"/>`;
  for (const p of X.pulsars) o += `<circle cx="${p[0]}" cy="${p[1]}" r="${p[2]}" fill="#66e0ff" fill-opacity=".1" stroke="#66e0ff" stroke-width="6" stroke-dasharray="12 14"/><circle cx="${p[0]}" cy="${p[1]}" r="${p[2] * .55}" fill="none" stroke="#66e0ff" stroke-width="4" opacity=".5"/><circle cx="${p[0]}" cy="${p[1]}" r="22" fill="#dffaff"/>`;
  for (const p of X.warps) o += `<line x1="${p[0]}" y1="${p[1]}" x2="${p[2]}" y2="${p[3]}" stroke="#4dffd2" stroke-width="4" stroke-dasharray="3 22" stroke-linecap="round" opacity=".55"/><circle cx="${p[0]}" cy="${p[1]}" r="32" fill="#4dffd2" fill-opacity=".35" stroke="#8dffe4" stroke-width="11"/><circle cx="${p[2]}" cy="${p[3]}" r="22" fill="none" stroke="#4dffd2" stroke-width="6" stroke-dasharray="14 10"/>`;
  for (const p of X.spins) o += `<circle cx="${p[0]}" cy="${p[1]}" r="${p[2] / 2}" fill="none" stroke="#ff6b5e" stroke-width="4" stroke-dasharray="8 16" opacity=".6"/>`;
  for (const l of wallsOf(S)) o += `<line x1="${num(l[0])}" y1="${num(l[1])}" x2="${num(l[2])}" y2="${num(l[3])}" stroke="#c7ccd9" stroke-width="20" stroke-linecap="round"/>`;
  for (const p of X.spins) o += `<circle cx="${p[0]}" cy="${p[1]}" r="17" fill="#ff6b5e"/>`;
  for (const s of S.suns) {
    if (s.o >= 0) for (let k = 0; k < 3; k++) o += `<ellipse cx="${s.x}" cy="${s.y}" rx="92" ry="34" fill="none" stroke="${C[s.o]}" stroke-width="6" opacity=".7" transform="rotate(${k * 60 + 28} ${s.x} ${s.y})"/>`;
    o += `<circle cx="${s.x}" cy="${s.y}" r="${s.o >= 0 ? 52 : s.f ? 60 : 38}" fill="url(#${id}p${s.o >= 0 ? s.o : 4})"/>`;
    if (s.f) o += `<circle cx="${num(s.x)}" cy="${num(s.y)}" r="60" fill="none" stroke="#ffc857" stroke-width="10"/>`;
    if (s.g) o += `<circle cx="${num(s.x)}" cy="${num(s.y)}" r="76" fill="none" stroke="#e8edff" stroke-width="9"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${o}</svg>`;
}

/* ---------- screen ---------- */
Arcade.css(`
.g-aura-wars{position:absolute;inset:0;overflow:hidden;background:#07080d;touch-action:none;user-select:none;-webkit-user-select:none}
.g-aura-wars canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.g-aura-wars .top{position:absolute;left:8px;right:8px;top:8px;display:flex;gap:6px;align-items:center;justify-content:space-between;pointer-events:none;color:#fff;font:700 13px/1.3 system-ui,sans-serif}
.g-aura-wars .top button{pointer-events:auto;min-height:40px;padding:0 14px;border-radius:10px;border:1px solid #333a4d;background:#12141d;color:#fff;font:700 13px system-ui,sans-serif}
.g-aura-wars .score{display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end}
.g-aura-wars .score i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px}
.g-aura-wars .tip{position:absolute;left:12px;right:12px;bottom:12px;padding-right:100px;text-align:center;color:#c9d0e4;font:600 14px system-ui,sans-serif;pointer-events:none}
.g-aura-wars .all{position:absolute;right:10px;bottom:10px;min-height:40px;padding:0 14px;border-radius:10px;border:1px solid #333a4d;background:#12141d;color:#fff;font:700 13px system-ui,sans-serif;cursor:pointer}
.g-aura-wars canvas{cursor:pointer}
.g-aura-wars .rp{background:rgba(5,6,12,.96)}.g-aura-wars .rp-card,.g-aura-wars .rp-card *{touch-action:pan-y}
.g-aura-wars .rp-stats{grid-template-columns:1fr 1fr}.g-aura-wars .rp-btns .btn{white-space:nowrap;padding-left:12px;padding-right:12px}
.g-aura-pick{position:absolute;inset:0;overflow-y:auto;background:#07080d;color:#fff;padding:14px 14px 40px;font-family:system-ui,sans-serif}
.g-aura-pick .in{max-width:900px;margin:0 auto}
.g-aura-pick header{display:flex;align-items:center;gap:12px;margin-bottom:14px}
.g-aura-pick h2{margin:0;font-size:22px}.g-aura-pick h4{margin:18px 0 8px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#8f97ad}
.g-aura-pick header p{margin:2px 0 0;font-size:13px;color:#9aa3bb}
.g-aura-pick header button{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid #333a4d;background:#12141d;color:#fff;font:700 13px system-ui,sans-serif;cursor:pointer}
.g-aura-pick .list{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.g-aura-pick .it{display:flex;flex-direction:column;gap:5px;text-align:left;padding:8px 8px 10px;border-radius:12px;border:1px solid #222634;background:#0d0f16;color:#fff;cursor:pointer;font:600 12px/1.35 system-ui,sans-serif}
.g-aura-pick .it:hover{border-color:#59617a}
.g-aura-pick .it .map{aspect-ratio:3/4;width:100%;background:#07080d;border-radius:8px}
.g-aura-pick .it .map svg{width:100%;height:100%;display:block}
.g-aura-pick .it canvas{display:block;width:100%;aspect-ratio:1;border-radius:8px;background:#04050a}
.g-aura-pick .it b{font-size:15px}.g-aura-pick .it span{color:#9aa3bb}.g-aura-pick .it span.won{color:#9fd6ae}
.g-aura-pick .hero{display:block;width:100%;aspect-ratio:16/9;max-height:300px;border-radius:14px;background:#04050a;border:1px solid #222634;object-fit:cover}
.g-aura-pick .new{margin:12px 0 0;font-size:14px;line-height:1.5;color:#c9d0e4}
.g-aura-pick .bar{height:6px;border-radius:3px;background:#1b1f2b;overflow:hidden}.g-aura-pick .bar i{display:block;height:100%;background:#cfd6ea}
.g-aura-pick .prog{margin:0 0 6px;font-size:13px;color:#c9d0e4}
.g-aura-pick .go{width:100%;margin-top:14px}
`);

// shared view: draws snapshots and turns drags and taps into orders
function view(el, opt) {
  const root = document.createElement('div'); root.className = 'g-aura-wars';
  const cv = document.createElement('canvas'), top = document.createElement('div'), left = document.createElement('div'), tip = document.createElement('div'), allBtn = document.createElement('button');
  top.className = 'top'; tip.className = 'tip'; allBtn.className = 'all'; allBtn.type = 'button'; allBtn.textContent = 'Select all';
  tip.textContent = 'Drag to draw a circle round your lights, then tap where they go. Tap a ringed planet twice to upgrade it.';
  top.append(left); root.append(cv, top, tip, allBtn); el.append(root);
  const g = cv.getContext('2d'), back = document.createElement('canvas'), TAU = Math.PI * 2;
  let snap = null, at = 0, w = 0, h = 0, dpr = 1, sc = 1, ox = 0, oy = 0, flip = false, wide = false;
  let sel = null, drag = null, raf = 0, dead = false, lastTap = { t: 0, x: 0, y: 0 }, lastFx = 0, sparks = [], marks = [], rings = [], prev = [], xy = new Float32Array(1200), trail = [];
  const me = () => opt.me();
  const col = p => p < 0 ? '#8b93a8' : opt.colors[p];
  const rgb = c => { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const tone = (c, k, a) => { const v = rgb(c).map(x => Math.round(k > 0 ? x + (255 - x) * k : x * (1 + k))); return 'rgba(' + v.join(',') + ',' + (a === undefined ? 1 : a) + ')'; };
  const paint = (size, fn) => { const s = document.createElement('canvas'); s.width = s.height = size; fn(s.getContext('2d'), size / 2); return s; };
  const radial = (x, cx, cy, r0, r1, stops) => { const q = x.createRadialGradient(cx, cy, r0, cx, cy, r1); stops.forEach(s => q.addColorStop(s[0], s[1])); return q; };

  // a lit sphere with bands and craters; sphere radius is a quarter of the picture
  function planetArt(c, seed, glow) {
    return paint(320, (x, m) => {
      const r = 80, R = rng(seed);
      if (glow) { x.fillStyle = radial(x, m, m, r * .8, m, [[0, tone(c, 0, .35)], [.35, tone(c, 0, .1)], [1, tone(c, 0, 0)]]); x.fillRect(0, 0, 320, 320); }
      x.save(); x.beginPath(); x.arc(m, m, r, 0, TAU); x.clip();
      x.fillStyle = radial(x, m - r * .45, m - r * .5, 4, r * 1.75, [[0, tone(c, .65)], [.3, tone(c, .05)], [.72, tone(c, -.55)], [1, tone(c, -.82)]]);
      x.fillRect(m - r, m - r, r * 2, r * 2);
      x.translate(m, m); x.rotate(-.35);
      for (let i = 0; i < 7; i++) { x.fillStyle = i % 2 ? 'rgba(255,255,255,.09)' : 'rgba(0,0,0,.13)'; x.beginPath(); x.ellipse((R() - .5) * 30, -70 + i * 22 + R() * 8, r * 1.2, 4 + R() * 9, 0, 0, TAU); x.fill(); }
      for (let i = 0; i < 9; i++) {
        const a = R() * TAU, d = Math.sqrt(R()) * r * .85, s = 4 + R() * 11, px = Math.cos(a) * d, py = Math.sin(a) * d;
        x.fillStyle = 'rgba(0,0,0,.2)'; x.beginPath(); x.arc(px, py, s, 0, TAU); x.fill();
        x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = 2; x.beginPath(); x.arc(px, py, s, .2, 2.3); x.stroke();
      }
      x.restore();
      x.strokeStyle = tone(c, .45, .75); x.lineWidth = 2.5; x.beginPath(); x.arc(m, m, r - 1, 2.6, 5.5); x.stroke();
    });
  }
  const planetSprites = {};
  const planetSprite = (p, i) => { const key = p + ':' + i % 4; return planetSprites[key] || (planetSprites[key] = planetArt(p < 0 ? '#59607a' : opt.colors[p], 11 + i % 4 * 7 + p, p >= 0)); };
  const lights = opt.colors.map(c => paint(24, (x, m) => {
    x.fillStyle = c; x.beginPath(); x.arc(m, m, 7, 0, TAU); x.fill();
  }));
  // a very faint halo: one is barely visible, hundreds on top of each other shine
  const halos = opt.colors.map(c => paint(48, (x, m) => {
    x.fillStyle = radial(x, m, m, 0, m, [[0, tone(c, .25, .085)], [1, tone(c, 0, 0)]]);
    x.fillRect(0, 0, 48, 48);
  }));

  function backdrop() {
    back.width = cv.width; back.height = cv.height;
    const x = back.getContext('2d'), R = rng(41), tint = opt.tint || '#4a6bd8';
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.fillStyle = '#05060c'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) {
      const cx = R() * w, cy = R() * h, r = (.25 + R() * .4) * Math.max(w, h), c = i % 3 ? tint : i ? '#6a3fb5' : '#1f6f9c';
      x.fillStyle = radial(x, cx, cy, 0, r, [[0, tone(c, -.2, .16)], [.5, tone(c, -.4, .06)], [1, tone(c, -.4, 0)]]); x.fillRect(0, 0, w, h);
    }
    for (let i = 0; i < w * h / 1900; i++) { const s = R(); x.fillStyle = 'rgba(' + (200 + R() * 55 | 0) + ',' + (210 + R() * 45 | 0) + ',255,' + (.18 + s * s * .7).toFixed(2) + ')'; x.fillRect(R() * w, R() * h, s > .96 ? 2 : 1, s > .96 ? 2 : 1); }
  }
  function resize() {
    w = root.clientWidth; h = root.clientHeight; dpr = Math.min(2, window.devicePixelRatio || 1, Math.max(1, Math.sqrt(14e5 / Math.max(1, w * h))));
    cv.width = Math.max(2, w * dpr | 0); cv.height = Math.max(2, h * dpr | 0);
    wide = w > h * 1.1;                                    // turn the map on its side on wide screens
    const mw = wide ? H : W, mh = wide ? W : H;
    sc = Math.min(w / mw, (h - 100) / mh); ox = (w - mw * sc) / 2; oy = 52 + (h - 100 - mh * sc) / 2;
    backdrop();
  }
  // map <-> screen; the player's own side is kept at the bottom (or left)
  const toScreen = (x, y) => { if (flip) { x = W - x; y = H - y; } return wide ? [ox + (H - y) * sc, oy + x * sc] : [ox + x * sc, oy + y * sc]; };
  const toMap = (px, py) => { let x = wide ? (py - oy) / sc : (px - ox) / sc, y = wide ? H - (px - ox) / sc : (py - oy) / sc; if (flip) { x = W - x; y = H - y; } return [x, y]; };
  const pos = e => { const r = root.getBoundingClientRect(); return toMap(e.clientX - r.left, e.clientY - r.top); };
  const radius = s => sunR({ l: s[3], f: s[7] });
  const upRing = s => radius(s) + 13;                       // the ring that marks a planet you can upgrade

  /* --- choosing --- */
  const planetAt = (x, y) => { let best = -1, near = 1e9; snap.suns.forEach((s, i) => { const d = Math.hypot(s[0] - x, s[1] - y); if (d < radius(s) + 34 && d < near) { near = d; best = i; } }); return best; };
  const mineAt = i => { const u = snap.u; let c = 0; for (let k = 0; k < u.length; k += 6) if (u[k + 4] === me() && u[k + 5] === i) c++; return c; };
  const inChoice = (c, u, k) => u[k + 4] === me() && (c.all || (u[k + 5] >= 0 && c.planets.indexOf(u[k + 5]) >= 0) || (c.area && (u[k] - c.area.x) ** 2 + (u[k + 1] - c.area.y) ** 2 <= c.area.r * c.area.r));
  const size = c => { const u = snap.u; let n = 0; for (let k = 0; k < u.length; k += 6) if (inChoice(c, u, k)) n++; return n; };
  function startOf(x, y) {
    const i = planetAt(x, y);
    if (i >= 0 && mineAt(i)) return { planets: [i], area: null };
    const c = { planets: [], area: { x, y, r: 70 } };
    return size(c) ? c : null;
  }
  const circleOf = d => ({ x: (d.x + d.cx) / 2, y: (d.y + d.cy) / 2, r: Math.hypot(d.cx - d.x, d.cy - d.y) / 2 });
  function send(choice, to, x, y) {
    if (!size(choice)) return false;
    const a = { k: 'go', from: choice.planets, x: 0, y: 0, r: 0, tx: Math.round(x), ty: Math.round(y) };
    if (choice.area) { a.x = Math.round(choice.area.x); a.y = Math.round(choice.area.y); a.r = Math.round(choice.area.r); }
    if (choice.all) { a.x = W / 2; a.y = H / 2; a.r = 3000; }
    if (to >= 0) { a.to = to; a.tx = snap.suns[to][0]; a.ty = snap.suns[to][1]; }
    const starts = choice.planets.filter(i => i !== to).map(i => [snap.suns[i][0], snap.suns[i][1]]);
    if (choice.area) starts.push([choice.area.x, choice.area.y]);
    marks.push({ to, x: a.tx, y: a.ty, starts, t: performance.now() });
    opt.send(a); opt.sfx('whoosh'); tip.textContent = '';
    return true;
  }
  root.addEventListener('pointerdown', e => {
    if (e.target !== cv || !snap || me() < 0 || e.button > 0) return;
    e.preventDefault();
    const p = pos(e);
    drag = { id: e.pointerId, x: p[0], y: p[1], cx: p[0], cy: p[1], px: e.clientX, py: e.clientY, moved: false };
    try { cv.setPointerCapture(e.pointerId); } catch (x) {}
  });
  root.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const p = pos(e); drag.cx = p[0]; drag.cy = p[1];
    if (Math.hypot(e.clientX - drag.px, e.clientY - drag.py) > 12) drag.moved = true;
  });
  const release = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (e.type === 'pointercancel' || !snap) return;
    if (d.moved) {
      // a circle: everything of yours inside it, including whole planets it covers
      const q = circleOf(d), inside = [];
      snap.suns.forEach((s, i) => { if (Math.hypot(s[0] - q.x, s[1] - q.y) < q.r && mineAt(i)) inside.push(i); });
      const c = { planets: inside, area: q };
      sel = size(c) ? c : null;
      if (sel) { opt.sfx('tap'); tip.textContent = ''; }
      return;
    }
    const to = planetAt(d.cx, d.cy), now = performance.now();
    const twice = now - lastTap.t < 330 && Math.hypot(d.x - lastTap.x, d.y - lastTap.y) < 50;
    lastTap = { t: now, x: d.x, y: d.y };
    if (sel) {
      // the same planet tapped again pushes its own lights in
      if (to >= 0 && !sel.area && !sel.all && sel.planets.length === 1 && sel.planets[0] === to) { send(sel, to, d.cx, d.cy); sel = null; return; }
      if (send(sel, to, d.cx, d.cy)) { sel = null; return; }
      sel = null;
    }
    // double tap anywhere sends everything there
    if (twice) { send({ planets: [], area: null, all: true }, to, d.cx, d.cy); return; }
    sel = to >= 0 && mineAt(to) ? { planets: [to], area: null } : null;
    if (sel) opt.sfx('tap');
  };
  root.addEventListener('pointerup', release); root.addEventListener('pointercancel', release);
  allBtn.onclick = () => { if (me() < 0) return; sel = { planets: [], area: null, all: true }; tip.textContent = 'Now tap where they should all go.'; opt.sfx('tap'); };

  /* --- drawing helpers --- */
  function ringAt(x, y, r, color, width, dash, spin) {
    const p = toScreen(x, y);
    g.strokeStyle = color; g.lineWidth = width; if (dash) { g.setLineDash(dash); g.lineDashOffset = spin || 0; }
    g.beginPath(); g.arc(p[0], p[1], Math.max(1, r * sc), 0, TAU); g.stroke(); g.setLineDash([]);
  }
  function disc(x, y, r, color) { const p = toScreen(x, y); g.fillStyle = color; g.beginPath(); g.arc(p[0], p[1], Math.max(1, r * sc), 0, TAU); g.fill(); }
  function glow(x, y, r, color, a) { const p = toScreen(x, y), R = Math.max(2, r * sc); g.fillStyle = radial(g, p[0], p[1], 0, R, [[0, tone(color, 0, a)], [1, tone(color, 0, 0)]]); g.beginPath(); g.arc(p[0], p[1], R, 0, TAU); g.fill(); }
  function line(x1, y1, x2, y2, color, width) { const a = toScreen(x1, y1), b = toScreen(x2, y2); g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.lineCap = 'butt'; }
  function arrow(x1, y1, x2, y2, color, alpha) {
    const a = toScreen(x1, y1), b = toScreen(x2, y2), d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d < 20) return;
    const ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d;
    g.globalAlpha = alpha; g.strokeStyle = color; g.fillStyle = color; g.lineCap = 'round';
    g.lineWidth = 3; g.setLineDash([2, 11]); g.lineDashOffset = -performance.now() / 18; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0] - ux * 12, b[1] - uy * 12); g.stroke(); g.setLineDash([]);
    g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(b[0] - ux * 17 - uy * 10, b[1] - uy * 17 + ux * 10); g.lineTo(b[0] - ux * 17 + uy * 10, b[1] - uy * 17 - ux * 10); g.fill();
    g.globalAlpha = 1; g.lineCap = 'butt';
  }
  // four corners closing in on a planet: it is the destination
  function lockOn(x, y, r, color, now) {
    const p = toScreen(x, y), R = r * sc;
    g.strokeStyle = color; g.lineWidth = 3.5; g.lineCap = 'round';
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + now / 600; g.beginPath(); g.arc(p[0], p[1], R, a - .38, a + .38); g.stroke(); }
    g.lineCap = 'butt';
  }
  function things() {
    const X = snap.x, t = snap.t;
    for (const c of X.clouds) { glow(c[0], c[1], c[2] * 1.15, '#ff5fbf', .3); glow(c[0] + 38, c[1] - 30, c[2] * .75, '#b45cff', .25); glow(c[0] - 34, c[1] + 26, c[2] * .6, '#ff8ad6', .2); }
    // wind: a soft band with arrow heads drifting the way it blows
    for (const v of X.winds) {
      const a = toScreen(v[0], v[1]), b = toScreen(v[0] + v[2], v[1] + v[3]), dir = v[4] > 0 ? 1 : -1;
      g.fillStyle = 'rgba(255,224,102,.055)'; g.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
      const step = 130, off = ((t * v[4] * 1.6) % step + step) % step, rows = Math.max(1, Math.round(v[3] / 55));
      for (let r = 0; r < rows; r++) for (let x = v[0] + off - step + (r % 2) * 65; x < v[0] + v[2]; x += step) {
        if (x < v[0] + 20 || x > v[0] + v[2] - 20) continue;
        const y = v[1] + (r + .5) * v[3] / rows;
        line(x - dir * 16, y - 12, x, y, 'rgba(255,236,150,.45)', 2); line(x, y, x - dir * 16, y + 12, 'rgba(255,236,150,.45)', 2);
        line(x - dir * 52, y, x - dir * 14, y, 'rgba(255,224,102,.14)', 3);
      }
    }
    // the circles moving planets ride, with arrow heads running round at the same speed
    for (const k of X.tracks) {
      ringAt(k[0], k[1], k[2], 'rgba(174,187,224,.26)', 1.5);
      const way = k[3] > 0 ? 1 : -1, n = Math.max(6, Math.round(k[2] / 24));
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU + t * k[3], x = k[0] + Math.cos(a) * k[2], y = k[1] + Math.sin(a) * k[2], dx = -Math.sin(a) * way, dy = Math.cos(a) * way;
        line(x - dx * 9 - dy * 8, y - dy * 9 + dx * 8, x, y, 'rgba(174,187,224,.5)', 1.5); line(x, y, x - dx * 9 + dy * 8, y - dy * 9 - dx * 8, 'rgba(174,187,224,.5)', 1.5);
      }
    }
    for (const q of X.spins) ringAt(q[0], q[1], q[2] / 2, 'rgba(255,107,94,.25)', 1.5, [4, 9]);
    const turn = X.flip && Math.floor(t / X.flip) % 2 ? -1 : 1;
    for (const q of X.wells) {
      const f = q[3] * turn, c = f > 0 ? '#a874ff' : '#ff9a4d';
      glow(q[0], q[1], q[2] * .7, c, .22);
      for (let k = 0; k < 3; k++) { const ph = ((t * .45 + k / 3) % 1), r = q[2] * (f > 0 ? 1 - ph : ph); ringAt(q[0], q[1], r + 6, tone(c, 0, +(.55 * Math.sin(ph * 3.14)).toFixed(2)), 2); }
      glow(q[0], q[1], 34, c, .9); disc(q[0], q[1], 11, tone(c, .7));
    }
    for (const q of X.holes) {
      glow(q[0], q[1], q[2] * 3, '#7a4dff', .35);
      for (let k = 0; k < 3; k++) ringAt(q[0], q[1], q[2] + 8 + k * 8, ['#e0c8ff', '#9d6bff', 'rgba(110,70,220,.5)'][k], 3 - k * .8, [14 - k * 3, 6 + k * 4], (k % 2 ? 1 : -1) * t * (55 - k * 12));
      disc(q[0], q[1], q[2] + 3, '#000');
    }
    // wormholes work one way: bright mouth in, quiet ring out, and dots running from one to the other
    for (const q of X.warps) {
      g.setLineDash([2, 14]); g.lineDashOffset = -t * 30; line(q[0], q[1], q[2], q[3], 'rgba(77,255,210,.28)', 2); g.setLineDash([]);
      glow(q[0], q[1], 56, '#35f0c0', .5); ringAt(q[0], q[1], 30, '#8dffe4', 3, [14, 7], t * 36); ringAt(q[0], q[1], 19, 'rgba(77,255,210,.7)', 2, [6, 6], t * 44); disc(q[0], q[1], 9, '#021512');
      ringAt(q[2], q[3], 22, 'rgba(77,255,210,.65)', 2, [7, 7], -t * 20); disc(q[2], q[3], 5, 'rgba(160,255,230,.8)');
    }
    for (const q of X.pulsars) {
      const until = q[3] - ((t + q[4]) % q[3]), since = q[3] - until;
      glow(q[0], q[1], 48 + Math.sin(t * 5) * 6, '#66e0ff', .7); disc(q[0], q[1], 12, '#eaffff');
      ringAt(q[0], q[1], q[2], 'rgba(102,224,255,' + (until < 2 ? .85 : .25) + ')', until < 2 ? 3 : 1, [6, 8]);
      ringAt(q[0], q[1], q[2] * (1 - until / q[3]), 'rgba(102,224,255,.4)', 2);
      if (since < .3) glow(q[0], q[1], q[2] * 1.1, '#c8f6ff', +(.9 * (1 - since / .3)).toFixed(2));
    }
    for (const q of X.walls) { const k = Math.max(3, 13 * sc); line(q[0], q[1], q[2], q[3], 'rgba(120,170,255,.22)', k * 2.4); line(q[0], q[1], q[2], q[3], '#6d7897', k); line(q[0], q[1], q[2], q[3], '#e7ecfa', k * .35); disc(q[0], q[1], 9, '#aab4d0'); disc(q[2], q[3], 9, '#aab4d0'); }
    for (const q of X.spins) { disc(q[0], q[1], 15, '#3a2630'); disc(q[0], q[1], 8, '#ff8a7e'); }
  }
  // the three paths the lights run on, drawn faintly like an atom
  function orbitPaths(s, color) {
    g.strokeStyle = tone(color, .2, .2); g.lineWidth = 1;
    for (let ring = 0; ring < 3; ring++) {
      const rot = ring * Math.PI / 3 + .5, a = radius(s) + 34, b = a * .38;
      g.beginPath();
      for (let k = 0; k <= 40; k++) { const th = k / 40 * TAU, x = Math.cos(th) * a, y = Math.sin(th) * b, p = toScreen(s[0] + x * Math.cos(rot) - y * Math.sin(rot), s[1] + x * Math.sin(rot) + y * Math.cos(rot)); if (k) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }
      g.stroke();
    }
  }
  // in the dark you only see what is near your own planets and lights
  function visible() {
    if (!snap.x.fog || me() < 0) return null;
    const eyes = [], u = snap.u;
    for (const s of snap.suns) if (s[2] === me()) eyes.push([s[0], s[1], 330]);
    for (let i = 0; i < u.length; i += 30) if (u[i + 4] === me()) eyes.push([u[i], u[i + 1], 160]);
    return (x, y) => eyes.some(e => (x - e[0]) ** 2 + (y - e[1]) ** 2 < e[2] * e[2]);
  }
  function draw(now) {
    if (dead) return;
    raf = requestAnimationFrame(draw);
    if (!snap) return;
    flip = me() >= 0 && snap.home === true;
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(back, 0, 0);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const late = clamp((now - at) / 1000, -.08, .16) * (snap.k || 1), see = visible(), u = snap.u;
    things();
    const hidden = snap.suns.map(s => !!(see && s[2] !== me() && !see(s[0], s[1])));

    snap.suns.forEach((s, i) => {
      const p = toScreen(s[0], s[1]), o = hidden[i] ? -1 : s[2], c = col(o), rad = radius(s), was = prev[i];
      if (was && !hidden[i]) {
        if (was.o !== s[2] || was.l < s[3]) rings.push({ i, color: col(s[2]), t: now });
        if (s[4] > was.h || s[5] > was.up) was.hit = now;
      }
      const pulse = was && was.hit ? Math.max(0, 1 - (now - was.hit) / 160) : 0;
      prev[i] = { o: s[2], l: s[3], h: s[4], up: s[5], hit: was ? was.hit : 0 };
      const body = (rad * (o < 0 ? .78 : .66 + .12 * s[3])) * sc * (1 + pulse * .07);
      if (o >= 0) orbitPaths(s, c);
      g.globalAlpha = hidden[i] ? .35 : 1;
      g.drawImage(planetSprite(o, i), p[0] - body * 2, p[1] - body * 2, body * 4, body * 4);
      g.globalAlpha = 1;
      if (s[7]) ringAt(s[0], s[1], body / sc + 3, '#ffd36a', Math.max(2, 5 * sc));
      if (s[9]) ringAt(s[0], s[1], upRing(s), o < 0 ? 'rgba(232,237,255,.8)' : tone(c, .45), Math.max(2, 4.5 * sc));
      if (hidden[i]) return;
      if (o < 0) {
        if (s[4] > 0) { g.strokeStyle = col(s[6]); g.lineWidth = Math.max(3, 8 * sc); g.beginPath(); g.arc(p[0], p[1], rad * sc, -1.57, -1.57 + TAU * s[4] / claimCost({ f: s[7] })); g.stroke(); }
      }
    });

    // lights: a short tail along the way they are going, then the glowing head
    const dot = Math.max(6, 15 * sc), halo = dot * 4, heads = [];
    for (let k = 0; k < u.length; k += 6) {
      if (see && u[k + 4] !== me() && !see(u[k], u[k + 1])) continue;
      heads.push(k);
    }
    // screen positions once per frame, into one reused buffer (no garbage for a thousand lights)
    if (xy.length < heads.length * 2) xy = new Float32Array(heads.length * 3 + 600);
    for (let i = 0; i < heads.length; i++) {
      const k = heads[i];
      let x = u[k] + u[k + 2] * late, y = u[k + 1] + u[k + 3] * late;
      if (flip) { x = W - x; y = H - y; }
      xy[i * 2] = wide ? ox + (H - y) * sc : ox + x * sc; xy[i * 2 + 1] = wide ? oy + x * sc : oy + y * sc;
    }
    g.lineCap = 'round'; g.lineWidth = Math.max(1, 3 * sc);
    const tail = .11 * sc * (flip ? -1 : 1);
    for (let c = 0; c < snap.n; c++) {
      g.strokeStyle = trail[c] || (trail[c] = tone(col(c), 0, .35)); g.beginPath();
      for (let i = 0; i < heads.length; i++) {
        const k = heads[i];
        if (u[k + 4] !== c || (!u[k + 2] && !u[k + 3])) continue;
        const x = xy[i * 2], y = xy[i * 2 + 1];
        g.moveTo(x, y); g.lineTo(x - (wide ? -u[k + 3] : u[k + 2]) * tail, y - (wide ? u[k + 2] : u[k + 3]) * tail);
      }
      g.stroke();
    }
    for (let i = 0; i < heads.length; i++) g.drawImage(lights[u[heads[i] + 4]], xy[i * 2] - dot / 2, xy[i * 2 + 1] - dot / 2, dot, dot);
    g.globalCompositeOperation = 'lighter';
    // big swarms glow from every second or third light: it looks the same and fills far fewer pixels
    const skip = heads.length > 700 ? 3 : heads.length > 300 ? 2 : 1;
    for (let i = 0; i < heads.length; i += skip) g.drawImage(halos[u[heads[i] + 4]], xy[i * 2] - halo / 2, xy[i * 2 + 1] - halo / 2, halo, halo);
    // two lights that hit each other flash
    for (const f of snap.fx) if (f[3] > lastFx) { lastFx = f[3]; if (!see || see(f[0], f[1])) sparks.push({ x: f[0], y: f[1], c: f[2], t: now }); }
    sparks = sparks.filter(s => now - s.t < 260);
    for (const s of sparks) {
      const k = (now - s.t) / 260, p = toScreen(s.x, s.y);
      g.strokeStyle = tone(col(s.c), .5, 1 - k); g.lineWidth = 2; g.beginPath();
      for (let a = 0; a < 4; a++) { const an = a * 1.57 + s.x; g.moveTo(p[0] + Math.cos(an) * (2 + k * 7), p[1] + Math.sin(an) * (2 + k * 7)); g.lineTo(p[0] + Math.cos(an) * (6 + k * 13), p[1] + Math.sin(an) * (6 + k * 13)); }
      g.stroke();
    }
    g.lineCap = 'butt'; g.globalCompositeOperation = 'source-over';

    // chosen lights get a white dot
    const choice = drag && drag.moved ? { planets: [], area: circleOf(drag) } : sel;
    if (choice) {
      g.fillStyle = '#fff';
      for (const k of heads) if (inChoice(choice, u, k)) { const p = toScreen(u[k] + u[k + 2] * late, u[k + 1] + u[k + 3] * late); g.fillRect(p[0] - 1.5, p[1] - 1.5, 3, 3); }
      for (const i of choice.planets) { const s = snap.suns[i]; ringAt(s[0], s[1], radius(s) + 40, '#fff', 2, [9, 7], -now / 40); }
      if (choice.area && !(drag && drag.moved)) ringAt(choice.area.x, choice.area.y, choice.area.r, 'rgba(255,255,255,.6)', 1.5, [6, 6], -now / 40);
    }

    // damage, upgrade progress along the ring, and level dots under planets that can grow
    snap.suns.forEach((s, i) => {
      if (hidden[i] || s[2] < 0) return;
      const p = toScreen(s[0], s[1]), o = s[2], rad = radius(s), c = tone(col(o), .35);
      const arc = (r, f, color, width) => { g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.beginPath(); g.arc(p[0], p[1], r * sc, -1.571, -1.571 + TAU * clamp(f, .001, 1)); g.stroke(); g.lineCap = 'butt'; };
      if (s[4] < HP) { arc(rad + 5, 1, 'rgba(255,255,255,.12)', 3); arc(rad + 5, s[4] / HP, '#ff9a3d', 3); }
      if (!s[9]) return;
      if (s[3] < 3 && s[5] > 0) arc(upRing(s), s[5] / UP[s[3]], '#fff', Math.max(3, 7 * sc));
      const y = p[1] + (rad + 34) * sc, gap = Math.max(9, 17 * sc), dr = Math.max(2.5, 5 * sc);
      for (let k = 0; k < 3; k++) {
        g.beginPath(); g.arc(p[0] + (k - 1) * gap, y, dr, 0, TAU);
        if (k < s[3]) { g.fillStyle = c; g.fill(); } else { g.strokeStyle = o === me() ? c : 'rgba(255,255,255,.25)'; g.lineWidth = 1.5; g.stroke(); }
      }
    });
    if (me() >= 0) snap.suns.forEach((s, i) => { if (s[8][me()]) lockOn(s[0], s[1], radius(s) + 22, col(me()), now); });

    // the circle being drawn
    if (drag && drag.moved) {
      const q = circleOf(drag);
      disc(q.x, q.y, q.r, 'rgba(255,255,255,.07)'); ringAt(q.x, q.y, q.r, '#fff', 2, [8, 6], -now / 40);
    }
    // orders just given
    marks = marks.filter(m => now - m.t < 900);
    for (const m of marks) {
      const k = (now - m.t) / 900, to = m.to >= 0 ? snap.suns[m.to] : null, x = to ? to[0] : m.x, y = to ? to[1] : m.y;
      for (const a of m.starts) arrow(a[0], a[1], x, y, col(me()), 1 - k);
      if (to) { ringAt(x, y, radius(to) + 20 + (1 - Math.min(1, k * 4)) * 60, '#fff', 3); glow(x, y, radius(to) + 60, col(me()), +(.5 * (1 - k)).toFixed(2)); }
      else { line(x - 14, y - 14, x + 14, y + 14, '#fff', 2); line(x - 14, y + 14, x + 14, y - 14, '#fff', 2); }
    }
    // capture and level up bursts
    rings = rings.filter(r => now - r.t < 700);
    for (const r of rings) { const k = (now - r.t) / 700, s = snap.suns[r.i]; ringAt(s[0], s[1], radius(s) + k * 110, tone(r.color, .3, +(1 - k).toFixed(2)), 5 * (1 - k) + 1); }

    if (sel && !sel.all && !size(sel)) sel = null;
  }
  resize(); raf = requestAnimationFrame(draw);
  return {
    root, left, tip, resize,
    push(s) {
      // the clock follows the host's own timestamps, so uneven arrival does not make lights jump
      const now = performance.now(), due = snap ? at + (s.t - snap.t) / (s.k || 1) * 1000 : now;
      at = Math.abs(now - due) > 200 ? now : due + (now - due) * .1;
      snap = typeof s.u === 'string' ? Object.assign({}, s, { u: unpack(s.u) }) : s;
    },
    destroy() { dead = true; cancelAnimationFrame(raf); root.remove(); }
  };
}

// online and vs computer: the host runs the rules, this only draws
function mount(el, ctx) {
  let sound = null, wait = 0, report = null, told = false;
  const v = view(el, { me: () => ctx.me, colors: ctx.players.map(p => p.color), name: p => ctx.name(p), sfx: n => ctx.sfx(n), send: a => ctx.send(a) });
  ctx.onState(s => {
    const owners = s.suns.map(x => x[2]).join();
    if (sound !== null && owners !== sound) ctx.sfx('pop');
    sound = owners; v.push(s);
    if (!s.end || told) return;
    told = true;
    const end = s.end;
    // a moment to see the last planet fall, then the graph; Continue shows the Rematch card under it
    wait = setTimeout(() => {
      report = Arcade.ui.report(v.root, Object.assign(battle(end, ctx.me, p => p === ctx.me ? 'You' : ctx.name(p), p => ctx.players[p].color), {
        title: end.w === ctx.me ? 'You win' : end.w < 0 ? 'Nobody came out ahead' : ctx.name(end.w) + ' wins',
        buttons: [{ label: 'Continue', primary: true, onClick: () => report.close() }]
      }));
    }, 900);
  });
  ctx.onResize(v.resize);
  return { destroy() { clearTimeout(wait); if (report) report.close(); v.destroy(); } };
}

/* ---------- galaxies ---------- */
// one real kind of galaxy per universe, drawn from thousands of small stars
const GALAXY = [
  { kind: 'spiral', arms: 2, wind: 3.4, tilt: .72, rot: -.45 },
  { kind: 'edge', tilt: .13, rot: -.32 },
  { kind: 'elliptical', tilt: .68, rot: .5 },
  { kind: 'wheel', tilt: .74, rot: .25 },
  { kind: 'sombrero', tilt: .24, rot: -.1 },
  { kind: 'merger', tilt: .78, rot: .15 },
  { kind: 'barred', arms: 2, wind: 2.5, tilt: .7, rot: .55 },
  { kind: 'hoag', tilt: .86, rot: -.3 },
  { kind: 'irregular', tilt: .8, rot: .2 },
  { kind: 'spiral', arms: 4, wind: 2.2, tilt: .93, rot: .1 },
  { kind: 'lens', tilt: .46, rot: .42 },
  { kind: 'spiral', arms: 3, wind: 5, tilt: .8, rot: -.9 },
  { kind: 'spiral', arms: 5, wind: 2.8, tilt: .55, rot: -.2, dim: .55 },
  { kind: 'polar', tilt: .3, rot: .2 },
  { kind: 'cigar', tilt: .3, rot: -.75 }
];
function galaxy(cv, n, w, h) {
  const G = GALAXY[n], R = rng(900 + n * 37), x = cv.getContext('2d'), TAU = Math.PI * 2;
  const k = Math.min(2, window.devicePixelRatio || 1);
  cv.width = w * k; cv.height = h * k; x.scale(k, k);
  x.fillStyle = '#04050a'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < w * h / 260; i++) { const b = R(); x.fillStyle = 'rgba(220,228,255,' + (.1 + b * b * b * .75).toFixed(2) + ')'; x.fillRect(R() * w, R() * h, b > .97 ? 1.6 : .8, b > .97 ? 1.6 : .8); }
  const r = Math.min(w * .47, h * (G.kind === 'edge' || G.kind === 'cigar' ? .9 : .62)), dim = G.dim || 1;
  const WARM = '255,226,184', BLUE = '176,200,255', WHITE = '236,238,248', PINK = '236,150,160', DUST = '28,18,14', RED = '200,96,70';
  const bell = () => (R() + R() + R() - 1.5) / 1.5;
  const star = (px, py, c, a, s) => { x.fillStyle = 'rgba(' + c + ',' + (a * dim).toFixed(2) + ')'; s = s || .6 + R() * R() * 1.1; x.fillRect(px - s / 2, py - s / 2, s, s); };
  // a soft round patch of light (or of dust)
  const haze = (px, py, rad, c, a, sq) => {
    x.save(); x.translate(px, py); x.scale(1, sq || 1);
    const q = x.createRadialGradient(0, 0, 0, 0, 0, rad);
    q.addColorStop(0, 'rgba(' + c + ',' + (a * dim) + ')'); q.addColorStop(.45, 'rgba(' + c + ',' + (a * dim * .4) + ')'); q.addColorStop(1, 'rgba(' + c + ',0)');
    x.fillStyle = q; x.beginPath(); x.arc(0, 0, rad, 0, TAU); x.fill(); x.restore();
  };
  const cloud = (count, px, py, sx, sy, c, a) => { for (let i = 0; i < count; i++) star(px + bell() * sx, py + bell() * sy, c, a * (.4 + R() * .6)); };
  const ring = (count, rad, wide, c, a, from, to) => { for (let i = 0; i < count; i++) { const t = from + R() * (to - from), d = rad + bell() * wide; star(Math.cos(t) * d, Math.sin(t) * d, c, a * (.4 + R() * .6)); } };
  const spiral = (arms, wind, start, size) => {
    for (let arm = 0; arm < arms; arm++) {
      const base = arm / arms * TAU;
      for (let i = 0; i < 2600 / arms * 2; i++) {
        const t = Math.pow(R(), .85), d = (start + t * (1 - start)) * size, a = base + t * wind + bell() * (.5 - t * .22);
        star(Math.cos(a) * d + bell() * size * .03, Math.sin(a) * d + bell() * size * .03, t < .22 ? WARM : R() < .6 ? BLUE : WHITE, .85 * (1 - t * .55));
      }
      for (let i = 0; i < 34; i++) { const t = i / 34, d = (start + t * (1 - start)) * size, a = base + t * wind; haze(Math.cos(a) * d, Math.sin(a) * d, size * .13, BLUE, .09 * (1 - t * .6)); haze(Math.cos(a - .24) * d, Math.sin(a - .24) * d, size * .055, DUST, .4 * (1 - t)); }
      for (let i = 0; i < 7; i++) { const t = .25 + R() * .65, d = (start + t * (1 - start)) * size, a = base + t * wind + bell() * .2; haze(Math.cos(a) * d, Math.sin(a) * d, size * .035, PINK, .75); }
    }
  };
  x.save(); x.translate(w / 2, h / 2); x.rotate(G.rot); x.scale(1, G.tilt);
  const core = (s, a) => { haze(0, 0, r * s * 2.4, WARM, a * .45); haze(0, 0, r * s, WARM, a); haze(0, 0, r * s * .4, '255,246,230', a); cloud(500, 0, 0, r * s * 1.4, r * s * 1.4, WARM, .8); };
  if (G.kind === 'spiral') { haze(0, 0, r, BLUE, .16); cloud(900, 0, 0, r, r, WHITE, .4); spiral(G.arms, G.wind, .07, r); core(.2, .95); }
  else if (G.kind === 'barred') {
    haze(0, 0, r, BLUE, .15); spiral(2, G.wind, .36, r);
    haze(0, 0, r * .46, WARM, .75, .3); cloud(1100, 0, 0, r * .42, r * .08, WARM, .8); core(.15, .95);
  } else if (G.kind === 'elliptical') {
    haze(0, 0, r, WARM, .55); haze(0, 0, r * .55, WARM, .55); haze(0, 0, r * .16, '255,246,230', .95);
    for (let i = 0; i < 4200; i++) { const d = Math.pow(R(), 1.9) * r, a = R() * TAU; star(Math.cos(a) * d, Math.sin(a) * d, R() < .85 ? WARM : WHITE, .75 * (1 - d / r * .7)); }
  } else if (G.kind === 'wheel') {
    haze(0, 0, r, BLUE, .1); ring(2600, r * .84, r * .11, BLUE, .9, 0, TAU);
    for (let i = 0; i < 26; i++) { const a = R() * TAU; haze(Math.cos(a) * r * .84, Math.sin(a) * r * .84, r * .06, i % 3 ? BLUE : PINK, .65); }
    for (let s = 0; s < 9; s++) { const a = s / 9 * TAU + R() * .3; for (let i = 0; i < 130; i++) { const t = R(), d = r * (.2 + t * .62), b = a + t * .5 + bell() * .06; star(Math.cos(b) * d, Math.sin(b) * d, WHITE, .5); } }
    ring(600, r * .28, r * .05, WARM, .8, 0, TAU); core(.12, .95);
  } else if (G.kind === 'hoag') {
    ring(2800, r * .8, r * .13, BLUE, .85, 0, TAU);
    for (let i = 0; i < 60; i++) { const a = i / 60 * TAU; haze(Math.cos(a) * r * .8, Math.sin(a) * r * .8, r * .1, BLUE, .11); }
    core(.17, 1);
  } else if (G.kind === 'edge') {
    x.scale(1, 1 / G.tilt);
    haze(0, 0, r, WHITE, .35, .13); haze(0, 0, r * .42, WARM, .85, .52);
    for (let i = 0; i < 4200; i++) { const px = bell() * r * 1.15; star(px, bell() * r * .1 * (1.1 - Math.abs(px) / r), Math.abs(px) < r * .4 ? WARM : R() < .4 ? BLUE : WHITE, .75); }
    for (let i = 0; i < 90; i++) { const px = (R() - .5) * r * 1.7; haze(px, bell() * r * .012 + r * .008, r * (.05 + R() * .06), DUST, .8, .3); }
    haze(0, -r * .045, r * .13, '255,246,230', .8, .5);
  } else if (G.kind === 'sombrero') {
    x.scale(1, 1 / G.tilt);
    haze(0, 0, r * .85, WARM, .5, .6); haze(0, -r * .03, r * .4, '255,240,214', .9, .75); cloud(1500, 0, -r * .03, r * .45, r * .3, WARM, .6);
    x.save(); x.scale(1, .2);
    ring(2400, r * .9, r * .07, WHITE, .8, 0, TAU);
    x.strokeStyle = 'rgba(24,15,12,.92)'; x.lineWidth = r * .13; x.beginPath(); x.arc(0, 0, r * .76, .02, Math.PI - .02); x.stroke();
    x.restore();
  } else if (G.kind === 'merger') {
    for (const side of [1, -1]) {
      for (let i = 0; i < 900; i++) { const t = R(), a = (side > 0 ? 0 : Math.PI) - t * 3.1, d = r * (.2 + t * .75); star(Math.cos(a) * d + side * r * .06 + bell() * r * .05, Math.sin(a) * d + bell() * r * .05, R() < .65 ? BLUE : WHITE, .85 * (1 - t * .6)); if (i % 40 === 0) haze(Math.cos(a) * d + side * r * .06, Math.sin(a) * d, r * .11, BLUE, .16); }
    }
    for (const c of [[.2, .06, .17], [-.2, -.08, .13]]) { haze(c[0] * r, c[1] * r, r * c[2] * 2.2, WARM, .4); haze(c[0] * r, c[1] * r, r * c[2], '255,240,214', .95); cloud(600, c[0] * r, c[1] * r, r * c[2] * 1.6, r * c[2] * 1.6, WARM, .75); }
    for (let i = 0; i < 12; i++) haze(bell() * r * .22, bell() * r * .18, r * .04, PINK, .7);
    for (let i = 0; i < 20; i++) haze((i / 20 - .5) * r * .3, (i / 20 - .5) * r * .12, r * .05, DUST, .45);
  } else if (G.kind === 'irregular') {
    for (const c of [[-.2, .05, .55, .3], [.28, -.14, .3, .26], [.05, .2, .35, .2], [-.5, -.2, .18, .14]]) { haze(c[0] * r, c[1] * r, r * c[2], BLUE, .3); cloud(900, c[0] * r, c[1] * r, r * c[2], r * c[3], BLUE, .75); }
    cloud(700, -r * .15, r * .03, r * .4, r * .1, WARM, .7);
    for (let i = 0; i < 18; i++) haze(bell() * r * .7, bell() * r * .4, r * (.03 + R() * .05), PINK, .8);
    for (let i = 0; i < 14; i++) haze(bell() * r * .5, bell() * r * .3, r * .07, DUST, .5);
  } else if (G.kind === 'lens') {
    haze(0, 0, r, WARM, .42); haze(0, 0, r * .82, WHITE, .3);
    for (let i = 0; i < 2600; i++) { const d = Math.sqrt(R()) * r * .9, a = R() * TAU; star(Math.cos(a) * d, Math.sin(a) * d, WARM, .45 * (1 - d / r * .6)); }
    x.strokeStyle = 'rgba(30,20,15,.55)'; x.lineWidth = r * .05; x.beginPath(); x.arc(0, 0, r * .56, 0, TAU); x.stroke();
    ring(700, r * .7, r * .04, WHITE, .65, 0, TAU); core(.24, .95);
  } else if (G.kind === 'polar') {
    // a flat old galaxy with a second ring standing across it
    x.scale(1, 1 / G.tilt);
    const loop = (from, to) => { x.save(); x.rotate(1.45); x.scale(1, .27); ring(1500, r * .72, r * .06, BLUE, .85, from, to); for (let i = 0; i < 40; i++) { const a = from + (to - from) * i / 40; haze(Math.cos(a) * r * .72, Math.sin(a) * r * .72, r * .09, BLUE, .14); } x.restore(); };
    loop(Math.PI, TAU);
    haze(0, 0, r * .55, WARM, .7, .3); cloud(1600, 0, 0, r * .55, r * .1, WARM, .7); haze(0, 0, r * .15, '255,246,230', .95, .7);
    loop(0, Math.PI);
  } else {
    x.scale(1, 1 / G.tilt);
    for (const way of [1, -1]) for (let i = 0; i < 34; i++) { const t = R(), px = bell() * r * .3, py = way * t * r * .5; haze(px + bell() * r * .06, py, r * (.04 + R() * .07) * (1 - t * .4), RED, .4 * (1 - t * .6)); cloud(14, px * (1 + t), py, r * .05, r * .08, RED, .8); }
    haze(0, 0, r * .85, WHITE, .35, .25); cloud(3000, 0, 0, r * .9, r * .14, WHITE, .7); cloud(500, 0, 0, r * .3, r * .08, BLUE, .9);
    for (let i = 0; i < 40; i++) haze(bell() * r * .6, bell() * r * .07, r * (.03 + R() * .06), DUST, .75);
    haze(r * .05, 0, r * .16, '255,244,224', .75, .6);
  }
  x.restore();
}

// the universes: each is a galaxy; tap one for its overview, then pick any world
function campaign(el, ctx) {
  const COLORS = ['#4fc3ff', '#ff6b5e', '#ffd23f', '#7ee081'];
  const pick = document.createElement('div'); pick.className = 'g-aura-pick';
  el.append(pick);
  let v = null, S = null, timer = 0, how = null, at = null, scroll = 0;
  // worlds won: 'universe-world' -> hardest bot beaten there (older saves only say that it was won)
  const wins = () => {
    const out = {}, old = ctx.save.get('stars', {}) || {}, won = ctx.save.get('won', {}) || {};
    for (const k in old) out[k] = 1;
    for (const k in won) out[k] = won[k];
    return out;
  };
  const wonIn = (have, u) => Object.keys(have).filter(k => +k.split('-')[0] === u).length;
  const level = () => clamp(ctx.save.get('diff', 3) | 0 || 3, 1, 5);
  const mk = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const button = (cls, fn) => { const b = mk('button', '', cls); b.type = 'button'; b.onclick = () => { ctx.sfx('tap'); fn(); }; return b; };
  const meter = f => { const b = mk('div', '', 'bar'), i = mk('i'); i.style.width = Math.round(f * 100) + '%'; b.append(i); return b; };
  function screen(title, sub, backFn) {
    pick.textContent = '';
    const inn = mk('div', '', 'in'), head = mk('header'), t = mk('div');
    if (backFn) { const b = button('', backFn); b.textContent = 'Universes'; head.append(b); }
    t.append(mk('h2', title), mk('p', sub)); head.append(t); inn.append(head); pick.append(inn);
    return inn;
  }
  function universes() {
    const have = wins(), inn = screen('Universes', Object.keys(have).length + ' of ' + UNIVERSES.length * WORLDS + ' worlds won'), list = mk('div', '', 'list');
    UNIVERSES.forEach((U, i) => {
      const won = wonIn(have, i + 1), b = button('it', () => { scroll = pick.scrollTop; overview(i + 1); }), c = mk('canvas');
      Arcade.ui.lazy(c, () => galaxy(c, i, 200, 200));
      b.append(c, mk('b', U.name), mk('span', won + ' of ' + WORLDS + ' won'), meter(won / WORLDS));
      list.append(b);
    });
    inn.append(list);
    pick.scrollTop = scroll;
  }
  function overview(u) {
    const U = UNIVERSES[u - 1], have = wins(), won = wonIn(have, u);
    const inn = screen(U.name, 'Universe ' + u + ' of ' + UNIVERSES.length + '. ' + U.note + '.', universes);
    const hero = mk('canvas', '', 'hero'); galaxy(hero, u - 1, 640, 360);
    inn.append(hero, mk('h4', 'What is here'), mk('p', NEW[u - 1], 'new'), mk('h4', 'Your progress'), mk('p', won + ' of ' + WORLDS + ' worlds won', 'prog'), meter(won / WORLDS));
    inn.append(mk('h4', 'Bot difficulty'), Arcade.ui.diffPicker(level(), d => ctx.save.set('diff', d)));
    let next = 1;
    while (next < WORLDS && have[u + '-' + next]) next++;
    const go = button('btn primary lg go', () => start(u, next)); go.textContent = 'Play world ' + next + ': ' + worldInfo(u, next).name;
    const list = mk('div', '', 'list');
    for (let w = 1; w <= WORLDS; w++) {
      const c = worldInfo(u, w), best = have[u + '-' + w], b = button('it', () => start(u, w)), m = mk('div', '', 'map');
      Arcade.ui.lazy(m, () => { m.innerHTML = preview(u, w); });
      b.append(m, mk('b', w + '. ' + c.name), mk('span', c.foes === 1 ? '1 rival' : c.foes + ' rivals'));
      b.append(best ? mk('span', 'Won on ' + Arcade.DIFFS[best - 1], 'won') : mk('span', 'Not won yet'));
      list.append(b);
    }
    inn.append(go, mk('h4', 'Worlds'), list);
    pick.scrollTop = 0;
  }
  function stop() { clearInterval(timer); timer = 0; if (v) v.destroy(); v = null; }
  function leave() { stop(); pick.style.display = ''; overview(at.u); }
  function start(u, w) {
    const diff = level();
    stop(); at = { u, w, diff }; pick.style.display = 'none';
    S = worldState(u, w); S.pace = PACE[ctx.opts && ctx.opts.pace] || PACE.calm;
    v = view(el, { me: () => 0, tint: UNIVERSES[u - 1].color, colors: COLORS, name: () => 'Rival', sfx: x => ctx.sfx(x), send: a => { order(S, 0, a); } });
    const btn = mk('button', UNIVERSES[u - 1].name + ' ' + w + '  ·  Back'); btn.onclick = leave; v.left.append(btn);
    if (u > 1) v.tip.textContent = UNIVERSES[u - 1].note;
    else if (w > 3) v.tip.textContent = '';
    let last = performance.now(), acc = 0, owners = '';
    timer = setInterval(() => {
      const now = performance.now(); acc += Math.min(.1, (now - last) / 1000) * S.pace; last = now;
      if (document.hidden || el.querySelector('.howto')) { acc = 0; return; }
      while (acc >= DT) {
        for (let p = 1; p < S.n; p++) { const a = think(S, p, diff); if (a) order(S, p, a); }
        advance(S, DT); acc -= DT;
      }
      const o = S.suns.map(x => x.o).join(); if (owners && o !== owners) ctx.sfx('pop'); owners = o;
      v.push(snapshot(S));
      if (S.w !== null) finish();
    }, 1000 / 30);
    v.push(snapshot(S));
  }
  function finish() {
    clearInterval(timer); timer = 0;
    const { u, w, diff } = at, won = S.w === 0;
    if (won) {
      const have = wins(); have[u + '-' + w] = Math.max(have[u + '-' + w] || 0, diff); ctx.save.set('won', have);
      ctx.best.set(Object.keys(have).length);
    }
    ctx.sfx(won ? 'win' : 'lose');
    const next = w < WORLDS ? [u, w + 1] : u < UNIVERSES.length ? [u + 1, 1] : null, buttons = [];
    if (won && next) buttons.push({ label: 'Next world', primary: true, onClick: () => start(next[0], next[1]) });
    buttons.push({ label: won ? 'Replay' : 'Try again', primary: !won, onClick: () => start(u, w) }, { label: 'Overview', onClick: leave });
    Arcade.ui.report(v.root, Object.assign(battle(snapshot(S).end, 0, p => p === 0 ? 'You' : S.n > 2 ? 'Rival ' + p : 'Rival', p => COLORS[p]), {
      title: won ? 'World won' : 'Overrun', sub: worldInfo(u, w).name + ' · ' + Arcade.DIFFS[diff - 1] + ' bots', buttons
    }));
  }
  universes();
  how = Arcade.ui.howTo(el, { title: 'How to play', key: 'aura-wars-4', steps: ['Drag to draw a circle round some lights, then tap where they should go. Double tap sends everything.', 'Planets with a ring can be upgraded. Tap yours twice to push its lights in. The ring fills up, and the dots under it are its level.', 'Send lights into a grey planet to claim it, or into an enemy planet to break it.', 'Two enemy lights that touch both disappear. Leave a planet empty and the rivals may hit it.'] });
  ctx.onResize(() => { if (v) v.resize(); });
  return { destroy() { stop(); if (how) how.close(); pick.remove(); }, start, overview, state: () => S };
}

function cover() {
  let dots = '';
  const R = rng(7), cloud = (cx, cy, rx, c, n) => { for (let i = 0; i < n; i++) { const a = R() * 6.283, r = rx * (.55 + R() * .6); dots += `<circle cx="${(cx + Math.cos(a) * r).toFixed(0)}" cy="${(cy + Math.sin(a) * r).toFixed(0)}" r="7" fill="${c}"/>`; } };
  cloud(160, 360, 100, '#4fc3ff', 46); cloud(372, 150, 90, '#ff6b5e', 38);
  for (let i = 0; i < 20; i++) { const t = i / 20; dots += `<circle cx="${(190 + t * 140 + (R() - .5) * 44).toFixed(0)}" cy="${(330 - t * 140 + (R() - .5) * 44).toFixed(0)}" r="7" fill="${i < 13 ? '#4fc3ff' : '#ff6b5e'}"/>`; }
  const sun = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity=".25"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="8"/><circle cx="${x}" cy="${y}" r="${r * .55}" fill="${c}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#07080d"/>${sun(160, 360, 66, '#4fc3ff')}${sun(372, 150, 58, '#ff6b5e')}<circle cx="130" cy="120" r="40" fill="none" stroke="#3a4052" stroke-width="8"/><circle cx="400" cy="400" r="40" fill="none" stroke="#3a4052" stroke-width="8"/>${dots}</svg>`;
}

Arcade.register({
  id: 'aura-wars',
  title: 'Aura Wars',
  tagline: 'Swarm of lights. Take every planet.',
  how: 'Draw a circle round your lights, then tap where they go. Tap a ringed planet twice to upgrade it. Lights guarding their own planet are tougher, so attack with more than you see.',
  colors: ['#2b8fd6', '#0a1020'],
  cat: 'arcade',
  kind: 'realtime',
  players: { min: 2, max: 4 },
  modes: ['ai', 'party'],
  options: [
    { id: 'universe', label: 'Universe', hint: '1 is plain, 2 to 15 add walls, gravity, black holes and more', type: 'number', min: 1, max: 15, step: 1, default: 1 },
    { id: 'rivals', label: 'Computer rivals', hint: 'When playing vs computer', type: 'select', choices: [{ v: 1, label: '1' }, { v: 2, label: '2' }, { v: 3, label: '3' }], default: 1 },
    { id: 'size', label: 'Map', type: 'select', choices: [{ v: 2, label: 'Small' }, { v: 4, label: 'Medium' }, { v: 6, label: 'Large' }], default: 4 },
    { id: 'pace', label: 'Speed', hint: 'Calm leaves time to plan. It slows lights, planets and the computer alike', type: 'select', choices: [{ v: 'calm', label: 'Calm' }, { v: 'normal', label: 'Normal' }, { v: 'fast', label: 'Fast' }], default: 'calm' }
  ],
  cover,
  mount,
  campaign,
  campaignLabel: UNIVERSES.length + ' universes',
  init(players, opts) {
    opts = opts || {};
    const rivals = opts.rivals || 1;
    let bots = 0;
    const active = [];
    players.forEach((p, i) => { if (p.bot && /^b\d/.test(p.id) && ++bots > rivals) return; active.push(i); });
    const seed = 1 + Math.floor(Math.random() * 1e6), u = clamp(opts.universe | 0 || 1, 1, UNIVERSES.length);
    const map = pickMap(u, Math.max(2, active.length), opts.size || 4, seed);
    return create(players.length, active, { map, seed, rate: 1.5, pace: PACE[opts.pace] || PACE.calm, hard: .5, flip: flips(u), fog: dark(u) });
  },
  action(s, p, a) { return order(s, p, a) ? s : null; },
  tick(s, dt) { advance(s, Math.min(.05, dt) * s.pace); },
  ai(s, p, diff) { return think(s, p, diff); },
  redact(s) { const o = snapshot(s); o.u = pack(o.u); return o; },
  result(s) {
    if (s.w === null) return null;
    return { winner: s.w < 0 ? null : s.w, draw: s.w < 0, text: s.w < 0 ? 'Nobody came out ahead' : 'Planets taken in ' + Math.round(s.t / s.pace) + ' seconds' };
  },
  sim: { pack, unpack, orbitPoint, place, battle, GALAXY, BRAIN, create, order, advance, think, snapshot, mapOf, pickMap, worldInfo, worldState, wallsOf, preview, segDist, UNIVERSES, WORLDS, CEILING }
});
})();
