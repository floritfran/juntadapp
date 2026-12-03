import {
  bingoCellCount,
  bingoLineIndexes,
  bingoProgress,
  emptyBingoCard,
  toggleBingoCell,
  validateBingoCards,
  validateBingoDimensions,
} from '../../../../src/domain/games/bingo/bingo-scorer';
import { BingoCardData } from '../../../../src/domain/games/bingo/bingo-types';

const card = (
  rows: number,
  cols: number,
  checkedPositions: number[],
  filled = true
): BingoCardData => ({
  rows,
  cols,
  cells: Array.from({ length: rows * cols }, (_, index) =>
    filled ? String(index + 1) : index === 0 ? '' : 'x'
  ),
  checked: Array.from({ length: rows * cols }, (_, index) => checkedPositions.includes(index)),
});

describe('Bingo - dimensiones', () => {
  test('valida filas y columnas dentro del rango', () => {
    expect(() => validateBingoDimensions(5, 5)).not.toThrow();
    expect(() => validateBingoDimensions(2, 8)).not.toThrow();
    expect(() => validateBingoDimensions(1, 5)).toThrow();
    expect(() => validateBingoDimensions(5, 9)).toThrow();
    expect(() => validateBingoDimensions(4.5, 5)).toThrow();
  });

  test('calcula el total de casilleros', () => {
    expect(bingoCellCount(3, 4)).toBe(12);
  });

  test('genera un cartón vacío del tamaño correcto', () => {
    const empty = emptyBingoCard(2, 3);
    expect(empty.cells).toEqual(['', '', '', '', '', '']);
    expect(empty.checked).toEqual([false, false, false, false, false, false]);
  });
});

describe('Bingo - cartón', () => {
  test('exige que todos los casilleros estén completos', () => {
    expect(() => validateBingoCards(card(2, 2, []))).not.toThrow();
    expect(() => validateBingoCards(card(2, 2, [], false))).toThrow();
  });

  test('rechaza un tamaño que no coincide con la grilla', () => {
    expect(() =>
      validateBingoCards({ rows: 2, cols: 2, cells: ['a', 'b'], checked: [false, false, false, false] })
    ).toThrow();
  });
});

describe('Bingo - líneas y bingo', () => {
  test('sin casilleros tildados no hay líneas', () => {
    expect(bingoProgress(card(3, 3, []))).toEqual({ lines: 0, bingo: false });
  });

  test('detecta una fila completa', () => {
    expect(bingoProgress(card(3, 3, [3, 4, 5]))).toEqual({ lines: 1, bingo: false });
  });

  test('ignora columnas y diagonales completas', () => {
    expect(bingoProgress(card(3, 3, [1, 4, 7]))).toEqual({ lines: 0, bingo: false });
    expect(bingoProgress(card(3, 3, [0, 4, 8]))).toEqual({ lines: 0, bingo: false });
    expect(bingoProgress(card(3, 3, [2, 4, 6]))).toEqual({ lines: 0, bingo: false });
  });

  test('cuenta solo filas horizontales completas', () => {
    expect(bingoLineIndexes(3, 4)).toHaveLength(3);
    const full = bingoProgress(card(2, 2, [0, 1, 2, 3]));
    expect(full).toEqual({ lines: 2, bingo: true });
  });

  test('bingo cuando todos los casilleros están tildados', () => {
    const grid = card(3, 3, []);
    const allChecked = { ...grid, checked: grid.checked.map(() => true) };
    expect(bingoProgress(allChecked)).toEqual({ lines: 3, bingo: true });
  });
});

describe('Bingo - tildar', () => {
  test('alterna el casillero sin mutar el original', () => {
    const original = [false, false];
    const next = toggleBingoCell(original, 1);
    expect(next).toEqual([false, true]);
    expect(original).toEqual([false, false]);
    expect(toggleBingoCell(next, 1)).toEqual([false, false]);
  });
});
