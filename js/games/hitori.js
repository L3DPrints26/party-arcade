(function () {
'use strict';
/* ---------------- rules ---------------- */
// Shade some cells so that no number repeats among the cells left open in any row or column,
// shaded cells never touch along a side, and all open cells stay connected in one piece.
// A puzzle is { n, a: [number per cell] }. The board is { s: [0 unknown, 1 shaded, 2 open (circled)] }.
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const nbrs = (n, k) => { const r = (k / n) | 0, c = k % n, o = []; if (r) o.push(k - n); if (r < n - 1) o.push(k + n); if (c) o.push(k - 1); if (c < n - 1) o.push(k + 1); return o; };
const peersOf = (n, k) => { const r = (k / n) | 0, c = k % n, o = []; for (let i = 0; i < n; i++) { if (i !== c) o.push(r * n + i); if (i !== r) o.push(i * n + c); } return o; };
const WEIGHT = [0, 1, 3, 8];
// are all cells not shaded (unknown counts as open) in one piece?
function connected(n, s) {
  const open = []; for (let k = 0; k < n * n; k++) if (s[k] !== 1) open.push(k);
  if (!open.length) return true;
  const seen = new Set([open[0]]), st = [open[0]];
  while (st.length) for (const j of nbrs(n, st.pop())) if (s[j] !== 1 && !seen.has(j)) { seen.add(j); st.push(j); }
  return seen.size === open.length;
}
// something is already broken
function broken(p, s) {
  const n = p.n, a = p.a;
  for (let k = 0; k < n * n; k++) {
    if (s[k] === 1) { for (const j of nbrs(n, k)) if (s[j] === 1) return true; if (!reason(p, s, k)) return true; }
    if (s[k] === 2) for (const j of peersOf(n, k)) if (s[j] === 2 && a[j] === a[k]) return true;
  }
  return !connected(n, s);
}
// a shaded cell is only there to remove a repeat: the same number must stay open in its row or column
function reason(p, s, k) { return peersOf(p.n, k).some(j => p.a[j] === p.a[k] && s[j] !== 1); }
function dupPeers(p, k) { return peersOf(p.n, k).filter(j => p.a[j] === p.a[k]); }
// deductions of the lowest tier (<= cap) that has any: 1 simple rules, 2 keeping the open cells together, 3 trying a cell and seeing it fail
function scan(p, s, cap) {
  const n = p.n, a = p.a, out = [];
  const add = (sets, because, text, tier) => { sets = sets.filter(([k, x]) => s[k] === 0 && x); if (sets.length) out.push({ sets, because, text, tier }); };
  for (let k = 0; k < n * n; k++) {
    if (s[k] === 1) add(nbrs(n, k).map(j => [j, 2]), [k], 'Shaded cells can never touch, so every cell next to a shaded one stays open.', 1);
    if (s[k] === 2) { const d = dupPeers(p, k); add(d.map(j => [j, 1]), [k], `This ${a[k]} stays open, so every other ${a[k]} in its row and column must be shaded.`, 1); }
    if (s[k] === 0 && !dupPeers(p, k).length) add([[k, 2]], [k], `No other ${a[k]} in its row or column, so there is nothing to remove here. It stays open.`, 1);
    else if (s[k] === 0 && !reason(p, s, k)) add([[k, 2]], dupPeers(p, k), `Every other ${a[k]} around this cell is shaded, so this one stays open.`, 1);
  }
  const lines = [];
  for (let i = 0; i < n; i++) { lines.push(Array.from({ length: n }, (_, c) => i * n + c)); lines.push(Array.from({ length: n }, (_, r) => r * n + i)); }
  for (const ln of lines) {
    for (let j = 1; j < n - 1; j++) if (a[ln[j - 1]] === a[ln[j + 1]]) add([[ln[j], 2]], [ln[j - 1], ln[j + 1]], `${a[ln[j - 1]]} on both sides: shading this cell would leave two ${a[ln[j - 1]]}s open. It stays open.`, 1);
    for (let j = 0; j < n - 1; j++) if (a[ln[j]] === a[ln[j + 1]]) {
      const x = a[ln[j]]; add(ln.filter((k, i) => i !== j && i !== j + 1 && a[k] === x).map(k => [k, 1]), [ln[j], ln[j + 1]], `Two ${x}s side by side: one must be shaded, so any other ${x} in this line is shaded too.`, 1);
    }
  }
  if (out.length || cap < 2) return out;
  for (let k = 0; k < n * n; k++) if (s[k] === 0) {
    s[k] = 1;
    const cut = !connected(n, s);
    s[k] = 0;
    if (cut) add([[k, 2]], [k], 'Shading this cell would cut the open cells into separate pieces. It stays open.', 2);
  }
  // a shaded cell whose neighbor could not be anything but open leaves a lone open cell: handled by the cut rule above
  if (out.length || cap < 3) return out;
  for (let k = 0; k < n * n; k++) if (s[k] === 0) {
    for (const x of [1, 2]) {
      const t = s.slice(); t[k] = x;
      if (fails(p, t)) { add([[k, 3 - x]], [k], x === 1 ? 'If this cell were shaded, the rules would break a few steps later. It stays open.' : 'If this cell stayed open, the rules would break a few steps later. It must be shaded.', 3); break; }
    }
  }
  return out;
}
// follow the simple rules from a guess; true when they run into a broken rule
function fails(p, t) {
  for (let g = 0; g < 80; g++) {
    if (broken(p, t)) return true;
    const ds = scan(p, t, 2);
    if (!ds.length) return false;
    for (const d of ds) for (const [k, x] of d.sets) if (t[k] === 0) t[k] = x;
  }
  return false;
}
function logicSolve(p, cap, s0) {
  const s = s0 ? s0.slice() : new Array(p.n * p.n).fill(0);
  let tier = 0, score = 0;
  for (let g = 0; g < 500; g++) {
    const ds = scan(p, s, cap || 3);
    if (!ds.length) break;
    let any = false;
    for (const d of ds) for (const [k, x] of d.sets) if (s[k] === 0) { s[k] = x; any = true; tier = Math.max(tier, d.tier); score += WEIGHT[d.tier]; }
    if (!any) break;
    if (broken(p, s)) return { ok: false, s, tier, score };
  }
  const ok = s.every(x => x) && solvedBy(p, s);
  return { ok, s, tier, score };
}
const wrongSet = (p, s) => {
  const n = p.n, bad = new Set();
  for (let k = 0; k < n * n; k++) {
    if (s[k] === 1) { for (const j of nbrs(n, k)) if (s[j] === 1) { bad.add(k); bad.add(j); } if (!reason(p, s, k)) bad.add(k); }
    if (s[k] === 2) for (const j of peersOf(n, k)) if (s[j] === 2 && p.a[j] === p.a[k]) { bad.add(k); bad.add(j); }
  }
  return bad;
};
// finished: the shaded cells satisfy every rule (unknown cells count as open)
function solvedBy(p, s) {
  const n = p.n, a = p.a;
  for (let k = 0; k < n * n; k++) {
    if (s[k] === 1) { for (const j of nbrs(n, k)) if (s[j] === 1) return false; if (!reason(p, s, k)) return false; }
    else for (const j of peersOf(n, k)) if (s[j] !== 1 && a[j] === a[k]) return false;
  }
  return connected(n, s);
}
// independent check: plain backtracking over shaded / open, no deductions
function solutions(p, max) {
  const n = p.n, a = p.a, s = new Array(n * n).fill(0);
  let count = 0, first = null;
  const go = k => {
    if (count >= max) return;
    if (k === n * n) { if (connected(n, s) && solvedBy(p, s)) { count++; if (!first) first = s.slice(); } return; }
    const r = (k / n) | 0, c = k % n;
    for (const x of [2, 1]) {
      if (x === 1) { if ((c && s[k - 1] === 1) || (r && s[k - n] === 1) || !dupPeers(p, k).length) continue; }
      else {
        let dup = false;
        for (let i = 0; i < c && !dup; i++) if (s[r * n + i] === 2 && a[r * n + i] === a[k]) dup = true;
        for (let i = 0; i < r && !dup; i++) if (s[i * n + c] === 2 && a[i * n + c] === a[k]) dup = true;
        if (dup) continue;
      }
      s[k] = x;
      // a shaded cell may not be the last chance for its duplicates: every number must be open somewhere in a line it shares
      if (c === n - 1 && !rowDone(r)) { s[k] = 0; continue; }
      go(k + 1);
      if (count >= max) return;
    }
    s[k] = 0;
  };
  // after a row is complete, cells of earlier rows can no longer be changed: no open cell may repeat one of them
  const rowDone = r => {
    for (let i = 0; i < n; i++) if (s[r * n + i] === 1 && r > 0 && false) return false;
    // the open cells so far must still be able to join: every open component must touch row r (or be the only one)
    const seen = new Set(), comps = [];
    for (let k = 0; k < (r + 1) * n; k++) if (s[k] === 2 && !seen.has(k)) {
      const comp = [k]; seen.add(k);
      for (let q = 0; q < comp.length; q++) for (const j of nbrs(n, comp[q])) if (j < (r + 1) * n && s[j] === 2 && !seen.has(j)) { seen.add(j); comp.push(j); }
      comps.push(comp);
    }
    if (r === n - 1) return true;
    return comps.every(cp => cp.some(k => k >= r * n));
  };
  go(0);
  return { count, first };
}

/* ---------------- generation ---------------- */
function latin(n, rnd) {
  const v = new Array(n * n).fill(0);
  const go = k => {
    if (k === n * n) return true;
    const r = (k / n) | 0, c = k % n, used = new Set();
    for (let i = 0; i < c; i++) used.add(v[r * n + i]);
    for (let i = 0; i < r; i++) used.add(v[i * n + c]);
    for (const x of shuffle(Array.from({ length: n }, (_, i) => i + 1), rnd)) { if (used.has(x)) continue; v[k] = x; if (go(k + 1)) return true; }
    v[k] = 0; return false;
  };
  go(0);
  return v;
}
function candidate(n, rnd, density) {
  const a = latin(n, rnd), s = new Array(n * n).fill(0), want = Math.round(n * n * density);
  let shaded = 0;
  for (const k of shuffle(Array.from({ length: n * n }, (_, i) => i), rnd)) {
    if (shaded >= want) break;
    if (nbrs(n, k).some(j => s[j] === 1)) continue;
    s[k] = 1;
    if (!connected(n, s)) { s[k] = 0; continue; }
    shaded++;
  }
  for (let k = 0; k < n * n; k++) if (s[k] === 1) {
    const opts = peersOf(n, k).filter(j => s[j] !== 1).map(j => a[j]);
    a[k] = opts[Math.floor(rnd() * opts.length)];
  }
  return { n, a };
}
const COUNT = 120, PER = 20, K = 4;
const PACKS = ['4 x 4 and 5 x 5', '6 x 6', '7 x 7', '8 x 8', '8 x 8 harder', '9 x 9'];
function params(level) {
  const pack = Math.floor((level - 1) / PER), pos = (level - 1) % PER;
  const n = [pos < 6 ? 4 : 5, 6, 7, 8, 8, 9][pack];
  return { n, minTier: [1, 1, 1, 1, 2, 2][pack], cap: [1, 2, 2, 3, 3, 3][pack], pos: pos / (PER - 1), density: [.2, .22, .24, .25, .25, .26][pack] };
}
function generateSeed(seed, par) {
  const rnd = rngFrom(seed), found = [];
  for (let tries = 0; tries < 4000 && found.length < (par.k || K); tries++) {
    const p = candidate(par.n, rnd, par.density);
    const r = logicSolve(p, par.cap);
    if (!r.ok || r.tier < par.minTier) continue;
    if (solutions(p, 2).count !== 1) continue;
    found.push({ p, tier: r.tier, score: r.score });
  }
  if (!found.length) throw new Error('could not build a hitori');
  found.sort((x, y) => x.score - y.score);
  const f = found[Math.round(par.pos * (found.length - 1))];
  f.p.tier = f.tier; f.p.score = f.score;
  return f.p;
}
const generateLevel = level => { const p = generateSeed(level * 6007 + 1, params(level)); return { n: p.n, a: p.a.join(''), t: p.tier }; };
const unpack = d => ({ n: d.n, a: [...d.a].map(Number), tier: d.t });
const daily = date => { const p = generateSeed(dayKey(date) * 13 + 7, { n: [7, 6, 7, 8, 8, 9, 9][date.getDay()], minTier: 1, cap: 3, pos: .5, density: .24, k: 3 }); return { n: p.n, a: p.a, tier: p.tier }; };
/*DATA*/
const DATA = [{"n":4,"a":"4231211231421124","t":1},{"n":4,"a":"4143141212341341","t":1},{"n":4,"a":"2142231114334231","t":1},{"n":4,"a":"2412432132142123","t":1},{"n":4,"a":"3141243342311323","t":1},{"n":4,"a":"4321343221433111","t":1},{"n":5,"a":"1243243125525425221321355","t":1},{"n":5,"a":"3325512325232244153225413","t":1},{"n":5,"a":"3142523211132435411243351","t":1},{"n":5,"a":"1533142513213555324135115","t":1},{"n":5,"a":"2134243525122343245121515","t":1},{"n":5,"a":"3234132224254134314515532","t":1},{"n":5,"a":"2354125215512321135434135","t":1},{"n":5,"a":"5153445323532411135212425","t":1},{"n":5,"a":"3134552434342531343343512","t":1},{"n":5,"a":"3542514253151545234133552","t":1},{"n":5,"a":"2413352314414331354231431","t":1},{"n":5,"a":"2331331542453513533454123","t":1},{"n":5,"a":"4325153153453423555421435","t":1},{"n":5,"a":"3545114532213351321542453","t":1},{"n":6,"a":"635261265352254526356126344613123465","t":1},{"n":6,"a":"632135433216342524561412123653245354","t":1},{"n":6,"a":"651424623614265445242546364265436122","t":1},{"n":6,"a":"533551312654663215635323521436124322","t":1},{"n":6,"a":"213661354162432235661534464422512346","t":2},{"n":6,"a":"143266625431612565236515544523151612","t":2},{"n":6,"a":"434251233425514165645523125146153634","t":2},{"n":6,"a":"462545226324321456314265435321541162","t":2},{"n":6,"a":"231546322115464216155234623451425223","t":1},{"n":6,"a":"162535615124551256424512143651514366","t":1},{"n":6,"a":"364354225634156433533262624343432516","t":2},{"n":6,"a":"136351625134316625351246643361462355","t":2},{"n":6,"a":"136534613225411553564321235464362426","t":2},{"n":6,"a":"613142563234164662312454246553415621","t":2},{"n":6,"a":"553546346614514662255431331522426153","t":2},{"n":6,"a":"526312455123132461254662653251214436","t":2},{"n":6,"a":"446341315124523412132623514532431225","t":2},{"n":6,"a":"151543335124532661245335413652154636","t":2},{"n":6,"a":"114663423532632145351324463462241316","t":2},{"n":6,"a":"162364644236613156321645664123434542","t":2},{"n":7,"a":"1421136314526536325726127411537512474136464742351","t":1},{"n":7,"a":"1653476362375172627551317627457643727415636537255","t":2},{"n":7,"a":"2716715352731616432512137627675224742353717441564","t":1},{"n":7,"a":"1764572365755166217453175634625331654423575546673","t":2},{"n":7,"a":"3675474176152723276415171461164655775641466532715","t":1},{"n":7,"a":"4475763346727671613526742571172662525164321641424","t":1},{"n":7,"a":"3427615433354265422315352266527334624164515165424","t":1},{"n":7,"a":"2762223567437134173277135452636271342735362413167","t":2},{"n":7,"a":"2235627465377256624152157516617142535257214316254","t":2},{"n":7,"a":"5427651653432512677447646522435726715133765652364","t":2},{"n":7,"a":"1663427246173542275645725414742625251425766575135","t":2},{"n":7,"a":"1256347752161217514736542731327726473145744627452","t":2},{"n":7,"a":"5741532547352175677434132154712534637175634355274","t":2},{"n":7,"a":"3564751152517657426426773254746276521175434266616","t":2},{"n":7,"a":"5222674275343151252271436752725757665762165642135","t":1},{"n":7,"a":"7411663544637143641372535364566453267133443526416","t":1},{"n":7,"a":"1625674243251146134572275132713631515611426762413","t":2},{"n":7,"a":"4641573454216253442722455317143574567134356123614","t":2},{"n":7,"a":"3654132342346243165274174647252371464413761457756","t":2},{"n":7,"a":"3675341653575125132742351627516123473463551725567","t":2},{"n":8,"a":"7688832468347622418757662561553832788115751231875473687585458716","t":1},{"n":8,"a":"8727346184741832318776624642235724176185836125186217552272564813","t":1},{"n":8,"a":"1563585282861537687653812358437311372264588335167315268432211757","t":1},{"n":8,"a":"2352568123635274746821662216824318464357387462788645573277413476","t":1},{"n":8,"a":"8621143751582346678214417766812554756117286617515211761417473264","t":2},{"n":8,"a":"6774258842676178817848131453872663185642566176382844136771726376","t":1},{"n":8,"a":"8543812765148382157848812781223521557668526867141857286174168853","t":2},{"n":8,"a":"3718346471875142284185358177481641247686628374681467285341358711","t":2},{"n":8,"a":"3285764521751463614478278325658657782312351382167456225846475771","t":2},{"n":8,"a":"6123753837862361583345687242318626736425346867322214574223251874","t":2},{"n":8,"a":"7482163712447486227568668546627142163452633185375763741587375824","t":2},{"n":8,"a":"2481532225647687512371437185372623132765327684558862411318174233","t":3},{"n":8,"a":"8713461484825127288167538538248142731638215762161365782416185182","t":2},{"n":8,"a":"6617315234481577465241731516471431436286427658362685161167662318","t":3},{"n":8,"a":"3433452662854313858122645342218348377632465874321362554831845873","t":2},{"n":8,"a":"2317713854368712213866383868732545237876728134717712565536615284","t":3},{"n":8,"a":"6718254733425228426364172537178514178875728563242886763283724681","t":3},{"n":8,"a":"8137242667361547354856144876855333645781728351251223637757263824","t":2},{"n":8,"a":"3361474532163471841465525428365666738724415173687865184654476812","t":2},{"n":8,"a":"6856841885742341543814743185862118687113246637858326644812475837","t":2},{"n":8,"a":"3348672258183476468633545371524224373561354478151653278478653248","t":2},{"n":8,"a":"4762635362523464138672453147662746382478722353862537461762721332","t":2},{"n":8,"a":"4662531732831485155723682335664281548643541472368663111261213582","t":2},{"n":8,"a":"1527623236781214123687186421827558158673745648678164352758462288","t":2},{"n":8,"a":"8233766425876451454112873618257124268775714853626257164726738128","t":2},{"n":8,"a":"8463612415626314331247656781685128751438731485164536427871863642","t":2},{"n":8,"a":"2253861576415852775328862535164865284338518274668326521433783521","t":2},{"n":8,"a":"4387621618326754857621222168187657354628135314676126757326152731","t":2},{"n":8,"a":"5265876165424182876423151728244743314223517328425485143238165274","t":2},{"n":8,"a":"7688137233268757818276642118176568774523153764765248621832245675","t":2},{"n":8,"a":"5423581616421324378317258255413843673221535675822136653787412363","t":2},{"n":8,"a":"8776521126873417481325525742763264572783424776543728411575126325","t":2},{"n":8,"a":"7138684213372236582681344435176735742611626878536252141186174721","t":2},{"n":8,"a":"7725842356147228428762153721477633241467653874718476516241223284","t":2},{"n":8,"a":"3151258861337528265538711723246342166457438746227842113415761441","t":2},{"n":8,"a":"7428276456714432682357268564442562845547473562782786785335167686","t":2},{"n":8,"a":"6443125574886323351476334251827622372834531647823158276515621544","t":3},{"n":8,"a":"8761243366451382127655353774682553228542181236472865571865386211","t":3},{"n":8,"a":"6536178536645132815544262558461364876435752685465241586346882347","t":3},{"n":8,"a":"5324764166523142681244754785581326361757818352343541668745238432","t":3},{"n":9,"a":"512737462679427514371697335337461158243285776462917872534756587198574626159859531","t":2},{"n":9,"a":"167513344449837213274185836436491486712973648745935767648374145391222857983661512","t":2},{"n":9,"a":"289538845764175283221374256897913435423927522956841689546782312577628734631357798","t":2},{"n":9,"a":"159947783339573126981631452865419936118388519781852395374126986524793862999458617","t":2},{"n":9,"a":"968817573733286141254568231118663952387597311919125387835731597571342869235129922","t":2},{"n":9,"a":"657389442882612434224553781478241335539317943396427957323546559797534624182793863","t":2},{"n":9,"a":"961548728532385689847959686455821166623897218125662895894316382296935471218366935","t":2},{"n":9,"a":"613598287159538542642362829561379568968747124855283621325326774834922716598817445","t":2},{"n":9,"a":"675821321477952816796315323727697574552481937147563274785176993814238766988813742","t":2},{"n":9,"a":"559833851765189234317259986298823512126547763372984358582817662113876672838796125","t":2},{"n":9,"a":"659781633686157796378655912715668327881253678167322458566137189834878581796576811","t":3},{"n":9,"a":"928162672796134148511479736873981415265785342457796451315257914264653719442338398","t":2},{"n":9,"a":"287154938591786853748937665372889511743418789513683697419374122956948311155487862","t":2},{"n":9,"a":"877394246437835862386977154837611581728859313644215735534867349669594978251784426","t":2},{"n":9,"a":"649452383831731495791634753327547562158856147946315227125583694419525934574288713","t":2},{"n":9,"a":"459964874126432994587416329499371463349785731868521194645752483732459848777248566","t":2},{"n":9,"a":"472457716659332875956575284965895927238691745891728232723189199885124693647339169","t":3},{"n":9,"a":"974195263231519426893624715963331877476837252349964577921676338185797436251243119","t":3},{"n":9,"a":"498347658543791576584988269921458635749412243361857911938975712815269378192232497","t":3},{"n":9,"a":"239468734682174946741656733725684371496812197664691289663719498155477693217743268","t":3}];
/*ENDDATA*/
const makeLevel = level => (DATA[level - 1] ? unpack(DATA[level - 1]) : unpack(generateLevel(level)));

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
/*ENDSHELL*/

/* ---------------- play ---------------- */
const GAME = {
  id: 'hitori', title: 'Hitori', count: COUNT, per: PER, packs: PACKS, daily,
  how: ['Shade cells so no number is left twice in any row or column. Only shade a cell to remove a repeat.', 'Shaded cells never touch along a side, and the cells left open must stay in one connected piece.', 'Tap once to shade, twice to circle a cell you know is open, three times to clear.'],
  make: makeLevel,
  fresh: pz => ({ s: new Array(pz.n * pz.n).fill(0) }),
  solved: (pz, st) => solvedBy(pz, st.s),
  stats: (pz, st) => [['Shaded', st.s.filter(x => x === 1).length]],
  hint(pz, st) {
    const sol = logicSolve(pz, 3).s;
    const wrong = st.s.findIndex((x, k) => x && x !== sol[k]);
    if (wrong >= 0) return { text: st.s[wrong] === 1 ? 'This cell should not be shaded.' : 'This cell should be shaded, not circled.', cells: [wrong], because: [] };
    // follow the logic forward until it reaches a cell that has to be shaded
    const t = st.s.slice();
    for (let g = 0; g < 200; g++) {
      const ds = scan(pz, t, 3);
      if (!ds.length) break;
      const d = ds.find(q => q.sets.some(([k, x]) => x === 1 && st.s[k] === 0)) || null;
      if (d) { const sets = d.sets.filter(([k, x]) => x === 1 && st.s[k] === 0); return { text: d.text, cells: sets.map(x => x[0]), vals: sets.map(x => x[1]), because: d.because }; }
      for (const q of ds) for (const [k, x] of q.sets) if (t[k] === 0) t[k] = x;
    }
    const k = st.s.findIndex((x, i) => !x && sol[i] === 1);
    return k < 0 ? null : { text: 'Shade this cell.', cells: [k], vals: [1], because: [] };
  },
  draw(g, w, h, S) {
    const { pz, st } = S, n = pz.n, col = S.col, now = performance.now();
    const s = Math.floor(Math.min((w - 6) / n, (h - 6) / n, 62)), size = s * n, x0 = Math.round((w - size) / 2), y0 = Math.round((h - size) / 2);
    S.geo = { x0, y0, s };
    const bad = S.O.mistakes === false ? new Set() : wrongSet(pz, st.s), hintSet = S.hint ? new Set(S.hint.cells) : new Set(), because = S.hint ? new Set(S.hint.because) : new Set();
    g.fillStyle = '#fff'; g.fillRect(x0, y0, size, size);
    g.fillStyle = 'rgba(26,26,26,.2)';
    for (let i = 1; i < n; i++) { g.fillRect(x0 + i * s, y0, 1, size); g.fillRect(x0, y0 + i * s, size, 1); }
    for (let k = 0; k < n * n; k++) {
      const px = x0 + (k % n) * s, py = y0 + ((k / n) | 0) * s, v = st.s[k], q = easeOut(S.pp(k));
      if (because.has(k)) { g.fillStyle = 'rgba(227,178,60,.3)'; g.fillRect(px + 1, py + 1, s - 2, s - 2); }
      if (bad.has(k)) { g.fillStyle = 'rgba(196,80,62,.28)'; g.fillRect(px + 1, py + 1, s - 2, s - 2); }
      let sc = 1; if (S.done) { const d = (now - S.doneT - ((k / n) | 0) * 40) / 220; if (d > 0 && d < 1) sc = 1 + Math.sin(d * Math.PI) * .12; }
      if (v === 1) {
        const m = s * .06 + (s * .1) * (1 - q);
        g.fillStyle = bad.has(k) ? col.red : col.ink; g.fillRect(px + m, py + m, s - 2 * m, s - 2 * m);
        g.fillStyle = 'rgba(250,248,243,.55)';
      } else g.fillStyle = col.ink;
      g.font = `600 ${Math.round(s * .46 * sc)}px Georgia,serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(pz.a[k], px + s / 2, py + s * .54);
      if (v === 2) { g.strokeStyle = col.ink; g.lineWidth = 2; g.beginPath(); g.arc(px + s / 2, py + s / 2, s * (.36 + .1 * (1 - q)), 0, 7); g.stroke(); }
    }
    g.strokeStyle = col.ink; g.lineWidth = 2.5; g.strokeRect(x0, y0, size, size);
    if (S.hint) {
      S.hint.cells.forEach((k, i) => {
        const px = x0 + (k % n) * s, py = y0 + ((k / n) | 0) * s, v = S.hint.vals ? S.hint.vals[i] : 0;
        if (v && st.s[k] === 0) {
          g.globalAlpha = .45;
          if (v === 1) { g.fillStyle = col.ink; g.fillRect(px + 4, py + 4, s - 8, s - 8); } else { g.strokeStyle = col.ink; g.lineWidth = 2; g.beginPath(); g.arc(px + s / 2, py + s / 2, s * .36, 0, 7); g.stroke(); }
          g.globalAlpha = 1;
        }
        g.lineWidth = 3.5; g.strokeStyle = col.paper; g.strokeRect(px + 2, py + 2, s - 4, s - 4);
        g.lineWidth = 1.8; g.strokeStyle = col.yellow; g.strokeRect(px + 3.5, py + 3.5, s - 7, s - 7);
        g.lineWidth = 1.2; g.strokeStyle = col.ink; g.strokeRect(px + 1, py + 1, s - 2, s - 2);
      });
    }
  },
  bind(cv, S) {
    const onDown = e => {
      if (S.done || !S.pz) return;
      const p = cv.point(e), { x0, y0, s } = S.geo, n = S.pz.n, c = Math.floor((p.x - x0) / s), r = Math.floor((p.y - y0) / s);
      if (c < 0 || r < 0 || c >= n || r >= n) return;
      e.preventDefault();
      const k = r * n + c, cur = S.st.s[k];
      S.snap();
      S.st.s[k] = e.button === 2 ? (cur === 2 ? 0 : 2) : (cur + 1) % 3;
      S.pop(k); S.sfx(S.st.s[k] === 1 ? 'place' : 'tick');
      if (S.O.mistakes !== false && S.st.s[k] === 1 && wrongSet(S.pz, S.st.s).has(k)) S.sfx('bad');
      S.changed();
    };
    const noMenu = e => e.preventDefault();
    cv.el.addEventListener('pointerdown', onDown); cv.el.addEventListener('contextmenu', noMenu);
    return () => { cv.el.removeEventListener('pointerdown', onDown); cv.el.removeEventListener('contextmenu', noMenu); };
  }
};

const SPEC = {
  id: 'hitori', title: 'Hitori', tagline: 'Shade the repeats. Keep the rest connected.', cat: 'puzzle', kind: 'solo',
  how: 'Shade cells until no number repeats in any row or column. Shaded cells never touch, and the open cells stay in one piece. 120 levels and a daily puzzle.',
  colors: ['#4d8a5c', '#244a2f'], players: { min: 1, max: 1 }, modes: [],
  options: [
    { id: 'mistakes', label: 'Show mistakes', hint: 'Mark clashes in red as you go. Turn off for a harder solve', type: 'toggle', default: true },
    { id: 'hints', label: 'Hint button', hint: 'Show a Hint button that points at a safe next step. Using hints costs a star', type: 'toggle', default: true },
    { id: 'undo', label: 'Undo button', hint: 'Allow taking back moves', type: 'toggle', default: true },
    { id: 'timer', label: 'Show timer', hint: 'Show the clock while you solve', type: 'toggle', default: true }
  ],
  cover() {
    const a = ['3412', '4231', '2143', '1324'], sh = ['0100', '0001', '0000', '1000'];
    let t = '';
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const x = 96 + c * 80, y = 96 + r * 80, on = sh[r][c] === '1';
      t += `<rect x="${x}" y="${y}" width="80" height="80" fill="#fff" stroke="#d9d4c8" stroke-width="1.5"/>`;
      if (on) t += `<rect x="${x + 5}" y="${y + 5}" width="70" height="70" fill="#1a1a1a"/>`;
      t += `<text x="${x + 40}" y="${y + 55}" text-anchor="middle" font-family="Georgia,serif" font-weight="600" font-size="38" fill="${on ? '#8a8578' : '#1a1a1a'}">${a[r][c]}</text>`;
      if (r === 1 && c === 1) t += `<circle cx="${x + 40}" cy="${y + 40}" r="28" fill="none" stroke="#1a1a1a" stroke-width="3"/>`;
    }
    return `<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#faf8f3"/>${t}<rect x="96" y="96" width="320" height="320" fill="none" stroke="#1a1a1a" stroke-width="5"/></svg>`;
  },
  mount(el, ctx) { return mountShell(el, ctx, GAME); }
};
SPEC.logic = { COUNT, PER, DATA, params, scan, logicSolve, solutions, solvedBy, wrongSet, connected, generateLevel, makeLevel, unpack, daily, dayKey, streak };
if (typeof document !== 'undefined') Arcade.css(shellCss('hitori'));
Arcade.register(SPEC);
})();
