(function () {
'use strict';
// Bluff Cup: a hidden-dice bluffing game. Bid how many dice of a face are on the table, or call the bluff.
const PIPS = { 1: [[20, 20]], 2: [[12, 12], [28, 28]], 3: [[12, 12], [20, 20], [28, 28]], 4: [[12, 12], [28, 12], [12, 28], [28, 28]], 5: [[12, 12], [28, 12], [20, 20], [12, 28], [28, 28]], 6: [[12, 10], [12, 20], [12, 30], [28, 10], [28, 20], [28, 30]] };
const rint = n => Math.floor(Math.random() * n);

function legal(s, q, f) {
  if (!Number.isInteger(q) || !Number.isInteger(f) || f < 1 || f > 6 || q < 1) return false;
  const tot = s.cnt.reduce((a, b) => a + b, 0);
  if (q > tot) return false;
  const b = s.bid;
  if (!b) return true;
  if (!s.wild) return q > b.q || (q === b.q && f > b.f);
  if (b.f !== 1 && f !== 1) return q > b.q || (q === b.q && f > b.f);
  if (b.f !== 1 && f === 1) return q >= Math.ceil(b.q / 2);
  if (b.f === 1 && f !== 1) return q >= 2 * b.q + 1;
  return q > b.q;
}
function allBids(s) {
  const tot = s.cnt.reduce((a, b) => a + b, 0), out = [];
  for (let q = 1; q <= tot; q++) for (let f = 1; f <= 6; f++) if (legal(s, q, f)) out.push([q, f]);
  return out;
}
function rollFor(s) { s.d = s.cnt.map(c => Array.from({ length: c }, () => 1 + rint(6))); }
function alive(s) { return s.cnt.reduce((a, c) => a + (c > 0 ? 1 : 0), 0); }
function nextAlive(s, p) { for (let k = 1; k <= s.cnt.length; k++) { const q = (p + k) % s.cnt.length; if (s.cnt[q] > 0) return q; } return p; }

// ---------- AI ----------
function distOf(groups) {
  let dist = [1];
  for (const [n, p] of groups) for (let k = 0; k < n; k++) {
    const nd = new Array(dist.length + 1).fill(0);
    for (let i = 0; i < dist.length; i++) { nd[i] += dist[i] * (1 - p); nd[i + 1] += dist[i] * p; }
    dist = nd;
  }
  const suf = new Array(dist.length + 1).fill(0);
  for (let i = dist.length - 1; i >= 0; i--) suf[i] = suf[i + 1] + dist[i];
  return suf; // suf[k] = P(sum >= k)
}
const LV = [null,
  { sd: .4, call: .08, bluff: .05, top: 8, bump: 0, dist: .3 },
  { sd: .22, call: .18, bluff: .08, top: 5, bump: 0, dist: .2 },
  { sd: .1, call: .28, bluff: .12, top: 3, bump: .08, dist: .1 },
  { sd: .05, call: .34, bluff: .2, top: 2, bump: .16, dist: .04 },
  { sd: .015, call: .38, bluff: .24, top: 1, bump: .24, dist: 0 }];
function pTrue(s, p, q, f, cfg, bidder, cache) {
  const mine = s.d[p], wild = s.wild && f !== 1, pr = wild ? 1 / 3 : 1 / 6;
  const m = mine.filter(v => v === f || (wild && v === 1)).length, others = s.cnt.reduce((a, b) => a + b, 0) - mine.length;
  const key = f + ':' + bidder;
  let suf = cache[key];
  if (!suf) {
    const groups = [];
    if (bidder != null && bidder !== p && cfg.bump) {
      let bump = cfg.bump;
      if (cfg.id === 5 && s.bl) { const st = s.bl[bidder] || [0, 0]; if (st[1] >= 2) bump *= 1 - Math.min(.9, st[0] / st[1]); } // adaptive: bluffers get less credit
      const nb = s.cnt[bidder];
      groups.push([nb, Math.min(.95, pr + bump)], [others - nb, pr]);
    } else groups.push([others, pr]);
    suf = cache[key] = distOf(groups);
  }
  const need = q - m;
  return need <= 0 ? 1 : need >= suf.length ? 0 : suf[need];
}
function aiMove(s, p, diff) {
  diff = Math.max(1, Math.min(5, Math.round(diff) || 3));
  if (s.ph === 'reveal') return Date.now() - (s.ts || 0) >= (G.revealMs || 0) ? { k: 'next', rd: s.rd } : null;
  if (s.ph !== 'bid' || s.turn !== p) return null;
  const cfg = Object.assign({ id: diff }, LV[diff]);
  const noise = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2 * cfg.sd;
  const bids = allBids(s), cache = {};
  if (s.bid) {
    const pt = Math.max(0, Math.min(1, pTrue(s, p, s.bid.q, s.bid.f, cfg, s.bid.by, cache) + noise()));
    let callIt = pt < cfg.call || !bids.length;
    if (diff === 1 && Math.random() < .1) callIt = true;
    if (diff === 1 && pt < .5 && Math.random() < .25) callIt = true;
    if (callIt) return { k: 'call' };
  }
  const sc = bids.map(b => {
    const base = pTrue(s, p, b[0], b[1], cfg, null, cache) + noise();
    const dist = s.bid ? Math.abs(b[0] - s.bid.q) + (b[1] === s.bid.f ? 0 : .5) : b[0];
    return { b, v: base - cfg.dist * 0 - .035 * dist };
  }).sort((a, b) => b.v - a.v);
  if (Math.random() < cfg.bluff) { // bluff: a plausible-looking but bigger bid
    const pool = sc.filter(x => { const pr = pTrue(s, p, x.b[0], x.b[1], cfg, null, cache); return pr > .12 && pr < .42; });
    if (pool.length) { const x = pool[rint(Math.min(4, pool.length))]; return { k: 'bid', q: x.b[0], f: x.b[1] }; }
  }
  const x = sc[rint(Math.min(cfg.top, sc.length))];
  return { k: 'bid', q: x.b[0], f: x.b[1] };
}

// ---------- UI ----------
const WORD = ['', 'one', 'two', 'three', 'four', 'five', 'six'];
const faces = (q, f) => q + ' ' + (q === 1 ? WORD[f] : f === 6 ? 'sixes' : WORD[f] + 's');
function minQ(s, f) { const tot = s.cnt.reduce((a, b) => a + b, 0); for (let q = 1; q <= tot; q++) if (legal(s, q, f)) return q; return 0; }
const CSS = `
.g-liars-dice{display:flex;flex-direction:column;gap:8px;width:100%;height:100%;padding:8px;box-sizing:border-box;color:#f4f1e8;background:#155e41;overflow:hidden;user-select:none;-webkit-user-select:none;touch-action:manipulation;max-width:520px;margin:0 auto}
.g-liars-dice .hd{display:flex;justify-content:space-between;align-items:center;font-size:13px;color:#cfe5d8}
.g-liars-dice .hd b{color:#fff}
.g-liars-dice .opps{display:flex;gap:8px;justify-content:center}
.g-liars-dice .opp{flex:1;min-width:0;max-width:160px;text-align:center;padding:8px 6px 6px;border-radius:14px;background:#0e4630;border:3px solid transparent;position:relative}
.g-liars-dice .opp.on{border-color:#ffd51f}
.g-liars-dice .opp .said{font-size:13px;font-weight:700;min-height:20px;display:flex;align-items:center;justify-content:center;gap:4px;margin-top:3px}
.g-liars-dice .said .die{display:inline-block}
.g-liars-dice .opp.out{opacity:.35}
.g-liars-dice .opp .nm{font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.g-liars-dice .opp .ct{font-size:12px;color:#cfe5d8;margin-top:2px}
.g-liars-dice .cup{width:54px;height:50px;margin:2px auto 0;display:block}
.g-liars-dice .cup.shake{animation:ldshake .6s ease}
.g-liars-dice .die.rev{animation:ldrev .3s cubic-bezier(.2,.8,.3,1.25) both}
.g-liars-dice .backs{display:flex;gap:3px;justify-content:center;margin-top:4px;min-height:11px}
.g-liars-dice .backs i{width:10px;height:10px;border-radius:3px;background:linear-gradient(145deg,#6d4a2e,#3b2514);box-shadow:inset 0 1px 0 rgba(255,255,255,.25)}
.g-liars-dice .row{display:flex;gap:4px;justify-content:center;flex-wrap:wrap}
.g-liars-dice .die{display:block;filter:drop-shadow(0 3px 3px rgba(0,0,0,.45))}
.g-liars-dice .die.hl{outline:3px solid #ffd51f;border-radius:22%}
.g-liars-dice .die.dim{opacity:.45}
.g-liars-dice .die.drop{animation:lddrop .45s cubic-bezier(.3,1.3,.5,1) both}
.g-liars-dice .mid{border-radius:16px;padding:10px 12px;background:#0a3a27;border:2px solid #7a5230;text-align:center;min-height:62px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px}
.g-liars-dice .bidline{display:flex;align-items:center;gap:8px;font-size:26px;font-weight:700}
.g-liars-dice .sub{font-size:14px;color:#e3efe8}
.g-liars-dice .rv{display:flex;flex-direction:column;gap:5px;width:100%}
.g-liars-dice .rv .r{display:flex;align-items:center;gap:8px;justify-content:flex-start}
.g-liars-dice .rv .r span{width:62px;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left}
.g-liars-dice .me{position:relative;padding:8px;border-radius:16px;background:#0e4630;border:3px solid transparent;min-height:64px;display:flex;flex-direction:column;align-items:center;gap:4px}
.g-liars-dice .me.on{border-color:#ffd51f}
.g-liars-dice .me .lab{font-size:13px;color:#cfe5d8}
.g-liars-dice .mycup{position:absolute;left:50%;top:8px;width:92px;height:84px;margin-left:-46px;pointer-events:none;animation:ldcup 1.5s ease both}
.g-liars-dice .ctl{display:flex;flex-direction:column;gap:8px}
.g-liars-dice .faces{display:flex;gap:6px;justify-content:center}
.g-liars-dice .fb{padding:3px;border-radius:12px;border:2px solid transparent;background:rgba(255,255,255,.05);cursor:pointer;line-height:0}
.g-liars-dice .fb.sel{border-color:#fbbf24;background:rgba(251,191,36,.15)}
.g-liars-dice .fb.bad{opacity:.35}
.g-liars-dice .qr{display:flex;gap:8px;align-items:center;justify-content:center}
.g-liars-dice .qr output{min-width:44px;text-align:center;font-size:24px;font-weight:700}
.g-liars-dice button.b{min-height:46px;min-width:46px;border-radius:14px;border:1px solid rgba(255,255,255,.15);background:rgba(255,255,255,.08);color:#fff;font-size:16px;font-weight:600;cursor:pointer;padding:0 16px}
.g-liars-dice button.b:disabled{opacity:.35;cursor:default}
.g-liars-dice button.go{background:#ffd51f;color:#1c1500;border-color:#ffd51f;flex:1}
.g-liars-dice button.liar{background:#c62f1d;border-color:#fff;min-width:110px}
.g-liars-dice .acts{display:flex;gap:8px}
.g-liars-dice .log{flex:0 1 auto;min-height:40px;max-height:112px;overflow-y:auto;font-size:13px;color:#cfe5d8;border-radius:12px;background:rgba(0,0,0,.2);padding:6px 10px;display:flex;flex-direction:column;gap:2px}
.g-liars-dice .log div{display:flex;align-items:center;gap:5px}
.g-liars-dice .log .sep{color:#8fbfa5;font-size:11px;margin-top:3px}
@keyframes ldshake{0%,100%{transform:rotate(0)}15%{transform:rotate(-14deg) translateY(-3px)}35%{transform:rotate(12deg)}55%{transform:rotate(-10deg) translateY(-2px)}75%{transform:rotate(8deg)}}
@keyframes ldcup{0%{transform:translateY(0) rotate(0);opacity:1}10%{transform:rotate(-12deg)}22%{transform:rotate(11deg)}34%{transform:rotate(-9deg)}46%{transform:rotate(8deg)}58%{transform:rotate(0)}78%{transform:translateY(-12px);opacity:1}100%{transform:translateY(-70px) rotate(-10deg);opacity:0}}
@keyframes ldrev{from{transform:translateY(-14px) scale(.6) rotate(-120deg);opacity:0}to{transform:none;opacity:1}}
@keyframes lddrop{from{transform:translateY(-22px) rotate(-90deg);opacity:0}to{transform:none;opacity:1}}
`;
if (typeof Arcade !== 'undefined' && Arcade.css) Arcade.css(CSS);

function mk(tag, cls, txt, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; }
const DEFS = '<svg width="0" height="0" style="position:absolute"><defs>' +
  '<linearGradient id="ldf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffdf6"/><stop offset=".6" stop-color="#ece5d2"/><stop offset="1" stop-color="#cbbf9f"/></linearGradient>' +
  '<linearGradient id="ldh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
  '<radialGradient id="ldp" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#3a4357"/><stop offset="1" stop-color="#0c111c"/></radialGradient>' +
  '<radialGradient id="ldr" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#f87171"/><stop offset="1" stop-color="#8f1515"/></radialGradient>' +
  '<linearGradient id="ldc" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a3820"/><stop offset=".35" stop-color="#b57a47"/><stop offset=".6" stop-color="#8a5630"/><stop offset="1" stop-color="#3d2514"/></linearGradient></defs></svg>';
function dieSvg(v, size, cls) {
  let o = '<svg class="die ' + (cls || '') + '" width="' + size + '" height="' + size + '" viewBox="0 0 40 40"><rect x="2" y="2" width="36" height="36" rx="9" fill="url(#ldf)" stroke="rgba(0,0,0,.28)" stroke-width="1"/><rect x="3" y="3" width="34" height="34" rx="8" fill="url(#ldh)"/>';
  for (const [x, y] of PIPS[v]) o += '<circle cx="' + x + '" cy="' + y + '" r="' + (v === 1 ? 5 : 3.6) + '" fill="url(#' + (v === 1 ? 'ldr' : 'ldp') + ')"/><circle cx="' + (x - 1) + '" cy="' + (y - 1.2) + '" r="1" fill="#fff" opacity=".35"/>';
  return o + '</svg>';
}
function cupSvg(cls, col) {
  return '<svg class="' + cls + '" viewBox="0 0 60 56"><ellipse cx="30" cy="52" rx="19" ry="3.5" fill="#000" opacity=".35"/><path d="M13 8H47L53 50Q30 56 7 50Z" fill="url(#ldc)" stroke="rgba(0,0,0,.35)"/><ellipse cx="30" cy="8" rx="17" ry="4.5" fill="#d9a066" stroke="rgba(0,0,0,.3)"/><ellipse cx="30" cy="8" rx="13" ry="3" fill="#2a170b"/><path d="M12 38Q30 43 52 38" stroke="' + (col || '#fbbf24') + '" stroke-width="3" fill="none" opacity=".9"/><path d="M17 12L12 46" stroke="#fff" stroke-opacity=".25" stroke-width="3" stroke-linecap="round"/></svg>';
}

function mount(host, ctx) {
  const root = mk('div', 'g-liars-dice', null, host);
  root.insertAdjacentHTML('afterbegin', DEFS);
  const hd = mk('div', 'hd', null, root), opps = mk('div', 'opps', null, root), mid = mk('div', 'mid', null, root), me = mk('div', 'me', null, root), ctl = mk('div', 'ctl', null, root), log = mk('div', 'log', null, root);
  let cur = null, dead = false, selQ = 1, selF = 2, lastRd = -1, lastTurn = -1, nextT = 0;
  const timers = [], an = Arcade.kit.anim(ctx, root);
  const col = i => (ctx.players[i] && /^#[0-9a-f]{6}$/i.test(ctx.players[i].color)) ? ctx.players[i].color : '#fbbf24';
  const mineIdx = ctx.me;
  function setDefault(s) {
    const b = allBids(s); if (!b.length) return;
    const low = b.find(x => x[1] !== 1 || !s.wild) || b[0];
    selQ = low[0]; selF = low[1];
  }
  function render(s, prev) {
    const R = G.result(s), tot = s.cnt.reduce((a, b) => a + b, 0), rv = s.ph === 'reveal' || s.ph === 'over';
    const myTurn = !R && s.ph === 'bid' && ctx.isMine(s.turn) && s.cnt[s.turn] > 0;
    const newRound = s.rd !== lastRd, revNew = !!prev && s.ph === 'reveal' && prev.ph !== 'reveal';
    if (newRound || (myTurn && lastTurn !== s.turn)) setDefault(s);
    lastTurn = s.turn;
    hd.textContent = '';
    mk('span', null, 'Round ' + (s.rd + 1), hd); const tt = mk('span', null, null, hd); tt.append('Dice in play ', Object.assign(mk('b'), { textContent: String(tot) })); mk('span', null, s.wild ? 'Ones wild' : 'Ones normal', hd);
    // opponents
    opps.textContent = '';
    s.cnt.forEach((c, i) => {
      if (i === mineIdx) return;
      const o = mk('div', 'opp' + (!rv && !R && s.turn === i ? ' on' : '') + (c === 0 ? ' out' : ''), null, opps);
      o.style.setProperty('--c', col(i));
      mk('div', 'nm', ctx.name(i), o);
      if (rv && c + (s.rv && s.rv.loser === i ? 1 : 0) > 0 && s.d[i] && s.d[i].length && s.d[i][0] > 0) {
        const r = mk('div', 'row', null, o); r.style.marginTop = '6px';
        r.innerHTML = s.d[i].map(v => dieSvg(v, 20, (s.rv && countsFor(s, v) ? 'hl' : 'dim') + (revNew ? ' rev' : ''))).join('');
        if (revNew) an.play(o, 'nudge');
      } else {
        o.insertAdjacentHTML('beforeend', cupSvg('cup' + (newRound && c > 0 ? ' shake' : '')));
        const bk = mk('div', 'backs', null, o); for (let k = 0; k < c; k++) mk('i', null, null, bk);
      }
      mk('div', 'ct', c === 0 ? 'Out' : c + (c === 1 ? ' die' : ' dice'), o);
      const said = mk('div', 'said', null, o);
      let from = s.hist.length - 1; while (from >= 0 && s.hist[from].k !== 'r') from--;
      const last = s.hist.slice(from + 1).reverse().find(h => h.p === i);
      if (last && last.k === 'b') { said.append(last.q + ' \u00d7'); said.insertAdjacentHTML('beforeend', dieSvg(last.f, 18)); }
      else if (last) said.textContent = 'Liar!';
    });
    if (mineIdx < 0 || s.cnt.length < 2) opps.style.display = 'none';
    // middle panel
    mid.textContent = '';
    if (rv && s.rv) {
      const x = s.rv;
      mk('div', 'sub', ctx.name(x.call) + ' called liar on ' + ctx.name(x.by) + '\u2019s ' + faces(x.q, x.f), mid);
      const t = mk('div', 'bidline', null, mid); t.innerHTML = '<span>There ' + (x.tot === 1 ? 'is' : 'are') + ' ' + x.tot + ' \u00d7</span>' + dieSvg(x.f, 30);
      if (s.wild && x.f !== 1) mk('div', 'sub', 'Ones count too', mid);
      mk('div', 'sub', (x.tot >= x.q ? 'The bid was good. ' : 'It was a bluff. ') + (x.loser === mineIdx ? 'You lose a die.' : ctx.name(x.loser) + ' loses a die.'), mid).style.color = '#fbbf24';
      if (s.ph === 'reveal') {
        const b = mk('button', 'b', 'Next round', mid); b.onclick = () => ctx.send({ k: 'next', rd: s.rd });
      }
    } else if (s.bid) {
      mk('div', 'sub', s.bid.by === mineIdx ? 'Your bid: ' + faces(s.bid.q, s.bid.f) : ctx.name(s.bid.by) + ' bids ' + faces(s.bid.q, s.bid.f), mid);
      const t = mk('div', 'bidline', null, mid); t.innerHTML = '<span>' + s.bid.q + ' \u00d7</span>' + dieSvg(s.bid.f, 34);
      mk('div', 'sub', R ? '' : (myTurn ? 'Your turn: bid higher or call liar' : ctx.name(s.turn) + '\u2019s turn'), mid);
    } else {
      mk('div', 'sub', R ? '' : (myTurn ? 'Your turn: how many of one face are under all the cups?' : ctx.name(s.turn) + ' opens the bidding'), mid);
      mk('div', 'bidline', 'No bid yet', mid).style.fontSize = '20px';
    }
    if (R) { mid.textContent = ''; mk('div', 'bidline', R.winner === mineIdx ? 'You win' : ctx.name(R.winner) + ' wins', mid).style.fontSize = '22px'; mk('div', 'sub', R.text, mid); }
    // my dice
    me.textContent = '';
    me.className = 'me' + (myTurn ? ' on' : ''); me.style.setProperty('--c', col(Math.max(0, mineIdx)));
    if (mineIdx >= 0) {
      mk('div', 'lab', s.cnt[mineIdx] > 0 ? 'Your dice' : 'You are out', me);
      const r = mk('div', 'row', null, me);
      const dd = s.d[mineIdx] || [];
      r.innerHTML = dd.map(v => v > 0 ? dieSvg(v, 44, rv && s.rv ? (countsFor(s, v) ? 'hl' : 'dim') + (revNew ? ' rev' : '') : (newRound ? 'drop' : '')) : '').join('');
      if (newRound && s.cnt[mineIdx] > 0 && !rv) me.insertAdjacentHTML('beforeend', cupSvg('mycup', col(mineIdx)));
    } else me.style.display = 'none';
    if (revNew) root.querySelectorAll('.row').forEach(r => r.querySelectorAll('.rev').forEach((d, i) => { d.style.animationDelay = (60 + i * 60) + 'ms'; }));
    // controls
    ctl.textContent = '';
    if (myTurn) {
      const row = mk('div', 'faces', null, ctl);
      for (let f = 1; f <= 6; f++) {
        const b = mk('button', 'fb' + (f === selF ? ' sel' : '') + (minQ(s, f) ? '' : ' bad'), null, row); b.innerHTML = dieSvg(f, 38);
        b.setAttribute('aria-label', 'Face ' + f);
        b.onclick = () => { selF = f; selQ = minQ(cur, f) || selQ; ctx.sfx('tap'); render(cur, null); };
      }
      const qr = mk('div', 'qr', null, ctl);
      const mn = mk('button', 'b', '−', qr), out = mk('output', null, String(selQ), qr), pl = mk('button', 'b', '+', qr);
      mn.disabled = selQ <= (minQ(s, selF) || 1); pl.disabled = selQ >= tot;
      mn.onclick = () => { selQ = Math.max(minQ(cur, selF) || 1, selQ - 1); ctx.sfx('tap'); render(cur, null); };
      pl.onclick = () => { selQ = Math.min(tot, selQ + 1); ctx.sfx('tap'); render(cur, null); };
      const ok = legal(s, selQ, selF);
      const acts = mk('div', 'acts', null, ctl);
      const go = mk('button', 'b go', ok ? 'Bid ' + faces(selQ, selF) : 'Pick a higher bid', acts); go.disabled = !ok;
      go.onclick = () => { if (legal(cur, selQ, selF)) { ctx.sfx('place'); ctx.send({ k: 'bid', q: selQ, f: selF }); } };
      const lr = mk('button', 'b liar', 'Call liar', acts); lr.disabled = !s.bid;
      lr.onclick = () => { ctx.sfx('bad'); ctx.send({ k: 'call' }); };
    }
    // log
    log.textContent = '';
    for (const h of s.hist) {
      const d = mk('div', h.k === 'r' ? 'sep' : null, null, log);
      if (h.k === 'r') d.textContent = 'Round ' + (h.rd + 1);
      else if (h.k === 'b') { d.append((h.p === mineIdx ? 'You bid ' : ctx.name(h.p) + ' bids ') + h.q + ' \u00d7 '); d.insertAdjacentHTML('beforeend', dieSvg(h.f, 14)); }
      else d.textContent = h.p === mineIdx ? 'You call liar' : ctx.name(h.p) + ' calls liar';
    }
    log.scrollTop = log.scrollHeight;
    // sounds and timers
    if (prev && s.ph === 'bid' && s.hist.length > prev.hist.length && s.rd === prev.rd) ctx.sfx(s.turn === mineIdx ? 'tap' : 'place');
    if (prev && s.ph === 'reveal' && prev.ph !== 'reveal') { ctx.sfx(s.rv && s.rv.loser === mineIdx ? 'bad' : 'good'); }
    if (newRound && !prev) {} else if (newRound) ctx.sfx('deal');
    lastRd = s.rd;
    clearTimeout(nextT);
    if (s.ph === 'reveal' && mineIdx >= 0 && !R) { const rd = s.rd; nextT = setTimeout(() => { if (!dead) ctx.send({ k: 'next', rd }); }, 12000); }
  }
  function countsFor(s, v) { return s.rv && (v === s.rv.f || (s.wild && s.rv.f !== 1 && v === 1)); }
  ctx.onState((s, p) => { if (dead) return; cur = s; render(s, p); });
  return { destroy() { dead = true; clearTimeout(nextT); timers.forEach(clearTimeout); root.remove(); } };
}

function cover() {
  const die = (x, y, r, v, s) => {
    let o = '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ')"><rect x="' + (-s / 2 + 8) + '" y="' + (-s / 2 + 12) + '" width="' + s + '" height="' + s + '" rx="' + s * .2 + '" fill="#8f8466"/><rect x="' + (-s / 2) + '" y="' + (-s / 2) + '" width="' + s + '" height="' + s + '" rx="' + s * .2 + '" fill="url(#f)" stroke="rgba(0,0,0,.25)" stroke-width="2"/><rect x="' + (-s / 2 + 4) + '" y="' + (-s / 2 + 4) + '" width="' + (s - 8) + '" height="' + (s - 8) + '" rx="' + s * .17 + '" fill="url(#h)"/>';
    for (const [px, py] of PIPS[v]) o += '<circle cx="' + ((px - 20) / 40 * s * .9) + '" cy="' + ((py - 20) / 40 * s * .9) + '" r="' + (s * (v === 1 ? .13 : .09)) + '" fill="url(#' + (v === 1 ? 'r' : 'p') + ')"/>';
    return o + '</g>';
  };
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>' +
    '<radialGradient id="bg" cx=".5" cy=".35" r=".85"><stop offset="0" stop-color="#1f7a5c"/><stop offset=".6" stop-color="#0d4435"/><stop offset="1" stop-color="#04201a"/></radialGradient>' +
    '<linearGradient id="f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffdf6"/><stop offset=".6" stop-color="#ece5d2"/><stop offset="1" stop-color="#cbbf9f"/></linearGradient>' +
    '<linearGradient id="h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
    '<radialGradient id="p" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#3a4357"/><stop offset="1" stop-color="#0c111c"/></radialGradient>' +
    '<radialGradient id="r" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#f87171"/><stop offset="1" stop-color="#8f1515"/></radialGradient>' +
    '<linearGradient id="c" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4a2c16"/><stop offset=".35" stop-color="#c0834d"/><stop offset=".65" stop-color="#8a5630"/><stop offset="1" stop-color="#2f1a0d"/></linearGradient>' +
    '<filter id="b"><feGaussianBlur stdDeviation="10"/></filter></defs>' +
    '<rect width="512" height="512" fill="url(#bg)"/><ellipse cx="256" cy="410" rx="220" ry="40" fill="#000" opacity=".35" filter="url(#b)"/>' +
    die(150, 330, -14, 5, 128) + die(318, 350, 12, 6, 118) + die(236, 215, 28, 1, 112) +
    '<g transform="translate(372 130) rotate(24)"><ellipse cx="0" cy="118" rx="62" ry="10" fill="#000" opacity=".3"/><path d="M-52 -70H52L78 112Q0 134 -78 112Z" fill="url(#c)" stroke="rgba(0,0,0,.4)" stroke-width="2"/><ellipse cx="0" cy="-70" rx="52" ry="14" fill="#d9a066" stroke="rgba(0,0,0,.3)"/><ellipse cx="0" cy="-70" rx="41" ry="9" fill="#24130a"/><path d="M-70 60Q0 80 72 60" stroke="#fbbf24" stroke-width="9" fill="none"/><path d="M-36 -52L-60 96" stroke="#fff" stroke-opacity=".22" stroke-width="9" stroke-linecap="round"/></g></svg>';
}

const G = {
  id: 'liars-dice', title: 'Bluff Cup', tagline: 'Bid big. Call the bluff.',
  how: 'Everyone shakes five hidden dice (or the number you choose). Take turns bidding how many dice of one face are on the whole table, always raising the bid. Think the last bid is too high? Call liar. The loser of the call loses a die. Last player with dice wins.',
  colors: ['#1d7a55', '#06281f'], kind: 'turn', anyFirst: true, cat: 'dice', players: { min: 2, max: 4 }, modes: ['ai', 'party'],
  options: [...(Arcade.kit ? [Arcade.kit.animOption] : []), { id: 'wild', label: 'Wild ones', hint: 'Ones count as any face, unless the bid is on ones.', type: 'toggle', default: true },
    { id: 'dice', label: 'Dice each', type: 'select', choices: [{ v: 3, label: '3 dice' }, { v: 4, label: '4 dice' }, { v: 5, label: '5 dice' }], default: 5 }],
  revealMs: 9000,
  cover, mount, legal,
  init(players, opts) {
    const n = Math.max(2, Math.min(4, players.length));
    const s = { cnt: Array(n).fill([3, 4, 5].indexOf(+(opts && opts.dice)) >= 0 ? +opts.dice : 5), d: [], bid: null, turn: 0, ph: 'bid', wild: !(opts && opts.wild === false), rd: 0, hist: [{ k: 'r', rd: 0 }], rv: null, ts: 0, bl: Array.from({ length: n }, () => [0, 0]), nm: players.slice(0, n).map(p => String((p && p.name) || 'Player')), n: 0 };
    rollFor(s); s.turn = rint(n);
    return s;
  },
  action(s, p, a) {
    if (!a || s.ph === 'over' || !(p >= 0 && p < s.cnt.length)) return null;
    if (a.k === 'next') {
      if (s.ph !== 'reveal' || a.rd !== s.rd) return null;
      s.rd++; s.bid = null; s.rv = null; s.n++;
      if (alive(s) <= 1) { s.ph = 'over'; return s; }
      rollFor(s); s.ph = 'bid'; s.hist.push({ k: 'r', rd: s.rd }); if (s.hist.length > 36) s.hist.splice(0, s.hist.length - 36);
      return s;
    }
    if (s.ph !== 'bid' || p !== s.turn || s.cnt[p] <= 0) return null;
    if (a.k === 'bid') {
      if (!legal(s, a.q, a.f)) return null;
      s.bid = { q: a.q, f: a.f, by: p }; s.hist.push({ k: 'b', p, q: a.q, f: a.f }); s.turn = nextAlive(s, p); s.n++;
      if (s.hist.length > 36) s.hist.shift();
      return s;
    }
    if (a.k === 'call') {
      if (!s.bid) return null;
      const b = s.bid, by = b.by;
      let tot = 0; for (const h of s.d) for (const v of h) if (v === b.f || (s.wild && b.f !== 1 && v === 1)) tot++;
      const ok = tot >= b.q, loser = ok ? p : by;
      s.bl[by][1]++; if (!ok) s.bl[by][0]++;
      s.hist.push({ k: 'c', p }); if (s.hist.length > 36) s.hist.shift();
      s.rv = { by, call: p, q: b.q, f: b.f, tot, loser };
      s.cnt[loser]--; s.ph = 'reveal'; s.ts = Date.now(); s.n++;
      s.turn = s.cnt[loser] > 0 ? loser : nextAlive(s, loser);
      return s;
    }
    return null;
  },
  ai(s, p, diff) { return aiMove(s, p, diff); },
  redact(s, p) {
    const c = JSON.parse(JSON.stringify(s));
    if (s.ph === 'bid') c.d = s.d.map((h, i) => i === p ? h.slice() : h.map(() => 0));
    return c;
  },
  result(s) {
    if (s.ph !== 'over') return null;
    const w = s.cnt.findIndex(c => c > 0);
    return { winner: w, draw: false, text: s.nm[w] + ' wins with ' + s.cnt[w] + (s.cnt[w] === 1 ? ' die' : ' dice') + ' left', scores: s.cnt.slice() };
  }
};
Arcade.register(G);

/* After-game report: records one value per player from every state this device receives, then graphs it. */
function matchReport(mount, result, cfg) {
  return function (el, ctx) {
    const view = mount.call(this, el, ctx) || {}, end = view.destroy, t0 = Date.now(), T = {};
    let lines = null, prev = null, last = 0, rep = null, timer = 0, done = false;
    const bump = (k, i, n) => { T[k] = T[k] || {}; T[k][i] = (T[k][i] || 0) + n; };
    const top = (k, i, n) => { T[k] = T[k] || {}; T[k][i] = Math.max(T[k][i] || 0, n); };
    const of = (k, i) => (T[k] && T[k][i]) || 0;
    ctx.onState(s => {
      if (done) return;
      const res = result(s), now = Date.now();
      if (cfg.watch) cfg.watch(s, prev, { T, bump, top, of });
      prev = s;
      if (cfg.every && !res && lines && now - last < cfg.every) return;
      const v = cfg.sample(s);
      if (v) { last = now; if (!lines) lines = v.map(() => []); v.forEach((x, i) => lines[i].push(x)); }
      if (!res) return;
      done = true;
      timer = setTimeout(() => {
        const me = ctx.me, who = me >= 0 ? me : res.winner >= 0 ? res.winner : 0, secs = Math.round((now - t0) / 1000);
        const names = cfg.names || ctx.players.map((p, i) => ctx.name(i));
        const mine = res.team ? res.team.members.indexOf(me) >= 0 : res.winner === me;
        const data = lines || [];
        rep = Arcade.ui.report(el, {
          title: res.draw ? 'Draw' : me >= 0 && mine ? 'You win' : res.team ? res.team.name + ' wins' : me >= 0 && res.winner >= 0 && ctx.players.length === 2 ? 'You lose' : res.winner >= 0 ? ctx.name(res.winner) + ' wins' : 'Game over',
          sub: res.text, yLabel: cfg.y, xLabel: cfg.x,
          series: data.map((d, i) => ({ name: names[i], color: (cfg.colors && cfg.colors[i]) || (ctx.players[i] && ctx.players[i].color) || ['#60a5fa', '#f87171', '#34d399', '#fbbf24'][i % 4], data: d })),
          stats: cfg.stats(s, { who, of, data, names, time: Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'), my: t => (me >= 0 ? 'Your ' + t : names[who] + ' ' + t) }),
          buttons: [{ label: 'Continue', primary: true, onClick: () => rep.close() }]
        });
      }, cfg.every ? 550 : 940);
    });
    view.destroy = () => { done = true; clearTimeout(timer); if (rep) rep.close(); if (end) end.call(view); };
    return view;
  };
}
G.mount = matchReport(G.mount, s => G.result(s), {
  y: 'Dice left', x: 'Turns',
  sample: s => s.cnt.slice(),
  watch: (s, prev, h) => { if (!prev) return; if (s.bid && (!prev.bid || prev.bid.q !== s.bid.q || prev.bid.f !== s.bid.f)) h.bump('bid', s.bid.by, 1); if (s.ph !== 'bid' && prev.ph === 'bid') h.bump('call', 0, 1); },
  stats: (s, r) => [['Challenges', r.of('call', 0)], [r.my('bids'), r.of('bid', r.who)], [r.my('dice left'), s.cnt[r.who]], ['Game time', r.time]]
});
})();
