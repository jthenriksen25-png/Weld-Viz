from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    pg = b.new_page(viewport={'width':1500,'height':900})
    logs=[]
    pg.on('console', lambda m: logs.append(m.type+': '+m.text) if m.type=='error' else None)
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
    pg.goto('file:///home/claude/weldviz/dist/weld-visualizer.html')
    pg.click('text=Demo'); pg.wait_for_function("document.querySelector('#overlay').hidden===true", timeout=60000)
    pg.evaluate("""window.fc=(f)=>[...__weld.S.chainsByKey.values()].filter(c=>{const P=[];for(let i=0;i<c.n;i++)P.push([c.pts[3*i],c.pts[3*i+1],c.pts[3*i+2]]);return f(P)}).map(c=>[c.key,+c.length.toFixed(1),[0,c.n-1].map(i=>[c.pts[3*i],c.pts[3*i+1],c.pts[3*i+2]].map(v=>+v.toFixed(1)).join(','))]);0""")
    print('upright bottom edge pieces', pg.evaluate("fc(P=>P.every(q=>Math.abs(q[1]-12)<1e-3&&Math.abs(q[0]+55)<1e-3))"))
    print('gusset chains', pg.evaluate("fc(P=>P.every(q=>q[0]>=-55.01&&q[0]<=15.01&&q[1]>=11.9&&q[1]<=82.1&&Math.abs(Math.abs(q[2])-4)<1e-3))"))
    print('gusset top', pg.evaluate("fc(P=>P.every(q=>Math.abs(q[0]+55)<1e-3&&Math.abs(q[1]-82)<1e-3))"))
    def mk(keys,type='fillet',params=None):
        return pg.evaluate("""(([keys,type,params])=>{const {S,core}=__weld; const w=core.newWeld(type); S.welds.push(w); w.chainKeys=keys; Object.assign(w.params,params||{}); core.rebuildWeld(w); w.dims=false; core.updateWeldDims(w); core.updateSelectionVisuals(); return {errors:w.errors,stats:w.stats,id:w.id}})""",[keys,type,params])
    def cam(pos,tgt):
        pg.evaluate("(([p,t])=>{const c=__weld.core; c.camera.position.set(...p); c.controls.target.set(...t); c.controls.update(); })",[pos,tgt]); pg.wait_for_timeout(400)
    print('keys', pg.evaluate("fc(P=>P.every(q=>Math.abs(q[0]+55)<1e-3&&Math.abs(q[2]+4)<1e-3))"))
    r1=mk(['1:5','2:0']); print('upright bottom + gusset vertical',r1)
    cam([10,45,-70],[-55,25,-12]); pg.screenshot(path='/tmp/e1.png')
    r2=mk(['2:0']); print('vertical alone',r2)
    cam([40,50,60],[-55,45,-4]); pg.screenshot(path='/tmp/e2.png')
    r3=mk(['2:0','2:4','2:8']); print('U tip',r3)
    cam([30,115,70],[-55,82,0]); pg.screenshot(path='/tmp/e3.png')
    print('\n'.join(logs) or 'no errors')
    b.close()
