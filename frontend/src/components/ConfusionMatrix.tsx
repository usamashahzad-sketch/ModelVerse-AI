interface Props { tn: number; fp: number; fn: number; tp: number }

export function ConfusionMatrix({ tn, fp, fn, tp }: Props) {
  const max = Math.max(tn, fp, fn, tp, 1);
  const cell = (v: number, label: string, short: string, good: boolean) => {
    const a = 0.12 + (v / max) * 0.55;
    const bg = good ? `rgba(56,214,245,${a})` : `rgba(251,113,133,${a * 0.9})`;
    return (
      <div className="flex min-h-[110px] min-w-0 flex-col items-center justify-center rounded-xl border border-white/10 p-2 text-center sm:p-3"
        style={{ background: bg }}>
        <div className="text-3xl font-bold text-white">{v}</div>
        <div className="mt-1 text-xs font-semibold text-slate-100">{short}</div>
        <div className="text-xs text-slate-300/80">{label}</div>
      </div>
    );
  };
  return (
    <div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 text-xs text-slate-400">
        <div />
        <div className="text-center">Predicted: did not survive</div>
        <div className="text-center">Predicted: survived</div>
        <div className="[writing-mode:vertical-rl] rotate-180 text-center">Actual: did not survive</div>
        {cell(tn, "Correctly rejected", "True negative", true)}
        {cell(fp, "Wrongly flagged as survivor", "False positive", false)}
        <div className="[writing-mode:vertical-rl] rotate-180 text-center">Actual: survived</div>
        {cell(fn, "Missed survivor", "False negative", false)}
        {cell(tp, "Correctly found", "True positive", true)}
      </div>
    </div>
  );
}
