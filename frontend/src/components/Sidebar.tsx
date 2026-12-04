import { useEffect, useMemo, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Database, FlaskConical, GitCompare, Info, LayoutDashboard, Network, Rocket, Search, Sparkles } from "lucide-react";
import { useModels } from "../hooks/useModels";
import { Logo } from "./Logo";
import { ModelIcon } from "./ModelIcon";
import { Spinner, StatusDot, pct } from "./ui";

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { supervised, unsupervised, loading, isTraining, error } = useModels();
  const [tab, setTab] = useState<"supervised" | "unsupervised">("supervised");
  const [q, setQ] = useState("");
  const loc = useLocation();
  useEffect(() => { // follow the open model: show its category's list
    const key = loc.pathname.startsWith("/models/") ? loc.pathname.split("/")[2] : loc.pathname === "/unsupervised" ? "kmeans" : "";
    const m = [...supervised, ...unsupervised].find((x) => x.key === key);
    if (m) setTab(m.category);
  }, [loc.pathname, supervised, unsupervised]);
  const list = tab === "supervised" ? supervised : unsupervised;
  const filtered = useMemo(() => list.filter((m) => `${m.name} ${m.family}`.toLowerCase().includes(q.trim().toLowerCase())), [list, q]);

  const groups: { title: string; items: { to: string; label: string; icon: typeof Info; end?: boolean; count?: number }[] }[] = [
    { title: "Workspace", items: [
      { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
      { to: "/dataset", label: "Dataset Explorer", icon: Database }] },
    { title: "Models", items: [
      { to: "/supervised", label: "Supervised Learning", icon: FlaskConical, count: supervised.length },
      { to: "/unsupervised", label: "Unsupervised Learning", icon: Network, count: unsupervised.length },
      { to: "/train-all", label: "Train All Models", icon: Rocket }] },
    { title: "Analysis", items: [
      { to: "/comparison", label: "Model Comparison", icon: GitCompare },
      { to: "/playground", label: "Prediction Playground", icon: Sparkles },
      { to: "/about", label: "About Project", icon: Info }] },
  ];

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pb-3 pt-6"><Logo /></div>
      <nav className="space-y-4 px-3 pt-2" aria-label="Main">
        {groups.map((g) => (
          <div key={g.title}>
            <div className="mb-1 px-3 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-500">{g.title}</div>
            <div className="space-y-0.5">
              {g.items.map(({ to, label, icon: Icon, end, count }) => (
                <NavLink key={to} to={to} end={end} onClick={onNavigate}
                  className={({ isActive }) => `group relative flex items-center gap-3 rounded-xl px-3 py-2 text-[13.5px] font-medium transition-all ${
                    isActive ? "bg-gradient-to-r from-accent-blue/25 to-accent-cyan/[0.06] text-white shadow-[inset_0_0_0_1px_rgba(77,134,255,.35)]" : "text-slate-400 hover:bg-white/[0.06] hover:text-slate-100"}`}>
                  {({ isActive }) => (<>
                    {isActive && <span className="absolute -left-3 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-accent-cyan shadow-[0_0_12px_#2dd4ee]" />}
                    <Icon size={17} className={isActive ? "text-accent-cyan" : "transition-colors group-hover:text-accent-cyan"} />
                    <span className="flex-1">{label}</span>
                    {count ? <span className="rounded-md bg-white/[0.08] px-1.5 py-0.5 text-[11px] text-slate-300">{count}</span> : null}
                  </>)}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="mt-4 flex min-h-0 flex-1 flex-col border-t border-white/[0.07] px-3 pt-3">
        <div className="mb-2 grid grid-cols-2 rounded-xl bg-black/25 p-1 text-xs font-semibold" role="tablist" aria-label="Model type">
          {(["supervised", "unsupervised"] as const).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
              className={`rounded-lg py-1.5 capitalize transition-all ${tab === t ? "bg-white/[0.12] text-white shadow-sm" : "text-slate-400 hover:text-slate-200"}`}>{t}</button>))}
        </div>
        <div className="relative mb-2">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input className="input !rounded-lg !py-1.5 !pl-8 text-[13px]" placeholder={`Search ${list.length || ""} models`} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search models" />
        </div>
        <ul className="-mx-1 flex-1 space-y-0.5 overflow-y-auto px-1 pb-3">
          {loading && Array.from({ length: 8 }).map((_, i) => <li key={i} className="skeleton mb-1 h-8" />)}
          {!loading && filtered.length === 0 && <li className="px-3 py-6 text-center text-sm text-slate-500">No model matches "{q}"</li>}
          {filtered.map((m) => (
            <li key={m.key}>
              <NavLink to={`/models/${m.key}`} onClick={onNavigate}
                className={({ isActive }) => `flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors ${isActive ? "bg-white/[0.11] text-white" : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-200"}`}>
                <ModelIcon name={m.icon} size={14} className="shrink-0 text-slate-500" />
                <span className="min-w-0 flex-1 truncate">{m.name.replace(" (threshold 0.5)", "")}</span>
                {isTraining(m.key) ? <Spinner size={12} /> : m.metrics ? (
                  <span className="text-[11px] font-semibold text-accent-cyan">
                    {m.category === "supervised" ? pct(m.metrics.accuracy, 1) : `s ${m.metrics.silhouette?.toFixed(2)}`}</span>) : null}
                <StatusDot status={isTraining(m.key) ? "training" : m.status} />
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
      <div className="border-t border-white/[0.07] px-5 py-3 text-xs">
        <span className={`inline-flex items-center gap-2 ${error ? "text-rose-300" : "text-slate-400"}`}>
          <span className={`h-2 w-2 rounded-full ${error ? "bg-rose-400" : "bg-emerald-400"}`} />{error ? "Backend offline" : "Backend connected"}</span>
      </div>
    </div>
  );
}
