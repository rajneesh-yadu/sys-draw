import { defineQuiz, javaFiles } from '../../kit';

export const overloadVsOverride = defineQuiz({
  id: 'quiz.overload-vs-override',
  kind: 'predict-output',
  topic: 'oop',
  prompt: 'What does main print?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'animal says ...\ndog says woof',
    'dog says woof\ndog says woof',
    'animal says woof\nanimal says woof',
    'animal says woof\ndog says woof',
  ],
  answer: 'animal says woof\ndog says woof',
  explanation:
    "Overloads are chosen at compile time from the declared type (Animal pet picks describe(Animal)); overrides are chosen at run time from the real object (sound() is Dog's).",
  trace: 'trace.json',
});
