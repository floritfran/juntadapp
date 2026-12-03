import { PersonId } from '../game-types';
import {
  CHIN_CHON_LOSS_THRESHOLD,
  CHIN_CHON_WINNER_POINTS,
  ChinChonRoundEntry,
  ChinChonTotal,
} from './chin-chon-types';

export function validateChinChonPoints(points: number): void {
  if (!Number.isInteger(points)) {
    throw new Error('points must be an integer');
  }
  if (points !== CHIN_CHON_WINNER_POINTS && points < 0) {
    throw new Error('points must be -10 or a non-negative integer');
  }
}

export function chinChonTotals(
  playerIds: readonly PersonId[],
  entries: readonly ChinChonRoundEntry[]
): ChinChonTotal[] {
  const totals = new Map<PersonId, number>();
  const positions = new Map<PersonId, number>();
  playerIds.forEach((personId, index) => {
    totals.set(personId, 0);
    positions.set(personId, index);
  });
  entries.forEach((entry) => {
    if (!totals.has(entry.personId)) return;
    totals.set(entry.personId, (totals.get(entry.personId) ?? 0) + entry.points);
  });
  return [...totals.entries()]
    .map(([personId, total]) => ({
      personId,
      total,
      eliminated: total > CHIN_CHON_LOSS_THRESHOLD,
    }))
    .sort((a, b) => a.total - b.total || (positions.get(a.personId) ?? 0) - (positions.get(b.personId) ?? 0));
}

export function chinChonActiveTotals(totals: readonly ChinChonTotal[]): ChinChonTotal[] {
  return totals.filter((row) => !row.eliminated);
}

export function isChinChonMatchOver(totals: readonly ChinChonTotal[]): boolean {
  if (totals.length === 0) return false;
  return chinChonActiveTotals(totals).length <= 1;
}

export function chinChonWinners(totals: readonly ChinChonTotal[]): PersonId[] {
  if (totals.length === 0) return [];
  const active = chinChonActiveTotals(totals);
  const candidates = active.length > 0 ? active : totals;
  const best = Math.min(...candidates.map((row) => row.total));
  return candidates.filter((row) => row.total === best).map((row) => row.personId);
}

export function nextChinChonRound(entries: readonly ChinChonRoundEntry[]): number {
  return entries.reduce((max, entry) => Math.max(max, entry.round), 0) + 1;
}
