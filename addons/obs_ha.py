#!/usr/bin/env python3
"""Drives a satellite light in Home Assistant.

OBS_HA_ALIVE_URL  told every 30 s that the tracker is really listening. No word for 90 s: the light goes dark.
OBS_HA_URL        told while a satellite is heard: the light strobes blue.
"Heard" is the same rule as on the Spot's screen, so mobile masts do not set it off. --test sends one "heard".
"""
import datetime
import json
import os
import sys
import time
import urllib.request

URL = os.environ.get("OBS_HA_URL", "")
ALIVE = os.environ.get("OBS_HA_ALIVE_URL", "")
TRACKER = "http://127.0.0.1:8080"


def heard_in(sky, now):
    """True when the tracker's sky, still being updated, holds a satellite marked as heard."""
    return bool(sky) and now - sky.get("epoch", 0) <= 120 and any(
        (s.get("heard") or {}).get("tier") for s in sky.get("up", []))


def listening_in(state, now):
    """True when the receiver works and said so in the last 5 minutes. Measuring its crystal counts as working."""
    h = (state or {}).get("health") or {}
    if h.get("state") not in ("receiving", "idle", "calibrating"):
        return False
    try:
        t = datetime.datetime.fromisoformat(h["ts_utc"]).timestamp()
    except (KeyError, TypeError, ValueError):
        return False
    return abs(now - t) <= 300


def get(path):
    try:
        with urllib.request.urlopen(TRACKER + path, timeout=5) as r:
            return json.load(r)
    except (OSError, ValueError):
        return None


def tell(url, **what):
    req = urllib.request.Request(url, json.dumps(what).encode(), {"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=5) as r:
            return r.status == 200
    except OSError as e:
        print("Home Assistant not reached:", e, flush=True)
        return False


def main():
    if not URL:
        raise SystemExit("OBS_HA_URL is not set")
    if "--test" in sys.argv:
        raise SystemExit(0 if tell(URL, heard=True) else 1)
    was, k = False, 0
    while True:
        if ALIVE and k % 3 == 0 and listening_in(get("/api/state"), time.time()):
            tell(ALIVE, listening=True)
        if heard_in(get("/api/sky"), time.time()):
            tell(URL, heard=True)          # repeated, so Home Assistant keeps the light on
            was = True
        elif was and tell(URL, heard=False):
            was = False
        k += 1
        time.sleep(10)


if __name__ == "__main__":
    main()
