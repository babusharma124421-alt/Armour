"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square, Upload, Trash2, Play, Pause } from "lucide-react";
import { createWavRecorder, formatBytes, formatDuration, WavRecorder } from "@/lib/audio";

export function AudioCapture({
  onAudio,
}: {
  onAudio: (blob: Blob, filename: string) => void;
}) {
  const [recorder, setRecorder] = useState<WavRecorder | null>(null);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [filename, setFilename] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const levelRef = useRef<number | null>(null);

  useEffect(() => {
    const rec = createWavRecorder(16000);
    setRecorder(rec);
    return () => {
      rec.cancel();
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (levelRef.current) window.clearInterval(levelRef.current);
    };
  }, []);

  const start = async () => {
    setError(null);
    setBlob(null);
    setFilename("");
    try {
      await recorder!.start();
      setRecording(true);
      setElapsed(0);
      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        setElapsed((Date.now() - startedAt) / 1000);
      }, 200);
      levelRef.current = window.setInterval(() => {
        setLevel(recorder!.getLevel());
      }, 80);
    } catch (e: any) {
      setError(
        e?.name === "NotAllowedError"
          ? "Microphone permission denied. Allow mic access in your browser."
          : "Could not start recording: " + (e?.message || "unknown error")
      );
    }
  };

  const stop = async () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    if (levelRef.current) window.clearInterval(levelRef.current);
    setRecording(false);
    setLevel(0);
    const b = await recorder!.stop();
    if (b.size > 0) {
      const name = `recording_${Date.now()}.wav`;
      setBlob(b);
      setFilename(name);
      onAudio(b, name);
    }
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("audio/") && !/\.(wav|mp3|flac|ogg|m4a|webm)$/i.test(file.name)) {
      setError("Please choose an audio file (WAV, MP3, FLAC, OGG).");
      return;
    }
    setBlob(file);
    setFilename(file.name);
    onAudio(file, file.name);
  };

  const clear = () => {
    setBlob(null);
    setFilename("");
    setElapsed(0);
    setError(null);
    onAudio(new Blob(), "");
  };

  const togglePlay = () => {
    if (!audioRef.current || !blob) return;
    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
    } else {
      audioRef.current.play();
      setPlaying(true);
    }
  };

  const maxSeconds = 30;
  const tooLong = elapsed > maxSeconds;

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold flex items-center gap-2">
          <Mic className="text-blue-400" size={18} /> Audio Input
        </h3>
        {blob && (
          <span className="text-xs text-slate-400">
            {formatBytes(blob.size)} · {filename}
          </span>
        )}
      </div>

      {!blob && (
        <div className="flex flex-col items-center justify-center py-8 border-2 border-dashed border-white/15 rounded-2xl">
          {recording ? (
            <>
              <div className="relative w-28 h-28 grid place-items-center mb-3">
                <span className="absolute inset-0 rounded-full bg-red-500/20 animate-pulseRing" />
                <span
                  className="relative w-20 h-20 rounded-full bg-red-600 grid place-items-center text-white shadow-glow"
                  style={{ transform: `scale(${1 + Math.min(level * 2, 0.25)})` }}
                >
                  <Mic size={30} />
                </span>
              </div>
              <p className="text-lg font-mono font-bold text-red-300">
                {formatDuration(elapsed)}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                {tooLong ? "Max 30s — stopping soon recommended." : "Recording 16 kHz mono WAV…"}
              </p>
              <button onClick={stop} className="btn-danger mt-4">
                <Square size={16} fill="currentColor" /> Stop & Analyze
              </button>
            </>
          ) : (
            <>
              <div className="w-16 h-16 rounded-full bg-blue-600/20 grid place-items-center mb-3">
                <Mic size={28} className="text-blue-400" />
              </div>
              <p className="text-sm text-slate-300 mb-4 text-center px-4">
                Record a clip of the suspicious call or upload an audio file.
              </p>
              <div className="flex gap-2 flex-wrap justify-center">
                <button onClick={start} className="btn-primary">
                  <Mic size={16} /> Start Recording
                </button>
                <label className="btn-ghost cursor-pointer">
                  <Upload size={16} /> Upload File
                  <input
                    type="file"
                    accept="audio/*,.wav,.mp3,.flac,.ogg,.m4a"
                    className="hidden"
                    onChange={handleFile}
                  />
                </label>
              </div>
            </>
          )}
        </div>
      )}

      {blob && (
        <div className="space-y-3">
          <audio
            ref={audioRef}
            src={URL.createObjectURL(blob)}
            onEnded={() => setPlaying(false)}
            hidden
          />
          <div className="flex items-center gap-2">
            <button onClick={togglePlay} className="btn-ghost px-3 py-2">
              {playing ? <Pause size={16} /> : <Play size={16} />}
            </button>
            <div className="flex-1 text-sm">
              <p className="font-semibold">{filename}</p>
              <p className="text-xs text-slate-400">{formatBytes(blob.size)}</p>
            </div>
            <button onClick={clear} className="btn-ghost px-3 py-2" title="Discard">
              <Trash2 size={16} />
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className="mt-3 text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg p-2">
          {error}
        </p>
      )}
      {!recording && !blob && (
        <p className="text-[11px] text-slate-500 mt-3 text-center">
          Tip: recordings are captured at 16 kHz mono — ideal for the deepfake model.
        </p>
      )}
    </div>
  );
}
