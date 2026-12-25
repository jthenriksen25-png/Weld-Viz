# Stress cycle 5 (2026-12-25): mostly poorly modeled CAD (original generic designs, no customer data)
Regenerate: `pip install cadquery` then `python3 testdata/oem/cycle-2026-12-25/make_cycle.py` (or `... make_cycle.py 45 50`).
Welds: `node test/oem-weld/run.mjs 45 46 ... 54` (cases in `test/oem-weld/cases-c5.mjs`). Units mm. Catalog IDs: `docs/stress-cycle-catalog.md`.
7 of 10 parts carry CAD-modeling defects. Checked with OCC: all solids valid; intended overlap only in 51 (rib 1 mm into the base);
gaps as listed (47: 0.3 mm flush corner, 0-1.4 mm tilted corner; 52: 2 mm openings; 53: 3 mm).

| File | Defect / feature (catalog ID) | Size |
|---|---|---|
| 45_flush_s_tab_gusset_on_bend | 10ga L bracket; doubler tab flush on the wall back with an S-shaped bottom edge, written as a 2nd lump of the bracket body (F-44 curved edge); gusset following the inner bend radius, weld edge flat + R3.42 + flat (F-19); gusset sniped clear of the bend (W-37) | S amplitude 6 mm |
| 46_snipe_sliver_tongue_wrap | Gusset whose snipe was cut 0.05 mm short: 0.05 mm tongue along the base under the snipe, same B-rep edge as the rest (F-26 variant); squared toe for a wrap-around (W-38); clean sniped gusset as control | 0.05 mm |
| 47_plate_corners_gap_taper | 1/4in plate corner joints (W-25): flush corner over a 0.3 mm gap (F-06), half-open corner with the top plate tilted 0.4 deg (F-02) | 0.3 / 0-1.4 mm |
| 48_dxf_polyline_holes | Lap plate from a coarse DXF (F-55 new): R20 corners as 6 straight segments, plug holes as 24-gon and 12-gon, slot ends 8 segments | 15 / 7.5 deg facets |
| 49_nurbs_faces | Every face written as a B-spline surface (F-56 new): base, upright, gusset, 3in pipe, 20 mm bar | - |
| 50_near_collinear_edges | Weld edges drawn as nearly collinear sketch lines (F-57 new): rib bottom 99.96 + 0.04 + 100 mm with a 0.3 deg kink (0-0.52 mm taper gap); lap plate edge zig-zag of 4 lines 0.2 deg apart | 0.3 / 0.2 deg |
| 51_gap_into_interference | Rib tilted 0.57 deg: 1 mm gap at one end, 1 mm into the base at the other (F-02 + F-03 harder); gusset to the rib side | +-1 mm |
| 52_double_v_j_pjp | 1in butt joints: double-V 60 deg, 2 mm root face, 2 mm opening (W-16); single-J R8 with 10 deg bevel (W-17); PJP 45 deg bevel 12 deep (W-20) | - |
| 53_root_gap_contour | Rib 3 mm off the base: fillet in a root gap (W-13); rib for flat / concave contour (W-10) | 3 mm |
| 54_csk_plug_open_notch | Lap plate with 90 deg countersunk plug holes, Ø14 / Ø22 (W-50 new); open-ended 14 x 40 notch at the plate edge (W-51 new) | - |
