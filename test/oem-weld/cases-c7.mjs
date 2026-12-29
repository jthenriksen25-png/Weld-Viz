// Stress cycle 7 (2026-12-29) cases, parts in testdata/oem/cycle-2026-12-29/ (8 of 10 with CAD-modeling defects).
// Expectations written BEFORE running (docs/oem-weld-issues.md, "Stress cycle 7"). Same pass rules as cases-c6.mjs, plus:
//   exp.bbHi = [axis, v]: the bead must reach at least v on that axis (reinforcing fillet toe, leg increased by the gap)
//   exp.info is matched against the full editor info line (r.line)
const G = (pi, cond, min = 0, max = 1e9) => `__weld.S.parts[${pi}].chains.filter(c=>{if(c.length<=${min}||c.length>=${max})return false;for(let i=0;i<2*c.n-1;i++){const a=i>>1,b=(i+1)>>1;const q=[0,1,2].map(j=>(c.pts[3*a+j]+c.pts[3*b+j])/2);if(!(${cond}))return false}return true}).map(c=>c.key)`;
// (G checks the points and the midpoint of every segment: a straight edge has only its two end points)
const GA = (cond, min = 0) => `__weld.S.parts.flatMap((p)=>p.chains.filter(c=>{if(c.length<=${min})return false;for(let i=0;i<2*c.n-1;i++){const a=i>>1,b=(i+1)>>1;const q=[0,1,2].map(j=>(c.pts[3*a+j]+c.pts[3*b+j])/2);if(!(${cond}))return false}return true}).map(c=>c.key))`;
const ALL = (...s) => `[${s.map((x) => '...' + x).join(',')}]`;
// 65: stud bottom loops (z 6.35, r 4.7625), rib bottom edges
const STUD = (pi, x) => G(pi, `Math.abs(q[2]-6.35)<0.01&&Math.abs(Math.hypot(q[0]-(${x}),q[1])-4.7625)<0.05`);
const RIB = (c) => G(4, `Math.abs(q[2]-6.35)<0.01&&(${c})`);
// 66: wall B turned -1 deg about y (local x = X cos1 + Z sin1); corner opening a = 3.42 + 1.5
const BX = (v) => `Math.abs(q[0]*0.9998477+q[2]*0.0174524-(${v}))<0.05`;
// 67: elbow turned 0.3 deg about z (local x, y)
const LX = 'q[0]*0.99998629+q[1]*0.00523596', LY = '-q[0]*0.00523596+q[1]*0.99998629';
const MA7 = G(0, `Math.abs((${LY})-(${LX}))<0.1&&Math.hypot(${LY},q[2])>29`);
const MB7 = G(1, `Math.abs((${LY})-(${LX}))<0.1&&Math.hypot(${LX},q[2]-0.8)>29`);
// 68: sunk bevelled stem: lines where the bevel / back face come out of the base top (body/body intersection lines)
const BEV = GA('Math.abs(q[2]-19.05)<0.02&&Math.abs(q[1]+2.85)<0.05', 20);
const BACK = GA('Math.abs(q[2]-19.05)<0.02&&Math.abs(q[1]+6.35)<0.05', 20);
// 69: tilted stem bottom edges (each side drawn as two near-collinear lines)
const STEM = (s) => G(1, `Math.abs(q[1]-(${s * 9.525}))<0.05&&q[2]<28.5`, 10);
// 70: bracket line on the base top, edges + where the (too thick) tabs come out of the slots
const BR = (s, c = 'true') => GA(`Math.abs(q[1]-(${s * 1.71}))<0.03&&Math.abs(q[2]-6.35)<0.02&&Math.abs(q[0])<80.1&&(${c})`);
// 73: HSS mitre loops (outer)
const M3A = G(0, 'Math.abs(q[1]-q[0])<0.1&&Math.max(Math.abs(q[1]),Math.abs(q[2]))>34');
const M3B = G(1, 'Math.abs(q[1]-q[0])<0.1&&Math.max(Math.abs(q[0]),Math.abs(q[2]))>34');
export const CASES = [
  // 65 studs (W-30) placed with translator rounding noise (F-62 new): 0.002 mm into / 0.003 mm above the plate; rib 0.004 mm in
  { id: '65a', f: '65', what: 'Stud A (0.002 mm into the plate) all around, fillet 3', sel: STUD(1, -50), type: 'fillet', params: { leg1: 3, leg2: 3 }, exp: { pieces: 1, len: 29.9, nParts: 5 } },
  { id: '65b', f: '65', what: 'Stud B (0.003 mm above the plate) all around, fillet 3', sel: STUD(2, 0), type: 'fillet', params: { leg1: 3, leg2: 3 }, exp: { pieces: 1, len: 29.9 } },
  { id: '65c', f: '65', what: 'Stud C (exact) 3 spaced tacks', sel: STUD(3, 50), type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 3 } },
  { id: '65d', f: '65', what: 'Stud A 4 spaced tacks', sel: STUD(1, -50), type: 'tack', params: { placement: 'spaced', count: 4 }, exp: { pieces: 4 } },
  { id: '65e', f: '65', what: 'Rib (0.004 mm into the plate) one side, fillet 5', sel: RIB('Math.abs(q[1]-40)<0.01'), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 160 } },
  { id: '65f', f: '65', what: 'Rib both sides, stitch 25 @ 60', sel: RIB('Math.abs(q[1]-40)<0.01||Math.abs(q[1]-50)<0.01'), type: 'stitch', params: { leg1: 5, leg2: 5, stitchLen: 25, pitch: 60 }, exp: { pieces: [5, 7] } },
  { id: '65g', f: '65', what: 'Rib all around, fillet 5', sel: RIB('true'), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 340 } },
  // 66 open relieved corner (W-25, 13d type), wall B sprung 1 deg, wall A split in two bodies (F-58)
  { id: '66a', f: '66', what: 'Open corner: click the two outer corner edges, fillet 4 (fill the corner)', sel: ALL(G(1, 'Math.abs(q[0]-4.92)<0.05&&Math.abs(q[1])<0.05'), G(3, `${BX(0)}&&Math.abs(q[1]-4.92)<0.05`)), type: 'fillet', params: { leg1: 4, leg2: 4 }, exp: { pieces: 1, len: 120, lenTol: 0.1 } },
  { id: '66b', f: '66', what: 'Open corner via Between 2 faces (wall A end + wall B end), groove', sel: `[]`, type: 'groove', face: [[1, [4.92, 1.7, 60], [-1, -0.4, 0.2]], [3, [0.663, 4.92, 60.02], [-0.4, -1, 0.2]]], exp: { pieces: 1, len: 120, lenTol: 0.1 } },
  { id: '66c', f: '66', what: 'Open corner via Between 2 faces, 3 spaced tacks', sel: `[]`, type: 'tack', params: { placement: 'spaced', count: 3 }, face: [[1, [4.92, 1.7, 60], [-1, -0.4, 0.2]], [3, [0.663, 4.92, 60.02], [-0.4, -1, 0.2]]], exp: { pieces: 3 } },
  { id: '66d', f: '66', what: 'Inside corner: wall A end edge to wall B (gap 1.5 -> 3.6 mm), fillet 5', sel: G(1, 'Math.abs(q[0]-4.92)<0.05&&Math.abs(q[1]-3.42)<0.05'), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 120, lenTol: 0.1, gap: 1.4 } },
  { id: '66e', f: '66', what: 'Wall A (two bodies) outer bottom edge to the floor, fillet 4, one bead', sel: GA('Math.abs(q[1])<0.02&&Math.abs(q[2])<0.02&&q[0]>4'), type: 'fillet', params: { leg1: 4, leg2: 4 }, exp: { pieces: 1, len: 195.1 } },
  { id: '66f', f: '66', what: 'Wall B (sprung) outer bottom edge to the floor, fillet 4', sel: G(3, `${BX(0)}&&Math.abs(q[2])<0.05&&q[1]>4`), type: 'fillet', params: { leg1: 4, leg2: 4 }, exp: { pieces: 1, len: 195.1 } },
  // 67 2in pipe mitre (W-24), pipe B 0.8 mm high (F-61 on pipe), elbow 0.3 deg off grid (F-36)
  { id: '67a', f: '67', what: 'Mitre seam all round (pipe A outer loop), groove cap', sel: MA7, type: 'groove', exp: { pieces: 1, len: 230.4, lenTol: 0.05 } },
  { id: '67b', f: '67', what: 'Mitre seam, 4 spaced tacks', sel: MA7, type: 'tack', params: { placement: 'spaced', count: 4 }, exp: { pieces: 4 } },
  { id: '67c', f: '67', what: 'Mitre seam, groove stitched 25 @ 60', sel: MA7, type: 'groove', params: { stitch: true, stitchLen: 25, pitch: 60 }, exp: { pieces: [3, 4] } },
  { id: '67d', f: '67', what: 'Both mitre loops (A + high B) -> one cap', sel: ALL(MA7, MB7), type: 'groove', exp: { pieces: 1 } },
  // 68 bevelled T (CJP + reinforcing fillet, W-23), stem sunk 0.5 mm into the base (F-03): weld lines are intersection lines
  { id: '68a', f: '68', what: 'Bevel side (intersection line), groove: bevel filled flush + crown', sel: BEV, type: 'groove', exp: { pieces: 1, len: 200, bbHi: [2, 27.5] } },
  { id: '68b', f: '68', what: 'Bevel side, groove + 6 mm reinforcing fillet', sel: BEV, type: 'groove', params: { reinforce: 6 }, exp: { pieces: 1, len: 200, bbHi: [1, 12], info: 'reinforc' } },
  { id: '68c', f: '68', what: 'Back (square) side intersection line, fillet 6', sel: BACK, type: 'fillet', exp: { pieces: 1, len: 200 } },
  { id: '68d', f: '68', what: 'Bevel side, 3 spaced tacks (groove)', sel: BEV, type: 'groove', params: { stitch: true, stitchLen: 15, pitch: 90 }, exp: { pieces: [2, 3] } },
  { id: '68e', f: '68', what: 'Back side stitch 40 @ 100', sel: BACK, type: 'stitch', params: { stitchLen: 40, pitch: 100 }, exp: { pieces: [2, 3] } },
  // 69 tapered root gap 0 -> 3 mm (W-13), 12 mm multi-pass fillet (W-35), stem bottom as two near-collinear lines (F-57)
  { id: '69a', f: '69', what: '12 mm fillet over the tapered gap (multi-pass note)', sel: STEM(1), type: 'fillet', params: { leg1: 12, leg2: 12 }, exp: { pieces: 1, len: 200, info: 'pass' } },
  { id: '69b', f: '69', what: '8 mm fillet, leg increased by the gap (AWS D1.1 option)', sel: STEM(1), type: 'fillet', params: { leg1: 8, leg2: 8, gapAdd: true }, exp: { pieces: 1, len: 200, bbHi: [1, 19.5], info: 'increased' } },
  { id: '69c', f: '69', what: '8 mm fillet, no option: AWS note only', sel: STEM(1), type: 'fillet', params: { leg1: 8, leg2: 8 }, exp: { pieces: 1, len: 200, gap: 2.5, info: 'AWS D1.1' } },
  { id: '69d', f: '69', what: 'Other side stitch 50 @ 100', sel: STEM(-1), type: 'stitch', params: { leg1: 8, leg2: 8, stitchLen: 50, pitch: 100 }, exp: { pieces: [2, 3] } },
  { id: '69e', f: '69', what: 'Other side 3 spaced tacks', sel: STEM(-1), type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 3 } },
  // 70 tabs 0.21 mm into slots cut for 3.0 mm (F-63 new)
  { id: '70a', f: '70', what: 'Bracket to base, +y side over the whole length (edges + tab lines), fillet 5', sel: BR(1), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 160, nParts: 2 } },
  { id: '70b', f: '70', what: 'Bracket -y side stitch 30 @ 70', sel: BR(-1), type: 'stitch', params: { leg1: 5, leg2: 5, stitchLen: 30, pitch: 70 }, exp: { pieces: [2, 3] } },
  { id: '70c', f: '70', what: 'Tab 1 (+y line where the tab leaves the slot) 2 spaced tacks', sel: BR(1, 'q[0]>-70.1&&q[0]<-29.9'), type: 'tack', params: { placement: 'spaced', count: 2 }, exp: { pieces: 2 } },
  { id: '70d', f: '70', what: 'Tab 2 -y line only, fillet 4', sel: BR(-1, 'q[0]>29.9&&q[0]<70.1'), type: 'fillet', params: { leg1: 4, leg2: 4 }, exp: { pieces: 1, len: 40 } },
  { id: '70e', f: '70', what: 'Plug the slot (tab fills it): clear refusal', sel: G(0, 'Math.abs(q[2]-6.35)<0.01&&Math.abs(q[0]+50)<20.1&&Math.abs(q[1])<1.51'), type: 'plug', exp: { err: true } },
  // 71 7ga angle with non-concentric bend radii (F-64 new), flare on the outer bend, gusset inside
  { id: '71a', f: '71', what: 'Flare-bevel: outer bend radius + base top (Between 2 faces), fillet 6', sel: `[]`, type: 'fillet', params: { leg1: 6, leg2: 6 }, face: [[1, [0, 2.96, 12.96], [0.2, -1, 0.15]], [0, [0, -30, 10], [0.2, -0.6, 0.8]]], exp: { pieces: 1, len: 200 } },
  { id: '71b', f: '71', what: 'Angle foot toe edge to base, fillet 5', sel: G(1, 'Math.abs(q[1]-80)<0.02&&Math.abs(q[2]-10)<0.02'), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 200 } },
  { id: '71c', f: '71', what: 'Gusset bottom edges on the foot, both sides, fillet 6', sel: G(2, 'Math.abs(q[2]-14.55)<0.02&&q[1]>14.9&&Math.abs(q[0])>4.9'), type: 'fillet', exp: { pieces: 2, len: 110 } },
  { id: '71d', f: '71', what: 'Gusset back edges on the wall, both sides, fillet 6', sel: G(2, 'Math.abs(q[1]-4.55)<0.02&&q[2]>34.9&&Math.abs(q[0])>4.9'), type: 'fillet', exp: { pieces: 2, len: 190 } },
  { id: '71e', f: '71', what: 'Flare-bevel, 3 spaced tacks', sel: `[]`, type: 'tack', params: { placement: 'spaced', count: 3 }, face: [[1, [0, 2.96, 12.96], [0.2, -1, 0.15]], [0, [0, -30, 10], [0.2, -0.6, 0.8]]], exp: { pieces: 3 } },
  // 72 lifting lug, field weld (W-32), 12 mm multi-pass (W-35), DXF polyline profile (F-55), bottom 0.1 mm step (F-47)
  { id: '72a', f: '72', what: 'Lug all around, fillet 10, field weld', sel: G(1, 'q[2]<19.2&&(Math.abs(q[1])>9.5||Math.abs(q[0])>74.9)'), type: 'fillet', params: { leg1: 10, leg2: 10, field: true }, exp: { pieces: 1, len: 338.3, info: 'field' } },
  { id: '72b', f: '72', what: 'Lug +y side (two pieces, 0.1 mm step), fillet 10, field weld', sel: G(1, 'q[2]<19.2&&Math.abs(q[1]-9.525)<0.05'), type: 'fillet', params: { leg1: 10, leg2: 10, field: true }, exp: { pieces: 1, len: 150, info: 'field' } },
  { id: '72c', f: '72', what: 'Lug both long sides, fillet 12 (multi-pass note)', sel: G(1, 'q[2]<19.2&&Math.abs(Math.abs(q[1])-9.525)<0.05'), type: 'fillet', params: { leg1: 12, leg2: 12 }, exp: { pieces: 2, len: 300, info: 'pass' } },
  { id: '72d', f: '72', what: 'Lug +y side, 4 spaced tacks', sel: G(1, 'q[2]<19.2&&Math.abs(q[1]-9.525)<0.05'), type: 'tack', params: { placement: 'spaced', count: 4 }, exp: { pieces: 4 } },
  { id: '72e', f: '72', what: 'Lug +y side, fillet 10, 25 mm offsets both ends', sel: G(1, 'q[2]<19.2&&Math.abs(q[1]-9.525)<0.05'), type: 'fillet', params: { leg1: 10, leg2: 10, startOff: 25, endOff: 25 }, exp: { pieces: 1, len: 100 } },
  // 73 3in HSS mitre, exact (W-24): tacks on a mitre (62b type)
  { id: '73a', f: '73', what: 'HSS mitre loop, groove cap all round', sel: M3A, type: 'groove', exp: { pieces: 1, len: 348.7, lenTol: 0.05 } },
  { id: '73b', f: '73', what: 'HSS mitre, groove stitched 20 @ 85', sel: M3A, type: 'groove', params: { stitch: true, stitchLen: 20, pitch: 85 }, exp: { pieces: [4, 5] } },
  { id: '73c', f: '73', what: 'HSS mitre, 4 spaced tacks', sel: M3A, type: 'tack', params: { placement: 'spaced', count: 4 }, exp: { pieces: 4 } },
  { id: '73d', f: '73', what: 'HSS mitre, 8 spaced tacks', sel: M3A, type: 'tack', params: { placement: 'spaced', count: 8 }, exp: { pieces: 8 } },
  { id: '73e', f: '73', what: 'Both mitre loops -> one cap', sel: ALL(M3A, M3B), type: 'groove', exp: { pieces: 1 } },
  // 74 lid on a wall: half-open corner (left) and flush outside corner (right), W-25
  { id: '74a', f: '74', what: 'Half-open corner via Between 2 faces (wall top + lid end face), groove', sel: `[]`, type: 'groove', face: [[0, [-50, 0.85, 150], [0, -0.6, 0.8]], [1, [-50, 1.71, 151.7], [0, -1, 0.1]]], exp: { pieces: 1, len: 100 } },
  { id: '74b', f: '74', what: 'Half-open corner: lid end bottom edge, fillet 3', sel: G(1, 'Math.abs(q[1]-1.71)<0.02&&Math.abs(q[2]-150)<0.02'), type: 'fillet', params: { leg1: 3, leg2: 3 }, exp: { pieces: 1, len: 100 } },
  { id: '74c', f: '74', what: 'Flush outside corner (lid edge on the wall face), groove', sel: G(2, 'Math.abs(q[1])<0.02&&Math.abs(q[2]-150)<0.02'), type: 'groove', exp: { pieces: 1, len: 100 } },
  { id: '74d', f: '74', what: 'Flush outside corner, 4 spaced tacks', sel: G(2, 'Math.abs(q[1])<0.02&&Math.abs(q[2]-150)<0.02'), type: 'tack', params: { placement: 'spaced', count: 4 }, exp: { pieces: 4 } },
  { id: '74e', f: '74', what: 'Inside corner under both lids (wall top inner edge), fillet 4', sel: G(0, 'Math.abs(q[1]-3.42)<0.02&&Math.abs(q[2]-150)<0.02'), type: 'fillet', params: { leg1: 4, leg2: 4 }, exp: { pieces: 1, len: 200 } },
];
