"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Mic2,
  PhoneCall,
  Brain,
  FileText,
  ShieldAlert,
} from "lucide-react";
import type { FullResult } from "@/lib/api";
import { RiskGauge } from "./RiskGauge";
import { Pill, ScoreBar } from "./ScoreBar";

function Section({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="card">
      <h3 className="flex items-center gap-2 font-bold text-slate-100 mb-3">
        <span className="text-blue-400">{icon}</span>
        {title}
      </h3>
      {children}
    </div>
  );
}

export function FullReport({ result }: { result: FullResult }) {
  const { voice, script, behavior, caller, risk } = result;
  const voiceSynth = voice.voice_authenticity_score;
  const isHuman = voice.classification === "HUMAN";

  return (
    <div className="space-y-5">
      {/* Top: gauge + reasoning */}
      <div className="card flex flex-col lg:flex-row items-center gap-6">
        <RiskGauge
          score={risk.final_fraud_risk_score}
          level={risk.risk_level}
        />
        <div className="flex-1 w-full">
          <h2 className="text-xl font-extrabold mb-2">Analysis Report</h2>
          <ul className="space-y-2 mb-4">
            {risk.reasoning.map((r, i) => (
              <li key={i} className="flex gap-2 text-sm text-slate-200">
                <ShieldAlert size={16} className="mt-0.5 text-amber-400 shrink-0" />
                <span>{r}</span>
              </li>
            ))}
          </ul>
          <div className="rounded-xl bg-black/30 border border-white/10 p-3">
            <p className="text-xs uppercase tracking-wider text-slate-400 font-bold mb-2">
              Recommended actions
            </p>
            <ul className="space-y-1.5">
              {risk.recommendations.map((rec, i) => (
                <li key={i} className="text-sm text-slate-100 flex gap-2">
                  <CheckCircle2 size={15} className="mt-0.5 text-green-400 shrink-0" />
                  {rec}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        {/* Voice */}
        <Section icon={<Mic2 size={18} />} title="Voice Authenticity">
          <div className="flex items-center justify-between mb-3">
            {voice.mode === "skipped" ? (
              <Pill tone="slate">No audio provided</Pill>
            ) : (
              <Pill tone={isHuman ? "green" : "red"}>
                {isHuman ? "Real Human Voice" : "Likely AI / Synthetic"}
              </Pill>
            )}
            <span className="text-xs text-slate-400">
              {voice.mode === "heuristic"
                ? "acoustic heuristic"
                : voice.mode === "skipped"
                ? "not run"
                : voice.model_name}
            </span>
          </div>
          {voice.mode === "skipped" ? (
            <p className="text-sm text-slate-400">
              Voice authenticity was not assessed because no audio was uploaded.
              Record or upload a clip to enable deepfake detection.
            </p>
          ) : (
            <>
              <ScoreBar
                label="Synthetic probability"
                value={voiceSynth}
                color={isHuman ? "green" : "red"}
              />
              <ScoreBar
                label="Model confidence"
                value={voice.confidence}
                color="blue"
                hint={`Human ${(voice.raw_logits.human * 100).toFixed(0)}% · Synthetic ${(
                  voice.raw_logits.synthetic * 100
                ).toFixed(0)}%`}
              />
            </>
          )}
          {voice.model_note && (
            <p className="mt-3 text-xs text-amber-300/90 flex gap-1.5">
              <Info size={13} className="mt-0.5 shrink-0" />
              {voice.model_note}
            </p>
          )}
        </Section>

        {/* Script */}
        <Section icon={<FileText size={18} />} title="Script & Keywords">
          {script.transcript ? (
            <p className="text-sm text-slate-200 italic bg-black/30 rounded-lg p-3 mb-3 border border-white/5 max-h-28 overflow-auto">
              “{script.transcript}”
            </p>
          ) : (
            <p className="text-sm text-slate-400 mb-3">
              No transcript available.{script.asr_note ? ` ${script.asr_note}` : ""}
            </p>
          )}
          <ScoreBar
            label="Scam-intent score"
            value={script.scam_intent_score}
            color={script.scam_intent_score > 0.6 ? "red" : "amber"}
          />
          {script.threat_categories.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3">
              {script.threat_categories.map((c) => (
                <Pill key={c} tone="red">
                  {c.replace(/_/g, " ")}
                </Pill>
              ))}
            </div>
          )}
          {script.matched_keywords.length > 0 && (
            <div className="mt-3">
              <p className="text-xs text-slate-400 mb-1.5">Matched terms:</p>
              <div className="flex flex-wrap gap-1.5">
                {script.matched_keywords.slice(0, 10).map((k, i) => (
                  <span
                    key={i}
                    className="text-xs bg-white/5 border border-white/10 rounded-md px-2 py-0.5 text-slate-200"
                  >
                    {k.keyword} ×{k.count}
                  </span>
                ))}
              </div>
            </div>
          )}
        </Section>

        {/* Behavior */}
        <Section icon={<Brain size={18} />} title="Behavioral Analysis">
          <ScoreBar
            label="Overall manipulation score"
            value={behavior.behavior_score}
            color={behavior.behavior_score > 0.6 ? "red" : "amber"}
          />
          <div className="mt-3 space-y-2">
            {Object.entries(behavior.behavior_categories).map(([k, v]) => (
              <div key={k}>
                <div className="flex justify-between text-xs text-slate-300">
                  <span className="capitalize">{k.replace(/_/g, " ")}</span>
                  <span className="font-mono">{(v.score * 100).toFixed(0)}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full ${
                      v.score > 0.5
                        ? "bg-red-500"
                        : v.score > 0.25
                        ? "bg-amber-400"
                        : "bg-emerald-500"
                    }`}
                    style={{ width: `${v.score * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          {behavior.risk_factors.length > 0 && (
            <ul className="mt-3 space-y-1">
              {behavior.risk_factors.map((f, i) => (
                <li key={i} className="text-xs text-amber-200 flex gap-1.5">
                  <AlertTriangle size={12} className="mt-0.5 shrink-0" /> {f}
                </li>
              ))}
            </ul>
          )}
        </Section>

        {/* Caller */}
        <Section icon={<PhoneCall size={18} />} title="Caller Context">
          {caller ? (
            <>
              <div className="flex items-center justify-between mb-3">
                <span className="font-mono text-slate-100">
                  {caller.normalized_number}
                </span>
                <Pill
                  tone={
                    caller.risk_level === "HIGH"
                      ? "red"
                      : caller.risk_level === "MEDIUM"
                      ? "amber"
                      : caller.risk_level === "LOW"
                      ? "green"
                      : "slate"
                  }
                >
                  {caller.risk_level}
                </Pill>
              </div>
              <ScoreBar
                label="Caller risk"
                value={caller.caller_risk_score}
                color={
                  caller.risk_level === "HIGH"
                    ? "red"
                    : caller.risk_level === "MEDIUM"
                    ? "amber"
                    : "green"
                }
                hint={`${caller.report_count} community report(s)`}
              />
              <p className="text-sm text-slate-300 mt-3">
                {caller.community_feedback}
              </p>
              <p className="text-xs text-slate-400 mt-1">{caller.recommendation}</p>
            </>
          ) : (
            <p className="text-sm text-slate-400">
              No caller number provided for this scan.
            </p>
          )}
        </Section>
      </div>

      {/* Score breakdown */}
      <div className="card">
        <h3 className="font-bold mb-3 text-slate-100">Score Breakdown (transparent)</h3>
        <div className="space-y-2 text-sm">
          {Object.entries(risk.scores_breakdown).map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-3">
              <span className="capitalize text-slate-300 w-48">
                {k.replace(/_/g, " ")}
              </span>
              <span className="font-mono text-slate-400 w-16 text-right">
                {(v.score * 100).toFixed(0)}%
              </span>
              <span className="text-slate-500 w-12 text-right">×{v.weight.toFixed(2)}</span>
              <span className="text-slate-500 w-8 text-center">=</span>
              <span className="font-mono font-bold text-slate-100 w-16 text-right">
                {v.weighted.toFixed(1)}
              </span>
            </div>
          ))}
          <div className="border-t border-white/10 pt-2 flex justify-between font-extrabold">
            <span>Final fraud risk</span>
            <span className="text-blue-400">{risk.final_fraud_risk_score}/100</span>
          </div>
        </div>
      </div>
    </div>
  );
}
