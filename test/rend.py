# usage: rend.py '<json chain keys>' prefix '<json params>' [cams json]
from playwright.sync_api import sync_playwright
import sys, json
keys=sys.argv[1]; pre=sys.argv[2]; params=sys.argv[3] if len(sys.argv)>3 else '{}'
cams=json.loads(sys.argv[4]) if len(sys.argv)>4 else [[[-20,100,60],[-55,78,4]],[[-40,90,25],[-55,80,2]],[[10,70,50],[-55,70,4]],[[-30,95,-45],[-55,80,2]],[[20,110,0],[-55,80,0]]]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    pg = b.new_page(viewport={'width':1000,'height':750})
    pg.on('console', lambda m: print('C:', m.text) if m.type in ('error','warning') else None)
    pg.goto('file:///home/claude/weldviz/dist/weld-visualizer.html')
    pg.click('text=Demo'); pg.wait_for_function("document.querySelector('#overlay').hidden===true", timeout=60000)
    r=pg.evaluate("""(([keys,params])=>{const {S,core}=__weld; if(params.__d!=null) globalThis.__dDelta=params.__d; if(params.__it!=null) globalThis.__dIt=params.__it; if(params.__sm!=null) globalThis.__dSm=params.__sm; const w=core.newWeld(params.type||'fillet'); S.welds.push(w); w.chainKeys=keys; Object.assign(w.params,params); core.rebuildWeld(w); w.dims=false; core.updateWeldDims(w);
      const g=w.mesh?w.mesh.geometry:null; if(g) g.computeBoundingBox(); return JSON.stringify({st:w.stats,err:w.errors,bb:g?[g.boundingBox.min.toArray().map(v=>+v.toFixed(2)),g.boundingBox.max.toArray().map(v=>+v.toFixed(2))]:null})})""",[json.loads(keys),json.loads(params)])
    print(r)
    for i,(pos,tgt) in enumerate(cams):
        pg.evaluate("(([p,t])=>{const c=__weld.core; c.camera.position.set(...p); c.controls.target.set(...t); c.controls.update(); })",[pos,tgt]); pg.wait_for_timeout(400)
        pg.screenshot(path=f'/tmp/{pre}{i}.png', clip={'x':300,'y':42,'width':700,'height':700})
    b.close()
