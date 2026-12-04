import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine } from "recharts";
import { C, axisProps, tooltipStyle } from "./theme";
import type { ModelResults } from "../types";

export function RocChart({ data, auc }: { data: ModelResults["curves"]["roc"]; auc: number }) {
  return (
    <div className="h-72">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 18, left: 0 }}>
          <CartesianGrid stroke={C.grid} />
          <XAxis dataKey="fpr" type="number" domain={[0, 1]} {...axisProps} tickFormatter={(v) => v.toFixed(1)} label={{ value: "False positive rate", position: "insideBottom", offset: -10, fill: C.axis, fontSize: 12 }} />
          <YAxis type="number" domain={[0, 1]} {...axisProps} tickFormatter={(v) => v.toFixed(1)} label={{ value: "True positive rate", angle: -90, position: "insideLeft", fill: C.axis, fontSize: 12, dx: 8 }} />
          <ReferenceLine segment={[{ x: 0, y: 0 }, { x: 1, y: 1 }]} stroke={C.axis} strokeDasharray="4 4" />
          <Tooltip {...tooltipStyle} formatter={(v: number) => v.toFixed(3)} labelFormatter={(v) => `FPR ${Number(v).toFixed(3)}`} />
          <Line type="linear" dataKey="tpr" name={`TPR (AUC ${auc.toFixed(3)})`} stroke={C.cyan} strokeWidth={2.5} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PrChart({ data, baseline, ap }: { data: ModelResults["curves"]["pr"]; baseline: number; ap: number }) {
  const sorted = [...data].sort((a, b) => a.recall - b.recall);
  return (
    <div className="h-72">
      <ResponsiveContainer>
        <LineChart data={sorted} margin={{ top: 8, right: 12, bottom: 18, left: 0 }}>
          <CartesianGrid stroke={C.grid} />
          <XAxis dataKey="recall" type="number" domain={[0, 1]} {...axisProps} tickFormatter={(v) => v.toFixed(1)} label={{ value: "Recall", position: "insideBottom", offset: -10, fill: C.axis, fontSize: 12 }} />
          <YAxis type="number" domain={[0, 1]} {...axisProps} tickFormatter={(v) => v.toFixed(1)} label={{ value: "Precision", angle: -90, position: "insideLeft", fill: C.axis, fontSize: 12, dx: 8 }} />
          <ReferenceLine y={baseline} stroke={C.axis} strokeDasharray="4 4" label={{ value: "No-skill baseline", fill: C.axis, fontSize: 11, position: "insideBottomLeft" }} />
          <Tooltip {...tooltipStyle} formatter={(v: number) => v.toFixed(3)} labelFormatter={(v) => `Recall ${Number(v).toFixed(3)}`} />
          <Line type="stepAfter" dataKey="precision" name={`Precision (AP ${ap.toFixed(3)})`} stroke={C.violet} strokeWidth={2.5} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
