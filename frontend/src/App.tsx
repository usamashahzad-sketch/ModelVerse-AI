import { Route, Routes } from "react-router-dom";
import { AppLayout } from "./layouts/AppLayout";
import Overview from "./pages/Overview";
import DatasetExplorer from "./pages/DatasetExplorer";
import Supervised from "./pages/Supervised";
import Unsupervised from "./pages/Unsupervised";
import TrainAll from "./pages/TrainAll";
import ModelDetail from "./pages/ModelDetail";
import Comparison from "./pages/Comparison";
import Playground from "./pages/Playground";
import About from "./pages/About";
import { EmptyState } from "./components/ui";

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Overview />} />
        <Route path="dataset" element={<DatasetExplorer />} />
        <Route path="supervised" element={<Supervised />} />
        <Route path="unsupervised" element={<Unsupervised />} />
        <Route path="train-all" element={<TrainAll />} />
        <Route path="models" element={<Supervised />} />
        <Route path="models/:key" element={<ModelDetail />} />
        <Route path="comparison" element={<Comparison />} />
        <Route path="playground" element={<Playground />} />
        <Route path="about" element={<About />} />
        <Route path="*" element={<EmptyState title="Page not found" text="Use the sidebar to get back to a section." />} />
      </Route>
    </Routes>
  );
}
