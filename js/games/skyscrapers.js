(function () {
'use strict';
/* ---------------- rules ---------------- */
// Put a building of height 1..n in every square, one of each height per row and column. A clue on the edge counts how
// many buildings you can see looking along that row or column: taller buildings hide the shorter ones behind them.
// A puzzle is { n, c: string of 4n digits: top, bottom, left, right; '0' = no clue }.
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

const seen = a => { let m = 0, c = 0; for (const x of a) if (x > m) { m = x; c++; } return c; };
const SIDE = ['top', 'bottom', 'left', 'right'];
// the squares along the line a clue looks down, nearest first
const lineOf = (n, i) => { const s = (i / n) | 0, j = i % n; return Array.from({ length: n }, (_, t) => s === 0 ? t * n + j : s === 1 ? (n - 1 - t) * n + j : s === 2 ? j * n + t : j * n + (n - 1 - t)); };
const CACHE = new Map();
function ctxOf(pz) {
  const key = pz.n + pz.c;
  let c = CACHE.get(key);
  if (c) return c;
  const n = pz.n, peers = [], units = [], clue = Array.from(pz.c, Number);
  for (let r = 0; r < n; r++) { units.push({ name: 'row ' + (r + 1), cells: Array.from({ length: n }, (_, i) => r * n + i) }); units.push({ name: 'column ' + (r + 1), cells: Array.from({ length: n }, (_, i) => i * n + r) }); }
  for (let k = 0; k < n * n; k++) { const r = (k / n) | 0, cc = k % n, p = []; for (let i = 0; i < n; i++) { if (i !== cc) p.push(r * n + i); if (i !== r) p.push(i * n + cc); } peers.push(p); }
  const lines = []; clue.forEach((v, i) => { if (v) lines.push({ i, v, cells: lineOf(n, i) }); });
  // every way to fill a line that shows `v` buildings and fits the candidates; returns the allowed digits per square
  const allowed = (cells, v, cand) => {
    const out = new Array(n).fill(0), pick = new Array(n);
    const go = (t, used, mx, cnt) => {
      if (cnt > v) return;
      if (t === n) { if (cnt === v) for (let q = 0; q < n; q++) out[q] |= 1 << (pick[q] - 1); return; }
      // not enough room left to reach v
      if (cnt + (n - t) < v) return;
      let m = cand[cells[t]] & ~used;
      while (m) { const b = m & -m; m ^= b; const d = 31 - Math.clz32(b) + 1; pick[t] = d; go(t + 1, used | b, Math.max(mx, d), cnt + (d > mx ? 1 : 0)); }
    };
    go(0, 0, 0, 0);
    return out;
  };
  const lineTech = { lvl: 3, find(cand) {
    for (const L of lines) {
      const ok = allowed(L.cells, L.v, cand), elim = [];
      L.cells.forEach((k, t) => { const e = cand[k] & ~ok[t]; if (e) elim.push([k, e]); });
      if (!elim.length) continue;
      const easy = L.v === 1 || L.v === n, side = SIDE[(L.i / n) | 0];
      const near = L.cells[0];
      const text = L.v === 1 ? 'A clue of 1 means the first building hides everything else, so it is the tallest, ' + n + '.'
        : L.v === n ? 'A clue of ' + n + ' means every building is seen, so they rise 1, 2, 3 and so on from the ' + side + '.'
        : 'Looking from the ' + side + ', a clue of ' + L.v + ' only works with some orders of heights. Checking them rules out ' + list(digits(elim[0][1])) + ' in one square of this line.';
      return { lvl: easy ? 1 : 3, text, because: L.cells.filter(k => !elim.some(e => e[0] === k)).concat([]), cells: elim.map(e => e[0]), elim, line: L.i };
    }
    return null;
  } };
  const techs = [lineTech].concat(unitTechs(units, { hs: 1, np: 4, hp: 5, nt: 6, ht: 7 })).sort((a, b) => a.lvl - b.lvl);
  c = { n, peers, units, lines, techs, clue, allowed, base: new Array(n * n).fill((1 << n) - 1) };
  CACHE.set(key, c); return c;
}
function solutions(pz, max) {
  const c = ctxOf(pz), n = pz.n, out = [];
  const prop = cand => {
    for (let guard = 0; guard < 60; guard++) {
      settle(cand, c.peers);
      if (cand.some(m => !m)) return false;
      let ch = false;
      for (const L of c.lines) { const ok = c.allowed(L.cells, L.v, cand); L.cells.forEach((k, t) => { if (cand[k] & ~ok[t]) { cand[k] &= ok[t]; ch = true; } }); }
      if (cand.some(m => !m)) return false;
      if (!ch) return true;
    }
    return true;
  };
  const go = cand => {
    if (!prop(cand)) return false;
    let best = -1, bc = 99;
    for (let k = 0; k < n * n; k++) { const p = popc(cand[k]); if (p > 1 && p < bc) { bc = p; best = k; } }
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
// rows and columns that repeat a height, clues that cannot be met
function conflicts(pz, v) {
  const n = pz.n, c = ctxOf(pz), bad = new Set(), badClue = new Set();
  for (let k = 0; k < n * n; k++) if (v[k]) for (const j of c.peers[k]) if (v[j] === v[k]) bad.add(k);
  for (const L of c.lines) {
    const seq = L.cells.map(k => v[k]);
    if (seq.every(x => x)) { if (seen(seq) !== L.v) badClue.add(L.i); }
    else {
      // already too many visible among the filled-in prefix
      let m = 0, cnt = 0; for (const x of seq) { if (!x) break; if (x > m) { m = x; cnt++; } }
      if (cnt > L.v) badClue.add(L.i);
    }
  }
  return { cells: bad, clues: badClue };
}
function solvedBy(pz, v) {
  if (v.some(x => !x)) return false;
  const c = conflicts(pz, v);
  return !c.cells.size && !c.clues.size;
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
  for (let tries = 0; tries < 80; tries++) {
    const sol = latin(n, rnd), clue = [];
    for (let i = 0; i < 4 * n; i++) clue.push(seen(lineOf(n, i).map(k => sol[k])));
    const mk = () => ({ n, c: clue.join('') });
    if (!logicSolve(mk(), par.cap) || solutions(mk(), 2).length !== 1) continue;
    let left = 4 * n;
    for (const i of shuffle(Array.from({ length: 4 * n }, (_, i) => i), rnd)) {
      if (left <= par.budget) break;
      const keep = clue[i]; clue[i] = 0;
      if (solutions(mk(), 2).length === 1 && logicSolve(mk(), par.cap)) left--; else clue[i] = keep;
    }
    const pz = mk(), lg = logicSolve(pz, par.cap);
    if (lg && lg.v.every((x, k) => x === sol[k])) return { pz, score: lg.score, top: lg.top, left };
  }
  return null;
}

/* ---------------- levels ---------------- */
const PER = 20, PACKS = ['4 x 4', '5 x 5', '5 x 5 harder', '6 x 6', '6 x 6 harder', '7 x 7'];
const PARAMS = [{ n: 4, cap: 3 }, { n: 5, cap: 3 }, { n: 5, cap: 5 }, { n: 6, cap: 3 }, { n: 6, cap: 6 }, { n: 7, cap: 6 }];
const BUDGET = [[12, 8], [16, 9], [11, 6], [20, 11], [14, 8], [24, 15]];
function params(level) {
  const pack = Math.floor((level - 1) / PER), pos = (level - 1) % PER, b = BUDGET[pack];
  return Object.assign({ budget: Math.round(b[0] + (b[1] - b[0]) * pos / (PER - 1)) }, PARAMS[pack]);
}
const generateLevel = (level, salt) => { const p = params(level), r = generate(level * 4813 + 29 + (salt | 0) * 100003, salt > 15 ? Object.assign({}, p, { cap: 7, budget: p.budget + 4 }) : p); return { n: r.pz.n, c: r.pz.c, t: r.score }; };
const unpack = d => ({ n: d.n, c: d.c, tier: d.t });
const DATA = [{"n":4,"c":"0104042120133200","t":10},{"n":4,"c":"2431010000321322","t":13},{"n":4,"c":"0412002222122103","t":14},{"n":4,"c":"1200010304023003","t":28},{"n":4,"c":"3100120320012020","t":33},{"n":4,"c":"0001201230120232","t":35},{"n":4,"c":"3130001020132000","t":36},{"n":4,"c":"0030021212034012","t":39},{"n":4,"c":"2133240021032021","t":40},{"n":4,"c":"2310000031322002","t":44},{"n":4,"c":"2300210340021222","t":46},{"n":4,"c":"0010123200202133","t":46},{"n":4,"c":"0212104030000032","t":46},{"n":4,"c":"2302003300212004","t":47},{"n":4,"c":"0200210310223100","t":48},{"n":4,"c":"2012300201220312","t":50},{"n":4,"c":"0123200101333000","t":52},{"n":4,"c":"0230212030220322","t":53},{"n":4,"c":"3001022330211230","t":56},{"n":4,"c":"0023232122143001","t":70},{"n":5,"c":"22410032502123203020","t":55},{"n":5,"c":"34200210335241202202","t":68},{"n":5,"c":"13003331321200000312","t":73},{"n":5,"c":"30012032002023100134","t":78},{"n":5,"c":"03232403240000000003","t":78},{"n":5,"c":"30000001424312000320","t":79},{"n":5,"c":"10342021230322231300","t":81},{"n":5,"c":"03412020222010301000","t":81},{"n":5,"c":"10243203101034000212","t":87},{"n":5,"c":"02031200102022000202","t":87},{"n":5,"c":"10300413020223230200","t":92},{"n":5,"c":"33002002043010000233","t":92},{"n":5,"c":"03221020133302000442","t":93},{"n":5,"c":"23100323212030434221","t":104},{"n":5,"c":"02312120423232104103","t":110},{"n":5,"c":"34201010203030002032","t":112},{"n":5,"c":"20300242002312222000","t":113},{"n":5,"c":"22302330420200324012","t":116},{"n":5,"c":"20302321023024023213","t":127},{"n":5,"c":"03040022030022304200","t":127},{"n":5,"c":"05010210000410021200","t":23},{"n":5,"c":"00000021321405022200","t":41},{"n":5,"c":"30000004520000000043","t":51},{"n":5,"c":"00243402201000500000","t":57},{"n":5,"c":"23001403102032400000","t":59},{"n":5,"c":"33010203024000023500","t":66},{"n":5,"c":"02340032000000040010","t":69},{"n":5,"c":"30400240000004031300","t":71},{"n":5,"c":"23012010302053000024","t":72},{"n":5,"c":"40403000000330100004","t":74},{"n":5,"c":"02404200320010000003","t":76},{"n":5,"c":"30040030100230020020","t":78},{"n":5,"c":"02020202050020000332","t":84},{"n":5,"c":"02030030053003200003","t":84},{"n":5,"c":"03040020040300202300","t":85},{"n":5,"c":"03300200000403010023","t":85},{"n":5,"c":"20030005030022004032","t":86},{"n":5,"c":"00422301031330200030","t":90},{"n":5,"c":"03030301034023000300","t":90},{"n":5,"c":"00031023000310303340","t":91},{"n":6,"c":"430000130300426200001004","t":81},{"n":6,"c":"022304554301120345002001","t":89},{"n":6,"c":"320040034002002300400024","t":118},{"n":6,"c":"251030005231200120402200","t":119},{"n":6,"c":"234410400321210336252201","t":124},{"n":6,"c":"053323320030035300000204","t":126},{"n":6,"c":"010500302030001334202302","t":127},{"n":6,"c":"004330400103025403300100","t":129},{"n":6,"c":"052020502442010232022013","t":136},{"n":6,"c":"320244352321200343340321","t":137},{"n":6,"c":"202402304000001532243030","t":141},{"n":6,"c":"330013210340402052023212","t":142},{"n":6,"c":"202244304210204044022512","t":149},{"n":6,"c":"424021221344602010123332","t":150},{"n":6,"c":"135002300403124223331522","t":151},{"n":6,"c":"420130102330322531203206","t":158},{"n":6,"c":"321043124032023040220013","t":160},{"n":6,"c":"201224004340240501330003","t":164},{"n":6,"c":"033020320300000250053303","t":168},{"n":6,"c":"320220200233405032100330","t":181},{"n":6,"c":"000303000031035303600000","t":92},{"n":6,"c":"005400501300023002030323","t":96},{"n":6,"c":"040400300043006022420030","t":104},{"n":6,"c":"642400004020040221000300","t":104},{"n":6,"c":"000440350030030350040003","t":121},{"n":6,"c":"040003402500001220322200","t":125},{"n":6,"c":"030040530402020500032120","t":130},{"n":6,"c":"534100002052030201000005","t":132},{"n":6,"c":"004300320310003030500400","t":133},{"n":6,"c":"042040003034230400300040","t":138},{"n":6,"c":"042020002323200000302333","t":141},{"n":6,"c":"022000004034040401022003","t":142},{"n":6,"c":"400400040032044000400003","t":144},{"n":6,"c":"300003422200030030023100","t":153},{"n":6,"c":"313020003032202000212050","t":155},{"n":6,"c":"502430030020023003202043","t":155},{"n":6,"c":"023024322000020330040330","t":162},{"n":6,"c":"032000003033312200203032","t":165},{"n":6,"c":"300340333004323002100303","t":172},{"n":6,"c":"404020030004320132023430","t":173},{"n":7,"c":"0355001003033041060321230406","t":170},{"n":7,"c":"4030400402004763202001200423","t":175},{"n":7,"c":"4400301312526360431221223623","t":177},{"n":7,"c":"4000104033642103340103230461","t":178},{"n":7,"c":"3053312210424253530122032502","t":190},{"n":7,"c":"2523042002070432003300013030","t":194},{"n":7,"c":"0120400030023004431032002051","t":194},{"n":7,"c":"1034044403001000323463235200","t":208},{"n":7,"c":"4031402144733230323002440312","t":213},{"n":7,"c":"2123340202204320640445202302","t":218},{"n":7,"c":"0030540434321030332060431620","t":222},{"n":7,"c":"3336120032150342052332251432","t":223},{"n":7,"c":"0222003003440310544324330000","t":226},{"n":7,"c":"2005316400005002032250530400","t":229},{"n":7,"c":"0244030323052502420042124303","t":230},{"n":7,"c":"0034502054210202025444543122","t":252},{"n":7,"c":"2122035354030221002443430300","t":267},{"n":7,"c":"2321322300613223204202247052","t":271},{"n":7,"c":"0204500324212300035044253040","t":280},{"n":7,"c":"2040435342432132132543354221","t":311}];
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
  id: 'skyscrapers', title: 'Skyscrapers', count: COUNT, per: PER, packs: PACKS,
  how: ['Put a building of every height in each row and column, no repeats.', 'A number on the edge says how many buildings you see looking in from there. Tall buildings hide shorter ones behind them.', 'Tap a square, then a number. Turn on Notes to jot small candidates.'],
  make: makeLevel,
  fresh: pz => ({ v: new Array(pz.n * pz.n).fill(0), m: new Array(pz.n * pz.n).fill(0) }),
  solved: (pz, st) => solvedBy(pz, st.v),
  stats: (pz, st) => [['Filled', st.v.filter(x => x).length + '/' + pz.n * pz.n]],
  start(S) { S.ui = { sel: -1, notes: false }; },
  buttons: numButtons,
  hint(pz, st) {
    const c = ctxOf(pz), sol = logicSolve(pz, 7).v, none = new Array(pz.n * pz.n).fill(0);
    const cand = candFromBoard(pz.n, c.peers, st.v, c.base);
    const h = hintCand(st, cand, c.peers, c.techs, sol, none, (k, cd) => 'Every other height is used in this row or column, so this square is ' + digits(cd[k])[0] + '.');
    return h;
  },
  draw(g, w, h, S) {
    const { pz, st, ui } = S, n = pz.n, col = S.col, c = ctxOf(pz);
    numGeo(S, w, h, n, .62);
    const { x0, y0, s, size } = S.geo, bad = conflicts(pz, st.v);
    g.fillStyle = '#fff'; g.fillRect(x0, y0, size, size);
    drawSel(g, S, (a, b) => ((a / n) | 0) === ((b / n) | 0) || a % n === b % n);
    drawGrid(g, S);
    drawNums(g, S, { bad: bad.cells });
    g.strokeStyle = col.ink; g.lineWidth = 2.5; g.strokeRect(x0, y0, size, size);
    // clues around the edge
    const hl = S.hint && S.hint.line != null ? S.hint.line : -1;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    c.clue.forEach((v, i) => {
      if (!v) return;
      const side = (i / n) | 0, j = i % n;
      const x = side < 2 ? x0 + (j + .5) * s : side === 2 ? x0 - s * .36 : x0 + size + s * .36, y = side >= 2 ? y0 + (j + .5) * s : side === 0 ? y0 - s * .36 : y0 + size + s * .36;
      const L = c.lines.find(l => l.i === i), seq = L.cells.map(k => st.v[k]), full = seq.every(q => q) && seen(seq) === v;
      if (i === hl) { g.fillStyle = 'rgba(227,178,60,.35)'; g.fillRect(x - s * .34, y - s * .3, s * .68, s * .6); }
      g.fillStyle = bad.clues.has(i) ? col.red : full ? 'rgba(26,26,26,.35)' : col.ink;
      g.font = `700 ${Math.round(s * .42)}px Georgia,serif`;
      g.fillText(v, x, y + 1);
    });
    drawSelBox(g, S);
    drawPad(g, S, st);
  },
  bind(cv, S) { return numBind(cv, S, { given: () => false, peers: k => ctxOf(S.pz).peers[k] }); },
  key: numKey
};

const SPEC = {
  id: 'skyscrapers', title: 'Skyscrapers', tagline: 'Count the towers you can see', cat: 'puzzle', kind: 'solo',
  how: 'Place a building of every height in each row and column. The numbers on the edge say how many you can see from there. 120 levels from 4 x 4 to 7 x 7.',
  colors: ['#d67d2c', '#6e3d0f'], players: { min: 1, max: 1 }, modes: [],
  cover() {
    const sol = ['2413', '3142', '1324', '4231'], clue = [['2', '3', '1', '2'], ['2', '1', '3', '2'], ['2', '2', '1', '3'], ['1', '2', '3', '2']];
    const P = 80, O = 96;
    let t = '';
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const x = O + c * P, y = O + r * P, hgt = +sol[r][c];
      t += `<rect x="${x}" y="${y}" width="${P}" height="${P}" fill="#fff" stroke="#d9d4c8" stroke-width="1.5"/>`;
      // a tower seen from above: taller = bigger darker block
      const m = 30 - hgt * 5;
      t += `<rect x="${x + m}" y="${y + m}" width="${P - 2 * m}" height="${P - 2 * m}" fill="${['#e9d9bb', '#e0c28c', '#d6a85e', '#c4892f'][hgt - 1]}" stroke="#1a1a1a" stroke-width="2.5"/>`;
      t += `<text x="${x + P / 2}" y="${y + P / 2 + 10}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="30" fill="#1a1a1a">${hgt}</text>`;
    }
    for (let i = 0; i < 4; i++) {
      const f = 'font-family="Georgia,serif" font-weight="700" font-size="34" fill="#1a1a1a" text-anchor="middle"';
      t += `<text x="${O + i * P + P / 2}" y="${O - 20}" ${f}>${clue[0][i]}</text><text x="${O + i * P + P / 2}" y="${O + 4 * P + 40}" ${f}>${clue[1][i]}</text><text x="${O - 28}" y="${O + i * P + P / 2 + 12}" ${f}>${clue[2][i]}</text><text x="${O + 4 * P + 28}" y="${O + i * P + P / 2 + 12}" ${f}>${clue[3][i]}</text>`;
    }
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}<rect x="${O}" y="${O}" width="${4 * P}" height="${4 * P}" fill="none" stroke="#1a1a1a" stroke-width="5"/></svg>`;
  },
  mount(el, ctx) { return mountShell(el, ctx, GAME); }
};
SPEC.logic = { COUNT, PER, DATA, params, solutions, logicSolve, conflicts, solvedBy, generate, generateLevel, makeLevel, unpack, ctxOf, seen, lineOf };
if (typeof document !== 'undefined') Arcade.css(shellCss('skyscrapers'));
Arcade.register(SPEC);
})();
