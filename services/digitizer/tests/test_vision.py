import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

import vision
from main import app


def synthetic_plan():
    img = np.full((600, 800, 1), 255, np.uint8)[:, :, 0].copy()
    t = 10
    cv2.rectangle(img, (100, 100), (700, 500), 0, t)
    cv2.line(img, (400, 100), (400, 260), 0, t)
    cv2.line(img, (400, 340), (400, 500), 0, t)
    cv2.ellipse(img, (400, 340), (80, 80), 0, 270, 360, 0, 1)
    cv2.line(img, (400, 340), (400, 260), 0, 1)
    return img


def encoded(img):
    return cv2.imencode(".png", img)[1].tobytes()


def test_detects_axis_aligned_walls():
    result = vision.digitize(synthetic_plan())
    horizontal = [w for w in result["walls"] if w["y1"] == w["y2"]]
    vertical = [w for w in result["walls"] if w["x1"] == w["x2"]]
    assert len(horizontal) >= 2 and len(vertical) >= 2
    ys = sorted(round(w["y1"]) for w in horizontal)
    assert abs(ys[0] - 100) <= 4 and abs(ys[-1] - 500) <= 4
    assert all(6 <= w["thickness"] <= 14 for w in result["walls"])


def test_detects_door_gap_between_collinear_walls():
    result = vision.digitize(synthetic_plan())
    doors = [o for o in result["openings"] if o["kind"] == "door"]
    assert doors
    assert any(abs(d["x"] - 400) <= 6 and abs(d["y"] - 300) <= 12 for d in doors)


def test_detects_window_from_thin_parallel_lines():
    img = np.full((600, 800), 255, np.uint8)
    cv2.line(img, (100, 100), (100, 500), 0, 10)
    cv2.line(img, (700, 100), (700, 500), 0, 10)
    cv2.line(img, (100, 500), (700, 500), 0, 10)
    cv2.line(img, (100, 100), (250, 100), 0, 10)
    cv2.line(img, (350, 100), (700, 100), 0, 10)
    for dy in (-3, 3):
        cv2.line(img, (250, 100 + dy), (350, 100 + dy), 0, 1)
    result = vision.digitize(img)
    windows = [o for o in result["openings"] if o["kind"] == "window"]
    assert any(abs(w["x"] - 300) <= 6 for w in windows)


def test_rooms_from_free_space():
    result = vision.digitize(synthetic_plan())
    assert len(result["rooms"]) == 2
    areas = sorted(r["area"] for r in result["rooms"])
    assert all(a > 50000 for a in areas)


def test_calibration_and_metres():
    assert vision.calibrate(0, 0, 100, 0, 5) == pytest.approx(0.05)
    with pytest.raises(ValueError):
        vision.calibrate(1, 1, 1, 1, 5)
    img = synthetic_plan()
    vector = vision.digitize(img)
    out = vision.to_metres(vector, 0.05, 800, 600)
    longest = max(abs(w["x2"] - w["x1"]) + abs(w["y2"] - w["y1"]) for w in out["walls"])
    assert 28 <= longest <= 32


def test_merge_collinear_joins_close_segments():
    merged = vision.merge_collinear([(50.0, 0, 100), (51.0, 104, 200)])
    assert len(merged) == 1 and merged[0][1] == 0 and merged[0][2] == 200


def test_service_digitize_png_and_rejects_garbage():
    client = TestClient(app)
    ok = client.post(
        "/digitize",
        files={"file": ("plan.png", encoded(synthetic_plan()), "image/png")},
        data={"scale_m_per_px": "0.05"},
    )
    assert ok.status_code == 200
    body = ok.json()
    assert body["unit"] == "m" and body["walls"] and body["rooms"]
    bad = client.post("/digitize", files={"file": ("x.png", b"nope", "image/png")})
    assert bad.status_code == 422


def test_service_digitize_pdf():
    import fitz

    doc = fitz.open()
    page = doc.new_page(width=400, height=300)
    page.insert_image(page.rect, stream=encoded(synthetic_plan()))
    client = TestClient(app)
    res = client.post("/digitize", files={"file": ("p.pdf", doc.tobytes(), "application/pdf")})
    assert res.status_code == 200 and res.json()["walls"]
