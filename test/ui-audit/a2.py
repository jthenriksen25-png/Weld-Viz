from h import App
a=App(); a.demo(); a.shot('03_newdemo')
print(a.ev("(()=>{const {S}=__weld; return S.parts.map((p,i)=>i+' '+p.name+' chains '+[...S.chainsByKey.values()].filter(c=>c.part===i).length).join('\\n')})()"))
a.cam([150,260,330],[0,20,0]); a.shot('04_top')
print('\n'.join(a.logs) or 'ok'); a.close()
