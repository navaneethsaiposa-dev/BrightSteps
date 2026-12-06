import React from 'react';
import {
  Eye,
  GraduationCap,
  Home,
  Redo2,
  Repeat,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useApp } from '../../context/AppContext';
import { ComfortVoicePanel } from './ComfortVoicePanel';

export const AccessibilityBar: React.FC = () => {
  const {
    settings,
    updateSettings,
    language,
    setLanguage,
    lastCaption,
    speechNotice,
    repeatLast,
    speechSupported,
    isSettingsOpen,
    setSettingsOpen,
  } = useAccessibility();

  const {
    screen,
    setScreen,
    activeStudent,
    currentUser,
    isOffline,
    canUndo,
    canRedo,
    undoLabel,
    redoLabel,
    historyNotice,
    undo,
    redo,
  } = useApp();

  const isPortal = screen === 'portal_auth' || screen === 'portal_dashboard';

  return (
    <>
      <header className="sticky top-0 z-40 bs-surface bg-white/95 backdrop-blur border-b-2 border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2">
          {/* Left: Brand & Home */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setScreen('welcome')}
              className="touch-target flex items-center gap-2.5 px-3 py-1.5 rounded-2xl hover:bg-sky-50 cursor-pointer"
              aria-label="Go to BrightSteps Welcome Screen"
            >
              <img
                src="/icon.svg"
                alt=""
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl shadow-xs"
              />
              <div className="text-left">
                <span className="block font-extrabold text-base sm:text-lg leading-none text-sky-700">
                  BrightSteps
                </span>
                <span className="block text-[11px] font-semibold text-slate-500">
                  Project 25SCP06
                </span>
              </div>
            </button>

            {screen !== 'welcome' && !isPortal && (
              <button
                type="button"
                onClick={() =>
                  setScreen(activeStudent ? 'student_dashboard' : 'student_select')
                }
                className="touch-target px-3 py-2 rounded-2xl bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold text-sm flex items-center gap-1.5 cursor-pointer"
                aria-label="Go to Student Home Dashboard"
              >
                <Home className="w-5 h-5" aria-hidden="true" />
                <span className="hidden sm:inline">Home</span>
              </button>
            )}
          </div>

          {/* Right: Audio, Repeat, Accessibility, Portal Switch */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <label className="sr-only" htmlFor="brightsteps-app-language">App language</label>
            <select id="brightsteps-app-language" value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Choose app language" className="touch-target max-w-[112px] sm:max-w-none px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs sm:text-sm font-bold">
              <option value="en">English</option>
              <option value="te">తెలుగు</option>
              <option value="kn">ಕನ್ನಡ</option>
              <option value="ta">தமிழ்</option>
              <option value="hi">हिन्दी</option>
              <option value="sa">संस्कृतम्</option>
            </select>
            {isOffline && (
              <span
                className="px-2.5 py-1.5 rounded-xl bg-amber-100 text-amber-900 text-xs font-bold flex items-center gap-1"
                role="status"
              >
                <WifiOff className="w-4 h-4" aria-hidden="true" />
                <span className="hidden md:inline">Offline Mode</span>
              </span>
            )}

            <button
              type="button"
              onClick={() => undo()}
              disabled={!canUndo}
              title={undoLabel}
              aria-label={`Undo: ${undoLabel}`}
              className="touch-target px-3 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 font-bold text-sm flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
            >
              <Undo2 className="w-5 h-5" aria-hidden="true" />
              <span className="hidden lg:inline">Undo</span>
            </button>

            <button
              type="button"
              onClick={() => redo()}
              disabled={!canRedo}
              title={redoLabel}
              aria-label={`Redo: ${redoLabel}`}
              className="touch-target px-3 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 font-bold text-sm flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
            >
              <Redo2 className="w-5 h-5" aria-hidden="true" />
              <span className="hidden lg:inline">Redo</span>
            </button>

            <button
              type="button"
              onClick={repeatLast}
              className="touch-target px-3 py-2 rounded-2xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-bold text-sm flex items-center gap-1.5 cursor-pointer"
              aria-label="Repeat last audio instruction"
              title="Repeat audio"
            >
              <Repeat className="w-5 h-5" aria-hidden="true" />
              <span className="hidden md:inline">Repeat Audio</span>
            </button>

            <button
              type="button"
              onClick={() => updateSettings({ audioEnabled: !settings.audioEnabled })}
              className={`touch-target px-3 py-2 rounded-2xl font-bold text-sm flex items-center gap-1.5 cursor-pointer ${
                settings.audioEnabled
                  ? 'bg-sky-600 text-white hover:bg-sky-700'
                  : 'bg-slate-200 text-slate-800 hover:bg-slate-300'
              }`}
              aria-label={settings.audioEnabled ? 'Mute voice audio' : 'Unmute voice audio'}
              aria-pressed={!settings.audioEnabled}
            >
              {settings.audioEnabled ? (
                <Volume2 className="w-5 h-5" aria-hidden="true" />
              ) : (
                <VolumeX className="w-5 h-5" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {settings.audioEnabled ? 'Sound On' : 'Muted'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="touch-target px-3 py-2 rounded-2xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-sm flex items-center gap-1.5 cursor-pointer"
              aria-label="Open accessibility settings"
            >
              <SlidersHorizontal className="w-5 h-5" aria-hidden="true" />
              <span className="hidden md:inline">Accessibility</span>
            </button>

            {!isPortal ? (
              <button
                type="button"
                onClick={() =>
                  setScreen(
                    currentUser && (currentUser.role === 'teacher' || currentUser.role === 'parent')
                      ? 'portal_dashboard'
                      : 'portal_auth'
                  )
                }
                className="touch-target px-3 py-2 rounded-2xl border-2 border-slate-300 hover:bg-slate-100 text-slate-800 font-bold text-sm flex items-center gap-1.5 cursor-pointer"
                aria-label="Open Teacher and Parent Portal"
              >
                <GraduationCap className="w-5 h-5" aria-hidden="true" />
                <span className="hidden sm:inline">Teacher / Parent</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setScreen('student_select')}
                className="touch-target px-3 py-2 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm flex items-center gap-1.5 cursor-pointer"
                aria-label="Switch to Student Learning Portal"
              >
                <Sparkles className="w-5 h-5" aria-hidden="true" />
                <span className="hidden sm:inline">Student Portal</span>
              </button>
            )}
          </div>
        </div>

        {/* Fallback & Live Audio Caption Strip */}
        <div className="bg-slate-50 border-t border-slate-200 px-3 py-1 text-center text-xs sm:text-sm text-slate-700 flex items-center justify-center gap-2">
          <Volume2 className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
          <span className="truncate max-w-3xl font-medium" aria-live="polite">
            {historyNotice ? historyNotice : speechNotice || lastCaption}
            {!speechSupported && !historyNotice && ' (Text guidance active)'}
          </span>
        </div>
      </header>

      {/* Accessibility Settings Modal */}
      {isSettingsOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="a11y-modal-title"
        >
          <div className="bs-surface bg-white rounded-3xl border-2 border-slate-200 max-w-lg w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <Eye className="w-6 h-6 text-sky-600" aria-hidden="true" />
                <h2 id="a11y-modal-title" className="text-xl font-extrabold">
                  Accessibility Settings
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="touch-target p-2 rounded-xl bg-slate-100 hover:bg-slate-200 cursor-pointer"
                aria-label="Close accessibility settings"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-5">
              {/* Text Size */}
              <div>
                <p className="font-bold text-sm mb-2">Text Size</p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'normal', label: 'Normal' },
                      { id: 'large', label: 'Large' },
                      { id: 'xlarge', label: 'Extra Large' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateSettings({ fontSize: opt.id })}
                      className={`touch-target py-3 px-2 rounded-2xl font-bold border-2 cursor-pointer ${
                        settings.fontSize === opt.id
                          ? 'bg-sky-600 text-white border-sky-700'
                          : 'bg-slate-50 text-slate-800 border-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Colour Theme */}
              <div>
                <p className="font-bold text-sm mb-2">Colour Theme</p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'calm', label: 'Calm Blue' },
                      { id: 'warm', label: 'Warm Cream' },
                      { id: 'high-contrast', label: 'High Contrast' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateSettings({ theme: opt.id })}
                      className={`touch-target py-3 px-2 rounded-2xl font-bold border-2 cursor-pointer text-sm ${
                        settings.theme === opt.id
                          ? 'bg-sky-600 text-white border-sky-700'
                          : 'bg-slate-50 text-slate-800 border-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Speech Speed */}
              <div>
                <p className="font-bold text-sm mb-2">Voice Speed</p>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'slow', label: 'Slow & Clear' },
                      { id: 'normal', label: 'Normal Speed' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateSettings({ speechRate: opt.id })}
                      className={`touch-target py-3 px-3 rounded-2xl font-bold border-2 cursor-pointer ${
                        settings.speechRate === opt.id
                          ? 'bg-emerald-600 text-white border-emerald-700'
                          : 'bg-slate-50 text-slate-800 border-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <ComfortVoicePanel />

              {/* Toggles */}
              <div className="space-y-2.5">
                <label className="flex items-center justify-between p-3.5 rounded-2xl border-2 border-slate-200 cursor-pointer">
                  <span className="font-bold text-sm">Voice Narration</span>
                  <input
                    type="checkbox"
                    checked={settings.audioEnabled}
                    onChange={(e) => updateSettings({ audioEnabled: e.target.checked })}
                    className="w-6 h-6 accent-sky-600"
                  />
                </label>

                <label className="flex items-center justify-between p-3.5 rounded-2xl border-2 border-slate-200 cursor-pointer">
                  <span className="font-bold text-sm">Gentle Sound Effects</span>
                  <input
                    type="checkbox"
                    checked={settings.soundEffectsEnabled}
                    onChange={(e) => updateSettings({ soundEffectsEnabled: e.target.checked })}
                    className="w-6 h-6 accent-sky-600"
                  />
                </label>

                <label className="flex items-center justify-between p-3.5 rounded-2xl border-2 border-slate-200 cursor-pointer">
                  <span className="font-bold text-sm">Calm Background Chimes</span>
                  <input
                    type="checkbox"
                    checked={settings.backgroundMusicEnabled}
                    onChange={(e) => updateSettings({ backgroundMusicEnabled: e.target.checked })}
                    className="w-6 h-6 accent-sky-600"
                  />
                </label>

                <label className="flex items-center justify-between p-3.5 rounded-2xl border-2 border-slate-200 cursor-pointer">
                  <span className="font-bold text-sm">Reduced Motion (No Animations)</span>
                  <input
                    type="checkbox"
                    checked={settings.reducedMotion}
                    onChange={(e) => updateSettings({ reducedMotion: e.target.checked })}
                    className="w-6 h-6 accent-sky-600"
                  />
                </label>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="mt-6 w-full touch-target py-3.5 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-lg cursor-pointer"
            >
              Save & Close
            </button>
          </div>
        </div>
      )}
    </>
  );
};
