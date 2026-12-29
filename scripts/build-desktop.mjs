// Builds the desktop app into dist/: node scripts/build-desktop.mjs win32 x64 | darwin arm64 | darwin x64
// The Windows version can be built on any system, the Mac version needs a Mac (for the signature).
import { packager } from '@electron/packager';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

const [platform = 'win32', arch = 'x64'] = process.argv.slice(2), mac = platform === 'darwin';
const pkg = JSON.parse(await fs.readFile('app/package.json', 'utf8'));
const electron = JSON.parse(await fs.readFile('node_modules/electron/package.json', 'utf8')).version;
const [dir] = await packager({
  dir: 'app', out: 'dist', overwrite: true, platform, arch, name: 'MidiTwin', electronVersion: electron,
  appVersion: pkg.version, appCopyright: 'Copyright (C) 2026 Roknix and contributors', prune: false,
  icon: mac ? 'assets/icon.icns' : 'app/icon.ico', appBundleId: 'io.github.roknix.miditwin', appCategoryType: 'public.app-category.music',
  win32metadata: { CompanyName: 'MidiTwin', FileDescription: 'MidiTwin', ProductName: 'MidiTwin' }
});
if (mac) {
  // Signature without an Apple account: Apple chips do not start unsigned apps
  const app = path.join(dir, 'MidiTwin.app');
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'inherit' });
  execFileSync('codesign', ['--verify', '--deep', '--strict', app], { stdio: 'inherit' });
} else {
  // Only the interface languages the app offers
  const locales = path.join(dir, 'locales');
  for (const f of await fs.readdir(locales)) if (!['en-US.pak', 'de.pak'].includes(f)) await fs.rm(path.join(locales, f));
}
// Both licenses belong into the package: ours and the one of Electron
await fs.rename(path.join(dir, 'LICENSE'), path.join(dir, 'LICENSE.electron.txt'));
await fs.copyFile('LICENSE', path.join(dir, 'LICENSE.txt'));
console.log(dir);
