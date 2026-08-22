"""User scan history, settings and health endpoints."""
from __future__ import annotations

import json
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc

from database import get_db
from models import Analysis, DeviceSettings
from schemas import SettingsRequest
from services.caller_verification import caller_verification

router = APIRouter(prefix="/api", tags=["history"])


@router.get("/history")
def history(
    user_id: str = Query("guest"),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Analysis)
        .filter(Analysis.user_id == user_id)
        .order_by(desc(Analysis.created_at))
        .limit(limit)
        .all()
    )

    analyses = []
    for a in rows:
        try:
            keywords = json.loads(a.matched_keywords) if a.matched_keywords else []
        except Exception:  # noqa: BLE001
            keywords = []
        try:
            factors = json.loads(a.risk_factors) if a.risk_factors else []
        except Exception:  # noqa: BLE001
            factors = []
        analyses.append({
            "id": a.id,
            "timestamp": a.created_at.isoformat() if a.created_at else None,
            "audio_file_path": a.audio_file_path,
            "transcript": a.transcript,
            "caller_phone": a.caller_phone,
            "voice_authenticity_score": a.voice_authenticity_score,
            "voice_classification": a.voice_classification,
            "scam_intent_score": a.scam_intent_score,
            "behavior_score": a.behavior_score,
            "caller_risk_score": a.caller_risk_score,
            "final_risk_score": a.final_risk_score,
            "risk_level": a.risk_level,
            "matched_keywords": keywords,
            "risk_factors": factors,
        })

    return {"analyses": analyses, "count": len(analyses)}


@router.get("/stats")
def stats(user_id: str = Query("guest"), db: Session = Depends(get_db)):
    rows = db.query(Analysis).filter(Analysis.user_id == user_id).all()
    total = len(rows)
    critical = sum(1 for r in rows if r.risk_level == "RED")
    suspicious = sum(1 for r in rows if r.risk_level == "YELLOW")
    safe = sum(1 for r in rows if r.risk_level == "GREEN")
    avg_score = (
        round(sum(r.final_risk_score or 0 for r in rows) / total, 1)
        if total else 0.0
    )
    return {
        "total_scans": total,
        "critical": critical,
        "suspicious": suspicious,
        "safe": safe,
        "average_risk_score": avg_score,
    }


@router.post("/settings")
def save_settings(payload: SettingsRequest, db: Session = Depends(get_db)):
    uid = (payload.user_id or "guest").strip() or "guest"
    if payload.family_phone and not caller_verification.normalize_phone(payload.family_phone):
        raise HTTPException(status_code=400, detail="Invalid family phone number.")

    setting = db.query(DeviceSettings).filter(DeviceSettings.user_id == uid).first()
    if not setting:
        setting = DeviceSettings(user_id=uid, device_id=uid)
        db.add(setting)

    if payload.family_phone is not None:
        setting.family_phone = caller_verification.normalize_phone(payload.family_phone)
    if payload.language is not None:
        setting.language = payload.language
    if payload.auto_alert is not None:
        setting.auto_alert = payload.auto_alert
    setting.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(setting)

    return {
        "success": True,
        "settings": {
            "family_phone": setting.family_phone,
            "language": setting.language,
            "auto_alert": setting.auto_alert,
        },
    }


@router.get("/settings")
def get_settings(user_id: str = Query("guest"), db: Session = Depends(get_db)):
    setting = db.query(DeviceSettings).filter(DeviceSettings.user_id == user_id).first()
    if not setting:
        return {"settings": {"family_phone": None, "language": "en", "auto_alert": False}}
    return {
        "settings": {
            "family_phone": setting.family_phone,
            "language": setting.language,
            "auto_alert": setting.auto_alert,
        }
    }
