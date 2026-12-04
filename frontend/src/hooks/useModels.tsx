import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, type AnyResults } from "../services/api";
import type { BatchStatus, ModelSummary } from "../types";
import { useToast } from "./useToast";

interface ModelsCtx {
  models: ModelSummary[];
  supervised: ModelSummary[];
  unsupervised: ModelSummary[];
  loading: boolean;
  error: string | null;
  /** Latest batch ("Train All") status straight from the backend, or null if none has run. */
  batch: BatchStatus | null;
  refresh: () => Promise<void>;
  /** Trains only this model (or returns the cached result). Concurrent calls for one key share one request. */
  ensureTrained: (key: string, force?: boolean, k?: number) => Promise<AnyResults>;
  trainAll: (force?: boolean) => Promise<void>;
  isTraining: (key: string) => boolean;
}

const Ctx = createContext<ModelsCtx | null>(null);

export function ModelsProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const [models, setModels] = useState<ModelSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [batch, setBatch] = useState<BatchStatus | null>(null);
  const [training, setTraining] = useState<Set<string>>(new Set());
  const inflight = useRef(new Map<string, Promise<AnyResults>>());
  const cache = useRef(new Map<string, AnyResults>());
  const poller = useRef<ReturnType<typeof setInterval> | null>(null);

  const refresh = useCallback(async () => {
    try { setModels(await api.models()); setError(null); }
    catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, []);

  const poll = useCallback(() => {
    if (poller.current) return;
    poller.current = setInterval(async () => {
      const s = await api.batchStatus().catch(() => null);
      if (!s) return;
      setBatch(s);
      refresh();
      if (!s.running) {
        clearInterval(poller.current!); poller.current = null;
        cache.current.clear();
        if (s.failed.length) toast("error", `${s.failed.length} model(s) failed. See the Train All page for details.`);
        else toast("success", "All 20 supervised models are trained.");
      }
    }, 700);
  }, [refresh, toast]);

  useEffect(() => {
    refresh();
    // Resume watching a batch that is already running (e.g. after a page reload)
    api.batchStatus().then((s) => { if (s.total) setBatch(s); if (s.running) poll(); }).catch(() => {});
    return () => { if (poller.current) clearInterval(poller.current); };
  }, [refresh, poll]);

  const ensureTrained = useCallback((key: string, force = false, k?: number) => {
    const ck = `${key}:${k ?? ""}`;
    if (!force && cache.current.has(ck)) return Promise.resolve(cache.current.get(ck)!);
    const existing = inflight.current.get(key);
    if (existing) return existing;
    setTraining((s) => new Set(s).add(key));
    const p = (async () => {
      try {
        const res = await api.train(key, force, k); // returns the cached result instantly if already trained
        cache.current.set(ck, res);
        return res;
      } finally {
        inflight.current.delete(key);
        setTraining((s) => { const n = new Set(s); n.delete(key); return n; });
        refresh();
      }
    })();
    inflight.current.set(key, p);
    return p;
  }, [refresh]);

  const trainAll = useCallback(async (force = false) => {
    try {
      const st = await api.trainAll(force);
      setBatch(st);
      cache.current.clear();
      if (st.running) poll();
      else { refresh(); toast("info", "All 20 supervised models are already trained. Tick 'Retrain from scratch' to run them again."); }
    } catch (e) { toast("error", (e as Error).message); }
  }, [poll, refresh, toast]);

  const value = useMemo<ModelsCtx>(() => ({
    models, supervised: models.filter((m) => m.category === "supervised"), unsupervised: models.filter((m) => m.category === "unsupervised"),
    loading, error, batch, refresh, ensureTrained, trainAll,
    isTraining: (k) => training.has(k) || models.find((m) => m.key === k)?.status === "training",
  }), [models, loading, error, batch, refresh, ensureTrained, trainAll, training]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useModels() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useModels must be used inside ModelsProvider");
  return c;
}
