import json, os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    pg = b.new_page(viewport={'width':1500,'height':900}, accept_downloads=True)
    logs=[]
    pg.on('console', lambda m: logs.append(m.type+': '+m.text) if m.type in('error',) else None)
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
    pg.on('dialog', lambda d: (logs.append('DIALOG: '+d.message), d.accept()))
    pg.goto('file:///home/claude/weldviz/dist/weld-visualizer.html')
    pg.evaluate("__weld.S.settings.importUp='Z'")
    pg.set_input_files('#fileInput','testdata/angles.step')
    pg.wait_for_function("document.querySelector('#overlay').hidden===true", timeout=90000)
    print('parts', pg.evaluate("__weld.S.parts.map(p=>p.name)"), 'chains', pg.evaluate("__weld.S.chainsByKey.size"))
    # helper: find chains (CAD coords) with both endpoints satisfying predicate
    pg.evaluate("""window.findChains=(pred)=>[...__weld.S.chainsByKey.values()].filter(c=>{const q=i=>[c.pts[3*i],-c.pts[3*i+2],c.pts[3*i+1]]; const pts=[];for(let i=0;i<c.n;i++)pts.push(q(i)); return pred(pts,c)}).map(c=>c.key);0""")
    # --- (1) bent wall: bottom edges on z=12 along outer corner
    keys = pg.evaluate("findChains((P)=>P.every(q=>Math.abs(q[2]-12)<1e-3) && P.every(q=>(Math.abs(q[0]+120)<1e-3&&q[1]<=60+1e-3&&q[1]>=-80-1e-3)||(Math.abs(q[1]+80)<1e-3&&q[0]>=-120-1e-3&&q[0]<=0+1e-3)))")
    print('bent outer bottom chains', keys)
    r = pg.evaluate("""(keys)=>{const {S,core}=__weld; const w=core.newWeld('stitch'); S.welds.push(w); w.chainKeys=keys; Object.assign(w.params,{stitchLen:40,pitch:90,pattern:'start',leg1:6}); core.rebuildWeld(w);
      return {stats:w.stats,errors:w.errors,dims:w.rawDims.map(d=>d.kind+':'+d.value.toFixed(1)),len:keys.map(k=>__weld.S.chainsByKey.get(k).length)}}""", keys)
    print('stitch around bend', r)
    # --- (2) leaning plate edges: long edges at z=12 
    lk = pg.evaluate("findChains((P)=>P.length==2 && P.every(q=>Math.abs(q[2]-12)<1e-3) && Math.abs(P[0][0]-P[1][0])>80 && P.every(q=>q[1]>-30 && q[1]<60 && q[0]>=39 && q[0]<=131))")
    print('lean bottom chains', [(k, pg.evaluate("(k)=>{const c=__weld.S.chainsByKey.get(k);return [c.pts[1],-c.pts[2]].map(v=>+v.toFixed(2))}", k)) for k in lk])
    for k in lk:
        res = pg.evaluate("""(k)=>{const {S,core}=__weld; const w=core.newWeld('fillet'); S.welds.push(w); w.chainKeys=[k]; Object.assign(w.params,{leg1:6,convex:0}); core.rebuildWeld(w);
          const pos=w.mesh.geometry.attributes.position; const V=[];for(let i=0;i<pos.count;i++)V.push([pos.getX(i),-pos.getZ(i),pos.getY(i)]);
          const c=S.chainsByKey.get(k); const ey=-c.pts[2]; // edge y in CAD
          // end section
          const xs=V.map(v=>v[0]); const xmin=Math.min(...xs); const sec=V.filter(v=>Math.abs(v[0]-xmin)<1e-3);
          const P=[v=>v[1]];
          const base=sec.filter(v=>Math.abs(v[2]-12)<1e-3), notbase=sec.filter(v=>Math.abs(v[2]-12)>1e-3);
          return {errors:w.errors, sec:sec.map(v=>[+v[1].toFixed(2),+v[2].toFixed(2)]), ey}}""", k)
        print(json.dumps(res))
    pg.evaluate("""(()=>{const {S,core}=__weld; const w=S.welds[0]; w.dims=true; core.updateWeldDims(w); core.focusWeld(w); core.setView && 0;})()""")
    pg.evaluate("(()=>{const {S,core}=__weld; const w=S.welds[0]; Object.assign(w.params,{stitchLen:70,pitch:120,pattern:'start',startOff:60}); core.rebuildWeld(w); core.renderAllHook&&0; core.setView('top');})()")
    pg.wait_for_timeout(500); pg.screenshot(path='/tmp/bend.png')
    # --- exports
    for f in ['step','stl','obj','3mf','glb']:
        with pg.expect_download() as d:
            pg.select_option('#exportSel', f)
        path=d.value.path(); print(f, d.value.suggested_filename, os.path.getsize(path))
        if f=='step': os.system(f'cp {path} /tmp/browser.step')
    print('\n'.join(logs) or 'no errors')
    pg.screenshot(path='/tmp/flow5.png')
    b.close()
