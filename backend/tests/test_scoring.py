"""Tests for 100-point scoring math bounds and delta_from_previous."""

from __future__ import annotations

from app.engine import run_simulation
from app.models import ListenerOutcome, ParsedActionStep, ParsedIntent
from app.sarvam_client import parse_instruction_offline
from app.scoring import compute_score


def _assert_score_bounds(score) -> None:
    assert 0 <= score.total <= 100
    assert 0 <= score.task_completion <= 35
    assert 0 <= score.clarity <= 25
    assert 0 <= score.completeness <= 20
    assert 0 <= score.sequencing <= 10
    assert 0 <= score.efficiency <= 10
    assert score.total == (
        score.task_completion
        + score.clarity
        + score.completeness
        + score.sequencing
        + score.efficiency
    )


class TestScoringBoundsAndDelta:
    """Verify deterministic scoring bounds (0-100) and delta calculations."""

    def test_bounds_for_minimal_and_verbose_inputs(self) -> None:
        # Very short (1 word) -> low efficiency, no turn
        short_intent = ParsedIntent(
            steps=[ParsedActionStep(action="unknown", raw_phrase="hello")],
            ambiguities_detected=["hello"],
            raw_text="hello",
        )
        short_listeners = [
            ListenerOutcome(
                id=f"listener_{c}",
                name=f"Listener {c.upper()}",
                persona_label="Rider",
                path_nodes=["start_gate"],
                final_node="start_gate",
                outcome="needs_clarification",
                ambiguous_phrases=["hello"],
                voice_line="Samajh nahi aaya",
            )
            for c in ("a", "b", "c")
        ]
        short_score = compute_score(
            "delivery_hostel", short_intent, True, ["hello", "extra", "third"], short_listeners
        )
        _assert_score_bounds(short_score)
        assert short_score.efficiency == 4

        # Very long (120 words) -> efficiency clamped at >= 5
        long_text = " ".join(["seedha"] * 120)
        long_intent = ParsedIntent(
            steps=[
                ParsedActionStep(
                    action="turn_left",
                    landmark_ref="medical_store",
                    ordinal=2,
                    spatial_relation="immediately_after",
                    raw_phrase=long_text,
                )
            ],
            ambiguities_detected=[],
            raw_text=long_text,
        )
        long_listeners = [
            ListenerOutcome(
                id=f"listener_{c}",
                name=f"Listener {c.upper()}",
                persona_label="Rider",
                path_nodes=["start_gate", "hostel_gate"],
                final_node="hostel_gate",
                outcome="success",
                ambiguous_phrases=[],
                voice_line="Done",
            )
            for c in ("a", "b", "c")
        ]
        long_score = compute_score("delivery_hostel", long_intent, False, [], long_listeners)
        _assert_score_bounds(long_score)
        assert long_score.efficiency == 5

    def test_delta_from_previous_first_improve_regress_and_same(self) -> None:
        ambiguous_text = "Bhaiya, seedha jao aur medical store ke paas se left le lena"
        clear_text = (
            "pehle medical store ko cross karna, phir doosre medical store ke immediately baad left lena"
        )

        amb_intent = parse_instruction_offline(ambiguous_text, "navigation")
        amb_flag, amb_phrases, amb_listeners = run_simulation("delivery_hostel", amb_intent)
        first_score = compute_score(
            "delivery_hostel", amb_intent, amb_flag, amb_phrases, amb_listeners, previous_total=None
        )
        _assert_score_bounds(first_score)
        assert first_score.delta_from_previous is None

        clr_intent = parse_instruction_offline(clear_text, "navigation")
        clr_flag, clr_phrases, clr_listeners = run_simulation("delivery_hostel", clr_intent)
        improved_score = compute_score(
            "delivery_hostel",
            clr_intent,
            clr_flag,
            clr_phrases,
            clr_listeners,
            previous_total=first_score.total,
        )
        _assert_score_bounds(improved_score)
        assert improved_score.delta_from_previous == improved_score.total - first_score.total
        assert improved_score.delta_from_previous > 0

        regressed_score = compute_score(
            "delivery_hostel",
            amb_intent,
            amb_flag,
            amb_phrases,
            amb_listeners,
            previous_total=improved_score.total,
        )
        _assert_score_bounds(regressed_score)
        assert regressed_score.delta_from_previous == regressed_score.total - improved_score.total
        assert regressed_score.delta_from_previous < 0

        same_score = compute_score(
            "delivery_hostel",
            clr_intent,
            clr_flag,
            clr_phrases,
            clr_listeners,
            previous_total=improved_score.total,
        )
        assert same_score.delta_from_previous == 0
