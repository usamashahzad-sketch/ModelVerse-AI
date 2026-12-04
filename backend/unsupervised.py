"""Clustering training + evaluation. The Survived label is NEVER used for fitting."""
from __future__ import annotations

import time

import numpy as np
import pandas as pd
from sklearn.decomposition import PCA
from sklearn.metrics import (adjusted_rand_score, calinski_harabasz_score, davies_bouldin_score,
                             normalized_mutual_info_score, silhouette_score)
from sklearn.pipeline import Pipeline

import config
import dataset
from model_registry import ModelSpec
from preprocessing import build_preprocessor, clean_feature_names


def _r(x, n=4):
    return None if x is None or not np.isfinite(x) else round(float(x), n)


def _scores(X, labels):
    if len(set(labels)) < 2:
        return {"silhouette": None, "davies_bouldin": None, "calinski_harabasz": None}
    return {"silhouette": _r(silhouette_score(X, labels)),
            "davies_bouldin": _r(davies_bouldin_score(X, labels)),
            "calinski_harabasz": _r(calinski_harabasz_score(X, labels), 2)}


def fit_and_evaluate(spec: ModelSpec, k: int):
    X_train, X_test, y_train, y_test = dataset.get_split()
    prep = build_preprocessor("standard")
    Xt = prep.fit_transform(X_train)          # fitted on training rows only
    Xs = prep.transform(X_test)
    names = clean_feature_names(prep.get_feature_names_out())

    est = spec.builder(k=k)
    t0 = time.perf_counter()
    labels = est.fit_predict(Xt)
    train_time = time.perf_counter() - t0

    metrics = {**_scores(Xt, labels), "train_time_s": round(train_time, 4), "n_clusters": int(k),
               "predict_time_ms": None, "test_silhouette": None}
    if hasattr(est, "predict"):
        t0 = time.perf_counter()
        test_labels = est.predict(Xs)
        metrics["predict_time_ms"] = round((time.perf_counter() - t0) * 1000, 3)
        metrics["test_silhouette"] = _r(silhouette_score(Xs, test_labels)) if len(set(test_labels)) > 1 else None
    if hasattr(est, "inertia_"):
        metrics["inertia"] = _r(est.inertia_, 2)

    # k sweep with real fits (elbow / silhouette curves)
    sweep = []
    for kk in config.K_RANGE:
        e = spec.builder(k=kk)
        lab = e.fit_predict(Xt)
        sweep.append({"k": kk, **_scores(Xt, lab), **({"inertia": _r(e.inertia_, 2)} if hasattr(e, "inertia_") else {})})

    # 2-D PCA projection for plotting only
    pca = PCA(n_components=2, random_state=config.RANDOM_STATE).fit(Xt)
    pts = pca.transform(Xt)
    survived = y_train.to_numpy()
    points = [{"x": _r(a, 3), "y": _r(b, 3), "cluster": int(c), "survived": int(s)}
              for (a, b), c, s in zip(pts, labels, survived)]

    # Cluster profiles in original units (descriptive)
    df = X_train.copy()
    df["cluster"] = labels
    df["Survived"] = survived
    clusters = []
    for c in sorted(df["cluster"].unique()):
        g = df[df["cluster"] == c]
        clusters.append({
            "cluster": int(c), "size": int(len(g)), "share": _r(len(g) / len(df)),
            "mean_age": _r(g["Age"].mean(), 1), "mean_fare": _r(g["Fare"].mean(), 2),
            "mean_sibsp": _r(g["SibSp"].mean(), 2), "mean_parch": _r(g["Parch"].mean(), 2),
            "pct_female": _r((g["Sex"] == "female").mean()),
            "main_class": int(g["Pclass"].mode().iloc[0]),
            "pct_first_class": _r((g["Pclass"] == 1).mean()),
            "survival_rate": _r(g["Survived"].mean()),
        })

    external = {
        "adjusted_rand_index": _r(adjusted_rand_score(survived, labels)),
        "normalized_mutual_info": _r(normalized_mutual_info_score(survived, labels)),
        "note": "Survived was NOT used for clustering. These external scores only describe how much the clusters "
                "happen to line up with survival. They are not accuracy and must not be compared with the classifiers.",
    }

    params = {k_: (v if isinstance(v, (str, int, float, bool)) or v is None else str(v))
              for k_, v in est.get_params().items()}
    info = {
        "algorithm_type": spec.family, "hyperparameters": params,
        "train_samples": int(len(X_train)), "test_samples": int(len(X_test)),
        "n_input_features": len(X_train.columns), "n_features": len(names),
        "input_features": list(X_train.columns), "scaler": "StandardScaler",
        "split": f"{int((1 - config.TEST_SIZE) * 100)}/{int(config.TEST_SIZE * 100)} stratified, random_state={config.RANDOM_STATE}",
        "k": int(k),
        "evaluated_on": "training set" + (" (plus test set assignment for silhouette)" if hasattr(est, "predict") else " only"),
    }
    return {"metrics": metrics, "sweep": sweep, "points": points, "clusters": clusters,
            "external": external, "info": info}, {"prep": prep, "estimator": est}
