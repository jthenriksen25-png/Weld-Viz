import sys, json
from playwright.sync_api import sync_playwright
step = len(sys.argv) > 1 and sys.argv[1] == 'step'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True,
        args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
    pg = b.new_page(viewport={'width':1500,'height':900})
    logs=[]
    pg.on('console', lambda m: logs.append(m.type+': '+m.text) if m.type in ('error','warning') else None)
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
    pg.goto('file:///home/claude/weldviz/dist/weld-visualizer.html')
    pg.wait_for_timeout(800)
    pg.screenshot(path='test/s0_welcome.png')
    if step:
        pg.select_option('details:has-text("Import options") select >> nth=0','Z') if False else None
        pg.evaluate("__weld.S.settings.importUp='Z'")
        pg.set_input_files('#fileInput','testdata/test_asm.step')
    else:
        pg.click('text=Try demo assembly')
    pg.wait_for_function("document.querySelector('#overlay').hidden===true", timeout=90000)
    pg.wait_for_timeout(600)
    print('parts', pg.evaluate("__weld.S.parts.length"), 'chains', pg.evaluate("__weld.S.chainsByKey.size"))
    pg.screenshot(path='test/s1_loaded.png')
    print('\n'.join(logs) or 'no console errors')
    b.close()
