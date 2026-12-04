# ML Model Arena

Full-stack platform that trains, evaluates and compares **20 supervised classifiers plus 2 unsupervised clustering models** (K-Means, Agglomerative) on the Titanic dataset, with a glassmorphism UI.
FastAPI + scikit-learn + XGBoost backend, React + TypeScript + Tailwind + Recharts frontend.
Every number shown in the UI comes from a real training run; nothing is hard-coded.

## Quick start on Windows

Requirements: **Python 3.10+** and **Node.js 18+** (check with `python --version` and `node --version`).
An internet connection is needed the first time, to download the dataset and the packages.

Open two terminals in this folder.

**Terminal 1 - backend** (or double-click `start-backend.bat`)
```bat
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python -m uvicorn main:app --port 8000
```

**Terminal 2 - frontend** (or double-click `start-frontend.bat`)
```bat
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. API docs are at http://127.0.0.1:8000/docs.

macOS / Linux: same commands, with `source .venv/bin/activate`.

## Using it

1. **Train All:** open *Train All Models* and press **Train All 20 Models**. Progress (percent, current model, completed / running / pending / failed) is read live from the backend.
   **Individually:** open *Supervised Learning* or *Unsupervised Learning* and press **Train model** on one card; only that model is trained.
2. Results are cached in `backend/saved_artifacts/`, so restarting the server does not retrain anything. Use **Retrain** on a model page to refresh one.
3. **Model Comparison** ranks every trained model; tick rows to focus the charts.
4. **Prediction Playground** runs a passenger through any trained model (or all of them).

## Project layout

```
backend/
  main.py            FastAPI routes
  config.py          paths, seed, feature lists
  dataset.py         load/cache CSV, fixed stratified split, dataset summaries
  preprocessing.py   ColumnTransformer (impute + scale + one-hot) used inside every pipeline
  model_registry.py  the 20 models (one spec each)
  model_trainer.py   single generic train/evaluate/cache/predict service with per-model locking
  evaluation.py      metrics, curves, cross-validation, feature importance
  schemas.py         request/response validation
  saved_artifacts/   cached .joblib pipelines and .json results
frontend/src/
  pages/ components/ charts/ hooks/ services/ layouts/ types/
```

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | status, XGBoost version |
| GET | `/api/dataset/overview` | shape, dtypes, missing values, distributions |
| GET | `/api/dataset/preview` | paginated, searchable, sortable rows |
| GET | `/api/models` | all 20 models with status and headline metrics |
| POST | `/api/models/{key}/train?force=false` | train (or return cached) |
| GET | `/api/models/{key}/results` | full evaluation |
| GET | `/api/models/{key}/confusion-matrix` | matrix + classification report |
| GET | `/api/models/{key}/feature-importance` | importances / coefficients |
| POST | `/api/models/train-all` | background batch; poll `/api/models/train-all/status` |
| GET | `/api/comparison` | ranked table + best per metric |
| POST | `/api/predict` | `{ "model": "random_forest", "passenger": {...} }` |

## Supervised vs unsupervised

- **Supervised (20):** learn from `Survived`; scored with accuracy, precision, recall, F1, ROC-AUC, confusion matrix; ranked on the Comparison page.
- **Unsupervised (2):** K-Means and Agglomerative never see `Survived`. Scored with Silhouette, Davies-Bouldin and Calinski-Harabasz, and kept out of the supervised comparison. The number of clusters k (2-8) is adjustable; the k-sweep curves are real fits. Survival rates per cluster are shown only as a description afterwards.

## Dataset size

The original 891-row file is used as is. No rows are duplicated or synthesised, and no larger verified Titanic source was added. The Dataset Explorer shows original vs final size, source and preprocessing steps.

## Methodology (what to say to your instructor)

- **No leakage.** The 80/20 stratified split (`random_state=42`) is made on the raw data. Median / most-frequent imputation, scaling and one-hot encoding live inside each model's scikit-learn `Pipeline`, so they are fitted on training rows only. The same split is used for all 20 models.
- **Inputs:** Pclass, Sex, Age, SibSp, Parch, Fare, Embarked. PassengerId, Name, Ticket and Cabin are dropped.
- **Imbalance (about 38% survivors):** `class_weight="balanced"` where the estimator supports it, `scale_pos_weight` for XGBoost (computed from training labels). Models without such an option are left as is and the dashboard says so.
- **Cross-validation:** stratified 5-fold on the training set only, pipeline refitted per fold.
- **Linear Regression** is a regression model. Predictions >= 0.5 become "Survived". Its "probability" is the output clipped to [0, 1] and is flagged as uncalibrated.
- **No probability output:** Linear SVC, Ridge Classifier and SGD (hinge) use their decision function for ROC/PR curves, and the playground shows a raw score instead of a probability.
- **Naive Bayes:** Multinomial NB needs non-negative input and Bernoulli NB needs binary-like input, so those two use min-max scaling (Bernoulli binarises at 0.5).
- **QDA** uses `reg_param=0.1` because one-hot columns are collinear.
- **Importance:** native importances or coefficients when they exist; otherwise permutation importance on the test set (KNN, RBF SVM, Gaussian NB, QDA, MLP, HistGradientBoosting).
- **Caution:** the test set has 179 passengers, so one prediction is about 0.6 accuracy points. Many models are statistically indistinguishable; do not over-read small gaps.

## Troubleshooting

- *"Cannot reach the backend"* banner: the backend is not running on port 8000.
- *Dataset download fails:* save the CSV manually as `backend/data/titanic.csv`.
- *XGBoost missing:* `pip install xgboost` inside the activated virtual environment (the app never silently swaps it for another model).
- *Windows "scripts disabled" when activating the venv:* run `Set-ExecutionPolicy -Scope Process RemoteSigned` in PowerShell, or use `cmd`.
