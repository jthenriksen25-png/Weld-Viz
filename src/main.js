import { initScene } from './core.js';
import { buildUI, setupGlobalEvents } from './ui.js';
import * as core from './core.js';
import { S, hooks } from './state.js';

const $ = (s) => document.querySelector(s);
initScene($('#gl'), $('#view'), $('#labels'));
buildUI();
setupGlobalEvents();
window.__weld = { S, core, hooks };   // handy for debugging in the console
