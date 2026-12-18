from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    pg = b.new_page(viewport={'width':1200,'height':800})
    pg.on('console', lambda m: print('C:', m.text) if m.text.startswith('WRAP') else None)
    pg.goto('file:///home/claude/weldviz/dist/weld-visualizer.html')
    pg.click('text=Demo'); pg.wait_for_function("document.querySelector('#overlay').hidden===true", timeout=60000)
    pg.evaluate("""(()=>{const {S,core}=__weld; globalThis.__dbgWrap=(o)=>console.log('WRAP '+JSON.stringify(o)); const w=core.newWeld('fillet'); S.welds.push(w); w.chainKeys=['2:12','2:6']; core.rebuildWeld(w); })()""")
    b.close()
