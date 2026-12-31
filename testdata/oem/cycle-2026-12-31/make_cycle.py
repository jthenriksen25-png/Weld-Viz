"""Stress cycle 8 (2026-12-31): generic OEM-style weldment test parts, 8 of 10 with CAD-modeling defects (original designs, no customer data).
Run: python3 testdata/oem/cycle-2026-12-31/make_cycle.py [75 76 ...]  (CadQuery 2.x). Units mm. See README.md."""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
import make_oem as M
from make_oem import cq, box, pipe, rod, along, plate
M.OUT = HERE
save = M.save
T10, T14 = 3.42, 1.9
def xz(pts, y0, y1):   # profile (x,z) extruded y0..y1
    return cq.Workplane("XZ").polyline(pts).close().extrude(-(y1-y0)).translate((0,y0,0))
def yz(pts, x0, x1):   # profile (y,z) extruded x0..x1
    return cq.Workplane("YZ").polyline(pts).close().extrude(x1-x0).translate((x0,0,0))
def fuse_noclean(parts):
    """Fuse solids that touch face to face WITHOUT unifying faces: the outer faces stay split (seam edges)."""
    s = parts[0]
    for p in parts[1:]: s = s.union(p, clean=False)
    return s
def quarters(solid, n=4, a0=0):
    """Split a solid about the z axis into n wedges and fuse them back without clean: same solid, faces split in n."""
    R = 1000; out = []
    for i in range(n):
        a, b = math.radians(a0 + 360*i/n), math.radians(a0 + 360*(i+1)/n)
        pts = [(0,0)] + [(R*math.cos(a+(b-a)*k/8), R*math.sin(a+(b-a)*k/8)) for k in range(9)]
        w = cq.Workplane("XY").polyline(pts).close().extrude(2*R).translate((0,0,-R))
        out.append(solid.intersect(w))
    return fuse_noclean(out)
def thread_cut(d, pitch, z0, z1, depth):
    """Helical V groove (modeled thread, vendor download style) to cut from a rod of diameter d, z0..z1."""
    h = z1 - z0; r = d/2
    helix = cq.Wire.makeHelix(pitch, h, r, center=cq.Vector(0,0,z0))
    w = 0.45*pitch; e = 0.3 if depth > 0 else -0.3    # groove opening 0.9 pitch at r +- 0.3 (turns must not touch)
    prof = cq.Workplane("XZ").polyline([(r - depth, z0), (r + e, z0 - w), (r + e, z0 + w)]).close()
    return prof.sweep(cq.Workplane().add(helix), isFrenet=False)

# 75 threaded rod / weld nut from a vendor download with MODELED threads (F-65 new): rod A threaded right down into the plate (its
#    bottom loop is a circle with the thread groove notched into it), rod B with a 3 mm unthreaded shank at the bottom, hex weld nut
#    with a modeled internal thread; W-30 harder (stud/rod welded all round, tacks)
def p75():
    t = 9.525; base = box(-100,100,-60,60,0,t); d, P = 16.0, 2.0
    A = rod(d, 60).translate((-50,0,t)).cut(thread_cut(d, P, t - 1, t + 60, 1.2).translate((-50,0,0)))
    B = rod(d, 60).translate((0,0,t)).cut(thread_cut(d, P, t + 3, t + 60, 1.2).translate((0,0,0)))
    hexo = cq.Workplane("XY").polygon(6, 24/math.cos(math.pi/6)).extrude(16).translate((50,0,t))
    nut = hexo.cut(rod(14, 16).translate((50,0,t))).cut(thread_cut(14, P, t, t + 16, -1.0).translate((50,0,0)))
    save("75_modeled_thread_rod_nut", [("Base_3-8", base), ("Rod_M16_thread_to_plate", A), ("Rod_M16_shank_3", B), ("Weld_nut_M16_threaded", nut)])

# 76 3in sch40 pipe and a 1-1/4in round bar on a flange plate, exported with every cylinder face split in quarters / halves by seam
#    edges (F-66 new: periodic faces split by the translator); the bar's seam lines sit at 45 deg; the base loop is 4 / 2 arcs
def p76():
    T = 12.7; base = box(-150,150,-150,150,0,T)
    P = quarters(pipe(88.9, 5.49, 200), 4).translate((-50,0,T))
    R = quarters(rod(31.75, 120), 2, 45).translate((80,0,T))
    save("76_split_cylinder_faces", [("Flange_1-2", base), ("Pipe_3in_quartered", P), ("Bar_1-1-4_halves", R)])

# 77 bracket exported in plant coordinates (F-67 new): the whole weldment sits at x=152400, y=60960, z=3048 mm (500 ft, 200 ft,
#    10 ft from the origin); base, upright, gusset with snipe, lap plate with a plug hole; otherwise a clean model
OFF = (152400.0, 60960.0, 3048.0)
def p77():
    T = 12.7; t = 9.525
    base = box(-150,150,-100,100,0,T)
    up = box(-100,100,-t/2,t/2,T,T+150)
    g = plate("YZ", [(t/2,T+15),(t/2,T+100),(t/2+15,T+100),(t/2+90,T+15),(t/2+90,T),(t/2+15,T)], 9.525, (0,0,0))
    lap = box(60,140,-90,-30,T,T+6.35).cut(rod(18, 10).translate((100,-60,T-1)))
    parts = [("Base_1-2", base), ("Upright_3-8", up), ("Gusset_3-8_snipe", g), ("Lap_1-4_plug18", lap)]
    save("77_plant_coordinates_bracket", [(n, s.translate(OFF)) for n, s in parts])

# 78 T with the weld already MODELED as solid bead bodies (F-68 new: weldment "fillet bead" feature / weld bodies exported with the
#    parts): 8 mm bead prism along the +y root of the stem; gusset on the -y side, its base edge carries a 6 mm bead body that sits
#    0.1 mm into both parts (bead body overlapping, F-62 type noise); the gusset/stem edge and the -y root are not welded in the CAD
def p78():
    T = 12.7; t = 12.7; base = box(-150,150,-100,100,0,T)
    stem = box(-150,150,-t/2,t/2,T,T+150)
    bead = yz([(t/2,T),(t/2+8,T),(t/2,T+8)], -150, 150)
    g = plate("YZ", [(-t/2,T),(-t/2-80,T),(-t/2,T+100)], 9.525, (0,0,0))
    gb = xz([(4.7625-0.1,T-0.1),(4.7625+6,T-0.1),(4.7625-0.1,T+6)], -t/2-76, -t/2-2)
    save("78_modeled_weld_bodies", [("Base_1-2", base), ("Stem_1-2", stem), ("Weld_bead_8_modeled", bead), ("Gusset_3-8", g), ("Weld_bead_6_gusset_0.1in", gb)])

# 79 lap plate with three 20 mm plug holes over a base whose holes come from the MIRRORED (wrong-hand) part (F-69 new): hole 1 lies
#    right over a 20 mm hole in the base (nothing to plug into), hole 2 half over a 20 mm hole (12 mm offset), hole 3 over solid base
def p79():
    t = 9.525; tl = 6.35
    base = box(-150,150,-60,60,0,t).cut(rod(20, 12).translate((-90,0,-1))).cut(rod(20, 12).translate((12,0,-1)))
    lap = box(-130,130,-40,40,t,t+tl)
    for x in (-90, 0, 90): lap = lap.cut(rod(20, 10).translate((x,0,t-1)))
    save("79_plug_over_mirrored_holes", [("Base_3-8_mirrored_holes", base), ("Lap_1-4_plug20", lap)])

# 80 square hopper (W-53 new: compound-angle corner seams): 600 -> 200 square frustum, 400 high, 1/4in plates, corners left 1.5 mm
#    open along the 45 deg planes (plates cut from one shelled frustum), sitting on a 1/2in ring flange
def p80():
    tp = 6.35; H = 400; g = 1.5; T = 12.7
    outer = cq.Workplane("XY").rect(200, 200).workplane(offset=H).rect(600, 600).loft()
    inner = (cq.Workplane("XY").workplane(offset=-1).rect(200 - 2*tp*1.118 - 0.5, 200 - 2*tp*1.118 - 0.5)
             .workplane(offset=H + 2).rect(600 - 2*tp*1.118 + 0.5, 600 - 2*tp*1.118 + 0.5).loft())
    shell = outer.cut(inner)
    sl = lambda a: box(-g/2, g/2, -1000, 1000, -10, H + 10).rotate((0,0,0),(0,0,1),a)
    plates = shell.cut(sl(45)).cut(sl(-45))
    sols = plates.solids().vals()
    ring = box(-200,200,-200,200,-T,0).cut(box(-100+tp,100-tp,-100+tp,100-tp,-T-1,1))
    parts = [("Flange_1-2", cq.Workplane().add(ring.val()))]
    for i, s in enumerate(sols): parts.append((f"Hopper_plate_{i+1}", cq.Workplane().add(s)))
    save("80_hopper_compound_corners", parts)

# 81 10ga sheet-metal box (one body) with butt corners left 0.25 mm open (F-45 harder: the default mitre/corner gap of a CAD
#    closed-corner feature: parallel 0.25 mm slot instead of a V), wall B ends 0.25 mm short of wall A's inside face; on a floor plate
def p81():
    t = T10; L, W, H = 200, 150, 60; c = 0.25
    bot = box(0,L,0,W,0,t)
    A1 = box(0,L,0,t,0,H); A2 = box(0,L,W-t,W,0,H)
    B1 = box(0,t,t+c,W-t-c,0,H); B2 = box(L-t,L,t+c,W-t-c,0,H)
    body = bot.union(A1).union(A2).union(B1).union(B2)
    floor = box(-40,L+40,-40,W+40,-10,0)
    save("81_box_corner_gap_0.25", [("Floor_10", floor), ("Box_10ga_one_body", body)])

# 82 2in base, 2in stem leaning 20 deg (70 deg acute side): 20 mm multi-pass fillets (W-35 harder: skewed, acute side), plus a 14ga
#    lap for spot welding (W-29: not supported, clear refusal expected), clean model
def p82():
    T = 50.8; base = box(-150,150,-150,150,0,T)
    s = math.tan(math.radians(20)); h = 200
    stem = xz([(-25.4,T),(25.4,T),(25.4+h*s,T+h),(-25.4+h*s,T+h)], -100, 100)
    l1 = box(-140,-60,-140,-60,T,T+T14); l2 = box(-120,-40,-140,-60,T+T14,T+2*T14)
    save("82_skewed_multipass_spot_lap", [("Base_2in", base), ("Stem_2in_20deg", stem), ("Sheet_14ga_A", l1), ("Sheet_14ga_B", l2)])

# 83 2in sch40 branch set on a 4in sch40 header (saddle), both exported with their cylinder faces split in halves (F-66 harder):
#    the branch seam lies at the saddle's low points, so the saddle loop arrives as 2+ edges
def p83():
    H = along(quarters(pipe(114.3, 6.02, 400), 2, 90), (1,0,0), (-200,0,0))
    Br = quarters(pipe(60.3, 3.91, 200), 2, 0)
    Br = Br.cut(along(rod(114.3 - 0.01, 402), (1,0,0), (-201,0,0)), clean=False)
    save("83_saddle_split_halves", [("Header_4in_halves", H), ("Branch_2in_halves", Br)])

# 84 pipe stubs on a plate with the weld modeled as a solid ring bead (F-68 harder): stub A carries a 6 mm bead ring that sits
#    0.1 mm into the pipe and the plate (overlapping weld body); stub B is plain
def p84():
    T = 12.7; base = box(-150,150,-80,80,0,T); od = 60.3
    A = pipe(od, 3.91, 120).translate((-60,0,T)); B = pipe(od, 3.91, 120).translate((60,0,T))
    ring = (cq.Workplane("XZ").polyline([(od/2-0.1,T-0.1),(od/2+6,T-0.1),(od/2-0.1,T+6)]).close()
            .revolve(360,(0,0,0),(0,1,0)).translate((-60,0,0)))
    save("84_modeled_ring_bead", [("Plate_1-2", base), ("Stub_A_with_bead", A), ("Weld_ring_bead_modeled", ring), ("Stub_B", B)])

if __name__ == "__main__":
    for f in [p75,p76,p77,p78,p79,p80,p81,p82,p83,p84]:
        if len(sys.argv)>1 and f.__name__[1:] not in sys.argv[1:]: continue
        try: f()
        except Exception as e: import traceback; traceback.print_exc(); print("FAIL", f.__name__, repr(e))
