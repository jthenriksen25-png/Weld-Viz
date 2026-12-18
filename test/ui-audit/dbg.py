from h import App
a=App(1500,950); a.demo()
a.cam([-20,110,100],[-80,40,40])
a.pg.click('text=+ Add weld'); a.pg.wait_for_timeout(250)
for p in [[-100,40,44],[-100,82,40],[-60,12,44]]:
    print(p, a.scr(p)); a.click3(p); print(a.weld()['keys'])
a.shot('dbg_g')
a.close()
