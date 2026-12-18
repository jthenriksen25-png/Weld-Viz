from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    pg = b.new_page(viewport={'width':1500,'height':900})
    logs=[]
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
    pg.on('dialog', lambda d: (logs.append('DIALOG '+d.message), d.dismiss()))
    pg.goto('file:///home/claude/weldviz/dist/weld-visualizer.html')
    pg.click('text=Demo'); pg.wait_for_function("document.querySelector('#overlay').hidden===true", timeout=60000)
    pg.click('text=Iso'); pg.wait_for_timeout(500)
    def run(order, typ):
        pg.click('text=+ Add weld'); pg.wait_for_timeout(250)
        pg.click('text=Between 2 faces'); pg.wait_for_timeout(150)
        for pt in order: pg.mouse.click(*pt); pg.wait_for_timeout(300)
        if typ!='groove':
            pg.evaluate(f"(()=>{{const {{S,core}}=__weld; core.setWeldType(S.editing.weld,'{typ}'); core.rebuildWeld(S.editing.weld);}})();0")
        pg.wait_for_timeout(300)
        r=pg.evaluate("(()=>{const w=__weld.S.editing.weld; const g=w.mesh&&w.mesh.geometry; if(g){g.computeBoundingBox();} return JSON.stringify({type:w.type,err:w.errors,st:w.stats,bb:g?[g.boundingBox.min.toArray().map(v=>+v.toFixed(1)),g.boundingBox.max.toArray().map(v=>+v.toFixed(1))]:null})})()")
        print(order, typ, r)
        pg.screenshot(path=f'/tmp/h_{typ}_{order[0][0]}.png')
        pg.click('text=Cancel'); pg.wait_for_timeout(250)
    A=[470,490]; B=[560,455]
    run([A,B],'groove')
    pg.click('text=+ Add weld'); pg.wait_for_timeout(250); pg.click('text=Between 2 faces'); pg.wait_for_timeout(150)
    for pt in [A,B]: pg.mouse.click(*pt); pg.wait_for_timeout(300)
    pg.evaluate("(()=>{const w=__weld.S.editing.weld; Object.assign(w.params,{stitch:true,stitchLen:20,pitch:40}); __weld.core.rebuildWeld(w);})();0"); pg.wait_for_timeout(300)
    print(pg.evaluate("JSON.stringify({st:__weld.S.editing.weld.stats,err:__weld.S.editing.weld.errors})"))
    pg.screenshot(path='/tmp/gs.png')
    print('\n'.join(logs) or 'no errors')
    b.close()
