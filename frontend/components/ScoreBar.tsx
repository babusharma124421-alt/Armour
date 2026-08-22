"use client";

export function ScoreBar({
  label,
  value,
  hint,
  color,
}: {
  label: string;
  value: number; // 0..1
  hint?: string;
  color?: "red" | "amber" | "green" | "blue";
}) {
  const pct = Math.round(value * 100);
  const colorClass =
    color === "red"
      ? "from-red-500 to-rose-500"
      : color === "amber"
      ? "from-amber-400 to-orange-500"
      : color === "green"
      ? "from-emerald-400 to-green-500"
      : "from-blue-500 to-cyan-400";

  return (
    <div>
      <div className="flex justify-between text-sm mb-1">
        <span className="font-semibold text-slate-200">{label}</span>
        <span className="text-slate-300 font-mono">{pct}%</span>
      </div>
      <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${colorClass} transition-all duration-700`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {hint && <p className="text-xs text-slate-400 mt-1">{hint}</p>}
    </div>
  );
}

export function Pill({
  children,
  tone = "slate",
}: {
  children: React.ReactNode;
  tone?: "red" | "amber" | "green" | "blue" | "slate";
}) {
  const tones: Record<string, string> = {
    red: "bg-red-500/15 text-red-300 border-red-500/30",
    amber: "bg-amber-400/15 text-amber-200 border-amber-400/30",
    green: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    blue: "bg-blue-500/15 text-blue-300 border-blue-500/30",
    slate: "bg-white/5 text-slate-300 border-white/10",
  };
  return (
    <span className={`badge border ${tones[tone]}`}>{children}</span>
  );
}
