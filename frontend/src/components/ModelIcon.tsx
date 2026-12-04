import {
  BarChart3, BrainCircuit, Cpu, GitBranch, Hash, Layers, Mountain, Network, Orbit, Rocket, Ruler,
  Shuffle, Slash, Spline, Split, Sprout, ToggleLeft, TrendingUp, Trees, Waves, Zap, type LucideProps,
} from "lucide-react";
import type { ComponentType } from "react";

const MAP: Record<string, ComponentType<LucideProps>> = {
  TrendingUp, Ruler, Network, GitBranch, Trees, Sprout, Rocket, BarChart3, Layers, Orbit, Slash,
  Waves, ToggleLeft, Hash, Split, Spline, BrainCircuit, Shuffle, Mountain, Zap,
};

export function ModelIcon({ name, size = 16, className = "" }: { name: string; size?: number; className?: string }) {
  const Icon = MAP[name] ?? Cpu;
  return <Icon size={size} className={className} />;
}
