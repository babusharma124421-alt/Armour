"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, XCircle, RotateCcw } from "lucide-react";
import { api } from "@/lib/api";

interface Question {
  id: number;
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}

export default function QuizPage() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    api.get<{ questions: Question[] }>("/api/quiz").then((d) => setQuestions(d.questions));
  }, []);

  if (questions.length === 0) {
    return <div className="card">Loading quiz…</div>;
  }

  if (done) {
    const pct = Math.round((score / questions.length) * 100);
    const tone =
      pct >= 80 ? "text-emerald-400" : pct >= 50 ? "text-amber-400" : "text-red-400";
    return (
      <div className="card text-center max-w-xl mx-auto">
        <h1 className="text-2xl font-extrabold mb-2">Quiz complete</h1>
        <p className={`text-6xl font-extrabold ${tone}`}>{pct}%</p>
        <p className="text-slate-300 mt-2">
          You scored {score} / {questions.length}.
        </p>
        <p className="text-sm text-slate-400 mt-3">
          {pct >= 80
            ? "Excellent — you're well protected against common scams."
            : pct >= 50
            ? "Good start — review the awareness cards to sharpen up."
            : "Take a few minutes to read the awareness cards — scams are evolving fast."}
        </p>
        <div className="flex gap-2 justify-center mt-5">
          <button
            onClick={() => {
              setIdx(0);
              setScore(0);
              setSelected(null);
              setDone(false);
            }}
            className="btn-primary"
          >
            <RotateCcw size={16} /> Retake
          </button>
          <Link href="/awareness" className="btn-ghost">
            Back to hub
          </Link>
        </div>
      </div>
    );
  }

  const q = questions[idx];
  const answered = selected !== null;

  const choose = (i: number) => {
    if (answered) return;
    setSelected(i);
    if (i === q.answer) setScore((s) => s + 1);
  };

  const next = () => {
    if (idx + 1 >= questions.length) {
      setDone(true);
    } else {
      setIdx((i) => i + 1);
      setSelected(null);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <Link href="/awareness" className="inline-flex items-center gap-1 text-sm text-slate-400 hover:text-white">
        <ArrowLeft size={16} /> Back
      </Link>

      <div className="card">
        <div className="flex justify-between items-center mb-3">
          <span className="text-xs text-slate-400 uppercase tracking-wider font-bold">
            Question {idx + 1} / {questions.length}
          </span>
          <span className="text-sm font-mono text-blue-300">Score: {score}</span>
        </div>
        <div className="h-1.5 rounded-full bg-white/10 mb-5">
          <div
            className="h-full bg-gradient-to-r from-blue-500 to-cyan-400 rounded-full transition-all"
            style={{ width: `${((idx + 1) / questions.length) * 100}%` }}
          />
        </div>
        <h2 className="text-lg font-bold mb-4">{q.question}</h2>
        <div className="space-y-2">
          {q.options.map((opt, i) => {
            const isAnswer = i === q.answer;
            const isPicked = i === selected;
            let cls =
              "border-white/10 bg-white/5 hover:bg-white/10 text-slate-200";
            if (answered) {
              if (isAnswer) cls = "border-emerald-500/50 bg-emerald-500/15 text-emerald-200";
              else if (isPicked) cls = "border-red-500/50 bg-red-500/15 text-red-200";
              else cls = "border-white/10 bg-white/5 text-slate-400";
            }
            return (
              <button
                key={i}
                onClick={() => choose(i)}
                disabled={answered}
                className={`w-full text-left border rounded-xl px-4 py-3 flex items-center gap-3 ${cls}`}
              >
                <span className="w-7 h-7 rounded-full border border-current grid place-items-center text-sm font-bold">
                  {String.fromCharCode(65 + i)}
                </span>
                <span className="flex-1">{opt}</span>
                {answered && isAnswer && <CheckCircle2 size={18} />}
                {answered && isPicked && !isAnswer && <XCircle size={18} />}
              </button>
            );
          })}
        </div>

        {answered && (
          <div className="mt-4 rounded-xl bg-black/30 border border-white/10 p-3">
            <p className="text-sm text-slate-200">
              <strong>Why:</strong> {q.explanation}
            </p>
            <button onClick={next} className="btn-primary mt-3">
              {idx + 1 >= questions.length ? "See results" : "Next question →"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
