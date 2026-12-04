"""Metric, curve and explanation helpers. Everything is computed from real predictions."""
from __future__ import annotations

import time

import numpy as np
from sklearn.inspection import permutation_importance
from sklearn.metrics import (
    accuracy_score, average_precision_score, classification_report, confusion_matrix,
    f1_score, precision_recall_curve, precision_score, recall_score, roc_auc_score, roc_curve,
)
from sklearn.model_selection import StratifiedKFold, cross_validate
from sklearn.base import clone
from sklearn.tree import export_text

import config
from model_registry import ModelSpec
from preprocessing import clean_feature_names


def get_scores(pipe, X) -> np.ndarray:
    """Continuous score for the positive class (probability if available, else decision function)."""
    if hasattr(pipe, "predict_proba"):
        return pipe.predict_proba(X)[:, 1]
    if hasattr(pipe, "decision_function"):
        return np.asarray(pipe.decision_function(X)).ravel()
    raise ValueError("Model exposes neither predict_proba nor decision_function")


def _round(x, n=4):
    return None if x is None or (isinstance(x, float) and np.isnan(x)) else round(float(x), n)


def core_metrics(y_true, y_pred, y_score) -> dict:
    return {
        "accuracy": _round(accuracy_score(y_true, y_pred)),
        "precision": _round(precision_score(y_true, y_pred, zero_division=0)),
        "recall": _round(recall_score(y_true, y_pred, zero_division=0)),
        "f1": _round(f1_score(y_true, y_pred, zero_division=0)),
        "roc_auc": _round(roc_auc_score(y_true, y_score)),
        "avg_precision": _round(average_precision_score(y_true, y_score)),
    }


def _downsample(*arrays, max_points=150):
    n = len(arrays[0])
    if n <= max_points:
        idx = np.arange(n)
    else:
        idx = np.unique(np.linspace(0, n - 1, max_points).astype(int))
    return [a[idx] for a in arrays]


def curves(y_true, y_score) -> dict:
    fpr, tpr, _ = roc_curve(y_true, y_score)
    fpr, tpr = _downsample(fpr, tpr)
    prec, rec, _ = precision_recall_curve(y_true, y_score)
    prec, rec = _downsample(prec, rec)
    return {
        "roc": [{"fpr": _round(a), "tpr": _round(b)} for a, b in zip(fpr, tpr)],
        "pr": [{"recall": _round(r), "precision": _round(p)} for p, r in zip(prec, rec)],
        "baseline_precision": _round(float(np.mean(y_true))),
    }


def confusion(y_true, y_pred) -> dict:
    tn, fp, fn, tp = confusion_matrix(y_true, y_pred, labels=[0, 1]).ravel()
    return {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)}


def report(y_true, y_pred) -> dict:
    rep = classification_report(y_true, y_pred, labels=[0, 1], output_dict=True, zero_division=0,
                                target_names=["Did not survive", "Survived"])
    out = {}
    for k, v in rep.items():
        if isinstance(v, dict):
            out[k] = {m: (int(x) if m == "support" else _round(x)) for m, x in v.items()}
        else:
            out[k] = _round(v)
    return out


def cross_validation(pipe, X_train, y_train) -> dict:
    """Stratified CV on the TRAINING set only. The whole pipeline is re-fitted per fold."""
    cv = StratifiedKFold(n_splits=config.CV_FOLDS, shuffle=True, random_state=config.RANDOM_STATE)
    res = cross_validate(clone(pipe), X_train, y_train, cv=cv,
                         scoring=["accuracy", "f1", "roc_auc"], n_jobs=1, error_score="raise")
    return {
        "folds": config.CV_FOLDS,
        "accuracy_mean": _round(res["test_accuracy"].mean()),
        "accuracy_std": _round(res["test_accuracy"].std()),
        "f1_mean": _round(res["test_f1"].mean()),
        "f1_std": _round(res["test_f1"].std()),
        "roc_auc_mean": _round(res["test_roc_auc"].mean()),
        "roc_auc_std": _round(res["test_roc_auc"].std()),
    }


def explanation(pipe, spec: ModelSpec, X_test, y_test) -> dict:
    """Feature importance / coefficients using only methods valid for the model.

    1. Native `feature_importances_` (trees, boosting) -> kind="importance"
    2. Native linear `coef_` -> kind="coefficient" (signed, on scaled features)
    3. Naive Bayes (Bernoulli / Multinomial) -> log-probability ratio between classes
    4. Anything else -> permutation importance on the test set (model-agnostic, original columns)
    """
    model = pipe.named_steps["model"]
    names = clean_feature_names(pipe.named_steps["prep"].get_feature_names_out())

    def pack(values, kind, method, note, labels=names):
        items = [{"feature": f, "value": _round(v, 5)} for f, v in zip(labels, values)]
        items.sort(key=lambda d: abs(d["value"]), reverse=True)
        return {"available": True, "kind": kind, "method": method, "note": note, "items": items}

    result = None
    if hasattr(model, "feature_importances_"):
        result = pack(model.feature_importances_, "importance", "Native feature_importances_",
                      "Higher = the feature contributes more to the model's splits.")
    elif hasattr(model, "coef_"):
        coef = np.asarray(model.coef_).ravel()
        result = pack(coef, "coefficient", "Model coefficients",
                      "Signed weights on standardised inputs. Positive pushes toward 'Survived'.")
    elif spec.key in ("bernoulli_nb", "multinomial_nb"):
        diff = model.feature_log_prob_[1] - model.feature_log_prob_[0]
        result = pack(diff, "coefficient", "Log-probability ratio",
                      "log P(feature | Survived) - log P(feature | Did not survive). Positive favours 'Survived'.")
    if result is None:
        pi = permutation_importance(pipe, X_test, y_test, scoring="accuracy",
                                    n_repeats=10, random_state=config.RANDOM_STATE, n_jobs=1)
        result = pack(pi.importances_mean, "importance", "Permutation importance (test set)",
                      "Drop in accuracy when a column is shuffled. This model has no native importances.",
                      labels=list(X_test.columns))
        result["std"] = [_round(s, 5) for s in pi.importances_std]

    extra = None
    if spec.key == "decision_tree":
        extra = export_text(model, feature_names=names, max_depth=3)
    if spec.key == "logistic_regression":
        coef = np.asarray(model.coef_).ravel()
        result["odds_ratios"] = {n: _round(np.exp(c), 4) for n, c in zip(names, coef)}
    result["tree_text"] = extra
    return result


def timed_predict(pipe, X, repeats: int = 5) -> float:
    """Median wall-clock time (ms) to predict the whole test set."""
    ts = []
    for _ in range(repeats):
        t0 = time.perf_counter()
        pipe.predict(X)
        ts.append((time.perf_counter() - t0) * 1000)
    return float(np.median(ts))
