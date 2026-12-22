/* Open Mic Songbook: built-in songs.

   Each song is one object. Fields:
     id        short unique slug (letters, digits, dashes)
     short     name shown on the set-list tab
     title, artist, year, writers
     key       recorded key as a pitch class: C=0 C#=1 D=2 Eb=3 E=4 F=5 F#=6 G=7 Ab=8 A=9 Bb=10 B=11
     minor     optional: true for a minor-key song. Degrees are then relative to the minor home
               chord (i = Bm in B minor, bVII = A, bVI = G, bIII = D, V7 = F#7).
     bpm, time, tuning, alt (optional: another way to play it)
     lyricsKey key the linked lyrics-and-chords chart is written in (same numbers as key)
     sections  [{name, note, lines:[[degree, ...], ...]}]
               Degrees are Nashville-style Roman numerals relative to the home key:
               I ii iii IV V vi, a leading b or # (bVII), and a suffix
               (7, maj7, m7, sus2, sus4, dim, 6, add9). Lowercase means minor.
     vocalRange optional [lowest, highest] note of the melody in the recorded key, e.g. ['A2','B3'] (with vocalRangeNote saying where it came from)
     patterns  optional song-specific strum patterns, shown before the standard three
     chartNote, patNote, lyricsUrl, lyricsHelp (plain text)
     links     [{h: group name, items:[{t: text, u: https URL, d: optional detail}]}]

   Lyrics are never stored here. Each person pastes their own in the app, and they stay on that device. */

window.SONGBOOK_SONGS = [
  {
    id: 'nstr', short: 'No Stranger to the Rain', title: "I'm No Stranger to the Rain", artist: 'Keith Whitley', year: 1989,
    writers: 'Sonny Curtis & Ron Hellard',
    key: 4, bpm: 88, time: '4/4', tuning: 'Standard', alt: 'Capo 2, D shapes', lyricsKey: 0,
    vocalRange: ['G2', 'C4'], vocalRangeNote: 'An estimate from the Singing Carrots site, not measured from the record. Adjust it if it is off.',
    sections: [
      { name: 'Intro', note: 'A short intro before the first line.', lines: [['I', 'IV', 'I', 'V'], ['I']] },
      { name: 'Verse 1', note: 'Starts “I\'m no stranger to the rain”.', lines: [['I', 'I', 'IV', 'I'], ['I', 'V', 'bVII', 'bVII'], ['IV', 'V']] },
      { name: 'Verse 2', note: 'Starts “I\'m no stranger to the rain” again, then “I can spot bad weather”.', lines: [['I', 'I', 'IV', 'I'], ['I', 'V', 'bVII', 'bVII'], ['IV', 'V', 'V', 'I']] },
      { name: 'Bridge', note: 'Starts “But when I get that foggy feeling”.', lines: [['IV', 'I', 'IV', 'I'], ['vi', 'iii', 'IV', 'II7'], ['bVII', 'V']] },
      { name: 'Verse 3', note: 'Starts “I\'m no stranger to the rain”, then “But there\'ll always be tomorrow”.', lines: [['I', 'I', 'IV', 'I'], ['V', 'bVII', 'IV', 'V'], ['V', 'vi', 'II7', 'IV'], ['V', 'I']] },
      { name: 'Instrumental', note: 'Instrumental break.', lines: [['I', 'IV', 'I', 'V'], ['bVII', 'IV', 'V', 'I'], ['I', 'IV', 'I']] },
      { name: 'Verse 4', note: 'Starts “I\'m no stranger to the rain” and ends the song.', lines: [['I', 'I', 'IV', 'I'], ['V', 'bVII', 'IV', 'V'], ['V', 'vi', 'II7', 'IV'], ['V', 'I']] },
      { name: 'Outro', note: 'Let the last chord ring.', lines: [['I', 'I', 'I']] },
    ],
    chartNote: 'Assembled from the classic-country-song-lyrics.com chart (written in C) and E-key charts on Chordu and Ultimate Guitar. Charts differ in small ways: the V chord is often played as a V7, and some versions end on C#m then E. Trust the record and your ear. The sections now follow the album recording (about 3:36), with each section as long as it is on the record; the lengths come from the timings of the record\'s lyrics. One chord is shown per bar, so where the record changes chord faster, the chords in a section are spread across it as a guide.',
    patNote: 'Reviews describe the record opening with picked arpeggios, so try this feel for the intro and first verse.',
    lyricsUrl: 'https://www.classic-country-song-lyrics.com/imnostrangertotherainlyricschords.html',
    lyricsHelp: 'That chart is written in C. Paste it as it is and set "Chart written in" to C. The app moves the chords to your key.',
    links: [
      { h: 'The record', items: [
        { t: 'Keith Whitley, official video', u: 'https://www.youtube.com/watch?v=GwOfWwo5WIw', d: 'The version to learn from.' },
        { t: 'Chordu jam-along', u: 'https://chordu.com/chords-tabs-keith-whitley-i-m-no-stranger-to-the-rain-official-video--id_GwOfWwo5WIw', d: 'Chords scroll in time with the video. About 88 BPM, key of E.' },
        { t: 'Live versions', u: 'https://www.youtube.com/results?search_query=Keith+Whitley+I%27m+No+Stranger+to+the+Rain+live', d: 'Hear how he phrases it on stage.' }] },
      { h: 'Backing tracks', items: [
        { t: 'Karaoke version', u: 'https://www.youtube.com/results?search_query=I%27m+No+Stranger+to+the+Rain+karaoke+Keith+Whitley', d: 'Vocals removed, so you can sing over it.' },
        { t: 'Backing track', u: 'https://www.youtube.com/results?search_query=I%27m+No+Stranger+to+the+Rain+backing+track', d: 'Check the key in the title before you practice.' },
        { t: 'Instrumental', u: 'https://www.youtube.com/results?search_query=I%27m+No+Stranger+to+the+Rain+instrumental' }] },
      { h: 'Lessons', items: [
        { t: 'Guitar lessons', u: 'https://www.youtube.com/results?search_query=I%27m+No+Stranger+to+the+Rain+guitar+lesson' },
        { t: 'Strumming pattern videos', u: 'https://www.youtube.com/results?search_query=I%27m+No+Stranger+to+the+Rain+strumming+pattern' },
        { t: 'Intro and fingerpicking', u: 'https://www.youtube.com/results?search_query=I%27m+No+Stranger+to+the+Rain+fingerstyle+intro' }] },
      { h: 'Charts', items: [
        { t: 'Lyrics and chords (key of C)', u: 'https://www.classic-country-song-lyrics.com/imnostrangertotherainlyricschords.html', d: 'Plain chart with lyrics.' },
        { t: 'Ultimate Guitar, key of E', u: 'https://pt.ultimate-guitar.com/tab/keith-whitley/im-no-stranger-to-the-rain-chords-983286', d: 'Capo 2, D shapes. Read the comments for fixes.' },
        { t: 'Hal Leonard chord sheet', u: 'https://www.virtualsheetmusic.com/keithwhitley/chords', d: 'Licensed easy guitar edition for purchase.' }] }
    ]
  },
  {
    id: 'ltlyd', short: 'Love to Lay You Down', title: "I'd Love to Lay You Down", artist: 'Conway Twitty', year: 1980,
    writers: 'Johnny MacRae',
    key: 2, bpm: 79, time: '4/4 (assumed)', tuning: 'Standard', lyricsKey: 0,
    vocalRange: ['A2', 'B3'], vocalRangeNote: 'An estimate from the Singing Carrots site, not measured from the record. Adjust it if it is off.',
    sections: [
      { name: 'Intro', note: 'A short pickup into the first line.', lines: [['I', 'V7']] },
      { name: 'Verse 1', note: 'Starts “There\'s a lot of ways of sayin\'”.', lines: [['I', 'I', 'V7', 'IV'], ['I', 'I', 'V7', 'I']] },
      { name: 'Chorus', note: 'Starts “Lay ya down and softly whisper”.', lines: [['I', 'V7', 'IV', 'I'], ['V7', 'IV', 'I', 'V7']] },
      { name: 'Verse 2', note: 'Starts “There\'s so many ways your sweet love”.', lines: [['I', 'V7', 'IV', 'I'], ['V7', 'IV', 'I', 'V7']] },
      { name: 'Chorus', note: 'Starts “Lay ya down”.', lines: [['I', 'V7', 'IV', 'I'], ['V7', 'IV', 'I', 'V7']] },
      { name: 'Verse 3', note: 'Starts “When a whole lot of Decembers”.', lines: [['I', 'V7', 'IV', 'I'], ['I', 'V7', 'IV', 'I']] },
      { name: 'Chorus', note: 'Starts “Lay ya down”.', lines: [['I', 'V7', 'IV', 'I'], ['V7', 'IV', 'I', 'V7']] },
      { name: 'Chorus', note: 'The chorus again, after the key change.', lines: [['bVII', 'bVII', 'IV', 'bIII'], ['bVII', 'bVII', 'IV', 'bVII']] },
      { name: 'Chorus', note: 'Last chorus, to the end.', lines: [['bVII', 'bVII', 'IV', 'bIII'], ['bVII', 'bVII', 'IV', 'bVII']] },
    ],
    chartNote: 'Built from the classic-country-song-lyrics.com chart (written in C, with no bridge or key change), a key-of-D chart on Ultimate Guitar, and Chordu\'s analysis of a lyric video. Charts differ on how many times the chorus repeats. Trust the record and your ear. The sections now follow the album recording (about 3:21), with each section as long as it is on the record; the lengths come from the timings of the record\'s lyrics. One chord is shown per bar, so where the record changes chord faster, the chords in a section are spread across it as a guide.',
    lyricsUrl: 'https://www.classic-country-song-lyrics.com/idjustlovetolayyoudownlyricschords.html',
    lyricsHelp: 'That chart is written in C. Paste it as it is and set "Chart written in" to C. The app moves the chords to your key.',
    links: [
      { h: 'The record', items: [
        { t: 'Lyric video on YouTube', u: 'https://www.youtube.com/watch?v=428JcxureSo', d: 'Audio of the record with words on screen.' },
        { t: 'Chordu jam-along', u: 'https://chordu.com/chords-tabs-i-d-love-to-lay-you-down-conway-twitty-with-lyrics-id_428JcxureSo', d: 'Chords scroll in time with the video. About 78 BPM, key of D.' },
        { t: 'Live versions', u: 'https://www.youtube.com/results?search_query=Conway+Twitty+I%27d+Love+to+Lay+You+Down+live', d: 'Hear how he phrases it on stage.' }] },
      { h: 'Backing tracks', items: [
        { t: 'Karaoke version', u: 'https://www.youtube.com/results?search_query=I%27d+Love+to+Lay+You+Down+karaoke+Conway+Twitty', d: 'Vocals removed, so you can sing over it.' },
        { t: 'Backing track', u: 'https://www.youtube.com/results?search_query=I%27d+Love+to+Lay+You+Down+backing+track', d: 'Check the key in the title before you practice.' },
        { t: 'Instrumental', u: 'https://www.youtube.com/results?search_query=I%27d+Love+to+Lay+You+Down+instrumental' }] },
      { h: 'Lessons', items: [
        { t: 'Guitar lessons', u: 'https://www.youtube.com/results?search_query=I%27d+Love+to+Lay+You+Down+Conway+Twitty+guitar+lesson' },
        { t: 'Strumming pattern videos', u: 'https://www.youtube.com/results?search_query=I%27d+Love+to+Lay+You+Down+strumming+pattern' }] },
      { h: 'Charts', items: [
        { t: 'Lyrics and chords (key of C)', u: 'https://www.classic-country-song-lyrics.com/idjustlovetolayyoudownlyricschords.html', d: 'Plain chart with lyrics.' },
        { t: 'Ultimate Guitar, key of D', u: 'https://pt.ultimate-guitar.com/tab/conway-twitty/id-love-to-lay-you-down-chords-1708515', d: 'Includes the bridge and the key change.' },
        { t: 'Conway Twitty chord sheets', u: 'https://www.virtualsheetmusic.com/conwaytwitty/chords', d: 'Licensed editions for purchase.' }] }
    ]
  },
  {
    id: 'black', short: 'Black', title: 'Black', artist: 'Pearl Jam', year: 1991,
    writers: 'Stone Gossard (music) & Eddie Vedder (lyrics)',
    key: 4, bpm: 76, time: '4/4', tuning: 'Standard', lyricsKey: 4,
    vocalRange: ['B2', 'D5'], vocalRangeNote: 'The Singing Carrots site lists B2 to D5 for this song, and another site estimates F2 to G#4, so treat it as rough. Adjust it if it is off.',
    patterns: [
      { name: 'Black (easy)', cells: ['D', '', 'D', '', 'D', 'U', 'D', ''],
        how: 'Down on 1, down on 2, down-up on 3, down on 4. From Lauren Bateman\'s lesson. Keep it light in the verses and add strums in the chorus. For a more authentic chorus, change to the next chord on the last upstrum, slightly ahead of the beat.',
        legend: '↓ = downstrum · ↑ = upstrum · blank = hand keeps moving, no strings hit. The lesson also gives a 16th-note version: D DDU DU D DDU.' }
    ],
    sections: [
      { name: 'Intro', note: 'The E to Asus2 figure before the vocal.', lines: [['I', 'IVsus2', 'I', 'IVsus2']] },
      { name: 'Verse 1', note: 'Starts “Hey, hey” then “Sheets of empty canvas”.', lines: [['I', 'I', 'IVsus2', 'I'], ['I', 'IVsus2', 'I', 'I'], ['IV', 'I', 'I', 'I'], ['IVsus2', 'IVsus2', 'I', 'IVsus2'], ['IVsus2', 'I', 'IV', 'IV'], ['I', 'bVI', 'bVI', 'i'], ['bVI', 'bVI', 'i']] },
      { name: 'Chorus', note: 'Starts “And now my bitter hands”.', lines: [['bVII', 'bVII', 'bVI', 'i'], ['bVII', 'bVI', 'i']] },
      { name: 'Verse 2', note: 'Starts “I take a walk outside”.', lines: [['I', 'I', 'IVsus2', 'I'], ['I', 'IVsus2', 'I', 'IV'], ['IV', 'I', 'bVI', 'i'], ['i', 'bVI', 'i']] },
      { name: 'Chorus', note: 'Starts “And now my bitter hands cradle broken glass”.', lines: [['bVII', 'bVI', 'i', 'bVII'], ['bVI', 'i', 'bVII', 'bVI'], ['bVII', 'bVI', 'i', 'bVII'], ['bVI']] },
      { name: 'Bridge', note: 'Starts “Oh, oh, ooh”, then “I know someday you\'ll have a beautiful life”.', lines: [['bVII', 'bVI', 'i', 'bVII'], ['bVI', 'bVII', 'bVI', 'i'], ['bVII', 'bVI', 'bVII', 'bVI']] },
      { name: 'Outro', note: 'The long outro solo over the loop, to the end.', lines: [['i', 'bVII', 'bVI', 'i'], ['bVII', 'bVI', 'i', 'bVII'], ['bVI', 'i', 'bVII', 'bVI'], ['i', 'bVII', 'bVI', 'i'], ['bVII', 'bVI', 'i', 'bVII'], ['bVI', 'i', 'bVII', 'bVI'], ['i', 'bVII', 'bVI', 'i'], ['bVII', 'bVI', 'i']] },
    ],
    chartNote: 'Built from chord charts on ChordsEasy and GuitarPlayerBox (both in E), with the key and time signature from the Musicnotes sheet music (which marks 78 BPM; the record\'s lyric timings give about 76, which this chart uses). Some charts use plain A instead of Asus2, and an audio analysis on Klangio also hears C#m and Dm passing chords. The record is a full band, so a solo version will sound sparser. Trust the record and your ear. The sections now follow the album recording (about 5:43), with each section as long as it is on the record; the lengths come from the timings of the record\'s lyrics. One chord is shown per bar, so where the record changes chord faster, the chords in a section are spread across it as a guide.',
    patNote: 'For a solo acoustic version, try this for the intro and verses, then the steady ballad pattern from the chorus on.',
    lyricsUrl: 'https://chordseasy.com/song/32682/black',
    lyricsHelp: 'That chart is in E, the same key as the record. Inline chords like [E] and [Asus2] are recognized.',
    links: [
      { h: 'The record', items: [
        { t: 'Studio recording (from Ten)', u: 'https://www.youtube.com/results?search_query=Pearl+Jam+Black+Ten+audio', d: 'The band never made an official video for this song.' },
        { t: 'Live and unplugged versions', u: 'https://www.youtube.com/results?search_query=Pearl+Jam+Black+live+unplugged', d: 'Closer to a solo arrangement.' },
        { t: 'Klangio chord analysis', u: 'https://songs.klang.io/en/s/Pearl%20Jam/Black/sbkE56QVK0I', d: 'Machine analysis of a recording: about 77 BPM.' }] },
      { h: 'Backing tracks', items: [
        { t: 'Karaoke version', u: 'https://www.youtube.com/results?search_query=Pearl+Jam+Black+karaoke', d: 'Vocals removed, so you can sing over it.' },
        { t: 'Backing track', u: 'https://www.youtube.com/results?search_query=Pearl+Jam+Black+backing+track', d: 'Check the key in the title before you practice.' },
        { t: 'Acoustic instrumental', u: 'https://www.youtube.com/results?search_query=Pearl+Jam+Black+acoustic+instrumental' }] },
      { h: 'Lessons', items: [
        { t: 'JustinGuitar lesson', u: 'https://justinguitar.com/songs/pearl-jam-black-chords-tabs-guitar-lesson-sg-050', d: 'Explains why there is no fixed strum pattern.' },
        { t: 'Lauren Bateman lesson', u: 'https://www.laurenbateman.com/?p=4005', d: 'Easy and intermediate strum patterns.' },
        { t: 'More guitar lessons', u: 'https://www.youtube.com/results?search_query=Pearl+Jam+Black+acoustic+guitar+lesson' }] },
      { h: 'Charts', items: [
        { t: 'ChordsEasy chart', u: 'https://chordseasy.com/song/32682/black', d: 'Key of E, with Asus2 in the verses.' },
        { t: 'GuitarPlayerBox chart', u: 'https://www.guitarplayerbox.com/tabs/Pearl-Jam/Black/449', d: 'Key of E, shows the long outro.' },
        { t: 'Musicnotes sheet music', u: 'https://www.musicnotes.com/sheetmusic/pearl-jam/black/MN0138329', d: 'Licensed piano, vocal and guitar edition for purchase.' }] }
    ]
  },
  {
    id: 'sbm-swj', short: 'Stand By Me', title: 'Stand By Me (Live at the Print Shop)', artist: 'Stephen Wilson Jr.', year: 2024,
    writers: 'Ben E. King, Jerry Leiber & Mike Stoller',
    key: 0, bpm: 106, time: '4/4', tuning: 'Standard', lyricsKey: 0,
    sections: [
      { name: 'Intro', note: 'A live intro. Gentle.', lines: [['I', 'vi', 'im7', 'I'], ['IV', 'V', 'I', 'vi'], ['I', 'vi', 'I', 'vi'], ['im7', 'I', 'IV', 'V'], ['I']] },
      { name: 'Verse 1', note: 'Starts “When the night has come”.', lines: [['I', 'vi', 'vi', 'V'], ['IV', 'V', 'vi', 'I'], ['vi', 'vi', 'V', 'IV'], ['V', 'vi', 'I', 'vi']] },
      { name: 'Chorus', note: 'Starts “Oh, won\'t you stand by me”.', lines: [['vi', 'I', 'vi', 'I'], ['V', 'vi', 'vi', 'I'], ['vi', 'I', 'IV', 'V']] },
      { name: 'Verse 2', note: 'Starts “And if that sky that we look upon”.', lines: [['I', 'vi', 'I', 'IV'], ['V', 'vi', 'I', 'vi'], ['I', 'IV', 'V', 'vi'], ['I', 'vi', 'I', 'IV']] },
      { name: 'Chorus', note: 'Starts “Oh, won\'t you stand by me”.', lines: [['vi', 'I', 'vi', 'IV'], ['V', 'vi', 'I', 'im7'], ['vi', 'IV', 'V', 'I']] },
      { name: 'Instrumental', note: 'The turn before the last chorus.', lines: [['I', 'im7', 'IV', 'V'], ['vi']] },
      { name: 'Chorus', note: 'Starts “Won\'t you stand by me”. The last chorus.', lines: [['vi', 'I', 'vi', 'I'], ['IV', 'V', 'vi', 'I']] },
      { name: 'Outro', note: 'The band plays out.', lines: [['I', 'vi', 'I', 'IV'], ['V', 'vi', 'I', 'vi'], ['I', 'IV', 'IV', 'V'], ['vi', 'I', 'I', 'vi'], ['I', 'IV', 'V', 'vi'], ['I', 'vi', 'I']] },
    ],
    chartNote: 'Chords from the GuitarTabsExplorer and GoTabs charts of the live acoustic version, which agree with each other (they may share one source). Key of C and about 106 BPM from Karaoke Version, which notes the tempo varies because it is a live recording, so treat the metronome as a guide. This is a reworked cover: the Cm7 and the Am-led verses are what set it apart from the familiar Ben E. King version. Trust the record and your ear. The sections now follow the album recording (about 4:07), with each section as long as it is on the record; the lengths come from the timings of the record\'s lyrics. One chord is shown per bar, so where the record changes chord faster, the chords in a section are spread across it as a guide.',
    patNote: 'No source gives his strum pattern. Try this for the intro and first verse, then the steady ballad feel as it builds.',
    lyricsUrl: 'https://www.gotabs.com/stephen-wilson-jr/stand-by-me-chords',
    lyricsHelp: 'That chart is in C, the same key as the record. Paste it as it is; chords on their own line above the words are recognized.',
    links: [
      { h: 'The record', items: [
        { t: 'Live at the Print Shop (YouTube)', u: 'https://www.youtube.com/watch?v=9kn7E-OauJI', d: 'The version this chart follows. Released November 2024.' },
        { t: 'CMA Awards performance', u: 'https://www.youtube.com/results?search_query=Stephen+Wilson+Jr+Stand+By+Me+CMA+Awards', d: 'A bigger live performance of his arrangement.' },
        { t: 'Ben E. King original (1961)', u: 'https://www.youtube.com/results?search_query=Ben+E+King+Stand+By+Me+1961', d: 'Hear what he changed.' }] },
      { h: 'Backing tracks', items: [
        { t: 'Karaoke Version backing track', u: 'https://www.karaoke-version.com/karaoke/stephen-wilson-jr/stand-by-me-live-at-the-print-shop.html', d: 'Licensed track of this exact version, key of C. About $2.99. Download the MP3 and load it on the Play tab.' },
        { t: 'Karaoke on YouTube', u: 'https://www.youtube.com/results?search_query=Stephen+Wilson+Jr+Stand+By+Me+karaoke', d: 'Check that it is his version, not the original.' }] },
      { h: 'Lessons', items: [
        { t: 'Guitar lessons', u: 'https://www.youtube.com/results?search_query=Stephen+Wilson+Jr+Stand+By+Me+guitar+lesson' },
        { t: 'Strumming pattern videos', u: 'https://www.youtube.com/results?search_query=Stephen+Wilson+Jr+Stand+By+Me+strumming' }] },
      { h: 'Charts', items: [
        { t: 'GoTabs chart (key of C)', u: 'https://www.gotabs.com/stephen-wilson-jr/stand-by-me-chords', d: 'Chords with lyrics, live acoustic version.' },
        { t: 'GuitarTabsExplorer chart', u: 'https://guitartabsexplorer.com/stephen-wilson-jr./stand-by-me-acoustic-live-chords', d: 'Same chords, rated intermediate.' }] }
    ]
  },
  {
    id: 'wondering-why', short: 'Wondering Why', title: 'Wondering Why', artist: 'The Red Clay Strays', year: 2022,
    writers: 'Brandon Coleman, Drew Nix & Dan Couch',
    key: 4, bpm: 50, time: '6/8 (slow, assumed)', tuning: 'Standard', alt: 'Capo 2, D shapes (D, Em, G, A)', lyricsKey: 2,
    sections: [
      { name: 'Verse 1', note: 'Starts “She comes from silver spoon”. The singing starts right away.', lines: [['I', 'ii', 'IV', 'V'], ['I', 'V', 'I', 'ii'], ['IV', 'V', 'I', 'V'], ['I', 'ii', 'IV', 'V']] },
      { name: 'Chorus', note: 'Starts “She keeps on loving me”.', lines: [['I', 'I', 'ii', 'IV'], ['IV', 'V', 'I', 'I'], ['V', 'I', 'I', 'ii'], ['IV', 'IV', 'V', 'I']] },
      { name: 'Verse 2', note: 'Starts “She\'s got a wicked smile”. A short verse.', lines: [['I', 'I', 'ii', 'IV'], ['V', 'V', 'I', 'V']] },
      { name: 'Chorus', note: 'Starts “She keeps on loving me”.', lines: [['I', 'I', 'ii', 'IV'], ['IV', 'V', 'I', 'I'], ['V', 'I', 'I', 'ii'], ['IV', 'IV', 'V', 'I']] },
      { name: 'Solo', note: 'Guitar solo.', lines: [['IV', 'I', 'IV', 'I'], ['IV']] },
      { name: 'Verse 3', note: 'Starts “Alright, alright”, then “I don\'t know what happened”.', lines: [['I', 'ii', 'IV', 'V'], ['I', 'V', 'I', 'ii'], ['IV', 'V']] },
      { name: 'Chorus', note: 'Starts “She keeps on loving me”. The last chorus.', lines: [['I', 'I', 'ii', 'IV'], ['IV', 'V', 'I', 'I'], ['V', 'I', 'I', 'ii'], ['IV', 'IV', 'V', 'I']] },
      { name: 'Chorus', note: 'Tag: “She keeps on loving me, and I keep on wondering why”.', lines: [['IV', 'IV', 'V', 'I']] },
      { name: 'Outro', note: 'Let it ring.', lines: [['I', 'I', 'I', 'I'], ['I']] },
    ],
    chartNote: 'Sections follow the chart you supplied (capo 2, D-shape chords), which sounds in E. Key of E is confirmed by Klangio, Karaoke Version and PaidTabs. Tempo sources disagree: Klangio and Chordu analyse about 149-150 BPM, Karaoke Version says around 50 and variable, and PaidTabs lists 74. Those fit one slow 6/8 feel with the dotted quarter near 50, so the metronome is set to 50 and you should count 1-2-3-4-5-6 (or 1-2 with a lilt). Chordu\'s and Klangio\'s recording analyses also hear a passage on F#, G# and G#m that your chart does not show, and some charts play the home chord as D/F# in the solo. Trust the record and your ear. The sections now follow the album recording (about 3:53), with each section as long as it is on the record; the lengths come from the timings of the record\'s lyrics. One chord is shown per bar, so where the record changes chord faster, the chords in a section are spread across it as a guide.',
    patNote: 'The strum patterns below are general 4/4 feels, not a transcription. This song is a slow six, so use them only as a starting point and follow the record.',
    lyricsHelp: 'Your chart is written in D (capo 2 shapes). Paste it on the Lyrics tab and set "Chart written in" to D; the app moves the chords to your key and capo. Chords in brackets like [D] and chords on their own line above the words are recognized.',
    links: [
      { h: 'The record', items: [
        { t: 'Official lyric video (YouTube)', u: 'https://www.youtube.com/watch?v=JbxfFKvoAU4', d: 'The studio recording from Moment of Truth.' },
        { t: 'Live AF session', u: 'https://www.youtube.com/results?search_query=The+Red+Clay+Strays+Wondering+Why+Live+AF', d: 'The live version that went viral in 2023.' },
        { t: 'Klangio chord analysis', u: 'https://songs.klang.io/en/s/The%20Red%20Clay%20Strays/Wondering%20Why/GhcMmaUPtrk', d: 'Machine analysis: key of E, about 150 BPM.' }] },
      { h: 'Backing tracks', items: [
        { t: 'Karaoke Version backing track', u: 'https://www.karaoke-version.com/mp3-backingtrack/the-red-clay-strays/wondering-why.html', d: 'Licensed track in the original key of E. Starts a cappella.' },
        { t: 'Karaoke on YouTube', u: 'https://www.youtube.com/results?search_query=Wondering+Why+Red+Clay+Strays+karaoke', d: 'Vocals removed. Check the key in the title.' },
        { t: 'Instrumental', u: 'https://www.youtube.com/results?search_query=Wondering+Why+Red+Clay+Strays+instrumental' }] },
      { h: 'Lessons', items: [
        { t: 'SongNotes lesson', u: 'https://songnotes.net/lessons/557/', d: 'Chords, strumming, power chords and an easy capo 2 version (D, Em, G, A).' },
        { t: 'Guitar lessons', u: 'https://www.youtube.com/results?search_query=Wondering+Why+Red+Clay+Strays+guitar+lesson' },
        { t: 'Acoustic and fingerpicking', u: 'https://www.youtube.com/results?search_query=Wondering+Why+Red+Clay+Strays+acoustic+cover+guitar' }] },
      { h: 'Charts', items: [
        { t: 'Chordu jam-along (key of E)', u: 'https://chordu.com/chords-tabs-the-red-clay-strays-wondering-why-official-lyric-video--id_JbxfFKvoAU4', d: 'Chords scroll in time with the lyric video. About 149 BPM.' },
        { t: 'Songsterr tabs', u: 'https://www.songsterr.com/a/wsa/the-red-clay-strays-tabs-a100585?inst=guitar', d: 'Full tablature, including the resynched and acoustic versions.' },
        { t: 'Songfacts', u: 'https://www.songfacts.com/facts/the-red-clay-strays/wondering-why', d: 'Background on the song.' }] }
    ]
  },
  {
    id: 'hotel-california', short: 'Hotel California', title: 'Hotel California', artist: 'Eagles', year: 1977,
    writers: 'Don Felder, Don Henley & Glenn Frey',
    key: 11, minor: true, bpm: 74, time: '4/4', tuning: 'Standard', alt: 'Capo 7, Em shapes (or capo 2, Am shapes)', lyricsKey: 9,
    vocalRange: ['E3', 'B4'], vocalRangeNote: 'Sources differ by a semitone or two (E3 to A4 on one site, F#3 to B4 on two others), so this uses the widest, E3 to B4. Adjust it if it is off.',
    sections: [
      { name: 'Intro', note: 'The famous twelve-string loop, twice through. Eight chords, a bar each.', lines: [['i', 'V7', 'bVII', 'IV'], ['bVI', 'bIII', 'iv', 'V7'], ['i', 'V7', 'bVII', 'IV'], ['bVI', 'bIII', 'iv', 'V7']] },
      { name: 'Verse 1', note: 'Starts “On a dark desert highway”. The loop twice.', lines: [['i', 'V7', 'bVII', 'IV'], ['bVI', 'bIII', 'iv', 'V7'], ['i', 'V7', 'bVII', 'IV'], ['bVI', 'bIII', 'iv', 'V7']] },
      { name: 'Chorus', note: 'Starts “Welcome to the Hotel California”. G, D, F#, Bm, G, D, Em, F#.', lines: [['bVI', 'bIII', 'V7', 'i'], ['bVI', 'bIII', 'iv', 'V7']] },
      { name: 'Verse 2', note: 'Starts “Her mind is Tiffany-twisted”.', lines: [['i', 'V7', 'bVII', 'IV'], ['bVI', 'bIII', 'iv', 'V7'], ['i', 'V7', 'bVII', 'IV'], ['bVI', 'bIII', 'iv', 'V7']] },
      { name: 'Chorus', note: 'Starts “Welcome to the Hotel California”.', lines: [['bVI', 'bIII', 'V7', 'i'], ['bVI', 'bIII', 'iv', 'V7']] },
      { name: 'Verse 3', note: 'Starts “Mirrors on the ceiling” and ends “but you can never leave”.', lines: [['i', 'V7', 'bVII', 'IV'], ['bVI', 'bIII', 'iv', 'V7'], ['i', 'V7', 'bVII', 'IV'], ['bVI', 'bIII', 'iv', 'V7']] },
      { name: 'Outro solo', note: 'The twin-guitar solo over the verse loop, to the fade.', lines: [['i', 'V7', 'bVII', 'IV'], ['bVI', 'bIII', 'iv', 'V7'], ['i', 'V7', 'bVII', 'IV'], ['bVI', 'bIII', 'iv', 'V7'], ['i', 'V7', 'bVII', 'IV'], ['bVI', 'bIII', 'iv', 'V7'], ['i', 'V7', 'bVII', 'IV'], ['bVI', 'bIII', 'iv', 'V7'], ['i', 'V7', 'bVII', 'IV'], ['bVI', 'bIII', 'iv', 'V7']] },
    ],
    chartNote: 'Key of B minor and about 74 BPM from Hooktheory and Karaoke Version, which notes the tempo varies slightly. The chord cycle (Bm, F#, A, E, G, D, Em, F#) matches the Ultimate Guitar and GuitarTwitt charts; many charts write F#7, and Hooktheory hears E9 and A(add9) colors. Don Felder said B minor is not a fun key to play guitar in, which is why most players use a capo: capo 7 with Em-shape chords, or capo 2 with Am-shape chords. Trust the record and your ear. The sections now follow the album recording (about 6:31), with each section as long as it is on the record; the lengths come from the timings of the record\'s lyrics. One chord is shown per bar, so where the record changes chord faster, the chords in a section are spread across it as a guide.',
    patNote: 'GuitarTwitt gives a strum of D U U U UDU DU. The record opens with picked guitar, so this or the arpeggio feel suits the intro and verses.',
    lyricsUrl: 'https://guitartwitt.com/hotel-california-chords-guitar-eagles',
    lyricsHelp: 'That chart uses capo 2 with Am-shape chords, and "Chart written in" is already set to match. With no capo the app shows the real chords (Bm and so on); set the capo to 2 on the Chart tab to see the chart\'s own Am shapes.',
    links: [
      { h: 'The record', items: [
        { t: 'Eagles, Hotel California (studio)', u: 'https://www.youtube.com/results?search_query=Eagles+Hotel+California+2013+remaster', d: 'The version this chart follows.' },
        { t: 'Hell Freezes Over (1994, acoustic)', u: 'https://www.youtube.com/results?search_query=Eagles+Hotel+California+Hell+Freezes+Over', d: 'The slower acoustic arrangement. Closest to a solo open mic version.' },
        { t: 'Behind the song (American Songwriter)', u: 'https://americansongwriter.com/behind-the-song-the-eagles-hotel-california/', d: 'How Don Felder wrote the music and why it ended up in B minor.' }] },
      { h: 'Backing tracks', items: [
        { t: 'Karaoke Version backing track', u: 'https://www.karaoke-version.com/mp3-backingtrack/eagles/hotel-california.html', d: 'Licensed MP3 in B minor, about $1.99, 6:40. Load it on the Play tab.' },
        { t: 'Short (45 edit) backing track', u: 'https://www.karaoke-version.com/mp3-backingtrack/eagles/hotel-california-45-edit.html', d: 'Shorter version, handy for an open mic time slot.' },
        { t: 'Guitar backing track (no guitar)', u: 'https://www.karaoke-version.com/guitar-backing-track/eagles/hotel-california.html', d: 'The full band with the guitar removed, so you play the guitar part.' }] },
      { h: 'Lessons', items: [
        { t: 'Don Felder lesson (Guitar World)', u: 'https://www.guitarworld.com/lessons/don-felders-hotel-california-guitar-lesson-video', d: 'The writer of the music shows how to play it.' },
        { t: 'Hooktheory TheoryTab', u: 'https://hooktheory.com/theorytab/view/eagles/hotel-california', d: 'Chords and melody synced to the song.' },
        { t: 'Guitar lessons on YouTube', u: 'https://www.youtube.com/results?search_query=Hotel+California+acoustic+guitar+lesson+capo+7' }] },
      { h: 'Charts', items: [
        { t: 'GuitarTwitt chart (capo 2)', u: 'https://guitartwitt.com/hotel-california-chords-guitar-eagles', d: 'Am-shape chords with a strum pattern.' },
        { t: 'Ultimate Guitar chords', u: 'https://tabs.ultimate-guitar.com/tab/eagles/hotel-california-chords-1092238', d: 'Open Bm-key chart. Read the comments for fixes.' }] }
    ]
  },
  {
    id: 'let-her-go', short: 'Let Her Go', title: 'Let Her Go', artist: 'Passenger', year: 2012,
    writers: 'Mike Rosenberg',
    key: 7, bpm: 75, time: '4/4', tuning: 'Standard', alt: 'Capo 7, C shapes (Am, F, G, Em)', lyricsKey: 0,
    sections: [
      { name: 'Intro', note: 'The piano and guitar intro.', lines: [['IV', 'V', 'vi', 'V'], ['IV', 'V', 'vi', 'V']] },
      { name: 'Chorus', note: 'Starts “Well, you only need the light”. The song opens with the chorus.', lines: [['V', 'Vsus4', 'IV', 'V'], ['IV', 'I', 'Vsus4', 'IV'], ['V', 'vi', 'I', 'Vsus4']] },
      { name: 'Verse 1', note: 'Starts “Staring at the bottom of your glass”.', lines: [['vi', 'V', 'vi', 'V'], ['vi', 'V', 'vi', 'V']] },
      { name: 'Chorus', note: 'Starts “But you only need the light”.', lines: [['V', 'V', 'I', 'vi'], ['V', 'V', 'I', 'vi']] },
      { name: 'Verse 2', note: 'Starts “Staring at the ceiling in the dark”.', lines: [['vi', 'V', 'vi', 'V'], ['vi', 'V', 'vi', 'V']] },
      { name: 'Chorus', note: 'Starts “Well, you only need the light”.', lines: [['V', 'V', 'I', 'vi'], ['V', 'V', 'I', 'vi']] },
      { name: 'Tag', note: 'Starts “And you let her go”, three times.', lines: [['IV', 'V', 'vi', 'V'], ['IV', 'V', 'vi', 'V']] },
      { name: 'Chorus', note: 'Starts “’Cause you only need the light”.', lines: [['V', 'V', 'I', 'vi'], ['V', 'V', 'I', 'vi']] },
      { name: 'Chorus', note: 'The last chorus, ending “And you let her go”.', lines: [['V', 'V', 'I', 'vi'], ['I', 'Vsus4', 'IV', 'V'], ['IV']] },
      { name: 'Outro', note: 'The last “And you let her go” and the end.', lines: [['IV', 'V']] },
    ],
    chartNote: 'The chords come from the Hooktheory transcription (key of G major, four beats a bar, about 75 BPM): the intro is IV V vi V, the verse is vi IV V iii then vi IV V Vsus4 V, and the chorus is V Vsus4 V IV I then V vi IV I. With a capo on 7 the shapes are Am, F, G, Em and C, G, Gsus4, and the Chart tab shows them when you set the capo to 7. One chord is shown per bar, which may not match every bar of the record. The sections now follow the album recording (about 4:13), with each section as long as it is on the record; the lengths come from the timings of the record\'s lyrics. One chord is shown per bar, so where the record changes chord faster, the chords in a section are spread across it as a guide.',
    patNote: 'Andy Guitar teaches a separate fingerstyle intro, so try picking the intro and then strumming from the first verse.',
    lyricsUrl: 'https://tabs.ultimate-guitar.com/tab/passenger/let-her-go-chords-1137467',
    lyricsHelp: 'Most charts for this song say Capo 7 and use Am, F, C and G. Paste one of those and set "Chart written in" to C. If a chart uses Em, C, G and D with no capo, set it to G.',
    links: [
      { h: 'The record', items: [
        { t: 'Passenger, Let Her Go (YouTube)', u: 'https://youtu.be/RBumgq5yVrA', d: 'The version to learn from.' },
        { t: 'Live versions', u: 'https://www.youtube.com/results?search_query=Passenger+Let+Her+Go+live+acoustic', d: 'Hear how he plays it solo.' }] },
      { h: 'Backing tracks', items: [
        { t: 'Karaoke version', u: 'https://www.youtube.com/results?search_query=Let+Her+Go+Passenger+karaoke', d: 'Vocals removed, so you can sing over it.' },
        { t: 'Backing track', u: 'https://www.youtube.com/results?search_query=Let+Her+Go+Passenger+backing+track', d: 'Check the key in the title before you practice.' },
        { t: 'Instrumental', u: 'https://www.youtube.com/results?search_query=Let+Her+Go+Passenger+instrumental' }] },
      { h: 'Lessons', items: [
        { t: 'Andy Guitar lesson', u: 'https://www.andyguitar.co.uk/videos/let-her-go-by-passenger', d: 'Chords and strumming, with a separate fingerstyle intro.' },
        { t: 'Guitar lessons on YouTube', u: 'https://www.youtube.com/results?search_query=Let+Her+Go+Passenger+guitar+lesson' },
        { t: 'Strumming pattern videos', u: 'https://www.youtube.com/results?search_query=Let+Her+Go+Passenger+strumming+pattern' }] },
      { h: 'Charts', items: [
        { t: 'Ultimate Guitar chords', u: 'https://tabs.ultimate-guitar.com/tab/passenger/let-her-go-chords-1137467', d: 'Read the comments for fixes and check the capo note.' },
        { t: 'Hooktheory TheoryTab', u: 'https://hooktheory.com/theorytab/view/passenger/let-her-go', d: 'Chords and melody synced to the song. Key of G.' },
        { t: 'Heartwood Guitar chart', u: 'https://heartwoodguitar.com/chords/passenger-let-her-go', d: 'Capo 7, key-of-C shapes.' }] }
    ]
  },
  {
    id: 'cant-you-see', short: "Can't You See", title: "Can't You See", artist: 'The Marshall Tucker Band', year: 1973,
    writers: 'Toy Caldwell',
    key: 2, bpm: 82, time: '4/4', tuning: 'Standard', alt: 'No capo. D, C (or Csus2), G, D', lyricsKey: 2,
    sections: [
      { name: 'Intro', note: 'The record opens with the flute over the loop, about 45 seconds. On guitar, play it quietly.', lines: [['I', 'bVII', 'IV', 'I'], ['I', 'bVII', 'IV', 'I'], ['I', 'bVII', 'IV', 'I'], ['I', 'bVII', 'IV', 'I']] },
      { name: 'Verse 1', note: 'Starts “I\'m gonna take a freight train”. One loop for each pair of lines: D, C, G, D, a bar each.', lines: [['I', 'bVII', 'IV', 'I'], ['I', 'bVII', 'IV', 'I']] },
      { name: 'Chorus', note: 'Starts “Can\'t you see”. Same loop. Dig in a little.', lines: [['I', 'bVII', 'IV', 'I'], ['I', 'bVII', 'IV', 'I']] },
      { name: 'Verse 2', note: 'Starts “I\'m gonna find me a hole in the wall”. Back down.', lines: [['I', 'bVII', 'IV', 'I'], ['I', 'bVII', 'IV', 'I']] },
      { name: 'Chorus', note: 'Same loop, same push.', lines: [['I', 'bVII', 'IV', 'I'], ['I', 'bVII', 'IV', 'I']] },
      { name: 'Solo', note: 'Guitar solo over the loop.', lines: [['I', 'bVII', 'IV', 'I'], ['I', 'bVII', 'IV', 'I']] },
      { name: 'Verse 3', note: 'Starts “Gonna buy a ticket now”. Pull it back, then build.', lines: [['I', 'bVII', 'IV', 'I'], ['I', 'bVII', 'IV', 'I']] },
      { name: 'Chorus', note: 'Same loop.', lines: [['I', 'bVII', 'IV', 'I'], ['I', 'bVII', 'IV', 'I']] },
      { name: 'Solo', note: 'Instrumental break (you can hear a bell on the record).', lines: [['I', 'bVII', 'IV', 'I'], ['I', 'bVII', 'IV', 'I']] },
      { name: 'Chorus', note: 'Last full chorus.', lines: [['I', 'bVII', 'IV', 'I'], ['I', 'bVII', 'IV', 'I']] },
      { name: 'Chorus', note: 'The chorus again, with ad-libs over it (“She\'s such a crazy lady”).', lines: [['I', 'bVII', 'IV', 'I'], ['I', 'bVII', 'IV', 'I']] },
      { name: 'Chorus', note: 'Last chorus, with the first verse words sung over it as ad-libs (“take a freight train”).', lines: [['I', 'bVII', 'IV', 'I'], ['I', 'bVII', 'IV', 'I']] },
      { name: 'Outro', note: 'Flute and band over the loop to the fade. Or finish on D and let it ring.', lines: [['I', 'bVII', 'IV', 'I'], ['I', 'bVII', 'IV', 'I'], ['I', 'bVII', 'IV', 'I'], ['I', 'bVII', 'IV', 'I']] },
    ],
    chartNote: "The whole song is one four-bar loop, one bar per chord: D, C, G, D. In numbers that is I, bVII, IV, I. Charts disagree on the second chord: Ultimate Guitar and Guitar Alliance write C, and Jon MacLennan's lesson writes Csus2 (an easier shape that rings open). Either fits. The sections follow the album recording (about 6 minutes): each verse and chorus is two loops (8 bars), and the timings of the record's lyrics give about 82 BPM (Chordu lists 112, which does not fit those timings). The intro and outro lengths are estimates. The 3:20 single is cut shorter. When you sync your track to the beat, the app lines up at Verse 1, so a different intro length does not matter. One chord is shown per bar.",
    patNote: "Jon MacLennan's lesson describes a 16th-note feel in 4/4: three eighth-note down strums, then two sixteenths (down, up). Guitar Alliance suggests plain eighth notes to start and adding to the pattern later.",
    lyricsUrl: 'https://tabs.ultimate-guitar.com/tab/the-marshall-tucker-band/cant-you-see-chords-144303',
    lyricsHelp: 'Ultimate Guitar writes this chart in D with no capo. Paste it and set "Chart written in" to D.',
    links: [
      { h: 'The record', items: [
        { t: "Marshall Tucker Band, Can't You See", u: 'https://www.youtube.com/results?search_query=Marshall+Tucker+Band+Can%27t+You+See', d: 'The version to learn from. The 1973 studio recording opens with a flute.' },
        { t: 'Live versions', u: 'https://www.youtube.com/results?search_query=Marshall+Tucker+Band+Can%27t+You+See+live' }] },
      { h: 'Backing tracks', items: [
        { t: 'Karaoke version', u: 'https://www.youtube.com/results?search_query=Can%27t+You+See+Marshall+Tucker+karaoke' },
        { t: 'Backing track', u: 'https://www.youtube.com/results?search_query=Can%27t+You+See+Marshall+Tucker+backing+track', d: 'Check the key in the title before you practice.' }] },
      { h: 'Lessons', items: [
        { t: 'Jon MacLennan lesson', u: 'https://jonmaclennan.com/blog/can%27t-you-see-guitar-lesson', d: 'The chords, the 16th-note strum and the solo.' },
        { t: 'Guitar lessons on YouTube', u: 'https://www.youtube.com/results?search_query=Can%27t+You+See+Marshall+Tucker+guitar+lesson' }] },
      { h: 'Charts', items: [
        { t: 'Ultimate Guitar chords', u: 'https://tabs.ultimate-guitar.com/tab/the-marshall-tucker-band/cant-you-see-chords-144303', d: 'D, C, G. No capo. Read the comments for fixes.' },
        { t: 'Guitar Alliance chart', u: 'https://guitaralliance.net/cant-you-see-marshall-tucker-band', d: 'A beginner chart with a simple strum.' },
        { t: 'Wikipedia', u: 'https://en.wikipedia.org/wiki/Can%27t_You_See_(The_Marshall_Tucker_Band_song)', d: 'The story of the song and its versions.' }] }
    ]
  },
  {
    id: 'honeysuckle-blue', short: 'Honeysuckle Blue', title: 'Honeysuckle Blue', artist: "Drivin' N' Cryin'", year: 1989,
    writers: 'Kevin Kinney',
    key: 9, bpm: 82, time: '4/4', tuning: 'Standard', alt: 'No capo. Built on A, G, D, with E in the verse', lyricsKey: 9,
    sections: [
      { name: 'Intro riff', note: 'The riff: A, G, D, A.', lines: [['I', 'bVII', 'IV', 'I'], ['I', 'bVII', 'IV', 'I']] },
      { name: 'Verse 1', note: 'Starts “Feel the southern breezes”.', lines: [['I', 'V', 'bVII', 'IV'], ['I', 'I', 'V', 'bVII'], ['IV', 'I', 'I', 'V'], ['bVII', 'IV', 'I', 'I']] },
      { name: 'Riff', note: 'The riff.', lines: [['I', 'bVII', 'IV', 'I']] },
      { name: 'Solo', note: 'Guitar solo.', lines: [['I', 'V', 'bVII', 'IV'], ['I', 'I', 'V', 'bVII'], ['IV', 'I', 'I', 'V'], ['bVII', 'IV', 'I', 'I'], ['V']] },
      { name: 'Riff', note: 'The riff again.', lines: [['I', 'bVII', 'IV', 'I']] },
      { name: 'Verse 2', note: 'Starts “Runnin\' through these caverns of gold”.', lines: [['I', 'V', 'bVII', 'IV'], ['I', 'I', 'V', 'bVII'], ['IV', 'I', 'I', 'V'], ['bVII', 'IV', 'I', 'I']] },
      { name: 'Riff', note: 'The riff.', lines: [['I', 'bVII', 'IV', 'I']] },
      { name: 'Bridge', note: 'Starts “Come here to promised land”. Ends “Lost and found and lost again”.', lines: [['I', 'bVII', 'IV', 'I'], ['I', 'bVII', 'IV', 'I'], ['I', 'bVII', 'IV', 'I'], ['I', 'bVII', 'IV', 'I'], ['I', 'bVII', 'IV', 'I'], ['I', 'bVII', 'IV']] },
      { name: 'Outro riff', note: 'The riff to the end.', lines: [['I', 'bVII', 'IV', 'I'], ['I', 'bVII', 'IV']] },
    ],
    chartNote: "Built from the Recifra chart, which is the only free page I found with the sections marked: the riff is A G D A, the verse runs A, E, G D, A, the solo is A E G D A four times and the bridge swaps A G with D A. It is a rough guide. The Chordu chart disagrees with it in places, for example it opens with a different chord block and puts the E on a different verse line, and its key note says A minor (written by machine), but the riff points to A major. The tempo (about 82 BPM) comes from Chordu. The time signature, the number of stanzas in each verse and the repeat counts are not stated on any page, so listen to the record and edit the repeats. One chord is shown per bar, which may not match every bar of the record. The sections now follow the album recording (about 4:51), with each section as long as it is on the record; the lengths come from the timings of the record's lyrics. One chord is shown per bar, so where the record changes chord faster, the chords in a section are spread across it as a guide.",
    patNote: 'The riff is the song. Learn A, G, D, A as the riff before you worry about the strumming. Two of the charts show riff tabs: the Acordesweb tab and the Recifra tab.',
    lyricsUrl: 'https://recifra.com/drivin-n-cryin/honeysuckle-blue',
    lyricsHelp: 'The charts I found are written in A with no capo. Paste one and set "Chart written in" to A.',
    links: [
      { h: 'The record', items: [
        { t: "Drivin' N' Cryin', Honeysuckle Blue", u: 'https://www.youtube.com/results?search_query=Drivin+N+Cryin+Honeysuckle+Blue', d: 'The version to learn from. From the album Mystery Road.' },
        { t: 'Live versions', u: 'https://www.youtube.com/results?search_query=Drivin+N+Cryin+Honeysuckle+Blue+live' }] },
      { h: 'Backing tracks', items: [
        { t: 'Karaoke version', u: 'https://www.youtube.com/results?search_query=Honeysuckle+Blue+Drivin+N+Cryin+karaoke' },
        { t: 'Backing track', u: 'https://www.youtube.com/results?search_query=Honeysuckle+Blue+Drivin+N+Cryin+backing+track', d: 'Check the key in the title before you practice.' }] },
      { h: 'Lessons', items: [
        { t: 'Guitar lessons on YouTube', u: 'https://www.youtube.com/results?search_query=Honeysuckle+Blue+Drivin+N+Cryin+guitar+lesson' },
        { t: 'Riff tab (Acordesweb)', u: 'https://acordesweb.com/cancion/drivin-n-cryin/honeysuckle-blue', d: 'The main riff written as a tab.' }] },
      { h: 'Charts', items: [
        { t: 'Recifra chart', u: 'https://recifra.com/drivin-n-cryin/honeysuckle-blue', d: 'Sections marked, with a riff tab. Key of A.' },
        { t: 'Chordu chart', u: 'https://chordu.com/chords-tabs-drivin-n-cryin-honeysuckle-blue-id_h_3CvrKWQe0', d: 'Chords scroll in time with a video. About 82 BPM. Differs from the Recifra chart in places.' },
        { t: 'Ultimate Guitar chords', u: 'https://es.ultimate-guitar.com/tab/drivin-n-cryin/honeysuckle-blue-chords-14577', d: 'Rated beginner level. No capo. Read the comments for fixes.' }] }
    ]
  }

  ,{
    id: 'stairway', short: 'Stairway', title: 'Stairway to Heaven', artist: 'Led Zeppelin', year: 1971,
    writers: 'Jimmy Page, Robert Plant',
    key: 9, minor: true, bpm: 72, time: '4/4', tuning: 'Standard', alt: 'No capo. Starts slow in A minor and speeds up',
    lyricsKey: 9,
    sections: [
      { name: 'Intro', note: 'The fingerpicked intro with recorders. The bass walks down under the chords.', lines: [['i', 'bIII', 'bIII', 'IV'], ['bVImaj7', 'bVII', 'i', 'i'], ['bIII', 'i', 'IV', 'bVImaj7'], ['bVII', 'i', 'i', 'bIII']] },
      { name: 'Verse 1', note: 'Starts “There\'s a lady who\'s sure”.', lines: [['i', 'bIII', 'bIII', 'IV'], ['bVImaj7', 'bVII', 'i', 'bIII'], ['bIII', 'IV', 'bVImaj7']] },
      { name: 'Verse 2', note: 'Starts “There\'s a sign on the wall”.', lines: [['i', 'i', 'bIII', 'bVImaj7'], ['i', 'i', 'bVII', 'bVII'], ['IV']] },
      { name: 'Interlude', note: 'The twelve-string comes in. “Ooh, it makes me wonder” lives here.', lines: [['bIII', 'IV', 'bVImaj7', 'bVImaj7'], ['iv', 'i', 'bVII', 'bIII'], ['bVII', 'bVII', 'IV', 'IV']] },
      { name: 'Verse 3', note: 'Starts “There\'s a feeling I get”.', lines: [['i7', 'i7', 'v', 'IV'], ['i7', 'v', 'v', 'IV'], ['IV', 'IV']] },
      { name: 'Interlude', note: 'The lead-out after “That\'s you”.', lines: [['bIII', 'bVII', 'i', 'ii'], ['bIII']] },
      { name: 'Verse 4', note: 'Starts “And it\'s whispered that soon”.', lines: [['i7', 'v', 'IV', 'i7'], ['v', 'IV', 'IV', 'IV'], ['i7', 'v', 'IV', 'i7'], ['v', 'IV', 'IV']] },
      { name: 'Bridge', note: 'Starts “And it makes me wonder”, then “If there\'s a bustle in your hedgerow”.', lines: [['bIII', 'bIII', 'bVII', 'i'], ['ii', 'bIII', 'bVII', 'bVI'], ['i7', 'ii']] },
      { name: 'Interlude', note: 'Drums come in.', lines: [['bIII', 'bVII', 'i', 'ii'], ['bIII']] },
      { name: 'Verse 5', note: 'Starts “Your head is hummin\' and it won\'t go”.', lines: [['i7', 'v', 'IV', 'i7'], ['v', 'IV', 'IV', 'IV']] },
      { name: 'Solo', note: 'The guitar solo. The band speeds up.', lines: [['i', 'bVII', 'bVImaj7', 'i'], ['bVII', 'bVImaj7', 'i', 'bVII'], ['bVImaj7', 'i', 'bVII', 'bVImaj7'], ['i', 'bVII', 'bVImaj7', 'i']] },
      { name: 'Final verse', bpm: 98, note: 'Starts “And as we wind on down the road”. Faster and loud, about 98 BPM.', lines: [['i', 'bVII', 'bVI', 'bVII'], ['i', 'bVII', 'bVI', 'bVII'], ['i', 'bVII', 'bVI', 'bVII'], ['i', 'bVII', 'bVI', 'bVII'], ['i', 'bVII', 'bVI', 'bVII'], ['i', 'bVII', 'bVI', 'bVII'], ['i', 'bVII', 'bVI', 'bVII'], ['i', 'bVII', 'bVI', 'bVII']] },
      { name: 'Ending', note: 'Starts “And she\'s buying a stairway to heaven”, sung alone.', lines: [['i', 'bVII', 'bVImaj7', 'i7'], ['i', 'bVII']] },
    ],
    chartNote: "This is a simplified outline built from the Hooktheory chord data and the Wikipedia timings, not a note-for-note chart. Inverted chords (like C over G sharp, or D over F sharp) are written as the plain chord, so the bass walk-down is not shown. Hooktheory calls the key A minor with many parts in A Dorian. The song is not in a steady tempo: it starts around 72 BPM, speeds up at the chorus, and the solo and the final part run much faster, so the tempo setting is only a start. The order and the number of times each part repeats are not checked against the record (it runs about 8 minutes). The tuning and capo are not stated in the sources. If you have the recording, use Mark the chords on the Chart tab so the play along follows the real track. One chord is shown per bar. The sections now follow the album recording (about 8:03), with each section as long as it is on the record; the lengths come from the timings of the record's lyrics. One chord is shown per bar, so where the record changes chord faster, the chords in a section are spread across it as a guide.",
    patNote: 'The intro is fingerpicked, with a four-note pattern climbing and falling in each chord. Learn it slowly, then speed it up. Keep it quiet until the chorus. From the solo on, switch to strumming.',
    lyricsUrl: 'https://tabs.ultimate-guitar.com/tab/led-zeppelin/stairway-to-heaven-chords-79020',
    lyricsHelp: 'Charts of this song are written in A minor with no capo. Paste one and set "Chart written in" to A.',
    links: [
      { h: 'The record', items: [
        { t: 'Led Zeppelin, Stairway to Heaven', u: 'https://www.youtube.com/results?search_query=Led+Zeppelin+Stairway+to+Heaven', d: 'From Led Zeppelin IV, 1971.' },
        { t: 'Live versions', u: 'https://www.youtube.com/results?search_query=Led+Zeppelin+Stairway+to+Heaven+live' }] },
      { h: 'Backing tracks', items: [
        { t: 'Karaoke version', u: 'https://www.youtube.com/results?search_query=Stairway+to+Heaven+karaoke' },
        { t: 'Backing track', u: 'https://www.youtube.com/results?search_query=Stairway+to+Heaven+backing+track' }] },
      { h: 'Lessons', items: [
        { t: 'Guitar lessons on YouTube', u: 'https://www.youtube.com/results?search_query=Stairway+to+Heaven+guitar+lesson' },
        { t: 'Intro fingerpicking lesson', u: 'https://www.youtube.com/results?search_query=Stairway+to+Heaven+intro+fingerpicking+lesson' }] },
      { h: 'Charts', items: [
        { t: 'Hooktheory analysis', u: 'https://www.hooktheory.com/theorytab/view/led-zeppelin/stairway-to-heaven', d: 'The chord data this outline is based on.' },
        { t: 'Wikipedia', u: 'https://en.wikipedia.org/wiki/Stairway_to_Heaven', d: 'The story of the song and its sections with timings.' }] }
    ]
  }

  ,{
    id: 'free-bird', short: 'Free Bird', title: 'Free Bird', artist: 'Lynyrd Skynyrd', year: 1973,
    writers: 'Allen Collins, Ronnie Van Zant',
    key: 7, bpm: 60, time: '4/4', tuning: 'Standard', alt: 'No capo. Slow ballad in G, then a fast jam on G, Bb and C',
    lyricsKey: 7,
    sections: [
      { name: 'Intro', note: 'Slide guitar and organ over the verse chords.', lines: [['I', 'V', 'vi', 'vi'], ['bVII', 'IV', 'I', 'V'], ['I', 'V', 'vi', 'vi'], ['bVII', 'IV', 'I', 'V'], ['I']] },
      { name: 'Verse 1', note: 'Starts “If I leave here tomorrow”.', lines: [['I', 'V', 'vi', 'vi'], ['bVII', 'IV', 'I', 'V']] },
      { name: 'Pre-chorus', note: 'Starts “But if I stay here with you, girl”.', lines: [['bVII', 'IV', 'I', 'V']] },
      { name: 'Chorus', note: 'Starts “’Cause I\'m as free as a bird now”.', lines: [['bVII', 'bVII', 'IV', 'V'], ['V', 'bIII', 'bIII', 'IV'], ['I', 'I']] },
      { name: 'Interlude', note: 'Slide guitar break.', lines: [['I', 'V', 'vi', 'vi'], ['bVII', 'IV', 'I', 'V']] },
      { name: 'Verse 2', note: 'Starts “Bye-bye, baby, it\'s been a sweet love”.', lines: [['I', 'V', 'vi', 'vi'], ['bVII', 'IV', 'I']] },
      { name: 'Pre-chorus', note: 'Starts “But if I stay here with you, girl”.', lines: [['bVII', 'bVII', 'IV', 'I'], ['V']] },
      { name: 'Chorus', note: 'Starts “’Cause I\'m as free as a bird now”, ends “Won\'t you fly high, free bird”.', lines: [['bVII', 'IV', 'V', 'V'], ['bIII', 'IV', 'I', 'I'], ['bVII', 'IV', 'V', 'V'], ['bIII', 'IV', 'I']] },
      { name: 'Solo', note: 'The famous solo: G, Bb, C. It gets much faster than the count here, so the chord display is only a guide from here on.', lines: [['I', 'bIII', 'IV', 'I'], ['I', 'bIII', 'IV', 'I'], ['I', 'bIII', 'IV', 'I'], ['I', 'bIII', 'IV', 'I'], ['I', 'bIII', 'IV', 'I'], ['I', 'bIII', 'IV', 'I'], ['I', 'bIII', 'IV', 'I'], ['I', 'bIII', 'IV', 'I'], ['I', 'bIII', 'IV', 'I'], ['I', 'bIII', 'IV', 'I'], ['I', 'bIII', 'IV', 'I'], ['I', 'bIII', 'IV', 'I'], ['I', 'bIII', 'IV', 'I'], ['I', 'bIII', 'IV', 'I']] },
      { name: 'Outro', note: 'The solo to the end.', lines: [['I', 'bIII', 'IV', 'I'], ['I', 'bIII', 'IV', 'I']] },
    ],
    chartNote: "A rough outline, not a checked chart. The pages I could read were thin: the Chordu lesson (an auto-transcribed video, so partly garbled) gives G, D, Em, F, C for the slow part, F, C, G, D for the pre-chorus, and G, Bb, C power chords for the solo and outro. Musicnotes lists the published key as G. The chorus chords are the least certain part, and the verse chords may use a different bass note (D over F sharp is common) that this app shows as plain D. The tempo is a problem: the sheet music marks about 60 BPM for the ballad, while chord sites list about 148 for the whole record, which is the fast ending, so the 60 here is only a start. The record runs over nine minutes live and about nine on the album, and the solo's bar count is a guess. Use Mark the chords on the Chart tab with your own copy of the record, and trust your ear over this chart. One chord is shown per bar. The sections now follow the album recording (about 9:10), with each section as long as it is on the record; the lengths come from the timings of the record's lyrics. One chord is shown per bar, so where the record changes chord faster, the chords in a section are spread across it as a guide.",
    patNote: 'The slow part is picked and strummed gently. The ending is fast, hard down strokes on power chords. Learn the slow part first.',
    lyricsUrl: 'https://tabs.ultimate-guitar.com/tab/lynyrd-skynyrd/free-bird-chords-48057',
    lyricsHelp: 'Charts of this song are usually written in G with no capo. Paste one and set "Chart written in" to G.',
    links: [
      { h: 'The record', items: [
        { t: 'Lynyrd Skynyrd, Free Bird', u: 'https://www.youtube.com/results?search_query=Lynyrd+Skynyrd+Free+Bird', d: 'From the 1973 album Pronounced Leh-nerd Skin-nerd.' },
        { t: 'Live versions', u: 'https://www.youtube.com/results?search_query=Lynyrd+Skynyrd+Free+Bird+live' }] },
      { h: 'Backing tracks', items: [
        { t: 'Karaoke version', u: 'https://www.youtube.com/results?search_query=Free+Bird+Lynyrd+Skynyrd+karaoke' },
        { t: 'Backing track', u: 'https://www.youtube.com/results?search_query=Free+Bird+Lynyrd+Skynyrd+backing+track' }] },
      { h: 'Lessons', items: [
        { t: 'Guitar lesson (Chordu)', u: 'https://chordu.com/chords-tabs-lynyrd-skynyrd-free-bird-guitar-lesson-guitar-chords-strumming-pattern-outro-and-more--id_voKpeiC3s8c', d: 'Chords, strumming and the outro.' },
        { t: 'Guitar lessons on YouTube', u: 'https://www.youtube.com/results?search_query=Free+Bird+Lynyrd+Skynyrd+guitar+lesson' }] },
      { h: 'Charts', items: [
        { t: 'Tabs by section (chords-and-tabs)', u: 'https://www.chords-and-tabs.net/song/name/lynyrd-skynyrd-free-bird-28', d: 'Intro, verse and solo riffs with bar counts.' },
        { t: 'Wikipedia', u: 'https://en.wikipedia.org/wiki/Free_Bird', d: 'The story of the song.' }] }
    ]
  }

  ,{
    id: 'hallelujah-cohen', short: 'Hallelujah (Cohen)', title: 'Hallelujah', artist: 'Leonard Cohen', year: 1984,
    writers: 'Leonard Cohen',
    key: 0, bpm: 57, time: '6/8', tuning: 'Standard', alt: 'No capo. Built on C, Am, F, G (and E7 in the verse)', lyricsKey: 0,
    sections: [
      { name: 'Intro', note: 'A short intro.', lines: [['I', 'vi']] },
      { name: 'Verse 1', note: 'Starts “Now I\'ve heard there was a secret chord”.', lines: [['I', 'vi', 'I', 'vi'], ['IV', 'V', 'I', 'V'], ['I', 'IV', 'V', 'vi'], ['IV', 'V', 'III7', 'vi']] },
      { name: 'Chorus', note: 'Hallelujah, four times.', lines: [['IV', 'IV', 'vi', 'IV'], ['IV', 'I', 'V', 'I'], ['I', 'V', 'I']] },
      { name: 'Verse 2', note: 'Starts “Your faith was strong but you needed proof”.', lines: [['I', 'vi', 'I', 'vi'], ['IV', 'V', 'I', 'V'], ['I', 'IV', 'V', 'vi'], ['IV', 'V', 'III7', 'vi']] },
      { name: 'Chorus', note: 'Hallelujah.', lines: [['IV', 'IV', 'vi', 'IV'], ['I', 'V', 'V', 'I'], ['V', 'I']] },
      { name: 'Verse 3', note: 'Starts “You say I took the name in vain”.', lines: [['I', 'vi', 'I', 'vi'], ['IV', 'V', 'I', 'V'], ['I', 'IV', 'V', 'vi'], ['IV', 'V', 'III7', 'vi']] },
      { name: 'Chorus', note: 'Hallelujah.', lines: [['IV', 'IV', 'vi', 'IV'], ['I', 'V', 'V', 'I'], ['V', 'I']] },
      { name: 'Verse 4', note: 'Starts “I did my best, it wasn\'t much”.', lines: [['I', 'vi', 'I', 'vi'], ['IV', 'V', 'I', 'V'], ['I', 'IV', 'V', 'vi'], ['IV', 'V', 'III7', 'vi']] },
      { name: 'Chorus', note: 'Hallelujah, over and over to the end.', lines: [['IV', 'vi', 'IV', 'I'], ['V', 'I', 'V', 'I'], ['IV', 'vi', 'IV', 'I'], ['V', 'I', 'V', 'I'], ['IV', 'vi', 'IV', 'I'], ['V', 'I', 'V', 'I'], ['IV', 'vi', 'IV', 'I'], ['V', 'I', 'V']] },
      { name: 'Outro', note: 'The last chord.', lines: [['I', 'I', 'I', 'I']] },
    ],
    chartNote: "Built from the Hooktheory analysis, the Musicnotes and Chordu charts, and Classic FM's note on the verse, which all agree the song is in C major and uses C, Am, F and G. The E7 near the end of the verse is common in charts but none of the pages I could read confirm it, so try it with and without. The chorus F, Am, F, C, G, C pattern is the most common version. The time signature is 6/8 (a slow, rocking feel), but the tempo is uncertain: Hooktheory lists about 168 for Cohen's version counted in eighth notes, while Buckley's recording is counted at about 67 to 71 in dotted quarters, and Klangio puts Buckley's record in C sharp. The record\'s lyric timings fit 168 eighth notes (about 57 dotted quarters, two to a bar), so this chart counts 57 in dotted quarters. One chord is shown per bar, and the number of verses and choruses differs from singer to singer. The sections now follow the album recording (about 4:37), with each section as long as it is on the record; the lengths come from the timings of the record's lyrics. One chord is shown per bar, so where the record changes chord faster, the chords in a section are spread across it as a guide.",
    patNote: 'A slow rocking pattern in 6/8: count 1 2 3 4 5 6 with strong beats on 1 and 4. Arpeggiate it or strum down on 1 and 4 with softer up strokes between.',
    lyricsUrl: 'https://chordu.com/chords-tabs-hallelujah-leonard-cohen-jeff-buckley-easy-guitar-lesson-no-capo--id_eFLJUspLfnk',
    lyricsHelp: 'The easy lesson on Chordu is written in C with no capo. Paste your own chart and set "Chart written in" to C.',
    links: [
      { h: 'The record', items: [
        { t: 'Leonard Cohen, Hallelujah', u: 'https://www.youtube.com/results?search_query=Leonard+Cohen+Hallelujah', d: 'The original, from Various Positions (1984).' },
        { t: 'Jeff Buckley, Hallelujah', u: 'https://www.youtube.com/results?search_query=Jeff+Buckley+Hallelujah', d: 'The best-known cover, from Grace (1994).' }] },
      { h: 'Backing tracks', items: [
        { t: 'Karaoke version', u: 'https://www.youtube.com/results?search_query=Hallelujah+Leonard+Cohen+karaoke' },
        { t: 'Backing track in C', u: 'https://www.youtube.com/results?search_query=Hallelujah+backing+track+in+C', d: 'Check the key in the title before you practice.' }] },
      { h: 'Lessons', items: [
        { t: 'Easy lesson, no capo (Chordu)', u: 'https://chordu.com/chords-tabs-hallelujah-leonard-cohen-jeff-buckley-easy-guitar-lesson-no-capo--id_eFLJUspLfnk', d: 'The chords in time with a video.' },
        { t: 'Guitar lessons on YouTube', u: 'https://www.youtube.com/results?search_query=Hallelujah+Leonard+Cohen+guitar+lesson' }] },
      { h: 'Charts', items: [
        { t: 'Hooktheory analysis', u: 'https://www.hooktheory.com/theorytab/view/leonard-cohen/hallelujah', d: 'Chords and tempo for Cohen\'s version.' },
        { t: 'Musicnotes chord chart', u: 'https://www.musicnotes.com/l/TBTqW' },
        { t: 'Wikipedia', u: 'https://en.wikipedia.org/wiki/Hallelujah_(Leonard_Cohen_song)', d: 'The story of the song and its many covers.' }] }
    ]
  }
];
