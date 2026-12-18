# WeldViz – project handoff for Claude Code

## What this is
WeldViz is a **single-file browser tool** (output: `dist/weld-visualizer.html`, ~11 MB, works offline) that loads a
STEP assembly (or STL/OBJ/GLB) and lets a welding engineer visualize welds on it: pick a weld type, click edges,
set sizes/locations, see a realistic 3D bead, and export (STEP, STL, OBJ, 3MF, GLB, CSV schedule, PNG, project JSON).
Owner: JT, engineer in a welding department at a commercial shop (parts from several OEMs, drawings in mm,
decimal inches and fractional inches). Uses SolidWorks and Fusion. He is now using it on real customer parts.

## Build / test
- `npm install` then `npm run build` (runs `node build.mjs`: esbuild IIFE bundle of `src/main.js`, inlines CSS,
  occt-import-js glue + wasm (base64) into `src/index.template.html` -> `dist/weld-visualizer.html`).
- `npm test` runs the node tests (engine, merge, export). Expect "ALL PASSED". `test/occt.test.mjs` tests STEP import.
- Browser/UI tests are Python Playwright (`pip install playwright`; the sandbox used /usr/bin/google-chrome headless
  with swiftshader flags, see `test/ui-audit/h.py` – adjust `executable_path` on Windows or use bundled chromium).
  `test/ui-audit/h.py` is the harness (`App().demo()`, `click3([x,y,z])` clicks a 3D point, `cam()`, `weld()`).
  `p2.py`/`p3.py` = flat-face stop tests, `u1-u9.py`, `full.py` = full UI audit (12 welds in fractional inches).
  The app exposes `window.__weld = { S, core, hooks }` for tests.
- Stack: Three.js 0.187, OrbitControls, Line2, three-mesh-bvh 0.10, occt-import-js, esbuild.

## Source map (src/)
- `engine.js` (largest): edge extraction (`extractEdges`, chains split where the face pair changes, so fillets are
  separate chains), `mergeChains`, `buildWeld`, bead builders, `computeIntervals` (stitch/tack placement),
  `solveDimS` (point dimension), `solvePlaneS` (flat-face limit), `COMMON_DEFAULTS`/`TYPE_DEFAULTS`.
  Fillet beads use the **section sweep** builder (`buildSweep`): cross-sections are cut from the real part geometry
  (`ctx.slice`), walked along the surface (`walkSurface`), hull-ringed (`hullRing`), corners wrapped as rotating
  "fans", then membrane + toe smoothing. Old ring/mitre path is the fallback when "Keep bead on the metal"
  (`trim`) is off, for groove welds, and for virtual (between-2-faces) chains.
- `core.js`: scene, model loading, demo model (`demoModel()`), picking, selection helpers (`tangentRun`, `loopOf`,
  Shift+click), weld lifecycle (`newWeld`, `setWeldType`, `rebuildWeld`), `weldCtx` (slice/snap/normal queries),
  dimension/plane pick flows (`S.pickRef`, `S.pickPlane`, `hitFace`, `planeOfTris`), exports wiring, `notify()` toasts.
- `ui.js`: panels (editor, weld list, toolbar), unit-aware length fields (`lenInput`), `dimRow`, hints, keyboard.
- `util.js`: units (`mm` | decimal `in` | fractional `frac`), `parseLen` (accepts 6, 6.5, 1/4, 1-1/4, 3/16", 6mm, 2cm).
- `facepair.js`: weld line between two picked faces. `dims.js`: dimension lines + labels. `export.js`: writers.
- `state.js`: shared state `S`, persists unit choice in localStorage `weldviz.units`.

## Weld types and features
Fillet (continuous), Stitch, Tack, Plug/Slot, Groove (butt/cap, optional stitch). Per weld: leg sizes (equal/unequal),
Flip side, Reverse direction, tangent-edge selection, "Between 2 faces", bead profile/ripple/ends (square/round),
colors, dimension labels (global "↔ Dims" toggle).
Stitch/tack spacing by **pitch (length)** or by **degrees around a round feature** (count, even or fixed degree
pitch, start angle). Live blue info text updates as sizes change. Fillets are NOT auto-included when clicking an
edge; select them explicitly (Shift+click or "Tangent edges" adds a smooth run). Plug click selects the whole
hole/slot loop. Closed loops distribute tacks/stitches evenly. Free plate edges (nothing welded) give an error.
Start/stop: offsets, fixed length, **From a point** (pick reference point, then weld point, type distance) and
**Flat face** (latest feature, below).

## Latest feature (this session): start/end at a flat face
In Start/stop, `▱ Flat face` next to Weld start / Weld end. Click a planar face; the weld starts/stops where the
edge path crosses that plane (nearest crossing to the click), ignoring any fillet/round beyond it. Stored as
`params.startPlane/endPlane = {n, p0, at}`; offsets still apply on top; mutually exclusive with the point dimension;
direction auto-set (`reverse`); curved faces rejected; no crossing -> error. Bead end is cut square to the edge,
not flush with the plane (possible follow-up). Verified on the demo gusset: 75 mm -> 60.8 mm, as calculated.

## History (what was done, in order)
1. v1 viewer + weld types, STEP import via occt, dimensions, exports.
2. Fixed the gusset-to-upright **corner wrap** over many iterations (mitre/pivot attempts looked blocky) -> final
   section-sweep + fan wrap, smooth and continuous; user confirmed via screenshot.
3. Round-feature welding: fillets separate from clicked edge; degree-based stitch spacing with weld count;
   live info text.
4. Full audit pass with a new CAD-like demo model (11 parts incl. snipe gusset, square/round tube, pad plate, lap plate
   with plug holes + slot, 60-degree brace, butt plates): 13 failure points fixed (slot plug loops, rounded-corner
   selection, flip-side breakage, free-edge fake weld, start-dimension direction, stitch overlap on short edges,
   tack bunching on loops, block-like tacks, awkward inch entry, stray "null", alert popups). Added mm / decimal
   inch / fractional inch units with fraction entry, shop-size inch defaults, folded editor panel, Dims toggle.
5. Flat-face start/end limit (above).
6. V2.0.2: flat-face limit extends straight across bend radii (above).
7. V2.0.3: bead run-out beyond the edge is a straight continuation; source now saved as .b64.txt (connector can't return zips).

## V2.0.2 – flat-face stop now works across a bend radius (sheet metal)
Problem (JT, real part): the weld edge ends where a bend radius starts, so a picked flat face beyond the bend was never
reached ("weld never reaches the flat face you picked"). Fix: `solvePlaneExt` (engine.js) continues the path straight along
its end tangent (max 300 mm) to the plane, ignoring the bend radius; `extendChain` builds the extended chain inside
`buildWeld` (bead sections still cut from the real geometry). `onClick` pickPlane in core.js uses it so the direction
auto-flips correctly. Test: `node test/bend-extend.mjs` (synthetic bent sheet + gusset; weld 76 -> 84 mm).
Not yet verified on JT's real part: check the bead look over the radius and report. `installModel` is now exported for tests.

## V2.0.3 – bead run-out to the picked flat
In V2.0.2 the straight extension to the picked flat was built with the normal section sweep, which has no metal to cut beyond
the edge: the bead stopped at the bend and left a stray wedge. Now `buildSweep` (`profile` wrapper, uses `ch.ext0/ext1` set by
`extendChain`) repeats the last real section moved along the tangent, so the bead runs straight to the flat (cut square, not
flush). Extension segments reuse the neighbouring segment's `info`. Not yet verified on JT's real part.

## V2.0.4 – bead ends flush on the picked face (extrude-to-face)
Bead used to be cut square to the weld line at the plane crossing, so on an angled/tapered face one side of the bead passed
through the other part. Now `buildSweep` trims every ring point against the picked plane(s) (`P.planes`, `planesFor`): points
beyond the plane are pulled back along the tangent, and the ring at the weld end/start (offset 0) is moved onto the plane,
so the end lies flush in the face and tapers off progressively. Only the section-sweep builder does this (not the old ring
builder). Test: `node test/bend-tilt.mjs` (75-degree bend; checks no vertex passes the plane, 27 vertices on it).
Not yet verified on JT's real part.

## V2.0.5 – no more spikes at the picked face
V2.0.4 stretched bead points that were short of the face forward onto it (up to 4 legs, ~25 mm) and moved points beyond it
back along the tangent by sd/dm (huge when the weld meets the face at a shallow angle) -> long thin spikes on JT's real
bracket (gusset with rounded corner following a sheet-metal bend). Now (`trim` in `buildSweep`): "beyond" side is decided by where
the weld body is; points past the face slide back along the weld only if it meets the face head-on (dm>=0.35, <=3 legs), else are
flattened onto the face; flush-forward only if dm>=0.5 and <=1.5 legs. Tests: `test/bend-extend.mjs`, `bend-tilt.mjs`,
`bend-gusset.mjs` (replica of JT's gusset: tapered plate, R8 corner, selected straight edge + arc). Still not verified on JT's real part.

## V2.0.6 – bead no longer buried in the bend
JT's real bracket (wall leaning back ~105 deg, only the straight gusset edge selected): the straight run-out lay inside the bend
material. `buildSweep` now pushes any ring point that is inside the metal (`ctx.isInside`) onto the nearest surface (`ctx.snap`)
for chains extended by `extendChain`, before and after the plane trim (`pushOut`). Test: `PHI=105 node test/bend-obtuse.mjs`
(counts bead vertices inside material: 0). Not yet verified on JT's real part.

## V2.0.7 – exact cut at the picked face (replaces the V2.0.4-2.0.6 point moving)
JT: V2.0.6 "looks worse" (chamfered end, sliver at the face). Moving bead points (trim slide/flatten, V2.0.6 pushOut) caused slivers
and spikes, so all of that is OFF (`planes: null`, pushOut removed). Now `buildWeld` extends the chain `OVR = 3*maxLeg` past each picked
face, the sweep runs that far, and `MeshBuilder.clip` cuts the triangles exactly on the face plane (keeps the weld side, drops the rest;
`geometry()` compacts unused points). Same as a CAD extrude-to-face body: the part of the straight run-out that is inside the bend metal
is simply hidden by the metal. Reported length unchanged (to the face). Only when the end is exactly at the face (offset 0) and only in
the section-sweep builder. Tests: bend-extend/tilt/gusset/obtuse all clean (0 points past the face, 25 on it).
Open question to JT: on his bracket the gusset's rounded corner leaves a gap above the bend; the bead is visible through that gap from
the other side. Asked him for a photo of a real welded part to know how the weld should look there.

## Known leftovers / ideas
- Corner wrap verified on the demo only; **test on real customer STEP files** and report failures.
- Welds with "Keep bead on the metal" off and virtual (between 2 faces) welds still use the older ring builder.
- Old saved projects may not reattach to edges after chain-splitting changes.
- Groove cap de-dup when both seam edges are selected is not done.
- A few guarded debug hooks remain in `engine.js` (`globalThis.__dbgSweep`, harmless).
- `hitFace` does a linear triangle scan per hover; may need caching on very large parts.
- Bead end flush to the picked plane (optional).

## Working preferences (JT)
Direct, specific answers; push back when results don't match real shop experience. Test on real parts and screenshots
when visual quality matters (he judges bead appearance by eye). In CAD-parametric contexts: dimensions must be exact.
Always rebuild and re-run tests after changes; the deliverable is the rebuilt `dist/weld-visualizer.html`.

## LEAN MODE (default, the user has limited usage)
- Keep sessions short; one task per session. Read only the functions involved (grep, then small ranges); never read the 11 MB html.
- Verify with `npm run build` + `npm test` only. NO screenshots, browser/Playwright tests or synthetic test models unless the user asks;
  the user checks the result on his real parts and reports back.
- Do NOT package/upload to OneDrive after every change. Do it once when the user says "save" (or at the end): build, source zip,
  archive old version, update CLAUDE.md. Skip the dated CLAUDE.md copy if only the lean/protocol text changed.
- Short replies: what changed, what to test, nothing else. Batch several fixes into one build.

## SESSION PROTOCOL (read first, follow every session)
**Goal:** keep developing WeldViz with JT. The OneDrive folder `WeldViz` (personal Microsoft account, reached through the
Microsoft 365 connector) is the single source of truth. Sessions run in temporary cloud containers that get wiped, so
nothing is safe until it is saved there.

**Starting a session (bootstrap):**
1. `sharepoint_folder_search` for `WeldViz`; `read_resource` the folder to list files.
2. The connector CANNOT return .zip files, so the source is stored as base64 text: download the newest
   `weld-visualizerV<x.y.z>-source.b64.txt` with `read_resource` + `?as=file` (also this `CLAUDE.md`), then
   `base64 -d weld-visualizerV<x.y.z>-source.b64.txt > src.zip`, unzip into a new empty directory, `npm install`,
   `npm run build`, `npm test` (expect "ALL PASSED"). If the connector isn't enabled in the session, ask the user to attach
   the source zip (or enable the Microsoft 365 connector).
3. If the user attaches files that differ from OneDrive, ask which is newer (compare with `cmp`).

**Versioning and naming (never delete old versions):**
- Format `weld-visualizerV<major>.<minor>.<patch>`: bug fix = patch, new feature = minor, big rework = major.
- Current build goes in the `WeldViz/` root as `weld-visualizerV<x.y.z>.zip` (a zip of the html, because the connector
  upload limit is ~7-10 MB and the html is ~11 MB; the user unzips it on his work PC) plus
  `weld-visualizerV<x.y.z>-source.b64.txt` (base64 of a zip of: src, test, testdata, build.mjs, package*.json, CLAUDE.md, pngs; NO node_modules/dist).
- When a new version is saved, MOVE the previous version's files into `WeldViz/Archive/` (use `sharepoint_move_item`).
  Never delete or overwrite anything in OneDrive; a new version always gets a new file name.
- Also bump `version` in package.json and note the change in History below.

**Saving (when the user says "save" or at session end; see LEAN MODE):** rebuild, run `npm test`, save the new build + source zip to
OneDrive, archive the old ones, then UPDATE THIS FILE (current version, what changed, new known issues, next ideas) and
upload the updated `CLAUDE.md` to the OneDrive folder (replace the old CLAUDE.md; keep a dated copy in Archive first).
Keep this protocol section in the file. The user wants these instructions maintained continuously so a new session can
be started simply by pointing it at this folder.

**Current version:** V2.0.7. Older versions (V2, V2.0.1) and older CLAUDE.md copies are in Archive/.
**Usage note:** the user is on a plan with usage limits: batch requests, avoid reading the 11 MB html, prefer Sonnet.
