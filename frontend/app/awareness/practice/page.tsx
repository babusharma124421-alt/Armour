"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Play,
  Eye,
  EyeOff,
  ShieldAlert,
  CheckCircle2,
} from "lucide-react";
import { Pill } from "@/components/ScoreBar";

interface Sample {
  id: number;
  title: string;
  scam_type: string;
  risk_level: "RED" | "YELLOW" | "GREEN";
  transcript: string;
  explanation: string;
}

const toneMap = {
  RED: "red",
  YELLOW: "amber",
  GREEN: "green",
} as const;

export default function PracticePage() {
  const [samples, setSamples] = useState<Sample[]>([]);
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});

  useEffect(() => {
    fetch("/api/scam-samples")
      .then((r) => r.json())
      .then((d) => setSamples(d.samples));
  }, []);

  const toggle = (id: number) =>
    setRevealed((r) => ({ ...r, [id]: !r[id] }));

  return (
    <div className="space-y-5">
      <Link href="/awareness" className="inline-flex items-center gap-1 text-sm text-slate-400 hover:text-white">
        <ArrowLeft size={16} /> Back
      </Link>

      <div>
        <h1 className="text-2xl font-extrabold">Scam Practice Simulator</h1>
        <p className="text-slate-400 mt-1">
          Read each caller script, decide if it&apos;s a scam, then reveal the
          analysis and the red flags.
        </p>
      </div>

      <div className="grid gap-4">
        {samples.map((s) => {
          const isScam = s.risk_level !== "GREEN";
          const open = !!revealed[s.id];
          return (
            <div
              key={s.id}
              className={`card border-l-4 ${
                isScam ? "border-red-500/60" : "border-emerald-500/60"
              }`}
            >
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <h2 className="text-lg font-bold flex items-center gap-2">
                    <Play size={16} className="text-blue-400" /> {s.title}
                  </h2>
                  <p className="text-xs text-slate-400 capitalize mt-0.5">
                    {s.scam_type.replace(/_/g, " ")}
                  </p>
                </div>
                {open && <Pill tone={toneMap[s.risk_level]}>{s.risk_level}</Pill>}
              </div>

              <div className="rounded-xl bg-black/30 border border-white/5 p-4">
                <p className="text-sm text-slate-200 italic leading-relaxed">
                  “{s.transcript}”
                </p>
              </div>

              {open && (
                <div
                  className={`mt-3 rounded-xl p-3 border ${
                    isScam
                      ? "bg-red-500/10 border-red-500/20"
                      : "bg-emerald-500/10 border-emerald-500/20"
                  }`}
                >
                  <p
                    className={`font-bold flex items-center gap-2 ${
                      isScam ? "text-red-300" : "text-emerald-300"
                    }`}
                  >
                    {isScam ? (
                      <>
                        <ShieldAlert size={16} /> This is a scam
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={16} /> This looks legitimate
                      </>
                    )}
                  </p>
                  <p className="text-sm text-slate-200 mt-1">{s.explanation}</p>
                </div>
              )}

              <button onClick={() => toggle(s.id)} className="btn-ghost mt-3">
                {open ? (
                  <>
                    <EyeOff size={16} /> Hide analysis
                  </>
                ) : (
                  <>
                    <Eye size={16} /> Reveal analysis
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
