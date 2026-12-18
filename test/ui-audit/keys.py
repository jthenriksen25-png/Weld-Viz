from h import App
import sys
a=App(); a.demo()
print(a.ev("""(()=>{const {S}=__weld; const out={}; const ch=[...S.chainsByKey.values()];
 const sel=(f)=>ch.filter(f).map(c=>c.key);
 const P=(c,i)=>[c.pts[3*i],c.pts[3*i+1],c.pts[3*i+2]];
 const mid=(c)=>{const i=Math.floor(c.n/2); return P(c,i)};
 out.sqOuterBottom=sel(c=>c.part===4&&Math.abs(c.pts[1]-12)<1e-3&&Math.abs(P(c,c.n-1)[1]-12)<1e-3&&Math.max(Math.abs(mid(c)[0]+20),Math.abs(mid(c)[2]-105))>21.5);
 return JSON.stringify(out)})()"""))
a.close()
