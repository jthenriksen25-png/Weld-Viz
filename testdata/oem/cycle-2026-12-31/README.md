# Stress cycle 8 (2026-12-31): mostly poorly modeled CAD (original generic designs, no customer data)
Regenerate: `pip install cadquery` then `python3 testdata/oem/cycle-2026-12-31/make_cycle.py` (or `... make_cycle.py 75 80`).
Welds: `node test/oem-weld/run.mjs 75 76 ... 84` (cases in `test/oem-weld/cases-c8.mjs`). Units mm. Catalog IDs: `docs/stress-cycle-catalog.md`.
8 of 10 parts carry CAD-modeling defects (80 and 82 are weld-technique parts). Checked with OCC: all solids valid; intended overlaps only
in 78 (gusset bead body 0.1 mm into the base and gusset), 83 (branch cope 0.005 mm into the header) and 84 (ring bead 0.1 mm into both parts).

| File | Defect / feature (catalog ID) | Size |
|---|---|---|
| 75_modeled_thread_rod_nut | Vendor-download M16 threaded rods / weld nut with MODELED helical threads (F-65 new): rod A threaded down into the plate (thread notch in its bottom loop, 40+ faces), rod B with a 3 mm shank, hex weld nut with a modeled internal thread; W-30 harder | 1.2 mm thread depth |
| 76_split_cylinder_faces | 3in sch40 pipe and 1-1/4in bar on a flange with every cylinder face split in quarters / halves by seam edges (F-66 new); base loops arrive as 4 / 2 arcs | - |
| 77_plant_coordinates_bracket | Bracket exported in plant coordinates (F-67 new): x 152400, y 60960, z 3048 mm from the origin; base, upright, snipe gusset, lap plate with an 18 mm plug hole | 152 m offset |
| 78_modeled_weld_bodies | T with the weld already MODELED as solid bead bodies (F-68 new): 8 mm prism along the +y root; 6 mm bead body on one gusset foot, 0.1 mm into both parts | 0.1 mm |
| 79_plug_over_mirrored_holes | Lap with three 20 mm plug holes over a base drilled for the wrong-hand part (F-69 new): one hole right over a base hole, one half over (12 mm off), one over solid base | 12 mm offset |
| 80_hopper_compound_corners | 600 -> 200 square hopper, 400 high, 1/4in plates with compound-angle corner seams left 1.5 mm open on the 45 deg planes (W-53 new), on a 1/2in ring flange | 1.5 mm |
| 81_box_corner_gap_0.25 | 10ga box as ONE body with butt corners left 0.25 mm open (F-45 harder: parallel corner-gap slot of a closed-corner feature instead of a V), on a floor plate | 0.25 mm |
| 82_skewed_multipass_spot_lap | 2in stem leaning 20 deg on a 2in base: 20 mm multi-pass fillets on the acute and obtuse side (W-35 harder); 14ga lap for a spot weld (W-29, not supported) | - |
| 83_saddle_split_halves | 2in sch40 branch set on a 4in header, both pipes' faces split in halves (F-66 harder), branch seam at the saddle low points | 0.005 mm cope overlap |
| 84_modeled_ring_bead | Pipe stubs on a plate, stub A carries a modeled 6 mm ring bead body 0.1 mm into the pipe and the plate (F-68 harder); stub B plain | 0.1 mm |
