// Help texts. A string is a paragraph, an array is a list, { terms } explains names,
// { web } and { desktop } only appear in that version. Keep both languages in step.
const HELP = {
  en: [
    { id: 'start', title: 'Getting started', body: [
      'You double a line on a second library or an octave higher, and it sounds stiff because both tracks move in exactly the same way. MidiTwin turns your part into new versions that sound like somebody else played it.',
      ['Export the part from your DAW as a MIDI file and drop it into the window.', 'Compare the four variations. Click one and press Play to hear it next to your original.', 'Nothing you like? Press New variations.', 'Save the one you want and put it on the second track.'],
      'Your original file is never changed. The built-in sound is deliberately simple. It is only there for comparing, so make the final decision with your own library.'] },
    { id: 'presets', title: 'Presets and strength', body: [
      'The preset decides who is playing, the strength decides how different it gets. Often these two are all you need.',
      { terms: [['Pro', 'Very tight, with tiny differences.'], ['Semi-pro', 'Clearly a second take, but still together. A good place to start.'], ['Amateur', 'Loose entries and uneven dynamics.'], ['Soloists', 'Good timing, but more freedom in the dynamics.'], ['Winds', 'Like Semi-pro, with short breaths in long passages.'], ['Laid-back', 'Comes in a little later and builds up more slowly.']] },
      'Random also rolls whether the player tends to be early or late, soft or loud. This can surprise you, in both directions.',
      'Save current settings keeps your own mix as a preset.'] },
    { id: 'curves', title: 'Curves', body: [
      'These are the controllers that shape the dynamics, usually CC1 (modulation) and CC11 (expression). Click a controller to include it or leave it out.',
      { terms: [['Amount', 'How far a variation may move away from your original.'], ['Entry', 'Whether the curves start moving earlier or later.'], ['Rise', 'Whether the peak comes sooner or later.'], ['Dynamic range', 'A smaller or larger difference between soft and loud.'], ['Level', 'Everything a bit softer or louder.'], ['Unevenness', 'Small slips, like those of a hand on a fader. 0 % gives clean curves.']] },
      'Double-click a slider to reset it.'] },
    { id: 'timing', title: 'Note timing', body: [
      'Moves notes by a few milliseconds, because two players never start at exactly the same moment. Legato stays connected and the rhythm stays intact.',
      'Switch it off if every note has to stay exactly where it is.'] },
    { id: 'velocity', title: 'Velocity', body: [
      'Changes how hard the notes are played. This is mostly useful for short notes, because many libraries control long notes with the curves instead.',
      'Legato notes are left out at first. Many libraries use their velocity to choose the speed of the transition, so changing it could give you a different kind of slide.'] },
    { id: 'breathing', title: 'Breathing', body: [
      { terms: [['Orchestral swells', 'Adds a slow, gentle rise and fall on top of the curves.'], ['Wind breaths', 'Ends a longer note slightly early now and then, so the player could take a breath. Legato is interrupted there.']] }] },
    { id: 'file', title: 'File and keyswitches', body: [
      { terms: [['Keyswitches', 'Very low or high notes that only change the articulation. Set the range so that MidiTwin does not treat them as music. Your library’s manual tells you which notes it uses.'], ['Curve resolution', 'High gives the smoothest curves. Choose a lower setting if you want fewer points to edit by hand.'], ['Tempo', 'Only needed if the MIDI file does not contain a tempo.'], ['Variation number', 'The same file, settings and number always give the same result. Write it down if you want to come back to it.']] }] },
    { id: 'daw', title: 'Back into your DAW', body: [
      { desktop: 'Drag a variation from its card straight onto the track. If your DAW does not accept that, save it and import the file.' },
      { web: 'Save the variation and import the file into your DAW, or drag it from your downloads onto the track. In Chrome and Edge you can also drag a card into a folder.' },
      'In Cubase, check the import settings if the curves end up on automation lanes: Import Controller as Automation Tracks should be switched off.'] },
    { id: 'trouble', title: 'If something looks wrong', body: [
      { terms: [['There are no curves', 'They are probably track automation in your DAW. Only controller data inside the MIDI part ends up in the exported file.'], ['A control is greyed out', 'Point at it to see why.'], ['The notes are an octave off', 'They are not, only the names differ. MidiTwin calls middle C C3, some DAWs call it C4 or C5.'], ['Two tracks sound hollow or phasey', 'This can happen when both use the same library and the same samples. Try another library, section or mic position for the second track.']] }] },
    { id: 'keys', title: 'Mouse and keyboard', body: [
      { terms: [['Space bar', 'Play and stop'], ['Click into the curves', 'Start from there'], ['Ctrl + mouse wheel', 'Zoom'], ['Double-click a slider', 'Reset it']] }] },
    { id: 'privacy', title: 'Your files', body: [
      { web: 'MidiTwin runs in your browser. Your MIDI files stay on this device and are not uploaded. Your presets and settings are saved in this browser only.' },
      { desktop: 'MidiTwin works offline. Your MIDI files, presets and settings stay on this computer.' }] }
  ],
  de: [
    { id: 'start', title: 'Erste Schritte', body: [
      'Du doppelst eine Linie mit einer zweiten Library oder eine Oktave höher, und es klingt steif, weil sich beide Spuren exakt gleich bewegen. MidiTwin macht aus deinem Part neue Versionen, die klingen, als hätte sie jemand anderes eingespielt.',
      ['Exportiere den Part aus deiner DAW als MIDI-Datei und zieh ihn ins Fenster.', 'Vergleiche die vier Varianten. Klick eine an und drück auf Abspielen, dann hörst du sie neben deinem Original.', 'Nichts Passendes dabei? Klick auf Neue Varianten.', 'Speichere die Variante, die dir gefällt, und leg sie auf die zweite Spur.'],
      'Deine Originaldatei wird nie verändert. Der eingebaute Klang ist bewusst einfach gehalten und nur zum Vergleichen da. Entscheide am Ende mit deiner eigenen Library.'] },
    { id: 'presets', title: 'Presets und Stärke', body: [
      'Das Preset bestimmt, wer spielt. Die Stärke bestimmt, wie groß der Unterschied wird. Oft reichen diese beiden Einstellungen schon.',
      { terms: [['Profi', 'Sehr eng zusammen, nur kleinste Unterschiede.'], ['Semiprofi', 'Klar ein zweiter Take, aber noch gut zusammen. Ein guter Startpunkt.'], ['Amateur', 'Lockere Einsätze und ungleichmäßige Dynamik.'], ['Solisten', 'Gutes Timing, aber mehr Freiheit in der Dynamik.'], ['Bläser', 'Wie Semiprofi, mit kurzen Atempausen in langen Passagen.'], ['Träge', 'Setzt etwas später ein und baut sich langsamer auf.']] },
      'Zufall würfelt auch aus, ob der Spieler eher früh oder spät, leise oder laut spielt. Das kann dich überraschen, im Guten wie im Schlechten.',
      'Mit „Aktuelle Einstellung speichern“ legst du deine eigene Mischung als Preset ab.'] },
    { id: 'curves', title: 'Kurven', body: [
      'Das sind die Controller, die die Dynamik formen, meistens CC1 (Modulation) und CC11 (Expression). Klick einen Controller an, um ihn einzubeziehen oder wegzulassen.',
      { terms: [['Menge', 'Wie weit sich eine Variante vom Original entfernen darf.'], ['Einsatz', 'Ob sich die Kurven früher oder später bewegen.'], ['Anstieg', 'Ob der Höhepunkt früher oder später kommt.'], ['Dynamikumfang', 'Weniger oder mehr Unterschied zwischen leise und laut.'], ['Pegel', 'Alles etwas leiser oder lauter.'], ['Unruhe', 'Kleine Ungenauigkeiten, wie von einer Hand am Regler. Bei 0 % bleiben die Kurven sauber.']] },
      'Ein Doppelklick auf einen Regler setzt ihn zurück.'] },
    { id: 'timing', title: 'Noten-Versatz', body: [
      'Verschiebt Noten um ein paar Millisekunden, denn zwei Spieler setzen nie genau gleichzeitig ein. Legato bleibt verbunden und der Rhythmus bleibt erhalten.',
      'Schalte es aus, wenn jede Note exakt an ihrem Platz bleiben muss.'] },
    { id: 'velocity', title: 'Velocity', body: [
      'Verändert, wie stark die Noten angeschlagen werden. Das lohnt sich vor allem bei kurzen Noten, denn lange Noten steuern viele Libraries über die Kurven.',
      'Legato-Noten bleiben erst mal außen vor. Viele Libraries wählen über deren Velocity die Geschwindigkeit des Übergangs, eine Änderung könnte also einen anderen Übergang auslösen.'] },
    { id: 'breathing', title: 'Atmen', body: [
      { terms: [['Orchesteratmen', 'Legt ein langsames, sanftes Auf und Ab über die Kurven.'], ['Atempausen für Bläser', 'Lässt ab und zu eine längere Note etwas früher enden, damit der Spieler Luft holen könnte. Das Legato wird dort unterbrochen.']] }] },
    { id: 'file', title: 'Datei und Keyswitches', body: [
      { terms: [['Keyswitches', 'Sehr tiefe oder hohe Noten, die nur die Artikulation umschalten. Stell den Bereich ein, damit MidiTwin sie nicht wie Musik behandelt. Welche Noten das sind, steht im Handbuch deiner Library.'], ['Auflösung der Kurven', 'Hoch ergibt die weichsten Kurven. Nimm eine niedrigere Stufe, wenn du weniger Punkte von Hand bearbeiten willst.'], ['Tempo', 'Nur nötig, wenn in der MIDI-Datei kein Tempo steht.'], ['Varianten-Nummer', 'Gleiche Datei, gleiche Einstellungen und gleiche Nummer ergeben immer dasselbe Ergebnis. Notier sie dir, wenn du später darauf zurückkommen willst.']] }] },
    { id: 'daw', title: 'Zurück in die DAW', body: [
      { desktop: 'Zieh eine Variante von ihrer Karte direkt auf die Spur. Falls deine DAW das nicht annimmt, speichere sie und importiere die Datei.' },
      { web: 'Speichere die Variante und importiere die Datei in deine DAW oder zieh sie aus den Downloads auf die Spur. In Chrome und Edge kannst du eine Karte auch in einen Ordner ziehen.' },
      'Landen die Kurven in Cubase auf Automationsspuren, schau in die Importeinstellungen: Controller sollten dort nicht als Automationsspuren importiert werden.'] },
    { id: 'trouble', title: 'Wenn etwas nicht passt', body: [
      { terms: [['Es gibt keine Kurven', 'Wahrscheinlich liegen sie in deiner DAW als Spurautomation. In der exportierten Datei landen nur Controller-Daten, die im MIDI-Part selbst stecken.'], ['Ein Regler ist ausgegraut', 'Zeig mit der Maus darauf, dann siehst du den Grund.'], ['Die Noten liegen eine Oktave daneben', 'Nein, nur die Namen sind anders. Das mittlere C heißt in MidiTwin C3, in manchen DAWs C4 oder C5.'], ['Zwei Spuren klingen hohl oder phasig', 'Das kann passieren, wenn beide dieselbe Library und dieselben Samples nutzen. Probier für die zweite Spur eine andere Library, Gruppe oder Mikrofonposition.']] }] },
    { id: 'keys', title: 'Maus und Tastatur', body: [
      { terms: [['Leertaste', 'Abspielen und stoppen'], ['Klick in die Kurven', 'Ab dieser Stelle abspielen'], ['Strg + Mausrad', 'Zoomen'], ['Doppelklick auf einen Regler', 'Zurücksetzen']] }] },
    { id: 'privacy', title: 'Deine Dateien', body: [
      { web: 'MidiTwin läuft in deinem Browser. Deine MIDI-Dateien bleiben auf diesem Gerät und werden nicht hochgeladen. Presets und Einstellungen speichert nur dieser Browser.' },
      { desktop: 'MidiTwin arbeitet offline. Deine MIDI-Dateien, Presets und Einstellungen bleiben auf diesem Computer.' }] }
  ]
};
