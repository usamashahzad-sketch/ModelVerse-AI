import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { AlertTriangle, Clock, RefreshCw, Sparkles, Timer } from "lucide-react";
import { useModels } from "../hooks/useModels";
import { useToast } from "../hooks/useToast";
import type { ModelResults, ReportRow } from "../types";
import type { AnyResults } from "../services/api";
import { UnsupervisedView } from "./UnsupervisedView";
import { Card, CategoryBadge, ErrorState, METRIC_TIPS, PageHeader, Skeleton, Spinner, Stat, fmtTime, num, pct } from "../components/ui";
import { ConfusionMatrix } from "../components/ConfusionMatrix";
import { ModelIcon } from "../components/ModelIcon";
import { PrChart, RocChart } from "../charts/CurveCharts";
import { ImportanceChart, TrainTestChart } from "../charts/ModelCharts";

function TrainingScreen({ name, description, elapsed }: { name: string; description: string; elapsed: number }) {
  return (
    <div className="glass mx-auto mt-8 max-w-xl p-8 text-center">
      <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-blue/15">
        <Spinner size={26} />
      </div>
      <h2 className="text-lg font-bold text-white">Training {name}</h2>
      <p className="mt-1 text-sm text-slate-400">{description}</p>
      <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-white/10">
        <motion.div className="h-full w-1/3 rounded-full bg-accent-cyan" animate={{ x: ["-100%", "300%"] }} transition={{ repeat: Infinity, duration: 1.4, ease: "easeInOut" }} />
      </div>
      <p className="mt-4 text-xs leading-relaxed text-slate-500">
        The backend is cross-validating on the training set, fitting the full pipeline, then scoring the held-out test set. Elapsed: {elapsed}s
      </p>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-7">{Array.from({ length: 7 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
      <div className="grid gap-5 lg:grid-cols-2"><Skeleton className="h-80" /><Skeleton className="h-80" /></div>
    </div>
  );
}

export default function ModelDetail() {
  const { key = "" } = useParams();
  const { models, ensureTrained, isTraining } = useModels();
  const toast = useToast();
  const loc = useLocation();
  const [res, setRes] = useState<AnyResults | null>(null);
  const [kValue, setKValue] = useState<number | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [nonce, setNonce] = useState(0);
  const [force, setForce] = useState<boolean>(!!(loc.state as { retrain?: boolean } | null)?.retrain);
  const summary = models.find((m) => m.key === key);

  useEffect(() => {
    let cancelled = false;
    setRes(null); setError(null); setElapsed(0);
    const started = Date.now();
    const tick = setInterval(() => setElapsed(Math.round((Date.now() - started) / 1000)), 500);
    ensureTrained(key, force, kValue)
      .then((r) => { if (!cancelled) { setRes(r); if (force) toast("success", `${r.name} retrained.`); } })
      .catch((e: Error) => { if (!cancelled) { setError(e.message); toast("error", e.message); } })
      .finally(() => { clearInterval(tick); setForce(false); });
    return () => { cancelled = true; clearInterval(tick); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, nonce]);

  const name = res?.name ?? summary?.name ?? key;
  const retrain = (k?: number) => { setForce(true); if (k) setKValue(k); setNonce((n) => n + 1); };

  const header = (
    <PageHeader title={name}
      subtitle={res?.description ?? summary?.description}
      actions={res && (
        <>
          {res.category === "supervised" && <Link to="/playground" state={{ model: key }} className="btn-ghost"><Sparkles size={16} />Try in playground</Link>}
          <button className="btn-ghost" onClick={() => retrain()} disabled={isTraining(key)}><RefreshCw size={16} />Retrain</button>
        </>
      )} />
  );

  if (!summary && models.length > 0) return <ErrorState title="Unknown model" message={`There is no model called "${key}". Pick one from the sidebar.`} />;
  if (error) return <>{header}<ErrorState title={`${name} could not be trained`} message={error} onRetry={() => retrain()} /></>;
  if (!res) return <>{header}{summary && <TrainingScreen name={name} description={summary.description} elapsed={elapsed} />}{!summary && <DetailSkeleton />}</>;

  if (res.category === "unsupervised")
    return <UnsupervisedView res={res} header={header} onRefit={(k) => retrain(k)} busy={isTraining(key)} />;

  const m = res.metrics;
  const cm = res.confusion_matrix;
  const rep = res.classification_report;
  const rows: [string, ReportRow][] = [
    ["Did not survive (0)", rep["Did not survive"] as ReportRow],
    ["Survived (1)", rep["Survived"] as ReportRow],
    ["Macro average", rep["macro avg"] as ReportRow],
    ["Weighted average", rep["weighted avg"] as ReportRow],
  ];
  const ex = res.explanation;
  const gap = res.train_metrics.accuracy - m.accuracy;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/[0.06]"><ModelIcon name={res.icon} size={15} /></span>
        <CategoryBadge category="supervised" /><span>{res.family}</span><span className="text-slate-600">/</span>
        <span className="flex items-center gap-1.5 text-emerald-400"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />Trained</span>
      </div>
      {header}

      {(res.adapted_classification || res.notes.length > 0) && (
        <div className="flex gap-3 rounded-xl border border-amber-300/20 bg-amber-300/[0.06] p-4 text-sm text-amber-100">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-300" />
          <ul className="space-y-1">{res.notes.map((n) => <li key={n}>{n}</li>)}</ul>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-7">
        <Stat label="Accuracy" value={pct(m.accuracy)} tip={METRIC_TIPS.accuracy} accent />
        <Stat label="Precision" value={pct(m.precision)} tip={METRIC_TIPS.precision} />
        <Stat label="Recall" value={pct(m.recall)} tip={METRIC_TIPS.recall} />
        <Stat label="F1 score" value={num(m.f1)} tip={METRIC_TIPS.f1} />
        <Stat label="ROC-AUC" value={num(m.roc_auc)} tip={METRIC_TIPS.roc_auc} />
        <Stat label="Training time" value={fmtTime(m.train_time_s)} tip={METRIC_TIPS.train_time} />
        <Stat label="Prediction time" value={`${m.predict_time_ms.toFixed(1)} ms`} tip={METRIC_TIPS.predict_time} hint={`${res.info.test_samples} passengers`} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Confusion matrix" tip="Counts of test-set passengers by actual vs predicted outcome. 'Survived' is the positive class.">
          <ConfusionMatrix {...cm} />
        </Card>
        <Card title="Classification report" tip="Per-class precision, recall and F1. Support is the number of test passengers in that class.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px]">
              <thead><tr className="border-b border-white/[0.07]"><th className="th">Class</th><th className="th text-right">Precision</th><th className="th text-right">Recall</th><th className="th text-right">F1</th><th className="th text-right">Support</th></tr></thead>
              <tbody>
                {rows.map(([label, r]) => (
                  <tr key={label} className="border-b border-white/[0.04] last:border-0">
                    <td className="td font-medium">{label}</td>
                    <td className="td text-right">{num(r.precision)}</td><td className="td text-right">{num(r.recall)}</td>
                    <td className="td text-right">{num(r["f1-score"])}</td><td className="td text-right text-slate-400">{r.support}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm text-slate-400">Overall accuracy: <span className="font-semibold text-slate-200">{pct(rep["accuracy"] as number, 2)}</span> on {res.info.test_samples} test passengers.</p>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="ROC curve" tip={METRIC_TIPS.roc_auc}>
          <RocChart data={res.curves.roc} auc={m.roc_auc} />
          {res.score_kind !== "probability" && <p className="mt-2 text-xs text-slate-500">Curve built from {res.score_kind === "decision" ? "the decision function" : "the clipped regression score"} rather than a probability.</p>}
        </Card>
        <Card title="Precision-recall curve" tip="Precision at every recall level as the score threshold varies. The dashed line is a model with no skill (survivor share of the test set).">
          <PrChart data={res.curves.pr} baseline={res.curves.baseline_precision} ap={m.avg_precision} />
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Training vs testing performance" tip="A large gap between the two suggests overfitting.">
          <TrainTestChart train={res.train_metrics} test={m} />
          <p className="mt-2 text-sm text-slate-400">
            Accuracy gap: <span className={`font-semibold ${gap > 0.1 ? "text-amber-300" : "text-slate-200"}`}>{(gap * 100).toFixed(1)} points</span>
            {gap > 0.1 ? " (noticeable overfitting)" : gap < -0.02 ? " (test score is higher; typical for small test sets)" : " (small)"}.
          </p>
        </Card>
        <Card title={`${res.cross_validation.folds}-fold cross-validation`} tip={METRIC_TIPS.cv}>
          <div className="space-y-4">
            {([["Accuracy", res.cross_validation.accuracy_mean, res.cross_validation.accuracy_std],
               ["F1 score", res.cross_validation.f1_mean, res.cross_validation.f1_std],
               ["ROC-AUC", res.cross_validation.roc_auc_mean, res.cross_validation.roc_auc_std]] as const).map(([l, mean, sd]) => (
              <div key={l}>
                <div className="mb-1.5 flex justify-between text-sm"><span className="text-slate-300">{l}</span><span className="font-semibold text-white">{mean.toFixed(3)} <span className="font-normal text-slate-500">± {sd.toFixed(3)}</span></span></div>
                <div className="h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-accent-blue" style={{ width: `${mean * 100}%` }} /></div>
              </div>
            ))}
          </div>
          <p className="mt-5 text-sm leading-relaxed text-slate-400">Computed on the {res.info.train_samples} training passengers only. The preprocessing pipeline is refitted inside every fold, so no information leaks from validation folds.</p>
        </Card>
      </div>

      <Card title={ex.kind === "coefficient" ? "Coefficients" : "Feature importance"} tip={ex.note}
        right={<span className="rounded-full bg-white/[0.06] px-3 py-1 text-xs text-slate-300">{ex.method}</span>}>
        <ImportanceChart items={ex.items} signed={ex.kind === "coefficient"} />
        <p className="mt-2 text-sm text-slate-400">{ex.note}</p>
        {ex.odds_ratios && (
          <div className="mt-4 flex flex-wrap gap-2">
            {Object.entries(ex.odds_ratios).sort((a, b) => Math.abs(Math.log(b[1])) - Math.abs(Math.log(a[1]))).slice(0, 8).map(([f, v]) => (
              <span key={f} className="glass-inset px-3 py-1.5 text-xs text-slate-300">{f}: odds ×{v.toFixed(2)}</span>
            ))}
          </div>
        )}
        {ex.tree_text && (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-medium text-accent-cyan">Top of the learned tree (depth 3)</summary>
            <pre className="mt-2 overflow-x-auto rounded-xl bg-ink-900/80 p-4 text-xs leading-relaxed text-slate-300">{ex.tree_text}</pre>
          </details>
        )}
      </Card>

      <Card title="Model information">
        <div className="grid gap-6 lg:grid-cols-2">
          <dl className="space-y-3 text-sm">
            {[
              ["Model", res.name], ["Algorithm type", res.info.algorithm_type],
              ["Training samples", res.info.train_samples], ["Testing samples", res.info.test_samples],
              ["Features (after encoding)", `${res.info.n_features} (from ${res.info.n_input_features} columns)`],
              ["Scaling", res.info.scaler], ["Class imbalance", res.info.imbalance_handling],
              ["Split", res.info.split], ["Decision threshold", res.info.threshold ?? "Model default"],
              ["Training status", "Trained"],
              ["Last trained", new Date(res.trained_at).toLocaleString()],
            ].map(([k, v]) => (
              <div key={String(k)} className="flex justify-between gap-4 border-b border-white/[0.05] pb-2">
                <dt className="text-slate-400">{k}</dt><dd className="text-right font-medium text-slate-100">{String(v)}</dd>
              </div>
            ))}
          </dl>
          <div>
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-200"><Clock size={14} /> Hyperparameters</h3>
            <div className="max-h-[360px] overflow-y-auto rounded-xl bg-ink-900/60 p-3">
              {Object.entries(res.info.hyperparameters).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-white/[0.04] py-1.5 text-xs last:border-0">
                  <span className="text-slate-400">{k}</span><span className="break-all text-right text-slate-200">{JSON.stringify(v)}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500"><Timer size={12} />Input columns: {res.info.input_features.join(", ")}</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
