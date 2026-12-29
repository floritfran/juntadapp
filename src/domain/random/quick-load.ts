import type { GetTogether } from '../get-togethers/get-together-types';
import type { Group } from '../groups/group-types';
import type { Person } from '../people/person-types';

export type QuickLoadKind = 'group' | 'get-together';

export interface QuickLoadSource {
  id: string;
  kind: QuickLoadKind;
  name: string;
  names: string[];
}

export interface QuickLoadSources {
  groups: QuickLoadSource[];
  getTogethers: QuickLoadSource[];
}

/** Short preview of a source's members, e.g. "Ana, Beto, Cami +2". */
export function formatNamesPreview(names: readonly string[], max = 3): string {
  const listed = names.slice(0, max).join(', ');
  const remaining = names.length - Math.min(names.length, max);
  return remaining > 0 ? `${listed} +${remaining}` : listed;
}

function nameKey(name: string): string {
  return name.trim().toLocaleLowerCase();
}

/** Appends `incoming` names to `existing`, ignoring blanks and case-insensitive duplicates. */
export function mergeUniqueNames(existing: readonly string[], incoming: readonly string[]): string[] {
  const seen = new Set(existing.map(nameKey));
  const merged = [...existing];
  for (const raw of incoming) {
    const name = raw.trim();
    if (name.length === 0) continue;
    const key = nameKey(name);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(name);
  }
  return merged;
}

/** Builds the selectable quick-load sources from saved people, groups and get-togethers. */
export function buildQuickLoadSources(
  people: readonly Person[],
  groups: readonly Group[],
  getTogethers: readonly GetTogether[],
): QuickLoadSources {
  const activeNames = new Map<string, string>();
  for (const person of people) {
    if (person.deletedAt == null) {
      activeNames.set(person.id, person.name);
    }
  }

  const resolveNames = (ids: readonly string[]) =>
    mergeUniqueNames(
      [],
      ids.map((id) => activeNames.get(id) ?? '')
    );

  const groupSources: QuickLoadSource[] = [];
  for (const group of groups) {
    if (group.deletedAt != null) continue;
    const names = resolveNames(group.memberIds);
    if (names.length === 0) continue;
    groupSources.push({ id: group.id, kind: 'group', name: group.name, names });
  }

  const getTogetherSources: QuickLoadSource[] = [];
  for (const getTogether of getTogethers) {
    if (getTogether.status !== 'active') continue;
    const names = resolveNames(getTogether.participantIds);
    if (names.length === 0) continue;
    getTogetherSources.push({
      id: getTogether.id,
      kind: 'get-together',
      name: getTogether.name,
      names,
    });
  }

  return { groups: groupSources, getTogethers: getTogetherSources };
}
