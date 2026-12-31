import { useRef, useState } from 'react';
import { T } from './forms';

// Voice search via the Web Speech API (Chrome/Edge). Degrades gracefully:
// where SpeechRecognition is unavailable, the button renders disabled with a hint.

function getSR(): any {
  if (typeof window === 'undefined') return null;
  return (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null;
}

// tidy a spoken phrase: trim, drop trailing punctuation, collapse spaces
export function cleanTranscript(t: string): string {
  return t.trim().replace(/[.,!?;:]+$/, '').replace(/\s+/g, ' ');
}

export function VoiceButton({ onResult, title, lang = 'en-IN' }:
  { onResult: (text: string) => void; title?: string; lang?: string }) {
  const supported = !!getSR();
  const [listening, setListening] = useState(false);
  const recRef = useRef<any>(null);

  function start() {
    const SR = getSR();
    if (!SR) return;
    const rec = new SR();
    rec.lang = lang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.continuous = false;
    rec.onresult = (e: any) => {
      const t = e?.results?.[0]?.[0]?.transcript ?? '';
      if (t) onResult(cleanTranscript(t));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    try { rec.start(); } catch { setListening(false); }
  }
  function stop() {
    try { recRef.current?.stop?.(); } catch { /* ignore */ }
    setListening(false);
  }

  const base: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    width: 38, height: 38, borderRadius: 4, cursor: supported ? 'pointer' : 'not-allowed',
    border: `1px solid ${listening ? T.danger : T.line}`,
    background: listening ? T.danger : '#fff', color: listening ? '#fff' : (supported ? T.blue : T.sub),
    opacity: supported ? 1 : 0.55, flexShrink: 0,
  };

  return (
    <button type="button" onClick={supported ? (listening ? stop : start) : undefined}
      title={supported ? (title ?? (listening ? 'Listening… click to stop' : 'Voice search')) : 'Voice search needs Chrome or Edge'}
      aria-label="Voice search" style={base}>
      <MicIcon />
      {listening && <span style={{ position: 'absolute', width: 8, height: 8, borderRadius: '50%',
        background: '#fff', transform: 'translate(14px,-12px)', animation: 'none' }} />}
    </button>
  );
}

function MicIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10a7 7 0 0 0 14 0" />
      <line x1="12" y1="17" x2="12" y2="21" />
      <line x1="8" y1="21" x2="16" y2="21" />
    </svg>
  );
}
