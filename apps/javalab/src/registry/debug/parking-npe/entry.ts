import { defineDebugItem, javaFilesUnder } from '../../kit';

const all = import.meta.glob('./files/**/*.java', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const files = (under: string) => javaFilesUnder(all, `files/${under}`);

export const parkingNpe = defineDebugItem({
  id: 'debug.parking-npe',
  title: 'Unpark crashes on a used ticket',
  level: 1,
  bug: 'npe',
  topic: 'core',
  symptom:
    'Handing in the same ticket twice (or a ticket from another lot) crashes the exit gate: java.lang.NullPointerException: Cannot invoke "parking.Ticket.plate()" because "ticket" is null, at ParkingLot.unpark.',
  files: files('buggy'),
  tests: files('tests'),
  hints: [
    'Which line of unpark can see a null? Look at what Map.remove returns for a key that is not there.',
    'The tests expect an IllegalArgumentException that names the ticket, not a crash.',
  ],
  explanation:
    'Map.remove (like Map.get) returns null for an unknown key, and calling a method on null throws NullPointerException far from the real cause. Check the lookup result and fail fast with a clear IllegalArgumentException (or return Optional) right where the bad input arrives.',
  solution: files('solution'),
  related: ['lesson.core.primitives-vs-references', 'lesson.core.checked-vs-unchecked'],
});
