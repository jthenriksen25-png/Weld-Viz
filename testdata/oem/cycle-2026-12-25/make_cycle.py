"""Stress cycle 5 (2026-12-25): generic OEM-style weldment test parts, mostly POORLY MODELED CAD (original designs, no customer data).
Run: python3 testdata/oem/cycle-2026-12-25/make_cycle.py [45 46 ...]  (CadQuery 2.x). Units mm. See README.md.
Reuses ../make_oem.py and the raw-OCC helpers of ../cycle-2026-12-23/make_cycle.py (one_solid, faces_of)."""
import os, sys, math, importlib.util
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
import make_oem as M
from make_oem import cq, box, pipe, rod, along, plate, bent
_s = importlib.util.spec_from_file_location("c4", os.path.join(os.path.dirname(HERE), "cycle-2026-12-23", "make_cycle.py"))
C4 = importlib.util.module_from_spec(_s); _s.loader.exec_module(C4)
one_solid, faces_of = C4.one_solid, C4.faces_of
M.OUT = HERE
save = M.save
T10 = 3.42

def polyarc(cx, cy, r, a0, a1, n):
    """n straight segments approximating an arc (DXF polyline export): n+1 points from angle a0 to a1 (deg)."""
    return [(cx + r*math.cos(math.radians(a0 + (a1-a0)*i/n)), cy + r*math.sin(math.radians(a0 + (a1-a0)*i/n))) for i in range(n+1)]
def ngon(cx, cy, d, n):
    return [(cx + d/2*math.cos(2*math.pi*i/n), cy + d/2*math.sin(2*math.pi*i/n)) for i in range(n)]
def prism(pts, z0, z1):
    return cq.Workplane("XY").polyline(pts).close().extrude(z1-z0).translate((0,0,z0))
def nurbs(wp):
    """Translator that writes every face as a B-spline surface (planes and cylinders included)."""
    from OCP.BRepBuilderAPI import BRepBuilderAPI_NurbsConvert
    return cq.Workplane("XY").newObject([cq.Shape.cast(BRepBuilderAPI_NurbsConvert(wp.val().wrapped, True).Shape())])

# 45 10ga L bracket with a doubler tab lying flush on the wall's back, S-shaped bottom edge, all ONE solid (F-44 curved edge);
#    gusset that follows the inner bend radius (weld edge = flat + bend + flat, F-19); second gusset sniped clear of the bend (W-37)
def p45():
    t = T10; base = box(-150,150,-100,100,0,12.7)
    br = bent([(70,12.7+t/2),(t/2,12.7+t/2),(t/2,150)], t, t, 200, "YZ")
    pl = cq.Plane(origin=(0,0,0), xDir=(1,0,0), normal=(0,-1,0))       # local x = X, local y = Z, extrude toward -Y
    S = [(-80 + 70*i/28, 80 + 6*math.sin(2*math.pi*i/28)) for i in range(29)]
    tab = cq.Workplane(pl).moveTo(-10,140).lineTo(-80,140).lineTo(*S[0]).spline(S[1:], includeCurrent=True).close().extrude(t)
    body = one_solid(faces_of(br) + faces_of(tab))
    z0 = 12.7 + t; c = (t + t, z0 + t)                                   # inner bend: radius t, centre (6.84, 19.54)
    m = (c[0] - t*math.sqrt(.5), c[1] - t*math.sqrt(.5))
    gA = cq.Workplane(cq.Plane.named("YZ",(50,0,0))).moveTo(t,c[1]).lineTo(t,110).lineTo(90,z0).lineTo(c[0],z0).threePointArc(m,(t,c[1])).close().extrude(4.75,both=True)
    gB = plate("YZ", [(t,c[1]+12),(t,110),(90,z0),(c[0]+12,z0)], 9.5, (-50,0,0))
    save("45_flush_s_tab_gusset_on_bend", [("Base", base), ("Bracket_flush_S_tab_10ga", body), ("Gusset_on_bend", gA), ("Gusset_sniped", gB)])

# 46 gusset whose snipe was cut 0.05 mm short: a 0.05 mm tongue runs along the base under the snipe (F-26, new variant); same
#    weld edge as the rest of the bottom (one B-rep edge). Wrap around the squared gusset toe (W-38). Clean sniped gusset as control.
def p46():
    base = box(-150,150,-120,120,0,10); up = box(-100,100,-6.35,6.35,10,150)
    g1 = plate("YZ", [(6.35,25),(6.35,120),(106.35,20),(106.35,10),(7.35,10),(7.35,10.05),(21.30,10.05)], 9.5)
    g2 = plate("YZ", [(6.35,25),(6.35,120),(106.35,20),(106.35,10),(21.35,10)], 9.5, (60,0,0))
    save("46_snipe_sliver_tongue_wrap", [("Base", base), ("Upright", up), ("Gusset_sliver_tongue", g1), ("Gusset_clean_snipe", g2)])

# 47 1/4in plate corner joints (W-25): flush corner with a 0.3 mm gap under the top plate (F-06 style), half-open corner whose
#    top plate is tilted 0.4 deg (gap 0 -> 1.4 mm along the joint, F-02)
def p47():
    t = 6.35
    B1 = box(-210,-10,0,150,0,t); A1 = box(-210,-10,0,t,t+0.3,150)
    B2 = box(10,210,0,150,0,t)
    A2 = box(10,210,-t/2,t/2,t,150).rotate((10,0,t),(10,1,t),-0.4)
    save("47_plate_corners_gap_taper", [("Bottom_flush", B1), ("Top_flush_0.3gap", A1), ("Bottom_halfopen", B2), ("Top_halfopen_tilted", A2)])

# 48 lap plate drawn from a coarse DXF (F-55 new): R20 corners as 6-segment polylines, plug holes as 24-gon / 12-gon, slot ends 8 segments
def p48():
    base = box(-150,150,-100,100,0,10)
    out = polyarc(100,50,20,0,90,6) + polyarc(-100,50,20,90,180,6) + polyarc(-100,-50,20,180,270,6) + polyarc(100,-50,20,270,360,6)
    lap = prism(out, 10, 16)
    slot = polyarc(55,0,8,-90,90,8) + polyarc(25,0,8,90,270,8)
    for h in (ngon(-80,0,16,24), ngon(-40,0,14,12), slot, ngon(90,30,16,24)):
        lap = lap.cut(prism(h, 9, 17))
    save("48_dxf_polyline_holes", [("Base", base), ("Lap_plate_polyline", lap)])

# 49 every face written as a B-spline surface by the translator (F-56 new): base, upright, gusset, 3in pipe stub, round bar lying on the base
def p49():
    base = box(-150,150,-130,100,0,12); up = box(-100,100,-6,6,12,140)
    g = plate("YZ", [(6,12),(6,100),(80,12)], 10, (50,0,0))
    p = pipe(88.9,5.49,100).translate((0,-65,12))
    bar = along(rod(20,120), (1,0,0), (-140,60,22))
    save("49_nurbs_faces", [("Base", nurbs(base)), ("Upright", nurbs(up)), ("Pipe_3in", nurbs(p)), ("Gusset", nurbs(g)), ("Bar_20", nurbs(bar))])

# 50 weld edges drawn as nearly collinear sketch lines (F-57 new): rib bottom = 99.96 + 0.04 + 100 mm with a 0.3 deg kink (0..0.52 mm
#    taper gap); lap plate edge zig-zag of 4 lines 0.2 deg off each other
def p50():
    base = box(-150,150,-100,100,0,10)
    k = 10 + 100*math.tan(math.radians(0.3))
    rib = plate("XZ", [(-100,10),(-0.04,10),(0,10),(100,k),(100,80),(-100,80)], 10)
    e = 60*math.tan(math.radians(0.2)) + 40
    lap = prism([(-120,40),(-60,e),(0,40),(60,e),(120,40),(120,90),(-120,90)], 10, 16)
    save("50_near_collinear_edges", [("Base", base), ("Rib_kinked_edge", rib), ("Lap_zigzag_edge", lap)])

# 51 rib tilted 0.57 deg: 1 mm gap at one end, 1 mm INTO the base at the other (gap turning into interference, F-02 + F-03 harder);
#    gusset to the rib side
def p51():
    base = box(-150,150,-100,100,0,12)
    rib = box(-100,100,-5,5,12,92).rotate((0,0,12),(0,1,12), math.degrees(math.atan(1/100)))
    g = plate("YZ", [(5,12),(5,70),(60,12)], 8, (-50,0,0))
    save("51_gap_into_interference", [("Base", base), ("Rib_tilted", rib), ("Gusset", g)])

# 52 1in plate butt joints: double-V 60 deg with 2 mm root face / 2 mm opening (W-16), single-J R8 (W-17), PJP 45 deg bevel 12 deep (W-20)
def p52():
    T = 25.4; b = (T-13.7)*math.tan(math.radians(30))
    xz = lambda pts, y0, y1: cq.Workplane("XZ").polyline(pts).close().extrude(-(y1-y0)).translate((0,y0,0))
    A = xz([(-200,0),(-1-b,0),(-1,11.7),(-1,13.7),(-1-b,T),(-200,T)], -100, 100)
    B = xz([(200,0),(1+b,0),(1,11.7),(1,13.7),(1+b,T),(200,T)], -100, 100)
    th = math.radians(80); jx, jz = -1 - 8*math.sin(th), 11 - 8*math.cos(th); tx = jx - (T-jz)*math.tan(math.radians(10))
    J = cq.Workplane("XZ").moveTo(-200,0).lineTo(-1,0).lineTo(-1,3).threePointArc((-1-8*math.sin(math.radians(40)), 11-8*math.cos(math.radians(40))),(jx,jz)).lineTo(tx,T).lineTo(-200,T).close().extrude(-200).translate((0,150,0))
    D = box(1,200,150,350,0,T)
    E = xz([(-200,0),(0,0),(0,T-12),(-12,T),(-200,T)], -350, -150); F = box(0,200,-350,-150,0,T)
    save("52_double_v_j_pjp", [("DV_A", A), ("DV_B", B), ("J_prep", J), ("J_square", D), ("PJP_bevel", E), ("PJP_square", F)])

# 53 rib standing 3 mm off the base (fillet in a root gap, W-13), rib for contour variants (W-10: flat / concave)
def p53():
    base = box(-150,150,-100,100,0,12)
    save("53_root_gap_contour", [("Base", base), ("Rib_3mm_gap", box(-100,100,-5,5,15,100)), ("Rib_contour", box(-100,100,40,50,12,100))])

# 54 lap plate with 90 deg countersunk plug holes (W-50 new) and an open-ended notch at its edge (notch / open slot weld, W-51 new)
def p54():
    base = box(-150,150,-100,100,0,10); lap = box(-120,120,-60,60,10,18)
    for x in (-80, -40):
        lap = lap.cut(rod(14,10).translate((x,0,9))).cut(cq.Workplane("XY").circle(7).workplane(offset=4).circle(11).loft().translate((x,0,14)))
    lap = lap.cut(box(80,121,-7,7,9,19))
    save("54_csk_plug_open_notch", [("Base", base), ("Lap_csk_notch", lap)])

if __name__ == "__main__":
    for f in [p45,p46,p47,p48,p49,p50,p51,p52,p53,p54]:
        if len(sys.argv)>1 and f.__name__[1:] not in sys.argv[1:]: continue
        try: f()
        except Exception as e: import traceback; traceback.print_exc(); print("FAIL", f.__name__, repr(e))
