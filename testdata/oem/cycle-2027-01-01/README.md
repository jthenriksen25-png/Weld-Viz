# Stress cycle 9 (2027-01-01): mostly poorly modeled CAD (original generic designs, no customer data)
Regenerate: `pip install cadquery` then `python3 testdata/oem/cycle-2027-01-01/make_cycle.py` (or `... make_cycle.py 85 90`).
Welds: `node test/oem-weld/run.mjs 85 86 ... 94` (cases in `test/oem-weld/cases-c9.mjs`). Units mm. Catalog IDs: `docs/stress-cycle-catalog.md`.
8 of 10 parts carry CAD-modeling defects (88 and 92 are weld-technique parts). Checked with OCC: all solids valid, no overlaps between parts.
86 and 93 store the base as ONE solid with an internal face (OCC's reader splits it into 2 pieces on re-import, like occt-import-js).

| File | Defect / feature (catalog ID) | Size |
|---|---|---|
| 85_rolled_shell_open_seam | 10in x 1/4in rolled shell with its longitudinal seam left open (F-70 new) on a 1/2in base | 0.8 mm slot |
| 86_internal_partition_face | 1/2in base = one solid with an internal partition face at x=-20 (F-71 new) under a stem root and a lap plug hole; gusset | - |
| 87_zero_thickness_surfaces | Gusset as a single surface face and a 3 mm angle clip as two midsurface faces (F-72 new) on a base / against an upright | 0 thickness, 1.5 mm midsurface offset |
| 88_curved_strap_plug_slot | 1/4in curved saddle strap lapped on a standing 6in pipe: radial 16 mm plug hole, 16 x 40 slot, lap fillets (W-54 new) | - |
| 89_flipped_face | T whose stem has its weld-side face reversed, round bar with its cylinder face reversed (F-73 new) | - |
| 90_etched_part_marking | Part number "WV-9042" etched into the base across the stem root, "G2" on the gusset face (F-74 new) | 0.2 mm deep, 10 / 8 mm text |
| 91_bucket_lip_wrong_side_bevel | 1-1/2in lip leaning 30 deg on a 1in floor (25 mm fillets, W-35 harder), hard-facing the free edge (W-46), 1in butt with the V cut from the underside (F-75 new) | 60 deg V, 3 mm land |
| 92_long_stiffeners_skip | 1 m 7ga panel with two 1/4 x 2in flat bars: chain / staggered / skip-fill intermittent (W-34) | - |
| 93_partition_flipped_midsurface | Base with an internal face at x=0 AND the top face of one half flipped (F-71 + F-73), stem across, midsurface clip (F-72) | 1.5 mm midsurface offset |
| 94_studs_on_open_seam_shell | Three 3/8in studs coped to a 12in shell (W-30 harder) whose seam is open and tapered (F-70 harder) | 0.3 -> 1.2 mm |
