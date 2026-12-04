import { useState, type ReactNode } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, HelpCircle, Inbox, Loader2, RefreshCw } from "lucide-react";
import type { Status } from "../types";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-400">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Hover / focus explanation for a metric. */
export function InfoTip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button type="button" aria-label="What is this?" onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
        className="rounded text-slate-500 hover:text-slate-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-cyan">
        <HelpCircle size={14} />
      </button>
      {open && (
        <span role="tooltip"
          className="absolute bottom-full left-1/2 z-50 mb-2 w-60 -translate-x-1/2 rounded-lg border border-white/10 bg-ink-800 p-2.5 text-xs font-normal leading-relaxed text-slate-200 shadow-glass">
          {text}
        </span>
      )}
    </span>
  );
}

export function Card({ title, tip, right, children, className = "" }: {
  title?: string; tip?: string; right?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <section className={`glass min-w-0 p-5 ${className}`}>
      {(title || right) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="section-title flex items-center gap-2">{title}{tip && <InfoTip text={tip} />}</h2>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint, tip, accent, icon }: {
  label: string; value: ReactNode; hint?: string; tip?: string; accent?: boolean; icon?: ReactNode;
}) {
  return (
    <div className="glass glass-hover min-w-0 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[13px] text-slate-400">{label}{tip && <InfoTip text={tip} />}</div>
        {icon && <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.07] text-accent-cyan">{icon}</span>}
      </div>
      <div className={`mt-2 font-display text-[1.6rem] font-semibold leading-none tracking-tight ${accent ? "gradient-text" : "text-white"}`}>{value}</div>
      {hint && <div className="mt-2 truncate text-xs text-slate-500">{hint}</div>}
    </div>
  );
}

export function CategoryBadge({ category, size = "md" }: { category: "supervised" | "unsupervised"; size?: "sm" | "md" }) {
  const sup = category === "supervised";
  return (
    <span className={`chip ${size === "sm" ? "!px-2 !py-px !text-[10px]" : ""} ${sup ? "border-accent-blue/40 bg-accent-blue/15 text-[#9bbcff]" : "border-accent-teal/40 bg-accent-teal/15 text-[#7ff0df]"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${sup ? "bg-accent-blue" : "bg-accent-teal"}`} />{sup ? "SUPERVISED" : "UNSUPERVISED"}
    </span>
  );
}

export function ProgressBar({ value, running = false }: { value: number; running?: boolean }) {
  return (
    <div className="h-2.5 overflow-hidden rounded-full bg-white/[0.08]">
      <div className="relative h-full rounded-full transition-all duration-500" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: "linear-gradient(90deg,#4d86ff,#2dd4ee,#8b7bff)" }}>
        {running && <span className="absolute inset-0 animate-pulse rounded-full bg-white/20" />}
      </div>
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} />;
}

export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="glass flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-3 text-slate-500">{icon ?? <Inbox size={32} />}</div>
      <h3 className="text-base font-semibold text-white">{title}</h3>
      {text && <p className="mt-1 max-w-md text-sm text-slate-400">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry, title = "Something went wrong" }: { message: string; onRetry?: () => void; title?: string }) {
  return (
    <div className="glass flex flex-col items-center border-rose-400/20 px-6 py-12 text-center">
      <AlertTriangle size={30} className="mb-3 text-rose-400" />
      <h3 className="text-base font-semibold text-white">{title}</h3>
      <p className="mt-1 max-w-xl break-words text-sm text-slate-400">{message}</p>
      {onRetry && <button className="btn-ghost mt-5" onClick={onRetry}><RefreshCw size={15} />Try again</button>}
    </div>
  );
}

export function Spinner({ size = 16 }: { size?: number }) {
  return <Loader2 size={size} className="animate-spin" />;
}

export function StatusDot({ status }: { status: Status }) {
  const c = { idle: "bg-slate-600", training: "bg-amber-400 animate-pulse", trained: "bg-emerald-400", failed: "bg-rose-400" }[status];
  const t = { idle: "Not trained", training: "Training", trained: "Trained", failed: "Failed" }[status];
  return <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${c}`} title={t} aria-label={t} />;
}

export function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange: (p: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] px-4 py-3 text-sm text-slate-400">
      <span>Page {page} of {pages}</span>
      <div className="flex gap-1.5">
        <button className="btn-ghost !px-2.5 !py-1.5" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page"><ChevronLeft size={16} /></button>
        <button className="btn-ghost !px-2.5 !py-1.5" disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Next page"><ChevronRight size={16} /></button>
      </div>
    </div>
  );
}

export const pct = (v: number | null | undefined, d = 1) => (v == null ? "-" : `${(v * 100).toFixed(d)}%`);
export const num = (v: number | null | undefined, d = 3) => (v == null ? "-" : v.toFixed(d));
export const fmtTime = (s: number | null | undefined) => (s == null ? "-" : s < 1 ? `${(s * 1000).toFixed(0)} ms` : `${s.toFixed(2)} s`);

export const METRIC_TIPS: Record<string, string> = {
  accuracy: "Share of all test passengers classified correctly: (TP + TN) / total.",
  precision: "Of passengers predicted to survive, the share who actually survived: TP / (TP + FP).",
  recall: "Of passengers who actually survived, the share the model found: TP / (TP + FN).",
  f1: "Harmonic mean of precision and recall. Useful when classes are unevenly sized.",
  roc_auc: "Probability that a random survivor is scored higher than a random non-survivor. 0.5 is chance, 1.0 is perfect.",
  train_time: "Wall-clock time to fit the full pipeline on the training set.",
  predict_time: "Median time to predict the whole test set (5 repeats).",
  cv: "Stratified k-fold cross-validation on the training set only. The test set is never touched.",
};
