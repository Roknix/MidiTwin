<img src="app/icon.png" width="72" alt="">

# MidiHum

Turns one MIDI performance into believable second takes.

Doubling a line, for example an octave higher or on a second library, often sounds stiff because both tracks share exactly the same modulation and expression curves. MidiHum reads the MIDI part and creates variations that keep the phrasing of the original but breathe a little differently, as if another player had performed it.

![MidiHum main window](docs/screenshot.png)

## Features

- Varies **CC1 (modulation)**, **CC2 (breath)** and **CC11 (expression)** swell by swell: entry, rise, peak and level differ a little every time. Other controllers in the file can be added with a click
- Optional **velocity** variation with a tendency instead of plain random values: notes drift together, accents are kept, legato notes are left out by default
- Optional small **note timing** shifts that keep legato overlaps intact
- **Keyswitches** and controllers stay in front of the note they belong to
- Three levels of control: pick a preset, set the amount, open the details if you need them
- Optional **orchestral swells** and **wind breaths**
- Four variations at a time, side by side with the original, with a simple preview synth
- Several files at once, each with its own variation
- Reproducible results through a variation number
- English and German interface
- Works offline and never changes your original files

## Usage

MidiHum was made with Cubase on Windows in mind, but works with standard MIDI files in general.

1. Drag a MIDI part from the project window into an Explorer folder. This creates a `.mid` file.
2. Drop the file into MidiHum.
3. Pick a preset and a strength, then compare the variations with **Play**.
4. Drag the variation you like onto the track in your DAW.

The curves must be controller data inside the MIDI part. Track automation is not part of an exported MIDI file.

In Cubase, turn **Import Controller as Automation Tracks** off in the MIDI file import settings. Otherwise the curves end up as track automation.

## Development

Requires a current [Node.js](https://nodejs.org/) LTS version.

```sh
npm install
npm start            # run the app
npm test             # MIDI engine and file handling
npm run test:ui      # clicks through the interface, screenshots go to test/output
npm run build:win    # creates dist/MidiHum-win32-x64
```

| File | Purpose |
| --- | --- |
| `app/midi.js` | reads and writes standard MIDI files |
| `app/vary.js` | note timing, legato, keyswitches, puts a variation together |
| `app/shape.js` | shapes the controller curves |
| `app/velocity.js` | velocity variation |
| `app/breath.js` | orchestral swells and wind breaths |
| `app/session.js` | loaded files and output |
| `app/renderer.js`, `app/synth.js`, `app/i18n.js` | interface, preview synth, texts |

## Status

Early version. The amounts behind presets and strengths are estimates that are still being tuned by ear. The preview synth ignores the sustain pedal and pitch bend.

MidiHum is not affiliated with Steinberg. Cubase is a trademark of Steinberg Media Technologies GmbH.
