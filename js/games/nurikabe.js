(function () {
'use strict';
/* ---------------- rules ---------------- */
// Paint the sea. Every number is an island of that many squares, with no other number inside it. All the sea is one
// connected piece and never fills a 2 x 2 block. A puzzle is { n, c: string, one base-36 digit per square, '0' = no number }.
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

const nbrs = (n, k) => { const r = (k / n) | 0, c = k % n, o = []; if (r) o.push(k - n); if (c) o.push(k - 1); if (c < n - 1) o.push(k + 1); if (r < n - 1) o.push(k + n); return o; };
const clueOf = pz => Array.from(pz.c, ch => parseInt(ch, 36));
// s: 0 unknown, 1 sea, 2 land. Clue squares are land.
function startState(pz) { return clueOf(pz).map(v => v ? 2 : 0); }
function analyze(n, s, c) {
  const id = new Array(n * n).fill(-1), comps = [];
  for (let k = 0; k < n * n; k++) {
    if (s[k] !== 2 || id[k] >= 0) continue;
    const cells = [k], seen = new Set(); id[k] = comps.length;
    for (let i = 0; i < cells.length; i++) for (const j of nbrs(n, cells[i])) if (s[j] === 2 && id[j] < 0) { id[j] = comps.length; cells.push(j); }
    const clues = cells.filter(x => c[x]);
    const open = new Set(); for (const x of cells) for (const j of nbrs(n, x)) if (s[j] === 0) open.add(j);
    comps.push({ cells, size: cells.length, clue: clues.length ? c[clues[0]] : 0, nclue: clues.length, open: [...open] });
  }
  return { id, comps };
}
function seaConnected(n, s, skip) {
  let first = -1, total = 0;
  for (let k = 0; k < n * n; k++) if (s[k] === 1) { total++; if (first < 0) first = k; }
  if (total < 2) return true;
  const seen = new Uint8Array(n * n); seen[first] = 1; const st = [first]; let got = 1;
  while (st.length) for (const j of nbrs(n, st.pop())) if (!seen[j] && s[j] !== 2 && j !== skip) { seen[j] = 1; if (s[j] === 1) got++; st.push(j); }
  return got === total;
}
function broken(n, s, c) {
  for (let r = 0; r < n - 1; r++) for (let q = 0; q < n - 1; q++) { const k = r * n + q; if (s[k] === 1 && s[k + 1] === 1 && s[k + n] === 1 && s[k + n + 1] === 1) return 'pool'; }
  const { comps } = analyze(n, s, c);
  for (const m of comps) {
    if (m.nclue > 1 || (m.clue && m.size > m.clue)) return 'island';
    if (!m.open.length && (!m.clue || m.size < m.clue)) return 'island';
  }
  return seaConnected(n, s) ? null : 'sea';
}
// the deductions, simplest first. Each returns { lvl, text, because, cells, set: [[cell, 1|2]] } or null
function techs(n, c) {
  const reach = (s, A) => {
    const ok = new Uint8Array(n * n);
    for (const m of A.comps) {
      if (!m.clue || m.size >= m.clue) continue;
      const need = m.clue - m.size, dist = new Map(), q = [];
      for (const x of m.cells) { dist.set(x, 0); q.push(x); }
      for (let i = 0; i < q.length; i++) {
        const x = q[i], dx = dist.get(x);
        for (const j of nbrs(n, x)) {
          if (s[j] === 1 || dist.has(j)) continue;
          let cost = 1;
          if (s[j] === 2) { const o = A.comps[A.id[j]]; if (o.clue && o !== m) continue; if (o !== m) cost = 0; else continue; }
          else {
            let blocked = false;
            for (const z of nbrs(n, j)) if (s[z] === 2) { const o = A.comps[A.id[z]]; if (o !== m && o.clue) { blocked = true; break; } }
            if (blocked) continue;
          }
          const d = dx + cost; if (d > need) continue;
          dist.set(j, d); q.push(j); if (s[j] === 0) ok[j] = 1;
        }
      }
    }
    return ok;
  };
  const T = [];
  T.push({ lvl: 1, find(s, A) {
    for (const m of A.comps) if (m.clue && m.size === m.clue && m.open.length) return { lvl: 1, text: m.clue === 1 ? 'A 1 is an island of one square, so every square around it is sea.' : 'This island already has all its ' + m.clue + ' squares, so everything around it is sea.', because: m.cells, cells: m.open, set: m.open.map(k => [k, 1]) };
    for (let k = 0; k < n * n; k++) {
      if (s[k] !== 0) continue;
      const near = [...new Set(nbrs(n, k).filter(j => s[j] === 2).map(j => A.id[j]))];
      if (near.length < 2) continue;
      const ms = near.map(i => A.comps[i]), cl = ms.reduce((a, m) => a + m.nclue, 0), tot = ms.reduce((a, m) => a + m.size, 1), cap = Math.max(...ms.map(m => m.clue));
      if (cl > 1 || (cap && tot > cap)) return { lvl: 1, text: cl > 1 ? 'This square touches two numbered islands. If it were land they would join, so it is sea.' : 'Land here would join islands into one bigger than its number allows, so it is sea.', because: ms.flatMap(m => m.cells), cells: [k], set: [[k, 1]] };
    }
    return null;
  } });
  T.push({ lvl: 2, find(s, A) {
    for (const m of A.comps) if (m.open.length === 1 && (!m.clue || m.size < m.clue)) return { lvl: 2, text: m.clue ? 'This island still needs squares and has only one way to grow.' : 'This piece of land has to join a number, and it has only one way to grow.', because: m.cells, cells: m.open, set: [[m.open[0], 2]] };
    for (let r = 0; r < n - 1; r++) for (let q = 0; q < n - 1; q++) {
      const k = r * n + q, b = [k, k + 1, k + n, k + n + 1], sea = b.filter(x => s[x] === 1), un = b.filter(x => s[x] === 0);
      if (sea.length === 3 && un.length === 1) return { lvl: 2, text: 'Sea cannot fill a 2 x 2 block, so the last square must be land.', because: sea, cells: un, set: [[un[0], 2]] };
    }
    return null;
  } });
  T.push({ lvl: 2, find(s, A) {
    const ok = reach(s, A), cells = [];
    for (let k = 0; k < n * n; k++) if (s[k] === 0 && !ok[k]) cells.push(k);
    if (!cells.length) return null;
    const k = cells[0];
    return { lvl: 2, text: 'No island is close enough to reach ' + (cells.length > 1 ? 'these squares' : 'this square') + ', so ' + (cells.length > 1 ? 'they are' : 'it is') + ' sea.', because: A.comps.filter(m => m.clue && m.size < m.clue).flatMap(m => m.cells), cells, set: cells.map(x => [x, 1]) };
  } });
  T.push({ lvl: 3, find(s) {
    for (let k = 0; k < n * n; k++) if (s[k] === 0 && !seaConnected(n, s, k)) return { lvl: 3, text: 'If this square were land, the sea would be cut into two pieces. So it is sea.', because: [], cells: [k], set: [[k, 1]] };
    return null;
  } });
  const simple = T.slice();
  const propagate = s => {
    for (let guard = 0; guard < 200; guard++) {
      if (broken(n, s, c)) return false;
      const A = analyze(n, s, c); let d = null;
      for (const t of simple) { d = t.find(s, A); if (d) break; }
      if (!d) return true;
      for (const [k, v] of d.set) s[k] = v;
    }
    return true;
  };
  T.push({ lvl: 4, find(s) {
    for (let k = 0; k < n * n; k++) {
      if (s[k] !== 0) continue;
      for (const v of [2, 1]) {
        const t = s.slice(); t[k] = v;
        if (!propagate(t)) return { lvl: 4, text: 'Try ' + (v === 2 ? 'land' : 'sea') + ' here and the rules break a few steps later. So this square is ' + (v === 2 ? 'sea' : 'land') + '.', because: [], cells: [k], set: [[k, 3 - v]] };
      }
    }
    return null;
  } });
  return T;
}
const TECH = new Map();
const techsOf = pz => { const key = pz.n + pz.c; if (!TECH.has(key)) TECH.set(key, techs(pz.n, clueOf(pz))); return TECH.get(key); };
// walk the deductions from state s; returns { ok, s, score, top } (onStep gets each one)
function logicSolve(pz, cap, s0, onStep) {
  const n = pz.n, c = clueOf(pz), T = techsOf(pz), s = s0 ? s0.slice() : startState(pz);
  let score = 0, topL = 1;
  for (let guard = 0; guard < 400; guard++) {
    if (s.every(x => x)) return { ok: !broken(n, s, c) && true, s, score, top: topL };
    if (broken(n, s, c)) return { ok: false, s, score, top: topL };
    const A = analyze(n, s, c); let d = null;
    for (const t of T) { if (t.lvl > (cap || 4)) continue; d = t.find(s, A); if (d) break; }
    if (!d) return { ok: false, s, score, top: topL };
    for (const [k, v] of d.set) s[k] = v;
    score += WEIGHT[d.lvl]; topL = Math.max(topL, d.lvl);
    if (onStep) onStep(d);
  }
  return { ok: false, s, score, top: topL };
}
// the rules on a finished picture (sea = true)
function valid(pz, sea) {
  const n = pz.n, c = clueOf(pz), s = sea.map(x => x ? 1 : 2);
  for (let r = 0; r < n - 1; r++) for (let q = 0; q < n - 1; q++) { const k = r * n + q; if (sea[k] && sea[k + 1] && sea[k + n] && sea[k + n + 1]) return false; }
  if (!sea.some(x => x) || !seaConnected(n, s)) return false;
  const { comps } = analyze(n, s, c);
  return comps.every(m => m.nclue === 1 && m.size === m.clue);
}
function growSea(n, rnd, par) {
  const sea = new Uint8Array(n * n), start = (rnd() * n * n) | 0;
  sea[start] = 1; let count = 1;
  const want = Math.round(n * n * (1 - par.land));
  const okAdd = k => {
    const r = (k / n) | 0, q = k % n;
    for (const [dr, dq] of [[-1, -1], [-1, 0], [0, -1], [0, 0]]) {
      const a = r + dr, b = q + dq;
      if (a < 0 || b < 0 || a >= n - 1 || b >= n - 1) continue;
      const base = a * n + b, cells = [base, base + 1, base + n, base + n + 1];
      if (cells.every(x => x === k || sea[x])) return false;
    }
    return true;
  };
  for (let guard = 0; guard < 4000 && count < want; guard++) {
    const fr = []; for (let k = 0; k < n * n; k++) if (!sea[k] && nbrs(n, k).some(j => sea[j]) && okAdd(k)) fr.push(k);
    if (!fr.length) break;
    // prefer squares that touch only one sea square so the sea stays winding
    const lone = fr.filter(k => nbrs(n, k).filter(j => sea[j]).length === 1);
    const pool = lone.length && rnd() < .85 ? lone : fr;
    sea[pool[(rnd() * pool.length) | 0]] = 1; count++;
  }
  return sea;
}
function generate(seed, par) {
  const rnd = rngFrom(seed), n = par.n, t0 = Date.now();
  for (let tries = 0; tries < 6000 && Date.now() - t0 < 40000; tries++) {
    const sea = growSea(n, rnd, par);
    const s = Array.from(sea, x => x ? 1 : 2), A = analyze(n, s, new Array(n * n).fill(0));
    if (A.comps.length < par.minIslands || A.comps.some(m => m.size > par.maxIsland)) continue;
    const c = new Array(n * n).fill(0);
    for (const m of A.comps) c[m.cells[(rnd() * m.size) | 0]] = m.size;
    const pz = { n, c: c.map(v => v.toString(36)).join('') };
    const r = logicSolve(pz, par.cap);
    if (!r.ok || r.top < par.minTop || r.s.some((v, k) => v !== s[k])) continue;
    return { pz, score: r.score, top: r.top, tries };
  }
  return null;
}

/* ---------------- levels ---------------- */
const PER = 20, PACKS = ['5 x 5', '6 x 6', '7 x 7', '8 x 8', '9 x 9', '10 x 10'];
const PARAMS = [
  { n: 5, land: .42, cap: 3, minTop: 1, minIslands: 3, maxIsland: 5 },
  { n: 6, land: .42, cap: 3, minTop: 1, minIslands: 4, maxIsland: 6 },
  { n: 7, land: .42, cap: 4, minTop: 2, minIslands: 5, maxIsland: 7 },
  { n: 8, land: .43, cap: 4, minTop: 3, minIslands: 6, maxIsland: 8 },
  { n: 9, land: .43, cap: 4, minTop: 3, minIslands: 7, maxIsland: 9 },
  { n: 10, land: .43, cap: 4, minTop: 4, minIslands: 8, maxIsland: 10 }
];
const params = level => PARAMS[Math.floor((level - 1) / PER)];
const generateLevel = (level, salt) => { const r = generate(level * 6151 + 5 + (salt | 0) * 130363, params(level)); return { n: r.pz.n, c: r.pz.c, t: r.score }; };
const unpack = d => ({ n: d.n, c: d.c, tier: d.t });
const DATA = [{"n":5,"c":"3010100000001010000010020","t":19},{"n":5,"c":"3000000201000001000000102","t":20},{"n":5,"c":"0000330000010100000001010","t":20},{"n":5,"c":"2002000200000011000000020","t":22},{"n":5,"c":"1010300000202000000000001","t":22},{"n":5,"c":"1010000000101030000010101","t":22},{"n":5,"c":"1000000202000000010003001","t":22},{"n":5,"c":"4000100000100010010010010","t":24},{"n":5,"c":"0010130000001010000010020","t":24},{"n":5,"c":"1010200000000103000000200","t":26},{"n":5,"c":"0100100100100010000004001","t":27},{"n":5,"c":"1010000001001000300000003","t":27},{"n":5,"c":"1040000000010000000003010","t":28},{"n":5,"c":"4000000010001020000010100","t":29},{"n":5,"c":"0010120000001010300000001","t":30},{"n":5,"c":"0102000000200000000300200","t":30},{"n":5,"c":"0000001003101000000001030","t":32},{"n":5,"c":"0000110000002003003000000","t":33},{"n":5,"c":"0030000010020000000210100","t":39},{"n":5,"c":"0001000000301020000000300","t":40},{"n":6,"c":"030101000000002002000000000010200300","t":32},{"n":6,"c":"003001000200000001200000000100200030","t":34},{"n":6,"c":"001010200000000002102000000300100002","t":36},{"n":6,"c":"300001001010000000001010000002302000","t":36},{"n":6,"c":"000020102000000001010200300003000000","t":36},{"n":6,"c":"010000000102001000030100000000000402","t":38},{"n":6,"c":"010000000100101005000000002000030001","t":39},{"n":6,"c":"002000200010000000010100300000000104","t":41},{"n":6,"c":"010030000000000101020000000100030030","t":42},{"n":6,"c":"000003200100000000101010000000003030","t":42},{"n":6,"c":"000000203001000100200001000200020001","t":43},{"n":6,"c":"060001001010000000000000000300020010","t":45},{"n":6,"c":"000100001001300000000301300000000101","t":46},{"n":6,"c":"000002401000000010000201100000002001","t":47},{"n":6,"c":"000003101000000100101010000000100500","t":47},{"n":6,"c":"000500000002000100201000000000002020","t":52},{"n":6,"c":"040000000003010100000000201020000001","t":54},{"n":6,"c":"030300000000001000100102000000040000","t":55},{"n":6,"c":"000500000001100010001000000020030001","t":55},{"n":6,"c":"000600100000000100000001000000030300","t":56},{"n":7,"c":"1001000000030202000000000001000000040202000000030","t":55},{"n":7,"c":"0200000001000010001060010000000010100000000300301","t":56},{"n":7,"c":"0500001000010000100401000000020020000000000101002","t":62},{"n":7,"c":"0201050000000000010004010020000100000100001000101","t":66},{"n":7,"c":"0010502100000000000000100004001000030000000001002","t":69},{"n":7,"c":"0010201100000000200020000000020000000003004000003","t":69},{"n":7,"c":"5000000000010000010043000010000100000102011000000","t":70},{"n":7,"c":"0005001000000050000100100000002000210000000010101","t":71},{"n":7,"c":"2000000001020010000020000100030100000000061010000","t":71},{"n":7,"c":"1001005001000040010000000000001020100000000200101","t":72},{"n":7,"c":"0010101500000000010100010000000010204030000000000","t":77},{"n":7,"c":"1020010000000000101025000000000300000000011030000","t":81},{"n":7,"c":"6000201000000000100000000005101000000000201010000","t":81},{"n":7,"c":"0060001000300000000010101000000000300010000040000","t":91},{"n":7,"c":"0000000004000001002040000000003000004000200000001","t":94},{"n":7,"c":"0300200000000002010000010003000100007000100000000","t":95},{"n":7,"c":"0100010003010000000000000102001000004000000000070","t":100},{"n":7,"c":"2000400000000203000100000000001000430010000000000","t":100},{"n":7,"c":"0100040000000000200002000100001004010000000040001","t":115},{"n":7,"c":"0300300000000100100000000050000200000600000000000","t":185},{"n":8,"c":"0200040300000000200101000000000020200002000020000000020210200000","t":71},{"n":8,"c":"3000000000000007001000100100200010000020001020000300000000001003","t":85},{"n":8,"c":"0200000100040000600010020010000000000001000003000002000102000200","t":98},{"n":8,"c":"1002000500001000202000000000101000000000102010200000000010005001","t":100},{"n":8,"c":"3001000300000000000030001000008001002000000000000101010010001001","t":116},{"n":8,"c":"0010203060000000000001000000100110000100010200000000000001010006","t":117},{"n":8,"c":"0101000000000050010004001000000000100004000002003020000000000201","t":117},{"n":8,"c":"0000500001010000100000000102010000000000010010600000000003020003","t":121},{"n":8,"c":"4001000000000101001020001000001000000005100000000007000010002000","t":123},{"n":8,"c":"0000000030000000010106000000000700002000020000000001002000300000","t":127},{"n":8,"c":"0000000040000001000103005000000100000000003002000000005002001000","t":129},{"n":8,"c":"1010000000010100101000400000100001010020000010000001000006000500","t":133},{"n":8,"c":"0102002000000000000200702000000000100000100300300000000002000200","t":135},{"n":8,"c":"0000300000000001001030000000000270000100000030102000000000003001","t":140},{"n":8,"c":"0600000000010101000000100000000010400040010020000000000000301002","t":148},{"n":8,"c":"0002010005000010000000000101030000000000101000010000000020000801","t":150},{"n":8,"c":"0010100020000004000400000000005010200000000001000100000000050001","t":157},{"n":8,"c":"0000001040000100000000000030100000000080002010000000000050000101","t":166},{"n":8,"c":"0000500060000000000100011010006000000000300000000000101010100000","t":166},{"n":8,"c":"0020001000002000001000003000003000003000000001000000000300801000","t":232},{"n":9,"c":"000020100200000002000100200300010000000000300003010000000000010600000006000100000","t":101},{"n":9,"c":"001020010000000000003000201000010000050000200001000000100020002000600000000000401","t":118},{"n":9,"c":"004000000000302001010000000000001000090100020000000000002020004000000000000001002","t":125},{"n":9,"c":"006010000000000006000020100001000000010010100100100004001010100000000000030010020","t":128},{"n":9,"c":"010200020000000000003010101100001000000000100001020006030000000000000000100070001","t":129},{"n":9,"c":"100004005001000000000100000202010100000000000100100000004000020200040000000000030","t":132},{"n":9,"c":"101010100000000000200000000002020070000100100000001008020100000000001000100200000","t":136},{"n":9,"c":"006010100000000001000102000001000001100003000010000001000001000000080010040000001","t":137},{"n":9,"c":"070101001000000100000101000000000000010001060000000000000500100201020000000000030","t":141},{"n":9,"c":"007000010000000300000100010010000000102001000000000000001020004600000000000010201","t":143},{"n":9,"c":"106000000000000000030001006001010000000000101002010010100001000001000000100004020","t":146},{"n":9,"c":"000101000400000003000010000000003000000000050050001000000300000001001000000200040","t":165},{"n":9,"c":"000000200090001000000010000000000202100000000003030020200000001001000000000104000","t":171},{"n":9,"c":"050101000000000003002002000000000000010101010101000101000010000500100060000000000","t":182},{"n":9,"c":"000000000000010003000000000900102002010000000001000000010000000000100700010010040","t":188},{"n":9,"c":"000020010102000000000003000100300040000010000000000030900101000000000000000002001","t":194},{"n":9,"c":"400100900000010000000200000000003000300000000010050001000000010010002000000000001","t":202},{"n":9,"c":"000000900600100000000001000020000000000020101101000000010040003001000000100000000","t":208},{"n":9,"c":"000004000010100000001010001900001010000200000000000100000010000000100090001000000","t":216},{"n":9,"c":"102000001000001010100000000003001000010100000000000060300100000000000000100600005","t":219},{"n":10,"c":"1009000000000000000410100010000000000002002030000000010001000100010000002000020010001000000010010106","t":135},{"n":10,"c":"000a000000000002010100000000000010300100000000007001010101000010003000100000000000030000000200010101","t":156},{"n":10,"c":"3001010101000000000001003001080000000000003020000000000000000010100000010001010020100000800000200000","t":163},{"n":10,"c":"1000010005010200010000000020000101000100100000000000000202000030002000090010003000000000000000101020","t":171},{"n":10,"c":"00800000a0000400000000000020000010000000000000001010300010000100000200000010100000040100100000000100","t":180},{"n":10,"c":"00103002000000000000000100070200000000000a0010000000100010000000000000102000500100003000000100010000","t":184},{"n":10,"c":"0030000500000000000202001000100001010100000000000110001000000000000000003002000000000080045001000000","t":187},{"n":10,"c":"0001001000300001010100040000000000010100001010009010000100000106000000000000010000000000005000100101","t":187},{"n":10,"c":"800000000a000000000010000100000000300100101000000000000010100010000101200030000000400101010000000000","t":191},{"n":10,"c":"1010000000000000300020010003040000010000200100000000001000040103000000000000200005000000500000201000","t":193},{"n":10,"c":"0040001010000000000000030102000100000001100201000000000030002000000070000000000001006000001000000005","t":195},{"n":10,"c":"0000004001000000001060100300000000000020100000000101030002000000000000001000002060005000010000010100","t":196},{"n":10,"c":"0101000000000001010301003010000010000000000000102000000100006002000200000010000000100100001002000a00","t":208},{"n":10,"c":"1010103000000000000200100020004003000010000000000100100004000000000000000200002000804000000000000101","t":210},{"n":10,"c":"0002000200050000000000010030070010100000000000010000020010006000010000000000010000400010300100000000","t":223},{"n":10,"c":"0a00030000000000003000010100000000000200001010001001010010000000010020000020000000000200000701000020","t":245},{"n":10,"c":"0002000000100000200505000000000000100000000100006000000300001020000001010001000000040005011000000000","t":256},{"n":10,"c":"0000002001004000000000000030001010100000010000000300202003000000000000000001000100000000000800000009","t":258},{"n":10,"c":"0000101001301000001000000300000501000000000010102000000100012000000000000300000000000000600007010001","t":286},{"n":10,"c":"010100000000000103010800000000000000000a001000100000000000000600000000000202010000001000000010002001","t":289}];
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
const INK = '#1a1a1a';
const GAME = {
  id: 'nurikabe', title: 'Nurikabe', count: COUNT, per: PER, packs: PACKS,
  how: ['Each number is an island that many squares big. An island holds one number.', 'Everything else is sea. The sea is one connected piece and never fills a 2 x 2 block.', 'Tap a square once for sea, twice for a dot (land), a third time to clear. Drag to paint a row.'],
  make: makeLevel,
  fresh: pz => ({ s: startState(pz) }),
  solved: (pz, st) => valid(pz, st.s.map(x => x === 1)),
  stats: (pz, st) => { const land = clueOf(pz).reduce((a, b) => a + b, 0), sea = pz.n * pz.n - land; return [['Sea', st.s.filter(x => x === 1).length + '/' + sea]]; },
  start(S) { S.ui = { drag: null }; },
  hint(pz, st) {
    const n = pz.n, c = clueOf(pz), sol = logicSolve(pz, 4).s;
    const wrong = st.s.findIndex((x, k) => x && x !== sol[k]);
    if (wrong >= 0) return { text: 'This mark is wrong. ' + (sol[wrong] === 1 ? 'It should be sea.' : 'It should be land.') + ' Undo it or tap to change it.', cells: [wrong], because: [] };
    // the first step from the player's own marks
    const s = st.s.slice(), A = analyze(n, s, c); let d = null;
    for (const t of techsOf(pz)) { d = t.find(s, A); if (d) break; }
    if (!d) { const k = st.s.findIndex(x => !x); return k < 0 ? null : { text: 'Try ' + (sol[k] === 1 ? 'sea' : 'land') + ' here.', cells: [k], because: [] }; }
    return { text: d.text, cells: d.cells, because: d.because.filter(k => !d.cells.includes(k)), mark: d.set[0][1] };
  },
  draw(g, w, h, S) {
    const { pz, st } = S, n = pz.n, col = S.col, c = clueOf(pz), now = performance.now();
    const s = Math.floor(Math.min((w - 8) / n, (h - 8) / n, 64)), size = s * n, x0 = Math.round((w - size) / 2), y0 = Math.round((h - size) / 2);
    S.geo = { x0, y0, s, size, n };
    const A = analyze(n, st.s, c);
    const poolBad = new Set(), bigBad = new Set();
    for (let r = 0; r < n - 1; r++) for (let q = 0; q < n - 1; q++) { const k = r * n + q; if (st.s[k] === 1 && st.s[k + 1] === 1 && st.s[k + n] === 1 && st.s[k + n + 1] === 1) [k, k + 1, k + n, k + n + 1].forEach(x => poolBad.add(x)); }
    for (const m of A.comps) if (m.nclue > 1 || (m.clue && m.size > m.clue)) m.cells.forEach(x => bigBad.add(x));
    const hs = S.hint ? new Set(S.hint.because) : new Set();
    g.fillStyle = '#fff'; g.fillRect(x0, y0, size, size);
    for (let k = 0; k < n * n; k++) {
      const px = x0 + (k % n) * s, py = y0 + ((k / n) | 0) * s, v = st.s[k], p = S.pp(k);
      if (hs.has(k)) { g.fillStyle = 'rgba(227,178,60,.35)'; g.fillRect(px, py, s, s); }
      if (v === 1) {
        const q = .55 + .45 * easeOut(p), d = s * (1 - q) / 2;
        g.fillStyle = poolBad.has(k) ? col.red : INK; g.fillRect(px + d, py + d, s - 2 * d, s - 2 * d);
      } else if (v === 2 && !c[k]) {
        g.fillStyle = 'rgba(26,26,26,.6)'; g.beginPath(); g.arc(px + s / 2, py + s / 2, s * .09 * (.5 + .5 * easeOut(p)), 0, 7); g.fill();
      }
      if (c[k]) {
        g.fillStyle = bigBad.has(k) ? col.red : INK; g.font = `700 ${Math.round(s * (c[k] > 9 ? .4 : .5))}px Georgia,serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(c[k], px + s / 2, py + s * .54);
      }
    }
    g.fillStyle = 'rgba(26,26,26,.22)';
    for (let i = 1; i < n; i++) { g.fillRect(x0 + i * s, y0, 1, size); g.fillRect(x0, y0 + i * s, size, 1); }
    g.strokeStyle = 'rgba(250,248,243,.22)'; g.lineWidth = 1;
    for (let k = 0; k < n * n; k++) if (st.s[k] === 1) g.strokeRect(x0 + (k % n) * s + .5, y0 + ((k / n) | 0) * s + .5, s - 1, s - 1);
    g.strokeStyle = INK; g.lineWidth = 2.5; g.strokeRect(x0, y0, size, size);
    if (S.hint) {
      for (const k of S.hint.cells) {
        const px = x0 + (k % n) * s, py = y0 + ((k / n) | 0) * s;
        g.lineWidth = 3.5; g.strokeStyle = col.paper; g.strokeRect(px + 3, py + 3, s - 6, s - 6); g.lineWidth = 1.8; g.strokeStyle = col.ink; g.strokeRect(px + 5, py + 5, s - 10, s - 10);
      }
    }
    if (S.done) { const d = (now - S.doneT) / 500; if (d < 1) { g.fillStyle = `rgba(250,248,243,${.35 * (1 - d)})`; g.fillRect(x0, y0, size, size); } }
  },
  bind(cv, S) {
    const cellAt = e => { const p = cv.point(e), { x0, y0, s } = S.geo, n = S.pz.n, c = Math.floor((p.x - x0) / s), r = Math.floor((p.y - y0) / s); return r >= 0 && c >= 0 && r < n && c < n ? r * n + c : -1; };
    const lock = k => clueOf(S.pz)[k] > 0;
    const put = (k, v) => { if (S.st.s[k] === v) return; S.st.s[k] = v; S.pop(k); S.sfx(v === 1 ? 'place' : 'tick'); };
    const down = e => {
      if (S.done || !S.pz) return;
      const k = cellAt(e); if (k < 0) return;
      e.preventDefault(); cv.el.setPointerCapture(e.pointerId);
      if (lock(k)) { S.sfx('bad'); return; }
      S.snap();
      const was = S.st.s[k], to = (was + 1) % 3;
      S.ui.drag = { id: e.pointerId, to, last: k, moved: false };
      put(k, to); S.kick();
      S.hint = null;
    };
    const move = e => {
      const d = S.ui.drag; if (!d || e.pointerId !== d.id) return;
      const k = cellAt(e); if (k < 0 || k === d.last) return;
      d.last = k;
      if (lock(k)) return;
      if (S.st.s[k] === 0 || d.moved) { d.moved = true; put(k, d.to === 0 ? 0 : d.to); }
      else if (S.st.s[k] !== d.to) { d.moved = true; }
      S.kick();
    };
    const up = e => { const d = S.ui.drag; if (!d || e.pointerId !== d.id) return; S.ui.drag = null; S.changed(); };
    cv.el.addEventListener('pointerdown', down); cv.el.addEventListener('pointermove', move); cv.el.addEventListener('pointerup', up); cv.el.addEventListener('pointercancel', up);
    return () => { cv.el.removeEventListener('pointerdown', down); cv.el.removeEventListener('pointermove', move); cv.el.removeEventListener('pointerup', up); cv.el.removeEventListener('pointercancel', up); };
  },
  key() {}
};

const SPEC = {
  id: 'nurikabe', title: 'Nurikabe', tagline: 'Build islands in a connected sea', cat: 'puzzle', kind: 'solo',
  how: 'Each number is an island that many squares big. The rest is one connected sea with no 2 x 2 pools. 120 levels from 5 x 5 to 10 x 10.',
  colors: ['#2f8c88', '#154240'], players: { min: 1, max: 1 }, modes: [],
  cover() {
    const rows = ['1#3##', '##.#2', '4.#..', '.##2#', '2#.#.'];
    const clue = { '0,0': 1, '0,2': 3, '1,4': 2, '2,0': 4, '3,3': 2, '4,0': 2 };
    let t = '';
    const P = 76, O = 66;
    rows.forEach((row, r) => [...row].forEach((ch, c) => {
      const x = O + c * P, y = O + r * P;
      t += `<rect x="${x}" y="${y}" width="${P}" height="${P}" fill="${ch === '#' ? '#1a1a1a' : '#fff'}" stroke="#d9d4c8" stroke-width="1.5"/>`;
      if (clue[r + ',' + c]) t += `<text x="${x + P / 2}" y="${y + 53}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="42" fill="#1a1a1a">${clue[r + ',' + c]}</text>`;
      else if (ch === '.') t += `<circle cx="${x + P / 2}" cy="${y + P / 2}" r="6" fill="#1a1a1a" opacity=".55"/>`;
    }));
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}<rect x="66" y="66" width="380" height="380" fill="none" stroke="#1a1a1a" stroke-width="5"/></svg>`;
  },
  mount(el, ctx) { return mountShell(el, ctx, GAME); }
};
SPEC.logic = { COUNT, PER, DATA, params, logicSolve, valid, generate, generateLevel, makeLevel, unpack, clueOf, analyze, startState, techsOf, nbrs };
if (typeof document !== 'undefined') Arcade.css(shellCss('nurikabe'));
Arcade.register(SPEC);
})();
