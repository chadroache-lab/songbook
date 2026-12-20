# Open Mic Songbook

A small practice app for learning songs to play at open mic nights. It installs to an iPhone home screen and works offline.

For each song it shows:

- **Play:** the page for playing a song through. The current and next chord, beat dots, your lyrics with their chords lighting up line by line, and a 3D guitar showing each chord shape, all driven by one clock. With a backing track whose chords you have marked, that clock is the track's own playing position, so pausing, seeking, a YouTube ad or a speed change keeps everything in step. Without one, the app band plays. Speed (0.5× to 1×), From and Loop apply to all of it.
- **Song:** (was Chart and Lyrics) key and capo selector, a **Play along** that plays the whole song's chords with the next chord shown ahead (tap **Stage view with lyrics** for a full-screen version with big chords, beat dots and your saved lyrics scrolling along with the song; choose **Full song** from the top, or start from any section, with an optional loop of the whole song or one section), a **chord change drill**, a **Check** button under each chord diagram that listens to your strum, a **Find my key** tool that measures your vocal range, suggests the best key and capo for each song, and can listen to a record and name its key, a song map in chords and Nashville numbers, strum patterns that light up with the metronome, chord diagrams and a metronome.
- **Song, lyrics card:** a **Memorize** mode that hides some of the words, a **Follow line** mode that keeps the line you are reading bright, and paste your own lyrics and chords. Chords in `[C]` brackets or on their own line above the words are both recognized and moved to your key and capo. Includes auto-scroll and a Stage view for performing.
- **Practice:** (was Prep) a **timing report** for each take (where you rush or drag, with two charts), load a backing track for each song, either an audio file you own (stored on the phone, plays offline) or a YouTube link. Slow it to 0.75× or 0.85×, loop a section, use a **speed ladder** that speeds the loop up each time round, and have it start when you record. Record a run-through with the phone's microphone, with an optional count-in. Play takes back at slower speed, add notes, and share them.
- **Riffs:** Riff Lab. A fretboard that lights up the notes of any key and scale, backing tracks over 25 chord progressions (including I-IV-V, ii-V-I and the other common ones), 8 backing styles (rock, country boom-chuck, folk, ballad, half-time, funk, reggae, and the strum pattern chosen for the open song) in 4/4, 3/4 and 6/8, a choice of chord sounds (a plucked-string guitar, clean electric, pad, organ, electric piano), an **Effects** menu (dry, room, hall, chorus, echo, amp crunch, and lead with crunch and echo), a tap-tempo button, a one-bar count-in, a practice loop that repeats one chosen bar with no clicks or drums, a microphone tuner (standard and five alternate tunings), chord shapes up the neck (the E, D, C, A and G forms of the current chord), a **fretboard trainer** (find the note by playing or tapping) and a **riff checker** that listens and marks each step, a progression builder, and a button that loads the chords of any section of the open song. A **3D guitar** view (View › 3D guitar, above the fretboard) draws the same notes on a 3D neck and body that you can slide along, tilt and zoom; tapping a note works as on the flat board, and strings ring when a riff note plays. It uses three.js, kept in `vendor/` so it works offline, and loads only when you choose it. A capo setting draws the fretboard and riff tab from the capo, and follows the capo you set on the Song tab, a chord-tones-only view for soloing, and a riff builder (8 or 16 steps, with ready-made recipes). It can match the key and tempo of the song you have open.
- **CAGED** (the second button in the Chords tab): the five shapes of any major or minor chord on a whole-neck map, with chord tones, pentatonic or full scale, guided drills (five shapes, roots, arpeggios, I–IV–V in one spot, a shape quiz) and original melodies and riffs mapped into every shape.
- **Follow Along:** a play-along screen where each note lights up on a fretboard as it arrives, with a scrolling tab line, 50/75/100% speed, A–B loop, guide notes, click and count-in. Opens from Riff Lab, CAGED melodies, and the My tab card at the bottom of Riffs, where you can paste your own tab for a song (kept on the phone).
- **Practice:** also a **practice log** (streak, minutes, a plan for today and a ten-week calendar), a practice plan, listening links and open mic checklists.
- **One Stage view:** the same full-screen Stage (big chords, beat dots, your lyrics) starts from the Song tab (play-along or the lyrics card's Stage view button).
- **Folded sections:** on Song, Strumming, Chord change drill and Metronome fold away until you open them, and remember how you left them.
- **Look:** soft surfaces with shadows instead of outlines, a pill tab bar, and a floating metronome dock, in the app's rain blue and amber.
- **Tabs:** Play, Song, Riffs, Chords, Practice, More, Guide. The Backing track card shows on Play, Song and Practice (above Record a take). My tab is in Riffs. Record a take and the Set list are in Practice. Old links to the Lyrics tab open the Song tab at its lyrics.
- **Follow your own recording:** on the Song tab, add an audio file (or YouTube link) in the Backing track card, press **Mark the chords**, and tap once as each chord starts. The marks are saved on your device (and in your backup). After that, with **Use my track** ticked, **Play along** and **Stage view** follow the real recording at its real speed, and so does the **Play** tab. Audio files stay on your device and are never uploaded.
- **Set list:** in the Practice tab, put your songs in the order you will play them. They show first, numbered, in the song bar, and a Previous / Next bar sits under the song name. When a song finishes in Stage view it shows a **Play next song** button, or rolls on by itself with **Auto-play next**.
- **Lyrics auto-scroll wait:** the lyrics card on the Song tab has a **Wait** menu (no wait, out the intro, or 5 to 30 seconds). Press start with "Start track too" ticked and the lyrics stay put through the intro, then scroll on time.
- **Chords:** a chord finder. Pick any root and type (triads, sevenths, sus, add9, 6ths, power chords) to see every way to play it, from open shapes to barre shapes up the neck, with a colour-coded map of where each sits on the whole neck. A second mode shows all the chords of any key. Includes slash chords and tips. The Song tab's chord diagrams have a More button that jumps here. Tap **☆ Use in song** under any shape to save it for the current song: the Song tab then draws your shape for that chord (marked ★), and the saved list at the top of the Chords tab lets you remove it. Saved shapes are included in the backup. It is `chords.js`.
- **Guide:** a field guide that works offline: a tour of the seven tabs with a first-10-minutes checklist, a one-page flow chart of how music theory fits together, notes and keys on a guitar neck or a piano (a switch at the top, guitar by default), how chords are built (tap a chord to see and hear it, plus a chord builder), the circle of fifths and fourths, a searchable glossary of about 90 terms, and a **Quiz** of five-question rounds (fretboard notes, keys, chords, fifths and fourths, words, and an ear test) with a reason shown for every answer. It is the file `guide.html`, shown inside the Guide tab.

## Install on an iPhone

1. Open the app's address in **Safari**.
2. Tap the **Share** button, then **Add to Home Screen**.
3. Open it from the home screen icon.

## Privacy

Lyrics, notes, ticks and recordings are stored only on the device that made them. Nothing is uploaded. Use **More › Save a backup** for lyrics and settings, and **Share** on each take to keep recordings.

## Adding songs

Built-in songs live in `songs.js`. The comment at the top of that file explains every field. Songs can also be added in the app from a `.json` song file with the same fields (**More › Add a song from a file**) or by pasting a chord chart (**More › Add a song from a pasted chart**), which finds the chords, guesses the key and writes the chords as numbers.

No lyrics are stored in this repository.

## Releasing a change

Bump `VERSION` in `sw.js` and `APP_VERSION` in `app.js`. Installed copies show an **Update** prompt the next time they open.
