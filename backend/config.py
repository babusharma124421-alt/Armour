"""Application configuration and paths."""
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", str(BASE_DIR / "uploads")))
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

_env_db = os.getenv("DATABASE_URL", "").strip()
if _env_db:
    DATABASE_URL = _env_db
else:
    DATABASE_URL = f"sqlite:///{BASE_DIR / 'armour.db'}"

# Max audio length (seconds) for analysis
MAX_AUDIO_SECONDS = int(os.getenv("MAX_AUDIO_SECONDS", "30"))
# Target sample rate for models
TARGET_SR = 16000
# Max upload size in bytes (~15 MB)
MAX_UPLOAD_BYTES = 15 * 1024 * 1024

# Risk fusion weights
RISK_WEIGHTS = {
    "voice_authenticity": 0.30,
    "scam_intent": 0.40,
    "behavior": 0.20,
    "caller_context": 0.10,
}

# Allow CORS for the frontend dev server and deployed previews
CORS_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    os.getenv("FRONTEND_ORIGIN", ""),
]

# Optional SMS credentials (graceful no-op if missing)
FAST2SMS_API_KEY = os.getenv("FAST2SMS_API_KEY", "")
