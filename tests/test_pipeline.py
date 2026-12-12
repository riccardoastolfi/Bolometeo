import sys, unittest, gzip, json

sys.path.insert(0, "scripts")
from verify import scores, load


class Pipeline(unittest.TestCase):
    def test_errors(self):
        r = scores([-2, 0, 2])
        self.assertEqual(r["bias"], 0)
        self.assertAlmostEqual(r["rmse"], 1.633)
        self.assertAlmostEqual(r["mae"], 1.333)

    def test_cartography(self):
        with gzip.open("public/city/-1_0.gz") as f:
            buildings, *_ = json.load(f)
        with gzip.open("public/city/-1_-1.gz") as f:
            buildings += json.load(f)[0]
        self.assertTrue(any(90 < h < 100 for h, rings in buildings))

    def test_ensemble(self):
        for lo, hi, p, n in load("ens")["data"].values():
            self.assertTrue(lo <= hi and 0 <= p <= 100 and n >= 20)

    def test_scans(self):
        frames = load("radar")["data"]["frames"]
        self.assertTrue(1 <= len(frames) <= 7)
        self.assertEqual(sorted(set(f["time"] for f in frames)), [f["time"] for f in frames])
        for frame in frames:
            self.assertEqual(len(frame["grid"]),121)
            self.assertTrue(all(len(line)==121 for line in frame["grid"]))

    def test_motion(self):
        try:
            from radar import shift
            import numpy as np
        except ModuleNotFoundError:
            self.skipTest("Installare i pacchetti radar per il test di traslazione")
        # Reticolo sintetico confinato al test. Nessun dato di prova è pubblicato.
        a = np.zeros((121,121))
        self.assertIsNone(shift(a,a,5))
        a[25:39,37:55]=25
        self.assertEqual(shift(a,np.roll(a,(1,2),axis=(0,1)),5),(0.4,0.2))
