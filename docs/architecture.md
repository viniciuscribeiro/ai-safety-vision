# Architecture / ADR 001

```mermaid
flowchart LR
  UI[React TypeScript / SVG overlay] --> API[FastAPI request guard]
  API --> FIX[Synthetic fixture / explicit mode]
  API --> LOCAL[Optional trusted local YOLO weights]
  LOCAL --> FRAME[Image or bounded video frames]
  FIX --> STORE[(SQLite schema v1 events)]
  FRAME --> STORE
  STORE --> SSE[SSE / history / JSON report]
  SSE --> UI
  GT[Submitted ground truth] --> EVAL[Class-aware one-to-one IoU matching]
  EVAL --> UI
```

`detector.py` isolates fixture generation, optional model loading and evaluation. `main.py` controls temporary upload storage, validation, API-key checks, persistence and streaming. `http_guard.py` bounds raw request size before multipart parsing and adds Host checks, request IDs and logs.

SQLite schema v1 is initialized idempotently; PRAGMA user_version records its version. One process, local loopback, optional shared API key. No multi-user production architecture. Model inference runs in a worker thread and uses a lock to serialize model access. Real videos are bounded to 300 frames, uploads to 20 MB, model weights to a fixed operator-configured local file. User URLs and arbitrary server file paths are not accepted.

SSE fixtures are finite (20 events). A browser abort stops its stream. Alerts are based on explicit model absence classes rather than guessing absence from missing positive detections. Uploaded media are not retained; event records retain boxes, class names and measured timings, not the original image. Retention of event records is operator-managed.
