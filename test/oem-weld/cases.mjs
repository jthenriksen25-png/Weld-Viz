// OEM weld audit cases. Expectations were written BEFORE running the app (see docs/oem-weld-issues.md).
// sel: JS evaluated in the page (helpers on __T), returns chain keys. exp.len: number, or 'keys' = sum of the selected chain lengths.
// Generic pass rules (when exp.err is not set): no error, a mesh, no NaN, no vertex > 2.5 legs from the weld line,
// < 2% of bead vertices deep inside the metal, closed bead solid (0 open edges), piece count and length as expected.
const C = (k) => `__weld.S.chainsByKey.get(${JSON.stringify(k)})`;
const L = (expr, min, max = 1e9) => `(${expr}).filter(k=>{const c=__weld.S.chainsByKey.get(k);return c.length>${min}&&c.length<${max}})`;
const tan = (k) => `[${JSON.stringify(k)}, ...__weld.core.tangentRun([${JSON.stringify(k)}])]`;
void C;
export const CASES = [
  // 01 press-brake channel + gussets with gaps
  { id: '01a', f: '01', what: 'Gusset (2 mm gap to channel) both bottom edges to base, fillet 6', sel: `['2:1','2:4']`, type: 'fillet', exp: { pieces: 2, len: 111.4 } },
  { id: '01b', f: '01', what: 'Same gusset to channel across a 2 mm gap, fillet 6, both sides', sel: L(`__T.touch('Gusset_gap2','Channel',4)`, 20), type: 'fillet', exp: { pieces: 2, len: 90, note: 'bead bridges the 2 mm gap (filler weld)' } },
  { id: '01c', f: '01', what: 'Same edges, stitch 12 long @ 30 pitch', sel: L(`__T.touch('Gusset_gap2','Channel',4)`, 20), type: 'stitch', params: { stitchLen: 12, pitch: 30 }, exp: { pieces: 4, len: 48, lenTol: 0.15 } },
  { id: '01d', f: '01', what: 'Gusset 3 mm off the base, long bottom edges (overhang the base edge), fillet 8', sel: `__weld.S.parts[3].chains.filter(c=>c.length>40&&Math.abs(c.pts[2]-15.7)<0.2&&Math.abs(c.pts[c.pts.length-1]-15.7)<0.2).map(c=>c.key)`, type: 'fillet', params: { leg1: 8, leg2: 8 }, exp: { pieces: 2, len: 115.4, lenTol: 0.05, note: 'bridges 3 mm; only welded where the base is under it (to y=125), not in the air' } },
  { id: '01e', f: '01', what: 'Raised gusset to channel, tack x3 per edge', sel: L(`__T.touch('Gusset_raised3','Channel',4)`, 20), type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 6, len: 72, lenTol: 0.1 } },
  { id: '01f', f: '01', what: 'Channel outside toes to base (both flanges), stitch 50 @ 150', sel: `__T.touch(1,0,1).filter(k=>{const c=${'__weld.S.chainsByKey.get(k)'};return c.length>200&&Math.abs(c.pts[1])>50})`, type: 'stitch', params: { stitchLen: 50, pitch: 150 }, exp: { pieces: 6, len: 300, lenTol: 0.1 } },
  { id: '01g', f: '01', what: 'Gusset (3 mm gap) bottom edges, unequal legs 8 x 5', sel: `['4:0','4:7']`, type: 'fillet', params: { leg1: 8, leg2: 5, equal: false }, exp: { pieces: 2, len: 115.4 } },
  { id: '01h', f: '01', what: 'Same as 01g with Flip side', sel: `['4:0','4:7']`, type: 'fillet', params: { leg1: 8, leg2: 5, equal: false }, opts: { flip: true }, exp: { pieces: 2, len: 115.4, note: 'flip swaps the 8 and 5 legs (only one open side), or a clear message' } },
  { id: '01i', f: '01', what: 'Gusset vertical edge to channel, end at base top (Flat face) through the 15 mm corner clip', sel: `[${'__T.touch("Gusset_gap2","Channel",4)'}.find(k=>__weld.S.chainsByKey.get(k).length>40)]`, type: 'fillet', plane: { k: 'end', part: 0, p: [40, 90, 12.7], dir: [0.3, 0.5, 1] }, exp: { pieces: 1, len: 60, lenTol: 0.03, note: 'runs 15 mm past the clipped corner down to the base' } },
  { id: '01j', f: '01', what: '01a with ripple and round ends', sel: `['2:1','2:4']`, type: 'fillet', params: { ripple: true, ends: 'round' }, exp: { pieces: 2, len: 111.4 } },
  // 02 pipe column + coped gussets
  { id: '02a', f: '02', what: '4" pipe OD to base, fillet 8 all around', sel: `['1:0']`, type: 'fillet', params: { leg1: 8, leg2: 8 }, exp: { pieces: 1, len: 358.8 } },
  { id: '02b', f: '02', what: 'Pipe OD, 4 stitches by degrees (even), 40 long', sel: `['1:0']`, type: 'stitch', params: { angular: true, angCount: 4, angEven: true, stitchLen: 40 }, exp: { pieces: 4, len: 160 } },
  { id: '02c', f: '02', what: 'Pipe OD, tack after switching from a Degrees stitch (angular flag carried over), Both ends', sel: `['1:0']`, type: 'tack', params: { angular: true, angCount: 6, angEven: true }, exp: { pieces: [2, 6], note: 'tacks spread round the loop, not stacked at the seam' } },
  { id: '02c2', f: '02', what: 'Pipe OD, 6 tacks evenly spaced', sel: `['1:0']`, type: 'tack', params: { placement: 'spaced', count: 6 }, exp: { pieces: 6, len: 72 } },
  { id: '02d', f: '02', what: 'Gusset 1 to pipe, both sides, fillet 6', sel: `['2:2','2:6']`, type: 'fillet', exp: { pieces: 2, len: 220.4 } },
  { id: '02e', f: '02', what: 'Gusset 1 to base, both sides + wrap the outer end', sel: `['2:4','2:13','2:7']`, type: 'fillet', exp: { pieces: 1, len: 128.5 } },
  { id: '02f', f: '02', what: 'Pipe ID to base (inside the pipe), fillet 6', sel: `['1:2']`, type: 'fillet', exp: { pieces: 1, len: 321 } },
  { id: '02g', f: '02', what: 'All 4 gussets to pipe, stitch 25 @ 60', sel: `[2,3,4,5].flatMap(p=>[p+':2',p+':6'])`, type: 'stitch', params: { stitchLen: 25, pitch: 60 }, exp: { pieces: [16, 24], note: '2-3 stitches per 110 mm edge' } },
  // 03 pipe lying on plate + recessed disc
  { id: '03a', f: '03', what: 'Pipe to plate: clickable edge along the tangent line?', sel: `__T.touch(1,0,1)`, type: 'fillet', exp: { err: 'any', note: 'no edge exists along a tangent contact; user must use Between 2 faces (03b)' } },
  { id: '03b', f: '03', what: 'Pipe to plate via Between 2 faces (pipe OD + plate top), flare-bevel fillet 6', sel: `[]`, type: 'fillet', face: [[1, [0, -44.45, 53.95], [0, -1, 0]], [0, [0, -80, 9.5], [0, 0, 1]]], exp: { pieces: 1, len: 350, lenTol: 0.03 } },
  { id: '03c', f: '03', what: '03b with Flip side (other side of the pipe)', sel: `[]`, type: 'fillet', opts: { flip: true }, face: [[1, [0, -44.45, 53.95], [0, -1, 0]], [0, [0, -80, 9.5], [0, 0, 1]]], exp: { pieces: 1, len: 350, lenTol: 0.03 } },
  { id: '03d', f: '03', what: 'Recessed disc to pipe ID (0.5 mm gap), fillet 5', sel: `['2:1']`, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 241.4 } },
  { id: '03e', f: '03', what: 'Disc, 4 stitches by degrees, 30 long', sel: `['2:1']`, type: 'stitch', params: { leg1: 5, leg2: 5, angular: true, angCount: 4, angEven: true, stitchLen: 30 }, exp: { pieces: 4, len: 120 } },
  // 04 saddle tees
  { id: '04a', f: '04', what: '2" branch saddle, fillet 6', sel: `['1:0']`, type: 'fillet', exp: { pieces: 1, len: 193.1 } },
  { id: '04b', f: '04', what: '1-1/2" eccentric branch saddle, fillet 6', sel: `['2:0']`, type: 'fillet', exp: { pieces: 1, len: 166.4 } },
  { id: '04c', f: '04', what: '1" branch flush with header side (joint angle goes to 0), fillet 5', sel: `['3:0']`, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 155.5, note: 'bead fades/stays on metal where the branch is tangent to the header; no spikes' } },
  { id: '04d', f: '04', what: '2" branch, 3 stitches by degrees, 30 long', sel: `['1:0']`, type: 'stitch', params: { angular: true, angCount: 3, angEven: true, stitchLen: 30 }, exp: { pieces: 3, len: 90 } },
  { id: '04e', f: '04', what: 'Eccentric branch, 4 tacks', sel: `['2:0']`, type: 'tack', params: { placement: 'spaced', count: 4 }, exp: { pieces: 4, len: 48 } },
  { id: '04f', f: '04', what: '2" branch, big fillet 10', sel: `['1:0']`, type: 'fillet', params: { leg1: 10, leg2: 10 }, exp: { pieces: 1, len: 193.1 } },
  // 05 45-degree lateral
  { id: '05a', f: '05', what: '2" lateral at 45 deg, fillet 6', sel: `['1:0']`, type: 'fillet', exp: { pieces: 1, len: 238.4 } },
  { id: '05b', f: '05', what: 'Lateral, 4 stitches by degrees, 30 long', sel: `['1:0']`, type: 'stitch', params: { angular: true, angCount: 4, angEven: true, stitchLen: 30 }, exp: { pieces: 4, len: 120 } },
  { id: '05c', f: '05', what: 'Lateral, fillet 10', sel: `['1:0']`, type: 'fillet', params: { leg1: 10, leg2: 10 }, exp: { pieces: 1, len: 238.4, note: 'acute heel side: bead must not cross into the pipes' } },
  { id: '05d', f: '05', what: 'Lateral, 6 tacks', sel: `['1:0']`, type: 'tack', params: { placement: 'spaced', count: 6 }, exp: { pieces: 6, len: 72 } },
  // 06 pipe through plate at 30 deg, 1.5 mm radial gap
  { id: '06a', f: '06', what: 'Top hole edge to pipe (1.5 gap, 30 deg), fillet 6', sel: `['0:12']`, type: 'fillet', exp: { pieces: 1, len: 257.4 } },
  { id: '06b', f: '06', what: 'Both sides (top + bottom hole edge) in one weld', sel: `['0:12','0:13']`, type: 'fillet', exp: { pieces: 2, len: 514.8 } },
  { id: '06c', f: '06', what: 'Top, 6 stitches by degrees, 25 long', sel: `['0:12']`, type: 'stitch', params: { angular: true, angCount: 6, angEven: true, stitchLen: 25 }, exp: { pieces: 6, len: 150 } },
  { id: '06d', f: '06', what: 'Top, unequal legs 8 (plate) x 5', sel: `['0:12']`, type: 'fillet', params: { leg1: 8, leg2: 5, equal: false }, exp: { pieces: 1, len: 257.4 } },
  // 07 HSS mitre with 2 mm root gap + brace
  { id: '07a', f: '07', what: 'Mitre seam, groove cap all around (tangent run of tube A outer cut edge)', sel: tan('0:15'), type: 'groove', params: { width: 8 }, exp: { pieces: 1, len: 'keys', note: 'closed loop around the mitre, bridging the 2 mm gap' } },
  { id: '07b', f: '07', what: 'Mitre seam with a fillet (wrong type for a butt joint)', sel: tan('0:15'), type: 'fillet', exp: { err: 'any', note: 'clear message (use groove) rather than a weird bead' } },
  { id: '07c', f: '07', what: 'Groove with stitch 20 @ 50 on the mitre', sel: tan('0:15'), type: 'groove', params: { width: 8, stitch: true, stitchLen: 20, pitch: 50 }, exp: { pieces: [4, 6] } },
  { id: '07d', f: '07', what: 'Brace end to tube A side, all around (tangent run), fillet 6', sel: tan('2:9'), type: 'fillet', exp: { pieces: 1, len: 'keys' } },
  { id: '07e', f: '07', what: 'Brace to tube B all around, stitch 20 @ 40', sel: tan('2:24'), type: 'stitch', params: { stitchLen: 20, pitch: 40 }, exp: { pieces: [4, 5], note: '180 mm loop / 40 pitch = 4.5: 5 even stitches at 36 (was expected 3-4 when stitches looked split at the corners)' } },
  // 08 rolled shell, ribs, intercostals
  { id: '08a', f: '08', what: 'Rib 1 both arc edges to R400 shell, fillet 6', sel: `['1:8','1:11']`, type: 'fillet', exp: { pieces: 2, len: 1418 } },
  { id: '08b', f: '08', what: 'Rib 3 with 0.5-3.5 mm tapered gap, fillet 6', sel: `['3:8','3:11']`, type: 'fillet', exp: { pieces: 2, len: 1425 } },
  { id: '08c', f: '08', what: 'Rib 2 one side, stitch 50 @ 150', sel: `['2:8']`, type: 'stitch', params: { stitchLen: 50, pitch: 150 }, exp: { pieces: 5, len: 250, lenTol: 0.1 } },
  { id: '08d', f: '08', what: 'Flat bar a to shell, both sides, fillet 6', sel: L(`__T.touch(4,0,1)`, 100), type: 'fillet', exp: { pieces: 2, len: 373 } },
  { id: '08e', f: '08', what: 'Flat bar a ends to ribs across 2 mm gap, fillet 5', sel: L(`__T.touch(4,1,3).concat(__T.touch(4,2,3))`, 30), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 4, len: 240 } },
  { id: '08f', f: '08', what: 'Flat bar b to shell, 3 tacks per side', sel: L(`__T.touch(5,0,1)`, 100), type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 6, len: 72 } },
  // 09 S-curve wall, tab and slot
  { id: '09a', f: '09', what: 'S-wall one side, click one arc + Tangent edges', sel: tan('1:0'), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 628, lenTol: 0.02, note: 'continues through the inflection onto the other arc' } },
  { id: '09b', f: '09', what: 'S-wall both sides', sel: `['1:0','1:6','1:7','1:9']`, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 2, len: 1256, lenTol: 0.02 } },
  { id: '09c', f: '09', what: 'S-wall one side, stitch 40 @ 120', sel: tan('1:0'), type: 'stitch', params: { leg1: 5, leg2: 5, stitchLen: 40, pitch: 120 }, exp: { pieces: [5, 6] } },
  { id: '09d', f: '09', what: 'Tab plate to base top, end segments both faces', sel: `['2:0','2:6']`, type: 'fillet', exp: { pieces: 2, len: 79 } },
  { id: '09e', f: '09', what: 'Plug/slot weld in a slot with the tab through it (underside)', sel: `['0:49']`, type: 'plug', opts: { loop: true }, exp: { pieces: 1, note: 'fills only the 0.5 mm clearance around the tab, flush; must not fill through the tab' } },
  // 10 flare-bevel / flare-V
  { id: '10a', f: '10', what: 'V-angle bend on base: any clickable edge along the bend?', sel: L(`__T.touch(1,0,1)`, 100), type: 'fillet', exp: { err: 'any', note: 'no edge on a tangent contact; use Between 2 faces (10b)' } },
  { id: '10b', f: '10', what: 'V-angle outer bend to base via Between 2 faces, flare-bevel fillet 5', sel: `[]`, type: 'fillet', params: { leg1: 5, leg2: 5 }, face: [[1, [0, -73.42, 13.62], [0, -1, 0.15], 22], [0, [0, -156, 12.7], [0, 0, 1]]] /* close camera: the round bars hide the bend from further out, and cover the base at y=-150 */, exp: { pieces: 1, len: 300, lenTol: 0.03 } },
  { id: '10c', f: '10', what: 'Channel flange tip to base, fillet 5', sel: `__T.touch(2,0,0.5).filter(k=>{const c=__weld.S.chainsByKey.get(k);return c.length>250&&Math.abs(c.pts[2]-12.7)<0.1&&c.pts[1]>100})`, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 300 } },
  { id: '10d', f: '10', what: 'Channel outer bend to base via Between 2 faces (flare-bevel)', sel: `[]`, type: 'fillet', params: { leg1: 5, leg2: 5 }, face: [[2, [0, 40.3, 14.7], [0, -1, 0.1], 30], [0, [0, 0, 12.7], [0, 0, 1]]] /* close camera: from further out the click hits a round bar */, exp: { pieces: 1, len: 300, lenTol: 0.03 } },
  { id: '10e', f: '10', what: 'Round bar to round bar (flare-V on top) via Between 2 faces', sel: `[]`, type: 'fillet', params: { leg1: 5, leg2: 5 }, face: [[3, [0, -140, 38.1], [0, 0, 1]], [4, [0, -123.58, 34.38], [0, -0.45, 0.9]]] /* top of bar 2 seen from the bar-1 side: straight down, the V-angle leg hides it */, exp: { pieces: 1, len: 300, lenTol: 0.03 } },
  { id: '10f', f: '10', what: 'Round bar to base (flare-bevel) via Between 2 faces', sel: `[]`, type: 'fillet', params: { leg1: 5, leg2: 5 }, face: [[3, [0, -152.7, 25.4], [0, -1, 0]], [0, [0, -158, 12.7], [0, 0, 1]]], exp: { pieces: 1, len: 300, lenTol: 0.03 } },
  // 11 pipe lugs + slip-on flange
  { id: '11a', f: '11', what: 'Lug across the pipe axis, all around (saddle edges + ends), fillet 8', sel: `['1:2','1:3','1:5','1:8']`, type: 'fillet', params: { leg1: 8, leg2: 8 }, exp: { pieces: 1, len: 317.8 } },
  { id: '11b', f: '11', what: 'Lug along the axis, both long sides, stitch 30 @ 90', sel: `['2:2','2:5']`, type: 'stitch', params: { stitchLen: 30, pitch: 90 }, exp: { pieces: 4, len: 120, lenTol: 0.1 } },
  { id: '11c', f: '11', what: 'Flange back side to pipe (1.5 ID gap), fillet 8', sel: `['3:4']`, type: 'fillet', params: { leg1: 8, leg2: 8 }, exp: { pieces: 1, len: 537.7 } },
  { id: '11d', f: '11', what: 'Flange front (pipe 6 mm proud), 8 stitches by degrees, 40 long', sel: `['3:13']`, type: 'stitch', params: { angular: true, angCount: 8, angEven: true, stitchLen: 40 }, exp: { pieces: 8, len: 320 } },
  { id: '11e', f: '11', what: 'Lug along all around, fillet 10', sel: `['2:0','2:2','2:5','2:8']`, type: 'fillet', params: { leg1: 10, leg2: 10 }, exp: { pieces: 1, len: 291 } },
  // 12 tube / bar cluster on pipe
  { id: '12a', f: '12', what: 'Coped 2x2 HSS to 3" pipe, all around (tangent run), fillet 6', sel: tan('1:3'), type: 'fillet', exp: { pieces: 1, len: 'keys' } },
  { id: '12b', f: '12', what: 'Round-bar brace saddle to pipe, fillet 5', sel: `['2:1']`, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 89.2 } },
  { id: '12c', f: '12', what: 'Round-bar brace to tube top, fillet 5', sel: `['2:0']`, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 111.6 } },
  { id: '12d', f: '12', what: 'Coped HSS, stitch 20 @ 50', sel: tan('1:3'), type: 'stitch', params: { stitchLen: 20, pitch: 50 }, exp: { pieces: [3, 5] } },
  // 13 formed tray
  { id: '13a', f: '13', what: 'Divider bottom to tray floor, both sides, fillet 5', sel: `['1:0','1:5']`, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 2, len: 355.2 } },
  { id: '13b', f: '13', what: 'Divider ends to tray end walls across 1.5 gap, fillet 5', sel: L(`__T.touch(1,0,3)`, 20, 40), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 4, len: 121.2 } },
  { id: '13c', f: '13', what: 'Divider bottom, stitch 30 @ 80', sel: `['1:0','1:5']`, type: 'stitch', params: { leg1: 5, leg2: 5, stitchLen: 30, pitch: 80 }, exp: { pieces: [6, 8] } },
  { id: '13d', f: '13', what: 'Close an open relieved corner: click the two outer corner edges', sel: `['0:12','0:36']`, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, note: 'shop expects the open corner filled (outside corner weld, ~55 long); likely unsupported' } },
  { id: '13e', f: '13', what: 'Close the open corner via Between 2 faces (side-wall end face + end-wall end face)', sel: `[]`, type: 'groove', face: [[0, [150, 94, 30], [0, 1, 0]], [0, [146.3, 100, 30], [1, 0, 0]]], exp: { pieces: 1, len: 55, lenTol: 0.1, note: 'bead fills the corner gap' } },
  // second pass: more patterns and start/stop options (expectations written before running)
  { id: '01k', f: '01', what: 'Channel toes, stitch 50 @ 150 pattern Centered', sel: `__T.touch(1,0,1).filter(k=>{const c=__weld.S.chainsByKey.get(k);return c.length>200&&Math.abs(c.pts[1])>50})`, type: 'stitch', params: { stitchLen: 50, pitch: 150, pattern: 'center' }, exp: { pieces: 4, len: 200, note: '2 per 300 edge, centred (50 gap at each end)' } },
  { id: '01l', f: '01', what: 'Channel toes, stitch 50 @ 150 pattern From start', sel: `__T.touch(1,0,1).filter(k=>{const c=__weld.S.chainsByKey.get(k);return c.length>200&&Math.abs(c.pts[1])>50})`, type: 'stitch', params: { stitchLen: 50, pitch: 150, pattern: 'start' }, exp: { pieces: 4, len: 200 } },
  { id: '01m', f: '01', what: 'Gusset bottom edges, start offset 10 + end offset 10', sel: `['2:1','2:4']`, type: 'fillet', params: { startOff: 10, endOff: 10 }, exp: { pieces: 2, len: 71.4 } },
  { id: '05e', f: '05', what: 'Lateral, fixed length 100 (closed loop)', sel: `['1:0']`, type: 'fillet', params: { lenMode: 'length', length: 100 }, exp: { pieces: 1, len: 100 } },
  { id: '04g', f: '04', what: '2" branch, 4 stitches by degrees, start angle 45, reversed', sel: `['1:0']`, type: 'stitch', params: { angular: true, angCount: 4, angEven: true, stitchLen: 25, startDeg: 45 }, opts: { reverse: true }, exp: { pieces: 4, len: 100 } },
  { id: '08g', f: '08', what: 'Rib 1 arc, start/end offsets 20', sel: `['1:8']`, type: 'fillet', params: { startOff: 20, endOff: 20 }, exp: { pieces: 1, len: 669 } },
  { id: '11f', f: '11', what: 'Flange front, stitch 40 @ 120 by pitch on the closed loop', sel: `['3:13']`, type: 'stitch', params: { stitchLen: 40, pitch: 120 }, exp: { pieces: 4, len: 160, note: 'round(537.7/120)=4 evenly round the loop' } },
  { id: '12e', f: '12', what: 'Bar saddle to pipe, tack Both ends on a closed loop', sel: `['2:1']`, type: 'tack', exp: { pieces: 4, len: 48, note: 'closed loop: 4 tacks spread round, not 2 stacked at the seam' } },
  { id: '12f', f: '12', what: 'Coped HSS all around, groove type (wrong type for a T-joint)', sel: tan('1:3'), type: 'groove', exp: { err: 'any', note: 'groove on a fillet joint should be refused or flagged' } },
];
