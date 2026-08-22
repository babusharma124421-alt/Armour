"""Script scanner: speech-to-text + scam keyword detection.

- If `openai-whisper` / `transformers` is installed, Whisper is used for
  transcription (lazy-loaded, supports Hindi/English/auto).
- Otherwise transcription is unavailable and the caller must supply a
  transcript text directly. Keyword/behavior analysis still works on text.
"""
from __future__ import annotations

import json
import logging
import os
import re
import time
from typing import Optional

from config import DATA_DIR
from services.audio_utils import load_audio

logger = logging.getLogger("armour.script")

KEYWORDS_PATH = DATA_DIR / "scam_keywords.json"


def _count_occurrences(haystack: str, needle: str) -> int:
    """Count whole-word occurrences for ASCII terms (avoids matching
    'department' inside 'delivered'); falls back to substring count for
    non-ASCII (e.g. Devanagari) terms."""
    if not needle:
        return 0
    if needle.isascii():
        # \b on a pattern that may contain spaces/regex chars -> escape it
        pattern = r"(?<!\w)" + re.escape(needle) + r"(?!\w)"
        return len(re.findall(pattern, haystack, flags=re.IGNORECASE))
    return haystack.count(needle)


class ScriptScanner:
    def __init__(self) -> None:
        with open(KEYWORDS_PATH, "r", encoding="utf-8") as f:
            self.scam_keywords = json.load(f)
        self._whisper_model = None
        self._asr_pipeline = None
        self._mode: Optional[str] = None
        self._load_error: Optional[str] = None

    # ------------------------------------------------------------------ #
    # Transcription
    # ------------------------------------------------------------------ #
    def _ensure_asr(self) -> None:
        if self._mode is not None:
            return
        # Prefer openai-whisper if installed (offline-capable once downloaded)
        try:
            import whisper  # type: ignore

            model_size = os.getenv("WHISPER_MODEL", "base")
            logger.info("Loading Whisper model (%s) ...", model_size)
            self._whisper_model = whisper.load_model(model_size)
            self._mode = "whisper"
            return
        except Exception as exc:  # noqa: BLE001
            logger.info("openai-whisper not usable (%s); trying transformers pipeline.", exc)
            self._load_error = str(exc)

        try:
            from transformers import pipeline  # type: ignore

            self._asr_pipeline = pipeline(
                "automatic-speech-recognition",
                model="openai/whisper-base",
            )
            self._mode = "transformers"
        except Exception as exc:  # noqa: BLE001
            logger.warning("ASR unavailable: %s", exc)
            self._mode = "unavailable"
            self._load_error = str(exc)

    def transcribe_audio(self, file_bytes: bytes, language: str = "auto") -> dict:
        self._ensure_asr()
        waveform, sr = load_audio(file_bytes)

        if self._mode == "whisper":
            options = {} if language == "auto" else {"language": language}
            result = self._whisper_model.transcribe(waveform, **options)
            return {
                "transcript": (result.get("text") or "").strip(),
                "language_detected": result.get("language", language),
                "asr_mode": "whisper",
            }

        if self._mode == "transformers":
            kw = {} if language == "auto" else {"language": language}
            result = self._asr_pipeline({"raw": waveform, "sampling_rate": sr}, **kw)
            text = result["text"] if isinstance(result, dict) else str(result)
            return {
                "transcript": text.strip(),
                "language_detected": language,
                "asr_mode": "transformers",
            }

        return {
            "transcript": "",
            "language_detected": language,
            "asr_mode": "unavailable",
            "asr_note": (
                "Speech-to-text model is not available in this environment "
                "(Whisper/transformers not installed or HuggingFace unreachable). "
                "Please paste a transcript to run scam-keyword and behavior analysis."
            ),
        }

    # ------------------------------------------------------------------ #
    # Keyword / scam-intent detection
    # ------------------------------------------------------------------ #
    def detect_scam_keywords(self, transcript: str, language: str = "auto") -> dict:
        if not transcript:
            return {
                "matched_keywords": [],
                "threat_categories": [],
                "scam_intent_score": 0.0,
            }

        transcript_lower = transcript.lower()
        matched = []
        threat_categories = []
        total_hits = 0

        for category, data in self.scam_keywords["keywords"].items():
            cat_hits = 0
            en_terms = data.get("en", [])
            hi_terms = data.get("hi", [])
            patterns = data.get("patterns", [])

            candidate_terms = list(en_terms)
            if language in ("auto", "hi"):
                candidate_terms += hi_terms

            for term in candidate_terms:
                count = _count_occurrences(transcript_lower, str(term).lower())
                if count > 0:
                    matched.append({
                        "keyword": term,
                        "category": category,
                        "count": count,
                    })
                    cat_hits += count

            # Multi-word phrase patterns carry extra weight
            for phrase in patterns:
                phrase = phrase.lower()
                # Allow simple alternation: "word1|word2"
                alternatives = [p.strip() for p in phrase.split("|") if p.strip()]
                for alt in alternatives:
                    if alt and alt in transcript_lower:
                        matched.append({
                            "keyword": alt,
                            "category": category,
                            "count": transcript_lower.count(alt),
                        })
                        cat_hits += transcript_lower.count(alt)

            if cat_hits > 0:
                threat_categories.append(category)
                total_hits += cat_hits

        # Score: diminishing returns so a single repeated word can't hit 1.0
        # Weight by category diversity too.
        base = min(total_hits * 0.12, 0.85)
        diversity_bonus = min(len(threat_categories) * 0.05, 0.15)
        score = round(min(base + diversity_bonus, 1.0), 4)

        # De-duplicate exact duplicate matched entries
        seen = set()
        deduped = []
        for m in matched:
            key = (m["keyword"], m["category"])
            if key not in seen:
                seen.add(key)
                deduped.append(m)

        return {
            "matched_keywords": deduped,
            "threat_categories": threat_categories,
            "scam_intent_score": score,
        }

    # ------------------------------------------------------------------ #
    # Combined analysis
    # ------------------------------------------------------------------ #
    def analyze_script(self, file_bytes: Optional[bytes] = None,
                       transcript: Optional[str] = None,
                       language: str = "auto") -> dict:
        start = time.time()
        asr_mode = "text"
        asr_note = None

        if transcript:
            text = transcript.strip()
            language_detected = language
        elif file_bytes:
            tr = self.transcribe_audio(file_bytes, language)
            text = tr["transcript"]
            language_detected = tr["language_detected"]
            asr_mode = tr.get("asr_mode", "unavailable")
            asr_note = tr.get("asr_note")
        else:
            text = ""
            language_detected = language

        detection = self.detect_scam_keywords(text, language_detected)
        result = {
            "transcript": text,
            "language_detected": language_detected,
            "asr_mode": asr_mode,
            **detection,
            "processing_time_ms": int((time.time() - start) * 1000),
        }
        if asr_note:
            result["asr_note"] = asr_note
        return result


scanner = ScriptScanner()
