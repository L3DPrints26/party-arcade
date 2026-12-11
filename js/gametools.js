/* Shared in-game corner tools: Undo button plus one settings gear whose popup is always fully on screen.
   Arcade.gametools(root, ctx, defs, changed) -> { v: current values, state(s) }
   defs: [{ id, label, def, choices?: [[value, label]] }]. Values come from ctx.opts first, then ctx.save. */
(function () {
  if (typeof Arcade === 'undefined') return;
  const CSS = '.pa-tools.pa-gt{position:absolute;right:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));z-index:20;display:flex;gap:8px;font:700 14px/1 system-ui,sans-serif}' +
    '.pa-tools.pa-gt button{min-width:44px;min-height:44px;padding:0 14px;border-radius:22px;border:1px solid rgba(255,255,255,.35);background:rgba(12,14,24,.8);color:#fff;font:inherit;cursor:pointer;touch-action:manipulation}' +
    '.pa-tools.pa-gt button:disabled{opacity:.35;cursor:default}.pa-tools svg{width:20px;height:20px;display:block;margin:auto}' +
    '.pa-tools.pa-gt .pa-pop{position:fixed;z-index:90;display:grid;gap:6px;padding:8px;box-sizing:border-box;border-radius:16px;background:rgba(12,14,24,.97);box-shadow:0 10px 30px rgba(0,0,0,.5);white-space:nowrap;overflow-y:auto;overscroll-behavior:contain}' +
    '.pa-tools.pa-gt .pa-pop[hidden],.pa-tools.pa-gt .pa-back[hidden]{display:none}' +
    '.pa-tools.pa-gt .pa-pop button{display:flex;align-items:center;justify-content:space-between;gap:18px;text-align:left;min-height:48px;border-radius:14px}' +
    '.pa-tools.pa-gt .pa-pop b{color:#ffd54a}' +
    '.pa-tools.pa-gt .pa-back{position:fixed;inset:0;z-index:89;background:rgba(0,0,0,.5)}' +
    '.side>.pa-tools.pa-gt{left:8px;right:auto}';
  if (Arcade.css) Arcade.css(CSS);
  const M = 8;
  Arcade.gametools = function (root, ctx, defs, changed) {
    const v = {}, box = document.createElement('div');
    box.className = 'pa-tools pa-gt';
    const btn = (parent, text, label) => { const b = document.createElement('button'); b.type = 'button'; if (text) b.textContent = text; if (label) b.setAttribute('aria-label', label); parent.appendChild(b); return b; };
    const undo = btn(box, 'Undo');
    undo.className = 'pa-undo'; undo.style.display = 'none';
    undo.onclick = () => { ctx.sfx('whoosh'); ctx.send({ k: 'undo' }); };
    defs.forEach(d => { v[d.id] = ctx.opts && ctx.opts[d.id] !== undefined ? ctx.opts[d.id] : (ctx.save ? ctx.save.get(d.id, d.def) : d.def); });
    if (defs.length) {
      const gear = btn(box, '', 'Settings');
      gear.setAttribute('aria-haspopup', 'true');
      gear.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.4"/><circle cx="10" cy="17" r="2.4"/></svg>';
      const back = document.createElement('div'); back.className = 'pa-back'; back.hidden = true; box.appendChild(back);
      const pop = document.createElement('div'); pop.className = 'pa-pop'; pop.hidden = true; pop.setAttribute('role', 'menu'); box.appendChild(pop);
      const place = () => {
        const vw = window.innerWidth, vh = window.innerHeight, s = pop.style;
        s.maxHeight = ''; s.width = ''; s.right = s.bottom = 'auto'; s.left = '0'; s.top = '0';
        if (vw < 600) { // phone: bottom sheet with a dim backdrop
          back.hidden = false;
          s.top = 'auto'; s.left = M + 'px'; s.right = M + 'px'; s.bottom = 'calc(' + M + 'px + env(safe-area-inset-bottom,0px))'; s.maxHeight = (vh - 2 * M - 16) + 'px';
          return;
        }
        back.hidden = true;
        const r = gear.getBoundingClientRect(), pr = pop.getBoundingClientRect();
        const above = r.top - M * 2, below = vh - r.bottom - M * 2;
        const up = pr.height <= above || above >= below; // open upward from a bottom corner
        const room = Math.max(120, up ? above : below);
        const h = Math.min(pr.height, room), w = Math.min(pr.width, vw - 2 * M);
        s.maxHeight = room + 'px';
        let left = r.left < vw / 2 ? r.left : r.right - w; // grow away from the nearest side
        left = Math.max(M, Math.min(left, vw - M - w));
        let top = up ? r.top - M - h : r.bottom + M;
        top = Math.max(M, Math.min(top, vh - M - h));
        s.left = left + 'px'; s.top = top + 'px';
      };
      const onDown = e => { if (!pop.contains(e.target) && !gear.contains(e.target)) close(); };
      const onKey = e => { if (e.key === 'Escape') { close(); gear.focus(); } };
      const onSize = () => { if (!pop.hidden) place(); };
      const open = () => {
        pop.hidden = false; place();
        document.addEventListener('pointerdown', onDown, true); document.addEventListener('keydown', onKey);
        window.addEventListener('resize', onSize); window.addEventListener('orientationchange', onSize);
      };
      const close = () => {
        pop.hidden = true; back.hidden = true;
        document.removeEventListener('pointerdown', onDown, true); document.removeEventListener('keydown', onKey);
        window.removeEventListener('resize', onSize); window.removeEventListener('orientationchange', onSize);
      };
      gear.onclick = () => { ctx.sfx('tap'); if (pop.hidden) open(); else close(); };
      defs.forEach(d => {
        const list = d.choices || [[true, 'On'], [false, 'Off']], b = btn(pop, '');
        const name = document.createElement('span'), val = document.createElement('b');
        name.textContent = d.label; b.append(name, val);
        const paint = () => { const hit = list.find(c => c[0] === v[d.id]) || list[0]; val.textContent = hit[1]; };
        b.onclick = () => { const i = list.findIndex(c => c[0] === v[d.id]); v[d.id] = list[(i + 1) % list.length][0]; if (ctx.save) ctx.save.set(d.id, v[d.id]); paint(); ctx.sfx('tap'); if (changed) changed(); };
        paint();
      });
    }
    root.appendChild(box);
    if (!root.style.position && getComputedStyle(root).position === 'static') root.style.position = 'relative';
    return { v, state(s) { undo.style.display = s.un && !s.over ? '' : 'none'; undo.disabled = !(s.un && s.un.length && s.turn === s.hu && ctx.isMine(s.turn)); } };
  };
})();
