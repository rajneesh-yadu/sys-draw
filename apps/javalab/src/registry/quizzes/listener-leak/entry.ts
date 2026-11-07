import { defineQuiz, javaFiles } from '../../kit';

export const listenerLeak = defineQuiz({
  id: 'quiz.listener-leak',
  kind: 'mcq',
  topic: 'jvm',
  prompt: 'Why is the `listeners` list in this class a classic memory leak?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'byte arrays are stored outside the heap',
    'ArrayList leaks memory when it grows',
    'Lambdas cannot be garbage collected',
    'Listeners are never removed, and the static list keeps them and what they capture reachable forever',
  ],
  answer:
    'Listeners are never removed, and the static list keeps them and what they capture reachable forever',
  explanation:
    'A static field is a GC root. Each lambda captures its screenState, so every screen ever subscribed stays alive. Offer unsubscribe (and call it), or hold listeners weakly.',
  trace: 'trace.json',
});
