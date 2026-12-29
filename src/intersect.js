// Edge lines where solid bodies run into each other (or one body overlaps itself) with no modelled edge there:
// e.g. a sheet-metal flange folded over its own wall, a gusset sunk into a plate, overlapping bodies in customer CAD.
// The line is where the two surfaces cross. Each line becomes a weld line like "Between 2 faces": the bead sits in the
// corner in front of both surfaces (outside both bodies).
import { finalizeChain } from './engine.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mad = (a, s, b) => [a[0] + s * b[0], a[1] + s * b[1], a[2] + s * b[2]];

// nearest end point of a modelled edge segment of the given parts within r of p, or null
function nearVertex(edgeSegs, pis, p, r) {
  let best = null, bd = r;
  for (const pi of pis) {
    const E = edgeSegs && edgeSegs[pi]; if (!E) continue;
    for (let i = 0; i < E.length; i += 3) {
      const d = Math.hypot(E[i] - p[0], E[i + 1] - p[1], E[i + 2] - p[2]);
      if (d < bd) { bd = d; best = [E[i], E[i + 1], E[i + 2]]; }
    }
  }
  return best;
}

// runs of a polyline between points where it turns straight back (> ~155 deg): the longest one, or null if it never turns back
function unfold(pts, closed) {
  const n = pts.length; if (n < 3) return null;
  const turn = (a, b, c) => dot(norm(sub(b.p, a.p)), norm(sub(c.p, b.p))) < -0.9;
  const rev = [];
  for (let k = closed ? 0 : 1; k < (closed ? n : n - 1); k++) if (turn(pts[(k - 1 + n) % n], pts[k], pts[(k + 1) % n])) rev.push(k);
  if (!rev.length) return null;
  const seq = closed ? [...pts.slice(rev[0]), ...pts.slice(0, rev[0] + 1)] : pts.slice();
  const runs = []; let cur = [seq[0]];
  for (let k = 1; k < seq.length; k++) { cur.push(seq[k]); if (k < seq.length - 1 && turn(seq[k - 1], seq[k], seq[k + 1])) { runs.push(cur); cur = [seq[k]]; } }
  runs.push(cur);
  const rl = (r) => { let L = 0; for (let k = 1; k < r.length; k++) L += len(sub(r[k].p, r[k - 1].p)); return L; };
  let best = runs[0]; for (const r of runs) if (rl(r) > rl(best)) best = r;
  return best.map((x) => ({ ...x }));
}

// segment where triangle T2 crosses triangle T1 (both cut), or null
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
  const V = [T1.a, T1.b, T1.c];
  for (let i = 0; i < 3; i++) {
    const inw = norm(cross(T1.n, sub(V[(i + 1) % 3], V[i])));
    const h0 = dot(sub(s0, V[i]), inw), h1 = dot(sub(s1, V[i]), inw);
    if (h0 < 0 && h1 < 0) return null;
    if (h0 < 0) s0 = mad(s0, h0 / (h0 - h1), sub(s1, s0));
    else if (h1 < 0) s1 = mad(s1, h1 / (h1 - h0), sub(s0, s1));
  }
  return len(sub(s0, s1)) < 1e-6 ? null : [s0, s1];
}

// distance from p to segment ab
function segDist(p, a, b) {
  const ab = sub(b, a), l2 = dot(ab, ab) || 1, u = Math.max(0, Math.min(1, dot(sub(p, a), ab) / l2));
  return len(sub(p, mad(a, u, ab)));
}

/**
 * parts: [{ positions: Float32Array, index: Uint32Array|null }]
 * edgeSegs: per part, Float32Array of existing edge segments (6 per segment)
 * returns per part: chains (part set, virtual + ix flags, nL/nR like a Between-2-faces line)
 */
export function intersectionChains(parts, edgeSegs, opts = {}) {
  const diag = opts.diag || 100, eps = Math.max(1e-5, diag * 1e-7);
  const tolE = Math.max(0.2, diag * 2e-4), minLen = Math.max(1, diag * 2e-3), maxTris = opts.maxTris || 400000;
  const tris = [];
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  parts.forEach((P, pi) => {
    const pos = P.positions, ix = P.index, nT = ix ? ix.length / 3 : pos.length / 9;
    const vk = (i) => Math.round(pos[3 * i] / 1e-4) + ',' + Math.round(pos[3 * i + 1] / 1e-4) + ',' + Math.round(pos[3 * i + 2] / 1e-4);
    for (let t = 0; t < nT; t++) {
      const I = ix ? [ix[3 * t], ix[3 * t + 1], ix[3 * t + 2]] : [3 * t, 3 * t + 1, 3 * t + 2];
      const [a, b, c] = I.map((i) => [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]]);
      const n0 = cross(sub(b, a), sub(c, a));
      if (len(n0) < 1e-12) continue;
      const T = { pi, a, b, c, n: norm(n0), keys: I.map(vk) };
      T.lo = [0, 1, 2].map((k) => Math.min(a[k], b[k], c[k])); T.hi = [0, 1, 2].map((k) => Math.max(a[k], b[k], c[k]));
      for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], T.lo[k]); hi[k] = Math.max(hi[k], T.hi[k]); }
      tris.push(T);
    }
  });
  const out = parts.map(() => []);
  if (tris.length < 2 || tris.length > maxTris) return out;
  // grid of triangles
  const cell = Math.max(1, len(sub(hi, lo)) / 80), grid = new Map();
  const cellsOf = (L, H, pad) => { const r = [0, 1, 2].map((k) => [Math.floor((L[k] - pad - lo[k]) / cell), Math.floor((H[k] + pad - lo[k]) / cell)]); return r; };
  tris.forEach((T, id) => {
    const r = cellsOf(T.lo, T.hi, eps);
    if ((r[0][1] - r[0][0] + 1) * (r[1][1] - r[1][0] + 1) * (r[2][1] - r[2][0] + 1) > 4000) return;
    for (let x = r[0][0]; x <= r[0][1]; x++) for (let y = r[1][0]; y <= r[1][1]; y++) for (let z = r[2][0]; z <= r[2][1]; z++) {
      const k = x + ',' + y + ',' + z; (grid.get(k) || grid.set(k, []).get(k)).push(id);
    }
  });
  // grid of existing edges (to drop crossings that only run along an edge that is already there: parts that just touch)
  const egrid = new Map();
  edgeSegs.forEach((S, pi) => {
    for (let s = 0; s + 5 < S.length; s += 6) {
      const a = [S[s], S[s + 1], S[s + 2]], b = [S[s + 3], S[s + 4], S[s + 5]];
      const r = cellsOf([0, 1, 2].map((k) => Math.min(a[k], b[k])), [0, 1, 2].map((k) => Math.max(a[k], b[k])), tolE);
      if ((r[0][1] - r[0][0] + 1) * (r[1][1] - r[1][0] + 1) * (r[2][1] - r[2][0] + 1) > 4000) continue;
      for (let x = r[0][0]; x <= r[0][1]; x++) for (let y = r[1][0]; y <= r[1][1]; y++) for (let z = r[2][0]; z <= r[2][1]; z++) {
        const k = x + ',' + y + ',' + z; (egrid.get(k) || egrid.set(k, []).get(k)).push([a, b]);
      }
    }
  });
  const onEdge = (p) => {
    const k = [0, 1, 2].map((i) => Math.floor((p[i] - lo[i]) / cell)).join(',');
    for (const [a, b] of egrid.get(k) || []) if (segDist(p, a, b) < tolE) return true;
    return false;
  };
  const segs = [], seen = new Set();
  for (const ids of grid.values()) {
    for (let x = 0; x < ids.length; x++) for (let y = x + 1; y < ids.length; y++) {
      let i = ids[x], j = ids[y];
      const A = tris[i], B = tris[j];
      if (A.pi === B.pi && A.keys.some((k) => B.keys.includes(k))) continue; // neighbours on one body
      if (A.lo[0] > B.hi[0] + eps || B.lo[0] > A.hi[0] + eps || A.lo[1] > B.hi[1] + eps || B.lo[1] > A.hi[1] + eps || A.lo[2] > B.hi[2] + eps || B.lo[2] > A.hi[2] + eps) continue;
      if (Math.abs(dot(A.n, B.n)) > 0.995) continue; // touching / parallel faces: no crossing line
      const key = i < j ? i + '_' + j : j + '_' + i;
      if (seen.has(key)) continue; seen.add(key);
      // A = the lower part index (one consistent side for the whole line)
      const [P, Q] = A.pi <= B.pi ? [A, B] : [B, A];
      const s = triTri(P, Q, eps);
      if (!s) continue;
      const m = mad(s[0], 0.5, sub(s[1], s[0]));
      if (onEdge(m) && onEdge(s[0]) && onEdge(s[1])) continue;
      segs.push({ a: s[0], b: s[1], pa: P.pi, pb: Q.pi, nA: P.n, nB: Q.n });
    }
  }
  // join segments into lines (per pair of bodies)
  const q = Math.max(1e-4, diag * 1e-6) * 50, kp = (p) => Math.round(p[0] / q) + ',' + Math.round(p[1] / q) + ',' + Math.round(p[2] / q);
  const at = new Map();
  segs.forEach((s, i) => { for (const e of [0, 1]) { const k = s.pa + '|' + s.pb + '|' + kp(e ? s.b : s.a); (at.get(k) || at.set(k, []).get(k)).push([i, e]); } });
  const used = new Set();
  for (let i = 0; i < segs.length; i++) {
    if (used.has(i)) continue;
    used.add(i);
    const s0 = segs[i], line = [{ p: s0.a }, { p: s0.b, nA: s0.nA, nB: s0.nB }];
    for (const end of [1, 0]) {
      for (;;) {
        const tip = end ? line[line.length - 1].p : line[0].p;
        const nx = (at.get(s0.pa + '|' + s0.pb + '|' + kp(tip)) || []).find(([j]) => !used.has(j));
        if (!nx) break;
        used.add(nx[0]); const s = segs[nx[0]], o = nx[1] ? s.a : s.b;
        if (end) line.push({ p: o, nA: s.nA, nB: s.nB });
        else { line[0].nA = s.nA; line[0].nB = s.nB; line.unshift({ p: o }); }
      }
    }
    // drop near-duplicate points
    const pts = [line[0]];
    for (let k = 1; k < line.length; k++) if (len(sub(line[k].p, pts[pts.length - 1].p)) > q) pts.push(line[k]); else if (line[k].nA) pts[pts.length - 1].nA = pts[pts.length - 1].nA || line[k].nA;
    let closed0 = pts.length > 3 && len(sub(pts[0].p, pts[pts.length - 1].p)) < q * 2;
    if (closed0) pts.pop();
    // a line that runs out and back over itself (the same crossing found twice, e.g. a tab face leaving a slot that is cut too
    // narrow for it): keep the longest run between turn-backs
    { const u = unfold(pts, closed0); if (u) { pts.splice(0, pts.length, ...u); closed0 = false; } }
    let L = 0; for (let k = 1; k < pts.length; k++) L += len(sub(pts[k].p, pts[k - 1].p));
    if (pts.length < 2 || L < minLen) continue;
    // split where a face of either body changes sharply (round the end of a gusset pushed into a part: each side is its own
    // line, as with modelled edges); smooth changes (along a bend radius) stay in one line
    { let ref = null; for (const p of pts) { if (p.nA) ref = p; else if (ref) { p.nA = ref.nA; p.nB = ref.nB; } } if (!pts[0].nA) { const f = pts.find((p) => p.nA) || s0; pts[0].nA = f.nA; pts[0].nB = f.nB; } }
    const sharp = (u, v) => dot(u.nA, v.nA) < 0.77 || dot(u.nB, v.nB) < 0.77;
    const m0 = pts.length, cut = [];
    for (let k = 1; k < m0 - (closed0 ? 0 : 1); k++) if (sharp(pts[k], pts[(k + 1) % m0])) cut.push(k);
    if (closed0 && sharp(pts[0], pts[1 % m0])) cut.unshift(0);
    const pieces = [];
    if (!cut.length) pieces.push({ pts, closed: closed0 });
    else if (closed0) { for (let c = 0; c < cut.length; c++) { const a0 = cut[c], a1 = c + 1 < cut.length ? cut[c + 1] : cut[0] + m0, pp = []; for (let k = a0; k <= a1; k++) pp.push({ ...pts[k % m0] }); pieces.push({ pts: pp, closed: false }); } }
    else { let a0 = 0; for (const c of [...cut, m0 - 1]) { pieces.push({ pts: pts.slice(a0, c + 1).map((x) => ({ ...x })), closed: false }); a0 = c; } }
    for (const pc of pieces) {
    const pts = pc.pts, closed = pc.closed;
    // an open line ending just short of a modelled edge's corner (the crossing is not found right at the corner): end it on that
    // corner, so it joins the edge into one weld path
    if (!closed && pts.length >= 2) for (const e of [0, 1]) {
      const tip = e ? pts[pts.length - 1] : pts[0], nb = e ? pts[pts.length - 2] : pts[1];
      const v = nearVertex(edgeSegs, [s0.pa, s0.pb], tip.p, Math.max(0.6, tolE * 2));
      if (!v || len(sub(v, tip.p)) < 1e-6) continue;
      // only a corner on the line itself (its continuation), not one of a face below or beside it
      const tt = norm(sub(tip.p, nb.p)), dv = sub(v, tip.p);
      if (len(mad(dv, -dot(dv, tt), tt)) > 0.05) continue;
      const out = dot(sub(v, tip.p), sub(tip.p, nb.p)) > 0;
      if (out) { const np = { ...tip, p: v }; if (e) pts.push(np); else pts.unshift(np); } else tip.p = v;
    }
    let Lp = 0; for (let k = 1; k < pts.length; k++) Lp += len(sub(pts[k].p, pts[k - 1].p));
    if (pts.length < 2 || Lp < minLen) continue;
    const n = pts.length, segN = closed ? n : n - 1;
    const flat = new Float32Array(3 * n), nL = new Float32Array(3 * segN), nR = new Float32Array(3 * segN);
    pts.forEach((p, k) => flat.set(p.p, 3 * k));
    let mate = null;
    for (let k = 0; k < segN; k++) {
      const p0 = pts[k].p, p1 = pts[(k + 1) % n].p, src = pts[(k + 1) % n].nA ? pts[(k + 1) % n] : pts[k].nA ? pts[k] : s0;
      const nA = src.nA, nB = src.nB, t = norm(sub(p1, p0));
      // same convention as a Between-2-faces line: face A carries one leg, face B's plane is the mate
      const dA = mad(nB, -dot(nB, nA), nA), dAt = mad(dA, -dot(dA, t), t);
      const leftA = dot(cross(nA, t), dAt) > 0, mB = [-nB[0], -nB[1], -nB[2]];
      nL.set(leftA ? nA : mB, 3 * k); nR.set(leftA ? mB : nA, 3 * k);
      if (!mate) mate = leftA ? 'R' : 'L';
    }
    const ch = { pts: flat, n, closed, segN, nL, nR, part: s0.pa, mateFace: s0.pb, virtual: true, ix: true, mate };
    finalizeChain(ch);
    out[s0.pa].push(ch);
    }
  }
  return out;
}
