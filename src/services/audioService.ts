// Cross-browser Web Speech API + gentle Web Audio API sound synthesis
// Works across Chrome, Edge, Firefox, and Safari with safe fallbacks.

import { Language, LANGUAGES, languageOf, Translated } from '../i18n';
import { wordsOf } from '../i18n/phrases';
import { loadRecordings, recordingOf } from './recordedVoice';

const VOICE_LANGUAGE: Record<Language, RegExp> = { en: /^en/i, hi: /^hi/i, te: /^te/i, kn: /^kn/i };
const DEFAULT_LOCALE: Record<Language, string> = { en: 'en-IN', hi: 'hi-IN', te: 'te-IN', kn: 'kn-IN' };

/** Playing this inside a tap lets iPhones play the recording that is ready a moment later. */
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';

class AudioService {
  private audioCtx: AudioContext | null = null;
  private speechEnabled = true;
  private sfxEnabled = true;
  private speechRate: 'slow' | 'normal' = 'slow';
  private bgMusicInterval: number | null = null;
  private voiceName = '';
  private speakTimer: number | null = null;
  private captionTimer: number | null = null;
  // Chrome can stop mid-sentence if nothing holds on to the utterance
  private current: SpeechSynthesisUtterance | null = null;
  private player: HTMLAudioElement | null = null;
  private names = new Set<string>();
  /** Goes up with each new speech or stop, so a recording that loads late is not played. */
  private turn = 0;
  private onSpeakingCallback: ((speaking: boolean) => void) | null = null;
  private onCaptionCallback: ((text: string) => void) | null = null;

  public setSettings(opts: {
    audioEnabled: boolean;
    soundEffectsEnabled: boolean;
    speechRate: 'slow' | 'normal';
    voiceName: string;
    backgroundMusicEnabled: boolean;
  }) {
    this.speechEnabled = opts.audioEnabled;
    this.sfxEnabled = opts.soundEffectsEnabled;
    this.speechRate = opts.speechRate;
    this.voiceName = opts.voiceName;
    if (!opts.audioEnabled) {
      this.stopSpeech();
    }
    if (opts.backgroundMusicEnabled) {
      this.startCalmBackground();
    } else {
      this.stopCalmBackground();
    }
  }

  /** Downloads the recordings early, so the first tap speaks at once. */
  public prepare(lang: Language) {
    if (lang !== 'en') loadRecordings(lang).catch(() => {});
  }

  /** Children's names are not recorded; a greeting is spoken without them. */
  public setNames(names: string[]) {
    this.names = new Set(names.flatMap(wordsOf));
  }

  public onCaption(cb: (text: string) => void) {
    this.onCaptionCallback = cb;
  }

  public onSpeaking(cb: (speaking: boolean) => void) {
    this.onSpeakingCallback = cb;
  }

  /** Browsers load voices late, so this reports them now and again when they arrive. */
  public onVoices(cb: (voices: SpeechSynthesisVoice[]) => void): () => void {
    if (!this.isSpeechSupported()) return () => {};
    const report = () => cb(LANGUAGES.flatMap((l) => this.voicesFor(l.id)));
    report();
    window.speechSynthesis.addEventListener?.('voiceschanged', report);
    return () => window.speechSynthesis.removeEventListener?.('voiceschanged', report);
  }

  private voicesFor(lang: Language): SpeechSynthesisVoice[] {
    return window.speechSynthesis.getVoices().filter((v) => VOICE_LANGUAGE[lang].test(v.lang));
  }

  /** Indian voices first, then the most natural-sounding one on the device. */
  private pickVoice(lang: Language): SpeechSynthesisVoice | null {
    const voices = this.voicesFor(lang);
    const chosen = voices.find((v) => v.name === this.voiceName);
    if (chosen) return chosen;
    const score = (v: SpeechSynthesisVoice) =>
      (/natural|neural|google/i.test(v.name) ? 2 : 0) +
      (/[-_]IN/i.test(v.lang) ? 3 : 0) +
      (v.localService || navigator.onLine ? 1 : -5);
    return [...voices].sort((a, b) => score(b) - score(a))[0] || null;
  }

  public isSpeechSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  public stopSpeech() {
    this.turn += 1;
    this.player?.pause();
    if (this.speakTimer !== null) window.clearTimeout(this.speakTimer);
    if (this.captionTimer !== null) window.clearTimeout(this.captionTimer);
    this.onSpeakingCallback?.(false);
    if (this.isSpeechSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser quirks
      }
    }
  }

  /** No voice for this language: show the words for long enough to read them. */
  private showCaptionOnly(text: string) {
    this.onSpeakingCallback?.(true);
    this.captionTimer = window.setTimeout(() => this.onSpeakingCallback?.(false), Math.max(3000, text.length * 90));
  }

  public speak(text: string, options?: { force?: boolean }) {
    if (!text) return;
    if (this.onCaptionCallback) {
      this.onCaptionCallback(text);
    }
    if (!this.speechEnabled && !options?.force) return;
    this.stopSpeech();
    const lang = languageOf(text);
    const ownChoice = this.isSpeechSupported() && this.voicesFor(lang).some((v) => v.name === this.voiceName);
    if (lang === 'en' || ownChoice) this.speakWithDevice(text, lang);
    else this.speakRecorded(text, lang);
  }

  private async speakRecorded(text: string, lang: Translated) {
    const turn = this.turn;
    this.onSpeakingCallback?.(true);
    if (!this.player) {
      this.player = new Audio(SILENCE);
      this.player.play().catch(() => {});
    }
    const player = this.player;
    try {
      const sound = await recordingOf(text, lang, this.names);
      if (turn !== this.turn) return;
      if (!sound) throw new Error('Not recorded');
      URL.revokeObjectURL(player.src);
      player.onended = () => {
        if (turn === this.turn) this.onSpeakingCallback?.(false);
      };
      player.src = URL.createObjectURL(sound);
      // Recorded at the slow speed
      player.playbackRate = this.speechRate === 'slow' ? 1 : 1.18;
      await player.play();
    } catch {
      // A lesson a teacher wrote, or no download yet: use the device's voice, or show the words
      if (turn === this.turn) this.speakWithDevice(text, lang);
    }
  }

  private speakWithDevice(text: string, lang: Language) {
    // A voice cannot read the letters of another language, so it is never used as a stand-in.
    // An empty list only means the browser has not loaded its voices yet.
    const supported = this.isSpeechSupported();
    if (!supported || (window.speechSynthesis.getVoices().length > 0 && this.voicesFor(lang).length === 0)) {
      this.showCaptionOnly(text);
      return;
    }

    // Chrome ignores speech that starts in the same moment as a cancel
    this.speakTimer = window.setTimeout(() => {
      try {
        const utterance = new SpeechSynthesisUtterance(text);
        const voice = this.pickVoice(lang);
        if (voice) utterance.voice = voice;
        utterance.lang = voice?.lang || DEFAULT_LOCALE[lang];
        utterance.rate = this.speechRate === 'slow' ? 0.82 : 0.96;
        utterance.onstart = () => this.onSpeakingCallback?.(true);
        utterance.onend = () => this.onSpeakingCallback?.(false);
        utterance.onerror = (e) => {
          if (this.current !== utterance) return;
          // Stopped on purpose, or the voice failed (an online voice without internet, for example)
          if (e.error === 'interrupted' || e.error === 'canceled') this.onSpeakingCallback?.(false);
          else this.showCaptionOnly(text);
        };
        this.current = utterance;
        window.speechSynthesis.resume();
        window.speechSynthesis.speak(this.current);
      } catch {
        // The caption already shows the words
      }
    }, 60);
  }

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        this.audioCtx = new Ctx();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  private playTone(freq: number, duration: number, delay = 0, type: OscillatorType = 'sine', gainVal = 0.12) {
    if (!this.sfxEnabled) return;
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const startTime = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.exponentialRampToValueAtTime(gainVal, startTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  public playSuccess() {
    // Cheerful ascending C-E-G chime
    this.playTone(523.25, 0.16, 0, 'triangle', 0.14);
    this.playTone(659.25, 0.16, 0.12, 'triangle', 0.14);
    this.playTone(783.99, 0.28, 0.24, 'triangle', 0.16);
  }

  public playEncouragement() {
    // Soft warm two-note nudge — never harsh or buzzer-like
    this.playTone(392.0, 0.18, 0, 'sine', 0.09);
    this.playTone(440.0, 0.22, 0.14, 'sine', 0.09);
  }

  public playTap() {
    this.playTone(587.33, 0.08, 0, 'sine', 0.06);
  }

  public playCelebration() {
    const notes = [523.25, 587.33, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.22, idx * 0.1, 'triangle', 0.13);
    });
  }

  public startCalmBackground() {
    if (this.bgMusicInterval !== null || typeof window === 'undefined') return;
    const softChords = [261.63, 329.63, 392.0, 329.63];
    let step = 0;
    this.bgMusicInterval = window.setInterval(() => {
      if (!this.sfxEnabled) return;
      this.playTone(softChords[step % softChords.length], 0.9, 0, 'sine', 0.025);
      step += 1;
    }, 1800);
  }

  public stopCalmBackground() {
    if (this.bgMusicInterval !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgMusicInterval);
      this.bgMusicInterval = null;
    }
  }
}

export const audioService = new AudioService();
