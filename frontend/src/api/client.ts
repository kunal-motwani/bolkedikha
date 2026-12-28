import {
  AttemptRecord,
  LanguageCode,
  ListenerInterpretation,
  ScenarioSummary,
  SimulationResult,
} from '../types/simulation';

export const ROADMAP_SCENARIOS: ScenarioSummary[] = [
  {
    id: 'delivery_hostel',
    level: 1,
    title: 'Midnight Hostel Delivery',
    subtitle: '2D Isometric Neighbourhood • Zomato/Swiggy Rider',
    playable: true,
    category: 'Spatial Navigation',
    description:
      'Guide a delivery rider through a bustling Indian street with two medical stores to reach the hidden Hostel Gate.',
    hidden_goal_hint: 'Hostel Gate (left turn immediately after Medical Store 2)',
    example_ambiguous: 'Bhaiya, seedha jao aur medical store ke paas se left le lena',
    example_clear:
      'Bhaiya, pehle medical store ko cross karna, phir doosre medical store ke immediately baad left le lena',
  },
  {
    id: 'chai_tapri_order',
    level: 2,
    title: 'Rush-Hour Chai & Snacks',
    subtitle: 'Multi-item customization with modifiers',
    playable: false,
    category: 'Structured Ordering',
    description: 'Order 4 different chai & bun-maska customizations without mixing up sugar/ginger preferences.',
  },
  {
    id: 'parent_upi_phone',
    level: 3,
    title: 'Parent UPI Payment Rescue',
    subtitle: 'Interactive Smartphone UI • Ambiguous Buttons',
    playable: true,
    category: 'UI & Digital Guidance',
    description:
      'Guide your parent over the phone to send ₹500 to "Ramesh Kirana" without tapping the wrong green button.',
    hidden_goal_hint: 'Payments -> Send Money (Green) -> Ramesh Kirana -> ₹500 -> Confirm',
    example_ambiguous: 'Mummy, green button dabao aur 500 bhej do',
    example_clear:
      'Mummy, Payments kholo, upar wala green "Pay Money" button dabao, Ramesh Kirana select karke 500 dalo aur Confirm karo',
  },
  {
    id: 'auto_rickshaw_bargain',
    level: 4,
    title: 'Station Auto-Rickshaw',
    subtitle: 'Landmark + Fare Disambiguation',
    playable: false,
    category: 'Negotiation & Route',
    description: 'Explain which gate of the railway station to pick you up from during peak traffic.',
  },
  {
    id: 'clinic_symptom_triage',
    level: 5,
    title: 'Tele-Clinic Intake',
    subtitle: 'Temporal & Dosage Clarity',
    playable: false,
    category: 'Healthcare Clarity',
    description: 'Describe symptom onset, dosage frequency, and allergies clearly in regional language.',
  },
  {
    id: 'tractor_part_mechanic',
    level: 6,
    title: 'Workshop Spare Part Call',
    subtitle: 'Technical Component Specification',
    playable: false,
    category: 'Precision Vocab',
    description: 'Specify the exact valve/bolt orientation to a mechanic over a noisy phone line.',
  },
];

// Normalize backend payloads gracefully in case field names vary slightly
function normalizeSimulationResponse(
  raw: Record<string, unknown>,
  fallbackScenarioId: string,
  fallbackTranscript: string,
  fallbackLang: string
): SimulationResult {
  const listenersRaw = Array.isArray(raw.listeners) ? raw.listeners : [];
  const listeners: ListenerInterpretation[] = listenersRaw.map((l: Record<string, unknown>, idx: number) => ({
    id: String(l.id ?? `listener_${idx + 1}`),
    name: String(l.name ?? `Listener ${String.fromCharCode(65 + idx)}`),
    persona: l.persona ? String(l.persona) : undefined,
    path_nodes: Array.isArray(l.path_nodes) ? l.path_nodes.map(String) : [],
    outcome: (l.outcome as ListenerInterpretation['outcome']) ?? 'needs_clarification',
    ambiguous_phrases: Array.isArray(l.ambiguous_phrases) ? l.ambiguous_phrases.map(String) : [],
    voice_line: String(l.voice_line ?? ''),
    explanation: l.explanation ? String(l.explanation) : undefined,
  }));

  const scoreRaw = (raw.score as Record<string, unknown>) ?? {};
  const ambiguousPhrases = Array.isArray(raw.ambiguous_phrases)
    ? raw.ambiguous_phrases.map(String)
    : Array.from(new Set(listeners.flatMap((l) => l.ambiguous_phrases)));

  const isAmbiguous =
    typeof raw.is_ambiguous === 'boolean'
      ? raw.is_ambiguous
      : listeners.some((l) => l.outcome !== 'success') || ambiguousPhrases.length > 0;

  return {
    attempt_id: (raw.attempt_id as string | number) ?? Date.now(),
    scenario_id: String(raw.scenario_id ?? fallbackScenarioId),
    transcript: String(raw.transcript ?? fallbackTranscript),
    language: String(raw.language ?? fallbackLang),
    is_ambiguous: isAmbiguous,
    ambiguous_phrases: ambiguousPhrases,
    listeners,
    score: {
      total: Number(scoreRaw.total ?? 0),
      task_completion: Number(scoreRaw.task_completion ?? 0),
      clarity: Number(scoreRaw.clarity ?? 0),
      completeness: Number(scoreRaw.completeness ?? 0),
      sequencing: Number(scoreRaw.sequencing ?? 0),
      efficiency: Number(scoreRaw.efficiency ?? 0),
      delta_from_previous:
        scoreRaw.delta_from_previous !== undefined && scoreRaw.delta_from_previous !== null
          ? Number(scoreRaw.delta_from_previous)
          : null,
      feedback: scoreRaw.feedback ? String(scoreRaw.feedback) : undefined,
    },
    created_at: raw.created_at ? String(raw.created_at) : new Date().toISOString(),
    source: 'backend',
  };
}

let lastLocalScore: Record<string, number> = {};

function runOfflineFallbackSimulation(
  scenarioId: string,
  text: string,
  language: LanguageCode
): SimulationResult {
  const lower = text.toLowerCase();
  const prev = lastLocalScore[scenarioId] ?? null;

  if (scenarioId === 'delivery_hostel') {
    const hasOrdinal =
      /(first|second|pehle|pahle|doosre|dusre|2nd|two|cross|paar|paas nahi|after second|இரண்டாவது|రెండో|दुसऱ्या)/.test(
        lower
      );
    const hasTurnLeft = /(left|baayein|baaye|bayan|இடது|ఎడమ|डावीकडे)/.test(lower);
    const hasMedical = /(medical|chemist|pharmacy|दवाई|मेडिकल|மெடிக்கல்|మెడికల్)/.test(lower);

    let result: SimulationResult;
    if (hasOrdinal && hasTurnLeft && hasMedical) {
      const total = 94;
      lastLocalScore[scenarioId] = total;
      result = {
        attempt_id: `local-${Date.now()}`,
        scenario_id: scenarioId,
        transcript: text,
        language,
        is_ambiguous: false,
        ambiguous_phrases: [],
        listeners: [
          {
            id: 'A',
            name: 'Listener A',
            persona: 'Raju (Fast Rider)',
            path_nodes: ['start', 'chai_stall', 'medical_store_1', 'junction_mid', 'medical_store_2', 'hostel_gate'],
            outcome: 'success',
            ambiguous_phrases: [],
            voice_line: 'Samajh gaya bhaiya! Pehle medical store ko cross karke doosre ke baad left — Hostel Gate pahunch gaya!',
          },
          {
            id: 'B',
            name: 'Listener B',
            persona: 'Vikram (Careful Rider)',
            path_nodes: ['start', 'chai_stall', 'medical_store_1', 'junction_mid', 'medical_store_2', 'hostel_gate'],
            outcome: 'success',
            ambiguous_phrases: [],
            voice_line: 'Bilkul clear tha! Medical Store 2 ke turant baad left liya, delivery complete.',
          },
          {
            id: 'C',
            name: 'Listener C',
            persona: 'Arjun (New to Area)',
            path_nodes: ['start', 'chai_stall', 'medical_store_1', 'junction_mid', 'medical_store_2', 'hostel_gate'],
            outcome: 'success',
            ambiguous_phrases: [],
            voice_line: 'Clear landmark mila! Main seedha Hostel Gate par pahunch gaya.',
          },
        ],
        score: {
          total,
          task_completion: 35,
          clarity: 23,
          completeness: 18,
          sequencing: 9,
          efficiency: 9,
          delta_from_previous: prev !== null ? total - prev : null,
          feedback: 'Excellent disambiguation! Specifying the second medical store removed all parallel confusion.',
        },
        source: 'offline_fallback',
      };
    } else {
      const total = 56;
      lastLocalScore[scenarioId] = total;
      const ambig = hasMedical ? ['medical store'] : ['seedha jao'];
      result = {
        attempt_id: `local-${Date.now()}`,
        scenario_id: scenarioId,
        transcript: text,
        language,
        is_ambiguous: true,
        ambiguous_phrases: ambig,
        listeners: [
          {
            id: 'A',
            name: 'Listener A',
            persona: 'Raju (Fast Rider)',
            path_nodes: ['start', 'chai_stall', 'medical_store_1', 'kirana_lane'],
            outcome: 'wrong_destination',
            ambiguous_phrases: ambig,
            voice_line: 'Bhaiya main pehle medical store se left mud gaya, yahan toh sirf Kirana gali hai!',
          },
          {
            id: 'B',
            name: 'Listener B',
            persona: 'Vikram (Careful Rider)',
            path_nodes: ['start', 'chai_stall', 'medical_store_1', 'junction_mid'],
            outcome: 'needs_clarification',
            ambiguous_phrases: ambig,
            voice_line: 'Yahan do-do medical store hain! Kaunse wale ke paas se left lena hai?',
          },
          {
            id: 'C',
            name: 'Listener C',
            persona: 'Arjun (New to Area)',
            path_nodes: ['start', 'chai_stall', 'medical_store_1', 'junction_mid', 'medical_store_2', 'hostel_gate'],
            outcome: 'success',
            ambiguous_phrases: ambig,
            voice_line: 'Maine tukka lagaya aur doosre medical store ke baad left liya, hostel mil gaya.',
          },
        ],
        score: {
          total,
          task_completion: 15,
          clarity: 12,
          completeness: 12,
          sequencing: 8,
          efficiency: 9,
          delta_from_previous: prev !== null ? total - prev : null,
          feedback: 'There are two medical stores on this road. Specify "first" vs "second" medical store!',
        },
        source: 'offline_fallback',
      };
    }
    return result;
  }

  // Level 3: parent_upi_phone
  const hasPayLabel = /(pay money|send money|upar|top|bhej|first green|ramesh)/.test(lower);
  const hasConfirm = /(confirm|pin|500|paanch sau)/.test(lower);

  if (hasPayLabel && hasConfirm) {
    const total = 92;
    lastLocalScore[scenarioId] = total;
    return {
      attempt_id: `local-${Date.now()}`,
      scenario_id: scenarioId,
      transcript: text,
      language,
      is_ambiguous: false,
      ambiguous_phrases: [],
      listeners: [
        {
          id: 'A',
          name: 'Listener A',
          persona: 'Mummy (Careful)',
          path_nodes: ['home', 'payments', 'pay_money', 'ramesh_kirana', 'amount_500', 'success_paid'],
          outcome: 'success',
          ambiguous_phrases: [],
          voice_line: 'Haan beta! Pay Money dabake Ramesh Kirana ko 500 bhej diye.',
        },
        {
          id: 'B',
          name: 'Listener B',
          persona: 'Papa (Quick Tapper)',
          path_nodes: ['home', 'payments', 'pay_money', 'ramesh_kirana', 'amount_500', 'success_paid'],
          outcome: 'success',
          ambiguous_phrases: [],
          voice_line: 'Ho gaya! Clear bataya tumne, seedha payment done.',
        },
        {
          id: 'C',
          name: 'Listener C',
          persona: 'Chacha (Unsure)',
          path_nodes: ['home', 'payments', 'pay_money', 'ramesh_kirana', 'amount_500', 'success_paid'],
          outcome: 'success',
          ambiguous_phrases: [],
          voice_line: 'Bilkul sahi button mila, 500 rupaye pahunch gaye.',
        },
      ],
      score: {
        total,
        task_completion: 34,
        clarity: 23,
        completeness: 18,
        sequencing: 9,
        efficiency: 8,
        delta_from_previous: prev !== null ? total - prev : null,
        feedback: 'Crystal clear UI guidance! Naming the exact button text prevented tapping "Request Money".',
      },
      source: 'offline_fallback',
    };
  }

  const total = 54;
  lastLocalScore[scenarioId] = total;
  const ambig = ['green button'];
  return {
    attempt_id: `local-${Date.now()}`,
    scenario_id: scenarioId,
    transcript: text,
    language,
    is_ambiguous: true,
    ambiguous_phrases: ambig,
    listeners: [
      {
        id: 'A',
        name: 'Listener A',
        persona: 'Mummy (Careful)',
        path_nodes: ['home', 'payments', 'stuck_two_green'],
        outcome: 'needs_clarification',
        ambiguous_phrases: ambig,
        voice_line: 'Beta yahan toh do-do green button hain — Pay Money aur Request Money! Kaunsa dabau?',
      },
      {
        id: 'B',
        name: 'Listener B',
        persona: 'Papa (Quick Tapper)',
        path_nodes: ['home', 'payments', 'request_money_wrong'],
        outcome: 'wrong_destination',
        ambiguous_phrases: ambig,
        voice_line: 'Arre maine neeche wala green button daba diya, yeh toh Request Money khul gaya!',
      },
      {
        id: 'C',
        name: 'Listener C',
        persona: 'Chacha (Unsure)',
        path_nodes: ['home', 'payments', 'pay_money', 'ramesh_kirana', 'amount_500', 'success_paid'],
        outcome: 'success',
        ambiguous_phrases: ambig,
        voice_line: 'Maine upar wala green button chuna aur payment ho gaya.',
      },
    ],
    score: {
      total,
      task_completion: 14,
      clarity: 11,
      completeness: 11,
      sequencing: 9,
      efficiency: 9,
      delta_from_previous: prev !== null ? total - prev : null,
      feedback: 'Two green buttons exist ("Pay Money" and "Request Money"). Name the exact button label or position!',
    },
    source: 'offline_fallback',
  };
}

const API_BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '').replace(/\/$/, '');

export async function checkBackendHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/api/health`);
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchScenarios(): Promise<ScenarioSummary[]> {
  try {
    const res = await fetch(`${API_BASE}/api/scenarios`);
    if (!res.ok) return ROADMAP_SCENARIOS;
    const data = await res.json();
    const list = Array.isArray(data) ? data : data.scenarios;
    if (!Array.isArray(list) || list.length === 0) return ROADMAP_SCENARIOS;
    // Merge backend scenario metadata with our rich UI roadmap
    return ROADMAP_SCENARIOS.map((local) => {
      const match = list.find((item: Record<string, unknown>) => item.id === local.id);
      return match ? { ...local, ...match, playable: local.playable } : local;
    });
  } catch {
    return ROADMAP_SCENARIOS;
  }
}

export async function simulateInstruction(params: {
  scenarioId: string;
  language: LanguageCode;
  text?: string;
  audioBlob?: Blob;
}): Promise<SimulationResult> {
  const { scenarioId, language, text, audioBlob } = params;

  try {
    let res: Response;
    if (audioBlob) {
      const formData = new FormData();
      formData.append('scenario_id', scenarioId);
      formData.append('language', language);
      if (text) formData.append('instruction', text);
      formData.append('audio', audioBlob, 'recording.webm');
      res = await fetch(`${API_BASE}/api/simulate`, {
        method: 'POST',
        body: formData,
      });
    } else {
      res = await fetch(`${API_BASE}/api/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenario_id: scenarioId,
          language,
          instruction: text ?? '',
        }),
      });
    }

    if (!res.ok) {
      throw new Error(`Backend responded with ${res.status}`);
    }

    const raw = (await res.json()) as Record<string, unknown>;
    return normalizeSimulationResponse(raw, scenarioId, text ?? '', language);
  } catch {
    return runOfflineFallbackSimulation(scenarioId, text || 'Bhaiya medical store ke paas se left le lena', language);
  }
}

export async function fetchAttempts(scenarioId: string): Promise<AttemptRecord[]> {
  try {
    const res = await fetch(`${API_BASE}/api/attempts/${encodeURIComponent(scenarioId)}`);
    if (!res.ok) return [];
    const data = await res.json();
    const list = Array.isArray(data) ? data : data.attempts;
    if (!Array.isArray(list)) return [];
    return list as AttemptRecord[];
  } catch {
    return [];
  }
}

export async function playCharacterTTS(text: string, language: LanguageCode): Promise<void> {
  if (!text.trim()) return;
  try {
    const res = await fetch(`${API_BASE}/api/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, language }),
    });
    if (res.ok) {
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('audio')) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        await audio.play();
        audio.onended = () => URL.revokeObjectURL(url);
        return;
      }
      const json = await res.json();
      if (json.audio_base64 && !json.mock) {
        const audio = new Audio(`data:audio/wav;base64,${json.audio_base64}`);
        await audio.play();
        return;
      }
    }
  } catch {
    // Fall back to browser SpeechSynthesis below
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = language === 'hinglish' ? 'hi-IN' : language;
    utter.rate = 1.02;
    window.speechSynthesis.speak(utter);
  }
}
