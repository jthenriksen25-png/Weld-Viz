// Shared joint finder (V2.6.0).
//
// Every pick method ends up with weld lines (chains). Before this, how a chain was welded depended on how the CAD was split:
// an edge only looked for OTHER parts within reach, and the special cases (one solid, small gap to its own base, fused
// weldment) were caught by separate detectors at load time with tight thresholds. The joint finder looks across the edge at
// EVERY body (other parts and the edge's own body alike), so the joint is found the same way whatever the CAD split.
//
//  - ordinary joint (another part against the edge, within the old reach): the chain goes to the builder unchanged (same
//    result as before);
//  - metal across a gap (own body or another part, up to `reach`): the chain becomes a weld line like Between 2 faces,
//    root moved across the gap onto the face across, open face carries one leg;
//  - inside corner of one body (fused weldment): weld line in the corner;
//  - nothing: a reason, measured, for the error message.
//
// core.rebuildWeld keeps the old method as a fallback: when the joint finder's chain gives no bead, the original chains are
// built the old way. Settings ▸ "Joint finder" off = old method only.
import * as THREE from 'three';
import { finalizeChain } from './engine.js';

const V = THREE.Vector3;
const nrm = (a, i) => new V(a[3 * i], a[3 * i + 1], a[3 * i + 2]);

// first hit along a ray over the given meshes (both sides of every face): { d, n, pi } (n = hit face normal, world)
export function makeCaster(meshes) {
  const rc = new THREE.Raycaster();
  const list = meshes.filter((m) => m.mesh);
  const objs = list.map((m) => m.mesh);
  const cast = (o, dir, far, minD = 0.02) => {
    rc.set(o, dir); rc.near = 0; rc.far = far;
    const h = rc.intersectObjects(objs, false).find((x) => x.face && x.distance > minD);
    if (!h) return null;
    return { d: h.distance, n: h.face.normal.clone().transformDirection(h.object.matrixWorld), pi: list[objs.indexOf(h.object)].pi, p: h.point };
  };
  const withDouble = (fn) => {
    const saved = objs.map((m) => m.material.side);
    objs.forEach((m) => (m.material.side = THREE.DoubleSide));
    try { return fn(); } finally { objs.forEach((m, i) => (m.material.side = saved[i])); }
  };
  return { cast, withDouble };
}

// would the old method find a part against this edge? (same test as buildWeld's "Nothing is welded" check)
export function oldFindsMate(ch, ctx, maxD) {
  if (!ctx.nearestNormal) return true;
  let free = 0;
  for (let i = 0; i < ch.segN; i++) {
    const i1 = (i + 1) % ch.n, P = nrm(ch.pts, i), Q = nrm(ch.pts, i1), len = P.distanceTo(Q);
    if (len < 1e-9) continue;
    const t = Q.clone().sub(P).normalize(), nl = nrm(ch.nL, i), nr = nrm(ch.nR, i);
    const bis = nl.clone().add(nr);
    const q = P.add(Q).multiplyScalar(0.5).addScaledVector(bis.lengthSq() > 1e-6 ? bis.normalize() : nr, 0.2);
    const hit = ctx.nearestNormal(q, ch.part, maxD);
    const convex = new V().crossVectors(nl, t).dot(nr) < -0.05;
    if (!hit && convex) free += len;
  }
  return free <= 0.98 * ch.length;
}

// sample points spread along the chain (segment midpoints)
function samples(ch, k) {
  const out = [];
  k = Math.min(ch.segN, k);
  for (let j = 0; j < k; j++) {
    const i = Math.floor(((j + 0.5) / k) * ch.segN), i1 = (i + 1) % ch.n;
    const P = nrm(ch.pts, i), Q = nrm(ch.pts, i1);
    if (P.distanceToSquared(Q) < 1e-12) continue;
    const t = Q.clone().sub(P).normalize();
    out.push({ i, P: P.add(Q).multiplyScalar(0.5), t, nl: nrm(ch.nL, i), nr: nrm(ch.nR, i) });
  }
  return out;
}

// which face of the edge looks across a gap at metal facing back (any body), within reach: 'L' | 'R' | null
function gapSide(ch, C, reach) {
  const vote = { L: 0, R: 0 }; let ok = 0;
  for (const s of samples(ch, 9)) {
    if (Math.abs(s.nl.dot(s.nr)) > 0.95) continue;
    ok++;
    const d = {};
    for (const [m, n, o] of [['L', s.nl, s.nr], ['R', s.nr, s.nl]]) {
      const h = C.cast(s.P.clone().addScaledVector(n, 0.02).addScaledVector(o, -0.02), n, reach);
      d[m] = h && h.n.dot(n) < -0.5 ? h.d : Infinity;
    }
    if (d.L < d.R) vote.L++; else if (d.R < d.L) vote.R++;
  }
  if (!ok) return null;
  return vote.L >= 0.5 * ok && vote.L > vote.R ? 'L' : vote.R >= 0.5 * ok && vote.R > vote.L ? 'R' : null;
}

// the weld line across the gap: root on the face across (along the open face's plane), longest stretch with metal across
function gapChain(ch, m, C, reach) {
  const B = m === 'L' ? ch.nL : ch.nR, A = m === 'L' ? ch.nR : ch.nL;
  const step = Math.max(0.5, ch.length / 400);
  const smp = [], Q = new V();
  for (let i = 0; i < ch.segN; i++) {
    const i1 = (i + 1) % ch.n, P0 = nrm(ch.pts, i), P1 = nrm(ch.pts, i1), L = P0.distanceTo(P1);
    if (L < 1e-9) continue;
    const k = Math.max(1, Math.ceil(L / step)), last = i === ch.segN - 1;
    for (let j = 0; j <= (last ? k : k - 1); j++) {
      const u = j / k, uc = Math.min(Math.max(u, 0.1 / L), 1 - 0.1 / L);
      smp.push({ p: P0.clone().lerp(P1, u), c: P0.clone().lerp(Q.copy(P1), L > 0.2 ? uc : 0.5), seg: i });
    }
  }
  const mates = new Map(); let gapMax = 0;
  for (const sm of smp) {
    const nb = nrm(B, sm.seg), na = nrm(A, sm.seg);
    const c0 = sm.c.addScaledVector(nb, 0.02).addScaledVector(na, -0.02);
    const h = C.cast(c0, nb, reach);
    if (!h || h.n.dot(nb) > -0.5) continue;
    const d = h.n.clone().negate().addScaledVector(na, h.n.dot(na));
    if (d.lengthSq() < 1e-6) d.copy(nb); d.normalize();
    const h2 = C.cast(c0, d, reach * 1.5), use2 = h2 && h2.n.dot(d) < -0.7;
    const hh = use2 ? h2 : h;
    sm.q = sm.p.clone().addScaledVector(use2 ? d : nb, hh.d + 0.02);
    sm.n = hh.n; sm.pi = hh.pi; gapMax = Math.max(gapMax, hh.d);
    mates.set(hh.pi, (mates.get(hh.pi) || 0) + 1);
  }
  let run = null;
  for (let j = 0; j < smp.length;) {
    if (!smp[j].q) { j++; continue; }
    let k = j; while (k + 1 < smp.length && smp[k + 1].q) k++;
    if (!run || k - j > run[1] - run[0]) run = [j, k];
    j = k + 1;
  }
  if (!run) return null;
  const keep = smp.slice(run[0], run[1] + 1).filter((sm, j, a) => j === 0 || j === a.length - 1 || sm.seg !== a[j + 1].seg || sm.seg !== a[j - 1].seg);
  let runLen = 0; for (let j = 1; j < keep.length; j++) runLen += keep[j].q.distanceTo(keep[j - 1].q);
  if (keep.length < 2 || runLen < Math.max(1, 0.4 * ch.length)) return null;
  const n = keep.length, pts = new Float32Array(3 * n), nA2 = new Float32Array(3 * (n - 1)), nB2 = new Float32Array(3 * (n - 1));
  keep.forEach((sm, j) => pts.set([sm.q.x, sm.q.y, sm.q.z], 3 * j));
  for (let j = 0; j < n - 1; j++) {
    const sg = keep[j].seg, mn = keep[j].n;
    nA2.set([A[3 * sg], A[3 * sg + 1], A[3 * sg + 2]], 3 * j); nB2.set([-mn.x, -mn.y, -mn.z], 3 * j);
  }
  const mate = [...mates.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const out = { pts, n, closed: false, segN: n - 1, part: ch.part, key: ch.key, gapPts: ch.pts, virtual: true, selfGap: true, joint: 'gap', mate: m, matePart: mate, gap: gapMax };
  if (m === 'L') { out.nL = nB2; out.nR = nA2; } else { out.nR = nB2; out.nL = nA2; }
  out.air = [nA2[0] - nB2[0], nA2[1] - nB2[1], nA2[2] - nB2[2]];
  return finalizeChain(out);
}

// inside corner of the edge's own body (weldment fused into one solid)
function concaveChain(ch, isInsideOwn) {
  let ok = 0, cc = 0;
  for (const s of samples(ch, 7)) {
    if (Math.abs(s.nl.dot(s.nr)) > 0.95) continue;
    ok++;
    const d = s.nl.clone().sub(s.nr).normalize();
    if (isInsideOwn(s.P.clone().addScaledVector(d, 0.3)) && isInsideOwn(s.P.clone().addScaledVector(d, -0.3)) &&
        !isInsideOwn(s.P.clone().addScaledVector(s.nl, 0.3).addScaledVector(s.nr, 0.3))) cc++;
  }
  if (!ok || cc < 0.5 * ok) return null;
  const out = { ...ch, nR: Float32Array.from(ch.nR, (x) => -x), _rev: null, virtual: true, concave: true, joint: 'concave', mate: 'R' };
  out.air = [out.nL[0] - out.nR[0], out.nL[1] - out.nR[1], out.nL[2] - out.nR[2]];
  return finalizeChain(out);
}

// why nothing welds to this edge, measured: a short sentence
export function explainFree(ch, C, reach, names) {
  let best = null;
  for (const s of samples(ch, 7)) {
    const bis = s.nl.clone().add(s.nr);
    const dirs = [s.nl, s.nr]; if (bis.lengthSq() > 1e-6) dirs.push(bis.normalize());
    for (const d of dirs) {
      const h = C.cast(s.P.clone().addScaledVector(s.nl, 0.02).addScaledVector(s.nr, 0.02), d, 50);
      if (h && (!best || h.d < best.d)) best = { ...h, back: h.n.dot(d) < -0.5, own: h.pi === ch.part };
    }
  }
  const f = (x) => x.toFixed(1) + ' mm';
  if (!best) return 'no metal straight across either face of this edge within 50 mm (looks like a free plate edge)';
  const who = best.own ? 'the same part' : names(best.pi);
  if (best.d > reach) return `the nearest metal across this edge (${who}) is ${f(best.d)} away – more than the ${f(reach)} gap a weld can bridge`;
  return `metal across this edge (${who}, ${f(best.d)} away) is at an angle to it, not facing back`;
}

// The joint finder for one chain: returns { chain, kind, note } (chain = what to build; the original when the joint is
// ordinary or nothing better is found)
export function findJoint(ch, ctx, env) {
  if (ch.virtual || ch.flare || ch.closed || ch.butt || !ch.length) return { chain: ch, kind: 'given' };
  if (oldFindsMate(ch, ctx, env.maxD)) return { chain: ch, kind: 'mate' };
  const C = env.caster;
  return C.withDouble(() => {
    const m = gapSide(ch, C, env.reach);
    if (m) {
      const g = gapChain(ch, m, C, env.reach);
      if (g) {
        const who = g.matePart === ch.part ? 'its own part' : env.names(g.matePart);
        return { chain: g, kind: 'gap', note: `joint found across a ${g.gap.toFixed(1)} mm gap to ${who}` };
      }
    }
    const cv = env.isInsideOwn && concaveChain(ch, env.isInsideOwn);
    if (cv) return { chain: cv, kind: 'concave', note: 'inside corner of one solid (fused weldment)' };
    return { chain: ch, kind: 'free', reason: explainFree(ch, C, env.reach, env.names) };
  });
}
