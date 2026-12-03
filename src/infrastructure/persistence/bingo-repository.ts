import type { SQLiteDatabase } from 'expo-sqlite';

import { MatchId } from '../../domain/games/game-types';
import { bingoCellCount } from '../../domain/games/bingo/bingo-scorer';
import { BingoCardState } from '../../domain/games/bingo/bingo-types';

interface BingoCardRow {
  rows: number;
  cols: number;
  saved: number;
}

interface BingoCellRow {
  position: number;
  value: string;
  checked: number;
}

export async function createBingoCard(
  db: SQLiteDatabase,
  input: { matchId: MatchId; rows: number; cols: number }
): Promise<void> {
  const total = bingoCellCount(input.rows, input.cols);
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'INSERT INTO bingo_cards (match_id, rows, cols, saved, created_at) VALUES (?, ?, ?, 0, ?)',
      input.matchId,
      input.rows,
      input.cols,
      Date.now()
    );
    for (let position = 0; position < total; position += 1) {
      await db.runAsync(
        "INSERT INTO bingo_cells (match_id, position, value, checked) VALUES (?, ?, '', 0)",
        input.matchId,
        position
      );
    }
  });
}

export async function getBingoCard(
  db: SQLiteDatabase,
  matchId: MatchId
): Promise<BingoCardState | null> {
  const card = await db.getFirstAsync<BingoCardRow>(
    'SELECT rows, cols, saved FROM bingo_cards WHERE match_id = ?',
    matchId
  );
  if (!card) return null;
  const total = card.rows * card.cols;
  const rows = await db.getAllAsync<BingoCellRow>(
    'SELECT position, value, checked FROM bingo_cells WHERE match_id = ? ORDER BY position ASC',
    matchId
  );
  const byPosition = new Map(rows.map((row) => [row.position, row] as const));
  const cells: string[] = [];
  const checked: boolean[] = [];
  for (let position = 0; position < total; position += 1) {
    const row = byPosition.get(position);
    cells.push(row?.value ?? '');
    checked.push(row?.checked === 1);
  }
  return {
    rows: card.rows,
    cols: card.cols,
    saved: card.saved === 1,
    cells,
    checked,
  };
}

export async function saveBingoCard(
  db: SQLiteDatabase,
  matchId: MatchId,
  card: { cells: readonly string[]; checked: readonly boolean[] }
): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (let position = 0; position < card.cells.length; position += 1) {
      await db.runAsync(
        `INSERT INTO bingo_cells (match_id, position, value, checked)
         VALUES (?, ?, ?, ?)
         ON CONFLICT (match_id, position)
         DO UPDATE SET value = excluded.value, checked = excluded.checked`,
        matchId,
        position,
        card.cells[position],
        card.checked[position] ? 1 : 0
      );
    }
    await db.runAsync('UPDATE bingo_cards SET saved = 1 WHERE match_id = ?', matchId);
  });
}

export async function setBingoCellChecked(
  db: SQLiteDatabase,
  matchId: MatchId,
  position: number,
  checked: boolean
): Promise<void> {
  await db.runAsync(
    'UPDATE bingo_cells SET checked = ? WHERE match_id = ? AND position = ?',
    checked ? 1 : 0,
    matchId,
    position
  );
}
