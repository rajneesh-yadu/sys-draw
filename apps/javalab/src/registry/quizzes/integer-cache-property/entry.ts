import { defineQuiz, javaFiles } from '../../kit';

export const integerCacheProperty = defineQuiz({
  id: 'quiz.integer-cache-property',
  kind: 'mcq',
  topic: 'jvm',
  prompt:
    'This prints true on a default JVM. Which JVM option would make `a == b` true for 1000 as well?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    '-XX:AutoBoxCacheMax=1000',
    '-Xmx1000m',
    'There is none: the cache is fixed at 127',
    '-XX:+UseG1GC',
  ],
  answer: '-XX:AutoBoxCacheMax=1000',
  explanation:
    'The upper bound of the Integer cache is configurable (java.lang.Integer.IntegerCache.high via -XX:AutoBoxCacheMax). The lower bound stays -128. Never rely on it: compare boxes with equals.',
  trace: 'trace.json',
});
