// Web app: the same interface as the preload script of the desktop apps, but everything runs in the page.
const { createSession, MAX_BYTES } = require('../app/session');
const { example } = require('../app/example');
const session = createSession();

async function read(file) {
  if (file.size > MAX_BYTES) return { name: file.name, error: 'tooBig' };
  try { return { name: file.name, data: new Uint8Array(await file.arrayBuffer()) }; } catch { return { name: file.name, error: 'failed' }; }
}
function download({ name, data }) {
  const url = URL.createObjectURL(new Blob([data], { type: 'audio/midi' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

window.api = {
  platform: 'web', version: __VERSION__, imprint: __IMPRINT__,
  // Only Chromium browsers can drag a generated file out of a page
  canDrag: /Chrom(e|ium)\//.test(navigator.userAgent) && !/Mobile|Android/.test(navigator.userAgent),
  pathOf: (file) => file,
  load: async (files) => session.load(await Promise.all(files.slice(0, 13).map(read))),
  example: async () => session.load([example()]),
  generate: async (opt, seed) => { try { return { data: session.generate(opt, seed) }; } catch (err) { return { error: err.message }; } },
  async save(i, v) {
    try {
      const list = session.output(i, v);
      if (!list.length) return 'failed';
      for (const [k, f] of list.entries()) { if (k) await new Promise((r) => setTimeout(r, 200)); download(f); }
      return 'saved';
    } catch { return 'failed'; }
  },
  dragOut(e, i, v) {
    const [f] = session.output(i, v);
    if (!f) return e.preventDefault();
    const name = f.name.replace(/[:\\/*?"<>|]/g, '_');
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData('DownloadURL', `audio/midi:${name}:data:audio/midi;base64,${btoa(Array.from(f.data, (b) => String.fromCharCode(b)).join(''))}`);
  }
};
