from playwright.sync_api import sync_playwright
import sys, json
keys=sys.argv[1]; pre=sys.argv[2]; cams=json.loads(sys.argv[3])
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    pg = b.new_page(viewport={'width':1000,'height':750})
    pg.goto('file:///home/claude/weldviz/dist/weld-visualizer.html')
    pg.click('text=Demo'); pg.wait_for_function("document.querySelector('#overlay').hidden===true", timeout=60000)
    pg.evaluate("""((keys)=>{const {S,core}=__weld; const w=core.newWeld('fillet'); S.welds.push(w); w.chainKeys=keys; core.rebuildWeld(w); w.dims=false; core.updateWeldDims(w); w.mesh.material.wireframe=true; w.mesh.material.color.set(0x000000); if(w.outline) w.outline.visible=false;})""",json.loads(keys))
    for i,(pos,tgt) in enumerate(cams):
        pg.evaluate("(([p,t])=>{const c=__weld.core; c.camera.position.set(...p); c.controls.target.set(...t); c.controls.update(); })",[pos,tgt]); pg.wait_for_timeout(400)
        pg.screenshot(path=f'/tmp/{pre}{i}.png', clip={'x':300,'y':42,'width':700,'height':700})
    b.close()
