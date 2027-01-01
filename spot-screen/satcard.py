#!/usr/bin/env python3
"""Draws the satellite card and sky for a round 480x480 screen and serves them to an Echo Spot.

It answers the two requests TECHO5 makes of a go2rtc server (/api/streams and /api/frame.jpeg), so the
Spot lists "Satellites" and "Sky" as cameras with no Home Assistant and no go2rtc in between.
It only reads the observatory on this machine, and only hands out pictures.
"""
import argparse, io, ipaddress, json, math, os, time, urllib.parse, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from PIL import Image, ImageDraw, ImageFont

S = 2                                   # draw twice as big, then shrink: smooth edges
COL = {"decoded": (74, 222, 128), "carrier": (251, 191, 36), None: (124, 138, 165)}
WORD = {"decoded": "HEARD", "carrier": "BAND HEARD", None: "PREDICTED"}
WHITE, GREY, AMBER = (255, 255, 255), (139, 149, 168), (251, 191, 36)
SIDES = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"]
FONTS = {False: ["/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "C:/Windows/Fonts/segoeui.ttf"],
         True: ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "C:/Windows/Fonts/segoeuib.ttf"]}
SOURCE = "http://127.0.0.1:8080"
CACHE = {}


def font(px, bold=False):
    for path in FONTS[bold]:
        if os.path.exists(path):
            return ImageFont.truetype(path, px * S)
    raise SystemExit("no font found: install fonts-dejavu-core")


def text(d, s, y, px, col, bold=False, x=240, room=420):
    f = font(px, bold)
    while px > 12 and d.textlength(s, font=f) > room * S:      # long names shrink to fit the circle
        px -= 2
        f = font(px, bold)
    d.text((x * S, y * S), s, font=f, fill=col, anchor="mm")


def get(path):
    """The observatory's answer, kept for two seconds; None when it is not answering."""
    t, v = CACHE.get(path, (0, None))
    if time.time() - t > 2:
        try:
            with urllib.request.urlopen(SOURCE + path, timeout=4) as r:
                v = json.load(r)
        except (OSError, ValueError):
            v = None
        CACHE[path] = (time.time(), v)
    return v


def tier(sat):
    return (sat.get("heard") or {}).get("tier")


def satellites():
    """(what is up, demo?, what to say instead)"""
    sky, state = get("/api/sky"), get("/api/state")
    demo = bool(state) and state.get("mode") == "demo"
    if sky is None:
        return [], demo, "Tracker not running"
    if time.time() - sky.get("epoch", 0) > 120:
        return [], demo, "Not updating"
    if not sky.get("craft"):
        return [], demo, "Waiting for orbits"
    order = {"decoded": 0, "carrier": 1, None: 2}
    board = (((state or {}).get("health")) or {}).get("state")
    up = sorted(sky.get("up", []), key=lambda s: (order.get(tier(s), 2), -s["el"]))
    if board in ("no board", "stopped"):       # a fault shows even while older "heard" marks remain
        return up, demo, {"no board": "Board not connected", "stopped": "Tracker stopped"}[board]
    if not any(tier(s) for s in up):            # never call the skies clear when nothing is listening
        note = {"receiving": None, "idle": None, "calibrating": "Calibrating", "no board": "Board not connected",
                "paused": "Listening paused", "cooling": "Board cooling down",
                "stopped": "Tracker stopped"}.get(board, "Starting up")
        return up, demo, note
    return up, demo, None


def dish(d, x, y, col):
    """A drawing of a flat-panel satellite; it is an illustration, not a photograph."""
    def box(a, b, c, e, fill):
        d.rectangle([(x + a) * S, (y + b) * S, (x + c) * S, (y + e) * S], fill=fill)
    for left in (-96, 34):
        box(left, -18, left + 62, 18, (29, 58, 122))
        for i in range(1, 4):
            box(left + i * 15.5, -18, left + i * 15.5 + 1, 18, (49, 64, 95))
    box(-34, -3, 34, 3, (154, 164, 184))
    box(-20, -24, 20, 24, (216, 221, 232))
    d.pieslice([(x - 9) * S, (y + 21) * S, (x + 9) * S, (y + 39) * S], 180, 360, fill=col)


def card(d, up, demo, note, now):
    show = [s for s in up if tier(s)]                          # only ones actually heard
    if note or not show:
        dish(d, 240, 150, GREY)
        text(d, note or "Skies clear", 260, 40, WHITE, True)
        if not note:
            phones = sum(s["g"] == "d2c" for s in up)          # the only ones this setup is there to hear
            text(d, "Nothing heard  \u00b7  %d Starlink passing over" % phones, 310, 22, GREY)
        return
    s = show[int(now // 8) % len(show)]                        # a new one every 8 seconds
    col = COL[tier(s)]
    d.ellipse([8 * S, 8 * S, 472 * S, 472 * S], outline=col, width=10 * S)
    dish(d, 240, 100, col)
    text(d, s["name"], 166, 30, WHITE, True, room=330)
    text(d, {"d2c": "Starlink Direct to Cell", "sxm": "High fixed satellite"}.get(s["g"], "Satellite"), 198, 19, GREY)
    km = format(int(s["km"]), ",")
    text(d, km, 262, 84 if s["km"] > 9999 else 104, WHITE, True)
    text(d, "km away", 322, 24, GREY)
    text(d, "%d\u00b0 up, %s" % (round(s["el"]), SIDES[round(s["az"] / 45) % 8]), 362, 28, (229, 233, 242), True)
    d.rounded_rectangle([140 * S, 390 * S, 340 * S, 432 * S], radius=21 * S, fill=col)
    text(d, WORD[tier(s)], 411, 21, (8, 17, 12), True)


def dome(d, up, demo, note, now):
    r, cy, line = 165, 215, (31, 42, 64)
    for e in (0, 30, 60):
        q = (90 - e) / 90 * r
        d.ellipse([(240 - q) * S, (cy - q) * S, (240 + q) * S, (cy + q) * S], outline=line, width=2 * S)
    d.line([(240 - r) * S, cy * S, (240 + r) * S, cy * S], fill=line, width=2 * S)
    d.line([240 * S, (cy - r) * S, 240 * S, (cy + r) * S], fill=line, width=2 * S)
    for letter, x, y in (("N", 240, 30), ("E", 425, cy), ("S", 240, 400), ("W", 55, cy)):
        text(d, letter, y, 22, (91, 106, 138), True, x=x)
    for s in reversed(up):                                     # heard ones drawn last, on top
        q = (90 - max(s["el"], 0)) / 90 * r
        a = math.radians(s["az"])
        x, y, dot = 240 + q * math.sin(a), cy - q * math.cos(a), 10 if tier(s) == "decoded" else 7
        d.ellipse([(x - dot) * S, (y - dot) * S, (x + dot) * S, (y + dot) * S], fill=COL[tier(s)])
    text(d, note or "%d up  \u00b7  %d heard" % (len(up), sum(tier(s) == "decoded" for s in up)), 437, 22, WHITE, True, room=240)


def picture(view, now=None):
    now = time.time() if now is None else now
    up, demo, note = satellites()
    im = Image.new("RGB", (480 * S, 480 * S), (0, 0, 0))
    d = ImageDraw.Draw(im)
    {"Satellites": card, "Sky": dome}[view](d, up, demo, note, now)
    if demo:
        text(d, "DEMO", 46 if view == "Satellites" else 70, 22, AMBER, True)
    out = io.BytesIO()
    im.resize((480, 480), Image.LANCZOS).save(out, "JPEG", quality=92)
    return out.getvalue()


# Each picture is loaded out of sight, then painted over the last one on a canvas: swapping an <img> source would
# fetch it again and blink. A tap asks for full screen.
PAGE = b"""<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Satellites</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;background:#000;-webkit-tap-highlight-color:transparent}canvas{width:100%;height:100%;object-fit:contain}</style></head>
<body><canvas id="s" width="480" height="480"></canvas>
<script>
var c = document.getElementById("s").getContext("2d");
function draw() {
  var n = new Image();
  n.onload = function () { c.drawImage(n, 0, 0, 480, 480); };
  n.src = "/api/frame.jpeg?src=Satellites&t=" + Date.now();
}
draw();
setInterval(draw, 2000);
document.body.onclick = function () { document.documentElement.requestFullscreen(); };
</script></body></html>
"""


class Handler(BaseHTTPRequestHandler):
    timeout = 20

    def do_GET(self):
        a = ipaddress.ip_address(self.client_address[0])
        if not (a.is_private or a.is_loopback):
            return self.send_error(403)
        u = urllib.parse.urlsplit(self.path)
        if u.path == "/":                   # for a browser on the screen itself, fed over USB
            return self.answer(PAGE, "text/html; charset=utf-8")
        if u.path == "/api/streams":
            return self.answer(json.dumps({"Satellites": {}, "Sky": {}}).encode(), "application/json")
        if u.path == "/api/frame.jpeg":
            view = urllib.parse.parse_qs(u.query).get("src", [""])[0]
            if view in ("Satellites", "Sky"):
                return self.answer(picture(view), "image/jpeg")
        self.send_error(404)

    def answer(self, body, kind):
        self.send_response(200)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--host", default="0.0.0.0", help="address to listen on (default: the home network)")
    p.add_argument("--port", type=int, default=1984)
    p.add_argument("--source", default=SOURCE, help="the observatory (default %(default)s)")
    args = p.parse_args()
    SOURCE = args.source.rstrip("/")
    ThreadingHTTPServer((args.host, args.port), Handler).serve_forever()
