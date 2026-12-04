import { Info } from "lucide-react";
import { useModels } from "../hooks/useModels";
import { PageHeader, Skeleton } from "../components/ui";
import { ModelCard } from "./Supervised";

export default function Unsupervised() {
  const { unsupervised, loading } = useModels();
  return (
    <>
      <PageHeader title="Unsupervised learning" subtitle="Clustering groups passengers using only their features. The Survived label is never used for fitting, so there is no accuracy, precision or confusion matrix here." />
      <div className="glass mb-6 flex gap-3 p-4 text-sm leading-relaxed text-slate-300">
        <Info size={18} className="mt-0.5 shrink-0 text-accent-teal" />
        <p>Clustering is judged with <b className="text-white">Silhouette</b> (higher is better, range -1 to 1), <b className="text-white">Davies-Bouldin</b> (lower is better) and <b className="text-white">Calinski-Harabasz</b> (higher is better). These scores are not comparable with supervised classification accuracy, so these models are kept out of the comparison table.</p>
      </div>
      {loading ? <Skeleton className="h-52" /> : <div className="grid gap-4 md:grid-cols-2">{unsupervised.map((m) => <ModelCard key={m.key} m={m} />)}</div>}
    </>
  );
}
