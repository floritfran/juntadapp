import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { matchesQuery } from '@/domain/common/text-search';
import { GAME_LABELS, GameId, TrucoTeam, TrucoTeamSize } from '@/domain/games/game-types';
import {
  BINGO_DEFAULT_DIMENSION,
  BINGO_MAX_DIMENSION,
  BINGO_MIN_DIMENSION,
} from '@/domain/games/bingo/bingo-types';
import { FIFA_MODE_LABELS, FifaMode } from '@/domain/games/fifa/fifa-types';
import { leagueTotalRounds } from '@/domain/games/fifa/fifa-scorer';
import { validateTrucoTeamSetup } from '@/domain/games/truco/truco-scorer';
import { createBingoCard } from '@/infrastructure/persistence/bingo-repository';
import { createFifaTournament } from '@/infrastructure/persistence/fifa-repository';
import { GroupWithMembers, listGroups } from '@/infrastructure/persistence/groups-repository';
import { getGetTogether } from '@/infrastructure/persistence/get-togethers-repository';
import { createMatch } from '@/infrastructure/persistence/matches-repository';
import { createPerson, listPeople } from '@/infrastructure/persistence/people-repository';
import { Person } from '@/domain/people/person-types';
import { findPersonWithName } from '@/domain/people/person-name';
import { Button } from '@/ui/components/Button';
import { CheckRow } from '@/ui/components/CheckRow';
import { Chip } from '@/ui/components/Chip';
import { EmptyState } from '@/ui/components/EmptyState';
import { Screen } from '@/ui/components/Screen';
import { SearchField } from '@/ui/components/SearchField';
import { SectionTitle } from '@/ui/components/SectionTitle';
import { TextField } from '@/ui/components/TextField';
import { fontSize, spacing, useColors, type Colors } from '@/ui/theme';

const GAMES: GameId[] = ['bingo', 'chin-chon', 'fifa', 'generala', 'generic', 'skull-king', 'truco'];
const TEAM_SIZES: TrucoTeamSize[] = [1, 2, 3];
const FIFA_MODES: FifaMode[] = ['league', 'cup'];
const BINGO_DIMENSIONS = Array.from(
  { length: BINGO_MAX_DIMENSION - BINGO_MIN_DIMENSION + 1 },
  (_, index) => BINGO_MIN_DIMENSION + index
);

function defaultTeams(ids: string[], teamSize: TrucoTeamSize): Record<string, TrucoTeam> {
  const teams: Record<string, TrucoTeam> = {};
  ids.forEach((id, index) => {
    teams[id] = index < teamSize ? 1 : 2;
  });
  return teams;
}

interface Props {
  targetGetTogetherId: string;
  prefillFromGetTogetherId?: string;
  initialGame?: string;
}

export function NewMatchForm({ targetGetTogetherId, prefillFromGetTogetherId, initialGame }: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const db = useSQLiteContext();
  const [people, setPeople] = useState<Person[]>([]);
  const [groups, setGroups] = useState<GroupWithMembers[]>([]);
  const [ready, setReady] = useState(false);
  const [game, setGame] = useState<GameId>(
    GAMES.includes(initialGame as GameId) ? (initialGame as GameId) : 'truco'
  );
  const [teamSize, setTeamSize] = useState<TrucoTeamSize>(2);
  const [fifaMode, setFifaMode] = useState<FifaMode>('league');
  const [matchesPerOpponent, setMatchesPerOpponent] = useState<number | null>(null);
  const [bingoRows, setBingoRows] = useState(BINGO_DEFAULT_DIMENSION);
  const [bingoCols, setBingoCols] = useState(BINGO_DEFAULT_DIMENSION);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [teamByPerson, setTeamByPerson] = useState<Record<string, TrucoTeam>>({});
  const [saving, setSaving] = useState(false);
  const [personQuery, setPersonQuery] = useState('');
  const [participantIds, setParticipantIds] = useState<string[] | null>(null);
  const [newPersonName, setNewPersonName] = useState('');
  const [creatingPerson, setCreatingPerson] = useState(false);

  const isJuntada = Boolean(prefillFromGetTogetherId);

  const visiblePeople = useMemo(() => {
    if (!isJuntada) return people;
    const byId = new Map(people.map((person) => [person.id, person] as const));
    return (participantIds ?? [])
      .map((personId) => byId.get(personId))
      .filter((person): person is Person => person != null);
  }, [isJuntada, people, participantIds]);

  const filteredPeople = useMemo(
    () => visiblePeople.filter((person) => matchesQuery(person.name, personQuery)),
    [visiblePeople, personQuery]
  );

  const activePersonIds = useMemo(() => new Set(people.map((person) => person.id)), [people]);

  const load = useCallback(async () => {
    const [peopleResult, groupsResult, getTogether] = await Promise.all([
      listPeople(db),
      listGroups(db),
      prefillFromGetTogetherId ? getGetTogether(db, prefillFromGetTogetherId) : Promise.resolve(null),
    ]);
    setPeople(peopleResult);
    setGroups(groupsResult);
    if (getTogether) {
      const activeIds = new Set(peopleResult.map((person) => person.id));
      const participants = getTogether.participantIds.filter((personId) => activeIds.has(personId));
      setParticipantIds(participants);
      setSelectedIds(participants);
      setTeamByPerson(defaultTeams(participants, 2));
    }
    setReady(true);
  }, [db, prefillFromGetTogetherId]);

  useFocusEffect(
    useCallback(() => {
      load().catch(() => setReady(true));
    }, [load])
  );

  const applySelection = (ids: string[]) => {
    setSelectedIds(ids);
    setTeamByPerson(defaultTeams(ids, teamSize));
  };

  const changeGame = (next: GameId) => {
    setGame(next);
    if (next === 'bingo' && selectedIds.length > 1) {
      applySelection([selectedIds[0]]);
    }
  };

  const togglePerson = (personId: string) => {
    setSelectedGroupId(null);
    if (game === 'bingo') {
      applySelection(selectedIds.includes(personId) ? [] : [personId]);
      return;
    }
    applySelection(
      selectedIds.includes(personId)
        ? selectedIds.filter((id_) => id_ !== personId)
        : [...selectedIds, personId]
    );
  };

  const applyGroup = (group: GroupWithMembers) => {
    if (selectedGroupId === group.id) {
      setSelectedGroupId(null);
      applySelection([]);
    } else {
      setSelectedGroupId(group.id);
      applySelection(group.memberIds.filter((personId) => activePersonIds.has(personId)));
    }
  };

  const changeTeamSize = (size: TrucoTeamSize) => {
    setTeamSize(size);
    setTeamByPerson(defaultTeams(selectedIds, size));
  };

  const toggleTeam = (personId: string) => {
    setTeamByPerson((current) => ({
      ...current,
      [personId]: current[personId] === 1 ? 2 : 1,
    }));
  };

  const addPerson = async () => {
    if (creatingPerson) return;
    const name = newPersonName.trim();
    if (!name) return;
    const duplicate = findPersonWithName(people, name);
    if (duplicate) {
      Alert.alert('Persona duplicada', `Ya existe "${duplicate.name}".`);
      return;
    }
    setCreatingPerson(true);
    try {
      const person = await createPerson(db, name);
      setNewPersonName('');
      setPeople(await listPeople(db));
      applySelection(game === 'bingo' ? [person.id] : [...selectedIds, person.id]);
    } catch {
      Alert.alert('Error', 'No se pudo agregar la persona.');
    } finally {
      setCreatingPerson(false);
    }
  };

  const team1Count = selectedIds.filter((personId) => teamByPerson[personId] === 1).length;
  const team2Count = selectedIds.length - team1Count;
  const expectedPlayers = teamSize * 2;
  const totalLeagueRounds = leagueTotalRounds(selectedIds.length, matchesPerOpponent);

  const submit = async () => {
    if (selectedIds.length === 0) {
      Alert.alert('Sin jugadores', 'Elegí al menos dos jugadores.');
      return;
    }
    if (game === 'generala' && selectedIds.length < 2) {
      Alert.alert('Sin jugadores', 'La Generala necesita al menos 2 jugadores.');
      return;
    }
    if (game === 'skull-king' && selectedIds.length < 2) {
      Alert.alert('Sin jugadores', 'Skull King necesita al menos 2 jugadores.');
      return;
    }
    if (game === 'fifa' && selectedIds.length < 2) {
      Alert.alert('Sin jugadores', 'FIFA necesita al menos 2 jugadores.');
      return;
    }
    if (game === 'generic' && selectedIds.length < 2) {
      Alert.alert('Sin jugadores', 'El juego genérico necesita al menos 2 jugadores.');
      return;
    }
    if (game === 'chin-chon' && selectedIds.length < 2) {
      Alert.alert('Sin jugadores', 'El Chin Chon necesita al menos 2 jugadores.');
      return;
    }
    if (game === 'bingo' && selectedIds.length !== 1) {
      Alert.alert('Sin dueño', 'El Bingo se juega con un solo jugador: el dueño del cartón.');
      return;
    }
    if (game === 'truco') {
      try {
        validateTrucoTeamSetup(
          selectedIds.map((personId) => ({ personId, team: teamByPerson[personId] ?? 1 })),
          teamSize
        );
      } catch {
        Alert.alert(
          'Equipos incompletos',
          `Para el truco ${teamSize}v${teamSize} necesitás ${expectedPlayers} jugadores: ${teamSize} en cada equipo.`
        );
        return;
      }
    }
    setSaving(true);
    try {
      const match = await createMatch(db, {
        getTogetherId: targetGetTogetherId,
        game,
        teamSize: game === 'truco' ? teamSize : null,
        players: selectedIds.map((personId) => ({
          personId,
          team: game === 'truco' ? (teamByPerson[personId] ?? 1) : null,
        })),
      });
      if (game === 'fifa') {
        await createFifaTournament(db, {
          matchId: match.id,
          mode: fifaMode,
          playerIds: selectedIds,
          matchesPerOpponent: fifaMode === 'league' ? matchesPerOpponent : null,
        });
      }
      if (game === 'bingo') {
        await createBingoCard(db, {
          matchId: match.id,
          rows: bingoRows,
          cols: bingoCols,
        });
      }
      router.replace({ pathname: '/juntada/partida', params: { match: match.id } });
    } catch {
      Alert.alert('Error', 'No se pudo crear la partida.');
      setSaving(false);
    }
  };

  if (!ready) {
    return (
      <Screen>
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <FlatList
        contentContainerStyle={styles.content}
        data={visiblePeople.length === 0 ? [] : filteredPeople}
        keyExtractor={(person) => person.id}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        ListFooterComponent={
          <>
            {visiblePeople.length > 0 ? (
              <Text style={styles.counter}>
                {selectedIds.length === 1
                  ? '1 jugador seleccionado'
                  : `${selectedIds.length} jugadores seleccionados`}
              </Text>
            ) : null}
            {game === 'truco' && selectedIds.length > 0 ? (
              <>
                <SectionTitle style={styles.section} title="Equipos" />
                <Text style={styles.teamCounter}>
                  Equipo A: {team1Count} · Equipo B: {team2Count} {team1Count === team2Count ? '✓' : ''}
                </Text>
                {selectedIds.map((personId) => {
                  const person = people.find((value) => value.id === personId);
                  const team = teamByPerson[personId] ?? 1;
                  return (
                    <View key={personId} style={styles.teamRow}>
                      <Text numberOfLines={1} style={[styles.teamName, styles.flex]}>
                        {person?.name ?? 'Persona'}
                      </Text>
                      <Chip label="Equipo A" onPress={() => toggleTeam(personId)} selected={team === 1} />
                      <Chip label="Equipo B" onPress={() => toggleTeam(personId)} selected={team === 2} />
                    </View>
                  );
                })}
              </>
            ) : null}
          </>
        }
        ListHeaderComponent={
          <>
            <SectionTitle title="Juego" />
            <View style={styles.chipsRow}>
              {GAMES.map((value) => (
                <Chip
                  key={value}
                  label={GAME_LABELS[value]}
                  onPress={() => changeGame(value)}
                  selected={game === value}
                />
              ))}
            </View>

            {game === 'truco' ? (
              <>
                <SectionTitle style={styles.section} title="Formato" />
                <View style={styles.chipsRow}>
                  {TEAM_SIZES.map((size) => (
                    <Chip
                      key={size}
                      label={`${size}v${size}`}
                      onPress={() => changeTeamSize(size)}
                      selected={teamSize === size}
                    />
                  ))}
                </View>
              </>
            ) : null}

            {game === 'fifa' ? (
              <>
                <SectionTitle style={styles.section} title="Modo" />
                <View style={styles.chipsRow}>
                  {FIFA_MODES.map((mode) => (
                    <Chip
                      key={mode}
                      label={FIFA_MODE_LABELS[mode]}
                      onPress={() => setFifaMode(mode)}
                      selected={fifaMode === mode}
                    />
                  ))}
                </View>
                {fifaMode === 'league' ? (
                  <>
                    <SectionTitle style={styles.section} title="Partidos contra cada equipo" />
                    <View style={styles.chipsRow}>
                      <Chip
                        label="Sin límite"
                        onPress={() => setMatchesPerOpponent(null)}
                        selected={matchesPerOpponent === null}
                      />
                      {[1, 2, 3].map((value) => (
                        <Chip
                          key={value}
                          label={String(value)}
                          onPress={() => setMatchesPerOpponent(value)}
                          selected={matchesPerOpponent === value}
                        />
                      ))}
                    </View>
                    <Text style={styles.counter}>
                      {matchesPerOpponent === null
                        ? 'Liga infinita: se juega fecha tras fecha hasta que la finalices.'
                        : totalLeagueRounds === null
                          ? `${matchesPerOpponent} partido(s) contra cada equipo.`
                          : `${matchesPerOpponent} partido(s) contra cada equipo: se jugarán ${totalLeagueRounds} fechas.`}
                    </Text>
                  </>
                ) : (
                  <Text style={styles.counter}>
                    Copa: eliminación directa; si hay empate se define por penales.
                  </Text>
                )}
              </>
            ) : null}

            {game === 'bingo' ? (
              <>
                <SectionTitle style={styles.section} title="Dimensiones del cartón" />
                <Text style={styles.counter}>Filas</Text>
                <View style={styles.chipsRow}>
                  {BINGO_DIMENSIONS.map((value) => (
                    <Chip
                      key={`row-${value}`}
                      label={String(value)}
                      onPress={() => setBingoRows(value)}
                      selected={bingoRows === value}
                    />
                  ))}
                </View>
                <Text style={styles.counter}>Columnas</Text>
                <View style={styles.chipsRow}>
                  {BINGO_DIMENSIONS.map((value) => (
                    <Chip
                      key={`col-${value}`}
                      label={String(value)}
                      onPress={() => setBingoCols(value)}
                      selected={bingoCols === value}
                    />
                  ))}
                </View>
                <Text style={styles.bingoTotal}>
                  {bingoRows} filas × {bingoCols} columnas = {bingoRows * bingoCols} casilleros en total.
                </Text>
                <Text style={styles.counter}>
                  El Bingo se juega con un solo jugador: el dueño del cartón.
                </Text>
              </>
            ) : null}

            {!isJuntada && game !== 'bingo' && groups.length > 0 ? (
              <>
                <SectionTitle style={styles.section} title="Cargar desde un grupo" />
                <View style={styles.chipsRow}>
                  {groups.map((group) => (
                    <Chip
                      key={group.id}
                      label={`${group.name} (${
                        group.memberIds.filter((personId) => activePersonIds.has(personId)).length
                      })`}
                      onPress={() => applyGroup(group)}
                      selected={selectedGroupId === group.id}
                    />
                  ))}
                </View>
              </>
            ) : null}

            <SectionTitle style={styles.section} title="Jugadores" />
            {!isJuntada ? (
              <View style={styles.createPersonRow}>
                <View style={styles.flex}>
                  <TextField
                    autoCapitalize="words"
                    label="Nueva persona"
                    onChangeText={setNewPersonName}
                    onSubmitEditing={addPerson}
                    placeholder="Nombre"
                    returnKeyType="done"
                    value={newPersonName}
                  />
                </View>
                <Button
                  disabled={!newPersonName.trim()}
                  loading={creatingPerson}
                  onPress={addPerson}
                  style={styles.createPersonButton}
                  title="Agregar"
                />
              </View>
            ) : null}

            {visiblePeople.length === 0 ? (
              <EmptyState
                icon="person-outline"
                message={
                  isJuntada
                    ? 'Esta juntada no tiene participantes cargados.'
                    : 'Cargá personas para empezar una partida.'
                }
                title={isJuntada ? 'Sin participantes' : 'Sin personas'}
              />
            ) : (
              <>
                <SearchField onChangeText={setPersonQuery} value={personQuery} />
                {filteredPeople.length === 0 ? (
                  <EmptyState
                    icon="search-outline"
                    message="Probá con otro nombre."
                    title="No se encontraron personas"
                  />
                ) : null}
              </>
            )}
          </>
        }
        renderItem={({ item: person }) => (
          <CheckRow
            checked={selectedIds.includes(person.id)}
            label={person.name}
            onToggle={() => togglePerson(person.id)}
          />
        )}
        style={styles.list}
      />
      <View style={styles.footer}>
        <Button disabled={people.length === 0} loading={saving} onPress={submit} title="Iniciar partida" />
      </View>
    </Screen>
  );
}

const makeStyles = (colors: Colors) => StyleSheet.create({
  list: {
    flex: 1,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: spacing.lg,
    paddingBottom: 48,
  },
  section: {
    marginTop: spacing.md,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  counter: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    marginTop: spacing.sm,
  },
  bingoTotal: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: '600',
    marginTop: spacing.sm,
  },
  teamCounter: {
    color: colors.text,
    fontSize: fontSize.md,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  teamRow: {
    alignItems: 'center',
    flexDirection: 'row',
    marginBottom: spacing.sm,
  },
  teamName: {
    color: colors.text,
    fontSize: fontSize.md,
    marginRight: spacing.sm,
  },
  createPersonRow: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    gap: spacing.md,
  },
  createPersonButton: {
    marginBottom: spacing.lg,
  },
  footer: {
    backgroundColor: colors.bg,
    padding: spacing.lg,
  },
  flex: {
    flex: 1,
  },
});
