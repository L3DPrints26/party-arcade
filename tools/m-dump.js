// Writes tools/m-data/<id>.json from whatever levels are in the raw cache so far (for visual checks). node tools/m-dump.js <id>
const fs = require('fs'), path = require('path'), id = process.argv[2], PER = 20;
const raw = JSON.parse(fs.readFileSync(path.join(__dirname, 'm-data', id + '.raw.json'), 'utf8')), out = [];
for (let p = 0; p < (+process.argv[3] || 6); p++) { const pack = []; for (let i = 1; i <= PER; i++) if (raw[p * PER + i]) pack.push(raw[p * PER + i]); pack.sort((a, b) => a.t - b.t); out.push(...pack); }
fs.writeFileSync(path.join(__dirname, 'm-data', id + '.json'), JSON.stringify(out)); console.log(id, out.length);
