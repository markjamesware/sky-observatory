#!/usr/bin/env python3
"""Ware Technical: keeps every decoded cell on the satellite frequency for good.

The tracker's own log drops its oldest part after some weeks. This copies each decoded one, unchanged, to
finds.jsonl, and writes finds.csv to read or open in Excel. Run every hour by obs-keep.timer; running it twice adds nothing.
usage: obs_keep.py TRACKER_DATA_FOLDER FINDS_FOLDER
"""
import csv
import io
import json
import os
import sys

SURE = {"doppler_consistent": "satellite, moving as one", "pass_time_consistent": "number and time fit a satellite",
        "decoded_cell_only": "decoded, no satellite matched"}
HEAD = ["time_utc", "satellite", "verdict", "degrees_up", "mhz", "cell", "number", "networks", "doppler_hz",
        "drift_hz_s", "signal"]


def key(r):
    return r.get("ts_utc"), r.get("pci"), r.get("dwell")


def decoded(lines):
    """the records worth keeping, as (record, line). A line cut short by a power failure is skipped"""
    for l in lines:
        if '"sat_detection"' not in l:
            continue
        try:
            r = json.loads(l)
        except ValueError:
            continue
        if isinstance(r, dict) and r.get("type") == "sat_detection" and r.get("sib1"):
            yield r, l.strip()


def merge(old, new):
    """old lines stay as they are, in place; new ones not among them follow in order of time"""
    seen = {key(r) for r, _ in decoded(old)}
    add = []
    for r, l in decoded(new):
        if key(r) not in seen:
            seen.add(key(r))
            add.append((r["ts_utc"], l))
    return [l.strip() for l in old if l.strip()] + [l for _, l in sorted(add)], len(add)


def table(lines):
    out = io.StringIO()
    w = csv.writer(out, lineterminator="\r\n")
    w.writerow(HEAD)
    for r, _ in decoded(lines):
        m, s = r.get("match") or {}, r["sib1"]
        w.writerow([r["ts_utc"], m.get("name") or "", SURE.get(m.get("tier"), "decoded, not matched"), m.get("el"),
                    r.get("fc_mhz"), r.get("pci"), s.get("enb_id"), " ".join(s.get("plmns") or []),
                    r.get("doppler_hz"), r.get("drift_hz_s"), r.get("mib_sigma")])
    return out.getvalue()


def read(path):
    try:
        with open(path, encoding="utf-8", errors="replace") as f:
            return f.readlines()
    except FileNotFoundError:
        return []


def write(path, text):
    """whole or not at all, also when the power fails"""
    with open(path + ".tmp", "w", encoding="utf-8", newline="") as f:
        f.write(text)
        f.flush()
        os.fsync(f.fileno())
    os.replace(path + ".tmp", path)


def main(data, finds):
    kept, table_file = os.path.join(finds, "finds.jsonl"), os.path.join(finds, "finds.csv")
    log = os.path.join(data, "live.jsonl")
    lines, n = merge(read(kept), read(log + ".1") + read(log))
    if n or not os.path.exists(kept):
        write(kept, "".join(l + "\n" for l in lines))
    if n or not os.path.exists(table_file):
        write(table_file, table(lines))
    print("%d new, %d kept" % (n, len(lines)))


if __name__ == "__main__":
    main(*sys.argv[1:3])
