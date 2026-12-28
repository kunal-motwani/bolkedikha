import React from 'react';
import { Lock, Play } from 'lucide-react';
import { ScenarioSummary } from '../types/simulation';

interface ScenarioSwitcherProps {
  scenarios: ScenarioSummary[];
  activeScenarioId: string;
  onSelectScenario: (id: string) => void;
}

export const ScenarioSwitcher: React.FC<ScenarioSwitcherProps> = ({
  scenarios,
  activeScenarioId,
  onSelectScenario,
}) => {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
        gap: '10px',
      }}
    >
      {scenarios.map((sc) => {
        const isActive = sc.id === activeScenarioId;
        return (
          <button
            key={sc.id}
            disabled={!sc.playable}
            onClick={() => sc.playable && onSelectScenario(sc.id)}
            style={{
              textAlign: 'left',
              padding: '10px 12px',
              borderRadius: '14px',
              border: isActive
                ? '2px solid var(--terracotta)'
                : '1px solid var(--border-warm)',
              background: !sc.playable
                ? 'var(--bg-cream-deep)'
                : isActive
                ? 'var(--saffron-soft)'
                : 'var(--bg-card)',
              opacity: sc.playable ? 1 : 0.72,
              cursor: sc.playable ? 'pointer' : 'not-allowed',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
              transition: 'transform 120ms ease',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
              <span
                className="mono"
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  color: sc.playable ? 'var(--terracotta)' : 'var(--ink-muted)',
                }}
              >
                LEVEL {sc.level}
              </span>
              {sc.playable ? (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                    fontSize: '10px',
                    fontWeight: 700,
                    color: isActive ? '#fff' : 'var(--emerald)',
                    background: isActive ? 'var(--terracotta)' : 'var(--emerald-bg)',
                    padding: '2px 7px',
                    borderRadius: '999px',
                  }}
                >
                  <Play size={10} />
                  {isActive ? 'ACTIVE' : 'PLAY'}
                </span>
              ) : (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                    fontSize: '10px',
                    fontWeight: 600,
                    color: 'var(--ink-muted)',
                  }}
                >
                  <Lock size={10} />
                  UPCOMING
                </span>
              )}
            </div>

            <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--ink-primary)' }}>{sc.title}</div>
            <div style={{ fontSize: '11px', color: 'var(--ink-secondary)', lineHeight: 1.3 }}>
              {sc.category}
            </div>
          </button>
        );
      })}
    </div>
  );
};
