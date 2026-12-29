import React, { createContext, useContext, useEffect, useState } from 'react';
import { audioService } from '../services/audioService';
import { dataService } from '../services/dataService';
import { AccessibilitySettings } from '../types/database';

interface AccessibilityContextValue {
  settings: AccessibilitySettings;
  updateSettings: (partial: Partial<AccessibilitySettings>) => void;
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
  const [lastCaption, setLastCaption] = useState<string>("Let's learn together!");
  const [isSettingsOpen, setSettingsOpen] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    audioService.onCaption((caption) => {
      setLastCaption(caption);
    });
    audioService.onSpeaking(setIsSpeaking);
    return audioService.onVoices(setVoices);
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
    root.classList.remove('font-normal', 'font-large', 'font-xlarge');
    root.classList.add(`font-${settings.fontSize}`);

    root.classList.remove('theme-calm', 'theme-warm', 'theme-night', 'theme-high-contrast');
    root.classList.add(`theme-${settings.theme}`);

    if (settings.reducedMotion) {
      root.classList.add('reduced-motion');
    } else {
      root.classList.remove('reduced-motion');
    }
  }, [settings]);

  const updateSettings = (partial: Partial<AccessibilitySettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  };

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
