import unittest
from unittest.mock import patch
from api import live


class LiveTest(unittest.TestCase):
    def setUp(self):
        live.cache.clear()
        live.retry_after.clear()

    @patch.object(live, "acquire")
    def test_share_and_retain(self, acquire):
        sample = {"data": [1], "updated": "2026-01-01T10:00:00Z"}
        acquire.return_value = sample
        self.assertEqual(live.snapshot("arpa"), (sample, 900))
        self.assertEqual(live.snapshot("arpa")[0], sample)
        acquire.assert_called_once()
        live.cache["arpa"] = (sample, 0)
        acquire.side_effect = TimeoutError
        with self.assertLogs(level="WARNING"):
            self.assertEqual(live.snapshot("arpa"), (sample, 60))
        self.assertEqual(live.snapshot("arpa")[0], sample)
        self.assertEqual(acquire.call_count, 2)
