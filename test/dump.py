from playwright.sync_api import sync_playwright
import sys, json
keys=sys.argv[1]; params=sys.argv[2] if len(sys.argv)>2 else '{}'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    pg = b.new_page(viewport={'width':1000,'height':750})
    pg.goto('file:///home/claude/weldviz/dist/weld-visualizer.html')
    pg.click('text=Demo'); pg.wait_for_function("document.querySelector('#overlay').hidden===true", timeout=60000)
    r=pg.evaluate("""(([keys,params])=>{const {S,core}=__weld; globalThis.__dbgSweep=[]; const w=core.newWeld(params.type||'fillet'); S.welds.push(w); w.chainKeys=keys; Object.assign(w.params,params); core.rebuildWeld(w); const d=globalThis.__dbgSweep; globalThis.__dbgSweep=null; return JSON.stringify(d)})""",[json.loads(keys),json.loads(params)])
    for x in json.loads(r): print(x)
    b.close()
