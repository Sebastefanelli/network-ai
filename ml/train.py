"""Entrenamiento local. Solo el modelo y el informe agregado llegan al sitio."""
import json
from pathlib import Path

import numpy as np
from numpy.lib.stride_tricks import sliding_window_view
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import confusion_matrix, precision_recall_curve
from sklearn.preprocessing import StandardScaler
from threadpoolctl import threadpool_limits

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
PUBLIC = ROOT.parent / "public" / "ml"
WINDOW, HORIZON = 20, 10
NAMES = ["current", "mean", "max", "std", "slope", "delta5"]


def validate_groups(runs):
    owners = {}
    for run in runs:
        for field in ("family", "seed"):
            key = (field, run[field])
            if owners.setdefault(key, run["split"]) != run["split"]:
                raise ValueError(f"Solapamiento entre particiones: {key}")


def windows(loads, segments):
    length = WINDOW + HORIZON
    if len(loads) < length:
        return np.empty((0, WINDOW)), np.empty(0, dtype=bool)
    blocks = sliding_window_view(loads, length)
    groups = sliding_window_view(segments, length)
    valid = np.isfinite(blocks).all(axis=1) & (groups == groups[:, :1]).all(axis=1)
    blocks = blocks[valid]
    return blocks[:, :WINDOW], (blocks[:, WINDOW:] >= 1).any(axis=1)


def attributes(history):
    offsets = np.arange(WINDOW) - (WINDOW - 1) / 2
    slope = history @ offsets / (offsets @ offsets)
    return np.column_stack((
        history[:, -1], history.mean(axis=1), history.max(axis=1),
        history.std(axis=1), slope, history[:, -1] - history[:, -6],
    ))


def partition(split, manifest):
    runs = [json.loads(line) for line in (DATA / f"{split}.jsonl").read_text().splitlines()]
    expected = [r for r in manifest if r["split"] == split]
    if not expected or [{k: r[k] for k in expected[0]} for r in runs] != expected:
        raise ValueError(f"Partición inconsistente: {split}")
    batches = []
    for run in runs:
        for stream in run["series"]:
            batches.append(windows(np.array(stream["loads"], float), np.array(stream["segments"])))
    history, y = (np.concatenate(parts) for parts in zip(*batches))
    if len(np.unique(y)) != 2:
        raise ValueError(f"Falta una clase en {split}")
    return history, attributes(history), y


def threshold(y, probabilities):
    precision, recall, levels = precision_recall_curve(y, probabilities)
    f1 = 2 * precision * recall / np.maximum(precision + recall, 1e-15)
    return float(levels[f1[:-1].argmax()])


def metrics(y, alerts):
    matrix = confusion_matrix(y, alerts, labels=[0, 1])
    tn, fp, fn, tp = map(int, matrix.ravel())
    return dict(
        count=len(y), prevalence=float(y.mean()),
        precision=tp / max(1, tp + fp), recall=tp / max(1, tp + fn),
        f1=2 * tp / max(1, 2 * tp + fp + fn), matrix=matrix.tolist(),
        falseAlarmsPer100=100 * fp / (tn + fp) if tn + fp else None,
    )


def write(path, value):
    path.write_text(json.dumps(value, indent=2, allow_nan=False) + "\n")


def train():
    manifest = json.loads((DATA / "partitions.json").read_text())
    validate_groups(manifest)
    _, train_x, train_y = partition("train", manifest)
    _, val_x, val_y = partition("validation", manifest)
    scaler = StandardScaler().fit(train_x)
    estimator = LogisticRegression(max_iter=2000, tol=1e-10, random_state=42)
    estimator.fit(scaler.transform(train_x), train_y)

    def predict(x):
        return estimator.predict_proba(scaler.transform(x))[:, 1]

    val_scores = predict(val_x)
    cutoff = threshold(val_y, val_scores)
    # El conjunto final se abre una vez fijados los parámetros y el umbral.
    history, x, y = partition("test", manifest)
    scores = predict(x)
    reference = x[:, 0] >= .8
    alerts = scores >= cutoff
    early = x[:, 0] < 1
    full = dict(reference=metrics(y, reference), logistic=metrics(y, alerts))
    preferred = "logistic" if full["logistic"]["f1"] > full["reference"]["f1"] else "reference"
    report = dict(
        synthetic=True, threshold=cutoff, preferred=preferred,
        splits={r: dict(count=len(v), positives=int(v.sum())) for r, v in
                (("train", train_y), ("validation", val_y), ("test", y))},
        validationF1=metrics(val_y, val_scores >= cutoff)["f1"],
        test=full,
        unsaturated=dict(reference=metrics(y[early], reference[early]),
                         logistic=metrics(y[early], alerts[early])),
    )
    model = dict(
        version=1, names=NAMES, window=WINDOW, horizon=HORIZON,
        means=scaler.mean_.tolist(), scales=scaler.scale_.tolist(),
        coefficients=estimator.coef_[0].tolist(), intercept=float(estimator.intercept_[0]),
        threshold=cutoff, preferred=preferred,
    )
    # Ejemplos que recorren todo el rango de probabilidades.
    indices = np.argsort(scores)[np.linspace(0, len(y) - 1, 40, dtype=int)]
    cases = [dict(loads=history[i].tolist(), features=x[i].tolist(),
                  probability=float(scores[i]), alert=bool(alerts[i])) for i in indices]
    PUBLIC.mkdir(parents=True, exist_ok=True)
    write(PUBLIC / "model.json", model)
    write(PUBLIC / "metrics.json", report)
    write(ROOT / "parity.json", cases)
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    with threadpool_limits(limits=1):
        train()
