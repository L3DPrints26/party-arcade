(function () {
'use strict';
const PACK = 24;
const PACKS = ['5 by 5', '6 by 6', '7 by 7', '8 by 8', '9 by 9'];
const PAL = ['#ff0000', '#008d00', '#2147ff', '#eeee00', '#ff8000', '#00ffff', '#ff0ac9', '#a52a2a', '#8000a8', '#ffffff', '#a0a0a0', '#00ff00', '#bdb76b', '#00008b', '#008080', '#ff7fb0'];
// One string per level, a row after row picture of the answer: each letter is a color, capitals are the two dots.
// Built offline: every puzzle has exactly one full-board answer (proven in tests/link-flow.test.js), no pipe
// doubles back alongside itself, and each size is ordered from easier to harder.
const LEVELS = [
'AbbbBabDdCaBEdcaAedcEeeDC',
'AaaaabbbBAbCcccbddDcBDCcc',
'ECccceeeECdDAaadBbbaddDBA',
'ddddDDAeeEBaECcbaABcbbbbC',
'dddDAdAaaaddddCbbBDcBCccc',
'bbbbBBAaaaccCDacDddacCAaa',
'ABbbbaaaAbccCBbCeeEDEeDdd',
'ddDBCdBbbcdAaCcdDaAEEeeee',
'EbbbbeBCABeecaADEccCddddD',
'cccCACbBAaDbEeedbBDeddddE',
'ACcccaaaacdddaCdBDABDbbbb',
'aaaACaDdCcaAdBbEDdEbeeeeB',
'aaaBbAEaAbeeBbbeDCcCEdddD',
'bBcCDbCcddbbBdEaaAdeADddE',
'EeeEDcCdddcDdAaCbbBaBbAaa',
'CDdddccccdbBAcDbAaccbbbBC',
'aaABbaDdCbaaDcbCaAcbccccB',
'AaccCBAceEbCceDbBeedEeeDd',
'cCddDcddEecdBAECdbaaDdbBA',
'bBcccbCcDcbbbdcaAbdCABbdD',
'bBDAabddCabdccaBdcAaDdccC',
'bBaaabAaDabBddaCDdEAccCeE',
'dddCcDEdDcAeEccaBbCBaAbbb',
'DdBbbBddDbbcCbbbCbbAbbbAa',
'ffFBCcfBbbFcfffffcdddDCcdAaaEeddDaAE',
'fffccCFEfCAaeeFBDaebbbdaebdddaEBDAaa',
'eeeeeDEAcCEdaacdddaCcDBbafffFbAFBbbb',
'BeEcccbeBcACbebcaabEbccabbbDCaDdddAa',
'fffccCFDfcbBddfCBAdEfffadeEAFaddDaaa',
'eEDFCceddffcedABFceDabcceEabCBAaabbb',
'BbffffCbfaAfcBFaDfccaadFACaEdDaaaeeE',
'cccCADcaaaadcADdddccccBbeeEcCbEBbbbb',
'ddddBbdCcdDbddcBbbEdCAaaedDEFAeeeefF',
'CaaaaacaBbFAcaAbffcccbbfdDCEBfDEeeFf',
'CcccdDbbBCdEbAEddebaeDeebaeeeABaaaaa',
'eeeeFfeBbeefECbBEfccdDFfcDdAaaccccCA',
'bBaaaabaaFEAbAffeebBfDdefffCdeFCccDE',
'DFEeCcdffeEcdDfcccbBfcAabFfccabbbBCA',
'cccDddCAccCdaaDdddabbbEeaBEbBeaAeeee',
'bBccccbccEeCbCdDeebbdFfeABDAfEaaaafF',
'ffffBbFeEfCbeeFfcbeDCccbeddABbeEDaaA',
'ccccBbCDdcCbeEDbbbebbbAaeBeeEaeeeAaa',
'AccccCacddddaCdEedaaDBedEABbedeeeeeD',
'ACcbbbaacBDBFAccddffEccdEFeDCdeeeddd',
'ddddBbdCcdDbdDcccbaABbCbaEebbbaAeeeE',
'cccccDCaaacdaaEACdaBeeDdabbeeeaAbbBE',
'CccccEaaaACeaBbbbeaeeeBeAeDeeeEedddD',
'ccCdddcBbdEDcCbdeeAabddeBAbEDebbbeee',
'CccccDdaaaAccdabbbbCdabDdbBdabGddddABgFEeeGggffFE',
'fffFCccfAaGggcfFaEDGcbBAedccbHEedCHbhhhdDhbbBhhhh',
'ccCEHhAceeeBhacEGbbHacCgbDAafFgbdBbfGgbdDbffFbbbb',
'FfgggggCfgEeAGcfgBeaacfGbeeacffbBeacCfFDEaDddddAa',
'EGggggFeeeeegfddddEGfdaAddFfdaBCDcCdabcccBDAbbbbb',
'eeeeBAaEfFebbaFfHeCBaGghecAaHgheccchGhEdDchhhDdCc',
'cCfffffcFfddDFcBbDeEGccbHeggAcBhEgHaCAhGghaaahhhh',
'bbBGAaabCcgFfabbcgGfaEbcFffaebcCDaaebBEdADeeeeddd',
'eeeeaaaEFfEaDAGHfFaddghhHaCdgGbBacdABbaacdaaaaCcD',
'eEaaaaaeAaGggAeFffCgGeEDfccBdddfFcbdBbbbCbdddDbbb',
'FeeeeEDfEGddddffgdcccHFgDcBChggCcbbhGHaaAbhhhABbb',
'eeeegggEAaEgDgFCaagdGfccagddffcaggdAFCaBGDaaaabbB',
'eeeeeFfeBDdeEfEbbdGgfaAbDFgfaCbBfGfacccfffaaAcccC',
'ggggeeEGhHgeCFHhBgEcfdDbgccfdbbGCffdBDAFfAdddaaaa',
'gGbbbAagbbCbBagbccaaagBcaaDdggcAEedFGcCFedfffffED',
'fffFaaafBbAaEaffbCceaDFbBceAdcccceedCdddDedddEeee',
'ddddbBADAaDbaaCcaaBaGFccaaagffccccgEfFEGCgeeeeggg',
'EDdbbbbeedBAabFeddDabfefffaBfefCfaAfEfcffFfffcccC',
'dddbbBEdADBeeedaGgeCcdaageFcddAgefcFDGgEfcffffffC',
'aaAbbbbaBbbEebaaaCcebdDaAceBdcccceedCFfffeddddDFE',
'aaaaaaDAbBcCadbbCcaadbFAaaDdbffGgggbEfFeEgBeeeeGg',
'dddddcCDeeedcAeeBEDCaebbfffaebFfAFaebbbaaaeeEbbbB',
'cCaaaaacaaFDdAcAEffddceeCffdcEccBfdcccbbFdBbbbDdd',
'fffaaaafDFAeEafddDeaaffffeaFccCfEafcBbffAfcCbBfff',
'iIHeeEfFihhEfffDihfffgGdihFGggHdihhhhhhdiIddddddCDdCBAaaccccbbBA',
'hhhhEccchbBhecDcHbhhecdCbbheecddbHhEFcAdbffffCadbFGggaadbbbBGADd',
'hhhhbbbbhEeHbeEbHGeBbeDBggeeeeddgaaaaaAdgaCcFffdgaacccfdgGaaACFD',
'ccccDHhhCGBcddDhggbcccChgHbbbBhhghAaahhEghhhAheegFfhhhEFgGffffff',
'GgeEFccCHgeffcABhgeFIcabhGeeiCabhhheiAabiIHeiDbbiEeeidBDiiiiiddd',
'gggHheeegFgGheIEgffFheiiggGHheAidDeeeeaIdEebbbaadCcBAbBadDcCaaaa',
'eEfFdddDeFfddHGIeDddhhgieeeehggiccCehGIicEeehhAacBbAahHacCbBaaaa',
'dddGggBbdFdDFgGbdffffbbbddddbbHIccCDbhhiceEAbhiiCeaabhIHEeABbhhh',
'gGeeeeBbgEeaAEDbgaaadddbgAdddbbbgDdgGbCcggggbbFcbbbbbffcBFffffCc',
'ffffIiHhFbBfDiihbbffdHIhbEFDdhhhBeeaaaaaGgEAgGCaCggggccaccccccAa',
'BccCggggbcHAGDdGbchaaAddbchhFffdbcchHEfdbbcccefDCbbBceffccccceEF',
'ffffffgGFEbbbfgHeebDbfGhebbdbfFhebDdbbhheBeEAbHAeeeCabBaCcccaaaa',
'EeddddIiFedCcDBifedBcCbifEdbbbbifDdgGiiiffggHIhHGFgAhhhAgggaaaaa',
'eeedddddeGeDeeedEgeeeAeDggaaaaeEGAabbbbbFCBbcccbfccccFcbffffffCB',
'ccCbbbbbcbbbFffBcBAaaaffcDddEaafcccdeeafGgCDGeafAggggEafaaaaaaaF',
'cccHhDddCBcGhhhdbbcgFfhdbccgGfHdbcffffddbcFaaaDEbcCaEaAebBAaeeee',
'eeeeeccceGDdeCBceggdEbbceegddBAcHEgFdaachggfdAcchGHfddCDhhhfFddd',
'eeeFffffeDeEddDfeddddfffeFffffgGeEHggggCaAhgBCccaHhgbbbBaaAggggG',
'bbbCccccbGbhhhHcBgbhDdCcggbhHdddgBbEeeedgaaAGFedgAgggfeDgggFffeE',
'DCcccaaAddddcAcCeeedcccBeHEddddbEhfffFDbGhFhhhbbghhhGhBHggggghhh',
'EIFfffhHeiccCFhDeicHhhhdeiccddddeiicDaABeeIcAabbCeEcGBbGccccgggg',
'BccccHhhbcGgcCGhbCDgggghbFddEehhbffddehEbbfFDeheAbbBAeHeaaaaaeee',
'eEfffffFeGFaaaBbeggADaabeegCddabGegccdabgeggcdabgeEgcdabggggCDAB',
'DhhhhhGgdheeehhgdHeFeEhgdEeffHhgddDCFgggbBccggaAbCcBgAaGbbbbgggg',
'IiiiiaaaajjjjIahHAjdDjJahFfjdBbaahhfJDCbAGghfcccbeEghfceEbegghfceBbeghhfCeeeeGHFf',
'jJCcEeDdAjhHcceedajhfFccEdajHfBbcCdajJfGbbddaGIfggbdaagiFIgbDaBgiiigbAabgggggbbbb',
'EeIiHhhJjCeJiiihHjcejjjiiijceeejjjIjcaAEBbjjjcaDdFbbbbcACdfggGbcccdfGfFbDdddfffBb',
'ggggggEeegJIkKgggeGjikffFgeJjikFgggeHIikKgDEehhhhggdddaaAHgcccdaBbGgCBcDaAbbbbbcC',
'bBfffFAGgbffccCaDgbfCcBaadgbfFbbaddgbbbbAaDggjjjeeEggKjIJEgggkkjiiGgHKkHjJiiIhhhh',
'AIiiFfECcaaaiIfeecbBaHGffecbaahggfecbaHhAgfecbaaaaGfEcbcccFffccbCDcccccDbBddddddd',
'hHeeeeeeeheeCcgggEheGgcgFgGheBgCgffFhEbgggaaahHbdDAaJabbbdIjjjabDddiJiIabbbBiiiAa',
'aaAeeeeeeaDdEbbbBEaadDbffffBaIibFHGFbaAibbhggbIiiJbhhgbbJjjbChgCbbbbbcHgcccccccGg',
'CDeeeeeEFcdegggFffcdegHggggcdEghhhHGcdDgGBIiiccbbbbjJiAcBCAJjKiacccaKkkiaaaaaIiii',
'kkkBbbDddkIkKAbCcdkiiaabbcdkKiAFfBCdjJigGffDdjiighHfEFjiHghffefjihGhfEefJIhhhffff',
'JIHAaaaaajihhhhhHajiIFfffaajKkggGfaDjJkGfffadkkkffCBAdkfffccbbdkfEeCEDBdKfFeeeddd',
'CcccccJjjDddddccCjbbbBddIJjBAeeediiiaaEFedddiAGffeeEDiggfIHhhhigFfiiiiHigggggGiii',
'EeeeeDdddFfffEAbBdcccFaabDdCIcCabbGgiiaaabJjgiAaBbbKjgihhhHkkjgihKkkkjjgIhhhhHJGg',
'fffffeeeefcCIfeAaEfciifeeaAFciBfFeEBCcibbbbbbiiihhHjjjiDHhdDJGjiddddGggjiiiiIJjjj',
'jJiiiiiCcjIikkkiicjkkkHkKicjKjJhIiicjjjFhAaacEfffhHGAceFbbbBgcceBbEDGgCDeeeeddddd',
'aaadddddEABadkkKdebbadKJFdebaadjjfdebaCDJIfDebacciifEebaAciHfffbIiCihGgFbBiiihHgG',
'kKjJiIhhhkJjIiHhKhkkkkkkkkhddddDEGHhdcCBeegggdcbbeffFGdcbeefaaadCbEFfABadDbbbbbbA',
'fffFeeeeefDEeeBbAEfdddCcbaafffdDcbbaIifffccbAJiHGfFcbbjIhgggcCbjHhJBggGbjjjjbbbbb',
'bBccccccCbccffFhhHbcAfdDhEebcafdGhhebcaFdgghebcaaddghebCBaAdghebbbDddgHeGggggggEe',
'fFiiiiCccfiiEBiiAcfieebGiacfIebbgIacfFebggaacBHebgDaCcbhEbgdAGgbhHbgddDgbbbbggggg',
'iiiiiHhGFiJjHiIhgfiIjhhhhgfBbjjcCGgfKbbJcDddfkAbbcEeDfkaabcBeffkKabCbeFEAaabbbeee',
'eeeeCcaaaeiIEDcaBaeiDddCabaEiiiiAabaffffiibbafGHfFiBAafghhHiiiifgJjjjjjIFgggggGjJ',
'gGjJhhhhhgjjHhIjJhgjIiiijHhgjjjjjjbBgABbbbbbCgaadddcccggadFdcEeFGADfdCDefffffdddE',
'ffffhhhhhfDdFhgggHffdhhgCggEFDHJGccgeiiijjjCgeiBiiijGgeIbbbijBbeeEAbIjJbAaaabbbbb'
];
const COUNT = LEVELS.length;

/* ---------------- generation and rules (pure) ---------------- */
function gen(L) {
  const str = LEVELS[L - 1], n = Math.round(Math.sqrt(str.length)), N = n * n, sol = [];
  for (let c = 0; c < N; c++) {
    const i = str.charCodeAt(c) - 65;
    if (i < 0 || i > 25 || sol[i]) continue;
    // follow this color from its first dot
    const ch = str[c].toLowerCase(), path = [c];
    for (let at = c, prev = -1; ;) {
      const next = [at % n < n - 1 ? at + 1 : -1, at % n > 0 ? at - 1 : -1, at + n < N ? at + n : -1, at - n].find(o => o >= 0 && o !== prev && str[o].toLowerCase() === ch);
      if (next === undefined) break;
      path.push(next); prev = at; at = next;
      if (str[next] !== ch) break;
    }
    sol[i] = path;
  }
  const endOf = new Int8Array(N).fill(-1);
  const ends = sol.map((p, i) => { endOf[p[0]] = i; endOf[p[p.length - 1]] = i; return [p[0], p[p.length - 1]]; });
  return { L, n, kind: new Uint8Array(N), partner: new Int16Array(N).fill(-1), endOf, ends, sol, k: sol.length };
}
// the dots of a level, for the level screen
function preview(L) {
  const lv = gen(L), n = lv.n, u = 100 / n;
  let t = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#000"/><path d="';
  for (let i = 1; i < n; i++) t += 'M' + (i * u).toFixed(2) + ' 0V100M0 ' + (i * u).toFixed(2) + 'H100';
  t += '" stroke="#4a4a32" stroke-width="1" fill="none"/>';
  lv.ends.forEach((e, i) => e.forEach(c => { t += '<circle cx="' + ((c % n + .5) * u).toFixed(2) + '" cy="' + ((((c / n) | 0) + .5) * u).toFixed(2) + '" r="' + (u * .36).toFixed(2) + '" fill="' + PAL[i] + '"/>'; }));
  return t + '</svg>';
}

// Full rule check of a set of paths: used for the win test.
function check(lv, paths) {
  const n = lv.n, N = n * n, kind = lv.kind, part = lv.partner;
  const occ = new Uint8Array(N), lane = new Uint8Array(N);
  for (let i = 0; i < lv.k; i++) {
    const p = paths[i]; if (!p || p.length < 2) return false;
    const a = lv.ends[i][0], b = lv.ends[i][1];
    if (!((p[0] === a && p[p.length - 1] === b) || (p[0] === b && p[p.length - 1] === a))) return false;
    for (let j = 0; j < p.length; j++) {
      const c = p[j]; if (kind[c] === 1) return false;
      if (j > 0) {
        const q = p[j - 1], adj = Math.abs(c % n - q % n) + Math.abs(((c / n) | 0) - ((q / n) | 0)) === 1;
        if (!adj && !(kind[c] === 3 && part[c] === q)) return false;
      }
      if (kind[c] === 2) {
        if (j === 0 || j === p.length - 1) return false;
        const d1 = c - p[j - 1], d2 = p[j + 1] - c;
        if (d1 !== d2 || (Math.abs(d1) !== 1 && Math.abs(d1) !== n)) return false;
        const ax = Math.abs(d1) === 1 ? 1 : 2;
        if (lane[c] & ax) return false; lane[c] |= ax;
      } else { if (occ[c]) return false; occ[c] = 1; }
      if (kind[c] === 3 && !((j > 0 && p[j - 1] === part[c]) || (j < p.length - 1 && p[j + 1] === part[c]))) return false;
    }
  }
  for (let c = 0; c < N; c++) {
    if ((kind[c] === 0 || kind[c] === 3) && !occ[c]) return false;
    if (kind[c] === 2 && lane[c] !== 3) return false;
  }
  return true;
}

/* ---------------- UI ---------------- */
const CSS = `
.g-link-flow{position:absolute;inset:0;display:flex;flex-direction:column;color:#fff;background:#000;user-select:none;-webkit-user-select:none;touch-action:manipulation;overflow:hidden}
.g-link-flow .mapw{position:absolute;inset:0}
.g-link-flow .playw{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;gap:8px;padding:10px 12px 12px;background:#000}
.g-link-flow.playing .playw{display:flex}.g-link-flow.playing .mapw{display:none}
.g-link-flow .top{display:flex;align-items:center;gap:10px;width:100%;max-width:480px}
.g-link-flow .top .ttl{flex:1;min-width:0;line-height:1.15}
.g-link-flow .top b{display:block;font-size:17px;letter-spacing:-.02em}
.g-link-flow .top span{font-size:12px;color:#9aa6cf}
.g-link-flow .stat{display:flex;justify-content:space-between;gap:10px;width:100%;max-width:480px;font-size:15px;font-weight:700;font-variant-numeric:tabular-nums}
.g-link-flow .msg{min-height:18px;font-size:13px;color:#ffe45c}
.g-link-flow canvas{flex:none;touch-action:none}
.g-link-flow .tools{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
.g-link-flow .win{position:absolute;inset:0;z-index:10;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.75);animation:lffade .25s ease}
.g-link-flow .wcard{width:100%;max-width:340px;padding:22px 20px 18px;border-radius:14px;text-align:center;background:#161616;border:2px solid #555}
.g-link-flow .wcard h3{margin:0 0 4px;font-size:24px;font-weight:800;letter-spacing:-.03em}
.g-link-flow .wcard p{margin:0 0 12px;color:#9aa6cf;font-size:14px}
.g-link-flow .stars{display:flex;justify-content:center;gap:8px;margin:6px 0 10px}
.g-link-flow .stars svg{width:44px;height:44px}
.g-link-flow .wb{display:grid;gap:8px}
@keyframes lffade{from{opacity:0}to{opacity:1}}
@keyframes lfpop{0%{transform:scale(.3);opacity:0}70%{transform:scale(1.2)}100%{transform:scale(1);opacity:1}}
.g-link-flow .stars svg.on{animation:lfpop .45s ease both}
`;
if (typeof Arcade !== 'undefined' && Arcade.css) Arcade.css(CSS);

function mk(tag, cls, txt, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; }
function rgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function mix(h, t, to) { const c = rgb(h), o = to || [255, 255, 255]; return 'rgb(' + c.map((v, i) => Math.round(v + (o[i] - v) * t)).join(',') + ')'; }
function alpha(h, a) { return 'rgba(' + rgb(h).join(',') + ',' + a + ')'; }
const STAR = '<svg viewBox="0 0 24 24"><defs><linearGradient id="lfs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset="1" stop-color="#f59e0b"/></linearGradient></defs><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z" fill="CLR" stroke="STR" stroke-width="1.2" stroke-linejoin="round"/></svg>';

function mount(host, ctx) {
  const root = mk('div', 'g-link-flow', null, host);
  const mapw = mk('div', 'mapw', null, root);
  // the puzzles changed, so progress is kept under new keys and old stars do not land on different boards
  const prog = { get: (k, d) => ctx.save.get('v2.' + k, d), set: (k, v) => ctx.save.set('v2.' + k, v) };
  const playw = mk('div', 'playw', null, root);
  const top = mk('div', 'top', null, playw), backB = mk('button', 'btn sm', 'Levels', top);
  const ttl = mk('div', 'ttl', null, top), t1 = mk('b', null, '', ttl), t2 = mk('span', null, '', ttl);
  const stat = mk('div', 'stat', null, playw), sF = mk('span', null, '', stat), sM = mk('span', null, '', stat), sP = mk('span', null, '', stat);
  const canvas = mk('canvas', null, null, playw), g = canvas.getContext('2d');
  const msg = mk('div', 'msg', '', playw);
  const tools = mk('div', 'tools', null, playw);
  const bUndo = mk('button', 'btn sm', 'Undo', tools), bHint = mk('button', 'btn sm', 'Hint', tools), bRe = mk('button', 'btn sm', 'Restart', tools), bHelp = mk('button', 'btn sm ghost', 'Help', tools), bFill = mk('button', 'btn sm ghost', '', tools);
  let lastCol = -1, pid = null, needFill = ctx.save.get('opt.fill', true) !== false, dead = false, lv = null, paths = [], cur = -1, stroking = false, off = [0, 0], lastPhys = null, moves = 0, hintUsed = false, solved = false, hist = [], snapStr = '', winT = 0, dirty = true, S = 40, OX = 0, OY = 0, raf = 0, dpr = 1, W = 0, H = 0;
  const sfx = n => { try { ctx.sfx(n); } catch (e) {} };

  const ls = Arcade.ui.levelSelect(mapw, { count: COUNT, pack: PACK, packs: PACKS, preview, save: prog, title: 'Link Flow', onPick: startLevel });
  const how = Arcade.ui.howTo(root, { key: 'link-flow', title: 'How to play', steps: [
    'Drag from a dot to the other dot of the same color to draw a pipe.',
    'Pipes cannot cross or overlap. Drawing over another pipe cuts it.',
    'Connect every color and cover the whole board.',
    'A move is counted each time you start drawing a different color. One move per color is a perfect solve.'] });
  /* ---- state helpers ---- */
  const X = c => c % lv.n, Y = c => (c / lv.n) | 0;
  const snap = () => JSON.stringify(paths);
  function occHit(c) { for (let i = 0; i < paths.length; i++) { const j = paths[i].indexOf(c); if (j >= 0) return { pi: i, idx: j }; } return null; }
  function laneHit(c, ax) {
    const n = lv.n;
    for (let i = 0; i < paths.length; i++) { const p = paths[i]; for (let j = 1; j < p.length - 1; j++) if (p[j] === c && (Math.abs(p[j] - p[j - 1]) === 1 ? 1 : 2) === ax) return { pi: i, idx: j }; }
    return null;
  }
  function fixTail(pi) {
    const p = paths[pi];
    for (;;) {
      const l = p.length; if (l <= 1) break; const c = p[l - 1];
      if (lv.kind[c] === 2 || (lv.kind[c] === 3 && p[l - 2] !== lv.partner[c])) { p.pop(); continue; }
      break;
    }
  }
  function cutTo(pi, len) {
    const p = paths[pi];
    if (pi === cur) for (let t = len; t < p.length - 1; t++) if (lv.kind[p[t + 1]] === 3 && lv.partner[p[t + 1]] === p[t] && lv.kind[p[t]] === 3) { off[0] -= X(p[t + 1]) - X(p[t]); off[1] -= Y(p[t + 1]) - Y(p[t]); }
    p.length = Math.max(1, len); fixTail(pi);
  }
  function tryStep(n) {
    const L = lv, nn = L.n, p = paths[cur]; if (!p || !p.length) return;
    const h = p[p.length - 1];
    if (n === h || L.kind[n] === 1) return;
    const j = p.indexOf(n);
    if (L.kind[n] !== 2 && j >= 0) {
      if (j < p.length - 1) { const before = p.length; cutTo(cur, j + 1); if (p.length < before) { dirty = true; sfx('tick'); } }
      return;
    }
    if (p.length > 1 && L.endOf[h] === cur && h !== p[0]) return;
    const hx = X(h), hy = Y(h), dx = X(n) - hx, dy = Y(n) - hy;
    if (Math.abs(dx) + Math.abs(dy) !== 1) return;
    let land = n; const cuts = []; const add = [n];
    if (L.kind[n] === 2) {
      const ax = dx ? 1 : 2, lx = X(n) + dx, ly = Y(n) + dy;
      if (lx < 0 || ly < 0 || lx >= nn || ly >= nn) return;
      land = ly * nn + lx; if (L.kind[land] === 1 || L.kind[land] === 2) return;
      const hit = laneHit(n, ax); if (hit) { if (hit.pi === cur) return; cuts.push(hit); }
      add.push(land);
    }
    const e = L.endOf[land];
    if (e >= 0 && (e !== cur || land === p[0])) return;
    if (L.kind[land] === 3) { const b = L.partner[land]; if (L.endOf[b] >= 0) return; add.push(b); }
    for (const c of add) {
      if (L.kind[c] === 2) continue;
      if (p.indexOf(c) >= 0) return;
      const o = occHit(c); if (o) { if (o.pi === cur) return; cuts.push(o); }
    }
    const byPi = {}; cuts.forEach(o => { byPi[o.pi] = Math.min(byPi[o.pi] == null ? 1e9 : byPi[o.pi], o.idx); });
    const cutKeys = Object.keys(byPi);
    cutKeys.forEach(k => cutTo(+k, byPi[k]));
    for (let t = 0; t < add.length; t++) {
      const c = add[t]; p.push(c);
      if (t > 0 && L.kind[c] === 3 && L.kind[add[t - 1]] === 3 && L.partner[c] === add[t - 1]) { off[0] += X(c) - X(add[t - 1]); off[1] += Y(c) - Y(add[t - 1]); }
    }
    dirty = true; sfx(cutKeys.length ? 'pop' : 'tick');
    if (L.endOf[p[p.length - 1]] === cur && p[p.length - 1] !== p[0]) sfx('good');
  }
  function snapIdx(p, j) {
    const c = p[j];
    if (lv.kind[c] === 2) return Math.min(p.length - 1, j + 1);
    if (lv.kind[c] === 3 && p[j + 1] === lv.partner[c]) return j + 1;
    return j;
  }
  const joined = (p, i) => p.length > 1 && lv.endOf[p[p.length - 1]] === i && p[p.length - 1] !== p[0];
  // Walk the pipe toward the cell under the finger, so diagonal or slightly sloppy drags never stall it.
  function walkTo(cx, cy) {
    for (let k = 0; k < lv.n * 2; k++) {
      const p = paths[cur], h = p[p.length - 1], tx = cx + off[0], ty = cy + off[1];
      if (tx < 0 || ty < 0 || tx >= lv.n || ty >= lv.n) return;
      const t = ty * lv.n + tx, dx = tx - X(h), dy = ty - Y(h), dist = Math.abs(dx) + Math.abs(dy);
      if (!dist) return;
      if (lv.kind[t] !== 2 && p.indexOf(t) >= 0) { tryStep(t); return; }
      if (dist > 4) return;
      const opt = [];
      if (dx) opt.push([h + Math.sign(dx), Math.abs(dx)]);
      if (dy) opt.push([h + Math.sign(dy) * lv.n, Math.abs(dy)]);
      const cost = c => { const o = occHit(c); return o && o.pi !== cur ? 1 : 0; };
      opt.sort((a, b) => cost(a[0]) - cost(b[0]) || b[1] - a[1]);
      let moved = false;
      for (const [c] of opt) { const len = p.length, last = p[len - 1]; tryStep(c); const q = paths[cur]; if (q.length !== len || q[q.length - 1] !== last) { moved = true; if (lv.kind[c] === 2 && dist === 1) return; break; } }
      if (!moved) return;
    }
  }
  function begin(c) {
    let ci = lv.endOf[c];
    const before = snap();
    if (ci >= 0) paths[ci] = [c];
    else { const o = occHit(c); if (!o) return false; ci = o.pi; const p = paths[ci]; paths[ci] = p.slice(0, snapIdx(p, o.idx) + 1); }
    cur = ci; off = [0, 0]; snapStr = before; stroking = true; dirty = true; return true;
  }
  function endStroke() {
    if (!stroking) return; stroking = false;
    const after = snap();
    if (after !== snapStr) { hist.push([snapStr, moves, lastCol]); if (cur !== lastCol) { moves++; lastCol = cur; } sfx('place'); }
    cur = -1; dirty = true; refreshUI(); testWin();
  }
  function testWin() {
    if (solved || !lv) return;
    if (check(lv, paths) || (!needFill && paths.every(joined))) { solved = true; winT = performance.now(); sfx('win'); setTimeout(() => { if (!dead) showWin(); }, 650); }
  }

  /* ---- level flow ---- */
  function startLevel(L) {
    if (dead) return;
    lv = gen(L); paths = lv.ends.map(() => []);
    hist = []; moves = 0; hintUsed = false; solved = false; stroking = false; cur = -1;
    root.classList.add('playing');
    const pk = Math.floor((L - 1) / PACK);
    t1.textContent = 'Level ' + L; t2.textContent = PACKS[pk] + ' · ' + lv.k + ' colors';
    lastCol = -1;
    closeWin(); layout(); refreshUI(); dirty = true;
  }
  function restart() { if (!lv || solved) return; paths = lv.ends.map(() => []); hist = []; moves = 0; lastCol = -1; hintUsed = false; refreshUI(); dirty = true; }
  function undo() { if (!hist.length || solved) return; const h = hist.pop(); paths = JSON.parse(h[0]); moves = h[1]; lastCol = h[2]; sfx('tap'); refreshUI(); dirty = true; }
  function hint() {
    if (!lv || solved) return;
    const i = lv.sol.findIndex((s, k) => { const p = paths[k]; return !(p.length === s.length && (p.every((c, j) => c === s[j]) || p.every((c, j) => c === s[s.length - 1 - j]))); });
    if (i < 0) return;
    hist.push([snap(), moves, lastCol]); hintUsed = true;
    const s = lv.sol[i], set = new Set(s.filter(c => lv.kind[c] !== 2));
    paths.forEach((p, k) => {
      if (k === i) return;
      const j = p.findIndex((c, t) => (lv.kind[c] !== 2 && set.has(c)) || (lv.kind[c] === 2 && s.indexOf(c) > 0 && (Math.abs(p[t] - p[t - 1]) === 1) === (Math.abs(s[s.indexOf(c)] - s[s.indexOf(c) - 1]) === 1)));
      if (j >= 0) { paths[k] = p.slice(0, Math.max(1, j)); fixTail(k); }
    });
    paths[i] = s.slice(); sfx('good'); moves++; lastCol = i; refreshUI(); dirty = true; testWin();
  }
  function stars() { const k = lv.k; let st = moves <= k ? 3 : moves <= k * 2 ? 2 : 1; if (hintUsed) st = Math.min(st, 2); return st; }
  let winEl = null;
  function closeWin() { if (winEl) { winEl.remove(); winEl = null; } }
  function showWin() {
    const st = stars(); ls.complete(lv.L, st);
    const best = prog.get('bm.' + lv.L, 0); if (!best || moves < best) prog.set('bm.' + lv.L, moves);
    winEl = mk('div', 'win', null, playw); const card = mk('div', 'wcard', null, winEl);
    mk('h3', null, moves <= lv.k && !hintUsed ? 'Perfect' : 'Level complete', card); mk('p', null, moves + ' moves' + (hintUsed ? ', hint used' : '') + (best && best <= moves ? '' : '. New best'), card);
    const row = mk('div', 'stars', null, card);
    for (let i = 1; i <= 3; i++) { const s = mk('span', null, null, row); s.innerHTML = STAR.replace('CLR', i <= st ? 'url(#lfs)' : 'rgba(255,255,255,.08)').replace('STR', i <= st ? '#b45309' : 'rgba(255,255,255,.2)'); const sv = s.firstChild; if (i <= st) { sv.classList.add('on'); sv.style.animationDelay = (i * 0.18) + 's'; } }
    const wb = mk('div', 'wb', null, card);
    if (lv.L < COUNT) mk('button', 'btn primary block', 'Next level', wb).addEventListener('click', () => startLevel(lv.L + 1));
    mk('button', 'btn', 'Play again', wb).addEventListener('click', () => startLevel(lv.L));
    mk('button', 'btn ghost', 'Level map', wb).addEventListener('click', toMap);
  }
  function toMap() { closeWin(); root.classList.remove('playing'); ls.refresh(); lv = null; }
  function refreshUI() {
    if (!lv) return;
    let linked = 0, fill = 0, need = 0;
    const cov = new Uint8Array(lv.n * lv.n);
    lv.ends.forEach((e, i) => { const p = paths[i]; if (joined(p, i)) linked++; p.forEach(c => { cov[c] = 1; }); });
    for (let c = 0; c < cov.length; c++) { need++; if (cov[c]) fill++; }
    const pct = need ? Math.floor(100 * fill / need) : 100, best = prog.get('bm.' + lv.L, 0);
    sF.textContent = 'flows: ' + linked + '/' + lv.k; sM.textContent = 'moves: ' + moves + '  best: ' + (best || '-'); sP.textContent = 'pipe: ' + pct + '%';
    msg.textContent = linked === lv.k && pct < 100 && needFill ? 'All connected. Now cover every square.' : '';
    bFill.textContent = needFill ? 'Fill board: on' : 'Fill board: off';
    bUndo.disabled = !hist.length; bUndo.style.opacity = hist.length ? 1 : .45;
  }

  /* ---- layout and draw ---- */
  function layout() {
    if (!lv) return;
    const w = ctx.size.w || host.clientWidth, h = ctx.size.h || host.clientHeight;
    const avail = Math.max(120, Math.min(w - 24, h - 190, 560));
    S = Math.floor(avail / lv.n); W = S * lv.n; H = W;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    dirty = true; kick();
  }
  const cc = c => [(X(c) + .5) * S, (Y(c) + .5) * S];
  function runs(p) {
    const out = []; let cur2 = [p[0]];
    for (let j = 1; j < p.length; j++) {
      const a = p[j - 1], b = p[j];
      if (Math.abs(X(a) - X(b)) + Math.abs(Y(a) - Y(b)) === 1) cur2.push(b); else { out.push(cur2); cur2 = [b]; }
    }
    out.push(cur2); return out;
  }
  function strokeRun(cells) {
    const pts = cells.map(cc);
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    if (pts.length === 1) g.lineTo(pts[0][0] + .01, pts[0][1]);
    else {
      g.lineTo((pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2);
      for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
      g.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
    }
    g.stroke();
  }
  function draw(now) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = lv.n;
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    // finished or drawn pipes tint their squares, as in Flow
    paths.forEach((p, i) => { if (stroking && i === cur) return; g.fillStyle = alpha(PAL[i], .22); p.forEach(c => g.fillRect(X(c) * S, Y(c) * S, S, S)); });
    g.strokeStyle = '#6b6b45'; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i <= n; i++) { const q = Math.min(W - .5, i * S + .5); g.moveTo(q, 0); g.lineTo(q, H); g.moveTo(0, q); g.lineTo(W, q); }
    g.stroke();
    g.lineCap = 'round'; g.lineJoin = 'round';
    const pulse = solved ? .5 + .5 * Math.sin((now - winT) / 140) : 0;
    paths.forEach((p, i) => { if (p.length < 2) return; g.strokeStyle = PAL[i]; g.lineWidth = S * (.36 + pulse * .08); runs(p).forEach(strokeRun); });
    lv.ends.forEach((e, i) => e.forEach(c => { const [px, py] = cc(c); g.fillStyle = PAL[i]; g.beginPath(); g.arc(px, py, S * .36, 0, 7); g.fill(); }));
    if (stroking && cur >= 0 && paths[cur].length) { const h = cc(paths[cur][paths[cur].length - 1]); g.fillStyle = alpha(PAL[cur], .4); g.beginPath(); g.arc(h[0], h[1], S * .55, 0, 7); g.fill(); }
  }
  // draws only when something changed (and briefly after a win)
  function kick() { if (!raf && !dead) raf = requestAnimationFrame(loop); }
  function loop(now) {
    raf = 0;
    if (!lv || !root.classList.contains('playing')) return;
    const anim = solved && now - winT < 1200;
    if (dirty || anim) { draw(now); dirty = false; }
    if (anim) kick();
  }

  /* ---- input ---- */
  function cellAt(e) {
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    return { x, y, cx: Math.floor(x / S), cy: Math.floor(y / S) };
  }
  canvas.addEventListener('pointerdown', e => {
    if (!lv || solved || stroking) return; e.preventDefault();
    const p = cellAt(e); if (p.cx < 0 || p.cy < 0 || p.cx >= lv.n || p.cy >= lv.n) return;
    if (begin(p.cy * lv.n + p.cx)) { try { canvas.setPointerCapture(e.pointerId); } catch (er) {} pid = e.pointerId; lastPhys = p; sfx('tap'); kick(); }
  });
  canvas.addEventListener('pointermove', e => {
    if (!stroking || e.pointerId !== pid) return; e.preventDefault();
    const q = cellAt(e), a = lastPhys, dist = Math.hypot(q.x - a.x, q.y - a.y), steps = Math.max(1, Math.ceil(dist / (S * .22)));
    let lastC = a.cx + ',' + a.cy;
    for (let t = 1; t <= steps; t++) {
      const x = a.x + (q.x - a.x) * t / steps, y = a.y + (q.y - a.y) * t / steps, cx = Math.floor(x / S), cy = Math.floor(y / S), key = cx + ',' + cy;
      if (key === lastC) continue; lastC = key;
      walkTo(cx, cy);
    }
    lastPhys = q; if (dirty) { refreshUI(); kick(); }
  });
  const up = e => { if (e.pointerId !== pid) return; endStroke(); kick(); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('lostpointercapture', up);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  backB.addEventListener('click', toMap);
  bUndo.addEventListener('click', undo); bHint.addEventListener('click', hint); bRe.addEventListener('click', restart); bHelp.addEventListener('click', () => how.show());
  bFill.addEventListener('click', () => { needFill = !needFill; ctx.save.set('opt.fill', needFill); sfx('tap'); refreshUI(); testWin(); kick(); });
  [bUndo, bHint, bRe].forEach(b => b.addEventListener('click', kick));
  ctx.onResize(() => { if (!dead) layout(); });
  return { destroy() { dead = true; cancelAnimationFrame(raf); try { how.close(); ls.destroy(); } catch (e) {} root.remove(); } };
}

function cover() {
  const S = 80, o = 56, at = a => (o + (a[0] + .5) * S) + ',' + (o + (a[1] + .5) * S);
  let t = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#000"/>';
  for (let i = 0; i <= 5; i++) t += '<path d="M' + (o + i * S) + ' ' + o + 'v400M' + o + ' ' + (o + i * S) + 'h400" stroke="#6b6b45" stroke-width="3"/>';
  [['#ff0000', [[0, 0], [0, 4]]], ['#008d00', [[1, 0], [4, 0], [4, 1], [2, 1]]], ['#2147ff', [[1, 1], [1, 3], [3, 3]]], ['#eeee00', [[2, 2], [4, 2], [4, 4]]], ['#ff8000', [[1, 4], [3, 4]]]].forEach(q => {
    t += '<polyline points="' + q[1].map(at).join(' ') + '" fill="none" stroke="' + q[0] + '" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/>';
    [q[1][0], q[1][q[1].length - 1]].forEach(a => { const p = at(a).split(','); t += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="29" fill="' + q[0] + '"/>'; });
  });
  return t + '</svg>';
}

const G = {
  id: 'link-flow', title: 'Link Flow', tagline: 'Join the pairs. Fill every square.',
  how: 'Drag from a dot to the matching dot to draw a pipe. Connect every color without crossing and cover the whole board. 120 one-answer puzzles from 5x5 to 9x9.',
  colors: ['#2147ff', '#000000'], kind: 'solo', cat: 'puzzle', players: { min: 1, max: 1 }, modes: [],
  cover, mount, core: { gen, check, preview, COUNT, PAL, LEVELS }
};
Arcade.register(G);
})();
