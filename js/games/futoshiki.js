(function () {
'use strict';
/* ---------------- rules ---------------- */
// Fill an n x n grid with 1..n, once per row and column. A sign between two squares says which one is bigger.
// A puzzle is { n, g: string of n*n digits ('0' = empty square), q: [a, b, a, b, ...] } where square a is smaller than square b.
/* ---- shared helpers (copied into each game by tools/m-build.js) ---- */
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const bit = d => 1 << (d - 1);
const popc = m => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
const digits = m => { const o = []; for (let d = 1; m; d++, m >>= 1) if (m & 1) o.push(d); return o; };
const top = m => 32 - Math.clz32(m);          // highest digit in a mask
const low = m => 31 - Math.clz32(m & -m) + 1;  // lowest digit in a mask
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
// A deduction is { lvl, text, because: [cells], cells: [cells it is about], elim: [[cell, mask], ...] }.
// A tech is { lvl, find(cand) -> deduction | null }. Candidates are bit masks, one per cell.
function settle(cand, peers) {
  let ch = true;
  while (ch) {
    ch = false;
    for (let k = 0; k < cand.length; k++) if (popc(cand[k]) === 1) for (const p of peers[k]) if (cand[p] & cand[k]) { cand[p] &= ~cand[k]; ch = true; }
  }
}
function applyD(cand, d) { for (const [k, m] of d.elim) cand[k] &= ~m; }
// run the techs up to level `cap`; returns { ok, top, score, n }
const WEIGHT = [0, 1, 3, 6, 10, 16, 24, 34];
function runCand(cand, peers, techs, cap, onStep) {
  let score = 0, topL = 1, n = 0;
  settle(cand, peers);
  for (;;) {
    if (cand.some(m => !m)) return { ok: false, top: topL, score, n };
    if (cand.every(m => popc(m) === 1)) return { ok: true, top: topL, score, n };
    let found = null;
    for (const t of techs) { if (t.lvl > cap) continue; found = t.find(cand); if (found) break; }
    if (!found) return { ok: false, top: topL, score, n };
    applyD(cand, found); settle(cand, peers);
    score += WEIGHT[found.lvl]; topL = Math.max(topL, found.lvl); n++;
    if (onStep) onStep(found);
  }
}
// units: [{ name, cells }]. Singles, pairs and triples inside a row, column, box or cage.
function unitTechs(units, lv) {
  lv = lv || { hs: 1, np: 3, hp: 4, nt: 5, ht: 6 };
  const out = [];
  out.push({ lvl: lv.hs, find(cand) {
    for (const u of units) for (let d = 1; d <= 16; d++) {
      const b = 1 << (d - 1), at = u.cells.filter(k => cand[k] & b);
      if (at.length === 1 && popc(cand[at[0]]) > 1) return { lvl: lv.hs, text: 'In ' + u.name + ', the ' + d + ' has only one place left.', because: u.cells.filter(k => k !== at[0]), cells: [at[0]], elim: [[at[0], cand[at[0]] & ~b]] };
    }
    return null;
  } });
  const naked = size => ({ lvl: size === 2 ? lv.np : lv.nt, find(cand) {
    for (const u of units) {
      const open = u.cells.filter(k => popc(cand[k]) > 1 && popc(cand[k]) <= size);
      if (open.length < size) continue;
      const pick = [];
      const go = from => {
        if (pick.length === size) {
          let m = 0; for (const k of pick) m |= cand[k];
          if (popc(m) !== size) return null;
          const elim = []; for (const k of u.cells) if (!pick.includes(k) && (cand[k] & m)) elim.push([k, cand[k] & m]);
          return elim.length ? { lvl: size === 2 ? lv.np : lv.nt, text: 'In ' + u.name + ', the ' + list(digits(m)) + ' can only go in ' + (size === 2 ? 'these two cells' : 'these three cells') + ', so no other cell there can hold them.', because: pick.slice(), cells: elim.map(e => e[0]), elim } : null;
        }
        for (let i = from; i < open.length; i++) { pick.push(open[i]); const r = go(i + 1); pick.pop(); if (r) return r; }
        return null;
      };
      const r = go(0); if (r) return r;
    }
    return null;
  } });
  const hidden = size => ({ lvl: size === 2 ? lv.hp : lv.ht, find(cand) {
    for (const u of units) {
      const ds = []; for (let d = 1; d <= 16; d++) { const b = 1 << (d - 1); const at = u.cells.filter(k => cand[k] & b); if (at.length >= 1 && at.length <= size) ds.push(d); }
      if (ds.length < size) continue;
      const pick = [];
      const go = from => {
        if (pick.length === size) {
          let dm = 0; for (const d of pick) dm |= 1 << (d - 1);
          const cells = u.cells.filter(k => cand[k] & dm);
          if (cells.length !== size) return null;
          const elim = []; for (const k of cells) if (cand[k] & ~dm) elim.push([k, cand[k] & ~dm]);
          return elim.length ? { lvl: size === 2 ? lv.hp : lv.ht, text: 'In ' + u.name + ', the ' + list(pick) + ' only fit in ' + (size === 2 ? 'these two cells' : 'these three cells') + ', so those cells can hold nothing else.', because: u.cells.filter(k => !cells.includes(k)), cells, elim } : null;
        }
        for (let i = from; i < ds.length; i++) { pick.push(ds[i]); const r = go(i + 1); pick.pop(); if (r) return r; }
        return null;
      };
      const r = go(0); if (r) return r;
    }
    return null;
  } });
  out.push(naked(2), hidden(2), naked(3), hidden(3));
  return out;
}
// hint for candidate puzzles. cand0: candidates made from the board, sol: the solution
function hintCand(st, cand0, peers, techs, sol, given, settleText) {
  const wrong = st.v.findIndex((x, k) => x && x !== sol[k]);
  if (wrong >= 0) return { text: 'This digit is wrong. Undo it, or check its row, column and the other clues.', cells: [wrong], because: [] };
  const cand = cand0.slice(); settle(cand, peers);
  const single = k => popc(cand[k]) === 1 && !st.v[k] && !given[k];
  let k = cand.findIndex((m, i) => single(i));
  if (k >= 0) return { text: settleText ? settleText(k, cand) : 'Everything else is ruled out here, so this cell is ' + digits(cand[k])[0] + '.', cells: [k], because: peers[k].filter(p => popc(cand[p]) === 1), val: digits(cand[k])[0] };
  const trail = [];
  for (let guard = 0; guard < 600; guard++) {
    let d = null;
    for (const t of techs) { d = t.find(cand); if (d) break; }
    if (!d) break;
    applyD(cand, d); settle(cand, peers); trail.push(d);
    k = cand.findIndex((m, i) => single(i));
    if (k >= 0) {
      const last = trail[trail.length - 1], prev = trail.length > 1 ? trail[trail.length - 2] : null;
      return { text: (prev && prev.lvl >= 2 ? prev.text + ' ' : '') + last.text + ' So this cell is ' + digits(cand[k])[0] + '.', cells: [k], because: last.because.concat(prev ? prev.because : []), val: digits(cand[k])[0], line: last.line != null ? last.line : prev && prev.line != null ? prev.line : undefined };
    }
  }
  k = st.v.findIndex((x, i) => !x && !given[i]);
  return k < 0 ? null : { text: 'Try ' + sol[k] + ' here.', cells: [k], because: [], val: sol[k] };
}
function candFromBoard(n, peers, v, base) {
  const full = (1 << n) - 1, cand = new Array(n * n).fill(full);
  if (base) for (let k = 0; k < n * n; k++) cand[k] = base[k];
  for (let k = 0; k < n * n; k++) if (v[k]) cand[k] = bit(v[k]);
  return cand;
}

/* ---- digit grid UI: select a cell, tap a digit on the pad ---- */
function numGeo(S, w, h, n, m) {
  m = m || 0;
  const two = n > 6, per = two ? Math.ceil((n + 1) / 2) : n + 1, rows = two ? 2 : 1, bh = 44, padH = rows * bh + (rows - 1) * 4, gap = 10;
  const s = Math.floor(Math.min((w - 6) / (n + 2 * m), (h - padH - gap - 6) / (n + 2 * m), 66));
  const size = s * n, x0 = Math.round((w - size) / 2), y0 = Math.round((h - (size + 2 * m * s + gap + padH)) / 2 + m * s);
  const padY = y0 + size + m * s + gap, bw = Math.min(66, (w - 8) / per), px0 = (w - bw * per) / 2, pad = [];
  for (let i = 0; i <= n; i++) { const r = two && i >= per ? 1 : 0, c = two ? i % per : i; pad.push({ v: i < n ? i + 1 : 0, x: px0 + c * bw + 2, y: padY + r * (bh + 4), w: bw - 4, h: bh }); }
  return S.geo = { x0, y0, s, size, pad, padY, padH, n };
}
function drawPad(g, S, st) {
  const { pad, n } = S.geo, col = S.col, ui = S.ui, now = performance.now();
  const count = new Array(n + 1).fill(0); st.v.forEach(x => { if (x) count[x]++; });
  for (const b of pad) {
    const pressed = ui.pad === b.v && now - ui.padT < 140;
    g.fillStyle = pressed ? col.ink : '#fff'; g.strokeStyle = col.ink; g.lineWidth = 1.5;
    g.beginPath(); g.roundRect ? g.roundRect(b.x, b.y, b.w, b.h, 7) : g.rect(b.x, b.y, b.w, b.h); g.fill(); g.stroke();
    g.fillStyle = pressed ? col.paper : b.v && count[b.v] >= n ? 'rgba(26,26,26,.28)' : col.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (b.v) { g.font = `600 ${ui.notes ? 17 : 22}px Georgia,serif`; g.fillText(b.v, b.x + b.w / 2, b.y + b.h / 2 + 1); }
    else { g.font = '600 13px system-ui,sans-serif'; g.fillText('Erase', b.x + b.w / 2, b.y + b.h / 2); }
  }
  if (ui.pad != null && now - ui.padT < 160) S.kick();
}
// digits, notes
function drawNums(g, S, o) {
  const { x0, y0, s, n } = S.geo, st = S.st, col = S.col, now = performance.now();
  for (let k = 0; k < n * n; k++) {
    const px = x0 + (k % n) * s, py = y0 + ((k / n) | 0) * s, x = st.v[k];
    if (x) {
      let sc = .7 + .3 * easeOut(S.pp(k));
      if (S.done) { const d = (now - S.doneT - ((k / n) | 0) * 40) / 220; if (d > 0 && d < 1) sc *= 1 + Math.sin(d * Math.PI) * .25; }
      g.fillStyle = o.bad && o.bad.has(k) ? col.red : o.given && o.given[k] ? col.ink : '#2a4f7c';
      g.font = `600 ${Math.round(s * .5 * sc)}px Georgia,serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(x, px + s / 2, py + s * (o.dy || .56));
    } else if (st.m[k]) {
      g.fillStyle = 'rgba(26,26,26,.62)'; g.font = `600 ${Math.round(s * (n > 6 ? .2 : .22))}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const cols = n > 6 ? 3 : n > 4 ? 3 : 2, rows = Math.ceil(n / cols);
      for (const d of digits(st.m[k])) g.fillText(d, px + s * (.5 + (((d - 1) % cols) - (cols - 1) / 2) * (cols === 3 ? .27 : .3)), py + s * (.5 + ((((d - 1) / cols) | 0) - (rows - 1) / 2) * .24 + (o.ndy || 0)));
    }
  }
}
function drawSel(g, S, peerFn, ins) {
  ins = ins || 0;
  const { x0, y0, s, n } = S.geo, ui = S.ui;
  const hs = S.hint ? new Set(S.hint.because) : new Set();
  for (let k = 0; k < n * n; k++) {
    const px = x0 + (k % n) * s, py = y0 + ((k / n) | 0) * s;
    if (k === ui.sel) { g.fillStyle = '#f3e7bd'; g.fillRect(px + ins, py + ins, s - 2 * ins, s - 2 * ins); }
    else if (ui.sel >= 0 && peerFn && peerFn(ui.sel, k)) { g.fillStyle = 'rgba(26,26,26,.05)'; g.fillRect(px + ins, py + ins, s - 2 * ins, s - 2 * ins); }
    if (hs.has(k)) { g.fillStyle = 'rgba(227,178,60,.28)'; g.fillRect(px + ins, py + ins, s - 2 * ins, s - 2 * ins); }
  }
}
function drawSelBox(g, S, ins) {
  ins = ins || 0;
  const { x0, y0, s, n } = S.geo, ui = S.ui, col = S.col;
  g.strokeStyle = col.ink; g.lineWidth = 3;
  if (ui.sel >= 0) g.strokeRect(x0 + (ui.sel % n) * s + 2 + ins, y0 + ((ui.sel / n) | 0) * s + 2 + ins, s - 4 - 2 * ins, s - 4 - 2 * ins);
  if (S.hint) for (const k of S.hint.cells) { const px = x0 + (k % n) * s, py = y0 + ((k / n) | 0) * s; g.lineWidth = 3.5; g.strokeStyle = col.paper; g.strokeRect(px + 3 + ins, py + 3 + ins, s - 6 - 2 * ins, s - 6 - 2 * ins); g.lineWidth = 1.8; g.strokeStyle = col.ink; g.strokeRect(px + 5 + ins, py + 5 + ins, s - 10 - 2 * ins, s - 10 - 2 * ins); }
}
function numBind(cv, S, o) {
  const setCell = (k, x) => {
    const st = S.st, ui = S.ui;
    if (k < 0 || o.given(k)) { if (k >= 0) S.sfx('bad'); return; }
    S.snap();
    if (ui.notes && x) { if (st.v[k]) st.v[k] = 0; st.m[k] ^= bit(x); S.sfx('tick'); }
    else {
      st.v[k] = x; st.m[k] = 0; S.pop(k); S.sfx(x ? 'place' : 'tick');
      if (x) for (const j of o.peers(k)) if (st.m[j]) st.m[j] &= ~bit(x);
    }
    S.changed();
  };
  S.setCell = setCell;
  const onDown = e => {
    if (S.done || !S.pz) return;
    const p = cv.point(e), { x0, y0, s, n, pad, padY } = S.geo;
    e.preventDefault();
    if (p.y >= padY - 6) {
      const b = pad.find(b => p.x >= b.x - 2 && p.x <= b.x + b.w + 2 && p.y >= b.y - 2 && p.y <= b.y + b.h + 2);
      if (!b) return;
      S.ui.pad = b.v; S.ui.padT = performance.now(); S.kick();
      if (S.ui.sel >= 0) setCell(S.ui.sel, b.v); else S.sfx('bad');
      return;
    }
    const c = Math.floor((p.x - x0) / s), r = Math.floor((p.y - y0) / s);
    if (c < 0 || r < 0 || c >= n || r >= n) return;
    S.ui.sel = S.ui.sel === r * n + c ? -1 : r * n + c; S.sfx('tick'); S.kick();
  };
  cv.el.addEventListener('pointerdown', onDown);
  return () => cv.el.removeEventListener('pointerdown', onDown);
}
function numKey(k, S) {
  const n = S.pz.n, ui = S.ui;
  if (k.startsWith('Arrow')) {
    if (ui.sel < 0) ui.sel = 0;
    else { const r = (((ui.sel / n) | 0) + (k === 'ArrowDown' ? 1 : k === 'ArrowUp' ? -1 : 0) + n) % n, c = ((ui.sel % n) + (k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? -1 : 0) + n) % n; ui.sel = r * n + c; }
    S.kick();
  } else if (ui.sel >= 0 && /^[1-9]$/.test(k) && +k <= n) S.setCell(ui.sel, +k);
  else if (ui.sel >= 0 && (k === '0' || k === 'Delete' || k === 'x')) S.setCell(ui.sel, 0);
  else if (k === 'n') { ui.notes = !ui.notes; S.kick(); }
}
const numButtons = (S, redo) => [{ label: 'Notes', on: S.ui && S.ui.notes, onClick: () => { S.ui.notes = !S.ui.notes; redo(); } }];
function drawGrid(g, S, thin) {
  const { x0, y0, s, size, n } = S.geo;
  g.fillStyle = thin || 'rgba(26,26,26,.2)';
  for (let i = 1; i < n; i++) { g.fillRect(x0 + i * s, y0, 1, size); g.fillRect(x0, y0 + i * s, size, 1); }
}

const NAMES = (n, k) => ['row ' + (((k / n) | 0) + 1), 'column ' + ((k % n) + 1)];
const CACHE = new WeakMap();
function ctxOf(pz) {
  let c = CACHE.get(pz);
  if (c) return c;
  const n = pz.n, peers = [], units = [], q = [];
  for (let i = 0; i < pz.q.length; i += 2) q.push([pz.q[i], pz.q[i + 1]]);
  for (let r = 0; r < n; r++) { units.push({ name: 'row ' + (r + 1), cells: Array.from({ length: n }, (_, i) => r * n + i) }); units.push({ name: 'column ' + (r + 1), cells: Array.from({ length: n }, (_, i) => i * n + r) }); }
  for (let k = 0; k < n * n; k++) { const r = (k / n) | 0, cc = k % n, p = []; for (let i = 0; i < n; i++) { if (i !== cc) p.push(r * n + i); if (i !== r) p.push(i * n + cc); } peers.push(p); }
  const ineq = { lvl: 2, find(cand) {
    for (const [a, b] of q) {
      const mb = top(cand[b]), ma = low(cand[a]);
      const ea = cand[a] & ~((1 << (mb - 1)) - 1), eb = cand[b] & ((1 << ma) - 1);
      if (ea) return { lvl: 2, text: 'This square is smaller than its neighbor, which can be at most ' + mb + '. So it cannot be ' + list(digits(ea)) + '.', because: [b], cells: [a], elim: [[a, ea]] };
      if (eb) return { lvl: 2, text: 'This square is bigger than its neighbor, which is at least ' + ma + '. So it cannot be ' + list(digits(eb)) + '.', because: [a], cells: [b], elim: [[b, eb]] };
    }
    return null;
  } };
  const techs = [ineq].concat(unitTechs(units, { hs: 1, np: 3, hp: 4, nt: 5, ht: 6 })).sort((x, y) => x.lvl - y.lvl);
  c = { n, peers, units, q, techs, given: Array.from(pz.g, Number), base: Array.from(pz.g, ch => +ch ? bit(+ch) : (1 << n) - 1) };
  CACHE.set(pz, c); return c;
}
function boundsAll(cand, q) {
  let any = false, ch = true;
  while (ch) {
    ch = false;
    for (const [a, b] of q) {
      const mb = top(cand[b]), ma = low(cand[a]);
      const ea = cand[a] & ~((1 << (mb - 1)) - 1), eb = cand[b] & ((1 << ma) - 1);
      if (ea) { cand[a] &= ~ea; ch = any = true; }
      if (eb) { cand[b] &= ~eb; ch = any = true; }
    }
  }
  return any;
}
// up to `max` solutions (search with simple propagation)
function solutions(pz, max) {
  const c = ctxOf(pz), n = pz.n, out = [];
  const go = cand => {
    for (let guard = 0; guard < 100; guard++) {
      settle(cand, c.peers);
      if (cand.some(m => !m)) return false;
      if (!boundsAll(cand, c.q)) break;
    }
    if (cand.some(m => !m)) return false;
    let best = -1, bc = 99;
    for (let k = 0; k < n * n; k++) { const p = popc(cand[k]); if (p > 1 && p < bc) { bc = p; best = k; } }
    if (best < 0) { out.push(cand.map(m => low(m))); return out.length >= max; }
    for (const d of digits(cand[best])) { const nx = cand.slice(); nx[best] = bit(d); if (go(nx)) return true; }
    return false;
  };
  go(c.base.slice());
  return out;
}
function logicSolve(pz, cap) {
  const c = ctxOf(pz), cand = c.base.slice();
  const r = runCand(cand, c.peers, c.techs, cap || 6);
  return r.ok ? { v: cand.map(m => low(m)), score: r.score, top: r.top, n: r.n } : null;
}
function conflicts(pz, v) {
  const n = pz.n, bad = new Set(), badQ = new Set();
  for (let k = 0; k < n * n; k++) if (v[k]) for (const j of ctxOf(pz).peers[k]) if (v[j] === v[k]) bad.add(k);
  ctxOf(pz).q.forEach(([a, b], i) => { if (v[a] && v[b] && v[a] >= v[b]) { badQ.add(i); } });
  return { cells: bad, q: badQ };
}
function solvedBy(pz, v) {
  const n = pz.n;
  if (v.some(x => !x)) return false;
  const c = conflicts(pz, v);
  return !c.cells.size && !c.q.size && Array.from(pz.g).every((ch, k) => +ch === 0 || +ch === v[k]);
}
function latin(n, rnd) {
  const v = new Array(n * n).fill(0);
  const go = k => {
    if (k === n * n) return true;
    const r = (k / n) | 0, c = k % n;
    for (const d of shuffle(Array.from({ length: n }, (_, i) => i + 1), rnd)) {
      let ok = true;
      for (let i = 0; i < n && ok; i++) if (v[r * n + i] === d || v[i * n + c] === d) ok = false;
      if (!ok) continue;
      v[k] = d; if (go(k + 1)) return true; v[k] = 0;
    }
    return false;
  };
  go(0); return v;
}
function generate(seed, par) {
  const rnd = rngFrom(seed), n = par.n;
  for (let tries = 0; tries < 200; tries++) {
    const sol = latin(n, rnd), q = [], g = new Array(n * n).fill(0);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const k = r * n + c;
      if (c < n - 1) { if (sol[k] < sol[k + 1]) q.push([k, k + 1]); else q.push([k + 1, k]); }
      if (r < n - 1) { if (sol[k] < sol[k + n]) q.push([k, k + n]); else q.push([k + n, k]); }
    }
    const make = () => ({ n, g: g.join(''), q: [].concat(...q) });
    // make it unique by adding givens
    const order = shuffle(Array.from({ length: n * n }, (_, i) => i), rnd);
    let i = 0;
    while (solutions(make(), 2).length > 1 && i < order.length) { g[order[i]] = sol[order[i]]; i++; }
    if (solutions(make(), 2).length !== 1) continue;
    // take clues away while it stays unique and a person can still solve it
    const items = shuffle(q.map((_, j) => ['q', j]).concat(order.slice(0, i).map(k => ['g', k])), rnd);
    let clues = q.length + i;
    const budget = par.budget;
    for (const [t, j] of items) {
      if (clues <= budget) break;
      let keep;
      if (t === 'q') { keep = q[j]; q[j] = null; for (let z = 0; z < 1; z++); } else { keep = g[j]; g[j] = 0; }
      const cur = { n, g: g.join(''), q: [].concat(...q.filter(Boolean)) };
      if (solutions(cur, 2).length === 1 && logicSolve(cur, par.cap)) clues--;
      else if (t === 'q') q[j] = keep; else g[j] = keep;
    }
    const pz = { n, g: g.join(''), q: [].concat(...q.filter(Boolean)) };
    const lg = logicSolve(pz, par.cap);
    if (lg && lg.v.every((x, k) => x === sol[k])) return { pz, score: lg.score, top: lg.top, clues };
  }
  return null;
}

/* ---------------- levels ---------------- */
const PER = 20, PACKS = ['4 x 4', '5 x 5', '5 x 5 harder', '6 x 6', '6 x 6 harder', '7 x 7'];
const PARAMS = [{ n: 4, cap: 2 }, { n: 5, cap: 2 }, { n: 5, cap: 4 }, { n: 6, cap: 3 }, { n: 6, cap: 6 }, { n: 7, cap: 6 }];
const BUDGET = [[9, 5], [14, 8], [11, 5], [20, 12], [16, 9], [26, 15]];
function params(level) {
  const pack = Math.floor((level - 1) / PER), pos = (level - 1) % PER, b = BUDGET[pack];
  return Object.assign({ budget: Math.round(b[0] + (b[1] - b[0]) * pos / (PER - 1)) }, PARAMS[pack]);
}
const generateLevel = (level, salt) => { const r = generate(level * 7919 + 11 + (salt | 0) * 104729, params(level)); return { n: r.pz.n, g: r.pz.g, q: r.pz.q, t: r.score }; };
const unpack = d => ({ n: d.n, g: d.g, q: d.q, tier: d.t });
const DATA = [{"n":4,"g":"0000400031000200","q":[9,10,15,11],"t":3},{"n":4,"g":"1000004003002000","q":[9,13],"t":3},{"n":4,"g":"0031200000000000","q":[3,2,6,5,5,9,11,7,8,12,15,11],"t":9},{"n":4,"g":"0000000130000300","q":[2,1,4,5,9,8,15,14],"t":15},{"n":4,"g":"0003000000000020","q":[2,6,6,10,11,7,8,9,14,15],"t":17},{"n":4,"g":"0000000200000020","q":[4,8,12,8,14,13,15,14],"t":18},{"n":4,"g":"3000000000000200","q":[4,5,8,4,11,7,10,14],"t":20},{"n":4,"g":"3000000000000000","q":[4,8,8,9,9,10,14,10,14,13],"t":21},{"n":4,"g":"4000000000000002","q":[3,7,6,5,10,6,7,11],"t":25},{"n":4,"g":"0000000000000000","q":[1,0,0,4,2,1,2,3,6,5,6,10,10,9,10,14,15,14],"t":27},{"n":4,"g":"0000000000000000","q":[3,2,7,3,4,5,6,7,6,10,11,7,11,10,14,10,14,13],"t":31},{"n":4,"g":"0004000000000000","q":[1,2,1,5,4,8,6,5,7,6,8,12,13,12],"t":35},{"n":4,"g":"0000000000000310","q":[5,1,7,3,10,6,11,7,12,8,9,10],"t":36},{"n":4,"g":"0000000000000000","q":[0,4,1,2,3,7,5,9,6,10,9,10,11,15,14,13],"t":41},{"n":4,"g":"0000000000000000","q":[0,4,1,5,8,4,7,6,12,8,15,11,13,14],"t":42},{"n":4,"g":"0000000000000000","q":[1,0,5,1,2,3,5,9,12,8,10,14,14,13],"t":44},{"n":4,"g":"0000000000000000","q":[0,1,1,2,7,3,4,8,12,8,9,10,15,11,15,14],"t":45},{"n":4,"g":"0000000000000000","q":[3,2,5,4,5,9,7,11,9,8,13,12],"t":46},{"n":4,"g":"0000000000000000","q":[6,2,4,5,9,5,10,6,10,9,11,15,12,13,15,14],"t":48},{"n":4,"g":"0000000000000000","q":[2,1,7,3,8,4,5,9,10,6,9,13,13,14],"t":50},{"n":5,"g":"0000000004500000000001020","q":[0,1,1,2,1,6,8,13,14,19,17,16,18,23,24,19],"t":38},{"n":5,"g":"0000300001000050300000000","q":[1,6,2,7,13,8,12,13,12,17,16,21,17,18,19,24],"t":45},{"n":5,"g":"0000500000000000004000000","q":[7,2,3,4,10,5,12,7,9,8,16,11,13,12,17,22,24,23],"t":47},{"n":5,"g":"3000000000000000000000020","q":[3,4,8,3,5,10,7,6,9,14,12,11,19,14,24,19,21,22],"t":51},{"n":5,"g":"0000500000030000000000000","q":[6,1,7,8,11,12,17,12,15,20,18,19,23,18,19,24],"t":52},{"n":5,"g":"0000020000000000000200000","q":[3,2,4,3,6,5,5,10,15,10,11,16,17,12,14,13,21,16],"t":58},{"n":5,"g":"0000000000002000000000040","q":[0,5,1,2,2,3,8,13,9,14,19,14,16,21,23,22],"t":58},{"n":5,"g":"0000000000000000000000000","q":[0,1,5,0,3,4,9,4,10,5,9,8,11,10,15,10,15,16,16,17,19,18,24,19,22,23],"t":70},{"n":5,"g":"0000000000000000003000000","q":[6,1,9,4,6,11,7,12,14,9,11,16,16,21,22,17,22,21,23,22,24,23],"t":72},{"n":5,"g":"0000000000000000000000000","q":[8,3,6,5,5,10,7,6,7,8,17,12,15,20,16,17,22,17],"t":75},{"n":5,"g":"0000000000000000000000000","q":[6,1,4,3,6,5,7,6,11,6,8,7,14,9,12,13,13,14,16,15,19,24,20,21,21,22,23,22],"t":76},{"n":5,"g":"0000000000000000000000000","q":[0,1,1,6,4,9,8,7,8,9,13,8,22,17,18,23,24,19,21,22],"t":84},{"n":5,"g":"0000000000005000000000000","q":[0,1,1,2,3,4,6,5,11,6,8,9,10,15,13,18,17,16,17,18,22,17,19,18,21,20],"t":88},{"n":5,"g":"0000000000002000000000000","q":[0,5,6,1,3,2,8,3,4,9,10,5,10,11,12,13,14,19,16,21,19,18,24,19,24,23],"t":89},{"n":5,"g":"0000000000000000000000000","q":[6,1,5,10,11,6,7,12,13,8,14,13,14,19,20,15,18,17,19,18,24,23],"t":89},{"n":5,"g":"0000000000000000000020000","q":[1,0,2,3,4,9,5,6,15,10,11,16,12,13,20,15,16,17,17,18,22,21],"t":90},{"n":5,"g":"0000000000000000000000000","q":[0,1,5,0,2,3,6,11,8,7,11,16,19,14,20,15,19,18,24,19,21,22],"t":91},{"n":5,"g":"0000000000000000000000000","q":[0,1,5,0,2,1,6,1,9,4,8,7,15,10,16,11,12,13,13,14,16,15,18,17,21,20],"t":92},{"n":5,"g":"0000000000000000003000000","q":[0,1,1,2,3,4,6,5,10,5,7,12,8,13,16,21,17,22,19,24,23,24],"t":101},{"n":5,"g":"0000000000000000000000000","q":[3,2,8,3,4,9,10,5,12,7,13,8,15,10,19,14,17,22,23,18,19,24,22,23],"t":102},{"n":5,"g":"0000020003040000000000000","q":[7,2,3,4,10,5,12,17,15,16,19,18],"t":27},{"n":5,"g":"0000000020000000000040003","q":[3,8,4,9,6,5,7,6,14,9,15,16,18,17],"t":32},{"n":5,"g":"2000005000030001000000000","q":[3,2,4,9,11,16,13,12,14,19,24,19],"t":33},{"n":5,"g":"0000050000004000000000003","q":[7,8,9,14,13,14,14,19,17,16,22,17],"t":38},{"n":5,"g":"0040000000000000005000000","q":[1,0,6,1,9,4,9,8,17,12,14,19,21,16,21,22,23,22],"t":49},{"n":5,"g":"0000000002000000001000000","q":[1,6,12,7,17,12,19,14,16,15,17,22,22,23],"t":52},{"n":5,"g":"0000005000000000000000001","q":[0,1,5,0,7,2,9,4,15,10,13,12,20,15,16,21,22,23],"t":56},{"n":5,"g":"3000000000000000000000520","q":[9,4,7,6,8,7,10,11,11,12,13,14,15,20],"t":57},{"n":5,"g":"0000000000000000000000000","q":[2,1,1,6,3,2,6,11,18,19,19,24,20,21,24,23],"t":58},{"n":5,"g":"0000000000000000000000000","q":[3,4,8,3,4,9,6,5,8,7,13,8,15,10,12,11,16,15,18,23],"t":64},{"n":5,"g":"0000000000000004000000020","q":[3,2,2,7,4,9,6,5,8,13,14,19,20,15,24,19,21,22],"t":71},{"n":5,"g":"0000000000000000000000003","q":[1,2,3,8,5,6,14,9,11,12,13,14,20,21,21,22,23,22],"t":83},{"n":5,"g":"0000000000000000000000000","q":[2,1,3,2,10,5,7,8,8,9,11,10,12,11,16,11,13,12,16,21,19,24],"t":85},{"n":5,"g":"0000000000000000000000000","q":[1,0,7,2,4,3,6,7,8,7,9,8,10,15,19,18,18,23],"t":87},{"n":5,"g":"0000000000000000000000000","q":[2,1,1,6,9,4,6,5,7,6,8,13,15,10,17,12,16,21,21,22],"t":89},{"n":5,"g":"0000000000000000000000000","q":[0,1,1,2,5,6,6,7,8,9,13,12,13,14,15,20,16,21,23,22],"t":94},{"n":5,"g":"0000000000000000000000000","q":[1,0,4,9,6,5,10,15,13,12,12,17,16,21,17,18,21,20,22,23,23,24],"t":95},{"n":5,"g":"0000000000000020000000000","q":[2,3,7,2,9,4,6,7,8,13,16,11,20,15,22,17,23,18],"t":96},{"n":5,"g":"0000000000000000000000000","q":[0,1,3,4,8,3,6,11,8,7,10,15,13,14,15,16,20,15,17,18,24,19,21,22],"t":97},{"n":5,"g":"0000000000000000000000000","q":[1,2,3,4,6,5,5,10,8,9,13,12,13,14,15,16,16,21,22,17,24,19,21,20],"t":103},{"n":6,"g":"000000200000002305000400500000000200","q":[0,1,11,5,13,12,16,15,22,21,25,31,26,32,34,35],"t":55},{"n":6,"g":"060300400600000000003200000000000060","q":[7,8,10,16,21,15,16,22,22,28,24,25,26,27,31,32],"t":57},{"n":6,"g":"200003000000600000060020020000000000","q":[6,0,7,1,8,14,14,15,17,16,18,24,22,21,22,23,27,33,34,35],"t":61},{"n":6,"g":"400053000005000401000000000000000000","q":[0,1,2,3,7,6,14,8,12,13,24,18,19,20,25,19,22,21,29,23,31,30,33,34],"t":71},{"n":6,"g":"005000000000000600000020000003000000","q":[6,0,2,8,9,3,16,10,13,12,18,19,23,29,28,34,34,33],"t":73},{"n":6,"g":"000005500600000000200000400000000000","q":[3,2,4,5,4,10,6,12,14,15,18,19,19,25,26,25,29,28,31,30,34,33,35,34],"t":76},{"n":6,"g":"100000000000000000460000000000020405","q":[1,2,11,5,13,7,8,9,15,9,10,11,17,23,24,18,20,19,21,22,26,27,33,32],"t":85},{"n":6,"g":"052000510000000000000000200000000000","q":[14,8,10,9,10,11,13,14,19,13,15,16,16,17,20,26,22,23,25,31,27,33,33,34],"t":96},{"n":6,"g":"000000000000000000000000000000060310","q":[1,0,3,9,4,5,5,11,7,6,6,12,9,10,11,10,20,14,18,19,19,25,27,21,23,22,27,33,29,35,32,33],"t":130},{"n":6,"g":"000000000000000000000000000000000000","q":[6,0,4,3,3,9,5,4,6,7,7,13,8,9,9,10,10,16,17,11,15,16,23,17,27,21,23,29,24,25,25,31,27,26,27,28,29,35],"t":134},{"n":6,"g":"000000000000000000000000000000000000","q":[7,1,2,3,4,10,7,6,8,9,8,14,21,15,17,16,23,17,18,19,19,20,22,23,28,22,23,29,26,25,29,35,33,32,34,33],"t":159},{"n":6,"g":"000000000000000000000000000000000000","q":[1,7,10,4,6,12,8,7,9,15,10,11,16,10,17,11,12,18,14,13,14,15,16,15,15,21,23,17,18,24,21,27,29,23,24,25,26,25,34,35],"t":161},{"n":6,"g":"000000000000000000000000000000000000","q":[1,0,4,3,5,11,12,6,13,7,8,9,14,8,16,17,17,23,21,27,25,24,24,30,26,25,29,28,31,30,32,31,32,33,35,34],"t":161},{"n":6,"g":"000000000000000000000000000000000000","q":[6,0,1,2,4,3,9,3,10,9,9,15,17,11,12,18,19,13,16,17,23,17,18,24,21,20,27,21,22,23,29,23,26,25,25,31,31,32,34,35],"t":173},{"n":6,"g":"000000000000000000000000000000000000","q":[2,3,4,3,5,4,12,6,8,7,14,8,10,16,12,18,13,14,14,20,16,15,20,26,23,29,26,25,27,33,28,29,31,30,34,33],"t":174},{"n":6,"g":"000000000000000000000000000000000000","q":[1,7,2,8,3,4,4,5,5,11,6,12,13,12,12,18,17,23,18,24,20,19,21,20,21,22,22,23,30,24,27,26,33,27,28,29],"t":178},{"n":6,"g":"000000000000000000000000000000000000","q":[0,1,1,2,3,2,2,8,5,11,12,6,10,9,17,11,13,19,14,20,23,17,22,28,25,24,25,31,26,27,28,27,31,30,33,32,34,33,34,35],"t":180},{"n":6,"g":"000000000000000000000000000000000000","q":[2,1,8,2,11,5,7,8,13,7,15,9,10,11,17,11,13,19,14,15,20,14,17,23,20,21,22,28,25,24,31,30,32,31,34,33,34,35],"t":193},{"n":6,"g":"000000000000000000000001000000000000","q":[0,1,2,1,5,11,6,7,12,6,7,8,9,15,10,16,17,11,14,20,21,15,16,17,19,18,30,24,31,25,26,27,27,28,29,28,35,29,32,33,34,33],"t":195},{"n":6,"g":"000000000000000000000000000000000000","q":[1,2,9,3,4,5,5,11,6,7,12,6,11,17,13,19,15,14,16,15,21,20,22,28,24,30,25,26,28,29,29,35,31,30,34,35],"t":200},{"n":6,"g":"000000034000010005002360000000005000","q":[10,4,8,14,9,15,25,26,28,34,33,34],"t":29},{"n":6,"g":"000500600305020003000000200000000000","q":[2,3,5,11,9,8,12,18,14,13,33,27,32,31,34,33],"t":38},{"n":6,"g":"006005000000000060300000032000000000","q":[4,10,11,10,19,18,24,18,23,22,31,25,27,33],"t":49},{"n":6,"g":"003004200040000000030000000000005300","q":[4,3,5,4,6,7,12,13,14,20,16,22,31,25,34,33],"t":51},{"n":6,"g":"040000000000500000002000300000000000","q":[7,1,4,3,5,4,12,6,8,7,13,7,16,10,24,30,32,33,34,33,35,34],"t":55},{"n":6,"g":"003002500000000000000006005000000040","q":[2,3,6,7,9,15,10,16,15,21,19,20,25,19,31,32,32,33],"t":56},{"n":6,"g":"000000000060600500004000000000000004","q":[1,7,3,2,8,7,7,13,14,8,21,20,23,29,33,27,31,30,33,32,34,33],"t":59},{"n":6,"g":"000005010040000300000000000000100050","q":[0,6,2,1,3,2,5,11,9,10,18,19,32,31,33,34],"t":59},{"n":6,"g":"000000000023004000200000400000000000","q":[9,10,19,13,23,17,18,19,21,22,29,23,25,24,27,28,30,31,31,32],"t":59},{"n":6,"g":"000005000000600000020000000000001000","q":[3,4,11,5,7,6,9,8,14,15,21,15,16,22,29,23,25,31,27,26,28,27,34,28,30,31],"t":86},{"n":6,"g":"000030005000000000000000000000000000","q":[0,1,2,8,7,6,12,6,8,9,13,12,16,15,17,16,19,20,28,22,29,23,35,29,34,33],"t":97},{"n":6,"g":"000000000000000002000000000030000000","q":[0,1,7,6,12,6,8,14,10,9,18,12,14,13,21,15,19,18,20,21,22,21,32,33],"t":116},{"n":6,"g":"040000000000000000020000000000000000","q":[7,8,13,7,8,9,18,12,15,14,14,20,24,18,23,29,30,24,26,27,32,26,33,32,34,35],"t":119},{"n":6,"g":"000000000000000000040000004000400000","q":[1,0,1,7,4,5,7,6,13,7,14,8,13,12,20,14,21,15,16,17,18,24,24,30,26,32,34,33,35,34],"t":130},{"n":6,"g":"000000500000050000000000000000000000","q":[1,2,2,3,4,10,7,13,10,11,12,18,15,14,15,16,21,15,27,21,24,30,26,32,30,31,34,35],"t":132},{"n":6,"g":"000000000000000000050000000000000000","q":[1,0,7,1,9,3,4,5,7,6,8,9,12,18,13,19,14,20,16,15,17,23,20,19,27,21,25,24,33,27,34,35],"t":139},{"n":6,"g":"000000000000000000000000000000000000","q":[1,0,2,1,3,2,4,3,5,4,7,6,6,12,13,7,9,8,9,10,21,15,18,19,24,18,19,25,23,22,23,29,24,30,28,34],"t":141},{"n":6,"g":"000000000000000000000000000000000000","q":[0,1,6,0,11,17,18,12,14,13,15,14,16,15,20,26,22,21,21,27,24,30,26,25,25,31,29,35,30,31,31,32],"t":175},{"n":6,"g":"000000000000000000000000000000000000","q":[6,0,3,2,2,8,9,3,14,8,10,9,9,15,10,16,17,11,19,13,20,14,16,17,19,18,20,19,31,25,26,27,27,28,31,30,32,31,34,33,35,34],"t":202},{"n":6,"g":"000000000000000000000000000000000000","q":[1,2,7,1,2,3,4,5,5,11,8,9,9,10,14,13,13,19,16,17,17,23,26,20,22,21,29,23,25,26,27,33,31,32,33,34,35,34],"t":207},{"n":7,"g":"2000003000000000060000001300460700037000200000070","q":[4,5,13,6,15,8,13,20,25,18,19,26,27,20,28,21,35,28,38,37,39,38,40,39],"t":41},{"n":7,"g":"4000000000000700000500002000320000603005000000200","q":[0,7,9,2,17,18,18,25,23,24,25,32,27,26,40,33,35,42],"t":72},{"n":7,"g":"0000004000500234000000031000000002000030000000000","q":[7,0,3,2,11,4,12,19,18,25,29,28,28,35,31,30,38,37,46,39,48,41,45,44],"t":108},{"n":7,"g":"0000000000000300060470000200000000100000002000006","q":[3,10,5,6,8,9,22,15,25,18,19,26,28,21,30,23,24,25,29,28,36,29,38,37,38,45,40,39,45,44],"t":109},{"n":7,"g":"0000000050000000002040170050000000000000007000000","q":[7,0,1,8,3,10,4,5,16,9,17,10,12,11,19,12,16,17,18,19,22,29,31,24,26,25,30,37,40,33,43,36,44,43,46,45],"t":116},{"n":7,"g":"2000000007300000400000000000000000000000040000000","q":[0,1,1,8,4,3,5,6,14,7,8,15,12,11,21,14,19,18,25,18,28,21,29,22,24,23,30,23,26,27,32,31,33,32,34,41,38,45,43,42,45,46],"t":144},{"n":7,"g":"0000020000007000000000000000000700000000500000005","q":[0,7,1,8,8,15,10,9,20,13,16,23,17,18,26,19,28,21,29,22,24,25,25,26,28,35,29,36,35,42,36,43,38,39,45,44,46,47],"t":152},{"n":7,"g":"0000000000400000000000700001604000000000000000000","q":[8,1,9,2,11,4,10,9,18,11,15,14,19,18,24,25,30,37,41,34,36,37,38,45,45,44,47,46],"t":152},{"n":7,"g":"0000000000000000000000003000000170000000000000000","q":[7,0,3,4,11,4,8,7,7,14,9,8,17,10,15,16,15,22,23,16,18,19,23,30,26,27,28,29,33,40,37,36,44,37,38,39,45,38,40,41,41,48],"t":164},{"n":7,"g":"0000000300050000040020000000000000000000000000000","q":[8,1,10,3,4,5,10,9,14,15,16,17,25,18,20,19,29,22,24,25,32,25,30,31,31,32,38,31,32,39,34,41,42,43,43,44,46,47,47,48],"t":164},{"n":7,"g":"0000000000070000000200000000000000000000000006000","q":[2,9,3,4,5,12,6,13,9,8,20,13,17,24,18,19,23,22,23,30,27,26,29,28,30,29,31,32,33,32,32,39,40,33,34,41,35,36,38,45],"t":167},{"n":7,"g":"0000500000005000000070000000500000000000000001000","q":[8,1,3,2,6,5,5,12,7,8,11,18,13,12,14,15,16,23,19,18,24,25,37,30,33,32,35,36,42,35,40,47,42,43,47,48],"t":168},{"n":7,"g":"0000003000000000000300000000000000000000000000000","q":[0,7,3,4,4,5,4,11,5,12,6,13,7,8,15,8,11,10,18,11,17,24,25,18,19,26,21,22,28,21,30,31,37,30,39,32,33,34,46,39,44,43],"t":173},{"n":7,"g":"0000000000000000000000000020000200000710000060000","q":[11,4,5,12,13,6,9,8,8,15,12,11,20,13,16,15,16,17,23,16,18,25,25,24,25,32,27,34,29,36,40,33,36,35,39,46,48,41,43,42,44,45],"t":186},{"n":7,"g":"0000006000000000500000000000000006000000700000230","q":[0,7,7,8,13,12,20,13,15,16,18,19,22,29,24,23,31,24,34,27,38,31,36,37,43,36,39,38,44,43],"t":188},{"n":7,"g":"0005000000000000000000000003000000000000070000030","q":[0,1,2,9,10,3,4,11,5,12,7,14,11,10,11,18,13,12,16,15,24,17,23,30,31,24,34,27,28,29,30,29,31,38,42,35,46,39,44,43,48,47],"t":191},{"n":7,"g":"0000000000000000500040000000004000000000000000000","q":[1,0,10,3,6,13,8,15,16,9,11,18,15,14,22,21,24,23,30,23,24,25,31,24,33,32,33,34,33,40,35,42,36,37,37,44,48,41,43,44,45,46,47,48],"t":217},{"n":7,"g":"0000000000000000000000000000000000000000000000000","q":[0,7,9,2,7,8,10,17,12,11,11,18,13,20,14,21,16,15,15,22,17,18,24,17,18,19,26,19,22,29,25,24,27,34,28,35,29,30,30,31,37,30,38,31,33,32,41,34,35,36,43,36,44,37,39,40,42,43,47,48],"t":266},{"n":7,"g":"0000000000030000000000000000000000000000000000000","q":[0,1,7,0,8,1,4,3,3,10,11,4,6,5,9,8,17,10,19,12,15,14,14,21,16,15,22,15,21,28,23,24,25,32,33,40,41,34,35,36,36,43,37,44,38,45,40,47,44,43,45,44,47,48],"t":294},{"n":7,"g":"0000000000000000000000000000000000000000000000000","q":[0,1,2,1,1,8,4,11,5,6,8,7,7,14,8,9,11,10,10,17,12,19,15,22,16,17,23,16,17,24,25,18,19,26,21,28,30,23,34,27,28,29,37,36,38,37,38,45,39,46,47,40,41,48,43,42,43,44,48,47],"t":374}];
const COUNT = DATA.length || PER * PACKS.length;
const makeLevel = level => unpack(DATA[level - 1] || generateLevel(level));

/*SHELL*/
/* shared play shell for the six logic puzzles (hashi, binary-puzzle, slitherlink, kenken, hitori, tents).
   Copied into every game file by tools/e-build.js so each game stays one self-contained file. */
const dayKey = d => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
function streak(done, today) {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  if (!done[dayKey(d)]) d.setDate(d.getDate() - 1);
  let n = 0;
  while (done[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
const fmtTime = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const easeOut = t => 1 - Math.pow(1 - t, 3);
function shellCss(id) {
  const p = '.g-' + id;
  return `
${p}{position:absolute;inset:0;background:#faf8f3;color:#1a1a1a;--bg:#faf8f3;--surface:#fff;--surface-2:#fff;--surface-3:#e8e3d7;--line:#d9d4c8;--text:#1a1a1a;--muted:#6f6b63;--faint:#9a958b;--accent:#1a1a1a;--on-accent:#faf8f3;--display:Georgia,"Times New Roman",serif}
${p} .pane{position:absolute;inset:0}
${p} .btn{background:transparent;color:#1a1a1a;box-shadow:inset 0 0 0 1.5px #1a1a1a;border-radius:999px;min-height:42px}
${p} .btn.primary{background:#1a1a1a;color:#faf8f3}
${p} .ls-title,${p} .ls-tab b,${p} .rp-bar-t b,${p} .rp-card h3,${p} .howto-card h3{font-stretch:normal}
${p} .ls-tab b{font-size:15px}
${p} .ls-head{flex-wrap:wrap}
${p} .ls-head>div.pz-daily{flex:1 0 100%;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0 2px;border-top:1px solid #d9d4c8;font-size:14px;color:#6f6b63}
${p} .pz-daily b{display:block;font:700 17px Georgia,serif;color:#1a1a1a}
${p} .lv{min-height:56px;border-radius:6px;background:#fff;box-shadow:inset 0 0 0 1px #d9d4c8}
${p} .lv.done{background:#ebe6d9}
${p} .lv.cur{box-shadow:inset 0 0 0 2px #1a1a1a}
${p} .lv-c{font-size:20px}
${p} .rp-bar{border-top:1.5px solid #1a1a1a;border-radius:0}
${p} .howto-card{border:1.5px solid #1a1a1a;border-radius:10px}
${p} .kit-note{height:52px;padding:6px 16px 0;display:flex;align-items:center;justify-content:center;text-align:center;font-size:13.5px;line-height:1.3;overflow:hidden}
${p} .kit-controls{gap:6px}
${p} .kit-btn{padding:0 14px;min-width:0}
${p} canvas{cursor:pointer}
`;
}
function mountShell(el, ctx, G) {
  const A = window.Arcade, K = A.kit, id = G.id, mk = (c) => { const d = document.createElement('div'); d.className = c; return d; };
  const root = mk('g-' + id), mapPane = mk('pane'), playPane = mk('pane');
  root.append(mapPane, playPane); el.append(root); playPane.hidden = true;
  const kit = K.frame(playPane);
  const O = ctx.opts || {}, S = { ctx, G, O, pz: null, st: null, hint: null, done: false, doneT: 0, pops: new Map(), level: 0, which: null, col: K.colors, w: 0, h: 0 };
  let history = [], seconds = 0, hints = 0, raf = 0, alive = true, report = null, timer = 0, help = null, maker = 0;
  const ls = A.ui.levelSelect(mapPane, { count: G.count, pack: G.per, packs: G.packs, save: ctx.save, title: G.title, onPick: l => start(l) });
  const dailyRow = mk('pz-daily');
  if (G.daily) ls.el.querySelector('.ls-head').append(dailyRow);
  function paintDaily() {
    if (!G.daily) return;
    const now = new Date(), days = ctx.save.get('daily', {}), t = days[dayKey(now)], run = streak(days, now);
    dailyRow.textContent = '';
    const text = document.createElement('div'), title = document.createElement('b'), sub = document.createElement('span'), btn = document.createElement('button');
    title.textContent = 'Daily puzzle, ' + now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    sub.textContent = (t ? 'Solved in ' + fmtTime(t) : 'Not solved yet') + (run ? '. Streak: ' + run + (run === 1 ? ' day' : ' days') : '');
    text.append(title, sub);
    btn.className = 'btn sm' + (t ? '' : ' primary'); btn.textContent = t ? 'Replay' : 'Play';
    btn.onclick = () => { ctx.sfx('tap'); start('daily'); };
    dailyRow.append(text, btn);
  }
  paintDaily();
  const clock = setInterval(() => { if (S.pz && S.which != null && !S.done && !document.hidden) { seconds++; stats(); if (seconds % 5 === 0) persist(); } }, 1000);
  function stats() {
    if (!S.pz || !S.st) return;
    kit.stats([S.which === 'daily' ? ['Puzzle', 'Daily'] : ['Level', S.level]].concat(G.stats(S.pz, S.st), O.timer === false ? [] : [['Time', fmtTime(seconds)]]));
  }
  const persist = () => { if (S.pz && S.which != null && !S.done) ctx.save.set('play', { id: S.which, sig: hashStr(JSON.stringify(S.pz)), st: S.st, seconds, hints }); };
  function buttons() {
    if (S.done) return;
    kit.buttons([
      ...(O.undo === false ? [] : [{ label: 'Undo', disabled: !history.length, onClick: undo }]),
      ...(O.hints === false ? [] : [{ label: 'Hint', onClick: giveHint }])
    ].concat(G.buttons ? G.buttons(S, () => { buttons(); kick(); }) : [], [
      { label: 'Clear', disabled: JSON.stringify(S.st) === JSON.stringify(G.fresh(S.pz)), onClick: () => { snap(); S.st = G.fresh(S.pz); changed(); } },
      { label: 'Levels', onClick: leave }
    ]));
  }
  function closeReport() { clearTimeout(timer); if (report) { report.close(); report = null; } kit.root.style.bottom = ''; }
  function start(which, fresh) {
    closeReport(); clearTimeout(maker);
    S.which = which; S.level = which === 'daily' ? 0 : which; S.pz = null; S.st = null; S.done = false; S.hint = null;
    mapPane.hidden = true; playPane.hidden = false;
    kit.stats([]); kit.buttons([]); kit.note('Making the puzzle'); cv.redraw();
    maker = setTimeout(() => {
      if (!alive) return;
      let pz;
      if (which === 'daily') { const now = new Date(); pz = G.daily(now); pz.day = dayKey(now); } else pz = G.make(which);
      const saved = !fresh && ctx.save.get('play', null);
      const ok = saved && saved.id === which && saved.sig === hashStr(JSON.stringify(pz)) && saved.st;
      S.pz = pz; S.st = ok ? saved.st : G.fresh(pz);
      seconds = ok ? saved.seconds | 0 : 0; hints = ok ? saved.hints | 0 : 0;
      history = []; S.hint = null; S.done = false; S.pops.clear();
      if (G.start) G.start(S);
      kit.note(''); stats(); buttons(); kick();
      if (!help) help = A.ui.howTo(playPane, { key: id, title: 'How to play', steps: G.how });
    }, 30);
  }
  function leave() { persist(); closeReport(); clearTimeout(maker); S.which = null; playPane.hidden = true; mapPane.hidden = false; ls.refresh(); paintDaily(); }
  function snap() { history.push(JSON.stringify(S.st)); if (history.length > 300) history.shift(); }
  function undo() { if (S.done || !history.length || O.undo === false) return; S.st = JSON.parse(history.pop()); changed(true); }
  function changed(noCheck) {
    S.hint = null; kit.note(''); stats(); buttons(); persist(); kick();
    if (!noCheck || true) { if (G.solved(S.pz, S.st)) finish(); }
  }
  function giveHint() {
    if (S.done || !S.pz || O.hints === false) return;
    const h = G.hint(S.pz, S.st);
    if (!h) return;
    S.hint = h; hints++; S.hintT = performance.now();
    kit.note(h.text); ctx.sfx('tick'); persist(); kick();
  }
  function finish() {
    S.done = true; S.doneT = performance.now(); S.hint = null;
    ctx.save.set('play', null); kit.note('');
    const which = S.which, L = S.level;
    let run = 0;
    if (which === 'daily') {
      const days = ctx.save.get('daily', {});
      if (!days[S.pz.day]) days[S.pz.day] = Math.max(1, seconds);
      ctx.save.set('daily', days); run = streak(days, new Date());
    } else ls.complete(L, hints ? 2 : 3);
    kick();
    timer = setTimeout(() => {
      if (!alive || S.which !== which) return;
      ctx.sfx('win'); kit.buttons([]);
      report = A.ui.report(playPane, {
        title: which === 'daily' ? 'Daily solved' : 'Level ' + L + ' solved', sub: fmtTime(seconds) + (hints ? ', with ' + hints + (hints === 1 ? ' hint' : ' hints') : ', no hints'),
        stats: [['Time', fmtTime(seconds)], ['Hints', hints]].concat(which === 'daily' ? [['Day streak', run]] : []),
        buttons: (which !== 'daily' && L < G.count ? [{ label: 'Next level', primary: true, onClick: () => start(L + 1, true) }] : []).concat([{ label: 'Levels', primary: which === 'daily' || L >= G.count, onClick: leave }])
      });
      requestAnimationFrame(() => { if (report && report.el) kit.root.style.bottom = report.el.offsetHeight + 'px'; });
    }, 800);
  }
  const cv = K.canvas(kit.stage, (g, w, h) => { S.w = w; S.h = h; g.clearRect(0, 0, w, h); if (S.pz && S.st) G.draw(g, w, h, S); });
  function frame() {
    raf = 0; cv.redraw();
    const now = performance.now();
    for (const [k, t] of S.pops) if (now - t > 180) S.pops.delete(k);
    if (S.pops.size || (S.done && now - S.doneT < 900) || (S.hint && G.pulse)) kick();
  }
  function kick() { if (!raf && alive) raf = requestAnimationFrame(frame); }
  S.kick = kick; S.snap = snap; S.changed = changed; S.sfx = ctx.sfx;
  S.pop = k => S.pops.set(k, performance.now());
  S.pp = k => { const t = S.pops.get(k); return t ? Math.min(1, (performance.now() - t) / 140) : 1; };
  S.cv = cv; root._S = S;
  const unbind = G.bind ? G.bind(cv, S) : null;
  const unkey = K.keys((k, down) => {
    if (!down || S.which == null || S.done || !S.pz) return;
    if (k === 'z' || k === 'u' || k === 'Backspace') undo();
    else if (k === 'h') giveHint();
    else if (G.key) G.key(k, S);
  });
  return { destroy() { alive = false; persist(); cancelAnimationFrame(raf); clearTimeout(timer); clearTimeout(maker); clearInterval(clock); unkey(); unbind && unbind(); cv.destroy(); help && help.close(); ls.destroy(); root.remove(); } };
}

/* ---------------- play ---------------- */
const SIGN = ['<', '>', '^', 'v'];
const GAME = {
  id: 'futoshiki', title: 'Futoshiki', count: COUNT, per: PER, packs: PACKS,
  how: ['Fill the grid so every row and column holds each digit once.', 'A sign between two squares works like < or >: the pointed end touches the smaller digit.', 'Tap a square, then a digit. Turn on Notes to jot small candidates.'],
  make: makeLevel,
  fresh: pz => ({ v: Array.from(pz.g, Number), m: new Array(pz.n * pz.n).fill(0) }),
  solved: (pz, st) => solvedBy(pz, st.v),
  stats: (pz, st) => [['Filled', st.v.filter(x => x).length + '/' + pz.n * pz.n]],
  start(S) { S.ui = { sel: -1, notes: false }; },
  buttons: numButtons,
  hint(pz, st) {
    const c = ctxOf(pz), sol = logicSolve(pz, 6).v;
    const cand = candFromBoard(pz.n, c.peers, st.v, c.base);
    return hintCand(st, cand, c.peers, c.techs, sol, c.given, (k, cd) => 'Rows, columns and the signs rule out every other digit here, so this square is ' + digits(cd[k])[0] + '.');
  },
  draw(g, w, h, S) {
    const { pz, st, ui } = S, n = pz.n, col = S.col, c = ctxOf(pz);
    numGeo(S, w, h, n, 0);
    const { x0, y0, s } = S.geo, ins = Math.round(s * .1), cs = s - 2 * ins, bad = conflicts(pz, st.v);
    drawSel(g, S, (a, b) => ((a / n) | 0) === ((b / n) | 0) || a % n === b % n, ins);
    g.strokeStyle = col.ink; g.lineWidth = 1.5;
    for (let k = 0; k < n * n; k++) {
      const px = x0 + (k % n) * s + ins, py = y0 + ((k / n) | 0) * s + ins;
      if (c.given[k]) { g.fillStyle = 'rgba(26,26,26,.07)'; g.fillRect(px, py, cs, cs); }
      g.strokeRect(px, py, cs, cs);
    }
    drawNums(g, S, { given: c.given, bad: bad.cells });
    // signs sit in the gaps
    c.q.forEach(([a, b], i) => {
      const ar = (a / n) | 0, ac = a % n, br = (b / n) | 0, bc = b % n;
      const cx = x0 + ((ac + bc) / 2 + .5) * s, cy = y0 + ((ar + br) / 2 + .5) * s, d = s * .12, e = s * .09, dx = bc - ac, dy = br - ar;
      g.strokeStyle = bad.q.has(i) ? col.red : col.ink; g.lineWidth = 3; g.lineJoin = 'round'; g.lineCap = 'round';
      g.beginPath();
      // the open end of the chevron faces the bigger square b
      if (dx) { const t = dx; g.moveTo(cx + t * e, cy - d * 1.5); g.lineTo(cx - t * e, cy); g.lineTo(cx + t * e, cy + d * 1.5); }
      else { const t = dy; g.moveTo(cx - d * 1.5, cy + t * e); g.lineTo(cx, cy - t * e); g.lineTo(cx + d * 1.5, cy + t * e); }
      g.stroke();
    });
    drawSelBox(g, S, ins);
    drawPad(g, S, st);
  },
  bind(cv, S) { return numBind(cv, S, { given: k => ctxOf(S.pz).given[k] > 0, peers: k => ctxOf(S.pz).peers[k] }); },
  key: numKey
};

const SPEC = {
  id: 'futoshiki', title: 'Futoshiki', tagline: 'Fill the grid. Obey the signs.', cat: 'puzzle', kind: 'solo',
  how: 'Fill the grid with 1 to n, once per row and column. The signs between squares say which one is bigger. 120 levels from 4 x 4 to 7 x 7.',
  colors: ['#3b6ea8', '#1b3555'], players: { min: 1, max: 1 }, modes: [],
  cover() {
    const sol = ['2314', '4132', '1423', '3241'], given = { '0,0': 1, '1,2': 1, '3,1': 1, '2,3': 1 };
    // [r, c, 'h'|'v'] sign points at the smaller square, drawn as a chevron opening toward the bigger one
    const sg = [[0, 0, 'h', 1], [0, 2, 'h', -1], [1, 1, 'h', 1], [2, 0, 'h', -1], [2, 2, 'h', 1], [3, 2, 'h', -1], [0, 1, 'v', 1], [1, 3, 'v', -1], [2, 1, 'v', 1], [1, 0, 'v', -1], [2, 3, 'v', 1]];
    const P = 112, O = 40, C = 72;
    let t = '';
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const x = O + 10 + c * P, y = O + 10 + r * P;
      t += `<rect x="${x}" y="${y}" width="${C}" height="${C}" fill="#fff" stroke="#1a1a1a" stroke-width="3"/>`;
      if (given[r + ',' + c] || (r + c) % 3 === 0) t += `<text x="${x + C / 2}" y="${y + 52}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="46" fill="${given[r + ',' + c] ? '#1a1a1a' : '#2a4f7c'}">${sol[r][c]}</text>`;
    }
    for (const [r, c, o, d] of sg) {
      const cx = O + 10 + (o === 'h' ? c * P + C + (P - C) / 2 : c * P + C / 2), cy = O + 10 + (o === 'h' ? r * P + C / 2 : r * P + C + (P - C) / 2);
      const pts = o === 'h' ? `${cx + d * 6},${cy - 15} ${cx - d * 6},${cy} ${cx + d * 6},${cy + 15}` : `${cx - 15},${cy + d * 6} ${cx},${cy - d * 6} ${cx + 15},${cy + d * 6}`;
      t += `<polyline points="${pts}" fill="none" stroke="#1a1a1a" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}</svg>`;
  },
  mount(el, ctx) { return mountShell(el, ctx, GAME); }
};
SPEC.logic = { COUNT, PER, DATA, params, solutions, logicSolve, conflicts, solvedBy, generate, generateLevel, makeLevel, unpack, ctxOf };
if (typeof document !== 'undefined') Arcade.css(shellCss('futoshiki'));
Arcade.register(SPEC);
})();
