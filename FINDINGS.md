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
| Decoding | one processor core | two, and two to three times less work, for the same answer sooner |
| A new look | every 16 seconds | every 8 seconds, each beginning with the last seconds of the one before |

It also looks across the joins between the 8 second windows, and searches a second time at the moments a mast hides.

## Tests on v1.7.0

- **25 recordings of real satellites**, shortened to the same length for both: our patch for v1.6.23 and the one for v1.7.0 both hear 24. The one lost is faint, and is still heard in its full-length recording. The v1.7.0 patch finds 2 more satellites.
- **24 recordings with nothing heard:** no false finds.
- **The project's decoder checks:** all pass with the patch in and its settings off. With the settings on, one is missed: the drift of a made-up satellite that is there for 3 seconds is 20 Hz/s off, where the limit is 10.
- v1.7.0 records while it decodes. Here a new listen starts about every 16 seconds, where it was every 28.

## Answering before the satellite has gone

A beam was often on this station for only 4 to 15 seconds. A look of 16 seconds and about 9 seconds of decoding came too late to aim at the satellite's number.

**The same decoding with less work.** One processor core of a Pi 5, same recordings:

| Recording | Before | Now |
|---|---|---|
| 1 | 13.0 s | 5.7 s |
| 2 | 14.3 s | 5.1 s |
| 3 | 24.3 s | 8.4 s |

- The Fourier transform runs over neighbouring values, so the processor's vector unit can do several at once.
- The 256 possible frame numbers of a cell are tested together with a Walsh-Hadamard transform, not one by one.
- Sums that are the same for every root, and timings that are only a phase apart, are worked out once.

**Overlapping looks.** A beam across the join of two looks is now whole in one of them. Replayed on 25 recordings that hold 26 satellites, with looks beginning at two different moments:

| | Looks of 16 s, one after the other | A look every 8 s over the last 16 s |
|---|---|---|
| Satellites heard | 18 and 23 | 25 |
| Number read, or still there long enough to aim | 7 and 7 | 8 |

On the air a look of 16 seconds is decoded in 4.2 seconds on two cores, so at worst a satellite is known about 12 seconds after it appears, where it was about 25. There are now twice as many listens per hour, and one satellite can show up in two in a row, so counts of listens cannot be compared with before.

So it should hear more. The gain in numbers read is small in this replay, and it is not yet proven on the air.

Checked: all 25 recordings are heard, also the one that was lost at the shortened length before. 24 quiet recordings give no false finds. With the settings off, the output is identical to the original on four recordings. The project's decoder, receiver and Band 3 checks give the same results as before.

With the overlapping looks switched on, 52 of the project's receiver checks pass and 2 do not. Both take for granted that the first look lasts 16 seconds.

## Board firmware v1.7.0

The board sent 28 snapshots per second with the firmware of v1.2.0 and sends about 49 with that of v1.7.0. Strength and overload of the signal stayed the same.

More snapshots take longer to decode, and looks of 16 seconds filled nearly all the time of two cores. So a look now begins with the 4 seconds before it, not 8 (`BACK=4`). It spans 12 seconds, holds about 590 snapshots where 16 seconds held 457, and is decoded in the same 4.2 seconds.

On the old recordings, with 28 snapshots per second, looks of 12 seconds heard 44 of 52 and looks of 16 seconds 47 of 52 (26 satellites, two starting moments). With older firmware use `BACK=8`. Whether the new firmware hears more satellites here is not known yet.

**Watch the power supply.** On a 3 A supply that was already dipping, the Pi lost power twice: once while tests ran next to the decoding, and once a few minutes later in ordinary listening. It now runs with `JOBS=1 LOOK=10 BACK=2`: one core, a look every 10 seconds, decoded in 5 to 6 seconds.

## What did not work

- **Looks of 5.5 or 8 seconds on their own.** In the first 8 recordings they lost two or three satellites that a 16 second look hears.

- **Gain 15.** It hardly overloads, and the board is nearly deaf.
- **Judging each moment against its own noise.** It found more artificial satellites (32 of 40 against 27) but lost five of six real ones. Artificial signals alone are a poor test. Replay real recordings before trusting a change.
- **Overlapping all windows.** One strong satellite dropped from 15.8 to 8.8, because a window holding half of a beam came first.
- **The older drift search first** (`SAT_OLDD=2`). It gave a false position for a satellite outside the range. As a second try (`SAT_OLDD=3`) it does not.

## Limits

One station, one antenna place, one night. Tuning, gain and decoder changed together, so how much each helped is not known.

## Work in progress, 2 January 2027 (replays on a Windows PC)

We are still working on this and will add results as they come. The point is to help the [original project](https://github.com/Keven-Crick/esp32-space-observatory), so use anything here.

**The decoder builds on Windows** with Zig 0.17.1 as the C compiler (`python -m ziglang cc`, after `pip install ziglang`). It needs one definition:
`-DCMPLXF(a,b)=__builtin_complex((float)(a),(float)(b))`. Its readings closely match what the same decoder recorded on the Pi 5.

**Pull request 46 (bursts) replayed on our 25 real and 24 quiet recordings:**

| Build | Cells | Recordings with SIB1 read | False finds on quiet |
|---|---|---|---|
| v1.7.0 | 14 | 3 | 0 |
| v1.7.0 + pull request 46 | 3 | 1 | 0 |
| Our changes (`listening`) | 24 | 7 | 0 |

Please read this with care. The recordings were made next to a strong mast with our own tuning (1803 MHz) and gain (68), which favours our build, and the other two needed a one-line change to accept that tuning.
It does not show that pull request 46 is wrong for the station it was made for.

**Settings that changed nothing on these recordings:** `SAT_NCAND` 16 or 24, and `SIB_MIN` 6 or 4. `SAT_OLDD=1` was worse (22 cells, 6 SIB1).

### More replays, 2 January

**Our changes apply cleanly to the newest `main` (commit a457518)** and give the same results there as on v1.7.0.

**Seven ideas tried as switches, none helped.** On the 25 real recordings and on 619 further recordings, mostly empty sky (4 cells), none of these found more: finishing all drift trials before giving up on a weak cell, retrying SIB1 from a later window, trying the second-best cell identity, weighting SIB1 soft bits by channel confidence, retrying SIB1 on the beam's active part only, blind SIB1 at CFI 1 and 2, and changing `PIECE_MIN`. No false finds either.
The 25 recordings may simply be at their limit, so this does not prove the ideas are useless elsewhere.

### The computers used

**Live listening:** Raspberry Pi 5 with a Seeed XIAO ESP32-C6.
**Replays and tests:** a Windows 11 Pro PC with an AMD Ryzen 9 9950X3D (16 cores, 32 threads), 96 GB RAM and an NVIDIA GeForce RTX 4080. The decoding used the processor only, not the graphics card, with up to 14 recordings side by side.
