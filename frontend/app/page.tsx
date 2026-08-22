"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Mic2,
  PhoneCall,
  Siren,
  GraduationCap,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Activity,
} from "lucide-react";
import { api } from "@/lib/api";
import { getUserId } from "@/lib/identity";
import { Pill } from "@/components/ScoreBar";

interface Stats {
  total_scans: number;
  critical: number;
  suspicious: number;
  safe: number;
  average_risk_score: number;
}

interface TrendingItem {
  phone_number: string;
  report_count: number;
  dominant_type: string;
  last_reported: string;
}

export default function HomePage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [trending, setTrending] = useState<TrendingItem[]>([]);
  const [apiOk, setApiOk] = useState<boolean | null>(null);

  useEffect(() => {
    const uid = getUserId();
    api.get<Stats>(`/api/stats?user_id=${uid}`).then(setStats).catch(() => {});
    api
      .get<{ trending: TrendingItem[] }>(`/api/community-reports?limit=5`)
      .then((d) => setTrending(d.trending))
      .catch(() => {});
    api
      .get<{ status: string }>(`/health`)
      .then(() => setApiOk(true))
      .catch(() => setApiOk(false));
  }, []);

  const quickActions = [
    {
      href: "/detector",
      icon: Mic2,
      title: "Scan a Voice",
      desc: "Detect AI-cloned speech and scam scripts in real time.",
      tone: "from-blue-600/30 to-cyan-500/10 border-blue-500/30",
    },
    {
      href: "/verification",
      icon: PhoneCall,
      title: "Verify a Caller",
      desc: "Check a phone number against community scam reports.",
      tone: "from-indigo-600/30 to-purple-500/10 border-indigo-500/30",
    },
    {
      href: "/emergency",
      icon: Siren,
      title: "Panic Button",
      desc: "Record evidence and instantly alert a trusted contact.",
      tone: "from-red-600/30 to-rose-500/10 border-red-500/30",
    },
    {
      href: "/awareness",
      icon: GraduationCap,
      title: "Awareness Hub",
      desc: "Practice with scam samples, take the quiz, learn tactics.",
      tone: "from-emerald-600/30 to-teal-500/10 border-emerald-500/30",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-blue-600/20 via-slate-900/40 to-slate-900/10 p-6 md:p-10">
        <div className="absolute -top-20 -right-20 w-72 h-72 bg-blue-500/20 rounded-full blur-3xl" />
        <div className="relative">
          <div className="flex items-center gap-2 mb-3">
            <Pill tone="blue">
              <ShieldCheck size={13} /> SIH 2026 · PS 26104
            </Pill>
            {apiOk !== null && (
              <Pill tone={apiOk ? "green" : "red"}>
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    apiOk ? "bg-emerald-400" : "bg-red-400"
                  }`}
                />
                {apiOk ? "Engine online" : "Engine offline"}
              </Pill>
            )}
          </div>
          <h1 className="text-3xl md:text-5xl font-extrabold leading-tight">
            Your AI shield against
            <span className="block bg-gradient-to-r from-blue-400 to-cyan-300 bg-clip-text text-transparent">
              voice deepfakes & scam calls.
            </span>
          </h1>
          <p className="mt-4 text-slate-300 max-w-2xl">
            ARMOUR fuses voice authenticity, transcript scam-pattern detection,
            behavioural analysis and community caller reports into a single
            0–100 fraud-risk score — so you know in seconds whether to trust a call.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/detector" className="btn-primary">
              <Mic2 size={18} /> Start Scanning
            </Link>
            <Link href="/awareness" className="btn-ghost">
              <GraduationCap size={18} /> Learn & Practice
            </Link>
            <a href="tel:1930" className="btn-danger">
              <Siren size={18} /> Call 1930
            </a>
          </div>
        </div>
      </section>

      {/* Quick actions */}
      <section>
        <h2 className="text-lg font-bold mb-3 flex items-center gap-2">
          <Activity size={18} className="text-blue-400" /> Quick actions
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {quickActions.map((a) => {
            const Icon = a.icon;
            return (
              <Link
                key={a.href}
                href={a.href}
                className={`card bg-gradient-to-br ${a.tone} hover:scale-[1.02] transition-transform`}
              >
                <Icon size={26} className="text-white mb-3" />
                <h3 className="font-bold text-lg">{a.title}</h3>
                <p className="text-sm text-slate-300 mt-1">{a.desc}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Stats + trending */}
      <section className="grid lg:grid-cols-3 gap-5">
        <div className="card lg:col-span-1">
          <h3 className="font-bold mb-4 flex items-center gap-2">
            <ShieldAlert size={18} className="text-amber-400" /> Your protection
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <StatBox label="Scans" value={stats?.total_scans ?? 0} accent="text-blue-300" />
            <StatBox label="Avg risk" value={stats?.average_risk_score ?? 0} accent="text-slate-100" suffix="/100" />
            <StatBox label="Critical" value={stats?.critical ?? 0} accent="text-red-400" />
            <StatBox label="Safe" value={stats?.safe ?? 0} accent="text-emerald-400" />
          </div>
        </div>

        <div className="card lg:col-span-2">
          <h3 className="font-bold mb-4 flex items-center gap-2">
            <TrendingUp size={18} className="text-red-400" /> Trending scam numbers
          </h3>
          {trending.length === 0 ? (
            <p className="text-sm text-slate-400">Loading community reports…</p>
          ) : (
            <ul className="divide-y divide-white/5">
              {trending.map((t) => (
                <li key={t.phone_number} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-mono font-semibold">{t.phone_number}</p>
                    <p className="text-xs text-slate-400 capitalize">
                      {t.dominant_type.replace(/_/g, " ")}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-red-400">{t.report_count} reports</p>
                    <Link
                      href={`/verification?phone=${encodeURIComponent(t.phone_number)}`}
                      className="text-xs text-blue-300 hover:underline"
                    >
                      Check →
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

function StatBox({
  label,
  value,
  accent,
  suffix,
}: {
  label: string;
  value: number;
  accent: string;
  suffix?: string;
}) {
  return (
    <div className="rounded-xl bg-black/20 border border-white/5 p-3">
      <p className="text-xs uppercase tracking-wide text-slate-400">{label}</p>
      <p className={`text-2xl font-extrabold ${accent}`}>
        {value}
        {suffix && <span className="text-sm text-slate-400">{suffix}</span>}
      </p>
    </div>
  );
}
