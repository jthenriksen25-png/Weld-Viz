// Export writers for weld solids (STEP = planar-faced MANIFOLD_SOLID_BREP, readable as solids by CAD). Pure JS (no DOM) so they can be tested in Node.
// Input solids: [{ name, color:[r,g,b] 0..1, pos:ArrayLike<number>, idx:ArrayLike<number> }]

const enc = new TextEncoder();

/* ---------------- clean-up: weld verts, drop degenerates, consistent outward winding */
export function cleanSolid(pos, idx, q = 1e-4) {
  const map = new Map(), v = [], remap = new Int32Array(pos.length / 3);
  for (let i = 0; i < pos.length / 3; i++) {
    const x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2];
    const k = Math.round(x / q) + ',' + Math.round(y / q) + ',' + Math.round(z / q);
    let id = map.get(k);
    if (id === undefined) { id = v.length; v.push([x, y, z]); map.set(k, id); }
    remap[i] = id;
  }
  const tris = [], seen = new Set();
  for (let i = 0; i < idx.length; i += 3) {
    const a = remap[idx[i]], b = remap[idx[i + 1]], c = remap[idx[i + 2]];
    if (a === b || b === c || a === c) continue;
    const A = v[a], B = v[b], C = v[c];
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], wx = C[0] - A[0], wy = C[1] - A[1], wz = C[2] - A[2];
    const cx = uy * wz - uz * wy, cy = uz * wx - ux * wz, cz = ux * wy - uy * wx;
    if (Math.hypot(cx, cy, cz) < 1e-9) continue;
    const key = [a, b, c].sort((x, y) => x - y).join('_');
    if (seen.has(key)) continue; // duplicate face
    seen.add(key);
    tris.push([a, b, c]);
  }
  // orientation: BFS over manifold edges
  const em = new Map();
  tris.forEach((t, ti) => { for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], key = a < b ? a + '_' + b : b + '_' + a; (em.get(key) || em.set(key, []).get(key)).push(ti); } });
  const done = new Uint8Array(tris.length);
  const dirOf = (t, a, b) => { for (let k = 0; k < 3; k++) if (t[k] === a && t[(k + 1) % 3] === b) return 1; else if (t[k] === b && t[(k + 1) % 3] === a) return -1; return 0; };
  const comps = [];
  for (let s = 0; s < tris.length; s++) {
    if (done[s]) continue;
    const comp = [s]; done[s] = 1;
    for (let qi = 0; qi < comp.length; qi++) {
      const t = tris[comp[qi]];
      for (let k = 0; k < 3; k++) {
        const a = t[k], b = t[(k + 1) % 3], key = a < b ? a + '_' + b : b + '_' + a, nb = em.get(key);
        if (nb.length !== 2) continue;
        const o = nb[0] === comp[qi] ? nb[1] : nb[0];
        if (done[o]) continue;
        if (dirOf(tris[o], a, b) === 1) tris[o] = [tris[o][0], tris[o][2], tris[o][1]];
        done[o] = 1; comp.push(o);
      }
    }
    comps.push(comp);
  }
  for (const comp of comps) {
    let vol = 0;
    for (const ti of comp) { const [a, b, c] = tris[ti], A = v[a], B = v[b], C = v[c]; vol += (A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0])) / 6; }
    if (vol < 0) for (const ti of comp) tris[ti] = [tris[ti][0], tris[ti][2], tris[ti][1]];
  }
  return { v, tris };
}

const triNormal = (v, [a, b, c]) => {
  const A = v[a], B = v[b], C = v[c];
  const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], wx = C[0] - A[0], wy = C[1] - A[1], wz = C[2] - A[2];
  let x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};

/* ---------------- STEP (faceted B-rep, AP214, mm) */
const f = (x) => { let s = (Math.abs(x) < 1e-12 ? 0 : x).toPrecision(9); if (!/[.eE]/.test(s)) s += '.'; else if (/^-?\d+e/i.test(s)) s = s.replace(/e/i, '.E'); return s.toUpperCase(); };
const esc = (s) => String(s).replace(/'/g, "''").replace(/[^\x20-\x7e]/g, '?');

export function writeSTEP(solids, { name = 'Welds' } = {}) {
  const out = [];
  let n = 0;
  const E = (s) => { out.push(`#${++n}=${s};`); return n; };
  const cleaned = solids.map((s) => ({ ...s, ...cleanSolid(s.pos, s.idx) })).filter((s) => s.tris.length);
  const appCtx = E("APPLICATION_CONTEXT('automotive design')");
  E(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,#${appCtx})`);
  const mech = E(`MECHANICAL_CONTEXT('none',#${appCtx},'mechanical')`);
  const prod = E(`PRODUCT('${esc(name)}','${esc(name)}','',(#${mech}))`);
  E(`PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,(#${prod}))`);
  const pdf = E(`PRODUCT_DEFINITION_FORMATION_WITH_SPECIFIED_SOURCE('1','',#${prod},.NOT_KNOWN.)`);
  const pdc = E(`PRODUCT_DEFINITION_CONTEXT('part definition',#${appCtx},'design')`);
  const pd = E(`PRODUCT_DEFINITION('design','',#${pdf},#${pdc})`);
  const pds = E(`PRODUCT_DEFINITION_SHAPE('','',#${pd})`);
  const lu = E('( LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.) )');
  const au = E('( NAMED_UNIT(*) PLANE_ANGLE_UNIT() SI_UNIT($,.RADIAN.) )');
  const su = E('( NAMED_UNIT(*) SI_UNIT($,.STERADIAN.) SOLID_ANGLE_UNIT() )');
  const unc = E(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-05),#${lu},'distance_accuracy_value','')`);
  const ctx = E(`( GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#${unc})) GLOBAL_UNIT_ASSIGNED_CONTEXT((#${lu},#${au},#${su})) REPRESENTATION_CONTEXT('ID1','3D') )`);
  const o = E("CARTESIAN_POINT('',(0.,0.,0.))"), dz = E("DIRECTION('',(0.,0.,1.))"), dx = E("DIRECTION('',(1.,0.,0.))");
  const ax = E(`AXIS2_PLACEMENT_3D('',#${o},#${dz},#${dx})`);
  const breps = [], styled = [];
  for (const s of cleaned) {
    const pid = s.v.map((p) => E(`CARTESIAN_POINT('',(${f(p[0])},${f(p[1])},${f(p[2])}))`));
    const vid = pid.map((id) => E(`VERTEX_POINT('',#${id})`));
    const edges = new Map();
    const edgeOf = (a, b) => {
      const lo = Math.min(a, b), hi = Math.max(a, b), k = lo + '_' + hi;
      let id = edges.get(k);
      if (id === undefined) {
        const P = s.v[lo], Q = s.v[hi];
        const d = [Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]], len = Math.hypot(...d) || 1;
        const dir = E(`DIRECTION('',(${f(d[0] / len)},${f(d[1] / len)},${f(d[2] / len)}))`);
        const vec = E(`VECTOR('',#${dir},${f(len)})`);
        const ln = E(`LINE('',#${pid[lo]},#${vec})`);
        id = E(`EDGE_CURVE('',#${vid[lo]},#${vid[hi]},#${ln},.T.)`);
        edges.set(k, id);
      }
      return id;
    };
    const faces = s.tris.map((t) => {
      const nrm = triNormal(s.v, t), A = s.v[t[0]], B = s.v[t[1]];
      const e0 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l0 = Math.hypot(...e0) || 1;
      const nd = E(`DIRECTION('',(${f(nrm[0])},${f(nrm[1])},${f(nrm[2])}))`), rd = E(`DIRECTION('',(${f(e0[0] / l0)},${f(e0[1] / l0)},${f(e0[2] / l0)}))`);
      const pl = E(`PLANE('',#${E(`AXIS2_PLACEMENT_3D('',#${pid[t[0]]},#${nd},#${rd})`)})`);
      const oes = [0, 1, 2].map((k) => { const a = t[k], b = t[(k + 1) % 3]; return E(`ORIENTED_EDGE('',*,*,#${edgeOf(a, b)},${a < b ? '.T.' : '.F.'})`); });
      const loop = E(`EDGE_LOOP('',(${oes.map((x) => '#' + x).join(',')}))`);
      const fb = E(`FACE_OUTER_BOUND('',#${loop},.T.)`);
      return E(`ADVANCED_FACE('',(#${fb}),#${pl},.T.)`);
    });
    const shell = E(`CLOSED_SHELL('',(${faces.map((x) => '#' + x).join(',')}))`);
    const br = E(`MANIFOLD_SOLID_BREP('${esc(s.name)}',#${shell})`);
    breps.push(br);
    const [r, g, b] = s.color || [0.9, 0.5, 0.1];
    const c1 = E(`COLOUR_RGB('',${f(r)},${f(g)},${f(b)})`);
    const c2 = E(`FILL_AREA_STYLE_COLOUR('',#${c1})`), c3 = E(`FILL_AREA_STYLE('',(#${c2}))`), c4 = E(`SURFACE_STYLE_FILL_AREA(#${c3})`);
    const c5 = E(`SURFACE_SIDE_STYLE('',(#${c4}))`), c6 = E(`SURFACE_STYLE_USAGE(.BOTH.,#${c5})`), c7 = E(`PRESENTATION_STYLE_ASSIGNMENT((#${c6}))`);
    styled.push(E(`STYLED_ITEM('color',(#${c7}),#${br})`));
  }
  const sr = E(`SHAPE_REPRESENTATION('${esc(name)}',(#${ax}${breps.map((b) => ',#' + b).join('')}),#${ctx})`);
  E(`SHAPE_DEFINITION_REPRESENTATION(#${pds},#${sr})`);
  E(`MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION('',(${styled.map((x) => '#' + x).join(',')}),#${ctx})`);
  const head = `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('WeldViz weld solids'),'2;1');\nFILE_NAME('${esc(name)}.step','${new Date().toISOString().slice(0, 19)}',(''),(''),'WeldViz','WeldViz','');\nFILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));\nENDSEC;\nDATA;\n`;
  return head + out.join('\n') + '\nENDSEC;\nEND-ISO-10303-21;\n';
}

/* ---------------- STL (binary) */
export function writeSTL(solids) {
  const cl = solids.map((s) => cleanSolid(s.pos, s.idx));
  const nt = cl.reduce((a, c) => a + c.tris.length, 0);
  const buf = new ArrayBuffer(84 + 50 * nt), dv = new DataView(buf);
  const hd = enc.encode('WeldViz weld solids (mm)'); new Uint8Array(buf).set(hd.subarray(0, 80), 0);
  dv.setUint32(80, nt, true);
  let o = 84;
  for (const c of cl) for (const t of c.tris) {
    const nrm = triNormal(c.v, t);
    for (const x of nrm) { dv.setFloat32(o, x, true); o += 4; }
    for (const i of t) for (const x of c.v[i]) { dv.setFloat32(o, x, true); o += 4; }
    dv.setUint16(o, 0, true); o += 2;
  }
  return new Uint8Array(buf);
}

/* ---------------- OBJ + MTL */
export function writeOBJ(solids, mtlName = 'welds.mtl') {
  let obj = `# WeldViz weld solids (mm)\nmtllib ${mtlName}\n`, mtl = '';
  let off = 1;
  solids.forEach((s, i) => {
    const c = cleanSolid(s.pos, s.idx), mat = 'weld' + i, [r, g, b] = s.color || [0.9, 0.5, 0.1];
    mtl += `newmtl ${mat}\nKd ${r.toFixed(4)} ${g.toFixed(4)} ${b.toFixed(4)}\nKa 0 0 0\nKs 0.3 0.3 0.3\nNs 40\nd 1\n\n`;
    obj += `o ${String(s.name).replace(/\s+/g, '_')}\nusemtl ${mat}\n`;
    for (const p of c.v) obj += `v ${p[0].toFixed(5)} ${p[1].toFixed(5)} ${p[2].toFixed(5)}\n`;
    for (const t of c.tris) obj += `f ${t[0] + off} ${t[1] + off} ${t[2] + off}\n`;
    off += c.v.length;
  });
  return { obj, mtl };
}

/* ---------------- 3MF */
export function write3MF(solids) {
  const hex = (c) => '#' + c.map((x) => Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  const cl = solids.map((s) => cleanSolid(s.pos, s.idx));
  let mats = '', objs = '', items = '';
  solids.forEach((s, i) => {
    mats += `<base name="${esc(s.name)}" displaycolor="${hex(s.color || [0.9, 0.5, 0.1])}"/>`;
    const c = cl[i];
    objs += `<object id="${i + 1}" name="${esc(s.name)}" type="model" pid="1" pindex="${i}"><mesh><vertices>${c.v.map((p) => `<vertex x="${p[0].toFixed(5)}" y="${p[1].toFixed(5)}" z="${p[2].toFixed(5)}"/>`).join('')}</vertices><triangles>${c.tris.map((t) => `<triangle v1="${t[0]}" v2="${t[1]}" v3="${t[2]}"/>`).join('')}</triangles></mesh></object>`;
    items += `<item objectid="${i + 1}"/>`;
  });
  const model = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><basematerials id="1">${mats}</basematerials>${objs}</resources><build>${items}</build></model>`;
  return zip([
    { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>' },
    { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>' },
    { name: '3D/3dmodel.model', data: model },
  ]);
}

/* ---------------- minimal ZIP (STORE) */
let crcT;
function crc32(b) {
  if (!crcT) { crcT = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; } }
  let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
export function zip(files) {
  const parts = [], central = [];
  let off = 0;
  for (const f0 of files) {
    const nm = enc.encode(f0.name), data = typeof f0.data === 'string' ? enc.encode(f0.data) : f0.data, crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, 0, true); h.setUint16(12, 0x21, true);
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
    parts.push(new Uint8Array(h.buffer), nm, data);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(12, 0, true); c.setUint16(14, 0x21, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), nm);
    off += 30 + nm.length + data.length;
  }
  const csize = central.reduce((a, b) => a + b.length, 0);
  const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
  const all = [...parts, ...central, new Uint8Array(e.buffer)];
  const out = new Uint8Array(all.reduce((a, b) => a + b.length, 0)); let p = 0;
  for (const b of all) { out.set(b, p); p += b.length; }
  return out;
}

export function writeOBJZip(solids) {
  const { obj, mtl } = writeOBJ(solids);
  return zip([{ name: 'welds.obj', data: obj }, { name: 'welds.mtl', data: mtl }]);
}
