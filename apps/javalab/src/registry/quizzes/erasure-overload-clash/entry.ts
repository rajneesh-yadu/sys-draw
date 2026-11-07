import { defineQuiz, javaFiles } from '../../kit';

export const erasureOverloadClash = defineQuiz({
  id: 'quiz.erasure-overload-clash',
  kind: 'spot-the-bug',
  lesson: 'lesson.collections.generics-type-erasure',
  prompt: 'Why does this class not compile?',
  files: javaFiles(
    import.meta.glob('./files/**/*.java', { query: '?raw', import: 'default', eager: true }),
  ),
  options: [
    'List.of cannot be passed to a method',
    'total must return a long',
    'Both methods erase to total(List), so they clash',
    'Static methods cannot take generic parameters',
  ],
  answer: 'Both methods erase to total(List), so they clash',
  explanation:
    'After erasure both have the signature total(List): "name clash: ... have the same erasure". Give them different names.',
});
