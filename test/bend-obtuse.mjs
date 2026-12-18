// Sheet-metal bend test: weld end picked on a flat beyond a bend radius must extend straight to it (84 mm = 76 + 8).
// Run from the project root after npm run build: node test/bend-extend.mjs  (needs playwright; screenshots to $OUT)
import * as THREE from 'three';
import { createRequire } from 'module';
const require = createRequire('/opt/node-tools/node_modules/');
const { chromium } = require('playwright');
const OUT = (process.env.OUT || '/tmp/') ;
// bent sheet: flat base (top y=6) bending up through R8 inner into a wall at x=104..110
const PHI = (+process.env.PHI || 75) * Math.PI / 180, T0 = -Math.PI / 2, T1 = T0 + PHI, dir = [Math.cos(PHI), Math.sin(PHI)], nrm = [-Math.sin(PHI), Math.cos(PHI)];
const E = [96 + 8 * Math.cos(T1), 14 + 8 * Math.sin(T1)], O = [96 + 14 * Math.cos(T1), 14 + 14 * Math.sin(T1)];
const sh = new THREE.Shape();
sh.moveTo(0, 0); sh.lineTo(96, 0); sh.absarc(96, 14, 14, T0, T1, false); sh.lineTo(O[0] + 80 * dir[0], O[1] + 80 * dir[1]); sh.lineTo(E[0] + 80 * dir[0], E[1] + 80 * dir[1]); sh.lineTo(E[0], E[1]);
sh.absarc(96, 14, 8, T1, T0, true); sh.lineTo(0, 6); sh.closePath();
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
// tapered gusset, 8 thick, tall at the wall, corner rounded to follow the R8 inside bend
const gs = new THREE.Shape();
gs.moveTo(20, 6); gs.lineTo(96, 6); gs.absarc(96, 14, 8, T0, T1, false); gs.lineTo(E[0] + 40 * dir[0], E[1] + 40 * dir[1]); gs.lineTo(20, 6); 
const gg = new THREE.ExtrudeGeometry(gs, { depth: 8, bevelEnabled: false, curveSegments: 16 });
{ const pos = gg.attributes.position.array, nT = pos.length / 9, f2 = new Int32Array(nT), cv = gs.curves;
  for (let t = 0; t < nT; t++) { const o = 9 * t, zs = [pos[o + 2], pos[o + 5], pos[o + 8]];
    if (zs.every((z) => Math.abs(z) < 1e-4)) { f2[t] = 0; continue; } if (zs.every((z) => Math.abs(z - 8) < 1e-4)) { f2[t] = 1; continue; }
    const cx = (pos[o] + pos[o + 3] + pos[o + 6]) / 3, cy = (pos[o + 1] + pos[o + 4] + pos[o + 7]) / 3; let best = 1e9, bi = 0;
    cv.forEach((c, k) => { let d; if (c.isLineCurve) { const ax = c.v1.x, ay = c.v1.y, bx = c.v2.x - ax, by = c.v2.y - ay, l2 = bx * bx + by * by; const u = Math.max(0, Math.min(1, ((cx - ax) * bx + (cy - ay) * by) / l2)); d = Math.hypot(cx - ax - u * bx, cy - ay - u * by); } else d = Math.abs(Math.hypot(cx - c.aX, cy - c.aY) - c.xRadius); if (d < best) { best = d; bi = k; } });
    f2[t] = 2 + bi; }
  gg.translate(0, 0, 56); gg.computeVertexNormals(); globalThis.__gus = { name: 'Gusset', color: '#c8553d', positions: Array.from(gg.attributes.position.array), normals: Array.from(gg.attributes.normal.array), index: null, faceIds: Array.from(f2), scale: 1 }; }
const gus = globalThis.__gus;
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
await click3([60, 6, 64.0]);
const info = () => pg.evaluate(() => { const w = __weld.S.editing.weld; return JSON.stringify({ rev: w.reverse, len: w.stats && w.stats.totalLen, err: w.errors, keys: w.chainKeys }); });
console.log('picked', await info());
await pg.screenshot({ path: OUT + 'b0.png' });
console.log('with tangent', await info());
await pg.click('summary:has-text("Start / stop")'); await pg.waitForTimeout(200);
await pg.locator('button:has-text("Flat face")').nth(1).click(); await pg.waitForTimeout(200);
await cam([20, 90, 200], [80, 20, 60]);
await click3([E[0] + 30 * dir[0] + 3 * nrm[0], E[1] + 30 * dir[1] + 3 * nrm[1], 90]);   // wall inner flat face (x=104), above the bend
console.log('after end plane', await info(), await pg.evaluate(() => JSON.stringify(__weld.S.editing.weld.stats)));
const chk = await pg.evaluate(() => { const w = __weld.S.editing.weld, g = w.mesh.geometry.attributes.position.array; let mx = -1e9, mxz = -1e9; for (let i = 0; i < g.length; i += 3) { mx = Math.max(mx, g[i]); }
  const pl = w.params.endPlane; return { maxX: mx, plane: pl && { n: pl.n.map((v) => +v.toFixed(3)), p0: pl.p0.map((v) => +v.toFixed(2)) }, len: w.stats.totalLen, err: w.errors, fb: w.stats.fallbacks, rev: w.reverse }; });
console.log('check', JSON.stringify(chk));
const ins = await pg.evaluate(([T0, T1, E, dir, nrm]) => { const w = __weld.S.editing.weld, g = w.mesh.geometry.attributes.position.array; let nIn = 0, deepest = 0, n = 0, maxXin = -1e9; const ex = [];
  for (let i = 0; i < g.length; i += 3) { n++; const x = g[i], y = g[i + 1], z = g[i + 2]; const dx = x - 96, dy = y - 14, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    let d = 0; if (a >= T0 && a <= T1 && r > 8 && r < 14) d = Math.min(r - 8, 14 - r);
    const px = x - E[0], py = y - E[1], along = px * dir[0] + py * dir[1], off = px * nrm[0] + py * nrm[1];
    if (along >= 0 && off < 0 && off > -6) d = Math.max(d, Math.min(-off, 6 + off));
    if (y < 6 && x < 96) d = Math.max(d, 6 - y);
    if (d > 0.05) { nIn++; deepest = Math.max(deepest, d); if (ex.length < 5) ex.push([x, y, z].map((v) => +v.toFixed(1))); } }
  return { n, nIn, deepest, ex }; }, [T0, T1, E, dir, nrm]);
console.log('inside material', JSON.stringify(ins));
const pc = await pg.evaluate(() => { const w = __weld.S.editing.weld, g = w.mesh.geometry.attributes.position.array, pl = w.params.endPlane; let mx = -1e9, on = 0;
  for (let i = 0; i < g.length; i += 3) { const d = (g[i] - pl.p0[0]) * pl.n[0] + (g[i + 1] - pl.p0[1]) * pl.n[1] + (g[i + 2] - pl.p0[2]) * pl.n[2]; const dd = -d; mx = Math.max(mx, dd); if (Math.abs(d) < 1e-3) on++; } return { beyond: mx, onPlane: on }; });
console.log('plane', JSON.stringify(pc));
await cam([88, 30, 110], [102, 10, 62]); await pg.screenshot({ path: OUT + 'o1.png' });
await cam([60, 14, -60], [100, 10, 62]); await pg.screenshot({ path: OUT + 'o2.png' });
await cam([70, 14, 140], [100, 8, 62]); await pg.screenshot({ path: OUT + 'o3.png' });
console.log(logs.join('\n') || 'no errors');
await b.close();
