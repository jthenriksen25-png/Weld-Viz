"""Stress cycle 4 (2026-12-23): generic OEM-style weldment test parts with POORLY MODELED CAD (original designs, no customer data).
Run: python3 testdata/oem/cycle-2026-12-23/make_cycle.py [35 36 ...]  (CadQuery 2.x). Units mm.
Uses the helpers in ../make_oem.py plus raw OCC to build the broken geometry the way sloppy CAD exports it
(one solid overlapping itself, unsewn faces, open shells, triangle-mesh bodies, reversed solids). See README.md."""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
import make_oem as M
from make_oem import cq, box, pipe, rod, along, plate, bent
from OCP.BRep import BRep_Builder
from OCP.TopoDS import TopoDS_Shell, TopoDS_Solid, TopoDS, TopoDS_Compound
from OCP.TopExp import TopExp_Explorer
from OCP.TopAbs import TopAbs_FACE
from OCP.BRepBuilderAPI import BRepBuilderAPI_MakePolygon, BRepBuilderAPI_MakeFace, BRepBuilderAPI_Sewing
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.BRep import BRep_Tool
from OCP.TopLoc import TopLoc_Location
from OCP.gp import gp_Pnt
M.OUT = HERE
save = M.save

def faces_of(*shapes):
    out = []
    for s in shapes:
        sh = s.val().wrapped if hasattr(s, 'val') else s
        ex = TopExp_Explorer(sh, TopAbs_FACE)
        while ex.More(): out.append(TopoDS.Face_s(ex.Current())); ex.Next()
    return out
def one_solid(faces):
    """One solid whose single shell holds all the faces as given: no boolean, no sewing (overlaps and open seams are kept)."""
    bb = BRep_Builder(); sh = TopoDS_Shell(); bb.MakeShell(sh)
    for f in faces: bb.Add(sh, f)
    so = TopoDS_Solid(); bb.MakeSolid(so); bb.Add(so, sh)
    return cq.Workplane("XY").newObject([cq.Solid(so)])
def poly_face(pts):
    mp = BRepBuilderAPI_MakePolygon()
    for p in pts: mp.Add(gp_Pnt(*p))
    mp.Close(); return BRepBuilderAPI_MakeFace(mp.Wire(), True).Face()
def box_faces(x0,x1,y0,y1,z0,z1, skip=(), shift={}):
    """6 separate planar faces of a box, each with its OWN edges (unsewn). skip: face names to leave out (open shell);
    shift: face name -> (dx,dy,dz) moves that face (translator gap)."""
    P = lambda x,y,z: (x,y,z)
    F = {'-x':[P(x0,y0,z0),P(x0,y0,z1),P(x0,y1,z1),P(x0,y1,z0)], '+x':[P(x1,y0,z0),P(x1,y1,z0),P(x1,y1,z1),P(x1,y0,z1)],
         '-y':[P(x0,y0,z0),P(x1,y0,z0),P(x1,y0,z1),P(x0,y0,z1)], '+y':[P(x0,y1,z0),P(x0,y1,z1),P(x1,y1,z1),P(x1,y1,z0)],
         '-z':[P(x0,y0,z0),P(x0,y1,z0),P(x1,y1,z0),P(x1,y0,z0)], '+z':[P(x0,y0,z1),P(x1,y0,z1),P(x1,y1,z1),P(x0,y1,z1)]}
    out = []
    for k, pts in F.items():
        if k in skip: continue
        d = shift.get(k, (0,0,0)); out.append(poly_face([(a+d[0],b+d[1],c+d[2]) for a,b,c in pts]))
    return out
def mesh_solid(wp, tol=0.05, ang=0.2):
    """STL -> STEP style conversion: every triangle its own planar face, sewn back into a solid."""
    sh = wp.val().wrapped; BRepMesh_IncrementalMesh(sh, tol, False, ang, True)
    sew = BRepBuilderAPI_Sewing(1e-4); n = 0
    for f in faces_of(wp):
        loc = TopLoc_Location(); tri = BRep_Tool.Triangulation_s(f, loc)
        if tri is None: continue
        tr = loc.Transformation(); rev = f.Orientation() == 1
        for i in range(1, tri.NbTriangles()+1):
            a, b, c = tri.Triangle(i).Get()
            if rev: b, c = c, b
            P = [tri.Node(j).Transformed(tr) for j in (a, b, c)]
            sew.Add(poly_face([(p.X(), p.Y(), p.Z()) for p in P])); n += 1
    sew.Perform(); shell = TopoDS.Shell_s(sew.SewedShape()) if sew.SewedShape().ShapeType() == 3 else None
    if shell is None:
        ex = TopExp_Explorer(sew.SewedShape(), 3); from OCP.TopAbs import TopAbs_SHELL
        ex = TopExp_Explorer(sew.SewedShape(), TopAbs_SHELL); shell = TopoDS.Shell_s(ex.Current())
    bb = BRep_Builder(); so = TopoDS_Solid(); bb.MakeSolid(so); bb.Add(so, shell)
    print('  mesh faces', n); return cq.Workplane("XY").newObject([cq.Solid(so)])

T10 = 3.42  # 10ga
# 35 hemmed-back tabs on a 10ga wall bracket (F-43, F-44), each extruded from one self-overlapping profile (one solid, no
#    repair): hem A runs 0.1 mm INTO its own wall, hem B lies exactly flush on it (coincident faces). No edge where the hem
#    bottom meets the wall: that line is the weld.
def hem_body(prof, x0, x1):
    """Extrude a sheet-metal profile (y,z) along x as ONE solid, without any validity repair: a hem that runs into (or lies
    flush on) its own wall stays overlapping, like a sloppy sheet-metal export."""
    from OCP.BRepPrimAPI import BRepPrimAPI_MakePrism
    from OCP.gp import gp_Vec
    f = poly_face([(x0, y, z) for y, z in prof])
    return cq.Workplane("XY").newObject([cq.Solid(BRepPrimAPI_MakePrism(f, gp_Vec(x1-x0, 0, 0)).Shape())])
def p35():
    t = T10; base = box(-150,150,-100,100,0,12.7)
    foot = [(60,12.7),(60,12.7+t),(t,12.7+t),(t,150)]
    # A: hem folded back over the wall top, its inner face 0.1 mm INSIDE the wall (profile crosses itself at the hem bottom)
    A = hem_body(foot + [(-t+0.1,150),(-t+0.1,100),(0.1,100),(0.1,150-t),(0,150-t),(0,12.7)], -130, -20)
    # B: hem lying exactly flush on the wall back face (coincident faces in one solid); bottom edge cut S-shaped
    # B: hem lying exactly flush on the wall back face (coincident faces in one solid, profile folds back on itself)
    B = hem_body(foot + [(-t,150),(-t,100),(0,100),(0,150-t),(0,12.7)], 0, 130)
    body = one_solid(faces_of(A) + faces_of(B))
    save("35_doubled_tabs_one_body", [("Base", base), ("Bracket_doubled_tabs_10ga", body)])

# 36 formed tray, 12ga, one body, all 4 corners closed "origami" style (F-45): walls touch at the inside corner, 3 mm V seam
#    on the outside, round 12 mm relief hole at each corner wrapping the floor and wall bends (F-46). Divider welded inside.
def p36():
    t, R, H = 2.66, 2.66, 60
    U1 = bent([(-75+t/2,H),(-75+t/2,t/2),(75-t/2,t/2),(75-t/2,H)], t, R, 200, "YZ")
    U2 = bent([(-100+t/2,H),(-100+t/2,t/2),(100-t/2,t/2),(100-t/2,H)], t, R, 150, "XZ")
    tray = U1.union(U2); a = 3/math.sqrt(2)
    for sx in (1,-1):
        for sy in (1,-1):
            Pi = (sx*(100-t), sy*(75-t)); A = (sx*(100-a), sy*75); B = (sx*100, sy*(75-a))
            A2 = (Pi[0]+(A[0]-Pi[0])*4, Pi[1]+(A[1]-Pi[1])*4); B2 = (Pi[0]+(B[0]-Pi[0])*4, Pi[1]+(B[1]-Pi[1])*4)
            wedge = cq.Workplane("XY").polyline([Pi, A2, (sx*112, sy*87), B2]).close().extrude(H+5).translate((0,0,5))
            ax = cq.Vector(sx, sy, 1).normalized()
            hole = along(rod(12, 40).translate((0,0,-20)), ax.toTuple(), (sx*(100-2.2), sy*(75-2.2), 2.2))
            tray = tray.cut(wedge).cut(hole)
    div = plate("YZ", [(-(75-t-0.5)+8,t),((75-t-0.5)-8,t),((75-t-0.5),t+8),((75-t-0.5),45),(-(75-t-0.5),45),(-(75-t-0.5),t+8)], 3.42)
    save("36_origami_tray_closed_corners", [("Tray_12ga_one_body", tray), ("Divider_10ga", div)])

# 37 sliver faces on the weld edge (F-47), 0.05 mm web left under a mis-placed mouse hole (F-26), base made of two plates
#    butted with a 1.5 mm seam that a rib crosses (W-49, new)
def p37():
    bA = box(-150,-0.75,-75,75,0,10); bB = box(0.75,150,-75,75,0,10)
    rib1 = box(-140,-20,-45,-35,10,90).union(box(-140,-60,-45.05,-45,10,10.2))      # 0.2 mm strip face, 0.05 mm proud
    rib1 = rib1.union(box(-60,-20,-35,-34.9,10,90))                                  # second cut 0.1 mm off: step in the other side
    rib2 = box(-100,100,35,45,10,90).cut(cq.Workplane("XZ").center(50,30.05).circle(20).extrude(-50,both=True))  # web 0.05 under hole
    save("37_sliver_faces_web_seam", [("Base_A", bA), ("Base_B", bB), ("Rib_sliver", rib1), ("Rib_mousehole_web", rib2)])

# 38 10 mm wireform under 4 mm sheet tabs (F-48): each tab rests on the wire at the tab's EDGE (wire centre 2 mm / 3 mm
#    forward of the edge); wire lying on a 1/4in base plate (flare-bevel)
def p38():
    base = box(-160,160,-80,80,0,6.35); zc = 6.35+5
    wire = along(rod(10,300), (1,0,0), (-150,0,zc))
    def br(x, fwd):
        zb = zc + math.sqrt(25-fwd**2)
        return bent([(-fwd, zb+2), (-42, zb+2), (-42, 6.35)], 4, 4, 60, "YZ", (x,0,0))
    save("38_wire_under_tab_edges", [("Base", base), ("Wire_10", wire), ("Bracket_fwd2", br(90, 2)), ("Bracket_fwd3", br(-90, 3))])

# 39 gusset pushed 1.5 mm into a formed 7ga angle, across the bend radius (F-49): weld lines are body/body intersections only
def p39():
    t = 4.55
    ang = bent([(120,t/2),(t/2,t/2),(t/2,120)], t, t, 100, "YZ")
    g = plate("YZ", [(t-1.5,t-1.5),(90,t-1.5),(t-1.5,90)], 9.5)
    base = box(-80,80,-20,140,-12.7,0)
    save("39_gusset_into_bend", [("Base", base), ("Angle_7ga", ang), ("Gusset_pushed_in", g)])

# 40 weldment fused into ONE solid (F-50): base + upright + 2 sniped gussets merged on export; plus a separate gusset whose
#    solid is REVERSED (inside-out normals from a translator, F-54 new)
def p40():
    base = box(-150,150,-120,120,0,12.7); up = box(-100,100,-6.35,6.35,12.7,150)
    gp = lambda x, s: plate("YZ", [(s*6.35,27.7),(s*6.35,112.7),(s*106.35,12.7),(s*21.35,12.7)], 9.5, (x,0,0))
    fused = base.union(up).union(gp(-60,1)).union(gp(60,1))
    inv = gp(0,-1).val().wrapped.Reversed()
    save("40_fused_weldment_reversed_gusset", [("Weldment_fused", fused), ("Gusset_reversed", cq.Workplane("XY").newObject([cq.Solid(inv)]))])

# 41 leaky STEP (F-51): upright A is 6 unsewn faces (every edge doubled), its +y face shifted 0.02 mm; upright B is an open
#    shell, top face missing (F-35)
def p41():
    base = box(-150,150,-80,80,0,10)
    A = one_solid(box_faces(-120,-20,-5,5,10,90, shift={'+y':(0,0.02,0)}))
    B = one_solid(box_faces(20,120,-5,5,10,90, skip=('+z',)))
    save("41_leaky_and_open_shell", [("Base", base), ("Upright_unsewn", A), ("Upright_open_shell", B)])

# 42 mesh-converted bodies (F-52): base plate, 2in pipe boss and a rib, every triangle a face (STL -> STEP)
def p42():
    base = mesh_solid(box(-125,125,-75,75,0,10))
    p = mesh_solid(pipe(60.3,3.91,80).translate((-60,0,10)), 0.08, 0.15)
    rib = mesh_solid(box(20,110,-5,5,10,70))
    save("42_mesh_converted", [("Base_mesh", base), ("Pipe_2in_mesh", p), ("Rib_mesh", rib)])

# 43 10ga angle whose flange stops with NO bend relief, 1 mm bulge at the bend end (F-13); plug holes in its leg, one a blind
#    cut that leaves a 0.1 mm skin (F-53 new); 10ga channel with 8 mm flanges (only 1.2 mm flat past the bend, F-17)
def p43():
    t = T10; base = box(-150,150,-100,100,0,12.7)
    L = bent([(60,12.7+t/2),(t/2,12.7+t/2),(t/2,60)], t, t, 80, "YZ", (-100,0,0))
    L = L.union(box(-60,-10,0,60,12.7,12.7+t))
    c = (2*t, 12.7+2*t); n = (-math.sqrt(.5), -math.sqrt(.5)); pt = (c[0]+n[0]*(2*t), c[1]+n[1]*(2*t))
    L = L.union(cq.Workplane("XY").sphere(2.5).translate((-60, pt[0]-1.5*n[0], pt[1]-1.5*n[1])))
    L = L.cut(rod(12,10).translate((-35,30,10))).cut(rod(12,t-0.1).translate((-120,30,12.7+0.1)))
    ch = bent([(-30+t/2,12.7),(-30+t/2,12.7+8-t/2),(30-t/2,12.7+8-t/2),(30-t/2,12.7)], t, t, 100, "YZ", (90,0,0))
    save("43_no_relief_blind_hole_short_flange", [("Base", base), ("Angle_no_relief_10ga", L), ("Channel_short_flange", ch)])

# 44 shop features: built-up beam, flange butt splice (3 mm opening, welded both sides W-39) under a R20 weld access hole
#    in the web (W-36); 3/4in stem with a 45 deg bevel 10 deep (PJP) + fillet reinforcement (W-23)
def p44():
    fA = box(-300,-1.5,-100,100,0,16); fB = box(1.5,300,-100,100,0,16)
    web = box(-300,300,-5,5,16,266).cut(cq.Workplane("XZ").center(0,16).circle(20).extrude(10,both=True))
    bp = box(-150,150,150,300,0,25)
    stem = plate("YZ", [(206,25),(215,25),(225,35),(225,175),(206,175)], 200)
    save("44_beam_splice_access_hole_pjp", [("Flange_A", fA), ("Flange_B", fB), ("Web", web), ("Base_3-4", bp), ("Stem_bevel_PJP", stem)])

if __name__ == "__main__":
    for f in [p35,p36,p37,p38,p39,p40,p41,p42,p43,p44]:
        if len(sys.argv)>1 and f.__name__[1:] not in sys.argv[1:]: continue
        try: f()
        except Exception as e: import traceback; traceback.print_exc(); print("FAIL", f.__name__, repr(e))
