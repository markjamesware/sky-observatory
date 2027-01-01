"""python -m unittest test_addons   (in this folder)"""
import datetime
import json
import os
import tempfile
import unittest

import obs_ha
import obs_keep
import obs_tune as t

WARM = dict(state="receiving", cal_source="cached-4g", cal_age_s=3283, die_temp_c=59.7)
CLOCK = dict(ppm=2.5, die_temp_c=54.7)


class Band(unittest.TestCase):
    def s(self, focus, paused=False):
        return dict(sat_mhz=1807.6, focus=focus, paused=paused)

    def test_most_of_the_hour_is_for_satellites(self):
        self.assertEqual(t.next_band(self.s("auto"), 10), "1807.6")
        self.assertEqual(t.next_band(self.s("1807.6"), 59), "1807.6")

    def test_ten_minutes_for_the_rest(self):
        self.assertEqual(t.next_band(self.s("1807.6"), 0), "auto")
        self.assertIsNone(t.next_band(self.s("auto"), 9))

    def test_the_users_choice_stays(self):
        self.assertIsNone(t.next_band(self.s("2400-2484"), 30))
        self.assertIsNone(t.next_band(self.s("2400-2484"), 5))
        self.assertIsNone(t.next_band(self.s("auto", paused=True), 30))


class Measure(unittest.TestCase):
    def why(self, health=None, clock=CLOCK, pi=3600, up=2600, since=float("inf")):
        return t.why_measure({**WARM, **(health or {})}, clock, pi, up, since)

    def test_measured_cold(self):
        self.assertIn("cold start", self.why())

    def test_temperature_moved(self):
        self.assertIn("now 59.7", self.why(pi=90000))
        self.assertIn("now 50.0", self.why(dict(die_temp_c=50.0), pi=90000))
        self.assertIsNone(self.why(dict(die_temp_c=57.0), pi=90000))

    def test_not_again_after_a_warm_measurement(self):
        self.assertIsNone(self.why(dict(cal_age_s=60, cal_source="4g-tower"), dict(ppm=0.2, die_temp_c=59.5)))

    def test_when_not_to(self):
        self.assertIsNone(self.why(up=600))                             # not warm yet
        self.assertIsNone(self.why(since=600))                          # only just done
        self.assertIsNone(self.why(clock=None))                         # none measured: the tracker tries by itself
        self.assertIsNone(self.why(dict(cal_source="manual")))
        self.assertIsNone(self.why(dict(state="calibrating")))
        self.assertIsNone(self.why(dict(state="no board")))

    def test_value_from_an_earlier_start_of_the_pi(self):
        self.assertIsNone(self.why(dict(cal_age_s=9000, die_temp_c=55.0), pi=3600))


class Light(unittest.TestCase):
    def test_listening(self):
        now = 1798674000.0
        ts = lambda ago: datetime.datetime.fromtimestamp(now - ago, datetime.timezone.utc).isoformat().replace("+00:00", "Z")
        ok = lambda state, ago: obs_ha.listening_in(dict(health=dict(state=state, ts_utc=ts(ago))), now)
        self.assertTrue(ok("receiving", 20))
        self.assertTrue(ok("calibrating", 20))
        self.assertFalse(ok("receiving", 400))                          # stuck
        self.assertFalse(ok("no board", 5))
        self.assertFalse(ok("cooling", 5))
        self.assertFalse(obs_ha.listening_in(None, now))                # tracker not running
        self.assertFalse(obs_ha.listening_in(dict(health=None), now))

    def test_heard(self):
        sky = lambda h, e=100: dict(epoch=e, up=[dict(heard=None), dict(heard=h)])
        self.assertTrue(obs_ha.heard_in(sky(dict(tier="decoded")), 110))
        self.assertFalse(obs_ha.heard_in(sky(None), 110))
        self.assertFalse(obs_ha.heard_in(sky(dict(tier="decoded")), 500))


class Keep(unittest.TestCase):
    def line(self, t, sib=True, **k):
        return json.dumps(dict(type="sat_detection", ts_utc=t, pci=211, dwell=1, sib1=dict(enb_id=9, plmns=["234-10"]) if sib else None, **k)) + "\n"

    def test_through_a_log_change_and_twice(self):
        with tempfile.TemporaryDirectory() as d, tempfile.TemporaryDirectory() as f:
            put = lambda n, *l: open(os.path.join(d, n), "w").writelines(l)
            got = lambda n: open(os.path.join(f, n), newline="").read()
            put("live.jsonl", self.line("T1", sib=False), '{"type":"band"}\n')
            obs_keep.main(d, f)
            self.assertEqual(got("finds.jsonl"), "")
            self.assertEqual(got("finds.csv").count("\r\n"), 1)
            a, b = self.line("T2", match=dict(name="STARLINK-9", tier="doppler_consistent", el=61.0)), self.line("T3")
            put("live.jsonl.1", a)
            put("live.jsonl", b, a[:60])                                  # the last line cut off by a power failure
            obs_keep.main(d, f)
            obs_keep.main(d, f)
            self.assertEqual(got("finds.jsonl"), a + b)
            self.assertIn("T2,STARLINK-9,\"satellite, moving as one\",61.0", got("finds.csv"))
            put("live.jsonl.1")
            put("live.jsonl", self.line("T4"))                            # the tracker has dropped the old ones
            obs_keep.main(d, f)
            self.assertEqual(got("finds.jsonl"), a + b + self.line("T4"))


if __name__ == "__main__":
    unittest.main()
