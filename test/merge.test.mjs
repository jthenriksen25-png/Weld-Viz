import * as THREE from 'three';
import { extractEdges, buildWeld, makeTester, defaultParams, mergeChains, projectToPath } from '../src/engine.js';
let fails=0; const ok=(c,m)=>{ if(!c){fails++;console.log('FAIL',m);} else console.log('ok  ',m); };
const sh=new THREE.Shape(); [[0,0],[100,0],[100,6],[6,6],[6,100],[0,100]].forEach(([x,y],i)=>i?sh.lineTo(x,y):sh.moveTo(x,y));
const g=new THREE.ExtrudeGeometry(sh,{depth:50,bevelEnabled:false}); g.rotateX(-Math.PI/2); // plan on xz, y up 0..50 (z flipped)
const wall=new THREE.Mesh(g,new THREE.MeshBasicMaterial()); wall.updateMatrixWorld();
const base=new THREE.Mesh(new THREE.BoxGeometry(300,10,300).translate(50,-5,-50),new THREE.MeshBasicMaterial());
const e=extractEdges(g.attributes.position.array,g.index?g.index.array:null,null,{});
const bot=e.chains.filter(c=>{for(let i=0;i<c.n;i++) if(Math.abs(c.pts[3*i+1])>1e-3) return false; return true;});
console.log('bottom chains',bot.length); bot.forEach((c,i)=>c.key='k'+i);
const outer=bot.filter(c=>{const x=[0,c.n-1].map(i=>[c.pts[3*i],c.pts[3*i+2]]); return x.every(q=>Math.abs(q[0])<1e-3||Math.abs(q[1])<1e-3) && c.length>50 && (x.every(q=>Math.abs(q[0])<1e-3)||x.every(q=>Math.abs(q[1])<1e-3));});
console.log('outer',outer.length,outer.map(c=>c.length.toFixed(1)));
const merged=mergeChains(outer); ok(merged.length===1,'merged to one path'); ok(Math.abs(merged[0].length-200)<0.1,'length 200 got '+merged[0].length);
const t=makeTester(()=>[base,wall]);
const w={type:'stitch',params:{...defaultParams('stitch'),stitchLen:30,pitch:60,startOff:0,endOff:0,pattern:'start'},reverse:false,flip:false};
const r=buildWeld(w,outer,{...t,dimOffset:10});
console.log(r.errors,r.stats,r.dims.map(d=>d.kind+':'+d.value.toFixed(1)).join(' '));
ok(!r.errors.length,'no errors');
// the stitch crossing the corner (s=60..90 / 120..150 -> corner at 100 lies in 120-150? no) use pitch so that one straddles corner
const w2={...w,params:{...w.params,stitchLen:40,pitch:70,pattern:'start'},sides:undefined};
const r2=buildWeld(w2,outer,{...t,dimOffset:10});
console.log(r2.stats,r2.errors,r2.dims.map(d=>d.kind+':'+d.value.toFixed(1)).join(' '));
// intervals 0-40,70-110,140-180 : second crosses corner at 100 (if merged path starts at one outer end)
const pos=r2.geometry.attributes.position; let nearCorner=0; for(let i=0;i<pos.count;i++){ if(Math.hypot(pos.getX(i),pos.getZ(i))<12) nearCorner++; }
ok(nearCorner>0,'geometry near corner '+nearCorner);
// unlinked gives >= more pieces
const w3={...w2,link:false,sides:undefined}; const r3=buildWeld(w3,outer,{...t,dimOffset:10}); console.log('unlinked count',r3.stats.count,'linked',r2.stats.count);
ok(r3.stats.count!==r2.stats.count,'link changes pattern');
// refs
const ch=merged[0]; ok(Math.abs(projectToPath(ch,new THREE.Vector3(50,0,0))-Math.min(50,150))<60,'projectToPath sane');
const w4={type:'fillet',params:{...defaultParams('fillet'),startRef:[30,0,0]},reverse:false,flip:false};
const r4=buildWeld(w4,[outer[0]],{...t,dimOffset:10}); console.log('ref dims',r4.dims.map(d=>d.kind+':'+d.value.toFixed(1)).join(' '),r4.errors);
console.log(fails?'FAILURES '+fails:'ALL PASSED');
{ // location by picked points on the merged bent path
  const ordered = merged[0];
  const mid = new THREE.Vector3(...[0,1,2].map(i=>ordered.pts[i])); // path start point
  const sm = (s)=>{ const q=ordered; let acc=0; for(let i=0;i<q.segN;i++){ const l=q.cum[i+1]-q.cum[i]; if(s<=q.cum[i+1]) { const t=(s-q.cum[i])/l; return [0,1,2].map(a=>q.pts[3*i+a]+t*(q.pts[3*((i+1)%q.n)+a]-q.pts[3*i+a])); } } };
  const ref = sm(50); const endRef = sm(170);
  const wr={type:'stitch',params:{...defaultParams('stitch'),stitchLen:20,pitch:40,startRef:ref,endRef,startOff:5,endOff:5},reverse:false,flip:false};
  const rr=buildWeld(wr,outer,{...t,dimOffset:10});
  const kinds=rr.dims.map(d=>d.kind+':'+d.value.toFixed(1)).join(' ');
  console.log('refs dims',kinds, rr.errors);
  ok(rr.dims.find(d=>d.kind==='start' && Math.abs(d.value-5)<0.2),'start dim = 5 from picked point');
  ok(rr.dims.find(d=>d.kind==='end' && Math.abs(d.value-5)<0.2),'end dim = 5 to picked point');
  ok(rr.dims.find(d=>d.kind==='start').poly.length>=2,'dim follows path');
  // region 55..165 across corner (100): count stitches 55-75, 95-115, 135-155
  ok(rr.stats.count===3,'stitches between refs '+rr.stats.count);
}
console.log(fails?'FAILURES '+fails:'ALL PASSED (final)');
{ const w5={...w,sides:undefined,params:{...w.params,stitchLen:60,pitch:200,pattern:'start',startOff:70}}; const r5=buildWeld(w5,outer,{...t,dimOffset:10}); ok(!r5.stats.breaks && !r5.stats.lofts,'ordinary bend has no break (breaks='+(r5.stats.breaks||0)+')'); }
{ // two-point dimension: weld starts exactly 8 mm (straight line) from a picked point
  const ch=merged[0]; const R=[40,0,-30]; // a point beside the path
  const dimW={type:'fillet',params:{...defaultParams('fillet'),startDim:{ref:R,at:[0,0,-20],d:40}},reverse:false,flip:false};
  const rd=buildWeld(dimW,outer,{...t,dimOffset:10});
  const loc=rd.dims.find(d=>d.kind==='locate'); console.log('locate dim',loc&&loc.value, rd.errors);
  ok(loc && Math.abs(loc.value-40)<0.05,'locate dim equals the typed distance');
}
console.log(fails?'FAILURES '+fails:'ALL PASSED (dim)');
