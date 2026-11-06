import { java, type ModelFixture } from './types';

export default {
  name: '08 observer: listeners added from parameters, singleton self-reference',
  files: [
    java(
      'events/EventBus.java',
      'package events;',
      'import java.util.concurrent.CopyOnWriteArrayList;',
      'import java.util.List;',
      'public final class EventBus {',
      '    private static final EventBus INSTANCE = new EventBus();',
      '    private final List<Listener> listeners = new CopyOnWriteArrayList<>();',
      '    private EventBus() {}',
      '    public static EventBus get() { return INSTANCE; }',
      '    public void subscribe(Listener l) { listeners.add(l); }',
      '    public void publish(Event e) {',
      '        for (Listener l : listeners) l.on(e);',
      '        listeners.forEach(x -> x.on(e));',
      '    }',
      '}',
    ),
    java(
      'events/Listener.java',
      'package events;',
      '@FunctionalInterface',
      'public interface Listener { void on(Event e); }',
    ),
    java('events/Event.java', 'package events;', 'public record Event(String name, long at) {}'),
    java(
      'events/AuditListener.java',
      'package events;',
      'class AuditListener implements Listener {',
      '    public void on(Event e) { System.out.println(e.name()); }',
      '}',
    ),
  ],
  types: {
    'events.EventBus': {
      kind: 'class',
      fields: ['-static final INSTANCE: EventBus', '-final listeners: List<Listener>'],
      methods: [
        '-EventBus()',
        '+static get(): EventBus',
        '+subscribe(l: Listener): void',
        '+publish(e: Event): void',
      ],
      calls: { subscribe: ['List.add'], publish: ['events.Listener.on', 'List.forEach', 'x.on'] },
    },
    'events.Listener': { kind: 'interface' },
    'events.AuditListener': {
      kind: 'class',
      calls: { on: ['System.out.println', 'events.Event.name'] },
    },
  },
  relations: [
    'aggregation events.EventBus -> events.Listener [listeners 0..*]',
    'association events.EventBus -> events.EventBus [INSTANCE 1]',
    'dependency events.AuditListener -> events.Event',
    'dependency events.EventBus -> events.Event',
    'dependency events.Listener -> events.Event',
    'realization events.AuditListener -> events.Listener',
  ],
} satisfies ModelFixture;
