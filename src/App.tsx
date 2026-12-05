import React from 'react';
import { MotionConfig } from 'framer-motion';
import { AccessibilityBar } from './components/common/AccessibilityBar';
import { PwaUpdatePrompt } from './components/common/PwaUpdatePrompt';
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
  const { screen, isLoading } = useApp();

  return (
    <MotionConfig reducedMotion={settings.reducedMotion ? 'always' : 'user'}>
      <div className="bs-page min-h-screen flex flex-col">
        <AccessibilityBar />

        <div className="flex-1">
          {isLoading ? (
            <div className="max-w-3xl mx-auto p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-full border-4 border-sky-600 border-t-transparent animate-spin mx-auto" />
              <p className="text-lg font-extrabold text-slate-700">
                Loading BrightSteps...
              </p>
            </div>
          ) : (
            <>
              {screen === 'welcome' && <WelcomeScreen />}
              {screen === 'student_select' && <StudentSelectScreen />}
              {screen === 'student_dashboard' && <StudentDashboard />}
              {screen === 'student_module' && <ModuleWorkspace />}
              {screen === 'student_rewards' && <RewardsScreen />}
              {screen === 'portal_auth' && <PortalAuthScreen />}
              {screen === 'portal_dashboard' && <PortalDashboard />}
            </>
          )}
        </div>

        <footer className="py-4 px-4 text-center text-xs font-semibold text-slate-500 border-t border-slate-200 bs-surface bg-white/70">
          BrightSteps • Interactive Computer-Based Learning Tool (Project ID: 25SCP06) • Self-Paced & Accessible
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
