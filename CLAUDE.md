# WeldViz – project handoff for Claude Code

## What this is
WeldViz is a **single-file browser tool** (output: `dist/weld-visualizer.html`, ~11 MB, works offline) that loads a
STEP assembly (or STL/OBJ/GLB) and lets a welding engineer visualize welds on it: pick a weld type, click edges,
set sizes/locations, see a realistic 3D bead, and export (STEP, STL, OBJ, 3MF, GLB, CSV schedule, PNG, project JSON).
Owner: JT, engineer in a welding department at a commercial shop (parts from several OEMs, drawings in mm,
decimal inches and fractional inches). Uses SolidWorks and Fusion. He is now using it on real customer parts.

## Build / test
- `npm install` then `npm run build` (runs `node build.mjs`: esbuild IIFE bundle of `src/main.js`, inlines CSS,
  occt-import-js glue + wasm (base64) into `src/index.template.html` -> `dist/weld-visualizer.html`).
- `npm test` runs the node tests (engine, merge, export). Expect "ALL PASSED". `test/occt.test.mjs` tests STEP import.
- Browser/UI tests are Python Playwright (`pip install playwright`; the sandbox used /usr/bin/google-chrome headless
  with swiftshader flags, see `test/ui-audit/h.py` – adjust `executable_path` on Windows or use bundled chromium).
  `test/ui-audit/h.py` is the harness (`App().demo()`, `click3([x,y,z])` clicks a 3D point, `cam()`, `weld()`).
  `p2.py`/`p3.py` = flat-face stop tests, `u1-u9.py`, `full.py` = full UI audit (12 welds in fractional inches).
  The app exposes `window.__weld = { S, core, hooks }` for tests.
- Stack: Three.js 0.187, OrbitControls, Line2, three-mesh-bvh 0.10, occt-import-js, esbuild.

## Source map (src/)
- `engine.js` (largest): edge extraction (`extractEdges`, chains split where the face pair changes, so fillets are
  separate chains), `mergeChains`, `buildWeld`, bead builders, `computeIntervals` (stitch/tack placement),
  `solveDimS` (point dimension), `solvePlaneS` (flat-face limit), `COMMON_DEFAULTS`/`TYPE_DEFAULTS`.
  Fillet beads use the **section sweep** builder (`buildSweep`): cross-sections are cut from the real part geometry
  (`ctx.slice`), walked along the surface (`walkSurface`), hull-ringed (`hullRing`), corners wrapped as rotating
  "fans", then membrane + toe smoothing. Old ring/mitre path is the fallback when "Keep bead on the metal"
  (`trim`) is off, for groove welds, and for virtual (between-2-faces) chains.
- `core.js`: scene, model loading, demo model (`demoModel()`), picking, selection helpers (`tangentRun`, `loopOf`,
  Shift+click), weld lifecycle (`newWeld`, `setWeldType`, `rebuildWeld`), `weldCtx` (slice/snap/normal queries),
  dimension/plane pick flows (`S.pickRef`, `S.pickPlane`, `hitFace`, `planeOfTris`), exports wiring, `notify()` toasts.
- `ui.js`: panels (editor, weld list, toolbar), unit-aware length fields (`lenInput`), `dimRow`, hints, keyboard.
- `util.js`: units (`mm` | decimal `in` | fractional `frac`), `parseLen` (accepts 6, 6.5, 1/4, 1-1/4, 3/16", 6mm, 2cm).
- `facepair.js`: weld line between two picked faces. `intersect.js`: lines where bodies cross each other. `dims.js`: dimension lines + labels. `export.js`: writers.
- `state.js`: shared state `S`, persists unit choice in localStorage `weldviz.units`.

## Weld types and features
Fillet (continuous), Stitch, Tack, Plug/Slot, Groove (butt/cap, optional stitch). Per weld: leg sizes (equal/unequal),
Flip side, Reverse direction, tangent-edge selection, "Between 2 faces", bead profile/ripple/ends (square/round),
colors, dimension labels (global "↔ Dims" toggle).
Stitch/tack spacing by **pitch (length)** or by **degrees around a round feature** (count, even or fixed degree
pitch, start angle). Live blue info text updates as sizes change. Fillets are NOT auto-included when clicking an
edge; select them explicitly (Shift+click or "Tangent edges" adds a smooth run). Plug click selects the whole
hole/slot loop. Closed loops distribute tacks/stitches evenly. Free plate edges (nothing welded) give an error.
Start/stop: offsets, fixed length, **From a point** (pick reference point, then weld point, type distance) and
**Flat face** (latest feature, below).

## Latest feature (this session): start/end at a flat face
In Start/stop, `▱ Flat face` next to Weld start / Weld end. Click a planar face; the weld starts/stops where the
edge path crosses that plane (nearest crossing to the click), ignoring any fillet/round beyond it. Stored as
`params.startPlane/endPlane = {n, p0, at}`; offsets still apply on top; mutually exclusive with the point dimension;
direction auto-set (`reverse`); curved faces rejected; no crossing -> error. Bead end is cut square to the edge,
not flush with the plane (possible follow-up). Verified on the demo gusset: 75 mm -> 60.8 mm, as calculated.

## History (what was done, in order)
1. v1 viewer + weld types, STEP import via occt, dimensions, exports.
2. Fixed the gusset-to-upright **corner wrap** over many iterations (mitre/pivot attempts looked blocky) -> final
   section-sweep + fan wrap, smooth and continuous; user confirmed via screenshot.
3. Round-feature welding: fillets separate from clicked edge; degree-based stitch spacing with weld count;
   live info text.
4. Full audit pass with a new CAD-like demo model (11 parts incl. snipe gusset, square/round tube, pad plate, lap plate
   with plug holes + slot, 60-degree brace, butt plates): 13 failure points fixed (slot plug loops, rounded-corner
   selection, flip-side breakage, free-edge fake weld, start-dimension direction, stitch overlap on short edges,
   tack bunching on loops, block-like tacks, awkward inch entry, stray "null", alert popups). Added mm / decimal
   inch / fractional inch units with fraction entry, shop-size inch defaults, folded editor panel, Dims toggle.
5. Flat-face start/end limit (above).
6. V2.0.2: flat-face limit extends straight across bend radii (above).
7. V2.0.3: bead run-out beyond the edge is a straight continuation; (source packaging at the time was OneDrive-based; no longer used).

## V2.0.2 – flat-face stop now works across a bend radius (sheet metal)
Problem (JT, real part): the weld edge ends where a bend radius starts, so a picked flat face beyond the bend was never
reached ("weld never reaches the flat face you picked"). Fix: `solvePlaneExt` (engine.js) continues the path straight along
its end tangent (max 300 mm) to the plane, ignoring the bend radius; `extendChain` builds the extended chain inside
`buildWeld` (bead sections still cut from the real geometry). `onClick` pickPlane in core.js uses it so the direction
auto-flips correctly. Test: `node test/bend-extend.mjs` (synthetic bent sheet + gusset; weld 76 -> 84 mm).
Not yet verified on JT's real part: check the bead look over the radius and report. `installModel` is now exported for tests.

## V2.0.3 – bead run-out to the picked flat
In V2.0.2 the straight extension to the picked flat was built with the normal section sweep, which has no metal to cut beyond
the edge: the bead stopped at the bend and left a stray wedge. Now `buildSweep` (`profile` wrapper, uses `ch.ext0/ext1` set by
`extendChain`) repeats the last real section moved along the tangent, so the bead runs straight to the flat (cut square, not
flush). Extension segments reuse the neighbouring segment's `info`. Not yet verified on JT's real part.

## V2.0.4 – bead ends flush on the picked face (extrude-to-face)
Bead used to be cut square to the weld line at the plane crossing, so on an angled/tapered face one side of the bead passed
through the other part. Now `buildSweep` trims every ring point against the picked plane(s) (`P.planes`, `planesFor`): points
beyond the plane are pulled back along the tangent, and the ring at the weld end/start (offset 0) is moved onto the plane,
so the end lies flush in the face and tapers off progressively. Only the section-sweep builder does this (not the old ring
builder). Test: `node test/bend-tilt.mjs` (75-degree bend; checks no vertex passes the plane, 27 vertices on it).
Not yet verified on JT's real part.

## V2.0.5 – no more spikes at the picked face
V2.0.4 stretched bead points that were short of the face forward onto it (up to 4 legs, ~25 mm) and moved points beyond it
back along the tangent by sd/dm (huge when the weld meets the face at a shallow angle) -> long thin spikes on JT's real
bracket (gusset with rounded corner following a sheet-metal bend). Now (`trim` in `buildSweep`): "beyond" side is decided by where
the weld body is; points past the face slide back along the weld only if it meets the face head-on (dm>=0.35, <=3 legs), else are
flattened onto the face; flush-forward only if dm>=0.5 and <=1.5 legs. Tests: `test/bend-extend.mjs`, `bend-tilt.mjs`,
`bend-gusset.mjs` (replica of JT's gusset: tapered plate, R8 corner, selected straight edge + arc). Still not verified on JT's real part.

## V2.0.6 – bead no longer buried in the bend
JT's real bracket (wall leaning back ~105 deg, only the straight gusset edge selected): the straight run-out lay inside the bend
material. `buildSweep` now pushes any ring point that is inside the metal (`ctx.isInside`) onto the nearest surface (`ctx.snap`)
for chains extended by `extendChain`, before and after the plane trim (`pushOut`). Test: `PHI=105 node test/bend-obtuse.mjs`
(counts bead vertices inside material: 0). Not yet verified on JT's real part.

## V2.0.7 – exact cut at the picked face (replaces the V2.0.4-2.0.6 point moving)
JT: V2.0.6 "looks worse" (chamfered end, sliver at the face). Moving bead points (trim slide/flatten, V2.0.6 pushOut) caused slivers
and spikes, so all of that is OFF (`planes: null`, pushOut removed). Now `buildWeld` extends the chain `OVR = 3*maxLeg` past each picked
face, the sweep runs that far, and `MeshBuilder.clip` cuts the triangles exactly on the face plane (keeps the weld side, drops the rest;
`geometry()` compacts unused points). Same as a CAD extrude-to-face body: the part of the straight run-out that is inside the bend metal
is simply hidden by the metal. Reported length unchanged (to the face). Only when the end is exactly at the face (offset 0) and only in
the section-sweep builder. Tests: bend-extend/tilt/gusset/obtuse all clean (0 points past the face, 25 on it).
Open question to JT: on his bracket the gusset's rounded corner leaves a gap above the bend; the bead is visible through that gap from
the other side. Asked him for a photo of a real welded part to know how the weld should look there.

## V2.0.8 – bead follows the bend radius to the picked flat
JT: with a flat picked beyond a bend, the bead ran straight past the bend (right angle, sticking out of the metal). Now `marchSurface`
(engine.js) walks the root along the real surface (snapped to the plate part, kept in the plane perpendicular to the bend axis) until it
meets the picked plane (or lies in it, 0.2 mm tol); `buildWeld` uses that arc length instead of the straight solve, and `buildSweep`'s
run-out (`ch.march0/march1`) rotates the last real section about the bend axis along that path instead of translating it. Falls back to the
old straight run-out if the path never reaches the plane. Needs `ctx.snapPart` (core.js). Tests bend-*.mjs pass (length now follows the arc,
e.g. 76 -> 88 mm). Not yet verified on JT's real part. Note JT: gaps in customer CAD are filled in real life; don't treat them as errors.

## V2.0.9 – no run-out slab at the end of a bend-following weld
JT's real bracket (gusset vertical edge against the wall, flat picked = base plate top, set in section 4 Start/stop): V2.0.8 followed the
bend but then added a flat slab (OVR = 3 legs) along the base plate. `marchSurface` now sizes the run-out past the plane by the crossing
angle: none when the path meets the plane tangentially (bend ends flat in it), else min(3 legs, 1.5 legs/|t.n|). `ovrA/ovrB` in `buildWeld`
replace the fixed OVR for marched ends. Visual repro (screenshots): `OUT=/tmp/ node test/bend-wall.mjs` (wall + gusset like JT's bracket).
Still not verified on JT's real part.

## V2.0.10 – straight bead, end shaped by the bend (replaces V2.0.8/2.0.9)
JT modeled the target in SolidWorks: the bead stays a straight fillet prism along the gusset edge and runs to the picked flat; where it
meets the bend, its end is cut by the part surface (the inner bend radius shows in the end profile). It does NOT turn and follow the bend.
So `marchSurface` / surface-following run-out (V2.0.8, V2.0.9) was removed: engine.js is back to the V2.0.7 straight run-out, plus in
`buildSweep`'s run-out each ring point travels straight until `ctx.castRay` hits the metal (after a nudge toward the bead centre; 0 if
already inside) and stops there (`runOutHits`), then the exact plane clip. Replica: `OUT=/tmp/ node test/bend-wall.mjs` (wall + gusset,
vertical edge, base-plate face as end; `START_PLANE=1` also picks the gusset top as start). `MeshBuilder.clip` now also caps the cut (fan of the
on-plane points) - before, a bead cut at a picked flat face was hollow/open at that end (JT: "topside is still open"). `ctx.snapPart` in core.js is now unused. Still not verified on JT's real part.

## V2.0.11 – bend-fillet weld end matches JT's SolidWorks body (testdata/Failure Test.STEP)
`testdata/Failure Test.STEP` is JT's own SolidWorks weld BODY only (15 mm fillet, straight prism, bottom end cut by an R10 bend + the base
plate, flat top). `test/failure-test.mjs` builds the bracket + gusset around it (wall z=18.47, base y=19.25, R10 bend about x, gusset x<0 with
a corner gap), welds the gusset/wall edge (leg 15, start = gusset top, end = base plate), checks bead vertices inside metal (0) and the
lowest y per z against the R10 arc, and screenshots ours vs JT's body (`OUT=/tmp/x/ node test/failure-test.mjs`: ft_<view>_parts/ours/jt.png).
Fix: (1) the sweep now runs only over the real edge; the straight run-out past the edge end is `runOutBlock` (engine.js): the last real
section (ring + root) is subdivided into a fan grid, each column is ray-cast along the run-out direction (`ctx.castRay`) and stops where it
enters the metal; end = that height field, plus side walls. Then the exact plane clip + cap. V2.0.10's ring-only clamp left the root and leg
faces running into the metal. (2) Beads are always closed solids in the viewer (leg faces + both end caps), not only on export
(`closedSolid`), so an end never looks open/hollow with the parts hidden. Bend tests: bend-wall max depth inside the bend 0.018 mm (tessellation).

## V2.1.0 – OEM audit fixes: root gaps, flare welds, weld stops where the mate ends
From `docs/oem-weld-issues.md` (82-weld audit on `testdata/oem/`). Harness: `npm run build` then `node test/oem-weld/run.mjs [ids]`
(74/82 as expected, was 52). `SECTION=<axis>,<value>` stores bead + part cross-sections in results.json; `VIEW=x,y,z AT=x,y,z ZOOM=k` set the shot.
- **Root gaps bridged** (issue 1): the mate-side surface walk in `buildSweep`/`profile0` may start up to `GAP_MAX` (0.75) legs from the
  root (was 0.2), and `maxD` (how far the mate may be) grew to 0.8 leg for fillet/stitch/tack. The bead's leg face crosses the gap from
  the root to the toe on the mate. Editor info shows "root gap X bridged". Harness metric `gapBad` checks the bead touches the mate.
- **Weld stops where the mating part ends** (issue 3): `freeEnds` (engine.js) finds stretches at either end of an open edge with no part
  across from it (nearest point of the mate must be beside the edge, not past its end; `nearestNormal` now also returns `pt`) and moves
  the start/end reference in; offsets apply from there. Not for ends with a picked flat face. Info: "stops X short where nothing is against the edge".
- **Flare welds** (issue 2): "Between 2 faces" with a curved face (pipe/round bar/bend radius) builds a flare-bevel or flare-V seam
  (`flareSeam` in facepair.js): face axis from the normals, slices along it, least-squares circle per slice, contact line from the circles,
  angular extent of each curved face (a bend arc ends where its flat starts). The groove side is where the faces were clicked; Flip = other
  side. `flareNormals` replaces each round face by the chord plane to its toe (toe at leg distance from the other member's tangent plane;
  a flat member's toe = the other toe's reach + 0.3 leg); bead uses the old ring builder, crown x0.35, no surface trim. `chain.flare` is saved
  in projects. Sections checked visually (03b/c pipe on plate, 10b V-angle, 10d channel bend, 10e bar-bar, 10f bar-plate).
- Fixes: Flip on an edge with only one open side keeps the bead and swaps unequal legs (core `rebuildWeld`, note in the info line);
  tacks no longer stack after switching from a Degrees stitch (`angular` only counts for stitches); stitches that wrap past the seam of a
  closed loop were treated as a run-out and left open; run-out sections took the root of the previous segment's start (bead never ran
  down past the edge end, e.g. 01i through a corner clip) - `section()` now takes the root from the chain points.
- V2.0.11 bend-fillet end unchanged (failure-test lowest-y profile identical, screenshots match JT's body).
- Harness fixes (not goalposts): 10b, 10d, 10e face clicks hit other parts (bars / V-angle in the way): camera moved or closer.
- Still open: 07b/12f wrong-type warnings (a butt-seam detector gave false positives on saddles and curved mates, removed), 07a/07c groove
  caps on the mitre have open ends, 07e pleats/stitch count at small corner radii, 13d/13e open-corner closure, 09e tab-and-slot plug fill,
  01i run-out block has open/non-manifold edges in the metric (looks closed).

## V2.1.1 – OEM audit follow-up (harness 81/82)
- **Wrong weld type warnings** (`jointKind`, engine.js): samples the edge; "butt" where the mate continues one of the edge's faces flush
  (same normal, coplanar within 1 mm, just past the edge). Fillet/stitch/tack with >=35% butt -> "looks like a butt joint, use Groove";
  groove with <10% butt and a part against >60% of the edge -> "looks like a T / fillet joint". Warning only, bead still built.
  No false alarms on the other 80 cases (saddles, lugs, gussets to pipe).
- **Ring-builder beads always closed** (groove caps, flare, trim off): root faces always added (was only on export), so a root gap no
  longer shows a hole (07a/07c).
- **Side choice per segment**: the per-segment mate-side override only applies when clear (|dL-dR| > 0.35); a mate with a corner radius
  under the edge gave tilted normals and flipped single facets to the wrong side (07e).
- **Run-out block** (`runOutBlock`): now its own closed body (height-field top + flat base) on top of the sweep's end cap, no T-junctions.
- **Plane cut cap** (`MeshBuilder.clip`): caps the open edges left in the plane (welded by position), loop by loop with ear clipping,
  instead of a fan over every on-plane point (which overlapped faces already in the plane: 93 non-manifold edges on 01i, now 0).
  failure-test lowest-y profile identical; its open edges 8 -> 0.
- **Open corner via Between 2 faces** (facepair.js): if two flat faces touch only over a short stretch (bend/floor) but both run within
  2 x gap tolerance of their plane/plane line much longer, the seam is that line minus the touching part (13e: 3.3 -> 58.3 mm).
- Harness: 07e expectation 4-5 pieces (180 mm loop / 40 pitch -> 5 even stitches is right).
- Still open: 13d (two outer corner edges -> "Nothing is welded"; Between 2 faces works), 07e pleats at the corner where the brace
  overhangs tube B's corner radius (no mate within reach over ~4 mm: sections walk an odd profile there), 09e plug through tab.

## V2.1.2 – stress cycle 2 (11 new parts, harness 137/138)
Parts `testdata/oem/cycle-2026-12-19/` (14-24: skewed T off grid, springback 91.5 deg, R0 bend, kerf taper, pierce nick, bump-formed
shell, faceted DXF arc, wrong-OD / skewed copes, bowed lap, dross gap, interference, duplicate body, floating clip, 14ga over-weld,
3/16in plate, tab offset in slot, edge-break chamfers, three-side stiffener, rolled-seam flat spot). Cases `test/oem-weld/cases-c2.mjs`
(run.mjs now also loads `cases-c2` and STEP files from `testdata/oem/cycle-*`). 54/56 before fixes, 56/56 after. Issue log section
"Stress cycle 2" in `docs/oem-weld-issues.md`; catalog section C updated, new IDs F-38..F-40.
- Spaced tacks never touch/overlap (`computeIntervals`): fewer tacks, or one weld over a short edge (was a non-manifold bead).
- Over-welded thin stock note (`memberThickness`, `stats.thin`, editor info line): leg > 1.5x the thinner member. Info only, not an error.

## V2.2.0 – stress cycle 3 (10 new parts, harness 187/188)
Parts `testdata/oem/cycle-2026-12-21/` (25-34: nested channels with mismatched radii, square/V groove on backing bar, saw cut out of
square, crossing stiffener + close gussets, feather edge + hem, overlapping corner walls, plug/slot/oval/doubler, 4 m bar + split line +
micro-joint nubs, 20 mm slot + closed box, nut tacks + flush flange edge + flush tube cap). Cases `test/oem-weld/cases-c3.mjs` (new checks
`exp.mid` = groove cap centre, `exp.access` = torch-access note). 32/50 before fixes, 50/50 after. Issue log "Stress cycle 3".
- **Weld stops at a part crossing the joint** (`blockedRanges`): where another part fills the corner the bead would sit in (square-corner
  stiffener with no snipe, wall overlapping at a corner), the weld is split at that part's faces. Info: "stops at N part(s) crossing".
- **Groove cap centred on the root opening / V-prep** (`acrossGap`): the cap goes on the face that looks across the opening (not the bevel)
  and is centred on the opening (was centred on the clicked bevel edge, lying on the bevel). Info: "cap centred on the X opening".
- **Torch access note** (`torchAccess`, new): "tight torch access" when no straight 12 mm nozzle path reaches the root for most of the joint
  (20 x 100 mm slot), "inside a closed part" when no direction leads out (closed box). Info only.
- **Plug picked on the hidden side**: the loop where the plate lies on its mate now fills from the mate up to the open face (was built
  into the mate).
- **Split line on a weld edge**: a face split by a split line/imprint (same plane both sides) no longer splits the edge; one click takes it.
- **Tacks on a flush butt / outside corner** are built as small caps instead of the "looks like a butt joint" error.
- Old cases 07d/07e select the brace's INNER loop (inside the closed brace); the new note correctly says "inside a closed part".

## V2.2.1 – wire under the edge of a tab (Between 2 faces)
JT's real part: 10 mm wireform tucked under a 4 mm sheet-metal tab, "Between 2 faces" = wire + tab bottom face. The contact was at
the tab's edge, so on the open side the flat leg lay on the tab's plane out in the air and the bead never reached the wire.
`flareSeam` now also accepts a contact at the flat face's edge (nearest point of the face to the bar, wire centre forward of the edge),
stores `flare.edge` (how far the flat runs past the contact on each side + bar centre), and `flareNormals` (now gets `ctx`) builds a
fillet up the tab's edge face (height = tab thickness by `ctx.castRay`, max leg) to the wire when the flat ends within half a leg of the
contact on the bead side. Flip = flare-bevel under the tab, unchanged. Test: `node test/wire-tab.mjs` (in npm test). Flare harness cases
03b/10b/10d/10e/10f/15f/29c still pass. Not yet verified on JT's real part.

## V2.2.2 – plug weld in a hole that runs over a bend radius (origami / press-brake corner)
JT's real part: hole at a folded corner, part on the flat and part on the bend radius. A plug click only took the piece of the loop on the
flat (`loopOf` required every piece to share the first piece's face normal), so the loop never closed. `loopOf` (core.js) now follows the
carrier face by its normal at each joint (flat -> bend radius is tangent there) and prefers the piece that also continues the hole wall.
`buildPlug`: when the ray from the loop centre finds no metal (centre over open air on a bent loop), depth = median plate thickness
measured just outside the loop. Plug harness cases 31a-e/09e pass. Not yet verified on JT's real part.

## V2.2.3 – Between 2 faces on one body (closed sheet-metal corner seam)
JT's `test/SJ35896.STEP` (his upload; part 1.4 = formed box with two "origami" corners): the walls touch only at the inside corner, leaving
a 3 mm V seam (two wall end faces, one body) from the floor up to the relief hole. Between 2 faces on the two V faces built the bead on the
wrong side, buried in the wall: the side was taken from the nearest OTHER part (an inner bracket ~4 mm away). Now (1) `faceFaceChain` sets
`ch.mate` from the picked faces (face B's plane is the mate), (2) the ring builder skips the nearest-part side override and `nB` for virtual
chains, (3) for virtual chains both legs are trimmed to the metal they lie on (B leg checked against any part, incl. the same body) and no leg
wraps over an edge, so the bead fills the V edge to edge with a crown. Checked on SJ35896 corners (section at z=125: toes on both outer
edges). Between-2-faces harness cases (03b/c, 10b/d/e/f, 13e, 15f, 29c, 30a) pass.

## V2.2.4 – plug the relief hole at a closed sheet-metal corner (SJ35896)
The relief hole wraps three bends and its edge is broken where the corner V seam meets it, so `loopOf` found no loop. Fallback
`loopByPath` (core.js): shortest way round over edges of the same part from the clicked piece's end back to its start, allowing ONE jump
under ~4 mm (cost 3x; never from/to the clicked piece's own ends, never through metal - checked at the midpoint, so it does not jump across
the plate thickness). `closeSmallGap` (engine.js) closes a plug loop that is open by <= min(6 mm, 25% of its length) with a straight segment.
SJ35896: outer loop of both corner holes fills (corner A loop dips into the top of the V, slight crease there). Plug harness cases pass.

## V2.2.5 – any piece of the SJ35896 relief hole selects the whole hole
JT (V2.2.4): "still struggles with this plug". Clicking several pieces of the hole (seam-top pieces, pieces on the V faces) gave a partial
loop or "needs a closed loop". `loopInCluster` (core.js) now runs `loopByPath` from every piece within ~12 mm of the clicked one (same
part), keeps loops that close (gap <= min(6 mm, 25%)), and takes the one through the clicked piece, else the longest (= outer loop of the
hole). All 23 hole pieces on both SJ35896 corners now give a plug. Inner-surface pieces still plug the inner loop (corner A inner: depth
falls back to 6 mm).

## V2.2.6 – nicer plug fill
JT: "make it look a little nicer". `buildPlug` fill: loop resampled evenly (`resampleLoop`), 14 rings, in-plane positions eased toward a
smoothed loop, height across the hole = harmonic (Laplace) surface spanning the loop's own heights (a loop bent over a bend gives a bent
fill, not a cone to the centre), plus a parabolic crown, closed by a small centre fan (no star point). Plug harness cases pass.

## V2.3.0 – edge lines where bodies touch / overlap / intersect (no modelled edge)
JT (SJ35896 part 1.2): a doubled tab lies against the wall (one body overlapping itself); the tab's top meets the wall along a line
with no edge, so it could not be welded. Asked for edge lines wherever solid bodies intersect.
- **Non-manifold lines** (`extractEdges`): a mesh edge shared by >2 triangles (walls of one body meeting along a line: doubled tab,
  closed origami corner) is split into its air sectors (triangles sorted around the edge; sector < 170 deg between two facing walls).
  Each becomes a chain (`ch.nm`, `virtual`, `mate:'R'`, `air` = open direction), joined only with lines of the same face pair. Built
  like a Between-2-faces line. `pickEdge`: of two lines on the same spot (inside corner vs outside V) the one whose open side faces the
  camera wins. SJ35896: 1:52 (the 66 mm tab line), 1:51, and inside corner + V of both 1.4 corners.
- **Intersection lines between bodies** (`src/intersect.js`, `intersectionChains`, called in `detectEdges`): triangle/triangle
  crossings (grid), joined into lines per pair of bodies, dropped where they run along an existing edge (parts that just touch);
  same Between-2-faces convention (bead in front of both surfaces). Skipped above 400k triangles.
- Virtual-line beads: legs may stand off a face that curves away by 0.12 leg before they stop, and both toes are snapped onto the metal
  (fillet from the tab top up the bend radius).
- npm test pass; OEM harness 187/188 (13d unchanged).

## V2.3.1 – weld along an edge where a body overlaps itself (SJ35896 part 1.2, S-shaped tab edge)
JT: a fillet on the 5 S-curve edges of the doubled tab (tab's back face lies flush in the wall, one body) gave "Nothing is welded
to this edge": the mate is the same part. `markLapEdges` (core.js, after the intersection lines in `detectEdges`) finds edges where
one face is buried against another wall of the same body (point just above and just below that face both inside the body, winding
number over 3 rays, since parity cancels on coincident faces) and makes them weld lines like Between 2 faces (`virtual`, `lap`,
`mate` = buried side, whose slot already holds -(wall normal)). `getReversed` and `compose` (mergeChains) now keep `virtual/mate/nm/air`
(mate side swaps on reverse), so several such edges merge into one weld line. SJ35896: only 1:22, 1:33-36 detected; bead 59.3 mm.

## V2.3.2 – overlap lines of different kinds weld as one run
JT: 3 mm fillet on the 66 mm tab-top line (1:52, non-manifold) + the 8 and 14.1 mm S-edges (1:34, 1:33, overlap edges) gave "Nothing is
welded". After orienting, the members had different `mate` letters, so `compose` dropped `virtual`. Weld lines store the mate slot as
-(mate normal); a member with the other letter is now flipped to the first member's convention by negating both slots. SJ35896:
1:34+1:33+1:52 -> one 88.1 mm bead round the corner; S + tab line (6 edges) 125.3 mm.

## V2.3.3 – JT's wireform test part (test/akk76297 Test.STEP): both wires weld to their tabs
Wire = round bar whose surface the STEP splits into two half-cylinder faces. (1) Between 2 faces with one half picked: the other side of the
bar looked like a bend arc ending in a flat (`pA` 0.43 rad), so on that side the bar's toe ran straight out ~12 mm (the "fan" in JT's photo)
and clicks on the other half missed ("do not touch"). `onFacePick` (core.js) now adds every face of the same part on the picked face's cylinder
(`sameCylinderFaces`, facepair.js). (2) Tab edge standing on the bar (tab KK138427, 4 mm, on the 10 mm wire; faces = wire + tab side face):
the contact is the tab's bottom edge, not a tangent line, so the bar's toe was computed for a tangent bar and the bead floated above the wire.
`flareNormals`: when the bar is not tangent to the flat face (`edge.cx/cy` off), the bar's toe is the real circle point at leg depth from
the flat face (max the bar's far side), the flat toe one leg up the face. Results on the part: wire 2 under the bent tab, both sides,
35 mm; wire 1 to the lug tab, both sides, 16 mm, bead down to the wire's side. Tests: wire-tab.mjs (split bar, T on bar), flare harness
cases pass. Not yet verified by JT.

## V2.4.0 – stress cycle 4: poorly modeled CAD (10 new parts, harness 242/243)
Parts `testdata/oem/cycle-2026-12-23/` (35-44, 9 with CAD defects: self-overlapping hems, origami tray corners + relief holes, sliver
faces / 0.05 mm web / base seam, wire under tab edges, gusset pushed into a bend, weldment fused into one solid, reversed solid, unsewn
and open-shell bodies, mesh-converted bodies, no bend relief, blind plug hole, short flanges; beam splice under an access hole, PJP bevel).
Generator uses raw OCC (`one_solid`, `hem_body`, `box_faces`, `mesh_solid`) so the defects survive export. Cases `test/oem-weld/cases-c4.mjs`
(new check `exp.nParts`). 39/55 before fixes (raw 29: 10 harness selector slips), 55/55 after. Issue log "Stress cycle 4".
- **Fused weldment** (`markConcaveEdges`, core.js): a concave edge of ONE body (points just past the corner into each face's metal are
  inside the same body) becomes a weld line like Between 2 faces (`virtual`, `concave`, mate slot = -(normal)). Was bead inside the metal.
- **Inside test = winding number** (`makeTester.isInside`, engine.js): sign of each hit face normal, same-side hits at one distance count
  once, non-zero = inside. Parity was fooled by coincident faces of a self-overlapping body; reversed solids still count as inside.
- **Duplicate overlap line** (`markLapEdges` + `alongside`): a buried edge running alongside a non-manifold overlap line is dropped.
- **Leaky STEP** (`readStep`): a product whose meshes are all unnamed single faces (unsewn shell / open shell) is merged into one part
  named after the product (was N loose "Part N" faces, every edge doubled).
- **Intersection lines split at sharp turns** (`intersectionChains`): > 40 deg change of either body's face (gusset end corners); a bend
  arc stays in one line.
- **Groove on a bevelled T** (`bevelPrep`): root edge with one face on the mate and the other facing it at 18-72 deg fills the bevel flush
  plus a crown (fillet builder, legs = bevel width / run), no "T / fillet joint" error. Info: "bevel X filled flush + crown".
- Still open: 13d; 37c 0.05 mm web under a mouse hole welded over as solid; W-23 has no separate reinforcing fillet size.

## V2.4.1 – stress cycle 5: slivers, groove seam de-dup, countersunk plugs (10 new parts, harness 304/305)
Parts `testdata/oem/cycle-2026-12-25/` (45-54, 7 with CAD defects: doubler S-edge as a 2nd body lump, snipe cut 0.05 mm short, plate
corners over a 0.3 mm gap / 0.4 deg tilt, DXF polyline holes, all-B-spline faces, near-collinear sketch lines, rib from gap into
interference; plus gusset on a bend radius, double-V / J / PJP, root-gap fillet + contour, countersunk plug, open notch). Cases
`test/oem-weld/cases-c5.mjs` (new checks `exp.gap`, `exp.info`; page.js returns `gap`). 50/62 before fixes (3 harness slips), 62/62 after.
Issue log "Stress cycle 5". New IDs F-55..F-57, W-50, W-51.
- **Weld stops at a sliver** (`thinRanges`, engine.js): where the welded part's leg face ends within min(0.4 mm, 0.3 leg) of the edge (snipe or
  mouse hole cut a hair short leaves a tongue/web on the same edge) the weld stops; end slivers move start/end in before stitch/tack spacing,
  middle ones split the weld. Info "stops at N sliver(s)". 37c (0.05 mm web) now 2 beads (case updated).
- **Groove: both seam edges selected -> one cap** (`dedupSeams`): paths alongside each other within cap width + 2 mm, faces looking the same way.
- **Plug fill follows the hole wall** (`buildPlug`, flat loops: `wallAt`): countersunk partial fill no longer a slug inside the metal.
- **Plug refuses a plate outline** (flat loop with metal just inside it): an open notch used to plug the whole plate.
- `memberThickness` ignores casts ending on another part (false over-welded note on an edge buried in its mate).
- Info line: root gap over 1/16in adds "AWS D1.1 increases the fillet leg by the gap" (leg unchanged).
- Still open: 13d; W-23 reinforcing size; 54b inner csk edge fills only the plain hole.

## V2.5.0 – stress cycle 6: staggered stitches, groove fills the V, buried edges (10 new parts, harness 357/359)
Parts `testdata/oem/cycle-2026-12-27/` (55-64, 8 with CAD / fit-up defects: untrimmed weldment members, split-body exports (base, lap bar,
angle split at the bend), copy mirrored about the wrong plane, hem with an S edge on one connected body, sprung-back open corner,
high-low single-V, mitre cut 1 deg off, knife plate turned in a pipe slot; plus 16 mm multi-pass fillet + tapered gap). Cases
`test/oem-weld/cases-c6.mjs` (new check `exp.zmin`). 39/54 before (7 harness selector slips), 53/54 after. Issue log "Stress cycle 6".
New IDs F-58..F-61, W-52.
- **Staggered intermittent** (W-05, new stitch option `stagger`): every second path's stitches move half a pitch; ones that no longer fit drop.
- **Groove fills the opening** (`grooveProfile` + `grooveRing`): V / bevel / J prep and root opening are filled under the cap (walk down the
  middle between the walls until it closes, meets metal, opens under the plates or widens). Info "filled X deep".
- **Edge buried in another part** (`buriedRanges`, `ctx.insideParts` / `makeTester.insideObjs`): stretches covered by a THIRD part (not the
  welded part or its mate) are skipped; mostly buried = refusal. Off with Flip.
- **High-low butt**: `jointKind` returns `hilo`; no false "T / fillet joint" warning on a groove over a 1-3.5 mm high-low.
- Full-loop ring beads close their root faces round the loop (mitre cap had open edges); `dedupSeams` handles two mitre loops (one cap).
- Still open: 13d; 62b tacks round a mitre (inside-corner tack is a flat cap, needs a per-tack joint type); W-23 reinforcing size.

## V2.5.1 – weld across a gap to the same body (JT's test/axe114627.STEP)
JT's part is ONE solid: a base plate bent up into a wall that turns a corner into a second wall (leaning ~8 deg) whose bottom edge
stands 1-1.8 mm off the base plate (angled gap). Both picks failed. (1) Between 2 faces (wall face + plate top): step 3 of
`faceFaceChain` measured each face's distance to the plane/plane line by its VERTICES; the big plate top has vertices only at its far
corners -> "do not touch". Now sampled along the line to the face SURFACE (`faceDist`); the seam is the longest stretch where both faces
are within the gap tolerance, followed on while the gap grows slowly (sprung-back corner 60a), stopped at a step (wall end rising).
Was also 4 mm too long (ran past where the wall bottom steps up). Test `test/gap-faces.mjs` (in npm test).
(2) Clicking the wall's bottom edge: "Nothing is welded" (mate is the same part). `markSelfGapEdges` (core.js, after concave edges):
an edge whose one face looks straight across <= 3 mm (`SELF_GAP`) at a face of the SAME body facing back, the other face open, becomes
a weld line like Between 2 faces (`virtual`, `selfGap`, mate slot = -(face across)); the root moves across the gap onto that face along
the open face's plane, sampled every 0.5 mm, keeping the longest stretch with the face below (the back wall end overhangs the plate
edge). axe114627: both wall bottom edges weld (28.0 / 27.5 mm). OEM harness unchanged (357/359). Not yet verified by JT.

## V2.6.0 – shared joint finder (old method kept as fallback)
JT: "what makes these welds work sometimes and fail others in similar situations" -> the joint was found by separate rules per pick
method and per CAD split (edge pick only looked at OTHER parts; one-solid gap/fused cases only via load-time detectors with tight
thresholds). New `src/joint.js` `findJoint` (called from core `jointPass` before every `buildWeld`, fillet/stitch/tack): if the old
mate test (`oldFindsMate`, same as buildWeld's "Nothing is welded" check) finds a part, the chain is built unchanged; else it looks
across the edge at EVERY body incl. its own (rays, faces facing back within `reach` = max(3 mm, maxD, leg), max 8 mm) and builds a
gap weld line like markSelfGapEdges (any body, 50% vote, facing-back dot -0.5), or an inside-corner line of one solid (concave, 50%).
**Fallback**: if the joint finder's chains give no bead, the original chains are rebuilt the old way (note "built with the old method").
Settings > Mouse & picking > "Joint finder" off = old method only (`S.settings.jointFinder`).
**Reasons**: "Nothing is welded" now says why, measured (`explainFree`): free plate edge / nearest metal X mm away on part Y, more than
the gap a weld can bridge / metal across at an angle. **Between 2 faces**: when the faces have no meeting line, `edgesAlongFaces` welds
the edges of either face that run along the other face (within reach) and that the joint finder accepts.
Checked by sweeping every open edge of JT's parts (fillet 3, finder on vs off, `/tmp/probe/sweep.mjs`-style): axe114627, akk76297 no change,
SJ35896 6 more edges weld (1.4, 1.6-2.3 mm gaps to its own part), none lost. Not yet verified by JT.

## V2.7.0 – stress cycle 7 (10 new parts, harness 411/411; old 13d and 62b fixed)
Parts `testdata/oem/cycle-2026-12-29/` (65-74, 8 with CAD defects: studs/rib microns into or off the plate (F-62 new), open corner with a
sprung wall + split wall, pipe mitre with 0.8 mm high-low off grid, bevelled stem sunk 0.5 mm, tapered gap + near-collinear edge, tabs
thicker than their slots (F-63 new), angle with non-concentric bend radii (F-64 new), DXF lug with a 0.1 mm step; clean HSS mitre and lid
corners). Cases `test/oem-weld/cases-c7.mjs` (new `exp.bbHi`; `exp.info` matches the full info line via `hooks.statsLine`, page.js `r.line`).
31/52 raw before (35/52 without harness slips), 52/52 after. Issue log "Stress cycle 7".
- **Open corner from its two outer edges** (`openCornerChain`, core.js `jointPass`): two free parallel edges 0.3-15 mm apart -> Between
  2 faces on the faces that look at each other (fixes 13d, open since cycle 1).
- **Crossing lines** (`intersect.js`): `unfold` drops a line running out and back over itself; open ends within 0.6 mm of an edge corner on
  their continuation end on it; `mergeChains` adopts a crossing line picked with edges of the part it runs on as that part's edge (tab
  lines + bracket edges = one bead). Groove `bevelPrep` also tries a crossing line as the stem's root edge (stem sunk into the base).
- **Tacks**: closed loops shorten tacks to fit (60 % of spacing) instead of overlapping (studs); seams 35-85 % butt (square tube mitre)
  build tacks per spot (`weld._tackKind`, `jointAt`): cap on flush/high-low spots, fillet tack in corners (fixes 62b).
- `dedupSeams`: two closed loops both opening outward = one seam (pipe mitre with high-low).
- **New options**: Groove "Reinforcing fillet" (`params.reinforce`, W-23); "Field weld" (`params.field`, info line + CSV column, W-32);
  "Add the root gap to the leg" (`params.gapAdd`, AWS D1.1, rebuild with leg + max gap, W-13); info "multi-pass: about N passes" > 8 mm (W-35).
- Plug on a hole filled by another part (tab through a slot): own refusal message.
- The editor info line is now `statsLine(w)` in ui.js (also `hooks.statsLine`). failure-test lowest-y profile identical to V2.6.0.

## V2.8.0 – stress cycle 8 (10 new parts, modeled weld bodies, plug over a mirrored hole, hopper corners, lap-edge max)
Parts `testdata/oem/cycle-2026-12-31/` (75-84, 8 with CAD defects: modeled helical threads on a rod / weld nut (F-65), cylinder faces split
in quarters / halves incl. a saddle (F-66), bracket 152 m from the origin (F-67), weld beads modeled as solid bodies, one 0.1 mm into the
parts (F-68), plug holes over a wrong-hand hole pattern (F-69), one-body box with 0.25 mm corner-gap slots; hopper with compound-angle
corners open 1.5 mm (W-53), 20 mm fillets on a skewed T, spot-weld lap). Cases `test/oem-weld/cases-c8.mjs` (new check `exp.errRe` = the
refusal must give the reason). 38/56 raw (46/56 without harness slips / 2 corrected expectations) before, 56/56 after; full harness 467/467. Issue log "Stress cycle 8".
- **Weld already modeled** (`modeledWeldBody`, engine.js; `ctx.partNear`/`ctx.partName`, core.js): an edge buried in a body named like a weld,
  or a body lying wholly within max(12 mm, 2.5 legs) of the weld line, is refused with "A weld is already modeled here: X is a weld bead body".
- **Plug over a hole in the mate** (`buildPlug`): > 85 % of the hole without metal under the plate = refusal (wrong-hand / mirrored part?),
  15-85 % = info "about X% of the plug is over a hole in the part below".
- **Open corner from two outer edges** also when each edge alone found the other part ("mate"/"gap" kinds, two parts); parallel facing end
  faces (corner open along the mitre plane) use the outer faces (`openCornerChain`).
- **Between 2 faces** (facepair step 3): a face with corners next to the line ends there (slanted hopper corner ran 10 mm into the flange).
- **Mate's end face across a root gap** (segment info `alt` in `buildWeld`, `sweepAt`/`finishProfile` in `buildSweep`): where the sweep finds
  no bead with the mate's nearest face (end face looking back across the gap), the mate face a little further out is tried (hopper inside corner).
- **Lap-edge maximum** (`memberThickness` lap detection, info line): fillet along the edge of a lapped plate over its thickness (under 1/4in) or
  thickness - 1/16in (AWS D1.1).
- Harness: gap check skips the end point of an open weld where a second part is within reach (3-part corner).

## V2.9.0 – stress cycle 9: internal faces, zero-thickness surfaces, etched text, open rolled seams (harness 531/531)
Parts `testdata/oem/cycle-2027-01-01/` (85-94, 8 with CAD defects: open rolled seam 0.8 mm / tapered 0.3-1.2 mm (F-70 new), internal
partition face left in one solid (F-71 new), sheet parts as zero-thickness surfaces / midsurfaces (F-72 new), flipped face (F-73 new, the
reader heals it), etched part-number text 0.2 mm deep across a root (F-74 new), V prep modeled on the wrong side (F-75 new); plus curved strap
plug / slot on a pipe (W-54 new), 25 mm multi-pass, hard-facing refusal, skip / staggered stitches, studs on a shell). Cases
`test/oem-weld/cases-c9.mjs` (selectors find the part by NAME, `GN`). 41/64 before, 64/64 after. Issue log "Stress cycle 9".
- **Internal partition face** (`src/repair.js internalFaces`, `readStep`): unnamed meshes of one named product that carry the same planar
  face facing opposite ways are merged into one part, both copies of the face dropped (load toast).
- **Zero-thickness surfaces** (`thickenSurfaces`, called in `installModel` for every format): an open sheet (boundary length^2 > 4 x area) is
  thickened centred on the surface to 2 x the gap to the part it sits against (<4 mm) or 3 mm, mitred at folds; load toast + info line
  (`sheetNote`, part field `thickened`).
- **Between 2 faces on a split flat** (`samePlaneFaces`, facepair.js): coplanar connected faces of the same part are taken with the pick.
- **Etched text / serrations** (`splitAtForeignNodes`): 4+ foreign split points each within 4 mm of the next are ignored (one click = whole edge).
- **Open seam groove**: `dedupSeams` also merges two edges whose faces look toward each other across the gap; groove on a self-gap line uses
  the edge as modeled (`ch.orig` from `markSelfGapEdges`, in `jointPass`) so the cap is centred on the slot.
- **Wide opening**: groove opening searched up to 60 mm; wider than cap - 3 mm widens the cap to opening + 3 (`stats.capWidened`, info).
- Still open: W-34 weld sequence numbers, W-46 hard-facing / W-29 spot not supported, surface thickness is a guess (no UI).

## Known leftovers / ideas
- **OEM weld audit (2026-12-18): `docs/oem-weld-issues.md`** – 82 welds on the 13 `testdata/oem` parts, 52 as expected; 11 issues
  with causes and proposed fixes (gaps not bridged, Between 2 faces fails on curved faces, weld past the mate, ...). Harness:
  `node test/oem-weld/run.mjs [ids]` after a build. Fix thread should work from that file.
- Corner wrap verified on the demo only; **test on real customer STEP files** and report failures.
- Welds with "Keep bead on the metal" off and virtual (between 2 faces) welds still use the older ring builder.
- Old saved projects may not reattach to edges after chain-splitting changes.
- A few guarded debug hooks remain in `engine.js` (`globalThis.__dbgSweep`, harmless).
- `hitFace` does a linear triangle scan per hover; may need caching on very large parts.
- Bead end flush to the picked plane (optional).

## Stress cycles (model new test parts, weld them, fix) – rules
Menu and coverage log: **`docs/stress-cycle-catalog.md`** (A = real design flaws, B = real weld-shop features/symbols, C = coverage log).
Each cycle (~10 new parts in a new `testdata/<cycle-name>/` folder, cases added to the harness) must:
1. Pick **mostly uncovered** catalog items (at least 2/3 of the targeted items marked uncovered or partial in section C). Repeating a
   covered item only counts if it is a clearly harder variant (e.g. tapered instead of uniform gap, skewed instead of square).
2. **Invent at least 3 new items** beyond the catalog (a flaw or weld feature seen in real shops/customer CAD that isn't listed),
   add them to sections A/B with the next free ID, and test them.
3. **Model flaws realistically**: the way they arrive in a real STEP (kerf taper, springback angle, mismatched radii, off-grid
   rotation, faceted arcs, overlapping bodies), at realistic magnitudes – not exaggerated toy geometry.
4. Write expected results before running (as in `docs/oem-weld-issues.md`). For features the app doesn't support yet, expect a clear
   message, and log the missing feature.
5. **Update section C** (coverage per ID, plus a row in the cycle history) in the same PR as the parts.
6. Never use or replicate customer files; every part is an original generic design.
7. **Poorly modeled CAD first** (JT, 2026-12-21): most real failures are ordinary welds (fillet, tack, stitch, plug on T / lap /
   corner joints of sheet-metal and laser parts) on badly modeled CAD, not rare weld types. At least **2/3 of each cycle's parts** carry
   one or more CAD-modeling defects (catalog A6 F-43+, plus F-03, F-14, F-26, F-34, F-35, F-41 and similar), welded with everyday
   welds; at least 2 of the 3 invented items are CAD-modeling defects. Unusual weld techniques (section B) stay in the mix on the
   remaining parts. Combine defects on one part the way a sloppy model does (e.g. self-overlapping tab + sliver face + closed corner).
   SJ35896 (JT's upload) shows the kind; generic parts must reproduce the defect, not the part.

## Standing rule (JT, confirmed on V2.0.11)
When a flat face is picked as weld start/end, the weld continues straight, tangent to the selected edge, to that face, and stops at
any body it runs into (never passes through metal). Keep this behavior; make other fixes consistent with it.

## Working preferences (JT)
Direct, specific answers; push back when results don't match real shop experience. Test on real parts and screenshots
when visual quality matters (he judges bead appearance by eye). In CAD-parametric contexts: dimensions must be exact.
Always rebuild and re-run tests after changes; the deliverable is the rebuilt `dist/weld-visualizer.html`.

## LEAN MODE (default, the user has limited usage)
- Keep sessions short; one task per session. Read only the functions involved (grep, then small ranges); never read the 11 MB html.
- Verify with `npm run build` + `npm test` only. NO screenshots, browser/Playwright tests or synthetic test models unless the user asks;
  the user checks the result on his real parts and reports back.
- Short replies: what changed, what to test, nothing else. Batch several fixes into one build.

## SESSION PROTOCOL (read first, follow every session)
**Goal:** keep developing WeldViz with JT. The GitHub repo `jthenriksen25-png/Weld-Viz` (private) is the single source of truth.
Everything (source, history, builds) lives in GitHub only; OneDrive is no longer used. Sessions run in
temporary containers, so nothing is safe until it is pushed.

**Starting a session:** clone the repo, `npm install`, `npm run build`, `npm test` (expect "ALL PASSED").

**Versioning:** `V<major>.<minor>.<patch>`: bug fix = patch, new feature = minor, big rework = major. Bump `version` in package.json and
add a History entry above for each change. Tag releases in git (`git tag vX.Y.Z`) instead of keeping old copies.

**Delivering a build:** `dist/` is not committed. To release a version: bump `version` in package.json, update this file, commit and push to `main`.
The GitHub Action (.github/workflows/build.yml) builds, tests, and (once per new version number) publishes a GitHub Release `vX.Y.Z` with
`weld-visualizer-vX.Y.Z.html` attached. JT downloads it from the repo's Releases page (right sidebar on the repo home page).
Every push to `main` also uploads the html as a workflow artifact (Actions tab) for quick testing. (Sessions cannot push git tags; the workflow creates them.)

**Saving:** commit and push to `main` (or a branch + PR if JT asks). Update this file (current version, what changed, new known issues).

**Current version:** V2.9.0. Older versions are not kept; use git history.
