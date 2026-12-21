// Stress cycle 3 (2026-12-21) cases, parts in testdata/oem/cycle-2026-12-21/. Expectations written BEFORE running (see
// docs/oem-weld-issues.md, section "Stress cycle 3"). Same pass rules as cases.mjs, plus:
//   exp.mid = [axis, value, tol]: centre of the bead's bounding box along axis (groove cap centred on the joint)
//   exp.access = 'tight' | 'enclosed' | false: torch-access note in the editor info line (false = must not be flagged)
// chains of part pi whose every point q satisfies cond (JS using q[0..2]), optionally with length in (min,max)
const G = (pi, cond, min = 0, max = 1e9) => `__weld.S.parts[${pi}].chains.filter(c=>{if(c.length<=${min}||c.length>=${max})return false;for(let i=0;i<c.n;i++){const q=[c.pts[3*i],c.pts[3*i+1],c.pts[3*i+2]];if(!(${cond}))return false}return true}).map(c=>c.key)`;
// the chain(s) a click near point p on part pi would give
const N = (pi, p) => `__T.chainsAt(${pi}, ${JSON.stringify(p)}, 0.2)`;
const NT = (pi, p) => `(()=>{const k=${N(pi, p)};return [...k, ...__weld.core.tangentRun(k)]})()`;
const bot = (pi, ax, v, z) => G(pi, `Math.abs(q[${ax}]-(${v}))<0.1&&Math.abs(q[2]-(${z}))<0.1`);
export const CASES = [
  // 25 nested channels, inner R9.42 outside vs outer R4.55 inside: crescent gap up to 2.0 mm at the bends (F-10)
  { id: '25a', f: '25', what: 'Outer channel flange tips to inner channel (lap), both sides, fillet 6', sel: G(1, 'Math.abs(Math.abs(q[1])-50)<0.1&&Math.abs(q[2]-45)<0.1'), type: 'fillet', exp: { pieces: 2, len: 600 } },
  { id: '25b', f: '25', what: 'Outer channel end (x=150) across the U, over both crescent gaps, fillet 6', sel: G(1, 'Math.abs(q[0]-150)<0.1&&Math.abs(q[1])<50.5&&q[2]>-0.5'), type: 'fillet', exp: { pieces: 1, len: 186.1, note: 'bridges the 2.0 mm crescent at the bends' } },
  { id: '25c', f: '25', what: 'One flange tip, stitch 40 @ 100', sel: G(1, 'Math.abs(q[1]-50)<0.1&&Math.abs(q[2]-45)<0.1'), type: 'stitch', params: { stitchLen: 40, pitch: 100 }, exp: { pieces: 4, len: 160, note: 'was 3/120: the app welds both ends and rounds the stitch count to the nearest pitch (300-40)/100=2.6 -> 4 stitches at 86.7 (see issue log)' } },
  { id: '25d', f: '25', what: 'Outer channel other end (x=-150), fillet 5', sel: G(1, 'Math.abs(q[0]+150)<0.1&&Math.abs(q[1])<50.5&&q[2]>-0.5'), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 186.1 } },
  // 26 groove butt joints: square groove 2 mm opening; single-V 60 deg, 3 mm opening, on a backing bar
  { id: '26a', f: '26', what: 'Square groove, 1/4in plates, 2 mm gap, click plate A top edge, cap 10', sel: bot(0, 0, -1, 6.35), type: 'groove', params: { width: 10 }, exp: { pieces: 1, len: 200, mid: [0, 0, 1], note: 'cap centred on the gap, not on the clicked edge' } },
  { id: '26b', f: '26', what: 'Single-V 60 deg, click plate A bevel top edge, cap 20', sel: bot(2, 0, -7.909, 12.7), type: 'groove', params: { width: 20 }, exp: { pieces: 1, len: 200, mid: [0, 0, 1.5], note: 'cap centred over the 15.8 mm V opening' } },
  { id: '26c', f: '26', what: 'Single-V, click plate B bevel top edge, cap 20', sel: bot(3, 0, 7.909, 12.7), type: 'groove', params: { width: 20 }, exp: { pieces: 1, len: 200, mid: [0, 0, 1.5] } },
  { id: '26d', f: '26', what: 'Backing bar to plate undersides, both sides (overhead), fillet 5', sel: G(4, 'Math.abs(Math.abs(q[0])-12.7)<0.1&&Math.abs(q[2])<0.1'), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 2, len: 400 } },
  { id: '26e', f: '26', what: 'Square groove, stitch 50 @ 100', sel: bot(0, 0, -1, 6.35), type: 'groove', params: { width: 10, stitch: true, stitchLen: 50, pitch: 100 }, exp: { pieces: 3, len: 150, mid: [0, 0, 1], note: 'was 2/100, same stitch rule as 25c' } },
  // 27 saw cuts at 88.5 deg: HSS gap 0..2.0, pipe gap 0..1.6 (F-23)
  { id: '27a', f: '27', what: 'HSS 3x3 cut out of square, all around, fillet 6', sel: G(1, 'Math.max(Math.abs(q[0]+70),Math.abs(q[1]))>33&&q[2]<16'), type: 'fillet', exp: { pieces: 1, len: 'keys', note: 'about 283 mm, bridges 0-2 mm' } },
  { id: '27b', f: '27', what: '2in pipe cut out of square, all around, fillet 6', sel: G(2, 'Math.hypot(q[0]-80,q[1])>29&&q[2]<16'), type: 'fillet', exp: { pieces: 1, len: 'keys' } },
  { id: '27c', f: '27', what: 'HSS 4 tacks', sel: G(1, 'Math.max(Math.abs(q[0]+70),Math.abs(q[1]))>33&&q[2]<16'), type: 'tack', params: { placement: 'spaced', count: 4 }, exp: { pieces: 4, len: 48 } },
  { id: '27d', f: '27', what: 'Pipe, 3 stitches by degrees, 30 long', sel: G(2, 'Math.hypot(q[0]-80,q[1])>29&&q[2]<16'), type: 'stitch', params: { angular: true, angCount: 3, angEven: true, stitchLen: 30 }, exp: { pieces: 3, len: 90 } },
  // 28 crossing member without snipe (F-30), gussets 10 mm apart (F-31)
  { id: '28a', f: '28', what: 'Web to base, stiffener side: square-corner stiffener sits across the joint, fillet 6', sel: bot(1, 1, 6.35, 12.7), type: 'fillet', exp: { pieces: 2, len: 370.5, note: 'weld stops at both faces of the stiffener, not through it' } },
  { id: '28b', f: '28', what: 'Web to base, gusset side (two gussets cross the joint), fillet 6', sel: bot(1, 1, -6.35, 12.7), type: 'fillet', exp: { pieces: 3, len: 361 } },
  { id: '28c', f: '28', what: 'Facing bottom edges of the two gussets 10 mm apart, fillet 6', sel: `[...${bot(3, 0, 84.75, 12.7)}, ...${bot(4, 0, 94.75, 12.7)}]`, type: 'fillet', exp: { pieces: 2, len: 160 } },
  { id: '28d', f: '28', what: 'Stiffener +x face bottom edge to base, fillet 6', sel: bot(2, 0, -75.25, 12.7), type: 'fillet', exp: { pieces: 1, len: 80 } },
  { id: '28e', f: '28', what: 'Stiffener +x face vertical edge to web, fillet 6', sel: G(2, 'Math.abs(q[0]+75.25)<0.1&&Math.abs(q[1]-6.35)<0.1'), type: 'fillet', exp: { pieces: 1, len: 100 } },
  // 29 feather edge 0.5 mm (F-32), open hem as the weld joint (F-18)
  { id: '29a', f: '29', what: 'Feather (0.5 mm) edge of the wear plate to base, fillet 6', sel: bot(1, 1, -90, 6.35), type: 'fillet', exp: { pieces: 1, len: 200, thin: true, note: 'bead builds, over-welded note' } },
  { id: '29b', f: '29', what: 'Feather edge, stitch 30 @ 100, leg 5', sel: bot(1, 1, -90, 6.35), type: 'stitch', params: { leg1: 5, leg2: 5, stitchLen: 30, pitch: 100 }, exp: { pieces: [2, 3] } },
  { id: '29c', f: '29', what: 'Hem fold to base via Between 2 faces (flare-bevel), 3', sel: `[]`, type: 'fillet', params: { leg1: 3, leg2: 3 }, face: [[2, [-102.725, 100, 8.26], [-1, 0, 0.15], 60], [0, [-130, 100, 6.35], [-0.3, 0, 1]]], exp: { pieces: 1, len: 160, lenTol: 0.03 } },
  { id: '29d', f: '29', what: 'Hemmed sheet square end (x=50) lap to base, fillet 2', sel: bot(2, 0, 50, 6.35), type: 'fillet', params: { leg1: 2, leg2: 2 }, exp: { pieces: 1, len: 160 } },
  // 30 walls overlapping 1T at the corner (missing corner relief, F-14)
  { id: '30a', f: '30', what: 'Inside corner (edge of neither part) via Between 2 faces, fillet 6', sel: `[]`, type: 'fillet', face: [[1, [0, -96.58, 60], [0, 1, 0.3]], [2, [-96.58, 0, 60], [1, 0, 0.3]]], exp: { pieces: 1, len: 100, lenTol: 0.05 } },
  { id: '30b', f: '30', what: 'Wall A inside bottom edge, runs into wall B at the corner, fillet 6', sel: bot(1, 1, -96.58, 12.7), type: 'fillet', exp: { pieces: 1, len: 196.6, note: 'stops at wall B (the corner end is inside B)' } },
  { id: '30c', f: '30', what: 'Wall B inside bottom edge, fillet 6', sel: bot(2, 0, -96.58, 12.7), type: 'fillet', exp: { pieces: 1, len: 196.6 } },
  { id: '30d', f: '30', what: 'Wall A outside bottom edge (B flush beside it at the corner), fillet 6', sel: bot(1, 1, -100, 12.7), type: 'fillet', exp: { pieces: 1, len: 200 } },
  // 31 plug / slot in a formed angle (oval hole near the bend, F-16), doubler all around + plugs (W-42)
  { id: '31a', f: '31', what: 'Round plug, 14 mm hole in 7ga angle', sel: G(1, 'Math.abs(q[2]-12.7)<0.1&&Math.hypot(q[0]+60,q[1]+20)<7.1'), type: 'plug', opts: { loop: true }, exp: { pieces: 1 } },
  { id: '31b', f: '31', what: 'Plug in the oval hole stretched by the bend (14 x 16.5)', sel: G(1, 'Math.abs(q[2]-12.7)<0.1&&Math.hypot(q[0]/7,(q[1]-21)/8.25)<1.02'), type: 'plug', opts: { loop: true }, exp: { pieces: 1 } },
  { id: '31c', f: '31', what: 'Slot weld 14 x 40', sel: G(1, 'Math.abs(q[2]-12.7)<0.1&&q[0]>39&&q[0]<81&&q[1]>-28&&q[1]<-12'), type: 'plug', opts: { loop: true }, exp: { pieces: 1 } },
  { id: '31d', f: '31', what: 'Doubler all around, fillet 6', sel: G(2, 'Math.abs(q[2]-12.7)<0.1&&(Math.abs(q[0]-120)<0.1||Math.abs(q[0]-300)<0.1||Math.abs(Math.abs(q[1])-60)<0.1)'), type: 'fillet', exp: { pieces: 1, len: 600 } },
  { id: '31e', f: '31', what: 'Doubler, both 18 mm plugs in one weld', sel: G(2, 'Math.abs(q[2]-12.7)<0.1&&(Math.hypot(q[0]-180,q[1])<9.1||Math.hypot(q[0]-240,q[1])<9.1)'), type: 'plug', exp: { pieces: 2 } },
  { id: '31f', f: '31', what: 'Angle toe to base (lap), fillet 5', sel: bot(1, 1, -60, 12.7), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 200 } },
  // 32 4 m bar with a small clip (F-37), split line on a weld edge (F-41), micro-joint nubs (F-42)
  { id: '32a', f: '32', what: 'Small clip at the end of a 4 m bar, 2 tacks, leg 3', sel: bot(1, 1, -20, 12.7), type: 'tack', params: { leg1: 3, leg2: 3, placement: 'spaced', count: 2 }, exp: { pieces: 2, len: 24 } },
  { id: '32b', f: '32', what: 'Clip both long sides, fillet 3', sel: `[...${bot(1, 1, -20, 12.7)}, ...${bot(1, 1, -14, 12.7)}]`, type: 'fillet', params: { leg1: 3, leg2: 3 }, exp: { pieces: 2, len: 100 } },
  { id: '32c', f: '32', what: 'Plate with a split line at mid length: click the left half of the bottom edge, fillet 6', sel: N(2, [-150, 20, 12.7]), type: 'fillet', exp: { pieces: 1, len: 600, note: 'one straight edge to the shop: the click takes the whole edge' } },
  { id: '32d', f: '32', what: 'Split-line plate, click + Tangent edges', sel: NT(2, [-150, 20, 12.7]), type: 'fillet', exp: { pieces: 1, len: 600 } },
  { id: '32e', f: '32', what: 'Plate on two 0.4 mm micro-joint nubs, one side, all bottom edges, fillet 6', sel: bot(3, 1, -4.75, 13.1), type: 'fillet', exp: { pieces: [1, 3], len: 296, note: 'bridges the 0.4 mm gap; welding over the 2 mm nubs is fine' } },
  { id: '32f', f: '32', what: 'Nub plate both sides, fillet 5', sel: `[...${bot(3, 1, -4.75, 13.1)}, ...${bot(3, 1, 4.75, 13.1)}]`, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: [2, 6], len: 592 } },
  // 33 torch access: 20 mm wide x 100 deep slot (F-27), inside a closed box (F-28)
  { id: '33a', f: '33', what: 'Root of the 20 mm x 100 mm slot (plate 1 inner face), fillet 6', sel: bot(1, 1, -20.5, 12.7), type: 'fillet', exp: { pieces: 1, len: 300, access: 'tight', note: 'bead builds + "torch access tight" note' } },
  { id: '33b', f: '33', what: 'Plate 1 outer face (open side), fillet 6', sel: bot(1, 1, -30, 12.7), type: 'fillet', exp: { pieces: 1, len: 300, access: false } },
  { id: '33c', f: '33', what: 'Inside a closed box (lid on), inside loop, fillet 5', sel: G(3, 'Math.abs(q[2]-12.7)<0.1&&Math.abs(q[0])<44&&q[1]>46&&q[1]<134'), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 349.2, access: 'enclosed', note: 'note: no access, weld is inside a closed part' } },
  { id: '33d', f: '33', what: 'Closed box outside loop, fillet 6', sel: G(3, 'Math.abs(q[2]-12.7)<0.1&&(Math.abs(Math.abs(q[0])-50)<0.1||Math.abs(q[1]-40)<0.1||Math.abs(q[1]-140)<0.1)'), type: 'fillet', exp: { pieces: 1, len: 400, access: false } },
  { id: '33e', f: '33', what: 'Slot root, plate 2 side, stitch 50 @ 100', sel: bot(2, 1, -0.5, 12.7), type: 'stitch', params: { stitchLen: 50, pitch: 100 }, exp: { pieces: 4, len: 200, access: 'tight', note: 'was 3/150, same stitch rule as 25c' } },
  // 34 nut tacks (W-45), edge/flange weld on flush 14ga flanges (W-31), flush tube end cap corner weld (W-48)
  { id: '34a', f: '34', what: 'Hex nut, 3 tacks, leg 3', sel: G(1, 'Math.abs(q[2]-12.7)<0.1&&Math.hypot(q[0]+120,q[1]+60)>7'), type: 'tack', params: { leg1: 3, leg2: 3, placement: 'spaced', count: 3 }, exp: { pieces: 3, len: 36 } },
  { id: '34b', f: '34', what: 'Hex nut all around, fillet 3', sel: G(1, 'Math.abs(q[2]-12.7)<0.1&&Math.hypot(q[0]+120,q[1]+60)>7'), type: 'fillet', params: { leg1: 3, leg2: 3 }, exp: { pieces: 1, len: 62.4 } },
  { id: '34c', f: '34', what: 'Flush 14ga flanges back to back, edge weld on top (groove cap 5)', sel: G(2, 'Math.abs(q[1])<0.1&&Math.abs(q[2]-80)<0.1'), type: 'groove', params: { width: 5 }, exp: { pieces: 1, len: 150, mid: [1, 0, 0.5] } },
  { id: '34d', f: '34', what: 'Flush flange edge with a fillet (wrong type)', sel: G(2, 'Math.abs(q[1])<0.1&&Math.abs(q[2]-80)<0.1'), type: 'fillet', params: { leg1: 3, leg2: 3 }, exp: { err: 'any' } },
  { id: '34e', f: '34', what: 'Flush tube end cap, outside corner weld all around (groove cap 6)', sel: G(5, 'Math.abs(q[2]-112.7)<0.1'), type: 'groove', params: { width: 6 }, exp: { pieces: 1, len: 186.9 } },
  { id: '34f', f: '34', what: 'Flush tube cap with a fillet (no corner to sit in)', sel: G(5, 'Math.abs(q[2]-112.7)<0.1'), type: 'fillet', exp: { err: 'any' } },
  { id: '34g', f: '34', what: 'Flush tube cap, 4 tacks on the outside corner', sel: G(5, 'Math.abs(q[2]-112.7)<0.1'), type: 'tack', params: { leg1: 3, leg2: 3, placement: 'spaced', count: 4 }, exp: { pieces: 4, len: 48, note: 'tacks on an outside corner are normal shop practice (no wrong-type error)' } },
];
