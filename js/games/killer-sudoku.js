(function () {
'use strict';
/* ---------------- rules ---------------- */
// Fill the grid with 1..n so every row, column and box holds each digit once. The dashed cages show a total: the digits
// inside a cage add up to it and never repeat. Boxes are 2 x 2 (4 x 4 grid), 2 x 3 (6 x 6) or 3 x 3 (9 x 9).
// A puzzle is { n, k: [[sum, cell, cell, ...], ...] }.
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

const BOX = { 4: [2, 2], 6: [2, 3], 9: [3, 3] };
const boxOf = (n, k) => { const [bh, bw] = BOX[n]; return Math.floor(((k / n) | 0) / bh) * (n / bw) + Math.floor((k % n) / bw); };
const CACHE = new Map();
// every way to give the cage's squares distinct (or not) digits that reach the sum: the digits each square can take
function cageAllowed(cells, sum, cand, distinct) {
  const m = cells.length, out = new Array(m).fill(0);
  const go = (i, used, left) => {
    if (i === m) { return left === 0; }
    return false;
  };
  const pick = new Array(m);
  const rec = (i, used, left) => {
    if (i === m) { if (left === 0) for (let t = 0; t < m; t++) out[t] |= 1 << (pick[t] - 1); return; }
    let mk = cand[cells[i]] & (distinct ? ~used : -1);
    const rest = m - i - 1;
    while (mk) {
      const b = mk & -mk; mk ^= b; const d = 32 - Math.clz32(b);
      if (d > left) break;
      if (rest === 0 ? d !== left : left - d < rest) continue;
      pick[i] = d; rec(i + 1, used | b, left - d);
    }
  };
  rec(0, 0, sum);
  return out;
}
function ctxOf(pz) {
  const key = pz.n + JSON.stringify(pz.k);
  let c = CACHE.get(key);
  if (c) return c;
  const n = pz.n, [bh, bw] = BOX[n], N = n * n, cages = pz.k.map(a => ({ sum: a[0], cells: a.slice(1) })), cageId = new Array(N).fill(-1);
  cages.forEach((g, i) => g.cells.forEach(x => { cageId[x] = i; }));
  const units = [], bands = [];
  for (let r = 0; r < n; r++) units.push({ name: 'row ' + (r + 1), cells: Array.from({ length: n }, (_, i) => r * n + i) });
  for (let r = 0; r < n; r++) units.push({ name: 'column ' + (r + 1), cells: Array.from({ length: n }, (_, i) => i * n + r) });
  for (let b = 0; b < n; b++) units.push({ name: 'this box', cells: Array.from({ length: N }, (_, i) => i).filter(i => boxOf(n, i) === b) });
  const sumAll = n * (n + 1) / 2;
  const regions = units.map(u => ({ cells: u.cells, total: sumAll, name: u.name }));
  for (let b = 0; b < n / bh; b++) regions.push({ cells: Array.from({ length: N }, (_, i) => i).filter(i => Math.floor(((i / n) | 0) / bh) === b), total: sumAll * bh, name: 'these ' + bh + ' rows' });
  for (let b = 0; b < n / bw; b++) regions.push({ cells: Array.from({ length: N }, (_, i) => i).filter(i => Math.floor((i % n) / bw) === b), total: sumAll * bw, name: 'these ' + bw + ' columns' });
  const peers = Array.from({ length: N }, () => new Set());
  for (const u of units) for (const x of u.cells) for (const y of u.cells) if (x !== y) peers[x].add(y);
  for (const g of cages) for (const x of g.cells) for (const y of g.cells) if (x !== y) peers[x].add(y);
  const same = cells => cells.length < 2 || units.some(u => cells.every(x => u.cells.includes(x)));
  // squares left over once whole cages are taken out of a region, and squares that stick out of it
  const virt = [], seen = new Set();
  for (const R of regions) {
    const inR = new Set(R.cells), touch = [...new Set(R.cells.map(x => cageId[x]))].map(i => cages[i]);
    const inside = touch.filter(g => g.cells.every(x => inR.has(x))), left = R.cells.filter(x => !inside.some(g => g.cells.includes(x)));
    const sumIn = inside.reduce((a, g) => a + g.sum, 0);
    if (left.length >= 1 && left.length <= 3 && left.length < R.cells.length) { const key = 'i' + left.join(',') + ':' + (R.total - sumIn); if (!seen.has(key)) { seen.add(key); virt.push({ cells: left, sum: R.total - sumIn, kind: 'in', region: R, distinct: same(left) }); } }
    const out = [...new Set(touch.flatMap(g => g.cells.filter(x => !inR.has(x))))], sumT = touch.reduce((a, g) => a + g.sum, 0);
    if (out.length >= 1 && out.length <= 3) { const key = 'o' + out.join(',') + ':' + (sumT - R.total); if (!seen.has(key)) { seen.add(key); virt.push({ cells: out, sum: sumT - R.total, kind: 'out', region: R, distinct: same(out) }); } }
  }
  const base = new Array(N).fill((1 << n) - 1);
  for (const g of cages) if (g.cells.length === 1) base[g.cells[0]] = bit(g.sum);
  const tech = [];
  const cageTech = (list, lvl) => ({ lvl, find(cand) {
    for (const g of list) {
      const ok = cageAllowed(g.cells, g.sum, cand, g.distinct !== false), elim = [];
      g.cells.forEach((x, i) => { const e = cand[x] & ~ok[i]; if (e) elim.push([x, e]); });
      if (!elim.length) continue;
      const all = ok.reduce((a, b) => a | b, 0), real = !g.kind;
      let text;
      if (real) text = 'This cage of ' + g.cells.length + ' squares adds up to ' + g.sum + (g.cells.length === 2 ? '. Only pairs of ' : '. Only ') + list2(digits(all)) + ' can make that with no repeat.';
      else text = (g.kind === 'in' ? 'Take the cages that sit fully inside ' + g.region.name + ' away from its total. The ' + g.cells.length + ' squares left over add up to ' + g.sum + '.' : 'The cages touching ' + g.region.name + ' add up to more than its total. The ' + g.cells.length + ' squares sticking out add up to ' + g.sum + '.') + ' Only ' + list2(digits(all)) + ' can do that.';
      return { lvl, text, because: g.cells.filter(x => !elim.some(e => e[0] === x)).concat(g.kind ? [] : []), cells: elim.map(e => e[0]), elim, cage: g };
    }
    return null;
  } });
  const list2 = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  tech.push(cageTech(cages.filter(g => g.cells.length > 1), 2), cageTech(virt, 3));
  // pointing and claiming between boxes and lines
  tech.push({ lvl: 3, find(cand) {
    const boxes = units.slice(2 * n), lines = units.slice(0, 2 * n);
    for (const bx of boxes) for (let d = 1; d <= n; d++) {
      const b = bit(d), at = bx.cells.filter(x => cand[x] & b);
      if (at.length < 2) continue;
      for (const ln of lines) {
        if (!at.every(x => ln.cells.includes(x))) continue;
        const elim = ln.cells.filter(x => !bx.cells.includes(x) && (cand[x] & b)).map(x => [x, b]);
        if (elim.length) return { lvl: 3, text: 'In ' + bx.name + ', the ' + d + ' has to be in ' + ln.name + '. So no other square of that line can be a ' + d + '.', because: at, cells: elim.map(e => e[0]), elim };
      }
    }
    for (const ln of lines) for (let d = 1; d <= n; d++) {
      const b = bit(d), at = ln.cells.filter(x => cand[x] & b);
      if (at.length < 2) continue;
      for (const bx of boxes) {
        if (!at.every(x => bx.cells.includes(x))) continue;
        const elim = bx.cells.filter(x => !ln.cells.includes(x) && (cand[x] & b)).map(x => [x, b]);
        if (elim.length) return { lvl: 3, text: 'In ' + ln.name + ', the ' + d + ' has to be in this box. So no other square of the box can be a ' + d + '.', because: at, cells: elim.map(e => e[0]), elim };
      }
    }
    return null;
  } });
  const ut = unitTechs(units, { hs: 1, np: 4, hp: 5, nt: 6, ht: 7 });
  const techs = tech.concat(ut).sort((a, b) => a.lvl - b.lvl);
  c = { n, N, cages, cageId, units, peers: peers.map(s => [...s]), virt, techs, base, given: new Array(N).fill(0), cageTech };
  CACHE.set(key, c); return c;
}
function solutions(pz, max) {
  const c = ctxOf(pz), n = pz.n, N = n * n, out = [];
  const real = c.cages.filter(g => g.cells.length > 1);
  const prop = cand => {
    for (let guard = 0; guard < 80; guard++) {
      settle(cand, c.peers);
      if (cand.some(m => !m)) return false;
      let ch = false;
      for (const g of real) { const ok = cageAllowed(g.cells, g.sum, cand, true); g.cells.forEach((x, i) => { if (cand[x] & ~ok[i]) { cand[x] &= ok[i]; ch = true; } }); }
      for (const u of c.units) for (let d = 1; d <= n; d++) { const b = bit(d); let cnt = 0, at = -1; for (const x of u.cells) if (cand[x] & b) { cnt++; at = x; } if (!cnt) return false; if (cnt === 1 && cand[at] !== b) { cand[at] = b; ch = true; } }
      if (cand.some(m => !m)) return false;
      if (!ch) return true;
    }
    return true;
  };
  const go = cand => {
    if (!prop(cand)) return false;
    let best = -1, bc = 99;
    for (let k = 0; k < N; k++) { const p = popc(cand[k]); if (p > 1 && p < bc) { bc = p; best = k; } }
    if (best < 0) { out.push(cand.map(low)); return out.length >= max; }
    for (const d of digits(cand[best])) { const nx = cand.slice(); nx[best] = bit(d); if (go(nx)) return true; }
    return false;
  };
  go(c.base.slice());
  return out;
}
function logicSolve(pz, cap) {
  const c = ctxOf(pz), cand = c.base.slice();
  const r = runCand(cand, c.peers, c.techs, cap || 7);
  return r.ok ? { v: cand.map(low), score: r.score, top: r.top, n: r.n } : null;
}
function conflicts(pz, v) {
  const c = ctxOf(pz), n = pz.n, bad = new Set(), badCage = new Set();
  for (let k = 0; k < n * n; k++) if (v[k]) for (const j of c.peers[k]) if (v[j] === v[k]) bad.add(k);
  c.cages.forEach((g, i) => {
    const vals = g.cells.map(x => v[x]), s = vals.reduce((a, b) => a + b, 0);
    if (vals.every(x => x) ? s !== g.sum : s > g.sum) badCage.add(i);
  });
  return { cells: bad, cages: badCage };
}
function solvedBy(pz, v) {
  if (v.some(x => !x)) return false;
  const c = conflicts(pz, v);
  return !c.cells.size && !c.cages.size;
}
function fullGrid(n, rnd) {
  const N = n * n, v = new Array(N).fill(0), [bh, bw] = BOX[n];
  const go = k => {
    if (k === N) return true;
    const r = (k / n) | 0, cc = k % n;
    for (const d of shuffle(Array.from({ length: n }, (_, i) => i + 1), rnd)) {
      let ok = true;
      for (let i = 0; i < n && ok; i++) if (v[r * n + i] === d || v[i * n + cc] === d) ok = false;
      for (let i = 0; i < k && ok; i++) if (boxOf(n, i) === boxOf(n, k) && v[i] === d) ok = false;
      if (!ok) continue;
      v[k] = d; if (go(k + 1)) return true; v[k] = 0;
    }
    return false;
  };
  go(0); return v;
}
const nbs = (n, k) => { const r = (k / n) | 0, c = k % n, o = []; if (r) o.push(k - n); if (c) o.push(k - 1); if (c < n - 1) o.push(k + 1); if (r < n - 1) o.push(k + n); return o; };
function generate(seed, par) {
  const rnd = rngFrom(seed), n = par.n, N = n * n;
  for (let tries = 0; tries < 30; tries++) {
    const sol = fullGrid(n, rnd), id = new Array(N).fill(-1);
    let cages = [];
    // start from small cages of 2 or 3 squares
    for (const x of shuffle(Array.from({ length: N }, (_, i) => i), rnd)) {
      if (id[x] >= 0) continue;
      const cells = [x], want = 2 + (rnd() < .4 ? 1 : 0);
      id[x] = cages.length;
      while (cells.length < want) {
        const opts = [...new Set(cells.flatMap(y => nbs(n, y)))].filter(y => id[y] < 0 && !cells.some(z => sol[z] === sol[y]));
        if (!opts.length) break;
        const y = opts[(rnd() * opts.length) | 0]; id[y] = cages.length; cells.push(y);
      }
      cages.push(cells);
    }
    // a lone square joins a neighbor cage if the digits differ
    cages = cages.filter(Boolean);
    for (let i = 0; i < cages.length; i++) {
      if (cages[i].length !== 1) continue;
      const x = cages[i][0], opts = nbs(n, x).filter(y => id[y] !== i && cages[id[y]].length < 4 && !cages[id[y]].some(z => sol[z] === sol[x]));
      if (opts.length) { const j = id[opts[(rnd() * opts.length) | 0]]; cages[j].push(x); id[x] = j; cages[i] = null; }
    }
    cages = cages.filter(Boolean); cages.forEach((cs, i) => cs.forEach(x => { id[x] = i; }));
    const mk = () => ({ n, k: cages.filter(Boolean).map(cs => [cs.reduce((a, x) => a + sol[x], 0)].concat(cs.slice().sort((a, b) => a - b))) });
    if (solutions(mk(), 2).length !== 1 || !logicSolve(mk(), par.cap)) continue;
    // merge neighbors while a person can still solve it, down to the cage budget
    let count = cages.filter(Boolean).length, fails = 0;
    while (count > par.budget && fails < par.fails) {
      const live = cages.map((g, i) => g ? i : -1).filter(i => i >= 0), a = live[(rnd() * live.length) | 0];
      const near = [...new Set(cages[a].flatMap(x => nbs(n, x)).map(y => id[y]))].filter(b => b !== a && cages[a].length + cages[b].length <= par.maxCage && !cages[a].some(x => cages[b].some(y => sol[x] === sol[y])));
      if (!near.length) { fails++; continue; }
      const b = near[(rnd() * near.length) | 0], keepA = cages[a], keepB = cages[b];
      cages[a] = keepA.concat(keepB); cages[b] = null; cages[a].forEach(x => { id[x] = a; });
      const pz = mk();
      if (solutions(pz, 2).length === 1 && logicSolve(pz, par.cap)) { count--; fails = 0; }
      else { cages[a] = keepA; cages[b] = keepB; keepB.forEach(x => { id[x] = b; }); fails++; }
    }
    const pz = mk(), lg = logicSolve(pz, par.cap);
    if (lg && lg.v.every((x, k) => x === sol[k]) && lg.top >= par.minTop) return { pz, score: lg.score, top: lg.top, cages: count };
  }
  return null;
}

/* ---------------- levels ---------------- */
const PER = 20, PACKS = ['4 x 4', '6 x 6', '6 x 6 harder', '9 x 9', '9 x 9 harder'];
const PARAMS = [
  { n: 4, cap: 2, minTop: 1, budget: 6, maxCage: 4, fails: 12 }, { n: 6, cap: 3, minTop: 1, budget: 12, maxCage: 4, fails: 15 }, { n: 6, cap: 5, minTop: 3, budget: 7, maxCage: 5, fails: 30 },
  { n: 9, cap: 3, minTop: 1, budget: 32, maxCage: 4, fails: 20 }, { n: 9, cap: 5, minTop: 3, budget: 24, maxCage: 5, fails: 40 }, { n: 9, cap: 7, minTop: 4, budget: 16, maxCage: 6, fails: 60 }
];
const params = level => PARAMS[Math.floor((level - 1) / PER)];
const generateLevel = (level, salt) => { const r = generate(level * 5273 + 3 + (salt | 0) * 80021, params(level)); return { n: r.pz.n, k: r.pz.k, t: r.score }; };
const unpack = d => ({ n: d.n, k: d.k, tier: d.t });
const DATA = [{"n":4,"k":[[7,14,15],[10,0,4,8,12],[6,9,13],[7,5,6,10],[4,7,11],[6,1,2,3]],"t":11},{"n":4,"k":[[4,3,7],[10,8,9,12,13],[9,5,6,10],[7,1,2],[7,11,14,15],[3,0,4]],"t":11},{"n":4,"k":[[4,0,4],[4,6,10],[7,14,15],[6,8,12],[7,1,2,3],[6,5,9,13],[6,7,11]],"t":12},{"n":4,"k":[[6,0,4,5],[7,1,2],[7,6,9,10],[5,3,7],[10,8,12,13,14],[5,11,15]],"t":13},{"n":4,"k":[[6,5,6,10],[6,14,15],[8,1,2,3],[5,0,4],[10,8,9,12,13],[5,7,11]],"t":13},{"n":4,"k":[[8,0,1,5],[7,4,8,12],[3,2,6],[8,3,7,11],[9,13,14,15],[5,9,10]],"t":14},{"n":4,"k":[[9,4,5,6],[5,2,3],[4,7,11],[7,10,14,15],[4,9,13],[6,8,12],[5,0,1]],"t":14},{"n":4,"k":[[7,2,3],[10,6,7,9,10],[3,13,14],[4,8,12],[10,0,1,4,5],[6,11,15]],"t":14},{"n":4,"k":[[6,1,2,3],[8,6,7,10],[7,0,4,5],[4,13,14],[6,11,15],[9,8,9,12]],"t":14},{"n":4,"k":[[9,11,14,15],[8,0,4,5],[6,1,2,3],[3,12,13],[7,6,7,10],[7,8,9]],"t":15},{"n":4,"k":[[5,14,15],[9,2,3,6],[3,7,11],[3,4,8],[7,9,10],[5,12,13],[8,0,1,5]],"t":16},{"n":4,"k":[[5,9,10],[10,0,4,5,6],[7,1,2,3],[7,13,14],[3,8,12],[8,7,11,15]],"t":16},{"n":4,"k":[[3,4,8],[9,2,6,10],[7,0,1],[6,12,13,14],[10,3,7,11,15],[5,5,9]],"t":16},{"n":4,"k":[[7,2,6,10],[9,3,7,11],[3,0,1],[8,13,14,15],[7,4,5],[6,8,9,12]],"t":16},{"n":4,"k":[[10,0,1,2,4],[7,11,15],[6,10,13,14],[6,3,6,7],[5,8,12],[6,5,9]],"t":16},{"n":4,"k":[[5,1,2],[10,9,10,11,15],[4,8,12],[6,13,14],[6,3,6,7],[9,0,4,5]],"t":18},{"n":4,"k":[[7,12,13],[6,4,8,9],[9,0,1,2],[10,3,7,11,15],[5,10,14],[3,5,6]],"t":18},{"n":4,"k":[[3,6,10],[10,3,7,11,15],[5,5,9],[7,1,2],[6,12,13,14],[9,0,4,8]],"t":19},{"n":4,"k":[[6,3,7],[4,11,15],[10,6,8,9,10],[7,12,13,14],[6,1,2,5],[7,0,4]],"t":19},{"n":4,"k":[[9,2,5,6],[5,0,1],[3,3,7],[8,11,14,15],[9,4,8,12],[6,9,10,13]],"t":22},{"n":6,"k":[[12,20,21,26],[12,6,12,13],[8,33,34],[9,11,17],[12,3,4,5],[8,2,8,14],[8,9,15],[14,25,31,32],[11,18,19,24,30],[8,22,27,28],[6,10,16],[8,0,1,7],[10,23,29,35]],"t":50},{"n":6,"k":[[11,2,3],[8,9,15,21],[10,16,22],[18,6,12,13,18],[12,4,5,10,11],[12,27,32,33],[9,7,8,14],[6,34,35],[14,17,23,28,29],[7,20,26],[10,19,25,31],[6,0,1],[3,24,30]],"t":54},{"n":6,"k":[[9,15,21,22],[4,8,14],[12,6,12,13],[11,0,1,7],[11,18,19,20],[16,4,5,10,16],[14,23,28,29],[13,27,33,34,35],[8,25,26],[9,2,3,9],[13,24,30,31,32],[6,11,17]],"t":58},{"n":6,"k":[[10,0,6,12],[3,11,17],[11,33,34,35],[12,23,28,29],[13,18,19,24,30],[16,25,26,31,32],[10,15,16,22],[7,13,14],[12,2,3,9],[8,20,21,27],[12,4,5,10],[12,1,7,8]],"t":64},{"n":6,"k":[[9,32,33],[13,0,1,2],[6,18,24],[16,5,11,17,23],[9,20,21],[11,10,15,16,22],[13,25,26,27],[3,30,31],[12,28,29,34,35],[7,7,8,14],[9,3,4,9],[18,6,12,13,19]],"t":66},{"n":6,"k":[[17,2,3,7,8],[13,16,21,22,27],[4,13,14],[16,4,9,10,15],[12,6,12,18],[7,28,29],[15,5,11,17,23],[4,0,1],[6,25,31],[16,32,33,34,35],[6,24,30],[10,19,20,26]],"t":68},{"n":6,"k":[[4,20,21],[15,12,13,18,19],[5,4,10],[9,26,27,28],[13,0,6,7],[8,1,2,8],[17,3,9,14,15],[10,5,11,17],[12,16,22,23],[14,25,31,32],[14,29,33,34,35],[5,24,30]],"t":69},{"n":6,"k":[[15,4,9,10],[8,6,7],[14,12,13,18,19],[10,25,31,32],[12,33,34,35],[12,17,23,29],[13,0,1,2,3],[7,24,30],[7,8,14,15],[11,16,21,22],[5,5,11],[12,20,26,27,28]],"t":75},{"n":6,"k":[[10,6,12,18],[14,24,25,30],[6,5,10,11],[7,33,34],[7,26,31,32],[7,20,21],[10,2,8],[13,13,14,19],[17,3,4,9,15],[6,0,1,7],[8,16,22],[7,17,23],[14,27,28,29,35]],"t":77},{"n":6,"k":[[5,33,34],[10,3,9],[8,19,20],[11,4,5,10,11],[11,24,25,30,31],[10,2,7,8],[11,23,29,35],[15,6,12,18],[5,0,1],[10,15,21,27],[4,13,14],[10,26,32],[16,16,17,22,28]],"t":80},{"n":6,"k":[[12,20,26,32,33],[8,7,8],[17,28,29,34,35],[18,18,19,24,30],[12,13,14,15],[6,25,31],[9,4,5],[10,2,3,9],[4,11,17],[13,0,1,6,12],[5,21,27],[12,10,16,22,23]],"t":88},{"n":6,"k":[[9,7,8],[13,22,23,29],[17,2,3,4,5],[8,18,19,25],[7,13,14],[12,0,1,6,12],[10,9,10,11],[10,15,21,27],[10,31,32,33],[5,20,26],[3,16,17],[9,24,30],[13,28,34,35]],"t":89},{"n":6,"k":[[7,19,25],[13,14,15,21],[8,28,34],[6,10,11],[8,20,26,27],[14,2,3,4,5],[8,8,9],[18,12,13,18,24],[12,30,31,32,33],[14,0,1,6,7],[7,29,35],[11,16,17,22,23]],"t":92},{"n":6,"k":[[9,18,24,30],[13,16,17,23],[14,9,10,15,21],[14,3,4,5,11],[13,26,32,33],[6,25,31],[7,6,7],[11,0,1,2],[13,22,27,28,34],[7,8,14],[4,29,35],[15,12,13,19,20]],"t":93},{"n":6,"k":[[9,15,16,22],[14,3,4,5,10],[12,11,17,23,29],[12,28,34,35],[16,12,13,14,19],[9,25,26,27],[9,18,24,30],[9,8,9],[7,0,6],[12,31,32,33],[7,20,21],[10,1,2,7]],"t":99},{"n":6,"k":[[13,2,8,14,20],[13,5,11,16,17],[7,28,34],[13,22,23,29,35],[15,12,13,18],[8,32,33],[5,0,1],[9,15,21,27],[15,3,4,9,10],[13,19,25,26],[8,24,30,31],[7,6,7]],"t":99},{"n":6,"k":[[13,12,18,19,25],[5,3,4],[6,23,29],[10,15,21,27],[12,13,14,20],[7,24,30],[15,26,31,32,33],[12,2,8,9,10],[7,5,11],[18,0,1,6,7],[13,28,34,35],[8,16,17,22]],"t":101},{"n":6,"k":[[5,0,1],[8,34,35],[16,2,7,8,13],[16,4,5,10,11],[10,17,23],[11,18,24],[3,16,22],[13,3,9,15,21],[11,14,19,20],[5,6,12],[9,25,30,31],[5,28,29],[14,26,27,32,33]],"t":101},{"n":6,"k":[[7,22,23],[9,24,30],[15,13,18,19,25],[14,3,4,5,10],[12,11,15,16,17],[9,31,32,33],[8,14,20],[11,2,8,9],[10,28,34],[6,21,26,27],[6,6,7,12],[8,29,35],[11,0,1]],"t":105},{"n":6,"k":[[16,4,5,10,11],[12,24,30,31],[7,6,12,13],[11,0,1,7],[7,14,20],[9,23,29,35],[5,21,27],[11,26,32,33],[14,15,16,17],[12,18,19,25],[8,22,28,34],[14,2,3,8,9]],"t":129},{"n":6,"k":[[14,2,6,7,8],[17,29,33,34,35],[9,22,23,28],[9,18,19],[11,14,20,26],[7,0,1],[10,9,15,21,27],[11,3,4],[6,25,31,32],[16,5,10,11,16,17],[5,12,13],[11,24,30]],"t":52},{"n":6,"k":[[7,28,33,34],[13,0,1,6,7],[12,22,23,29,35],[19,8,9,13,14,15],[4,24,30],[17,25,26,31,32],[13,2,3,4,5],[11,21,27],[14,12,18,19,20],[16,10,11,16,17]],"t":61},{"n":6,"k":[[20,30,31,32,33,34],[8,18,19],[9,21,22],[16,16,17,23,29,35],[11,2,3,4],[3,20,26],[17,0,1,6,7,12],[13,8,13,14,15],[6,24,25],[9,27,28],[14,5,9,10,11]],"t":62},{"n":6,"k":[[12,14,15,20],[8,31,32,33],[12,7,13,19],[16,6,12,18,24,30],[14,3,4,10,16],[7,8,9],[8,25,26,27],[8,21,22],[18,5,11,17,23,29],[11,28,34,35],[12,0,1,2]],"t":65},{"n":6,"k":[[18,16,17,23,29,35],[13,20,21,22,26],[9,27,28],[15,13,14,18,19],[10,0,6,12],[17,24,25,30,31,32],[19,1,2,3,4,5],[12,7,8,9,15],[6,33,34],[7,10,11]],"t":65},{"n":6,"k":[[18,15,21,22,28,34],[14,11,16,17,23],[8,1,2,8],[7,26,27],[15,14,18,19,20],[19,3,4,5,9,10],[7,29,35],[10,0,6],[9,7,12,13],[11,24,25,30,31],[8,32,33]],"t":66},{"n":6,"k":[[12,0,1,2],[3,9,15],[16,3,4,10,16],[9,30,31,32],[10,12,18,24],[9,26,27],[9,6,7,8],[13,13,19,25],[5,22,28],[18,5,11,17,23,29],[12,33,34,35],[10,14,20,21]],"t":68},{"n":6,"k":[[7,10,16],[11,13,18,19],[12,6,7,12],[12,24,25,30],[16,2,8,14,15],[3,0,1],[18,17,23,28,29,35],[16,20,21,22,26,27],[14,31,32,33,34],[17,3,4,5,9,11]],"t":73},{"n":6,"k":[[17,8,9,10,14,15],[20,0,1,6,7,12],[6,13,18,19],[11,25,26,31],[15,29,32,33,34,35],[18,20,21,27,28],[13,2,3,4,5],[19,11,16,17,22,23],[7,24,30]],"t":74},{"n":6,"k":[[18,22,23,28,29,35],[12,20,25,26],[12,4,5,11,17],[10,2,7,8,13],[11,0,1],[12,32,33,34],[12,6,12,18,19],[12,3,9,10],[12,24,30,31],[15,14,15,16,21,27]],"t":74},{"n":6,"k":[[16,18,19,20,24,25],[20,0,1,7,8,9],[12,4,5,11,17],[14,23,29,35],[15,30,31,32,33,34],[15,10,16,22,28],[8,21,26,27],[9,13,14,15],[7,6,12],[10,2,3]],"t":77},{"n":6,"k":[[7,6,12],[5,24,30],[14,8,9,14,15],[8,28,34,35],[14,4,5,11],[3,10,16],[11,27,33],[12,0,1,2,3],[9,7,13],[15,18,19,20,25,31],[18,17,21,22,23,29],[10,26,32]],"t":82},{"n":6,"k":[[16,18,19,24,30],[13,8,13,14,20],[15,4,5,11],[3,25,26],[15,23,29,33,34,35],[16,0,1,6,7,12],[3,9,10],[10,31,32],[20,15,21,22,27,28],[7,16,17],[8,2,3]],"t":89},{"n":6,"k":[[18,0,1,2,3,6],[8,7,13,14],[14,12,18,24,30],[12,8,9,15],[6,32,33],[10,4,10,16],[6,20,26],[14,5,11,17,23],[16,28,29,34,35],[11,21,22,27],[11,19,25,31]],"t":98},{"n":6,"k":[[11,14,15,16,17],[18,0,6,12,18],[11,20,21,22],[8,3,8,9],[17,4,5,10,11],[12,23,29,35],[7,27,28],[8,1,2,7],[10,24,25,30,31],[16,26,32,33,34],[8,13,19]],"t":102},{"n":6,"k":[[12,0,1,6],[17,22,27,28,29],[6,5,10,11],[12,16,17,23],[12,12,18,19,25],[12,7,8,13],[12,24,30,31],[10,9,14,15],[12,20,21,26],[11,2,3,4],[10,32,33,34,35]],"t":107},{"n":6,"k":[[9,23,28,29],[5,18,24],[5,32,33],[11,20,26],[18,11,16,17,22],[17,0,1,2,6,12],[9,34,35],[12,7,8,13],[16,3,4,5,9,10],[13,19,25,30,31],[11,14,15,21,27]],"t":134},{"n":6,"k":[[12,7,13,14],[18,8,9,15,21,27],[7,19,20],[8,0,1],[8,2,3],[19,23,28,29,34,35],[7,6,12,18],[10,4,5,10,11],[10,24,25,26],[13,16,17,22],[14,30,31,32,33]],"t":139},{"n":6,"k":[[8,4,5],[8,21,22,27],[12,23,29,35],[13,18,19,25],[7,0,6],[16,28,32,33,34],[12,10,11,17],[13,3,9,15,16],[9,12,13,14],[9,24,30,31],[14,1,2,7,8],[5,20,26]],"t":167},{"n":6,"k":[[14,10,11,16,17],[13,7,8,9,15],[11,3,4,5],[12,0,1,2,6],[9,23,29,35],[5,20,21],[14,12,13,14,18],[17,19,25,26,27],[10,31,32,33],[12,22,28,34],[9,24,30]],"t":241},{"n":9,"k":[[12,49,50,51,52],[13,37,45,46],[17,15,24],[15,7,8,17],[20,18,27,36],[15,66,75],[8,3,4],[21,55,56,65,74],[10,30,39],[4,0,9],[8,33,34],[15,13,14,23],[13,19,20],[16,60,61],[24,31,32,40,41],[13,5,6],[12,62,71,79,80],[10,1,2],[14,58,59,67],[7,54,63,64],[17,28,29,38,47],[17,68,69,70],[4,42,43],[10,48,57],[16,44,53],[14,10,11,12],[14,76,77,78],[12,21,22],[17,72,73],[11,26,35],[6,16,25]],"t":197},{"n":9,"k":[[13,71,80],[15,72,73],[13,32,41],[14,21,30],[9,74,75],[24,14,23,24],[13,63,64,65,66],[6,60,69],[16,42,50,51],[10,4,13],[10,26,35],[14,27,36,37],[7,22,31],[12,70,78,79],[7,28,29],[24,5,6,7,15],[9,1,2],[22,10,11,19,20],[21,47,48,56,57],[19,67,76,77],[3,3,12],[14,61,62],[15,54,55],[6,44,53],[7,33,34],[17,8,16,17,25],[8,45,46],[14,0,9,18],[6,59,68],[16,38,39],[10,43,52],[11,40,49,58]],"t":226},{"n":9,"k":[[20,40,48,49,58],[8,30,39],[15,4,5,13,22],[3,1,2],[24,62,71,80],[23,3,12,21],[9,31,32],[14,65,74],[11,56,57,66],[27,24,25,33,34],[5,72,73],[21,45,54,55],[10,10,11],[12,19,20],[12,6,15,16],[10,70,79],[15,38,46,47],[10,68,77],[3,35,44],[20,67,75,76],[8,36,37],[11,28,29],[19,41,42,43],[11,50,59],[17,0,9],[9,18,27],[10,52,53,61],[7,14,23],[19,7,8,17,26],[5,63,64],[9,51,60],[8,69,78]],"t":232},{"n":9,"k":[[10,53,62,71],[13,52,61,70],[13,72,73,74],[14,36,45,54],[9,58,59,60],[18,42,43,51],[8,5,6,7],[23,57,66,67],[12,37,38],[22,78,79,80],[14,68,69,77],[26,13,14,22,23],[15,46,55],[11,33,34],[9,0,9],[8,3,4],[10,41,50],[12,31,32,40],[9,20,29,30],[22,16,25,26],[8,12,21],[5,75,76],[7,10,11],[18,63,64,65],[4,47,56],[8,15,24],[10,35,44],[11,18,27],[20,39,48,49],[10,19,28],[10,8,17],[16,1,2]],"t":238},{"n":9,"k":[[9,53,62],[13,48,49],[14,50,59,60,69],[13,4,5,13,14],[8,36,37],[7,45,54],[17,9,10,19],[13,52,61],[7,21,30],[14,0,1],[10,39,40],[8,18,27],[9,15,16],[14,22,31],[5,73,74],[8,35,44],[8,57,58,67],[10,79,80],[22,66,75,76],[13,6,7,8],[13,42,51],[17,2,3,11,12],[24,55,64,65],[13,34,43],[12,23,24],[13,32,33,41],[15,68,77,78],[10,70,71],[24,38,46,47,56],[18,20,28,29],[18,17,25,26],[6,63,72]],"t":245},{"n":9,"k":[[15,47,48,49,56],[18,64,65,74],[7,78,79,80],[18,36,37,45],[11,5,6],[20,42,43,51],[17,40,41,50],[8,26,35],[17,58,67,75,76],[9,12,21],[11,33,34],[15,72,73],[14,30,38,39],[7,18,27],[10,13,22],[10,8,17],[17,7,16],[8,52,61],[6,28,29],[15,44,53,62],[16,2,3,4],[23,60,69,70,71],[12,1,10,11],[11,59,68,77],[14,31,32],[10,0,9],[17,57,66],[16,19,20],[9,23,24,25],[7,14,15],[8,46,55],[9,54,63]],"t":249},{"n":9,"k":[[5,30,31],[5,23,32],[12,33,34,43],[13,16,25],[23,12,13,21,22],[9,3,4],[12,70,71],[4,45,46],[8,50,59],[10,69,78],[9,65,66],[17,0,1,2,9],[19,72,73,74,75],[5,58,67],[4,17,26],[23,54,55,63,64],[15,40,49],[12,56,57],[22,35,44,53],[19,68,76,77],[19,6,7,8],[5,19,20],[9,15,24],[17,10,11],[9,5,14],[23,28,29,37,38],[20,39,47,48],[17,52,61,62],[17,18,27,36],[7,79,80],[7,51,60],[9,41,42]],"t":263},{"n":9,"k":[[10,48,49],[20,69,78,79],[15,50,51,60],[10,16,25],[5,28,37],[19,33,34,35,42],[4,52,53],[13,22,31,32],[3,65,74],[12,64,72,73],[29,18,19,20,27],[21,75,76,77],[13,70,71,80],[10,1,10],[8,29,38],[11,36,45],[22,54,55,63],[7,5,14],[18,39,40,41],[9,11,12],[6,61,62],[13,17,26],[15,66,67,68],[16,15,23,24],[12,6,7,8],[21,46,47,56],[17,43,44],[4,0,9],[9,57,58,59],[9,21,30],[11,2,3],[13,4,13]],"t":266},{"n":9,"k":[[18,11,12,13],[20,51,52,53],[11,61,62],[17,45,46,54],[15,69,70,79],[14,22,31],[12,75,76],[7,77,78],[12,65,66,67],[5,19,28],[4,18,27],[15,4,5,6,14],[6,34,35],[12,36,37],[7,38,39,48],[23,58,59,60,68],[15,23,32],[9,9,10],[10,71,80],[23,63,72,73,74],[10,0,1],[13,42,43,44],[13,55,64],[14,15,24,33],[9,47,56,57],[11,2,3],[8,25,26],[17,7,16],[21,40,41,49,50],[9,8,17],[8,20,21],[17,29,30]],"t":270},{"n":9,"k":[[13,76,77,78],[9,21,22],[15,7,8,17],[10,4,5],[12,45,54],[12,43,44,52],[10,1,10],[14,2,11,20],[17,33,41,42],[18,3,12,13,14],[5,63,64],[17,40,48,49],[15,23,32],[12,30,31,39],[8,29,38],[15,18,27,36],[9,59,60],[15,0,9],[21,72,73,74,75],[17,67,68,69],[15,19,28,37],[8,50,51],[23,56,65,66],[18,16,25,34],[9,53,62],[6,61,70],[13,57,58],[12,46,47,55],[15,71,79,80],[7,6,15,24],[15,26,35]],"t":296},{"n":9,"k":[[11,33,42],[6,32,41],[13,12,13,21,22],[22,61,62,70,79],[13,6,15],[7,60,69],[11,43,51,52],[12,45,46],[23,7,16,25,34],[9,67,76],[9,28,36,37],[8,50,58,59],[8,3,4],[14,40,49],[11,56,57],[17,5,14],[20,29,30,31],[11,65,66],[12,2,10,11],[13,8,17,26],[9,71,80],[15,38,47],[7,18,27],[14,35,44,53],[19,54,55,63],[13,19,20],[7,74,75],[16,68,77,78],[17,0,1,9],[9,39,48],[17,64,72,73],[12,23,24]],"t":303},{"n":9,"k":[[14,63,72,73],[9,31,40],[7,8,17],[15,30,38,39,47],[14,69,70],[8,11,12],[15,56,65,66],[14,32,33],[8,5,6,7],[16,19,20,21],[18,44,51,52,53],[24,0,1,2],[9,27,36],[9,9,10,18],[6,28,29],[11,78,79,80],[15,37,46],[20,60,61,62,71],[8,3,4],[3,55,64],[15,14,15],[18,48,49,57],[10,76,77],[19,16,25,34],[10,26,35],[17,58,59,67,68],[7,23,24],[12,41,50],[14,45,54],[14,42,43],[12,13,22],[14,74,75]],"t":314},{"n":9,"k":[[22,48,49,57],[11,22,23],[6,44,53],[17,4,12,13],[13,2,3],[18,15,24,25],[9,39,40],[15,6,7,16],[10,63,72],[11,64,65,73],[14,54,55],[5,0,9],[13,76,77],[11,58,59,60],[22,30,31,32,41],[21,1,10,11,19],[22,38,47,56],[7,20,21,29],[6,8,17],[19,61,62,70,71],[13,33,42],[16,28,36,37],[13,26,35],[18,78,79,80],[11,50,51,52],[9,68,69],[14,66,67,74,75],[7,45,46],[11,5,14],[12,18,27],[9,34,43]],"t":315},{"n":9,"k":[[5,67,68],[20,50,58,59],[11,0,9],[15,57,66],[13,25,34],[9,1,10],[11,16,17],[7,64,73],[19,71,79,80],[10,61,70],[19,5,6,7,8],[16,2,3,4],[15,39,48],[17,42,43,51,52],[9,76,77],[17,27,36,37],[10,55,56],[12,18,19,28],[18,11,20,29,38],[14,65,74,75],[14,45,46,47],[15,54,63,72],[13,13,22,31],[15,14,23,32],[17,40,41,49],[21,15,24,33],[5,53,62],[15,60,69,78],[12,26,35,44],[11,12,21,30]],"t":316},{"n":9,"k":[[12,48,49,50],[12,38,39,40],[14,64,65],[12,56,57],[8,3,4],[9,13,22],[22,68,76,77],[9,58,59,60],[11,27,28],[17,54,55,63,72],[8,43,52],[5,18,19],[8,0,1],[12,69,70,71],[8,73,74,75],[20,78,79,80],[19,45,46,47],[21,41,42,51],[12,14,23,32],[13,2,11],[12,36,37],[12,17,26],[5,20,29],[11,66,67],[14,53,61,62],[21,12,21,30,31],[9,16,25,34],[11,7,8],[16,9,10],[18,15,24,33],[11,35,44],[13,5,6]],"t":317},{"n":9,"k":[[25,1,2,10,11],[10,6,7],[24,8,17,26,35],[16,0,9,18,27],[8,61,62],[4,16,25],[11,24,33],[16,47,48,57],[7,55,56],[10,3,12,21],[12,49,50,51],[10,66,75],[19,59,60,68],[10,64,73],[3,77,78],[11,4,5,13],[25,38,39,40,41],[12,29,30],[20,58,67,76],[14,45,46],[5,19,20],[11,69,70],[10,31,32],[15,71,79,80],[11,28,36,37],[21,54,63,72],[18,34,42,43],[11,44,52,53],[7,65,74],[16,22,23],[13,14,15]],"t":318},{"n":9,"k":[[9,34,43],[8,21,22],[6,3,12],[24,15,16,24,25],[12,51,59,60],[5,30,31],[4,52,61],[6,73,74],[17,78,79,80],[9,37,46],[9,18,27],[9,36,45],[17,41,42],[7,39,40],[8,26,35],[17,9,10,19,28],[12,69,70,71],[16,49,50,58],[13,7,8,17],[17,44,53,62],[16,13,14,23],[21,4,5,6],[15,75,76],[16,57,66,67],[14,0,1,2],[17,47,48],[18,55,56,65],[21,54,63,64,72],[9,29,38],[14,32,33],[5,68,77],[14,11,20]],"t":318},{"n":9,"k":[[7,46,55],[9,33,42],[10,53,62],[10,2,3],[15,69,78,79],[16,26,35,44],[10,51,60],[21,49,50,59],[9,14,23],[19,66,75,76],[12,54,63,72],[14,12,21],[10,25,34],[12,4,5,13],[12,22,31,40],[21,43,52,61],[11,15,16,24],[12,30,39,48],[9,58,67],[23,64,73,74],[9,36,45],[13,1,10],[15,27,28,29],[9,68,77],[8,37,38],[7,11,19,20],[7,70,71,80],[17,47,56,57,65],[10,32,41],[12,6,7],[22,0,9,18],[14,8,17]],"t":326},{"n":9,"k":[[5,28,29],[15,47,56],[14,14,23],[12,15,16],[7,3,12],[11,57,58],[10,9,18],[9,65,74],[16,76,77,78,79],[19,66,67,68,75],[12,0,1,2],[16,4,13,22],[15,40,48,49],[8,60,69],[23,10,11,19,20],[12,17,25,26],[5,24,33],[11,42,51],[15,27,36,37],[19,21,30,38,39],[12,54,55,63],[8,5,6],[15,45,46],[11,34,43],[23,70,71,80],[5,61,62],[18,41,50,59],[14,7,8],[15,64,72,73],[6,52,53],[13,35,44],[11,31,32]],"t":335},{"n":9,"k":[[12,18,27],[9,69,70],[13,4,12,13],[10,32,41],[13,51,52],[21,46,47,55,56],[4,77,78],[10,60,61],[9,25,26],[18,33,42,43],[18,66,67,68],[7,28,29],[18,8,16,17],[18,49,50,58,59],[20,2,3,11],[18,36,37,38],[22,44,53,62,71],[6,48,57],[4,34,35],[5,0,9],[16,19,20,21],[13,45,54],[7,6,7],[12,22,23,24],[16,74,75,76],[12,64,65],[20,5,14,15],[13,79,80],[13,63,72,73],[7,1,10],[9,31,40],[12,30,39]],"t":348},{"n":9,"k":[[15,46,47],[17,36,37,45,54],[24,7,8,17],[26,69,70,78,79],[8,2,11],[13,12,13,22],[15,10,19,20],[11,56,65],[12,61,62,71,80],[7,51,52,53],[12,39,48],[24,0,1,9,18,27],[20,3,4,5],[29,21,28,29,30,38],[27,49,57,58,59,60],[11,14,23,32],[22,67,68,76,77],[22,16,25,26,34,35],[20,42,43,44],[17,6,15,24,33],[15,31,40,41,50],[18,55,64,73,74],[8,63,72],[12,66,75]],"t":187},{"n":9,"k":[[14,0,9,18],[16,48,49,58],[20,55,64,65,74],[10,14,15],[16,27,36,45,54],[19,67,68,77],[33,2,11,20,28,29],[26,3,12,21,30,39],[19,69,78,79,80],[22,51,59,60],[9,46,47],[21,23,32,40,41,50],[9,37,38],[18,24,25,33,42],[14,1,10,19],[13,66,75,76],[5,5,6],[19,7,8,16,17],[6,56,57],[17,43,52,61],[16,63,72,73],[26,4,13,22,31],[11,26,34,35],[26,44,53,62,70,71]],"t":253},{"n":9,"k":[[3,45,54],[27,41,42,50,51],[17,14,23,32,33],[22,20,27,28,29],[29,9,10,11,18,19],[9,75,76],[12,36,37],[8,63,72],[17,52,53],[15,66,67],[17,15,24,25,26],[14,38,46,47,55],[15,61,68,69,70],[32,56,64,65,73,74],[7,30,39],[19,77,78,79,80],[14,31,40,49],[16,34,35,43,44],[12,13,21,22],[23,5,6,7,16],[10,62,71],[27,48,57,58,59,60],[15,0,1,2],[16,3,4,12],[9,8,17]],"t":291},{"n":9,"k":[[15,10,11,12],[24,62,69,70,71,80],[17,45,46,55],[16,59,60,61],[18,67,68,76],[9,77,78,79],[25,6,7,8,16,17],[12,13,22,31],[26,18,27,28,29,30],[24,36,37,38],[19,47,56,64,65,73],[21,0,1,2,3,9],[19,57,58,66],[4,39,40],[7,25,26],[11,54,63,72],[23,41,50,51],[10,42,43,52],[23,4,5,14,15],[11,23,24],[19,35,44,53],[13,74,75],[14,32,33,34],[7,48,49],[18,19,20,21]],"t":314},{"n":9,"k":[[22,23,24,32,33],[19,15,16,25,34],[14,44,53,62],[25,27,28,36,37],[17,72,73,74,75],[22,4,5,6,7,8],[15,20,29,38,47],[18,30,31,40],[23,70,71,80],[13,67,76,77],[10,54,63],[24,12,13,14,21,22],[21,41,42,43,51],[16,2,3,11],[14,9,10],[22,45,46,55,56],[14,17,26,35],[22,50,59,68,69],[15,64,65,66],[25,39,48,49,57,58],[7,18,19],[8,52,60,61],[8,78,79],[11,0,1]],"t":320},{"n":9,"k":[[19,5,6,7,15],[17,32,41],[28,8,16,17,24,25],[22,60,61,69,78],[21,31,40,48,49],[10,58,59,68],[15,12,13,14,22,23],[16,26,34,35],[28,44,53,62,71,80],[23,2,3,4,11],[23,27,36,45,54,55],[19,19,20,21],[15,38,39,47],[23,57,66,67],[18,28,29,30,37,46],[8,76,77],[10,33,42],[17,72,73,74,75],[16,9,10,18],[11,0,1],[18,43,50,51,52],[4,70,79],[13,56,65],[11,63,64]],"t":332},{"n":9,"k":[[25,13,14,22,23,31],[12,11,12],[17,5,6],[26,45,54,63,72],[18,8,17,26,35],[10,15,24],[11,20,21],[18,9,18,27,36,37],[9,3,4],[10,70,71],[18,7,16,25,34],[29,57,58,67,68,69],[22,53,59,60,61,62],[9,66,75],[21,46,55,64,65],[14,50,51],[12,30,39,48],[17,78,79,80],[26,33,42,43,44,52],[5,73,74],[22,29,38,47,56],[12,0,1,2],[17,10,19,28],[18,32,40,41,49],[7,76,77]],"t":338},{"n":9,"k":[[18,30,38,39,48],[17,47,56,57],[14,0,1,2,11],[11,23,32],[7,18,27],[10,14,15],[9,52,53],[25,3,4,5,12,13],[20,41,42,50,51],[28,6,7,8,17,26],[16,68,69,70],[5,60,61],[27,65,66,67,73,74],[13,63,64,72],[32,28,36,37,45,46],[11,58,59],[14,62,71,80],[12,40,49],[13,16,24,25],[17,21,22,31],[24,75,76,77,78,79],[9,54,55],[29,9,10,19,20,29],[24,33,34,35,43,44]],"t":342},{"n":9,"k":[[30,61,62,71,79,80],[25,58,66,67,74,75],[13,31,40],[17,7,8],[20,0,1,2,9,18],[16,64,65],[17,34,42,43],[11,41,50],[25,59,68,76,77,78],[30,12,13,14,22,23],[19,27,36,45],[14,17,26,35,44],[5,32,33],[14,11,20,21],[14,3,4,5],[29,10,19,28,29,30],[19,51,52,53],[11,39,48,49],[21,6,15,16,24,25],[5,56,57],[14,37,38,47],[10,60,69,70],[16,54,63,72,73],[10,46,55]],"t":350},{"n":9,"k":[[5,17,26],[10,69,70],[16,64,72,73],[31,65,66,67,74,75],[20,32,33,34,35],[10,54,55,63],[28,15,16,23,24,25],[23,45,46,47,56,57],[12,76,77,78,79],[10,48,49],[20,50,58,59,68],[6,3,12],[14,7,8],[25,13,14,22,31],[13,40,41,42],[22,43,44,52,53],[19,61,62,71,80],[23,18,27,28],[13,4,5,6],[24,29,36,37,38],[17,0,1,9],[20,2,10,11,19,20],[9,21,30,39],[15,51,60]],"t":350},{"n":9,"k":[[14,49,50,59,60],[11,7,8],[13,17,26],[11,68,77,78],[24,58,67,75,76],[15,29,30,38,39],[19,4,13,14,15],[22,27,28,36,37],[5,16,25],[19,3,12,21],[22,33,42,43,51,52],[15,5,6],[11,0,1,9],[19,47,48,57,65,66],[27,34,35,44,53,62],[15,2,10,11],[17,45,46,54],[23,61,69,70],[14,71,79,80],[5,63,64],[14,55,56],[22,22,23,24,31,32],[11,40,41],[19,18,19,20],[18,72,73,74]],"t":385},{"n":9,"k":[[26,32,33,34,41],[16,78,79,80],[31,27,28,29,38,47],[12,15,24,25,26],[19,22,31,39,40],[13,52,61],[10,35,44,53],[11,68,77],[10,14,23],[15,11,20,21,30],[19,58,66,67,75,76],[16,51,60,69],[17,64,65,74],[23,6,7,8],[15,1,2,3],[10,16,17],[15,62,70,71],[35,48,49,50,57,59],[24,54,63,72,73],[5,42,43],[16,4,5,12,13],[14,36,37,45,46],[14,18,19],[15,0,9,10],[4,55,56]],"t":403},{"n":9,"k":[[9,77,78,79],[12,52,61,62],[24,34,35,44,53],[19,2,3,4],[21,59,68,69],[25,29,30,38,39],[11,70,71,80],[5,1,10],[20,37,45,46],[29,33,42,43,51,60],[14,18,19],[8,54,55],[5,0,9],[23,5,14,15,24],[24,56,57,66,75],[9,47,48],[24,23,32,41,49,50],[8,27,28,36],[26,6,7,8,16,25],[7,12,13],[25,63,72,73,74],[7,58,67,76],[10,64,65],[17,21,22,31,40],[14,11,20],[9,17,26]],"t":412},{"n":9,"k":[[5,7,8],[24,43,44,51,52,53],[18,50,59,60],[12,46,55,64],[32,0,1,9,18,27],[19,19,20,28,29],[11,32,41],[15,61,62,69,70],[22,71,78,79,80],[7,36,37],[15,21,30,39,40,49],[15,2,3,4],[19,14,15,24],[17,10,11,12,13],[19,58,67,75,76],[21,63,72,73,74],[19,22,23,31],[13,17,26],[11,45,54],[13,68,77],[9,5,6],[21,33,34,35,42],[18,48,57,66],[22,38,47,56,65],[8,16,25]],"t":422},{"n":9,"k":[[5,35,44],[11,53,62],[23,1,10,19,28],[27,34,40,41,42,43],[16,17,25,26],[9,64,73],[15,54,63,72],[19,2,3,12],[6,4,13,14],[17,37,46,47],[6,69,78],[10,21,30],[12,11,20,29],[30,61,70,71,79,80],[14,65,74],[11,5,6],[26,59,60,66,67,68],[9,0,9],[7,55,56],[25,7,8,15,16,24],[11,22,23],[19,75,76,77],[21,18,27,36,45],[14,38,39,48,57],[23,49,50,51,52,58],[19,31,32,33]],"t":424},{"n":9,"k":[[20,5,6,14,15],[6,27,28],[12,1,2,11],[14,30,31],[26,66,75,76,77,78],[25,47,56,57,65,74],[23,63,64,72,73],[19,21,22,23,24],[27,60,61,69,70,79],[16,44,53,62],[22,3,4,12,13],[12,32,33],[15,10,19,20],[18,0,9,18],[12,42,43],[12,26,34,35],[22,36,37,46,55],[16,16,17,25],[12,29,38,39],[10,50,51,52],[7,40,41],[9,71,80],[10,7,8],[5,45,54],[25,58,59,67,68],[10,48,49]],"t":424},{"n":9,"k":[[26,2,3,4,11,12],[18,42,51,60,61],[23,62,69,70,71,78],[10,75,76],[18,54,55,64],[13,47,48],[8,1,10],[17,5,14,15,24],[15,79,80],[20,0,9,18,19],[15,63,72,73,74],[13,56,57,65],[23,13,21,22,23],[18,35,44,52,53],[15,27,28,36],[22,32,33,34,43],[31,20,29,30,31,39],[5,37,38],[24,6,7,16,25],[22,66,67,68,77],[8,8,17,26],[22,40,49,58,59],[13,45,46],[6,41,50]],"t":447},{"n":9,"k":[[20,19,27,28],[10,1,10],[21,41,50,58,59],[31,12,20,21,29,30],[9,0,9,18],[23,5,13,14],[13,40,48,49],[13,52,61],[14,45,46,47],[11,6,15],[15,36,37,38,39],[14,78,79,80],[13,56,57],[11,75,76],[16,54,55,63,64],[24,65,72,73,74],[14,53,62],[3,34,35],[14,31,32,33],[7,66,67],[17,22,23,24],[21,8,17,25,26],[18,60,69,70,71],[7,68,77],[5,7,16],[16,2,3,4,11],[25,42,43,44,51]],"t":460},{"n":9,"k":[[7,11,20],[20,0,1,9,10],[17,58,59],[20,8,17,25,26],[18,65,66,67],[10,39,48,49],[20,2,3,4,12],[15,19,28],[12,7,16],[16,46,55,64],[7,56,57],[8,54,63],[19,24,33,34],[13,60,68,69],[15,41,42,43],[11,13,14,15],[9,18,27],[12,5,6],[16,35,44,53],[7,70,79],[6,72,73],[24,21,22,30,31,40],[17,29,37,38,47],[16,62,71,80],[33,74,75,76,77,78],[16,50,51,52,61],[13,36,45],[8,23,32]],"t":523},{"n":9,"k":[[19,78,79,80],[19,57,58,66,67],[14,3,4,5,12],[8,8,17],[6,61,62],[32,21,30,39,40,48],[15,49,50,51,60],[26,59,68,69,70,71],[12,0,9],[9,43,52],[9,72,73,74],[19,47,56,65],[12,1,10,19],[17,75,76,77],[20,18,27,36],[22,13,14,22,23],[8,31,32],[9,7,16],[22,34,35,44,53],[23,54,55,63,64],[9,41,42],[21,28,37,38,45,46],[19,2,11,20,29],[14,25,26],[21,6,15,24,33]],"t":526}];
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
const GAME = {
  id: 'killer-sudoku', title: 'Killer Sudoku', count: COUNT, per: PER, packs: PACKS,
  how: ['Fill the grid so every row, column and box holds each digit once, like Sudoku.', 'Each dashed cage shows its total in the corner. Its digits add up to that total and never repeat inside the cage.', 'Tap a square, then a digit. Turn on Notes to jot small candidates.'],
  make: makeLevel,
  fresh: pz => ({ v: new Array(pz.n * pz.n).fill(0), m: new Array(pz.n * pz.n).fill(0) }),
  solved: (pz, st) => solvedBy(pz, st.v),
  stats: (pz, st) => [['Filled', st.v.filter(x => x).length + '/' + pz.n * pz.n]],
  start(S) { S.ui = { sel: -1, notes: false }; },
  buttons: numButtons,
  hint(pz, st) {
    const c = ctxOf(pz), sol = logicSolve(pz, 7).v;
    const cand = candFromBoard(pz.n, c.peers, st.v, c.base);
    const h = hintCand(st, cand, c.peers, c.techs, sol, c.given, (k, cd) => 'Rows, columns, boxes and the cage rule leave only one digit here: ' + digits(cd[k])[0] + '.');
    return h;
  },
  draw(g, w, h, S) {
    const { pz, st, ui } = S, n = pz.n, col = S.col, c = ctxOf(pz);
    numGeo(S, w, h, n, 0);
    const { x0, y0, s, size } = S.geo, bad = conflicts(pz, st.v), [bh, bw] = BOX[n];
    g.fillStyle = '#fff'; g.fillRect(x0, y0, size, size);
    drawSel(g, S, (a, b) => ((a / n) | 0) === ((b / n) | 0) || a % n === b % n || boxOf(n, a) === boxOf(n, b));
    drawGrid(g, S, 'rgba(26,26,26,.12)');
    drawNums(g, S, { bad: bad.cells, dy: .6, ndy: .06 });
    // boxes: heavy lines
    g.fillStyle = col.ink;
    for (let i = 0; i <= n; i += bw) g.fillRect(x0 + i * s - 1.25, y0, 2.5, size);
    for (let i = 0; i <= n; i += bh) g.fillRect(x0, y0 + i * s - 1.25, size, 2.5);
    // cages: dashed outline inside the squares, the total in the corner
    const ins = Math.max(3, Math.round(s * .09));
    g.lineWidth = 1.3; g.setLineDash([3, 3]);
    for (let k = 0; k < n * n; k++) {
      const r = (k / n) | 0, cc = k % n, id = c.cageId[k], px = x0 + cc * s, py = y0 + r * s;
      const U = r === 0 || c.cageId[k - n] !== id, D = r === n - 1 || c.cageId[k + n] !== id, L = cc === 0 || c.cageId[k - 1] !== id, R = cc === n - 1 || c.cageId[k + 1] !== id;
      g.strokeStyle = bad.cages.has(id) ? col.red : 'rgba(26,26,26,.75)';
      g.beginPath();
      if (U) { g.moveTo(px + (L ? ins : 0), py + ins); g.lineTo(px + s - (R ? ins : 0), py + ins); }
      if (D) { g.moveTo(px + (L ? ins : 0), py + s - ins); g.lineTo(px + s - (R ? ins : 0), py + s - ins); }
      if (L) { g.moveTo(px + ins, py + (U ? ins : 0)); g.lineTo(px + ins, py + s - (D ? ins : 0)); }
      if (R) { g.moveTo(px + s - ins, py + (U ? ins : 0)); g.lineTo(px + s - ins, py + s - (D ? ins : 0)); }
      g.stroke();
    }
    g.setLineDash([]);
    g.textAlign = 'left'; g.textBaseline = 'top';
    c.cages.forEach((cg, i) => {
      const k = Math.min(...cg.cells), px = x0 + (k % n) * s, py = y0 + ((k / n) | 0) * s;
      g.fillStyle = bad.cages.has(i) ? col.red : col.ink; g.font = `700 ${Math.round(s * (n > 6 ? .22 : .25))}px system-ui,sans-serif`;
      const txt = String(cg.sum), tw = g.measureText(txt).width;
      g.fillStyle = '#fff'; g.fillRect(px + ins + 1, py + ins - 1, tw + 3, s * (n > 6 ? .24 : .27)); g.fillStyle = bad.cages.has(i) ? col.red : col.ink;
      g.fillText(txt, px + ins + 2, py + ins);
    });
    g.strokeStyle = col.ink; g.lineWidth = 2.5; g.strokeRect(x0, y0, size, size);
    drawSelBox(g, S);
    drawPad(g, S, st);
  },
  bind(cv, S) { return numBind(cv, S, { given: k => ctxOf(S.pz).base[k] === bit(ctxOf(S.pz).cages[ctxOf(S.pz).cageId[k]].sum) && ctxOf(S.pz).cages[ctxOf(S.pz).cageId[k]].cells.length === 1, peers: k => ctxOf(S.pz).peers[k] }); },
  key: numKey
};

const SPEC = {
  id: 'killer-sudoku', title: 'Killer Sudoku', tagline: 'Sudoku where cages add up', cat: 'puzzle', kind: 'solo',
  how: 'Fill the grid with Sudoku rules. Each dashed cage shows the total of its digits, and a digit never repeats inside a cage. 120 levels from 4 x 4 to 9 x 9.',
  colors: ['#4d8a5c', '#1f3a27'], players: { min: 1, max: 1 }, modes: [],
  cover() {
    const sol = ['1234', '3412', '2143', '4321'];
    const cage = ['aabb', 'cdde', 'cffe', 'ggee'.replace('ee', 'hh')];
    const sums = { '0,0': 4, '0,2': 5, '1,0': 5, '1,1': 7, '1,3': 3, '2,1': 6, '3,0': 6, '3,2': 5, '2,3': 3 };
    const P = 80, O = 96;
    let t = '';
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) t += `<rect x="${O + c * P}" y="${O + r * P}" width="${P}" height="${P}" fill="#fff" stroke="#d9d4c8" stroke-width="1.5"/>`;
    const I = 7;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const id = cage[r][c], x = O + c * P, y = O + r * P, U = !r || cage[r - 1][c] !== id, D = r === 3 || cage[r + 1][c] !== id, L = !c || cage[r][c - 1] !== id, R = c === 3 || cage[r][c + 1] !== id;
      const ln = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#1a1a1a" stroke-width="2.5" stroke-dasharray="7 6"/>`;
      if (U) t += ln(x + (L ? I : 0), y + I, x + P - (R ? I : 0), y + I);
      if (D) t += ln(x + (L ? I : 0), y + P - I, x + P - (R ? I : 0), y + P - I);
      if (L) t += ln(x + I, y + (U ? I : 0), x + I, y + P - (D ? I : 0));
      if (R) t += ln(x + P - I, y + (U ? I : 0), x + P - I, y + P - (D ? I : 0));
      if ((r * 4 + c) % 3 === 1) t += `<text x="${x + P / 2}" y="${y + 56}" text-anchor="middle" font-family="Georgia,serif" font-weight="600" font-size="40" fill="#2a4f7c">${sol[r][c]}</text>`;
      if (sums[r + ',' + c]) t += `<text x="${x + 13}" y="${y + 29}" font-family="system-ui,sans-serif" font-weight="700" font-size="21" fill="#1a1a1a">${sums[r + ',' + c]}</text>`;
    }
    t += `<rect x="${O + 2 * P - 2}" y="${O}" width="4" height="${4 * P}" fill="#1a1a1a"/><rect x="${O}" y="${O + 2 * P - 2}" width="${4 * P}" height="4" fill="#1a1a1a"/>`;
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}<rect x="${O}" y="${O}" width="${4 * P}" height="${4 * P}" fill="none" stroke="#1a1a1a" stroke-width="5"/></svg>`;
  },
  mount(el, ctx) { return mountShell(el, ctx, GAME); }
};
SPEC.logic = { COUNT, PER, DATA, params, solutions, logicSolve, conflicts, solvedBy, generate, generateLevel, makeLevel, unpack, ctxOf, boxOf, BOX };
if (typeof document !== 'undefined') Arcade.css(shellCss('killer-sudoku'));
Arcade.register(SPEC);
})();
