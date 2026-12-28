export type LanguageCode = 'hi-IN' | 'hinglish' | 'ta-IN' | 'te-IN' | 'mr-IN' | 'en-IN';

export interface LanguageOption {
  code: LanguageCode;
  label: string;
  nativeLabel: string;
  sampleHint: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  {
    code: 'hinglish',
    label: 'Hinglish',
    nativeLabel: 'Hinglish',
    sampleHint: 'Bhaiya, pehle medical store ko cross karo, phir doosre medical store ke baad left lo',
  },
  {
    code: 'hi-IN',
    label: 'Hindi',
    nativeLabel: 'हिन्दी',
    sampleHint: 'भैया, पहले मेडिकल स्टोर को पार करें, फिर दूसरे मेडिकल स्टोर के तुरंत बाद बाएँ मुड़ें',
  },
  {
    code: 'ta-IN',
    label: 'Tamil',
    nativeLabel: 'தமிழ்',
    sampleHint: 'அண்ணா, முதல் மெடிக்கல் ஸ்டோரை தாண்டி, இரண்டாவது மெடிக்கல் ஸ்டோருக்குப் பிறகு இடது பக்கம் திரும்புங்க',
  },
  {
    code: 'te-IN',
    label: 'Telugu',
    nativeLabel: 'తెలుగు',
    sampleHint: 'అన్నా, మొదటి మెడికల్ స్టోర్ దాటి, రెండో మెడికల్ స్టోర్ తర్వాత ఎడమవైపు తిరగండి',
  },
  {
    code: 'mr-IN',
    label: 'Marathi',
    nativeLabel: 'मराठी',
    sampleHint: 'दादा, पहिले मेडिकल स्टोअर ओलांडा, मग दुसऱ्या मेडिकल स्टोअरनंतर लगेच डावीकडे वळा',
  },
  {
    code: 'en-IN',
    label: 'English',
    nativeLabel: 'English',
    sampleHint: 'Pass the first medical store, then turn left immediately after the second medical store',
  },
];

export type ListenerOutcome = 'success' | 'wrong_destination' | 'needs_clarification';

export interface ListenerInterpretation {
  id: string;
  name: string; // e.g. "Listener A", "Listener B", "Listener C"
  persona?: string;
  path_nodes: string[];
  outcome: ListenerOutcome;
  ambiguous_phrases: string[];
  voice_line: string;
  explanation?: string;
}

export interface ScoreBreakdown {
  total: number;
  task_completion: number; // /35
  clarity: number; // /25
  completeness: number; // /20
  sequencing: number; // /10
  efficiency: number; // /10
  delta_from_previous: number | null;
  feedback?: string;
}

export interface SimulationResult {
  attempt_id: string | number;
  scenario_id: string;
  transcript: string;
  language: string;
  is_ambiguous: boolean;
  ambiguous_phrases: string[];
  listeners: ListenerInterpretation[];
  score: ScoreBreakdown;
  created_at?: string;
  source?: 'backend' | 'offline_fallback';
}

export interface ScenarioSummary {
  id: string;
  level: number;
  title: string;
  subtitle: string;
  playable: boolean;
  category: string;
  description: string;
  hidden_goal_hint?: string;
  example_ambiguous?: string;
  example_clear?: string;
}

export interface AttemptRecord {
  attempt_id: string | number;
  scenario_id: string;
  transcript: string;
  language: string;
  score: ScoreBreakdown;
  listeners: ListenerInterpretation[];
  ambiguous_phrases: string[];
  is_ambiguous: boolean;
  created_at: string;
}
