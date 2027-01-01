import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { internalFaces, thickenSurfaces } from './repair.js';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { extractEdges, splitAtForeignNodes, buildWeld, makeTester, defaultParams, TYPE_DEFAULTS } from './engine.js';
import { S, THEMES, hooks, clone, weldColor } from './state.js';
import { faceFaceChain, sameCylinderFaces, samePlaneFaces } from './facepair.js';
import { intersectionChains } from './intersect.js';
import { findJoint, makeCaster, explainFree } from './joint.js';
import { finalizeChain, mergeChains, getReversed, projectToPath, solvePlaneS, solvePlaneExt, sampleAt as sampleAtPublic } from './engine.js';
import { DimLayer } from './dims.js';
import { units, fmt, fmtNum, isInch, sleep, download } from './util.js';
import { writeSTEP, writeSTL, writeOBJZip, write3MF } from './export.js';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

export let renderer, scene, camera, controls, canvas, dimLayer;
const partGroup = new THREE.Group(), weldGroup = new THREE.Group(), overlayGroup = new THREE.Group();
const lineMats = new Set();
let needsRender = true, viewEl, W = 1, H = 1;
const raycaster = new THREE.Raycaster();
raycaster.firstHitOnly = true;
let tester;

export const requestRender = () => { needsRender = true; };

/* ------------------------------------------------------------------ scene */
export function initScene(canvasEl, view, labelsEl) {
  canvas = canvasEl; viewEl = view;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  scene = new THREE.Scene();
  scene.background = new THREE.Color(S.settings.bg);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.75;
  camera = new THREE.PerspectiveCamera(35, 1, 1, 10000);
  camera.position.set(300, 250, 400);
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(1, 1.2, 0.8);
  camera.add(key);
  scene.add(camera, new THREE.AmbientLight(0xffffff, 0.25), partGroup, weldGroup, overlayGroup);
  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = false;
  controls.zoomToCursor = true;
  controls.addEventListener('change', requestRender);
  applyMouseMode();
  dimLayer = new DimLayer(scene, labelsEl, requestRender);
  tester = makeTester(visibleMeshes);
  new ResizeObserver(resize).observe(view);
  resize();
  const loop = () => {
    requestAnimationFrame(loop);
    if (!needsRender) return;
    needsRender = false;
    renderer.render(scene, camera);
    dimLayer.update(camera, W, H);
  };
  loop();
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', () => setHover(null));
  canvas.addEventListener('wheel', requestRender);
}

function resize() {
  const r = viewEl.getBoundingClientRect();
  W = Math.max(1, r.width); H = Math.max(1, r.height);
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
  lineMats.forEach((m) => m.resolution.set(W, H));
  requestRender();
}

export function applyMouseMode() {
  const T = THREE.MOUSE;
  controls.mouseButtons = S.settings.swMouse ? { LEFT: -1, MIDDLE: T.ROTATE, RIGHT: T.PAN } : { LEFT: T.ROTATE, MIDDLE: T.DOLLY, RIGHT: T.PAN };
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
}

export const visibleMeshes = () => S.parts.filter((p) => p.visible).map((p) => p.mesh);

export function setView(dir) {
  const box = modelBox();
  const c = box.getCenter(new THREE.Vector3());
  const r = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 1);
  const d = (r / Math.sin((camera.fov * Math.PI) / 360)) * 1.05;
  const v = { iso: [1, 0.8, 1.2], front: [0, 0, 1], back: [0, 0, -1], top: [0, 1, 0.0001], bottom: [0, -1, 0.0001], right: [1, 0, 0], left: [-1, 0, 0] }[dir] || [1, 1, 1];
  camera.up.set(0, 1, 0);
  camera.position.copy(c).addScaledVector(new THREE.Vector3(...v).normalize(), d);
  controls.target.copy(c);
  camera.near = Math.max(r / 500, 0.05); camera.far = r * 60;
  camera.updateProjectionMatrix();
  controls.update();
  requestRender();
}

function modelBox() {
  const box = new THREE.Box3();
  for (const p of S.parts) if (p.visible) { p.mesh.geometry.computeBoundingBox(); box.union(p.mesh.geometry.boundingBox); }
  if (box.isEmpty()) box.set(new THREE.Vector3(-100, -100, -100), new THREE.Vector3(100, 100, 100));
  return box;
}

export function focusBox(box) {
  if (box.isEmpty()) return;
  const c = box.getCenter(new THREE.Vector3());
  const r = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 8);
  const dir = camera.position.clone().sub(controls.target).normalize();
  const d = (r / Math.sin((camera.fov * Math.PI) / 360)) * 1.3;
  controls.target.copy(c);
  camera.position.copy(c).addScaledVector(dir, d);
  camera.updateProjectionMatrix();
  controls.update();
  requestRender();
}

/* ------------------------------------------------------------- appearance */
export function partColor(p) {
  if (p.colorOverride) return p.colorOverride;
  return S.settings.colorMode === 'original' ? p.origColor || '#9aa3ad' : S.settings.uniformColor;
}

export function applyAppearance() {
  const st = S.settings;
  scene.background = new THREE.Color(st.bg);
  for (const p of S.parts) {
    const m = p.mesh.material;
    m.color.set(partColor(p));
    m.opacity = st.opacity; m.transparent = st.opacity < 0.99; m.depthWrite = st.opacity >= 0.99;
    m.needsUpdate = true;
    p.mesh.visible = p.visible;
    p.edgeLines.visible = p.visible && st.edges;
    p.edgeLines.material.color.set(st.edgeColor);
  }
  for (const w of S.welds) applyWeldLook(w);
  refreshAllDims();
  requestRender();
}

function applyWeldLook(w) {
  if (!w.mesh) return;
  const c = new THREE.Color(weldColor(w));
  w.mesh.material.color.copy(c);
  w.mesh.material.emissive.copy(c).multiplyScalar(0.2);
  w.mesh.visible = w.visible;
  w.outline.visible = w.visible && S.settings.outline;
  w.outline.material.color.copy(c).multiplyScalar(0.3);
}

/* ---------------------------------------------------------------- loading */
const QUALITY = { fast: { lin: 0.002, ang: 0.5 }, normal: { lin: 0.001, ang: 0.3 }, fine: { lin: 0.0004, ang: 0.15 } };
let occtPromise;
function getOcct() {
  if (!occtPromise) {
    const b64 = document.getElementById('wasm').textContent.trim();
    if (!b64) throw new Error('STEP engine is not embedded in this build');
    const bin = atob(b64);
    const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    occtPromise = window.occtimportjs({ wasmBinary: u.buffer });
  }
  return occtPromise;
}
const hexFromLinear = (c) => '#' + new THREE.Color().setRGB(c[0], c[1], c[2], THREE.LinearSRGBColorSpace).getHexString();

async function readStep(buf) {
  const occt = await getOcct();
  S.loadNotes = [];
  const q = QUALITY[S.settings.quality] || QUALITY.normal;
  await sleep(10);
  const res = occt.ReadStepFile(new Uint8Array(buf), {
    linearUnit: 'millimeter', linearDeflectionType: 'bounding_box_ratio', linearDeflection: q.lin, angularDeflection: q.ang,
  });
  if (!res.success) throw new Error('Could not read this STEP file');
  const defs = res.meshes.map((m, i) => {
    const nT = m.index.array.length / 3;
    const faceIds = new Int32Array(nT).fill(-1);
    (m.brep_faces || []).forEach((f, k) => { for (let t = f.first; t <= f.last; t++) faceIds[t] = k; });
    return {
      name: m.name || `Part ${i + 1}`,
      color: m.color ? hexFromLinear(m.color) : null,
      positions: new Float32Array(m.attributes.position.array),
      normals: m.attributes.normal ? new Float32Array(m.attributes.normal.array) : null,
      index: new Uint32Array(m.index.array),
      faceIds, scale: 1,
    };
  });
  // a leaky / unsewn body (faces not stitched by the translator) arrives as one unnamed mesh per face under its product:
  // merge those back into one part named after the product, so it is not shown as N loose faces
  const merged = [], remap = new Map();
  const walk = (n) => {
    const ms = n.meshes || [];
    const unnamed = ms.length > 1 && n.name && ms.every((i) => !res.meshes[i].name);
    // ...and one solid split by an internal partition face (two bodies merged, shared face left inside, F-71) arrives as one
    // unnamed mesh per piece, each carrying that face: drop both copies and merge the pieces into one part
    const inner = unnamed && !ms.every((i) => (res.meshes[i].brep_faces || []).length <= 1) ? internalFaces(ms.map((i) => defs[i])) : [];
    if (unnamed && (inner.length || ms.every((i) => (res.meshes[i].brep_faces || []).length <= 1))) {
      const g = ms.map((i) => defs[i]); let nv = 0, nf = 0;
      const drop = new Set(inner.map(([m, f]) => m + ':' + f));
      const pos = new Float32Array(g.reduce((a, d) => a + d.positions.length, 0)), nor = g.every((d) => d.normals) ? new Float32Array(pos.length) : null;
      const I = [], FI = [];
      let pi = 0;
      g.forEach((d, gi) => {
        pos.set(d.positions, pi); if (nor) nor.set(d.normals, pi);
        let mx = -1;
        for (let t = 0; t < d.index.length / 3; t++) {
          const f = d.faceIds[t]; mx = Math.max(mx, f);
          if (f >= 0 && drop.has(gi + ':' + f)) continue;
          I.push(d.index[3 * t] + nv, d.index[3 * t + 1] + nv, d.index[3 * t + 2] + nv); FI.push(f < 0 ? -1 : f + nf);
        }
        nv += d.positions.length / 3; nf += mx + 1; pi += d.positions.length;
      });
      merged.push({ ...g[0], name: n.name, positions: pos, normals: nor, index: new Uint32Array(I), faceIds: new Int32Array(FI) });
      if (inner.length) S.loadNotes.push(`${n.name}: internal face inside the solid removed (pieces merged into one part)`);
      ms.forEach((i) => remap.set(i, merged.length - 1));
    } else ms.forEach((i) => { if (!remap.has(i)) { merged.push(defs[i]); remap.set(i, merged.length - 1); } });
    (n.children || []).forEach(walk);
  };
  walk(res.root);
  defs.forEach((d, i) => { if (!remap.has(i)) { merged.push(d); remap.set(i, merged.length - 1); } });
  const conv = (n) => ({ name: n.name, parts: [...new Set((n.meshes || []).map((i) => remap.get(i)))], children: (n.children || []).map(conv) });
  let tree = conv(res.root);
  while (!tree.parts.length && tree.children.length === 1) tree = tree.children[0];
  return { defs: merged, tree };
}

function geoToDef(geo, name, color, scale = 1) {
  const pos = geo.attributes.position;
  return {
    name, color,
    positions: new Float32Array(pos.array),
    normals: geo.attributes.normal ? new Float32Array(geo.attributes.normal.array) : null,
    index: geo.index ? Uint32Array.from(geo.index.array) : null,
    faceIds: null, scale,
  };
}

function readSTL(buf, name) {
  const geo = new STLLoader().parse(buf);
  return { defs: [geoToDef(geo, name.replace(/\.[^.]+$/, ''), null, unitScale())], tree: null };
}
function readOBJ(text, name) {
  const grp = new OBJLoader().parse(text);
  const defs = [];
  grp.traverse((o) => { if (o.isMesh) defs.push(geoToDef(o.geometry, o.name || name, null, unitScale())); });
  if (!defs.length) throw new Error('No meshes found in OBJ');
  return { defs, tree: null };
}
function readGLB(buf) {
  return new Promise((resolve, reject) => {
    new GLTFLoader().parse(buf, '', (gltf) => {
      gltf.scene.updateMatrixWorld(true);
      const defs = [];
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
        const col = o.material && o.material.color ? '#' + o.material.color.getHexString() : null;
        defs.push(geoToDef(g, o.name || `Mesh ${defs.length + 1}`, col, unitScale()));
      });
      resolve({ defs, tree: null });
    }, reject);
  });
}
const unitScale = () => ({ mm: 1, cm: 10, m: 1000, in: 25.4 }[S.settings.importUnits] || 1);

// CAD-like face ids for the demo (each planar / cylindrical surface its own face, like a STEP file)
function boxFaceIds(geo) {
  const nT = geo.index.count / 3, f = new Int32Array(nT);
  for (const g of geo.groups) for (let t = g.start / 3; t < (g.start + g.count) / 3; t++) f[t] = g.materialIndex;
  return f;
}
function extrudeFaceIds(geo, shape, depth) {
  const curves = [...shape.curves, ...shape.holes.flatMap((hh) => hh.curves)];
  const pos = geo.attributes.position.array, nT = pos.length / 9, f = new Int32Array(nT);
  for (let t = 0; t < nT; t++) {
    const o = 9 * t;
    const cx = (pos[o] + pos[o + 3] + pos[o + 6]) / 3, cy = (pos[o + 1] + pos[o + 4] + pos[o + 7]) / 3;
    const zs = [pos[o + 2], pos[o + 5], pos[o + 8]];
    if (zs.every((z) => Math.abs(z) < 1e-4)) { f[t] = 0; continue; }
    if (zs.every((z) => Math.abs(z - depth) < 1e-4)) { f[t] = 1; continue; }
    let best = Infinity, bi = 0;
    curves.forEach((cv, k) => {
      let d;
      if (cv.isLineCurve) { const ax = cv.v1.x, ay = cv.v1.y, bx = cv.v2.x - ax, by = cv.v2.y - ay, l2 = bx * bx + by * by; const u = l2 > 0 ? Math.max(0, Math.min(1, ((cx - ax) * bx + (cy - ay) * by) / l2)) : 0; d = Math.hypot(cx - ax - u * bx, cy - ay - u * by); }
      else if (cv.isEllipseCurve) d = Math.abs(Math.hypot(cx - cv.aX, cy - cv.aY) - cv.xRadius) + 1e-3 * Math.hypot(cx - cv.getPoint(0.5).x, cy - cv.getPoint(0.5).y);
      else d = Infinity;
      if (d < best) { best = d; bi = k; }
    });
    f[t] = 2 + bi;
  }
  return f;
}
function demoModel() {
  const V2 = THREE.Vector2;
  const box = (w, hgt, d, name, color, tx, ty, tz) => { const g = new THREE.BoxGeometry(w, hgt, d); const fid = boxFaceIds(g); g.translate(tx, ty, tz); const def = geoToDef(g, name, color); def.faceIds = fid; return def; };
  const ext = (shape, depth, name, color, post) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 24 });
    const fid = extrudeFaceIds(g, shape, depth);
    post(g); g.computeVertexNormals();
    const def = geoToDef(g, name, color); def.faceIds = fid; return def;
  };
  const poly = (pts) => { const s = new THREE.Shape(); s.moveTo(...pts[0]); for (const p of pts.slice(1)) s.lineTo(...p); s.closePath(); return s; };
  const rrect = (w, hh, r, target) => { // rounded rectangle path centred on 0
    const s = target || new THREE.Shape(), x0 = -w / 2, y0 = -hh / 2, x1 = w / 2, y1 = hh / 2;
    s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
    s.lineTo(x1, y1 - r); s.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
    s.lineTo(x0 + r, y1); s.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false);
    s.lineTo(x0, y0 + r); s.absarc(x0 + r, y0 + r, r, Math.PI, 1.5 * Math.PI, false);
    return s;
  };
  const circ = (r, cw, target) => { const s = target || new THREE.Shape(); s.absarc(0, 0, r, 0, Math.PI * 2, cw); return s; };
  const upY = (tx, ty, tz) => (g) => { g.rotateX(-Math.PI / 2); g.translate(tx, ty, tz); };
  // square tube 50x50x5, R8 outside corners
  const sq = rrect(50, 50, 8); const sqH = new THREE.Path(); rrect(40, 40, 3, sqH); sq.holes.push(sqH);
  // round tube OD50 x 5 wall
  const rt = circ(25, false); const rtH = new THREE.Path(); rtH.absarc(0, 0, 20, 0, Math.PI * 2, true); rt.holes.push(rtH);
  // lap plate with two plug holes and a slot
  const lap = poly([[-70, -45], [70, -45], [70, 45], [-70, 45]]);
  [[-45, 18], [-45, -18]].forEach(([x, y]) => { const p = new THREE.Path(); p.absarc(x, y, 9, 0, Math.PI * 2, true); lap.holes.push(p); });
  const slot = new THREE.Path(); slot.moveTo(15, -7); slot.lineTo(45, -7); slot.absarc(45, 0, 7, -Math.PI / 2, Math.PI / 2, false); slot.lineTo(15, 7); slot.absarc(15, 0, 7, Math.PI / 2, 1.5 * Math.PI, false); lap.holes.push(slot);
  const brace = poly([[0, 0], [9.24, 0], [9.24 + 30, 51.96], [30, 51.96]]);
  return {
    defs: [
      box(400, 12, 300, 'Base plate', '#7a8896', 0, 6, 0),
      box(10, 100, 150, 'Upright', '#3d78c8', -105, 62, 0),
      ext(poly([[0, 0], [70, 0], [0, 70]]), 8, 'Gusset (plain)', '#c8553d', (g) => g.translate(-100, 12, 36)),
      ext(poly([[12, 0], [70, 0], [0, 70], [0, 12]]), 8, 'Gusset (corner snipe)', '#c8553d', (g) => g.translate(-100, 12, -44)),
      ext(sq, 70, 'Square tube 50x50 (R8 corners)', '#d9b43a', upY(-20, 12, 105)),
      ext(rt, 60, 'Round tube Ø50', '#d9b43a', upY(70, 12, 95)),
      ext(rrect(90, 50, 12), 10, 'Pad plate (R12 corners)', '#4aa86a', upY(-40, 12, -105)),
      ext(lap, 8, 'Lap plate (plug holes + slot)', '#4aa86a', upY(90, 12, -80)),
      ext(brace, 60, 'Brace at 60°', '#3d78c8', (g) => g.translate(130, 12, 10)),
      box(100, 6, 60, 'Butt plate A', '#8a6fc8', -250, 3, -30),
      box(100, 6, 60, 'Butt plate B', '#c86f9f', -250, 3, 30),
    ],
    tree: null,
  };
}

export async function openModelFile(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  hooks.busy(`Reading ${file.name}…`);
  await sleep(30);
  try {
    let r;
    if (ext === 'step' || ext === 'stp') r = await readStep(await file.arrayBuffer());
    else if (ext === 'stl') r = readSTL(await file.arrayBuffer(), file.name);
    else if (ext === 'obj') r = readOBJ(await file.text(), file.name);
    else if (ext === 'glb' || ext === 'gltf') r = await readGLB(await file.arrayBuffer());
    else throw new Error('Unsupported file type .' + ext + ' – export your SolidWorks assembly as STEP (.step/.stp)');
    await installModel(r, file.name);
  } catch (e) {
    console.error(e);
    hooks.idle();
    notify('Import failed: ' + (e.message || e));
  }
}

export async function openDemo() {
  hooks.busy('Building demo model…'); await sleep(30);
  await installModel(demoModel(), 'Demo assembly');
}

export async function installModel({ defs, tree }, name) {
  clearModel();
  S.fileName = name;
  const up = S.settings.importUp === 'Z';
  const notes = [...(S.loadNotes || [])]; S.loadNotes = [];
  defs.forEach((d) => {
    const s = d.scale || 1, p = d.positions, n = d.normals;
    if (up || s !== 1) {
      for (let k = 0; k < p.length; k += 3) {
        const x = p[k] * s, y = p[k + 1] * s, z = p[k + 2] * s;
        if (up) { p[k] = x; p[k + 1] = z; p[k + 2] = -y; } else { p[k] = x; p[k + 1] = y; p[k + 2] = z; }
      }
      if (up && n) for (let k = 0; k < n.length; k += 3) { const y = n[k + 1], z = n[k + 2]; n[k + 1] = z; n[k + 2] = -y; }
      d.scale = 1;
    }
  });
  notes.push(...thickenSurfaces(defs));
  defs.forEach((d, i) => {
    addPart(d, i);
  });
  S.tree = tree && tree.children.length + tree.parts.length ? tree : { name: name, parts: [], children: [], flat: true };
  const box = modelBox();
  S.diag = Math.max(box.getSize(new THREE.Vector3()).length(), 1);
  await detectEdges();
  S.loadInfo = notes;
  if (notes.length) notify(notes.join(' · '));
  setView('iso');
  applyAppearance();
  hooks.idle();
  hooks.renderParts(); hooks.renderWelds(); hooks.renderMeasures(); hooks.hint();
}

function addPart(d, i) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(d.positions, 3));
  if (d.normals) geo.setAttribute('normal', new THREE.BufferAttribute(d.normals, 3));
  // three-mesh-bvh reorders the index buffer in place, so the BVH gets its own copy
  if (d.index) geo.setIndex(new THREE.BufferAttribute(d.index.slice(), 1));
  if (!d.normals) geo.computeVertexNormals();
  geo.computeBoundsTree();
  const mat = new THREE.MeshStandardMaterial({ color: d.color || '#9aa3ad', metalness: 0.3, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const mesh = new THREE.Mesh(geo, mat);
  partGroup.add(mesh);
  const edgeLines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: S.settings.edgeColor, transparent: true, opacity: 0.85 }));
  edgeLines.frustumCulled = false;
  partGroup.add(edgeLines);
  S.parts.push({
    index: i, name: d.name, thickened: d.thickened || 0, origColor: d.color, colorOverride: null, visible: true,
    mesh, edgeLines, positions: d.positions, indexArr: d.index, faceIds: d.faceIds, chains: [], segPos: null, segChain: null, chainSegStart: [],
  });
}

export function clearModel() {
  for (const w of [...S.welds]) { disposeWeldObjects(w); dimLayer.remove('w' + w.id); }
  S.welds = []; S.editing = null; S.tool = null; S.measureTmp = null; S.pickRef = null;
  S.measures.forEach((_, i) => dimLayer.remove('m' + i));
  S.measures = [];
  for (const p of S.parts) {
    partGroup.remove(p.mesh, p.edgeLines);
    p.mesh.geometry.disposeBoundsTree?.(); p.mesh.geometry.dispose(); p.mesh.material.dispose(); p.edgeLines.geometry.dispose();
  }
  S.parts = []; S.chainsByKey.clear(); S.virtual.clear(); S.facePick = null;
  clearSelectionVisuals(); setHover(null);
  requestRender();
}

export function chainSig(ch) {
  return `${ch.length.toFixed(2)}|${ch.pts[0].toFixed(1)},${ch.pts[1].toFixed(1)},${ch.pts[2].toFixed(1)}`;
}

// An edge of a body that overlaps itself (doubled tab, hem lying in a wall: one solid): one of the edge's faces is buried
// against another wall of the same body (that wall continues flush with it), so the edge is really the corner between
// the other face and that wall. Nothing welds to it as a plain edge (the mate is the same part), so it becomes a weld line
// like Between 2 faces: the open face carries one leg, the buried face's plane is the mate.
function markLapEdges(chains, part) {
  const mesh = part.mesh;
  if (!mesh) return;
  const rc = new THREE.Raycaster(), saved = mesh.material.side;
  const dirs = [new THREE.Vector3(0.5773, 0.3011, 0.7587).normalize(), new THREE.Vector3(-0.31, 0.83, -0.46).normalize(), new THREE.Vector3(0.72, -0.55, -0.42).normalize()];
  // winding number, not parity: where the body overlaps itself two coincident faces (one leaving, one entering) are hit at
  // the same distance, and a point in the overlap is inside twice
  const inside = (p) => {
    let v = 0;
    for (const d of dirs) {
      rc.set(p, d); rc.near = 0; rc.far = Infinity;
      let w = 0; const last = { '1': -1, '-1': -1 };
      for (const h of rc.intersectObject(mesh, false)) { if (!h.face) continue; const sg = h.face.normal.dot(d) > 0 ? 1 : -1; if (Math.abs(h.distance - last[sg]) > 1e-5) { w += sg; last[sg] = h.distance; } }
      if (w > 0) v++;
    }
    return v >= 2;
  };
  const P = new THREE.Vector3(), Q = new THREE.Vector3(), t = new THREE.Vector3(), nA = new THREE.Vector3(), nB = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3();
  mesh.material.side = THREE.DoubleSide;
  try {
    for (const ch of chains) {
      if (ch.virtual || ch.closed || ch.length < 0.5) continue;
      const k = Math.min(ch.segN, 7), vote = { L: 0, R: 0 };
      let ok = 0;
      for (let j = 0; j < k; j++) {
        const i = Math.floor(((j + 0.5) / k) * ch.segN), i1 = (i + 1) % ch.n;
        P.set(ch.pts[3 * i], ch.pts[3 * i + 1], ch.pts[3 * i + 2]); Q.set(ch.pts[3 * i1], ch.pts[3 * i1 + 1], ch.pts[3 * i1 + 2]);
        t.subVectors(Q, P); if (t.lengthSq() < 1e-12) continue; t.normalize(); P.add(Q).multiplyScalar(0.5);
        const nl = nA.set(ch.nL[3 * i], ch.nL[3 * i + 1], ch.nL[3 * i + 2]), nr = nB.set(ch.nR[3 * i], ch.nR[3 * i + 1], ch.nR[3 * i + 2]);
        if (Math.abs(nl.dot(nr)) > 0.95) continue; // tangent / folded-flat edge: not a corner
        ok++;
        const bur = {};
        for (const [m, n, o] of [['L', nl, nr], ['R', nr, nl]]) {
          // a point on face m, a little in from the edge (away from the other face), and a hair outside it
          d.copy(o).addScaledVector(t, -o.dot(t)).addScaledVector(n, -o.dot(n)).negate();
          if (d.lengthSq() < 1e-6) { bur[m] = false; continue; }
          d.normalize();
          q.copy(P).addScaledVector(d, 0.4);
          bur[m] = inside(q.clone().addScaledVector(n, 0.05)) && inside(q.clone().addScaledVector(n, -0.05));
        }
        if (bur.L && !bur.R) vote.L++; else if (bur.R && !bur.L) vote.R++;
      }
      if (!ok) continue;
      const m = vote.L >= 0.7 * ok ? 'L' : vote.R >= 0.7 * ok ? 'R' : null;
      if (!m) continue;
      // the overlap already gives a weld line here (where the buried face crosses the wall, a hair away): don't add a second
      // (the buried edge itself is inside the wall: drop it, so a click there takes the weld line)
      if (chains.some((o) => o !== ch && o.nm && !o.lap && alongside(ch, o, 0.3))) { ch.drop = true; continue; }
      // the bead sits in the corner between the open face and the wall; the buried face's slot already holds -(wall normal)
      const o = m === 'L' ? ch.nR : ch.nL, b = m === 'L' ? ch.nL : ch.nR;
      ch.virtual = true; ch.lap = true; ch.nm = true; ch.mate = m;
      ch.air = [o[0] - b[0], o[1] - b[1], o[2] - b[2]];
    }
  } finally { mesh.material.side = saved; }
}

// every sample point of chain a lies within tol of chain b (b at least about as long): the same line twice
function alongside(a, b, tol) {
  if (b.length < 0.8 * a.length) return false;
  const P = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), AB = new THREE.Vector3();
  for (let j = 0; j <= 4; j++) {
    const i = Math.min(a.n - 1, Math.round((j / 4) * (a.n - 1)));
    P.set(a.pts[3 * i], a.pts[3 * i + 1], a.pts[3 * i + 2]);
    let d = Infinity;
    for (let k = 0; k < b.segN; k++) {
      const k1 = (k + 1) % b.n; A.set(b.pts[3 * k], b.pts[3 * k + 1], b.pts[3 * k + 2]); B.set(b.pts[3 * k1], b.pts[3 * k1 + 1], b.pts[3 * k1 + 2]);
      AB.subVectors(B, A); const l2 = AB.lengthSq() || 1; const u = Math.max(0, Math.min(1, P.clone().sub(A).dot(AB) / l2));
      d = Math.min(d, A.addScaledVector(AB, u).distanceTo(P));
    }
    if (d > tol) return false;
  }
  return true;
}

// An inside (concave) corner of ONE body: a weldment fused into a single solid on export ("merge result", combine bodies),
// so the weld edges are concave edges of one part and nothing else is there to weld to. Both points just past the corner
// on either side (into each face's own metal) are inside the body only at a concave edge. It becomes a weld line like
// Between 2 faces: face L carries one leg, face R's plane is the mate (its slot holds -(normal)).
function markConcaveEdges(chains, part) {
  const mesh = part.mesh;
  if (!mesh) return;
  const P = new THREE.Vector3(), Q = new THREE.Vector3(), nl = new THREE.Vector3(), nr = new THREE.Vector3(), d = new THREE.Vector3();
  const T = makeTester(() => [mesh]);
  mesh.updateMatrixWorld();
  for (const ch of chains) {
    if (ch.virtual || ch.length < 1) continue;
    const k = Math.min(ch.segN, 5); let ok = 0, cc = 0;
    for (let j = 0; j < k; j++) {
      const i = Math.floor(((j + 0.5) / k) * ch.segN), i1 = (i + 1) % ch.n;
      P.set(ch.pts[3 * i], ch.pts[3 * i + 1], ch.pts[3 * i + 2]); Q.set(ch.pts[3 * i1], ch.pts[3 * i1 + 1], ch.pts[3 * i1 + 2]);
      if (P.distanceToSquared(Q) < 1e-12) continue; P.add(Q).multiplyScalar(0.5);
      nl.set(ch.nL[3 * i], ch.nL[3 * i + 1], ch.nL[3 * i + 2]); nr.set(ch.nR[3 * i], ch.nR[3 * i + 1], ch.nR[3 * i + 2]);
      if (Math.abs(nl.dot(nr)) > 0.95) continue;
      ok++;
      d.subVectors(nl, nr).normalize();
      if (T.isInside(P.clone().addScaledVector(d, 0.3)) && T.isInside(P.clone().addScaledVector(d, -0.3)) &&
          !T.isInside(P.clone().addScaledVector(nl, 0.3).addScaledVector(nr, 0.3))) cc++;
    }
    if (!ok || cc < 0.7 * ok) continue;
    for (let i = 0; i < ch.nR.length; i++) ch.nR[i] = -ch.nR[i];
    ch.virtual = true; ch.concave = true; ch.mate = 'R';
    ch.air = [ch.nL[0] - ch.nR[0], ch.nL[1] - ch.nR[1], ch.nL[2] - ch.nR[2]];
  }
}

// An edge of ONE body that stands a small gap off another face of the same body (sheet-metal part whose flange comes down to
// within a mm or two of its own base, modelled as one solid): one face of the edge looks straight across the gap at a face
// facing back. Nothing else is there to weld to, so the edge becomes a weld line like Between 2 faces: the root moves across
// the gap onto that face (along the open face's plane), the open face carries one leg, the face across is the mate.
const SELF_GAP = 3;
function markSelfGapEdges(chains, part) {
  const mesh = part.mesh;
  if (!mesh) return;
  const rc = new THREE.Raycaster(), saved = mesh.material.side;
  const P = new THREE.Vector3(), Q = new THREE.Vector3(), t = new THREE.Vector3(), d = new THREE.Vector3();
  const nrm = (a, i) => new THREE.Vector3(a[3 * i], a[3 * i + 1], a[3 * i + 2]);
  // first hit of the own body from p along dir within reach: { d, n } (n = hit face normal, world)
  const cast = (p, dir, far) => {
    rc.set(p, dir); rc.near = 0; rc.far = far;
    const h = rc.intersectObject(mesh, false).find((x) => x.face && x.distance > 0.02);
    return h ? { d: h.distance, n: h.face.normal.clone().transformDirection(mesh.matrixWorld) } : null;
  };
  mesh.updateMatrixWorld();
  mesh.material.side = THREE.DoubleSide;
  try {
    for (const ch of chains) {
      if (ch.virtual || ch.closed || ch.length < 1) continue;
      const k = Math.min(ch.segN, 7), vote = { L: 0, R: 0 };
      let ok = 0;
      for (let j = 0; j < k; j++) {
        const i = Math.floor(((j + 0.5) / k) * ch.segN), i1 = (i + 1) % ch.n;
        P.set(ch.pts[3 * i], ch.pts[3 * i + 1], ch.pts[3 * i + 2]); Q.set(ch.pts[3 * i1], ch.pts[3 * i1 + 1], ch.pts[3 * i1 + 2]);
        t.subVectors(Q, P); if (t.lengthSq() < 1e-12) continue; t.normalize(); P.add(Q).multiplyScalar(0.5);
        const nl = nrm(ch.nL, i), nr = nrm(ch.nR, i);
        if (Math.abs(nl.dot(nr)) > 0.95) continue;
        ok++;
        for (const [m, n, o] of [['L', nl, nr], ['R', nr, nl]]) {
          // face m looks across a gap at a face of the same body facing back; the other face stays open
          const h = cast(P.clone().addScaledVector(n, 0.02).addScaledVector(o, -0.02), n, SELF_GAP);
          if (!h || h.n.dot(n) > -0.9) continue;
          if (cast(P.clone().addScaledVector(o, 0.02).addScaledVector(n, -0.02), o, SELF_GAP)) continue;
          vote[m]++;
        }
      }
      if (!ok) continue;
      const m = vote.L >= 0.7 * ok && vote.L > vote.R ? 'L' : vote.R >= 0.7 * ok && vote.R > vote.L ? 'R' : null;
      if (!m) continue;
      const B = m === 'L' ? ch.nL : ch.nR, A = m === 'L' ? ch.nR : ch.nL;
      // move the root across the gap onto the face it looks at, along the open face's plane, sampled along the edge; the weld
      // line is the longest stretch with that face across the gap (the edge may run on past the end of the face below)
      const smp = [];
      for (let i = 0; i < ch.segN; i++) {
        const i1 = (i + 1) % ch.n, L = Math.hypot(ch.pts[3 * i1] - ch.pts[3 * i], ch.pts[3 * i1 + 1] - ch.pts[3 * i + 1], ch.pts[3 * i1 + 2] - ch.pts[3 * i + 2]);
        const k = Math.max(1, Math.ceil(L / 0.5)), last = i === ch.segN - 1;
        for (let j = 0; j <= (last ? k : k - 1); j++) {
          const u = j / k, uc = Math.min(Math.max(u, 0.1 / L), 1 - 0.1 / L); // cast from a hair in from the vertices
          const at = (w) => new THREE.Vector3().set(ch.pts[3 * i], ch.pts[3 * i + 1], ch.pts[3 * i + 2]).lerp(Q.set(ch.pts[3 * i1], ch.pts[3 * i1 + 1], ch.pts[3 * i1 + 2]), w);
          smp.push({ p: at(u), c: at(L > 0.2 ? uc : 0.5), seg: i });
        }
      }
      for (const sm of smp) {
        const nb = nrm(B, sm.seg), na = nrm(A, sm.seg);
        const C = sm.c.addScaledVector(nb, 0.02).addScaledVector(na, -0.02);
        const h = cast(C, nb, SELF_GAP);
        if (!h || h.n.dot(nb) > -0.9) continue;
        d.copy(h.n).negate().addScaledVector(na, h.n.dot(na)); // toward the mate, in the open face's plane
        if (d.lengthSq() < 1e-6) d.copy(nb); d.normalize();
        const h2 = cast(C, d, SELF_GAP * 1.5), use2 = h2 && h2.n.dot(d) < -0.85;
        sm.q = sm.p.clone().addScaledVector(use2 ? d : nb, (use2 ? h2.d : h.d) + 0.02);
        sm.n = (use2 ? h2 : h).n;
      }
      let run = null;
      for (let j = 0; j < smp.length;) {
        if (!smp[j].q) { j++; continue; }
        let k = j; while (k + 1 < smp.length && smp[k + 1].q) k++;
        if (!run || k - j > run[1] - run[0]) run = [j, k];
        j = k + 1;
      }
      if (!run) continue;
      const keep = smp.slice(run[0], run[1] + 1).filter((sm, j, a) => j === 0 || j === a.length - 1 || sm.seg !== a[j + 1].seg || sm.seg !== a[j - 1].seg);
      let runLen = 0; for (let j = 1; j < keep.length; j++) runLen += keep[j].q.distanceTo(keep[j - 1].q);
      if (keep.length < 2 || runLen < Math.max(1, 0.4 * ch.length)) continue;
      const n = keep.length, pts = new Float32Array(3 * n), nA2 = new Float32Array(3 * (n - 1)), nB2 = new Float32Array(3 * (n - 1));
      keep.forEach((sm, j) => pts.set([sm.q.x, sm.q.y, sm.q.z], 3 * j));
      for (let j = 0; j < n - 1; j++) {
        const sg = keep[j].seg, mn = keep[j].n;
        nA2.set([A[3 * sg], A[3 * sg + 1], A[3 * sg + 2]], 3 * j); nB2.set([-mn.x, -mn.y, -mn.z], 3 * j);
      }
      ch.orig = Object.assign({}, ch); // the edge as modeled: a groove cap goes over the opening, centred between both edges
      ch.gapPts = ch.pts; ch.pts = pts; ch.n = n; ch.segN = n - 1;
      if (m === 'L') { ch.nL = nB2; ch.nR = nA2; } else { ch.nR = nB2; ch.nL = nA2; }
      ch.virtual = true; ch.selfGap = true; ch.mate = m;
      ch.air = [nA2[0] - nB2[0], nA2[1] - nB2[1], nA2[2] - nB2[2]];
      finalizeChain(ch);
    }
  } finally { mesh.material.side = saved; }
}

export async function detectEdges() {
  S.chainsByKey.clear();
  for (const [k, c] of S.virtual) S.chainsByKey.set(k, c);
  const ex = [];
  for (let pi = 0; pi < S.parts.length; pi++) {
    const part = S.parts[pi];
    hooks.busy(`Detecting edges ${pi + 1}/${S.parts.length} – ${part.name}`);
    await sleep(0);
    const r = extractEdges(part.positions, part.indexArr, part.faceIds, { angle: S.settings.edgeAngle });
    r.chains.forEach((c) => { c.part = pi; });
    ex.push(r.chains);
  }
  hooks.busy('Splitting edges at vertices…'); await sleep(0);
  const split = splitAtForeignNodes(ex, Math.max(0.05, S.diag * 1e-4));
  // lines where bodies run into each other (no modelled edge there): extra weld lines, like Between 2 faces
  hooks.busy('Finding where bodies intersect…'); await sleep(0);
  try {
    const segsOf = (list) => { const a = []; for (const c of list) for (let i = 0; i < c.segN; i++) { const j = (i + 1) % c.n; a.push(c.pts[3 * i], c.pts[3 * i + 1], c.pts[3 * i + 2], c.pts[3 * j], c.pts[3 * j + 1], c.pts[3 * j + 2]); } return new Float32Array(a); };
    const ix = intersectionChains(S.parts.map((p) => ({ positions: p.positions, index: p.indexArr })), split.map(segsOf), { diag: S.diag });
    ix.forEach((list, pi) => split[pi].push(...list));
  } catch (err) { console.warn('intersection lines skipped', err); }
  try { split.forEach((chains, pi) => { markLapEdges(chains, S.parts[pi]); split[pi] = chains.filter((c) => !c.drop); }); } catch (err) { console.warn('overlap edges skipped', err); }
  try { split.forEach((chains, pi) => markConcaveEdges(chains, S.parts[pi])); } catch (err) { console.warn('concave edges skipped', err); }
  try { split.forEach((chains, pi) => markSelfGapEdges(chains, S.parts[pi])); } catch (err) { console.warn('self-gap edges skipped', err); }
  let total = 0;
  split.forEach((chains, pi) => {
    const part = S.parts[pi];
    const segPos = [], segChain = [];
    part.chains = chains; part.chainSegStart = []; let acc = 0;
    chains.forEach((ch, ci) => {
      ch.key = `${pi}:${ci}`; ch.part = pi; part.chainSegStart.push(acc); acc += ch.segN; S.chainsByKey.set(ch.key, ch);
      for (let i = 0; i < ch.segN; i++) {
        const j = (i + 1) % ch.n;
        segPos.push(ch.pts[3 * i], ch.pts[3 * i + 1], ch.pts[3 * i + 2], ch.pts[3 * j], ch.pts[3 * j + 1], ch.pts[3 * j + 2]);
        segChain.push(ci);
      }
    });
    part.segPos = new Float32Array(segPos); part.segChain = Int32Array.from(segChain);
    part.edgeLines.geometry.dispose();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(part.segPos, 3));
    part.edgeLines.geometry = g;
    total += chains.length;
  });
  S.edgeCount = total;
}

export async function redetectEdges() {
  const saved = S.welds.map((w) => ({ w, sigs: w.chainKeys.map((k) => chainSig(S.chainsByKey.get(k))) }));
  await detectEdges();
  const bySig = new Map();
  for (const ch of S.chainsByKey.values()) bySig.set(chainSig(ch), ch.key);
  for (const { w, sigs } of saved) {
    w.chainKeys = sigs.map((s) => bySig.get(s)).filter(Boolean);
    w.sides = {}; w.autoDepth = {};
    rebuildWeld(w);
  }
  applyAppearance();
  hooks.idle(); hooks.renderWelds(); hooks.renderEdgeList();
  updateSelectionVisuals();
}

/* ----------------------------------------------------------------- picking */
const _m = new THREE.Matrix4();
const _v = new THREE.Vector3();

export function pickEdge(cx, cy, opts = {}) {
  const rect = canvas.getBoundingClientRect();
  const mx = cx - rect.left, my = cy - rect.top, Wd = rect.width, Ht = rect.height;
  camera.updateMatrixWorld();
  _m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const m = _m.elements, maxPx = opts.maxPx ?? 9;
  const cands = [];
  for (const part of S.parts) {
    if (!part.visible || !part.segPos) continue;
    const sp = part.segPos, n = sp.length / 6;
    for (let i = 0; i < n; i++) {
      const o = 6 * i;
      const ax = sp[o], ay = sp[o + 1], az = sp[o + 2], bx = sp[o + 3], by = sp[o + 4], bz = sp[o + 5];
      const wa = m[3] * ax + m[7] * ay + m[11] * az + m[15], wb = m[3] * bx + m[7] * by + m[11] * bz + m[15];
      if (wa <= 1e-6 || wb <= 1e-6) continue;
      const xa = ((m[0] * ax + m[4] * ay + m[8] * az + m[12]) / wa * 0.5 + 0.5) * Wd, ya = (1 - ((m[1] * ax + m[5] * ay + m[9] * az + m[13]) / wa * 0.5 + 0.5)) * Ht;
      const xb = ((m[0] * bx + m[4] * by + m[8] * bz + m[12]) / wb * 0.5 + 0.5) * Wd, yb = (1 - ((m[1] * bx + m[5] * by + m[9] * bz + m[13]) / wb * 0.5 + 0.5)) * Ht;
      if (Math.max(xa, xb) < mx - maxPx || Math.min(xa, xb) > mx + maxPx || Math.max(ya, yb) < my - maxPx || Math.min(ya, yb) > my + maxPx) continue;
      const dx = xb - xa, dy = yb - ya, l2 = dx * dx + dy * dy;
      let t = l2 > 1e-9 ? ((mx - xa) * dx + (my - ya) * dy) / l2 : 0;
      t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(mx - (xa + t * dx), my - (ya + t * dy));
      if (d > maxPx) continue;
      const ci = part.segChain[i];
      const ch = part.chains[ci];
      if (opts.keys && !opts.keys.includes(ch.key)) continue;
      const tw = (t * wa) / (t * wa + (1 - t) * wb);
      cands.push({ d, depth: wa + (wb - wa) * tw, part, i, ci, ch, tw, da: Math.hypot(mx - xa, my - ya), db: Math.hypot(mx - xb, my - yb), ax, ay, az, bx, by, bz });
    }
  }
  cands.sort((a, b) => a.d - b.d);
  if (cands.length > 1) {
    // among edges that are (almost) equally close to the cursor, prefer the one nearest the camera
    const lim = cands[0].d + 2.5;
    // two lines on the same spot (the inside corner and the outside V of a closed sheet-metal corner): take the one whose
    // open side faces the camera
    const facing = (c) => (c.ch.air ? (c.ch.air[0] * (camera.position.x - c.ax) + c.ch.air[1] * (camera.position.y - c.ay) + c.ch.air[2] * (camera.position.z - c.az) > 0 ? -1 : 1) : 0);
    const near = cands.filter((c) => c.d <= lim).sort((a, b) => (Math.abs(a.depth - b.depth) < 1e-6 * Math.max(1, Math.abs(a.depth)) ? facing(a) - facing(b) : a.depth - b.depth));
    cands.splice(0, near.length, ...near);
  }
  const camPos = camera.position;
  const ms = visibleMeshes();
  for (const c of cands.slice(0, 8)) {
    let tw = c.tw;
    if (opts.snapPx) { if (c.da < opts.snapPx) tw = 0; else if (c.db < opts.snapPx) tw = 1; }
    const q = new THREE.Vector3(c.ax + (c.bx - c.ax) * tw, c.ay + (c.by - c.ay) * tw, c.az + (c.bz - c.az) * tw);
    if (!opts.noOcc && !S.settings.xrayPick) {
      const dist = q.distanceTo(camPos);
      raycaster.set(camPos, q.clone().sub(camPos).normalize());
      raycaster.near = 0; raycaster.far = dist - (dist * 0.003 + S.diag * 2e-4);
      if (raycaster.intersectObjects(ms, false).length) continue;
    }
    const seg = c.i - c.part.chainSegStart[c.ci];
    const s = c.ch.cum[seg] + tw * (c.ch.cum[seg + 1] - c.ch.cum[seg]);
    return { chain: c.ch, point: q, s, tw, a: new THREE.Vector3(c.ax, c.ay, c.az), b: new THREE.Vector3(c.bx, c.by, c.bz) };
  }
  return null;
}

function raycastSurface(cx, cy, objs) {
  const rect = canvas.getBoundingClientRect();
  raycaster.setFromCamera(new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1), camera);
  raycaster.near = 0; raycaster.far = Infinity;
  const hits = raycaster.intersectObjects(objs, false);
  return hits[0] || null;
}

/* ------------------------------------------------------ highlight visuals */
let hoverLine = null, hoverKey = null;
let selLines = [], markers = null;

function makeLine(chain, color, width) {
  const arr = [];
  for (let i = 0; i < chain.n; i++) arr.push(chain.pts[3 * i], chain.pts[3 * i + 1], chain.pts[3 * i + 2]);
  if (chain.closed) arr.push(chain.pts[0], chain.pts[1], chain.pts[2]);
  const g = new LineGeometry(); g.setPositions(arr);
  const m = new LineMaterial({ color: new THREE.Color(color), linewidth: width, depthTest: false, transparent: true });
  m.resolution.set(W, H); lineMats.add(m);
  const l = new Line2(g, m); l.computeLineDistances(); l.renderOrder = 999; l.frustumCulled = false;
  return l;
}
function killLine(l) { if (!l) return; overlayGroup.remove(l); lineMats.delete(l.material); l.geometry.dispose(); l.material.dispose(); }

export function notify(msg, kind) { if (hooks.toast) hooks.toast(msg, kind); else window.alert(msg); }
export function setHover(key) {
  if (key === hoverKey) return;
  killLine(hoverLine); hoverLine = null; hoverKey = key;
  if (key) { hoverLine = makeLine(S.chainsByKey.get(key), '#00e5ff', 4); overlayGroup.add(hoverLine); }
  if (canvas) canvas.style.cursor = key ? 'pointer' : '';
  requestRender();
}

function clearSelectionVisuals() {
  selLines.forEach(killLine); selLines = [];
  if (markers) { overlayGroup.remove(markers); markers.geometry.dispose(); markers.material.dispose(); markers = null; }
}

export function updateSelectionVisuals() {
  clearSelectionVisuals();
  const e = S.editing;
  if (e) {
    const pos = [], col = [];
    for (const k of e.weld.chainKeys) {
      const ch = S.chainsByKey.get(k); if (!ch) continue;
      const l = makeLine(ch, '#ffd400', 4); overlayGroup.add(l); selLines.push(l);
      if (e.weld.type !== 'plug' && !ch.closed) {
        const rev = e.weld.reverse, n = ch.n;
        const a = rev ? n - 1 : 0, b = rev ? 0 : n - 1;
        pos.push(ch.pts[3 * a], ch.pts[3 * a + 1], ch.pts[3 * a + 2], ch.pts[3 * b], ch.pts[3 * b + 1], ch.pts[3 * b + 2]);
        col.push(0.2, 1, 0.3, 1, 0.25, 0.25);
      }
    }
    for (const k of ['startRef', 'endRef']) {
      const r = e.weld.params[k]; if (!r) continue;
      pos.push(r[0], r[1], r[2]); col.push(0, 0.9, 1);
    }
    for (const k of ['startPlane', 'endPlane']) {
      const r = e.weld.params[k] && e.weld.params[k].at; if (!r) continue;
      pos.push(r[0], r[1], r[2]); col.push(0.4, 0.8, 1);
    }
    for (const k of ['startDim', 'endDim']) {
      const r = e.weld.params[k] && e.weld.params[k].ref; if (!r) continue;
      pos.push(r[0], r[1], r[2]); col.push(0, 0.9, 1);
    }
    if (S.pickRef && S.pickRef.ref) { const r = S.pickRef.ref; pos.push(r[0], r[1], r[2]); col.push(0, 0.9, 1); }
    if (pos.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      markers = new THREE.Points(g, new THREE.PointsMaterial({ size: 11, sizeAttenuation: false, vertexColors: true, depthTest: false }));
      markers.renderOrder = 1000; markers.frustumCulled = false;
      overlayGroup.add(markers);
    }
  }
  requestRender();
}

/* ---------------------------------------------------------------- pointers */
let down = null, hoverReq = false, lastMouse = null;
function onDown(e) { down = { x: e.clientX, y: e.clientY, t: performance.now(), b: e.button }; }
function onUp(e) {
  if (!down) return;
  const d = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t;
  const was = down; down = null;
  if (e.button === 0 && was.b === 0 && d < 5 && dt < 700) onClick(e);
}
function onMove(e) {
  lastMouse = { x: e.clientX, y: e.clientY };
  if (e.buttons || hoverReq) return;
  if (S.pickPlane && S.editing) { hoverReq = true; requestAnimationFrame(() => { hoverReq = false; if (!lastMouse || !S.pickPlane) return; const hf = hitFace({ clientX: lastMouse.x, clientY: lastMouse.y }); showFaceHi(hf && planeOfTris(hf.tris) ? hf.tris : null); }); return; }
  if (!(S.editing || S.tool === 'measure' || S.pickRef)) { if (hoverKey) setHover(null); setSnap(null); return; }
  hoverReq = true;
  requestAnimationFrame(() => {
    hoverReq = false;
    if (!lastMouse) return;
    if (S.pickRef || S.tool === 'measure') {
      const sp = pickPoint(lastMouse.x, lastMouse.y);
      setSnap(sp); setHover(sp && sp.chain ? sp.chain.key : null);
      return;
    }
    const hit = pickEdge(lastMouse.x, lastMouse.y, {});
    setHover(hit ? hit.chain.key : null);
  });
}

// Snap to: segment end/vertex, segment midpoint, point on edge, then model surface
const _pp = new THREE.Vector3();
function scr(p, cx, cy) {
  const r = canvas.getBoundingClientRect();
  _pp.copy(p).project(camera);
  return Math.hypot((_pp.x * 0.5 + 0.5) * r.width + r.left - cx, (-_pp.y * 0.5 + 0.5) * r.height + r.top - cy);
}
export function pickPoint(cx, cy) {
  const edge = pickEdge(cx, cy, { maxPx: 16, snapPx: 14 });
  if (edge) {
    const mid = edge.a.clone().add(edge.b).multiplyScalar(0.5);
    if (edge.tw === 0 || edge.tw === 1) return { point: edge.point, kind: 'end', chain: edge.chain };
    if (scr(mid, cx, cy) < 11) return { point: mid, kind: 'mid', chain: edge.chain };
    return { point: edge.point, kind: 'edge', chain: edge.chain };
  }
  const h = raycastSurface(cx, cy, visibleMeshes());
  return h ? { point: h.point.clone(), kind: 'surface', chain: null } : null;
}
let snapMark = null, snapKind = null;
const SNAP_COL = { end: 0xff4d4d, mid: 0xffa600, edge: 0x00e5ff, surface: 0xffffff };
function setSnap(sp) {
  if (snapMark) { overlayGroup.remove(snapMark); snapMark.geometry.dispose(); snapMark.material.dispose(); snapMark = null; }
  snapKind = sp ? sp.kind : null;
  if (sp) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(sp.point.toArray(), 3));
    snapMark = new THREE.Points(g, new THREE.PointsMaterial({ size: 13, sizeAttenuation: false, color: SNAP_COL[sp.kind], depthTest: false }));
    snapMark.renderOrder = 1001; snapMark.frustumCulled = false; overlayGroup.add(snapMark);
  }
  if (canvas) canvas.title = sp ? { end: 'Endpoint', mid: 'Midpoint', edge: 'On edge', surface: 'On surface' }[sp.kind] : '';
  requestRender();
}

function faceTrisOf(part, tri) {
  const idx = part.indexArr, pos = part.positions, fid = part.faceIds;
  const nT = idx ? idx.length / 3 : pos.length / 9;
  const vi = (t, k) => (idx ? idx[3 * t + k] : 3 * t + k);
  const P = (t, k) => [pos[3 * vi(t, k)], pos[3 * vi(t, k) + 1], pos[3 * vi(t, k) + 2]];
  const triN = (t) => { const a = P(t, 0), b = P(t, 1), c = P(t, 2); const u = [b[0]-a[0], b[1]-a[1], b[2]-a[2]], v = [c[0]-a[0], c[1]-a[1], c[2]-a[2]]; const n = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]]; const l = Math.hypot(...n) || 1; return { n: [n[0]/l, n[1]/l, n[2]/l], a }; };
  const out = [];
  const ref = triN(tri);
  for (let t = 0; t < nT; t++) {
    let ok;
    if (fid && fid[tri] >= 0) ok = fid[t] === fid[tri];
    else { const q = triN(t); ok = q.n[0]*ref.n[0] + q.n[1]*ref.n[1] + q.n[2]*ref.n[2] > 0.9995 && Math.abs((q.a[0]-ref.a[0])*ref.n[0] + (q.a[1]-ref.a[1])*ref.n[1] + (q.a[2]-ref.a[2])*ref.n[2]) < S.diag * 1e-4; }
    if (ok) { const a = P(t, 0), b = P(t, 1), c = P(t, 2); out.push(...a, ...b, ...c); }
  }
  return out;
}
let faceHi = null;
function showFaceHi(tris) {
  if (faceHi) { overlayGroup.remove(faceHi); faceHi.geometry.dispose(); faceHi.material.dispose(); faceHi = null; }
  if (tris) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tris), 3));
    faceHi = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#00e5ff', transparent: true, opacity: 0.4, depthTest: false, side: THREE.DoubleSide }));
    faceHi.renderOrder = 998; overlayGroup.add(faceHi);
  }
  requestRender();
}
export function cancelFacePick() { S.facePick = null; S.pickPlane = null; showFaceHi(null); }
function addVirtualChain(ch) {
  const key = 'f' + (S.faceCounter++);
  ch.key = key; S.virtual.set(key, ch); S.chainsByKey.set(key, ch); return key;
}
export function chainToJSON(ch) { return { pts: Array.from(ch.pts), nL: Array.from(ch.nL), nR: Array.from(ch.nR), part: ch.part, butt: ch.butt, mate: ch.mate, flare: ch.flare }; }
export function chainFromJSON(d) {
  const n = d.pts.length / 3, segN = n - 1;
  const ch = { pts: Float32Array.from(d.pts), n, closed: false, segN, nL: Float32Array.from(d.nL), nR: Float32Array.from(d.nR), part: d.part, virtual: true, butt: d.butt, mate: d.mate, flare: d.flare };
  finalizeChain(ch); return ch;
}
// map a click to the part, its original triangle index and the flat list of that face's triangles
function hitFace(e) {
  const objs = S.parts.filter((p) => p.visible).map((p) => p.mesh);
  const h = raycastSurface(e.clientX, e.clientY, objs);
  if (!h) return null;
  const pi = S.parts.findIndex((p) => p.mesh === h.object);
  // the BVH reorders the mesh index, so map the hit triangle back to the original triangle list by its centroid
  const part = S.parts[pi], g = h.object.geometry, gi = g.index, gp = g.attributes.position;
  const hv = [0, 1, 2].map((k) => (gi ? gi.getX(3 * h.faceIndex + k) : 3 * h.faceIndex + k));
  const hc = [0, 1, 2].map((a) => (gp.getComponent(hv[0], a) + gp.getComponent(hv[1], a) + gp.getComponent(hv[2], a)) / 3);
  const oi = part.indexArr, op = part.positions, nT = oi ? oi.length / 3 : op.length / 9;
  let bt = 0, bd = Infinity;
  for (let t = 0; t < nT; t++) {
    let d = 0;
    for (let a = 0; a < 3; a++) { let c = 0; for (let k = 0; k < 3; k++) c += op[3 * (oi ? oi[3 * t + k] : 3 * t + k) + a]; d += Math.abs(c / 3 - hc[a]); }
    if (d < bd) { bd = d; bt = t; if (d < 1e-6) break; }
  }
  return { pi, part, bt, point: h.point.clone(), tris: faceTrisOf(part, bt) };
}
// plane of a flat face: {n, p0} or null when the face is curved
function planeOfTris(tris) {
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), n0 = new THREE.Vector3();
  let p0 = null, area0 = 0; const tn = [];
  for (let i = 0; i < tris.length; i += 9) {
    A.set(tris[i], tris[i + 1], tris[i + 2]); B.set(tris[i + 3], tris[i + 4], tris[i + 5]); C.set(tris[i + 6], tris[i + 7], tris[i + 8]);
    const n = B.clone().sub(A).cross(C.clone().sub(A)); const ar = n.length(); if (ar < 1e-12) continue;
    tn.push({ n: n.divideScalar(ar), a: A.clone(), ar });
    if (ar > area0) { area0 = ar; n0.copy(n); p0 = A.clone(); }
  }
  if (!p0) return null;
  const tol = Math.max(1e-4, S.diag * 1e-5);
  for (const t of tn) { if (t.n.dot(n0) < 0.9995 || Math.abs(t.a.clone().sub(p0).dot(n0)) > tol * 5) return null; }
  return { n: n0.toArray(), p0: p0.toArray() };
}
function onFacePick(e) {
  const w = S.editing.weld, fp = S.facePick;
  const hf = hitFace(e);
  if (!hf) return;
  const { pi, part } = hf; let { tris } = hf;
  // a round bar's surface split into halves by the CAD: take the whole cylinder
  if (part.faceIds) {
    const fid = part.faceIds, f0 = fid[hf.bt], idx = part.indexArr, pos = part.positions, nT = idx ? idx.length / 3 : pos.length / 9, by = new Map();
    for (let t = 0; t < nT; t++) { const f = fid[t]; if (f < 0 || f === f0) continue; let a = by.get(f); if (!a) by.set(f, a = []);
      for (let k = 0; k < 3; k++) { const i = idx ? idx[3 * t + k] : 3 * t + k; a.push(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]); } }
    let extra = sameCylinderFaces(tris, [...by.values()]);
    // a flat face split into coplanar pieces (internal partition face, split line): take the whole flat
    if (!extra.length) extra = samePlaneFaces(tris, [...by.values()], Math.max(1e-3, S.diag * 1e-6));
    if (extra.length) tris = tris.concat(...extra.map((a) => Array.from(a)));
  }
  if (fp.step === 1) { fp.step = 2; fp.a = { part: pi, tris, point: hf.point.toArray() }; showFaceHi(tris); hooks.hint(); return; }
  const r = faceFaceChain(fp.a.tris, tris, fp.a.part, { diag: S.diag, clickA: fp.a.point, clickB: hf.point.toArray() });
  if (r.error) {
    // same joint finder as an edge click: weld the edges of either face that run along the other face (across a gap too)
    const keys = S.settings.jointFinder === false ? [] : edgesAlongFaces(w, fp.a, { part: pi, tris });
    if (keys.length) {
      for (const k of keys) if (!w.chainKeys.includes(k)) w.chainKeys.push(k);
      notify(`Faces don't meet along one line – welded ${keys.length} edge(s) of one face that run along the other`, 'ok');
      cancelFacePick(); scheduleRebuild(w); hooks.renderEdgeList(); updateSelectionVisuals(); hooks.renderEditor(); hooks.hint(); return;
    }
    notify(r.error, 'bad'); cancelFacePick(); hooks.renderEditor(); hooks.hint(); return;
  }
  const key = addVirtualChain(r.chain);
  if (r.chain.butt && !w.chainKeys.length && w.type !== 'groove') setWeldType(w, 'groove'); // flat-to-flat seam = butt weld
  w.chainKeys.push(key);
  cancelFacePick();
  scheduleRebuild(w); hooks.renderEdgeList(); updateSelectionVisuals(); hooks.renderEditor(); hooks.hint();
}

// edges bordering face A that run along face B within the gap reach (or the other way round), for Between 2 faces when the
// faces have no meeting line: an edge welds where the joint finder sees the other face across it
function edgesAlongFaces(w, fa, fb) {
  const env = jointEnv(w), tol = 0.05, out = [];
  const T = new THREE.Triangle(), q = new THREE.Vector3(), P = new THREE.Vector3();
  const boxOf = (tr) => { const b = new THREE.Box3(); for (let i = 0; i < tr.length; i += 3) b.expandByPoint(P.set(tr[i], tr[i + 1], tr[i + 2])); return b; };
  const dist = (tr, p) => { let d = Infinity; for (let i = 0; i < tr.length; i += 9) { T.a.set(tr[i], tr[i + 1], tr[i + 2]); T.b.set(tr[i + 3], tr[i + 4], tr[i + 5]); T.c.set(tr[i + 6], tr[i + 7], tr[i + 8]); T.closestPointToPoint(p, q); d = Math.min(d, q.distanceTo(p)); if (d < 1e-4) break; } return d; };
  const ctx = weldCtx();
  for (const [own, other] of [[fa, fb], [fb, fa]]) {
    const part = S.parts[own.part]; if (!part || !part.chains) continue;
    const bx = boxOf(own.tris).expandByScalar(tol), bo = boxOf(other.tris).expandByScalar(env.reach + 0.5);
    for (const ch of part.chains) {
      if (ch.closed || ch.length < 1 || out.includes(ch.key)) continue;
      const ns = 7; let on = 0, near = 0;
      for (let j = 0; j < ns; j++) {
        const s = ch.length * (j + 0.5) / ns; let i = 0; while (i < ch.segN - 1 && ch.cum[i + 1] < s) i++;
        const u = (s - ch.cum[i]) / Math.max(1e-9, ch.cum[i + 1] - ch.cum[i]), i1 = (i + 1) % ch.n;
        P.set(ch.pts[3 * i], ch.pts[3 * i + 1], ch.pts[3 * i + 2]).lerp(q.set(ch.pts[3 * i1], ch.pts[3 * i1 + 1], ch.pts[3 * i1 + 2]), u);
        const p = P.clone();
        if (!bx.containsPoint(p) || !bo.containsPoint(p)) break;
        if (dist(own.tris, p) > tol) break;
        on++;
        if (dist(other.tris, p) <= env.reach) near++;
      }
      if (on < ns || near < 0.6 * ns) continue;
      // the joint finder must find a joint here (another part against it, or metal across a gap)
      const part0 = S.parts[ch.part];
      env.isInsideOwn = part0 && part0.mesh ? (part0._tester || (part0._tester = makeTester(() => [part0.mesh]))).isInside : null;
      const r = findJoint(ch, ctx, env);
      if (r.kind === 'free') continue;
      out.push(ch.key);
    }
  }
  return out;
}

function onClick(e) {
  if (S.facePick && S.editing) { onFacePick(e); return; }
  if (S.pickPlane && S.editing) {
    const w = S.editing.weld, k = S.pickPlane.k, hf = hitFace(e);
    if (!hf) return;
    const pl = planeOfTris(hf.tris);
    if (!pl) { notify('That face is curved – pick a flat face', 'bad'); return; }
    pl.at = hf.point.toArray();
    w.params[k + 'Plane'] = pl; w.params[k + 'Dim'] = null; w.params[k + 'Off'] = 0;
    // run the weld away from a start plane / toward an end plane, whatever the edge's own direction
    try {
      const chains = w.chainKeys.map((q) => S.chainsByKey.get(q)).filter(Boolean);
      const paths = w.type === 'plug' || w.link === false ? chains : mergeChains(chains);
      const root = (pth, plane) => (plane ? solvePlaneExt(w.reverse ? getReversed(pth) : pth, plane) : null);
      let flip = null;
      for (const pth of paths) {
        if (pth.closed) continue;
        const a = root(pth, w.params.startPlane), b = root(pth, w.params.endPlane);
        if (a !== null && b !== null) { if (a > b) flip = true; }
        else if (k === 'start' && a !== null && a > pth.length / 2) flip = true;
        else if (k === 'end' && b !== null && b < pth.length / 2) flip = true;
      }
      if (flip) w.reverse = !w.reverse;
    } catch (err) { console.warn(err); }
    S.pickPlane = null; showFaceHi(null);
    rebuildWeld(w); updateSelectionVisuals(); hooks.renderEditor(); hooks.hint();
    return;
  }
  if (S.pickRef && S.editing) {
    const w = S.editing.weld, pr = S.pickRef; // pr = {k:'start'|'end', step:1|2, ref}
    const sp = pickPoint(e.clientX, e.clientY);
    if (!sp) return;
    if (pr.step === 1) { pr.ref = sp.point.toArray(); pr.step = 2; setSnap(null); updateSelectionVisuals(); hooks.hint(); return; }
    const d = sp.point.distanceTo(new THREE.Vector3(...pr.ref));
    w.params[pr.k + 'Dim'] = { ref: pr.ref, at: sp.point.toArray(), d: Math.round(d * 1000) / 1000 };
    w.params[pr.k + 'Off'] = 0; w.params[pr.k + 'Plane'] = null;
    // make the weld run away from the picked start point (or toward the picked end point), whatever the edge's own direction
    try {
      const chains = w.chainKeys.map((k) => S.chainsByKey.get(k)).filter(Boolean);
      const paths = w.type === 'plug' || w.link === false ? chains : mergeChains(chains);
      let best = null, bd = Infinity;
      for (const pth of paths) { const ch = w.reverse ? getReversed(pth) : pth; const s = projectToPath(ch, sp.point); const q = sampleAtPublic(ch, s).p; const dd = q.distanceTo(sp.point); if (dd < bd) { bd = dd; best = { ch, s }; } }
      if (best && !best.ch.closed) {
        const nearEnd = best.s > best.ch.length / 2;
        if ((pr.k === 'start' && nearEnd) || (pr.k === 'end' && !nearEnd)) w.reverse = !w.reverse;
      }
    } catch (err) { console.warn(err); }
    S.focusDim = pr.k; S.pickRef = null; setSnap(null); setHover(null);
    rebuildWeld(w); updateSelectionVisuals(); hooks.renderEditor(); hooks.hint();
    return;
  }
  if (S.tool === 'measure') { measureClick(e); return; }
  if (S.editing) {
    const hit = pickEdge(e.clientX, e.clientY);
    if (hit) {
      const w = S.editing.weld;
      if (w.type === 'plug') toggleKeys(loopOf(hit.chain.key));
      else if (e.shiftKey) toggleKeys([hit.chain.key, ...tangentRun([hit.chain.key])]);
      else toggleChain(hit.chain.key);
    }
    return;
  }
  // not editing: click a weld bead to edit it
  const objs = S.welds.filter((w) => w.mesh && w.visible).map((w) => w.mesh);
  const h = raycastSurface(e.clientX, e.clientY, objs);
  if (h) { const w = S.welds.find((x) => x.mesh === h.object); if (w) hooks.editWeld(w); }
}

// ---- smart selection helpers
const _P = (ch, i) => new THREE.Vector3(ch.pts[3 * i], ch.pts[3 * i + 1], ch.pts[3 * i + 2]);
function chainEnds(ch) {
  const n = ch.n;
  const t0 = _P(ch, 1).sub(_P(ch, 0)).normalize(), t1 = _P(ch, n - 1).sub(_P(ch, n - 2)).normalize();
  return [{ p: _P(ch, 0), out: t0.clone().negate(), nl: _P({ pts: ch.nL }, 0), nr: _P({ pts: ch.nR }, 0) },
    { p: _P(ch, n - 1), out: t1, nl: _P({ pts: ch.nL }, ch.segN - 1), nr: _P({ pts: ch.nR }, ch.segN - 1) }];
}
function chainsAt(p, part, exclude) {
  const tol = Math.max(1e-3, S.diag * 1e-6) * 20, out = [];
  for (const ch of S.chainsByKey.values()) {
    if (ch.part !== part || ch.closed || exclude.has(ch.key) || ch.virtual) continue;
    const ends = chainEnds(ch);
    ends.forEach((e, k) => { if (e.p.distanceTo(p) < tol) out.push({ ch, end: k, e }); });
  }
  return out;
}
// edges that continue smoothly (tangent) from the given ones, on the same part – e.g. all the way round a tube with rounded corners
export function tangentRun(keys) {
  const got = new Set(keys), out = [];
  const queue = keys.map((k) => S.chainsByKey.get(k)).filter((c) => c && !c.closed);
  while (queue.length) {
    const ch = queue.shift();
    for (const e of chainEnds(ch)) {
      for (const c of chainsAt(e.p, ch.part, got)) {
        const dirIn = c.e.out.clone().negate(); // direction the neighbour leaves this point
        if (e.out.dot(dirIn) > 0.9) { got.add(c.ch.key); out.push(c.ch.key); queue.push(c.ch); }
      }
    }
  }
  return out;
}
// the closed loop (hole / slot edge) a clicked edge belongs to. The face the loop lies on (carrier) is followed from piece to
// piece by its normal AT the joint, so a hole that runs from a flat over a bend radius (sheet-metal corner) is still found;
// among the pieces at a joint, the one that also continues the hole wall (other face) and the edge direction wins
export function loopOf(key) {
  const start = S.chainsByKey.get(key);
  if (!start || start.closed) return [key];
  const e0 = chainEnds(start), tol = Math.max(1e-3, S.diag * 1e-6) * 20;
  for (const side of [0, 1]) {
    const got = [key], used = new Set([key]);
    let at = e0[1], ok = false, carrier = side ? at.nr : at.nl, wall = side ? at.nl : at.nr;
    for (let it = 0; it < 64; it++) {
      if (at.p.distanceTo(e0[0].p) < tol && got.length > 1) { ok = true; break; }
      const cands = [];
      for (const c of chainsAt(at.p, start.part, used)) {
        const k = c.e.nl.dot(carrier) > 0.98 ? 0 : c.e.nr.dot(carrier) > 0.98 ? 1 : -1;
        if (k < 0) continue;
        const other = k ? c.e.nl : c.e.nr;
        cands.push({ c, k, score: c.e.out.clone().negate().dot(at.out) + (other.dot(wall) > 0.9 ? 2 : 0) });
      }
      if (!cands.length) {
        if (at.p.distanceTo(e0[0].p) < tol) ok = true;
        break;
      }
      cands.sort((a, b) => b.score - a.score);
      const { c, k } = cands[0];
      got.push(c.ch.key); used.add(c.ch.key);
      at = chainEnds(c.ch)[1 - c.end];
      carrier = k ? at.nr : at.nl; wall = k ? at.nl : at.nr;
    }
    if (ok) return got;
  }
  return loopInCluster(start) || [key];
}
// hole whose edge is broken up (relief hole at a closed sheet-metal corner: pieces on three bends, the corner seam and both
// sides of the sheet): try the shortest loop from every piece near the clicked one, keep the loops that close (allowing a small
// gap) and take the one through the clicked piece, else the longest (the outer loop of the hole)
function loopInCluster(start) {
  const R = Math.max(12, 2 * start.length);
  const e0 = chainEnds(start), near = (c) => chainEnds(c).some((e) => e.p.distanceTo(e0[0].p) < R || e.p.distanceTo(e0[1].p) < R);
  const cands = [...S.chainsByKey.values()].filter((c) => c.part === start.part && !c.closed && !c.virtual && c.length < R && near(c));
  let best = null;
  for (const c of [start, ...cands.filter((c) => c !== start)]) {
    const keys = loopByPath(c, cands);
    if (!keys) continue;
    const m = mergeChains(keys.map((k) => S.chainsByKey.get(k)));
    if (m.length !== 1) continue;
    const ch = m[0], P = ch.pts, n = ch.n;
    const gap = ch.closed ? 0 : Math.hypot(P[0] - P[3 * n - 3], P[1] - P[3 * n - 2], P[2] - P[3 * n - 1]);
    if (gap > Math.min(6, 0.25 * ch.length)) continue;
    const score = (keys.includes(start.key) ? 1e6 : 0) + ch.length;
    if (!best || score > best.score) best = { keys, score };
  }
  return best ? best.keys : null;
}
// fallback: the shortest way round from the clicked piece's end back to its start over edges of the same part, allowing one
// short jump where the loop is open (relief hole at a closed corner: the corner seam breaks its edge). Jumps cost 3x their length.
function loopByPath(start, list) {
  const tol = Math.max(1e-3, S.diag * 1e-6) * 20, JUMP = 4;
  const nodes = [], nodeOf = (p) => { let i = nodes.findIndex((q) => q.distanceTo(p) < tol); if (i < 0) { nodes.push(p.clone()); i = nodes.length - 1; } return i; };
  const adj = new Map(), add = (a, b, w, key) => { (adj.get(a) || adj.set(a, []).get(a)).push({ b, w, key }); };
  let s0 = -1, s1 = -1;
  for (const c of list) {
    const e = chainEnds(c), a = nodeOf(e[0].p), b = nodeOf(e[1].p);
    if (c === start) { s0 = a; s1 = b; continue; }
    add(a, b, c.length, c.key); add(b, a, c.length, c.key);
  }
  if (s0 < 0 || s0 === s1) return null;
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
    const d = nodes[i].distanceTo(nodes[j]);
    if (d <= tol || d >= JUMP || i === s0 || i === s1 || j === s0 || j === s1) continue;
    // never across the metal (e.g. from the top to the bottom edge of the same hole wall)
    if (tester && tester.isInside(nodes[i].clone().add(nodes[j]).multiplyScalar(0.5))) continue;
    add(i, j, 3 * d, null); add(j, i, 3 * d, null);
  }
  const dist = new Map([[s1, 0]]), prev = new Map(), done = new Set();
  for (;;) {
    let u = -1, du = Infinity;
    for (const [k, v] of dist) if (!done.has(k) && v < du) { du = v; u = k; }
    if (u < 0 || u === s0 || du > 6 * start.length + 200) break;
    done.add(u);
    for (const { b, w, key } of adj.get(u) || []) {
      if (prev.get(u) && prev.get(u).key === null && key === null) continue; // no two jumps in a row
      const nd = du + w;
      if (nd < (dist.get(b) ?? Infinity)) { dist.set(b, nd); prev.set(b, { u, key }); }
    }
  }
  if (!prev.has(s0)) return null;
  const keys = [start.key]; let jumps = 0;
  for (let v = s0; v !== s1; v = prev.get(v).u) { const k = prev.get(v).key; if (k === null) jumps++; else keys.push(k); }
  return jumps <= 1 && keys.length > 1 ? keys : null;
}
export function toggleKeys(keys) {
  const w = S.editing.weld;
  const allIn = keys.every((k) => w.chainKeys.includes(k));
  if (allIn) w.chainKeys = w.chainKeys.filter((k) => !keys.includes(k));
  else for (const k of keys) if (!w.chainKeys.includes(k)) w.chainKeys.push(k);
  scheduleRebuild(w);
  hooks.renderEdgeList();
  updateSelectionVisuals();
}
export function addTangent() {
  const w = S.editing && S.editing.weld; if (!w || !w.chainKeys.length) return 0;
  const more = tangentRun(w.chainKeys);
  if (more.length) toggleKeys([...w.chainKeys, ...more]);
  return more.length;
}

export function toggleChain(key) {
  const w = S.editing.weld, i = w.chainKeys.indexOf(key);
  if (i >= 0) w.chainKeys.splice(i, 1); else w.chainKeys.push(key);
  scheduleRebuild(w);
  hooks.renderEdgeList();
  updateSelectionVisuals();
}

/* ------------------------------------------------------------------ welds */
// shop-standard starting sizes in the units the user works in
const INCH_DEFAULTS = { leg1: 6.35, leg2: 6.35, stitchLen: 50.8, pitch: 152.4, tackLen: 12.7, width: 12.7, height: 1.5875, crown: 1.5875, length: 101.6 };
export function unitDefaults(type) {
  const p = defaultParams(type);
  if (isInch()) for (const [k, v] of Object.entries(INCH_DEFAULTS)) if (k in p) p[k] = v;
  return p;
}
export function newWeld(type = 'fillet') {
  const n = S.weldCounter++;
  return { id: n, name: 'W' + n, type, params: unitDefaults(type), reverse: false, flip: false, link: true, color: null, visible: true, dims: true, chainKeys: [], sides: {}, autoDepth: {}, mesh: null, outline: null, stats: null, errors: [], rawDims: [] };
}

export function setWeldType(w, type) {
  const keep = {};
  for (const k of ['leg1', 'leg2', 'equal', 'convex', 'startOff', 'endOff', 'startRef', 'endRef', 'startDim', 'endDim', 'startPlane', 'endPlane', 'trim', 'lenMode', 'length', 'ripple', 'stitch', 'stitchLen', 'pitch', 'pattern', 'angular', 'angCount', 'angEven', 'pitchDeg', 'startDeg', 'angleAt']) if (k in w.params && k in defaultParams(type)) keep[k] = w.params[k];
  w.type = type;
  w.params = { ...unitDefaults(type), ...keep };
  scheduleRebuild(w);
}

const _tgt = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 };
const _ta = new THREE.Vector3(), _tb = new THREE.Vector3(), _tc = new THREE.Vector3();
// outward normal of the closest triangle on any visible part other than `excl`
function nearestNormal(pt, excl, maxD) {
  let best = null, bd = maxD;
  S.parts.forEach((p, i) => {
    if (i === excl || !p.visible) return;
    const geo = p.mesh.geometry;
    if (!geo.boundsTree) return;
    const r = geo.boundsTree.closestPointToPoint(pt, _tgt);
    if (!r || r.distance >= bd) return;
    const idx = geo.index, pos = geo.attributes.position, f = r.faceIndex;
    const ia = idx ? idx.getX(3 * f) : 3 * f, ib = idx ? idx.getX(3 * f + 1) : 3 * f + 1, ic = idx ? idx.getX(3 * f + 2) : 3 * f + 2;
    _ta.fromBufferAttribute(pos, ia); _tb.fromBufferAttribute(pos, ib); _tc.fromBufferAttribute(pos, ic);
    const n = _tb.clone().sub(_ta).cross(_tc.clone().sub(_ta));
    if (n.lengthSq() < 1e-18) return;
    bd = r.distance; best = { n: n.normalize(), d: r.distance, part: i, pt: r.point.clone() };
  });
  return best;
}
function surfDist(pt, only, excl) {
  let best = Infinity;
  S.parts.forEach((p, i) => {
    if (!p.visible || !p.mesh.geometry.boundsTree) return;
    if (only != null ? i !== only : i === excl) return;
    const r = p.mesh.geometry.boundsTree.closestPointToPoint(pt, _tgt);
    if (r && r.distance < best) best = r.distance;
  });
  return best;
}
function faceNormalNear(pt, pi) {
  const p = S.parts[pi];
  if (!p || !p.mesh.geometry.boundsTree) return null;
  const g = p.mesh.geometry, r = p.mesh.geometry.boundsTree.closestPointToPoint(pt, _tgt);
  if (!r) return null;
  const ix = g.index, ps = g.attributes.position, f = r.faceIndex;
  const a = ix.getX(3 * f), b = ix.getX(3 * f + 1), cc = ix.getX(3 * f + 2);
  const A = new THREE.Vector3().fromBufferAttribute(ps, a), B = new THREE.Vector3().fromBufferAttribute(ps, b), C = new THREE.Vector3().fromBufferAttribute(ps, cc);
  return B.sub(A).cross(C.sub(A)).normalize();
}
const _sph = new THREE.Sphere(), _pl = new THREE.Plane(), _bx = new THREE.Box3();
// cut one part's surface with a plane, near a point: returns flat [x1,y1,z1,x2,y2,z2,...] segments
function slicePart(pi, O, m, rad) {
  const p = S.parts[pi];
  if (!p || !p.visible || !p.mesh.geometry.boundsTree) return null;
  const out = [];
  _sph.set(O, rad); _pl.setFromNormalAndCoplanarPoint(m, O);
  const d0 = m.dot(O);
  const V3 = [0, 0, 0];
  p.mesh.geometry.boundsTree.shapecast({
    intersectsBounds: (box) => _sph.intersectsBox(box) && _pl.intersectsBox(box),
    intersectsTriangle: (tri) => {
      const vs = [tri.a, tri.b, tri.c];
      const ds = [m.dot(tri.a) - d0, m.dot(tri.b) - d0, m.dot(tri.c) - d0];
      const pos = ds.map((d) => d >= 0);
      if (pos[0] === pos[1] && pos[1] === pos[2]) return false;
      const pts = [];
      for (let k = 0; k < 3; k++) {
        const i = k, j = (k + 1) % 3;
        if (pos[i] === pos[j]) continue;
        const ip = pos[i] ? i : j, ineg = pos[i] ? j : i;
        const P = vs[ip], Q = vs[ineg], t = ds[ip] / (ds[ip] - ds[ineg]);
        pts.push(P.x + (Q.x - P.x) * t, P.y + (Q.y - P.y) * t, P.z + (Q.z - P.z) * t);
      }
      if (pts.length === 6) {
        const nx = (tri.b.y - tri.a.y) * (tri.c.z - tri.a.z) - (tri.b.z - tri.a.z) * (tri.c.y - tri.a.y);
        const ny = (tri.b.z - tri.a.z) * (tri.c.x - tri.a.x) - (tri.b.x - tri.a.x) * (tri.c.z - tri.a.z);
        const nz = (tri.b.x - tri.a.x) * (tri.c.y - tri.a.y) - (tri.b.y - tri.a.y) * (tri.c.x - tri.a.x);
        const l = Math.hypot(nx, ny, nz) || 1;
        out.push(...pts, nx / l, ny / l, nz / l);
      }
      return false;
    },
  });
  void V3;
  return out;
}
function snapToMetal(pt) {
  let best = Infinity; const out = pt.clone();
  S.parts.forEach((p) => {
    if (!p.visible || !p.mesh.geometry.boundsTree) return;
    const r = p.mesh.geometry.boundsTree.closestPointToPoint(pt, _tgt);
    if (r && r.distance < best) { best = r.distance; out.copy(r.point); }
  });
  return out;
}
function snapPartPt(pt, pi) {
  const p = S.parts[pi];
  if (!p || !p.visible || !p.mesh.geometry.boundsTree) return null;
  const r = p.mesh.geometry.boundsTree.closestPointToPoint(pt, _tgt);
  return r ? r.point.clone() : null;
}
// every vertex of part pi lies within R of the polyline pts (closed: last point joins the first)
function partNear(pi, pts, closed, R) {
  const p = S.parts[pi]; if (!p || !p.mesh) return false;
  const a = p.mesh.geometry.attributes.position.array, n = a.length / 3, m = pts.length / 3, step = Math.max(1, Math.floor(n / 1500)), R2 = R * R;
  const segs = closed ? m : m - 1;
  for (let i = 0; i < n; i += step) {
    const x = a[3 * i], y = a[3 * i + 1], z = a[3 * i + 2];
    let best = Infinity;
    for (let j = 0; j < segs && best > R2; j++) {
      const k = (j + 1) % m, ax = pts[3 * j], ay = pts[3 * j + 1], az = pts[3 * j + 2];
      const dx = pts[3 * k] - ax, dy = pts[3 * k + 1] - ay, dz = pts[3 * k + 2] - az, l2 = dx * dx + dy * dy + dz * dz;
      const t = l2 > 1e-12 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / l2)) : 0;
      const ex = ax + t * dx - x, ey = ay + t * dy - y, ez = az + t * dz - z;
      best = Math.min(best, ex * ex + ey * ey + ez * ez);
    }
    if (best > R2) return false;
  }
  return true;
}
export const weldCtx = (closed = false) => ({ partName: (pi) => (S.parts[pi] ? S.parts[pi].name : ''), partNear, slice: slicePart, snap: snapToMetal, snapPart: snapPartPt, sNormal: faceNormalNear, isInside: tester.isInside, insideParts: (q) => tester.insideObjs(q).map((o) => S.parts.findIndex((p) => p.mesh === o)), castRay: tester.castRay, nearestNormal, sDist: (q, pi) => surfDist(q, pi, -1), bDist: (q, pi) => surfDist(q, null, pi), diag: S.diag, closed, dimOffset: Math.max(6, S.diag * 0.02) });

export function disposeWeldObjects(w) {
  if (w.mesh) { weldGroup.remove(w.mesh); w.mesh.geometry.dispose(); w.mesh.material.dispose(); w.mesh = null; }
  if (w.outline) { weldGroup.remove(w.outline); w.outline.geometry.dispose(); w.outline.material.dispose(); w.outline = null; }
}

export function scheduleRebuild(w) {
  clearTimeout(w._t);
  w._t = setTimeout(() => { rebuildWeld(w); hooks.renderWelds(); hooks.editorStats(); }, 30);
}

export function rebuildWeld(w) {
  disposeWeldObjects(w);
  const chains = w.chainKeys.map((k) => S.chainsByKey.get(k)).filter(Boolean);
  if (!chains.length) { w.stats = null; w.errors = []; w.rawDims = []; updateWeldDims(w); requestRender(); return; }
  let res;
  try {
    // shared joint finder first (looks across the edge at every body, own part included); the old method stays as fallback
    const jf = jointPass(w, chains);
    res = buildWeld(w, jf.chains, weldCtx());
    if (jf.changed) {
      if (!res.geometry) { const old = buildWeld(w, chains, weldCtx()); if (old.geometry) { res = old; res.stats.note = 'joint finder gave no bead – built with the old method'; } }
      else if (jf.notes.length && !res.stats.note) res.stats.note = jf.notes.join(', ');
    }
    if (jf.explain && res.errors.some((e) => e.startsWith('Nothing is welded'))) jf.explain();
    if (jf.reasons.length) res.errors = res.errors.map((e) => (e.startsWith('Nothing is welded') ? `Nothing is welded to this edge: ${jf.reasons[0]} – pick an edge where two parts meet (or use ▱ Between 2 faces)` : e));
    // Flip on an edge with only one open side (the other is buried): keep the bead where it can go, swap the legs instead
    if (w.flip && !res.geometry && res.errors.includes('Weld too short to build')) {
      const p = w.params, t = { ...w, flip: false, sides: {}, params: p.equal ? p : { ...p, leg1: p.leg2, leg2: p.leg1 } };
      const r2 = buildWeld(t, chains, weldCtx());
      if (r2.geometry) { res = r2; res.stats.note = p.equal ? 'Only one side of this edge is open – Flip has nothing to flip to' : 'Only one side of this edge is open – Flip swapped the legs'; }
    }
  }
  catch (err) { console.error(err); w.errors = ['Weld generation failed: ' + err.message]; w.stats = null; w.rawDims = []; updateWeldDims(w); return; }
  w.stats = res.stats; w.errors = [...new Set(res.errors)]; w.rawDims = res.dims;
  if (res.geometry) {
    const mat = new THREE.MeshStandardMaterial({ color: weldColor(w), metalness: 0.35, roughness: 0.35, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    w.mesh = new THREE.Mesh(res.geometry, mat);
    w.mesh.renderOrder = 2;
    const edges = new THREE.EdgesGeometry(res.geometry, 40);
    w.outline = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x000000 }));
    w.outline.renderOrder = 3;
    weldGroup.add(w.mesh, w.outline);
    applyWeldLook(w);
  }
  updateWeldDims(w);
  requestRender();
}

// run the joint finder over the weld's chains: { chains, changed, notes, reasons }
function jointEnv(w) {
  const p = w.params, type = w.type;
  const sizeRef = type === 'groove' ? p.width : type === 'plug' ? 10 : Math.max(p.leg1, p.equal ? p.leg1 : p.leg2);
  const maxD = Math.max(2, type === 'groove' || type === 'plug' ? 0.4 * sizeRef : 0.8 * sizeRef);
  const meshes = S.parts.map((q, pi) => ({ mesh: q.visible ? q.mesh : null, pi }));
  return { maxD, reach: Math.min(8, Math.max(3, maxD, sizeRef)), caster: makeCaster(meshes), names: (pi) => (S.parts[pi] ? `“${S.parts[pi].name}”` : 'another part') };
}
function jointPass(w, chains) {
  const out = { chains, changed: false, notes: [], reasons: [] };
  // groove on an edge that looks across a small gap at its own body (open rolled seam, F-70): cap the opening as modeled
  if (w.type === 'groove' && chains.some((c) => c.selfGap && c.orig)) { out.chains = chains.map((c) => (c.selfGap && c.orig ? c.orig : c)); out.changed = true; return out; }
  if (w.type === 'plug' || w.type === 'groove') return out;
  const ctx = weldCtx(), env = jointEnv(w);
  if (S.settings.jointFinder === false) {
    // old method only: still explain a free edge (only when the build says so)
    out.explain = () => { try { env.caster.withDouble(() => { for (const ch of chains) if (!ch.virtual && !ch.flare && !ch.closed) out.reasons.push(explainFree(ch, env.caster, env.reach, env.names)); }); } catch (err) { console.warn(err); } };
    return out;
  }
  const kinds = [];
  out.chains = chains.map((ch) => {
    try {
      const part = S.parts[ch.part];
      env.isInsideOwn = part && part.mesh ? (part._tester || (part._tester = makeTester(() => [part.mesh]))).isInside : null;
      const r = findJoint(ch, ctx, env);
      kinds.push(r.kind);
      if (r.chain !== ch) { out.changed = true; if (r.note) out.notes.push(r.note); }
      if (r.reason) out.reasons.push(r.reason);
      return r.chain;
    } catch (err) { console.warn('joint finder', err); kinds.push('error'); return ch; }
  });
  // two free outer edges of an open (relieved) corner picked together: weld the corner between their end faces, like
  // Between 2 faces on those faces
  // (also when each edge alone found the other part across the opening: hopper / box corner left open, 1-15 mm, picked by both
  // outer edges - two edges on two parts whose faces look at each other mean the corner between them)
  if (chains.length === 2 && (kinds.every((k) => k === 'free') || (chains[0].part !== chains[1].part && kinds.every((k) => k === 'free' || k === 'gap' || k === 'mate')))) {
    try { const oc = openCornerChain(chains[0], chains[1]); if (oc) { out.chains = [oc]; out.changed = true; out.reasons = []; out.notes.push('open corner filled between the two edges'); } }
    catch (err) { console.warn('open corner', err); }
  }
  out.notes = [...new Set(out.notes)];
  return out;
}

// open corner from its two outer edges: each edge's face that looks toward the other edge, then the Between-2-faces seam
function openCornerChain(a, b) {
  const V3 = (c, i) => new THREE.Vector3(c.pts[3 * i], c.pts[3 * i + 1], c.pts[3 * i + 2]);
  const mid = (c) => { const s = c.length / 2; let i = 0; while (i < c.segN - 1 && c.cum[i + 1] < s) i++; const u = (s - c.cum[i]) / Math.max(1e-9, c.cum[i + 1] - c.cum[i]); return { p: V3(c, i).lerp(V3(c, (i + 1) % c.n), u), i }; };
  const tan = (c) => V3(c, c.n - 1).sub(V3(c, 0)).normalize();
  if (a.closed || b.closed || a.virtual || b.virtual || a.length < 5 || b.length < 5) return null;
  if (Math.abs(tan(a).dot(tan(b))) < 0.97) return null;
  const ma = mid(a), mb = mid(b), ta = tan(a), d = mb.p.clone().sub(ma.p); d.addScaledVector(ta, -d.dot(ta));
  if (d.length() < 0.3 || d.length() > 15) return null;
  const faceOf = (c, m, toward, other = false) => {
    const t = tan(c), nl = new THREE.Vector3(c.nL[3 * m.i], c.nL[3 * m.i + 1], c.nL[3 * m.i + 2]), nr = new THREE.Vector3(c.nR[3 * m.i], c.nR[3 * m.i + 1], c.nR[3 * m.i + 2]);
    const dir = toward.clone().normalize();
    let [n, o] = nl.dot(dir) >= nr.dot(dir) ? [nl, nr] : [nr, nl];
    if (n.dot(dir) < 0.5) return null;
    if (other) [n, o] = [o, n];
    const u = n.clone().cross(t).normalize(); if (u.dot(o) > 0) u.negate();
    const q = m.p.clone().addScaledVector(u, 0.4), part = S.parts[c.part];
    const idx = part.indexArr, pos = part.positions, nT = idx ? idx.length / 3 : pos.length / 9, tri = new THREE.Triangle(), cp = new THREE.Vector3(), tn = new THREE.Vector3();
    let best = -1, bd = 0.05;
    for (let k = 0; k < nT; k++) {
      const vi = (j) => (idx ? idx[3 * k + j] : 3 * k + j);
      tri.a.fromArray(pos, 3 * vi(0)); tri.b.fromArray(pos, 3 * vi(1)); tri.c.fromArray(pos, 3 * vi(2));
      tri.getNormal(tn); if (tn.dot(n) < 0.98) continue;
      tri.closestPointToPoint(q, cp); const dd = cp.distanceTo(q); if (dd < bd) { bd = dd; best = k; }
    }
    return best < 0 ? null : { tris: faceTrisOf(part, best), point: q.toArray(), n };
  };
  let fa = faceOf(a, ma, d), fb = faceOf(b, mb, d.clone().negate());
  if (!fa || !fb) return null;
  // the faces that look at each other are parallel (end faces of a corner left open along the mitre plane, hopper / box): no
  // line where they meet - the corner is where the two OUTER faces (the edges' other faces) meet
  if (fa.n.dot(fb.n) < -0.9) { fa = faceOf(a, ma, d, true); fb = faceOf(b, mb, d.clone().negate(), true); if (!fa || !fb) return null; }
  const r = faceFaceChain(fa.tris, fb.tris, a.part, { diag: S.diag, clickA: fa.point, clickB: fb.point });
  if (r.error || !r.chain) return null;
  r.chain.key = 'oc:' + a.key + '+' + b.key;
  return r.chain;
}

export function dimText(kind, v) {
  const f = (x) => (isInch() ? fmtNum(x) + '"' : fmtNum(x));
  return { start: 'S ' + f(v), end: 'E ' + f(v), length: 'L ' + f(v), stitch: f(v), tack: f(v), pitch: 'P ' + f(v), dia: 'Ø' + f(v), slot: 'L ' + f(v), locate: f(v) }[kind] || f(v);
}
const dimTitle = { start: 'Start location (from reference)', end: 'End location (to reference)', length: 'Weld length', stitch: 'Stitch length', tack: 'Tack length', pitch: 'Pitch (start to start)', dia: 'Plug diameter', slot: 'Slot length', locate: 'Distance from reference point' };

export function updateWeldDims(w) {
  const items = (w.rawDims || []).map((d) => ({ a: d.a, b: d.b, poly: d.poly, offA: d.offA, offB: d.offB, text: d.deg != null ? 'P ' + (Math.round(d.deg * 100) / 100) + '°' : dimText(d.kind, d.value), title: d.deg != null ? 'Spacing (degrees, start to start)' : dimTitle[d.kind] }));
  dimLayer.set('w' + w.id, items, { color: S.settings.dim, visible: w.visible && w.dims });
}

export function refreshAllDims() {
  for (const w of S.welds) updateWeldDims(w);
  S.measures.forEach((m, i) => setMeasureDim(i, m));
  if (S.editing && !S.welds.includes(S.editing.weld)) updateWeldDims(S.editing.weld);
  requestRender();
}

export function setWeldVisible(w, v) { w.visible = v; applyWeldLook(w); dimLayer.setVisible('w' + w.id, v && w.dims); requestRender(); }
export function setWeldDims(w, v) { w.dims = v; dimLayer.setVisible('w' + w.id, v && w.visible); }

export function removeWeld(w) {
  clearTimeout(w._t);
  disposeWeldObjects(w); dimLayer.remove('w' + w.id);
  const i = S.welds.indexOf(w); if (i >= 0) S.welds.splice(i, 1);
  requestRender();
}

export function duplicateWeld(w) {
  const c = newWeld(w.type);
  Object.assign(c, { params: clone(w.params), reverse: w.reverse, flip: w.flip, link: w.link, color: w.color, chainKeys: [...w.chainKeys], sides: clone(w.sides), autoDepth: clone(w.autoDepth), name: w.name + ' copy' });
  S.welds.push(c); rebuildWeld(c);
  return c;
}

export function focusWeld(w) {
  const chains = w.chainKeys.map((k) => S.chainsByKey.get(k)).filter(Boolean);
  const box = new THREE.Box3();
  if (w.mesh) { w.mesh.geometry.computeBoundingBox(); box.union(w.mesh.geometry.boundingBox); }
  for (const ch of chains) for (let i = 0; i < ch.n; i++) box.expandByPoint(_v.set(ch.pts[3 * i], ch.pts[3 * i + 1], ch.pts[3 * i + 2]));
  focusBox(box);
}

export function serializeWeld(w) {
  return {
    name: w.name, type: w.type, params: clone(w.params), reverse: w.reverse, flip: w.flip, link: w.link, color: w.color, visible: w.visible, dims: w.dims,
    chains: w.chainKeys.map((k) => { const c = S.chainsByKey.get(k); return { key: k, sig: chainSig(c), virt: c.virtual ? chainToJSON(c) : undefined }; }),
    sides: clone(w.sides), autoDepth: clone(w.autoDepth),
  };
}

export function restoreWeld(w, d) {
  Object.assign(w, { name: d.name, type: d.type, params: clone(d.params), reverse: d.reverse, flip: d.flip, link: d.link !== false, color: d.color, visible: d.visible, dims: d.dims, sides: clone(d.sides || {}), autoDepth: clone(d.autoDepth || {}) });
  w.chainKeys = d.chains.map((c) => c.key);
}

/* ---------------------------------------------------------------- measure */
async function measureClick(e) {
  const sp = pickPoint(e.clientX, e.clientY);
  if (!sp) return;
  const p = sp.point.clone();
  if (!S.measureTmp) { S.measureTmp = p; hooks.hint(); }
  else {
    S.measures.push({ a: S.measureTmp.toArray(), b: p.toArray() });
    S.measureTmp = null;
    setMeasureDim(S.measures.length - 1, S.measures[S.measures.length - 1]);
    hooks.renderMeasures(); hooks.hint();
  }
}
export function setMeasureDim(i, m) {
  const a = new THREE.Vector3(...m.a), b = new THREE.Vector3(...m.b);
  const d = a.distanceTo(b);
  dimLayer.set('m' + i, [{ a: m.a, b: m.b, text: dimText('stitch', d), title: `Δx ${fmt(Math.abs(a.x - b.x))}  Δy ${fmt(Math.abs(a.y - b.y))}  Δz ${fmt(Math.abs(a.z - b.z))}` }], { color: '#7dff9b', visible: true });
}
export function removeMeasure(i) {
  S.measures.forEach((_, k) => dimLayer.remove('m' + k));
  S.measures.splice(i, 1);
  S.measures.forEach((m, k) => setMeasureDim(k, m));
  hooks.renderMeasures();
}

/* --------------------------------------------------------- project / export */
export function serializeProject() {
  const st = clone(S.settings);
  return {
    app: 'weld-visualizer', version: 1, model: S.fileName,
    parts: S.parts.map((p) => ({ name: p.name, color: p.colorOverride, visible: p.visible })),
    settings: st, welds: S.welds.map(serializeWeld), measures: clone(S.measures),
  };
}

export function loadProject(data) {
  if (!S.parts.length) { notify('Open the model first, then load the project file.'); return; }
  if (data.app !== 'weld-visualizer') { notify('This is not a Weld Visualizer project file.'); return; }
  const bySig = new Map();
  for (const ch of S.chainsByKey.values()) bySig.set(chainSig(ch), ch.key);
  for (const w of [...S.welds]) removeWeld(w);
  S.measures.forEach((_, k) => dimLayer.remove('m' + k)); S.measures = [];
  Object.assign(S.settings, data.settings || {});
  units.mode = S.settings.units || 'mm';
  data.parts?.forEach((p, i) => { if (S.parts[i] && S.parts[i].name === p.name) { S.parts[i].colorOverride = p.color; S.parts[i].visible = p.visible !== false; } });
  let lost = 0;
  for (const d of data.welds || []) {
    const w = newWeld(d.type);
    restoreWeld(w, d);
    const keys = [];
    for (const c of d.chains) {
      if (c.virt) { keys.push(addVirtualChain(chainFromJSON(c.virt))); continue; }
      const direct = S.chainsByKey.get(c.key);
      if (direct && chainSig(direct) === c.sig) keys.push(c.key);
      else if (bySig.has(c.sig)) keys.push(bySig.get(c.sig));
      else lost++;
    }
    w.chainKeys = keys;
    S.weldCounter = Math.max(S.weldCounter, w.id + 1);
    S.welds.push(w); rebuildWeld(w);
  }
  S.measures = data.measures || [];
  applyAppearance();
  hooks.renderParts(); hooks.renderWelds(); hooks.renderMeasures(); hooks.renderAppearance();
  if (lost) notify(`${lost} edge reference(s) could not be matched – was the model changed?`);
}

export function weldSummary(w) {
  const p = w.params;
  const legs = () => (p.equal ? fmt(p.leg1) : `${fmt(p.leg1)}×${fmt(p.leg2)}`);
  switch (w.type) {
    case 'fillet': return `${legs()} fillet`;
    case 'stitch': return p.angular ? `${legs()} stitch ${Math.max(1, Math.round(p.angCount || 2))}× ${fmt(p.stitchLen)} @ ${Math.round((p.angEven !== false ? 360 / Math.max(1, Math.round(p.angCount || 2)) : p.pitchDeg) * 100) / 100}°` : `${legs()} stitch ${fmt(p.stitchLen)} @ ${fmt(p.pitch)}`;
    case 'tack': return `${legs()} tack, ${fmt(p.tackLen)} long`;
    case 'plug': return `${w.stats?.info || ''} plug ${p.fill}%`.trim();
    case 'groove': return `groove cap ${fmt(p.width)} wide`;
  }
  return w.type;
}

export function weldCSV() {
  const rows = [['Weld', 'Type', 'Size', 'Edges', 'Beads', 'Total length (mm)', 'Total length (in)', 'Field weld']];
  for (const w of S.welds) {
    const L = w.stats ? w.stats.totalLen : 0;
    rows.push([w.name, w.type, weldSummary(w), w.chainKeys.length, w.stats ? w.stats.count : 0, L.toFixed(1), (L / 25.4).toFixed(2), w.params.field ? 'yes' : '']);
  }
  return rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
}

// Watertight weld solids (back faces added), optionally rotated back to the CAD's own Z-up frame
function collectSolids() {
  const out = [];
  const toCad = S.settings.importUp === 'Z';
  for (const w of S.welds) {
    const chains = w.chainKeys.map((k) => S.chainsByKey.get(k)).filter(Boolean);
    if (!chains.length) continue;
    const bw = { ...w, params: { ...w.params }, sides: { ...w.sides }, autoDepth: { ...w.autoDepth } };
    const r = buildWeld(bw, chains, weldCtx(true));
    if (!r.geometry) continue;
    const pos = Float32Array.from(r.geometry.attributes.position.array);
    if (toCad) for (let k = 0; k < pos.length; k += 3) { const y = pos[k + 1], z = pos[k + 2]; pos[k + 1] = -z; pos[k + 2] = y; }
    const col = new THREE.Color(weldColor(w));
    out.push({ name: w.name, color: [col.r, col.g, col.b], pos, idx: Uint32Array.from(r.geometry.index.array) });
  }
  return out;
}

export function exportWelds(fmtName) {
  const base = (S.fileName || 'model').replace(/\.[^.]+$/, '') + '_welds';
  if (fmtName === 'glb') return exportGLB(base);
  const solids = collectSolids();
  if (!solids.length) { notify('No welds to export yet.'); return; }
  if (fmtName === 'step') download(base + '.step', writeSTEP(solids, { name: base }), 'application/step');
  else if (fmtName === 'stl') download(base + '.stl', new Blob([writeSTL(solids)], { type: 'model/stl' }));
  else if (fmtName === 'obj') download(base + '_obj.zip', new Blob([writeOBJZip(solids)], { type: 'application/zip' }));
  else if (fmtName === '3mf') download(base + '.3mf', new Blob([write3MF(solids)], { type: 'model/3mf' }));
}

function exportGLB(base) {
  const g = new THREE.Group();
  const add = (o) => g.add(o);
  for (const p of S.parts) if (p.visible) { const m = new THREE.Mesh(p.mesh.geometry, new THREE.MeshStandardMaterial({ color: p.mesh.material.color, metalness: 0.2, roughness: 0.6 })); m.name = p.name; add(m); }
  for (const w of S.welds) if (w.mesh && w.visible) { const m = new THREE.Mesh(w.mesh.geometry, new THREE.MeshStandardMaterial({ color: weldColor(w), metalness: 0.35, roughness: 0.35, side: THREE.DoubleSide })); m.name = w.name; add(m); }
  if (S.settings.importUp === 'Z') g.rotation.x = Math.PI / 2; // back to the CAD frame (Z-up)
  g.updateMatrixWorld(true);
  new GLTFExporter().parse(g, (buf) => download(base.replace(/_welds$/, '') + '_welds.glb', new Blob([buf], { type: 'model/gltf-binary' })), (e) => notify('GLB export failed: ' + e.message), { binary: true });
}

export function screenshot() {
  renderer.render(scene, camera);
  const c = document.createElement('canvas');
  c.width = canvas.width; c.height = canvas.height;
  const g = c.getContext('2d');
  g.drawImage(canvas, 0, 0);
  const k = canvas.width / W;
  g.font = `${600} ${12 * k}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const l of dimLayer.screenLabels()) {
    const tw = g.measureText(l.text).width + 10 * k, th = 18 * k, x = l.x * k, y = l.y * k;
    g.fillStyle = 'rgba(10,12,16,0.85)'; g.strokeStyle = l.color; g.lineWidth = k;
    g.beginPath(); g.roundRect(x - tw / 2, y - th / 2, tw, th, 4 * k); g.fill(); g.stroke();
    g.fillStyle = l.color; g.fillText(l.text, x, y);
  }
  c.toBlob((b) => download('weld-view.png', b), 'image/png');
}

export { TYPE_DEFAULTS, THEMES };
