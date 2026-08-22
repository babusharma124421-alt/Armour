"""Unit tests for ARMOUR analysis services.

Run from the backend/ directory with:
    pytest -q
These tests do not require torch, transformers, or network access — they
exercise the deterministic logic and heuristic fallbacks.
"""
import os
import sys
import math

import numpy as np
import soundfile as sf
import tempfile
import pytest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from services.behavior_analyzer import behavior_analyzer  # noqa: E402
from services.caller_verification import caller_verification  # noqa: E402
from services.risk_fusion_engine import fusion_engine  # noqa: E402
from services.script_scanner import scanner  # noqa: E402
from services.voice_authenticity import VoiceAuthenticityAnalyzer  # noqa: E402


# ----------------------------------------------------------------------
# Risk fusion
# ----------------------------------------------------------------------
def test_risk_fusion_weights_sum_to_one():
    total = sum(fusion_engine.WEIGHTS.values())
    assert math.isclose(total, 1.0, rel_tol=1e-6)


def test_risk_fusion_all_zero_is_green():
    r = fusion_engine.fuse_risks(0, 0, 0, 0)
    assert r["final_fraud_risk_score"] == 0
    assert r["risk_level"] == "GREEN"


def test_risk_fusion_all_high_is_red():
    r = fusion_engine.fuse_risks(1, 1, 1, 1)
    # 30 + 40 + 20 + 10 = 100
    assert r["final_fraud_risk_score"] == 100
    assert r["risk_level"] == "RED"


def test_risk_fusion_yellow_band():
    r = fusion_engine.fuse_risks(0.5, 0.5, 0.5, 0.5)
    assert 30 <= r["final_fraud_risk_score"] < 65
    assert r["risk_level"] == "YELLOW"


def test_risk_fusion_clamps_inputs():
    r = fusion_engine.fuse_risks(2.0, -1.0, 0.5, 0.5)
    assert 0 <= r["final_fraud_risk_score"] <= 100


# ----------------------------------------------------------------------
# Behavior analyzer
# ----------------------------------------------------------------------
def test_behavior_detects_authority_and_threats():
    text = "Main CBI officer bol raha hoon, turant paise transfer karo warna giraftari hogi"
    r = behavior_analyzer.analyze_behavior(text)
    assert 0.0 <= r["behavior_score"] <= 1.0
    cats = r["behavior_categories"]
    assert cats["authority_claims"]["matches"] >= 1
    assert cats["threats"]["matches"] >= 1
    assert len(r["risk_factors"]) >= 1


def test_behavior_empty_returns_zero():
    r = behavior_analyzer.analyze_behavior("")
    assert r["behavior_score"] == 0.0
    assert r["risk_factors"] == []


# ----------------------------------------------------------------------
# Script scanner
# ----------------------------------------------------------------------
def test_script_scanner_finds_scam_keywords():
    r = scanner.analyze_script(
        transcript="Hello I am CBI, your account will be frozen, transfer money immediately OTP",
        language="en",
    )
    assert r["scam_intent_score"] > 0.3
    cats = set(r["threat_categories"])
    assert "authority_impersonation" in cats
    assert "financial_threat" in cats


def test_script_scanner_safe_text():
    r = scanner.analyze_script(
        transcript="Your parcel has been delivered, thank you", language="en"
    )
    assert r["scam_intent_score"] < 0.3
    assert r["threat_categories"] == []


# ----------------------------------------------------------------------
# Caller verification
# ----------------------------------------------------------------------
@pytest.mark.parametrize(
    "raw,expected",
    [
        ("9876543210", "+919876543210"),
        ("+91 98765-43210", "+919876543210"),
        ("09876543210", "+919876543210"),
        ("919876543210", "+919876543210"),
    ],
)
def test_phone_normalization(raw, expected):
    assert caller_verification.normalize_phone(raw) == expected


def test_invalid_indian_number():
    assert caller_verification.is_valid_indian_number("12345") is False
    assert caller_verification.is_valid_indian_number("9876543210") is True


# ----------------------------------------------------------------------
# Voice authenticity (heuristic fallback)
# ----------------------------------------------------------------------
def _wav_bytes(sig, sr=16000):
    buf = tempfile.NamedTemporaryFile(suffix=".wav", delete=False)
    sf.write(buf.name, sig, sr)
    with open(buf.name, "rb") as f:
        data = f.read()
    os.unlink(buf.name)
    return data


def test_voice_analyzer_returns_contract():
    sr = 16000
    t = np.linspace(0, 2, 2 * sr, endpoint=False)
    sig = (0.3 * np.sin(2 * np.pi * 200 * t) *
           (0.5 + 0.5 * np.sin(2 * np.pi * 5 * t)) +
           0.02 * np.random.randn(len(t))).astype("float32")
    analyzer = VoiceAuthenticityAnalyzer()
    r = analyzer.analyze_bytes(_wav_bytes(sig))
    assert 0.0 <= r["voice_authenticity_score"] <= 1.0
    assert r["classification"] in ("HUMAN", "SYNTHETIC")
    assert "human" in r["raw_logits"] and "synthetic" in r["raw_logits"]
    assert r["processing_time_ms"] >= 0


def test_voice_analyzer_ranks_tone_as_more_synthetic():
    sr = 16000
    t = np.linspace(0, 2, 2 * sr, endpoint=False)
    human = (0.3 * np.sin(2 * np.pi * 200 * t) *
             (0.5 + 0.5 * np.sin(2 * np.pi * 5 * t)) +
             0.02 * np.random.randn(len(t))).astype("float32")
    synth = (0.2 * np.sin(2 * np.pi * 220 * t) +
             0.1 * np.sin(2 * np.pi * 440 * t)).astype("float32")
    analyzer = VoiceAuthenticityAnalyzer()
    h = analyzer.analyze_bytes(_wav_bytes(human))
    s = analyzer.analyze_bytes(_wav_bytes(synth))
    assert s["voice_authenticity_score"] > h["voice_authenticity_score"]
