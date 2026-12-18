// Sheet-metal bend test: weld end picked on a flat beyond a bend radius must extend straight to it (84 mm = 76 + 8).
// Run from the project root after npm run build: node test/bend-extend.mjs  (needs playwright; screenshots to $OUT)
import * as THREE from 'three';
import { createRequire } from 'module';
const require = createRequire('/opt/node-tools/node_modules/');
const { chromium } = require('playwright');
const OUT = (process.env.OUT || '/tmp/') ;
// bent sheet: flat base (top y=6) bending up through R8 inner into a wall at x=104..110
const al = 75 * Math.PI / 180, C = [96, 14], d = [Math.cos(al), Math.sin(al)];
const arcP = (R) => [C[0] + R * Math.sin(al), C[1] - R * Math.cos(al)];
const Eo = arcP(14), Ei = arcP(8);
const sh = new THREE.Shape();
sh.moveTo(0, 0); sh.lineTo(96, 0); sh.absarc(C[0], C[1], 14, -Math.PI / 2, al - Math.PI / 2, false);
sh.lineTo(Eo[0] + 70 * d[0], Eo[1] + 70 * d[1]); sh.lineTo(Ei[0] + 70 * d[0], Ei[1] + 70 * d[1]); sh.lineTo(Ei[0], Ei[1]);
sh.absarc(C[0], C[1], 8, al - Math.PI / 2, -Math.PI / 2, true); sh.lineTo(0, 6); sh.closePath();
const D = 120;
const g = new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false, curveSegments: 16 });
const curves = sh.curves;
const pos = g.attributes.position.array, nT = pos.length / 9, f = new Int32Array(nT);
for (let t = 0; t < nT; t++) {
  const o = 9 * t, zs = [pos[o + 2], pos[o + 5], pos[o + 8]];
  if (zs.every((z) => Math.abs(z) < 1e-4)) { f[t] = 0; continue; }
  if (zs.every((z) => Math.abs(z - D) < 1e-4)) { f[t] = 1; continue; }
  const cx = (pos[o] + pos[o + 3] + pos[o + 6]) / 3, cy = (pos[o + 1] + pos[o + 4] + pos[o + 7]) / 3;
  let best = 1e9, bi = 0;
  curves.forEach((cv, k) => {
    let d;
    if (cv.isLineCurve) { const ax = cv.v1.x, ay = cv.v1.y, bx = cv.v2.x - ax, by = cv.v2.y - ay, l2 = bx * bx + by * by; const u = Math.max(0, Math.min(1, ((cx - ax) * bx + (cy - ay) * by) / l2)); d = Math.hypot(cx - ax - u * bx, cy - ay - u * by); }
    else d = Math.abs(Math.hypot(cx - cv.aX, cy - cv.aY) - cv.xRadius);
    if (d < best) { best = d; bi = k; }
  });
  f[t] = 2 + bi;
}
g.computeVertexNormals();
const sheet = { name: 'Bent sheet', color: '#9aa3ad', positions: Array.from(g.attributes.position.array), normals: Array.from(g.attributes.normal.array), index: null, faceIds: Array.from(f), scale: 1 };
const gb = new THREE.BoxGeometry(76, 40, 8); const bi = gb.index.count / 3, fid = new Int32Array(bi);
for (const gr of gb.groups) for (let t = gr.start / 3; t < (gr.start + gr.count) / 3; t++) fid[t] = gr.materialIndex;
gb.translate(20 + 38, 6 + 20, 60);
const gus = { name: 'Gusset', color: '#c8553d', positions: Array.from(gb.attributes.position.array), normals: Array.from(gb.attributes.normal.array), index: Array.from(gb.index.array), faceIds: Array.from(fid), scale: 1 };
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const pg = await b.newPage({ viewport: { width: 1500, height: 950 } });
const logs = []; pg.on('pageerror', (e) => logs.push('PAGEERROR ' + e)); pg.on('console', (m) => m.type() === 'error' && logs.push('ERR ' + m.text()));
await pg.goto('file://' + process.cwd() + '/dist/weld-visualizer.html');
await pg.evaluate(async ([a, c]) => {
  const fix = (d) => ({ ...d, positions: new Float32Array(d.positions), normals: new Float32Array(d.normals), index: d.index ? new Uint32Array(d.index) : null, faceIds: new Int32Array(d.faceIds) });
  await __weld.core.installModel({ defs: [fix(a), fix(c)], tree: null }, 'bend test');
}, [sheet, gus]);
await pg.waitForFunction("document.querySelector('#overlay').hidden===true", null, { timeout: 60000 });
await pg.waitForTimeout(500);
const scr = (p) => pg.evaluate((p) => { const c = __weld.core; const v = c.camera.position.clone().set(p[0], p[1], p[2]).project(c.camera); const r = document.querySelector('#gl').getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }, p);
const click3 = async (p) => { const [x, y] = await scr(p); await pg.mouse.move(x, y); await pg.waitForTimeout(80); await pg.mouse.click(x, y); await pg.waitForTimeout(350); };
const cam = async (p, t) => { await pg.evaluate(([p, t]) => { const c = __weld.core; c.camera.position.set(...p); c.controls.target.set(...t); c.controls.update(); }, [p, t]); await pg.waitForTimeout(300); };
await cam([20, 90, 200], [80, 20, 60]);
await pg.click('text=+ Add weld'); await pg.waitForTimeout(300);
// gusset bottom edge on the +z side (z=64, y=6) running along x
await click3([60, 6, 64]);
const info = () => pg.evaluate(() => { const w = __weld.S.editing.weld; return JSON.stringify({ rev: w.reverse, len: w.stats && w.stats.totalLen, err: w.errors, keys: w.chainKeys }); });
console.log('picked', await info());
await pg.screenshot({ path: OUT + 'b0.png' });
await pg.click('summary:has-text("Start / stop")'); await pg.waitForTimeout(200);
await pg.locator('button:has-text("Flat face")').nth(1).click(); await pg.waitForTimeout(200);
await cam([20, 90, 200], [80, 20, 60]);
await click3([Ei[0] + 30 * d[0], Ei[1] + 30 * d[1], 90]);   // wall inner flat face (x=104), above the bend
console.log('after end plane', await info(), await pg.evaluate(() => JSON.stringify(__weld.S.editing.weld.stats)));
const chk = await pg.evaluate(() => { const w = __weld.S.editing.weld, pl = w.params.endPlane, g = w.mesh.geometry.attributes.position.array;
  const N = pl.n, P0 = pl.p0; let mx = -1e9, mn = 1e9; const ds = [];
  for (let i = 0; i < g.length; i += 3) ds.push((g[i] - P0[0]) * N[0] + (g[i + 1] - P0[1]) * N[1] + (g[i + 2] - P0[2]) * N[2]);
  return { n: N.map((v) => +v.toFixed(3)), dmax: Math.max(...ds), dmin: Math.min(...ds), nearPlane: ds.filter((x) => Math.abs(Math.abs(x)) < 0.05).length, len: w.stats.totalLen, err: w.errors, fb: w.stats.fallbacks }; });
console.log('plane check', JSON.stringify(chk));
console.log(logs.join('\n') || 'no errors');
await b.close();
