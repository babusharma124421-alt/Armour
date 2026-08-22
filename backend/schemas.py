"""Pydantic request/response schemas."""
from typing import List, Optional

from pydantic import BaseModel, Field


class CallerCheckRequest(BaseModel):
    phone_number: str = Field(..., description="10-digit Indian phone number")
    user_id: Optional[str] = "guest"


class ReportRequest(BaseModel):
    phone_number: str
    report_type: str = "other"
    description: Optional[str] = ""
    user_location: Optional[str] = ""
    user_id: Optional[str] = "guest"


class BehaviorRequest(BaseModel):
    transcript: str
    user_id: Optional[str] = "guest"


class RiskReportRequest(BaseModel):
    voice_authenticity_score: float = 0.0
    scam_intent_score: float = 0.0
    behavior_score: float = 0.0
    caller_risk_score: float = 0.0
    user_id: Optional[str] = "guest"
    caller_phone: Optional[str] = None
    transcript: Optional[str] = None


class EmergencyAlertRequest(BaseModel):
    user_id: Optional[str] = "guest"
    family_phone: Optional[str] = None
    caller_phone: Optional[str] = None
    risk_score: int = 0
    risk_level: str = "RED"


class SettingsRequest(BaseModel):
    user_id: Optional[str] = "guest"
    family_phone: Optional[str] = None
    language: Optional[str] = "en"
    auto_alert: Optional[bool] = False
