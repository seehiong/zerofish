import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Camera,
  ChevronDown,
  ChevronUp,
  Globe,
  Heart,
  Home,
  Infinity as InfinityIcon,
  Lightbulb,
  type LucideIcon,
  Music,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Shield,
  Skull,
  Trophy,
  Vibrate,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  formatBannerText,
  getLocalizedBossName,
  getLocalizedDanceLabel,
  getLocalizedPieceLabel,
  getLocalizedPieceShortLabel,
  getLocalizedRuleLabel,
  getRulePlaque,
  getTranslations,
} from '../game/i18n';
import { MAX_LEVEL } from '../game/levels';
import { CameraMode, HudSnapshot, Language, SavedProgress } from '../game/types';
import { Announcer } from '../../vendor/seahill-engine/index.js';
import { ChessPieceGlyph } from './ChessPieceGlyph';
import { LanguageSwitch, ReefDialog, ReefKey } from './ReefUi';

interface GameHudProps {
  hud: HudSnapshot;
  progress: SavedProgress;
  language: Language;
  dockCollapsed: boolean;
  onToggleDock: () => void;
  onLanguageChange: (lang: Language) => void;
  onHint: () => void;
  onSonarBlast: () => void;
  onToggleMute: () => void;
  onToggleHaptics: () => void;
  onToggleCamera: (mode: CameraMode) => void;
  onRestart: () => void;
  onTogglePause: () => void;
  onTriggerStretch: () => void;
  onCycleDance: () => void;
  onResumeStretch: () => void;
  onNextLevel: () => void;
  onReturnMenu: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  progress,
  language,
  dockCollapsed,
  onToggleDock,
  onLanguageChange,
  onHint,
  onSonarBlast,
  onToggleMute,
  onToggleHaptics,
  onToggleCamera,
  onRestart,
  onTogglePause,
  onTriggerStretch,
  onCycleDance,
  onResumeStretch,
  onNextLevel,
  onReturnMenu,
}) => {
  const [confirmRestart, setConfirmRestart] = useState(false);
  const t = getTranslations(language);

  const announcer = useRef<Announcer | null>(null);
  const seenReshuffles = useRef(hud.reshuffleCount);
  useEffect(() => {
    announcer.current = new Announcer();
    return () => announcer.current?.dispose();
  }, []);
  useEffect(() => {
    if (hud.phase !== 'playing') announcer.current?.clear();
  }, [hud.phase]);
  useEffect(() => {
    // The count goes back to 0 when a level starts.
    if (hud.reshuffleCount > seenReshuffles.current) {
      announcer.current?.show({ title: t.reshuffledTitle, detail: t.reshuffledDetail });
    } else {
      announcer.current?.clear();
    }
    seenReshuffles.current = hud.reshuffleCount;
  }, [hud.reshuffleCount]);

  const isStunned = hud.stunRemaining > 0;
  const sonarReady = hud.sonarCharge >= 100;
  const comboPercent =
    hud.combo >= 2 && hud.comboMaxWindow > 0
      ? Math.min(100, Math.max(0, (hud.comboTimer / hud.comboMaxWindow) * 100))
      : 0;
  const stretchPrompt = t.stretchPrompts[hud.stretchPromptIndex % t.stretchPrompts.length];
  const danceLabel = getLocalizedDanceLabel(hud.stretchDanceStyle, language);

  const bannerColors: Record<string, string> = {
    match: 'border-teal-400/50 text-teal-100',
    stun: 'border-teal-400/50 text-teal-100',
    shift: 'border-amber-400/50 text-amber-100',
    shield: 'border-sky-400/50 text-sky-100',
    damage: 'border-rose-400/60 text-rose-100',
  };

  const rulePlaque = getRulePlaque(hud.matchRule, language);

  const handleRestartKey = () => {
    if (confirmRestart) {
      setConfirmRestart(false);
      onRestart();
    } else {
      setConfirmRestart(true);
      window.setTimeout(() => setConfirmRestart(false), 2500);
    }
  };

  const controls: { icon: LucideIcon; label: string; onClick: () => void; ownSound?: boolean }[] = [
    { icon: Lightbulb, label: t.hint, onClick: onHint, ownSound: true },
    { icon: hud.muted ? VolumeX : Volume2, label: hud.muted ? t.muted : t.sound, onClick: onToggleMute },
    { icon: Pause, label: t.pause, onClick: onTogglePause },
    { icon: Camera, label: t.viewShort, onClick: () => onToggleCamera(hud.cameraMode === 'tactical' ? 'cinematic' : 'tactical') },
    { icon: Vibrate, label: hud.hapticsEnabled ? t.hapticsOn : t.hapticsOff, onClick: onToggleHaptics },
    { icon: Music, label: t.stretch, onClick: onTriggerStretch },
    { icon: Globe, label: language === 'en' ? '中文' : 'EN', onClick: () => onLanguageChange(language === 'en' ? 'zh' : 'en') },
    { icon: RotateCcw, label: confirmRestart ? t.confirmRestart : t.restart, onClick: handleRestartKey },
    { icon: Home, label: t.menu, onClick: onReturnMenu },
  ];

  return (
    <>
      {/* The two things a player must know for every move, large, in the top corners */}
      {hud.phase !== 'stretch' && (
        <>
          <div
            role="img"
            aria-label={getLocalizedRuleLabel(hud.matchRule, language)}
            className="reef-slab fixed top-[var(--edge-top)] left-[var(--edge-left)] z-10 pointer-events-none w-26 sm:w-36 h-[var(--plaque-h)] flex flex-col items-center justify-center font-display"
          >
            <span className="text-lg sm:text-xl font-bold leading-none text-slate-100">{rulePlaque.caption}</span>
            <span
              key={hud.matchRule}
              className={`plaque-change mt-1 font-extrabold leading-none text-amber-300 ${
                hud.matchRule === 'same' ? 'text-3xl sm:text-4xl' : 'text-5xl'
              }`}
            >
              {rulePlaque.big}
            </span>
          </div>

          <div
            role="img"
            aria-label={getLocalizedPieceLabel(hud.activePiece, language)}
            className="reef-slab fixed top-[var(--edge-top)] right-[var(--edge-right)] z-10 pointer-events-none w-26 sm:w-36 h-[var(--plaque-h)] flex flex-col items-center justify-center font-display"
          >
            <div key={hud.activePiece} className="plaque-change flex flex-col items-center">
              <ChessPieceGlyph piece={hud.activePiece} className="w-12 h-12 text-teal-200" />
              <span className="text-2xl font-extrabold leading-none text-slate-50">
                {getLocalizedPieceShortLabel(hud.activePiece, language)}
              </span>
            </div>
          </div>
        </>
      )}

      {/* Boss Wave HP & Piece Scramble Bar — between the plaques on phones, under the rule on wide screens */}
      {hud.phase === 'playing' && hud.boss && !hud.boss.defeated && (
        <div
          className="reef-slab fixed top-[var(--edge-top)] sm:top-[calc(var(--edge-top)+var(--plaque-h)+0.75rem)] left-1/2 -translate-x-1/2 sm:left-[var(--edge-left)] sm:translate-x-0 z-12 pointer-events-none w-[calc(100vw-15.5rem)] sm:w-[min(300px,30vw)] px-2.5 py-1.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-x-2 text-xs sm:text-base">
            <div className="flex items-center gap-1.5 font-display font-bold text-rose-200 leading-tight">
              <Skull className="hidden sm:block w-5 h-5 text-rose-400 shrink-0" />
              <span>{getLocalizedBossName(hud.boss.nameKey, language)}</span>
            </div>
            <div className="flex items-center gap-2 font-mono-num">
              {hud.boss.scrambleProgress > 0.7 && (
                <span className="hidden lg:inline text-amber-300 font-semibold whitespace-nowrap">
                  {t.bossScrambleWarning}
                </span>
              )}
              <span className="font-bold text-rose-300 whitespace-nowrap">
                {t.bossHpLabel(hud.boss.hp, hud.boss.maxHp)}
              </span>
            </div>
          </div>

          {/* Segmented Boss HP Bar */}
          <div className="mt-1 sm:mt-1.5 flex gap-1">
            {Array.from({ length: hud.boss.maxHp }).map((_, i) => (
              <div
                key={i}
                className={`h-1.5 sm:h-2 flex-1 rounded-sm transition-colors duration-150 ${
                  i < hud.boss!.hp ? 'bg-rose-500' : 'bg-slate-800'
                }`}
              />
            ))}
          </div>

          {/* Slim Piece Scramble Charge Telegraph */}
          <div className="mt-0.5 sm:mt-1 w-full h-0.5 sm:h-1 rounded-full bg-slate-800/90 overflow-hidden">
            <div
              className={`h-full transition-[width] duration-100 ${
                hud.boss.scrambleProgress > 0.72 ? 'bg-amber-400' : 'bg-purple-400/80'
              }`}
              style={{ width: `${Math.round(hud.boss.scrambleProgress * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Start grace countdown, in the gap between the core and the board. Event messages take that spot on phones. */}
      {hud.phase === 'playing' && hud.startGraceRemaining > 0 && (
        <div
          role="status"
          className={`start-countdown fixed top-[35.5%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-max max-w-[94vw] z-15 pointer-events-none px-6 py-2 rounded-xl border-2 border-teal-400/60 text-teal-100 font-display text-2xl sm:text-3xl leading-tight font-bold tabular-nums text-center ${
            hud.banner ? 'max-sm:hidden' : ''
          }`}
          style={{ backgroundColor: 'rgba(6, 20, 31, 0.94)' }}
        >
          {t.getReadyBanner(Math.ceil(hud.startGraceRemaining))}
        </div>
      )}

      {/* Event message: in the gap between the core and the board on phones, under the piece on wide screens */}
      {hud.banner && hud.phase === 'playing' && (
        <div
          key={hud.banner.id}
          role="status"
          className={`event-banner fixed top-[35.5%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-max max-w-[94vw] sm:top-[calc(var(--edge-top)+var(--plaque-h)+0.75rem)] sm:left-auto sm:right-[var(--edge-right)] sm:translate-x-0 sm:translate-y-0 sm:max-w-[30vw] z-15 pointer-events-none px-3 py-1 rounded-lg border-2 text-base leading-snug font-bold text-center ${
            bannerColors[hud.banner.tone] || 'border-sky-300/30 text-slate-100'
          }`}
          style={{ backgroundColor: 'rgba(6, 20, 31, 0.94)' }}
        >
          {formatBannerText(hud.banner, language)}
        </div>
      )}

      {/* Status and buttons along the bottom, so nothing covers the Oceanic Core.
          Phones stack them, 640px puts them in the two corners beside the board, and 820px in one row.
          Taps pass through the status to the board. */}
      {hud.phase !== 'stretch' && !(hud.phase === 'playing' && !dockCollapsed) && (
        <div className="fixed bottom-[calc(var(--edge-bottom)+0.25rem)] left-[var(--edge-left)] right-[var(--edge-right)] z-15 pointer-events-none flex flex-col gap-1.5 sm:max-[819px]:items-start min-[820px]:flex-row min-[820px]:items-end min-[820px]:justify-between min-[820px]:gap-3">
          <div className="reef-slot flex items-center justify-between gap-3 px-3 py-1 sm:max-[819px]:max-w-52 sm:max-[819px]:flex-wrap sm:max-[819px]:justify-start sm:max-[819px]:gap-y-0.5 min-[820px]:py-2.5 text-base font-bold whitespace-nowrap">
            <span className={`flex items-center gap-1.5 font-display ${hud.gameMode === 'campaign' ? 'text-slate-50' : 'text-amber-200'}`}>
              {hud.gameMode === 'daily' && <Calendar className="w-5 h-5 shrink-0" />}
              {hud.gameMode === 'endless' && <InfinityIcon className="w-5 h-5 shrink-0" />}
              {hud.gameMode === 'daily'
                ? t.dailyTag
                : hud.gameMode === 'endless'
                  ? t.waveShort(hud.endlessWave)
                  : t.levelShort(hud.level)}
            </span>

            <span className="hidden xl:inline font-display text-amber-200">{t.scoreShort(hud.score)}</span>

            <span className="flex items-center gap-0.5" role="img" aria-label={t.livesAria(hud.lives, hud.maxLives)}>
              {Array.from({ length: hud.maxLives }).map((_, i) => (
                <Heart
                  key={i}
                  className={`w-5 h-5 ${i < hud.lives ? 'text-rose-400 fill-rose-400' : 'text-slate-500'}`}
                />
              ))}
            </span>

            <span className="flex items-center gap-1 font-mono-num text-teal-200" role="img" aria-label={`${t.defShort} ${hud.defense}`}>
              <Shield className="w-5 h-5 shrink-0" />
              {hud.defense}
            </span>

            <span className={`flex items-center gap-1 font-mono-num ${isStunned ? 'text-teal-200' : 'text-slate-400'}`}>
              <Zap className="w-5 h-5 shrink-0" />
              {isStunned ? `${hud.stunRemaining.toFixed(1)}s` : t.fishActive}
            </span>

            <span className="hidden xl:inline font-display text-slate-200">{t.tilesLeft(hud.tilesRemaining)}</span>
          </div>

          {hud.phase === 'playing' && (
            <div className="w-full flex items-end justify-between gap-2 sm:absolute sm:bottom-0 sm:right-0 sm:w-auto sm:flex-col sm:gap-2.5 min-[820px]:static min-[820px]:flex-row min-[820px]:items-end">
              <ReefKey onClick={onToggleDock} className="pointer-events-auto max-sm:px-3!">
                <ChevronUp className="w-5 h-5 max-sm:hidden" />
                {t.showControls}
              </ReefKey>

              {hud.combo >= 2 && hud.comboTimer > 0 && (
                <div className="reef-slot px-2.5 py-1.5 font-display text-base font-extrabold leading-none text-amber-300 whitespace-nowrap">
                  {t.comboBadge(hud.combo)}
                  <div className="mt-1.5 h-1.5 rounded-full bg-slate-700 overflow-hidden">
                    <div className="h-full bg-amber-400 transition-[width] duration-75" style={{ width: `${comboPercent}%` }} />
                  </div>
                </div>
              )}

              <ReefKey
                tone={sonarReady ? 'brass' : 'quiet'}
                onClick={onSonarBlast}
                disabled={!sonarReady}
                data-own-sound
                aria-label={sonarReady ? t.sonarReady : t.sonarChargeLabel(hud.sonarCharge)}
                className="pointer-events-auto relative overflow-hidden whitespace-nowrap max-sm:px-3!"
              >
                <Radio className="w-5 h-5 shrink-0 max-sm:hidden" />
                {sonarReady ? t.sonarBlast : t.sonarChargeLabel(hud.sonarCharge)}
                {!sonarReady && (
                  <span
                    className="absolute left-0 bottom-0 h-1.5 bg-teal-300 transition-[width] duration-150"
                    style={{ width: `${hud.sonarCharge}%` }}
                  />
                )}
              </ReefKey>
            </div>
          )}
        </div>
      )}

      {/* Click-away scrim when Controls is open during play (tap outside to close & resume) */}
      {hud.phase === 'playing' && !dockCollapsed && (
        <div className="fixed inset-0 z-14" onClick={onToggleDock} aria-hidden="true" />
      )}

      {/* Controls — pauses the fish while open */}
      {hud.phase === 'playing' && !dockCollapsed && (
        <div className="reef-slab fixed bottom-[calc(var(--edge-bottom)+0.25rem)] left-1/2 -translate-x-1/2 z-16 w-[min(30rem,95vw)] p-3 space-y-3">
          <ReefKey tone="brass" onClick={onToggleDock} className="w-full">
            <ChevronDown className="w-5 h-5" />
            {t.hideControlsPaused}
          </ReefKey>
          <div className="grid grid-cols-3 gap-x-2 gap-y-3">
            {controls.map(({ icon: Icon, label, onClick, ownSound }) => (
              <ReefKey
                key={label}
                onClick={onClick}
                data-own-sound={ownSound || undefined}
                className="flex-col gap-0.5! px-1! min-h-15! text-base!"
              >
                <Icon className="w-6 h-6 shrink-0" />
                {label}
              </ReefKey>
            ))}
          </div>
        </div>
      )}

      {/* 15-Minute Stand Up & Stretch Break Card — pinned at bottom so the 3D dancing fish stay unobstructed! */}
      {hud.phase === 'stretch' && (
        <div className="fixed bottom-[calc(var(--edge-bottom)+0.25rem)] left-1/2 -translate-x-1/2 z-20 w-[min(520px,94vw)] pointer-events-auto">
          <div
            className="reef-slab px-5 py-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-base font-display font-semibold text-teal-300">
                  {t.stretchBreakTag} · {danceLabel} · {hud.stretchElapsed}s
                </p>
                <h2 className="mt-0.5 font-display text-xl sm:text-2xl font-bold text-slate-50">
                  {t.stretchHeadline}
                </h2>
              </div>
              <ReefKey
                onClick={onToggleMute}
                aria-label={hud.muted ? t.unmuteDanceAria : t.muteDanceAria}
                tone="quiet" className="shrink-0 px-3!"
              >
                {hud.muted ? <VolumeX className="w-5 h-5 text-slate-300" /> : <Volume2 className="w-5 h-5 text-teal-300" />}
              </ReefKey>
            </div>

            <p className="text-base text-slate-200 leading-relaxed">
              {stretchPrompt}
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <ReefKey
                onClick={onResumeStretch}
                tone="brass" className="w-full sm:w-auto sm:flex-1"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>{t.stretchResume}</span>
              </ReefKey>
              <ReefKey onClick={onCycleDance} className="w-full sm:w-auto">
                <Music className="w-5 h-5 text-teal-300" />
                <span>{t.nextDance}</span>
              </ReefKey>
            </div>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {hud.phase === 'paused' && (
        <ReefDialog>
            <div className="flex justify-end">
              <LanguageSwitch language={language} onChange={onLanguageChange} />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-50">{t.pausedTitle}</h2>
              <p className="mt-1 text-base text-slate-300 font-display">
                {hud.gameMode === 'daily'
                  ? t.pausedDailySummary(hud.dailyDateKey, hud.tilesRemaining, hud.defense)
                  : hud.gameMode === 'endless'
                    ? t.pausedEndlessSummary(hud.endlessWave, hud.score, hud.defense)
                    : t.pausedSummary(hud.level, hud.tilesRemaining, hud.defense)}
              </p>
            </div>
            <div className="flex flex-col gap-3.5">
              <ReefKey
                onClick={onTogglePause}
                tone="brass" className="w-full"
              >
                {t.resumeGame}
              </ReefKey>
              <ReefKey
                onClick={onRestart}
                className="w-full"
              >
                {t.restartLevel}
              </ReefKey>
              <ReefKey
                onClick={onReturnMenu}
                tone="quiet" className="w-full"
              >
                {t.levelSelect}
              </ReefKey>
            </div>
        </ReefDialog>
      )}

      {/* Victory Modal (Campaign & Daily Challenge) */}
      {hud.phase === 'victory' && (
        <ReefDialog>
            <div>
              <p className="text-base font-display font-semibold text-teal-300">
                {hud.gameMode === 'daily'
                  ? t.dailyClearedTag(hud.dailyDateKey)
                  : t.levelClearedTag(hud.level)}
              </p>
              <h2 className="mt-1 font-display text-3xl font-bold text-slate-50">
                {hud.gameMode === 'daily' ? t.dailyVictoryTitle : t.victoryTitle}
              </h2>
            </div>

            <div className="py-3 border-y border-sky-300/15 space-y-2.5">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div>
                  <div className="text-base text-slate-300">{t.finalScore}</div>
                  <div className="mt-0.5 font-display text-2xl font-bold text-amber-300">
                    {hud.score.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-base text-slate-300">{t.finalDef}</div>
                  <div className="mt-0.5 font-display text-2xl font-bold text-teal-300">{hud.defense}</div>
                </div>
                <div>
                  <div className="text-base text-slate-300">
                    {hud.gameMode === 'daily' ? t.dailyStreakLabel : t.time}
                  </div>
                  <div className="mt-0.5 font-display text-2xl font-bold text-slate-100">
                    {hud.gameMode === 'daily'
                      ? `${Math.max(1, progress.dailyStreak)}d`
                      : `${hud.elapsedSeconds}s`}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-center gap-1.5 text-base font-display text-slate-300">
                <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
                <span>
                  {t.totalScoreLabel}: <strong className="text-slate-100">{progress.totalScore.toLocaleString()}</strong>
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-3.5">
              {hud.gameMode === 'campaign' && hud.level < MAX_LEVEL && (
                <ReefKey
                  onClick={onNextLevel}
                  tone="brass" className="flex-1"
                >
                  {t.nextLevel(hud.level + 1)}
                </ReefKey>
              )}
              <ReefKey
                onClick={onRestart}
                tone={hud.gameMode === 'daily' ? 'brass' : 'tile'} className="flex-1"
              >
                {hud.gameMode === 'daily' ? t.replayDaily : t.replay}
              </ReefKey>
              <ReefKey
                onClick={onReturnMenu}
                tone="quiet"
              >
                {t.levels}
              </ReefKey>
            </div>
        </ReefDialog>
      )}

      {/* Game Over Modal (Campaign, Daily, Endless Survival) */}
      {hud.phase === 'gameover' && (
        <ReefDialog danger>
            <div>
              <p className="text-base font-display font-semibold text-rose-400">
                {hud.gameMode === 'endless'
                  ? t.endlessOverTag(hud.endlessWave)
                  : hud.gameMode === 'daily'
                    ? t.dailyBreachedTag(hud.dailyDateKey)
                    : t.coreBreachedTag(hud.level)}
              </p>
              <h2 className="mt-1 font-display text-3xl font-bold text-slate-50">
                {hud.gameMode === 'endless' ? t.endlessOverTitle : t.gameOverTitle}
              </h2>
              {hud.gameMode !== 'endless' && (
                <p className="mt-2 text-base text-slate-300">
                  {t.gameOverDescBefore}
                  <span className="font-display text-slate-100">{hud.tilesRemaining}</span>
                  {t.gameOverDescAfter}
                </p>
              )}
            </div>

            {hud.gameMode === 'endless' ? (
              <div className="py-3 border-y border-sky-300/15 space-y-2.5">
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div>
                    <div className="text-base text-slate-300">{t.wavesCleared}</div>
                    <div className="mt-0.5 font-display text-2xl font-bold text-teal-300">
                      {Math.max(0, hud.endlessWave - 1)}
                    </div>
                  </div>
                  <div>
                    <div className="text-base text-slate-300">{t.finalScore}</div>
                    <div className="mt-0.5 font-display text-2xl font-bold text-amber-300">
                      {hud.score.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-base text-slate-300">{t.bestWave}</div>
                    <div className="mt-0.5 font-display text-2xl font-bold text-slate-100">
                      {Math.max(progress.bestEndlessWaves, Math.max(0, hud.endlessWave - 1))}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-center gap-1.5 text-base font-display text-slate-300">
                  <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
                  <span>
                    {t.totalScoreLabel}: <strong className="text-slate-100">{progress.totalScore.toLocaleString()}</strong>
                  </span>
                </div>
              </div>
            ) : (
              <div className="py-2.5 border-y border-sky-300/15 flex items-center justify-center gap-4 text-base font-display text-slate-300">
                <span>
                  {t.finalScore}: <strong className="text-amber-300">{hud.score.toLocaleString()}</strong>
                </span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
                  {t.totalScoreLabel}: <strong className="text-slate-100">{progress.totalScore.toLocaleString()}</strong>
                </span>
              </div>
            )}

            <div className="flex flex-col gap-3.5">
              <ReefKey
                onClick={onRestart}
                tone="brass" className="flex-1"
              >
                {hud.gameMode === 'endless'
                  ? t.playEndlessAgain
                  : hud.gameMode === 'daily'
                    ? t.retryDaily
                    : t.retryLevel(hud.level)}
              </ReefKey>
              <ReefKey onClick={onReturnMenu}>
                {t.selectLevel}
              </ReefKey>
            </div>
        </ReefDialog>
      )}
    </>
  );
};
