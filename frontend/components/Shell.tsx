"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  ShieldCheck,
  Mic2,
  PhoneCall,
  Siren,
  GraduationCap,
  History,
  Settings,
  Menu,
  X,
  Activity,
} from "lucide-react";

const NAV = [
  { href: "/", label: "Dashboard", icon: Activity },
  { href: "/detector", label: "Detector", icon: Mic2 },
  { href: "/verification", label: "Caller Check", icon: PhoneCall },
  { href: "/emergency", label: "Emergency", icon: Siren },
  { href: "/awareness", label: "Awareness", icon: GraduationCap },
  { href: "/history", label: "History", icon: History },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Mobile header */}
      <header className="md:hidden sticky top-0 z-40 flex items-center justify-between px-4 py-3 bg-slate-900/80 backdrop-blur border-b border-white/10">
        <Link href="/" className="flex items-center gap-2 font-extrabold text-lg">
          <ShieldCheck className="text-blue-500" /> ARMOUR
        </Link>
        <button
          className="p-2 rounded-lg bg-white/5 border border-white/10"
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle navigation"
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>

      {/* Sidebar */}
      <aside
        className={`${
          open ? "block" : "hidden"
        } md:block md:w-64 md:min-h-screen border-r border-white/10 bg-slate-900/60 backdrop-blur p-4`}
      >
        <Link href="/" className="hidden md:flex items-center gap-2 px-2 py-3 mb-4">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 grid place-items-center shadow-glow">
            <ShieldCheck size={20} className="text-white" />
          </div>
          <div>
            <p className="font-extrabold text-lg leading-none">ARMOUR</p>
            <p className="text-[11px] text-slate-400">Voice Integrity Shield</p>
          </div>
        </Link>

        <nav className="flex md:flex-col gap-1 overflow-x-auto">
          {NAV.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname?.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? "bg-blue-600 text-white shadow-glow"
                    : "text-slate-300 hover:bg-white/5"
                }`}
              >
                <Icon size={18} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:block mt-8 p-4 rounded-2xl border border-white/10 bg-white/5">
          <p className="text-xs font-bold text-blue-300 uppercase tracking-wide">
            Cyber Crime Helpline
          </p>
          <a
            href="tel:1930"
            className="mt-1 block text-2xl font-extrabold text-white"
          >
            1930
          </a>
          <p className="text-xs text-slate-400 mt-1">
            Call immediately if money was lost in a fraud.
          </p>
        </div>
      </aside>

      <main className="flex-1 min-w-0">
        <div className="max-w-6xl mx-auto p-4 md:p-8 pb-24">{children}</div>
      </main>
    </div>
  );
}
