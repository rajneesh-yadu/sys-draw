import { java, type ModelFixture } from './types';

export default {
  name: '05 composition vs association: exposed fields and element sources',
  files: [
    java(
      'lib/Library.java',
      'package lib;',
      'import java.util.ArrayList;',
      'import java.util.List;',
      'public class Library {',
      '    private final Catalog catalog = new Catalog();',
      '    private final Desk desk;',
      '    private final List<Shelf> shelves = new ArrayList<>();',
      '    private final List<Member> members = new ArrayList<>();',
      '    private Clock clock;',
      '    public Library() {',
      '        desk = new Desk();',
      '        for (int i = 0; i < 3; i++) shelves.add(new Shelf());',
      '    }',
      '    public Desk desk() { return this.desk; }',
      '    public List<Member> members() { return List.copyOf(members); }',
      '    void useClock(Clock c) { this.clock = c; }',
      '    private Catalog catalog() { return catalog; }',
      '}',
    ),
    java('lib/Catalog.java', 'package lib;', 'class Catalog {}'),
    java('lib/Desk.java', 'package lib;', 'class Desk {}'),
    java('lib/Shelf.java', 'package lib;', 'class Shelf {}'),
    java('lib/Member.java', 'package lib;', 'class Member {}'),
    java('lib/Clock.java', 'package lib;', 'class Clock {}'),
  ],
  types: {
    'lib.Library': {
      kind: 'class',
      calls: { Library: ['List.add'], members: ['List.copyOf'] },
      instantiates: { Library: ['lib.Desk', 'lib.Shelf'] },
    },
  },
  relations: [
    'aggregation lib.Library -> lib.Clock [clock 1]',
    'association lib.Library -> lib.Desk [desk 1]',
    'composition lib.Library -> lib.Catalog [catalog 1]',
    'composition lib.Library -> lib.Member [members 0..*]',
    'composition lib.Library -> lib.Shelf [shelves 1..*]', // filled in the constructor (J07)
  ],
} satisfies ModelFixture;
