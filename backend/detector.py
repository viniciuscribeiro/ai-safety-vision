"""Explicit synthetic scene adapter and opt-in local YOLO PPE adapter."""

import os
import time
from pathlib import Path
from threading import Lock
from uuid import uuid4

_model = None
_lock = Lock()
ALLOWED = {
    "helmet",
    "vest",
    "no_helmet",
    "no_vest",
    "person",
    "gloves",
    "boots",
    "goggles",
}


def synthetic(threshold: float = 0.5, scene: int = 0) -> dict:
    start = time.perf_counter()
    boxes = [
        {"label": "person", "confidence": 0.99, "box": [110, 110, 265, 440]},
        {"label": "helmet", "confidence": 0.94, "box": [150, 110, 225, 165]},
        {"label": "vest", "confidence": 0.91, "box": [135, 195, 245, 325]},
        {"label": "person", "confidence": 0.97, "box": [390, 135, 535, 440]},
        {
            "label": "no_helmet" if scene % 2 else "helmet",
            "confidence": 0.88,
            "box": [425, 135, 495, 190],
        },
        {"label": "vest", "confidence": 0.79, "box": [408, 215, 517, 335]},
    ]
    return {
        "mode": "synthetic fixture — NOT model inference",
        "width": 640,
        "height": 480,
        "boxes": [b for b in boxes if b["confidence"] >= threshold],
        "processing_ms": round((time.perf_counter() - start) * 1000, 4),
        "model": "fixture-v1",
        "device": "cpu",
        "scene": scene,
        "threshold": threshold,
        "run_id": uuid4().hex,
    }


def real_predict(path: Path, threshold: float, imgsz: int = 640) -> list[dict]:
    global _model
    weights = os.getenv("YOLO_WEIGHTS", "")
    if not weights or not Path(weights).is_file():
        raise ValueError(
            "Configure YOLO_WEIGHTS with licensed, trusted local PPE weights; generic COCO weights are not PPE models."
        )
    try:
        from ultralytics import YOLO
    except ImportError:
        raise ValueError(
            "Optional inference dependencies are not installed. See README."
        )
    with _lock:
        if _model is None:
            _model = YOLO(weights)
            names = set(_model.names.values())
            if not names.intersection({"helmet", "vest", "no_helmet", "no_vest"}):
                _model = None
                raise ValueError(
                    "PPE class names required: helmet, vest, no_helmet, no_vest. Supply a compatible trained model."
                )
        result = []
        run_id = uuid4().hex
        start = time.perf_counter()
        for index, pred in enumerate(
            _model.predict(
                str(path),
                conf=threshold,
                imgsz=imgsz,
                device=os.getenv("YOLO_DEVICE", "cpu"),
                stream=True,
                verbose=False,
            )
        ):
            if index >= 300:
                break
            boxes = [
                {
                    "label": pred.names[int(box.cls.item())],
                    "confidence": round(float(box.conf.item()), 4),
                    "box": [round(float(x), 2) for x in box.xyxy[0].tolist()],
                }
                for box in pred.boxes
            ]
            result.append(
                {
                    "mode": "real local YOLO inference",
                    "width": pred.orig_shape[1],
                    "height": pred.orig_shape[0],
                    "boxes": boxes,
                    "processing_ms": round(sum(pred.speed.values()), 3),
                    "model": Path(weights).name,
                    "device": os.getenv("YOLO_DEVICE", "cpu"),
                    "frame": index,
                    "threshold": threshold,
                    "imgsz": imgsz,
                    "run_id": run_id,
                }
            )
        if not result:
            raise ValueError("No decodable frames")
        result[-1]["total_wall_ms"] = round((time.perf_counter() - start) * 1000, 3)
        return result


def iou(a: list, b: list) -> float:
    inter = max(0, min(a[2], b[2]) - max(a[0], b[0])) * max(
        0, min(a[3], b[3]) - max(a[1], b[1])
    )
    union = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
    return inter / union if union > 0 else 0


def evaluate(
    predictions: list[dict], truth: list[dict], threshold: float = 0.5
) -> dict:
    used = set()
    tp = 0
    for pred in sorted(predictions, key=lambda p: p["confidence"], reverse=True):
        options = [
            (iou(pred["box"], gt["box"]), i)
            for i, gt in enumerate(truth)
            if i not in used and gt["label"] == pred["label"]
        ]
        if options and max(options)[0] >= threshold:
            used.add(max(options)[1])
            tp += 1
    fp = len(predictions) - tp
    fn = len(truth) - tp
    precision = tp / (tp + fp) if tp + fp else 0
    recall = tp / (tp + fn) if tp + fn else 0
    return {
        "true_positive": tp,
        "false_positive": fp,
        "false_negative": fn,
        "precision": precision,
        "recall": recall,
        "f1": 2 * precision * recall / (precision + recall)
        if precision + recall
        else 0,
        "iou_threshold": threshold,
        "scope": "submitted annotations only; not mAP or historical TCC metrics",
    }
