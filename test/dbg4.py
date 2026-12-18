from playwright.sync_api import sync_playwright
exec(open('test/flow3.py').read().split("with sync_playwright")[0])
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    pg = b.new_page(viewport={'width':1500,'height':900})
    pg.goto('file:///home/claude/weldviz/dist/weld-visualizer.html')
    pg.click('text=Try demo assembly'); pg.wait_for_function("document.querySelector('#overlay').hidden===true", timeout=90000)
    def find(test, part, t=0.5):
        return pg.evaluate(f"(()=>{{const f={FIND}; return f({{part:{part},t:{t},test:{test}}});}})()")
    pg.click('#addWeld'); pg.wait_for_timeout(400)
    e = find("(pts)=>pts.length===2&&pts.every(p=>Math.abs(p[0]+55)<0.05&&Math.abs(p[1]-12)<0.05)", 1, 0.8)
    print(e)
    print(pg.evaluate("([x,y])=>{const h=__weld.core.pickEdge(x,y,{}); return h?{k:h.chain.key,pt:h.point.toArray(),s:h.s,pts:Array.from(h.chain.pts)}:null}", [e['x'],e['y']]))
    print(pg.evaluate("Array.from(__weld.S.chainsByKey.get('1:3').pts)"))
    b.close()
