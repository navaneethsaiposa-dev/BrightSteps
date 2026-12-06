// Cross-browser Web Speech API + gentle Web Audio API sound synthesis
// Works across Chrome, Edge, Firefox, and Safari with safe fallbacks.

class AudioService {
  private audioCtx: AudioContext | null = null;
  private speechEnabled = true;
  private sfxEnabled = true;
  private speechRate: 'slow' | 'normal' = 'slow';
  private speechVoiceURI = localStorage.getItem('bs_voice_uri') || '';
  private speechLanguage = localStorage.getItem('bs_voice_language') || 'en-IN';
  private bgMusicInterval: number | null = null;
  private onCaptionCallback: ((text: string) => void) | null = null;

  public setSettings(opts: {
    audioEnabled: boolean;
    soundEffectsEnabled: boolean;
    speechRate: 'slow' | 'normal';
    backgroundMusicEnabled: boolean;
  }) {
    this.speechEnabled = opts.audioEnabled;
    this.sfxEnabled = opts.soundEffectsEnabled;
    this.speechRate = opts.speechRate;
    if (!opts.audioEnabled) {
      this.stopSpeech();
    }
    if (opts.backgroundMusicEnabled) {
      this.startCalmBackground();
    } else {
      this.stopCalmBackground();
    }
  }

  public setSpeechVoice(voiceURI: string, language: string) {
    this.speechVoiceURI = voiceURI;
    this.speechLanguage = language;
  }

  public onCaption(cb: (text: string) => void) {
    this.onCaptionCallback = cb;
  }

  public isSpeechSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  public stopSpeech() {
    if (this.isSpeechSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser quirks
      }
    }
  }

  public speak(text: string, options?: { force?: boolean }) {
    if (!text) return;
    if (this.onCaptionCallback) {
      this.onCaptionCallback(text);
    }
    if (!this.speechEnabled && !options?.force) return;
    if (!this.isSpeechSupported()) return;

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = this.speechLanguage;
      const selectedVoice = window.speechSynthesis.getVoices().find(v => v.voiceURI === this.speechVoiceURI);
      if (selectedVoice) utterance.voice = selectedVoice;
      utterance.rate = this.speechRate === 'slow' ? 0.82 : 0.96;
      utterance.pitch = 1.05;
      utterance.volume = 1;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Safe fallback: visual caption already updated
    }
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
