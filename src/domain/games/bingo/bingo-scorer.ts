import {
  BINGO_MAX_DIMENSION,
  BINGO_MIN_DIMENSION,
  BingoCardData,
  BingoProgress,
} from './bingo-types';

export function validateBingoDimensions(rows: number, cols: number): void {
  for (const [name, value] of [
    ['rows', rows],
    ['cols', cols],
  ] as const) {
    if (!Number.isInteger(value)) {
      throw new Error(`${name} must be an integer`);
    }
    if (value < BINGO_MIN_DIMENSION || value > BINGO_MAX_DIMENSION) {
      throw new Error(`${name} must be between ${BINGO_MIN_DIMENSION} and ${BINGO_MAX_DIMENSION}`);
    }
  }
}

export function bingoCellCount(rows: number, cols: number): number {
  validateBingoDimensions(rows, cols);
  return rows * cols;
}

export function emptyBingoCard(rows: number, cols: number): { cells: string[]; checked: boolean[] } {
  const total = bingoCellCount(rows, cols);
  return {
    cells: Array.from({ length: total }, () => ''),
    checked: Array.from({ length: total }, () => false),
  };
}

export function validateBingoCards(card: BingoCardData): void {
  const total = bingoCellCount(card.rows, card.cols);
  if (card.cells.length !== total) {
    throw new Error('cells must match the grid size');
  }
  if (card.cells.some((cell) => cell.trim() === '')) {
    throw new Error('every cell must be filled');
  }
  if (card.checked.length !== total) {
    throw new Error('checked must match the grid size');
  }
}

export function bingoLineIndexes(rows: number, cols: number): number[][] {
  validateBingoDimensions(rows, cols);
  return Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) => row * cols + col)
  );
}

export function bingoProgress(card: BingoCardData): BingoProgress {
  const lines = bingoLineIndexes(card.rows, card.cols);
  const completeLines = lines.filter((line) => line.every((position) => card.checked[position])).length;
  const bingo = card.checked.length > 0 && card.checked.every(Boolean);
  return { lines: completeLines, bingo };
}

export function toggleBingoCell(checked: readonly boolean[], position: number): boolean[] {
  return checked.map((value, index) => (index === position ? !value : value));
}
