import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useAccessibility } from '../../context/AccessibilityContext';
import { LANGUAGE_HEADING, LANGUAGES } from '../../i18n';
import { useLanguage } from '../../i18n/useLanguage';

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<{ id: T; label: string }>;
  onChange: (id: T) => void;
}) {
  return (
    <fieldset>
      <legend className="font-bold mb-2">{label}</legend>
      <div className="grid grid-cols-2 gap-2">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={value === o.id}
            onClick={() => onChange(o.id)}
            className={`touch-target px-3 rounded-2xl font-bold border-2 cursor-pointer ${
              value === o.id
                ? 'bg-sky-600 text-white border-sky-600'
                : 'bg-white text-slate-800 border-slate-300'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export const SettingsDialog: React.FC = () => {
  const { settings, updateSettings, setLanguage, voices, speak, setSettingsOpen } = useAccessibility();
  const { t } = useLanguage();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  const toggles = [
    { key: 'audioEnabled', label: t('Read aloud') },
    { key: 'soundEffectsEnabled', label: t('Sound effects') },
    { key: 'backgroundMusicEnabled', label: t('Calm background chimes') },
    { key: 'reducedMotion', label: t('Less movement') },
  ] as const;

  return (
    <dialog
      ref={ref}
      onClose={() => setSettingsOpen(false)}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      aria-labelledby="settings-title"
      className="m-auto w-[min(32rem,calc(100vw-2rem))] max-h-[90vh] rounded-3xl bg-white text-slate-900 p-0 backdrop:bg-black/60"
    >
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <h2 id="settings-title" className="text-2xl font-extrabold">
            {t('Make it easier for me')}
          </h2>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label={t('Close settings')}
            className="touch-target rounded-2xl bg-slate-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* All names, so the way back is always readable */}
        <Choice label={LANGUAGE_HEADING} value={settings.language} options={LANGUAGES} onChange={setLanguage} />
        <Choice
          label={t('Text size')}
          value={settings.fontSize}
          options={[
            { id: 'normal', label: t('Normal') },
            { id: 'large', label: t('Large') },
            { id: 'xlarge', label: t('Extra large') },
          ]}
          onChange={(fontSize) => updateSettings({ fontSize })}
        />
        <Choice
          label={t('Colours')}
          value={settings.theme}
          options={[
            { id: 'calm', label: t('Day') },
            { id: 'warm', label: t('Warm') },
            { id: 'night', label: t('Night') },
            { id: 'high-contrast', label: t('High contrast') },
          ]}
          onChange={(theme) => updateSettings({ theme })}
        />
        <Choice
          label={t('Voice speed')}
          value={settings.speechRate}
          options={[
            { id: 'slow', label: t('Slow') },
            { id: 'normal', label: t('Normal') },
          ]}
          onChange={(speechRate) => updateSettings({ speechRate })}
        />

        {voices.length > 0 || settings.language !== 'en' ? (
          <div>
            <label htmlFor="voice" className="block font-bold mb-2">
              {t('Voice')}
            </label>
            <div className="flex gap-2">
              <select
                id="voice"
                value={voices.some((v) => v.name === settings.voiceName) ? settings.voiceName : ''}
                onChange={(e) => updateSettings({ voiceName: e.target.value })}
                className="touch-target flex-1 min-w-0 px-3 rounded-2xl border-2 border-slate-300"
              >
                <option value="">{settings.language === 'en' ? t('Best voice on this device') : t('BrightSteps voice')}</option>
                {voices.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => speak(t('Hello! I am Sunny. Let us learn together.'), true)}
                className="touch-target px-5 rounded-2xl bg-slate-100 font-bold cursor-pointer"
              >
                {t('Try it')}
              </button>
            </div>
          </div>
        ) : (
          <p className="p-3 rounded-2xl bg-amber-50 text-amber-950">
            {t('This device has no English voice installed, so the words are shown on screen instead.')}
          </p>
        )}

        <div className="divide-y divide-slate-200">
          {toggles.map((t) => (
            <label key={t.key} className="touch-target py-2 flex items-center justify-between font-bold cursor-pointer">
              {t.label}
              <input
                type="checkbox"
                checked={settings[t.key]}
                onChange={(e) => updateSettings({ [t.key]: e.target.checked })}
                className="w-7 h-7 accent-sky-600"
              />
            </label>
          ))}
        </div>
      </div>
    </dialog>
  );
};
