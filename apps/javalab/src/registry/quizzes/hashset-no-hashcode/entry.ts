import { defineQuiz, javaFiles } from '../../kit';

export const hashsetNoHashcode = defineQuiz({
  id: 'quiz.hashset-no-hashcode',
  kind: 'spot-the-bug',
  lesson: 'lesson.collections.hashset',
  prompt: 'Tag overrides equals, yet the set says 2. What is wrong?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'name must be private',
    'hashCode is not overridden, so equal tags land in different buckets',
    'equalsIgnoreCase cannot be used in equals',
    'HashSet needs Tag to implement Comparable',
  ],
  answer: 'hashCode is not overridden, so equal tags land in different buckets',
  explanation:
    'HashSet looks up the bucket by hashCode before calling equals. Object.hashCode differs per object, so the two equal tags are never compared. Override hashCode consistently (here on name.toLowerCase()).',
  trace: 'trace.json',
});
