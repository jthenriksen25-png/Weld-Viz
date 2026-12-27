"""Stress cycle 6 (2026-12-27): generic OEM-style weldment test parts, mostly POORLY MODELED CAD (original designs, no customer data).
Run: python3 testdata/oem/cycle-2026-12-27/make_cycle.py [55 56 ...]  (CadQuery 2.x). Units mm. See README.md.
Reuses ../make_oem.py and the raw-OCC helpers of ../cycle-2026-12-23/make_cycle.py (one_solid, faces_of, hem_body, poly_face)."""
import os, sys, math, importlib.util
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
import make_oem as M
from make_oem import cq, box, pipe, rod, hss, along, plate, bent
_s = importlib.util.spec_from_file_location("c4", os.path.join(os.path.dirname(HERE), "cycle-2026-12-23", "make_cycle.py"))
C4 = importlib.util.module_from_spec(_s); _s.loader.exec_module(C4)
one_solid, faces_of, hem_body = C4.one_solid, C4.faces_of, C4.hem_body
M.OUT = HERE
save = M.save
BIG = 2000
def half(nx, ny, nz, p=(0,0,0)):
    """Half space n.(x-p) <= 0 as a big box."""
    n = cq.Vector(nx, ny, nz).normalized(); s = cq.Workplane("XY").box(BIG, BIG, BIG).translate((0, 0, -BIG/2))
    z = cq.Vector(0, 0, 1); ax = z.cross(n)
    if ax.Length > 1e-9: s = s.rotate((0,0,0), ax.toTuple(), math.degrees(math.acos(max(-1, min(1, z.dot(n))))))
    elif n.z < 0: s = s.rotate((0,0,0), (1,0,0), 180)
    return s.translate(p)

# 55 HSS frame members left UNTRIMMED (weldment end condition "none", F-60 new): a 1-1/4in tube runs 37 mm into the side of a 2in tube,
#    a 1in pipe post runs 20 mm down into its top. No edge where they meet: the welds are body/body intersection lines.
def p55():
    A = along(hss(50.8, 3.18, 350), (1,0,0), (-25.4, 0, 0))            # x -25.4..324.6, centre y 0 z 0
    B = along(hss(31.75, 3.18, 312), (0,1,0), (100, -12, 0))           # x 100 centre, y -12..300 (end buried inside A)
    D = pipe(33.4, 3.38, 200).translate((230, 0, 25.4 - 20))           # bottom 20 mm inside A's top wall
    save("55_untrimmed_frame_members", [("HSS_2in", A), ("HSS_1-1_4_untrimmed", B), ("Pipe_post_untrimmed", D)])

# 56 knife plate in a slotted 4in pipe (W-52 new): slot 12 wide cut 120 deep, 10 mm plate inserted only 100 (slot overcut 20 mm),
#    plate turned 0.3 deg in the slot (side gaps 1 mm at the pipe end, 0.48 / 1.52 mm at the plate end, F-04 harder)
def p56():
    P = along(pipe(114.3, 6.02, 400), (1,0,0), (0,0,0)).cut(box(-1, 120, -6, 6, -70, 70))
    K = box(-150, 100, -5, 5, -90, 90).rotate((0,0,0), (0,0,1), -0.3)
    save("56_knife_plate_slotted_pipe", [("Pipe_4in_slotted", P), ("Knife_plate_10", K)])

# 57 base plate and lap bar each exported as TWO solids split at x=0 (split-body / cut-list export, F-58 new), rib across the split.
#    Rib welded both sides chain intermittent (W-04) and staggered (W-05)
def p57():
    parts = [("Base_left", box(-150,0,-100,100,0,12)), ("Base_right", box(0,150,-100,100,0,12)), ("Rib", box(-120,120,-5,5,12,100)),
             ("Lap_bar_left", box(-120,0,50,90,12,20)), ("Lap_bar_right", box(0,120,50,90,12,20))]
    save("57_split_body_base", parts)

# 58 gusset pair mirrored about the WRONG plane (gusset face instead of its mid-plane, F-59 new): two 10 mm gussets overlap by 5 mm
def p58():
    base = box(-150,150,-100,100,0,12); up = box(-100,100,-6,6,12,150)
    pts = [(6,12),(6,110),(90,12)]
    save("58_mirrored_gusset_overlap", [("Base", base), ("Upright", up), ("Gusset", plate("YZ", pts, 10, (50,0,0))), ("Gusset_mirror", plate("YZ", pts, 10, (55,0,0)))])

# 59 14ga bracket with a 180 deg hem folded down its back, ONE solid, hem lying flush on the wall (coincident faces), S-shaped hem edge
#    cut afterwards (F-44 on one CONNECTED body, F-43)
def p59():
    t = 1.9; base = box(-150,150,-100,100,0,10)
    foot = [(60,10),(60,10+t),(t,10+t),(t,150)]
    H = hem_body(foot + [(-t,150),(-t,60),(0,60),(0,150-t),(0,10)], -80, 80)
    S = [(-60 + 120*i/32, 85 + 8*math.sin(2*math.pi*i/32)) for i in range(33)]
    cut = cq.Workplane(cq.Plane(origin=(0,0,0), xDir=(1,0,0), normal=(0,-1,0))).moveTo(-60,50).lineTo(*S[0]).spline(S[1:], includeCurrent=True).lineTo(60,50).close().extrude(t + 2)
    H2 = H.cut(cut)
    save("59_hem_s_edge_one_body", [("Base", base), ("Bracket_hem_S_14ga", H2)])

# 60 open box corner, both walls sprung back 1.25 deg outward (F-12 + F-15 harder): corner gap 1 mm at the floor -> 4.3 mm at the top
def p60():
    t = 2.66; th = 1.25
    floor = box(0,200,0,200,-t,0)
    B = box(0,200,0,t,0,150).rotate((0,0,0),(1,0,0), th)               # leans to -y
    A = box(0,t,t+1,200,0,150).rotate((0,0,0),(0,1,0), -th)            # leans to -x
    save("60_sprung_open_corner", [("Floor", floor), ("Wall_B", B), ("Wall_A", A)])

# 61 1/2in single-V 60 deg, 1.5 root face, 2 mm opening, plates 1.5 mm high-low (F-61 new); 3/4in PJP bevel 8 deep cut at 47 deg
def p61():
    T = 12.7; b = (T-1.5)*math.tan(math.radians(30)); h = 1.5
    xz = lambda pts, y0, y1: cq.Workplane("XZ").polyline(pts).close().extrude(-(y1-y0)).translate((0,y0,0))
    A = xz([(-200,0),(-1,0),(-1,1.5),(-1-b,T),(-200,T)], -100, 100)
    B = xz([(200,h),(1,h),(1,1.5+h),(1+b,T+h),(200,T+h)], -100, 100)
    T2 = 19.05; d = 8; w = d*math.tan(math.radians(47))
    E = xz([(-200,0),(0,0),(0,T2-d),(-w,T2),(-200,T2)], -350, -150); F = box(0,200,-350,-150,0,T2)
    save("61_single_v_high_low_pjp", [("V_A", A), ("V_B_high", B), ("PJP_bevel_47", E), ("PJP_square", F)])

# 62 2in HSS mitre corner, one tube cut 1 deg off (44 instead of 45): wedge gap 0 at the outer corner -> 1.25 mm at the inner (W-24, F-23 harder)
def p62():
    b, t = 50.8, 4.76
    A = along(hss(b,t,350), (1,0,0), (-300,0,0)).intersect(half(-1,1,0))          # keep y - x >= 0  (arm along -x)
    hb = half(1,-1,0).rotate((25.4,25.4,0), (25.4,25.4,1), -1.0)
    B = along(hss(b,t,350), (0,1,0), (0,-300,0)).intersect(hb)                     # arm along -y, cut 1 deg off
    ov = A.intersect(B).val().Volume() if A.intersect(B).vals() else 0
    print('  62 overlap volume', round(ov, 3))
    save("62_hss_mitre_off_angle", [("HSS_A", A), ("HSS_B_44deg", B)])

# 63 1in T with a large multi-pass fillet (W-35), location / length (W-11, W-41); second stem tilted 0.7 deg: root gap 0 -> 2.4 mm (W-13 + F-02)
def p63():
    base = box(-150,150,-150,150,0,25.4)
    s1 = box(-100,100,-12.7,12.7,25.4,175)
    s2 = box(-100,100,70,90,25.4,150).rotate((0,80,25.4),(1,80,25.4), 0).rotate((-100,0,25.4),(-100,1,25.4), -math.degrees(math.atan(2.4/200)))
    save("63_large_fillet_tapered_gap", [("Base_1in", base), ("Stem_1in", s1), ("Stem_tilted", s2)])

# 64 10ga angle exported as THREE solids split at the bend tangent lines (multi-body sheet metal, F-58 on a formed part);
#    gusset following the inner bend across all three (F-19)
def p64():
    t = 3.42; base = box(-150,150,-100,100,0,12.7)
    z0 = 12.7; ri = t; c = (t + ri, z0 + t + ri)                       # inner bend centre (y, z)
    ang = bent([(80,z0+t/2),(t/2,z0+t/2),(t/2,150)], t, ri, 200, "YZ")
    foot = ang.intersect(box(-200,200,c[0],300,-100,c[1]))
    wall = ang.intersect(box(-200,200,-100,c[0],c[1],300))
    bend = ang.intersect(box(-200,200,-100,c[0],-100,c[1]))
    zt = z0 + t; m = (c[0] - ri*math.sqrt(.5), c[1] - ri*math.sqrt(.5))
    g = cq.Workplane(cq.Plane.named("YZ",(40,0,0))).moveTo(t,c[1]).lineTo(t,110).lineTo(90,zt).lineTo(c[0],zt).threePointArc(m,(t,c[1])).close().extrude(5,both=True)
    save("64_split_bend_gusset", [("Base", base), ("Angle_foot", foot), ("Angle_bend", bend), ("Angle_wall", wall), ("Gusset_on_bend", g)])

if __name__ == "__main__":
    for f in [p55,p56,p57,p58,p59,p60,p61,p62,p63,p64]:
        if len(sys.argv)>1 and f.__name__[1:] not in sys.argv[1:]: continue
        try: f()
        except Exception as e: import traceback; traceback.print_exc(); print("FAIL", f.__name__, repr(e))
