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
import { AppProvider, useApp } from './context/AppContext';

const AppContent: React.FC = () => {
  const { settings } = useAccessibility();
  const { screen, isLoading, selectedCategory } = useApp();

  return (
    <MotionConfig reducedMotion={settings.reducedMotion ? 'always' : 'user'}>
      <div className="min-h-screen flex flex-col">
        <AppHeader />

        <div className="flex-1">
          {isLoading ? (
            <div className="py-24 text-center" role="status">
              <Sunny className="bob w-24 h-24 mx-auto" />
              <p className="mt-4 text-xl font-bold">One moment...</p>
            </div>
          ) : (
            <>
              {screen === 'welcome' && <WelcomeScreen />}
              {screen === 'student_select' && <StudentSelectScreen />}
              {screen === 'student_dashboard' && <StudentDashboard />}
              {screen === 'student_module' && <ModuleWorkspace key={selectedCategory} />}
              {screen === 'student_games' && <GamesScreen />}
              {screen === 'student_rewards' && <RewardsScreen />}
              {screen === 'portal_auth' && <PortalAuthScreen />}
              {screen === 'portal_dashboard' && <PortalDashboard />}
            </>
          )}
        </div>

        <footer className="pt-10 pb-24 md:pb-6 px-4 text-center text-sm text-slate-600">
          BrightSteps, project 25SCP06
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
