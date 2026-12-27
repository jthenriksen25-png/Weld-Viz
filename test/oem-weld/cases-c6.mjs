// Stress cycle 6 (2026-12-27) cases, parts in testdata/oem/cycle-2026-12-27/ (8 of 10 with CAD-modeling defects).
// Expectations written BEFORE running (docs/oem-weld-issues.md, "Stress cycle 6"). Same pass rules as cases-c5.mjs, plus:
//   exp.zmin = the bead must reach down to at least this z (groove fills the V / bevel, not only a cap on top)
const G = (pi, cond, min = 0, max = 1e9) => `__weld.S.parts[${pi}].chains.filter(c=>{if(c.length<=${min}||c.length>=${max})return false;for(let i=0;i<c.n;i++){const q=[c.pts[3*i],c.pts[3*i+1],c.pts[3*i+2]];if(!(${cond}))return false}return true}).map(c=>c.key)`;
const GA = (cond, min = 0) => `__weld.S.parts.flatMap((p)=>p.chains.filter(c=>{if(c.length<=${min})return false;for(let i=0;i<c.n;i++){const q=[c.pts[3*i],c.pts[3*i+1],c.pts[3*i+2]];if(!(${cond}))return false}return true}).map(c=>c.key))`;
const ALL = (...s) => `[${s.map((x) => '...' + x).join(',')}]`;
// 55: 1-1/4in tube into the 2in tube's front face (y 25.4), 1in pipe post into its top (z 25.4): body/body intersection loops (outer)
const LOOPB = GA('Math.abs(q[1]-25.4)<0.05&&Math.max(Math.abs(q[0]-100),Math.abs(q[2]))>13.4&&Math.abs(q[0]-100)<17&&Math.abs(q[2])<17');
const LOOPD = GA('Math.abs(q[2]-25.4)<0.05&&Math.hypot(q[0]-230,q[1])>15.5&&Math.hypot(q[0]-230,q[1])<17.5');
// 56: outer slot edges of the 4in pipe (y +-6, |z| 56.8, x 0..120); plate only 100 deep
const SLOT = (c) => G(0, `Math.abs(Math.abs(q[1])-6)<0.1&&Math.abs(q[2])>55&&q[0]>-0.1&&q[0]<120.1&&(${c})`);
// 58: gusset bottom / back edges (x 45 / 50 / 55 / 60)
const GB = (pi, x) => G(pi, `Math.abs(q[0]-${x})<0.1&&Math.abs(q[2]-12)<0.1`);
// 59: S-shaped hem edge on the wall back (y 0)
const SEDGE = G(1, 'Math.abs(q[1])<0.05&&q[2]>76&&q[2]<94&&Math.abs(q[0])<60.1');
// 60: wall A leans 1.25 deg (x = q0 cos + q2 sin in its own frame)
const AX = (x) => `Math.abs(q[0]*0.99976203+q[2]*0.02181489-${x})<0.1`;
// 62: mitre loops (outer) of tube A (exact plane y=x) and tube B (cut 1 deg off)
const MA = G(0, 'Math.abs(q[1]-q[0])<0.1&&Math.max(Math.abs(q[1]),Math.abs(q[2]))>21.5');
const MB = G(1, 'Math.abs(q[1]-q[0])<1.9&&Math.max(Math.abs(q[0]),Math.abs(q[2]))>21.5');
const ONBR = 'Math.abs(q[1]-3.42)<0.1||Math.abs(q[2]-16.12)<0.1||Math.abs(Math.hypot(q[1]-6.84,q[2]-19.54)-3.42)<0.1';
export const CASES = [
  // 55 untrimmed frame members running into the 2in tube (F-60 new): welds only exist as intersection lines
  { id: '55a', f: '55', what: '1-1/4 tube into the 2in tube side, all around the intersection, fillet 5', sel: LOOPB, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 116.1 } },
  { id: '55b', f: '55', what: 'Pipe post into the 2in tube top, all around the intersection, fillet 5', sel: LOOPD, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 104.9 } },
  { id: '55c', f: '55', what: '1-1/4 tube intersection loop, 4 spaced tacks', sel: LOOPB, type: 'tack', params: { placement: 'spaced', count: 4 }, exp: { pieces: 4 } },
  { id: '55d', f: '55', what: 'Pipe post loop, stitch 20 @ 50', sel: LOOPD, type: 'stitch', params: { leg1: 5, leg2: 5, stitchLen: 20, pitch: 50 }, exp: { pieces: [2, 3] } },
  { id: '55e', f: '55', what: 'Both intersection loops in one weld, fillet 4', sel: ALL(LOOPB, LOOPD), type: 'fillet', params: { leg1: 4, leg2: 4 }, exp: { pieces: 2, len: 221.0 } },
  // 56 knife plate in a slotted pipe (W-52 new), slot overcut 20 mm, plate turned 0.3 deg (gaps 0.5-1.5 mm)
  { id: '56a', f: '56', what: 'Slot edge (top, +y) to the knife plate, fillet 6, stops where the plate ends', sel: SLOT('q[1]>0&&q[2]>0'), type: 'fillet', exp: { pieces: 1, len: 100 } },
  { id: '56b', f: '56', what: 'All 4 outer slot edges, fillet 6', sel: SLOT('true'), type: 'fillet', exp: { pieces: 4, len: 400 } },
  { id: '56c', f: '56', what: 'Top +y slot edge, stitch 30 @ 70', sel: SLOT('q[1]>0&&q[2]>0'), type: 'stitch', params: { stitchLen: 30, pitch: 70 }, exp: { pieces: 2, len: 60 } },
  { id: '56d', f: '56', what: 'Top +y slot edge, 3 spaced tacks', sel: SLOT('q[1]>0&&q[2]>0'), type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 3 } },
  { id: '56e', f: '56', what: 'Bottom -y slot edge, fillet 6, 10 mm offsets both ends', sel: SLOT('q[1]<0&&q[2]<0'), type: 'fillet', params: { startOff: 10, endOff: 10 }, exp: { pieces: 1, len: 80 } },
  // 57 base and lap bar exported as two solids split at x=0 (F-58 new); chain (W-04) and staggered (W-05) intermittent
  { id: '57a', f: '57', what: 'Rib root over the split base, fillet 6', sel: G(2, 'Math.abs(q[1]+5)<0.1&&Math.abs(q[2]-12)<0.1'), type: 'fillet', exp: { pieces: 1, len: 240 } },
  { id: '57b', f: '57', what: 'Rib both sides, chain intermittent 40 @ 100', sel: G(2, 'Math.abs(Math.abs(q[1])-5)<0.1&&Math.abs(q[2]-12)<0.1', 20), type: 'stitch', params: { stitchLen: 40, pitch: 100 }, exp: { pieces: 6, len: 240 } },
  { id: '57c', f: '57', what: 'Rib both sides, STAGGERED intermittent 40 @ 100 (second side offset half a pitch)', sel: G(2, 'Math.abs(Math.abs(q[1])-5)<0.1&&Math.abs(q[2]-12)<0.1', 20), type: 'stitch', params: { stitchLen: 40, pitch: 100, stagger: true }, exp: { pieces: 5, len: 200 } },
  { id: '57d', f: '57', what: 'Lap bar edge split over two bodies, fillet 5, one bead', sel: GA('Math.abs(q[1]-50)<0.1&&Math.abs(q[2]-12)<0.1'), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 240 } },
  { id: '57e', f: '57', what: 'Lap bar (two bodies) all around, fillet 5', sel: ALL(GA('(Math.abs(q[1]-50)<0.1||Math.abs(q[1]-90)<0.1)&&Math.abs(q[2]-12)<0.1', 41), G(3, 'Math.abs(q[0]+120)<0.1&&Math.abs(q[2]-12)<0.1'), G(4, 'Math.abs(q[0]-120)<0.1&&Math.abs(q[2]-12)<0.1')), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 560 } },
  { id: '57f', f: '57', what: 'Rib root, 4 spaced tacks', sel: G(2, 'Math.abs(q[1]+5)<0.1&&Math.abs(q[2]-12)<0.1'), type: 'tack', params: { placement: 'spaced', count: 4 }, exp: { pieces: 4 } },
  // 58 mirrored gusset overlapping the first by half its thickness (F-59 new)
  { id: '58a', f: '58', what: 'Gusset outer bottom edge, fillet 6', sel: GB(2, 45), type: 'fillet', exp: { pieces: 1, len: 84 } },
  { id: '58b', f: '58', what: 'Mirror copy outer bottom edge, fillet 6', sel: GB(3, 60), type: 'fillet', exp: { pieces: 1, len: 84 } },
  { id: '58c', f: '58', what: 'Mirror copy bottom edge buried inside the first gusset: clear refusal', sel: GB(3, 50), type: 'fillet', exp: { err: 'any' } },
  { id: '58d', f: '58', what: 'Gusset outer bottom + back edge, fillet 6 round the corner', sel: G(2, 'Math.abs(q[0]-45)<0.1&&(Math.abs(q[2]-12)<0.1||Math.abs(q[1]-6)<0.1)', 0, 100), type: 'fillet', exp: { pieces: 1, len: 182 } },
  { id: '58e', f: '58', what: 'Both outer bottom edges, stitch 25 @ 60', sel: ALL(GB(2, 45), GB(3, 60)), type: 'stitch', params: { stitchLen: 25, pitch: 60 }, exp: { pieces: 4, len: 100 } },
  { id: '58f', f: '58', what: 'First gusset back edge buried inside the mirror copy: clear refusal', sel: G(2, 'Math.abs(q[0]-55)<0.1&&Math.abs(q[1]-6)<0.1'), type: 'fillet', exp: { err: 'any' } },
  // 59 14ga hem folded flush down the wall back, one connected solid, S-shaped hem edge (F-44 on one body, F-43)
  { id: '59a', f: '59', what: 'S-shaped hem edge to its own wall, fillet 2', sel: SEDGE, type: 'fillet', params: { leg1: 2, leg2: 2 }, exp: { pieces: 1, len: 125.1 } },
  { id: '59b', f: '59', what: 'Hem edge all along (S + notch sides + tab bottoms), fillet 2', sel: ALL(SEDGE, G(1, 'Math.abs(q[1])<0.05&&Math.abs(Math.abs(q[0])-60)<0.05&&q[2]>59.9&&q[2]<94'), G(1, 'Math.abs(q[1])<0.05&&Math.abs(q[2]-60)<0.05&&Math.abs(q[0])<80.1')), type: 'fillet', params: { leg1: 2, leg2: 2 }, exp: { pieces: 1, len: 215.1 } },
  { id: '59c', f: '59', what: 'S hem edge, stitch 25 @ 50', sel: SEDGE, type: 'stitch', params: { leg1: 2, leg2: 2, stitchLen: 25, pitch: 50 }, exp: { pieces: 3, len: 75 } },
  { id: '59d', f: '59', what: 'Foot tip lap to base, fillet 3', sel: G(1, 'Math.abs(q[1]-60)<0.1&&Math.abs(q[2]-10)<0.1'), type: 'fillet', params: { leg1: 3, leg2: 3 }, exp: { pieces: 1, len: 160 } },
  { id: '59e', f: '59', what: 'Heel (wall back to base), fillet 3', sel: G(1, 'Math.abs(q[1])<0.1&&Math.abs(q[2]-10)<0.1'), type: 'fillet', params: { leg1: 3, leg2: 3 }, exp: { pieces: 1, len: 160 } },
  { id: '59f', f: '59', what: 'S hem edge, 4 spaced tacks', sel: SEDGE, type: 'tack', params: { leg1: 2, leg2: 2, placement: 'spaced', count: 4 }, exp: { pieces: 4 } },
  // 60 open box corner, both walls sprung back 1.25 deg: corner gap 1 -> 4.3 mm (F-12 + F-15 harder)
  { id: '60a', f: '60', what: 'Between 2 faces: inside faces of both walls (open corner, gap growing), fillet 6', sel: `[]`, type: 'fillet', face: [[2, [1.02, 100, 75.04], [1, 0.3, 0.4], 150], [1, [100, 1.02, 75], [0.3, 1, 0.4], 150]], exp: { pieces: 1, len: 150, lenTol: 0.05 } },
  { id: '60b', f: '60', what: 'Wall A inside end edge to wall B across the growing gap, fillet 6', sel: G(2, `Math.abs(q[1]-3.66)<0.1&&${AX(2.66)}`), type: 'fillet', exp: { pieces: 1, len: 150 } },
  { id: '60c', f: '60', what: 'Wall A outside end edge, corner groove cap 8', sel: G(2, `Math.abs(q[1]-3.66)<0.1&&${AX(0)}`), type: 'groove', params: { width: 8 }, exp: { pieces: 1, len: 150 } },
  { id: '60d', f: '60', what: 'Wall A outside end edge, 4 spaced tacks', sel: G(2, `Math.abs(q[1]-3.66)<0.1&&${AX(0)}`), type: 'tack', params: { placement: 'spaced', count: 4 }, exp: { pieces: 4 } },
  { id: '60e', f: '60', what: 'Wall A inside bottom to the floor, fillet 4', sel: G(2, 'Math.abs(q[0]-2.659)<0.1&&Math.abs(q[2]-0.058)<0.05'), type: 'fillet', params: { leg1: 4, leg2: 4 }, exp: { pieces: 1, len: 196.3 } },
  { id: '60f', f: '60', what: 'Wall B inside bottom to the floor, fillet 4', sel: G(1, 'Math.abs(q[1]-2.659)<0.1&&Math.abs(q[2]-0.058)<0.05'), type: 'fillet', params: { leg1: 4, leg2: 4 }, exp: { pieces: 1, len: 200 } },
  // 61 1/2in single-V with 1.5 mm high-low (F-61 new), back gouge / root side (W-19), V fill (W-15), PJP bevel cut 47 deg (W-20)
  { id: '61a', f: '61', what: 'Single-V top cap 18 over the high-low, fills the V', sel: G(0, 'Math.abs(q[0]+7.466)<0.1&&Math.abs(q[2]-12.7)<0.1'), type: 'groove', params: { width: 18 }, exp: { pieces: 1, len: 200, mid: [0, 0, 1.5], zmin: 4 } },
  { id: '61b', f: '61', what: 'Back gouge / root side weld, cap 8', sel: G(0, 'Math.abs(q[0]+1)<0.1&&Math.abs(q[2])<0.1'), type: 'groove', params: { width: 8 }, exp: { pieces: 1, len: 200, mid: [0, 0, 1.5] } },
  { id: '61c', f: '61', what: 'Both V bevel edges (different heights) selected: one cap', sel: ALL(G(0, 'Math.abs(q[0]+7.466)<0.1&&Math.abs(q[2]-12.7)<0.1'), G(1, 'Math.abs(q[0]-7.466)<0.1&&Math.abs(q[2]-14.2)<0.1')), type: 'groove', params: { width: 18 }, exp: { pieces: 1, len: 200, mid: [0, 0, 1.5] } },
  { id: '61d', f: '61', what: 'Single-V top, intermittent 50 @ 150', sel: G(0, 'Math.abs(q[0]+7.466)<0.1&&Math.abs(q[2]-12.7)<0.1'), type: 'groove', params: { width: 18, stitch: true, stitchLen: 50, pitch: 150 }, exp: { pieces: 2, len: 100 } },
  { id: '61e', f: '61', what: 'PJP 47 deg bevel 8 deep, cap 14, fills the bevel', sel: G(2, 'Math.abs(q[0]+8.579)<0.1&&Math.abs(q[2]-19.05)<0.1'), type: 'groove', params: { width: 14 }, exp: { pieces: 1, len: 200, mid: [0, -4.29, 2], zmin: 14 } },
  // 62 2in HSS mitre, one tube cut 1 deg off: wedge gap 0 -> 1.25 mm (W-24, F-23 harder)
  { id: '62a', f: '62', what: 'Mitre seam all around (tube A edge), groove cap 8', sel: MA, type: 'groove', params: { width: 8 }, exp: { pieces: 1, len: 'keys' } },
  { id: '62b', f: '62', what: 'Mitre seam, 4 spaced tacks', sel: MA, type: 'tack', params: { placement: 'spaced', count: 4 }, exp: { pieces: 4 } },
  { id: '62c', f: '62', what: 'Mitre seam picked on the off-angle tube, groove cap 8', sel: MB, type: 'groove', params: { width: 8 }, exp: { pieces: 1, len: 'keys' } },
  { id: '62d', f: '62', what: 'Both mitre loops selected: one cap', sel: ALL(MA, MB), type: 'groove', params: { width: 8 }, exp: { pieces: 1, len: 226.1, lenTol: 0.04 } },
  // 63 1in T, large multi-pass fillet (W-35), location/length (W-11, W-41); stem tilted: root gap 0 -> 2.4 mm (W-13 + F-02)
  { id: '63a', f: '63', what: 'Fillet 16 both sides of the 1in stem', sel: G(1, 'Math.abs(Math.abs(q[1])-12.7)<0.1&&Math.abs(q[2]-25.4)<0.1', 30), type: 'fillet', params: { leg1: 16, leg2: 16 }, exp: { pieces: 2, len: 400 } },
  { id: '63b', f: '63', what: 'Fillet 16, 25 mm short of both ends', sel: G(1, 'Math.abs(q[1]+12.7)<0.1&&Math.abs(q[2]-25.4)<0.1'), type: 'fillet', params: { leg1: 16, leg2: 16, startOff: 25, endOff: 25 }, exp: { pieces: 1, len: 150 } },
  { id: '63c', f: '63', what: 'Fillet 10, 75 long starting 50 from the end', sel: G(1, 'Math.abs(q[1]+12.7)<0.1&&Math.abs(q[2]-25.4)<0.1'), type: 'fillet', params: { leg1: 10, leg2: 10, lenMode: 'length', length: 75, startOff: 50 }, exp: { pieces: 1, len: 75 } },
  { id: '63d', f: '63', what: 'Tilted stem, fillet 6 over a 0 -> 2.4 mm root gap (gap noted)', sel: G(2, 'Math.abs(q[1]-70)<0.1&&q[2]<28&&q[2]>25.3'), type: 'fillet', exp: { pieces: 1, len: 200, gap: 2 } },
  { id: '63e', f: '63', what: 'Tilted stem, stitch 50 @ 100', sel: G(2, 'Math.abs(q[1]-70)<0.1&&q[2]<28&&q[2]>25.3'), type: 'stitch', params: { stitchLen: 50, pitch: 100 }, exp: { pieces: 3, len: 150 } },
  { id: '63f', f: '63', what: 'Tilted stem both sides, fillet 8', sel: G(2, 'Math.abs(Math.abs(q[1]-80)-10)<0.1&&q[2]<28&&q[2]>25.3', 30), type: 'fillet', params: { leg1: 8, leg2: 8 }, exp: { pieces: 2, len: 400 } },
  // 64 10ga angle exported as three solids split at the bend (F-58 on a formed part), gusset across the bend (F-19)
  { id: '64a', f: '64', what: 'Gusset on the split bend: foot + bend + wall bodies, fillet 5', sel: G(4, `Math.abs(q[0]-45)<0.1&&(${ONBR})`, 0, 100), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 179.0 } },
  { id: '64b', f: '64', what: 'Gusset on the split bend, both sides, fillet 6', sel: ALL(G(4, `Math.abs(q[0]-45)<0.1&&(${ONBR})`, 0, 100), G(4, `Math.abs(q[0]-35)<0.1&&(${ONBR})`, 0, 100)), type: 'fillet', exp: { pieces: 2, len: 358.0 } },
  { id: '64c', f: '64', what: 'Gusset run, stitch 30 @ 70 across the split', sel: G(4, `Math.abs(q[0]-45)<0.1&&(${ONBR})`, 0, 100), type: 'stitch', params: { leg1: 5, leg2: 5, stitchLen: 30, pitch: 70 }, exp: { pieces: 3, len: 90 } },
  { id: '64d', f: '64', what: 'Foot tip lap to base, fillet 5', sel: G(1, 'Math.abs(q[1]-80)<0.1&&Math.abs(q[2]-12.7)<0.1'), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 200 } },
  { id: '64e', f: '64', what: 'Gusset run, 3 spaced tacks', sel: G(4, `Math.abs(q[0]-45)<0.1&&(${ONBR})`, 0, 100), type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 3 } },
];
