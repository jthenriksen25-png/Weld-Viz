from h import App
import sys
a=App(); a.demo()
for pi in map(int, sys.argv[1:]):
    print(a.ev("((pi)=>{const {S}=__weld; return [...S.chainsByKey.values()].filter(c=>c.part===pi).map(c=>c.key+' L'+c.length.toFixed(2)+(c.closed?' closed':'')+' n'+c.n+' '+[...c.pts.slice(0,3)].map(v=>v.toFixed(1)).join(',')+' -> '+[...c.pts.slice(3*(c.n-1),3*c.n)].map(v=>v.toFixed(1)).join(',')).join('\\n')})", pi))
a.close()
