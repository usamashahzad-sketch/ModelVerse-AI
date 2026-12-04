import { Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { C, axisProps, tooltipStyle } from "./theme";
import type { ImportanceItem, Metrics } from "../types";

export function TrainTestChart({ train, test }: { train: Metrics; test: Metrics }) {
  const rows = (["accuracy", "precision", "recall", "f1", "roc_auc"] as const).map((k) => ({
    metric: { accuracy: "Accuracy", precision: "Precision", recall: "Recall", f1: "F1", roc_auc: "ROC-AUC" }[k],
    Training: train[k], Testing: test[k],
  }));
  return (
    <div className="h-72">
      <ResponsiveContainer>
        <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -12 }} barGap={4}>
          <CartesianGrid stroke={C.grid} vertical={false} />
          <XAxis dataKey="metric" {...axisProps} />
          <YAxis domain={[0, 1]} ticks={[0, 0.25, 0.5, 0.75, 1]} {...axisProps} tickFormatter={(v) => v.toFixed(2)} />
          <Tooltip {...tooltipStyle} formatter={(v: number) => v.toFixed(3)} />
          <Legend wrapperStyle={{ fontSize: 12, color: C.axis }} />
          <Bar dataKey="Training" fill={C.blue} radius={[5, 5, 0, 0]} />
          <Bar dataKey="Testing" fill={C.cyan} radius={[5, 5, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ImportanceChart({ items, signed }: { items: ImportanceItem[]; signed: boolean }) {
  const top = items.slice(0, 12);
  return (
    <div style={{ height: Math.max(220, top.length * 30 + 30) }}>
      <ResponsiveContainer>
        <BarChart data={top} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 8 }}>
          <CartesianGrid stroke={C.grid} horizontal={false} />
          <XAxis type="number" {...axisProps} />
          <YAxis type="category" dataKey="feature" width={118} {...axisProps} />
          <Tooltip {...tooltipStyle} formatter={(v: number) => v.toFixed(4)} />
          <Bar dataKey="value" name={signed ? "Weight" : "Importance"} radius={[0, 5, 5, 0]}>
            {top.map((d, i) => <Cell key={i} fill={signed && d.value < 0 ? C.rose : C.cyan} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
