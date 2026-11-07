import { defineQuiz, javaFiles } from '../../kit';

export const raceCheckThenAct = defineQuiz({
  id: 'quiz.race-check-then-act',
  kind: 'spot-the-bug',
  topic: 'concurrency',
  prompt: 'Several threads call reserve at once. What can go wrong?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'Nothing: int updates are atomic',
    'Two threads can both pass the check and sell the same seat',
    'free-- throws when free is 0',
    'reserve always returns false',
  ],
  answer: 'Two threads can both pass the check and sell the same seat',
  explanation:
    'Check-then-act is a race: between `free > 0` and `free--` another thread can run the same check. Make reserve synchronized, or use an AtomicInteger with compareAndSet.',
  trace: 'trace.json',
});
