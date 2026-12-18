from h import App
import time
a=App(1500,950); a.demo()
a.pg.select_option('#unitSel','frac'); a.pg.wait_for_timeout(200)
def add(typ=None):
    a.pg.click('text=+ Add weld'); a.pg.wait_for_timeout(250)
    if typ: a.pg.click(f'.types button:has-text("{typ}")'); a.pg.wait_for_timeout(200)
def done(tag):
    w=a.weld(); print(f'{tag:28s}', len(w['keys']), 'edges', w['st'] and (w['st']['count'], round(w['st']['totalLen'],1)), w['err'], a.ev("document.querySelector('#estats').textContent"))
    a.pg.click('text=✓ Done'); a.pg.wait_for_timeout(250)
def shift(xyz):
    x,y,_=a.scr(xyz); a.pg.mouse.move(x,y); a.pg.wait_for_timeout(80); a.pg.keyboard.down('Shift'); a.pg.mouse.click(x,y); a.pg.keyboard.up('Shift'); a.pg.wait_for_timeout(350)
t0=time.time()
# 1 upright to base, both faces
a.cam([10,110,-10],[-100,15,-40]); add(); a.click3([-100,12,-20]); a.click3([-100,12,60]); done('upright front')
a.cam([-200,110,0],[-110,15,0]); add(); a.click3([-110,12,0]); done('upright back')
# 2 plain gusset: both sides contact+bottom + wrap top
a.cam([-20,110,100],[-80,40,40]); add(); a.click3([-100,40,44]); a.click3([-100,82,40]); a.click3([-60,12,44]); done('gusset plain side+top')
# 3 snipe gusset stitch both sides
a.cam([-20,110,-100],[-80,40,-40]); add('Stitch'); a.click3([-100,50,-44]); a.click3([-60,12,-44]); done('snipe gusset stitch')
# 4 square tube all around (shift)
a.cam([40,60,170],[-20,15,110]); add(); shift([-20,12,130]); done('square tube all around')
# 5 round tube stitch 2 x 19mm @180
a.cam([140,120,200],[30,20,100]); add('Stitch'); a.click3([70,12,120]); a.pg.click('text=Degrees (round)'); a.pg.wait_for_timeout(200)
inp=a.pg.locator('#right .row', has_text='Stitch length').locator('input'); inp.fill('3/4'); inp.press('Enter'); a.pg.wait_for_timeout(300); done('round tube 2x3/4 @180')
# 6 pad plate tacks all around
a.cam([40,90,-20],[-40,15,-105]); add('Tack'); shift([-40,12,-80]); done('pad tacks all round')
# 7 lap plate plugs + slot
a.cam([140,170,40],[90,15,-80]); add('Plug'); a.click3([54,20,-62]); a.click3([54,20,-98]); a.click3([120,20,-73]); done('plugs + slot')
# 8 lap plate perimeter fillet (4 clicks, sharp corners)
a.cam([250,150,60],[90,15,-80]); add(); a.click3([90,12,-35]); a.click3([160,12,-80]); done('lap 2 sides')
# 9 brace both sides
a.cam([20,110,40],[140,25,40]); add(); a.click3([130,12,40]); done('brace obtuse side')
a.cam([260,110,40],[140,25,40]); add(); a.click3([139.24,12,40]); done('brace acute side')
# 10 butt groove
a.cam([-180,90,90],[-250,5,0]); add('Groove'); a.click3([-250,6,0]); done('butt groove')
print('total time', round(time.time()-t0,1),'s')
a.cam([300,300,380],[-30,20,0]); a.pg.wait_for_timeout(400); a.shot('full_overview'); a.pg.click('#dimsAll'); a.pg.wait_for_timeout(300); a.shot('full_nodims')
a.cam([-30,160,240],[-60,30,40]); a.pg.wait_for_timeout(400); a.shot('full_left')
print(a.ev("__weld.core.weldCSV()"))
print('\n'.join(a.logs) or 'ok'); a.close()
