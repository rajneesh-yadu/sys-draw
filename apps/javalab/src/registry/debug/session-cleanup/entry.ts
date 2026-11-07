import { defineDebugItem, javaFilesUnder } from '../../kit';

const all = import.meta.glob('./files/**/*.java', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const files = (under: string) => javaFilesUnder(all, `files/${under}`);

export const sessionCleanup = defineDebugItem({
  id: 'debug.session-cleanup',
  title: 'Session cleanup throws ConcurrentModificationException',
  level: 2,
  bug: 'concurrent-modification',
  topic: 'collections',
  symptom:
    'The nightly job that drops expired sessions fails with java.util.ConcurrentModificationException at java.util.ArrayList$Itr.checkForComodification, called from SessionStore.removeExpired. With a single expired session it sometimes "works".',
  files: files('buggy'),
  tests: files('tests'),
  hints: [
    'What does a for-each loop use under the hood, and what does it check on every next()?',
    'Remove through the iterator, or let the collection do it with removeIf.',
  ],
  explanation:
    "A for-each loop walks the list with an Iterator. list.remove(...) inside the loop changes modCount behind the iterator's back, so the next call to next() fails fast with ConcurrentModificationException (removing the second-to-last element skips the check, which is why it sometimes seems to work). Use Iterator.remove() or list.removeIf(predicate).",
  solution: files('solution'),
  related: ['lesson.collections.fail-fast-iterators', 'lesson.collections.arraylist-vs-linkedlist'],
});
