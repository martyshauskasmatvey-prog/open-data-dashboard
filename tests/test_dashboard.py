import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient

from app.analytics import detect_anomalies, moving_average, summarize, to_csv
from app.data_client import _fallback_weather
from app.main import app


class TestOpenDataDashboard(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_analytics_helpers(self):
        stats = summarize([10, 20, 30])
        self.assertEqual(stats["min"], 10.0)
        self.assertEqual(stats["max"], 30.0)
        self.assertEqual(stats["mean"], 20.0)
        self.assertEqual(moving_average([1, 2, 3, 4], window=2), [1.0, 1.5, 2.5, 3.5])

        anomalies = detect_anomalies(
            ["d1", "d2", "d3", "d4", "d5"],
            [10, 10, 10, 10, 50],
            z_threshold=1.8,
        )
        self.assertEqual(len(anomalies), 1)
        self.assertEqual(anomalies[0]["label"], "d5")
        self.assertEqual(anomalies[0]["kind"], "high")

        csv_out = to_csv(["2026-01-01"], {"temp": [5.5]})
        self.assertIn("date,temp", csv_out)
        self.assertIn("2026-01-01,5.5", csv_out)

    def test_api_weather_and_export(self):
        fake = _fallback_weather("moscow", 14)
        with mock.patch("app.main.fetch_weather", return_value=fake):
            r = self.client.get("/api/weather?city=moscow&days=14")
            self.assertEqual(r.status_code, 200)
            body = r.json()
            self.assertEqual(body["city"], "moscow")
            self.assertEqual(len(body["dates"]), 14)
            self.assertEqual(len(body["temp_max_ma"]), 14)
            self.assertIn("temp_max", body["stats"])

            csv_resp = self.client.get("/api/weather/export.csv?city=moscow&days=14")
            self.assertEqual(csv_resp.status_code, 200)
            self.assertIn("text/csv", csv_resp.headers["content-type"])
            self.assertIn("temp_max_c", csv_resp.text)

    def test_cities_and_health(self):
        self.assertEqual(self.client.get("/api/health").status_code, 200)
        cities = self.client.get("/api/cities").json()
        self.assertTrue(any(c["id"] == "moscow" for c in cities))
        self.assertEqual(self.client.get("/api/weather?city=atlantis").status_code, 404)


if __name__ == "__main__":
    unittest.main()
