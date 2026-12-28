import React from 'react';
import { Award, History, RotateCcw, TrendingUp } from 'lucide-react';
import { AttemptRecord, SimulationResult } from '../types/simulation';

interface ScoreCardProps {
  simulation: SimulationResult | null;
  attempts: AttemptRecord[];
  onReplayAttempt: (attempt: AttemptRecord) => void;
}

interface MetricRowProps {
  label: string;
  value: number;
  max: number;
  color: string;
}

const MetricRow: React.FC<MetricRowProps> = ({ label, value, max, color }) => {
  const pct = Math.min(100, Math.max(0, Math.round((value / max) * 100)));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 600 }}>
        <span style={{ color: 'var(--ink-secondary)' }}>{label}</span>
        <span className="mono" style={{ color: 'var(--ink-primary)' }}>
          {value}/{max}
        </span>
      </div>
      <div style={{ height: '7px', background: 'var(--bg-cream-deep)', borderRadius: '999px', overflow: 'hidden' }}>
        <div
          style={{
            width: `${pct}%`,
            height: '100%',
            background: color,
            borderRadius: '999px',
            transition: 'width 400ms ease',
          }}
        />
      </div>
    </div>
  );
};

export const ScoreCard: React.FC<ScoreCardProps> = ({ simulation, attempts, onReplayAttempt }) => {
  const score = simulation?.score;
  const previousTotal =
    score && score.delta_from_previous !== null ? score.total - score.delta_from_previous : null;

  return (
    <div
      style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-warm)',
        borderRadius: '20px',
        padding: '16px',
        boxShadow: 'var(--shadow-card)',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Award size={18} color="#C85A32" />
          <span style={{ fontWeight: 800, fontSize: '15px' }}>Communication Score</span>
        </div>
        <span className="mono" style={{ fontSize: '11px', color: 'var(--ink-muted)' }}>
          100-PT RUBRIC
        </span>
      </div>

      {/* Main Score Display */}
      {score ? (
        <>
          <div
            style={{
              background: 'var(--bg-cream)',
              border: '1px solid var(--border-warm)',
              borderRadius: '14px',
              padding: '14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase' }}>
                Total Score
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                <span
                  className="mono"
                  style={{
                    fontSize: '36px',
                    fontWeight: 800,
                    color: score.total >= 85 ? 'var(--emerald)' : score.total >= 65 ? 'var(--amber)' : 'var(--crimson)',
                  }}
                >
                  {score.total}
                </span>
                <span className="mono" style={{ fontSize: '14px', color: 'var(--ink-muted)' }}>
                  /100
                </span>
              </div>
            </div>

            {score.delta_from_previous !== null && previousTotal !== null && (
              <div
                style={{
                  background: score.delta_from_previous >= 0 ? 'var(--emerald-bg)' : 'var(--crimson-bg)',
                  color: score.delta_from_previous >= 0 ? 'var(--emerald)' : 'var(--crimson)',
                  padding: '6px 10px',
                  borderRadius: '10px',
                  fontSize: '12px',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                <TrendingUp size={14} />
                {previousTotal} → {score.total} ({score.delta_from_previous >= 0 ? `+${score.delta_from_previous}` : score.delta_from_previous})
              </div>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <MetricRow label="Task Completion" value={score.task_completion} max={35} color="#16803C" />
            <MetricRow label="Clarity" value={score.clarity} max={25} color="#C85A32" />
            <MetricRow label="Completeness" value={score.completeness} max={20} color="#E89829" />
            <MetricRow label="Sequencing" value={score.sequencing} max={10} color="#0F766E" />
            <MetricRow label="Efficiency" value={score.efficiency} max={10} color="#2E353B" />
          </div>

          {score.feedback && (
            <div
              style={{
                background: 'var(--saffron-soft)',
                borderLeft: '4px solid var(--saffron)',
                borderRadius: '8px',
                padding: '10px 12px',
                fontSize: '12px',
                lineHeight: 1.45,
                color: 'var(--ink-primary)',
              }}
            >
              {score.feedback}
            </div>
          )}
        </>
      ) : (
        <div
          style={{
            background: 'var(--bg-cream)',
            borderRadius: '14px',
            padding: '18px 14px',
            textAlign: 'center',
            color: 'var(--ink-secondary)',
            fontSize: '13px',
          }}
        >
          Give your first instruction to see the 5-part 100-point score breakdown and improvement delta.
        </div>
      )}

      {/* Attempt History */}
      {attempts.length > 0 && (
        <div style={{ borderTop: '1px solid var(--border-warm)', paddingTop: '12px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '12px',
              fontWeight: 700,
              color: 'var(--ink-secondary)',
              marginBottom: '8px',
            }}
          >
            <History size={14} />
            Recent Attempts ({attempts.length})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '175px', overflowY: 'auto' }}>
            {attempts.slice(0, 6).map((att) => (
              <button
                key={String(att.attempt_id)}
                onClick={() => onReplayAttempt(att)}
                style={{
                  textAlign: 'left',
                  background: 'var(--bg-cream)',
                  border: '1px solid var(--border-warm)',
                  borderRadius: '10px',
                  padding: '8px 10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                }}
              >
                <span
                  style={{
                    fontSize: '12px',
                    color: 'var(--ink-primary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    flex: 1,
                  }}
                >
                  {att.transcript}
                </span>
                <span
                  className="mono"
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    color: att.score.total >= 85 ? 'var(--emerald)' : 'var(--terracotta)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    flexShrink: 0,
                  }}
                >
                  {att.score.total}
                  <RotateCcw size={11} />
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
