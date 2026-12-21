"""Stress cycle 3 (2026-12-21): generic OEM-style weldment test parts (original designs, no customer data).
Run: python3 testdata/oem/cycle-2026-12-21/make_cycle.py [25 26 ...]  (CadQuery 2.8). Units mm.
Uses the helpers in ../make_oem.py. Each part models a real-world flaw or shop weld feature at a realistic size (README.md)."""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
import make_oem as M
from make_oem import cq, box, pipe, rod, along, plate, bent, hss
M.OUT = HERE
save = M.save

# 25 nested formed channels with mismatched bend radii (F-10): 10ga inner channel R6 inside (R9.42 outside) in a
#    7ga outer channel formed 1T (R4.55 inside) -> crescent gap up to 2.0 mm at both bends. Lap fillet at the outer flange tips.
def p25():
    inner = bent([(-48.29,60),(-48.29,1.71),(48.29,1.71),(48.29,60)], 3.42, 6.0, 400, "YZ")
    outer = bent([(-52.275,45),(-52.275,-2.275),(52.275,-2.275),(52.275,45)], 4.55, 4.55, 300, "YZ")
    save("25_nested_channels_mismatched_radii", [("Channel_inner_10ga_R2", inner), ("Channel_outer_7ga_R10", outer)])

# 26 groove butt joints (W-14, W-15, W-18): 1/4in plates square groove, 2 mm root opening; 1/2in plates single-V
#    60 deg included, 1.6 root face, 3 mm root opening, on a 1in x 1/4in backing bar
def p26():
    sqA = box(-150,-1,60,260,0,6.35); sqB = box(1,150,60,260,0,6.35)
    rA = [(-150,0),(-1.5,0),(-1.5,1.6),(-1.5-11.1*math.tan(math.radians(30)),12.7),(-150,12.7)]
    vA = plate("XZ", rA, 200, (0,-60,0)); vB = plate("XZ", [(-x,z) for x,z in rA], 200, (0,-60,0))
    bar = box(-12.7,12.7,-160,40,-6.35,0)
    save("26_groove_butt_square_v_backing", [("Plate_sq_A", sqA), ("Plate_sq_B", sqB), ("Plate_V_A", vA), ("Plate_V_B", vB), ("Backing_bar", bar)])

# 27 saw-cut ends out of square (F-23): 3x3x1/4 HSS and 2in pipe standing on a plate, cut at 88.5 deg instead of 90
#    -> gap 0 on one side, 2.0 / 1.6 mm on the other
def p27():
    base = box(-200,200,-100,100,0,12.7)
    def cut(s, xlow):
        hs = box(-600,600,-600,600,0,1200).rotate((xlow,0,0),(xlow,1,0),-1.5).translate((0,0,12.7))
        return s.intersect(hs)
    tube = cut(hss(76.2,6.35,300).translate((-70,0,0)), -108.1)
    p = cut(pipe(60.3,3.91,300).translate((80,0,0)), 80-30.15)
    save("27_sawcut_out_of_square", [("Base", base), ("HSS_3x3_cut88.5", tube), ("Pipe_2in_cut88.5", p)])

# 28 weld crossing (F-30): square-corner stiffener sitting in the web-to-base corner (no snipe), and two gussets
#    only 10 mm apart (F-31, toes of 6 mm fillets overlap)
def p28():
    base = box(-200,200,-125,125,0,12.7); web = box(-190,190,-6.35,6.35,12.7,162.7)
    st = plate("YZ", [(6.35,12.7),(86.35,12.7),(86.35,112.7),(6.35,112.7)], 9.5, (-80,0,0))
    def gus(x): return plate("YZ", [(-6.35,12.7),(-86.35,12.7),(-6.35,92.7)], 9.5, (x,0,0))
    save("28_weld_crossing_close_gussets", [("Base", base), ("Web", web), ("Stiffener_square_corner", st), ("Gusset_A", gus(80)), ("Gusset_B_10mm_away", gus(99.5))])

# 29 knife edge (F-32): wear plate tapered to a 0.5 mm feather edge, welded along it; open hem (F-18) on a 14ga
#    sheet lapped on the base, the hem fold is the weld joint (flare)
def p29():
    base = box(-150,150,-100,200,0,6.35)
    wedge = plate("YZ", [(-90,6.35),(-20,6.35),(-20,19.05),(-40,19.05),(-90,6.85)], 200)
    fold = cq.Workplane("XZ").center(0,9.25).circle(2.9).circle(1.0).extrude(80,both=True).intersect(box(-5,0,-90,90,0,20))
    hem = fold.union(box(0,150,-80,80,6.35,8.25)).union(box(0,150,-80,80,10.25,12.15)).translate((-100,100,0))
    save("29_knife_edge_and_hem", [("Base", base), ("Wear_plate_feather0.5", wedge), ("Sheet_14ga_open_hem", hem)])

# 30 missing corner relief (F-14): two 10ga walls run long and overlap 1T at the box corner; inside corner seam is
#    an edge of neither part (only Between 2 faces finds it)
def p30():
    base = box(-150,150,-150,150,0,12.7)
    A = box(-100,100,-100,-96.58,12.7,112.7); B = box(-100,-96.58,-100,100,12.7,112.7)
    save("30_overlapping_corner_walls", [("Base", base), ("Wall_A", A), ("Wall_B_overlaps_A", B)])

# 31 plug / slot welds in a formed 7ga angle (W-26, W-27): round hole, hole within 2T of the bend stretched to an oval
#    (F-16), slot; 1/4in doubler with two plug holes welded all around (W-42)
def p31():
    base = box(-200,320,-150,150,0,12.7)
    ang = bent([(-60,14.975),(37.725,14.975),(37.725,90)], 4.55, 4.55, 200, "YZ")
    cutter = lambda w: w.extrude(30).translate((0,0,5))
    ang = ang.cut(cutter(cq.Workplane("XY").center(-60,-20).circle(7)))
    ang = ang.cut(cutter(cq.Workplane("XY").center(0,21).ellipse(7,8.25)))
    ang = ang.cut(cutter(cq.Workplane("XY").center(60,-20).slot2D(40,14)))
    dbl = box(120,300,-60,60,12.7,19.05)
    for x in (180,240): dbl = dbl.cut(cq.Workplane("XY").center(x,0).circle(9).extrude(30).translate((0,0,5)))
    save("31_plug_slot_oval_doubler", [("Base", base), ("Angle_7ga_holes", ang), ("Doubler_plugs", dbl)])

# 32 4 m flat bar with a tiny clip tack (F-37); plate whose side face has a paint-mask split line at mid length, so its
#    weld edge is two B-rep edges (F-41, new); plate sitting on two laser micro-joint nubs 0.4 mm proud (F-42, new)
def p32():
    bar = box(-2000,2000,-50,50,0,12.7)
    clip = box(1900,1950,-20,-14,12.7,62.7)
    split = box(-300,0,20,29.5,12.7,112.7).union(box(0,300,20,29.5,12.7,112.7), clean=False)
    nub = box(-700,-400,-4.75,4.75,13.1,113.1)
    for x in (-610,-490): nub = nub.union(box(x-1,x+1,-4.75,4.75,12.7,13.1))
    save("32_long_bar_split_line_nubs", [("FlatBar_4m", bar), ("Clip_small", clip), ("Plate_split_line", split), ("Plate_microjoint_nubs", nub)])

# 33 torch access (F-27): fillet at the root of a 20 mm wide, 100 mm deep slot between two plates; blind weld (F-28):
#    inside corner of a closed box (lid on)
def p33():
    base = box(-200,200,-150,150,0,12.7)
    p1 = box(-150,150,-30,-20.5,12.7,112.7); p2 = box(-150,150,-0.5,9,12.7,112.7)
    bx = box(-50,50,40,140,12.7,92.7).cut(box(-43.65,43.65,46.35,133.65,11,86.35))
    save("33_torch_access_slot_closed_box", [("Base", base), ("Plate_slot_1", p1), ("Plate_slot_2", p2), ("Box_closed", bx)])

# 34 hex nut tacked to a plate (W-45); 14ga flanges back to back, flush edge (flange) weld on top (W-31); 2x2 tube with a
#    flush end cap cut to the tube's corner radius, outside corner weld all around (W-48, new)
def p34():
    base = box(-150,150,-100,100,0,12.7)
    nut = cq.Workplane("XY").polygon(6, 18/math.cos(math.radians(30))).extrude(10).cut(rod(12,30).translate((0,0,-5))).translate((-120,-60,12.7))
    A = bent([(-40,13.65),(-0.95,13.65),(-0.95,80)], 1.9, 1.9, 150, "YZ")
    B = bent([(40,13.65),(0.95,13.65),(0.95,80)], 1.9, 1.9, 150, "YZ")
    tube = hss(50.8,4.76,100).translate((110,-60,12.7))
    cap = cq.Workplane("XY").rect(50.8,50.8).extrude(6.35).edges("|Z").fillet(2*4.76).translate((110,-60,112.7))
    save("34_nut_edge_flange_tube_cap", [("Base", base), ("Hex_nut_M12", nut), ("Flange_A_14ga", A), ("Flange_B_14ga", B), ("Tube_2x2", tube), ("Cap_flush", cap)])

if __name__ == "__main__":
    for f in [p25,p26,p27,p28,p29,p30,p31,p32,p33,p34]:
        if len(sys.argv)>1 and f.__name__[1:] not in sys.argv[1:]: continue
        try: f()
        except Exception as e: print("FAIL", f.__name__, repr(e))
