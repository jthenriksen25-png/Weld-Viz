# Stress cycle 9 (2027-01-01): 10 new parts, 64 welds (mostly poorly modeled CAD)

> **Status V2.9.0:** cycle 9 cases 64/64 (first run 41/64; 2 misses were harness selector slips and 6 were the 0-thickness surface
> selectors, rewritten for the thickened sheet); full harness 531/531.

Parts: `testdata/oem/cycle-2027-01-01/` (README table). Cases: `test/oem-weld/cases-c9.mjs`. Selectors name the part by a regex on its
name (`GN`) so a part split on load does not shift them. Run: `npm run build` then `node test/oem-weld/run.mjs 85 86 87 88 89 90 91 92 93 94`.

### Expected results (written before running)
- 85 (F-70 rolled shell, longitudinal seam left 0.8 mm open): base loop open by the slot welds as one bead 857.2 (inside 817.3), 4 tacks,
  6 degree stitches; the seam as a groove = ONE cap 300 long whether one or both seam edges are picked, centred on the opening.
- 86 (F-71 internal partition face in the base): the base loads as ONE part; stem roots over the partition line 200 (and 2 x 95.2 round
  the gusset), tacks, gusset foot 80, Between 2 faces with the base top picked on one side of the partition = 200, lap edge 80, plug.
- 87 (F-72 zero-thickness surfaces): the surface gusset and the midsurface clip weld like sheet parts (gusset foot 80 both sides, edge to
  the upright 100, tacks; clip foot / leg across the 1.5 mm midsurface offset).
- 88 (W-54 curved strap on a pipe, clean): radial plug hole and slot in the curved lap fill; strap top arc 176.2 (stitches, tacks), side
  edge 80, pipe base loop 528.7.
- 89 (F-73 one face flipped): stem root with the flipped leg face 200, -y root 2 beads, stitches, tacks, bar with flipped cylinder 79.8,
  Between 2 faces on the flipped face 200, gusset foot 80.
- 90 (F-74 etched part marking, 0.2 mm text cut into the base across the stem root, "G2" on the gusset): ONE click on the stem root takes
  the whole 200 mm edge, one bead; tacks, stitches, gusset foot 80, Between 2 faces 200.
- 91 (W-35 harder, W-46, F-75): 25 mm fillets on the 60 / 120 deg sides with the multi-pass note; stitch; hard-facing the free lip edge is
  refused with the free-edge reason; butt with the V modeled underneath: top square butt cap 100 centred on the seam; groove picked on the
  underside bevel edge fills the V and is centred on it.
- 92 (W-34 skip welding, clean): full fillet 1000, stitch 50 @ 150 (7-8), skip-fill pass 50 @ 100 starting 50 in (9-10), staggered both
  sides (13-16), 8 tacks, chain stitch on all four roots (20-24).
- 93 (F-71 + F-73 + F-72 combined): base loads as one part; stem roots across the partition / flipped top 200, tacks, stitch; midsurface
  clip foot edges; Between 2 faces on the flipped top 200.
- 94 (W-30 harder, F-70 harder): stud coped to the 12in shell all round 29.9, tacks, degree stitches; shell base loop open 0.3 mm 1017.3,
  degree stitches; tapered open seam 0.3 -> 1.2 mm, both edges = one cap 300.

**First run:** 41/64. Behaved first time: curved strap plug / slot / lap fillets (88, W-54), flipped faces on edges (89: the STEP reader
already heals face orientation), 25 mm multi-pass, hard-facing refusal, skip / staggered / chain stitches (92), studs on a curved shell.
**Harness slips:** 89b/90f root selector min length 100 dropped the 55 mm piece beyond the gusset (now 40).
**Selectors rewritten (not goalposts):** 87a-f, 93d/e named the midsurface edges; the app now thickens the sheet, so they name the edges
of the 3 mm sheet (leg edge 61.5 = 60 + half the thickness at the mitred corner; foot side 41.5).

## C9-1 Internal partition face: base loaded as 2 parts "Part 1/2" (F-71; fixed V2.9.0)
86a-g, 93a-f: the STEP reader gives one unnamed mesh per piece, each carrying the internal face; welds across the line stopped, Between 2
faces only took half the plate, stems on it built nothing (93). Fix (`readStep` + `repair.js internalFaces`): unnamed meshes of one named
product that carry the same planar face facing opposite ways are merged into one part and both copies of that face dropped (load toast).

## C9-2 Zero-thickness surface parts: no edges, nothing to weld (F-72; fixed V2.9.0)
87a-f, 93d/e: a surface has only open boundary edges, which the edge finder skips (0 edges on the gusset). Fix (`repair.js
thickenSurfaces`, in `installModel`): an open sheet (boundary long against its area) is thickened, centred on the surface, to twice the gap
to the part it sits against (midsurface export) or 3 mm; mitred at folds, side walls on the boundary. Load toast and info line "X has no
thickness in the CAD (surface only): welded as a 3 mm sheet".

## C9-3 Between 2 faces on a flat face split into coplanar pieces took one piece (F-71/F-41; fixed V2.9.0)
86e, 89g, 90e, 93f: 80 / 100 of 200. Fix (`samePlaneFaces`, facepair.js; `onFacePick`): coplanar faces of the same part, facing the same
way and connected to the picked face, are taken with it (like `sameCylinderFaces` for split cylinders).

## C9-4 Etched part marking split the stem root into 33 pieces (F-74; fixed V2.9.0)
90a: one click gave 121.9 of 200. The letters' edge ends on the base were taken as foreign nodes and split the stem's edge. Fix
(`splitAtForeignNodes`): a run of 4+ split points each within 4 mm of the next is dropped (text, knurl, serrations), real joint ends
(gusset 9.5 mm, tabs) stay.

## C9-5 Open seam groove: two caps, cap not centred (F-70; fixed V2.9.0)
85e/94e: both seam edges gave two caps (600 mm): the faces look 90 deg apart, so `dedupSeams` kept both. 85f: cap 1.15 mm off the
opening: the edge had become a self-gap weld line at load (root moved across the slot), which the groove skips for centring. Fix: `dedupSeams`
also merges two edges whose faces look toward each other across the gap (a back weld looks away); `jointPass` gives a groove the edge as
modeled (`ch.orig`, kept by `markSelfGapEdges`).

## C9-6 Groove picked on a 26 mm wide V (prep on the underside): cap lay on the bevel edge (F-75; fixed V2.9.0)
91f: the opening was wider than the 10 mm default cap, so it was never measured. Fix: the opening is looked for up to 60 mm; an opening
wider than the cap - 3 mm widens the cap to opening + 3 mm (1.5 mm over each toe), info "(widened to X to cover it)", then fills the V.
Harness: spike reference size includes the widened cap.

### Still open
- W-34: no weld sequence / order numbers (only the skip-fill and staggered patterns); W-46 hard-facing and W-29 spot welds not supported.
- F-72: the thickness of a surface part is guessed (2 x gap, else 3 mm); no UI to set it.

# Stress cycle 8 (2026-12-31): 10 new parts, 56 welds (mostly poorly modeled CAD)

> **Status V2.8.0:** cycle 8 cases 56/56 (first run 38/56; 6 of the 18 misses were harness selector slips and 2 expectations were
> wrong, so 46/56 real); full harness 467/467.

Parts: `testdata/oem/cycle-2026-12-31/` (README table). Cases: `test/oem-weld/cases-c8.mjs`. New check: `exp.errRe` = the refusal must give
the reason (regex on the error / toast text). Run: `npm run build` then `node test/oem-weld/run.mjs 75 76 77 78 79 80 81 82 83 84`.

### Expected results (written before running)
- 75 (F-65 modeled threads): rod threaded right into the plate welds all round like a plain rod (1 bead, ~50.3 mm, thread notch bridged),
  3 tacks; rod with shank fillet / 4 degree stitches x 8 mm; weld nut with a modeled internal thread: hex fillet 83.1 mm, 3 tacks.
- 76 (F-66 cylinder faces split in quarters / halves): the 4-arc pipe loop and the 2-arc bar loop weld as one closed loop (279.3 / 99.7 mm),
  tacks and degree stitches spread round the whole loop, not per arc.
- 77 (F-67 plant coordinates, 152 m from the origin): every weld as on a part at the origin: roots 200 mm (+y passes under the snipe),
  tacks, gusset foot 75, gusset edge 85 and 100 with the base top as a Flat-face end, Between 2 faces 200, lap stitch, plug.
- 78 (F-68 modeled bead bodies): an edge already covered by a modeled weld body is refused with a reason that says the weld is already
  modeled (also when the bead body sits 0.1 mm into both parts); the -y root stops at the gusset (2 beads, 290.5); unmodeled gusset edges weld.
- 79 (F-69 plug holes over a wrong-hand hole pattern): plug over solid base fills; plug right over a hole in the base is refused (reason
  mentions the hole); plug half over a hole builds a bead with a warning about the hole under it; lap edge fillet / stitch normal.
- 80 (W-53 hopper, compound-angle corners 1.5 mm open): corner seam from its two outer edges or via Between 2 faces = one 489.9 mm bead,
  tacks; inside corner edge bridges the gap (gap note); bottom edges to the ring flange 197.9 each, 1-4 beads for all four.
- 81 (F-45 harder, one-body box with 0.25 mm butt-corner gaps): inside corner edge welds to its own body across 0.25 mm (56.6), tacks;
  outside flush slot groove cap 60; bottom loop 700 to the floor; inside bottom edge (concave, same body) 142.7.
- 82 (W-35 harder, W-29): 20 mm fillets on the acute 70 deg and obtuse 110 deg sides with the multi-pass note; stitch; a spot weld
  (plug on a lap edge) is refused; 3 mm on 14ga gets the over-welded note; tacks.
- 83 (F-66 harder, saddle with split halves): saddle loop 193.2 mm as one bead, 4 tacks, 4 degree stitches, pitch stitches.
- 84 (F-68 harder, ring bead modeled 0.1 mm into both parts): stub under the modeled ring refused with the reason; plain stub fillet 189.4, tacks.

**First run:** 38/56. Behaved first time: modeled threads (75, F-65), split cylinder faces incl. the saddle (76e/f, 83), the whole bracket
152 m from the origin (77, F-67: no precision trouble at that offset), plug over solid base, lap edges, hopper bottom edges, box bottom /
inside bottom, skewed 20 mm fillets, spot-weld refusal, plain stubs.
**Harness slips:** 76a-d pipe selector tolerance 0.1 mm (chord midpoints of the R44.45 loop are further in: 0.5); 81a/c the inside corner
edge is already moved across the 0.25 mm gap at load (self-gap line on wall A's face, y 3.42), selector looked at y 3.67.
**Expectations corrected:** 81b slot is 56.6 long (the box bottom is solid under it, not 60); 78f spaced tacks count per bead (the gusset
splits the root into 2 beads: 6 tacks).
**Harness fix (not a goalpost):** the gap check skips the end point of an open weld where a second part is also within reach (80d bottom
end: the ring flange 0.5 mm away was taken as the mate).

## C8-1 Weld already modeled as a bead body: unclear refusal (F-68; fixed V2.8.0)
78a/e, 84a: "This edge is buried inside another part (overlapping bodies)". Fix (`buriedRanges` records the covering parts and the
nearest-part "mates", `modeledWeldBody`): a covering body named like a weld, or lying wholly within max(12 mm, 2.5 legs) of the weld line
(`ctx.partNear`), gives "A weld is already modeled here: X is a weld bead body covering this edge". A bead body sitting 0.1 mm into the
parts was taken for the mate, so the mates are checked too.

## C8-2 Plug over a hole in the mate (wrong-hand part): filled anyway, no warning (F-69; fixed V2.8.0)
79b/c: the plug filled a hole that has a hole under it. Fix (`buildPlug`): plate thickness measured just outside the loop, then points
across the hole just under the plate are tested for metal; > 85 % open = refusal ("Nothing under this hole to plug into ... wrong-hand or
mirrored part?"), 15-85 % = info "about X% of the plug is over a hole in the part below".

## C8-3 Hopper open corner from its two outer edges: two separate beads (W-53; fixed V2.8.0)
80a/c: each outer corner edge found the other plate across the 1.5 mm gap on its own (joint kind "mate"), so `openCornerChain` (only for two
"free" edges) never ran, and the end faces that look at each other are parallel (no meeting line). Fix (`jointPass`): two edges on two
parts may also be "mate"/"gap"; `openCornerChain` uses the edges' OTHER (outer) faces when the facing faces are parallel.

## C8-4 Between 2 faces on a slanted open corner ran 10 mm into the flange (W-53; fixed V2.8.0)
80b: 501.7 mm (expected 489.9), 2.7 % inside the flange, 30 non-manifold edges. The seam span came from all face vertices projected on the
slanted line (trapezoid corners far from the line project past the end), and the face's edge stayed within the 9 mm gap tolerance below
z=0. Fix (`faceFaceChain` step 3): a face that has corners next to the line ends at those corners.

## C8-5 Inside corner across a parallel gap: lower half of the bead did not reach the mate (W-53; fixed V2.8.0)
80d: on one segment the nearest point of the mate was its END face (looking straight back across the gap), so the leg was aimed into the
gap and the section sweep fell back to the ring builder (no gap bridging). Fix (segment info in `buildWeld`): a mate normal facing back
along the welded face keeps the mate's face a little further out (the face the leg lies on) as an alternative, tried only where the
sweep finds no bead (replacing it outright broke 13 old cases: in a T the floor also looks back at the stem's bottom face).

## C8-6 Lap edge over-weld not flagged (82e; new rule V2.8.0)
3 mm fillet along the edge of a 14ga (1.9 mm) lap: no note (1.5x + 0.3 rule). AWS D1.1 limits a fillet along the edge of a plate to the plate
thickness (under 1/4in) or thickness - 1/16in. `memberThickness` now detects a lap (the edge's face lies on the mate) and the info line says
"X leg is over the Y maximum along the edge of the Z lapped plate (AWS D1.1)".

**Still open:** W-29 spot welds and W-46 hard-facing not supported; W-35 pass layering not drawn; F-67 checked only to 152 m (no recentring
on load; exports keep the original coordinates).

# Stress cycle 7 (2026-12-29): 10 new parts, 52 welds (mostly poorly modeled CAD)

> **Status V2.7.0:** cycle 7 cases 52/52 (first run 31/52; 4 of the 21 misses were harness slips, so 35/52 real); full harness
> 411/411 (the old open 13d and 62b are fixed too).

Parts: `testdata/oem/cycle-2026-12-29/` (README table). Cases: `test/oem-weld/cases-c7.mjs`, expectations written before the first run.
New checks: `exp.bbHi` = the bead must reach a coordinate (reinforcing fillet toe, leg increased by the gap); `exp.info` now matches the
full editor info line (`hooks.statsLine`, page.js `r.line`). Run: `npm run build` then `node test/oem-weld/run.mjs 65 66 67 68 69 70 71 72 73 74`.
Behaved first time: studs and a rib a few microns into / off the plate (65, F-62, fillets and stitches), wall split in two bodies and a
sprung wall incl. Between 2 faces (66b-f), pipe mitre cap / tacks / stitch with a 0.8 mm high-low (67a-c), square side of a sunk stem
(68c/e), 0 -> 3 mm tapered gap fillets and stitches over a near-collinear bottom edge (69c-e), flare-bevel on a non-concentric outer bend
and the gusset inside it (71, F-64), lug with a DXF profile and a 0.1 mm step (72 sizes / tacks / offsets), HSS mitre caps (73a/b/e),
lid corners half-open and flush (74).

**Harness slips (not app changes):** 65 stud selector `q[0]--50` (syntax), 71a/e face click 10 mm off the bend arc, 71c/d and 72a/c took
the short end edges (straight edges only have end points: cycle-7 selectors now also test every segment midpoint).

## C7-1 Tab lines of tabs thicker than their slot: doubled, not joined (F-63; fixed V2.7.0)
70a/b/d: where a too-thick tab leaves its slot, the body/body crossing line ran out and back over itself (80 mm for a 40 mm tab, 43
non-manifold edges) and ended 0.3 mm short of the bracket's bottom edge, so edges + tab lines gave 2-4 beads and "stops at a sliver".
Fix (`intersect.js`): `unfold` keeps the longest run between turn-backs; an open line ending within 0.6 mm of a modelled edge corner on its
own continuation ends on it; `mergeChains` adopts a crossing line picked with modelled edges of the part it runs on as an ordinary edge of
that part (slots negated), so the bracket's bottom edges and both tab lines are one 160 mm bead.

## C7-2 Spaced tacks round a small loop overlapped (W-30; fixed V2.7.0)
65c/d: 3 or 4 tacks of 12 mm round a 3/8in stud (30 mm loop) overlapped into one non-manifold ring. Fix (`buildWeld`, closed loops): the
asked number of tacks stays and each is shortened to 60 % of the spacing. Info: "tacks shortened to X to fit round the small loop".

## C7-3 Open corner from its two outer edges (13d, W-25; fixed V2.7.0)
66a and the old 13d: "Nothing is welded" (each edge is a free edge on its own). Fix (`jointPass` -> `openCornerChain`, core.js): when
exactly two free, parallel edges 0.3-15 mm apart are picked, each edge's face that looks toward the other is found and the seam is built
as Between 2 faces on those faces. Info: "open corner filled between the two edges".

## C7-4 Pipe mitre with a high-low: both loops gave two caps (W-24, F-61; fixed V2.7.0)
67d: `dedupSeams` compares the seam faces' look at one point; round a pipe mitre with one pipe 0.8 mm high that came out -0.71. Fix: two
closed loops are one seam when both open to the outside (or both to the inside) of the tube and lie within reach of each other.

## C7-5 Bevelled stem sunk into the base: groove built a cap only (F-03, W-23; fixed V2.7.0)
68a/b/d: the root is a body/body crossing line (stem 0.5 mm into the base), so `bevelPrep` (needs a real stem edge) found nothing and the
cap sat on the bevel, 11 % inside metal. Fix: a crossing line is also tried as the stem's root edge (slots negated); bevel fill now also
works for a stitched groove.

## C7-6 Reinforcing fillet size, field weld, gap added to the leg, multi-pass (W-23, W-32, W-13, W-35; new in V2.7.0)
68b, 72a/b, 69b, 69a/72c had no way to say it. New: Groove "Reinforcing fillet" (bevel fill toe moves out on the mate by that size;
info "bevel X filled flush + Y reinforcing fillet"); "Field weld" option in More options (info line starts with "⚑ field weld", CSV schedule
column "Field weld"); fillet/stitch/tack "Add the root gap to the leg" (AWS D1.1: over 1/16in the bead is rebuilt with leg + max root gap;
info "leg increased by the X gap to Y"); info "multi-pass: about N passes" above 8 mm (N = ceil(1.3 (leg/8)^2)).

## C7-7 Tacks round a mitre (old C6-6 / 62b, 73c/d, W-24; fixed V2.7.0)
Tacks round a seam that is a butt over 35-85 % of its length (square tube mitre) were all flat caps; the inside-corner one ran into the
other tube. Fix: such a weld is built twice (`weld._tackKind`): tacks on a flush / high-low spot (`jointAt`) as small caps, the others as
fillet tacks; the two results are merged. Seams under 35 % butt (pipe mitre) keep fillet tacks as before.

## C7-8 Plug on a slot filled by a tab: wrong message (F-63; fixed V2.7.0)
70e: refused (right) but said "outside edge of the part". Now: "This hole is filled by another part (tab or pin through it) – weld that
part to this one with a Fillet along where it comes out of the hole".

Still open: W-29 spot welds, W-46 hard-facing (not supported); W-35 pass layering not drawn; field-weld flag symbol not drawn on the model.

# Stress cycle 6 (2026-12-27): 10 new parts, 54 welds (mostly poorly modeled CAD)

> **Status V2.5.0:** cycle 6 cases 53/54 (first run 39/54; 7 of the 15 misses were harness selector slips, so 45/54 real); full harness
> 357/359 (open: the known 13d and 62b).

Parts: `testdata/oem/cycle-2026-12-27/` (README table). Cases: `test/oem-weld/cases-c6.mjs` (new check `exp.zmin` = the groove bead must
reach down into the opening), expectations written before the first run. Run: `npm run build` then
`node test/oem-weld/run.mjs 55 56 57 58 59 60 61 62 63 64`. Harness metrics only (lean mode). 8 of 10 parts carry CAD / fit-up defects.
Behaved first time: intersection loops of untrimmed HSS / pipe members (55, F-60), knife plate in a slotted pipe incl. the weld stopping
where the plate ends 20 mm short of the slot end (56, W-52), weld lines over bases and lap bars split into 2 bodies (57a/d/e, F-58),
S-shaped hem edge on one connected body with coincident faces (59, F-44), open corner with a 1 -> 4.3 mm springback gap incl. Between
2 faces (60), 16 mm multi-pass fillet, offsets, fixed length, 0 -> 2.4 mm tapered root gap (63), gusset across an angle split into
3 bodies at the bend (64).

**Harness slips (not app changes):** 55a/c/e loop selector cut off the tube's corner radii (max(|dx|,|dz|) > 14.5 is false on the arcs);
57b/e and 63a/f selectors also took the short end edges (straight edges only have end points; min length added).

## C6-1 Staggered intermittent not supported (W-05; fixed V2.5.0)
57c: both sides of a rib, 40 @ 100, staggered: got the chain pattern (6 stitches opposite each other). Expected 5 (3 + 2 in between).
Fix: new stitch option `stagger` (editor: "Staggered (both sides: 2nd side offset 1/2 pitch)"): every second path of the weld has its
stitches moved half the pitch along and the ones that no longer fit dropped (`buildWeld`, after `computeIntervals`). Callout shows
"staggered".

## C6-2 Edge buried inside another part welded anyway (F-59; fixed V2.5.0)
58c/f: a gusset copy mirrored about the wrong plane overlaps the first by 5 mm; its inner bottom / back edges lie inside the other
gusset. Got a full bead inside the metal (11 % deep). Expected: clear refusal. Fix: `buriedRanges` (engine.js): along the edge, the
points 0.3 mm off either face, 0.3 and 0.6 leg up it, inside a THIRD part (not the welded part, not its mate: `ctx.insideParts`, new;
`makeTester.insideObjs`) are buried; > 80 % buried = the whole edge ("This edge is buried inside another part"), shorter stretches
(>= 1 leg) split the weld like `blockedRanges`. Info: "skips N stretch(es) buried inside another part". Off with Flip. First version
(any part) cut 11a / 14d at acute corners, where those points lie inside the mate.

## C6-3 High-low butt: groove on the root side warned "T / fillet joint" (F-61; fixed V2.5.0)
61b: back gouge cap on the root side of a single-V whose plates are 1.5 mm high-low. `jointKind` only counted a butt when the mate's face
continues this face within 1 mm, so the step read as a T. Fix: `jointKind` also returns `hilo` (mate face parallel, same normal, up to
3.5 mm off); the groove "T / fillet joint" warning needs butt + hilo < 10 %. The fillet "looks like a butt" warning is unchanged.

## C6-4 Groove cap did not fill the V / bevel (W-15, W-20; fixed V2.5.0)
61a/e: single-V and PJP bevel caps were a thin cap on top; the opening under it stayed empty (bead bottom at the plate top). Fix:
`grooveProfile` walks down the middle of the opening from under the cap, re-centring between the walls (`castRay` both ways), until it
closes, meets metal, opens out under the plates or widens again (hollow section); `grooveRing` then adds both walls and the root to the
section, so the bead fills the prep. Only for Groove with a detected opening (gap > 0.2 mm). Info: "cap centred on the X opening, filled
Y deep".

## C6-5 Mitre groove loop: open root faces at the loop seam, both loops = two caps (W-24; fixed V2.5.0)
62a/d: a full-loop groove cap had 3 open edges at the loop's start (the root face strip was never closed round the loop); selecting both
mitre loops gave two caps (`dedupSeams` compared the faces' look at the two loops' mid-points, and the two loops of a mitre look ~90 deg
apart). Fix: root strips close round a full loop; `dedupSeams` compares at matching places and accepts > -0.3 for two closed loops (a
back weld still looks the opposite way).

## C6-6 Tacks on a mitre loop (W-24; fixed V2.7.0, see C7-7)
62b: 4 spaced tacks round a mitre are all built as caps (the seam is 48 % flush butt); the one on the inside corner (a concave 90 deg
corner where a fillet tack belongs) lies flat and runs into the other tube. Needs a per-tack joint decision (cap on flush / outside
stretches, fillet in the inside corner). Groove caps round the same loop are fine.

# Stress cycle 5 (2026-12-25): 10 new parts, 62 welds (mostly poorly modeled CAD)

> **Status V2.4.1:** cycle 5 cases 62/62 (first run 50/62; 3 of the 12 misses were harness slips); full harness 304/305 (only the known 13d open).

Parts: `testdata/oem/cycle-2026-12-25/` (README table). Cases: `test/oem-weld/cases-c5.mjs` (new checks `exp.gap`, `exp.info`),
expectations written before the first run. Run: `npm run build` then `node test/oem-weld/run.mjs 45 46 47 48 49 50 51 52 53 54`.
Harness metrics only (lean mode). 7 of 10 parts carry CAD defects (rule 7). Behaved first time: doubler lump with an S-shaped edge
(45a/b), gusset edge running flat + bend radius + flat incl. stitches across the bend (45c/d), plate corners over a 0.3 mm gap and a
0.4 deg tilt (47), polygon plug holes / polyline slot (48a-c, g), every face a B-spline surface incl. a Flat-face end and Between 2 faces
(49), nearly collinear sketch lines incl. a 0.04 mm segment picked up by Tangent edges (50), a rib going from a 1 mm gap into 1 mm of
interference (51a/b), double-V / J / PJP caps (52a,b,d-g), concave / flat contour (53c/d), countersunk plug full fill (54a/b), notch
sides as a fillet (54e).

**Harness slips (not app changes):** 45e selector took the 9.5 mm edges across the gusset (joined both sides into one loop); 48 generator
dropped the corner tangent points (outline had a 0.7 mm kink, the click missed it); 49e camera looked through the upright at the bar.
**Expectation corrected:** 51c, the gusset sits on the +y side of the rib, so that side is 146 mm (2 stitches): 5 pieces / 150 mm.

## C5-1 Snipe cut 0.05 mm short: weld ran on along the tongue (F-26; fixed V2.4.1)
46a-c, f: bottom edge of a gusset whose snipe leaves a 0.05 mm tongue along the base is one B-rep edge (99 mm); the bead ran the full
99 mm, wrapping up the snipe, and tacks/stitches were spaced over it. Expected: stops at the snipe (85 mm). Fix: `thinRanges` (engine.js)
samples the edge every 0.5 mm; where the welded part's leg face ends within min(0.4 mm, 0.3 leg) of the edge (point just under the face,
and 0.25 deeper, both air) it is a sliver. Slivers at an end move the start/end in before stitches/tacks are spaced (like `freeEnds`),
slivers in the middle split the weld (like `blockedRanges`). Info: "stops at N sliver(s) of the part". Also fixes the open 37c (0.05 mm
web under a mouse hole): now 2 beads, 193 mm (case updated).

## C5-2 Both edges of one groove seam selected: two caps on top of each other (W-16; fixed V2.4.1)
52c: known leftover ("groove cap de-dup"). Fix: `dedupSeams` drops a groove path that runs alongside an earlier one within cap width + 2
mm over 80 % of both, and whose faces look the same way (a top cap and a back weld stay two welds).

## C5-3 Countersunk plug, partial fill built as a Ø22 slug inside the metal (W-50; fixed V2.4.1)
54c: the plug's sides were a straight prism of the clicked loop (Ø22 csk top edge) down to the base; a 50 % fill surface sat 2 mm into
the metal (99 % of the bead "deep in metal"). Fix (`buildPlug`, flat loops): the fill surface edge and the side wall follow the hole wall
at each height (ray from the axis out to the wall), so the fill is the countersink cone above, the plain hole below.

## C5-4 Open notch as a plug filled the whole plate (W-51; fixed V2.4.1)
54d: a notch at the plate edge has no loop of its own; the loop search returned the plate's outline and the plug filled the whole
plate (800 mm loop). Expected: clear refusal (notch weld not supported). Fix: `buildPlug` refuses a flat loop whose inside (just in from
the edge, under its face) is metal: "This loop is the outside edge of the part, not a hole ... weld its sides with a Fillet".

## C5-5 False "over-welded thin stock" note where the edge is buried in the mate (fixed V2.4.1)
51c (rib 1 mm into the base) reported 0.7 mm member thickness: `memberThickness` measured from a point inside the base up to the base top.
Now a cast that ends on another part is ignored.

## C5-6 Fillet in a root gap: no D1.1 size note (W-13; added V2.4.1)
53a: gap bridged correctly. The info line now adds "over 1/16in: AWS D1.1 increases the fillet leg by the gap" when the gap is over
1.6 mm (fillet/stitch/tack). The leg itself is not changed (the drawing size is kept).

## Still open
- 13d (old): two outer corner edges of an open corner -> "Nothing is welded" (Between 2 faces works).
- W-23: no separate reinforcing fillet size. W-05 staggered stitches, W-29 spot, W-30 stud, W-35 multi-pass still not supported.
- 54b: clicking the inner (Ø14) edge of a countersunk hole fills only the plain hole up to the countersink (the countersink stays empty).
- F-44 on one connected body with a curved edge: the generator could only write the doubler as a 2nd lump of the body, which the app
  loads as its own part (45); the SJ35896 S-edge remains the only test of the one-connected-body case.

---

# Stress cycle 4 (2026-12-23): 10 new parts, 55 welds (poorly modeled CAD)

> **Status V2.4.0:** cycle 4 cases 55/55 (first run 39/55 after harness slips; raw 29/55); full harness 242/243 (only the known 13d open).

Parts: `testdata/oem/cycle-2026-12-23/` (README table). Cases: `test/oem-weld/cases-c4.mjs` (new check `exp.nParts`), expectations written
before the first run. Run: `npm run build` then `node test/oem-weld/run.mjs 35 36 37 38 39 40 41 42 43 44`. Harness metrics only (lean mode).
9 of 10 parts carry CAD defects (rule 7). Behaved first time: origami V seam + relief-hole plugs (36), sliver strip / 0.1 step / 0.05 web /
1.5 mm base seam (37), wire under tab edges incl. Flip and wire-to-plate flare (38), reversed gusset (40e/f), mesh-converted bodies incl.
tangent run round a 48-facet pipe and refusing a coplanar triangle diagonal (42), bend with no relief + blind plug hole + 8 mm flanges (43),
beam splice both sides through the access hole (44a-d).

**Harness slips (not app changes):** 10 selectors took the short edges across a plate's thickness (a straight edge has only end points,
so "every point on the side face" also matched its crossing edges) or the top edge of a lap instead of the root; 40 base made wider (the
gusset overhung its edge). Corrected before any fix: 39/55.

## C4-1 Weldment fused into one solid: bead built inside the metal (F-50; fixed V2.4.0)
- 40a-d: upright/gusset/base merged into one body. Expected ordinary fillets; got 48-61% of each bead inside the upright (the edge is a
  concave edge of one part, so the side logic for "edge of part A against part B" put the bead on the wrong side), or "Nothing is welded".
- Fix: `markConcaveEdges` (core.js): an edge where points just past the corner into each face's metal are inside the SAME body (and the
  bisector point is not) becomes a weld line like Between 2 faces (`virtual`, `concave`, mate slot = -(normal)).

## C4-2 Self-overlapping body: inside test fooled, duplicate weld line (F-43, F-44; fixed V2.4.0)
- 35b/c (hem flush on its wall): bead on the right side but 34% "inside metal": `isInside` used parity with one ray, and the two coincident
  faces (hem leaving, wall entering) count as one hit. Fix: `makeTester.isInside` uses the winding number per mesh (sign of the hit face
  normal; same-side hits at the same distance count once; non-zero = inside, so reversed solids still work).
- 35a (hem 0.1 mm into the wall): two weld lines 0.1 mm apart (the non-manifold line and the hem's buried edge), clicking gave either or
  both (bead doubled to 220 mm). Fix: `markLapEdges` drops a buried edge that runs alongside an overlap line (`alongside`, 0.3 mm).

## C4-3 Leaky STEP body fell apart into loose faces (F-51, F-35; fixed V2.4.0)
- 41a-e: an unsewn solid (6 faces, no shared edges) / open shell loaded as 11 unnamed "Part N" one-face parts; every edge came twice
  (bead doubled, non-manifold) and fillets ran inside the metal. Fix: `readStep` merges a product's unnamed one-face meshes back into one
  part named after the product (only when every mesh of that product is a single loose face). Open shell (41d/e) now welds too.

## C4-4 Intersection lines ran round the end of a pushed-in gusset (F-49; fixed V2.4.0)
- 39a/b: gusset pushed 1.5 mm into an angle across its bend. Each intersection line was one side + the 9.3 mm crossing at one end
  (175 mm), so a click on the side took the end too. Fix: `intersectionChains` splits a line where a face of either body turns > 40 deg
  (gusset end corners); the bend arc stays in one line (165.9 mm = leg + R4.55 arc + leg, as calculated).

## C4-5 Groove on a bevelled T refused as "T / fillet joint" (W-23; fixed V2.4.0)
- 44e: 3/4in stem, 45 deg x 10 bevel, groove picked on the bevel root. Got the wrong-type error and a cap half inside metal on the root.
- Fix: `bevelPrep` (engine.js): root edge with one face on the mate and the other facing it at 18-72 deg = groove prep. The groove fills the
  bevel flush to the plate face plus a crown (legs = bevel width up the plate, bevel run on the mate; groove + fillet reinforcement look).
  Info line: "bevel X filled flush + crown". Also groove-type beads built by the fillet builder no longer get NaN (`convex` default).

## Still open
- 13d (old): two outer corner edges of an open corner -> "Nothing is welded" (Between 2 faces works).
- 37c: the 0.05 mm web under the mouse hole is welded over as if solid (one bead through the hole region); a shop would wrap/stop at the hole.
  Not flagged by the metrics; no visual check this cycle.
- W-23: fillet reinforcement size is the bevel's own crown; a separate reinforcing fillet size is not offered.
- F-44 curved (S-shaped) hem edge not modeled this cycle (straight hems only).

---

# Stress cycle 3 (2026-12-21): 10 new parts, 50 welds

> **Status V2.2.0:** cycle 3 cases 50/50 (first run 32/50); full harness 187/188 (only the known 13d open).

Parts: `testdata/oem/cycle-2026-12-21/` (README table: flaw, catalog ID, size). Cases: `test/oem-weld/cases-c3.mjs`, expectations
committed before the first run ("Stress cycle 3: 10 new parts + expected results"). Run: `npm run build` then
`node test/oem-weld/run.mjs 25 26 27 28 29 30 31 32 33 34`. Harness metrics only (lean mode, no screenshots).

**First run: 32 of 50 as expected.** Nested channels with a 2 mm crescent gap, saw cuts out of square, both close gussets, feather
edge (thin note), hem flare via Between 2 faces, inside corner of overlapping walls via Between 2 faces, nut tacks, flush flange
edge and tube-cap grooves, 4 m bar tacks and micro-joint nubs all behaved.

## C3-1 Weld ran straight through a part crossing the joint (F-30, F-14; fixed V2.2.0)
- 28a/28b: web-to-base fillet with a square-corner stiffener (no snipe) / two gussets sitting across it. Expected 2 / 3 pieces stopping at
  their faces; got one bead through the stiffener and gussets.
- Cause: nothing checked for a third part inside the corner. Fix: `blockedRanges` samples the open-corner point 0.4 leg off the root along
  the bead side (from the weld side choice) and cuts the intervals where it is inside metal (edges bisected to 0.05 mm). Not applied when
  >90% of the corner is metal (not a joint this test understands), nor to grooves, plugs, flare and Between-2-faces welds.

## C3-2 Groove cap lay on the bevel, centred on the clicked edge (W-15; fixed V2.2.0)
- 26b/26c: single-V, click the bevel top edge. Expected the cap centred over the 15.8 mm opening; got a cap centred on the edge, tilted onto
  the bevel face (side choice was a tie between top and bevel). 26a (square groove, 2 mm gap) was centred 1 mm off.
- Fix: `acrossGap` casts from just under the cap face across the opening; the face that sees the other part carries the cap (+3 in the side
  score) and the cap is shifted by half the opening (`grooveRing` offset). Flush seams (no opening) unchanged.

## C3-3 Plug picked on the underside was built into the mate (W-26/W-27; fixed V2.2.0)
- 31a-c, 31e: hole loops selected where the angle/doubler lies on the base. Expected a plug filling the hole; got 55% of the bead inside the
  base (axis taken from the face lying on the base).
- Fix: in `buildPlug`, if metal closes the hole right beyond the loop (and the hole centre is open), the loop moves to the open face
  (plate thickness by ray) and the axis flips. 09e (slot with the tab through it) unchanged. Harness: plug spike measured against hole
  radius + depth + crown (a filled hole's centre is a radius from the loop), not a fillet leg.

## C3-4 Split line on the weld face split the edge (F-41; fixed V2.2.0)
- 32c: plate whose side face has a paint-mask split line at mid length; clicking the bottom edge gave 300 of 600 mm.
- Fix: `extractEdges` does not break a chain where the face pair changes if both sides continue in the same plane (normals equal to 1e-6 and
  same plane offset). Tangent-continuous curves (fillets, S-curves) still break.

## C3-5 Tacks on a flush corner gave the butt-joint error (W-48; fixed V2.2.0)
- 34g: 4 tacks on a flush tube end cap. Expected 4 tacks; got "looks like a butt joint" + "too short to build".
- Fix: a tack on a joint `jointKind` calls butt (>=35%) is built groove-like (small cap). Fillet and stitch still get the warning (34d, 34f).

## C3-6 Torch access not checked (F-27, F-28; added V2.2.0)
- 33a/33e: 20 mm x 100 mm slot root; 33c: inside a closed box. Expected a note; nothing was said.
- Added `torchAccess`: 7 samples; from 3.5 mm off the root (must be clear of metal and gaps) a 12 mm nozzle (5 rays) must have 150 mm of
  clear line within +-60 deg across / +-50 deg along the joint; "enclosed" when none of 26 directions leads out. Note when >=60% of samples
  fail (a member crossing the joint locally does not count). Shown in the info line. Flags 28c (gussets 10 mm apart: correct) and old
  07d/07e, which select the brace's inner loop (inside the closed brace: correct; those cases should select the outer loop).

## Expectation corrections (not app changes)
- 25c, 26e, 33e: stitch counts. The app ("ends" pattern) welds both ends and rounds (L - stitch)/pitch to the nearest whole number, so
  300 mm at 40 @ 100 gives 4 stitches at 86.7 pitch (expected 3). Same rule as before (14e: 280 mm -> 3 at 120). **Open question for JT:**
  should the pitch never exceed the drawing value (round up), as AWS intermittent welds are usually read?
- 32b, 32f: the geometry filters also picked the short end edges; 32c/32d: the click helper only looked at chain points, not segments.

## Still open
- 13d (from cycle 1). Groove fill of the V (only the cap is shown). Staggered intermittent (W-05) still not supported.
- No visual check of the new beads (lean mode).

---

# Stress cycle 2 (2026-12-19): 11 new parts, 56 welds

> **Status V2.1.2:** cycle 2 cases 56/56 (before fixes 54/56); full harness 137/138 (only the known 13d open).

Parts: `testdata/oem/cycle-2026-12-19/` (README table: flaw, catalog ID, size). Cases: `test/oem-weld/cases-c2.mjs`, expectations
committed before the first run ("Stress cycle 2: 11 new parts + expected results"). Run: `npm run build` then
`node test/oem-weld/run.mjs 14 15 16 17 18 19 20 21 22 23 24`. Checked by the harness metrics only (lean mode: no screenshots).

**First run: 54 of 56 as expected.** Skewed T (70/110 deg, 0.3 deg off grid), springback gap, R0 bend, kerf taper gap, pierce
nick, bump-formed shell, faceted DXF arc (Tangent edges takes the 9 deg kinks), wrong-OD and skewed copes, bowed lap, dross gap,
interference, duplicate bodies, floating clip (clear error), tab offset in slot, edge-break chamfers, three-side stiffener with
clips, stop-short offsets, rolled-seam flat spot (3.5 mm gap bridged) all behaved.

## C2-1 Tacks touched/overlapped on short edges -> non-manifold bead (fixed V2.1.2)
- Case 22d: 2 spaced tacks (12 mm) on each run beside the tabs; the two outer runs are 24 mm long. Expected 6 tacks; got 4 pieces and
  50 non-manifold edges: the two tacks met exactly (pitch 12 = tack length) and shared a face.
- Cause: `computeIntervals` (tack, spaced) spaced n tacks over the length with no minimum gap.
- Fix: tacks must be at least max(1 mm, 0.1 tack) apart; use fewer tacks, or one weld over the edge when even 2 don't fit
  (edge <= 2.5 tacks). Expectation corrected to 4 pieces / 72 mm: two separate 12 mm tacks cannot fit on a 24 mm run (the
  original "6" was physically impossible), so each short run gets one 24 mm weld. 01e (3 tacks on ~60 mm) unchanged.

## C2-2 No warning for an oversize fillet on thin stock (F-29, added V2.1.2)
- Case 21b: 10 mm fillet on the toe of a 14ga (1.9 mm) angle. Expected a clear message; the bead was built silently.
- Fix: `memberThickness` (engine.js) ray-casts the own part through both edge faces (smaller = plate thickness, not height) and
  the mate through from the root (median of 3 samples). Leg > 1.5x the thinner member + 0.3 -> `stats.thin`, shown in the editor
  info line: "⚠ 10 leg is over 1.5x the 1.9 thinner member (over-welded thin stock)". It is a note, not an error, because big
  fillets on pipe walls (04f, 05c: 10 mm on 3.9 mm wall) are legitimate requests that should still build cleanly. The case
  expectation changed from `err` to `thin: true` (message present, bead built) for that reason.

## Still open / not tested this cycle
- 13d (from cycle 1). Visual check of the new beads on the facet gap (17a), seam flat (24a) and edge-break (23a) not done (lean mode).
- Units UI (fractional entry) is not driven by the harness; 21d/e only use the mm equivalents of 3/16 and 1 @ 3 in.

---

# OEM test parts: weld audit and issue log (V2.0.10)

> **Status V2.1.1:** 81 of 82 as expected (V2.1.0: 74, audit: 52). V2.1.1 fixed 5 (wrong-type warnings 07b/12f), 07a/07c groove
> cap ends, 01i run-out open edges, 13e open corner via Between 2 faces, 07e side flips on the corner (count 5 is right: 180 mm / 40).
> Still open: 13d (open corner from the two outer edges: use Between 2 faces), 07e pleats where the brace corner overhangs tube B's
> corner radius (no metal under 4 mm of the arc), 7 (09e plug through the tab), 11 (open shells on export). Details in CLAUDE.md.

Audit run 2026-12-18 on the 13 parts in `testdata/oem/` (see its README). App code was **not** changed. This file is the
input for the fix thread: each issue has the cases that show it, the likely cause in the code, and a proposed fix.

## How it was tested
- Harness: `test/oem-weld/` (`run.mjs`, `cases.mjs`, `page.js`, `lib.mjs`). It opens the built `dist/weld-visualizer.html`
  headless, loads each STEP through `openModelFile`, picks edges by geometry (the same chain keys a click would give),
  picks faces for "Between 2 faces" and "Flat face" by real mouse clicks, builds each weld and measures it.
- Run: `npm run build` then `node test/oem-weld/run.mjs` (or `... run.mjs 06 11c` for some cases). Screenshots go to `$OUT`
  (default `/tmp/oem/`), with `CLOSE=0.4` it also takes 4 close-up views per case.
- **Expected results were written before running** (commit "OEM weld audit: harness and expected results", then a second
  batch "second-pass cases"). Changes made after the first run were harness fixes, not moved goalposts: tack counts need
  `placement: 'spaced'` (as in the UI), the 01i face click first hit the gusset instead of the base, case 02c was
  re-scoped to the real UI path (see issue 4) and 02c2 added, and the "spike" metric now measures distance to the weld line
  instead of to its vertices.
- Pass rules per weld (unless an error was the expected result): no error, a bead, no NaN, no bead point more than 2.5 legs
  from the weld line, under 2% of bead points deep inside metal, no open bead edges away from the metal (a bead is an open
  shell where it touches metal, by design; open edges in the air are visible holes), piece count and length as expected.
- 82 welds on 13 parts: fillet (equal/unequal legs, 5–10 mm), stitch (pitch; patterns ends/centered/from start; by degrees,
  even, start angle, reversed), tack (spaced, both ends on loops), plug, groove (cap, stitched), flip, tangent runs, all-round
  loops, start/end offsets, fixed length, Flat-face stop, Between 2 faces.

**Result: 52 of 82 as expected.** Saddles (04, 05), coped tube and bar (12), lugs on the pipe (11a/b/e), S-curve wall with tangent
run (09), stitch/tack patterns, offsets and degree spacing all behave. The failures group into the issues below.

![issue screenshots](oem-weld/issue-shots.png)
Top row: 01b top view (bead ends at the gusset, 2 mm air gap to the channel) · 01b side · 02c tacks stacked at the seam ·
07b fillet on a mitre. Bottom row: 07d pleated corner fan · 09e plug filling through the tab · 11c saw-tooth root across the
flange ID gap · 01d bead running past the base edge into the air.

## Issues, highest impact first

### 1. HIGH – Gaps are not bridged: the bead floats off the mating part
Cases: 01b, 01c, 01d (2–3 mm gusset gaps), 06a/b/c (1.5 mm radial gap, pipe through plate), 07a/07c (2 mm mitre root gap,
groove), 08b (0.5–3.5 mm tapered rib gap), 08e (2 mm flat-bar gap), 11c/11d/11f (1.5 mm flange ID gap), 13b (1.5 mm divider gap).
What happens: the toe on the mating part lies on the extension of the clicked part's face, i.e. hanging in the air at the gap
distance (01b: toe at y=54.3, channel face at y=52.3). On round joints the fallback shows as a saw-tooth root edge (11c, 06a).
Cause: `buildSweep` → `profile0` (engine.js ~line 976): the mating-side `walkSurface` only starts if the mate surface is within
`0.2 * maxLeg` of the root (1.2 mm for a 6 mm leg). Past that `wB` is null and the section falls back to the old ring builder.
Proposed fix:
- Start the mate-side walk from the nearest point of the mate slice graph `gB` in the bead's opening direction, allowed up to
  about one leg (or a fixed cap like 6 mm); keep the root point on the clicked part.
- Let `hullRing` include a root bridge (clicked-part root → mate landing point) so the bead closes across the gap.
- Show the gap in the blue info text ("gap 2.0 mm") and, as AWS D1.1 does for gaps over 1/16", optionally grow the leg by the gap.
  Gap larger than the leg → clear message instead of a bead.
- Test: 01b toe on the channel face (y ≤ 52.4), 0 open edges away from metal; 11c smooth root, no saw teeth.

### 2. HIGH – "Between 2 faces" rejects curved faces, so flare-bevel and flare-V welds can't be made
Cases: 03b/03c (3" pipe lying on plate), 10b (V-angle bend on plate), 10d (channel outer bend on plate), 10e (round bar to round
bar), 10f (round bar to plate). All give "These faces point opposite ways (stacked)". 03a and 10a confirm there is no edge to
click along a tangent contact, so this is the only route.
Cause: `faceFaceChain` (facepair.js) classifies the pair by the area-averaged normal of each face. A cylinder or bend face has
no meaningful average normal.
Proposed fix: when either face is curved, find the seam as the line of closest approach: slice both faces perpendicular to the
common direction (cylinder/bend axis = the direction the face normals don't vary along), take the closest pair of points per
slice, keep the run where the distance ≤ gap tolerance, and use the local triangle normals there as `nL`/`nR`. The section
sweep then builds the flare bead in the groove; Flip picks the other side (top/bottom for two bars).
Test: 03b length 350, 10b/10d/10e/10f length 300, bead in the flare groove.

### 3. HIGH – Weld continues past the end of the mating part (into the air)
Case 01d: gusset bottom edge overhangs the base edge by 7.3 mm; weld is 130 mm instead of 115.4 and the bead hangs past the base.
Cause: `buildWeld` only refuses an edge when it is more than 98% free (`free > 0.98 * ch.length`); partly free stretches are
still welded.
Proposed fix: keep the per-segment "mated" result from that loop and cut the weld intervals to the mated stretches (small
tolerance), and say so ("trimmed 14.6 mm where nothing is welded"). Applies to stitch/tack placement too.

### 4. MEDIUM – Tacks pile up at the seam on a closed loop after using Degrees spacing
Case 02c: stitch with "Degrees (round)" on the pipe, then switch the type to Tack. `setWeldType` keeps `angular: true`, the tack
panel has no Degrees toggle, and the closed-loop spreading in `buildWeld` is skipped because of `!p.angular`. Result: the two
"Both ends" tacks land on top of each other (one 24 mm blob, 23 non-manifold edges). 02c2 (fresh tack, spaced) is fine.
Proposed fix: in the closed-loop rule use `!(p.angular && stitchy)`; or drop `angular` from the kept keys when switching to tack;
or give tacks a Degrees option too (useful on pipe: "4 tacks at 90°").

### 5. MEDIUM – Fillet on a butt / mitre seam makes a jagged bead with no warning
Case 07b: 2x2 HSS mitre, fillet on the mitre edge loop: spiky, folded ends (screenshot). Shop expectation: a clear message to use
Groove, the way "Between 2 faces" already switches a flat-to-flat seam to groove.
Proposed fix: detect a butt seam (the two faces at the edge nearly parallel, mate across a gap) and either switch to groove or
error "This is a butt joint – use Groove". The reverse (groove on a T-joint, case 12f) is accepted silently: low priority warning.

### 6. MEDIUM – Pleated "fan" at small-radius corners
Cases 07d, 07e (brace outline with R4.8–9.5 corners on a flat tube face): accordion-like pleats at each rounded corner, and the
stitch count came out 5 instead of 3–4 (stitches split at corners).
Cause: the corner-wrap fans in `buildSweep` fire on tangent arc segments, not only on sharp corners, and the fan triangles overlap.
Proposed fix: only use fans where consecutive segments turn sharply (no tangent continuity, e.g. > 20°); on tangent arcs sweep the
sections normally (densify the arc if needed).

### 7. MEDIUM – Plug/slot weld in a tab-and-slot joint fills through the tab
Case 09e: slot with a tab through it, plug weld from the underside: the plug fills the whole slot volume including the tab,
and the info says "Ø32.7" for a 31 x 10.5 slot.
Proposed fix: in the plug builder skip fill where another part is inside the hole (`ctx.isInside` per column) so only the
clearance is filled flush + crown; label slots "slot 31 x 10.5". Possible feature: a "Tab & slot" mode (fill clearance, or
fillet the tab sides).

### 8. MEDIUM – Open relieved corners on formed parts can't be closed
Cases 13d, 13e (10ga tray, open corner ~4–6 mm): picking the two outer corner edges gives "Nothing is welded to this edge"; Between
2 faces on the two end faces makes a 3.3 mm line (the sheet thickness) instead of the 55 mm corner.
Proposed fix: a corner-closure seam: two edges that run parallel within ~2 x thickness (same part allowed) → virtual seam midway,
groove/outside-corner bead that touches both edges. In `faceFaceChain`, for perpendicular faces that don't intersect, use the line
where the two planes meet, clipped to the span both faces cover along it, if it is within the gap tolerance of both faces.

### 9. MEDIUM – Flip side on a one-sided edge: "Weld too short to build"
Case 01h: gusset bottom edge (only one open side), unequal legs 8 x 5, Flip → no bead and a misleading message.
Proposed fix: when the flipped side is buried, say "Only one side of this edge is open – Flip has nothing to flip to" and keep the
bead; for unequal legs, Flip could swap which part gets leg 1.

### 10. LOW – Pipe-to-base fillet 8: a little of the bead is buried in the metal
Case 02a: 2.2% of bead points are more than 2.4 mm inside metal (threshold 2%). Probably at the loop start/end seam; check visually.

### 11. LOW – Beads are open shells
By design the bead has no faces where it touches metal, so STEP/STL/3MF exports are surface bodies, not solids. Ask JT whether
SolidWorks needs solid weld bodies (close the root face on export).

## Paused issue carried over: bend-fillet weld end (from CLAUDE.md, "PAUSED (JT, 2026-12-18)")
Still open in V2.0.10 on JT's real bracket:
1. **Top end looks open.** Evidence from this audit: every normal bead end is capped (0 open edges in the air on all 40+ no-gap
   beads, including stitches and tacks), so the hole is specific to plane-clipped / run-out ends. Case 01i (Flat face stop through
   a 15 mm corner clip, length 60 as expected) shows open edges along the run-out where the gusset metal is missing, and two at
   the top end. Proposed fix: cap every end after `MeshBuilder.clip` and after the run-out, check cap winding/normals, and add a
   test that counts open edges away from metal (the harness metric `openOffMetal`).
2. **Bottom end not cut to the bend radius.** `START_PLANE=1 OUT=/tmp/ node test/bend-wall.mjs`: 377 of 898 low bead vertices are
   inside the bend metal; the ray clamp (`runOutHits`) doesn't cut the end to the arc. Proposed fix (from CLAUDE.md): clip the
   run-out triangles against the part (subdivide, drop triangles inside metal with `ctx.isInside`, project cut vertices onto the
   surface), or build the end from a dense grid of columns ray-cast onto the metal. Target: JT's SolidWorks block, a straight
   fillet prism cut by the inner bend radius (not following the bend).

## Suggested fix order for the fix thread
1 (gaps) and 3 (past the mate) share the "mated / mate distance" logic in `buildWeld`/`buildSweep`. 2 and 8 are both in
`facepair.js`. 4, 5, 9 are small. 6 and 7 are builder-local. Re-run `node test/oem-weld/run.mjs` after each and update the
expected results here if a case's expectation changes.

## All cases (final run)
| Case | Weld | Result | Measured | What went wrong |
|---|---|---|---|---|
| 01a | Gusset (2 mm gap to channel) both bottom edges to base, fillet 6 | ok | 111.4 mm, 2 pc |  |
| 01b | Same gusset to channel across a 2 mm gap, fillet 6, both sides | **FAIL** | 90 mm, 2 pc | bead has 38 open edges away from the metal (visible hole) |
| 01c | Same edges, stitch 12 long @ 30 pitch | **FAIL** | 48 mm, 4 pc | bead has 28 open edges away from the metal (visible hole) |
| 01d | Gusset 3 mm off the base, long bottom edges (overhang the base edge), fillet 8 | **FAIL** | 130 mm, 2 pc | bead has 46 open edges away from the metal (visible hole); length 130, expected 115.4 |
| 01e | Raised gusset to channel, tack x3 per edge | ok | 72 mm, 6 pc |  |
| 01f | Channel outside toes to base (both flanges), stitch 50 @ 150 | ok | 300 mm, 6 pc |  |
| 01g | Gusset (3 mm gap) bottom edges, unequal legs 8 x 5 | ok | 115.4 mm, 2 pc |  |
| 01h | Same as 01g with Flip side | **FAIL** | 0 mm, undefined pc | error: Weld too short to build; no bead |
| 01i | Gusset vertical edge to channel, end at base top (Flat face) through the 15 mm corner clip | **FAIL** | 60 mm, 1 pc | spike 16.2 mm (2.69 legs) from the weld line; bead has 26 open edges away from the metal (visible hole) |
| 01j | 01a with ripple and round ends | ok | 111.4 mm, 2 pc |  |
| 02a | 4" pipe OD to base, fillet 8 all around | **FAIL** | 358.8 mm, 1 pc | 2.2% of bead deep inside metal |
| 02b | Pipe OD, 4 stitches by degrees (even), 40 long | ok | 160 mm, 4 pc |  |
| 02c | Pipe OD, tack after switching from a Degrees stitch (angular flag carried over), Both ends | **FAIL** | 24 mm, 1 pc | 23 non-manifold edges; pieces 1, expected 2-6 |
| 02c2 | Pipe OD, 6 tacks evenly spaced | ok | 72 mm, 6 pc |  |
| 02d | Gusset 1 to pipe, both sides, fillet 6 | ok | 220.4 mm, 2 pc |  |
| 02e | Gusset 1 to base, both sides + wrap the outer end | ok | 128.4 mm, 1 pc |  |
| 02f | Pipe ID to base (inside the pipe), fillet 6 | ok | 321 mm, 1 pc |  |
| 02g | All 4 gussets to pipe, stitch 25 @ 60 | ok | 400 mm, 16 pc |  |
| 03a | Pipe to plate: clickable edge along the tangent line? | ok | null mm, undefined pc |  |
| 03b | Pipe to plate via Between 2 faces (pipe OD + plate top), flare-bevel fillet 6 | **FAIL** | null mm, undefined pc | no bead; face pair made no weld line |
| 03c | 03b with Flip side (other side of the pipe) | **FAIL** | null mm, undefined pc | no bead; face pair made no weld line |
| 03d | Recessed disc to pipe ID (0.5 mm gap), fillet 5 | ok | 241.4 mm, 1 pc |  |
| 03e | Disc, 4 stitches by degrees, 30 long | ok | 120 mm, 4 pc |  |
| 04a | 2" branch saddle, fillet 6 | ok | 193.1 mm, 1 pc |  |
| 04b | 1-1/2" eccentric branch saddle, fillet 6 | ok | 166.4 mm, 1 pc |  |
| 04c | 1" branch flush with header side (joint angle goes to 0), fillet 5 | ok | 155.5 mm, 1 pc |  |
| 04d | 2" branch, 3 stitches by degrees, 30 long | ok | 90 mm, 3 pc |  |
| 04e | Eccentric branch, 4 tacks | ok | 48 mm, 4 pc |  |
| 04f | 2" branch, big fillet 10 | ok | 193.1 mm, 1 pc |  |
| 05a | 2" lateral at 45 deg, fillet 6 | ok | 238.4 mm, 1 pc |  |
| 05b | Lateral, 4 stitches by degrees, 30 long | ok | 120 mm, 4 pc |  |
| 05c | Lateral, fillet 10 | ok | 238.4 mm, 1 pc |  |
| 05d | Lateral, 6 tacks | ok | 72 mm, 6 pc |  |
| 06a | Top hole edge to pipe (1.5 gap, 30 deg), fillet 6 | **FAIL** | 257.4 mm, 1 pc | bead has 126 open edges away from the metal (visible hole) |
| 06b | Both sides (top + bottom hole edge) in one weld | **FAIL** | 514.8 mm, 2 pc | bead has 252 open edges away from the metal (visible hole) |
| 06c | Top, 6 stitches by degrees, 25 long | **FAIL** | 150 mm, 6 pc | bead has 88 open edges away from the metal (visible hole) |
| 06d | Top, unequal legs 8 (plate) x 5 | ok | 257.4 mm, 1 pc |  |
| 07a | Mitre seam, groove cap all around (tangent run of tube A outer cut edge) | **FAIL** | 226 mm, 1 pc | bead has 56 open edges away from the metal (visible hole) |
| 07b | Mitre seam with a fillet (wrong type for a butt joint) | **FAIL** | 226 mm, 1 pc | expected an error/refusal, got a bead |
| 07c | Groove with stitch 20 @ 50 on the mitre | **FAIL** | 100 mm, 5 pc | bead has 40 open edges away from the metal (visible hole) |
| 07d | Brace end to tube A side, all around (tangent run), fillet 6 | **FAIL** | 208.7 mm, 1 pc | bead has 153 open edges away from the metal (visible hole) |
| 07e | Brace to tube B all around, stitch 20 @ 40 | **FAIL** | 100 mm, 5 pc | bead has 87 open edges away from the metal (visible hole); pieces 5, expected 3-4 |
| 08a | Rib 1 both arc edges to R400 shell, fillet 6 | ok | 1418.1 mm, 2 pc |  |
| 08b | Rib 3 with 0.5-3.5 mm tapered gap, fillet 6 | **FAIL** | 1425.1 mm, 2 pc | bead has 439 open edges away from the metal (visible hole) |
| 08c | Rib 2 one side, stitch 50 @ 150 | ok | 250 mm, 5 pc |  |
| 08d | Flat bar a to shell, both sides, fillet 6 | ok | 373 mm, 2 pc |  |
| 08e | Flat bar a ends to ribs across 2 mm gap, fillet 5 | **FAIL** | 240.1 mm, 4 pc | bead has 101 open edges away from the metal (visible hole) |
| 08f | Flat bar b to shell, 3 tacks per side | ok | 72 mm, 6 pc |  |
| 09a | S-wall one side, click one arc + Tangent edges | ok | 628 mm, 1 pc |  |
| 09b | S-wall both sides | ok | 1256 mm, 2 pc |  |
| 09c | S-wall one side, stitch 40 @ 120 | ok | 240 mm, 6 pc |  |
| 09d | Tab plate to base top, end segments both faces | ok | 79 mm, 2 pc |  |
| 09e | Plug/slot weld in a slot with the tab through it (underside) | ok | 83 mm, 1 pc |  |
| 10a | V-angle bend on base: any clickable edge along the bend? | ok | null mm, undefined pc |  |
| 10b | V-angle outer bend to base via Between 2 faces, flare-bevel fillet 5 | **FAIL** | null mm, undefined pc | no bead; face pair made no weld line |
| 10c | Channel flange tip to base, fillet 5 | ok | 300 mm, 1 pc |  |
| 10d | Channel outer bend to base via Between 2 faces (flare-bevel) | **FAIL** | null mm, undefined pc | no bead; face pair made no weld line |
| 10e | Round bar to round bar (flare-V on top) via Between 2 faces | **FAIL** | null mm, undefined pc | no bead; face pair made no weld line |
| 10f | Round bar to base (flare-bevel) via Between 2 faces | **FAIL** | null mm, undefined pc | no bead; face pair made no weld line |
| 11a | Lug across the pipe axis, all around (saddle edges + ends), fillet 8 | ok | 317.8 mm, 1 pc |  |
| 11b | Lug along the axis, both long sides, stitch 30 @ 90 | ok | 120 mm, 4 pc |  |
| 11c | Flange back side to pipe (1.5 ID gap), fillet 8 | **FAIL** | 537.7 mm, 1 pc | bead has 165 open edges away from the metal (visible hole) |
| 11d | Flange front (pipe 6 mm proud), 8 stitches by degrees, 40 long | **FAIL** | 320 mm, 8 pc | bead has 144 open edges away from the metal (visible hole) |
| 11e | Lug along all around, fillet 10 | ok | 291 mm, 1 pc |  |
| 12a | Coped 2x2 HSS to 3" pipe, all around (tangent run), fillet 6 | ok | 192 mm, 1 pc |  |
| 12b | Round-bar brace saddle to pipe, fillet 5 | ok | 89.2 mm, 1 pc |  |
| 12c | Round-bar brace to tube top, fillet 5 | ok | 111.6 mm, 1 pc |  |
| 12d | Coped HSS, stitch 20 @ 50 | ok | 80 mm, 4 pc |  |
| 13a | Divider bottom to tray floor, both sides, fillet 5 | ok | 355.2 mm, 2 pc |  |
| 13b | Divider ends to tray end walls across 1.5 gap, fillet 5 | **FAIL** | 121.2 mm, 4 pc | bead has 60 open edges away from the metal (visible hole) |
| 13c | Divider bottom, stitch 30 @ 80 | ok | 180 mm, 6 pc |  |
| 13d | Close an open relieved corner: click the two outer corner edges | **FAIL** | 0 mm, undefined pc | error: Nothing is welded to this edge – pick an edge where two parts meet (or use ▱ Between 2 faces); no bead |
| 13e | Close the open corner via Between 2 faces (side-wall end face + end-wall end face) | **FAIL** | 3.3 mm, 1 pc | bead has 3 open edges away from the metal (visible hole); length 3.3, expected 55.0 |
| 01k | Channel toes, stitch 50 @ 150 pattern Centered | ok | 200 mm, 4 pc |  |
| 01l | Channel toes, stitch 50 @ 150 pattern From start | ok | 200 mm, 4 pc |  |
| 01m | Gusset bottom edges, start offset 10 + end offset 10 | ok | 71.4 mm, 2 pc |  |
| 05e | Lateral, fixed length 100 (closed loop) | ok | 100 mm, 1 pc |  |
| 04g | 2" branch, 4 stitches by degrees, start angle 45, reversed | ok | 100 mm, 4 pc |  |
| 08g | Rib 1 arc, start/end offsets 20 | ok | 669 mm, 1 pc |  |
| 11f | Flange front, stitch 40 @ 120 by pitch on the closed loop | **FAIL** | 160 mm, 4 pc | bead has 72 open edges away from the metal (visible hole) |
| 12e | Bar saddle to pipe, tack Both ends on a closed loop | ok | 48 mm, 4 pc |  |
| 12f | Coped HSS all around, groove type (wrong type for a T-joint) | **FAIL** | 192 mm, 1 pc | expected an error/refusal, got a bead |