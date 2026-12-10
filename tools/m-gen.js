// Makes the level list for one puzzle: node tools/m-gen.js <id> [first last]. Saves tools/m-data/<id>.json (sorted by difficulty inside each pack).
const fs = require('fs'), path = require('path');
const id = process.argv[2], from = +process.argv[3] || 1;
global.Arcade = { register: g => { global.G = g; }, css() {} };
require(path.join(__dirname, '..', 'js', 'games', id + '.js'));
const L = global.G.logic, PER = L.PER, COUNT = PER * Math.ceil(L.COUNT / PER);
const rawFile = path.join(__dirname, 'm-data', id + '.raw.json');
let raw = fs.existsSync(rawFile) ? JSON.parse(fs.readFileSync(rawFile, 'utf8')) : {};
const t0 = Date.now();
for (let l = from; l <= COUNT; l++) {
  if (raw[l]) continue;
  let d = null, salt = 0;
  const t = Date.now();
  while (!d && salt < (+process.env.MAXSALT || 40)) { try { d = L.generateLevel(l, salt); } catch (e) { d = null; } salt++; }
  if (!d) { console.log('FAILED level', l); continue; }
  raw[l] = d; fs.writeFileSync(rawFile, JSON.stringify(raw));
  console.log('level', l, 'score', d.t, 'ms', Date.now() - t);
}
const out = [];
for (let p = 0; p < COUNT / PER; p++) {
  const pack = []; for (let i = 1; i <= PER; i++) if (raw[p * PER + i]) pack.push(raw[p * PER + i]);
  pack.sort((a, b) => a.t - b.t); out.push(...pack);
}
fs.writeFileSync(path.join(__dirname, 'm-data', id + '.json'), JSON.stringify(out));
console.log('wrote', out.length, 'levels in', Math.round((Date.now() - t0) / 1000), 's');
