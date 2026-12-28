"""Deterministic 100-point Communication Scoring engine for BolKeDikha."""

from __future__ import annotations

from typing import Optional

from app.models import ListenerOutcome, ParsedIntent, ScoreBreakdown


def compute_score(
    scenario_id: str,
    intent: ParsedIntent,
    is_ambiguous: bool,
    ambiguous_phrases: list[str],
    listeners: list[ListenerOutcome],
    previous_total: Optional[int] = None,
) -> ScoreBreakdown:
    """Compute a deterministic 0-100 score across 5 communication dimensions.

    Dimensions:
    - task_completion (35)
    - clarity (25)
    - completeness (20)
    - sequencing (10)
    - efficiency (10)
    """
    total_listeners = max(len(listeners), 1)
    success_count = sum(1 for l in listeners if l.outcome == "success")
    task_completion = round(35 * (success_count / total_listeners))

    if not is_ambiguous and not ambiguous_phrases:
        clarity = 25
    else:
        penalty = 15 + min(10, 5 * max(len(ambiguous_phrases) - 1, 0))
        clarity = max(5, 25 - penalty)

    steps = intent.steps
    if scenario_id == "delivery_hostel":
        has_turn = any(s.action in ("turn_left", "turn_right") for s in steps)
        has_landmark = any(s.landmark_ref is not None for s in steps)
        has_ordinal = any(s.ordinal is not None for s in steps)
        has_spatial = any(s.spatial_relation is not None for s in steps)
        completeness = (
            (7 if has_turn else 0)
            + (5 if has_landmark else 0)
            + (5 if has_ordinal else 0)
            + (3 if has_spatial else 0)
        )

        # Sequencing: move_straight or cross_landmark should appear before final turn
        turn_indices = [i for i, s in enumerate(steps) if s.action in ("turn_left", "turn_right")]
        prep_indices = [i for i, s in enumerate(steps) if s.action in ("move_straight", "cross_landmark")]
        if turn_indices and prep_indices and min(prep_indices) < max(turn_indices):
            sequencing = 10
        elif turn_indices:
            sequencing = 7
        else:
            sequencing = 3
    else:
        # parent_upi_phone
        refs = [s.ui_element_ref for s in steps]
        has_payments = "payments" in refs
        has_explicit_pay = "pay_button" in refs
        has_any_button = has_explicit_pay or "request_button" in refs or "green_button" in refs
        has_amount = "amount_input" in refs
        has_pin = "pin_input" in refs

        completeness = (
            (5 if has_payments else 0)
            + (5 if has_explicit_pay else (2 if has_any_button else 0))
            + (5 if has_amount else 0)
            + (5 if has_pin else 0)
        )

        order_map = {
            "payments": 0,
            "pay_button": 1,
            "request_button": 1,
            "green_button": 1,
            "amount_input": 2,
            "pin_input": 3,
        }
        observed_orders = [order_map[r] for r in refs if r in order_map]
        if observed_orders and observed_orders == sorted(observed_orders) and len(observed_orders) >= 2:
            sequencing = 10
        elif observed_orders:
            sequencing = 6
        else:
            sequencing = 3

    word_count = len(intent.raw_text.split())
    if 3 <= word_count <= 35:
        efficiency = 10
    elif word_count < 3:
        efficiency = 4
    else:
        efficiency = max(5, 10 - (word_count - 35) // 10)

    total = max(0, min(100, task_completion + clarity + completeness + sequencing + efficiency))
    delta = (total - previous_total) if previous_total is not None else None

    if total >= 90:
        feedback = (
            "Crystal clear instruction! All 3 listeners converged on the exact target "
            "without any ambiguity."
        )
    elif is_ambiguous and ambiguous_phrases:
        joined = ", ".join(f'"{p}"' for p in ambiguous_phrases[:2])
        if scenario_id == "delivery_hostel":
            feedback = (
                f"Ambiguity detected in {joined}. There are two medical stores on this road—"
                "specify 'pehla' (first) vs 'doosra' (second) and whether to turn before or after."
            )
        else:
            feedback = (
                f"Ambiguity detected in {joined}. Both 'Pay' and 'Request' buttons are green—"
                "name the exact button label ('Pay') and include Amount + PIN in sequence."
            )
    else:
        feedback = (
            "Your instruction avoided ambiguity, but missed key steps or pointed to the wrong turn. "
            "Double-check the sequence and target landmark."
        )

    return ScoreBreakdown(
        total=total,
        task_completion=task_completion,
        clarity=clarity,
        completeness=completeness,
        sequencing=sequencing,
        efficiency=efficiency,
        delta_from_previous=delta,
        feedback=feedback,
    )
