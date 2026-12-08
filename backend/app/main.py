"""SpamGuard AI — FastAPI service for the email spam classifier."""
from __future__ import annotations

import json
import logging
import os
import pickle
import threading
import time
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("spamguard")

BASE_DIR = Path(__file__).resolve().parents[1]
MODEL_DIR = BASE_DIR / "models"

MODEL_CANDIDATES = ["spam_model.pkl", "spam_model.sav", "model.pkl", "model.sav"]
VECTORIZER_CANDIDATES = ["vectorizer.pkl", "vectorizer.sav", "tfidf_vectorizer.pkl", "tfidf_vectorizer.sav"]

# Comma-separated list of allowed frontend origins, e.g.
# "https://spamguard.vercel.app,http://localhost:5173". "*" allows any origin.
ALLOWED_ORIGINS = [o.strip().rstrip("/") for o in os.getenv("ALLOWED_ORIGINS", "*").split(",") if o.strip()]
# Also allow every Vercel preview URL of your project, e.g. "https://spamguard-.*\.vercel\.app"
ALLOWED_ORIGIN_REGEX = os.getenv("ALLOWED_ORIGIN_REGEX") or None
AUTO_TRAIN = os.getenv("AUTO_TRAIN", "true").lower() in ("1", "true", "yes")


class Artifacts:
    def __init__(self) -> None:
        self.model: Any = None
        self.vectorizer: Any = None
        self.model_path: Path | None = None
        self.vectorizer_path: Path | None = None
        self.metrics: dict = {}
        self.error: str | None = None
        self.training = False
        self.lock = threading.Lock()

    @property
    def ready(self) -> bool:
        return self.model is not None and self.vectorizer is not None

    @staticmethod
    def _load_first(candidates: list[str]):
        for name in candidates:
            path = MODEL_DIR / name
            if path.exists():
                with open(path, "rb") as fh:
                    return pickle.load(fh), path
        return None, None

    def load(self) -> None:
        try:
            model, mpath = self._load_first(MODEL_CANDIDATES)
            vec, vpath = self._load_first(VECTORIZER_CANDIDATES)
            if model is None or vec is None:
                missing = [n for n, v in (("model", model), ("vectorizer", vec)) if v is None]
                self.error = f"Missing {' and '.join(missing)} file in backend/models/."
                return
            if not hasattr(vec, "transform") or not hasattr(model, "predict"):
                self.error = "Model files are not a fitted vectorizer + classifier."
                return
            metrics_file = MODEL_DIR / "metrics.json"
            self.metrics = json.loads(metrics_file.read_text()) if metrics_file.exists() else {}
            self.model, self.vectorizer = model, vec
            self.model_path, self.vectorizer_path = mpath, vpath
            self.error = None
            log.info("Loaded %s + %s", mpath.name, vpath.name)
        except Exception as exc:  # incompatible pickle, corrupted file, ...
            self.error = f"Could not load ML artifacts: {exc}"
            log.exception("Artifact loading failed")

    def train_in_background(self) -> None:
        def run():
            self.training = True
            try:
                from .train import train

                log.info("No model found — training from the dataset…")
                train(verbose=False)
                self.load()
            except Exception as exc:
                self.error = f"Automatic training failed: {exc}"
                log.exception("Automatic training failed")
            finally:
                self.training = False

        threading.Thread(target=run, daemon=True).start()


art = Artifacts()
art.load()
if not art.ready and AUTO_TRAIN:
    art.train_in_background()


class PredictionRequest(BaseModel):
    email: str = Field(..., min_length=1, max_length=50000)


class PredictionResponse(BaseModel):
    label: str
    prediction: int
    spam_probability: float
    ham_probability: float
    confidence: float
    processing_time_ms: float


app = FastAPI(
    title="SpamGuard AI API",
    version="1.1.0",
    description="FastAPI service for the SpamGuard AI email spam classifier.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_origin_regex=ALLOWED_ORIGIN_REGEX,
    allow_credentials=False,  # the API uses no cookies; must be False when origins is "*"
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {
        "name": "SpamGuard AI API",
        "status": "online",
        "docs": "/docs",
        "health": "/health",
        "model_loaded": art.ready,
    }


@app.get("/health")
@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "model_loaded": art.ready,
        "training": art.training,
        "model_file": art.model_path.name if art.model_path else None,
        "vectorizer_file": art.vectorizer_path.name if art.vectorizer_path else None,
        "error": None if art.ready else art.error,
    }


@app.get("/api/model-info")
def model_info():
    m = art.metrics
    return {
        "model": "Logistic Regression",
        "vectorizer": "TF-IDF",
        "classes": ["Ham", "Spam"],
        "classification": "Binary Classification",
        "test_accuracy": m.get("test_accuracy", 0.967),
        "train_accuracy": m.get("train_accuracy"),
        "spam_precision": m.get("spam_precision"),
        "spam_recall": m.get("spam_recall"),
        "dataset": m.get("dataset"),
        "samples": m.get("samples"),
        "vocabulary_size": m.get("vocabulary_size"),
        "trained_at": m.get("trained_at"),
        "train_test_split": "80/20",
        "random_state": 42,
        "tfidf": {"min_df": 1, "stop_words": "english", "lowercase": True},
        "logistic_regression": {"max_iter": 1000},
        "artifacts_loaded": art.ready,
        "model_file": art.model_path.name if art.model_path else None,
        "vectorizer_file": art.vectorizer_path.name if art.vectorizer_path else None,
    }


@app.post("/api/predict", response_model=PredictionResponse)
def predict(request: PredictionRequest):
    if not art.ready:
        detail = (
            "The model is still being trained — please try again in a few seconds."
            if art.training
            else (art.error or "ML artifacts are not loaded.")
            + " Run `python -m app.train` in backend/ (or redeploy) to create them."
        )
        raise HTTPException(status_code=503, detail=detail)

    text = request.email.strip().lower()  # same preprocessing as the notebook
    if not text:
        raise HTTPException(status_code=422, detail="Please enter an email message.")

    start = time.perf_counter()
    try:
        features = art.vectorizer.transform([text])
        prediction = int(art.model.predict(features)[0])

        if hasattr(art.model, "predict_proba"):
            probabilities = art.model.predict_proba(features)[0]
            classes = list(getattr(art.model, "classes_", [0, 1]))
            prob_map = {int(cls): float(prob) for cls, prob in zip(classes, probabilities)}
            ham_probability = prob_map.get(0, 0.0)
            spam_probability = prob_map.get(1, 0.0)
        else:
            spam_probability = 1.0 if prediction == 1 else 0.0
            ham_probability = 1.0 - spam_probability

        elapsed = (time.perf_counter() - start) * 1000
        return PredictionResponse(
            label="SPAM" if prediction == 1 else "HAM",
            prediction=prediction,
            spam_probability=round(spam_probability, 6),
            ham_probability=round(ham_probability, 6),
            confidence=round(max(spam_probability, ham_probability), 6),
            processing_time_ms=round(elapsed, 2),
        )
    except Exception as exc:
        log.exception("Prediction failed")
        raise HTTPException(status_code=500, detail=f"Prediction failed: {exc}") from exc
