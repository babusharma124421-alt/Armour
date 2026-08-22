"""Audio loading / decoding / resampling utilities.

Uses `soundfile` (libsndfile) for decoding common formats (WAV/FLAC/OGG).
MP3 support depends on the libsndfile build; if unavailable we attempt a
graceful fallback. This keeps the backend lightweight without requiring
ffmpeg or the full torchaudio stack.
"""
from __future__ import annotations

import io
import math
from typing import Tuple

import numpy as np
import soundfile as sf

from config import MAX_AUDIO_SECONDS, TARGET_SR


class AudioError(Exception):
    """Raised when an audio file cannot be decoded."""


def load_audio(file_bytes: bytes, target_sr: int = TARGET_SR,
               max_seconds: int = MAX_AUDIO_SECONDS) -> Tuple[np.ndarray, int]:
    """Load audio from raw bytes and return a mono float32 numpy array at target_sr.

    The returned waveform is trimmed/padded to at most max_seconds.
    """
    try:
        data, sr = sf.read(io.BytesIO(file_bytes), dtype="float32", always_2d=True)
    except Exception as exc:  # noqa: BLE001
        raise AudioError(
            "Could not decode audio. Please upload a WAV, FLAC, or OGG file. "
            f"(decoder error: {exc})"
        ) from exc

    # Downmix to mono
    if data.shape[1] > 1:
        waveform = data.mean(axis=1)
    else:
        waveform = data[:, 0]

    # Resample if needed (simple, dependency-free linear interpolation)
    if sr != target_sr:
        waveform = _resample_linear(waveform, sr, target_sr)

    # Trim to max duration
    max_samples = target_sr * max_seconds
    if waveform.shape[0] > max_samples:
        waveform = waveform[:max_samples]

    # Guard against all-silent / empty audio
    if waveform.size == 0:
        raise AudioError("Audio file contained no samples.")

    peak = float(np.max(np.abs(waveform))) if waveform.size else 0.0
    if peak < 1e-5:
        raise AudioError("Audio appears to be silent. Please record again.")

    return waveform.astype(np.float32), target_sr


def _resample_linear(waveform: np.ndarray, orig_sr: int, target_sr: int) -> np.ndarray:
    """Linear interpolation resampler (good enough for short clips)."""
    if orig_sr == target_sr:
        return waveform
    duration = waveform.shape[0] / orig_sr
    new_length = max(1, int(round(duration * target_sr)))
    old_positions = np.linspace(0, waveform.shape[0] - 1, num=new_length)
    return np.interp(old_positions, np.arange(waveform.shape[0]), waveform).astype(np.float32)


def duration_seconds(waveform: np.ndarray, sr: int) -> float:
    return round(waveform.shape[0] / sr, 2)


def rms(waveform: np.ndarray) -> float:
    return float(np.sqrt(np.mean(np.square(waveform))) + 1e-12)


def safe_db(value: float) -> float:
    if value <= 0:
        return -120.0
    return 20.0 * math.log10(value)
