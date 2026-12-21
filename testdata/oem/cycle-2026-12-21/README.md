# Stress cycle 3 (2026-12-21): generic OEM-style weld test parts (original designs, no customer data)
Regenerate: `pip install cadquery` then `python3 testdata/oem/cycle-2026-12-21/make_cycle.py` (or `... make_cycle.py 25 30`).
Welds: `node test/oem-weld/run.mjs 25 26 ... 34` (cases in `test/oem-weld/cases-c3.mjs`). Units mm. Catalog IDs: `docs/stress-cycle-catalog.md`.
Checked with OCC: no unintended overlaps; intended overlap only in 30 (3.42 x 3.42 x 100 corner block). Gaps as listed.

| File | Flaw / feature (catalog ID) | Size of the flaw |
|---|---|---|
| 25_nested_channels_mismatched_radii | 10ga channel (R6 inside, R9.42 outside) nested in a 7ga channel formed 1T (R4.55 inside) (F-10); lap fillets at the flange tips, weld across the channel end | crescent gap up to 2.0 mm at each bend |
| 26_groove_butt_square_v_backing | 1/4in square-groove butt, 2 mm root opening (W-14); 1/2in single-V 60 deg, 1.6 root face, 3 mm opening (W-15) on a 1in x 1/4in backing bar (W-18) | V opening 15.8 mm at the top |
| 27_sawcut_out_of_square | 3x3x1/4 HSS and 2in pipe saw-cut at 88.5 deg instead of 90, standing on a plate (F-23) | gap 0-2.0 / 0-1.6 mm |
| 28_weld_crossing_close_gussets | Square-corner stiffener sitting across the web-to-base joint, no snipe (F-30); two gussets 10 mm apart (F-31) | 6 mm fillet toes overlap |
| 29_knife_edge_and_hem | Wear plate tapered to a 0.5 mm feather edge, welded along it (F-32); 14ga sheet with an open hem whose fold is the weld joint (F-18) | 0.5 mm edge; hem R1 / R2.9 |
| 30_overlapping_corner_walls | Two 10ga walls run long and overlap 1T at the corner (missing corner relief, F-14); inside corner is an edge of neither part | 3.42 mm overlap |
| 31_plug_slot_oval_doubler | 7ga angle with a round plug hole, a slot (W-26, W-27) and a hole within 2T of the bend stretched to an oval (F-16); 1/4in doubler with 2 plugs, all-around (W-42) | oval 14 x 16.5 |
| 32_long_bar_split_line_nubs | 4 m flat bar with a 50 mm clip tacked at one end (F-37); plate with a paint-mask split line on its weld face (F-41, new); plate sitting on two 2 mm laser micro-joint nubs (F-42, new) | split at mid length; nubs 0.4 mm proud |
| 33_torch_access_slot_closed_box | Fillet at the root of a 20 mm wide, 100 mm deep slot (F-27); inside corner of a closed box (F-28) | 20 mm slot |
| 34_nut_edge_flange_tube_cap | Hex nut tacked to a plate (W-45); 14ga flanges back to back with a flush edge weld (W-31); 2x2 tube with a flush end cap cut to the tube corner radius, outside corner weld (W-48, new) | - |
