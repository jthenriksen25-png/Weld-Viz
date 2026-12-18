from h import App
a=App(); a.demo()
a.cam([10,110,-10],[-100,15,-40])
a.pg.click('text=+ Add weld'); a.pg.wait_for_timeout(300)
a.click3([-100,12,-20])
a.pg.click('summary:has-text("Start / stop")'); a.pg.wait_for_timeout(200)
a.pg.click('text=📐 From a point… >> nth=0'); a.pg.wait_for_timeout(200)
print(a.pg.inner_text('#hint'))
print('ref scr', a.scr([-100,12,-75])); a.click3([-100,12,-75]); print(a.pg.inner_text('#hint'))
a.click3([-100,12,-50]); a.pg.wait_for_timeout(300)
print('focused', a.ev("document.activeElement && document.activeElement.id"))
a.pg.keyboard.press('Control+A'); a.pg.keyboard.type('1'); a.pg.wait_for_timeout(500)
w=a.ev("JSON.stringify({rev:__weld.S.editing.weld.reverse, d:__weld.S.editing.weld.params.startDim, dims:__weld.S.editing.weld.rawDims.map(d=>d.kind+':'+d.value.toFixed(1)), err:__weld.S.editing.weld.errors})"); print(w)
a.shot('u8_dim')
a.pg.click('text=✓ Done'); a.pg.wait_for_timeout(300)
# save project -> load project round trip
import json
proj=a.ev("JSON.stringify(__weld.core.serializeProject())")
a.ev("((t)=>{__weld.core.loadProject(JSON.parse(t)); __weld.hooks.renderWelds();})", proj); a.pg.wait_for_timeout(500)
print('after reload', a.ev("JSON.stringify(__weld.S.welds.map(w=>[w.name,w.type,w.chainKeys,w.stats&&w.stats.count,w.errors]))"))
# exports
a.ev("(()=>{window.__dl=[]; const o=URL.createObjectURL; URL.createObjectURL=(b)=>{window.__dl.push(b.size); return o(b);};})()")
for fmt in ['stl','step','obj','3mf','glb']:
    a.ev(f"__weld.core.exportWelds('{fmt}')"); a.pg.wait_for_timeout(1500)
print('export sizes', a.ev("window.__dl"))
print('csv', a.ev("__weld.core.weldCSV()"))
print('\n'.join(a.logs) or 'ok'); a.close()
