import os
import tempfile

from fastapi.testclient import TestClient
from backend.main import app
from backend.detector import evaluate, iou, synthetic

client = TestClient(app)


def test_demo_explicit():
    data = client.post("/api/demo", json={"scene": 1}).json()
    assert "NOT model inference" in data["mode"] and data["alerts"] == ["no_helmet"]
    assert client.get("/api/events").json()[0]["id"] == data["id"]


def test_threshold():
    assert len(synthetic(0.95)["boxes"]) == 2


def test_evaluation_one_to_one():
    box = {"label": "helmet", "confidence": 0.9, "box": [0, 0, 10, 10]}
    result = evaluate([box, box], [box])
    assert result["precision"] == 0.5 and result["recall"] == 1


def test_iou():
    assert iou([0, 0, 10, 10], [5, 0, 15, 10]) == 1 / 3


def test_invalid_box():
    assert (
        client.post(
            "/api/evaluate",
            json={"predictions": [{"label": "x", "box": [5, 5, 1, 1]}], "truth": []},
        ).status_code
        == 422
    )


def test_no_weights():
    assert (
        client.post(
            "/api/infer", files={"file": ("test.png", b"not image", "image/png")}
        ).status_code
        == 409
    )


def test_extension():
    assert (
        client.post("/api/infer", files={"file": ("test.exe", b"MZ")}).status_code
        == 415
    )


def test_auth(monkeypatch):
    monkeypatch.setenv("API_KEY", "local-test")
    assert client.get("/api/events").status_code == 401
    assert (
        client.get("/api/events", headers={"X-API-Key": "local-test"}).status_code
        == 200
    )
