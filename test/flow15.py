from playwright.sync_api import sync_playwright
import json
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    pg = b.new_page(viewport={'width':1200,'height':800})
    pg.goto('file:///home/claude/weldviz/dist/weld-visualizer.html')
    pg.click('text=Demo'); pg.wait_for_function("document.querySelector('#overlay').hidden===true", timeout=60000)
    for deg,cen in [(180,'start'),(120,'center')]:
        r = pg.evaluate("""(([deg,cen])=>{const {S,core}=__weld; S.welds.forEach(w=>{w.visible=false}); const w=core.newWeld('stitch'); S.welds.push(w); w.chainKeys=['4:1']; Object.assign(w.params,{angular:true,pitchDeg:deg,stitchLen:19,angleAt:cen,startDeg:0}); core.rebuildWeld(w); w.dims=false;
          const g=w.mesh.geometry; g.computeBoundingBox(); window._w=w; return JSON.stringify({err:w.errors,stats:w.stats,bb:[g.boundingBox.min.toArray().map(v=>+v.toFixed(1)),g.boundingBox.max.toArray().map(v=>+v.toFixed(1))]})})""",[deg,cen])
        print(deg, r)
        pg.evaluate("(()=>{const c=__weld.core; c.camera.position.set(45,110,120); c.controls.target.set(20,20,0); c.controls.update();})()"); pg.wait_for_timeout(500)
        pg.screenshot(path=f'/tmp/ang{deg}.png')
    b.close()
