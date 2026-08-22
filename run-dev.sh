#!/usr/bin/env bash
# Convenience launcher for local development.
# Starts the FastAPI backend (port 8000) and Next.js frontend (port 3000).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

# Python virtualenv
if [ ! -d ".venv" ]; then
  echo "📦 Creating Python virtual environment..."
  python3 -m venv .venv
  . .venv/bin/activate
  pip install --upgrade pip
  pip install -r backend/requirements.txt
  pip install pytest httpx
else
  . .venv/bin/activate
fi

# Frontend deps
if [ ! -d "frontend/node_modules" ]; then
  echo "📦 Installing frontend dependencies..."
  (cd frontend && npm install --no-audit --no-fund)
fi

echo "🚀 Starting backend on :8000 ..."
(cd backend && uvicorn main:app --host 0.0.0.0 --port 8000) &
BACK_PID=$!

echo "🚀 Starting frontend on :3000 ..."
(cd frontend && npm run dev) &
FRONT_PID=$!

trap "kill $BACK_PID $FRONT_PID 2>/dev/null || true" EXIT
wait
