<img src="app/icon.png" width="72" alt="">

# MidiTwin

Turns one MIDI performance into believable second takes.

Doubling a line, for example an octave higher or on a second library, often sounds stiff because both tracks share exactly the same modulation and expression curves. MidiTwin reads the MIDI part and creates variations that keep the phrasing of the original but breathe a little differently, as if another player had performed it.

![MidiTwin main window](docs/screenshot.png)

## Features

- Varies **CC1 (modulation)**, **CC2 (breath)** and **CC11 (expression)** swell by swell: entry, rise, peak and level differ a little every time. Other controllers in the file can be added with a click
- Small **imperfections** such as overshooting a peak or hanging back, depending on the preset
- Optional **velocity** variation with a tendency instead of plain random values: notes drift together, accents are kept, legato notes are left out by default
- Optional small **note timing** shifts that keep legato overlaps intact
- **Keyswitches** and controllers stay in front of the note they belong to
- Three levels of control: pick a preset, set the amount, open the details if you need them
- Rebuilds the **smooth ramps** that get lost when a DAW exports controller curves as coarse single values, in a selectable resolution
- Optional **orchestral swells** and **wind breaths**
- Four variations at a time, side by side with the original, with a simple preview synth
- Several files at once, each with its own variation
- Reproducible results through a variation number
- English and German interface
- Built-in help and an example to try right away
- Works offline and never changes your original files

## Download

All versions are on the [releases page](../../releases). They have the same features and give the same results. Nothing has to be installed.

| Version | File | How to start |
| --- | --- | --- |
| Browser, any system | `MidiTwin-web.html` | Download it and open it with a double-click. It works offline, your files are not uploaded |
| Windows 10 and 11 | `MidiTwin-win-x64.zip` | Extract the whole folder and start `MidiTwin.exe` |
| Mac with Apple chip | `MidiTwin-mac-apple-silicon.zip` | Extract it and open `MidiTwin.app` |
| Mac with Intel chip | `MidiTwin-mac-intel.zip` | Extract it and open `MidiTwin.app` |

The desktop apps can drag a variation straight onto a track. In the browser you save it first.

The desktop apps are not signed with a paid certificate, so your system warns you on the first start. Only continue if you downloaded the file from this repository.

- **Windows:** choose **More info**, then **Run anyway**.
- **Mac:** try to open the app once, then go to **System Settings > Privacy & Security** and choose **Open Anyway**.

You can also put the web app on your own server, see [docs/hosting.md](docs/hosting.md).

## Usage

Works with any DAW that can import and export standard MIDI files. **Tested with Cubase so far**, reports about other DAWs are welcome.

1. Export the part from your DAW as a `.mid` file. In Cubase you can simply drag it from the project window into an Explorer folder.
2. Drop the file into MidiTwin or use **Choose files**. **Try an example** works without an own file.
3. Pick a preset and a strength, then compare the variations with **Play**.
4. Drag the variation you like onto the track in your DAW. If your DAW does not accept dragged files, save the variation and import the file there.

The curves must be controller data inside the MIDI part. Track automation is usually not part of an exported MIDI file. If your DAW turns controllers into track automation on import, look for an option to switch that off. In Cubase it is **Import Controller as Automation Tracks** in the MIDI file settings.

MidiTwin names notes like Cubase does, middle C is C3. Some DAWs call it C4 or C5, the MIDI note numbers are always the same.

## Development

Requires a current [Node.js](https://nodejs.org/) LTS version.

```sh
npm install
npm start            # run the app
npm test             # MIDI engine and file handling
npm run test:ui      # clicks through the interface, screenshots go to test/output
npm run build:win    # creates dist/MidiTwin-win32-x64
npm run build:mac    # creates dist/MidiTwin-darwin-arm64 and -x64, only on a Mac
npm run build:web    # creates dist/web/index.html
npm run test:web -- chrome   # tests that file in the installed Google Chrome
```

All versions share the same code. Only `app/main.js` and `app/preload.js` belong to the desktop apps and `web/bridge.js` to the web app.

| File | Purpose |
| --- | --- |
| `app/midi.js` | reads and writes standard MIDI files |
| `app/vary.js` | note timing, legato, keyswitches, puts a variation together |
| `app/shape.js` | shapes the controller curves |
| `app/ramps.js` | rebuilds smooth ramps between controller points |
| `app/uneven.js` | small imperfections of the curves |
| `app/velocity.js` | velocity variation |
| `app/breath.js` | orchestral swells and wind breaths |
| `app/session.js` | loaded files and output |
| `app/renderer.js`, `app/synth.js`, `app/i18n.js`, `app/help.js` | interface, preview synth, texts, help |

## Status

Early version. The Mac app is built and tested automatically, but has not been tried with a DAW on a real Mac yet. The amounts behind presets and strengths are estimates that are still being tuned by ear, so feedback from real productions is very welcome. The preview synth ignores the sustain pedal and pitch bend.

## Contributing

Bug reports, ideas and pull requests are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md). Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## How this was made

The idea, the requirements and the musical decisions come from a musician. Most of the code was written with the help of an AI assistant (Claude) and is covered by automated tests.

## License

Copyright (C) 2026 Roknix and contributors

MidiTwin is free software under the [GNU General Public License](LICENSE), version 3 or later. You may use, change and share it. If you distribute a modified version, you have to make its source code available under the same license. The music you create with MidiTwin is yours and is not affected by this.

MidiTwin is not affiliated with Steinberg. Cubase is a trademark of Steinberg Media Technologies GmbH.
