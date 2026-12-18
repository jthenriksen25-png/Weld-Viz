import json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    pg = b.new_page(viewport={'width':1500,'height':900}, accept_downloads=True)
    logs=[]
    pg.on('console', lambda m: logs.append(m.type+': '+m.text) if m.type=='error' else None)
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
    pg.on('dialog', lambda d: (logs.append('DIALOG: '+d.message), d.accept()))
    pg.goto('file:///home/claude/weldviz/dist/weld-visualizer.html')
    pg.evaluate("__weld.S.settings.importUp='Z'")
    pg.set_input_files('#fileInput','testdata/tjoint.stl')
    pg.wait_for_function("document.querySelector('#overlay').hidden===true", timeout=60000)
    print('stl parts', pg.evaluate("__weld.S.parts.length"), 'chains', pg.evaluate("__weld.S.chainsByKey.size"))
    pg.evaluate("""(()=>{const {S,core}=__weld; const w=core.newWeld('fillet'); S.welds.push(w);
       // first chain of the combined solid lying at z=10 plane
       const ks=[...S.chainsByKey.values()].filter(c=>c.n>=2); w.chainKeys=ks.slice(0,3).map(c=>c.key); core.rebuildWeld(w); console.log('x') })()""")
    pg.wait_for_timeout(300)
    with pg.expect_download() as d:
        pg.select_option('#exportSel','stl')
    path = d.value.path(); import os; print('stl export bytes', os.path.getsize(path))
    with pg.expect_download() as d2:
        pg.select_option('#exportSel','png')
    print('png bytes', os.path.getsize(d2.value.path()))
    with pg.expect_download() as d3:
        pg.click('text=Save project')
    pj = d3.value.path(); print('project', os.path.getsize(pj))
    # reload model and load project via file input
    pg.set_input_files('#fileInput','testdata/tjoint.stl'); pg.wait_for_function("document.querySelector('#overlay').hidden===true"); pg.wait_for_timeout(500)
    print('welds after reopen', pg.evaluate("__weld.S.welds.length"))
    pg.set_input_files('#projInput', pj); pg.wait_for_timeout(800)
    print('welds after project load', pg.evaluate("__weld.S.welds.map(w=>w.chainKeys.length+':'+(w.stats&&w.stats.count))"))
    print('\n'.join(logs) or 'no errors')
    b.close()
