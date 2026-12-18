from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    pg = b.new_page(viewport={'width':1500,'height':900})
    logs=[]
    pg.on('console', lambda m: logs.append(m.text) if m.type=='error' else None)
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
    pg.on('dialog', lambda d: (logs.append('DIALOG '+d.message), d.dismiss()))
    pg.goto('file:///home/claude/weldviz/dist/weld-visualizer.html')
    pg.click('text=Demo'); pg.wait_for_function("document.querySelector('#overlay').hidden===true", timeout=60000)
    pg.click('text=Iso'); pg.wait_for_timeout(600)
    pg.click('text=+ Add weld'); pg.wait_for_timeout(300)
    pg.click('text=Between 2 faces'); pg.wait_for_timeout(200)
    def scr(pt):
        return pg.evaluate("(pt)=>{const c=__weld.core; c.camera.updateMatrixWorld(); const m=c.camera.matrixWorldInverse.elements, q=c.camera.projectionMatrix.elements; const [x,y,z]=pt; const ex=m[0]*x+m[4]*y+m[8]*z+m[12], ey=m[1]*x+m[5]*y+m[9]*z+m[13], ez=m[2]*x+m[6]*y+m[10]*z+m[14]; const cw=q[3]*ex+q[7]*ey+q[11]*ez+q[15]; const v={x:(q[0]*ex+q[4]*ey+q[8]*ez+q[12])/cw, y:(q[1]*ex+q[5]*ey+q[9]*ez+q[13])/cw}; const r=c.canvas.getBoundingClientRect(); return [r.left+(v.x*.5+.5)*r.width, r.top+(1-(v.y*.5+.5))*r.height];}", pt)
    print(pg.inner_text('#hint'))
    for pt in ([470,490],[560,455]):
        x,y=pt;  pg.mouse.click(x,y); pg.wait_for_timeout(400)
    print(pg.evaluate("JSON.stringify({keys:__weld.S.editing.weld.chainKeys, st:__weld.S.editing.weld.stats, err:__weld.S.editing.weld.errors})"))
    print(pg.evaluate("(()=>{const c=__weld.S.chainsByKey.get('f1'); return c?[...c.pts].map(x=>+x.toFixed(1)):null})()")); pg.screenshot(path='/tmp/f11.png')
    print('\n'.join(logs) or 'no errors')
    b.close()
