"""FastAPI endpoint and SQLite persistence tests using TestClient."""

from __future__ import annotations

from fastapi.testclient import TestClient


class TestFastAPIEndpoints:
    """Integration tests for all BolKeDikha FastAPI routes."""

    def test_health_and_scenarios(self, client: TestClient) -> None:
        health_resp = client.get("/api/health")
        assert health_resp.status_code == 200
        health_data = health_resp.json()
        assert health_data["status"] == "ok"
        assert health_data["service"] == "bolkedikha-backend"
        assert health_data["mode"] == "offline_fallback"

        scenarios_resp = client.get("/api/scenarios")
        assert scenarios_resp.status_code == 200
        scenarios = scenarios_resp.json()
        assert len(scenarios) == 6
        assert [s["level"] for s in scenarios] == [1, 2, 3, 4, 5, 6]
        playable_ids = {s["id"] for s in scenarios if s["playable"]}
        assert playable_ids == {"delivery_hostel", "parent_upi_phone"}

        detail_l1 = client.get("/api/scenarios/delivery_hostel")
        assert detail_l1.status_code == 200
        assert detail_l1.json()["graph"]["target_node"] == "hostel_gate"

        detail_l3 = client.get("/api/scenarios/parent_upi_phone")
        assert detail_l3.status_code == 200
        assert detail_l3.json()["ui_fsm"]["target_state"] == "pin_success"

        missing = client.get("/api/scenarios/nonexistent")
        assert missing.status_code == 404

    def test_simulate_and_sqlite_persistence_level_1(self, client: TestClient) -> None:
        session_id = "pytest-session-l1"

        # Attempt 1: Ambiguous
        resp1 = client.post(
            "/api/simulate",
            json={
                "scenario_id": "delivery_hostel",
                "instruction": "Bhaiya, seedha jao aur medical store ke paas se left le lena",
                "language": "hinglish",
                "session_id": session_id,
            },
        )
        assert resp1.status_code == 200
        data1 = resp1.json()
        assert data1["is_ambiguous"] is True
        assert len(data1["listeners"]) == 3
        assert data1["score"]["total"] < 70
        assert data1["score"]["delta_from_previous"] is None

        # Attempt 2: Disambiguated
        resp2 = client.post(
            "/api/simulate",
            json={
                "scenario_id": "delivery_hostel",
                "instruction": "pehle medical store ko cross karna, phir doosre medical store ke immediately baad left lena",
                "language": "hinglish",
                "session_id": session_id,
            },
        )
        assert resp2.status_code == 200
        data2 = resp2.json()
        assert data2["is_ambiguous"] is False
        assert data2["score"]["total"] >= 90
        assert data2["score"]["delta_from_previous"] == data2["score"]["total"] - data1["score"]["total"]
        assert data2["score"]["delta_from_previous"] > 0

        # Verify SQLite persistence via GET /api/attempts/{scenario_id}
        attempts_resp = client.get(f"/api/attempts/delivery_hostel?session_id={session_id}")
        assert attempts_resp.status_code == 200
        attempts = attempts_resp.json()
        assert len(attempts) == 2
        # Ordered newest-first
        assert attempts[0]["attempt_id"] == data2["attempt_id"]
        assert attempts[1]["attempt_id"] == data1["attempt_id"]

    def test_simulate_and_sqlite_persistence_level_3(self, client: TestClient) -> None:
        session_id = "pytest-session-l3"

        resp1 = client.post(
            "/api/simulate",
            json={
                "scenario_id": "parent_upi_phone",
                "instruction": "Mummy, payments kholo aur green button dabao, phir amount aur PIN daalo",
                "language": "hinglish",
                "session_id": session_id,
            },
        )
        assert resp1.status_code == 200
        d1 = resp1.json()
        assert d1["is_ambiguous"] is True
        assert d1["score"]["delta_from_previous"] is None

        resp2 = client.post(
            "/api/simulate",
            json={
                "scenario_id": "parent_upi_phone",
                "instruction": "Mummy, payments kholo, phir 'Pay' wala green button dabao, amount daalo aur PIN enter karo",
                "language": "hinglish",
                "session_id": session_id,
            },
        )
        assert resp2.status_code == 200
        d2 = resp2.json()
        assert d2["is_ambiguous"] is False
        assert d2["score"]["total"] >= 90
        assert d2["score"]["delta_from_previous"] > 0

    def test_simulate_error_cases_and_tts(self, client: TestClient) -> None:
        # Unplayable roadmap level -> 400
        roadmap_resp = client.post(
            "/api/simulate",
            json={"scenario_id": "street_directions", "instruction": "seedha jao"},
        )
        assert roadmap_resp.status_code == 400

        # Unknown scenario -> 404
        unknown_resp = client.post(
            "/api/simulate",
            json={"scenario_id": "unknown_level", "instruction": "seedha jao"},
        )
        assert unknown_resp.status_code == 404

        # Empty instruction -> 400
        empty_resp = client.post(
            "/api/simulate",
            json={"scenario_id": "delivery_hostel", "instruction": "   "},
        )
        assert empty_resp.status_code == 400

        # Unknown scenario on attempts -> 404
        assert client.get("/api/attempts/unknown_level").status_code == 404

        # TTS endpoint offline mock
        tts_resp = client.post(
            "/api/tts",
            json={"text": "Bhaiya yahan do medical store hain!", "language": "hi-IN", "speaker": "arvind"},
        )
        assert tts_resp.status_code == 200
        tts_data = tts_resp.json()
        assert tts_data["format"] == "wav"
        assert tts_data["mock"] is True
        assert len(tts_data["audio_base64"]) > 20
