# BolKeDikha Backend

FastAPI + SQLite backend for **BolKeDikha (Sarvam AI Communication Simulator)**.

## Architecture
- `app/sarvam_client.py`: Integrates `saaras:v4` (STT `codemix`), `sarvam-105b` (v2 structured JSON intent extraction), `bulbul:v4-flash` / `bulbul:v3` (TTS), and `mayura:v1` (colloquial translation), with a 100% deterministic offline fallback when `SARVAM_API_KEY` is unset or unreachable.
  - **Critical Engineering Rule**: `sarvam-105b` never receives the hidden destination or target answer. It only parses user instructions into structured intents.
- `app/engine.py`: Deterministic directed-graph simulation for Level 1 (`delivery_hostel`) and finite-state machine simulation for Level 3 (`parent_upi_phone`), with Parallel Reality spawning up to 3 diverging listeners on ambiguous instructions.
- `app/scoring.py`: 100-point scoring (`task_completion` 35, `clarity` 25, `completeness` 20, `sequencing` 10, `efficiency` 10) plus `delta_from_previous`.
- `app/database.py`: SQLite persistence for attempts and instant replay.

## Quickstart

```bash
cd bolkedikha/backend
python -m pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --port 8000
```

## API Endpoints
- `GET /api/health`
- `GET /api/scenarios`
- `GET /api/scenarios/{scenario_id}`
- `POST /api/simulate` (JSON or `multipart/form-data` with `audio`)
- `POST /api/tts`
- `GET /api/attempts/{scenario_id}`
