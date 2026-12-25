// Stress cycle 4 (2026-12-23) cases, parts in testdata/oem/cycle-2026-12-23/ (mostly POORLY MODELED CAD, catalog A6).
// Expectations written BEFORE running (docs/oem-weld-issues.md, "Stress cycle 4"). Same pass rules as cases-c3.mjs, plus:
//   exp.nParts = n: the model must load as n parts (a leaky body must not fall apart into loose faces)
const G = (pi, cond, min = 0, max = 1e9) => `__weld.S.parts[${pi}].chains.filter(c=>{if(c.length<=${min}||c.length>=${max})return false;for(let i=0;i<c.n;i++){const q=[c.pts[3*i],c.pts[3*i+1],c.pts[3*i+2]];if(!(${cond}))return false}return true}).map(c=>c.key)`;
// same over every part (part order of a broken body is not stable)
const GA = (cond, min = 0) => `__weld.S.parts.flatMap((p)=>p.chains.filter(c=>{if(c.length<=${min})return false;for(let i=0;i<c.n;i++){const q=[c.pts[3*i],c.pts[3*i+1],c.pts[3*i+2]];if(!(${cond}))return false}return true}).map(c=>c.key))`;
const NT = (pi, p) => `(()=>{const k=__T.chainsAt(${pi}, ${JSON.stringify(p)}, 0.2);return [...k, ...__weld.core.tangentRun(k)]})()`;
// one piece of a corner relief hole (axis (sx,sy,1)/sqrt3 through c, radius 6): of the pieces on the hole, the one with the largest f
const HOLE = (sx, sy, f) => `(()=>{const c=[${sx}*97.8,${sy}*72.8,2.2],a=[${sx}/Math.sqrt(3),${sy}/Math.sqrt(3),1/Math.sqrt(3)];const d=(q)=>{const v=[q[0]-c[0],q[1]-c[1],q[2]-c[2]],u=v[0]*a[0]+v[1]*a[1]+v[2]*a[2];return Math.sqrt(Math.max(0,v[0]**2+v[1]**2+v[2]**2-u*u))};let best=null,bv=-1e9;for(const ch of __weld.S.parts[0].chains){let ok=true,s=0;for(let i=0;i<ch.n;i++){const q=[ch.pts[3*i],ch.pts[3*i+1],ch.pts[3*i+2]];if(Math.abs(d(q)-6)>0.15){ok=false;break}s+=(${f})}if(ok&&s/ch.n>bv){bv=s/ch.n;best=ch.key}}return best?[best]:[]})()`;
export const CASES = [
  // 35 hemmed-back tabs in one self-overlapping 10ga solid: hem A 0.1 mm into the wall, hem B flush (F-43, F-44)
  { id: '35a', f: '35', what: 'Hem A bottom to its own wall (0.1 mm overlap, no edge), fillet 3', sel: G(1, 'Math.abs(q[2]-100)<0.15&&q[1]>-0.15&&q[1]<0.25&&q[0]<-15'), type: 'fillet', params: { leg1: 3, leg2: 3 }, exp: { pieces: 1, len: 110 } },
  { id: '35b', f: '35', what: 'Hem B bottom to its own wall (flush, coincident faces), fillet 3', sel: G(1, 'Math.abs(q[2]-100)<0.15&&Math.abs(q[1])<0.15&&q[0]>-5'), type: 'fillet', params: { leg1: 3, leg2: 3 }, exp: { pieces: 1, len: 130 } },
  { id: '35c', f: '35', what: 'Hem B line, 4 spaced tacks', sel: G(1, 'Math.abs(q[2]-100)<0.15&&Math.abs(q[1])<0.15&&q[0]>-5'), type: 'tack', params: { leg1: 3, leg2: 3, placement: 'spaced', count: 4 }, exp: { pieces: 4 } },
  { id: '35d', f: '35', what: 'Wall back face to base (outside of the foot bend), fillet 6', sel: G(1, 'Math.abs(q[1])<0.1&&Math.abs(q[2]-12.7)<0.1'), type: 'fillet', exp: { pieces: 2, len: 240, note: 'wall only under the two hems (x -130..-20, 0..130)' } },
  { id: '35e', f: '35', what: 'Foot tip lap fillet to base, 5', sel: G(1, 'Math.abs(q[1]-60)<0.1&&Math.abs(q[2]-12.7)<0.1'), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 2, len: 240 } },
  // 36 one-body tray, 4 closed origami corners: 3 mm V seam, 12 mm relief hole wrapping the bends (F-45, F-46)
  { id: '36a', f: '36', what: 'Divider bottom to floor, both sides, fillet 4', sel: G(1, 'Math.abs(Math.abs(q[0])-1.71)<0.1&&Math.abs(q[2]-2.66)<0.1', 20), type: 'fillet', params: { leg1: 4, leg2: 4 }, exp: { pieces: 2, len: 255.4 } },
  { id: '36b', f: '36', what: 'Divider end to wall (0.5 mm gap), both sides, fillet 4', sel: G(1, 'Math.abs(Math.abs(q[0])-1.71)<0.1&&Math.abs(q[1]-71.84)<0.1&&q[2]>10.6', 20), type: 'fillet', params: { leg1: 4, leg2: 4 }, exp: { pieces: 2, len: 68.7 } },
  { id: '36c', f: '36', what: 'Closed corner V seam via Between 2 faces, fillet 3', sel: `[]`, type: 'fillet', params: { leg1: 3, leg2: 3 }, face: [[0, [97.61, 73.67, 30], [1, 1, 0.2], 60], [0, [98.67, 72.61, 30], [1, 1, 0.2], 60]], exp: { pieces: 1, len: 50, lenTol: 0.12 } },
  { id: '36d', f: '36', what: 'Relief hole at corner (+,+), outer piece clicked, plug', sel: HOLE(1, 1, 'q[0]+q[1]'), type: 'plug', opts: { loop: true }, exp: { pieces: 1 } },
  { id: '36e', f: '36', what: 'Relief hole at corner (-,-), top piece clicked, plug', sel: HOLE(-1, -1, 'q[2]'), type: 'plug', opts: { loop: true }, exp: { pieces: 1 } },
  // 37 sliver strip on the weld edge (F-47), 0.05 mm web under a mouse hole (F-26), rib across a 1.5 mm base seam (W-49)
  { id: '37a', f: '37', what: 'Rib with 0.2 mm sliver strip (0.05 proud) on the root, fillet 6', sel: G(2, 'q[1]<-44.9&&Math.abs(q[2]-10)<0.1'), type: 'fillet', exp: { pieces: 1, len: 120 } },
  { id: '37b', f: '37', what: 'Rib other side, 0.1 mm step where two cuts meet, fillet 6', sel: G(2, 'q[1]>-35.1&&Math.abs(q[2]-10)<0.1'), type: 'fillet', exp: { pieces: 1, len: 120.1 } },
  { id: '37c', f: '37', what: 'Rib across the 1.5 mm base seam and over the 0.05 mm web, fillet 6', sel: G(3, 'Math.abs(q[1]-35)<0.1&&Math.abs(q[2]-10)<0.1'), type: 'fillet', exp: { pieces: 2, len: 193, note: 'V2.4.1: the 0.05 mm web is a sliver, not a face: the weld stops where the rib face under the hole is under 0.4 mm tall' } },
  { id: '37d', f: '37', what: 'Rib 2 other side, stitch 40 @ 100', sel: G(3, 'Math.abs(q[1]-45)<0.1&&Math.abs(q[2]-10)<0.1'), type: 'stitch', params: { stitchLen: 40, pitch: 100 }, exp: { pieces: 3, len: 120 } },
  { id: '37e', f: '37', what: 'Sliver side, 3 spaced tacks', sel: G(2, 'q[1]<-44.9&&Math.abs(q[2]-10)<0.1'), type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 3 } },
  // 38 10 mm wire under 4 mm tabs, contact at the tab EDGE (F-48)
  { id: '38a', f: '38', what: 'Wire + tab bottom (centre 2 mm forward of the edge), Between 2 faces, fillet 4', sel: `[]`, type: 'fillet', params: { leg1: 4, leg2: 4 }, face: [[1, [90, 4, 14.35], [0, 0.8, 0.6], 60], [2, [90, -8, 15.93], [0, -1, -0.4], 15]], exp: { pieces: 1, len: 60 } },
  { id: '38b', f: '38', what: 'Wire + tab bottom (3 mm forward), Between 2 faces, fillet 4', sel: `[]`, type: 'fillet', params: { leg1: 4, leg2: 4 }, face: [[1, [-90, 4, 14.35], [0, 0.8, 0.6], 60], [3, [-90, -8, 15.35], [0, -1, -0.4], 15]], exp: { pieces: 1, len: 60 } },
  { id: '38c', f: '38', what: 'Same as 38a, Flip (flare-bevel under the tab)', sel: `[]`, type: 'fillet', params: { leg1: 4, leg2: 4 }, opts: { flip: true }, face: [[1, [90, 4, 14.35], [0, 0.8, 0.6], 60], [2, [90, -8, 15.93], [0, -1, -0.4], 15]], exp: { pieces: 1, len: 60 } },
  { id: '38d', f: '38', what: 'Wire to base plate (flare-bevel), Between 2 faces, 5', sel: `[]`, type: 'fillet', params: { leg1: 5, leg2: 5 }, face: [[1, [0, 4.33, 8.85], [0, 1, 0.3], 80], [0, [0, 15, 6.35], [0, 0.5, 1], 80]], exp: { pieces: 1, len: 300 } },
  { id: '38e', f: '38', what: 'Bracket leg to base, outside, fillet 4', sel: G(2, 'Math.abs(q[1]+44)<0.1&&Math.abs(q[2]-6.35)<0.1'), type: 'fillet', params: { leg1: 4, leg2: 4 }, exp: { pieces: 1, len: 60 } },
  // 39 gusset pushed 1.5 mm into a 7ga angle across its bend: weld lines are intersection curves only (F-49)
  { id: '39a', f: '39', what: 'Intersection line, gusset side x=+4.75 (leg, bend arc, leg), fillet 6', sel: G(1, 'Math.abs(q[0]-4.75)<0.2'), type: 'fillet', exp: { pieces: 1, len: 165.9, lenTol: 0.04 } },
  { id: '39b', f: '39', what: 'Intersection line x=-4.75, stitch 30 @ 80', sel: G(1, 'Math.abs(q[0]+4.75)<0.2'), type: 'stitch', params: { stitchLen: 30, pitch: 80 }, exp: { pieces: 3, len: 90 } },
  { id: '39c', f: '39', what: 'Both intersection lines, fillet 5', sel: G(1, 'Math.abs(Math.abs(q[0])-4.75)<0.2', 20), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 2, len: 331.8, lenTol: 0.04 } },
  { id: '39d', f: '39', what: 'Angle leg end lap to base plate, fillet 5', sel: G(1, 'Math.abs(q[1]-120)<0.1&&Math.abs(q[2])<0.1'), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 100 } },
  // 40 weldment fused into one solid (F-50) + a separate gusset whose solid is reversed (F-54)
  { id: '40a', f: '40', what: 'Fused: upright front root, fillet 8', sel: G(0, 'Math.abs(q[1]+6.35)<0.1&&Math.abs(q[2]-12.7)<0.1'), type: 'fillet', params: { leg1: 8, leg2: 8 }, exp: { pieces: 1, len: 200 } },
  { id: '40b', f: '40', what: 'Fused: upright back root under 2 sniped gussets, fillet 6', sel: G(0, 'Math.abs(q[1]-6.35)<0.1&&Math.abs(q[2]-12.7)<0.1'), type: 'fillet', exp: { pieces: 1, len: 200 } },
  { id: '40c', f: '40', what: 'Fused: gusset to upright, both sides, fillet 6', sel: G(0, 'Math.abs(Math.abs(q[0]-60)-4.75)<0.1&&Math.abs(q[1]-6.35)<0.1&&q[2]>27', 50), type: 'fillet', exp: { pieces: 2, len: 170 } },
  { id: '40d', f: '40', what: 'Fused: gusset to base, one side, stitch 25 @ 60', sel: G(0, 'Math.abs(q[0]-64.75)<0.1&&Math.abs(q[2]-12.7)<0.1&&q[1]>7'), type: 'stitch', params: { stitchLen: 25, pitch: 60 }, exp: { pieces: 2, len: 50 } },
  { id: '40e', f: '40', what: 'Reversed gusset to upright, fillet 6', sel: G(1, 'Math.abs(q[0]-4.75)<0.1&&Math.abs(q[1]+6.35)<0.1'), type: 'fillet', exp: { pieces: 1, len: 85 } },
  { id: '40f', f: '40', what: 'Reversed gusset to base, both sides, 3 spaced tacks each', sel: G(1, 'Math.abs(Math.abs(q[0])-4.75)<0.1&&Math.abs(q[2]-12.7)<0.1', 50), type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 6 } },
  // 41 leaky STEP: unsewn upright, one face 0.02 mm off (F-51); open-shell upright, top face missing (F-35)
  { id: '41a', f: '41', what: 'Unsewn upright root, front, fillet 6', sel: GA('Math.abs(q[1]+5)<0.1&&Math.abs(q[2]-10)<0.1&&q[0]<-19'), type: 'fillet', exp: { pieces: 1, len: 100, nParts: 3 } },
  { id: '41b', f: '41', what: 'Unsewn upright root at the face moved 0.02 mm, fillet 6', sel: GA('Math.abs(q[1]-5.02)<0.05&&Math.abs(q[2]-10)<0.1&&q[0]<-19'), type: 'fillet', exp: { pieces: 1, len: 100, nParts: 3 } },
  { id: '41c', f: '41', what: 'Unsewn upright end x=-20, fillet 5', sel: GA('Math.abs(q[0]+20)<0.1&&Math.abs(q[2]-10)<0.1&&Math.abs(q[1])<5.1'), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 10, lenTol: 0.1 } },
  { id: '41d', f: '41', what: 'Open-shell upright root, both sides, fillet 6', sel: GA('Math.abs(Math.abs(q[1])-5)<0.1&&Math.abs(q[2]-10)<0.1&&q[0]>19', 20), type: 'fillet', exp: { pieces: 2, len: 200, nParts: 3 } },
  { id: '41e', f: '41', what: 'Open-shell upright, 3 spaced tacks one side', sel: GA('Math.abs(q[1]+5)<0.1&&Math.abs(q[2]-10)<0.1&&q[0]>19'), type: 'tack', params: { placement: 'spaced', count: 3 }, exp: { pieces: 3 } },
  // 42 mesh-converted bodies: every triangle a face (F-52)
  { id: '42a', f: '42', what: 'Faceted pipe to base, all around, fillet 5', sel: G(1, 'Math.hypot(q[0]+60,q[1])>29&&Math.abs(q[2]-10)<0.1'), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 'keys' } },
  { id: '42b', f: '42', what: 'Triangulated rib root, fillet 6', sel: G(2, 'Math.abs(q[1]+5)<0.1&&Math.abs(q[2]-10)<0.1'), type: 'fillet', exp: { pieces: 1, len: 90 } },
  { id: '42c', f: '42', what: 'Rib both sides, stitch 30 @ 60', sel: G(2, 'Math.abs(Math.abs(q[1])-5)<0.1&&Math.abs(q[2]-10)<0.1', 50), type: 'stitch', params: { stitchLen: 30, pitch: 60 }, exp: { pieces: 4, len: 120 } },
  { id: '42d', f: '42', what: 'Faceted pipe, 4 spaced tacks', sel: G(1, 'Math.hypot(q[0]+60,q[1])>29&&Math.abs(q[2]-10)<0.1'), type: 'tack', params: { placement: 'spaced', count: 4 }, exp: { pieces: 4 } },
  { id: '42e', f: '42', what: 'Click one facet edge of the pipe + Tangent edges = whole circle', sel: NT(1, [-29.85, 0, 10]), type: 'fillet', params: { leg1: 5, leg2: 5 }, exp: { pieces: 1, len: 189.2, lenTol: 0.02 } },
  { id: '42f', f: '42', what: 'Diagonal between two coplanar triangles of the rib face (not a real edge)', sel: G(2, 'Math.abs(q[1]+5)<0.1', 100), type: 'fillet', exp: { err: 'any' } },
  // 43 flange with no bend relief + 1 mm bulge (F-13), blind plug hole with a 0.1 mm skin (F-53), 8 mm flanges on 10ga (F-17)
  { id: '43a', f: '43', what: 'Angle leg free edge lap fillet to base, 4', sel: G(1, 'Math.abs(q[1]-60)<0.1&&Math.abs(q[2]-12.7)<0.1'), type: 'fillet', params: { leg1: 4, leg2: 4 }, exp: { pieces: 1, len: 130 } },
  { id: '43b', f: '43', what: 'Bend outside to base (flare-bevel), up to the unrelieved bend end, Between 2 faces, 4', sel: `[]`, type: 'fillet', params: { leg1: 4, leg2: 4 }, face: [[1, [-100, 0.41, 17.2], [0, -1, 0.15], 80], [0, [-100, -15, 12.7], [0, -0.4, 1], 80]], exp: { pieces: 1, len: 80, lenTol: 0.05 } },
  { id: '43c', f: '43', what: 'Angle leg end x=-10, fillet 4', sel: G(1, 'Math.abs(q[0]+10)<0.1&&Math.abs(q[2]-12.7)<0.1'), type: 'fillet', params: { leg1: 4, leg2: 4 }, exp: { pieces: 1, len: 60 } },
  { id: '43d', f: '43', what: 'Plug, 12 mm through hole in the leg', sel: G(1, 'Math.abs(q[2]-16.12)<0.1&&Math.hypot(q[0]+35,q[1]-30)<6.1'), type: 'plug', opts: { loop: true }, exp: { pieces: 1 } },
  { id: '43e', f: '43', what: 'Plug, blind 12 mm hole (0.1 mm skin left)', sel: G(1, 'Math.abs(q[2]-16.12)<0.1&&Math.hypot(q[0]+120,q[1]-30)<6.1'), type: 'plug', opts: { loop: true }, exp: { pieces: 1 } },
  { id: '43f', f: '43', what: 'Short-flange channel tips to base, both outsides, fillet 3', sel: G(2, 'Math.abs(Math.abs(q[1])-30)<0.1&&Math.abs(q[2]-12.7)<0.1'), type: 'fillet', params: { leg1: 3, leg2: 3 }, exp: { pieces: 2, len: 200 } },
  { id: '43g', f: '43', what: 'Short flange inside, stitch 20 @ 50', sel: G(2, 'Math.abs(q[1]-26.58)<0.1&&Math.abs(q[2]-12.7)<0.1'), type: 'stitch', params: { leg1: 3, leg2: 3, stitchLen: 20, pitch: 50 }, exp: { pieces: 3, len: 60 } },
  // 44 built-up beam: flange splice welded both sides (W-39) under a R20 web access hole (W-36); PJP bevel + fillet (W-23)
  { id: '44a', f: '44', what: 'Web to flange, one side, interrupted by the access hole, fillet 6', sel: G(2, 'Math.abs(q[1]-5)<0.1&&Math.abs(q[2]-16)<0.1'), type: 'fillet', exp: { pieces: 2, len: 560 } },
  { id: '44b', f: '44', what: 'Web to flange, both sides, fillet 6', sel: G(2, 'Math.abs(Math.abs(q[1])-5)<0.1&&Math.abs(q[2]-16)<0.1', 50), type: 'fillet', exp: { pieces: 4, len: 1120 } },
  { id: '44c', f: '44', what: 'Flange splice, top side, through the access hole, groove cap 8', sel: G(0, 'Math.abs(q[0]+1.5)<0.1&&Math.abs(q[2]-16)<0.1'), type: 'groove', params: { width: 8 }, exp: { pieces: 1, len: 200, mid: [0, 0, 1] } },
  { id: '44d', f: '44', what: 'Flange splice, back side (back weld), groove cap 8', sel: G(0, 'Math.abs(q[0]+1.5)<0.1&&Math.abs(q[2])<0.1'), type: 'groove', params: { width: 8 }, exp: { pieces: 1, len: 200, mid: [0, 0, 1] } },
  { id: '44e', f: '44', what: 'PJP 45 deg bevel 10 deep, groove cap 14', sel: G(4, 'Math.abs(q[1]-215)<0.1&&Math.abs(q[2]-25)<0.1'), type: 'groove', params: { width: 14 }, exp: { pieces: 1, len: 200, mid: [1, 220, 3] } },
  { id: '44f', f: '44', what: 'Fillet reinforcement 10 on the bevel side', sel: G(4, 'Math.abs(q[1]-215)<0.1&&Math.abs(q[2]-25)<0.1'), type: 'fillet', params: { leg1: 10, leg2: 10 }, exp: { pieces: 1, len: 200 } },
  { id: '44g', f: '44', what: 'Stem square side, fillet 6', sel: G(4, 'Math.abs(q[1]-206)<0.1&&Math.abs(q[2]-25)<0.1'), type: 'fillet', exp: { pieces: 1, len: 200 } },
];
