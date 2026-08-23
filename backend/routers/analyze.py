"""Analysis endpoints: voice, script, behavior, risk fusion, full pipeline."""
from __future__ import annotations

import json
import logging
import time
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from config import MAX_UPLOAD_BYTES
from database import get_db
from models import Analysis, User
from schemas import BehaviorRequest, RiskReportRequest
from services.behavior_analyzer import behavior_analyzer
from services.caller_verification import caller_verification
from services.risk_fusion_engine import fusion_engine
from services.script_scanner import scanner
from services.voice_authenticity import analyzer as voice_analyzer

logger = logging.getLogger("armour.api.analyze")
router = APIRouter(prefix="/api/analyze", tags=["analyze"])


async def _read_upload(audio: UploadFile) -> bytes:
    data = await audio.read()
    if not data:
        raise HTTPException(status_code=400, detail="Empty audio file.")
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Audio file too large (max 15 MB).")
    return data


def _get_or_create_user(db: Session, user_id: Optional[str]) -> User:
    uid = (user_id or "guest").strip() or "guest"
    user = db.query(User).filter(User.id == uid).first()
    if not user:
        user = User(id=uid, device_id=uid)
        db.add(user)
        db.commit()
        db.refresh(user)
    return user


@router.post("/voice")
async def analyze_voice(
    audio_file: UploadFile = File(...),
    user_id: str = Form("guest"),
    db: Session = Depends(get_db),
):
    data = await _read_upload(audio_file)
    try:
        result = voice_analyzer.analyze_bytes(data)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=400, detail=str(exc))

    _get_or_create_user(db, user_id)
    entry = Analysis(
        user_id=user_id,
        voice_authenticity_score=result["voice_authenticity_score"],
        voice_classification=result["classification"],
    )
    db.add(entry)
    db.commit()
    result["analysis_id"] = entry.id
    return result


@router.post("/script")
async def analyze_script(
    audio_file: Optional[UploadFile] = File(None),
    transcript: Optional[str] = Form(None),
    language: str = Form("auto"),
    user_id: str = Form("guest"),
    db: Session = Depends(get_db),
):
    if not audio_file and not transcript:
        raise HTTPException(
            status_code=400,
            detail="Provide either an audio_file or a transcript string.",
        )

    file_bytes = await _read_upload(audio_file) if audio_file else None
    result = scanner.analyze_script(file_bytes=file_bytes,
                                    transcript=transcript, language=language)
    _get_or_create_user(db, user_id)

    entry = Analysis(
        user_id=user_id,
        transcript=result.get("transcript"),
        language_detected=result.get("language_detected"),
        scam_intent_score=result.get("scam_intent_score"),
        matched_keywords=json.dumps(result.get("matched_keywords", []), ensure_ascii=False),
    )
    db.add(entry)
    db.commit()
    result["analysis_id"] = entry.id
    return result


@router.post("/behavior")
def analyze_behavior(payload: BehaviorRequest, db: Session = Depends(get_db)):
    result = behavior_analyzer.analyze_behavior(payload.transcript)
    _get_or_create_user(db, payload.user_id)
    return result


@router.post("/risk-report")
def risk_report(payload: RiskReportRequest, db: Session = Depends(get_db)):
    result = fusion_engine.fuse_risks(
        voice_score=payload.voice_authenticity_score,
        scam_score=payload.scam_intent_score,
        behavior_score=payload.behavior_score,
        caller_score=payload.caller_risk_score,
    )
    _get_or_create_user(db, payload.user_id)
    entry = Analysis(
        user_id=payload.user_id,
        transcript=payload.transcript,
        voice_authenticity_score=payload.voice_authenticity_score,
        scam_intent_score=payload.scam_intent_score,
        behavior_score=payload.behavior_score,
        caller_risk_score=payload.caller_risk_score,
        final_risk_score=result["final_fraud_risk_score"],
        risk_level=result["risk_level"],
        caller_phone=payload.caller_phone,
    )
    db.add(entry)
    db.commit()
    result["analysis_id"] = entry.id
    return result


@router.post("/full")
async def full_analysis(
    audio_file: Optional[UploadFile] = File(None),
    language: str = Form("auto"),
    caller_phone: Optional[str] = Form(None),
    transcript: Optional[str] = Form(None),
    user_id: str = Form("guest"),
    db: Session = Depends(get_db),
):
    """One-shot pipeline: voice + (transcribe & script) + behavior +
    caller check (optional) + risk fusion. Returns everything.

    `audio_file` is optional — if omitted, provide a `transcript` and the
    voice-authenticity component is skipped (score defaults to 0).
    """
    start = time.time()

    if not audio_file and not transcript:
        raise HTTPException(
            status_code=400,
            detail="Provide an audio_file and/or a transcript.",
        )

    data: Optional[bytes] = None
    if audio_file is not None:
        data = await _read_upload(audio_file)

    # 1. Voice authenticity (skip if no audio provided).
    #    Voice failures are NON-FATAL here: the rest of the pipeline
    #    (transcription, keywords, behavior, caller check, fusion) still
    #    runs and the response reports the degraded voice component.
    if data is not None:
        try:
            voice = voice_analyzer.analyze_bytes(data)
        except Exception as exc:  # noqa: BLE001
            logger.warning("Voice analysis failed (continuing without it): %s", exc)
            voice = {
                "voice_authenticity_score": 0.0,
                "confidence": 0.0,
                "classification": "UNKNOWN",
                "raw_logits": {"human": 0.0, "synthetic": 0.0},
                "model_name": "not-run",
                "mode": "error",
                "processing_time_ms": 0,
                "error": str(exc),
                "model_note": (
                    "Voice authenticity analysis failed; the risk score was "
                    "computed from the remaining signals only."
                ),
            }
    else:
        voice = {
            "voice_authenticity_score": 0.0,
            "confidence": 0.0,
            "classification": "HUMAN",
            "raw_logits": {"human": 1.0, "synthetic": 0.0},
            "model_name": "not-run",
            "mode": "skipped",
            "processing_time_ms": 0,
            "model_note": "No audio provided; voice authenticity not assessed.",
        }

    # 2. Script (transcribe if audio, else use pasted transcript) + keywords
    script = scanner.analyze_script(file_bytes=data, transcript=transcript,
                                    language=language)

    # 3. Behavior
    behavior = behavior_analyzer.analyze_behavior(script.get("transcript", "") or "")

    # 4. Optional caller context
    caller = None
    caller_score = 0.0
    if caller_phone:
        caller = caller_verification.check_caller(db, caller_phone)
        caller_score = caller.get("caller_risk_score", 0.0)

    # 5. Fusion
    risk = fusion_engine.fuse_risks(
        voice_score=voice.get("voice_authenticity_score", 0.0),
        scam_score=script.get("scam_intent_score", 0.0),
        behavior_score=behavior.get("behavior_score", 0.0),
        caller_score=caller_score,
    )

    _get_or_create_user(db, user_id)
    entry = Analysis(
        user_id=user_id,
        audio_file_path=audio_file.filename if audio_file else None,
        transcript=script.get("transcript"),
        language_detected=script.get("language_detected"),
        voice_authenticity_score=voice.get("voice_authenticity_score"),
        voice_classification=voice.get("classification"),
        scam_intent_score=script.get("scam_intent_score"),
        behavior_score=behavior.get("behavior_score"),
        caller_risk_score=caller_score,
        final_risk_score=risk["final_fraud_risk_score"],
        risk_level=risk["risk_level"],
        caller_phone=caller_phone,
        matched_keywords=json.dumps(script.get("matched_keywords", []), ensure_ascii=False),
        risk_factors=json.dumps(behavior.get("risk_factors", []), ensure_ascii=False),
    )
    db.add(entry)
    db.commit()

    return {
        "analysis_id": entry.id,
        "voice": voice,
        "script": script,
        "behavior": behavior,
        "caller": caller,
        "risk": risk,
        "processing_time_ms": int((time.time() - start) * 1000),
    }
