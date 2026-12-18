from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    pg = b.new_page(viewport={'width':1500,'height':900})
    logs=[]
    pg.on('console', lambda m: logs.append(m.type+': '+m.text) if m.type=='error' else None)
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
    pg.goto('file:///home/claude/weldviz/dist/weld-visualizer.html')
    pg.click('text=Demo'); pg.wait_for_function("document.querySelector('#overlay').hidden===true", timeout=60000)
    pg.click('text=+ Add weld'); pg.wait_for_timeout(300)
    pg.click('.types button:has-text("Stitch")'); pg.wait_for_timeout(200)
    print('link checkbox', pg.locator('text=Link connected edges').count())
    # select two connected chains programmatically then use UI
    r = pg.evaluate("""(()=>{const {S,core}=__weld; const ks=[...S.chainsByKey.values()]; const w=S.editing.weld;
       // find two chains sharing an endpoint
       const key=(c,e)=>{const i=e?c.n-1:0;return c.pts[3*i].toFixed(2)+','+c.pts[3*i+1].toFixed(2)+','+c.pts[3*i+2].toFixed(2)};
       for(const a of ks) for(const c of ks){ if(a===c||a.closed||c.closed||a.length<30||c.length<30) continue; if(key(a,1)===key(c,0)){ w.chainKeys=[a.key,c.key]; core.scheduleRebuild(w); core.updateSelectionVisuals(); return [a.key,c.key,a.length,c.length]; } } return null})()""")
    print('chains', r)
    pg.evaluate("__weld.core.scheduleRebuild && 0"); pg.wait_for_timeout(300)
    pg.click('text=🎯 Pick point >> nth=0'); pg.wait_for_timeout(200)
    print('hint:', pg.inner_text('#hint'))
    pg.mouse.move(800,450); pg.wait_for_timeout(300)
    pg.mouse.click(800,450); pg.wait_for_timeout(500)
    print('startRef', pg.evaluate("__weld.S.editing.weld.params.startRef"), 'dims', pg.evaluate("__weld.S.editing.weld.rawDims.map(d=>d.kind+':'+d.value.toFixed(1))"))
    print('errors', pg.evaluate("__weld.S.editing.weld.errors"), 'stats', pg.evaluate("__weld.S.editing.weld.stats"))
    pg.screenshot(path='/tmp/flow6.png')
    print('\n'.join(logs) or 'no errors')
    b.close()
