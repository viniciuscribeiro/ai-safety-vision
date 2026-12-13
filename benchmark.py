"""Measures fixture pipeline only. Never interpreted as YOLO inference throughput."""

import os, tempfile, time, json, statistics, platform

os.environ["DATABASE_PATH"] = tempfile.mktemp(suffix=".db")
from fastapi.testclient import TestClient
from backend.main import app

client = TestClient(app)
timings = []
for i in range(100):
    start = time.perf_counter()
    response = client.post("/api/demo", json={"scene": i})
    response.raise_for_status()
    timings.append((time.perf_counter() - start) * 1000)
print(
    json.dumps(
        {
            "scope": "synthetic fixture + SQLite + TestClient; NOT model inference or network",
            "python": platform.python_version(),
            "samples": 100,
            "median_ms": statistics.median(timings),
            "p95_ms": sorted(timings)[94],
            "events_per_second": 100 / (sum(timings) / 1000),
        },
        indent=2,
    )
)
