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
