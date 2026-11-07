import { defineQuiz, javaFiles } from '../../kit';

export const passByValueSwap = defineQuiz({
  id: 'quiz.pass-by-value-swap',
  kind: 'predict-output',
  lesson: 'lesson.core.pass-by-value',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: ['right left', 'right right', 'left left', 'left right'],
  answer: 'left right',
  explanation:
    "swap only rearranges its own copies of the references. A method cannot make the caller's variables point somewhere else, so a swap(a, b) method is impossible in Java.",
  trace: 'trace.json',
});
