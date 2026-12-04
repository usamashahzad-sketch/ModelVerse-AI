export type Status = "idle" | "training" | "trained" | "failed";

export interface Metrics {
  accuracy: number; precision: number; recall: number; f1: number; roc_auc: number;
  avg_precision: number; train_time_s?: number; predict_time_ms?: number;
}

export type Category = "supervised" | "unsupervised";

export interface ModelSummary {
  key: string; name: string; family: string; icon: string; description: string;
  category: Category; k: number | null;
  score_kind: "probability" | "decision" | "regression_score" | "none";
  status: Status; error: string | null; metrics: (Metrics & Partial<ClusterMetrics>) | null;
  train_time_s: number | null; trained_at: string | null;
}

export interface ClusterMetrics {
  silhouette: number | null; davies_bouldin: number | null; calinski_harabasz: number | null;
  train_time_s: number; predict_time_ms: number | null; n_clusters: number; test_silhouette: number | null; inertia?: number;
}

export interface UnsupResults {
  key: string; name: string; family: string; icon: string; description: string; category: "unsupervised";
  score_kind: "none"; notes: string[]; trained_at: string;
  metrics: ClusterMetrics;
  sweep: { k: number; silhouette: number | null; davies_bouldin: number | null; calinski_harabasz: number | null; inertia?: number }[];
  points: { x: number; y: number; cluster: number; survived: number }[];
  clusters: { cluster: number; size: number; share: number; mean_age: number; mean_fare: number; mean_sibsp: number; mean_parch: number;
    pct_female: number; main_class: number; pct_first_class: number; survival_rate: number }[];
  external: { adjusted_rand_index: number; normalized_mutual_info: number; note: string };
  info: { algorithm_type: string; hyperparameters: Record<string, unknown>; train_samples: number; test_samples: number;
    n_input_features: number; n_features: number; input_features: string[]; scaler: string; split: string; k: number; evaluated_on: string };
}

export interface ReportRow { precision: number; recall: number; "f1-score": number; support: number }

export interface ImportanceItem { feature: string; value: number }
export interface Explanation {
  available: boolean; kind: "importance" | "coefficient"; method: string; note: string;
  items: ImportanceItem[]; tree_text: string | null; odds_ratios?: Record<string, number>;
}

export interface ModelResults {
  category: "supervised";
  key: string; name: string; family: string; icon: string; description: string;
  score_kind: ModelSummary["score_kind"]; notes: string[]; adapted_classification: boolean;
  trained_at: string;
  metrics: Required<Metrics>;
  train_metrics: Metrics;
  cross_validation: {
    folds: number; accuracy_mean: number; accuracy_std: number; f1_mean: number; f1_std: number;
    roc_auc_mean: number; roc_auc_std: number;
  };
  confusion_matrix: { tn: number; fp: number; fn: number; tp: number };
  classification_report: Record<string, ReportRow | number>;
  curves: {
    roc: { fpr: number; tpr: number }[];
    pr: { recall: number; precision: number }[];
    baseline_precision: number;
  };
  explanation: Explanation;
  info: {
    algorithm_type: string; hyperparameters: Record<string, unknown>; train_samples: number;
    test_samples: number; n_input_features: number; n_features: number; input_features: string[];
    scaler: string; imbalance_handling: string; threshold: number | null; split: string;
  };
}

export interface ComparisonRow {
  key: string; name: string; family: string; rank: number; accuracy: number; precision: number;
  recall: number; f1: number; roc_auc: number; train_time_s: number; cv_accuracy: number;
}
export interface Comparison {
  rows: ComparisonRow[]; trained: number; total: number;
  best: Record<string, { value: number; models: string[] }>;
}

export interface Bucket { label: string; count: number; survival_rate: number }
export interface Provenance {
  source_url: string; source_name: string; original_rows: number; final_rows: number; augmented: boolean;
  note: string; encoded_features: number; preprocessing: string[];
}
export interface DatasetOverview {
  provenance: Provenance;
  source: string; rows: number; columns_count: number; shape: [number, number];
  columns: { column: string; dtype: string; non_null: number; missing: number; missing_pct: number; unique: number; role: string }[];
  statistics: Record<string, number | string | null>[];
  survival: Bucket[]; sex: Bucket[]; pclass: Bucket[]; embarked: Bucket[];
  age_hist: { bin: string; survived: number; not_survived: number }[];
  fare_hist: { bin: string; survived: number; not_survived: number }[];
  total_missing: number; features_used: string[]; columns_dropped: string[];
  train_size: number; test_size: number;
}
export interface DatasetPreview {
  columns: string[]; rows: Record<string, string | number | null>[];
  total: number; page: number; page_size: number; pages: number;
}

export interface Activity { model: string; name: string; event: string; detail: string; time: string }
export interface BatchItem {
  key: string; name: string; status: "pending" | "running" | "completed" | "failed"; cached: boolean;
  time_s: number | null; accuracy: number | null; f1: number | null; error: string | null;
}
export interface BatchStatus {
  running: boolean; total: number; done: number; current: string | null; failed: { key: string; error: string }[];
  items: BatchItem[]; force: boolean; started_at: string | null; finished_at: string | null;
}

export interface Passenger {
  Pclass: 1 | 2 | 3; Sex: "male" | "female"; Age: number; SibSp: number; Parch: number;
  Fare: number; Embarked: "C" | "Q" | "S";
}
export interface Prediction {
  model: string; name: string; prediction: number; label: string;
  score_kind: ModelSummary["score_kind"]; probability: number | null; score: number | null; note: string | null;
}
