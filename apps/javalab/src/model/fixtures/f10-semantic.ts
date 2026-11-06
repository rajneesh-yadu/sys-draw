import { java, type ModelFixture } from './types';

export default {
  name: '10 semantic diagnostics: unknown types, file names, duplicates, imports',
  files: [
    java(
      'sem/Lot.java',
      'package sem;',
      'import java.util.List;',
      'public class Lot<T> {',
      '    private List<Spot> spots;',
      '    private Map<String, T> byPlate;',
      '    Gate open(T t) throws GateException { var g = new Gate(); return g; }',
      '}',
    ),
    java('sem/Gate.java', 'package sem;', 'public class Entrance {}'),
    java('sem/Dup.java', 'package sem;', 'class Lot {}'),
    java('sem/Wild.java', 'package sem;', 'import java.util.*;', 'class Wild { Anything a; }'),
  ],
  types: {
    'sem.Lot': { kind: 'class' },
    'sem.Entrance': { kind: 'class' },
    'sem.Wild': { kind: 'class' },
  },
  relations: [],
  diagnostics: [
    'sem/Dup.java:2:1 duplicate class: sem.Lot',
    'sem/Lot.java:4:18 cannot find symbol: class Spot',
    'sem/Lot.java:5:13 cannot find symbol: class Map',
    'sem/Lot.java:6:5 cannot find symbol: class Gate',
    'sem/Lot.java:6:27 cannot find symbol: class GateException',
    'sem/Lot.java:6:55 cannot find symbol: class Gate',
    'sem/Gate.java:2:14 class Entrance is public, should be declared in a file named Entrance.java',
  ],
} satisfies ModelFixture;
