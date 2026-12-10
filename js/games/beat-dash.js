/* Beat Dash: a one-button rhythm platformer. 12 hand-written tracks, one token per beat.
   One beat is 4 columns, and jump height and length are the same at every tempo, so every jump lands on the music.
   The simulation is pure and runs at 60 Hz (G.sim); tests/beat-dash.test.js proves every track with human timing error. */
(function(){
  'use strict';

  /* Tokens (one beat each, 2 or 3 for the long ones). The jump for a token is pressed right on its beat.
     .  rest            a  spike            b  two spikes       u  step up        d  step down (no jump)
     g  gap in a raised floor               n  low roof, do not jump
     P  pad over three spikes (2 beats)     o  jump, then tap the ring half a beat later (2 beats)
     f  flip gravity (2)  r  flip back (2)  S  start flying (2)  C  stop flying (3)
     1-5  flying: pillars with the opening at that height */
  const TRACKS = [
    { name: 'First beat', bpm: 118, bg: '#2f6f8c', root: 45, prog: [0, 5, 3, 4], lead: '0...4...5...4...', drums: 0, wave: 'triangle',
      map: '.a.. .a.. .a.a .... a.a. ..a. a.a. .... .a.a .a.a ..aa .... a.a. a... a.aa .... .a.a .aaa ..a. ....' },
    { name: 'Double up', bpm: 122, bg: '#4d7a5c', root: 43, prog: [0, 3, 4, 3], lead: '4.4.2...5.4.2...', drums: 0, wave: 'square',
      map: '.a.. .b.. .a.b .... b.a. ..b. a.a. .... .b.b .a.a ..bb .... a.b. a.a. b.ab .... .b.b .abb ..b. a.a. b... ....' },
    { name: 'Stairway', bpm: 126, bg: '#76589e', root: 41, prog: [0, 4, 5, 3], lead: '0.2.4.7.4.2.0...', drums: 1, wave: 'square',
      map: '.a.. .u.. u... d.d. .a.. u.a. .u.. d.d. d... b... uu.. a.d. d.b. .... uuu. .a.. ddd. .b.a u.b. d... uaub .... dd.. a.b.' },
    { name: 'Rooftops', bpm: 128, bg: '#a85a3b', root: 40, prog: [0, 6, 5, 6], lead: '7...6.4.2...4.6.', drums: 1, wave: 'sawtooth',
      map: '.a.. .u.. g... g.g. .a.. u.g. .a.. g.u. g.a. dd.. d... .b.. n... a.n. u.u. g.g. .a.g .... ddn. .n.a ubg. gd.. d.a. ....' },
    { name: 'Launch pad', bpm: 128, bg: '#2f8c88', root: 45, prog: [0, 2, 5, 4], lead: '0.0.7...5.4.2...', drums: 1, wave: 'square',
      map: '.a.. P... .a.. P.a. ..P. .... a.P. .b.. P.P. .... u.P. g... P.d. .a.. b.P. n.a. P.u. .P.. g.d. .... P.b. P.aa ....' },
    { name: 'Ring road', bpm: 132, bg: '#9e4766', root: 38, prog: [0, 5, 6, 4], lead: '4.7.4.2.4.7.9...', drums: 1, wave: 'sawtooth',
      map: '.a.. o... .a.. o.a. ..o. .... b.o. .a.. o.o. .... u.o. g... o.d. .b.. P.o. n.a. o.u. .o.. g.d. .... o.P. o.bb ....' },
    { name: 'Switchyard', bpm: 134, bg: '#3b5fa8', root: 43, prog: [0, 3, 6, 4], lead: '7.7.5.4.2.4.5...', drums: 2, wave: 'square',
      map: '.a.. .b.. uug. P... d.n. dab. o... a.n. .uP. g.g. o.d. .... bnb. a.a. P.o. uuu. g.a. dPd. d.n. o.o. .aub gdab .... P.b. ....' },
    { name: 'Upside down', bpm: 136, bg: '#554a8c', root: 36, prog: [0, 5, 3, 6], lead: '0.4.7.4.0.4.9.7.', drums: 2, wave: 'sawtooth',
      map: '.a.. f... .a.. a.b. ..r. .... a.b. f... b.a. u.g. d.a. r... .P.. f... P.a. o... r.b. .... f.u. u.g. dd.a r... o.n. f.b. a.b. r... .aa. ....' },
    { name: 'Take off', bpm: 128, bg: '#2d6a73', root: 40, prog: [0, 4, 3, 5], lead: '9...7...4...7.5.', drums: 1, wave: 'triangle',
      map: '.a.. .b.. S... 22 33 44 33 22 11 22 33 2 .. C.... a.b. u.g. d.P. S... 11 22 33 44 5. 4 3 2 3 4 3 .. C.... o.a. .b.. S... 3 4 5 4 3 2 1 2 3 4 3 2 .. C.... b.a. ....' },
    { name: 'Red line', bpm: 140, bg: '#a8433b', root: 38, prog: [0, 6, 4, 5], lead: '0.7.0.9.0.7.5.4.', drums: 2, wave: 'sawtooth',
      map: '.a.b a.b. uugg o... ddab .P.. a.o. bnbn uPg. da.o ..b. f... ab.a o... uP.a d.b. r... aabb .o.. S... 2 3 4 3 2 1 2 3 4 5 4 3 .. C.... bubg d.P. o.o. a.b. ....' },
    { name: 'Overdrive', bpm: 144, bg: '#6b4b8f', root: 41, prog: [0, 3, 5, 6], lead: '7.9.7.4.7.9.A.9.', drums: 2, wave: 'square',
      map: '.ab. o.ab uugu P.g. d.da .f.. ab.b P... o.ab r... bbaa uuu. o.g. P.dd d... S... 3 4 5 4 3 2 1 2 1 2 3 4 3 2 .. C.... a.o. f.o. P.ab r... nbnb uggg o.P. ddd. aabb .o.o ....' },
    { name: 'Last bar', bpm: 150, bg: '#33384a', root: 45, prog: [0, 5, 6, 4], lead: '0479047942794279', drums: 2, wave: 'sawtooth',
      map: '.ab. abab o.o. uuug gg.P .ddd .a.b f... ab.b o... uPg. d.ab r... P.P. bbbb S... 2 3 4 5 4 3 2 1 2 3 4 5 4 3 2 1 2 3 .. C.... nana o.ab f... o.P. u.g. d.bb r... uuuu gggg P.o. dddd .aab .abb .o.. P... ....' }
  ];

  const LEAD = 8, CEIL = 7, SHIPTOP = 8; // empty count-in beats, flipped floor, flying ceiling

  function build(n){
    const t = TRACKS[n], k = t.bpm / 120;
    const lv = { n, name: t.name, bpm: t.bpm, sp: t.bpm * 4 / 3600, g: .02218 * k * k, v: .3194 * k, sg: .03 * k * k, sv: .12 * k,
      solids: [], spikes: [], pads: [], orbs: [], portals: [], taps: [], ship: [], len: 0 };
    const gapH = n < 10 ? 4 : 3.7;
    let beat = LEAD, h = 0, flip = false, floorFrom = 0;
    const Y = (y, tall) => flip ? CEIL - y - tall : y;
    const solid = (x0, x1, y0, y1) => lv.solids.push({ x0, x1, y0: Y(y0, y1 - y0), y1: Y(y0, y1 - y0) + (y1 - y0) });
    const spike = (x, y, dir) => lv.spikes.push({ x, y: flip ? CEIL - y : y, dir: flip ? -(dir || 1) : (dir || 1) });
    const closeFloor = x => { if (h > 0 && x > floorFrom) solid(floorFrom, x, 0, h); floorFrom = x; };
    const tap = b => lv.taps.push(Math.round(b * 3600 / t.bpm));
    for (const c of t.map.replace(/ /g, '')) {
      const x = beat * 4;
      let len = 1;
      if (c === 'a') { spike(x + 1.9, h); tap(beat); }
      else if (c === 'b') { spike(x + 1.5, h); spike(x + 2.35, h); tap(beat); }
      else if (c === 'u') { closeFloor(x + 2.6); h++; tap(beat); }
      else if (c === 'd') { closeFloor(x + 1); h--; }
      else if (c === 'g') { closeFloor(x + 1.6); floorFrom = x + 3.4; spike(x + 1.5, 0); spike(x + 2.5, 0); tap(beat); }
      else if (c === 'n') { solid(x + 1.2, x + 3.2, h + 2.25, h + 3.25); spike(x + 1.2, h + 2.25, -1); spike(x + 2.2, h + 2.25, -1); }
      else if (c === 'P') { len = 2; lv.pads.push({ x: x + 1, y: flip ? CEIL - h : h, dir: flip ? -1 : 1 }); for (const q of [2.2, 3.2, 4.2]) spike(x + q, h); }
      else if (c === 'o') { len = 2; lv.orbs.push({ x: x + 2, y: Y(h + 2.2, 1) }); for (const q of [1.45, 2.45, 3.45]) spike(x + q, h); tap(beat); tap(beat + .5); }
      else if (c === 'f' || c === 'r') { len = 2; closeFloor(x); h = 0; flip = c === 'f'; lv.portals.push({ x: x + 2, kind: c }); }
      else if (c === 'S') { len = 2; closeFloor(x); h = 0; lv.portals.push({ x: x + 2, kind: 'S' }); lv.ship.push({ from: x + 2, to: 0, gaps: [] }); }
      else if (c === 'C') { len = 3; lv.portals.push({ x: x + 1, kind: 'C' }); lv.ship[lv.ship.length - 1].to = x + 1; }
      else if (c >= '1' && c <= '5') {
        const mid = +c + .6, lo = Math.max(0, mid - gapH / 2), hi = mid + gapH / 2;
        if (lo > .05) solid(x + 1.5, x + 2.5, 0, lo);
        solid(x + 1.5, x + 2.5, hi, SHIPTOP);
        lv.ship[lv.ship.length - 1].gaps.push({ x: x + 2, mid: (lo + hi) / 2 });
      }
      beat += len;
    }
    closeFloor(beat * 4 + 40);
    lv.beats = beat + 2; lv.len = lv.beats * 4;
    // look-up by column
    lv.cols = [];
    const add = (x0, x1, kind, o) => { for (let i = Math.max(0, Math.floor(x0) - 1); i <= Math.ceil(x1); i++) { (lv.cols[i] || (lv.cols[i] = { solids: [], spikes: [], pads: [], orbs: [] }))[kind].push(o); } };
    lv.solids.forEach(o => add(o.x0, Math.min(o.x1, lv.len + 8), 'solids', o));
    lv.spikes.forEach(o => add(o.x, o.x + 1, 'spikes', o));
    lv.pads.forEach((o, i) => { o.i = i; add(o.x, o.x + 1, 'pads', o); });
    lv.orbs.forEach((o, i) => { o.i = i; add(o.x - 1, o.x + 2, 'orbs', o); });
    return lv;
  }

  const start = () => ({ f: 0, x: 0, y: 0, vy: 0, mode: 'cube', grav: 1, ground: true, held: false, fresh: false, buf: 0, pi: 0, pad: -1, orb: -1, dead: false, won: false, ev: '' });

  function step(lv, s, held){
    if (s.dead || s.won) return s;
    s.ev = '';
    if (s.buf > 0) s.buf--;
    if (held && !s.held) { s.fresh = true; s.buf = 10; }
    if (!held) s.fresh = false;
    s.held = held;
    s.f++; s.x = s.f * lv.sp;
    const p = lv.portals[s.pi];
    if (p && s.x + .5 >= p.x) {
      s.pi++; s.ev = 'portal';
      if (p.kind === 'f') { s.grav = -1; s.ground = false; } else if (p.kind === 'r') { s.grav = 1; s.ground = false; }
      else if (p.kind === 'S') { s.mode = 'ship'; s.vy *= .4; s.ground = false; } else { s.mode = 'cube'; s.vy *= .5; }
    }
    const prev = s.y;
    if (s.mode === 'ship') {
      s.vy = Math.max(-lv.sv, Math.min(lv.sv, s.vy + (held ? lv.sg : -lv.sg)));
    } else {
      if (s.ground && (held || s.buf > 0)) { s.buf = 0; s.vy = lv.v * s.grav + lv.g / 2 * s.grav; s.fresh = false; s.ev = 'jump'; }
      s.vy = Math.max(-lv.v * 1.35, Math.min(lv.v * 1.35, s.vy - lv.g * s.grav));
    }
    s.y += s.vy;
    const was = s.ground;
    s.ground = false;
    const land = y => { s.y = y; s.vy = 0; s.ground = true; };
    if (s.mode === 'ship') {
      if (s.y < 0) { s.y = 0; s.vy = 0; } else if (s.y > SHIPTOP - 1) { s.y = SHIPTOP - 1; s.vy = 0; }
    } else if (s.grav > 0) { if (s.y <= 0) land(0); else if (s.y > 12) s.dead = true; }
    else if (s.y >= CEIL - 1) land(CEIL - 1); else if (s.y < -2) s.dead = true;

    const col = lv.cols[Math.floor(s.x)];
    if (col) {
      for (const b of col.solids) {
        if (s.x + 1 <= b.x0 || s.x >= b.x1 || s.y + 1 <= b.y0 + 1e-6 || s.y >= b.y1 - 1e-6) continue;
        const top = prev >= b.y1 - .4 && s.vy <= 0, under = prev + 1 <= b.y0 + .4 && s.vy >= 0;
        if (s.mode === 'ship') { if (top) { s.y = b.y1; s.vy = 0; } else if (under) { s.y = b.y0 - 1; s.vy = 0; } else s.dead = true; }
        else if (s.grav > 0 && top) land(b.y1);
        else if (s.grav < 0 && under) land(b.y0 - 1);
        else s.dead = true;
      }
      for (const k of col.spikes) {
        const lo = k.dir > 0 ? k.y : k.y - .4;
        if (s.x + .9 > k.x + .36 && s.x + .1 < k.x + .64 && s.y + .9 > lo && s.y + .1 < lo + .4) s.dead = true;
      }
      for (const q of col.pads) if (s.pad !== q.i && s.x + 1 > q.x + .15 && s.x < q.x + .85 && (q.dir > 0 ? s.y < q.y + .3 && s.y > q.y - .5 : s.y + 1 > q.y - .3 && s.y + 1 < q.y + .5)) {
        s.pad = q.i; s.vy = lv.v * 1.32 * q.dir; s.ground = false; s.ev = 'pad';
      }
      for (const q of col.orbs) if (s.fresh && s.orb !== q.i && Math.abs(s.x - q.x) < 1.1 && Math.abs(s.y - q.y) < 1.6) {
        s.orb = q.i; s.vy = lv.v * s.grav; s.fresh = false; s.ground = false; s.ev = 'orb';
      }
    }
    if (s.ground && !was && !s.ev) s.ev = 'land';
    if (!s.dead && s.x >= lv.len) s.won = true;
    return s;
  }

  const sim = { TRACKS, LEAD, build, start, step };

  /* ---------------------------------------------------------------- music: a small step sequencer */
  let ac = null, out = null, noise = null;
  function audio(){
    if (!ac) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      try { ac = new C(); } catch (e) { return null; }
      out = ac.createGain(); out.gain.value = window.Arcade.isMuted && window.Arcade.isMuted() ? 0 : .55;
      const comp = ac.createDynamicsCompressor(); out.connect(comp); comp.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate);
      const d = noise.getChannelData(0); let r = 1;
      for (let i = 0; i < d.length; i++) { r = (r * 48271) % 2147483647; d[i] = r / 1073741823.5 - 1; }
      if (window.Arcade.onMute) window.Arcade.onMute(m => { out.gain.value = m ? 0 : .55; });
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const MINOR = [0, 2, 3, 5, 7, 8, 10];
  const deg = (root, d) => root + MINOR[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);

  function note(bus, type, f, t, dur, vol, cut){
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    if (cut) { const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cut; o.connect(lp); lp.connect(g); } else o.connect(g);
    g.connect(bus); o.start(t); o.stop(t + dur + .02);
  }
  function kick(bus, t){
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + .11);
    g.gain.setValueAtTime(.8, t); g.gain.exponentialRampToValueAtTime(.001, t + .17);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + .19);
  }
  function snap(bus, t, dur, freq, vol){
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; f.type = 'highpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus); s.start(t); s.stop(t + dur + .02);
  }
  // one sixteenth note of a track
  function sixteenth(bus, lv, i, t){
    const tr = TRACKS[lv.n], beat = i >> 2, sub = i & 3, bar = beat >> 2, dur = 60 / lv.bpm;
    if (beat >= lv.beats - 2) { if (i === (lv.beats - 2) * 4) { kick(bus, t); [0, 2, 4].forEach(d => note(bus, 'triangle', hz(deg(tr.root + 24, d)), t, 1.4, .12)); } return; }
    if (beat < LEAD) { // count-in: clicks and the chord
      if (sub === 0) snap(bus, t, .05, 6000, .22);
      if (i % 16 === 0) [0, 2, 4].forEach(d => note(bus, 'triangle', hz(deg(tr.root + 12, d)), t, dur * 3.6, .07));
      if (beat >= LEAD - 4 && sub === 0) kick(bus, t);
      return;
    }
    const chord = tr.prog[(bar >> (tr.drums === 2 ? 0 : 1)) % tr.prog.length];
    if (sub === 0) kick(bus, t);
    if (sub === 0 && beat % 2 === 1) snap(bus, t, .13, 1500, .32);
    if (sub === 2) snap(bus, t, .04, 7500, .18);
    if (tr.drums === 2 && (sub === 1 || sub === 3)) snap(bus, t, .025, 9000, .08);
    if (tr.drums > 0 && i % 64 >= 60) snap(bus, t, .06, 2500, .12 + (i % 4) * .04);
    // off-beat bass
    if (sub === 2 || (tr.drums > 0 && sub === 3 && beat % 4 === 3)) note(bus, 'sawtooth', hz(deg(tr.root, chord)), t, dur * .45, .24, 520);
    if (sub === 0 && beat % 4 === 0) [0, 2, 4].forEach(d => note(bus, 'triangle', hz(deg(tr.root + 24, chord + d)), t, dur * 3.5, .035));
    if (sub % 2 === 0 || tr.lead.length === 16 && tr.lead[1] !== '.') {
      const c = tr.lead[i % 16];
      if (c && c !== '.' && (bar - (LEAD >> 2)) % 16 >= 4) note(bus, tr.wave, hz(deg(tr.root + 24, parseInt(c, 36) + (bar % 8 >= 6 ? chord : 0))), t, dur * .4, tr.wave === 'triangle' ? .16 : .06, 3200);
    }
  }
  function player(lv){
    let bus = null, next = 0, t0 = 0, timer = 0;
    const pump = () => {
      if (!bus) return;
      const six = 15 / lv.bpm;
      while (next <= lv.beats * 4 && t0 + next * six < ac.currentTime + .18) { const t = t0 + next * six; if (t > ac.currentTime - .02) sixteenth(bus, lv, next, Math.max(t, ac.currentTime)); next++; }
    };
    return {
      // start the song so that sim frame `frame` is now; returns the audio time of frame 0
      play(frame){
        this.stop();
        if (!audio()) return null;
        bus = ac.createGain(); bus.connect(out);
        t0 = ac.currentTime + .06 - frame / 60;
        next = Math.ceil(frame / 60 / (15 / lv.bpm));
        timer = setInterval(pump, 40); pump();
        return t0;
      },
      stop(){ clearInterval(timer); if (bus) { const b = bus; bus = null; b.gain.setValueAtTime(b.gain.value, ac.currentTime); b.gain.linearRampToValueAtTime(0, ac.currentTime + .04); setTimeout(() => b.disconnect(), 120); } },
      // sim frame the listener is hearing right now, or null if audio is not running
      frame(){ if (!bus || ac.state !== 'running') return null; return (ac.currentTime - (ac.outputLatency || ac.baseLatency || 0) - t0) * 60; }
    };
  }

  /* ---------------------------------------------------------------- drawing */
  const INK = '#17181c', PAPER = '#faf8f3', GOLD = '#e8b838';

  function draw(g, w, h, lv, s, view){
    const tr = TRACKS[lv.n];
    const u = Math.min(w / 14, h / 9.2), base = Math.round(h / 2 + 4.2 * u), px = Math.min(w * .22, 5 * u);
    const cam = s.x - px / u, X = x => (x - cam) * u, Y = y => base - y * u;
    g.fillStyle = tr.bg; g.fillRect(0, 0, w, h);
    // slow far squares, then a line for every beat
    g.fillStyle = 'rgba(0,0,0,.09)';
    for (let i = Math.floor(cam * .3 / 7) - 1; i < (cam * .3 + w / u) / 7 + 1; i++) { const r = 2 + ((i * 7 + 70) % 3), x = (i * 7 - cam * .3) * u; g.fillRect(x, Y(1 + ((i * 5 + 50) % 4) + r), r * u, r * u); }
    for (let b = Math.floor(cam / 4); b * 4 < cam + w / u; b++) { g.fillStyle = b % 4 === 0 ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.09)'; g.fillRect(X(b * 4), 0, 1, base); }
    const beat = s.f * lv.bpm / 3600, pulse = Math.max(0, 1 - (beat - Math.floor(beat)) * 4);

    const flying = s.mode === 'ship';
    let flipAt = -1;
    // ground, and ceilings for the flipped and flying parts
    g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, base, w, h - base);
    g.fillStyle = INK; g.fillRect(0, base, w, Math.min(h - base, u * 1.1));
    g.fillStyle = PAPER; g.fillRect(0, base, w, 1.5 + pulse * 2.5);
    let open = null;
    const ceil = (from, to, y) => { const a = X(from), b = X(to); if (b < 0 || a > w) return; g.fillStyle = INK; g.fillRect(a, 0, b - a, Math.max(0, Y(y))); g.fillStyle = PAPER; g.fillRect(a, Y(y) - 1.5, b - a, 1.5); };
    for (const p of lv.portals) {
      if (p.kind === 'f' || p.kind === 'S') open = p;
      else if (open) { ceil(open.x, p.x, open.kind === 'f' ? CEIL : SHIPTOP); open = null; }
    }
    if (open) ceil(open.x, lv.len + 20, open.kind === 'f' ? CEIL : SHIPTOP);

    for (const b of lv.solids) {
      const a = X(b.x0), e = X(b.x1); if (e < 0 || a > w) continue;
      g.fillStyle = INK; g.fillRect(a, Y(b.y1), e - a, (b.y1 - b.y0) * u + .5);
      g.strokeStyle = PAPER; g.lineWidth = 1.5; g.strokeRect(a + .75, Y(b.y1) + .75, e - a - 1.5, (b.y1 - b.y0) * u - 1.5);
    }
    for (const k of lv.spikes) {
      const a = X(k.x); if (a > w || a + u < 0) continue;
      const y = Y(k.y), tip = Y(k.y + k.dir * .9);
      g.beginPath(); g.moveTo(a + u * .06, y); g.lineTo(a + u * .5, tip); g.lineTo(a + u * .94, y); g.closePath();
      g.fillStyle = PAPER; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
    }
    for (const q of lv.pads) { const a = X(q.x); if (a > w || a + u < 0) continue; g.fillStyle = GOLD; g.fillRect(a + u * .1, q.dir > 0 ? Y(q.y) - u * .22 : Y(q.y), u * .8, u * .22); g.fillStyle = INK; g.fillRect(a + u * .1, q.dir > 0 ? Y(q.y) - u * .07 : Y(q.y) + u * .02, u * .8, u * .05); }
    for (const q of lv.orbs) {
      const a = X(q.x + .5), y = Y(q.y + .5); if (a > w + u || a < -u) continue;
      g.strokeStyle = GOLD; g.lineWidth = u * .14; g.beginPath(); g.arc(a, y, u * .5, 0, 7); g.stroke();
      g.fillStyle = s.orb === q.i ? PAPER : GOLD; g.beginPath(); g.arc(a, y, u * (.2 + pulse * .06), 0, 7); g.fill();
    }
    for (const p of lv.portals) {
      const a = X(p.x); if (a > w + u || a < -u) continue;
      const col = { f: '#f08a5d', r: '#9ad0ec', S: '#c9a7eb', C: '#a8d8a0' }[p.kind], tall = p.kind === 'C' ? SHIPTOP : CEIL;
      g.fillStyle = col; g.fillRect(a - u * .18, Y(tall), u * .36, tall * u);
      g.fillStyle = INK; for (let y = .4; y < tall; y += 1) g.fillRect(a - u * .06, Y(y + .25), u * .12, u * .25);
    }
    if (view.cps) for (const c of view.cps) { const a = X(c.x + .5); if (a < -u || a > w) continue; const y = Y(c.y + .5), r = u * .24; g.fillStyle = '#7ee081'; g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.moveTo(a, y - r); g.lineTo(a + r, y); g.lineTo(a, y + r); g.lineTo(a - r, y); g.closePath(); g.fill(); g.stroke(); }
    // finish
    const fx = X(lv.len);
    if (fx < w) for (let j = 0; j < 20; j++) { g.fillStyle = j % 2 ? INK : PAPER; g.fillRect(fx, Y((j + 1) * .5), u * .5, u * .5 + .5); g.fillStyle = j % 2 ? PAPER : INK; g.fillRect(fx + u * .5, Y((j + 1) * .5), u * .5, u * .5 + .5); }

    for (const q of view.trail) { g.globalAlpha = q.t / 40; g.fillStyle = PAPER; const r = u * .22; g.fillRect(X(q.x) - r / 2, Y(q.y) - r / 2, r, r); }
    g.globalAlpha = 1;
    if (!s.dead) {
      g.save(); g.translate(X(s.x + .5), Y(s.y + .5));
      if (flying) {
        g.rotate(-s.vy / lv.sv * .45);
        g.fillStyle = PAPER; g.strokeStyle = INK; g.lineWidth = u * .08;
        g.beginPath(); g.moveTo(-u * .75, -u * .05); g.lineTo(u * .75, u * .12); g.lineTo(u * .35, u * .45); g.lineTo(-u * .6, u * .42); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = GOLD; g.fillRect(-u * .32, -u * .46, u * .58, u * .58); g.strokeRect(-u * .32, -u * .46, u * .58, u * .58);
      } else {
        g.rotate(view.spin);
        g.fillStyle = GOLD; g.fillRect(-u / 2, -u / 2, u, u);
        g.strokeStyle = INK; g.lineWidth = u * .1; g.strokeRect(-u * .45, -u * .45, u * .9, u * .9);
        g.fillStyle = INK; g.fillRect(-u * .2, -u * .2, u * .4, u * .4);
        g.fillStyle = PAPER; g.fillRect(-u * .09, -u * .09, u * .18, u * .18);
      }
      g.restore();
    }
    for (const p of view.parts) { g.globalAlpha = p.t / 30; g.fillStyle = GOLD; g.fillRect(X(p.x) - u * .1, Y(p.y) - u * .1, u * .22, u * .22); }
    g.globalAlpha = 1;
    // progress
    const pct = Math.min(1, s.x / lv.len), bw = Math.min(w - 90, 360), bx = (w - bw) / 2 - 18;
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(bx, 12, bw, 8);
    g.fillStyle = PAPER; g.fillRect(bx, 12, bw * pct, 8);
    g.font = '700 13px system-ui,sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(Math.floor(pct * 100) + '%', bx + bw + 8, 16);
    if (view.banner) { g.textAlign = 'center'; g.font = '700 ' + Math.round(Math.min(30, u * 1.1)) + 'px Georgia,serif'; g.fillStyle = PAPER; g.fillText(view.banner, w / 2, h * .2); }
  }

  /* ---------------------------------------------------------------- game */
  const css = `
.g-beat-dash .kit-stage{padding:0;touch-action:none;cursor:pointer;background:#17181c}
.g-beat-dash .kit-stage canvas{touch-action:none}
.g-beat-dash .kit-controls{padding-top:10px}
@media (orientation:landscape) and (max-height:520px){
  .g-beat-dash .kit-stats,.g-beat-dash .kit-note{display:none}
  .g-beat-dash .kit-controls{position:absolute;right:6px;top:4px;padding:0;gap:6px;z-index:3;justify-content:flex-end}
  .g-beat-dash .kit-btn{min-height:32px;min-width:0;padding:0 12px;font-size:12px;opacity:.85}
}`;

  function mount(el, ctx){
    const O = ctx.opts || {};
    const A = window.Arcade, K = A.kit;
    let map = null, view = null;
    const prog = ctx.save.get('prog', {}) || {};

    function openMap(){
      if (view) { view.destroy(); view = null; }
      if (!map) map = A.ui.levelSelect(el, { count: TRACKS.length, save: ctx.save, title: 'Beat Dash', packs: ['Tracks'], onPick: n => play(n, O.practice === true) });
      else { map.el.style.display = ''; map.refresh(); }
    }

    function play(num, practice){
      if (view) { view.destroy(); view = null; }
      map.el.style.display = 'none';
      const lv = build(num - 1), song = O.music === false ? { play(){ return null; }, stop(){}, frame(){ return null; } } : player(lv);
      const k = K.frame(el); k.root.classList.add('g-beat-dash');
      const rec = prog[num] || (prog[num] = { b: 0, p: 0, a: 0 });
      let s = start(), raf = 0, held = false, tapped = false, clock0 = 0, wait = 0, paused = false, done = false, rep = null, tries = 0, cpBeat = LEAD;
      const vs = { trail: [], parts: [], spin: 0, cps: [], banner: '' };
      const c = K.canvas(k.stage, (g, w, h) => draw(g, w, h, lv, s, vs));

      const pct = () => Math.min(100, Math.floor(s.x / lv.len * 100));
      function hud(){ k.stats([['Track', num], ['Attempt', tries], [practice ? 'Practice best' : 'Best', (practice ? rec.p : rec.b) + '%'], ['BPM', lv.bpm]]); }
      function buttons(){
        const list = [{ label: 'Tracks', onClick: openMap }, { label: paused ? 'Resume' : 'Pause', onClick: () => pause(!paused) },
          { label: practice ? 'Practice on' : 'Practice off', on: practice, onClick: () => play(num, !practice) }];
        if (practice) list.push({ label: 'Add checkpoint', onClick: () => checkpoint(true) }, { label: 'Remove last', disabled: !vs.cps.length, onClick: () => { vs.cps.pop(); buttons(); } });
        k.buttons(list).forEach(b => { b.onpointerdown = e => e.stopPropagation(); b.addEventListener('click', () => b.blur()); });
      }
      function checkpoint(manual){
        if (!practice || s.dead || done || (!manual && s.mode === 'cube' && !s.ground)) return false;
        vs.cps.push(Object.assign({}, s)); if (manual) ctx.sfx('tick'); buttons(); return true;
      }

      function go(){
        const from = vs.cps.length ? vs.cps[vs.cps.length - 1] : null;
        s = from ? Object.assign({}, from, { held: false, fresh: false }) : start();
        cpBeat = Math.floor(s.f * lv.bpm / 3600 / 8) * 8 + 8;
        vs.trail = []; vs.spin = 0; wait = 0; done = false; paused = false; tries++; rec.a++;
        const flipNow = s.grav < 0 ? Math.PI : 0; vs.spin = flipNow;
        vs.banner = from ? '' : lv.name;
        song.play(s.f); clock0 = performance.now() - s.f * 1000 / 60;
        hud(); buttons();
      }
      function pause(on){
        if (done || wait) return;
        paused = on;
        if (on) { song.stop(); vs.banner = 'Paused'; } else { vs.banner = ''; song.play(s.f); clock0 = performance.now() - s.f * 1000 / 60; }
        buttons(); c.redraw();
      }

      function record(){
        const key = practice ? 'p' : 'b', v = s.won ? 100 : pct();
        if (v > rec[key]) rec[key] = v;
        ctx.save.set('prog', prog);
      }

      function die(){
        song.stop(); ctx.sfx('place'); record();
        vs.banner = pct() + '%';
        for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; vs.parts.push({ x: s.x + .5, y: s.y + .5, vx: Math.cos(a) * (.08 + i % 3 * .05), vy: Math.sin(a) * (.08 + i % 3 * .05), t: 30 }); }
        wait = performance.now() + 700;
        hud();
      }

      function win(){
        done = true; record(); vs.banner = 'Complete'; hud();
        map.complete(num, practice ? 1 : 3); map.el.style.display = 'none';
        const cleared = Object.values(prog).filter(r => r.b >= 100).length;
        if (ctx.best) ctx.best.set(cleared + '/' + TRACKS.length);
        const list = [{ label: 'Replay', onClick: () => { if (rep) rep.close(); rep = null; vs.cps = []; tries = 0; go(); } }, { label: 'Tracks', onClick: openMap }];
        if (practice) list.unshift({ label: 'Try for real', primary: true, onClick: () => play(num, false) });
        else if (num < TRACKS.length) list.unshift({ label: 'Next track', primary: true, onClick: () => play(num + 1, false) });
        rep = A.ui.report(k.root, { title: practice ? 'Practice run done' : lv.name + ' cleared', sub: tries === 1 ? 'First try' : tries + ' attempts',
          stats: [['Attempts this time', tries], ['Attempts in all', rec.a], ['Tracks cleared', cleared + ' of ' + TRACKS.length]], buttons: list });
      }

      function tick(){
        step(lv, s, held || tapped); tapped = false;
        if (s.ev === 'orb') ctx.sfx('tick');
        if (s.dead) { die(); return; }
        if (s.won) { win(); return; }
        if (vs.banner && s.f > 100) vs.banner = '';
        if (s.mode === 'cube') {
          if (s.ground) { const q = Math.PI / 2, t = Math.round(vs.spin / q) * q; vs.spin += (t - vs.spin) * .45; }
          else vs.spin += s.grav * Math.PI / (28.8 * 120 / lv.bpm);
          if (s.ground && s.f % 3 === 0) vs.trail.push({ x: s.x, y: s.grav > 0 ? s.y + .12 : s.y + .88, t: 14 });
        } else if (s.f % 2 === 0) vs.trail.push({ x: s.x - .1, y: s.y + .2, t: 18 });
        for (const q of vs.trail) q.t--;
        vs.trail = vs.trail.filter(q => q.t > 0);
        if (practice && s.f * lv.bpm / 3600 >= cpBeat && checkpoint(false)) cpBeat += 8;
        if (s.f % 30 === 0 && pct() > (practice ? rec.p : rec.b)) { record(); hud(); }
      }

      function frame(now){
        raf = requestAnimationFrame(frame);
        for (const p of vs.parts) { p.x += p.vx; p.y += p.vy; p.vx *= .93; p.vy *= .93; p.t--; }
        vs.parts = vs.parts.filter(p => p.t > 0);
        if (wait) { if (now > wait) go(); }
        else if (!paused && !done) {
          // the music is the clock; fall back to the page clock when sound is not available
          let target = song.frame();
          if (target == null) target = (now - clock0) * .06; else clock0 = now - target * 1000 / 60;
          if (target - s.f > 20) { clock0 = now - s.f * 1000 / 60; song.play(s.f); target = s.f; }
          while (s.f < target - .5 && !s.dead && !s.won) tick();
        }
        c.redraw();
      }

      let ptr = 0, keyDown = new Set();
      const press = () => { held = true; tapped = true; };
      const release = () => { held = ptr > 0 || keyDown.size > 0; };
      const down = e => { e.preventDefault(); audio(); if (paused) { pause(false); return; } ptr++; press(); };
      const up = () => { if (ptr > 0) ptr--; release(); };
      k.stage.addEventListener('pointerdown', down);
      addEventListener('pointerup', up); addEventListener('pointercancel', up);
      const offKeys = K.keys((key, isDown) => {
        if (key === ' ' || key === 'ArrowUp' || key === 'w') { if (isDown) { if (paused) { pause(false); return; } keyDown.add(key); press(); } else { keyDown.delete(key); release(); } return; }
        if (!isDown) return;
        if (key === 'p' || key === 'Escape') pause(!paused);
        else if (key === 'z' || key === 'c') checkpoint(true);
        else if (key === 'x' && practice) { vs.cps.pop(); buttons(); }
        else if (key === 'r' && !done) { song.stop(); go(); }
      });
      const hide = () => { if (document.hidden) pause(true); };
      document.addEventListener('visibilitychange', hide);
      const noMenu = e => e.preventDefault();
      k.stage.addEventListener('contextmenu', noMenu);
      k.note(practice ? 'Checkpoints drop as you go. Z adds one, X removes it.' : 'Tap, click or press Space to jump. Hold to keep jumping.');

      go();
      raf = requestAnimationFrame(frame);
      view = {
        peek: () => s,
        destroy(){ cancelAnimationFrame(raf); song.stop(); ctx.save.set('prog', prog); offKeys(); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); document.removeEventListener('visibilitychange', hide); if (rep) rep.close(); c.destroy(); k.destroy(); }
      };
      el.__bd = view;
    }

    openMap();
    return { destroy(){ if (view) view.destroy(); view = null; if (map) map.destroy(); } };
  }

  const cover = () => '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#2f6f8c"/>' +
    '<path fill="#17181c" d="M0 384h512v128H0z"/><path fill="#faf8f3" stroke="#17181c" stroke-width="6" d="M228 384l38-76 38 76zM304 384l38-76 38 76z"/>' +
    '<g transform="translate(190 190) rotate(28)"><rect x="-55" y="-55" width="110" height="110" fill="#e8b838" stroke="#17181c" stroke-width="12"/><rect x="-22" y="-22" width="44" height="44" fill="#17181c"/></g>' +
    '<path fill="#faf8f3" d="M30 356h26v-8H30zM66 332h20v-8H66zM96 292h16v-8H96z"/></svg>';

  window.Arcade.css && window.Arcade.css(css);
  window.Arcade.register({
    id: 'beat-dash', title: 'Beat Dash', tagline: 'One button. Jump on the beat.', cat: 'arcade',
    how: 'Your square runs by itself. Tap to jump on the beat and hold to fly in the flying parts. One touch of a spike restarts the track; practice mode adds checkpoints.',
    colors: ['#2f6f8c', '#17181c'], kind: 'solo', players: { min: 1, max: 1 }, modes: [],
    options: [
      { id: 'practice', label: 'Start in practice mode', hint: 'Checkpoints drop as you go. Cleared runs do not give full stars', type: 'toggle', default: false },
      { id: 'music', label: 'Music', hint: 'Play the track. Off keeps the same timing, silent', type: 'toggle', default: true }
    ],
    cover, mount, sim
  });
})();
