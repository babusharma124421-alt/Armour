"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { History as HistoryIcon, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { getUserId } from "@/lib/identity";
import { Pill } from "@/components/ScoreBar";

interface AnalysisRow {
  id: string;
  timestamp: string;
  transcript?: string;
  caller_phone?: string;
  voice_authenticity_score?: number;
  voice_classification?: string;
  scam_intent_score?: number;
  behavior_score?: number;
  caller_risk_score?: number;
  final_risk_score?: number;
  risk_level?: "GREEN" | "YELLOW" | "RED";
  matched_keywords: { keyword: string; category: string; count: number }[];
  risk_factors: string[];
}

const levelTone = {
  RED: "red",
  YELLOW: "amber",
  GREEN: "green",
} as const;

export default function HistoryPage() {
  const [rows, setRows] = useState<AnalysisRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api
      .get<{ analyses: AnalysisRow[] }>(
        `/api/history?user_id=${getUserId()}&limit=50`
      )
      .then((d) => setRows(d.analyses.filter((r) => r.final_risk_score != null)))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold flex items-center gap-2">
            <HistoryIcon className="text-blue-400" /> Scan History
          </h1>
          <p className="text-slate-400 mt-1">
            Your past analyses are stored on this device.
          </p>
        </div>
        <button onClick={load} className="btn-ghost">
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="card space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 rounded-xl shimmer" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="card text-center text-slate-400 py-12">
          <p className="mb-3">No scans yet.</p>
          <Link href="/detector" className="btn-primary inline-flex">
            Run your first scan
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((r) => (
            <div key={r.id} className="card">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <p className="text-xs text-slate-400">
                    {new Date(r.timestamp).toLocaleString()}
                  </p>
                  <p className="text-lg font-extrabold mt-0.5">
                    Risk score: {r.final_risk_score}
                    <span className="text-sm text-slate-400 font-normal">
                      {" "}/ 100
                    </span>
                  </p>
                  {r.caller_phone && (
                    <p className="text-sm font-mono text-slate-300 mt-0.5">
                      📞 {r.caller_phone}
                    </p>
                  )}
                </div>
                <Pill tone={r.risk_level ? levelTone[r.risk_level] : "slate"}>
                  {r.risk_level}
                </Pill>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3 text-xs">
                <Metric label="Voice" value={r.voice_authenticity_score} />
                <Metric label="Script" value={r.scam_intent_score} />
                <Metric label="Behavior" value={r.behavior_score} />
                <Metric label="Caller" value={r.caller_risk_score} />
              </div>

              {r.risk_factors && r.risk_factors.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {r.risk_factors.slice(0, 4).map((f, i) => (
                    <span
                      key={i}
                      className="text-xs bg-amber-500/10 text-amber-200 border border-amber-500/20 rounded-md px-2 py-0.5"
                    >
                      {f}
                    </span>
                  ))}
                </div>
              )}

              {r.transcript && (
                <p className="mt-3 text-xs text-slate-400 line-clamp-2 italic">
                  “{r.transcript}”
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value?: number }) {
  const pct = value != null ? Math.round(value * 100) : null;
  return (
    <div className="bg-black/20 rounded-lg p-2 border border-white/5">
      <p className="text-slate-400">{label}</p>
      <p className="font-mono font-bold text-slate-100">
        {pct != null ? `${pct}%` : "—"}
      </p>
    </div>
  );
}
