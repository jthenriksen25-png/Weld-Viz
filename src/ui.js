import { S, THEMES, hooks, clone, weldColor, setUnits } from './state.js';
import * as core from './core.js';
import { WELD_TYPES } from './engine.js';
import { h, units, fmt, fmtNum, fmtInput, parseLen, isInch, unitLabel, round, presetLabel, download } from './util.js';

const $ = (s, r = document) => r.querySelector(s);
const fill = (el, ...kids) => el.replaceChildren(...kids.flat(2).filter((k) => k != null && k !== false));

/* ================================================================== layout */
export function buildUI() {
  const top = $('#top');
  top.append(
    h('span', { class: 'brand' }, 'Weld', h('b', {}, 'Viz')),
    h('button', { class: 'primary', onClick: () => $('#fileInput').click() }, 'Open model…'),
    h('button', { onClick: () => core.openDemo() }, 'Demo'),
    h('span', { class: 'sep' }),
    h('button', { onClick: () => { const d = core.serializeProject(); download((S.fileName || 'model').replace(/\.[^.]+$/, '') + '.weldviz.json', JSON.stringify(d, null, 1), 'application/json'); } }, 'Save project'),
    h('button', { onClick: () => $('#projInput').click() }, 'Load project'),
    h('span', { class: 'sep' }),
    h('select', { id: 'exportSel', title: 'Weld solids are exported as watertight solids in the CAD orientation', onChange: (e) => {
      const v = e.target.value; e.target.value = '';
      if (v === 'csv') download('weld-schedule.csv', core.weldCSV(), 'text/csv');
      else if (v === 'png') core.screenshot();
      else if (v) core.exportWelds(v);
    } },
      h('option', { value: '' }, 'Export…'),
      h('optgroup', { label: 'Weld solids' },
        h('option', { value: 'step' }, 'STEP (.step) – solids, colored'),
        h('option', { value: 'stl' }, 'STL (.stl)'),
        h('option', { value: 'obj' }, 'OBJ + MTL (.zip)'),
        h('option', { value: '3mf' }, '3MF (.3mf) – colored')),
      h('optgroup', { label: 'Assembly + welds' }, h('option', { value: 'glb' }, 'GLB (.glb) – colored')),
      h('optgroup', { label: 'Other' }, h('option', { value: 'csv' }, 'Weld schedule (CSV)'), h('option', { value: 'png' }, 'Screenshot (PNG)'))),
    h('span', { class: 'sp' }),
    h('span', { class: 'mut' }, 'Units'),
    h('select', { id: 'unitSel', onChange: (e) => { setUnits(e.target.value); core.refreshAllDims(); renderAll(); } },
      h('option', { value: 'mm' }, 'mm'), h('option', { value: 'in' }, 'in (decimal)'), h('option', { value: 'frac' }, 'in (fraction)')),
  );
  const vt = $('#viewtools');
  for (const [k, l] of [['iso', 'Iso'], ['front', 'Front'], ['top', 'Top'], ['right', 'Right'], ['fit', 'Fit']]) vt.append(h('button', { onClick: () => core.setView(k === 'fit' ? 'iso' : k) }, l));
  vt.append(h('button', { id: 'dimsAll', title: 'Show / hide the dimensions of all welds', onClick: () => { const on = !S.welds.some((w) => w.dims); S.welds.forEach((w) => core.setWeldDims(w, on)); renderWelds(); } }, '↔ Dims'));

  hooks.renderParts = renderParts; hooks.renderWelds = renderWelds; hooks.renderEditor = renderEditor;
  hooks.renderEdgeList = renderEdgeList; hooks.renderMeasures = renderMeasures; hooks.renderAppearance = renderAppearance;
  hooks.toast = toast;
  hooks.hint = renderHint; hooks.editorStats = editorStats; hooks.statsLine = statsLine; hooks.editWeld = editWeld;
  hooks.busy = (msg) => { const o = $('#overlay'); o.hidden = false; o.replaceChildren(h('div', { class: 'card' }, h('h2', {}, 'Working…'), h('p', {}, msg))); };
  hooks.idle = () => { $('#overlay').hidden = true; };

  const left = $('#left');
  left.append(secModel(), secWelds(), secDims(), secAppearance());
  $('#unitSel').value = units.mode;
  showWelcome();
  renderAll();
}

let toastT = null;
export function toast(msg, kind = '') {
  let el = $('#toast');
  if (!el) { el = h('div', { id: 'toast' }); $('#view').append(el); }
  el.className = kind; el.textContent = msg; el.style.display = 'block';
  clearTimeout(toastT); toastT = setTimeout(() => { el.style.display = 'none'; }, Math.max(3500, msg.length * 60));
}

export function showWelcome() {
  const o = $('#overlay'); o.hidden = false;
  o.replaceChildren(h('div', { class: 'card' },
    h('h2', {}, 'Weld Visualizer'),
    h('p', {}, 'Drop a STEP assembly here (SolidWorks: File ▸ Save As ▸ STEP AP214, assembly), or open STL / OBJ / GLB.'),
    h('p', { class: 'small' }, 'Then: + Add weld ▸ pick the type ▸ click the edges (Shift+click goes all the way round rounded corners) ▸ set the size. Units: mm, decimal or fractional inch (top right). Everything runs locally in your browser.'),
    h('div', { class: 'row' },
      h('button', { class: 'primary', onClick: () => $('#fileInput').click() }, 'Open model…'),
      h('button', { onClick: () => core.openDemo() }, 'Try demo assembly'))));
}

export function renderAll() { renderParts(); renderWelds(); renderEditor(); renderMeasures(); renderAppearance(); renderHint(); }

const sec = (title, body, open = true) => { const d = h('details', { class: 'sec' }, h('summary', {}, title), h('div', { class: 'body' }, body)); if (open) d.open = true; return d; };

/* ================================================================== model */
let partsBox, modelInfo;
function secModel() {
  modelInfo = h('div', { class: 'mut small', id: 'modelInfo' }, 'No model loaded');
  partsBox = h('div', { class: 'tree' });
  const opt = h('div', {},
    h('div', { class: 'row' }, h('label', { class: 'l' }, 'Up axis'),
      h('select', { onChange: (e) => (S.settings.importUp = e.target.value) }, h('option', { value: 'Y' }, 'Y (SolidWorks)'), h('option', { value: 'Z' }, 'Z up'))),
    h('div', { class: 'row' }, h('label', { class: 'l' }, 'STL/OBJ units'),
      h('select', { onChange: (e) => (S.settings.importUnits = e.target.value) }, ['mm', 'cm', 'm', 'in'].map((u) => h('option', { value: u }, u)))),
    h('div', { class: 'row' }, h('label', { class: 'l' }, 'STEP mesh quality'),
      h('select', { onChange: (e) => (S.settings.quality = e.target.value) },
        h('option', { value: 'fast' }, 'Fast'), h('option', { value: 'normal', selected: true }, 'Normal'), h('option', { value: 'fine' }, 'Fine'))),
    h('div', { class: 'note' }, 'Applies to the next file you open. Native .sldasm can’t be read in a browser – save the assembly as STEP.'));
  return sec('Model', [modelInfo,
    h('div', { class: 'row' },
      h('button', { onClick: () => { S.parts.forEach((p) => (p.visible = true)); core.applyAppearance(); renderParts(); } }, 'Show all'),
      h('button', { onClick: () => { S.parts.forEach((p) => (p.visible = false)); core.applyAppearance(); renderParts(); } }, 'Hide all'),
      h('button', { title: 'Hide parts that have no weld on them', onClick: () => { const used = new Set(S.welds.flatMap((w) => w.chainKeys.map((k) => +k.split(':')[0]))); S.parts.forEach((p, i) => (p.visible = used.has(i))); core.applyAppearance(); renderParts(); } }, 'Welded only')),
    partsBox, h('details', {}, h('summary', { class: 'mut small' }, 'Import options'), opt)]);
}

function collect(node) { return [...node.parts, ...node.children.flatMap(collect)]; }
function renderParts() {
  if (!partsBox) return;
  modelInfo.textContent = S.parts.length ? `${S.fileName} · ${S.parts.length} part(s) · ${S.edgeCount ?? 0} edge chains` : 'No model loaded';
  partsBox.replaceChildren();
  if (!S.parts.length) return;
  const leaf = (pi, label) => {
    const p = S.parts[pi]; if (!p) return null;
    return h('div', { class: 'prow' },
      h('input', { type: 'checkbox', checked: p.visible, onChange: (e) => { p.visible = e.target.checked; core.applyAppearance(); } }),
      h('input', { type: 'color', value: core.partColor(p), title: 'Part color', onInput: (e) => { p.colorOverride = e.target.value; core.applyAppearance(); } }),
      h('span', { title: p.name }, label || p.name),
      p.colorOverride ? h('button', { class: 'ghost', title: 'Reset color', onClick: () => { p.colorOverride = null; core.applyAppearance(); renderParts(); } }, '↺') : null);
  };
  const node = (n) => {
    const kids = n.children.map(node).filter(Boolean);
    const own = n.parts.map((pi) => leaf(pi, n.parts.length === 1 && !n.children.length ? n.name || null : null));
    if (!kids.length && own.length === 1 && !n.flat) return own[0];
    const ids = collect(n);
    const all = ids.every((i) => S.parts[i]?.visible);
    const d = h('details', {},
      h('summary', {}, h('input', { type: 'checkbox', checked: all, onClick: (e) => e.stopPropagation(), onChange: (e) => { ids.forEach((i) => S.parts[i] && (S.parts[i].visible = e.target.checked)); core.applyAppearance(); renderParts(); } }),
        h('span', {}, `${n.name || 'Assembly'} (${ids.length})`)),
      h('div', { class: 'kids' }, kids, own));
    d.open = true;
    return d;
  };
  if (S.tree.flat) S.parts.forEach((_, i) => partsBox.append(leaf(i)));
  else partsBox.append(node(S.tree));
}

/* ================================================================== welds */
let weldsBox;
function secWelds() {
  weldsBox = h('div', {});
  return sec('Welds', [
    h('div', { class: 'row' }, h('button', { class: 'primary grow', id: 'addWeld', onClick: startAdd }, '+ Add weld')),
    weldsBox,
    h('div', { class: 'note' }, 'Tip: click a weld in the 3D view to edit it.'),
  ]);
}

function renderWelds() {
  if (!weldsBox) return;
  weldsBox.replaceChildren();
  $('#addWeld').disabled = !S.parts.length;
  if (!S.welds.length) weldsBox.append(h('div', { class: 'mut small' }, S.parts.length ? 'No welds yet.' : 'Open a model first.'));
  for (const w of S.welds) {
    const editing = S.editing && S.editing.weld === w;
    const st = w.stats;
    weldsBox.append(h('div', { class: 'weld' + (editing ? ' editing' : '') },
      h('div', { class: 'wtop' },
        h('span', { class: 'dot', style: { background: weldColor(w) } }),
        h('div', { class: 't', onClick: () => editWeld(w) }, h('b', {}, `${w.name} · ${core.weldSummary(w)}`),
          h('span', {}, `${w.chainKeys.length} edge(s)` + (st ? ` · ${st.count} bead(s) · ${fmt(st.totalLen)}` : '') + (w.errors.length ? ' · ⚠ ' + w.errors[0] : '')))),
      h('div', { class: 'wb' },
        h('button', { title: 'Edit', onClick: () => editWeld(w) }, '✎ Edit'),
        h('button', { title: 'Zoom to weld', onClick: () => core.focusWeld(w) }, '◎'),
        h('button', { title: w.visible ? 'Hide' : 'Show', class: w.visible ? '' : 'on', onClick: () => { core.setWeldVisible(w, !w.visible); renderWelds(); } }, w.visible ? '👁' : '✕'),
        h('button', { title: 'Show dimensions', class: w.dims ? 'on' : '', onClick: () => { core.setWeldDims(w, !w.dims); renderWelds(); } }, '↔'),
        h('button', { title: 'Duplicate', onClick: () => { core.duplicateWeld(w); renderWelds(); } }, '⧉'),
        h('button', { title: 'Delete', class: 'danger', onClick: () => { if (editing) finishEdit(false); core.removeWeld(w); renderWelds(); } }, '🗑'))));
  }
}

/* ----- add / edit flow */
function startAdd() {
  if (S.editing && !finishEdit(true)) return;
  stopMeasure();
  const w = core.newWeld('fillet');
  S.welds.push(w);
  S.editing = { weld: w, isNew: true, backup: null };
  afterEditChange();
}
function editWeld(w) {
  if (S.editing && S.editing.weld === w) return;
  if (S.editing && !finishEdit(true)) return;
  stopMeasure();
  S.editing = { weld: w, isNew: false, backup: core.serializeWeld(w) };
  afterEditChange();
}
function finishEdit(commit) {
  const e = S.editing; if (!e) return true;
  if (commit && !e.weld.chainKeys.length) { const m = $('#emsg'); if (m) m.textContent = 'Select at least one edge, or press Cancel.'; return false; }
  if (!commit) {
    if (e.isNew) core.removeWeld(e.weld);
    else { core.restoreWeld(e.weld, e.backup); core.rebuildWeld(e.weld); }
  }
  S.editing = null; S.pickRef = null; S.pickPlane = null; if (S.facePick) { S.facePick = null; core.cancelFacePick(); }
  core.setHover(null);
  afterEditChange();
  return true;
}
function afterEditChange() {
  core.updateSelectionVisuals(); renderEditor(); renderWelds(); renderHint(); renderMeasures();
}

/* ----- editor panel */
const PRE = {
  leg: [[3, 4, 5, 6, 8, 10, 12, 16], [1 / 8, 3 / 16, 1 / 4, 5 / 16, 3 / 8, 1 / 2, 5 / 8, 3 / 4]],
  stitchLen: [[25, 40, 50, 75, 100], [1, 1.5, 2, 3, 4]],
  pitch: [[75, 100, 150, 200, 300], [3, 4, 6, 8, 12]],
  tackLen: [[8, 10, 12, 15, 20, 25], [1 / 4, 3 / 8, 1 / 2, 5 / 8, 3 / 4, 1]],
  width: [[6, 8, 10, 12, 16, 20], [1 / 4, 3 / 8, 1 / 2, 5 / 8, 3 / 4]],
  height: [[0, 1, 1.5, 2, 3], [0, 1 / 32, 1 / 16, 3 / 32, 1 / 8]],
  crown: [[0, 1.5, 3], [0, 1 / 16, 1 / 8]],
  off: [[0, 5, 10, 15, 25, 50], [0, 1 / 4, 1 / 2, 1, 2]],
  length: [[25, 50, 100, 150, 200], [1, 2, 4, 6, 8]],
};
const presets = (k) => (isInch() ? PRE[k][1].map((v) => v * 25.4) : PRE[k][0]);
const HOW = {
  fillet: 'Click the edge where the two parts meet. Shift+click also picks up edges that continue smoothly (round corners).',
  stitch: 'Click the edge where the two parts meet. Shift+click also picks up edges that continue smoothly (round corners).',
  tack: 'Click the edge(s) to tack.',
  plug: 'Click the edge of a hole or slot – the whole loop is picked.',
  groove: 'Click the seam edge between the two plates, or use “Between 2 faces”.',
};

function renderEditor() {
  const right = $('#right');
  const e = S.editing;
  if (!e) { right.hidden = true; right.replaceChildren(); return; }
  right.hidden = false;
  const w = e.weld, p = w.params;
  const live = [];
  const changed = () => { core.scheduleRebuild(w); core.updateSelectionVisuals(); live.forEach((f) => f()); };
  const liveInfo = (fn) => { const el = h('div', { class: 'info' }, fn()); live.push(() => { el.textContent = fn(); }); return el; };

  // length input: accepts 6, 6.5, 1/4, 1-1/4, 3/16", 6mm … ; reformats on leave
  const lenInput = (get, set, { min = 0, unitless = false, id } = {}) => {
    const input = h('input', { type: 'text', inputmode: 'decimal', class: 'num', id, autocomplete: 'off', spellcheck: 'false' });
    const show = () => { input.value = unitless ? String(round(get(), 3)) : fmtInput(get()); input.classList.remove('bad'); };
    const read = () => { const v = unitless ? parseFloat(input.value) : parseLen(input.value); return isFinite(v) && v >= min ? v : NaN; };
    input.addEventListener('input', () => { const v = read(); input.classList.toggle('bad', !isFinite(v)); if (isFinite(v)) set(v); });
    input.addEventListener('change', show);
    input.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { input.blur(); } });
    show();
    input._show = show;
    return input;
  };
  const numField = (label, key, { pre, min = 0, unitless = false, suffix = '', hint = '' } = {}) => {
    const chipBox = h('div', { class: 'chips' });
    const marks = () => chipBox.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', Math.abs(+c.dataset.v - p[key]) < 1e-6));
    const input = lenInput(() => p[key], (v) => { p[key] = v; marks(); changed(); }, { min, unitless });
    if (pre) presets(pre).forEach((mm) => chipBox.append(h('button', { class: 'chip', 'data-v': mm, onClick: () => { p[key] = mm; input._show(); marks(); changed(); } }, presetLabel(mm))));
    marks();
    return h('div', {},
      h('div', { class: 'row' }, h('label', { class: 'l' }, label), input, h('span', { class: 'mut' }, unitless ? suffix : unitLabel())),
      pre ? chipBox : null, hint ? h('div', { class: 'note', style: { marginLeft: '110px' } }, hint) : null);
  };
  const selField = (label, key, opts, after) => h('div', { class: 'row' }, h('label', { class: 'l' }, label),
    h('select', { class: 'grow', onChange: (ev) => { const raw = ev.target.value; p[key] = typeof opts[0][0] === 'number' ? parseFloat(raw) : raw; changed(); after && after(); } },
      opts.map(([v, l]) => h('option', { value: v, selected: typeof v === 'number' ? Math.abs(v - p[key]) < 1e-6 : v === p[key] }, l))));
  const check = (label, key, after, title) => h('label', { class: 'row', title }, h('input', { type: 'checkbox', checked: !!p[key], onChange: (ev) => { p[key] = ev.target.checked; changed(); after && after(); } }), label);
  // CAD-style location: pick a reference point, pick the weld start/end point, then type the distance
  const dimRow = (k, label, def) => {
    const dm = p[k + 'Dim'], pl = p[k + 'Plane'], picking = S.pickRef && S.pickRef.k === k, planePicking = S.pickPlane && S.pickPlane.k === k;
    let input = null;
    if (dm) {
      input = lenInput(() => dm.d, (v) => { dm.d = v; changed(); }, { id: 'dim_' + k });
      if (S.focusDim === k) { S.focusDim = null; setTimeout(() => { input.focus(); input.select(); }, 30); }
    }
    return h('div', { class: 'refrow' },
      h('div', { class: 'row' }, h('label', { class: 'l' }, label),
        h('button', { class: 'ghost' + (picking ? ' on' : ''), title: `Pick a reference point, then the weld ${k} point, then type the distance between them`, onClick: () => { S.pickRef = picking ? null : { k, step: 1, ref: null }; core.updateSelectionVisuals(); renderEditor(); renderHint(); } }, '📐 ' + (dm ? 'Re-pick' : 'Point')),
        h('button', { class: 'ghost' + (planePicking ? ' on' : ''), title: `Click a flat face – the weld ${k}s exactly where the edge crosses that plane (ignores a fillet or round corner past it)`, onClick: () => { S.pickRef = null; S.pickPlane = planePicking ? null : { k }; if (!S.pickPlane) core.cancelFacePick(); core.updateSelectionVisuals(); renderEditor(); renderHint(); } }, '▱ ' + (pl ? 'Re-pick' : 'Flat face')),
        h('span', { class: 'mut grow small' }, dm || pl ? '' : def),
        dm || pl ? h('button', { class: 'ghost', title: 'Remove this limit', onClick: () => { p[k + 'Dim'] = null; p[k + 'Plane'] = null; changed(); renderEditor(); } }, '✕') : null),
      pl ? h('div', { class: 'note', style: { marginLeft: '110px' } }, `Weld ${k}s at the flat face you picked (use the offset below to stop short of it)`) : null,
      dm ? h('div', { class: 'row' }, h('label', { class: 'l' }, 'Distance'), input, h('span', { class: 'mut' }, unitLabel()), h('span', { class: 'mut small' }, 'from ref. point')) : null);
  };
  const say = (msg) => { const m = $('#enote'); if (m) m.textContent = msg || ''; };

  // ---- sizes by type
  const legs = () => [
    numField(p.equal ? 'Leg size' : 'Leg 1 (this part)', 'leg1', { pre: 'leg' }),
    p.equal ? null : numField('Leg 2 (mating)', 'leg2', { pre: 'leg' }),
    check('Equal legs', 'equal', renderEditor),
    check('Add the root gap to the leg', 'gapAdd', null, 'AWS D1.1: where the root gap is over 1/16in (1.6 mm), the fillet leg is increased by the gap'),
    liveInfo(() => `Throat ≈ ${fmt((p.leg1 * (p.equal ? p.leg1 : p.leg2)) / Math.hypot(p.leg1, p.equal ? p.leg1 : p.leg2))}`),
  ];
  const stitchSpacing = () => [
    numField('Stitch length', 'stitchLen', { pre: 'stitchLen' }),
    h('div', { class: 'seg', style: { margin: '4px 0 6px' } },
      h('button', { class: p.angular ? '' : 'on', onClick: () => { p.angular = false; changed(); renderEditor(); } }, 'Pitch (length)'),
      h('button', { class: p.angular ? 'on' : '', title: 'Round features: give the number of welds and spacing in degrees', onClick: () => { p.angular = true; changed(); renderEditor(); } }, 'Degrees (round)')),
    ...(p.angular ? [
      numField('Number of welds', 'angCount', { unitless: true, min: 1, suffix: 'welds' }),
      check('Evenly spaced around (360° ÷ number)', 'angEven', renderEditor),
      p.angEven === false ? numField('Spacing', 'pitchDeg', { unitless: true, min: 0.1, suffix: '° apart' }) : null,
      numField('Start angle', 'startDeg', { unitless: true, min: -360, suffix: '° from start' }),
      selField('Angle marks the', 'angleAt', [['start', 'Weld start'], ['center', 'Weld center']]),
      liveInfo(() => { const n = Math.max(1, Math.round(p.angCount || 2)); const sp = p.angEven === false ? p.pitchDeg : 360 / n; return `Callout: ${n}× ${fmtNum(p.stitchLen)} @ ${round(sp, 2)}°`; }),
      h('div', { class: 'note' }, '0° is the start of the edge – move it with “Start angle”, Start / stop ▸ From a point, or ⇄ Reverse.'),
    ] : [
      numField('Pitch (start–start)', 'pitch', { pre: 'pitch' }),
      selField('Pattern', 'pattern', [['ends', 'Welds at both ends (pitch adjusts)'], ['start', 'From start'], ['center', 'Centered']]),
      check('Staggered (both sides: 2nd side offset ½ pitch)', 'stagger'),
      liveInfo(() => `Callout: ${fmtNum(p.stitchLen)}-${fmtNum(p.pitch)}${p.stagger ? ' staggered' : ''}`),
    ]),
  ];
  let sizes = [];
  if (w.type === 'fillet') sizes = [...legs()];
  if (w.type === 'stitch') sizes = [...legs(), ...stitchSpacing()];
  if (w.type === 'tack') sizes = [...legs(), numField('Tack length', 'tackLen', { pre: 'tackLen' }),
    selField('Placement', 'placement', [['ends', 'Both ends'], ['start', 'Start only'], ['end', 'End only'], ['mid', 'Middle'], ['spaced', 'Evenly spaced']], renderEditor),
    p.placement === 'spaced' ? numField('Count', 'count', { unitless: true, min: 2, suffix: 'tacks' }) : null];
  if (w.type === 'plug') sizes = [selField('Fill', 'fill', [[100, '100% (flush + crown)'], [75, '75%'], [50, '50%'], [25, '25%']], renderEditor),
    p.fill >= 100 ? numField('Crown height', 'crown', { pre: 'crown' }) : null,
    check('Weld from the other side', 'flipPlug', () => { w.flip = !!p.flipPlug; core.updateSelectionVisuals(); }),
    h('div', { class: 'info', id: 'plugInfo' }, w.stats?.info ? `${w.stats.info} · depth ${fmt(w.stats.depth ?? 0)}` : 'Click a hole or slot edge'),
    h('div', { class: 'note' }, 'Hole size and depth come from the selected loop; fill % is of the plate thickness.')];
  if (w.type === 'groove') sizes = [numField('Bead width', 'width', { pre: 'width' }), numField('Reinforcement', 'height', { pre: 'height' }),
    numField('Reinforcing fillet', 'reinforce', { pre: 'leg', min: 0 }),
    h('div', { class: 'note' }, 'Reinforcing fillet: groove + fillet on a bevelled T (0 = none); the fillet toe moves out on the mating part.'),
    check('Stitch (intermittent groove)', 'stitch', renderEditor),
    ...(p.stitch ? stitchSpacing() : [])];

  // ---- start / stop (optional)
  let loc = null;
  if (w.type !== 'plug') {
    const used = p.lenMode === 'length' || p.startOff || p.endOff || p.startDim || p.endDim || p.startPlane || p.endPlane || S.pickRef || S.pickPlane;
    const body = [
      h('div', { class: 'seg', style: { marginBottom: '6px' } },
        h('button', { class: p.lenMode === 'full' ? 'on' : '', onClick: () => { p.lenMode = 'full'; changed(); renderEditor(); } }, 'Start / end offsets'),
        h('button', { class: p.lenMode === 'length' ? 'on' : '', onClick: () => { p.lenMode = 'length'; changed(); renderEditor(); } }, 'Fixed length')),
      dimRow('start', 'Weld start', 'edge start'),
      !p.startDim ? numField('Start offset', 'startOff', { pre: 'off', min: -1e6 }) : null,
      ...(p.lenMode === 'full' ? [dimRow('end', 'Weld end', 'edge end'), !p.endDim ? numField('End offset', 'endOff', { pre: 'off', min: -1e6 }) : null]
        : [numField('Weld length', 'length', { pre: 'length', min: 0.1 })]),
      h('div', { class: 'note' }, '“From a point”: click a reference point (corner, midpoint, edge or face), click where the weld should start/stop, then type the distance.'),
    ];
    loc = h('details', { class: 'step opt', open: !!used }, h('summary', {}, h('h4', {}, h('i', {}, '4'), 'Start / stop', h('span', { class: 'mut small', style: { textTransform: 'none', letterSpacing: 0, marginLeft: '8px', fontWeight: 400 } }, used ? '' : 'full length (optional)'))), body);
  }

  // ---- more options
  const more = h('details', { class: 'step opt' }, h('summary', {}, h('h4', {}, h('i', {}, '…'), 'More options')),
    w.type !== 'plug' ? h('div', {},
      w.type !== 'groove' ? selField('Bead profile', 'convex', [[0, 'Flat'], [0.15, 'Slight convex'], [0.3, 'Convex'], [-0.12, 'Concave']]) : null,
      w.type !== 'groove' ? selField('Bead ends', 'ends', [['square', 'Square (CAD style)'], ['round', 'Rounded (as welded)']]) : null,
      w.type !== 'plug' ? check('Ripple texture', 'ripple') : null,
      check('Field weld (⚑ welded on site)', 'field', null, 'Field weld flag: shown in the info line and the weld schedule (CSV)'),
      w.type !== 'groove' ? check('Keep bead on the metal', 'trim', null, 'Toes follow the real part surfaces; untick only to get the simple straight-leg bead') : null,
      h('label', { class: 'row', title: 'Treat touching selected edges as one continuous run, so stitch spacing carries around bends and the bead has no hard end at corners' }, h('input', { type: 'checkbox', checked: w.link !== false, onChange: (ev) => { w.link = ev.target.checked; changed(); } }), 'Join touching edges into one run')) : null,
    h('div', { class: 'row' }, h('label', { class: 'l' }, 'Color'),
      h('input', { type: 'color', value: weldColor(w), onInput: (ev) => { w.color = ev.target.value; core.applyAppearance(); renderWelds(); } }),
      h('button', { onClick: () => { w.color = null; core.applyAppearance(); renderEditor(); renderWelds(); } }, 'Auto (by type)')),
    h('label', { class: 'row' }, h('input', { type: 'checkbox', checked: w.dims, onChange: (ev) => core.setWeldDims(w, ev.target.checked) }), 'Show dimensions on the model'));

  const smartFlip = () => {
    w.flip = !w.flip; core.rebuildWeld(w);
    if (w.chainKeys.length && (!w.stats || !w.stats.count)) {
      w.flip = !w.flip; core.rebuildWeld(w);
      say('There is only one side to weld here – the other face is against the mating part. To weld the other side of the plate, click the edge on that side.');
    } else say('');
    core.updateSelectionVisuals(); editorStats(); renderWelds();
  };

  right.replaceChildren(...[
    h('div', { class: 'panelhead' },
      h('div', { class: 'row' }, h('b', {}, e.isNew ? 'New weld' : 'Edit weld'), h('input', { type: 'text', class: 'grow', value: w.name, onInput: (ev) => { w.name = ev.target.value; renderWelds(); } })),
      h('div', { class: 'info', id: 'estats' }), h('div', { class: 'err', id: 'emsg' }), h('div', { class: 'note', id: 'enote' })),
    h('div', { class: 'step' }, h('h4', {}, h('i', {}, '1'), 'Weld type'),
      h('div', { class: 'types' }, Object.entries(WELD_TYPES).map(([t, v]) =>
        h('button', { class: w.type === t ? 'on' : '', onClick: () => { core.setWeldType(w, t); if (t === 'plug') { const keys = [...new Set(w.chainKeys.flatMap((k) => core.loopOf(k)))]; w.chainKeys = keys; } core.updateSelectionVisuals(); renderEditor(); renderWelds(); } }, v.label, h('small', {}, v.desc))))),
    h('div', { class: 'step' }, h('h4', {}, h('i', {}, '2'), w.type === 'plug' ? 'Hole / slot' : 'Edges'),
      h('div', { class: 'note' }, HOW[w.type]),
      h('div', { id: 'edgeList' }),
      h('div', { class: 'row wrap' },
        w.type !== 'plug' ? h('button', { title: 'Add the edges that continue smoothly from the selected ones (e.g. round a square tube with radiused corners). Shift+click an edge does the same.', onClick: () => { const n = core.addTangent(); say(n ? `Added ${n} edge(s) that continue smoothly.` : 'No smoothly-continuing edges to add (sharp corners must be clicked).'); } }, '↻ Tangent edges') : null,
        w.type !== 'plug' ? h('button', { class: S.facePick ? 'on' : '', title: 'Click face A, then face B – the weld runs along the line where they meet', onClick: () => { S.facePick = S.facePick ? null : { step: 1, a: null }; if (!S.facePick) core.cancelFacePick(); renderEditor(); renderHint(); } }, '▱ Between 2 faces') : null,
        h('button', { onClick: () => { w.chainKeys = []; core.scheduleRebuild(w); core.updateSelectionVisuals(); renderEdgeList(); } }, 'Clear')),
      w.type !== 'plug' ? h('div', { class: 'row wrap' },
        h('button', { title: 'Swap which end is the start (offsets, stitch pattern and 0° are measured from the start)', onClick: () => { w.reverse = !w.reverse; changed(); } }, '⇄ Reverse direction'),
        h('button', { title: 'Put the weld on the other face pair of the edge', onClick: smartFlip }, '⇅ Flip side')) : null),
    h('div', { class: 'step' }, h('h4', {}, h('i', {}, '3'), 'Size'), sizes),
    loc, more,
    h('div', { class: 'panelfoot' },
      h('button', { class: 'primary grow', onClick: () => finishEdit(true) }, '✓ Done'),
      h('button', { class: 'grow', onClick: () => finishEdit(false) }, e.isNew ? 'Cancel' : 'Revert & close'))].filter(Boolean));
  renderEdgeList();
  editorStats();
}

// large fillets (W-35): more than one pass above ~8 mm (5/16in), the most a single horizontal pass lays; passes grow with the area
function passNote(w) {
  const p = w.params, st = w.stats || {};
  if (!['fillet', 'stitch', 'tack'].includes(w.type) && !(w.type === 'groove' && st.bevel)) return '';
  const leg = st.legUsed || (w.type === 'groove' ? Math.max(st.bevel.w, st.bevel.run + (st.reinforce || 0)) : Math.max(p.leg1, p.equal ? p.leg1 : p.leg2));
  if (!(leg > 8.01)) return '';
  return ` · multi-pass: about ${Math.ceil(1.3 * (leg / 8) ** 2)} passes (one pass lays up to ~8 mm / 5/16in)`;
}
// a sheet part that came in as a zero-thickness surface and was thickened on load (F-72)
function sheetNote(w) {
  const ps = [...new Set(w.chainKeys.map((k) => S.chainsByKey.get(k)).filter((c) => c && c.part != null).map((c) => c.part))].map((i) => S.parts[i]).filter((p) => p && p.thickened);
  return ps.map((p) => ` · ${p.name} has no thickness in the CAD (surface only): welded as a ${fmt(p.thickened)} sheet`).join('');
}
// the editor's info line under the weld (also read by the OEM harness through hooks.statsLine)
function statsLine(w) {
  const st = w.stats;
  return st && w.chainKeys.length ? `${w.params.field ? '⚑ field weld · ' : ''}${core.weldSummary(w)} · ${st.count} bead(s) · ${fmt(st.totalLen)} total` + (st.gap ? ` · root gap ${fmt(st.gap)} bridged` + (st.gapAdded ? ` (leg increased by the ${fmt(st.gapAdded)} gap to ${fmt(st.legUsed)}, AWS D1.1)` : st.gap > 1.6 && w.type !== 'groove' && w.type !== 'plug' ? ` (over 1/16in: AWS D1.1 increases the fillet leg by the gap)` : '') : '') + (st.trimmed ? ` · stops ${fmt(st.trimmed)} short where nothing is against the edge` : '') + (st.note ? ` · ${st.note}` : '') + passNote(w) + sheetNote(w) + (st.plugOpen ? ` · ⚠ about ${st.plugOpen}% of the plug is over a hole in the part below (holes don’t line up)` : '') + (st.tackShort ? ` · tacks shortened to ${fmt(st.tackShort)} to fit round the small loop` : '') + (st.thin ? (st.thin.lapMax != null ? ` · ⚠ ${fmt(st.thin.leg)} leg is over the ${fmt(st.thin.lapMax)} maximum along the edge of the ${fmt(st.thin.t)} lapped plate (AWS D1.1: plate thickness, minus 1/16in from 1/4in up)` : ` · ⚠ ${fmt(st.thin.leg)} leg is over 1.5× the ${fmt(st.thin.t)} thinner member (over-welded thin stock)`) : '') + (st.crossed ? ` · stops at ${st.crossed} part(s) crossing the joint (no snipe / cope there)` : '') + (st.buried ? ` · skips ${st.buried} stretch(es) buried inside another part (overlapping bodies)` : '') + (st.sliver ? ` · stops at ${st.sliver} sliver(s) of the part (snipe / hole cut a hair short, no face to weld to)` : '') + (st.opening ? ` · cap centred on the ${fmt(st.opening)} opening` + (st.capWidened ? ` (widened to ${fmt(st.capWidened)} to cover it)` : '') + (st.fillDepth ? `, filled ${fmt(st.fillDepth)} deep` : '') : '') + (st.bevel ? ` · bevel ${fmt(st.bevel.w)} filled flush + ` + (st.reinforce ? `${fmt(st.reinforce)} reinforcing fillet` : 'crown') + ' (groove on a T)' : '') + (st.access === 'enclosed' ? ' · ⚠ inside a closed part: no torch access' : st.access === 'tight' ? ' · ⚠ tight torch access (no straight path for a 16 mm nozzle to the root)' : '') : 'Nothing selected yet';
}

function editorStats() {
  const e = S.editing; if (!e) return;
  const w = e.weld, st = w.stats, el = $('#estats'), er = $('#emsg');
  if (el) el.textContent = statsLine(w);
  if (er) er.textContent = w.errors.join(' · ');
  const pi = $('#plugInfo'); if (pi && st?.info) pi.textContent = `${st.info} · depth ${fmt(st.depth ?? 0)}`;
}

function renderEdgeList() {
  const box = $('#edgeList'); const e = S.editing;
  if (!box || !e) return;
  const w = e.weld;
  box.replaceChildren();
  if (!w.chainKeys.length) box.append(h('div', { class: 'mut small', style: { padding: '2px 0 6px' } }, 'Nothing selected.'));
  w.chainKeys.forEach((k, i) => {
    const ch = S.chainsByKey.get(k); if (!ch) return;
    box.append(h('div', { class: 'edge', onMouseenter: () => core.setHover && core.setHover(null) }, h('span', { title: S.parts[ch.part]?.name ?? '' }, `${i + 1}. ${ch.closed ? 'Loop' : ch.virtual ? 'Face line' : 'Edge'} · ${fmt(ch.length)} · `, h('span', { class: 'mut' }, S.parts[ch.part]?.name ?? '')),
      h('button', { class: 'ghost', title: 'Remove', onClick: () => core.toggleChain(k) }, '✕')));
  });
}

/* ================================================================== dims */
let measBox;
function secDims() {
  measBox = h('div', {});
  return sec('Measure', [
    h('div', { class: 'row' }, h('button', { id: 'measBtn', class: 'grow', onClick: () => { if (S.tool === 'measure') stopMeasure(); else { if (S.editing) finishEdit(true); S.tool = 'measure'; S.measureTmp = null; renderMeasures(); renderHint(); } } }, '📏 Point-to-point')),
    measBox,
    h('div', { class: 'note' }, 'Snaps to edge ends. Weld start/end offsets, lengths, stitch lengths and pitch are dimensioned automatically on each weld (↔ button).')], false);
}
function stopMeasure() { S.tool = null; S.measureTmp = null; renderMeasures(); renderHint(); }
function renderMeasures() {
  if (!measBox) return;
  const b = $('#measBtn'); if (b) b.classList.toggle('on', S.tool === 'measure');
  measBox.replaceChildren();
  S.measures.forEach((m, i) => {
    const a = m.a, c = m.b, d = Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]);
    measBox.append(h('div', { class: 'edge' }, h('span', {}, `${fmt(d)}  (Δ ${fmtNum(Math.abs(a[0] - c[0]))}, ${fmtNum(Math.abs(a[1] - c[1]))}, ${fmtNum(Math.abs(a[2] - c[2]))})`),
      h('button', { class: 'ghost', onClick: () => core.removeMeasure(i) }, '✕')));
  });
}

/* ============================================================ appearance */
let appBox;
function secAppearance() { appBox = h('div', {}); return sec('Appearance', appBox, false); }
function renderAppearance() {
  if (!appBox) return;
  const st = S.settings;
  const apply = () => core.applyAppearance();
  const colorRow = (label, key) => h('div', { class: 'row' }, h('label', { class: 'l' }, label), h('input', { type: 'color', value: st[key], onInput: (e) => { st[key] = e.target.value; apply(); } }));
  fill(appBox,
    h('div', { class: 'row' }, h('label', { class: 'l' }, 'Theme'),
      h('select', { class: 'grow', onChange: (e) => { Object.assign(st, clone(THEMES[e.target.value]), { theme: e.target.value }); S.parts.forEach((p) => (p.colorOverride = null)); apply(); renderAppearance(); renderParts(); renderWelds(); } },
        Object.entries(THEMES).map(([k, v]) => h('option', { value: k, selected: st.theme === k }, v.label)))),
    h('div', { class: 'row' }, h('label', { class: 'l' }, 'Part colors'),
      h('div', { class: 'seg grow' },
        h('button', { class: st.colorMode === 'original' ? 'on' : '', onClick: () => { st.colorMode = 'original'; apply(); renderAppearance(); renderParts(); } }, 'CAD colors'),
        h('button', { class: st.colorMode === 'uniform' ? 'on' : '', onClick: () => { st.colorMode = 'uniform'; apply(); renderAppearance(); renderParts(); } }, 'One color'))),
    st.colorMode === 'uniform' ? h('div', { class: 'row' }, h('label', { class: 'l' }, 'Part color'), h('input', { type: 'color', value: st.uniformColor, onInput: (e) => { st.uniformColor = e.target.value; apply(); renderParts(); } })) : null,
    h('div', { class: 'row' }, h('label', { class: 'l' }, 'Part opacity'), h('input', { type: 'range', class: 'grow', min: 0.05, max: 1, step: 0.01, value: st.opacity, onInput: (e) => { st.opacity = +e.target.value; apply(); } })),
    colorRow('Background', 'bg'), colorRow('Edge lines', 'edgeColor'),
    h('label', { class: 'row' }, h('input', { type: 'checkbox', checked: st.edges, onChange: (e) => { st.edges = e.target.checked; apply(); } }), 'Show sharp edges'),
    h('label', { class: 'row' }, h('input', { type: 'checkbox', checked: st.outline, onChange: (e) => { st.outline = e.target.checked; apply(); } }), 'Weld outline'),
    h('div', { class: 'row wrap' }, h('label', { class: 'l' }, 'Weld colors'),
      Object.entries(WELD_TYPES).map(([t, v]) => h('span', { class: 'row', style: { margin: 0 }, title: v.label }, h('input', { type: 'color', value: st.weldColors[t], onInput: (e) => { st.weldColors[t] = e.target.value; apply(); renderWelds(); } }), h('span', { class: 'small mut' }, v.label.split(' ')[0])))),
    h('div', { class: 'note' }, 'Individual weld color: open the weld ▸ Look. Individual part color: swatch in the Model list.'),
    h('details', {}, h('summary', { class: 'mut small' }, 'Mouse & picking'),
      h('label', { class: 'row' }, h('input', { type: 'checkbox', checked: st.swMouse, onChange: (e) => { st.swMouse = e.target.checked; core.applyMouseMode(); renderHint(); } }), 'SolidWorks mouse (MMB rotate, Ctrl+MMB pan)'),
      h('label', { class: 'row' }, h('input', { type: 'checkbox', checked: st.xrayPick, onChange: (e) => (st.xrayPick = e.target.checked) }), 'Pick hidden edges (through parts)'),
      h('label', { class: 'row', title: 'Looks across each picked edge at every body (its own part too) for the joint: gaps, one-solid parts, fused weldments. Falls back to the old method when it gives no bead. Off = old method only.' }, h('input', { type: 'checkbox', checked: st.jointFinder !== false, onChange: (e) => { st.jointFinder = e.target.checked; for (const w of S.welds) core.rebuildWeld(w); } }), 'Joint finder (off = old method only)'),
      h('div', { class: 'row' }, h('label', { class: 'l' }, 'Edge angle'), h('input', { type: 'number', min: 5, max: 85, value: st.edgeAngle, onChange: (e) => (st.edgeAngle = Math.max(5, Math.min(85, +e.target.value || 30))) }), h('span', { class: 'mut' }, '°'),
        h('button', { onClick: async () => { if (!S.parts.length) return; await core.redetectEdges(); renderParts(); renderEdgeList(); } }, 'Re-detect'))),
  );
}

/* ================================================================== hint */
function renderHint() {
  const el = $('#hint'); if (!el) return;
  const nav = S.settings.swMouse ? 'MMB rotate · Ctrl+MMB / RMB pan · wheel zoom' : 'drag rotate · RMB pan · wheel zoom';
  let t = nav;
  if (S.pickPlane) t = `<b>Click the flat face where the weld should ${S.pickPlane.k}</b> – the weld runs exactly to that plane (Esc to cancel)`;
  else if (S.pickRef) t = `<b>${S.pickRef.step === 1 ? 'Step 1: click the reference point' : 'Step 2: click the weld ' + S.pickRef.k + ' point on the edge, then type the distance'}</b> – snaps: <span style="color:#ff4d4d">endpoint</span> · <span style="color:#ffa600">midpoint</span> · <span style="color:#00e5ff">edge</span> · surface (Esc to cancel)`;
  else if (S.facePick) t = `<b>${S.facePick.step === 1 ? 'Click the first face' : 'Click the second face'}</b> – the weld runs along where they meet (Esc to cancel)`;
  else if (S.editing) t = `<b>Click edges</b> to add / remove them · ${nav}`;
  else if (S.tool === 'measure') t = S.measureTmp ? '<b>Click the second point</b> (Esc to stop)' : '<b>Click the first point</b> – snaps to edge ends (Esc to stop)';
  else if (S.parts.length) t = `${nav} · click a weld to edit`;
  el.innerHTML = t;
  el.style.display = S.parts.length ? '' : 'none';
}

export function setupGlobalEvents() {
  const fileIn = $('#fileInput'), projIn = $('#projInput');
  fileIn.addEventListener('change', () => { const f = fileIn.files[0]; fileIn.value = ''; if (f) handleFile(f); });
  projIn.addEventListener('change', async () => { const f = projIn.files[0]; projIn.value = ''; if (f) loadProjFile(f); });
  const view = $('#view');
  ['dragenter', 'dragover'].forEach((ev) => view.addEventListener(ev, (e) => { e.preventDefault(); document.body.classList.add('drop'); }));
  ['dragleave', 'drop'].forEach((ev) => view.addEventListener(ev, (e) => { e.preventDefault(); document.body.classList.remove('drop'); }));
  view.addEventListener('drop', (e) => { const f = e.dataTransfer.files[0]; if (f) handleFile(f); });
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (S.facePick || S.pickPlane) { S.facePick = null; core.cancelFacePick(); renderEditor(); renderHint(); }
    else if (S.pickRef) { S.pickRef = null; core.setHover(null); core.updateSelectionVisuals(); renderEditor(); renderHint(); }
    else if (S.tool === 'measure') stopMeasure();
  });
}
async function handleFile(f) {
  if (/\.json$/i.test(f.name)) return loadProjFile(f);
  if (S.editing) finishEdit(false);
  await core.openModelFile(f);
  renderAll();
}
async function loadProjFile(f) {
  try { core.loadProject(JSON.parse(await f.text())); $('#unitSel').value = units.mode; renderAll(); }
  catch (e) { toast('Could not read project file: ' + e.message, 'bad'); }
}
