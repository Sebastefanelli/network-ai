import unittest

import numpy as np

from ml.train import attributes, windows, metrics, validate_groups, threshold


class TrainingTests(unittest.TestCase):
    def test_peak(self):
        loads = np.arange(40) * .02 + .4
        history, y = windows(loads, np.zeros(40))
        self.assertEqual(y.tolist()[:2], [False, True])
        self.assertEqual(len(y), 11)
        self.assertAlmostEqual(attributes(history)[0, 0], .78)
        self.assertAlmostEqual(attributes(history)[0, 4], .02)
        self.assertAlmostEqual(attributes(history)[0, 5], .1)

    def test_no_future_in_features(self):
        loads = np.zeros(30)
        past, negative = windows(loads, np.zeros(30))
        loads = loads.copy()
        loads[-1] = 1
        changed, positive = windows(loads, np.zeros(30))
        np.testing.assert_array_equal(attributes(past), attributes(changed))
        self.assertFalse(negative[0])
        self.assertTrue(positive[0])
        self.assertEqual(len(windows(loads, np.arange(30) // 25)[0]), 0)
        loads[12] = np.nan
        self.assertEqual(len(windows(loads, np.zeros(30))[0]), 0)

    def test_metrics(self):
        y = np.array([0, 0, 1, 1])
        scores = np.array([.1, .4, .7, .9])
        self.assertEqual(threshold(y, scores), .7)
        result = metrics(y, scores >= .3)
        self.assertEqual(result["matrix"], [[1, 1], [0, 2]])
        self.assertEqual(result["falseAlarmsPer100"], 50)
        self.assertAlmostEqual(result["f1"], .8)

    def test_overlap(self):
        for field in ("family", "seed"):
            a = dict(family=1, seed=1, split="train", variant=0)
            b = dict(family=2, seed=2, split="test", variant=0)
            b[field] = 1
            with self.assertRaises(ValueError):
                validate_groups([a, b])

    def test_calibration_metrics(self):
        from ml.train import calibration
        y = np.array([False, False, True, True])
        result = calibration(y, np.array([0., .1, .9, 1.]))
        self.assertAlmostEqual(result["brier"], .005)
        self.assertAlmostEqual(result["ece"], .05)

    def test_lead_counts_first_crossing_once(self):
        from ml.train import leads
        loads = np.array([.7] * 30 + [1.] * 15)
        # Emisiones desde t=19, primera alerta en t=22 y cruce en t=30.
        alarms = np.arange(16) >= 3
        self.assertEqual(leads(loads, np.zeros(45), alarms), [8])
        self.assertEqual(leads(loads, np.zeros(45), ~alarms & alarms), [0])
        self.assertEqual(leads(loads, np.arange(45) // 27, alarms), [])

    def test_recent_signal(self):
        ramp = np.linspace(.4, .78, 20)
        steady = np.full(20, .78)
        x = attributes(np.vstack((ramp, steady)))
        self.assertGreater(x[0, 14], x[1, 14])
        self.assertAlmostEqual(x[0, 14], .98)
        self.assertEqual(x[1, 15], 0)
