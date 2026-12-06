import React, { createContext, useContext, useEffect, useState } from 'react';
import { audioService } from '../services/audioService';
import { dataService } from '../services/dataService';
import { AccessibilitySettings } from '../types/database';
import { installDocumentTranslation, translateBatch } from '../services/translationService';
import { speakWithCloud, stopCloudSpeech } from '../services/speechService';

interface AccessibilityContextValue {
  settings: AccessibilitySettings;
  updateSettings: (partial: Partial<AccessibilitySettings>) => void;
  lastCaption: string;
  speechNotice: string;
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
const CLOUD_SPEECH_LANGUAGES = new Set(['te', 'kn', 'ta', 'hi']);

export function AccessibilityProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AccessibilitySettings>(() =>
    dataService.getAccessibilitySettings()
  );
  const [language, setLanguageState] = useState(() => localStorage.getItem('bs_app_language') || 'en');
  const [lastCaption, setLastCaption] = useState<string>("Let's learn together!");
  const [speechNotice, setSpeechNotice] = useState('');
  const [isSettingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    audioService.onCaption(setLastCaption);
    audioService.onSpeechStatus(setSpeechNotice);
  }, []);

  useEffect(() => {
    dataService.saveAccessibilitySettings(settings);
    audioService.setSettings({
      audioEnabled: settings.audioEnabled,
      soundEffectsEnabled: settings.soundEffectsEnabled,
      speechRate: settings.speechRate,
      backgroundMusicEnabled: settings.backgroundMusicEnabled,
    });
    if (!settings.audioEnabled) stopCloudSpeech();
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
    setSpeechNotice('');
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

  const playTranslated = async (text: string, force: boolean, alreadyTranslated = false) => {
    if (!text || (!settings.audioEnabled && !force)) return;
    let speechText = text;
    if (!alreadyTranslated) {
      try {
        const [translated] = await translateBatch([text], language);
        speechText = translated || text;
      } catch {
        setSpeechNotice('Translation is unavailable. Speaking the original English text instead.');
        audioService.setSpeechVoice('', 'en-IN');
        audioService.speak(text, { force });
        return;
      }
    }
    audioService.updateCaption(speechText);
    if (CLOUD_SPEECH_LANGUAGES.has(language)) {
      try {
        if (await speakWithCloud(speechText, language)) {
          setSpeechNotice('');
          return;
        }
      } catch {
        setSpeechNotice('Cloud speech is not configured or could not connect. Trying a device voice.');
      }
    }
    audioService.setSpeechVoice('', LANGUAGE_LOCALES[language] || 'en-IN');
    audioService.speak(speechText, { force });
  };

  const speak = (text: string, force = false) => {
    if (language === 'en') {
      audioService.setSpeechVoice('', 'en-IN');
      audioService.speak(text, { force });
      return;
    }
    void playTranslated(text, force);
  };

  const repeatLast = () => {
    if (!lastCaption || (!settings.audioEnabled)) return;
    if (language === 'en' || language === 'sa') {
      audioService.speak(lastCaption, { force: true });
      return;
    }
    void playTranslated(lastCaption, true, true);
  };

  return (
    <AccessibilityContext.Provider value={{
      settings, updateSettings, lastCaption, speechNotice, speak, repeatLast,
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
