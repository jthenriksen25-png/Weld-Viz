# geometry render: g.py name 'keys json' 'params json' 'cams json'
from h import App
import sys, json
name, keys = sys.argv[1], json.loads(sys.argv[2]); params = json.loads(sys.argv[3]) if len(sys.argv)>3 else {}
cams = json.loads(sys.argv[4])
a=App(1100,800); a.demo()
r=a.ev("""(([keys,params])=>{const {S,core}=__weld; const w=core.newWeld(params.type||'fillet'); S.welds.push(w); w.chainKeys=keys; if(params.flip) w.flip=true; if(params.reverse) w.reverse=true; Object.assign(w.params,params); core.rebuildWeld(w); w.dims=!!params.dims; core.updateWeldDims(w); const g=w.mesh&&w.mesh.geometry; if(g) g.computeBoundingBox(); return JSON.stringify({st:w.stats,err:w.errors,bb:g?[g.boundingBox.min.toArray().map(v=>+v.toFixed(1)),g.boundingBox.max.toArray().map(v=>+v.toFixed(1))]:null})})""",[keys,params])
print(name, r)
from PIL import Image
ims=[]
for i,(pos,tgt) in enumerate(cams):
    a.cam(pos,tgt); a.pg.screenshot(path=f'/tmp/g_{name}{i}.png', clip={'x':300,'y':42,'width':800,'height':700 if 1==0 else 700})
    ims.append(Image.open(f'/tmp/g_{name}{i}.png'))
W=Image.new('RGB',(800*min(len(ims),3),700*((len(ims)+2)//3)),'white')
for i,im in enumerate(ims): W.paste(im,((i%3)*800,(i//3)*700))
W.save(f'/tmp/g_{name}.png')
if a.logs: print('\n'.join(a.logs))
a.close()
