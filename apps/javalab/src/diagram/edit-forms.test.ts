import { describe, expect, it } from 'vitest';
import { parseProject } from '@/model';
import { memberRefOf, parseParams, suggestRelation } from './edit-forms';

describe('edit form helpers', () => {
  it('reads parameters in Java or UML order, keeping generic commas', () => {
    expect(parseParams('')).toEqual([]);
    expect(parseParams('Vehicle v, Map<String, Integer> rates, int... ids')).toEqual([
      { name: 'v', type: 'Vehicle' },
      { name: 'rates', type: 'Map<String, Integer>' },
      { name: 'ids', type: 'int...' },
    ]);
    expect(parseParams('v: Vehicle, n: int')).toEqual([
      { name: 'v', type: 'Vehicle' },
      { name: 'n', type: 'int' },
    ]);
    expect(parseParams('Vehicle')).toBe('Write "Vehicle" as "Type name"');
    expect(parseParams('int a,, int b')).toMatch(/Empty parameter/);
  });

  it('maps member ids and suggests a relation from the target kind', () => {
    expect(memberRefOf('f:spots')).toEqual({ kind: 'field', name: 'spots' });
    expect(memberRefOf('m:2')).toEqual({ kind: 'method', index: 2 });
    expect(memberRefOf('x')).toBeUndefined();
    const m = parseProject([
      { path: 'I.java', content: 'interface I {}' },
      { path: 'J.java', content: 'interface J {}' },
      { path: 'A.java', content: 'abstract class A {}' },
      { path: 'C.java', content: 'class C {}' },
    ]);
    const t = (n: string) => m.types.find((x) => x.name === n)!;
    expect(suggestRelation(t('C'), t('I'))).toBe('realization');
    expect(suggestRelation(t('J'), t('I'))).toBe('inheritance');
    expect(suggestRelation(t('C'), t('A'))).toBe('inheritance');
    expect(suggestRelation(t('A'), t('C'))).toBe('association');
  });
});
