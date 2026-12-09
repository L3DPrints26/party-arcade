// Copies tools/e-shell.js into each game file between /*SHELL*/ and /*ENDSHELL*/, and bakes level data
// (node tools/e-build.js [id ...]; baking runs the generators and can take a minute).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), shell = fs.readFileSync(path.join(__dirname, 'e-shell.js'), 'utf8').trim();
const ids = process.argv.slice(2).filter(a => !a.startsWith('--')), bake = process.argv.includes('--bake');
for (const id of ids.length ? ids : ['hashi', 'binary-puzzle', 'slitherlink', 'kenken', 'hitori', 'tents']) {
  const f = path.join(root, 'js', 'games', id + '.js');
  let src = fs.readFileSync(f, 'utf8');
  src = src.replace(/\/\*SHELL\*\/[\s\S]*?\/\*ENDSHELL\*\//, () => '/*SHELL*/\n' + shell + '\n/*ENDSHELL*/');
  if (bake) {
    global.Arcade = { register: g => { global.G = g; }, css() {} };
    delete require.cache[require.resolve(f)];
    fs.writeFileSync(f, src);
    require(f);
    const L = global.G.logic, t = Date.now(), data = [];
    for (let i = 1; i <= L.COUNT; i++) data.push(L.generateLevel(i));
    src = src.replace(/\/\*DATA\*\/[\s\S]*?\/\*ENDDATA\*\//, () => '/*DATA*/\nconst DATA = ' + JSON.stringify(data) + ';\n/*ENDDATA*/');
    console.log(id, 'baked', data.length, 'levels in', Date.now() - t, 'ms');
  }
  fs.writeFileSync(f, src);
}
