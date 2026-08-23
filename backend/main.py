"""ARMOUR FastAPI application entry point."""
import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import CORS_ORIGINS, PRELOAD_MODELS, VOICE_FAKE_THRESHOLD, VOICE_MODEL_NAME
from database import init_db
from routers import analyze, awareness, caller, emergency, history
from services.voice_authenticity import analyzer as voice_analyzer

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger("armour")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initialising database ...")
    init_db()
    if PRELOAD_MODELS:
        logger.info("PRELOAD_MODELS enabled — loading voice model at startup ...")
        try:
            voice_analyzer.preload()
        except Exception as exc:  # noqa: BLE001
            logger.warning("Model preload failed (will retry lazily): %s", exc)
    logger.info("ARMOUR backend ready.")
    yield


app = FastAPI(
    title="ARMOUR — Voice Integrity & Impersonation Detection",
    description="AI-powered real-time deepfake/scam call detection API.",
    version="1.0.0",
    lifespan=lifespan,
)

origins = [o for o in CORS_ORIGINS if o] + ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {
        "name": "ARMOUR API",
        "version": "1.0.0",
        "status": "ok",
        "docs": "/docs",
    }


@app.get("/health")
def health():
    return {"status": "healthy", "service": "armour-api"}


@app.get("/api/status")
def api_status():
    """Runtime status: which ML models are configured/loaded and how.

    Lets the frontend (and operators) verify whether real model inference
    or the heuristic fallback is active, without triggering a model load.
    """
    return {
        "service": "armour-api",
        "status": "ok",
        "voice_model": voice_analyzer.status(),
        "config": {
            "voice_model_name": VOICE_MODEL_NAME,
            "voice_fake_threshold": VOICE_FAKE_THRESHOLD,
            "preload_models": PRELOAD_MODELS,
        },
    }


app.include_router(analyze.router)
app.include_router(caller.router)
app.include_router(emergency.router)
app.include_router(awareness.router)
app.include_router(history.router)


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8000"))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=False)
