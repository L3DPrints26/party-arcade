// Builds js/games/<id>.js for the six "m" puzzles: tools/m-src/<id>.src.js + shared shell (copied from kenken.js)
// + tools/m-lib.js + generated levels (tools/m-data/<id>.json). Usage: node tools/m-build.js [id ...]
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['futoshiki', 'nurikabe', 'masyu', 'skyscrapers', 'star-battle', 'killer-sudoku'];
const ken = fs.readFileSync(path.join(root, 'js/games/kenken.js'), 'utf8');
const shell = ken.slice(ken.indexOf('/*SHELL*/'), ken.indexOf('/*ENDSHELL*/'));
const lib = fs.readFileSync(path.join(__dirname, 'm-lib.js'), 'utf8');
for (const id of ids) {
  let src = fs.readFileSync(path.join(__dirname, 'm-src', id + '.src.js'), 'utf8');
  const df = path.join(__dirname, 'm-data', id + '.json');
  const data = fs.existsSync(df) ? fs.readFileSync(df, 'utf8').trim() : '[]';
  src = src.replace('/*LIB*/', () => lib).replace('/*SHELL*/', () => shell).replace('/*DATA*/', () => 'const DATA = ' + data + ';');
  fs.writeFileSync(path.join(root, 'js/games', id + '.js'), src);
  console.log('built', id, src.length);
}
