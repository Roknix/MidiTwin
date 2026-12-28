// Builds dist/MidiHum-win32-x64 (also works on Linux and macOS, no Wine needed).
import { packager } from '@electron/packager';
import fs from 'node:fs/promises';
import path from 'node:path';

const pkg = JSON.parse(await fs.readFile('app/package.json', 'utf8'));
const electron = JSON.parse(await fs.readFile('node_modules/electron/package.json', 'utf8')).version;
const [dir] = await packager({
  dir: 'app', out: 'dist', overwrite: true, platform: 'win32', arch: 'x64', name: 'MidiHum', electronVersion: electron,
  appVersion: pkg.version, icon: 'app/icon.ico', prune: false,
  win32metadata: { CompanyName: 'MidiHum', FileDescription: 'MidiHum', ProductName: 'MidiHum' }
});
// Only the interface languages the app offers
const locales = path.join(dir, 'locales');
for (const f of await fs.readdir(locales)) if (!['en-US.pak', 'de.pak'].includes(f)) await fs.rm(path.join(locales, f));
console.log(dir);
