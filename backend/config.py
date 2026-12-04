"""Central configuration for ML Model Arena."""
import os
from pathlib import Path

try:
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).resolve().parent.parent / ".env")
    load_dotenv(Path(__file__).resolve().parent / ".env")
except ImportError:  # python-dotenv is optional
    pass

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
ARTIFACT_DIR = BASE_DIR / "saved_artifacts"
DATA_DIR.mkdir(exist_ok=True)
ARTIFACT_DIR.mkdir(exist_ok=True)

DATASET_URL = os.getenv(
    "DATASET_URL",
    "https://raw.githubusercontent.com/datasciencedojo/datasets/master/titanic.csv",
)
LOCAL_DATASET = DATA_DIR / "titanic.csv"

TARGET = "Survived"
NUMERIC_FEATURES = ["Age", "SibSp", "Parch", "Fare"]
CATEGORICAL_FEATURES = ["Pclass", "Sex", "Embarked"]
FEATURES = ["Pclass", "Sex", "Age", "SibSp", "Parch", "Fare", "Embarked"]
DROPPED_COLUMNS = ["PassengerId", "Name", "Ticket", "Cabin"]

RANDOM_STATE = int(os.getenv("RANDOM_STATE", "42"))
TEST_SIZE = 0.20
CV_FOLDS = 5
DECISION_THRESHOLD = 0.5

# Bump when training/evaluation logic changes so stale artifacts are ignored.
ARTIFACT_VERSION = 2

CORS_ORIGINS = [
    o.strip()
    for o in os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if o.strip()
]

DEFAULT_K = 2          # default number of clusters for unsupervised models
K_RANGE = range(2, 9)  # k values swept for the elbow / silhouette curves
