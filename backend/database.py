"""SQLAlchemy engine, session and base for ARMOUR."""
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

from config import DATABASE_URL

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args, future=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
Base = declarative_base()


def get_db():
    """FastAPI dependency that yields a database session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    """Create tables and seed reference data."""
    from models import User, ScamReport, Analysis, Helpline, DeviceSettings  # noqa: F401
    import json
    from config import DATA_DIR

    Base.metadata.create_all(bind=engine)

    # Seed helplines if empty
    with SessionLocal() as db:
        if db.query(Helpline).count() == 0:
            with open(DATA_DIR / "helplines.json", "r", encoding="utf-8") as f:
                data = json.load(f)
            for h in data.get("helplines", []):
                db.add(
                    Helpline(
                        id=h["id"],
                        name=h["name"],
                        phone=h["phone"],
                        availability=h.get("availability", ""),
                        website=h.get("website", ""),
                        description=h.get("description", ""),
                    )
                )
            db.commit()

        # Seed a handful of known scam numbers so caller-check is demonstrable
        if db.query(ScamReport).count() == 0:
            seed = [
                ("+919876543210", "digital_arrest", "Posed as CBI officer, demanded money to avoid arrest", "Delhi", 47),
                ("+919123456789", "bank_fraud", "Asked for OTP saying card was blocked", "Mumbai", 23),
                ("+919000000001", "tax_fraud", "Fake income tax raid threat, demanded bribe", "Bengaluru", 12),
                ("+919000000002", "other", "Lottery scam — asked for processing fee", "Kolkata", 8),
            ]
            for phone, rtype, desc, loc, count in seed:
                for i in range(count):
                    db.add(
                        ScamReport(
                            phone_number=phone,
                            report_type=rtype,
                            description=desc,
                            user_id="seed",
                            user_location=loc,
                            verified=(i == 0),
                        )
                    )
            db.commit()
