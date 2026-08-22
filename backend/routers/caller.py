"""Caller verification and community reporting endpoints."""
from __future__ import annotations

import json
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from database import get_db
from models import ScamReport
from schemas import CallerCheckRequest, ReportRequest
from services.caller_verification import caller_verification

router = APIRouter(prefix="/api", tags=["caller"])

VALID_REPORT_TYPES = {
    "digital_arrest", "bank_fraud", "tax_fraud",
    "love_scam", "lottery_scam", "job_scam", "other",
}


@router.post("/caller-check")
def caller_check(payload: CallerCheckRequest, db: Session = Depends(get_db)):
    if not caller_verification.normalize_phone(payload.phone_number):
        raise HTTPException(status_code=400, detail="Invalid phone number.")
    return caller_verification.check_caller(db, payload.phone_number)


@router.post("/report")
def submit_report(payload: ReportRequest, db: Session = Depends(get_db)):
    normalized = caller_verification.normalize_phone(payload.phone_number)
    if not normalized:
        raise HTTPException(status_code=400, detail="Invalid phone number.")

    rtype = payload.report_type if payload.report_type in VALID_REPORT_TYPES else "other"

    # De-dup: same user_id + same number + same type in last 24h
    existing = (
        db.query(ScamReport)
        .filter(
            ScamReport.phone_number == normalized,
            ScamReport.user_id == (payload.user_id or "guest"),
            ScamReport.report_type == rtype,
        )
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=400,
            detail="You have already reported this number for this type.",
        )

    report = ScamReport(
        phone_number=normalized,
        report_type=rtype,
        description=(payload.description or "").strip() or None,
        user_id=payload.user_id or "guest",
        user_location=(payload.user_location or "").strip() or None,
    )
    db.add(report)
    db.commit()
    db.refresh(report)

    return {
        "success": True,
        "report_id": f"rpt_{report.id}",
        "normalized_number": normalized,
        "message": "Thank you for reporting this scam number.",
        "tips": [
            "Block this number on your phone.",
            "Share the warning with family and friends.",
            "Call 1930 or visit cybercrime.gov.in if you lost money.",
            "Never share OTP, UPI PIN or CVV with anyone.",
        ],
    }


@router.get("/community-reports")
def community_reports(limit: int = Query(10, ge=1, le=50),
                      db: Session = Depends(get_db)):
    rows = (
        db.query(
            ScamReport.phone_number,
            func.count(ScamReport.id).label("count"),
            func.max(ScamReport.created_at).label("last_reported"),
        )
        .group_by(ScamReport.phone_number)
        .order_by(func.count(ScamReport.id).desc())
        .limit(limit)
        .all()
    )
    trending = []
    for phone, count, last in rows:
        # dominant report type
        type_row = (
            db.query(ScamReport.report_type, func.count(ScamReport.id).label("c"))
            .filter(ScamReport.phone_number == phone)
            .group_by(ScamReport.report_type)
            .order_by(func.count(ScamReport.id).desc())
            .first()
        )
        trending.append({
            "phone_number": phone,
            "report_count": int(count),
            "dominant_type": type_row[0] if type_row else "other",
            "last_reported": last.isoformat() if last else None,
        })
    return {"trending": trending, "total": len(trending)}
