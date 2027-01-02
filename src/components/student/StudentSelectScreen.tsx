import React from 'react';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../i18n/useLanguage';
import { MascotBanner } from '../common/MascotBanner';
import { Picture } from '../common/VisualIllustration';

export const StudentSelectScreen: React.FC = () => {
  const { students, rewards, currentUser, selectActiveStudent, setScreen, openAuth } = useApp();
  const { speak } = useAccessibility();
  const { t } = useLanguage();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <MascotBanner
        message={students.length > 0 ? t('Who is learning today? Tap your picture.') : t('Hello! Let’s sign you in first.')}
      />

      {students.length > 0 ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {students.map((student) => (
            <button
              key={student.id}
              type="button"
              onClick={() => {
                selectActiveStudent(student.id);
                speak(t('Hello {name}!', { name: student.name }));
                setScreen('student_dashboard');
              }}
              className="panel p-6 flex flex-col items-center text-center gap-3 cursor-pointer transition-transform hover:-translate-y-1"
            >
              <Picture name={student.avatar === 'star' ? 'ui_star' : student.avatar} className="w-24 h-24 sm:w-32 sm:h-32" />
              <span className="text-2xl font-extrabold leading-tight">{student.name}</span>
              <span className="flex items-center gap-1.5 font-bold text-slate-600">
                <Picture name="ui_star" className="w-5 h-5" />
                {rewards.filter((r) => r.student_id === student.id).length}
              </span>
            </button>
          ))}
        </div>
      ) : currentUser ? (
        <div className="panel p-8 text-center space-y-4">
          <p className="text-lg">
            {currentUser.role === 'parent'
              ? t('No child is linked to your account yet. Your child registers as a student and names you as the parent.')
              : t('No students yet. Add one, or ask the admin to give you students.')}
          </p>
          <button type="button" onClick={() => setScreen('portal_dashboard')} className="btn-step px-7">
            {t('Open my portal')}
          </button>
        </div>
      ) : (
        <div className="panel p-8 text-center">
          <button type="button" onClick={() => openAuth('family')} className="btn-step btn-sun px-8 text-xl">
            {t('Sign in or register')}
          </button>
        </div>
      )}
    </div>
  );
};
