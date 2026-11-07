import { defineQuiz, javaFiles } from '../../kit';

export const volatileMcq = defineQuiz({
  id: 'quiz.volatile-mcq',
  kind: 'mcq',
  topic: 'concurrency',
  prompt: 'What does `volatile` on the `running` flag guarantee here?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'Nothing: volatile is only a hint',
    'The worker sees the write of false, so the loop ends; it does not make compound updates atomic',
    'Only one thread at a time can read running',
    'running++ would be atomic',
  ],
  answer:
    'The worker sees the write of false, so the loop ends; it does not make compound updates atomic',
  explanation:
    'volatile gives visibility and ordering (a happens-before edge from the write to later reads). Without it the loop may never see the change. count++ on a volatile field is still a race.',
  trace: 'trace.json',
});
