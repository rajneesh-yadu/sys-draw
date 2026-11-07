import { defineQuiz, javaFiles } from '../../kit';

export const anonymousClassThis = defineQuiz({
  id: 'quiz.anonymous-class-this',
  kind: 'predict-output',
  topic: 'oop',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['anon\nanon', 'outer\nouter', 'anon\nouter', 'outer\nanon'],
  answer: 'anon\nouter',
  explanation:
    'Inside an anonymous class, this is the anonymous object. A lambda does not create a new scope for this: it means the enclosing Main.',
  trace: 'trace.json',
});
