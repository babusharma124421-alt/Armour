"""Panic button / emergency alert endpoints."""
from __future__ import annotations

import json
import os
import time
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.orm import Session

from config import UPLOAD_DIR
from database import get_db
from models import Analysis, DeviceSettings
from schemas import EmergencyAlertRequest
from services.sms_alert import sms_alert

router = APIRouter(prefix="/api", tags=["emergency"])

UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


def _family_phone(db: Session, user_id: str, override: Optional[str]) -> Optional[str]:
    if override:
        return override
    setting = (
        db.query(DeviceSettings)
        .filter(DeviceSettings.user_id == user_id)
        .first()
    )
    return setting.family_phone if setting else None


@router.post("/emergency-alert")
async def emergency_alert(
    user_id: str = Form("guest"),
    family_phone: Optional[str] = Form(None),
    caller_phone: Optional[str] = Form(None),
    risk_score: int = Form(0),
    risk_level: str = Form("RED"),
    audio_file: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
):
    start = time.time()
    saved_path = None
    transcript = None

    if audio_file is not None:
        content = await audio_file.read()
        if content:
            saved_path = UPLOAD_DIR / f"panic_{user_id}_{int(time.time())}.webm"
            with open(saved_path, "wb") as f:
                f.write(content)

    target = _family_phone(db, user_id, family_phone)
    sms_result = {"success": True, "status": "no_contact",
                  "message": "No family contact configured.",
                  "notified_count": 0}
    if target:
        sms_result = sms_alert.send_family_alert(
            family_phone=target,
            risk_score=int(risk_score or 0),
            caller_phone=caller_phone or "unknown",
            risk_level=risk_level or "RED",
        )

    # Log the emergency as a high-risk analysis entry
    entry = Analysis(
        user_id=user_id,
        audio_file_path=str(saved_path) if saved_path else None,
        caller_phone=caller_phone,
        final_risk_score=int(risk_score or 95),
        risk_level="RED",
        risk_factors=json.dumps(["Manual panic button triggered"]),
    )
    db.add(entry)
    db.commit()

    return {
        "success": True,
        "alert_id": f"alrt_{entry.id}",
        "message": "Emergency alert recorded.",
        "family_phone_configured": bool(target),
        "sms": sms_result,
        "recording_saved": bool(saved_path),
        "processing_time_ms": int((time.time() - start) * 1000),
    }
