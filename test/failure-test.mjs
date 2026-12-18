// Replica of JT's "Failure Test" (testdata/Failure Test.STEP is his SolidWorks weld body): bent bracket (wall face z=18.47,
// base top y=19.25, inner bend R10 about x), gusset on x<0 with a rounded corner leaving a gap above the bend, 15 mm fillet on the
// gusset/wall edge, start at the gusset top (y=121.98), end at the base-plate top. Target = JT's body: straight prism, bottom end cut by
// the R10 bend and the base plate. Prints violations and writes screenshots (parts hidden) of ours and JT's body to $OUT.
// Run after npm run build: OUT=/tmp/ node test/failure-test.mjs
import * as THREE from 'three';
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire(process.env.PWMOD || '/opt/node-tools/node_modules/');
const { chromium } = require('playwright');
const req2 = createRequire(import.meta.url);
const OUT = process.env.OUT || '/tmp/';
const W = 18.47, B = 19.25, RI = 10, T = 6, YC = B + RI, ZC = W + RI;   // bend centre (y,z)
// classify triangles of an extruded shape into faces by the shape curve they lie on (+ the two caps)
function defOf(name, color, shape, depth, place) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 24 });
  const pos = g.attributes.position.array, nT = pos.length / 9, f = new Int32Array(nT), cv = shape.curves;
  for (let t = 0; t < nT; t++) {
    const o = 9 * t, zs = [pos[o + 2], pos[o + 5], pos[o + 8]];
    if (zs.every((z) => Math.abs(z) < 1e-4)) { f[t] = 0; continue; }
    if (zs.every((z) => Math.abs(z - depth) < 1e-4)) { f[t] = 1; continue; }
    const cx = (pos[o] + pos[o + 3] + pos[o + 6]) / 3, cy = (pos[o + 1] + pos[o + 4] + pos[o + 7]) / 3;
    let best = 1e9, bi = 0;
    cv.forEach((c, k) => { let d; if (c.isLineCurve) { const ax = c.v1.x, ay = c.v1.y, bx = c.v2.x - ax, by = c.v2.y - ay, l2 = bx * bx + by * by; const u = Math.max(0, Math.min(1, ((cx - ax) * bx + (cy - ay) * by) / l2)); d = Math.hypot(cx - ax - u * bx, cy - ay - u * by); } else d = Math.abs(Math.hypot(cx - c.aX, cy - c.aY) - c.xRadius); if (d < best) { best = d; bi = k; } });
    f[t] = 2 + bi;
  }
  place(g); g.computeVertexNormals();
  return { name, color, positions: Array.from(g.attributes.position.array), normals: Array.from(g.attributes.normal.array), index: null, faceIds: Array.from(f), scale: 1 };
}
// shapes are drawn in (X = -z, Y = y), extruded along Z, then rotated about y by +90 deg: x = Z + x0, z = -X
const toWorld = (x0) => (g) => { g.rotateY(Math.PI / 2); g.translate(x0, 0, 0); };
const sh = new THREE.Shape();
// bracket section: wall (z from W-T to W) going up to y=160, bend, base (y from B-T to B) out to z=140
sh.moveTo(-(W - T), 160); sh.lineTo(-W, 160); sh.lineTo(-W, YC);
sh.absarc(-ZC, YC, RI, 0, -Math.PI / 2, true);          // inner R10: from (z=W,y=YC) to (z=ZC,y=B)
sh.lineTo(-140, B); sh.lineTo(-140, B - T); sh.lineTo(-ZC, B - T);
sh.absarc(-ZC, YC, RI + T, -Math.PI / 2, 0, false);     // outer R16
sh.lineTo(-(W - T), 160);
const sheet = defOf('Bracket', '#9aa3ad', sh, 120, toWorld(-60));
// gusset: x in [-6,0]; vertical edge on the wall from y=121.98 down to y=45, rounded corner R26 (gap above the bend), along the base, flat top
const GR = 26, gs = new THREE.Shape();
gs.moveTo(-W, 121.98); gs.lineTo(-W, B + GR); gs.absarc(-(W + GR), B + GR, GR, 0, -Math.PI / 2, true); gs.lineTo(-110, B); gs.lineTo(-(W + 12), 121.98); gs.lineTo(-W, 121.98);
const gus = defOf('Gusset', '#c8553d', gs, 6, toWorld(-6));
// JT's SolidWorks weld body for comparison
const occt = await req2('occt-import-js')();
const res = occt.ReadStepFile(new Uint8Array(fs.readFileSync('testdata/Failure Test.STEP')), { linearUnit: 'millimeter', linearDeflectionType: 'bounding_box_ratio', linearDeflection: 0.001, angularDeflection: 0.1 });
const jm = res.meshes[0];
const jt = { name: 'JT weld body', color: '#d2691e', positions: Array.from(jm.attributes.position.array), normals: Array.from(jm.attributes.normal ? jm.attributes.normal.array : jm.attributes.position.array), index: Array.from(jm.index.array), faceIds: Array.from(new Int32Array(jm.index.array.length / 3)), scale: 1 };

const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const pg = await b.newPage({ viewport: { width: 1200, height: 900 } });
const logs = []; pg.on('pageerror', (e) => logs.push('PAGEERROR ' + e)); pg.on('console', (m) => m.type() === 'error' && logs.push('ERR ' + m.text()));
await pg.goto('file://' + process.cwd() + '/dist/weld-visualizer.html');
const fix = (d) => ({ ...d, positions: new Float32Array(d.positions), normals: new Float32Array(d.normals), index: d.index ? new Uint32Array(d.index) : null, faceIds: new Int32Array(d.faceIds) });
await pg.evaluate(async (defs) => { const fx = (d) => ({ ...d, positions: new Float32Array(d.positions), normals: new Float32Array(d.normals), index: d.index ? new Uint32Array(d.index) : null, faceIds: new Int32Array(d.faceIds) }); await __weld.core.installModel({ defs: defs.map(fx), tree: null }, 'failure test'); }, [sheet, gus]);
await pg.waitForFunction("document.querySelector('#overlay').hidden===true", null, { timeout: 60000 });
await pg.waitForTimeout(400);
const scr = (p) => pg.evaluate((p) => { const c = __weld.core; const v = c.camera.position.clone().set(p[0], p[1], p[2]).project(c.camera); const r = document.querySelector('#gl').getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }, p);
const click3 = async (p) => { const [x, y] = await scr(p); await pg.mouse.move(x, y); await pg.waitForTimeout(80); await pg.mouse.click(x, y); await pg.waitForTimeout(350); };
const cam = async (p, t) => { await pg.evaluate(([p, t]) => { const c = __weld.core; c.camera.position.set(...p); c.controls.target.set(...t); c.controls.update(); }, [p, t]); await pg.waitForTimeout(300); };
const info = () => pg.evaluate(() => { const w = __weld.S.editing.weld; return JSON.stringify({ rev: w.reverse, len: w.stats && w.stats.totalLen, err: w.errors, keys: w.chainKeys, fb: w.stats && w.stats.fallbacks }); });
await cam([120, 90, 140], [0, 60, 30]);
await pg.click('text=+ Add weld'); await pg.waitForTimeout(300);
await click3([0, 80, W]);
console.log('picked', await info());
await pg.evaluate(() => { const w = __weld.S.editing.weld; w.params.leg1 = 15; w.params.leg2 = 15; __weld.core.rebuildWeld(w); });
await pg.click('summary:has-text("Start / stop")'); await pg.waitForTimeout(200);
await pg.locator('button:has-text("Flat face")').nth(1).click(); await pg.waitForTimeout(200);
await cam([40, 150, 200], [20, B, 90]);
await click3([30, B, 90]);   // base plate top
console.log('after end plane', await info(), await pg.evaluate(() => JSON.stringify([__weld.S.editing.weld.params.startPlane, __weld.S.editing.weld.params.endPlane])));
await pg.screenshot({ path: OUT + 'ft_dbg.png' });
await pg.locator('button:has-text("Flat face")').first().click(); await pg.waitForTimeout(200);
await cam([60, 200, 60], [0, 120, 25]);
await click3([-3, 121.98, 24]);   // gusset flat top
console.log('after start plane', await info());
// checks: open edges, vertices inside the bend metal / below the base, lowest y per z band vs the R10 arc
const chk = await pg.evaluate(([W, B, YC, ZC, RI]) => {
  const w = __weld.S.editing.weld, g = w.mesh.geometry, p = g.attributes.position.array, ix = g.index.array;
  const key = (i) => [p[3 * i], p[3 * i + 1], p[3 * i + 2]].map((v) => v.toFixed(3)).join(',');
  const ec = new Map();
  for (let t = 0; t < ix.length; t += 3) for (let k = 0; k < 3; k++) { const a = key(ix[t + k]), b2 = key(ix[t + (k + 1) % 3]); if (a === b2) continue; const e = a < b2 ? a + '|' + b2 : b2 + '|' + a; ec.set(e, (ec.get(e) || 0) + 1); }
  let open = 0; for (const v of ec.values()) if (v === 1) open++;
  let inMetal = 0, deepest = 0, maxY = -1e9; const band = {};
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i], y = p[i + 1], z = p[i + 2]; maxY = Math.max(maxY, y);
    let d = 0;
    if (y < B - 0.05) d = B - y;
    else if (y < YC && z < ZC) { const r = Math.hypot(y - YC, z - ZC); if (r > RI + 0.05) d = r - RI; }
    if (z < W - 0.05) d = Math.max(d, W - z);
    if (d > 0.05) { inMetal++; deepest = Math.max(deepest, d); }
    if (y < 40) { const k = Math.round(z); band[k] = Math.min(band[k] ?? 1e9, +y.toFixed(2)); }
  }
  const want = {}; for (const k of Object.keys(band)) { const z = +k; want[k] = +(z >= ZC ? B : YC - Math.sqrt(Math.max(0, RI * RI - (z - ZC) ** 2))).toFixed(2); }
  return { tris: ix.length / 3, open, inMetal, deepest: +deepest.toFixed(2), maxY: +maxY.toFixed(2), lowestY: band, arcY: want };
}, [W, B, YC, ZC, RI]);
console.log('check', JSON.stringify(chk));
const views = { a: [[70, 10, 90], [5, 40, 28]], b: [[90, 60, 25], [5, 35, 25]], c: [[-60, 30, 110], [5, 40, 28]], d: [[60, 150, 80], [5, 110, 25]], e: [[-40, 140, 90], [5, 110, 25]] };
for (const k in views) { await cam(...views[k]); await pg.screenshot({ path: OUT + 'ft_' + k + '_parts.png' }); }
await pg.evaluate(() => { for (const p of __weld.S.parts) { p.visible = false; p.mesh.visible = false; } __weld.core.requestRender && __weld.core.requestRender(); });
for (const k in views) { await cam(...views[k]); await pg.screenshot({ path: OUT + 'ft_' + k + '_ours.png' }); }
// JT's body in the same views (same scene, our bead swapped for his)
await pg.evaluate((d) => { const w = __weld.S.editing.weld, m = w.mesh, G = m.geometry.constructor, A = m.geometry.attributes.position.constructor;
  const g = new G(); g.setAttribute('position', new A(new Float32Array(d.positions), 3)); g.setIndex(new A(new Uint32Array(d.index), 1)); g.computeVertexNormals();
  const jm = new m.constructor(g, m.material); m.parent.add(jm); m.visible = false; __weld.core.requestRender(); }, jt);
await pg.waitForTimeout(300);
for (const k in views) { await cam(...views[k]); await pg.screenshot({ path: OUT + 'ft_' + k + '_jt.png' }); }
console.log(logs.join('\n') || 'no errors');
await b.close();
