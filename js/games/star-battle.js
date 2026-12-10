(function () {
'use strict';
/* ---------------- rules ---------------- */
// Put stars in the grid so every row, every column and every colored region holds exactly k stars (1 or 2).
// Stars never touch, not even at a corner. A puzzle is { n, k, r: string, one letter per square naming its region }.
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

const nb4 = (n, k) => { const r = (k / n) | 0, c = k % n, o = []; if (r) o.push(k - n); if (r < n - 1) o.push(k + n); if (c) o.push(k - 1); if (c < n - 1) o.push(k + 1); return o; };
const nb8 = (n, k) => { const r = (k / n) | 0, c = k % n, o = []; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if ((dr || dc) && r + dr >= 0 && r + dr < n && c + dc >= 0 && c + dc < n) o.push((r + dr) * n + c + dc); } return o; };
const regOf = pz => Array.from(pz.r, ch => ch.charCodeAt(0) - 97);
const CACHE = new Map();
function ctxOf(pz) {
  const key = pz.n + ',' + pz.k + pz.r;
  let c = CACHE.get(key);
  if (c) return c;
  const n = pz.n, reg = regOf(pz), units = [], nbr = [];
  for (let i = 0; i < n; i++) units.push({ kind: 'row', name: 'row ' + (i + 1), cells: Array.from({ length: n }, (_, j) => i * n + j) });
  for (let i = 0; i < n; i++) units.push({ kind: 'column', name: 'column ' + (i + 1), cells: Array.from({ length: n }, (_, j) => j * n + i) });
  for (let g = 0; g < n; g++) units.push({ kind: 'region', name: 'this color', cells: reg.map((x, k) => x === g ? k : -1).filter(k => k >= 0) });
  for (let k = 0; k < n * n; k++) nbr.push(nb8(n, k));
  c = { n, k: pz.k, reg, units, nbr, rows: units.slice(0, n), cols: units.slice(n, 2 * n), regs: units.slice(2 * n) };
  CACHE.set(key, c); return c;
}
const stat = (u, s) => { let st = 0, un = []; for (const x of u.cells) { if (s[x] === 2) st++; else if (s[x] === 0) un.push(x); } return { st, un }; };
function settleStars(c, s) {
  for (let k = 0; k < s.length; k++) if (s[k] === 2) for (const j of c.nbr[k]) { if (s[j] === 2) return false; s[j] = 1; }
  return true;
}
function bad(c, s) {
  for (let k = 0; k < s.length; k++) if (s[k] === 2) for (const j of c.nbr[k]) if (s[j] === 2) return true;
  for (const u of c.units) { const { st, un } = stat(u, s); if (st > c.k || st + un.length < c.k) return true; }
  return false;
}
function subsets(arr, size, fn) {
  const pick = [];
  const go = from => {
    if (pick.length === size) return fn(pick);
    for (let i = from; i < arr.length; i++) { pick.push(arr[i]); const r = go(i + 1); pick.pop(); if (r) return r; }
    return null;
  };
  return go(0);
}
// one deduction with no guessing: levels 1 to 4
function counting(c, s, cap) {
  const { n, k } = c;
  for (const u of c.units) {
    const { st, un } = stat(u, s), need = k - st;
    if (need === 0 && un.length) return { lvl: 1, text: 'This ' + u.kind + ' already has its ' + (k === 1 ? 'star' : k + ' stars') + ', so the other squares in it are empty.', because: u.cells.filter(x => s[x] === 2), cells: un, set: un.map(x => [x, 1]) };
    if (need > 0 && un.length === need) return { lvl: 1, text: u.kind === 'region' ? 'This color has only ' + (need === 1 ? 'one square' : need + ' squares') + ' left, and it needs ' + (need === 1 ? 'a star' : need + ' stars') + '.' : 'Only ' + (need === 1 ? 'one square' : need + ' squares') + ' left in this ' + u.kind + ', and it needs ' + (need === 1 ? 'a star' : need + ' stars') + '.', because: [], cells: un, set: un.map(x => [x, 2]) };
  }
  const info = c.units.map(u => { const { st, un } = stat(u, s); return { u, need: k - st, un }; });
  const regs = info.slice(2 * n).filter(x => x.need > 0), rows = info.slice(0, n).filter(x => x.need > 0), cols = info.slice(n, 2 * n).filter(x => x.need > 0);
  const pairs = [[regs, info.slice(0, n), 'color', 'row'], [regs, info.slice(n, 2 * n), 'color', 'column'], [rows, info.slice(2 * n), 'row', 'color'], [cols, info.slice(2 * n), 'column', 'color']];
  for (let m = 1; m <= 3; m++) {
    const lvl = m + 1;
    if (lvl > cap) break;
    for (const [from, to, fn, tn] of pairs) {
      if (from.length <= m) continue;
      const found = subsets(from, m, pick => {
        const inside = new Set(); for (const g of pick) for (const x of g.un) inside.add(x);
        const T = to.filter(t => t.un.some(x => inside.has(x)));
        const needS = pick.reduce((a, g) => a + g.need, 0), needT = T.reduce((a, t) => a + t.need, 0);
        if (needT !== needS || T.length > needS) return null;
        const remove = []; for (const t of T) for (const x of t.un) if (!inside.has(x)) remove.push(x);
        if (!remove.length) return null;
        const text = m === 1 ? 'The stars of this ' + fn + ' all sit in ' + (T.length === 1 ? 'one ' + tn : T.length + ' ' + tn + 's') + ' that it fills, so the rest of ' + (T.length === 1 ? 'that ' + tn : 'those ' + tn + 's') + ' is empty.'
          : 'These ' + m + ' ' + fn + 's hold all the stars of ' + (T.length === 1 ? 'one ' + tn : T.length + ' ' + tn + 's') + ', so the other squares there are empty.';
        return { lvl, text, because: [...inside], cells: [...new Set(remove)], set: [...new Set(remove)].map(x => [x, 1]) };
      });
      if (found) return found;
    }
  }
  return null;
}
function prop(c, s, cap) {
  for (let guard = 0; guard < 400; guard++) {
    if (!settleStars(c, s) || bad(c, s)) return false;
    const d = counting(c, s, cap);
    if (!d) return true;
    for (const [x, v] of d.set) s[x] = v;
  }
  return true;
}
function findStep(pz, s, cap) {
  const c = ctxOf(pz), n = c.n;
  const t = Int8Array.from(s); settleStars(c, t);
  const d = counting(c, t, Math.min(cap, 4));
  if (d) return d;
  if (cap < 5) return null;
  // trial: place a star (or leave it empty) and follow the simple steps until something breaks
  for (const [lvl, tc] of [[5, 1], [6, 3]]) {
    if (lvl > cap) break;
    for (let x = 0; x < n * n; x++) {
      if (t[x] !== 0) continue;
      for (const v of [2, 1]) {
        const u = Int8Array.from(t); u[x] = v;
        if (!prop(c, u, tc)) return { lvl, text: 'Put a star here and the rules break a few steps later. So this square is ' + (v === 2 ? 'empty' : 'a star') + '.', because: [], cells: [x], set: [[x, 3 - v]] };
      }
    }
  }
  return null;
}
function logicSolve(pz, cap, s0, onStep) {
  const c = ctxOf(pz), s = s0 ? Int8Array.from(s0) : new Int8Array(c.n * c.n);
  let score = 0, topL = 1;
  for (let guard = 0; guard < 500; guard++) {
    if (!settleStars(c, s) || bad(c, s)) return { ok: false, s };
    if (s.every(x => x)) return { ok: true, s, score, top: topL };
    const d = findStep(pz, s, cap || 6);
    if (!d) return { ok: false, s, score, top: topL };
    for (const [x, v] of d.set) s[x] = v;
    score += WEIGHT[Math.min(7, d.lvl)]; topL = Math.max(topL, d.lvl);
    if (onStep) onStep(d);
  }
  return { ok: false, s };
}
// row by row search, up to `max` solutions (each a sorted list of star squares)
function solutions(pz, max) {
  const n = pz.n, k = pz.k, reg = regOf(pz), out = [];
  const colN = new Array(n).fill(0), regN = new Array(n).fill(0), pick = [];
  const rowSets = [];
  const gen = (from, left, cur, res) => { if (!left) { res.push(cur.slice()); return; } for (let c = from; c < n; c++) { cur.push(c); gen(c + 2, left - 1, cur, res); cur.pop(); } };
  gen(0, k, [], rowSets);
  const go = (r, prev) => {
    if (r === n) { out.push(pick.slice()); return out.length >= max; }
    for (const cs of rowSets) {
      let ok = true;
      for (const c of cs) { if (colN[c] >= k || regN[reg[r * n + c]] >= k) { ok = false; break; } for (const p of prev) if (Math.abs(p - c) < 2) { ok = false; break; } if (!ok) break; }
      if (ok) { const seenR = {}; for (const c of cs) { const g = reg[r * n + c]; seenR[g] = (seenR[g] || 0) + 1; if (regN[g] + seenR[g] > k) ok = false; } }
      if (!ok) continue;
      for (const c of cs) { colN[c]++; regN[reg[r * n + c]]++; pick.push(r * n + c); }
      // columns that can no longer reach k stars
      let feas = true; for (let c = 0; c < n && feas; c++) if (colN[c] + (n - 1 - r) < k) feas = false;
      if (feas && go(r + 1, cs)) return true;
      for (const c of cs) { colN[c]--; regN[reg[r * n + c]]--; pick.pop(); }
    }
    return false;
  };
  go(0, []);
  return out;
}
function conflicts(pz, s) {
  const c = ctxOf(pz), bad = new Set();
  for (let x = 0; x < s.length; x++) if (s[x] === 2) for (const j of c.nbr[x]) if (s[j] === 2) { bad.add(x); bad.add(j); }
  for (const u of c.units) { const st = u.cells.filter(x => s[x] === 2); if (st.length > c.k) st.forEach(x => bad.add(x)); }
  return bad;
}
function solvedBy(pz, s) {
  const c = ctxOf(pz);
  return !conflicts(pz, s).size && c.units.every(u => u.cells.filter(x => s[x] === 2).length === c.k);
}
function connectedWithout(n, reg, x) {
  const g = reg[x]; let first = -1, total = 0;
  for (let i = 0; i < n * n; i++) if (i !== x && reg[i] === g) { total++; first = i; }
  if (!total) return false;
  const seen = new Set([first]), st = [first];
  while (st.length) for (const j of nb4(n, st.pop())) if (j !== x && reg[j] === g && !seen.has(j)) { seen.add(j); st.push(j); }
  return seen.size === total;
}
// stars first, then colors grown around them so each color holds exactly k of them
function randomStars(n, k, rnd) {
  const cols = new Array(n).fill(0), pick = [];
  const go = (r, prev) => {
    if (r === n) return true;
    const sets = []; const gen = (from, left, cur) => { if (!left) { sets.push(cur.slice()); return; } for (let c = from; c < n; c++) { cur.push(c); gen(c + 2, left - 1, cur); cur.pop(); } }; gen(0, k, []);
    for (const cs of shuffle(sets, rnd)) {
      if (cs.some(c => cols[c] >= k || prev.some(p => Math.abs(p - c) < 2))) continue;
      cs.forEach(c => { cols[c]++; pick.push(r * n + c); });
      if (go(r + 1, cs)) return true;
      cs.forEach(c => { cols[c]--; pick.pop(); });
    }
    return false;
  };
  return go(0, []) ? pick.slice() : null;
}
function randomRegions(n, k, rnd) {
  const stars = randomStars(n, k, rnd);
  if (!stars) return null;
  const reg = new Array(n * n).fill(-1), left = shuffle(stars.slice(), rnd), isStar = new Set(stars);
  const groups = [];
  while (left.length) {
    const a = left.pop(), grp = [a];
    while (grp.length < k) {
      let best = -1, bd = 1e9;
      left.forEach((x, i) => { const d = Math.abs(((x / n) | 0) - ((a / n) | 0)) + Math.abs(x % n - a % n) + rnd() * 1.5; if (d < bd) { bd = d; best = i; } });
      grp.push(left.splice(best, 1)[0]);
    }
    groups.push(grp);
  }
  groups.forEach((grp, g) => grp.forEach(x => { reg[x] = g; }));
  // join each group's stars with a path
  for (let g = 0; g < n; g++) {
    const comp = [groups[g][0]];
    for (let i = 1; i < groups[g].length; i++) {
      const prev = new Map(comp.map(x => [x, -1])), q = comp.slice(), target = groups[g][i];
      let hit = -1;
      for (let h = 0; h < q.length && hit < 0; h++) for (const j of shuffle(nb4(n, q[h]), rnd)) {
        if (prev.has(j)) continue;
        if (j === target) { prev.set(j, q[h]); hit = j; break; }
        if (reg[j] < 0) { prev.set(j, q[h]); q.push(j); }
      }
      if (hit < 0) return null;
      for (let x = hit; x >= 0 && !comp.includes(x); x = prev.get(x)) { reg[x] = g; comp.push(x); }
    }
  }
  const w = Array.from({ length: n }, () => .2 + rnd());
  for (let rest = reg.filter(v => v < 0).length; rest > 0; rest--) {
    const edge = []; let tot = 0;
    for (let x = 0; x < n * n; x++) if (reg[x] < 0) for (const j of nb4(n, x)) if (reg[j] >= 0) { edge.push([x, reg[j]]); tot += w[reg[j]]; }
    if (!edge.length) return null;
    let r = rnd() * tot, i = 0; while (i < edge.length - 1 && (r -= w[edge[i][1]]) > 0) i++;
    reg[edge[i][0]] = edge[i][1];
  }
  return { reg, stars: isStar };
}
const toPz = (n, k, reg) => ({ n, k, r: reg.map(g => String.fromCharCode(97 + g)).join('') });
function generate(seed, par) {
  const rnd = rngFrom(seed), n = par.n, k = par.k, found = [];
  for (let tries = 0; tries < 30 * (par.samples || 1) && found.length < (par.samples || 1); tries++) {
    const made = randomRegions(n, k, rnd);
    if (!made) continue;
    const reg = made.reg;
    let cnt = 2;
    // find another answer and reshape a color so that answer breaks, while the first one stays valid
    for (let it = 0; it < 120 && cnt !== 1; it++) {
      const sols = solutions(toPz(n, k, reg), 2);
      if (sols.length === 1) { cnt = 1; break; }
      const other = sols.find(sl => sl.some(x => !made.stars.has(x)));
      const moves = [];
      for (const x of other) {
        if (made.stars.has(x) || !connectedWithout(n, reg, x)) continue;
        for (const j of nb4(n, x)) if (reg[j] !== reg[x]) moves.push([x, reg[j]]);
      }
      if (!moves.length) break;
      const [x, g] = moves[(rnd() * moves.length) | 0];
      reg[x] = g;
    }
    if (cnt !== 1) continue;
    const pz = toPz(n, k, reg), lg = logicSolve(pz, par.cap);
    if (lg.ok && lg.top >= par.minTop) found.push({ pz, score: lg.score, top: lg.top });
  }
  if (!found.length) return null;
  found.sort((a, b) => a.score - b.score);
  return par.hard ? found[found.length - 1] : found[0];
}

/* ---------------- levels ---------------- */
const PER = 20, PACKS = ['1 star, small', '1 star, large', '2 stars, 8 x 8', '2 stars, 9 x 9', '2 stars, 10 x 10', '2 stars, hard'];
const PARAMS = [
  { n: 6, k: 1, cap: 2, minTop: 1, samples: 3 }, { n: 8, k: 1, cap: 4, minTop: 2, samples: 3 }, { n: 8, k: 2, cap: 5, minTop: 5, samples: 6 },
  { n: 9, k: 2, cap: 6, minTop: 5, samples: 6 }, { n: 10, k: 2, cap: 6, minTop: 5, samples: 3 }, { n: 10, k: 2, cap: 6, minTop: 6, samples: 4, hard: true }
];
const params = level => { const p = Math.floor((level - 1) / PER), pos = (level - 1) % PER; return Object.assign({}, PARAMS[p], p === 0 ? { n: pos < 8 ? 5 : 6 } : p === 1 ? { n: pos < 10 ? 7 : 8 } : {}); };
const generateLevel = (level, salt) => { const r = generate(level * 2713 + 41 + (salt | 0) * 70001, params(level)); return { n: r.pz.n, k: r.pz.k, r: r.pz.r, t: r.score }; };
const unpack = d => ({ n: d.n, k: d.k, r: d.r, tier: d.t });
const DATA = [{"n":5,"k":1,"r":"caaebccabbcaabbaaaabdaaaa","t":8},{"n":5,"k":1,"r":"aaaeedaeeeddcceddcceddcbe","t":9},{"n":5,"k":1,"r":"eeeebeedcceeecceecccaaacc","t":9},{"n":5,"k":1,"r":"eeeeeeeeedbabbdbbbccbbbcc","t":9},{"n":5,"k":1,"r":"aabdcaabccaabcceeecceeecc","t":9},{"n":5,"k":1,"r":"eeeecbdeedbdddddddddaaddd","t":9},{"n":5,"k":1,"r":"cccccccbbccceadeeeaaeeaaa","t":9},{"n":5,"k":1,"r":"ddeeeabeceabeeeaaeeeaaaae","t":9},{"n":6,"k":1,"r":"dddddddddadfedbaaaebbbbacbbbbaccbbba","t":12},{"n":6,"k":1,"r":"caaaaacbbbaacbcccacccfaacdffaacddfae","t":12},{"n":6,"k":1,"r":"fffbeeffbbbbfffbbdafbbbcaffcccaaaaaa","t":12},{"n":6,"k":1,"r":"eeebbbeebbbaeedcccddddccddddccdfdccc","t":12},{"n":6,"k":1,"r":"deeeebdbfebbdbbbbbcccbbbcccbabccccaa","t":13},{"n":6,"k":1,"r":"dddacaddaaaaaaaaabafaabbffeabbfffaab","t":13},{"n":6,"k":1,"r":"ffbaaefffaeefaaaeefffaeedcaacedcccce","t":13},{"n":6,"k":1,"r":"eeedddeddddbecffddacfdddccfdddccdddd","t":14},{"n":6,"k":1,"r":"dddddbdddbbbddeaffeeefffeeefffceeeff","t":14},{"n":6,"k":1,"r":"feeeeefaedeefaadddfaadcbffbbbbbbbbbb","t":14},{"n":6,"k":1,"r":"eeffffdfffffdfffffdfccbacccccaccccaa","t":16},{"n":6,"k":1,"r":"fffeeebbfaaebacaaabaaadabadddaaaaadd","t":17},{"n":7,"k":1,"r":"ffffffafccaaaafggabaafggbbaafgbbbbaggbbdbagbbbbbe","t":19},{"n":7,"k":1,"r":"fbdddedfbbddddbbgggddabbgggdaagggggaaccgccacccccc","t":19},{"n":7,"k":1,"r":"affffffaffffffddfffggddddfggddedfggddebbbgddebbbc","t":19},{"n":7,"k":1,"r":"eeeccccaeeecccgedccccggdbbccfgddcccfgddffcfffffff","t":20},{"n":7,"k":1,"r":"ddddddddddaeeagdaaeaagddaaaaggdcaaagbddddagbfffaa","t":20},{"n":8,"k":1,"r":"ffhhhddecdhdddeecddddddecdcdadeecdccbbbecccbbbbbbbbbgbgbbbbbgggg","t":20},{"n":7,"k":1,"r":"ddabbbbddaaebbfaaaebbfffabbbfbbbbbbffgggbcfffgbbb","t":21},{"n":7,"k":1,"r":"faaedddaaaeeedaaaaeeeaaagggeaaggeeebabggeebbbgcce","t":21},{"n":7,"k":1,"r":"bbbbgggebfbgdgffffgddffaadddfffffddfffddddffffddc","t":21},{"n":8,"k":1,"r":"geeeeeahgggeehhhggeeebbhgdbbbbbbdddbcbbbddddcccbdddccffbccccccff","t":21},{"n":8,"k":1,"r":"aaahggeeaaahgggecddhhheebddhhheebddeeeeebbdddeeebbbddeeebdddfeee","t":21},{"n":8,"k":1,"r":"aaggggcchaaggddchaggddcchhcgddcchccccccchhcbceechhffffecheeeeeec","t":22},{"n":7,"k":1,"r":"bbfffaagbbffaaeebbfffebbeeefeebeedfceeeeddcceeddd","t":23},{"n":7,"k":1,"r":"bcbbggabbbbbgabbbgggabbggffabgggffebggggeeggddeee","t":23},{"n":8,"k":1,"r":"aaaafbbbaaaafffbgaffffcbghfccccbgfffcdbbgggfgdbdgggggdddgggdddde","t":23},{"n":8,"k":1,"r":"ddffffffddbfcgffdbbbbgggbbbbbegahhhbbbgahbbbbggahbbbbaaahhbbbbaa","t":24},{"n":8,"k":1,"r":"ddddddddeeeeedfbcebbeddbeebbbbdbeeebebbbhheeeaaaghgaaaaagggaaaaa","t":24},{"n":8,"k":1,"r":"hhhhhhbachhhbbbbccbbbbbgdbbbbbggddbbbbggddbbfgggdddffggedddddgee","t":25},{"n":8,"k":1,"r":"ccffeeeeccchbebechhhbbbehhhbbgbehhhhggbbhhhhhabdhaaaaabbbbbbbbbb","t":25},{"n":8,"k":1,"r":"bbbaaffgbhbbaffgbbbbbffgbbbeefffddbbefffddddefffdeceeeffdeeeeeee","t":26},{"n":8,"k":2,"r":"bdddcchhbbbbcchhbbbbcchhbbbbcchhgbeeechhgeeeaffhgeeeafffgeeeafff","t":83},{"n":8,"k":2,"r":"dcccccccddfchhccdfffhhhbdgfgggbbdgggggbbdeeegggbeeeegggbeaaagggb","t":87},{"n":8,"k":2,"r":"ebbbgggfebbbbbffebbfffffebbbfhffecccchhheccccchhecccaaaadddddaaa","t":87},{"n":8,"k":2,"r":"eedfaaafeedffaffeedffffbeddhhffbhhdhhbbbhhhhhbgbhhhhhggghccccggg","t":92},{"n":8,"k":2,"r":"fbbbddaafggggdaafggggddafgfgdddafffeeeaafffeeeeacccheeeaccchhhhh","t":100},{"n":8,"k":2,"r":"eeeeedddbbbbccddbbbbbccdffbhhccdfhhhhhggfhhhggggfhhhggggfhaaaaaa","t":103},{"n":8,"k":2,"r":"eeeefffdeeeeecddeeeccccdbbbccchdabbghhhdaabghhddaaaghhddaagggggd","t":111},{"n":8,"k":2,"r":"ccccfffhcccchhhhbbcchhhhbbbchhhhbbbaaaadggeeaaadgggeaaddggeeaaad","t":126},{"n":8,"k":2,"r":"gddddcccgggdddcchhhdddcchhhedfcchaheeffbaaaefffbaaaefffbaaaeefff","t":130},{"n":8,"k":2,"r":"ddddehhhddgdehhhddgdeehbddgbbbhbddbbbbbbdccccfbfddacafffaaaaafff","t":132},{"n":8,"k":2,"r":"eeeeeffbeegeeffbegggffbbccaaaffbcccaaaffcdcaaaaadddaaahhddhhhhhh","t":141},{"n":8,"k":2,"r":"aafbbbeeaafbbbeeaafbbbeeaafffbbcaaaffddcggghdddcggghdddcggghhddc","t":141},{"n":8,"k":2,"r":"hffffccchhhaaccchhhaaacchhhhhaeedddhhheebbdbhheebbbbhhggbbbbgggg","t":144},{"n":8,"k":2,"r":"hhhfcccchhhfccffaaafffffaaaafffgaadddbfgdddddbbgddeeebbgeeeeebbg","t":145},{"n":8,"k":2,"r":"ccccaaaacccaaaaabbbbeaaabbbbeeeehfffedeehffddddehfffdddeffffgggg","t":157},{"n":8,"k":2,"r":"ggggeeeeffggeebbffffeeebfaafeeebaaaaccebaaaccchbdddccchbcccccchb","t":163},{"n":8,"k":2,"r":"ffhhhhhhffffchhhffffcccgaaaeeeegaaadeeegbbbdeeegbbbdeeegbbbdeeeg","t":172},{"n":8,"k":2,"r":"ffffeehhbbbbeeehbbbbeeehbbbbeeehcdddeeaaccddgeaaccdggeaacccgggaa","t":186},{"n":8,"k":2,"r":"ccccbbbbcccceebbccdceeeedddfffahfffffaahffffaaahffffaaahggggaaaa","t":188},{"n":8,"k":2,"r":"bbbgggggbbbbgfggbbbffffchhhheeecddddeeecddddeeecaaaeeeecaaaaeeec","t":201},{"n":9,"k":2,"r":"eiiiidfffeiiidddffeiiiddffbiiiddddfbggiiddffbggghhhhbbggghaaacbggghhhaccggghhaacc","t":127},{"n":9,"k":2,"r":"iiiiiiigaffiiggggafiiiiiigafiiibbbbafhhibbddafhiiidddafhiccceddfhicceeediiicccedd","t":150},{"n":9,"k":2,"r":"beeaaafffbeeeaeffhbbeeeefhhbeeefffhhiihhhhhhhiihhccccdiihhccdddiiiggggddiiiiggddd","t":152},{"n":9,"k":2,"r":"igggccccciiiiccccciiiibbchhiiiibbhhhiffibeeehaffiieeehaifiideeeaiiiideeeaiiiideee","t":160},{"n":9,"k":2,"r":"aaagggiiiiiggigiiiiiggiiiiiiiiiibbbiieeeecdddeeeffcccdeheeffccdehhhffccdehhfffccc","t":162},{"n":9,"k":2,"r":"ccccccccgccccccaagccbiiiaagcbbihiaaiibbihiiiiiiiihhiiifieehhhddffeehddddffeehhddd","t":165},{"n":9,"k":2,"r":"hhhccchhhhhhhhhhhhahaffffhhaaaabbiiiaaabbbiigddbbbegggdddbeegggdddeeegggdddddeggg","t":193},{"n":9,"k":2,"r":"bbbcaaaeefbbccaaaeffccccadeffffcgaddffhfhgaddihhhhgaddiihhhgdddiihhhgdddiiiihgddd","t":232},{"n":9,"k":2,"r":"iihhfffeeiiihffeeeiiihiffeebbiiiffiibbbdiiiiibbbdiigggccddaagggccccaaaagcccccaaag","t":246},{"n":9,"k":2,"r":"cccccbiiidcdcbbiiidddddbigidhddddigidhhhhhigihhfiiiiiiehfiiiaaaeffiiieeaeeeeeeeee","t":254},{"n":9,"k":2,"r":"ddddddfffggddiddffgiidicccfggiiiifffhhhibiiefhhhibieefhhiibeeefhiiaaaeefhhiaaaaff","t":266},{"n":9,"k":2,"r":"eeeeaaaffeiebbafffiiibbaaffiiiibaafchiiigdafchggggdafchghggdffchhhggddfchhddddddd","t":279},{"n":9,"k":2,"r":"ddddgggiicddiiigiicdaieigiicaaieiiiiccaiehhhiccaiiiihficiiihihfiiibbhhhfiibbbbfff","t":294},{"n":9,"k":2,"r":"iiihhaaaaiiiihhaaaiiffghgaaiiffgggaciifffgaaciiiffdddcibbbfdcccibeecccccieeeecccc","t":320},{"n":9,"k":2,"r":"aeeeeeiiiaeeeiiiicaffffigicfffffigicfffiiiggcfbbdhiiggfbddhhiggbbddhhiiiddddhhiii","t":321},{"n":9,"k":2,"r":"bbffffaacibbfafaccibffaaaccidaaaaaaciddadaagciddddieggiiiidieeghhiiiiieghhhieeeeg","t":323},{"n":9,"k":2,"r":"iiieeiihhiiiieiihhiaiieiihhaaaiiiiddfafidddddffffdddddfccfdgggdccccbggggccbbbbbgg","t":328},{"n":9,"k":2,"r":"ggggggaaagggggaabbfffggaabbcffggeabbcffeeeeddchfeeedddhheeeidddhhhhiidddhhhhiiddd","t":331},{"n":9,"k":2,"r":"hgdddaaaahggddddaahghhdedaahhheeedafhhhiiffffhhhhiifiihcchciiiihhccccbibhccbbbbbb","t":332},{"n":9,"k":2,"r":"hhcciiiighhhcibgggahhcibbggahhiibbggahhiiibggahhiiifggeeeifffgdeeiiiidddeeiiiiddd","t":390},{"n":10,"k":2,"r":"jjdddjjeeejjjjjjaeeejjjjhjaaeeiiiihjjajeiifihhjjjejffiiiiijejfjjjbjjjejjjgjbjjccjjjgjbbjccggggjjjjcc","t":275},{"n":10,"k":2,"r":"ajjjjdbbbbaajjdddbbbajjjjddddbajjeggdgdfijjeggdggfiijejggggfiijjjjjggfiicccjjjjjiiijjjhhhjiiiijhhhjj","t":305},{"n":10,"k":2,"r":"hhhhhaadddhhhhaaadeechhhhaadeechhhhaaeeechhhaajjegiffhabjjjgifibbbbjjgifiiibbjggiiiiijjjggiiiiijjjjg","t":320},{"n":10,"k":2,"r":"iiijjjjjjfiiijjjjccfiideejjccfiddejjjccjiideejjjjjiiddehhjjagbbdhhhjaagbbbhhhjaagggbhhjjaagggbbhjjaa","t":357},{"n":10,"k":2,"r":"iiiccceeeeiiiiiieeeeiiibbbeeeeihiiibeedehhfjiiddddfhfjjigdddfffjjggdaaffffjjgdaafffjjjgaaaffjjjggggg","t":368},{"n":10,"k":2,"r":"jjjjjdddddjjjjjjddeehjjccjfddehjbgccfdfehjbgccfffaibbgcffaaaigggccfaaaiiigffffaaiggggaaaaaiiigggggga","t":375},{"n":10,"k":2,"r":"eeiiiaaaaaeeiiiaaaaaeeiccaaaafiiiiccaaafggihdcddffghhhdddddfghhhhhdbffhhhhhbbbjfhhhjjjjjjfhhhjjjjjjj","t":375},{"n":10,"k":2,"r":"ffffbggjjjfffbbbgggjfffbbbgggjffccggggjjffccgghhhhfeceddhhhhfeeedddhhhfeeiiiiihhfeeeaaiiiifeeaaaiiii","t":425},{"n":10,"k":2,"r":"ddddccjjbfddddcjjjbfgddccjjjbfgddjjjbbbbggdjjjjjbbggddjejbbbaaaaeejhhbaiaaeejhhhaiaaeejhhhaiiiejjhhh","t":437},{"n":10,"k":2,"r":"jjjeecccchbjjeecccchbjjeeiccchbjjiiiccccbjiiiiicddbjjjjjddddbjgggjfdddaaggggfdddaaggggffffaagggfffff","t":439},{"n":10,"k":2,"r":"jjjjiiiiijffjjieiijjfjjeieiijjffjeeedddjffjeeggjjjffjjgggjbbfhhjggjjbbhhhjjjjjbbhaajaccccbaaaaaccbbb","t":439},{"n":10,"k":2,"r":"jjjcggggggjjcciggfffjjccigffffjjciiiafffdccciiafffddcciiaabfdddeiiihbfdddeiiihbbdddeiihhhhdddddhhhhh","t":443},{"n":10,"k":2,"r":"cjjbbbbbbbccjddbgbbbcajddbgfbbaajdddgfffaaadddgfffaaadddggffaaaddggffieeaeeeghfieeaehhhhhieeeeehhhhi","t":475},{"n":10,"k":2,"r":"eeeeeegggceeeegggggcbbbeegggccjbbjjgccccjjbbjjjcccjjjjjjhhhcjdddhhhhhhfddaaaaahhfdfffiiiihfffffiiiih","t":522},{"n":10,"k":2,"r":"dddddddeebhddddeeebbhhddeeeeebhhccceeegbhccceeggggfccccjgggifccjjjgiiifffjjjaaiiffjjjaaaaaffffjjaaaa","t":522},{"n":10,"k":2,"r":"fhhhhhhgggfffhhhigggfffhddiiggfffhhdiiigffhhhdddijffbbbddiijeebccciiijeeccccjjjjeecjjjjaaaejjjjjjjjj","t":542},{"n":10,"k":2,"r":"ddddeeeeeaddddeeeehadddddeeehaddcddhhhhhcccddbhhhhccigdbhbhhfiigbbbbbbfiigiijjbbfiiiiijjjjfffiijjjjj","t":549},{"n":10,"k":2,"r":"dabbbbbbbbdaaaabbbbbdaafbbbbibgfffffiiibggffffffiigggfejccccggeeejcccceeeeejjccceeeeeecccceeeeehhhhc","t":571},{"n":10,"k":2,"r":"ddjhhhhhhhdjjjjhhhhhdffjjchhhgffffjcchhgffffjcchggfeefjjjjigeeeejjbiigeaeeeebbiiaaaaaabbiiaaaaabbiii","t":589},{"n":10,"k":2,"r":"iiiifbbbbbiihhffbfffihhhfbbfffccchffbfffcccaffffdfcccaaajdddcccaaajjdjcccgggjjjjcgggggjjjjgggggeeejj","t":623},{"n":10,"k":2,"r":"cchbbbbbbbchhbbbjjggcchhhjjjggcchhhjjjgfchhheeejffhhddiejjffdddaiijfffdaaaiiifffddaaiiifffddddiiiiif","t":676},{"n":10,"k":2,"r":"hhhbbbbbbghhhbbbbggghhhaaaagggchhaafiiigchhhfffiigchhhjjfjiicccjjjjjiijjjjjdjjijjejeddjjjjjeeedddjjj","t":775},{"n":10,"k":2,"r":"hhhiibbjjjhdhiibbjjjhdddibbjjghhdddbbjeghddddjjjeghhdcjjjjeghddcjjjeeghaccfffeeeaacfffffeeaaccffffff","t":780},{"n":10,"k":2,"r":"ddjjjgggggddjjjicgggdjjjiicgigjjjjiiciigjjhhhiiiiijjhhheeefijjahhbeeffjjahbbeeffaaabbbffffaaabbbffff","t":817},{"n":10,"k":2,"r":"eeeeebbbggdeeeiibbggdeeeiibbagdeeiiibbaadhhhhibaaadhhhhiaaffdhhhhiafffdjhiiiacffjjhhiiiccfjjcccccccc","t":832},{"n":10,"k":2,"r":"ggaaajjjjjggaaajbbbjggaaaabbbjccaaaebbbbccaiieehhhcciiieeehhcccciihhhhfffffhhdhhfffffhhdddfffffhhhdd","t":837},{"n":10,"k":2,"r":"iaaaiiibbhiaaaiiibbhiiiaicbbhhiiiiiccchhjjjjccccchjjfjjjjjjhffffjejjjjdfffeejjjjdddfeejjgjdddffegggg","t":848},{"n":10,"k":2,"r":"iibbbbbfffiiibbbbbffjiiiiicbffjijeeccddfjjjeeccdddhjjeehcdddhhhhhhcdddhhaaghhdddhhagghhhddaaagghhhhd","t":873},{"n":10,"k":2,"r":"hhhaabbbeehhhabbbbbehhaaaiiibehaaaaiiiiihhjjaiifiidjjjagffffdjjjggggfgdddjggggfgddjjggggggddcccggggg","t":881},{"n":10,"k":2,"r":"hhhjjffccchjjjjfffcchhjjjjffcfhhjaajffffjjjgaaafddjggggaaaddjjeiiiidddjjeiiiidddjjeibbbbddjjebbbbbbd","t":881},{"n":10,"k":2,"r":"hhhhffffgghcchfffggghhccfffgggccccfffgggcccffffdddccaaaafdddicaaaafbbjiiaabbbbbjiiebbbejjjiieeeeejjj","t":883},{"n":10,"k":2,"r":"jjhhggggghjjhhhhhghhjjehhhhghfjeeeeehhhfjeeeehhccfbbbbbcccffbbbbbbacffdddbbaacffdibbbaaafaiiiiaaaaaa","t":883},{"n":10,"k":2,"r":"gaaaaahhhhgahahahhhhgghhhhhhfhgghcccfffjdggccffffjdgdcbbfjjjdddcibjjjjddiiibiijeddiiiiiieediiiiiiiee","t":891},{"n":10,"k":2,"r":"ffffjjjjhhfffffccjhhfffffcjjhhaffiicjjhdaaaiiijjhdaaaiijjjddaaaaibjbddgggbbbjbeeggbbbbbbeegeeeeeeeee","t":907},{"n":10,"k":2,"r":"eeeeejffffeeeejjgfffiieejgggffiibbjgggffhiibjggggghiibjggcaahhijjggccaiiijjggccaiiiiiddcaaiiiddddcaa","t":910},{"n":10,"k":2,"r":"eeejjjddddeeeejjddddeceebbbbdgcccbbbbbbgccibbbbgggcciibbbbgghchiiiiigghhhhfffigghhhfffaagghhhffffaag","t":917},{"n":10,"k":2,"r":"ccccbbbbiicccdbbiiiiddddbbbaaiddddbbfaiijdjjjjfaaijdjjjjfiiijjjhhffiiijjjhhfeeiijhhhhggeeihhhggggeee","t":928},{"n":10,"k":2,"r":"jjjjhhhhhhjjbbhhhhhhjbbbhhhhihjjjjhhggiejaaggggiieaaaggggieeadddgggfeeddddcffffeddccccffffdddcccffff","t":943},{"n":10,"k":2,"r":"dhhhhhhhhhdddhghhcchdddhggffccdddhggffffddhhegffffidheebbfffiieeebbbbbiieeeeeeabjjjjeeeaabjjjjjjaaab","t":1030},{"n":10,"k":2,"r":"gggffffdddggccfffdfdgccccaffffgggaaaffffbgggaaffffbgggjjffeebbgggjffeebbgjjjieeehhhhjjiiiehhhhhiiiie","t":1042}];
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
const PAL = ['#e9a99c', '#a9c7e8', '#b9d7a0', '#f1dc8b', '#c9b4e0', '#f2bf8a', '#9ed3cd', '#e9b6d2', '#c9c6bd', '#c7a98c'];
function star(g, cx, cy, r, color) {
  g.fillStyle = color; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .42 : r; g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}
const GAME = {
  id: 'star-battle', title: 'Star Battle', count: COUNT, per: PER, packs: PACKS,
  how: ['Put stars in the grid. Every row, every column and every color holds exactly the number of stars named in the top bar.', 'Stars never touch, not even at a corner.', 'Tap once for an X, twice for a star, three times to clear. Drag to X several squares.'],
  make: makeLevel,
  fresh: pz => ({ s: new Array(pz.n * pz.n).fill(0) }),
  solved: (pz, st) => solvedBy(pz, st.s),
  stats: (pz, st) => [['Stars', st.s.filter(x => x === 2).length + '/' + pz.n * pz.k], ['Per line', pz.k]],
  start(S) { S.ui = { drag: null, auto: !!S.ctx.save.get('auto', false) }; },
  buttons: (S, redo) => [{ label: 'Auto X', on: S.ui.auto, onClick: () => { S.ui.auto = !S.ui.auto; S.ctx.save.set('auto', S.ui.auto); redo(); } }],
  hint(pz, st) {
    const c = ctxOf(pz), sol = new Int8Array(pz.n * pz.n), stars = solutions(pz, 1)[0];
    for (const x of stars) sol[x] = 2;
    const wrong = st.s.findIndex((x, k) => (x === 2 && sol[k] !== 2) || (x === 1 && sol[k] === 2));
    if (wrong >= 0) return { text: st.s[wrong] === 2 ? 'This star is in the wrong place.' : 'This X is wrong. A star belongs here.', cells: [wrong], because: [] };
    const d = findStep(pz, Int8Array.from(st.s), 6);
    if (!d) { const k = stars.find(x => st.s[x] !== 2); return k == null ? null : { text: 'Try a star here.', cells: [k], because: [], mark: 2 }; }
    return { text: d.text, cells: d.cells.slice(0, 12), because: d.because.filter(k => !d.cells.includes(k)), mark: d.set[0][1] };
  },
  draw(g, w, h, S) {
    const { pz, st, ui } = S, n = pz.n, col = S.col, c = ctxOf(pz), reg = c.reg, now = performance.now();
    const s = Math.floor(Math.min((w - 6) / n, (h - 6) / n, 62)), size = s * n, x0 = Math.round((w - size) / 2), y0 = Math.round((h - size) / 2);
    S.geo = { x0, y0, s, size, n };
    const bad = conflicts(pz, st.s), blocked = new Set();
    if (ui.auto) {
      for (let x = 0; x < n * n; x++) if (st.s[x] === 2) for (const j of c.nbr[x]) blocked.add(j);
      for (const u of c.units) if (u.cells.filter(x => st.s[x] === 2).length >= c.k) for (const x of u.cells) blocked.add(x);
    }
    const hs = S.hint ? new Set(S.hint.because) : new Set(), hc = S.hint ? new Set(S.hint.cells) : new Set();
    for (let k = 0; k < n * n; k++) {
      const px = x0 + (k % n) * s, py = y0 + ((k / n) | 0) * s, v = st.s[k], p = S.pp(k);
      g.fillStyle = PAL[reg[k]]; g.fillRect(px, py, s, s);
      if (hs.has(k)) { g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(px, py, s, s); }
      if (v === 2) {
        let r = s * .36 * (.6 + .4 * easeOut(p) + Math.sin(p * Math.PI) * .1);
        if (S.done) { const d = (now - S.doneT - ((k / n) | 0) * 45) / 220; if (d > 0 && d < 1) r *= 1 + Math.sin(d * Math.PI) * .3; }
        star(g, px + s / 2, py + s / 2 + s * .02, r, bad.has(k) ? col.red : col.ink);
      } else if (!S.done && (v === 1 || (blocked.has(k) && v !== 2))) {
        g.strokeStyle = v === 1 ? 'rgba(26,26,26,.68)' : 'rgba(26,26,26,.3)'; g.lineWidth = Math.max(1.5, s * .045);
        const a = s * .13 * (.6 + .4 * easeOut(p)), cx = px + s / 2, cy = py + s / 2;
        g.beginPath(); g.moveTo(cx - a, cy - a); g.lineTo(cx + a, cy + a); g.moveTo(cx + a, cy - a); g.lineTo(cx - a, cy + a); g.stroke();
      }
    }
    g.fillStyle = 'rgba(26,26,26,.22)';
    for (let i = 1; i < n; i++) { g.fillRect(x0 + i * s, y0, 1, size); g.fillRect(x0, y0 + i * s, size, 1); }
    g.fillStyle = col.ink; const t = 2.5;
    for (let k = 0; k < n * n; k++) {
      const cc = k % n, r = (k / n) | 0;
      if (cc < n - 1 && reg[k] !== reg[k + 1]) g.fillRect(x0 + (cc + 1) * s - t / 2, y0 + r * s - t / 2, t, s + t);
      if (r < n - 1 && reg[k] !== reg[k + n]) g.fillRect(x0 + cc * s - t / 2, y0 + (r + 1) * s - t / 2, s + t, t);
    }
    g.strokeStyle = col.ink; g.lineWidth = t; g.strokeRect(x0, y0, size, size);
    if (S.hint) for (const k of hc) {
      const px = x0 + (k % n) * s, py = y0 + ((k / n) | 0) * s;
      g.lineWidth = 3.5; g.strokeStyle = col.paper; g.strokeRect(px + 3, py + 3, s - 6, s - 6); g.lineWidth = 1.8; g.strokeStyle = col.ink; g.strokeRect(px + 5, py + 5, s - 10, s - 10);
    }
    if (ui.cursor >= 0 && !S.done) { g.strokeStyle = col.ink; g.lineWidth = 3; g.setLineDash([6, 4]); g.strokeRect(x0 + (ui.cursor % n) * s + 3, y0 + ((ui.cursor / n) | 0) * s + 3, s - 6, s - 6); g.setLineDash([]); }
  },
  bind(cv, S) {
    const cellAt = e => { const p = cv.point(e), { x0, y0, s } = S.geo, n = S.pz.n, c = Math.floor((p.x - x0) / s), r = Math.floor((p.y - y0) / s); return r >= 0 && c >= 0 && r < n && c < n ? r * n + c : -1; };
    const put = (k, v) => { if (S.st.s[k] === v) return; S.st.s[k] = v; S.pop(k); S.sfx(v === 2 ? 'place' : 'tick'); if (v === 2 && conflicts(S.pz, S.st.s).has(k)) S.sfx('bad'); };
    const down = e => {
      if (S.done || S.ui.drag || !S.pz) return;
      const k = cellAt(e); if (k < 0) return;
      e.preventDefault(); cv.el.setPointerCapture(e.pointerId);
      S.ui.cursor = -1; S.hint = null; S.snap();
      S.ui.drag = { id: e.pointerId, k, last: k, was: S.st.s[k], moved: false };
      if (S.st.s[k] === 0) put(k, 1);
      S.kick();
    };
    const move = e => {
      const d = S.ui.drag; if (!d || e.pointerId !== d.id) return;
      const k = cellAt(e); if (k < 0 || k === d.last || d.was === 2) return;
      if (!d.moved) { d.moved = true; if (d.was === 1) put(d.k, 0); }
      d.last = k;
      if (d.was === 0 && S.st.s[k] === 0) put(k, 1);
      if (d.was === 1 && S.st.s[k] === 1) put(k, 0);
      S.kick();
    };
    const up = e => {
      const d = S.ui.drag; if (!d || e.pointerId !== d.id) return;
      S.ui.drag = null;
      if (!d.moved) { if (d.was === 1) put(d.k, 2); else if (d.was === 2) put(d.k, 0); }
      S.changed();
    };
    cv.el.addEventListener('contextmenu', e => e.preventDefault());
    cv.el.addEventListener('pointerdown', down); cv.el.addEventListener('pointermove', move); cv.el.addEventListener('pointerup', up); cv.el.addEventListener('pointercancel', up);
    return () => { cv.el.removeEventListener('pointerdown', down); cv.el.removeEventListener('pointermove', move); cv.el.removeEventListener('pointerup', up); cv.el.removeEventListener('pointercancel', up); };
  },
  key(k, S) {
    const n = S.pz.n, ui = S.ui;
    if (k.startsWith('Arrow')) {
      if (!(ui.cursor >= 0)) ui.cursor = 0;
      else { const r = (((ui.cursor / n) | 0) + (k === 'ArrowDown' ? 1 : k === 'ArrowUp' ? -1 : 0) + n) % n, c = ((ui.cursor % n) + (k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? -1 : 0) + n) % n; ui.cursor = r * n + c; }
      S.kick();
    } else if (ui.cursor >= 0 && (k === ' ' || k === 'Enter')) {
      S.snap(); S.hint = null; const x = ui.cursor, v = (S.st.s[x] + 1) % 3; S.st.s[x] = v; S.pop(x); S.sfx(v === 2 ? 'place' : 'tick'); S.changed();
    }
  }
};

const SPEC = {
  id: 'star-battle', title: 'Star Battle', tagline: 'Stars in every row, column and color', cat: 'puzzle', kind: 'solo',
  how: 'Place stars so every row, column and colored region has exactly one star, or two in the larger grids. Stars never touch. 120 levels.',
  colors: ['#e3b23c', '#7a5a0e'], players: { min: 1, max: 1 }, modes: [],
  cover() {
    const rows = ['aabbc', 'aabcc', 'ddbce', 'ddeee', 'dfeee'.replace('f', 'd')];
    let t = '';
    const P = 76, O = 66;
    rows.forEach((row, r) => [...row].forEach((ch, c) => { t += `<rect x="${O + c * P}" y="${O + r * P}" width="${P}" height="${P}" fill="${PAL[ch.charCodeAt(0) - 97]}" stroke="#1a1a1a" stroke-width="2"/>`; }));
    const star5 = (cx, cy, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .42 : r; d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rr).toFixed(1) + ' ' + (cy + Math.sin(a) * rr).toFixed(1); } return `<path d="${d}Z" fill="#1a1a1a"/>`; };
    const at = (r, c) => star5(O + c * P + P / 2, O + r * P + P / 2 + 2, 27);
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}${at(0, 1)}${at(1, 3)}${at(2, 0)}${at(3, 2)}${at(4, 4)}<rect x="66" y="66" width="380" height="380" fill="none" stroke="#1a1a1a" stroke-width="5"/></svg>`;
  },
  mount(el, ctx) { return mountShell(el, ctx, GAME); }
};
SPEC.logic = { randomStars, randomRegions, toPz, nb4, connectedWithout, COUNT, PER, DATA, params, solutions, logicSolve, conflicts, solvedBy, generate, generateLevel, makeLevel, unpack, ctxOf, findStep, regOf };
if (typeof document !== 'undefined') Arcade.css(shellCss('star-battle'));
Arcade.register(SPEC);
})();
