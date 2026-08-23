# 🛡️ ARMOUR

**AI-Powered Real-Time Voice Integrity & Impersonation Attack Detection**

ARMOUR fuses four signals — **voice authenticity (deepfake detection)**,
**scam-script keyword detection**, **behavioural / social-engineering
analysis**, and **community caller reports** — into a single explainable
0–100 fraud-risk score, with traffic-light alerts (🟢 Safe / 🟡 Suspicious /
🔴 Critical) and actionable guidance.

Built for **SIH 2026 (PS 26104)**.

```
Next.js (TypeScript, Tailwind)  ──HTTP──▶  FastAPI (Python)
                                                │
                ┌───────────────┬───────────────┼────────────────┐
                ▼               ▼               ▼                ▼
         Wav2Vec2 deepfake   Whisper STT    Keyword &       SQLite
         (HuggingFace)       (openai/       behavior rules  (SQLAlchemy)
                              whisper-base)
```

---

## ✨ Features

| # | Feature | What it does |
|---|---------|--------------|
| 1 | **Voice Check** | Detects AI-generated / cloned / synthetic speech (`Sara1708/deepfake-audio-wav2vec2`, Wav2Vec2, configurable via `VOICE_MODEL_NAME`) |
| 2 | **Script Scanner** | Whisper transcription (Hindi/English/Hinglish) + 70+ scam-pattern keyword matching |
| 3 | **Behavior Score** | Detects urgency, threats, authority claims, secrecy, financial & remote-access pressure |
| 4 | **Risk Report** | Weighted fusion (Voice 30 % · Script 40 % · Behavior 20 % · Caller 10 %) into a 0–100 score |
| 5 | **Caller Check** | Verifies a phone number against community scam reports |
| 6 | **Community Report** | Users submit scam numbers (with de-duplication) |
| 7 | **Panic Button** | One-tap 16 kHz WAV evidence recording + emergency alert |
| 8 | **Family Alert** | SMS alert to a trusted contact (Fast2SMS; graceful stub when unconfigured) |
| 9 | **Helpline Directory** | Verified Indian cyber-crime / banking / emergency numbers (1930, 112, …) |
| 10 | **Scam Practice Simulator** | Realistic scam transcripts to train recognition |
| 11 | **Risk Quiz** | 7-question interactive awareness quiz |
| 12 | **Awareness Cards** | Swipeable deck of common scam tactics and defences |
| 13 | **Scan History** | Per-device history of past analyses |

---

## 🧱 Tech stack

- **Frontend:** Next.js 14 (App Router, TypeScript), Tailwind CSS, lucide-react
- **Backend:** FastAPI, SQLAlchemy 2, Pydantic v2, Uvicorn
- **AI/ML (production):** HuggingFace Transformers (Wav2Vec2 deepfake model),
  OpenAI Whisper (`whisper-base`), torchaudio
- **AI/ML (lightweight fallback):** numpy + soundfile acoustic heuristic for
  voice analysis (used automatically when torch/transformers or HuggingFace
  access are unavailable, e.g. an air-gapped sandbox)
- **DB:** SQLite (swappable via `DATABASE_URL`)
- **SMS:** Fast2SMS (optional; logged/stubbed without a key)

---

## 🚀 Quick start

### Prerequisites
- Python 3.10+ and Node.js 18+

### 1. Backend

```bash
cd backend
python3 -m venv ../.venv
source ../.venv/bin/activate
pip install -r requirements.txt

# Optional: enable the real deepfake + transcription models
# pip install torch --index-url https://download.pytorch.org/whl/cpu
# pip install transformers openai-whisper

uvicorn main:app --host 0.0.0.0 --port 8000
# API docs  → http://localhost:8000/docs
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
# Open  → http://localhost:3000
```

The Next.js dev server **proxies** `/api/*`, `/health`, and `/docs` to the
backend (see `frontend/next.config.js`), so the browser never calls
`localhost:8000` directly — which also makes it work behind preview proxies.
Set `BACKEND_URL` if FastAPI runs elsewhere.

### 3. One-command run (optional)

From the repo root:

```bash
# backend
source .venv/bin/activate && (cd backend && uvicorn main:app --port 8000)
# frontend (in another terminal)
(cd frontend && npm run dev)
```

---

## 🐳 Docker

```bash
docker compose up --build
# frontend → http://localhost:3000   backend → http://localhost:8000
```

---

## 🔌 API endpoints

| Method | Path | Purpose |
|--------|------|---------|
| GET  | `/health` | Liveness probe |
| POST | `/api/analyze/voice` | Voice authenticity (multipart audio) |
| POST | `/api/analyze/script` | Transcribe + scan keywords (audio or text) |
| POST | `/api/analyze/behavior` | Behavioural analysis (JSON transcript) |
| POST | `/api/analyze/risk-report` | Fuse component scores |
| POST | `/api/analyze/full` | **One-shot pipeline** (audio + optional transcript + caller phone) |
| POST | `/api/caller-check` | Verify a phone number |
| POST | `/api/report` | Submit a community scam report |
| GET  | `/api/community-reports` | Trending scam numbers |
| POST | `/api/emergency-alert` | Panic button / family SMS |
| GET  | `/api/history` | Per-user analysis history |
| GET  | `/api/stats` | Per-user aggregate stats |
| GET/POST | `/api/settings` | Device settings & family contact |
| GET  | `/api/helplines` | Helpline directory |
| GET  | `/api/quiz` | Awareness quiz questions |
| GET  | `/api/awareness-cards` | Awareness cards |
| GET  | `/api/scam-samples` | Practice scenarios |

Interactive OpenAPI docs: <http://localhost:8000/docs>

---

## ⚙️ Configuration (environment variables)

### Backend
| Var | Default | Description |
|-----|---------|-------------|
| `DATABASE_URL` | `sqlite:///backend/armour.db` | SQLAlchemy DB URL |
| `UPLOAD_DIR` | `backend/uploads` | Where panic recordings are stored |
| `MAX_AUDIO_SECONDS` | `30` | Max clip length analyzed |
| `FAST2SMS_API_KEY` | _(empty)_ | Enables real SMS; otherwise alerts are logged |
| `HUGGINGFACE_CACHE` | — | Where to cache HF models |

### Frontend
| Var | Default | Description |
|-----|---------|-------------|
| `BACKEND_URL` | `http://127.0.0.1:8000` | Proxied target for `/api/*` |
| `NEXT_PUBLIC_API_URL` | _(empty → same-origin)_ | Override for direct API calls |

---

## 🧠 How the ML pipeline works

1. **Audio capture:** The browser records 16 kHz mono WAV directly via the
   Web Audio API (no ffmpeg/codec issues).
2. **Voice authenticity:** `Sara1708/deepfake-audio-wav2vec2` (configurable
   via `VOICE_MODEL_NAME`; fake/real output indices are read dynamically
   from the model's `id2label` config) returns `synthetic` probability,
   classified against `VOICE_FAKE_THRESHOLD`. If torch/transformers are
   missing, a
   transparent **acoustic heuristic** (crest factor, spectral flux, ZCR
   variance, high-frequency ratio, RMS dynamics) provides an explainable
   fallback; the response includes `mode: "heuristic"` so the UI is honest.
3. **Transcription (Whisper):** Hindi/English/auto; if unavailable, a
   transcript can be pasted directly (recommended in constrained envs).
4. **Keyword scanning:** 70+ bilingual scam patterns across 7 categories,
   using word-boundary matching for ASCII terms to avoid false positives.
5. **Behaviour analysis:** Regex-based detection of six manipulation tactics
   with a weighted score.
6. **Fusion:** Weighted sum → 0–100, mapped to GREEN/YELLOW/RED with tailored
   reasoning and recommendations (incl. 1930 / cybercrime.gov.in).

---

## ✅ Tests

```bash
cd backend && source ../.venv/bin/activate
pytest -q
```

24 tests cover risk fusion, behaviour, keyword matching, phone
normalization, the voice heuristic, and the full HTTP API (voice, script,
risk-report, caller-check, reporting + de-dup, history, awareness data).

---

## 📁 Project structure

```
Armour/
├── backend/
│   ├── main.py              # FastAPI app
│   ├── config.py            # paths, weights, CORS
│   ├── database.py          # SQLAlchemy engine + seed
│   ├── models.py            # ORM models
│   ├── schemas.py           # Pydantic schemas
│   ├── routers/             # analyze, caller, emergency, awareness, history
│   ├── services/            # voice, script, behavior, fusion, caller, sms, audio
│   ├── data/                # keywords, patterns, helplines, quiz, cards
│   └── tests/               # pytest unit + API tests
└── frontend/
    ├── app/                 # Next.js App Router pages
    ├── components/          # Shell, RiskGauge, AudioCapture, FullReport, ...
    └── lib/                 # api client, identity, WAV recorder
```

---

## ⚠️ Notes & limitations

- The deepfake and Whisper models are large and need network access on first
  run. In restricted/offline environments the app still runs end-to-end using
  the acoustic heuristic and pasted transcripts.
- SMS requires a Fast2SMS key; without one the panic flow still records and
  logs the alert.
- This is an MVP / decision-support tool; its scores are advisory. Always
  verify callers independently and call **1930** if money is lost.

## 📜 License

MIT
