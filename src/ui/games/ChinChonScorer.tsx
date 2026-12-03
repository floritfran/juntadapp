import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { Match, MatchStatus, PersonId } from '@/domain/games/game-types';
import {
  chinChonActiveTotals,
  chinChonTotals,
  chinChonWinners,
  isChinChonMatchOver,
  nextChinChonRound,
  validateChinChonPoints,
} from '@/domain/games/chin-chon/chin-chon-scorer';
import {
  CHIN_CHON_LOSS_THRESHOLD,
  CHIN_CHON_WINNER_POINTS,
  ChinChonRoundEntry,
} from '@/domain/games/chin-chon/chin-chon-types';
import {
  listChinChonRounds,
  removeLastChinChonRound,
  saveChinChonRound,
} from '@/infrastructure/persistence/chin-chon-repository';
import { finishMatch, reopenMatch } from '@/infrastructure/persistence/matches-repository';
import { Button } from '@/ui/components/Button';
import { Card } from '@/ui/components/Card';
import { Chip } from '@/ui/components/Chip';
import { SectionTitle } from '@/ui/components/SectionTitle';
import { TextField } from '@/ui/components/TextField';
import { lightHaptic, selectionHaptic, successHaptic } from '@/ui/haptics';
import { fontSize, spacing, useColors, type Colors } from '@/ui/theme';

interface Props {
  match: Match;
  nameOf: (personId: string) => string;
  onStatusChange?: (status: MatchStatus) => void;
}

export function ChinChonScorer({ match, nameOf, onStatusChange }: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const db = useSQLiteContext();
  const playerIds = useMemo(() => match.players.map((player) => player.personId), [match.players]);
  const [entries, setEntries] = useState<ChinChonRoundEntry[] | null>(null);
  const [status, setStatus] = useState(match.status);
  const [drafts, setDrafts] = useState<Record<PersonId, string>>({});
  const [savingRound, setSavingRound] = useState(false);

  const changeStatus = useCallback(
    (next: MatchStatus) => {
      setStatus(next);
      onStatusChange?.(next);
    },
    [onStatusChange]
  );

  const load = useCallback(async () => {
    const result = await listChinChonRounds(db, match.id);
    setEntries(result);
    return result;
  }, [db, match.id]);

  useFocusEffect(
    useCallback(() => {
      load().catch(() => setEntries([]));
    }, [load])
  );

  const totals = useMemo(
    () => (entries === null ? [] : chinChonTotals(playerIds, entries)),
    [entries, playerIds]
  );
  const activeTotals = useMemo(() => chinChonActiveTotals(totals), [totals]);
  const matchOver = entries !== null && isChinChonMatchOver(totals);

  useEffect(() => {
    if (matchOver && status === 'active') {
      finishMatch(db, match.id)
        .then(() => {
          changeStatus('finished');
          successHaptic();
        })
        .catch(() => undefined);
    }
  }, [matchOver, status, db, match.id, changeStatus]);

  if (entries === null) return null;

  const currentRound = nextChinChonRound(entries);
  const canPlay = status === 'active' && !matchOver && activeTotals.length > 0;
  const winners = status === 'finished' ? chinChonWinners(totals) : [];
  const completedRounds = [...new Set(entries.map((entry) => entry.round))].sort((a, b) => a - b);
  const lastRound = completedRounds.length > 0 ? Math.max(...completedRounds) : 0;
  const historyRounds = canPlay ? completedRounds.filter((round) => round < currentRound) : completedRounds;

  const submitRound = async () => {
    if (savingRound) return;
    const roundEntries: ChinChonRoundEntry[] = [];
    for (const row of activeTotals) {
      const raw = (drafts[row.personId] ?? '').trim();
      if (raw === '') {
        Alert.alert('Faltan puntos', `Ingresá los puntos de ${nameOf(row.personId)}.`);
        return;
      }
      const points = Number(raw);
      try {
        validateChinChonPoints(points);
      } catch {
        Alert.alert(
          'Puntos inválidos',
          `${nameOf(row.personId)}: usá -10 o un número entero mayor o igual a 0.`
        );
        return;
      }
      roundEntries.push({ round: currentRound, personId: row.personId, points });
    }
    if (roundEntries.length === 0) return;

    const previousEliminated = new Set(
      totals.filter((row) => row.eliminated).map((row) => row.personId)
    );
    setSavingRound(true);
    try {
      await saveChinChonRound(db, match.id, roundEntries);
      const updatedEntries = await load();
      setDrafts({});
      const updatedTotals = chinChonTotals(playerIds, updatedEntries);
      const newlyEliminated = updatedTotals.filter(
        (row) => row.eliminated && !previousEliminated.has(row.personId)
      );
      if (newlyEliminated.length === 0) {
        lightHaptic();
        return;
      }
      const names = newlyEliminated.map((row) => nameOf(row.personId)).join(' y ');
      if (chinChonActiveTotals(updatedTotals).length <= 1) {
        return;
      }
      Alert.alert(
        'Jugador eliminado',
        `${names} superó los ${CHIN_CHON_LOSS_THRESHOLD} puntos. ¿Terminás la partida o siguen jugando los demás?`,
        [
          { text: 'Seguir jugando', style: 'cancel' },
          {
            text: 'Terminar partida',
            onPress: async () => {
              await finishMatch(db, match.id);
              changeStatus('finished');
              successHaptic();
            },
          },
        ]
      );
    } catch {
      Alert.alert('Error', 'No se pudo guardar la ronda.');
    } finally {
      setSavingRound(false);
    }
  };

  const undoLastRound = () => {
    if (lastRound === 0) return;
    Alert.alert('Deshacer ronda', `¿Eliminar la ronda ${lastRound} y su carga?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          await removeLastChinChonRound(db, match.id);
          setEntries(await listChinChonRounds(db, match.id));
          setDrafts({});
          if (status === 'finished') {
            await reopenMatch(db, match.id);
            changeStatus('active');
          }
          selectionHaptic();
        },
      },
    ]);
  };

  const toggleStatus = () => {
    if (status === 'finished') {
      reopenMatch(db, match.id)
        .then(() => {
          changeStatus('active');
          selectionHaptic();
        })
        .catch(() => undefined);
    } else {
      Alert.alert('Finalizar partida', '¿Cerrar la partida ahora?', [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Finalizar',
          onPress: async () => {
            await finishMatch(db, match.id);
            changeStatus('finished');
            successHaptic();
          },
        },
      ]);
    }
  };

  return (
    <View>
      {status === 'finished' ? (
        <View style={styles.winnerBanner}>
          <Text style={styles.winnerText}>
            {winners.length > 1 ? 'Empataron' : 'Ganó'} {winners.map(nameOf).join(' y ')}
          </Text>
        </View>
      ) : null}

      <Card style={styles.standingsCard}>
        {totals.map((row, index) => (
          <View key={row.personId} style={styles.standingRow}>
            <Text style={styles.standingPosition}>{index + 1}.</Text>
            <Text
              numberOfLines={1}
              style={[
                styles.standingName,
                styles.flex,
                row.eliminated && styles.eliminatedName,
              ]}
            >
              {nameOf(row.personId)}
            </Text>
            {row.eliminated ? <Text style={styles.outBadge}>Fuera</Text> : null}
            <Text style={[styles.standingTotal, row.eliminated && styles.eliminatedName]}>
              {row.total}
            </Text>
          </View>
        ))}
      </Card>
      <Text style={styles.hint}>Pierde quien supera los {CHIN_CHON_LOSS_THRESHOLD} puntos.</Text>

      <View style={styles.statusRow}>
        <Button
          onPress={toggleStatus}
          style={styles.flex}
          title={status === 'finished' ? 'Reabrir partida' : 'Finalizar partida'}
          variant="secondary"
        />
      </View>

      {canPlay ? (
        <>
          <SectionTitle style={styles.section} title={`Ronda ${currentRound}`} />
          {activeTotals.map((row) => (
            <Card key={row.personId} style={styles.playerCard}>
              <View style={styles.playerHeader}>
                <Text numberOfLines={1} style={[styles.playerName, styles.flex]}>
                  {nameOf(row.personId)}
                </Text>
                <Text style={styles.playerTotal}>{row.total}</Text>
              </View>
              <View style={styles.addRow}>
                <View style={styles.addInput}>
                  <TextField
                    keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'numeric'}
                    label="Puntos de la ronda"
                    onChangeText={(text) =>
                      setDrafts((current) => ({ ...current, [row.personId]: text }))
                    }
                    placeholder="Ej: 25"
                    value={drafts[row.personId] ?? ''}
                  />
                </View>
                <Chip
                  label={`Ganó (${CHIN_CHON_WINNER_POINTS})`}
                  onPress={() =>
                    setDrafts((current) => ({
                      ...current,
                      [row.personId]: String(CHIN_CHON_WINNER_POINTS),
                    }))
                  }
                  style={styles.winnerChip}
                />
              </View>
            </Card>
          ))}
          <Button
            loading={savingRound}
            onPress={submitRound}
            title={`Confirmar ronda ${currentRound}`}
          />
        </>
      ) : null}

      <SectionTitle style={styles.section} title="Rondas anteriores" />
      {historyRounds.length === 0 ? (
        <Text style={styles.emptyText}>Todavía no se completó ninguna ronda.</Text>
      ) : (
        [...historyRounds].reverse().map((round) => {
          const inRound = entries.filter((entry) => entry.round === round);
          return (
            <Card key={round} style={styles.historyCard}>
              <View style={styles.historyHeader}>
                <Text style={styles.historyTitle}>Ronda {round}</Text>
                {round === lastRound ? (
                  <Pressable hitSlop={8} onPress={undoLastRound}>
                    <Text style={styles.undoText}>Deshacer</Text>
                  </Pressable>
                ) : null}
              </View>
              {inRound.map((entry) => (
                <View key={entry.personId} style={styles.historyRow}>
                  <Text numberOfLines={1} style={[styles.historyName, styles.flex]}>
                    {nameOf(entry.personId)}
                  </Text>
                  <Text
                    style={[
                      styles.historyPoints,
                      { color: entry.points < 0 ? colors.success : colors.danger },
                    ]}
                  >
                    {entry.points > 0 ? `+${entry.points}` : entry.points}
                  </Text>
                </View>
              ))}
            </Card>
          );
        })
      )}
    </View>
  );
}

const makeStyles = (colors: Colors) => StyleSheet.create({
  winnerBanner: {
    backgroundColor: colors.success,
    borderRadius: 12,
    padding: spacing.md,
  },
  winnerText: {
    color: colors.onPrimary,
    fontSize: fontSize.lg,
    fontWeight: '700',
    textAlign: 'center',
  },
  standingsCard: {
    marginTop: spacing.md,
    padding: spacing.md,
  },
  standingRow: {
    alignItems: 'center',
    flexDirection: 'row',
    minHeight: 36,
  },
  standingPosition: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    fontWeight: '600',
    width: 24,
  },
  standingName: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  standingTotal: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: '800',
    marginLeft: spacing.sm,
    minWidth: 44,
    textAlign: 'right',
  },
  eliminatedName: {
    color: colors.textMuted,
    textDecorationLine: 'line-through',
  },
  outBadge: {
    backgroundColor: colors.dangerSoft,
    borderRadius: 999,
    color: colors.danger,
    fontSize: fontSize.sm,
    fontWeight: '700',
    overflow: 'hidden',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  hint: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    marginTop: spacing.sm,
  },
  statusRow: {
    flexDirection: 'row',
    marginTop: spacing.md,
  },
  section: {
    marginTop: spacing.xl,
  },
  playerCard: {
    marginBottom: spacing.md,
    padding: spacing.md,
  },
  playerHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    marginBottom: spacing.sm,
  },
  playerName: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: '700',
  },
  playerTotal: {
    color: colors.primary,
    fontSize: fontSize.lg,
    fontWeight: '800',
  },
  addRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.md,
  },
  addInput: {
    flex: 1,
  },
  winnerChip: {
    marginTop: spacing.xl + 2,
  },
  historyCard: {
    marginBottom: spacing.sm,
    padding: spacing.md,
  },
  historyHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  historyTitle: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: '700',
  },
  undoText: {
    color: colors.danger,
    fontSize: fontSize.sm,
    fontWeight: '600',
  },
  historyRow: {
    alignItems: 'center',
    flexDirection: 'row',
    minHeight: 30,
  },
  historyName: {
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: '600',
  },
  historyPoints: {
    fontSize: fontSize.sm,
    fontWeight: '800',
    marginLeft: spacing.sm,
    minWidth: 44,
    textAlign: 'right',
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: fontSize.md,
  },
  flex: {
    flex: 1,
  },
});
