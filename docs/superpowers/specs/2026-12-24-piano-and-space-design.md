# Piano option and space flight

**Why:** play and learn every song on piano with the same tools as guitar, and a stage view that is a flight through space in place of the crowd.

## Piano
- One switch, saved on the device, on the Play, Song and Chords tabs. Everything follows it at once.
- No capo at a piano: chords are shown in the key they sound in. The guitar's capo is kept for when you switch back.
- Voicing: bass note (or slash bass) in the left hand, the whole chord in the right, in the inversion nearest middle C so changes stay small.
- `Inst.mount` stands in for `guitar3d.mount`. Each instrument has its own canvas and is loaded the first time it is needed.
- Guitar tabs keep their data. Each string and fret is read as a pitch, so nothing has to be converted or saved twice.

## Space
- Journey: nebula, spiral galaxy, ringed planet, black hole, tunnel, second nebula, second galaxy, supernova at the end.
- The horizon is crossed at the start of the strongest section near 64% of the song.
- The sky is painted small first, then sharpened in tiles at a pace set by the device, so the flight never waits.
- Club, arena and festival stay in the Scene menu.

## Approaches considered
- A separate piano app or tab: rejected, because it would split the one-song flow.
- Video or photo backgrounds for space: rejected, because of size offline and because they cannot follow the song.

## Limits
- A recording can have guitar and vocals muted, not piano.
- No MIDI keyboard input. The app listens through the microphone.
