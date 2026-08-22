"use client";

import { useEffect, useRef, useState } from "react";
import {
  Siren,
  Mic,
  Square,
  Send,
  CheckCircle2,
  Phone,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { createWavRecorder, formatBytes, formatDuration, WavRecorder } from "@/lib/audio";
import { api, ApiError } from "@/lib/api";
import { getUserId } from "@/lib/identity";

export default function EmergencyPage() {
  const [recorder, setRecorder] = useState<WavRecorder | null>(null);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [callerPhone, setCallerPhone] = useState("");
  const [familyPhone, setFamilyPhone] = useState("");
  const timer = useRef<number | null>(null);

  useEffect(() => {
    const rec = createWavRecorder(16000);
    setRecorder(rec);
    // preload saved family contact
    api
      .get<{ settings: { family_phone: string | null } }>(
        `/api/settings?user_id=${getUserId()}`
      )
      .then((d) => setFamilyPhone(d.settings.family_phone || ""))
      .catch(() => {});
    return () => rec.cancel();
  }, []);

  const start = async () => {
    setError(null);
    setSent(false);
    setBlob(null);
    try {
      await recorder!.start();
      setRecording(true);
      const t0 = Date.now();
      setElapsed(0);
      timer.current = window.setInterval(() => {
        setElapsed((Date.now() - t0) / 1000);
      }, 200);
    } catch (e: any) {
      setError(
        e?.name === "NotAllowedError"
          ? "Microphone permission is required for evidence recording."
          : "Could not start recording."
      );
    }
  };

  const stop = async () => {
    if (timer.current) window.clearInterval(timer.current);
    setRecording(false);
    const b = await recorder!.stop();
    if (b.size > 0) setBlob(b);
  };

  const sendAlert = async () => {
    setSending(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("user_id", getUserId());
      form.append("risk_score", "95");
      form.append("risk_level", "RED");
      if (callerPhone.trim()) form.append("caller_phone", callerPhone.trim());
      if (familyPhone.trim()) form.append("family_phone", familyPhone.trim());
      if (blob) form.append("audio_file", blob, "panic_evidence.wav");

      await api.upload("/api/emergency-alert", form);
      setSent(true);
      setBlob(null);
      setCallerPhone("");
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Could not send alert.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-extrabold flex items-center gap-2 text-red-400">
          <Siren /> Panic Button
        </h1>
        <p className="text-slate-400 mt-1">
          If you feel threatened during a call, record evidence and instantly
          alert a trusted contact. For immediate danger, call{" "}
          <a href="tel:112" className="text-red-300 font-bold underline">
            112
          </a>{" "}
          first.
        </p>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="card lg:col-span-2 bg-gradient-to-br from-red-600/15 to-red-900/5 border-red-500/30">
          <div className="flex flex-col items-center text-center py-6">
            {recording ? (
              <>
                <div className="relative w-36 h-36 grid place-items-center mb-4">
                  <span className="absolute inset-0 rounded-full bg-red-500/30 animate-pulseRing" />
                  <button
                    onClick={stop}
                    className="relative w-28 h-28 rounded-full bg-red-600 hover:bg-red-500 grid place-items-center text-white shadow-glow"
                    aria-label="Stop recording"
                  >
                    <Square size={36} fill="currentColor" />
                  </button>
                </div>
                <p className="text-3xl font-mono font-bold text-red-300">
                  {formatDuration(elapsed)}
                </p>
                <p className="text-sm text-slate-300 mt-1">
                  Recording evidence (16 kHz WAV)… tap stop when done.
                </p>
              </>
            ) : (
              <>
                <div className="relative w-36 h-36 grid place-items-center mb-4">
                  <button
                    onClick={start}
                    className="w-28 h-28 rounded-full bg-red-600 hover:bg-red-500 grid place-items-center text-white shadow-glow transition-transform hover:scale-105"
                    aria-label="Start recording"
                  >
                    <Mic size={40} />
                  </button>
                </div>
                <p className="text-lg font-bold text-red-200">
                  Press to start recording
                </p>
                <p className="text-sm text-slate-300 mt-1 max-w-sm">
                  Your microphone will capture the call audio as evidence. You
                  can send it with the alert.
                </p>
              </>
            )}
          </div>

          {blob && !sent && (
            <div className="mt-2 rounded-xl bg-black/30 border border-white/10 p-4 space-y-3">
              <p className="text-sm text-emerald-300 font-semibold">
                ✓ Evidence recorded ({formatBytes(blob.size)})
              </p>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="label">Scammer&apos;s number (optional)</label>
                  <input
                    className="input"
                    inputMode="tel"
                    placeholder="9876543210"
                    value={callerPhone}
                    onChange={(e) => setCallerPhone(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label">Alert this contact</label>
                  <input
                    className="input"
                    inputMode="tel"
                    placeholder="Family phone"
                    value={familyPhone}
                    onChange={(e) => setFamilyPhone(e.target.value)}
                  />
                </div>
              </div>
              <button
                onClick={sendAlert}
                disabled={sending}
                className="btn-danger w-full py-3"
              >
                {sending ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <Send size={18} />
                )}
                Send Emergency Alert
              </button>
            </div>
          )}

          {sent && (
            <div className="mt-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-5 text-center">
              <CheckCircle2 className="mx-auto text-emerald-400" size={40} />
              <p className="text-lg font-bold text-emerald-300 mt-2">
                Alert recorded
              </p>
              <p className="text-sm text-slate-300 mt-1">
                Your emergency contact has been notified and the evidence clip
                was saved. If you are in danger, call 112 now.
              </p>
              <button
                onClick={() => setSent(false)}
                className="btn-ghost mt-4"
              >
                Record another
              </button>
            </div>
          )}

          {error && (
            <p className="mt-3 text-sm text-red-300 bg-red-500/10 border border-red-500/20 rounded-lg p-3 flex gap-2">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" /> {error}
            </p>
          )}
        </div>

        <div className="card">
          <h3 className="font-bold mb-3 flex items-center gap-2">
            <Phone className="text-blue-400" size={18} /> Emergency contacts
          </h3>
          <ul className="space-y-2">
            {[
              { name: "National Emergency", num: "112", note: "Police / Fire / Medical" },
              { name: "Cyber Crime Helpline", num: "1930", note: "Financial fraud" },
              { name: "Women Helpline", num: "181", note: "Distress support" },
              { name: "Cyber Crime Portal", num: "cybercrime.gov.in", note: "Online report" },
            ].map((c) => (
              <li
                key={c.num}
                className="flex items-center justify-between bg-black/20 rounded-lg p-3"
              >
                <div>
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-xs text-slate-400">{c.note}</p>
                </div>
                {c.num.includes(".") ? (
                  <a
                    href={`https://${c.num}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-blue-300 font-mono text-sm hover:underline"
                  >
                    {c.num}
                  </a>
                ) : (
                  <a
                    href={`tel:${c.num}`}
                    className="text-blue-300 font-mono font-bold hover:underline"
                  >
                    {c.num}
                  </a>
                )}
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-500 mt-3">
            Set a default family contact in Settings to skip typing it during an
            emergency.
          </p>
        </div>
      </div>
    </div>
  );
}
