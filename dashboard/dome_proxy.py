# file: dome_proxy.py
import argparse
import csv
import iss_glow
import rockets
import os
import shutil
import subprocess
import io
import threading
import json
import http.client
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

parser = argparse.ArgumentParser()
parser.add_argument("--host", default="127.0.0.1")
parser.add_argument("--port", type=int, default=8096)
parser.add_argument("--upstream", default="http://127.0.0.1:8080")
args = parser.parse_args()
up = urlsplit(args.upstream)
html = Path(__file__).with_name("dome.html").read_bytes()
gate = threading.BoundedSemaphore(8)
place = {}
SINCE = ""  # show every satellite the tracker has really heard
logo_file = Path(__file__).with_name("logo.png")  # optional: put your own logo here
logo = logo_file.read_bytes() if logo_file.exists() else b""
satjs = Path(__file__).with_name("sat.js").read_bytes()
kindsjs = Path(__file__).with_name("satkinds.js").read_bytes()
allowed = {
    "/sky3d.js", "/three.min.js", "/styles.css",
    "/api/sky", "/api/stations", "/api/site", "/api/heard", "/api/health",
}

def pi_health():
    def text(p):
        try:
            return Path(p).read_text()
        except OSError:
            return ""
    try:
        flags = int(subprocess.run(["vcgencmd", "get_throttled"], capture_output=True, text=True, timeout=3).stdout.split("=")[1], 16)
    except Exception:
        flags = None
    mem = dict(line.split(":", 1) for line in text("/proc/meminfo").splitlines())
    disk = shutil.disk_usage("/")
    return {"temp_c": round(int(text("/sys/class/thermal/thermal_zone0/temp") or 0) / 1000, 1), "load": os.getloadavg()[0] if hasattr(os, "getloadavg") else None,
            "cores": os.cpu_count(), "throttled": flags, "uptime_s": float((text("/proc/uptime") or "0").split()[0]),
            "mem_free_mb": int(mem.get("MemAvailable", "0 kB").split()[0]) // 1024, "disk_free_gb": disk.free // 10**9}


class Handler(BaseHTTPRequestHandler):
    timeout = 5

    def log_message(self, *args):
        pass

    def reply(self, status, body=b"", mime="text/plain"):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = self.path.partition("?")[0]
        if path == "/":
            return self.reply(200, html, "text/html; charset=utf-8")
        if path == "/satkinds.js":
            return self.reply(200, kindsjs, "text/javascript; charset=utf-8")
        if path == "/sat.js":
            return self.reply(200, satjs, "text/javascript; charset=utf-8")
        if path == "/logo.png":
            return self.reply(200, logo, "image/png")
        if path == "/api/launches":
            return self.reply(200, json.dumps(rockets.launches()).encode(), "application/json")
        if path not in allowed:
            return self.reply(404)
        target = {"/api/site": "/api/state", "/api/heard": "/api/export/passes.csv", "/api/health": "/api/state"}.get(path, path)
        cls = http.client.HTTPSConnection if up.scheme == "https" else http.client.HTTPConnection
        conn = cls(up.hostname, up.port, timeout=5)
        held = False
        try:
            gate.acquire()
            held = True
            conn.request("GET", up.path.rstrip("/") + target, headers={
                "Host": up.netloc,
                "Sec-Fetch-Site": "same-origin",
            })
            resp = conn.getresponse()
            if resp.status != 200:
                return self.reply(502)
            body = resp.read(4_000_001)
            if len(body) > 4_000_000:
                return self.reply(502)
            mime = resp.getheader("Content-Type", "application/octet-stream")
            if path == "/sky3d.js":
                body = rockets.paint(iss_glow.add(body.decode("utf-8"))).encode()
            if path == "/api/sky":
                try:
                    if not place:
                        conn2 = cls(up.hostname, up.port, timeout=5)
                        conn2.request("GET", up.path.rstrip("/") + "/api/state", headers={"Host": up.netloc, "Sec-Fetch-Site": "same-origin"})
                        here = json.loads(conn2.getresponse().read())["site"]
                        conn2.close()
                        place.update(lat=float(here["lat"]), lon=float(here["lon"]))
                    sky = json.loads(body)
                    sky["up"] += rockets.above(place["lat"], place["lon"])
                    body = json.dumps(sky).encode()
                except Exception:
                    pass              # the tracker's own sky is shown whatever happens to the extras
            if path == "/api/site":
                site = json.loads(body)["site"]
                body = json.dumps({k: float(site[k]) for k in ("lat", "lon")}).encode()
                mime = "application/json"
            if path == "/api/health":
                st = json.loads(body)
                rx = st.get("health") or {}
                body = json.dumps({"pi": pi_health(), "rx": {k: rx.get(k) for k in ("state", "ts_utc", "looks_per_s", "die_temp_c", "clock_ppm", "cal_tower_mib")},
                                   "bands": [{k: v.get(k) for k in ("band", "floor_db", "external_excess_db", "ts_utc")} for v in (st.get("bands") or {}).values()]}).encode()
                mime = "application/json"
            if path == "/api/heard":
                rows = csv.DictReader(io.StringIO(body.decode("utf-8")))
                heard = sorted(((r["last_heard_utc"], r["satellite"]) for r in rows if r["last_heard_utc"] >= SINCE), reverse=True)[:2000]
                body = json.dumps([{"name": n, "at": t} for t, n in heard]).encode()
                mime = "application/json"
            self.reply(200, body, mime)
        except Exception:
            self.reply(502)
        finally:
            conn.close()
            if held:
                gate.release()

class Server(ThreadingHTTPServer):
    def handle_error(self, request, client_address):
        pass

if __name__ == "__main__":
    rockets.start()
    Server((args.host, args.port), Handler).serve_forever()
