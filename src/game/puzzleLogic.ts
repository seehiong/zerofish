import { ChessPiece, LevelConfig, MatchRule, TileModel } from './types';

export interface ValidMovePair {
  a: TileModel;
  b: TileModel;
}

export function isValidNumberMatch(a: number, b: number, rule: MatchRule): boolean {
  switch (rule) {
    case 'same':
      return a === b;
    case 'sum10':
      return a + b === 10;
    case 'sum12':
      return a + b === 12;
  }
}

export function generatePairsForRule(pairCount: number, rule: MatchRule, rng: () => number): [number, number][] {
  const pool: [number, number][] =
    rule === 'same'
      ? [
          [1, 1],
          [2, 2],
          [3, 3],
          [4, 4],
          [5, 5],
          [6, 6],
          [7, 7],
          [8, 8],
          [9, 9],
        ]
      : rule === 'sum10'
        ? [
            [1, 9],
            [2, 8],
            [3, 7],
            [4, 6],
            [5, 5],
          ]
        : [
            [3, 9],
            [4, 8],
            [5, 7],
            [6, 6],
          ];

  const pairs: [number, number][] = [];
  for (let i = 0; i < pairCount; i++) {
    const pick = pool[Math.floor(rng() * pool.length)];
    // Randomly flip order for variety
    if (rng() > 0.5) {
      pairs.push([pick[1], pick[0]]);
    } else {
      pairs.push([pick[0], pick[1]]);
    }
  }
  return pairs;
}

export function buildOccupancyGrid(tiles: TileModel[], rows: number, cols: number): boolean[][] {
  const grid: boolean[][] = Array.from({ length: rows }, () => Array(cols).fill(false));
  for (const tile of tiles) {
    if (!tile.cleared) {
      grid[tile.row][tile.col] = true;
    }
  }
  return grid;
}

/**
 * Validates strict chess movement rules between two board coordinates.
 * - Rook (Castle): straight horizontal or vertical with no active tiles blocking the path.
 * - Bishop: diagonal with no active tiles blocking the path.
 * - Knight (Horse): L-shape (2+1), jumps over any intervening tiles.
 */
export function isValidChessMove(
  r1: number,
  c1: number,
  r2: number,
  c2: number,
  piece: ChessPiece,
  occupied: boolean[][],
): boolean {
  if (r1 === r2 && c1 === c2) return false;
  const dr = r2 - r1;
  const dc = c2 - c1;
  const adr = Math.abs(dr);
  const adc = Math.abs(dc);

  if (piece === 'knight') {
    return (adr === 2 && adc === 1) || (adr === 1 && adc === 2);
  }

  if (piece === 'rook') {
    if (dr !== 0 && dc !== 0) return false;
    const stepR = Math.sign(dr);
    const stepC = Math.sign(dc);
    let r = r1 + stepR;
    let c = c1 + stepC;
    while (r !== r2 || c !== c2) {
      if (occupied[r]?.[c]) return false;
      r += stepR;
      c += stepC;
    }
    return true;
  }

  // Bishop
  if (adr !== adc) return false;
  const stepR = Math.sign(dr);
  const stepC = Math.sign(dc);
  let r = r1 + stepR;
  let c = c1 + stepC;
  while (r !== r2 || c !== c2) {
    if (occupied[r]?.[c]) return false;
    r += stepR;
    c += stepC;
  }
  return true;
}

export function getReachableTileIds(
  from: TileModel,
  tiles: TileModel[],
  rows: number,
  cols: number,
  piece: ChessPiece,
): Set<string> {
  const occupied = buildOccupancyGrid(tiles, rows, cols);
  const reachable = new Set<string>();
  for (const other of tiles) {
    if (other.cleared || other.id === from.id) continue;
    if (isValidChessMove(from.row, from.col, other.row, other.col, piece, occupied)) {
      reachable.add(other.id);
    }
  }
  return reachable;
}

export function findValidMoves(
  tiles: TileModel[],
  rows: number,
  cols: number,
  piece: ChessPiece,
  rule: MatchRule,
): ValidMovePair[] {
  const active = tiles.filter((t) => !t.cleared);
  if (active.length < 2) return [];
  const occupied = buildOccupancyGrid(active, rows, cols);
  const moves: ValidMovePair[] = [];

  for (let i = 0; i < active.length; i++) {
    const a = active[i];
    for (let j = i + 1; j < active.length; j++) {
      const b = active[j];
      if (!isValidNumberMatch(a.value, b.value, rule)) continue;
      if (isValidChessMove(a.row, a.col, b.row, b.col, piece, occupied)) {
        moves.push({ a, b });
      }
    }
  }
  return moves;
}

function getAllPlayableCells(rows: number, cols: number, hasCenterHole: boolean): { row: number; col: number }[] {
  const centerR = Math.floor(rows / 2);
  const centerC = Math.floor(cols / 2);
  const cells: { row: number; col: number }[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (hasCenterHole && r === centerR && c === centerC) continue;
      cells.push({ row: r, col: c });
    }
  }
  return cells;
}

function shuffleInPlace<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function pairUpActiveTiles(active: TileModel[], rule: MatchRule): [TileModel, TileModel][] {
  const used = new Set<string>();
  const pairs: [TileModel, TileModel][] = [];
  for (let i = 0; i < active.length; i++) {
    const a = active[i];
    if (used.has(a.id)) continue;
    for (let j = i + 1; j < active.length; j++) {
      const b = active[j];
      if (used.has(b.id)) continue;
      if (isValidNumberMatch(a.value, b.value, rule)) {
        used.add(a.id);
        used.add(b.id);
        pairs.push([a, b]);
        break;
      }
    }
  }
  return pairs;
}

function findImmediateAdjacentChessPairs(
  cells: { row: number; col: number }[],
  piece: ChessPiece,
): [{ row: number; col: number }, { row: number; col: number }][] {
  const result: [{ row: number; col: number }, { row: number; col: number }][] = [];
  for (let i = 0; i < cells.length; i++) {
    const a = cells[i];
    for (let j = i + 1; j < cells.length; j++) {
      const b = cells[j];
      const dr = Math.abs(a.row - b.row);
      const dc = Math.abs(a.col - b.col);
      if (piece === 'rook' && dr + dc === 1) {
        result.push([a, b]);
      } else if (piece === 'bishop' && dr === 1 && dc === 1) {
        result.push([a, b]);
      } else if (piece === 'knight' && ((dr === 2 && dc === 1) || (dr === 1 && dc === 2))) {
        result.push([a, b]);
      }
    }
  }
  return result;
}

/**
 * Generates an initial grid for a level, guaranteed to have valid moves.
 */
export function generateLevelBoard(config: LevelConfig, rng: () => number): TileModel[] {
  const cells = getAllPlayableCells(config.rows, config.cols, config.hasCenterHole);
  const pairCount = Math.floor(cells.length / 2);
  const numberPairs = generatePairsForRule(pairCount, config.matchRule, rng);
  const flatValues: number[] = [];
  for (const [x, y] of numberPairs) {
    flatValues.push(x, y);
  }

  // Guarantee multiple valid opening moves so players don't hit an immediate reshuffle
  const targetOpeningMoves = Math.min(4, Math.max(2, Math.floor(pairCount / 2)));
  const minOpeningMoves = Math.min(3, pairCount);
  let bestTiles: TileModel[] = [];
  let bestMoveCount = -1;

  for (let attempt = 0; attempt < 24; attempt++) {
    shuffleInPlace(flatValues, rng);
    const candidate: TileModel[] = cells.map((cell, idx) => ({
      id: `tile-${config.level}-${idx}`,
      row: cell.row,
      col: cell.col,
      value: flatValues[idx],
      cleared: false,
    }));
    const moveCount = findValidMoves(candidate, config.rows, config.cols, config.initialPiece, config.matchRule).length;
    if (moveCount > bestMoveCount) {
      bestMoveCount = moveCount;
      bestTiles = candidate;
    }
    if (moveCount >= targetOpeningMoves) {
      return candidate;
    }
  }

  if (bestMoveCount >= minOpeningMoves) {
    return bestTiles;
  }

  return reshuffleBoardForValidMoves(
    bestTiles,
    config.rows,
    config.cols,
    config.hasCenterHole,
    config.initialPiece,
    config.matchRule,
    rng,
  );
}

/**
 * Auto-reshuffles remaining active tiles and repositions them onto board cells
 * so that multiple guaranteed unblocked legal chess moves exist (up to 3 when >= 6 tiles remain).
 */
export function reshuffleBoardForValidMoves(
  tiles: TileModel[],
  rows: number,
  cols: number,
  hasCenterHole: boolean,
  piece: ChessPiece,
  rule: MatchRule,
  rng: () => number = Math.random,
): TileModel[] {
  const active = tiles.filter((t) => !t.cleared);
  if (active.length < 2) return tiles;

  const targetMoves = Math.min(3, Math.floor(active.length / 2));
  const beforeSig = active
    .map((t) => `${t.row},${t.col}:${t.value}`)
    .sort()
    .join('|');

  // Attempt 1: In-place value shuffle on current positions, requiring targetMoves distinct from before
  const currentCoords = active.map((t) => ({ row: t.row, col: t.col }));
  let bestCandidate: TileModel[] | null = null;
  let bestMoves = 0;

  for (let attempt = 0; attempt < 48; attempt++) {
    const values = active.map((t) => t.value);
    shuffleInPlace(values, rng);
    const candidate = active.map((t, i) => ({
      ...t,
      row: currentCoords[i].row,
      col: currentCoords[i].col,
      value: values[i],
    }));
    const sig = candidate
      .map((t) => `${t.row},${t.col}:${t.value}`)
      .sort()
      .join('|');
    if (sig === beforeSig) continue;

    const moves = findValidMoves(candidate, rows, cols, piece, rule).length;
    if (moves > bestMoves) {
      bestMoves = moves;
      bestCandidate = candidate;
    }
    if (moves >= targetMoves) {
      return candidate;
    }
  }

  // Attempt 2: Reposition tiles onto playable board cells with guaranteed immediate chess-adjacent pair(s)
  const allCells = getAllPlayableCells(rows, cols, hasCenterHole);
  const chessPairs = findImmediateAdjacentChessPairs(allCells, piece);
  shuffleInPlace(chessPairs, rng);

  const valuePairs = pairUpActiveTiles(active, rule);
  const usedCellKeys = new Set<string>();
  const placed: TileModel[] = [];
  const placedIds = new Set<string>();

  // Place up to 3 pairs on guaranteed immediate (unblockable!) chess moves
  const targetGuaranteed = Math.min(valuePairs.length, targetMoves);
  let guaranteedPlaced = 0;

  for (const [cA, cB] of chessPairs) {
    if (guaranteedPlaced >= targetGuaranteed) break;
    const keyA = `${cA.row},${cA.col}`;
    const keyB = `${cB.row},${cB.col}`;
    if (usedCellKeys.has(keyA) || usedCellKeys.has(keyB)) continue;

    const [tA, tB] = valuePairs[guaranteedPlaced];
    usedCellKeys.add(keyA);
    usedCellKeys.add(keyB);
    placedIds.add(tA.id);
    placedIds.add(tB.id);
    placed.push({ ...tA, row: cA.row, col: cA.col }, { ...tB, row: cB.row, col: cB.col });
    guaranteedPlaced++;
  }

  // Place all remaining tiles onto remaining open playable cells
  const remainingTiles = active.filter((t) => !placedIds.has(t.id));
  const remainingCells = allCells.filter((c) => !usedCellKeys.has(`${c.row},${c.col}`));
  shuffleInPlace(remainingCells, rng);

  for (let i = 0; i < remainingTiles.length; i++) {
    const cell = remainingCells[i];
    placed.push({
      ...remainingTiles[i],
      row: cell.row,
      col: cell.col,
    });
  }

  // Safety check: if Attempt 1 actually found more moves than Attempt 2, return Attempt 1's best
  const placedMoves = findValidMoves(placed, rows, cols, piece, rule).length;
  if (bestCandidate && bestMoves > placedMoves) {
    return bestCandidate;
  }

  return placed;
}
