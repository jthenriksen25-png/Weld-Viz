import json
from playwright.sync_api import sync_playwright
FIND = """(spec) => {
  const {S, core} = __weld; const cam = core.camera; const rect = core.canvas.getBoundingClientRect();
  for (const ch of S.chainsByKey.values()) {
    if (ch.part!==spec.part) continue;
    const pts=[]; for(let i=0;i<ch.n;i++) pts.push([ch.pts[3*i],ch.pts[3*i+1],ch.pts[3*i+2]]);
    if (spec.test(pts,ch)) { const a=pts[0], b=pts[pts.length-1]; const t=spec.t; const q=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
      const v = cam.position.clone().set(q[0],q[1],q[2]).project(cam);
      return {key:ch.key, x: rect.left+(v.x*0.5+0.5)*rect.width, y: rect.top+(-v.y*0.5+0.5)*rect.height}; } }
  return null; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    pg = b.new_page(viewport={'width':1500,'height':900})
    logs=[]
    pg.on('console', lambda m: logs.append(m.type+': '+m.text) if m.type=='error' else None)
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
    pg.on('dialog', lambda d: (logs.append('DIALOG: '+d.message), d.accept()))
    pg.goto('file:///home/claude/weldviz/dist/weld-visualizer.html')
    pg.click('text=Try demo assembly'); pg.wait_for_function("document.querySelector('#overlay').hidden===true", timeout=90000)
    def find(test, part, t=0.5):
        return pg.evaluate(f"(()=>{{const f={FIND}; return f({{part:{part},t:{t},test:{test}}});}})()")
    pg.click('#addWeld'); pg.wait_for_timeout(400)
    e = find("(pts)=>pts.length===2&&pts.every(p=>Math.abs(p[0]+55)<0.05&&Math.abs(p[1]-12)<0.05)", 1, 0.3)
    pg.mouse.move(e['x'],e['y']); pg.wait_for_timeout(200); pg.mouse.click(e['x'],e['y']); pg.wait_for_timeout(400)
    # stitch with start/end offsets typed into the UI, auto-pitch pattern
    pg.click('.types button:has-text("Stitch")'); pg.wait_for_timeout(200)
    pg.select_option('select:near(:text("Pattern"))', 'ends'); pg.wait_for_timeout(200)
    inputs = pg.locator('#right input[type=number]')
    labels = pg.locator('#right .row label.l').all_inner_texts(); print('labels', labels)
    # start offset input
    row = pg.locator('#right .row:has(label.l:text-is("Start offset")) input[type=number]')
    row.fill('15'); pg.wait_for_timeout(100)
    row2 = pg.locator('#right .row:has(label.l:text-is("End offset")) input[type=number]')
    row2.fill('10'); pg.wait_for_timeout(300)
    print('stitch', pg.evaluate("(()=>{const w=__weld.S.welds[0];return {st:w.stats,dims:w.rawDims.map(d=>d.kind+':'+d.value.toFixed(1)),errors:w.errors}})()"))
    # pick-offset button for start: click 🎯 then click on the edge at t=0.3
    pg.locator('#right .row:has(label.l:text-is("Start offset")) button:has-text("🎯")').click(); pg.wait_for_timeout(200)
    e2 = find("(pts)=>pts.length===2&&pts.every(p=>Math.abs(p[0]+55)<0.05&&Math.abs(p[1]-12)<0.05)", 1, 0.2)
    pg.mouse.click(e2['x'], e2['y']); pg.wait_for_timeout(400)
    print('after pick start offset', pg.evaluate("__weld.S.welds[0].params.startOff"), pg.evaluate("__weld.S.welds[0].reverse"))
    pg.screenshot(path='test/h1_pick.png')
    # reverse
    pg.click('button:has-text("Reverse")'); pg.wait_for_timeout(300)
    print('reversed dims', pg.evaluate("__weld.S.welds[0].rawDims.map(d=>d.kind+':'+d.value.toFixed(1)).join(' ')"))
    # inch units
    pg.select_option('#unitSel','in'); pg.wait_for_timeout(300)
    pg.screenshot(path='test/h2_inch.png')
    # done
    pg.click('button:has-text("Done")'); pg.wait_for_timeout(300)
    # click weld bead in view to edit again: find weld screen pos
    pos = pg.evaluate("""(()=>{const w=__weld.S.welds[0]; const g=w.mesh.geometry; const pa=g.attributes.position; const i=Math.floor(pa.count*0.18); const c=w.mesh.position.clone().set(pa.getX(i),pa.getY(i),pa.getZ(i)); const cam=__weld.core.camera; const r=__weld.core.canvas.getBoundingClientRect(); const v=c.project(cam); return {x:r.left+(v.x*.5+.5)*r.width,y:r.top+(-v.y*.5+.5)*r.height};})()""")
    pg.mouse.click(pos['x'], pos['y']); pg.wait_for_timeout(300)
    print('editing after bead click?', pg.evaluate("!!__weld.S.editing"))
    pg.click('button:has-text("Revert")'); pg.wait_for_timeout(200)
    # measure
    pg.click('summary:has-text("Measure")'); pg.click('#measBtn'); pg.wait_for_timeout(200)
    a = find("(pts)=>pts.length===2&&pts.every(p=>Math.abs(p[0]+55)<0.05&&Math.abs(p[1]-12)<0.05)", 1, 0.0)
    c = find("(pts)=>pts.length===2&&pts.every(p=>Math.abs(p[0]+55)<0.05&&Math.abs(p[1]-12)<0.05)", 1, 1.0)
    pg.mouse.move(a['x'],a['y']); pg.mouse.click(a['x'],a['y']); pg.mouse.move(c['x'],c['y']); pg.mouse.click(c['x'],c['y']); pg.wait_for_timeout(300)
    print('measures', pg.evaluate("__weld.S.measures.length"), pg.evaluate("document.querySelector('#measBtn').parentElement.parentElement.innerText.slice(0,120)"))
    # exports
    print('csv', pg.evaluate("__weld.core.weldCSV()"))
    pg.screenshot(path='test/h3_final.png')
    print('\n'.join(logs) or 'no errors')
    b.close()
