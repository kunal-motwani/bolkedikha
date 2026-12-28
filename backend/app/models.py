"""Pydantic schemas for the BolKeDikha backend API and simulation engine."""

from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


OutcomeType = Literal["success", "wrong_destination", "needs_clarification"]
ParserMode = Literal["sarvam-105b", "offline_fallback"]


class ParsedActionStep(BaseModel):
    """Single structured intent step extracted from a user's instruction."""

    action: str = Field(
        ...,
        description=(
            "Normalized action verb: move_straight, turn_left, turn_right, "
            "cross_landmark, stop_at, open_section, tap_button, enter_amount, enter_pin, unknown"
        ),
    )
    landmark_ref: Optional[str] = Field(
        default=None,
        description="Generic landmark category referenced, e.g. medical_store, chai_stall, kirana_store",
    )
    ordinal: Optional[int] = Field(
        default=None,
        description="Explicit ordinal qualifier if provided (1 for first, 2 for second, etc.)",
    )
    spatial_relation: Optional[str] = Field(
        default=None,
        description="Spatial relation to landmark: before, near, after, immediately_after",
    )
    ui_element_ref: Optional[str] = Field(
        default=None,
        description="UI element referenced in phone scenarios, e.g. payments, green_button, pay_button, request_button",
    )
    raw_phrase: str = Field(default="", description="Exact phrase from the user's instruction")


class ParsedIntent(BaseModel):
    """Structured representation of a spoken or typed user instruction."""

    steps: list[ParsedActionStep] = Field(default_factory=list)
    ambiguities_detected: list[str] = Field(default_factory=list)
    parser_mode: ParserMode = "offline_fallback"
    raw_text: str = ""
    language: str = "hinglish"


class ListenerOutcome(BaseModel):
    """One parallel-reality listener interpretation and its deterministic execution result."""

    id: str
    name: str
    persona_label: str
    path_nodes: list[str]
    final_node: str
    outcome: OutcomeType
    ambiguous_phrases: list[str] = Field(default_factory=list)
    voice_line: str
    audio_base64: Optional[str] = None


class ScoreBreakdown(BaseModel):
    """100-point communication score breakdown."""

    total: int = Field(..., ge=0, le=100)
    task_completion: int = Field(..., ge=0, le=35)
    clarity: int = Field(..., ge=0, le=25)
    completeness: int = Field(..., ge=0, le=20)
    sequencing: int = Field(..., ge=0, le=10)
    efficiency: int = Field(..., ge=0, le=10)
    delta_from_previous: Optional[int] = None
    feedback: str
    regional_feedback: Optional[str] = None


class SimulateRequest(BaseModel):
    """JSON payload for POST /api/simulate."""

    scenario_id: str
    instruction: Optional[str] = None
    text: Optional[str] = None
    language: str = "hinglish"
    session_id: str = "default"


class SimulateResponse(BaseModel):
    """Full simulation response returned by POST /api/simulate."""

    attempt_id: int
    scenario_id: str
    language: str
    transcript: str
    parsed_intent: ParsedIntent
    is_ambiguous: bool
    ambiguous_phrases: list[str] = Field(default_factory=list)
    listeners: list[ListenerOutcome]
    score: ScoreBreakdown
    created_at: str


class AttemptRecord(BaseModel):
    """Persisted attempt record returned by GET /api/attempts/{scenario_id}."""

    attempt_id: int
    scenario_id: str
    session_id: str
    language: str
    transcript: str
    parsed_intent: ParsedIntent
    is_ambiguous: bool
    ambiguous_phrases: list[str] = Field(default_factory=list)
    listeners: list[ListenerOutcome]
    score: ScoreBreakdown
    created_at: str


class TTSRequest(BaseModel):
    """Payload for POST /api/tts."""

    text: str = Field(..., min_length=1, max_length=1000)
    language: str = "hi-IN"
    speaker: str = "meera"


class TTSResponse(BaseModel):
    """Response from POST /api/tts."""

    audio_base64: str
    model_used: str
    format: str = "wav"
    mock: bool = False


class PersonaInfo(BaseModel):
    """Character persona metadata for a scenario."""

    name: str
    role: str
    voice: str


class ScenarioSummary(BaseModel):
    """Summary metadata for a simulation scenario or roadmap level."""

    id: str
    level: int
    title: str
    subtitle: str
    description: str
    playable: bool
    persona: PersonaInfo
    languages: list[str]
    sample_prompts: dict[str, str] = Field(default_factory=dict)


class ScenarioDetail(ScenarioSummary):
    """Detailed scenario definition including map graph or UI FSM."""

    graph: Optional[dict[str, Any]] = None
    ui_fsm: Optional[dict[str, Any]] = None
