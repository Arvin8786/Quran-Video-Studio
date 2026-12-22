# Nature sounds

Every nature sound in Quran Video Studio is made by the app's own code, live in the browser, from noise, filters and
tones. There are no recorded sound files, so no outside licence applies. The code is in `src/nature-sounds.js`,
`src/browser-renderer.js` (the preview) and `src/fast-renderer.js` (the exported video).

| Sound | How it is made |
| --- | --- |
| Ocean waves | Brown noise through a low-pass filter at 600 Hz, rising and falling every 11 seconds. |
| Gentle rain | Pink noise between 800 Hz and 7 kHz. |
| Flowing stream | Pink noise around 1.1 kHz with a quick, uneven wobble (0.9, 1.7 and 3.1 times a second), over a low brown-noise rumble. |
| Birdsong | A soft wind bed, with short runs of whistled notes between 1.8 and 6.6 kHz, placed by a repeatable random pattern, so the same moment always sounds the same. |
| Soft wind | Brown noise around 450 Hz, with slow changes in level and pitch. |
| Calm tone | Two quiet tones at 216 and 324 Hz. |

## Loops and joins

- Long nature videos repeat a 48-second piece of sound (exactly 2,250 AAC frames). Its last four seconds are faded into
  its first four, so it has no gap or click where it repeats.
- The piece is encoded once. The file repeats the same encoded packets, so an hour of sound takes about as long to make
  as 48 seconds.
- The scenery clip is also encoded once and repeated. Its last second is faded into its first second, so the picture
  does not jump where it repeats.

## Volume and recitations

- Nature videos have a volume setting from 0 to 100%.
- Recitations have no nature sound unless "Nature sound under the recitation" is turned on. When it is, the sound plays
  at under a third of the chosen volume, below the voice.
