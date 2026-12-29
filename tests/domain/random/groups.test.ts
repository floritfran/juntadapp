import {
  MIN_GROUP_COUNT,
  canGenerateGroups,
  generateRandomGroups,
} from '../../../src/domain/random/groups';

describe('canGenerateGroups', () => {
  test('requires at least 2 groups and no more groups than items', () => {
    expect(canGenerateGroups(0, 2)).toBe(false);
    expect(canGenerateGroups(1, 2)).toBe(false);
    expect(canGenerateGroups(4, 1)).toBe(false);
    expect(canGenerateGroups(4, 0)).toBe(false);
    expect(canGenerateGroups(4, -2)).toBe(false);
    expect(canGenerateGroups(4, 5)).toBe(false);
    expect(canGenerateGroups(4, 2.5)).toBe(false);
    expect(MIN_GROUP_COUNT).toBe(2);
  });

  test('accepts valid counts including one group per item', () => {
    expect(canGenerateGroups(2, 2)).toBe(true);
    expect(canGenerateGroups(5, 2)).toBe(true);
    expect(canGenerateGroups(4, 4)).toBe(true);
    expect(canGenerateGroups(20, 3)).toBe(true);
  });
});

describe('generateRandomGroups', () => {
  test('returns no groups for invalid inputs', () => {
    expect(generateRandomGroups([], 2)).toEqual([]);
    expect(generateRandomGroups(['Ana', 'Beto'], 1)).toEqual([]);
    expect(generateRandomGroups(['Ana', 'Beto'], 3)).toEqual([]);
    expect(generateRandomGroups(['Ana', 'Beto'], 2.5)).toEqual([]);
  });

  test('uses the injectable RNG deterministically', () => {
    const names = ['Ana', 'Beto', 'Cami', 'Dani', 'Eli'];
    expect(generateRandomGroups(names, 2, () => 0)).toEqual([
      ['Beto', 'Cami', 'Dani'],
      ['Eli', 'Ana'],
    ]);
    expect(generateRandomGroups(names, 2, () => 0.999999)).toEqual([
      ['Ana', 'Beto', 'Cami'],
      ['Dani', 'Eli'],
    ]);
  });

  test('alters the grouping when regenerated with a different random sequence', () => {
    const names = ['Ana', 'Beto', 'Cami', 'Dani', 'Eli'];
    const first = generateRandomGroups(names, 2, () => 0);
    const second = generateRandomGroups(names, 2, () => 0.999999);
    expect(first).not.toEqual(second);
  });

  test('splits evenly when divisible, otherwise distributes the remainder one per group', () => {
    expect(generateRandomGroups(['A', 'B', 'C', 'D', 'E', 'F'], 3, () => 0.5)
      .map((group) => group.length)).toEqual([2, 2, 2]);
    expect(generateRandomGroups(['A', 'B', 'C', 'D', 'E', 'F', 'G'], 3, () => 0.5)
      .map((group) => group.length)).toEqual([3, 2, 2]);
    expect(generateRandomGroups(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], 3, () => 0.5)
      .map((group) => group.length)).toEqual([3, 3, 2]);
    expect(generateRandomGroups(['A', 'B', 'C', 'D', 'E'], 2, () => 0.5)
      .map((group) => group.length)).toEqual([3, 2]);
  });

  test('never leaves a group empty and keeps sizes within one member for any valid count', () => {
    for (let total = 2; total <= 25; total += 1) {
      const items = Array.from({ length: total }, (_, index) => `P${index}`);
      for (let groupCount = 2; groupCount <= total; groupCount += 1) {
        const groups = generateRandomGroups(items, groupCount);
        expect(groups).toHaveLength(groupCount);
        const sizes = groups.map((group) => group.length);
        expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
        expect(Math.min(...sizes)).toBeGreaterThanOrEqual(1);
        expect(groups.flat().sort()).toEqual([...items].sort());
      }
    }
  });

  test('works with arbitrary item types without mutating the source', () => {
    const items = [{ id: 1 }, { id: 2 }, { id: 3 }];
    const snapshot = [...items];
    const groups = generateRandomGroups(items, 2, () => 0.25);
    expect(items).toEqual(snapshot);
    expect(groups.flat().map((item) => item.id).sort()).toEqual([1, 2, 3]);
    expect(groups.map((group) => group.length).sort()).toEqual([1, 2]);
  });
});
