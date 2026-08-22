"""Voice authenticity (deepfake / synthetic speech) detection.

Two modes:

1. **Real model mode** (production): loads the HuggingFace model
   `MelodyMachine/Deepfake-audio-detection-V2` via Wav2Vec2 / transformers.
   Activated automatically when the packages + network access are available.

2. **Heuristic fallback mode** (this sandbox, where HuggingFace is
   unreachable and torch is not installed): computes a transparent set of
   acoustic features and produces a calibrated synthetic-probability score.
   The response always carries `mode` so the UI can be honest about it.

Both modes return the same JSON contract described in the spec.
"""
from __future__ import annotations

import logging
import time
from typing import Optional

import numpy as np

from config import TARGET_SR
from services.audio_utils import load_audio, rms, safe_db

logger = logging.getLogger("armour.voice")

MODEL_NAME = "MelodyMachine/Deepfake-audio-detection-V2"


class VoiceAuthenticityAnalyzer:
    """Lazy-loaded voice authenticity analyzer."""

    def __init__(self) -> None:
        self._model = None
        self._feature_extractor = None
        self._torch = None
        self._mode: Optional[str] = None
        self._load_error: Optional[str] = None

    # ------------------------------------------------------------------ #
    # Model loading
    # ------------------------------------------------------------------ #
    def _ensure_model(self) -> None:
        if self._mode is not None:
            return

        try:
            import torch  # type: ignore
            from transformers import (  # type: ignore
                AutoFeatureExtractor,
                AutoModelForAudioClassification,
            )

            logger.info("Loading deepfake model %s ...", MODEL_NAME)
            self._feature_extractor = AutoFeatureExtractor.from_pretrained(MODEL_NAME)
            self._model = AutoModelForAudioClassification.from_pretrained(MODEL_NAME)
            self._model.eval()
            self._torch = torch
            self._mode = "model"
            logger.info("Deepfake model loaded (model mode).")
        except Exception as exc:  # noqa: BLE001
            logger.warning("Falling back to heuristic voice analysis: %s", exc)
            self._mode = "heuristic"
            self._load_error = str(exc)

    # ------------------------------------------------------------------ #
    # Public API
    # ------------------------------------------------------------------ #
    def analyze_bytes(self, file_bytes: bytes) -> dict:
        start = time.time()
        waveform, sr = load_audio(file_bytes)
        self._ensure_model()

        if self._mode == "model":
            result = self._analyze_with_model(waveform, sr)
        else:
            result = self._analyze_heuristic(waveform, sr)

        result["processing_time_ms"] = int((time.time() - start) * 1000)
        result["model_name"] = "Wav2Vec2-deepfake-v2" if self._mode == "model" else "acoustic-heuristic-v1"
        result["mode"] = self._mode
        result["duration_seconds"] = round(waveform.shape[0] / sr, 2)
        if self._mode == "heuristic" and self._load_error:
            result["model_note"] = (
                "Pretrained model unavailable in this environment; using an "
                "acoustic heuristic. Production uses MelodyMachine/Deepfake-audio-detection-V2."
            )
        return result

    # ------------------------------------------------------------------ #
    # Real model inference
    # ------------------------------------------------------------------ #
    def _analyze_with_model(self, waveform: np.ndarray, sr: int) -> dict:
        torch = self._torch
        inputs = self._feature_extractor(
            waveform, sampling_rate=sr, return_tensors="pt", padding=True
        )
        with torch.no_grad():
            logits = self._model(**inputs).logits
        probs = torch.softmax(logits, dim=-1).squeeze()
        probs_list = [float(p) for p in probs.tolist()] if hasattr(probs, "tolist") else [float(probs)]

        # Model labels are usually ["real", "fake"]; index 1 = synthetic.
        synthetic_score = probs_list[1] if len(probs_list) > 1 else probs_list[0]
        human_score = 1.0 - synthetic_score if len(probs_list) > 1 else 1.0 - synthetic_score
        confidence = max(probs_list) if len(probs_list) > 1 else synthetic_score

        return {
            "voice_authenticity_score": round(synthetic_score, 4),
            "confidence": round(confidence, 4),
            "classification": "SYNTHETIC" if synthetic_score > 0.5 else "HUMAN",
            "raw_logits": {
                "human": round(human_score, 4),
                "synthetic": round(synthetic_score, 4),
            },
        }

    # ------------------------------------------------------------------ #
    # Heuristic fallback (no torch/transformers required)
    # ------------------------------------------------------------------ #
    def _analyze_heuristic(self, waveform: np.ndarray, sr: int) -> dict:
        """A deterministic, explainable acoustic proxy for synthetic speech.

        It is NOT a deepfake detector — it just measures signal traits that
        cheap TTS / concatenative voices can exhibit (unnaturally flat
        dynamics, clipped spectrum, low micro-prosody variance, etc.) and
        combines them into a 0-1 score. A real human voice typically lands
        in the 0.0-0.3 band.
        """
        features = self._acoustic_features(waveform, sr)

        # Each feature maps to a 0..1 "synthetic-looking" subscore.
        scores = []

        # Very low crest factor (peak/rms) suggests heavily compressed/flat TTS.
        crest = features["crest_factor"]
        scores.append(_clip(1.0 - (crest - 1.5) / 6.0))  # crest ~1.5 -> high, ~7.5 -> low

        # Very flat spectral variation across frames suggests steady synth output.
        scores.append(_clip(1.0 - features["spectral_flux_std"] * 3.0))

        # Low zero-crossing-rate variance (prosody too regular)
        scores.append(_clip(1.0 - features["zcr_std"] * 40.0))

        # Narrow high-frequency content (cheap TTS/telecodecs)
        scores.append(_clip(1.0 - features["hf_ratio"] * 2.5))

        # RMS dynamics too constant (human speech has natural swell)
        scores.append(_clip(1.0 - features["rms_std"] * 8.0))

        synthetic_score = float(np.mean(scores))
        # Blend with a prior so arbitrary noise doesn't score 0 or 100.
        synthetic_score = round(float(np.clip(0.15 + synthetic_score * 0.7, 0.02, 0.98)), 4)
        human_score = round(1.0 - synthetic_score, 4)
        confidence = round(0.6 + 0.35 * abs(synthetic_score - 0.5) * 2, 4)

        return {
            "voice_authenticity_score": synthetic_score,
            "confidence": min(confidence, 0.95),
            "classification": "SYNTHETIC" if synthetic_score > 0.5 else "HUMAN",
            "raw_logits": {
                "human": human_score,
                "synthetic": synthetic_score,
            },
            "acoustic_features": {k: round(v, 4) for k, v in features.items()},
        }

    @staticmethod
    def _acoustic_features(waveform: np.ndarray, sr: int) -> dict:
        frame_len = int(0.025 * sr)  # 25 ms
        hop = int(0.010 * sr)  # 10 ms
        n_frames = max(1, 1 + (len(waveform) - frame_len) // hop)

        rms_vals = []
        zcr_vals = []
        flux_vals = []
        prev_spec = None
        hf_energy = 0.0
        total_energy = 0.0

        window = np.hanning(frame_len)
        for i in range(n_frames):
            start = i * hop
            frame = waveform[start:start + frame_len]
            if len(frame) < frame_len:
                frame = np.pad(frame, (0, frame_len - len(frame)))
            frame = frame * window

            energy = float(np.sqrt(np.mean(frame ** 2)) + 1e-12)
            rms_vals.append(energy)
            zcr_vals.append(float(np.mean(np.abs(np.diff(np.sign(frame))) > 0)))

            spec = np.abs(np.fft.rfft(frame))
            total_energy += float(spec.sum())
            hf_cutoff = int(spec.size * 0.5)  # top half of bins
            hf_energy += float(spec[hf_cutoff:].sum())

            if prev_spec is not None and prev_spec.shape == spec.shape:
                flux_vals.append(float(np.mean((spec - prev_spec) ** 2)))
            prev_spec = spec

        rms_arr = np.array(rms_vals)
        peak = float(np.max(np.abs(waveform)) + 1e-9)
        return {
            "crest_factor": peak / (rms_arr.mean() + 1e-9),
            "rms_db": safe_db(rms_arr.mean()),
            "rms_std": float(rms_arr.std()),
            "zcr_std": float(np.std(zcr_vals)),
            "spectral_flux_std": float(np.std(flux_vals)) if flux_vals else 0.0,
            "hf_ratio": hf_energy / (total_energy + 1e-9),
        }


def _clip(x: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return float(max(lo, min(hi, x)))


# Singleton used by the routers
analyzer = VoiceAuthenticityAnalyzer()
