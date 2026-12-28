"""Sarvam AI client with deterministic offline fallback for BolKeDikha.

Integrates:
- saaras:v4 (STT with codemix mode)
- sarvam-105b (OpenAI-compatible v2 chat completions for structured intent parsing)
- bulbul:v4-flash (TTS with bulbul:v3 fallback)
- mayura:v1 (colloquial regional feedback translation)

CRITICAL SECURITY / ARCHITECTURE RULE:
`sarvam-105b` NEVER receives the hidden destination, target node ID, target UI state,
or map coordinates. It only parses the user's instruction into structured intents.
"""

from __future__ import annotations

import base64
import io
import json
import os
import re
import struct
import wave
from typing import Any, Literal, Optional

import httpx
from dotenv import load_dotenv

from app.models import ParsedActionStep, ParsedIntent

load_dotenv()

SARVAM_CHAT_MODEL = "sarvam-105b"
SARVAM_STT_MODEL = "saaras:v4"
SARVAM_TTS_MODEL = "bulbul:v4-flash"
SARVAM_TTS_FALLBACK_MODEL = "bulbul:v3"
SARVAM_TRANSLATE_MODEL = "mayura:v1"

LANGUAGE_CODE_MAP: dict[str, str] = {
    "hinglish": "hi-IN",
    "hindi": "hi-IN",
    "hi-in": "hi-IN",
    "english": "en-IN",
    "en-in": "en-IN",
    "tamil": "ta-IN",
    "ta-in": "ta-IN",
    "telugu": "te-IN",
    "te-in": "te-IN",
    "marathi": "mr-IN",
    "mr-in": "mr-IN",
    "kannada": "kn-IN",
    "kn-in": "kn-IN",
    "malayalam": "ml-IN",
    "ml-in": "ml-IN",
    "bengali": "bn-IN",
    "bn-in": "bn-IN",
    "gujarati": "gu-IN",
    "gu-in": "gu-IN",
    "punjabi": "pa-IN",
    "pa-in": "pa-IN",
    "odia": "od-IN",
    "od-in": "od-IN",
}


def build_intent_parser_messages(
    instruction: str,
    scenario_kind: Literal["navigation", "smartphone_ui"],
) -> list[dict[str, str]]:
    """Build chat messages for sarvam-105b intent extraction.

    CRITICAL: This function intentionally accepts ONLY the user instruction and the
    generic scenario_kind ('navigation' or 'smartphone_ui'). It NEVER receives any
    hidden destination ID, target state, or map coordinates.
    """
    if scenario_kind == "navigation":
        domain_guide = (
            "The user is giving street navigation directions in an Indian neighbourhood "
            "(landmarks may include medical stores, kirana stores, chai stalls, intersections). "
            "Extract ordered navigation steps with: action (move_straight, cross_landmark, "
            "turn_left, turn_right, stop_at, unknown), landmark_ref (medical_store, chai_stall, "
            "kirana_store, or null), ordinal (1, 2, or null if unspecified), spatial_relation "
            "(before, near, after, immediately_after, or null), and raw_phrase."
        )
    else:
        domain_guide = (
            "The user is guiding someone through a smartphone UPI/payment interface "
            "(elements may include payments section, green buttons, pay button, request button, "
            "amount field, pin field). Extract ordered UI steps with: action (open_section, "
            "tap_button, enter_amount, enter_pin, unknown), ui_element_ref (payments, "
            "green_button, pay_button, request_button, amount_input, pin_input, or null), "
            "ordinal (1, 2, or null), spatial_relation (or null), and raw_phrase."
        )

    system_prompt = (
        "You are a strict multilingual (Hinglish/Hindi/English/Indian languages) intent parser. "
        "Your ONLY job is to parse the user's spoken instruction into structured JSON steps. "
        "Do NOT invent landmarks, destinations, or disambiguations that the user did not state. "
        "If an ordinal or button label is not explicitly specified, leave ordinal=null or use "
        "the generic reference (e.g. green_button). "
        f"{domain_guide}\n"
        'Return valid JSON matching: {"steps": [{"action": str, "landmark_ref": str|null, '
        '"ordinal": int|null, "spatial_relation": str|null, "ui_element_ref": str|null, '
        '"raw_phrase": str}], "ambiguities_detected": [str]}'
    )

    return [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": instruction.strip()},
    ]


def _generate_silent_wav_base64(duration_ms: int = 350, sample_rate: int = 16000) -> str:
    """Generate a valid minimal silent WAV audio payload encoded as base64."""
    buf = io.BytesIO()
    num_frames = int(sample_rate * (duration_ms / 1000.0))
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(struct.pack("<" + "h" * num_frames, *([0] * num_frames)))
    return base64.b64encode(buf.getvalue()).decode("ascii")


def _detect_ordinal(clause: str) -> Optional[int]:
    """Extract explicit ordinal (1 or 2) from a Hinglish/English clause."""
    c = clause.lower()
    if re.search(r"\b(pehla|pehle|pahla|pahle|first|1st|number\s*1|ek)\b", c):
        return 1
    if re.search(r"\b(doosra|doosre|dusra|dusre|second|2nd|number\s*2)\b", c):
        return 2
    return None


def _detect_spatial_relation(clause: str) -> Optional[str]:
    """Extract spatial relation from a Hinglish/English clause."""
    c = clause.lower()
    if re.search(r"\b(immediately\s+baad|immediately\s+after|turant\s+baad|ekdum\s+baad|just\s+after)\b", c):
        return "immediately_after"
    if re.search(r"\b(ke\s+baad|after|cross\s+karne\s+ke\s+baad|cross\s+karke|par\s+karke|paar\s+karke)\b", c):
        return "after"
    if re.search(r"\b(se\s+pehle|before)\b", c):
        return "before"
    if re.search(r"\b(ke\s+paas|paas|near|beside|ke\s+bagal|wale)\b", c):
        return "near"
    return None


def _detect_landmark(clause: str) -> Optional[str]:
    """Extract generic landmark category from a clause."""
    c = clause.lower()
    if re.search(r"\b(medical\s*store|medical\s*shop|medical|pharmacy|chemist|dawai)\b", c):
        return "medical_store"
    if re.search(r"\b(chai|tea\s*stall|tapri)\b", c):
        return "chai_stall"
    if re.search(r"\b(kirana|grocery|general\s*store)\b", c):
        return "kirana_store"
    return None


def parse_instruction_offline(
    instruction: str,
    scenario_kind: Literal["navigation", "smartphone_ui"],
    language: str = "hinglish",
) -> ParsedIntent:
    """Deterministic offline parser for Hinglish, Hindi, and English instructions."""
    text = instruction.strip()
    clauses = [
        part.strip()
        for part in re.split(r"(?:,|\band\b|\baur\b|\bthen\b|\bphir\b|\bfir\b|\buske\s+baad\b|->)+", text, flags=re.IGNORECASE)
        if part.strip()
    ]
    if not clauses and text:
        clauses = [text]

    steps: list[ParsedActionStep] = []
    ambiguities: list[str] = []

    if scenario_kind == "navigation":
        last_landmark: Optional[str] = None
        last_ordinal: Optional[int] = None

        for clause in clauses:
            c = clause.lower()
            landmark = _detect_landmark(c)
            ordinal = _detect_ordinal(c)
            spatial = _detect_spatial_relation(c)

            has_straight = bool(re.search(r"\b(seedha|seedhe|sidha|sidhe|straight|aage)\b", c))
            has_cross = bool(re.search(r"\b(cross|paar|par|chhod|pass)\b", c))
            has_left = bool(re.search(r"\b(left|baayein|baaye|bayein|baye)\b", c))
            has_right = bool(re.search(r"\b(right|daayein|daaye|dayein|daye)\b", c))
            has_stop = bool(re.search(r"\b(ruk|ruko|stop|pahunch|pohoch)\b", c))

            if has_straight and not (has_left or has_right or has_cross):
                steps.append(
                    ParsedActionStep(
                        action="move_straight",
                        landmark_ref=landmark,
                        ordinal=ordinal,
                        spatial_relation=spatial,
                        raw_phrase=clause,
                    )
                )

            if has_cross:
                steps.append(
                    ParsedActionStep(
                        action="cross_landmark",
                        landmark_ref=landmark or last_landmark,
                        ordinal=ordinal,
                        spatial_relation="after",
                        raw_phrase=clause,
                    )
                )

            if has_left or has_right:
                turn_action = "turn_left" if has_left else "turn_right"
                effective_landmark = landmark or (last_landmark if spatial in ("after", "immediately_after") else None)
                effective_ordinal = ordinal if ordinal is not None else (last_ordinal if effective_landmark == last_landmark else None)
                steps.append(
                    ParsedActionStep(
                        action=turn_action,
                        landmark_ref=effective_landmark,
                        ordinal=effective_ordinal,
                        spatial_relation=spatial or ("near" if effective_landmark else None),
                        raw_phrase=clause,
                    )
                )
                if effective_landmark == "medical_store" and effective_ordinal is None:
                    ambiguities.append(clause)

            if has_stop and not (has_left or has_right):
                steps.append(
                    ParsedActionStep(
                        action="stop_at",
                        landmark_ref=landmark,
                        ordinal=ordinal,
                        spatial_relation=spatial,
                        raw_phrase=clause,
                    )
                )

            if not (has_straight or has_cross or has_left or has_right or has_stop):
                if landmark:
                    steps.append(
                        ParsedActionStep(
                            action="move_straight",
                            landmark_ref=landmark,
                            ordinal=ordinal,
                            spatial_relation=spatial,
                            raw_phrase=clause,
                        )
                    )
                    if landmark == "medical_store" and ordinal is None:
                        ambiguities.append(clause)
                else:
                    steps.append(ParsedActionStep(action="unknown", raw_phrase=clause))

            if landmark:
                last_landmark = landmark
                last_ordinal = ordinal
    else:
        for clause in clauses:
            c = clause.lower()
            has_open = bool(re.search(r"\b(open|khol|kholo|jao|go\s+to|chalo)\b", c))
            has_tap = bool(re.search(r"\b(tap|click|dabao|daba|press|select|choose)\b", c))
            has_enter = bool(re.search(r"\b(enter|daalo|dalo|type|bharo|likho)\b", c))

            has_payments = bool(re.search(r"\b(payment|payments|upi)\b", c))
            has_pay_label = bool(re.search(r"\b(pay)\b", c)) and not bool(re.search(r"\b(payment|payments)\b", c))
            has_request_label = bool(re.search(r"\b(request)\b", c))
            has_green = bool(re.search(r"\b(green|hara|hare)\b", c))
            has_amount = bool(re.search(r"\b(amount|rupees|rupay|rs|paise|\d{2,5})\b", c))
            has_pin = bool(re.search(r"\b(pin|mpin|password)\b", c))

            if has_payments and (has_open or has_tap or not has_pay_label):
                steps.append(
                    ParsedActionStep(
                        action="open_section",
                        ui_element_ref="payments",
                        raw_phrase=clause,
                    )
                )

            if has_pay_label and not has_request_label:
                steps.append(
                    ParsedActionStep(
                        action="tap_button",
                        ui_element_ref="pay_button",
                        raw_phrase=clause,
                    )
                )
            elif has_request_label and not has_pay_label:
                steps.append(
                    ParsedActionStep(
                        action="tap_button",
                        ui_element_ref="request_button",
                        raw_phrase=clause,
                    )
                )
            elif has_green:
                steps.append(
                    ParsedActionStep(
                        action="tap_button",
                        ui_element_ref="green_button",
                        ordinal=_detect_ordinal(c),
                        raw_phrase=clause,
                    )
                )
                ambiguities.append(clause)
            elif has_tap and not has_payments and not has_amount and not has_pin:
                steps.append(
                    ParsedActionStep(
                        action="tap_button",
                        ui_element_ref="green_button",
                        raw_phrase=clause,
                    )
                )
                ambiguities.append(clause)

            if has_amount and (has_enter or not has_pin):
                steps.append(
                    ParsedActionStep(
                        action="enter_amount",
                        ui_element_ref="amount_input",
                        raw_phrase=clause,
                    )
                )

            if has_pin:
                steps.append(
                    ParsedActionStep(
                        action="enter_pin",
                        ui_element_ref="pin_input",
                        raw_phrase=clause,
                    )
                )

            if not (has_payments or has_pay_label or has_request_label or has_green or has_amount or has_pin or has_tap or has_open or has_enter):
                steps.append(ParsedActionStep(action="unknown", raw_phrase=clause))

    return ParsedIntent(
        steps=steps,
        ambiguities_detected=list(dict.fromkeys(ambiguities)),
        parser_mode="offline_fallback",
        raw_text=text,
        language=language,
    )


class SarvamClient:
    """Async client wrapping Sarvam AI APIs with deterministic offline fallbacks."""

    def __init__(self, api_key: Optional[str] = None, base_url: Optional[str] = None) -> None:
        self.api_key = (api_key if api_key is not None else os.getenv("SARVAM_API_KEY", "")).strip()
        self.base_url = (base_url or os.getenv("SARVAM_BASE_URL", "https://api.sarvam.ai")).rstrip("/")

    @property
    def is_configured(self) -> bool:
        """Return True when a non-empty SARVAM_API_KEY is available."""
        return bool(self.api_key)

    def _headers(self) -> dict[str, str]:
        return {
            "api-subscription-key": self.api_key,
            "Authorization": f"Bearer {self.api_key}",
        }

    async def transcribe_audio(
        self,
        audio_bytes: bytes,
        filename: str = "audio.webm",
        language: str = "hinglish",
    ) -> dict[str, Any]:
        """Transcribe audio using saaras:v4 with codemix mode, or fallback cleanly."""
        if not self.is_configured or not audio_bytes:
            return {
                "transcript": "",
                "model_used": "offline_fallback",
                "mock": True,
            }

        lang_code = LANGUAGE_CODE_MAP.get(language.lower(), "hi-IN")
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                files = {"file": (filename, audio_bytes, "audio/webm")}
                data = {
                    "model": SARVAM_STT_MODEL,
                    "mode": "codemix",
                    "language_code": lang_code,
                }
                resp = await client.post(
                    f"{self.base_url}/speech-to-text",
                    headers={"api-subscription-key": self.api_key},
                    data=data,
                    files=files,
                )
                resp.raise_for_status()
                payload = resp.json()
                transcript = payload.get("transcript", "").strip()
                if transcript:
                    return {
                        "transcript": transcript,
                        "model_used": SARVAM_STT_MODEL,
                        "mock": False,
                    }
        except Exception:
            pass

        return {
            "transcript": "",
            "model_used": "offline_fallback",
            "mock": True,
        }

    async def parse_intent(
        self,
        instruction: str,
        scenario_kind: Literal["navigation", "smartphone_ui"],
        language: str = "hinglish",
    ) -> ParsedIntent:
        """Parse instruction into structured intent via sarvam-105b or offline fallback."""
        if not self.is_configured:
            return parse_instruction_offline(instruction, scenario_kind, language)

        messages = build_intent_parser_messages(instruction, scenario_kind)
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.post(
                    f"{self.base_url}/v2/chat/completions",
                    headers={
                        **self._headers(),
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": SARVAM_CHAT_MODEL,
                        "messages": messages,
                        "temperature": 0.0,
                        "response_format": {"type": "json_object"},
                    },
                )
                resp.raise_for_status()
                data = resp.json()
                content = data["choices"][0]["message"]["content"]
                parsed_json = json.loads(content)
                steps = [ParsedActionStep(**s) for s in parsed_json.get("steps", [])]
                if steps:
                    return ParsedIntent(
                        steps=steps,
                        ambiguities_detected=parsed_json.get("ambiguities_detected", []),
                        parser_mode=SARVAM_CHAT_MODEL,
                        raw_text=instruction.strip(),
                        language=language,
                    )
        except Exception:
            pass

        return parse_instruction_offline(instruction, scenario_kind, language)

    async def synthesize_speech(
        self,
        text: str,
        language: str = "hi-IN",
        speaker: str = "meera",
    ) -> dict[str, Any]:
        """Synthesize speech using bulbul:v4-flash (with bulbul:v3 fallback) or silent WAV mock."""
        lang_code = LANGUAGE_CODE_MAP.get(language.lower(), language if "-" in language else "hi-IN")
        if not self.is_configured:
            return {
                "audio_base64": _generate_silent_wav_base64(),
                "model_used": "offline_mock_tts",
                "format": "wav",
                "mock": True,
            }

        v4_speaker = speaker if speaker.endswith("_conversational") else "aayan_hi_conversational"
        v3_speaker = speaker if speaker in {"shubh", "aditya", "ritu", "priya", "neha", "rahul", "pooja", "rohan"} else "shubh"

        for model_id, chosen_speaker in (
            (SARVAM_TTS_MODEL, v4_speaker),
            (SARVAM_TTS_FALLBACK_MODEL, v3_speaker),
        ):
            try:
                async with httpx.AsyncClient(timeout=20.0) as client:
                    resp = await client.post(
                        f"{self.base_url}/text-to-speech",
                        headers={
                            "api-subscription-key": self.api_key,
                            "Content-Type": "application/json",
                        },
                        json={
                            "inputs": [text[:500]],
                            "target_language_code": lang_code,
                            "speaker": chosen_speaker,
                            "model": model_id,
                        },
                    )
                    resp.raise_for_status()
                    payload = resp.json()
                    audios = payload.get("audios") or []
                    if audios and audios[0]:
                        return {
                            "audio_base64": audios[0],
                            "model_used": model_id,
                            "format": "wav",
                            "mock": False,
                        }
            except Exception:
                continue

        return {
            "audio_base64": _generate_silent_wav_base64(),
            "model_used": "offline_mock_tts",
            "format": "wav",
            "mock": True,
        }

    async def translate_feedback(self, text: str, target_language: str) -> str:
        """Translate feedback to a regional language via mayura:v1, or return original."""
        lang_code = LANGUAGE_CODE_MAP.get(target_language.lower(), "en-IN")
        if not self.is_configured or lang_code == "en-IN":
            return text

        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(
                    f"{self.base_url}/translate",
                    headers={
                        "api-subscription-key": self.api_key,
                        "Content-Type": "application/json",
                    },
                    json={
                        "input": text[:1000],
                        "source_language_code": "en-IN",
                        "target_language_code": lang_code,
                        "model": SARVAM_TRANSLATE_MODEL,
                        "mode": "colloquial",
                    },
                )
                resp.raise_for_status()
                translated = resp.json().get("translated_text", "").strip()
                if translated:
                    return translated
        except Exception:
            pass

        return text
