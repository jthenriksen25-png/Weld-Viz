// Weld engine: sharp-edge extraction, edge chains, and weld bead generation.
// Pure geometry (three.js math only) so it can be tested in Node.
import * as THREE from 'three';
import { flareNormals } from './facepair.js';

const V = THREE.Vector3;

/* ------------------------------------------------------------------ *
 *  Edge extraction  ->  chains of connected sharp edges
 * ------------------------------------------------------------------ */
export function extractEdges(positions, index, faceIds, opts = {}) {
  const angle = opts.angle ?? 30;
  const breakAngle = opts.breakAngle ?? 45;
  const cosThr = Math.cos((angle * Math.PI) / 180);
  const cosBrk = Math.cos((breakAngle * Math.PI) / 180);
  const nVert = positions.length / 3;

  let minx = Infinity, miny = Infinity, minz = Infinity, maxx = -Infinity, maxy = -Infinity, maxz = -Infinity;
  for (let i = 0; i < nVert; i++) {
    const x = positions[3 * i], y = positions[3 * i + 1], z = positions[3 * i + 2];
    if (x < minx) minx = x; if (x > maxx) maxx = x;
    if (y < miny) miny = y; if (y > maxy) maxy = y;
    if (z < minz) minz = z; if (z > maxz) maxz = z;
  }
  const diag = Math.hypot(maxx - minx, maxy - miny, maxz - minz) || 1;
  const q = Math.max(diag * 1e-7, 1e-6);

  // weld coincident vertices
  const vmap = new Map();
  const vid = new Int32Array(nVert);
  const wp = [];
  for (let i = 0; i < nVert; i++) {
    const x = positions[3 * i], y = positions[3 * i + 1], z = positions[3 * i + 2];
    const key = Math.round(x / q) + ',' + Math.round(y / q) + ',' + Math.round(z / q);
    let id = vmap.get(key);
    if (id === undefined) { id = wp.length / 3; vmap.set(key, id); wp.push(x, y, z); }
    vid[i] = id;
  }
  vmap.clear();
  const nW = wp.length / 3;
  const nT = index ? index.length / 3 : nVert / 3;
  const triN = new Float32Array(nT * 3);
  const triV = new Int32Array(nT);

  const emap = new Map();
  const eLo = [], eHi = [], eF = [], eR = [], eBad = [], eNM = [];
  const many = new Map(); // non-manifold edge -> every triangle on it, with its direction (true = lo->hi)
  const addEdge = (u, v, t) => {
    const lo = u < v ? u : v, hi = u < v ? v : u;
    const key = lo * nW + hi;
    let idx = emap.get(key);
    if (idx === undefined) {
      idx = eLo.length; emap.set(key, idx);
      eLo.push(lo); eHi.push(hi); eF.push(-1); eR.push(-1); eBad.push(0); eNM.push(0);
    }
    const fw = u < v, taken = fw ? eF[idx] !== -1 : eR[idx] !== -1;
    if (taken || eBad[idx]) {
      if (!eBad[idx]) { many.set(idx, [eF[idx] >= 0 && { t: eF[idx], fw: true }, eR[idx] >= 0 && { t: eR[idx], fw: false }].filter(Boolean)); eBad[idx] = 1; }
      many.get(idx).push({ t, fw });
    } else if (fw) eF[idx] = t; else eR[idx] = t;
  };

  for (let t = 0; t < nT; t++) {
    const i0 = index ? index[3 * t] : 3 * t, i1 = index ? index[3 * t + 1] : 3 * t + 1, i2 = index ? index[3 * t + 2] : 3 * t + 2;
    const a = vid[i0], b = vid[i1], c = vid[i2];
    if (a === b || b === c || a === c) continue;
    const ux = wp[3 * b] - wp[3 * a], uy = wp[3 * b + 1] - wp[3 * a + 1], uz = wp[3 * b + 2] - wp[3 * a + 2];
    const vx = wp[3 * c] - wp[3 * a], vy = wp[3 * c + 1] - wp[3 * a + 1], vz = wp[3 * c + 2] - wp[3 * a + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-18) continue;
    triN[3 * t] = nx / l; triN[3 * t + 1] = ny / l; triN[3 * t + 2] = nz / l;
    triV[t] = a;
    addEdge(a, b, t); addEdge(b, c, t); addEdge(c, a, t);
  }
  emap.clear();

  // an edge shared by more than two triangles: two walls of one body (or two bodies) meet along a line, e.g. a closed
  // sheet-metal corner where the flanges only touch at the inside corner. Around the edge the triangles alternate metal /
  // air; every air sector narrower than ~170 deg becomes its own edge between the two faces that bound it.
  for (const [idx, list] of many) {
    const a = eLo[idx], b = eHi[idx];
    const d = [wp[3 * b] - wp[3 * a], wp[3 * b + 1] - wp[3 * a + 1], wp[3 * b + 2] - wp[3 * a + 2]], dl = Math.hypot(...d);
    if (dl < 1e-12) continue;
    d[0] /= dl; d[1] /= dl; d[2] /= dl;
    let e1 = Math.abs(d[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const dd = e1[0] * d[0] + e1[1] * d[1] + e1[2] * d[2];
    e1 = [e1[0] - dd * d[0], e1[1] - dd * d[1], e1[2] - dd * d[2]]; const l1 = Math.hypot(...e1); e1 = e1.map((x) => x / l1);
    const e2 = [d[1] * e1[2] - d[2] * e1[1], d[2] * e1[0] - d[0] * e1[2], d[0] * e1[1] - d[1] * e1[0]];
    const items = [];
    for (const it of list) {
      const t = it.t, ia = index ? index[3 * t] : 3 * t, ib = index ? index[3 * t + 1] : 3 * t + 1, ic = index ? index[3 * t + 2] : 3 * t + 2;
      const o = [vid[ia], vid[ib], vid[ic]].find((v) => v !== a && v !== b);
      if (o === undefined) continue;
      const w = [wp[3 * o] - wp[3 * a], wp[3 * o + 1] - wp[3 * a + 1], wp[3 * o + 2] - wp[3 * a + 2]];
      const ang = Math.atan2(w[0] * e2[0] + w[1] * e2[1] + w[2] * e2[2], w[0] * e1[0] + w[1] * e1[1] + w[2] * e1[2]);
      const n = [triN[3 * t], triN[3 * t + 1], triN[3 * t + 2]];
      // air on the side the normal points: +angle if n ~ d x w
      const dxw = [d[1] * w[2] - d[2] * w[1], d[2] * w[0] - d[0] * w[2], d[0] * w[1] - d[1] * w[0]];
      items.push({ t, fw: it.fw, ang, up: n[0] * dxw[0] + n[1] * dxw[1] + n[2] * dxw[2] > 0 });
    }
    items.sort((p, q) => p.ang - q.ang);
    for (let k = 0; k < items.length; k++) {
      const A = items[k], B = items[(k + 1) % items.length];
      if (!A.up || B.up || A.fw === B.fw) continue; // not an air sector between two facing walls
      let span = B.ang - A.ang; if (span <= 0) span += 2 * Math.PI;
      if (span > (170 * Math.PI) / 180 || span < 1e-3) continue;
      eLo.push(a); eHi.push(b); eF.push(A.fw ? A.t : B.t); eR.push(A.fw ? B.t : A.t); eBad.push(0); eNM.push(1);
    }
  }

  // sharp edges
  const feats = [];
  for (let idx = 0; idx < eLo.length; idx++) {
    if (eBad[idx] || eF[idx] < 0 || eR[idx] < 0) continue;
    const f = eF[idx], r = eR[idx];
    const dot = triN[3 * f] * triN[3 * r] + triN[3 * f + 1] * triN[3 * r + 1] + triN[3 * f + 2] * triN[3 * r + 2];
    if (dot >= cosThr) continue;
    if (faceIds && faceIds[f] === faceIds[r]) continue;
    feats.push(idx);
  }

  // lines from non-manifold edges only connect to their own kind (same two faces), never to the ordinary edges there
  const clsOf = (fi) => { const idx = feats[fi]; if (!eNM[idx]) return ''; const x = faceIds ? faceIds[eF[idx]] : eF[idx], y = faceIds ? faceIds[eR[idx]] : eR[idx]; return '|' + x + ':' + y; };
  const vkey = (v, fi) => v + clsOf(fi);
  const adj = new Map();
  feats.forEach((idx, fi) => {
    for (const v of [eLo[idx], eHi[idx]]) {
      const k = vkey(v, fi);
      let l = adj.get(k); if (!l) { l = []; adj.set(k, l); } l.push(fi);
    }
  });
  const other = (fi, v) => (eLo[feats[fi]] === v ? eHi[feats[fi]] : eLo[feats[fi]]);
  const nodes = new Set();
  for (const [vk, list] of adj) {
    const v = parseInt(vk, 10);
    if (list.length !== 2) { nodes.add(vk); continue; }
    const o0 = other(list[0], v), o1 = other(list[1], v);
    let dx1 = wp[3 * v] - wp[3 * o0], dy1 = wp[3 * v + 1] - wp[3 * o0 + 1], dz1 = wp[3 * v + 2] - wp[3 * o0 + 2];
    let dx2 = wp[3 * o1] - wp[3 * v], dy2 = wp[3 * o1 + 1] - wp[3 * v + 1], dz2 = wp[3 * o1 + 2] - wp[3 * v + 2];
    const l1 = Math.hypot(dx1, dy1, dz1), l2 = Math.hypot(dx2, dy2, dz2);
    if (l1 < 1e-12 || l2 < 1e-12) continue;
    const c = (dx1 * dx2 + dy1 * dy2 + dz1 * dz2) / (l1 * l2);
    if (c < cosBrk) { nodes.add(vk); continue; }
    // a fillet / rounded corner is its own edge: break the chain where the faces carrying the edge change
    if (faceIds) {
      const pr = (fi) => { const a = faceIds[eF[feats[fi]]], b = faceIds[eR[feats[fi]]]; return a < b ? a + ':' + b : b + ':' + a; };
      // ...but a face split by a split line / imprint (same plane on both sides of the vertex) is still one straight edge
      const nd = (t, u) => {
        if (triN[3 * t] * triN[3 * u] + triN[3 * t + 1] * triN[3 * u + 1] + triN[3 * t + 2] * triN[3 * u + 2] < 1 - 1e-6) return false;
        const a = triV[t], b = triV[u]; // same plane, not just parallel (a tangent-continuous curve is not a split line)
        return Math.abs(triN[3 * t] * (wp[3 * a] - wp[3 * b]) + triN[3 * t + 1] * (wp[3 * a + 1] - wp[3 * b + 1]) + triN[3 * t + 2] * (wp[3 * a + 2] - wp[3 * b + 2])) < 1e-5 * diag;
      };
      const e0 = feats[list[0]], e1 = feats[list[1]];
      const coplanar = (nd(eF[e0], eF[e1]) && nd(eR[e0], eR[e1])) || (nd(eF[e0], eR[e1]) && nd(eR[e0], eF[e1]));
      if (pr(list[0]) !== pr(list[1]) && !coplanar) nodes.add(vk);
    }
  }

  const used = new Uint8Array(feats.length);
  const walks = [];
  const walk = (start, first) => {
    const verts = [start], fis = [];
    let v = start, fi = first, closed = false;
    for (;;) {
      used[fi] = 1; fis.push(fi);
      const w = other(fi, v);
      verts.push(w);
      if (w === start) { closed = true; break; }
      if (nodes.has(vkey(w, fi))) break;
      const list = adj.get(vkey(w, fi));
      const next = list[0] === fi ? list[1] : list[0];
      if (used[next]) break;
      v = w; fi = next;
    }
    walks.push({ verts, fis, closed });
  };
  for (const vk of nodes) for (const fi of adj.get(vk)) if (!used[fi]) walk(parseInt(vk, 10), fi);
  for (let fi = 0; fi < feats.length; fi++) if (!used[fi]) walk(eLo[feats[fi]], fi);

  const chains = [];
  const segPosArr = [];
  const segChain = [];
  for (const w of walks) {
    const n = w.closed ? w.verts.length - 1 : w.verts.length;
    if (n < 2) continue;
    const segN = w.closed ? n : n - 1;
    const pts = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) {
      const v = w.verts[i];
      pts[3 * i] = wp[3 * v]; pts[3 * i + 1] = wp[3 * v + 1]; pts[3 * i + 2] = wp[3 * v + 2];
    }
    const nL = new Float32Array(3 * segN), nR = new Float32Array(3 * segN);
    for (let i = 0; i < segN; i++) {
      const u = w.verts[i];
      const idx = feats[w.fis[i]];
      const left = u === eLo[idx] ? eF[idx] : eR[idx];
      const right = u === eLo[idx] ? eR[idx] : eF[idx];
      for (let k = 0; k < 3; k++) { nL[3 * i + k] = triN[3 * left + k]; nR[3 * i + k] = triN[3 * right + k]; }
    }
    const ch = { pts, n, closed: w.closed, segN, nL, nR };
    if (eNM[feats[w.fis[0]]]) {
      // both faces point into the air sector: make it a weld line like Between 2 faces (left face carries a leg, the
      // right face's plane is the mate), which also works when both faces are on one body
      ch.nm = true; ch.virtual = true; ch.mate = 'R';
      ch.air = [nL[0] + nR[0], nL[1] + nR[1], nL[2] + nR[2]];
      for (let i = 0; i < 3 * segN; i++) nR[i] = -nR[i];
    }
    finalizeChain(ch);
    const ci = chains.length;
    chains.push(ch);
    for (let i = 0; i < segN; i++) {
      const j = (i + 1) % n;
      segPosArr.push(pts[3 * i], pts[3 * i + 1], pts[3 * i + 2], pts[3 * j], pts[3 * j + 1], pts[3 * j + 2]);
      segChain.push(ci);
    }
  }
  return { chains, segPos: new Float32Array(segPosArr), segChain: Int32Array.from(segChain), diag };
}

export function finalizeChain(ch) {
  const { pts, n, closed, segN } = ch;
  const cum = new Float32Array(segN + 1);
  for (let i = 0; i < segN; i++) {
    const j = (i + 1) % n;
    cum[i + 1] = cum[i] + Math.hypot(pts[3 * j] - pts[3 * i], pts[3 * j + 1] - pts[3 * i + 1], pts[3 * j + 2] - pts[3 * i + 2]);
  }
  ch.cum = cum; ch.length = cum[segN];
  ch.vnL = new Float32Array(3 * n); ch.vnR = new Float32Array(3 * n); ch.vt = new Float32Array(3 * n);
  const acc = (src, dst, i, segs) => {
    let x = 0, y = 0, z = 0;
    for (const s of segs) { x += src[3 * s]; y += src[3 * s + 1]; z += src[3 * s + 2]; }
    const l = Math.hypot(x, y, z) || 1;
    dst[3 * i] = x / l; dst[3 * i + 1] = y / l; dst[3 * i + 2] = z / l;
  };
  for (let i = 0; i < n; i++) {
    const segs = [];
    if (closed) { segs.push((i - 1 + n) % n, i); } else { if (i > 0) segs.push(i - 1); if (i < segN) segs.push(i); }
    acc(ch.nL, ch.vnL, i, segs); acc(ch.nR, ch.vnR, i, segs);
    const a = closed ? (i - 1 + n) % n : Math.max(i - 1, 0);
    const b = closed ? (i + 1) % n : Math.min(i + 1, n - 1);
    let x = pts[3 * b] - pts[3 * a], y = pts[3 * b + 1] - pts[3 * a + 1], z = pts[3 * b + 2] - pts[3 * a + 2];
    const l = Math.hypot(x, y, z) || 1;
    ch.vt[3 * i] = x / l; ch.vt[3 * i + 1] = y / l; ch.vt[3 * i + 2] = z / l;
  }
  return ch;
}

export function getReversed(ch) {
  if (ch._rev) return ch._rev;
  const { n, closed, segN } = ch;
  const pts = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) {
    const k = closed ? (n - i) % n : n - 1 - i;
    pts[3 * i] = ch.pts[3 * k]; pts[3 * i + 1] = ch.pts[3 * k + 1]; pts[3 * i + 2] = ch.pts[3 * k + 2];
  }
  const nL = new Float32Array(3 * segN), nR = new Float32Array(3 * segN);
  for (let i = 0; i < segN; i++) {
    const k = segN - 1 - i;
    for (let c = 0; c < 3; c++) { nL[3 * i + c] = ch.nR[3 * k + c]; nR[3 * i + c] = ch.nL[3 * k + c]; }
  }
  const r = { pts, n, closed, segN, nL, nR, key: ch.key, part: ch.part, _rev: ch };
  // weld-line chains keep their kind; the mate face swaps sides with the direction
  if (ch.virtual && !ch.flare) { r.virtual = true; r.nm = ch.nm; r.lap = ch.lap; r.air = ch.air; if (ch.mate) r.mate = ch.mate === 'L' ? 'R' : 'L'; }
  if (ch.segPart) { r.segPart = new Int32Array(segN); for (let i = 0; i < segN; i++) r.segPart[i] = ch.segPart[segN - 1 - i]; }
  finalizeChain(r);
  ch._rev = r;
  return r;
}

export function sampleAt(ch, s) {
  const L = ch.length;
  s = Math.max(0, Math.min(L, s));
  let lo = 0, hi = ch.segN - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (ch.cum[mid] <= s) lo = mid; else hi = mid - 1; }
  const i = lo, j = (i + 1) % ch.n;
  const segL = ch.cum[i + 1] - ch.cum[i];
  const t = segL > 1e-12 ? (s - ch.cum[i]) / segL : 0;
  const lerp = (arr, norm) => {
    const v = new V(
      arr[3 * i] + (arr[3 * j] - arr[3 * i]) * t,
      arr[3 * i + 1] + (arr[3 * j + 1] - arr[3 * i + 1]) * t,
      arr[3 * i + 2] + (arr[3 * j + 2] - arr[3 * i + 2]) * t);
    return norm ? v.normalize() : v;
  };
  return { s, seg: i, p: lerp(ch.pts, false), nl: lerp(ch.vnL, true), nr: lerp(ch.vnR, true), t: lerp(ch.vt, true) };
}

function sValues(ch, s0, s1, maxStep) {
  const out = [s0];
  for (let i = 1; i < ch.cum.length; i++) {
    const c = ch.cum[i];
    if (c > s0 + 1e-6 && c < s1 - 1e-6) out.push(c);
  }
  out.push(s1);
  if (!maxStep) return out;
  const res = [out[0]];
  for (let i = 1; i < out.length; i++) {
    const gap = out[i] - out[i - 1];
    const k = Math.ceil(gap / maxStep);
    for (let m = 1; m < k; m++) res.push(out[i - 1] + (gap * m) / k);
    res.push(out[i]);
  }
  return res;
}

/* ------------------------------------------------------------------ *
 *  Inside / ray helpers (for auto-detecting which side the weld goes)
 * ------------------------------------------------------------------ */
export function makeTester(getMeshes) {
  const rc = new THREE.Raycaster();
  const dir = new V(0.5773, 0.3011, 0.7587).normalize(), _wn = new V();
  const withDouble = (fn) => {
    const ms = getMeshes();
    const saved = ms.map((m) => m.material.side);
    ms.forEach((m) => (m.material.side = THREE.DoubleSide));
    try { return fn(ms); } finally { ms.forEach((m, i) => (m.material.side = saved[i])); }
  };
  const T = {
    isInside(p) { return T.insideObjs(p, true).length > 0; },
    // the meshes (parts) the point is inside of; first = stop at the first one
    insideObjs(p, first = false) {
      return withDouble((ms) => {
        rc.set(p, dir); rc.near = 0; rc.far = Infinity;
        const hits = rc.intersectObjects(ms, false);
        // winding number per mesh (so touching parts with coincident faces don't cancel out); inside = inside any solid.
        // Winding, not parity: a body that overlaps itself (hem lying in its own wall, bodies fused on export) has coincident
        // faces, one leaving and one entering, hit at the same distance. Hits on a shared edge (same side, same distance)
        // count once. Non-zero = inside, so a solid whose faces point inwards (reversed by a translator) still counts.
        const per = new Map();
        for (const h of hits) {
          let e = per.get(h.object);
          if (!e) { e = { w: 0, last: { '1': -1, '-1': -1 }, noN: 0 }; per.set(h.object, e); }
          if (!h.face) { e.noN++; continue; }
          _wn.copy(h.face.normal).transformDirection(h.object.matrixWorld);
          const sg = _wn.dot(dir) > 0 ? 1 : -1;
          if (Math.abs(h.distance - e.last[sg]) > 1e-5) { e.w += sg; e.last[sg] = h.distance; }
        }
        const out = [];
        for (const [o, e] of per) if (e.w !== 0) { out.push(o); if (first) break; }
        return out;
      });
    },
    castRay(o, d, far = Infinity) {
      return withDouble((ms) => {
        rc.set(o, d.clone().normalize()); rc.near = 0; rc.far = far;
        const hits = rc.intersectObjects(ms, false);
        return hits.length ? hits[0].distance : null;
      });
    },
  };
  return T;
}

/* ------------------------------------------------------------------ *
 *  Mesh builder
 * ------------------------------------------------------------------ */
class MeshBuilder {
  constructor() { this.pos = []; this.idx = []; }
  vert(p) { this.pos.push(p.x, p.y, p.z); return this.pos.length / 3 - 1; }
  strip(rings, closed = false) {
    const m = rings[0].length, base = this.pos.length / 3;
    for (const r of rings) for (const p of r) this.vert(p);
    if (closed) for (let j = 0; j < m - 1; j++) { const a = base + (rings.length - 1) * m + j, b = a + 1, c = base + j, d = c + 1; this.idx.push(a, c, b, b, c, d); }
    for (let k = 0; k < rings.length - 1; k++)
      for (let j = 0; j < m - 1; j++) {
        const a = base + k * m + j, b = a + 1, c = a + m, d = c + 1;
        this.idx.push(a, c, b, b, c, d);
      }
  }
  fan(center, ring) {
    const c = this.vert(center), base = this.pos.length / 3;
    for (const p of ring) this.vert(p);
    for (let j = 0; j < ring.length - 1; j++) this.idx.push(c, base + j, base + j + 1);
  }
  clip(from, n, p0) {
    const P = this.pos, old = this.idx.slice(from), d0 = n.dot(p0);
    const sd = (k) => n.x * P[3 * k] + n.y * P[3 * k + 1] + n.z * P[3 * k + 2] - d0;
    const cut = new Map();
    const mid = (i, j, di, dj) => {
      const key = i < j ? i + ',' + j : j + ',' + i;
      let k = cut.get(key);
      if (k === undefined) { const t = di / (di - dj); k = P.length / 3; P.push(P[3 * i] + (P[3 * j] - P[3 * i]) * t, P[3 * i + 1] + (P[3 * j + 1] - P[3 * i + 1]) * t, P[3 * i + 2] + (P[3 * j + 2] - P[3 * i + 2]) * t); cut.set(key, k); }
      return k;
    };
    this.idx.length = from; this.clipped = true;
    for (let t = 0; t < old.length; t += 3) {
      const v = [old[t], old[t + 1], old[t + 2]], d = v.map(sd);
      if (d[0] <= 0 && d[1] <= 0 && d[2] <= 0) { this.idx.push(...v); continue; }
      if (d[0] > 0 && d[1] > 0 && d[2] > 0) continue;
      const poly = [];
      for (let k = 0; k < 3; k++) {
        const i = v[k], j = v[(k + 1) % 3], di = d[k], dj = d[(k + 1) % 3];
        if (di <= 0) poly.push(i);
        if ((di > 0) !== (dj > 0)) poly.push(di <= 0 && dj === 0 ? j : mid(i, j, di, dj));
      }
      const q = poly.filter((x, k) => x !== poly[(k + 1) % poly.length]);
      for (let k = 1; k + 1 < q.length; k++) this.idx.push(q[0], q[k], q[k + 1]);
    }
    // close the cut: the bead cross-section lying in the plane becomes an end cap (otherwise the cut end is hollow).
    // Cap exactly the open edges left in the plane (vertices welded by position), loop by loop, by ear clipping
    const keyOf = new Map(), canon = (k) => { const kk = Math.round(P[3 * k] * 1e4) + ',' + Math.round(P[3 * k + 1] * 1e4) + ',' + Math.round(P[3 * k + 2] * 1e4); let c = keyOf.get(kk); if (c === undefined) { c = k; keyOf.set(kk, k); } return c; };
    const E = new Map();
    for (let t = from; t < this.idx.length; t += 3) {
      const tv = [canon(this.idx[t]), canon(this.idx[t + 1]), canon(this.idx[t + 2])];
      if (tv[0] === tv[1] || tv[1] === tv[2] || tv[0] === tv[2]) continue;
      for (let k = 0; k < 3; k++) {
        const i = tv[k], j = tv[(k + 1) % 3], key = i < j ? i + '_' + j : j + '_' + i;
        const e = E.get(key); if (e) e.n++; else E.set(key, { n: 1, i, j });
      }
    }
    const next = new Map();
    for (const e of E.values()) if (e.n === 1 && Math.abs(sd(e.i)) < 1e-4 && Math.abs(sd(e.j)) < 1e-4) next.set(e.j, e.i); // cap runs against the open edge
    const ref = Math.abs(n.x) < 0.9 ? new V(1, 0, 0) : new V(0, 1, 0), u = new V().crossVectors(n, ref).normalize(), w = new V().crossVectors(n, u);
    const uv = (k) => [P[3 * k] * u.x + P[3 * k + 1] * u.y + P[3 * k + 2] * u.z, P[3 * k] * w.x + P[3 * k + 1] * w.y + P[3 * k + 2] * w.z];
    const seen = new Set();
    for (const st of next.keys()) {
      if (seen.has(st)) continue;
      const loop = []; let k = st;
      while (k !== undefined && !seen.has(k)) { seen.add(k); loop.push(k); k = next.get(k); }
      if (k !== st || loop.length < 3) continue;
      // ear clipping in the plane; orientation follows the loop direction (already reversed against the open edges)
      const pts = loop.map(uv);
      let area = 0; for (let q = 0; q < pts.length; q++) { const [x0, y0] = pts[q], [x1, y1] = pts[(q + 1) % pts.length]; area += x0 * y1 - x1 * y0; }
      const sgn = area >= 0 ? 1 : -1, idx = loop.map((_, q) => q);
      const cross = (a, b, c) => ((pts[b][0] - pts[a][0]) * (pts[c][1] - pts[a][1]) - (pts[b][1] - pts[a][1]) * (pts[c][0] - pts[a][0])) * sgn;
      const inTri = (p, a, b, c) => cross(a, b, p) >= -1e-12 && cross(b, c, p) >= -1e-12 && cross(c, a, p) >= -1e-12;
      let guard = 0;
      while (idx.length > 3 && guard++ < 10000) {
        let cut = false;
        for (let q = 0; q < idx.length; q++) {
          const a0 = idx[(q + idx.length - 1) % idx.length], b0 = idx[q], c0 = idx[(q + 1) % idx.length];
          if (cross(a0, b0, c0) <= 1e-12) continue;
          if (idx.some((m) => m !== a0 && m !== b0 && m !== c0 && inTri(m, a0, b0, c0))) continue;
          this.idx.push(loop[a0], loop[b0], loop[c0]); idx.splice(q, 1); cut = true; break;
        }
        if (!cut) { for (let q = 1; q + 1 < idx.length; q++) this.idx.push(loop[idx[0]], loop[idx[q]], loop[idx[q + 1]]); idx.length = 0; }
      }
      if (idx.length === 3) this.idx.push(loop[idx[0]], loop[idx[1]], loop[idx[2]]);
    }
  }
  geometry() {
    if (this.clipped) {   // drop the points that clip() cut away
      const map = new Int32Array(this.pos.length / 3).fill(-1), pos = [];
      this.idx = this.idx.map((k) => { if (map[k] < 0) { map[k] = pos.length / 3; pos.push(this.pos[3 * k], this.pos[3 * k + 1], this.pos[3 * k + 2]); } return map[k]; });
      this.pos = pos; this.clipped = false;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.idx), 1));
    g.computeVertexNormals();
    return g;
  }
}

/* ------------------------------------------------------------------ *
 *  Weld parameter defaults + helpers
 * ------------------------------------------------------------------ */
export const WELD_TYPES = {
  fillet: { label: 'Fillet', desc: 'Continuous fillet' },
  stitch: { label: 'Stitch', desc: 'Intermittent fillet' },
  tack: { label: 'Tack', desc: 'Short tack welds' },
  plug: { label: 'Plug / Slot', desc: 'Fills a hole or slot' },
  groove: { label: 'Groove', desc: 'Butt / groove cap' },
};

export const COMMON_DEFAULTS = { ends: 'square', angular: false, angCount: 2, angEven: true, pitchDeg: 180, startDeg: 0, angleAt: 'start', startOff: 0, endOff: 0, startRef: null, endRef: null, startDim: null, endDim: null, startPlane: null, endPlane: null, trim: true, lenMode: 'full', length: 100, ripple: false, field: false };
export const TYPE_DEFAULTS = {
  fillet: { leg1: 6, leg2: 6, equal: true, convex: 0.15 },
  stitch: { leg1: 6, leg2: 6, equal: true, convex: 0.15, stitchLen: 40, pitch: 100, pattern: 'ends' },
  tack: { leg1: 5, leg2: 5, equal: true, convex: 0.15, tackLen: 12, placement: 'ends', count: 3, ends: 'round' },
  plug: { fill: 100, crown: 1.5 },
  groove: { width: 10, height: 1.5, reinforce: 0, stitch: false, stitchLen: 40, pitch: 100, pattern: 'ends' },
};

export function defaultParams(type) {
  return { ...COMMON_DEFAULTS, ...TYPE_DEFAULTS[type] };
}

export function computeIntervals(type, p, L, sA = 0, sB = L) {
  const s0 = Math.max(0, Math.min(sA + (p.startOff || 0), L));
  const s1 = p.lenMode === 'length' ? Math.min(s0 + p.length, L) : Math.max(s0, Math.min(L, sB - (p.endOff || 0)));
  const Ls = s1 - s0;
  const out = { s0, s1, intervals: [], pitch: null };
  if (Ls <= 1e-6) return out;
  const stitchy = type === 'stitch' || (type === 'groove' && p.stitch);
  if (!stitchy && (type === 'fillet' || type === 'groove')) { out.intervals = [[s0, s1]]; return out; }
  if (stitchy) {
    const a = Math.min(p.stitchLen || 40, Ls);
    const pitch = Math.max(p.pitch || 100, a + 1e-3);
    if (Ls <= a + 1e-6) { out.intervals = [[s0, s1]]; return out; }
    // two stitches that would touch or overlap are just one continuous weld
    if (p.pattern === 'ends' && Ls <= 2 * a + 1e-6) { out.intervals = [[s0, s1]]; return out; }
    if (p.pattern === 'ends') {
      const n = Math.max(2, Math.round((Ls - a) / pitch) + 1);
      const pa = (Ls - a) / (n - 1);
      for (let i = 0; i < n; i++) out.intervals.push([s0 + i * pa, s0 + i * pa + a]);
      out.pitch = pa;
    } else if (p.pattern === 'center') {
      const n = Math.floor((Ls - a) / pitch + 1e-9) + 1;
      const total = (n - 1) * pitch + a, st = s0 + (Ls - total) / 2;
      for (let i = 0; i < n; i++) out.intervals.push([st + i * pitch, st + i * pitch + a]);
      out.pitch = pitch;
    } else {
      for (let st = s0; st + a <= s1 + 1e-6; st += pitch) out.intervals.push([st, st + a]);
      out.pitch = pitch;
    }
    return out;
  }
  if (type === 'tack') {
    const a = Math.min(p.tackLen, Ls);
    const pl = p.placement;
    if (Ls <= 2 * a + 1e-6 && pl === 'ends') out.intervals = [[s0, s1]];
    else if (pl === 'ends') out.intervals = [[s0, s0 + a], [s1 - a, s1]];
    else if (pl === 'start') out.intervals = [[s0, s0 + a]];
    else if (pl === 'end') out.intervals = [[s1 - a, s1]];
    else if (pl === 'mid') out.intervals = [[s0 + (Ls - a) / 2, s0 + (Ls + a) / 2]];
    else {
      let n = Math.max(2, Math.round(p.count || 3));
      // tacks never touch or overlap (touching tacks made a non-manifold bead): on a short edge use fewer, or one weld over it
      const gapMin = Math.max(1, 0.1 * a);
      while (n > 2 && (Ls - a) / (n - 1) < a + gapMin) n--;
      if ((Ls - a) / (n - 1) < a + gapMin) { out.intervals = Ls <= 2.5 * a ? [[s0, s1]] : [[s0, s0 + a], [s1 - a, s1]]; return out; }
      const pa = (Ls - a) / (n - 1);
      for (let i = 0; i < n; i++) out.intervals.push([s0 + i * pa, s0 + i * pa + a]);
      out.pitch = pa;
    }
    return out;
  }
  return out;
}

/* ------------------------------------------------------------------ *
 *  Merge connected edge chains into continuous paths
 * ------------------------------------------------------------------ */
export function mergeChains(chains, tol = 1e-3) {
  // a body/body crossing line picked together with modelled edges of the part it runs on (tab face leaving a slot, next to the
  // bracket's bottom edges): it joins them as an ordinary edge of that part (its slots become that part's two face normals)
  const reals = new Set(chains.filter((c) => !c.virtual).map((c) => c.part));
  if (reals.size === 1) chains = chains.map((c) => {
    if (!c.ix || !reals.has(c.mateFace)) return c;
    const r = { ...c, nL: c.nL.map((v) => -v), nR: c.nR.map((v) => -v), part: c.mateFace, mateFace: c.part, virtual: false, ix: false, ixAdopted: true, mate: undefined };
    return finalizeChain(r);
  });
  const k = (c, end) => {
    const i = end ? c.n - 1 : 0;
    return Math.round(c.pts[3 * i] / tol) + ',' + Math.round(c.pts[3 * i + 1] / tol) + ',' + Math.round(c.pts[3 * i + 2] / tol);
  };
  const ends = new Map();
  for (const c of chains) {
    if (c.closed) continue;
    for (const e of [0, 1]) { const key = k(c, e); if (!ends.has(key)) ends.set(key, []); ends.get(key).push({ c, e }); }
  }
  const used = new Set();
  const out = [];
  const dotN = (a, ia, b, ib) => a.nL[3 * ia] * b.nL[3 * ib] + a.nL[3 * ia + 1] * b.nL[3 * ib + 1] + a.nL[3 * ia + 2] * b.nL[3 * ib + 2]
    + a.nR[3 * ia] * b.nR[3 * ib] + a.nR[3 * ia + 1] * b.nR[3 * ib + 1] + a.nR[3 * ia + 2] * b.nR[3 * ib + 2];
  for (const c0 of chains) {
    if (used.has(c0)) continue;
    used.add(c0);
    if (c0.closed) { out.push(c0); continue; }
    const seq = [c0];
    let closed = false;
    // extend forward
    for (;;) {
      const last = seq[seq.length - 1];
      const cands = (ends.get(k(last, 1)) || []).filter((x) => !used.has(x.c));
      if (!cands.length) break;
      let best = null, bx = null, bs = -Infinity;
      for (const x of cands) { const o = x.e === 0 ? x.c : getReversed(x.c); const sc = dotN(last, last.segN - 1, o, 0); if (sc > bs) { bs = sc; best = o; bx = x.c; } }
      used.add(bx);
      seq.push(best);
      if (k(best, 1) === k(seq[0], 0)) { closed = true; break; }
    }
    // extend backward
    while (!closed) {
      const first = seq[0];
      const cands = (ends.get(k(first, 0)) || []).filter((x) => !used.has(x.c));
      if (!cands.length) break;
      let best = null, bx = null, bs = -Infinity;
      for (const x of cands) { const o = x.e === 1 ? x.c : getReversed(x.c); const sc = dotN(o, o.segN - 1, first, 0); if (sc > bs) { bs = sc; best = o; bx = x.c; } }
      used.add(bx);
      seq.unshift(best);
    }
    out.push(seq.length === 1 ? c0 : compose(seq, closed));
  }
  return out;
}

function compose(seq, closed) {
  let n = 0, segN = 0;
  for (const c of seq) { n += c.n - 1; segN += c.segN; }
  n += 1;
  if (closed) n -= 1;
  const pts = new Float32Array(3 * n);
  const nL = new Float32Array(3 * segN), nR = new Float32Array(3 * segN), segPart = new Int32Array(segN);
  const lineRun = seq.every((c) => c.virtual && !c.flare && c.mate);
  let pi = 0, si = 0;
  seq.forEach((c, ci) => {
    const cnt = ci === seq.length - 1 && !closed ? c.n : c.n - 1;
    for (let i = 0; i < cnt; i++) { pts[3 * pi] = c.pts[3 * i]; pts[3 * pi + 1] = c.pts[3 * i + 1]; pts[3 * pi + 2] = c.pts[3 * i + 2]; pi++; }
    // weld lines store the mate face's slot as -(its normal); a member whose mate is on the other side is flipped to the
    // first member's convention by negating both slots (same faces, same bead corner)
    const sg = lineRun && c.mate !== seq[0].mate ? -1 : 1;
    for (let i = 0; i < c.segN; i++) {
      for (let q = 0; q < 3; q++) { nL[3 * si + q] = sg * c.nL[3 * i + q]; nR[3 * si + q] = sg * c.nR[3 * i + q]; }
      segPart[si++] = c.part ?? 0;
    }
  });
  const key = seq.map((c) => c.key).sort().join('+');
  const r = { pts, n, closed, segN, nL, nR, segPart, key, part: seq[0].part, members: seq.map((c) => c.key) };
  // a run of weld-line chains (overlap lines, same mate side after orienting) stays a weld line
  if (lineRun) { r.virtual = true; r.nm = seq.every((c) => c.nm); r.lap = seq.some((c) => c.lap); r.mate = seq[0].mate; r.air = seq[0].air; }
  return finalizeChain(r);
}

export function projectToPath(ch, pt) {
  let best = Infinity, bs = 0;
  const a = new V(), b = new V(), ab = new V(), ap = new V();
  for (let i = 0; i < ch.segN; i++) {
    const j = (i + 1) % ch.n;
    a.set(ch.pts[3 * i], ch.pts[3 * i + 1], ch.pts[3 * i + 2]); b.set(ch.pts[3 * j], ch.pts[3 * j + 1], ch.pts[3 * j + 2]);
    ab.subVectors(b, a); ap.subVectors(pt, a);
    const l2 = ab.lengthSq();
    const t = l2 > 1e-12 ? Math.max(0, Math.min(1, ap.dot(ab) / l2)) : 0;
    const d = ap.distanceToSquared(ab.clone().multiplyScalar(t));
    if (d < best) { best = d; bs = ch.cum[i] + t * (ch.cum[i + 1] - ch.cum[i]); }
  }
  return bs;
}

/* ------------------------------------------------------------------ *
 *  Profiles (built per path segment, then mitered at the joints)
 * ------------------------------------------------------------------ */
const N_SEG = 12;

function segFrame(ch, i, mating) {
  const j = (i + 1) % ch.n;
  const p0 = new V(ch.pts[3 * i], ch.pts[3 * i + 1], ch.pts[3 * i + 2]);
  const p1 = new V(ch.pts[3 * j], ch.pts[3 * j + 1], ch.pts[3 * j + 2]);
  const t = p1.clone().sub(p0);
  const len = t.length();
  t.divideScalar(len || 1);
  const nl = new V(ch.nL[3 * i], ch.nL[3 * i + 1], ch.nL[3 * i + 2]);
  const nr = new V(ch.nR[3 * i], ch.nR[3 * i + 1], ch.nR[3 * i + 2]);
  return { p0, p1, t, len, nM: mating === 'L' ? nl : nr, nS: mating === 'L' ? nr : nl };
}

// Fillet cross-section. nB = surface normal of the mating part when known (handles any angle);
// otherwise the mating surface is assumed coplanar with the part's other face.
function filletRing(P, f, nB, a, b, conv, ripAmp, phase, chk) {
  const { t, nM, nS } = f;
  let dS, dB;
  if (nB) {
    dS = nB.clone().addScaledVector(nS, -nB.dot(nS)); dS.addScaledVector(t, -dS.dot(t));
    dB = nS.clone().addScaledVector(nB, -nS.dot(nB)); dB.addScaledVector(t, -dB.dot(t));
  } else {
    const c = nM.dot(nS);
    dS = nM.clone().multiplyScalar(-1).addScaledVector(nS, c);
    dB = nS.clone().addScaledVector(nM, -c);
  }
  if (dS.lengthSq() < 1e-6 || dB.lengthSq() < 1e-6) return null;
  dS.normalize(); dB.normalize();
  // never let the bead run past the edge of either face (no weld hanging in mid-air):
  // each leg ends where the material it lies on ends
  let A0 = null;
  if (chk && chk.sOK) {
    const fit = (dir, len, ok) => {
      if (!ok || ok(P.clone().addScaledVector(dir, len))) return len;
      let lo = 0, hi = len;
      for (let k = 0; k < 9; k++) { const m = (lo + hi) / 2; if (ok(P.clone().addScaledVector(dir, m))) lo = m; else hi = m; }
      fit.lo = lo;
      return Math.max(lo, len * 0.02);
    };
    const aFull = a;
    a = fit(dS, a, chk.sOK);
    const aExit = fit.lo; b = fit(dB, b, chk.bOK);
    // the bead toe runs out of face: carry the remaining leg length over the convex edge onto the neighbouring face
    if (chk.wrap && a < aFull - 1e-6) {
      const X = P.clone().addScaledVector(dS, aExit);
      let n2 = null;
      for (const [fa, fb] of [[0.8, 0.3], [0.8, 1], [0.8, 2], [1.5, 3]]) {
        const nn = chk.wrap(X.clone().addScaledVector(dS, fa).addScaledVector(nS, -fb));
        if (nn && Math.abs(nn.dot(nS)) < 0.99) { n2 = nn; break; }
      }
      if (n2) {
        const ax = nS.clone().cross(n2).normalize();
        let d2 = ax.clone().cross(n2).normalize();
        if (d2.dot(nS) > 0) d2.negate();
        const r = aFull - aExit;
        let rr = r;
        const tp = (l) => X.clone().addScaledVector(d2, l);
        if (!chk.sOK(tp(rr))) { let lo = 0, hi = rr; for (let k = 0; k < 9; k++) { const m = (lo + hi) / 2; if (chk.sOK(tp(m))) lo = m; else hi = m; } rr = lo; }
        if (rr > 0.05) A0 = tp(rr);
      }
    }
  }
  let A = A0 || P.clone().addScaledVector(dS, a);
  let B = P.clone().addScaledVector(dB, b);
  if (chk && chk.snap) { A = chk.snap(A) || A; B = chk.snap(B) || B; } // toes on the metal (leg stopped near a curved face)
  const ab = B.clone().sub(A);
  const abLen = ab.length();
  const abHat = ab.clone().divideScalar(abLen || 1);
  const bis = dS.clone().add(dB);
  const out = bis.clone().addScaledVector(abHat, -bis.dot(abHat));
  if (out.lengthSq() < 1e-12) return null;
  out.normalize();
  const throat = P.clone().sub(A).cross(abHat).length();
  const bulgeK = Math.max(0, conv + ripAmp * Math.sin(phase));
  const ring = [];
  for (let k = 0; k <= N_SEG; k++) {
    const u = k / N_SEG;
    ring.push(A.clone().addScaledVector(ab, u).addScaledVector(out, bulgeK * throat * 4 * u * (1 - u)));
  }
  return { ring, root: P.clone() };
}

// groove opening below the cap (V / bevel / J prep, root opening): walk down the middle of the opening from just under the cap
// face, re-centring between the two walls, until it closes, meets metal or opens out under the plates. Returns both walls as
// [lat, depth] (lat along the cap toward the clicked plate, depth below the cap face, from the clicked edge P), or null.
function grooveProfile(P, f, off, gW, ctx) {
  const nT = f.nM, nO = f.nS, c = nT.dot(nO);
  const dIn = nO.clone().multiplyScalar(-1).addScaledVector(nT, c);
  if (dIn.lengthSq() < 1e-8) return null;
  dIn.normalize();
  const dOut = dIn.clone().negate(), down = nT.clone().negate();
  let q = P.clone().addScaledVector(dIn, -off).addScaledVector(down, 0.05);
  if (ctx.isInside(q)) return null;
  let wPrev = Infinity;
  const own = [], oth = [], step = 0.4, lim = 2 * gW + 4, loc = (v) => { const r = v.clone().sub(P); return [r.dot(dIn), r.dot(down)]; };
  for (let d = step; d < 3 * gW + 10; d += step) {
    const nq = q.clone().addScaledVector(down, step);
    if (ctx.isInside(nq)) break;
    const a = ctx.castRay(nq, dIn, lim), b = ctx.castRay(nq, dOut, lim);
    if (a == null || b == null) break; // out under the plates (full penetration through the root opening)
    if (a + b > wPrev + 0.5) break; // the opening widens again: past the plates (e.g. into a hollow section)
    wPrev = a + b;
    q = nq.addScaledVector(dIn, (a - b) / 2);
    own.push(loc(q.clone().addScaledVector(dIn, (a + b) / 2))); oth.push(loc(q.clone().addScaledVector(dOut, (a + b) / 2)));
    if (a + b < 0.3) break;
  }
  if (own.length < 3) return null;
  const pick = (arr) => { const n = Math.min(10, arr.length), out = []; for (let i = 0; i < n; i++) out.push(arr[Math.round((i * (arr.length - 1)) / Math.max(1, n - 1))]); return out; };
  return { own: pick(own), oth: pick(oth), root: loc(q), depth: loc(q)[1] };
}

function grooveRing(P, f, w, h, ripAmp, phase, off = 0, prof = null) {
  const nT = f.nM, nO = f.nS;
  const c = nT.dot(nO);
  const dIn = nO.clone().multiplyScalar(-1).addScaledVector(nT, c);
  if (dIn.lengthSq() < 1e-8) return null;
  dIn.normalize();
  const hh = Math.max(0, h * (1 + ripAmp * 2 * Math.sin(phase)));
  const ring = [];
  for (let k = 0; k <= N_SEG; k++) {
    const u = k / N_SEG, s = (0.5 - u) * w;
    ring.push(P.clone().addScaledVector(dIn, s - off).addScaledVector(nT, hh * Math.cos((Math.PI * s) / w)));
  }
  if (prof) {
    // fill the opening: own wall bottom -> up to the clicked edge, the cap, the other wall top -> bottom, closed at the root
    const at = ([l, d]) => P.clone().addScaledVector(dIn, l).addScaledVector(nT, -d);
    return { ring: [...prof.own.slice().reverse().map(at), P.clone(), ...ring, ...prof.oth.map(at)], root: at(prof.root) };
  }
  return { ring, root: P.clone() };
}

// slide a ring along t until it lies in the miter plane through V (plane normal mn)
function cutRing(r, V0, t, mn) {
  const d = t.dot(mn);
  if (Math.abs(d) < 1e-3) return Infinity;
  let mx = 0;
  for (const q of [...r.ring, r.root]) { const k = V0.clone().sub(q).dot(mn) / d; q.addScaledVector(t, k); mx = Math.max(mx, Math.abs(k)); }
  return mx;
}
const cloneRing = (r) => ({ ring: r.ring.map((v) => v.clone()), root: r.root.clone() });

const partOf = (ch, i) => (ch.segPart ? ch.segPart[i] : ch.part);

/* ------------------------------------------------------------------ *
 *  Section sweep: every cross-section is cut from the real geometry.
 *  The two legs walk along the actual part surfaces (so toes always sit
 *  on metal), the bead surface is built over whatever the legs cross,
 *  and convex path corners are wrapped by rotating the section about
 *  an axis on the inside of the turn (a real "wrap-around" bead).
 * ------------------------------------------------------------------ */
function legDirs(f, nB) {
  const { t, nM, nS } = f;
  let dS, dB;
  if (nB) {
    dS = nB.clone().addScaledVector(nS, -nB.dot(nS)); dS.addScaledVector(t, -dS.dot(t));
    dB = nS.clone().addScaledVector(nB, -nS.dot(nB)); dB.addScaledVector(t, -dB.dot(t));
  } else {
    const c = nM.dot(nS);
    dS = nM.clone().multiplyScalar(-1).addScaledVector(nS, c);
    dB = nS.clone().addScaledVector(nM, -c);
  }
  if (dS.lengthSq() < 1e-6 || dB.lengthSq() < 1e-6) return null;
  return { dS: dS.normalize(), dB: dB.normalize() };
}

function sliceGraph(segs, tol) {
  const nodes = [], map = new Map();
  const node = (x, y, z) => {
    const k = Math.round(x / tol) + ',' + Math.round(y / tol) + ',' + Math.round(z / tol);
    let id = map.get(k);
    if (id === undefined) { id = nodes.length; map.set(k, id); nodes.push({ p: new V(x, y, z), nb: [] }); }
    return id;
  };
  const st = segs.stride || 9;
  for (let i = 0; i + st - 1 < segs.length; i += st) {
    const a = node(segs[i], segs[i + 1], segs[i + 2]), b = node(segs[i + 3], segs[i + 4], segs[i + 5]);
    if (a === b || nodes[a].nb.includes(b)) continue;
    const nrm = st >= 9 ? new V(segs[i + 6], segs[i + 7], segs[i + 8]) : null;
    nodes[a].nb.push(b); nodes[b].nb.push(a);
    (nodes[a].fn || (nodes[a].fn = {}))[b] = nrm; (nodes[b].fn || (nodes[b].fn = {}))[a] = nrm;
  }
  return nodes;
}

function nearestOnGraph(nodes, p) {
  let best = Infinity, bi = -1, bj = -1, bt = 0;
  const ab = new V(), ap = new V();
  for (let i = 0; i < nodes.length; i++) for (const j of nodes[i].nb) {
    if (j < i) continue;
    const A = nodes[i].p, B = nodes[j].p;
    ab.subVectors(B, A); ap.subVectors(p, A);
    const l2 = ab.lengthSq();
    const t = l2 > 1e-18 ? Math.max(0, Math.min(1, ap.dot(ab) / l2)) : 0;
    const d = ap.addScaledVector(ab, -t).lengthSq();
    if (d < best) { best = d; bi = i; bj = j; bt = t; }
  }
  return { d: Math.sqrt(best), i: bi, j: bj, t: bt };
}

// walk along a planar slice of a part surface, starting at p heading roughly along d0, for length len.
// Sharp convex turns (going round the edge of a face) only let `wrapFrac` of the remaining leg continue.
// a root gap up to this many legs is bridged: the mate-side leg starts on the mating part across the gap
const GAP_MAX = 0.75;
function walkSurface(nodes, p, d0, len, m, airN, wrapFrac, maxStart, reach) {
  reach = reach || ((q) => q.distanceTo(p));
  const cap = 2.5 * len;
  if (!nodes.length) return null;
  const st = nearestOnGraph(nodes, p);
  if (st.i < 0 || st.d > maxStart) return null;
  const A = nodes[st.i].p, B = nodes[st.j].p;
  const q = A.clone().lerp(B, st.t);
  const eps = 1e-5 * Math.max(1, len);
  let cands, pos;
  if (q.distanceTo(A) < eps) { pos = A.clone(); cands = nodes[st.i].nb.map((k) => [k, st.i]); }
  else if (q.distanceTo(B) < eps) { pos = B.clone(); cands = nodes[st.j].nb.map((k) => [k, st.j]); }
  else { pos = q; cands = [[st.i, st.j], [st.j, st.i]]; }
  let best = null, bd = -Infinity;
  for (const [k, from] of cands) {
    const d = nodes[k].p.clone().sub(pos), l = d.length();
    if (l < 1e-12) continue;
    const sc = d.dot(d0) / l;
    if (sc > bd) { bd = sc; best = [k, from]; }
  }
  if (!best || bd < -0.2) return null;
  const s0 = Math.sign(new V().crossVectors(m, d0).dot(airN)) || 1;
  const pts = [pos.clone()], cv = [0], arc = [0];
  let target = best[0], prevNode = best[1], prevDir = d0.clone(), walked = 0, limit = Infinity, turnSum = 0, tgt = len;
  for (let it = 0; it < 2000; it++) {
    const T = nodes[target].p, seg = T.clone().sub(pos), sl = seg.length();
    const fnm = prevNode >= 0 && nodes[target].fn ? nodes[target].fn[prevNode] : null;
    const rch = (q) => reach(q, fnm);
    if (sl > 1e-12) {
      const dir = seg.divideScalar(sl);
      const ang = Math.acos(Math.max(-1, Math.min(1, prevDir.dot(dir))));
      const convex = m.dot(new V().crossVectors(prevDir, dir)) * s0 < 0;
      if (convex && ang > 1e-3) {
        cv[cv.length - 1] = ang;
        turnSum += ang;
        if (turnSum > 2.6) break;
        if (ang > 0.85 && wrapFrac < 1) {
          if (wrapFrac <= 0) break;
          const r0 = rch(pos);
          tgt = Math.min(tgt, r0 + (len - r0) * wrapFrac);
        }
      }
      let stopAt = -1;
      if (rch(T) >= tgt) {
        let lo = 0, hi = sl;
        for (let q = 0; q < 14; q++) { const md = (lo + hi) / 2; if (rch(pos.clone().addScaledVector(dir, md)) >= tgt) hi = md; else lo = md; }
        stopAt = hi;
      }
      const lim2 = Math.min(limit, cap) - walked;
      if (lim2 <= sl && (stopAt < 0 || lim2 < stopAt)) stopAt = Math.max(0, lim2);
      if (stopAt >= 0) {
        pts.push(pos.clone().addScaledVector(dir, stopAt)); cv.push(0); arc.push(walked + stopAt);
        walked += stopAt; break;
      }
      walked += sl; pos = T.clone(); pts.push(pos.clone()); cv.push(0); arc.push(walked); prevDir = dir;
    }
    const nb = nodes[target].nb.filter((k) => k !== prevNode);
    if (!nb.length) break;
    let nk = nb[0], ns = -Infinity;
    for (const k of nb) { const d = nodes[k].p.clone().sub(T); const l = d.length(); if (l < 1e-12) { nk = k; break; } const sc = d.dot(prevDir) / l; if (sc > ns) { ns = sc; nk = k; } }
    prevNode = target; target = nk;
  }
  return { pts, cv, arc, toe: pts[pts.length - 1], walked, tgt, rToe: reach(pts[pts.length - 1]) };
}

// bead cross-section over the two surface walks: chord between the toes, lifted over anything the
// legs cross (convex hull), domed over crossed edges, plus the normal crown
function hullRing(R, wS, wB, m, outHint, conv, ripAmp, phase, leg, nSeg) {
  const A = wS.toe, B = wB.toe;
  const c = B.clone().sub(A), cl = c.length();
  if (cl < 1e-3 * leg) return null;
  const ch = c.divideScalar(cl);
  const nr = new V().crossVectors(m, ch);
  if (nr.lengthSq() < 1e-12) return null;
  nr.normalize();
  const sR = A.clone().add(B).multiplyScalar(0.5).sub(R).dot(nr);
  if (Math.abs(sR) > 0.03 * cl) { if (sR < 0) nr.negate(); } else if (outHint.dot(nr) < 0) nr.negate();
  const hR = R.clone().sub(A).dot(nr);
  const cover = (globalThis.__dDelta ?? 0) * leg, kap = 0.4 * leg;
  const corners = [];
  // knots: everything the legs pass over (edges get a little weld cover), kept as an upper (convex) hull
  const pts = [];
  for (const w of [wS, wB]) {
    const tot = w.walked;
    for (let k = 1; k < w.pts.length - 1; k++) {
      const d = w.pts[k].clone().sub(A), x = d.dot(ch);
      let h = d.dot(nr);
      if (w.cv[k] > 0.25) {
        const fT = Math.max(0, Math.min(1, (tot - w.arc[k]) / (0.5 * leg), w.arc[k] / (0.3 * leg)));
        if (fT > 0) corners.push([x, h, cover * fT * Math.min(1, w.cv[k] / 0.8)]);
      }
      if (x > 0 && x < cl && h > 0) pts.push([x, h]);
    }
  }
  pts.sort((p, q) => p[0] - q[0]);
  const hull = [[0, 0]];
  for (const pt of [...pts, [cl, 0]]) {
    while (hull.length >= 2) {
      const [x1, y1] = hull[hull.length - 2], [x2, y2] = hull[hull.length - 1];
      if ((x2 - x1) * (pt[1] - y1) - (y2 - y1) * (pt[0] - x1) >= 0) hull.pop(); else break;
    }
    hull.push(pt);
  }
  // smooth (C1) curve through the hull knots – concave data gives a curve that stays above the hull
  const nK = hull.length;
  const slope = (k) => {
    if (k === 0) return (hull[1][1] - hull[0][1]) / (hull[1][0] - hull[0][0]);
    if (k === nK - 1) return (hull[k][1] - hull[k - 1][1]) / (hull[k][0] - hull[k - 1][0]);
    return (hull[k + 1][1] - hull[k - 1][1]) / (hull[k + 1][0] - hull[k - 1][0]);
  };
  const env = (x) => {
    for (let k = 0; k < nK - 1; k++) {
      const [x1, y1] = hull[k], [x2, y2] = hull[k + 1];
      if (x <= x2 + 1e-12) {
        const dx = x2 - x1; if (dx < 1e-12) return Math.max(y1, y2);
        const t = (x - x1) / dx, t2 = t * t, t3 = t2 * t;
        return (2 * t3 - 3 * t2 + 1) * y1 + (t3 - 2 * t2 + t) * dx * slope(k) + (-2 * t3 + 3 * t2) * y2 + (t3 - t2) * dx * slope(k + 1);
      }
    }
    return 0;
  };
  const tentL = (x) => {
    for (let k = 0; k < nK - 1; k++) { const [x1, y1] = hull[k], [x2, y2] = hull[k + 1]; if (x <= x2 + 1e-12) return x2 - x1 > 1e-12 ? y1 + ((y2 - y1) * (x - x1)) / (x2 - x1) : Math.max(y1, y2); }
    return 0;
  };
  const th = Math.min(0.5 * cl, Math.max(-hR, 0.25 * cl));
  const bk = Math.max(0, conv + ripAmp * Math.sin(phase)) * Math.max(0, Math.min(1, wS.walked / (0.4 * leg), wB.walked / (0.4 * leg)));
  const ring = [], E = [], T = [], G = [];
  for (let k = 0; k <= nSeg; k++) {
    const u = k / nSeg, x = u * cl;
    let t = Math.max(0, tentL(x));
    for (const [xv, hv, dv] of corners) { const r = (x - xv) / kap; if (r * r < 1) t = Math.max(t, hv + dv * Math.sqrt(1 - r * r)); }
    if (k === 0 || k === nSeg) t = 0;
    E.push(Math.max(0, env(x), t)); T.push(t); G.push(bk * th * 4 * u * (1 - u));
    ring.push(A.clone().addScaledVector(ch, x).addScaledVector(nr, E[k] + G[k]));
  }
  const meta = { A: A.clone(), ch: ch.clone(), nr: nr.clone(), cl, E, T, G };
  return { ring, root: R.clone(), meta };
}

function buildSweep(ch, a, b, ctx, P) {
  const { info, legA, legB, maxLeg, conv, ripAmp, ripPeriod, maxStep, fullLoop } = P;
  const L = ch.length, closed = ch.closed;
  const segAt = (s) => { let lo = 0, hi = ch.segN - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (ch.cum[mid] <= s) lo = mid; else hi = mid - 1; } return lo; };
  // ---- corners
  const fans = [], miters = [], cands = [];
  const vFirst = closed ? 0 : 1, vLast = closed ? ch.n - 1 : ch.n - 2;
  const segLen = (i) => ch.cum[i + 1] - ch.cum[i];
  for (let v = vFirst; v <= vLast; v++) {
    const i1 = (v - 1 + ch.segN) % ch.segN, i2 = v % ch.segN;
    const s1 = info[i1], s2 = info[i2];
    const t1 = s1.f.t, t2 = s2.f.t, c = Math.max(-1, Math.min(1, t1.dot(t2))), th = Math.acos(c);
    const f1 = !closed && i1 === 0 ? 0.95 : 0.48, f2 = !closed && i2 === ch.segN - 1 ? 0.95 : 0.48;
    const J = new V(ch.pts[3 * v], ch.pts[3 * v + 1], ch.pts[3 * v + 2]);
    let fan = false, sOuter = false, bOuter = false, n = null;
    if (th > 0.44 && th < 2.8 && s1.dirs && s2.dirs) {
      const inner = t2.clone().sub(t1);
      const out = s1.dirs.dS.clone().add(s1.dirs.dB).add(s2.dirs.dS).add(s2.dirs.dB);
      fan = out.dot(inner) < 0;
      sOuter = s1.dirs.dS.clone().add(s2.dirs.dS).dot(inner) < -0.1; bOuter = s1.dirs.dB.clone().add(s2.dirs.dB).dot(inner) < -0.1;
      n = new V().crossVectors(t1, t2).normalize();
    }
    if (fan) cands.push({ v, i1, i2, th, J, t1, t2, n, sOuter, bOuter });
    else {
      const eps = Math.min(maxLeg * Math.tan(th / 2) * 1.05 + 1e-3, f1 * segLen(i1), f2 * segLen(i2));
      miters.push({ v, i1, i2, sJ: ch.cum[v], eps, J, t1, t2, mn: t1.clone().add(t2).normalize() });
    }
  }
  // corners joined by a short segment and turning about the same axis wrap as one (e.g. round the end of a plate)
  const groups = [];
  for (const cd of cands) {
    const g = groups[groups.length - 1];
    const last = g && g[g.length - 1];
    if (last && cd.i1 === last.i2 && segLen(cd.i1) < 2.2 * maxLeg && cd.n.dot(last.n) > 0.95 && cd.sOuter === last.sOuter && cd.bOuter === last.bOuter) g.push(cd);
    else groups.push([cd]);
  }
  if (closed && groups.length > 1) {
    const g0 = groups[0], gl = groups[groups.length - 1], a0 = g0[0], zl = gl[gl.length - 1];
    if (a0.i1 === zl.i2 && segLen(a0.i1) < 2.2 * maxLeg && a0.n.dot(zl.n) > 0.95 && a0.sOuter === zl.sOuter && a0.bOuter === zl.bOuter) { groups[0] = [...gl, ...g0]; groups.pop(); }
  }
  for (const g of groups) {
    const a = g[0], z = g[g.length - 1];
    if (g.length >= ch.segN) { for (const cd of g) miters.push({ v: cd.v, i1: cd.i1, i2: cd.i2, sJ: ch.cum[cd.v], eps: 1e-3, J: cd.J, t1: cd.t1, t2: cd.t2, mn: cd.t1.clone().add(cd.t2).normalize() }); continue; }
    const fA = !closed && a.i1 === 0 ? 0.95 : 0.48, fB = !closed && z.i2 === ch.segN - 1 ? 0.95 : 0.48;
    const rho = Math.min(maxLeg, fA * segLen(a.i1), fB * segLen(z.i2));
    const ta = a.t1, tb = z.t2, n = a.n, u = new V().crossVectors(n, ta);
    const th = g.reduce((acc, cd) => acc + cd.th, 0);
    const Pa = a.J.clone().addScaledVector(ta, -rho), Pb = z.J.clone().addScaledVector(tb, rho);
    const tbu = tb.dot(u);
    let y;
    if (Math.abs(tbu) > 1e-4) y = tb.dot(Pb.clone().sub(a.J).addScaledVector(ta, rho)) / tbu;
    else y = Pb.clone().sub(a.J).dot(u) / 2;
    const C = a.J.clone().addScaledVector(ta, -rho).addScaledVector(u, y);
    // polyline the sections cut: Pa, J1..Jk, Pb, with the chain segment of each piece
    const poly = [Pa, ...g.map((cd) => cd.J), Pb], polySeg = [a.i1, ...g.map((cd) => cd.i2)];
    // section angle at which each corner is passed, and blend centres for the inner-side reach
    const phiAt = (P) => { const d = P.clone().sub(C); let ph = Math.atan2(-d.dot(ta), d.dot(u)); while (ph < -1e-6) ph += Math.PI; return ph; };
    const cJ = g.map((cd) => Math.min(th, Math.max(0, phiAt(cd.J))));
    const centers = [0]; for (let k = 0; k < cJ.length - 1; k++) centers.push((cJ[k] + cJ[k + 1]) / 2); centers.push(th);
    const lines = [[a.J, ta], ...g.slice(0, -1).map((cd, k) => [cd.J, g[k + 1].J.clone().sub(cd.J).normalize()]), [z.J, tb]];
    const sA = ch.cum[a.v] - rho, sB = ch.cum[z.v] + rho + (closed && ch.cum[z.v] < ch.cum[a.v] ? L : 0);
    const lineN = polySeg.map((si) => info[si].f.nS.clone());
    fans.push({ sA, sB, th, rho, C, ta, u, n, poly, polySeg, centers, lines, lineN, sOuter: a.sOuter, bOuter: a.bOuter });
  }
  const distLine = (q, J, t) => { const d = q.clone().sub(J); return d.addScaledVector(t, -d.dot(t)).length(); };
  const distSeg = (q, A, B) => { const ab = B.clone().sub(A), l2 = ab.lengthSq(); const t = l2 > 1e-12 ? Math.max(0, Math.min(1, q.clone().sub(A).dot(ab) / l2)) : 0; return q.distanceTo(A.clone().addScaledVector(ab, t)); };
  const section = (s) => {
    if (closed) s = ((s % L) + L) % L;
    for (const fn of fans) {
      let ds = s - fn.sA;
      if (closed) ds = ((ds % L) + L) % L;
      const span = fn.sB - fn.sA;
      if (ds > span + 1e-9 || ds < -1e-9) continue;
      const phi = (fn.th * Math.min(ds, span)) / span;
      const m = fn.ta.clone().multiplyScalar(Math.cos(phi)).addScaledVector(fn.u, Math.sin(phi));
      // root: where this section crosses the corner polyline
      let R = null, seg = fn.polySeg[0];
      const gv = fn.poly.map((P) => m.dot(P.clone().sub(fn.C)));
      for (let k = 0; k < fn.poly.length - 1; k++) {
        if (gv[k] <= 1e-9 && gv[k + 1] >= -1e-9) {
          const t = gv[k + 1] - gv[k] > 1e-12 ? -gv[k] / (gv[k + 1] - gv[k]) : 0;
          R = fn.poly[k].clone().lerp(fn.poly[k + 1], Math.max(0, Math.min(1, t))); seg = fn.polySeg[k]; break;
        }
      }
      if (!R) { R = phi < fn.th / 2 ? fn.poly[0].clone() : fn.poly[fn.poly.length - 1].clone(); seg = phi < fn.th / 2 ? fn.polySeg[0] : fn.polySeg[fn.polySeg.length - 1]; }
      const P = fn.poly, nP = P.length;
      const reachR = (q) => {
        let d = Infinity;
        for (let k = 1; k < nP - 2; k++) d = Math.min(d, distSeg(q, P[k], P[k + 1]));
        const da = q.clone().sub(P[1]), ka = Math.max(0, -da.dot(fn.ta)); d = Math.min(d, da.addScaledVector(fn.ta, ka).length());
        const db = q.clone().sub(P[nP - 2]), tb = fn.lines[fn.lines.length - 1][1], kb = Math.max(0, db.dot(tb)); d = Math.min(d, db.addScaledVector(tb, -kb).length());
        return d;
      };
      const cs = fn.centers;
      let ci = 0; while (ci < cs.length - 2 && phi > cs[ci + 1]) ci++;
      const uu = Math.max(0, Math.min(1, (phi - cs[ci]) / Math.max(1e-9, cs[ci + 1] - cs[ci]))), w = uu * uu * (3 - 2 * uu);
      const L0 = fn.lines[ci], L1 = fn.lines[ci + 1];
      const reachBl = (q, nrm) => {
        if (nrm) { for (let k = 0; k < fn.lines.length; k++) if (fn.lineN[k] && fn.lineN[k].dot(nrm) > 0.97) return distLine(q, fn.lines[k][0], fn.lines[k][1]); }
        return (1 - w) * distLine(q, L0[0], L0[1]) + w * distLine(q, L1[0], L1[1]);
      };
      const reachB = reachBl;
      const ramp = 0.3 * Math.min(fn.th, Math.PI / 2);
      return { R, m, seg, reachS: fn.sOuter ? reachR : reachB, reachB: fn.bOuter ? reachR : reachB, wrap: Math.max(0, Math.min(1, Math.min(phi, fn.th - phi) / ramp)) };
    }
    const i = segAt(Math.min(s, L));
    const f = info[i].f;
    // root from the chain itself: a run-out segment shares its neighbour's frame (info), not its start point
    return { R: new V(ch.pts[3 * i], ch.pts[3 * i + 1], ch.pts[3 * i + 2]).addScaledVector(f.t, Math.min(s, L) - ch.cum[i]), m: f.t.clone(), seg: i, wrap: 0 };
  };
  const tolQ = Math.max(1e-6, (ctx.diag || 100) * 1e-6);
  const rad = 1.6 * maxLeg + 1;
  let fallbacks = 0, gap = 0;
  const sLo = ch.ext0 || 0, sHi = L - (ch.ext1 || 0);
  const profile = (sec, s) => {
    if (s > sHi + 1e-6 || s < sLo - 1e-6) {
      // beyond the real edge (straight run-out to a picked flat): repeat the last real section, moved along the tangent
      const sb = s > sHi ? sHi - 0.02 * maxLeg : sLo + 0.02 * maxLeg, sc = section(sb), r0 = profile0(sc, sb);
      if (!r0) return null;
      const d = sc.m.clone().multiplyScalar(s - sb);
      return { ring: r0.ring.map((v) => v.clone().add(d)), root: r0.root.clone().add(d) };
    }
    return profile0(sec, s);
  };
  const profile0 = (sec, s) => {
    const I0 = info[sec.seg];
    let r = sweepAt(I0, sec, s);
    // the mate's nearest face looks straight back across a root gap (end face of a plate at an open corner): try the mate's face
    // a little further out, the one the leg lies on
    if (!r && I0.alt && I0.alt.dirs) r = sweepAt({ ...I0, ...I0.alt }, sec, s);
    return finishProfile(I0, sec, s, r);
  };
  const sweepAt = (I, sec, s) => {
    const m = sec.m;
    const phase = ((s - a) / ripPeriod) * Math.PI * 2;
    const proj = (v) => { const r = v.clone().addScaledVector(m, -v.dot(m)); return r.lengthSq() > 1e-10 ? r.normalize() : null; };
    let r = null, dbgW = null;
    if (I.dirs) {
      const dS = proj(I.dirs.dS), dB = proj(I.dirs.dB);
      const segS = dS && dB ? ctx.slice(I.sPart, sec.R, m, rad) : null;
      const segB = segS ? (I.bPart === I.sPart ? segS : ctx.slice(I.bPart, sec.R, m, rad)) : null;
      if (segS && segB) {
        const gS = sliceGraph(segS, tolQ), gB = I.bPart === I.sPart ? gS : sliceGraph(segB, tolQ);
        const airS = proj(I.f.nS) || I.f.nS, airB = proj(I.nB || I.f.nM) || I.f.nM;
        const wS = walkSurface(gS, sec.R, dS, legA, m, airS, sec.wrap, 0.02 * maxLeg + tolQ * 10, sec.reachS);
        const wB = wS && walkSurface(gB, sec.R, dB, legB, m, airB, sec.wrap, GAP_MAX * maxLeg, sec.reachB);
        if (globalThis.__dbgSweep) dbgW = { tg: wS && [wS.tgt, wS.rToe], S: wS && wS.pts.map((v) => v.toArray().map((x) => +x.toFixed(2))), B: wB && wB.toe.toArray().map((x) => +x.toFixed(2)), nS: gS.length };
        if (wB) gap = Math.max(gap, wB.pts[0].distanceTo(sec.R));
        if (wS && wB && wS.walked > 1e-6 * maxLeg + 0 && wB.walked > 0.05 * legB) {
          r = hullRing(sec.R, wS, wB, m, dS.clone().add(dB), conv, ripAmp, phase, maxLeg, N_SEG);
        }
        if (wS && wB && !r && wS.walked <= 1e-6 * maxLeg) {
          // the leg on this part ran out completely (pointed end): bead closes onto the root
          const z = { pts: [sec.R.clone()], cv: [0], arc: [0], toe: sec.R.clone(), walked: 0 };
          r = hullRing(sec.R, z, wB, m, dS.clone().add(dB), conv, ripAmp, phase, maxLeg, N_SEG);
        }
      }
    }
    if (globalThis.__dbgSweep && r) globalThis.__dbgSweep.push({ s: +s.toFixed(3), seg: sec.seg, wrap: +sec.wrap.toFixed(2), R: sec.R.toArray().map((v) => +v.toFixed(2)), A: r.ring[0].toArray().map((v) => +v.toFixed(2)), B: r.ring[N_SEG].toArray().map((v) => +v.toFixed(2)), M: r.ring[N_SEG >> 1].toArray().map((v) => +v.toFixed(2)), W: dbgW, ring: r.ring.map((v) => v.toArray().map((x) => +x.toFixed(3))) });
    return r;
  };
  const finishProfile = (I, sec, s, r) => {
    const m = sec.m, phase = ((s - a) / ripPeriod) * Math.PI * 2;
    if (!r && !sec.retry) {
      // degenerate cut (e.g. exactly through a vertex at a pointed end): nudge the section a hair inside the run
      for (const f of [0.01, 0.04]) {
        const s2 = s + (s - a > (b - a) / 2 ? -1 : 1) * f * maxLeg;
        const sec2 = section(s2); sec2.retry = true;
        r = profile(sec2, s2);
        if (r && r.meta) return r;
        r = null;
      }
    }
    if (!r) {
      fallbacks++;
      const f = { ...I.f, t: m };
      r = filletRing(sec.R, f, I.nB, legA, legB, conv, ripAmp, phase, null);
    }
    return r;
  };
  // ---- sample positions
  const step = Math.min(0.5 * maxLeg, maxStep || Infinity);
  const ss = new Set([a, b]);
  for (let s = a + step; s < b - 1e-6; s += step) ss.add(s);
  const shifted = (sJ) => { const out = [sJ]; if (closed) out.push(sJ - L, sJ + L); return out; };
  for (const fn of fans) for (const s0 of shifted(fn.sA)) {
    const k = Math.max(24, Math.ceil(fn.th / 0.05)), span = fn.sB - fn.sA;
    for (let q = 0; q <= k; q++) { const s = s0 + (span * q) / k; if (s > a + 1e-6 && s < b - 1e-6) ss.add(s); }
  }
  if (P.roundEnds && !fullLoop) {
    const ee = Math.min(0.6 * maxLeg, (b - a) / 2);
    for (let q = 1; q <= 10; q++) { const t = ee * (1 - Math.cos((q / 10) * Math.PI / 2)); ss.add(a + t); ss.add(b - t); }
  }
  const mList = [];
  for (const mt of miters) for (const sJ of shifted(mt.sJ)) {
    if (sJ > a + 1e-6 && sJ < b - 1e-6) mList.push({ ...mt, sAt: sJ });
  }
  let sl = [...ss].filter((s) => !mList.some((mt) => Math.abs(s - mt.sAt) < mt.eps && Math.abs(s - a) > 1e-9 && Math.abs(s - b) > 1e-9)).sort((x, y) => x - y);
  if (fullLoop) sl = sl.filter((s) => s < b - 1e-6);
  const items = sl.map((s) => ({ s }));
  for (const mt of mList) items.push({ s: mt.sAt, mt });
  items.sort((x, y) => x.s - y.s);
  // ---- rings
  const rings = [];
  const shapeDiff = (r0, r1) => { let d = 0; for (let j = 0; j < r0.ring.length; j++) d = Math.max(d, r1.ring[j].clone().sub(r1.root).distanceTo(r0.ring[j].clone().sub(r0.root))); return d; };
  const refine = (s0, r0, s1, r1, depth) => {
    if (depth > 5 || s1 - s0 < 0.04 * maxLeg || shapeDiff(r0, r1) < 0.08 * maxLeg) return;
    const sm = (s0 + s1) / 2, rm = profile(section(sm), sm);
    if (!rm) return;
    refine(s0, r0, sm, rm, depth + 1); rings.push(rm); refine(sm, rm, s1, r1, depth + 1);
  };
  let prev = null, prevS = 0;
  for (const it of items) {
    if (it.mt && Math.acos(Math.max(-1, Math.min(1, it.mt.t1.dot(it.mt.t2)))) < 0.35) {
      // gentle bend (e.g. a facet of a round edge): one shared section on the bisecting plane keeps the surface smooth
      const r = profile({ R: it.mt.J.clone(), m: it.mt.mn.clone(), seg: it.mt.i2, wrap: 0 }, it.s);
      if (r) { if (prev) refine(prevS, prev, it.s, r, 0); rings.push(r); prev = r; prevS = it.s; }
      continue;
    }
    if (it.mt) {
      const mt = it.mt;
      const fa = info[mt.i1].f, fb = info[mt.i2].f;
      const ra = profile({ R: mt.J.clone(), m: fa.t.clone(), seg: mt.i1, wrap: 0 }, it.s);
      const rb = profile({ R: mt.J.clone(), m: fb.t.clone(), seg: mt.i2, wrap: 0 }, it.s);
      if (ra) { cutRing(ra, mt.J, fa.t, mt.mn); ra.miter = true; rings.push(ra); }
      if (rb) { cutRing(rb, mt.J, fb.t, mt.mn); rb.miter = true; rings.push(rb); }
      prev = null;
      continue;
    }
    const r = profile(section(it.s), it.s);
    if (!r) continue;
    if (prev) refine(prevS, prev, it.s, r, 0);
    rings.push(r); prev = r; prevS = it.s;
  }
  if (fullLoop && prev && rings.length && !items[0].mt) {
    // close the loop: refine between last and first
    const r0 = rings[0];
    const tail = [];
    const save = rings.length;
    refine(prevS, prev, L + items[0].s, r0, 0);
    void tail; void save;
  }
  // let the bead surface relax like a membrane over the metal it covers (no creases where it passes an edge)
  const runs = [];
  let cur = [];
  rings.forEach((r) => { if (!r.meta || r.miter) { if (cur.length) runs.push(cur); cur = []; } else cur.push(r); });
  if (cur.length) runs.push(cur);
  // a closed loop: the run through the seam continues from the last ring into the first
  const wholeLoop = fullLoop && runs.length === 1 && runs[0].length === rings.length;
  if (fullLoop && !wholeLoop && runs.length > 1 && rings[0].meta && !rings[0].miter && rings[rings.length - 1].meta && !rings[rings.length - 1].miter) {
    const lastRun = runs.pop(); runs[0] = [...lastRun, ...runs[0]];
  }
  for (const run of runs) {
    if (run.length < 3 || !run.some((r) => r.meta.E.some((v) => v > 1e-6))) continue;
    const H = run.map((r) => r.meta.E.slice());
    const nJ = N_SEG;
    for (let it = 0; it < (globalThis.__dIt ?? 30); it++) {
      for (let k = 0; k < run.length; k++) {
        const loop = wholeLoop;
        const kp = k > 0 ? k - 1 : loop ? run.length - 1 : -1, kn = k < run.length - 1 ? k + 1 : loop ? 0 : -1;
        for (let j = 1; j < nJ; j++) {
          let s = 2 * H[k][j], w = 2;
          s += H[k][j - 1] + H[k][j + 1]; w += 2;
          if (kp >= 0) { s += H[kp][j]; w++; }
          if (kn >= 0) { s += H[kn][j]; w++; }
          H[k][j] = Math.max(run[k].meta.T[j], s / w);
        }
      }
    }
    run.forEach((r, k) => {
      const m = r.meta;
      for (let j = 1; j < nJ; j++) r.ring[j] = m.A.clone().addScaledVector(m.ch, (m.cl * j) / nJ).addScaledVector(m.nr, H[k][j] + m.G[j]);
    });
  }
  // smooth along the run (rounds the kinks where the toe line turns over an edge), then put the toes back on the metal
  for (const run of runs) {
    const n = run.length;
    if (n < 4) continue;
    const iters = globalThis.__dSm ?? 10;
    for (let it = 0; it < iters; it++) {
      const old = run.map((r) => r.ring.map((p) => p.clone()));
      for (let k = 0; k < n; k++) {
        const kp = k > 0 ? k - 1 : wholeLoop ? n - 1 : -1, kn = k < n - 1 ? k + 1 : wholeLoop ? 0 : -1;
        if (kp < 0 || kn < 0) continue;
        for (let j = 0; j <= N_SEG; j++) {
          const avg = old[kp][j].clone().add(old[kn][j]).multiplyScalar(0.5);
          run[k].ring[j].lerp(avg, 0.5);
        }
      }
    }
    if (iters && ctx.snap) for (const r of run) { r.ring[0].copy(ctx.snap(r.ring[0])); r.ring[N_SEG].copy(ctx.snap(r.ring[N_SEG])); }
  }
  // rounded bead ends (tacks / stitches look like real beads instead of blocks)
  if (P.roundEnds && !fullLoop && rings.length > 2) {
    const sOf = rings.map((r, k) => k);
    const cum = [0];
    for (let k = 1; k < rings.length; k++) cum.push(cum[k - 1] + rings[k].root.distanceTo(rings[k - 1].root));
    const tot = cum[cum.length - 1], e = Math.min(0.6 * maxLeg, tot / 2);
    void sOf;
    rings.forEach((r, k) => {
      const d = Math.min(cum[k], tot - cum[k]);
      if (d >= e) return;
      const u = d / e, f = Math.sqrt(Math.max(0, 1 - (1 - u) * (1 - u)));
      for (const q of r.ring) q.sub(r.root).multiplyScalar(Math.max(0.02, f)).add(r.root);
    });
  }
  // picked flat faces: nothing may pass through the face, and the bead ends flush on it (like extrude-to-face)
  if (P.planes && !closed && rings.length) {
    const trim = (pl, atStart) => {
      if (!pl) return;
      const N0 = new V(...pl.n), p0 = new V(...pl.p0), m = section(atStart ? a : b).m;
      // the weld body lies on the inside of the face: "beyond" is the other side
      let mean = 0; for (const r of rings) mean += r.root.clone().sub(p0).dot(N0);
      const N = mean > 0 ? N0.clone().negate() : N0;
      const dm = m.dot(N) * (atStart ? -1 : 1);            // > 0 when the weld runs toward the face
      const flush = Math.abs((atStart ? a : b) - pl.at) < 1e-6;
      const end = atStart ? rings[0] : rings[rings.length - 1];
      const sgn = atStart ? -1 : 1;
      const fix = (v, isEnd) => {
        const sd = v.clone().sub(p0).dot(N);
        if (sd > 1e-9) {
          // through the face: slide back along the weld when the face is met head-on, else flatten onto it
          if (dm >= 0.35 && sd / dm <= 3 * maxLeg) v.addScaledVector(m, -sgn * sd / dm);
          else v.addScaledVector(N, -sd);
        } else if (isEnd && sd < -1e-9 && dm >= 0.5 && -sd / dm < 1.5 * maxLeg) v.addScaledVector(m, sgn * (-sd) / dm);   // end flush on the face
      };
      for (const r of rings) { const isEnd = flush && r === end && !r.miter; for (const v of r.ring) fix(v, isEnd); fix(r.root, isEnd); }
    };
    trim(P.planes.start, true); trim(P.planes.end, false);
  }
  return { rings, fallbacks, gap };
}

/* ------------------------------------------------------------------ *
 *  Main: build one weld
 *  weld: {type, params, reverse, flip, link, sides:{}}
 *  returns {geometry, stats, dims, errors}
 * ------------------------------------------------------------------ */
// length of path per degree of arc on a round feature (closed loop: perimeter/360; open arc: fitted radius)
const planesFor = (p, refA, refB) => ({
  start: p.startPlane ? { ...p.startPlane, at: refA } : null,
  end: p.endPlane && p.lenMode !== 'length' ? { ...p.endPlane, at: refB } : null,
});
// what kind of joint is along this edge: fraction of the length where the mating part continues one of the edge's faces
// flush (coplanar, same side = butt / mitre seam) and fraction where a part is against the edge at all
function jointKind(ch, ctx, maxD) {
  if (!ctx.nearestNormal || ch.virtual || ch.flare) return null;
  let butt = 0, mated = 0, tot = 0, hilo = 0;
  const N = Math.max(8, Math.min(24, Math.round(ch.length / 10)));
  for (let k = 0; k < N; k++) {
    const sm = sampleAt(ch, ch.length * (k + 0.5) / N), pa = partOf(ch, sm.seg);
    const bis = sm.nl.clone().add(sm.nr);
    if (bis.lengthSq() < 1e-6) continue;
    tot++;
    const qb = sm.p.clone().addScaledVector(bis.normalize(), 0.2);
    if (ctx.nearestNormal(qb, pa, maxD)) mated++;
    const j = jointAt(sm, pa, ctx);
    if (j.butt) butt++; else if (j.hl) hilo++;
  }
  return tot ? { butt: butt / tot, mated: mated / tot, hilo: hilo / tot } : null;
}
// one point of a seam: does the mate continue one of the edge's faces flush (butt) or parallel but offset (high-low)?
function jointAt(sm, pa, ctx) {
  {
    let isButt = false, isHL = false;
    for (const [nX, nY] of [[sm.nl, sm.nr], [sm.nr, sm.nl]]) {
      const dir = nY.clone().addScaledVector(nX, -nY.dot(nX));
      if (dir.lengthSq() < 1e-4) continue;
      dir.normalize();
      for (const d of [0.6, 1.5, 2.6, 3.8]) {
        const q = sm.p.clone().addScaledVector(dir, d).addScaledVector(nX, 0.3);
        const h = ctx.nearestNormal(q, pa, 0.9);
        if (!h || h.n.dot(nX) < 0.9) {
          // high-low (plates of a butt not flush, F-61): the mate's face is parallel but up to ~3.5 mm off this one
          const h2 = !isHL && ctx.nearestNormal(q, pa, 3.8);
          if (h2 && h2.n.dot(nX) > 0.9) { const r2 = h2.pt.clone().sub(sm.p); if (Math.abs(r2.dot(nX)) < 3.5 && r2.dot(dir) > 0.1) isHL = true; }
          continue;
        }
        const r = h.pt.clone().sub(sm.p);
        if (Math.abs(r.dot(nX)) < 1 && r.dot(dir) > 0.1) { isButt = true; break; }
      }
      if (isButt) break;
    }
    return { butt: isButt, hl: isHL };
  }
}

// single-bevel groove prep on a T (PJP / CJP bevel, W-23): the clicked root edge has one face lying on the mate and the
// other bevelled up away from it (20-72 deg). Returns the bevel face's width (root to the plate face) and its run along the
// mate, so the groove fills the bevel (plus a crown, i.e. groove + fillet reinforcement) like a fillet with those legs.
function bevelPrep(ch, ctx, maxD) {
  if (!ctx.nearestNormal || !ctx.isInside || ch.virtual || ch.flare) return null;
  const ws = [], runs = [];
  for (const f of [0.2, 0.5, 0.8]) {
    const sm = sampleAt(ch, ch.length * f), pa = partOf(ch, sm.seg);
    const bis = sm.nl.clone().add(sm.nr); if (bis.lengthSq() < 1e-6) continue;
    const h = ctx.nearestNormal(sm.p.clone().addScaledVector(bis.normalize(), 0.2), pa, maxD); if (!h) continue;
    for (const [nX, nY] of [[sm.nl, sm.nr], [sm.nr, sm.nl]]) {
      const c = nY.dot(h.n);
      if (nX.dot(h.n) > -0.9 || c > -0.3 || c < -0.95) continue; // the bevel faces the mate at 18-72 deg
      const u = h.n.clone().addScaledVector(nY, -c).normalize();
      let w = 0;
      for (let t = 0.25; t < 4 * maxD + 60; t += 0.25) { if (!ctx.isInside(sm.p.clone().addScaledVector(u, t).addScaledVector(nY, -0.2))) { w = t; break; } }
      if (w > 1) { ws.push(w); runs.push(w * Math.sqrt(Math.max(0, 1 - u.dot(h.n) ** 2))); }
      break;
    }
  }
  if (ws.length < 2) return null;
  ws.sort((x, y) => x - y); runs.sort((x, y) => x - y);
  return { w: ws[ws.length >> 1], run: runs[runs.length >> 1] };
}

// thickness of the thinner member at an edge (median of a few samples): own part through either of the edge's faces
// (the smaller: a plate's thickness, not its height), the mate straight through from the root
// width of the root opening seen from a groove edge: from just under the cap face (nM), across to the other part, along the
// cap face and away from the own plate. null = nothing across (or a flush seam)
function acrossGap(P, nM, nS, ctx, maxD) {
  const dIn = nS.clone().multiplyScalar(-1).addScaledVector(nM, nM.dot(nS));
  if (dIn.lengthSq() < 1e-8) return null;
  dIn.normalize();
  const q = P.clone().addScaledVector(nM, -0.05).addScaledVector(dIn, -0.1);
  if (ctx.isInside(q)) return null;
  const d = ctx.castRay(q, dIn.negate(), maxD);
  return d == null ? null : d + 0.1;
}

// the open corner direction (where the bead sits) at k samples: from the face against the mate (nS) toward the face carrying
// the bead (nM), as chosen for the weld side
function cornerDirs(ch, ctx, leg, k, mating) {
  const S = [];
  for (let i = 0; i < k; i++) {
    const s = ch.length * (i + 0.5) / k, sm = sampleAt(ch, s);
    const d = mating === 'L' ? sm.nr.clone().sub(sm.nl) : sm.nl.clone().sub(sm.nr);
    if (d.lengthSq() < 1e-8) { S.push(null); continue; }
    S.push({ s, p: sm.p, d: d.normalize() });
  }
  return S;
}

// stretches of the edge where another part fills the corner the bead would sit in (a member crossing the joint)
function blockedRanges(ch, ctx, leg, mating) {
  const L = ch.length, step = Math.max(0.5, Math.min(2, leg / 3)), k = Math.min(2000, Math.max(8, Math.ceil(L / step)));
  const S = cornerDirs(ch, ctx, leg, k, mating);
  const dOf = (s) => { const i = Math.max(0, Math.min(k - 1, Math.floor((s / L) * k))); return S[i] && S[i].d; };
  const inside = (s) => { const d = dOf(s); return d ? ctx.isInside(sampleAt(ch, s).p.addScaledVector(d, 0.4 * leg)) : false; };
  const flags = S.map((x) => !!x && ctx.isInside(x.p.clone().addScaledVector(x.d, 0.4 * leg)));
  const n = flags.filter(Boolean).length;
  if (!n || n > 0.9 * k) return []; // nothing in the way, or the whole corner is metal (not a joint this test understands)
  const edge = (lo, hi, loIn) => { for (let j = 0; j < 12; j++) { const m = (lo + hi) / 2; if (inside(m) === loIn) lo = m; else hi = m; } return (lo + hi) / 2; };
  const out = [];
  for (let i = 0; i < k; i++) {
    if (!flags[i]) continue;
    let j = i; while (j + 1 < k && flags[j + 1]) j++;
    const sA = S[i].s, sB = S[j].s;
    const x0 = i === 0 ? 0 : edge(S[i - 1].s, sA, false), x1 = j === k - 1 ? L : edge(sB, S[j + 1].s, true);
    out.push([x0, x1]); i = j;
  }
  return out;
}

// stretches where the edge lies inside another part (a copy mirrored about the wrong plane, a member pushed through): the face
// the bead would sit on is covered by that part from the root up to a leg, so nothing can be welded there
function buriedRanges(ch, ctx, leg, maxD) {
  if (!ctx.insideParts || !ctx.nearestNormal) return [];
  const L = ch.length, k = Math.min(1000, Math.max(8, Math.ceil(L / Math.max(1, leg / 2)))), out = [], by = new Set();
  const flags = [];
  out.by = by; by.mates = new Set(); // (a bead body overlapping the parts can be taken for the mate)
  for (let i = 0; i < k; i++) {
    const s = (L * (i + 0.5)) / k, sm = sampleAt(ch, s), own = partOf(ch, sm.seg);
    const bis = sm.nl.clone().add(sm.nr);
    const h = bis.lengthSq() > 1e-6 ? ctx.nearestNormal(sm.p.clone().addScaledVector(bis.normalize(), 0.2), own, maxD) : null;
    const mate = h ? h.part : -1;
    if (mate >= 0) by.mates.add(mate);
    // covered by a THIRD part (not the welded part, not its mate: an acute corner puts these points inside the mate)
    const third = (q) => { const ps = ctx.insideParts(q).filter((pi) => pi !== own && pi !== mate && pi >= 0); ps.forEach((pi) => by.add(pi)); return ps.length > 0; };
    flags.push([[sm.nr, sm.nl], [sm.nl, sm.nr]].some(([nF, nO]) => {
      const u = nO.clone().addScaledVector(nF, -nO.dot(nF));
      if (u.lengthSq() < 1e-4) return false;
      u.normalize().negate();
      return [0.3, 0.6].every((t) => third(sm.p.clone().addScaledVector(u, t * leg).addScaledVector(nF, 0.3)));
    }));
  }
  // mostly buried: the rest is the tip where the covering part runs out (gusset point), not a weld
  if (flags.filter(Boolean).length > 0.8 * k) { const all = [[0, L]]; all.by = by; return all; }
  for (let i = 0; i < k; i++) {
    if (!flags[i]) continue;
    let j = i; while (j + 1 < k && flags[j + 1]) j++;
    const r = [i === 0 ? 0 : (L * i) / k, j === k - 1 ? L : (L * (j + 1)) / k];
    if (r[1] - r[0] >= leg) out.push(r);
    i = j;
  }
  return out;
}

// a covering part that is a weld bead modeled in the CAD (weldment "fillet bead" feature, weld bodies exported with the parts):
// named like a weld, or a small body lying wholly within a few legs of the weld line (bead prism along an edge, bead ring round a stub)
function modeledWeldBody(by, ch, ctx, leg) {
  if (!by || !by.size) return null;
  for (const pi of new Set([...by, ...(by.mates || [])])) {
    const nm = ctx.partName ? ctx.partName(pi) || '' : '';
    if (!ctx.partNear) return /weld|bead|wld/i.test(nm) ? pi : null;
    const R = /weld|bead|wld/i.test(nm) ? Math.max(50, 5 * leg) : Math.max(12, 2.5 * leg);
    if (ctx.partNear(pi, ch.pts, ch.closed, R)) return pi;
  }
  return null;
}

// stretches where the welded part's leg face is only a sliver (a snipe or mouse hole cut 0.05 mm short leaves a tongue / web
// along the joint): no face for the bead to sit on, so the weld stops there like at a real snipe
function thinRanges(ch, ctx, leg, mating) {
  const L = ch.length, h = Math.min(0.4, 0.3 * leg), k = Math.min(2000, Math.max(8, Math.ceil(L / 0.5)));
  const thinAt = (s) => {
    const sm = sampleAt(ch, s), nF = mating === 'L' ? sm.nr : sm.nl, nO = mating === 'L' ? sm.nl : sm.nr;
    const u = nO.clone().addScaledVector(nF, -nO.dot(nF));
    if (u.lengthSq() < 1e-4) return false;
    u.normalize().negate();
    const q = sm.p.clone().addScaledVector(u, h);
    // metal just under the face, or a little deeper (a sliver strip standing proud of the real face is still a face)
    return !ctx.isInside(q.clone().addScaledVector(nF, -0.03)) && !ctx.isInside(q.addScaledVector(nF, -0.25));
  };
  const S = []; for (let i = 0; i < k; i++) S.push((L * (i + 0.5)) / k);
  const flags = S.map(thinAt);
  const n = flags.filter(Boolean).length;
  if (!n || n > 0.9 * k) return [];
  const edge = (lo, hi, loThin) => { for (let j = 0; j < 12; j++) { const m = (lo + hi) / 2; if (thinAt(m) === loThin) lo = m; else hi = m; } return (lo + hi) / 2; };
  const out = [];
  for (let i = 0; i < k; i++) {
    if (!flags[i]) continue;
    let j = i; while (j + 1 < k && flags[j + 1]) j++;
    if (S[j] - S[i] + L / k >= 0.8) out.push([i === 0 ? 0 : edge(S[i - 1], S[i], false), j === k - 1 ? L : edge(S[j], S[j + 1], true)]);
    i = j;
  }
  return out;
}

// can a torch (straight, ~16 mm nozzle, 150 mm long) reach the root? 'enclosed' = inside a closed part, 'tight' = no straight path
function torchAccess(ch, ctx, leg, mating) {
  const S = cornerDirs(ch, ctx, leg, 7, mating).filter(Boolean);
  if (!S.length) return null;
  const R = 6, LEN = 150, rank = { ok: 3, tight: 2, enclosed: 1 };
  // one side of the edge: 'ok' | 'tight' | 'enclosed', or null when that side is metal (not where the bead is)
  const look = (p, d0, tt) => {
    const d = d0.clone().addScaledVector(tt, -d0.dot(tt)).normalize(), e = new V().crossVectors(tt, d);
    const q0 = p.clone().addScaledVector(d, 0.5 * leg + 0.5);
    // the start point must be out in the open corner (not in metal, not squeezed into a fit-up gap next to the root)
    if (ctx.isInside(q0) || (ctx.nearestNormal && ctx.nearestNormal(q0, -1, Math.min(1.2, 0.3 * leg)))) return null;
    // enclosed: no way out in any direction (26 directions over the whole sphere)
    let free = false;
    for (let a = -1; a <= 1 && !free; a++) for (let b = -1; b <= 1 && !free; b++) for (let c = -1; c <= 1 && !free; c++) {
      if (!a && !b && !c) continue;
      const u = d.clone().multiplyScalar(a).addScaledVector(e, b).addScaledVector(tt, c).normalize();
      if (!ctx.isInside(q0.clone().addScaledVector(u, 0.05)) && ctx.castRay(q0, u, 4 * (ctx.diag || 1000)) === null) free = true;
    }
    if (!free) return 'enclosed';
    for (const ca of [0, 15, -15, 30, -30, 45, -45, 60, -60]) for (const ta of [0, 30, -30, 50, -50]) {
      const A = (ca * Math.PI) / 180, B = (ta * Math.PI) / 180;
      const u = d.clone().multiplyScalar(Math.cos(A)).addScaledVector(e, Math.sin(A)).multiplyScalar(Math.cos(B)).addScaledVector(tt, Math.sin(B)).normalize();
      const e2 = new V().crossVectors(u, tt); if (e2.lengthSq() < 1e-6) continue; e2.normalize();
      const t2 = new V().crossVectors(e2, u).normalize();
      const tip = q0.clone().addScaledVector(u, 12);
      let clear = true;
      for (const off of [[0, 0], [R, 0], [-R, 0], [0, R], [0, -R]]) {
        const o = tip.clone().addScaledVector(e2, off[0]).addScaledVector(t2, off[1]);
        if (ctx.isInside(o)) { clear = false; break; }
        const h = ctx.castRay(o, u, LEN);
        if (h !== null && h < LEN) { clear = false; break; }
      }
      if (clear) return 'ok';
    }
    return 'tight';
  };
  let tight = 0, encl = 0, n = 0;
  for (const x of S) {
    const sm = sampleAt(ch, x.s), tt = sm.t.clone();
    if (tt.lengthSq() < 1e-8) continue;
    tt.normalize();
    // judge the side chosen for the bead, and the other side too: the better one counts (a wrong side guess never raises a note)
    const r = [look(x.p, x.d, tt), look(x.p, x.d.clone().negate(), tt)].filter(Boolean).sort((a, b) => rank[b] - rank[a])[0];
    if (!r) continue;
    n++;
    if (r === 'enclosed') encl++; else if (r === 'tight') tight++;
  }
  // only when most of the joint is affected (a member crossing the joint blocks the torch locally, the welder angles past it)
  const need = Math.max(2, Math.ceil(0.6 * S.length));
  if (encl >= need) return 'enclosed';
  if (tight + encl >= need) return 'tight';
  return null;
}

function memberThickness(ch, ctx, maxD, lapOut) {
  const ts = [], laps = [];
  for (const fr of [0.2, 0.5, 0.8]) {
    const sm = sampleAt(ch, ch.length * fr), pa = partOf(ch, sm.seg);
    const bis = sm.nl.clone().add(sm.nr);
    const h = bis.lengthSq() > 1e-6 ? ctx.nearestNormal(sm.p.clone().addScaledVector(bis.normalize(), 0.2), pa, maxD) : null;
    let own = Infinity;
    for (const [n, o] of [[sm.nl, sm.nr], [sm.nr, sm.nl]]) {
      const q = sm.p.clone().addScaledVector(n, -0.05).addScaledVector(o, -0.05);
      const d = ctx.castRay(q, n.clone().negate(), 200);
      if (d != null && d > 0.05 && !(ctx.sDist && ctx.sDist(q.clone().addScaledVector(n, -d), pa) > 0.02)) {
        own = Math.min(own, d + 0.05);
        // lap: this face lies on the mate (normals opposite), so the weld runs along the plate's edge, thickness d across it
        if (h && h.n.dot(n) < -0.95 && h.pt.distanceTo(sm.p) < 0.5) laps.push(d + 0.05);
      }
    }
    let mate = Infinity;
    if (h) { const d = ctx.castRay(h.pt.clone().addScaledVector(h.n, -0.05), h.n.clone().negate(), 200); if (d != null && d > 0.05) mate = d + 0.05; }
    const t = Math.min(own, mate);
    if (isFinite(t)) ts.push(t);
  }
  if (lapOut && laps.length >= 2) { laps.sort((a, b) => a - b); lapOut.t = laps[laps.length >> 1]; }
  if (!ts.length) return null;
  ts.sort((a, b) => a - b);
  return ts[ts.length >> 1];
}

function lenPerDeg(ch) {
  if (ch.closed) return ch.length / 360;
  const g = (i) => new V(ch.pts[3 * i], ch.pts[3 * i + 1], ch.pts[3 * i + 2]);
  const a = g(0), b = g(ch.n >> 1), c = g(ch.n - 1);
  const ab = b.clone().sub(a), ac = c.clone().sub(a), n = ab.clone().cross(ac), n2 = n.lengthSq();
  if (n2 < 1e-9) return null;
  const R = (ab.length() * ac.length() * b.distanceTo(c)) / (2 * Math.sqrt(n2));
  return (R * Math.PI) / 180;
}

// length with no part against the edge at its start and at its end (outside corner of a plate overhanging the mating part)
function freeEnds(ch, ctx, maxD) {
  const L = ch.length, n = Math.min(400, Math.max(8, Math.ceil(L / 0.5)));
  // mated: a part lies across from the edge here (its nearest point is beside the edge, not off past its end)
  const matedAt = (sm, q) => { const h = ctx.nearestNormal(q, partOf(ch, sm.seg), maxD); return !!h && (!h.pt || Math.abs(h.pt.clone().sub(q).dot(sm.t)) < 0.25 + 0.15 * h.d); };
  const mated = [];
  for (let k = 0; k <= n; k++) {
    const s = Math.min(L - 1e-6, Math.max(1e-6, (L * k) / n)), sm = sampleAt(ch, s);
    const bis = sm.nl.clone().add(sm.nr);
    const q = sm.p.clone().addScaledVector(bis.lengthSq() > 1e-6 ? bis.normalize() : sm.nl, 0.2);
    mated.push(matedAt(sm, q));
  }
  const i0 = mated.indexOf(true), i1 = mated.lastIndexOf(true);
  if (i0 < 0) return null;
  // refine each boundary by bisection
  const at = (s) => { const sm = sampleAt(ch, s), bis = sm.nl.clone().add(sm.nr); const q = sm.p.clone().addScaledVector(bis.lengthSq() > 1e-6 ? bis.normalize() : sm.nl, 0.2); return matedAt(sm, q); };
  const edge = (sOut, sIn) => { for (let it = 0; it < 12; it++) { const md = (sOut + sIn) / 2; if (at(md)) sIn = md; else sOut = md; } return sIn; };
  const a = i0 > 0 ? edge((L * (i0 - 1)) / n, (L * i0) / n) : 0;
  const b = i1 < n ? edge((L * (i1 + 1)) / n, (L * i1) / n) : L;
  return [a, L - b];
}

// both edges of one groove seam selected (the two bevel or plate edges either side of the opening): one cap, not two.
// A path is dropped when it runs alongside an earlier one, within the cap width, over most of its length.
function dedupSeams(paths, reach) {
  const out = [];
  const near = (a, b) => {
    const n = Math.max(4, Math.min(40, Math.ceil(b.length / 5))); let hit = 0;
    for (let k = 0; k <= n; k++) {
      const sm = sampleAt(b, Math.min(b.length - 1e-6, (b.length * k) / n)); let d = Infinity;
      for (let i = 0; i < a.segN; i++) {
        const j = (i + 1) % a.n, A = new V(a.pts[3 * i], a.pts[3 * i + 1], a.pts[3 * i + 2]), B = new V(a.pts[3 * j], a.pts[3 * j + 1], a.pts[3 * j + 2]);
        const ab = B.clone().sub(A), u = Math.max(0, Math.min(1, sm.p.clone().sub(A).dot(ab) / (ab.lengthSq() || 1)));
        d = Math.min(d, A.addScaledVector(ab, u).distanceTo(sm.p));
      }
      if (d < reach) hit++;
    }
    return hit >= 0.8 * (n + 1);
  };
  // which way the seam's faces look (a cap on top and a back weld underneath are two welds)
  const lk = (sm) => sm.nl.clone().add(sm.nr).normalize();
  const look = (o, c) => {
    const sc = sampleAt(c, c.length / 2); let best = null, bd = Infinity;
    for (let k = 0; k <= 40; k++) { const so = sampleAt(o, Math.min(o.length - 1e-6, (o.length * k) / 40)), d = so.p.distanceTo(sc.p); if (d < bd) { bd = d; best = so; } }
    return lk(best).dot(lk(sc));
  };
  // a mitre seam: the two loops' faces look ~90 deg apart (outer face + mitre face each); a back weld looks the opposite way
  // two closed loops (mitre / girth seam of a tube): the same seam when both open to the outside of the tube (or both to the
  // inside); the faces' look alone varies round a mitre, more so when one tube sits a little off (high-low)
  const outward = (c) => {
    const cen = new V(); for (let i = 0; i < c.n; i++) cen.add(new V(c.pts[3 * i], c.pts[3 * i + 1], c.pts[3 * i + 2])); cen.divideScalar(c.n);
    let sg = 0; for (let k = 0; k < 8; k++) { const sm = sampleAt(c, (c.length * (k + 0.5)) / 8); sg += Math.sign(lk(sm).dot(sm.p.clone().sub(cen))); }
    return Math.sign(sg);
  };
  // two edges of one opening (square butt / open seam): their faces look toward each other across the gap (a cap and a back
  // weld on the same plate look away from each other)
  const facing = (o, c) => {
    const sc = sampleAt(c, c.length / 2); let best = null, bd = Infinity;
    for (let k = 0; k <= 40; k++) { const so = sampleAt(o, Math.min(o.length - 1e-6, (o.length * k) / 40)), d = so.p.distanceTo(sc.p); if (d < bd) { bd = d; best = so; } }
    if (bd < 1e-3) return false;
    const d = best.p.clone().sub(sc.p).normalize();
    return lk(sc).dot(d) > 0.3 && lk(best).dot(d) < -0.3 && lk(sc).dot(lk(best)) > -0.2;
  };
  const same = (o, c) => (o.closed && c.closed ? (look(o, c) > -0.3 || (outward(o) === outward(c) && outward(o) !== 0)) : look(o, c) > 0.5 || facing(o, c)) && near(o, c) && near(c, o);
  for (const c of paths) if (!out.some((o) => same(o, c))) out.push(c);
  return out;
}

export function buildWeld(weld, chainsIn, ctx = {}) {
  const p = weld.params, type = weld.type;
  const mb = new MeshBuilder();
  const dims = [], errors = [];
  const stats = { count: 0, totalLen: 0, info: '' };
  weld.sides = weld.sides || {};
  weld.autoDepth = weld.autoDepth || {};
  const dimOff = ctx.dimOffset ?? 10;
  const eps = 0.05;
  const closedSolid = !!ctx.closed;

  const legA0 = p.leg1, legB0 = p.equal ? p.leg1 : p.leg2, maxLegAll = Math.max(legA0, legB0, 0.1);
  const sizeRef = type === 'groove' ? p.width : type === 'plug' ? 10 : Math.max(legA0, legB0);
  const ripPeriod = Math.max(1.5, sizeRef * 0.9);
  const ripAmp = p.ripple ? 0.1 : 0;
  const maxStep = p.ripple ? ripPeriod / 6 : 0;
  // how far the mating part may be from the edge (root gap) and still count as welded to it
  const maxD = Math.max(2, type === 'groove' || type === 'plug' ? 0.4 * sizeRef : (GAP_MAX + 0.05) * sizeRef);

  // plug/slot: the edges of one hole may come as several pieces (e.g. a slot = 2 lines + 2 arcs) – join them into the loop
  let paths = type !== 'plug' && weld.link === false ? chainsIn : mergeChains(chainsIn);
  if (type === 'groove' && paths.length > 1) paths = dedupSeams(paths, Math.max(p.width || 10, 4) + 2);

  // tacks round a seam that is a butt in places and a corner in others (tube mitre: flush on two sides, inside / outside corner
  // on the others): each tack gets the joint of its own spot, a small cap on the butt, a fillet tack in the corner (only where
  // the seam counts as a butt overall, which used to make every tack a flat cap)
  if (type === 'tack' && !weld._tackKind && ctx.nearestNormal && paths.some((ch) => { const j = !ch.virtual && !ch.flare && !ch.butt ? jointKind(ch, ctx, maxD) : null; return j && j.butt >= 0.35 && j.butt <= 0.85; })) {
    const rc = buildWeld({ ...weld, _tackKind: 'cap' }, chainsIn, ctx), rf = buildWeld({ ...weld, _tackKind: 'fillet' }, chainsIn, ctx);
    const gs = [rc.geometry, rf.geometry].filter(Boolean);
    if (gs.length) {
      const pos = [], idx = []; for (const g of gs) { const o = pos.length / 3; pos.push(...g.attributes.position.array); for (const k of g.index.array) idx.push(k + o); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); g.computeVertexNormals();
      const st = { ...rf.stats, ...rc.stats, count: rc.stats.count + rf.stats.count, totalLen: rc.stats.totalLen + rf.stats.totalLen, mixedTacks: [rc.stats.count, rf.stats.count] };
      return { geometry: g, stats: st, dims: [...rc.dims, ...rf.dims], errors: [...new Set([...rc.errors, ...rf.errors])].filter((e) => !e.startsWith('Weld too short')) };
    }
  }

  let stitchIdx = 0;
  for (const chain0 of paths) {
    // flare weld (pipe / round bar / bend radius against another face): the curved faces are replaced by chord planes
    // to the toes; Flip puts the bead on the other side of the contact line
    let chain = chain0, fl = null;
    if (chain0.flare && type !== 'plug') {
      chain = { ...chain0, nL: new Float32Array(chain0.nL), nR: new Float32Array(chain0.nR), _rev: null };
      fl = flareNormals(chain, legA0, legB0, !!weld.flip, ctx);
      finalizeChain(chain);
    }
    let legA = fl ? fl.legA : legA0, legB = fl ? fl.legB : legB0; const flip = !!weld.flip && !fl;
    // groove on a bevelled T: fill the bevel (legs = bevel run on the mate, bevel width up the plate) with a crown
    let bev = type === 'groove' && !fl ? bevelPrep(chain, ctx, maxD) : null;
    // bevelled stem modeled sunk into the base (F-03): the root is a body/body crossing line; read it as the stem's root edge
    if (!bev && type === 'groove' && !fl && chain.ix) {
      const ad = finalizeChain({ ...chain, nL: chain.nL.map((v) => -v), nR: chain.nR.map((v) => -v), part: chain.mateFace, mateFace: chain.part, virtual: false, ix: false, ixAdopted: true, mate: undefined });
      const b2 = bevelPrep(ad, ctx, maxD);
      if (b2) { chain = ad; bev = b2; }
    }
    if (bev) {
      legA = bev.w; legB = bev.run; stats.legMax = Math.max(stats.legMax || 0, bev.w); stats.bevel = bev;
      // groove + fillet reinforcement (W-23): the toe on the mate moves out by the reinforcing fillet size
      if (p.reinforce > 0) { legB += p.reinforce; stats.reinforce = p.reinforce; }
    }
    if (fl) stats.legMax = Math.max(stats.legMax || 0, fl.legA, fl.legB);
    if (type === 'plug') { buildPlug(closeSmallGap(chain), p, weld, ctx, mb, dims, errors, stats, dimOff, closedSolid); continue; }

    // tacks on a flush butt / outside-corner seam are normal shop practice: build them as small caps, not as an error
    const jk0 = type === 'tack' && !chain0.flare && !chain.virtual && !chain.butt ? jointKind(chain, ctx, maxD) : null;
    const buttTack = weld._tackKind ? weld._tackKind === 'cap' && !chain.virtual && !chain0.flare : !!(jk0 && jk0.butt >= 0.35);
    const grooveLike = (type === 'groove' && !bev) || buttTack || (!!chain.butt && (type === 'stitch' || type === 'tack'));
    let gW = p.width ?? 2 * maxLegAll; const gH = p.height ?? Math.max(0.8, 0.25 * maxLegAll);
    const skey = (grooveLike ? 'g:' : 'f:') + chain.key;
    let sideAbs = weld.sides[skey];
    if (chain.mate) sideAbs = chain.mate;
    if (!sideAbs) {
      sideAbs = 'L';
      const score = { L: 0, R: 0 };
      let usedB = 0;
      for (const f of [0.1, 0.3, 0.5, 0.7, 0.9]) {
        const sm = sampleAt(chain, chain.length * f);
        if (!grooveLike && ctx.nearestNormal) {
          const bis = sm.nl.clone().add(sm.nr);
          const q = sm.p.clone().addScaledVector(bis.lengthSq() > 1e-6 ? bis.normalize() : sm.nl, 0.2);
          const hit = ctx.nearestNormal(q, partOf(chain, sm.seg), maxD);
          if (hit) { usedB++; score.L += sm.nr.dot(hit.n); score.R += sm.nl.dot(hit.n); }
        }
      }
      if (!usedB && ctx.isInside) {
        for (const f of [0.1, 0.3, 0.5, 0.7, 0.9]) {
          const sm = sampleAt(chain, chain.length * f);
          for (const m of ['L', 'R']) {
            const nM = m === 'L' ? sm.nl : sm.nr, nS = m === 'L' ? sm.nr : sm.nl;
            if (grooveLike) {
              // the cap sits on the face that looks across the root opening / V-prep to the other part (not on the bevel)
              if (type === 'groove' && ctx.castRay && acrossGap(sm.p, nM, nS, ctx, Math.max(1.5 * gW + 5, 60)) !== null) score[m] += 3;
              if (!ctx.isInside(sm.p.clone().addScaledVector(nM, eps))) score[m] += 2;
              if (ctx.isInside(sm.p.clone().addScaledVector(nS, eps))) score[m] += 1;
              score[m] += 0.1 * nM.y;
            } else {
              const c = nM.dot(nS);
              const dS = nM.clone().multiplyScalar(-1).addScaledVector(nS, c).normalize();
              const dM = nS.clone().addScaledVector(nM, -c).normalize();
              const cen = sm.p.clone().addScaledVector(dS.add(dM), 0.3 * Math.max(legA, legB));
              if (ctx.isInside(sm.p.clone().addScaledVector(nM, eps))) score[m] += 1;
              if (!ctx.isInside(cen)) score[m] += 2;
            }
          }
        }
      }
      sideAbs = score.R > score.L ? 'R' : 'L';
      weld.sides[skey] = sideAbs;
    }
    let mating = sideAbs;
    if (weld.reverse) mating = mating === 'L' ? 'R' : 'L';
    if (flip) mating = mating === 'L' ? 'R' : 'L';

    let ch = weld.reverse ? getReversed(chain) : chain;
    // flat-face start/stop: if the edge stops short of the picked flat (bend radius in between) continue it straight
    let refA = null, refB = null;
    const OVR = 3 * maxLegAll;
    if (p.startPlane || p.endPlane) {
      const sA0 = p.startPlane ? solvePlaneExt(ch, p.startPlane) : null;
      const sB0 = p.endPlane && p.lenMode !== 'length' ? solvePlaneExt(ch, p.endPlane) : null;
      // run the bead OVR past the face, then cut it exactly on the face's plane (extrude-to-face); never move bead points
      const e0 = Math.max(0, -Math.min(sA0 ?? 0, sB0 ?? 0)) + (sA0 !== null ? OVR : 0), e1 = Math.max(0, Math.max(sA0 ?? 0, sB0 ?? 0) - ch.length) + (sB0 !== null ? OVR : 0);
      if (e0 > 1e-6 || e1 > 1e-6) ch = extendChain(ch, e0, e1);
      refA = sA0 === null ? null : sA0 + e0; refB = sB0 === null ? null : sB0 + e0;
      if (p.startPlane && refA !== null) refA = Math.max(0, Math.min(ch.length, refA));
      if (p.endPlane && refB !== null) refB = Math.max(0, Math.min(ch.length, refB));
    }
    const L = ch.length;
    if (!p.startPlane) refA = p.startDim ? solveDimS(ch, p.startDim) : p.startRef ? projectToPath(ch, new V(...p.startRef)) : 0;
    if (!(p.endPlane && p.lenMode !== 'length')) refB = p.endDim && p.lenMode !== 'length' ? solveDimS(ch, p.endDim) : p.endRef ? projectToPath(ch, new V(...p.endRef)) : L;
    if (refA === null) { errors.push('The weld start never reaches the flat face you picked – pick another face or remove it'); refA = 0; }
    if (refB === null) { errors.push('The weld end never reaches the flat face you picked – pick another face or remove it'); refB = L; }
    if (!grooveLike && ctx.nearestNormal && !chain.virtual && !ch.closed) {
      // the weld stops where the mating part ends: a stretch at either end with nothing against it is not welded
      const fr = freeEnds(ch, ctx, maxD);
      if (fr && fr[0] + fr[1] < L - 1e-3) {
        if (!p.startPlane && fr[0] > 0.5 && refA < fr[0]) { stats.trimmed = (stats.trimmed || 0) + fr[0] - refA; refA = fr[0]; }
        if (!(p.endPlane && p.lenMode !== 'length') && fr[1] > 0.5 && refB > L - fr[1]) { stats.trimmed = (stats.trimmed || 0) + refB - (L - fr[1]); refB = L - fr[1]; }
      }
    }
    // a sliver at either end (snipe cut a hair short): the weld starts / ends where the real face begins, so stitches and tacks
    // are spaced over the weldable length; slivers in the middle split the weld further down
    let midThin = null;
    if (!grooveLike && type !== 'plug' && !chain.virtual && !chain0.flare && ctx.isInside && !ch.closed) {
      midThin = [];
      // only over the real edge: a run-out to a picked flat face has no face of its own (standing rule: it runs on to the face)
      const rLo = (ch.ext0 || 0) + 0.5, rHi = L - (ch.ext1 || 0) - 0.5;
      for (const [a, b] of thinRanges(ch, ctx, maxLegAll, mating)) {
        if ((ch.ext0 > 0 && a < rLo) || (ch.ext1 > 0 && b > rHi)) continue;
        if (a < 1e-6 && !p.startPlane && refA < b) { refA = b; stats.sliver = (stats.sliver || 0) + 1; }
        else if (b > L - 1e-6 && !(p.endPlane && p.lenMode !== 'length') && refB > a) { refB = a; stats.sliver = (stats.sliver || 0) + 1; }
        else if (a > 1e-6 && b < L - 1e-6) midThin.push([a, b]);
      }
    }
    let { intervals, s0, s1 } = computeIntervals(type, p, L, refA, refB);
    if (p.stagger && !p.angular && (type === 'stitch' || (type === 'groove' && p.stitch)) && !ch.closed && stitchIdx++ % 2 === 1 && intervals.length > 1) {
      // staggered intermittent (AWS: other side offset half a pitch): every second path's stitches sit between the first's
      const half = (intervals[1][0] - intervals[0][0]) / 2;
      intervals = intervals.map(([a, b]) => [a + half, b + half]).filter(([, b]) => b <= s1 + 1e-6);
    }
    if (p.angular && (type === 'stitch' || (type === 'groove' && p.stitch))) {
      // spacing / start given in degrees around a round feature
      const k = lenPerDeg(ch);
      if (!k) { errors.push('Degree spacing needs a round (circular) edge'); continue; }
      const a = Math.min(p.stitchLen || 40, ch.closed ? L : L);
      const cnt = Math.max(1, Math.round(p.angCount || 2));
      const stepDeg = p.angEven !== false ? 360 / cnt : Math.max(p.pitchDeg || 180, 0.01);
      const base = refA + (p.startDeg || 0) * k - (p.angleAt === 'center' ? a / 2 : 0);
      const n = cnt;
      const canWrap = !grooveLike && p.trim && !!ctx.slice && !chain.virtual;
      intervals = [];
      for (let i = 0; i < n; i++) {
        let st = base + i * stepDeg * k;
        if (ch.closed) { st = ((st % L) + L) % L; if (st + a > L + 1e-6 && !canWrap) { intervals.push([st, L]); intervals.push([0, st + a - L]); } else intervals.push([st, st + a]); }
        else if (st >= -1e-6 && st + a <= L + 1e-6) intervals.push([Math.max(0, st), st + a]);
      }
      intervals.sort((x, y) => x[0] - y[0]);
      s0 = ch.closed ? 0 : intervals.length ? intervals[0][0] : 0; s1 = ch.closed ? L : intervals.length ? intervals[intervals.length - 1][1] : 0;
      if (!intervals.length) { errors.push('No weld fits at that angle'); continue; }
    }
    // closed loops (all-round): tacks and stitches go evenly round the loop instead of bunching at the seam
    if (ch.closed && s0 < 1e-6 && s1 > L - 1e-6 && !(p.angular && (type === 'stitch' || (type === 'groove' && p.stitch))) && (type === 'tack' || (type === 'stitch' || (type === 'groove' && p.stitch)) && p.pattern !== 'start')) {
      let a0 = Math.min(type === 'tack' ? p.tackLen : p.stitchLen || 40, L);
      const n = type === 'tack' ? (p.placement === 'mid' || p.placement === 'start' || p.placement === 'end' ? 1 : Math.max(2, Math.round(p.placement === 'spaced' ? p.count || 4 : 4)))
        : Math.max(1, Math.round(L / Math.max(p.pitch || 100, a0 + 1e-3)));
      // small loop (stud, pin, small tube): the asked number of tacks stays, each shortened so they keep apart (60% of the spacing)
      if (type === 'tack' && n > 1 && a0 > 0.6 * L / n) { a0 = 0.6 * L / n; stats.tackShort = a0; }
      const canWrap = !grooveLike && p.trim && !!ctx.slice && !chain.virtual;
      intervals = [];
      for (let i = 0; i < n; i++) {
        const st = (i * L) / n;
        if (st + a0 > L + 1e-6 && !canWrap) { intervals.push([st, L]); intervals.push([0, st + a0 - L]); } else intervals.push([st, st + a0]);
      }
    }
    if (!grooveLike && type !== 'plug' && !chain.virtual && !chain0.flare && ctx.isInside && intervals.length) {
      // a part sitting across the joint (stiffener with a square corner, no snipe; overlapping wall): the weld stops at its faces
      const bl = blockedRanges(ch, ctx, maxLegAll, mating);
      const bu = flip ? [] : buriedRanges(ch, ctx, maxLegAll, maxD); // Flip: the user chose the other face on purpose
      if (bu.length) { stats.buried = (stats.buried || 0) + bu.length; bl.push(...bu); }
      const th = midThin || [];
      if (th.length) { stats.sliver = (stats.sliver || 0) + th.length; bl.push(...th); }
      if (bl.length) {
        const out = [];
        for (const [a, b] of intervals) {
          let cur = [[a, b]];
          for (const [x, y] of bl) cur = cur.flatMap(([u, v]) => (y <= u || x >= v ? [[u, v]] : [[u, x], [y, v]]).filter(([m, n]) => n - m > 0.5));
          out.push(...cur);
        }
        if (out.length !== intervals.length || out.some(([u, v], i) => !intervals[i] || Math.abs(u - intervals[i][0]) + Math.abs(v - intervals[i][1]) > 1e-3)) stats.crossed = (stats.crossed || 0) + bl.length - th.length - bu.length;
        intervals = out;
        if (!intervals.length) {
          const wb = bu.length ? modeledWeldBody(bu.by, ch, ctx, maxLegAll) : null;
          errors.push(wb != null ? `A weld is already modeled here: “${ctx.partName ? ctx.partName(wb) : 'part ' + (wb + 1)}” is a weld bead body covering this edge (weld body from the CAD) – nothing to add; hide or delete that body to weld here instead`
            : bu.length ? 'This edge is buried inside another part (overlapping bodies) – nothing to weld here' : 'Another part sits across this whole joint – nothing to weld here');
          continue;
        }
      }
      if (ctx.castRay && !stats.access) { const ac = torchAccess(ch, ctx, maxLegAll, mating); if (ac) stats.access = ac; }
    }
    if (!intervals.length) { errors.push('Nothing fits between the start and end locations'); continue; }
    const fullLoop0 = ch.closed && s0 < 1e-6 && s1 > L - 1e-6;
    let badFrames = 0;

    if (weld._tackKind && !chain.virtual && !chain0.flare && !chain.butt) intervals = intervals.filter(([a, b]) => {
      const sm = sampleAt(ch, Math.min(ch.length - 1e-6, (a + b) / 2));
      const j = jointAt(sm, partOf(ch, sm.seg), ctx); return (j.butt || j.hl) === (weld._tackKind === 'cap');
    });
    const useSweep = !grooveLike && p.trim && !!ctx.slice && !chain.virtual;
    let info = null;
    if (useSweep) {
      info = [];
      for (let i = 0; i < ch.segN; i++) {
        let f = segFrame(ch, i, mating), nB = null, bPart = partOf(ch, i), alt = null;
        if (ctx.nearestNormal) {
          const mid = f.p0.clone().addScaledVector(f.t, f.len / 2), root = mid.clone();
          const bis = f.nM.clone().add(f.nS);
          const q = mid.addScaledVector(bis.lengthSq() > 1e-6 ? bis.normalize() : f.nS, 0.2);
          let hit = ctx.nearestNormal(q, partOf(ch, i), maxD);
          // nearest is the mate's face looking straight back across a root gap (end face of a plate across an open corner):
          // the bead's leg lies on the mate's face that looks toward the bead, a little further out
          // (kept as an alternative, tried only where the section sweep finds no bead with the nearest face)
          if (hit && hit.pt && hit.n.dot(f.nM) < -0.9 && hit.pt.distanceTo(root) > 0.5) {
            const h2 = ctx.nearestNormal(q.clone().addScaledVector(bis.lengthSq() > 1e-6 ? bis : f.nS, 0.5 * maxLegAll), partOf(ch, i), maxD + 0.5 * maxLegAll);
            if (h2 && h2.part === hit.part && h2.n.dot(f.nM) > -0.9 && h2.n.dot(hit.n) < 0.7) alt = h2;
          }
          if (hit) {
            nB = hit.n; bPart = hit.part;
            const dL = segFrame(ch, i, 'R').nM.dot(nB), dR = segFrame(ch, i, 'L').nM.dot(nB);
            // only a clear answer overrides the side chosen for the whole edge (a mate with a corner radius under the
            // edge gives a tilted normal that both faces point away from about equally)
            if (Math.abs(dL - dR) > 0.35) {
              let m2 = dL > dR ? 'L' : 'R';
              if (flip) m2 = m2 === 'L' ? 'R' : 'L';
              f = segFrame(ch, i, m2);
            }
          }
        }
        info.push({ f, nB, bPart, sPart: partOf(ch, i), dirs: legDirs(f, nB), alt: alt ? { nB: alt.n, bPart: alt.part, dirs: legDirs(f, alt.n) } : null });
      }
    }
    if (info && ch.ext0 > 0 && info.length > 1) info[0] = info[1];
    if (info && ch.ext1 > 0 && info.length > 1) info[info.length - 1] = info[info.length - 2];
    if (!grooveLike && ctx.nearestNormal && !chain.virtual) {
      // a fillet needs a corner to sit in: an outside corner of a plate with no part against it can't carry one
      let free = 0;
      for (let i = 0; i < ch.segN; i++) {
        const f = segFrame(ch, i, 'L'), mid = f.p0.clone().addScaledVector(f.t, f.len / 2);
        const bis = f.nM.clone().add(f.nS);
        const q = mid.addScaledVector(bis.lengthSq() > 1e-6 ? bis.normalize() : f.nS, 0.2);
        const hit = ctx.nearestNormal(q, partOf(ch, i), maxD);
        const dL = new V().crossVectors(new V(ch.nL[3 * i], ch.nL[3 * i + 1], ch.nL[3 * i + 2]), f.t);
        const convex = dL.dot(new V(ch.nR[3 * i], ch.nR[3 * i + 1], ch.nR[3 * i + 2])) < -0.05;
        if (!hit && convex) free += f.len;
      }
      if (free > 0.98 * ch.length) { errors.push('Nothing is welded to this edge – pick an edge where two parts meet (or use ▱ Between 2 faces)'); continue; }
    }
    if (!grooveLike && type !== 'plug' && !chain.virtual && !chain0.flare && ctx.castRay && ctx.nearestNormal) {
      // over-welded thin stock: a fillet leg well over the thinner member's thickness (e.g. 10 mm on 14ga) is only a note
      const lap = {}, t = memberThickness(chain, ctx, maxD, lap);
      if (t && maxLegAll > 1.5 * t + 0.3 && (!stats.thin || maxLegAll / t > stats.thin.leg / stats.thin.t)) stats.thin = { leg: maxLegAll, t };
      // fillet along the edge of a lapped plate: AWS D1.1 max = the plate thickness (under 1/4in), thickness - 1/16in (1/4in and up)
      else if (lap.t && !stats.thin) { const mx = lap.t < 6.3 ? lap.t : lap.t - 1.6; if (maxLegAll > mx + 0.1) stats.thin = { leg: maxLegAll, t: lap.t, lapMax: mx }; }
    }
    if (!chain0.flare && !chain.virtual && (type === 'groove' || type === 'fillet' || type === 'stitch' || type === 'tack') && !chain.butt) {
      // wrong weld type for the joint: a fillet on a flush butt/mitre seam, or a groove cap on a T/fillet joint
      const jk = type === 'tack' ? jk0 : jointKind(chain, ctx, maxD);
      if (jk && !grooveLike && jk.butt >= 0.35 && !weld._tackKind) errors.push('This looks like a butt joint (parts end to end, flush) – a Groove weld fits it; a fillet has no corner to sit in');
      if (jk && type === 'groove' && !bev && jk.butt + jk.hilo < 0.1 && jk.mated > 0.6) errors.push('This looks like a T / fillet joint (one part against the face of the other) – use a Fillet weld; a groove cap does not fit it');
    }
    if (grooveLike && ctx.isInside && (flip || weld.reverse)) {
      // never put a cap on a face that is buried against another part
      let buried = 0;
      for (const fr of [0.25, 0.5, 0.75]) {
        const sm = sampleAt(ch, ch.length * fr);
        const nM = mating === 'L' ? sm.nl : sm.nr;
        if (ctx.isInside(sm.p.clone().addScaledVector(nM, Math.max(0.3, 0.05 * gW)))) buried++;
      }
      if (buried >= 2) { errors.push('That side is against another part – there is no room for a cap there'); continue; }
    }

    // groove cap over a root opening / V-prep: centre it on the opening, not on the clicked edge (one side of the gap)
    let gOff = 0;
    if (type === 'groove' && ctx.castRay && ctx.isInside && !chain.virtual) {
      const gs = [];
      for (const fr of [0.25, 0.5, 0.75]) {
        const sm = sampleAt(ch, ch.length * fr), f = segFrame(ch, sm.seg, mating);
        gs.push(acrossGap(sm.p, f.nM, f.nS, ctx, Math.max(1.5 * gW + 5, 60)) || 0);
      }
      gs.sort((x, y) => x - y);
      const g = gs.length ? gs[gs.length >> 1] : 0;
      if (g > 0.2 && g < Math.max(1.5 * gW, 60)) {
        // an opening as wide as the cap (wide V / bevel seen from its open side): the cap covers it plus 1.5 mm on each toe
        if (g > gW - 3) { gW = g + 3; stats.capWidened = gW; }
        gOff = g / 2; stats.opening = g;
      }
    }
    // the groove fills the opening below the cap (V / bevel / J prep, root opening), not only a cap on top (W-15, W-20)
    let gProf = null;
    if (gOff > 0 && ctx.castRay && ctx.isInside) {
      const sm = sampleAt(ch, ch.length * 0.5), f = segFrame(ch, sm.seg, mating);
      gProf = grooveProfile(sm.p, f, gOff, gW, ctx);
      if (gProf && gProf.depth < 1) gProf = null;
      if (gProf) stats.fillDepth = gProf.depth;
    }
    for (const [a, b] of intervals) {
      const fullLoop = fullLoop0 && a < 1e-6 && b > L - 1e-6;
      if (useSweep) {
        const cutA = !fullLoop && p.startPlane && Math.abs(a - refA) < 1e-6, cutB = !fullLoop && p.endPlane && p.lenMode !== 'length' && Math.abs(b - refB) < 1e-6;
        const from = mb.idx.length;
        const aa = cutA ? Math.max(0, a - OVR) : a, bb = cutB ? Math.min(L, b + OVR) : b;
        // beyond the real edge (straight run-out to a picked flat) the bead is a straight extrusion of the last real section,
        // cut by the metal it runs into (bend radius) - like a CAD weld body extruded to a face and trimmed by the part
        const realLo = ch.ext0 || 0, realHi = L - (ch.ext1 || 0);
        const runLo = !ch.closed && aa < realLo - 1e-6 && b > realLo + 1e-6 ? realLo - aa : 0, runHi = !ch.closed && bb > realHi + 1e-6 && a < realHi - 1e-6 ? bb - realHi : 0; // a stitch wrapping past the seam of a loop is not a run-out
        const { rings, fallbacks, gap } = buildSweep(ch, runLo ? realLo : aa, runHi ? realHi : bb, ctx, { info, legA, legB, maxLeg: Math.max(legA, legB), conv: p.convex ?? 0.15, ripAmp, ripPeriod, maxStep, fullLoop, roundEnds: p.ends === 'round', planes: null });
        if (gap > 0.25) stats.gap = Math.max(stats.gap || 0, gap);
        stats.fallbacks = (stats.fallbacks || 0) + fallbacks; stats.rings = (stats.rings || 0) + rings.length;
        if (rings.length < 2) { errors.push('Weld too short to build'); continue; }
        mb.strip(rings.map((r) => r.ring), fullLoop);
        const endDir = (hi) => { const n = ch.n, P = ch.pts, i = hi ? n - 1 : 0, j = hi ? n - 2 : 1; return new V(P[3 * i] - P[3 * j], P[3 * i + 1] - P[3 * j + 1], P[3 * i + 2] - P[3 * j + 2]).normalize(); };
        const rl = rings[rings.length - 1];
        // close the bead: both ends and both legs, so it is a solid body from every side (also with the parts hidden)
        if (!fullLoop) {
          mb.fan(rings[0].root, rings[0].ring); if (runLo) runOutBlock(mb, rings[0], endDir(false), runLo, ctx, Math.max(legA, legB), true);
          mb.fan(rl.root, rl.ring); if (runHi) runOutBlock(mb, rl, endDir(true), runHi, ctx, Math.max(legA, legB), false);
        }
        {
          const runs = fullLoop ? [...rings, rings[0]] : rings;
          mb.strip(runs.map((r) => [r.ring[0], r.root])); mb.strip(runs.map((r) => [r.root, r.ring[N_SEG]]));
        }
        const clip = (pl, sRef, sOut) => {
          const n = new V(...pl.n), p0 = new V(...pl.p0), side = Math.sign(sampleAt(ch, sOut).p.sub(p0).dot(n) - sampleAt(ch, sRef).p.sub(p0).dot(n));
          if (side) mb.clip(from, n.multiplyScalar(side), p0);
        };
        if (cutA) clip(p.startPlane, a, Math.max(0, a - OVR));
        if (cutB) clip(p.endPlane, b, Math.min(L, b + OVR));
        stats.count++; stats.totalLen += b - a;
        continue;
      }
      const pieces = [];
      for (let i = 0; i < ch.segN; i++) {
        const lo = Math.max(a, ch.cum[i]), hi = Math.min(b, ch.cum[i + 1]);
        if (hi - lo < 1e-6) continue;
        let f = segFrame(ch, i, mating);
        let nB = null;
        if (!grooveLike && ctx.nearestNormal && !fl && !chain.virtual) {
          const mid = f.p0.clone().addScaledVector(f.t, (lo + hi) / 2 - ch.cum[i]);
          const bis = f.nM.clone().add(f.nS);
          const q = mid.addScaledVector(bis.lengthSq() > 1e-6 ? bis.normalize() : f.nS, 0.2);
          const hit = ctx.nearestNormal(q, partOf(ch, i), maxD);
          if (hit) {
            nB = hit.n;
            // decide the weld face of THIS segment from the real mating surface (the edge face that
            // points most along the mating normal carries the bead); Flip swaps to the other face
            const dL = segFrame(ch, i, 'R').nM.dot(nB), dR = segFrame(ch, i, 'L').nM.dot(nB);
            // only a clear answer overrides the side chosen for the whole edge (a mate with a corner radius under the
            // edge gives a tilted normal that both faces point away from about equally)
            if (Math.abs(dL - dR) > 0.35) {
              let m2 = dL > dR ? 'L' : 'R';
              if (flip) m2 = m2 === 'L' ? 'R' : 'L';
              f = segFrame(ch, i, m2);
            }
          }
        }
        const useTrim = p.trim && ctx.sDist && !grooveLike && !fl; // flare legs run along chords inside the round part: no surface check
        const pi_ = partOf(ch, i), tol = Math.max(0.02, (ctx.diag || 100) * 1e-5);
        // a leg on a face that curves away (bend radius above an overlapping tab) may stand off it a little before it stops
        const tolV = Math.max(tol, 0.12 * Math.max(legA, legB));
        // Between 2 faces (virtual line): the second face may be on the same body (closed sheet-metal corner), so its leg
        // is checked against any part, and neither leg wraps over an edge: the bead fills the corner between the two faces
        const chk = !useTrim ? null : chain.virtual
          ? { wrap: null, snap: ctx.snap, sOK: (q) => ctx.sDist(q, pi_) <= tolV, bOK: (q) => Math.min(ctx.sDist(q, pi_), ctx.bDist(q, pi_)) <= tolV }
          : { wrap: ctx.sNormal ? (q) => ctx.sNormal(q, pi_) : null, sOK: (q) => ctx.sDist(q, pi_) <= tol, bOK: nB ? (q) => ctx.bDist(q, pi_) <= tol : null };
        const ringAt = (s) => {
          const P = f.p0.clone().addScaledVector(f.t, s - ch.cum[i]);
          const phase = ((s - a) / ripPeriod) * Math.PI * 2;
          return grooveLike ? grooveRing(P, f, gW, gH, ripAmp, phase, gOff, type === 'groove' ? gProf : null) : filletRing(P, f, nB, legA, legB, fl ? 0.35 * (p.convex ?? 0.15) : (p.convex ?? 0.15), ripAmp, phase, chk);
        };
        const sv = [lo];
        if (maxStep) { const k = Math.ceil((hi - lo) / maxStep); for (let m = 1; m < k; m++) sv.push(lo + ((hi - lo) * m) / k); }
        else if (useTrim) { const k = Math.min(240, Math.max(1, Math.ceil((hi - lo) / (0.6 * Math.max(legA, legB))))); for (let m = 1; m < k; m++) sv.push(lo + ((hi - lo) * m) / k); }
        sv.push(hi);
        const piece = [];
        const size = (r) => (r ? r.ring[0].distanceTo(r.root) + r.ring[r.ring.length - 1].distanceTo(r.root) : 0);
        const refine = (s0, r0, s1, r1, depth) => {
          if (depth > 5 || s1 - s0 < 0.25 || !r0 || !r1 || Math.abs(size(r0) - size(r1)) < 0.03 * maxLegAll) return;
          const sm = (s0 + s1) / 2, rm = ringAt(sm);
          if (!rm) return;
          refine(s0, r0, sm, rm, depth + 1); piece.push(rm); refine(sm, rm, s1, r1, depth + 1);
        };
        let prev = null, prevS = 0;
        for (const s of sv) {
          const r = ringAt(s);
          if (r) { if (useTrim && prev) refine(prevS, prev, s, r, 0); piece.push(r); prev = r; prevS = s; } else badFrames++;
        }
        if (!piece.length) continue;
        const startsAtJoint = lo - ch.cum[i] < 1e-6 && (lo > a + 1e-6 || (fullLoop && i === 0)) && (ch.closed || i > 0);
        const endsAtJoint = ch.cum[i + 1] - hi < 1e-6 && (hi < b - 1e-6 || (fullLoop && i === ch.segN - 1)) && (ch.closed || i < ch.segN - 1);
        pieces.push({ i, piece, f, startsAtJoint, endsAtJoint });
      }
      // miter neighbouring pieces at their joints; if the miter would distort the bead
      // (very different profiles on each side) fall back to two separate, capped runs
      const maxLeg = Math.max(legA, legB, grooveLike ? gW : 0);
      const breakAfter = new Array(pieces.length).fill(false);
      const joins = [];
      const nPc = pieces.length;
      for (let k = 0; k < nPc; k++) {
        const cur = pieces[k];
        if (!cur.endsAtJoint) continue;
        const nxt = pieces[(k + 1) % nPc];
        if (!nxt || nxt.i !== (cur.i + 1) % ch.segN || !nxt.startsAtJoint || (k === nPc - 1 && !fullLoop)) { breakAfter[k] = true; continue; }
        const mn = cur.f.t.clone().add(nxt.f.t).normalize();
        const ra = cloneRing(cur.piece[cur.piece.length - 1]), rb = cloneRing(nxt.piece[0]);
        const da = cutRing(ra, cur.f.p1, cur.f.t, mn), db = cutRing(rb, nxt.f.p0, nxt.f.t, mn);
        // after the cut the two end profiles must coincide; if not, the bead changes character here
        let gap = ra.root.distanceTo(rb.root);
        for (let j = 0; j < ra.ring.length; j++) gap = Math.max(gap, ra.ring[j].distanceTo(rb.ring[j]));
        if (!isFinite(Math.max(da, db)) || Math.max(da, db) > 2.2 * maxLeg) { breakAfter[k] = true; stats.breaks = (stats.breaks || 0) + 1; continue; }
        if (gap > 0.3 * maxLeg) { // different bead profiles meet here: wrap the bead around the corner by pivoting the profile about the corner point
          const A = cur.piece[cur.piece.length - 1], B = nxt.piece[0];
          const J = cur.f.p1;
          const pa = [...A.ring, A.root].map((v) => v.clone().sub(J)), pb = [...B.ring, B.root].map((v) => v.clone().sub(J));
          const K = 10, mid = [];
          for (let u = 1; u < K; u++) {
            const w = u / K;
            const pts = pa.map((va, j) => {
              const vb = pb[j], la = va.length(), lb = vb.length();
              if (la < 1e-6 || lb < 1e-6) return J.clone().addScaledVector(va, 1 - w).addScaledVector(vb, w);
              const na = va.clone().divideScalar(la), nb = vb.clone().divideScalar(lb);
              const dd = Math.max(-1, Math.min(1, na.dot(nb))), om = Math.acos(dd);
              let dir;
              if (om < 1e-4 || Math.abs(Math.PI - om) < 1e-2) dir = na.clone().multiplyScalar(1 - w).addScaledVector(nb, w).normalize();
              else dir = na.clone().multiplyScalar(Math.sin((1 - w) * om) / Math.sin(om)).addScaledVector(nb, Math.sin(w * om) / Math.sin(om));
              return J.clone().addScaledVector(dir, la * (1 - w) + lb * w);
            });
            const ring = pts.slice(0, pts.length - 1), root = pts[pts.length - 1];
            if (ctx.snap) { ring[0].copy(ctx.snap(ring[0])); ring[ring.length - 1].copy(ctx.snap(ring[ring.length - 1])); }
            mid.push({ ring, root });
          }
          cur.piece.push(...mid);
          stats.wraps = (stats.wraps || 0) + 1;
          continue;
        }
        cutRing(cur.piece[cur.piece.length - 1], cur.f.p1, cur.f.t, mn);
        cutRing(nxt.piece[0], nxt.f.p0, nxt.f.t, mn);
      }
      const runs = [[]];
      pieces.forEach((pc, k) => { runs[runs.length - 1].push(...pc.piece); if (breakAfter[k] && k < nPc - 1) runs.push([]); });
      const wrapBroken = fullLoop && breakAfter[nPc - 1];
      const rings = runs.flat();
      if (rings.length < 2) { errors.push(badFrames ? 'Faces are flat/parallel here – try Flip side' : 'Weld too short to build'); continue; }
      // both ends were cut on the same miter plane: close the seam between the two end profiles so the outer surface has no notch
      for (const [ra, rb] of joins) mb.strip([ra.ring, rb.ring]);
      for (const run of runs) {
        if (run.length < 2) continue;
        mb.strip(run.map((r) => r.ring));
        if (fullLoop && runs.length === 1 && !wrapBroken) mb.strip([run[run.length - 1].ring, run[0].ring]);
        else { mb.fan(run[0].root, run[0].ring); mb.fan(run[run.length - 1].root, run[run.length - 1].ring); }
        { // always a closed body (root faces too): a root gap shows the underside
          const rr = fullLoop && runs.length === 1 && !wrapBroken ? [...run, run[0]] : run; // a full loop closes its root faces too
          if (grooveLike) mb.strip(rr.map((r) => [r.ring[r.ring.length - 1], r.root, r.ring[0]]));
          else { mb.strip(rr.map((r) => [r.ring[0], r.root])); mb.strip(rr.map((r) => [r.root, r.ring[r.ring.length - 1]])); }
        }
      }
      stats.count++; stats.totalLen += b - a;
    }
    if (badFrames) errors.push('Some stretches have flat/parallel faces – try Flip side');

    // dimensions (drawn along the path, offset outward, so they follow corners)
    const outAt = (s) => {
      const sm = sampleAt(ch, s);
      const o = sm.nl.clone().add(sm.nr);
      if (o.lengthSq() < 1e-6) o.copy(sm.nl);
      return { p: sm.p, off: o.normalize().multiplyScalar(dimOff) };
    };
    const addDim = (kind, sa, sb, value, pa, pb) => {
      const lo = Math.min(sa, sb), hi = Math.max(sa, sb);
      const ss = [lo];
      for (let i = 1; i < ch.cum.length; i++) if (ch.cum[i] > lo + 1e-6 && ch.cum[i] < hi - 1e-6) ss.push(ch.cum[i]);
      ss.push(hi);
      const o = ss.map(outAt);
      const poly = o.map((x) => x.p.clone().add(x.off).toArray());
      dims.push({ kind, chain: chain.key, a: (pa || o[0].p).toArray(), b: (pb || o[o.length - 1].p).toArray(), poly, value: Math.abs(value) });
    };
    const refPtA = p.startRef ? new V(...p.startRef) : null, refPtB = p.endRef ? new V(...p.endRef) : null;
    const locate = (dim, s) => { const pt = sampleAt(ch, s).p; dims.push({ kind: 'locate', chain: chain.key, a: [...dim.ref], b: pt.toArray(), value: pt.distanceTo(new V(...dim.ref)) }); };
    if (p.startDim) locate(p.startDim, s0);
    else if (Math.abs(s0 - refA) > 1e-6) addDim('start', refA, s0, s0 - refA, refPtA, null);
    if (p.endDim && p.lenMode !== 'length') { if (!fullLoop0) locate(p.endDim, s1); }
    else if (Math.abs(refB - s1) > 1e-6 && !fullLoop0 && p.lenMode !== 'length') addDim('end', s1, refB, refB - s1, null, refPtB);
    if ((type === 'fillet' || type === 'groove') && !(type === 'groove' && p.stitch)) { if (!fullLoop0) addDim('length', s0, s1, s1 - s0); }
    else {
      addDim(type === 'tack' ? 'tack' : 'stitch', intervals[0][0], intervals[0][1], intervals[0][1] - intervals[0][0]);
      if (intervals.length > 1) {
        addDim('pitch', intervals[0][0], intervals[1][0], intervals[1][0] - intervals[0][0]);
        if (p.angular && (type === 'stitch' || type === 'groove')) { const cnt = Math.max(1, Math.round(p.angCount || 2)); dims[dims.length - 1].deg = p.angEven !== false ? 360 / cnt : p.pitchDeg; }
      }
    }
  }
  // AWS D1.1 (W-13): a root gap over 1/16in increases the fillet leg by the gap; option "Add the root gap to the leg"
  if (p.gapAdd && !weld._gapPass && (type === 'fillet' || type === 'stitch' || type === 'tack') && stats.gap > 1.59 && mb.pos.length) {
    const g = Math.round(stats.gap * 10) / 10, q = { ...p, leg1: p.leg1 + g, leg2: (p.equal ? p.leg1 : p.leg2) + g };
    const r = buildWeld({ ...weld, _gapPass: true, params: q }, chainsIn, ctx);
    if (r.geometry) { r.stats.gapAdded = g; r.stats.legUsed = Math.max(q.leg1, q.leg2); return r; }
  }
  const geometry = mb.pos.length ? mb.geometry() : null;
  return { geometry, stats, dims, errors };
}

// a closed loop of points resampled to m points evenly spaced along it
function resampleLoop(pts, m) {
  const n = pts.length, cum = [0];
  for (let i = 1; i <= n; i++) cum.push(cum[i - 1] + pts[i % n].distanceTo(pts[i - 1]));
  const L = cum[n], out = [];
  if (L < 1e-9) return pts.map((q) => q.clone());
  let j = 0;
  for (let k = 0; k < m; k++) {
    const s = (L * k) / m;
    while (j < n - 1 && cum[j + 1] < s) j++;
    const u = (s - cum[j]) / ((cum[j + 1] - cum[j]) || 1);
    out.push(pts[j].clone().lerp(pts[(j + 1) % n], u));
  }
  return out;
}

// a hole loop that is open across a short gap (relief hole at a closed sheet-metal corner: the corner seam breaks its edge)
// is closed with a straight segment, so it can be filled like any hole
export function closeSmallGap(ch) {
  if (ch.closed || ch.n < 3) return ch;
  const n = ch.n, P = ch.pts;
  const gap = Math.hypot(P[0] - P[3 * n - 3], P[1] - P[3 * n - 2], P[2] - P[3 * n - 1]);
  if (gap > Math.min(6, 0.25 * ch.length)) return ch;
  const segN = n, nL = new Float32Array(3 * segN), nR = new Float32Array(3 * segN);
  nL.set(ch.nL); nR.set(ch.nR);
  for (let k = 0; k < 3; k++) { nL[3 * (segN - 1) + k] = ch.nL[3 * (ch.segN - 1) + k]; nR[3 * (segN - 1) + k] = ch.nR[3 * (ch.segN - 1) + k]; }
  return finalizeChain({ ...ch, closed: true, segN, nL, nR, _rev: null, gapClosed: gap });
}

function buildPlug(chain, p, weld, ctx, mb, dims, errors, stats, dimOff, closedSolid) {
  if (!chain.closed) { errors.push('Plug/slot welds need a closed edge loop (hole or slot edge)'); return; }
  const n = chain.n;
  const c = new V();
  for (let i = 0; i < n; i++) c.add(new V(chain.pts[3 * i], chain.pts[3 * i + 1], chain.pts[3 * i + 2]));
  c.divideScalar(n);
  const meanN = (arr) => {
    const m = new V();
    for (let i = 0; i < chain.segN; i++) m.add(new V(arr[3 * i], arr[3 * i + 1], arr[3 * i + 2]));
    return m.normalize();
  };
  const spread = (arr, m) => {
    let s = 0;
    for (let i = 0; i < chain.segN; i++) s += 1 - (arr[3 * i] * m.x + arr[3 * i + 1] * m.y + arr[3 * i + 2] * m.z);
    return s / chain.segN;
  };
  const mL = meanN(chain.nL), mR = meanN(chain.nR);
  const axis = (spread(chain.nL, mL) <= spread(chain.nR, mR) ? mL : mR).clone();
  if (weld.flip) axis.multiplyScalar(-1);

  const pts = [];
  for (let i = 0; i < n; i++) pts.push(new V(chain.pts[3 * i], chain.pts[3 * i + 1], chain.pts[3 * i + 2]));
  // the loop picked on the hidden side (where the plate lies on its mate): the mate closes the hole there, so the open end
  // is the other way - move to the loop on the open face (plate thickness away) and fill from the mate up to it
  if (ctx.castRay && !weld.flip) {
    const d0 = ctx.isInside(c.clone().addScaledVector(axis, -0.01)) ? null : ctx.castRay(c.clone().addScaledVector(axis, -0.01), axis, 1);
    if (d0 !== null && d0 < 0.3) {
      const r = pts[0].clone().sub(c).normalize();
      const q = pts[0].clone().addScaledVector(r, 0.05).addScaledVector(axis, -0.05);
      const t = ctx.castRay(q, axis.clone().negate(), 200);
      if (t !== null && t > 0.05) {
        const sh = axis.clone().multiplyScalar(-(t + 0.05));
        c.add(sh); for (const q2 of pts) q2.add(sh);
        axis.negate();
      }
    }
  }
  // the loop must be a hole: just inside it (toward the centre, under its face) is air. The outline of a plate (picked via an
  // open notch at its edge, which has no loop of its own) has metal inside
  if (ctx.isInside && pts.every((q) => Math.abs(q.clone().sub(c).dot(axis)) < 0.2)) {
    let metal = 0, tot = 0, other = 0;
    for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 16))) {
      const r = c.clone().sub(pts[i]); r.addScaledVector(axis, -r.dot(axis));
      if (r.lengthSq() < 1e-6) continue;
      const q = pts[i].clone().addScaledVector(r.normalize(), 0.3).addScaledVector(axis, -0.1);
      tot++; if (ctx.isInside(q)) { metal++; if (ctx.insideParts && ctx.insideParts(q).some((pi) => pi >= 0 && pi !== chain.part)) other++; }
    }
    // the hole is filled by another part (a tab through a slot cut too narrow for it): nothing to plug
    if (tot && other > 0.7 * tot) { errors.push('This hole is filled by another part (tab or pin through it) – weld that part to this one with a Fillet along where it comes out of the hole'); return; }
    if (tot && metal > 0.7 * tot) { errors.push('This loop is the outside edge of the part, not a hole – a plug/slot weld fills a closed hole; for an open notch, weld its sides with a Fillet'); return; }
  }
  // the part under the hole: a plug fills against the mating part, so check how much of the hole has metal right under the plate
  // (a wrong-hand / mirrored mate puts its own hole there: the holes line up fully or in part)
  if (ctx.castRay && ctx.isInside && !weld.flip && pts.every((q) => Math.abs(q.clone().sub(c).dot(axis)) < 0.2)) {
    const ts = [];
    for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 12))) {
      const r = pts[i].clone().sub(c); r.addScaledVector(axis, -r.dot(axis));
      if (r.lengthSq() < 1e-6) continue;
      const q = pts[i].clone().addScaledVector(r.normalize(), 0.3).addScaledVector(axis, -0.05);
      if (!ctx.isInside(q)) continue;
      const t = ctx.castRay(q, axis.clone().negate(), 200);
      if (t !== null && t > 0.05 && t < 100) ts.push(t + 0.05);
    }
    ts.sort((a, b) => a - b);
    const tP = ts.length ? ts[ts.length >> 1] : null;
    if (tP) {
      let open = 0, tot = 0;
      for (const f of [0, 0.3, 0.55, 0.8]) for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 12))) {
        const q = c.clone().lerp(pts[i], f).addScaledVector(axis, -(tP + 0.15));
        tot++; if (!ctx.isInside(q)) open++;
        if (f === 0) break;
      }
      const fr = tot ? open / tot : 0;
      if (fr > 0.85) { errors.push('Nothing under this hole to plug into: the part below has a hole here too (hole patterns don’t line up – wrong-hand or mirrored part?) or no part lies under it'); return; }
      if (fr > 0.15) stats.plugOpen = Math.max(stats.plugOpen || 0, Math.round(fr * 100));
    }
  }
  let depth = weld.autoDepth[chain.key];
  if (depth === undefined) {
    depth = 6;
    if (ctx.castRay) {
      const e = 0.01;
      const d = ctx.castRay(c.clone().addScaledVector(axis, e), axis.clone().multiplyScalar(-1), 500);
      if (d !== null && d - e > 0.05) depth = d - e;
      else {
        // centre over open air (loop not flat, e.g. a hole running over a bend radius): use the plate thickness
        // measured just outside the loop at a few points (median)
        const th = [];
        for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 12))) {
          const r = pts[i].clone().sub(c); r.addScaledVector(axis, -r.dot(axis)).normalize();
          const q = pts[i].clone().addScaledVector(r, 0.3).addScaledVector(axis, 0.05);
          if (ctx.isInside && ctx.isInside(q)) continue;
          const t = ctx.castRay(q, axis.clone().negate(), 200);
          if (t !== null && t < 5) {
            const t2 = ctx.castRay(q.clone().addScaledVector(axis, -(t + 0.02)), axis.clone().negate(), 200);
            if (t2 !== null && t2 > 0.05) th.push(t2 + 0.02);
          }
        }
        th.sort((a, b) => a - b);
        if (th.length) depth = th[th.length >> 1];
      }
    }
    weld.autoDepth[chain.key] = depth;
  }
  const recess = depth * (1 - Math.min(100, p.fill) / 100);
  const base = c.clone().addScaledVector(axis, -recess);
  // fill surface: the loop resampled evenly (a hole edge comes in uneven pieces, plus a long straight piece where a gap was
  // closed), then a smooth dome - toes on the loop, a low crown in the middle (parabolic profile, no point at the top), and
  // the dips of a loop that is not flat (hole over a bend / corner seam) eased out toward the middle
  const rel = resampleLoop(pts, Math.min(160, Math.max(48, Math.round(chain.length / 0.6)))).map((q) => q.sub(c));
  // a flat loop: the fill's sides follow the hole wall at each height (countersunk / counterbored hole: the 50 % fill of a
  // countersink is narrower than its top edge, the part below the countersink is the plain hole)
  const flatLoop = rel.every((r) => Math.abs(r.dot(axis)) < 0.2);
  const inPl = rel.map((r) => r.clone().addScaledVector(axis, -r.dot(axis)));
  const wallAt = (h) => inPl.map((r) => {
    const o = c.clone().addScaledVector(axis, h), L0 = r.length();
    if (!flatLoop || !ctx.castRay || L0 < 1e-6 || (ctx.isInside && ctx.isInside(o))) return o.add(r);
    const u = r.clone().divideScalar(L0), d = ctx.castRay(o, u, L0 + 0.5);
    return o.addScaledVector(u, d !== null && d > 0.05 ? Math.min(L0, d) : L0);
  });
  if (p.crown > 0 && recess < 1e-6) {
    const M = rel.length, W = Math.max(2, Math.round(M / 10)), smooth = rel.map((_, i) => {
      const a = new V();
      for (let k = -W; k <= W; k++) a.add(rel[(i + k + M) % M]);
      return a.divideScalar(2 * W + 1);
    });
    // in-plane: rings shrinking toward the centre; height across the hole: a smooth (harmonic) surface spanning the loop's
    // own heights, so a loop bent over a bend gives a bent fill, not a cone to the centre; then the crown on top
    const K = 14, hOf = (t) => p.crown * (1 - t * t), ax = (v) => v.dot(axis);
    const flat = [], hgt = [];
    for (let k = 0; k < K; k++) {
      const t = 1 - k / K, w = Math.min(1, 3 * (1 - t));
      flat.push(rel.map((r, i) => { const q = r.clone().lerp(smooth[i], w); return q.addScaledVector(axis, -ax(q)).multiplyScalar(t); }));
      hgt.push(rel.map((r) => ax(r) * t));
    }
    let hc = rel.reduce((a, r) => a + ax(r), 0) / M;
    for (let it = 0; it < 300; it++) {
      for (let k = 1; k < K; k++) {
        const out = hgt[k - 1], inn = k + 1 < K ? hgt[k + 1] : null, row = hgt[k];
        for (let i = 0; i < M; i++) row[i] = 0.25 * (out[i] + (inn ? inn[i] : hc) + row[(i + 1) % M] + row[(i + M - 1) % M]);
      }
      hc = hgt[K - 1].reduce((a, v) => a + v, 0) / M;
    }
    const rings = flat.map((row, k) => row.map((q, i) => c.clone().add(q).addScaledVector(axis, (k ? hgt[k][i] : ax(rel[i])) + hOf(1 - k / K))));
    for (const r of rings) r.push(r[0].clone());
    mb.strip(rings);
    mb.fan(c.clone().addScaledVector(axis, hc + hOf(0)), rings[K - 1].slice().reverse()); // same winding as the strip
  } else {
    const ring = recess > 1e-6 ? wallAt(-recess) : rel.map((r) => base.clone().add(r));
    ring.push(ring[0].clone());
    mb.fan(base, ring);
  }
  if (closedSolid) {
    // side wall from the bottom up to the fill surface's edge, following the hole at each height
    const NL = flatLoop ? 8 : 1, top = recess > 1e-6 ? wallAt(-recess) : rel.map((r) => base.clone().add(r)), walls = [];
    for (let k = 0; k < NL; k++) walls.push(flatLoop ? wallAt(-depth + 0.02 + ((depth - recess - 0.02) * k) / NL) : rel.map((r) => c.clone().addScaledVector(axis, -depth).add(r)));
    walls.push(top);
    for (const w of walls) w.push(w[0].clone());
    mb.strip(walls);
    mb.fan(c.clone().addScaledVector(axis, -depth + (flatLoop ? 0.02 : 0)), walls[0]);
  }
  let far = 0, fi = 0;
  for (let i = 0; i < n; i++) { const d = pts[i].distanceTo(pts[0]); if (d > far) { far = d; fi = i; } }
  const radii = rel.map((r) => r.length());
  const mean = radii.reduce((a, b) => a + b, 0) / n;
  const dev = Math.max(...radii.map((r) => Math.abs(r - mean))) / (mean || 1);
  const circular = dev < 0.05;
  const o = axis.clone().multiplyScalar(dimOff);
  dims.push({ kind: circular ? 'dia' : 'slot', chain: chain.key, a: pts[0].toArray(), b: pts[fi].toArray(), poly: [pts[0].clone().add(o).toArray(), pts[fi].clone().add(o).toArray()], value: circular ? mean * 2 : far });
  stats.count++; stats.totalLen += chain.length;
  stats.info = circular ? 'Ø' + (mean * 2).toFixed(1) : 'slot';
  stats.depth = depth;
}


/* ------------------------------------------------------------------ *
 *  Split chains where another part's edge ends on them (T-junctions),
 *  so welds can start/stop exactly at those vertices.
 *  chainsPerPart: Chain[][]  ->  same shape, with chains split (open chains only)
 * ------------------------------------------------------------------ */

// edges of different parts that cross or touch each other (not only at chain ends) are also split points,
// so a weld can be selected up to the point where another edge runs into it
function addCrossingNodes(chainsPerPart, nodes, tol) {
  const segs = [];
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  chainsPerPart.forEach((list, pi) => list.forEach((c) => {
    for (let i = 0; i < c.segN; i++) {
      const j = (i + 1) % c.n;
      const a = [c.pts[3 * i], c.pts[3 * i + 1], c.pts[3 * i + 2]], b = [c.pts[3 * j], c.pts[3 * j + 1], c.pts[3 * j + 2]];
      segs.push({ pi, a, b });
      for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], a[k], b[k]); hi[k] = Math.max(hi[k], a[k], b[k]); }
    }
  }));
  if (segs.length < 2) return;
  const cell = Math.max(2, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 40);
  const grid = new Map();
  segs.forEach((sg, id) => {
    const r = [0, 1, 2].map((k) => [Math.floor((Math.min(sg.a[k], sg.b[k]) - tol) / cell), Math.floor((Math.max(sg.a[k], sg.b[k]) + tol) / cell)]);
    if ((r[0][1] - r[0][0] + 1) * (r[1][1] - r[1][0] + 1) * (r[2][1] - r[2][0] + 1) > 2000) return;
    for (let x = r[0][0]; x <= r[0][1]; x++) for (let y = r[1][0]; y <= r[1][1]; y++) for (let z = r[2][0]; z <= r[2][1]; z++) {
      const k = x + ',' + y + ',' + z; (grid.get(k) || grid.set(k, []).get(k)).push(id);
    }
  });
  const seen = new Set();
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  for (const ids of grid.values()) {
    for (let x = 0; x < ids.length; x++) for (let y = x + 1; y < ids.length; y++) {
      const i = ids[x], j = ids[y];
      const A = segs[i], B = segs[j];
      if (A.pi === B.pi) continue;
      const key = i < j ? i + '_' + j : j + '_' + i;
      if (seen.has(key)) continue; seen.add(key);
      const d1 = sub(A.b, A.a), d2 = sub(B.b, B.a), r = sub(A.a, B.a);
      const a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r), c = dot(d1, r), b = dot(d1, d2);
      const den = a * e - b * b;
      if (a < 1e-12 || e < 1e-12 || den < 1e-9 * a * e) continue; // parallel
      let sT = Math.max(0, Math.min(1, (b * f - c * e) / den));
      let tT = (b * sT + f) / e;
      if (tT < 0) { tT = 0; sT = Math.max(0, Math.min(1, -c / a)); } else if (tT > 1) { tT = 1; sT = Math.max(0, Math.min(1, (b - c) / a)); }
      const PA = [A.a[0] + d1[0] * sT, A.a[1] + d1[1] * sT, A.a[2] + d1[2] * sT], PB = [B.a[0] + d2[0] * tT, B.a[1] + d2[1] * tT, B.a[2] + d2[2] * tT];
      if (Math.hypot(PA[0] - PB[0], PA[1] - PB[1], PA[2] - PB[2]) > tol) continue;
      nodes.push({ pi: B.pi, p: PA }, { pi: A.pi, p: PB });
    }
  }
}

export function splitAtForeignNodes(chainsPerPart, tol = 0.05) {
  const nodes = [];
  chainsPerPart.forEach((list, pi) => list.forEach((c) => { if (!c.closed) for (const i of [0, c.n - 1]) nodes.push({ pi, p: [c.pts[3 * i], c.pts[3 * i + 1], c.pts[3 * i + 2]] }); }));
  if (!nodes.length) return chainsPerPart;
  addCrossingNodes(chainsPerPart, nodes, tol);
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const nd of nodes) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], nd.p[k]); hi[k] = Math.max(hi[k], nd.p[k]); }
  const cell = Math.max(2, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 40);
  const grid = new Map();
  const ck = (x, y, z) => x + ',' + y + ',' + z;
  for (const nd of nodes) {
    const k = ck(Math.floor(nd.p[0] / cell), Math.floor(nd.p[1] / cell), Math.floor(nd.p[2] / cell));
    (grid.get(k) || grid.set(k, []).get(k)).push(nd);
  }
  const A = new V(), B = new V(), P = new V(), AB = new V();
  return chainsPerPart.map((list, pi) => {
    const out = [];
    for (const c of list) {
      if (c.closed) { out.push(c); continue; }
      const splits = []; // {i, t, p}
      for (let i = 0; i < c.segN; i++) {
        A.set(c.pts[3 * i], c.pts[3 * i + 1], c.pts[3 * i + 2]); B.set(c.pts[3 * i + 3], c.pts[3 * i + 4], c.pts[3 * i + 5]);
        AB.subVectors(B, A); const l2 = AB.lengthSq(); if (l2 < 1e-12) continue;
        const x0 = Math.floor((Math.min(A.x, B.x) - tol) / cell), x1 = Math.floor((Math.max(A.x, B.x) + tol) / cell);
        const y0 = Math.floor((Math.min(A.y, B.y) - tol) / cell), y1 = Math.floor((Math.max(A.y, B.y) + tol) / cell);
        const z0 = Math.floor((Math.min(A.z, B.z) - tol) / cell), z1 = Math.floor((Math.max(A.z, B.z) + tol) / cell);
        if ((x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > 4000) continue;
        for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
          const g = grid.get(ck(x, y, z)); if (!g) continue;
          for (const nd of g) {
            if (nd.pi === pi) continue;
            P.set(nd.p[0], nd.p[1], nd.p[2]);
            const t = P.clone().sub(A).dot(AB) / l2;
            const len = Math.sqrt(l2);
            if (t * len <= tol || (1 - t) * len <= tol) continue; // at an existing node
            if (P.distanceTo(A.clone().addScaledVector(AB, t)) > tol) continue;
            if (!splits.some((s) => s.i === i && Math.abs(s.t - t) * len < tol)) splits.push({ i, t, p: nd.p });
          }
        }
      }
      if (!splits.length) { out.push(c); continue; }
      splits.sort((a, b) => a.i - b.i || a.t - b.t);
      // a dense run of foreign nodes (etched part marking / text cut 0.2 mm into the mate, knurl, serrations: F-74) is not a set of
      // real joint boundaries: 4+ split points each within 4 mm of the next are dropped, so one click still takes the whole edge
      if (splits.length >= 4) {
        const cum = [0]; for (let i = 0; i < c.segN; i++) cum.push(cum[i] + Math.hypot(c.pts[3 * i + 3] - c.pts[3 * i], c.pts[3 * i + 4] - c.pts[3 * i + 1], c.pts[3 * i + 5] - c.pts[3 * i + 2]));
        const at = (sp) => cum[sp.i] + sp.t * (cum[sp.i + 1] - cum[sp.i]);
        const keep = splits.map(() => true);
        for (let a = 0; a < splits.length;) {
          let b = a; while (b + 1 < splits.length && at(splits[b + 1]) - at(splits[b]) < 4) b++;
          if (b - a + 1 >= 4) for (let k = a; k <= b; k++) keep[k] = false;
          a = b + 1;
        }
        const kept = splits.filter((_, k) => keep[k]);
        if (!kept.length) { out.push(c); continue; }
        splits.length = 0; splits.push(...kept);
      }
      let pts = [c.pts[0], c.pts[1], c.pts[2]], nl = [], nr = [], si = 0;
      const flush = () => {
        if (pts.length >= 6) {
          const n = pts.length / 3;
          out.push(finalizeChain({ pts: Float32Array.from(pts), n, closed: false, segN: n - 1, nL: Float32Array.from(nl), nR: Float32Array.from(nr), part: c.part, nm: c.nm, virtual: c.virtual, mate: c.mate, air: c.air }));
        }
      };
      for (let i = 0; i < c.segN; i++) {
        const nL3 = [c.nL[3 * i], c.nL[3 * i + 1], c.nL[3 * i + 2]], nR3 = [c.nR[3 * i], c.nR[3 * i + 1], c.nR[3 * i + 2]];
        while (si < splits.length && splits[si].i === i) {
          pts.push(...splits[si].p); nl.push(...nL3); nr.push(...nR3);
          flush();
          pts = [...splits[si].p]; nl = []; nr = []; si++;
        }
        pts.push(c.pts[3 * i + 3], c.pts[3 * i + 4], c.pts[3 * i + 5]); nl.push(...nL3); nr.push(...nR3);
      }
      flush();
    }
    return out;
  });
}


// Position along the path where the straight-line distance to dim.ref equals dim.d.
// dim.at is the point the user clicked as "the weld point": the root nearest to it is used.
export function solveDimS(ch, dim) {
  const R = new V(...dim.ref), L = ch.length;
  const sA = projectToPath(ch, new V(...dim.at));
  const n = Math.max(200, Math.min(4000, Math.ceil(L / 0.5))), ds = L / n;
  const f = (s) => sampleAt(ch, s).p.distanceTo(R) - dim.d;
  let best = null, bd = Infinity, ps = 0, pf = f(0);
  for (let k = 1; k <= n; k++) {
    const s = k * ds, fv = f(s);
    if (pf === 0 || pf * fv < 0) {
      let a = ps, b = s, fa = pf;
      for (let it = 0; it < 30; it++) { const m = (a + b) / 2, fm = f(m); if (fa * fm <= 0) b = m; else { a = m; fa = fm; } }
      const r = (a + b) / 2;
      if (Math.abs(r - sA) < bd) { bd = Math.abs(r - sA); best = r; }
    }
    ps = s; pf = fv;
  }
  if (best === null) { let m = Infinity; for (let k = 0; k <= n; k++) { const v = Math.abs(f(k * ds)); if (v < m) { m = v; best = k * ds; } } }
  return best;
}

// Position along the path where it crosses a plane {n, p0, at}. 'at' (the click on the face) picks the crossing
// nearest to where the user pointed; returns null when the path never reaches the plane.
export function solvePlaneS(ch, pl) {
  const N = new V(...pl.n), P0 = new V(...pl.p0), L = ch.length;
  const sA = pl.at ? projectToPath(ch, new V(...pl.at)) : 0;
  const n = Math.max(400, Math.min(6000, Math.ceil(L / 0.25))), ds = L / n;
  const f = (s) => sampleAt(ch, s).p.clone().sub(P0).dot(N);
  const eps = Math.max(1e-6, L * 1e-9);
  let best = null, bd = Infinity, ps = 0, pf = f(0);
  const consider = (r) => { if (Math.abs(r - sA) < bd) { bd = Math.abs(r - sA); best = r; } };
  if (Math.abs(pf) < eps) consider(0);
  for (let k = 1; k <= n; k++) {
    const s = k * ds, fv = f(s);
    if (Math.abs(fv) < eps) consider(s);
    else if (pf * fv < 0) {
      let a = ps, b = s, fa = pf;
      for (let it = 0; it < 40; it++) { const m = (a + b) / 2, fm = f(m); if (fa * fm <= 0) b = m; else { a = m; fa = fm; } }
      consider((a + b) / 2);
    }
    ps = s; pf = fv;
  }
  return best;
}

// Like solvePlaneS, but when the path stops short of the plane (e.g. the edge ends where a sheet-metal bend radius
// starts and the picked flat is on the far side of the bend) the path is continued straight along its end tangent,
// as if the bend radius were not there. Returns s in extended coordinates: s < 0 = before the start, s > L = past the end.
export function solvePlaneExt(ch, pl, maxExt = 300) {
  const s = solvePlaneS(ch, pl);
  if (s !== null || ch.closed) return s;
  const N = new V(...pl.n), P0 = new V(...pl.p0), L = ch.length;
  const at = pl.at ? projectToPath(ch, new V(...pl.at)) : 0;
  let best = null, bd = Infinity;
  for (const end of [0, 1]) {
    const e = sampleAt(ch, end ? L : 0);
    const i = end ? ch.segN - 1 : 0;
    const d = new V(ch.pts[3 * (i + 1)] - ch.pts[3 * i], ch.pts[3 * (i + 1) + 1] - ch.pts[3 * i + 1], ch.pts[3 * (i + 1) + 2] - ch.pts[3 * i + 2]).normalize();
    if (!end) d.negate();
    const dn = d.dot(N);
    if (Math.abs(dn) < 1e-6) continue;
    const x = P0.clone().sub(e.p).dot(N) / dn;           // distance to walk past this end
    if (x < 0 || x > maxExt) continue;
    const sv = end ? L + x : -x;
    const dist = Math.abs((end ? L : 0) - at) + x;
    if (dist < bd) { bd = dist; best = sv; }
  }
  return best;
}


// Straight extrusion of a bead section `r` (ring + root) along `dir` for up to `ext`, each column stopping where it enters the metal
// (first ray hit), so the end takes the exact shape of the part surface (e.g. an inner bend radius). Closed: end surface + side walls.
function runOutBlock(mb, r, dir, ext, ctx, maxLeg) {
  const R = r.root, P0 = r.ring, SUB = 3, K = 10;
  const P = [];
  for (let j = 0; j < P0.length - 1; j++) for (let q = 0; q < SUB; q++) P.push(P0[j].clone().lerp(P0[j + 1], q / SUB));
  P.push(P0[P0.length - 1].clone());
  const c = R.clone(); for (const v of P) c.add(v); c.multiplyScalar(1 / (P.length + 1));
  const eps = 0.002 * maxLeg + 0.005;
  const height = (q) => {
    if (!ctx.castRay) return ext;
    const toC = c.clone().sub(q), l = toC.length();
    const o = l > 2 * eps ? q.clone().addScaledVector(toC, eps / l) : q.clone();
    const h = ctx.castRay(o, dir, ext + 1);
    return h === null ? ext : Math.max(0, Math.min(ext, h));
  };
  const Q = [], T = [];
  const tR = height(R);
  for (let j = 0; j < P.length; j++) {
    const qj = [R], tj = [tR];
    for (let k = 1; k <= K; k++) { const q = R.clone().lerp(P[j], k / K); qj.push(q); tj.push(height(q)); }
    Q.push(qj); T.push(tj);
  }
  const E = Q.map((qj, j) => qj.map((q, k) => mb.vert(q.clone().addScaledVector(dir, T[j][k]))));
  const tri = (qa, qb, qc, ia, ib, ic) => {
    const nrm = qb.clone().sub(qa).cross(qc.clone().sub(qa));
    if (nrm.lengthSq() < 1e-16) return;
    if (nrm.dot(dir) >= 0) mb.idx.push(ia, ib, ic); else mb.idx.push(ia, ic, ib);
  };
  // the block is its own closed body on top of the sweep's end cap: top = height field, base = the same grid at 0
  // (the sweep's coarse end ring and this fine grid can't share edges without T-junctions)
  const B0 = Q.map((qj) => qj.map((q) => mb.vert(q)));
  const flat = (ja, ka, jb, kb, jc, kc) => T[ja][ka] < 1e-6 && T[jb][kb] < 1e-6 && T[jc][kc] < 1e-6;
  const cell = (ja, ka, jb, kb, jc, kc) => {
    if (flat(ja, ka, jb, kb, jc, kc)) return;
    const qa = Q[ja][ka], qb = Q[jb][kb], qc = Q[jc][kc];
    tri(qa, qb, qc, E[ja][ka], E[jb][kb], E[jc][kc]);
    const nrm = qb.clone().sub(qa).cross(qc.clone().sub(qa));
    if (nrm.lengthSq() < 1e-16) return;
    if (nrm.dot(dir) >= 0) mb.idx.push(B0[ja][ka], B0[jc][kc], B0[jb][kb]); else mb.idx.push(B0[ja][ka], B0[jb][kb], B0[jc][kc]);
  };
  for (let j = 0; j < P.length - 1; j++) for (let k = 0; k < K; k++) {
    if (k === 0) { cell(j, 0, j + 1, 1, j, 1); continue; } // first ring of cells meets at the root (one apex)
    cell(j, k, j + 1, k, j + 1, k + 1);
    cell(j, k, j + 1, k + 1, j, k + 1);
  }
  // side walls along the section outline: root -> first toe, the ring, last toe -> root
  const loop = [];
  for (let k = 0; k <= K; k++) loop.push([0, k]);
  for (let j = 1; j < P.length; j++) loop.push([j, K]);
  for (let k = K - 1; k >= 0; k--) loop.push([P.length - 1, k]);
  for (let i = 0; i + 1 < loop.length; i++) {
    const [ja, ka] = loop[i], [jb, kb] = loop[i + 1];
    const A = Q[ja][ka], B = Q[jb][kb], tA = T[ja][ka], tB = T[jb][kb];
    if (tA < 1e-6 && tB < 1e-6) continue;
    const a0 = mb.vert(A), b0 = mb.vert(B), a1 = mb.vert(A.clone().addScaledVector(dir, tA)), b1 = mb.vert(B.clone().addScaledVector(dir, tB));
    const out = B.clone().sub(A).cross(dir).dot(A.clone().add(B).multiplyScalar(0.5).sub(c)) > 0;
    if (out) mb.idx.push(a0, b0, b1, a0, b1, a1); else mb.idx.push(a0, b1, b0, a0, a1, b1);
  }
}

// Straight continuation of a path by e0 before its start and e1 after its end (same normals / part as the end segment).
export function extendChain(ch, e0, e1) {
  if (ch.closed || (e0 < 1e-9 && e1 < 1e-9)) return ch;
  const n0 = ch.n, add0 = e0 > 1e-9 ? 1 : 0, add1 = e1 > 1e-9 ? 1 : 0, n = n0 + add0 + add1, segN = n - 1;
  const pts = new Float32Array(3 * n), nL = new Float32Array(3 * segN), nR = new Float32Array(3 * segN);
  const segPart = ch.segPart ? new Int32Array(segN) : null;
  const dirAt = (i) => new V(ch.pts[3 * (i + 1)] - ch.pts[3 * i], ch.pts[3 * (i + 1) + 1] - ch.pts[3 * i + 1], ch.pts[3 * (i + 1) + 2] - ch.pts[3 * i + 2]).normalize();
  let o = 0, so = 0;
  if (add0) {
    const d = dirAt(0), q = new V(ch.pts[0], ch.pts[1], ch.pts[2]).addScaledVector(d, -e0);
    pts.set(q.toArray(), 0); o = 1;
    nL.set(ch.nL.subarray(0, 3), 0); nR.set(ch.nR.subarray(0, 3), 0); if (segPart) segPart[0] = ch.segPart[0]; so = 1;
  }
  pts.set(ch.pts, 3 * o); nL.set(ch.nL, 3 * so); nR.set(ch.nR, 3 * so);
  if (segPart) segPart.set(ch.segPart, so);
  if (add1) {
    const i = ch.segN - 1, d = dirAt(i), last = n0 - 1;
    const q = new V(ch.pts[3 * last], ch.pts[3 * last + 1], ch.pts[3 * last + 2]).addScaledVector(d, e1);
    pts.set(q.toArray(), 3 * (o + n0));
    const k = so + ch.segN;
    nL.set(ch.nL.subarray(3 * i, 3 * i + 3), 3 * k); nR.set(ch.nR.subarray(3 * i, 3 * i + 3), 3 * k);
    if (segPart) segPart[k] = ch.segPart[i];
  }
  const r = { ...ch, pts, n, segN, nL, nR, ext0: (ch.ext0 || 0) + (add0 ? e0 : 0), ext1: (ch.ext1 || 0) + (add1 ? e1 : 0) };
  delete r._rev; delete r.cum; delete r.length;
  if (segPart) r.segPart = segPart;
  return finalizeChain(r);
}
