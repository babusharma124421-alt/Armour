"""Awareness content: helplines, quiz, awareness cards, scam samples."""
from __future__ import annotations

import json

from fastapi import APIRouter
from sqlalchemy.orm import Session

from config import DATA_DIR
from database import SessionLocal
from models import Helpline

router = APIRouter(prefix="/api", tags=["awareness"])


def _load_json(name: str) -> dict:
    with open(DATA_DIR / name, "r", encoding="utf-8") as f:
        return json.load(f)


@router.get("/helplines")
def helplines():
    db: Session = SessionLocal()
    try:
        rows = db.query(Helpline).order_by(Helpline.id.asc()).all()
    finally:
        db.close()
    return {
        "helplines": [
            {
                "id": h.id,
                "name": h.name,
                "phone": h.phone,
                "availability": h.availability,
                "website": h.website,
                "description": h.description,
            }
            for h in rows
        ]
    }


@router.get("/quiz")
def quiz():
    return _load_json("quiz.json")


@router.get("/awareness-cards")
def awareness_cards():
    return _load_json("awareness_cards.json")


@router.get("/scam-samples")
def scam_samples():
    """Curated text-based practice scenarios (no audio redistribution).

    Each sample has a transcript, expected risk level, and a short
    explanation — enough to drive the practice simulator.
    """
    samples = [
        {
            "id": 1,
            "title": "Digital Arrest Threat",
            "scam_type": "digital_arrest",
            "risk_level": "RED",
            "transcript": (
                "Hello, main CBI officer Rakesh bol raha hoon. Aapke naam pe ek "
                "case darj hai, aapki digital arrest ho gayi hai. Turant apne Aadhaar "
                "aur OTP batao, nahi toh giraftari hogi."
            ),
            "explanation": "Authority impersonation + arrest threat + urgency + OTP demand.",
        },
        {
            "id": 2,
            "title": "Bank KYC Fraud",
            "scam_type": "bank_fraud",
            "risk_level": "RED",
            "transcript": (
                "This is SBI customer care. Your account will be blocked in 2 hours. "
                "Please install AnyDesk and complete KYC immediately. Share the OTP "
                "to verify your account."
            ),
            "explanation": "Urgency, remote-access app, OTP request — textbook financial fraud.",
        },
        {
            "id": 3,
            "title": "Lottery Prize Scam",
            "scam_type": "lottery_scam",
            "risk_level": "YELLOW",
            "transcript": (
                "Congratulations! You have won a lottery of 25 lakh rupees. To claim "
                "the prize, pay a small processing fee of 5000 rupees now."
            ),
            "explanation": "Advance-fee lure. Winnings never require upfront payment.",
        },
        {
            "id": 4,
            "title": "Genuine Delivery Call",
            "scam_type": "legitimate",
            "risk_level": "GREEN",
            "transcript": (
                "Hi, this is your delivery partner. I'm at the gate with your "
                "parcel. Could you please come down and collect it? Thank you."
            ),
            "explanation": "No urgency, no threats, no request for money or secrets.",
        },
        {
            "id": 5,
            "title": "AI Voice Clone Emergency",
            "scam_type": "voice_clone",
            "risk_level": "RED",
            "transcript": (
                "Mom, it's me. I've had a small accident and I need money urgently. "
                "Don't call anyone, just transfer 20,000 rupees to this UPI ID right now."
            ),
            "explanation": "Synthetic voice + urgency + secrecy + immediate transfer request.",
        },
    ]
    return {"samples": samples}
