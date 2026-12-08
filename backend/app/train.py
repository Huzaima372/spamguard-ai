"""Train the SpamGuard model exactly like ml/01_Email_Spam_Classification.ipynb.

    python -m app.train            # run from the backend/ folder

Steps (same as the notebook):
  1. Load mail_data.csv  (columns: Category, Message)
  2. Fill nulls with '', strip + lowercase messages
  3. Encode labels: ham -> 0, spam -> 1
  4. 80/20 train/test split, random_state=42
  5. TfidfVectorizer(min_df=1, stop_words='english', lowercase=True)
  6. LogisticRegression(max_iter=1000)

Outputs (in backend/models/):
  spam_model.pkl, vectorizer.pkl, metrics.json

Dataset lookup order:
  1. backend/data/mail_data.csv          (put your own copy here — recommended)
  2. the public UCI "SMS Spam Collection" (the same 5,572 messages, CC BY 4.0)
  3. a GitHub mirror of the same dataset
"""
from __future__ import annotations

import csv
import io
import json
import pickle
import sys
import time
import urllib.request
import zipfile
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = BASE_DIR / "data"
MODEL_DIR = BASE_DIR / "models"
LOCAL_CSV = DATA_DIR / "mail_data.csv"

UCI_ZIP = "https://archive.ics.uci.edu/static/public/228/sms+spam+collection.zip"
GITHUB_TSV = "https://raw.githubusercontent.com/justmarkham/pycon-2016-tutorial/master/data/sms.tsv"


def _download(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": "SpamGuard-AI/1.0"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        return resp.read()


def _parse_tsv(text: str) -> list[tuple[str, str]]:
    rows = []
    for line in text.splitlines():
        if "\t" not in line:
            continue
        label, msg = line.split("\t", 1)
        label = label.strip().lower()
        if label in ("ham", "spam"):
            rows.append((label, msg))
    return rows


def _read_local_csv(path: Path) -> list[tuple[str, str]]:
    rows = []
    with open(path, newline="", encoding="utf-8", errors="replace") as fh:
        reader = csv.DictReader(fh)
        cols = {c.lower(): c for c in (reader.fieldnames or [])}
        cat = cols.get("category") or cols.get("label") or cols.get("v1")
        msg = cols.get("message") or cols.get("text") or cols.get("v2")
        if not cat or not msg:
            raise ValueError(f"{path.name} needs 'Category' and 'Message' columns, found {reader.fieldnames}")
        for r in reader:
            label = (r.get(cat) or "").strip().lower()
            if label in ("ham", "spam"):
                rows.append((label, r.get(msg) or ""))
    return rows


def load_dataset() -> tuple[list[tuple[str, str]], str]:
    if LOCAL_CSV.exists():
        return _read_local_csv(LOCAL_CSV), str(LOCAL_CSV.relative_to(BASE_DIR))

    errors = []
    try:
        raw = _download(UCI_ZIP)
        with zipfile.ZipFile(io.BytesIO(raw)) as zf:
            text = zf.read("SMSSpamCollection").decode("utf-8", errors="replace")
        rows = _parse_tsv(text)
        if rows:
            return rows, "UCI SMS Spam Collection"
    except Exception as exc:  # pragma: no cover - network dependent
        errors.append(f"UCI: {exc}")
    try:
        rows = _parse_tsv(_download(GITHUB_TSV).decode("utf-8", errors="replace"))
        if rows:
            return rows, "SMS Spam Collection (GitHub mirror)"
    except Exception as exc:  # pragma: no cover - network dependent
        errors.append(f"GitHub: {exc}")
    raise RuntimeError(
        "Could not load the dataset. Put mail_data.csv in backend/data/ "
        "(columns Category, Message). Details: " + "; ".join(errors)
    )


def train(verbose: bool = True) -> dict:
    from sklearn import __version__ as sklearn_version
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.linear_model import LogisticRegression
    from sklearn.metrics import accuracy_score, classification_report
    from sklearn.model_selection import train_test_split

    t0 = time.time()
    rows, source = load_dataset()

    messages = [(m or "").strip().lower() for _, m in rows]
    labels = [1 if c == "spam" else 0 for c, _ in rows]  # same as LabelEncoder: ham=0, spam=1

    x_train, x_test, y_train, y_test = train_test_split(messages, labels, test_size=0.2, random_state=42)

    vectorizer = TfidfVectorizer(min_df=1, stop_words="english", lowercase=True)
    x_train_f = vectorizer.fit_transform(x_train)
    x_test_f = vectorizer.transform(x_test)

    model = LogisticRegression(max_iter=1000)
    model.fit(x_train_f, y_train)

    train_acc = accuracy_score(y_train, model.predict(x_train_f))
    test_pred = model.predict(x_test_f)
    test_acc = accuracy_score(y_test, test_pred)
    report = classification_report(y_test, test_pred, target_names=["ham", "spam"], output_dict=True)

    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    with open(MODEL_DIR / "spam_model.pkl", "wb") as fh:
        pickle.dump(model, fh)
    with open(MODEL_DIR / "vectorizer.pkl", "wb") as fh:
        pickle.dump(vectorizer, fh)

    metrics = {
        "dataset": source,
        "samples": len(rows),
        "spam_samples": int(sum(labels)),
        "ham_samples": int(len(labels) - sum(labels)),
        "train_accuracy": round(train_acc, 4),
        "test_accuracy": round(test_acc, 4),
        "spam_precision": round(report["spam"]["precision"], 4),
        "spam_recall": round(report["spam"]["recall"], 4),
        "spam_f1": round(report["spam"]["f1-score"], 4),
        "vocabulary_size": len(vectorizer.vocabulary_),
        "sklearn_version": sklearn_version,
        "trained_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "training_seconds": round(time.time() - t0, 2),
    }
    (MODEL_DIR / "metrics.json").write_text(json.dumps(metrics, indent=2))
    if verbose:
        print(json.dumps(metrics, indent=2))
    return metrics


if __name__ == "__main__":
    try:
        train()
    except Exception as exc:
        print(f"[train] FAILED: {exc}", file=sys.stderr)
        # Do not fail the deploy: the API retries training on startup
        # and reports the problem at /health.
        sys.exit(0 if "--no-fail" in sys.argv else 1)
