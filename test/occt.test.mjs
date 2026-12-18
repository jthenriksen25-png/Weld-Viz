import fs from 'fs'; import { createRequire } from 'module';
import { extractEdges } from '../src/engine.js';
const require = createRequire(import.meta.url);
const occt = await require('occt-import-js')();
const buf = fs.readFileSync('testdata/test_asm.step');
const t0=performance.now();
const res = occt.ReadStepFile(new Uint8Array(buf), {linearUnit:'millimeter', linearDeflectionType:'bounding_box_ratio', linearDeflection:0.001, angularDeflection:0.3});
console.log('success',res.success,'meshes',res.meshes.length,'ms',(performance.now()-t0).toFixed(0));
console.log(JSON.stringify(res.root,null,0).slice(0,400));
for (const m of res.meshes) {
  const nT=m.index.array.length/3;
  const faceIds=new Int32Array(nT); (m.brep_faces||[]).forEach((f,i)=>{ for(let t=f.first;t<=f.last;t++) faceIds[t]=i; });
  const e=extractEdges(new Float32Array(m.attributes.position.array), new Uint32Array(m.index.array), faceIds, {angle:30});
  console.log(m.name, 'color',m.color,'tris',nT,'faces',(m.brep_faces||[]).length,'chains',e.chains.length,'closed',e.chains.filter(c=>c.closed).length);
}
