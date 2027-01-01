// Runs the OEM weld audit: node test/oem-weld/run.mjs [ids...]   (after npm run build; screenshots to $OUT, default /tmp/oem/)
import fs from 'fs';
import { open, load } from './lib.mjs';
import { CASES as C1 } from './cases.mjs';
import { CASES as C2 } from './cases-c2.mjs';
import { CASES as C3 } from './cases-c3.mjs';
import { CASES as C4 } from './cases-c4.mjs';
import { CASES as C5 } from './cases-c5.mjs';
import { CASES as C6 } from './cases-c6.mjs';
import { CASES as C7 } from './cases-c7.mjs';
import { CASES as C8 } from './cases-c8.mjs';
import { CASES as C9 } from './cases-c9.mjs';
const CASES = [...C1, ...C2, ...C3, ...C4, ...C5, ...C6, ...C7, ...C8, ...C9];
const OUT = process.env.OUT || '/tmp/oem/'; fs.mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2);
const dirs = ['testdata/oem', ...fs.readdirSync('testdata/oem').filter((d) => d.startsWith('cycle-')).map((d) => 'testdata/oem/' + d)];
const files = Object.fromEntries(dirs.flatMap((d) => fs.readdirSync(d).filter((f) => f.endsWith('.step')).map((f) => [f.slice(0, 2), d + '/' + f])));
const { b, pg, logs } = await open();
const results = []; let cur = null;
for (const cs of CASES) {
  if (only.length && !only.some((o) => cs.id.startsWith(o))) continue;
  if (cur !== cs.f) { await load(pg, files[cs.f]); cur = cs.f; await pg.evaluate(() => { const S = __weld.S; Object.assign(S.settings, { colorMode: 'uniform', uniformColor: '#8fa7c2', opacity: 0.35, bg: '#0e141d', edgeColor: '#7f9cc0' }); __weld.core.applyAppearance(); }); }
  await pg.evaluate(() => document.querySelectorAll('.toast, #toast, .toasts > *').forEach((e) => e.remove()));
  await pg.evaluate(() => __T.clear());
  logs.length = 0;
  const keys = await pg.evaluate((s) => eval(s), cs.sel);
  const keyLen = await pg.evaluate((k) => k.reduce((a, x) => a + __weld.S.chainsByKey.get(x).length, 0), keys);
  await pg.evaluate(([t, k, p, o]) => __T.start(t, k, p, o), [cs.type, keys, cs.params || {}, cs.opts || {}]);
  const notes = [];
  const clickAt = async (p, dir, dist) => { await pg.evaluate(([p, d, r]) => __T.look(p, d, r || 250), [p, dir, dist]); await pg.waitForTimeout(150); const [x, y] = await pg.evaluate((p) => __T.screen(p), p); await pg.mouse.move(x, y); await pg.waitForTimeout(60); await pg.mouse.click(x, y); await pg.waitForTimeout(250); };
  if (cs.face) {
    await pg.evaluate(() => { __weld.S.facePick = { step: 1 }; });
    for (const [, p, d, r] of cs.face) await clickAt(p, d, r);
    const st = await pg.evaluate(() => ({ fp: !!__weld.S.facePick, keys: __weld.S.editing.weld.chainKeys.slice(), type: __weld.S.editing.weld.type }));
    if (!st.keys.length) notes.push('face pair made no weld line');
    if (st.type !== cs.type) notes.push('weld type switched to ' + st.type);
  }
  if (cs.plane) { await pg.evaluate((k) => { __weld.S.pickPlane = { k }; }, cs.plane.k); await clickAt(cs.plane.p, cs.plane.dir); const pl = await pg.evaluate(() => { const p = __weld.S.editing.weld.params; return !!(p.startPlane || p.endPlane); }); if (!pl) notes.push('flat face not accepted'); }
  const r = await pg.evaluate(() => __T.build());
  const toasts = await pg.evaluate(() => [...document.querySelectorAll('.toast, #toast, .toasts > *')].map((e) => e.textContent).filter(Boolean));
  r.id = cs.id; r.what = cs.what; r.keyLen = +keyLen.toFixed(1); r.toasts = toasts; r.logs = [...logs]; r.notes = notes;
  // judge
  const e = cs.exp || {}, fails = [];
  if (e.err) { if (!(r.err && r.err.length) && r.mesh) fails.push('expected an error/refusal, got a bead'); else if (e.errRe && !new RegExp(e.errRe, 'i').test((r.err || []).join(' ') + ' ' + (r.toasts || []).join(' '))) fails.push(`refusal "${(r.err || []).join(' | ')}" does not say /${e.errRe}/`); }
  else {
    if (r.err && r.err.length) fails.push('error: ' + r.err.join(' | '));
    if (!r.mesh) fails.push('no bead');
    else {
      if (r.nan) fails.push('NaN vertices ' + r.nan);
      if (r.spikeLegs > 2.5) fails.push(`spike ${r.spikeMax} mm (${r.spikeLegs} legs) from the weld line`);
      if (r.deepInMetalPct > 2) fails.push(`${r.deepInMetalPct}% of bead deep inside metal`);
      if (r.openOffMetal) fails.push(`bead has ${r.openOffMetal} open edges away from the metal (visible hole)`);
      if (r.gapBad && r.type !== 'groove' && r.type !== 'plug') fails.push(`bead does not reach the mating part across the gap at ${r.gapBad}/${r.gapPts} root points (max ${r.gapMax} mm)`);
      if (r.nonManifold) fails.push(`${r.nonManifold} non-manifold edges`);
      if (e.pieces != null) { const [lo, hi] = Array.isArray(e.pieces) ? e.pieces : [e.pieces, e.pieces]; if (r.pieces < lo || r.pieces > hi) fails.push(`pieces ${r.pieces}, expected ${lo === hi ? lo : lo + '-' + hi}`); }
      if (e.info && !new RegExp(e.info).test((r.info || '') + ' ' + (r.line || ''))) fails.push(`info line "${r.line || r.info || ''}" does not mention /${e.info}/`);
      if (e.bbHi && r.bb && r.bb[1][e.bbHi[0]] < e.bbHi[1]) fails.push(`bead reaches ${'xyz'[e.bbHi[0]]}=${r.bb[1][e.bbHi[0]].toFixed(2)}, expected >= ${e.bbHi[1]}`);
      if (e.gap && !(r.gap >= e.gap)) fails.push(`no root gap note (gap ${r.gap || 0}, expected >= ${e.gap})`);
      if (e.thin && !r.thin) fails.push('no over-welded thin stock note');
      if (e.mid && r.bb) { const [ax, v, tol] = e.mid, m = (r.bb[0][ax] + r.bb[1][ax]) / 2; if (Math.abs(m - v) > tol) fails.push(`bead centre ${'xyz'[ax]}=${m.toFixed(2)}, expected ${v} +-${tol}`); }
      if (e.zmin != null && r.bb && r.bb[0][2] > e.zmin) fails.push(`bead bottom z=${r.bb[0][2].toFixed(2)}, expected to reach z<=${e.zmin} (fill)`);
      if (e.access !== undefined && (r.access || false) !== e.access) fails.push(`torch access note ${JSON.stringify(r.access || false)}, expected ${JSON.stringify(e.access)}`);
      const el = e.len === 'keys' ? keyLen : e.len; if (el != null && r.len != null && Math.abs(r.len - el) > (e.lenTol || 0.03) * el + 0.5) fails.push(`length ${r.len}, expected ${el.toFixed(1)}`);
    }
  }
  if (e.nParts != null) { const np = await pg.evaluate(() => __weld.S.parts.length); if (np !== e.nParts) fails.push(`model loaded as ${np} parts, expected ${e.nParts}`); }
  if (r.logs.length) fails.push('console: ' + r.logs.join(' | ').slice(0, 200));
  fails.push(...notes);
  r.pass = !fails.length; r.fails = fails;
  // screenshot looking at the bead
  if (r.bb) { const c = process.env.AT ? process.env.AT.split(',').map(Number) : r.bb[0].map((v, i) => (v + r.bb[1][i]) / 2), sz = Math.max(...r.bb[1].map((v, i) => v - r.bb[0][i]), 30);
    await pg.evaluate(([c, d, v]) => __T.look(c, v, d), [c, sz * (+process.env.ZOOM || 1.3) + 40, process.env.VIEW ? process.env.VIEW.split(',').map(Number) : cs.view || [0.55, -0.6, 0.58]]); await pg.waitForTimeout(200); await pg.screenshot({ path: OUT + cs.id + '.png' });
    if (process.env.CLOSE) { const vs = [[0.2, -0.9, 0.4], [-0.6, 0.3, 0.75], [0.7, 0.7, -0.2], [0, 0, 1]]; for (let i = 0; i < vs.length; i++) { await pg.evaluate(([c, d, v]) => __T.look(c, v, d), [c, sz * (+process.env.CLOSE) + 15, vs[i]]); await pg.waitForTimeout(150); await pg.screenshot({ path: OUT + cs.id + '_c' + i + '.png', clip: { x: 250, y: 80, width: 900, height: 740 } }); } } }
  if (process.env.SECTION) { const [ax, v] = process.env.SECTION.split(',').map(Number); r.section = await pg.evaluate(([a, v]) => __T.section(a, v), [ax, v]); }
  results.push(r);
  console.log((r.pass ? 'PASS ' : 'FAIL ') + cs.id + ' ' + cs.what + (r.pass ? '' : '\n      - ' + fails.join('\n      - ')) + `\n      [len ${r.len} pieces ${r.pieces} spike ${r.spikeLegs}L deep ${r.deepInMetalPct}% open ${r.openEdges}(off-metal ${r.openOffMetal}) gap ${r.gapBad}/${r.gapPts} ${r.ms}ms keys ${r.keys}]`);
}
fs.writeFileSync(OUT + 'results.json', JSON.stringify(results, null, 1));
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`);
await b.close();
