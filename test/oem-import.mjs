// Imports every testdata/oem/*.step with the app's STEP reader (occt-import-js, same options as core.js) and edge extractor.
import fs from 'fs'; import { createRequire } from 'module';
import { extractEdges } from '../src/engine.js';
const require = createRequire(import.meta.url);
const occt = await require('occt-import-js')();
let bad=0;
const dirs=['testdata/oem',...fs.readdirSync('testdata/oem').filter(d=>d.startsWith('cycle-')).map(d=>'testdata/oem/'+d)];
for (const f of dirs.flatMap(d=>fs.readdirSync(d).filter(f=>f.endsWith('.step')).sort().map(f=>d+'/'+f))) {
  const res = occt.ReadStepFile(new Uint8Array(fs.readFileSync(f)), {linearUnit:'millimeter', linearDeflectionType:'bounding_box_ratio', linearDeflection:0.001, angularDeflection:0.3});
  const rows=res.meshes.map(m=>{ const nT=m.index.array.length/3, fid=new Int32Array(nT);
    (m.brep_faces||[]).forEach((b,i)=>{ for(let t=b.first;t<=b.last;t++) fid[t]=i; });
    const e=extractEdges(new Float32Array(m.attributes.position.array), new Uint32Array(m.index.array), fid, {angle:30});
    return `${m.name}:${(m.brep_faces||[]).length}f/${e.chains.length}e`; });
  if(!res.success||!res.meshes.length) bad++;
  console.log(res.success?'OK  ':'FAIL', f, res.meshes.length, 'parts |', rows.join(' '));
}
console.log(bad? bad+' FAILED':'ALL IMPORTED'); process.exit(bad?1:0);
