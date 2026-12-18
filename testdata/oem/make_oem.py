"""Generic OEM-style weldment test parts (original designs, not customer parts).
Run: python3 testdata/oem/make_oem.py  -> testdata/oem/*.step   (CadQuery 2.8)
Units mm. Sheet: 10ga=3.42, 7ga=4.55. Pipe sizes are NPS sch40 ODs."""
import cadquery as cq, math, os
OUT = os.path.dirname(os.path.abspath(__file__))
NEAR = cq.selectors.NearestToPointSelector
STEEL=cq.Color(.55,.58,.62); BLUE=cq.Color(.2,.45,.8); RED=cq.Color(.8,.3,.25)
GREEN=cq.Color(.3,.65,.35); ORANGE=cq.Color(.9,.55,.15); PURPLE=cq.Color(.55,.35,.75)
COLS=[STEEL,BLUE,RED,GREEN,ORANGE,PURPLE]

def box(x0,x1,y0,y1,z0,z1):
    return cq.Workplane("XY").box(x1-x0,y1-y0,z1-z0).translate(((x0+x1)/2,(y0+y1)/2,(z0+z1)/2))
def pipe(od,wall,L):  # axis +Z, z 0..L
    return cq.Workplane("XY").circle(od/2).circle(od/2-wall).extrude(L)
def rod(d,L): return cq.Workplane("XY").circle(d/2).extrude(L)
def hss(b,t,L):       # square tube, axis +Z, centered, corner R 2t / t
    o=cq.Workplane("XY").rect(b,b).extrude(L).edges("|Z").fillet(2*t)
    i=cq.Workplane("XY").rect(b-2*t,b-2*t).extrude(L).edges("|Z").fillet(t)
    return o.cut(i)
def along(s,d,origin=(0,0,0)):  # rotate a +Z-axis part so its axis points along d, move to origin
    d=cq.Vector(*d).normalized(); z=cq.Vector(0,0,1); ax=z.cross(d)
    if ax.Length>1e-9: s=s.rotate((0,0,0),ax.toTuple(),math.degrees(math.acos(max(-1,min(1,z.dot(d))))))
    elif d.z<0: s=s.rotate((0,0,0),(1,0,0),180)
    return s.translate(origin)
def plate(plane,pts,t,origin=(0,0,0),holes=()):  # laser-cut profile, thickness t centered on plane
    w=cq.Workplane(cq.Plane.named(plane,origin)).polyline(pts).close().extrude(t/2,both=True)
    for (x,y,d) in holes:
        w=w.cut(cq.Workplane(cq.Plane.named(plane,origin)).center(x,y).circle(d/2).extrude(t,both=True))
    return w
def bent(pts,t,r,w,plane="XY",origin=(0,0,0)):
    """Press-brake part: centerline pts (2D), thickness t, inside radius r, width w (extruded both ways)."""
    P=[cq.Vector(x,y,0) for x,y in pts]; n=len(P)
    def lft(d): return cq.Vector(-d.y,d.x,0)
    L=[];R=[];turn=[0]*n
    for i in range(n):
        if i==0: m=lft((P[1]-P[0]).normalized())*(t/2)
        elif i==n-1: m=lft((P[i]-P[i-1]).normalized())*(t/2)
        else:
            d1=(P[i]-P[i-1]).normalized(); d2=(P[i+1]-P[i]).normalized()
            n1,n2=lft(d1),lft(d2); b=(n1+n2).normalized(); m=b*(t/2/b.dot(n1))
            turn[i]=d1.x*d2.y-d1.y*d2.x
        L.append(P[i]+m); R.append(P[i]-m)
    pl=cq.Plane.named(plane,origin)
    s=cq.Workplane(pl).polyline([(v.x,v.y) for v in L+R[::-1]]).close().extrude(w/2,both=True)
    for i in range(1,n-1):
        ins,out=(L,R) if turn[i]>0 else (R,L)
        s=s.edges(NEAR(pl.toWorldCoords((ins[i].x,ins[i].y,0)).toTuple())).fillet(r)
        s=s.edges(NEAR(pl.toWorldCoords((out[i].x,out[i].y,0)).toTuple())).fillet(r+t)
    return s
def save(name,parts):
    a=cq.Assembly(name=name)
    for i,(nm,s) in enumerate(parts): a.add(s,name=nm,color=COLS[i%len(COLS)])
    a.export(os.path.join(OUT,name+".step")); print("ok",name)

# 01 press-brake channel on base plate, gussets with gaps (need filler)
def p01():
    t=4.55; base=box(-200,200,-125,125,0,12.7)
    ch=bent([(-50,12.7),(-50,87.7),(50,87.7),(50,12.7)],t,t,300,"YZ")
    y0=50+t/2
    g1=plate("YZ",[(y0+2+15,12.7),(y0+2+80,12.7),(y0+2,72.7),(y0+2,12.7+15)],9.5,(0,0,0))   # 2 mm gap to channel
    g2=plate("YZ",[(y0+15,15.7),(y0+80,15.7),(y0,75.7),(y0,15.7+15)],9.5,(100,0,0))         # touches channel, 3 mm off base
    g3=plate("YZ",[(-y0-15,12.7),(-y0-80,12.7),(-y0-3,72.7),(-y0-3,12.7+15)],9.5,(-60,0,0)) # 3 mm gap, other side
    save("01_channel_gusset_gaps",[("Base",base),("Channel_7ga",ch),("Gusset_gap2",g1),("Gusset_raised3",g2),("Gusset_gap3",g3)])

# 02 4in pipe column on base plate, 4 coped gussets
def p02():
    R=114.3/2; base=box(-125,125,-125,125,0,19).faces(">Z").workplane().rarray(190,190,2,2).hole(22)
    col=pipe(114.3,6.02,350).translate((0,0,19)); cyl=rod(114.3,400)
    parts=[("BasePlate",base),("Pipe_4in",col)]
    for k in range(4):
        g=plate("XZ",[(R-10,19+15),(R-10+15,19),(120,19),(120,40),(R-10,19+130)],12.7).cut(cyl)
        parts.append((f"Gusset{k+1}",g.rotate((0,0,0),(0,0,1),90*k+45)))
    save("02_pipe_column_gussets",parts)

# 03 pipe lying on a plate (flare bevel along tangent line) + recessed end disc inside the pipe
def p03():
    od,w=88.9,5.49; base=box(-200,200,-100,100,0,9.5)
    p=along(pipe(od,w,350),(1,0,0),(-175,0,9.5+od/2))
    disc=along(rod(od-2*w-1,6.35),(1,0,0),(175-5-6.35,0,9.5+od/2))
    save("03_pipe_on_plate_flare",[("Plate",base),("Pipe_3in",p),("EndDisc_recessed",disc)])

# 04 saddle tees: centered, eccentric and tangent-flush branches on a 4in header
def p04():
    H=114.3; hdr=along(pipe(H,6.02,500),(1,0,0),(-250,0,0)); cyl=along(rod(H,600),(1,0,0),(-300,0,0))
    b1=pipe(60.3,3.91,200).translate((-140,0,0)).cut(cyl)
    b2=pipe(48.3,3.68,180).translate((140,25,0)).cut(cyl)
    b3=pipe(33.4,3.38,160).translate((10,H/2-33.4/2,0)).cut(cyl)
    save("04_saddle_tees",[("Header_4in",hdr),("Branch_2in",b1),("Branch_1.5in_ecc25",b2),("Branch_1in_flush",b3)])

# 05 45-degree lateral 2in into 3in
def p05():
    hdr=along(pipe(88.9,5.49,500),(1,0,0),(-250,0,0)); cyl=along(rod(88.9,600),(1,0,0),(-300,0,0))
    lat=pipe(60.3,3.91,300).rotate((0,0,0),(0,1,0),45).cut(cyl)
    save("05_lateral_45",[("Header_3in",hdr),("Lateral_2in",lat)])

# 06 pipe through an oversize laser-cut hole at 30 deg (elliptical gap weld both sides)
def p06():
    d=(math.sin(math.radians(30)),0,math.cos(math.radians(30)))
    c=(0,0,6.35); start=tuple(c[i]-150*d[i] for i in range(3))
    p=along(pipe(73.0,5.16,300),d,start)
    hole=along(rod(73.0+3,400),d,tuple(c[i]-200*d[i] for i in range(3)))
    pl=box(-125,125,-125,125,0,12.7).cut(hole)
    save("06_pipe_through_plate_30deg",[("Plate_hole_gap1.5",pl),("Pipe_2.5in",p)])

# 07 HSS frame: mitred corner with 2 mm root gap + coped diagonal brace
def p07():
    b,t=50.8,4.76; big=4000
    def half(ang,d): return cq.Workplane("XY").box(big,big,big).translate((big/2+d,0,0)).rotate((0,0,0),(0,0,1),ang)
    A=along(hss(b,t,450),(1,0,0),(-50,0,0)).intersect(half(-45,1))
    B=along(hss(b,t,350),(0,1,0),(0,-50,0)).intersect(half(135,1))
    v=cq.Vector(-250,200,0); u=v.normalized(); p0=cq.Vector(250,0,0)-u*60
    C=along(hss(b,t,v.Length+120),u.toTuple(),p0.toTuple())
    C=C.cut(box(-100,500,-100,b/2,-100,100)).cut(box(-100,b/2,-100,400,-100,100))
    save("07_hss_miter_gap_brace",[("HSS_A",A),("HSS_B",B),("HSS_brace",C)])

# 08 rolled shell with curved-edge ribs (one with tapered gap) and intercostal flat bars
def p08():
    Ri,t=400,6.35; Ro=Ri+t
    def ring(r0,r1,L,x0,ang,cy=0.0,cz=0.0):
        a=cq.Workplane("YZ",origin=(x0,0,0)).center(cy,cz).circle(r1).circle(r0).extrude(L)
        s=math.radians(ang); K=2000
        wedge=cq.Workplane("YZ",origin=(x0-1,0,0)).polyline([(0,0),(-K*math.sin(s),K*math.cos(s)),(0,K),(K*math.sin(s),K*math.cos(s))]).close().extrude(L+2)
        return a.intersect(wedge)
    shell=ring(Ri,Ro,600,0,89)
    r1=ring(Ro,Ro+90,9.5,100-4.75,50); r2=ring(Ro,Ro+90,9.5,300-4.75,50)
    r3=ring(Ro+2,Ro+92,9.5,500-4.75,50,cy=1.9)   # gap ~0.5..3.5 mm along the arc
    cyl=cq.Workplane("YZ",origin=(-10,0,0)).circle(Ro).extrude(700)
    def bar(x0,x1):
        s=math.radians(30); return plate("XZ",[(x0,Ro-20),(x1,Ro-20),(x1,Ro+60),(x0,Ro+60)],9.5).rotate((0,0,0),(1,0,0),-30).cut(cyl)
    save("08_rolled_shell_ribs",[("Shell_R400",shell),("Rib1",r1),("Rib2",r2),("Rib3_tapergap",r3),
         ("FlatBar_a",bar(100+4.75+2,300-4.75-2)),("FlatBar_b",bar(300+4.75+2,500-4.75-2))])

# 09 rolled S-curve wall on base + tab-and-slot plate (tabs through base, 0.5 mm slot clearance)
def p09():
    t=3.42; base=box(-240,240,-160,160,0,12.7)
    def arc(cx,up):
        a=cq.Workplane("XY").center(cx,0).circle(100+t/2).circle(100-t/2).extrude(120).translate((0,0,12.7))
        return a.intersect(box(cx-150,cx+150,0 if up else -150,150 if up else 0,0,200))
    s=arc(-100,True).union(arc(100,False))
    yp=135; prof=[(-150,12.7),(-110,12.7),(-110,0),(-80,0),(-80,12.7),(-15,12.7),(-15,0),(15,0),(15,12.7),(80,12.7),(80,0),(110,0),(110,12.7),(150,12.7),(150,112.7),(-150,112.7)]
    tp=plate("XZ",prof,9.5,(0,yp,0))
    for x in (-95,0,95): base=base.cut(box(x-15.5,x+15.5,yp-5.25,yp+5.25,-1,14))
    save("09_scurve_wall_tab_slot",[("Base",base),("S_wall_10ga",s),("TabSlot_plate",tp)])

# 10 flare-bevel / flare-V joints: V-angle and formed channel on plate, round bars
def p10():
    t=3.42; base=box(-200,200,-160,160,0,12.7)
    v=bent([(-45,45),(0,0),(45,45)],t,t,300,"YZ")
    v=v.translate((0,-70,12.7-v.val().BoundingBox().zmin))
    c=bent([(110,12.7+t/2),(40,12.7+t/2),(40,92.7-t/2),(110,92.7-t/2)],t,t,300,"YZ")
    rb1=along(rod(25.4,300),(1,0,0),(-150,-140,12.7+12.7)); rb2=along(rod(25.4,300),(1,0,0),(-150,-140+25.4,12.7+12.7))
    save("10_flare_bevel_joints",[("Base",base),("V_angle_10ga",v),("Channel_10ga",c),("RoundBar1",rb1),("RoundBar2",rb2)])

# 11 lifting lugs coped to a 6in pipe (across and along the axis) + slip-on flange with ID gap
def p11():
    od=168.3; p=along(pipe(od,7.11,600),(1,0,0)); cyl=along(rod(od,700).rotate((0,0,0),(0,0,1),7),(1,0,0),(-50,0,0))
    def lug(plane,x):
        w=cq.Workplane(cq.Plane.named(plane,(x,0,0))).moveTo(-60,0).lineTo(60,0).lineTo(60,150).threePointArc((0,210),(-60,150)).close().extrude(12.7,both=True)
        w=w.cut(cq.Workplane(cq.Plane.named(plane,(x,0,0))).center(0,150).circle(20).extrude(20,both=True))
        return w.cut(cyl)
    def lug_along(x):  # built across, turned 90 deg, then coped (XZ-plane solids would not cut here)
        w=cq.Workplane("YZ").moveTo(-60,0).lineTo(60,0).lineTo(60,150).threePointArc((0,210),(-60,150)).close().extrude(12.7,both=True)
        w=w.cut(cq.Workplane("YZ").center(0,150).circle(20).extrude(20,both=True))
        return w.rotate((0,0,0),(0,0,1),90).translate((x,0,0)).cut(cyl)
    fl=cq.Workplane("YZ",origin=(594-25.4,0,0)).circle(140).circle(od/2+1.5).extrude(25.4)
    for k in range(8):
        a=math.radians(22.5+45*k); fl=fl.cut(along(rod(22,60),(1,0,0),(560,115*math.cos(a),115*math.sin(a))))
    save("11_pipe_lugs_flange",[("Pipe_6in",p),("Lug_across",lug("YZ",150)),("Lug_along",lug_along(380)),("Flange_IDgap1.5",fl)])

# 12 cluster: square tube coped to round pipe, round-bar brace coped to both
def p12():
    od=88.9; col=pipe(od,5.49,500); cyl=rod(od,600).translate((0,0,-50))
    tube=along(hss(50.8,4.76,350),(1,0,0),(0,0,250)).cut(cyl)
    a=cq.Vector(250,0,250+25.4); b=cq.Vector(0,0,450); u=(b-a).normalized()
    bar=along(rod(25.4,(b-a).Length+60),u.toTuple(),(a-u*30).toTuple()).cut(cyl).cut(box(-10,360,-30,30,200,250+25.4))
    save("12_tube_to_pipe_cluster",[("Pipe_3in",col),("HSS_2x2_coped",tube),("RoundBar_brace",bar)])

# 13 press-brake tray with open (relieved) corners to close by welding + gapped divider
def p13():
    t,r,H=3.42,3.42,60
    u=bent([(-150,H),(-150,0),(150,0),(150,H)],t,r,188,"XZ")
    e1=bent([(80,0),(100,0),(100,H)],t,r,2*146.29,"YZ")
    e2=bent([(-80,0),(-100,0),(-100,H)],t,r,2*146.29,"YZ")
    tray=u.union(e1).union(e2)
    e=100-t/2-1.5; dv=plate("YZ",[(-e+8,t/2),(e-8,t/2),(e,t/2+8),(e,40),(40,50),(-40,50),(-e,40),(-e,t/2+8)],6.35)   # corner clips clear the bend radii
    save("13_formed_tray_open_corners",[("Tray_10ga",tray),("Divider_gap1.5",dv)])

if __name__=="__main__":
    import sys
    for f in [p01,p02,p03,p04,p05,p06,p07,p08,p09,p10,p11,p12,p13]:
        if len(sys.argv)>1 and f.__name__[1:] not in sys.argv[1:]: continue
        try: f()
        except Exception as e: print("FAIL",f.__name__,repr(e))
