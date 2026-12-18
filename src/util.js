export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat(2)) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}

// length units: 'mm', 'in' (decimal inch) or 'frac' (fractional inch). All model values are stored in mm.
export const units = { mode: 'mm' };
export const isInch = () => units.mode === 'in' || units.mode === 'frac';
export const unitLabel = () => (isInch() ? 'in' : 'mm');
export const toDisp = (mm) => (isInch() ? mm / 25.4 : mm);
export const fromDisp = (v) => (isInch() ? v * 25.4 : v);
export const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

// fraction of an inch to the nearest 1/64 (only if it is that exact), else null
export function fracStr(inches, maxDen = 64) {
  const neg = inches < 0; inches = Math.abs(inches);
  if (inches < 1e-9) return '0';
  const whole = Math.floor(inches + 1e-9), rem = inches - whole;
  for (let den = 2; den <= maxDen; den *= 2) {
    const num = Math.round(rem * den);
    if (Math.abs(rem - num / den) < 5e-4) {
      let s;
      if (num === 0) s = String(whole);
      else if (num === den) s = String(whole + 1);
      else s = (whole ? whole + '-' : '') + num + '/' + den;
      return (neg ? '-' : '') + s;
    }
  }
  return null;
}
export function frac(inches) { const f = fracStr(inches); return (f ?? String(round(inches, 3))) + '"'; }
export function fmt(mm) {
  if (units.mode === 'frac') return frac(mm / 25.4);
  if (units.mode === 'in') return String(round(mm / 25.4, 3)) + '"';
  return round(mm, 1) + ' mm';
}
// number without unit (labels on the model / callouts)
export function fmtNum(mm) {
  if (units.mode === 'frac') { const f = fracStr(mm / 25.4); return f ?? String(round(mm / 25.4, 3)); }
  return String(isInch() ? round(mm / 25.4, 3) : round(mm, 1));
}
// value shown in an input box
export function fmtInput(mm) {
  if (units.mode === 'frac') { const f = fracStr(mm / 25.4); if (f != null) return f; }
  return String(isInch() ? round(mm / 25.4, 4) : round(mm, 2));
}
export function presetLabel(mm) { return isInch() ? frac(mm / 25.4) : String(round(mm, 1)); }
// parse what a user types: 6, 6.5, 6mm, 1/4, 1-1/4, 1 1/4, .25", 0.25in, 3/16 in, 2cm  → mm (NaN if unreadable)
export function parseLen(str, defUnit = unitLabel()) {
  if (str == null) return NaN;
  let s = String(str).trim().toLowerCase().replace(/,/g, '.').replace(/[″]/g, '"');
  if (!s) return NaN;
  let unit = defUnit;
  const m = s.match(/(mm|cm|m|in|inch|inches|"|')\s*$/);
  if (m) { unit = m[1] === '"' || m[1].startsWith('in') ? 'in' : m[1] === "'" ? 'ft' : m[1]; s = s.slice(0, m.index).trim(); }
  let neg = false;
  if (s.startsWith('-') && /^-\s*\d/.test(s) && !/^-\d+\s*-/.test(s)) { neg = true; s = s.slice(1).trim(); }
  let v;
  let mm2;
  if ((mm2 = s.match(/^(\d+(?:\.\d+)?)\s*[- ]\s*(\d+)\s*\/\s*(\d+)$/))) v = +mm2[1] + +mm2[2] / +mm2[3];
  else if ((mm2 = s.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/))) v = +mm2[1] / +mm2[2];
  else if (/^(\d+\.?\d*|\.\d+)$/.test(s)) v = parseFloat(s);
  else return NaN;
  if (!isFinite(v)) return NaN;
  if (neg) v = -v;
  const k = { mm: 1, cm: 10, m: 1000, in: 25.4, ft: 304.8 }[unit] ?? 1;
  return v * k;
}

export function download(name, blobOrString, type = 'application/octet-stream') {
  const blob = blobOrString instanceof Blob ? blobOrString : new Blob([blobOrString], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}

export const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
export const sleep = (ms = 0) => new Promise((r) => setTimeout(r, ms));
