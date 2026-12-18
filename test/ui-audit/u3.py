from h import App
a=App(); a.demo()
a.cam([-180,90,90],[-250,5,0])
a.pg.click('text=+ Add weld'); a.pg.wait_for_timeout(300)
a.pg.click('.types button:has-text("Groove")'); a.pg.wait_for_timeout(300)
a.click3([-250,6,0]); print('seam click', a.weld()); a.shot('u3_groove')
a.pg.click('text=⇅ Flip side'); a.pg.wait_for_timeout(500); print('flip', a.weld())
a.pg.click('text=Cancel'); a.pg.wait_for_timeout(300)
# fillet with between 2 faces : brace face to base plate
a.cam([90,80,100],[135,20,40])
a.pg.click('text=+ Add weld'); a.pg.wait_for_timeout(300)
a.pg.click('text=Between 2 faces'); a.pg.wait_for_timeout(200)
a.click3([145,40,40]); a.click3([110,12,40]); print('2faces brace/base', a.weld()); a.shot('u3_2f')
print('\n'.join(a.logs) or 'ok'); a.close()
