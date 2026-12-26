# Songbook: start here

This repository is the one home for everything songbook: songs, features, guitar and piano lessons, practice plans and the look. If a request touches any of those, the work happens here, whatever page, artifact or chat it started from. Do not make a new artifact or app for it. If someone points at an older Claude page (Riff Lab, Fretboard in a Week, Whatisanote Field Guide, No Stranger to the Rain, the first Open Mic Songbook, Guitar Practice Routines), change the matching part of this app. README.md, "One home", says which part that is.

- Live app: https://chadroache-lab.github.io/songbook/ (GitHub Pages, from `main`, about a minute after a push)
- What each file does: README.md
- Explain results in plain words, with no code terms, and give one recommendation instead of a list of options.

## Adding a song

1. Look up the recorded key, tempo, time signature, writers, year and chords from at least two sources. Do not rely on memory.
2. Add one object to `songs.js`. The comment at the top of that file explains every field. Write chords as Nashville degrees of the recorded key, and follow the album version section by section, because Time my track lines the chart up with the recording.
3. Release it (below).

Tabs the owner is given are private. They go in on their device through the song's own page (Edit this song), never into this repository.

## Changing the app

- Plain HTML, CSS and JavaScript with no build step. Match the style of the file you are in.
- Everything the owner saves is in `localStorage` under keys that start with `osb:`, and the backup file holds only those. Keep existing keys working. Give new ones the same prefix.
- Every tool follows one clock and one recording per song. Add to the six steps (Learn, Riffs, Play along, Coach, Stage, Record) before you add a tab.
- Guitar or piano is one switch (`Inst`). Mark guitar-only parts `gw` and piano-only parts `pw`.
- It must work offline. A new file goes in `SHELL` in `sw.js`.
- For a new look, show pictures and get a choice before you build it.

## Releasing

1. Raise `VERSION` in `sw.js` and `APP_VERSION` in `app.js`. Keep them equal. Without this, installed copies never see the change.
2. Run `node --check` on each changed script. Load the app at phone width, in guitar and in piano, and look for console errors.
3. If you added, moved or renamed something, update README.md and the app tour in `guide.html`.
4. Push to `main`, then check that the live `sw.js` shows the new version.
5. Say that the app will offer **Update** the next time it opens.

## Never

- Lyrics, or a sheet of copyrighted chords and lyrics or tab, in any file here. This repository is public. Link to the source.
- Anything private about the owner: lesson dates, contacts, recordings.
