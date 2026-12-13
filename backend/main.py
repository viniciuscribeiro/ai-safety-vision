import asyncio
import json
import os
import secrets
import sqlite3
import tempfile
import time
from pathlib import Path
from contextlib import contextmanager
from fastapi import FastAPI, Depends, Header, HTTPException, UploadFile, File, Query
from fastapi.responses import Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, model_validator
from .detector import synthetic, real_predict, evaluate
from .http_guard import HttpGuard

DB = os.getenv("DATABASE_PATH", "data/vision.db")
app = FastAPI(title="AI Safety Vision", version="0.1.0")
app.add_middleware(HttpGuard, max_body_bytes=21 * 1024 * 1024)


@contextmanager
def db():
    Path(DB).parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(DB)
    try:
        con.row_factory = sqlite3.Row
        con.execute(
            "CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY, created REAL NOT NULL, payload TEXT NOT NULL)"
        )
        con.execute("PRAGMA user_version=1")
        yield con
        con.commit()
    except Exception:
        con.rollback()
        raise
    finally:
        con.close()


def auth(x_api_key: str = Header(default="")):
    key = os.getenv("API_KEY", "")
    if key and not secrets.compare_digest(key, x_api_key):
        raise HTTPException(401, "Invalid API key")


def save(result):
    result["alerts"] = [
        b["label"] for b in result["boxes"] if b["label"] in {"no_helmet", "no_vest"}
    ]
    with db() as con:
        cursor = con.execute(
            "INSERT INTO events(created,payload) VALUES (?,?)",
            (time.time(), json.dumps(result)),
        )
        result["id"] = cursor.lastrowid
    return result


class Demo(BaseModel):
    threshold: float = Field(default=0.5, ge=0.01, le=1)
    scene: int = Field(default=1, ge=0, le=1000)


class Box(BaseModel):
    label: str = Field(min_length=1, max_length=50)
    confidence: float = Field(default=1, ge=0, le=1)
    box: list[float] = Field(min_length=4, max_length=4)

    @model_validator(mode="after")
    def valid(self):
        import math

        if (
            not all(math.isfinite(v) and v >= 0 for v in self.box)
            or self.box[2] <= self.box[0]
            or self.box[3] <= self.box[1]
        ):
            raise ValueError("Invalid box")
        return self


class Evaluation(BaseModel):
    predictions: list[Box] = Field(max_length=1000)
    truth: list[Box] = Field(max_length=1000)


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "real_model_configured": bool(os.getenv("YOLO_WEIGHTS")),
        "warning": "Demonstration only. Not certified for critical safety. No TCC metrics reused.",
    }


@app.post("/api/demo", dependencies=[Depends(auth)])
def demo(body: Demo):
    return save(synthetic(body.threshold, body.scene))


@app.get("/api/events", dependencies=[Depends(auth)])
def events():
    with db() as con:
        return [
            json.loads(r["payload"]) | {"id": r["id"], "created": r["created"]}
            for r in con.execute("SELECT * FROM events ORDER BY id DESC LIMIT 200")
        ]


@app.get("/api/stream", dependencies=[Depends(auth)])
def stream(threshold: float = Query(0.5, ge=0.01, le=1)):
    async def generator():
        for i in range(20):
            yield "data: " + json.dumps(save(synthetic(threshold, i))) + "\n\n"
            await asyncio.sleep(0.5)

    return StreamingResponse(
        generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache"},
    )


@app.post("/api/infer", dependencies=[Depends(auth)])
async def infer(
    file: UploadFile = File(...),
    threshold: float = Query(0.5, ge=0.01, le=1),
    imgsz: int = Query(640, ge=320, le=1280),
):
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in {".jpg", ".jpeg", ".png", ".mp4", ".avi", ".webm"}:
        raise HTTPException(415, "Supported: JPG, PNG, MP4, AVI, WEBM")
    content = await file.read(20 * 1024 * 1024 + 1)
    if len(content) > 20 * 1024 * 1024:
        raise HTTPException(413, "Maximum upload 20 MB")
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / ("input" + suffix)
        path.write_bytes(content)
        try:
            results = await asyncio.to_thread(real_predict, path, threshold, imgsz)
        except ValueError as exc:
            raise HTTPException(409, str(exc))
        except Exception:
            raise HTTPException(
                422, "Unable to decode input or run model; inspect local server logs"
            )
        return {"frames": [save(r) for r in results], "limit": 300}


@app.post("/api/evaluate", dependencies=[Depends(auth)])
def evaluation(body: Evaluation):
    return evaluate(
        [b.model_dump() for b in body.predictions], [b.model_dump() for b in body.truth]
    )


@app.get("/api/export", dependencies=[Depends(auth)])
def export():
    return Response(
        json.dumps(events(), indent=2),
        media_type="application/json",
        headers={"Content-Disposition": 'attachment; filename="vision-events.json"'},
    )


dist = Path(__file__).resolve().parents[1] / "frontend" / "dist"
if dist.exists():
    app.mount("/", StaticFiles(directory=dist, html=True), name="frontend")
