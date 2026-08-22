"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Phone, Globe, Clock } from "lucide-react";

interface Helpline {
  id: number;
  name: string;
  phone: string;
  availability: string;
  website: string;
  description: string;
}

export default function HelplinesPage() {
  const [helplines, setHelplines] = useState<Helpline[]>([]);

  useEffect(() => {
    fetch("/api/helplines")
      .then((r) => r.json())
      .then((d) => setHelplines(d.helplines));
  }, []);

  return (
    <div className="space-y-5">
      <Link href="/awareness" className="inline-flex items-center gap-1 text-sm text-slate-400 hover:text-white">
        <ArrowLeft size={16} /> Back
      </Link>

      <div>
        <h1 className="text-2xl font-extrabold">Helpline Directory</h1>
        <p className="text-slate-400 mt-1">
          Verified official contacts. In an emergency, dial 112.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        {helplines.map((h) => (
          <div key={h.id} className="card">
            <h2 className="font-bold text-lg">{h.name}</h2>
            {h.description && (
              <p className="text-sm text-slate-400 mt-1">{h.description}</p>
            )}
            <div className="mt-3 space-y-1.5 text-sm">
              <p className="flex items-center gap-2">
                <Phone size={14} className="text-blue-400" />
                {h.phone.includes(".") ? (
                  <a
                    href={`https://${h.phone}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-blue-300 font-mono hover:underline"
                  >
                    {h.phone}
                  </a>
                ) : (
                  <a
                    href={`tel:${h.phone.replace(/[^0-9+]/g, "")}`}
                    className="text-blue-300 font-mono font-bold hover:underline"
                  >
                    {h.phone}
                  </a>
                )}
              </p>
              <p className="flex items-center gap-2 text-slate-300">
                <Clock size={14} className="text-slate-400" />
                {h.availability}
              </p>
              {h.website && (
                <a
                  href={h.website}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 text-blue-300 hover:underline"
                >
                  <Globe size={14} /> {h.website.replace(/^https?:\/\//, "")}
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
