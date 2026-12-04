import { Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { C, axisProps, tooltipStyle } from "./theme";
import type { ComparisonRow } from "../types";

export function MetricBars({ rows, metric, height = 320, highlight }: {
  rows: ComparisonRow[]; metric: "accuracy" | "precision" | "recall" | "f1" | "roc_auc"; height?: number; highlight?: string[];
}) {
  const data = [...rows].sort((a, b) => b[metric] - a[metric]).map((r) => ({ name: r.name.replace(/\(.*\)/, "").trim(), key: r.key, value: r[metric] }));
  const min = Math.max(0, Math.floor((Math.min(...data.map((d) => d.value)) - 0.05) * 20) / 20);
  const ticks: number[] = [];
  for (let t = min; t <= 1.0001; t += 0.05) ticks.push(Math.round(t * 100) / 100);
  return (
    <div style={{ height }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 8, left: 28 }}>
          <CartesianGrid stroke={C.grid} vertical={false} />
          <XAxis dataKey="name" {...axisProps} interval={0} angle={-38} textAnchor="end" height={118} fontSize={11} />
          <YAxis domain={[min, 1]} ticks={ticks} {...axisProps} tickFormatter={(v) => v.toFixed(2)} />
          <Tooltip {...tooltipStyle} formatter={(v: number) => v.toFixed(4)} />
          <Bar dataKey="value" name={metric} radius={[5, 5, 0, 0]}>
            {data.map((d, i) => <Cell key={d.key} fill={highlight?.includes(d.key) ? C.violet : i === 0 ? C.cyan : C.blue} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MultiMetricBars({ rows }: { rows: ComparisonRow[] }) {
  const data = rows.map((r) => ({ name: r.name.replace(/\(.*\)/, "").trim(), Accuracy: r.accuracy, Precision: r.precision, Recall: r.recall, F1: r.f1, "ROC-AUC": r.roc_auc }));
  return (
    <div className="h-[380px]">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 8, left: 20 }}>
          <CartesianGrid stroke={C.grid} vertical={false} />
          <XAxis dataKey="name" {...axisProps} interval={0} angle={-30} textAnchor="end" height={110} fontSize={11} />
          <YAxis domain={[0.5, 1]} {...axisProps} tickFormatter={(v) => v.toFixed(2)} />
          <Tooltip {...tooltipStyle} formatter={(v: number) => v.toFixed(3)} />
          <Legend wrapperStyle={{ fontSize: 12, color: C.axis }} />
          <Bar dataKey="Accuracy" fill={C.cyan} radius={[3, 3, 0, 0]} />
          <Bar dataKey="Precision" fill={C.blue} radius={[3, 3, 0, 0]} />
          <Bar dataKey="Recall" fill={C.violet} radius={[3, 3, 0, 0]} />
          <Bar dataKey="F1" fill={C.emerald} radius={[3, 3, 0, 0]} />
          <Bar dataKey="ROC-AUC" fill={C.amber} radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
