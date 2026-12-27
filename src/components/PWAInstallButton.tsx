import React, { useState } from 'react';
import { Download, Share, Smartphone } from 'lucide-react';
import { getTranslations } from '../game/i18n';
import { Language } from '../game/types';
import { ReefDialog, ReefKey } from './ReefUi';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  language: Language;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ language }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const t = getTranslations(language);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <ReefKey
        tone="quiet"
        onClick={() => void install()}
      >
        <Download className="w-5 h-5" />
        <span>{t.installApp}</span>
      </ReefKey>
    );
  }

  if (isIOS) {
    return (
      <>
        <ReefKey
          tone="quiet"
          onClick={() => setShowIOSGuide(true)}
        >
          <Smartphone className="w-5 h-5" />
          <span>{t.installIOS}</span>
        </ReefKey>

        {showIOSGuide && (
          <ReefDialog>
              <div className="flex items-center gap-2 text-teal-300">
                <Share className="w-6 h-6 shrink-0" />
                <h3 className="font-display text-2xl font-bold text-slate-50">{t.iosInstallTitle}</h3>
              </div>
              <ol className="space-y-2 text-lg text-left text-slate-100 leading-relaxed list-decimal list-inside">
                <li>{t.iosInstallStep1}</li>
                <li>{t.iosInstallStep2}</li>
                <li>{t.iosInstallStep3}</li>
              </ol>
              <ReefKey
                tone="brass"
                onClick={() => setShowIOSGuide(false)}
                className="w-full"
              >
                {t.close}
              </ReefKey>
          </ReefDialog>
        )}
      </>
    );
  }

  return null;
};
