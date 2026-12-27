import { SavedProgress } from './types';

const STORAGE_KEY = 'zerofish_progress_v1';

const DEFAULT_PROGRESS: SavedProgress = {
  highestLevel: 1,
  lastLevel: 1,
  clearedLevels: [],
  bestDefense: 0,
  dailyCompletedDates: [],
  dailyStreak: 0,
  dailyBestTime: null,
  bestEndlessWaves: 0,
  bestEndlessScore: 0,
  totalScore: 0,
  bestRunScore: 0,
};

function writeProgress(next: SavedProgress): SavedProgress {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
  return next;
}

export function loadProgress(): SavedProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    return {
      highestLevel: typeof parsed.highestLevel === 'number' ? Math.max(1, Math.min(999, parsed.highestLevel)) : 1,
      lastLevel: typeof parsed.lastLevel === 'number' ? Math.max(1, Math.min(999, parsed.lastLevel)) : 1,
      clearedLevels: Array.isArray(parsed.clearedLevels)
        ? parsed.clearedLevels.filter((n): n is number => typeof n === 'number' && n >= 1 && n <= 999)
        : [],
      bestDefense: typeof parsed.bestDefense === 'number' ? Math.max(0, parsed.bestDefense) : 0,
      dailyCompletedDates: Array.isArray(parsed.dailyCompletedDates)
        ? parsed.dailyCompletedDates.filter((s): s is string => typeof s === 'string').slice(-60)
        : [],
      dailyStreak: typeof parsed.dailyStreak === 'number' ? Math.max(0, parsed.dailyStreak) : 0,
      dailyBestTime: typeof parsed.dailyBestTime === 'number' ? Math.max(1, parsed.dailyBestTime) : null,
      bestEndlessWaves: typeof parsed.bestEndlessWaves === 'number' ? Math.max(0, parsed.bestEndlessWaves) : 0,
      bestEndlessScore: typeof parsed.bestEndlessScore === 'number' ? Math.max(0, parsed.bestEndlessScore) : 0,
      totalScore:
        typeof parsed.totalScore === 'number'
          ? Math.max(0, Math.floor(parsed.totalScore))
          : typeof parsed.bestEndlessScore === 'number'
            ? Math.max(0, Math.floor(parsed.bestEndlessScore))
            : 0,
      bestRunScore:
        typeof parsed.bestRunScore === 'number'
          ? Math.max(0, Math.floor(parsed.bestRunScore))
          : typeof parsed.bestEndlessScore === 'number'
            ? Math.max(0, Math.floor(parsed.bestEndlessScore))
            : 0,
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveLevelCleared(level: number, defenseReached: number): SavedProgress {
  const current = loadProgress();
  const clearedSet = new Set(current.clearedLevels);
  clearedSet.add(level);
  return writeProgress({
    ...current,
    highestLevel: Math.min(999, Math.max(current.highestLevel, level + 1)),
    lastLevel: Math.min(999, level + 1),
    clearedLevels: Array.from(clearedSet).sort((a, b) => a - b),
    bestDefense: Math.max(current.bestDefense, defenseReached),
  });
}

export function saveLastPlayedLevel(level: number): SavedProgress {
  const current = loadProgress();
  return writeProgress({
    ...current,
    lastLevel: Math.max(1, Math.min(999, level)),
  });
}

function getYesterdayKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) - 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function saveDailyChallengeCleared(
  dateKey: string,
  elapsedSeconds: number,
  defenseReached: number,
): SavedProgress {
  const current = loadProgress();
  const alreadyDone = current.dailyCompletedDates.includes(dateKey);
  const dates = alreadyDone
    ? current.dailyCompletedDates
    : [...current.dailyCompletedDates, dateKey].slice(-60);

  let streak = current.dailyStreak;
  if (!alreadyDone) {
    const yesterday = getYesterdayKey(dateKey);
    streak = current.dailyCompletedDates.includes(yesterday) ? current.dailyStreak + 1 : 1;
  }

  const bestTime =
    current.dailyBestTime === null ? elapsedSeconds : Math.min(current.dailyBestTime, elapsedSeconds);

  return writeProgress({
    ...current,
    dailyCompletedDates: dates,
    dailyStreak: Math.max(1, streak),
    dailyBestTime: bestTime,
    bestDefense: Math.max(current.bestDefense, defenseReached),
  });
}

export function saveEndlessRun(
  wavesCleared: number,
  score: number,
  defenseReached: number,
): SavedProgress {
  const current = loadProgress();
  return writeProgress({
    ...current,
    bestEndlessWaves: Math.max(current.bestEndlessWaves, wavesCleared),
    bestEndlessScore: Math.max(current.bestEndlessScore, score),
    bestDefense: Math.max(current.bestDefense, defenseReached),
  });
}

export function addTotalScore(delta: number, runScore: number): SavedProgress {
  const current = loadProgress();
  const safeDelta = Math.max(0, Math.floor(delta));
  const safeRun = Math.max(0, Math.floor(runScore));
  return writeProgress({
    ...current,
    totalScore: current.totalScore + safeDelta,
    bestRunScore: Math.max(current.bestRunScore, safeRun),
  });
}
