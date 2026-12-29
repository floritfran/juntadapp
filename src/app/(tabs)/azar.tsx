import { Ionicons } from '@expo/vector-icons';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Easing, runOnJS, useSharedValue, withTiming } from 'react-native-reanimated';

import { pickWinnerIndex, targetRotation } from '@/domain/random/wheel';
import { Button } from '@/ui/components/Button';
import { Screen } from '@/ui/components/Screen';
import { SectionTitle } from '@/ui/components/SectionTitle';
import { TextField } from '@/ui/components/TextField';
import { successHaptic, selectionHaptic } from '@/ui/haptics';
import { FingerPicker } from '@/ui/random/FingerPicker';
import { GroupMaker } from '@/ui/random/GroupMaker';
import { QuickLoadButton } from '@/ui/random/QuickLoadButton';
import { Wheel } from '@/ui/random/Wheel';
import { fontSize, radius, spacing, useColors, type Colors } from '@/ui/theme';

const SPIN_DURATION = 4200;

type AzarMode = 'ruleta' | 'dedos' | 'grupos';

const MODES: { id: AzarMode; label: string }[] = [
  { id: 'ruleta', label: 'Ruleta' },
  { id: 'dedos', label: 'Dedos' },
  { id: 'grupos', label: 'Grupos' },
];

export default function AzarScreen() {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { width } = useWindowDimensions();
  const wheelSize = Math.min(width - spacing.xl * 2, 320);
  const rotation = useSharedValue(0);
  const [options, setOptions] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [mode, setMode] = useState<AzarMode>('ruleta');

  const addOption = () => {
    const value = draft.trim();
    if (value.length === 0) {
      setError('Escribí una opción');
      return;
    }
    if (options.some((option) => option.toLocaleLowerCase() === value.toLocaleLowerCase())) {
      setError('Esa opción ya está');
      return;
    }
    setOptions([...options, value]);
    setDraft('');
    setError(null);
    selectionHaptic();
  };

  const removeOption = (index: number) => {
    setOptions(options.filter((_, position) => position !== index));
    setError(null);
    selectionHaptic();
  };

  const removeWinner = () => {
    if (result === null) {
      return;
    }
    setOptions(options.filter((option) => option !== result));
    selectionHaptic();
  };

  const clearAll = () => {
    setOptions([]);
    setDraft('');
    setError(null);
    setResult(null);
    selectionHaptic();
  };

  const onSpinFinished = useCallback((winner: string) => {
    setResult(winner);
    setSpinning(false);
    successHaptic();
  }, []);

  const spin = () => {
    if (spinning || options.length < 2) {
      return;
    }
    const winnerIndex = pickWinnerIndex(options.length);
    const winner = options[winnerIndex];
    const nextRotation = targetRotation(rotation.value, winnerIndex, options.length);
    setSpinning(true);
    setResult(null);
    selectionHaptic();
    rotation.value = withTiming(
      nextRotation,
      { duration: SPIN_DURATION, easing: Easing.bezier(0.12, 0.8, 0.15, 1) },
      (finished) => {
        if (finished) {
          runOnJS(onSpinFinished)(winner);
        }
      },
    );
  };

  return (
    <Screen bottomInset={false}>
      <View style={styles.modeSwitch}>
        {MODES.map(({ id, label }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: mode === id }}
            key={id}
            onPress={() => setMode(id)}
            style={[styles.modeButton, mode === id && styles.modeButtonActive]}
          >
            <Text style={[styles.modeLabel, mode === id && styles.modeLabelActive]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {mode === 'ruleta' ? (
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
        >
          <Wheel options={options} rotation={rotation} size={wheelSize} />
          <View style={styles.result}>
            <Text style={styles.resultLabel}>Resultado</Text>
            <Text style={[styles.resultValue, !result && styles.resultEmpty]}>
              {result ?? 'Girá la ruleta'}
            </Text>
          </View>
          {result !== null && options.includes(result) ? (
            <Button
              disabled={spinning}
              onPress={removeWinner}
              style={styles.removeWinner}
              title={`Sacar a ${result}`}
              variant="secondary"
            />
          ) : null}
          <Button
            disabled={options.length < 2}
            loading={spinning}
            onPress={spin}
            style={styles.spinButton}
            title={spinning ? 'Girando…' : 'Girar ruleta'}
          />
          <View style={styles.sectionHeader}>
            <SectionTitle style={styles.sectionTitle} title="Opciones" />
            <QuickLoadButton
              disabled={spinning}
              existing={options}
              onChange={(names) => {
                setOptions(names);
                setError(null);
              }}
            />
          </View>
          <TextField
            error={error}
            label="Nueva opción"
            onChangeText={(text) => {
              setDraft(text);
              setError(null);
            }}
            onSubmitEditing={addOption}
            placeholder="Escribí una persona o cualquier cosa"
            returnKeyType="done"
            value={draft}
          />
          <Button
            disabled={draft.trim().length === 0 || spinning}
            onPress={addOption}
            title="Agregar opción"
            variant="secondary"
          />
          <View style={styles.options}>
            {options.map((option, index) => (
              <Pressable
                accessibilityLabel={`Quitar ${option}`}
                accessibilityRole="button"
                disabled={spinning}
                key={`${index}-${option}`}
                onPress={() => removeOption(index)}
                style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
              >
                <Text style={styles.optionLabel} numberOfLines={1}>{option}</Text>
                <Ionicons color={colors.textMuted} name="close" size={16} />
              </Pressable>
            ))}
          </View>
          <View style={styles.counterRow}>
            <Text style={styles.counter}>
              {options.length} {options.length === 1 ? 'opción' : 'opciones'}
            </Text>
            {options.length > 0 ? (
              <Button
                disabled={spinning}
                onPress={clearAll}
                style={styles.clearButton}
                title="Limpiar todo"
                variant="secondary"
              />
            ) : null}
          </View>
        </ScrollView>
      ) : mode === 'dedos' ? (
        <FingerPicker />
      ) : (
        <GroupMaker />
      )}
    </Screen>
  );
}

const makeStyles = (colors: Colors) => StyleSheet.create({
  modeSwitch: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    flexDirection: 'row',
    margin: spacing.lg,
    marginBottom: spacing.xl,
    padding: spacing.xs,
  },
  modeButton: {
    alignItems: 'center',
    borderRadius: radius.sm,
    flex: 1,
    justifyContent: 'center',
    minHeight: 40,
  },
  modeButtonActive: {
    backgroundColor: colors.card,
  },
  modeLabel: {
    color: colors.textMuted,
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  modeLabelActive: {
    color: colors.primary,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl + 32,
  },
  removeWinner: {
    marginBottom: spacing.sm,
  },
  spinButton: {
    marginBottom: spacing.xl,
  },
  result: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  resultLabel: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  resultValue: {
    color: colors.primary,
    fontSize: fontSize.xl,
    fontWeight: '700',
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  resultEmpty: {
    color: colors.textMuted,
    fontStyle: 'italic',
  },
  sectionHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  sectionTitle: {
    marginBottom: 0,
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  option: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: spacing.sm,
    maxWidth: '100%',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  optionPressed: {
    opacity: 0.7,
  },
  optionLabel: {
    color: colors.primary,
    fontSize: fontSize.md,
    fontWeight: '600',
    maxWidth: 240,
  },
  counterRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  counter: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
  },
  clearButton: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
  },
});
