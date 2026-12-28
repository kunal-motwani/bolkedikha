"""Shared pytest fixtures for BolKeDikha backend tests."""

from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.database import init_db  # noqa: E402
from app.main import app, sarvam_client  # noqa: E402


@pytest.fixture()
def temp_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> str:
    """Provide an isolated temporary SQLite database for each test."""
    db_file = str(tmp_path / "test_bolkedikha.db")
    monkeypatch.setenv("SQLITE_DB_PATH", db_file)
    init_db(db_file)
    return db_file


@pytest.fixture()
def client(temp_db: str, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    """Provide a FastAPI TestClient wired to an isolated SQLite DB in offline mode."""
    monkeypatch.delenv("SARVAM_API_KEY", raising=False)
    monkeypatch.setattr(sarvam_client, "api_key", "")
    with TestClient(app) as test_client:
        yield test_client
