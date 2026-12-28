"""SQLite persistence layer for BolKeDikha simulation attempts."""

from __future__ import annotations

import json
import os
import sqlite3
from datetime import datetime, timezone
from typing import Optional

from app.models import AttemptRecord, ListenerOutcome, ParsedIntent, ScoreBreakdown


def get_db_path() -> str:
    """Return configured SQLite database file path."""
    return os.getenv("SQLITE_DB_PATH", "./bolkedikha.db")


def _connect(db_path: str) -> sqlite3.Connection:
    conn = sqlite3.connect(db_path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db(db_path: Optional[str] = None) -> None:
    """Create the attempts table if it does not already exist."""
    path = db_path or get_db_path()
    with _connect(path) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS attempts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                scenario_id TEXT NOT NULL,
                session_id TEXT NOT NULL,
                language TEXT NOT NULL,
                transcript TEXT NOT NULL,
                parsed_intent_json TEXT NOT NULL,
                is_ambiguous INTEGER NOT NULL,
                ambiguous_phrases_json TEXT NOT NULL,
                listeners_json TEXT NOT NULL,
                score_json TEXT NOT NULL,
                total_score INTEGER NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_attempts_scenario_session "
            "ON attempts (scenario_id, session_id, id DESC)"
        )
        conn.commit()


def get_previous_score(
    scenario_id: str,
    session_id: str = "default",
    db_path: Optional[str] = None,
) -> Optional[int]:
    """Fetch the most recent total score for a given scenario and session."""
    path = db_path or get_db_path()
    with _connect(path) as conn:
        row = conn.execute(
            """
            SELECT total_score FROM attempts
            WHERE scenario_id = ? AND session_id = ?
            ORDER BY id DESC LIMIT 1
            """,
            (scenario_id, session_id),
        ).fetchone()
    return int(row["total_score"]) if row else None


def save_attempt(
    scenario_id: str,
    session_id: str,
    language: str,
    transcript: str,
    parsed_intent: ParsedIntent,
    is_ambiguous: bool,
    ambiguous_phrases: list[str],
    listeners: list[ListenerOutcome],
    score: ScoreBreakdown,
    db_path: Optional[str] = None,
) -> tuple[int, str]:
    """Persist a simulation attempt and return (attempt_id, created_at)."""
    path = db_path or get_db_path()
    created_at = datetime.now(timezone.utc).isoformat()
    with _connect(path) as conn:
        cur = conn.execute(
            """
            INSERT INTO attempts (
                scenario_id, session_id, language, transcript,
                parsed_intent_json, is_ambiguous, ambiguous_phrases_json,
                listeners_json, score_json, total_score, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                scenario_id,
                session_id,
                language,
                transcript,
                parsed_intent.model_dump_json(),
                1 if is_ambiguous else 0,
                json.dumps(ambiguous_phrases),
                json.dumps([l.model_dump() for l in listeners]),
                score.model_dump_json(),
                score.total,
                created_at,
            ),
        )
        conn.commit()
        return int(cur.lastrowid), created_at


def list_attempts(
    scenario_id: str,
    session_id: Optional[str] = None,
    limit: int = 50,
    db_path: Optional[str] = None,
) -> list[AttemptRecord]:
    """Return persisted attempts for a scenario ordered newest-first."""
    path = db_path or get_db_path()
    with _connect(path) as conn:
        if session_id:
            rows = conn.execute(
                """
                SELECT * FROM attempts
                WHERE scenario_id = ? AND session_id = ?
                ORDER BY id DESC LIMIT ?
                """,
                (scenario_id, session_id, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT * FROM attempts
                WHERE scenario_id = ?
                ORDER BY id DESC LIMIT ?
                """,
                (scenario_id, limit),
            ).fetchall()

    records: list[AttemptRecord] = []
    for row in rows:
        records.append(
            AttemptRecord(
                attempt_id=row["id"],
                scenario_id=row["scenario_id"],
                session_id=row["session_id"],
                language=row["language"],
                transcript=row["transcript"],
                parsed_intent=ParsedIntent.model_validate_json(row["parsed_intent_json"]),
                is_ambiguous=bool(row["is_ambiguous"]),
                ambiguous_phrases=json.loads(row["ambiguous_phrases_json"]),
                listeners=[ListenerOutcome(**item) for item in json.loads(row["listeners_json"])],
                score=ScoreBreakdown.model_validate_json(row["score_json"]),
                created_at=row["created_at"],
            )
        )
    return records
