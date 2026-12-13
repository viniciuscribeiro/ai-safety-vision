# Validation evidence — 2026-12-12

Windows, Python 3.12.10, Node 26.13.1. Initial automated suite: **12 passed**, no failures; one Starlette/httpx deprecation warning. Tests verify explicit synthetic labeling and alert creation, confidence filtering, persistence, one-to-one evaluation matching, IoU, invalid boxes, missing-model refusal, extension refusal and API-key checks; shared request-guard checks are included. Later mission-level QA reports supersede this initial count if tests are added.

React/TypeScript production build passed. npm audit reported 0 vulnerabilities. Dependency baseline was updated before final locking. No model weights or inference dependencies were downloaded.

[benchmark.json](benchmark.json): 100 sequential synthetic fixture requests with SQLite persistence and TestClient, median **10.51 ms**, p95 **11.74 ms**, **89.91 events/s**. This does **not** measure YOLO FPS, GPU throughput, video decoder performance or network capacity. Reproduce with `python benchmark.py`.

Real YOLO inference, PPE dataset evaluation, CUDA compatibility, image/video media decoding with actual weights and Docker execution remain unvalidated. No TCC precision/recall/F1/mAP metric is copied. GPU presence is not evidence of model compatibility. No paid costs incurred. Browser visual evidence is produced separately by mission-level QA and is not implied by a frontend build.


Independent review regressions: SQLite connections explicitly close and roll back on exceptions; only no_helmet/no_vest create absence alerts; a mocked YOLO adapter verifies threshold, imgsz, frame and shared run_id persistence. This mock is not real model-inference evidence.
