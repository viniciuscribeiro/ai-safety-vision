# Sentinel · AI Safety Vision

![Banner](docs/portfolio-banner.svg)

Independent AI-assisted engineering portfolio project. A local PPE computer-vision workbench with a real API, persistent event history, bounding-box interface, SSE demonstration and optional YOLO adapter. **Not certified for safety-critical use.**

## Honest execution modes

The default **synthetic fixture** uses original SVG artwork and predefined boxes. It tests filtering, streaming, persistence and UI behavior. It is not machine learning inference, model accuracy evidence or a reproduction of historical thesis results.

The optional **local YOLO adapter** accepts trusted, licensed PPE weights configured with `YOLO_WEIGHTS`. Images and videos are processed locally through Ultralytics; no weights are included or automatically downloaded. It has not been validated against PPE weights in this delivery. Generic COCO weights do not detect PPE.

## Run

Python 3.12, Node 22.12+:

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.lock.txt
cd frontend
npm ci
npm run build
cd ..
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8106
```

Windows: use `py -3.12` to create the environment and `.venv\Scripts\python.exe` thereafter. Visit http://127.0.0.1:8106; OpenAPI at `/docs`. Docker Compose binds only to localhost and persists SQLite. Container execution was not tested because Docker was unavailable.

## Implemented

Responsive light/dark UI; confidence filtering; explicit synthetic scene; stoppable 20-event/10-second SSE stream; real-adapter image/video uploads (20 MB, 300 frames); persistent event history; alerts only for explicit `no_helmet`/`no_vest` predictions; JSON export; annotation evaluation with class-aware one-to-one IoU matching and precision/recall/F1. This is not mAP evaluation. Video overlays are shown on a selected frame separately from the video player, not automatically synchronized.

Install compatible PyTorch and Ultralytics only in a separate trusted inference environment, following [PyTorch](https://pytorch.org/get-started/locally/) and [Ultralytics](https://docs.ultralytics.com/quickstart/) documentation. Supply licensed local PPE weights with exact English class names including `helmet`, `vest`, `no_helmet` or `no_vest`. `.pt` files may execute deserialization code; do not load untrusted weights. Set `YOLO_DEVICE=cpu` or `0` only after CUDA compatibility is proven. The available RTX 5070 12 GB was identified, but PyTorch/CUDA inference on it was not validated. No FPS claim is made.

`API_KEY` enables X-API-Key authorization; empty key is local unauthenticated mode. `DATABASE_PATH` isolates persistence; `ALLOWED_HOSTS` is the reverse-proxy host allowlist. Export variables explicitly; Python does not automatically load `.env.example`.

Run `python -m pytest -q` and `python benchmark.py`. [Validation evidence](docs/validation.md) distinguishes fixture pipeline timings from unmeasured model performance. [Architecture](docs/architecture.md) describes boundaries. No private images, identifiable people, paid services, public backend, face recognition, worker identification, camera capture, training or historical thesis metrics are included.

AGPL-3.0-only. Read [NOTICE.md](NOTICE.md) and the full license before redistribution or network deployment.


## Demonstração visual / Visual demonstration

![Recorded local API results, rendered offline](docs/site/demo.gif)

Visualização offline de chamadas reais à API local, não captura de tela nem backend público. / Offline rendering of recorded local API calls, not a frontend screenshot or hosted backend. See [coordinator review](docs/coordinator-review.md).
