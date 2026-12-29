"""Stress cycle 7 (2026-12-29): generic OEM-style weldment test parts, 8 of 10 with CAD-modeling defects (original designs, no customer data).
Run: python3 testdata/oem/cycle-2026-12-29/make_cycle.py [65 66 ...]  (CadQuery 2.x). Units mm. See README.md."""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
import make_oem as M
from make_oem import cq, box, pipe, rod, hss, along, plate, bent
M.OUT = HERE
save = M.save
T10, T7 = 3.42, 4.55
BIG = 2000
def half(nx, ny, nz, p=(0,0,0)):
    """Half space n.(x-p) <= 0 as a big box."""
    n = cq.Vector(nx, ny, nz).normalized(); s = cq.Workplane("XY").box(BIG, BIG, BIG).translate((0, 0, -BIG/2))
    z = cq.Vector(0, 0, 1); ax = z.cross(n)
    if ax.Length > 1e-9: s = s.rotate((0,0,0), ax.toTuple(), math.degrees(math.acos(max(-1, min(1, z.dot(n))))))
    elif n.z < 0: s = s.rotate((0,0,0), (1,0,0), 180)
    return s.translate(p)
def xz(pts, y0, y1):   # profile (x,z) extruded y0..y1
    return cq.Workplane("XZ").polyline(pts).close().extrude(-(y1-y0)).translate((0,y0,0))
def yz(pts, x0, x1):   # profile (y,z) extruded x0..x1
    return cq.Workplane("YZ").polyline(pts).close().extrude(x1-x0).translate((x0,0,0))

# 65 threaded studs on a plate (W-30) placed by a translator with rounding noise (F-62 new): stud A 0.002 mm INTO the plate,
#    stud B 0.003 mm ABOVE it, stud C exact; rib whose bottom face is 0.004 mm inside the plate (near-coplanar faces)
def p65():
    t = 6.35; base = box(-100,100,-75,75,0,t); d = 9.525
    S = lambda x, dz: rod(d, 40).translate((x, 0, t + dz))
    save("65_studs_micro_interference", [("Base_1-4", base), ("Stud_A_in_0.002", S(-50, -0.002)), ("Stud_B_up_0.003", S(0, 0.003)),
         ("Stud_C_exact", S(50, 0)), ("Rib_in_0.004", box(-80,80,40,50,t-0.004,60))])

# 66 open relieved box corner of two 10ga walls standing on a floor (W-25, 13d type): corner square 1.5 mm open, wall B sprung back
#    1 deg (gap grows to 3.6 mm at the top), wall A exported as two solids split at x=100 (F-58)
def p66():
    t = T10; a = t + 1.5; H = 120
    floor = box(-20,220,-20,220,-6,0)
    A1 = box(a,100,0,t,0,H); A2 = box(100,200,0,t,0,H)
    B = box(0,t,a,200,0,H).rotate((0,0,0),(0,1,0), -1.0)            # top leans to -x
    save("66_open_corner_sprung_split", [("Floor", floor), ("Wall_A_part1", A1), ("Wall_A_part2", A2), ("Wall_B_sprung_1deg", B)])

# 67 2in sch40 pipe mitre elbow (W-24) with the second pipe's centreline 0.8 mm high (pipe high-low, F-61 harder) and the
#    whole elbow rotated 0.3 deg off the grid (F-36)
def p67():
    od, w = 60.3, 3.91
    A = along(pipe(od, w, 400), (1,0,0), (-350,0,0)).intersect(half(1,-1,0))     # keep x <= y  (arm along -x)
    B = along(pipe(od, w, 400), (0,1,0), (0,-350,0.8)).intersect(half(-1,1,0))  # keep y <= x  (arm along -y), 0.8 high
    A = A.rotate((0,0,0),(0,0,1),0.3); B = B.rotate((0,0,0),(0,0,1),0.3)
    save("67_pipe_mitre_high_low", [("Pipe_A", A), ("Pipe_B_0.8_high", B)])

# 68 3/4in base, 1/2in stem with a 45 deg single bevel and 3 mm root face (CJP + reinforcing fillet, W-23); stem modeled
#    0.5 mm INTO the base (mated to the wrong face, F-03): the root and the toe lines are body/body intersection lines
def p68():
    T = 19.05; z0 = T - 0.5
    base = box(-150,150,-100,100,0,T)
    stem = yz([(-6.35,z0),(-3.35,z0),(6.35,z0+9.7),(6.35,200),(-6.35,200)], -100, 100)
    save("68_bevel_t_sunk_stem", [("Base_3-4", base), ("Stem_bevel45_sunk0.5", stem)])

# 69 1in base, 3/4in stem tilted: root gap 0 -> 3 mm (W-13 harder, gap > 1/16in over most of it), 12 mm multi-pass fillet (W-35);
#    stem bottom drawn as two near-collinear lines with a 0.002 mm kink at mid length (F-57)
def p69():
    T = 25.4; base = box(-150,150,-100,100,0,T)
    stem = xz([(-100,T),(0,T+1.5+0.002),(100,T+3),(100,200),(-100,200)], -9.525, 9.525)
    save("69_tapered_gap_large_fillet", [("Base_1in", base), ("Stem_3-4_tilted", stem)])

# 70 10ga bracket with two tabs through laser slots cut for 3.0 mm stock (gauge changed afterwards, F-63 new): tabs 0.21 mm
#    into the slot walls each side; bracket bottom sits on the base; tab ends flush with the base bottom
def p70():
    t = 6.35; base = box(-120,120,-60,60,0,t)
    for x in (-50, 50): base = base.cut(box(x-20,x+20,-1.5,1.5,-1,t+1))
    br = xz([(-80,t),(-70,t),(-70,0),(-30,0),(-30,t),(30,t),(30,0),(70,0),(70,t),(80,t),(80,100),(-80,100)], -T10/2, T10/2)
    save("70_tab_thicker_than_slot", [("Base_slotted_for_3.0", base), ("Bracket_10ga_tabs", br)])

# 71 7ga angle drawn as a plain extrusion with NON-concentric bend radii (F-64 new): inner R4.55 about (9.1, 9.1), outer R10.1
#    about (10.1, 10.1) (should be R9.1 about the same centre), so the bend is 0.9 mm thinner at mid-arc; on a base plate,
#    flare-bevel on the outer bend, gusset inside clear of the radius
def p71():
    t = T7; z0 = 10; ri = t; ci = (t+ri, t+ri); ro = 10.1; co = (ro, ro)
    base = box(-150,150,-60,150,0,z0)
    w = (cq.Workplane("YZ").moveTo(80, 0).lineTo(co[0], 0).radiusArc((0, co[1]), ro).lineTo(0, 160).lineTo(t, 160)
         .lineTo(t, ci[1]).radiusArc((ci[0], t), -ri).lineTo(80, t).close().extrude(200).translate((-100, 0, z0)))
    g = plate("YZ", [(15,z0+t),(70,z0+t),(t,z0+120),(t,z0+25)], 10, (0,0,0))
    save("71_angle_nonconcentric_bend", [("Base", base), ("Angle_7ga_nonconcentric", w), ("Gusset_10", g)])

# 72 lifting lug welded in the field (field-weld flag, W-32) with a 12 mm multi-pass fillet (W-35); lug laser profile from a DXF:
#    R75 top as 16 segments and a 24-gon 40 mm hole (F-55), bottom edge drawn in two pieces, the right half 0.1 mm high (F-47)
def p72():
    T = 19.05; base = box(-150,150,-100,100,0,T)
    arc = [(75*math.cos(math.pi*i/16), 70 + 75*math.sin(math.pi*i/16)) for i in range(17)]
    prof = [(-75, T), (0, T), (0, T+0.1), (75, T+0.1)] + [(x, z + T) for x, z in arc]
    lug = xz(prof, -9.525, 9.525)
    hole = xz([(20*math.cos(2*math.pi*i/24), T + 80 + 20*math.sin(2*math.pi*i/24)) for i in range(24)], -20, 20)
    save("72_lifting_lug_field_weld", [("Base_3-4", base), ("Lug_3-4_dxf", lug.cut(hole))])

# 73 3in HSS mitre corner, exact 45 deg (W-24): groove all round, tacks (62b type: tacks on a mitre), clean model
def p73():
    b, t = 76.2, 4.76
    A = along(hss(b,t,400), (1,0,0), (-350,0,0)).intersect(half(1,-1,0))
    B = along(hss(b,t,400), (0,1,0), (0,-350,0)).intersect(half(-1,1,0))
    save("73_hss_mitre_tacks", [("HSS_3in_A", A), ("HSS_3in_B", B)])

# 74 lid on a 10ga wall: left half half-open corner (lid edge at mid wall thickness), right half flush outside corner (W-25),
#    clean model
def p74():
    t = T10
    B = box(-100,100,0,t,0,150)
    A1 = box(-100,0,t/2,150,150,150+t); A2 = box(0,100,0,150,150,150+t)
    save("74_lid_corner_half_open_flush", [("Wall_10ga", B), ("Lid_half_open", A1), ("Lid_flush", A2)])

if __name__ == "__main__":
    for f in [p65,p66,p67,p68,p69,p70,p71,p72,p73,p74]:
        if len(sys.argv)>1 and f.__name__[1:] not in sys.argv[1:]: continue
        try: f()
        except Exception as e: import traceback; traceback.print_exc(); print("FAIL", f.__name__, repr(e))
