import { defineLesson, javaFiles } from '../../../kit';

export const failFastIterators = defineLesson({
  id: 'lesson.collections.fail-fast-iterators',
  title: 'Fail-fast iterators and ConcurrentModificationException',
  track: 'collections',
  level: 2,
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  trace: 'trace.json',
  narration: [
    {
      step: 5,
      text: 'Four orders, and four structural changes: ArrayList counts them in `modCount` (now 4; open the raw fields to see it).',
    },
    {
      step: 6,
      text: 'The for-each loop is really an Iterator. It remembered `expectedModCount = 4` when it was created.',
    },
    {
      step: 11,
      text: '`orders.remove(o)` went around the iterator: size is 3 and modCount is 5, but the iterator still expects 4.',
    },
    {
      step: 13,
      text: 'The next `next()` compares the counts, sees they differ and throws ConcurrentModificationException. "Concurrent" here means "while iterating", no threads needed.',
    },
    {
      step: 14,
      text: 'The exception is caught. Only the first "cancelled" was removed: fail-fast stops early rather than silently skipping elements.',
    },
    {
      step: 23,
      text: '`it.remove()` removes through the iterator, which updates its own expected count: no exception, and the last "cancelled" is gone.',
    },
    {
      step: 37,
      text: '`removeIf` is the modern one-liner: the list does the iteration and removal itself.',
    },
  ],
  predict: [
    {
      id: 'quiz.fail-fast-iterators-01',
      kind: 'predict-output',
      prompt: 'What does main print?',
      options: [
        'CME with 3 left\n[paid, paid]\n[paid, refunded]',
        'CME with 2 left\n[paid, paid]\n[paid, refunded]',
        '[paid, paid]\n[paid, refunded]',
        'CME with 3 left\n[paid, cancelled, paid]\n[paid, refunded]',
      ],
      answer: 'CME with 3 left\n[paid, paid]\n[paid, refunded]',
      explanation:
        'The first removal inside for-each makes the next next() throw (3 left). Iterator.remove and removeIf remove safely.',
    },
    {
      id: 'quiz.fail-fast-iterators-02',
      kind: 'mcq',
      prompt:
        'For a list ["a", "b", "c"], a for-each loop removes "b" when it sees it. What happens?',
      options: [
        'ConcurrentModificationException',
        'The loop ends quietly and "c" is never visited',
        '"c" is visited twice',
        'Compile error',
      ],
      answer: 'The loop ends quietly and "c" is never visited',
      explanation:
        'After removing the second-to-last element, size equals the cursor, so hasNext() is false and next() (the check) never runs. Fail-fast is best effort, not a guarantee.',
    },
  ],
  interviewQs: [
    'What is a fail-fast iterator, and how does modCount implement it?',
    'Name three safe ways to remove elements from a list while iterating.',
    "How do fail-safe (weakly consistent) iterators like CopyOnWriteArrayList's or ConcurrentHashMap's differ?",
  ],
});
