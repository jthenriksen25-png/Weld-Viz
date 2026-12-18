import sys, json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True,
        args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
    pg = b.new_page(viewport={'width':1500,'height':900})
    logs=[]
    pg.on('console', lambda m: logs.append(m.type+': '+m.text) if m.type=='error' else None)
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
    pg.goto('file:///home/claude/weldviz/dist/weld-visualizer.html')
    pg.click('text=Try demo assembly')
    pg.wait_for_function("document.querySelector('#overlay').hidden===true", timeout=90000)
    pg.wait_for_timeout(400)

    FIND = """(spec) => {
      const {S, core} = __weld; const cam = core.camera; const rect = core.canvas.getBoundingClientRect();
      const near=(a,b,t=0.05)=>Math.abs(a-b)<t;
      for (const ch of S.chainsByKey.values()) {
        if (spec.part!==undefined && ch.part!==spec.part) continue;
        const pts=[]; for(let i=0;i<ch.n;i++) pts.push([ch.pts[3*i],ch.pts[3*i+1],ch.pts[3*i+2]]);
        if (spec.closed!==undefined && ch.closed!==spec.closed) continue;
        if (spec.test(pts, ch)) {
          let q;
          if (spec.closed) { q = pts[Math.floor(pts.length*0.25)]; }
          else { const a=pts[0], b=pts[pts.length-1]; const t=spec.t??0.5; q=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]; }
          const v = cam.position.clone().set(q[0],q[1],q[2]).project(cam);
          return {key:ch.key, x: rect.left+(v.x*0.5+0.5)*rect.width, y: rect.top+(-v.y*0.5+0.5)*rect.height, len: ch.length};
        }
      }
      return null; }"""
    def find(js_test, **kw):
        spec = "{" + ",".join(f"{k}:{json.dumps(v)}" for k,v in kw.items()) + ",test:" + js_test + "}"
        return pg.evaluate(f"(()=>{{const f={FIND}; return f({spec});}})()")

    # 1. fillet on upright bottom edge at x=-55
    pg.click('#addWeld')
    pg.wait_for_timeout(400)
    e1 = find("(pts)=>pts.length===2&&pts.every(p=>Math.abs(p[0]+55)<0.05&&Math.abs(p[1]-12)<0.05)", part=1, t=0.8)
    print('edge1', e1)
    pg.screenshot(path='test/f1_editor.png')
    pg.mouse.move(e1['x'], e1['y']); pg.wait_for_timeout(200)
    pg.mouse.click(e1['x'], e1['y']); pg.wait_for_timeout(500)
    w = pg.evaluate("(()=>{const w=__weld.S.welds[0]; return {keys:w.chainKeys, stats:w.stats, errors:w.errors, sides:w.sides, hasMesh:!!w.mesh}})()")
    print('after click', w)
    pg.screenshot(path='test/f2_picked.png')
    # set stitch type
    pg.click('.types button:has-text("Stitch")'); pg.wait_for_timeout(300)
    pg.screenshot(path='test/f3_stitch.png')
    print(pg.evaluate("(()=>{const w=__weld.S.welds[0]; return {type:w.type, stats:w.stats, dims:w.rawDims.map(d=>d.kind+':'+d.value.toFixed(1))}})()"))
    pg.click('button:has-text("Done")'); pg.wait_for_timeout(300)

    # 2. plug weld on lap plate hole (part 3) top loops (y=20, centered x=40)
    pg.click('#addWeld'); pg.wait_for_timeout(400)
    pg.click('.types button:has-text("Plug")'); pg.wait_for_timeout(300)
    e2 = find("(pts,ch)=>ch.closed&&pts.every(p=>Math.abs(p[1]-20)<0.05)&&Math.abs(pts[0][0]-20)<12", part=3, closed=True)
    print('edge2', e2)
    pg.mouse.move(e2['x'], e2['y']); pg.wait_for_timeout(150); pg.mouse.click(e2['x'], e2['y']); pg.wait_for_timeout(500)
    print(pg.evaluate("(()=>{const w=__weld.S.welds[1]; return {keys:w.chainKeys, stats:w.stats, errors:w.errors, depth:w.autoDepth}})()"))
    pg.click('button:has-text("Done")'); pg.wait_for_timeout(300)

    # 3. groove on butt plate A edge at z=0 top y=6
    pg.click('#addWeld'); pg.wait_for_timeout(400)
    pg.click('.types button:has-text("Groove")'); pg.wait_for_timeout(300)
    e3 = find("(pts)=>pts.length===2&&pts.every(p=>Math.abs(p[2])<0.05&&Math.abs(p[1]-6)<0.05)", part=5, t=0.5)
    print('edge3', e3)
    pg.mouse.move(e3['x'], e3['y']); pg.wait_for_timeout(150); pg.mouse.click(e3['x'], e3['y']); pg.wait_for_timeout(500)
    print(pg.evaluate("(()=>{const w=__weld.S.welds[2]; return {keys:w.chainKeys, stats:w.stats, errors:w.errors, sides:w.sides}})()"))
    pg.click('button:has-text("Done")'); pg.wait_for_timeout(300)
    pg.evaluate("__weld.core.focusWeld(__weld.S.welds[0])")
    pg.wait_for_timeout(300)
    pg.screenshot(path='test/f4_all.png')
    print('\n'.join(logs) or 'no errors')
    b.close()
