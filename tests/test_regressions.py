"""Review regression cases; inference adapter uses a mock, never real YOLO weights."""

import sqlite3
import sys
from types import SimpleNamespace
import pytest
from backend.main import db, save
from backend import detector


def test_alerts_only_explicit_ppe_absence():
    scene = detector.synthetic(scene=1)
    scene["boxes"].append(
        {"label": "no_phone", "confidence": 0.9, "box": [0, 0, 10, 10]}
    )
    assert save(scene)["alerts"] == ["no_helmet"]


def test_database_connection_closed_and_rollback():
    with db() as connection:
        before = connection.execute("SELECT COUNT(*) FROM events").fetchone()[0]
    with pytest.raises(sqlite3.ProgrammingError):
        connection.execute("SELECT 1")
    with pytest.raises(RuntimeError):
        with db() as failed:
            failed.execute("INSERT INTO events(created,payload) VALUES (0,'{}')")
            raise RuntimeError("rollback")
    with pytest.raises(sqlite3.ProgrammingError):
        failed.execute("SELECT 1")
    with db() as checked:
        assert checked.execute("SELECT COUNT(*) FROM events").fetchone()[0] == before


def test_mock_adapter_preserves_run_configuration(monkeypatch, tmp_path):
    weights = tmp_path / "fixture-not-real-weights.pt"
    weights.write_text("Mock only; no actual model loaded")
    monkeypatch.setenv("YOLO_WEIGHTS", str(weights))
    monkeypatch.setenv("YOLO_DEVICE", "cpu")
    result = SimpleNamespace(
        orig_shape=(480, 640), boxes=[], names={0: "helmet"}, speed={"inference": 1.2}
    )

    class Model:
        names = {0: "helmet"}

        def predict(self, path, **kwargs):
            assert kwargs["conf"] == 0.7 and kwargs["imgsz"] == 960
            return iter([result, result])

    monkeypatch.setitem(
        sys.modules, "ultralytics", SimpleNamespace(YOLO=lambda _: Model())
    )
    monkeypatch.setattr(detector, "_model", None)
    frames = detector.real_predict(tmp_path / "mock.png", 0.7, 960)
    assert all(f["threshold"] == 0.7 and f["imgsz"] == 960 for f in frames)
    assert frames[0]["run_id"] == frames[1]["run_id"]
    assert len(frames[0]["run_id"]) == 32
    assert [f["frame"] for f in frames] == [0, 1]
