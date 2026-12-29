import React from 'react';
import {
  Gamepad2,
  Home,
  LayoutDashboard,
  LogOut,
  Repeat,
  Settings,
  Star,
  UserRound,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { useAccessibility } from '../../context/AccessibilityContext';
import { AppScreen, useApp } from '../../context/AppContext';
import { SettingsDialog } from './SettingsDialog';
import { Sunny } from './Sunny';

const TABS: Array<{ screen: AppScreen; label: string; icon: React.ReactNode; also?: AppScreen }> = [
  { screen: 'student_dashboard', label: 'Learn', icon: <Home />, also: 'student_module' },
  { screen: 'student_games', label: 'Games', icon: <Gamepad2 /> },
  { screen: 'student_rewards', label: 'Rewards', icon: <Star /> },
];

const iconButton =
  'touch-target rounded-2xl flex items-center justify-center gap-2 px-3 font-bold whitespace-nowrap text-slate-700 hover:bg-slate-100 cursor-pointer';

export const AppHeader: React.FC = () => {
  const { settings, updateSettings, lastCaption, repeatLast, isSpeaking, isSettingsOpen, setSettingsOpen } =
    useAccessibility();
  const { screen, setScreen, activeStudent, currentUser, openAuth, signOut, isOffline, historyNotice } =
    useApp();

  const inLearning = TABS.some((t) => t.screen === screen || t.also === screen);
  const isAdult = currentUser && currentUser.role !== 'student';

  const tabs = (
    <>
      {TABS.map((t) => {
        const active = t.screen === screen || t.also === screen;
        return (
          <button
            key={t.screen}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => setScreen(t.screen)}
            className={`touch-target flex-1 md:flex-none px-4 rounded-2xl flex flex-col md:flex-row items-center justify-center md:gap-2 font-bold text-sm md:text-base cursor-pointer [&_svg]:w-6 [&_svg]:h-6 ${
              active ? 'bg-sky-100 text-sky-800' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        );
      })}
    </>
  );

  const caption = historyNotice || (isSpeaking ? lastCaption : '');

  return (
    <>
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setScreen('welcome')}
            aria-label="BrightSteps, start page"
            className="touch-target flex items-center gap-2 cursor-pointer"
          >
            <Sunny className="w-10 h-10" />
            <span className="font-extrabold text-xl text-slate-900 hidden min-[420px]:inline">
              BrightSteps
            </span>
          </button>

          {inLearning && activeStudent && (
            <nav aria-label="Learning" className="hidden md:flex gap-1">
              {tabs}
            </nav>
          )}

          <div className="flex items-center gap-1">
            {isOffline && (
              <span
                role="status"
                title="Your work is saved here and sent when the internet is back"
                className="px-3 py-1.5 rounded-full bg-amber-100 text-amber-900 text-sm font-bold flex items-center gap-1.5"
              >
                <WifiOff className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">Offline</span>
              </span>
            )}
            <button type="button" onClick={repeatLast} className={iconButton} aria-label="Say it again" title="Say it again">
              <Repeat className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ audioEnabled: !settings.audioEnabled })}
              className={iconButton}
              aria-label={settings.audioEnabled ? 'Turn voice off' : 'Turn voice on'}
              title={settings.audioEnabled ? 'Turn voice off' : 'Turn voice on'}
            >
              {settings.audioEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className={iconButton}
              aria-label="Text size, colours and voice"
              title="Text size, colours and voice"
            >
              <Settings className="w-5 h-5" />
            </button>
            {isAdult && screen !== 'portal_dashboard' && (
              <button type="button" onClick={() => setScreen('portal_dashboard')} className={iconButton} aria-label="My portal">
                <LayoutDashboard className="w-5 h-5" />
                <span className="hidden xl:inline">My portal</span>
              </button>
            )}
            {currentUser ? (
              <button type="button" onClick={signOut} className={iconButton} aria-label="Sign out">
                <LogOut className="w-5 h-5" />
                <span className="hidden xl:inline">Sign out</span>
              </button>
            ) : (
              screen !== 'portal_auth' && (
                <button type="button" onClick={() => openAuth('family')} className={iconButton} aria-label="Sign in">
                  <UserRound className="w-5 h-5" />
                  <span className="hidden sm:inline">Sign in</span>
                </button>
              )
            )}
          </div>
        </div>
      </header>

      {/* What Sunny is saying, for anyone who cannot hear it */}
      <div aria-live="polite" className="fixed inset-x-0 bottom-20 md:bottom-5 z-40 flex justify-center px-4 pointer-events-none">
        {caption && (
          <p className="max-w-xl px-5 py-3 rounded-2xl bg-slate-900 text-white font-bold text-center shadow-lg">
            {caption}
          </p>
        )}
      </div>

      {inLearning && activeStudent && (
        <nav
          aria-label="Learning"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 px-2 py-1.5 flex gap-1"
        >
          {tabs}
        </nav>
      )}

      {isSettingsOpen && <SettingsDialog />}
    </>
  );
};
