import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { CheckCircle2, Layers, Play, XCircle } from "lucide-react";
import { api } from "../services/api";
import { useModels } from "../hooks/useModels";
import { useToast } from "../hooks/useToast";
import type { Passenger, Prediction } from "../types";
import { Card, EmptyState, PageHeader, Spinner, pct } from "../components/ui";

const DEFAULT: Passenger = { Pclass: 1, Sex: "female", Age: 29, SibSp: 0, Parch: 0, Fare: 80, Embarked: "C" };

export default function Playground() {
  const { models, ensureTrained } = useModels();
  const toast = useToast();
  const loc = useLocation();
  const trained = useMemo(() => models.filter((m) => m.status === "trained" && m.category === "supervised"), [models]);
  const [model, setModel] = useState<string>((loc.state as { model?: string } | null)?.model ?? "");
  const [p, setP] = useState<Passenger>(DEFAULT);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Prediction | null>(null);
  const [all, setAll] = useState<Prediction[] | null>(null);

  useEffect(() => { if (!model && trained.length) setModel(trained[0].key); }, [trained, model]);
  const set = <K extends keyof Passenger>(k: K, v: Passenger[K]) => { setP((x) => ({ ...x, [k]: v })); setResult(null); setAll(null); };
  const num = (v: string, fallback = 0) => (v === "" || Number.isNaN(Number(v)) ? fallback : Number(v));
  const invalid = p.Age < 0 || p.Age > 100 || p.Fare < 0 || p.SibSp < 0 || p.Parch < 0;

  const predict = async () => {
    setBusy(true); setAll(null);
    try { setResult(await api.predict(model, p)); } catch (e) { toast("error", (e as Error).message); } finally { setBusy(false); }
  };
  const predictAll = async () => {
    setBusy(true); setResult(null);
    try { setAll(await Promise.all(trained.map((m) => api.predict(m.key, p)))); } catch (e) { toast("error", (e as Error).message); } finally { setBusy(false); }
  };
  const trainFirst = async () => { setBusy(true); try { const r = await ensureTrained("logistic_regression"); setModel(r.key); toast("success", "Logistic Regression trained."); } catch (e) { toast("error", (e as Error).message); } finally { setBusy(false); } };

  if (models.length && trained.length === 0)
    return (<><PageHeader title="Prediction playground" /><EmptyState title="Train a model first" text="Predictions come from a fitted supervised model. Train one here, or open any supervised model."
      action={<button className="btn-primary" onClick={trainFirst} disabled={busy}>{busy ? <Spinner /> : <Play size={16} />}Train Logistic Regression</button>} /></>);

  const field = (label: string, children: React.ReactNode) => <div><label className="label">{label}</label>{children}</div>;
  const survived = result?.prediction === 1;

  return (
    <>
      <PageHeader title="Prediction playground" subtitle="Describe a passenger. The values go through the same imputation, scaling and encoding pipeline that the model was trained with." />
      <div className="grid gap-5 lg:grid-cols-5">
        <Card title="Passenger" className="lg:col-span-3">
          <div className="grid gap-4 sm:grid-cols-2">
            {field("Model", <select className="input" value={model} onChange={(e) => { setModel(e.target.value); setResult(null); }}>
              {trained.map((m) => <option key={m.key} value={m.key}>{m.name}</option>)}</select>)}
            {field("Passenger class", <select className="input" value={p.Pclass} onChange={(e) => set("Pclass", Number(e.target.value) as Passenger["Pclass"])}>
              <option value={1}>1st class</option><option value={2}>2nd class</option><option value={3}>3rd class</option></select>)}
            {field("Gender", <div className="grid grid-cols-2 gap-2">{(["female", "male"] as const).map((s) => (
              <button key={s} type="button" onClick={() => set("Sex", s)} aria-pressed={p.Sex === s}
                className={`rounded-xl border px-3 py-2.5 text-sm font-medium capitalize transition-colors ${p.Sex === s ? "border-accent-cyan/60 bg-accent-cyan/10 text-white" : "border-white/10 text-slate-400 hover:bg-white/5"}`}>{s}</button>))}</div>)}
            {field("Embarked port", <select className="input" value={p.Embarked} onChange={(e) => set("Embarked", e.target.value as Passenger["Embarked"])}>
              <option value="C">Cherbourg</option><option value="Q">Queenstown</option><option value="S">Southampton</option></select>)}
            {field(`Age: ${p.Age} years`, <input type="range" min={0} max={80} step={1} value={p.Age} onChange={(e) => set("Age", num(e.target.value))} className="h-10 w-full accent-[#38d6f5]" />)}
            {field("Fare (£)", <input className="input" type="number" min={0} max={600} step="0.5" value={p.Fare} onChange={(e) => set("Fare", num(e.target.value))} />)}
            {field("Siblings / spouses aboard", <input className="input" type="number" min={0} max={10} value={p.SibSp} onChange={(e) => set("SibSp", Math.round(num(e.target.value)))} />)}
            {field("Parents / children aboard", <input className="input" type="number" min={0} max={10} value={p.Parch} onChange={(e) => set("Parch", Math.round(num(e.target.value)))} />)}
          </div>
          {invalid && <p className="mt-4 text-sm text-rose-300">Check the values: age must be 0-100, and fare and family counts cannot be negative.</p>}
          <div className="mt-6 flex flex-wrap gap-3">
            <button className="btn-primary" onClick={predict} disabled={busy || invalid || !model}>{busy && !all ? <Spinner /> : <Play size={16} />}Predict</button>
            <button className="btn-ghost" onClick={predictAll} disabled={busy || invalid}><Layers size={16} />Ask all {trained.length} trained models</button>
            <button className="btn-ghost" onClick={() => { setP(DEFAULT); setResult(null); setAll(null); }}>Reset</button>
          </div>
        </Card>

        <div className="space-y-5 lg:col-span-2">
          <Card title="Prediction">
            {!result && !all && <p className="py-10 text-center text-sm text-slate-500">Choose a model and press Predict.</p>}
            {result && (
              <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="py-2 text-center">
                {survived ? <CheckCircle2 size={44} className="mx-auto text-emerald-400" /> : <XCircle size={44} className="mx-auto text-rose-400" />}
                <div className={`mt-3 text-2xl font-bold ${survived ? "text-emerald-300" : "text-rose-300"}`}>{result.label}</div>
                <Link to={`/models/${result.model}`} className="text-sm text-slate-400 hover:text-accent-cyan">{result.name}</Link>
                {result.probability !== null && (
                  <div className="mt-5 text-left">
                    <div className="mb-1.5 flex justify-between text-sm"><span className="text-slate-400">{result.score_kind === "probability" ? "Probability of survival" : "Clipped score"}</span><span className="font-semibold text-white">{pct(result.probability)}</span></div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-white/10"><motion.div className={`h-full rounded-full ${survived ? "bg-emerald-400" : "bg-rose-400"}`} initial={{ width: 0 }} animate={{ width: `${result.probability * 100}%` }} /></div>
                  </div>)}
                {result.score !== null && <p className="mt-4 text-sm text-slate-300">Raw score: <b>{result.score}</b></p>}
                {result.note && <p className="mt-3 rounded-lg bg-white/[0.05] p-3 text-left text-xs leading-relaxed text-slate-400">{result.note}</p>}
              </motion.div>)}
            {all && (
              <ul className="space-y-1.5">{all.map((r) => (
                <li key={r.model} className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-white/[0.04]">
                  {r.prediction === 1 ? <CheckCircle2 size={16} className="shrink-0 text-emerald-400" /> : <XCircle size={16} className="shrink-0 text-rose-400" />}
                  <span className="min-w-0 flex-1 truncate text-slate-200">{r.name.replace(" (threshold 0.5)", "")}</span>
                  <span className="text-xs text-slate-400">{r.probability !== null && r.score_kind === "probability" ? pct(r.probability, 0) : "score " + r.score}</span>
                </li>))}
                <li className="border-t border-white/[0.07] pt-3 text-xs text-slate-400">{all.filter((a) => a.prediction === 1).length} of {all.length} models predict survival.</li></ul>)}
          </Card>
        </div>
      </div>
    </>
  );
}
