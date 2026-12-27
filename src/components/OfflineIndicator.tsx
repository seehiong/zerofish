import React from 'react';
import { WifiOff } from 'lucide-react';
import { getTranslations } from '../game/i18n';
import { Language } from '../game/types';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface OfflineIndicatorProps {
  language: Language;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ language }) => {
  const isOnline = useOnlineStatus();
  const t = getTranslations(language);

  if (isOnline) return null;

  return (
    <div
      className="fixed bottom-12 left-3 z-30 inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 px-3 py-1.5 text-xs font-semibold text-amber-200 shadow-lg pointer-events-none"
      style={{ backgroundColor: 'rgba(7, 21, 32, 0.94)' }}
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>{t.offlineBadge}</span>
    </div>
  );
};
