import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { Match, MatchStatus } from '@/domain/games/game-types';
import {
  bingoProgress,
  toggleBingoCell,
  validateBingoCards,
} from '@/domain/games/bingo/bingo-scorer';
import { BingoCardState } from '@/domain/games/bingo/bingo-types';
import {
  getBingoCard,
  saveBingoCard,
  setBingoCellChecked,
} from '@/infrastructure/persistence/bingo-repository';
import { finishMatch, reopenMatch } from '@/infrastructure/persistence/matches-repository';
import { Button } from '@/ui/components/Button';
import { Card } from '@/ui/components/Card';
import { SectionTitle } from '@/ui/components/SectionTitle';
import { lightHaptic, selectionHaptic, successHaptic } from '@/ui/haptics';
import { fontSize, radius, spacing, useColors, type Colors } from '@/ui/theme';

interface Props {
  match: Match;
  nameOf: (personId: string) => string;
  onStatusChange?: (status: MatchStatus) => void;
}

const CELL_SIZE = 68;

export function BingoScorer({ match, nameOf, onStatusChange }: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const db = useSQLiteContext();
  const [card, setCard] = useState<BingoCardState | null>(null);
  const [cells, setCells] = useState<string[]>([]);
  const [checked, setChecked] = useState<boolean[]>([]);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState(match.status);

  const changeStatus = useCallback(
    (next: MatchStatus) => {
      setStatus(next);
      onStatusChange?.(next);
    },
    [onStatusChange]
  );

  const applyCard = useCallback((next: BingoCardState) => {
    setCard(next);
    setCells([...next.cells]);
    setChecked([...next.checked]);
    setEditing(!next.saved);
  }, []);

  const load = useCallback(async () => {
    const result = await getBingoCard(db, match.id);
    if (result) applyCard(result);
    return result;
  }, [applyCard, db, match.id]);

  useFocusEffect(
    useCallback(() => {
      load()
        .catch(() => setCard(null))
        .finally(() => setLoaded(true));
    }, [load])
  );

  if (!loaded) return null;

  if (card === null) {
    return <Text style={styles.emptyText}>No se encontró el cartón del bingo.</Text>;
  }

  const total = card.rows * card.cols;
  const progress = bingoProgress({
    rows: card.rows,
    cols: card.cols,
    cells,
    checked,
  });
  const checkedCount = checked.filter(Boolean).length;
  const ownerId = match.players[0]?.personId;
  const canInteract = status === 'active';

  const save = async () => {
    if (saving) return;
    const trimmed = cells.map((cell) => cell.trim());
    try {
      validateBingoCards({ rows: card.rows, cols: card.cols, cells: trimmed, checked });
    } catch {
      Alert.alert('Cartón incompleto', 'Completá todos los casilleros antes de guardar.');
      return;
    }
    setSaving(true);
    try {
      await saveBingoCard(db, match.id, { cells: trimmed, checked });
      const next = { ...card, saved: true, cells: trimmed, checked };
      setCard(next);
      setCells(trimmed);
      setEditing(false);
      successHaptic();
    } catch {
      Alert.alert('Error', 'No se pudo guardar el cartón.');
    } finally {
      setSaving(false);
    }
  };

  const startEditing = () => {
    setCells([...card.cells]);
    setChecked([...card.checked]);
    setEditing(true);
    selectionHaptic();
  };

  const cancelEditing = () => {
    setCells([...card.cells]);
    setChecked([...card.checked]);
    setEditing(false);
    selectionHaptic();
  };

  const handleToggle = async (position: number) => {
    if (editing || !card.saved || !canInteract) return;
    const before = bingoProgress({ rows: card.rows, cols: card.cols, cells, checked });
    const nextChecked = toggleBingoCell(checked, position);
    const after = bingoProgress({
      rows: card.rows,
      cols: card.cols,
      cells,
      checked: nextChecked,
    });
    const previousChecked = checked;
    setChecked(nextChecked);
    setCard((current) => (current ? { ...current, checked: nextChecked } : current));
    try {
      await setBingoCellChecked(db, match.id, position, nextChecked[position]);
    } catch {
      setChecked(previousChecked);
      setCard((current) => (current ? { ...current, checked: previousChecked } : current));
      Alert.alert('Error', 'No se pudo actualizar el casillero.');
      return;
    }
    if (after.bingo && !before.bingo) {
      successHaptic();
      Alert.alert('¡Bingo!', 'Se completó todo el cartón.');
    } else if (after.lines > 0 && before.lines === 0) {
      lightHaptic();
      Alert.alert('¡Línea!', 'Se completó una fila del cartón.');
    } else {
      selectionHaptic();
    }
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
      {progress.bingo ? (
        <View style={styles.bingoBanner}>
          <Text style={styles.bannerText}>¡Bingo!</Text>
        </View>
      ) : progress.lines > 0 ? (
        <View style={styles.lineBanner}>
          <Text style={styles.lineText}>Línea completada</Text>
        </View>
      ) : null}

      <Card style={styles.summaryCard}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryTitle}>
            Cartón {card.rows}×{card.cols}
          </Text>
          <Text style={styles.summaryValue}>
            {checkedCount}/{total}
          </Text>
        </View>
        <Text style={styles.summaryMeta}>
          {total} casilleros · {progress.lines} fila(s) completa(s)
        </Text>
        {ownerId ? (
          <Text style={styles.summaryMeta}>Dueño del cartón: {nameOf(ownerId)}</Text>
        ) : null}
        {card.saved ? null : (
          <Text style={styles.unsavedText}>Completá el cartón y guardalo para empezar a tildar.</Text>
        )}
      </Card>

      {editing ? (
        <>
          <SectionTitle style={styles.section} title="Completá el cartón" />
          <BingoGrid
            cells={cells}
            checked={checked}
            cols={card.cols}
            editing
            onChangeCell={(position, value) =>
              setCells((current) => current.map((cell, index) => (index === position ? value : cell)))
            }
            onToggle={() => undefined}
            rows={card.rows}
            styles={styles}
          />
          <Button
            loading={saving}
            onPress={save}
            style={styles.saveButton}
            title={card.saved ? 'Guardar cambios' : 'Guardar cartón'}
          />
          {card.saved ? (
            <Button
              onPress={cancelEditing}
              style={styles.cancelButton}
              title="Cancelar edición"
              variant="secondary"
            />
          ) : null}
        </>
      ) : (
        <>
          <SectionTitle style={styles.section} title="Tocá los casilleros que salieron" />
          <BingoGrid
            cells={cells}
            checked={checked}
            cols={card.cols}
            editing={false}
            onChangeCell={() => undefined}
            onToggle={handleToggle}
            rows={card.rows}
            styles={styles}
          />
          <View style={styles.actionsRow}>
            <Button
              disabled={!canInteract}
              onPress={startEditing}
              style={styles.flex}
              title="Editar cartón"
              variant="secondary"
            />
            <Button
              onPress={toggleStatus}
              style={styles.flex}
              title={status === 'finished' ? 'Reabrir partida' : 'Finalizar partida'}
              variant="secondary"
            />
          </View>
        </>
      )}
    </View>
  );
}

interface BingoGridProps {
  rows: number;
  cols: number;
  cells: readonly string[];
  checked: readonly boolean[];
  editing: boolean;
  onChangeCell: (position: number, value: string) => void;
  onToggle: (position: number) => void;
  styles: ReturnType<typeof makeStyles>;
}

function BingoGrid({
  rows,
  cols,
  cells,
  checked,
  editing,
  onChangeCell,
  onToggle,
  styles,
}: BingoGridProps) {
  return (
    <ScrollView
      contentContainerStyle={styles.gridContent}
      horizontal
      keyboardShouldPersistTaps="handled"
      nestedScrollEnabled
      showsHorizontalScrollIndicator
      style={styles.gridScroll}
    >
      <View style={styles.grid}>
        {Array.from({ length: rows }, (_, row) => (
          <View key={row} style={styles.gridRow}>
            {Array.from({ length: cols }, (_, col) => {
              const position = row * cols + col;
              if (editing) {
                return (
                  <TextInput
                    autoCapitalize="characters"
                    key={position}
                    onChangeText={(value) => onChangeCell(position, value)}
                    returnKeyType="done"
                    style={[styles.cell, styles.cellInput]}
                    value={cells[position] ?? ''}
                  />
                );
              }
              const isChecked = checked[position] === true;
              return (
                <Pressable
                  accessibilityRole="button"
                  key={position}
                  onPress={() => onToggle(position)}
                  style={({ pressed }) => [
                    styles.cell,
                    styles.cellView,
                    isChecked ? styles.cellChecked : styles.cellUnchecked,
                    pressed && styles.cellPressed,
                  ]}
                >
                  <Text
                    adjustsFontSizeToFit
                    minimumFontScale={0.6}
                    numberOfLines={2}
                    style={[styles.cellText, isChecked && styles.cellTextChecked]}
                  >
                    {cells[position]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const makeStyles = (colors: Colors) => StyleSheet.create({
  emptyText: {
    color: colors.textMuted,
    fontSize: fontSize.md,
  },
  bingoBanner: {
    backgroundColor: colors.success,
    borderRadius: 12,
    padding: spacing.md,
  },
  lineBanner: {
    backgroundColor: colors.primarySoft,
    borderRadius: 12,
    padding: spacing.md,
  },
  bannerText: {
    color: colors.onPrimary,
    fontSize: fontSize.xl,
    fontWeight: '800',
    textAlign: 'center',
  },
  lineText: {
    color: colors.primary,
    fontSize: fontSize.lg,
    fontWeight: '700',
    textAlign: 'center',
  },
  summaryCard: {
    marginTop: spacing.md,
    padding: spacing.md,
  },
  summaryRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryTitle: {
    color: colors.text,
    fontSize: fontSize.lg,
    fontWeight: '700',
  },
  summaryValue: {
    color: colors.primary,
    fontSize: fontSize.lg,
    fontWeight: '800',
  },
  summaryMeta: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    marginTop: spacing.xs,
  },
  unsavedText: {
    color: colors.warning,
    fontSize: fontSize.sm,
    fontWeight: '600',
    marginTop: spacing.sm,
  },
  section: {
    marginTop: spacing.xl,
  },
  gridScroll: {
    marginHorizontal: -spacing.lg,
  },
  gridContent: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
  },
  grid: {
    gap: spacing.xs,
  },
  gridRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  cell: {
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    height: CELL_SIZE,
    justifyContent: 'center',
    padding: spacing.xs,
    width: CELL_SIZE,
  },
  cellInput: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    color: colors.text,
    fontSize: fontSize.md,
    textAlign: 'center',
  },
  cellView: {
    borderColor: colors.border,
  },
  cellUnchecked: {
    backgroundColor: colors.card,
  },
  cellChecked: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  cellPressed: {
    opacity: 0.75,
  },
  cellText: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: '600',
    textAlign: 'center',
  },
  cellTextChecked: {
    color: colors.onPrimary,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  saveButton: {
    marginTop: spacing.md,
  },
  cancelButton: {
    marginTop: spacing.sm,
  },
  flex: {
    flex: 1,
  },
});
