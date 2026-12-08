import { Ionicons } from '@expo/vector-icons';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { matchesQuery } from '@/domain/common/text-search';
import { GroupId } from '@/domain/groups/group-types';
import { findPersonWithName } from '@/domain/people/person-name';
import { Person, PersonId } from '@/domain/people/person-types';
import {
  GroupWithMembers,
  createGroup,
  listGroups,
  softDeleteGroup,
  updateGroup,
} from '@/infrastructure/persistence/groups-repository';
import {
  createPerson,
  listPeople,
  softDeletePerson,
  updatePerson,
} from '@/infrastructure/persistence/people-repository';
import { Button } from '@/ui/components/Button';
import { Card } from '@/ui/components/Card';
import { CheckRow } from '@/ui/components/CheckRow';
import { EmptyState } from '@/ui/components/EmptyState';
import { Screen } from '@/ui/components/Screen';
import { SearchField } from '@/ui/components/SearchField';
import { SectionTitle } from '@/ui/components/SectionTitle';
import { TextField } from '@/ui/components/TextField';
import { fontSize, radius, spacing, useColors, type Colors } from '@/ui/theme';

type GruposTab = 'people' | 'groups';

export default function GruposScreen() {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const db = useSQLiteContext();
  const [tab, setTab] = useState<GruposTab>('people');
  const [people, setPeople] = useState<Person[]>([]);
  const [groups, setGroups] = useState<GroupWithMembers[]>([]);
  const [ready, setReady] = useState(false);
  const [newPersonName, setNewPersonName] = useState('');
  const [savingPerson, setSavingPerson] = useState(false);
  const [editingPersonId, setEditingPersonId] = useState<PersonId | null>(null);
  const [editingPersonName, setEditingPersonName] = useState('');
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupMemberIds, setGroupMemberIds] = useState<PersonId[]>([]);
  const [savingGroup, setSavingGroup] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<GroupId | null>(null);
  const [editingGroupName, setEditingGroupName] = useState('');
  const [editingGroupMemberIds, setEditingGroupMemberIds] = useState<PersonId[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);
  const [personQuery, setPersonQuery] = useState('');
  const [memberQuery, setMemberQuery] = useState('');
  const [groupQuery, setGroupQuery] = useState('');

  const groupFormOpen = creatingGroup || editingGroupId !== null;

  const filteredPeople = useMemo(
    () => people.filter((person) => matchesQuery(person.name, personQuery)),
    [people, personQuery]
  );

  const filteredMembers = useMemo(
    () => people.filter((person) => matchesQuery(person.name, memberQuery)),
    [people, memberQuery]
  );

  const filteredGroups = useMemo(
    () => groups.filter((group) => matchesQuery(group.name, groupQuery)),
    [groups, groupQuery]
  );

  const load = useCallback(async () => {
    const [peopleResult, groupsResult] = await Promise.all([listPeople(db), listGroups(db)]);
    setPeople(peopleResult);
    setGroups(groupsResult);
    setReady(true);
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      load().catch(() => setReady(true));
    }, [load])
  );

  const addPerson = async () => {
    if (savingPerson) return;
    const name = newPersonName.trim();
    if (!name) return;
    const duplicate = findPersonWithName(people, name);
    if (duplicate) {
      Alert.alert('Persona duplicada', `Ya existe "${duplicate.name}".`);
      return;
    }
    setSavingPerson(true);
    try {
      await createPerson(db, name);
      setNewPersonName('');
      await load();
    } catch {
      Alert.alert('Error', 'No se pudo agregar la persona.');
    } finally {
      setSavingPerson(false);
    }
  };

  const cancelEditPerson = () => {
    setEditingPersonId(null);
    setEditingPersonName('');
  };

  const cancelEditGroup = () => {
    setEditingGroupId(null);
    setEditingGroupName('');
    setEditingGroupMemberIds([]);
  };

  const cancelCreateGroup = () => {
    setCreatingGroup(false);
    setGroupName('');
    setGroupMemberIds([]);
  };

  const startEditPerson = (person: Person) => {
    cancelEditGroup();
    cancelCreateGroup();
    setEditingPersonId(person.id);
    setEditingPersonName(person.name);
  };

  const startCreateGroup = () => {
    cancelEditGroup();
    setCreatingGroup(true);
    setGroupName('');
    setGroupMemberIds([]);
    setMemberQuery('');
  };

  const startEditGroup = (group: GroupWithMembers) => {
    cancelCreateGroup();
    setEditingGroupId(group.id);
    setEditingGroupName(group.name);
    setEditingGroupMemberIds([...group.memberIds]);
    setMemberQuery('');
  };

  const confirmDeletePerson = (person: Person) =>
    Alert.alert('Eliminar persona', `¿Eliminar a ${person.name}?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          if (editingPersonId === person.id) cancelEditPerson();
          await softDeletePerson(db, person.id);
          await load();
        },
      },
    ]);

  const confirmDeleteGroup = (group: GroupWithMembers) =>
    Alert.alert('Eliminar grupo', `¿Eliminar el grupo "${group.name}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          if (editingGroupId === group.id) cancelEditGroup();
          await softDeleteGroup(db, group.id);
          await load();
        },
      },
    ]);

  const submitEditPerson = async () => {
    const name = editingPersonName.trim();
    if (!name || !editingPersonId) return;
    const duplicate = findPersonWithName(people, name, editingPersonId);
    if (duplicate) {
      Alert.alert('Persona duplicada', `Ya existe "${duplicate.name}".`);
      return;
    }
    setSavingEdit(true);
    try {
      await updatePerson(db, editingPersonId, name);
      cancelEditPerson();
      await load();
    } catch {
      Alert.alert('Error', 'No se pudo editar la persona.');
    } finally {
      setSavingEdit(false);
    }
  };

  const toggleEditingGroupMember = (personId: PersonId) =>
    setEditingGroupMemberIds((ids) =>
      ids.includes(personId) ? ids.filter((id) => id !== personId) : [...ids, personId]
    );

  const submitEditGroup = async () => {
    const name = editingGroupName.trim();
    if (!name || !editingGroupId) return;
    if (editingGroupMemberIds.length === 0) {
      Alert.alert('Sin integrantes', 'Elegí al menos un integrante.');
      return;
    }
    setSavingEdit(true);
    try {
      await updateGroup(db, editingGroupId, { name, memberIds: editingGroupMemberIds });
      cancelEditGroup();
      await load();
    } catch {
      Alert.alert('Error', 'No se pudo editar el grupo.');
    } finally {
      setSavingEdit(false);
    }
  };

  const toggleMember = (personId: string) =>
    setGroupMemberIds((ids) =>
      ids.includes(personId) ? ids.filter((id) => id !== personId) : [...ids, personId]
    );

  const submitGroup = async () => {
    const name = groupName.trim();
    if (!name) {
      Alert.alert('Falta el nombre', 'Poné un nombre para el grupo.');
      return;
    }
    if (groupMemberIds.length === 0) {
      Alert.alert('Sin integrantes', 'Elegí al menos un integrante.');
      return;
    }
    setSavingGroup(true);
    try {
      await createGroup(db, { name, memberIds: groupMemberIds });
      setGroupName('');
      setGroupMemberIds([]);
      setCreatingGroup(false);
      await load();
    } catch {
      Alert.alert('Error', 'No se pudo crear el grupo.');
    } finally {
      setSavingGroup(false);
    }
  };

  if (!ready) {
    return (
      <Screen bottomInset={false}>
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      </Screen>
    );
  }

  const renderPerson = (person: Person) => (
    <View style={styles.personRow}>
      <Text numberOfLines={1} style={styles.personName}>
        {person.name}
      </Text>
      <View style={styles.rowIcons}>
        <Pressable hitSlop={8} onPress={() => startEditPerson(person)} style={styles.iconButton}>
          <Ionicons color={colors.primary} name="create-outline" size={20} />
        </Pressable>
        <Pressable
          hitSlop={8}
          onPress={() => confirmDeletePerson(person)}
          style={styles.iconButton}
        >
          <Ionicons color={colors.danger} name="trash-outline" size={20} />
        </Pressable>
      </View>
    </View>
  );

  const renderGroup = (group: GroupWithMembers) => (
    <Card style={styles.groupCard}>
      <View style={styles.groupHeader}>
        <View style={styles.groupNameWrap}>
          <Text numberOfLines={1} style={styles.groupName}>
            {group.name}
          </Text>
          <View style={styles.countBadge}>
            <Ionicons color={colors.textMuted} name="people" size={13} />
            <Text style={styles.countText}>{group.members.length}</Text>
          </View>
        </View>
        <View style={styles.rowIcons}>
          <Pressable hitSlop={8} onPress={() => startEditGroup(group)} style={styles.iconButton}>
            <Ionicons color={colors.primary} name="create-outline" size={20} />
          </Pressable>
          <Pressable
            hitSlop={8}
            onPress={() => confirmDeleteGroup(group)}
            style={styles.iconButton}
          >
            <Ionicons color={colors.danger} name="trash-outline" size={20} />
          </Pressable>
        </View>
      </View>
      <Text style={styles.groupMembers}>
        {group.members.length > 0
          ? group.members.map((member) => member.name).join(', ')
          : 'Sin integrantes'}
      </Text>
    </Card>
  );

  const renderTabBar = (
    <View style={styles.segment}>
      <Pressable
        accessibilityRole="button"
        onPress={() => setTab('people')}
        style={[styles.segmentItem, tab === 'people' && styles.segmentItemActive]}
      >
        <Text style={[styles.segmentLabel, tab === 'people' && styles.segmentLabelActive]}>
          Personas
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => setTab('groups')}
        style={[styles.segmentItem, tab === 'groups' && styles.segmentItemActive]}
      >
        <Text style={[styles.segmentLabel, tab === 'groups' && styles.segmentLabelActive]}>
          Grupos
        </Text>
      </Pressable>
    </View>
  );

  const renderPeopleTab = () => (
    <FlatList
      contentContainerStyle={styles.content}
      data={filteredPeople}
      keyExtractor={(person) => `person-${person.id}`}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      ListEmptyComponent={
        people.length === 0 ? (
          <EmptyState
            icon="person-outline"
            message="Cargá a tus amigos para poder usarlos en juntadas y grupos."
            title="Sin personas"
          />
        ) : (
          <EmptyState
            icon="search-outline"
            message="Probá con otro nombre."
            title="No se encontraron personas"
          />
        )
      }
      ListHeaderComponent={
        <>
          <TextField
            autoCapitalize="words"
            label={editingPersonId ? 'Nombre' : 'Nueva persona'}
            onChangeText={editingPersonId ? setEditingPersonName : setNewPersonName}
            onSubmitEditing={editingPersonId ? submitEditPerson : addPerson}
            placeholder="Nombre"
            returnKeyType="done"
            value={editingPersonId ? editingPersonName : newPersonName}
          />
          {editingPersonId ? (
            <>
              <Button
                disabled={!editingPersonName.trim()}
                loading={savingEdit}
                onPress={submitEditPerson}
                style={styles.blockButton}
                title="Guardar cambios"
              />
              <Button
                disabled={savingEdit}
                onPress={cancelEditPerson}
                style={styles.blockButton}
                title="Cancelar"
                variant="secondary"
              />
            </>
          ) : (
            <Button
              disabled={!newPersonName.trim() || savingPerson}
              loading={savingPerson}
              onPress={addPerson}
              style={styles.blockButton}
              title="Agregar persona"
              variant="secondary"
            />
          )}
          {people.length > 0 ? (
            <SearchField onChangeText={setPersonQuery} value={personQuery} />
          ) : null}
        </>
      }
      renderItem={({ item }) => renderPerson(item)}
      style={styles.list}
    />
  );

  const renderGroupForm = () => (
    <FlatList
      contentContainerStyle={styles.content}
      data={filteredMembers}
      keyExtractor={(person) => `member-${person.id}`}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      ListFooterComponent={
        editingGroupId ? (
          <>
            <Button
              disabled={!editingGroupName.trim() || editingGroupMemberIds.length === 0}
              loading={savingEdit}
              onPress={submitEditGroup}
              style={styles.blockButton}
              title="Guardar cambios"
            />
            <Button
              disabled={savingEdit}
              onPress={cancelEditGroup}
              style={styles.blockButton}
              title="Cancelar"
              variant="secondary"
            />
          </>
        ) : (
          <>
            <Button
              disabled={!groupName.trim() || groupMemberIds.length === 0}
              loading={savingGroup}
              onPress={submitGroup}
              style={styles.blockButton}
              title="Crear grupo"
            />
            <Button
              disabled={savingGroup}
              onPress={cancelCreateGroup}
              style={styles.blockButton}
              title="Cancelar"
              variant="secondary"
            />
          </>
        )
      }
      ListHeaderComponent={
        <>
          <SectionTitle title={editingGroupId ? 'Editar grupo' : 'Nuevo grupo'} />
          <TextField
            autoCapitalize="words"
            label="Nombre del grupo"
            onChangeText={editingGroupId ? setEditingGroupName : setGroupName}
            placeholder="Ej: Los pibes"
            value={editingGroupId ? editingGroupName : groupName}
          />
          <Text style={styles.fieldLabel}>Integrantes</Text>
          {people.length === 0 ? (
            <Text style={styles.hint}>Primero agregá personas en la pestaña Personas.</Text>
          ) : (
            <>
              <SearchField
                label="Buscar integrante"
                onChangeText={setMemberQuery}
                placeholder="Nombre del integrante"
                value={memberQuery}
              />
              {filteredMembers.length === 0 ? (
                <Text style={styles.hint}>No se encontraron personas.</Text>
              ) : null}
            </>
          )}
        </>
      }
      renderItem={({ item }) => (
        <CheckRow
          checked={
            editingGroupId
              ? editingGroupMemberIds.includes(item.id)
              : groupMemberIds.includes(item.id)
          }
          label={item.name}
          onToggle={() =>
            editingGroupId ? toggleEditingGroupMember(item.id) : toggleMember(item.id)
          }
        />
      )}
      style={styles.list}
    />
  );

  const renderGroupsTab = () => {
    if (groupFormOpen) return renderGroupForm();
    return (
      <FlatList
        contentContainerStyle={styles.content}
        data={filteredGroups}
        keyExtractor={(group) => `group-${group.id}`}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          groups.length === 0 ? (
            <EmptyState
              icon="people-outline"
              message='Creá grupos frecuentes como "Los pibes" o "Fútbol" para cargarlos en un toque.'
              title="Sin grupos"
            />
          ) : (
            <EmptyState
              icon="search-outline"
              message="Probá con otro nombre."
              title="No se encontraron grupos"
            />
          )
        }
        ListHeaderComponent={
          <>
            {groups.length > 0 ? (
              <SearchField
                label="Buscar grupo"
                onChangeText={setGroupQuery}
                placeholder="Nombre del grupo"
                value={groupQuery}
              />
            ) : null}
            <Button onPress={startCreateGroup} title="+ Nuevo grupo" />
            <View style={styles.groupsSpacer} />
          </>
        }
        renderItem={({ item }) => renderGroup(item)}
        style={styles.list}
      />
    );
  };

  return (
    <Screen bottomInset={false}>
      <View style={styles.tabBarWrapper}>{renderTabBar}</View>
      {tab === 'people' ? renderPeopleTab() : renderGroupsTab()}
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
  tabBarWrapper: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  segment: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    flexDirection: 'row',
    padding: spacing.xs,
  },
  segmentItem: {
    alignItems: 'center',
    borderRadius: radius.sm,
    flex: 1,
    paddingVertical: spacing.md,
  },
  segmentItemActive: {
    backgroundColor: colors.card,
  },
  segmentLabel: {
    color: colors.textMuted,
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  segmentLabelActive: {
    color: colors.text,
  },
  blockButton: {
    marginBottom: spacing.lg,
  },
  groupsSpacer: {
    height: spacing.lg,
  },
  personRow: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
    minHeight: 52,
    paddingLeft: spacing.lg,
    paddingRight: spacing.md,
  },
  personName: {
    color: colors.text,
    flex: 1,
    fontSize: fontSize.lg,
  },
  iconButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    minWidth: 44,
  },
  rowIcons: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  groupCard: {
    marginBottom: spacing.md,
  },
  groupHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  groupNameWrap: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    marginRight: spacing.sm,
  },
  groupName: {
    color: colors.text,
    flexShrink: 1,
    fontSize: fontSize.lg,
    fontWeight: '700',
  },
  countBadge: {
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: spacing.xs,
    marginLeft: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  countText: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    fontWeight: '600',
  },
  groupMembers: {
    color: colors.textMuted,
    fontSize: fontSize.md,
    lineHeight: 21,
    marginTop: spacing.xs,
  },
  fieldLabel: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    fontWeight: '600',
    marginBottom: spacing.xs + 2,
    textTransform: 'uppercase',
  },
  hint: {
    color: colors.textMuted,
    fontSize: fontSize.md,
    marginBottom: spacing.md,
  },
});
