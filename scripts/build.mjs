/**
 * Builds the browser versions.
 *   npm run site       -> dist/site       ready for any static host, Cloudflare included
 *   npm run extension  -> dist/extension  ready for Chrome, Edge and Brave
 */
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const target = process.argv[2];
if (target !== 'site' && target !== 'extension') { console.error('Say what to build: site or extension'); process.exit(1); }
const root = fileURLToPath(new URL('..', import.meta.url)), out = join(root, 'dist', target), raw = join(root, 'dist', '.raw');
for (const d of [out, raw]) rmSync(d, { recursive: true, force: true });
execFileSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['expo', 'export', '--platform', 'web', '--output-dir', raw], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'], shell: process.platform === 'win32' });

const files = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name));
mkdirSync(join(out, 'fonts'), { recursive: true });
let js = readFileSync(files(join(raw, '_expo')).find((f) => f.endsWith('.js')), 'utf8');

// Fonts move to a plain folder: hosts skip "node_modules", trip over "@", and extensions ban names starting with "_".
for (const f of files(join(raw, 'assets'))) {
  const url = '/' + f.slice(raw.length + 1).replaceAll('\\', '/');
  if (!js.includes(url)) continue;
  js = js.replaceAll(url, `/fonts/${basename(f)}`);
  renameSync(f, join(out, 'fonts', basename(f)));
}

const about = 'A calculator that turns into yours. Scientific, graphing and solving, with a different animation on every press.';
/** One page. `box` fixes the size, which a toolbar popup needs. */
const page = (script, box, head = '') => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<title>Calculator</title>
${head}<style>
html, body { margin: 0; background: #EDEFEA; color-scheme: light; ${box ? `width: ${box[0]}px; height: ${box[1]}px;` : 'height: 100%;'} }
body { overflow: hidden; -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none; }
input { -webkit-user-select: text; user-select: text; }
input:focus { outline: none; }
#root { display: flex; height: ${box ? `${box[1]}px` : '100dvh'}; }
</style>
</head>
<body>
<noscript>Turn on JavaScript to use the calculator.</noscript>
<div id="root"></div>
<script src="${script}" defer></script>
</body>
</html>
`;

if (target === 'site') {
  // A fresh name per build, so nobody is left with yesterday's copy.
  let h = 5381;
  for (let i = 0; i < js.length; i++) h = ((h * 33) ^ js.charCodeAt(i)) >>> 0;
  const name = `app-${h.toString(36)}.js`;
  writeFileSync(join(out, name), js);
  writeFileSync(join(out, 'index.html'), page(`/${name}`, null, `<meta name="description" content="${about}">\n<meta name="theme-color" content="#EDEFEA">\n<link rel="icon" href="/favicon.png">\n`));
  cpSync(join(root, 'extension', 'icons', '128.png'), join(out, 'favicon.png'));
} else {
  // Never reached by the app, and extension stores refuse packages that contain eval.
  js = js.replace(/\beval\(([^()]*)\)/g, '(()=>{throw new Error("unavailable")})()');
  if (/[^.\w]eval\(|new Function\(/.test(js)) throw new Error('The bundle still contains eval, which extension stores refuse');
  cpSync(join(root, 'extension'), out, { recursive: true });
  writeFileSync(join(out, 'calculator.js'), js);
  writeFileSync(join(out, 'popup.html'), page('calculator.js', [400, 600]));
  writeFileSync(join(out, 'panel.html'), page('calculator.js', null));
}
rmSync(raw, { recursive: true, force: true });
if (!existsSync(join(out, 'fonts')) || !readdirSync(join(out, 'fonts')).length) throw new Error('No fonts were found in the build');
console.log(`Built dist/${target}: ${files(out).length} files`);
