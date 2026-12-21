// Round wire (10 mm) tucked under the edge of a 4 mm tab, "Between 2 faces" = wire surface + tab bottom face.
// The flat face ends at (or before) the contact on the front side, so the bead must be a fillet up the tab's edge face
// (flareNormals edgeWall), not a leg lying on the tab's plane out in the air. Run: node test/wire-tab.mjs
import { faceFaceChain, flareNormals, sameCylinderFaces } from '../src/facepair.js';
const R = 5, YC = -5, N = 48;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
for (const ZC of [-3, 0, 2, 3.5]) {
  const P = (x, a) => [x, YC + R * Math.cos(a), ZC + R * Math.sin(a)], cyl = [];
  for (let i = 0; i < N; i++) { const a0 = 2 * Math.PI * i / N, a1 = 2 * Math.PI * (i + 1) / N; const p = [P(-20, a0), P(60, a0), P(60, a1), P(-20, a1)]; cyl.push(...p[0], ...p[2], ...p[1], ...p[0], ...p[3], ...p[2]); }
  const tab = [0, 0, 0, 35, 0, -30, 35, 0, 0, 0, 0, 0, 0, 0, -30, 35, 0, -30]; // tab bottom face y=0, front edge z=0
  const r = faceFaceChain(cyl, tab, 0, { diag: 200, clickA: [17, YC + R * Math.cos(0.6), ZC + R * Math.sin(0.6)], clickB: [17, 0, -1] });
  ok(!r.error, `ZC=${ZC} seam: ${r.error}`); if (r.error) continue;
  ok(Math.abs(r.chain.length - 35) < 0.1, `ZC=${ZC} length ${r.chain.length}`);
  const front = flareNormals(r.chain, 6, 6, false), back = flareNormals(r.chain, 6, 6, true);
  ok(front.edgeWall === (ZC >= 0), `ZC=${ZC} front edgeWall ${front.edgeWall}`);
  ok(!back.edgeWall, `ZC=${ZC} back side (under the tab) stays a flare-bevel`);
}
// a bar surface split into two half-cylinders by the CAD: picking one half takes the other one too (not the flat end cap)
{ const half = (a0, a1) => { const o = []; for (let i = 0; i < 12; i++) { const u = a0 + (a1 - a0) * i / 12, v = a0 + (a1 - a0) * (i + 1) / 12, P = (x, a) => [x, -5 + 5 * Math.cos(a), 5 * Math.sin(a)];
    o.push(...P(0, u), ...P(40, v), ...P(40, u), ...P(0, u), ...P(0, v), ...P(40, v)); } return o; };
  const cap = [0, 0, 0, 0, -10, 0, 0, -5, 5, 0, 0, 0, 0, -5, -5, 0, -10, 0, 0, -1, 1, 0, -2, 2, 0, -1, -1];
  const got = sameCylinderFaces(half(0, Math.PI), [half(Math.PI, 2 * Math.PI), cap]);
  ok(got.length === 1 && got[0].length === 12 * 18, 'split bar: other half found, end cap left out (' + got.length + ')'); }
// tab edge standing on the bar (T on a round bar), Between 2 faces = bar + tab side face: the bead's toe lies on the bar
{ const P = (x, a) => [x, -5 + 5 * Math.cos(a), -2 + 5 * Math.sin(a)], cyl = [];
  for (let i = 0; i < 48; i++) { const a0 = 2 * Math.PI * i / 48, a1 = 2 * Math.PI * (i + 1) / 48; const p = [P(-20, a0), P(60, a0), P(60, a1), P(-20, a1)]; cyl.push(...p[0], ...p[2], ...p[1], ...p[0], ...p[3], ...p[2]); }
  const side = [0, 0, 0, 35, 0, 0, 35, 20, 0, 0, 0, 0, 35, 20, 0, 0, 20, 0]; // tab side face z=0 (tab z -4..0 standing on the bar top y=0)
  const r = faceFaceChain(cyl, side, 0, { diag: 200, clickA: [17, -1, 2.5], clickB: [17, 8, 0] });
  ok(!r.error, 'T on bar seam: ' + r.error);
  if (!r.error) { const f = flareNormals(r.chain, 3, 3, false); ok(f.legA > 2 && f.legA < 6, 'T on bar: bar leg ' + f.legA.toFixed(2)); } }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED (wire-tab)');
if (fails) process.exit(1);
