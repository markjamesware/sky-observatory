#!/usr/bin/env bash
# Ware Technical: better satellite listening next to a strong phone mast.  bash listening.sh on | off | status
#   on      patches two files of the tracker (v1.7.0 only; the one for v1.6.23 is in the git history), builds the decoder, sets tuning and gain, restarts
#           SIB_MIN=8: try to read a satellite's number as soon as it is heard (the tracker's own first look waits for 15)
#           SAT_JOBS=2: two of the Pi's four cores share the decoding, for the same answer in about half the time. JOBS=1 if the power supply is weak
#           SAT_OVER=1: also looks across the joins between its 8 second windows
#           SAT_OLDD=3: a clear cell that could not be read gets a second try with the older search for its drift
#           SAT_LOOK=8, SAT_BACK=4: a look every 8 seconds that begins with the 4 seconds before it: satellites are known while they are
#           still there, and fewer are cut in two. This suits board firmware v1.7.0, which sends about 49 snapshots per second.
#           With older firmware, about 28 per second, use BACK=8. LOOK=0 gives the tracker's own looks of 16 seconds
#   off     puts the tracker's own two files and settings back, restarts
# A tracker update replaces both files. Run "on" again afterwards: it stops by itself if the files have changed.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; T="$HOME/space-observatory"; keep="$HOME/listening-originals-1.7.0"
drop=/etc/systemd/system/space-observatory.service.d/listening.conf
C=decoders/c6_live_det.c; R=observatory/receiver.py
C_SUM=87f1fafc2c6775f3626144873d875f0abe0af2ad1ff3bbecf4821db8d48e6492
R_SUM=499a19fca8495d985e2fd7d9b8619592ff527e9e2dcd6faa0503528c03c60d99
LO="${LO:-1803}"; GAIN="${GAIN:-68}"; JOBS="${JOBS:-2}"; LOOK="${LOOK:-8}"; BACK="${BACK:-4}"; [ "$LOOK" != 0 ] || BACK=0

sum() { sha256sum "$1" | cut -d' ' -f1; }
restart() { sudo systemctl daemon-reload; sudo systemctl restart space-observatory; }
build() { rm -f "$T/decoders/c6_live_det"; make -s -C "$T/decoders" c6_live_det; }

case "${1:-status}" in
on)
    mkdir -p "$keep/decoders" "$keep/observatory"
    # work on copies first, so that a failure leaves the tracker as it was
    w="$(mktemp -d)"; trap 'rm -rf "$w"' EXIT; mkdir "$w/decoders" "$w/observatory"
    for f in "$C" "$R"; do
        want=$C_SUM; [ "$f" = "$R" ] && want=$R_SUM
        if [ "$(sum "$T/$f")" = "$want" ]; then cp -p "$T/$f" "$keep/$f"; fi
        if [ ! -f "$keep/$f" ] || [ "$(sum "$keep/$f")" != "$want" ]; then echo "$f is not the v1.7.0 file. Nothing changed."; exit 1; fi
        cp -p "$keep/$f" "$w/$f"
    done
    if ! grep -q SAT_LO_MHZ "$T/$R" && [ "$(sum "$T/$R")" != "$R_SUM" ] && ! grep -q '"sat_gain"' "$T/$R"; then echo "$R was changed by something else. Nothing changed."; exit 1; fi
    if [ "$(sum "$T/$C")" != "$C_SUM" ] && ! grep -q SAT_NCAND "$T/$C"; then echo "$C was changed by something else. Nothing changed."; exit 1; fi
    patch -s -p1 -d "$w" < "$here/listening.patch"
    cp -p "$w/$C" "$T/$C"; cp -p "$w/$R" "$T/$R"
    build
    [ -f "$keep/sat_gain" ] || { [ -f "$T/data/sat_gain" ] && cp -p "$T/data/sat_gain" "$keep/sat_gain" || echo 75 > "$keep/sat_gain"; }
    echo "$GAIN" > "$T/data/sat_gain"
    printf '[Service]\nEnvironment=SAT_GATE=1 SAT_NCAND=10 SIB_MIN=8 SAT_JOBS=%s SAT_OVER=1 SAT_OLDD=3 SAT_LO_MHZ=%s SAT_LOOK=%s SAT_BACK=%s\n' "$JOBS" "$LO" "$LOOK" "$BACK" | sudo tee "$drop" > /dev/null
    restart; echo "On: tuning $LO MHz, gain $GAIN." ;;
off)
    for f in "$C" "$R"; do [ -f "$keep/$f" ] || { echo "No originals in $keep."; exit 1; }; done
    cp -p "$keep/$C" "$T/$C"; cp -p "$keep/$R" "$T/$R"; build
    rm -f "$T/data/sat_gain"      # the tracker's own code uses 75
    sudo rm -f "$drop"; restart; echo "Off: the tracker's own files, tuning 1812 MHz, gain 75." ;;
status)
    if [ -f "$drop" ]; then grep Environment "$drop"; echo "gain $(cat "$T/data/sat_gain" 2>/dev/null || echo 75)"; else echo "Off."; fi ;;
*) echo "bash listening.sh on | off | status"; exit 2 ;;
esac
