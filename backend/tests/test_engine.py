"""Deterministic simulation engine tests for Level 1 and Level 3."""

from __future__ import annotations

from app.engine import run_simulation
from app.sarvam_client import parse_instruction_offline
from app.scoring import compute_score


class TestLevel1DeliveryHostel:
    """Tests for Level 1 (delivery_hostel) Parallel Reality Engine."""

    def test_ambiguous_hinglish_diverges_and_scores_below_70(self) -> None:
        instruction = "Bhaiya, seedha jao aur medical store ke paas se left le lena"
        intent = parse_instruction_offline(instruction, "navigation", "hinglish")
        is_ambiguous, ambiguous_phrases, listeners = run_simulation("delivery_hostel", intent)
        score = compute_score("delivery_hostel", intent, is_ambiguous, ambiguous_phrases, listeners)

        assert is_ambiguous is True
        assert len(ambiguous_phrases) >= 1
        assert any("medical store" in phrase.lower() for phrase in ambiguous_phrases)
        assert len(listeners) == 3

        outcomes = {listener.id: listener.outcome for listener in listeners}
        final_nodes = {listener.id: listener.final_node for listener in listeners}
        assert outcomes == {
            "listener_a": "wrong_destination",
            "listener_b": "success",
            "listener_c": "needs_clarification",
        }
        assert final_nodes == {
            "listener_a": "kirana_lane",
            "listener_b": "hostel_gate",
            "listener_c": "medical_store_1",
        }
        assert score.total < 70

    def test_disambiguated_hinglish_converges_and_scores_at_least_90(self) -> None:
        instruction = (
            "pehle medical store ko cross karna, phir doosre medical store ke immediately baad left lena"
        )
        intent = parse_instruction_offline(instruction, "navigation", "hinglish")
        is_ambiguous, ambiguous_phrases, listeners = run_simulation("delivery_hostel", intent)
        score = compute_score("delivery_hostel", intent, is_ambiguous, ambiguous_phrases, listeners)

        assert is_ambiguous is False
        assert ambiguous_phrases == []
        assert len(listeners) == 3
        assert all(listener.outcome == "success" for listener in listeners)
        assert all(listener.final_node == "hostel_gate" for listener in listeners)
        assert score.total >= 90

    def test_explicit_wrong_turn_at_second_medical_store(self) -> None:
        instruction = "pehle medical store ko cross karo, phir doosre medical store ke baad right le lena"
        intent = parse_instruction_offline(instruction, "navigation", "hinglish")
        is_ambiguous, ambiguous_phrases, listeners = run_simulation("delivery_hostel", intent)

        assert is_ambiguous is False
        assert ambiguous_phrases == []
        assert len(listeners) == 3
        assert all(listener.outcome == "wrong_destination" for listener in listeners)
        assert all(listener.final_node == "park_deadend" for listener in listeners)

    def test_straight_only_instruction_flags_ambiguity(self) -> None:
        instruction = "Bhaiya bas seedha chalte jao"
        intent = parse_instruction_offline(instruction, "navigation", "hinglish")
        is_ambiguous, ambiguous_phrases, listeners = run_simulation("delivery_hostel", intent)

        assert is_ambiguous is True
        assert len(ambiguous_phrases) >= 1
        assert len(listeners) == 3
        assert listeners[0].final_node == "highway_exit"
        assert listeners[0].outcome == "wrong_destination"


class TestLevel3ParentUpiPhone:
    """Tests for Level 3 (parent_upi_phone) smartphone UPI FSM."""

    def test_ambiguous_green_button_diverges_listeners(self) -> None:
        instruction = "Mummy, payments kholo aur green button dabao, phir amount aur PIN daalo"
        intent = parse_instruction_offline(instruction, "smartphone_ui", "hinglish")
        is_ambiguous, ambiguous_phrases, listeners = run_simulation("parent_upi_phone", intent)
        score = compute_score("parent_upi_phone", intent, is_ambiguous, ambiguous_phrases, listeners)

        assert is_ambiguous is True
        assert len(ambiguous_phrases) >= 1
        assert any("green" in phrase.lower() for phrase in ambiguous_phrases)
        assert len(listeners) == 3

        outcomes = {listener.id: listener.outcome for listener in listeners}
        final_nodes = {listener.id: listener.final_node for listener in listeners}
        assert outcomes == {
            "listener_a": "success",
            "listener_b": "wrong_destination",
            "listener_c": "needs_clarification",
        }
        assert final_nodes == {
            "listener_a": "pin_success",
            "listener_b": "wrong_request_flow",
            "listener_c": "payments_hub",
        }
        assert score.total < 75

    def test_disambiguated_pay_button_converges_and_scores_at_least_90(self) -> None:
        instruction = (
            "Mummy, payments kholo, phir 'Pay' wala green button dabao, amount daalo aur PIN enter karo"
        )
        intent = parse_instruction_offline(instruction, "smartphone_ui", "hinglish")
        is_ambiguous, ambiguous_phrases, listeners = run_simulation("parent_upi_phone", intent)
        score = compute_score("parent_upi_phone", intent, is_ambiguous, ambiguous_phrases, listeners)

        assert is_ambiguous is False
        assert ambiguous_phrases == []
        assert len(listeners) == 3
        assert all(listener.outcome == "success" for listener in listeners)
        assert all(listener.final_node == "pin_success" for listener in listeners)
        assert score.total >= 90

    def test_explicit_request_button_goes_to_wrong_flow(self) -> None:
        instruction = "Mummy, payments kholo aur Request button dabao"
        intent = parse_instruction_offline(instruction, "smartphone_ui", "hinglish")
        is_ambiguous, ambiguous_phrases, listeners = run_simulation("parent_upi_phone", intent)

        assert is_ambiguous is False
        assert ambiguous_phrases == []
        assert all(listener.outcome == "wrong_destination" for listener in listeners)
        assert all(listener.final_node == "wrong_request_flow" for listener in listeners)
