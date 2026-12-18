# test harness for WeldViz UI audit
from playwright.sync_api import sync_playwright
import json, time
class App:
    def __init__(self, w=1500, h=950):
        self.p = sync_playwright().start()
        self.b = self.p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
        self.pg = self.b.new_page(viewport={'width':w,'height':h})
        self.logs=[]
        self.pg.on('pageerror', lambda e: self.logs.append('PAGEERROR: '+str(e)))
        self.pg.on('console', lambda m: self.logs.append('CONSOLE '+m.type+': '+m.text) if m.type=='error' else None)
        self.pg.on('dialog', lambda d: (self.logs.append('DIALOG '+d.message), d.dismiss()))
        self.pg.goto('file://'+__import__('os').path.abspath(__import__('os').path.join(__import__('os').path.dirname(__file__),'..','..','dist','weld-visualizer.html')).replace(chr(92),'/')+'')
    def demo(self):
        self.pg.click('text=Try demo assembly'); self.pg.wait_for_function("document.querySelector('#overlay').hidden===true", timeout=60000); self.pg.wait_for_timeout(300)
    def shot(self, name, full=False, clip=None):
        self.pg.screenshot(path=f'/tmp/au_{name}.png', clip=clip)
    def ev(self, js, arg=None):
        return self.pg.evaluate(js, arg) if arg is not None else self.pg.evaluate(js)
    def scr(self, xyz):
        return self.ev("""((p)=>{const c=__weld.core; const v=c.camera.position.clone().set(p[0],p[1],p[2]).project(c.camera); const r=document.querySelector('#gl').getBoundingClientRect(); return [r.left+(v.x+1)/2*r.width, r.top+(1-v.y)/2*r.height, v.z]})""", xyz)
    def click3(self, xyz, wait=350):
        x,y,_=self.scr(xyz); self.pg.mouse.move(x,y); self.pg.wait_for_timeout(80); self.pg.mouse.click(x,y); self.pg.wait_for_timeout(wait); return (x,y)
    def cam(self, pos, tgt):
        self.ev("(([p,t])=>{const c=__weld.core; c.camera.position.set(...p); c.controls.target.set(...t); c.controls.update(); })",[pos,tgt]); self.pg.wait_for_timeout(250)
    def weld(self):
        return json.loads(self.ev("JSON.stringify((()=>{const e=__weld.S.editing; const w=e?e.weld:__weld.S.welds[__weld.S.welds.length-1]; if(!w) return null; const g=w.mesh&&w.mesh.geometry; if(g) g.computeBoundingBox(); return {type:w.type, keys:w.chainKeys, st:w.stats, err:w.errors, bb:g?[g.boundingBox.min.toArray().map(v=>+v.toFixed(1)),g.boundingBox.max.toArray().map(v=>+v.toFixed(1))]:null}})())"))
    def close(self):
        self.b.close(); self.p.stop()
