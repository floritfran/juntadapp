import {
  DEFAULT_SPIN_TURNS,
  pickWinnerIndex,
  sliceAngleDegrees,
  targetRotation,
} from '../../../src/domain/random/wheel';

describe('sliceAngleDegrees', () => {
  test('divides the circle evenly', () => {
    expect(sliceAngleDegrees(2)).toBe(180);
    expect(sliceAngleDegrees(4)).toBe(90);
    expect(sliceAngleDegrees(8)).toBe(45);
  });
});

describe('pickWinnerIndex', () => {
  test('maps a random value to an index in range', () => {
    expect(pickWinnerIndex(4, () => 0)).toBe(0);
    expect(pickWinnerIndex(4, () => 0.25)).toBe(1);
    expect(pickWinnerIndex(4, () => 0.5)).toBe(2);
    expect(pickWinnerIndex(4, () => 0.99)).toBe(3);
  });

  test('never returns an out of range index', () => {
    expect(pickWinnerIndex(3, () => 1)).toBe(2);
    expect(pickWinnerIndex(3, () => 1.5)).toBe(2);
    expect(pickWinnerIndex(3, () => -1)).toBe(0);
  });

  test('returns -1 when there are no options', () => {
    expect(pickWinnerIndex(0, () => 0.5)).toBe(-1);
  });

  test('handles a large number of options', () => {
    expect(pickWinnerIndex(200, () => 0)).toBe(0);
    expect(pickWinnerIndex(200, () => 0.999)).toBe(199);
    const rotation = targetRotation(0, 199, 200);
    const center = 199.5 * sliceAngleDegrees(200);
    const landed = (((rotation % 360) + center) % 360 + 360) % 360;
    expect(Math.min(landed, 360 - landed)).toBeCloseTo(0, 6);
  });
});

describe('targetRotation', () => {
  test('leaves the winning slice under the pointer', () => {
    for (let count = 2; count <= 12; count += 1) {
      for (let winnerIndex = 0; winnerIndex < count; winnerIndex += 1) {
        const rotation = targetRotation(0, winnerIndex, count);
        const center = (winnerIndex + 0.5) * sliceAngleDegrees(count);
        const landed = (((rotation % 360) + center) % 360 + 360) % 360;
        expect(Math.min(landed, 360 - landed)).toBeCloseTo(0, 6);
      }
    }
  });

  test('always spins forward at least the requested number of turns', () => {
    const current = 2070;
    const rotation = targetRotation(current, 2, 5, 4);
    expect(rotation - current).toBeGreaterThanOrEqual(4 * 360);
    expect(rotation).toBeGreaterThan(current);
  });

  test('accumulates rotation across consecutive spins', () => {
    const first = targetRotation(0, 1, 4);
    const second = targetRotation(first, 3, 4);
    expect(second - first).toBeGreaterThanOrEqual(DEFAULT_SPIN_TURNS * 360);
  });

  test('keeps the final angle independent of the starting rotation', () => {
    for (let winnerIndex = 0; winnerIndex < 6; winnerIndex += 1) {
      const fromZero = targetRotation(0, winnerIndex, 6);
      const fromSomewhere = targetRotation(1533, winnerIndex, 6);
      expect(((fromZero % 360) + 360) % 360).toBeCloseTo(((fromSomewhere % 360) + 360) % 360, 6);
    }
  });
});
