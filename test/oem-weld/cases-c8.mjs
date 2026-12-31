// Stress cycle 8 (2026-12-31) cases, parts in testdata/oem/cycle-2026-12-31/ (8 of 10 with CAD-modeling defects).
// Expectations written BEFORE running (docs/oem-weld-issues.md, "Stress cycle 8"). Same pass rules as cases-c7.mjs, plus:
//   exp.errRe = regex the refusal text must match (a clear reason, e.g. "weld is already modeled")
const G = (pi, cond, min = 0, max = 1e9) => `__weld.S.parts[${pi}].chains.filter(c=>{if(c.length<=${min}||c.length>=${max})return false;for(let i=0;i<2*c.n-1;i++){const a=i>>1,b=(i+1)>>1;const q=[0,1,2].map(j=>(c.pts[3*a+j]+c.pts[3*b+j])/2);if(!(${cond}))return false}return true}).map(c=>c.key)`;
const ALL = (...s) => `[${s.map((x) => '...' + x).join(',')}]`;
// 75 rods / nut on a 3/8in plate (top z 9.525)
const Z75 = 'Math.abs(q[2]-9.525)<0.01';
const ROD = (pi, x) => G(pi, `${Z75}&&Math.hypot(q[0]-(${x}),q[1])>6.5`);
const NUT = G(3, `${Z75}&&Math.hypot(q[0]-50,q[1])>11.9`);
// 76 flange top z 12.7; pipe at (-50,0) R 44.45, bar at (80,0) R 15.875
const PIPE6 = G(1, 'Math.abs(q[2]-12.7)<0.01&&Math.abs(Math.hypot(q[0]+50,q[1])-44.45)<0.5');
const BAR6 = G(2, 'Math.abs(q[2]-12.7)<0.01&&Math.abs(Math.hypot(q[0]-80,q[1])-15.875)<0.1');
// 77 everything offset by (152400, 60960, 3048); base top z 3060.7, upright y 60960 +- 4.7625
const X0 = 152400, Y0 = 60960, ZT = 3060.7;
const UPR = (s) => G(1, `Math.abs(q[2]-${ZT})<0.05&&Math.abs(q[1]-${Y0 + s * 4.7625})<0.05`, 100);
const GUS = (s) => G(2, `Math.abs(q[2]-${ZT})<0.05&&Math.abs(q[0]-${X0 + s * 4.7625})<0.05`, 50);
const GUV = G(2, `Math.abs(q[1]-${Y0 + 4.7625})<0.05&&Math.abs(q[0]-${X0 + 4.7625})<0.05`, 50);
const LAPE = G(3, `Math.abs(q[2]-${ZT})<0.05&&Math.abs(q[1]-${Y0 - 90})<0.05`, 50);
const LAPH = G(3, `Math.abs(q[2]-${ZT + 6.35})<0.05&&Math.hypot(q[0]-${X0 + 100},q[1]-${Y0 - 60})<9.1`);
// 78 base top 12.7, stem y +-6.35, gusset x +-4.7625 on -y
const R78 = (s) => G(1, `Math.abs(q[2]-12.7)<0.01&&Math.abs(q[1]-(${s * 6.35}))<0.01`, 100);
const G78B = (s) => G(3, `Math.abs(q[2]-12.7)<0.01&&Math.abs(q[0]-(${s * 4.7625}))<0.01`, 50);
const G78V = G(3, 'Math.abs(q[1]+6.35)<0.01&&Math.abs(q[0]-4.7625)<0.01', 50);
// 79 lap top z 15.875, bottom 9.525; plug holes r 10 at x -90 / 0 / 90
const PLUG = (x) => G(1, `Math.abs(q[2]-15.875)<0.01&&Math.hypot(q[0]-(${x}),q[1])<10.05`);
const LAP79 = G(1, 'Math.abs(q[2]-9.525)<0.01&&Math.abs(q[1]+40)<0.01', 200);
// 80 hopper: plate 1 (y<0) outer corner edge at x=-y side, plate 2 (x<0); outer corner line (-(100+z/2), -(100+z/2), z)
const C1 = G(1, 'q[0]<-90&&Math.abs(q[1]+100+q[2]/2)<0.3&&Math.abs(q[0]-q[1])<2', 400);
const C2 = G(2, 'q[1]<-90&&Math.abs(q[0]+100+q[2]/2)<0.3&&Math.abs(q[0]-q[1])<2', 400);
const CI1 = G(1, 'q[0]<-90&&q[1]<-90&&Math.abs(q[0]-q[1])<2&&Math.abs(q[1]+100+q[2]/2)>3', 400);
const HB = (pi) => G(pi, 'Math.abs(q[2])<0.01&&Math.max(Math.abs(q[0]),Math.abs(q[1]))>99.9', 150);
// 81 box: base top 3.42; corner at (0,0): wall B1 (x 0..3.42) ends at y 3.67, wall A1 inside face y 3.42
const IN81 = G(1, 'Math.abs(q[0]-3.42)<0.01&&Math.abs(q[1]-3.55)<0.15&&q[2]>3', 40);   // the load-time self-gap line sits on wall A's face (y 3.42)
const OUT81 = G(1, 'Math.abs(q[0])<0.01&&Math.abs(q[1]-3.67)<0.01', 40);
const BOT81 = G(1, 'Math.abs(q[2])<0.01&&(Math.abs(q[0])<0.01||Math.abs(q[0]-200)<0.01||Math.abs(q[1])<0.01||Math.abs(q[1]-150)<0.01)', 100);
const FL81 = G(1, 'Math.abs(q[0]-3.42)<0.01&&Math.abs(q[2]-3.42)<0.01', 100);
// 82 base top 50.8, stem foot x +-25.4 (leans to +x: acute side +x); 14ga sheets
const R82 = (s) => G(1, `Math.abs(q[2]-50.8)<0.01&&Math.abs(q[0]-(${s * 25.4}))<0.01`, 100);
const LAP82 = G(3, 'Math.abs(q[2]-52.7)<0.01&&Math.abs(q[0]+120)<0.01', 50);
// 83 saddle outer loop: on the branch OD (R 30.15) and on the header OD (R 57.15 about x)
const SAD = G(1, 'Math.abs(Math.hypot(q[0],q[1])-30.15)<0.1&&Math.abs(Math.hypot(q[1],q[2])-57.15)<0.1');
// 84 stub bottoms (outer loop R 30.15) at x -60 (with modeled bead) / +60
const STUB = (pi, x) => G(pi, `Math.abs(q[2]-12.7)<0.01&&Math.abs(Math.hypot(q[0]-(${x}),q[1])-30.15)<0.1`);
export const CASES = [
  // 75 vendor rod / nut with MODELED threads (F-65 new), W-30 harder
  { id: '75a', f: '75', what: 'Rod threaded to the plate (thread notch in the bottom loop), fillet 6 all round', sel: ROD(1, -50), type: 'fillet', params: { leg1: 6, leg2: 6 }, exp: { pieces: 1, len: 50.3, lenTol: 0.06, nParts: 4 } },
  { id: '75b', f: '75', what: 'Rod threaded to the plate, 3 spaced tacks', sel: ROD(1, -50), type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 3 } },
  { id: '75c', f: '75', what: 'Rod with a 3 mm shank, fillet 6 all round', sel: ROD(2, 0), type: 'fillet', params: { leg1: 6, leg2: 6 }, exp: { pieces: 1, len: 50.3 } },
  { id: '75d', f: '75', what: 'Rod with shank, 4 stitches by degrees, 8 long', sel: ROD(2, 0), type: 'stitch', params: { angular: true, angCount: 4, angEven: true, stitchLen: 8, leg1: 5, leg2: 5 }, exp: { pieces: 4, len: 32 } },
  { id: '75e', f: '75', what: 'Weld nut (modeled internal thread) hex all round, fillet 5', sel: NUT, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 83.1 } },
  { id: '75f', f: '75', what: 'Weld nut, 3 spaced tacks', sel: NUT, type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 3 } },
  // 76 cylinder faces split in quarters / halves by seam edges (F-66 new)
  { id: '76a', f: '76', what: 'Pipe base loop (4 arcs), fillet 6 all round', sel: PIPE6, type: 'fillet', params: { leg1: 6, leg2: 6 }, exp: { pieces: 1, len: 279.3 } },
  { id: '76b', f: '76', what: 'Pipe base loop (4 arcs), 4 spaced tacks', sel: PIPE6, type: 'tack', params: { placement: 'spaced', count: 4 }, exp: { pieces: 4 } },
  { id: '76c', f: '76', what: 'Pipe, 6 stitches by degrees, 25 long', sel: PIPE6, type: 'stitch', params: { angular: true, angCount: 6, angEven: true, stitchLen: 25, leg1: 6, leg2: 6 }, exp: { pieces: 6, len: 150 } },
  { id: '76d', f: '76', what: 'Pipe stitch 40 @ 90 round the 4 arcs', sel: PIPE6, type: 'stitch', params: { stitchLen: 40, pitch: 90, leg1: 6, leg2: 6 }, exp: { pieces: 3 } },
  { id: '76e', f: '76', what: 'Round bar (2 half faces, seams at 45 deg), fillet 5 all round', sel: BAR6, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 99.7 } },
  { id: '76f', f: '76', what: 'Round bar, 3 spaced tacks', sel: BAR6, type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 3 } },
  // 77 bracket in plant coordinates 152 m / 61 m / 3 m from the origin (F-67 new)
  { id: '77a', f: '77', what: 'Upright +y root (under the gusset snipe), fillet 6', sel: UPR(1), type: 'fillet', params: { leg1: 6, leg2: 6 }, exp: { pieces: 1, len: 200, nParts: 4 } },
  { id: '77b', f: '77', what: 'Upright -y root, fillet 6', sel: UPR(-1), type: 'fillet', params: { leg1: 6, leg2: 6 }, exp: { pieces: 1, len: 200 } },
  { id: '77c', f: '77', what: 'Upright -y root, 3 spaced tacks', sel: UPR(-1), type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 3 } },
  { id: '77d', f: '77', what: 'Gusset +x foot, fillet 5', sel: GUS(1), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 75 } },
  { id: '77e', f: '77', what: 'Gusset vertical edge to the upright, fillet 5', sel: GUV, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 85 } },
  { id: '77f', f: '77', what: 'Gusset vertical edge, end at the base top (Flat face) through the snipe', sel: GUV, type: 'fillet', params: { leg1: 5, leg2: 5 }, plane: { k: 'end', part: 0, p: [X0 + 40, Y0 + 40, ZT], dir: [0.4, 0.5, 1] }, exp: { pieces: 1, len: 100 } },
  { id: '77g', f: '77', what: 'Between 2 faces: upright -y face + base top, fillet 6', sel: `[]`, type: 'fillet', params: { leg1: 6, leg2: 6 }, face: [[1, [X0 + 50, Y0 - 4.7625, ZT + 60], [0.2, -1, 0.3]], [0, [X0 + 50, Y0 - 40, ZT], [0.2, -0.4, 1]]], exp: { pieces: 1, len: 200 } },
  { id: '77h', f: '77', what: 'Lap plate long edge, stitch 20 @ 40', sel: LAPE, type: 'stitch', params: { stitchLen: 20, pitch: 40, leg1: 5, leg2: 5 }, exp: { pieces: [2, 3] } },
  { id: '77i', f: '77', what: 'Lap plate, plug the 18 mm hole', sel: LAPH, type: 'plug', opts: { loop: true }, exp: { pieces: 1 } },
  // 78 weld already modeled as solid bead bodies (F-68 new)
  { id: '78a', f: '78', what: 'Stem +y root under the modeled 8 mm bead body: clear refusal (weld already modeled)', sel: R78(1), type: 'fillet', params: { leg1: 8, leg2: 8 }, exp: { err: true, errRe: 'modeled|weld body|bead body', nParts: 5 } },
  { id: '78b', f: '78', what: 'Stem -y root, fillet 6: stops at the gusset (2 beads)', sel: R78(-1), type: 'fillet', params: { leg1: 6, leg2: 6 }, exp: { pieces: 2, len: 290.5 } },
  { id: '78c', f: '78', what: 'Gusset vertical edge to the stem (not welded in the CAD), fillet 5', sel: G78V, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 100 } },
  { id: '78d', f: '78', what: 'Gusset -x foot (no bead body), fillet 5', sel: G78B(-1), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 80 } },
  { id: '78e', f: '78', what: 'Gusset +x foot under the 6 mm bead body (0.1 mm into both parts): clear refusal', sel: G78B(1), type: 'fillet', params: { leg1: 6, leg2: 6 }, exp: { err: true, errRe: 'modeled|weld body|bead body' } },
  { id: '78f', f: '78', what: 'Stem -y root, 3 spaced tacks (split by the gusset: 3 per bead)', sel: R78(-1), type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 6 } },   // corrected: spaced tack count is per bead
  // 79 plug holes over a mirrored (wrong-hand) hole pattern in the base (F-69 new)
  { id: '79a', f: '79', what: 'Plug over solid base', sel: PLUG(90), type: 'plug', opts: { loop: true }, exp: { pieces: 1, nParts: 2 } },
  { id: '79b', f: '79', what: 'Plug right over a 20 mm hole in the base: clear refusal', sel: PLUG(-90), type: 'plug', opts: { loop: true }, exp: { err: true, errRe: 'hole' } },
  { id: '79c', f: '79', what: 'Plug half over a 20 mm hole (12 mm off): bead + warning about the hole in the base', sel: PLUG(0), type: 'plug', opts: { loop: true }, exp: { pieces: 1, info: 'hole' } },
  { id: '79d', f: '79', what: 'Lap long edge, fillet 5', sel: LAP79, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 260 } },
  { id: '79e', f: '79', what: 'Lap long edge, stitch 40 @ 100', sel: LAP79, type: 'stitch', params: { stitchLen: 40, pitch: 100, leg1: 5, leg2: 5 }, exp: { pieces: [2, 3] } },
  // 80 hopper with compound-angle corner seams (W-53 new), corners 1.5 mm open
  { id: '80a', f: '80', what: 'Corner seam from its two outer edges, fillet 5 (fills the open corner)', sel: ALL(C1, C2), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 489.9, nParts: 5 } },
  { id: '80b', f: '80', what: 'Corner seam via Between 2 faces (both outer faces), fillet 5', sel: `[]`, type: 'fillet', params: { leg1: 5, leg2: 5 }, face: [[1, [-150, -200, 200], [0, -1, -0.5]], [2, [-200, -150, 200], [-1, 0, -0.5]]], exp: { pieces: 1, len: 489.9 } },
  { id: '80c', f: '80', what: 'Corner seam from the two outer edges, 3 spaced tacks', sel: ALL(C1, C2), type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 3 } },
  { id: '80d', f: '80', what: 'Inside corner edge across the 1.5 mm gap, fillet 5', sel: CI1, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 489.5, gap: 1 } },
  { id: '80e', f: '80', what: 'Plate 1 outer bottom edge to the ring flange, fillet 6', sel: HB(1), type: 'fillet', params: { leg1: 6, leg2: 6 }, exp: { pieces: 1, len: 197.9 } },
  { id: '80f', f: '80', what: 'All four outer bottom edges, fillet 6', sel: ALL(HB(1), HB(2), HB(3), HB(4)), type: 'fillet', params: { leg1: 6, leg2: 6 }, exp: { pieces: [1, 4], len: 791.6 } },
  // 81 10ga box, one body, butt corners left 0.25 mm open (F-45 harder)
  { id: '81a', f: '81', what: 'Inside corner (wall end edge, 0.25 mm to its own other wall), fillet 3', sel: IN81, type: 'fillet', params: { leg1: 3, leg2: 3 }, exp: { pieces: 1, len: 56.6 } },
  { id: '81b', f: '81', what: 'Outside corner slot (flush, 0.25 mm), groove cap', sel: OUT81, type: 'groove', exp: { pieces: 1, len: 56.6 } },   // corrected: the box bottom is solid under the slot (slot 3.42 -> 60)
  { id: '81c', f: '81', what: 'Inside corner, 3 spaced tacks', sel: IN81, type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 3 } },
  { id: '81d', f: '81', what: 'Box outer bottom edges all round to the floor, fillet 4', sel: BOT81, type: 'fillet', params: { leg1: 4, leg2: 4 }, exp: { pieces: 1, len: 700, nParts: 2 } },
  { id: '81e', f: '81', what: 'Wall B1 inside bottom edge to the box bottom (same body), fillet 3', sel: FL81, type: 'fillet', params: { leg1: 3, leg2: 3 }, exp: { pieces: 1, len: 142.7 } },
  // 82 skewed 2in T, 20 mm multi-pass (W-35 harder), 14ga lap (spot weld W-29 unsupported)
  { id: '82a', f: '82', what: 'Acute (70 deg) side, 20 mm fillet: multi-pass note', sel: R82(1), type: 'fillet', params: { leg1: 20, leg2: 20 }, exp: { pieces: 1, len: 200, info: 'pass' } },
  { id: '82b', f: '82', what: 'Obtuse (110 deg) side, 20 mm fillet: multi-pass note', sel: R82(-1), type: 'fillet', params: { leg1: 20, leg2: 20 }, exp: { pieces: 1, len: 200, info: 'pass' } },
  { id: '82c', f: '82', what: 'Acute side stitch 50 @ 100, 12 mm', sel: R82(1), type: 'stitch', params: { stitchLen: 50, pitch: 100, leg1: 12, leg2: 12 }, exp: { pieces: [2, 3] } },
  { id: '82d', f: '82', what: 'Spot weld on the 14ga lap (plug on a lap edge): clear refusal (spot welds not supported)', sel: LAP82, type: 'plug', exp: { err: true } },
  { id: '82e', f: '82', what: '14ga lap edge, fillet 3 (over-welded note)', sel: LAP82, type: 'fillet', params: { leg1: 3, leg2: 3 }, exp: { pieces: 1, len: 80, thin: true } },
  { id: '82f', f: '82', what: '14ga lap edge, 4 spaced tacks', sel: LAP82, type: 'tack', params: { placement: 'spaced', count: 4 }, exp: { pieces: 4 } },
  // 83 saddle with both pipes' faces split in halves (F-66 harder)
  { id: '83a', f: '83', what: 'Saddle loop (split halves), fillet 5 all round', sel: SAD, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 193.2 } },
  { id: '83b', f: '83', what: 'Saddle, 4 spaced tacks', sel: SAD, type: 'tack', params: { placement: 'spaced', count: 4 }, exp: { pieces: 4 } },
  { id: '83c', f: '83', what: 'Saddle, 4 stitches by degrees, 20 long', sel: SAD, type: 'stitch', params: { angular: true, angCount: 4, angEven: true, stitchLen: 20, leg1: 5, leg2: 5 }, exp: { pieces: 4, len: 80 } },
  { id: '83d', f: '83', what: 'Saddle stitch 25 @ 60', sel: SAD, type: 'stitch', params: { stitchLen: 25, pitch: 60, leg1: 5, leg2: 5 }, exp: { pieces: [3, 4] } },
  // 84 weld modeled as a solid ring bead overlapping both parts 0.1 mm (F-68 harder)
  { id: '84a', f: '84', what: 'Stub A under the modeled ring bead: clear refusal (weld already modeled)', sel: STUB(1, -60), type: 'fillet', params: { leg1: 6, leg2: 6 }, exp: { err: true, errRe: 'modeled|weld body|bead body', nParts: 4 } },
  { id: '84b', f: '84', what: 'Stub B (plain), fillet 6 all round', sel: STUB(3, 60), type: 'fillet', params: { leg1: 6, leg2: 6 }, exp: { pieces: 1, len: 189.4 } },
  { id: '84c', f: '84', what: 'Stub B, 4 spaced tacks', sel: STUB(3, 60), type: 'tack', params: { placement: 'spaced', count: 4 }, exp: { pieces: 4 } },
];
