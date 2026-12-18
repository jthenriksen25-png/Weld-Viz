import * as THREE from 'three';
import fs from 'fs';
import { extractEdges, buildWeld, makeTester, defaultParams } from '../src/engine.js';
import { writeSTEP, writeSTL, writeOBJZip, write3MF, cleanSolid } from '../src/export.js';
const box=(w,h,d,x,y,z)=>{const g=new THREE.BoxGeometry(w,h,d);g.translate(x,y,z);return new THREE.Mesh(g,new THREE.MeshBasicMaterial());};
const base=box(100,10,100,0,-5,0), plate=box(6,50,100,0,25,0);
const e=extractEdges(plate.geometry.attributes.position.array,plate.geometry.index.array,null,{});
const t=e.chains.find(c=>Math.abs(c.pts[0]-3)<1e-4&&Math.abs(c.pts[1])<1e-4&&Math.abs(c.pts[3]-3)<1e-4&&Math.abs(c.pts[4])<1e-4); t.key='k';
const tester=makeTester(()=>[base,plate]);
const mk=(type,params)=>{const w={type,params:{...defaultParams(type),...params},reverse:false,flip:false};const r=buildWeld(w,[t],{...tester,dimOffset:10,closed:true});return {name:type,color:[1,.5,0],pos:r.geometry.attributes.position.array,idx:r.geometry.index.array};};
const solids=[mk('fillet',{leg1:6}),mk('stitch',{stitchLen:20,pitch:40}),mk('fillet',{ripple:true})];
for(const s of solids){const c=cleanSolid(s.pos,s.idx);const em=new Map();c.tris.forEach(tr=>{for(let k=0;k<3;k++){const a=tr[k],b=tr[(k+1)%3];const key=a+'>'+b;em.set(key,(em.get(key)||0)+1);}});let bad=0;for(const [k,v] of em){const [a,b]=k.split('>');if(v!==1||em.get(b+'>'+a)!==1)bad++;}console.log(s.name,'tris',c.tris.length,'bad edges',bad);}
fs.writeFileSync('/tmp/w.step',writeSTEP(solids,{name:'Welds'}));
fs.writeFileSync('/tmp/w.stl',writeSTL(solids));fs.writeFileSync('/tmp/w.zip',writeOBJZip(solids));fs.writeFileSync('/tmp/w.3mf',write3MF(solids));
console.log('written');
