import { BibleVerse } from '../types/bible';

export type NarrationStatus = 'idle' | 'playing' | 'paused';

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function pickBestSpanishVoice(): SpeechSynthesisVoice | null {
  if (!isSpeechSynthesisSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const spanishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('es'));
  if (!spanishVoices.length) return null;

  const preferredOrder = ['es-ES', 'es-MX', 'es-419', 'es-US', 'es-AR', 'es-CO'];
  for (const locale of preferredOrder) {
    const match = spanishVoices.find(
      (v) => v.lang.toLowerCase() === locale.toLowerCase() && !v.name.toLowerCase().includes('compact')
    );
    if (match) return match;
  }

  return spanishVoices[0];
}

export function stopAllSpeech(): void {
  if (!isSpeechSynthesisSupported()) return;
  window.speechSynthesis.cancel();
}

export function speakSingleText(
  text: string,
  rate: number,
  onStart?: () => void,
  onEnd?: () => void,
  onError?: () => void
): void {
  if (!isSpeechSynthesisSupported()) {
    onError?.();
    return;
  }
  stopAllSpeech();

  const utterance = new SpeechSynthesisUtterance(text);
  const voice = pickBestSpanishVoice();
  if (voice) utterance.voice = voice;
  utterance.lang = voice?.lang || 'es-ES';
  utterance.rate = rate;
  utterance.pitch = 1.0;

  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onError?.();

  window.speechSynthesis.speak(utterance);
}

export class ChapterNarrator {
  private verses: BibleVerse[] = [];
  private currentIndex = 0;
  private rate = 0.9;
  private status: NarrationStatus = 'idle';
  private cancelled = false;

  private onVerseChange?: (verseNumber: number | null) => void;
  private onStatusChange?: (status: NarrationStatus) => void;

  constructor(callbacks: {
    onVerseChange?: (verseNumber: number | null) => void;
    onStatusChange?: (status: NarrationStatus) => void;
  }) {
    this.onVerseChange = callbacks.onVerseChange;
    this.onStatusChange = callbacks.onStatusChange;
  }

  public start(verses: BibleVerse[], startIndex = 0, rate = 0.9) {
    if (!isSpeechSynthesisSupported() || verses.length === 0) return;
    this.stop();
    this.cancelled = false;
    this.verses = verses;
    this.currentIndex = Math.max(0, Math.min(startIndex, verses.length - 1));
    this.rate = rate;
    this.status = 'playing';
    this.onStatusChange?.('playing');
    this.speakCurrent();
  }

  public setRate(newRate: number) {
    this.rate = newRate;
    if (this.status === 'playing') {
      const idx = this.currentIndex;
      const list = this.verses;
      this.start(list, idx, newRate);
    }
  }

  public pause() {
    if (!isSpeechSynthesisSupported() || this.status !== 'playing') return;
    this.cancelled = true;
    window.speechSynthesis.cancel();
    this.status = 'paused';
    this.onStatusChange?.('paused');
  }

  public resume() {
    if (!isSpeechSynthesisSupported() || this.status !== 'paused') return;
    this.cancelled = false;
    this.status = 'playing';
    this.onStatusChange?.('playing');
    this.speakCurrent();
  }

  public stop() {
    this.cancelled = true;
    if (isSpeechSynthesisSupported()) {
      window.speechSynthesis.cancel();
    }
    this.status = 'idle';
    this.currentIndex = 0;
    this.onVerseChange?.(null);
    this.onStatusChange?.('idle');
  }

  private speakCurrent() {
    if (this.cancelled || this.status !== 'playing') return;
    if (this.currentIndex >= this.verses.length) {
      this.stop();
      return;
    }

    const verse = this.verses[this.currentIndex];
    this.onVerseChange?.(verse.number);

    const utterance = new SpeechSynthesisUtterance(verse.text);
    const voice = pickBestSpanishVoice();
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang || 'es-ES';
    utterance.rate = this.rate;
    utterance.pitch = 1.0;

    utterance.onend = () => {
      if (this.cancelled || this.status !== 'playing') return;
      this.currentIndex += 1;
      if (this.currentIndex < this.verses.length) {
        this.speakCurrent();
      } else {
        this.stop();
      }
    };

    utterance.onerror = () => {
      if (!this.cancelled && this.status === 'playing') {
        this.stop();
      }
    };

    window.speechSynthesis.speak(utterance);
  }
}
