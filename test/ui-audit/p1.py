from h import App
import json
a=App(); a.demo()
r=a.ev("""JSON.stringify(__weld.S.parts.map((p,i)=>{const g=p.mesh.geometry; g.computeBoundingBox(); const b=g.boundingBox; return [i,p.name,b.min.toArray().map(v=>+v.toFixed(0)),b.max.toArray().map(v=>+v.toFixed(0))]}))""")
print(r)
r=a.ev("""JSON.stringify([...__weld.S.chainsByKey.values()].filter(c=>!c.virtual&&__weld.S.parts[c.part].name.includes('snipe')).map(c=>({k:c.key,n:c.n,len:+c.length.toFixed(1),closed:c.closed,a:[0,1,2].map(i=>+c.pts[i].toFixed(1)),b:[0,1,2].map(i=>+c.pts[3*(c.n-1)+i].toFixed(1))})))""")
print(r)
a.close()
