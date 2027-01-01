"""Stress cycle 9 (2027-01-01): generic OEM-style weldment test parts, 8 of 10 with CAD-modeling defects (original designs, no customer data).
Run: python3 testdata/oem/cycle-2027-01-01/make_cycle.py [85 86 ...]  (CadQuery 2.x). Units mm. See README.md."""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
import make_oem as M
from make_oem import cq, box, pipe, rod, along, plate
from OCP.BRep import BRep_Builder
from OCP.TopoDS import TopoDS_Shell, TopoDS_Solid, TopoDS
from OCP.TopExp import TopExp_Explorer
from OCP.TopAbs import TopAbs_FACE
from OCP.BRepBuilderAPI import BRepBuilderAPI_MakePolygon, BRepBuilderAPI_MakeFace, BRepBuilderAPI_Sewing
from OCP.BRepAlgoAPI import BRepAlgoAPI_Splitter
from OCP.TopTools import TopTools_ListOfShape
from OCP.gp import gp_Pnt, gp_Pln, gp_Dir
M.OUT = HERE
save = M.save
T = 12.7

def faces_of(s):
    sh = s.val().wrapped if hasattr(s, 'val') else s
    out = []; ex = TopExp_Explorer(sh, TopAbs_FACE)
    while ex.More(): out.append(TopoDS.Face_s(ex.Current())); ex.Next()
    return out
def one_solid(faces):
    """One solid whose single shell holds the faces as given (no repair): internal faces and flipped faces are kept."""
    bb = BRep_Builder(); sh = TopoDS_Shell(); bb.MakeShell(sh)
    for f in faces: bb.Add(sh, f)
    so = TopoDS_Solid(); bb.MakeSolid(so); bb.Add(so, sh)
    return cq.Workplane("XY").newObject([cq.Solid(so)])
def poly_face(pts):
    mp = BRepBuilderAPI_MakePolygon()
    for p in pts: mp.Add(gp_Pnt(*p))
    mp.Close(); return BRepBuilderAPI_MakeFace(mp.Wire(), True).Face()
def surface(*polys):
    """Zero-thickness sheet (midsurface export, thicken missing): planar faces sewn into an open shell."""
    sew = BRepBuilderAPI_Sewing(1e-4)
    for p in polys: sew.Add(poly_face(p))
    sew.Perform(); return cq.Workplane("XY").newObject([cq.Shape.cast(sew.SewedShape())])
def partitioned(wp, x, flip_top_side=None):
    """Solid split by the plane x=const, the two halves kept as ONE solid with the internal partition face (merge left an
    internal face, F-71). flip_top_side=+1/-1: also reverse the top face of that half (F-73)."""
    sp = BRepAlgoAPI_Splitter(); a = TopTools_ListOfShape(); a.Append(wp.val().wrapped); sp.SetArguments(a)
    t = TopTools_ListOfShape(); t.Append(BRepBuilderAPI_MakeFace(gp_Pln(gp_Pnt(x,0,0), gp_Dir(1,0,0)), -1000, 1000, -1000, 1000).Face())
    sp.SetTools(t); sp.Build()
    out = []
    for f in faces_of(sp.Shape()):
        if any(f.IsSame(g) for g in out): continue
        c = cq.Face(f).Center(); n = cq.Face(f).normalAt(c)
        if flip_top_side and abs(n.z) > 0.99 and c.z > 0.5 * wp.val().BoundingBox().zmax and (c.x - x) * flip_top_side > 0: f = TopoDS.Face_s(f.Reversed())
        out.append(f)
    return one_solid(out)
def flip_face(wp, pick):
    """Same solid with one face's orientation reversed (bad translator / healed shell, F-73)."""
    out = []
    for f in faces_of(wp):
        out.append(TopoDS.Face_s(f.Reversed()) if pick(cq.Face(f)) else f)
    return one_solid(out)
def xz(pts, y0, y1):
    return cq.Workplane("XZ").polyline(pts).close().extrude(-(y1-y0)).translate((0,y0,0))
def yz(pts, x0, x1):
    return cq.Workplane("YZ").polyline(pts).close().extrude(x1-x0).translate((x0,0,0))
def wedge(a0, a1, z0=-1000, z1=1000, R=1000):
    pts = [(0,0)] + [(R*math.cos(math.radians(a0+(a1-a0)*k/12)), R*math.sin(math.radians(a0+(a1-a0)*k/12))) for k in range(13)]
    return cq.Workplane("XY").polyline(pts).close().extrude(z1-z0).translate((0,0,z0))

# 85 rolled 10in shell whose longitudinal seam was left OPEN 0.8 mm (F-70 new: sheet-metal roll can't close, so the CAD leaves a slot),
#    standing on a 1/2in base; weld the base loop (open by the slot), tacks, degree stitches, inside loop, the seam as a groove
def p85():
    base = box(-250,250,-250,250,0,T)
    sh = pipe(273.1, 6.35, 300).translate((0,0,T)).cut(box(120,150,-0.4,0.4,T-1,T+301))
    save("85_rolled_shell_open_seam", [("Base_1-2", base), ("Shell_10in_rolled_open_seam", sh)])

# 86 1/2in base plate carrying an INTERNAL PARTITION FACE (F-71 new: two bodies merged in one solid, the shared face left inside,
#    edges used by 3 faces) at x=-20, right under the stem root, a lap plate and its plug hole
def p86():
    base = partitioned(box(-150,150,-100,100,0,T), -20)
    stem = box(-100,100,-4.7625,4.7625,T,T+120)
    g = plate("YZ", [(-4.7625,T),(-84.7625,T),(-4.7625,T+100)], 9.525, (40,0,0))
    lap = box(-60,20,50,90,T,T+6.35).cut(rod(16, 10).translate((-20,70,T-1)))
    save("86_internal_partition_face", [("Base_1-2_internal_face", base), ("Stem_3-8", stem), ("Gusset_3-8", g), ("Lap_1-4_plug16", lap)])

# 87 sheet parts sent as ZERO-THICKNESS SURFACES (F-72 new: midsurface / FEA export, thicken missing): a gusset face on the base and
#    against a solid upright, and a 3 mm angle clip as two midsurface faces 1.5 mm off the base and the upright
def p87():
    base = box(-150,150,-100,100,0,T); up = box(-100,100,-4.7625,4.7625,T,T+150)
    gus = surface([(40,4.7625,T),(40,84.7625,T),(40,4.7625,T+100)])
    y0, z0 = -4.7625-1.5, T+1.5
    clip = surface([(-80,y0,z0),(-20,y0,z0),(-20,y0,z0+60),(-80,y0,z0+60)], [(-80,y0,z0),(-80,y0-40,z0),(-20,y0-40,z0),(-20,y0,z0)])
    save("87_zero_thickness_surfaces", [("Base_1-2", base), ("Upright_3-8", up), ("Gusset_surface_0t", gus), ("Clip_midsurface_3mm", clip)])

# 88 curved 1/4in saddle strap lapped on a standing 6in pipe (W-54 new: plug / slot / lap fillet on a curved lap): radial 16 mm plug
#    hole, 16 x 40 slot, curved strap edges and straight side edges welded to the pipe, pipe on a base plate (clean model)
def p88():
    base = box(-150,150,-150,150,0,T); P = pipe(168.3, 7.11, 300).translate((0,0,T))
    st = cq.Workplane("XY").circle(90.5).circle(84.15).extrude(80).translate((0,0,140)).intersect(wedge(-60, 60))
    st = st.cut(along(rod(16, 20), (1,0,0), (78,0,180)))
    sl = cq.Workplane("YZ").slot2D(40, 16, 90).extrude(20).translate((78,0,180)).rotate((0,0,0),(0,0,1),35)
    st = st.cut(sl)
    save("88_curved_strap_plug_slot", [("Base_1-2", base), ("Pipe_6in", P), ("Strap_1-4_curved", st)])

# 89 T with ONE FACE FLIPPED in two solids (F-73 new: mixed face orientation from a bad translator / healed shell): the stem's +y leg
#    face and a round bar's cylinder face point inward; gusset on -y is clean
def p89():
    base = box(-150,150,-100,100,0,T)
    stem = flip_face(box(-100,100,-4.7625,4.7625,T,T+120), lambda f: f.Center().y > 4)
    g = plate("YZ", [(-4.7625,T),(-84.7625,T),(-4.7625,T+100)], 9.525, (40,0,0))
    bar = flip_face(rod(25.4, 80).translate((100,-60,T)), lambda f: f.geomType() == "CYLINDER")
    save("89_flipped_face", [("Base_1-2", base), ("Stem_3-8_flipped_face", stem), ("Gusset_3-8", g), ("Bar_1in_flipped_face", bar)])

# 90 laser-etched PART MARKING modeled as 0.2 mm deep text cuts (F-74 new): "WV-9042" on the base straddling the stem's +y root
#    (letters half under the stem), "G2" on the gusset face 1 mm above its foot edge
def p90():
    base = box(-150,150,-100,100,0,T)
    txt = cq.Workplane("XY").workplane(offset=T).center(-40, 4.7625).text("WV-9042", 10, -0.2, combine=False)
    base = base.cut(txt)
    stem = box(-100,100,-4.7625,4.7625,T,T+120)
    g = plate("YZ", [(-4.7625,T),(-84.7625,T),(-4.7625,T+100)], 9.525, (40,0,0))
    gt = cq.Workplane(cq.Plane(origin=(44.7625,-44,T+5), xDir=(0,-1,0), normal=(1,0,0))).text("G2", 8, -0.2, combine=False)
    g = g.cut(gt)
    save("90_etched_part_marking", [("Base_1-2_marked", base), ("Stem_3-8", stem), ("Gusset_3-8_marked", g)])

# 91 bucket lip: 1-1/2in lip leaning 30 deg (60 deg acute) on a 1in floor, 25 mm multi-pass fillets (W-35 harder); hard-facing the
#    lip's free edge (W-46, not supported: clear refusal); butt plates with the single-V prep modeled on the WRONG SIDE (F-75 new:
#    bevel mirrored to the underside, the top is a closed square butt)
def p91():
    F = 25.4; floor = box(-200,200,-150,150,0,F); s = math.tan(math.radians(30)); h = 150
    lip = xz([(-19.05,F),(19.05,F),(19.05+h*s,F+h),(-19.05+h*s,F+h)], -120, 120)
    v = xz([(-12.933,0),(12.933,0),(0,22.4)], 169, 271)
    A = box(-200,0,170,270,0,F).cut(v); B = box(0,200,170,270,0,F).cut(v)
    save("91_bucket_lip_wrong_side_bevel", [("Floor_1in", floor), ("Lip_1-1-2_30deg", lip), ("Butt_A_1in_V_underside", A), ("Butt_B_1in_V_underside", B)])

# 92 1 m long 7ga panel with two 1/4 x 2in flat-bar stiffeners (W-34: skip / intermittent welding to control distortion;
#    chain, staggered and skip-fill patterns; clean model)
def p92():
    pl = box(-500,500,-150,150,0,4.55)
    b1 = box(-500,500,-83.175,-76.825,4.55,54.55); b2 = box(-500,500,76.825,83.175,4.55,54.55)
    save("92_long_stiffeners_skip", [("Panel_7ga", pl), ("Bar_1-4x2_A", b1), ("Bar_1-4x2_B", b2)])

# 93 sloppy combination: base with an internal partition face at x=0 AND the top face of its +x half flipped (F-71 + F-73), a solid
#    stem across both halves, and a 3 mm angle clip sent as midsurface faces 1.5 mm above the flipped half (F-72)
def p93():
    base = partitioned(box(-150,150,-100,100,0,T), 0, flip_top_side=1)
    stem = box(-100,100,30-4.7625,30+4.7625,T,T+100)
    y0, z0 = -6.0, T+1.5
    clip = surface([(20,y0,z0),(80,y0,z0),(80,y0,z0+50),(20,y0,z0+50)], [(20,y0,z0),(20,y0-40,z0),(80,y0-40,z0),(80,y0,z0)])
    save("93_partition_flipped_midsurface", [("Base_1-2_internal_face_flipped", base), ("Stem_3-8", stem), ("Clip_midsurface_3mm", clip)])

# 94 three 3/8in studs coped to a 12in shell (W-30 harder: studs on a curved surface) whose rolled seam is left open and TAPERED
#    0.3 -> 1.2 mm bottom to top (F-70 harder), on a base plate
def p94():
    base = box(-250,250,-250,250,0,T); R = 161.95
    w = lambda z: 0.15 + 0.45*(z - T)/300
    cut = yz([(-w(T-1),T-1),(w(T-1),T-1),(w(T+301),T+301),(-w(T+301),T+301)], 150, 175)
    sh = pipe(323.9, 9.525, 300).translate((0,0,T)).cut(cut)
    parts = [("Base_1-2", base), ("Shell_12in_open_seam_tapered", sh)]
    for i, a in enumerate((90, 135, 180)):
        d = (math.cos(math.radians(a)), math.sin(math.radians(a)), 0)
        s = along(rod(9.525, 50), d, (d[0]*150, d[1]*150, T+150)).cut(rod(2*R, 320).translate((0,0,T-5)))
        parts.append((f"Stud_3-8_{a}deg", s))
    save("94_studs_on_open_seam_shell", parts)

if __name__ == "__main__":
    for f in [p85,p86,p87,p88,p89,p90,p91,p92,p93,p94]:
        if len(sys.argv)>1 and f.__name__[1:] not in sys.argv[1:]: continue
        try: f()
        except Exception as e: import traceback; traceback.print_exc(); print("FAIL", f.__name__, repr(e))
