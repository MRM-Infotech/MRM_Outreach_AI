import json
from pathlib import Path
import numpy as np
from sklearn.cluster import KMeans
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    silhouette_score,
)
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler


def train_and_evaluate(dataset_rows: list[dict], artifact_dir: str = "ml_models") -> dict:
    Path(artifact_dir).mkdir(parents=True, exist_ok=True)
    X = np.array([
        [
            float(r.get("has_website", 0)),
            float(r.get("has_ssl", 0)),
            float(r.get("mobile_friendly", 0)),
            float(r.get("perf_score", 0)) / 100.0,
            float(r.get("seo_score", 0)) / 100.0,
            float(r.get("valid_email", 0)),
            float(r.get("has_phone", 0)),
        ]
        for r in dataset_rows
    ], dtype=float)
    y = np.array([int(r["label"]) for r in dataset_rows], dtype=int)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.25, random_state=42, stratify=y if len(np.unique(y)) > 1 else None
    )

    scaler = StandardScaler()
    X_train_s = scaler.fit_transform(X_train)
    X_test_s = scaler.transform(X_test)

    lr = LogisticRegression(max_iter=500, random_state=42)
    lr.fit(X_train_s, y_train)
    lr_pred = lr.predict(X_test_s)

    rf = RandomForestClassifier(n_estimators=50, max_depth=6, random_state=42)
    rf.fit(X_train, y_train)
    rf_pred = rf.predict(X_test)

    k = min(3, len(X))
    km = KMeans(n_clusters=k, random_state=42, n_init=10)
    clusters = km.fit_predict(X_train_s)
    sil = float(silhouette_score(X_train_s, clusters)) if len(np.unique(clusters)) > 1 else 0.0

    texts = [r.get("summary_text", "local business website") for r in dataset_rows]
    vec = TfidfVectorizer(max_features=200, stop_words="english")
    X_tfidf = vec.fit_transform(texts)
    clf_text = LogisticRegression(max_iter=300, random_state=42)
    clf_text.fit(X_tfidf, y)

    report = {
        "logistic_regression": {
            "accuracy": round(float(accuracy_score(y_test, lr_pred)), 4),
            "precision": round(float(precision_score(y_test, lr_pred, zero_division=0)), 4),
            "recall": round(float(recall_score(y_test, lr_pred, zero_division=0)), 4),
            "f1": round(float(f1_score(y_test, lr_pred, zero_division=0)), 4),
            "confusion_matrix": confusion_matrix(y_test, lr_pred).tolist(),
        },
        "random_forest": {
            "accuracy": round(float(accuracy_score(y_test, rf_pred)), 4),
            "precision": round(float(precision_score(y_test, rf_pred, zero_division=0)), 4),
            "recall": round(float(recall_score(y_test, rf_pred, zero_division=0)), 4),
            "f1": round(float(f1_score(y_test, rf_pred, zero_division=0)), 4),
            "feature_importances": [round(float(v), 4) for v in rf.feature_importances_],
        },
        "kmeans": {
            "n_clusters": k,
            "silhouette_score": round(sil, 4),
        },
    }

    (Path(artifact_dir) / "latest_eval_report.json").write_text(json.dumps(report, indent=2))
    return report
