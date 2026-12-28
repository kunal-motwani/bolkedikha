import React, { useCallback, useEffect, useState } from 'react';
import { Radio, Volume2, Compass } from 'lucide-react';
import {
  AttemptRecord,
  LanguageCode,
  ScenarioSummary,
  SimulationResult,
} from './types/simulation';
import {
  checkBackendHealth,
  fetchAttempts,
  fetchScenarios,
  playCharacterTTS,
  ROADMAP_SCENARIOS,
  simulateInstruction,
} from './api/client';
import { ScenarioSwitcher } from './components/ScenarioSwitcher';
import { Level1PhaserMap } from './components/Level1PhaserMap';
import { Level3ParentPhone } from './components/Level3ParentPhone';
import { SubtitleBar } from './components/SubtitleBar';
import { ScoreCard } from './components/ScoreCard';
import { VoiceControlDock } from './components/VoiceControlDock';

export const App: React.FC = () => {
  const [scenarios, setScenarios] = useState<ScenarioSummary[]>(ROADMAP_SCENARIOS);
  const [activeScenarioId, setActiveScenarioId] = useState<string>('delivery_hostel');
  const [language, setLanguage] = useState<LanguageCode>('hinglish');
  const [simulation, setSimulation] = useState<SimulationResult | null>(null);
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [isSimulating, setIsSimulating] = useState(false);
  const [replayTrigger, setReplayTrigger] = useState(0);
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);

  const activeScenario =
    scenarios.find((s) => s.id === activeScenarioId) ?? ROADMAP_SCENARIOS[0];

  useEffect(() => {
    checkBackendHealth().then(setBackendOnline);
    fetchScenarios().then(setScenarios);
  }, []);

  const loadAttempts = useCallback(async (scenarioId: string) => {
    const list = await fetchAttempts(scenarioId);
    setAttempts(list);
  }, []);

  useEffect(() => {
    setSimulation(null);
    loadAttempts(activeScenarioId);
  }, [activeScenarioId, loadAttempts]);

  const handleRunSimulation = async (payload: { text?: string; audioBlob?: Blob }) => {
    setIsSimulating(true);
    try {
      const result = await simulateInstruction({
        scenarioId: activeScenarioId,
        language,
        text: payload.text,
        audioBlob: payload.audioBlob,
      });
      setSimulation(result);
      setReplayTrigger((n) => n + 1);

      // Update local attempts list immediately so Instant Replay works even offline
      setAttempts((prev) => [
        {
          attempt_id: result.attempt_id,
          scenario_id: result.scenario_id,
          transcript: result.transcript,
          language: result.language,
          score: result.score,
          listeners: result.listeners,
          ambiguous_phrases: result.ambiguous_phrases,
          is_ambiguous: result.is_ambiguous,
          created_at: result.created_at ?? new Date().toISOString(),
        },
        ...prev,
      ]);

      // Auto-play the first listener's reaction via Sarvam Bulbul TTS
      if (result.listeners[0]?.voice_line) {
        playCharacterTTS(result.listeners[0].voice_line, language);
      }
    } finally {
      setIsSimulating(false);
    }
  };

  const handleReplay = () => {
    if (!simulation) return;
    setReplayTrigger((n) => n + 1);
    if (simulation.listeners[0]?.voice_line) {
      playCharacterTTS(simulation.listeners[0].voice_line, language);
    }
  };

  const handleReplayAttempt = (att: AttemptRecord) => {
    setSimulation({
      attempt_id: att.attempt_id,
      scenario_id: att.scenario_id,
      transcript: att.transcript,
      language: att.language,
      is_ambiguous: att.is_ambiguous,
      ambiguous_phrases: att.ambiguous_phrases,
      listeners: att.listeners,
      score: att.score,
      created_at: att.created_at,
    });
    setReplayTrigger((n) => n + 1);
  };

  return (
    <div className="market-backdrop" style={{ minHeight: '100vh', padding: '18px 20px 32px' }}>
      <div style={{ maxWidth: '1280px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Brand Header */}
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '14px',
                background: 'var(--terracotta)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 6px 14px rgba(200, 90, 50, 0.3)',
              }}
            >
              <Compass size={24} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h1 style={{ margin: 0, fontSize: '22px', fontWeight: 800, letterSpacing: '-0.02em' }}>
                  BolKeDikha
                </h1>
                <span
                  style={{
                    background: 'var(--saffron-soft)',
                    color: 'var(--terracotta-dark)',
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '3px 9px',
                    borderRadius: '999px',
                    border: '1px solid #F3D19C',
                  }}
                >
                  Sarvam AI Communication Simulator
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '13px', color: 'var(--ink-secondary)' }}>
                Speak clearly in Indian languages — watch 3 Parallel Reality listeners interpret your words live.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '999px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-warm)',
                fontSize: '12px',
                fontWeight: 600,
              }}
            >
              <Radio size={14} color={backendOnline ? '#16803C' : '#D97706'} />
              {backendOnline === null
                ? 'Checking API...'
                : backendOnline
                ? 'Sarvam Engine Connected'
                : 'Demo Fallback Mode'}
            </div>

            {simulation?.listeners[0]?.voice_line && (
              <button
                onClick={() => playCharacterTTS(simulation.listeners[0].voice_line, language)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 12px',
                  borderRadius: '999px',
                  background: 'var(--asphalt)',
                  color: '#fff',
                  border: 'none',
                  fontSize: '12px',
                  fontWeight: 600,
                }}
              >
                <Volume2 size={14} />
                Replay Voice
              </button>
            )}
          </div>
        </header>

        {/* Scenario Switcher */}
        <ScenarioSwitcher
          scenarios={scenarios}
          activeScenarioId={activeScenarioId}
          onSelectScenario={setActiveScenarioId}
        />

        {/* Main Game Stage + Score Card */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) 320px',
            gap: '16px',
            alignItems: 'start',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
            {activeScenarioId === 'parent_upi_phone' ? (
              <Level3ParentPhone
                simulation={simulation}
                replayTrigger={replayTrigger}
                language={language}
              />
            ) : (
              <Level1PhaserMap
                simulation={simulation}
                replayTrigger={replayTrigger}
                language={language}
              />
            )}

            <SubtitleBar simulation={simulation} onReplay={handleReplay} />
          </div>

          <ScoreCard
            simulation={simulation}
            attempts={attempts}
            onReplayAttempt={handleReplayAttempt}
          />
        </div>

        {/* Bottom-Centered Voice & Text Control Dock */}
        <div style={{ maxWidth: '940px', width: '100%', margin: '0 auto' }}>
          <VoiceControlDock
            language={language}
            onLanguageChange={setLanguage}
            scenario={activeScenario}
            isSimulating={isSimulating}
            onSubmitText={(text) => handleRunSimulation({ text })}
            onSubmitAudio={(audioBlob) => handleRunSimulation({ audioBlob })}
          />
        </div>
      </div>
    </div>
  );
};

export default App;
