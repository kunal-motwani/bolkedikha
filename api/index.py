"""Vercel Serverless Function entrypoint for BolKeDikha FastAPI backend."""

from __future__ import annotations

import os
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

os.environ.setdefault("SQLITE_DB_PATH", "/tmp/bolkedikha.db")

from app.database import init_db  # noqa: E402
from app.main import app  # noqa: E402

init_db()
