# OEM-style weld test parts (generic, original designs; no customer data)
Regenerate: `pip install cadquery` then `python3 testdata/oem/make_oem.py` (or `... make_oem.py 04 11` for some).
Import check with the app's STEP reader: `node test/oem-import.mjs`. Preview: `preview.png`. Units mm.

| File | What to weld |
|---|---|
| 01_channel_gusset_gaps | 7ga press-brake channel on base; gussets with 2 mm / 3 mm gaps to channel and one 3 mm off the base (filler welds) |
| 02_pipe_column_gussets | 4" pipe column to 3/4" base (circular fillet); 4 snipe gussets coped to the pipe (weld on a curved face) |
| 03_pipe_on_plate_flare | 3" pipe lying on plate (flare-bevel along a tangent line); end disc recessed 5 mm inside the pipe, 0.5 mm gap |
| 04_saddle_tees | 2", 1-1/2" (25 mm off-center) and 1" (flush with header side) branches saddled on a 4" header |
| 05_lateral_45 | 2" lateral at 45 deg into a 3" header (saddle with changing joint angle) |
| 06_pipe_through_plate_30deg | 2-1/2" pipe through a laser hole at 30 deg, 1.5 mm radial gap: elliptical weld both sides |
| 07_hss_miter_gap_brace | 2x2x3/16 HSS mitred corner with 2 mm root gap; diagonal brace coped onto both tubes |
| 08_rolled_shell_ribs | R400 rolled shell; ribs with arc weld edge (one with 0.5-3.5 mm tapered gap); intercostal flat bars 2 mm off the ribs |
| 09_scurve_wall_tab_slot | 10ga rolled S-curve wall on base (curved fillet); plate with 3 tabs through slots (0.5 mm clearance) |
| 10_flare_bevel_joints | 10ga V-angle (bend radius on plate), formed channel (flare-bevel on outer radius), two round bars (flare-V) |
| 11_pipe_lugs_flange | 6" pipe: lifting lugs coped across and along the axis; slip-on flange with 1.5 mm ID gap, pipe 6 mm proud |
| 12_tube_to_pipe_cluster | 2x2 HSS coped to a 3" pipe; 1" round-bar brace coped to the pipe and to the tube top |
| 13_formed_tray_open_corners | 10ga tray with open relieved corners to close by welding; divider with 1.5 mm end gaps |
