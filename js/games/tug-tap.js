/* Tug Tap: quick duels on one screen or online. Each match is a run of short mini-games: tug of war, balance, reaction, rhythm and a tap race.
   Everything is two keys (or two big buttons) per player. Fixed step; the host judges every tap, so state stays tiny. */
(function(){
  'use strict';
  const COLORS = ['#3b6ea8', '#c4503e', '#4d8a5c', '#d67d2c'], NAMES = ['Blue', 'Red', 'Green', 'Orange'];
  const INFO = {
    tug: ['Tug of war', 'Tap left, right, left, right. Pull the flag to your side.'],
    race: ['Tap race', 'Alternate left and right. First to the line wins.'],
    balance: ['Balance', 'Tap the side you are tipping away from. Do not fall.'],
    react: ['Reaction', 'Wait for green, then tap. Too early and you are locked out.'],
    rhythm: ['Rhythm', 'Tap as each block reaches the line.']
  };
  const GOAL = 34, ROPE = .017, TMAX = { race: 22, tug: 20, balance: 40 };
  const minds = new WeakMap();
  function rnd(s){ s.rs = (Math.imul(s.rs, 1664525) + 1013904223) >>> 0; return s.rs / 4294967296; }
  const team = p => p % 2;

  function setGame(s){
    const v = s.order[s.ix % s.order.length], n = s.n, z = () => new Array(n).fill(0);
    s.v = v; s.t = 0; s.phase = 'count'; s.cd = 2.8; s.win = [];
    if (v === 'race') s.g = { pr: z(), lt: new Array(n).fill(-1), bad: z() };
    else if (v === 'tug') s.g = { x: 0, lt: new Array(n).fill(-1), bad: z() };
    else if (v === 'balance') s.g = { b: z(), v: z(), o: z(), ph: z().map(() => Math.round(rnd(s) * 60) / 10) };
    else if (v === 'react') s.g = { sub: 0, st: 'wait', wt: 1.6 + rnd(s) * 2.6, gt: 0, lk: z(), rw: z(), w: -1, sh: 0 };
    else { const nt = []; let t = 1.4; for (let i = 0; i < (s.beats || 10); i++) { nt.push(Math.round(t * 100) / 100); t += rnd(s) < .3 ? .3 : .6; } s.g = { nt, hm: nt.map(() => z()), sc: z() }; }
  }
  function init(players, opts){
    opts = opts || {};
    const n = players.length;
    let base = ['tug', 'balance', 'react', 'rhythm', 'race'].filter(v => v !== 'tug' || n !== 3);
    if (opts.games && opts.games !== 'mix') base = [opts.games === 'tug' && n === 3 ? 'race' : opts.games];
    const s = { goal: { short: 24, normal: GOAL, long: 48 }[opts.goal] || GOAL, beats: { few: 6, normal: 10, many: 16 }[opts.beats] || 10, alt: opts.alt !== false, wob: { calm: .6, normal: 1, wild: 1.5 }[opts.wobble] || 1, n, rounds: +opts.rounds || 5, ix: 0, rs: 99 + n * 13, order: base, sc: players.map(() => 0), hist: players.map(() => [0]), names: players.map((p, i) => p.name || NAMES[i]), v: '', t: 0, phase: 'count', cd: 0, win: [], g: {} };
    setGame(s);
    return s;
  }
  function endGame(s, winners){
    s.win = winners; winners.forEach(p => { s.sc[p]++; });
    s.sc.forEach((v, i) => s.hist[i].push(v));
    s.phase = 'between'; s.cd = 2.6; s.ev = (s.ev || 0) + 1;
  }
  const maxOf = a => { const m = Math.max(...a); return m > 0 ? a.map((v, i) => v === m ? i : -1).filter(i => i >= 0) : []; };

  function action(s, p, a){
    if (!a || a.k !== 'in' || s.phase !== 'play' || p < 0 || p >= s.n || (a.s !== 0 && a.s !== 1)) return null;
    const g = s.g, side = a.s;
    if (s.v === 'race' || s.v === 'tug') {
      if (s.alt !== false && g.lt[p] === side) { g.bad[p]++; return s; }
      g.lt[p] = side;
      if (s.v === 'race') g.pr[p]++; else g.x = Math.max(-1, Math.min(1, g.x + (team(p) === 0 ? -ROPE : ROPE)));
      return s;
    }
    if (s.v === 'balance') { if (g.o[p]) return null; g.v[p] += side === 0 ? -.62 : .62; return s; }
    if (s.v === 'react') {
      if (g.st === 'wait') { if (g.lk[p] < 999) { g.lk[p] = 999; g.bad = (g.bad || 0) + 1; return s; } return null; }
      if (g.st === 'go' && s.t >= g.lk[p]) { g.st = 'show'; g.w = p; g.sh = 1.4; g.rw[p]++; g.ms = Math.round((s.t - g.gt) * 1000); return s; }
      return null;
    }
    // rhythm: the nearest block that is still untouched
    let bi = -1, bd = .22;
    g.nt.forEach((t, i) => { const d = Math.abs(t - s.t); if (!g.hm[i][p] && d < bd) { bd = d; bi = i; } });
    if (bi < 0) { g.sc[p] = Math.max(0, g.sc[p] - 1); g.hm[0] && (g.bad = (g.bad || 0) + 1); return s; }
    g.hm[bi][p] = bd < .07 ? 3 : bd < .13 ? 2 : 1; g.sc[p] += g.hm[bi][p];
    return s;
  }
  function tick(s, dt){
    if (s.phase === 'over') return;
    if (s.phase === 'count') { s.cd -= dt; if (s.cd <= 0) s.phase = 'play'; return; }
    if (s.phase === 'between') {
      s.cd -= dt; if (s.cd > 0) return;
      s.ix++; if (s.ix >= s.rounds) { s.phase = 'over'; return; }
      setGame(s); return;
    }
    s.t += dt;
    const g = s.g;
    if (s.v === 'race') {
      if (Math.max(...g.pr) >= (s.goal || GOAL) || s.t >= TMAX.race) endGame(s, maxOf(g.pr));
    } else if (s.v === 'tug') {
      if (Math.abs(g.x) >= 1 || s.t >= TMAX.tug) { const w = g.x < -.001 ? 0 : g.x > .001 ? 1 : -1; endGame(s, w < 0 ? [] : s.sc.map((_, i) => i).filter(i => team(i) === w)); }
    } else if (s.v === 'balance') {
      for (let p = 0; p < s.n; p++) {
        if (g.o[p]) continue;
        const wob = Math.sin(s.t * 1.3 + g.ph[p]) * .5 + Math.sin(s.t * 2.9 + g.ph[p] * 2) * .3, amp = (.5 + .05 * s.t) * (s.wob || 1);
        g.v[p] += (g.b[p] * 2.4 + wob * amp * 2.6) * dt; g.v[p] *= 1 - .4 * dt; g.b[p] += g.v[p] * dt;
        if (Math.abs(g.b[p]) >= 1) { g.b[p] = Math.sign(g.b[p]); g.o[p] = Math.max(.01, s.t); }
      }
      const alive = g.o.map((o, i) => o ? -1 : i).filter(i => i >= 0);
      if (alive.length <= (s.n > 1 ? 1 : 0) || s.t >= TMAX.balance) {
        if (alive.length) endGame(s, alive); else { const top = Math.max(...g.o); endGame(s, g.o.map((o, i) => o === top ? i : -1).filter(i => i >= 0)); }
      }
    } else if (s.v === 'react') {
      if (g.st === 'wait' && s.t >= g.wt) { g.st = 'go'; g.gt = Math.round(s.t * 100) / 100; g.lk = g.lk.map(v => v >= 999 ? g.gt + .8 : 0); }
      else if (g.st === 'go' && s.t - g.gt > 3.5) { g.st = 'show'; g.w = -1; g.sh = 1; }
      else if (g.st === 'show') {
        g.sh -= dt;
        if (g.sh <= 0) {
          g.sub++;
          if (g.sub >= 3 || Math.max(...g.rw) >= 2) endGame(s, maxOf(g.rw));
          else { g.st = 'wait'; g.wt = s.t + 1.4 + rnd(s) * 2.8; g.w = -1; g.lk = g.lk.map(() => 0); }
        }
      }
    } else if (s.t > g.nt[g.nt.length - 1] + 1.1) endGame(s, maxOf(g.sc));
  }
  function result(s){
    if (s.phase !== 'over') return null;
    const top = Math.max(...s.sc), who = s.sc.map((v, i) => v === top ? i : -1).filter(i => i >= 0);
    return { winner: who.length === 1 ? who[0] : null, draw: who.length > 1, text: who.length > 1 ? 'Tied at ' + top : s.names[who[0]] + ' wins ' + s.sc.join(' to '), scores: s.sc.slice() };
  }

  /* ---------- bots ---------- */
  const gauss = () => Math.random() + Math.random() + Math.random() - 1.5;
  function ai(s, p, diff){
    if (s.phase !== 'play') return null;
    diff = diff || 3;
    const g = s.g, t = s.t, d = diff - 1;
    let m = minds.get(s); if (!m) minds.set(s, m = { ix: -1 });
    const key = s.ix * 10 + (g.sub || 0);
    if (m.key !== key) { m.key = key; m.n = []; m.plan = []; m.fs = []; m.go = []; }
    if (s.v === 'race' || s.v === 'tug') {
      if ((m.n[p] || 0) > t) return null;
      m.n[p] = t + (1 / [3.2, 4.6, 6, 7.4, 8.8][d]) * (.7 + Math.random() * .6);
      const last = g.lt[p];
      let side = last < 0 ? (Math.random() < .5 ? 0 : 1) : 1 - last;
      if (Math.random() < [.3, .18, .08, .03, .01][d]) side = last < 0 ? 0 : last;
      return { k: 'in', s: side };
    }
    if (s.v === 'balance') {
      if (g.o[p] || (m.n[p] || 0) > t) return null;
      m.n[p] = t + [.5, .34, .22, .14, .09][d] * (.7 + Math.random() * .6);
      const pred = g.b[p] + g.v[p] * [.08, .15, .22, .28, .32][d];
      if (Math.random() < [.3, .15, .06, .02, 0][d]) return null;
      const thr = [.3, .22, .14, .08, .04][d];
      return pred > thr ? { k: 'in', s: 0 } : pred < -thr ? { k: 'in', s: 1 } : null;
    }
    if (s.v === 'react') {
      if (g.st === 'wait') {
        if (m.fs[p] === undefined) m.fs[p] = Math.random() < [.3, .18, .09, .04, .02][d] ? t + Math.random() * Math.max(.1, g.wt - t) : -1;
        if (m.fs[p] >= 0 && t >= m.fs[p]) { m.fs[p] = -1; return { k: 'in', s: 0 }; }
        return null;
      }
      if (g.st === 'go') {
        if (m.go[p] === undefined) m.go[p] = g.gt + [.62, .48, .37, .29, .22][d] + Math.random() * .18;
        if (t >= m.go[p] && t >= g.lk[p]) return { k: 'in', s: 0 };
      }
      return null;
    }
    if (!m.plan[p]) m.plan[p] = g.nt.filter(() => Math.random() >= [.4, .25, .12, .05, .01][d]).map(x => x + gauss() * 2 * [.15, .1, .065, .04, .02][d]);
    if (m.plan[p].length && t >= m.plan[p][0]) { m.plan[p].shift(); return { k: 'in', s: 0 }; }
    return null;
  }

  /* ---------- screen ---------- */
  const CSS = `.g-tug-tap .tt-pads{flex:none;display:flex;flex-wrap:wrap;justify-content:center;gap:8px;padding:4px 8px calc(10px + env(safe-area-inset-bottom))}
.g-tug-tap .tt-pad{display:flex;gap:6px;flex:1 1 44%;max-width:360px}
.g-tug-tap .tt-pad button{flex:1;min-height:var(--bh,84px);border:2px solid var(--c);border-radius:12px;background:#fff;color:#1a1a1a;font:700 18px/1 system-ui,sans-serif;touch-action:none;cursor:pointer;padding:0}
.g-tug-tap .tt-pad button{transition:transform 90ms ease-out,background-color 90ms}
.g-tug-tap .tt-pad button.down{background:var(--c);color:#fff;transform:scale(.95)}`;
  const KEYSETS = [
    { keys: ['KeyA', 'KeyS'], label: 'A and S', short: ['A', 'S'] },
    { keys: ['KeyK', 'KeyL'], label: 'K and L', short: ['K', 'L'] },
    { keys: ['KeyZ', 'KeyX'], label: 'Z and X', short: ['Z', 'X'] },
    { keys: ['ArrowLeft', 'ArrowRight'], label: 'Left and right arrows', short: ['<', '>'] }
  ];
  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit;
    const k = kit.frame(el); k.root.classList.add('g-tug-tap');
    const an = kit.anim(ctx, k.root);
    const pads = document.createElement('div'); pads.className = 'tt-pads'; k.root.append(pads);
    let s = null, prev = null, got = 0, raf = 0, reported = false, built = 0, shake = [0, 0, 0, 0], flash = [], show = null, disp = { key: '', pr: [], b: [], x: null }, dk = 1, phaseAt = 0, lastFrame = performance.now();
    const sm = (cur, tgt) => cur == null || an.rm ? tgt : cur + (tgt - cur) * dk;           // ease the shown value toward the received one
    const local = ctx.me < 0;
    const mine = local ? ctx.players.map((p, i) => p.bot ? -1 : i).filter(i => i >= 0) : [ctx.me];
    const send = (p, side) => { const a = { k: 'in', s: side }; if (local) ctx.send(a, p); else ctx.send(a); };
    const unkeys = kit.keys((_, down, e) => {
      if (!down) return;
      const c = e.code;
      if (local) mine.forEach((p, n) => { const st = KEYSETS[n]; if (!st) return; const i = st.keys.indexOf(c); if (i >= 0) send(p, i); });
      else for (const st of KEYSETS) { const i = st.keys.indexOf(c); if (i >= 0) { send(ctx.me, i); break; } }
    });
    function buildPads(){
      if (built) return; built = 1;
      for (const p of mine) {
        const row = document.createElement('div'); row.className = 'tt-pad'; row.style.setProperty('--c', COLORS[p]); row.style.setProperty('--bh', mine.length > 2 ? '78px' : mine.length === 2 ? '96px' : '112px');
        [0, 1].forEach(side => {
          const b = document.createElement('button'); b.type = 'button'; b.textContent = side === 0 ? 'Left' : 'Right';
          b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('down'); an.play(b, 'nudge'); send(p, side); });
          const off = () => b.classList.remove('down');
          b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
          row.append(b);
        });
        pads.append(row);
      }
    }
    const nowT = age => s.t + (s.phase === 'play' ? age : 0);
    const cv = kit.canvas(k.stage, (g, w, h) => {
      if (!s) return;
      const now = performance.now(), age = Math.min(.1, (now - got) / 1000), n = s.n, G = s.g, t = nowT(age);
      const dkey = s.ix + s.v + (G.sub || 0); if (disp.key !== dkey) disp = { key: dkey, pr: [], b: [], x: null };
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1a1a1a'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3);
      g.textBaseline = 'middle'; g.textAlign = 'center';
      g.fillStyle = '#1a1a1a'; g.font = '700 ' + Math.round(Math.min(w * .075, 30)) + 'px Georgia,serif'; g.fillText(INFO[s.v][0], w / 2, 26);
      g.fillStyle = '#6f6b63'; g.font = Math.round(Math.min(w * .036, 14)) + 'px system-ui,sans-serif'; g.fillText('Game ' + (s.ix + 1) + ' of ' + s.rounds, w / 2, 50);
      let top = 66; const lane = Math.min(118, (h - top - 12) / n), lx = 14, lw = w - 28, U = lane / 74; top += (h - top - 12 - lane * n) / 2;
      const sq = (x, y, c, z) => { g.fillStyle = c; g.fillRect(x - z / 2, y - z / 2, z, z); g.strokeStyle = '#1a1a1a'; g.lineWidth = 2.5; g.strokeRect(x - z / 2, y - z / 2, z, z); };
      if (s.v === 'race') {
        for (let p = 0; p < n; p++) {
          const y = top + lane * p + lane / 2, sh = shake[p] > now ? Math.sin(now / 25) * 3 : 0, f = disp.pr[p] = sm(disp.pr[p], G.pr[p] / (s.goal || GOAL));
          const z = 24 * U, bw = 20 * U; g.fillStyle = '#f1ede3'; g.fillRect(lx, y - bw / 2, lw, bw); g.fillStyle = COLORS[p]; g.globalAlpha = .35; g.fillRect(lx, y - bw / 2, lw * f, bw); g.globalAlpha = 1;
          g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.strokeRect(lx, y - bw / 2, lw, bw); g.fillStyle = '#1a1a1a'; g.fillRect(lx + lw - 3, y - bw * .9, 3, bw * 1.8);
          sq(lx + z / 2 + (lw - z) * f + sh, y, COLORS[p], z);
        }
      } else if (s.v === 'tug') {
        const y = top + (h - top - 14) * .38, cx = w / 2, half = lw / 2 - 20, x = cx + (disp.x = sm(disp.x, G.x)) * half;
        g.fillStyle = COLORS[0]; g.globalAlpha = .18; g.fillRect(lx, y - 60, lw / 2, 120); g.fillStyle = COLORS[1]; g.fillRect(cx, y - 60, lw / 2, 120); g.globalAlpha = 1;
        g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.strokeRect(lx, y - 60, lw, 120); g.beginPath(); g.moveTo(cx, y - 60); g.lineTo(cx, y + 60); g.stroke();
        g.lineWidth = 6; g.beginPath(); g.moveTo(lx + 8, y); g.lineTo(lx + lw - 8, y); g.stroke();
        g.fillStyle = '#1a1a1a'; g.fillRect(x - 6, y - 46, 12, 92); g.fillStyle = '#e3b23c'; g.fillRect(x + 6, y - 46, 34, 24); g.strokeRect(x + 6, y - 46, 34, 24);
        const names = [[], []]; for (let p = 0; p < n; p++) names[team(p)].push(p);
        names.forEach((ps, ti) => ps.forEach((p, i) => sq(ti === 0 ? lx + 26 + i * 44 : lx + lw - 26 - i * 44, y + 92, COLORS[p], 32)));
        g.fillStyle = '#6f6b63'; g.font = '14px system-ui,sans-serif'; g.fillText('Left side', lx + 40, y - 74); g.fillText('Right side', lx + lw - 44, y - 74);
      } else if (s.v === 'balance') {
        for (let p = 0; p < n; p++) {
          const y = top + lane * p + lane / 2, out = G.o[p] > 0, b = disp.b[p] = sm(disp.b[p], G.b[p] + (out ? 0 : G.v[p] * age)), x = lx + lw / 2 + Math.max(-1, Math.min(1, b)) * (lw / 2 - 14);
          const bh = 24 * U; g.fillStyle = '#f1ede3'; g.fillRect(lx, y - bh / 2, lw, bh); g.fillStyle = '#c4503e'; g.globalAlpha = .28; g.fillRect(lx, y - bh / 2, lw * .16, bh); g.fillRect(lx + lw * .84, y - bh / 2, lw * .16, bh); g.globalAlpha = 1;
          g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.strokeRect(lx, y - bh / 2, lw, bh); g.beginPath(); g.moveTo(lx + lw / 2, y - bh * .75); g.lineTo(lx + lw / 2, y + bh * .75); g.stroke();
          g.globalAlpha = out ? .35 : 1; sq(x, y, COLORS[p], 28 * U); g.globalAlpha = 1;
          if (out) { g.fillStyle = '#c4503e'; g.font = '700 14px system-ui'; g.fillText('fell', lx + lw / 2, y - bh * .75 - 8); }
        }
      } else if (s.v === 'react') {
        const go = G.st === 'go' || (G.st === 'show' && G.w >= 0), box = Math.min(w - 40, h * .3, 200), cy = top + box / 2 + 6;
        g.fillStyle = go ? '#4d8a5c' : '#c4503e'; g.fillRect(w / 2 - box / 2, cy - box / 2, box, box); g.strokeStyle = '#1a1a1a'; g.lineWidth = 3; g.strokeRect(w / 2 - box / 2, cy - box / 2, box, box);
        g.fillStyle = '#fff'; g.font = '700 ' + Math.round(box * .24) + 'px Georgia,serif'; g.fillText(G.st === 'wait' ? 'Wait' : G.st === 'go' ? 'Tap' : G.w >= 0 ? NAMES[G.w] : 'Too slow', w / 2, cy - 4);
        if (G.st === 'show' && G.w >= 0) { g.font = '600 ' + Math.round(box * .1) + 'px system-ui'; g.fillText(G.ms + ' ms', w / 2, cy + box * .26); }
        const ly = cy + box / 2 + 22, cw = Math.min(90, lw / n);
        for (let p = 0; p < n; p++) {
          const x = w / 2 + (p - (n - 1) / 2) * cw, locked = G.st === 'wait' && G.lk[p] > t;
          sq(x, ly + 8, COLORS[p], 30);
          for (let i = 0; i < 2; i++) { g.fillStyle = i < G.rw[p] ? '#1a1a1a' : '#e4dfd2'; g.fillRect(x - 12 + i * 14, ly + 32, 10, 10); }
          if (G.lk[p] > t && G.st !== 'show') { g.fillStyle = '#c4503e'; g.font = '700 12px system-ui'; g.fillText('early', x, ly - 14); }
        }
      } else {
        const hit = lx + lw * .22, spd = lw * .42;
        for (let p = 0; p < n; p++) {
          const y = top + lane * p + lane / 2;
          g.fillStyle = '#f1ede3'; g.fillRect(lx, y - lane * .36, lw, lane * .72); g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.strokeRect(lx, y - lane * .36, lw, lane * .72);
          g.fillStyle = COLORS[p]; g.fillRect(hit - 2, y - lane * .36, 4, lane * .72); const nz = 24 * Math.min(U, 1.4);
          G.nt.forEach((nt, i) => {
            const x = hit + (nt - t) * spd; if (x < lx - 20 || x > lx + lw + 20) return;
            const gr = G.hm[i][p], c = gr === 3 ? '#4d8a5c' : gr === 2 ? '#e3b23c' : gr === 1 ? '#d67d2c' : COLORS[p];
            if (gr && x < hit - 14) g.globalAlpha = .35;
            g.fillStyle = c; g.fillRect(x - nz / 2, y - nz / 2, nz, nz); g.strokeRect(x - nz / 2, y - nz / 2, nz, nz); g.globalAlpha = 1;
          });
          g.fillStyle = COLORS[p]; g.font = '700 15px Georgia,serif'; g.textAlign = 'right'; g.fillText(String(G.sc[p]), lx + lw - 2, y - lane * .36 - 7); g.textAlign = 'center';
        }
      }
      const banner = (big, lines, color) => {
        const bh = 56 + lines.length * 24, y0 = h / 2 - bh / 2;
        g.fillStyle = 'rgba(250,248,243,.96)'; g.fillRect(lx, y0, lw, bh); g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.strokeRect(lx, y0, lw, bh);
        g.fillStyle = color || '#1a1a1a'; g.font = '700 ' + Math.round(Math.min(34, w * .08)) + 'px Georgia,serif'; g.fillText(big, w / 2, y0 + 28);
        lines.forEach((l, i) => { g.fillStyle = l.c || '#1a1a1a'; g.font = '600 ' + Math.round(Math.min(15, w * .04)) + 'px system-ui,sans-serif'; g.fillText(l.t, w / 2, y0 + 58 + i * 24); });
      };
      if (s.phase === 'count') {
        const rows = (local ? mine : [ctx.me]).map((p, i) => ({ t: NAMES[p] + ':  ' + (local ? KEYSETS[i].label : 'buttons below, or A and S'), c: COLORS[p] }));
        banner(s.cd > 1 ? INFO[s.v][0] : String(Math.max(1, Math.ceil(s.cd))), [{ t: INFO[s.v][1], c: '#6f6b63' }].concat(rows), null);
      } else if (s.phase === 'between') {
        const u = an.rm ? 1 : Math.min(1, (now - phaseAt) / 260), sc = 1 + 1.2 * Math.pow(1 - u, 3);           // the result slams down
        g.save(); g.globalAlpha = Math.min(1, u * 3); g.translate(w / 2, h / 2); g.scale(sc, sc); g.translate(-w / 2, -h / 2);
        banner(s.win.length === 0 ? 'No winner' : s.win.length === n ? 'Everyone ties' : s.win.map(p => NAMES[p]).join(' and ') + (s.win.length > 1 ? ' win' : ' wins'), [{ t: s.sc.map((v, i) => NAMES[i] + ' ' + v).join('   ') }], s.win.length === 1 ? COLORS[s.win[0]] : null);
        g.restore();
      }
    }, null);
    const loop = () => { raf = requestAnimationFrame(loop); const t = performance.now(); dk = 1 - Math.exp(-Math.min(.1, (t - lastFrame) / 1000) * 16); lastFrame = t; cv.redraw(); };
    raf = requestAnimationFrame(loop);
    ctx.onState(st => {
      prev = s; s = st; got = performance.now(); buildPads();
      if (!prev || prev.phase !== s.phase || prev.ix !== s.ix) phaseAt = got;
      k.stats(s.sc.map((v, i) => [!local && i === ctx.me ? 'You' : String(ctx.name(i)).slice(0, 10), v]));
      if (prev && prev.ix === s.ix && prev.phase === 'play' && s.phase === 'play') {
        const g = s.g, pg = prev.g;
        if (s.v === 'race' || s.v === 'tug') g.bad.forEach((b, i) => { if (b > pg.bad[i]) { shake[i] = got + 250; if (mine.includes(i)) ctx.sfx('bad'); } });
        if (s.v === 'react' && g.st === 'go' && pg.st === 'wait') ctx.sfx('good');
        if (s.v === 'react' && g.st === 'show' && pg.st === 'go') ctx.sfx(g.w >= 0 ? 'pop' : 'bad');
        if (s.v === 'rhythm') g.hm.forEach((row, i) => row.forEach((v, p) => { if (v && !pg.hm[i][p] && mine.includes(p)) ctx.sfx(v === 3 ? 'good' : 'tap'); }));
        if (s.v === 'balance') g.o.forEach((o, i) => { if (o && !pg.o[i]) ctx.sfx('pop'); });
        if ((s.v === 'race' || s.v === 'tug') && ((s.v === 'race' ? g.pr.reduce((a, b) => a + b, 0) : 0) % 4 === 0) && s.v === 'race' && g.pr.some((v, i) => v > pg.pr[i] && mine.includes(i))) ctx.sfx('tick');
      }
      if (prev && prev.phase === 'count' && s.phase === 'play') ctx.sfx('place');
      if (prev && prev.phase === 'play' && s.phase === 'between') ctx.sfx(s.win.some(p => local || p === ctx.me) ? 'win' : 'bad');
      if (s.phase === 'over' && !reported) {
        reported = true; const r = result(s);
        if (!local && r.winner === ctx.me) ctx.save.set('wins', ctx.save.get('wins', 0) + 1);
        A.ui.report(el, { title: r.text, series: s.hist[0].length > 2 ? s.hist.map((d, i) => ({ name: ctx.name(i), color: COLORS[i], data: d })) : [], xLabel: 'Game', yLabel: 'Points', stats: [['Games', s.rounds], ['Your match wins', ctx.save.get('wins', 0)]] });
      }
    });
    return { destroy(){ cancelAnimationFrame(raf); unkeys(); cv.destroy(); k.destroy(); } };
  }

  function cover(){
    const sq = (x, y, c) => `<rect x="${x}" y="${y}" width="64" height="64" fill="${c}" stroke="#1a1a1a" stroke-width="9"/>`;
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>' +
      '<rect x="40" y="170" width="216" height="172" fill="#3b6ea8" opacity=".2"/><rect x="256" y="170" width="216" height="172" fill="#c4503e" opacity=".2"/><rect x="40" y="170" width="432" height="172" fill="none" stroke="#1a1a1a" stroke-width="8"/>' +
      '<path d="M60 256H452" stroke="#1a1a1a" stroke-width="12"/><path d="M256 170V342" stroke="#1a1a1a" stroke-width="6"/>' +
      '<rect x="296" y="214" width="16" height="84" fill="#1a1a1a"/><rect x="312" y="214" width="40" height="28" fill="#e3b23c" stroke="#1a1a1a" stroke-width="7"/>' +
      sq(70, 354, '#3b6ea8') + sq(150, 354, '#4d8a5c') + sq(298, 354, '#c4503e') + sq(378, 354, '#d67d2c') + '</svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade && window.Arcade.css) window.Arcade.css(CSS);
  Arcade.register({
    id: 'tug-tap', title: 'Tug Tap', tagline: 'Quick tap duels, two keys each.', cat: 'arcade',
    how: 'A match is a run of short games: tug of war, balance, reaction, rhythm and a tap race. Each player uses two keys or two big buttons. Win a game to score a point. Most points after the last game wins.',
    colors: ['#c4503e', '#4a1a12'], kind: 'realtime', players: { min: 2, max: 4 }, modes: ['ai', 'local', 'party'],
    options: [
      { id: 'games', label: 'Games', type: 'select', choices: [{ v: 'mix', label: 'Mix of all' }, { v: 'tug', label: 'Tug of war' }, { v: 'balance', label: 'Balance' }, { v: 'react', label: 'Reaction' }, { v: 'rhythm', label: 'Rhythm' }, { v: 'race', label: 'Tap race' }], default: 'mix' },
      { id: 'goal', label: 'Tap race length', hint: 'How many taps to reach the line', type: 'select', choices: [{ v: 'short', label: 'Short' }, { v: 'normal', label: 'Normal' }, { v: 'long', label: 'Long' }], default: 'normal' },
      { id: 'alt', label: 'Must alternate sides', hint: 'In tug of war and tap race, tapping the same side twice does not count. Off lets you mash one side', type: 'toggle', default: true },
      { id: 'wobble', label: 'Balance wobble', hint: 'How hard the balance game shakes', type: 'select', choices: [{ v: 'calm', label: 'Calm' }, { v: 'normal', label: 'Normal' }, { v: 'wild', label: 'Wild' }], default: 'normal' },
      { id: 'beats', label: 'Rhythm blocks', hint: 'How many blocks come down the lane', type: 'select', choices: [{ v: 'few', label: 'Few' }, { v: 'normal', label: 'Normal' }, { v: 'many', label: 'Many' }], default: 'normal' },
      { id: 'rounds', label: 'Number of games', type: 'select', choices: [{ v: 3, label: '3' }, { v: 5, label: '5' }, { v: 7, label: '7' }, { v: 10, label: '10' }], default: 5 },
    ].concat(Arcade.kit ? [Arcade.kit.animOption] : []),
    init, action, tick, ai, result, cover, mount
  });
})();
