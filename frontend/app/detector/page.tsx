"use client";

import { useState } from "react";
import { Loader2, Search, AlertTriangle } from "lucide-react";
import { AudioCapture } from "@/components/AudioCapture";
import { FullReport } from "@/components/FullReport";
import { api, FullResult, ApiError } from "@/lib/api";
import { getUserId } from "@/lib/identity";

export default function DetectorPage() {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [filename, setFilename] = useState<string>("");
  const [transcript, setTranscript] = useState<string>("");
  const [callerPhone, setCallerPhone] = useState<string>("");
  const [language, setLanguage] = useState<string>("auto");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<FullResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canAnalyze = (blob && blob.size > 0) || transcript.trim().length > 0;

  const analyze = async () => {
    setError(null);
    setResult(null);
    if (!canAnalyze) return;
    setLoading(true);
    try {
      const form = new FormData();
      form.append("user_id", getUserId());
      form.append("language", language);
      if (blob && blob.size > 0) {
        form.append("audio_file", blob, filename || "recording.wav");
      }
      if (transcript.trim()) {
        form.append("transcript", transcript.trim());
      }
      if (callerPhone.trim()) {
        form.append("caller_phone", callerPhone.trim());
      }
      const data = await api.upload<FullResult>("/api/analyze/full", form);
      setResult(data);
    } catch (e) {
      setError(
        e instanceof ApiError ? e.detail : "Analysis failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-extrabold">Voice & Call Detector</h1>
        <p className="text-slate-400 mt-1">
          Upload or record audio, optionally paste the transcript, and get a fused
          fraud-risk score across voice, script, behaviour and caller context.
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <AudioCapture
          onAudio={(b, name) => {
            setBlob(b.size ? b : null);
            setFilename(name);
          }}
        />

        <div className="card space-y-4">
          <h3 className="font-bold">Analysis context</h3>

          <div>
            <label className="label">Caller phone (optional)</label>
            <input
              className="input"
              inputMode="tel"
              placeholder="e.g. 9876543210"
              value={callerPhone}
              onChange={(e) => setCallerPhone(e.target.value)}
            />
            <p className="text-xs text-slate-500 mt-1">
              We&apos;ll check this number against community scam reports.
            </p>
          </div>

          <div>
            <label className="label">Transcript (optional but recommended)</label>
            <textarea
              className="input min-h-[120px] resize-y"
              placeholder={
                blob
                  ? "Leave blank to auto-transcribe (Whisper). Or paste the call transcript here for reliable keyword/behavior analysis."
                  : "Paste a transcript of the call for scam-keyword and behavioural analysis. Recordings are optional."
              }
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
            />
          </div>

          <div>
            <label className="label">Language</label>
            <div className="flex gap-2">
              {[
                { v: "auto", l: "Auto-detect" },
                { v: "en", l: "English" },
                { v: "hi", l: "हिन्दी" },
              ].map((opt) => (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => setLanguage(opt.v)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-semibold border ${
                    language === opt.v
                      ? "bg-blue-600 border-blue-500 text-white"
                      : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"
                  }`}
                >
                  {opt.l}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={analyze}
            disabled={!canAnalyze || loading}
            className="btn-primary w-full py-3"
          >
            {loading ? (
              <>
                <Loader2 size={18} className="animate-spin" /> Analyzing…
              </>
            ) : (
              <>
                <Search size={18} /> Run Full Analysis
              </>
            )}
          </button>

          {error && (
            <p className="text-sm text-red-300 bg-red-500/10 border border-red-500/20 rounded-lg p-3 flex gap-2">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              {error}
            </p>
          )}
        </div>
      </div>

      {loading && <LoadingSkeleton />}

      {result && !loading && <FullReport result={result} />}

      {!result && !loading && (
        <div className="card border-dashed text-center text-slate-400">
          <p>
            Your full risk report will appear here. For a quick test, paste a
            scam transcript like: <em>&ldquo;Main CBI se bol raha hoon, turant
            paise transfer karo warna giraftari hogi&rdquo;</em> and hit analyze.
          </p>
        </div>
      )}
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="card space-y-4">
      <div className="h-6 w-48 rounded shimmer" />
      <div className="h-40 rounded-xl shimmer" />
      <div className="grid md:grid-cols-2 gap-4">
        <div className="h-32 rounded-xl shimmer" />
        <div className="h-32 rounded-xl shimmer" />
      </div>
    </div>
  );
}
