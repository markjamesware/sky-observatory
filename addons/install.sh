#!/usr/bin/env bash
# Ware Technical add-ons for the Pi that runs the observatory. Safe to run again:   bash install.sh
#   reset-board.conf  resets the board before the tracker starts
#   obs_tune.py       more satellite listening, and measures the crystal again once the board is warm
#   obs_keep.py       every hour, copies each decoded satellite to ~/sat-finds, for good
#   obs_ha.py         the SAT light in Home Assistant. Needs its two addresses in obs-ha.env beside this file,
#                     or already in /etc/obs-ha.env; without them everything else is still installed.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"

sudo install -D -m 644 "$here/reset-board.conf" /etc/systemd/system/space-observatory.service.d/reset-board.conf
sudo install -D -m 644 "$here/obs_tune.py" /opt/obsha/obs_tune.py
sudo install -D -m 644 "$here/obs_ha.py" /opt/obsha/obs_ha.py
sudo install -D -m 644 "$here/obs_keep.py" /opt/obsha/obs_keep.py
mkdir -p "$HOME/sat-finds"
sudo install -m 644 "$here/obs-tune.service" "$here/obs-ha.service" "$here/obs-keep.service" "$here/obs-keep.timer" /etc/systemd/system/
if [ -f "$here/obs-ha.env" ]; then sudo install -m 600 "$here/obs-ha.env" /etc/obs-ha.env; fi
sudo systemctl daemon-reload
sudo systemctl enable obs-tune
sudo systemctl restart obs-tune
sudo systemctl enable --now obs-keep.timer
if sudo test -f /etc/obs-ha.env; then
    sudo systemctl enable obs-ha
    sudo systemctl restart obs-ha
else
    echo "SAT light not set up: put its addresses in obs-ha.env (see obs-ha.env.example) and run this again."
fi
echo "Add-ons installed."
