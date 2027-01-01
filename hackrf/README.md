# HackRF extra: weather satellites (experimental)

**No satellite signal has been received with this yet.** It is a side project, separate from the tracker, and changes none of its code. It adds no Starlink reception.

`pc_sats.py` records Meteor-M LRPT passes (137.9 MHz) with a HackRF One. Receive only: it uses `hackrf_transfer -r`, with the amplifier and antenna power off.

    python pc_sats.py --test
    python pc_sats.py OUTDIR UNIXTIME[:MINUTES] ...

Work out pass times for your own site. Set `HACKRF_TRANSFER` if the tool is not on your PATH. Recordings are about 240 MB a minute. SatDump (`meteor_m2-x_lrpt`, shift -200 kHz) should turn them into pictures; that has only been tried on made-up data.

Do not publish your recordings or pass logs: they can reveal where you are.
