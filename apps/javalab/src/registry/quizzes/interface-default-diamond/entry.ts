import { defineQuiz, javaFiles } from '../../kit';

export const interfaceDefaultDiamond = defineQuiz({
  id: 'quiz.interface-default-diamond',
  kind: 'predict-output',
  topic: 'oop',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['swim', 'It does not compile', 'walk', 'walk+swim'],
  answer: 'walk+swim',
  explanation:
    'Two interfaces offer conflicting defaults, so Duck must override move (otherwise it would not compile). Interface.super.method() picks a specific default.',
  trace: 'trace.json',
});
