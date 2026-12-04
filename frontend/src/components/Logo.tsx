import { useId } from "react";

/** Model Arena mark: a glass tile holding a three-layer neural network whose output node sits in a ring (the "arena"). */
export function LogoMark({ size = 40 }: { size?: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" role="img" aria-label="Model Arena logo">
      <defs>
        <linearGradient id={`${id}t`} x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4d86ff" stopOpacity=".55" /><stop offset=".55" stopColor="#2dd4ee" stopOpacity=".18" /><stop offset="1" stopColor="#8b7bff" stopOpacity=".5" />
        </linearGradient>
        <linearGradient id={`${id}l`} x1="8" y1="12" x2="40" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#7fb0ff" /><stop offset=".5" stopColor="#2dd4ee" /><stop offset="1" stopColor="#a99bff" />
        </linearGradient>
        <radialGradient id={`${id}n`} cx=".35" cy=".3" r=".9"><stop stopColor="#fff" /><stop offset="1" stopColor="#7fe7f5" /></radialGradient>
      </defs>
      <rect x="1" y="1" width="46" height="46" rx="14" fill={`url(#${id}t)`} stroke="rgba(255,255,255,.28)" />
      <rect x="1.5" y="1.5" width="45" height="22" rx="13" fill="rgba(255,255,255,.07)" />
      <g stroke={`url(#${id}l)`} strokeWidth="1.5" strokeLinecap="round" opacity=".9">
        <path d="M11 14 L24 18 M11 14 L24 31 M11 24 L24 18 M11 24 L24 31 M11 34 L24 18 M11 34 L24 31" />
        <path d="M24 18 L37 24 M24 31 L37 24" />
      </g>
      <circle cx="37" cy="24" r="6.4" stroke={`url(#${id}l)`} strokeWidth="1.5" opacity=".75" />
      {[[11, 14], [11, 24], [11, 34], [24, 18], [24, 31]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.5" fill={`url(#${id}n)`} />)}
      <circle cx="37" cy="24" r="3.4" fill="#2dd4ee" /><circle cx="37" cy="24" r="1.4" fill="#fff" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="rounded-2xl shadow-[0_8px_28px_-6px_rgba(77,134,255,.6)]"><LogoMark size={compact ? 34 : 42} /></div>
      <div className="leading-none">
        <div className="font-display text-[17px] font-semibold tracking-tight text-white">Model <span className="gradient-text">Arena</span></div>
        <div className="mt-1.5 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-slate-400">ML analytics</div>
      </div>
    </div>
  );
}
