# Open Mic Songbook

A small practice app for learning songs to play at open mic nights. It installs to an iPhone home screen and works offline.

## One song, one path

**Songs › Add a song** (`addsong.js`) takes a recording, plus an optional pasted chart and tab. `analyze.js` listens to it in a worker (beat, bars, key, chords), lines the chart up with it, and stores one time grid that every other tool follows. The song page then has six steps: Learn, Riffs, Play along, Coach, Stage, Record. `look.css` is the look (cobalt pages, white cards, lime for the next thing to do) and loads last. `home.js` holds the song list, the steps and a daily plan built from what the coach heard. `lesson.js` is the moving tab and fretboard, with loop, 25% to 100% speed and a mode that waits for each note.

**Video to tab** (`clip.js`, `tabscribe.js`): a video of one guitar becomes an editable tab. The notes come from Spotify's Basic Pitch model (Apache 2.0, in `vendor/notes`), the place on the neck from MediaPipe hand landmarks. It all runs on the device. Text, MIDI and video can be saved out. The tab is an estimate.

**Mute the guitar or vocals** (`stems.js`, `splitter.js`): splits a recording once with Hybrid Transformer Demucs, 6 sources (MIT, Meta), run by ONNX Runtime Web (MIT) on the graphics chip or the processor. The model in `vendor/split` is the original network re-exported for 2.6-second pieces with half-precision weights, which keeps memory near 1 GB. A known pattern is tried first on the graphics chip, and a wrong answer falls back to the processor. The Hear menu swaps the mix behind the song's one recording, so every tool follows.

For each song it shows:

- **Play:** the page for playing a song through. The current and next chord, beat dots, your lyrics with their chords lighting up line by line, and a 3D guitar showing each chord shape, all driven by one clock. With a backing track whose chords you have marked, that clock is the track's own playing position, so pausing, seeking, a YouTube ad or a speed change keeps everything in step. Without one, the app band plays. Speed (0.5× to 1×), From and Loop apply to all of it.
- **Learn it** (`learn.js`, from Play): breaks the open song into its chords, its hardest changes (ranked by finger movement), its distinct parts at four speeds, and the whole song, and suggests a capo when it makes the shapes easier. Riffs › **Teach me note by note** waits for each note through the microphone.
- **Coach me** (`coach.js`, from Play): listens while you play and compares every bar with the chart (chord heard, how late each change settles, how steady the strums are), then gives up to three rule-based tips with drills. **Watch my hands** uses MediaPipe hand landmarks on the device.
- **Guitar or piano** (`piano.js`, `piano3d.js`): one switch (`Inst`) that every tool asks. It holds the two-hand chord voicings, keyboard diagrams, a piano sound made on the device, the falling-notes picture and the 3D keyboard, which answers to the same calls as the 3D guitar.
- **Go on stage** (`stage.js`, `stage3d.js`, `space3d.js`, from Play): a flight through space whose black hole falls on the song's peak, drawn entirely by shaders with no picture files, or a real-time 3D club, arena or festival that follows the song clock, with a prompter, synthesised crowd and your camera on the video wall.
- **Studio** (`studio.js`, from Play): multitrack recording and mixing per song, with the app's band as tracks, EQ, compression, reverb, echo and amp drive per track, and WAV export. Tracks live in their own IndexedDB database and are not part of the backup file.
- **3D guitar looks:** an electric with glowing strings, or the wooden acoustic. The button under the guitar switches.
- **Song:** (was Chart and Lyrics) key and capo selector, a **Play along** that plays the whole song's chords with the next chord shown ahead (tap **Stage view with lyrics** for a full-screen version with big chords, beat dots and your saved lyrics scrolling along with the song; choose **Full song** from the top, or start from any section, with an optional loop of the whole song or one section), a **chord change drill**, a **Check** button under each chord diagram that listens to your strum, a **Find my key** tool that measures your vocal range, suggests the best key and capo for each song, and can listen to a record and name its key, a song map in chords and Nashville numbers, strum patterns that light up with the metronome, chord diagrams and a metronome.
- **Song, lyrics card:** a **Memorize** mode that hides some of the words, a **Follow line** mode that keeps the line you are reading bright, and paste your own lyrics and chords. Chords in `[C]` brackets or on their own line above the words are both recognized and moved to your key and capo. Includes auto-scroll and a Stage view for performing.
- **Practice:** (was Prep) a **timing report** for each take (where you rush or drag, with two charts), load a backing track for each song, either an audio file you own (stored on the phone, plays offline) or a YouTube link. Slow it to 0.75× or 0.85×, loop a section, use a **speed ladder** that speeds the loop up each time round, and have it start when you record. Record a run-through with the phone's microphone, with an optional count-in. Play takes back at slower speed, add notes, and share them.
- **Riffs:** Riff Lab. A fretboard that lights up the notes of any key and scale, backing tracks over 25 chord progressions (including I-IV-V, ii-V-I and the other common ones), 8 backing styles (rock, country boom-chuck, folk, ballad, half-time, funk, reggae, and the strum pattern chosen for the open song) in 4/4, 3/4 and 6/8, a choice of chord sounds (a plucked-string guitar, clean electric, pad, organ, electric piano), an **Effects** menu (dry, room, hall, chorus, echo, amp crunch, and lead with crunch and echo), a tap-tempo button, a one-bar count-in, a practice loop that repeats one chosen bar with no clicks or drums, a microphone tuner (standard and five alternate tunings), chord shapes up the neck (the E, D, C, A and G forms of the current chord), a **fretboard trainer** (find the note by playing or tapping) and a **riff checker** that listens and marks each step, a progression builder, and a button that loads the chords of any section of the open song. A **3D guitar** view (View › 3D guitar, above the fretboard) draws the same notes on a 3D neck and body that you can slide along, tilt and zoom; tapping a note works as on the flat board, and strings ring when a riff note plays. It uses three.js, kept in `vendor/` so it works offline, and loads only when you choose it. A capo setting draws the fretboard and riff tab from the capo, and follows the capo you set on the Song tab, a chord-tones-only view for soloing, and a riff builder (8 or 16 steps, with ready-made recipes). It can match the key and tempo of the song you have open.
- **CAGED** (the second button in the Chords tab): the five shapes of any major or minor chord on a whole-neck map, with chord tones, pentatonic or full scale, guided drills (five shapes, roots, arpeggios, I–IV–V in one spot, a shape quiz) and original melodies and riffs mapped into every shape.
- **Follow Along:** a play-along screen where each note lights up on a fretboard as it arrives, with a scrolling tab line, 50/75/100% speed, A–B loop, guide notes, click and count-in. Opens from Riff Lab, CAGED melodies.
- **Practice:** also a **practice log** (streak, minutes, a plan for today and a ten-week calendar), a practice plan, listening links and open mic checklists.
- **One Stage view:** the same full-screen Stage (big chords, beat dots, your lyrics) starts from the Song tab (play-along or the lyrics card's Stage view button).
- **Folded sections:** on Song, Strumming, Chord change drill and Metronome fold away until you open them, and remember how you left them.
- **Look:** soft surfaces with shadows instead of outlines, a pill tab bar, and a floating metronome dock, in the app's rain blue and amber.
- **Tabs:** Songs, Play, Song, Riffs, Chords, Practice, More. The Guide opens from More. The Backing track card shows on Play, Song and Practice (above Record a take). Record a take and the Set list are in Practice. Old links to the Lyrics tab open the Song tab at its lyrics.
- **Follow your own recording:** on the Song tab, add an audio file (or YouTube link) in the Backing track card, press **Time my track**. It first looks the song up on [LRCLIB](https://lrclib.net), a free service with the time each lyric line is sung, picks the version whose length matches your track, and works out the tempo and where every section starts (allowing for choruses sung ahead of the bar). The lyrics and chords scroll on the same screen so you can check it, Earlier and Later nudge it, and Save also stores those lyrics with their chords if the song has none. Only the song's title and artist are sent. It needs the chart to follow the recording section by section: the built-in songs follow their album versions, so use the album version, not a live or radio edit. If the song is not found (or you are offline), or the chart does not follow that recording closely enough to time it safely (a shortened chart runs out of bars or puts lines in its solos), it says so and falls back to tapping: tap along with the beat for a few seconds, tap once on the first beat of the first chord, and the app places every chord from the tempo. A click then plays over the track so you can check it; tap when a section starts to line it up again if the band drifts, and nudge it earlier or later. **Tap each chord** is still there for tapping every bar yourself or fixing one section. The marks are saved on your device (and in your backup). After that, with **Use my track** ticked, **Play along** and **Stage view** follow the real recording at its real speed, and so does the **Play** tab. Audio files stay on your device and are never uploaded.
- **Set list:** in the Practice tab, put your songs in the order you will play them. They show first, numbered, in the song bar, and a Previous / Next bar sits under the song name. When a song finishes in Stage view it shows a **Play next song** button, or rolls on by itself with **Auto-play next**.
- **Lyrics auto-scroll wait:** the lyrics card on the Song tab has a **Wait** menu (no wait, out the intro, or 5 to 30 seconds). Press start with "Start track too" ticked and the lyrics stay put through the intro, then scroll on time.
- **Chords:** a chord finder. Pick any root and type (triads, sevenths, sus, add9, 6ths, power chords) to see every way to play it, from open shapes to barre shapes up the neck, with a colour-coded map of where each sits on the whole neck. A second mode shows all the chords of any key. Includes slash chords and tips. The Song tab's chord diagrams have a More button that jumps here. Tap **☆ Use in song** under any shape to save it for the current song: the Song tab then draws your shape for that chord (marked ★), and the saved list at the top of the Chords tab lets you remove it. Saved shapes are included in the backup. It is `chords.js`.
- **Guide:** a field guide that works offline: how to add a song and follow the path, with a first-10-minutes checklist, a one-page flow chart of how music theory fits together, notes and keys on a guitar neck or a piano (a switch at the top, guitar by default), how chords are built (tap a chord to see and hear it, plus a chord builder), the circle of fifths and fourths, a searchable glossary of about 90 terms, and a **Quiz** of five-question rounds (fretboard notes, keys, chords, fifths and fourths, words, and an ear test) with a reason shown for every answer. It is the file `guide.html`, opened from More.
- **Fretboard in a Week:** a seven-day course on every note of the neck, with drills, a timed quiz, free play over a drone and a tuning check. It is the file `fretboard.html`, opened from More, Practice and the trainer in Riffs. Guitar only.
- **Practice routines:** in Practice, plans that run over days (a one-week mix, two weeks of fingerpicking, the Stairway intro in four sessions) with ticks that go into the backup.

## Install on an iPhone

1. Open the app's address in **Safari**.
2. Tap the **Share** button, then **Add to Home Screen**.
3. Open it from the home screen icon.

## Privacy

Lyrics, notes, ticks and recordings are stored only on the device that made them. Nothing is uploaded. Coach me › Watch my hands downloads the MediaPipe hand tracker from jsDelivr and its model from Google the first time; the video itself never leaves the device. Studio tracks are not in the backup, so export mixes you want to keep. Use **More › Save a backup** for lyrics and settings, and **Share** on each take to keep recordings.

## One home

This app is the only place the songbook is worked on. Older Claude pages were folded into it and are kept as copies only.

| Older page | Where it is now |
|---|---|
| Open Mic Songbook (artifact) | The whole app |
| No Stranger to the Rain | A built-in song |
| Riff Lab | Riffs tab |
| Whatisanote Field Guide | More › Open the guide (`guide.html`) |
| Fretboard in a Week | More, Practice or Riffs › Open Fretboard in a Week (`fretboard.html`) |
| Guitar Practice Routines, Stairway lesson plan | Practice › Practice routines (`ROUTINES` in `app.js`) |
| Songbook design directions | Picked and built in 1.x. New looks are proposed as pictures first, then built here. |

**More › Add to this app** tells its owner how to add a song or ask for a change.

## Adding songs

Use **Songs › Add a song** in the app. Built-in songs live in `songs.js`. The comment at the top of that file explains every field. Songs can also be added in the app from a `.json` song file with the same fields (**More › Add a song from a file**) or by pasting a chord chart (**More › Add a song from a pasted chart**), which finds the chords, guesses the key and writes the chords as numbers.

No lyrics are stored in this repository.

## Releasing a change

Bump `VERSION` in `sw.js` and `APP_VERSION` in `app.js`. Installed copies show an **Update** prompt the next time they open.
