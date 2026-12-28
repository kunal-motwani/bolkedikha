import React from 'react';
import { RotateCcw, Sparkles, AlertTriangle } from 'lucide-react';
import { SimulationResult, SUPPORTED_LANGUAGES } from '../types/simulation';

interface SubtitleBarProps {
  simulation: SimulationResult | null;
  onReplay: () => void;
}

function renderHighlightedTranscript(transcript: string, phrases: string[]): React.ReactNode {
  if (!phrases || phrases.length === 0) {
    return transcript;
  }

  const escaped = phrases
    .filter((p) => p.trim().length > 0)
    .map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

  if (escaped.length === 0) return transcript;

  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = transcript.split(regex);

  return parts.map((part, idx) => {
    const isMatch = escaped.some((e) => new RegExp(`^${e}$`, 'i').test(part));
    if (isMatch) {
      return (
        <span key={idx} className="ambiguous-highlight" title="Ambiguous phrase detected">
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const SubtitleBar: React.FC<SubtitleBarProps> = ({ simulation, onReplay }) => {
  if (!simulation) {
    return (
      <div
        style={{
          background: 'var(--asphalt)',
          color: '#FAF4E8',
          borderRadius: '16px',
          padding: '14px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div style={{ fontSize: '14px', color: '#E2D5BE' }}>
          <strong style={{ color: 'var(--saffron)' }}>LIVE SUBTITLES:</strong> Speak into the mic or type an instruction below to test how 3 listeners interpret your words.
        </div>
      </div>
    );
  }

  const langLabel =
    SUPPORTED_LANGUAGES.find((l) => l.code === simulation.language)?.nativeLabel ?? simulation.language;

  return (
    <div
      style={{
        background: 'var(--asphalt)',
        color: '#FFFDF8',
        borderRadius: '16px',
        padding: '14px 18px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px',
        boxShadow: 'var(--shadow-card)',
        border: simulation.is_ambiguous ? '2px solid #F59E0B' : '2px solid #22C55E',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1, minWidth: '240px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span
            style={{
              background: 'rgba(255,255,255,0.12)',
              color: 'var(--saffron)',
              fontSize: '11px',
              fontWeight: 700,
              padding: '2px 8px',
              borderRadius: '999px',
            }}
          >
            {langLabel}
          </span>
          {simulation.is_ambiguous ? (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '11px',
                fontWeight: 700,
                color: '#FCD34D',
              }}
            >
              <AlertTriangle size={13} />
              Ambiguous phrase highlighted
            </span>
          ) : (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '11px',
                fontWeight: 700,
                color: '#86EFAC',
              }}
            >
              <Sparkles size={13} />
              Zero ambiguity — all listeners converged!
            </span>
          )}
        </div>

        <div style={{ fontSize: '17px', fontWeight: 600, lineHeight: 1.45 }}>
          “{renderHighlightedTranscript(simulation.transcript, simulation.ambiguous_phrases)}”
        </div>
      </div>

      <button
        onClick={onReplay}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          background: 'var(--saffron)',
          color: '#1F1B18',
          border: 'none',
          borderRadius: '10px',
          padding: '9px 14px',
          fontWeight: 700,
          fontSize: '13px',
          flexShrink: 0,
        }}
      >
        <RotateCcw size={15} />
        Instant Replay
      </button>
    </div>
  );
};
