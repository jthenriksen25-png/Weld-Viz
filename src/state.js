import { units } from './util.js';

export const THEMES = {
  weldpop: { label: 'Weld Pop – neutral parts, bright welds', colorMode: 'uniform', uniformColor: '#7f8995', opacity: 1, bg: '#1b1f27', edgeColor: '#0c0e12', dim: '#ffffff',
    weldColors: { fillet: '#ff6a00', stitch: '#ffc400', tack: '#ff2d95', plug: '#00d4ff', groove: '#9dff00' } },
  original: { label: 'Original CAD colors', colorMode: 'original', uniformColor: '#9aa3ad', opacity: 1, bg: '#262b33', edgeColor: '#0f1115', dim: '#ffffff',
    weldColors: { fillet: '#ff6a00', stitch: '#ffc400', tack: '#ff2d95', plug: '#00d4ff', groove: '#9dff00' } },
  ghost: { label: 'Ghost parts – see the welds through', colorMode: 'uniform', uniformColor: '#8fa7c2', opacity: 0.25, bg: '#0e141d', edgeColor: '#7f9cc0', dim: '#e8f1ff',
    weldColors: { fillet: '#ff7a1a', stitch: '#ffd23f', tack: '#ff4fa8', plug: '#27e0ff', groove: '#b4ff3c' } },
  print: { label: 'Light / print', colorMode: 'uniform', uniformColor: '#c9ced6', opacity: 1, bg: '#ffffff', edgeColor: '#3a3f47', dim: '#10151c',
    weldColors: { fillet: '#e5381c', stitch: '#e08a00', tack: '#c2008a', plug: '#0a7bd8', groove: '#2e9e1f' } },
};

export const clone = (o) => JSON.parse(JSON.stringify(o));

export const S = {
  parts: [],
  tree: null,
  welds: [],
  measures: [],
  chainsByKey: new Map(),
  fileName: '',
  weldCounter: 1,
  editing: null,      // {weld, isNew, backup}
  tool: null,         // 'measure'
  measureTmp: null,
  facePick: null,     // {step:1|2, a:{part,tris,idx}}
  virtual: new Map(),
  faceCounter: 1,
  pickRef: null,      // 'startRef' | 'endRef'
  diag: 100,
  settings: {
    theme: 'weldpop',
    ...clone(THEMES.weldpop),
    edges: true, outline: true, xrayPick: false, swMouse: true, jointFinder: true,
    edgeAngle: 30, importUp: 'Y', importUnits: 'mm', quality: 'normal', units: 'mm',
  },
};

export const hooks = {
  renderParts() {}, renderWelds() {}, renderEditor() {}, renderEdgeList() {}, renderMeasures() {},
  renderAppearance() {}, hint() {}, busy() {}, idle() {}, editorStats() {}, editWeld() {},
};

export function setUnits(u) { units.mode = u; S.settings.units = u; try { localStorage.setItem('weldviz.units', u); } catch (e) { /* storage unavailable */ } }
try { const u = localStorage.getItem('weldviz.units'); if (u === 'mm' || u === 'in' || u === 'frac') { units.mode = u; S.settings.units = u; } } catch (e) { /* storage unavailable */ }
export const weldColor = (w) => w.color || S.settings.weldColors[w.type];
