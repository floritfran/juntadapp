export const DEFAULT_SPIN_TURNS = 6;

export function sliceAngleDegrees(count: number): number {
  return 360 / count;
}

export function pickWinnerIndex(count: number, random: () => number = Math.random): number {
  if (count <= 0) {
    return -1;
  }
  const value = random();
  const bounded = Math.min(Math.max(value, 0), 1 - Number.EPSILON);
  return Math.floor(bounded * count);
}

export function targetRotation(
  currentRotation: number,
  winnerIndex: number,
  count: number,
  turns: number = DEFAULT_SPIN_TURNS,
): number {
  const angle = sliceAngleDegrees(count);
  const desired = (360 - (winnerIndex + 0.5) * angle) % 360;
  const current = ((currentRotation % 360) + 360) % 360;
  const delta = (desired - current + 360) % 360;
  return currentRotation + turns * 360 + delta;
}
