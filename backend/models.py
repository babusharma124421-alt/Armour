"""SQLAlchemy ORM models for ARMOUR."""
import uuid
from datetime import datetime

from sqlalchemy import Column, String, Integer, Float, Text, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship

from database import Base


def _uuid():
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=_uuid)
    device_id = Column(String(100), unique=True, index=True)
    language = Column(String(5), default="en")
    family_phone = Column(String(20), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    analyses = relationship("Analysis", back_populates="user", cascade="all, delete-orphan")


class Analysis(Base):
    __tablename__ = "analyses"

    id = Column(String(36), primary_key=True, default=_uuid)
    user_id = Column(String(36), ForeignKey("users.id"), index=True)
    audio_file_path = Column(Text, nullable=True)
    transcript = Column(Text, nullable=True)
    language_detected = Column(String(10), nullable=True)

    voice_authenticity_score = Column(Float, nullable=True)
    voice_classification = Column(String(20), nullable=True)
    scam_intent_score = Column(Float, nullable=True)
    behavior_score = Column(Float, nullable=True)
    caller_risk_score = Column(Float, nullable=True)
    final_risk_score = Column(Integer, nullable=True)
    risk_level = Column(String(20), nullable=True)

    caller_phone = Column(String(20), nullable=True)
    matched_keywords = Column(Text, nullable=True)  # JSON string
    risk_factors = Column(Text, nullable=True)  # JSON string

    created_at = Column(DateTime, default=datetime.utcnow, index=True)

    user = relationship("User", back_populates="analyses")


class ScamReport(Base):
    __tablename__ = "scam_reports"

    id = Column(Integer, primary_key=True, autoincrement=True)
    phone_number = Column(String(20), index=True, nullable=False)
    report_type = Column(String(50), nullable=True)
    description = Column(Text, nullable=True)
    user_id = Column(String(36), index=True, nullable=True)
    user_location = Column(String(100), nullable=True)
    verified = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow, index=True)


class Helpline(Base):
    __tablename__ = "helplines"

    id = Column(Integer, primary_key=True)
    name = Column(String(200))
    phone = Column(String(30))
    availability = Column(String(100))
    website = Column(String(200))
    description = Column(Text, nullable=True)


class DeviceSettings(Base):
    __tablename__ = "device_settings"

    id = Column(Integer, primary_key=True, autoincrement=True)
    device_id = Column(String(100), unique=True, index=True)
    user_id = Column(String(36), index=True)
    family_phone = Column(String(20), nullable=True)
    language = Column(String(5), default="en")
    auto_alert = Column(Boolean, default=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
