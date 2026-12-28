import { BossNameKey, ChessPiece, LevelConfig, MatchRule, PaceMode } from './types';

export const MAX_LEVEL = 999;
export const STUN_DURATION_SECONDS = 4.0;
export const JELLYFISH_STUN_SECONDS = 2.0;
export const STARTING_LIVES = 3;

export const RELAXED_START_GRACE_SECONDS = 5.0;
export const NORMAL_START_GRACE_SECONDS = 2.5;
export const RELAXED_STUN_SECONDS = 6.0;
export const RELAXED_JELLYFISH_STUN_SECONDS = 3.5;
export const RELAXED_SPEED_MULT = 0.55;
export const RELAXED_SPAWN_INTERVAL_MULT = 1.4;
export const RELAXED_STARTING_DEFENSE = 2;
export const RELAXED_POST_HIT_STUN_SECONDS = 2.5;

export function getEffectiveFishSpeed(baseSpeed: number, pace: PaceMode): number {
  return pace === 'relaxed' ? Number((baseSpeed * RELAXED_SPEED_MULT).toFixed(2)) : baseSpeed;
}

const PIECES: ChessPiece[] = ['rook', 'bishop', 'knight'];
const RULES: MatchRule[] = ['same', 'sum10', 'sum12'];
const BOSS_NAMES: BossNameKey[] = [
  'angler',
  'leviathan',
  'kraken',
  'megalodon',
  'hydra',
  'nautilus',
];

export function getCoreTierForLevel(level: number): 1 | 2 | 3 {
  if (level <= 25) return 1;
  if (level <= 240) return 2;
  return 3;
}

export function getBiomeForLevel(level: number): 0 | 1 | 2 | 3 {
  if (level <= 25) return 0; // Sunlit Coral Reef
  if (level <= 120) return 1; // Kelp & Ruins
  if (level <= 450) return 2; // Twilight Ridge
  return 3; // Abyssal / Hadal
}

export function createSeededRng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getRuleLabel(rule: MatchRule): string {
  switch (rule) {
    case 'same':
      return 'Same Pair';
    case 'sum10':
      return 'Sum to 10';
    case 'sum12':
      return 'Sum to 12';
  }
}

export function getRuleFormula(rule: MatchRule): string {
  switch (rule) {
    case 'same':
      return 'A = B';
    case 'sum10':
      return 'A + B = 10';
    case 'sum12':
      return 'A + B = 12';
  }
}

export function getPieceLabel(piece: ChessPiece): string {
  switch (piece) {
    case 'rook':
      return 'Rook (Straight)';
    case 'bishop':
      return 'Bishop (Diagonal)';
    case 'knight':
      return 'Knight (L-Shape)';
  }
}

export function getPieceShortLabel(piece: ChessPiece): string {
  switch (piece) {
    case 'rook':
      return 'Rook';
    case 'bishop':
      return 'Bishop';
    case 'knight':
      return 'Knight';
  }
}

export function getNextPiece(piece: ChessPiece): ChessPiece {
  const idx = PIECES.indexOf(piece);
  return PIECES[(idx + 1) % PIECES.length];
}

/**
 * Picks a random chess piece, weighted (80%) to switch to a different piece
 * so random movement feels lively and varied while staying unpredictable.
 */
export function pickRandomPiece(current: ChessPiece, rng: () => number = Math.random): ChessPiece {
  if (rng() < 0.2) {
    return current;
  }
  const others = PIECES.filter((p) => p !== current);
  return others[Math.floor(rng() * others.length)];
}

/**
 * Computes deterministic configuration for any level 1..999.
 * Caps columns at 7 so touch targets stay comfortably tappable (>=44px) on mobile screens.
 */
export function getLevelConfig(rawLevel: number): LevelConfig {
  const level = Math.max(1, Math.min(MAX_LEVEL, Math.floor(rawLevel)));

  let cols = 4;
  let rows = 3;
  let hasCenterHole = false;
  let tierLabel = 'Shallows';

  if (level <= 3) {
    cols = 4;
    rows = 3;
    tierLabel = 'Shallows';
  } else if (level <= 10) {
    cols = 4;
    rows = 4;
    tierLabel = 'Coral Shelf';
  } else if (level <= 25) {
    cols = 5;
    rows = 4;
    tierLabel = 'Sunlit Reef';
  } else if (level <= 60) {
    cols = 6;
    rows = 4;
    tierLabel = 'Kelp Channel';
  } else if (level <= 120) {
    cols = 6;
    rows = 5;
    tierLabel = 'Pelagic Ridge';
  } else if (level <= 240) {
    cols = 6;
    rows = 6;
    tierLabel = 'Twilight Trench';
  } else if (level <= 450) {
    cols = 7;
    rows = 6;
    tierLabel = 'Midnight Current';
  } else if (level <= 720) {
    cols = 7;
    rows = 7;
    hasCenterHole = true; // 49 - 1 = 48 tiles (always even!)
    tierLabel = 'Abyssal Gate';
  } else {
    cols = 7;
    rows = 8;
    tierLabel = 'Hadal Siege';
  }

  const tileCount = cols * rows - (hasCenterHole ? 1 : 0);

  // First 9 levels cleanly introduce every piece & rule combination
  let initialPiece: ChessPiece;
  let matchRule: MatchRule;
  if (level <= 3) {
    initialPiece = PIECES[level - 1];
    matchRule = RULES[level - 1];
  } else {
    const pieceIdx = (level - 1) % 3;
    const ruleIdx = Math.floor((level - 1) / 3) % 3;
    initialPiece = PIECES[pieceIdx];
    matchRule = RULES[ruleIdx];
  }

  // Every 5th level from 15 onward shifts chess piece every 4 matches
  const shiftPieceEvery = level >= 15 && level % 5 === 0 ? 4 : 0;

  // Boss wave every 10th Campaign level (10, 20, 30, ...)
  const isBossLevel = level % 10 === 0;
  const bossTier = Math.max(0, Math.floor(level / 10) - 1);
  const bossMaxHp = isBossLevel ? Math.min(8, 4 + Math.floor(bossTier / 2)) : 0;
  const bossNameKey = BOSS_NAMES[bossTier % BOSS_NAMES.length];

  // Smooth non-linear fish speed curve from 0.62 (Lv1) to 2.95 (Lv999)
  const progress = (level - 1) / (MAX_LEVEL - 1);
  const curved = Math.pow(progress, 0.58);
  const fishSpeed = Number((0.62 + curved * 2.33).toFixed(2));

  // Spawn interval tightens from 4.8s (Lv1) to 1.65s (Lv999)
  const spawnInterval = Number((4.8 - curved * 3.15).toFixed(2));

  // Concurrent active fish scales from 2 up to 7
  const maxActiveFish = Math.min(7, 2 + Math.floor(curved * 5.2));

  return {
    level,
    cols,
    rows,
    hasCenterHole,
    tileCount,
    matchRule,
    initialPiece,
    shiftPieceEvery,
    fishSpeed,
    spawnInterval,
    maxActiveFish,
    tierLabel,
    isBossLevel,
    bossMaxHp,
    bossNameKey,
  };
}

export function getTodayDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function hashDateString(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 1;
}

/**
 * Generates today's deterministic Daily Challenge board & wave config.
 * Everyone playing on the same date faces the exact same puzzle seed!
 */
export function getDailyChallengeConfig(dateKey: string = getTodayDateKey()): {
  config: LevelConfig;
  seed: number;
  dateKey: string;
} {
  const seed = hashDateString(`zerofish-daily-${dateKey}`);
  const rng = createSeededRng(seed);
  const layouts: { cols: number; rows: number; hasCenterHole: boolean }[] = [
    { cols: 6, rows: 4, hasCenterHole: false }, // 24 tiles
    { cols: 6, rows: 5, hasCenterHole: false }, // 30 tiles
    { cols: 6, rows: 6, hasCenterHole: false }, // 36 tiles
  ];
  const layout = layouts[Math.floor(rng() * layouts.length)];
  const matchRule = RULES[Math.floor(rng() * RULES.length)];
  const initialPiece = PIECES[Math.floor(rng() * PIECES.length)];
  const tileCount = layout.cols * layout.rows - (layout.hasCenterHole ? 1 : 0);

  return {
    dateKey,
    seed,
    config: {
      level: 0,
      cols: layout.cols,
      rows: layout.rows,
      hasCenterHole: layout.hasCenterHole,
      tileCount,
      matchRule,
      initialPiece,
      shiftPieceEvery: 3,
      fishSpeed: Number((1.18 + rng() * 0.34).toFixed(2)),
      spawnInterval: Number((3.15 - rng() * 0.45).toFixed(2)),
      maxActiveFish: 4,
      tierLabel: 'Daily Reef',
      isBossLevel: false,
      bossMaxHp: 0,
      bossNameKey: 'angler',
    },
  };
}

/**
 * Generates progressively harder boards for Endless Survival waves (Wave 1, 2, 3...).
 * Every 5th wave (Wave 5, 10, 15...) unleashes a Reef Boss!
 */
export function getEndlessWaveConfig(rawWave: number): LevelConfig {
  const wave = Math.max(1, Math.floor(rawWave));

  let cols = 4;
  let rows = 4;
  let hasCenterHole = false;

  if (wave === 1) {
    cols = 4;
    rows = 3;
  } else if (wave === 2) {
    cols = 4;
    rows = 4;
  } else if (wave <= 4) {
    cols = 5;
    rows = 4;
  } else if (wave <= 6) {
    cols = 6;
    rows = 4;
  } else if (wave <= 9) {
    cols = 6;
    rows = 5;
  } else if (wave <= 13) {
    cols = 6;
    rows = 6;
  } else if (wave <= 18) {
    cols = 7;
    rows = 6;
  } else {
    cols = 7;
    rows = 7;
    hasCenterHole = true; // 48 tiles, stays even & mobile-tappable
  }

  const tileCount = cols * rows - (hasCenterHole ? 1 : 0);
  const matchRule = RULES[(wave - 1) % RULES.length];
  const initialPiece = PIECES[(wave - 1) % PIECES.length];
  const ramp = Math.min(1, (wave - 1) / 20);
  const fishSpeed = Number((0.72 + Math.pow(ramp, 0.72) * 2.15 + Math.max(0, wave - 21) * 0.04).toFixed(2));
  const spawnInterval = Number(Math.max(1.5, 4.35 - ramp * 2.65).toFixed(2));
  const maxActiveFish = Math.min(7, 2 + Math.floor(wave / 3));

  const isBossLevel = wave % 5 === 0;
  const bossTier = Math.max(0, Math.floor(wave / 5) - 1);
  const bossMaxHp = isBossLevel ? Math.min(9, 4 + bossTier) : 0;
  const bossNameKey = BOSS_NAMES[bossTier % BOSS_NAMES.length];

  return {
    level: wave,
    cols,
    rows,
    hasCenterHole,
    tileCount,
    matchRule,
    initialPiece,
    shiftPieceEvery: wave >= 3 ? 3 : 0,
    fishSpeed,
    spawnInterval,
    maxActiveFish,
    tierLabel: `Wave ${wave}`,
    isBossLevel,
    bossMaxHp,
    bossNameKey,
  };
}
