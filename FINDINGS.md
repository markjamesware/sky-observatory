# What was found

One station: Seeed XIAO ESP32-C6 with its antenna indoors, Raspberry Pi 5, UK, 1807.6 MHz. Places, exact times and mast details are left out on purpose.

## The problem

Phone masts send in short bursts. The satellite decoder cuts out anything that looks like a burst. Next to strong masts that was more than half of every listen, and only about a quarter of the snapshots survived.

1. **Bursts.** Each 4 microseconds louder than 2.5 times the quiet level of the whole 16 MHz is blanked, and a snapshot that is less than half left is dropped.
2. **Tuning.** The board does not stop signals 16 MHz away from folding onto each other. Tuned to 1812 MHz, a strong mast landed inside the satellite channel. Tuned to 1803 it did not, and the noise there fell by 3 to 6 dB at gains of 60 to 75.
3. **A mast on the channel.** Its echoes filled the decoder's short list of candidates, so a weak satellite was never looked at.
4. **Loud snapshots.** A few loud ones made random cell numbers score as high as a real cell.

## The changes

| | As supplied | With the patch |
|---|---|---|
| Board tuned to | 1812 MHz | 1803 MHz |
| Gain for satellites | 75 | 68 |
| Bursts | cut out | turned down in proportion to how loud each moment is |
| A mast on the channel | fills the list | found first, then looked past |
| Signal needed before a number is tried | 15 | 8 |
| Decoding | one processor core | two, for the same answer sooner |

It also looks across the joins between the 8 second windows, and searches a second time at the moments a mast hides.

## Tests on v1.7.0

- **25 recordings of real satellites**, shortened to the same length for both: our patch for v1.6.23 and the one for v1.7.0 both hear 24. The one lost is faint, and is still heard in its full-length recording. The v1.7.0 patch finds 2 more satellites.
- **24 recordings with nothing heard:** no false finds.
- **The project's decoder checks:** all pass with the patch in and its settings off. With the settings on, one is missed: the drift of a made-up satellite that is there for 3 seconds is 20 Hz/s off, where the limit is 10.
- v1.7.0 records while it decodes. Here a new listen starts about every 16 seconds, where it was every 28.

## What did not work

- **Gain 15.** It hardly overloads, and the board is nearly deaf.
- **Judging each moment against its own noise.** It found more artificial satellites (32 of 40 against 27) but lost five of six real ones. Artificial signals alone are a poor test. Replay real recordings before trusting a change.
- **Overlapping all windows.** One strong satellite dropped from 15.8 to 8.8, because a window holding half of a beam came first.
- **The older drift search first** (`SAT_OLDD=2`). It gave a false position for a satellite outside the range. As a second try (`SAT_OLDD=3`) it does not.

## Limits

One station, one antenna place, one night. Tuning, gain and decoder changed together, so how much each helped is not known.
