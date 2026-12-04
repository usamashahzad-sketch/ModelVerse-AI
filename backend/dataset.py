"""Dataset loading, caching and exploratory summaries (no modelling here)."""
from __future__ import annotations

import threading
from functools import lru_cache

import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split

import config

_lock = threading.Lock()
_raw: pd.DataFrame | None = None


def load_raw() -> pd.DataFrame:
    """Load the Titanic CSV. Downloads once from DATASET_URL, then uses a local copy."""
    global _raw
    with _lock:
        if _raw is not None:
            return _raw
        if config.LOCAL_DATASET.exists():
            df = pd.read_csv(config.LOCAL_DATASET)
        else:
            try:
                df = pd.read_csv(config.DATASET_URL)
            except Exception as exc:  # network / URL problems
                raise RuntimeError(
                    f"Could not download the Titanic dataset from {config.DATASET_URL} ({exc}). "
                    f"Download it manually and save it as {config.LOCAL_DATASET}."
                ) from exc
            df.to_csv(config.LOCAL_DATASET, index=False)
        _raw = df
        return _raw


@lru_cache(maxsize=1)
def get_split():
    """Single, fixed, stratified 80/20 split shared by every model (fair comparison).

    The split happens on the RAW data. All imputation / scaling / encoding is
    fitted inside each model's sklearn Pipeline on the training part only.
    """
    df = load_raw()
    X = df[config.FEATURES].copy()
    y = df[config.TARGET].astype(int)
    return train_test_split(
        X, y, test_size=config.TEST_SIZE, stratify=y, random_state=config.RANDOM_STATE
    )


def _clean(v):
    if v is None:
        return None
    if isinstance(v, (float, np.floating)):
        return None if np.isnan(v) else float(v)
    if isinstance(v, (np.integer,)):
        return int(v)
    if pd.isna(v):
        return None
    return v


def overview() -> dict:
    df = load_raw()
    n = len(df)
    columns = []
    for c in df.columns:
        columns.append(
            {
                "column": c,
                "dtype": str(df[c].dtype),
                "non_null": int(df[c].notna().sum()),
                "missing": int(df[c].isna().sum()),
                "missing_pct": round(float(df[c].isna().mean() * 100), 2),
                "unique": int(df[c].nunique()),
                "role": (
                    "target" if c == config.TARGET
                    else "dropped" if c in config.DROPPED_COLUMNS
                    else "feature"
                ),
            }
        )

    def counts(col, labels=None):
        vc = df[col].value_counts(dropna=False).sort_index()
        out = []
        for k, v in vc.items():
            key = "Missing" if pd.isna(k) else (labels or {}).get(k, str(k))
            surv = df.loc[df[col].isna() if pd.isna(k) else df[col] == k, config.TARGET].mean()
            out.append({"label": key, "count": int(v), "survival_rate": round(float(surv), 4)})
        return out

    age_edges = list(range(0, 85, 5))
    age = df.dropna(subset=["Age"])
    age_hist = []
    for lo, hi in zip(age_edges[:-1], age_edges[1:]):
        m = (age["Age"] >= lo) & (age["Age"] < hi)
        age_hist.append(
            {
                "bin": f"{lo}-{hi}",
                "survived": int(age.loc[m, config.TARGET].sum()),
                "not_survived": int((age.loc[m, config.TARGET] == 0).sum()),
            }
        )

    fare_edges = [0, 10, 20, 30, 50, 75, 100, 150, 300, 600]
    fare_hist = []
    for lo, hi in zip(fare_edges[:-1], fare_edges[1:]):
        m = (df["Fare"] >= lo) & (df["Fare"] < hi)
        fare_hist.append(
            {
                "bin": f"{lo}-{hi}",
                "survived": int(df.loc[m, config.TARGET].sum()),
                "not_survived": int((df.loc[m, config.TARGET] == 0).sum()),
            }
        )

    desc = df[["Age", "SibSp", "Parch", "Fare"]].describe().round(2)
    stats = [
        {"column": c, **{k: _clean(v) for k, v in desc[c].items()}} for c in desc.columns
    ]

    from preprocessing import build_preprocessor
    tr = get_split()[0]
    encoded = len(build_preprocessor().fit(tr).get_feature_names_out())
    provenance = {
        "source_url": config.DATASET_URL,
        "source_name": "datasciencedojo/datasets - titanic.csv",
        "original_rows": n,
        "final_rows": n,
        "augmented": False,
        "note": "No extra passenger records were added. No larger, compatible and verifiable Titanic source "
                "was used, and rows are never duplicated or synthesised, so the original data is used as is.",
        "encoded_features": encoded,
        "preprocessing": [
            "Split first: stratified 80/20, random_state=%d" % config.RANDOM_STATE,
            "Age, Fare: median imputation (training data only)",
            "Embarked, Pclass, Sex: most-frequent imputation (training data only)",
            "Pclass, Sex, Embarked: one-hot encoding",
            "Age, SibSp, Parch, Fare: StandardScaler (MinMaxScaler for the two Naive Bayes variants that need non-negative input)",
            "Dropped: PassengerId, Name, Ticket, Cabin",
        ],
    }
    return {
        "provenance": provenance,
        "source": config.DATASET_URL,
        "rows": n,
        "columns_count": df.shape[1],
        "shape": [n, df.shape[1]],
        "columns": columns,
        "statistics": stats,
        "survival": counts(config.TARGET, {0: "Did not survive", 1: "Survived"}),
        "sex": counts("Sex"),
        "pclass": counts("Pclass", {1: "1st class", 2: "2nd class", 3: "3rd class"}),
        "embarked": counts("Embarked"),
        "age_hist": age_hist,
        "fare_hist": fare_hist,
        "total_missing": int(df.isna().sum().sum()),
        "features_used": config.FEATURES,
        "columns_dropped": config.DROPPED_COLUMNS,
        "train_size": len(get_split()[0]),
        "test_size": len(get_split()[1]),
    }


def preview(page: int = 1, page_size: int = 15, search: str | None = None,
            sort_by: str | None = None, descending: bool = False) -> dict:
    df = load_raw()
    if search:
        s = search.strip().lower()
        mask = pd.Series(False, index=df.index)
        for c in df.columns:
            mask |= df[c].astype(str).str.lower().str.contains(s, regex=False, na=False)
        df = df[mask]
    if sort_by and sort_by in df.columns:
        df = df.sort_values(sort_by, ascending=not descending, na_position="last")
    total = len(df)
    start = (page - 1) * page_size
    chunk = df.iloc[start:start + page_size]
    rows = [{k: _clean(v) for k, v in r.items()} for r in chunk.to_dict(orient="records")]
    return {
        "columns": list(df.columns),
        "rows": rows,
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": max(1, -(-total // page_size)),
    }
