import type {
  Activity, BatchStatus, Comparison, DatasetOverview, DatasetPreview, ModelResults,
  ModelSummary, Passenger, Prediction, UnsupResults,
} from "../types";

const BASE = import.meta.env.VITE_API_URL ?? "";

export type AnyResults = ModelResults | UnsupResults;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      headers: { "Content-Type": "application/json" },
      ...init,
    });
  } catch {
    throw new ApiError(
      "Cannot reach the backend. Start it from the backend folder with: uvicorn main:app --port 8000", 0,
    );
  }
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (typeof body.detail === "string") detail = body.detail;
      else if (Array.isArray(body.detail))
        detail = body.detail.map((d: { loc: string[]; msg: string }) => `${d.loc.slice(1).join(".")}: ${d.msg}`).join("; ");
    } catch { /* non-JSON error body */ }
    throw new ApiError(detail, res.status);
  }
  return res.json() as Promise<T>;
}

const qs = (o: Record<string, string | number | boolean | undefined>) =>
  Object.entries(o).filter(([, v]) => v !== undefined && v !== "")
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join("&");

export const api = {
  health: () => request<{ status: string; xgboost: string }>("/api/health"),
  overview: () => request<DatasetOverview>("/api/dataset/overview"),
  preview: (p: { page: number; page_size: number; search?: string; sort_by?: string; descending?: boolean }) =>
    request<DatasetPreview>(`/api/dataset/preview?${qs(p)}`),
  models: () => request<ModelSummary[]>("/api/models"),
  train: (key: string, force = false, k?: number) =>
    request<AnyResults>(`/api/models/${key}/train?force=${force}${k ? `&k=${k}` : ""}`, { method: "POST" }),
  results: (key: string) => request<AnyResults>(`/api/models/${key}/results`),
  trainAll: (force = false) => request<BatchStatus>(`/api/models/train-all?force=${force}`, { method: "POST" }),
  batchStatus: () => request<BatchStatus>("/api/models/train-all/status"),
  comparison: () => request<Comparison>("/api/comparison"),
  activity: () => request<Activity[]>("/api/activity"),
  predict: (model: string, passenger: Passenger) =>
    request<Prediction>("/api/predict", { method: "POST", body: JSON.stringify({ model, passenger }) }),
};
