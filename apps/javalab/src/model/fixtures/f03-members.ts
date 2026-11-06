import { java, type ModelFixture } from './types';

export default {
  name: '03 members: visibility, static, final, varargs, arrays, generics',
  files: [
    java(
      'demo/Registry.java',
      'package demo;',
      'import java.util.Map;',
      'import java.util.HashMap;',
      'import java.util.Optional;',
      'public class Registry<K extends Comparable<K>, V> {',
      '    public static int created;',
      '    static final String NAME = "reg";',
      '    protected Map<K, V> items = new HashMap<>();',
      '    private int[] counts;',
      '    String labels[];',
      '    public Registry() { created++; }',
      '    public static <T> Registry<String, T> of(T... values) { return new Registry<>(); }',
      '    protected Optional<V> find(K key) { return Optional.ofNullable(items.get(key)); }',
      '    private synchronized void clear() { items.clear(); }',
      '    abstract static class Visitor<V> { abstract void visit(V v); }',
      '}',
    ),
  ],
  types: {
    'demo.Registry': {
      kind: 'class',
      typeParams: ['K extends Comparable<K>', 'V'],
      fields: [
        '+static created: int',
        '~static final NAME: String',
        '#items: Map<K, V>',
        '-counts: int[]',
        '~labels: String[]',
      ],
      methods: [
        '+Registry()',
        '+static of(values: T...): Registry<String, T>',
        '#find(key: K): Optional<V>',
        '-clear(): void',
      ],
      calls: { find: ['Optional.ofNullable', 'Map.get'], clear: ['Map.clear'] },
      instantiates: { of: ['demo.Registry'] },
    },
    'demo.Registry$Visitor': {
      kind: 'abstract',
      typeParams: ['V'],
      modifiers: ['abstract', 'static'],
      methods: ['~abstract visit(v: V): void'],
    },
  },
  relations: [],
} satisfies ModelFixture;
