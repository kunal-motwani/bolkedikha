import React, { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  HelpCircle,
  IndianRupee,
  Smartphone,
  Volume2,
  XCircle,
} from 'lucide-react';
import { LanguageCode, ListenerInterpretation, SimulationResult } from '../types/simulation';
import { playCharacterTTS } from '../api/client';

interface Level3ParentPhoneProps {
  simulation: SimulationResult | null;
  replayTrigger: number;
  language: LanguageCode;
}

type PhoneScreenState =
  | 'home'
  | 'payments'
  | 'stuck_two_green'
  | 'pay_money'
  | 'request_money_wrong'
  | 'ramesh_kirana'
  | 'amount_500'
  | 'success_paid';

function mapNodeToScreen(node: string): PhoneScreenState {
  const n = node.toLowerCase();
  if (n.includes('success') || n.includes('paid') || n.includes('done')) return 'success_paid';
  if (n.includes('amount') || n.includes('500') || n.includes('pin')) return 'amount_500';
  if (n.includes('ramesh') || n.includes('contact')) return 'ramesh_kirana';
  if (n.includes('request') || n.includes('wrong')) return 'request_money_wrong';
  if (n.includes('pay_money') || n.includes('send')) return 'pay_money';
  if (n.includes('stuck') || n.includes('clarif')) return 'stuck_two_green';
  if (n.includes('payment')) return 'payments';
  return 'home';
}

interface PhoneFrameProps {
  screen: PhoneScreenState;
  compact?: boolean;
  onSelectPreviewScreen?: (s: PhoneScreenState) => void;
}

const PhoneFrame: React.FC<PhoneFrameProps> = ({ screen, compact = false, onSelectPreviewScreen }) => {
  const isPaymentsOrTwoGreen = screen === 'payments' || screen === 'stuck_two_green';

  return (
    <div
      style={{
        width: compact ? '100%' : '300px',
        maxWidth: '320px',
        margin: '0 auto',
        background: '#1F1B18',
        borderRadius: compact ? '22px' : '28px',
        padding: compact ? '8px' : '12px',
        boxShadow: '0 14px 30px rgba(31, 27, 24, 0.22)',
      }}
    >
      {/* Speaker notch */}
      <div
        style={{
          width: '54px',
          height: '4px',
          background: '#404952',
          borderRadius: '999px',
          margin: '2px auto 8px',
        }}
      />

      {/* Screen */}
      <div
        style={{
          background: '#FFFDF8',
          borderRadius: compact ? '16px' : '20px',
          minHeight: compact ? '240px' : '340px',
          padding: compact ? '10px' : '14px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          color: '#1F1B18',
          position: 'relative',
        }}
      >
        {/* Status bar */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '10px',
            fontWeight: 700,
            color: '#574F47',
            borderBottom: '1px solid #E2D5BE',
            paddingBottom: '6px',
          }}
        >
          <span>NamastePay UPI</span>
          <span>4G • 84%</span>
        </div>

        {/* Screen body */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '8px', padding: '8px 0' }}>
          {screen === 'home' && (
            <>
              <div style={{ fontSize: compact ? '12px' : '14px', fontWeight: 700, textAlign: 'center' }}>
                Namaste, Mummy ji 🙏
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => onSelectPreviewScreen?.('payments')}
                  style={{
                    background: '#E89829',
                    color: '#1F1B18',
                    border: 'none',
                    borderRadius: '12px',
                    padding: compact ? '10px 6px' : '14px 8px',
                    fontWeight: 700,
                    fontSize: compact ? '11px' : '12px',
                  }}
                >
                  💳 Payments
                </button>
                <div
                  style={{
                    background: '#F2E8D5',
                    borderRadius: '12px',
                    padding: compact ? '10px 6px' : '14px 8px',
                    fontWeight: 600,
                    fontSize: compact ? '11px' : '12px',
                    textAlign: 'center',
                    color: '#574F47',
                  }}
                >
                  ⚙️ Settings
                </div>
              </div>
            </>
          )}

          {isPaymentsOrTwoGreen && (
            <>
              <div style={{ fontSize: compact ? '11px' : '13px', fontWeight: 700, textAlign: 'center' }}>
                Payments — Choose Action
              </div>
              {/* Two green buttons: realistic ambiguity */}
              <button
                type="button"
                onClick={() => onSelectPreviewScreen?.('pay_money')}
                style={{
                  background: '#16803C',
                  color: '#fff',
                  border: screen === 'stuck_two_green' ? '2px solid #F59E0B' : 'none',
                  borderRadius: '12px',
                  padding: compact ? '9px' : '12px',
                  fontWeight: 700,
                  fontSize: compact ? '11px' : '13px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                <ArrowUpRight size={15} />
                Pay Money (Top Green)
              </button>
              <button
                type="button"
                onClick={() => onSelectPreviewScreen?.('request_money_wrong')}
                style={{
                  background: '#15803D',
                  color: '#fff',
                  border: screen === 'stuck_two_green' ? '2px solid #F59E0B' : 'none',
                  borderRadius: '12px',
                  padding: compact ? '9px' : '12px',
                  fontWeight: 700,
                  fontSize: compact ? '11px' : '13px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                <ArrowDownLeft size={15} />
                Request Money (Bottom Green)
              </button>
              {screen === 'stuck_two_green' && (
                <div
                  style={{
                    background: '#FEF3C7',
                    color: '#92400E',
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '6px 8px',
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                >
                  <HelpCircle size={14} />
                  Two green buttons! Which one?
                </div>
              )}
            </>
          )}

          {screen === 'request_money_wrong' && (
            <div
              style={{
                background: '#FEE2E2',
                border: '1px solid #FCA5A5',
                borderRadius: '12px',
                padding: '12px',
                textAlign: 'center',
                color: '#991B1B',
              }}
            >
              <XCircle size={26} style={{ margin: '0 auto 6px' }} />
              <div style={{ fontWeight: 800, fontSize: '13px' }}>Request Money Opened!</div>
              <div style={{ fontSize: '11px', marginTop: '4px' }}>
                Tapped the wrong green button — this asks for money instead of paying.
              </div>
            </div>
          )}

          {(screen === 'pay_money' || screen === 'ramesh_kirana') && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#574F47' }}>Select Contact to Pay:</div>
              <div
                style={{
                  background: screen === 'ramesh_kirana' ? '#DCFCE7' : '#F2E8D5',
                  border: screen === 'ramesh_kirana' ? '2px solid #16803C' : '1px solid #E2D5BE',
                  borderRadius: '10px',
                  padding: '8px 10px',
                  fontSize: '12px',
                  fontWeight: 700,
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <span>🏪 Ramesh Kirana</span>
                <span>{screen === 'ramesh_kirana' ? '✓' : ''}</span>
              </div>
              <div
                style={{
                  background: '#F2E8D5',
                  borderRadius: '10px',
                  padding: '8px 10px',
                  fontSize: '12px',
                  color: '#574F47',
                }}
              >
                🥛 Dudh Dairy
              </div>
            </div>
          )}

          {screen === 'amount_500' && (
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '11px', color: '#574F47', fontWeight: 600 }}>Paying Ramesh Kirana</div>
              <div
                style={{
                  fontSize: '26px',
                  fontWeight: 800,
                  color: '#1F1B18',
                  margin: '8px 0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <IndianRupee size={22} /> 500
              </div>
              <div
                style={{
                  background: '#16803C',
                  color: '#fff',
                  borderRadius: '10px',
                  padding: '8px',
                  fontSize: '12px',
                  fontWeight: 700,
                }}
              >
                Confirm & Enter PIN
              </div>
            </div>
          )}

          {screen === 'success_paid' && (
            <div
              style={{
                background: '#DCFCE7',
                border: '1px solid #86EFAC',
                borderRadius: '12px',
                padding: '12px',
                textAlign: 'center',
                color: '#14532D',
              }}
            >
              <CheckCircle2 size={28} style={{ margin: '0 auto 6px', color: '#16803C' }} />
              <div style={{ fontWeight: 800, fontSize: '13px' }}>₹500 Paid Successfully!</div>
              <div style={{ fontSize: '11px', marginTop: '4px' }}>Sent to Ramesh Kirana</div>
            </div>
          )}
        </div>

        {/* Bottom home pill */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            paddingTop: '4px',
          }}
        >
          <div style={{ width: '44px', height: '4px', background: '#D6C8B0', borderRadius: '999px' }} />
        </div>
      </div>
    </div>
  );
};

interface AnimatedListenerPhoneProps {
  listener: ListenerInterpretation;
  replayTrigger: number;
  language: LanguageCode;
}

const AnimatedListenerPhone: React.FC<AnimatedListenerPhoneProps> = ({
  listener,
  replayTrigger,
  language,
}) => {
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    setStepIdx(0);
    if (!listener.path_nodes || listener.path_nodes.length <= 1) return;
    const timer = setInterval(() => {
      setStepIdx((prev) => {
        if (prev >= listener.path_nodes.length - 1) {
          clearInterval(timer);
          return prev;
        }
        return prev + 1;
      });
    }, 550);
    return () => clearInterval(timer);
  }, [listener, replayTrigger]);

  const currentNode = listener.path_nodes[stepIdx] ?? 'home';
  const screen = mapNodeToScreen(currentNode);

  const badge =
    listener.outcome === 'success'
      ? { emoji: '✅', text: 'Paid ₹500', bg: 'var(--emerald-bg)', color: 'var(--emerald)', border: '#86efac' }
      : listener.outcome === 'wrong_destination'
      ? { emoji: '❌', text: 'Wrong Button', bg: 'var(--crimson-bg)', color: 'var(--crimson)', border: '#fca5a5' }
      : { emoji: '⚠️', text: 'Confused', bg: 'var(--amber-bg)', color: 'var(--amber)', border: '#fcd34d' };

  return (
    <div
      style={{
        background: 'var(--bg-cream)',
        border: `2px solid ${badge.border}`,
        borderRadius: '16px',
        padding: '10px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: '14px' }}>{listener.name}</div>
          {listener.persona && <div style={{ fontSize: '11px', color: 'var(--ink-secondary)' }}>{listener.persona}</div>}
        </div>
        <span
          style={{
            background: badge.bg,
            color: badge.color,
            fontSize: '11px',
            fontWeight: 700,
            padding: '4px 8px',
            borderRadius: '999px',
          }}
        >
          {badge.emoji} {badge.text}
        </span>
      </div>

      <PhoneFrame screen={screen} compact />

      <div
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-warm)',
          borderRadius: '10px',
          padding: '8px 10px',
          fontSize: '12px',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '8px',
        }}
      >
        <span style={{ lineHeight: 1.4 }}>“{listener.voice_line}”</span>
        <button
          title="Play voice (Sarvam Bulbul TTS)"
          onClick={() => playCharacterTTS(listener.voice_line, language)}
          style={{
            flexShrink: 0,
            border: 'none',
            background: 'var(--saffron-soft)',
            color: 'var(--terracotta-dark)',
            borderRadius: '8px',
            padding: '5px',
          }}
        >
          <Volume2 size={14} />
        </button>
      </div>
    </div>
  );
};

export const Level3ParentPhone: React.FC<Level3ParentPhoneProps> = ({
  simulation,
  replayTrigger,
  language,
}) => {
  const [previewScreen, setPreviewScreen] = useState<PhoneScreenState>('payments');

  return (
    <div
      style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-warm)',
        borderRadius: '20px',
        padding: '16px',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
          marginBottom: '14px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span
            style={{
              background: 'var(--terracotta)',
              color: '#fff',
              fontSize: '12px',
              fontWeight: 700,
              padding: '4px 10px',
              borderRadius: '999px',
            }}
          >
            LEVEL 3 • PARENT SMARTPHONE UI
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              fontSize: '12px',
              fontWeight: 600,
              color: 'var(--ink-secondary)',
              background: 'var(--saffron-soft)',
              padding: '4px 10px',
              borderRadius: '999px',
            }}
          >
            <Smartphone size={13} />
            Goal: Guide parent to pay ₹500 to Ramesh Kirana
          </span>
        </div>

        {!simulation && (
          <div style={{ display: 'flex', gap: '6px' }}>
            {(['home', 'payments', 'ramesh_kirana', 'amount_500'] as PhoneScreenState[]).map((scr) => (
              <button
                key={scr}
                onClick={() => setPreviewScreen(scr)}
                style={{
                  padding: '5px 10px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-warm)',
                  background: previewScreen === scr ? 'var(--asphalt)' : 'var(--bg-cream)',
                  color: previewScreen === scr ? '#fff' : 'var(--ink-primary)',
                  fontSize: '11px',
                  fontWeight: 600,
                }}
              >
                {scr.replace('_', ' ')}
              </button>
            ))}
          </div>
        )}
      </div>

      {simulation && simulation.listeners.length > 0 ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '12px',
          }}
        >
          {simulation.listeners.map((listener) => (
            <AnimatedListenerPhone
              key={listener.id}
              listener={listener}
              replayTrigger={replayTrigger}
              language={language}
            />
          ))}
        </div>
      ) : (
        <div style={{ padding: '8px 0' }}>
          <PhoneFrame screen={previewScreen} onSelectPreviewScreen={setPreviewScreen} />
          <p
            style={{
              textAlign: 'center',
              fontSize: '12px',
              color: 'var(--ink-secondary)',
              marginTop: '10px',
              marginBottom: 0,
            }}
          >
            Notice the two green buttons on the Payments screen! Saying “green button dabao” will confuse your parent.
          </p>
        </div>
      )}
    </div>
  );
};
