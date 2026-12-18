import { chromium } from 'playwright';
import fs from 'fs';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true,
  args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
const logs = [];
page.on('console', m => { if (['error','warning'].includes(m.type())) logs.push(m.type()+': '+m.text()); });
page.on('pageerror', e => logs.push('PAGEERROR: '+e.message));
await page.goto('file:///home/claude/weldviz/dist/weld-visualizer.html');
await page.waitForTimeout(800);
await page.screenshot({ path: 'test/s0_welcome.png' });
// load the STEP via file input
const stepMode = process.argv[2] === 'step';
if (stepMode) await page.setInputFiles('#fileInput', 'testdata/test_asm.step');
else await page.click('text=Try demo assembly');
await page.waitForFunction(() => document.querySelector('#overlay').hidden === true, null, { timeout: 60000 });
await page.waitForTimeout(500);
if (stepMode) { await page.selectOption('select >> nth=0', 'Z').catch(()=>{}); }
console.log('parts', await page.evaluate(() => __weld.S.parts.length), 'chains', await page.evaluate(() => __weld.S.chainsByKey.size));
await page.screenshot({ path: 'test/s1_loaded.png' });
console.log(logs.join('\n') || 'no console errors');
await browser.close();
