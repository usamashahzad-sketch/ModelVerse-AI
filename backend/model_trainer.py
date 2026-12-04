"""Training service: one generic code path for all 20 models, with caching and locking."""
from __future__ import annotations

import json
import threading
import time
import traceback
from datetime import datetime, timezone

import joblib
import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.pipeline import Pipeline

import config
import dataset
import evaluation as ev
import unsupervised
from model_registry import REGISTRY, SUPERVISED, ModelSpec, get_spec
from preprocessing import build_preprocessor


class TrainingBusy(Exception):
    pass


class NotTrained(Exception):
    pass


def _json_safe(v):
    if isinstance(v, (np.integer,)):
        return int(v)
    if isinstance(v, (np.floating, float)):
        f = float(v)
        return f if np.isfinite(f) else str(f)  # NaN / inf are not valid JSON
    if isinstance(v, (str, int, bool)) or v is None:
        return v
    if isinstance(v, (tuple, list)):
        return [_json_safe(x) for x in v]
    return str(v)


class TrainerService:
    def __init__(self):
        self._lock = threading.Lock()
        self._results: dict[str, dict] = {}
        self._pipelines: dict[str, Pipeline] = {}
        self._status: dict[str, dict] = {k: {"status": "idle", "error": None} for k in REGISTRY}
        self._activity: list[dict] = []
        self.batch = {"running": False, "total": 0, "done": 0, "current": None, "failed": [], "items": [], "force": False, "started_at": None, "finished_at": None}
        self._load_cache()

    # ---------- persistence ----------
    def _result_path(self, key):
        return config.ARTIFACT_DIR / f"{key}.json"

    def _model_path(self, key):
        return config.ARTIFACT_DIR / f"{key}.joblib"

    def _load_cache(self):
        for key in REGISTRY:
            rp, mp = self._result_path(key), self._model_path(key)
            if rp.exists() and mp.exists():
                try:
                    res = json.loads(rp.read_text(encoding="utf-8"))
                    if res.get("artifact_version") == config.ARTIFACT_VERSION and \
                            res.get("random_state") == config.RANDOM_STATE:
                        self._results[key] = res
                        self._status[key] = {"status": "trained", "error": None}
                except Exception:
                    pass
        ap = config.ARTIFACT_DIR / "activity.json"
        if ap.exists():
            try:
                self._activity = json.loads(ap.read_text(encoding="utf-8"))
            except Exception:
                self._activity = []

    def _log(self, key, event, detail=""):
        self._activity.insert(0, {
            "model": key, "name": REGISTRY[key].name, "event": event, "detail": detail,
            "time": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        })
        self._activity = self._activity[:50]
        try:
            (config.ARTIFACT_DIR / "activity.json").write_text(json.dumps(self._activity), encoding="utf-8")
        except OSError:
            pass

    # ---------- public API ----------
    def activity(self):
        return list(self._activity)

    def status(self, key):
        return dict(self._status[key])

    def summary(self, key):
        spec = REGISTRY[key]
        res = self._results.get(key)
        return {
            "key": key, "name": spec.name, "family": spec.family, "icon": spec.icon,
            "category": spec.category,
            "description": spec.description, "score_kind": spec.score_kind,
            **self._status[key],
            "metrics": res["metrics"] if res else None,
            "k": res["info"].get("k") if res else None,
            "train_time_s": res["metrics"]["train_time_s"] if res else None,
            "trained_at": res["trained_at"] if res else None,
        }

    def list_models(self):
        return [self.summary(k) for k in REGISTRY]

    def get_results(self, key):
        get_spec(key)
        if key not in self._results:
            raise NotTrained(key)
        return self._results[key]

    def train(self, key: str, force: bool = False, k: int | None = None) -> dict:
        spec = get_spec(key)
        if spec.category == "unsupervised":
            k = int(k or config.DEFAULT_K)
            if k not in config.K_RANGE:
                raise ValueError(f"k must be between {config.K_RANGE.start} and {config.K_RANGE.stop - 1}")
            if key in self._results and self._results[key]["info"].get("k") != k:
                force = True  # different k requested -> refit
        with self._lock:
            if self._status[key]["status"] == "training":
                raise TrainingBusy(key)
            if key in self._results and not force:
                return self._results[key]
            self._status[key] = {"status": "training", "error": None}
        try:
            result, pipe = self._fit_unsupervised(spec, k) if spec.category == "unsupervised" else self._fit_and_evaluate(spec)
            joblib.dump(pipe, self._model_path(key))
            self._result_path(key).write_text(json.dumps(result), encoding="utf-8")
            if spec.category == "supervised":
                self._pipelines[key] = pipe
            self._results[key] = result
            self._status[key] = {"status": "trained", "error": None}
            m = result["metrics"]
            self._log(key, "trained", f"Accuracy {m['accuracy']:.3f}" if spec.category == "supervised"
                      else f"Silhouette {m['silhouette']}, k={m['n_clusters']}")
            return result
        except Exception as exc:
            traceback.print_exc()
            msg = f"{type(exc).__name__}: {exc}"
            self._status[key] = {"status": "failed", "error": msg}
            self._results.pop(key, None)
            self._log(key, "failed", msg[:160])
            raise

    def train_all(self, force: bool = False):
        """Train every SUPERVISED model sequentially in a background thread.

        Progress is real: `items` holds one status per model (pending / running / completed / failed)
        and is updated as each fit finishes. Already-cached models are marked completed (cached) unless force=True.
        """
        if self.batch["running"]:
            raise TrainingBusy("batch")
        items = []
        for k, spec in SUPERVISED.items():
            cached = k in self._results and not force
            r = self._results.get(k) if cached else None
            items.append({"key": k, "name": spec.name, "status": "completed" if cached else "pending",
                          "cached": cached, "time_s": r["metrics"]["train_time_s"] if r else None,
                          "accuracy": r["metrics"]["accuracy"] if r else None,
                          "f1": r["metrics"]["f1"] if r else None, "error": None})
        todo = [i for i in items if i["status"] == "pending"]
        self.batch = {"running": bool(todo), "total": len(items), "done": len(items) - len(todo),
                      "current": None, "failed": [], "items": items, "force": force,
                      "started_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "finished_at": None}
        if not todo:
            self.batch["finished_at"] = self.batch["started_at"]
            return self.batch
        batch = self.batch

        def run():
            for it in todo:
                it["status"] = "running"
                batch["current"] = it["key"]
                try:
                    res = self.train(it["key"], force=force)
                    it.update(status="completed", time_s=res["metrics"]["train_time_s"],
                              accuracy=res["metrics"]["accuracy"], f1=res["metrics"]["f1"])
                except TrainingBusy:
                    it.update(status="failed", error="Already training from another request")
                    batch["failed"].append({"key": it["key"], "error": it["error"]})
                except Exception as exc:
                    it.update(status="failed", error=f"{type(exc).__name__}: {exc}")
                    batch["failed"].append({"key": it["key"], "error": it["error"]})
                batch["done"] += 1
            batch["running"] = False
            batch["current"] = None
            batch["finished_at"] = datetime.now(timezone.utc).isoformat(timespec="seconds")

        threading.Thread(target=run, daemon=True).start()
        return self.batch

    def reset(self, key):
        get_spec(key)
        with self._lock:
            if self._status[key]["status"] == "training":
                raise TrainingBusy(key)
            for p in (self._result_path(key), self._model_path(key)):
                p.unlink(missing_ok=True)
            self._results.pop(key, None)
            self._pipelines.pop(key, None)
            self._status[key] = {"status": "idle", "error": None}

    def comparison(self):
        rows = []
        for k, res in self._results.items():
            if REGISTRY[k].category != "supervised":
                continue
            m = res["metrics"]
            rows.append({"key": k, "name": REGISTRY[k].name, "family": REGISTRY[k].family,
                         **{x: m[x] for x in ("accuracy", "precision", "recall", "f1", "roc_auc", "train_time_s")},
                         "cv_accuracy": res["cross_validation"]["accuracy_mean"]})
        best = {}
        for metric in ("accuracy", "precision", "recall", "f1", "roc_auc"):
            valid = [r for r in rows if r[metric] is not None]
            if valid:
                top = max(r[metric] for r in valid)
                best[metric] = {"value": top, "models": [r["key"] for r in valid if r[metric] == top]}
        rows.sort(key=lambda r: (-r["accuracy"], -r["f1"]))
        for i, r in enumerate(rows, 1):
            r["rank"] = i
        return {"rows": rows, "best": best, "trained": len(rows), "total": len(SUPERVISED)}

    def predict(self, key: str, passenger: dict) -> dict:
        spec = get_spec(key)
        if spec.category != "supervised":
            raise ValueError(f"{spec.name} is unsupervised and has no survival prediction. Pick a supervised model.")
        pipe = self._get_pipeline(key)
        X = pd.DataFrame([passenger])[config.FEATURES]
        label = int(pipe.predict(X)[0])
        model = pipe.named_steps["model"]
        out = {"model": key, "name": spec.name, "prediction": label,
               "label": "Survived" if label == 1 else "Did not survive",
               "score_kind": spec.score_kind, "probability": None, "score": None, "note": None}
        if spec.score_kind == "probability":
            out["probability"] = round(float(pipe.predict_proba(X)[0, 1]), 4)
        elif spec.score_kind == "regression_score":
            raw = float(model.raw_score(pipe.named_steps["prep"].transform(X))[0])
            out["score"] = round(raw, 4)
            out["probability"] = round(float(np.clip(raw, 0, 1)), 4)
            out["note"] = "Regression output clipped to [0, 1]. Not a calibrated probability; label uses threshold 0.5."
        else:
            out["score"] = round(float(pipe.decision_function(X)[0]), 4)
            out["note"] = "This model has no probability output. Score is the signed decision value (> 0 means Survived)."
        return out

    # ---------- internals ----------
    def _get_pipeline(self, key):
        if key in self._pipelines:
            return self._pipelines[key]
        if key not in self._results:
            raise NotTrained(key)
        pipe = joblib.load(self._model_path(key))
        self._pipelines[key] = pipe
        return pipe

    def _fit_unsupervised(self, spec: ModelSpec, k: int):
        body, artifact = unsupervised.fit_and_evaluate(spec, k)
        result = {
            "artifact_version": config.ARTIFACT_VERSION, "random_state": config.RANDOM_STATE,
            "key": spec.key, "name": spec.name, "family": spec.family, "icon": spec.icon,
            "category": "unsupervised", "description": spec.description, "score_kind": spec.score_kind,
            "notes": spec.notes, "adapted_classification": False,
            "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), **body,
        }
        return result, artifact

    def _fit_and_evaluate(self, spec: ModelSpec):
        X_train, X_test, y_train, y_test = dataset.get_split()
        estimator = spec.builder()
        if spec.imbalance == "scale_pos_weight":
            neg, pos = int((y_train == 0).sum()), int((y_train == 1).sum())
            estimator.set_params(scale_pos_weight=neg / pos)
        pipe = Pipeline([("prep", build_preprocessor(spec.scaler)), ("model", estimator)])

        cv = ev.cross_validation(pipe, X_train, y_train)

        t0 = time.perf_counter()
        pipe.fit(X_train, y_train)
        train_time = time.perf_counter() - t0

        pred_ms = ev.timed_predict(pipe, X_test)
        y_pred = pipe.predict(X_test)
        s_test = ev.get_scores(pipe, X_test)
        y_pred_tr = pipe.predict(X_train)
        s_train = ev.get_scores(pipe, X_train)

        metrics = ev.core_metrics(y_test, y_pred, s_test)
        metrics["train_time_s"] = round(train_time, 4)
        metrics["predict_time_ms"] = round(pred_ms, 3)
        train_metrics = ev.core_metrics(y_train, y_pred_tr, s_train)

        names = X_train.columns.tolist()
        n_features = len(pipe.named_steps["prep"].get_feature_names_out())
        params = {k: _json_safe(v) for k, v in estimator.get_params().items()}

        result = {
            "artifact_version": config.ARTIFACT_VERSION,
            "random_state": config.RANDOM_STATE,
            "key": spec.key, "name": spec.name, "family": spec.family, "icon": spec.icon,
            "category": "supervised",
            "description": spec.description, "score_kind": spec.score_kind, "notes": spec.notes,
            "adapted_classification": spec.key == "linear_regression",
            "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "metrics": metrics,
            "train_metrics": train_metrics,
            "cross_validation": cv,
            "confusion_matrix": ev.confusion(y_test, y_pred),
            "classification_report": ev.report(y_test, y_pred),
            "curves": ev.curves(y_test, s_test),
            "explanation": ev.explanation(pipe, spec, X_test, y_test),
            "info": {
                "algorithm_type": spec.family,
                "hyperparameters": params,
                "train_samples": int(len(X_train)),
                "test_samples": int(len(X_test)),
                "n_input_features": len(names),
                "n_features": int(n_features),
                "input_features": names,
                "scaler": "StandardScaler" if spec.scaler == "standard" else "MinMaxScaler",
                "imbalance_handling": {
                    "class_weight": "class_weight='balanced'",
                    "scale_pos_weight": "scale_pos_weight = negatives / positives (training set)",
                    None: "None (model has no class-weight option)",
                }[spec.imbalance],
                "score_kind": spec.score_kind,
                "threshold": config.DECISION_THRESHOLD if spec.key == "linear_regression" else None,
                "split": f"{int((1 - config.TEST_SIZE) * 100)}/{int(config.TEST_SIZE * 100)} stratified, random_state={config.RANDOM_STATE}",
            },
        }
        return result, pipe


service = TrainerService()
