"""Stress cycle 2 (2026-12-19): generic OEM-style weldment test parts (original designs, no customer data).
Run: python3 testdata/oem/cycle-2026-12-19/make_cycle.py [14 15 ...]  (CadQuery 2.8). Units mm.
Uses the helpers in ../make_oem.py. Each part models a real-world flaw at a realistic size (see README.md)."""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
import make_oem as M
from make_oem import cq, box, pipe, rod, along, plate, bent
M.OUT = HERE
save = M.save

# 14 skewed T: web leaning 20 deg (70 / 110 deg dihedral), whole assembly 0.3 deg off the grid (F-36, W-08, W-07)
def p14():
    base = box(-150,150,-100,100,0,12.7)
    web = box(-140,140,-4.75,4.75,-20,130).rotate((0,0,0),(1,0,0),20).intersect(box(-200,200,-200,200,0,300)).translate((0,0,12.7))
    ax = (1,2,3)
    save("14_skewed_tee_off_grid", [("Base", base.rotate((0,0,0),ax,0.3)), ("Web_70deg", web.rotate((0,0,0),ax,0.3))])

# 15 springback: formed angle at 91.5 deg (tapered gap to a square gusset, F-12); angle modeled with a sharp R0 bend (F-11)
def p15():
    t = 4.55; base = box(-150,150,-110,110,0,12.7)
    tilt = math.radians(1.5)
    br = bent([(80,12.7+t/2),(0,12.7+t/2),(-100*math.tan(tilt),12.7+t/2+100)], t, t, 200, "YZ")
    z0 = 12.7+t; y0 = t/2
    g = plate("YZ", [(y0+15,z0),(y0+70,z0),(y0,z0+80),(y0,z0+15)], 9.5)
    # sharp (R0) 7ga angle, legs 50, heel on the base
    sh = plate("YZ", [(-100,12.7),(-50,12.7),(-50,12.7+t),(-100+t,12.7+t),(-100+t,62.7),(-100,62.7)], 200)
    save("15_springback_bracket_sharp_bend", [("Base", base), ("Angle_91.5deg", br), ("Gusset_square", g), ("Angle_R0", sh)])

# 16 plasma-cut 1in plate with 2 deg kerf taper standing on its cut edge (gap 0..0.9 across the thickness, F-20);
#    cleat with a laser pierce nick (R1.5 notch) in its weld edge (F-21)
def p16():
    base = box(-150,150,-100,100,0,12.7)
    T = 25.4; k = math.tan(math.radians(2))
    up = box(-120,120,-T/2,T/2,0,100).translate((0,0,12.7))
    cutter = cq.Workplane("YZ").polyline([(-T/2-1,12.7-1),(T/2+1,12.7-1),(T/2+1,12.7+(T+1)*k),(-T/2-1,12.7-k)]).close().extrude(300,both=True)
    up = up.cut(cutter)
    for s in (-1,1):   # tapered ends too
        up = up.cut(cq.Workplane("XY").polyline([(s*120,-T/2-1),(s*(120+5),-T/2-1),(s*(120+5),T/2+1),(s*(120-(T+1)*k),T/2+1)]).close().extrude(300).translate((0,0,-50)))
    cl = box(-60,40,-50,-37.3,12.7,72.7).cut(cq.Workplane("XZ",origin=(0,-43.65,0)).center(-10,12.7).circle(1.5).extrude(10,both=True))
    save("16_kerf_taper_and_pierce_nick", [("Base", base), ("Plate_1in_kerf2deg", up), ("Cleat_nick", cl)])

# 17 bump-formed shell (12 brake hits of 10 deg instead of rolled, F-38) with a true-arc rib; DXF-faceted arc wall (F-22)
def p17():
    Ri, t = 300.0, 6.35; Ro = Ri+t; n = 12; da = math.radians(10); a0 = -n*da/2
    def poly(r): return [(r*math.sin(a0+i*da), r*math.cos(a0+i*da)) for i in range(n+1)]
    po, pi = poly(Ro), poly(Ri)
    shell = cq.Workplane("XZ").polyline(po+pi[::-1]).close().extrude(-150,both=True)
    s = math.radians(55); K = 2000
    rib = cq.Workplane("XZ",origin=(0,0,0)).circle(Ro+80).circle(Ro).extrude(-4.75,both=True)
    rib = rib.intersect(cq.Workplane("XZ").polyline([(0,0),(-K*math.sin(s),K*math.cos(s)),(0,K),(K*math.sin(s),K*math.cos(s))]).close().extrude(-10,both=True))
    rib = rib.translate((0,60,0))
    base = box(-200,200,-320,-120,-12.7,0)
    R = 150; m = 10; arcs = [math.radians(90*i/m) for i in range(m+1)]
    def ring(r): return [(-r*math.cos(a), -220+r*math.sin(a)-75) for a in arcs]
    wall = cq.Workplane("XY").polyline(ring(R+3.175)+ring(R-3.175)[::-1]).close().extrude(80)
    wall = wall.translate((75,0,0))
    save("17_bump_formed_shell_faceted_wall", [("Shell_bumped_10deg", shell), ("Rib_true_arc", rib), ("Base", base), ("Wall_faceted_10seg", wall)])

# 18 bad copes on a 5in header: 2in branch coped for a 4in header (gap 0 at the sides, 1.8 at the crown, F-24);
#    1-1/2in branch with a correct cope installed 5 deg off (gap 0..~4, F-25)
def p18():
    Rh = 141.3/2; hdr = along(pipe(141.3,6.55,500),(1,0,0),(-250,0,0)); cyl = along(rod(141.3,600),(1,0,0),(-300,0,0))
    rb = 60.3/2; Rc = 114.3/2; dz = math.sqrt(Rh**2-rb**2)-math.sqrt(Rc**2-rb**2)
    b1 = pipe(60.3,3.91,200).translate((-110,0,0)).cut(along(rod(114.3,600),(1,0,0),(-300,0,0)).translate((0,0,dz-0.0)))
    b1 = b1.translate((0,0,0))
    def b2at(lift):
        b = pipe(48.3,3.68,200).cut(cyl).rotate((0,0,Rh),(1,0,0),5).translate((110,0,lift))
        return b
    lo, hi = 0.0, 6.0
    for _ in range(18):
        mid = (lo+hi)/2; v = b2at(mid).intersect(hdr).val().Volume() if True else 0
        if v > 1e-3: lo = mid
        else: hi = mid
    print("18 lift", hi, "crown gap b1", Rc+dz-Rh)
    save("18_wrong_cope_and_skewed_cope", [("Header_5in", hdr), ("Branch_2in_coped_for_4in", b1), ("Branch_1.5in_cope_5deg_off", b2at(hi))])

# 19 bowed lap plate (lifts 1.5 mm mid-length, F-05); flat bar on a 0.3 mm dross line (F-06); 14ga sheet lap (W-44, W-12)
def p19():
    base = box(-200,200,-110,110,0,6.35)
    L, sag, t = 300.0, 1.5, 6.35; R = (L*L/4+sag*sag)/(2*sag)
    zc = 6.35-R+sag  # circle centre so the bottom arc is at z=6.35 at x=+-150 and 6.35+1.5 at x=0 -> arc bulges up
    zc = 6.35+sag-R
    ring = cq.Workplane("XZ",origin=(0,0,0)).center(0,zc).circle(R+t).circle(R).extrude(-50,both=True).translate((0,10,0))
    lap = ring.intersect(box(-150,150,-40,60,0,40))
    fb = box(-100,100,-84.75,-75.25,6.35+0.3,6.35+0.3+60)
    sh = box(-150,150,70,100,6.35,6.35+1.9)
    save("19_bowed_lap_dross_gap_sheet_lap", [("Base", base), ("Lap_bowed1.5", lap), ("FlatBar_dross0.3", fb), ("Sheet_14ga_lap", sh)])

# 20 modeled interference (gusset sunk 0.5 into the base and 1 mm into the upright, F-03); duplicate body (F-34)
def p20():
    base = box(-150,150,-130,130,0,12.7); up = box(-140,140,-6.35,6.35,12.7,162.7)
    def gus(y0, zb, s):
        return plate("YZ", [(s*(y0+15),zb),(s*(y0+100),zb),(s*y0,zb+100),(s*y0,zb+15)], 9.5)
    gA = gus(6.35-1, 12.7-0.5, 1).translate((60,0,0))
    gB = gus(6.35, 12.7, -1).translate((-60,0,0))
    save("20_interference_and_duplicate_body", [("Base", base), ("Upright", up), ("Gusset_sunk", gA), ("Gusset_dup1", gB), ("Gusset_dup2", gB)])

# 21 floating clip 8 mm above the base (F-09); 14ga formed angle with an oversize fillet (F-29); 3/16in plate in a mm model (F-33)
def p21():
    base = box(-150,150,-110,110,0,12.7)
    clip = box(40,120,-80,-73.65,12.7+8,12.7+8+60)
    t = 1.9; ang = bent([(-60,12.7+40),(-60,12.7+t/2),(-20,12.7+t/2)], t, t, 120, "YZ")
    pl = box(-60,60,60,60+4.7625,12.7,92.7)
    save("21_floating_thin_mixed_units", [("Base", base), ("Clip_floating8", clip), ("Angle_14ga", ang), ("Plate_3_16in", pl)])

# 22 tab-and-slot: tab shifted 1 mm in an oversize slot (gap 0 / 2 mm, F-04) and a line-to-line slot (zero clearance, F-07)
def p22():
    base = box(-150,150,-60,60,0,12.7)
    base = base.cut(box(-96,-64,-2,9.5,-1,14)).cut(box(64,96,0,9.5,-1,14))
    prof = [(-120,12.7),(-95,12.7),(-95,0),(-65,0),(-65,12.7),(65,12.7),(65,0),(95,0),(95,12.7),(120,12.7),(120,112.7),(-120,112.7)]
    up = plate("XZ", prof, 9.5, (0,4.75,0))
    save("22_tab_offset_and_tight_slot", [("Base", base), ("Tab_plate", up)])

# 23 stiffener with corner clips welded on three sides (W-43), every edge broken 1x45 (deburr chamfer, F-39); web stop-short (W-41)
def p23():
    base = box(-160,160,-60,140,0,12.7); web = box(-150,150,-4.75,4.75,12.7,125.4); shelf = box(-150,150,4.75,124.75,112.7,125.4)
    a = 4.75
    st = plate("YZ", [(a+20,12.7),(a+100,12.7),(a+100,112.7),(a+20,112.7),(a,92.7),(a,32.7)], 9.5)
    st = st.edges("not |X").chamfer(1.0)
    save("23_edge_break_stiffener_three_sides", [("Base", base), ("Web", web), ("Shelf", shelf), ("Stiffener_chamfered", st)])

# 24 rolled shell with an unformed flat at the long seam (3 mm flat spot, F-40) through a slip-on ring (0.5 radial clearance)
def p24():
    Ro, t, H = 156.35, 6.35, 300.0; xc = Ro-3.0
    outer = cq.Workplane("XY").circle(Ro).extrude(H).intersect(box(-Ro-5,xc,-Ro-5,Ro+5,-1,H+1))
    inner = cq.Workplane("XY").circle(Ro-t).extrude(H+2).translate((0,0,-1)).intersect(box(-Ro-5,xc-t,-Ro-5,Ro+5,-2,H+2))
    shell = outer.cut(inner).translate((0,0,12.7))
    ring = cq.Workplane("XY").circle(Ro+60).circle(Ro+0.5).extrude(12.7).translate((0,0,12.7+150))
    base = box(-250,250,-250,250,0,12.7)
    ph = math.acos(xc/Ro); print("24 shell OD loop", Ro*(2*math.pi-2*ph)+2*Ro*math.sin(ph), "ring ID", 2*math.pi*(Ro+0.5))
    save("24_rolled_shell_flat_spot_ring", [("Base", base), ("Shell_flat_seam", shell), ("Ring_slip_on", ring)])

if __name__ == "__main__":
    for f in [p14,p15,p16,p17,p18,p19,p20,p21,p22,p23,p24]:
        if len(sys.argv)>1 and f.__name__[1:] not in sys.argv[1:]: continue
        try: f()
        except Exception as e: print("FAIL", f.__name__, repr(e))
