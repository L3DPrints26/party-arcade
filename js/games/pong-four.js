/* Pong Four: 2 to 4 paddles on a square, one on each side. Miss the ball and you lose a life; empty or knocked out sides turn into walls.
   The ball gets faster with every hit. Fixed step, positions in a 100 x 100 arena. */
(function(){
  'use strict';
  const S = 100, PD = 3, R = 1.8, L0 = 20, PS = 86, V0 = 44, VMAX = 230;
  const COLORS = ['#3b6ea8', '#c4503e', '#4d8a5c', '#d67d2c'], NAMES = ['Blue', 'Red', 'Green', 'Orange'];
  // side 0 bottom, 1 top, 2 left, 3 right
  const PLANE = [S - PD - R, PD + R, PD + R, S - PD - R], OUT = [1, -1, -1, 1], WALLP = [S - R, R, R, S - R], GOAL = [S, 0, 0, S];
  const minds = new WeakMap();
  function rnd(s){ s.rs = (Math.imul(s.rs, 1664525) + 1013904223) >>> 0; return s.rs / 4294967296; }

  function serve(s){
    const alive = s.pl.map((p, i) => s.lv[i] > 0 ? i : -1).filter(i => i >= 0);
    const who = alive[(s.sn++) % alive.length], a = (rnd(s) - .5) * .9;
    // aim at that player's side
    const base = [Math.PI / 2, -Math.PI / 2, Math.PI, 0][who], ang = base + a;
    const v0 = s.v0 || V0;
    return { x: 50, y: 50, vx: Math.cos(ang) * v0, vy: Math.sin(ang) * v0, sp: v0, h: 0 };
  }
  function init(players, opts){
    opts = opts || {};
    const n = players.length, lives = +opts.lives || 3, balls = +opts.balls || 1;
    const s = { v0: { slow: 36, normal: V0, fast: 58 }[opts.speed] || V0, up: opts.speedup !== false, n, lives, nb: balls > 1 ? 2 : 1, rs: 4242 + n * 11, sn: 0, phase: 'count', cd: 3, sv: 0, t: 0, lv: players.map(() => lives), ht: players.map(() => 0), hist: players.map(() => [lives]), L: +opts.size || L0,
      pl: players.map(() => ({ p: 50, d: 0, t: -1, v: 0 })), names: players.map((p, i) => p.name || NAMES[i]), bl: [] };
    s.bl = Array.from({ length: s.nb }, () => serve(s));
    return s;
  }
  function action(s, p, a){
    const r = s.pl[p];
    if (!r || !a || a.k !== 'in' || s.phase === 'over' || s.lv[p] <= 0) return null;
    let ch = false;
    if (a.d !== undefined && (a.d === -1 || a.d === 0 || a.d === 1) && r.d !== a.d) { r.d = a.d; ch = true; if (a.d !== 0 && a.t === undefined) r.t = -1; }
    if (a.t !== undefined && a.t >= -1 && a.t <= S && r.t !== a.t) { r.t = a.t; ch = true; }
    return ch ? s : null;
  }
  function movePads(s, dt){
    s.pl.forEach((r, i) => {
      if (s.lv[i] <= 0) { r.v = 0; return; }
      let dir = r.d;
      if (r.t >= 0) dir = Math.max(-1, Math.min(1, (r.t - r.p) / (PS * dt)));
      const half = s.L / 2;
      r.p = Math.max(half, Math.min(S - half, r.p + dir * PS * dt));
      r.v = Math.abs(dir) < .01 ? 0 : dir;
    });
  }
  function goal(s, q, b, k){
    s.lv[q]--; s.hist.forEach((h, i) => h.push(s.lv[i]));
    s.ev = (s.ev || 0) + 1; s.gq = q;
    s.bl[k] = serve(s); s.sv = 1.2;
    if (s.lv.filter(v => v > 0).length <= 1) { s.phase = 'over'; }
  }
  function stepBall(s, b, k, dt){
    b.x += b.vx * dt; b.y += b.vy * dt;
    for (let q = 0; q < 4; q++) {
      const vert = q < 2, n = vert ? b.y : b.x, vn = vert ? b.vy : b.vx, out = vn * OUT[q] > 0;
      if (!out) continue;
      const live = q < s.n && s.lv[q] > 0;
      if (live) {
        if ((n - PLANE[q]) * OUT[q] >= 0 && (n - PLANE[q]) * OUT[q] < 4) {
          const t = vert ? b.x : b.y, off = (t - s.pl[q].p) / (s.L / 2);
          if (Math.abs(off) <= 1 + R * .6 / (s.L / 2)) {
            const sp = Math.min(VMAX, b.sp * (s.up === false ? 1 : 1.06)), vt = Math.max(-.85, Math.min(.85, (vert ? b.vx : b.vy) / b.sp * .35 + Math.max(-1, Math.min(1, off)) * .75)), nn = Math.sqrt(1 - vt * vt);
            if (vert) { b.vx = vt * sp; b.vy = -OUT[q] * nn * sp; b.y = PLANE[q]; } else { b.vy = vt * sp; b.vx = -OUT[q] * nn * sp; b.x = PLANE[q]; }
            b.sp = sp; b.h++; s.ht[q]++; s.hit = (s.hit || 0) + 1; s.hq = q;
            return;
          }
        }
        if ((n - GOAL[q]) * OUT[q] >= 0) { goal(s, q, b, k); return; }
      } else if ((n - WALLP[q]) * OUT[q] >= 0) {
        if (vert) { b.vy = -b.vy; b.y = WALLP[q]; } else { b.vx = -b.vx; b.x = WALLP[q]; }
        s.wl = (s.wl || 0) + 1;
      }
    }
  }
  function tick(s, dt){
    if (s.phase === 'over') return;
    if (s.phase === 'count') { s.cd -= dt; if (s.cd <= 0) s.phase = 'play'; return; }
    s.t += dt;
    movePads(s, dt);
    if (s.sv > 0) { s.sv -= dt; return; }
    s.bl.forEach((b, k) => {
      for (let i = 0; i < 2 && s.phase === 'play'; i++) stepBall(s, b, k, dt / 2);
      // long rallies keep speeding up so nothing lasts forever
      b.sp = Math.min(VMAX, b.sp + (s.up === false ? 0 : dt * 1.2)); const m = Math.hypot(b.vx, b.vy) || 1; b.vx *= b.sp / m; b.vy *= b.sp / m;
      // never let the ball crawl along a wall: keep some motion across the arena
      if (Math.abs(b.vx) < b.sp * .12) b.vx += (b.vx < 0 ? -1 : 1) * b.sp * .05;
      if (Math.abs(b.vy) < b.sp * .12) b.vy += (b.vy < 0 ? -1 : 1) * b.sp * .05;
    });
  }
  function result(s){
    if (s.phase !== 'over') return null;
    const w = s.lv.findIndex(v => v > 0);
    return w < 0 ? { winner: null, draw: true, text: 'Everybody is out', scores: s.lv.slice() } : { winner: w, draw: false, text: s.names[w] + ' is the last one standing', scores: s.lv.slice() };
  }

  /* ---------- bots ---------- */
  // where will the ball cross my side? walls everywhere else
  function predict(s, q, b){
    let x = b.x, y = b.y, vx = b.vx, vy = b.vy;
    for (let i = 0; i < 400; i++) {
      x += vx * .02; y += vy * .02;
      for (let w = 0; w < 4; w++) {
        const vert = w < 2, n = vert ? y : x, vn = vert ? vy : vx;
        if (vn * OUT[w] <= 0) continue;
        if (w === q) { if ((n - PLANE[w]) * OUT[w] >= 0) return vert ? x : y; continue; }
        const live = w < s.n && s.lv[w] > 0, lim = live ? PLANE[w] : WALLP[w];
        if ((n - lim) * OUT[w] >= 0) { if (vert) { vy = -vy; y = lim; } else { vx = -vx; x = lim; } }
      }
    }
    return null;
  }
  function ai(s, p, diff){
    const r = s.pl[p];
    if (s.phase !== 'play' || !r || s.lv[p] <= 0) return null;
    let m = minds.get(s); if (!m) minds.set(s, m = { next: [], aim: [] });
    diff = diff || 3;
    if ((m.next[p] || 0) > s.t) return null;
    const gap = [.5, .34, .22, .13, .07][diff - 1] * (.75 + Math.random() * .5);
    m.next[p] = s.t + gap;
    // the ball that reaches my side first
    let best = null, bt = 1e9;
    for (const b of s.bl) {
      const vert = p < 2, vn = vert ? b.vy : b.vx;
      if (vn * OUT[p] <= 0) continue;
      const dist = Math.abs((vert ? b.y : b.x) - PLANE[p]) / Math.abs(vn);
      if (dist < bt) { bt = dist; best = b; }
    }
    let want = 50;
    if (best) {
      const hit = predict(s, p, best);
      if (hit != null) {
        const err = [12, 8, 5, 2.5, 1][diff - 1];
        // better bots also hit with the paddle edge to change the angle
        want = hit + (Math.random() - .5) * 2 * err + (diff >= 4 ? (Math.random() - .5) * s.L * .8 : (Math.random() - .5) * s.L * .15);
        if (diff === 1 && Math.random() < .15) want += (Math.random() - .5) * 30;
      }
    }
    const lim = [.5, .65, .8, .95, 1.1][diff - 1] * PS * gap * 1.6;     // slower bots cannot cross the arena in time
    want = r.p + Math.max(-lim, Math.min(lim, want - r.p));
    want = Math.max(s.L / 2, Math.min(S - s.L / 2, want));
    return { k: 'in', t: Math.round(want * 10) / 10, d: 0 };
  }

  /* ---------- screen ---------- */
  const CSS = `.g-pong-four .pf-pads{flex:none;display:flex;flex-wrap:wrap;justify-content:center;gap:6px 14px;padding:2px 8px calc(8px + env(safe-area-inset-bottom))}
.g-pong-four .pf-pad{display:flex;gap:6px;flex:1 1 40%;max-width:230px}
.g-pong-four .pf-pad button{flex:1;min-height:var(--bh,58px);border:2px solid var(--c);border-radius:10px;background:#fff;color:#1a1a1a;font:700 24px/1 system-ui,sans-serif;touch-action:none;cursor:pointer;padding:0}
.g-pong-four .pf-pad button.down{background:var(--c);color:#fff}`;
  const KEYSETS = [
    { keys: { KeyA: -1, KeyD: 1 }, label: 'A and D' },
    { keys: { ArrowLeft: -1, ArrowRight: 1 }, label: 'Left and right arrows' },
    { keys: { KeyW: -1, KeyS: 1 }, label: 'W and S' },
    { keys: { ArrowUp: -1, ArrowDown: 1 }, label: 'Up and down arrows' }
  ];
  function mount(el, ctx){
    const A = window.Arcade, kit = A.kit;
    const O = ctx.opts || {};
    const k = kit.frame(el); k.root.classList.add('g-pong-four');
    const pads = document.createElement('div'); pads.className = 'pf-pads'; k.root.append(pads);
    let s = null, prev = null, got = 0, raf = 0, parts = [], reported = false, built = 0;
    const local = ctx.me < 0;
    const mine = local ? ctx.players.map((p, i) => p.bot ? -1 : i).filter(i => i >= 0) : [ctx.me];
    const send = (p, a) => { a.k = 'in'; if (local) ctx.send(a, p); else ctx.send(a); };
    const held = {};
    const setDir = (p, key, dir, down) => {
      const h = held[p] || (held[p] = []), i = h.indexOf(dir);
      if (down && i < 0) h.push(dir); else if (!down && i >= 0) h.splice(i, 1);
      send(p, { d: h.length ? h[h.length - 1] : 0, t: -1 });
    };
    const unkeys = kit.keys((_, down, e) => {
      const c = e.code;
      if (local) mine.forEach((p, n) => { const st = KEYSETS[n]; if (st && st.keys[c] != null) setDir(p, c, st.keys[c], down); });
      else {
        const me = ctx.me, st = KEYSETS[me] || KEYSETS[0];
        let d = st.keys[c];
        if (d == null) d = me < 2 ? (KEYSETS[0].keys[c] != null ? KEYSETS[0].keys[c] : KEYSETS[1].keys[c]) : (KEYSETS[2].keys[c] != null ? KEYSETS[2].keys[c] : KEYSETS[3].keys[c]);
        if (d != null) setDir(me, c, d, down);
      }
    });
    function buildPads(){
      if (built) return; built = 1;
      for (const p of mine) {
        const row = document.createElement('div'); row.className = 'pf-pad'; row.style.setProperty('--c', COLORS[p]); row.style.setProperty('--bh', mine.length > 2 ? '46px' : '62px');
        const add = (label, dir) => {
          const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
          b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('down'); setDir(p, label, dir, true); });
          const off = () => { if (b.classList.contains('down')) { b.classList.remove('down'); setDir(p, label, dir, false); } };
          b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
          row.append(b);
        };
        const vert = p >= 2; add(vert ? '↑' : '←', -1); add(vert ? '↓' : '→', 1); pads.append(row);
      }
    }
    // drag on the arena to slide your paddle (one player on this screen)
    let drag = false;
    k.stage.style.touchAction = 'none';
    const aim = e => {
      if (mine.length !== 1 || !s) return;
      const pt = cv.point(e), p = mine[0], u = cv.w / S;
      send(p, { t: Math.max(0, Math.min(S, (p < 2 ? pt.x : pt.y) / u)) });
    };
    k.stage.addEventListener('pointerdown', e => { drag = true; aim(e); });
    k.stage.addEventListener('pointermove', e => { if (drag) aim(e); });
    const dragEnd = () => { if (drag && mine.length === 1) send(mine[0], { t: -1, d: 0 }); drag = false; };
    addEventListener('pointerup', dragEnd);
    const cv = kit.canvas(k.stage, (g, w) => {
      if (!s) return;
      const u = w / S, now = performance.now(), age = Math.min(.08, (now - got) / 1000), half = s.L / 2;
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, w);
      g.strokeStyle = '#ece8de'; g.lineWidth = 1; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, w); g.moveTo(0, w / 2); g.lineTo(w, w / 2); g.stroke();
      g.beginPath(); g.arc(w / 2, w / 2, u * 14, 0, 7); g.stroke();
      // walls for sides without a live player
      for (let q = 0; q < 4; q++) {
        if (q < s.n && s.lv[q] > 0) continue;
        g.fillStyle = '#4a4741';
        if (q < 2) g.fillRect(0, q === 0 ? w - u * PD : 0, w, u * PD); else g.fillRect(q === 2 ? 0 : w - u * PD, 0, u * PD, w);
      }
      // paddles and lives
      s.pl.forEach((r, q) => {
        if (s.lv[q] <= 0) return;
        const pos = Math.max(half, Math.min(S - half, r.p + r.v * PS * age)) * u, len = s.L * u, th = u * PD;
        g.fillStyle = COLORS[q]; g.strokeStyle = '#1a1a1a'; g.lineWidth = 2.5;
        let x, y, ww, hh;
        if (q < 2) { x = pos - len / 2; y = q === 0 ? w - th : 0; ww = len; hh = th; } else { x = q === 2 ? 0 : w - th; y = pos - len / 2; ww = th; hh = len; }
        g.fillRect(x, y, ww, hh); g.strokeRect(x + 1, y + 1, ww - 2, hh - 2);
        for (let i = 0; i < s.lv[q]; i++) {
          const sz = u * 2.2, gap = u * 3.2; g.fillStyle = COLORS[q]; g.globalAlpha = .9;
          const bx = q < 2 ? w * .5 + (i - (s.lv[q] - 1) / 2) * gap - sz / 2 : (q === 2 ? u * 7 : w - u * 7 - sz);
          const by = q < 2 ? (q === 0 ? w - u * 8 : u * 6) : w * .5 + (i - (s.lv[q] - 1) / 2) * gap - sz / 2;
          g.fillRect(bx, by, sz, sz); g.strokeRect(bx, by, sz, sz); g.globalAlpha = 1;
        }
      });
      for (const b of s.bl) {
        const mv = s.sv > 0 || s.phase !== 'play' ? 0 : age, X = (b.x + b.vx * mv) * u, Y = (b.y + b.vy * mv) * u;
        if (O.aim !== false && s.sv > 0 && s.phase === 'play') {
          const m = Math.hypot(b.vx, b.vy); g.strokeStyle = '#6f6b63'; g.lineWidth = 2; g.setLineDash([5, 5]); g.beginPath(); g.moveTo(X, Y); g.lineTo(X + b.vx / m * u * 16, Y + b.vy / m * u * 16); g.stroke(); g.setLineDash([]);
        }
        g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(X, Y, u * R, 0, 7); g.fill();
        const f = (b.sp - (s.v0 || V0)) / (VMAX - (s.v0 || V0)); g.fillStyle = '#e3b23c'; g.fillRect(X - u * R * .45, Y - u * R * .45, u * R * .9 * (.4 + f * .6), u * R * .9 * (.4 + f * .6));
      }
      parts = parts.filter(p => now - p.t < 380);
      for (const p of parts) { const t = (now - p.t) / 380; g.fillStyle = p.c; g.globalAlpha = 1 - t; for (let i = 0; i < 6; i++) { const a = i * 1.047 + p.a, d = u * (1 + t * 6), q = u * 1.3 * (1 - t); g.fillRect(p.x * u + Math.cos(a) * d - q / 2, p.y * u + Math.sin(a) * d - q / 2, q, q); } g.globalAlpha = 1; }
      g.strokeStyle = '#1a1a1a'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, w - 3);
      if (s.phase === 'count') {
        const rows = (local ? mine : [ctx.me]).map((p, n) => ({ t: NAMES[p] + ':  ' + (local ? KEYSETS[n].label : KEYSETS[p].label + ' or drag'), c: COLORS[p] }));
        const bh = u * (14 + rows.length * 5);
        g.fillStyle = 'rgba(250,248,243,.95)'; g.fillRect(u * 4, w / 2 - bh / 2, w - u * 8, bh); g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.strokeRect(u * 4, w / 2 - bh / 2, w - u * 8, bh);
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1a1a1a'; g.font = '700 ' + Math.round(u * 8) + 'px Georgia,serif'; g.fillText(s.cd > 1 ? 'Defend your side' : String(Math.max(1, Math.ceil(s.cd))), w / 2, w / 2 - bh / 2 + u * 7.5);
        rows.forEach((l, n) => { g.fillStyle = l.c; g.font = '600 ' + Math.round(u * 3.6) + 'px system-ui,sans-serif'; g.fillText(l.t, w / 2, w / 2 - bh / 2 + u * 15 + n * u * 5); });
      } else if (s.phase === 'over') {
        const r = result(s); g.fillStyle = 'rgba(250,248,243,.93)'; g.fillRect(0, w * .4, w, w * .2); g.fillStyle = r.winner != null ? COLORS[r.winner] : '#1a1a1a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 ' + Math.round(u * 6) + 'px Georgia,serif'; g.fillText(r.winner != null ? NAMES[r.winner] + ' wins' : 'Draw', w / 2, w / 2);
      }
    }, 1);
    const loop = () => { raf = requestAnimationFrame(loop); cv.redraw(); };
    raf = requestAnimationFrame(loop);
    ctx.onState(st => {
      prev = s; s = st; got = performance.now(); buildPads();
      k.stats(s.lv.map((v, i) => [!local && i === ctx.me ? 'You' : String(ctx.name(i)).slice(0, 10), v > 0 ? v : 'out']));
      if (prev) {
        if ((s.hit || 0) > (prev.hit || 0)) { ctx.sfx('tap'); const b = s.bl[0]; parts.push({ x: b.x, y: b.y, c: COLORS[s.hq], t: got, a: 0 }); }
        if ((s.wl || 0) > (prev.wl || 0)) ctx.sfx('tick');
        if ((s.ev || 0) > (prev.ev || 0)) { ctx.sfx(local || s.gq !== ctx.me ? 'pop' : 'bad'); const q = s.gq; parts.push({ x: q < 2 ? 50 : q === 2 ? 2 : 98, y: q === 0 ? 98 : q === 1 ? 2 : 50, c: COLORS[q], t: got, a: .4 }); }
      }
      if (s.phase === 'over' && !reported) {
        reported = true; const r = result(s);
        ctx.sfx(r.winner != null && (local || r.winner === ctx.me) ? 'win' : 'lose');
        if (!local && r.winner === ctx.me) ctx.save.set('wins', ctx.save.get('wins', 0) + 1);
        A.ui.report(el, { title: r.text, series: s.hist[0].length > 3 ? s.hist.map((d, i) => ({ name: ctx.name(i), color: COLORS[i], data: d })) : [], xLabel: 'Goal', yLabel: 'Lives', stats: [['Your saves', s.ht[local ? 0 : ctx.me]], ['Your match wins', ctx.save.get('wins', 0)]] });
      }
    });
    return { destroy(){ cancelAnimationFrame(raf); unkeys(); removeEventListener('pointerup', dragEnd); cv.destroy(); k.destroy(); } };
  }

  function cover(){
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>' +
      '<rect x="24" y="24" width="464" height="464" fill="#fff" stroke="#1a1a1a" stroke-width="10"/><circle cx="256" cy="256" r="70" fill="none" stroke="#d9d4c8" stroke-width="6"/>' +
      '<rect x="176" y="448" width="160" height="40" fill="#3b6ea8" stroke="#1a1a1a" stroke-width="10"/><rect x="196" y="24" width="160" height="40" fill="#c4503e" stroke="#1a1a1a" stroke-width="10"/>' +
      '<rect x="24" y="150" width="40" height="160" fill="#4d8a5c" stroke="#1a1a1a" stroke-width="10"/><rect x="448" y="206" width="40" height="160" fill="#d67d2c" stroke="#1a1a1a" stroke-width="10"/>' +
      '<path d="M300 212L350 160" stroke="#6f6b63" stroke-width="6" stroke-dasharray="14 12"/><circle cx="288" cy="224" r="22" fill="#1a1a1a"/></svg>';
  }

  if (typeof window !== 'undefined' && window.Arcade && window.Arcade.css) window.Arcade.css(CSS);
  Arcade.register({
    id: 'pong-four', title: 'Pong Four', tagline: 'Four paddles. One ball.', cat: 'arcade',
    how: 'Each player guards one side of the square. Bounce the ball back or lose a life. Every hit makes it faster, and a side that is knocked out turns into a wall. Last one with lives left wins.',
    colors: ['#3b6ea8', '#162c47'], kind: 'realtime', players: { min: 2, max: 4 }, modes: ['ai', 'local', 'party'],
    options: [
      { id: 'lives', label: 'Lives', type: 'select', choices: [{ v: 3, label: '3' }, { v: 5, label: '5' }, { v: 7, label: '7' }], default: 3 },
      { id: 'balls', label: 'Balls', type: 'select', choices: [{ v: 1, label: 'One' }, { v: 2, label: 'Two' }], default: 1 },
      { id: 'speed', label: 'Ball speed', hint: 'How fast the ball starts', type: 'select', choices: [{ v: 'slow', label: 'Slow' }, { v: 'normal', label: 'Normal' }, { v: 'fast', label: 'Fast' }], default: 'normal' },
      { id: 'speedup', label: 'Ball speeds up', hint: 'Every hit makes the ball faster. Off keeps one steady speed', type: 'toggle', default: true },
      { id: 'aim', label: 'Show serve direction', hint: 'A dashed line shows where the ball is about to go', type: 'toggle', default: true },
      { id: 'size', label: 'Paddle size', type: 'select', choices: [{ v: 16, label: 'Small' }, { v: 20, label: 'Normal' }, { v: 26, label: 'Large' }], default: 20 }
    ],
    init, action, tick, ai, result, cover, mount
  });
})();
