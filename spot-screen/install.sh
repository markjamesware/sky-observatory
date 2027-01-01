#!/usr/bin/env bash
# Adds the satellite screen to the Pi that already runs the observatory. Run it from this folder:
#   bash install.sh
# The Echo Spot plugs into one of the Pi's USB ports and needs its own power adapter.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"

# Wait, rather than fail, while the new Pi's own updater holds the package lock.
sudo apt-get -o DPkg::Lock::Timeout=600 update
sudo apt-get -o DPkg::Lock::Timeout=600 install -y python3-pil fonts-dejavu-core adb curl
sudo install -D -m 644 "$here/satcard.py" /opt/satcard/satcard.py
sudo install -m 755 "$here/usbscreen.sh" /opt/satcard/usbscreen.sh

# Lets the screen service use the Spot on USB without being root.
printf 'SUBSYSTEM=="usb", ATTR{idVendor}=="%s", MODE="0660", GROUP="plugdev"\n' 1949 18d1 |
    sudo tee /etc/udev/rules.d/51-echo-spot.rules >/dev/null
sudo udevadm control --reload-rules
sudo udevadm trigger --subsystem-match=usb

sudo tee /etc/systemd/system/usbscreen.service >/dev/null <<'UNIT'
[Unit]
Description=Satellite screen on an Echo Spot over USB
After=satcard.service
Wants=satcard.service

[Service]
ExecStart=/usr/bin/bash /opt/satcard/usbscreen.sh
# adb keeps the key the Spot trusts in its home folder, so it must survive restarts.
DynamicUser=yes
SupplementaryGroups=plugdev
StateDirectory=usbscreen
Environment=HOME=/var/lib/usbscreen
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
UNIT

sudo tee /etc/systemd/system/satcard.service >/dev/null <<'UNIT'
[Unit]
Description=Satellite screen for the Echo Spot
After=network-online.target
Wants=network-online.target

[Service]
# Only this Pi can reach it: the Spot gets it down the USB cable.
ExecStart=/usr/bin/python3 /opt/satcard/satcard.py --host 127.0.0.1
DynamicUser=yes
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
Restart=on-failure
RestartSec=10

[Install]
WantedBy=multi-user.target
UNIT

sudo systemctl daemon-reload
sudo systemctl enable satcard.service usbscreen.service
sudo systemctl restart satcard.service usbscreen.service
curl -fsS -m 10 --retry 15 --retry-connrefused --retry-delay 2 http://127.0.0.1:1984/api/streams
echo
echo "Done. Now plug the Spot into the Pi. The first time, the Spot asks to allow USB debugging:"
echo "tick 'Always allow from this computer' and tap Allow."
