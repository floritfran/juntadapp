import { Ionicons } from '@expo/vector-icons';
import { useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
} from 'react-native';

import {
  MIN_GROUP_COUNT,
  canGenerateGroups,
  generateRandomGroups,
} from '@/domain/random/groups';

import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { SectionTitle } from '../components/SectionTitle';
import { TextField } from '../components/TextField';
import { selectionHaptic, successHaptic } from '../haptics';
import { fontSize, radius, spacing, useColors, type Colors } from '../theme';
import { QuickLoadButton } from './QuickLoadButton';

export function GroupMaker() {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [names, setNames] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [countText, setCountText] = useState(String(MIN_GROUP_COUNT));
  const [groups, setGroups] = useState<string[][] | null>(null);

  const parsedCount = countText.length === 0 ? 0 : Number(countText);
  const groupCount = Number.isInteger(parsedCount) ? parsedCount : 0;
  const canGenerate = canGenerateGroups(names.length, groupCount);
  const countDisabled = names.length < MIN_GROUP_COUNT;

  let countError: string | null = null;
  if (countDisabled) {
    countError = null;
  } else if (countText.length === 0) {
    countError = 'Ingresá la cantidad de grupos';
  } else if (groupCount < MIN_GROUP_COUNT) {
    countError = `Se necesitan al menos ${MIN_GROUP_COUNT} grupos`;
  } else if (groupCount > names.length) {
    countError = 'No puede haber más grupos que nombres';
  }

  const invalidateResults = () => {
    setGroups(null);
  };

  const addName = () => {
    const value = draft.trim();
    if (value.length === 0) {
      setNameError('Escribí un nombre');
      return;
    }
    if (names.some((name) => name.toLocaleLowerCase() === value.toLocaleLowerCase())) {
      setNameError('Ese nombre ya está');
      return;
    }
    setNames([...names, value]);
    setDraft('');
    setNameError(null);
    invalidateResults();
    selectionHaptic();
  };

  const removeName = (index: number) => {
    setNames(names.filter((_, position) => position !== index));
    setNameError(null);
    invalidateResults();
    selectionHaptic();
  };

  const changeCountText = (text: string) => {
    if (countDisabled) {
      return;
    }
    setCountText(text.replace(/\D/g, ''));
    invalidateResults();
  };

  const stepCount = (delta: number) => {
    if (countDisabled) {
      return;
    }
    const current = groupCount >= MIN_GROUP_COUNT ? groupCount : MIN_GROUP_COUNT;
    const max = Math.max(names.length, MIN_GROUP_COUNT);
    const next = Math.min(Math.max(current + delta, MIN_GROUP_COUNT), max);
    setCountText(String(next));
    invalidateResults();
    selectionHaptic();
  };

  const clearAll = () => {
    setNames([]);
    setDraft('');
    setNameError(null);
    invalidateResults();
    selectionHaptic();
  };

  const makeGroups = () => {
    if (!canGenerate) {
      return;
    }
    selectionHaptic();
    setGroups(generateRandomGroups(names, groupCount));
    successHaptic();
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      ref={scrollRef}
    >
      {groups !== null ? (
        <View style={styles.results}>
          <View style={styles.resultsHeader}>
            <SectionTitle title="Grupos generados" />
            <Button
              onPress={makeGroups}
              style={styles.regenerate}
              title="Volver a generar"
              variant="secondary"
            />
          </View>
          {groups.map((group, index) => (
            <Card key={index} style={styles.groupCard}>
              <View style={styles.groupHeader}>
                <Text style={styles.groupTitle}>Grupo {index + 1}</Text>
                <Text style={styles.groupSize}>
                  {group.length} {group.length === 1 ? 'persona' : 'personas'}
                </Text>
              </View>
              {group.map((name) => (
                <View key={name} style={styles.memberRow}>
                  <Ionicons color={colors.primary} name="person-outline" size={16} />
                  <Text style={styles.memberName}>{name}</Text>
                </View>
              ))}
            </Card>
          ))}
        </View>
      ) : null}
      <View style={styles.sectionHeader}>
        <SectionTitle style={styles.sectionTitle} title="Nombres" />
        <QuickLoadButton
          existing={names}
          onChange={(loaded) => {
            setNames(loaded);
            setNameError(null);
            invalidateResults();
          }}
        />
      </View>
      <TextField
        error={nameError}
        label="Nuevo nombre"
        onChangeText={(text) => {
          setDraft(text);
          setNameError(null);
        }}
        onSubmitEditing={addName}
        placeholder="Escribí un nombre"
        returnKeyType="done"
        value={draft}
      />
      <Button
        disabled={draft.trim().length === 0}
        onPress={addName}
        title="Agregar nombre"
        variant="secondary"
      />
      <View style={styles.names}>
        {names.map((name, index) => (
          <Pressable
            accessibilityLabel={`Quitar ${name}`}
            accessibilityRole="button"
            key={`${index}-${name}`}
            onPress={() => removeName(index)}
            style={({ pressed }) => [styles.nameChip, pressed && styles.nameChipPressed]}
          >
            <Text style={styles.nameLabel} numberOfLines={1}>{name}</Text>
            <Ionicons color={colors.primary} name="close" size={16} />
          </Pressable>
        ))}
      </View>
      <View style={styles.counterRow}>
        <Text style={styles.counter}>
          {names.length} {names.length === 1 ? 'nombre' : 'nombres'}
        </Text>
        {names.length > 0 ? (
          <Button
            onPress={clearAll}
            style={styles.clearButton}
            title="Limpiar todo"
            variant="secondary"
          />
        ) : null}
      </View>
      <SectionTitle
        style={countDisabled && styles.disabled}
        title="Cantidad de grupos"
      />
      <View style={styles.countRow}>
        <Pressable
          accessibilityLabel="Menos grupos"
          accessibilityRole="button"
          accessibilityState={{ disabled: countDisabled }}
          disabled={countDisabled}
          onPress={() => stepCount(-1)}
          style={({ pressed }) => [
            styles.stepButton,
            countDisabled && styles.disabled,
            pressed && !countDisabled && styles.stepButtonPressed,
          ]}
        >
          <Ionicons color={colors.primary} name="remove" size={22} />
        </Pressable>
        <TextInput
          accessibilityLabel="Cantidad de grupos"
          editable={!countDisabled}
          keyboardType="number-pad"
          maxLength={3}
          onChangeText={changeCountText}
          style={[
            styles.countInput,
            countDisabled && styles.disabled,
            countError && styles.countInputError,
          ]}
          textAlign="center"
          value={countText}
        />
        <Pressable
          accessibilityLabel="Más grupos"
          accessibilityRole="button"
          accessibilityState={{ disabled: countDisabled }}
          disabled={countDisabled}
          onPress={() => stepCount(1)}
          style={({ pressed }) => [
            styles.stepButton,
            countDisabled && styles.disabled,
            pressed && !countDisabled && styles.stepButtonPressed,
          ]}
        >
          <Ionicons color={colors.primary} name="add" size={22} />
        </Pressable>
      </View>
      {countError ? <Text style={styles.countError}>{countError}</Text> : null}
      <Button
        disabled={!canGenerate}
        onPress={makeGroups}
        style={styles.generate}
        title="Formar grupos"
      />
    </ScrollView>
  );
}

const makeStyles = (colors: Colors) => StyleSheet.create({
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl + 32,
  },
  disabled: {
    opacity: 0.5,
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
  results: {
    marginBottom: spacing.lg,
  },
  resultsHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  regenerate: {
    marginBottom: spacing.md,
    minHeight: 40,
    paddingHorizontal: spacing.md,
  },
  groupCard: {
    marginBottom: spacing.md,
  },
  groupHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  groupTitle: {
    color: colors.primary,
    fontSize: fontSize.lg,
    fontWeight: '700',
  },
  groupSize: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    fontWeight: '600',
  },
  memberRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  memberName: {
    color: colors.text,
    fontSize: fontSize.md,
  },
  names: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  nameChip: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: spacing.sm,
    maxWidth: '100%',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  nameChipPressed: {
    opacity: 0.7,
  },
  nameLabel: {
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
  countRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  stepButton: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    height: 52,
    justifyContent: 'center',
    width: 52,
  },
  stepButtonPressed: {
    opacity: 0.7,
  },
  countInput: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    color: colors.text,
    fontSize: fontSize.xl,
    fontWeight: '700',
    height: 52,
    width: 96,
  },
  countInputError: {
    borderColor: colors.danger,
  },
  countError: {
    color: colors.danger,
    fontSize: fontSize.sm,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  generate: {
    marginTop: spacing.sm,
  },
});
