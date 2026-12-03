export const BINGO_MIN_DIMENSION = 2;
export const BINGO_MAX_DIMENSION = 8;
export const BINGO_DEFAULT_DIMENSION = 5;

export interface BingoCardData {
  rows: number;
  cols: number;
  cells: readonly string[];
  checked: readonly boolean[];
}

export interface BingoCardState extends BingoCardData {
  saved: boolean;
}

export interface BingoProgress {
  lines: number;
  bingo: boolean;
}
