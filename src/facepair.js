// Weld path between two faces: the line where face A meets face B.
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
  // 2. fallback: faces nearly meet – use plane/plane line over the shared extent
  if (!pts) {
    // point on both planes
    const dA = dot(nA, A.c), dB = dot(nB, B.c);
    const k = dot(nA, nB), den = 1 - k * k;
    const c1 = (dA - dB * k) / den, c2 = (dB - dA * k) / den;
    const p0 = [c1 * nA[0] + c2 * nB[0], c1 * nA[1] + c2 * nB[1], c1 * nA[2] + c2 * nB[2]];
    const span = (D) => { let lo = Infinity, hi = -Infinity, dist = Infinity; for (const t of D.tris) for (const v of [t.a, t.b, t.c]) { const s = dot(sub(v, p0), dir); lo = Math.min(lo, s); hi = Math.max(hi, s); dist = Math.min(dist, len(cross(sub(v, p0), dir))); } return { lo, hi, dist }; };
    const sa = span(A), sb = span(B);
    const lo = Math.max(sa.lo, sb.lo), hi = Math.min(sa.hi, sb.hi);
    if (sa.dist > gapTol || sb.dist > gapTol) return { error: 'These two faces do not touch (gap > ' + gapTol.toFixed(1) + ' mm).' };
    if (hi - lo < 1e-3) return { error: 'The faces do not overlap along their meeting line.' };
    pts = [mad(p0, lo, dir), mad(p0, hi, dir)];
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
  finalizeChain(ch);
  return { chain: ch };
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
