# Stress cycle 2 (2026-12-19): generic OEM-style weld test parts (original designs, no customer data)
Regenerate: `pip install cadquery` then `python3 testdata/oem/cycle-2026-12-19/make_cycle.py` (or `... make_cycle.py 18 24`).
Import check: `node test/oem-import.mjs`. Welds: `node test/oem-weld/run.mjs 14 15 ... 24` (cases in `test/oem-weld/cases-c2.mjs`).
Preview: `preview.png`. Units mm. Catalog IDs: `docs/stress-cycle-catalog.md`.

| File | Flaw / feature (catalog ID) | Size of the flaw |
|---|---|---|
| 14_skewed_tee_off_grid | Web leaning 20 deg on a base (70 / 110 deg skewed T, W-08), end returns (W-07); whole assembly rotated 0.3 deg about an odd axis (F-36) | 0.3 deg |
| 15_springback_bracket_sharp_bend | 7ga formed angle sprung to 91.5 deg, square gusset in the corner (F-12); 7ga angle modeled with a sharp R0 bend (F-11) | gap ~0.5-2.5 mm up the leg |
| 16_kerf_taper_and_pierce_nick | 1in plasma plate standing on a cut edge with 2 deg kerf taper (F-20); cleat with an R1.5 laser pierce nick in its weld edge (F-21) | 0 / 0.9 mm across the thickness |
| 17_bump_formed_shell_faceted_wall | R300 shell bump-formed in 12 hits of 10 deg (F-38, new) with a true-arc rib; wall whose plan arc is 10 DXF line segments (F-22) | rib gap 0-1.2 mm |
| 18_wrong_cope_and_skewed_cope | 2in branch coped for a 4in header but on a 5in header (F-24); 1-1/2in branch with a correct cope set 5 deg off (F-25) | crown gap 1.8 mm; 0-~2 mm |
| 19_bowed_lap_dross_gap_sheet_lap | Lap plate bowed 1.5 mm over 300 (F-05); flat bar on a 0.3 mm dross line (F-06); 14ga sheet lap, seal weld (W-44, W-12); stop short (W-41) | 1.5 / 0.3 mm |
| 20_interference_and_duplicate_body | Gusset sunk 0.5 mm into the base and 1 mm into the upright (F-03); gusset exported twice, coincident (F-34) | 0.5 / 1 mm overlap |
| 21_floating_thin_mixed_units | Clip floating 8 mm above the base (F-09); 14ga angle with a 10 mm fillet (F-29); 3/16in plate with 3/16 and 1-@-3 in welds in a mm model (F-33, W-47) | 8 mm; leg 5x the sheet |
| 22_tab_offset_and_tight_slot | Tab shifted 1 mm in an oversize slot (F-04); line-to-line slot, zero clearance (F-07) | 0 / 2 mm; 0 mm |
| 23_edge_break_stiffener_three_sides | Stiffener with 20 mm corner clips welded to base, web and shelf (W-43); every edge broken 1x45 (F-39, new); web/shelf welds stop 25 short (W-41) | 1 mm chamfer |
| 24_rolled_shell_flat_spot_ring | Rolled shell with a 3 mm unformed flat at the long seam (F-40, new) through a slip-on ring with 0.5 radial clearance; seal weld shell to base (W-12) | 0.5-3.5 mm |
