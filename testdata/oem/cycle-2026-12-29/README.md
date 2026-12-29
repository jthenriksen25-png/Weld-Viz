# Stress cycle 7 (2026-12-29): mostly poorly modeled CAD (original generic designs, no customer data)
Regenerate: `pip install cadquery` then `python3 testdata/oem/cycle-2026-12-29/make_cycle.py` (or `... make_cycle.py 65 70`).
Welds: `node test/oem-weld/run.mjs 65 66 ... 74` (cases in `test/oem-weld/cases-c7.mjs`). Units mm. Catalog IDs: `docs/stress-cycle-catalog.md`.
8 of 10 parts carry CAD-modeling defects (73 and 74 are clean weld-technique parts). Checked with OCC: all solids valid; intended
overlaps only in 65 (0.002 / 0.004 mm), 68 (stem 0.5 mm into the base) and 70 (tabs 0.21 mm into the slot walls each side).

| File | Defect / feature (catalog ID) | Size |
|---|---|---|
| 65_studs_micro_interference | 3/8in threaded studs on a plate (W-30) placed with translator rounding noise (F-62 new): stud A 0.002 mm into the plate, stud B 0.003 mm above it, stud C exact; rib 0.004 mm into the plate | 2-4 µm |
| 66_open_corner_sprung_split | Open relieved corner of two 10ga walls (W-25, 13d type: weld picked by its two outer edges); wall B sprung 1 deg, wall A exported as two solids (F-58) | opening 1.5 -> 3.6 mm |
| 67_pipe_mitre_high_low | 2in sch40 pipe mitre elbow (W-24), pipe B 0.8 mm high (high-low on pipe, F-61 harder), elbow 0.3 deg off grid (F-36) | 0.8 mm |
| 68_bevel_t_sunk_stem | 1/2in stem, 45 deg bevel, 3 mm root face on 3/4in base: CJP + reinforcing fillet (W-23); stem modeled 0.5 mm into the base (F-03), so root and back toe are intersection lines | 0.5 mm |
| 69_tapered_gap_large_fillet | 3/4in stem on 1in base, root gap 0 -> 3 mm (W-13: leg increased by the gap), 12 mm multi-pass fillet (W-35), stem bottom as two near-collinear lines (F-57) | gap 0 -> 3 mm |
| 70_tab_thicker_than_slot | 10ga bracket with two tabs through slots cut for 3.0 mm stock (F-63 new): tabs 0.21 mm into the slot walls each side, tab ends flush with the base bottom | 0.21 mm |
| 71_angle_nonconcentric_bend | 7ga angle drawn as an extrusion with non-concentric bend radii (F-64 new): inner R4.55, outer R10.1 about a centre 1 mm off; flare-bevel to the base, gusset inside | 0.9 mm thin at mid-arc |
| 72_lifting_lug_field_weld | 3/4in lifting lug, field weld (W-32), 10-12 mm multi-pass fillets (W-35); DXF profile (R75 as 16 segments, 24-gon hole, F-55), bottom drawn in two pieces, right half 0.1 mm high (F-47) | 0.1 mm step |
| 73_hss_mitre_tacks | 3in HSS mitre, exact 45 deg (W-24): groove all round, tacks round the mitre (62b type) | - |
| 74_lid_corner_half_open_flush | Lid on a 10ga wall: half-open outside corner (left), flush outside corner (right), inside fillet under both (W-25) | - |
