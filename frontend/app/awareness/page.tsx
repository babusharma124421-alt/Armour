"use client";

import Link from "next/link";
import {
  GraduationCap,
  HelpCircle,
  Layers,
  Phone,
  FlaskConical,
} from "lucide-react";

const MODULES = [
  {
    href: "/awareness/practice",
    icon: FlaskConical,
    title: "Scam Practice Simulator",
    desc: "Read realistic scam transcripts and test whether you can spot the red flags.",
    tone: "from-blue-600/20 to-cyan-500/10 border-blue-500/30",
  },
  {
    href: "/awareness/quiz",
    icon: HelpCircle,
    title: "Risk Awareness Quiz",
    desc: "7 quick questions to sharpen your scam-detection instincts.",
    tone: "from-purple-600/20 to-fuchsia-500/10 border-purple-500/30",
  },
  {
    href: "/awareness/cards",
    icon: Layers,
    title: "Tactics Awareness Cards",
    desc: "Swipe through the most common scam tactics and how to beat them.",
    tone: "from-emerald-600/20 to-teal-500/10 border-emerald-500/30",
  },
  {
    href: "/awareness/helplines",
    icon: Phone,
    title: "Helpline Directory",
    desc: "Verified numbers for cyber crime, banking, and emergency support.",
    tone: "from-amber-600/20 to-orange-500/10 border-amber-500/30",
  },
];

export default function AwarenessPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-extrabold flex items-center gap-2">
          <GraduationCap className="text-emerald-400" /> Awareness Hub
        </h1>
        <p className="text-slate-400 mt-1">
          Learn how scammers operate, practice spotting them, and know who to
          call when something goes wrong.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        {MODULES.map((m) => {
          const Icon = m.icon;
          return (
            <Link
              key={m.href}
              href={m.href}
              className={`card bg-gradient-to-br ${m.tone} hover:scale-[1.02] transition-transform`}
            >
              <Icon size={28} className="mb-3 text-white" />
              <h2 className="text-lg font-bold">{m.title}</h2>
              <p className="text-sm text-slate-300 mt-1">{m.desc}</p>
            </Link>
          );
        })}
      </div>

      <div className="card bg-blue-600/10 border-blue-500/30">
        <h2 className="font-bold text-lg mb-2">🛡️ The ARMOUR safety rules</h2>
        <ul className="text-sm text-slate-200 space-y-2">
          <li>✅ <strong>Never</strong> share OTP, UPI PIN, CVV, or Aadhaar with anyone over a call.</li>
          <li>✅ <strong>Never</strong> install AnyDesk/TeamViewer at a caller&apos;s request.</li>
          <li>✅ Real agencies never demand money to &ldquo;avoid arrest&rdquo;.</li>
          <li>✅ If it sounds urgent and secret — it&apos;s almost always a scam.</li>
          <li>✅ Verify voice-cloned requests by calling back on a saved number.</li>
          <li>✅ Lost money? Call <a className="text-blue-300 font-bold underline" href="tel:1930">1930</a> within the golden hour.</li>
        </ul>
      </div>
    </div>
  );
}
