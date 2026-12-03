import type { SQLiteDatabase } from 'expo-sqlite';

import { MatchId } from '../../domain/games/game-types';
import { ChinChonRoundEntry } from '../../domain/games/chin-chon/chin-chon-types';
import { newId } from '../id';

interface ChinChonRoundRow {
  round_number: number;
  person_id: string;
  points: number;
}

function rowToChinChonRound(row: ChinChonRoundRow): ChinChonRoundEntry {
  return {
    round: row.round_number,
    personId: row.person_id,
    points: row.points,
  };
}

export async function listChinChonRounds(
  db: SQLiteDatabase,
  matchId: MatchId
): Promise<ChinChonRoundEntry[]> {
  const rows = await db.getAllAsync<ChinChonRoundRow>(
    `SELECT round_number, person_id, points
       FROM chin_chon_rounds
      WHERE match_id = ?
      ORDER BY round_number ASC, rowid ASC`,
    matchId
  );
  return rows.map(rowToChinChonRound);
}

export async function saveChinChonRound(
  db: SQLiteDatabase,
  matchId: MatchId,
  entries: readonly ChinChonRoundEntry[]
): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const entry of entries) {
      await db.runAsync(
        `INSERT INTO chin_chon_rounds (id, match_id, round_number, person_id, points, created_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (match_id, round_number, person_id)
         DO UPDATE SET points = excluded.points`,
        newId(),
        matchId,
        entry.round,
        entry.personId,
        entry.points,
        Date.now()
      );
    }
  });
}

export async function removeLastChinChonRound(
  db: SQLiteDatabase,
  matchId: MatchId
): Promise<void> {
  await db.runAsync(
    `DELETE FROM chin_chon_rounds
      WHERE match_id = ?
        AND round_number = (SELECT MAX(round_number) FROM chin_chon_rounds WHERE match_id = ?)`,
    matchId,
    matchId
  );
}
