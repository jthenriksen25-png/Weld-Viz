# Stress cycle 6 (2026-12-27): mostly poorly modeled CAD (original generic designs, no customer data)
Regenerate: `pip install cadquery` then `python3 testdata/oem/cycle-2026-12-27/make_cycle.py` (or `... make_cycle.py 55 60`).
Welds: `node test/oem-weld/run.mjs 55 56 ... 64` (cases in `test/oem-weld/cases-c6.mjs`). Units mm. Catalog IDs: `docs/stress-cycle-catalog.md`.
8 of 10 parts carry CAD-modeling or fit-up defects. Checked with OCC: all solids valid; intended overlaps only in 55 (untrimmed members)
and 58 (mirrored gusset, 5 mm); gaps as listed (56: 0.48-1.52 mm, 60: 1-4.3 mm, 61: 2 mm opening, 62: 0-1.25 mm wedge, 63: 0-2.4 mm).

| File | Defect / feature (catalog ID) | Size |
|---|---|---|
| 55_untrimmed_frame_members | Weldment members left untrimmed (F-60 new): 1-1/4in HSS runs 37 mm into the side of a 2in HSS, 1in pipe post 20 mm down into its top; welds exist only as body/body intersection loops | 37 / 20 mm |
| 56_knife_plate_slotted_pipe | Knife plate in a slotted 4in pipe (W-52 new); slot overcut 20 mm past the plate, plate turned 0.3 deg in the slot (F-04 harder) | gaps 0.48-1.52 mm |
| 57_split_body_base | Base plate and lap bar each exported as two solids split at x=0 (F-58 new); rib across the split, chain (W-04) and staggered (W-05) intermittent | - |
| 58_mirrored_gusset_overlap | Gusset copy mirrored about its face instead of its mid-plane (F-59 new): two 10 mm gussets overlap by 5 mm | 5 mm |
| 59_hem_s_edge_one_body | 14ga bracket, 180 deg hem folded flush down the wall back, ONE connected solid with coincident faces, S-shaped hem edge (F-44 on a connected body, F-43) | S amplitude 8 mm |
| 60_sprung_open_corner | Open box corner, both walls sprung back 1.25 deg (F-12 + F-15 harder) | gap 1 -> 4.3 mm |
| 61_single_v_high_low_pjp | 1/2in single-V 60 deg, 1.5 root face, 2 mm opening, plates 1.5 mm high-low (F-61 new); back gouge side (W-19); PJP bevel 8 deep cut at 47 deg (W-20) | 1.5 mm hi-lo |
| 62_hss_mitre_off_angle | 2in HSS mitre, one tube cut at 44 instead of 45 deg (W-24, F-23 harder) | wedge 0 -> 1.25 mm |
| 63_large_fillet_tapered_gap | 1in T with a 16 mm multi-pass fillet (W-35), offsets / fixed length (W-11, W-41); stem tilted 0.7 deg (W-13 + F-02) | gap 0 -> 2.4 mm |
| 64_split_bend_gusset | 10ga angle exported as three solids split at the bend tangent lines (F-58 on a formed part); gusset across the bend (F-19) | - |
