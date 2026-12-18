from h import App
a=App(); a.demo()
a.cam([-20,120,-200],[-70,25,-80])
a.pg.click('text=+ Add weld'); a.pg.wait_for_timeout(300)
a.click3([-100,50,-44]); a.click3([-94,18,-44])
a.pg.click('summary:has-text("Start / stop")'); a.pg.wait_for_timeout(200)
# start plane = pad plate top (should flip to run from plane toward far end) ; end plane on same chain
a.pg.locator('button:has-text("Flat face")').nth(0).click(); a.pg.wait_for_timeout(200)
x,y,_=a.scr([-40,22,-100]); a.pg.mouse.move(x,y); a.pg.wait_for_timeout(250); a.pg.mouse.click(x,y); a.pg.wait_for_timeout(600)
print('start plane', a.ev("JSON.stringify([__weld.S.editing.weld.reverse, __weld.S.editing.weld.stats.totalLen, __weld.S.editing.weld.errors])"))
# curved face: round tube side
a.cam([120,90,-20],[70,40,95])
a.pg.locator('button:has-text("Flat face")').nth(0).click(); a.pg.wait_for_timeout(200)
x,y,_=a.scr([70,40,70]); a.pg.mouse.move(x,y); a.pg.wait_for_timeout(250); a.pg.mouse.click(x,y); a.pg.wait_for_timeout(500)
print('toast', a.ev("document.querySelector('#toast')&&document.querySelector('#toast').textContent"), a.ev("JSON.stringify(!!__weld.S.editing.weld.params.endPlane)"))
a.pg.keyboard.press('Escape'); a.pg.click('text=Done'); a.pg.wait_for_timeout(300)
proj=a.ev("JSON.stringify(__weld.S.welds.map(w=>w.params.startPlane))"); print('saved', proj[:80])
print('\n'.join(a.logs) or 'no errors'); a.close()
