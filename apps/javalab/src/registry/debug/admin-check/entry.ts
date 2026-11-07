import { defineDebugItem, javaFilesUnder } from '../../kit';

const all = import.meta.glob('./files/**/*.java', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const files = (under: string) => javaFilesUnder(all, `files/${under}`);

export const adminCheck = defineDebugItem({
  id: 'debug.admin-check',
  title: 'Admins cannot delete anything',
  level: 1,
  bug: 'string-identity',
  topic: 'core',
  symptom:
    'Users whose role is "admin" in the user file get "Access denied" when they press Delete. Hard-coding a user with the role "admin" in a unit test works.',
  files: files('buggy'),
  tests: files('tests'),
  hints: [
    'Where does the role String come from, and is it the pooled literal?',
    'What does == compare for objects?',
  ],
  explanation:
    'User.parse builds the role with split(), which creates a new String object. `role == "admin"` compares references, and only the literal in the source is in the String pool, so the check fails even though the text is equal. Compare text with equals ("admin".equals(role) is also null-safe).',
  solution: files('solution'),
  related: ['lesson.core.string-pool', 'lesson.core.equals-vs-identity'],
});
