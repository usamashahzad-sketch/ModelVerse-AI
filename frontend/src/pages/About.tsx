import { Card, PageHeader } from "../components/ui";
import { LogoMark } from "../components/Logo";

const STEPS = [
  ["Load", "The Titanic CSV is downloaded once from the datasciencedojo repository and cached locally."],
  ["Split first", "A stratified 80/20 split (random_state 42) is made before any preprocessing, and reused for all 20 models."],
  ["Impute", "Age and Fare use the training median; Embarked and Pclass use the most frequent value. Fitted on training data only."],
  ["Encode and scale", "Pclass, Sex and Embarked are one-hot encoded. Age, SibSp, Parch and Fare are standardised (min-max for the two Naive Bayes models that need non-negative input)."],
  ["Cross-validate", "Stratified 5-fold CV on the training set. The whole pipeline is refitted per fold."],
  ["Fit and evaluate", "The pipeline is fitted on the training set and scored once on the untouched test set."],
];

const NOTES = [
  "Linear Regression is a regression model. Its output is thresholded at 0.5 to make class labels, and its 'probability' is the output clipped to [0, 1]. It is not calibrated.",
  "Linear SVC, Ridge Classifier and the SGD Classifier (hinge loss) have no probability output. ROC and PR curves use their decision function, and the playground shows the raw score instead of a probability.",
  "Feature importance uses the model's native importances or coefficients when they exist. Models without them (KNN, RBF SVM, Gaussian NB, QDA, MLP, HistGradientBoosting) use permutation importance on the test set.",
  "Class imbalance (about 38% survivors) is handled with class_weight='balanced' where supported, and scale_pos_weight for XGBoost, computed from training labels only.",
  "The Titanic test set has only 179 passengers, so one extra correct prediction moves accuracy by about 0.6 points. Small differences between models are not significant.",
  "Trained pipelines and results are cached in backend/saved_artifacts. Use Retrain on a model page to refresh one.",
];

export default function About() {
  return (
    <>
      <PageHeader title="About this project" subtitle="ML Model Arena compares 20 supervised classifiers (scikit-learn and XGBoost) and 2 unsupervised clustering models on the Titanic data, with every number computed from real training runs." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Pipeline">
          <ol className="space-y-4">{STEPS.map(([t, d], i) => (
            <li key={t} className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-blue/20 text-xs font-bold text-accent-cyan">{i + 1}</span>
              <div><div className="text-sm font-semibold text-white">{t}</div><p className="text-sm leading-relaxed text-slate-400">{d}</p></div></li>))}</ol>
        </Card>
        <Card title="Methodology notes">
          <ul className="space-y-3">{NOTES.map((n) => <li key={n} className="text-sm leading-relaxed text-slate-300">{n}</li>)}</ul>
        </Card>
        <Card title="Learning categories" className="lg:col-span-2">
          <div className="grid gap-4 text-sm sm:grid-cols-2">
            <div className="glass-inset p-4"><div className="mb-1 font-semibold text-[#9bbcff]">SUPERVISED (20 models)</div><p className="leading-relaxed text-slate-400">Learn from the Survived label. Evaluated with accuracy, precision, recall, F1, ROC-AUC, confusion matrix and curves, and ranked on the comparison page.</p></div>
            <div className="glass-inset p-4"><div className="mb-1 font-semibold text-[#7ff0df]">UNSUPERVISED (2 models)</div><p className="leading-relaxed text-slate-400">K-Means and Agglomerative Clustering never see the label. Evaluated with Silhouette, Davies-Bouldin and Calinski-Harabasz, and kept separate from the supervised comparison.</p></div>
          </div>
        </Card>
        <Card title="Stack" className="lg:col-span-2">
          <div className="grid gap-4 text-sm sm:grid-cols-2">
            <div><div className="mb-1 font-semibold text-white">Backend</div><p className="text-slate-400">Python, FastAPI, scikit-learn, XGBoost, pandas, NumPy, Joblib.</p></div>
            <div><div className="mb-1 font-semibold text-white">Frontend</div><p className="text-slate-400">React, Vite, TypeScript, Tailwind CSS, Recharts, Framer Motion, Lucide.</p></div>
          </div>
        </Card>
      </div>
      <section id="credits" className="glass mt-5 scroll-mt-6 p-6">
        <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
          <div className="rounded-3xl shadow-[0_12px_40px_-8px_rgba(77,134,255,.6)]"><LogoMark size={72} /></div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">Credits</div>
            <h2 className="mt-1 font-display text-2xl font-semibold text-white">Presented by <span className="gradient-text">Husna Tariq</span></h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-400">Model Arena is an academic machine learning project comparing supervised and unsupervised algorithms on the Titanic dataset. Dataset: datasciencedojo/datasets on GitHub.</p>
          </div>
        </div>
      </section>
    </>
  );
}
