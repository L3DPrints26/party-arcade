/* Party Arcade: tiny WebAudio synth. No audio files. */
(function(){
  'use strict';
  const A = window.Arcade = window.Arcade || {};
  let ac = null, master = null, noise = null, muted = false;
  const subs = [];
  try { muted = localStorage.getItem('pa.mute') === '1'; } catch (e) {}

  function ensure(){
    if (!ac) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ac = new C();
      master = ac.createGain(); master.gain.value = muted ? 0 : .7;
      const comp = ac.createDynamicsCompressor();
      master.connect(comp); comp.connect(ac.destination);
      const n = ac.sampleRate >> 1, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      noise = b;
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function unlock(){ ensure(); if (ac && ac.state === 'running') ['pointerdown','keydown','touchend'].forEach(e => removeEventListener(e, unlock, true)); }
  ['pointerdown','keydown','touchend'].forEach(e => addEventListener(e, unlock, true));

  function env(g, t, v, d){ g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d); }
  function tone(f, d, o){
    o = o || {};
    const t = ac.currentTime + (o.at || 0), os = ac.createOscillator(), g = ac.createGain();
    os.type = o.type || 'sine';
    os.frequency.setValueAtTime(f, t);
    if (o.to) os.frequency.exponentialRampToValueAtTime(o.to, t + d);
    env(g, t, o.g || .16, d);
    os.connect(g); g.connect(master); os.start(t); os.stop(t + d + .03);
  }
  function hiss(d, f1, f2, o){
    o = o || {};
    const t = ac.currentTime + (o.at || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; f.type = o.type || 'bandpass'; f.Q.value = o.q || 1.1;
    f.frequency.setValueAtTime(f1, t); f.frequency.exponentialRampToValueAtTime(f2, t + d);
    env(g, t, o.g || .2, d);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + d + .03);
  }
  const notes = (arr, step, type, g) => arr.forEach((f, i) => tone(f, step * 1.6, { at: i * step, type: type || 'triangle', g: g || .15 }));

  const S = {
    tap(){ tone(1000, .05, { g: .1 }); },
    place(){ tone(240, .11, { to: 110, g: .26 }); tone(700, .03, { type: 'triangle', g: .08 }); },
    good(){ notes([660, 880], .08); },
    bad(){ tone(230, .2, { to: 140, type: 'triangle', g: .18 }); },
    win(){ notes([523, 659, 784, 1047], .11); tone(1047, .5, { at: .44, g: .09 }); },
    lose(){ notes([392, 330, 262, 220], .16, 'sine', .15); },
    pop(){ tone(480, .09, { to: 980, g: .17 }); },
    whoosh(){ hiss(.24, 400, 2600, { g: .16, q: .8 }); },
    tick(){ tone(1600, .025, { type: 'square', g: .045 }); },
    deal(){ hiss(.06, 3000, 1800, { g: .16, type: 'highpass' }); hiss(.05, 3200, 2000, { g: .1, at: .07, type: 'highpass' }); },
    flip(){ hiss(.07, 2200, 1200, { g: .14 }); tone(520, .05, { g: .06, at: .03 }); }
  };

  A.sfx = function(name){
    if (muted || !S[name] || !ensure()) return;
    try { S[name](); } catch (e) {}
  };
  A.isMuted = () => muted;
  A.setMute = function(v){
    muted = !!v;
    try { localStorage.setItem('pa.mute', muted ? '1' : '0'); } catch (e) {}
    if (master) master.gain.value = muted ? 0 : .7;
    subs.forEach(f => f(muted));
  };
  A.onMute = f => subs.push(f);
})();
