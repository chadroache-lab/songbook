# One song, one path

**Why.** Lyrics, tabs and backing tracks were loaded in different places. When they came from different versions of a song, nothing lined up. The app should help its owner get better at guitar quickly, from one source per song.

**Goals.** One screen to add a song. Every tool follows that one recording. A clear next step. Video of a guitar turned into tab.

**Not goals.** Writing out a solo from a full band mix, reading audio from YouTube or streaming services, storing lyrics or charts in this repository.

**Approaches considered.**
1. Keep the separate loaders and add a checklist. Cheap, but mismatched sources remain. Rejected.
2. One recording as the clock, with the chart aligned to it. Chosen.
3. A server for transcription. Better models, but it costs money, needs uploads and ends offline use. Rejected.

**Design.** `analyze.js` finds beat, bars, key and chords, then aligns the pasted chart to the recording by dynamic programming, trying all twelve shifts so a chart in another key becomes a capo. The result is the per-bar `marks` the app already used, so Play, Learn, Coach, Stage and Studio needed no new clock. The user checks it on one page before saving.

**Video to tab.** Notes come from Basic Pitch. Each note can be played in several places, so a path search picks hand positions with the least movement. MediaPipe hand landmarks then say where along the neck the hand is. Hand size gives the scale of the neck, because the camera angle is unknown. Low-confidence notes carry a question mark, and every note can be moved.

**Known limits.** Chords drafted from a full band contain errors. Tab from video is an estimate, weaker for strummed chords than for single notes, and weaker still with talking or other instruments.

**Muting the guitar or vocals (added 2.1.0).** Models compared on six test mixes with known parts:

| Version | Guitar left | Vocals left | Peak memory |
|---|---|---|---|
| Demucs 6 sources, 7.8 s pieces | -22 dB | -19 dB | 2.6 GB |
| Same, 2.6 s pieces (chosen) | -21 dB | -19 dB | 1.0 GB |
| BS-RoFormer 6 sources | not scored | not scored | ran out of memory at 15 GB |

The guitar and vocals are stored as 8-bit blocks with their own scale, about 45 MB for four minutes. "No guitar" is the original minus the guitar, so nothing else is lost to the split. Worst case was strummed acoustic guitar, at -9 dB.
