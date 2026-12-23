"""Расчёт метрик, скользящего среднего и аномалий для временных рядов."""

from __future__ import annotations

import csv
import io
import math
import statistics


def summarize(values: list[float]) -> dict[str, float]:
    clean = [float(v) for v in values if v is not None]
    if not clean:
        return {"min": 0.0, "max": 0.0, "mean": 0.0, "median": 0.0, "std": 0.0}
    mean = statistics.fmean(clean)
    std = statistics.pstdev(clean) if len(clean) > 1 else 0.0
    return {
        "min": round(min(clean), 2),
        "max": round(max(clean), 2),
        "mean": round(mean, 2),
        "median": round(statistics.median(clean), 2),
        "std": round(std, 2),
    }


def moving_average(values: list[float], window: int = 3) -> list[float]:
    w = max(1, int(window))
    out: list[float] = []
    for i in range(len(values)):
        slice_ = [v for v in values[max(0, i - w + 1) : i + 1] if v is not None]
        out.append(round(sum(slice_) / len(slice_), 2) if slice_ else 0.0)
    return out


def detect_anomalies(
    labels: list[str], values: list[float], z_threshold: float = 2.0
) -> list[dict]:
    if len(values) < 3:
        return []
    mean = statistics.fmean(values)
    std = statistics.pstdev(values)
    if std == 0 or math.isclose(std, 0.0):
        return []
    anomalies: list[dict] = []
    for label, val in zip(labels, values):
        z = (val - mean) / std
        if abs(z) >= z_threshold:
            anomalies.append({
                "label": label,
                "value": round(val, 2),
                "z_score": round(z, 2),
                "kind": "high" if z > 0 else "low",
            })
    return anomalies


def to_csv(labels: list[str], series: dict[str, list[float]]) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    headers = ["date", *series.keys()]
    writer.writerow(headers)
    for i, label in enumerate(labels):
        row = [label] + [series[k][i] if i < len(series[k]) else "" for k in series]
        writer.writerow(row)
    return buf.getvalue()
