/**
 * Browser Web Speech API helpers (zero external APIs).
 */

export type SpeechLanguage = 'en' | 'hinglish';

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  window.speechSynthesis.cancel();
}

export function speakText(
  text: string,
  options?: {
    rate?: number;
    language?: SpeechLanguage;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  }
): boolean {
  if (!isSpeechSynthesisSupported() || !text.trim()) {
    options?.onError?.();
    return false;
  }

  window.speechSynthesis.cancel();

  // Strip basic markdown characters so speech sounds natural
  const cleanText = text
    .replace(/[*_`#>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const utterance = new SpeechSynthesisUtterance(cleanText);
  const targetLang = options?.language === 'hinglish' ? 'en-IN' : 'en-US';
  utterance.lang = targetLang;
  utterance.rate = options?.rate ?? 1.02;
  utterance.pitch = 1;

  if (options?.language === 'hinglish') {
    const voices = window.speechSynthesis.getVoices();
    const indianVoice = voices.find((v) => v.lang.toLowerCase().startsWith('en-in'));
    if (indianVoice) utterance.voice = indianVoice;
  }

  utterance.onstart = () => options?.onStart?.();
  utterance.onend = () => options?.onEnd?.();
  utterance.onerror = () => options?.onError?.();

  window.speechSynthesis.speak(utterance);
  return true;
}

export interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

export function getSpeechRecognitionConstructor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}
