import { pickWinnerIndex } from './wheel';

export const MIN_GROUP_COUNT = 2;

export function canGenerateGroups(itemCount: number, groupCount: number): boolean {
  return (
    Number.isInteger(groupCount) &&
    groupCount >= MIN_GROUP_COUNT &&
    groupCount <= itemCount
  );
}

/**
 * Shuffles the items and splits them into `groupCount` groups whose sizes differ
 * by at most 1. The first `itemCount % groupCount` groups get one extra member.
 */
export function generateRandomGroups<T>(
  items: readonly T[],
  groupCount: number,
  random: () => number = Math.random,
): T[][] {
  if (!canGenerateGroups(items.length, groupCount)) {
    return [];
  }

  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = pickWinnerIndex(i + 1, random);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const baseSize = Math.floor(shuffled.length / groupCount);
  const withExtra = shuffled.length % groupCount;
  const groups: T[][] = [];
  let cursor = 0;
  for (let index = 0; index < groupCount; index += 1) {
    const size = baseSize + (index < withExtra ? 1 : 0);
    groups.push(shuffled.slice(cursor, cursor + size));
    cursor += size;
  }
  return groups;
}
