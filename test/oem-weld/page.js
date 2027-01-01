(() => {
const V = () => new (__weld.core.camera.position.constructor)();
const T = {};
const pts = (ch) => { const a = []; for (let i = 0; i < ch.n; i++) a.push([ch.pts[3*i], ch.pts[3*i+1], ch.pts[3*i+2]]); return a; };
const tgt = { point: null, distance: 0, faceIndex: 0 };
T.distTo = (pi, p) => { const P = __weld.S.parts[pi]; tgt.point = V(); const r = P.mesh.geometry.boundsTree.closestPointToPoint(V().set(...p), tgt); return r ? r.distance : 1e9; };
T.partIdx = (name) => __weld.S.parts.findIndex((p) => p.name === name || p.name.startsWith(name));
// chains of part a whose every point lies within gap of part b (and passes filter f(point))
T.touch = (a, b, gap = 1, f = null) => {
  a = typeof a === 'string' ? T.partIdx(a) : a; b = typeof b === 'string' ? T.partIdx(b) : b;
  return __weld.S.parts[a].chains.filter((ch) => { const P = pts(ch); return P.every((p) => T.distTo(b, p) <= gap) && (!f || P.every(f)); }).map((c) => c.key);
};
T.info = (keys) => keys.map((k) => { const c = __weld.S.chainsByKey.get(k); return { k, L: +c.length.toFixed(1), closed: !!c.closed, p0: c.pts.slice(0, 3).map((v) => +v.toFixed(1)) }; });
T.chainsNear = (a, p, r) => { a = typeof a === 'string' ? T.partIdx(a) : a; return __weld.S.parts[a].chains.filter((ch) => pts(ch).some((q) => Math.hypot(q[0]-p[0], q[1]-p[1], q[2]-p[2]) < r)).map((c) => c.key); };
// chains of part a passing within r of point p (segment distance: what a click at p picks)
T.chainsAt = (a, p, r) => __weld.S.parts[a].chains.filter((ch) => { const P = pts(ch); for (let j = 0; j + 1 < P.length; j++) { const A = P[j], B = P[j+1]; const ab = [B[0]-A[0], B[1]-A[1], B[2]-A[2]], ap = [p[0]-A[0], p[1]-A[1], p[2]-A[2]]; const l2 = ab[0]**2+ab[1]**2+ab[2]**2 || 1; const u = Math.max(0, Math.min(1, (ap[0]*ab[0]+ap[1]*ab[1]+ap[2]*ab[2]) / l2)); if (Math.hypot(ap[0]-u*ab[0], ap[1]-u*ab[1], ap[2]-u*ab[2]) < r) return true; } return false; }).map((c) => c.key);
T.clear = () => { const c = __weld.core; for (const w of [...__weld.S.welds]) c.removeWeld(w); __weld.S.editing = null; };
// build one weld and measure it
T.start = (type, keys = [], params = {}, opts = {}) => {
  const c = __weld.core, S = __weld.S;
  const w = c.newWeld(type); Object.assign(w.params, params); if (opts.flip) w.flip = true; if (opts.reverse) w.reverse = true; if (opts.link === false) w.link = false;
  w.chainKeys = [...keys]; S.welds.push(w); S.editing = { weld: w, isNew: true };
  if (opts.tangent) { const m = c.tangentRun(w.chainKeys); w.chainKeys.push(...m); }
  if (opts.loop) { w.chainKeys = c.loopOf(keys[0]); }
  return w.chainKeys.length;
};
T.weld = (type, keys, params = {}, opts = {}) => { T.start(type, keys, params, opts); return T.build(); };
T.build = () => {
  const c = __weld.core, S = __weld.S, w = S.editing.weld, type = w.type;
  clearTimeout(w._t);
  const t0 = performance.now(); c.rebuildWeld(w); const ms = performance.now() - t0;
  const out = { type, keys: w.chainKeys.join(' '), nKeys: w.chainKeys.length, ms: Math.round(ms), err: w.errors, count: w.stats && w.stats.count, len: w.stats && +w.stats.totalLen.toFixed(1), info: w.stats && w.stats.info, thin: w.stats && w.stats.thin, access: w.stats && w.stats.access, gap: w.stats && w.stats.gap, line: __weld.hooks.statsLine ? __weld.hooks.statsLine(w) : '' };
  if (!w.mesh) { out.mesh = false; return out; }
  const g = w.mesh.geometry, pa = g.attributes.position.array, idx = g.index ? g.index.array : null;
  const nV = pa.length / 3; let nan = 0;
  for (let i = 0; i < pa.length; i++) if (!isFinite(pa[i])) nan++;
  // weld root points
  const root = []; for (const k of w.chainKeys) root.push(...pts(S.chainsByKey.get(k)));
  // a weld stopped at a picked flat face runs straight on past the edge end (run-out): measure from the extended line
  const runOut = (w.params.startPlane || w.params.endPlane) ? 40 : 0;
  const ptsX = (ch) => { const P = pts(ch); if (!runOut || ch.closed || P.length < 2) return P; const ext = (a, b) => { const d = [a[0]-b[0], a[1]-b[1], a[2]-b[2]], l = Math.hypot(...d) || 1; return [a[0]+d[0]/l*runOut, a[1]+d[1]/l*runOut, a[2]+d[2]/l*runOut]; }; return [ext(P[0], P[1]), ...P, ext(P[P.length-1], P[P.length-2])]; };
  const ctx = c.weldCtx(); const maxLeg = Math.max((w.stats && w.stats.legMax) || 0, (w.stats && w.stats.legUsed) || 0, w.params.leg1 || 0, w.params.equal ? 0 : (w.params.leg2 || 0), w.params.width || 0, (w.stats && w.stats.capWidened) || 0, 3);
  let spike = 0, deep = 0, far = 0; const step = Math.max(1, Math.floor(nV / 4000));
  const used = new Uint8Array(nV); if (idx) for (const i of idx) used[i] = 1; else used.fill(1);
  let sampled = 0;
  for (let i = 0; i < nV; i += step) { if (!used[i]) continue; sampled++;
    const p = [pa[3*i], pa[3*i+1], pa[3*i+2]];
    let d = 1e9; for (const q of root) { const e = Math.hypot(p[0]-q[0], p[1]-q[1], p[2]-q[2]); if (e < d) d = e; }
    // distance to the polyline is <= distance to its points; root polylines are dense enough at curves, coarse on lines -> use segment distance
    if (d > 1.0 * maxLeg) { let ds = 1e9; for (const k of w.chainKeys) { const P = ptsX(S.chainsByKey.get(k)); const cl = S.chainsByKey.get(k).closed; for (let j = 0; j + 1 < P.length + (cl ? 1 : 0); j++) { const A = P[j], B = P[(j+1) % P.length]; const ab = [B[0]-A[0], B[1]-A[1], B[2]-A[2]], ap = [p[0]-A[0], p[1]-A[1], p[2]-A[2]]; const l2 = ab[0]**2+ab[1]**2+ab[2]**2 || 1; const u = Math.max(0, Math.min(1, (ap[0]*ab[0]+ap[1]*ab[1]+ap[2]*ab[2]) / l2)); const e = Math.hypot(ap[0]-u*ab[0], ap[1]-u*ab[1], ap[2]-u*ab[2]); if (e < ds) ds = e; } } d = ds; }
    if (d > spike) spike = d; if (d > 2.5 * maxLeg) far++;
    const V3 = V().set(...p);
    if (ctx.isInside(V3)) { let sd = 1e9; for (let pi = 0; pi < S.parts.length; pi++) sd = Math.min(sd, T.distTo(pi, p)); if (sd > 0.3 * maxLeg) deep++; }
  }
  // open (boundary) edges after welding coincident vertices
  const key = (i) => Math.round(pa[3*i]*1e3) + ',' + Math.round(pa[3*i+1]*1e3) + ',' + Math.round(pa[3*i+2]*1e3);
  const id = new Map(), vid = new Int32Array(nV); for (let i = 0; i < nV; i++) { const k = key(i); if (!id.has(k)) id.set(k, id.size); vid[i] = id.get(k); }
  const E = new Map(); const nT = (idx ? idx.length : nV) / 3; let degen = 0;
  for (let t = 0; t < nT; t++) { const a = vid[idx ? idx[3*t] : 3*t], b = vid[idx ? idx[3*t+1] : 3*t+1], cc = vid[idx ? idx[3*t+2] : 3*t+2]; if (a === b || b === cc || a === cc) { degen++; continue; }
    for (const [u, v] of [[a, b], [b, cc], [cc, a]]) { const k = u < v ? u + '_' + v : v + '_' + u; E.set(k, (E.get(k) || 0) + 1); } }
  let open = 0, nonman = 0; const openMid = []; const P3 = []; for (const [k2, i2] of id) P3[i2] = k2.split(',').map((v) => v / 1e3);
  for (const [k2, n] of E) { if (n === 1) { open++; const [u, v] = k2.split('_').map(Number); openMid.push([(P3[u][0]+P3[v][0])/2, (P3[u][1]+P3[v][1])/2, (P3[u][2]+P3[v][2])/2]); } else if (n > 2) nonman++; }
  // where are the open edges: on the metal-contact (root) faces, or at the bead ends? report how many lie within 0.6 mm of a part surface
  let openOnMetal = 0; for (const m of openMid) { let sd = 1e9; for (let pi = 0; pi < S.parts.length; pi++) sd = Math.min(sd, T.distTo(pi, m)); if (sd < 0.6) openOnMetal++; }
  T.lastOpen = openMid;
  // connected components (pieces)
  const par = new Int32Array(id.size).map((_, i) => i); const fd = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  for (let t = 0; t < nT; t++) { const a = vid[idx ? idx[3*t] : 3*t], b = vid[idx ? idx[3*t+1] : 3*t+1], cc = vid[idx ? idx[3*t+2] : 3*t+2]; par[fd(a)] = fd(b); par[fd(b)] = fd(cc); }
  const roots = new Set(); for (let t = 0; t < nT; t++) roots.add(fd(vid[idx ? idx[3*t] : 3*t]));
  // gap bridging: at each root point that has bead around it, the bead must reach the nearest OTHER part (toe on the mate)
  let gapN = 0, gapBad = 0, gapMax = 0;
  { const vs = []; for (let i = 0; i < nV; i += Math.max(1, Math.floor(nV / 6000))) if (used[i]) vs.push([pa[3*i], pa[3*i+1], pa[3*i+2]]);
    for (const k of w.chainKeys) { const ch = S.chainsByKey.get(k), P = pts(ch), own = ch.part;
      for (let j = 0; j < P.length; j += Math.max(1, Math.floor(P.length / 40))) { const q = P[j];
        let mate = -1, md = 1e9, nClose = 0; for (let pi = 0; pi < S.parts.length; pi++) { if (pi === own) continue; const d = T.distTo(pi, q); if (d < 0.6 * maxLeg) nClose++; if (d < md) { md = d; mate = pi; } }
        if (!ch.closed && (j === 0 || j === P.length - 1) && nClose > 1) continue; // end of the weld at a 3-part corner: mate ambiguous
        if (mate < 0 || md > 0.6 * maxLeg || md < 0.3) continue; // only real gaps (0.3 mm .. 0.6 leg)
        const near = vs.filter((v) => Math.hypot(v[0]-q[0], v[1]-q[1], v[2]-q[2]) < 1.2 * maxLeg); if (near.length < 3 || !near.some((v) => Math.hypot(v[0]-q[0], v[1]-q[1], v[2]-q[2]) < 0.35 * maxLeg)) continue;
        gapN++; let best = 1e9; for (const v of near) best = Math.min(best, T.distTo(mate, v)); if (best > gapMax) gapMax = best; if (best > 0.3) gapBad++; } } }
  out.gapPts = gapN; out.gapBad = gapBad; out.gapMax = +gapMax.toFixed(2);
  g.computeBoundingBox();
  // a plug fills the whole hole: its far points are a hole radius + depth + crown from the loop, not a fillet leg
  const plugRef = () => { let r = 0; for (const k of w.chainKeys) { const P = pts(S.chainsByKey.get(k)); for (const a of P) for (const b of P) r = Math.max(r, Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]) / 2); } return Math.min(r, 40) + ((w.stats && w.stats.depth) || 0) + (w.params.crown || 0); };
  Object.assign(out, { mesh: true, tris: nT, nan, spikeMax: +spike.toFixed(1), spikeLegs: +(spike / (type === 'plug' ? Math.max(maxLeg, plugRef()) : maxLeg)).toFixed(2), farPct: +(100 * far / sampled).toFixed(1), deepInMetalPct: +(100 * deep / sampled).toFixed(1), openEdges: open, openOffMetal: open - openOnMetal, nonManifold: nonman, degen, pieces: roots.size,
    bb: [g.boundingBox.min.toArray().map((v) => +v.toFixed(1)), g.boundingBox.max.toArray().map((v) => +v.toFixed(1))] });
  return out;
};
T.screen = (p) => { const c = __weld.core; const v = c.camera.position.clone().set(p[0], p[1], p[2]).project(c.camera); const r = document.querySelector('#gl').getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; };
T.look = (p, dir, dist = 250) => { const c = __weld.core; c.camera.position.set(p[0] + dir[0] * dist, p[1] + dir[1] * dist, p[2] + dir[2] * dist); c.controls.target.set(...p); c.controls.update(); c.requestRender(); };
// cross-section of the current bead and all parts by the plane x[ax] = v: segments [[a,b],..] in the other two coordinates
T.section = (ax, v) => {
  const cut = (pa, idx) => { const out = [], o = [0, 1, 2].filter((k) => k !== ax), nT = (idx ? idx.length : pa.length / 3) / 3;
    for (let t = 0; t < nT; t++) { const P = [0, 1, 2].map((k) => { const i = idx ? idx[3*t+k] : 3*t+k; return [pa[3*i], pa[3*i+1], pa[3*i+2]]; }), d = P.map((p) => p[ax] - v), q = [];
      for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if ((d[i] < 0) !== (d[j] < 0)) { const f = d[i] / (d[i] - d[j]); q.push(o.map((k) => P[i][k] + f * (P[j][k] - P[i][k]))); } }
      if (q.length === 2) out.push(q); }
    return out; };
  const w = __weld.S.editing.weld, g = w.mesh && w.mesh.geometry;
  return { bead: g ? cut(g.attributes.position.array, g.index && g.index.array) : [], parts: __weld.S.parts.map((P) => cut(P.mesh.geometry.attributes.position.array, P.mesh.geometry.index && P.mesh.geometry.index.array)) };
};
T.params = () => __weld.S.editing.weld.params;
window.__T = T;
})();
