// Sheet-metal bend test: weld end picked on a flat beyond a bend radius must extend straight to it (84 mm = 76 + 8).
// Run from the project root after npm run build: node test/bend-extend.mjs  (needs playwright; screenshots to $OUT)
import * as THREE from 'three';
import { createRequire } from 'module';
const require = createRequire(process.env.PWMOD || '/opt/node-tools/node_modules/');
const { chromium } = require('playwright');
const OUT = (process.env.OUT || '/tmp/') ;
// bent sheet: flat base (top y=6) bending up through R8 inner into a wall at x=104..110
const sh = new THREE.Shape();
sh.moveTo(0, 0); sh.lineTo(96, 0); sh.absarc(96, 14, 14, -Math.PI / 2, 0, false); sh.lineTo(110, 80); sh.lineTo(104, 80); sh.lineTo(104, 14);
sh.absarc(96, 14, 8, 0, -Math.PI / 2, true); sh.lineTo(0, 6); sh.closePath();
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
gs.moveTo(20, 6); gs.lineTo(96, 6); gs.absarc(96, 14, 8, -Math.PI / 2, 0, false); gs.lineTo(104, 46); gs.lineTo(20, 6); 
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
const cam2 = cam;
await cam([20, 90, 200], [80, 20, 60]);
await pg.click('text=+ Add weld'); await pg.waitForTimeout(300);
const info = () => pg.evaluate(() => { const w = __weld.S.editing.weld; return JSON.stringify({ rev: w.reverse, len: w.stats && w.stats.totalLen, err: w.errors, keys: w.chainKeys, fb: w.stats && w.stats.fallbacks }); });
// vertical gusset edge against the wall (x=104, z=64), above the rounded corner
await click3([104, 30, 64.0]);
console.log('picked', await info());
await pg.click('summary:has-text("Start / stop")'); await pg.waitForTimeout(200);
await pg.locator('button:has-text("Flat face")').nth(1).click(); await pg.waitForTimeout(200);
await click3([50, 6, 100]);   // base plate top face
console.log('after end plane', await info());
if (process.env.START_PLANE) {
  await pg.locator('button:has-text("Flat face")').first().click(); await pg.waitForTimeout(200);
  await click3([90, 39.4, 60]);   // gusset sloped top face
  console.log('after start plane', await info());
}
const dump = await pg.evaluate(() => { const w = __weld.S.editing.weld, g = w.mesh.geometry.attributes.position.array; const pts = []; for (let i = 0; i < g.length; i += 3) if (g[i + 1] < 15) pts.push([+g[i].toFixed(2), +g[i + 1].toFixed(2), +g[i + 2].toFixed(2)]); return pts; });
const arcY = (x) => (x < 96 ? 6 : x > 104 ? 14 : 14 - Math.sqrt(Math.max(0, 64 - (x - 96) ** 2)));
let below = 0, dep = 0; for (const [x, y] of dump) if (y < arcY(x) - 0.05 && x >= 96 && x <= 104) { below++; dep = Math.max(dep, Math.hypot(x - 96, y - 14) - 8); }
console.log("low pts", dump.length, "below arc (inside metal)", below, "max depth", dep.toFixed(3), 'min y', Math.min(...dump.map((p) => p[1])));
const byX = {}; for (const [x, y] of dump) { const k = Math.round(x); byX[k] = Math.min(byX[k] ?? 99, y); } console.log('min y by x', JSON.stringify(byX));
const views = { v1: [[96, 24, 130], [100, 14, 62]], v2: [[40, 40, 140], [100, 14, 62]],  top1: [[140, 75, 100], [104, 42, 62]], top2: [[70, 70, 110], [104, 42, 62]], bot1: [[130, 25, 100], [102, 10, 62]],  z1: [[96, 30, 200], [96, 30, 60]], t1: [[96, 160, 70], [96, 30, 62]],  w1: [[90, 60, 150], [102, 14, 62]], w2: [[150, 50, 90], [102, 14, 62]], w3: [[60, 40, 120], [102, 14, 62]] };
for (const k in views) { await cam(...views[k]); await pg.screenshot({ path: OUT + k + '.png' }); }
for (const k of ['v1','v2']) { await cam(...views[k]); await pg.screenshot({ path: OUT + k + '.png' }); }
// hide parts for a clean look at the bead
await pg.evaluate(() => { for (const p of __weld.S.parts) { p.visible = false; p.mesh.visible = false; } });
for (const k of ['z1','top1','top2','bot1','v1','v2']) { await cam(...views[k]); await pg.screenshot({ path: OUT + k + 'h.png' }); }
await cam(...views.w2); await pg.screenshot({ path: OUT + 'w2h.png' });
console.log(logs.join('\n') || 'no errors');
await b.close();
