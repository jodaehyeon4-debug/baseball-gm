import fs from 'fs'; import vm from 'vm';
export default (files) => { for (const f of files || ['core', 'players', 'game', 'league', 'office', 'story'].filter(f => fs.existsSync(new URL(`../js/${f}.js`, import.meta.url)))) vm.runInThisContext(fs.readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8'), { filename: f + '.js' }); return globalThis.G; };
