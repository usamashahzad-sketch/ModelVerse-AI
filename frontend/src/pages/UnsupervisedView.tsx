import { useState, type ReactNode } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis, Bar, BarChart, Cell } from "recharts";
import type { UnsupResults } from "../types";
import { Card, CategoryBadge, Spinner, Stat, fmtTime, num } from "../components/ui";
import { ModelIcon } from "../components/ModelIcon";
import { C, axisProps, tooltipStyle } from "../charts/theme";

const COLORS = [C.cyan, C.violet, C.amber, C.emerald, C.blue, C.rose, "#94a3b8", "#f0abfc"];
const TIPS = {
  silhouette: "How well each passenger fits its own cluster versus the nearest other cluster. Range -1 to 1; higher is better, near 0 means overlapping clusters.",
  db: "Average similarity between each cluster and its most similar one (scatter vs separation). Lower is better; 0 is the minimum.",
  ch: "Ratio of between-cluster to within-cluster dispersion. Higher means denser, better separated clusters. It is not bounded, so only compare it across k on the same data.",
};

export function UnsupervisedView({ res, header, onRefit, busy }: { res: UnsupResults; header: ReactNode; onRefit: (k: number) => void; busy: boolean }) {
  const m = res.metrics;
  const [k, setK] = useState(res.info.k);
  const byCluster = [...new Set(res.points.map((p) => p.cluster))].sort();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-sm text-slate-400">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/[0.06]"><ModelIcon name={res.icon} size={15} /></span>
        <CategoryBadge category="unsupervised" /><span>{res.family}</span><span className="text-slate-600">/</span>
        <span className="flex items-center gap-1.5 text-emerald-400"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />Trained</span>
      </div>
      {header}

      <div className="flex gap-3 rounded-xl border border-accent-teal/25 bg-accent-teal/[0.07] p-4 text-sm text-teal-100">
        <AlertTriangle size={18} className="mt-0.5 shrink-0 text-accent-teal" />
        <ul className="space-y-1">{res.notes.map((n) => <li key={n}>{n}</li>)}<li>Scored on the {res.info.evaluated_on}. Do not compare these scores with classification accuracy.</li></ul>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-6">
        <Stat label="Silhouette" value={num(m.silhouette)} tip={TIPS.silhouette} accent hint="higher is better" />
        <Stat label="Davies-Bouldin" value={num(m.davies_bouldin)} tip={TIPS.db} hint="lower is better" />
        <Stat label="Calinski-Harabasz" value={m.calinski_harabasz?.toFixed(1) ?? "-"} tip={TIPS.ch} hint="higher is better" />
        <Stat label="Clusters (k)" value={m.n_clusters} />
        <Stat label="Training time" value={fmtTime(m.train_time_s)} />
        <Stat label="Prediction time" value={m.predict_time_ms != null ? `${m.predict_time_ms.toFixed(2)} ms` : "n/a"} hint={m.predict_time_ms == null ? "cannot assign new points" : "assign test set"} />
      </div>

      <Card title="Number of clusters" tip="Refits only this model with a different k. The curves below are real fits for every k from 2 to 8.">
        <div className="flex flex-wrap items-end gap-4">
          <div className="min-w-[220px] flex-1"><label className="label">k = {k}</label>
            <input type="range" min={2} max={8} value={k} onChange={(e) => setK(Number(e.target.value))} className="h-8 w-full accent-[#2dd4ee]" /></div>
          <button className="btn-primary" disabled={busy || k === res.info.k} onClick={() => onRefit(k)}>{busy ? <Spinner /> : <RefreshCw size={16} />}Refit with k = {k}</button>
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Clusters in 2-D (PCA projection)" tip="A PCA projection of the encoded features onto two axes, for visualisation only. Clustering itself uses all features.">
          <div className="h-80"><ResponsiveContainer>
            <ScatterChart margin={{ top: 8, right: 12, bottom: 18, left: -8 }}>
              <CartesianGrid stroke={C.grid} /><XAxis type="number" dataKey="x" name="PC1" {...axisProps} /><YAxis type="number" dataKey="y" name="PC2" {...axisProps} /><ZAxis range={[28, 28]} />
              <Tooltip {...tooltipStyle} cursor={{ strokeDasharray: "3 3" }} /><Legend wrapperStyle={{ fontSize: 12 }} />
              {byCluster.map((c) => <Scatter key={c} name={`Cluster ${c}`} data={res.points.filter((p) => p.cluster === c)} fill={COLORS[c % COLORS.length]} fillOpacity={0.65} isAnimationActive={false} />)}
            </ScatterChart></ResponsiveContainer></div>
        </Card>
        <Card title="Choosing k: silhouette and Davies-Bouldin" tip="Every point is a real fit of this algorithm. Pick a k where silhouette peaks and Davies-Bouldin dips.">
          <div className="h-80"><ResponsiveContainer>
            <LineChart data={res.sweep} margin={{ top: 8, right: 12, bottom: 18, left: -8 }}>
              <CartesianGrid stroke={C.grid} /><XAxis dataKey="k" {...axisProps} label={{ value: "k", position: "insideBottom", offset: -10, fill: C.axis, fontSize: 12 }} />
              <YAxis yAxisId="a" {...axisProps} domain={[0, "auto"]} /><YAxis yAxisId="b" orientation="right" {...axisProps} domain={[0, "auto"]} />
              <Tooltip {...tooltipStyle} /><Legend wrapperStyle={{ fontSize: 12 }} />
              <Line yAxisId="a" type="monotone" dataKey="silhouette" name="Silhouette (left)" stroke={C.cyan} strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} />
              <Line yAxisId="b" type="monotone" dataKey="davies_bouldin" name="Davies-Bouldin (right)" stroke={C.violet} strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} />
            </LineChart></ResponsiveContainer></div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <Card title="Cluster sizes" className="lg:col-span-2">
          <div className="h-60"><ResponsiveContainer>
            <BarChart data={res.clusters.map((c) => ({ name: `Cluster ${c.cluster}`, size: c.size, c: c.cluster }))} margin={{ top: 6, right: 8, bottom: 0, left: -16 }}>
              <CartesianGrid stroke={C.grid} vertical={false} /><XAxis dataKey="name" {...axisProps} /><YAxis {...axisProps} /><Tooltip {...tooltipStyle} />
              <Bar dataKey="size" name="Passengers" radius={[6, 6, 0, 0]}>{res.clusters.map((c) => <Cell key={c.cluster} fill={COLORS[c.cluster % COLORS.length]} />)}</Bar>
            </BarChart></ResponsiveContainer></div>
        </Card>
        <Card title="Cluster profiles" className="lg:col-span-3" tip="Average passenger in each cluster, in original units. Survival rate is shown afterwards for description only; it was not used to form the clusters.">
          <div className="-mx-5 overflow-x-auto"><table className="w-full min-w-[560px]">
            <thead><tr className="border-b border-white/[0.07]">{["Cluster", "Size", "Mean age", "Mean fare", "Female", "1st class", "Survived*"].map((h, i) => <th key={h} className={`th ${i ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
            <tbody>{res.clusters.map((c) => (
              <tr key={c.cluster} className="border-b border-white/[0.04] last:border-0">
                <td className="td font-medium"><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: COLORS[c.cluster % COLORS.length] }} />{c.cluster}</td>
                <td className="td text-right">{c.size} <span className="text-slate-500">({(c.share * 100).toFixed(0)}%)</span></td><td className="td text-right">{c.mean_age}</td><td className="td text-right">{c.mean_fare}</td>
                <td className="td text-right">{(c.pct_female * 100).toFixed(0)}%</td><td className="td text-right">{(c.pct_first_class * 100).toFixed(0)}%</td><td className="td text-right text-slate-300">{(c.survival_rate * 100).toFixed(0)}%</td>
              </tr>))}</tbody></table></div>
          <p className="mt-3 text-xs text-slate-500">*Descriptive only. Survived was not an input to the clustering.</p>
        </Card>
      </div>

      <Card title="Agreement with survival (external, optional)" tip="Adjusted Rand Index (0 = random, 1 = identical) and Normalised Mutual Information (0 to 1) compare the clusters with the Survived label after the fact.">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="glass-inset p-4"><div className="text-xs text-slate-400">Adjusted Rand Index</div><div className="mt-1 font-display text-xl font-semibold text-white">{num(res.external.adjusted_rand_index)}</div></div>
          <div className="glass-inset p-4"><div className="text-xs text-slate-400">Normalised mutual information</div><div className="mt-1 font-display text-xl font-semibold text-white">{num(res.external.normalized_mutual_info)}</div></div>
          <p className="text-sm leading-relaxed text-slate-400">{res.external.note}</p>
        </div>
      </Card>

      <Card title="Model information">
        <div className="grid gap-6 lg:grid-cols-2">
          <dl className="space-y-3 text-sm">
            {[["Model", res.name], ["Learning category", "Unsupervised"], ["Algorithm type", res.info.algorithm_type], ["Training samples", res.info.train_samples],
              ["Features (after encoding)", `${res.info.n_features} (from ${res.info.n_input_features} columns)`], ["Scaling", res.info.scaler], ["Split", res.info.split],
              ["Training status", "Trained"], ["Last trained", new Date(res.trained_at).toLocaleString()]].map(([k, v]) => (
              <div key={String(k)} className="flex justify-between gap-4 border-b border-white/[0.05] pb-2"><dt className="text-slate-400">{k}</dt><dd className="text-right font-medium text-slate-100">{String(v)}</dd></div>))}
          </dl>
          <div><h3 className="mb-2 text-sm font-semibold text-slate-200">Hyperparameters</h3>
            <div className="max-h-[300px] overflow-y-auto rounded-xl bg-black/25 p-3">{Object.entries(res.info.hyperparameters).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-white/[0.04] py-1.5 text-xs last:border-0"><span className="text-slate-400">{k}</span><span className="text-right text-slate-200">{JSON.stringify(v)}</span></div>))}</div></div>
        </div>
      </Card>
    </div>
  );
}
