from playwright.sync_api import sync_playwright
import sys
TRIM=sys.argv[1]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    pg = b.new_page(viewport={'width':1200,'height':800})
    pg.goto('file:///home/claude/weldviz/dist/weld-visualizer.html')
    pg.click('text=Demo'); pg.wait_for_function("document.querySelector('#overlay').hidden===true", timeout=60000)
    pg.evaluate("""(()=>{const {S,core}=__weld; const w=core.newWeld('fillet'); S.welds.push(w); w.chainKeys=['2:12','2:6']; Object.assign(w.params,{trim:TRIMV}); core.rebuildWeld(w); w.dims=false; core.updateWeldDims(w);
      window.bb=()=>{const g=w.mesh.geometry; g.computeBoundingBox(); return JSON.stringify([g.boundingBox.min.toArray().map(v=>+v.toFixed(1)),g.boundingBox.max.toArray().map(v=>+v.toFixed(1))])}; return 0})()""".replace('TRIMV',TRIM))
    print('bbox', pg.evaluate("bb()"), pg.evaluate("JSON.stringify([...__weld.S.chainsByKey.get('2:0').pts].map(v=>+v.toFixed(1)))"))
    for i,(pos,tgt) in enumerate([([-20,100,60],[-55,78,4]),([-40,90,25],[-55,80,2]),([10,70,50],[-55,70,4])]):
        pg.evaluate("(([p,t])=>{const c=__weld.core; c.camera.position.set(...p); c.controls.target.set(...t); c.controls.update(); })",[pos,tgt]); pg.wait_for_timeout(500)
        pg.screenshot(path=f'/tmp/g{TRIM}{i}.png')
    b.close()
