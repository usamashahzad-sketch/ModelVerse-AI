"""ML Model Arena - FastAPI application."""
from __future__ import annotations

import warnings

warnings.filterwarnings("ignore", category=FutureWarning)

import config
import dataset
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from model_registry import REGISTRY, SUPERVISED, UNSUPERVISED
from model_trainer import NotTrained, TrainingBusy, service
from schemas import PredictRequest, PredictResponse

app = FastAPI(title="ML Model Arena API", version="1.0.0",
              description="Train, evaluate and compare 20 ML models on the Titanic dataset.")

app.add_middleware(CORSMiddleware, allow_origins=config.CORS_ORIGINS, allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])


@app.exception_handler(RuntimeError)
async def runtime_handler(_: Request, exc: RuntimeError):
    return JSONResponse(status_code=500, content={"detail": str(exc)})


def _check(key: str):
    if key not in REGISTRY:
        raise HTTPException(404, f"Unknown model '{key}'. See GET /api/models for valid keys.")


@app.get("/api/health")
def health():
    try:
        import xgboost
        xgb = xgboost.__version__
    except ImportError:
        xgb = None
    return {"status": "ok", "models": len(REGISTRY), "supervised": len(SUPERVISED), "unsupervised": len(UNSUPERVISED), "trained": service.comparison()["trained"],
            "xgboost": xgb or "NOT INSTALLED - run: pip install xgboost"}


@app.get("/api/dataset/overview")
def dataset_overview():
    return dataset.overview()


@app.get("/api/dataset/preview")
def dataset_preview(page: int = Query(1, ge=1), page_size: int = Query(15, ge=1, le=100),
                    search: str | None = None, sort_by: str | None = None, descending: bool = False):
    return dataset.preview(page, page_size, search, sort_by, descending)


@app.get("/api/models")
def list_models():
    return service.list_models()


@app.post("/api/models/train-all")
def train_all(force: bool = False):
    try:
        return service.train_all(force)
    except TrainingBusy:
        raise HTTPException(409, "A batch training run is already in progress.")


@app.get("/api/models/train-all/status")
def train_all_status():
    return service.batch


@app.get("/api/activity")
def activity():
    return service.activity()


@app.post("/api/models/{model_name}/train")
def train_model(model_name: str, force: bool = False, k: int | None = Query(None, ge=2, le=8)):
    _check(model_name)
    try:
        return service.train(model_name, force, k)
    except ValueError as exc:
        raise HTTPException(422, str(exc))
    except TrainingBusy:
        raise HTTPException(409, f"{REGISTRY[model_name].name} is already training. Wait for it to finish.")
    except Exception as exc:
        raise HTTPException(500, f"Training {REGISTRY[model_name].name} failed: {exc}")


@app.delete("/api/models/{model_name}")
def reset_model(model_name: str):
    _check(model_name)
    try:
        service.reset(model_name)
    except TrainingBusy:
        raise HTTPException(409, "Model is training.")
    return {"status": "reset"}


def _results(model_name: str):
    _check(model_name)
    try:
        return service.get_results(model_name)
    except NotTrained:
        raise HTTPException(404, f"{REGISTRY[model_name].name} has not been trained yet. "
                                 f"Call POST /api/models/{model_name}/train first.")


@app.get("/api/models/{model_name}/results")
def model_results(model_name: str):
    return _results(model_name)


@app.get("/api/models/{model_name}/confusion-matrix")
def confusion_matrix_route(model_name: str):
    r = _results(model_name)
    if "confusion_matrix" not in r:
        raise HTTPException(422, f"{r['name']} is unsupervised: it has no confusion matrix.")
    return {"confusion_matrix": r["confusion_matrix"], "classification_report": r["classification_report"]}


@app.get("/api/models/{model_name}/feature-importance")
def feature_importance(model_name: str):
    r = _results(model_name)
    if "explanation" not in r:
        raise HTTPException(422, f"{r['name']} is unsupervised: it has no feature importance.")
    return r["explanation"]


@app.get("/api/comparison")
def comparison():
    return service.comparison()


@app.post("/api/predict", response_model=PredictResponse)
def predict(req: PredictRequest):
    _check(req.model)
    try:
        return service.predict(req.model, req.passenger.model_dump())
    except NotTrained:
        raise HTTPException(409, f"{REGISTRY[req.model].name} has not been trained yet. Train it first.")
    except ValueError as exc:
        raise HTTPException(422, str(exc))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=False)
