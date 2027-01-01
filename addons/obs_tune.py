#!/usr/bin/env python3
"""Ware Technical: gets more satellite listening out of the ESP32 Space Observatory without touching its code.

1. Listens on the satellite frequency for 50 minutes of every hour. The tracker goes round all bands in the first 10.
   It uses the same order as the page's "Listen first to" menu. Another band chosen there, or Pause, is left alone.
2. Measures the board's crystal again once the board is warm. The tracker measures it minutes after a cold start and may
   then keep that value for 6 hours, although the board warms up and the value moves by several kHz.
   There is no order for this, so clock.json is put aside and the tracker restarted.
"""
import json
import os
import subprocess
import time
import urllib.request

TRACKER = "http://127.0.0.1:8080"
CLOCK = "/home/obs/space-observatory/data/clock.json"
SERVICE = "space-observatory"
ROUND_MINUTES = 10          # of every hour, for all the other bands
WARM_UP = 30 * 60           # seconds the tracker must have run before a new measurement is worth it
COLD = 20 * 60              # measured within this time of the Pi's start: the board was still cold
DEGREES = 4.0               # or the chip is this much warmer or colder than at the measurement
APART = 2 * 3600            # never measure more often than this


def next_band(state, minute):
    """what to order now, or None to leave things as they are"""
    if state.get("paused"):
        return None
    sat, focus = "%.10g" % state["sat_mhz"], state.get("focus")
    if minute < ROUND_MINUTES:
        return "auto" if focus == sat else None
    return sat if focus in ("auto", sat) else None      # repeated, because an order lapses after 10 minutes


def why_measure(health, clock, pi_up, tracker_up, since_last):
    """the reason to measure the crystal again, or None"""
    age, temp = health.get("cal_age_s"), health.get("die_temp_c")
    if health.get("state") not in ("receiving", "idle") or health.get("cal_source") not in ("4g-tower", "cached-4g"):
        return None
    if tracker_up < WARM_UP or since_last < APART or age is None or not clock:
        return None
    if 0 <= pi_up - age < COLD:
        return "measured %d minutes after a cold start" % ((pi_up - age) // 60)
    was = clock.get("die_temp_c")
    if was is not None and temp is not None and abs(temp - was) >= DEGREES:
        return "measured at %.1f C, now %.1f C" % (was, temp)
    return None


def get_state():
    with urllib.request.urlopen(TRACKER + "/api/state", timeout=8) as r:
        return json.load(r)


def order(band):
    q = urllib.request.Request(TRACKER + "/api/rx/focus", json.dumps({"band": band}).encode(),
                               {"Content-Type": "application/json"})
    with urllib.request.urlopen(q, timeout=8):
        pass


def tracker_up():
    t = subprocess.run(["systemctl", "show", "-p", "ActiveEnterTimestampMonotonic", "--value", SERVICE],
                       capture_output=True, text=True, timeout=20).stdout.strip()
    return time.monotonic() - int(t) / 1e6 if t.isdigit() and int(t) else 0.0


def read_clock():
    try:
        with open(CLOCK) as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def measure_again():
    subprocess.run(["systemctl", "stop", SERVICE], check=True, timeout=120)
    try:
        os.replace(CLOCK, CLOCK + ".before")
    finally:
        subprocess.run(["systemctl", "start", SERVICE], check=True, timeout=180)


def main():
    last, said = float("-inf"), None
    while True:
        try:
            state, now = get_state(), time.monotonic()
            clock = read_clock()
            why = why_measure(state.get("health") or {}, clock, now, tracker_up(), now - last) \
                if not state.get("paused") else None
            if why:
                last = now
                print("crystal: %s ppm %s. Measuring again." % (clock.get("ppm"), why), flush=True)
                measure_again()
            else:
                band = next_band(state, time.localtime().tm_min)
                if band:
                    order(band)
                    if band != said:
                        print("listening order:", band, flush=True)
                        said = band
        except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as e:
            print("not now:", type(e).__name__, e, flush=True)
        time.sleep(60)


if __name__ == "__main__":
    main()
