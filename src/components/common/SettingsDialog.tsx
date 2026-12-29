import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useAccessibility } from '../../context/AccessibilityContext';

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
  const { settings, updateSettings, voices, speak, setSettingsOpen } = useAccessibility();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  const toggles = [
    { key: 'audioEnabled', label: 'Read aloud' },
    { key: 'soundEffectsEnabled', label: 'Sound effects' },
    { key: 'backgroundMusicEnabled', label: 'Calm background chimes' },
    { key: 'reducedMotion', label: 'Less movement' },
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
            Make it easier for me
          </h2>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label="Close settings"
            className="touch-target rounded-2xl bg-slate-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <Choice
          label="Text size"
          value={settings.fontSize}
          options={[
            { id: 'normal', label: 'Normal' },
            { id: 'large', label: 'Large' },
            { id: 'xlarge', label: 'Extra large' },
          ]}
          onChange={(fontSize) => updateSettings({ fontSize })}
        />
        <Choice
          label="Colours"
          value={settings.theme}
          options={[
            { id: 'calm', label: 'Day' },
            { id: 'warm', label: 'Warm' },
            { id: 'night', label: 'Night' },
            { id: 'high-contrast', label: 'High contrast' },
          ]}
          onChange={(theme) => updateSettings({ theme })}
        />
        <Choice
          label="Voice speed"
          value={settings.speechRate}
          options={[
            { id: 'slow', label: 'Slow' },
            { id: 'normal', label: 'Normal' },
          ]}
          onChange={(speechRate) => updateSettings({ speechRate })}
        />

        {voices.length > 0 ? (
          <div>
            <label htmlFor="voice" className="block font-bold mb-2">
              Voice
            </label>
            <div className="flex gap-2">
              <select
                id="voice"
                value={settings.voiceName || ''}
                onChange={(e) => updateSettings({ voiceName: e.target.value })}
                className="touch-target flex-1 min-w-0 px-3 rounded-2xl border-2 border-slate-300"
              >
                <option value="">Best voice on this device</option>
                {voices.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => speak('Hello! I am Sunny. Let us learn together.', true)}
                className="touch-target px-5 rounded-2xl bg-slate-100 font-bold cursor-pointer"
              >
                Try it
              </button>
            </div>
          </div>
        ) : (
          <p className="p-3 rounded-2xl bg-amber-50 text-amber-950">
            This device has no English voice installed, so the words are shown on screen instead.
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
