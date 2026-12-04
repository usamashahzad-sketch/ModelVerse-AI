import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Play, RotateCcw, Search } from "lucide-react";
import { useModels } from "../hooks/useModels";
import { Card, CategoryBadge, EmptyState, PageHeader, Skeleton, Spinner, StatusDot, pct } from "../components/ui";
import { ModelIcon } from "../components/ModelIcon";
import type { ModelSummary } from "../types";

export function ModelCard({ m }: { m: ModelSummary }) {
  const { isTraining } = useModels();
  const busy = isTraining(m.key);
  const done = m.status === "trained";
  const sup = m.category === "supervised";
  return (
    <div className="glass glass-hover flex min-w-0 flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-accent-blue/25 to-accent-cyan/10 text-accent-cyan ring-1 ring-white/10"><ModelIcon name={m.icon} size={19} /></div>
        <CategoryBadge category={m.category} size="sm" />
      </div>
      <h3 className="mt-3 font-display text-[0.95rem] font-semibold text-white">{m.name}</h3>
      <p className="mt-1 line-clamp-2 min-h-[2.6rem] text-[13px] leading-relaxed text-slate-400">{m.description}</p>
      <div className="mt-3 flex min-h-[1.5rem] flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
        {busy ? <span className="flex items-center gap-2 text-amber-300"><Spinner size={12} />Training</span>
          : done && m.metrics ? (sup ? <>
              <span>Accuracy <b className="text-accent-cyan">{pct(m.metrics.accuracy)}</b></span><span>F1 <b className="text-slate-200">{m.metrics.f1?.toFixed(3)}</b></span><span>AUC <b className="text-slate-200">{m.metrics.roc_auc?.toFixed(3)}</b></span></> : <>
              <span>Silhouette <b className="text-accent-cyan">{m.metrics.silhouette?.toFixed(3)}</b></span><span>k <b className="text-slate-200">{m.metrics.n_clusters}</b></span></>)
          : m.status === "failed" ? <span className="text-rose-300">{m.error}</span>
          : <span className="flex items-center gap-2"><StatusDot status={m.status} />Not trained yet</span>}
      </div>
      <div className="mt-4 flex gap-2">
        <Link to={`/models/${m.key}`} className={`${done ? "btn-ghost" : "btn-primary"} flex-1 !py-2`}>
          {busy ? <Spinner /> : done ? <ArrowRight size={15} /> : <Play size={15} />}{busy ? "Training" : done ? "View results" : "Train model"}</Link>
        {done && <Link to={`/models/${m.key}`} state={{ retrain: true }} className="btn-ghost !px-3 !py-2" title="Retrain only this model" aria-label={`Retrain ${m.name}`}><RotateCcw size={15} /></Link>}
      </div>
    </div>
  );
}

export default function Supervised() {
  const { supervised, loading, batch } = useModels();
  const [q, setQ] = useState("");
  const list = useMemo(() => supervised.filter((m) => `${m.name} ${m.family}`.toLowerCase().includes(q.toLowerCase())), [supervised, q]);
  const families = useMemo(() => [...new Set(list.map((m) => m.family))], [list]);
  const n = supervised.filter((m) => m.status === "trained").length;

  return (
    <>
      <PageHeader title="Supervised learning" subtitle="Twenty classifiers learn from the Survived label. Each one can be trained on its own; training one never touches the others."
        actions={<Link to="/train-all" className="btn-primary">{batch?.running ? <Spinner /> : <Play size={16} />}Train all 20 models</Link>} />
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <div className="relative w-full max-w-md"><Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <input className="input !pl-10" placeholder="Search by name or family" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <span className="text-sm text-slate-400">{n} of {supervised.length || 20} trained</span>
      </div>
      {loading && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 9 }).map((_, i) => <Skeleton key={i} className="h-52" />)}</div>}
      {!loading && list.length === 0 && <EmptyState title="No models found" text={`Nothing matches "${q}". Try a family such as boosting, linear or tree.`} />}
      <div className="space-y-8">
        {families.map((f) => (
          <div key={f}><h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">{f}</h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{list.filter((m) => m.family === f).map((m) => <ModelCard key={m.key} m={m} />)}</div></div>))}
      </div>
    </>
  );
}
