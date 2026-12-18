from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    pg = b.new_page(viewport={'width':1200,'height':800})
    pg.goto('file:///home/claude/weldviz/dist/weld-visualizer.html')
    pg.evaluate("__weld.S.settings.importUp='Z'")
    pg.set_input_files('#fileInput','testdata/test_asm.step')
    pg.wait_for_function("document.querySelector('#overlay').hidden===true", timeout=90000)
    print(pg.evaluate("Array.from(__weld.S.parts[0].positions.slice(0,36)).map(v=>+v.toFixed(2)).join(',')"))
    print(pg.evaluate("Array.from(__weld.S.parts[0].indexArr.slice(0,30)).join(',')"))
    b.close()
