import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zerofish-tests-'));

after(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

async function loadTsModule(relPath, extraReplacements = []) {
  const fullPath = path.join(rootDir, relPath);
  let src = fs.readFileSync(fullPath, 'utf8');
  // Strip type-only relative imports (./types) so Node --experimental-strip-types can execute standalone
  src = src.replace(/^import\s+\{[^}]*\}\s+from\s+['"]\.\/types['"];?\r?\n/gm, '');
  for (const [pattern, replacement] of extraReplacements) {
    src = src.replace(pattern, replacement);
  }
  const outPath = path.join(tmpDir, path.basename(relPath));
  fs.writeFileSync(outPath, src, 'utf8');
  return import(pathToFileURL(outPath).href);
}

const levels = await loadTsModule('src/game/levels.ts');
const puzzle = await loadTsModule('src/game/puzzleLogic.ts');
const vendorPersistenceUrl = pathToFileURL(
  path.join(rootDir, 'vendor/seahill-engine/persistence.js'),
).href;
const storage = await loadTsModule('src/game/storage.ts', [
  ['../../vendor/seahill-engine/index.js', vendorPersistenceUrl],
]);

function createMockLocalStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { data.set(k, String(v)); },
    removeItem: (k) => { data.delete(k); },
    clear: () => { data.clear(); },
  };
}

describe('puzzleLogic', () => {
  it('generates opening boards with multiple valid moves across levels 1..100', () => {
    for (let level = 1; level <= 100; level++) {
      const cfg = levels.getLevelConfig(level);
      const rng = levels.createSeededRng(level * 9973 + 42);
      const tiles = puzzle.generateLevelBoard(cfg, rng);
      const moves = puzzle.findValidMoves(tiles, cfg.rows, cfg.cols, cfg.initialPiece, cfg.matchRule);
      const minExpected = Math.min(3, Math.floor(tiles.length / 2));
      assert.ok(
        moves.length >= minExpected,
        `Level ${level} (${cfg.cols}x${cfg.rows} ${cfg.initialPiece} ${cfg.matchRule}) opened with only ${moves.length} moves (expected >= ${minExpected})`,
      );
    }
  });

  it('reshuffleBoardForValidMoves guarantees multiple valid moves, unique coords, and changes board', () => {
    let totalReshuffles = 0;
    for (let level = 1; level <= 100; level++) {
      const cfg = levels.getLevelConfig(level);
      const rng = levels.createSeededRng(level * 9973 + 42);
      let tiles = puzzle.generateLevelBoard(cfg, rng);
      let piece = cfg.initialPiece;
      let reshuffles = 0;
      let safety = 0;
      while (tiles.filter((t) => !t.cleared).length > 0 && safety++ < 250) {
        const active = tiles.filter((t) => !t.cleared);
        let moves = puzzle.findValidMoves(active, cfg.rows, cfg.cols, piece, cfg.matchRule);
        if (moves.length === 0) {
          totalReshuffles++;
          reshuffles++;
          const beforeSig = active.map((t) => `${t.row},${t.col}:${t.value}`).sort().join('|');
          const updated = puzzle.reshuffleBoardForValidMoves(
            active,
            cfg.rows,
            cfg.cols,
            cfg.hasCenterHole,
            piece,
            cfg.matchRule,
            levels.createSeededRng(level * 9973 + reshuffles * 6007),
          );
          const afterSig = updated.map((t) => `${t.row},${t.col}:${t.value}`).sort().join('|');
          assert.notEqual(afterSig, beforeSig, `Level ${level} reshuffle left board identical`);

          const coords = new Set(updated.map((t) => `${t.row},${t.col}`));
          assert.equal(coords.size, updated.length, `Level ${level} reshuffle duplicated coordinates`);

          moves = puzzle.findValidMoves(updated, cfg.rows, cfg.cols, piece, cfg.matchRule);
          const minExpected = Math.min(3, Math.floor(updated.length / 2));
          assert.ok(
            moves.length >= minExpected,
            `Level ${level} reshuffle with ${updated.length} tiles produced only ${moves.length} moves (expected >= ${minExpected})`,
          );
          tiles = updated;
        }
        const pick = moves[0];
        pick.a.cleared = true;
        pick.b.cleared = true;
      }
    }
    assert.ok(totalReshuffles >= 0);
  });

  it('keeps reshuffles low on key levels (1, 2, 3, 4, 5, 22) in fixed mode', () => {
    for (const level of [1, 2, 3, 4, 5, 22]) {
      const cfg = levels.getLevelConfig(level);
      const rng = levels.createSeededRng(level * 9973 + 42);
      let tiles = puzzle.generateLevelBoard(cfg, rng);
      const piece = cfg.initialPiece;
      let reshuffles = 0;
      let consecutiveReshuffles = 0;
      let maxConsecutive = 0;
      let safety = 0;
      while (tiles.filter((t) => !t.cleared).length > 0 && safety++ < 100) {
        const active = tiles.filter((t) => !t.cleared);
        let moves = puzzle.findValidMoves(active, cfg.rows, cfg.cols, piece, cfg.matchRule);
        if (moves.length === 0) {
          reshuffles++;
          consecutiveReshuffles++;
          maxConsecutive = Math.max(maxConsecutive, consecutiveReshuffles);
          tiles = puzzle.reshuffleBoardForValidMoves(
            active,
            cfg.rows,
            cfg.cols,
            cfg.hasCenterHole,
            piece,
            cfg.matchRule,
            levels.createSeededRng(level * 9973 + reshuffles * 6007),
          );
          moves = puzzle.findValidMoves(tiles, cfg.rows, cfg.cols, piece, cfg.matchRule);
        } else {
          consecutiveReshuffles = 0;
        }
        const pick = moves[0];
        pick.a.cleared = true;
        pick.b.cleared = true;
      }
      assert.ok(
        maxConsecutive <= 2,
        `Level ${level} had ${maxConsecutive} consecutive reshuffles (total ${reshuffles})`,
      );
    }
  });
});

describe('levels & pace tuning', () => {
  it('slows fish speed in relaxed mode and keeps grace/stun constants gentle', () => {
    assert.equal(levels.RELAXED_START_GRACE_SECONDS, 5.0);
    assert.ok(levels.RELAXED_STUN_SECONDS > levels.STUN_DURATION_SECONDS);
    assert.ok(levels.RELAXED_STARTING_DEFENSE >= 2);

    const base = levels.getLevelConfig(22).fishSpeed;
    assert.ok(levels.getEffectiveFishSpeed(base, 'relaxed') < base);
    assert.equal(levels.getEffectiveFishSpeed(base, 'normal'), base);
  });
});

describe('storage & settings persistence', () => {
  it('defaults to relaxed pace and fixed piece mode and persists changes', () => {
    const prev = globalThis.window;
    globalThis.window = { localStorage: createMockLocalStorage() };
    try {
      assert.deepEqual(storage.loadSettings(), {
        paceMode: 'relaxed',
        movementMode: 'fixed',
      });

      storage.saveSettings({ paceMode: 'normal' });
      assert.deepEqual(storage.loadSettings(), {
        paceMode: 'normal',
        movementMode: 'fixed',
      });

      storage.saveLastPlayedLevel(22);
      assert.equal(storage.loadProgress().lastLevel, 22);

      storage.saveLevelCleared(22, 7);
      const progress = storage.loadProgress();
      assert.equal(progress.lastLevel, 23);
      assert.ok(progress.clearedLevels.includes(22));
      assert.equal(progress.bestDefense, 7);
    } finally {
      globalThis.window = prev;
    }
  });
});
