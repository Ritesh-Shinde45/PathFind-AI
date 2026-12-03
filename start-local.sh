#!/usr/bin/env bash
set -euo pipefail

echo "Starting PathFind AI local development stack..."

if [ ! -d "backend/.venv" ]; then
  python3 -m venv backend/.venv
  backend/.venv/bin/pip install -r backend/requirements.txt
fi

if [ ! -d "frontend/node_modules" ]; then
  (cd frontend && npm install)
fi

(cd backend && .venv/bin/alembic upgrade head)

(cd backend && .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000) &
BACKEND_PID=$!
trap "kill $BACKEND_PID 2>/dev/null || true" EXIT

(cd frontend && npm run dev)
