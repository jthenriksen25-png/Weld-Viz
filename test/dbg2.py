from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    pg = b.new_page(viewport={'width':1200,'height':800})
    pg.goto('file:///home/claude/weldviz/dist/weld-visualizer.html')
    pg.evaluate("__weld.S.settings.importUp='Z'")
    pg.set_input_files('#fileInput','testdata/test_asm.step')
    pg.wait_for_function("document.querySelector('#overlay').hidden===true", timeout=90000)
    r = pg.evaluate("""(()=>{
      const {S,core}=__weld; const up=S.parts[1];
      const bottom=up.chains.filter(c=>c.n===2 && Math.abs(c.pts[1]-12)<0.1 && Math.abs(c.pts[4]-12)<0.1);
      const out=[];
      for (const c of bottom) {
        const w=core.newWeld('fillet'); w.chainKeys=[c.key]; S.welds.push(w); core.rebuildWeld(w);
        const bb=w.mesh? (w.mesh.geometry.computeBoundingBox(), w.mesh.geometry.boundingBox):null;
        out.push({key:c.key, pts:[...c.pts].map(v=>+v.toFixed(1)), nL:[...c.nL].map(v=>+v.toFixed(2)), nR:[...c.nR].map(v=>+v.toFixed(2)), side:w.sides, bb: bb?[bb.min.toArray().map(v=>+v.toFixed(1)),bb.max.toArray().map(v=>+v.toFixed(1))]:null});
      }
      return out; })()""")
    for x in r: print(x)
    b.close()
