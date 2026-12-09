// Copies tools/o-cards.js into each card game between /*CARDS*/ and /*ENDCARDS*/ (node tools/o-build.js [id ...]).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), kit = fs.readFileSync(path.join(__dirname, 'o-cards.js'), 'utf8').trim();
const all = ['freecell', 'spider', 'pyramid', 'tripeaks', 'golf-solitaire', 'hearts', 'gin-rummy'];
for (const id of process.argv.slice(2).length ? process.argv.slice(2) : all) {
  const f = path.join(root, 'js', 'games', id + '.js');
  if (!fs.existsSync(f)) continue;
  const src = fs.readFileSync(f, 'utf8').replace(/\/\*CARDS\*\/[\s\S]*?\/\*ENDCARDS\*\//, () => '/*CARDS*/\n' + kit + '\n/*ENDCARDS*/');
  fs.writeFileSync(f, src);
}
