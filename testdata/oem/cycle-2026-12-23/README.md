# Stress cycle 4 (2026-12-23): poorly modeled CAD (original generic designs, no customer data)
Regenerate: `pip install cadquery` then `python3 testdata/oem/cycle-2026-12-23/make_cycle.py` (or `... make_cycle.py 35 40`).
Welds: `node test/oem-weld/run.mjs 35 36 ... 44` (cases in `test/oem-weld/cases-c4.mjs`). Units mm. Catalog IDs: `docs/stress-cycle-catalog.md`.
9 of 10 parts carry CAD-modeling defects, built the way sloppy exports arrive (raw OCC: no boolean repair, no sewing). Checked with OCC:
solids valid where intended; intended overlaps only in 35 (hem 0.1 mm into its wall) and 39 (gusset 1.5 mm into the angle).

| File | Defect / feature (catalog ID) | Size |
|---|---|---|
| 35_doubled_tabs_one_body | 10ga wall bracket with two hems folded back onto the wall, each one self-overlapping profile in ONE solid: hem A runs into the wall (F-43), hem B lies flush, coincident faces (F-44); no edge where the hem bottom meets the wall | overlap 0.1 mm / 0 |
| 36_origami_tray_closed_corners | 12ga tray, one body, all 4 corners closed by "bending" (F-45): walls touch at the inside corner, V seam outside; 12 mm relief hole at each corner through both bends and the V (F-46); 10ga divider | V 3 mm wide |
| 37_sliver_faces_web_seam | Rib with a 0.2 mm strip face 0.05 mm proud along its root and a 0.1 mm step where two cuts meet (F-47); rib whose mouse hole sits 0.05 mm above the base, leaving a web (F-26); base made of 2 plates with a 1.5 mm butt seam the rib crosses (W-49, new) | 0.05 / 0.1 / 1.5 mm |
| 38_wire_under_tab_edges | 10 mm wire on a 1/4in plate, two 4 mm bent tabs resting on it at the tab edge, wire centre 2 / 3 mm forward of the edge (F-48) | - |
| 39_gusset_into_bend | Gusset pushed 1.5 mm into a 7ga angle across its R4.55 bend; weld lines exist only as body/body intersections (F-49) | 1.5 mm |
| 40_fused_weldment_reversed_gusset | Base + upright + 2 sniped gussets fused into ONE solid (F-50); separate gusset exported inside-out (reversed solid, F-54 new) | - |
| 41_leaky_and_open_shell | Upright as 6 unsewn faces (every edge doubled), one face 0.02 mm off (F-51); upright as an open shell, top face missing (F-35) | 0.02 mm |
| 42_mesh_converted | Base, 2in pipe boss, rib as STL-to-STEP bodies: every triangle a face (F-52) | pipe 48 facets |
| 43_no_relief_blind_hole_short_flange | 10ga angle whose flange stops with no bend relief, 1 mm bulge (F-13); plug holes in its leg, one a blind cut with a 0.1 mm skin (F-53 new); 10ga channel with 8 mm flanges, 1.2 mm flat past the bend (F-17) | - |
| 44_beam_splice_access_hole_pjp | Built-up beam: flange butt splice (3 mm opening) welded both sides (W-39) under a R20 weld access hole in the web (W-36); 3/4in stem with a 45 deg x 10 bevel on a plate, groove + fillet reinforcement (W-23) | - |
