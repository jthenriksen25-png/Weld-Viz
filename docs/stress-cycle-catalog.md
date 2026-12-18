# Stress-cycle catalog: real design flaws and real weld-shop features

Purpose: each **stress cycle** (model ~10 new OEM-style test parts, weld them in the app, log and fix issues) must try things the
app has not seen yet. This file is the menu: (A) flaws that show up in real customer CAD, (B) weld features and symbols that show
up on real shop drawings, (C) a coverage log of what the existing test parts already exercise. Rules for using it are in
CLAUDE.md ("Stress cycles").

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
| W-32 | Field weld (flag): weld done on site, often shown differently | **flag not modeled** |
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

---

## C. Coverage log

Which test parts already exercise each item. `x` = covered and in the harness (`test/oem-weld/cases.mjs`), `p` = partial.
**Update this table at the end of every stress cycle** (add the new part numbers, add new IDs you invented).

Parts 01-13 = `testdata/oem/` (first cycle, 2026-12-18). Demo = built-in demo model. FT = `testdata/Failure Test.STEP` replica.

### Flaws
| ID | Covered by | Status |
|---|---|---|
| F-01 | 01 (2/3 mm), 07 (mitre 2 mm), 08 (flat bars 2 mm), 13 (divider 1.5 mm), 11 (flange ID 1.5 mm), 03 (disc 0.5 mm) | x |
| F-02 | 08 (rib 0.5-3.5 mm taper) | x |
| F-03 | - | uncovered |
| F-04 | - | uncovered |
| F-05 | - | uncovered |
| F-06 | - | uncovered |
| F-07 | 09 (0.5 mm tab clearance) | p |
| F-08 | 06 (1.5 mm radial gap at 30 deg) | x |
| F-09 | 01 raised gusset (3 mm only) | p |
| F-10 | - | uncovered |
| F-11 | - | uncovered |
| F-12 | - | uncovered |
| F-13 | - | uncovered |
| F-14 | - | uncovered |
| F-15 | 13 | x (still failing, 13d/13e) |
| F-16 | - | uncovered |
| F-17 | - | uncovered |
| F-18 | - | uncovered |
| F-19 | FT, bend-* replicas (flat face across a bend) | p |
| F-20 .. F-26 | - | uncovered |
| F-27 .. F-37 | - | uncovered |

### Weld features
| ID | Covered by | Status |
|---|---|---|
| W-01 | most parts | x |
| W-02 | 01g/h, 06d | x |
| W-03 | 01b, 02d, 06b, 08a, 09b | x |
| W-04 | 01c, 01f, 02g | p (each side spaced on its own, alignment not checked) |
| W-05 | - | uncovered (feature missing) |
| W-06 | 02a, 04, 05, 07d, 11a, 12a | x |
| W-07 | 02e (gusset end wrap) | p |
| W-08 | 05 (45 lateral), 06 (30 deg pipe) | p (no skewed plate T) |
| W-09 | 08, 09, 04, 05 | x |
| W-10 | - | uncovered |
| W-11 | 01m, 08g | x |
| W-12 | - | uncovered |
| W-13 | 01, 08 (gap bridged, size not increased) | p |
| W-14 | - | uncovered |
| W-15 .. W-20 | - | uncovered (no groove prep modeled anywhere) |
| W-21 | 03b/c, 10b/d/f | x |
| W-22 | 10e | x |
| W-23 | - | uncovered |
| W-24 | 07a/c | x (cap ends still open) |
| W-25 | 13d/e | p (failing) |
| W-26 | demo lap plate | p (not in OEM set) |
| W-27 | demo slot | p |
| W-28 | 09e | x (fills through the tab) |
| W-29, W-30 | - | uncovered (not supported) |
| W-31 | - | uncovered |
| W-32 | - | uncovered |
| W-33 | 01e, 02c2, 04e, 05d, 08f, 12e | x |
| W-34 | - | uncovered |
| W-35 | - | uncovered |
| W-36 | - | uncovered |
| W-37 | 02 (snipe gussets) | p |
| W-38 | 02e | p |
| W-39 | - | uncovered |
| W-40 | 04, 05, 11, 12 | x |
| W-41 | - | uncovered |
| W-42 | demo pad plate | p |
| W-43 | 01i (corner clip) | p |
| W-44 | demo lap plate | p |
| W-45 | - | uncovered |
| W-46 | - | uncovered |
| W-47 | demo full.py audit (fractional inches) | p |

### Cycle history
| Cycle | Date | Parts | Catalog items targeted | Invented (new IDs added) |
|---|---|---|---|---|
| 1 | 2026-12-18 | testdata/oem 01-13 | (before the catalog) gaps, saddles, flare, tab-slot, open corners | - |
