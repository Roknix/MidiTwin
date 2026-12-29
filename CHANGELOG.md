# Changelog

## 1.8.0

- **Web app**: the whole program in one HTML file for any current browser. It works offline and uploads nothing
- **Mac app** for Apple and Intel chips
- Built-in **help** in English and German, with a question mark next to each group of settings
- **Try an example** loads a short string line, so you can try MidiTwin without an own file
- Saving moved next to the playback controls and names the selected variation
- Results are the same as in 1.7.0, only the short code at the end of file names is different

## 1.7.0

- **Save…** and **Save all…** write variations as MIDI files, for DAWs that do not accept dragged files
- Texts no longer assume Cubase, MidiTwin works with any DAW that imports and exports MIDI files

## 1.6.0

- The resolution of rebuilt curves can be selected under File & keyswitches: High (default), Medium, Low or File (no added points)

## 1.5.0

- Curves are no longer coarse staircases after the round trip. DAWs such as Cubase export ramps as few single values, MidiTwin now rebuilds the smooth line in fine steps.
- The original is shown and played with ramps as well

## 1.4.0

- Curves are less perfect: small overshoots, hesitations and quicker drops, from hardly any for the pro section to clearly audible for the amateur orchestra. New slider **Unevenness** under Curves > Details, 0 % turns it off
- The fine tremble of the original performance is no longer copied into every variation

## 1.3.1

- Renamed the project to MidiTwin
- Released under the GNU General Public License, version 3 or later

## 1.3.0

- Optional velocity variation: notes drift together, accents are kept, legato notes are left out by default
- Controllers to vary can be selected, CC2 is varied by default as well

## 1.2.0

- New interface in three levels: preset, amount, details
- Variations can be dragged out directly and compared without restarting playback

## Earlier versions

- Curves vary swell by swell, optional orchestral swells and wind breaths, English and German interface
