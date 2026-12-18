from h import App
a=App(); a.shot('00_start'); a.demo(); a.shot('01_demo')
a.pg.click('text=+ Add weld'); a.pg.wait_for_timeout(300); a.shot('02_add')
print('\n'.join(a.logs) or 'ok'); a.close()
