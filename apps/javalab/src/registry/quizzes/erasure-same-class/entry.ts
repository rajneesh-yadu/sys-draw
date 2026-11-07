import { defineQuiz, javaFiles } from '../../kit';

export const erasureSameClass = defineQuiz({
  id: 'quiz.erasure-same-class',
  kind: 'predict-output',
  lesson: 'lesson.collections.generics-type-erasure',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'true\nArrayList',
    'false\nArrayList',
    'It does not compile',
    'true\nArrayList<String>',
  ],
  answer: 'true\nArrayList',
  explanation:
    'Type arguments are erased at compile time: at run time both are plain ArrayList, sharing one Class object.',
  trace: 'trace.json',
});
