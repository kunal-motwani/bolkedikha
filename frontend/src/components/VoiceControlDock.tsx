import React, { useRef, useState } from 'react';
import { Globe, Mic, Send, Square, Sparkles, AlertCircle } from 'lucide-react';
import { LanguageCode, ScenarioSummary, SUPPORTED_LANGUAGES } from '../types/simulation';

interface VoiceControlDockProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  scenario: ScenarioSummary;
  isSimulating: boolean;
  onSubmitText: (text: string) => void;
  onSubmitAudio: (blob: Blob) => void;
}

export const VoiceControlDock: React.FC<VoiceControlDockProps> = ({
  language,
  onLanguageChange,
  scenario,
  isSimulating,
  onSubmitText,
  onSubmitAudio,
}) => {
  const [textInput, setTextInput] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const handleStartRecording = async () => {
    setMicError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicError('Microphone not available in this browser. Use text input below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        if (blob.size > 0) {
          onSubmitAudio(blob);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setMicError('Mic permission denied. Type your instruction below instead.');
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim() || isSimulating) return;
    onSubmitText(textInput.trim());
  };

  return (
    <div
      style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-warm)',
        borderRadius: '22px',
        padding: '16px 20px',
        boxShadow: 'var(--shadow-elevated)',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}
    >
      {/* Top row: Language selector + quick test presets */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              fontSize: '12px',
              fontWeight: 700,
              color: 'var(--ink-secondary)',
            }}
          >
            <Globe size={14} color="#C85A32" />
            Language:
          </span>
          {SUPPORTED_LANGUAGES.map((lang) => {
            const active = lang.code === language;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => onLanguageChange(lang.code)}
                style={{
                  padding: '5px 11px',
                  borderRadius: '999px',
                  border: active ? '1.5px solid var(--terracotta)' : '1px solid var(--border-warm)',
                  background: active ? 'var(--terracotta)' : 'var(--bg-cream)',
                  color: active ? '#fff' : 'var(--ink-primary)',
                  fontSize: '12px',
                  fontWeight: 600,
                }}
              >
                {lang.nativeLabel}
              </button>
            );
          })}
        </div>

        {/* Quick demo test buttons */}
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {scenario.example_ambiguous && (
            <button
              type="button"
              disabled={isSimulating}
              onClick={() => {
                setTextInput(scenario.example_ambiguous!);
                onSubmitText(scenario.example_ambiguous!);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '5px 10px',
                borderRadius: '8px',
                border: '1px solid #FCD34D',
                background: 'var(--amber-bg)',
                color: '#92400E',
                fontSize: '11px',
                fontWeight: 700,
              }}
            >
              <AlertCircle size={12} />
              Test Ambiguous
            </button>
          )}
          {scenario.example_clear && (
            <button
              type="button"
              disabled={isSimulating}
              onClick={() => {
                setTextInput(scenario.example_clear!);
                onSubmitText(scenario.example_clear!);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '5px 10px',
                borderRadius: '8px',
                border: '1px solid #86EFAC',
                background: 'var(--emerald-bg)',
                color: 'var(--emerald)',
                fontSize: '11px',
                fontWeight: 700,
              }}
            >
              <Sparkles size={12} />
              Test Disambiguated
            </button>
          )}
        </div>
      </div>

      {/* Bottom centered Microphone + Text fallback */}
      <form
        onSubmit={handleFormSubmit}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <input
          type="text"
          value={textInput}
          onChange={(e) => setTextInput(e.target.value)}
          placeholder="Type Hinglish / Hindi / English instruction or press Mic to speak..."
          style={{
            flex: 1,
            minWidth: '220px',
            padding: '12px 16px',
            borderRadius: '14px',
            border: '1.5px solid var(--border-warm)',
            background: 'var(--bg-cream)',
            color: 'var(--ink-primary)',
            fontSize: '14px',
            outline: 'none',
          }}
        />

        <button
          type="button"
          onClick={isRecording ? handleStopRecording : handleStartRecording}
          disabled={isSimulating}
          className={isRecording ? 'mic-recording' : ''}
          title={isRecording ? 'Stop Recording' : 'Speak Instruction (Sarvam Saaras STT)'}
          style={{
            width: '54px',
            height: '54px',
            borderRadius: '50%',
            border: 'none',
            background: isRecording ? 'var(--crimson)' : 'var(--terracotta)',
            color: '#fff',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 6px 16px rgba(200, 90, 50, 0.35)',
            flexShrink: 0,
          }}
        >
          {isRecording ? <Square size={20} fill="#fff" /> : <Mic size={22} />}
        </button>

        <button
          type="submit"
          disabled={isSimulating || !textInput.trim()}
          style={{
            padding: '12px 18px',
            borderRadius: '14px',
            border: 'none',
            background: 'var(--asphalt)',
            color: '#fff',
            fontWeight: 700,
            fontSize: '14px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            opacity: isSimulating || !textInput.trim() ? 0.55 : 1,
          }}
        >
          <Send size={15} />
          {isSimulating ? 'Simulating...' : 'BolKeDikha!'}
        </button>
      </form>

      {micError && (
        <div style={{ fontSize: '12px', color: 'var(--crimson)', fontWeight: 600 }}>{micError}</div>
      )}
    </div>
  );
};
