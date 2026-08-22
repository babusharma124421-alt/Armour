"""ARMOUR FastAPI application entry point."""
import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import CORS_ORIGINS
from database import init_db
from routers import analyze, awareness, caller, emergency, history

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger("armour")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initialising database ...")
    init_db()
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


app.include_router(analyze.router)
app.include_router(caller.router)
app.include_router(emergency.router)
app.include_router(awareness.router)
app.include_router(history.router)


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8000"))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=False)
