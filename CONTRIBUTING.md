# Contributing

Thanks for helping! Bug reports and listening impressions are as valuable as code.

## What MidiTwin is

It takes a part that somebody has performed and creates believable second takes of it. Contributions fit well if they

- make variations sound more like another player,
- keep the original recognisable,
- can be switched off,
- keep the simple path simple: preset first, details only for those who want them.

MidiTwin is not meant to become a DAW, a composition tool or a sample player.

## Reporting a problem

Please use the issue form. A small MIDI file that shows the problem helps most. **Only attach music you are allowed to publish**, issues are public. A few made-up bars are usually enough.

## Code

See the README for setup. Before opening a pull request:

1. Run `npm test` and `npm run test:ui`. For the web app also `npm run build:web` and `npm run test:web -- chrome`. All systems and browsers are tested automatically in the pull request.
2. Add a test if you change how variations are calculated.
3. Add new texts in English and German to `app/i18n.js` or `app/help.js`. If you do not speak one of them, say so in the pull request.
4. Everything except `app/main.js`, `app/preload.js` and `web/bridge.js` is shared by all versions and must not use Node, Electron or browser-specific features.
5. Keep dependencies out of the app itself, it currently has none besides Electron.

Results must stay reproducible: the same file, settings and variation number always give the same output. If a change alters existing results, mention it in the changelog.

By contributing you agree that your work is published under the license of this project (GPL-3.0-or-later). Using AI tools is fine as long as you understand and have tested what you submit.
