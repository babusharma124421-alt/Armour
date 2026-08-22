"use client";

import { useEffect, useState } from "react";
import { Settings as SettingsIcon, Save, CheckCircle2, Trash2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { getUserId, getLanguage, setLanguage } from "@/lib/identity";

export default function SettingsPage() {
  const [familyPhone, setFamilyPhone] = useState("");
  const [lang, setLang] = useState<"en" | "hi">(getLanguage());
  const [autoAlert, setAutoAlert] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<{
        settings: { family_phone: string | null; language: string; auto_alert: boolean };
      }>(`/api/settings?user_id=${getUserId()}`)
      .then((d) => {
        setFamilyPhone(d.settings.family_phone || "");
        if (d.settings.language) setLang(d.settings.language as "en" | "hi");
        setAutoAlert(!!d.settings.auto_alert);
      })
      .catch(() => {});
  }, []);

  const save = async () => {
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const normalized = familyPhone.replace(/\D/g, "").replace(/^91/, "").slice(-10);
      await api.post("/api/settings", {
        user_id: getUserId(),
        family_phone: normalized,
        language: lang,
        auto_alert: autoAlert,
      });
      setLanguage(lang);
      setMsg("Settings saved.");
    } catch (e) {
      setErr(e instanceof ApiError ? e.detail : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  };

  const resetId = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("armour_user_id");
      location.reload();
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl md:text-3xl font-extrabold flex items-center gap-2">
          <SettingsIcon className="text-blue-400" /> Settings
        </h1>
        <p className="text-slate-400 mt-1">
          Configure your emergency contact and preferences. No account required.
        </p>
      </div>

      <div className="card space-y-4">
        <div>
          <label className="label">Trusted family contact (for SMS alerts)</label>
          <div className="flex items-center gap-2 bg-slate-900/60 border border-white/10 rounded-xl px-3 focus-within:border-blue-500">
            <span className="text-slate-500 font-mono">+91</span>
            <input
              className="flex-1 bg-transparent py-3 outline-none text-slate-100"
              inputMode="tel"
              placeholder="10-digit number"
              value={familyPhone.replace(/\D/g, "").replace(/^91/, "").slice(-10)}
              onChange={(e) => setFamilyPhone(e.target.value)}
            />
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Used by the Panic Button. Requires a Fast2SMS API key on the backend
            for real SMS delivery in production; otherwise alerts are logged.
          </p>
        </div>

        <div>
          <label className="label">Preferred language</label>
          <div className="flex gap-2">
            {(["en", "hi"] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold border ${
                  lang === l
                    ? "bg-blue-600 border-blue-500 text-white"
                    : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"
                }`}
              >
                {l === "en" ? "English" : "हिन्दी"}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center gap-3 cursor-pointer select-none">
          <input
            type="checkbox"
            className="w-5 h-5 accent-blue-600"
            checked={autoAlert}
            onChange={(e) => setAutoAlert(e.target.checked)}
          />
          <span className="text-sm text-slate-200">
            Auto-trigger family alert on critical risk scores
          </span>
        </label>

        {msg && (
          <p className="text-sm text-emerald-300 flex items-center gap-2">
            <CheckCircle2 size={16} /> {msg}
          </p>
        )}
        {err && <p className="text-sm text-red-300">{err}</p>}

        <button onClick={save} disabled={saving} className="btn-primary">
          {saving ? "Saving…" : <><Save size={16} /> Save settings</>}
        </button>
      </div>

      <div className="card border-amber-500/20 bg-amber-500/5">
        <h2 className="font-bold text-amber-300 mb-1">Device identity</h2>
        <p className="text-sm text-slate-300 mb-3">
          ARMOUR uses an anonymous per-device ID to remember your history and
          prevent duplicate reports. Resetting it will erase the local
          association (server-side records remain).
        </p>
        <button onClick={resetId} className="btn-ghost text-amber-300 border-amber-500/30">
          <Trash2 size={16} /> Reset device ID
        </button>
      </div>
    </div>
  );
}
