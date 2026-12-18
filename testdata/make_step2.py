import cadquery as cq, math
base = cq.Workplane("XY").box(300, 200, 12, centered=(True, True, False))
# L-shaped bent wall (two 90° arms) on the base, plan view in XY
pts=[(-120,-80),(0,-80),(0,-74),(-114,-74),(-114,60),(-120,60)]
lw = cq.Workplane("XY").workplane(offset=12).polyline(pts).close().extrude(50)
# leaning plate: 60 deg from the base -> 120 deg joint on one side. profile in YZ, extruded along X
w=8/math.sin(math.radians(60)); h=60; sh=h/math.tan(math.radians(60))
prof=[(0,0),(w,0),(w+sh,h),(sh,h)]
lean = cq.Workplane("YZ").workplane(offset=40).polyline(prof).close().extrude(90).translate((0,-10,12))
asm = cq.Assembly(name="Angles")
asm.add(base,name="Base",color=cq.Color(.55,.58,.62)); asm.add(lw,name="Bent",color=cq.Color(.2,.45,.8)); asm.add(lean,name="Lean",color=cq.Color(.8,.3,.25))
asm.save("testdata/angles.step"); print("ok")
