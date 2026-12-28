"""Security & architecture tests for Sarvam-105B prompt isolation."""

from __future__ import annotations

import inspect

from app.engine import DELIVERY_HOSTEL_GRAPH, PARENT_UPI_FSM
from app.sarvam_client import build_intent_parser_messages


FORBIDDEN_SECRET_TOKENS = [
    # Level 1 hidden destination, nodes, and coordinates
    DELIVERY_HOSTEL_GRAPH["target_node"],
    "hostel_gate",
    "hostel_lane",
    "Boys Hostel Gate",
    "medical_store_1",
    "medical_store_2",
    "Gupta Medical Store",
    "Apollo Medical Store",
    "kirana_lane",
    "park_deadend",
    "highway_exit",
    '"x":',
    '"y":',
    "(4, 1)",
    # Level 3 hidden target state & internal state IDs
    PARENT_UPI_FSM["target_state"],
    "pin_success",
    "wrong_request_flow",
    "pay_green_button",
    "request_green_button",
]


class TestPromptIsolation:
    """Verify sarvam-105b never receives hidden destination IDs or coordinates."""

    def test_build_intent_parser_messages_signature_has_no_target_args(self) -> None:
        sig = inspect.signature(build_intent_parser_messages)
        assert list(sig.parameters.keys()) == ["instruction", "scenario_kind"]

    def test_navigation_prompt_never_contains_hidden_destination_or_coords(self) -> None:
        messages = build_intent_parser_messages(
            instruction="Bhaiya, seedha jao aur medical store ke paas se left le lena",
            scenario_kind="navigation",
        )
        assert len(messages) == 2
        assert messages[0]["role"] == "system"
        assert messages[1]["role"] == "user"

        system_prompt = messages[0]["content"]
        for forbidden in FORBIDDEN_SECRET_TOKENS:
            assert forbidden not in system_prompt, f"Leaked forbidden token '{forbidden}' in system prompt!"

    def test_smartphone_ui_prompt_never_contains_hidden_target_state(self) -> None:
        messages = build_intent_parser_messages(
            instruction="Mummy, payments kholo aur green button dabao",
            scenario_kind="smartphone_ui",
        )
        assert len(messages) == 2
        system_prompt = messages[0]["content"]
        for forbidden in FORBIDDEN_SECRET_TOKENS:
            assert forbidden not in system_prompt, f"Leaked forbidden token '{forbidden}' in system prompt!"
