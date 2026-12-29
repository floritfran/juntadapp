import { Ionicons } from '@expo/vector-icons';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { matchesQuery } from '@/domain/common/text-search';
import {
  buildQuickLoadSources,
  formatNamesPreview,
  mergeUniqueNames,
  type QuickLoadSource,
  type QuickLoadSources,
} from '@/domain/random/quick-load';
import { listGetTogethers } from '@/infrastructure/persistence/get-togethers-repository';
import { listGroups } from '@/infrastructure/persistence/groups-repository';
import { listPeople } from '@/infrastructure/persistence/people-repository';

import { EmptyState } from '../components/EmptyState';
import { SearchField } from '../components/SearchField';
import { selectionHaptic } from '../haptics';
import { fontSize, radius, spacing, useColors, type Colors } from '../theme';

interface Props {
  existing: readonly string[];
  onChange: (names: string[]) => void;
  disabled?: boolean;
}

type Section = { title: string; data: QuickLoadSource[] };

const EMPTY_SOURCES: QuickLoadSources = { groups: [], getTogethers: [] };

export function QuickLoadButton({ existing, onChange, disabled = false }: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const db = useSQLiteContext();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sources, setSources] = useState<QuickLoadSources>(EMPTY_SOURCES);
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [people, groups, getTogethers] = await Promise.all([
        listPeople(db),
        listGroups(db),
        listGetTogethers(db),
      ]);
      setSources(buildQuickLoadSources(people, groups, getTogethers));
    } catch {
      Alert.alert('Error', 'No se pudieron cargar los grupos y juntadas.');
    } finally {
      setLoading(false);
    }
  }, [db]);

  const openModal = () => {
    setQuery('');
    setOpen(true);
    load();
  };

  const close = () => setOpen(false);

  const pick = (source: QuickLoadSource) => {
    onChange(mergeUniqueNames(existing, source.names));
    selectionHaptic();
    close();
  };

  const sections = useMemo<Section[]>(() => {
    const matches = (source: QuickLoadSource) => matchesQuery(source.name, query);
    return [
      { title: 'Grupos', data: sources.groups.filter(matches) },
      { title: 'Juntadas abiertas', data: sources.getTogethers.filter(matches) },
    ].filter((section) => section.data.length > 0);
  }, [sources, query]);

  const hasSources = sources.groups.length > 0 || sources.getTogethers.length > 0;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={openModal}
        style={({ pressed }) => [
          styles.trigger,
          disabled && styles.triggerDisabled,
          pressed && !disabled && styles.triggerPressed,
        ]}
      >
        <Ionicons color={colors.primary} name="flash-outline" size={16} />
        <Text style={styles.triggerLabel}>Cargar rápido</Text>
      </Pressable>
      <Modal animationType="slide" onRequestClose={close} transparent visible={open}>
        <View style={styles.backdrop}>
          <View
            style={[
              styles.sheet,
              {
                paddingTop: insets.top + spacing.md,
                paddingBottom: insets.bottom + spacing.md,
              },
            ]}
          >
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Carga rápida</Text>
              <Pressable
                accessibilityLabel="Cerrar"
                accessibilityRole="button"
                hitSlop={10}
                onPress={close}
                style={styles.closeButton}
              >
                <Ionicons color={colors.textMuted} name="close" size={22} />
              </Pressable>
            </View>
            <SearchField
              onChangeText={setQuery}
              placeholder="Buscar grupo o juntada"
              value={query}
            />
            {loading ? (
              <ActivityIndicator color={colors.primary} style={styles.loader} />
            ) : (
              <SectionList<QuickLoadSource, Section>
                ListEmptyComponent={
                  <EmptyState
                    icon="people-outline"
                    message={
                      hasSources
                        ? 'Probá con otra búsqueda.'
                        : 'Todavía no hay grupos ni juntadas abiertas con personas.'
                    }
                    title={hasSources ? 'Sin resultados' : 'Nada para cargar'}
                  />
                }
                contentContainerStyle={styles.listContent}
                keyExtractor={(item) => `${item.kind}:${item.id}`}
                renderItem={({ item }) => (
                  <Pressable
                    accessibilityLabel={`Cargar ${item.name}`}
                    accessibilityRole="button"
                    onPress={() => pick(item)}
                    style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                  >
                    <Ionicons
                      color={colors.primary}
                      name={item.kind === 'group' ? 'people-outline' : 'calendar-outline'}
                      size={20}
                    />
                    <View style={styles.rowBody}>
                      <Text style={styles.rowTitle} numberOfLines={1}>{item.name}</Text>
                      <Text style={styles.rowPreview} numberOfLines={1}>
                        {formatNamesPreview(item.names)}
                      </Text>
                    </View>
                    <Text style={styles.rowCount}>
                      {item.names.length} {item.names.length === 1 ? 'persona' : 'personas'}
                    </Text>
                  </Pressable>
                )}
                renderSectionHeader={({ section }) => (
                  <Text style={styles.sectionHeader}>{section.title}</Text>
                )}
                sections={sections}
              />
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}

const makeStyles = (colors: Colors) => StyleSheet.create({
  trigger: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    flexDirection: 'row',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  triggerPressed: {
    opacity: 0.75,
  },
  triggerDisabled: {
    opacity: 0.5,
  },
  triggerLabel: {
    color: colors.primary,
    fontSize: fontSize.sm,
    fontWeight: '600',
  },
  backdrop: {
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    flex: 1,
  },
  sheet: {
    backgroundColor: colors.bg,
    borderRadius: radius.lg,
    flex: 1,
    margin: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  sheetHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  sheetTitle: {
    color: colors.text,
    fontSize: fontSize.xl,
    fontWeight: '700',
  },
  closeButton: {
    padding: spacing.xs,
  },
  loader: {
    marginTop: spacing.xxl,
  },
  listContent: {
    flexGrow: 1,
  },
  sectionHeader: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    fontWeight: '700',
    marginBottom: spacing.sm,
    marginTop: spacing.md,
    textTransform: 'uppercase',
  },
  row: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.sm,
    minHeight: 56,
    paddingHorizontal: spacing.md,
  },
  rowPressed: {
    opacity: 0.75,
  },
  rowBody: {
    flex: 1,
    gap: spacing.xs,
  },
  rowTitle: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  rowPreview: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
  },
  rowCount: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.pill,
    color: colors.textMuted,
    fontSize: fontSize.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
});
