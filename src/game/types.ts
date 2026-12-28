export type Language = 'en' | 'zh';

export type GameMode = 'campaign' | 'daily' | 'endless';

export type MatchRule = 'same' | 'sum10' | 'sum12';

export type ChessPiece = 'rook' | 'bishop' | 'knight';

export type MovementMode = 'random' | 'fixed';

export type PaceMode = 'relaxed' | 'normal';

export type GamePhase = 'menu' | 'playing' | 'paused' | 'stretch' | 'victory' | 'gameover';

export type StretchDanceStyle = 'conga' | 'leaps' | 'chorus';

export type CameraMode = 'tactical' | 'cinematic';

export type FishKind = 'standard' | 'puffer' | 'dartfish' | 'jellyfish' | 'koi' | 'boss';

export type BossNameKey = 'angler' | 'leviathan' | 'kraken' | 'megalodon' | 'hydra' | 'nautilus';

export interface BossHudState {
  nameKey: BossNameKey;
  hp: number;
  maxHp: number;
  defeated: boolean;
  scrambleProgress: number; // 0..1 telegraph before piece scramble
}

export interface LevelConfig {
  level: number;
  cols: number;
  rows: number;
  hasCenterHole: boolean;
  tileCount: number;
  matchRule: MatchRule;
  initialPiece: ChessPiece;
  /** If > 0, rotates the active chess piece every N matches */
  shiftPieceEvery: number;
  fishSpeed: number;
  spawnInterval: number;
  maxActiveFish: number;
  tierLabel: string;
  isBossLevel: boolean;
  bossMaxHp: number;
  bossNameKey: BossNameKey;
}

export interface TileModel {
  id: string;
  row: number;
  col: number;
  value: number;
  cleared: boolean;
}

export type HudBannerKind =
  | 'match'
  | 'matchShift'
  | 'pieceShift'
  | 'reshuffle'
  | 'shield'
  | 'damage'
  | 'sonar'
  | 'waveClear'
  | 'koiBonus'
  | 'bossIntro'
  | 'bossScramble'
  | 'bossRam'
  | 'bossDefeated'
  | 'wrongMatch'
  | 'wrongMove';

export interface HudBanner {
  id: number;
  kind: HudBannerKind;
  tone: 'match' | 'stun' | 'reshuffle' | 'damage' | 'shield' | 'shift';
  piece?: ChessPiece;
  matchRule?: MatchRule;
  lives?: number;
  wave?: number;
  healed?: boolean;
  bossNameKey?: BossNameKey;
  damage?: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  gameMode: GameMode;
  level: number;
  dailyDateKey: string;
  endlessWave: number;
  score: number;
  cols: number;
  rows: number;
  matchRule: MatchRule;
  activePiece: ChessPiece;
  movementMode: MovementMode;
  paceMode: PaceMode;
  lives: number;
  maxLives: number;
  defense: number;
  stunRemaining: number;
  stunDuration: number;
  startGraceRemaining: number;
  tilesRemaining: number;
  totalTiles: number;
  fishSpeed: number;
  activeFishCount: number;
  combo: number;
  comboTimer: number;
  comboMaxWindow: number;
  sonarCharge: number;
  boss: BossHudState | null;
  matchesCleared: number;
  reshuffleCount: number;
  elapsedSeconds: number;
  continuousPlaySeconds: number;
  stretchPromptIndex: number;
  stretchDanceStyle: StretchDanceStyle;
  stretchElapsed: number;
  banner: HudBanner | null;
  cameraMode: CameraMode;
  muted: boolean;
  hapticsEnabled: boolean;
}

export interface SavedProgress {
  highestLevel: number;
  lastLevel: number;
  clearedLevels: number[];
  bestDefense: number;
  dailyCompletedDates: string[];
  dailyStreak: number;
  dailyBestTime: number | null;
  bestEndlessWaves: number;
  bestEndlessScore: number;
  totalScore: number;
  bestRunScore: number;
}

export interface SavedSettings {
  paceMode: PaceMode;
  movementMode: MovementMode;
}
