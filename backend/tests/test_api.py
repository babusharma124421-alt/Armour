"""Integration tests for the FastAPI app using an in-memory SQLite DB."""
import os
import sys
import tempfile

import numpy as np
import pytest
import soundfile as sf
from fastapi.testclient import TestClient

# Use a temp DB before importing the app
_TMP_DB = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_TMP_DB.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_TMP_DB.name}"

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from main import app  # noqa: E402
from database import init_db  # noqa: E402

init_db()
client = TestClient(app)


def _wav_upload(sig, sr=16000, name="test.wav"):
    buf = tempfile.NamedTemporaryFile(suffix=".wav", delete=False)
    sf.write(buf.name, sig, sr)
    f = open(buf.name, "rb")
    return f, name


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "healthy"


def test_api_status():
    r = client.get("/api/status")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["config"]["voice_model_name"]
    assert 0.0 <= body["config"]["voice_fake_threshold"] <= 1.0
    vm = body["voice_model"]
    assert vm["model_name"] == body["config"]["voice_model_name"]
    assert vm["mode"] in ("not_loaded", "model", "heuristic")


def test_caller_check_seeded_number():
    r = client.post("/api/caller-check", json={"phone_number": "9876543210"})
    assert r.status_code == 200
    data = r.json()
    assert data["is_in_database"] is True
    assert data["risk_level"] == "HIGH"
    assert data["report_count"] >= 40


def test_script_and_risk_flow():
    r = client.post(
        "/api/analyze/script",
        data={"transcript": "Main CBI se bol raha hoon, turant paise transfer karo",
              "language": "auto"},
    )
    assert r.status_code == 200
    s = r.json()
    assert s["scam_intent_score"] > 0.3

    r2 = client.post(
        "/api/analyze/risk-report",
        json={
            "voice_authenticity_score": 0.2,
            "scam_intent_score": s["scam_intent_score"],
            "behavior_score": 0.6,
            "caller_risk_score": 0.0,
        },
    )
    assert r2.status_code == 200
    risk = r2.json()
    assert 0 <= risk["final_fraud_risk_score"] <= 100
    assert risk["risk_level"] in ("GREEN", "YELLOW", "RED")


def test_voice_analysis_endpoint():
    sr = 16000
    t = np.linspace(0, 2, 2 * sr, endpoint=False)
    sig = (0.3 * np.sin(2 * np.pi * 200 * t) + 0.02 * np.random.randn(len(t))).astype("float32")
    f, name = _wav_upload(sig)
    try:
        r = client.post(
            "/api/analyze/voice",
            files={"audio_file": (name, f, "audio/wav")},
            data={"user_id": "tester"},
        )
        assert r.status_code == 200, r.text
        data = r.json()
        assert "voice_authenticity_score" in data
    finally:
        f.close()


def test_report_submission_and_dedup():
    payload = {
        "phone_number": "9998887776",
        "report_type": "bank_fraud",
        "description": "Asked for OTP",
        "user_location": "Pune",
        "user_id": "tester",
    }
    r1 = client.post("/api/report", json=payload)
    assert r1.status_code == 200
    assert r1.json()["success"] is True

    r2 = client.post("/api/report", json=payload)
    assert r2.status_code == 400


def test_history_returns_entries():
    # risk-report above created an entry
    r = client.get("/api/history", params={"user_id": "tester"})
    assert r.status_code == 200
    assert "analyses" in r.json()


def test_helplines_and_awareness():
    assert client.get("/api/helplines").status_code == 200
    q = client.get("/api/quiz")
    assert q.status_code == 200
    assert len(q.json()["questions"]) >= 5
    c = client.get("/api/awareness-cards")
    assert c.status_code == 200
    assert len(c.json()["cards"]) >= 5


def test_invalid_audio_returns_400():
    r = client.post(
        "/api/analyze/voice",
        files={"audio_file": ("bad.wav", b"not really audio", "audio/wav")},
    )
    assert r.status_code == 400


def test_full_text_only_analysis():
    r = client.post(
        "/api/analyze/full",
        data={
            "transcript": "Main CBI se bol raha hoon, turant paise transfer karo warna giraftari",
            "caller_phone": "9876543210",
        },
    )
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["voice"]["mode"] == "skipped"
    assert data["risk"]["final_fraud_risk_score"] > 0
    assert data["caller"]["risk_level"] == "HIGH"


def test_full_requires_audio_or_transcript():
    r = client.post("/api/analyze/full", data={})
    assert r.status_code == 400


def test_full_voice_failure_is_non_fatal(monkeypatch):
    """If voice analysis blows up, /api/analyze/full must still succeed
    using the remaining signals (script, behavior, caller, fusion)."""
    import routers.analyze as analyze_router

    def _boom(_data):
        raise RuntimeError("model exploded")

    monkeypatch.setattr(analyze_router.voice_analyzer, "analyze_bytes", _boom)

    sig = np.sin(2 * np.pi * 440 * np.linspace(0, 1, 16000)).astype(np.float32)
    f, name = _wav_upload(sig)
    try:
        r = client.post(
            "/api/analyze/full",
            files={"audio_file": (name, f, "audio/wav")},
            data={"transcript": "Main CBI se bol raha hoon, turant paise transfer karo"},
        )
    finally:
        f.close()

    assert r.status_code == 200, r.text
    data = r.json()
    assert data["voice"]["mode"] == "error"
    assert data["voice"]["classification"] == "UNKNOWN"
    assert "error" in data["voice"]
    assert data["risk"]["final_fraud_risk_score"] > 0
