"use client";

import { useEffect, useState } from "react";

const LEVEL_STYLES = {
  GREEN: {
    ring: "stroke-green-500",
    glow: "drop-shadow-[0_0_18px_rgba(34,197,94,0.55)]",
    text: "text-green-400",
    bg: "from-green-500/20 to-green-500/5",
    label: "SAFE",
  },
  YELLOW: {
    ring: "stroke-amber-400",
    glow: "drop-shadow-[0_0_18px_rgba(251,191,36,0.55)]",
    text: "text-amber-300",
    bg: "from-amber-400/20 to-amber-400/5",
    label: "SUSPICIOUS",
  },
  RED: {
    ring: "stroke-red-500",
    glow: "drop-shadow-[0_0_22px_rgba(239,68,68,0.6)]",
    text: "text-red-400",
    bg: "from-red-500/20 to-red-500/5",
    label: "CRITICAL",
  },
} as const;

export function RiskGauge({
  score,
  level,
  size = 220,
}: {
  score: number;
  level: "GREEN" | "YELLOW" | "RED";
  size?: number;
}) {
  const [display, setDisplay] = useState(0);
  const style = LEVEL_STYLES[level];
  const stroke = 14;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(100, score));

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const from = display;
    const dur = 800;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(from + (pct - from) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pct]);

  return (
    <div
      className={`relative rounded-3xl bg-gradient-to-br ${style.bg} border border-white/10 p-6 flex flex-col items-center`}
      style={{ width: size + 48 }}
    >
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="rgba(255,255,255,0.08)"
            strokeWidth={stroke}
            fill="none"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            className={`${style.ring} ${style.glow}`}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={circ - (circ * display) / 100}
            style={{ transition: "stroke-dashoffset 0.2s linear" }}
          />
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <p className={`text-5xl font-extrabold ${style.text}`}>{display}</p>
            <p className="text-xs uppercase tracking-widest text-slate-400">
              / 100 risk
            </p>
          </div>
        </div>
      </div>
      <p className={`mt-3 text-lg font-extrabold ${style.text}`}>
        {level === "GREEN" ? "🟢" : level === "YELLOW" ? "🟡" : "🔴"}{" "}
        {style.label}
      </p>
    </div>
  );
}
