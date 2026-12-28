"""FastAPI application entrypoint for BolKeDikha."""

from __future__ import annotations

import os
from contextlib import asynccontextmanager
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware

from app.database import get_previous_score, init_db, list_attempts, save_attempt
from app.engine import get_scenario, get_scenario_kind, list_scenarios, run_simulation
from app.models import (
    AttemptRecord,
    ScenarioDetail,
    ScenarioSummary,
    SimulateRequest,
    SimulateResponse,
    TTSRequest,
    TTSResponse,
)
from app.sarvam_client import SarvamClient
from app.scoring import compute_score

load_dotenv()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize SQLite database on application startup."""
    init_db()
    yield


app = FastAPI(
    title="BolKeDikha API",
    description="Sarvam AI Communication Simulator Backend",
    version="1.0.0",
    lifespan=lifespan,
)

raw_origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
allowed_origins = [o.strip() for o in raw_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

sarvam_client = SarvamClient()


@app.get("/api/health")
async def health_check() -> dict[str, object]:
    """Return service health and Sarvam AI configuration status."""
    return {
        "status": "ok",
        "service": "bolkedikha-backend",
        "sarvam_configured": sarvam_client.is_configured,
        "mode": "live" if sarvam_client.is_configured else "offline_fallback",
    }


@app.get("/api/scenarios", response_model=list[ScenarioSummary])
async def get_scenarios() -> list[ScenarioSummary]:
    """List all simulation scenarios (playable and roadmap)."""
    return list_scenarios()


@app.get("/api/scenarios/{scenario_id}", response_model=ScenarioDetail)
async def get_scenario_detail(scenario_id: str) -> ScenarioDetail:
    """Return full details (including map graph or UI FSM) for a scenario."""
    scenario = get_scenario(scenario_id)
    if scenario is None:
        raise HTTPException(status_code=404, detail=f"Scenario '{scenario_id}' not found.")
    return scenario


@app.post("/api/simulate", response_model=SimulateResponse)
async def simulate(request: Request) -> SimulateResponse:
    """Run a communication simulation from JSON text or multipart audio+form input."""
    content_type = request.headers.get("content-type", "")
    audio_bytes = b""
    audio_filename = "audio.webm"

    if "multipart/form-data" in content_type:
        form = await request.form()
        scenario_id = str(form.get("scenario_id", "")).strip()
        instruction = (
            str(form.get("instruction") or form.get("text") or "").strip() or None
        )
        language = str(form.get("language", "hinglish")).strip() or "hinglish"
        session_id = str(form.get("session_id", "default")).strip() or "default"
        upload = form.get("audio")
        if upload is not None and hasattr(upload, "read"):
            audio_bytes = await upload.read()
            audio_filename = getattr(upload, "filename", None) or "audio.webm"
    else:
        try:
            body = await request.json()
            req = SimulateRequest(**body)
        except Exception as exc:
            raise HTTPException(status_code=422, detail=f"Invalid request payload: {exc}") from exc
        scenario_id = req.scenario_id
        instruction = (req.instruction or req.text or "").strip() or None
        language = req.language
        session_id = req.session_id

    scenario = get_scenario(scenario_id)
    if scenario is None:
        raise HTTPException(status_code=404, detail=f"Scenario '{scenario_id}' not found.")
    if not scenario.playable:
        raise HTTPException(status_code=400, detail=f"Scenario '{scenario_id}' is an upcoming roadmap level.")

    transcript = (instruction or "").strip()
    if not transcript and audio_bytes:
        stt_result = await sarvam_client.transcribe_audio(
            audio_bytes=audio_bytes,
            filename=audio_filename,
            language=language,
        )
        transcript = stt_result.get("transcript", "").strip()

    if not transcript:
        raise HTTPException(
            status_code=400,
            detail="No instruction text or transcribable audio provided.",
        )

    scenario_kind = get_scenario_kind(scenario_id)
    parsed_intent = await sarvam_client.parse_intent(
        instruction=transcript,
        scenario_kind=scenario_kind,
        language=language,
    )

    is_ambiguous, ambiguous_phrases, listeners = run_simulation(scenario_id, parsed_intent)

    previous_total = get_previous_score(scenario_id=scenario_id, session_id=session_id)
    score = compute_score(
        scenario_id=scenario_id,
        intent=parsed_intent,
        is_ambiguous=is_ambiguous,
        ambiguous_phrases=ambiguous_phrases,
        listeners=listeners,
        previous_total=previous_total,
    )

    if language.lower() not in ("english", "en-in", "hinglish"):
        score.regional_feedback = await sarvam_client.translate_feedback(score.feedback, language)
    else:
        score.regional_feedback = score.feedback

    attempt_id, created_at = save_attempt(
        scenario_id=scenario_id,
        session_id=session_id,
        language=language,
        transcript=transcript,
        parsed_intent=parsed_intent,
        is_ambiguous=is_ambiguous,
        ambiguous_phrases=ambiguous_phrases,
        listeners=listeners,
        score=score,
    )

    return SimulateResponse(
        attempt_id=attempt_id,
        scenario_id=scenario_id,
        language=language,
        transcript=transcript,
        parsed_intent=parsed_intent,
        is_ambiguous=is_ambiguous,
        ambiguous_phrases=ambiguous_phrases,
        listeners=listeners,
        score=score,
        created_at=created_at,
    )


@app.post("/api/tts", response_model=TTSResponse)
async def text_to_speech(payload: TTSRequest) -> TTSResponse:
    """Synthesize character persona voice audio using Sarvam Bulbul TTS or offline mock."""
    result = await sarvam_client.synthesize_speech(
        text=payload.text,
        language=payload.language,
        speaker=payload.speaker,
    )
    return TTSResponse(**result)


@app.get("/api/attempts/{scenario_id}", response_model=list[AttemptRecord])
async def get_attempts(
    scenario_id: str,
    session_id: Optional[str] = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
) -> list[AttemptRecord]:
    """Retrieve persisted simulation attempts for a scenario."""
    if get_scenario(scenario_id) is None:
        raise HTTPException(status_code=404, detail=f"Scenario '{scenario_id}' not found.")
    return list_attempts(scenario_id=scenario_id, session_id=session_id, limit=limit)
