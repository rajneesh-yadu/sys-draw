import { defineQuiz, javaFiles } from '../../kit';

export const deadlockLockOrder = defineQuiz({
  id: 'quiz.deadlock-lock-order',
  kind: 'mcq',
  topic: 'concurrency',
  prompt:
    'transfer(a, b) and transfer(b, a) run at the same time. What is the standard fix for the deadlock risk?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'Make balance volatile',
    'Use synchronized on the method instead',
    'Always lock the two accounts in one global order, e.g. by id',
    'Add Thread.sleep between the two locks',
  ],
  answer: 'Always lock the two accounts in one global order, e.g. by id',
  explanation:
    "Each thread holds one account's lock and waits for the other: a cycle. If every thread locks the lower id first, no cycle can form. tryLock with a timeout is the other common fix.",
  trace: 'trace.json',
});
