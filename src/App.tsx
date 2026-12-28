import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { MainMenuOverlay } from './components/MainMenuOverlay';
import { OfflineIndicator } from './components/OfflineIndicator';
import { getTranslations, loadLanguage, saveLanguage } from './game/i18n';
import { getTodayDateKey, MAX_LEVEL, RELAXED_STUN_SECONDS, STARTING_LIVES } from './game/levels';
import { loadProgress, loadSettings, saveSettings } from './game/storage';
import { CameraMode, HudSnapshot, Language, MovementMode, PaceMode, SavedProgress } from './game/types';
import { ZeroFishGame } from './game/ZeroFishGame';

const INITIAL_HUD: HudSnapshot = {
  phase: 'menu',
  gameMode: 'campaign',
  level: 1,
  dailyDateKey: getTodayDateKey(),
  endlessWave: 1,
  score: 0,
  cols: 4,
  rows: 3,
  matchRule: 'same',
  activePiece: 'rook',
  movementMode: 'fixed',
  paceMode: 'relaxed',
  lives: STARTING_LIVES,
  maxLives: STARTING_LIVES,
  defense: 0,
  stunRemaining: 0,
  stunDuration: RELAXED_STUN_SECONDS,
  startGraceRemaining: 0,
  tilesRemaining: 12,
  totalTiles: 12,
  fishSpeed: 0.62,
  activeFishCount: 0,
  combo: 0,
  comboTimer: 0,
  comboMaxWindow: 6,
  sonarCharge: 0,
  boss: null,
  matchesCleared: 0,
  reshuffleCount: 0,
  elapsedSeconds: 0,
  continuousPlaySeconds: 0,
  stretchPromptIndex: 0,
  stretchDanceStyle: 'conga',
  stretchElapsed: 0,
  banner: null,
  cameraMode: 'tactical',
  muted: false,
  hapticsEnabled: true,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<ZeroFishGame | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [progress, setProgress] = useState<SavedProgress>(() => loadProgress());
  const [movementMode, setMovementMode] = useState<MovementMode>(() => loadSettings().movementMode);
  const [paceMode, setPaceMode] = useState<PaceMode>(() => loadSettings().paceMode);
  const [language, setLanguage] = useState<Language>(() => loadLanguage());
  const [dockCollapsed, setDockCollapsed] = useState(true);
  const [webglLost, setWebglLost] = useState(false);

  const t = getTranslations(language);

  const handleLanguageChange = useCallback((nextLang: Language) => {
    setLanguage(nextLang);
    saveLanguage(nextLang);
  }, []);

  const handleMovementModeChange = useCallback((nextMode: MovementMode) => {
    setMovementMode(nextMode);
    saveSettings({ movementMode: nextMode });
  }, []);

  const handlePaceModeChange = useCallback((nextPace: PaceMode) => {
    setPaceMode(nextPace);
    saveSettings({ paceMode: nextPace });
  }, []);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    let game: ZeroFishGame | null = null;
    try {
      game = new ZeroFishGame(
        mount,
        (snapshot) => {
          setHud(snapshot);
          if (
            snapshot.phase === 'victory' ||
            snapshot.phase === 'gameover' ||
            snapshot.phase === 'menu'
          ) {
            setProgress(loadProgress());
          }
        },
        (lost) => setWebglLost(lost),
      );
      gameRef.current = game;
    } catch (err) {
      console.error('ZeroFish engine failed to initialize:', err);
      setWebglLost(true);
    }

    return () => {
      game?.dispose();
      gameRef.current = null;
    };
  }, []);

  const setControlsDrawerOpen = useCallback((open: boolean) => {
    setDockCollapsed(!open);
    gameRef.current?.setControlsOpen(open);
  }, []);

  // Ensure Controls drawer auto-closes when leaving active play
  useEffect(() => {
    if (hud.phase !== 'playing') {
      setDockCollapsed(true);
      gameRef.current?.setControlsOpen(false);
    }
  }, [hud.phase]);

  // Keyboard shortcuts (Escape = close controls or pause/resume, H = toggle controls, Space = Sonar Blast)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        if (hud.phase === 'playing' && !dockCollapsed) {
          setControlsDrawerOpen(false);
        } else if (hud.phase === 'playing') {
          gameRef.current?.setPaused(true);
        } else if (hud.phase === 'paused') {
          gameRef.current?.setPaused(false);
        } else if (hud.phase === 'stretch') {
          gameRef.current?.resumeFromStretch();
        }
      } else if (e.key.toLowerCase() === 'h' && hud.phase === 'playing') {
        setControlsDrawerOpen(dockCollapsed);
      } else if (e.code === 'Space' && hud.phase === 'playing' && dockCollapsed && hud.sonarCharge >= 100) {
        e.preventDefault();
        gameRef.current?.triggerSonarBlast();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.phase, hud.sonarCharge, dockCollapsed, setControlsDrawerOpen]);

  const handleStartLevel = useCallback(
    (level: number) => {
      setControlsDrawerOpen(false);
      gameRef.current?.startLevel(level, movementMode, paceMode);
      setProgress(loadProgress());
    },
    [movementMode, paceMode, setControlsDrawerOpen],
  );

  const handleStartDaily = useCallback(() => {
    setControlsDrawerOpen(false);
    gameRef.current?.startDailyChallenge(movementMode, paceMode);
    setProgress(loadProgress());
  }, [movementMode, paceMode, setControlsDrawerOpen]);

  const handleStartEndless = useCallback(() => {
    setControlsDrawerOpen(false);
    gameRef.current?.startEndlessMode(movementMode, paceMode);
    setProgress(loadProgress());
  }, [movementMode, paceMode, setControlsDrawerOpen]);

  const handleReturnMenu = useCallback(() => {
    setControlsDrawerOpen(false);
    gameRef.current?.returnToMenu();
    setProgress(loadProgress());
  }, [setControlsDrawerOpen]);

  const handleHint = useCallback(() => {
    setControlsDrawerOpen(false);
    gameRef.current?.triggerHint();
  }, [setControlsDrawerOpen]);

  const handleSonarBlast = useCallback(() => {
    gameRef.current?.triggerSonarBlast();
  }, []);

  const handleToggleMute = useCallback(() => {
    gameRef.current?.setMuted(!hud.muted);
  }, [hud.muted]);

  const handleToggleHaptics = useCallback(() => {
    gameRef.current?.setHapticsEnabled(!hud.hapticsEnabled);
  }, [hud.hapticsEnabled]);

  const handleToggleCamera = useCallback((mode: CameraMode) => {
    gameRef.current?.setCameraMode(mode);
  }, []);

  const handleRestart = useCallback(() => {
    setControlsDrawerOpen(false);
    if (hud.gameMode === 'daily') {
      gameRef.current?.startDailyChallenge(movementMode, paceMode);
    } else if (hud.gameMode === 'endless') {
      gameRef.current?.startEndlessMode(movementMode, paceMode);
    } else {
      gameRef.current?.startLevel(hud.level, movementMode, paceMode);
    }
  }, [hud.gameMode, hud.level, movementMode, paceMode, setControlsDrawerOpen]);

  const handleTogglePause = useCallback(() => {
    setControlsDrawerOpen(false);
    gameRef.current?.setPaused(hud.phase !== 'paused');
  }, [hud.phase, setControlsDrawerOpen]);

  const handleTriggerStretch = useCallback(() => {
    setControlsDrawerOpen(false);
    gameRef.current?.triggerStretchBreak();
  }, [setControlsDrawerOpen]);

  const handleCycleDance = useCallback(() => {
    gameRef.current?.cycleStretchDance();
  }, []);

  const handleResumeStretch = useCallback(() => {
    gameRef.current?.resumeFromStretch();
  }, []);

  const handleNextLevel = useCallback(() => {
    setControlsDrawerOpen(false);
    const next = Math.min(MAX_LEVEL, hud.level + 1);
    gameRef.current?.startLevel(next, movementMode, paceMode);
  }, [hud.level, movementMode, paceMode, setControlsDrawerOpen]);

  return (
    <main
      className="relative w-full h-full overflow-hidden bg-[#06131c] select-none"
      onClickCapture={(e) => {
        const button = (e.target as Element).closest('button');
        if (button && !button.disabled && !button.hasAttribute('data-own-sound')) gameRef.current?.playUiTap();
      }}
    >
      {/* Isolated WebGL Viewport Container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Offline Connectivity Indicator */}
      <OfflineIndicator language={language} />

      {/* Graceful WebGL Context Loss Fallback */}
      {webglLost && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-6 text-center"
          style={{ backgroundColor: 'rgba(6, 19, 28, 0.96)' }}
        >
          <div className="max-w-sm space-y-3">
            <h2 className="font-display text-xl font-bold text-slate-100">{t.webglTitle}</h2>
            <p className="text-sm text-slate-300">{t.webglDesc}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-semibold text-sm cursor-pointer"
            >
              {t.reloadGame}
            </button>
          </div>
        </div>
      )}

      {/* Main Screen Menu Overlay */}
      {hud.phase === 'menu' && (
        <MainMenuOverlay
          progress={progress}
          movementMode={movementMode}
          paceMode={paceMode}
          language={language}
          onMovementModeChange={handleMovementModeChange}
          onPaceModeChange={handlePaceModeChange}
          onLanguageChange={handleLanguageChange}
          onStartLevel={handleStartLevel}
          onStartDaily={handleStartDaily}
          onStartEndless={handleStartEndless}
        />
      )}

      {/* Active Gameplay HUD & End-State Dialogs */}
      {hud.phase !== 'menu' && (
        <GameHud
          hud={hud}
          progress={progress}
          language={language}
          dockCollapsed={dockCollapsed}
          onToggleDock={() => setControlsDrawerOpen(dockCollapsed)}
          onLanguageChange={handleLanguageChange}
          onHint={handleHint}
          onSonarBlast={handleSonarBlast}
          onToggleMute={handleToggleMute}
          onToggleHaptics={handleToggleHaptics}
          onToggleCamera={handleToggleCamera}
          onRestart={handleRestart}
          onTogglePause={handleTogglePause}
          onTriggerStretch={handleTriggerStretch}
          onCycleDance={handleCycleDance}
          onResumeStretch={handleResumeStretch}
          onNextLevel={handleNextLevel}
          onReturnMenu={handleReturnMenu}
        />
      )}
    </main>
  );
}
