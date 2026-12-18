import fs from 'fs'; import { createRequire } from 'module';
import { extractEdges } from '../src/engine.js';
const require = createRequire(import.meta.url);
const occt = await require('occt-import-js')();
const res = occt.ReadStepFile(new Uint8Array(fs.readFileSync('testdata/test_asm.step')), {linearUnit:'millimeter', linearDeflectionType:'bounding_box_ratio', linearDeflection:0.001, angularDeflection:0.3});
const m = res.meshes[0];
const nT=m.index.array.length/3; const faceIds=new Int32Array(nT).fill(-1); m.brep_faces.forEach((f,i)=>{for(let t=f.first;t<=f.last;t++)faceIds[t]=i;});
for (const rot of [false,true]) {
  const pos=new Float32Array(m.attributes.position.array);
  if(rot) for(let k=0;k<pos.length;k+=3){const y=pos[k+1],z=pos[k+2]; pos[k+1]=z; pos[k+2]=-y;}
  const e=extractEdges(pos,new Uint32Array(m.index.array),faceIds,{angle:30});
  console.log('rot',rot,'chains',e.chains.length,'closed',e.chains.filter(c=>c.closed).length, e.chains.map(c=>c.n+(c.closed?'c':'')).join(' '));
}
console.log(Array.from(new Float32Array(m.attributes.position.array).slice(0,36)).map(v=>+v.toFixed(2)).join(','));
console.log(Array.from(m.index.array.slice(0,30)).join(','));
