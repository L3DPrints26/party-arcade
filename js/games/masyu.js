(function () {
'use strict';
/* ---------------- rules ---------------- */
// Draw one closed loop that visits the middle of squares and never crosses itself. A white circle: the loop goes
// straight through it and turns in the square before or after it (or both). A black circle: the loop turns there and
// goes straight for at least one more square on both sides. A puzzle is { n, c: string, '0' none, '1' white, '2' black }.
// An edge joins two neighboring squares: 0 unknown, 1 line, 2 crossed out.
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

const GEO = {};
function geo(n) {
  if (GEO[n]) return GEO[n];
  const H = n * (n - 1), E = 2 * H, inc = [], ends = new Array(E), nb = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const k = r * n + c;
    inc.push([r ? H + (r - 1) * n + c : -1, r < n - 1 ? H + r * n + c : -1, c ? r * (n - 1) + c - 1 : -1, c < n - 1 ? r * (n - 1) + c : -1]);
    nb.push([r ? k - n : -1, r < n - 1 ? k + n : -1, c ? k - 1 : -1, c < n - 1 ? k + 1 : -1]);
    if (c < n - 1) ends[r * (n - 1) + c] = [k, k + 1];
    if (r < n - 1) ends[H + r * n + c] = [k, k + n];
  }
  return (GEO[n] = { n, H, E, inc, nb, ends });
}
const OPP = [1, 0, 3, 2];
const horiz = d => d >= 2;
function lineDirs(G, s, k) { const o = []; for (let d = 0; d < 4; d++) { const e = G.inc[k][d]; if (e >= 0 && s[e] === 1) o.push(d); } return o; }
const turnsAt = (G, s, k) => { const l = lineDirs(G, s, k); return l.length === 2 && horiz(l[0]) !== horiz(l[1]); };
const straightAt = (G, s, k) => { const l = lineDirs(G, s, k); return l.length === 2 && horiz(l[0]) === horiz(l[1]); };
// is this finished drawing a correct solution? (independent of the deductions)
function valid(pz, s) {
  const n = pz.n, G = geo(n), cir = Array.from(pz.c, Number);
  let cells = 0, start = -1;
  for (let k = 0; k < n * n; k++) { const l = lineDirs(G, s, k).length; if (l !== 0 && l !== 2) return false; if (l) { cells++; if (start < 0) start = k; } }
  if (start < 0) return false;
  // one loop: walk it
  let prev = -1, cur = start, steps = 0;
  do {
    const ns = lineDirs(G, s, cur).map(d => G.nb[cur][d]), next = ns[0] !== prev ? ns[0] : ns[1];
    prev = cur; cur = next; steps++;
    if (steps > cells + 1) return false;
  } while (cur !== start);
  if (steps !== cells) return false;
  for (let k = 0; k < n * n; k++) {
    if (!cir[k]) continue;
    const ds = lineDirs(G, s, k);
    if (ds.length !== 2) return false;
    const a = G.nb[k][ds[0]], b = G.nb[k][ds[1]];
    if (cir[k] === 1) { if (!straightAt(G, s, k)) return false; if (straightAt(G, s, a) && straightAt(G, s, b)) return false; }
    else { if (!turnsAt(G, s, k)) return false; if (!straightAt(G, s, a) || !straightAt(G, s, b)) return false; }
  }
  return true;
}
const BAD = 'bad';
// cells and edges; a deduction is { lvl, text, because: [cells], cells: [cells], set: [[edge, 1|2]] }
function findStep(pz, s, cap) {
  const n = pz.n, G = geo(n), cir = pz.cir || (pz.cir = Array.from(pz.c, Number)), inc = G.inc, nbr = G.nb;
  const avail = e => e >= 0 && s[e] !== 2;
  const cnt = k => { let l = 0, u = 0; for (const e of inc[k]) if (e >= 0) { if (s[e] === 1) l++; else if (s[e] === 0) u++; } return [l, u]; };
  const unkOf = k => inc[k].filter(e => e >= 0 && s[e] === 0);
  // level 1: every square holds zero or two line ends
  for (let k = 0; k < n * n; k++) {
    const [l, u] = cnt(k), on = l > 0 || cir[k] > 0;
    if (l === 2 && u) return { lvl: 1, text: 'This square already has its two lines, so nothing else can touch it.', because: [k], cells: [k], set: unkOf(k).map(e => [e, 2]) };
    if (on && l + u === 2 && u) return { lvl: 1, text: cir[k] ? 'Only two ways out of this circle are left, so the loop uses both.' : 'Only two ways out of this square are left, so the loop uses both.', because: [k], cells: [k], set: unkOf(k).map(e => [e, 1]) };
    if (!on && l === 0 && u === 1) return { lvl: 1, text: 'The loop cannot end here, so this stretch is closed off.', because: [k], cells: [k], set: [[unkOf(k)[0], 2]] };
  }
  if (cap < 2) return null;
  // level 2: circles
  for (let k = 0; k < n * n; k++) {
    const q = cir[k]; if (!q) continue;
    const I = inc[k], [u, d, lf, rt] = I;
    const put = (text, set, extra) => ({ lvl: 2, text, because: [k].concat(extra || []), cells: [k], set });
    if (q === 2) {
      for (const [a, b, name, other] of [[lf, rt, 'left', 'right'], [u, d, 'up', 'down']]) {
        if (!avail(a) && b >= 0 && s[b] === 0) return put('A black circle must turn, and the loop cannot go ' + name + ' from here. So it goes ' + other + '.', [[b, 1]]);
        if (!avail(b) && a >= 0 && s[a] === 0) return put('A black circle must turn, and the loop cannot go ' + other + ' from here. So it goes ' + name + '.', [[a, 1]]);
        if (a >= 0 && b >= 0 && s[a] === 1 && s[b] === 0) return put('A black circle turns, so it cannot go both ' + name + ' and ' + other + '.', [[b, 2]]);
        if (a >= 0 && b >= 0 && s[b] === 1 && s[a] === 0) return put('A black circle turns, so it cannot go both ' + name + ' and ' + other + '.', [[a, 2]]);
      }
      for (let dir = 0; dir < 4; dir++) {
        const e = I[dir]; if (e < 0 || s[e] === 2) continue;
        const N = nbr[k][dir], cont = inc[N][dir], perp = inc[N].filter((x, i) => horiz(i) !== horiz(dir) && x >= 0);
        if (s[e] === 1) {
          if (cont >= 0 && s[cont] === 0) return put('A black circle goes straight for two squares on each side, so the line keeps going here.', [[cont, 1]], [N]);
          const p = perp.filter(x => s[x] === 0); if (p.length) return put('The square next to a black circle has to go straight on, so nothing turns off here.', p.map(x => [x, 2]), [N]);
        } else if (cont < 0 || s[cont] === 2 || cir[N] === 2 || perp.some(x => s[x] === 1)) {
          return put('This line would make the next square turn, but a black circle needs two straight squares on each side.', [[e, 2]], [N]);
        }
      }
    } else {
      const hOK = avail(lf) && avail(rt), vOK = avail(u) && avail(d);
      const unk = x => x >= 0 && s[x] === 0;
      if (!hOK && vOK && [u, d, lf, rt].some(x => unk(x))) { const set = [[u, 1], [d, 1], [lf, 2], [rt, 2]].filter(([x]) => unk(x)); if (set.length) return put('A white circle goes straight, and it cannot run sideways here. So it runs up and down.', set); }
      if (!vOK && hOK && [u, d, lf, rt].some(x => unk(x))) { const set = [[lf, 1], [rt, 1], [u, 2], [d, 2]].filter(([x]) => unk(x)); if (set.length) return put('A white circle goes straight, and it cannot run up or down here. So it runs left and right.', set); }
      if ((lf >= 0 && s[lf] === 1) || (rt >= 0 && s[rt] === 1)) { const set = [[lf, 1], [rt, 1], [u, 2], [d, 2]].filter(([x]) => unk(x)); if (set.length) return put('A white circle goes straight through, so a line on one side means a line on the other.', set); }
      if ((u >= 0 && s[u] === 1) || (d >= 0 && s[d] === 1)) { const set = [[u, 1], [d, 1], [lf, 2], [rt, 2]].filter(([x]) => unk(x)); if (set.length) return put('A white circle goes straight through, so a line on one side means a line on the other.', set); }
      for (const [a, b, dirA, dirB] of [[lf, rt, 2, 3], [u, d, 0, 1]]) {
        if (a >= 0 && b >= 0 && s[a] === 1 && s[b] === 1) {
          const A = nbr[k][dirA], B = nbr[k][dirB], ca = inc[A][dirA], cb = inc[B][dirB];
          if (ca >= 0 && s[ca] === 1 && cb >= 0 && s[cb] === 0) return put('A white circle needs a turn in the square before or after it. One side goes straight, so the other must turn.', [[cb, 2]], [A, B]);
          if (cb >= 0 && s[cb] === 1 && ca >= 0 && s[ca] === 0) return put('A white circle needs a turn in the square before or after it. One side goes straight, so the other must turn.', [[ca, 2]], [A, B]);
        }
      }
    }
  }
  if (cap < 3) return null;
  // level 3: a line that would close the loop too soon
  const par = Array.from({ length: n * n }, (_, i) => i), find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  let lines = 0;
  for (let e = 0; e < G.E; e++) if (s[e] === 1) { const [a, b] = G.ends[e]; par[find(a)] = find(b); lines++; }
  if (lines) {
    const roots = new Set(); for (let k = 0; k < n * n; k++) if (cnt(k)[0]) roots.add(find(k));
    for (let e = 0; e < G.E; e++) {
      if (s[e] !== 0) continue;
      const [a, b] = G.ends[e];
      if (find(a) !== find(b) || !cnt(a)[0] || !cnt(b)[0]) continue;
      const r = find(a);
      let all = roots.size === 1; for (let k = 0; k < n * n && all; k++) if (cir[k] && find(k) !== r) all = false;
      if (!all) return { lvl: 3, text: 'This line would close the loop while other parts and circles are still outside it. So it stays empty.', because: [a, b], cells: [a, b], set: [[e, 2]] };
    }
  }
  return null;
}
function broken(pz, s) {
  const n = pz.n, G = geo(n), cir = pz.cir || (pz.cir = Array.from(pz.c, Number)), inc = G.inc, nbr = G.nb;
  const avail = e => e >= 0 && s[e] !== 2, on = (e) => e >= 0 && s[e] === 1;
  for (let k = 0; k < n * n; k++) {
    let l = 0, u = 0; for (const e of inc[k]) if (e >= 0) { if (s[e] === 1) l++; else if (s[e] === 0) u++; }
    if (l > 2 || ((l || cir[k]) && l + u < 2)) return true;
    const [up, dn, lf, rt] = inc[k];
    if (cir[k] === 2) {
      if (!(avail(lf) || avail(rt)) || !(avail(up) || avail(dn)) || (on(lf) && on(rt)) || (on(up) && on(dn))) return true;
      for (let dir = 0; dir < 4; dir++) if (on(inc[k][dir])) {
        const N = nbr[k][dir], cont = inc[N][dir];
        if (cont < 0 || s[cont] === 2 || cir[N] === 2) return true;
        for (let i = 0; i < 4; i++) if (horiz(i) !== horiz(dir) && on(inc[N][i])) return true;
      }
    } else if (cir[k] === 1) {
      if ((on(lf) || on(rt)) && (on(up) || on(dn))) return true;
      if (!((avail(lf) && avail(rt)) || (avail(up) && avail(dn)))) return true;
      for (const [a, b, da, db] of [[lf, rt, 2, 3], [up, dn, 0, 1]]) if (on(a) && on(b)) { const A = nbr[k][da], B = nbr[k][db]; if (on(inc[A][da]) && on(inc[B][db])) return true; }
    }
  }
  // a closed loop must be the whole drawing
  const par = Array.from({ length: n * n }, (_, i) => i), find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  let closed = -1, lines = 0;
  for (let e = 0; e < G.E; e++) if (s[e] === 1) { const [a, b] = G.ends[e]; const ra = find(a), rb = find(b); if (ra === rb) closed = ra; else par[ra] = rb; lines++; }
  if (closed >= 0) {
    const r = find(closed);
    for (let e = 0; e < G.E; e++) if (s[e] === 1 && find(G.ends[e][0]) !== find(r)) return true;
    for (let k = 0; k < n * n; k++) if (cir[k] && find(k) !== find(r)) return true;
  }
  return false;
}
function propagate(pz, s, cap) {
  for (let guard = 0; guard < 2000; guard++) {
    if (broken(pz, s)) return false;
    const d = findStep(pz, s, cap);
    if (!d) return true;
    for (const [e, v] of d.set) s[e] = v;
  }
  return true;
}
// logic only: the deductions above plus "suppose this edge, and see the rules break"
function logicSolve(pz, cap, s0, onStep) {
  const G = geo(pz.n), s = s0 ? Int8Array.from(s0) : new Int8Array(G.E);
  let score = 0, topL = 1;
  for (let guard = 0; guard < 2000; guard++) {
    if (broken(pz, s)) return { ok: false, s };
    let d = findStep(pz, s, Math.min(cap, 3));
    if (!d && cap >= 4) {
      // unknown edges next to loose ends first, they break fastest
      const order = []; for (let e = 0; e < G.E; e++) if (s[e] === 0) order.push(e);
      for (const e of order) {
        for (const v of [1, 2]) {
          const t = Int8Array.from(s); t[e] = v;
          if (!propagate(pz, t, 3)) { d = { lvl: 4, text: 'Suppose this edge ' + (v === 1 ? 'is a line' : 'is empty') + '. A few steps later the rules break. So it is ' + (v === 1 ? 'empty' : 'a line') + '.', because: [], cells: [], set: [[e, 3 - v]] }; break; }
        }
        if (d) break;
      }
    }
    if (!d) return { ok: false, s, score, top: topL };
    for (const [e, v] of d.set) s[e] = v;
    score += WEIGHT[d.lvl]; topL = Math.max(topL, d.lvl);
    if (onStep) onStep(d);
    let done = true; for (let e = 0; e < s.length; e++) if (s[e] === 0) { done = false; break; }
    if (done) return { ok: valid(pz, s), s, score, top: topL };
  }
  return { ok: false, s };
}
// up to `max` solutions (search with the simple deductions between guesses)
function solutions(pz, max) {
  const G = geo(pz.n), out = [];
  const go = s => {
    if (!propagate(pz, s, 3)) return false;
    let pick = -1;
    for (let k = 0; k < pz.n * pz.n && pick < 0; k++) { const ds = lineDirs(G, s, k); if (ds.length === 1) for (const e of G.inc[k]) if (e >= 0 && s[e] === 0) { pick = e; break; } }
    if (pick < 0) for (let e = 0; e < G.E; e++) if (s[e] === 0) { pick = e; break; }
    if (pick < 0) { if (valid(pz, s)) out.push(Int8Array.from(s)); return out.length >= max; }
    for (const v of [1, 2]) { const t = Int8Array.from(s); t[pick] = v; if (go(t)) return true; }
    return false;
  };
  go(new Int8Array(G.E));
  return out;
}
// a random loop: the edge of a blob of faces (R holds one flag per face of the (n-1) x (n-1) grid)
const atF = (n, R, r, c) => r >= 0 && c >= 0 && r < n - 1 && c < n - 1 && R[r * (n - 1) + c];
function shapeOk(n, R) {
  const F = n - 1, at = (r, c) => atF(n, R, r, c);
  for (let r = 1; r < n - 1; r++) for (let c = 1; c < n - 1; c++) {
    const a = at(r - 1, c - 1), b = at(r - 1, c), cc = at(r, c - 1), d = at(r, c);
    if ((a && d && !b && !cc) || (b && cc && !a && !d)) return false;
  }
  const seen = new Uint8Array((F + 2) * (F + 2)), st = [0]; seen[0] = 1;
  while (st.length) { const p = st.pop(), r = (p / (F + 2)) | 0, c = p % (F + 2); for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = r + dr, b = c + dc; if (a < 0 || b < 0 || a > F + 1 || b > F + 1 || seen[a * (F + 2) + b] || at(a - 1, b - 1)) continue; seen[a * (F + 2) + b] = 1; st.push(a * (F + 2) + b); } }
  for (let r = 0; r < F; r++) for (let c = 0; c < F; c++) if (!R[r * F + c] && !seen[(r + 1) * (F + 2) + c + 1]) return false;
  return true;
}
function loopOf(n, R) {
  const G = geo(n), s = new Int8Array(G.E), at = (r, c) => atF(n, R, r, c);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (c < n - 1 && !!at(r - 1, c) !== !!at(r, c)) s[r * (n - 1) + c] = 1;
    if (r < n - 1 && !!at(r, c - 1) !== !!at(r, c)) s[G.H + r * n + c] = 1;
  }
  return s;
}
function randomFaces(n, rnd, frac, thick) {
  const F = n - 1, R = new Uint8Array(F * F), want = Math.round(F * F * frac);
  R[((rnd() * F) | 0) * F + ((rnd() * F) | 0)] = 1; let count = 1;
  for (let guard = 0; guard < 600 && count < want; guard++) {
    const cand = [], loose = rnd() < thick;
    for (let r = 0; r < F; r++) for (let c = 0; c < F; c++) { if (R[r * F + c]) continue; const m = (atF(n, R, r - 1, c) ? 1 : 0) + (atF(n, R, r + 1, c) ? 1 : 0) + (atF(n, R, r, c - 1) ? 1 : 0) + (atF(n, R, r, c + 1) ? 1 : 0); if (m === 1 || (loose && m > 1)) cand.push(r * F + c); }
    if (!cand.length) break;
    const k = cand[(rnd() * cand.length) | 0];
    R[k] = 1;
    if (shapeOk(n, R)) count++; else R[k] = 0;
  }
  return R;
}
// every circle a loop can carry
function circlesOf(n, loop) {
  const G = geo(n), cir = new Array(n * n).fill(0);
  for (let k = 0; k < n * n; k++) {
    const ds = lineDirs(G, loop, k); if (ds.length !== 2) continue;
    const a = G.nb[k][ds[0]], b = G.nb[k][ds[1]];
    if (straightAt(G, loop, k) && !(straightAt(G, loop, a) && straightAt(G, loop, b))) cir[k] = 1;
    else if (turnsAt(G, loop, k) && straightAt(G, loop, a) && straightAt(G, loop, b)) cir[k] = 2;
  }
  return cir;
}
function generate(seed, par) {
  const rnd = rngFrom(seed), n = par.n, G = geo(n), F = n - 1, t0 = Date.now();
  for (let tries = 0; tries < 30 && Date.now() - t0 < 50000; tries++) {
    let R = randomFaces(n, rnd, par.frac, par.thick), loop = loopOf(n, R), cir = circlesOf(n, loop);
    const score = (loop, cir) => solutions({ n, c: cir.join('') }, 6).length;
    let cnt = score(loop, cir);
    // reshape the blob until the loop and its circles have one answer
    for (let it = 0; it < 160 && cnt > 1 && Date.now() - t0 < 50000; it++) {
      const k = (rnd() * F * F) | 0, R2 = R.slice();
      R2[k] ^= 1;
      if (!R2.some(x => x) || !shapeOk(n, R2)) continue;
      const l2 = loopOf(n, R2), c2 = circlesOf(n, l2), n2 = score(l2, c2);
      let len = 0; for (let e = 0; e < G.E; e++) len += l2[e];
      if (len >= par.minLen && n2 <= cnt) { R = R2; loop = l2; cir = c2; cnt = n2; }
    }
    let len = 0; for (let e = 0; e < G.E; e++) len += loop[e];
    const mk = () => ({ n, c: cir.join('') });
    if (cnt !== 1 || len < par.minLen || cir.filter(x => x).length < par.minCircles) continue;
    if (!logicSolve(mk(), par.cap).ok) continue;
    let left = cir.filter(x => x).length;
    const keepMin = Math.round(left * par.keep);
    for (const k of shuffle(cir.map((x, i) => x ? i : -1).filter(i => i >= 0), rnd)) {
      if (left <= keepMin) break;
      const was = cir[k]; cir[k] = 0;
      if (solutions(mk(), 2).length === 1 && logicSolve(mk(), par.cap).ok) left--; else cir[k] = was;
    }
    const pz = mk(), lg = logicSolve(pz, par.cap);
    if (lg.ok && lg.s.every((v, e) => (v === 1) === (loop[e] === 1)) && lg.top >= par.minTop) return { pz, score: lg.score, top: lg.top, left };
  }
  return null;
}

/* ---------------- levels ---------------- */
const PER = 20, PACKS = ['5 x 5', '6 x 6', '7 x 7', '8 x 8', '8 x 8 tricky'];
const PARAMS = [
  { n: 5, frac: .62, thick: .05, minLen: 12, minCircles: 4, keep: .5, cap: 2, minTop: 1 },
  { n: 6, frac: .6, thick: .05, minLen: 16, minCircles: 5, keep: .4, cap: 3, minTop: 1 },
  { n: 7, frac: .6, thick: .05, minLen: 22, minCircles: 7, keep: .1, cap: 3, minTop: 1 },
  { n: 8, frac: .6, thick: .05, minLen: 28, minCircles: 8, keep: .1, cap: 4, minTop: 2 },
  { n: 8, frac: .6, thick: .05, minLen: 32, minCircles: 9, keep: .1, cap: 4, minTop: 3 },
  { n: 8, frac: .6, thick: .05, minLen: 34, minCircles: 10, keep: .1, cap: 4, minTop: 3 }
];
const params = level => PARAMS[Math.floor((level - 1) / PER)];
const generateLevel = (level, salt) => { const r = generate(level * 3581 + 17 + (salt | 0) * 90001, params(level)); return { n: r.pz.n, c: r.pz.c, t: r.score }; };
const unpack = d => ({ n: d.n, c: d.c, tier: d.t });
const DATA = [{"n":5,"c":"0100001101001000110000000","t":42},{"n":5,"c":"0000001011011100000000010","t":45},{"n":5,"c":"0001000000101010011000000","t":45},{"n":5,"c":"2000200000011001011000000","t":46},{"n":5,"c":"0102001000010000110100000","t":46},{"n":5,"c":"0000001020010000100000010","t":47},{"n":5,"c":"0000002010000100001001000","t":47},{"n":5,"c":"0000011000000010002120002","t":48},{"n":5,"c":"0010001200000101000001000","t":49},{"n":5,"c":"2001000021010110000020000","t":49},{"n":5,"c":"0002000000100001111000000","t":49},{"n":5,"c":"0001220001000100010000100","t":49},{"n":5,"c":"0001010100001202000000000","t":50},{"n":5,"c":"2020000000001011000100010","t":52},{"n":5,"c":"0020000000101100000001010","t":52},{"n":5,"c":"0010002000010001010021002","t":52},{"n":5,"c":"0000001200011000000001020","t":52},{"n":5,"c":"0000001000000010202021010","t":52},{"n":5,"c":"0201000000000020000102012","t":55},{"n":5,"c":"0000020100100001002000000","t":58},{"n":6,"c":"010100000100000000100101010000002000","t":70},{"n":6,"c":"000010020000002000010011001000000000","t":72},{"n":6,"c":"010010000010000010001000111000000020","t":75},{"n":6,"c":"000000111010100200010000010010000000","t":75},{"n":6,"c":"000000001100100002000010002010001000","t":75},{"n":6,"c":"010020011000000000200010000010000110","t":76},{"n":6,"c":"000000000110101000001020001000000100","t":76},{"n":6,"c":"000010101000000020011000000001020000","t":79},{"n":6,"c":"200100002000000000010002000000011000","t":79},{"n":6,"c":"000002201000000100100001012100000000","t":80},{"n":6,"c":"010000020000000001100010000001002000","t":81},{"n":6,"c":"000000201010000001100200000000000010","t":81},{"n":6,"c":"000000101010000200011000000200200000","t":81},{"n":6,"c":"000000000011111100000010100000000100","t":82},{"n":6,"c":"000000020100000000000001000101020000","t":82},{"n":6,"c":"201000000110001000000000000010020200","t":84},{"n":6,"c":"000000000000011110010011000100000000","t":84},{"n":6,"c":"000100000001000020100001001000001000","t":84},{"n":6,"c":"000010000000001100001100001000010100","t":87},{"n":6,"c":"000000011000000001200201000000201000","t":93},{"n":7,"c":"0100100000000001110010001100000011101000000100000","t":98},{"n":7,"c":"0100020000000010110000000110200010000001000001010","t":101},{"n":7,"c":"0101200000000100110001000000110001000011110000000","t":101},{"n":7,"c":"0200010000101000000001001010011000110000000000110","t":102},{"n":7,"c":"0000000011011000000100011001110100000000002000010","t":102},{"n":7,"c":"0010010001100000110000001101010010000000010101000","t":107},{"n":7,"c":"0000102010000000002001010010000000020201000000002","t":108},{"n":7,"c":"2010000000010000011000110110000001010000100100110","t":108},{"n":7,"c":"2000010001121010000000001200000110110101000000000","t":109},{"n":7,"c":"0001000011000120000000000011001100001000000020100","t":110},{"n":7,"c":"0000000000100110000210020000101100000011010000000","t":112},{"n":7,"c":"0100020010000002010000000110010000000000100100110","t":114},{"n":7,"c":"0001000010020000100002010000000000001000200110000","t":115},{"n":7,"c":"0000000011000000011110001010100200000011000000000","t":115},{"n":7,"c":"0000010101001000000000010110000010011001000001100","t":116},{"n":7,"c":"0001000000100010000010101020000000210001100001000","t":116},{"n":7,"c":"0010000001010000110010001101101000000010000000010","t":117},{"n":7,"c":"0021002100000001002000010000001020010000000001010","t":118},{"n":7,"c":"0000000001011012000010000200101000000000010001000","t":119},{"n":7,"c":"0000010010001020000000002010000001000201100000000","t":119},{"n":8,"c":"0100000000000020100110010000000001010100000000100020010000001100","t":166},{"n":8,"c":"0100010001010000000010100011000200000000100120201000000000010000","t":169},{"n":8,"c":"0000000001010100010001010100010001100000000001000100011101100000","t":174},{"n":8,"c":"0000020001010001100100000000000001011100001000010100000100021000","t":177},{"n":8,"c":"0001100000000000202110020000001000000010100000101101101000000000","t":177},{"n":8,"c":"0100000200011100000110011000000010020010000010000100000000001000","t":178},{"n":8,"c":"0000000001201000010000010000100120000000000102001000000000010020","t":179},{"n":8,"c":"0000200001100110011000000010011001000010010000000000100201020000","t":183},{"n":8,"c":"0000020001010001011100000000200100000000001100000000020100100000","t":189},{"n":8,"c":"2000000200000000001110000000101001000000112000010000100000000010","t":189},{"n":8,"c":"0100002000011000000000001010000000101110000001101010000101000000","t":192},{"n":8,"c":"2010000000000001010101000010000001000001000101000111000100001200","t":192},{"n":8,"c":"0010000000010000010100110101000000000010111010020000000000001000","t":192},{"n":8,"c":"0000001011000010001110100000001010001000000100100020011000000000","t":196},{"n":8,"c":"0020001001000000000010102000110000001010010200000010000000000020","t":196},{"n":8,"c":"0000001000000010100101101010000000110000000000200100001000010010","t":199},{"n":8,"c":"2000100000000200010100000020000200010000010000000000110101100000","t":200},{"n":8,"c":"0120000000000010010001000001000101010100000100010001020000100000","t":201},{"n":8,"c":"0100000000000100000101001001010010010010000001100011000001000100","t":201},{"n":8,"c":"0001000010100010000001100000020000111000010000000010010020000100","t":211},{"n":8,"c":"0000000001100110001000100100000020010111000100001010000000010100","t":151},{"n":8,"c":"0100011001000000000200000000200110000010000011011110000000000000","t":163},{"n":8,"c":"0100010001000000011001100000010001100110010000100110001000010000","t":168},{"n":8,"c":"0000000001011011000100000000000010001101000110000200100000000010","t":171},{"n":8,"c":"0020000001020010100002000000000101100000000001001000110000010000","t":171},{"n":8,"c":"0000201011010010000000000000110000101100000000001110001000002010","t":182},{"n":8,"c":"0100000010011100011000010000000000000010011001000010111100000000","t":182},{"n":8,"c":"0000001000110000001100100010011001100000000000100101000101001000","t":183},{"n":8,"c":"0002000000100111101000001000100100100000010000000001001000100010","t":188},{"n":8,"c":"2000000000110001001000100000000000110002001001000001011001000000","t":189},{"n":8,"c":"0000100001000000011010020011000000010000010000010110010001000002","t":189},{"n":8,"c":"0000010001101001000021000000020010100100100010020000000100200000","t":190},{"n":8,"c":"0100010001000000000100100101001001010010011001000000001000101000","t":190},{"n":8,"c":"0010000001000010000111001000000200100000010020000000010001200100","t":195},{"n":8,"c":"0000011001100000000101100100000020020000000010102000100000000020","t":197},{"n":8,"c":"0100000000101000001010000010101000100010001000000000200100001000","t":200},{"n":8,"c":"0000001020000010000100101001101000000000000001001011000200000000","t":202},{"n":8,"c":"0100100000000110012000000000011001010000020001000000110002000002","t":210},{"n":8,"c":"0000100000000001002000000021110000000000012001000011000001000000","t":211},{"n":8,"c":"0000000000000110110020000000011020002000010000000100000100000010","t":225}];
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
const solutionOf = pz => { const r = logicSolve(pz, 4); return r.s; };
const GAME = {
  id: 'masyu', title: 'Masyu', count: COUNT, per: PER, packs: PACKS,
  how: ['Draw one loop through the squares. It never crosses or branches.', 'White circle: the loop goes straight through, and turns just before or after it. Black circle: the loop turns on it, then goes straight on both sides.', 'Drag from square to square to draw. Tap between two squares to mark an X.'],
  make: makeLevel,
  fresh: pz => ({ e: Array.from(new Int8Array(geo(pz.n).E)) }),
  solved: (pz, st) => valid(pz, st.e),
  stats: (pz, st) => [['Lines', st.e.filter(x => x === 1).length]],
  start(S) { S.ui = { drag: null, hi: null }; },
  hint(pz, st) {
    const G = geo(pz.n), sol = solutionOf(pz);
    const wrong = st.e.findIndex((x, e) => x && x !== sol[e]);
    if (wrong >= 0) return { text: st.e[wrong] === 1 ? 'This line is not part of the loop. Undo it or drag over it to erase.' : 'This X is wrong. The loop passes here.', cells: [], edges: [wrong], because: [] };
    const s = Int8Array.from(st.e), cl = pz.cir || (pz.cir = Array.from(pz.c, Number));
    let d = findStep(pz, s, 3);
    if (!d) {
      outer: for (let e = 0; e < G.E; e++) if (s[e] === 0) for (const v of [1, 2]) { const t = Int8Array.from(s); t[e] = v; if (!propagate(pz, t, 3)) { d = { text: 'Suppose this edge ' + (v === 1 ? 'is a line' : 'is empty') + '. A few steps later the rules break. So it is ' + (v === 1 ? 'empty' : 'a line') + '.', because: [], cells: [], set: [[e, 3 - v]] }; break outer; } }
    }
    if (!d) { const e = st.e.findIndex(x => !x); return e < 0 ? null : { text: 'Try ' + (sol[e] === 1 ? 'a line' : 'an X') + ' here.', cells: [], edges: [e], because: [] }; }
    return { text: d.text, cells: [], edges: d.set.map(x => x[0]), mark: d.set[0][1], because: d.because };
  },
  draw(g, w, h, S) {
    const { pz, st } = S, n = pz.n, col = S.col, G = geo(n), cir = Array.from(pz.c, Number), now = performance.now();
    const s = Math.floor(Math.min((w - 10) / n, (h - 10) / n, 58)), size = s * n, x0 = Math.round((w - size) / 2), y0 = Math.round((h - size) / 2);
    S.geo = { x0, y0, s, size, n };
    const cx = k => x0 + (k % n + .5) * s, cy = k => y0 + (((k / n) | 0) + .5) * s;
    g.fillStyle = '#fff'; g.fillRect(x0, y0, size, size);
    g.fillStyle = 'rgba(26,26,26,.16)';
    for (let i = 1; i < n; i++) { g.fillRect(x0 + i * s, y0, 1, size); g.fillRect(x0, y0 + i * s, size, 1); }
    g.strokeStyle = col.ink; g.lineWidth = 2.5; g.strokeRect(x0, y0, size, size);
    const hs = S.hint ? new Set(S.hint.because) : new Set();
    // squares with a bad degree
    const deg = new Array(n * n).fill(0);
    for (let e = 0; e < G.E; e++) if (st.e[e] === 1) { deg[G.ends[e][0]]++; deg[G.ends[e][1]]++; }
    for (let k = 0; k < n * n; k++) {
      if (hs.has(k)) { g.fillStyle = 'rgba(227,178,60,.35)'; g.fillRect(x0 + (k % n) * s + 1, y0 + ((k / n) | 0) * s + 1, s - 1, s - 1); }
      if (deg[k] > 2) { g.fillStyle = 'rgba(196,80,62,.22)'; g.fillRect(x0 + (k % n) * s + 1, y0 + ((k / n) | 0) * s + 1, s - 1, s - 1); }
      if (!cir[k]) { g.fillStyle = 'rgba(26,26,26,.22)'; g.beginPath(); g.arc(cx(k), cy(k), 1.6, 0, 7); g.fill(); }
    }
    // lines
    const done = S.done, p = done ? Math.min(1, (now - S.doneT) / 600) : 0;
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (let e = 0; e < G.E; e++) {
      const [a, b] = G.ends[e];
      if (st.e[e] === 1) {
        g.strokeStyle = deg[a] > 2 || deg[b] > 2 ? col.red : done ? '#2a4f7c' : col.ink; g.lineWidth = Math.max(3, s * .13);
        g.beginPath(); g.moveTo(cx(a), cy(a)); g.lineTo(cx(b), cy(b)); g.stroke();
      } else if (st.e[e] === 2) {
        const mx = (cx(a) + cx(b)) / 2, my = (cy(a) + cy(b)) / 2, q = s * .09;
        g.strokeStyle = 'rgba(26,26,26,.5)'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(mx - q, my - q); g.lineTo(mx + q, my + q); g.moveTo(mx + q, my - q); g.lineTo(mx - q, my + q); g.stroke();
      }
    }
    // circles sit on top
    for (let k = 0; k < n * n; k++) {
      if (!cir[k]) continue;
      g.beginPath(); g.arc(cx(k), cy(k), s * .27, 0, 7);
      g.fillStyle = cir[k] === 2 ? col.ink : '#fff'; g.fill(); g.strokeStyle = col.ink; g.lineWidth = 2.2; g.stroke();
    }
    if (S.hint) for (const e of S.hint.edges || []) {
      const [a, b] = G.ends[e];
      g.lineWidth = Math.max(8, s * .26); g.strokeStyle = 'rgba(227,178,60,.55)'; g.beginPath(); g.moveTo(cx(a), cy(a)); g.lineTo(cx(b), cy(b)); g.stroke();
      const mx = (cx(a) + cx(b)) / 2, my = (cy(a) + cy(b)) / 2;
      g.strokeStyle = col.ink; g.fillStyle = col.ink;
      if (S.hint.mark === 2 || (S.hint.mark == null && st.e[e] === 1)) { const q = s * .12; g.lineWidth = 3; g.beginPath(); g.moveTo(mx - q, my - q); g.lineTo(mx + q, my + q); g.moveTo(mx + q, my - q); g.lineTo(mx - q, my + q); g.stroke(); }
      else { g.lineWidth = Math.max(3, s * .13); g.beginPath(); g.moveTo(cx(a), cy(a)); g.lineTo(cx(b), cy(b)); g.stroke(); }
    }
    if (done && p < 1) S.kick();
  },
  bind(cv, S) {
    const where = e => {
      const q = cv.point(e), { x0, y0, s } = S.geo, n = S.pz.n, fx = (q.x - x0) / s, fy = (q.y - y0) / s;
      if (fx < 0 || fy < 0 || fx >= n || fy >= n) return null;
      const c = Math.floor(fx), r = Math.floor(fy), k = r * n + c, G = geo(n);
      // the edge midpoint nearest the press, if the press is close to one
      let edge = -1, best = .34;
      for (let d = 0; d < 4; d++) {
        const ed = G.inc[k][d]; if (ed < 0) continue;
        const [a, b] = G.ends[ed], mx = ((a % n) + (b % n)) / 2 + .5, my = (((a / n) | 0) + ((b / n) | 0)) / 2 + .5, dist = Math.hypot(fx - mx, fy - my);
        if (dist < best) { best = dist; edge = ed; }
      }
      return { k, edge };
    };
    const joinEdge = (G, a, b) => G.inc[a].find((e, d) => e >= 0 && G.nb[a][d] === b);
    const down = e => {
      if (S.done || !S.pz) return;
      const w = where(e); if (!w) return;
      e.preventDefault(); cv.el.setPointerCapture(e.pointerId);
      S.ui.drag = { id: e.pointerId, last: w.k, edge: w.edge, mode: 0, moved: false, snapped: false };
    };
    const move = ev => {
      const d = S.ui.drag; if (!d || ev.pointerId !== d.id) return;
      const w = where(ev); if (!w || w.k === d.last) return;
      const n = S.pz.n, G = geo(n);
      // step through any squares skipped by a fast drag along a row or column
      let from = d.last; const to = w.k, fr = (from / n) | 0, fc = from % n, tr = (to / n) | 0, tc = to % n;
      if (fr !== tr && fc !== tc) { d.last = to; return; }
      const stepK = fr === tr ? (tc > fc ? 1 : -1) : (tr > fr ? n : -n);
      while (from !== to) {
        const nx = from + stepK, ed = joinEdge(G, from, nx);
        if (ed != null) {
          if (!d.snapped) { S.snap(); d.snapped = true; S.hint = null; }
          if (!d.mode) d.mode = S.st.e[ed] === 1 ? 2 : 1;
          const want = d.mode === 1 ? 1 : 0;
          if (S.st.e[ed] !== want) { S.st.e[ed] = want; S.pop(ed); S.sfx(want ? 'place' : 'tick'); }
        }
        from = nx;
      }
      d.last = to; d.moved = true; S.kick();
    };
    const up = ev => {
      const d = S.ui.drag; if (!d || ev.pointerId !== d.id) return;
      S.ui.drag = null;
      if (!d.moved && d.edge >= 0 && !d.snapped) { S.snap(); S.st.e[d.edge] = (S.st.e[d.edge] + 1) % 3; S.pop(d.edge); S.sfx('tick'); d.snapped = true; }
      if (d.snapped) S.changed();
    };
    cv.el.addEventListener('pointerdown', down); cv.el.addEventListener('pointermove', move); cv.el.addEventListener('pointerup', up); cv.el.addEventListener('pointercancel', up);
    return () => { cv.el.removeEventListener('pointerdown', down); cv.el.removeEventListener('pointermove', move); cv.el.removeEventListener('pointerup', up); cv.el.removeEventListener('pointercancel', up); };
  },
  key() {}
};

const SPEC = {
  id: 'masyu', title: 'Masyu', tagline: 'One loop through every pearl', cat: 'puzzle', kind: 'solo',
  how: 'Draw a single loop. It turns on black circles and runs straight through white ones. 120 levels from 5 x 5 to 8 x 8.',
  colors: ['#76589e', '#352448'], players: { min: 1, max: 1 }, modes: [],
  cover() {
    const P = 76, O = 66;
    // a loop through a 5 x 5 board
    const path = [[0, 1], [0, 3], [2, 3], [2, 4], [4, 4], [4, 1], [3, 1], [3, 0], [1, 0], [1, 1], [0, 1]];
    const P2 = path.map(([r, c]) => `${O + c * P + P / 2},${O + r * P + P / 2}`).join(' ');
    let t = '';
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) t += `<rect x="${O + c * P}" y="${O + r * P}" width="${P}" height="${P}" fill="#fff" stroke="#d9d4c8" stroke-width="1.5"/>`;
    t += `<polyline points="${P2}" fill="none" stroke="#1a1a1a" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"/>`;
    const circ = (r, c, black) => `<circle cx="${O + c * P + P / 2}" cy="${O + r * P + P / 2}" r="21" fill="${black ? '#1a1a1a' : '#fff'}" stroke="#1a1a1a" stroke-width="4"/>`;
    t += circ(0, 3, 1) + circ(4, 4, 1) + circ(0, 2, 0) + circ(4, 2, 0) + circ(2, 0, 0) + circ(3, 4, 0);
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}<rect x="66" y="66" width="380" height="380" fill="none" stroke="#1a1a1a" stroke-width="5"/></svg>`;
  },
  mount(el, ctx) { return mountShell(el, ctx, GAME); }
};
SPEC.logic = { COUNT, PER, DATA, params, solutions, logicSolve, valid, generate, generateLevel, makeLevel, unpack, geo, findStep, broken, propagate, lineDirs };
if (typeof document !== 'undefined') Arcade.css(shellCss('masyu'));
Arcade.register(SPEC);
})();
