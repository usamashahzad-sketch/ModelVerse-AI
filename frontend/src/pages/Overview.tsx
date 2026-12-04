import { Link } from "react-router-dom";
import { Boxes, CheckCircle2, Database, Layers, Play, Trophy } from "lucide-react";
import { api } from "../services/api";
import { useAsync } from "../hooks/useAsync";
import { useModels } from "../hooks/useModels";
import { Card, CategoryBadge, EmptyState, ErrorState, PageHeader, Skeleton, Spinner, Stat, fmtTime, num, pct } from "../components/ui";
import { MetricBars } from "../charts/CompareCharts";

const ago = (iso: string) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
};

function StatusBar({ label, items }: { label: string; items: { status: string }[] }) {
  const n = (s: string) => items.filter((i) => i.status === s).length;
  const tot = Math.max(items.length, 1);
  const seg = [["trained", "bg-emerald-400", "Trained"], ["training", "bg-amber-400", "Training"], ["failed", "bg-rose-400", "Failed"], ["idle", "bg-white/15", "Not trained"]] as const;
  return (
    <div>
      <div className="mb-2 flex justify-between text-sm"><span className="font-medium text-slate-200">{label}</span><span className="text-slate-400">{n("trained")} / {items.length} trained</span></div>
      <div className="flex h-3 overflow-hidden rounded-full bg-white/[0.06]">{seg.map(([s, c]) => n(s) > 0 && <div key={s} className={`${c} transition-all duration-500`} style={{ width: `${(n(s) / tot) * 100}%` }} title={`${n(s)} ${s}`} />)}</div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">{seg.map(([s, c, t]) => <span key={s} className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${c}`} />{t} {n(s)}</span>)}</div>
    </div>
  );
}

export default function Overview() {
  const { models, supervised, unsupervised, trainAll, batch, error, isTraining } = useModels();
  const trained = models.filter((m) => m.status === "trained").length;
  const supTrained = supervised.filter((m) => m.status === "trained").length;
  const ds = useAsync(() => api.overview(), []);
  const cmp = useAsync(() => api.comparison(), [supTrained]);
  const act = useAsync(() => api.activity(), [trained]);

  if (error && !models.length) return <ErrorState title="Backend not reachable" message={error} />;
  const top = cmp.data?.rows[0];
  const latest = act.data?.[0];
  const running = !!batch?.running;

  return (
    <>
      <PageHeader title="Overview" subtitle="Twenty supervised classifiers and two clustering models on the Titanic passengers, trained on a backend with one fixed stratified split."
        actions={<Link to="/train-all" className="btn-primary">{running ? <Spinner /> : <Play size={16} />}{running ? "Training in progress" : "Train all 20 models"}</Link>} />

      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Dataset records" value={ds.data?.rows.toLocaleString() ?? "-"} icon={<Database size={16} />} hint="Original data only" />
        <Stat label="Features" value={ds.data ? ds.data.features_used.length : "-"} icon={<Layers size={16} />} hint={ds.data ? `${ds.data.provenance.encoded_features} after encoding` : undefined} />
        <Stat label="Total models" value={models.length || 22} icon={<Boxes size={16} />} hint={`${supervised.length} sup. + ${unsupervised.length} unsup.`} />
        <Stat label="Trained models" value={`${trained} / ${models.length || 22}`} icon={<CheckCircle2 size={16} />} />
        <Stat label="Best model" accent value={top ? pct(top.accuracy) : "-"} icon={<Trophy size={16} />} hint={top ? `${top.name} (accuracy)` : "Train models to see"} />
        <Stat label="Latest training" value={latest ? ago(latest.time) : "-"} hint={latest ? `${latest.name}${latest.event === "failed" ? " (failed)" : ""}` : "No activity yet"} />
      </div>

      {supTrained === 0 && !cmp.loading && !running ? (
        <EmptyState title="No supervised models trained yet" text="Train all 20 in one go (about 25 seconds, with live progress), or open a single model and train just that one."
          action={<div className="flex flex-wrap justify-center gap-3"><Link to="/train-all" className="btn-primary"><Play size={16} />Train all 20 models</Link><Link to="/supervised" className="btn-ghost">Train individually</Link></div>} />
      ) : (
        <div className="grid gap-5 xl:grid-cols-3">
          <Card title="Test accuracy by supervised model" className="xl:col-span-2" tip="Held-out test-set accuracy of every trained supervised model, best first. Clustering models are not included because they have no accuracy.">
            {cmp.loading ? <Skeleton className="h-80" /> : cmp.data && <MetricBars rows={cmp.data.rows} metric="accuracy" />}
          </Card>

          <div className="space-y-5">
            <Card title="Training status">
              <div className="space-y-5"><StatusBar label="Supervised" items={supervised} /><StatusBar label="Unsupervised" items={unsupervised} /></div>
              <div className="mt-5 flex gap-2 text-sm"><Link to="/supervised" className="font-medium text-accent-cyan hover:underline">Supervised</Link><span className="text-slate-600">·</span><Link to="/unsupervised" className="font-medium text-accent-cyan hover:underline">Unsupervised</Link></div>
            </Card>
            <Card title="Dataset">
              {ds.loading ? <Skeleton className="h-40" /> : ds.data && (
                <dl className="space-y-2.5 text-sm">
                  {[["Shape", `${ds.data.shape[0]} × ${ds.data.shape[1]}`], ["Target", "Survived (0 / 1)"], ["Missing cells", ds.data.total_missing.toLocaleString()],
                    ["Survival rate", pct(ds.data.survival.find((s) => s.label === "Survived")!.count / ds.data.rows)], ["Train / test", `${ds.data.train_size} / ${ds.data.test_size}`]].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4 border-b border-white/[0.05] pb-2 last:border-0"><dt className="text-slate-400">{k}</dt><dd className="font-medium text-slate-100">{v}</dd></div>))}
                </dl>)}
              <Link to="/dataset" className="mt-3 inline-block text-sm font-medium text-accent-cyan hover:underline">Explore the dataset</Link>
            </Card>
          </div>

          <Card title="Top supervised models" className="xl:col-span-2" right={<Link to="/comparison" className="text-sm font-medium text-accent-cyan hover:underline">Full comparison</Link>}>
            <div className="-mx-5 overflow-x-auto">
              <table className="w-full min-w-[520px]">
                <thead><tr className="border-b border-white/[0.07]"><th className="th">#</th><th className="th">Model</th><th className="th text-right">Accuracy</th><th className="th text-right">F1</th><th className="th text-right">ROC-AUC</th><th className="th text-right">Train time</th></tr></thead>
                <tbody>
                  {cmp.loading && <tr><td colSpan={6} className="p-4"><Skeleton className="h-32" /></td></tr>}
                  {cmp.data?.rows.slice(0, 6).map((r) => (
                    <tr key={r.key} className="border-b border-white/[0.04] last:border-0 hover:bg-white/[0.04]">
                      <td className="td text-slate-500">{r.rank}</td>
                      <td className="td"><Link to={`/models/${r.key}`} className="font-medium hover:text-accent-cyan">{r.name}</Link></td>
                      <td className="td text-right font-semibold text-accent-cyan">{pct(r.accuracy)}</td><td className="td text-right">{num(r.f1)}</td>
                      <td className="td text-right">{num(r.roc_auc)}</td><td className="td text-right text-slate-400">{fmtTime(r.train_time_s)}</td>
                    </tr>))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card title="Latest training activity">
            {act.loading ? <Skeleton className="h-48" /> : !act.data?.length ? <p className="text-sm text-slate-500">Nothing yet.</p> : (
              <ul className="space-y-3">
                {act.data.slice(0, 6).map((a, i) => {
                  const m = models.find((x) => x.key === a.model);
                  return (
                    <li key={i} className="flex items-start gap-3 text-sm">
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${a.event === "failed" ? "bg-rose-400" : isTraining(a.model) ? "bg-amber-400" : "bg-emerald-400"}`} />
                      <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><Link to={`/models/${a.model}`} className="font-medium text-slate-200 hover:text-accent-cyan">{a.name}</Link>{m && <CategoryBadge category={m.category} size="sm" />}</div>
                        <div className="truncate text-xs text-slate-500">{a.event === "failed" ? a.detail : `${a.event}. ${a.detail}`}</div></div>
                      <span className="shrink-0 text-xs text-slate-500">{ago(a.time)}</span>
                    </li>);
                })}
              </ul>)}
          </Card>
        </div>
      )}
    </>
  );
}
