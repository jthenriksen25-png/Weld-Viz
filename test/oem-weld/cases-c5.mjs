// Stress cycle 5 (2026-12-25) cases, parts in testdata/oem/cycle-2026-12-25/ (7 of 10 with CAD-modeling defects).
// Expectations written BEFORE running (docs/oem-weld-issues.md, "Stress cycle 5"). Same pass rules as cases-c4.mjs, plus:
//   exp.info = regex the weld's info line must match; exp.gap = minimum root gap the weld reports as bridged
const G = (pi, cond, min = 0, max = 1e9) => `__weld.S.parts[${pi}].chains.filter(c=>{if(c.length<=${min}||c.length>=${max})return false;for(let i=0;i<c.n;i++){const q=[c.pts[3*i],c.pts[3*i+1],c.pts[3*i+2]];if(!(${cond}))return false}return true}).map(c=>c.key)`;
const GA = (cond, min = 0) => `__weld.S.parts.flatMap((p)=>p.chains.filter(c=>{if(c.length<=${min})return false;for(let i=0;i<c.n;i++){const q=[c.pts[3*i],c.pts[3*i+1],c.pts[3*i+2]];if(!(${cond}))return false}return true}).map(c=>c.key))`;
const NT = (pi, p) => `(()=>{const k=__T.chainsAt(${pi}, ${JSON.stringify(p)}, 0.2);return [...k, ...__weld.core.tangentRun(k)]})()`;
const ALL = (...s) => `[${s.map((x) => '...' + x).join(',')}]`;
// gusset edge on the 10ga bracket's inner surface: foot top z=16.12, wall y=3.42, inner bend R3.42 about (y 6.84, z 19.54)
const ONBR = 'Math.abs(q[1]-3.42)<0.1||Math.abs(q[2]-16.12)<0.1||Math.abs(Math.hypot(q[1]-6.84,q[2]-19.54)-3.42)<0.1';
const OUTL = 'Math.abs(q[2]-10)<0.1&&Math.hypot(Math.max(Math.abs(q[0])-100,0),Math.max(Math.abs(q[1])-50,0))>19.5';
export const CASES = [
  // 45 doubler tab flush on the wall back, S-shaped bottom edge, written as a 2nd lump of the bracket body; gusset following the inner bend (F-19); sniped gusset (W-37)
  { id: '45a', f: '45', what: 'Doubler S-shaped bottom edge to the wall (flush lap), fillet 3', sel: G(2, 'Math.abs(q[1])<0.15&&q[2]>73&&q[2]<87&&q[0]>-80.1&&q[0]<-9.9'), type: 'fillet', params: { leg1: 3, leg2: 3 }, exp: { pieces: 1, len: 'keys' } },
  { id: '45b', f: '45', what: 'Doubler all around (S edge + ends + top), fillet 3', sel: G(2, 'Math.abs(q[1])<0.15'), type: 'fillet', params: { leg1: 3, leg2: 3 }, exp: { pieces: 1, len: 'keys' } },
  { id: '45c', f: '45', what: 'Gusset on the bend: foot + bend radius + wall run, fillet 5', sel: G(3, `Math.abs(q[0]-54.75)<0.1&&(${ONBR})`, 0, 100), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 179.0 } },
  { id: '45d', f: '45', what: 'Same run, stitch 30 @ 70 across the bend', sel: G(3, `Math.abs(q[0]-54.75)<0.1&&(${ONBR})`, 0, 100), type: 'stitch', params: { leg1: 5, leg2: 5, stitchLen: 30, pitch: 70 }, exp: { pieces: 3, len: 90 } },
  { id: '45e', f: '45', what: 'Gusset on the bend, both sides, fillet 6', sel: ALL(G(3, `Math.abs(q[0]-54.75)<0.1&&(${ONBR})`, 0, 100), G(3, `Math.abs(q[0]-45.25)<0.1&&(${ONBR})`, 0, 100)), type: 'fillet', exp: { pieces: 2, len: 358.0 } },
  { id: '45f', f: '45', what: 'Sniped gusset to wall (stops at the snipe), fillet 6', sel: G(4, 'Math.abs(q[0]+54.75)<0.1&&Math.abs(q[1]-3.42)<0.1'), type: 'fillet', exp: { pieces: 1, len: 78.5 } },
  { id: '45g', f: '45', what: 'Sniped gusset to foot, both sides, 3 spaced tacks each', sel: G(4, 'Math.abs(Math.abs(q[0]+50)-4.75)<0.1&&Math.abs(q[2]-16.12)<0.1', 20), type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 6 } },
  { id: '45h', f: '45', what: 'Foot tip lap fillet to base, 5', sel: G(1, 'Math.abs(q[1]-70)<0.1&&Math.abs(q[2]-12.7)<0.1'), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 200 } },
  // 46 snipe cut 0.05 mm short: a 0.05 mm tongue under the snipe on the same bottom edge (F-26 variant); wrap at the squared toe (W-38)
  { id: '46a', f: '46', what: 'Gusset bottom with 0.05 mm tongue under the snipe, fillet 6 (stops at the snipe)', sel: G(2, 'Math.abs(q[0]-4.75)<0.1&&Math.abs(q[2]-10)<0.02'), type: 'fillet', exp: { pieces: 1, len: 85 } },
  { id: '46b', f: '46', what: 'Both bottom edges + toe end, wrap around the toe, fillet 5', sel: ALL(G(2, 'Math.abs(Math.abs(q[0])-4.75)<0.1&&Math.abs(q[2]-10)<0.02', 50), G(2, 'Math.abs(q[1]-106.35)<0.1&&Math.abs(q[2]-10)<0.02')), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 179.5 } },
  { id: '46c', f: '46', what: 'Tongue side, 3 spaced tacks', sel: G(2, 'Math.abs(q[0]-4.75)<0.1&&Math.abs(q[2]-10)<0.02'), type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 3 } },
  { id: '46d', f: '46', what: 'Control: clean sniped gusset bottom, fillet 6', sel: G(3, 'Math.abs(q[0]-64.75)<0.1&&Math.abs(q[2]-10)<0.02'), type: 'fillet', exp: { pieces: 1, len: 85 } },
  { id: '46e', f: '46', what: 'Tongue gusset to upright, fillet 6', sel: G(2, 'Math.abs(q[0]-4.75)<0.1&&Math.abs(q[1]-6.35)<0.1'), type: 'fillet', exp: { pieces: 1, len: 95 } },
  { id: '46f', f: '46', what: 'Tongue side, stitch 25 @ 60', sel: G(2, 'Math.abs(q[0]-4.75)<0.1&&Math.abs(q[2]-10)<0.02'), type: 'stitch', params: { stitchLen: 25, pitch: 60 }, exp: { pieces: 2, len: 50 } },
  // 47 1/4in plate corners: flush corner over a 0.3 mm gap, half-open corner tilted 0.4 deg (gap 0 -> 1.4 mm) (W-25, F-06, F-02)
  { id: '47a', f: '47', what: 'Flush corner outside (0.3 mm gap), groove cap 8', sel: G(0, 'Math.abs(q[1])<0.1&&Math.abs(q[2]-6.35)<0.1'), type: 'groove', params: { width: 8 }, exp: { pieces: 1, len: 200, mid: [2, 6.5, 1.5] } },
  { id: '47b', f: '47', what: 'Flush corner inside, fillet 5 over the 0.3 mm gap', sel: G(1, 'Math.abs(q[1]-6.35)<0.1&&Math.abs(q[2]-6.65)<0.1'), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 200 } },
  { id: '47c', f: '47', what: 'Flush corner outside, 4 spaced tacks', sel: G(0, 'Math.abs(q[1])<0.1&&Math.abs(q[2]-6.35)<0.1'), type: 'tack', params: { leg1: 4, leg2: 4, placement: 'spaced', count: 4 }, exp: { pieces: 4 } },
  { id: '47d', f: '47', what: 'Half-open corner outside (tilted top), fillet 3', sel: G(2, 'Math.abs(q[1])<0.1&&Math.abs(q[2]-6.35)<0.1'), type: 'fillet', params: { leg1: 3, leg2: 3 }, exp: { pieces: 1, len: 200 } },
  { id: '47e', f: '47', what: 'Half-open corner inside (gap 0 -> 1.4 mm), fillet 5', sel: G(3, 'Math.abs(q[1]-3.175)<0.1&&q[2]>6.3&&q[2]<8'), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 200 } },
  { id: '47f', f: '47', what: 'Half-open outside, stitch 30 @ 80', sel: G(2, 'Math.abs(q[1])<0.1&&Math.abs(q[2]-6.35)<0.1'), type: 'stitch', params: { leg1: 3, leg2: 3, stitchLen: 30, pitch: 80 }, exp: { pieces: 3, len: 90 } },
  // 48 lap plate from a coarse DXF: polygon plug holes, polyline slot ends, 6-segment R20 corners (F-55 new)
  { id: '48a', f: '48', what: 'Plug, 24-gon hole (16 mm)', sel: G(1, 'Math.abs(q[2]-16)<0.1&&Math.hypot(q[0]+80,q[1])<8.1'), type: 'plug', opts: { loop: true }, exp: { pieces: 1 } },
  { id: '48b', f: '48', what: 'Plug, 12-gon hole (14 mm)', sel: G(1, 'Math.abs(q[2]-16)<0.1&&Math.hypot(q[0]+40,q[1])<7.1'), type: 'plug', opts: { loop: true }, exp: { pieces: 1 } },
  { id: '48c', f: '48', what: 'Slot with 8-segment ends, plug', sel: G(1, 'Math.abs(q[2]-16)<0.1&&q[0]>16.9&&q[0]<63.1&&Math.abs(q[1])<8.1'), type: 'plug', opts: { loop: true }, exp: { pieces: 1 } },
  { id: '48d', f: '48', what: 'Click one straight outline edge + Tangent edges = whole outline (faceted corners)', sel: NT(1, [0, -70, 10]), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 725.3 } },
  { id: '48e', f: '48', what: 'Outline all around (selected), fillet 5', sel: G(1, OUTL), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 725.3 } },
  { id: '48f', f: '48', what: 'Outline, 8 spaced tacks', sel: G(1, OUTL), type: 'tack', params: { placement: 'spaced', count: 8 }, exp: { pieces: 8 } },
  { id: '48g', f: '48', what: 'Plug, 24-gon hole picked on the hidden (base) side', sel: G(1, 'Math.abs(q[2]-10)<0.1&&Math.hypot(q[0]-90,q[1]-30)<8.1'), type: 'plug', opts: { loop: true }, exp: { pieces: 1 } },
  // 49 every face a B-spline surface (F-56 new)
  { id: '49a', f: '49', what: 'Upright front root (B-spline faces), fillet 6', sel: G(1, 'Math.abs(q[1]+6)<0.1&&Math.abs(q[2]-12)<0.1'), type: 'fillet', exp: { pieces: 1, len: 200 } },
  { id: '49b', f: '49', what: '3in pipe (B-spline cylinder) to base, all around, fillet 6', sel: G(2, 'Math.hypot(q[0],q[1]+65)>44&&Math.abs(q[2]-12)<0.1'), type: 'fillet', exp: { pieces: 1, len: 'keys' } },
  { id: '49c', f: '49', what: 'Upright back root, end at the gusset face (Flat face on a B-spline plane), fillet 6', sel: G(1, 'Math.abs(q[1]-6)<0.1&&Math.abs(q[2]-12)<0.1'), type: 'fillet', plane: { k: 'end', part: 3, p: [45, 30, 40], dir: [-1, 0.4, 0.4] }, exp: { pieces: 1, len: 145 } },
  { id: '49d', f: '49', what: 'Between 2 faces: upright front + base top (both B-spline planes), fillet 6', sel: `[]`, type: 'fillet', face: [[1, [-80, -6, 60], [0, -1, 0.3], 150], [0, [-80, -40, 12], [0, -0.5, 1], 150]], exp: { pieces: 1, len: 200 } },
  { id: '49e', f: '49', what: 'Between 2 faces: 20 mm bar (B-spline cylinder) + base top, flare-bevel 5', sel: `[]`, type: 'fillet', params: { leg1: 5, leg2: 5 }, face: [[4, [-80, 68.66, 17], [0, 1, 0.3], 80], [0, [-80, 85, 12], [0, 0.5, 1], 80]], exp: { pieces: 1, len: 120 } },
  { id: '49f', f: '49', what: 'Pipe, 4 spaced tacks', sel: G(2, 'Math.hypot(q[0],q[1]+65)>44&&Math.abs(q[2]-12)<0.1'), type: 'tack', params: { placement: 'spaced', count: 4 }, exp: { pieces: 4 } },
  // 50 weld edges drawn as nearly collinear sketch lines: 0.3 deg kink + 0.04 mm segment, 0.2 deg zig-zag (F-57 new)
  { id: '50a', f: '50', what: 'Rib bottom: click the tilted segment + Tangent edges = whole 200 mm, fillet 6', sel: NT(1, [50, -5, 10.262]), type: 'fillet', exp: { pieces: 1, len: 200 } },
  { id: '50b', f: '50', what: 'Rib bottom both sides via Tangent edges, fillet 6', sel: ALL(NT(1, [50, -5, 10.262]), NT(1, [50, 5, 10.262])), type: 'fillet', exp: { pieces: 2, len: 400 } },
  { id: '50c', f: '50', what: 'Control: one click, no tangent, flat segment only', sel: `__T.chainsAt(1, [-50, -5, 10], 0.2)`, type: 'fillet', exp: { pieces: 1, len: 100 } },
  { id: '50d', f: '50', what: 'Lap plate zig-zag edge: one click + Tangent edges, fillet 5', sel: NT(2, [-90, 40.1047, 10]), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 240 } },
  { id: '50e', f: '50', what: 'Zig-zag edge, stitch 40 @ 100', sel: NT(2, [-90, 40.1047, 10]), type: 'stitch', params: { leg1: 5, leg2: 5, stitchLen: 40, pitch: 100 }, exp: { pieces: 3, len: 120 } },
  { id: '50f', f: '50', what: 'Rib bottom one side via Tangent edges, 4 spaced tacks', sel: NT(1, [50, -5, 10.262]), type: 'tack', params: { placement: 'spaced', count: 4 }, exp: { pieces: 4 } },
  // 51 rib tilted 0.57 deg: 1 mm gap at one end, 1 mm into the base at the other (F-02 + F-03 harder)
  { id: '51a', f: '51', what: 'Rib bottom edge (gap half + buried half), fillet 6', sel: G(1, 'Math.abs(q[1]+5)<0.1&&q[2]<13.2&&q[2]>10.8'), type: 'fillet', exp: { pieces: 1, len: 200 } },
  { id: '51b', f: '51', what: 'Intersection line on the buried half, fillet 6', sel: GA('Math.abs(q[1]+5)<0.1&&Math.abs(q[2]-12)<0.05&&q[0]>-0.5', 20), type: 'fillet', exp: { pieces: 1, len: 100 } },
  { id: '51c', f: '51', what: 'Rib bottom both sides, stitch 30 @ 80', sel: G(1, 'Math.abs(Math.abs(q[1])-5)<0.1&&q[2]<13.2&&q[2]>10.8', 50), type: 'stitch', params: { stitchLen: 30, pitch: 80 }, exp: { pieces: 5, len: 150, note: 'corrected after the run: the gusset sits on the +y side at x -54..-46, so that side is 146 mm (2 stitches) + a 46 mm piece below the 50 mm selector minimum' } },
  { id: '51d', f: '51', what: 'Gusset to rib side, both sides, fillet 5', sel: G(2, 'Math.abs(Math.abs(q[0]+50)-4)<0.1&&Math.abs(q[1]-5)<0.1', 20), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 2, len: 116 } },
  { id: '51e', f: '51', what: 'Gusset to base, one side, fillet 5', sel: G(2, 'Math.abs(q[0]+46)<0.1&&Math.abs(q[2]-12)<0.1'), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 55 } },
  // 52 1in butt joints: double-V (W-16), single-J (W-17), PJP bevel (W-20)
  { id: '52a', f: '52', what: 'Double-V, top cap 16', sel: G(0, 'Math.abs(q[0]+7.755)<0.1&&Math.abs(q[2]-25.4)<0.1'), type: 'groove', params: { width: 16 }, exp: { pieces: 1, len: 200, mid: [0, 0, 1.5] } },
  { id: '52b', f: '52', what: 'Double-V, bottom cap 16', sel: G(0, 'Math.abs(q[0]+7.755)<0.1&&Math.abs(q[2])<0.1'), type: 'groove', params: { width: 16 }, exp: { pieces: 1, len: 200, mid: [0, 0, 1.5] } },
  { id: '52c', f: '52', what: 'Double-V top, BOTH bevel edges selected: one cap, not two', sel: ALL(G(0, 'Math.abs(q[0]+7.755)<0.1&&Math.abs(q[2]-25.4)<0.1'), G(1, 'Math.abs(q[0]-7.755)<0.1&&Math.abs(q[2]-25.4)<0.1')), type: 'groove', params: { width: 16 }, exp: { pieces: 1, len: 200, mid: [0, 0, 1.5] } },
  { id: '52d', f: '52', what: 'Single-J, top cap 18', sel: G(2, 'Math.abs(q[0]+11.662)<0.1&&Math.abs(q[2]-25.4)<0.1'), type: 'groove', params: { width: 18 }, exp: { pieces: 1, len: 200, mid: [0, -5.33, 2] } },
  { id: '52e', f: '52', what: 'PJP 45 deg bevel 12 deep, cap 16', sel: G(4, 'Math.abs(q[0]+12)<0.1&&Math.abs(q[2]-25.4)<0.1'), type: 'groove', params: { width: 16 }, exp: { pieces: 1, len: 200, mid: [0, -6, 2] } },
  { id: '52f', f: '52', what: 'Single-J root side back weld, cap 8', sel: G(2, 'Math.abs(q[0]+1)<0.1&&Math.abs(q[2])<0.1'), type: 'groove', params: { width: 8 }, exp: { pieces: 1, len: 200, mid: [0, 0, 1.5] } },
  { id: '52g', f: '52', what: 'Double-V top, intermittent groove 50 @ 120', sel: G(0, 'Math.abs(q[0]+7.755)<0.1&&Math.abs(q[2]-25.4)<0.1'), type: 'groove', params: { width: 16, stitch: true, stitchLen: 50, pitch: 120 }, exp: { pieces: 2, len: 100 } },
  // 53 fillet in a 3 mm root gap (W-13), contour flat / concave (W-10)
  { id: '53a', f: '53', what: 'Rib 3 mm off the base, fillet 8 (gap bridged, noted)', sel: G(1, 'Math.abs(q[1]+5)<0.1&&Math.abs(q[2]-15)<0.1'), type: 'fillet', params: { leg1: 8, leg2: 8 }, exp: { pieces: 1, len: 200, gap: 2.5 } },
  { id: '53b', f: '53', what: 'Rib 3 mm off the base, both sides, fillet 8', sel: G(1, 'Math.abs(Math.abs(q[1])-5)<0.1&&Math.abs(q[2]-15)<0.1', 50), type: 'fillet', params: { leg1: 8, leg2: 8 }, exp: { pieces: 2, len: 400 } },
  { id: '53c', f: '53', what: 'Concave contour fillet 8', sel: G(2, 'Math.abs(q[1]-40)<0.1&&Math.abs(q[2]-12)<0.1'), type: 'fillet', params: { leg1: 8, leg2: 8, convex: -0.2 }, exp: { pieces: 1, len: 200 } },
  { id: '53d', f: '53', what: 'Flat contour fillet 8', sel: G(2, 'Math.abs(q[1]-50)<0.1&&Math.abs(q[2]-12)<0.1'), type: 'fillet', params: { leg1: 8, leg2: 8, convex: 0 }, exp: { pieces: 1, len: 200 } },
  { id: '53e', f: '53', what: 'Rib in the gap, stitch 40 @ 100', sel: G(1, 'Math.abs(q[1]+5)<0.1&&Math.abs(q[2]-15)<0.1'), type: 'stitch', params: { leg1: 8, leg2: 8, stitchLen: 40, pitch: 100 }, exp: { pieces: 3, len: 120 } },
  // 54 countersunk plug holes (W-50 new), open-ended notch at the plate edge (W-51 new)
  { id: '54a', f: '54', what: 'Countersunk plug hole, top (22 mm) edge clicked', sel: G(1, 'Math.abs(q[2]-18)<0.1&&Math.hypot(q[0]+80,q[1])<11.1'), type: 'plug', opts: { loop: true }, exp: { pieces: 1 } },
  { id: '54b', f: '54', what: 'Countersunk plug hole, inner (14 mm) edge clicked', sel: G(1, 'Math.abs(q[2]-14)<0.1&&Math.hypot(q[0]+80,q[1])<7.1'), type: 'plug', opts: { loop: true }, exp: { pieces: 1 } },
  { id: '54c', f: '54', what: 'Countersunk plug, 50 % fill', sel: G(1, 'Math.abs(q[2]-18)<0.1&&Math.hypot(q[0]+40,q[1])<11.1'), type: 'plug', params: { fill: 50 }, opts: { loop: true }, exp: { pieces: 1 } },
  { id: '54d', f: '54', what: 'Open notch at the plate edge as a plug: clear refusal (notch weld not supported)', sel: G(1, 'Math.abs(q[2]-18)<0.1&&q[0]>79.9&&Math.abs(q[1])<7.1'), type: 'plug', opts: { loop: true }, exp: { err: 'any' } },
  { id: '54e', f: '54', what: 'Open notch, fillet along its 3 sides on the base, 5', sel: G(1, 'Math.abs(q[2]-10)<0.1&&q[0]>79.9&&Math.abs(q[1])<7.1'), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 94 } },
  { id: '54f', f: '54', what: 'Lap plate side lap fillet, 6', sel: G(1, 'Math.abs(q[1]+60)<0.1&&Math.abs(q[2]-10)<0.1'), type: 'fillet', exp: { pieces: 1, len: 240 } },
];
