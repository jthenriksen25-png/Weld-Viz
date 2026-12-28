// Between 2 faces across a small gap where one face is a big plate whose triangles have vertices only at its far corners
// (JT's axe114627: flange standing 1-1.8 mm off its own base plate, wall leaning 8 deg). Run: node test/gap-faces.mjs
import { faceFaceChain } from '../src/facepair.js';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const plate = [-60, -60, 4, 60, -60, 4, 60, 60, 4, -60, -60, 4, 60, 60, 4, -60, 60, 4]; // top z=4, corners 60 mm away
for (const [lean, z0] of [[0, 5.5], [8, 5.2], [-8, 5.8]]) {
  const s = Math.sin(lean * Math.PI / 180), c = Math.cos(lean * Math.PI / 180);
  const W = (x, h) => [x, -h * s, z0 + h * c]; // wall face y = 0 plane at the bottom, leaning about x
  const wall = [...W(-14, 0), ...W(14, 0), ...W(14, 25), ...W(-14, 0), ...W(14, 25), ...W(-14, 25)];
  const r = faceFaceChain(wall, plate, 0, { diag: 150, clickA: [0, -s * 10, z0 + 10 * c], clickB: [0, 10, 4] });
  ok(!r.error, `lean ${lean}: ${r.error}`); if (r.error) continue;
  ok(Math.abs(r.chain.length - 28) < 1, `lean ${lean}: length ${r.chain.length.toFixed(2)} (wall 28)`);
  ok(Math.abs(r.chain.pts[2] - 4) < 0.01, `lean ${lean}: root on the plate (z ${r.chain.pts[2]})`);
}
// gap over the tolerance is still refused
{ const wall = [-14, 0, 8, 14, 0, 8, 14, 0, 30, -14, 0, 8, 14, 0, 30, -14, 0, 30];
  const r = faceFaceChain(wall, plate, 0, { diag: 150 }); ok(!!r.error, '4 mm gap refused'); }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED (gap-faces)');
if (fails) process.exit(1);
