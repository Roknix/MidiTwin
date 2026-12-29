// Builds dist/web/index.html: the whole web app in one file. It works by double-click and on any
// web server. Set IMPRINT_URL to show a link to a legal notice (needed for public sites in some countries).
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';

const { version } = JSON.parse(await fs.readFile('app/package.json', 'utf8'));
const imprint = process.env.IMPRINT_URL || '';
if (imprint && !/^(https:\/\/|\.?\/)/.test(imprint)) throw new Error('IMPRINT_URL must start with https:// or be a path');
const bridge = await build({
  entryPoints: ['web/bridge.js'], bundle: true, write: false, format: 'iife', target: ['chrome100', 'firefox100', 'safari15.4'],
  define: { __VERSION__: JSON.stringify(version), __IMPRINT__: JSON.stringify(imprint) }
});
const scripts = [bridge.outputFiles[0].text];
for (const f of ['i18n', 'help', 'synth', 'renderer']) scripts.push(await fs.readFile(`app/${f}.js`, 'utf8'));
const safe = scripts.map((s) => '\n' + s.replace(/\r\n/g, '\n').replace(/<\/script/gi, '<\\/script') + '\n');
const hashes = safe.map((s) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`).join(' ');
const icon = `data:image/png;base64,${(await fs.readFile('app/icon.png')).toString('base64')}`;

// Nothing may be loaded or sent anywhere, the browser enforces it
const policy = `default-src 'none'; script-src ${hashes}; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'`;
let html = (await fs.readFile('app/index.html', 'utf8')).replace(/\r\n/g, '\n');
const swap = (from, to) => { if (html.split(from).length !== 2) throw new Error(`Expected once in index.html: ${from}`); html = html.replace(from, () => to); };
swap(/content="default-src[^"]*"/, `content="${policy}"`);
swap('<title>MidiTwin</title>', `<title>MidiTwin</title>\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta name="description" content="Turns one MIDI performance into believable second takes. Runs entirely in your browser.">\n<link rel="icon" href="${icon}">\n<!-- MidiTwin ${version}, Copyright (C) 2026 Roknix and contributors, GPL-3.0-or-later, https://github.com/Roknix/MidiTwin -->`);
swap('<script src="i18n.js"></script><script src="help.js"></script><script src="synth.js"></script><script src="renderer.js"></script>', safe.map((s) => `<script>${s}</script>`).join('\n'));
await fs.mkdir('dist/web', { recursive: true });
await fs.writeFile('dist/web/index.html', html);
console.log('dist/web/index.html', Math.round(html.length / 1024), 'KB');
