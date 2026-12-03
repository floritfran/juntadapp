import { PersonId } from '../game-types';

export const CHIN_CHON_LOSS_THRESHOLD = 100;
export const CHIN_CHON_WINNER_POINTS = -10;

export interface ChinChonRoundEntry {
  round: number;
  personId: PersonId;
  points: number;
}

export interface ChinChonTotal {
  personId: PersonId;
  total: number;
  eliminated: boolean;
}
