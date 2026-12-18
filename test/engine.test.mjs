import * as THREE from 'three';
import { extractEdges, buildWeld, makeTester, defaultParams, computeIntervals, sampleAt } from '../src/engine.js';

function boxMesh(w,h,d,x,y,z){
  const g = new THREE.BoxGeometry(w,h,d); g.translate(x,y,z);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial());
}
function faceIdsBox(){ const a=new Int32Array(12); for(let i=0;i<12;i++)a[i]=i>>1; return a; }
let fails=0; const ok=(c,m)=>{ if(!c){fails++;console.log('FAIL',m);} else console.log('ok  ',m); };

const base = boxMesh(100,10,100, 0,-5,0);          // top at y=0
const plate = boxMesh(6,50,100, 0,25,0);           // x -3..3, y 0..50, z -50..50
for (const useFaces of [true,false]) {
  const e = extractEdges(plate.geometry.attributes.position.array, plate.geometry.index.array, useFaces?faceIdsBox():null, {angle:30});
  ok(e.chains.length===12, `box has 12 chains (faceIds=${useFaces}) got ${e.chains.length}`);
  ok(e.chains.every(c=>!c.closed && c.n===2), 'all chains open 2-pt');
}
const e = extractEdges(plate.geometry.attributes.position.array, plate.geometry.index.array, null, {});
const target = e.chains.find(c=>{ const p=c.pts; return Math.abs(p[0]-3)<1e-4 && Math.abs(p[1])<1e-4 && Math.abs(p[3]-3)<1e-4 && Math.abs(p[4])<1e-4; });
ok(!!target, 'found bottom edge chain at x=3,y=0'); target.key='p:t';
const tester = makeTester(()=>[base,plate]);
ok(tester.isInside(new THREE.Vector3(0,25,0)), 'inside plate');
ok(!tester.isInside(new THREE.Vector3(10,25,0)), 'outside plate');
const ctx = { ...tester, dimOffset: 10 };
const weld = { type:'fillet', params:{...defaultParams('fillet'), leg1:6}, reverse:false, flip:false };
let r = buildWeld(weld,[target],ctx);
let bb = new THREE.Box3().setFromBufferAttribute(r.geometry.attributes.position);
console.log('fillet bbox', bb.min.toArray().map(v=>+v.toFixed(2)), bb.max.toArray().map(v=>+v.toFixed(2)), 'side', weld.sides);
ok(Math.abs(bb.min.x-3)<0.01 && bb.max.x>8.9 && bb.max.x<9.1, 'fillet x in [3,9]');
ok(bb.min.y>-0.01 && bb.max.y>5.9 && bb.max.y<6.1, 'fillet y in [0,6]');
ok(Math.abs(bb.min.z+50)<0.01 && Math.abs(bb.max.z-50)<0.01, 'fillet full length');
// reverse should give same place
for (const rev of [true]) { const w2={...weld, sides:undefined, reverse:rev}; const r2=buildWeld(w2,[target],ctx); const b2=new THREE.Box3().setFromBufferAttribute(r2.geometry.attributes.position); ok(Math.abs(b2.max.x-9)<0.1 && Math.abs(b2.max.y-6)<0.1, 'reversed chain same place (auto side)'); 
  // keep side cache then reverse
  const w3={...weld, reverse:true}; const r3=buildWeld(w3,[target],ctx); const b3=new THREE.Box3().setFromBufferAttribute(r3.geometry.attributes.position); ok(Math.abs(b3.max.x-9)<0.1 && Math.abs(b3.max.y-6)<0.1, 'reversed w/ cached side same place'); }
// flip -> other side config
{ const w={...weld, flip:true}; const r2=buildWeld(w,[target],ctx); const b=new THREE.Box3().setFromBufferAttribute(r2.geometry.attributes.position); console.log('flip bbox',b.min.toArray(),b.max.toArray()); ok(b.min.x<0 || b.min.y<0, 'flip goes elsewhere'); }
// stitch
{ const w={type:'stitch',params:{...defaultParams('stitch'),stitchLen:20,pitch:40,startOff:5,endOff:5},reverse:false,flip:false,sides:weld.sides};
  const iv=computeIntervals('stitch',w.params,100); console.log('stitch intervals',iv.intervals.map(a=>a.map(v=>+v.toFixed(1)).join('-')).join(' '));
  const r2=buildWeld(w,[target],ctx); ok(r2.stats.count===iv.intervals.length, 'stitch count '+r2.stats.count); console.log('dims', r2.dims.map(d=>d.kind+':'+d.value.toFixed(1)).join(' ')); }
{ for (const pat of ['ends','center']) { const iv=computeIntervals('stitch',{...defaultParams('stitch'),stitchLen:20,pitch:40,pattern:pat,startOff:5,endOff:5},100); console.log(pat, iv.intervals.map(a=>a.map(v=>+v.toFixed(1)).join('-')).join(' ')); } }
// tack
{ const w={type:'tack',params:{...defaultParams('tack')},reverse:false,flip:false,sides:weld.sides}; const r2=buildWeld(w,[target],ctx); ok(r2.stats.count===2,'tack ends count 2'); }
// ripple
{ const w={type:'fillet',params:{...defaultParams('fillet'),ripple:true},reverse:false,flip:false,sides:weld.sides}; const r2=buildWeld(w,[target],ctx); console.log('ripple verts', r2.geometry.attributes.position.count); }
// groove: butt joint of two coplanar plates with 0 gap
{ const A=boxMesh(100,6,100,-50,0,0), B=boxMesh(100,6,100,50,0,0); // gap 0 at x=0, top y=3
  const ea=extractEdges(A.geometry.attributes.position.array,A.geometry.index.array,null,{});
  const ch=ea.chains.find(c=>Math.abs(c.pts[0])<1e-4 && Math.abs(c.pts[1]-3)<1e-4 && Math.abs(c.pts[3])<1e-4 && Math.abs(c.pts[4]-3)<1e-4); ch.key='a';
  const t2=makeTester(()=>[A,B]);
  const w={type:'groove',params:{...defaultParams('groove'),width:10,height:2},reverse:false,flip:false};
  const r2=buildWeld(w,[ch],{...t2,dimOffset:10}); const b=new THREE.Box3().setFromBufferAttribute(r2.geometry.attributes.position); console.log('groove bbox',b.min.toArray().map(v=>+v.toFixed(2)),b.max.toArray().map(v=>+v.toFixed(2)),w.sides);
  ok(b.max.y>4.9&&b.max.y<5.1&&b.min.y>2.9, 'groove cap on top face y 3..5'); ok(Math.abs(b.min.x+5)<0.1&&Math.abs(b.max.x-5)<0.1,'groove width 10 centered'); }
// plug
{ const sh=new THREE.Shape(); sh.moveTo(-30,-30);sh.lineTo(30,-30);sh.lineTo(30,30);sh.lineTo(-30,30);sh.lineTo(-30,-30);
  const hole=new THREE.Path(); hole.absarc(0,0,10,0,Math.PI*2,true); sh.holes.push(hole);
  const g=new THREE.ExtrudeGeometry(sh,{depth:8,bevelEnabled:false,curveSegments:24}); g.rotateX(-Math.PI/2);
  const top=new THREE.Mesh(g,new THREE.MeshBasicMaterial()); const bs=boxMesh(100,10,100,0,-5,0);
  const ep=extractEdges(g.attributes.position.array,g.index?g.index.array:null,null,{});
  const loops=ep.chains.filter(c=>c.closed); console.log('closed loops', loops.length, loops.map(l=>l.n));
  const topLoop=loops.find(l=>Math.abs(l.pts[1]-8)<1e-3); topLoop.key='h';
  const t2=makeTester(()=>[top,bs]);
  const w={type:'plug',params:{...defaultParams('plug'),fill:100,crown:1.5},reverse:false,flip:false};
  const r2=buildWeld(w,[topLoop],{...t2,dimOffset:10}); const b=new THREE.Box3().setFromBufferAttribute(r2.geometry.attributes.position);
  console.log('plug bbox',b.min.toArray().map(v=>+v.toFixed(2)),b.max.toArray().map(v=>+v.toFixed(2)),'depth',w.autoDepth,r2.stats,r2.dims[0].kind,r2.dims[0].value.toFixed(2), r2.errors);
  ok(Math.abs(w.autoDepth.h-8)<0.1,'plug depth detected 8'); ok(Math.abs(b.max.y-9.5)<0.05,'plug crown top 9.5');
  const w2={...w,params:{...w.params,fill:50}}; const r3=buildWeld(w2,[topLoop],{...t2,dimOffset:10}); const b3=new THREE.Box3().setFromBufferAttribute(r3.geometry.attributes.position); ok(Math.abs(b3.max.y-4)<0.05,'plug 50% recess at y=4'); }
// rounded corner must be its own edge when CAD faces are known
{ const sh=new THREE.Shape(); sh.moveTo(-30,-30);sh.lineTo(30,-30);sh.lineTo(30,20);sh.absarc(20,20,10,0,Math.PI/2,false);sh.lineTo(-30,30);sh.lineTo(-30,-30);
  const g=new THREE.ExtrudeGeometry(sh,{depth:8,bevelEnabled:false,curveSegments:12}).toNonIndexed(); g.rotateX(-Math.PI/2);
  const pos=g.attributes.position.array, nT=pos.length/9, fid=new Int32Array(nT);
  for(let t=0;t<nT;t++){ const cx=(pos[9*t]+pos[9*t+3]+pos[9*t+6])/3, cy=(pos[9*t+1]+pos[9*t+4]+pos[9*t+7])/3, cz=(pos[9*t+2]+pos[9*t+5]+pos[9*t+8])/3;
    const sx=cx, sy=-cz; // shape coords
    if(Math.abs(cy-4)>3.9) fid[t]= cy>4?0:1; else if(sx>20&&sy>20) fid[t]=9; else if(Math.abs(sx-30)<1e-3) fid[t]=2; else if(Math.abs(sy-30)<1e-3) fid[t]=3; else if(Math.abs(sx+30)<1e-3) fid[t]=4; else fid[t]=5; }
  const withF=extractEdges(pos,null,fid,{angle:30}), noF=extractEdges(pos,null,null,{angle:30});
  const topW=withF.chains.filter(c=>Math.abs(c.pts[1]-8)<1e-3 && Math.abs(c.pts[3*(c.n-1)+1]-8)<1e-3);
  console.log('rounded corner: top chains with faces',topW.length,'without',noF.chains.filter(c=>Math.abs(c.pts[1]-8)<1e-3).length);
  ok(topW.length>=5,'fillet corner splits edge chain (>=5 top chains: 3 walls... got '+topW.length+')'); }
// perf: sphere-ish big mesh
{ const g=new THREE.SphereGeometry(100,400,300); const t0=performance.now(); const ee=extractEdges(g.attributes.position.array,g.index.array,null,{}); console.log('perf: 240k tris edges in',(performance.now()-t0).toFixed(0),'ms chains',ee.chains.length); }
console.log(fails? `${fails} FAILURES`:'ALL PASSED'); process.exit(fails?1:0);
