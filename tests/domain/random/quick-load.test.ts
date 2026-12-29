import type { GetTogether } from '../../../src/domain/get-togethers/get-together-types';
import type { Group } from '../../../src/domain/groups/group-types';
import type { Person } from '../../../src/domain/people/person-types';
import {
  buildQuickLoadSources,
  formatNamesPreview,
  mergeUniqueNames,
} from '../../../src/domain/random/quick-load';

const now = new Date('2026-12-29T12:00:00Z');

function person(id: string, name: string, deletedAt: Date | null = null): Person {
  return { id, name, deletedAt, createdAt: now };
}

function group(id: string, name: string, memberIds: string[], deletedAt: Date | null = null): Group {
  return { id, name, memberIds, deletedAt, createdAt: now };
}

function getTogether(
  id: string,
  name: string,
  status: 'active' | 'closed',
  participantIds: string[],
): GetTogether {
  return { id, name, status, participantIds, date: now, createdAt: now, updatedAt: now };
}

describe('mergeUniqueNames', () => {
  test('appends new names preserving order', () => {
    expect(mergeUniqueNames(['Ana'], ['Beto', 'Cami'])).toEqual(['Ana', 'Beto', 'Cami']);
    expect(mergeUniqueNames([], ['Ana', 'Beto'])).toEqual(['Ana', 'Beto']);
  });

  test('ignores case-insensitive duplicates and blank names', () => {
    expect(mergeUniqueNames(['Ana', 'Beto'], ['ana', '  ANA ', '', '   ', 'Cami']))
      .toEqual(['Ana', 'Beto', 'Cami']);
  });

  test('trims incoming names and does not mutate the inputs', () => {
    const existing = ['Ana'];
    const incoming = ['  Beto  '];
    expect(mergeUniqueNames(existing, incoming)).toEqual(['Ana', 'Beto']);
    expect(existing).toEqual(['Ana']);
    expect(incoming).toEqual(['  Beto  ']);
  });
});

describe('formatNamesPreview', () => {
  test('lists up to three names and summarizes the rest', () => {
    expect(formatNamesPreview(['Ana', 'Beto', 'Cami', 'Dani', 'Eli'])).toBe('Ana, Beto, Cami +2');
    expect(formatNamesPreview(['Ana', 'Beto', 'Cami'])).toBe('Ana, Beto, Cami');
    expect(formatNamesPreview(['Ana', 'Beto'])).toBe('Ana, Beto');
  });

  test('supports a custom limit and empty lists', () => {
    expect(formatNamesPreview(['Ana', 'Beto', 'Cami'], 2)).toBe('Ana, Beto +1');
    expect(formatNamesPreview([])).toBe('');
  });
});

describe('buildQuickLoadSources', () => {
  const people = [
    person('p1', 'Ana'),
    person('p2', 'Beto'),
    person('p3', 'Cami'),
    person('p4', 'Dani', now),
  ];

  test('resolves member names for saved groups and active get-togethers', () => {
    const result = buildQuickLoadSources(
      people,
      [group('g1', 'Amigos', ['p1', 'p2'])],
      [getTogether('gt1', 'Asado', 'active', ['p2', 'p3'])],
    );
    expect(result.groups).toEqual([{ id: 'g1', kind: 'group', name: 'Amigos', names: ['Ana', 'Beto'] }]);
    expect(result.getTogethers).toEqual([
      { id: 'gt1', kind: 'get-together', name: 'Asado', names: ['Beto', 'Cami'] },
    ]);
  });

  test('excludes deleted people, deleted groups and closed get-togethers', () => {
    const result = buildQuickLoadSources(
      people,
      [
        group('g1', 'Con baja', ['p1', 'p4']),
        group('g2', 'Borrado', ['p1'], now),
        group('g3', 'Sin activos', ['p4']),
      ],
      [
        getTogether('gt1', 'Cerrada', 'closed', ['p1', 'p2']),
        getTogether('gt2', 'Solo baja', 'active', ['p4']),
        getTogether('gt3', 'Abierta', 'active', ['p1', 'p4', 'p3']),
      ],
    );
    expect(result.groups).toEqual([
      { id: 'g1', kind: 'group', name: 'Con baja', names: ['Ana'] },
    ]);
    expect(result.getTogethers).toEqual([
      { id: 'gt3', kind: 'get-together', name: 'Abierta', names: ['Ana', 'Cami'] },
    ]);
  });

  test('deduplicates repeated ids inside a source', () => {
    const result = buildQuickLoadSources(
      people,
      [group('g1', 'Repetidos', ['p1', 'p2', 'p1'])],
      [],
    );
    expect(result.groups[0].names).toEqual(['Ana', 'Beto']);
  });

  test('returns empty sections when there are no usable sources', () => {
    expect(buildQuickLoadSources([], [], [])).toEqual({ groups: [], getTogethers: [] });
  });
});
