import {
  chinChonActiveTotals,
  chinChonTotals,
  chinChonWinners,
  isChinChonMatchOver,
  nextChinChonRound,
  validateChinChonPoints,
} from '../../../../src/domain/games/chin-chon/chin-chon-scorer';
import { ChinChonRoundEntry } from '../../../../src/domain/games/chin-chon/chin-chon-types';

const entry = (round: number, personId: string, points: number): ChinChonRoundEntry => ({
  round,
  personId,
  points,
});

describe('Chin Chon - validación de puntos', () => {
  test('acepta -10 y naturales', () => {
    expect(() => validateChinChonPoints(-10)).not.toThrow();
    expect(() => validateChinChonPoints(0)).not.toThrow();
    expect(() => validateChinChonPoints(25)).not.toThrow();
  });

  test('rechaza negativos distintos de -10 y valores no enteros', () => {
    expect(() => validateChinChonPoints(-5)).toThrow();
    expect(() => validateChinChonPoints(-11)).toThrow();
    expect(() => validateChinChonPoints(1.5)).toThrow();
    expect(() => validateChinChonPoints(Number.NaN)).toThrow();
  });
});

describe('Chin Chon - totales', () => {
  test('arrancan en cero y suman los puntos de cada ronda', () => {
    const entries = [entry(1, 'a', 20), entry(2, 'a', -10), entry(1, 'b', 15)];
    expect(chinChonTotals(['a', 'b'], entries)).toEqual([
      { personId: 'a', total: 10, eliminated: false },
      { personId: 'b', total: 15, eliminated: false },
    ]);
  });

  test('ordena de menor a mayor puntaje y respeta el orden en empates', () => {
    const entries = [entry(1, 'a', 30), entry(1, 'b', 10), entry(1, 'c', 20)];
    expect(chinChonTotals(['a', 'b', 'c'], entries).map((row) => row.personId)).toEqual([
      'b',
      'c',
      'a',
    ]);
    expect(chinChonTotals(['a', 'b'], []).map((row) => row.personId)).toEqual(['a', 'b']);
  });

  test('queda eliminado al superar 100 puntos, no al llegar justo a 100', () => {
    const totals = chinChonTotals(['a', 'b', 'c'], [
      entry(1, 'a', 100),
      entry(1, 'b', 101),
      entry(1, 'c', 100),
    ]);
    expect(totals.map((row) => row.eliminated)).toEqual([false, false, true]);
  });

  test('los jugadores eliminados no cuentan como activos', () => {
    const totals = chinChonTotals(['a', 'b', 'c'], [
      entry(1, 'a', 120),
      entry(1, 'b', 30),
      entry(1, 'c', 40),
    ]);
    expect(chinChonActiveTotals(totals).map((row) => row.personId)).toEqual(['b', 'c']);
  });

  test('ignora entradas de jugadores desconocidos', () => {
    expect(chinChonTotals(['a'], [entry(1, 'z', 50)])).toEqual([
      { personId: 'a', total: 0, eliminated: false },
    ]);
  });
});

describe('Chin Chon - fin de partida y ganador', () => {
  test('la partida termina cuando queda un solo jugador activo', () => {
    const oneActive = chinChonTotals(['a', 'b'], [entry(1, 'a', 120), entry(1, 'b', 40)]);
    expect(isChinChonMatchOver(oneActive)).toBe(true);
    const twoActive = chinChonTotals(['a', 'b'], [entry(1, 'a', 90), entry(1, 'b', 40)]);
    expect(isChinChonMatchOver(twoActive)).toBe(false);
  });

  test('gana el último jugador activo', () => {
    const totals = chinChonTotals(['a', 'b', 'c'], [
      entry(1, 'a', 120),
      entry(1, 'b', 110),
      entry(1, 'c', 80),
    ]);
    expect(chinChonWinners(totals)).toEqual(['c']);
  });

  test('si se termina antes, gana el menor puntaje entre los activos', () => {
    const totals = chinChonTotals(['a', 'b', 'c'], [
      entry(1, 'a', 90),
      entry(1, 'b', 30),
      entry(1, 'c', 60),
    ]);
    expect(chinChonWinners(totals)).toEqual(['b']);
  });

  test('devuelve todos los empatados con el menor puntaje', () => {
    const totals = chinChonTotals(['a', 'b', 'c'], [
      entry(1, 'a', 20),
      entry(1, 'b', 20),
      entry(1, 'c', 40),
    ]);
    expect(chinChonWinners(totals)).toEqual(['a', 'b']);
  });

  test('si todos superaron 100, gana el menor puntaje', () => {
    const totals = chinChonTotals(['a', 'b'], [entry(1, 'a', 130), entry(1, 'b', 120)]);
    expect(chinChonWinners(totals)).toEqual(['b']);
  });

  test('sin jugadores no hay ganador', () => {
    expect(chinChonWinners([])).toEqual([]);
  });
});

describe('Chin Chon - rondas', () => {
  test('la próxima ronda es la siguiente a la última cargada', () => {
    expect(nextChinChonRound([])).toBe(1);
    expect(nextChinChonRound([entry(1, 'a', 10), entry(2, 'a', 20)])).toBe(3);
  });
});
