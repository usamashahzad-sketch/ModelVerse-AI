import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, CheckCircle2, Circle, Loader2, Rocket, Trophy } from "lucide-react";
import { api } from "../services/api";
import { useAsync } from "../hooks/useAsync";
import { useModels } from "../hooks/useModels";
import { Card, PageHeader, ProgressBar, Spinner, fmtTime, num, pct } from "../components/ui";
import { MetricBars } from "../charts/CompareCharts";
import type { BatchItem } from "../types";

function Ring({ value, running }: { value: number; running: boolean }) {
  const r = 52, c = 2 * Math.PI * r;
  return (
    <div className="relative h-36 w-36 shrink-0">
      <svg viewBox="0 0 120 120" className="-rotate-90">
        <defs><linearGradient id="ring" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#4d86ff" /><stop offset=".5" stopColor="#2dd4ee" /><stop offset="1" stopColor="#8b7bff" /></linearGradient></defs>
        <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="9" />
        <circle cx="60" cy="60" r={r} fill="none" stroke="url(#ring)" strokeWidth="9" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} style={{ transition: "stroke-dashoffset .6s ease" }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-3xl font-semibold text-white">{value}<span className="text-lg text-slate-400">%</span></span>
        <span className="text-[11px] text-slate-400">{running ? "training" : value === 100 ? "complete" : "idle"}</span>
      </div>
    </div>
  );
}

const ICON = {
  pending: <Circle size={17} className="text-slate-600" />,
  running: <Loader2 size={17} className="animate-spin text-accent-cyan" />,
  completed: <CheckCircle2 size={17} className="text-emerald-400" />,
  failed: <AlertCircle size={17} className="text-rose-400" />,
};
const LABEL = { pending: "Pending", running: "Running", completed: "Completed", failed: "Failed" };

function Row({ it }: { it: BatchItem }) {
  return (
    <li className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${it.status === "running" ? "bg-accent-cyan/[0.08] ring-1 ring-accent-cyan/30" : "hover:bg-white/[0.04]"}`}>
      {ICON[it.status]}
      <div className="min-w-0 flex-1">
        {it.status === "completed" ? <Link to={`/models/${it.key}`} className="font-medium text-slate-100 hover:text-accent-cyan">{it.name}</Link> : <span className={it.status === "pending" ? "text-slate-500" : "font-medium text-slate-100"}>{it.name}</span>}
        {it.error && <div className="truncate text-xs text-rose-300">{it.error}</div>}
      </div>
      <span className={`hidden text-xs sm:block ${it.status === "failed" ? "text-rose-300" : it.status === "running" ? "text-accent-cyan" : "text-slate-500"}`}>{it.cached && it.status === "completed" ? "Cached" : LABEL[it.status]}</span>
      <span className="w-16 text-right text-xs text-slate-400">{it.time_s != null ? fmtTime(it.time_s) : ""}</span>
      <span className="w-14 text-right font-semibold text-accent-cyan">{it.accuracy != null ? pct(it.accuracy) : ""}</span>
      <span className="hidden w-12 text-right text-slate-300 sm:block">{it.f1 != null ? num(it.f1) : ""}</span>
    </li>
  );
}

export default function TrainAll() {
  const { batch, trainAll, supervised } = useModels();
  const [force, setForce] = useState(false);
  const running = !!batch?.running;
  const items = batch?.items.length ? batch.items : supervised.map((m): BatchItem => ({ key: m.key, name: m.name, status: m.status === "trained" ? "completed" : m.status === "failed" ? "failed" : "pending", cached: true, time_s: m.train_time_s, accuracy: m.metrics?.accuracy ?? null, f1: m.metrics?.f1 ?? null, error: m.error }));
  const done = items.filter((i) => i.status === "completed" || i.status === "failed").length;
  const percent = items.length ? Math.round((done / items.length) * 100) : 0;
  const count = (s: string) => items.filter((i) => i.status === s).length;
  const finished = !running && items.length > 0 && count("pending") === 0 && count("running") === 0;
  const cmp = useAsync(() => api.comparison(), [count("completed"), running]);
  const current = items.find((i) => i.status === "running");

  return (
    <>
      <PageHeader title="Train all models" subtitle="Trains the 20 supervised classifiers one after another on the backend. Every status below is read from the server, not simulated." />
      <div className="glass mb-5 p-6">
        <div className="flex flex-col items-center gap-6 md:flex-row">
          <Ring value={percent} running={running} />
          <div className="w-full min-w-0 flex-1">
            <h2 className="font-display text-lg font-semibold text-white">{running ? `Training ${current?.name ?? "..."}` : finished ? "Training finished" : "Ready to train"}</h2>
            <p className="mt-1 text-sm text-slate-400">{running ? `${done} of ${items.length} models finished.` : finished ? `${count("completed")} completed, ${count("failed")} failed.` : "Press the button to train every supervised model with the shared 80/20 stratified split."}</p>
            <div className="mt-4"><ProgressBar value={percent} running={running} /></div>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-400">
              {(["completed", "running", "pending", "failed"] as const).map((s) => <span key={s} className="flex items-center gap-1.5">{ICON[s]}{count(s)} {LABEL[s].toLowerCase()}</span>)}
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <button className="btn-primary !px-6 !py-3 text-[15px]" disabled={running} onClick={() => trainAll(force)}>{running ? <Spinner /> : <Rocket size={18} />}{running ? "Training..." : "Train All 20 Models"}</button>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300"><input type="checkbox" className="h-4 w-4 accent-[#2dd4ee]" checked={force} disabled={running} onChange={(e) => setForce(e.target.checked)} />Retrain from scratch (ignore cache)</label>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-5">
        <Card title="Model status" className="xl:col-span-3" right={<span className="hidden text-xs text-slate-500 sm:block">time · accuracy · F1</span>}>
          <ul className="space-y-0.5">{items.map((it) => <Row key={it.key} it={it} />)}</ul>
        </Card>

        <div className="space-y-5 xl:col-span-2">
          <Card title="Results so far">
            {!cmp.data || cmp.data.trained === 0 ? <p className="py-8 text-center text-sm text-slate-500">Results appear here as each model finishes.</p> : (<>
              <div className="mb-4 flex items-center gap-3 rounded-xl bg-accent-blue/10 p-3"><Trophy className="text-amber-300" size={20} />
                <div className="min-w-0"><div className="truncate text-sm font-semibold text-white">{cmp.data.rows[0].name}</div><div className="text-xs text-slate-400">Best so far: {pct(cmp.data.rows[0].accuracy)} accuracy, F1 {num(cmp.data.rows[0].f1)}</div></div></div>
              <MetricBars rows={cmp.data.rows} metric="accuracy" height={330} />
            </>)}
          </Card>
          {finished && count("completed") > 0 && <Link to="/comparison" className="btn-violet w-full !py-3">Open full model comparison</Link>}
        </div>
      </div>
    </>
  );
}
