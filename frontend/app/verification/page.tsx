"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  PhoneCall,
  Search,
  AlertTriangle,
  CheckCircle2,
  Flag,
  Loader2,
} from "lucide-react";
import { api, ApiError, CallerResult } from "@/lib/api";
import { getUserId } from "@/lib/identity";
import { Pill } from "@/components/ScoreBar";

const REPORT_TYPES = [
  { v: "digital_arrest", l: "Digital Arrest / Police Threat" },
  { v: "bank_fraud", l: "Bank / Financial Fraud" },
  { v: "tax_fraud", l: "Tax / Income Tax Fraud" },
  { v: "lottery_scam", l: "Lottery / Prize Scam" },
  { v: "job_scam", l: "Job / Task Fraud" },
  { v: "love_scam", l: "Love / Romance Scam" },
  { v: "other", l: "Other" },
];

function VerificationInner() {
  const searchParams = useSearchParams();
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CallerResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  const [reportForm, setReportForm] = useState({
    report_type: "digital_arrest",
    description: "",
    user_location: "",
  });
  const [reportMsg, setReportMsg] = useState<string | null>(null);
  const [reportErr, setReportErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const q = searchParams.get("phone");
    if (q) {
      setPhone(q);
      runCheck(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const runCheck = async (num?: string) => {
    const target = (num ?? phone).trim();
    if (!target) return;
    setLoading(true);
    setError(null);
    setResult(null);
    setReporting(false);
    setReportMsg(null);
    try {
      const data = await api.post<CallerResult>("/api/caller-check", {
        phone_number: target,
        user_id: getUserId(),
      });
      setResult(data);
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Check failed.");
    } finally {
      setLoading(false);
    }
  };

  const submitReport = async () => {
    if (!result) return;
    setSubmitting(true);
    setReportErr(null);
    try {
      const data = await api.post<{ message: string; tips: string[] }>(
        "/api/report",
        {
          phone_number: result.normalized_number,
          report_type: reportForm.report_type,
          description: reportForm.description,
          user_location: reportForm.user_location,
          user_id: getUserId(),
        }
      );
      setReportMsg(data.message);
      setReporting(false);
      runCheck(result.normalized_number);
    } catch (e) {
      setReportErr(e instanceof ApiError ? e.detail : "Submit failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const tone =
    result?.risk_level === "HIGH"
      ? "red"
      : result?.risk_level === "MEDIUM"
      ? "amber"
      : result?.risk_level === "LOW"
      ? "green"
      : "slate";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-extrabold flex items-center gap-2">
          <PhoneCall className="text-blue-400" /> Caller Verification
        </h1>
        <p className="text-slate-400 mt-1">
          Check a phone number against our community scam database before you
          answer or call back.
        </p>
      </div>

      <div className="card">
        <label className="label">Phone number</label>
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="flex-1 flex items-center gap-2 bg-slate-900/60 border border-white/10 rounded-xl px-3 focus-within:border-blue-500">
            <span className="text-slate-500 font-mono">+91</span>
            <input
              className="flex-1 bg-transparent py-3 outline-none text-slate-100"
              inputMode="tel"
              placeholder="10-digit mobile number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && runCheck()}
            />
          </div>
          <button
            onClick={() => runCheck()}
            disabled={loading || !phone.trim()}
            className="btn-primary"
          >
            {loading ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <Search size={18} />
            )}
            Check Number
          </button>
        </div>
        {error && (
          <p className="mt-3 text-sm text-red-300 bg-red-500/10 border border-red-500/20 rounded-lg p-2">
            {error}
          </p>
        )}
        <p className="text-xs text-slate-500 mt-2">
          Try a seeded test number:{" "}
          {["9876543210", "9123456789", "9000000001"].map((n, i) => (
            <button
              key={n}
              className="text-blue-300 hover:underline mr-2"
              onClick={() => {
                setPhone(n);
                runCheck(n);
              }}
            >
              {n}
              {i < 2 ? "," : ""}
            </button>
          ))}
        </p>
      </div>

      {result && (
        <div
          className={`card border-l-4 ${
            tone === "red"
              ? "border-red-500 bg-red-500/5"
              : tone === "amber"
              ? "border-amber-400 bg-amber-400/5"
              : tone === "green"
              ? "border-emerald-500 bg-emerald-500/5"
              : "border-slate-500 bg-white/5"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <p className="text-xs text-slate-400">Number</p>
              <p className="text-2xl font-mono font-extrabold">
                {result.normalized_number}
              </p>
            </div>
            <Pill tone={tone as any}>
              {result.is_in_database ? (
                <AlertTriangle size={13} />
              ) : (
                <CheckCircle2 size={13} />
              )}
              {result.risk_level} · {result.report_count} report(s)
            </Pill>
          </div>

          <p
            className={`font-semibold ${
              tone === "red"
                ? "text-red-300"
                : tone === "amber"
                ? "text-amber-200"
                : tone === "green"
                ? "text-emerald-300"
                : "text-slate-300"
            }`}
          >
            {result.community_feedback}
          </p>
          <p className="text-sm text-slate-300 mt-1">{result.recommendation}</p>

          {result.reports_summary &&
            Object.keys(result.reports_summary.report_types).length > 0 && (
              <div className="mt-4">
                <p className="text-xs uppercase tracking-wider text-slate-400 font-bold mb-2">
                  Report types
                </p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(result.reports_summary.report_types).map(
                    ([t, c]) => (
                      <span
                        key={t}
                        className="text-xs bg-white/5 border border-white/10 rounded-md px-2 py-1 capitalize"
                      >
                        {t.replace(/_/g, " ")} · {c}
                      </span>
                    )
                  )}
                </div>
              </div>
            )}

          {result.latest_reports && result.latest_reports.length > 0 && (
            <div className="mt-4">
              <p className="text-xs uppercase tracking-wider text-slate-400 font-bold mb-2">
                Latest reports
              </p>
              <div className="space-y-2">
                {result.latest_reports.map((r, i) => (
                  <div
                    key={i}
                    className="bg-black/20 border border-white/5 rounded-lg p-3 text-sm"
                  >
                    <div className="flex justify-between text-xs text-slate-400">
                      <span className="capitalize font-semibold text-slate-300">
                        {r.report_type?.replace(/_/g, " ")}
                        {r.verified && (
                          <span className="ml-2 text-emerald-400">✓ verified</span>
                        )}
                      </span>
                      <span>
                        {r.timestamp
                          ? new Date(r.timestamp).toLocaleDateString()
                          : ""}
                      </span>
                    </div>
                    {r.description && (
                      <p className="text-slate-300 mt-1">{r.description}</p>
                    )}
                    {r.user_location && (
                      <p className="text-xs text-slate-500 mt-1">📍 {r.user_location}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              onClick={() => setReporting((v) => !v)}
              className="btn-ghost"
            >
              <Flag size={16} /> {reporting ? "Cancel report" : "Report this number"}
            </button>
          </div>

          {reporting && (
            <div className="mt-4 space-y-3 bg-black/30 border border-white/10 rounded-xl p-4">
              <div>
                <label className="label">Scam type</label>
                <select
                  className="input"
                  value={reportForm.report_type}
                  onChange={(e) =>
                    setReportForm((f) => ({ ...f, report_type: e.target.value }))
                  }
                >
                  {REPORT_TYPES.map((t) => (
                    <option key={t.v} value={t.v}>
                      {t.l}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Description</label>
                <textarea
                  className="input min-h-[80px]"
                  placeholder="What did the caller say? How did they threaten you?"
                  value={reportForm.description}
                  onChange={(e) =>
                    setReportForm((f) => ({ ...f, description: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className="label">Your location (optional)</label>
                <input
                  className="input"
                  placeholder="City / State"
                  value={reportForm.user_location}
                  onChange={(e) =>
                    setReportForm((f) => ({ ...f, user_location: e.target.value }))
                  }
                />
              </div>
              {reportErr && <p className="text-sm text-red-300">{reportErr}</p>}
              <button
                onClick={submitReport}
                disabled={submitting}
                className="btn-danger w-full"
              >
                {submitting ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Flag size={16} />
                )}
                Submit Report
              </button>
            </div>
          )}

          {reportMsg && (
            <p className="mt-4 text-sm text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-3">
              ✓ {reportMsg}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default function VerificationPage() {
  return (
    <Suspense fallback={<div className="card">Loading…</div>}>
      <VerificationInner />
    </Suspense>
  );
}
