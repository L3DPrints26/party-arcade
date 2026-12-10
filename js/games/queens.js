(function () {
'use strict';
/* ---------------- rules ---------------- */
// One queen in every row, column and color. Queens never touch, not even at a corner.
// A puzzle is { n, reg } where reg[cell] is the color number of that cell.
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// up to `max` solutions, each a list of the queen's column per row
function solutions(n, reg, max) {
  const out = [], cols = [];
  const go = (r, colMask, regMask) => {
    if (r === n) { out.push(cols.slice()); return out.length >= max; }
    for (let c = 0; c < n; c++) {
      const g = reg[r * n + c];
      if ((colMask >> c) & 1 || (regMask >> g) & 1 || (r && Math.abs(cols[r - 1] - c) < 2)) continue;
      cols[r] = c;
      if (go(r + 1, colMask | (1 << c), regMask | (1 << g))) return true;
    }
    return false;
  };
  go(0, 0, 0);
  return out;
}
const neighbors = (n, k) => { const r = (k / n) | 0, c = k % n, out = []; if (r) out.push(k - n); if (r < n - 1) out.push(k + n); if (c) out.push(k - 1); if (c < n - 1) out.push(k + 1); return out; };
// every cell a queen at k rules out
function attacks(n, reg, k) {
  const r = (k / n) | 0, c = k % n, out = [];
  for (let i = 0; i < n * n; i++) {
    if (i === k) continue;
    const y = (i / n) | 0, x = i % n;
    if (y === r || x === c || reg[i] === reg[k] || (Math.abs(y - r) < 2 && Math.abs(x - c) < 2)) out.push(i);
  }
  return out;
}
function unitsOf(n, reg) {
  const rows = [], cols = [], regs = [];
  for (let i = 0; i < n; i++) { rows.push([]); cols.push([]); regs.push([]); }
  for (let k = 0; k < n * n; k++) { rows[(k / n) | 0].push(k); cols[k % n].push(k); regs[reg[k]].push(k); }
  return { rows, cols, regs };
}
function subsets(list, size, fn) {
  const pick = [];
  const go = from => {
    if (pick.length === size) return fn(pick);
    for (let i = from; i < list.length; i++) { pick.push(list[i]); const r = go(i + 1); pick.pop(); if (r) return r; }
    return null;
  };
  return go(0);
}
// The next thing a person could work out. open[k]: cell can still take a queen. queens: set of placed cells.
// Returns { level, place } or { level, remove: [...] } plus a sentence, or null when stuck.
function deduce(n, reg, open, queens) {
  const U = unitsOf(n, reg), all = U.regs.concat(U.rows, U.cols);
  const kind = i => i < n ? 'color' : i < 2 * n ? 'row' : 'column';
  const todo = all.map((u, i) => ({ u, i, free: u.filter(k => open[k]) })).filter(x => !x.u.some(k => queens.has(k)));
  for (const t of todo) if (t.free.length === 1) return { level: 1, place: t.free[0], text: 'There is only one spot left in this ' + kind(t.i) + '.' };
  // k groups squeezed into k lines (or lines into groups): everything else in those lines is out
  const regs = todo.filter(t => t.i < n), rows = todo.filter(t => t.i >= n && t.i < 2 * n), cols = todo.filter(t => t.i >= 2 * n);
  const squeeze = size => {
    const pairs = [
      [regs, k => (k / n) | 0, rows, 'color', 'row'], [regs, k => k % n, cols, 'color', 'column'],
      [rows, k => reg[k], regs, 'row', 'color'], [cols, k => reg[k], regs, 'column', 'color']
    ];
    for (const [groups, key, lines, from, to] of pairs) {
      if (groups.length <= size) continue;
      const found = subsets(groups, size, pick => {
        const hit = new Set(), inside = new Set();
        for (const g of pick) for (const k of g.free) { hit.add(key(k)); inside.add(k); }
        if (hit.size !== size) return null;
        const remove = [];
        for (const line of lines) { if (!line.free.length || !hit.has(key(line.free[0]))) continue; for (const k of line.free) if (!inside.has(k)) remove.push(k); }
        if (!remove.length) return null;
        const text = size === 1 ? 'This ' + from + ' only fits in one ' + to + ', so the rest of that ' + to + ' is out.'
          : 'These ' + size + ' ' + from + 's only fit in ' + size + ' ' + to + 's, so the rest of those ' + to + 's are out.';
        return { level: size === 1 ? 2 : size + 2, remove, because: [...inside], text };
      });
      if (found) return found;
    }
    return null;
  };
  let move = squeeze(1);
  if (move) return move;
  // a queen here would leave some row, column or color with no spot
  for (let k = 0; k < n * n; k++) {
    if (!open[k]) continue;
    const gone = new Set(attacks(n, reg, k));
    for (const t of todo) {
      if (t.u.includes(k) || !t.free.length) continue;
      if (t.free.every(i => gone.has(i))) return { level: 3, remove: [k], because: t.free, text: 'A crown here would leave no spot in the marked ' + kind(t.i) + '.' };
    }
  }
  return squeeze(2) || squeeze(3);
}
function logicSolve(n, reg) {
  const open = new Array(n * n).fill(true), queens = new Set();
  let score = 0, top = 1;
  while (queens.size < n) {
    const m = deduce(n, reg, open, queens);
    if (!m) return null;
    if (m.place != null) { queens.add(m.place); open[m.place] = false; for (const k of attacks(n, reg, m.place)) open[k] = false; }
    else { for (const k of m.remove) open[k] = false; score += [0, 0, 1, 3, 6, 10][m.level]; }
    top = Math.max(top, m.level);
  }
  return { queens: [...queens].sort((a, b) => a - b), score: score + top * 4, top };
}
function queenCols(n, rng) {
  const cols = [];
  const go = (r, used) => {
    if (r === n) return true;
    const order = [];
    for (let c = 0; c < n; c++) order.splice((rng() * (order.length + 1)) | 0, 0, c);
    for (const c of order) {
      if ((used >> c) & 1 || (r && Math.abs(cols[r - 1] - c) < 2)) continue;
      cols[r] = c;
      if (go(r + 1, used | (1 << c))) return true;
    }
    return false;
  };
  go(0, 0);
  return cols;
}
function connectedWithout(n, reg, k) {
  const g = reg[k];
  let first = -1, total = 0;
  for (let i = 0; i < n * n; i++) if (i !== k && reg[i] === g) { total++; first = i; }
  if (!total) return false;
  const seen = new Set([first]), stack = [first];
  while (stack.length) for (const j of neighbors(n, stack.pop())) if (j !== k && reg[j] === g && !seen.has(j)) { seen.add(j); stack.push(j); }
  return seen.size === total;
}
// grow colors out from a random answer, then reshape until that answer is the only one
function attempt(n, rng) {
  const sol = queenCols(n, rng), reg = new Array(n * n).fill(-1), grow = [];
  sol.forEach((c, r) => { reg[r * n + c] = r; grow.push(.08 + Math.pow(rng(), 2)); });
  for (let left = n * n - n; left > 0; left--) {
    const edge = [];
    let total = 0;
    for (let k = 0; k < n * n; k++) if (reg[k] < 0) for (const j of neighbors(n, k)) if (reg[j] >= 0) { edge.push([k, reg[j]]); total += grow[reg[j]]; }
    let x = rng() * total, i = 0;
    while (i < edge.length - 1 && (x -= grow[edge[i][1]]) > 0) i++;
    reg[edge[i][0]] = edge[i][1];
  }
  for (let fix = 0; fix < 80; fix++) {
    const other = solutions(n, reg, 2).find(s => s.some((c, r) => c !== sol[r]));
    if (!other) return reg;
    const moves = [];
    other.forEach((c, r) => {
      const k = r * n + c;
      if (c === sol[r] || !connectedWithout(n, reg, k)) return;
      for (const j of neighbors(n, k)) if (reg[j] !== reg[k]) moves.push([k, reg[j]]);
    });
    if (!moves.length) return null;
    const m = moves[(rng() * moves.length) | 0];
    reg[m[0]] = m[1];
  }
  return null;
}
// Same seed, same puzzle on every device.
function generate(seed, n) {
  const rng = rngFrom(seed);
  for (let t = 0; t < 4000; t++) {
    const reg = attempt(n, rng);
    if (!reg) continue;
    const logic = logicSolve(n, reg);
    if (logic) return { n, reg, score: logic.score, top: logic.top };
  }
  return null;
}
// queens that break a rule
function conflicts(n, reg, queens) {
  const list = [...queens], bad = new Set();
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j], ar = (a / n) | 0, ac = a % n, br = (b / n) | 0, bc = b % n;
    if (ar === br || ac === bc || reg[a] === reg[b] || (Math.abs(ar - br) < 2 && Math.abs(ac - bc) < 2)) { bad.add(a); bad.add(b); }
  }
  return bad;
}
const solvedBy = (n, reg, queens) => queens.size === n && !conflicts(n, reg, queens).size;

/* ---------------- puzzles ---------------- */
const DATA = /*DATA*/'aabbcaabbcbbbdcbbbdcbbedc abaacaaaccaaaaaaaaadaaedd abbbcbbbccbdcccbdcccbccee aaaabcddaacaaaaccaaacceaa aaabbcaaabccdeeccceecceee aabbbcbbbbcdddbcdddbdddde abbbbabaccaaaaaaaadedddde aabbbcbbbdcccbdcccedccced aaabbcdbbbcdbbecccbeccccc aabbbaaabbaaccbaacddaeedd aaabbbaaabbbaccbbdcceebdcceebdcccfdd aabaccaaaadcaaadddaaedeeaeeeeeeeeeff aabccdaabcccaaccccccccccceecccceecff abbcddaabccdebbbddeebdddeebdddeebfdd aaabbcaddbccaaabeeaabbbeaaafffaaafff aabbccdccbccdcccceccccceccfccccccccc aabaaaaaaaaacaaddacaaaaaaaaaeeffffee abbbcdabbbbdaabbddeeddddfffdddfffddd aabbbbcddbbbcccbbbccccbbcceebfccefff abbcddaabbdddbbbdedddddeffffeeffffee aaaabbaaaabcaaaaacaaaddceaffffefffff aaabbaaaaaaaaaccaaaaaadeafffdeffffdd abbcccaabcccaadcceaadddfaaddffdddddd aaaabcaaaabcaaacccaadeccffddddffdddd aabbbbaaabbbaccbbbccddbefcfbbefffbbe aaaaaabaaaacbbaddcbbedffbbefffbbffff aaabbbaabbbcaabbbcadbeccaddeccaaaeff aaabbcaaaabbaaddbbaeeebbeebbbbeeeffb aabbbcaaacccaaaadcaaaaddeefdddfffddd aabbccaadcccaddcccaaacecfaeeeeffffee aaaaaaabbaaaaabbccaaabdccaaebbcffeebbbfeeebbggeee abbcdddbbbcdddbbbeeedbbeeeffbbeeeffeeeeeffeeeggff aaabbbbaaaabbbaaaaabcaadaaacaadaeffgagafffgggafff aaabbbcdabbbdcddddbddddeddddddfddddgffggddggggggd abaccccaaaccccaacccccaaacccdaaaeecdaaaeefdaaggeff aaabbccaaabcccaabbdccaaaacccaaaaaecfaaaaeafgggaaa aaabbccaadccccaaddcccaccceccafccccccffccccccccggc aaaaaabaaaaabbcaaaabbccaadbbccaadeecfaggeecgggeee aabbbbbaaccddbeedddbbeedddbbeeeddbbeeefffbegffffb abcccddabbccdcaaaecccaaeeeecaaeefecaaefffcaaaffgc aabbcccaaaacccddeccffddddcffddddddfddddddfdddddgg aaaaaaabaaaacaaaaddcdaaaddddeeaddddaeaffgdaaafggg abbcbbbabbcbbbbbbbbbbbbdebffbbdeeeebbeeeeebbeeeeg abbbbbbaabbbbbabbbbbcadddbbcaddefbbageeebbggeeebb aaaaabbaaaabbbcaaabbbcdeddbbdddddfbdddddfgdddddgg aaabbbcaaabbccaabbbbdaeeebbdffeebddfeeeeedgeeeeed aabbbbbaabbccbaaadeeeaaafeeeafaffefaffffffgggffff abbbbbbbbbbbbbbbbcddbbbecddfbeecccfcccccggccccccc aaaaaaaaabcaaadbbaaaadbbbbaaddbbbaeffbbbaebbbbgge aaabbbcdaaabccdeebbbbeeebbbbeeeffbbeeeffbbeegfffb abbbcccabbbbbbbbbbbbbbdbbbbebbbbbbebbffbbefffggbb aaabbbcdaabbbedddbbeeddddeeeddffeeeddffeeedddfegg aaabcccaabbdddaaaadddaaaddddeadddddefffdddffddddg abbbbbbacbbbbbdceeeeedeeeeeedddeefgddddeggdddddgg aaabcccaaaadcdaaaddcdaaaddddaeeddffaagddffaagdfff abbbccbabbbbbbbbbbbbdbbbbbbeffbbbeeffbbbeefggbeee abcccccaacccccaaacccdeaccccdecccccfeccgggfeccgfff aabbbcdaabbbcdaaaaeedaaaeeeefeeeeeeggeeeeeggeeeee aaaabbbcaaabbbcddaebbcdddbbbfdbbbbbfddbbgbfffbbgg aabbccdabbccddaabbeddfbbbeddfffbeddfgeeeddggeeedd aabbcccbbbbcccbbbbbddebbbbddebbbbbbeeebbbfeeeggbb aabccddaabccceaabceeeffbbeeeffbbbeefffffeefffffeg aaaabbbacabbdbacebbbbaaebebbaaeeeffaeeefffaeeeggg abbbbbcabbbbbbabbbbbbaddddbbeefffbbeefffbbeggffbb aaaaaaaabbacaabbbdaaaeefdaaafeffffafffffggfffffff aaaaaaaaaaaaabacccabbaddefggedeeeggedeeeegeeeeegg aaaabbbaaaaccdeeaaccceaaeccceeeeeccfegggccfegggcc aabbbbbaabbccbaaaaaadeeaaaddeeaaaddeefaaaafffggaa abbbbccaabbbccddddbbcdddbbbcefdggbceffffbceffffbc aabbbbbbbbbbccdbdbcccdddbccccccecccccccccfcccggcf aabbbbbcabbbbbcadbbbedddddeedddddfedddffffdddfffg aabbbccaabbbbcdbbbbbbbbbbbbbeeffeggeeeeeggeeeeegg aabbcddaabbccceebcccceeeeccceeeeccceeeeffcegggfff aaaaabbcaaabbbaaaaabdeedddddeeeddddeeedfgdeeeffgd abbbccdabccccdaaaacedaaaaeeeaaaafeeagggeeeggeeeee aaaabccaabbbcdaaeeccdaaaafddgaaafffaafffffaaaffff aabbcccaacccccaacccccaacccdeaffccdeaffgeeeaffeeee abbccccaaaaaacadaaeccaaaaeffaaaeefgaaeeeggaaagggg aaaaaabaaaaccbdaaaaabddeeebbeeeeebbeeefeebggbbbbb aaaaabbcccaaaaccccaaaccccaadeefffddeggffddfffffdd abcccddbbbcdddbbbddddbbbbeddbbbeeffbgggggfbbggggg aaaabacaaaaaacdeeaaaadeeaaaaddeeeffdgeeeffdgeefff abbccccacccccdacdddddaaeddddaeeeedfaeeedddggeeeee abbbcccabcccddabeeedfaaeeeffaaeeeefeeeggefeeeeeee abbbbbcbbbbbbcbbbbbbcbbddeecfffeeggffffgggfffgggg aaabcddbaabbddbbbbbbdbbbebbdbffebeebgfeeeeggeeeee aaaaaabccaaaaadcaaaaadccccccecccffcegggfcceeeggcc aabbbccabbbbcdbbbbbedbbbbeeeffeeeeefffggggfgggggg aaabbccaabbbbbaaaabbbddabbbefdbbbbefdggggefdddggg aaabbbbaaabbccdabbbbedeeeeeedeeeeeeffffeeegggfeee aabbbcccdaabbbccdaabbbbcdddebbbcddddfbbcddddfbgchhdddbgchdddddcc aaaaabbcdaaaabccaaabbbbeaaabbbeeaabbbbbeffbbbbbeggbbbhhhggggbhhh aaaaabbbaaaaabbbaacaddbbeacfddggeaccggggeecggggheeeggggheegggggg aaaaabbcaaaaabccaaaaacccddddeeccddfeeeccdddddeccddgddhccdggddhhh abbbbbbcabbbbbccaaaabdddaaaabdddaeeddddfggegggggggggggggghhggggg aaaaaabbacaadceeaccddcceccccccceccccccccccccfcccccgchhhhgggghhhh abcdddddabbbbbddaabebbbdaabebbbdaaeebfffaeeegfhhaagegfghaagggggg aabbccccdddbcdccddbbddccddddddcefddddddeddddddgghhhddgggdddddggg abbbbcccbbbbbcddbbebddddffeeeggdffeeggggeeeeegggeeehhhhgeehhhhhh aaaaaaaabaaaaaaabaaaacacbddddccceefddgcceeeddgcceeeedccceeehhccc aaaaaabbacccaaadccaaaaadccaaaaadeffaaaaaeeaaagaaeaaaaggaehaaaggg aaaaabbbaaaaaacdaaaaaaccaaaaaacceeaaccccfeagccccfeegccccfffhhhcc aaabbbbbaaabbbbcdddbbbbbdddddbbbeddddbbbeeddfbbbggdgfbbhgggggghh aaaaabbcadddabccadaaaaccaaaaecccaaaaacccaafcccccgafffcccggfffhhc aabcbdddabbcbdeebbbcbbeebbbbbbbebbbbbbbbffbbbbbbgfgbhbbbgggbhbbb aabaaaaaaaaaaaaaaacaaaadaccaaaadefffaaadeffaaagdefaaaagdeffaahhh aaabbbbaaaaaaaaacaaadddecaaaddeecaaaaaeecfaffffgcfffffffhhffffff aaaaabbacadaabbacaaaaaaacaaaaaaeaaaaaeeefaaageeefafgghehfffffhhh aaaaabbbccaaadebccccddeeccccfeeeccecfeeecceeeeegceeeeeegeeehhheg aaaabbbbacccddbbacccdefbaaaafeffaaaaffffaaafffffaaaffffgaahffffg aaaaaaabaaccaadbaaaaaaddaaaaaeedaaaffeddagaffdddhhhhhhddhhhhhhhd aabbccccaddbccecadddcfecaddddfefgffddfffgfffffffgggfffffggghffff aaabbbbbaaabbbbbccdbbbbbcceeeebbccceefggccceeffhceeeeehheeeeeehh abbbbbccabbbbcccaabbbddeaaabbbeeaaabeeeeafabeeegahabbeeghhaaeeee aaaabccdaaabbdddaaabbbbbeaffbbggeeffgbggeeeeggggeeeeggggeheegggg abbcccccacccccccaacccdccaacccddceaacfffgeeeeegggeeeeeeggeeeeeehg aaaaabbcdaaacbbceeecccbceeeeccccececcccccccccccfcccggccfcccgghhf aaabccccaabbccccaaaddccdaaadddddaaaedddfaeeeddddaggeedddggghhddd abbbbaacaadaaaccaadaaaaaaaaaaefegeeaeeeegheeeeeegheeeeeeggeeeeee aaabbbbbaacbbbbbadcbbbbbeccbbbbfeeccbbbfecccccggccccchggccccchhh aabcccddaacccdddacccccccacceecccaceeccccfffecgccfffecgccffffchhc abacccccaaaaaaccaaacccccaaadddccaaeddccfaaegdhcfaaggdhhfaahhhhhh aabbbcccaadbcccceedccccfeeeccccfeeeccccceeegcccheeeecccheeehhhhh aabbbbbbaaacddbbaaacddebaaaccffbaagcffffaagaffffhaaaffffhhaaffff aaaaabbbaaaaaabbaaababbcaadbbbecafgbbbeeffghhbhefgghhhhefggheeee aaaaaaaabaaaaaaaccccaaaacccccdaaeeffcdggfffffdghfffdddghfffffdhh aabcccccaaacccccaaacccdceaaaccdceafffcdgffffccggffffhcggfhhhhggg aaaaaaaabbbcaaaabbbbaaaabbbbaaadbebbaffdbeebggffheehffffhhhhffff aaaaaaaabaaaaaaabbaaaaccbbdddaddbbeeddddbeeedfddeeefffgghhhggggg aaabbbbbacaaadbbacadddeeffaaeeeefaaaaggeaaaaaaggaaaaaaagaaahaaag aaaabbbcaaccccbcdaacccbcddaaccccddefcccceeeeggcceeggggcceeehhhcc abbccccdcbbccccdccccccddccccccccccceecccfffgggccffgggggcgggggghh abccccccabbbdcdcbbbddcddbbbeddddbffdddddffffgdddfffgggddffffhhdd aaabbcccaaabbdddaaadddddaaedeeddfeededddfeeeeegdeeeeeeeeeeeeehhh aaaabbbcdeaaabbbdeaaaaabeeeeaaafeeeaaaffeegggfffeeehhfffehhhhfff aabbbcccaabbbbccaaabbcccddddbeecdddddeccdfdghcccdfgghcccffhhhccc aaaaaaaabaacdadabbbcddddebcccdddeeccddddeeffddddgggfddhdgggffddd aaaabbbcdaaabbbbddddbbbbedddddfbeeeefffbggegghbbggegghbbgggggggb aaaaabbbaaaacccbdeaaaccceeeccccceecccccceeecccffgghhccfcgghhhccc abbbbbccbbbbbbccbdbdbbbcbdddbbccedbbbbfcedeggbffedehhbffeeehhhhh aabbbbccaaabbbccaaaddcccaeefffccaeecccccaeeccccceeecccggheecccgg abbbbbbbaaccbbbdaaccbccdeccccccceffcccccfffcccccfffggcccfffghhcc aaaaabccaaaaabddaaaaabddaaefbbddggfffhhdggfffhhhgffffhhhggffhhhh aaaaabbcdbaaabbcdbbbbbbbdbbeffbbdfffffbbddffffbbgggggfffghhhgfff aaabbcccaabbbcccccccccddccceceddccceeeffcceeeeefcceggfffcceehhff abbbbbccaaabbcccdabbeeecdbbbeeeeffggeeeefgggggeefffgggeefffggghe aaaabbbbaaaabbbbcddeebbbcddeebebcddfeeeecddgeeeeccgggehecccgghhe aaabccccaaabbcccadaaccccddddcccedfdddccefffgddddfhggddddfhhhdddd aaabbbbbbbbbbbbcdeeebbccdffgggccddfgggcgdgggggggdgggggggggggghgg abbbbbbbabbbbbbcaabbddbdaaeeddddaaaeffddaaaeefddgaaeehddggghhhdd aabbbccddaabbbeeddabbbbbeedbbbbbbeeefbbbbbeeefgbbbheeeggiibbeeegggibieeeggiiiiiee abbbbbcccaaabcccccaaabcccccacdccccccccceecffccccccccfghccccccgghhcccccggcccccciii aaaabaaccdddabaaaadddaaeaafdddaaeaaadddgaaaaaddggaaaaaddaaaaaaahhaaaaaaahaaiiaaaa abbccddeeaabdddeeeabbaddeeeaaaadfeefaaaddffffaaaadffffgaaaaffffggahaffffgghhffiff aabccddeeaabcccceeaabccccceaaaccccceffggcccchffgggcchhffggggchhgggggghhiggggghhhh abbbcccccabbbcccddaaaecccdcafaeeccccffaaacccagghaacaiaghhaaaaaahhhaaaaaaaaaaaaaaa aaaabccccaaabbccddaaaabcccdeecccccddccccccfddcccccgffdccccchfffcccchhfffccccciiff abbaaaaaaaaaaaaacdaaacccccdaaaacecccaafaeeegeeaeeeeegeeeeeeeeeeeeehheiiieeeehhhii aaaaabbbbaaaabbbccdaaaaabbcddaabbbbbddddbbeeedffdfffeegffffffffgghfffffighhffffff aabbcccddaabbeddddaabeeddddabbfggdddaafffgdddfffffghddffffgghddgggggghdhgggggihhh aabbbbbbcaabbbbbccabbbbbbbbaddbebbbbadeeebbbbfeeeebbbgfehehbbiifhhhhbiiifhbbbbiii aaaaaabbcddaaabbccdaaaaaeecfaaafaeeeffffffgeeffffffgeehfffffeeeiffffeeeeiiieeeeee aaaabbcddaaaaccccdaaacccccceecccccfceeccccfffecccccfffccccgffffchiggffffchiigffff aaaabbbbcaaaabbbbbaadddddebaaddddeeeaddddddddffffdddddfffddddggfhhddddgghhiiddddd aaaaaaaaabbaaacaaabbbaaccaabdeacccafddegggcgfdeeehgggfdhhhhggggdhhhhhhggdihhhhggg aaaabbbbcaadaaeebcaadaaaabbaadaaaaabaaaaaaaabaffaabbbbgghhabiibgghaabiiigghbbbbii aaaaaabccaaaddabbcaaaabbbbbaaeabbbbbaaeebbbbbfaeebbbgbfaaebbgghaaaagggghaaaagighh aaabbacccaaadbaeccaaadaaeecaaaaaaaccaaaaaffccgaaaaafcaggggaaahagggaaaahagiaaaaaaa abbbbbbbbaaabbbbbbcdaabeebbcdddbbffbdddddddfbdddddfgffdddhdffffhddhdfiffhhhhdiiif aaaabbcccaaadbccccaadddddceaaddddddeaafghddddggfggddddggggggdddggggggdddgiigggddd aaabbbbbbaaaaccbbdaaaaccdddaaaaccdedaaafaaaedaaaaaaaaaghhagaaaagggggiaaagggggiaaa abbbbbbbcaabbbbbbbaddbbbbbbdddbeeeebdfbbegeeedfffegeeefffffgggghfffggggihhhffggii aabccddddaaaacccddeaccfcccceeccfcccceeecffccgcccccfccgcchhccccccchhcciccccchcciic aabbcccccaddbcccccaaaeeeeccaaaaeeeecaaaaeeffcaaeeefffcaaeggffffhgggggfffhgggggffi abbbcccccbbbbbccccbbbbbbbbbbbbbbbbdefffbbbddefdddddddghhhddddggddhdddiggddddddigg aaaaaaabbaaaaaaaccadaaaaaceddaffgeeeddafgggeedddfgggeedhdgggeeedhhhggeeedhhigeeee aabccccddaabbcccedaaaacddddaaaaaddddaaaaaddddffaadddddfffaaagddhffaiigddhhhiiiidd aabbbbcbbaabbbbbbbbbbbbbbbdebbbffdddebbbbbdddbbbbbbdddbbbgggddhbbbbbbddhbbiibbddd aaaaaabbcaaaabbbccaaaaabbccadabbbbcefdddgggccfddddggccddddgghhcddidiiiiiddiiiiiii abbbbbbccabbbbbbccdbbbbbeccddbbbbbbbbbbbbffbbbgbbbfbbhgggbbbbbhggbbibbbhggiiibbbb aaabbbbbcaaabbdeecaaaeedeecaaaaeeeccaafaeeeecaaaccccccgaaccccccgaacchcichhhhhhiii aaaabccdbaaabbccbbaaabbbbbbaeebbbbbbbbbbbbbfbbbbbbbbffgghbbiiifghhbbbiifghhhhbiff aaaaaaaabaaaaaaaacaaadddaccaaaeddaccafeegccccafffggcccahigggccchhiggggcchgggggccc aaaaaabccaaaaaabbcaaaaddbbbeffffbbbgeffffbbbbfffffbbbbhhfhfbbbbhhhhfbbbbiihhffbbb aaaaabcccaaaaabbccaaaadddddaaaaefdddaaagefdddaaggffdddhaggggdddiagggggddiigggggdd aabbbbbccaabaddcccaabaddcccaaaaddcccaaaaaecccfaggaecccfffgcccccfffgcccchiffcccchh aaabbccccaaaaaccdcaaaaaecdcaaaaaedddfgaaaadddfggaaadddgggaaadadggggaaaahggiaaaaah aabbbbbbbaaccbbddbeaecbbfdbeeeebbfbbeeeebbbbbegehbbbbbegehiibbbeeehiiiibeeehhiiib abbbcddddbbbbcddddbbeeeddddeeeeedddfeeeeeeggfeehheeigfeeheeeiffhhhheeiffhhhheefff aaaabbcccdaaaaacccdaaaaecfcaaaaeecccaaaaaggccaaaaaaacchhhaaaccchhiaacccchiiaaaccc aabbcccddaaabcddddaabbbddddaabbdddeeaaaddddffddddddddfddgdhhhffggghhhiffggggghfff aaaaabbbbaaaaabbbbaaaaaacccadaaeccccdddeecccfdedeeecffeeeeeeegfhhheiiegghheeeeeee aabbbccccaadddccceaaddffeeeaadddeeeeaadggeeeeaaddhhheeiaieeeeeeiaieeeeeeiiiieeeee abbbbccccabbbcccccaabbcccccdaebccfffddddcffffdddccffffddddcgfffddddggfhiddddgghhi aaabcbdddaabbbbbbdeaabbbbddeaaabbbbdeeeffbbbbgbbbbbbbbgggbbhhbbggiiiiibbggggiiiib aaaaabbbcaaaaaaaccdaaaaaeeedddaaaeeeddffaaeeedddggeeeehheeeeeeeeeeeeeeeeeeeeeeiee abbbcddddaebbcddddaabbfddddaaagfddhdaaggffdhhaaagffdhhggggggiihgggggiiiigggggiiii aabaaacddaabaeccadaaaaecaadaaaeeeaaaaaaaaaaffaaaghhhhfaiiiffhffaiiifffffiiiffffff aaabbccccadabeccccadddeccccdddffggccdffffggccddffcccccdfffcccccddccchcccddccchcci aaabbccddaaabbcccdaaaccccedaaaaccceeffafceeeeffffccceeffffccccgfhffcccigfffffiiii aaaabbbbcaaabbdbbcadadddddeaddddddeeddddddeeeffggggeegfffggggggffffhggigffffffgii aabbbcccdbabbbcecdbbbcccccdfbbcdccddfcccddddgfccccdgggfcghhggggccgggggggccgggggii aabbcccccaaaccccccaaaccccccaccccccdeaffccccdeaaffgdddeffffggddeffggghiiiffggghhhi aaaaaabbbaaaaaaabbaacccaabbaacdddaebaacddeeebfgggddbbbfggggbbbbfgggghhhhfggihhhhh aaabbbbccbbbbbccccbbbbbbccdbbbbbccccefffbbcccegggghcccgghghhiccgghhhiiccggghiiiic aabbbccddaaebbbcddaaebbbbddaaabaabfdaaaaaagfdaaaaaaggghiaaaaggghiaaaagggiiaaggggg aaaaaabccaaaaabbccdaaaabcccaaacaccccaecccccccfefccgchcffffggghhffgggghhhffggggiih aabbbccccaaadcccccaaaddccccaaaaaeeccaffffecccffffffcccfffffffggffffhhffgfffiihfff aabbbccccdaebcccccdaeeeefccdeeeeeffgeeeeffffgehhffffighhhfffiiihhhfhhiiihhhhhiiii aabbbccccaabdbdedcaabdddeddffgddeeddfdgddddddfddddddddfddddddddddddddhhidddddddii aaaaaaaaaaaaaaaaaaabcaaadaaeabcaaaddeeeeffaafeeeeegffffeeeeeggffeeeeeeggffheeeeeggihheeeejggiiiieejj aaaaaaaaaabaaaaaaaaabaaaccaaaaaaddcccceaaaafccggehiiiffggfhhiiiffffffhiiiiffffffiiiiffffffiiiiiijfff aaaaabccbbaadaabbcbbdddabbbbbbddddebbbffddeeeeeefgeeeeeeeeggheeeigggggheeeigggggeeeeggggggeeeeggggjg aaaaabbcccaaaaaaaaccaaaaaaaaacadaaaaaaecfdaaagaahcfaaagggghhffaaghhhhhiffgghjjjhiiggghhjjjiigghhhhjj aaaaabbbcdaeaaaacccdaeaaaaccccaaaaaaccccaaaaaaacccaaafafccccgaffffhcccaaffffhhchaaiihhhhhhaaiihhhhjj aaabbccdddaaaaccccddaeeeccccddeeeececcdfeeeeeeccgfeeeeeefcffeeefffffffheefifffffheefififffiiiiiiijjf abbccccdddaabcccccdeaacccccceeafccccccccafccccccgcffccccchggfcccchhhggcccccccccccccccijccccccciiiccc aaaaaaaaaaaaaaaaaabacdaaaaabbacdddaaabbbeeedddffffeeedgfffhheeeggiffhheeegggffhheeejjjffffeeejjjffff aabbbbbcbbaabbbbbbbbddbbbbbbbbddbbbbebbbdddfbbegbbdddffbbgbgdddhbbbgggdddhbbggggdddhhhhggidddjjjjggi aabbbbcbbbdabbbbbbbbddbbbeebbedddbbeeffeddbbbeeeeedddddeeeeeddddeeegeehhdeeeegiehhheeeegiihhhejjeeee abbbbcccccabbbbcccccbbbbdeccccfffeeeccccffeeeeccccgggeeeeeccggggggeehcggggggeehhgggggggiihjjgggggiih aaaabbccccaabbbddcccaabbbeecceaabbbbeeeeaaabbbeeeefaffffeeeefffffghehefffggghhhhffggggihhhffggjjhhhh aaaaaaaabbcaaaaaabbbccaaaaaaddceefagghddfefffghhddfffffhhhddffffhhhhhhfffhhhhhhhihhhhhhjjhiihhhhhjjj aaaaaabbccaaaaaaacccaaaadaadccdeedddddccdddddddddddddfdddgghddddddggghdddddddgggiijddgggggjjjddggggg abbbbcccccabdbbcccccdddbecccccddeeeccccccccccccccccccccccccfgghcccccccghhhhhcijjhhhhhhciijhhhhhhiiij aabbccdddeaabbccceeecbbbccceeeccccccceeecccccceeffcccccccggghhhccccggghhicccggggchccccggggcccccjjjgg aaaaaaaaabcaaaaaaaabaaaaaaaabbdddaeaaabbdddfeaaaabdddfaaaaabddaaaaggaghhaaaaiggghhhhiiiiighhhhiijjgg aaaaaabbccaaaaabbbccdaeaebbbccddeeeebbccdddeffbbgcdddfffbbbbdhhffffbbbiifffffbbbiffbbbbbbbifffffbjjb aaaabcccccaaaabbbbccddbbbbbcccdbbbbbbcccebbbbfbbgcebbbbfbbccebbhbffhccbbbhhhhhiibbbhhjjjiibbbjjjiiii aaaabbbbccdaaaaaaaccdaaaaaaccedffaaaaaeeddfffaaaeeddggggaaeehhhhggaaeehhhhhiaaeehhhhhiaaaajhhhhiiiaa aaaaaaabbbaaaaaaaabbaacaaaadbbcccaaaedbbcccaaaeebbfaaaaaagggaaaaaaaaaghaaaiaaagghhaaijjjjghhaaajjjgg aaabbacdddaaaaaaccdcaaaaaacccceeaaaacccceeaffccggcffaffcccggfffffcggggfffffhhghgffiifhhhhgfjjjfhhhhh abbbcccdddaaabcccddebbbbbcccddbbbbccccddbbbcccdddfbbbcccddffggbhhhhhffghhhhhhfffgggiijhhffgggijjjjff aabbbbbbbbaccccbbbbbaccccbcbbbaacdccceeeffcfgcchheffcfgccchhffffggghhhffffgggghhiifffffhhhiiiiiffjjj aaaaaabbbcaaaaaaabccaaaaaaaaccadaaeaaaccfdaeeaaaaaffffffaaaaffffffffagffffhfiiigffffhjiiigffffjjjiii aaaabbccccaaaabdccceaaaddddcccffaddcccccffddgcchccfffdgcchhciiiigcchhciiiiiihhhhiiiiihhihhijjiiiiiii aaaaabbbbcaadeeebbbceddebbbbcceeeeebfffceeeeeeffffeegeeefhhfeeggghhhffeeegggihjfeeegggijjfeeeeggjjjj aabbbbbcddaaaabbbccdaaaaabcccceeeaaacccceeeeeccccfeeeeecccccggeeeccccchheeeijcccheeeeijccchhhhhiiicc abbbbbbbccababbbbbbcaaabbbbcccdaaaabbcccdddaeebfggdhhaeeefggdaaafeffggaaaafffggiaaaafjjigiaaaaajiiii aaabccccccaaacccccccdaeeeeecffddeeeeghhfddeddeghhhdddddeggghdddidggghhdddiggjgggdddiijjgggddddiijjjg'/*END*/.split(' ').filter(Boolean);
const COUNT = DATA.length;
const decode = s => ({ n: Math.round(Math.sqrt(s.length)), reg: Array.from(s, c => c.charCodeAt(0) - 97) });
const makeLevel = l => decode(DATA[l - 1]);
const dayKey = d => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
const daily = d => generate(dayKey(d), [9, 7, 7, 8, 8, 8, 9][d.getDay()]);
// days in a row ending today (or yesterday, if today is still open)
function streak(done, today) {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  if (!done[dayKey(d)]) d.setDate(d.getDate() - 1);
  let n = 0;
  while (done[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/* ---------------- UI ---------------- */
const PAL = ['#e9a99c', '#a9c7e8', '#b9d7a0', '#f1dc8b', '#c9b4e0', '#f2bf8a', '#9ed3cd', '#e9b6d2', '#c9c6bd', '#c7a98c'];
const PACKS = ['5 and 6', '7 x 7', '7 x 7 harder', '8 x 8', '8 x 8 harder', '9 x 9', '9 x 9 harder', '10 x 10'];
const CSS = `
.g-queens{position:absolute;inset:0;background:#faf8f3;color:#1a1a1a;--bg:#faf8f3;--surface:#fff;--surface-2:#fff;--surface-3:#e8e3d7;--line:#d9d4c8;--text:#1a1a1a;--muted:#6f6b63;--faint:#9a958b;--accent:#1a1a1a;--on-accent:#faf8f3;--display:Georgia,"Times New Roman",serif}
.g-queens .pane{position:absolute;inset:0}
.g-queens .btn{background:transparent;color:#1a1a1a;box-shadow:inset 0 0 0 1.5px #1a1a1a;border-radius:999px;min-height:42px}
.g-queens .btn.primary{background:#1a1a1a;color:#faf8f3}
.g-queens .ls-title,.g-queens .ls-tab b,.g-queens .rp-bar-t b,.g-queens .rp-card h3,.g-queens .howto-card h3{font-stretch:normal}
.g-queens .ls-tab b{font-size:15px}
.g-queens .ls-head{flex-wrap:wrap}
.g-queens .ls-head>div.qn-daily{flex:1 0 100%;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0 2px;border-top:1px solid #d9d4c8;font-size:14px;color:#6f6b63}
.g-queens .qn-daily b{display:block;font:700 17px Georgia,serif;color:#1a1a1a}
.g-queens .lv{min-height:56px;border-radius:6px;background:#fff;box-shadow:inset 0 0 0 1px #d9d4c8}
.g-queens .lv.done{background:#ebe6d9}
.g-queens .lv.cur{box-shadow:inset 0 0 0 2px #1a1a1a}
.g-queens .lv-c{font-size:20px}
.g-queens .rp-bar{border-top:1.5px solid #1a1a1a;border-radius:0}
.g-queens .howto-card{border:1.5px solid #1a1a1a;border-radius:10px}
.g-queens .kit-note{min-height:46px;display:flex;align-items:center;justify-content:center}
.g-queens .kit-controls{gap:6px}
.g-queens .kit-btn{padding:0 14px;min-width:0}
.g-queens canvas{cursor:pointer}
`;
const ease = t => 1 - Math.pow(1 - t, 3);
const time = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

function mount(el, ctx) {
  const A = window.Arcade, K = A.kit, col = K.colors;
  const root = document.createElement('div'), mapPane = document.createElement('div'), playPane = document.createElement('div');
  root.className = 'g-queens'; mapPane.className = playPane.className = 'pane';
  root.append(mapPane, playPane); el.append(root); playPane.hidden = true;
  const kit = K.frame(playPane);
  const OPT = ctx.opts || {}, _kb = kit.buttons, _ks = kit.stats;
  kit.buttons = l => _kb.call(kit, OPT.hints === false ? l.filter(b => b.label !== 'Hint') : l);
  kit.stats = l => _ks.call(kit, OPT.timer === false ? l.filter(x => x[0] !== 'Time') : l);
  let id = null, level = 0, pz = null, marks = [], history = [], auto = !!(ctx.opts && ctx.opts.auto), seconds = 0, hints = 0, hint = null, drag = null, cursor = -1, done = false, doneT = 0, pops = new Map(), raf = 0, alive = true, report = null, timer = 0, help = null;
  let G = { x: 0, y: 0, s: 40 };

  const ls = A.ui.levelSelect(mapPane, { count: COUNT, pack: 30, packs: PACKS, save: ctx.save, title: 'Queens', onPick: l => start(l) });
  const dailyRow = document.createElement('div'); dailyRow.className = 'qn-daily';
  ls.el.querySelector('.ls-head').append(dailyRow);
  function paintDaily() {
    const now = new Date(), solvedDays = ctx.save.get('daily', {}), t = solvedDays[dayKey(now)], run = streak(solvedDays, now);
    dailyRow.textContent = '';
    const text = document.createElement('div'), title = document.createElement('b'), sub = document.createElement('span'), btn = document.createElement('button');
    title.textContent = 'Daily puzzle, ' + now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    sub.textContent = (t ? 'Solved in ' + time(t) : 'Not solved yet') + (run ? '. Streak: ' + run + (run === 1 ? ' day' : ' days') : '');
    text.append(title, sub);
    btn.className = 'btn sm' + (t ? '' : ' primary'); btn.textContent = t ? 'Replay' : 'Play';
    btn.onclick = () => { ctx.sfx('tap'); start('daily'); };
    dailyRow.append(text, btn);
  }
  paintDaily();

  const clock = setInterval(() => { if (id && !done && !document.hidden) { seconds++; stats(); if (seconds % 5 === 0) persist(); } }, 1000);
  const queens = () => new Set(marks.map((v, k) => v === 2 ? k : -1).filter(k => k >= 0));
  function stats() { kit.stats([id === 'daily' ? ['Puzzle', 'Daily'] : ['Level', level], ['Crowns', queens().size + '/' + pz.n], ['Time', time(seconds)]]); }
  const persist = () => { if (id && !done) ctx.save.set('play', { id, day: id === 'daily' ? pz.day : 0, marks, seconds, hints }); };
  function buttons() {
    if (done) return;
    kit.buttons([
      { label: 'Undo', disabled: !history.length, onClick: undo },
      { label: 'Hint', onClick: giveHint },
      { label: 'Auto X', on: auto, onClick: () => { auto = !auto; buttons(); kick(); } },
      { label: 'Clear', disabled: !marks.some(v => v), onClick: () => { remember(); marks.fill(0); hint = null; changed(); } },
      { label: 'Levels', onClick: leave }
    ]);
  }
  function closeReport() { clearTimeout(timer); if (report) { report.close(); report = null; } kit.root.style.bottom = ''; }
  function start(which, fresh) {
    closeReport();
    id = which; level = which === 'daily' ? 0 : which;
    if (which === 'daily') { const now = new Date(); pz = daily(now); pz.day = dayKey(now); } else pz = makeLevel(which);
    const saved = !fresh && ctx.save.get('play', null);
    const ok = saved && saved.id === which && saved.marks.length === pz.n * pz.n && (which !== 'daily' || saved.day === pz.day);
    marks = ok ? saved.marks : new Array(pz.n * pz.n).fill(0);
    seconds = ok ? saved.seconds | 0 : 0; hints = ok ? saved.hints | 0 : 0;
    history = []; hint = null; drag = null; cursor = -1; done = false; pops.clear();
    mapPane.hidden = true; playPane.hidden = false;
    kit.note(''); stats(); buttons(); kick();
    if (!help) help = A.ui.howTo(playPane, { key: 'queens', title: 'How to play', steps: ['Put one crown in every row, every column and every color.', 'Crowns can never touch each other, not even at the corners.', 'Tap once for an X, twice for a crown, three times to clear. Drag to X several squares.'] });
  }
  function leave() { persist(); closeReport(); id = null; playPane.hidden = true; mapPane.hidden = false; ls.refresh(); paintDaily(); }
  function remember() { history.push(marks.slice()); if (history.length > 200) history.shift(); }
  function undo() { if (done || !history.length) return; marks = history.pop(); hint = null; changed(); }
  function changed() {
    kit.note(hint ? hint.text : '');
    stats(); buttons(); persist(); kick();
    if (solvedBy(pz.n, pz.reg, queens())) finish();
  }
  function giveHint() {
    if (done) return;
    const { n, reg } = pz, answer = solutions(n, reg, 1)[0], set = queens();
    const right = k => answer[(k / n) | 0] === k % n;
    const wrong = [...set].find(k => !right(k)), crossed = marks.findIndex((v, k) => v === 1 && right(k));
    if (wrong != null) hint = { cells: [wrong], because: [], text: 'This crown is in the wrong place.' };
    else if (crossed >= 0) hint = { cells: [crossed], because: [], text: 'This X is wrong. A crown can go here.' };
    else {
      const open = marks.map(v => v !== 1);
      for (const q of set) { open[q] = false; for (const k of attacks(n, reg, q)) open[k] = false; }
      const m = deduce(n, reg, open, set);
      if (m) hint = { cells: m.place != null ? [m.place] : m.remove, because: m.because || [], text: m.text };
      else { const r = answer.findIndex((c, r) => !set.has(r * n + c)); hint = { cells: [r * n + answer[r]], because: [], text: 'Try a crown here.' }; }
    }
    hints++; hint.t = performance.now();
    kit.note(hint.text); persist(); kick();
  }
  function finish() {
    done = true; doneT = performance.now(); hint = null; drag = null;
    ctx.save.set('play', null); kit.note('');
    const which = id, L = level;
    let run = 0;
    if (which === 'daily') {
      const days = ctx.save.get('daily', {});
      if (!days[pz.day]) days[pz.day] = Math.max(1, seconds);
      ctx.save.set('daily', days); run = streak(days, new Date());
    } else ls.complete(L, hints ? 2 : 3);
    timer = setTimeout(() => {
      if (!alive || id !== which) return;
      ctx.sfx('win'); kit.buttons([]);
      report = A.ui.report(playPane, {
        title: which === 'daily' ? 'Daily solved' : 'Level ' + L + ' solved', sub: time(seconds) + (hints ? ', with ' + hints + (hints === 1 ? ' hint' : ' hints') : ', no hints'),
        stats: [['Time', time(seconds)], ['Hints', hints]].concat(which === 'daily' ? [['Day streak', run]] : []),
        buttons: (which !== 'daily' && L < COUNT ? [{ label: 'Next level', primary: true, onClick: () => start(L + 1, true) }] : []).concat([{ label: 'Levels', primary: which === 'daily', onClick: leave }])
      });
      requestAnimationFrame(() => { if (report && report.el) kit.root.style.bottom = report.el.offsetHeight + 'px'; });
    }, 700);
  }

  /* drawing */
  function crown(g, cx, cy, s, color) {
    const w = s * .56, h = s * .42, x = cx - w / 2, y = cy - h / 2 - s * .03;
    g.fillStyle = color; g.beginPath();
    g.moveTo(x, y + h * .12); g.lineTo(x + w * .27, y + h * .5); g.lineTo(x + w * .5, y); g.lineTo(x + w * .73, y + h * .5); g.lineTo(x + w, y + h * .12);
    g.lineTo(x + w * .86, y + h * .86); g.lineTo(x + w * .14, y + h * .86); g.closePath(); g.fill();
    g.fillRect(x + w * .14, y + h * .96, w * .72, h * .18);
  }
  function cross(g, cx, cy, a) { g.beginPath(); g.moveTo(cx - a, cy - a); g.lineTo(cx + a, cy + a); g.moveTo(cx + a, cy - a); g.lineTo(cx - a, cy + a); g.stroke(); }
  function draw(g, w, h) {
    if (!pz) return;
    const now = performance.now(), { n, reg } = pz;
    const s = Math.floor(Math.min((w - 4) / n, (h - 4) / n, 72)), size = s * n, x = Math.round((w - size) / 2), y = Math.round((h - size) / 2);
    G = { x, y, s };
    g.clearRect(0, 0, w, h);
    const set = queens(), bad = OPT.clash === false ? new Set() : conflicts(n, reg, set), blocked = new Set();
    if (auto) for (const q of set) for (const k of attacks(n, reg, q)) blocked.add(k);
    for (let k = 0; k < n * n; k++) {
      const px = x + (k % n) * s, py = y + ((k / n) | 0) * s;
      g.fillStyle = PAL[reg[k]]; g.fillRect(px, py, s, s);
      if (bad.has(k)) {
        g.save(); g.beginPath(); g.rect(px, py, s, s); g.clip(); g.strokeStyle = col.red; g.lineWidth = 3;
        for (let i = -s; i < s; i += 9) { g.beginPath(); g.moveTo(px + i, py + s); g.lineTo(px + i + s, py); g.stroke(); }
        g.restore();
        g.fillStyle = PAL[reg[k]]; g.beginPath(); g.arc(px + s / 2, py + s / 2, s * .34, 0, 7); g.fill();
      }
      const p = pops.get(k), q = p ? Math.min(1, (now - p) / 130) : 1;
      if (marks[k] === 2) {
        let k2 = .6 + .4 * ease(q) + Math.sin(q * Math.PI) * .1;
        if (done) { const d = (now - doneT - ((k / n) | 0) * 45) / 220; if (d > 0 && d < 1) k2 *= 1 + Math.sin(d * Math.PI) * .3; }
        crown(g, px + s / 2, py + s / 2, s * k2, bad.has(k) ? col.red : col.ink);
      } else if (!done && (marks[k] === 1 || blocked.has(k))) {
        g.strokeStyle = marks[k] === 1 ? 'rgba(26,26,26,.68)' : 'rgba(26,26,26,.34)'; g.lineWidth = Math.max(1.5, s * .045);
        cross(g, px + s / 2, py + s / 2, s * .13 * (.6 + .4 * ease(q)));
      }
    }
    // thin lines inside a color, heavy lines between colors
    g.fillStyle = 'rgba(26,26,26,.22)';
    for (let i = 1; i < n; i++) { g.fillRect(x + i * s, y, 1, size); g.fillRect(x, y + i * s, size, 1); }
    g.fillStyle = col.ink;
    const t = 2.5;
    for (let k = 0; k < n * n; k++) {
      const c = k % n, r = (k / n) | 0;
      if (c < n - 1 && reg[k] !== reg[k + 1]) g.fillRect(x + (c + 1) * s - t / 2, y + r * s - t / 2, t, s + t);
      if (r < n - 1 && reg[k] !== reg[k + n]) g.fillRect(x + c * s - t / 2, y + (r + 1) * s - t / 2, s + t, t);
    }
    g.strokeStyle = col.ink; g.lineWidth = t; g.strokeRect(x, y, size, size);
    if (hint) {
      g.lineWidth = 2; g.setLineDash([4, 3]); g.strokeStyle = col.ink;
      for (const k of hint.because) if (!hint.cells.includes(k)) g.strokeRect(x + (k % n) * s + 5, y + ((k / n) | 0) * s + 5, s - 10, s - 10);
      g.setLineDash([]); g.lineWidth = 3.5; g.strokeStyle = col.paper;
      for (const k of hint.cells) { const px = x + (k % n) * s, py = y + ((k / n) | 0) * s; g.strokeRect(px + 3, py + 3, s - 6, s - 6); g.lineWidth = 1.5; g.strokeStyle = col.ink; g.strokeRect(px + 5.5, py + 5.5, s - 11, s - 11); g.lineWidth = 3.5; g.strokeStyle = col.paper; }
    }
    if (cursor >= 0 && !done) { g.strokeStyle = col.ink; g.lineWidth = 3; g.setLineDash([6, 4]); g.strokeRect(x + (cursor % n) * s + 3, y + ((cursor / n) | 0) * s + 3, s - 6, s - 6); g.setLineDash([]); }
  }
  const cv = K.canvas(kit.stage, draw);
  function frame() {
    raf = 0; cv.redraw();
    const now = performance.now();
    for (const [k, t] of pops) if (now - t > 140) pops.delete(k);
    if (pops.size || (done && now - doneT < 750)) kick();
  }
  function kick() { if (!raf && alive) raf = requestAnimationFrame(frame); }

  /* input */
  function put(k, v) {
    if (marks[k] === v) return;
    marks[k] = v; pops.set(k, performance.now());
    ctx.sfx(v === 2 ? 'place' : 'tick');
    if (v === 2 && conflicts(pz.n, pz.reg, queens()).has(k)) ctx.sfx('bad');
  }
  function cellAt(e) {
    const p = cv.point(e), c = Math.floor((p.x - G.x) / G.s), r = Math.floor((p.y - G.y) / G.s);
    return r >= 0 && c >= 0 && r < pz.n && c < pz.n ? r * pz.n + c : -1;
  }
  cv.el.addEventListener('contextmenu', e => e.preventDefault());
  cv.el.addEventListener('pointerdown', e => {
    if (done || drag || !pz) return;
    const k = cellAt(e);
    if (k < 0) return;
    e.preventDefault(); cv.el.setPointerCapture(e.pointerId);
    cursor = -1; hint = null;
    if (e.button === 2) { remember(); put(k, marks[k] === 2 ? 0 : 2); changed(); return; }
    // empty squares take their X at once; anything else waits to see if this is a drag
    drag = { id: e.pointerId, k, last: k, was: marks[k], moved: false };
    remember();
    if (marks[k] === 0) put(k, 1);
    kick();
  });
  cv.el.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const k = cellAt(e);
    if (k < 0 || k === drag.last || drag.was === 2) return;
    if (!drag.moved) { drag.moved = true; if (drag.was === 1) put(drag.k, 0); }
    drag.last = k;
    if (drag.was === 0 && marks[k] === 0) put(k, 1);
    if (drag.was === 1 && marks[k] === 1) put(k, 0);
    kick();
  });
  const up = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (!d.moved) { if (d.was === 1) put(d.k, 2); else if (d.was === 2) put(d.k, 0); }
    changed();
  };
  cv.el.addEventListener('pointerup', up);
  cv.el.addEventListener('pointercancel', up);
  const unkey = K.keys((k, down) => {
    if (!down || !id || done) return;
    const n = pz.n;
    if (k.startsWith('Arrow')) {
      if (cursor < 0) cursor = 0;
      else { const r = (((cursor / n) | 0) + (k === 'ArrowDown' ? 1 : k === 'ArrowUp' ? -1 : 0) + n) % n, c = ((cursor % n) + (k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? -1 : 0) + n) % n; cursor = r * n + c; }
      kick();
    } else if (cursor >= 0 && (k === ' ' || k === 'Enter' || k === 'x' || k === 'q')) {
      remember(); hint = null;
      put(cursor, k === 'x' ? (marks[cursor] === 1 ? 0 : 1) : k === 'q' ? (marks[cursor] === 2 ? 0 : 2) : (marks[cursor] + 1) % 3);
      changed();
    } else if (k === 'z' || k === 'u' || k === 'Backspace') undo();
    else if (k === 'h') giveHint();
  });
  return { destroy() { alive = false; persist(); cancelAnimationFrame(raf); clearTimeout(timer); clearInterval(clock); unkey(); cv.destroy(); help && help.close(); ls.destroy(); root.remove(); } };
}

const SPEC = {
  id: 'queens', title: 'Queens', tagline: 'One crown per row, column and color', cat: 'puzzle', kind: 'solo',
  how: 'Place one crown in every row, column and color. Crowns cannot touch, even at the corners. 240 puzzles and a new one every day.',
  options: [
    { id: 'auto', label: 'Auto X marks', hint: 'Crosses out squares a crown attacks. Easier.', type: 'toggle', default: false },
    { id: 'clash', label: 'Show clashes', hint: 'Marks crowns that attack each other in red.', type: 'toggle', default: true },
    { id: 'timer', label: 'Show timer', hint: 'Turn off to play without a clock in view.', type: 'toggle', default: true },
    { id: 'hints', label: 'Hint button', hint: 'Shows a hint button while you play.', type: 'toggle', default: true }
  ],
  colors: ['#76589e', '#352448'], players: { min: 1, max: 1 }, modes: [],
  cover() {
    const rows = ['aaabb', 'acabb', 'ccdde', 'ccdde', 'cddee'];
    let t = '';
    rows.forEach((row, r) => [...row].forEach((ch, c) => { t += `<rect x="${66 + c * 76}" y="${66 + r * 76}" width="76" height="76" fill="${PAL[ch.charCodeAt(0) - 97]}" stroke="#1a1a1a" stroke-width="2"/>`; }));
    const crown = (x, y) => `<path d="M${x} ${y}l12 14 11-20 11 20 12-14-6 30h-34z" fill="#1a1a1a"/>`;
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}${crown(81, 89)}${crown(309, 165)}${crown(157, 241)}<rect x="66" y="66" width="380" height="380" fill="none" stroke="#1a1a1a" stroke-width="7"/></svg>`;
  },
  mount
};
SPEC.logic = { COUNT, DATA, solutions, attacks, deduce, logicSolve, generate, conflicts, solvedBy, makeLevel, daily, dayKey, streak, neighbors };
if (typeof document !== 'undefined') Arcade.css(CSS);
Arcade.register(SPEC);
})();
