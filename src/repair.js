// Load-time repairs for badly modeled CAD that the weld code cannot work with as it arrives.
//  - internalFaces: one solid split by an internal partition face (two bodies merged, the shared face left inside) arrives from
//    the STEP reader as two unnamed meshes that both carry that face; find those coincident face pairs so they can be dropped
//    and the pieces merged back into one part (F-71).
//  - thickenSurfaces: a sheet part sent as a zero-thickness surface (midsurface / FEA export, thicken missing) has no solid to
//    weld to; give it a thickness (twice the gap to the part it sits against, else 3 mm), centred on the surface (F-72).

// faces (per mesh) that another mesh of the same group carries too, facing the other way: list of [meshIdx, faceIdx]
export function internalFaces(defs) {
  const info = defs.map((d) => {
    const p = d.positions, idx = d.index, fid = d.faceIds, F = new Map();
    for (let t = 0; t < idx.length / 3; t++) {
      const f = fid[t]; if (f < 0) continue;
      let e = F.get(f); if (!e) { e = { lo: [1e30, 1e30, 1e30], hi: [-1e30, -1e30, -1e30], n: [0, 0, 0], area: 0 }; F.set(f, e); }
      const a = 3 * idx[3 * t], b = 3 * idx[3 * t + 1], c = 3 * idx[3 * t + 2];
      for (const v of [a, b, c]) for (let k = 0; k < 3; k++) { e.lo[k] = Math.min(e.lo[k], p[v + k]); e.hi[k] = Math.max(e.hi[k], p[v + k]); }
      const u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], w = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      e.n[0] += n[0]; e.n[1] += n[1]; e.n[2] += n[2]; e.area += Math.hypot(...n) / 2;
    }
    return F;
  });
  const out = [];
  for (let i = 0; i < info.length; i++) for (let j = i + 1; j < info.length; j++) {
    for (const [fa, A] of info[i]) for (const [fb, B] of info[j]) {
      const sz = Math.max(...A.hi.map((v, k) => v - A.lo[k]), 1), tol = 1e-4 * sz + 1e-4;
      if (A.lo.some((v, k) => Math.abs(v - B.lo[k]) > tol) || A.hi.some((v, k) => Math.abs(v - B.hi[k]) > tol)) continue;
      if (Math.abs(A.area - B.area) > 1e-3 * A.area + 1e-6) continue;
      const la = Math.hypot(...A.n), lb = Math.hypot(...B.n);
      if (la < 1e-9 || lb < 1e-9) continue;
      if ((A.n[0] * B.n[0] + A.n[1] * B.n[1] + A.n[2] * B.n[2]) / (la * lb) > -0.999) continue; // must be planar and face back
      if (la / (2 * A.area) < 0.999) continue; // planar
      out.push([i, fa], [j, fb]);
    }
  }
  return out;
}

const wkey = (p, i, q) => Math.round(p[3 * i] / q) + ',' + Math.round(p[3 * i + 1] / q) + ',' + Math.round(p[3 * i + 2] / q);

// is this mesh an open sheet (zero-thickness surface)? boundary edges long compared with its area
function sheetInfo(d) {
  const p = d.positions, idx = d.index; if (!idx) return null;
  const nT = idx.length / 3; if (!nT || nT > 20000) return null;
  const q = 1e-4, vmap = new Map(), vid = new Int32Array(p.length / 3), wp = [];
  for (let i = 0; i < p.length / 3; i++) { const k = wkey(p, i, q); let id = vmap.get(k); if (id === undefined) { id = wp.length / 3; vmap.set(k, id); wp.push(p[3 * i], p[3 * i + 1], p[3 * i + 2]); } vid[i] = id; }
  const E = new Map(); let area = 0; const tri = [];
  for (let t = 0; t < nT; t++) {
    const a = vid[idx[3 * t]], b = vid[idx[3 * t + 1]], c = vid[idx[3 * t + 2]];
    if (a === b || b === c || a === c) continue;
    const u = [wp[3 * b] - wp[3 * a], wp[3 * b + 1] - wp[3 * a + 1], wp[3 * b + 2] - wp[3 * a + 2]], w = [wp[3 * c] - wp[3 * a], wp[3 * c + 1] - wp[3 * a + 1], wp[3 * c + 2] - wp[3 * a + 2]];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n);
    if (l < 1e-12) continue;
    area += l / 2; tri.push({ v: [a, b, c], n: n.map((x) => x / l), f: d.faceIds ? d.faceIds[t] : 0 });
    for (const [x, y] of [[a, b], [b, c], [c, a]]) { const k = x < y ? x + ':' + y : y + ':' + x; E.set(k, (E.get(k) || 0) + 1); }
  }
  let bl = 0; const bnd = new Set();
  for (const [k, c] of E) if (c === 1) { const [x, y] = k.split(':').map(Number); bl += Math.hypot(wp[3 * x] - wp[3 * y], wp[3 * x + 1] - wp[3 * y + 1], wp[3 * x + 2] - wp[3 * y + 2]); bnd.add(k); }
  if (!bl || bl * bl < 4 * area) return null;
  return { wp, tri, bnd, area };
}

// distance along +-dir from o to the nearest triangle of the other parts (within max), brute force (few rays)
function castOthers(defs, self, o, dir, max, onlySelf = false) {
  let best = Infinity;
  for (let j = 0; j < defs.length; j++) {
    if (onlySelf ? j !== self : j === self) continue;
    const p = defs[j].positions, idx = defs[j].index; if (!idx) continue;
    for (let t = 0; t < idx.length; t += 3) {
      const a = 3 * idx[t], b = 3 * idx[t + 1], c = 3 * idx[t + 2];
      const e1 = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], e2 = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
      const h = [dir[1] * e2[2] - dir[2] * e2[1], dir[2] * e2[0] - dir[0] * e2[2], dir[0] * e2[1] - dir[1] * e2[0]];
      const det = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2]; if (Math.abs(det) < 1e-12) continue;
      const s = [o[0] - p[a], o[1] - p[a + 1], o[2] - p[a + 2]], f = 1 / det;
      const u = f * (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]); if (u < -1e-6 || u > 1 + 1e-6) continue;
      const qv = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]];
      const v = f * (dir[0] * qv[0] + dir[1] * qv[1] + dir[2] * qv[2]); if (v < -1e-6 || u + v > 1 + 1e-6) continue;
      const d = f * (e2[0] * qv[0] + e2[1] * qv[1] + e2[2] * qv[2]);
      if (d > 1e-6 && d < best && d <= max) best = d;
    }
  }
  return best;
}

export function thickenSurfaces(defs) {
  const notes = [];
  defs.forEach((d, di) => {
    const sh = sheetInfo(d); if (!sh) return;
    const { wp, tri, bnd } = sh;
    // a real sheet has no back wall: from a solid's face (even an unsewn or open-shell one) a ray into the metal meets the part's
    // opposite wall; from a surface it meets nothing of its own
    const byF = new Map(); tri.forEach((t) => { if (!byF.has(t.f)) byF.set(t.f, t); });
    let backs = 0;
    for (const t of byF.values()) {
      const o = [0, 1, 2].map((k) => (wp[3 * t.v[0] + k] + wp[3 * t.v[1] + k] + wp[3 * t.v[2] + k]) / 3);
      if (castOthers(defs, di, o, t.n.map((x) => -x), 1e5, true) < Infinity) backs++;
    }
    if (backs > 0.3 * byF.size) return;
    // thickness: twice the gap to the part the sheet sits against (midsurface export), else 3 mm (10ga / 11ga class)
    const gaps = [];
    const faces = new Map(); tri.forEach((t) => { if (!faces.has(t.f)) faces.set(t.f, t); });
    for (const t of faces.values()) {
      const o = [0, 1, 2].map((k) => (wp[3 * t.v[0] + k] + wp[3 * t.v[1] + k] + wp[3 * t.v[2] + k]) / 3);
      for (const s of [1, -1]) { const g = castOthers(defs, di, o, t.n.map((x) => x * s), 4); if (g < 4 && g > 0.2) gaps.push(g); }
    }
    gaps.sort((a, b) => a - b);
    const th = gaps.length ? Math.min(6, 2 * gaps[0]) : 3;
    // vertex offset direction: mitred from the distinct face normals round the vertex
    const vn = new Map();
    tri.forEach((t) => t.v.forEach((v) => { let l = vn.get(v); if (!l) { l = []; vn.set(v, l); } if (!l.some((n) => n[0] * t.n[0] + n[1] * t.n[1] + n[2] * t.n[2] > 0.999)) l.push(t.n); }));
    const off = new Map();
    for (const [v, l] of vn) {
      let m = l[0].slice();
      if (l.length === 2) { const c = l[0][0] * l[1][0] + l[0][1] * l[1][1] + l[0][2] * l[1][2]; m = l[0].map((x, k) => (x + l[1][k]) / (1 + c)); }
      else if (l.length > 2) { m = [0, 0, 0]; l.forEach((n) => { m[0] += n[0]; m[1] += n[1]; m[2] += n[2]; }); const ml = Math.hypot(...m) || 1; m = m.map((x) => x / ml); }
      off.set(v, m.map((x) => (x * th) / 2));
    }
    const nV = wp.length / 3, P = new Float32Array(nV * 6);
    for (let v = 0; v < nV; v++) { const o = off.get(v) || [0, 0, 0]; for (let k = 0; k < 3; k++) { P[3 * v + k] = wp[3 * v + k] + o[k]; P[3 * (v + nV) + k] = wp[3 * v + k] - o[k]; } }
    const I = [], FI = [];
    let maxF = 0; tri.forEach((t) => { maxF = Math.max(maxF, t.f); });
    tri.forEach((t) => { I.push(t.v[0], t.v[1], t.v[2]); FI.push(t.f); I.push(t.v[0] + nV, t.v[2] + nV, t.v[1] + nV); FI.push(t.f + maxF + 1); });
    // side walls along the open boundary (each edge keeps the winding of its triangle); one face id per straight side
    const sideIds = new Map(); let nextId = 2 * maxF + 2;
    tri.forEach((t) => {
      for (const [x, y] of [[t.v[0], t.v[1]], [t.v[1], t.v[2]], [t.v[2], t.v[0]]]) {
        if (!bnd.has(x < y ? x + ':' + y : y + ':' + x)) continue;
        const dx = wp[3 * y] - wp[3 * x], dy = wp[3 * y + 1] - wp[3 * x + 1], dz = wp[3 * y + 2] - wp[3 * x + 2], dl = Math.hypot(dx, dy, dz) || 1;
        const sk = t.f + '|' + [dx, dy, dz].map((c) => Math.round((c / dl) * 20)).join(',');
        if (!sideIds.has(sk)) sideIds.set(sk, nextId++);
        const id = sideIds.get(sk);
        I.push(y, x, x + nV); FI.push(id); I.push(y, x + nV, y + nV); FI.push(id);
      }
    });
    d.positions = P; d.index = new Uint32Array(I); d.faceIds = new Int32Array(FI); d.normals = null;
    d.thickened = th;
    notes.push(`${d.name} is a surface with no thickness: shown as a ${+th.toFixed(2)} mm sheet`);
  });
  return notes;
}
