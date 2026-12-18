import { open, load } from './lib.mjs';
const { b, pg, logs } = await open();
const files = process.argv.slice(2);
for (const f of files) {
  console.log('==', f, await load(pg, 'testdata/oem/' + f + '.step'));
  const r = await pg.evaluate(() => { const S = __weld.S, out = []; for (let a = 0; a < S.parts.length; a++) for (let c = 0; c < S.parts.length; c++) if (a !== c) { const k = __T.touch(a, c, 4); if (k.length) out.push(a + '->' + c + ': ' + __T.info(k).map(i=>i.k+"("+i.L+(i.closed?"o":"")+")@"+Object.values(i.p0).join(",")).join(" ")); } return out; });
  console.log(r.join('\n'));
}
console.log(logs.join('\n')); await b.close();
