import { defineDebugItem, javaFilesUnder } from '../../kit';

const all = import.meta.glob('./files/**/*.java', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const files = (under: string) => javaFilesUnder(all, `files/${under}`);

export const sessionLeak = defineDebugItem({
  id: 'debug.session-leak',
  title: 'Heap keeps growing after logouts',
  level: 3,
  bug: 'memory-leak',
  topic: 'jvm',
  symptom:
    'After a day in production the service dies with java.lang.OutOfMemoryError: Java heap space. A heap dump shows millions of Session objects, all reachable from the static map SessionRegistry.SESSIONS, although every user logged out.',
  files: files('buggy'),
  tests: files('tests'),
  hints: [
    'A static collection lives as long as its class: anything still in it can never be collected.',
    'Look closely at what logout passes to Map.remove, and what the map is keyed by.',
  ],
  explanation:
    'SESSIONS is a static map keyed by session id, but logout called SESSIONS.remove(session) with the Session object. Map.remove(Object) accepts any object, finds no such key and silently does nothing, so every Session stays reachable from a static root forever: a leak the GC cannot fix. Remove by the key (session.id()); the memory view shows the objects staying reachable on the buggy version.',
  solution: files('solution'),
  related: ['lesson.core.static-vs-instance', 'lesson.collections.hashmap-internals'],
});
