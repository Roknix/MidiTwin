// Builds dist/MidiTwin-win32-x64 (also works on Linux and macOS, no Wine needed).
import { packager } from '@electron/packager';
import fs from 'node:fs/promises';
import path from 'node:path';

const pkg = JSON.parse(await fs.readFile('app/package.json', 'utf8'));
const electron = JSON.parse(await fs.readFile('node_modules/electron/package.json', 'utf8')).version;
const [dir] = await packager({
  dir: 'app', out: 'dist', overwrite: true, platform: 'win32', arch: 'x64', name: 'MidiTwin', electronVersion: electron,
  appVersion: pkg.version, appCopyright: 'Copyright (C) 2026 Roknix and contributors', icon: 'app/icon.ico', prune: false,
  win32metadata: { CompanyName: 'MidiTwin', FileDescription: 'MidiTwin', ProductName: 'MidiTwin' }
});
// Only the interface languages the app offers
const locales = path.join(dir, 'locales');
for (const f of await fs.readdir(locales)) if (!['en-US.pak', 'de.pak'].includes(f)) await fs.rm(path.join(locales, f));
// Both licenses belong into the package: ours and the one of Electron
await fs.rename(path.join(dir, 'LICENSE'), path.join(dir, 'LICENSE.electron.txt'));
await fs.copyFile('LICENSE', path.join(dir, 'LICENSE.txt'));
console.log(dir);
