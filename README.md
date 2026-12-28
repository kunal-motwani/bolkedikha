# BolKeDikha — Multilingual Communication Simulator

> *Everyone thinks they communicate clearly until someone follows their instructions exactly.*

**BolKeDikha** is an AI-powered communication simulator built for **Track 04 — Learn a New Skill** at the Sarvam Year-End Hackathon. Users speak naturally in Hinglish, Hindi, English, or regional Indian languages, watch **Parallel Reality** split into multiple listener interpretations when their instructions are ambiguous, and iteratively refine their instructions to raise their 100-point communication score.

---

## Killer Feature: Parallel Reality

When you say *"Bhaiya, seedha jao aur medical store ke paas se left le lena"* on a street with **two** medical stores:
- **Listener A** turns left at the 1st medical store → Wrong destination
- **Listener B** turns left at the 2nd medical store → Reaches hostel
- **Listener C** stops and asks for clarification → Incomplete instruction

BolKeDikha highlights the exact ambiguous phrase, speaks the character's confusion via **Sarvam Bulbul TTS**, and lets you replay after clarifying (*"pehle medical store ko cross karna, phir doosre medical store ke immediately baad left lena"*), watching all three listeners converge on the destination.

---

## Sarvam AI Stack & Architecture

| Component | Technology | Responsibility |
|---|---|---|
| **Speech-to-Text** | `saaras:v4` (`codemix`) | Transcribes spoken Hindi, English, Hinglish & 22 Indian languages |
| **Intent Extraction** | `sarvam-105b` | Parses instructions into structured steps (**never** sees the hidden destination) |
| **Character Voice** | `bulbul:v4-flash` (fallback `bulbul:v3`) | Natural Indian persona voices for rider & parent reactions |
| **Feedback Translation** | `mayura:v1` (`colloquial`) | Translates coaching feedback into regional Indian languages |
| **Simulation Engine** | Deterministic Python FSM & Graph | Executes Parallel Reality branching & 100-point scoring |
| **Frontend** | React + TypeScript + Phaser 3 | 2D isometric Indian neighbourhood + simulated Parent UPI phone |
| **Backend & Storage** | FastAPI + SQLite | API orchestration, attempt history, and score deltas |

**Critical Engineering Rule:** `sarvam-105b` only extracts structured intents (`steps`, `landmark_ref`, `ordinal`, `ui_element_ref`). It never receives the hidden target node or coordinates—ensuring deterministic, non-cheating evaluation.

---

## Playable Scenarios

- **Level 1 (`delivery_hostel`):** Guide a delivery rider through a 2D isometric Indian neighbourhood past two medical stores to the hidden Hostel Gate.
- **Level 3 (`parent_upi_phone`):** Guide your parent through a simulated smartphone UPI interface with two green buttons (`Pay` vs `Request`).
- **Roadmap (Levels 2, 4, 5, 6):** Kitchen recipe sequencing, task delegation, customer support articulation, and warehouse coordination.

---

## Local Setup

### 1. Backend (FastAPI + Sarvam AI)
```bash
cd backend
pip install -r requirements.txt
cp .env.example .env
# Add your SARVAM_API_KEY in backend/.env (never commit .env)
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (React + Vite + Phaser 3)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

### 3. Run Tests
```bash
cd backend
python -m pytest -v
```

---

## Deployment

### Backend on Render (using `render.yaml` / `Procfile`)
1. Connect your GitHub repo to [Render](https://render.com) as a **Blueprint** (auto-detects `render.yaml`) or Web Service (`rootDir: backend`, `startCommand: uvicorn app.main:app --host 0.0.0.0 --port $PORT`).
2. Add `SARVAM_API_KEY` in Render's **Environment Variables** dashboard (never commit it to Git).

### Frontend on Vercel
1. Import the repo in [Vercel](https://vercel.com) with **Root Directory** set to `frontend`.
2. Add environment variable `VITE_API_BASE_URL=https://<your-render-backend>.onrender.com`.
3. Deploy (`vercel.json` handles SPA routing).
