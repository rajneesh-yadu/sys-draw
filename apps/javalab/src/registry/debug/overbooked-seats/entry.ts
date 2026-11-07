import { defineDebugItem, javaFilesUnder } from '../../kit';

const all = import.meta.glob('./files/**/*.java', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const files = (under: string) => javaFilesUnder(all, `files/${under}`);

export const overbookedSeats = defineDebugItem({
  id: 'debug.overbooked-seats',
  title: 'The show sells more seats than it has',
  level: 2,
  bug: 'race-condition',
  topic: 'concurrency',
  symptom:
    'A 50-seat show sold 53 tickets during the launch rush, and two customers got the same seat number. In a single-threaded test everything is fine.',
  files: files('buggy'),
  tests: files('tests'),
  hints: [
    'tryBook checks a condition and then acts on it. What can another thread do in between?',
    'Make the check and the update one atomic step (synchronized, or a lock).',
  ],
  explanation:
    'tryBook is check-then-act: two threads can both see sold < capacity, then both increment and both take the same seat number, because sold++ is a read-modify-write and the list is not thread-safe. Guard the whole check-and-update with one lock (synchronized method) or claim seats with an atomic compare-and-set; the Threads view shows the interleaving on the buggy version.',
  solution: files('solution'),
  related: ['lld.parking-lot'],
});
