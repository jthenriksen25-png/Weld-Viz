// Weld path between two faces: the line where face A meets face B.
import { Vector3 } from 'three';
import { finalizeChain } from './engine.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mad = (a, s, b) => [a[0] + s * b[0], a[1] + s * b[1], a[2] + s * b[2]];

function triData(tris) { // tris: flat array, 9 per triangle
  const out = []; let nx = 0, ny = 0, nz = 0, cx = 0, cy = 0, cz = 0, area = 0;
  for (let i = 0; i < tris.length; i += 9) {
    const a = [tris[i], tris[i + 1], tris[i + 2]], b = [tris[i + 3], tris[i + 4], tris[i + 5]], c = [tris[i + 6], tris[i + 7], tris[i + 8]];
    const n = cross(sub(b, a), sub(c, a)); const ar = len(n);
    if (ar < 1e-12) continue;
    out.push({ a, b, c, n: [n[0] / ar, n[1] / ar, n[2] / ar] });
    nx += n[0]; ny += n[1]; nz += n[2]; area += ar;
    cx += (a[0] + b[0] + c[0]) / 3 * ar; cy += (a[1] + b[1] + c[1]) / 3 * ar; cz += (a[2] + b[2] + c[2]) / 3 * ar;
  }
  return { tris: out, n: norm([nx, ny, nz]), c: [cx / area, cy / area, cz / area], area: area / 2 };
}

// segment of triangle T2 inside plane of T1, clipped to T1
function triTri(T1, T2, eps) {
  const d = [T2.a, T2.b, T2.c].map((p) => dot(sub(p, T1.a), T1.n));
  if ((d[0] > eps && d[1] > eps && d[2] > eps) || (d[0] < -eps && d[1] < -eps && d[2] < -eps)) return null;
  if (Math.abs(d[0]) <= eps && Math.abs(d[1]) <= eps && Math.abs(d[2]) <= eps) return null;
  const P = [T2.a, T2.b, T2.c], pts = [];
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3;
    if (Math.abs(d[i]) <= eps) pts.push(P[i]);
    if ((d[i] > eps && d[j] < -eps) || (d[i] < -eps && d[j] > eps)) pts.push(mad(P[i], d[i] / (d[i] - d[j]), sub(P[j], P[i])));
  }
  if (pts.length < 2) return null;
  let s0 = pts[0], s1 = pts[pts.length - 1];
  if (len(sub(s0, s1)) < 1e-9) return null;
  // clip to T1 by its three edge half-planes
  const V = [T1.a, T1.b, T1.c];
  for (let i = 0; i < 3; i++) {
    const e = sub(V[(i + 1) % 3], V[i]); const inw = norm(cross(T1.n, e)); // points inside triangle
    const h0 = dot(sub(s0, V[i]), inw) + eps, h1 = dot(sub(s1, V[i]), inw) + eps;
    if (h0 < 0 && h1 < 0) return null;
    if (h0 < 0) s0 = mad(s0, h0 / (h0 - h1), sub(s1, s0));
    else if (h1 < 0) s1 = mad(s1, h1 / (h1 - h0), sub(s0, s1));
  }
  if (len(sub(s0, s1)) < 1e-9) return null;
  return [s0, s1];
}

export function faceFaceChain(trisA, trisB, partA, opts = {}) {
  const A = triData(trisA), B = triData(trisB);
  if (!A.tris.length || !B.tris.length) return { error: 'Empty face' };
  const diag = opts.diag || 100, eps = Math.max(1e-4, diag * 1e-6), gapTol = opts.gapTol ?? Math.max(2, diag * 0.01);
  if (isCurved(A) || isCurved(B)) return flareSeam(A, B, partA, gapTol, opts);
  const nA = A.n, nB = B.n;
  const dir0 = cross(nA, nB);
  if (len(dir0) < 0.02) {
    if (dot(nA, nB) > 0) return buttSeam(A, B, partA, gapTol);
    return { error: 'These faces point opposite ways (stacked). Pick two faces that meet at an angle, or two flat faces side by side.' };
  }
  const dir = norm(dir0);

  // 1. true intersection segments
  let segs = [];
  for (const a of A.tris) for (const b of B.tris) { const s = triTri(a, b, eps); if (s) segs.push(s); }
  let pts = null;
  if (segs.length) {
    // all collinear? (planar faces) -> single span
    const p0 = segs[0][0];
    const collinear = segs.every((s) => s.every((p) => len(cross(sub(p, p0), dir)) < Math.max(eps * 50, 1e-3)));
    if (collinear) {
      let lo = Infinity, hi = -Infinity;
      for (const s of segs) for (const p of s) { const t = dot(sub(p, p0), dir); lo = Math.min(lo, t); hi = Math.max(hi, t); }
      pts = [mad(p0, lo, dir), mad(p0, hi, dir)];
    } else {
      // join segments end to end
      const tol = Math.max(eps * 100, diag * 1e-5);
      const key = (p) => Math.round(p[0] / tol) + ',' + Math.round(p[1] / tol) + ',' + Math.round(p[2] / tol);
      const m = new Map();
      segs.forEach((s, i) => s.forEach((p, e) => { const k = key(p); if (!m.has(k)) m.set(k, []); m.get(k).push([i, e]); }));
      const used = new Set(); let best = null;
      for (let i = 0; i < segs.length; i++) {
        if (used.has(i)) continue;
        used.add(i); let chain = [segs[i][0], segs[i][1]];
        for (const end of [1, 0]) {
          for (;;) {
            const tip = end ? chain[chain.length - 1] : chain[0];
            const nx = (m.get(key(tip)) || []).find(([j]) => !used.has(j));
            if (!nx) break;
            used.add(nx[0]); const o = segs[nx[0]][1 - nx[1]];
            if (end) chain.push(o); else chain.unshift(o);
          }
        }
        let L = 0; for (let k = 1; k < chain.length; k++) L += len(sub(chain[k], chain[k - 1]));
        if (!best || L > best.L) best = { chain, L };
      }
      pts = best.chain;
    }
  }
  // 2. open corner (e.g. relieved corner of a formed tray): the faces touch only over a short stretch (the bend / floor) and
  // stand apart along the rest of the plane/plane line -> the seam is the line where both faces run close to it
  if (pts) {
    const dA = dot(nA, A.c), dB = dot(nB, B.c), k = dot(nA, nB), den = 1 - k * k;
    const c1 = (dA - dB * k) / den, c2 = (dB - dA * k) / den;
    const p0 = [c1 * nA[0] + c2 * nB[0], c1 * nA[1] + c2 * nB[1], c1 * nA[2] + c2 * nB[2]];
    const tolC = 2 * gapTol;
    const near = (D) => { let lo = Infinity, hi = -Infinity; for (const t of D.tris) for (const v of [t.a, t.b, t.c]) { if (len(cross(sub(v, p0), dir)) > tolC) continue; const s = dot(sub(v, p0), dir); lo = Math.min(lo, s); hi = Math.max(hi, s); } return { lo, hi }; };
    const na = near(A), nb = near(B), vlo = Math.max(na.lo, nb.lo), vhi = Math.min(na.hi, nb.hi);
    let tlo = Infinity, thi = -Infinity; for (const p of pts) { const s = dot(sub(p, p0), dir); tlo = Math.min(tlo, s); thi = Math.max(thi, s); }
    if (vhi - vlo > 2 * (thi - tlo) + 2 * gapTol) {
      // keep the open part: the longer stretch of the line outside the touching part
      const up = [Math.max(vlo, thi), vhi], dn = [vlo, Math.min(vhi, tlo)];
      const [lo, hi] = up[1] - up[0] >= dn[1] - dn[0] ? up : dn;
      if (hi - lo > 2 * gapTol) { pts = [mad(p0, lo, dir), mad(p0, hi, dir)]; }
    }
  }
  // 3. fallback: faces nearly meet – use plane/plane line over the shared extent
  if (!pts) {
    // point on both planes
    const dA = dot(nA, A.c), dB = dot(nB, B.c);
    const k = dot(nA, nB), den = 1 - k * k;
    const c1 = (dA - dB * k) / den, c2 = (dB - dA * k) / den;
    const p0 = [c1 * nA[0] + c2 * nB[0], c1 * nA[1] + c2 * nB[1], c1 * nA[2] + c2 * nB[2]];
    const span = (D) => { let lo = Infinity, hi = -Infinity, dist = Infinity; for (const t of D.tris) for (const v of [t.a, t.b, t.c]) { const s = dot(sub(v, p0), dir); lo = Math.min(lo, s); hi = Math.max(hi, s); dist = Math.min(dist, len(cross(sub(v, p0), dir))); } return { lo, hi, dist }; };
    const sa = span(A), sb = span(B);
    // a face with corners next to the line ends where those corners are: its far vertices project past them along a slanted
    // line (trapezoid side of a hopper), and the face's edge stays within the gap tolerance for a while beyond its end
    const nearS = (D, sp) => { let lo = Infinity, hi = -Infinity; for (const t of D.tris) for (const v of [t.a, t.b, t.c]) { if (len(cross(sub(v, p0), dir)) > 2 * gapTol) continue; const s = dot(sub(v, p0), dir); lo = Math.min(lo, s); hi = Math.max(hi, s); } if (hi - lo > 1e-3) { sp.lo = Math.max(sp.lo, lo); sp.hi = Math.min(sp.hi, hi); } };
    nearS(A, sa); nearS(B, sb);
    const lo = Math.max(sa.lo, sb.lo), hi = Math.min(sa.hi, sb.hi);
    if (hi - lo < 1e-3) return { error: 'The faces do not overlap along their meeting line.' };
    // how far each face is from the line, measured to its surface (a big face with vertices only at its far corners still
    // runs right past the line), sampled along it: the seam is the longest stretch where both faces are within the gap
    const NS = 120, okS = [], dS = [], step = (hi - lo) / NS;
    for (let j = 0; j <= NS; j++) {
      const q = mad(p0, lo + step * j, dir), da = faceDist(A, q), db = faceDist(B, q);
      okS.push(da <= gapTol && db <= gapTol); dS.push([da, db]);
    }
    // a gap that opens slowly along the seam (sprung-back corner) is followed on past the tolerance; a step (the face ends or
    // turns away) stops it
    const grow = (j, k) => dS[k][0] <= 3 * gapTol && dS[k][1] <= 3 * gapTol && Math.abs(dS[k][0] - dS[j][0]) <= 0.25 * step + 0.05 && Math.abs(dS[k][1] - dS[j][1]) <= 0.25 * step + 0.05;
    for (let pass = 0; pass < 2; pass++) for (let j0 = 0; j0 <= NS; j0++) {
      const j = pass ? NS - j0 : j0, k = pass ? j - 1 : j + 1;
      if (okS[j] && k >= 0 && k <= NS && !okS[k] && grow(j, k)) okS[k] = true;
    }
    let best = null;
    for (let j = 0; j <= NS;) {
      if (!okS[j]) { j++; continue; }
      let k = j; while (k + 1 <= NS && okS[k + 1]) k++;
      if (!best || k - j > best[1] - best[0]) best = [j, k];
      j = k + 1;
    }
    if (!best) return { error: 'These two faces do not touch (gap > ' + gapTol.toFixed(1) + ' mm).' };
    const s0 = lo + (hi - lo) * Math.max(0, best[0] - 0.5) / NS, s1 = lo + (hi - lo) * Math.min(NS, best[1] + 0.5) / NS;
    if (s1 - s0 < 1e-3) return { error: 'The faces do not overlap along their meeting line.' };
    pts = [mad(p0, s0, dir), mad(p0, s1, dir)];
  }
  pts = orient(pts);
  const n = pts.length, segN = n - 1;
  const flat = new Float32Array(3 * n); pts.forEach((p, i) => { flat[3 * i] = p[0]; flat[3 * i + 1] = p[1]; flat[3 * i + 2] = p[2]; });
  const nL = new Float32Array(3 * segN), nR = new Float32Array(3 * segN);
  for (let i = 0; i < segN; i++) {
    const t = norm(sub(pts[i + 1], pts[i]));
    // S face = A (normal nA); virtual mating face of A's part lies on B's plane, outward normal -nB
    const dA = mad(nB, -dot(nB, nA), nA); const dAt = mad(dA, -dot(dA, t), t); // in-plane of A, ⟂ t, toward +nB
    const leftA = dot(cross(nA, t), dAt) > 0;
    const sv = leftA ? nA : [-nB[0], -nB[1], -nB[2]], rv = leftA ? [-nB[0], -nB[1], -nB[2]] : nA;
    for (let k = 0; k < 3; k++) { nL[3 * i + k] = sv[k]; nR[3 * i + k] = rv[k]; }
  }
  const ch = { pts: flat, n, closed: false, segN, nL, nR, part: partA, virtual: true };
  // the bead side is fixed by the two picked faces (face B's plane is the mate): never guessed from whatever part is
  // nearest, which picks the wrong side when both faces are on one body (closed sheet-metal corner) and another part is close
  ch.mate = dot(nL.subarray(0, 3), nA) > 0.999 ? 'R' : 'L';
  finalizeChain(ch);
  return { chain: ch };
}

// distance from point p to the nearest triangle of face D
function faceDist(D, p) {
  let best = Infinity;
  for (const t of D.tris) {
    const h = dot(sub(p, t.a), t.n); if (Math.abs(h) >= best) continue;
    const f = mad(p, -h, t.n); let inside = true;
    for (const [u, v] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) if (dot(cross(sub(v, u), sub(f, u)), t.n) < 0) { inside = false; break; }
    if (inside) { best = Math.abs(h); continue; }
    for (const [u, v] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) {
      const e = sub(v, u), l2 = dot(e, e) || 1, w = Math.max(0, Math.min(1, dot(sub(p, u), e) / l2));
      best = Math.min(best, len(sub(p, mad(u, w, e))));
    }
  }
  return best;
}

function boundary(D, q) {
  const key = (p) => Math.round(p[0] / q) + ',' + Math.round(p[1] / q) + ',' + Math.round(p[2] / q);
  const m = new Map();
  for (const t of D.tris) for (const [u, v] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) {
    const ku = key(u), kv = key(v), k = ku < kv ? ku + '|' + kv : kv + '|' + ku;
    const e = m.get(k); if (e) e.n++; else m.set(k, { n: 1, u, v });
  }
  return [...m.values()].filter((e) => e.n === 1);
}

// two flat faces side by side (same direction): the weld runs along the seam where their edges face each other
function buttSeam(A, B, partA, gapTol) {
  const q = Math.max(1e-6, gapTol * 1e-3);
  const eA = boundary(A, q), eB = boundary(B, q);
  const n = norm([A.n[0] + B.n[0], A.n[1] + B.n[1], A.n[2] + B.n[2]]);
  let best = null;
  for (const a of eA) {
    const ta = sub(a.v, a.u), la = len(ta); if (la < 1e-6) continue;
    const t = [ta[0] / la, ta[1] / la, ta[2] / la];
    for (const b of eB) {
      const tb = sub(b.v, b.u), lb = len(tb); if (lb < 1e-6) continue;
      if (Math.abs(dot(t, tb) / lb) < 0.9995) continue;
      const dist = (p) => len(cross(sub(p, a.u), t));
      if (dist(b.u) > gapTol || dist(b.v) > gapTol) continue;
      const s1 = dot(sub(b.u, a.u), t), s2 = dot(sub(b.v, a.u), t);
      const lo = Math.max(0, Math.min(s1, s2)), hi = Math.min(la, Math.max(s1, s2));
      if (hi - lo < 1e-3) continue;
      if (!best || hi - lo > best.hi - best.lo) best = { a, b, t, lo, hi };
    }
  }
  if (!best) return { error: 'No seam found: these flat faces have no edges that line up side by side (gap > ' + gapTol.toFixed(1) + ' mm).' };
  const { a, b, t, lo, hi } = best;
  const at = (s) => { // mid-line between the two edges
    const pa = mad(a.u, s, t);
    const w = dot(sub(pa, b.u), norm(sub(b.v, b.u))); // foot on B
    const pb = mad(b.u, w, norm(sub(b.v, b.u)));
    return [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2, (pa[2] + pb[2]) / 2];
  };
  const pts = orient([at(lo), at(hi)]);
  // side face of A (normal pointing from A toward B, virtual)
  const toB = sub(B.c, A.c); const side = norm(mad(toB, -dot(toB, n), n)); const sideV = norm(mad(side, -dot(side, t), t));
  const topLeft = dot(cross(n, t), norm(mad(sub(A.c, pts[0]), -dot(sub(A.c, pts[0]), t), t))) > 0;
  const nL = new Float32Array(3), nR = new Float32Array(3);
  const tv = topLeft ? n : sideV, sv = topLeft ? sideV : n;
  for (let k = 0; k < 3; k++) { nL[k] = tv[k]; nR[k] = sv[k]; }
  const flat = Float32Array.from([...pts[0], ...pts[1]]);
  const ch = { pts: flat, n: 2, closed: false, segN: 1, nL, nR, part: partA, virtual: true, butt: true, mate: topLeft ? 'L' : 'R' };
  finalizeChain(ch);
  return { chain: ch };
}

// same path direction regardless of which face was clicked first
function orient(pts) {
  const d = sub(pts[pts.length - 1], pts[0]); const k = [0, 1, 2].sort((a, b) => Math.abs(d[b]) - Math.abs(d[a]))[0];
  return d[k] < 0 ? pts.slice().reverse() : pts;
}

/* ---------------- flare welds: a curved face (pipe, round bar, bend radius) against a flat or curved face ----------------
   The seam is the line where the two surfaces touch (closest approach). The chain stores, per segment, the contact
   normal of face A, the axis and both radii; buildWeld turns that into a flare-bevel / flare-V fillet for the chosen side. */
const isCurved = (D) => D.tris.some((t) => dot(t.n, D.n) < 0.995);
function axisOf(D) { // direction the face normals don't vary along (smallest eigenvector of sum n n^T)
  const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const t of D.tris) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) M[i][j] += t.n[i] * t.n[j];
  const tr = M[0][0] + M[1][1] + M[2][2];
  const K = M.map((r, i) => r.map((v, j) => (i === j ? tr : 0) - v));
  let v = norm([0.577, 0.578, 0.5771]);
  for (let it = 0; it < 200; it++) v = norm([dot(K[0], v), dot(K[1], v), dot(K[2], v)]);
  return v;
}
function sliceSegs(D, ax, t) { // cross-section of a face at axial position t: segments with their triangle normal
  const out = [];
  for (const T of D.tris) {
    const P = [T.a, T.b, T.c], d = P.map((p) => dot(p, ax) - t), pts = [];
    for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if ((d[i] <= 0 && d[j] > 0) || (d[i] > 0 && d[j] <= 0)) pts.push(mad(P[i], d[i] / (d[i] - d[j]), sub(P[j], P[i]))); }
    if (pts.length === 2) out.push({ a: pts[0], b: pts[1], n: T.n });
  }
  return out;
}
function segSeg(p1, q1, p2, q2) { // closest points of two segments
  const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2), a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r);
  let s, t;
  if (a < 1e-14 && e < 1e-14) { s = t = 0; }
  else if (a < 1e-14) { s = 0; t = Math.max(0, Math.min(1, f / e)); }
  else { const c = dot(d1, r); if (e < 1e-14) { t = 0; s = Math.max(0, Math.min(1, -c / a)); } else { const b = dot(d1, d2), den = a * e - b * b; s = den > 1e-14 ? Math.max(0, Math.min(1, (b * f - c * e) / den)) : 0; t = (b * s + f) / e; if (t < 0) { t = 0; s = Math.max(0, Math.min(1, -c / a)); } else if (t > 1) { t = 1; s = Math.max(0, Math.min(1, (b - c) / a)); } } }
  const c1 = mad(p1, s, d1), c2 = mad(p2, t, d2);
  return { d: len(sub(c1, c2)), c1, c2 };
}
function circleOf(segs) { // least-squares circle from segment midpoints and normals (m = c + r n): {r, c}
  if (segs.length < 3) return null;
  const m = segs.map((s) => [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2, (s.a[2] + s.b[2]) / 2]);
  const mm = [0, 1, 2].map((k) => m.reduce((acc, p) => acc + p[k], 0) / m.length), nm = [0, 1, 2].map((k) => segs.reduce((acc, s) => acc + s.n[k], 0) / segs.length);
  let num = 0, den = 0;
  segs.forEach((s, i) => { const dn = sub(s.n, nm), dm = sub(m[i], mm); num += dot(dm, dn); den += dot(dn, dn); });
  if (den < 1e-6) return null;
  const r = num / den;
  return { r, c: mad(mm, -r, nm) };
}
// a round face split into several faces by the CAD (a bar's surface as two half-cylinders, common in STEP): extra faces of
// the same part that lie on the picked face's cylinder. Returns the extra triangle lists to add (empty when not round).
export function sameCylinderFaces(tris, others) {
  const D = triData(tris);
  if (D.tris.length < 3 || !isCurved(D)) return [];
  const ax = axisOf(D);
  const k = circleOf(D.tris.map((t) => { const c = [(t.a[0] + t.b[0] + t.c[0]) / 3, (t.a[1] + t.b[1] + t.c[1]) / 3, (t.a[2] + t.b[2] + t.c[2]) / 3]; return { a: c, b: c, n: t.n }; }));
  if (!k || !(Math.abs(k.r) > 1e-3)) return [];
  const r = Math.abs(k.r), tol = Math.max(0.06 * r, 0.2);
  const off = (v) => { const d = sub(v, k.c); return len(mad(d, -dot(d, ax), ax)); };
  return others.filter((o) => { if (o.length < 27) return false; const E = triData(o); if (!isCurved(E)) return false;
    for (let i = 0; i < o.length; i += 3) if (Math.abs(off([o[i], o[i + 1], o[i + 2]]) - r) > tol) return false;
    return Math.abs(dot(axisOf(E), ax)) > 0.98; });
}
// a flat face split by an internal partition / split line into coplanar pieces of one part (F-71, F-41): the pieces that lie in
// the same plane, face the same way and connect to the picked face (share a vertex, in a chain) are taken with it
export function samePlaneFaces(tris, others, tol = 1e-3) {
  const D = triData(tris);
  if (D.tris.length < 1 || isCurved(D)) return [];
  const n = D.tris[0].n, d0 = dot(D.tris[0].a, n);
  if (D.tris.some((t) => dot(t.n, n) < 0.9999)) return [];
  const key = (i, a) => Math.round(a[i] / 1e-3) + ',' + Math.round(a[i + 1] / 1e-3) + ',' + Math.round(a[i + 2] / 1e-3);
  const cand = others.filter((o) => { if (o.length < 9) return false; const E = triData(o); if (E.tris.some((t) => dot(t.n, n) < 0.9999)) return false;
    for (let i = 0; i < o.length; i += 3) if (Math.abs(dot([o[i], o[i + 1], o[i + 2]], n) - d0) > tol) return false; return true; });
  const have = new Set(); for (let i = 0; i < tris.length; i += 3) have.add(key(i, tris));
  const out = []; let grew = true;
  while (grew) { grew = false;
    for (let c = 0; c < cand.length; c++) { const o = cand[c]; if (!o) continue; let hit = false;
      for (let i = 0; i < o.length && !hit; i += 3) if (have.has(key(i, o))) hit = true;
      if (hit) { out.push(o); cand[c] = null; for (let i = 0; i < o.length; i += 3) have.add(key(i, o)); grew = true; } } }
  return out;
}
function flareSeam(A, B, partA, gapTol, opts) {
  const cA = isCurved(A), cB = isCurved(B);
  const ax = axisOf(cA ? A : B);
  if (cA && cB && Math.abs(dot(axisOf(B), ax)) < 0.98) return { error: 'These curved faces are not parallel – pick two faces that lie side by side along their length.' };
  if (!cA && Math.abs(dot(A.n, ax)) > 0.15) return { error: 'The flat face is not along the curved face – pick faces that touch along a line.' };
  if (!cB && Math.abs(dot(B.n, ax)) > 0.15) return { error: 'The flat face is not along the curved face – pick faces that touch along a line.' };
  const spanOf = (D) => { let lo = Infinity, hi = -Infinity; for (const t of D.tris) for (const v of [t.a, t.b, t.c]) { const s = dot(v, ax); lo = Math.min(lo, s); hi = Math.max(hi, s); } return [lo, hi]; };
  const [la, ha] = spanOf(A), [lb, hb] = spanOf(B), lo = Math.max(la, lb), hi = Math.min(ha, hb);
  if (hi - lo < 1e-3) return { error: 'The faces do not overlap along their length.' };
  const N = Math.max(8, Math.min(120, Math.ceil((hi - lo) / 4))), inset = Math.min(1e-3 * (hi - lo), 0.01);
  const sl = [];
  for (let k = 0; k <= N; k++) {
    const t = lo + inset + ((hi - lo - 2 * inset) * k) / N;
    const sa = sliceSegs(A, ax, t), sb = sliceSegs(B, ax, t);
    if (!sa.length || !sb.length) continue;
    // contact from the fitted circles (exact for round surfaces, not thrown off by the facets)
    const kA = cA ? circleOf(sa) : null, kB = cB ? circleOf(sb) : null;
    if ((cA && !(kA && kA.r > 0)) || (cB && !(kB && kB.r > 0))) continue;
    const pl = (D, segs) => { const s0 = segs[0]; return { n: s0.n, p: s0.a }; };
    let nC, C, gap;
    if (kA && kB) { const d = sub(kB.c, kA.c); nC = norm(mad(d, -dot(d, ax), ax)); gap = len(mad(d, -dot(d, ax), ax)) - kA.r - kB.r; C = mad(kA.c, kA.r + gap / 2, nC); }
    else if (kA) { const P = pl(B, sb); nC = P.n.map((v) => -v); const h = dot(sub(kA.c, P.p), P.n); gap = h - kA.r; C = mad(kA.c, -(kA.r + gap / 2), P.n); }
    else { const P = pl(A, sa); nC = P.n; const h = dot(sub(kB.c, P.p), P.n); gap = h - kB.r; C = mad(kB.c, -(kB.r + gap / 2), P.n); }
    // the contact must lie on both faces (a partial cylinder, e.g. a bend, may face away from the other part)
    const onFace = (segs) => segs.some((q) => segSeg(q.a, q.b, C, C).d < Math.max(1, 2 * Math.abs(gap)) + 0.5);
    const gapOk = () => gap <= gapTol && gap >= -0.25 * Math.min(kA ? kA.r : Infinity, kB ? kB.r : Infinity);
    if (!gapOk() || !onFace(sa) || !onFace(sb)) {
      // round bar against a flat face that ends before the tangent line (wire tucked under the edge of a tab): the
      // contact is the face's edge, the nearest point of the flat face to the bar
      if (!!kA === !!kB) continue;
      const k = kA || kB, fs = kA ? sb : sa;
      let best = null; for (const q of fs) { const s = segSeg(q.a, q.b, k.c, k.c); if (!best || s.d < best.d) best = s; }
      if (!best) continue;
      C = best.c1; gap = best.d - k.r;
      if (!gapOk() || !onFace(kA ? sa : sb)) continue;
    }
    sl.push({ t, C, nC, rA: kA ? kA.r : Infinity, rB: kB ? kB.r : Infinity, gap: Math.max(0, gap), kA, kB, sa, sb });
  }
  if (sl.length < 2) return { error: 'These faces do not touch (gap > ' + gapTol.toFixed(1) + ' mm).' };
  // straight seam (cylinder / bend): fit a line along the axis
  const mC = [0, 1, 2].map((k) => sl.reduce((a, s) => a + s.C[k], 0) / sl.length), mt = sl.reduce((a, s) => a + s.t, 0) / sl.length;
  const onLine = (t) => mad(mC, t - mt, ax);
  const straight = sl.every((s) => len(sub(s.C, onLine(s.t))) < 0.5);
  const pts = straight ? [onLine(sl[0].t), onLine(sl[sl.length - 1].t)] : sl.map((s) => s.C);
  const ordered = orient(pts), rev = ordered[0] !== pts[0];
  const mid = sl[sl.length >> 1];
  const rA = Math.min(...sl.map((s) => s.rA)), rB = Math.min(...sl.map((s) => s.rB));
  let nC = norm([0, 1, 2].map((k) => sl.reduce((a, s) => a + s.nC[k], 0)));
  nC = norm(mad(nC, -dot(nC, ax), ax));
  // groove side: the side of the contact where the faces were clicked
  const g = norm(cross(ax, nC));
  const ck = opts.clickA && opts.clickB ? dot(sub([(opts.clickA[0] + opts.clickB[0]) / 2, (opts.clickA[1] + opts.clickB[1]) / 2, (opts.clickA[2] + opts.clickB[2]) / 2], mid.C), g) : 1;
  const gS = ck < 0 ? g.map((v) => -v) : g;
  // how far round each curved face goes from the contact line, on the bead side (+) and the other side (-): a bend
  // radius ends where the flat leg starts
  const ext = (k, segs, up) => { let pl = 0, mi = 0; if (!k) return [Math.PI, Math.PI];
    for (const q of segs) for (const v of [q.a, q.b]) { const d = sub(v, k.c); const a = Math.atan2(dot(d, gS), dot(d, up)); if (a > pl) pl = a; if (-a > mi) mi = -a; }
    return [pl, mi]; };
  const pA = [Math.PI, Math.PI], pB = [Math.PI, Math.PI];
  for (const q of sl) { const ea = ext(q.kA, q.sa, nC), eb = ext(q.kB, q.sb, nC.map((v) => -v)); for (const i of [0, 1]) { pA[i] = Math.min(pA[i], ea[i]); pB[i] = Math.min(pB[i], eb[i]); } }
  // round bar against a flat face: how far the flat face runs past the contact on each side (+g, -g) and where the bar's
  // centre is (along g and nC). A flat face that ends at the contact (tab edge) gets the weld up its edge face instead.
  let edge = null;
  if (cA !== cB) {
    const ep = [], em = [], cx = [], cy = [], med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
    for (const q of sl) {
      const k = q.kA || q.kB, fs = q.kA ? q.sb : q.sa; let p = -Infinity, m = -Infinity;
      for (const s of fs) for (const v of [s.a, s.b]) { const d = dot(sub(v, q.C), gS); p = Math.max(p, d); m = Math.max(m, -d); }
      const d = sub(k.c, q.C); ep.push(p); em.push(m); cx.push(dot(d, gS)); cy.push(dot(d, nC));
    }
    edge = { e: [med(ep), med(em)], cx: med(cx), cy: med(cy) };
  }
  const flare = { nC, g: gS, rA, rB, pA, pB, gap: Math.max(...sl.map((s) => s.gap)), edge };
  const n = ordered.length, segN = n - 1;
  const flat = new Float32Array(3 * n); ordered.forEach((p, i) => { flat[3 * i] = p[0]; flat[3 * i + 1] = p[1]; flat[3 * i + 2] = p[2]; });
  const ch = { pts: flat, n, closed: false, segN, nL: new Float32Array(3 * segN), nR: new Float32Array(3 * segN), part: partA, virtual: true, flare };
  flareNormals(ch, 6, 6, false);
  finalizeChain(ch);
  return { chain: ch };
}
// set the chain's two face normals for a flare bead of size uA x uB (each toe at that distance from the other member's
// tangent plane): a curved face is replaced by its chord plane to the toe. Returns the leg lengths along both faces.
export function flareNormals(ch, uA, uB, flip, ctx) {
  const F = ch.flare, nC = F.nC, g = flip ? F.g.map((v) => -v) : F.g, side = flip ? 1 : 0;
  // toe of a round face in (along g, height from the tangent plane) coordinates: on the circle, or past the end of the
  // arc (bend radius) straight along the flat that follows it
  const toe = (r, u, pmax) => {
    if (!isFinite(r)) return null;
    const ph = Math.acos(Math.max(-1, 1 - Math.min(u, 2 * r) / r));
    if (ph <= pmax || pmax > Math.PI / 2 + 0.3) { const q = Math.min(ph, pmax); return [r * Math.sin(q), r * (1 - Math.cos(q))]; }
    const x = r * Math.sin(pmax), h = r * (1 - Math.cos(pmax)), k = (u - h) / Math.max(0.05, Math.sin(pmax));
    return [x + k * Math.cos(pmax), h + k * Math.sin(pmax)];
  };
  let TA = toe(F.rA, uA, F.pA ? F.pA[side] : Math.PI), TB = toe(F.rB, uB, F.pB ? F.pB[side] : Math.PI);
  if (!TA) TA = [(TB ? TB[0] : uA) + 0.3 * uA, 0];
  if (!TB) TB = [(TA ? TA[0] : uB) + 0.3 * uB, 0];
  // flat face ends at the contact on the bead side (round wire under the edge of a tab): there is no flat face for the
  // leg to lie on, so the bead is a fillet between the tab's edge face (up to its thickness) and the wire
  const E = F.edge, ef = E && E.e ? Math.max(0, E.e[side] ?? Infinity) : Infinity;
  const curvedA = isFinite(F.rA), uF = curvedA ? uB : uA, uC = curvedA ? uA : uB;
  if (E && E.cx != null) {
    // bar not lying tangent on the flat face (tab edge standing on a wire, wire tucked into a corner): the bar's toe is the point
    // of the real circle at leg depth from the flat face's plane (x along g, h away from the flat face toward the bar), on the
    // bead side; the flat face's toe one leg up it
    const r = curvedA ? F.rA : F.rB, cx = flip ? -E.cx : E.cx, hc = curvedA ? -E.cy : E.cy;
    if (Math.abs(cx) > 0.1 * r || Math.abs(hc - r) > 0.1 * r) {
      const h = Math.min(uC, hc + r), x = cx + Math.sqrt(Math.max(0, r * r - (h - hc) * (h - hc)));
      const bar = [x, h], flat = [Math.max(uF, x + 0.3 * uF), 0];
      if (curvedA) { TA = bar; TB = flat; } else { TA = flat; TB = bar; }
    }
  }
  let edgeWall = false;
  if (E && ef < 0.5 * uF) {
    let t = uF;
    if (ctx && ctx.castRay) { // tab thickness: from just inside the tab's edge straight through it
      const m = (ch.n - 1) >> 1, s = curvedA ? 1 : -1;
      const C0 = [0, 1, 2].map((k) => (ch.pts[3 * m + k] + ch.pts[3 * m + 3 + k]) / 2);
      const o = mad(mad(C0, ef - 0.3, g), 0.05 * s, nC), d = nC.map((v) => s * v);
      const h = ctx.castRay(new Vector3(...o), new Vector3(...d), 4 * uF + 50);
      if (h != null && h > 0.05) t = h + 0.05;
    }
    const r = curvedA ? F.rA : F.rB, cx = flip ? -E.cx : E.cx, cyM = curvedA ? -E.cy : E.cy;
    const x = Math.min(ef + uC, cx + r), hC = cyM - Math.sqrt(Math.max(0, r * r - (x - cx) * (x - cx)));
    const wall = [ef, Math.min(uF, t)], bar = [x, hC];
    if (curvedA) { TA = bar; TB = wall; } else { TA = wall; TB = bar; }
    edgeWall = true;
  }
  // chord plane normals (2D: x along g, y along nC; A lies below, B above): A's points toward B, B's toward A
  const lA = Math.hypot(TA[0], TA[1]) || 1, lB = Math.hypot(TB[0], TB[1]) || 1;
  const nA2 = [TA[1] / lA, TA[0] / lA], nB2 = [TB[1] / lB, -TB[0] / lB];
  const nA = norm(mad(mad([0, 0, 0], nA2[0], g), nA2[1], nC)), nB = norm(mad(mad([0, 0, 0], nB2[0], g), nB2[1], nC));
  const legA = lA, legB = lB;
  for (let i = 0; i < ch.segN; i++) {
    const t = norm(sub([ch.pts[3 * i + 3], ch.pts[3 * i + 4], ch.pts[3 * i + 5]], [ch.pts[3 * i], ch.pts[3 * i + 1], ch.pts[3 * i + 2]]));
    const dA = mad(nB, -dot(nB, nA), nA), dAt = mad(dA, -dot(dA, t), t);
    const leftA = dot(cross(nA, t), dAt) > 0;
    const sv = leftA ? nA : nB.map((v) => -v), rv = leftA ? nB.map((v) => -v) : nA;
    for (let k = 0; k < 3; k++) { ch.nL[3 * i + k] = sv[k]; ch.nR[3 * i + k] = rv[k]; }
    ch.mate = leftA ? 'R' : 'L';
  }
  return { legA, legB, edgeWall };
}
