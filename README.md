# Sky observatory add-ons

Additions to [ESP32 Space Observatory](https://github.com/Keven-Crick/esp32-space-observatory) by Keven Crick, which receives Starlink Direct to Cell satellites with a Seeed XIAO ESP32-C6 and a Raspberry Pi. This station listens in the UK on 1807.6 MHz. It only receives; nothing here transmits.

All the hard work is Keven's. What is here are changes that helped one station next to strong phone masts, and some extras around it.

This is a personal hobby project, made for my own use. I am not selling it or making money from it.

**This is not an official part of that project.** It is made for one setup and comes with no promise that it works on yours.

## A screen for it

![A full-screen dashboard showing a 3D sky dome, the satellites heard, the satellites overhead and drawings of them](docs/dashboard.jpg)

A dashboard we put on the front of [Keven Crick's tracker](https://github.com/Keven-Crick/esp32-space-observatory). **Thank you, Keven. The tracker, the decoding and the 3D sky dome are all your work; we only made this interface around it.** Everything in this picture is made-up example data, worked out for a different place, so it does not show where the antenna is. The satellite and moon drawings are illustrations, not photographs.

The code is in [`dashboard`](dashboard). It shows whether the receiver is listening, every satellite it has heard, what is overhead and which country it came from, the health of the Pi, the next high pass, and the sun and moon on the side of the sky where they are.

### Putting it on your Pi

It only reads from the tracker, and changes none of its files (the glow on the space station is added to the copy it serves).

```
sudo mkdir -p /opt/hadome
sudo cp dashboard/*.py dashboard/*.js dashboard/dome.html /opt/hadome/
sudo cp ~/space-observatory/decoders/sgp4_passes.py /opt/hadome/    # Keven's orbit maths, for the rocket stages
sudo cp dashboard/dome.service /etc/systemd/system/hadome.service
sudo systemctl enable --now hadome
```

Then open `http://PI_ADDRESS:8096/?full`. It has no password and is reachable by anything on your network, and it hands out your site's position so it can place the sun and moon: keep it on a home network you trust and never open it to the internet.

It also shows old rocket stages passing over (from [CelesTrak](https://celestrak.org)'s brightest objects) and a countdown to the next launch anywhere (from the [Launch Library](https://thespacedevs.com)). The Pi fetches both from the internet and keeps a copy.

`skydome.js` is the small box we add to a Home Assistant page of our own; you will not need it unless you want to copy the idea.

## What is here

| Folder | What it does |
|---|---|
| `listening` | A patch for v1.7.0 that lets the satellite decoder work next to a strong phone mast |
| `addons` | Listens to the satellite frequency for 50 minutes of every hour, measures the crystal again once the board is warm, keeps every find for good, and drives a light in Home Assistant |
| `dashboard` | The full-screen sky dashboard in the picture above |
| `spot-screen` | Shows the satellite overhead on an old Echo Spot (running LineageOS) over its USB cable |

## Did it help?

With the program as supplied, this station heard no satellite in more than 1,000 listens. In the first night with the patch it heard 135 satellite signals and read the number of 46 of them, from 35 different satellites. All 46 numbers fit a satellite that was overhead at that moment.

That is one station and one night, so it is not proof. The tuning and gain changed at the same time as the decoder. How it was tested, and what did not work, is in [FINDINGS.md](FINDINGS.md).

## Using the listening patch

On the Pi, with v1.7.0 installed in `~/space-observatory` as a service:

```
bash listening/listening.sh on       # patch, build, set tuning and gain, restart
bash listening/listening.sh status
bash listening/listening.sh off      # puts the original files and settings back
```

It checks that both files are the v1.7.0 ones and changes nothing if they are not. An update of the tracker removes the patch.

The tuning (1803 MHz) and gain (68) suit the masts near this station. Yours will differ: `LO=1804 GAIN=60 bash listening/listening.sh on`.

The Pi decodes a new look every 8 seconds. The settings suit board firmware v1.7.0; with an older one put `BACK=8` in front of the command. With a weak power supply or a slower computer, `LOOK=0 JOBS=1` in front of the same command gives the tracker's own looks of 16 seconds on one processor core.

Without its settings in the environment, the patched decoder gives the same output as the original.

## Using the add-ons

`bash addons/install.sh`. The paths expect a user called `obs`. The Home Assistant light needs two webhook addresses of your own in `addons/obs-ha.env`; without them the rest still installs.

Tests: `cd addons && python -m unittest test_addons`

## Keep your own place private

The time, satellite and direction of your finds can together show where your antenna is. Do not publish the tracker's logs or raw recordings.

## Licence

GPL-3.0-only, the same as the original. `listening/listening.patch` is a change to `decoders/c6_live_det.c` and `observatory/receiver.py`, copyright Keven Crick, changed here on 31 December 2026 and 1 January 2027. `dashboard` uses his tracker's data and 3D sky dome as it serves them; `iss_glow.py` adds to the served copy of his `sky3d.js`.

Written with the help of Claude.
