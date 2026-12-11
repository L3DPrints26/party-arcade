/* Party Arcade: shared frame for the simple games, so they all look and behave the same.
   const k = Arcade.kit.frame(el);
   k.stats([['Score', 10], ['Best', 40]]);  k.note('Fill a row to clear it');  k.stage (element for the board)
   k.buttons([{ label: 'Undo', onClick, disabled, primary, on }]);  k.destroy()
   const c = Arcade.kit.canvas(k.stage, (g, w, h) => {...}, ratio);   // ratio = width / height; c.redraw(), c.point(event), c.destroy()
   Arcade.kit.keys(handler)  -> remove()   // keydown/keyup, arrows and space never scroll the page */
(function(){
  'use strict';
  const A = window.Arcade;
  const colors = { paper: '#faf8f3', ink: '#1a1a1a', mute: '#6f6b63', line: '#d9d4c8', tile: '#ffffff', red: '#c4503e', blue: '#3b6ea8', green: '#4d8a5c', yellow: '#e3b23c', purple: '#76589e', orange: '#d67d2c', teal: '#2f8c88' };
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

  function frame(host){
    const root = el('div', 'kit'), stats = el('div', 'kit-stats'), note = el('div', 'kit-note'), stage = el('div', 'kit-stage'), bar = el('div', 'kit-controls');
    root.append(stats, note, stage, bar);
    host.append(root);
    let statKey = '', btnList = [];
    return {
      root, stage,
      stats(list){
        const key = JSON.stringify(list);
        if (key === statKey) return;
        statKey = key; stats.textContent = '';
        for (const [label, value] of list) { const s = el('div', 'kit-stat'); s.append(el('b', '', String(value)), el('span', '', label)); stats.append(s); }
      },
      note(text){ if (note.textContent !== (text || '')) note.textContent = text || ''; },
      buttons(list){
        bar.textContent = '';
        btnList = list.map(b => {
          const n = el('button', 'kit-btn' + (b.primary ? ' primary' : '') + (b.on ? ' on' : ''), b.label);
          n.type = 'button'; n.disabled = !!b.disabled;
          n.onclick = () => { A.sfx('tap'); if (b.onClick) b.onClick(n); };
          bar.append(n); return n;
        });
        return btnList;
      },
      destroy(){ root.remove(); }
    };
  }

  function canvas(stage, draw, ratio){
    const c = el('canvas'), g = c.getContext('2d');
    stage.append(c);
    const api = {
      el: c, g, w: 0, h: 0,
      redraw(){ if (api.w) { draw(g, api.w, api.h); } },
      point(e){ const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) * api.w / r.width, y: (e.clientY - r.top) * api.h / r.height }; },
      destroy(){ ro.disconnect(); c.remove(); }
    };
    function fit(){
      const cs = getComputedStyle(stage);
      let w = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), h = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      if (w <= 0 || h <= 0) return;
      if (ratio) { if (w / h > ratio) w = h * ratio; else h = w / ratio; }
      const d = Math.min(2, window.devicePixelRatio || 1);
      api.w = Math.floor(w); api.h = Math.floor(h);
      c.style.width = api.w + 'px'; c.style.height = api.h + 'px';
      c.width = Math.round(api.w * d); c.height = Math.round(api.h * d);
      g.setTransform(d, 0, 0, d, 0, 0);
      api.redraw();
    }
    const ro = new ResizeObserver(fit);
    ro.observe(stage);
    fit();
    return api;
  }

  function keys(handler){
    const on = down => e => {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault();
      if (down && e.repeat) return;
      handler(e.key.length === 1 ? e.key.toLowerCase() : e.key, down, e);
    };
    const d = on(true), u = on(false);
    addEventListener('keydown', d); addEventListener('keyup', u);
    return () => { removeEventListener('keydown', d); removeEventListener('keyup', u); };
  }

  // games that use the paper look for their menus and level lists too (add new ids here)
  const paper = new Set('auto-squads backgammon beat-dash binary-puzzle blast-grid block-claim block-fit brick-builder bubble-pop card-climb chain-reaction color-gate crazy-eights dice-poker dodge-field draw-guess dungeon-squares flap-gap flood-it freecell frontier futoshiki gear-works gin-rummy go golf-solitaire gravity-flip grid-tag hangman hashi hearts helix-drop hex hitori hop-up kenken killer-sudoku lane-defense lane-runner light-cycles mahjong-match mastermind masyu math-sprint maze-chase merge-grove mills nonogram nurikabe orbit-sling paint-turf pattern-memory peg-solitaire pipe-fit pong-four pyramid queens quick-hands rail-builder road-hop rock-drift sky-guard slide-tiles slitherlink spider square-jump stack-tower star-battle star-defender tangram tents territory-war tile-beats tile-pop tower-defense tripeaks trivia-night tug-tap typing-race unblock water-sort word-grid zig-zag'.split(' '));

  /* Animation helpers shared by the games (client side only). Usage:
       const an = Arcade.kit.anim(ctx, wrapEl);   // adds class kit-rm to wrapEl when reduced; an.rm is true when reduced
       an.play(node, 'pop'|'shake'|'slidein'|'slideout'|'pulse'|'drop'|'flip'|'stamp'|'nudge'); an.count(node, to, fmt); an.tween(ms, fn(t 0..1), ease); an.sfx(name)
     Option for every game's options array: Arcade.kit.animOption */
  const animOption = { id: 'anim', label: 'Animations', hint: 'Reduced turns off most motion', type: 'select', choices: [{ v: 'full', label: 'Full' }, { v: 'reduced', label: 'Reduced' }], default: 'full' };
  const eases = { out: t => 1 - Math.pow(1 - t, 3), inout: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, back: t => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }, lin: t => t };
  function anim(ctx, wrap){
    const mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    const rm = () => !!((ctx && ctx.opts && ctx.opts.anim === 'reduced') || (mq && mq.matches));
    const api = { animOption, eases, get rm(){ return rm(); } };
    if (wrap) wrap.classList.toggle('kit-rm', rm());
    api.play = (node, name, ms) => {
      if (!node || rm()) return;
      const cls = 'ka-' + name;
      node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls);
      clearTimeout(node._kaT); node._kaT = setTimeout(() => node.classList.remove(cls), (ms || 420));
    };
    api.tween = (ms, fn, ease, done) => {
      const e = typeof ease === 'function' ? ease : eases[ease || 'out'];
      if (rm() || ms <= 0) { fn(1); if (done) done(); return () => {}; }
      let id = 0, t0 = 0;
      const step = now => { if (!t0) t0 = now; const t = Math.min(1, (now - t0) / ms); fn(e(t)); if (t < 1) id = requestAnimationFrame(step); else if (done) done(); };
      id = requestAnimationFrame(step);
      return () => cancelAnimationFrame(id);
    };
    api.count = (node, to, fmt, ms) => {
      if (!node) return;
      fmt = fmt || (v => String(Math.round(v)));
      const from = node._kaV == null ? to : node._kaV;
      node._kaV = to;
      if (node._kaStop) node._kaStop();
      if (from === to) { node.textContent = fmt(to); return; }
      node._kaStop = api.tween(ms || 320, t => { node.textContent = fmt(from + (to - from) * t); }, 'out');
      if (!node._kaStop) node.textContent = fmt(to);
    };
    api.sfx = n => { if (ctx && ctx.sfx) ctx.sfx(n); };
    return api;
  }
  A.kit = { colors, frame, canvas, keys, paper, anim, animOption };
})();
