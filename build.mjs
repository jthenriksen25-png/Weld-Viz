import { build } from 'esbuild';
import fs from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', legalComments: 'none' });
let js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const glue = fs.readFileSync('node_modules/occt-import-js/dist/occt-import-js.js', 'utf8').replace(/<\/script/gi, '<\\/script');
const wasm = fs.readFileSync('node_modules/occt-import-js/dist/occt-import-js.wasm').toString('base64');
let html = fs.readFileSync('src/index.template.html', 'utf8');
const css = fs.readFileSync('src/style.css', 'utf8');
// use function replacers so "$" in code is not treated as a pattern
html = html.replace('/*__CSS__*/', () => css).replace('__WASM_B64__', () => wasm).replace('__OCCT_GLUE__', () => glue).replace('__APP_JS__', () => js);
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/weld-visualizer.html', html);
console.log('built', (html.length / 1e6).toFixed(2), 'MB (app js', (js.length / 1e3).toFixed(0), 'KB)');
