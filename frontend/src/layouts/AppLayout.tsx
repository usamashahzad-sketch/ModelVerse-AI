import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, Menu, WifiOff, X } from "lucide-react";
import { Sidebar } from "../components/Sidebar";
import { Logo } from "../components/Logo";
import { useModels } from "../hooks/useModels";
import { Spinner } from "../components/ui";

export function AppLayout() {
  const [open, setOpen] = useState(false);
  const { error, refresh, batch } = useModels();
  const loc = useLocation();

  useEffect(() => { // scroll to #hash targets (e.g. the credits section) or to the top on route change
    const main = document.getElementById("main-scroll");
    if (loc.hash) setTimeout(() => document.getElementById(loc.hash.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" }), 250);
    else main?.scrollTo({ top: 0 });
  }, [loc.pathname, loc.hash]);

  const pctDone = batch ? Math.round((batch.done / Math.max(batch.total, 1)) * 100) : 0;
  return (
    <div className="flex h-full">
      <div className="scene"><div className="orb orb-1" /><div className="orb orb-2" /><div className="orb orb-3" /></div>

      <aside className="hidden w-[280px] shrink-0 border-r border-white/[0.07] bg-ink-950/50 backdrop-blur-2xl lg:block"><Sidebar /></aside>

      <AnimatePresence>
        {open && (<>
          <motion.div className="fixed inset-0 z-40 bg-black/70 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
          <motion.aside className="fixed inset-y-0 left-0 z-50 w-[290px] border-r border-white/10 bg-ink-900/95 backdrop-blur-2xl lg:hidden"
            initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }} transition={{ type: "tween", duration: 0.22 }}>
            <button className="absolute right-3 top-5 text-slate-400" onClick={() => setOpen(false)} aria-label="Close menu"><X size={20} /></button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </motion.aside></>)}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-white/[0.07] bg-ink-950/40 px-4 py-3 backdrop-blur-xl lg:hidden">
          <button className="btn-ghost !p-2" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={18} /></button>
          <Logo compact />
        </header>

        {batch?.running && (
          <Link to="/train-all" className="block border-b border-white/[0.07] bg-accent-blue/10 px-6 py-2.5 text-sm text-slate-200 hover:bg-accent-blue/15">
            <div className="flex items-center gap-3"><Spinner size={15} />
              <span>Training all models: {batch.done} of {batch.total} ({pctDone}%){batch.current ? `, now ${batch.items.find((i) => i.key === batch.current)?.name}` : ""}</span></div>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-accent-cyan transition-all duration-500" style={{ width: `${pctDone}%` }} /></div>
          </Link>)}

        {error && (
          <div className="flex flex-wrap items-center gap-3 border-b border-rose-400/20 bg-rose-500/10 px-6 py-2.5 text-sm text-rose-100">
            <WifiOff size={16} /><span className="flex-1">{error}</span><button className="btn-ghost !py-1" onClick={refresh}>Retry</button></div>)}

        <main id="main-scroll" className="flex flex-1 flex-col overflow-y-auto">
          <AnimatePresence mode="wait">
            <motion.div key={loc.pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}
              className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-8 sm:py-8"><Outlet /></motion.div>
          </AnimatePresence>
          <footer className="mt-4 border-t border-white/[0.07] bg-ink-950/30 px-6 py-5 backdrop-blur-xl">
            <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 text-sm text-slate-400">
              <span className="flex items-center gap-2">Presented by
                <Link to="/about#credits" className="font-semibold text-white underline decoration-accent-cyan/50 decoration-2 underline-offset-4 transition-colors hover:text-accent-cyan">Husna Tariq</Link>
                <Heart size={13} className="text-accent-violet" /></span>
              <span className="text-xs text-slate-500">Model Arena · Titanic survival analysis · 20 supervised + 2 unsupervised models</span>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
