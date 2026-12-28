"""Deterministic Simulation Engine and Parallel Reality Engine for BolKeDikha."""

from __future__ import annotations

import re
from typing import Any, Literal

from app.models import (
    ListenerOutcome,
    ParsedActionStep,
    ParsedIntent,
    PersonaInfo,
    ScenarioDetail,
    ScenarioSummary,
)

# ---------------------------------------------------------------------------
# Scenario Definitions (Levels 1 & 3 playable; Levels 2, 4, 5, 6 roadmap)
# ---------------------------------------------------------------------------

DELIVERY_HOSTEL_GRAPH: dict[str, Any] = {
    "start_node": "start_gate",
    "target_node": "hostel_gate",
    "nodes": [
        {
            "id": "start_gate",
            "label": "Main Road Entry",
            "type": "start",
            "landmark_kind": "gate",
            "x": 0,
            "y": 2,
        },
        {
            "id": "chai_chowk",
            "label": "Raju Chai Tapri",
            "type": "landmark",
            "landmark_kind": "chai",
            "x": 1,
            "y": 2,
        },
        {
            "id": "medical_store_1",
            "label": "Gupta Medical Store (1st)",
            "type": "landmark",
            "landmark_kind": "medical_store",
            "ordinal": 1,
            "x": 2,
            "y": 2,
        },
        {
            "id": "kirana_lane",
            "label": "Sharma Kirana Gali",
            "type": "landmark",
            "landmark_kind": "kirana",
            "x": 2,
            "y": 1,
        },
        {
            "id": "bakery_corner",
            "label": "Patel Bakery",
            "type": "landmark",
            "landmark_kind": "kirana",
            "x": 2,
            "y": 3,
        },
        {
            "id": "medical_store_2",
            "label": "Apollo Medical Store (2nd)",
            "type": "landmark",
            "landmark_kind": "medical_store",
            "ordinal": 2,
            "x": 3,
            "y": 2,
        },
        {
            "id": "hostel_lane",
            "label": "Hostel Gali Turn",
            "type": "intersection",
            "landmark_kind": "intersection",
            "x": 4,
            "y": 2,
        },
        {
            "id": "hostel_gate",
            "label": "Boys Hostel Gate",
            "type": "destination",
            "landmark_kind": "hostel",
            "x": 4,
            "y": 1,
        },
        {
            "id": "park_deadend",
            "label": "Old Park Dead-End",
            "type": "intersection",
            "landmark_kind": "intersection",
            "x": 4,
            "y": 3,
        },
        {
            "id": "highway_exit",
            "label": "Ring Road Exit",
            "type": "intersection",
            "landmark_kind": "intersection",
            "x": 5,
            "y": 2,
        },
    ],
    "edges": [
        {"from": "start_gate", "to": "chai_chowk", "direction": "straight"},
        {"from": "chai_chowk", "to": "medical_store_1", "direction": "straight"},
        {"from": "medical_store_1", "to": "kirana_lane", "direction": "left"},
        {"from": "medical_store_1", "to": "bakery_corner", "direction": "right"},
        {"from": "medical_store_1", "to": "medical_store_2", "direction": "straight"},
        {"from": "medical_store_2", "to": "hostel_lane", "direction": "straight"},
        {"from": "hostel_lane", "to": "hostel_gate", "direction": "left"},
        {"from": "hostel_lane", "to": "park_deadend", "direction": "right"},
        {"from": "hostel_lane", "to": "highway_exit", "direction": "straight"},
    ],
}

PARENT_UPI_FSM: dict[str, Any] = {
    "initial_state": "home",
    "target_state": "pin_success",
    "states": {
        "home": {
            "label": "Phone Home Screen",
            "elements": ["payments_icon", "settings_icon", "camera_icon"],
        },
        "payments_hub": {
            "label": "UPI Payments Hub",
            "elements": ["pay_green_button", "request_green_button", "check_balance"],
            "ambiguous_pair": ["pay_green_button", "request_green_button"],
        },
        "amount_entry": {
            "label": "Enter Amount",
            "elements": ["amount_input", "proceed_button"],
        },
        "pin_entry": {
            "label": "Enter 4-Digit UPI PIN",
            "elements": ["pin_input", "submit_pin"],
        },
        "pin_success": {
            "label": "Payment Successful",
            "elements": ["done_badge"],
        },
        "wrong_request_flow": {
            "label": "Request Money Screen (Wrong Flow)",
            "elements": ["request_input"],
        },
    },
}

SCENARIOS: dict[str, ScenarioDetail] = {
    "delivery_hostel": ScenarioDetail(
        id="delivery_hostel",
        level=1,
        title="Level 1: Hostel Delivery",
        subtitle="Indian Neighbourhood Navigation",
        description=(
            "Guide Raju Bhaiya from the Main Road Entry to Boys Hostel Gate. "
            "Watch out: there are TWO medical stores on this road!"
        ),
        playable=True,
        persona=PersonaInfo(name="Raju Bhaiya", role="Delivery Rider", voice="arvind"),
        languages=["hinglish", "hindi", "english", "tamil", "telugu", "marathi"],
        sample_prompts={
            "ambiguous": "Bhaiya, seedha jao aur medical store ke paas se left le lena",
            "clear": "Bhaiya, seedha jao, pehle medical store ko cross karna, phir doosre medical store ke immediately baad left lena",
        },
        graph=DELIVERY_HOSTEL_GRAPH,
    ),
    "street_directions": ScenarioDetail(
        id="street_directions",
        level=2,
        title="Level 2: Auto-Rickshaw Chowk",
        subtitle="Multi-Landmark Intersection",
        description="Direct an auto driver through a busy sabzi mandi with lookalike temples.",
        playable=False,
        persona=PersonaInfo(name="Santosh Ji", role="Auto Driver", voice="arvind"),
        languages=["hinglish", "hindi", "english"],
        sample_prompts={},
    ),
    "parent_upi_phone": ScenarioDetail(
        id="parent_upi_phone",
        level=3,
        title="Level 3: Parent UPI Help",
        subtitle="Simulated Smartphone UI",
        description=(
            "Walk Mummy/Papa through sending a UPI payment on a smartphone. "
            "Careful: the Payments screen has TWO green buttons ('Pay' and 'Request')!"
        ),
        playable=True,
        persona=PersonaInfo(name="Mummy Ji", role="Parent on Phone", voice="meera"),
        languages=["hinglish", "hindi", "english", "tamil", "telugu", "marathi"],
        sample_prompts={
            "ambiguous": "Mummy, payments kholo aur green button dabao, phir amount aur PIN daalo",
            "clear": "Mummy, payments kholo, phir 'Pay' wala green button dabao, amount daalo aur PIN enter karo",
        },
        ui_fsm=PARENT_UPI_FSM,
    ),
    "doctor_symptoms": ScenarioDetail(
        id="doctor_symptoms",
        level=4,
        title="Level 4: Clinic Triage",
        subtitle="Symptom & Timeline Clarity",
        description="Explain dosage timing and symptom onset clearly to a busy clinic nurse.",
        playable=False,
        persona=PersonaInfo(name="Sister Kavita", role="Clinic Nurse", voice="meera"),
        languages=["hinglish", "hindi", "english"],
        sample_prompts={},
    ),
    "tech_support": ScenarioDetail(
        id="tech_support",
        level=5,
        title="Level 5: Wi-Fi Router Reset",
        subtitle="Hardware Troubleshooting",
        description="Guide a relative to press the tiny Reset pinhole instead of the WPS button.",
        playable=False,
        persona=PersonaInfo(name="Chacha Ji", role="Home User", voice="arvind"),
        languages=["hinglish", "hindi", "english"],
        sample_prompts={},
    ),
    "office_standup": ScenarioDetail(
        id="office_standup",
        level=6,
        title="Level 6: Blocker Handoff",
        subtitle="Engineering Team Sync",
        description="Communicate an exact API dependency and owner without vague pronouns.",
        playable=False,
        persona=PersonaInfo(name="Ananya", role="Tech Lead", voice="meera"),
        languages=["english", "hinglish"],
        sample_prompts={},
    ),
}


def list_scenarios() -> list[ScenarioSummary]:
    """Return all scenarios ordered by level."""
    ordered = sorted(SCENARIOS.values(), key=lambda s: s.level)
    return [ScenarioSummary(**s.model_dump(exclude={"graph", "ui_fsm"})) for s in ordered]


def get_scenario(scenario_id: str) -> ScenarioDetail | None:
    """Return full scenario detail by ID, or None if not found."""
    return SCENARIOS.get(scenario_id)


def get_scenario_kind(scenario_id: str) -> Literal["navigation", "smartphone_ui"]:
    """Map scenario_id to generic parser domain kind (never leaks target answers)."""
    if scenario_id == "parent_upi_phone":
        return "smartphone_ui"
    return "navigation"


# ---------------------------------------------------------------------------
# Deterministic Execution & Parallel Reality Engine
# ---------------------------------------------------------------------------


def _simulate_delivery_hostel(intent: ParsedIntent) -> tuple[bool, list[str], list[ListenerOutcome]]:
    """Execute ParsedIntent deterministically on the Level 1 neighbourhood graph."""
    steps = intent.steps
    ambiguous_phrases: list[str] = list(intent.ambiguities_detected)

    turn_steps = [s for s in steps if s.action in ("turn_left", "turn_right")]
    cross_steps = [s for s in steps if s.action == "cross_landmark"]

    # Check if medical_store is referenced without an ordinal
    unspecified_medical_turn: ParsedActionStep | None = None
    for s in turn_steps:
        if s.landmark_ref == "medical_store" and s.ordinal is None:
            # Check if an earlier cross_landmark already disambiguated crossing 1st medical store
            crossed_first = any(
                c.landmark_ref == "medical_store" and c.ordinal in (1, None)
                for c in cross_steps
            )
            if not (crossed_first and s.spatial_relation in ("after", "immediately_after") and len(cross_steps) >= 1 and any(c.ordinal == 1 for c in cross_steps)):
                unspecified_medical_turn = s
                if s.raw_phrase and s.raw_phrase not in ambiguous_phrases:
                    ambiguous_phrases.append(s.raw_phrase)

    # Case 1: Ambiguous medical store reference -> spawn 3 diverging Parallel Reality listeners
    if unspecified_medical_turn is not None:
        is_right = unspecified_medical_turn.action == "turn_right"
        if is_right:
            listeners = [
                ListenerOutcome(
                    id="listener_a",
                    name="Listener A",
                    persona_label="Literal Rider (1st Medical Store)",
                    path_nodes=["start_gate", "chai_chowk", "medical_store_1", "bakery_corner"],
                    final_node="bakery_corner",
                    outcome="wrong_destination",
                    ambiguous_phrases=ambiguous_phrases,
                    voice_line="Bhaiya, pehle medical store se right liya par yahan toh Patel Bakery hai!",
                ),
                ListenerOutcome(
                    id="listener_b",
                    name="Listener B",
                    persona_label="2nd-Store Assumer",
                    path_nodes=["start_gate", "chai_chowk", "medical_store_1", "medical_store_2", "hostel_lane", "park_deadend"],
                    final_node="park_deadend",
                    outcome="wrong_destination",
                    ambiguous_phrases=ambiguous_phrases,
                    voice_line="Doosre medical store ke baad right liya toh Old Park dead-end aa gaya!",
                ),
                ListenerOutcome(
                    id="listener_c",
                    name="Listener C",
                    persona_label="Cautious Rider",
                    path_nodes=["start_gate", "chai_chowk", "medical_store_1"],
                    final_node="medical_store_1",
                    outcome="needs_clarification",
                    ambiguous_phrases=ambiguous_phrases,
                    voice_line="Sir, yahan do medical store hain—pehle wale se mudna hai ya doosre wale se?",
                ),
            ]
        else:
            listeners = [
                ListenerOutcome(
                    id="listener_a",
                    name="Listener A",
                    persona_label="Literal Rider (1st Medical Store)",
                    path_nodes=["start_gate", "chai_chowk", "medical_store_1", "kirana_lane"],
                    final_node="kirana_lane",
                    outcome="wrong_destination",
                    ambiguous_phrases=ambiguous_phrases,
                    voice_line="Bhaiya, pehle medical store ke paas se left liya, par yahan toh Sharma Kirana hai!",
                ),
                ListenerOutcome(
                    id="listener_b",
                    name="Listener B",
                    persona_label="2nd-Store Assumer",
                    path_nodes=["start_gate", "chai_chowk", "medical_store_1", "medical_store_2", "hostel_lane", "hostel_gate"],
                    final_node="hostel_gate",
                    outcome="success",
                    ambiguous_phrases=ambiguous_phrases,
                    voice_line="Maine doosre medical store ke baad left liya aur hostel mil gaya, par pehle wale pe ruk sakta tha!",
                ),
                ListenerOutcome(
                    id="listener_c",
                    name="Listener C",
                    persona_label="Cautious Rider",
                    path_nodes=["start_gate", "chai_chowk", "medical_store_1"],
                    final_node="medical_store_1",
                    outcome="needs_clarification",
                    ambiguous_phrases=ambiguous_phrases,
                    voice_line="Bhaiya, yahan do-do medical store hain! Pehle wale se left lena hai ya doosre wale ke baad?",
                ),
            ]
        return True, ambiguous_phrases, listeners

    # Case 2: No turn at all -> rider drives straight past or stalls
    if not turn_steps:
        has_straight = any(s.action == "move_straight" for s in steps)
        if has_straight:
            phrase = steps[0].raw_phrase or intent.raw_text
            if phrase and phrase not in ambiguous_phrases:
                ambiguous_phrases.append(phrase)
            listeners = [
                ListenerOutcome(
                    id="listener_a",
                    name="Listener A",
                    persona_label="Literal Rider",
                    path_nodes=["start_gate", "chai_chowk", "medical_store_1", "medical_store_2", "hostel_lane", "highway_exit"],
                    final_node="highway_exit",
                    outcome="wrong_destination",
                    ambiguous_phrases=ambiguous_phrases,
                    voice_line="Bhaiya main seedha chalta gaya aur Ring Road exit pe pahunch gaya! Turn kahan lena tha?",
                ),
                ListenerOutcome(
                    id="listener_b",
                    name="Listener B",
                    persona_label="Chai-Stop Rider",
                    path_nodes=["start_gate", "chai_chowk"],
                    final_node="chai_chowk",
                    outcome="needs_clarification",
                    ambiguous_phrases=ambiguous_phrases,
                    voice_line="Chai tapri pe ruka hoon, aage left ya right kuch toh batao!",
                ),
                ListenerOutcome(
                    id="listener_c",
                    name="Listener C",
                    persona_label="Cautious Rider",
                    path_nodes=["start_gate"],
                    final_node="start_gate",
                    outcome="needs_clarification",
                    ambiguous_phrases=ambiguous_phrases,
                    voice_line="Sir sirf seedha jaane se hostel nahi milega, kaunsa turn lena hai?",
                ),
            ]
            return True, ambiguous_phrases, listeners

        listeners = [
            ListenerOutcome(
                id=f"listener_{c}",
                name=f"Listener {c.upper()}",
                persona_label="Rider",
                path_nodes=["start_gate"],
                final_node="start_gate",
                outcome="needs_clarification",
                ambiguous_phrases=[intent.raw_text] if intent.raw_text else [],
                voice_line="Bhaiya samajh nahi aaya—seedha jaake kis medical store ke baad left ya right lena hai?",
            )
            for c in ("a", "b", "c")
        ]
        return True, ([intent.raw_text] if intent.raw_text else []), listeners

    # Case 3: Turn exists with explicit ordinal or non-medical landmark
    final_turn = turn_steps[-1]
    if final_turn.landmark_ref == "medical_store" and final_turn.ordinal == 2:
        if final_turn.action == "turn_left":
            path = ["start_gate", "chai_chowk", "medical_store_1", "medical_store_2", "hostel_lane", "hostel_gate"]
            listeners = [
                ListenerOutcome(
                    id="listener_a",
                    name="Listener A",
                    persona_label="Literal Rider",
                    path_nodes=path,
                    final_node="hostel_gate",
                    outcome="success",
                    ambiguous_phrases=[],
                    voice_line="Ekdam clear tha bhaiya! Pehle medical store ko cross karke doosre ke baad left liya, hostel gate pe aa gaya.",
                ),
                ListenerOutcome(
                    id="listener_b",
                    name="Listener B",
                    persona_label="Fast Rider",
                    path_nodes=path,
                    final_node="hostel_gate",
                    outcome="success",
                    ambiguous_phrases=[],
                    voice_line="Bilkul sahi direction! Apollo Medical Store ke baad left lete hi hostel mil gaya.",
                ),
                ListenerOutcome(
                    id="listener_c",
                    name="Listener C",
                    persona_label="Cautious Rider",
                    path_nodes=path,
                    final_node="hostel_gate",
                    outcome="success",
                    ambiguous_phrases=[],
                    voice_line="Koi confusion nahi hua, seedha Boys Hostel Gate pahunch gaya hoon!",
                ),
            ]
            return False, [], listeners
        else:
            path = ["start_gate", "chai_chowk", "medical_store_1", "medical_store_2", "hostel_lane", "park_deadend"]
            listeners = [
                ListenerOutcome(
                    id=f"listener_{c}",
                    name=f"Listener {c.upper()}",
                    persona_label="Rider",
                    path_nodes=path,
                    final_node="park_deadend",
                    outcome="wrong_destination",
                    ambiguous_phrases=[],
                    voice_line="Doosre medical store ke baad right liya, par yahan Old Park dead-end hai, hostel nahi!",
                )
                for c in ("a", "b", "c")
            ]
            return False, [], listeners

    if final_turn.landmark_ref == "medical_store" and final_turn.ordinal == 1:
        dest = "kirana_lane" if final_turn.action == "turn_left" else "bakery_corner"
        path = ["start_gate", "chai_chowk", "medical_store_1", dest]
        listeners = [
            ListenerOutcome(
                id=f"listener_{c}",
                name=f"Listener {c.upper()}",
                persona_label="Rider",
                path_nodes=path,
                final_node=dest,
                outcome="wrong_destination",
                ambiguous_phrases=[],
                voice_line="Pehle medical store se turn liya par yahan hostel nahi hai, aage doosra medical store bhi tha!",
            )
            for c in ("a", "b", "c")
        ]
        return False, [], listeners

    # Turn without specifying any medical store at all (e.g. "seedha jao aur left le lena")
    phrase = final_turn.raw_phrase or intent.raw_text
    if phrase and phrase not in ambiguous_phrases:
        ambiguous_phrases.append(phrase)
    listeners = [
        ListenerOutcome(
            id="listener_a",
            name="Listener A",
            persona_label="Early-Turn Rider",
            path_nodes=["start_gate", "chai_chowk", "medical_store_1", "kirana_lane"],
            final_node="kirana_lane",
            outcome="wrong_destination",
            ambiguous_phrases=ambiguous_phrases,
            voice_line="Pehle gali se hi left le liya, par kirana store aa gaya!",
        ),
        ListenerOutcome(
            id="listener_b",
            name="Listener B",
            persona_label="Late-Turn Rider",
            path_nodes=["start_gate", "chai_chowk", "medical_store_1", "medical_store_2", "hostel_lane", "hostel_gate"],
            final_node="hostel_gate",
            outcome="success",
            ambiguous_phrases=ambiguous_phrases,
            voice_line="Aage jaake left liya toh hostel mil gaya, par kis landmark se mudna tha?",
        ),
        ListenerOutcome(
            id="listener_c",
            name="Listener C",
            persona_label="Cautious Rider",
            path_nodes=["start_gate", "chai_chowk"],
            final_node="chai_chowk",
            outcome="needs_clarification",
            ambiguous_phrases=ambiguous_phrases,
            voice_line="Bhaiya kis dukaan ya medical store ke baad left lena hai?",
        ),
    ]
    return True, ambiguous_phrases, listeners


def _simulate_parent_upi(intent: ParsedIntent) -> tuple[bool, list[str], list[ListenerOutcome]]:
    """Execute ParsedIntent deterministically on the Level 3 smartphone UPI FSM."""
    steps = intent.steps
    ambiguous_phrases: list[str] = list(intent.ambiguities_detected)

    opened_payments = any(s.ui_element_ref == "payments" for s in steps)
    # Normalize LLM outputs where 'green_button' was emitted even though raw_phrase named Pay/Request
    tapped_pay = any(
        s.ui_element_ref == "pay_button"
        or (
            s.ui_element_ref == "green_button"
            and bool(re.search(r"\b(pay|send|bhej|transfer)\b", s.raw_phrase.lower()))
            and not bool(re.search(r"\b(request|maang|receive)\b", s.raw_phrase.lower()))
        )
        for s in steps
    )
    tapped_request = any(
        s.ui_element_ref == "request_button"
        or (
            s.ui_element_ref == "green_button"
            and bool(re.search(r"\b(request|maang|receive)\b", s.raw_phrase.lower()))
        )
        for s in steps
    )
    tapped_green_ambiguous = any(s.ui_element_ref == "green_button" for s in steps) and not tapped_pay and not tapped_request
    entered_amount = any(s.ui_element_ref == "amount_input" for s in steps)
    entered_pin = any(s.ui_element_ref == "pin_input" for s in steps)

    # Ambiguous green button -> 3 diverging Parallel Reality listeners
    if tapped_green_ambiguous and not tapped_pay and not tapped_request:
        for s in steps:
            if s.ui_element_ref == "green_button" and s.raw_phrase and s.raw_phrase not in ambiguous_phrases:
                ambiguous_phrases.append(s.raw_phrase)

        prefix = ["home", "payments_hub"] if opened_payments else ["home"]
        if not opened_payments:
            listeners = [
                ListenerOutcome(
                    id=f"listener_{c}",
                    name=f"Listener {c.upper()}",
                    persona_label="Parent",
                    path_nodes=["home"],
                    final_node="home",
                    outcome="needs_clarification",
                    ambiguous_phrases=ambiguous_phrases,
                    voice_line="Beta home screen pe hoon, pehle Payments kholna hai kya? Aur kaunsa green button?",
                )
                for c in ("a", "b", "c")
            ]
            return True, ambiguous_phrases, listeners

        listeners = [
            ListenerOutcome(
                id="listener_a",
                name="Listener A",
                persona_label="Clicks 1st Green Button (Pay)",
                path_nodes=["home", "payments_hub", "amount_entry", "pin_entry", "pin_success"]
                if (entered_amount and entered_pin)
                else ["home", "payments_hub", "amount_entry"],
                final_node="pin_success" if (entered_amount and entered_pin) else "amount_entry",
                outcome="success" if (entered_amount and entered_pin) else "needs_clarification",
                ambiguous_phrases=ambiguous_phrases,
                voice_line=(
                    "Maine pehla hara button 'Pay' dabaya aur payment ho gaya, par doosra bhi hara hi tha!"
                    if (entered_amount and entered_pin)
                    else "Maine 'Pay' dabaya, ab amount aur PIN ka kya karna hai?"
                ),
            ),
            ListenerOutcome(
                id="listener_b",
                name="Listener B",
                persona_label="Clicks 2nd Green Button (Request)",
                path_nodes=["home", "payments_hub", "wrong_request_flow"],
                final_node="wrong_request_flow",
                outcome="wrong_destination",
                ambiguous_phrases=ambiguous_phrases,
                voice_line="Maine doosra hara button 'Request' daba diya—ab paise maangne wala screen khul gaya!",
            ),
            ListenerOutcome(
                id="listener_c",
                name="Listener C",
                persona_label="Cautious Parent",
                path_nodes=["home", "payments_hub"],
                final_node="payments_hub",
                outcome="needs_clarification",
                ambiguous_phrases=ambiguous_phrases,
                voice_line="Yahan do-do hare button hain—ek pe 'Pay' likha hai aur ek pe 'Request'! Kaunsa dabana hai?",
            ),
        ]
        return True, ambiguous_phrases, listeners

    # Explicit Request button -> wrong flow
    if tapped_request and not tapped_pay:
        path = ["home", "payments_hub", "wrong_request_flow"] if opened_payments else ["home"]
        final = "wrong_request_flow" if opened_payments else "home"
        listeners = [
            ListenerOutcome(
                id=f"listener_{c}",
                name=f"Listener {c.upper()}",
                persona_label="Parent",
                path_nodes=path,
                final_node=final,
                outcome="wrong_destination",
                ambiguous_phrases=[],
                voice_line="Beta maine 'Request' button dabaya, par isse toh paise maangte hain, bhejte nahi!",
            )
            for c in ("a", "b", "c")
        ]
        return False, [], listeners

    # Explicit Pay button -> check completeness (payments -> pay -> amount -> pin)
    if opened_payments and tapped_pay and entered_amount and entered_pin:
        path = ["home", "payments_hub", "amount_entry", "pin_entry", "pin_success"]
        listeners = [
            ListenerOutcome(
                id="listener_a",
                name="Listener A",
                persona_label="Careful Parent",
                path_nodes=path,
                final_node="pin_success",
                outcome="success",
                ambiguous_phrases=[],
                voice_line="Bahut badhiya beta! Payments kholke 'Pay' dabaya, amount aur PIN daala—payment ho gaya!",
            ),
            ListenerOutcome(
                id="listener_b",
                name="Listener B",
                persona_label="Quick Parent",
                path_nodes=path,
                final_node="pin_success",
                outcome="success",
                ambiguous_phrases=[],
                voice_line="Bilkul clear tha! 'Pay' button pe click karke turant UPI payment complete kar diya.",
            ),
            ListenerOutcome(
                id="listener_c",
                name="Listener C",
                persona_label="First-Time Parent",
                path_nodes=path,
                final_node="pin_success",
                outcome="success",
                ambiguous_phrases=[],
                voice_line="Koi confusion nahi hua—ek baar mein sahi button aur PIN daal diya!",
            ),
        ]
        return False, [], listeners

    # Incomplete steps
    path = ["home"]
    if opened_payments:
        path.append("payments_hub")
        if tapped_pay:
            path.append("amount_entry")
            if entered_amount:
                path.append("pin_entry")
    final_node = path[-1]
    listeners = [
        ListenerOutcome(
            id=f"listener_{c}",
            name=f"Listener {c.upper()}",
            persona_label="Parent",
            path_nodes=path,
            final_node=final_node,
            outcome="needs_clarification",
            ambiguous_phrases=ambiguous_phrases,
            voice_line="Beta step adhoora lag raha hai—Payments, 'Pay' button, amount aur PIN sab sequence mein batao.",
        )
        for c in ("a", "b", "c")
    ]
    return bool(ambiguous_phrases), ambiguous_phrases, listeners


def run_simulation(
    scenario_id: str,
    intent: ParsedIntent,
) -> tuple[bool, list[str], list[ListenerOutcome]]:
    """Run deterministic Parallel Reality simulation for the given scenario and parsed intent."""
    if scenario_id == "delivery_hostel":
        return _simulate_delivery_hostel(intent)
    if scenario_id == "parent_upi_phone":
        return _simulate_parent_upi(intent)
    raise ValueError(f"Scenario '{scenario_id}' is not playable.")
