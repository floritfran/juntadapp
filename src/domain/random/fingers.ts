import { pickWinnerIndex } from './wheel';

export function pickWinnerFinger<T>(fingers: readonly T[], random: () => number = Math.random): T | null {
  if (fingers.length === 0) {
    return null;
  }
  const index = pickWinnerIndex(fingers.length, random);
  return fingers[index] ?? null;
}
