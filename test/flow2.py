import json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True,
        args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
    pg = b.new_page(viewport={'width':1500,'height':900})
    logs=[]
    pg.on('console', lambda m: logs.append(m.type+': '+m.text) if m.type=='error' else None)
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
    pg.goto('file:///home/claude/weldviz/dist/weld-visualizer.html')
    pg.evaluate("__weld.S.settings.importUp='Z'")
    pg.set_input_files('#fileInput','testdata/test_asm.step')
    pg.wait_for_function("document.querySelector('#overlay').hidden===true", timeout=90000)
    pg.wait_for_timeout(500)
    print('STEP parts', pg.evaluate("__weld.S.parts.map(p=>p.name+':'+p.chains.length)"))
    # programmatic weld creation through the same API the UI uses
    r = pg.evaluate("""(()=>{
      const {S,core}=__weld;
      // fillet on upright bottom edges (all edges at z=12 in model Z-up => y=12) at x=-55 and -65
      const mk=(type,keys,patch={})=>{ const w=core.newWeld(type); Object.assign(w.params,patch); w.chainKeys=keys; S.welds.push(w); core.rebuildWeld(w); return w; };
      const out=[];
      const up=S.parts[1];
      const bottom=up.chains.filter(c=>c.n===2 && Math.abs(c.pts[1]-12)<0.1 && Math.abs(c.pts[4]-12)<0.1).map(c=>c.key);
      out.push(['upright bottom edges',bottom.length]);
      const w1=mk('fillet',bottom,{leg1:8,ripple:true}); out.push(['fillet',w1.stats,w1.errors,w1.sides]);
      // plug holes
      const lap=S.parts[3]; const holes=lap.chains.filter(c=>c.closed && c.pts[1]>19.9).map(c=>c.key);
      const w2=mk('plug',holes); out.push(['plug holes',holes.length,w2.stats,w2.errors]);
      // tube base weld (outer loop bottom at y=20)
      const tube=S.parts[4]; const loops=tube.chains.filter(c=>c.closed);
      const outer=loops.filter(c=>Math.abs(c.pts[1]-20)<0.1).sort((a,b)=>b.length-a.length)[0];
      const w3=mk('fillet',[outer.key],{leg1:5}); out.push(['tube fillet',w3.stats,w3.errors,w3.sides]);
      return out; })()""")
    for x in r: print(x)
    pg.evaluate("__weld.core.applyAppearance()")
    pg.evaluate("__weld.core.setView('iso')")
    pg.wait_for_timeout(500)
    pg.screenshot(path='test/g1_step.png')
    # focus on tube weld
    pg.evaluate("__weld.core.focusWeld(__weld.S.welds[2])"); pg.wait_for_timeout(400)
    pg.screenshot(path='test/g2_tube.png')
    pg.evaluate("__weld.core.focusWeld(__weld.S.welds[0])"); pg.wait_for_timeout(400)
    pg.screenshot(path='test/g3_fillet.png')
    # switch theme original & units inch via UI
    pg.select_option('#unitSel','in'); pg.wait_for_timeout(300)
    pg.screenshot(path='test/g4_inch.png')
    # save / load project roundtrip
    proj = pg.evaluate("JSON.stringify(__weld.core.serializeProject())")
    print('project bytes', len(proj))
    pg.evaluate("(p)=>{__weld.core.loadProject(JSON.parse(p))}", proj); pg.wait_for_timeout(400)
    print('after reload welds', pg.evaluate("__weld.S.welds.map(w=>w.name+':'+w.chainKeys.length+':'+(w.stats&&w.stats.count))"))
    print('\n'.join(logs) or 'no errors')
    b.close()
