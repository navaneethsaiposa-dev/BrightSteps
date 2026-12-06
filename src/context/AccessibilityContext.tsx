import React, { createContext, useContext, useEffect, useState } from 'react';
import { audioService } from '../services/audioService';
import { dataService } from '../services/dataService';
import { AccessibilitySettings } from '../types/database';
import { installDocumentTranslation, translateBatch } from '../services/translationService';

interface AccessibilityContextValue {
  settings: AccessibilitySettings;
  updateSettings: (partial: Partial<AccessibilitySettings>) => void;
  lastCaption: string;
  speak: (text: string, force?: boolean) => void;
  repeatLast: () => void;
  speechSupported: boolean;
  isSettingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
  language: string;
  setLanguage: (language: string) => void;
}

const AccessibilityContext = createContext<AccessibilityContextValue | undefined>(undefined);
const LANGUAGE_LOCALES: Record<string, string> = {
  en: 'en-IN', te: 'te-IN', kn: 'kn-IN', ta: 'ta-IN', hi: 'hi-IN', sa: 'sa-IN',
};

export function AccessibilityProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AccessibilitySettings>(() =>
    dataService.getAccessibilitySettings()
  );
  const [language, setLanguageState] = useState(() => localStorage.getItem('bs_app_language') || 'en');
  const [lastCaption, setLastCaption] = useState<string>("Let's learn together!");
  const [isSettingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    audioService.onCaption((caption) => setLastCaption(caption));
  }, []);

  useEffect(() => {
    dataService.saveAccessibilitySettings(settings);
    audioService.setSettings({
      audioEnabled: settings.audioEnabled,
      soundEffectsEnabled: settings.soundEffectsEnabled,
      speechRate: settings.speechRate,
      backgroundMusicEnabled: settings.backgroundMusicEnabled,
    });
    const root = document.documentElement;
    root.classList.remove('font-normal', 'font-large', 'font-xlarge');
    root.classList.add(`font-${settings.fontSize}`);
    root.classList.remove('theme-calm', 'theme-warm', 'theme-high-contrast');
    root.classList.add(`theme-${settings.theme}`);
    root.classList.toggle('reduced-motion', settings.reducedMotion);
  }, [settings]);

  useEffect(() => {
    document.documentElement.lang = LANGUAGE_LOCALES[language] || 'en-IN';
    audioService.setSpeechVoice('', LANGUAGE_LOCALES[language] || 'en-IN');
    return installDocumentTranslation(language);
  }, [language]);

  const updateSettings = (partial: Partial<AccessibilitySettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  };

  const setLanguage = (nextLanguage: string) => {
    if (!Object.prototype.hasOwnProperty.call(LANGUAGE_LOCALES, nextLanguage)) return;
    setLanguageState(nextLanguage);
    localStorage.setItem('bs_app_language', nextLanguage);
    const locale = LANGUAGE_LOCALES[nextLanguage];
    audioService.setSpeechVoice('', locale);
    localStorage.setItem('bs_voice_language', locale);
    localStorage.removeItem('bs_voice_uri');
  };

  const speak = (text: string, force = false) => {
    if (language === 'en') {
      audioService.speak(text, { force });
      return;
    }
    void translateBatch([text], language)
      .then(([translated]) => audioService.speak(translated || text, { force }))
      .catch(() => audioService.speak(text, { force }));
  };
  const repeatLast = () => {
    if (lastCaption) audioService.speak(lastCaption, { force: true });
  };

  return (
    <AccessibilityContext.Provider value={{
      settings, updateSettings, lastCaption, speak, repeatLast,
      speechSupported: audioService.isSpeechSupported(),
      isSettingsOpen, setSettingsOpen, language, setLanguage,
    }}>
      {children}
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility() {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) throw new Error('useAccessibility must be used within AccessibilityProvider');
  return ctx;
}
