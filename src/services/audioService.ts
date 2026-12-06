// Cross-browser speech synthesis with voice-list readiness and visible failure feedback.
class AudioService {
  private audioCtx: AudioContext | null = null;
  private speechEnabled = true;
  private sfxEnabled = true;
  private speechRate: 'slow' | 'normal' = 'slow';
  private speechVoiceURI = localStorage.getItem('bs_voice_uri') || '';
  private speechLanguage = localStorage.getItem('bs_voice_language') || 'en-IN';
  private bgMusicInterval: number | null = null;
  private onCaptionCallback: ((text: string) => void) | null = null;
  private onSpeechStatusCallback: ((message: string) => void) | null = null;

  public setSettings(opts: {
    audioEnabled: boolean;
    soundEffectsEnabled: boolean;
    speechRate: 'slow' | 'normal';
    backgroundMusicEnabled: boolean;
  }) {
    this.speechEnabled = opts.audioEnabled;
    this.sfxEnabled = opts.soundEffectsEnabled;
    this.speechRate = opts.speechRate;
    if (!opts.audioEnabled) this.stopSpeech();
    if (opts.backgroundMusicEnabled) this.startCalmBackground();
    else this.stopCalmBackground();
  }

  public setSpeechVoice(voiceURI: string, language: string) {
    this.speechVoiceURI = voiceURI;
    this.speechLanguage = language;
  }

  public onCaption(cb: (text: string) => void) {
    this.onCaptionCallback = cb;
  }

  public onSpeechStatus(cb: (message: string) => void) {
    this.onSpeechStatusCallback = cb;
  }

  public updateCaption(text: string) {
    this.onCaptionCallback?.(text);
  }

  private setSpeechStatus(message: string) {
    this.onSpeechStatusCallback?.(message);
  }

  public isSpeechSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  public stopSpeech() {
    if (!this.isSpeechSupported()) return;
    try { window.speechSynthesis.cancel(); } catch { /* Ignore browser quirks */ }
  }

  private async loadVoices(): Promise<SpeechSynthesisVoice[]> {
    const synth = window.speechSynthesis;
    let voices = synth.getVoices();
    if (voices.length) return voices;

    // Chrome may populate its voice list asynchronously after the first call.
    voices = await new Promise<SpeechSynthesisVoice[]>((resolve) => {
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        window.clearTimeout(timer);
        synth.removeEventListener('voiceschanged', finish);
        resolve(synth.getVoices());
      };
      const timer = window.setTimeout(finish, 1500);
      synth.addEventListener('voiceschanged', finish, { once: true });
    });
    return voices;
  }

  private languageName(locale: string): string {
    const names: Record<string, string> = {
      'te-IN': 'Telugu', 'kn-IN': 'Kannada', 'ta-IN': 'Tamil',
      'hi-IN': 'Hindi', 'sa-IN': 'Sanskrit', 'en-IN': 'English',
    };
    return names[locale] || locale;
  }

  public speak(text: string, options?: { force?: boolean }) {
    if (!text) return;
    this.updateCaption(text);
    if (!this.speechEnabled && !options?.force) return;
    if (!this.isSpeechSupported()) {
      this.setSpeechStatus('Speech is not supported by this browser.');
      return;
    }
    void this.speakNative(text);
  }

  private async speakNative(text: string) {
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const voices = await this.loadVoices();
      const locale = this.speechLanguage.toLowerCase();
      const primaryLanguage = locale.split('-')[0];
      const selectedVoice =
        voices.find((voice) => voice.voiceURI === this.speechVoiceURI) ||
        voices.find((voice) => voice.lang.toLowerCase() === locale) ||
        voices.find((voice) => voice.lang.toLowerCase().split('-')[0] === primaryLanguage);

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = this.speechLanguage;
      if (selectedVoice) {
        utterance.voice = selectedVoice;
        this.setSpeechStatus('');
      } else {
        this.setSpeechStatus(`No installed ${this.languageName(this.speechLanguage)} voice was found. Trying the browser's speech engine.`);
      }
      utterance.rate = this.speechRate === 'slow' ? 0.82 : 0.96;
      utterance.pitch = 1.05;
      utterance.volume = 1;
      utterance.onstart = () => this.setSpeechStatus('');
      utterance.onend = () => this.setSpeechStatus('');
      utterance.onerror = (event) => {
        if (event.error === 'canceled' || event.error === 'interrupted') return;
        this.setSpeechStatus(
          event.error === 'language-unavailable'
            ? `This device has no ${this.languageName(this.speechLanguage)} speech engine. Install its voice pack or enable BrightSteps cloud speech.`
            : `Speech playback failed (${event.error}). Try the voice preview again.`
        );
      };
      synth.speak(utterance);
    } catch {
      this.setSpeechStatus('The device speech engine could not start.');
    }
  }

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const Ctx = window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) this.audioCtx = new Ctx();
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') this.audioCtx.resume().catch(() => {});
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
    this.playTone(523.25, 0.16, 0, 'triangle', 0.14);
    this.playTone(659.25, 0.16, 0.12, 'triangle', 0.14);
    this.playTone(783.99, 0.28, 0.24, 'triangle', 0.16);
  }
  public playEncouragement() {
    this.playTone(392.0, 0.18, 0, 'sine', 0.09);
    this.playTone(440.0, 0.22, 0.14, 'sine', 0.09);
  }
  public playTap() { this.playTone(587.33, 0.08, 0, 'sine', 0.06); }
  public playCelebration() {
    [523.25, 587.33, 659.25, 783.99, 1046.5].forEach((note, index) => {
      this.playTone(note, 0.22, index * 0.1, 'triangle', 0.13);
    });
  }
  public startCalmBackground() {
    if (this.bgMusicInterval !== null || typeof window === 'undefined') return;
    const notes = [261.63, 329.63, 392.0, 329.63];
    let step = 0;
    this.bgMusicInterval = window.setInterval(() => {
      if (!this.sfxEnabled) return;
      this.playTone(notes[step % notes.length], 0.9, 0, 'sine', 0.025);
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
