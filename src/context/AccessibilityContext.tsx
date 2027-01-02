import React, { createContext, useContext, useEffect, useState } from 'react';
import { Language, translate } from '../i18n';
import { audioService } from '../services/audioService';
import { dataService } from '../services/dataService';
import { AccessibilitySettings } from '../types/database';

interface AccessibilityContextValue {
  settings: AccessibilitySettings;
  updateSettings: (partial: Partial<AccessibilitySettings>) => void;
  /** Changes the language and says hello in it. */
  setLanguage: (language: Language) => void;
  lastCaption: string;
  speak: (text: string, force?: boolean) => void;
  repeatLast: () => void;
  speechSupported: boolean;
  isSpeaking: boolean;
  voices: SpeechSynthesisVoice[];
  isSettingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
}

const AccessibilityContext = createContext<AccessibilityContextValue | undefined>(undefined);

export function AccessibilityProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AccessibilitySettings>(() =>
    dataService.getAccessibilitySettings()
  );
  const [lastCaption, setLastCaption] = useState<string>(() =>
    translate(settings.language, "Let's learn together!")
  );
  const [isSettingsOpen, setSettingsOpen] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [allVoices, setAllVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    audioService.onCaption((caption) => {
      setLastCaption(caption);
    });
    audioService.onSpeaking(setIsSpeaking);
    return audioService.onVoices(setAllVoices);
  }, []);

  useEffect(() => {
    dataService.saveAccessibilitySettings(settings);
    audioService.setSettings({
      audioEnabled: settings.audioEnabled,
      soundEffectsEnabled: settings.soundEffectsEnabled,
      speechRate: settings.speechRate,
      voiceName: settings.voiceName || '',
      backgroundMusicEnabled: settings.backgroundMusicEnabled,
    });

    const root = document.documentElement;
    root.lang = settings.language;
    root.classList.remove('font-normal', 'font-large', 'font-xlarge');
    root.classList.add(`font-${settings.fontSize}`);

    root.classList.remove('theme-calm', 'theme-warm', 'theme-night', 'theme-high-contrast');
    root.classList.add(`theme-${settings.theme}`);

    if (settings.reducedMotion) {
      root.classList.add('reduced-motion');
    } else {
      root.classList.remove('reduced-motion');
    }

    // Measured in text widths, so large letters on a laptop get the bottom tab bar too
    const fit = () =>
      root.classList.toggle('roomy', window.innerWidth / parseFloat(getComputedStyle(root).fontSize) >= 61);
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [settings]);

  useEffect(() => {
    if (settings.audioEnabled) audioService.prepare(settings.language);
  }, [settings.language, settings.audioEnabled]);

  const updateSettings = (partial: Partial<AccessibilitySettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  };

  const setLanguage = (language: Language) => {
    updateSettings({ language });
    audioService.speak(translate(language, 'Hello! I am Sunny. Let us learn together.'));
  };

  const voices = allVoices.filter((v) => v.lang.toLowerCase().startsWith(settings.language));

  const speak = (text: string, force = false) => {
    audioService.speak(text, { force });
  };

  const repeatLast = () => {
    if (lastCaption) {
      audioService.speak(lastCaption, { force: true });
    }
  };

  return (
    <AccessibilityContext.Provider
      value={{
        settings,
        updateSettings,
        setLanguage,
        lastCaption,
        speak,
        repeatLast,
        speechSupported: audioService.isSpeechSupported() && voices.length > 0,
        isSpeaking,
        voices,
        isSettingsOpen,
        setSettingsOpen,
      }}
    >
      {children}
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility() {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) {
    throw new Error('useAccessibility must be used within AccessibilityProvider');
  }
  return ctx;
}
