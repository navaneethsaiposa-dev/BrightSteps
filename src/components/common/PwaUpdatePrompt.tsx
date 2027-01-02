import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, X } from 'lucide-react';
import { useLanguage } from '../../i18n/useLanguage';
import { useRegisterSW } from 'virtual:pwa-register/react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const PwaUpdatePrompt: React.FC = () => {
  const { t } = useLanguage();
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissedInstall, setDismissedInstall] = useState(false);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW();

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const res = await installPrompt.userChoice;
    if (res.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  if (!needRefresh && !offlineReady && (!installPrompt || dismissedInstall)) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 left-4 sm:left-auto z-50 max-w-md space-y-2">
      {needRefresh && (
        <div className="bg-sky-900 text-white rounded-2xl p-4 shadow-xl flex items-center justify-between gap-3">
          <p className="text-sm font-bold">{t('A new version of BrightSteps is ready!')}</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => updateServiceWorker(true)}
              className="px-3 py-1.5 rounded-xl bg-amber-400 text-slate-900 font-extrabold text-xs flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> {t('Update')}
            </button>
            <button
              type="button"
              onClick={() => setNeedRefresh(false)}
              className="p-1.5 rounded-lg hover:bg-sky-800 cursor-pointer"
              aria-label={t('Close update notice')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {offlineReady && !needRefresh && (
        <div className="bg-emerald-800 text-white rounded-2xl p-3.5 shadow-lg flex items-center justify-between gap-3">
          <p className="text-xs sm:text-sm font-bold">
            {t('BrightSteps is cached for offline learning!')}
          </p>
          <button
            type="button"
            onClick={() => setOfflineReady(false)}
            className="p-1 rounded-lg hover:bg-emerald-700 cursor-pointer"
            aria-label={t('Dismiss offline notice')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {installPrompt && !dismissedInstall && (
        <div className="bg-white border-2 border-sky-300 text-slate-900 rounded-2xl p-3.5 shadow-lg flex items-center justify-between gap-3">
          <p className="text-xs sm:text-sm font-bold">
            {t('Install BrightSteps app for quick access')}
          </p>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleInstall}
              className="px-3 py-1.5 rounded-xl bg-sky-600 text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> {t('Install')}
            </button>
            <button
              type="button"
              onClick={() => setDismissedInstall(true)}
              className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              aria-label={t('Dismiss install prompt')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
