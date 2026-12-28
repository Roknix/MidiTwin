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
- Works offline and never changes your original files

## Download

Get the latest `MidiTwin-win-x64.zip` from the [releases page](../../releases), extract the whole folder and start `MidiTwin.exe`. Nothing has to be installed.

The app is not code-signed, so Windows SmartScreen may warn you on the first start. Choose **More info** and **Run anyway** if you downloaded it from this repository, or build it yourself as described below.

## Usage

Works with any DAW that can import and export standard MIDI files. **Tested with Cubase so far**, reports about other DAWs are welcome.

1. Export the part from your DAW as a `.mid` file. In Cubase you can simply drag it from the project window into an Explorer folder.
2. Drop the file into MidiTwin or use **Choose files…**.
3. Pick a preset and a strength, then compare the variations with **Play**.
4. Drag the variation you like onto the track in your DAW. If your DAW does not accept dragged files, use **Save…** and import the file there.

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
```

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
| `app/renderer.js`, `app/synth.js`, `app/i18n.js` | interface, preview synth, texts |

## Status

Early version, made for Windows 10 and 11 (64 bit). The amounts behind presets and strengths are estimates that are still being tuned by ear, so feedback from real productions is very welcome. The preview synth ignores the sustain pedal and pitch bend.

## Contributing

Bug reports, ideas and pull requests are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md). Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## How this was made

The idea, the requirements and the musical decisions come from a musician. Most of the code was written with the help of an AI assistant (Claude) and is covered by automated tests.

## License

Copyright (C) 2026 Roknix and contributors

MidiTwin is free software under the [GNU General Public License](LICENSE), version 3 or later. You may use, change and share it. If you distribute a modified version, you have to make its source code available under the same license. The music you create with MidiTwin is yours and is not affected by this.

MidiTwin is not affiliated with Steinberg. Cubase is a trademark of Steinberg Media Technologies GmbH.
