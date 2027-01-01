// Stress cycle 9 (2027-01-01) cases, parts in testdata/oem/cycle-2027-01-01/ (8 of 10 with CAD-modeling defects).
// Expectations written BEFORE running (docs/oem-weld-issues.md, "Stress cycle 9"). Same pass rules as cases-c8.mjs.
// Selectors name the part by a regex on its name (GN) instead of its index, because a part split on load shifts the indices.
const GN = (re, cond, min = 0, max = 1e9) => `(()=>{const P=__weld.S.parts.find(p=>/${re}/.test(p.name));if(!P)return[];return P.chains.filter(c=>{if(c.length<=${min}||c.length>=${max})return false;for(let i=0;i<2*c.n-1;i++){const a=i>>1,b=(i+1)>>1;const q=[0,1,2].map(j=>(c.pts[3*a+j]+c.pts[3*b+j])/2);if(!(${cond}))return false}return true}).map(c=>c.key)})()`;
const ALL = (...s) => `[${s.map((x) => '...' + x).join(',')}]`;
const ZT = 'Math.abs(q[2]-12.7)<0.01';
// 85 10in shell R 136.55 / 130.2, seam slot at +x, y +-0.4
const S85 = (r) => GN('Shell', `${ZT}&&Math.abs(Math.hypot(q[0],q[1])-${r})<0.5`);
const SEAM85 = (s) => GN('Shell', `Math.abs(Math.hypot(q[0],q[1])-136.55)<0.05&&${s}&&q[0]>0`, 100);
// T stems (86, 89, 90): stem y +-4.7625, gusset on -y at x 35.24..44.76
const ROOT = (re, s, y0 = 0, min = 40) => GN(re, `${ZT}&&Math.abs(q[1]-(${y0 + s * 4.7625}))<0.01`, min);
const GFOOT = (re) => GN(re, `${ZT}&&Math.abs(q[0]-44.7625)<0.01&&q[1]<-4`, 50);
// 86 lap y 50..90 x -60..20, plug hole r 8 at (-20, 70), top z 19.05
const LAP86 = GN('Lap', `${ZT}&&Math.abs(q[1]-50)<0.01`, 50);
const PLUG86 = GN('Lap', 'Math.abs(q[2]-19.05)<0.01&&Math.hypot(q[0]+20,q[1]-70)<8.05');
// 87 surface gusset in x=40; clip midsurface y=-6.2625 / z=14.2. Selectors name the edges of the sheet as the app thickens it
// (3 mm centred on the surface: gusset x 38.5..41.5, clip leg y -7.76..-4.76 against the upright, foot z 12.7..15.7 on the base)
const GS87B = GN('Gusset_surface', `${ZT}&&Math.abs(q[0]-41.5)<0.01`, 50);
const GS87V = GN('Gusset_surface', 'Math.abs(q[0]-41.5)<0.01&&Math.abs(q[1]-4.7625)<0.01', 50);
const CL87F = GN('Clip', `${ZT}&&Math.abs(q[1]+46.2625)<0.01`, 50);
const CL87V = GN('Clip', 'Math.abs(q[0]+20)<0.01&&Math.abs(q[1]+4.7625)<0.01', 50);
// 88 pipe R 84.15, strap r 84.15..90.5, z 140..220, angles +-60; plug hole at 0 deg z 180, slot at 35 deg
const RR = 'Math.hypot(q[0],q[1])';
const PLUG88 = GN('Strap', `Math.abs(${RR}-90.5)<0.3&&Math.hypot(q[1],q[2]-180)<8.1&&q[0]>0`);
const SLOT88 = GN('Strap', `Math.abs(${RR}-90.5)<0.3&&Math.abs(-q[0]*0.5736+q[1]*0.8192)<8.1&&Math.abs(q[2]-180)<20.1&&q[0]*0.8192+q[1]*0.5736>80`);
const ARC88 = GN('Strap', `Math.abs(q[2]-220)<0.01&&Math.abs(${RR}-84.15)<0.5`, 100);
const SIDE88 = GN('Strap', 'Math.abs(q[0]-42.075)<0.05&&Math.abs(q[1]-72.876)<0.05', 50);
const PIPE88 = GN('Pipe', `${ZT}&&Math.abs(${RR}-84.15)<0.5`);
// 89 round bar d 25.4 at (100,-60)
const BAR89 = GN('Bar', `${ZT}&&Math.abs(Math.hypot(q[0]-100,q[1]+60)-12.7)<0.3`);
// 91 floor top 25.4, lip foot x +-19.05 (acute +x), lip top z 175.4; butt plates x 0, y 170..270
const R91 = (s) => GN('Lip', `Math.abs(q[2]-25.4)<0.01&&Math.abs(q[0]-(${s * 19.05}))<0.01`, 100);
const TOP91 = GN('Lip', 'Math.abs(q[2]-175.4)<0.01&&q[0]>100', 200);
const BUTT91 = GN('Butt_B', 'Math.abs(q[0])<0.01&&Math.abs(q[2]-25.4)<0.01', 90);
const V91 = GN('Butt_A', 'Math.abs(q[0]+12.933)<0.02&&Math.abs(q[2])<0.01', 90);
// 92 panel top 4.55, bars y -80 / +80 +- 3.175
const B92 = (re, y) => GN(re, `Math.abs(q[2]-4.55)<0.01&&Math.abs(q[1]-(${y}))<0.01`, 500);
// 93 stem at y 30; clip midsurface foot z 14.2 y -6..-46 x 20..80
const CL93F = GN('Clip', `${ZT}&&Math.abs(q[1]+46)<0.01`, 50);
const CL93S = GN('Clip', `${ZT}&&Math.abs(q[0]-80)<0.01`, 30);
// 94 12in shell R 161.95, tapered seam at +x (half width 0.15 -> 0.6); studs at 90 / 135 / 180 deg, z 162.7
const S94 = GN('Shell', `${ZT}&&Math.abs(${RR}-161.95)<0.5`);
const SEAM94 = GN('Shell', `Math.abs(${RR}-161.95)<0.05&&Math.abs(q[1])<0.7&&q[0]>0`, 100);
const STUD94 = GN('Stud_3-8_90', `Math.abs(${RR}-161.95)<0.3&&Math.abs(Math.hypot(q[0],q[2]-162.7)-4.7)<0.25`);
export const CASES = [
  // 85 rolled shell, longitudinal seam left open 0.8 mm (F-70 new)
  { id: '85a', f: '85', what: 'Shell base outer loop (open 0.8 mm at the seam), fillet 6', sel: S85(136.55), type: 'fillet', params: { leg1: 6, leg2: 6 }, exp: { pieces: 1, len: 857.2, nParts: 2 } },
  { id: '85b', f: '85', what: 'Shell base loop, 4 spaced tacks', sel: S85(136.55), type: 'tack', params: { placement: 'spaced', count: 4 }, exp: { pieces: 4 } },
  { id: '85c', f: '85', what: 'Shell base loop, 6 stitches by degrees, 30 long', sel: S85(136.55), type: 'stitch', params: { angular: true, angCount: 6, angEven: true, stitchLen: 30, leg1: 6, leg2: 6 }, exp: { pieces: 6, len: 180 } },
  { id: '85d', f: '85', what: 'Shell inside loop, fillet 5', sel: S85(130.2), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 817.3 } },
  { id: '85e', f: '85', what: 'Open seam, both outer edges, groove cap (one cap)', sel: ALL(SEAM85('Math.abs(q[1]-0.4)<0.01'), SEAM85('Math.abs(q[1]+0.4)<0.01')), type: 'groove', exp: { pieces: 1, len: 300 } },
  { id: '85f', f: '85', what: 'Open seam, one outer edge, groove cap', sel: SEAM85('Math.abs(q[1]-0.4)<0.01'), type: 'groove', exp: { pieces: 1, len: 300, mid: [1, 0, 1] } },
  // 86 base with an internal partition face (F-71 new)
  { id: '86a', f: '86', what: 'Stem +y root over the partition line, fillet 6', sel: ROOT('Stem', 1), type: 'fillet', params: { leg1: 6, leg2: 6 }, exp: { pieces: 1, len: 200, nParts: 4 } },
  { id: '86b', f: '86', what: 'Stem -y root, fillet 6: stops at the gusset (2 beads)', sel: ROOT('Stem', -1), type: 'fillet', params: { leg1: 6, leg2: 6 }, exp: { pieces: 2, len: 190.5 } },
  { id: '86c', f: '86', what: 'Stem +y root, 3 spaced tacks', sel: ROOT('Stem', 1), type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 3 } },
  { id: '86d', f: '86', what: 'Gusset +x foot, fillet 5', sel: GFOOT('Gusset'), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 80 } },
  { id: '86e', f: '86', what: 'Between 2 faces: stem +y face + base top (left of the partition), fillet 6', sel: '[]', type: 'fillet', params: { leg1: 6, leg2: 6 }, face: [[1, [-60, 4.7625, 60], [0.2, 1, 0.3]], [0, [-80, 30, 12.7], [0.2, 0.4, 1]]], exp: { pieces: 1, len: 200 } },
  { id: '86f', f: '86', what: 'Lap long edge across the partition line, fillet 5', sel: LAP86, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 80 } },
  { id: '86g', f: '86', what: 'Plug the 16 mm hole right over the partition line', sel: PLUG86, type: 'plug', opts: { loop: true }, exp: { pieces: 1 } },
  // 87 zero-thickness surfaces (F-72 new)
  { id: '87a', f: '87', what: 'Surface gusset bottom edge on the base, fillet 5', sel: GS87B, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 80, nParts: 4 } },
  { id: '87b', f: '87', what: 'Surface gusset bottom edge, Flip (other side), fillet 5', sel: GS87B, type: 'fillet', params: { leg1: 5, leg2: 5 }, opts: { flip: true }, exp: { pieces: 1, len: 80 } },
  { id: '87c', f: '87', what: 'Surface gusset vertical edge to the upright, fillet 5', sel: GS87V, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 100 } },
  { id: '87d', f: '87', what: 'Surface gusset bottom edge, 3 spaced tacks', sel: GS87B, type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 3 } },
  { id: '87e', f: '87', what: 'Midsurface clip foot edge 1.5 mm above the base, fillet 4', sel: CL87F, type: 'fillet', params: { leg1: 4, leg2: 4 }, exp: { pieces: 1, len: 60 } },
  { id: '87f', f: '87', what: 'Midsurface clip leg edge 1.5 mm off the upright, fillet 4', sel: CL87V, type: 'fillet', params: { leg1: 4, leg2: 4 }, exp: { pieces: 1, len: 61.5, info: 'no thickness|surface' } },
  // 88 curved strap on a pipe (W-54 new), clean
  { id: '88a', f: '88', what: 'Plug the radial 16 mm hole in the curved strap', sel: PLUG88, type: 'plug', opts: { loop: true }, exp: { pieces: 1, nParts: 3 } },
  { id: '88b', f: '88', what: 'Plug the 16 x 40 slot in the curved strap', sel: SLOT88, type: 'plug', opts: { loop: true }, exp: { pieces: 1 } },
  { id: '88c', f: '88', what: 'Strap top curved edge to the pipe, fillet 6', sel: ARC88, type: 'fillet', params: { leg1: 6, leg2: 6 }, exp: { pieces: 1, len: 176.2 } },
  { id: '88d', f: '88', what: 'Strap top curved edge, stitch 25 @ 60', sel: ARC88, type: 'stitch', params: { stitchLen: 25, pitch: 60, leg1: 5, leg2: 5 }, exp: { pieces: [3, 4] } },
  { id: '88e', f: '88', what: 'Strap straight side edge to the pipe, fillet 6', sel: SIDE88, type: 'fillet', params: { leg1: 6, leg2: 6 }, exp: { pieces: 1, len: 80 } },
  { id: '88f', f: '88', what: 'Strap top curved edge, 3 spaced tacks', sel: ARC88, type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 3 } },
  { id: '88g', f: '88', what: 'Pipe base loop, fillet 6', sel: PIPE88, type: 'fillet', params: { leg1: 6, leg2: 6 }, exp: { pieces: 1, len: 528.7 } },
  // 89 one face flipped in a solid (F-73 new)
  { id: '89a', f: '89', what: 'Stem +y root (flipped leg face), fillet 6', sel: ROOT('Stem', 1), type: 'fillet', params: { leg1: 6, leg2: 6 }, exp: { pieces: 1, len: 200, nParts: 4 } },
  { id: '89b', f: '89', what: 'Stem -y root, fillet 6: stops at the gusset', sel: ROOT('Stem', -1), type: 'fillet', params: { leg1: 6, leg2: 6 }, exp: { pieces: 2, len: 190.5 } },
  { id: '89c', f: '89', what: 'Stem +y root, stitch 40 @ 100', sel: ROOT('Stem', 1), type: 'stitch', params: { stitchLen: 40, pitch: 100, leg1: 6, leg2: 6 }, exp: { pieces: [2, 3] } },
  { id: '89d', f: '89', what: 'Stem +y root, 3 spaced tacks', sel: ROOT('Stem', 1), type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 3 } },
  { id: '89e', f: '89', what: 'Round bar (flipped cylinder face) all round, fillet 5', sel: BAR89, type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 79.8 } },
  { id: '89f', f: '89', what: 'Round bar, 3 spaced tacks', sel: BAR89, type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 3 } },
  { id: '89g', f: '89', what: 'Between 2 faces: flipped stem +y face + base top, fillet 6', sel: '[]', type: 'fillet', params: { leg1: 6, leg2: 6 }, face: [[1, [-60, 4.7625, 60], [0.2, 1, 0.3]], [0, [-80, 30, 12.7], [0.2, 0.4, 1]]], exp: { pieces: 1, len: 200 } },
  { id: '89h', f: '89', what: 'Gusset +x foot, fillet 5', sel: GFOOT('Gusset'), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 80 } },
  // 90 etched part marking 0.2 mm deep (F-74 new)
  { id: '90a', f: '90', what: 'Stem +y root over the etched part number, fillet 6 (one bead)', sel: ROOT('Stem', 1, 0, 100), type: 'fillet', params: { leg1: 6, leg2: 6 }, exp: { pieces: 1, len: 200, nParts: 3 } },
  { id: '90b', f: '90', what: 'Stem +y root, 3 spaced tacks', sel: ROOT('Stem', 1), type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 3 } },
  { id: '90c', f: '90', what: 'Stem +y root, stitch 40 @ 100', sel: ROOT('Stem', 1), type: 'stitch', params: { stitchLen: 40, pitch: 100, leg1: 6, leg2: 6 }, exp: { pieces: [2, 3] } },
  { id: '90d', f: '90', what: 'Gusset +x foot under the etched "G2", fillet 5', sel: GFOOT('Gusset'), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 80 } },
  { id: '90e', f: '90', what: 'Between 2 faces: stem +y face + base top (away from the text), fillet 6', sel: '[]', type: 'fillet', params: { leg1: 6, leg2: 6 }, face: [[1, [60, 4.7625, 60], [0.2, 1, 0.3]], [0, [80, 40, 12.7], [0.2, 0.4, 1]]], exp: { pieces: 1, len: 200 } },
  { id: '90f', f: '90', what: 'Stem -y root, fillet 6: stops at the gusset', sel: ROOT('Stem', -1), type: 'fillet', params: { leg1: 6, leg2: 6 }, exp: { pieces: 2, len: 190.5 } },
  // 91 bucket lip: 25 mm multi-pass (W-35 harder), hard-facing (W-46 unsupported), bevel on the wrong side (F-75 new)
  { id: '91a', f: '91', what: 'Lip acute (60 deg) side, 25 mm fillet: multi-pass note', sel: R91(1), type: 'fillet', params: { leg1: 25, leg2: 25 }, exp: { pieces: 1, len: 240, info: 'pass', nParts: 4 } },
  { id: '91b', f: '91', what: 'Lip obtuse (120 deg) side, 25 mm fillet: multi-pass note', sel: R91(-1), type: 'fillet', params: { leg1: 25, leg2: 25 }, exp: { pieces: 1, len: 240, info: 'pass' } },
  { id: '91c', f: '91', what: 'Lip acute side, stitch 60 @ 120, 16 mm', sel: R91(1), type: 'stitch', params: { stitchLen: 60, pitch: 120, leg1: 16, leg2: 16 }, exp: { pieces: [2, 3] } },
  { id: '91d', f: '91', what: 'Hard-facing the free lip edge (fillet on a free edge): clear refusal with the reason', sel: TOP91, type: 'fillet', params: { leg1: 6, leg2: 6 }, exp: { err: true, errRe: 'free|nothing|hard' } },
  { id: '91e', f: '91', what: 'Butt top seam (closed square butt, prep is underneath), groove cap', sel: BUTT91, type: 'groove', exp: { pieces: 1, len: 100, mid: [0, 0, 1.5] } },
  { id: '91f', f: '91', what: 'Butt V on the underside, groove from below: V filled', sel: V91, type: 'groove', exp: { pieces: 1, len: 100, info: 'filled', mid: [0, 0, 2] } },
  // 92 long stiffeners, skip / intermittent welding (W-34), clean
  { id: '92a', f: '92', what: 'Bar A +y root, fillet 4 full length', sel: B92('Bar_1-4x2_A', -76.825), type: 'fillet', params: { leg1: 4, leg2: 4 }, exp: { pieces: 1, len: 1000, nParts: 3 } },
  { id: '92b', f: '92', what: 'Bar A +y root, stitch 50 @ 150', sel: B92('Bar_1-4x2_A', -76.825), type: 'stitch', params: { stitchLen: 50, pitch: 150, leg1: 4, leg2: 4 }, exp: { pieces: [7, 8] } },
  { id: '92c', f: '92', what: 'Skip-fill pass: stitch 50 @ 100 starting 50 in', sel: B92('Bar_1-4x2_A', -76.825), type: 'stitch', params: { stitchLen: 50, pitch: 100, startOff: 50, leg1: 4, leg2: 4 }, exp: { pieces: [9, 10] } },
  { id: '92d', f: '92', what: 'Bar A both sides, staggered stitch 50 @ 150', sel: ALL(B92('Bar_1-4x2_A', -76.825), B92('Bar_1-4x2_A', -83.175)), type: 'stitch', params: { stitchLen: 50, pitch: 150, stagger: true, leg1: 4, leg2: 4 }, exp: { pieces: [13, 16] } },
  { id: '92e', f: '92', what: 'Bar B root, 8 spaced tacks', sel: B92('Bar_1-4x2_B', 76.825), type: 'tack', params: { placement: 'spaced', count: 8 }, exp: { pieces: 8 } },
  { id: '92f', f: '92', what: 'All four roots, chain stitch 50 @ 200', sel: ALL(B92('Bar_1-4x2_A', -76.825), B92('Bar_1-4x2_A', -83.175), B92('Bar_1-4x2_B', 76.825), B92('Bar_1-4x2_B', 83.175)), type: 'stitch', params: { stitchLen: 50, pitch: 200, leg1: 4, leg2: 4 }, exp: { pieces: [20, 24] } },
  // 93 partition face + flipped top + midsurface clip (F-71 + F-73 + F-72)
  { id: '93a', f: '93', what: 'Stem -y root across the partition, half on the flipped top face, fillet 6', sel: ROOT('Stem', -1, 30), type: 'fillet', params: { leg1: 6, leg2: 6 }, exp: { pieces: 1, len: 200, nParts: 3 } },
  { id: '93b', f: '93', what: 'Stem +y root, 3 spaced tacks', sel: ROOT('Stem', 1, 30), type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 3 } },
  { id: '93c', f: '93', what: 'Stem -y root, stitch 40 @ 100', sel: ROOT('Stem', -1, 30), type: 'stitch', params: { stitchLen: 40, pitch: 100, leg1: 6, leg2: 6 }, exp: { pieces: [2, 3] } },
  { id: '93d', f: '93', what: 'Midsurface clip foot far edge 1.5 mm above the flipped top, fillet 4', sel: CL93F, type: 'fillet', params: { leg1: 4, leg2: 4 }, exp: { pieces: 1, len: 60 } },
  { id: '93e', f: '93', what: 'Midsurface clip foot side edge, fillet 4', sel: CL93S, type: 'fillet', params: { leg1: 4, leg2: 4 }, exp: { pieces: 1, len: 41.5 } },
  { id: '93f', f: '93', what: 'Between 2 faces: stem -y face + flipped base top, fillet 6', sel: '[]', type: 'fillet', params: { leg1: 6, leg2: 6 }, face: [[1, [-60, 25.2375, 60], [0.2, -1, 0.3]], [0, [60, -70, 12.7], [0.2, -0.4, 1]]], exp: { pieces: 1, len: 200 } },
  // 94 studs coped to a shell with a tapered open seam (W-30 harder, F-70 harder)
  { id: '94a', f: '94', what: 'Stud coped to the shell, fillet 4 all round', sel: STUD94, type: 'fillet', params: { leg1: 4, leg2: 4 }, exp: { pieces: 1, len: 29.9, lenTol: 0.06, nParts: 5 } },
  { id: '94b', f: '94', what: 'Stud, 3 spaced tacks', sel: STUD94, type: 'tack', params: { placement: 'spaced', count: 3, tackLen: 6, leg1: 3, leg2: 3 }, exp: { pieces: 3 } },
  { id: '94c', f: '94', what: 'Stud, 4 stitches by degrees, 5 long', sel: STUD94, type: 'stitch', params: { angular: true, angCount: 4, angEven: true, stitchLen: 5, leg1: 3, leg2: 3 }, exp: { pieces: 4, len: 20 } },
  { id: '94d', f: '94', what: 'Shell base loop (open 0.3 mm at the seam), fillet 6', sel: S94, type: 'fillet', params: { leg1: 6, leg2: 6 }, exp: { pieces: 1, len: 1017.3 } },
  { id: '94e', f: '94', what: 'Tapered open seam (0.3 -> 1.2 mm), both outer edges, groove cap', sel: SEAM94, type: 'groove', exp: { pieces: 1, len: 300 } },
  { id: '94f', f: '94', what: 'Shell base loop, 6 stitches by degrees, 40 long', sel: S94, type: 'stitch', params: { angular: true, angCount: 6, angEven: true, stitchLen: 40, leg1: 6, leg2: 6 }, exp: { pieces: 6, len: 240 } },
];
