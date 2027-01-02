import React from 'react';
import { MotionConfig } from 'framer-motion';
import { AppHeader } from './components/common/AppHeader';
import { PwaUpdatePrompt } from './components/common/PwaUpdatePrompt';
import { Sunny } from './components/common/Sunny';
import { GamesScreen } from './components/games/GamesScreen';
import { PortalAuthScreen } from './components/portal/PortalAuthScreen';
import { PortalDashboard } from './components/portal/PortalDashboard';
import { ModuleWorkspace } from './components/student/ModuleWorkspace';
import { RewardsScreen } from './components/student/RewardsScreen';
import { StudentDashboard } from './components/student/StudentDashboard';
import { StudentSelectScreen } from './components/student/StudentSelectScreen';
import { WelcomeScreen } from './components/student/WelcomeScreen';
import { AccessibilityProvider, useAccessibility } from './context/AccessibilityContext';
import { useLanguage } from './i18n/useLanguage';
import { AppProvider, useApp } from './context/AppContext';

const AppContent: React.FC = () => {
  const { settings } = useAccessibility();
  const { t } = useLanguage();
  const { screen, isLoading, selectedCategory } = useApp();

  return (
    <MotionConfig reducedMotion={settings.reducedMotion ? 'always' : 'user'}>
      <div className="min-h-screen flex flex-col">
        <AppHeader />

        <div className="flex-1">
          {isLoading ? (
            <div className="py-24 text-center" role="status">
              <Sunny className="bob w-24 h-24 mx-auto" />
              <p className="mt-4 text-xl font-bold">{t('One moment...')}</p>
            </div>
          ) : (
            <>
              {screen === 'welcome' && <WelcomeScreen />}
              {screen === 'student_select' && <StudentSelectScreen />}
              {screen === 'student_dashboard' && <StudentDashboard />}
              {screen === 'student_module' && <ModuleWorkspace key={selectedCategory} />}
              {screen === 'student_games' && <GamesScreen />}
              {screen === 'student_rewards' && <RewardsScreen />}
              {/* The adult pages are in English only */}
              {screen === 'portal_auth' && <div lang="en"><PortalAuthScreen /></div>}
              {screen === 'portal_dashboard' && <div lang="en"><PortalDashboard /></div>}
            </>
          )}
        </div>

        <footer className="pt-10 pb-28 roomy:pb-6 px-4 text-center text-sm text-slate-600">
          BrightSteps, project 25SCP06 ·{' '}
          <a href="/photos/credits.html" target="_blank" rel="noopener" className="underline">
            {t('Photo credits')}
          </a>
        </footer>

        <PwaUpdatePrompt />
      </div>
    </MotionConfig>
  );
};

export function App() {
  return (
    <AccessibilityProvider>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </AccessibilityProvider>
  );
}

export default App;
