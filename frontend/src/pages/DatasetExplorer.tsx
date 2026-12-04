import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { api } from "../services/api";
import { useAsync } from "../hooks/useAsync";
import type { Bucket, DatasetPreview } from "../types";
import { Card, EmptyState, ErrorState, PageHeader, Pagination, Skeleton, Stat, pct } from "../components/ui";
import { C, axisProps, tooltipStyle } from "../charts/theme";

function Dist({ data, title, tip }: { data: Bucket[]; title: string; tip?: string }) {
  return (
    <Card title={title} tip={tip}>
      <div className="h-56">
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 6, right: 8, bottom: 0, left: -18 }}>
            <CartesianGrid stroke={C.grid} vertical={false} />
            <XAxis dataKey="label" {...axisProps} /><YAxis {...axisProps} />
            <Tooltip {...tooltipStyle} formatter={(v: number, _n, p) => [`${v} (${pct(p.payload.survival_rate, 0)} survived)`, "Passengers"]} />
            <Bar dataKey="count" radius={[6, 6, 0, 0]}>{data.map((_, i) => <Cell key={i} fill={[C.blue, C.cyan, C.violet, C.emerald][i % 4]} />)}</Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

function Hist({ data, title }: { data: { bin: string; survived: number; not_survived: number }[]; title: string }) {
  return (
    <Card title={title} tip="Passengers per bin, split by outcome. Missing values are excluded from this chart.">
      <div className="h-60">
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 6, right: 8, bottom: 0, left: -18 }}>
            <CartesianGrid stroke={C.grid} vertical={false} />
            <XAxis dataKey="bin" {...axisProps} fontSize={11} interval={0} angle={-35} textAnchor="end" height={48} /><YAxis {...axisProps} />
            <Tooltip {...tooltipStyle} /><Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="not_survived" name="Did not survive" stackId="a" fill={C.rose} />
            <Bar dataKey="survived" name="Survived" stackId="a" fill={C.cyan} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

export default function DatasetExplorer() {
  const ov = useAsync(() => api.overview(), []);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [sort, setSort] = useState<{ by?: string; desc: boolean }>({ desc: false });
  const [pv, setPv] = useState<DatasetPreview | null>(null);
  const [pvErr, setPvErr] = useState<string | null>(null);
  const [loadingPv, setLoadingPv] = useState(true);

  useEffect(() => { const t = setTimeout(() => { setDebounced(search); setPage(1); }, 300); return () => clearTimeout(t); }, [search]);
  useEffect(() => {
    setLoadingPv(true);
    api.preview({ page, page_size: 12, search: debounced, sort_by: sort.by, descending: sort.desc })
      .then((d) => { setPv(d); setPvErr(null); }).catch((e: Error) => setPvErr(e.message)).finally(() => setLoadingPv(false));
  }, [page, debounced, sort]);

  if (ov.error) return <ErrorState message={ov.error} onRetry={ov.reload} title="Could not load the dataset" />;
  const d = ov.data;
  const surv = d?.survival.find((s) => s.label === "Survived");

  return (
    <>
      <PageHeader title="Dataset explorer" subtitle="The raw Titanic passenger list as downloaded. Nothing on this page has been imputed or scaled." />
      {!d ? <div className="grid gap-4 md:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div> : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label="Rows" value={d.rows} /><Stat label="Columns" value={d.columns_count} />
            <Stat label="Missing cells" value={d.total_missing} hint="mostly Cabin and Age" />
            <Stat label="Survival rate" value={pct(surv!.count / d.rows)} hint={`${surv!.count} survived`} accent />
          </div>

          <Card title="Source and preprocessing" className="mb-5">
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-3">
                  <div className="glass-inset p-3"><div className="text-xs text-slate-400">Original size</div><div className="mt-1 font-display text-lg font-semibold text-white">{d.provenance.original_rows} rows</div></div>
                  <div className="glass-inset p-3"><div className="text-xs text-slate-400">Final size used</div><div className="mt-1 font-display text-lg font-semibold text-white">{d.provenance.final_rows} rows</div></div>
                </div>
                <p className="text-slate-400">Source: <a className="text-accent-cyan hover:underline" href={d.provenance.source_url} target="_blank" rel="noreferrer">{d.provenance.source_name}</a></p>
                <p className="leading-relaxed text-slate-400">{d.provenance.note}</p>
              </div>
              <ol className="space-y-2 text-sm text-slate-300">{d.provenance.preprocessing.map((s, i) => (
                <li key={s} className="flex gap-3"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-blue/20 text-[11px] font-bold text-accent-cyan">{i + 1}</span>{s}</li>))}</ol>
            </div>
          </Card>
          <div className="mb-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            <Card title="Survival distribution">
              <div className="h-56"><ResponsiveContainer><PieChart>
                <Pie data={d.survival} dataKey="count" nameKey="label" innerRadius={52} outerRadius={84} paddingAngle={3} stroke="none">
                  <Cell fill={C.rose} /><Cell fill={C.cyan} /></Pie>
                <Tooltip {...tooltipStyle} /><Legend wrapperStyle={{ fontSize: 12 }} /></PieChart></ResponsiveContainer></div>
            </Card>
            <Dist data={d.sex} title="Gender distribution" tip="Hover a bar to see the survival rate in that group." />
            <Dist data={d.pclass} title="Passenger class distribution" tip="Hover a bar to see the survival rate in that group." />
            <Hist data={d.age_hist} title="Age distribution" />
            <Hist data={d.fare_hist} title="Fare distribution" />
            <Dist data={d.embarked} title="Embarkation port" tip="C = Cherbourg, Q = Queenstown, S = Southampton." />
          </div>

          <div className="mb-5 grid gap-5 lg:grid-cols-2">
            <Card title="Columns and missing values" tip="Age, Cabin and Embarked have gaps. Age and Embarked are imputed inside the pipeline using training data only; Cabin is not used.">
              <div className="max-h-[380px] overflow-auto">
                <table className="w-full min-w-[460px]"><thead><tr className="border-b border-white/[0.07]"><th className="th">Column</th><th className="th">Type</th><th className="th text-right">Missing</th><th className="th">Role</th></tr></thead>
                  <tbody>{d.columns.map((c) => (
                    <tr key={c.column} className="border-b border-white/[0.04] last:border-0">
                      <td className="td font-medium">{c.column}</td><td className="td text-slate-400">{c.dtype}</td>
                      <td className="td text-right">{c.missing ? <span className="text-amber-300">{c.missing} ({c.missing_pct}%)</span> : <span className="text-slate-500">0</span>}</td>
                      <td className="td"><span className={`rounded-full px-2 py-0.5 text-xs ${c.role === "feature" ? "bg-accent-cyan/15 text-accent-cyan" : c.role === "target" ? "bg-accent-violet/20 text-accent-violet" : "bg-white/[0.06] text-slate-400"}`}>{c.role}</span></td>
                    </tr>))}</tbody></table>
              </div>
            </Card>
            <Card title="Numeric summary">
              <div className="overflow-x-auto"><table className="w-full min-w-[460px]"><thead><tr className="border-b border-white/[0.07]">{["column", "count", "mean", "std", "min", "50%", "max"].map((h) => <th key={h} className={`th ${h !== "column" ? "text-right" : ""}`}>{h === "50%" ? "median" : h}</th>)}</tr></thead>
                <tbody>{d.statistics.map((r) => (<tr key={String(r.column)} className="border-b border-white/[0.04] last:border-0">
                  {["column", "count", "mean", "std", "min", "50%", "max"].map((h) => <td key={h} className={`td ${h !== "column" ? "text-right" : "font-medium"}`}>{String(r[h] ?? "-")}</td>)}</tr>))}</tbody></table></div>
            </Card>
          </div>
        </>
      )}

      <Card title="Passenger table" right={
        <div className="relative w-56 max-w-full"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input className="input !py-2 !pl-9" placeholder="Search any column" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search passengers" /></div>}>
        {pvErr ? <ErrorState message={pvErr} /> : (
          <div className={`-mx-5 -mb-5 transition-opacity ${loadingPv ? "opacity-60" : ""}`}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px]">
                <thead><tr className="border-y border-white/[0.07]">{pv?.columns.map((c) => (
                  <th key={c} className="th"><button className="inline-flex items-center gap-1 hover:text-white" onClick={() => setSort((s) => ({ by: c, desc: s.by === c ? !s.desc : false }))}>
                    {c}{sort.by === c && (sort.desc ? <ArrowDown size={12} /> : <ArrowUp size={12} />)}</button></th>))}</tr></thead>
                <tbody>{pv?.rows.map((r, i) => (
                  <tr key={i} className="border-b border-white/[0.04] hover:bg-white/[0.03]">{pv.columns.map((c) => (
                    <td key={c} className="td max-w-[220px] truncate">{r[c] === null ? <span className="text-slate-600">NaN</span> : c === "Survived" ? (r[c] === 1 ? <span className="text-accent-cyan">Yes</span> : <span className="text-rose-300">No</span>) : String(r[c])}</td>))}</tr>))}</tbody>
              </table>
            </div>
            {pv && pv.total === 0 && <div className="p-6"><EmptyState title="No passengers match" text={`Nothing contains "${debounced}".`} /></div>}
            {pv && pv.total > 0 && <Pagination page={pv.page} pages={pv.pages} onChange={setPage} />}
          </div>
        )}
      </Card>
    </>
  );
}
