/* Unblock: slide the cars and trucks until the red car can drive out. 6x6, 240 levels graded by fewest moves.
   A board is a list of pieces {h, len, line, at}; piece 0 is the red car on row 2. In level text the 36 cells
   are '.' or a letter per piece ('A' = red car), followed by the fewest number of moves. */
(function(){
  'use strict';
  const A = Arcade;
  const LEVELS = /*LEVELS*/'BB.FFE.HH..E...AAE....G..D..G..DCC..2 ............AA.B...D.B...D......CCC.2 ....GG..F...AAF....C....BC....BDD.EE2 ......GG.FFI..JAAIHEJCC.HE.BDD...B..2 ...GGG..E.BBAAE...FF.CCC...DD.......2 .........C.D.AAC.D..............BB..3 ....CC...EED.AA..D....GG.FFF..BBHHH.3 .......GG.FFAA...IH..CCIHEJBDD.EJB..3 ...DDD.E....CEAA.FC....F.....F....BB3 .GGG......BBAAE...FFECCC.DD.........3 .B..CC.B..G.AA..G.DD..EHIII.EHFF..EH3 ......BB..C.DAA.CFD....FD.E.....E...3 ..........DD...AABE....BE..CCCFFF...3 CG....CGE.H.AAE.H.........BB..IIDDFF3 ....E.BBDDE..AA.E...FCC...F.........4 .CC..KID.GGKIDAAJB.DHHJBMFFLLBMEE...4 BBFF....HHG...AAGE.D...E.D...E....CC4 E.CC..E.GGGBAAFD.B..FD...........HHH4 ........GGFF...AAI.E.CCIHEJBDDH.JB..4 .B.CC..B..G..AA.GH.DD.EHIII.EH..FFE.4 ........BB..AAE.CFD.E.CFD.....D.....4 EGGGBBE..IIFAA...F...JJJ...CCC..HHDD4 .........EE.AA..CD....CD...BB.......4 ..LLLJKFFFEJKAA.ED.BGCIDHBGCIDH.G.MM5 F..CBBFEEC.IJAACHIJ...H.G...DDGLL.KK5 ..DD..GGG..IAAFEHI.BFEHI.B.......CC.5 ....G.....GCAA.BECFFFBEC.........DDD5 J.....J..FF.AAICH...ICH.GGIE.DBB.E.D5 ...BBF.....FAA.E.F...ECC...DDD......5 ....D..EEEDF.AA.DF.C.BBB.C..........5 CC..G.DD..G.AA..G..FFEE..........BB.5 ...B.....BDCAA.BDC..EE..............5 ..FFF..CC.D.E.AADHE....HE..B.H...BGG5 I..CCKID.GGK.DAAJB.DHHJBMFFLLBM...EE6 HE....HEGGFFAA.B.ICC.B.I..JDD...J...6 ...DD....GGGAAF.HI.BF.HI.B.E.I...ECC6 ...E.....EGG..AAF...BBF.D.IHH.D.ICCC6 .B.HHD.B...D..AA.D..FF..GGC.EE..CIII6 ....JJMMCGHIAACGHIKKBBBLEE..FL.DDDF.6 ...EE...GFDCAAGFDC....BB............6 CDD..GC..H.GAA.HEI....EI..F..I..FBBB6 BB..F.IIHHFKDAA.FKDCCG.K...GLLJJEE..6 F...BBF...EEJAACHIJ..CHIG..CDDGLLKK.7 ........CG..AACGE..HHBE...DBE...DFFF7 ...E.....EGG..AAF.D.BBF.D.IHH...ICCC7 HIEF..HIEFG.AADFG..LDCCJBL...JB..KK.7 ...KGGH..KEFH.AAEFH...D.C.IBD.C.IBJJ7 .L.BBBFLJJDDFL.AAK.EE..KI....CIGGHHC7 ..CBB...C.G...AAGH....DH.FF.DHEE..D.7 D.....D....ED.AA.EB..CFEBG.CF.BG.CHH7 ..BB..IIHHFKDAA.FKDCCGFK...GLLJJ..EE7 .MMCCC.GGFFFAA.ELBIDDELBIKKKL.HH.JJ.8 ..FF..CC.DKKAA.DE..GG.E.IIJHE...JHBB8 CC...FGGDDDF..AAHF..I.H...I.EE....BB8 ..C.JJMMCGHI.AAGHIKKBBBL..EEFL.DDDF.8 ........G..H..GAAHB.EE.HB..DFF...DCC8 D.....D.....DGAAFEBG.CFEB..C.EB..CHH8 ....GB....GB..AAGE...HHE.CCFDD...F..8 KCFFEEKCBBL..AA.LJIIGGGJ.H..MM.H.DDD8 J.DGGGJ.D...E.AAFCE.BBFC...IH....IH.8 ..CGJJMMCGHI.AA.HIKK.BBB.EE.FLDDD.FL9 .EFF...EHH...AAK.I.CCK.I..GJJJDDGBB.9 .HEEDK.HJJDKAAFGDKIIFG..B..LLLB..CC.9 JJKHHH..KCC.AAK...FII.GGFDBBBE.D...E9 ...FDDII.FJC..AAJC..BBJE...HHE...GGE9 ..B.....BF...AAFEDCCI.ED..IGED..IGHH9 ..G.BB..GFFK..AACKIHH.CDI...ED..JJE.9 GLBBMMGLIII.GAA.JE..F.JECCF.HH.KKDD.9 ...EEE..G...AAG.B.....B.C.FDD.C.F...9 .MMCCCGG.FFFAA.ELBDD.ELBIKKKL.IHH.JJ10 KBLLLJKBFFFJAAGCEDH.GCEDH.G.ID..MMI.10 .E.....EGGFF.AAB.ICCJB.IH.JDD.H.....10 ..FFE.CCKKE..AADE..GGD..IIJH....JHBB10 ..HH.D..C..DAAC..D....FF.BGGEE.B.III10 .BB...IIHHFKAA..FKCC.GFKD..GLLDJJ.EE10 JJKHHH..K.CCAAK...F.IIGGFDBBBE.D...E10 ..DGGGJ.DI.CJAAIFCE.BBF.E...H.....H.10 BBG..KI.GFFKIAA.CDHH..CD....E.JJ..E.10 FFJJ....DDEHAAI.EHMMI.EB.LCC.B.LGGKK10 HCCJDDH..JFF..AAEB..LLEB..GGIK....IK11 KBLLLJKBFFFJAAGCED..GCEDH.G.IDHMM.I.11 .E.....EGGFFAAJB..CCJB..HDD..IH....I11 .......CC.B...AABEGGG.BEH.D..EH.DFF.11 ...GIIHH.G.LJ.AABLJKK.B.F.D.BCF.DEEC11 ..BCCCF.BE..FAAE..DHIIG.DH..G..H..G.11 .HEE.KBHJJDKBAAGDKIIFGD...FLLLCC....11 .BB...IIHHFK..AAFKCC.GFKD..GLLDJJEE.11 JJKHHH..K.CCAAK...FDIIGGFDBBBE.....E11 .FFBEEKKDBG.AAD.G..JJJLHCI..LHCI...H12 GIIFJ.GBBFJ.AAH.....H....DDDC..EEEC.12 .DDI....CIEEAACHF...CHF.GBB...G.JJJ.12 BEEJ..BIDJHH.IDAAKFFL.CK..L.CG....CG12 ..LFBBDILFH.DIAAH.CKKEEJC...GJ....G.12 ...FF..HHHI...AAICBBDDIC...JEE...JGG12 DDD.G.CJJJG.C.AAGBIHE..BIHEFFB....KK12 CDDDH.CII.HBJAA.HBJ.EG.BJ.EGFF...G..12 DDD...CJHHGBCJAAGBI.E.GBI.E.FFI..KK.12 .E.....EGGFFAAJ..IH.JCCIHDDB.....B..13 .HEEDK.HJJDK.AAGDKBIIG..B.FLLL..FCC.13 BB..FKIIHHFK..AAFK...GCCD..GLLDJJEE.13 G.IIJ.GBBFJ.AAHF....H.C..DDDC...EEE.13 JJGGH.KBB.H.KFAAHELF.I.ELC.I...C.IDD13 ..FIIIJ.FH..JAAH..JK.GG..KDDC.EEBBC.13 C..DDDC.EFG.AAEFG.JH.FGBJH.IIB.....B13 .DD.....CIGGAACIBJ.HEEBJ.HK.BFLLK..F13 ..H.JJ..HCEEAAHC..I..DG.IFFDG....BB.13 FFDBEEKKDBGH.AA.GHCJJJLHCI..L..I....14 GII...GBBFJ.AAHFJ...H.C..DDDC.EEE...14 MMHHFIJCCCFIJAAK..L..KBBLE.GGG.E.DD.14 MLEEKKMLFF..DAAH..D..H..JJCCBG.II.BG14 ..FIIIJ.F...JAAH..JK.HGG.KDDC.EEBBC.14 F.....F..GD..AAGDH...G.H.EBB.H.E.CC.14 D.GGLLDBBBE.AA.NE.JJ.NFF.KKHHCMM.IIC14 IIFF..JELLGMJEAAGMKBNHGDKBNH.D...HCC14 DDD..BJJJ.GBCHAAGBCHE.G.I.E.FFI...KK14 .....D..IFFDAAIC....ICH.JGGEH.JBBE..15 ..FFJJ.DD.EH.AA.EH.LMME..LICCBGGIKKB15 MMHHFIJCCCFIJAAK..LE.KBBLEGGG.DD....15 ..EEDLFK..DLFKAAD.I.MMGGI.HCBB..HCJJ15 MLEEKKML.FF.DAAH..D..HB.JJCCBG..II.G15 ..FFHH.LLLCDAA..CDIIBBBDKEEEMMKGG.JJ15 B.EED.BHH.D.AAK.DI..KGGIJJJF.ICC.F..15 HE..F.HEIIF.AACJBG..CJBG..DJ....D...15 G..FIIGBBFJ.AAH.J...H.C.DDD.C.EEE...16 BEE.DIB.HHDIAAK.DI..KGG.JJJF...CCF..16 .IIFF.JE.LLMJEAAGMK..HGDKBNHGD.BNHCC16 DDDGH....GH.CAAGHBCI...B.IEFFB..E...16 .DDDG.C..FG.CAAFG....F.BJHEIIBJHE..B16 ..CDD...CEE.AACI..G..IF.GBBHF.JJJH..17 .FF.HHLLL.CDAA..CDIIBBBDKEEEMMK.GGJJ17 BEE.D.B.HHD.AAK.DI..KGGIJJJF.I...FCC17 K.....K.BBG.AAF.GI..FECIDDDECLJJ.HHL17 .FFJJH.LDDEH.LAAEBMMI.EB..ICC..GGKK.18 .KKKB.IIHHBCAAD.BC..DEFFJ..E..JGGLL.18 EEEIJ.D..IJ.DAAIJ......B.FGHHB.FGCCB18 ..JJJ.HH.LB.AADLBCFFD.BCI..E..IGGEKK18 J.LL..JBB.GIAAF.GI..FECKDDDECK..HH..18 .DDI...HCIGG.HCAAJ.EE.BJ..K.BFLLK.BF19 C.DDDBCIGGFBHIAAFBH...F.H.E.KKJJE.LL19 DDDE.B...EFBCAAEFBCG..F.IGKHH.I.KJJJ19 .EE....I..D..IAADJKKGGDJFLLCBBF..CHH19 IIFFGMLL..GMJEAAGDJE.H.DKBNH..KBNHCC20 .L.JJJ.LHHGG...AACFFD.BCI.DEBMIKKEBM20 FDJJMMFDBBBCAAG..CE.G.KKE.IIH.LL..H.20 MFFIIGM.HDDGAAH..B.KK.EB.LCCE..LJJE.20 EE.CD.FK.CD.FKAADLMMHGGLI.H.BBI.JJ..21 .L.JJJ.LHHGG..DAACFFD.BCI..EBMIKKEBM21 DDDEF....EF.CAAEFBC....BIGKHHBIGKJJJ21 ...JJJ.HHL...AALB.FFDEB.I.DEBCIGGKKC22 .LFFII.LH.DDAAH.EGMKK.EGMCC.EBJJ...B22 D..C..DIICHHAAJ.EGLLJ.EG..BBBK..FF.K22 ..CCC.HGG.FBHIAAFBHILLFB..D.EEJJD.KK22 .CGJJ..CGFFDAAGBIDK..BIHK..L.HKEEL..23 EEELLF..GB.FAAGB.JC.HHMJC.KKM.II..DD23 .KFFFG.KHHDGAAIBDJ..IBNJC.LLNJCMM.EE23 MFF.IIM.HDD.AAH..G.LKKEG.LCCEBJJ..EB23 DDDKEBC..KEBCAA.EB..J.LLHFJGG.HFIII.24 D.....D.IIHHAAJ..GLLJ.EGBBBCEKFF.C.K24 BLLDD.B.JEGGAAJE.H.FF.CH.IIICHKK..C.24 CIFFEECI.BKK.AABGHJJJ.GH..DLLH..D...25 CCCHHD..MKKDAAML.....LI.JGGLIFJEEBBF25 MIGGDDMICCCEAALF.EK.LFBBK.JJN...HHN.25 JMMHHHJFFGDDAA.G.E.NCCCE.NL.IIKKL.BB25 BCCCENBHFFENGHAAEMGLD..MGLD.JJIIKK..25 EEELLF.....F.AABMJHHGBMJC.G.KKCIIDD.26 .IFFEE.I.BKKAA.BG.CJJJGHC.DLLH..D..H26 ...EHH..GEI.AAGJI.F..JB.FCCCB..DDD..26 HHD...CFD.EBCFAAEBIIILEB...LGG.KKJJ.26 ...EGG...EH.AAFIH.J.FIB.JCCCB.DDD...26 CCCM..GFFME.GHAAEBGHKKEBL.DD.BLIIJJ.26 GHBBBLGHFFELGAA.E.KKC.E...CDD...IIJJ26 .GDDEF.GC.EFAAC.IFBHHHI.B..MLLKK.MJJ26 DD.FCGB..FCGBNAAC..NJHEEI.JHKKIMM.LL26 BJJLL.B...IIAAKDCFEEKDCF.GGGCF.HHMM.26 GGD...CFD.EBCFAAEBHHHKEB...KLL.JJII.26 .KBBGHDK.EGHDAAE.LCIINFLC.JNF...JMMM26 CDDD.BCKK..BH.AAJBHLLFJ...EFGGIIEF..26 ..L.KK..LJBBHAAJ.GH..DEGCCCDEIFF...I26 ..DDD.C...EBCAA.EBLLJKEBHFJKGGHF.III27 HICCCBHIGGFBHAA.FBLLD.F...DEE..JJ.KK27 CCCJJ.MMENKDAAENKDLFFN..LII..H.GGBBH27 B.DCCCB.DE.KIAAEFKIG.EF..GHHFJ.....J27 H..LJJHBBL..AAMDEGKKMDEG..CCCI.FF..I27 ..CCC.G.FFEBG.AAEBGKKMEBLH.MDDLHIIJJ27 ...LKK...L..AAEC.HD.ECFHDBBBFIJJGG.I27 ...KJJ...K..AADLEGC.DLEGCBBB.HII.FFH27 GGGF....DF..AAD...HJIIEEHJCCBLHKK.BL27 JJJBBIKKL.GIAAL.GHEEEN.HM..NCCM.DDFF27 ..DCCCB.DE.JBAAE.J...E.IHFGG.IHFKKLL27 ..FKJJ..FKBB.AAEG....EGHIDDDCHI...C.27 DD.FCGB..FCGBAAHC..NJHEEINJKK.IMMLL.27 ...DGG..JDEKAAJFEK...FH.IBBBH.ICCC..27 EEEKKF..GMMFAAG...C..BHHCJJBLI..DDLI28 ..FL....FLBBJAAEGIJ..EGI.DDDCK..HHCK28 .JMMKK.JFF.EAAGN.EB.GNLLB.IICHDD..CH28 LIFFNNLIDDEKLAA.EKJJG.E...GCCB.MMHHB28 I.FEJJI.FEBBAA..CH.LL.CHDDDK.MGG.K.M28 BGCCCLBG..ELFAA.EKFMM.EKF.D.IIHHDJJ.28 ..CGGG..C.BJ.AALBJ.DDLBJFK.II.FKEEHH28 IIIBBH..J..HAAJ.FGKDDDFGKCCL..EE.L..28 .HEELL.H.BJJCAABF.CIIIFG..DKKG..DMMG28 ..DCCC..DE.KBAAE.KB..E.LHFGGJLHFIIJ.28 CHHLE.C.DLEKAAD.EK.FIIIB.F.GGBMMJJ.B28 EEEKKF.MM..FAAG..IC.GHHICJJBL..DDBL.29 ...EII...EBBAAFHG.K.FHG.KCCCJ..DDDJ.29 ...L.....LBBAAFEGI..FEGIJDDDCKJHH.CK29 ...EHH..KEBBAAKGF....GF.JCCCI.JDDDI.29 JHHK..J..KFF.DAABI.DEEBINNC.BLMMCGGL29 ...KJJ...KBBAAFEGHI.FEGHIDDDC.....C.29 BJJLL.B.KDIIAAKDCF.EE.CF.GGGCF.HH.MM29 GGGL..F..LBJF.AABJDDC.BJ.KCII..KEEHH29 ...EHH..JEBBAAJGF....GF.KCCCI.KDDDI.29 B.MMJJB.EFLLAAEF.H.GG.DHIII.DHKKCCD.29 ...GGG.FF.B.AACIBKDDCIBK.L.JJK.LEEHH29 G.LLIIG.K.BBAAK..F.JJ.MFCCCDMH.EEDMH29 D..GGGD.JJIIAAL..H..LC.HBBBCEKFF..EK29 BJJ.MMB.KDIIAAKD.F.EE.CFGGG.CFHHLLC.29 ...L....FLBBAAFEGIJ..EGIJDDDCK..HHCK30 JJJBBIKKL..IAAL.GHMEEEGHM..NCCDD.NFF30 ...JKK...JBBAALDEGH.LDEGHCCC.I..FF.I30 MKKGGGM.JDDEAAJF.ECCCF...LHH...LIIBB30 ...F....HFBBAAHJIKG..JIKGDDDCL.EEECL30 DDDK..CF.KE.CFAAE.LLJ.EBH.JGGBHIII.B31 ...HHH.FF.BL.AAJBLDDCJBLGMC.KKGMEEII31 ..MLJJH.MLBBHAAD.GKK.D.G.CCCEIFF..EI31 .HDDNN.HCCCKAALF.KJ.LFBBJ.IIMEGG..ME31 JJJBBI..KCCIAAK.GHEEE.GHLDD...L...FF31 ...KLL...KBBAAFEGH..FEGHIDDDCJI...CJ31 BCCCFJB...FJAAD.F.H.DEKKHGGE.ILLLE.I31 JJJBBI..KCCIAAK.GHEEE.GHL..DD.L...FF32 BBBL..FG.LEEFGAAD.FJJ.D.KCC.D.KHHII.33 ..CGGG..CIFFAA.IBK.LDDBK.LJJBKEE..HH34 CCC.JJ..E.MMAAENKDLFFNKDLIIN.HGGBB.H35 ...LJJ...LBBAAMDEGKKMDEGHCCC.IH.FF.I36 CCCM..GH.MFFGHAAE.GKK.EBLDD.EBLIIJJB36 ...EJJ...EBBAAFK.HLLFKCHIDDDCMI.GG.M36 ..CGGG..CIFF.AAI...LDDBK.LJJBKEEHHBK38 ...EHH..LEBBAALICFJJ.ICFGDDDNKG.MMNK38 CCCNJJ...NMMAAEN.DL.EFFDL.IIKHGGBBKH40 HHHJBLGFFJBLG.AABLDDC....MC.KK.MEEII49'/*END*/.split(' ').filter(Boolean);

  const parse = str => {
    const cells = {};
    for (let i = 0; i < 36; i++) { const c = str[i]; if (c !== '.') (cells[c] = cells[c] || []).push(i); }
    return Object.keys(cells).sort().map(k => {
      const l = cells[k], h = l[1] - l[0] === 1 ? 1 : 0;
      return { h, len: l.length, line: h ? Math.floor(l[0] / 6) : l[0] % 6, at: h ? l[0] % 6 : Math.floor(l[0] / 6) };
    });
  };
  const cellOf = (p, at, k) => p.h ? p.line * 6 + at + k : (at + k) * 6 + p.line;
  const text = ps => {
    const g = Array(36).fill('.');
    ps.forEach((p, i) => { for (let k = 0; k < p.len; k++) g[cellOf(p, p.at, k)] = String.fromCharCode(65 + i); });
    return g.join('');
  };

  // Positions of a fixed set of pieces packed into one number (base 6).
  const POW = Array.from({ length: 18 }, (_, i) => Math.pow(6, i));
  const keyOf = ps => ps.reduce((k, p, i) => k + p.at * POW[i], 0);
  const grid = new Int8Array(36);
  function neighbours(ps, key, out){
    const n = ps.length, at = new Array(n);
    let k = key;
    grid.fill(0);
    for (let i = 0; i < n; i++) {
      at[i] = k % 6; k = Math.floor(k / 6);
      const p = ps[i];
      for (let j = 0; j < p.len; j++) grid[cellOf(p, at[i], j)] = 1;
    }
    out.length = 0;
    for (let i = 0; i < n; i++) {
      const p = ps[i], a = at[i];
      for (let t = a - 1; t >= 0 && !grid[cellOf(p, t, 0)]; t--) out.push(key + (t - a) * POW[i]);
      for (let t = a + 1; t + p.len <= 6 && !grid[cellOf(p, t, p.len - 1)]; t++) out.push(key + (t - a) * POW[i]);
    }
    return out;
  }
  const isGoal = key => key % 6 === 4;
  const unpack = (ps, key) => ps.map(p => { const at = key % 6; key = Math.floor(key / 6); return { h: p.h, len: p.len, line: p.line, at }; });

  // Shortest solution from this position: [{i, to}], [] if already solved, null if impossible.
  function solve(ps){
    const start = keyOf(ps);
    if (isGoal(start)) return [];
    const parent = new Map([[start, -1]]), q = [start], nb = [];
    for (let h = 0; h < q.length; h++) {
      for (const k of neighbours(ps, q[h], nb)) {
        if (parent.has(k)) continue;
        parent.set(k, q[h]);
        if (isGoal(k)) {
          const path = [];
          for (let c = k; c !== start; c = parent.get(c)) {
            const prev = parent.get(c), a = unpack(ps, prev), b = unpack(ps, c), i = b.findIndex((p, j) => p.at !== a[j].at);
            path.push({ i, to: b[i].at });
          }
          return path.reverse();
        }
        q.push(k);
      }
    }
    return null;
  }
  // Everything reachable from a board, graded by distance to a solution (used by the level generator).
  function explore(ps){
    const nb = [], seen = new Set([keyOf(ps)]), all = [keyOf(ps)];
    for (let h = 0; h < all.length; h++) {
      for (const k of neighbours(ps, all[h], nb)) if (!seen.has(k)) { seen.add(k); all.push(k); }
      if (all.length > 60000) return null;
    }
    const dist = new Map(), q = [];
    for (const k of all) if (isGoal(k)) { dist.set(k, 0); q.push(k); }
    if (!q.length) return null;
    const layers = [q.slice()];
    for (let h = 0; h < q.length; h++) {
      const d = dist.get(q[h]) + 1;
      for (const k of neighbours(ps, q[h], nb)) if (!dist.has(k)) { dist.set(k, d); q.push(k); (layers[d] = layers[d] || []).push(k); }
    }
    let min = Infinity;
    for (const k of all) if (k < min) min = k;
    return { max: layers.length - 1, size: all.length, cluster: ps.map(p => p.h + '' + p.len + p.line).join('') + ':' + min,
      at: d => layers[d] ? layers[d].map(k => unpack(ps, k)) : null };
  }

  const level = n => { const s = LEVELS[n - 1]; return { pieces: parse(s.slice(0, 36)), par: +s.slice(36) }; };
  const starsFor = (moves, par) => moves <= par ? 3 : moves <= Math.ceil(par * 1.4) + 1 ? 2 : 1;

  const C = { red: '#c4503e', ink: '#1a1a1a', line: '#d9d4c8', paper: '#faf8f3' };
  const CARS = ['#3b6ea8', '#4d8a5c', '#e3b23c', '#76589e', '#2f8c88', '#d67d2c', '#7a8794', '#a8845a'];
  // colors follow the order of the pieces, so a level always looks the same
  const colorOf = i => i === 0 ? C.red : CARS[(i - 1) % CARS.length];

  function preview(n){
    const { pieces } = level(n);
    let s = '<svg viewBox="-3 -3 66 66"><rect x="0" y="0" width="60" height="60" fill="#faf8f3" stroke="#1a1a1a" stroke-width="1.5"/><rect x="59" y="21" width="3" height="8" fill="#faf8f3"/>';
    pieces.forEach((p, i) => {
      const x = (p.h ? p.at : p.line) * 10 + 1, y = (p.h ? p.line : p.at) * 10 + 1;
      s += `<rect x="${x}" y="${y}" width="${p.h ? p.len * 10 - 2 : 8}" height="${p.h ? 8 : p.len * 10 - 2}" rx="1.8" fill="${colorOf(i)}"/>`;
    });
    return s + '</svg>';
  }

  A.css(`
.g-unblock .ub-moves{font-variant-numeric:tabular-nums}
.g-unblock canvas{cursor:grab}
.g-unblock canvas.drag{cursor:grabbing}`);

  function mount(el, ctx){
    const K = A.kit, wrap = document.createElement('div');
    wrap.className = 'g-unblock'; wrap.style.cssText = 'position:absolute;inset:0';
    el.append(wrap);
    let map = null, game = null, how = null;

    function showMap(){
      if (game) { game.destroy(); game = null; }
      if (map) { map.refresh(); map.el.style.display = ''; return; }
      map = A.ui.levelSelect(wrap, { count: LEVELS.length, save: ctx.save, title: 'Unblock', pack: 40, preview,
        packs: ['Easy', 'Medium', 'Tricky', 'Hard', 'Expert', 'Brutal'], onPick: play });
    }

    function play(n){
      if (game) game.destroy();
      if (map) map.el.style.display = 'none';
      const O = ctx.opts || {}, k = K.frame(wrap), L = level(n), start = L.pieces.map(p => p.at);
      let ps = L.pieces, history = [], sel = -1, drag = null, anim = null, won = false, hint = null, report = null, raf = 0, hints = 0, winTimer = 0;
      const t0 = Date.now(), shown = ps.map(p => p.at);   // drawn position of each piece, in cells
      const saved = ctx.save.get('moves', {}) || {};
      let U = 0, M = 0;
      const board = K.canvas(k.stage, draw, 1);
      const cv = board.el;

      function stats(){ k.stats([['Level', n], ['Moves', history.length]].concat(O.par === false ? [] : [['Fewest', L.par]])); }
      function buttons(){
        k.buttons([
          { label: 'Undo', onClick: undo, disabled: !history.length || won },
          { label: 'Restart', onClick: restart, disabled: !history.length }
        ].concat(O.hints === false ? [] : [{ label: 'Hint', onClick: showHint, disabled: won }], [{ label: 'Levels', onClick: showMap }]));
      }
      function range(i){
        const p = ps[i], g = new Set();
        ps.forEach((q, j) => { if (j !== i) for (let x = 0; x < q.len; x++) g.add(cellOf(q, q.at, x)); });
        let lo = p.at, hi = p.at;
        while (lo > 0 && !g.has(cellOf(p, lo - 1, 0))) lo--;
        while (hi + p.len < 6 && !g.has(cellOf(p, hi + 1, p.len - 1))) hi++;
        return [lo, hi];
      }
      // Moving the same piece again is still one move, and putting it back takes the move away.
      function commit(i, to){
        const p = ps[i];
        if (to === p.at) { glide(); return; }
        const last = history[history.length - 1];
        if (last && last.i === i) { if (last.from === to) history.pop(); }
        else history.push({ i, from: p.at });
        p.at = to; hint = null; k.note('');
        ctx.sfx('place');
        glide();
        stats(); buttons();
        if (i === 0 && to === 4) win();
      }
      function undo(){
        if (won || !history.length) return;
        const m = history.pop(); ps[m.i].at = m.from; sel = m.i; hint = null; k.note('');
        glide(); stats(); buttons();
      }
      function restart(){
        clearTimeout(winTimer);
        ps.forEach((p, i) => p.at = start[i]);
        history = []; won = false; hint = null; sel = -1; k.note(''); if (report) { report.close(); report = null; }
        glide(); stats(); buttons();
      }
      function showHint(){
        const path = solve(ps);
        if (!path || !path.length) return;
        hint = path[0]; sel = hint.i; hints++;
        k.note(path.length === 1 ? 'Drive out' : path.length + ' moves left from here');
        board.redraw();
      }
      function glide(){
        anim = { t: performance.now(), from: shown.slice(), dur: won ? 260 : 120 };
        cancelAnimationFrame(raf);
        const step = now => {
          const f = Math.min(1, (now - anim.t) / anim.dur), e = won ? f * f : 1 - (1 - f) * (1 - f);
          ps.forEach((p, i) => { const target = won && i === 0 ? 7 : p.at; shown[i] = anim.from[i] + (target - anim.from[i]) * e; });
          board.redraw();
          if (f < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      }
      function win(){
        won = true; sel = -1;
        const moves = history.length, stars = starsFor(moves, L.par);
        winTimer = setTimeout(() => {
          glide(); ctx.sfx('win');
          map.complete(n, stars);
          if (!saved[n] || moves < saved[n]) { saved[n] = moves; ctx.save.set('moves', saved); }
          winTimer = setTimeout(() => {
            report = A.ui.report(wrap, {
              title: moves <= L.par ? 'Perfect' : 'Solved',
              sub: moves + (moves === 1 ? ' move' : ' moves') + ', fewest possible ' + L.par,
              stats: [['Moves', moves], ['Your best', saved[n]], ['Fewest', L.par], ['Seconds', Math.round((Date.now() - t0) / 1000)], ['Hints', hints]],
              buttons: (n < LEVELS.length ? [{ label: 'Next', primary: true, onClick: () => play(n + 1) }] : []).concat([
                { label: 'Replay', onClick: () => play(n) }, { label: 'Levels', onClick: showMap }])
            });
          }, 320);
        }, 140);
        buttons();
      }

      function draw(g, w){
        M = Math.round(w * .035); U = (w - M * 2) / 6;
        g.clearRect(0, 0, w, w);
        g.fillStyle = '#efebe1'; g.fillRect(M, M, U * 6, U * 6);
        g.fillStyle = C.line;
        for (let y = 1; y < 6; y++) for (let x = 1; x < 6; x++) g.fillRect(M + x * U - 1.5, M + y * U - 1.5, 3, 3);
        // wall with a gap for the exit
        g.strokeStyle = C.ink; g.lineWidth = 2.5; g.lineCap = 'round';
        const a = M - 4, b = M + U * 6 + 4;
        g.beginPath(); g.moveTo(b, M + U * 2); g.lineTo(b, a); g.lineTo(a, a); g.lineTo(a, b); g.lineTo(b, b); g.lineTo(b, M + U * 3); g.stroke();
        g.fillStyle = C.red;
        const ay = M + U * 2.5, ax = b + M * .35, s = Math.max(3, M * .45);
        g.beginPath(); g.moveTo(ax - s / 2, ay - s); g.lineTo(ax + s / 2, ay); g.lineTo(ax - s / 2, ay + s); g.fill();
        if (hint && !won) {
          const p = ps[hint.i], x = M + (p.h ? hint.to : p.line) * U, y = M + (p.h ? p.line : hint.to) * U;
          g.setLineDash([6, 5]); g.strokeStyle = C.ink; g.lineWidth = 2;
          rr(g, x + 5, y + 5, (p.h ? p.len : 1) * U - 10, (p.h ? 1 : p.len) * U - 10, U * .14); g.stroke(); g.setLineDash([]);
        }
        ps.forEach((p, i) => piece(g, p, i, shown[i]));
        if (O.slide !== false && sel >= 0 && !won && !drag) {
          const p = ps[sel], [lo, hi] = range(sel); g.fillStyle = 'rgba(26,26,26,.35)';
          for (let a = lo; a <= hi; a++) if (a !== p.at) { const cx = M + ((p.h ? a : p.line) + (p.h ? p.len / 2 : .5)) * U, cy = M + ((p.h ? p.line : a) + (p.h ? .5 : p.len / 2)) * U; g.beginPath(); g.arc(cx, cy, U * .09, 0, 7); g.fill(); }
        }
      }
      function rr(g, x, y, w, h, r){ g.beginPath(); g.roundRect(x, y, w, h, r); }
      function piece(g, p, i, at){
        const x = M + (p.h ? at : p.line) * U + 3, y = M + (p.h ? p.line : at) * U + 3;
        const w = (p.h ? p.len : 1) * U - 6, h = (p.h ? 1 : p.len) * U - 6;
        g.fillStyle = colorOf(i); rr(g, x, y, w, h, U * .16); g.fill();
        g.strokeStyle = C.ink; g.lineWidth = i === sel ? 3 : 1.5; g.stroke();
        // grip lines show which way it slides
        g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 2; g.beginPath();
        const cx = x + w / 2, cy = y + h / 2, l = U * .17, gap = U * .09;
        for (let k2 = -1; k2 <= 1; k2++) {
          if (p.h) { g.moveTo(cx + k2 * gap, cy - l); g.lineTo(cx + k2 * gap, cy + l); }
          else { g.moveTo(cx - l, cy + k2 * gap); g.lineTo(cx + l, cy + k2 * gap); }
        }
        g.stroke();
      }
      const hit = pt => {
        const x = Math.floor((pt.x - M) / U), y = Math.floor((pt.y - M) / U);
        return ps.findIndex(p => p.h ? y === p.line && x >= p.at && x < p.at + p.len : x === p.line && y >= p.at && y < p.at + p.len);
      };
      cv.addEventListener('pointerdown', e => {
        if (won || drag) return;
        const pt = board.point(e), i = hit(pt);
        if (i < 0) {
          // tap an empty square to send the selected piece there
          if (sel >= 0) {
            const p = ps[sel], cx = Math.floor((pt.x - M) / U), cy = Math.floor((pt.y - M) / U), c = p.h ? cx : cy;
            if ((p.h ? cy : cx) === p.line && c >= 0 && c < 6) {
              const [lo, hi] = range(sel), to = c < p.at ? c : c - p.len + 1;
              if (to >= lo && to <= hi) commit(sel, to);
            }
          }
          return;
        }
        e.preventDefault();
        try { cv.setPointerCapture(e.pointerId); } catch (x) {}
        cancelAnimationFrame(raf);
        ps.forEach((p, j) => shown[j] = p.at);
        const [lo, hi] = range(i), p = ps[i];
        sel = i; drag = { id: e.pointerId, i, lo, hi, grab: (p.h ? pt.x : pt.y) - p.at * U, moved: false, cell: p.at };
        cv.classList.add('drag'); ctx.sfx('tap'); board.redraw();
      });
      cv.addEventListener('pointermove', e => {
        if (!drag || e.pointerId !== drag.id) return;
        const pt = board.point(e), p = ps[drag.i];
        const v = Math.max(drag.lo, Math.min(drag.hi, ((p.h ? pt.x : pt.y) - drag.grab) / U));
        shown[drag.i] = v;
        if (Math.round(v) !== drag.cell) { drag.cell = Math.round(v); ctx.sfx('tick'); }
        board.redraw();
      });
      const up = e => {
        if (!drag || e.pointerId !== drag.id) return;
        const i = drag.i, v = shown[i];
        // a short flick is enough to go one square
        const d = v - ps[i].at, to = Math.abs(d) < .5 && Math.abs(d) > .2 ? ps[i].at + Math.sign(d) : Math.round(v);
        const t = Math.max(drag.lo, Math.min(drag.hi, to));
        drag = null; cv.classList.remove('drag');
        commit(i, t);
      };
      cv.addEventListener('pointerup', up);
      cv.addEventListener('pointercancel', up);
      const unkey = K.keys((key, down) => {
        if (!down) return;
        if (key === 'z' || key === 'Backspace') return undo();
        if (key === 'r') return restart();
        if (key === 'h' && !won && O.hints !== false) return showHint();
        if (won) return;
        if (key === ' ' || key === 'Tab') { sel = (sel + 1) % ps.length; board.redraw(); return; }
        if (sel < 0) sel = 0;
        const p = ps[sel], dir = { ArrowLeft: p.h ? -1 : 0, ArrowRight: p.h ? 1 : 0, ArrowUp: p.h ? 0 : -1, ArrowDown: p.h ? 0 : 1 }[key];
        if (dir) { const [lo, hi] = range(sel), to = p.at + dir; if (to >= lo && to <= hi) commit(sel, to); else ctx.sfx('bad'); }
        board.redraw();
      });
      stats(); buttons();
      if (n === 1) k.note('Slide the blocks and drive the red car out');
      board.redraw();
      game = { destroy(){ clearTimeout(winTimer); cancelAnimationFrame(raf); unkey(); board.destroy(); k.destroy(); if (report) report.close(); } };
    }

    showMap();
    how = A.ui.howTo(wrap, { title: 'Unblock', key: 'unblock', steps: [
      'Cars and trucks only slide along their length.',
      'Make a path and drive the red car out of the gap on the right.',
      'Solve it in the fewest moves to get a perfect.'] });
    return { destroy(){ if (game) game.destroy(); if (map) map.destroy(); if (how) how.close(); wrap.remove(); } };
  }

  A.register({
    id: 'unblock', title: 'Unblock', tagline: 'Get the red car out', cat: 'puzzle', kind: 'solo',
    how: 'Slide cars and trucks along their length until the red car can drive out of the gap. 240 levels, each graded by the fewest moves that solve it.',
    colors: ['#c4503e', '#5c2018'],
    options: [
      { id: 'slide', label: 'Show where it can slide', hint: 'Dots on the squares the chosen car can reach.', type: 'toggle', default: true },
      { id: 'hints', label: 'Hint button', type: 'toggle', default: true },
      { id: 'par', label: 'Show fewest moves', hint: 'Shows the best possible move count while you play.', type: 'toggle', default: true }
    ],
    cover(){
      let s = '<svg viewBox="0 0 512 512"><rect width="512" height="512" fill="#faf8f3"/><rect x="40" y="40" width="432" height="432" fill="#efebe1" stroke="#1a1a1a" stroke-width="8"/><rect x="466" y="184" width="14" height="72" fill="#faf8f3"/>';
      [[0, 0, 1, 2, '#3b6ea8'], [2, 0, 3, 1, '#4d8a5c'], [2, 1, 1, 3, '#e3b23c'], [0, 2, 2, 1, '#c4503e'], [4, 2, 1, 2, '#76589e'], [0, 4, 1, 2, '#2f8c88'], [1, 4, 3, 1, '#d67d2c'], [5, 3, 1, 3, '#3b6ea8'], [2, 5, 2, 1, '#7a8794']].forEach(([x, y, w, h, c]) => {
        s += `<rect x="${46 + x * 70}" y="${46 + y * 70}" width="${w * 70 - 8}" height="${h * 70 - 8}" rx="12" fill="${c}" stroke="#1a1a1a" stroke-width="5"/>`;
      });
      return s + '</svg>';
    },
    mount,
    _: { parse, text, solve, explore, level, starsFor, LEVELS }
  });
})();
