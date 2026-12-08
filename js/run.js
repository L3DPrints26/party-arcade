/* Party Arcade: authoritative game runner (host side logic, used by every mode). */
(function(){
  'use strict';
  const A = window.Arcade;
  const clone = o => JSON.parse(JSON.stringify(o));

  class Run {
    constructor(g, players, hooks, opts){
      this.g = g; this.players = players; this.hooks = hooks;
      this.rid = Math.random().toString(36).slice(2, 8);
      this.seq = 0; this.over = false; this.res = null;
      this.opts = clone(opts || {});
      this.state = g.init(clone(players), clone(this.opts));
      const first = this.opts.first;
      if (g.anyFirst && Number.isInteger(first) && first >= 0 && first < players.length) this.state.turn = first;
    }
    diff(i){ const d = Math.round(+(this.players[i] && this.players[i].diff)); return d >= 1 && d <= 5 ? d : 3; }
    view(p){
      let s = this.state;
      if (this.g.redact && p >= 0) { try { s = this.g.redact(s, p); } catch (e) { console.error(e); } }
      return clone(s);
    }
    act(p, a){
      if (this.over || !(p >= 0 && p < this.players.length)) return false;
      let s = null;
      try { s = this.g.action(this.state, p, a); } catch (e) { console.error(e); }
      if (!s) return false;
      this.state = s;
      if (this.g.kind === 'turn') this._push();
      return true;
    }
    _push(){
      this.seq++;
      let r = null;
      try { r = this.g.result(this.state); } catch (e) { console.error(e); }
      if (r) { this.over = true; this.res = r; this.stop(); }
      this.hooks.update(this, this.over);
      if (r) this.hooks.end(this, r);
      else if (this.g.kind === 'turn') this._bot();
    }
    start(){
      if (this.g.kind === 'realtime') {
        this.last = performance.now();
        this.iv = setInterval(() => this._step(), 1000 / 30);
      } else this._bot();
    }
    _step(){
      if (this.over) return;
      const g = this.g, now = performance.now(), dt = Math.min(.1, (now - this.last) / 1000);
      this.last = now;
      if (g.ai) this.players.forEach((pl, i) => {
        if (!pl.bot) return;
        try { const a = g.ai(this.state, i, this.diff(i)); if (a) { const s = g.action(this.state, i, a); if (s) this.state = s; } } catch (e) { console.error(e); }
      });
      try { g.tick(this.state, dt); } catch (e) { console.error(e); }
      this._push();
    }
    _bot(){
      if (this.over || this.bt || !this.g.ai) return;
      const pl = this.players[this.state.turn];
      if (!pl || !pl.bot) return;
      this.bt = setTimeout(() => {
        this.bt = 0;
        if (this.over) return;
        const p = this.state.turn;
        if (!this.players[p] || !this.players[p].bot) return;
        let a = null;
        try { a = this.g.ai(this.state, p, this.diff(p)); } catch (e) { console.error(e); }
        if (a == null || !this.act(p, a)) this.bt = setTimeout(() => { this.bt = 0; this._bot(); }, 1000);
      }, (this.g.pace || 1500) + Math.random() * 400 + (3 - this.diff(this.state.turn)) * 120);
    }
    stop(){ clearInterval(this.iv); clearTimeout(this.bt); this.iv = 0; this.bt = 0; }
    destroy(){ this.over = true; this.stop(); }
  }
  A.Run = Run;
})();
