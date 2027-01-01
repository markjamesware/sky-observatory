"""Old rocket stages in the sky, and the next launch. Public data only: CelesTrak's brightest objects and the Launch Library. Nothing is sent but the request itself."""
import json, math, os, threading, time, urllib.request
from pathlib import Path

try:
    import sgp4_passes as P          # the tracker's own orbit maths (Keven Crick), copied beside this file
except ImportError:
    P = None

STORE = Path(os.environ.get("CACHE_DIRECTORY", "/tmp"))
FEEDS = {"visual.tle": ("https://celestrak.org/NORAD/elements/gp.php?GROUP=visual&FORMAT=tle", 6 * 3600, "\n1 "),
         "launches.json": ("https://ll.thespacedevs.com/2.3.0/launches/upcoming/?mode=list&limit=10", 3600, '"results"')}
_seen = {"at": 0.0, "up": []}


def _keep_fresh():
    while True:
        for name, (url, age, mark) in FEEDS.items():
            f = STORE / name
            if f.exists() and time.time() - f.stat().st_mtime < age:
                continue
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "sky-dashboard"}), timeout=20) as r:
                    body = r.read(2_000_000).decode("utf-8")
                if mark in body:
                    f.write_text(body, encoding="utf-8")
            except Exception:
                pass                 # keep the old copy and try again later
        time.sleep(1800)


def start():
    threading.Thread(target=_keep_fresh, daemon=True).start()


def above(lat, lon):
    """old rocket stages above the horizon, shaped like the tracker's own sky entries"""
    now = time.time()
    if P is None or now - _seen["at"] < 10:
        return _seen["up"]
    out = []
    try:
        lines = (STORE / "visual.tle").read_text(encoding="utf-8").splitlines()
        P.set_site(lat, lon)
        for name, a, b in zip(lines[0::3], lines[1::3], lines[2::3]):
            name = name.strip()
            if not name.endswith("R/B"):
                continue
            try:
                sat = P.Sat(name, a, b)
                r, v = sat.rv(now)
                el, az, km, _ = P.look_rv(r, v, now)
                if el < 5:
                    continue
                trk = []
                for dt in range(-900, 2701, 180):
                    e2, a2, _, _ = P.look_rv(*sat.rv(now + dt), now + dt)
                    trk.append([dt, round(a2, 1), round(e2, 1)])
                out.append(dict(name=f"{name} {sat.norad}", short=name[:-4] + " stage", nav=None, g="rb", el=round(el, 1), az=round(az, 1), km=round(km),
                                alt=round(math.dist(r, (0, 0, 0)) - 6371), v=round(math.dist(v, (0, 0, 0)), 2), dop=0, trk=trk, age_h=round((now - sat.epoch) / 3600, 1), heard=None))
            except Exception:
                continue
    except OSError:
        pass
    _seen.update(at=now, up=sorted(out, key=lambda c: -c["el"]))
    return _seen["up"]


def launches():
    try:
        rows = json.loads((STORE / "launches.json").read_text(encoding="utf-8"))["results"]
        return [{"name": r["name"], "net": r["net"], "status": (r.get("status") or {}).get("abbrev"), "precision": (r.get("net_precision") or {}).get("abbrev")} for r in rows]
    except (OSError, ValueError, KeyError):
        return []


SWAPS = [
    ("if (kind === 'd2c') {", "if (kind === 'rb') { add(BUS, rod(.15, 1.25, 20), 0, 0, 0, 0, 0, PI / 2); add(DARK, rod(.155, .1, 20), .28, 0, 0, 0, 0, PI / 2); add(FOIL, rod(.155, .07, 20), -.4, 0, 0, 0, 0, PI / 2); add(DARK, rod(.06, .24, 16, .14), -.74, 0, 0, 0, 0, -PI / 2); add(FOIL, ball(.14), .62, 0, 0); } else if (kind === 'd2c') {"),
    ("const kindOf = c => ", "const kindOf = c => c.g === 'rb' ? 'rb' : "),
    ("hue = c => TIER", "hue = c => c.g === 'rb' ? '#FF8A5C' : TIER"),
]


def paint(code):
    """teach the copy of sky3d.js sent to this screen what a rocket stage looks like"""
    if all(old in code for old, _ in SWAPS):
        for old, new in SWAPS:
            code = code.replace(old, new, 1)
    return code
