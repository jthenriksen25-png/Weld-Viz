// Headless harness for the OEM weld audit: loads a STEP into the built app, selects edges by geometry, builds welds, measures them.
import fs from 'fs'; import { createRequire } from 'module';
const require = createRequire(process.env.PWMOD || '/opt/node-tools/node_modules/');
const { chromium } = require('playwright');
export async function open() {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const pg = await b.newPage({ viewport: { width: 1400, height: 900 } });
  const logs = []; pg.on('pageerror', (e) => logs.push('PAGEERROR ' + e)); pg.on('console', (m) => m.type() === 'error' && logs.push('ERR ' + m.text()));
  pg.on('dialog', (d) => { logs.push('DIALOG ' + d.message()); d.dismiss(); });
  await pg.goto('file://' + process.cwd() + '/dist/weld-visualizer.html');
  await pg.addScriptTag({ content: fs.readFileSync(new URL('./page.js', import.meta.url), 'utf8') });
  return { b, pg, logs };
}
export async function load(pg, file) {
  const b64 = fs.readFileSync(file).toString('base64');
  await pg.evaluate(async ([b64, name]) => { const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); await __weld.core.openModelFile(new File([bin], name)); }, [b64, file.split('/').pop()]);
  await pg.waitForFunction("document.querySelector('#overlay').hidden===true", null, { timeout: 120000 });
  return pg.evaluate(() => __weld.S.parts.map((p, i) => i + ':' + p.name + '(' + p.chains.length + 'e)'));
}
