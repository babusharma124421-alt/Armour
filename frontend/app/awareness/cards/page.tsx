"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight, ShieldCheck } from "lucide-react";
import { Pill } from "@/components/ScoreBar";

interface Card {
  id: number;
  title: string;
  emoji: string;
  category: string;
  summary: string;
  details: string[];
  safety_tip: string;
}

export default function CardsPage() {
  const [cards, setCards] = useState<Card[]>([]);
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    api_load();
  }, []);

  async function api_load() {
    const res = await fetch("/api/awareness-cards");
    const data = await res.json();
    setCards(data.cards);
  }

  if (cards.length === 0) return <div className="card">Loading…</div>;

  const card = cards[idx];
  const go = (delta: number) =>
    setIdx((i) => (i + delta + cards.length) % cards.length);

  return (
    <div className="space-y-5">
      <Link href="/awareness" className="inline-flex items-center gap-1 text-sm text-slate-400 hover:text-white">
        <ArrowLeft size={16} /> Back
      </Link>

      <h1 className="text-2xl font-extrabold">Common Scam Tactics</h1>

      <div className="relative">
        <div className="card min-h-[380px] bg-gradient-to-br from-blue-600/15 to-slate-900/30">
          <div className="flex items-start justify-between">
            <div>
              <Pill tone="blue">{card.category}</Pill>
              <h2 className="text-2xl font-extrabold mt-2 flex items-center gap-2">
                <span className="text-3xl">{card.emoji}</span>
                {card.title}
              </h2>
            </div>
            <span className="text-sm text-slate-400">
              {idx + 1} / {cards.length}
            </span>
          </div>
          <p className="text-slate-200 mt-3">{card.summary}</p>

          <ul className="mt-4 space-y-2">
            {card.details.map((d, i) => (
              <li key={i} className="flex gap-2 text-sm text-slate-200">
                <span className="text-blue-400">•</span>
                {d}
              </li>
            ))}
          </ul>

          <div className="mt-5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3 flex gap-2">
            <ShieldCheck className="text-emerald-400 shrink-0" size={18} />
            <p className="text-sm text-emerald-200">
              <strong>Safety tip:</strong> {card.safety_tip}
            </p>
          </div>
        </div>

        <div className="flex justify-between mt-4">
          <button onClick={() => go(-1)} className="btn-ghost">
            <ChevronLeft size={18} /> Previous
          </button>
          <div className="flex gap-1.5 items-center">
            {cards.map((_, i) => (
              <button
                key={i}
                onClick={() => setIdx(i)}
                className={`w-2 h-2 rounded-full transition-all ${
                  i === idx ? "bg-blue-400 w-6" : "bg-white/20"
                }`}
                aria-label={`Go to card ${i + 1}`}
              />
            ))}
          </div>
          <button onClick={() => go(1)} className="btn-primary">
            Next <ChevronRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
