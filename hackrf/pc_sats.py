#!/usr/bin/env python3
"""Records Meteor-M passes with a HackRF on this PC. RECEIVE ONLY (hackrf_transfer -r, amp and antenna power off).
usage: pc_sats.py OUTDIR UNIXTIME[:MINUTES] ...   |   pc_sats.py --test
Raw IQ: 2 Msps signed 8-bit, tuned 137.7 MHz (signal at +200 kHz, clear of the centre spike)."""
import sys, os, time, subprocess, numpy as np
TOOL = os.environ.get("HACKRF_TRANSFER", "hackrf_transfer"); RATE, TUNE, SIG = 2_000_000, 137_700_000, 137_900_000

def bump(path, block=8192, every=10):
    """dB of the 137.9 MHz channel over its neighbours, once per `every` seconds of the file"""
    f = np.fft.fftfreq(block, 1 / RATE) + TUNE - SIG; mid = abs(f) < 60e3; side = (abs(f) > 150e3) & (abs(f) < 300e3) & (abs(f + SIG - TUNE) > 20e3); out = []
    with open(path, "rb") as h:
        k = 0
        while True:
            h.seek(k * every * RATE * 2); d = np.frombuffer(h.read(block * 2 * 100), np.int8)
            if len(d) < block * 2 * 100: return out
            z = d[0::2].astype(np.float32) + 1j * d[1::2].astype(np.float32)
            p = (abs(np.fft.fft(z.reshape(-1, block) * np.hanning(block), axis=1)) ** 2).mean(0)
            out.append(round(float(10 * np.log10(np.median(p[mid]) / np.median(p[side]))), 1)); k += 1

def test():
    n = RATE // 2; t = np.arange(n) / RATE; r = np.random.default_rng(1); p = "bump_test.iq"
    for amp in (0, 20):
        spec = np.fft.fft(r.standard_normal(n) + 1j * r.standard_normal(n)); spec[abs(np.fft.fftfreq(n, 1 / RATE)) > 40e3] = 0
        s = np.fft.ifft(spec); s = s / s.std() * amp * np.exp(2j * np.pi * (SIG - TUNE) * t); z = s + 8 * (r.standard_normal(n) + 1j * r.standard_normal(n))
        iq = np.empty(2 * n, np.int8); iq[0::2] = np.clip(z.real, -127, 127); iq[1::2] = np.clip(z.imag, -127, 127); iq.tofile(p); print("amp", amp, "->", bump(p, every=1))
    os.remove(p)

def main():
    if sys.argv[1] == "--test": return test()
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for arg in sys.argv[2:]:
        start, _, mins = arg.partition(":"); start = int(start); mins = min(int(mins or 12), 20)
        if time.time() > start + 60: continue
        while time.time() < start: time.sleep(min(30, start - time.time() + 0.1))
        iq = os.path.join(out, time.strftime("meteor_%d%m_%H%MZ.iq", time.gmtime(start)))
        r = subprocess.run([TOOL, "-r", iq, "-f", str(TUNE), "-s", str(RATE), "-a", "0", "-p", "0", "-l", "32", "-g", "30", "-n", str(RATE * mins * 60)], capture_output=True, text=True, timeout=mins * 60 + 90)
        if r.returncode or not os.path.exists(iq) or os.path.getsize(iq) < RATE * 20: print(time.ctime(start), "NOT RECORDED:", (r.stderr or r.stdout).strip().splitlines()[-1:], flush=True); continue
        b = bump(iq); print(time.ctime(start), os.path.basename(iq), "best bump dB", max(b), "every 10 s:", b, flush=True)

if __name__ == "__main__": main()
