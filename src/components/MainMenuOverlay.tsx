import React, { useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, Calendar, CheckCircle2, Hash, Infinity as InfinityIcon, Play, Trophy } from 'lucide-react';
import {
  getLocalizedPieceLabel,
  getLocalizedRuleLabel,
  getTranslations,
} from '../game/i18n';
import { getEffectiveFishSpeed, getLevelConfig, getRuleFormula, getTodayDateKey, MAX_LEVEL } from '../game/levels';
import { Language, MovementMode, PaceMode, SavedProgress } from '../game/types';
import { ChessPieceGlyph } from './ChessPieceGlyph';
import { PWAInstallButton } from './PWAInstallButton';
import { LanguageSwitch, ReefKey, ReefSwitch } from './ReefUi';

interface MainMenuOverlayProps {
  progress: SavedProgress;
  movementMode: MovementMode;
  paceMode: PaceMode;
  language: Language;
  onMovementModeChange: (mode: MovementMode) => void;
  onPaceModeChange: (mode: PaceMode) => void;
  onLanguageChange: (lang: Language) => void;
  onStartLevel: (level: number) => void;
  onStartDaily: () => void;
  onStartEndless: () => void;
}

type MenuView = 'main' | 'jump' | 'rules';

export const MainMenuOverlay: React.FC<MainMenuOverlayProps> = ({
  progress,
  movementMode,
  paceMode,
  language,
  onMovementModeChange,
  onPaceModeChange,
  onLanguageChange,
  onStartLevel,
  onStartDaily,
  onStartEndless,
}) => {
  const defaultLevel = progress.lastLevel || 1;
  const [view, setView] = useState<MenuView>('main');
  const [levelInput, setLevelInput] = useState<string>(String(defaultLevel));
  const t = getTranslations(language);

  const todayKey = useMemo(() => getTodayDateKey(), []);
  const dailyClearedToday = progress.dailyCompletedDates.includes(todayKey);

  const parsedJumpLevel = useMemo(() => {
    const n = parseInt(levelInput, 10);
    if (Number.isNaN(n)) return defaultLevel;
    return Math.max(1, Math.min(MAX_LEVEL, n));
  }, [levelInput, defaultLevel]);

  const jumpConfig = useMemo(() => getLevelConfig(parsedJumpLevel), [parsedJumpLevel]);

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStartLevel(parsedJumpLevel);
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-auto">
      {view === 'main' && (
        // No card: the title and the keys stand in the scene, with the core between them.
        <div className="h-full overflow-y-auto flex flex-col justify-between gap-4 pt-[var(--edge-top)] pb-[calc(var(--edge-bottom)+0.25rem)] px-4 [@media(orientation:landscape)_and_(max-height:560px)]:flex-row [@media(orientation:landscape)_and_(max-height:560px)]:items-center [@media(orientation:landscape)_and_(max-height:560px)]:gap-4">
          <header className="flex-1 text-center">
            <div className="flex justify-end">
              <LanguageSwitch language={language} onChange={onLanguageChange} />
            </div>
            <h1 className="reef-title mt-2 font-display text-6xl sm:text-7xl [@media(orientation:landscape)_and_(max-height:560px)]:text-5xl font-extrabold leading-none">ZeroFish</h1>
            <p className="reef-on-scene mt-4 font-display text-lg font-semibold text-slate-50">
              {t.subtitle(progress.clearedLevels.length, MAX_LEVEL)}
            </p>
            <p className="reef-on-scene mt-1 flex flex-wrap items-center justify-center gap-x-4 font-display text-lg font-bold text-amber-200">
              <span className="inline-flex items-center gap-1.5">
                <Trophy className="w-5 h-5 shrink-0" />
                {t.totalScoreLabel} {progress.totalScore.toLocaleString()}
              </span>
              {progress.bestRunScore > 0 && (
                <span>
                  {t.bestRunLabel} {progress.bestRunScore.toLocaleString()}
                </span>
              )}
            </p>
          </header>

          <div className="w-full max-w-md mx-auto [@media(orientation:landscape)_and_(max-height:560px)]:mx-0 [@media(orientation:landscape)_and_(max-height:560px)]:flex-[1.35] flex flex-col gap-3.5">
            <ReefKey tone="brass" onClick={() => onStartLevel(defaultLevel)} className="w-full min-h-16! text-2xl!">
              <Play className="w-6 h-6 fill-current" />
              {defaultLevel > 1 ? t.continueLevel(defaultLevel) : t.playLevel(defaultLevel)}
            </ReefKey>

            <div className="grid grid-cols-2 gap-x-3 gap-y-3.5">
              <ReefKey onClick={onStartDaily} className="flex-col gap-0! px-1! py-1.5">
                <span className="inline-flex items-center gap-1.5 text-base md:text-lg whitespace-nowrap">
                  {dailyClearedToday ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <Calendar className="w-5 h-5 shrink-0" />}
                  {t.dailyChallenge}
                </span>
                <span className="text-base font-semibold text-sky-100">
                  {dailyClearedToday
                    ? progress.dailyStreak > 1
                      ? t.dailyStreakShort(progress.dailyStreak)
                      : t.dailyDoneToday
                    : todayKey.slice(5)}
                </span>
              </ReefKey>

              <ReefKey onClick={onStartEndless} className="flex-col gap-0! px-1! py-1.5">
                <span className="inline-flex items-center gap-1.5 text-base md:text-lg whitespace-nowrap">
                  <InfinityIcon className="w-5 h-5 shrink-0" />
                  {t.endlessMode}
                </span>
                {progress.bestEndlessWaves > 0 && (
                  <span className="text-base font-semibold text-sky-100">{t.endlessBestWave(progress.bestEndlessWaves)}</span>
                )}
              </ReefKey>

              <ReefKey
                tone="quiet"
                onClick={() => {
                  setLevelInput(String(defaultLevel));
                  setView('jump');
                }}
                className="px-1! text-base! md:text-lg! whitespace-nowrap"
              >
                <Hash className="w-5 h-5 shrink-0" />
                {t.jumpToLevel}
              </ReefKey>

              <ReefKey tone="quiet" onClick={() => setView('rules')} className="px-1! text-base! md:text-lg! whitespace-nowrap">
                <BookOpen className="w-5 h-5 shrink-0" />
                {t.howToPlay}
              </ReefKey>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
              <span className="reef-on-scene font-display text-lg font-semibold text-slate-50">{t.paceModeLabel}</span>
              <ReefSwitch
                label={t.paceModeLabel}
                value={paceMode}
                choices={[
                  { value: 'relaxed', label: t.relaxed },
                  { value: 'normal', label: t.normal },
                ]}
                onChange={onPaceModeChange}
              />
              <span className="reef-on-scene font-display text-lg font-semibold text-slate-50">{t.pieceModeLabel}</span>
              <ReefSwitch
                label={t.pieceModeLabel}
                value={movementMode}
                choices={[
                  { value: 'fixed', label: t.fixed },
                  { value: 'random', label: t.random },
                ]}
                onChange={onMovementModeChange}
              />
              <PWAInstallButton language={language} />
            </div>
          </div>
        </div>
      )}

      {view === 'jump' && (
        <div className="h-full flex items-center justify-center p-4"><div className="reef-slab w-full max-w-md p-5">
          <div className="flex items-center justify-between">
            <ReefKey
              tone="quiet"
              onClick={() => setView('main')}
            >
              <ArrowLeft className="w-5 h-5" />
              <span>{t.back}</span>
            </ReefKey>
            <LanguageSwitch language={language} onChange={onLanguageChange} />
          </div>

          <h2 className="mt-4 font-display text-3xl font-bold text-slate-50">{t.jumpToLevel}</h2>
          <p className="mt-1 text-base text-slate-200">{t.jumpSubtitle(MAX_LEVEL)}</p>

          <form onSubmit={handleJumpSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="jump-level-input" className="sr-only">
                {t.levelInputLabel}
              </label>
              <input
                id="jump-level-input"
                type="number"
                min={1}
                max={MAX_LEVEL}
                autoFocus
                value={levelInput}
                onChange={(e) => setLevelInput(e.target.value)}
                placeholder="1 – 999"
                className="reef-slot w-full px-4 py-3 text-center font-display text-4xl font-extrabold text-slate-50"
              />
            </div>

            <div className="text-center text-base text-slate-100 space-y-1">
              <div className="font-semibold text-amber-300">
                {getLocalizedRuleLabel(jumpConfig.matchRule, language)} ({getRuleFormula(jumpConfig.matchRule)})
                {jumpConfig.isBossLevel && (
                  <span className="text-rose-400"> · {t.bossWaveTag}</span>
                )}
              </div>
              <div className="text-slate-200 font-display">
                {t.gridLabel(jumpConfig.cols, jumpConfig.rows)} ·{' '}
                {movementMode === 'random'
                  ? t.randomPieces
                  : getLocalizedPieceLabel(jumpConfig.initialPiece, language)}{' '}
                · {t.speedLabel(getEffectiveFishSpeed(jumpConfig.fishSpeed, paceMode).toFixed(2))}
              </div>
            </div>

            <ReefKey type="submit" tone="brass" className="w-full min-h-16! text-xl!"
            >
              <Play className="w-6 h-6 fill-current" />
              <span>{t.startLevel(parsedJumpLevel)}</span>
            </ReefKey>
          </form>
        </div></div>
      )}

      {view === 'rules' && (
        <div className="h-full flex items-center justify-center p-4"><div className="reef-slab reef-scroll w-full max-w-lg max-h-full overflow-y-auto p-5">
          <div className="flex items-center justify-between">
            <ReefKey
              tone="quiet"
              onClick={() => setView('main')}
            >
              <ArrowLeft className="w-5 h-5" />
              <span>{t.back}</span>
            </ReefKey>
            <LanguageSwitch language={language} onChange={onLanguageChange} />
          </div>

          <h2 className="mt-4 font-display text-3xl font-bold text-slate-50">{t.howToPlay}</h2>

          <div className="mt-4 space-y-4 text-base leading-relaxed text-slate-100">
            <div>
              <h3 className="font-display text-xl font-semibold text-teal-300">{t.rulesCoreTitle}</h3>
              <p className="mt-1">
                {t.rulesCoreP1}
                <strong className="text-teal-200">{t.rulesCoreDef}</strong>
                {t.rulesCoreAnd}
                <strong className="text-teal-200">{t.rulesCoreStun}</strong>
                {t.rulesCoreP2}
                <strong className="text-rose-300">{t.rulesCoreLives}</strong>
                {t.rulesCoreP3}
              </p>
            </div>

            <div>
              <h3 className="font-display text-xl font-semibold text-amber-300">{t.rulesMatchTitle}</h3>
              <p className="mt-1">
                {t.rulesMatchP1}
                <strong className="text-slate-100">{t.rulesMatchSame}</strong>,{' '}
                <strong className="text-slate-100">{t.rulesMatchSum10}</strong>
                {t.rulesMatchOr}
                <strong className="text-slate-100">{t.rulesMatchSum12}</strong>
                {t.rulesMatchP2}
              </p>
            </div>

            <div>
              <h3 className="font-display text-xl font-semibold text-teal-300">{t.rulesSonarTitle}</h3>
              <p className="mt-1">{t.rulesSonarDesc}</p>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-sky-300/12">
              <h3 className="font-display text-xl font-semibold text-amber-300">{t.rulesSpecialTitle}</h3>
              <p>{t.rulesPuffer}</p>
              <p>{t.rulesDartfish}</p>
              <p>{t.rulesJellyfish}</p>
              <p className="text-amber-200">{t.rulesKoi}</p>
            </div>

            <div>
              <h3 className="font-display text-xl font-semibold text-rose-300">{t.rulesBossTitle}</h3>
              <p className="mt-1">{t.rulesBossDesc}</p>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-sky-300/12">
              <h3 className="font-display text-xl font-semibold text-slate-100">{t.rulesChessTitle}</h3>
              <div className="flex items-start gap-2.5">
                <ChessPieceGlyph piece="rook" className="w-9 h-9 text-teal-300 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-100">{t.rulesRookName}</span> {t.rulesRookDesc}
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <ChessPieceGlyph piece="bishop" className="w-9 h-9 text-teal-300 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-100">{t.rulesBishopName}</span> {t.rulesBishopDesc}
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <ChessPieceGlyph piece="knight" className="w-9 h-9 text-teal-300 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-100">{t.rulesKnightName}</span> {t.rulesKnightDesc}
                </div>
              </div>
            </div>
          </div>
        </div></div>
      )}
    </div>
  );
};
