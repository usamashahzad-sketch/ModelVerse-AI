import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp, Crown, Play } from "lucide-react";
import { api } from "../services/api";
import { useAsync } from "../hooks/useAsync";
import { useModels } from "../hooks/useModels";
import type { ComparisonRow } from "../types";
import { Card, EmptyState, ErrorState, METRIC_TIPS, PageHeader, Pagination, Skeleton, Spinner, fmtTime, num, pct } from "../components/ui";
import { MetricBars, MultiMetricBars } from "../charts/CompareCharts";

type SortKey = "rank" | "accuracy" | "precision" | "recall" | "f1" | "roc_auc" | "train_time_s";
const PAGE = 10;

export default function Comparison() {
  const { models, batch } = useModels();
  const trained = models.filter((m) => m.status === "trained" && m.category === "supervised").length;
  const { data, error, loading, reload } = useAsync(() => api.comparison(), [trained]);
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "accuracy", desc: true });
  const [selected, setSelected] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [metric, setMetric] = useState<"accuracy" | "precision" | "recall" | "f1" | "roc_auc">("accuracy");

  const sorted = useMemo(() => {
    const rows = [...(data?.rows ?? [])];
    rows.sort((a, b) => (sort.key === "train_time_s" ? a[sort.key] - b[sort.key] : sort.key === "rank" ? a.rank - b.rank : b[sort.key] - a[sort.key]) * (sort.desc || sort.key === "rank" ? 1 : -1));
    if (sort.key === "train_time_s" && sort.desc) rows.reverse();
    if (sort.key === "rank" && !sort.desc) rows.reverse();
    return rows;
  }, [data, sort]);
  const pages = Math.max(1, Math.ceil(sorted.length / PAGE));
  const view = sorted.slice((Math.min(page, pages) - 1) * PAGE, Math.min(page, pages) * PAGE);
  const chartRows: ComparisonRow[] = selected.length ? sorted.filter((r) => selected.includes(r.key)) : sorted;

  const toggleSort = (key: SortKey) => setSort((s) => ({ key, desc: s.key === key ? !s.desc : true }));
  const toggleSel = (k: string) => setSelected((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]));
  const bestKeys = (m: string) => data?.best[m]?.models ?? [];

  const Th = ({ k, label, tip }: { k: SortKey; label: string; tip?: string }) => (
    <th className="th text-right" title={tip}>
      <button className={`inline-flex items-center gap-1 hover:text-white ${sort.key === k ? "text-white" : ""}`} onClick={() => toggleSort(k)}>
        {label}{sort.key === k && (sort.desc ? <ArrowDown size={12} /> : <ArrowUp size={12} />)}</button></th>
  );
  const Cell = ({ r, m, text }: { r: ComparisonRow; m: string; text: string }) => (
    <td className="td text-right">{bestKeys(m).includes(r.key)
      ? <span className="inline-flex items-center gap-1 rounded-md bg-accent-cyan/15 px-2 py-0.5 font-semibold text-accent-cyan">{text}</span> : text}</td>
  );

  return (
    <>
      <PageHeader title="Model comparison" subtitle="Supervised classifiers only, ranked on the same held-out test set. Clustering models are scored differently and are excluded."
        actions={trained < 20 && <Link to="/train-all" className="btn-primary">{batch?.running ? <Spinner /> : <Play size={16} />}Train remaining models</Link>} />
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Skeleton className="h-96" />}
      {data && data.trained === 0 && <EmptyState title="Nothing to compare yet" text="Train at least one model. Models you open from the sidebar are trained on demand." action={<Link to="/train-all" className="btn-primary"><Play size={16} />Train all models</Link>} />}
      {data && data.trained > 0 && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            {(["accuracy", "precision", "recall", "f1", "roc_auc"] as const).map((m) => {
              const b = data.best[m]; const row = data.rows.find((r) => r.key === b.models[0]);
              return (
                <div key={m} className="glass p-4">
                  <div className="flex items-center gap-1.5 text-sm text-slate-400"><Crown size={14} className="text-amber-300" />Best {m === "roc_auc" ? "ROC-AUC" : m === "f1" ? "F1" : m}</div>
                  <div className="mt-1.5 text-xl font-bold text-white">{m === "f1" || m === "roc_auc" ? num(b.value) : pct(b.value)}</div>
                  <Link to={`/models/${row?.key}`} className="mt-1 block truncate text-xs text-slate-400 hover:text-accent-cyan">{row?.name}{b.models.length > 1 ? ` +${b.models.length - 1} tied` : ""}</Link>
                </div>
              );
            })}
          </div>

          <Card title="Ranking" tip="Rank is by accuracy, then F1 on ties. Click a column to sort. Highlighted cells hold the best value in that column. Tick rows to focus the charts below.">
            <div className="-mx-5 overflow-x-auto">
              <table className="w-full min-w-[820px]">
                <thead><tr className="border-b border-white/[0.07]">
                  <th className="th w-10"><span className="sr-only">Select</span></th>
                  <Th k="rank" label="#" /><th className="th">Model</th>
                  <Th k="accuracy" label="Accuracy" tip={METRIC_TIPS.accuracy} /><Th k="precision" label="Precision" tip={METRIC_TIPS.precision} />
                  <Th k="recall" label="Recall" tip={METRIC_TIPS.recall} /><Th k="f1" label="F1 score" tip={METRIC_TIPS.f1} />
                  <Th k="roc_auc" label="ROC-AUC" tip={METRIC_TIPS.roc_auc} /><Th k="train_time_s" label="Training time" tip={METRIC_TIPS.train_time} />
                </tr></thead>
                <tbody>{view.map((r) => (
                  <tr key={r.key} className={`border-b border-white/[0.04] last:border-0 hover:bg-white/[0.03] ${selected.includes(r.key) ? "bg-accent-blue/[0.08]" : ""}`}>
                    <td className="td"><input type="checkbox" className="h-4 w-4 accent-[#38d6f5]" checked={selected.includes(r.key)} onChange={() => toggleSel(r.key)} aria-label={`Select ${r.name}`} /></td>
                    <td className="td text-slate-500">{r.rank}</td>
                    <td className="td"><Link to={`/models/${r.key}`} className="font-medium hover:text-accent-cyan">{r.name}</Link><div className="text-xs text-slate-500">{r.family}</div></td>
                    <Cell r={r} m="accuracy" text={pct(r.accuracy)} /><Cell r={r} m="precision" text={pct(r.precision)} /><Cell r={r} m="recall" text={pct(r.recall)} />
                    <Cell r={r} m="f1" text={num(r.f1)} /><Cell r={r} m="roc_auc" text={num(r.roc_auc)} />
                    <td className="td text-right text-slate-400">{fmtTime(r.train_time_s)}</td>
                  </tr>))}</tbody>
              </table>
            </div>
            <div className="-mx-5 -mb-5"><Pagination page={Math.min(page, pages)} pages={pages} onChange={setPage} /></div>
          </Card>

          <Card title="Metric comparison" right={
            <div className="flex flex-wrap items-center gap-2">
              {selected.length > 0 && <button className="text-xs text-slate-400 hover:text-white" onClick={() => setSelected([])}>Clear {selected.length} selected</button>}
              <select className="input !w-auto !py-1.5" value={metric} onChange={(e) => setMetric(e.target.value as typeof metric)} aria-label="Metric">
                <option value="accuracy">Accuracy</option><option value="precision">Precision</option><option value="recall">Recall</option><option value="f1">F1 score</option><option value="roc_auc">ROC-AUC</option></select>
            </div>}>
            <MetricBars rows={chartRows} metric={metric} height={360} />
            <p className="mt-1 text-xs text-slate-500">The vertical axis starts above zero to make small differences visible. {selected.length ? `Showing ${selected.length} selected model(s).` : "Showing all trained models."}</p>
          </Card>

          <Card title="All metrics side by side"><MultiMetricBars rows={chartRows.slice(0, 12)} />
            {chartRows.length > 12 && <p className="text-xs text-slate-500">Showing the first 12 rows; tick models above to choose which appear.</p>}</Card>
        </div>
      )}
    </>
  );
}
