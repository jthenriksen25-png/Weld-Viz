import * as THREE from 'three';

// Dimension lines (extension + dimension line) in the scene and HTML labels on top.
export class DimLayer {
  constructor(scene, root, requestRender) {
    this.scene = scene; this.root = root; this.req = requestRender;
    this.groups = new Map();
  }
  set(id, items, { color = '#ffffff', visible = true } = {}) {
    this.remove(id);
    if (!items.length) return;
    const pos = [];
    const labels = [];
    for (const it of items) {
      let pts;
      if (it.poly && it.poly.length) {
        const P = it.poly.map((q) => new THREE.Vector3(...q));
        pts = [new THREE.Vector3(...it.a), ...P, new THREE.Vector3(...it.b)];
        // skip the extension line when the end sits on the polyline anyway
      } else {
        const a = new THREE.Vector3(...it.a), b = new THREE.Vector3(...it.b);
        const oa = it.offA ? new THREE.Vector3(...it.offA) : new THREE.Vector3();
        const ob = it.offB ? new THREE.Vector3(...it.offB) : new THREE.Vector3();
        pts = [a, a.clone().add(oa), b.clone().add(ob), b];
      }
      for (let i = 0; i + 1 < pts.length; i++) pos.push(...pts[i].toArray(), ...pts[i + 1].toArray());
      // label at the arc midpoint of the dimension path (excluding extension lines when polyline)
      const core = it.poly && it.poly.length ? pts.slice(1, -1) : pts.slice(1, 3);
      let tot = 0; for (let i = 0; i + 1 < core.length; i++) tot += core[i].distanceTo(core[i + 1]);
      let mid = core[0].clone(), acc = 0;
      for (let i = 0; i + 1 < core.length; i++) { const l = core[i].distanceTo(core[i + 1]); if (acc + l >= tot / 2) { mid = core[i].clone().lerp(core[i + 1], l > 0 ? (tot / 2 - acc) / l : 0); break; } acc += l; }
      const el = document.createElement('div');
      el.className = 'dimlabel';
      el.textContent = it.text;
      if (it.title) el.title = it.title;
      el.style.color = color;
      el.style.borderColor = color;
      this.root.append(el);
      labels.push({ el, mid, text: it.text });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true }));
    lines.renderOrder = 998;
    lines.frustumCulled = false;
    this.scene.add(lines);
    const grp = { lines, labels, visible };
    this.groups.set(id, grp);
    this.setVisible(id, visible);
  }
  setVisible(id, v) {
    const g = this.groups.get(id); if (!g) return;
    g.visible = v; g.lines.visible = v;
    g.labels.forEach((l) => (l.el.style.display = v ? '' : 'none'));
    this.req();
  }
  remove(id) {
    const g = this.groups.get(id); if (!g) return;
    this.scene.remove(g.lines); g.lines.geometry.dispose(); g.lines.material.dispose();
    g.labels.forEach((l) => l.el.remove());
    this.groups.delete(id);
  }
  clear() { [...this.groups.keys()].forEach((k) => this.remove(k)); }
  update(camera, w, hgt) {
    const v = new THREE.Vector3();
    for (const g of this.groups.values()) {
      if (!g.visible) continue;
      for (const l of g.labels) {
        v.copy(l.mid).project(camera);
        const behind = v.z > 1 || v.z < -1;
        l.el.style.visibility = behind ? 'hidden' : 'visible';
        l.el.style.transform = `translate(${((v.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-v.y * 0.5 + 0.5) * hgt).toFixed(1)}px) translate(-50%,-50%)`;
        l._sx = (v.x * 0.5 + 0.5) * w; l._sy = (-v.y * 0.5 + 0.5) * hgt; l._behind = behind;
      }
    }
  }
  // for PNG export: [{text,x,y,color}]
  screenLabels() {
    const out = [];
    for (const g of this.groups.values()) if (g.visible) for (const l of g.labels) if (!l._behind) out.push({ text: l.text, x: l._sx, y: l._sy, color: l.el.style.color });
    return out;
  }
}
