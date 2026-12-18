from h import App
a=App(); a.demo()
a.cam([20,110,40],[140,25,40])
a.pg.click('text=+ Add weld'); a.pg.wait_for_timeout(300)
a.pg.click('text=Between 2 faces'); a.pg.wait_for_timeout(200)
a.click3([146.2,40,40]); a.click3([110,12,40]); print('2faces brace/base', a.weld()); a.shot('u4_2f')
print('\n'.join(a.logs) or 'ok'); a.close()
