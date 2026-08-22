"""Caller verification against community scam-report database."""
from __future__ import annotations

import re
from typing import Optional

from sqlalchemy import func
from sqlalchemy.orm import Session

from models import ScamReport


class CallerVerification:
    @staticmethod
    def normalize_phone(phone: str) -> str:
        """Normalize to +91XXXXXXXXXX for Indian numbers, preserving others."""
        if not phone:
            return ""
        digits = re.sub(r"\D", "", phone)
        # Drop a leading 0 (trunk prefix)
        digits = digits.lstrip("0")
        if len(digits) == 10:
            return f"+91{digits}"
        if len(digits) == 12 and digits.startswith("91"):
            return f"+{digits}"
        if len(digits) == 11 and digits.startswith("191"):
            return f"+{digits[1:]}"
        if digits.startswith("91") and len(digits) >= 12:
            return f"+{digits}"
        return f"+{digits}" if digits else ""

    @staticmethod
    def is_valid_indian_number(phone: str) -> bool:
        n = CallerVerification.normalize_phone(phone)
        return bool(re.fullmatch(r"\+91[6-9]\d{9}", n))

    def check_caller(self, db: Session, phone_number: str) -> dict:
        normalized = self.normalize_phone(phone_number)
        if not normalized:
            return {
                "phone_number": phone_number,
                "normalized_number": normalized,
                "is_in_database": False,
                "report_count": 0,
                "caller_risk_score": 0.0,
                "risk_level": "UNKNOWN",
                "community_feedback": "Invalid phone number provided.",
                "recommendation": "Please enter a valid 10-digit Indian phone number.",
            }

        rows = (
            db.query(ScamReport)
            .filter(ScamReport.phone_number == normalized)
            .order_by(ScamReport.created_at.desc())
            .all()
        )

        if not rows:
            return {
                "phone_number": phone_number,
                "normalized_number": normalized,
                "is_in_database": False,
                "report_count": 0,
                "caller_risk_score": 0.05,
                "risk_level": "UNKNOWN",
                "reports_summary": {"total_reports": 0, "report_types": {}},
                "latest_reports": [],
                "community_feedback": "No community reports found for this number.",
                "recommendation": "No known reports — but stay cautious and never share OTP/UPI PIN.",
            }

        report_types: dict[str, int] = {}
        for r in rows:
            t = r.report_type or "other"
            report_types[t] = report_types.get(t, 0) + 1

        count = len(rows)
        # Logarithmic risk so 1 report isn't 100% but 50+ is very high.
        import math
        risk_score = min(0.15 + 0.55 * math.log10(1 + count) / 2.0, 0.99)
        # Verified reports add a bump
        verified = sum(1 for r in rows if r.verified)
        risk_score = min(risk_score + verified * 0.01, 0.99)

        if risk_score >= 0.6:
            level = "HIGH"
            feedback = f"⚠️ This number has {count} scam report(s). High risk."
            rec = "DO NOT ANSWER. If already engaged, end the call immediately and call 1930."
        elif risk_score >= 0.3:
            level = "MEDIUM"
            feedback = f"⚠️ This number has {count} report(s). Exercise caution."
            rec = "Do not share personal or financial details. Verify independently."
        else:
            level = "LOW"
            feedback = f"This number has {count} report(s). Low but non-zero risk."
            rec = "Stay cautious — never share OTP, CVV, or UPI PIN."

        latest = [
            {
                "timestamp": r.created_at.isoformat() if r.created_at else None,
                "report_type": r.report_type,
                "user_location": r.user_location,
                "description": r.description,
                "verified": bool(r.verified),
            }
            for r in rows[:5]
        ]

        return {
            "phone_number": phone_number,
            "normalized_number": normalized,
            "is_in_database": True,
            "report_count": count,
            "caller_risk_score": round(risk_score, 4),
            "risk_level": level,
            "reports_summary": {"total_reports": count, "report_types": report_types},
            "latest_reports": latest,
            "community_feedback": feedback,
            "recommendation": rec,
        }


caller_verification = CallerVerification()
