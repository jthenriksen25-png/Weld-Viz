// Stress cycle 2 (2026-12-19) cases, parts in testdata/oem/cycle-2026-12-19/. Expectations written BEFORE running (see
// docs/oem-weld-issues.md, section "Stress cycle 2"). Same pass rules as cases.mjs.
const tan = (k) => `[${JSON.stringify(k)}, ...__weld.core.tangentRun([${JSON.stringify(k)}])]`;
// chains of part pi whose every point q satisfies cond (JS using q[0..2]), optionally with length in (min,max)
const G = (pi, cond, min = 0, max = 1e9) => `__weld.S.parts[${pi}].chains.filter(c=>{if(c.length<=${min}||c.length>=${max})return false;for(let i=0;i<c.n;i++){const q=[c.pts[3*i],c.pts[3*i+1],c.pts[3*i+2]];if(!(${cond}))return false}return true}).map(c=>c.key)`;
export const CASES = [
  // 14 skewed T (web leans 20 deg toward -y: acute 70 deg side is -y), assembly 0.3 deg off the grid
  { id: '14a', f: '14', what: 'Skewed T acute (70 deg) side, fillet 6', sel: `['1:6']`, type: 'fillet', exp: { pieces: 1, len: 280 } },
  { id: '14b', f: '14', what: 'Skewed T obtuse (110 deg) side, fillet 6', sel: `['1:2']`, type: 'fillet', exp: { pieces: 1, len: 280 } },
  { id: '14c', f: '14', what: 'Both sides, unequal legs 8 x 6', sel: `['1:2','1:6']`, type: 'fillet', params: { leg1: 8, leg2: 6, equal: false }, exp: { pieces: 2, len: 560 } },
  { id: '14d', f: '14', what: 'All around incl. end returns (boxing), fillet 6', sel: `['1:1','1:2','1:6','1:9']`, type: 'fillet', exp: { pieces: 1, len: 580.2, note: 'closed loop wrapping both 10.1 mm ends' } },
  { id: '14e', f: '14', what: 'Acute side stitch 40 @ 100', sel: `['1:6']`, type: 'stitch', params: { stitchLen: 40, pitch: 100 }, exp: { pieces: 3, len: 120 } },
  { id: '14f', f: '14', what: 'Acute side fillet 10 (big leg in the 70 deg corner)', sel: `['1:6']`, type: 'fillet', params: { leg1: 10, leg2: 10 }, exp: { pieces: 1, len: 280, note: 'bead stays out of web and base' } },
  // 15 springback (91.5 deg leg, tapered gap ~0.5-2.5 to a square gusset) + R0 sharp angle
  { id: '15a', f: '15', what: 'Gusset vertical edges to the 91.5 deg leg (tapered gap), fillet 6 both sides', sel: `['2:8','2:11']`, type: 'fillet', exp: { pieces: 2, len: 130, note: 'bead bridges the opening gap up the leg' } },
  { id: '15b', f: '15', what: 'Gusset bottom edges to the horizontal leg, fillet 6', sel: `['2:1','2:3']`, type: 'fillet', exp: { pieces: 2, len: 110 } },
  { id: '15c', f: '15', what: 'R0 angle outer heel to base, fillet 5', sel: `['3:0']`, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 200 } },
  { id: '15d', f: '15', what: 'R0 angle toe to base, stitch 25 @ 75', sel: `['3:5']`, type: 'stitch', params: { leg1: 5, leg2: 5, stitchLen: 25, pitch: 75 }, exp: { pieces: 3, len: 75 } },
  { id: '15e', f: '15', what: 'Springback angle toe to base, fillet 5', sel: `['1:4']`, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 200 } },
  { id: '15f', f: '15', what: 'Springback angle heel (bend radius) to base via Between 2 faces, flare-bevel 5', sel: `[]`, type: 'fillet', params: { leg1: 5, leg2: 5 }, face: [[1, [0, -1.73, 18.7], [0, -1, 0.15], 35], [0, [0, -20, 12.7], [0, -0.3, 1], 35]], exp: { pieces: 1, len: 200, lenTol: 0.03 } },
  // 16 1in plasma plate with 2 deg kerf taper (gap 0 one side, 0.9 the other); cleat with a pierce nick
  { id: '16a', f: '16', what: 'Kerf-tapered 1in plate, touching side, fillet 8', sel: `['1:11']`, type: 'fillet', params: { leg1: 8, leg2: 8 }, exp: { pieces: 1, len: 239.9 } },
  { id: '16b', f: '16', what: 'Kerf-tapered plate, open side (0.9 mm gap), fillet 8', sel: `['1:8']`, type: 'fillet', params: { leg1: 8, leg2: 8 }, exp: { pieces: 1, len: 238.2 } },
  { id: '16c', f: '16', what: 'Kerf-tapered plate all around, fillet 8', sel: `['1:8','1:9','1:10','1:11']`, type: 'fillet', params: { leg1: 8, leg2: 8 }, exp: { pieces: 1, len: 'keys' } },
  { id: '16d', f: '16', what: 'Cleat one side, both straight runs either side of the R1.5 pierce nick, fillet 6', sel: `['2:2','2:10']`, type: 'fillet', exp: { pieces: [1, 2], len: 98.5, lenTol: 0.04, note: 'shop welds over the nick; 2 pieces with a 3 mm skip is acceptable' } },
  { id: '16e', f: '16', what: 'Kerf plate open side, stitch 50 @ 150', sel: `['1:8']`, type: 'stitch', params: { leg1: 8, leg2: 8, stitchLen: 50, pitch: 150 }, exp: { pieces: 2, len: 100 } },
  // 17 bump-formed shell (10 deg facets) + true-arc rib (gap 0..1.2); DXF-faceted wall (10 straight segments)
  { id: '17a', f: '17', what: 'True-arc rib to bump-formed shell, both sides, fillet 6', sel: `['1:8','1:11']`, type: 'fillet', exp: { pieces: 2, len: 1176, note: 'bridges the 0-1.2 mm facet gap' } },
  { id: '17b', f: '17', what: 'Rib one side, stitch 50 @ 150', sel: `['1:8']`, type: 'stitch', params: { stitchLen: 50, pitch: 150 }, exp: { pieces: 5, len: 250 } },
  { id: '17c', f: '17', what: 'Faceted wall outside: click one facet + Tangent edges', sel: tan('3:6'), type: 'fillet', exp: { pieces: 1, len: 240.4, note: 'shop sees one curve; tangent run should take the 9 deg facet kinks' } },
  { id: '17d', f: '17', what: 'Faceted wall outside, all 10 facets selected, fillet 6', sel: G(3, 'Math.abs(q[2])<0.1&&Math.hypot(q[0]-75,q[1]+295)>152', 20, 30), type: 'fillet', exp: { pieces: 1, len: 240.4 } },
  { id: '17e', f: '17', what: 'Faceted wall inside facets, stitch 30 @ 60, leg 5', sel: G(3, 'Math.abs(q[2])<0.1&&Math.hypot(q[0]-75,q[1]+295)<148', 20, 30), type: 'stitch', params: { leg1: 5, leg2: 5, stitchLen: 30, pitch: 60 }, exp: { pieces: [3, 5] } },
  // 18 bad copes on a 5in header
  { id: '18a', f: '18', what: '2in branch coped for a 4in header (gap 0 sides, 1.8 crown), fillet 6', sel: `['1:0']`, type: 'fillet', exp: { pieces: 1, len: 193.1 } },
  { id: '18b', f: '18', what: '1-1/2in branch, cope 5 deg off, fillet 8', sel: `['2:0']`, type: 'fillet', params: { leg1: 8, leg2: 8 }, exp: { pieces: 1, len: 152.8 } },
  { id: '18c', f: '18', what: 'Wrong-OD cope, 4 stitches by degrees, 25 long', sel: `['1:0']`, type: 'stitch', params: { angular: true, angCount: 4, angEven: true, stitchLen: 25 }, exp: { pieces: 4, len: 100 } },
  { id: '18d', f: '18', what: 'Skewed cope, 4 tacks', sel: `['2:0']`, type: 'tack', params: { placement: 'spaced', count: 4 }, exp: { pieces: 4, len: 48 } },
  { id: '18e', f: '18', what: 'Wrong-OD cope, fillet 10', sel: `['1:0']`, type: 'fillet', params: { leg1: 10, leg2: 10 }, exp: { pieces: 1, len: 193.1 } },
  // 19 bowed lap (lifts 1.5 mid), flat bar on 0.3 dross line, 14ga sheet lap
  { id: '19a', f: '19', what: 'Bowed lap edge (gap 0 at ends, 1.5 mid), fillet 6', sel: `['1:11']`, type: 'fillet', exp: { pieces: 1, len: 300 } },
  { id: '19b', f: '19', what: 'Bowed lap edge, stitch 50 @ 125', sel: `['1:11']`, type: 'stitch', params: { stitchLen: 50, pitch: 125 }, exp: { pieces: 3, len: 150 } },
  { id: '19c', f: '19', what: 'Flat bar on 0.3 mm dross gap, both sides, fillet 5', sel: `['2:2','2:4']`, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 2, len: 400 } },
  { id: '19d', f: '19', what: '14ga sheet lap seal weld, fillet 2', sel: `['3:2']`, type: 'fillet', params: { leg1: 2, leg2: 2 }, exp: { pieces: 1, len: 300 } },
  { id: '19e', f: '19', what: 'Bowed lap both edges, stop 25 short of each end', sel: `['1:8','1:11']`, type: 'fillet', params: { startOff: 25, endOff: 25 }, exp: { pieces: 2, len: 500 } },
  // 20 interference (gusset sunk 0.5 in base, 1 into upright) + duplicate gusset bodies
  { id: '20a', f: '20', what: 'Sunk gusset bottom edges (0.5 into base), fillet 6', sel: `['2:0','2:5']`, type: 'fillet', exp: { pieces: 2, len: 170, note: 'bead on the base surface, not buried' } },
  { id: '20b', f: '20', what: 'Gusset vertical edges overlapping the upright 1 mm, fillet 6', sel: `['2:8','2:11']`, type: 'fillet', exp: { pieces: 2, len: 170 } },
  { id: '20c', f: '20', what: 'Duplicate gusset (2 coincident bodies) bottom edges, fillet 6', sel: `['3:1','3:3']`, type: 'fillet', exp: { pieces: 2, len: 170, note: 'the copy must not count as the mate' } },
  { id: '20d', f: '20', what: 'Duplicate gusset vertical edges to upright, fillet 6', sel: `['3:9','3:10']`, type: 'fillet', exp: { pieces: 2, len: 170 } },
  // 21 floating clip, oversize fillet on 14ga, 3/16in plate in a mm model
  { id: '21a', f: '21', what: 'Clip floating 8 mm above the base, bottom edges', sel: G(1, 'Math.abs(q[2]-20.7)<0.1', 60), type: 'fillet', exp: { err: 'any', note: 'clear "nothing to weld to" message, no bead in the air' } },
  { id: '21b', f: '21', what: '14ga (1.9 mm) angle toe, fillet 10 (over-welded thin stock)', sel: `['2:5']`, type: 'fillet', params: { leg1: 10, leg2: 10 }, exp: { pieces: 1, len: 120, thin: true, note: 'warning: leg bigger than the sheet (bead still shown). Was exp.err; the note is shown in the info line instead of the error list (see issue log)' } },
  { id: '21c', f: '21', what: '14ga angle toe, fillet 2', sel: `['2:5']`, type: 'fillet', params: { leg1: 2, leg2: 2 }, exp: { pieces: 1, len: 120 } },
  { id: '21d', f: '21', what: '3/16in plate both sides, fillet 3/16 (4.7625)', sel: `['3:2','3:4']`, type: 'fillet', params: { leg1: 4.7625, leg2: 4.7625 }, exp: { pieces: 2, len: 240 } },
  { id: '21e', f: '21', what: '3/16in plate, stitch 1 @ 3 in (25.4 @ 76.2)', sel: `['3:2']`, type: 'stitch', params: { leg1: 4.7625, leg2: 4.7625, stitchLen: 25.4, pitch: 76.2 }, exp: { pieces: 2, len: 50.8 } },
  // 22 tab shifted 1 mm in an oversize slot (0 / 2 mm), line-to-line slot
  { id: '22a', f: '22', what: 'Tab plate bottom, gap side (y=0), all segments between the tabs, fillet 6', sel: G(1, 'Math.abs(q[1])<0.1&&Math.abs(q[2]-12.7)<0.1'), type: 'fillet', exp: { pieces: 3, len: 180, lenTol: 0.04, note: 'stops at each tab; spans the 2 mm slot opening' } },
  { id: '22b', f: '22', what: 'Tab plate bottom, other side (y=9.5), fillet 6', sel: G(1, 'Math.abs(q[1]-9.5)<0.1&&Math.abs(q[2]-12.7)<0.1'), type: 'fillet', exp: { pieces: 3, len: 180, lenTol: 0.04 } },
  { id: '22c', f: '22', what: 'Middle run between the tabs (y=0), stitch 25 @ 50', sel: G(1, 'Math.abs(q[1])<0.1&&Math.abs(q[2]-12.7)<0.1', 100), type: 'stitch', params: { stitchLen: 25, pitch: 50 }, exp: { pieces: 3, len: 75 } },
  { id: '22d', f: '22', what: 'y=9.5 side, main runs only, 2 tacks each', sel: G(1, 'Math.abs(q[1]-9.5)<0.1&&Math.abs(q[2]-12.7)<0.1', 10), type: 'tack', params: { placement: 'spaced', count: 2 }, exp: { pieces: 4, len: 72, note: 'was 6: two 12 mm tacks cannot fit apart on a 24 mm run; one weld over each short run, 2 tacks on the 128 run (see issue log)' } },
  // 23 stiffener with 1x45 edge breaks on every edge, corner clips, three sides; web stop-short
  { id: '23a', f: '23', what: 'Chamfered stiffener: the visible bottom edge (1 mm up, on the edge break), fillet 6', sel: `['3:17']`, type: 'fillet', exp: { pieces: 1, len: 79, note: 'bead reaches the base across the edge break' } },
  { id: '23b', f: '23', what: 'Chamfered stiffener: the contact (root) edge, fillet 6', sel: `['3:0']`, type: 'fillet', exp: { pieces: 1, len: 80 } },
  { id: '23c', f: '23', what: 'Stiffener three sides (base, web, shelf), visible edges, fillet 6', sel: `['3:17','3:33','3:35']`, type: 'fillet', exp: { pieces: 3, len: 'keys', note: 'stops at both corner clips' } },
  { id: '23d', f: '23', what: 'Web to base under the clip, stop 25 short of each end, fillet 6', sel: `['1:5']`, type: 'fillet', params: { startOff: 25, endOff: 25 }, exp: { pieces: 1, len: 250, note: 'passes through the 20 mm clip' } },
  { id: '23e', f: '23', what: 'Shelf to web (overhead), stop 25 short each end, fillet 6', sel: `['2:6']`, type: 'fillet', params: { startOff: 25, endOff: 25 }, exp: { pieces: 1, len: 250 } },
  // 24 rolled shell with 3 mm flat spot at the seam, slip-on ring 0.5 radial clearance
  { id: '24a', f: '24', what: 'Ring to shell top side (gap 0.5, 3.5 at the flat spot), fillet 6', sel: `['2:2']`, type: 'fillet', exp: { pieces: 1, len: 985.1 } },
  { id: '24b', f: '24', what: 'Ring top, stitch 50 @ 150 on the closed loop', sel: `['2:2']`, type: 'stitch', params: { stitchLen: 50, pitch: 150 }, exp: { pieces: [6, 7], len: 350, lenTol: 0.15 } },
  { id: '24c', f: '24', what: 'Ring both sides, fillet 6', sel: `['2:2','2:3']`, type: 'fillet', exp: { pieces: 2, len: 1970.2 } },
  { id: '24d', f: '24', what: 'Shell OD to base (arc + flat), seal weld 3', sel: `['1:0','1:1']`, type: 'fillet', params: { leg1: 3, leg2: 3 }, exp: { pieces: 1, len: 981.6 } },
  { id: '24e', f: '24', what: 'Ring top, 4 tacks', sel: `['2:2']`, type: 'tack', params: { placement: 'spaced', count: 4 }, exp: { pieces: 4, len: 48 } },
  { id: '24f', f: '24', what: 'Ring top, 6 stitches by degrees, 40 long', sel: `['2:2']`, type: 'stitch', params: { angular: true, angCount: 6, angEven: true, stitchLen: 40 }, exp: { pieces: 6, len: 240 } },
];
