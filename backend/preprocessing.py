"""Leak-free preprocessing built from scikit-learn transformers.

The returned ColumnTransformer is placed INSIDE each model's Pipeline, so every
statistic (median, most-frequent value, scaling parameters, category list) is
learned from the training fold only.
"""
from __future__ import annotations

from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import MinMaxScaler, OneHotEncoder, StandardScaler

import config


def build_preprocessor(scaler: str = "standard") -> ColumnTransformer:
    """scaler='standard' -> StandardScaler (default).
    scaler='minmax'   -> MinMaxScaler, needed by MultinomialNB (non-negative input)
                          and used for BernoulliNB (so a 0.5 binarisation threshold is meaningful).
    """
    scale = StandardScaler() if scaler == "standard" else MinMaxScaler()
    numeric = Pipeline(
        [("impute", SimpleImputer(strategy="median")), ("scale", scale)]
    )
    categorical = Pipeline(
        [
            ("impute", SimpleImputer(strategy="most_frequent")),
            ("onehot", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
        ]
    )
    return ColumnTransformer(
        [
            ("num", numeric, config.NUMERIC_FEATURES),
            ("cat", categorical, config.CATEGORICAL_FEATURES),
        ],
        sparse_threshold=0.0,
        verbose_feature_names_out=True,
    )


def clean_feature_names(names) -> list[str]:
    out = []
    for n in names:
        n = n.replace("num__", "").replace("cat__", "")
        out.append(n.replace("_", " = ", 1) if n.split("_")[0] in config.CATEGORICAL_FEATURES else n)
    return out
