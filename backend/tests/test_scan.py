"""PLAN.md 1.16 — /scan/detect with the local TFLite detector + /health."""

import io
import sys
import types
import unittest
from unittest import mock

sys.modules.setdefault("inference_sdk", types.SimpleNamespace(InferenceHTTPClient=object))

from fastapi.testclient import TestClient  # noqa: E402
from PIL import Image  # noqa: E402

import detector  # noqa: E402
from main import app  # noqa: E402
from routers.auth import get_current_user  # noqa: E402
from routers.food import FOOD_DB  # noqa: E402


def jpeg(color=(200, 150, 90), size=(640, 480)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, "JPEG")
    return buf.getvalue()


@unittest.skipUnless(detector.MODEL_PATH.is_file(), "model file not present")
class ScanTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.c = TestClient(app)

    def setUp(self):
        app.dependency_overrides[get_current_user] = lambda: "u1"

    def tearDown(self):
        app.dependency_overrides.clear()

    def test_detect_requires_auth(self):
        app.dependency_overrides.clear()
        r = self.c.post("/scan/detect", files={"file": ("a.jpg", jpeg(), "image/jpeg")})
        self.assertIn(r.status_code, (401, 422))

    def test_health_reports_model_version(self):
        body = self.c.get("/health").json()
        self.assertEqual(body["status"], "ok")
        self.assertEqual(body["model_version"], detector.model_version())
        self.assertEqual(len(body["model_version"]), 12)

    def test_detect_runs_local_model(self):
        r = self.c.post("/scan/detect", files={"file": ("a.jpg", jpeg(), "image/jpeg")})
        self.assertEqual(r.status_code, 200)
        body = r.json()
        self.assertEqual(body["provider"], "local")
        self.assertEqual(body["model_version"], detector.model_version())
        self.assertIsInstance(body["items"], list)

    def test_items_carry_normalised_boxes(self):
        pred = {"class": "Nasi Lemak", "confidence": 0.9, "x": 0.5, "y": 0.5, "width": 0.4, "height": 0.2}
        with mock.patch("routers.scan._local_predictions", return_value=[pred]):
            r = self.c.post("/scan/detect", files={"file": ("a.jpg", jpeg(), "image/jpeg")})
        bbox = r.json()["items"][0]["bbox"]
        for key, want in {"x": 0.3, "y": 0.4, "w": 0.4, "h": 0.2}.items():
            self.assertAlmostEqual(bbox[key], want)

    def test_portion_uses_the_usual_box_size_of_the_dish(self):
        food = next(f for f in FOOD_DB if f["class_label"] == "Nasi Lemak")
        for share, scale in ((food["ref_area"], 1.0), (food["ref_area"] * 0.75, 0.75), (0.01, 0.5), (1.0, min(2.0, 1 / food["ref_area"]))):
            pred = {"class": "Nasi Lemak", "confidence": 0.9, "x": 0.5, "y": 0.5, "width": 1.0, "height": share}
            with mock.patch("routers.scan._local_predictions", return_value=[pred]):
                r = self.c.post("/scan/detect", files={"file": ("a.jpg", jpeg(), "image/jpeg")})
            self.assertAlmostEqual(r.json()["items"][0]["portion_g"], food["portion_g"] * scale, delta=0.1)

    def test_every_dish_has_a_usual_box_size(self):
        for f in FOOD_DB:
            self.assertTrue(0.05 <= f["ref_area"] <= 1, f["name"])

    def test_rejects_non_image(self):
        r = self.c.post("/scan/detect", files={"file": ("a.txt", b"hi", "text/plain")})
        self.assertEqual(r.status_code, 400)

    def test_corrupt_image_is_400(self):
        r = self.c.post("/scan/detect", files={"file": ("a.jpg", b"notajpeg", "image/jpeg")})
        self.assertEqual(r.status_code, 400)


class DecodeTests(unittest.TestCase):
    def test_letterbox_reversal_and_threshold(self):
        # raw export, 2 anchors in an 800 input; image 1600x800 → scale 0.5, pad_y 200
        n = len(detector.CLASS_NAMES)
        out = detector.np.zeros((1, 4 + n, 2), dtype="float32")
        out[0, :4, 0] = [400, 400, 200, 100]  # center box
        out[0, 4 + detector.CLASS_NAMES.index("Nasi Lemak"), 0] = 0.9
        out[0, 4 + 3, 1] = 0.1  # below threshold
        dets = detector._decode(out, 800, 1600, 800, 0.5, 0, 200, 0.25)
        self.assertEqual(len(dets), 1)
        d = dets[0]
        self.assertEqual(d.class_name, "Nasi Lemak")
        self.assertEqual((d.x, d.y, d.width, d.height), (600.0, 300.0, 400.0, 200.0))


if __name__ == "__main__":
    unittest.main()
