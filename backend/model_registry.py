"""Registry of the 20 supported models. One entry per model, one shared trainer."""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Callable

import numpy as np
from sklearn.base import BaseEstimator, ClassifierMixin
from sklearn.cluster import AgglomerativeClustering, KMeans
from sklearn.discriminant_analysis import (
    LinearDiscriminantAnalysis,
    QuadraticDiscriminantAnalysis,
)
from sklearn.ensemble import (
    AdaBoostClassifier,
    ExtraTreesClassifier,
    GradientBoostingClassifier,
    HistGradientBoostingClassifier,
    RandomForestClassifier,
)
from sklearn.linear_model import (
    LinearRegression,
    LogisticRegression,
    RidgeClassifier,
    SGDClassifier,
)
from sklearn.naive_bayes import BernoulliNB, GaussianNB, MultinomialNB
from sklearn.neighbors import KNeighborsClassifier
from sklearn.neural_network import MLPClassifier
from sklearn.svm import SVC, LinearSVC
from sklearn.tree import DecisionTreeClassifier

import config

RS = config.RANDOM_STATE


class ThresholdedLinearRegression(ClassifierMixin, BaseEstimator):
    """Ordinary least squares regression adapted to binary classification.

    The regression output is a continuous *score* (not a probability). It is
    turned into a class label with `predict(...) = score >= threshold`
    (default 0.5, see config.DECISION_THRESHOLD). `predict_proba` returns the score clipped to
    [0, 1] purely so ROC / PR curves can be drawn; it is NOT a calibrated probability.
    """

    def __init__(self, threshold: float = config.DECISION_THRESHOLD):
        self.threshold = threshold

    def fit(self, X, y):
        self.classes_ = np.array([0, 1])
        self.reg_ = LinearRegression().fit(X, np.asarray(y, dtype=float))
        self.coef_ = self.reg_.coef_.reshape(1, -1)
        self.intercept_ = np.atleast_1d(self.reg_.intercept_)
        return self

    def raw_score(self, X):
        return self.reg_.predict(X)

    def predict(self, X):
        return (self.raw_score(X) >= self.threshold).astype(int)

    def predict_proba(self, X):
        s = np.clip(self.raw_score(X), 0.0, 1.0)
        return np.column_stack([1 - s, s])


@dataclass
class ModelSpec:
    key: str
    name: str
    family: str
    icon: str                      # lucide-react icon name used by the frontend
    description: str
    builder: Callable[[], BaseEstimator]
    scaler: str = "standard"       # "standard" | "minmax"
    imbalance: str | None = None   # "class_weight" | "scale_pos_weight" | None
    score_kind: str = "probability"  # probability | decision | regression_score
    notes: list[str] = field(default_factory=list)
    category: str = "supervised"   # "supervised" | "unsupervised"


_SPECS: list[ModelSpec] = [
    ModelSpec("logistic_regression", "Logistic Regression", "Linear", "TrendingUp",
              "Linear model that passes a weighted sum of features through a sigmoid to estimate survival probability.",
              lambda: LogisticRegression(max_iter=2000, class_weight="balanced", random_state=RS),
              imbalance="class_weight"),
    ModelSpec("linear_regression", "Linear Regression (threshold 0.5)", "Linear",
              "Ruler",
              "Ordinary least squares fitted to the 0/1 target. Predictions >= 0.5 are labelled Survived. This is a regression model adapted to classification.",
              lambda: ThresholdedLinearRegression(), score_kind="regression_score",
              notes=["Adapted classification evaluation: predicted values are thresholded at 0.5.",
                     "The 'probability' is the regression output clipped to [0, 1]; it is not calibrated."]),
    ModelSpec("knn", "K-Nearest Neighbors", "Instance-based", "Network",
              "Labels a passenger by majority vote among the 7 most similar passengers in the training set.",
              lambda: KNeighborsClassifier(n_neighbors=7, weights="distance")),
    ModelSpec("decision_tree", "Decision Tree", "Tree", "GitBranch",
              "A single tree of if/else splits chosen to maximise class purity. Depth is limited to reduce overfitting.",
              lambda: DecisionTreeClassifier(max_depth=5, min_samples_leaf=5, class_weight="balanced", random_state=RS),
              imbalance="class_weight"),
    ModelSpec("random_forest", "Random Forest", "Ensemble (bagging)", "Trees",
              "Averages 300 decorrelated decision trees trained on bootstrap samples.",
              lambda: RandomForestClassifier(n_estimators=300, max_depth=8, min_samples_leaf=3,
                                              class_weight="balanced", random_state=RS, n_jobs=1),
              imbalance="class_weight"),
    ModelSpec("extra_trees", "Extra Trees", "Ensemble (bagging)", "Sprout",
              "Like Random Forest but split thresholds are drawn at random, which lowers variance.",
              lambda: ExtraTreesClassifier(n_estimators=300, max_depth=8, min_samples_leaf=3,
                                            class_weight="balanced", random_state=RS, n_jobs=1),
              imbalance="class_weight"),
    ModelSpec("gradient_boosting", "Gradient Boosting", "Ensemble (boosting)", "Rocket",
              "Builds shallow trees sequentially, each one correcting the errors of the previous ones.",
              lambda: GradientBoostingClassifier(n_estimators=200, learning_rate=0.05, max_depth=3,
                                                  subsample=0.8, random_state=RS)),
    ModelSpec("hist_gradient_boosting", "HistGradientBoosting", "Ensemble (boosting)", "BarChart3",
              "Histogram-based gradient boosting; fast, and handles larger datasets well.",
              lambda: HistGradientBoostingClassifier(max_iter=200, learning_rate=0.05, max_depth=4,
                                                      class_weight="balanced", random_state=RS),
              imbalance="class_weight"),
    ModelSpec("adaboost", "AdaBoost", "Ensemble (boosting)", "Layers",
              "Combines many weak decision stumps, re-weighting passengers that were misclassified.",
              lambda: AdaBoostClassifier(n_estimators=200, learning_rate=0.5, random_state=RS)),
    ModelSpec("svm_rbf", "Support Vector Machine (RBF)", "Kernel", "Orbit",
              "Finds a maximum-margin boundary in a non-linear feature space defined by the RBF kernel.",
              lambda: SVC(kernel="rbf", C=1.0, gamma="scale", probability=True,
                          class_weight="balanced", random_state=RS),
              imbalance="class_weight",
              notes=["Probabilities come from Platt scaling (internal 5-fold CV on training data)."]),
    ModelSpec("linear_svc", "Linear Support Vector Classifier", "Linear", "Slash",
              "Maximum-margin linear classifier trained with the squared-hinge loss.",
              lambda: LinearSVC(C=1.0, max_iter=20000, class_weight="balanced", dual="auto", random_state=RS),
              imbalance="class_weight", score_kind="decision",
              notes=["No native probability output; the signed distance to the hyperplane is used as the score."]),
    ModelSpec("gaussian_nb", "Gaussian Naive Bayes", "Probabilistic", "Waves",
              "Assumes features are independent and normally distributed within each class.",
              lambda: GaussianNB()),
    ModelSpec("bernoulli_nb", "Bernoulli Naive Bayes", "Probabilistic", "ToggleLeft",
              "Naive Bayes for binary features. Inputs are min-max scaled and binarised at 0.5.",
              lambda: BernoulliNB(alpha=1.0, binarize=0.5), scaler="minmax"),
    ModelSpec("multinomial_nb", "Multinomial Naive Bayes", "Probabilistic", "Hash",
              "Naive Bayes for count-like data. Requires non-negative input, so features are min-max scaled to [0, 1].",
              lambda: MultinomialNB(alpha=1.0), scaler="minmax"),
    ModelSpec("lda", "Linear Discriminant Analysis", "Discriminant", "Split",
              "Projects data onto the direction that best separates classes, assuming a shared covariance matrix.",
              lambda: LinearDiscriminantAnalysis()),
    ModelSpec("qda", "Quadratic Discriminant Analysis", "Discriminant", "Spline",
              "Like LDA, but each class has its own covariance matrix, giving quadratic boundaries. Regularised (0.1) because one-hot columns are collinear.",
              lambda: QuadraticDiscriminantAnalysis(reg_param=0.1)),
    ModelSpec("mlp", "Multi-Layer Perceptron", "Neural network", "BrainCircuit",
              "Feed-forward neural network with two hidden layers (64 and 32 ReLU units), trained with Adam.",
              lambda: MLPClassifier(hidden_layer_sizes=(64, 32), alpha=1e-3, max_iter=1000, random_state=RS)),
    ModelSpec("sgd", "SGD Classifier", "Linear", "Shuffle",
              "Linear SVM trained incrementally with stochastic gradient descent (hinge loss, L2 penalty).",
              lambda: SGDClassifier(loss="hinge", alpha=1e-3, max_iter=2000, tol=1e-4,
                                    class_weight="balanced", random_state=RS),
              imbalance="class_weight", score_kind="decision",
              notes=["Hinge loss has no probability output; the decision function is used as the score."]),
    ModelSpec("ridge_classifier", "Ridge Classifier", "Linear", "Mountain",
              "Least squares on targets encoded as -1/+1 with L2 regularisation.",
              lambda: RidgeClassifier(alpha=1.0, class_weight="balanced", random_state=RS),
              imbalance="class_weight", score_kind="decision",
              notes=["No native probability output; the decision function is used as the score."]),
    ModelSpec("xgboost", "XGBoost", "Ensemble (boosting)", "Zap",
              "Regularised gradient boosting with second-order optimisation. Class imbalance handled via scale_pos_weight.",
              lambda: _build_xgb(), imbalance="scale_pos_weight"),
]


def _build_xgb():
    try:
        from xgboost import XGBClassifier
    except ImportError as exc:  # explicit, never silently replaced
        raise RuntimeError(
            "XGBoost is not installed. Run:  pip install xgboost  (inside the backend virtual environment) "
            "and restart the server."
        ) from exc
    return XGBClassifier(n_estimators=300, max_depth=4, learning_rate=0.05, subsample=0.8,
                         colsample_bytree=0.8, eval_metric="logloss", random_state=RS, n_jobs=1)


_UNSUPERVISED: list[ModelSpec] = [
    ModelSpec("kmeans", "K-Means Clustering", "Clustering (centroid)", "Orbit",
              "Groups passengers into k clusters by minimising distance to cluster centres. The Survived label is never used for fitting.",
              lambda k=config.DEFAULT_K: KMeans(n_clusters=k, n_init=10, random_state=RS),
              score_kind="none", category="unsupervised",
              notes=["Unsupervised: evaluated with Silhouette, Davies-Bouldin and Calinski-Harabasz, not accuracy.",
                     "Survived is shown afterwards only to describe the clusters; it is not part of training."]),
    ModelSpec("agglomerative", "Agglomerative Clustering", "Clustering (hierarchical)", "Network",
              "Bottom-up hierarchical clustering with Ward linkage: repeatedly merges the two closest clusters.",
              lambda k=config.DEFAULT_K: AgglomerativeClustering(n_clusters=k, linkage="ward"),
              score_kind="none", category="unsupervised",
              notes=["Unsupervised: evaluated with Silhouette, Davies-Bouldin and Calinski-Harabasz, not accuracy.",
                     "Agglomerative clustering cannot assign new points, so only the training set is clustered."]),
]

REGISTRY: dict[str, ModelSpec] = {s.key: s for s in _SPECS + _UNSUPERVISED}
SUPERVISED: dict[str, ModelSpec] = {k: v for k, v in REGISTRY.items() if v.category == "supervised"}
UNSUPERVISED: dict[str, ModelSpec] = {k: v for k, v in REGISTRY.items() if v.category == "unsupervised"}


def get_spec(key: str) -> ModelSpec:
    if key not in REGISTRY:
        raise KeyError(key)
    return REGISTRY[key]
