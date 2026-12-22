"""Entrenamiento local. Solo el modelo y el informe agregado llegan al sitio."""
import json
from pathlib import Path

import numpy as np
from numpy.lib.stride_tricks import sliding_window_view
from scipy.special import expit
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import confusion_matrix, precision_recall_curve
from sklearn.ensemble import HistGradientBoostingClassifier
from threadpoolctl import threadpool_limits

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
PUBLIC = ROOT.parent / "public" / "ml"
WINDOW, HORIZON = 20, 10
NAMES = ["current", "mean", "max", "std", "slope", "delta5", "recent", "growth",
         "acceleration", "variation", "near", "projection", "linearCrossing", "steadyBelow",
         "trendForecast", "steps", "recentChange", "peakGap", "noise", "curvature", "rampSeconds"]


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
    older, previous, recent = [history[:, i:i+5].mean(axis=1) for i in (5, 10, 15)]
    growth = recent - previous
    variation = np.abs(np.diff(history[:, -10:], axis=1)).mean(axis=1)
    projected = recent + np.clip(np.maximum(growth, (recent - older) / 2), 0, .15) * 2.4
    # En una rampa uniforme, la pendiente permite extrapolar diez segundos.
    delta = np.diff(history, axis=1)
    linear = (np.ptp(delta, axis=1) < .002) & (slope > .001)
    crossing = linear & (history[:, -1] + HORIZON * slope >= 1 - 1e-10)
    # Recta de los últimos diez puntos, proyectada al fin del horizonte.
    last = history[:, -10:]
    centered = np.arange(10) - 4.5
    trend = last @ centered / (centered @ centered)
    estimate = last.mean(axis=1) + (HORIZON + 4.5) * trend
    return np.column_stack((
        history[:, -1], history.mean(axis=1), history.max(axis=1),
        history.std(axis=1), slope, history[:, -1] - history[:, -6],
        recent, growth, np.clip(growth - (previous - older), -.1, .1), variation,
        np.clip(recent - .75, 0, .35), np.clip(projected - .8, 0, .35), crossing, (np.ptp(history, axis=1) < 1e-8) & (history[:, -1] < 1),
        estimate, (np.abs(delta) > 1e-8).sum(axis=1), last[:, -1] - last[:, -2],
        last.max(axis=1) - recent, delta[:, -9:].std(axis=1), trend - slope,
        np.where(linear, np.clip(np.ceil((1-history[:, -1]) / np.maximum(slope, .001) - 1e-8), 0, 21), 21),
    ))


def partition(split, manifest, include=lambda family: True):
    runs = [json.loads(line) for line in (DATA / f"{split}.jsonl").read_text().splitlines()]
    expected = [r for r in manifest if r["split"] == split]
    if not expected or [{k: r[k] for k in expected[0]} for r in runs] != expected:
        raise ValueError(f"Partición inconsistente: {split}")
    batches = []
    for run in runs:
        if not include(run["family"]):
            continue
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


def calibration(y, scores):
    # Error de calibración esperado, diez intervalos de igual amplitud.
    bins = np.minimum((10 * scores).astype(int), 9)
    errors = np.bincount(bins, weights=scores - y, minlength=10)
    return dict(brier=float(np.mean((scores - y) ** 2)),
                ece=float(np.abs(errors).sum() / len(y)))


def fit(manifest):
    validate_groups(manifest)
    _, train_x, train_y = partition("train", manifest)
    families = sorted({r["family"] for r in manifest if r["split"] == "validation"})
    calibration_groups = set(families[::2])
    _, cal_x, cal_y = partition("validation", manifest, calibration_groups.__contains__)
    _, val_x, val_y = partition("validation", manifest, lambda f: f not in calibration_groups)
    # Limitar la repetición de sentidos sin tráfico, manteniendo todos los activos.
    keep = (train_x[:, 2] > 0) | (np.arange(len(train_y)) % 20 == 0)
    estimator = HistGradientBoostingClassifier(
        max_iter=360, max_leaf_nodes=15, learning_rate=.09, min_samples_leaf=90,
        l2_regularization=2, early_stopping=False, random_state=42)
    estimator.fit(np.round(train_x[keep], 8), train_y[keep])
    cal_stages = estimator.staged_decision_function(np.round(cal_x, 8))
    val_stages = estimator.staged_decision_function(np.round(val_x, 8))
    early = val_x[:, 0] < 1
    active = early & (val_x[:, 0] > 0)
    candidates = []
    for size, (cal, val) in enumerate(zip(cal_stages, val_stages), 1):
        if size not in (30, 60, 90, 120, 160, 200, 280, 360):
            continue
        calibrator = LogisticRegression(alpha=1e-5, tol=1e-10)
        calibrator.fit(cal.reshape(-1, 1), cal_y)
        gain = float(calibrator.coef_[0, 0])
        offset = float(calibrator.intercept_[0])
        scores = expit(gain * val.ravel() + offset)
        error = calibration(val_y[active], scores[active])["brier"]
        candidates.append((error, size, gain, offset, scores))
    _, size, gain, offset, scores = min(candidates)
    if gain <= 0:
        raise ValueError("Calibración no creciente")
    cutoff = threshold(val_y[early], scores[early])
    # El exportador de sklearn 1.10 usa los árboles de la versión fijada en requirements.txt.
    estimator._predictors = estimator._predictors[:size]

    def logits(x):
        return estimator.decision_function(np.round(x, 8))

    def predict(x):
        return expit(gain * logits(x) + offset)

    trees = []
    for (tree,) in estimator._predictors:
        trees.append([[float(n["value"])] if n["is_leaf"] else
                      [int(n["feature_idx"]), float(n["num_threshold"]),
                       int(n["left"]), int(n["right"])] for n in tree.nodes])
    model = dict(
        version=3, names=NAMES, window=WINDOW, horizon=HORIZON,
        trees=trees, intercept=float(estimator._baseline_prediction[0, 0]),
        gain=gain, offset=offset, threshold=cutoff,
    )
    labels = dict(train=train_y, calibration=cal_y, validation=val_y)
    report = dict(synthetic=True, threshold=cutoff,
                  splits={k: counts(v) for k, v in labels.items()},
                  validationF1=metrics(val_y[early], scores[early] >= cutoff)["f1"])
    report["validationBrier"] = {str(n): b for b, n, *_ in candidates}
    report["fitted"] = counts(train_y[keep])
    return model, report, predict, logits


def counts(y):
    return dict(count=len(y), positives=int(y.sum()))


def baseline(x):
    # Copia congelada de la versión publicada. No se reajusta su umbral.
    old = json.loads((ROOT / "baseline.json").read_text())
    z = (x[:, :14] - old["means"]) / old["scales"]
    return expit(old["gain"] * (z @ old["coefficients"] + old["intercept"]) + old["offset"]), old["threshold"]


def leads(loads, segments, alarms):
    # Exigir diez emisiones evaluables antes de cada inicio, sin saturación previa.
    values = []
    for t in np.flatnonzero(loads >= 1):
        start = t - HORIZON - WINDOW + 1
        end = t + HORIZON
        if start < 0 or end > len(loads) or np.any(loads[t-HORIZON:t] >= 1):
            continue
        if segments[start] != segments[end-1] or not np.isfinite(loads[start:end]).all():
            continue
        hits = np.flatnonzero(alarms[start:start+HORIZON])
        values.append(int(HORIZON - hits[0]) if len(hits) else 0)
    return values


def episodes(predict, cutoff):
    values = dict(baseline=[], boosted=[], reference=[])
    for line in (DATA / "test.jsonl").read_text().splitlines():
        for stream in json.loads(line)["series"]:
            loads = np.array(stream["loads"], float)
            if not np.any(loads >= 1):
                continue
            segments = np.array(stream["segments"])
            # Preservar índices de tiempo. Los tramos con huecos se descartan en leads.
            history = sliding_window_view(np.nan_to_num(loads), WINDOW)
            x = attributes(history)
            previous, limit = baseline(x)
            for key, flags in (("baseline", previous >= limit),
                               ("boosted", predict(x) >= cutoff),
                               ("reference", x[:, 0] >= .8)):
                values[key].extend(leads(loads, segments, flags))
    return {k: dict(count=len(v), detected=int(np.count_nonzero(v)),
                    meanSeconds=float(np.mean(v)), atLeastFive=sum(d >= 5 for d in v))
            for k, v in values.items()}


def evaluate(x, y, scores, cutoff):
    previous, old_limit = baseline(x)
    result = dict(reference=metrics(y, x[:, 0] >= .8))
    for key, values, limit in (("baseline", previous, old_limit),
                               ("boosted", scores, cutoff)):
        result[key] = {**metrics(y, values >= limit), **calibration(y, values)}
    return result


def train():
    manifest = json.loads((DATA / "partitions.json").read_text())
    model, report, predict, logits = fit(manifest)
    # Abrir prueba solo después de fijar el modelo, calibrador y umbral.
    history, x, y = partition("test", manifest)
    scores = predict(x)
    cutoff = model["threshold"]
    report["splits"]["test"] = counts(y)
    for key, mask in (("test", x[:, 0] >= 0), ("unsaturated", x[:, 0] < 1),
                      ("activeEarly", (x[:, 0] > 0) & (x[:, 0] < 1))):
        report[key] = evaluate(x[mask], y[mask], scores[mask], cutoff)
    for key, include in (("original", lambda f: f < 60), ("new", lambda f: f >= 60)):
        _, subset, labels = partition("test", manifest, include)
        early = subset[:, 0] < 1
        pred = predict(subset)
        report[key] = evaluate(subset, labels, pred, cutoff)
        report[key + "Early"] = evaluate(subset[early], labels[early], pred[early], cutoff)
    report["episodes"] = episodes(predict, cutoff)
    raw = expit(logits(x))
    report["uncalibrated"] = calibration(y, raw)
    active = (x[:, 0] > 0) & (x[:, 0] < 1)
    report["uncalibratedActiveEarly"] = calibration(y[active], raw[active])
    full = report["test"]
    preferred = "boosted" if full["boosted"]["f1"] > full["reference"]["f1"] else "reference"
    report["preferred"] = model["preferred"] = preferred
    # Cubrir también ambas caras del cruce de una rampa y una meseta con tráfico.
    active_indices = np.flatnonzero(x[:, 0] > 0)
    ordered = active_indices[np.argsort(scores[active_indices])]
    sample = history[ordered[np.linspace(0, len(ordered) - 1, 40, dtype=int)]]
    ramp = .4 + np.arange(WINDOW + 1) * .02
    checks = np.vstack((sample, ramp[:-1], ramp[1:], np.full(WINDOW, .82), np.zeros(WINDOW)))
    vectors = attributes(checks)
    cases = [dict(loads=loads.tolist(), features=vector.tolist(),
                  probability=float(score), alert=bool(score >= cutoff))
             for loads, vector, score in zip(checks, vectors, predict(vectors))]
    PUBLIC.mkdir(parents=True, exist_ok=True)
    (PUBLIC / "model.json").write_text(json.dumps(model, separators=(",", ":"), allow_nan=False) + "\n")
    write(PUBLIC / "metrics.json", report)
    write(ROOT / "parity.json", cases)
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    with threadpool_limits(limits=1):
        train()
