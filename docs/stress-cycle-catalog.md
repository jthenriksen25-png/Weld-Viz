# Stress-cycle catalog: real design flaws and real weld-shop features

Purpose: each **stress cycle** (model ~10 new OEM-style test parts, weld them in the app, log and fix issues) must try things the
app has not seen yet. This file is the menu: (A) flaws that show up in real customer CAD, (B) weld features and symbols that show
up on real shop drawings, (C) a coverage log of what the existing test parts already exercise. Rules for using it are in
CLAUDE.md ("Stress cycles").

**Priority (JT, 2026-12-21):** most parts in each cycle should be *poorly modeled CAD* (section A6 and other A items) welded with
ordinary welds; rare weld types (section B) stay in the mix on the rest. See CLAUDE.md rule 7.

Never use customer files. Every part is an original, generic design that reproduces the *kind* of problem, not anyone's part.

IDs are stable (`F-xx` flaw, `W-xx` weld feature). Add new items at the end of a section; never renumber.
"Model it as" says how to build the flaw realistically in CadQuery so the app meets it the way it meets a real STEP file.

---

## A. Real design flaws (what customer CAD actually looks like)

### A1. Fit-up, gaps and interference
| ID | Flaw | Why it happens in real parts | Model it as |
|---|---|---|---|
| F-01 | Uniform root gap at a T or lap | Tolerance stack, designer leaves clearance | 0.5-3 mm constant gap between mating faces |
| F-02 | Tapered gap (0 at one end, several mm at the other) | Part skewed by stack-up or springback | Mating face rotated 0.5-2 deg about one end |
| F-03 | Modeled interference / overlap | Parts mated to nominal, one oversize; mate to wrong face | Bodies overlap 0.2-2 mm (bead must not sit inside either part) |
| F-04 | Gap on one side, contact on the other | Part shifted off-center in a slot/notch | Tab offset 1 mm in a slot: 0 / 2 mm side gaps |
| F-05 | Gap only over part of the length | Bowed plate, distortion, rolled part off radius | Mate face is a shallow arc against a flat |
| F-06 | Bottom gap from a burr/kerf allowance | Laser part sits on dross line | 0.2-0.4 mm gap along the full bottom edge |
| F-07 | Hole/slot clearance too tight or too loose for a tab | Kerf ignored, or oversize for "easy fit" | Tab-in-slot with 0 / 0.1 / 2 mm clearance |
| F-08 | Pipe/tube through a laser hole with oversize hole | Hole sized for OD + slop, or round hole for a skewed pipe | Elliptical gap varying around the pipe |
| F-09 | Mating parts don't meet at all (floating part) | Designer forgot the mate, part placed by eye | Part hovering 5-10 mm off its mate (should give a clear error, not a bead in the air) |

### A2. Sheet metal / press brake
| ID | Flaw | Why | Model it as |
|---|---|---|---|
| F-10 | Mismatched bend radii between mating formed parts | Different tooling or K-factor in each model | Nested channels with R2 inside and R5 outside -> crescent gap |
| F-11 | Bend radius modeled sharp (R0) | Default in CAD, real part has ~1T radius | Sharp-cornered "formed" part welded to a radiused one |
| F-12 | Springback: flange not at 90 | Real part is 91-92 deg, CAD was fixed to match a scanned part | Flange at 91.5 deg -> tapered gap to the mate |
| F-13 | Missing bend relief | Designer skipped it; real part tears or bulges | Flange bent with no relief; bulge modeled as small lump at the bend end |
| F-14 | Missing corner relief / closed corner with overlap | Flanges overlap at the corner in CAD | Two flanges overlapping by 1T at a box corner |
| F-15 | Open relieved corner meant to be welded closed | Corner relief left, drawing says "weld corner" | Box/tray with 1-3 mm open corner gap (see 13) |
| F-16 | Hole or slot too close to a bend (distorted) | Hole within 2T of the bend | Hole stretched to an oval near the bend line |
| F-17 | Flange too short for the die (unformable, modeled anyway) | Designer ignored minimum flange | 4 mm flange on 10ga stock welded along its tip |
| F-18 | Hem or jog in the weld area | Stiffening hem left where a part must be welded | Teardrop hem along an edge that is the weld joint |
| F-19 | Bend runs through a weld joint (weld on a radius) | Gusset placed across the bend zone | Gusset edge spanning flat + bend + flat |

### A3. Laser / plasma / saw cut
| ID | Flaw | Why | Model it as |
|---|---|---|---|
| F-20 | Kerf/taper on thick plate edges | Plasma cut bevel 1-3 deg | Thick plate edge faces tilted 2 deg (not square) |
| F-21 | Lead-in nick / pierce mark on the weld edge | Cut path started on the edge | 1 mm notch in the middle of the weld edge |
| F-22 | Faceted arcs (polyline curves) | DXF exported with coarse segments | Arc made of 8-12 straight segments (many tiny chains) |
| F-23 | Saw-cut tube end out of square | Cold saw drift | Tube end cut at 88.5 deg instead of 90 |
| F-24 | Imperfect cope / saddle (wrong pipe size or flat cut) | Coped for 3" pipe, joined to 3.5"; or straight notch instead of saddle | Saddle cut for a different OD -> gap varies 0-4 mm around |
| F-25 | Fish-mouth cope off-center or wrong angle | Cope generated at 90 for a 75 deg joint | Cope axis 5 deg off the branch axis |
| F-26 | Tiny slivers / zero-thickness features from boolean ops | Cut operations leaving 0.05 mm webs | Thin web or sliver face on the weld edge |

### A4. Assembly / weldability (design intent problems)
| ID | Flaw | Why | Model it as |
|---|---|---|---|
| F-27 | Inaccessible weld (no torch room) | Inside a narrow channel or between close gussets | Fillet at the root of a 20 mm wide, 100 mm deep slot |
| F-28 | Blind side weld (weld called on a side that can't be reached) | Box section closed before welding | Weld on the inside of a closed box |
| F-29 | Over-welded thin stock | 10 mm fillet called on 14ga | Fillet leg > 1.5x thinner member thickness |
| F-30 | Weld crossing / intersecting welds, no cope | Stiffener over a flange weld, no snipe/access hole | Stiffener sitting on top of a fillet zone with square corner |
| F-31 | Welds too close together (stacked HAZ) | Gussets 10 mm apart | Two parallel fillets with overlapping toes |
| F-32 | Weld on a knife edge / feathered edge | Taper cut to zero thickness | Plate chamfered to a 0.5 mm edge, welded along it |
| F-33 | Mixed units / odd sizes | Imported fractional part into mm assembly | Plate 0.1875" (4.7625 mm) with a 3/16 fillet next to a metric part |
| F-34 | Duplicate / coincident bodies | Body exported twice | Two identical solids in the same place |
| F-35 | Non-manifold or open-shell bodies | Surface model, failed STEP export | One part as an open shell (missing face) |
| F-36 | Part slightly rotated off the grid | Placed by eye, 0.3 deg off | Whole sub-assembly rotated 0.3 deg around an odd axis |
| F-37 | Huge assembly with tiny weld (scale) | 6 m frame with a 3 mm tack | Long member (3-6 m) with a small fillet at one end |

### A5. Added by stress cycles
| ID | Flaw | Why | Model it as |
|---|---|---|---|
| F-38 | Bump-formed radius (big radius made with many small brake hits) | Shop has no plate roll; CAD shows a smooth arc, part is a polygon | R300 shell as 12 flats of 10 deg; true-arc rib against it (0-1.2 mm gap at the flat middles) |
| F-39 | Edge break / deburr chamfer on the weld edge | Deburring spec breaks every edge 0.5-1 mm; the visible edge is not the root | 1x45 chamfer on every edge of a stiffener; weld picked on the visible edge 1 mm up |
| F-40 | Unformed flat at the seam of a rolled shell (flat spot / peaking) | 3-roll bender can't bend the plate ends without pre-bending | Shell with a 60 mm flat chord (3 mm inside the circle) through a slip-on ring |
| F-41 | Split line / imprint on the weld face | Paint-mask or "split face" feature splits the face, so the weld edge arrives as 2+ B-rep edges | Two boxes fused without clean: side face split at mid length |
| F-42 | Laser micro-joint nubs on the weld edge | Tabs that hold the part in the sheet leave 0.3-0.5 mm nubs; the part sits on them | Plate 0.4 mm off its mate, resting on two 2 mm wide nubs |


### A6. Poorly modeled CAD (ordinary welds, broken geometry) – PRIORITY
Most real failures (JT, 2026-12-21, SJ35896) are ordinary fillets, tacks and plugs on parts that were modeled badly, not rare
weld types. These are the defects to build into most stress-cycle parts. Model them the way a sloppy SolidWorks/Fusion sheet-metal
or multibody model exports them to STEP.
| ID | Flaw | Why | Model it as |
|---|---|---|---|
| F-43 | Sheet body overlapping itself, no edge at the overlap | Doubled/folded-back tab or flange modeled as one body that runs back into its own wall; STEP keeps the overlap, no edge where they meet | Sheet tab hemmed back 180 deg so it lies against (or 0.1 mm into) its own wall, single solid; weld along the line where the tab top meets the wall |
| F-44 | Face lying flush inside the same body | Tab or doubler face coincident with another wall of the same body (merge left unfused) | Tab back face exactly coplanar with the wall face, same solid; S-shaped/curved tab edge as the weld edge |
| F-45 | One-body closed "origami" press-brake corner with a V seam | Box corner closed by bending in CAD; walls touch only at the inside corner, the outside leaves a V, all one body | Formed tray, 2 corners closed, walls touching at the inside edge, 2-4 mm V seam floor-to-relief hole; weld the V |
| F-46 | Relief hole wrapping a bend, edge broken by the corner seam | Corner relief circle placed over the bend zone; seam cuts its edge into many pieces, no closed B-rep loop | Round relief hole centred on a closed corner, wrapping 2-3 bends; plug it, click different pieces |
| F-47 | Narrow sliver faces along the weld edge | Sketch offset / thickness mismatch / rebuilt feature leaves a 0.05-0.5 mm strip face; weld edge is split into slivers | 0.2 mm wide strip face running along (part of) a fillet edge, plus a 0.1 mm step where two cuts nearly meet |
| F-48 | Wire or rod tucked under a sheet tab edge | Wireform placed under a tab; contact is at the tab's edge, not inside a face | 8-12 mm wire under a 3-4 mm tab, wire centre 1-3 mm forward of the tab edge; Between 2 faces = wire + tab bottom |
| F-49 | Mating parts intersect with no edge where they meet | Parts placed overlapping by eye or mated to the wrong face; weld line exists only as a body/body intersection | Gusset pushed 0.5-2 mm into a formed bracket on a bend radius; weld along the intersection curve |
| F-50 | Weldment fused into one solid | "Merge result" / combine bodies on export: the weld edges are concave edges of a single body | Bracket + gusset + base as one solid; weld the internal concave edges |
| F-51 | Unsewn / leaky STEP: faces not stitched, duplicate edges, 0.01-0.05 mm gaps between faces | Translator tolerance issues, surface bodies "knitted" badly | Part exported with one face shifted 0.02 mm and edges duplicated (two coincident edges along the weld edge) |
| F-52 | Mesh-converted body (STL/scan -> STEP) | Customer sends a converted mesh: every triangle a face, no real edges, arcs as facets | Plate and gusset as triangulated faces only; weld the T between them |
| F-53 | "Through" cut that stops short (blind skin) | Cut-extrude set to a depth, then the gauge changed: the hole leaves a 0.05-0.2 mm skin at the bottom | 12 mm plug hole cut 0.1 mm short of through in a 10ga leg; plug it |
| F-54 | Reversed (inside-out) solid | Some translators write a body with its face orientation flipped: normals point inwards, inside/outside tests invert | Gusset solid exported with `Reversed()` orientation; weld it like a normal part |
| F-55 | Holes and corner radii as coarse polylines (DXF import) | Laser profile drawn in or imported from a DXF with polyline arcs: holes are 12-24-gons, corner radii a few straight segments; every facet its own edge | Lap plate with 24-gon / 12-gon plug holes, 8-segment slot ends, R20 corners as 6 segments |
| F-56 | Planar and cylindrical faces written as B-spline surfaces | Some translators (and STEP from non-CAD tools) write every face as a NURBS surface: no plane/cylinder types | Whole weldment converted with BRepBuilderAPI_NurbsConvert; weld, Flat-face end, Between 2 faces on it |
| F-57 | Weld edge drawn as nearly collinear sketch lines | Sketch lines a fraction of a degree apart (sloppy sketch, imported points) plus a tiny leftover segment: one straight-looking edge arrives as 3+ edges with a kink | Rib bottom 99.96 + 0.04 + 100 mm with a 0.3 deg kink; lap edge zig-zag 0.2 deg |
| F-58 | One part exported as several touching solids (split body / multibody sheet metal) | "Split" feature, cut-list items or a multibody sheet-metal part exported body by body: one plate or angle arrives as 2-3 solids touching face to face; its weld edges and mates are cut at the split | Base plate and lap bar split at mid length; 10ga angle split at the bend tangent lines into foot / bend / wall |
| F-59 | Copy mirrored about the wrong plane | Mirror feature about a face instead of the mid-plane: the copy overlaps the original by half its thickness; some of its edges lie inside the other part | Two 10 mm gussets overlapping by 5 mm; weld the outer edges, refuse the buried ones |
| F-60 | Weldment members left untrimmed | Structural-member end condition "none" / trim skipped: members run into or through each other; the joint only exists as a body/body intersection | 1-1/4in HSS running 37 mm into a 2in HSS side, pipe post 20 mm into its top |
| F-61 | High-low (hi-lo) at a butt joint | Plates of different nominal thickness / misaligned in the model: the plate surfaces at a butt are offset 1-3 mm | Single-V 1/2in plates offset 1.5 mm; cap and back weld |
| F-62 | Translator rounding noise: faces a few microns into / off their mate | STEP round-trip or a unit conversion moves a part 0.001-0.01 mm; mated faces are no longer coincident, near-coplanar faces cross each other | Studs 0.002 mm into / 0.003 mm above a plate, rib 0.004 mm into it |
| F-63 | Tab thicker than its slot (gauge changed after the slot was cut) | Bracket re-gauged (e.g. 12ga -> 10ga) without re-cutting the slots in the mate: tabs interfere with the slot walls; the tab line on the plate is a body/body crossing line | 10ga tabs in slots cut for 3.0 mm: 0.21 mm into each slot wall |
| F-64 | Non-concentric bend radii (angle drawn as an extrusion) | Formed part sketched as a profile instead of a sheet-metal feature: outer bend radius drawn as its own arc (not inner + T, not on the same centre), so the bend is thinner/thicker than the gauge | 7ga angle, inner R4.55, outer R10.1 about a centre 1 mm off (0.9 mm thin at mid-arc) |
| F-65 | Modeled threads on purchased hardware (vendor / Toolbox download) | Threaded rod, stud or weld nut downloaded with real helical threads: the weld loop at the base is a circle with the thread groove notched into it, the rod has 40+ faces | M16 rod threaded right down into the plate, rod with a 3 mm shank, hex weld nut with a modeled internal thread |
| F-66 | Cylinder faces split into halves / quarters by seam edges | Some translators (and Inventor / Creo exports) split every periodic face: a pipe's base loop arrives as 2-4 arcs, seams at odd angles | 3in pipe split in quarters, round bar in halves (seams at 45 deg), saddle with both pipes in halves |
| F-67 | Weldment exported in plant / site coordinates, far from the origin | Plant, building or machine-layout models keep global coordinates (hundreds of metres); single-precision meshes lose ~0.01-0.03 mm there | Bracket at x 152400, y 60960, z 3048 mm (500 ft / 200 ft / 10 ft) |
| F-68 | Weld beads modeled as solid bodies in the customer CAD | Weldment "fillet bead" feature or weld bodies exported with the parts: the joint edge is buried in a bead body, sometimes overlapping the parts a little | 8 mm bead prism along a T root, 6 mm bead on a gusset foot 0.1 mm into both parts, ring bead round a pipe stub |
| F-69 | Plug holes over a mate drilled for the wrong hand (mirrored hole pattern) | Left/right-hand parts mixed up or a mirrored copy: the mate has its own holes where the plug holes are, fully or partly | Lap with three 20 mm plug holes: one right over a base hole, one half over it, one over solid base |
| F-70 | Rolled shell / cylinder with the longitudinal seam left open | A sheet-metal roll cannot close on itself in CAD: the shell keeps a 0.1-1.5 mm slot along its length (sometimes tapered) | 10in shell with a 0.8 mm slot standing on a base; 12in shell with the slot tapered 0.3 -> 1.2 mm |
| F-71 | Internal partition face left inside one solid | Two bodies merged / combined with the shared face kept: one solid with an internal face (edges used by 3 faces); readers split it into unnamed pieces | Base plate split at x=-20 rebuilt as one shell with the internal face, stem root and lap plug over the line |
| F-72 | Sheet part sent as a zero-thickness surface | Midsurface / FEA export or an IGES surface model: thicken never applied, the part has no volume and only open boundary edges | Gusset as one planar face; 3 mm angle clip as two midsurface faces 1.5 mm off the base and the upright |
| F-73 | One face with flipped orientation in a solid | Bad translator / healed shell: a face's normal points into the body while the rest are correct | Stem with its weld-side face reversed; round bar with its cylinder face reversed |
| F-74 | Laser-etched part marking modeled as shallow cuts | Part number / text engraved 0.1-0.3 mm into the face, crossing or next to the weld line: dozens of tiny edges along the joint | "WV-9042" 10 mm text cut 0.2 mm into the base across a stem root; "G2" on a gusset face 1 mm above its foot |
| F-75 | Weld prep modeled on the wrong side (bevel mirrored) | The bevel feature was put on the far face: a single-V that should open up opens down, the top is a closed square butt | 1in butt with a 60 deg V cut from the underside (3 mm land on top) |

---

## B. Real weld-shop features and symbols (what drawings actually call for)

References: AWS A2.4 symbols (arrow/other side, all-around, field weld, melt-through, backing, contour, intermittent
length-pitch, staggered), AWS D1.1/D1.3 (structural steel / sheet steel: flare welds, plug/slot, minimum fillet sizes),
AISC detailing guides (weld access holes, copes), shop practice.

### B1. Fillet family
| ID | Feature | Notes / how the app should show it |
|---|---|---|
| W-01 | Continuous fillet, equal legs | basic |
| W-02 | Unequal legs (e.g. 6 x 10) | long leg on the named member; Flip swaps |
| W-03 | Both-sides fillet (arrow + other side) | two beads, symmetric |
| W-04 | Chain intermittent (both sides, aligned) | length-pitch, stitches opposite each other |
| W-05 | Staggered intermittent (both sides, offset half pitch) | stitches alternate sides; **not supported yet** |
| W-06 | Weld all-around (circle on the arrow) | closed loop incl. corners and ends |
| W-07 | Boxing / end returns (wrap around the end of a member) | fillet continued around the end, typically 2x leg |
| W-08 | Skewed T (dihedral angle 60-135 deg) | acute side small leg, obtuse side wide; fillet geometry changes |
| W-09 | Fillet on a curved edge (arc, saddle, rolled plate) | |
| W-10 | Fillet with contour symbol (flat / convex / concave) | bead crown shape |
| W-11 | Fillet with specified length and location ("50 mm from end") | start/stop offsets |
| W-12 | Seal weld (small continuous, leak-tight, not structural) | thin bead all around |
| W-13 | Fillet in a root gap (size increased by the gap, D1.1) | leg = specified + gap |

### B2. Groove family
| ID | Feature | Notes |
|---|---|---|
| W-14 | Square groove butt | no prep, gap 0-2 mm |
| W-15 | Single-V / bevel groove with root opening + angle | prep faces modeled |
| W-16 | Double-V / double-bevel | both sides |
| W-17 | J / U groove | thick plate |
| W-18 | Groove with backing bar (steel strip under the root) | backing bar part in the model |
| W-19 | Groove with melt-through / back gouge | root reinforcement on far side |
| W-20 | CJP vs PJP (partial penetration, effective throat) | |
| W-21 | Flare-bevel (round to flat: tube, bend radius, bar) | |
| W-22 | Flare-V (round to round) | |
| W-23 | Groove + fillet reinforcement (combined symbol) | groove capped by a fillet on a T |
| W-24 | Mitre / corner butt on tube (cap around the seam) | |
| W-25 | Outside corner weld (corner joint, flush or half-open) | sheet box corners |

### B3. Plug, slot, spot, stud
| ID | Feature | Notes |
|---|---|---|
| W-26 | Plug weld (round hole), full or partial fill depth | fill depth symbol |
| W-27 | Slot weld (elongated, rounded ends) | |
| W-28 | Tab-and-slot rosette (weld the tab end in the slot) | |
| W-29 | Spot / resistance or MIG spot (no hole) | dot pattern on a lap; **not supported** |
| W-30 | Stud weld (threaded studs on plate) | **not supported** |
| W-31 | Edge / flange weld on thin sheet (edges flush) | |

### B4. Shop practice and layout
| ID | Feature | Notes |
|---|---|---|
| W-32 | Field weld (flag): weld done on site, often shown differently | "Field weld" option (info line + CSV) |
| W-33 | Tack strategy: tacks at ends + every 150-300 mm, closed loops at 4 quadrants | |
| W-34 | Tack-then-weld sequence / skip welding to control distortion | ordering, not geometry |
| W-35 | Multi-pass / large fillet (root + fill + cap) | bead shows pass layering |
| W-36 | Weld access hole (rat hole) in beam web at flange weld | AISC shape, weld runs past it |
| W-37 | Snipe / cope on gussets to clear an existing weld | weld stops at the snipe |
| W-38 | Wraparound at gusset tip (around the thickness) | |
| W-39 | Back-weld / both sides of a groove | |
| W-40 | Pipe all-around in position (5G/6G), branch saddles, laterals | |
| W-41 | Weld stop short of an edge to avoid an undercut / burn-through at a corner | stop offset from free end |
| W-42 | Doubler / pad plate all-around + plug welds in the middle | |
| W-43 | Stiffener with corner clips, welds on three sides, not at the clip | |
| W-44 | Lap joint fillet on sheet (edge of top sheet) | |
| W-45 | Weld across a bolted/threaded insert (nut weld, PEM-type nut tack) | small 3-4 tacks around a nut |
| W-46 | Hard-facing / build-up overlay (surfacing weld) | **not supported** |
| W-47 | Fillet weld size on drawing in fractional inches with metric part | units |
| W-48 | Tube end cap plate, flush, outside corner weld all around | cap cut to the tube's corner radius; groove cap or tacks on the flush corner, a fillet has no corner |
| W-49 | Fillet running across a butt seam in the mating part | rib or stiffener welded over a base made of two plates with a 1-2 mm seam; one continuous bead bridging the seam |
| W-50 | Plug weld in a countersunk hole (countersink angle in the plug symbol) | fill follows the countersink cone; partial fill narrower than the top edge |
| W-51 | Open-ended slot / notch at a plate edge (notch weld) | no closed loop; app refuses the plug with a clear message, the notch sides weld as a fillet |
| W-52 | Knife plate / slotted tube end connection (plate through a slot in a pipe or HSS, 4 fillets along the slot) | slot often overcut past the plate; the weld stops where the plate ends |
| W-53 | Hopper / transition with compound-angle corner seams (plates cut on the corner planes, outside corner open 1-2 mm) | corner welded from outside (open corner) or inside across the gap; dihedral is not 90 deg and varies with the slope |
| W-54 | Plug / slot / lap fillet on a curved lap (saddle strap or clamp on a pipe) | hole loop is a saddle on the pipe surface; lap edges are arcs on the pipe |

---

## C. Coverage log

Which test parts already exercise each item. `x` = covered and in the harness (`test/oem-weld/cases.mjs`), `p` = partial.
**Update this table at the end of every stress cycle** (add the new part numbers, add new IDs you invented).

Parts 01-13 = `testdata/oem/` (first cycle, 2026-12-18). c2-14..24 = `testdata/oem/cycle-2026-12-19/` (cycle 2). c3-25..34 = `testdata/oem/cycle-2026-12-21/` (cycle 3). c4-35..44 = `testdata/oem/cycle-2026-12-23/` (cycle 4). c5-45..54 = `testdata/oem/cycle-2026-12-25/` (cycle 5). c6-55..64 = `testdata/oem/cycle-2026-12-27/` (cycle 6). c7-65..74 = `testdata/oem/cycle-2026-12-29/` (cycle 7). c8-75..84 = `testdata/oem/cycle-2026-12-31/` (cycle 8). c9-85..94 = `testdata/oem/cycle-2027-01-01/` (cycle 9). Demo = built-in demo model. FT = `testdata/Failure Test.STEP` replica.

### Flaws
| ID | Covered by | Status |
|---|---|---|
| F-01 | 01 (2/3 mm), 07 (mitre 2 mm), 08 (flat bars 2 mm), 13 (divider 1.5 mm), 11 (flange ID 1.5 mm), 03 (disc 0.5 mm) | x |
| F-02 | 08 (rib 0.5-3.5 mm taper), c6-63d/e (0 -> 2.4 mm), c6-60 (springback 1 -> 4.3 mm) | x |
| F-03 | c2-20 (gusset sunk 0.5 / 1 mm), c7-68 (bevelled stem sunk 0.5 mm: groove fills the bevel from the intersection line) | x |
| F-04 | c2-22 (tab 1 mm off in slot), c6-56 (knife plate turned 0.3 deg in a pipe slot: 0.5-1.5 mm) | x |
| F-05 | c2-19 (lap bowed 1.5 mm) | x |
| F-06 | c2-19 (0.3 mm dross gap) | x |
| F-07 | 09 (0.5 mm tab clearance), c2-22 (0 and 2 mm) | x |
| F-08 | 06 (1.5 mm radial gap at 30 deg) | x |
| F-09 | 01 raised gusset (3 mm), c2-21 (8 mm: clear error) | x |
| F-10 | c3-25 (R9.42 in R4.55: 2 mm crescent) | x |
| F-11 | c2-15 (R0 angle) | x |
| F-12 | c2-15 (91.5 deg leg), c6-60 (both walls of an open corner sprung 1.25 deg) | x |
| F-13 | c4-43 (flange with no relief, 1 mm bulge; flare to the bend end) | x |
| F-14 | c3-30 (walls overlap 1T at the corner) | x |
| F-15 | 13, c6-60 (open corner with a growing gap: fillet, Between 2 faces, corner groove, tacks), c7-66 (two outer edges -> corner fill, V2.7.0) | x |
| F-16 | c3-31 (oval 14 x 16.5 within 2T of the bend, plug) | x |
| F-17 | c4-43f/g (8 mm flanges on 10ga, 1.2 mm flat) | x |
| F-18 | c3-29 (open hem as the weld joint, flare) | x |
| F-19 | FT, bend-* replicas (flat face across a bend); c5-45c-e (gusset edge flat + bend radius + flat, fillet and stitch) | x |
| F-20 | c2-16 (2 deg kerf, 1in plate) | x |
| F-21 | c2-16 (R1.5 pierce nick) | x |
| F-22 | c2-17 (10-segment arc wall) | x |
| F-23 | c3-27 (HSS and pipe cut at 88.5 deg), c6-62 (mitre cut at 44 deg: 0 -> 1.25 mm wedge) | x |
| F-24 | c2-18 (coped for 4in, on 5in) | x |
| F-25 | c2-18 (cope 5 deg off) | x |
| F-26 | c4-37c (0.05 mm web under a mouse hole), c5-46 (snipe cut 0.05 mm short: tongue along the joint) | x (weld stops at the sliver, V2.4.1) |
| F-27, F-28 | c3-33 (20 x 100 slot; closed box): torch-access note | x |
| F-29 | c2-21 (10 mm on 14ga: info-line warning) | x |
| F-30 | c3-28a/b (square-corner stiffener, gussets across the joint) | x |
| F-31 | c3-28c (gussets 10 mm apart) | x |
| F-32 | c3-29a/b (0.5 mm feather edge) | x |
| F-33 | c2-21 (3/16in plate, 4.7625 legs) | x |
| F-34 | c2-20 (duplicate gusset) | x |
| F-35 | c4-41d/e (open shell, top face missing) | x |
| F-36 | c2-14 (0.3 deg off grid) | x |
| F-37 | c3-32a/b (4 m bar, 50 mm clip) | x |
| F-38 | c2-17 (bump-formed shell) | x |
| F-39 | c2-23 (1x45 edge breaks) | x |
| F-40 | c2-24 (3 mm seam flat) | x |
| F-41 | c3-32c/d (split line at mid length) | x |
| F-42 | c3-32e/f (0.4 mm nubs) | x |
| F-43 | c4-35a (hem 0.1 mm into its wall, one solid); JT's SJ35896 | x |
| F-44 | c4-35b/c (hem flush, coincident faces, straight edge); c5-45a/b (S-edge doubler as a 2nd lump of the body); c6-59 (hem with an S edge on ONE connected body); JT's SJ35896 S-edge | x |
| F-45 | c4-36c (4 closed corners, 3 mm V); JT's SJ35896, c8-81 (one-body box, parallel 0.25 mm corner-gap slots: inside corner, outside groove, tacks) | x |
| F-46 | c4-36d/e (relief hole through both bends + V, two pieces clicked); SJ35896 | x |
| F-47 | c4-37a/b/e (0.2 mm strip face 0.05 proud, 0.1 mm step) | x |
| F-48 | c4-38a-c (wire 2 / 3 mm forward of the tab edge, Flip); wire-tab.mjs | x |
| F-49 | c4-39a-c (gusset 1.5 mm into an angle across the bend), c2-20 | x |
| F-50 | c4-40a-d (base + upright + gussets fused into one solid) | x |
| F-51 | c4-41a-c (6 unsewn faces, one 0.02 mm off) | x |
| F-52 | c4-42 (base, pipe, rib as triangle faces) | x |
| F-53 | c4-43e (blind plug hole, 0.1 mm skin) | x |
| F-54 | c4-40e/f (reversed gusset solid) | x |
| F-55 | c5-48 (polygon plug holes, polyline slot, 6-segment corners; tangent run round them) | x |
| F-56 | c5-49 (all B-spline faces: fillets, Flat-face end, Between 2 faces incl. flare) | x |
| F-57 | c5-50 (0.3 deg kink + 0.04 mm segment, 0.2 deg zig-zag; Tangent edges) | x |
| F-58 | c6-57 (base + lap bar split in 2), c6-64 (angle split in 3 at the bend) | x |
| F-59 | c6-58 (mirrored gusset overlapping 5 mm: buried edges refused, V2.5.0) | x |
| F-60 | c6-55 (untrimmed HSS / pipe members: intersection loops, tacks, stitches) | x |
| F-61 | c6-61 (1.5 mm high-low single-V: cap, back weld, both edges -> one cap), c7-67 (pipe mitre 0.8 mm high: both loops -> one cap) | x |
| F-62 | c7-65 (studs 0.002 mm in / 0.003 mm off, rib 0.004 mm in: fillet, tacks, stitch) | x |
| F-63 | c7-70 (tabs 0.21 mm into slots: weld along edges + tab lines as one bead, stitch, tacks, plug refused) | x |
| F-64 | c7-71 (non-concentric outer bend: flare-bevel to the base, gusset inside) | x |
| F-65 | c8-75 (rod threaded into the plate, rod with shank, threaded weld nut: fillet, tacks, degree stitches) | x |
| F-66 | c8-76 (pipe in quarters, bar in halves: loops, tacks, degree / pitch stitches), c8-83 (saddle, both pipes in halves) | x |
| F-67 | c8-77 (bracket 152 m from the origin: fillets, tacks, Flat-face end, Between 2 faces, plug) | x |
| F-68 | c8-78 (bead prism, gusset bead 0.1 mm into both parts), c8-84 (ring bead): refused with "a weld is already modeled here", V2.8.0 | x |
| F-69 | c8-79 (plug over a base hole refused; half over a hole: bead + warning, V2.8.0) | x |
| F-70 | c9-85 (0.8 mm open seam: base loops, tacks, degree stitches, seam groove one / both edges), c9-94 (tapered 0.3 -> 1.2 mm) | x (V2.9.0: one cap, centred) |
| F-71 | c9-86 (partition under the stem root, lap plug over it), c9-93 (with a flipped top face) | x (V2.9.0: pieces merged, face dropped) |
| F-72 | c9-87 (surface gusset, midsurface clip), c9-93 (midsurface clip on a flipped top) | x (V2.9.0: thickened on load) |
| F-73 | c9-89 (stem leg face, bar cylinder), c9-93 | x (reader heals the orientation) |
| F-74 | c9-90 (text across a stem root, text on a gusset face) | x (V2.9.0: dense foreign nodes ignored) |
| F-75 | c9-91e/f (V modeled underneath: top square cap, V filled from below) | x (V2.9.0: cap widened to the opening) |

### Weld features
| ID | Covered by | Status |
|---|---|---|
| W-01 | most parts | x |
| W-02 | 01g/h, 06d | x |
| W-03 | 01b, 02d, 06b, 08a, 09b | x |
| W-04 | 01c, 01f, 02g, c6-57b (both sides, 3 + 3 opposite) | x |
| W-05 | c6-57c (staggered 40 @ 100 both sides: 3 + 2, V2.5.0) | x |
| W-06 | 02a, 04, 05, 07d, 11a, 12a | x |
| W-07 | 02e (gusset end wrap), c2-14d (all around with end returns) | x |
| W-08 | 05, 06, c2-14 (70/110 deg plate T, legs 6-10) | x |
| W-09 | 08, 09, 04, 05 | x |
| W-10 | c5-53c/d (concave, flat crown) | x |
| W-11 | 01m, 08g | x |
| W-12 | c2-19d (2 mm on 14ga lap), c2-24d (3 mm) | x |
| W-13 | 01, 08, c5-53 (3 mm gap: bridged + AWS D1.1 note), c6-63d (tapered 0 -> 2.4 mm), c7-69b (option "Add the root gap to the leg", V2.7.0) | x (max gap added over the whole weld) |
| W-14 | c3-26a/e (1/4in, 2 mm opening) | x |
| W-15 | c3-26b/c, c6-61a/c/d (single-V: groove fills the V + cap, V2.5.0) | x |
| W-16, W-17 | c5-52a-c, g (double-V caps both sides, both seam edges -> one cap), c5-52d/f (single-J cap + back weld) | x |
| W-18 | c3-26d (backing bar fillets) | x |
| W-19, W-20 | c5-52e, c6-61b (back gouge side over a high-low), c6-61e (PJP 47 deg bevel filled + cap) | x (W-20: bevel filled, no throat dimension) |
| W-21 | 03b/c, 10b/d/f | x |
| W-22 | 10e | x |
| W-23 | c4-44e/f (45 deg x 10 bevel on a T: groove fills the bevel + crown), c7-68b (groove "Reinforcing fillet" size, V2.7.0) | x |
| W-24 | 07a/c, c6-62 (mitre cut 1 deg off: loop cap, both loops -> one cap), c7-67 (pipe mitre high-low), c7-73 (HSS mitre: per-tack joint type, V2.7.0) | x |
| W-25 | 13d/e, c5-47 (plate flush corner groove + tacks, half-open corner fillet), c7-66 (open corner from two outer edges), c7-74 (lid half-open / flush) | x |
| W-26 | demo lap plate, c3-31a/b/e (incl. underside pick) | x |
| W-27 | demo slot, c3-31c | x |
| W-28 | 09e | x (fills through the tab) |
| W-29 | c8-82d (plug on a 14ga lap edge refused; spot welds themselves not modeled) | p (not supported, clear refusal) |
| W-30 | c7-65 (3/8in studs welded all round as a fillet, tacks; stud welding itself not modeled), c8-75 (threaded rods / weld nut with modeled threads), c9-94 (studs coped to a 12in shell: fillet, tacks, degree stitches) | p |
| W-31 | c3-34c/d (flush 14ga flanges) | x |
| W-32 | c7-72a/b ("Field weld" option: flag in the info line and the CSV schedule, V2.7.0) | x (no flag symbol on the model) |
| W-33 | 01e, 02c2, 04e, 05d, 08f, 12e | x |
| W-34 | c9-92 (1 m stiffeners: chain, staggered and skip-fill stitch patterns) | p (no weld sequence numbers) |
| W-35 | c6-63a-c (16 mm fillet on 1in T), c7-69a, c7-72c (pass-count note above 8 mm, V2.7.0), c8-82a/b (20 mm on a 70 / 110 deg skewed T), c9-91a-c (25 mm on a 60 / 120 deg lip) | p (single bead, no pass layering) |
| W-36 | c4-44a-d (R20 access hole, splice welded through it) | x |
| W-37 | 02 (snipe gussets), c5-45f/g (snipe clear of a bend), c5-46d | x |
| W-38 | 02e, c5-46b (both sides + squared toe as one wrap) | x |
| W-39 | c4-44c/d (splice capped both sides) | x |
| W-40 | 04, 05, 11, 12 | x |
| W-41 | c2-19e, c2-23d/e (stop 25 short) | x |
| W-42 | demo pad plate, c3-31d/e | x |
| W-43 | 01i, c2-23c (three sides, two clips) | x |
| W-44 | demo lap plate, c2-19a/d (bowed lap, 14ga lap) | x |
| W-45 | c3-34a/b (hex nut tacks, all around) | x |
| W-46 | c9-91d (weld on the free lip edge refused with the free-edge reason) | p (not supported, clear refusal) |
| W-47 | demo full.py audit, c2-21d/e (3/16, 1 @ 3 in) | x (units UI not driven by the harness) |
| W-48 | c3-34e/f/g (flush cap: groove, fillet refused, tacks) | x |
| W-49 | c4-37c (rib across a 1.5 mm base seam) | x |
| W-50 | c5-54a-c (countersunk plug, full and 50 % fill) | x |
| W-51 | c5-54d/e (notch refused as a plug, sides welded as a fillet) | x (notch fill not supported) |
| W-52 | c6-56 (knife plate in a slotted pipe) | x |
| W-53 | c8-80 (hopper corner from both outer edges / Between 2 faces / inside across the gap, tacks, bottom to the ring flange; V2.8.0) | x |
| W-54 | c9-88 (radial plug, slot, arc and side lap fillets, stitches, tacks on a curved strap) | x |

### Cycle history
| Cycle | Date | Parts | Catalog items targeted | Invented (new IDs added) |
|---|---|---|---|---|
| 1 | 2026-12-18 | testdata/oem 01-13 | (before the catalog) gaps, saddles, flare, tab-slot, open corners | - |
| 2 | 2026-12-19 | testdata/oem/cycle-2026-12-19 14-24 (11 parts, 56 cases) | F-03/04/05/06/07/09/11/12/20/21/22/24/25/29/33/34/36, W-07/08/12/41/43/44/47 (17 of 24 uncovered, rest partial) | F-38 bump-formed radius, F-39 edge break on the weld edge, F-40 rolled-seam flat spot |
| 3 | 2026-12-21 | testdata/oem/cycle-2026-12-21 25-34 (10 parts, 50 cases) | F-10/14/16/18/23/27/28/30/31/32/37, W-14/15/18/31/45 (16 uncovered), W-26/27/42/25 partial | F-41 split line on the weld face, F-42 laser micro-joint nubs, W-48 flush tube end cap corner weld |
| 4 | 2026-12-23 | testdata/oem/cycle-2026-12-23 35-44 (10 parts, 55 cases; 9 with CAD defects) | F-13/17/26/35/47/50/51/52, W-23/36/39 (11 uncovered), F-43/44/45/46/48/49 partial | F-53 blind through-cut skin, F-54 reversed solid, W-49 fillet across a seam in the mate |
| 5 | 2026-12-25 | testdata/oem/cycle-2026-12-25 45-54 (10 parts, 62 cases; 7 with CAD defects) | F-19/26/44, W-10/13/16/17/20/25/37/38 (11 uncovered/partial), F-02/F-03 harder (gap turning into interference), F-06 | F-55 DXF polyline holes, F-56 B-spline faces, F-57 near-collinear sketch lines, W-50 countersunk plug, W-51 open notch |
| 6 | 2026-12-27 | testdata/oem/cycle-2026-12-27 55-64 (10 parts, 54 cases; 8 with CAD / fit-up defects) | W-04/05/13/15/19/20/24/35, F-15/44 (10 uncovered/partial), F-02/04/12/23 harder | F-58 split-body export, F-59 copy mirrored about the wrong plane, F-60 untrimmed weldment members, F-61 high-low, W-52 knife plate in a slotted pipe |
| 7 | 2026-12-29 | testdata/oem/cycle-2026-12-29 65-74 (10 parts, 52 cases; 8 with CAD defects) | W-13/23/24/25/30/32/35 (7 uncovered/partial), F-61/F-02 harder (pipe high-low, 0 -> 3 mm gap) | F-62 translator rounding noise, F-63 tab thicker than its slot, F-64 non-concentric bend radii |
| 8 | 2026-12-31 | testdata/oem/cycle-2026-12-31 75-84 (10 parts, 56 cases; 8 with CAD defects) | W-29/30/35 (uncovered/partial), F-45/F-66 harder variants, F-62 type overlap on bead bodies | F-65 modeled threads, F-66 split cylinder faces, F-67 plant coordinates, F-68 modeled weld bodies, F-69 mirrored plug-hole pattern, W-53 hopper compound corners |
| 9 | 2027-01-01 | testdata/oem/cycle-2027-01-01 85-94 (10 parts, 64 cases; 8 with CAD defects) | W-29/30/34/35/46 (uncovered/partial; catalog nearly exhausted), F-70 harder (tapered seam) | F-70 open rolled seam, F-71 internal partition face, F-72 zero-thickness surface, F-73 flipped face, F-74 etched marking, F-75 prep on the wrong side, W-54 curved-lap plug / slot |
